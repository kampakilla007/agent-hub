#!/usr/bin/env python3
"""ops-ai-remote — the AI host end of the JSF OPS model controller.

Reads ONE JSON command on stdin, prints ONE JSON answer on stdout. Installed on the AI
host (jsfai-server) at ~/.local/bin/ops-ai-remote.py and run over SSH by ops-ai-agent.py.

Commands
  {"cmd": "status"}                                  units, ports, GPU, RAM, load, uptime
  {"cmd": "control", "action": "start|stop|restart",
   "unit": "polystrata-qwen4.service"}               systemctl --user on a known model unit
  {"cmd": "bench", "unit": "..."}                    tokens/s against the unit's own port
  {"cmd": "logs", "unit": "...", "lines": 120}       journal (falls back to the config log)

Only the stdlib is used. API keys are read on this host and never printed: every
command that touches one returns booleans and timings only.
"""
import json
import os
import re
import shlex
import subprocess
import sys
import time
import urllib.error
import urllib.request
import uuid
from pathlib import Path

HOME = Path.home()
UNIT_DIR = HOME / ".config/systemd/user"
UNIT_GLOBS = ("polystrata-*.service", "llama-*.service")
SAFE_UNIT = re.compile(r"^[a-z0-9][a-z0-9@._-]{0,63}$")
ENV = dict(os.environ, XDG_RUNTIME_DIR=f"/run/user/{os.getuid()}")
BENCH_PROMPT = "Explain, in two short paragraphs, how a VLAN keeps traffic apart on one switch."
BENCH_MAX_TOKENS = 200


def run(args, timeout=6, data=None):
    try:
        p = subprocess.run(args, env=ENV, input=data, stdout=subprocess.PIPE,
                           stderr=subprocess.STDOUT, timeout=timeout)
        return p.returncode, p.stdout.decode("utf-8", "replace")
    except subprocess.TimeoutExpired:
        return 124, f"timeout after {timeout}s"
    except FileNotFoundError as e:
        return 127, str(e)


def unit_files():
    seen, out = set(), []
    for pat in UNIT_GLOBS:
        for p in sorted(UNIT_DIR.glob(pat)):
            if p.name in seen:
                continue
            seen.add(p.name)
            out.append(p)
    return out


def exec_args(path):
    r"""The ExecStart of a unit, continuation lines joined (backslash at end of line)."""
    try:
        lines = path.read_text(encoding="utf-8", errors="replace").splitlines()
    except OSError:
        return []
    for i, line in enumerate(lines):
        if not line.startswith("ExecStart="):
            continue
        val = line.split("=", 1)[1].strip()
        while val.endswith("\\") and i + 1 < len(lines):
            val = val[:-1].rstrip()
            i += 1
            val += " " + lines[i].strip()
        try:
            return shlex.split(val)
        except ValueError:
            return val.split()
    return []


def unit_env(path):
    """Environment= and EnvironmentFile= of the unit (so `${LLAMA_API_KEY}` and friends resolve)."""
    env = {}
    try:
        text = path.read_text(encoding="utf-8", errors="replace")
    except OSError:
        return env
    for line in text.splitlines():
        if line.startswith("EnvironmentFile="):
            spec = line.split("=", 1)[1].strip().replace("%h", str(HOME))
            for item in spec.split():
                item = item.lstrip("-")
                try:
                    for row in Path(item).read_text(encoding="utf-8", errors="replace").splitlines():
                        row = row.strip()
                        if not row or row.startswith("#") or "=" not in row:
                            continue
                        k, _, v = row.partition("=")
                        env[k.strip()] = v.strip().strip('"').strip("'")
                except OSError:
                    pass
        elif line.startswith("Environment="):
            for item in shlex.split(line.split("=", 1)[1]):
                k, _, v = item.partition("=")
                env[k] = v
    return env


def expand(args, env):
    return [re.sub(r"\$\{(\w+)\}", lambda m: env.get(m.group(1), m.group(0)), a) for a in args]


def arg_value(args, name):
    for i, a in enumerate(args):
        if a == name and i + 1 < len(args):
            return args[i + 1]
        if a.startswith(name + "="):
            return a.split("=", 1)[1]
    return None


def load_config(args):
    path = arg_value(args, "--config")
    if not path:
        return {}, None
    p = Path(path)
    if not p.is_file():
        return {}, str(p)
    try:
        return json.loads(p.read_text(encoding="utf-8")), str(p)
    except (OSError, ValueError):
        return {}, str(p)


def pci_id(dev):
    try:
        for line in (dev / "uevent").read_text().splitlines():
            if line.startswith("PCI_ID="):
                return line.split("=", 1)[1]
    except OSError:
        pass
    return None


def gpus():
    out = []
    drm = Path("/sys/class/drm")
    try:
        cards = sorted(drm.glob("card[0-9]*"))
    except OSError:
        return out
    for card in cards:
        if not re.fullmatch(r"card\d+", card.name):
            continue
        dev = card / "device"

        def rd(name):
            try:
                return int((dev / name).read_text().strip())
            except (OSError, ValueError):
                return None

        total = rd("mem_info_vram_total")
        if not total:
            continue
        out.append({
            "card": card.name,
            "pci": pci_id(dev),
            "vram_total": total,
            "vram_used": rd("mem_info_vram_used") or 0,
            "gtt_total": rd("mem_info_gtt_total"),
            "gtt_used": rd("mem_info_gtt_used") or 0,
        })
    return out


def system():
    info = {"cpus": os.cpu_count(), "load": list(os.getloadavg()), "uptime": None}
    try:
        info["uptime"] = float(Path("/proc/uptime").read_text().split()[0])
    except (OSError, ValueError):
        pass
    mem = {}
    try:
        for line in Path("/proc/meminfo").read_text().splitlines():
            k, _, rest = line.partition(":")
            if k in ("MemTotal", "MemAvailable", "SwapTotal", "SwapFree"):
                mem[k] = int(rest.split()[0]) * 1024
    except (OSError, ValueError):
        pass
    info["mem_total"] = mem.get("MemTotal")
    info["mem_avail"] = mem.get("MemAvailable")
    info["swap_total"] = mem.get("SwapTotal")
    info["swap_free"] = mem.get("SwapFree")
    try:
        st = os.statvfs("/data" if Path("/data").is_dir() else "/")
        info["disk_total"] = st.f_blocks * st.f_frsize
        info["disk_free"] = st.f_bavail * st.f_frsize
    except OSError:
        pass
    return info


def probe(port, key):
    url = f"http://127.0.0.1:{port}/v1/models"
    headers = {"Authorization": "Bearer " + key} if key else {}
    t0 = time.time()
    try:
        with urllib.request.urlopen(urllib.request.Request(url, headers=headers), timeout=3) as r:
            body = r.read()
        ms = int((time.time() - t0) * 1000)
        try:
            data = json.loads(body).get("data") or []
        except ValueError:
            data = []
        return {"up": True, "ms": ms, "models": [str(m.get("id")) for m in data if m.get("id")], "auth": "ok"}
    except urllib.error.HTTPError as e:
        return {"up": True, "ms": int((time.time() - t0) * 1000), "models": [],
                "auth": "key" if e.code in (401, 403) else f"http {e.code}"}
    except (urllib.error.URLError, OSError) as e:
        return {"up": False, "error": getattr(e, "reason", e).__class__.__name__, "models": []}


def unit_state(name):
    """One unit, asked directly — used right after a start/stop for the fresh state."""
    rc, out = run(["systemctl", "--user", "show", name, "--no-pager",
                   "-p", "ActiveState", "-p", "SubState", "-p", "MainPID",
                   "-p", "UnitFileState", "-p", "ActiveEnterTimestamp"], timeout=5)
    if rc == 0:
        props = {}
        for line in out.splitlines():
            k, _, v = line.partition("=")
            props[k] = v
        return state_from(name, props, "systemctl")
    states, via = dbus_states([name])
    if name in states:
        props = dict(states[name])
        path = props.get("path") or unit_path(name)
        svc = bus_get(path, "org.freedesktop.systemd1.Service", ["MainPID"], timeout=2)
        if svc:
            props.update(svc)
        return state_from(name, props, via)
    first = out.strip().splitlines()
    return {"manager": "unavailable",
            "error": first[-1][:200] if first else f"systemctl exit {rc}"}


def enabled(name):
    """Autostart, read from the filesystem: ListUnits does not carry UnitFileState."""
    for target in ("default.target.wants", "multi-user.target.wants", "graphical.target.wants"):
        if os.path.lexists(UNIT_DIR / target / name):
            return True
    return False


def state_from(name, props, via):
    unit_file_state = props.get("UnitFileState")
    pid = props.get("MainPID") or "0"
    return {
        "manager": "ok",
        "via": via,
        "active": props.get("ActiveState") == "active",
        "sub": props.get("SubState"),
        "enabled": (unit_file_state in ("enabled", "enabled-runtime")) if unit_file_state else enabled(name),
        "pid": int(pid) if pid.isdigit() and int(pid) > 0 else None,
        "since": props.get("ActiveEnterTimestamp") or None,
    }


def unit_path(name):
    """systemd's unit name -> D-Bus object path (everything but [A-Za-z0-9] becomes _XX)."""
    return "/org/freedesktop/systemd1/unit/" + "".join(
        ch if ch.isalnum() else "_" + format(ord(ch), "02x") for ch in name)


def bus_get(path, iface, props, timeout=3):
    rc, out = run(["busctl", "--user", "get-property", "org.freedesktop.systemd1",
                   path, iface, *props], timeout=timeout)
    if rc != 0:
        return None
    lines = [l for l in out.splitlines() if l.strip()]
    if len(lines) != len(props):
        return None
    vals = []
    for line in lines:
        v = line.split(" ", 1)[-1].strip()
        if len(v) >= 2 and v[0] == '"' and v[-1] == '"':
            v = v[1:-1]
        vals.append(v)
    return dict(zip(props, vals))


def parse_show(text):
    """`systemctl show u1 u2` prints one blank-line-separated block per unit, all carrying Id=."""
    blocks, cur = {}, {}
    for line in text.splitlines() + [""]:
        if not line.strip():
            if cur.get("Id"):
                blocks[cur["Id"]] = cur
            cur = {}
            continue
        k, _, v = line.partition("=")
        cur[k] = v
    return blocks


def show_many(names):
    rc, out = run(["systemctl", "--user", "show", "--no-pager",
                   "-p", "Id", "-p", "ActiveState", "-p", "SubState", "-p", "MainPID"]
                  + list(names), timeout=6)
    return parse_show(out) if rc == 0 else None


def dbus_states(names):
    """ListUnits in one call: the user manager's D-Bus side keeps answering when
    /run/user/<uid>/systemd/private has gone stale ('Transport endpoint is not connected')."""
    rc, out = run(["busctl", "--user", "call", "org.freedesktop.systemd1",
                   "/org/freedesktop/systemd1", "org.freedesktop.systemd1.Manager",
                   "ListUnits"], timeout=5)
    if rc != 0:
        return {}, ""
    wanted = set(names)
    states = {}
    for line in out.splitlines():
        q = re.findall(r'"((?:[^"\\]|\\.)*)"', line)
        if len(q) < 7 or q[0] not in wanted:
            continue
        states[q[0]] = {"Id": q[0], "ActiveState": q[3], "SubState": q[4],
                        "MainPID": "", "path": q[6]}
    return states, "dbus"


def batch_states(names):
    """One round trip for the whole page: systemctl first, then the bus, then give up."""
    if not names:
        return {}, "systemctl"
    shown = show_many(names)
    if shown is not None:
        return shown, "systemctl"
    return dbus_states(names)


def unit_info(path, state=None):
    name = path.name
    args = expand(exec_args(path), unit_env(path))
    cfg, cfg_path = load_config(args)
    port = arg_value(args, "--port") or cfg.get("port") or 8080
    try:
        port = int(port)
    except (TypeError, ValueError):
        port = 8080
    cargs = cfg.get("args") or []
    ctx = None
    try:
        if arg_value(cargs, "--max-context"):
            ctx = int(arg_value(cargs, "--max-context"))
    except (TypeError, ValueError):
        pass
    key = cfg.get("api_key") or arg_value(args, "--api-key") or ""
    model = cfg.get("model_name") or arg_value(args, "--alias") or path.stem
    info = {
        "name": name,
        "label": cfg.get("display_name") or arg_value(args, "--alias") or path.stem,
        "model": str(model),
        "port": port,
        "context": ctx,
        "engine": Path(cfg.get("exe") or "").name or None,
        "gpu": cfg.get("gpu"),
        "backend": cfg.get("backend"),
        "config": cfg_path,
        "auth": bool(key),
        "unit_file": str(path),
        "unit_mtime": int(path.stat().st_mtime) if path.exists() else None,
    }
    info.update(state if state is not None else unit_state(name))
    serving = probe(port, key)
    if serving.get("up") and serving.get("models") and str(model) not in serving["models"]:
        serving["foreign"] = True          # the port is answering for a different model
    info["serving"] = serving
    return info


def status():
    paths = unit_files()
    states, via = batch_states([p.name for p in paths])
    units = []
    for p in paths:
        st = states.get(p.name)
        if st is None:
            units.append(unit_info(p, {"manager": "unavailable",
                                       "error": "the user manager did not list this unit"}))
        else:
            units.append(unit_info(p, state_from(p.name, st, via)))
    managers = {u.get("manager") for u in units}
    manager = "ok" if managers == {"ok"} else ("unavailable" if managers == {"unavailable"} else "partial")
    return {
        "ok": True,
        "host": os.uname().nodename,
        "user": os.environ.get("USER") or os.environ.get("LOGNAME"),
        "manager": manager,
        "units": units,
        "gpu": gpus(),
        "system": system(),
        "at": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
    }


def find_unit(name):
    if not name or not SAFE_UNIT.match(name):
        raise ValueError("bad unit name")
    unit = name if name.endswith(".service") else name + ".service"
    for p in unit_files():
        if p.name == unit:
            return p
    raise ValueError("unknown model unit: " + unit)


def control(action, name):
    path = find_unit(name)
    method = {"start": "StartUnit", "stop": "StopUnit", "restart": "RestartUnit"}.get(action)
    rc, out = run(["systemctl", "--user", action, path.name], timeout=12)
    via = "systemctl"
    if rc != 0 and method:                    # the private socket can be stale while the bus works
        rc, out = run(["busctl", "--user", "call", "org.freedesktop.systemd1",
                       "/org/freedesktop/systemd1", "org.freedesktop.systemd1.Manager",
                       method, "ss", path.name, "replace"], timeout=12)
        via = "dbus"
    return {"ok": rc == 0, "action": action, "unit": path.name, "via": via,
            "output": out.strip()[:2000], "state": unit_info(path)}


def bench(name, max_tokens=BENCH_MAX_TOKENS):
    path = find_unit(name)
    args = expand(exec_args(path), unit_env(path))
    cfg, _ = load_config(args)
    port = int(arg_value(args, "--port") or cfg.get("port") or 8080)
    key = cfg.get("api_key") or arg_value(args, "--api-key") or ""
    model = cfg.get("model_name") or arg_value(args, "--alias") or "any"
    payload = {
        "model": model,
        "messages": [{"role": "user", "content": BENCH_PROMPT + "\n\n(" + uuid.uuid4().hex[:8] + ")"}],
        "max_tokens": max_tokens,
        "temperature": 0,
        "stream": False,
    }
    req = urllib.request.Request(
        f"http://127.0.0.1:{port}/v1/chat/completions",
        data=json.dumps(payload).encode(),
        headers={"Content-Type": "application/json", "Authorization": "Bearer " + key},
    )
    t0 = time.time()
    with urllib.request.urlopen(req, timeout=180) as r:
        body = json.loads(r.read())
    seconds = time.time() - t0
    usage = body.get("usage") or {}
    timings = body.get("timings") or {}
    completion = usage.get("completion_tokens") or 0
    prompt_tokens = usage.get("prompt_tokens") or 0
    # Prefer the engine's own numbers: wall-clock tps mixes prefill into the decode rate.
    decode = timings.get("predicted_per_second")
    prefill = timings.get("prompt_per_second")
    text = ""
    try:
        msg = body["choices"][0]["message"]
        text = msg.get("content") or msg.get("reasoning_content") or ""
    except (KeyError, IndexError, TypeError, AttributeError):
        pass
    return {
        "ok": True,
        "unit": path.name,
        "port": port,
        "model": body.get("model") or model,
        "seconds": round(seconds, 2),
        "tokens": completion,
        "prompt_tokens": prompt_tokens,
        "tps": round(decode, 2) if decode else (round(completion / seconds, 2) if completion and seconds > 0 else None),
        "decode_tps": round(decode, 2) if decode else None,
        "prefill_tps": round(prefill, 1) if prefill else None,
        "drafts": timings.get("draft_n"),
        "drafts_ok": timings.get("draft_n_accepted"),
        "chars": len(text),
        "at": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
    }


def logs(name, lines=120):
    path = find_unit(name)
    lines = max(10, min(500, int(lines or 120)))
    rc, out = run(["journalctl", "--user-unit", path.name, "-n", str(lines), "--no-pager",
                   "-o", "short-iso"], timeout=8)
    if rc != 0 or not out.strip() or "No entries --" in out:
        cfg, _ = load_config(exec_args(path))
        log = cfg.get("log")
        if log and Path(log).is_file():
            rc2, out2 = run(["tail", "-n", str(lines), log], timeout=5)
            if rc2 == 0:
                return {"ok": True, "unit": path.name, "source": "file:" + log, "text": out2[-20000:]}
        return {"ok": False, "unit": path.name, "error": (out.strip() or "no log output")[:500]}
    return {"ok": True, "unit": path.name, "source": "journal", "text": out[-20000:]}


def main():
    try:
        cmd = json.loads(sys.stdin.read() or "{}")
    except ValueError as e:
        print(json.dumps({"ok": False, "error": "bad json: " + str(e)}))
        return
    action = cmd.get("cmd") or "status"
    try:
        if action == "status":
            out = status()
        elif action == "control":
            out = control(str(cmd.get("action") or ""), str(cmd.get("unit") or ""))
        elif action == "bench":
            out = bench(str(cmd.get("unit") or ""), int(cmd.get("max_tokens") or BENCH_MAX_TOKENS))
        elif action == "logs":
            out = logs(str(cmd.get("unit") or ""), cmd.get("lines") or 120)
        elif action == "ping":
            out = {"ok": True, "host": os.uname().nodename, "at": int(time.time())}
        else:
            out = {"ok": False, "error": "unknown cmd: " + str(action)}
    except (ValueError, OSError, urllib.error.URLError) as e:
        out = {"ok": False, "error": str(e)[:500]}
    print(json.dumps(out))


if __name__ == "__main__":
    main()

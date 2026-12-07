#!/usr/bin/env python3
"""ops-ai-agent — the VPS end of the JSF OPS model controller.

The dashboard (jsf-ops container) never holds an SSH key. It drops a request file in
/data/ai/requests and reads /data/ai/state.json; this agent is the only thing that talks
to the AI host, and it holds the enrolled key.

  every AI_STATUS_SECONDS   run {"cmd":"status"} over SSH, write /data/ai/state.json
  as files arrive           run the same remote helper for the requested action,
                            write /data/ai/results/<id>.json, append /data/ai/audit.log

Environment (see /etc/ops-ai.env):
  AI_HOST=100.125.73.21  AI_USER=jforsyth  AI_KEY=/root/.ssh/id_ed25519
  AI_DIR=/opt/ops/data/ai  AI_STATUS_SECONDS=10
"""
import json
import os
import subprocess
import sys
import time
import uuid
from pathlib import Path

HOST = os.environ.get("AI_HOST", "100.125.73.21")
USER = os.environ.get("AI_USER", "jforsyth")
KEY = os.environ.get("AI_KEY", "/root/.ssh/id_ed25519")
REMOTE = os.environ.get("AI_REMOTE", "~/.local/bin/ops-ai-remote.py")
DIR = Path(os.environ.get("AI_DIR", "/opt/ops/data/ai"))
STATUS_SECONDS = float(os.environ.get("AI_STATUS_SECONDS", "10"))
SSH_TIMEOUT = float(os.environ.get("AI_SSH_TIMEOUT", "45"))
ACTIONS = {"start", "stop", "restart", "bench", "logs", "status"}
RESULT_KEEP = 3600
REQUEST_STALE = 600


def now():
    return time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime())


def write_json(path, obj, mode=0o644):
    tmp = path.with_suffix(path.suffix + ".tmp")
    with open(tmp, "w", encoding="utf-8") as f:
        json.dump(obj, f, indent=1)
    os.chmod(tmp, mode)
    os.replace(tmp, path)


def ssh(payload, timeout=SSH_TIMEOUT):
    cmd = ["ssh", "-o", "BatchMode=yes", "-o", "ConnectTimeout=6",
           "-o", "StrictHostKeyChecking=accept-new", "-o", "ServerAliveInterval=15"]
    if KEY:
        cmd += ["-i", KEY]
    cmd += [f"{USER}@{HOST}", f"python3 {REMOTE}"]
    p = subprocess.run(cmd, input=json.dumps(payload).encode(), stdout=subprocess.PIPE,
                       stderr=subprocess.PIPE, timeout=timeout)
    out = p.stdout.decode("utf-8", "replace").strip()
    if not out:
        err = p.stderr.decode("utf-8", "replace").strip()
        raise RuntimeError(err.splitlines()[-1] if err else f"ssh exit {p.returncode}")
    return json.loads(out)


def audit(rec):
    try:
        with open(DIR / "audit.log", "a", encoding="utf-8") as f:
            f.write(json.dumps(rec) + "\n")
    except OSError:
        pass


def refresh_status():
    snap = ssh({"cmd": "status"})
    snap["agent"] = {"pid": os.getpid(), "host": HOST, "seen": now()}
    write_json(DIR / "state.json", snap)


def handle(request_path):
    rec = {"id": request_path.stem, "at": now()}
    result = {"ok": False, "error": "unreadable request"}
    try:
        req = json.loads(request_path.read_text(encoding="utf-8"))
    except (OSError, ValueError) as e:
        req = {"action": "status", "id": request_path.stem, "error": str(e)}
    action = str(req.get("action") or "")
    unit = str(req.get("unit") or "")
    rec.update({"action": action, "unit": unit or None})
    try:
        if action not in ACTIONS:
            raise ValueError("unknown action: " + action)
        if action == "status":
            result = {"ok": True, "status": ssh({"cmd": "status"})}
        elif action in ("start", "stop", "restart"):
            result = ssh({"cmd": "control", "action": action, "unit": unit}, timeout=60)
        elif action == "bench":
            result = ssh({"cmd": "bench", "unit": unit, "max_tokens": int(req.get("max_tokens") or 200)}, timeout=240)
        elif action == "logs":
            result = ssh({"cmd": "logs", "unit": unit, "lines": int(req.get("lines") or 120)}, timeout=30)
    except Exception as e:  # noqa: BLE001 - any failure becomes an answer the dashboard can show
        result = {"ok": False, "error": str(e)[:800]}
    result["id"] = request_path.stem
    result["at"] = now()
    write_json(DIR / "results" / (request_path.stem + ".json"), result)
    rec.update({"ok": bool(result.get("ok")), "error": result.get("error")})
    audit(rec)
    try:
        request_path.unlink()
    except OSError:
        pass


def handle_requests():
    req_dir = DIR / "requests"
    try:
        files = sorted(req_dir.glob("*.json"), key=lambda p: p.stat().st_mtime)
    except OSError:
        return
    for path in files[:4]:
        if time.time() - path.stat().st_mtime > REQUEST_STALE:
            try:
                path.unlink()
            except OSError:
                pass
            continue
        handle(path)


def prune():
    for p in (DIR / "results").glob("*.json"):
        try:
            if time.time() - p.stat().st_mtime > RESULT_KEEP:
                p.unlink()
        except OSError:
            pass


def main():
    for sub in ("requests", "results"):
        (DIR / sub).mkdir(parents=True, exist_ok=True)
    print(f"ops-ai-agent: {USER}@{HOST} -> {DIR}", flush=True)
    last_status = 0.0
    last_prune = 0.0
    while True:
        try:
            if time.time() - last_status >= STATUS_SECONDS:
                refresh_status()
                last_status = time.time()
        except Exception as e:  # noqa: BLE001 - keep the agent alive, show the error
            write_json(DIR / "state.json", {"ok": False, "host": HOST, "error": str(e)[:500],
                                            "at": now(), "agent": {"pid": os.getpid()}})
            time.sleep(5)
        try:
            handle_requests()
        except Exception as e:  # noqa: BLE001
            audit({"at": now(), "error": "request loop: " + str(e)[:300]})
        if time.time() - last_prune > 600:
            prune()
            last_prune = time.time()
        time.sleep(1.5)


if __name__ == "__main__":
    sys.exit(main())

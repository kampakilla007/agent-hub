#!/usr/bin/env python3
"""Build the JSF brain: merge every device report with the workspace project list.

Runs on the VPS (cron, every 5 min). Reads:
  * projects.json            -- agent-hub/workspace/projects.json (the list every machine syncs)
  * <devices>/<host>.json    -- one report per machine, pushed by workspace/reporter/report.{sh,ps1}
Writes <out> (default /opt/ops/data/brain.json) atomically. Standard library only.

  python3 brain-build.py --projects /opt/agent-hub/workspace/projects.json \
      --devices /opt/ops/data/devices --out /opt/ops/data/brain.json
"""
import argparse, datetime as dt, glob, json, os, sys, tempfile

STALE_MIN = 30  # a device that hasn't reported for this long is "offline"


def parse_time(s):
    try:
        return dt.datetime.fromisoformat(s.replace("Z", "+00:00"))
    except Exception:
        return None


def load(path):
    try:
        with open(path, encoding="utf-8-sig") as f:
            return json.load(f)
    except Exception as e:
        print(f"skip {path}: {e}", file=sys.stderr)
        return None


def build(projects_path, devices_dir, now=None):
    now = now or dt.datetime.now(dt.timezone.utc)
    plist = (load(projects_path) or {}).get("projects", [])
    reports = [r for r in (load(p) for p in sorted(glob.glob(os.path.join(devices_dir, "*.json")))) if r]

    devices, alerts = [], []
    for r in reports:
        seen = parse_time(r.get("reportedAt", ""))
        age = (now - seen).total_seconds() / 60 if seen else None
        online = age is not None and age <= STALE_MIN
        mem = r.get("memory") or {}
        disk = r.get("disk") or {}
        devices.append({
            "host": r.get("host"), "os": r.get("os"), "lastSeen": r.get("reportedAt"),
            "minutesAgo": None if age is None else round(age), "online": online,
            "cpus": r.get("cpus"), "load1": r.get("load1"),
            "memUsedPct": round(100 * mem["usedBytes"] / mem["totalBytes"]) if mem.get("totalBytes") and mem.get("usedBytes") is not None else None,
            "diskFreeGB": round(disk["freeBytes"] / 1e9, 1) if disk.get("freeBytes") else None,
            "agentsRunning": r.get("agentsRunning", []), "localModels": r.get("localModels", []),
            "projectCount": len(r.get("projects", [])),
        })
        if not online:
            alerts.append({"level": "info", "text": f"{r.get('host')} has not reported for {devices[-1]['minutesAgo']} min"})
        if disk.get("freeBytes") and disk["freeBytes"] < 10e9:
            alerts.append({"level": "warn", "text": f"{r.get('host')}: under 10 GB disk free"})

    # project name -> copies on each device
    copies = {}
    for r in reports:
        for p in r.get("projects", []):
            copies.setdefault(p["name"], []).append(dict(p, host=r.get("host")))

    hosts = [d["host"] for d in devices]
    names = [p["name"] for p in plist] + sorted(n for n in copies if n not in {p["name"] for p in plist})
    meta = {p["name"]: p for p in plist}
    projects = []
    for name in names:
        m = meta.get(name, {})
        cs = copies.get(name, [])
        gitc = [c for c in cs if c.get("git")]
        newest = max(gitc, key=lambda c: parse_time(c.get("lastCommitAt", "")) or dt.datetime.min.replace(tzinfo=dt.timezone.utc), default=None)
        heads = {c.get("head") for c in gitc}
        if name not in meta:
            status = "unlisted"
            alerts.append({"level": "info", "text": f"{name} is in ~/Projects on {', '.join(c['host'] for c in cs)} but not in projects.json"})
        elif not m.get("remote"):
            status = "not-in-git"
        elif not cs:
            status = "not-cloned"
        elif any(c.get("dirtyFiles") for c in gitc):
            status = "uncommitted"
        elif len(heads) > 1 or any(c.get("ahead") or c.get("behind") for c in gitc):
            status = "out-of-sync"
        else:
            status = "in-sync"
        if status == "uncommitted":
            for c in gitc:
                if c.get("dirtyFiles"):
                    alerts.append({"level": "warn", "text": f"{name}: {c['dirtyFiles']} uncommitted file(s) on {c['host']}"})
        projects.append({
            "name": name, "kind": m.get("kind"), "remote": m.get("remote"), "notes": m.get("notes"),
            "status": status,
            "on": [c["host"] for c in cs],
            "missingOn": [h for h in hosts if h not in {c["host"] for c in cs}],
            "newest": None if not newest else {k: newest.get(k) for k in ("host", "branch", "head", "lastCommitAt", "lastCommit", "lastAuthor")},
            "copies": [{k: c.get(k) for k in ("host", "git", "branch", "head", "lastCommitAt", "dirtyFiles", "ahead", "behind", "hasAGENTS", "hasCLAUDE", "hasNOTES")} for c in cs],
        })

    return {
        "schema": "jsf-brain/v1",
        "generatedAt": now.strftime("%Y-%m-%dT%H:%M:%SZ"),
        "summary": {
            "devices": len(devices), "online": sum(d["online"] for d in devices),
            "projects": len(projects), "inSync": sum(p["status"] == "in-sync" for p in projects),
            "needsAttention": sum(p["status"] in ("uncommitted", "out-of-sync", "unlisted") for p in projects),
            "notInGit": sum(p["status"] == "not-in-git" for p in projects),
        },
        "devices": devices, "projects": projects, "alerts": alerts,
    }


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--projects", default="/opt/agent-hub/workspace/projects.json")
    ap.add_argument("--devices", default="/opt/ops/data/devices")
    ap.add_argument("--out", default="/opt/ops/data/brain.json")
    a = ap.parse_args()
    brain = build(a.projects, a.devices)
    d = os.path.dirname(a.out) or "."
    fd, tmp = tempfile.mkstemp(dir=d, prefix=".brain.")
    with os.fdopen(fd, "w") as f:
        json.dump(brain, f, indent=2)
    os.chmod(tmp, 0o644)
    os.replace(tmp, a.out)
    s = brain["summary"]
    print(f"brain: {s['devices']} devices ({s['online']} online), {s['projects']} projects, {s['needsAttention']} need attention -> {a.out}")


if __name__ == "__main__":
    main()

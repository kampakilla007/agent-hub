# Handoff — macbook-pro — 2026-12-06

**For:** the agent working on the VPS (`vmi3533121`, `root@100.104.79.55`): OpenCode server or Claude Code.
**From:** Claude on the MacBook. That session can't reach the VPS, so this part is yours.

## Status

The ~/Projects workspace kit and the brain are built in `agent-hub` and tested on Linux
(the Windows script has not been run yet):

- `workspace/AGENTS.md`, `workspace/CLAUDE.md`: shared rules for OpenCode and Claude on every machine
- `workspace/projects.json`: the list of projects every machine keeps in `~/Projects`
- `workspace/setup-mac.sh`, `workspace/setup-windows.ps1`: make `~/Projects` identical and install the reporter
- `workspace/reporter/report.sh`, `report.ps1`: every 15 min each machine pushes
  `/opt/ops/data/devices/<host>.json` (schema `jsf-device-report/v1`) over SSH (`ssh vps`)
- `brain/brain-build.py`: merges `projects.json` with all device reports into `/opt/ops/data/brain.json`

Device reports go to `devices/`, **not** `hosts/`, so the existing SERVERS panel is untouched.

## VPS TODO

- [ ] **Get agent-hub onto the VPS.** `git clone https://github.com/kampakilla007/agent-hub.git /opt/agent-hub`
      (or use the Forgejo mirror if one exists), then add a pull to cron:
      `*/5 * * * * root git -C /opt/agent-hub pull --ff-only -q`
- [ ] **Make the folders.** `mkdir -p /opt/ops/data/devices && chown 1000:1000 /opt/ops/data/devices`
- [ ] **Build the brain on cron.** Create `/etc/cron.d/jsf-brain` containing
      `*/5 * * * * root python3 /opt/agent-hub/brain/brain-build.py >> /var/log/jsf-brain.log 2>&1`,
      then run it once by hand and check that `/opt/ops/data/brain.json` appears.
- [ ] **Add the API to jsf-ops** (`/opt/ops/app/server.js`): `GET /api/brain` returns `data/brain.json` as-is
      (404 with `{"error":"no brain yet"}` if the file is missing). Use the same auth and read-only conventions as `/api/host`.
- [ ] **Add a BRAIN panel to the page.** Put it in the Overview area, which currently sits on "Checking…".
  - A summary line from `summary`: devices online/total, projects in sync, needs attention, not in git.
  - One card per **project**: name, `status` chip (in-sync / out-of-sync / uncommitted / not-in-git /
    not-cloned / unlisted), `newest` (host, time, commit subject), and the hosts it's `on` / `missingOn`.
  - One row per **device**: online dot, minutes ago, load, mem %, disk free, `agentsRunning`, model count.
  - An `alerts` list.
  - Keep the existing dark style. Refresh every 60 s.
- [ ] Optional: show `devices/*.json` hosts on the SERVERS panel too. They have `cpus`, `load1`,
      `memory`, `disk` and `uptimeSeconds`, but not apt or hermes fields.
- [ ] **Rebuild and verify.** `cd /opt/ops && docker compose up -d --build`. `/api/brain` should return 200,
      there should be no `sk-` in the response, and the panel should render with zero device files.
- [ ] Update `_hub/OPS.md` with the brain section, then commit and push.

## Open questions

- Code home: Forgejo (`:3000`) with a GitHub mirror is recommended. `projects.json` remotes are
  `null` until each project is pushed somewhere. Jamie decides.
- `drone-mapper` (177 MB incl. `.venv`) needs a `.gitignore` for `.venv/`, `uploads/` and `*.log`
  before its first commit. Large imagery goes to Drive.

## Secrets

None in this note.

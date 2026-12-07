# workspace/ — one identical ~/Projects on every machine

| File | What it does |
|---|---|
| `AGENTS.md` | Rules for every agent. Linked/copied to `~/Projects/AGENTS.md` and OpenCode's global `~/.config/opencode/AGENTS.md` |
| `CLAUDE.md` | `@AGENTS.md` + Claude notes. Linked/copied to `~/Projects/CLAUDE.md`; `~/.claude/CLAUDE.md` gets `@~/Projects/AGENTS.md` |
| `projects.json` | The projects every machine keeps in `~/Projects`. Add a project here + give it a remote, and every machine gets it on the next setup run |
| `setup-mac.sh` | macOS: build/refresh `~/Projects`, install instructions, install the launchd reporter |
| `setup-windows.ps1` | Windows: same, with junctions and a scheduled task |
| `reporter/report.sh` / `report.ps1` | Every 15 min: machine stats + git status of each project → VPS `/opt/ops/data/devices/<host>.json` |
| `../brain/brain-build.py` | On the VPS: merges the reports into `/opt/ops/data/brain.json` for ops.jsfvps.com |

## Run it

```bash
# macOS (plan first, then apply)
bash ~/agent-hub/workspace/setup-mac.sh
bash ~/agent-hub/workspace/setup-mac.sh --apply
```

```powershell
# Windows (run from outside the agent-hub folder)
cd $HOME
powershell -ExecutionPolicy Bypass -File "$HOME\agent-hub\workspace\setup-windows.ps1"
powershell -ExecutionPolicy Bypass -File "$HOME\agent-hub\workspace\setup-windows.ps1" -Apply
```

After the first run, `agent-hub` lives at `~/Projects/agent-hub` and `~/agent-hub` is a link to it,
so `sync.sh`, the OpenCode plugin and old instructions keep working.

The reporter pushes with `ssh vps`, so each machine needs its key enrolled (`_hub/SSH-KEYS.md`)
and Tailscale running. Without that it still writes `~/.local/state/jsf-ops/report.json` locally.

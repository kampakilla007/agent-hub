# CORTX project scanner

Reports the projects on this machine to **CORTX**, the fleet's shared Obsidian
vault. Each machine runs the scanner once (manually or scheduled); the dashboard
files what it finds into `10 Projects/<slug>/_hub.md` and keeps a per-machine
record at `30 Infrastructure/Project Scan <host>.md`.

- Dashboard page: `http://100.104.79.55:8088` → **CORTX** (tailnet only)
- Web vault: `http://100.104.79.55:5147`
- Endpoint: `POST /api/cortx/ingest`

## Run it

Windows (PowerShell):

```powershell
irm http://100.104.79.55:8088/api/cortx/scan-script?os=windows -OutFile "$env:TEMP\cortx-scan.ps1"
powershell -NoProfile -ExecutionPolicy Bypass -File "$env:TEMP\cortx-scan.ps1"
```

Linux / macOS:

```bash
curl -fsSL http://100.104.79.55:8088/api/cortx/scan-script?os=unix | bash
```

From this repo instead of the server:

```powershell
.\scripts\cortx-scan.ps1 -DryRun          # preview only
.\scripts\cortx-scan.ps1 -Root C:\code -MaxDepth 5
```

```bash
DRY_RUN=1 ./scripts/cortx-scan.sh
ROOT=$HOME/code MAX_DEPTH=5 ./scripts/cortx-scan.sh
```

## What it sends

| Field | Meaning |
|---|---|
| `host` | machine name (lowercased `COMPUTERNAME` / `hostname -s`) |
| `platform` | OS version string |
| `projects[]` | `name`, `path`, `kind` (`git` \| `folder`), `branch`, `remote` |

Remotes have credentials stripped (`https://token@host/...` → `https://host/...`).
It skips `node_modules`, `AppData`, `Library`, `.cache`, `dist`, `build`, `target`,
hidden folders and symlinks, and never descends into a git repo it already found.

## Scheduling (optional)

Windows — daily at 09:00:

```powershell
schtasks /create /tn "CORTX Project Scan" /sc daily /st 09:00 `
  /tr "powershell -NoProfile -ExecutionPolicy Bypass -Command \"irm http://100.104.79.55:8088/api/cortx/scan-script?os=windows -OutFile $env:TEMP\cortx-scan.ps1; & $env:TEMP\cortx-scan.ps1\"" /f
```

Linux / macOS — `crontab -e`:

```cron
17 9 * * * OPS_URL=http://100.104.79.55:8088 /home/you/agent-hub/scripts/cortx-scan.sh >> ~/.cortx-scan.log 2>&1
```

## Notes

- Idempotent: each host keeps one `<!-- scan:host -->` block per hub note, so
  re-running only refreshes last-seen/path/branch. Human-written hub content is
  never overwritten.
- If the server sets `CORTX_INGEST_TOKEN`, pass it via `-Token` /
  `CORTX_TOKEN=<token>`.
- Nothing leaves the tailnet.

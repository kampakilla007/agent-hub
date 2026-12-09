# CORTX project scanner

Reports the projects on this machine to **CORTX**, the fleet's shared Obsidian
vault. Each machine runs the scanner (manually or scheduled); the dashboard files
what it finds into `10 Projects/<slug>/_hub.md` and keeps a per-machine record at
`30 Infrastructure/Project Scan <host>.md`.

- Dashboard page: `http://100.104.79.55:8088` → **CORTX** (tailnet only)
- Web vault: `http://100.104.79.55:5147`
- Endpoint: `POST /api/cortx/ingest`

Run this on every machine you work from — Mac, Windows, Linux, work laptop.

## Token (one-time, per machine)

`POST /api/cortx/ingest` requires a shared token. Save it once and the scanner
picks it up automatically — the value is **not** in this repo or the vault:

```bash
mkdir -p "$HOME/.cortx" && chmod 700 "$HOME/.cortx"
# paste the token when prompted, then it is never echoed again:
read -r T && printf '%s\n' "$T" > "$HOME/.cortx/token" && chmod 600 "$HOME/.cortx/token"
```

```powershell
New-Item -ItemType Directory -Force "$env:LOCALAPPDATA\cortx" | Out-Null
# paste the token when prompted:
$t = Read-Host -AsSecureString | ForEach-Object { [Runtime.InteropServices.Marshal]::PtrToStringAuto([Runtime.InteropServices.Marshal]::SecureStringToBSTR($_)) }
Set-Content -Path "$env:LOCALAPPDATA\cortx\token" -Value $t -NoNewline
icacls "$env:LOCALAPPDATA\cortx\token" /inheritance:r /grant:r "$($env:USERNAME):(F)" | Out-Null
```

Where the token lives when you need it again: on the VPS at
`/etc/cortx/ingest-token` (root-only, mode 600) — `ssh vps sudo cat /etc/cortx/ingest-token`.
Deliberately outside `/opt/ops`, because that tree is git-backed and auto-pushed
every 15 minutes. Rotate by changing `CORTX_INGEST_TOKEN` in `/opt/ops/.env`,
`docker compose up -d ops`, then updating `/etc/cortx/ingest-token` and the token
file on each machine.

The scanner resolves it in this order: `CORTX_TOKEN` env / `-Token` parameter, then
the token file above. A scan without it fails with `401 bad token`.

## Run it once

macOS / Linux — POSIX `sh`, needs only `curl` and (optionally) `git`:

```bash
curl -fsSL http://100.104.79.55:8088/api/cortx/scan-script?os=unix | sh
```

Windows:

```powershell
irm http://100.104.79.55:8088/api/cortx/scan-script?os=windows -OutFile "$env:TEMP\cortx-scan.ps1"
powershell -NoProfile -ExecutionPolicy Bypass -File "$env:TEMP\cortx-scan.ps1"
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

The unix script deliberately avoids GNU-only flags (`find -maxdepth`, `-printf`)
and any Python dependency, so it works on a stock macOS box (BSD `find`, no
Xcode command line tools required) as well as Linux.

## What it sends

| Field | Meaning |
|---|---|
| `host` | machine name (lowercased `COMPUTERNAME` / `hostname -s`) |
| `platform` | OS version string |
| `projects[]` | `name`, `path`, `kind` (`git` \| `folder`), `branch`, `remote` |

Remotes have credentials stripped (`https://token@host/...` → `https://host/...`).
It skips `node_modules`, `AppData`, `Library`, `.cache`, `dist`, `build`, `target`,
hidden folders and symlinks, does not descend into a git repo it already found,
and caps at 400 projects.

## Schedule it (00:30 and 12:30)

Two runs a day is the target: midnight-ish so the brain is current by morning,
midday so it is current by evening.

macOS / Linux — `crontab -e`:

```cron
30 0,12 * * * OPS_URL=http://100.104.79.55:8088 sh "$HOME/agent-hub/scripts/cortx-scan.sh" >> "$HOME/.cortx-scan.log" 2>&1
```

macOS note: a cron job cannot read `~/Desktop`, `~/Documents` etc. until the
`cron` binary has Full Disk Access (System Settings → Privacy & Security → Full
Disk Access). Grant it once, or point `ROOT` at a folder outside those.

cron also does not wake a sleeping Mac, so a laptop shut at midnight just scans
at 12:30. To get the midnight run too:

```bash
sudo pmset repeat wakeorpoweron MTWRFSU 00:25:00   # cancel: sudo pmset repeat cancel
```

Windows — one task, two triggers (00:30 and 12:30). Run this in an **elevated**
PowerShell (the `S4U` logon type is what lets it run while you are signed out):

```powershell
$dir = "$env:LOCALAPPDATA\cortx"
$exe = "$env:SystemRoot\System32\WindowsPowerShell\v1.0\powershell.exe"
$arg = "-NoProfile -WindowStyle Hidden -ExecutionPolicy Bypass -File `"$dir\scan-daily.ps1`""
$act = New-ScheduledTaskAction -Execute $exe -Argument $arg -WorkingDirectory $dir
$trg = @((New-ScheduledTaskTrigger -Daily -At 00:30),
         (New-ScheduledTaskTrigger -Daily -At 12:30))
$set = New-ScheduledTaskSettingsSet -StartWhenAvailable `
         -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries `
         -MultipleInstances IgnoreNew -ExecutionTimeLimit (New-TimeSpan -Minutes 30)
$prn = New-ScheduledTaskPrincipal -UserId "$env:COMPUTERNAME\$env:USERNAME" `
         -LogonType S4U -RunLevel Limited
Register-ScheduledTask -TaskName 'CORTX Project Scan' -Action $act -Trigger $trg `
  -Settings $set -Principal $prn -Force
```

Why the fiddly bits: `-AllowStartIfOnBatteries` is off by default, so a laptop
would skip the midnight run on battery; `S4U` avoids storing a password while
still running signed-out; and because an `S4U` task has no interactive profile,
the wrapper uses absolute paths instead of `%LOCALAPPDATA%`/`%TEMP%`.

`scan-daily.ps1` re-downloads the current scanner from the dashboard, runs it,
and appends to `%LOCALAPPDATA%\cortx\scan.log` (rotates at 1 MB) — so a
server-side scanner update reaches every machine without touching the task.

## Verify

```bash
curl -s http://100.104.79.55:8088/api/cortx | python3 -c 'import json,sys; d=json.load(sys.stdin); print([s["host"] for s in d["scans"]])'
```

Or open the CORTX page: the machine should be listed under **Agent discovery**.

## Notes

- Idempotent: each host keeps one `<!-- scan:host -->` block per hub note, so
  re-running only refreshes last-seen/path/branch. Human-written hub content is
  never overwritten.
- The ingest token is required (see **Token** above); the scanner reads it from
  the token file, so scheduled runs need nothing extra once it is installed.
- Nothing leaves the tailnet.

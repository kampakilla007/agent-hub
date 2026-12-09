# CLAUDE.md

Read `AGENTS.md` in this repo first — it is the shared instruction file for every
agent on this fleet and applies to Claude Code too.

Key points for working here:

- **CORTX is the shared brain.** Project notes, research, runbooks and status go
  in the Obsidian vault on the VPS (`/opt/obsidian/vaults/Command Center`,
  web UI `http://100.104.79.55:5147`, tailnet only). Read `AGENT-GUIDE.md` at
  the vault root before your first write. Do not scatter notes in loose files.
- All model traffic goes through the VPS OmniRoute gateway; free models only.
- No secrets in synced files, repos, Drive or chat.
- Archive, never delete.
- Pull before you work, push when you're done; keep `VPS-BRIEFING.md` accurate.

## New machine? Register it with CORTX

A fresh machine is invisible to CORTX until its projects are reported. After
cloning this repo, run the scanner once, then schedule it — details in
`CORTX-SCANNER.md`.

macOS / Linux (POSIX `sh`, no dependencies beyond `curl` and `git`):

```bash
curl -fsSL http://100.104.79.55:8088/api/cortx/scan-script?os=unix | sh
```

Windows (PowerShell):

```powershell
irm http://100.104.79.55:8088/api/cortx/scan-script?os=windows -OutFile "$env:TEMP\cortx-scan.ps1"
powershell -NoProfile -ExecutionPolicy Bypass -File "$env:TEMP\cortx-scan.ps1"
```

It finds git repos and project folders under `$HOME`, strips credentials from
remotes, and posts them to `POST /api/cortx/ingest`. Each machine keeps one
`<!-- scan:<host> -->` block per hub note, so re-running only refreshes
last-seen/path/branch and never touches human-written content.

Then schedule it (midnight + morning + evening keeps the brain current):

```bash
# macOS / Linux: crontab -e
30 0,9,18 * * * OPS_URL=http://100.104.79.55:8088 sh "$HOME/agent-hub/scripts/cortx-scan.sh" >> "$HOME/.cortx-scan.log" 2>&1
```

```powershell
# Windows: one task, three daily triggers
$act = New-ScheduledTaskAction -Execute "powershell.exe" -Argument "-NoProfile -ExecutionPolicy Bypass -File `"$env:LOCALAPPDATA\cortx\scan-daily.ps1`""
$trg = @((New-ScheduledTaskTrigger -Daily -At 00:30),(New-ScheduledTaskTrigger -Daily -At 09:00),(New-ScheduledTaskTrigger -Daily -At 18:00))
Register-ScheduledTask -TaskName 'CORTX Project Scan' -Action $act -Trigger $trg -Force
```

Verify: `http://100.104.79.55:8088/api/cortx` should list the machine under
`scans`, and `30 Infrastructure/Project Scan <host>.md` should exist in the vault.


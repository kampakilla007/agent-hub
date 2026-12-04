# Replicating the Google Drive setup on every computer

Goal: identical layout and identical agent behaviour everywhere. Google Drive is
the source of truth; git (`agent-hub`) is still the source of truth for the
instructions/config that all agents share.

## Layout (same on every machine)

```
<Google Drive>\Projects\
    CiscoStudy\
    consolidation\
    drone-mapper\
    model-bench\
    netops-hub\
    poly-strata\
    typing-practice\
    agent-hub\
```

The old local paths (`~/Documents/Default Project/<name>` and `~/agent-hub`) are
directory junctions pointing into that folder. Nothing is duplicated locally.

## Windows — one command per computer

```powershell
git pull
powershell -ExecutionPolicy Bypass -File "$HOME\agent-hub\scripts\bootstrap-drive-windows.ps1"
```

If auto-detection cannot find the Drive folder, pass it explicitly:

```powershell
powershell -ExecutionPolicy Bypass -File "$HOME\agent-hub\scripts\bootstrap-drive-windows.ps1" -DriveRoot "C:\Users\<you>\Google Drive"
```

The bootstrap:
1. installs Google Drive for Desktop if missing,
2. requires you to be signed in (choose **Mirror files**, not streaming),
3. copies both plugins into `~\.config\opencode\plugins`,
4. wires `~/agent-hub/AGENTS.md` into global `opencode.jsonc` instructions,
5. runs `scripts\google-drive-sync.ps1 -Action setup`,
6. runs `-Action verify`.

## What every agent does (already in AGENTS.md)

- `agent-hub-sync.js` — git pull on session start, git push on session idle.
- `google-drive-sync.js` — `-Action verify` on session start, `-Action save` on
  session idle. Both plugins come from this repo via `sync.sh`, so every machine
  gets the same pair.

## Manual checks

```powershell
powershell -ExecutionPolicy Bypass -File "$HOME\agent-hub\scripts\google-drive-sync.ps1" -Action status
powershell -ExecutionPolicy Bypass -File "$HOME\agent-hub\scripts\google-drive-sync.ps1" -Action verify
```

## macOS — one command on the Mac

```bash
git pull
bash "$HOME/agent-hub/scripts/bootstrap-drive-mac.sh"
# or, if auto-detection misses the Drive folder:
bash "$HOME/agent-hub/scripts/bootstrap-drive-mac.sh" "$HOME/Google Drive"
```

The Mac uses `scripts/google-drive-sync.sh` with the same actions
(`setup`, `save`, `verify`, `status`). The shared plugin detects the OS and runs
the PowerShell script on Windows or the shell script on macOS, so behaviour is
identical. Drive for Desktop on macOS installs as `Google Drive File Stream.app`.

## Console / OpenCode Go (all devices)

Go does not sync files. On every device run `/connect` and choose the same
workspace, then set the shared instructions and free-models policy described in
`CONSOLE-SETUP.md`. `sync.sh` and both bootstraps install
`scripts/install-global-instructions.js`, which adds
`"instructions": ["~/agent-hub/AGENTS.md"]` to the global config. That is the
no-admin-rights replacement for a global `AGENTS.md` symlink.

## Notes

- Do not create local copies of projects outside `<DriveRoot>/Projects`.
- `.git` folders live inside Drive too; that is intentional.
- `poly-strata` is large (~7,800 files / 146 MB) — first sync takes a while.
- Keep Drive in **Mirror** mode (not streaming) so the files are real local
  folders that git and the agents can work in directly.

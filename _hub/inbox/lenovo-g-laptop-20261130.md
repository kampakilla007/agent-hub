# Handoff — lenovo-g-laptop — 2026-11-30

## Status
Cloud consolidation is in place. Drive `Projects/_hub/` now holds the shared rules,
manifest, sync scripts, per-machine state, and a redacted context document.
Local `agent-hub` repo mirrors `_hub/` and the commit was pushed to `origin/main`.

## Changed / created
- Drive `Projects/_hub/AGENTS.md`, `INDEX.md`, `SYNC.md`, `manifest.json`, `models.md`, `SECRETS-ROTATION.md`
- Drive `Projects/_hub/redacted/project-status.md` (secrets removed)
- Drive `Projects/_hub/scripts/sync-hub.ps1`, `sync-hub.sh`, `README.md`
- Drive `Projects/_hub/state/lenovo-g-laptop.json`
- Local `C:\Users\jforsyth\agent-hub\_hub\` mirrors the same files

## Archived (moved, not deleted)
- `Projects/_archive/drone-mapper/` — old duplicate from `Computers > My Laptop > Documents > Default Project`
- `Projects/_archive/consolidation/` — old empty folder
- `Projects/_archive/_upload-test.txt` — upload verification artifact

## Open questions / next agent TODO
- [ ] Owner rotates credentials listed in `_hub/SECRETS-ROTATION.md` (7 items).
- [ ] Other machines run `_hub/scripts/sync-hub.ps1` or `sync-hub.sh` and create their own `state/<hostname>.json`.
- [ ] Google Drive for Desktop is installed on this host but not signed in/mounted, so no local `Projects/` junctions are active here yet.
- [ ] Legacy `Computers > My Laptop > Documents > Default Project` still holds config scripts and resumes — decide whether to move into `Projects/`.
- [ ] `sync-hub.ps1` needs ASCII-only content for Windows PowerShell 5.1 (em dash caused a parse error, already fixed).

## Secrets
None in this note (see AGENTS.md rule 2).

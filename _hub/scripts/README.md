# Sync scripts

Copy these into `agent-hub/_hub/scripts/` (they are also in Drive `Projects/_hub/scripts/`).

* **Windows:** `powershell -ExecutionPolicy Bypass -File "$HOME\agent-hub\_hub\scripts\sync-hub.ps1"`
  * Override the Drive mount with `-DriveRoot "G:\My Drive"`.
* **macOS / Linux:** `bash "$HOME/agent-hub/_hub/scripts/sync-hub.sh"`
  * Override with `DRIVE_ROOT="/Users/<you>/Google Drive" bash sync-hub.sh`.

Both scripts:
1. Pull the `agent-hub` git repo.
2. Copy the cloud `_hub` into `~/agent-hub/_hub` so local agents read the same rules.
3. Write `_hub/state/<hostname>.json` back to the cloud.

They refuse to run if the Drive `Projects/` folder is not mounted — they will **not** create a second, divergent copy on the local disk.

For full bootstrap (install Drive for Desktop, create junctions, install plugin), see the other agent's `REPLICATE.md` and `scripts/bootstrap-drive-windows.ps1` / `bootstrap-drive-mac.sh` in Drive.

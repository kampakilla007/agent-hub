# SYNC — How cloud consolidation works

## Principles

1. **Google Drive `Projects/` is the source of truth for project files.**
2. **`agent-hub` git is the source of truth for shared config/instructions.**
3. **Nothing is permanently deleted.** Superseded copies move to `Projects/_archive/`.
4. **No secrets in either one.** Secrets stay in the encrypted vault on the owning machine.

## Layout

```
<Drive>/Projects/
  _hub/         ← this folder: rules, manifest, state, inbox, scripts
  _archive/     ← old / duplicate / conflict copies
  agent-hub/    ← git repo (clone + pull/push)
  <projects>/
```

Legacy local paths (`~/Documents/Default Project/<name>`, `~/agent-hub`) should be
**directory junctions** pointing into `<Drive>/Projects/`, so there is only one physical copy.

## Start-of-session checklist (every agent, every machine)

1. Confirm Google Drive for Desktop is signed in and `Projects/` is visible locally.
2. `git -C ~/agent-hub pull --ff-only` (or `git pull` inside the repo).
3. Run the hub sync script:
   * Windows: `powershell -ExecutionPolicy Bypass -File "$HOME\agent-hub\_hub\scripts\sync-hub.ps1"`
   * macOS/Linux: `bash "$HOME/agent-hub/_hub/scripts/sync-hub.sh"`
4. Read `_hub/AGENTS.md`, `_hub/manifest.json`, and your `_hub/state/<hostname>.json`.
5. Check `_hub/inbox/` for notes addressed to you.

## End-of-session checklist

1. Save work inside the Drive `Projects/` tree.
2. Commit + push any `agent-hub` changes.
3. Update `_hub/state/<hostname>.json` (`lastSync`, `changedFiles`, `notes`).
4. If work is unfinished, write `_hub/inbox/<hostname>-<YYYYMMDD>.md`.
5. Re-run the sync script.

## Conflict rules

* Drive's newest `lastWrite` wins.
* Before overwriting a locally modified file, copy it to `_archive/` as `<name>-conflict-<hostname>`.
* Never resolve a conflict by silently deleting either version.
* If a project is moved, update `_hub/manifest.json` in the same session.

## If Drive for Desktop is not mounted

The sync scripts will detect this and stop with a clear message — they will **not** create a
second copy of `Projects/` on the local disk. Sign in to Drive for Desktop first, or pass the
mounted path explicitly with `-DriveRoot` (Windows) / `DRIVE_ROOT` (macOS).

## Machine state files

`_hub/state/<hostname>.json` is one file per machine so agents never overwrite each other.
Create yours on first sync using the existing file as a template.

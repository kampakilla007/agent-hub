# INDEX — What lives where

Plain-language map of the consolidated cloud workspace. Read `AGENTS.md` first for the rules.

## Drive `Projects/` (the source of truth)

| Path | What it is | Who should read it |
|------|------------|--------------------|
| `_hub/AGENT-BRIEFING.md` | Onboarding for a new agent — fleet, gateway, rules | Paste into any new agent first |
| `_hub/AGENTS.md` | Rules every agent follows | Everyone, every session |
| `_hub/INDEX.md` | This file — orientation | Everyone |
| `_hub/manifest.json` | Machine-readable project registry | Agents / scripts |
| `_hub/SYNC.md` | Sync procedure and conflict rules | Everyone |
| `_hub/BACKUPS.md` | What is backed up (Forgejo → cbitlab live; whole-VPS plan) and how to restore | Everyone |
| `_hub/models.md` | Free-model inventory (no keys) | Everyone |
| `_hub/redacted/project-status.md` | Full context, secrets removed | Everyone |
| `_hub/SECRETS-ROTATION.md` | What to rotate after the leak | Owner + agents doing rotation |
| `_hub/inbox/` | Cross-agent handoff notes | Everyone |
| `_hub/state/` | One JSON per machine | Agents + scripts |
| `_hub/scripts/` | Windows + Mac sync scripts | Everyone |
| `_archive/` | Old/duplicate copies, nothing deleted | Anyone investigating history |
| `agent-hub/` | Git repo: shared config + instructions | Everyone (`git pull`) |
| `agent-hub/ops-study/` | OPS Study Mode source (ENCOR/ENARSI guides, flashcards, CML labs, daily tasks) — live at <https://ops.jsfvps.com/study/> | Everyone; see `ops-study/README.md` |
| `CiscoStudy/` | Cisco study notes/labs | Agent working that project |
| `drone-mapper/` | Autel drone mapping web app (`app.py`, `static/`, `uploads/`, `analysis/`) | Agent working that project |
| `model-bench/` | Model benchmarking | Agent working that project |
| `netops-hub/` | Network operations notes | Agent working that project |
| `poly-strata/` | PolyStrata project | Agent working that project |
| `typing-practice/` | Typing practice app | Agent working that project |

## Related but outside `Projects/`

* Local Windows MCP project: `C:\Users\jforsyth\Documents\Default Project\autel-drone-mapping` (has `.git` and `.venv`; wired into `opencode.jsonc` as MCP `autel-drone-mapping`).
* `~/Projects/trapper` — voice assistant ("Hey Trapper"). Phase 0 deployed as a user systemd service on `ubuntu-cbitlab` (`100.104.15.122:8090`, tailnet only). Local git only; no remote yet. See `trapper/STATUS.md` and `_hub/inbox/macbook-pro-20261209.md`.
* Legacy Drive folder `Computers > My Laptop > Documents > Default Project` still contains an older `drone-mapper` copy plus config files/resumes. Treat `Projects/` as canonical.

## Secrets

There are **no secrets in this hub**. The only safe source is the encrypted vault on the owning machine (path and passphrase are deliberately not recorded here). See `SECRETS-ROTATION.md`.

## Quick start on a new machine

```powershell
# Windows
git pull
powershell -ExecutionPolicy Bypass -File "$HOME\agent-hub\_hub\scripts\sync-hub.ps1"
```

```bash
# macOS / Linux
git -C "$HOME/agent-hub" pull --ff-only
bash "$HOME/agent-hub/_hub/scripts/sync-hub.sh"
```

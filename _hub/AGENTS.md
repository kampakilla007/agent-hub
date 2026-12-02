# AGENTS.md — Canonical Shared Instructions (Cloud Hub)

**Source of truth:** Google Drive → `Projects/_hub/AGENTS.md`
**Mirror:** `agent-hub` git repo → `_hub/AGENTS.md`
**Last updated:** 2026-11-30

Every agent on every machine must read this file at session start and obey it.

---

## 1. Model policy (non-negotiable)

* **Free models only.** Never use a paid model. The OpenRouter account has a $20 balance that must stay untouched.
* Prefer `auto/*` aliases (e.g. `auto/best-free`, `auto/offline`, `auto/coding:free`) and `:free` model IDs.
* All model traffic goes through the VPS OmniRoute gateway: `http://100.104.79.55:20128/v1` (Tailscale only — start Tailscale first).
* Never paste real API keys into a repo, a Drive file, or chat. Use placeholders; the gateway holds the real keys.

## 2. Secrets policy (non-negotiable)

* No passwords, API keys, passphrases, or private keys in ANY synced file — Drive, git, or chat.
* Secrets live only in the encrypted vault on the owning machine.
* If a secret was ever synced, follow `_hub/SECRETS-ROTATION.md` and rotate it.
* The redacted context document is `_hub/redacted/project-status.md`. Never recreate the unredacted copy in the cloud.

## 3. Cloud layout / path rules

```
<Google Drive>/Projects/
├── _hub/                  # shared instructions, manifest, state, inbox
├── _archive/              # old/duplicate copies — never delete, just move here
├── agent-hub/             # git repo: shared config + instructions
└── <project folders>      # CiscoStudy, drone-mapper, model-bench,
                           # netops-hub, poly-strata, typing-practice
```

* **Drive `Projects/` is the source of truth for project files.**
* **`agent-hub` git is the source of truth for config/instructions.**
* Legacy local paths `~/Documents/Default Project/<name>` and `~/agent-hub` should be directory junctions into the Drive `Projects/` tree, not separate copies.
* Never edit a file found only in a legacy path — resolve its Drive counterpart first.

## 4. Sync protocol

1. At session start: run `scripts/sync-hub.ps1` (Windows) or `scripts/sync-hub.sh` (macOS).
2. Read `_hub/manifest.json` to discover projects and their status.
3. Work on project files inside the Drive `Projects/` tree (or its local junction).
4. Write handoff notes to `_hub/inbox/<hostname>-<date>.md` when work is unfinished.
5. Update `_hub/state/<hostname>.json` with what changed.
6. At session end: commit + push `agent-hub` changes, then run the sync script again.

Conflict rule: **newest `lastWrite` in Drive wins**. If two machines edited the same file, keep both — copy the loser to `_archive/` with a `-conflict-<hostname>` suffix, then merge manually.

## 5. Machine roster

| Machine | OS | State file |
|---------|----|------------|
| lenovo-g-laptop | Windows | `state/lenovo-g-laptop.json` |
| Windows desktop | Windows | `state/<hostname>.json` |
| MacBook Pro | macOS | `state/<hostname>.json` |
| VPS (vmi3533121) | Linux | manual handoff — no Drive mount |

## 6. Infrastructure quick reference (no secrets)

* VPS: `89.117.23.163` / Tailscale `100.104.79.55`, hostname `vmi3533121`
* OmniRoute gateway: `http://100.104.79.55:20128`
* OpenCode web UI: `http://100.104.79.55:4096/app`
* SSH is key-only; per-machine keys: `_hub/SSH-KEYS.md` (break-glass: `vps_key_moba`).

## 7. Project status snapshot

* Bitcloudit.com — live, SSL + Cloudflare
* CPUVets.com — built, awaiting hosting
* 3D container project — v7 with logo emboss in progress
* Pi5 / 7" screen / EF ECOFLOW 25000 case — existing design at `Documents/Default Project/JSFI_CASE_Pi5_Screen_PowerBank.3mf`

## 8. Rules

1. Free models only.
2. No secrets in synced files.
3. Sync before work, push after work.
4. Archive, never delete.
5. Keep `_hub/manifest.json` and your state file current.
6. Use `_hub/inbox/` for cross-agent handoffs instead of assuming another agent saw your chat.

# AGENTS.md — Shared Instructions for All opencode Instances

## Last Updated: December 4, 2026

**Setting up a new machine or a new agent?** Read `_hub/AGENT-BRIEFING.md` first — it covers the
fleet, the gateway, and the per-OS setup checklist for Windows and macOS.

**One workspace on every machine:** `~/Projects` (identical everywhere, OpenCode + Claude share it).
Set up or refresh it with `workspace/setup-mac.sh --apply` / `workspace/setup-windows.ps1 -Apply`.
See `workspace/README.md`.

---

## Infrastructure Overview
- **VPS:** 89.117.23.163 (Tailscale: 100.104.79.55)
- **OmniRoute Gateway:** http://100.104.79.55:20128 — dashboard password is in the password manager
  and the gateway's own auth (2FA on). No secret is stored in this repo.
- **Default Model:** vps-gateway/openrouter/nvidia/nemotron-3-ultra-550b-a55b:free
  (tip: raw OpenRouter IDs carry the `openrouter/` prefix on the gateway)
- **Free Models Only:** Never use paid models

## SSH Access

One key per machine; only the public half is ever shared. Full enrollment/revocation procedure:
`_hub/SSH-KEYS.md`.

```bash
# Any enrolled machine (Tailscale address — preferred; the public IP drops
# connections at random while SSH scanners fill the pre-auth slots)
ssh vps        # ~/.ssh/config -> root@100.104.79.55
ssh jsfai      # ~/.ssh/config -> jforsyth@100.125.73.21

# Without a config entry
ssh -i ~/.ssh/<machine-key> root@100.104.79.55
```

- SSH is key-only: `PasswordAuthentication no`, `PermitRootLogin prohibit-password`.
- The root password is for the Hostinger console / recovery only. Never share it with a machine —
  enroll its public key instead.
- `vps_key_moba` is break-glass and opens **both** the VPS and `jsfai-server`; retire it once every
  machine is enrolled.

## Model Access (all devices)
- All models go through the **VPS OmniRoute gateway**: base URL
  `http://100.104.79.55:20128/v1` (Tailscale only — start Tailscale first).
- Shared provider config lives in `opencode/cloud.json`; `sync.sh` installs it
  on a device's first run. Merge it manually if a device already has a config.
- The gateway mirrors the full OpenRouter catalog. Keep the `:free` variants
  and `auto/*` aliases for everyday use; add named models to `cloud.json` as needed.
- Never put the actual OmniRoute/OpenRouter API key in this repo — use the
  placeholder and let each gateway hold the real key.

## Google Drive — Source of Truth for All Projects
- **Drive root:** auto-detected (usually `C:\Users\jorsyth\Google Drive`); override in `google-drive.config.json` or via `-DriveRoot`.
- **Projects live in:** `<DriveRoot>\Projects\`. This includes the 7 projects under `Default Project` **and** `agent-hub` itself.
- **Old paths still work:** each original path is a directory junction pointing into Drive. Work normally; every write lands in Google Drive.
- **One shared process:** `scripts\google-drive-sync.ps1` (Windows) or `scripts/google-drive-sync.sh` (macOS) — every agent uses the same actions, not a bespoke process.
  - `setup` — move projects into Drive and create the junctions/symlinks (one-time / repair).
  - `save` — confirm all projects are Drive-backed (runs on session idle).
  - `verify` — check Drive root, config, plugin, links and docs (runs on session start).
  - `status` — human-readable overview.
  - Windows only: `-Action pull` — pull `agent-hub` (kept separate; the git plugin also does this).
- **Git is still in the loop:** `agent-hub-sync.js` continues to pull on start and push on idle. Drive is added alongside git, not instead of it. Note that `.git` folders now live inside Drive too.
- **Never create a second copy of a project outside Drive.** If you need a scratch copy, put it inside `<DriveRoot>\Projects\` or delete it when done.

## OpenCode Agent Sync (all devices)
- **OpenCode Go / Console** provides models, budgets, policies and shared
  instructions to every `/connect`-ed device — it does **not** sync local files.
- **Global instructions:** every machine's `~/.config/opencode/opencode.jsonc`
  includes `"instructions": ["~/agent-hub/AGENTS.md"]` (installed by
  `scripts/install-global-instructions.js`), so all agents load this file in
  every project.
- **Hard rules:** Console workspace Policies enforce the free-models allowlist;
  the same `policies` block is in `opencode/cloud.json` as a fallback.
  See `CONSOLE-SETUP.md` for the Console steps and policy JSON.
- **File layer:** `agent-hub` git repo + Google Drive junctions carry AGENTS.md,
  agents, plugins and projects; `sync.sh` and the bootstraps install them.

## Project Status
- **Bitcloudit.com:** Live, SSL + Cloudflare active
- **CPUVets.com:** Built, needs hosting
- **Container Design:** v7 with logo emboss in progress

## Blender Container Project
- Script: `container_v7.py` with logo emboss
- 3D Printer: Bambu H2D or H2C
- O-ring: 70mm OD x 2mm cross-section
- Logo: JSF/3D3SIGNS embossed on cylinder body

## CORTX — the shared brain (use it, don't scatter)
Every project, note, runbook and decision lives in **CORTX**, an Obsidian-format
markdown vault on the VPS. Before creating notes or docs anywhere else, check
CORTX first; after significant work, record outcomes there.

- Vault (VPS): `/opt/obsidian/vaults/Command Center` · web UI `http://100.104.79.55:5147`
- Ops page: **CORTX** section at `http://100.104.79.55:8088`
- **Read `AGENT-GUIDE.md` in the vault root before your first write** —
  it covers folders, wikilink/tag conventions, project `_hub.md` index notes, and the
  never-delete / no-secrets rules.
- Backups are automatic (Forgejo + Google Drive every 30 min) — just write notes.
- **On a new machine, run the project scanner once** so the vault knows that
  machine's projects: `CORTX-SCANNER.md` has the one-liners (macOS/Linux/Windows)
  and the schedule. It is idempotent and safe to re-run any time.

## Rules
1. Always use FREE models via VPS gateway
2. Don't commit passwords or API keys
3. Pull this repo before starting work
4. Push changes when done
5. Keep VPS-BRIEFING.md updated with infrastructure changes
6. All project saves go to Google Drive through `scripts\google-drive-sync.ps1` (Windows) / `scripts/google-drive-sync.sh` (macOS) — no per-agent variations
7. Work inside the Drive-backed paths (old paths are junctions/symlinks into Drive), never in a local duplicate
8. Use the same workspace on every device (`/connect`) so Console policies and shared instructions apply; see `CONSOLE-SETUP.md`
9. Notes, research and project status go in CORTX (see above) — not in loose files

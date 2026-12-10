# Handoff — macbook-pro — 2026-12-09

**From:** OpenCode on the MacBook (`macbook-pro`).
**For:** whoever continues tomorrow — likely the same Mac, or an agent on the VPS.
**Topic:** Trapper (voice assistant) Phase 0 deployed; secrets broker PoC live. Jamie will work
on **Trapper Phase 1 and phone/tablet enrollment tomorrow**.

## Status

### Trapper — Phase 0 complete and verified
A voice service is deployed on Jamie's home server **`ubuntu-cbitlab`** (`100.104.15.122`,
40 cores / 251 GB, permanent). It is a **user** systemd service — no root/sudo needed.

- URL: `http://100.104.15.122:8090` (tailnet only, not public)
- `GET /healthz` → `{"ok":true}`
- `GET /whoami` → `{"ip","machine"}` via `tailscale whois` (verified: macbook-pro → `macbook-pro`)
- `POST /transcribe` (audio bytes) → `{"machine","text"}` — transcribed a real clip correctly
- Unit: `~/.config/systemd/user/trapper.service`, linger on, `CPUQuota=400%`, `MemoryMax=4G`
- Code on the server: `~/trapper` (`.venv` with faster-whisper + `av==18.1.1`)

This deliberately does **not** run on jsfai (keeps the PolyStrata LLM's cycles) or the VPS
(which only does brain work later).

### Secrets broker — PoC live
`agent-secrets.service` on the VPS: `http://100.104.79.55:8089`, bound to the tailnet only,
auth = `tailscale whois` + per-machine allowlist in `/etc/agent-secrets.json` (root:agentsecrets 0640).
Client shim: `agent-secret NAME`. This is the replacement for copying tokens to every machine.
See `_hub/SECRET-BROKER.md`. The CORTX scanner still uses its old token (kept as fallback).

## Changed files

- `Projects/trapper/` — new project: `README.md`, `STATUS.md`, `NOTES.md`, `app/trapper.py`,
  `requirements.txt`, `deploy/trapper.service`, `deploy/install.sh`, `.gitignore`.
  (Git initialised + committed locally; **no remote yet**.)
- `agent-hub/scripts/agent-secret`, `scripts/agent-secret.ps1` — broker client shims.
- `agent-hub/_hub/SECRET-BROKER.md` — broker design/onboarding/rotation.
- `agent-hub/scripts/cortx-scan.sh` — no longer echoes the ingest token on failure (commit a37bd31).
- `~/.config/opencode/opencode.jsonc` on the Mac — removed direct `nvidia-nim` + `polystrata`
  providers (policy: gateway only); backups scrubbed of the keys.

## How to reach the voice server

Two hops (the Mac cannot SSH to cbitlab directly; the VPS can):

```bash
ssh vps-ts   # VPS via Tailscale, reliable; 'vps' = public IP, flaky
ssh -o BatchMode=yes jsfadmin@100.104.15.122
```

Service management on cbitlab:

```bash
export XDG_RUNTIME_DIR=/run/user/$(id -u)
systemctl --user status|restart trapper
```

## Next agent TODO (Phase 1)

- [ ] Add **Piper TTS**: `POST /say` (text → wav), a voice in `~/trapper/voices/`.
- [ ] Add **ECAPA speaker enrollment**: `POST /enroll` stores an embedding only (never raw audio);
      `/say` refuses voices that don't match Jamie.
- [ ] Add a **machine allowlist** so only Jamie's devices reach `/transcribe`.
- [ ] **Phone/tablet enrollment** — decide mic (Jamie was asked; not yet answered):
      phone, or the **Tab S11 Ultra** (`jamies-tab-s11-ultra`, already on the tailnet).
- [ ] Wire **Hermes** (VPS) as the brain: text in → tools/LLM → text out.
- [ ] Create a **git remote** for `Projects/trapper` (Forgejo `100.104.79.55:3000` or GitHub;
      `gh` is not installed on the Mac).

## Notes / gotchas

- `faster-whisper` + `PyAV 19` are incompatible (`metadata_errors` kwarg) — `requirements.txt`
  pins `av==18.1.1`. Do not "upgrade av" without testing `/transcribe`.
- First `/transcribe` after a cold start downloads `base.en`; later calls are fast.
- `/transcribe` is currently open to any tailnet machine — fine for Phase 0, add the gate next.

## Secrets

None in this note. The broker holds values elsewhere; it is referenced, never copied here.

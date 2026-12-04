# AGENTS.md — Shared Instructions for All opencode Instances

## Last Updated: December 4, 2026

**Setting up a new machine or a new agent?** Read `_hub/AGENT-BRIEFING.md` first — it covers the
fleet, the gateway, and the per-OS setup checklist for Windows and macOS.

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

## Project Status
- **Bitcloudit.com:** Live, SSL + Cloudflare active
- **CPUVets.com:** Built, needs hosting
- **Container Design:** v7 with logo emboss in progress

## Blender Container Project
- Script: `container_v7.py` with logo emboss
- 3D Printer: Bambu H2D or H2C
- O-ring: 70mm OD x 2mm cross-section
- Logo: JSF/3D3SIGNS embossed on cylinder body

## Rules
1. Always use FREE models via VPS gateway
2. Don't commit passwords or API keys
3. Pull this repo before starting work
4. Push changes when done
5. Keep VPS-BRIEFING.md updated with infrastructure changes

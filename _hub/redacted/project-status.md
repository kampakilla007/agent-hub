# Project Status — Full Context (REDACTED)

**Originally updated:** 2026-08-26 · **Redacted for cloud sync:** 2026-11-30
**All credentials have been removed.** See `../SECRETS-ROTATION.md` before using any service.

---

## Infrastructure overview

### Cloud VPS
- Provider: Hostinger
- Public IP: `89.117.23.163`; Hostname: `vmi3533121`
- OS: Ubuntu 26.04.1 LTS
- Tailscale IP: `100.104.79.55` (hostname `vmi3533121`)
- SSH key: per-machine keys (see `_hub/SSH-KEYS.md`); key-only auth, password auth disabled
- Root console password: **[REDACTED — encrypted vault]**
- Note: SSH works over both the public IP and Tailscale; the public IP drops connections at random
  under SSH scanner load (`MaxStartups`), so prefer `root@100.104.79.55` with the machine key.

### Tailscale network
- Windows laptop: `100.84.22.73` (`lpt-aw1`)
- VPS: `100.104.79.55` (`vmi3533121`)
- MacBook Pro: `100.104.160.43`
- NordVPN can interfere with Tailscale routing

## Docker containers on VPS

### OpenCode server
- Compose: `/root/opencode-server/docker-compose.yml`, service `opencode`
- Ports: `127.0.0.1:4096` and `100.104.79.55:4096`
- Login: `opencode` / **[REDACTED — encrypted vault]**
- Web UI: `http://100.104.79.55:4096/app`
- Config: `/root/opencode-server/config/opencode.json`

### OmniRoute
- Ports: `127.0.0.1:20128` and `100.104.79.55:20128`
- Dashboard password: **[REDACTED — encrypted vault]**; URL `http://100.104.79.55:20128`
- `JWT_SECRET` and `STORAGE_ENCRYPTION_KEY` live in `/root/opencode-server/omniroute/server.env` (do not copy)
- SQLite table: `provider_connections` (not `connections`); keys use `enc:v1:` prefix
- `node_modules/better-sqlite3` at `/app/node_modules/better-sqlite3`
- Management API rejects the dashboard password (separate token needed)

## AI providers

### OpenRouter
- Key: active but **[REDACTED — encrypted vault]** (do not store in shared files)
- Account ID: **[REDACTED]**
- Credit balance: $20 — user requires free models only; balance must stay untouched
- Old `:free` models (DeepSeek, Llama, Qwen, Mistral) are gone (404)
- Current free models: see `../models.md`
- Excluded: `thinkingmachines/inkling:free` and `inkling-small:free` (403)

### OpenCode Zen
- Key: **[REDACTED — encrypted vault]**
- Status: out of credits (403 insufficient_quota) — do not rely on it

## OpenCode configuration

### VPS config (`/root/opencode-server/config/opencode.json`)
- Provider: `vps-gateway`
- ~15 models (auto + free OpenRouter)
- MCP servers: chrome-devtools, context7, filesystem, playwright, sequential-thinking, openscad
- Cleaned: removed inkling models, stale auto combos, `big-pickle`
- Container restarted to pick up changes

### Windows laptop config (`C:\Users\jforsyth\.config\opencode\opencode.jsonc`)
MCP servers: playwright (`--headless`), context7, filesystem (`C:\Users\jforsyth`), sequential-thinking, visio, fusion360, blender.

Known issue: `auto/best-coding` previously routed to a model returning empty choices; config cleaned, re-verify before use.

## MCP servers

### Local Windows laptop
- **Visio MCP:** `C:\Users\jforsyth\Office-Visio-MCP-Server` → `visio_mcp_server\visio_server.py`, Python 3.12
- **Fusion 360 MCP:** `C:\Users\jforsyth\Fusion-MCP-Server\server`, venv + `mcp_stdio.py`, TCP `127.0.0.1:8765`, add-in `FusionMCP`
  - Tools: create_box, create_cylinder, create_sphere (limited), sketch, extrude, cut_extrude, shell, fillet_last_body_edges, move_body, delete_body, list_faces, get_face_info, get_body_bbox
  - Limitations: sphere creation fails, body positioning unreliable, no patterns/complex features
- **Blender MCP:** `blender-mcp` v1.8.7; Blender 5.2 at `C:\Program Files\Blender Foundation\Blender 5.2`; addon `blender_mcp.py`; port 9876
  - Blender's Python 3.13 is separate from system Python 3.12 — install packages into both
- **Others:** playwright, context7, filesystem, sequential-thinking
- **Autel drone mapping MCP:** `C:\Users\jforsyth\Documents\Default Project\autel-drone-mapping` (has `.venv` and `.git`)

### VPS
chrome-devtools, context7, filesystem, playwright, sequential-thinking, openscad

## Websites

### bitcloudit.com (live)
- URL: `https://bitcloudit.com`; hosting: GoDaddy; IP `132.148.177.26`; Cloudflare proxy active
- SSL: Let's Encrypt, auto-renews (last noted expiry Nov 24 2026)
- GoDaddy login: **[REDACTED — encrypted vault]**
- Revision 2 ZIP: `C:\Users\jforsyth\Downloads\bitcloudit-revision2.zip` (manual upload to `public_html`)
- Security: 7 headers fixed via `.htaccess` (HSTS only on HTTPS)

### cpuvets.com (built, not deployed)
- 4 pages, gaming/PC hardware focus; ZIP `C:\Users\jforsyth\Downloads\cpuvets-revision1.zip`
- Needs GoDaddy hosting setup

### VPS nginx
- `/etc/nginx/sites-available/bitcloudit.com` configured; site actually served from GoDaddy
- `/var/www/bitcloudit.com/` site root on VPS

## 3D design projects

### Fusion 360 waterproof container
- 80mm OD cylinder, 3mm walls; 85mm OD cap, 3mm walls, filleted edges
- Status: workspace cleaned for fresh manual build
- Steps: o-ring groove (70mm OD, 2 concentric circles, 2mm deep), threads M80x2, eggshell texture (ellipse sketch → extrude 1.5mm → fillet → circular pattern → pattern on path), decorative groove
- Modern design requested, not basic shapes

### JSF / 3D3SIGNS logo
- SVG: `C:\Users\jforsyth\Downloads\jsf-3d3signs-logo.svg`
- Orbitron font, "JSF" large + "3D3SIGNS" subtitle + decorative line
- Maker's mark for all prints: import as Canvas in Fusion, project, extrude 0.5–1mm

### Pi5 / screen / power-bank case
- Reference hard case: `HardCase_JSF_LessSupports.3mf`
- Existing design: `C:\Users\jforsyth\Documents\Default Project\JSFI_CASE_Pi5_Screen_PowerBank.3mf` (+ `.STL`, driven by `design_case_v3.py`)
- Components: Pi 5 85×56×17 mm, 7" screen 160×100×6 mm, EF ECOFLOW 25000mAh power bank 156.97×53.85×48.77 mm

## Local machine details (Windows laptop)

- Python 3.12.7 (pywin32, mcp 1.29.1, blender-mcp 1.8.7)
- Node.js v24.19.0
- Blender 5.2.1 LTS
- Git: available on the current desktop (`lenovo-g-laptop`); older notes said not installed — verify per machine
- OpenCode Desktop: `C:\Users\jforsyth\AppData\Local\Programs\@opencode-aidesktop\OpenCode.exe`
- Config: `C:\Users\jforsyth\.config\opencode\opencode.jsonc`
- SSH private key: per-machine, e.g. `C:\Users\jforsyth\.ssh\id_ed25519_lenovo-g-laptop`
  (see `_hub/SSH-KEYS.md`; the old shared `vps_key` path is retired)

## Encrypted credentials

- Vault file path and passphrase: **[REDACTED — encrypted vault]**
- Never store the vault path+passphrase together in a synced file; see `../SECRETS-ROTATION.md`

## Completed tasks

1. Laptop Docker stack decommissioned; chat history backed up
2. VPS SSH hardened (key-only, UFW active)
3. VPS containers running: opencode-server + OmniRoute
4. OmniRoute password rotated
5. OpenRouter key rotated; old key deleted
6. Provider renamed to `vps-gateway`
7. MCP servers working (visio, fusion360, blender, playwright, context7, filesystem, sequential-thinking, openscad)
8. bitcloudit.com deployed with SSL + Cloudflare
9. Pentest completed, security headers fixed
10. CPUVets site built (ZIP ready); BitCloud IT revision 2 created
11. Free-model research complete (see `../models.md`)
12. Config cleaned of broken models/stale combos
13. Python 3.12.7 / Node 24.19.0 installed

## Pending tasks

1. Deploy bitcloudit revision 2 to GoDaddy
2. Deploy cpuvets.com to GoDaddy
3. Complete Fusion 360 waterproof container
4. Verify OpenCode web UI with cleaned config
5. Mac setup for draw.io MCP
6. Rotate credentials listed in `../SECRETS-ROTATION.md`
7. Move Pi5 case design into cloud `Projects/` if it should be shared

## Known issues

- GoDaddy SSH times out on port 22
- Cloud computing page on GoDaddy needs manual upload
- MCP web UI status panel shows corrupted path (OpenCode bug)
- Desktop remote connection password field grayed out (use browser or `opencode attach`)
- Blender embedded Python 3.13 vs system Python 3.12 — install packages into both

# VPS Setup Briefing

## Last Updated: December 8, 2026

---

## VPS Details
- **Provider:** Hostinger
- **IP:** 89.117.23.163
- **Hostname:** vmi3533121
- **OS:** Ubuntu 26.04.1 LTS
- **Tailscale IP:** 100.104.79.55
- **SSH:** Key-only auth (password disabled)

## Tailscale Network
| Device | IP | Hostname |
|--------|-----|----------|
| VPS | 100.104.79.55 | vmi3533121 |
| MacBook Pro | 100.104.160.43 | MacBook Pro (OS hostname contains a space) |
| Alienware Laptop | 100.84.22.73 | lpt-aw1 |

## Docker Containers

### OpenCode Server
- **Ports:** 4096
- **Web UI:** http://100.104.79.55:4096/app
- **Config:** /root/opencode-server/config/opencode.json

### OmniRoute (AI Gateway)
- **Ports:** 20128
- **Dashboard:** http://100.104.79.55:20128
- **Container:** omniroute
- **Restart:** docker restart omniroute
- **Local models:** `ps/qwen4-35b-a3b-ud-q6_k_xl` (jsfai R9700 `:8080`) and
  `psab/qwen4-35b-a3b-abliterated-q6_k` (jsfai 8060S `:8082`), both gateway-chat verified 2026-12-07

### CORTX — shared brain (Slate/Obsidian vault, added 2026-12-08)
- **Web UI:** http://100.104.79.55:5147 (tailnet only — no public exposure, no auth layer; do not port-forward)
- **Ops page:** the **CORTX** section (TOOLS group, brain icon) at http://100.104.79.55:8088 —
  live status via `/api/vault-status` in `server.js`; quick action + command palette entry included
- **Container:** slate (`foofly/slate:latest`), compose file `/opt/obsidian/docker-compose.yml`
- **Vault:** `/opt/obsidian/vaults/Command Center` — plain Markdown, opens in any Obsidian client too
- **Agent discovery:** `AGENT-GUIDE.md` in the vault root + a CORTX section in AGENTS.md (loaded
  by every agent via global instructions) + `CLAUDE.md` for Claude Code
- **Structure:** 00 Inbox / 10 Projects (per-project `_hub.md` index notes) / 20 Study /
  30 Infrastructure / 90 Archive
- **Backups:** cron `/etc/cron.d/obsidian-backup` every 30 min — git commit+push to Forgejo
  (`http://100.104.79.55:3000/jamie/command-center`, token in `/opt/obsidian/.forgejo-token`, mode 600)
  and rclone copy to `gdrive:JSF-OPS/obsidian-vaults/`. Script: `/usr/local/bin/obsidian-backup.sh`,
  log: `/var/log/obsidian-backup.log`

## Forgejo — code home for VPS-side work (established 2026-12-08)
- **URL:** http://100.104.79.55:3000 (tailnet) · SSH :2222 · user `jamie`
- Repos:
  - `jamie/jsf-ops` — the ops dashboard. `/opt/ops` is a working copy; cron
    `/etc/cron.d/ops-git-backup` auto-commits + pushes every 15 min (script
    `/usr/local/bin/ops-git-backup.sh`, log `/var/log/ops-git-backup.log`).
    `.gitignore` excludes `.env`, `data/`, `forgejo/`, `app.bak-*/`.
  - `jamie/command-center` — Obsidian vault (see above).
  - `jamie/agent-hub` — read-only mirror of GitHub `kampakilla007/agent-hub`,
    refreshed every 2 h by `/etc/cron.d/agent-hub-mirror` so VPS agents can clone
    it locally without GitHub credentials. Mirror token:
    `/opt/obsidian/.forgejo-mirror-token` (mode 600).
- **Rule:** VPS-side code changes belong in these repos. GitHub stays the home for
  `agent-hub` (laptops push there; the VPS mirror is pull-only).

## MCP Servers

### VPS MCP Servers
- chrome-devtools, context7, filesystem, playwright, sequential-thinking, openscad
- Config: /opt/mcp-servers/mcp-config.json

### MacBook MCPs
- context7, filesystem, playwright, sequential-thinking
- fusion360, blender, network-diagram

### Windows MCPs
- playwright, context7, filesystem, sequential-thinking
- visio, fusion360, blender

## Websites
- **bitcloudit.com** — Live, SSL + Cloudflare
- **cpuvets.com** — Built, needs hosting

## Credential Locations
- SSH: per-machine public keys in `~/.ssh/authorized_keys`; see `_hub/SSH-KEYS.md`
  (break-glass key `vps_key_moba` opens both the VPS and `jsfai-server` — retire it once all
  machines are enrolled). Root password: password manager / Hostinger console only.
- OmniRoute dashboard password: password manager (2FA enabled)
- OpenRouter key: inside the OmniRoute gateway only — never copied to a machine or a file

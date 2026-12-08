# JSF OPS — Hybrid Storage

## Structure (as built 2026-12-08)

### Forgejo (Git) — Version Controlled
```
jsf-ops/                  → /opt/ops (working copy, auto-pushed to Forgejo every 15 min)
├── app/                  # Docker build context — ALL app code
│   ├── public/           # Frontend (HTML, CSS, JS) + study/
│   ├── server.js         # Backend API (single file, no npm deps)
│   ├── study.js learn.js cml.js scrub.js guard.js ai-shield.js
│   └── bank/ content/ seed/
├── docker-compose.yml    # ops + forgejo services
├── host-status.sh        # cron → /opt/ops/data/host-status.json
├── docs/                 # Documentation
└── env.example           # .env template (real .env is gitignored)
```
Git: `http://100.104.79.55:3000/jamie/jsf-ops` · auto-commit cron
`/etc/cron.d/ops-git-backup` (every 15 min) · log `/var/log/ops-git-backup.log`.
Ignored: `.env`, `data/`, `forgejo/`, `app.bak-*/`, `ai-shield-portable*`.

### Google Drive (10TB) — Large Files
```
Google Drive/JSF-OPS/
├── media/            # Images, videos
├── documents/        # PDFs, Office docs
├── obsidian-vaults/  # Command Center vault copies (every 30 min)
├── backups/          # Encrypted backups (via rclone crypt)
└── shared/           # Team files
```

## How It Works

1. **Code stays in Forgejo** — `/opt/ops` is a working copy; changes auto-commit+push
2. **Large files in Google Drive** — 10TB storage, easy sharing
3. **Backups everywhere** — vault → Forgejo + Drive; ops code → Forgejo

## Disk Management

When VPS disk runs low:
```bash
# Check disk usage
disk-check.sh

# Move files to Google Drive
drive-sync.sh media       # Sync media files
drive-sync.sh documents   # Sync documents
drive-sync.sh all         # Sync everything
```

## Access

- **Forgejo (Git):** http://100.104.79.55:3000 (also `jamie/agent-hub` mirror + `jamie/command-center` vault)
- **JSF OPS Dashboard:** http://100.104.79.55:8088
- **Google Drive Mount:** /mnt/gdrive/JSF-OPS

## Agent Instructions

- Put source code changes in `/opt/ops` — the 15-min cron pushes them to Forgejo
- Put large files in /opt/ops/data/media or /opt/ops/data/documents
- Run drive-sync.sh to offload to Google Drive when disk is low
- Use disk-check.sh to monitor storage
- For agent-hub changes: edit in Drive/laptop and push to GitHub; the VPS mirror
  (`jamie/agent-hub` on Forgejo) refreshes every 2 h — it is pull-only

## Setup Google Drive Authentication

```bash
rclone config
# Choose: n) New remote
# Name: gdrive
# Storage: drive
# Scope: 3 (drive.file)
# Use web browser: n
# Run the printed command on your laptop and paste result
```

Then mount:
```bash
rclone mount gdrive:JSF-OPS /mnt/gdrive/JSF-OPS --daemon
```

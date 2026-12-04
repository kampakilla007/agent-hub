# JSF OPS — Hybrid Storage

## Structure

### Forgejo (Git) — Version Controlled
```
jsf-ops/
├── app/              # Source code (server.js, public/)
│   ├── public/       # Frontend (HTML, CSS, JS)
│   └── server.js     # Backend API
├── docs/             # Documentation
├── config/           # Configuration files
└── scripts/          # Utility scripts
```

### Google Drive (10TB) — Large Files
```
Google Drive/JSF-OPS/
├── media/            # Images, videos (symlinked to /opt/ops/data/media-gdrive)
├── documents/        # PDFs, Office docs (symlinked)
├── backups/          # Encrypted backups (via rclone crypt)
└── shared/           # Team files (symlinked)
```

## How It Works

1. **Code stays in Forgejo** — version controlled, agent accessible
2. **Large files in Google Drive** — 10TB storage, easy sharing
3. **Symlinks connect them** — transparent access from the app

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

- **Forgejo (Git):** http://100.104.79.55:3000
- **JSF OPS Dashboard:** http://100.104.79.55:8088
- **Google Drive Mount:** /mnt/gdrive/JSF-OPS

## Agent Instructions

- Put source code in Forgejo repo
- Put large files in /opt/ops/data/media or /opt/ops/data/documents
- Run drive-sync.sh to offload to Google Drive when disk is low
- Use disk-check.sh to monitor storage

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

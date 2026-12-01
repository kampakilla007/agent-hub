#!/usr/bin/env bash
# Sync the shared cloud hub and agent-hub repo on macOS / Linux.
# Usage: bash "$HOME/agent-hub/_hub/scripts/sync-hub.sh"
#        DRIVE_ROOT="/Users/<you>/Google Drive" bash sync-hub.sh

set -euo pipefail

DRIVE_ROOT="${DRIVE_ROOT:-$HOME/Google Drive}"
HUB_REPO="${HUB_REPO:-$HOME/agent-hub}"
PROJECTS="$DRIVE_ROOT/Projects"
HUB="$PROJECTS/_hub"

echo "[sync-hub] Drive root: $PROJECTS"

if [ ! -d "$PROJECTS" ]; then
  echo "[sync-hub] ERROR: Drive Projects folder not found at '$PROJECTS'." >&2
  echo "[sync-hub] Sign in to Google Drive for Desktop or set DRIVE_ROOT. No local copy was created." >&2
  exit 2
fi
if [ ! -d "$HUB" ]; then
  echo "[sync-hub] ERROR: '$HUB' missing. Run the bootstrap once to create it." >&2
  exit 3
fi

# 1) Update git repo
if [ -d "$HUB_REPO/.git" ]; then
  echo "[sync-hub] Pulling agent-hub ..."
  git -C "$HUB_REPO" pull --ff-only || echo "[sync-hub] WARNING: git pull failed — resolve manually."
else
  echo "[sync-hub] WARNING: no git repo at '$HUB_REPO'. Clone https://github.com/kampakilla007/agent-hub.git there."
fi

# 2) Mirror cloud hub into local repo
DEST="$HUB_REPO/_hub"
mkdir -p "$DEST"
if command -v rsync >/dev/null 2>&1; then
  rsync -a "$HUB/" "$DEST/"
else
  cp -R "$HUB/." "$DEST/"
fi
echo "[sync-hub] Copied cloud _hub -> $DEST"

# 3) Write this machine's state file back to the cloud
HOST="$(hostname)"
STAMP="$(date -u +%Y-%m-%dT%H:%M:%SZ)"
mkdir -p "$HUB/state"
cat > "$HUB/state/$HOST.json" <<EOF
{
  "hostname": "$HOST",
  "os": "$(uname -s)",
  "user": "$USER",
  "lastSync": "$STAMP",
  "driveRoot": "$PROJECTS",
  "driveMounted": true,
  "agentHubRepo": "$HUB_REPO",
  "changedFiles": [],
  "notes": "Updated by sync-hub.sh"
}
EOF
echo "[sync-hub] Wrote state: $HUB/state/$HOST.json"
echo "[sync-hub] DONE. Read _hub/AGENTS.md and _hub/manifest.json."

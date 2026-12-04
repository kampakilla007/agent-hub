#!/usr/bin/env bash
# Identical Google Drive bootstrap for the macOS computer.
# Run after `git pull` (or ./sync.sh) so this repo is current.

set -euo pipefail

HUB="$HOME/agent-hub"
MAIN="$HUB/scripts/google-drive-sync.sh"
DRIVE_ROOT_ARG="${1:-}"

say() { printf '==> %s\n' "$1"; }

if [ ! -f "$MAIN" ]; then
  echo "Shared script not found. Pull agent-hub first: git -C \"$HUB\" pull" >&2
  exit 1
fi

# Drive for Desktop on macOS is "Google Drive File Stream.app".
if [ ! -d "/Applications/Google Drive File Stream.app" ] && [ ! -d "/Applications/Google Drive.app" ]; then
  if command -v brew >/dev/null 2>&1; then
    say "Installing Google Drive for Desktop..."
    brew install --cask google-drive
  else
    echo "Google Drive for Desktop not found. Install it manually from drive.google.com/download." >&2
    exit 1
  fi
else
  echo "Google Drive for Desktop already installed." >&2
fi

# A signed-in Drive folder must exist.
candidates=(
  "$HOME/Google Drive"
  "$HOME/My Drive"
  "/Volumes/GoogleDrive/My Drive"
  "/Volumes/Google Drive/My Drive"
)
for c in "$HOME"/Google\ Drive* "$HOME"/My\ Drive*; do [ -d "$c" ] && candidates+=("$c"); done
root=""
for c in "${candidates[@]}"; do
  if [ -n "$DRIVE_ROOT_ARG" ]; then
    if [ "$c" = "$DRIVE_ROOT_ARG" ] && [ -d "$c" ]; then root="$c"; break; fi
  elif [ -d "$c" ]; then root="$c"; break; fi
done
if [ -n "$DRIVE_ROOT_ARG" ] && [ -d "$DRIVE_ROOT_ARG" ]; then root="$DRIVE_ROOT_ARG"; fi
if [ -z "$root" ]; then
  echo "No signed-in Google Drive folder found. Sign in to Drive for Desktop (choose Mirror files), then re-run." >&2
  exit 1
fi
echo "Drive folder: $root"

# Install the same plugins everywhere.
plugin_target="$HOME/.config/opencode/plugins"
mkdir -p "$plugin_target"
for name in agent-hub-sync.js google-drive-sync.js; do
  src="$HUB/plugins/$name"
  if [ -f "$src" ]; then
    cp "$src" "$plugin_target/$name"
    echo "Installed plugin: $name"
  fi
done

# Make every local agent load the shared AGENTS.md via global config.
installer="$HUB/scripts/install-global-instructions.js"
if [ -f "$installer" ]; then
  if command -v node >/dev/null 2>&1; then
    node "$installer"
  elif command -v bun >/dev/null 2>&1; then
    bun "$installer"
  fi
fi

say "Running shared Drive setup"
bash "$MAIN" setup "$root"
say "Verifying"
bash "$MAIN" verify "$root"

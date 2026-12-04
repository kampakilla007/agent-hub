#!/usr/bin/env bash
# Shared Google Drive save/sync process for every opencode agent on macOS.
# Mirrors scripts/google-drive-sync.ps1 on Windows.

set -euo pipefail

ACTION="${1:-save}"
DRIVE_ROOT_ARG="${2:-}"

HUB="$HOME/agent-hub"
CONFIG="$HUB/google-drive.config.json"
PROJECTS_FOLDER="Projects"
LOCAL_PROJECTS_ROOT="$HOME/Documents/Default Project"

PROJECT_NAMES=(
  CiscoStudy
  consolidation
  drone-mapper
  model-bench
  netops-hub
  poly-strata
  typing-practice
  agent-hub
)

say()  { printf '==> %s\n' "$1"; }
ok()   { printf 'OK   %s\n' "$1"; }
warn() { printf 'WARN %s\n' "$1"; }
bad()  { printf 'FAIL %s\n' "$1"; }

is_link() { [ -L "$1" ]; }

project_source() {
  if [ "$1" = "agent-hub" ]; then
    printf '%s' "$HUB"
  else
    printf '%s/%s' "$LOCAL_PROJECTS_ROOT" "$1"
  fi
}

projects_folder() { printf '%s/%s' "$1" "$PROJECTS_FOLDER"; }

config_root() {
  [ -f "$CONFIG" ] || return 0
  sed -n 's/.*"driveRoot"[[:space:]]*:[[:space:]]*"\([^"]*\)".*/\1/p' "$CONFIG" | head -n 1
}

resolve_drive_root() {
  local candidate
  for candidate in \
    "${1:-}" \
    "${GOOGLE_DRIVE_ROOT:-}" \
    "$(config_root)" \
    "$HOME/Google Drive" \
    "$HOME/My Drive" \
    "/Volumes/GoogleDrive/My Drive" \
    "/Volumes/Google Drive/My Drive"
  do
    if [ -n "$candidate" ] && [ -d "$candidate" ]; then
      printf '%s' "$candidate"
      return 0
    fi
  done
  # Drive for Desktop often suffixes the folder with the account name.
  for candidate in "$HOME"/Google\ Drive* "$HOME"/My\ Drive*; do
    if [ -d "$candidate" ]; then
      printf '%s' "$candidate"
      return 0
    fi
  done
  return 0
}

write_config() {
  local root="$1"
  if command -v python3 >/dev/null 2>&1; then
    python3 - "$CONFIG" "$root" <<'PY'
import json, sys, datetime
path, root = sys.argv[1], sys.argv[2]
cfg = {
    "driveRoot": root,
    "projectsFolder": "Projects",
    "storageMode": "source-of-truth",
    "projects": ["CiscoStudy", "consolidation", "drone-mapper", "model-bench",
                 "netops-hub", "poly-strata", "typing-practice", "agent-hub"],
    "lastConfiguredAt": datetime.datetime.now().astimezone().isoformat(),
}
with open(path, "w", encoding="utf-8") as f:
    json.dump(cfg, f, indent=2)
    f.write("\n")
PY
  else
    local tmp="${CONFIG}.tmp"
    sed "s|\"driveRoot\"[[:space:]]*:[[:space:]]*\"[^\"]*\"|\"driveRoot\": \"${root}\"|" "$CONFIG" > "$tmp"
    mv "$tmp" "$CONFIG"
  fi
}

do_setup() {
  say "Configuring Google Drive as the source of truth for all projects"
  local root
  root=$(resolve_drive_root "$DRIVE_ROOT_ARG")
  if [ -z "$root" ]; then
    echo "Google Drive folder not found. Sign in to Drive for Desktop first, or pass the path as the second argument." >&2
    exit 1
  fi
  local pdir
  pdir=$(projects_folder "$root")
  mkdir -p "$pdir"
  ok "Drive root: $root"
  ok "Projects live in: $pdir"
  write_config "$root"

  local name old new moved=0
  for name in "${PROJECT_NAMES[@]}"; do
    old=$(project_source "$name")
    new="$pdir/$name"
    if is_link "$old"; then ok "$name already redirected to Drive"; continue; fi
    if [ ! -d "$old" ]; then warn "$name source missing, skipped: $old"; continue; fi
    if [ -e "$new" ]; then warn "$name destination exists, skipped: $new"; continue; fi
    say "Moving $name to Drive"
    mv "$old" "$new"
    ln -s "$new" "$old"
    ok "$name -> $new"
    moved=$((moved + 1))
  done
  ok "Setup complete: $moved moved; old paths now point into Google Drive"
}

test_drive_ready() {
  local root
  root=$(resolve_drive_root "$DRIVE_ROOT_ARG")
  if [ -z "$root" ]; then bad "Google Drive folder not found"; return 1; fi
  if [ ! -d "$(projects_folder "$root")" ]; then
    bad "Projects folder missing in Drive: $(projects_folder "$root")"
    return 1
  fi
  if ! pgrep -f 'Google Drive File Stream|GoogleDrive' >/dev/null 2>&1; then
    warn "Drive for Desktop does not appear to be running"
  fi
  return 0
}

do_save() {
  say "Saving all projects to Google Drive"
  test_drive_ready || { echo "Drive is not ready; nothing was saved." >&2; exit 1; }
  local root name target ok_count=0 bad_count=0
  root=$(resolve_drive_root "$DRIVE_ROOT_ARG")
  for name in "${PROJECT_NAMES[@]}"; do
    target="$(projects_folder "$root")/$name"
    if [ ! -d "$target" ]; then bad "$name missing from Drive: $target"; bad_count=$((bad_count + 1)); continue; fi
    if [ -d "$(project_source "$name")" ] && ! is_link "$(project_source "$name")"; then
      warn "$name exists locally but is not redirected: $(project_source "$name")"
      bad_count=$((bad_count + 1)); continue
    fi
    ok "$name is Drive-backed"
    ok_count=$((ok_count + 1))
  done
  if [ "$bad_count" -eq 0 ]; then
    ok "All $ok_count projects are saved in $(projects_folder "$root")"
  else
    warn "$ok_count Drive-backed, $bad_count need attention. Run setup to repair links."
  fi
}

do_status() {
  local root name linked state
  root=$(resolve_drive_root "$DRIVE_ROOT_ARG")
  printf '\nGoogle Drive project status\n%s\n' '============================================================'
  if [ -z "$root" ]; then bad "Drive root not found"; return 0; fi
  printf 'Drive root:   %s\nProjects dir: %s\nConfig:       %s\n\n' "$root" "$(projects_folder "$root")" "$CONFIG"
  for name in "${PROJECT_NAMES[@]}"; do
    linked=no; is_link "$(project_source "$name")" && linked=yes
    if [ "$linked" = yes ] && [ -d "$(projects_folder "$root")/$name" ]; then state='Drive-backed'
    elif [ -d "$(projects_folder "$root")/$name" ]; then state='In Drive, old path not linked'
    else state='MISSING'; fi
    printf '  %-18s %s\n' "$name" "$state"
  done
}

do_verify() {
  local failures=0 root
  say "Verifying the shared Google Drive process"
  if ! test_drive_ready; then failures=$((failures + 1)); fi
  root=$(resolve_drive_root "$DRIVE_ROOT_ARG")
  if [ -f "$CONFIG" ]; then ok "Config present ($root)"; else bad "Config missing: $CONFIG"; failures=$((failures + 1)); fi
  if [ -f "$HUB/scripts/google-drive-sync.sh" ]; then ok "Shared script present in agent-hub"; else bad "Shared script missing"; failures=$((failures + 1)); fi
  if [ -f "$HOME/.config/opencode/plugins/google-drive-sync.js" ]; then ok "opencode plugin installed"; else bad "opencode plugin missing"; failures=$((failures + 1)); fi
  if grep -q 'Google Drive' "$HUB/AGENTS.md" 2>/dev/null; then ok "AGENTS.md documents the Drive save process"; else bad "AGENTS.md does not document Drive"; failures=$((failures + 1)); fi
  printf '\n'
  if [ "$failures" -eq 0 ]; then ok "VERIFY PASSED - this Mac uses the same Google Drive process"
  else bad "VERIFY FAILED - $failures issue(s) found"; fi
}

# Moving agent-hub while running from inside it needs a temp copy.
if [ "$ACTION" = "setup" ]; then
  self="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)/$(basename "${BASH_SOURCE[0]}")"
  case "$self" in
    "$HUB"/*)
      tmp="${TMPDIR:-/tmp}/google-drive-sync-setup.sh"
      cp "$self" "$tmp"; chmod +x "$tmp"
      bash "$tmp" setup "$DRIVE_ROOT_ARG"
      exit $?
      ;;
  esac
fi

case "$ACTION" in
  setup)  do_setup ;;
  save)   do_save ;;
  status) do_status ;;
  verify) do_verify ;;
  *) echo "Unknown action: $ACTION (use setup|save|status|verify)" >&2; exit 1 ;;
esac

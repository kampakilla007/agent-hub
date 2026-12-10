#!/bin/sh
# CORTX project scanner (Linux / macOS / any POSIX sh)
# Finds git repos and project folders under your home directory and reports
# them to the JSF OPS dashboard, which files each one into the Obsidian vault
# (10 Projects/<name>/_hub.md) and writes a scan record under 30 Infrastructure.
#
# Usage:
#   curl -fsSL http://100.104.79.55:8088/api/cortx/scan-script?os=unix | sh
#
# Options (env):
#   ROOT=/path/to/scan     MAX_DEPTH=4
#   OPS_URL=http://100.104.79.55:8088   CORTX_TOKEN=<ingest token>
#   DRY_RUN=1              SCAN_HOST=<override host name>
#   PRINT_JSON=1           (debug: print the payload instead of sending it)
#
# The ingest token is read from $CORTX_TOKEN, else ~/.cortx/token. The server
# rejects scans without it.

set -u
OPS_URL="${OPS_URL:-http://100.104.79.55:8088}"
ROOT="${ROOT:-$HOME}"
MAX_DEPTH="${MAX_DEPTH:-4}"
HOST_NAME="${SCAN_HOST:-$(hostname -s 2>/dev/null || hostname)}"
PLATFORM="$(uname -s 2>/dev/null || echo unix) $(uname -r 2>/dev/null)"

# Ingest token — from $CORTX_TOKEN, else ~/.cortx/token. The server rejects
# scans without it.
if [ -z "${CORTX_TOKEN:-}" ] && [ -r "$HOME/.cortx/token" ]; then
  CORTX_TOKEN="$(cat "$HOME/.cortx/token")"
fi

MARKERS="README.md README.txt package.json pyproject.toml Cargo.toml go.mod composer.json Gemfile requirements.txt docker-compose.yml docker-compose.yaml"
SKIP=" node_modules bower_components AppData Library .cache .npm .nuget .gradle .m2 .cargo .rustup .vscode .cursor .ollama .docker .ssh .local dist build target obj out .next .nuxt .venv venv env Movies Music Pictures Videos Downloads .Trash "
MAX_PROJECTS=400

tmp="$(mktemp)" || { echo "cannot create temp file" >&2; exit 1; }
payload="$tmp.json"
trap 'rm -f "$tmp" "$payload"' EXIT INT TERM

count=0
emit() { printf '%s|%s\n' "$1" "$2" >> "$tmp"; count=$((count + 1)); }

# Depth-limited walk. `local` keeps the recursion safe; every POSIX shell in
# practice (dash, ash, bash, ksh, macOS sh) supports it.
walk() {
  local dir="$1" depth="$2" child base marker next
  [ "$count" -ge "$MAX_PROJECTS" ] && return

  if [ -e "$dir/.git" ]; then            # repo (or worktree: .git is a file)
    emit git "$dir"
    return
  fi
  if [ "$depth" -ge 1 ]; then            # never treat the scan root itself as a project
    for marker in $MARKERS; do
      if [ -e "$dir/$marker" ]; then emit folder "$dir"; break; fi
    done
  fi
  [ "$depth" -ge "$MAX_DEPTH" ] && return

  next=$((depth + 1))
  for child in "$dir"/*; do
    [ -d "$child" ] || continue
    [ -L "$child" ] && continue          # no symlink loops
    base="${child##*/}"
    case " $SKIP " in *" $base "*) continue ;; esac
    case "$base" in .*) continue ;; esac
    walk "$child" "$next"
  done
}

echo "CORTX scan: $ROOT (depth $MAX_DEPTH)"
walk "$ROOT" 0
echo "Found $count project(s)."
while IFS='|' read -r _kind _path; do
  [ -n "${_path:-}" ] || continue
  printf '  [%s] %s\n' "$_kind" "$_path"
done < "$tmp"

if [ "${DRY_RUN:-0}" = "1" ]; then echo "Dry run - nothing sent."; exit 0; fi
if [ "$count" -eq 0 ]; then echo "Nothing to send."; exit 0; fi

# --- build the JSON payload -------------------------------------------------
# Escape backslashes/quotes and drop control characters (paths stay valid JSON).
jesc() {
  printf '%s' "$1" | sed -e 's/\\/\\\\/g' -e 's/"/\\"/g' | tr -d '\001-\037'
}

printf '{"host":"%s","platform":"%s","projects":[' \
  "$(jesc "$HOST_NAME")" "$(jesc "$PLATFORM")" > "$payload"
first=1
while IFS='|' read -r _kind _path; do
  [ -n "${_path:-}" ] || continue
  _name="${_path##*/}"
  _branch=""
  _remote=""
  if [ "$_kind" = "git" ] && command -v git >/dev/null 2>&1; then
    _branch="$(git -C "$_path" rev-parse --abbrev-ref HEAD 2>/dev/null)"
    _remote="$(git -C "$_path" config --get remote.origin.url 2>/dev/null)"
    # strip credentials from https://user:token@host/... style remotes
    _remote="$(printf '%s' "$_remote" | sed -e 's#\(://\)[^/@]*@#\1#')"
  fi
  [ "$first" -eq 1 ] || printf ',' >> "$payload"
  first=0
  printf '{"name":"%s","path":"%s","kind":"%s","branch":"%s","remote":"%s"}' \
    "$(jesc "$_name")" "$(jesc "$_path")" "$_kind" "$(jesc "$_branch")" "$(jesc "$_remote")" >> "$payload"
done < "$tmp"
printf ']}' >> "$payload"

if [ "${PRINT_JSON:-0}" = "1" ]; then cat "$payload"; echo; exit 0; fi

# --- send --------------------------------------------------------------------
set -- -fsS -m 60 -X POST -H 'Content-Type: application/json' --data-binary "@$payload"
if [ -n "${CORTX_TOKEN:-}" ]; then set -- "$@" -H "x-cortx-token: ${CORTX_TOKEN}"; fi
if curl "$@" "$(printf '%s' "$OPS_URL" | sed -e 's:/*$::')/api/cortx/ingest"; then
  echo
  echo "Done - projects filed into CORTX."
else
  echo "Could not reach CORTX at $OPS_URL — check the URL and the ingest token" >&2
  # Never echo the token itself: this lands in cron logs.
  if [ -n "${CORTX_TOKEN:-}" ]; then
    echo "(a token was set but the server rejected it — it may be stale/rotated)." >&2
  else
    echo "(no token found)." >&2
  fi
  exit 1
fi

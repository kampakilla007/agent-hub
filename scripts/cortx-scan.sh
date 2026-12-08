#!/usr/bin/env bash
# CORTX project scanner (Linux / macOS)
# Finds git repos and project folders under your home directory and reports
# them to the JSF OPS dashboard, which files each one into the Obsidian vault
# (10 Projects/<name>/_hub.md) and writes a scan record under 30 Infrastructure.
#
# Usage:
#   curl -fsSL http://100.104.79.55:8088/api/cortx/scan-script?os=unix | bash
#
# Options (env):
#   ROOT=/path/to/scan     MAX_DEPTH=4
#   OPS_URL=http://100.104.79.55:8088   CORTX_TOKEN=<ingest token>
#   DRY_RUN=1              SCAN_HOST=<override host name>

set -u
OPS_URL="${OPS_URL:-http://100.104.79.55:8088}"
ROOT="${ROOT:-$HOME}"
MAX_DEPTH="${MAX_DEPTH:-4}"
HOST_NAME="${SCAN_HOST:-$(hostname -s 2>/dev/null || hostname)}"
PLATFORM="$(uname -s 2>/dev/null || echo unix) $(uname -r 2>/dev/null)"

command -v python3 >/dev/null 2>&1 || { echo "python3 is required to build the payload" >&2; exit 1; }

# --- collect candidates -----------------------------------------------------
# A git repo: directory containing .git. A project folder: one of the markers.
tmp="$(mktemp)"
trap 'rm -f "$tmp" "$tmp.json"' EXIT

find "$ROOT" -maxdepth "$MAX_DEPTH" \
  \( -name node_modules -o -name .cache -o -name .npm -o -name .venv -o -name venv \
     -o -name Library -o -name dist -o -name build -o -name target -o -name .next \
     -o -name .git -o -name .ollama -o -name .docker -o -name .ssh \) -prune -o \
  -type d -print 2>/dev/null | while IFS= read -r dir; do
    if [ -e "$dir/.git" ]; then
      echo "git|$dir"
    elif [ -f "$dir/README.md" ] || [ -f "$dir/README.txt" ] || [ -f "$dir/package.json" ] \
      || [ -f "$dir/pyproject.toml" ] || [ -f "$dir/Cargo.toml" ] || [ -f "$dir/go.mod" ] \
      || [ -f "$dir/composer.json" ] || [ -f "$dir/Gemfile" ] || [ -f "$dir/docker-compose.yml" ] \
      || [ -f "$dir/docker-compose.yaml" ] || [ -f "$dir/requirements.txt" ]; then
      echo "folder|$dir"
    fi
  done | awk -F'|' '
    $1=="git" { print; g[$2]=1; next }
    { skip=0; for (p in g) if (index($2, p "/")==1) { skip=1; break } if (!skip) print }
  ' | awk -F'|' '!seen[$2]++' > "$tmp"

count=$(wc -l < "$tmp" | tr -d ' ')
echo "CORTX scan: $ROOT (depth $MAX_DEPTH) â€” $count project(s)"
while IFS='|' read -r kind dir; do
  [ -n "$dir" ] && printf '  [%s] %s\n' "$kind" "$dir"
done < "$tmp"

if [ "${DRY_RUN:-0}" = "1" ]; then echo "Dry run â€” nothing sent."; exit 0; fi
if [ "$count" = "0" ]; then echo "Nothing to send."; exit 0; fi

# --- build + send -----------------------------------------------------------
python3 - "$tmp" "$HOST_NAME" "$PLATFORM" <<'PY' > "$tmp.json"
import json, os, subprocess, sys
src, host, platform = sys.argv[1], sys.argv[2], sys.argv[3]
projects = []
for line in open(src, encoding='utf-8', errors='replace'):
    line = line.rstrip('\n')
    if '|' not in line:
        continue
    kind, path = line.split('|', 1)
    name = os.path.basename(path.rstrip('/')) or path
    branch = remote = ''
    if kind == 'git':
        try:
            branch = subprocess.run(['git', '-C', path, 'rev-parse', '--abbrev-ref', 'HEAD'],
                                    capture_output=True, text=True, timeout=5).stdout.strip()
        except Exception:
            pass
        try:
            remote = subprocess.run(['git', '-C', path, 'config', '--get', 'remote.origin.url'],
                                    capture_output=True, text=True, timeout=5).stdout.strip()
            if '://' in remote and '@' in remote.split('://', 1)[1].split('/', 1)[0]:
                scheme, rest = remote.split('://', 1)
                remote = scheme + '://' + rest.split('@', 1)[1]
        except Exception:
            pass
    projects.append({'name': name, 'path': path, 'kind': kind, 'branch': branch, 'remote': remote})
json.dump({'host': host, 'platform': platform, 'projects': projects[:400]}, sys.stdout)
PY

curl_args=(-fsS -m 60 -X POST -H 'Content-Type: application/json' --data-binary "@$tmp.json")
if [ -n "${CORTX_TOKEN:-}" ]; then curl_args+=(-H "x-cortx-token: ${CORTX_TOKEN}"); fi
if curl "${curl_args[@]}" "$(echo "$OPS_URL" | sed 's:/*$::')/api/cortx/ingest"; then
  echo
  echo "Done â€” projects filed into CORTX."
else
  echo "Could not reach CORTX at $OPS_URL" >&2
  exit 1
fi

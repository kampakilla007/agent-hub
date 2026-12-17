#!/bin/bash
# Brain reporter for macOS / Linux. Collects this machine's stats and the git status of every
# project in ~/Projects, writes JSON, and pushes it to the VPS:
#   /opt/ops/data/devices/<label>.json  (kept apart from hosts/ so the existing SERVERS panel is untouched)
#
# Env overrides: OPS_LABEL (default: lowercase hostname, spaces -> '-', e.g. macbook-pro)
#                OPS_SSH   (default: vps  -> your ~/.ssh/config alias for root@100.104.79.55)
#                PROJECTS_ROOT (default: ~/Projects)
# No secrets are collected. Runs in bash 3.2. Exits 0 even if the VPS is unreachable.

set -u
export PATH="/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin:/usr/sbin:/sbin:$PATH"
ROOT="${PROJECTS_ROOT:-$HOME/Projects}"
LABEL="${OPS_LABEL:-$(hostname -s 2>/dev/null || hostname)}"
LABEL="$(printf '%s' "$LABEL" | tr '[:upper:] ' '[:lower:]-' | tr -cd 'a-z0-9._-')"
SSH_TARGET="${OPS_SSH:-vps}"
STATE="$HOME/.local/state/jsf-ops"; mkdir -p "$STATE"
OUT="$STATE/report.json"

esc() {  # JSON-escape stdin
  sed -e 's/\\/\\\\/g' -e 's/"/\\"/g' -e 's/\t/\\t/g' | tr -d '\000-\010\013-\037' | awk 'NR>1{printf "\\n"}{printf "%s",$0}'
}
q() { printf '"%s"' "$(printf '%s' "$1" | esc)"; }
num() { case "$1" in ''|*[!0-9.]*) printf 'null';; *) printf '%s' "$1";; esac; }

OS="$(uname -s)"
if [ "$OS" = Darwin ]; then
  OSNAME="macos $(sw_vers -productVersion 2>/dev/null)"
  CPUS="$(sysctl -n hw.ncpu)"
  LOAD="$(sysctl -n vm.loadavg | awk '{print $2}')"
  MEM_TOTAL="$(sysctl -n hw.memsize)"
  PAGE="$(sysctl -n hw.pagesize)"
  MEM_USED="$(vm_stat | awk -v p="$PAGE" '/Pages active|Pages wired|occupied by compressor/{gsub("\\.","",$NF); s+=$NF} END{printf "%.0f", s*p}')"
  BOOT="$(sysctl -n kern.boottime | sed -E 's/.*sec = ([0-9]+).*/\1/')"
  UPTIME=$(( $(date +%s) - BOOT ))
else
  OSNAME="linux $(. /etc/os-release 2>/dev/null; printf '%s' "${PRETTY_NAME:-}")"
  CPUS="$(nproc)"
  LOAD="$(cut -d' ' -f1 /proc/loadavg)"
  MEM_TOTAL="$(awk '/MemTotal/{print $2*1024}' /proc/meminfo)"
  MEM_USED="$(awk '/MemTotal/{t=$2}/MemAvailable/{a=$2}END{print (t-a)*1024}' /proc/meminfo)"
  UPTIME="$(cut -d. -f1 /proc/uptime)"
fi
DISK="$(df -Pk "$HOME" | awk 'NR==2{print $2*1024, $4*1024}')"
DISK_TOTAL="${DISK% *}"; DISK_FREE="${DISK#* }"

# Local models, names only: Ollama on :11434 and LM Studio on :1234
OLLAMA="$(curl -s -m 3 http://127.0.0.1:11434/api/tags 2>/dev/null | tr ',' '\n' | sed -n 's/.*"name":"\([^"]*\)".*/\1/p' | sort -u)"
# LM Studio may listen only on this machine's Tailscale address (the MacBook does), so try that too.
TS_IP="$({ ifconfig 2>/dev/null || ip -4 addr 2>/dev/null; } | sed -nE 's/.*inet (100\.(6[4-9]|[7-9][0-9]|1[01][0-9]|12[0-7])\.[0-9]+\.[0-9]+).*/\1/p' | head -1)"
LMSTUDIO="$({ curl -sf -m 3 http://127.0.0.1:1234/v1/models || { [ -n "$TS_IP" ] && curl -sf -m 3 "http://$TS_IP:1234/v1/models"; }; } 2>/dev/null | tr ',' '\n' | sed -n 's/.*"id": *"\([^"]*\)".*/\1/p' | sort -u)"

# Agents running right now
AGENTS=""
for a in opencode claude ollama lms; do pgrep -x "$a" >/dev/null 2>&1 || pgrep -f "/$a( |$)" >/dev/null 2>&1 && AGENTS="$AGENTS $a"; done

{
  printf '{\n  "schema": "jsf-device-report/v1",\n'
  printf '  "host": %s,\n  "hostname": %s,\n  "os": %s,\n' "$(q "$LABEL")" "$(q "$(hostname)")" "$(q "$OSNAME")"
  printf '  "reportedAt": %s,\n' "$(q "$(date -u +%Y-%m-%dT%H:%M:%SZ)")"
  printf '  "cpus": %s,\n  "load1": %s,\n' "$(num "$CPUS")" "$(num "$LOAD")"
  printf '  "memory": {"totalBytes": %s, "usedBytes": %s},\n' "$(num "$MEM_TOTAL")" "$(num "$MEM_USED")"
  printf '  "disk": {"path": %s, "totalBytes": %s, "freeBytes": %s},\n' "$(q "$HOME")" "$(num "$DISK_TOTAL")" "$(num "$DISK_FREE")"
  printf '  "uptimeSeconds": %s,\n' "$(num "$UPTIME")"
  printf '  "agentsRunning": ['; s=""; for a in $AGENTS; do printf '%s%s' "$s" "$(q "$a")"; s=", "; done; printf '],\n'
  printf '  "localModels": ['; s=""; { printf '%s\n' "$OLLAMA" | sed '/^$/d; s#^#ollama/#'; printf '%s\n' "$LMSTUDIO" | sed '/^$/d; s#^#lmstudio/#'; } | while IFS= read -r m; do printf '%s%s' "$s" "$(q "$m")"; s=", "; done; printf '],\n'
  printf '  "workspaceRoot": %s,\n  "projects": [' "$(q "$ROOT")"
  sep=""
  for d in "$ROOT"/*/; do
    [ -d "$d" ] || continue
    d="${d%/}"; n="$(basename "$d")"
    case "$n" in _archive|.*) continue;; esac
    printf '%s\n    {"name": %s' "$sep" "$(q "$n")"; sep=","
    if git -C "$d" rev-parse --git-dir >/dev/null 2>&1; then
      br="$(git -C "$d" rev-parse --abbrev-ref HEAD 2>/dev/null)"
      head="$(git -C "$d" log -1 --format='%h' 2>/dev/null)"
      when="$(git -C "$d" log -1 --format='%cI' 2>/dev/null)"
      subj="$(git -C "$d" log -1 --format='%s' 2>/dev/null)"
      who="$(git -C "$d" log -1 --format='%an' 2>/dev/null)"
      dirty="$(git -C "$d" status --porcelain 2>/dev/null | wc -l | tr -d ' ')"
      remote="$(git -C "$d" remote get-url origin 2>/dev/null | sed -E 's#//[^/@]*@#//#')"
      ab="$(git -C "$d" rev-list --left-right --count '@{u}...HEAD' 2>/dev/null)"
      behind="$(printf '%s' "$ab" | awk '{print $1}')"; ahead="$(printf '%s' "$ab" | awk '{print $2}')"
      printf ', "git": true, "branch": %s, "head": %s, "lastCommitAt": %s, "lastCommit": %s, "lastAuthor": %s, "dirtyFiles": %s, "ahead": %s, "behind": %s, "remote": %s' \
        "$(q "$br")" "$(q "$head")" "$(q "$when")" "$(q "$subj")" "$(q "$who")" "$(num "$dirty")" "$(num "$ahead")" "$(num "$behind")" "$(q "$remote")"
    else
      printf ', "git": false'
    fi
    for f in AGENTS.md CLAUDE.md NOTES.md; do [ -f "$d/$f" ] && printf ', "has%s": true' "${f%.md}"; done
    printf '}'
  done
  printf '\n  ]\n}\n'
} > "$OUT.tmp" && mv "$OUT.tmp" "$OUT"

echo "[$(date '+%F %T')] wrote $OUT ($LABEL)"
if [ "${OPS_NO_PUSH:-0}" = 1 ]; then exit 0; fi
if ssh -o BatchMode=yes -o ConnectTimeout=10 "$SSH_TARGET" \
     "d=/opt/ops/data/devices; mkdir -p \$d && cat > \$d/.$LABEL.tmp && mv \$d/.$LABEL.tmp \$d/$LABEL.json && chown 1000:1000 \$d/$LABEL.json 2>/dev/null; true" < "$OUT"; then
  echo "  pushed to $SSH_TARGET:/opt/ops/data/devices/$LABEL.json"
else
  echo "  push failed (Tailscale down or no SSH key for '$SSH_TARGET'); will retry next run"
fi
exit 0

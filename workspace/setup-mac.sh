#!/bin/bash
# Make ~/Projects identical on this Mac: clone/pull every project in projects.json,
# install the shared AGENTS.md / CLAUDE.md, point OpenCode and Claude at them,
# and install the 15-minute brain reporter (launchd).
#
#   bash ~/Projects/agent-hub/workspace/setup-mac.sh           # show the plan, change nothing
#   bash ~/Projects/agent-hub/workspace/setup-mac.sh --apply   # do it
#
# Safe to re-run: it only clones what is missing and fast-forwards what exists.
# Folders it moves into ~/Projects keep a symlink at their old path. Nothing is deleted.
# Written for macOS's bash 3.2 (no associative arrays, no mapfile).

set -u
APPLY=0; [ "${1:-}" = "--apply" ] && APPLY=1
ROOT="${PROJECTS_ROOT:-$HOME/Projects}"
HERE="$(cd "$(dirname "$0")" && pwd)"
HUB="$(cd "$HERE/.." && pwd)"
LIST="$HERE/projects.json"
STAMP="$(date +%Y%m%d-%H%M%S)"
# Old project locations (one per line), checked in order before cloning.
LEGACY_DIRS="$HOME
$HOME/Documents/Default Project"

say()  { printf '%s\n' "$*"; }
act()  { if [ $APPLY = 1 ]; then say "  + $*"; else say "  would: $*"; fi; }
run()  { if [ $APPLY = 1 ]; then "$@"; fi; }   # no-op (success) in plan mode

# --- read projects.json without jq (plutil on macOS, python3 elsewhere) ---
json_get() {  # json_get <key.path>  -> raw value or empty
  if command -v plutil >/dev/null 2>&1; then
    plutil -extract "$1" raw -o - "$LIST" 2>/dev/null
  else
    python3 - "$LIST" "$1" <<'PY' 2>/dev/null
import json,sys
v=json.load(open(sys.argv[1]))
for k in sys.argv[2].split('.'):
    v=v[int(k)] if isinstance(v,list) else v[k]
print("" if v is None else v)
PY
  fi
}

[ $APPLY = 1 ] && say "== Applying ==" || say "== Plan only (re-run with --apply to make changes) =="
say "Workspace root: $ROOT"
[ -d "$ROOT" ] || { act "create $ROOT"; run mkdir -p "$ROOT"; }

# --- agent-hub itself: make ~/Projects/agent-hub the real copy, ~/agent-hub a link to it ---
if [ "$HUB" != "$ROOT/agent-hub" ] && [ ! -e "$ROOT/agent-hub" ]; then
  act "move $HUB -> $ROOT/agent-hub and leave a symlink at $HUB (old scripts keep working)"
  if [ $APPLY = 1 ]; then
    mv "$HUB" "$ROOT/agent-hub" && ln -s "$ROOT/agent-hub" "$HUB"
    HUB="$ROOT/agent-hub"; HERE="$HUB/workspace"; LIST="$HERE/projects.json"
  fi
fi

# --- every project in the list ---
say ""; say "Projects:"
i=0
while :; do
  name="$(json_get "projects.$i.name")"; [ -z "$name" ] && break
  remote="$(json_get "projects.$i.remote")"
  dest="$ROOT/$name"
  if [ "$name" = agent-hub ]; then
    say "- agent-hub: this repo (placed above)"; i=$((i+1)); continue
  fi
  # An existing copy at an old path is moved in (never cloned a second time).
  legacy=""
  OLDIFS="$IFS"; IFS='
'
  for cand in $LEGACY_DIRS; do
    if [ -d "$cand/$name" ] && [ ! -L "$cand/$name" ]; then legacy="$cand/$name"; break; fi
  done
  IFS="$OLDIFS"
  if [ -d "$dest/.git" ]; then
    say "- $name: git repo present"
    act "git -C $dest pull --ff-only"
    run git -C "$dest" pull --ff-only --quiet || say "    ! pull failed (uncommitted work or diverged) - resolve by hand"
    [ -n "$legacy" ] && say "    ! another copy still exists at $legacy - compare, then archive one (nothing is deleted automatically)"
  elif [ -d "$dest" ]; then
    say "- $name: present but NOT a git repo - create a repo, push it, add its remote to projects.json"
  elif [ -n "$legacy" ] && [ -n "$remote" ] && [ ! -d "$legacy/.git" ]; then
    say "- $name: found at $legacy but it is NOT a git repo, while projects.json has a remote - skipped"
    say "    compare it with $remote by hand; the script will not clone a second copy beside it"
  elif [ -n "$legacy" ]; then
    say "- $name: found at $legacy"
    if [ -n "$remote" ] && [ -d "$legacy/.git" ]; then
      have="$(git -C "$legacy" remote -v 2>/dev/null | awk '{print $2}' | sort -u | tr '\n' ' ')"
      case " $have" in *" $remote "*) ;; *) say "    note: its remotes ($have) do not include $remote";; esac
    fi
    act "move $legacy -> $dest and leave a symlink at $legacy"
    run mv "$legacy" "$dest" && run ln -s "$dest" "$legacy"
    if [ -n "$remote" ] && [ -d "$legacy/.git" ]; then   # after the move, $legacy is the link
      act "git -C $dest pull --ff-only"
      run git -C "$dest" pull --ff-only --quiet || say "    ! pull failed (uncommitted work or diverged) - resolve by hand"
    fi
  elif [ -n "$remote" ]; then
    say "- $name: missing"
    act "git clone $remote $dest"
    run git clone --quiet "$remote" "$dest" || say "    ! clone failed (SSH key / Tailscale?)"
  else
    say "- $name: not on this machine and no remote yet - skipped"
  fi
  i=$((i+1))
done

# --- shared instructions at the workspace root (symlinks, so updates flow on git pull) ---
say ""; say "Instructions:"
for f in AGENTS.md CLAUDE.md; do
  target="$ROOT/agent-hub/workspace/$f"
  if [ -L "$ROOT/$f" ] || [ ! -e "$ROOT/$f" ]; then
    act "link $ROOT/$f -> agent-hub/workspace/$f"
    run ln -sfn "$target" "$ROOT/$f"
  else
    act "keep your $ROOT/$f as $f.bak-$STAMP, then link it"
    run mv "$ROOT/$f" "$ROOT/$f.bak-$STAMP" && run ln -s "$target" "$ROOT/$f"
  fi
done

# OpenCode global rules: applies even inside a project that has its own AGENTS.md
OC="$HOME/.config/opencode/AGENTS.md"
if [ "$(readlink "$OC" 2>/dev/null)" != "$ROOT/AGENTS.md" ]; then
  [ -e "$OC" ] && act "keep existing $OC as AGENTS.md.bak-$STAMP" && run mv "$OC" "$OC.bak-$STAMP"
  act "link $OC -> $ROOT/AGENTS.md"
  run mkdir -p "$(dirname "$OC")"; run ln -sfn "$ROOT/AGENTS.md" "$OC"
fi

# Claude global memory: add one import line, keep whatever is already there
CL="$HOME/.claude/CLAUDE.md"
if ! grep -qs '^@~/Projects/AGENTS.md' "$CL"; then
  act "add '@~/Projects/AGENTS.md' to $CL"
  run mkdir -p "$(dirname "$CL")"
  [ $APPLY = 1 ] && printf '\n# Shared JSF workspace rules\n@~/Projects/AGENTS.md\n' >> "$CL"
fi

# --- brain reporter (launchd, every 15 min) ---
say ""; say "Brain reporter:"
PL="$HOME/Library/LaunchAgents/com.jsf.ops-reporter.plist"
REP="$ROOT/agent-hub/workspace/reporter/report.sh"
act "install $PL (runs $REP every 15 min, logs to ~/Library/Logs/jsf-ops-reporter.log)"
if [ $APPLY = 1 ]; then
  mkdir -p "$(dirname "$PL")"
  cat > "$PL" <<EOF
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
  <key>Label</key><string>com.jsf.ops-reporter</string>
  <key>ProgramArguments</key><array><string>/bin/bash</string><string>$REP</string></array>
  <key>StartInterval</key><integer>900</integer>
  <key>RunAtLoad</key><true/>
  <key>StandardOutPath</key><string>$HOME/Library/Logs/jsf-ops-reporter.log</string>
  <key>StandardErrorPath</key><string>$HOME/Library/Logs/jsf-ops-reporter.log</string>
</dict></plist>
EOF
  launchctl bootout "gui/$(id -u)/com.jsf.ops-reporter" 2>/dev/null
  launchctl bootstrap "gui/$(id -u)" "$PL" && say "  reporter loaded"
fi

say ""; say "Done. Test the reporter by hand with: bash $REP"

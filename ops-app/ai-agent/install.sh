#!/usr/bin/env bash
# Install the JSF OPS AI model controller on the ops VPS.
#
#   sudo ./install.sh                      # first install / refresh
#   sudo AI_HOST=100.125.73.21 ./install.sh
#
# It does four things:
#   1. prepares /opt/ops/data/ai/{requests,results} writable by the ops container (uid 1000)
#   2. writes /etc/ops-ai.env (only if missing) with the AI host, user and key path
#   3. copies ops-ai-remote.py to the AI host's ~/.local/bin and smoke-tests it
#   4. installs + starts ops-ai-agent.service on this VPS
set -euo pipefail

APP=${APP:-/opt/ops/app}
DATA=${DATA:-/opt/ops/data}
ENVF=${ENVF:-/etc/ops-ai.env}
AI_HOST=${AI_HOST:-100.125.73.21}
AI_USER=${AI_USER:-jforsyth}
AI_KEY=${AI_KEY:-/root/.ssh/id_ed25519}
AI_STATUS_SECONDS=${AI_STATUS_SECONDS:-10}

[ "$(id -u)" = 0 ] || { echo "install.sh: run as root" >&2; exit 1; }
command -v python3 >/dev/null || { echo "install.sh: python3 is required" >&2; exit 1; }
[ -f "$APP/ai-agent/ops-ai-agent.py" ] || { echo "install.sh: $APP/ai-agent is missing" >&2; exit 1; }
[ -f "$AI_KEY" ] || { echo "install.sh: no SSH key at $AI_KEY" >&2; exit 1; }

# 1. The container runs as uid 1000 (node) with a read-only rootfs; it writes request files here.
install -d -m 0775 -o 1000 -g 1000 "$DATA/ai" "$DATA/ai/requests" "$DATA/ai/results"

# 2. Environment file. The key path is configuration, never the key itself.
if [ ! -f "$ENVF" ]; then
  umask 077
  cat > "$ENVF" <<EOF
AI_HOST=$AI_HOST
AI_USER=$AI_USER
AI_KEY=$AI_KEY
AI_DIR=$DATA/ai
AI_STATUS_SECONDS=$AI_STATUS_SECONDS
EOF
  echo "wrote $ENVF (mode 600)"
else
  echo "keeping existing $ENVF"
fi
set -a
# shellcheck disable=SC1090
. "$ENVF"
set +a

install -m 0755 "$APP/ai-agent/ops-ai-agent.py" /usr/local/bin/ops-ai-agent.py
install -m 0644 "$APP/ai-agent/ops-ai-agent.service" /etc/systemd/system/ops-ai-agent.service

# 3. The remote helper: one stdlib-only file, no config, no secrets of its own.
SSH_OPTS=(-o BatchMode=yes -o ConnectTimeout=8 -o StrictHostKeyChecking=accept-new -i "$AI_KEY")
echo "installing ops-ai-remote.py on $AI_USER@$AI_HOST ..."
ssh "${SSH_OPTS[@]}" "$AI_USER@$AI_HOST" 'mkdir -p ~/.local/bin && chmod 755 ~/.local/bin'
scp -q "${SSH_OPTS[@]}" "$APP/ai-agent/ops-ai-remote.py" "$AI_USER@$AI_HOST:.local/bin/ops-ai-remote.py"
ssh "${SSH_OPTS[@]}" "$AI_USER@$AI_HOST" \
  'chmod 755 ~/.local/bin/ops-ai-remote.py && echo "{\"cmd\": \"ping\"}" | python3 ~/.local/bin/ops-ai-remote.py'

# 4. The agent itself.
systemctl daemon-reload
systemctl enable ops-ai-agent.service >/dev/null
systemctl restart ops-ai-agent.service
sleep 3
systemctl --no-pager --lines=8 status ops-ai-agent.service || true
echo
if [ -f "$DATA/ai/state.json" ]; then
  python3 - "$DATA/ai/state.json" <<'PY'
import json, sys
s = json.load(open(sys.argv[1]))
units = ", ".join(f"{u['name']}={'up' if u.get('active') else 'stopped'}" for u in s.get("units") or []) or "none"
print(f"state.json: host={s.get('host')} manager={s.get('manager')} at={s.get('at')}")
print(f"units: {units}")
PY
else
  echo "state.json not written yet — check: journalctl -u ops-ai-agent -n 30"
fi
echo "the dashboard's AI page reads $DATA/ai/state.json; no restart of the container is needed."

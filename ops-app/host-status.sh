#!/bin/sh
# ops-host-status — host facts for the JSF OPS page. Run by cron every 15 min.
#
#   OUT=/opt/ops/data/host-status.json    on the VPS (the container reads it directly)
#   OUT=/var/lib/ops-host/status.json     on a remote host; the VPS cron pulls that file
#                                         into /opt/ops/data/hosts/<label>.json
#   HOST_LABEL=jsfai-server               the name shown on the SERVERS panel
set -u

OUT="${OUT:-/opt/ops/data/host-status.json}"
LABEL="${HOST_LABEL:-$(hostname -s 2>/dev/null || hostname)}"

REBOOT=false; [ -f /var/run/reboot-required ] && REBOOT=true
UPDATES=$(apt list --upgradable 2>/dev/null | grep -c upgradable || true)

HERMES=missing
command -v hermes >/dev/null 2>&1 || [ -x /root/.local/bin/hermes ] && HERMES=installed
systemctl list-units --type=service --state=active --no-legend 2>/dev/null | grep -qi hermes && HERMES=active

CPUS=$(nproc 2>/dev/null || grep -c ^processor /proc/cpuinfo)
read -r L1 L5 L15 _ < /proc/loadavg
MT=$(awk '/^MemTotal:/{print $2*1024}' /proc/meminfo)
MA=$(awk '/^MemAvailable:/{print $2*1024}' /proc/meminfo)
DT=$(df -B1 --output=size / 2>/dev/null | tail -1 | tr -d ' ')
DA=$(df -B1 --output=avail / 2>/dev/null | tail -1 | tr -d ' ')
UP=$(cut -d' ' -f1 /proc/uptime)

mkdir -p "$(dirname "$OUT")" 2>/dev/null
printf '{"host":"%s","cpus":%s,"load":[%s,%s,%s],"mem":{"total":%s,"free":%s},"disk":{"total":%s,"free":%s},"reboot":%s,"updates":%s,"hermes":"%s","uptime":%s,"at":"%s"}\n' \
  "$LABEL" "$CPUS" "$L1" "$L5" "$L15" "${MT:-0}" "${MA:-0}" "${DT:-0}" "${DA:-0}" \
  "$REBOOT" "${UPDATES:-0}" "$HERMES" "${UP:-0}" "$(date -Is)" > "$OUT.tmp" && mv "$OUT.tmp" "$OUT"
chmod 644 "$OUT" 2>/dev/null

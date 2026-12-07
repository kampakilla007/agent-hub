# AI model controller

Start, stop, restart, inspect and benchmark the local models on the AI host
(`jsfai-server`, `100.125.73.21`) from the ops page — without ever giving the
container an SSH key.

```
 browser ──► jsf-ops (container, no key)
                │  reads  /data/ai/state.json
                │  writes /data/ai/requests/<uuid>.json
                ▼
          ops-ai-agent.service (root on the VPS, /opt/ops/data/ai)
                │  ssh -i /root/.ssh/id_ed25519 jforsyth@100.125.73.21
                ▼
          ~/.local/bin/ops-ai-remote.py  (AI host, stdlib only)
                ├─ systemctl --user show/start/stop/restart  (D-Bus fallback when systemctl's
                │                                             private socket is wedged)
                ├─ GET 127.0.0.1:<port>/v1/models            (reads the api_key itself)
                └─ POST 127.0.0.1:<port>/v1/chat/completions  (bench)
```

## Files

| File | Where it lives | Role |
|---|---|---|
| `ops-ai-agent.py` | VPS `/usr/local/bin/ops-ai-agent.py` | status poller + request executor; owns the SSH key |
| `ops-ai-agent.service` | VPS `/etc/systemd/system/` | runs the agent as root, restarts on failure |
| `install.sh` | VPS `/opt/ops/app/ai-agent/` | one-shot installer (dirs, env file, remote helper, unit) |
| `ops-ai-remote.py` | AI host `~/.local/bin/` | one JSON command in, one JSON answer out |

## Install / update

```bash
sudo /opt/ops/app/ai-agent/install.sh          # after copying the tree to /opt/ops/app
```

It is idempotent: existing `/etc/ops-ai.env` is kept, the unit is re-installed and
restarted, and the remote helper is refreshed.

## Contract

Requests (`/data/ai/requests/<uuid>.json`, written by the container):

```json
{"id": "<uuid>", "action": "start|stop|restart|bench|logs|status",
 "unit": "polystrata-qwen4.service", "lines": 160, "max_tokens": 200}
```

Results (`/data/ai/results/<uuid>.json`, written by the agent, deleted after an hour):

```json
{"id": "<uuid>", "ok": true, "unit": "...", "at": "...", ...}
```

`/data/ai/state.json` is replaced atomically every `AI_STATUS_SECONDS`:

```json
{"ok": true, "host": "jsfai-server", "manager": "ok|unavailable|partial", "at": "...",
 "units": [{"name": "...", "active": true, "serving": {"up": true, "models": ["..."]}, ...}],
 "gpu": [...], "system": {...}}
```

`/data/ai/audit.log` gets one JSON line per executed request (id, action, unit, ok, error).

## Safety rails

* The agent runs a **whitelist**: only `polystrata-*.service` and `llama-*.service` files that
  exist in `~/.config/systemd/user` can be addressed, and only `start|stop|restart|bench|logs`
  can be sent. There is no shell, no `switch`, no arbitrary path.
* The container keeps `read_only` rootfs and `cap_drop: ALL`; it only mounts `/opt/ops/data`.
* API keys are read **on the AI host** from the unit's run config or `--api-key` and never
  leave it; responses carry booleans and timings only.
* `/data/ai` is `0775` owned by uid 1000 so the `node` container user can drop request files.

## Notes

* `systemd --user` on the AI host can go wedged (`Transport endpoint is not connected` on
  `/run/user/1000/systemd/private`). The helper falls back to the user manager's D-Bus API
  through `busctl --user`; if the bus itself stops answering, `state` still reports and
  `bench`/`logs` still work — only start/stop need the host rebooted.
* On AMD the dashboard's GPU meters come from `/sys/class/drm/card*/device/mem_info_*`
  (no `rocm-smi` on that box).

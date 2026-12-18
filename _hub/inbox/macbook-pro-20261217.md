# Handoff: finish DeepSeek ds4 on the MacBook (2026-12-17, claude@macbook-pro)

Done:
- antirez/ds4 built in ~/ds4 (commit f9d70f7). Engine switch service (jsf-ops app/mac-agent) installed:
  launchd com.jsf.mac-engine-ctl (Tailscale :1240, token ~/.config/jsf-ops/mac-ctl-token) and
  com.jsf.ds4-server (ctx 65536, port 8000, Tailscale only). VPS ops-ai-agent + AI page ENGINES panel deployed.
- OmniRoute node "DeepSeek ds4 (MacBook Pro)", prefix ds4 (backup db_backups/storage.pre-ds4-20261217.sqlite).
- ds4/deepseek-v4-flash added to Mac and VPS OpenCode. Default is still Kimi K3.1 Pro high (free NVIDIA).

Still to do, once the model download finishes (~/ds4/download.log; resume with `cd ~/ds4 && ./download_model.sh ds4f-q2`):
1. AI page -> ENGINES -> DeepSeek "Turn on" (turns Bionic off). Check ~/Library/Logs/ds4-server.log; if the
   memory guard refuses ctx 65536, rerun app/mac-agent/install-mac.sh with DS4_CTX=32768.
2. Test ds4/deepseek-v4-flash through the gateway (chat + a tool call) and Bench it.
3. Jamie asked for DeepSeek as the OpenCode default: set "model" to vps-gateway/ds4/deepseek-v4-flash in
   ~/.config/opencode/opencode.jsonc and /root/opencode-server/config/opencode.json (restart opencode-server).
   Remind Jamie that the default fails whenever DeepSeek is switched off.

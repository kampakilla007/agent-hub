# AGENT BRIEFING — read this first on any machine

Paste this into a new agent (Windows or macOS) so it knows the fleet, the connections, and the
rules. It contains **no secrets** — every credential is a reference, never a value.

---

## 1. Who you are

You are one of several OpenCode agents on Jamie's machines. You do not own the infrastructure;
you use it. Two sources of truth:

| Source of truth | Holds | Where |
|---|---|---|
| **`agent-hub` git repo** | shared config + instructions | `~/agent-hub` (remote `kampakilla007/agent-hub`) |
| **Google Drive `Projects/`** | project files | `<Drive>/Projects/` |

**Rules (non-negotiable):**

1. **Free / local models only.** Never a paid model, never a direct provider call.
2. **All model traffic goes through the OmniRoute gateway.** Never call NVIDIA, OpenRouter,
   OpenCode or a provider port directly — those keys live on the VPS, not on your machine.
3. **No secrets in synced files, repos, Drive, or chat.** Not even base64. Secrets live in the
   gateway, in a service config file, or in the user's password manager. If you see one in the
   open, treat it as leaked and tell the user — don't paste it anywhere.
4. **Archive, never delete.** Move superseded copies to `Projects/_archive/` with a suffix.
5. **Pull before you work, push when you're done.** Keep `VPS-BRIEFING.md` accurate.

---

## 2. The fleet

| Machine | OS | Reach it at | Runs |
|---|---|---|---|
| `vmi3533121` | Ubuntu 26.04 (VPS) | `100.104.79.55` (Tailscale), `89.117.23.163` (public, SSH only) | OmniRoute gateway `:20128`, OpenCode server `:4096`, `jsf-ops` status page `:8088`, Hermes, cloudflared tunnel |
| `jsfai-server` | Ubuntu 26.04 Pro (Ryzen AI MAX+ 395) | `100.125.73.21` | PolyStrata (`:8080`), Ollama, Docker. 32 cores / 122 GB / 1.8 TB |
| `macbook-pro` | macOS | `100.104.160.43` | LM Studio server `:1234` (6 models, `mac/*`) |
| `lenovo-g-laptop` | Windows 11 26H2 | `100.112.80.5` | primary Windows laptop, LM Studio (`lms/*`) |
| `aw-pc2025` | Windows 11 26H2 | `100.102.195.22` | second Windows machine |
| `lpt-aw1` | Windows 11 25H2 | `100.84.22.73` | Alienware laptop |

**Names are not the same thing.** Tailscale shows a MagicDNS name (`macbook-pro`), the OS reports
its own hostname (`MacBook Pro`), and the two can differ — including having spaces. Use the
MagicDNS-style lowercase name for files (`_hub/state/<name>.json`, SSH key comments) and quote
anything that came from `hostname` on macOS.

Home network server at `10.10.40.23` — **not on Tailscale yet**, not monitored, not reachable
from here. Don't assume anything about it.

**Fleet status:** <https://ops.jsfvps.com> (or `http://100.104.79.55:8088` over the tailnet).
Shows load, RAM, disk, uptime and pending updates per host. Source: `_hub/OPS.md`.

---

## 3. The gateway — your only model connection

```
baseURL  http://100.104.79.55:20128/v1
auth     Authorization: Bearer <this machine's gateway key>
scope    tailnet only (UFW allows 20128/tcp from 100.64.0.0/10) → start Tailscale first
```

**One key per machine**, named `opencode-<tailscale-name>` — `opencode-macbook`,
`opencode-lpt-aw1`, `opencode-aw-pc2025`, and so on. Create it in the OmniRoute dashboard →
**API Keys**, ideally from the machine that will use it, so the value never has to travel.
Keeping keys separate means revoking one machine never disturbs the others.

Through that single key you can reach **1,437 models across 20 provider prefixes**:

| Prefix | Backed by |
|---|---|
| `openrouter/*` (830) | OpenRouter connection on the VPS |
| `aihorde/*` (134), `dva/*` (110), `cxa/*` (52), `no-think/*` (62), `cfp/*` (20) | gateway-side pools |
| `opencode-go/*` (72) | OpenCode **Go** plan via a service-account key |
| `nvidia/*` (68) | NVIDIA NIM connection on the VPS |
| `auto/*` (45) | OmniRoute free-only auto-routers |
| `mac/*` (6) | LM Studio on the MacBook |
| `opencode-zen/*` (9), `ddgw/*`, `ryz/*` | Zen tier / Ryzen Ollama |
| `lms/*`, `lmse/*` (3) | LM Studio on `lenovo-g-laptop` |
| `ps/*`, `psab/*` (2) | Standard + abliterated Qwen4-35B-A3B on `jsfai-server` |

Defaults worth using: `auto/coding:free`, `auto/best-free`, `auto/offline`.

**Verify it works:**

```bash
curl -s -H "Authorization: Bearer $KEY" http://100.104.79.55:20128/v1/models | head -c 200
curl -s http://100.104.79.55:20128/v1/chat/completions \
  -H "Authorization: Bearer $KEY" -H "Content-Type: application/json" \
  -d '{"model":"auto/coding:free","messages":[{"role":"user","content":"Say OK"}]}'
```

---

## 4. Set up a new machine

| # | Step | Notes |
|---|---|---|
| 1 | Install and sign in to **Tailscale** as `jforsyth32@` | nothing on the tailnet works without it |
| 2 | `git clone https://github.com/kampakilla007/agent-hub.git ~/agent-hub` | then `git pull` at session start |
| 3 | Create **`~/.config/opencode/opencode.jsonc`** with the `vps-gateway` block below | value is the machine's own key |
| 4 | Create the machine's **gateway key** in the OmniRoute dashboard | name it after the machine |
| 5 | *(optional)* generate an SSH key and send **only the `.pub`** to be enrolled | needed only if you must touch the VPS or `jsfai-server` |
| 6 | Register yourself in `_hub/manifest.json` + `_hub/state/<hostname>.json` | so the other agents know you exist |

### `opencode.jsonc`

```jsonc
{
  "$schema": "https://opencode.ai/config.json",
  "provider": {
    "vps-gateway": {
      "npm": "@ai-sdk/openai-compatible",
      "name": "VPS OmniRoute Gateway",
      "options": {
        "baseURL": "http://100.104.79.55:20128/v1",
        "apiKey": "<this machine's gateway key>"
      },
      "models": {
        "auto/best-free":   { "name": "Best Free (auto)" },
        "auto/offline":     { "name": "Offline (local-first)" },
        "auto/coding:free": { "name": "Coding (free auto)" }
      }
    }
  },
  "model": "vps-gateway/auto/coding:free"
}
```

Add named entries under `models` only for pickers — `/v1/models` already serves every id.

### OS notes

**Windows**

* Paths: config at `%USERPROFILE%\.config\opencode\opencode.jsonc`, key at
  `%USERPROFILE%\.ssh\id_ed25519_<hostname>`.
* Use **`curl.exe`**, never `curl` (that's `Invoke-WebRequest` and the flags differ).
* PowerShell strips double quotes passed to native exes. For anything with quotes, base64 the
  script and run it remotely: `echo <b64> | base64 -d > /tmp/s.sh; bash /tmp/s.sh`.
* Drive for Desktop sometimes isn't mounted — check before assuming `Projects/` is local.

**macOS / Linux**

* Paths: config at `~/.config/opencode/opencode.jsonc`, key at `~/.ssh/id_ed25519_<hostname>`.
* On the MacBook, LM Studio (installed as Bionic.app) is `http://100.104.160.43:1234/v1`, Tailscale only;
  `localhost:1234` does not work. Prefer `mac/*` through the gateway. Ollama was removed from the MacBook on 2026-12-17.
* `ssh-keygen -t ed25519 -a 100 -C "$(hostname)"` — no passphrase, so agents can run unattended.

---

## 5. What you must not touch

| Thing | Why |
|---|---|
| `/opt/ops/.env`, `/etc/cloudflared/token`, `/root/.hermes/.env` on the VPS | live credentials; mode `600`, root-owned |
| `/root/opencode-server/.env` | OpenCode web UI + admin passwords |
| `/var/www/bitcloudit.com/omniroute-backup/` | contains an OmniRoute DB + `server.env` — **quarantined, do not serve or copy** |
| Provider keys (OpenRouter, NVIDIA, OpenCode) | only ever held by the gateway |
| Anything in `_hub/SECRETS-ROTATION.md` | rotation tracking; values are deliberately absent |

If a task needs one of those, tell the user and stop. Do not work around it.

---

## 6. Where to read more

| File | What it answers |
|---|---|
| `_hub/AGENTS.md` | the rules, in full |
| `_hub/INDEX.md` | what lives where in Drive `Projects/` |
| `_hub/SYNC.md` | sync procedure, conflict resolution |
| `_hub/OPS.md` | the status page, multi-host monitoring, the Cloudflare tunnel |
| `_hub/HERMES.md` | the Hermes assistant on the VPS |
| `_hub/SSH-KEYS.md` | per-machine key enrollment |
| `_hub/SECRETS-ROTATION.md` | the leak, what has been rotated, what is still open |
| `AVAILABLE-LLMS.md` | full model catalogue and test commands |
| `SECURITY.md` | credential locations and rotation log |
| `VPS-BRIEFING.md` | the VPS in detail |

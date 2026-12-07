# JSF OPS — status page on the VPS

Small Node app that shows VPS health, the agent roster, and the gateway model catalog.
Deployed **2026-12-04** on `vmi3533121` (`root@100.104.79.55`).

## Where it runs

| Thing | Value |
|---|---|
| Compose project | `/opt/ops` |
| Container | `jsf-ops` (`network_mode: host`, `read_only: true`, `cap_drop: ALL`) |
| Listens on | `127.0.0.1:8088` **and** `100.104.79.55:8088` — never `0.0.0.0` |
| Open it at | **<https://ops.jsfvps.com>** (Cloudflare Tunnel) or <http://100.104.79.55:8088> (Tailscale) |
| Health | `GET /healthz` → `ok` |
| Data | `/opt/ops/data` (bind mount, uid 1000) |
| Secrets | `/opt/ops/.env`, mode `600`, root-owned |

Public IP `89.117.23.163:8088` is **not** reachable — UFW default-deny plus the loopback/Tailscale
bind. Do not add a public port or change `BIND`. Port 80/443 stay closed too: the site is only
reachable through Cloudflare or the tailnet.

## Cloudflare Tunnel (`jsfvps`)

The page is published at `ops.jsfvps.com` through a Cloudflare Tunnel — no inbound port is open.

| Thing | Value |
|---|---|
| Tunnel name / ID | `jsfvps` / `71114e2d-28df-4e0e-9a98-3d0480bc66a3` |
| Zero Trust team | `jsfvps.cloudflareaccess.com` (Free plan, activated 2026-12-04) |
| Route | `ops.jsfvps.com` → `http://127.0.0.1:8088` |
| DNS | CNAME `ops.jsfvps.com` → `71114e2d-….cfargotunnel.com`, proxied |
| Connector | systemd unit `/etc/systemd/system/cloudflared.service` |
| Token | `/etc/cloudflared/token`, mode `600`, root-owned — never in `ps`, the unit uses `--token-file` |

```bash
systemctl status cloudflared
journalctl -u cloudflared -n 20
```

The token is a remotely-managed tunnel credential: ingress rules live in the Cloudflare
dashboard (Tunnels → `jsfvps` → Routes), not on the box. Rotating it means "Rotate token" in the
dashboard, then rewriting `/etc/cloudflared/token` and `systemctl restart cloudflared`.

## The `ops` gateway key

`.env` contains `OMNIROUTE_API_KEY=` with a dedicated OmniRoute key named **`ops`**
(`sk-afbe0…b72e`, created 2026-12-04, "All models", 0 reqs at creation).

- It is its own key, not the shared one, so revoking it affects only this page.
- Rotate: create a new key in the dashboard, `sed` the value into `/opt/ops/.env`, then
  `docker compose up -d` (the env is read at container start).
- Never paste the value into a shell argument — write the file directly so it stays out of
  `bash_history` and `ps`.

Other `.env` settings: `OMNIROUTE_URL=http://127.0.0.1:20128`,
`OPENCODE_URL=http://127.0.0.1:4096`, `HOST_LABEL=vps-01`,
`ALLOWED_EMAIL=jforsyth32@gmail.com` (only enforced when the request arrives through
Cloudflare Access). `CF_API_TOKEN` / `CF_ZONE_ID` are empty — INSIGHT edge stats stay off until a
Cloudflare token with *Zone → Analytics → Read* is added.

## Host facts collector (multi-host)

`host-status.sh` writes one JSON per host with cpus, load, memory, disk, uptime,
reboot-required flag, pending apt updates and whether hermes is installed/active.
`/api/host` returns `{ "hosts": [ ... ] }` and the SERVERS panel renders one card per host.

| Host | Where the script runs | Where the JSON lands |
|---|---|---|
| `vps-01` | `/usr/local/bin/ops-host-status` on the VPS | `/opt/ops/data/host-status.json` |
| `jsfai-server` | `~/.local/bin/ops-host-status` (user crontab) | `/home/jforsyth/.local/state/ops-host/status.json`, **pulled** by the VPS into `/opt/ops/data/hosts/jsfai-server.json` |

Cron on the VPS: `/etc/cron.d/ops-host-status`, every 15 min — one line for the local host,
one `scp` line per remote host. The VPS's own `id_ed25519` is enrolled on `jsfai-server`
(`jforsyth@100.125.73.21`); there is no passwordless sudo there, so the collector lives in
the user's home and runs from the user crontab.

Adding another host: install `host-status.sh` there with `HOST_LABEL=<name>` and a writable
`OUT`, then add one `scp` line to the VPS cron writing `/opt/ops/data/hosts/<name>.json`.
A host that has not reported for 30 min shows as **no report** on the panel and trips the
nav badge.

Run the local collector by hand after changes:

```bash
/usr/local/bin/ops-host-status && cat /opt/ops/data/host-status.json
```

## Study Mode (ENCOR / ENARSI)

`/study/` — chapter study guides with flash cards, key terms, CLI/configs, CML lab cards and
daily tasks. Progress is written to `/opt/ops/data/study/progress.json`; the chapter map is
seeded once from `/app/seed/books.json` into `/opt/ops/data/study/books.json`.

- Code: `ops-study/` in this repo (`study.js`, `public/study/*`, integration notes)
- CML labs link to `https://10.10.40.10/` from the user's network; the VPS cannot reach it,
  so nothing is proxied or automated
- Large media stays at source (Drive / YouTube / local) — the VPS stores metadata only
- Shown in the dashboard under **PROJECTS** as *OPS · Study Mode — in progress upgrading*

Full detail: `ops-study/README.md`.

## PRACTICE — interview prep, no Google login

`https://ops.jsfvps.com` → **PRACTICE**. Self-contained: question bank, progress and AI grading
all live on the VPS, so there is no account, no Drive, no login.

| Thing | Detail |
|---|---|
| Question bank | `app/bank/interview.json` — **50 questions, 10 each** in Networking, Security, IT Management, Cloud & Systems, Behavioral |
| Modes | **Flashcards** (reveal, self-rate), **Quiz** (multiple choice, instant scoring), **Mock interview** (type an answer, get graded) |
| Grading | `POST /api/interview/grade` → OmniRoute free model (`auto`) → score /10, what was strong, what was missing, a tighter phrasing |
| Progress | `POST /api/interview/progress` → `/opt/ops/data/interview.json`, keyed by question id |

Add questions to `interview.json` and rebuild — **keep the `id` stable**, progress is keyed on it.
Each question carries `q`, `points` (model answer), `tips` (coach note) and, for quiz items,
`choices` + `answer`.

## BOARD — whiteboard

`https://ops.jsfvps.com` → **BOARD**. Canvas for drawing topologies and diagrams while you practise.

* Tools: pen, line, arrow, box, circle, text, eraser; 8 colours, adjustable stroke.
* Undo / redo / clear, export to PNG, and named boards saved server-side.
* Storage: `/opt/ops/data/boards/<name>.json`, edited via `PUT /api/boards/<name>`.
* Board names are validated against `^[a-z0-9][a-z0-9._-]{0,63}$` — no path traversal.

## AI — local models on the AI host

`https://ops.jsfvps.com` → **STATUS → AI**. Starts, stops, restarts and benchmarks the
PolyStrata / llama.cpp units on `jsfai-server` (`100.125.73.21`), and shows VRAM, GTT, RAM, load
and disk for that host.

The container **never holds an SSH key**. `jsf-ops` reads `/opt/ops/data/ai/state.json` and drops
request files; `ops-ai-agent.service` (root on the VPS) is the only thing that SSHes to the AI
host, running a whitelist of `start|stop|restart|bench|logs` on `polystrata-*.service` and
`llama-*.service`. Full detail: `ops-app/ai-agent/README.md`.

| Thing | Value |
|---|---|
| Agent (VPS) | `ops-ai-agent.service` → `/usr/local/bin/ops-ai-agent.py`, env `/etc/ops-ai.env` |
| Remote helper | `jsfai-server:~/.local/bin/ops-ai-remote.py` (stdlib only) |
| State | `/opt/ops/data/ai/state.json`, rewritten every 15 s |
| Requests / results | `/opt/ops/data/ai/{requests,results}/<uuid>.json` |
| Audit | `/opt/ops/data/ai/audit.log` (one JSON line per action) |
| Install | `sudo /opt/ops/app/ai-agent/install.sh` |

```bash
systemctl status ops-ai-agent
journalctl -u ops-ai-agent -n 30
cat /opt/ops/data/ai/state.json | python3 -m json.tool | head -40
```

It degrades honestly: if `systemd --user` on the AI host is wedged (the private socket at
`/run/user/1000/systemd/private` can go stale), the panel says so, and `bench`/`logs`/probing
still work — only start/stop need that host rebooted. The helper tries the user manager's D-Bus
API before giving up.

### Unit roster (2026-12-07)

| Unit | Model | Port | Decode | Prefill | Autostart |
|---|---|---|---|---|---|
| `polystrata-qwen4.service` | Qwen4-35B-A3B **UD-Q6_K_XL** (52.2 GB, 128k max ctx, dynamic KV) | 8080 | **114–138 tok/s** | 160–540 tok/s | **yes** |
| `polystrata-qwen4-abliterated.service` | SatelliteDown Qwen4-35B-A3B **Abliterated Q6_K** (47.8 GiB, 128k max ctx, dynamic KV + Q4 MTP head) on the **8060S / HIP 1** | 8082 | **62–74 tok/s** | 200–372 tok/s | **yes** |
| `polystrata-dsv4.service` | DeepSeek V4 Flash UD-IQ2_XXS | 8080 | 22–31 tok/s | 306–352 tok/s | no (unit kept, restore by swapping the `default.target.wants` link) |
| `llama-task.service` | Qwen3-4B Q4_K_M on the 8060S iGPU (Vulkan) | 8081 | — | — | yes |

Measured on the R9700 (gfx1201), single request, embedded MTP drafter. On 2026-12-07 the
Qwen4 config dropped `--kv-whole` while keeping `--max-context 131072`: KV now grows on demand,
so short sessions hold **10,496 / 10,496 routed experts in VRAM (25.4 GiB)** instead of 9,920.
Three fixed 256-token prose/code/math prompts improved from **105.5 to 129.1 tok/s mean decode
(+22%)**; long contexts can still borrow expert-cache VRAM as KV grows. On the standard R9700
instance `--draft-head-q4` was A/B tested, gave no speedup, and was reverted. Dashboard benchmarks
use the engine's own `timings.predicted_per_second` (not wall time) and a per-run prompt nonce for
cold prefill.

The **abliterated instance runs simultaneously**, not by sharing the R9700: it uses a separate
`engine-poly-gfx1151/strata-poly` on the 8060S (HIP 1) and ROCm `7.14.0a20260608` in
`/data/ai-tools/rocm/gfx1151-venv`. Its source is
`satellitedown/Qwen4-35B-A3B-Abliterated-GGUF`, revision `be19ebfc…`, Q6_K file SHA-256
`d2f4ccc9…4b97456b` (51,322,977,088 bytes, verified after download). It holds all 10,496 routed
experts in unified GPU memory. The same three-prompt suite measured **67.2 tok/s stock** and
**68.9 tok/s with `--draft-head-q4`**, so that flag is kept there. A concurrent 128-token request
to both Qwen4 instances returned **125.4 tok/s standard + 70.4 tok/s abliterated**. Rebuild the
8060S engine with `/data/ai-tools/rocm/build-poly-gfx1151.sh`; do not overwrite the gfx1201 binary.

The AI panel has an **ON AIR / IDLE** summary and explicit **ON / OFF / STARTING** unit states.
When two units share a port, the stopped one says which model currently owns that port.

### OmniRoute local registrations (2026-12-07)

- `ps/qwen4-35b-a3b-ud-q6_k_xl` → standard Qwen4 on `:8080`
- `psab/qwen4-35b-a3b-abliterated-q6_k` → abliterated Qwen4 on `:8082`

Both catalogs show 131,072 context and both returned `OK` through `/v1/chat/completions` on the
gateway. The stale `ps/deepseek-v4-flash-ud-iq2_xxs` entry was removed. Provider secrets stayed in
the jsfai configs and OmniRoute's encrypted store. The `ops` gateway key was temporarily granted
`manage` for the official provider APIs, then restored to `["self:usage"]`; management was verified
to return 403 afterward. Pre-change DB backup: OmniRoute data `db_backups/pre-qwen4-omniroute-20261207-165848.sqlite`.

## Rebuild / update

The **full source** of this dashboard lives in `ops-app/` in this repo — including Study Mode and
the PRACTICE/BOARD work. Deploy from that tree, and read its `README.md` for the merge discipline
before you copy anything onto the VPS.

```bash
cd /opt/ops && docker compose up -d --build && docker compose logs --tail=20
```

Source tarball stays at `/root/jsf-ops.tar.gz` (sha256 `B1C741EA…B10A8A`) for re-extraction if
`/opt/ops` is ever wiped. Re-extracting does **not** overwrite `.env`.

## Verified after deploy

- `healthz` 200; container `healthy`, `restarts=0`
- `/api/host`, `/api/config`, `/api/squads`, `/api/arsenal` all 200
- `/api/arsenal` returns gateway models → the `ops` key authenticates
- no `sk-` token in any API response, container logs, or shell history
- key appears in exactly one file: `/opt/ops/.env`

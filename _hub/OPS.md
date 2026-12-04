# JSF OPS — status page on the VPS

Small Node app that shows VPS health, the agent roster, and the gateway model catalog.
Deployed **2026-12-04** on `vmi3533121` (`root@100.104.79.55`).

## Where it runs

| Thing | Value |
|---|---|
| Compose project | `/opt/ops` |
| Container | `jsf-ops` (`network_mode: host`, `read_only: true`, `cap_drop: ALL`) |
| Listens on | `127.0.0.1:8088` **and** `100.104.79.55:8088` — never `0.0.0.0` |
| Open it at | <http://100.104.79.55:8088> (Tailscale) |
| Health | `GET /healthz` → `ok` |
| Data | `/opt/ops/data` (bind mount, uid 1000) |
| Secrets | `/opt/ops/.env`, mode `600`, root-owned |

Public IP `89.117.23.163:8088` is **not** reachable — UFW default-deny plus the loopback/Tailscale
bind. Do not add a public port or change `BIND`.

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

## Host facts collector

`/usr/local/bin/ops-host-status` (from `host-status.sh`) writes `/opt/ops/data/host-status.json`
(reboot-required flag, pending apt updates, whether hermes is installed/active). Cron:
`/etc/cron.d/ops-host-status`, every 15 min. Run it by hand after changes:

```bash
/usr/local/bin/ops-host-status && cat /opt/ops/data/host-status.json
```

## Rebuild / update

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

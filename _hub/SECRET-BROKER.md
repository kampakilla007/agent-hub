# SECRETS — tailnet broker (pull model)

**Status: proof-of-concept live on the VPS 2026-12-09.** The old per-machine token copies still
exist; nothing was removed. This doc describes the replacement, so rotation stops being a
per-machine chore.

## Why

The old model **copied** each secret onto every machine (`~/.cortx/token`, `%LOCALAPPDATA%\cortx\token`,
gateway keys in each config). Rotating meant editing N machines by hand, and any machine that was
offline kept a stale copy and started failing. The token leak in `~/.cortx/scan.log` showed the
failure mode twice over.

The fix: **one source of truth, pulled at runtime, authenticated by who the machine is.**

## How it works

```
agent / script ──curl──▶ http://100.104.79.55:8089/secret/NAME   (tailnet only)
                                   │
                                   ▼
                     agent-secrets broker on vps
                     • source IP  ──▶  tailscale whois  ──▶  machine name
                     • machine name checked against allowlist
                     • returns ONLY the secrets that machine may have
```

* Broker: `/opt/agent-secrets/broker.js`, systemd `agent-secrets.service`, user `agentsecrets`.
* Config: `/etc/agent-secrets.json` — `root:agentsecrets 0640`. This is the **only** copy.
* Binds **only** to `100.104.79.55:8089` — not the public IP, not `0.0.0.0`.

## Use (client)

```bash
agent-secret NAME                 # print the value
eval "$(agent-secret NAME --export VAR)"   # set VAR in the current shell
```

Windows:

```powershell
.\agent-secret.ps1 NAME
.\agent-secret.ps1 NAME -Export VAR
```

Both live in `scripts/` and are installed by the setup scripts.

## Rotating a secret (the whole point)

1. Edit the value in `/etc/agent-secrets.json` on the VPS.
2. Done. Every machine picks up the new value on its next `agent-secret` call. No distribution,
   no offline backlog. Restarting the service is **not** required.

## Onboarding a device

1. Install Tailscale and sign in as `jforsyth32@` — that's it for the wire.
2. Add the machine name to `allow` in `/etc/agent-secrets.json` (least privilege: list only the
   names that machine needs).
3. Verify: `curl http://100.104.79.55:8089/whoami` → returns `machine` and `allowed`.

Phones / tablets work the same way — anything that can make an HTTP request to a `100.x` address
(browser, iOS/Android Shortcut). The tablet `jamies-tab-s11-ultra` is already on the tailnet.
Give them **read-only, minimal** scope — never the gateway keys.

## Security notes

* **Tailnet membership is not enough.** Access still requires the machine name to be in `allow`.
  A device you add for something else cannot read secrets by default.
* Keep phones/tablets to dashboard/token scope only.
* The broker runs unprivileged with `NoNewPrivileges`, `ProtectSystem=strict`, `ProtectHome`.
* `/whoami` is safe to expose; it returns no secret values.
* Mobile Tailscale sleeps in the background — requests only work while connected.

## Endpoints

| Path | Returns |
|---|---|
| `GET /healthz` | `{ok:true}` |
| `GET /whoami` | `{ip, machine, allowed[]}` (no values) |
| `GET /secret/NAME` | `{name, value}` if allowed, else `403` |

## Not done yet

* The CORTX scanner still uses its shared token. Next step: give `/api/cortx/ingest` the same
  `tailscale whois` check so the token disappears entirely. Keep the token path as a fallback for
  non-tailnet devices until every machine is on the identity check.
* No audit log yet; add one line per fetch (machine + name + result) if wanted.

# Hermes agent on the VPS

Installed by the user on **vmi3533121** (`root@89.117.23.163`, Tailscale `100.104.79.55`).
Set up and verified 2026-12-04.

## What it is

A separate agent CLI (`hermes`, Nous Research) that runs **on the VPS**, alongside OmniRoute and
OpenCode. It is not part of the `agent-hub` sync tree — it is a system tool like `opencode`.

## Layout

| Thing | Path |
|---|---|
| Binary | `/root/.local/bin/hermes` (symlinked to `/usr/local/bin/hermes`) |
| Config | `/root/.hermes/config.yaml` (mode `600`) |
| Secrets | `/root/.hermes/.env` (mode `600`) |
| Install dir | `/root/.hermes/hermes-agent` |
| Sessions / state | `/root/.hermes/{sessions,state.db,logs}` |

## Inference wiring

Hermes talks to the **OmniRoute gateway**, not to a provider directly:

```
model.provider  custom
model.base_url  http://127.0.0.1:20128/v1
model.default   auto/coding:free
api_mode        Chat Completions (/chat/completions)
```

`model.default` is a free alias — do not change it to a bare paid ID such as
`anthropic/claude-opus-4.6` (that is hermes' shipped default and is paid).

## Where the key lives

`config.yaml` does **not** contain the secret. It holds an indirection:

```yaml
model:
  api_key: ${HERMES_CUSTOM_127_0_0_1_20128_FE9AFA17_API_KEY}
```

and `~/.hermes/.env` holds the value:

```
HERMES_CUSTOM_127_0_0_1_20128_FE9AFA17_API_KEY=<gateway key>
```

That key is the **same OmniRoute gateway access key** every other agent uses (`sk-…`, 35 chars).
Consequence: rotating the gateway key also requires updating this env var — see `SECURITY.md`.

Never type the key as a shell argument (`bash_history`, `ps`); edit `.env` directly or use
`IFS= read -rsp` to capture it without echo.

## Use

```bash
hermes                       # interactive (needs a real terminal, e.g. MobaXterm)
hermes -z "summarise this"   # one-shot, works over plain SSH
hermes model                 # switch provider/model interactively
hermes config get model.default
```

Verified with `hermes -z "reply with exactly OK"` → `OK` through the gateway.

## Deliberately not configured

- **Image generation** — every option was `[paid]` or needed a Nous Portal login; skipped.
- **TTS** — wizard was exited before that step; hermes falls back to its built-in default.
- **STT** — enabled with local whisper (`base`); no cloud key.
- **Paid providers, MoA, fallbacks** — none configured (free-only policy).

## Notes

- `hermes` writes its own state under `~/.hermes`; do not sync that directory to Drive or git.
- If `hermes` reports a stale/empty config, run `hermes setup` **as an interactive session** —
  the wizard rewrites `config.yaml` in full from memory on every step, so never edit the file
  while it is running.
- SSH to the VPS is key-only; use the Tailscale address (`root@100.104.79.55`) — the public IP
  drops connections at random under scanner load.

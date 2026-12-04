# Keeping every OpenCode agent in sync (Console + Drive)

## What OpenCode Go actually does

**Go is a model-access subscription, not a device-sync service.** Devices
connected to the same Console workspace share models, provider access, budgets
and policies. They do **not** automatically share `AGENTS.md`, custom agents,
skills, plugins, MCP configuration, or `opencode.jsonc`.

So we use three layers:

| Layer | What it syncs | Where |
|---|---|---|
| Console workspace (`/connect`) | Models, budgets, hard policies, shared instructions | Every Go-connected device |
| Global config `instructions` | Loads `~/agent-hub/AGENTS.md` in every project | Every device, via `agent-hub` + Drive |
| Plugins + Drive junctions | Git pull/push, Drive save, project files | Every device, via `sync.sh` + bootstraps |

## 1. Connect every device to the same workspace

On each machine:

```text
/connect
```

Choose **OpenCode Console** and sign in to the same workspace that has Go.
Workspace policies and shared instructions then follow the connected account.
Run `/connect` again to switch workspaces; disconnecting clears workspace
policies.

## 2. Add the shared instructions in Console

In the Console workspace settings, add device-neutral guidance (the menu is
under **Settings**; exact labels vary by Console version). Keep short rules
there — detailed project guidance stays in `AGENTS.md` in `agent-hub`.

Suggested shared instruction text:

```md
- Use only free or included-usage models. Never use paid models.
- Projects live in Google Drive (<DriveRoot>/Projects); the old local paths are
  junctions/symlinks into Drive. Work inside those paths, never a local copy.
- On session start, git pull agent-hub and verify the Drive-backed layout.
  On session idle, save through the shared google-drive-sync script.
- Never commit passwords or API keys. Secrets stay local via {env:...}.
- Keep the existing agent-hub rules in AGENTS.md authoritative.
```

## 3. Add the hard policy (free models only)

Console compiles its **Providers** and **Tools** policies into `policies`
statements. Add a provider allowlist so a repository or user config cannot
re-enable a paid provider:

```jsonc
{
  "policies": [
    { "action": "provider.use", "resource": "*", "effect": "deny" },
    { "action": "provider.use", "resource": "opencode", "effect": "allow" },
    { "action": "provider.use", "resource": "vps-gateway", "effect": "allow" },
    { "action": "provider.use", "resource": "strata", "effect": "allow" },
    { "action": "provider.use", "resource": "strata-qwen38-uma", "effect": "allow" },
    { "action": "provider.use", "resource": "ollama-mac", "effect": "allow" }
  ]
}
```

Notes:

- `opencode` is the Console/Go provider — keep it allowed so Go and Console
  shared instructions keep working.
- `vps-gateway` is the Tailscale OmniRoute gateway with `:free` models.
- `strata*` and `ollama-mac` are local/free endpoints.
- Last matching statement wins, so put the broad `deny` first and exceptions
  after it.
- Console policies outrank global and project config. Changes propagate to
  connected clients on the next fetch (about five minutes).

`provider.use` allows whole providers, not individual models, so the `opencode`
allow also permits Console pay-as-you-go models. Keep the "free models only"
rule in shared instructions and `AGENTS.md`; the policy blocks all unrelated
paid providers, while model choice is still governed by the instructions.

The same statements are in `opencode/cloud.json` as a fallback for fresh
installs. Devices that have never connected to Console still get the file-based
rules from `AGENTS.md`, but only connected devices get the hard enforcement.

## 4. Verify on each machine

```text
/models          # paid providers should be gone
/reload          # force a full config refresh
```

In a new session, the shared instructions and `~/agent-hub/AGENTS.md` should
both be present. Config edits apply live in V2; `/reload` forces a full reload.

## Local wiring (already scripted)

`scripts/install-global-instructions.js` is called by `sync.sh` and both
bootstraps. It adds this to `~/.config/opencode/opencode.jsonc` if missing:

```jsonc
"instructions": ["~/agent-hub/AGENTS.md"]
```

`~/` resolves from each user's home directory, so it works on Windows, macOS,
before and after the Drive move. A symlink was not used because creating one on
Windows requires administrator privileges; the documented config mechanism does
the same job without elevation.

## Secrets

Do **not** put live API keys in `agent-hub` or Console. The local
`opencode.jsonc` may contain keys; keep it local. Shared config in this repo
uses placeholders such as `{env:OMNIROUTE_API_KEY}`.

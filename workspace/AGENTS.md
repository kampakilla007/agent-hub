# ~/Projects — shared workspace rules (all agents, all machines)

This file sits at the root of `~/Projects` on **every** machine (macOS and Windows).
OpenCode reads it as `AGENTS.md`; Claude reads it through `CLAUDE.md` (which imports this file).
Same folder, same rules, same projects — whichever agent or machine you are.

## Layout

```
~/Projects/
  AGENTS.md          <- this file (installed by agent-hub/workspace/setup-*)
  CLAUDE.md          <- "@AGENTS.md" so Claude reads the same rules
  agent-hub/         <- shared config, instructions, fleet docs (git)
  <project>/         <- one git repo per project, listed in agent-hub/workspace/projects.json
```

* The list of projects is `agent-hub/workspace/projects.json`. The setup script clones anything
  missing and pulls everything else, so every machine ends up with the same folders.
* Each project may have its own `AGENTS.md` (+ `CLAUDE.md` containing `@AGENTS.md`) with
  project-specific rules. Those add to this file; they don't replace it.
* Fleet, gateway and security details: `agent-hub/_hub/AGENT-BRIEFING.md`. Read it once per machine.

## Rules

1. **Pull before you work, push when you're done.** `git pull --ff-only` in the project you touch.
   Run `agent-hub/workspace/setup-mac.sh` / `setup-windows.ps1` to sync every project at once.
2. **Code lives in git, never only on one machine.** A project without a remote is not yet part of
   the workspace — say so instead of working around it.
3. **Large files don't go in git.** Media, datasets, drone imagery, exports, `.venv`, `node_modules`
   → keep them out with `.gitignore`. Large shared files belong in Google Drive (`JSF-OPS/`, offloaded
   from the VPS by rclone), referenced by path in the project's README.
4. **One agent per branch.** If another agent may be working in the same project, work on a branch
   named `<agent>-<machine>-<topic>` (e.g. `claude-macbook-brain`, `opencode-aw-pc2025-fix`) and merge
   when done.
5. **No secrets anywhere in `~/Projects`.** Keys stay in the gateway, service config files or the
   password manager. See `agent-hub/SECURITY.md`.
6. **Archive, never delete.** Move superseded material to `_archive/` with a suffix.
7. **Leave a trail.** When you finish or stop, add one line to the project's `NOTES.md`
   (`YYYY-MM-DD <agent>@<machine>: what changed / what's next`). For a handoff to another agent,
   write `agent-hub/_hub/inbox/<machine>-<YYYYMMDD>.md`.

## Models

* **OpenCode / scripts:** free and local models through the VPS OmniRoute gateway only
  (`http://100.104.79.55:20128/v1`, Tailscale required). Never call a provider directly.
* **Claude** (Claude Code / Claude app) is an approved exception: it runs on Jamie's Anthropic
  subscription, not through the gateway. Everything else above still applies to Claude.

## The brain

Every machine runs a small reporter (installed by setup) that sends its project and git status to
the VPS every 15 minutes. The VPS merges them into `brain.json`, shown on <https://ops.jsfvps.com>.
If a project looks out of date there, it probably is — pull before you trust your local copy.

# CLAUDE.md

Read `AGENTS.md` in this repo first — it is the shared instruction file for every
agent on this fleet and applies to Claude Code too.

Key points for working here:

- **CORTX is the shared brain.** Project notes, research, runbooks and status go
  in the Obsidian vault on the VPS (`/opt/obsidian/vaults/Command Center`,
  web UI `http://100.104.79.55:5147`, tailnet only). Read `AGENT-GUIDE.md` at
  the vault root before your first write. Do not scatter notes in loose files.
- All model traffic goes through the VPS OmniRoute gateway; free models only.
- No secrets in synced files, repos, Drive or chat.
- Archive, never delete.
- Pull before you work, push when you're done; keep `VPS-BRIEFING.md` accurate.

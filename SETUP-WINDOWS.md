# Windows Device Setup Guide

**Last Updated:** December 8, 2026  
**For:** New Windows machines (work laptop, personal laptop)

---

## Quick Setup (Run in PowerShell as Admin)

### Option 1: Full Setup Script
```powershell
# Download and run
Invoke-WebRequest -Uri "https://raw.githubusercontent.com/kampakilla007/agent-hub/main/workspace/setup-windows.ps1" -OutFile "setup.ps1"
.\setup.ps1 -Apply
```

### Option 2: Manual Steps

**1. Install prerequisites:**
```powershell
# Git
winget install Git.Git

# Node.js
winget install OpenJS.NodeJS.LTS

# OpenCode
npm install -g opencode
```

**2. Clone agent-hub:**
```powershell
cd ~
git clone https://github.com/kampakilla007/agent-hub.git
```

**3. Set up workspace:**
```powershell
cd ~/agent-hub/workspace
.\setup-windows.ps1 -Apply
```

**4. Configure OpenCode:**
```powershell
Copy-Item ~/agent-hub/workspace/opencode-config.jsonc ~/.config/opencode/opencode.jsonc
```

**5. Install Claude (optional):**
```powershell
# Claude Desktop or Claude Code
winget install Anthropic.Claude
```

---

## What Gets Set Up

| Component | Location | Purpose |
|-----------|----------|---------|
| **Workspace** | `~/Projects` | Shared folder for all projects |
| **agent-hub** | `~/Projects/agent-hub` | Fleet config + docs |
| **jsf-ops** | `~/Projects/jsf-ops` | JSF OPS Dashboard |
| **OpenCode config** | `~/.config/opencode/` | AI agent config |
| **CLAUDE.md** | `~/Projects/CLAUDE.md` | Claude agent context |

## Agents on This Machine

| Agent | Config | Reads |
|-------|--------|-------|
| **OpenCode** | `opencode.jsonc` | `AGENTS.md` |
| **Claude** | `CLAUDE.md` | `AGENTS.md` (via @import) |

Both agents share the **same workspace** and **same rules**.

---

## Verify Setup

```powershell
# Check git
git --version

# Check Node
node --version

# Check OpenCode
opencode --version

# Check workspace
ls ~/Projects

# Test Forgejo connection
git ls-remote http://100.104.79.55:3000/jamie/jsf-ops.git
```

---

## Post-Setup

1. **Add SSH key to VPS** (see `agent-hub/_hub/SSH-KEYS.md`)
2. **Configure git credentials** for Forgejo push access
3. **Test OpenCode** can reach VPS gateway
4. **Sync projects** from Forgejo

## Notes

- **Work laptop:** May need VPN or Tailscale for VPS access
- **Free models only** through the VPS gateway
- **Claude** uses Anthropic subscription (exception to gateway rule)
- **Large files** go to Google Drive, not git

---

## Troubleshooting

| Issue | Solution |
|-------|----------|
| Git not found | Restart PowerShell after install |
| OpenCode not found | `npm install -g opencode` |
| Can't reach VPS | Check Tailscale is running |
| Forgejo auth fails | Need PAT or SSH key |

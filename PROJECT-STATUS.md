# PROJECT STATUS — All Projects

**Last Updated:** 2026-12-09  
**Sync:** Forgejo `100.104.79.55:3000` | GitHub `kampakilla007/agent-hub`

## How This Works

Every project lives in **Forgejo** (VPS) and has a **STATUS.md** file. When you switch machines or AI agents:

1. **Read this file** to see all projects
2. **Open the project's STATUS.md** for details
3. **Update STATUS.md** when you finish working

## Projects

| Project | Forgejo | Size | Description | Status |
|---------|---------|------|-------------|--------|
| **jsf-ops** | [jamie/jsf-ops](http://100.104.79.55:3000/jamie/jsf-ops) | 5M | JSF OPS Dashboard (CORTX) | ✅ Active |
| **ip-block-portal** | [jamie/ip-block-portal](http://100.104.79.55:3000/jamie/ip-block-portal) | 48K | IP block request system | 🟡 In Progress |
| **vulnscanner** | [jamie/vulnscanner](http://100.104.79.55:3000/jamie/vulnscanner) | 76K | Vulnerability scanner | 🟡 In Progress |
| **pdf2podcast** | [jamie/pdf2podcast](http://100.104.79.55:3000/jamie/pdf2podcast) | 900K | PDF to podcast converter | ✅ Built |
| **bench** | [jamie/bench](http://100.104.79.55:3000/jamie/bench) | 288K | Model benchmarking | ✅ Built |
| **encore-study-guide** | [jamie/encore-study-guide](http://100.104.79.55:3000/jamie/encore-study-guide) | 78M | CCNP ENCOR study notes | 📚 Study |
| **agent-hub-setup** | [jamie/agent-hub-setup](http://100.104.79.55:3000/jamie/agent-hub-setup) | 20K | Machine setup scripts | ✅ Done |
| **hardcase_work** | [jamie/hardcase_work](http://100.104.79.55:3000/jamie/hardcase_work) | 23M | 3D printing (HardCase) | 🟡 In Progress |
| **pdf-audiobook** | [jamie/pdf-audiobook](http://100.104.79.55:3000/jamie/pdf-audiobook) | 291M | PDF to audiobook tool | ✅ Built |
| **pdf-ocr** | [jamie/pdf-ocr](http://100.104.79.55:3000/jamie/pdf-ocr) | 221M | PDF OCR tool | ✅ Built |
| **aima_audiobook** | [jamie/aima_audiobook](http://100.104.79.55:3000/jamie/aima_audiobook) | 17M | AIMA book audiobook | 📚 Data |
| **drone-mapper** | [jamie/drone-mapper](http://100.104.79.55:3000/jamie/drone-mapper) | 88K | Autel drone mapping web app | 🟡 In Progress |
| **drone-stitching** | [jamie/drone-stitching](http://100.104.79.55:3000/jamie/drone-stitching) | 24K | Drone image stitching tool | 🟡 In Progress |
| **trapper** | — (no remote yet) | 8K | Voice assistant "Hey Trapper": STT + voice-ID + TTS on cbitlab, Hermes brain on VPS | 🟡 Phase 0 done |

## Quick Start (New Machine / New Agent)

```bash
# Clone agent-hub (has all instructions)
git clone https://github.com/kampakilla007/agent-hub.git ~/agent-hub

# Run setup (creates ~/Projects and clones everything)
cd ~/agent-hub/workspace
./setup-mac.sh --apply     # or setup-windows.ps1 -Apply
```

## Where To Find Things

| What | Where |
|------|-------|
| **All projects** | `~/Projects/` |
| **This file** | `~/agent-hub/PROJECT-STATUS.md` |
| **Per-project status** | `~/Projects/<name>/STATUS.md` |
| **Agent rules** | `~/agent-hub/AGENTS.md` |
| **Claude rules** | `~/agent-hub/workspace/CLAUDE.md` |
| **SSH keys** | `~/agent-hub/_hub/SSH-KEYS.md` |
| **Model catalog** | `~/agent-hub/AVAILABLE-LLMS.md` |

## Agent Handoff Protocol

When finishing work:

1. **Update STATUS.md** in the project
2. **Add note** to `NOTES.md`: `YYYY-MM-DD <agent>@<machine>: what changed`
3. **Commit & push** to Forgejo
4. **For handoff:** write to `agent-hub/_hub/inbox/<machine>-<date>.md`

## Current Priorities

1. 🔴 **Training module** for jsf-ops (dashboard)
2. 🔴 **Job interview prep** module (dashboard)
3. 🟡 **IP Block Portal** — SharePoint + FMC integration
4. 🟢 **Study** — ENCOR/ENARSI via encore-study-guide

---

**For Claude:** Read this file first, then open the project's STATUS.md. Update both when done.
**For OpenCode:** Same — this is the single source of truth for all projects.

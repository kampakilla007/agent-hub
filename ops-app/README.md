# ops-app — source of the JSF OPS dashboard

This is the **complete, merged source** of what runs at `https://ops.jsfvps.com`
(`jsf-ops` container on `vmi3533121`). It is kept here because the app used to exist only on the
VPS, and that is how one agent's deployment silently overwrote another's — see the note at the
bottom.

## Deploy

```bash
# from the VPS, with this tree copied to /opt/ops/app
cd /opt/ops && docker compose up -d --build && docker compose logs --tail=20
curl -s http://127.0.0.1:8088/healthz      # -> ok
```

`/opt/ops/.env` holds the `ops` gateway key (mode `600`) and is **not** in this tree.

## What is in here

| Path | What |
|---|---|
| `server.js` | single-file Node server, no npm deps. Interview + whiteboard + host stats + feeds + Drive sync |
| `study.js` | Study Mode routes (ENCOR/ENARSI) and JSON progress |
| `bank/interview.json` | PRACTICE question bank — 50 questions, 5 domains |
| `seed/books.json` | Study Mode chapter map, seeded once into `/opt/ops/data/study/books.json` |
| `public/` | the dashboard SPA (`app.js`, `app.css`, `index.html`) |
| `public/study/` | Study Mode UI (separate page at `/study/`) |
| `host-status.sh` | per-host facts collector, run by cron |
| `ai-agent/` | AI model controller: the VPS agent that owns the AI host's SSH key, the stdlib-only helper it runs there, and the installer — see `ai-agent/README.md` |

## Sections of the dashboard

| Nav | Section | Notes |
|---|---|---|
| PRACTICE | **PRACTICE** | interview prep: flashcards, quiz, mock interview with AI grading via the gateway |
| PRACTICE | **STUDY** | ENCOR/ENARSI chapter study — links out to `/study/` |
| PRACTICE | **BOARD** | whiteboard for drawing topologies |
| STATUS | OPS, SERVERS, AI, SQUADS, ARSENAL, INSIGHT | fleet and gateway health; **AI** starts/stops/benchmarks the local models on the AI host |
| TOOLS | COMMS, PROJECTS, DRIVE, INTEL, WATCH | chat, project cards, Drive sync, feeds |
| MY WORK | DUTY, TRAINING, DRILLS, MISSIONS | tasks and drills |

## Writable data (`/opt/ops/data`)

`host-status.json`, `hosts/<name>.json`, `interview.json`, `boards/<name>.json`,
`study/books.json`, `study/progress.json`, `tasks.json`, `drills-log.json`,
`ai/state.json`, `ai/requests/`, `ai/results/`, `ai/audit.log`.

## ⚠ Merge discipline — read this before deploying

On **2026-12-04** one agent deployed PRACTICE/BOARD by copying `server.js` and `public/app.js`
from its own working copy straight onto the VPS, which removed another agent's Study Mode and
Drive integration. It was recovered from `/opt/ops/app.bak-study-20261204-2143/` (a backup that
agent had the foresight to leave) and merged.

So:

1. **Never copy `server.js` or `public/app.js` onto the VPS from a working copy that is not this
   tree.** This tree is the base — diff against it first.
2. **Before deploying, take a backup of `/opt/ops/app` on the VPS**, exactly as
   `app.bak-study-20261204-2143/` did. It costs nothing and it saved the work.
3. **After changing anything here, copy the whole tree to `/opt/ops/app`, not single files** —
   a single-file copy is how the other change was missed.
4. If a section is missing from the nav, check `git log` on this folder before assuming it was
   never built.

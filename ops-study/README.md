# OPS Study Mode (ENCOR / ENARSI)

Chapter-by-chapter study system added to the JSF OPS dashboard on **2026-12-04**.

- Live: <https://ops.jsfvps.com/study/> (Cloudflare) and <http://100.104.79.55:8088/study/> (Tailscale)
- Project card: OPS → **PROJECTS** → *OPS · Study Mode — IN PROGRESS UPGRADING*
- Status: deployed, content still being enriched (starter flashcards / key terms / CLI blocks)

## What it does

Per book (ENCOR 350-401, ENARSI 300-410) and per chapter:

| Tab | Content |
|---|---|
| Overview | Chapter sections with PDF page numbers, skill tags, notes, progress bar |
| Flash cards | Flip / Again / Good / Next, per-card grades saved |
| Key terms | Term + definition (starter set, expanding) |
| CLI / Configs | Copyable command blocks per platform |
| Labs (CML) | Lab objective, steps, validation, status, link to CML `https://10.10.40.10/` |
| Resources | Links only — books, Drive, YouTube/vendor docs. No large files on the VPS |
| Daily task | Day 1/2/3 checklists, +30 min, reset counter, “Keep going for the day” |

Progress is stored on the VPS in `/opt/ops/data/study/progress.json`, so it survives image
rebuilds and is reachable from any device.

## Files on the VPS

```
/opt/ops/app/
├── server.js              # + require('./study') and a /study route before static
├── study.js               # Study routes + JSON persistence (no npm deps)
├── seed/books.json        # first-run seed copied to /data/study/books.json
├── public/study/
│   ├── index.html
│   ├── app.css
│   └── app.js
└── public/app.js          # + PROJECTS and STUDY nav entries
```

Data (writable bind mount):

```
/opt/ops/data/study/books.json      # chapter map (~320 KB, seeded once)
/opt/ops/data/study/progress.json   # tasks, notes, lab status, card grades, daily counters
```

## Routes

| Route | Method | Purpose |
|---|---|---|
| `/study/` | GET | Study UI |
| `/study/app.css`, `/study/app.js` | GET | Assets (whitelisted) |
| `/api/study/books` | GET | Book/chapter map |
| `/api/study/progress` | GET | Full progress document |
| `/api/study/progress/task` | POST | `{chapterId, taskKey, done}` |
| `/api/study/progress/card` | POST | `{chapterId, cardIndex, grade}` |
| `/api/study/progress/note` | POST | `{chapterId, notes}` (max 20 KB) |
| `/api/study/progress/lab` | POST | `{chapterId, status}` — `not_started` / `in_progress` / `done` |
| `/api/study/progress/daily` | POST | `{action}` — `continue` / `add30` / `resetToday` |

Bodies are capped at 512 KB; writes are atomic (`*.tmp` + rename). No shell execution, no
outbound network calls, no file uploads.

## Integration patch (server.js)

```js
const handleStudy = require('./study');          // top of file

// inside handle(), before the static block:
if (p === '/study' || p.startsWith('/study/') || p.startsWith('/api/study/')) {
  await handleStudy(req, res, url, { send, body, DATA });
  return;
}
```

`Dockerfile.example` shows the two added `COPY` lines (`study.js`, `seed`).

## Generating the chapter map (local, not on the VPS)

`seed/books.json` is generated from the local PDFs with `pypdf` (outline → chapters →
sections + page numbers), then enriched with skill tags and starter study scaffolding.
It is intentionally **not** committed to this public repo (it contains book outlines).
Regenerate on a machine that has the PDFs:

```powershell
python - <<'PY'
from pypdf import PdfReader
r = PdfReader(r"C:\Users\<you>\Downloads\ciscoencore.pdf")
# walk r.outline, capture "Chapter N Title" entries + r.get_destination_page_number()
PY
```

Copy the result to `/opt/ops/app/seed/books.json`, then either delete
`/opt/ops/data/study/books.json` and restart (re-seeds), or upload it directly.

## CML labs

Labs link to the user's CML controller at `https://10.10.40.10/`. That address is **not**
reachable from the VPS (verified: HTTP/HTTPS timeout), so OPS stores the guide and link only —
it never proxies or drives CML. Lab status is tracked manually in OPS.

## Security / storage rules

- No secrets in the image. Only `/opt/ops/.env` holds keys.
- Container stays `read_only`, `cap_drop: ALL`, binds `127.0.0.1` + Tailscale only.
- Large media (videos, PDFs) stays at its source: Google Drive / YouTube / local. The VPS
  stores metadata only, so it cannot fill up.
- Study pages are served under the existing Cloudflare Access + CSP (`script-src 'self'`).

## Rollback

```bash
ssh root@100.104.79.55
cd /opt/ops
cp -a app.bak-study-<timestamp> app   # pre-deploy backup
docker compose up -d --build ops
```

Removing the two `server.js` lines alone reverts behaviour without touching data.

## Verified after deploy (2026-12-04)

- `healthz` 200, container healthy
- `/study/`, `/study/app.js`, `/study/app.css` → 200
- `/api/study/books` → 200 (~320 KB seed written to `/opt/ops/data/study/books.json`)
- progress write + reload persists; daily counter works
- nav shows PROJECTS and STUDY; projects card reads IN PROGRESS UPGRADING
- no new console errors (only the pre-existing Cloudflare beacon CSP notice)

'use strict';
// JSF OPS — Study Mode
// Chapter study guides (ENCOR / ENARSI), flash cards, key terms, CLI, labs (CML links),
// daily tasks, and progress. Metadata only: large media stays at its source.
const fs = require('fs');
const fsp = fs.promises;
const path = require('path');

const PUB = path.join(__dirname, 'public', 'study');
const SEED = path.join(__dirname, 'seed', 'books.json');
const MAX_BODY = 512 * 1024;

const ASSETS = {
  'index.html': 'text/html; charset=utf-8',
  'app.css': 'text/css; charset=utf-8',
  'app.js': 'text/javascript; charset=utf-8',
};

function ymd() {
  return new Date().toISOString().slice(0, 10);
}

function readJSONSync(file, fallback) {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch {
    return fallback;
  }
}

async function readJSON(file, fallback) {
  try {
    return JSON.parse(await fsp.readFile(file, 'utf8'));
  } catch {
    return fallback;
  }
}

async function writeJSONAtomic(file, obj) {
  const tmp = file + '.tmp';
  await fsp.writeFile(tmp, JSON.stringify(obj, null, 2));
  await fsp.rename(tmp, file);
}

function emptyProgress() {
  return { version: 1, started: ymd(), lastDay: ymd(), daily: {}, chapters: {}, cards: {} };
}

async function readBody(req) {
  let s = '';
  for await (const c of req) {
    s += c;
    if (s.length > MAX_BODY) throw new Error('too large');
  }
  return s ? JSON.parse(s) : {};
}

function chapterProgress(p, chapterId) {
  const id = String(chapterId || '').slice(0, 80);
  const c = p.chapters[id] || { doneTasks: [], labStatus: 'not_started', notes: '', lastStudied: null };
  p.chapters[id] = c;
  return c;
}

module.exports = async function handleStudy(req, res, url, helpers) {
  const { send, DATA } = helpers;
  const p = url.pathname;
  if (p !== '/study' && !p.startsWith('/study/') && !p.startsWith('/api/study/')) return false;

  const dir = path.join(DATA, 'study');
  const booksFile = path.join(dir, 'books.json');
  const progressFile = path.join(dir, 'progress.json');
  await fsp.mkdir(dir, { recursive: true }).catch(() => {});

  // ---- static ----
  if (req.method === 'GET' && (p === '/study' || p === '/study/' || p === '/study/index.html')) {
    const buf = await fsp.readFile(path.join(PUB, 'index.html'));
    return send(res, 200, buf, ASSETS['index.html']);
  }
  if (req.method === 'GET' && p.startsWith('/study/')) {
    const name = p.slice('/study/'.length);
    if (ASSETS[name]) {
      try {
        const buf = await fsp.readFile(path.join(PUB, name));
        return send(res, 200, buf, ASSETS[name]);
      } catch {
        return send(res, 404, 'not found', 'text/plain');
      }
    }
    if (name.startsWith('api/')) return send(res, 404, { error: 'not found' });
    return send(res, 404, 'not found', 'text/plain');
  }

  // ---- books ----
  if (req.method === 'GET' && p === '/api/study/books') {
    let books = await readJSON(booksFile, null);
    if (!books) {
      books = await readJSON(SEED, { books: [] });
      await writeJSONAtomic(booksFile, books).catch(() => {});
    }
    return send(res, 200, books);
  }

  // ---- progress ----
  if (req.method === 'GET' && p === '/api/study/progress') {
    return send(res, 200, await readJSON(progressFile, emptyProgress()));
  }

  if (req.method === 'POST' && p === '/api/study/progress/task') {
    const b = await readBody(req);
    const prog = await readJSON(progressFile, emptyProgress());
    const c = chapterProgress(prog, b.chapterId);
    const key = String(b.taskKey || '').slice(0, 40);
    const set = new Set(c.doneTasks || []);
    if (b.done) set.add(key); else set.delete(key);
    c.doneTasks = [...set];
    c.lastStudied = new Date().toISOString();
    prog.lastDay = ymd();
    await writeJSONAtomic(progressFile, prog);
    return send(res, 200, { ok: true, chapter: c });
  }

  if (req.method === 'POST' && p === '/api/study/progress/card') {
    const b = await readBody(req);
    const prog = await readJSON(progressFile, emptyProgress());
    const idx = Number.isInteger(b.cardIndex) ? b.cardIndex : 0;
    prog.cards[`${String(b.chapterId || '').slice(0, 80)}:${idx}`] = {
      grade: b.grade === 'good' ? 'good' : 'again',
      at: new Date().toISOString(),
    };
    chapterProgress(prog, b.chapterId).lastStudied = new Date().toISOString();
    prog.lastDay = ymd();
    await writeJSONAtomic(progressFile, prog);
    return send(res, 200, { ok: true });
  }

  if (req.method === 'POST' && p === '/api/study/progress/note') {
    const b = await readBody(req);
    const prog = await readJSON(progressFile, emptyProgress());
    chapterProgress(prog, b.chapterId).notes = String(b.notes || '').slice(0, 20000);
    prog.lastDay = ymd();
    await writeJSONAtomic(progressFile, prog);
    return send(res, 200, { ok: true });
  }

  if (req.method === 'POST' && p === '/api/study/progress/daily') {
    const b = await readBody(req);
    const prog = await readJSON(progressFile, emptyProgress());
    const day = ymd();
    prog.daily[day] = prog.daily[day] || { studiedMinutes: 0, sessions: 0, continued: false };
    if (b.action === 'continue') { prog.daily[day].continued = true; prog.daily[day].sessions += 1; }
    if (b.action === 'add30') { prog.daily[day].studiedMinutes += 30; }
    if (b.action === 'resetToday') { prog.daily[day] = { studiedMinutes: 0, sessions: 0, continued: false }; }
    prog.lastDay = day;
    await writeJSONAtomic(progressFile, prog);
    return send(res, 200, prog.daily[day]);
  }

  // ---- chapter progress reset / lab status (used by UI) ----
  if (req.method === 'POST' && p === '/api/study/progress/lab') {
    const b = await readBody(req);
    const prog = await readJSON(progressFile, emptyProgress());
    const c = chapterProgress(prog, b.chapterId);
    c.labStatus = ['not_started', 'in_progress', 'done'].includes(b.status) ? b.status : 'not_started';
    c.lastStudied = new Date().toISOString();
    prog.lastDay = ymd();
    await writeJSONAtomic(progressFile, prog);
    return send(res, 200, { ok: true, chapter: c });
  }

  return send(res, 404, { error: 'not found' });
};

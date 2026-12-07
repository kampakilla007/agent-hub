'use strict';
/* JSF OPS — Study
   Daily loop: spaced-repetition review → weakest chapter → CML lab → coach debrief.
   Content: /api/learn/index, /ch/<id>, /ref/<id>, /labs. Progress: /api/learn/state. Coach: /api/learn/coach. */
(() => {
  const CML_URL = 'https://10.10.40.10/';
  const h = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const ymd = (d = new Date()) => d.toLocaleDateString('en-CA');
  const addDays = (day, n) => { const [y, m, d] = day.split('-').map(Number); return ymd(new Date(y, m - 1, d + n)); };
  const pct = v => v == null ? '—' : Math.round(v * 100) + '%';
  const RESULT = { nailed: 'Nailed it', struggled: 'Struggled', failed: 'Failed' };
  const KIND = { build: 'Build', breakfix: 'Break/fix', verify: 'Verify' };

  const L = {
    idx: null, labs: { topologies: [], labs: [] }, st: null, cards: new Map(), chapters: new Map(),
    view: 'today', chId: null, chTab: 'guide', labId: null, refId: null, labFilter: 'all', topoOpen: null,
    docs: new Map(), session: null, diag: null, hints: 0, reveal: {},
    chat: [], busy: false, el: null, saveT: null, loading: null, err: '',
  };
  try { L.chat = JSON.parse(localStorage.getItem('ops.coach') || '[]').slice(-30); } catch {}
  try { Object.assign(L, JSON.parse(localStorage.getItem('ops.learn.nav') || '{}')); } catch {}
  if (!['today', 'chapters', 'chapter', 'review', 'diag', 'labs', 'refs'].includes(L.view) || L.view === 'review' || L.view === 'diag') L.view = 'today';

  /* ---------- data ---------- */
  const today = () => ymd();
  const day = () => { const d = today(); return (L.st.days[d] = L.st.days[d] || { reviews: 0, correct: 0, newSeen: 0, labs: 0, coach: 0, opened: [] }); };
  const books = () => (L.idx ? L.idx.books : []);
  const book = id => books().find(b => b.id === id);
  const focusBook = () => book(L.st.settings.focus) || books()[0];
  const live = b => b.chapters.filter(c => !c.mergedInto);
  const ch = id => L.chapters.get(id);
  const labsFor = cid => L.labs.labs.filter(l => (l.chapters || []).includes(cid));
  const lastRun = id => { const r = (L.st.labs[id] || {}).runs || []; return r[r.length - 1] || null; };

  async function load() {
    if (L.loading) return L.loading;
    L.loading = (async () => {
      const [idx, labs, st] = await Promise.all([
        fetch('/api/learn/index').then(r => r.json()),
        fetch('/api/learn/labs').then(r => r.json()).catch(() => ({ topologies: [], labs: [] })),
        fetch('/api/learn/state').then(r => r.json()),
      ]);
      L.idx = idx; L.labs = labs; L.st = st;
      for (const k of ['srs', 'diag', 'chapters', 'labs', 'days']) L.st[k] = L.st[k] || {};
      L.st.settings = Object.assign({ focus: 'encor', newPerDay: 15 }, L.st.settings || {});
      for (const b of idx.books) for (const c of b.chapters) { c.book = b.id; c.bookShort = b.short; L.chapters.set(c.id, c); for (const k of c.cards) L.cards.set(k.id, { ...k, ch: c }); }
    })().catch(e => { L.err = 'Could not load study data: ' + e.message; L.loading = null; });
    return L.loading;
  }
  function save() { clearTimeout(L.saveT); L.saveT = setTimeout(flush, 1200); }
  async function flush() {
    clearTimeout(L.saveT); if (!L.st) return;
    try { await fetch('/api/learn/state', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(L.st) }); } catch {}
  }
  function nav(patch) { Object.assign(L, patch); try { localStorage.setItem('ops.learn.nav', JSON.stringify({ view: L.view, chId: L.chId, chTab: L.chTab, labId: L.labId, refId: L.refId, labFilter: L.labFilter })); } catch {} paint(); paintCoachCtx(); }
  async function doc(kind, id) {
    const k = kind + '/' + id;
    if (!L.docs.has(k)) L.docs.set(k, fetch(`/api/learn/${kind}/${encodeURIComponent(id)}`).then(r => r.ok ? r.json() : null).catch(() => null));
    return L.docs.get(k);
  }

  /* ---------- mastery + planning ---------- */
  function mastery(c) {
    if (!c || !c.cards.length) return null;
    let sum = 0, seen = 0;
    for (const k of c.cards) { const r = L.st.srs[k.id]; if (!r) continue; seen++; sum += Math.min(1, (r.i || 0) / 21) / (1 + 0.5 * (r.l || 0)); }
    const parts = [];   // cards only count once you've seen a fair share of the chapter (≥30%)
    if (seen >= Math.ceil(c.cards.length * 0.3)) parts.push([sum / c.cards.length, 0.6]);
    const d = L.st.diag[c.id]; if (d && typeof d.score === 'number') parts.push([d.score, 0.25]);
    const runs = labsFor(c.id).map(l => lastRun(l.id)).filter(Boolean);
    if (runs.length) parts.push([runs.reduce((a, r) => a + ({ nailed: 1, struggled: 0.5, failed: 0 }[r.result] ?? 0.5), 0) / runs.length, 0.15]);
    if (!parts.length) return null;
    const w = parts.reduce((a, [, x]) => a + x, 0);
    return parts.reduce((a, [v, x]) => a + v * x, 0) / w;
  }
  function why(c) {
    const out = [], d = L.st.diag[c.id];
    const missed = c.cards.filter(k => (L.st.srs[k.id] || {}).l > 0).length;
    if (missed) out.push(`${missed} card${missed > 1 ? 's' : ''} missed`);
    if (d) out.push(`diagnostic ${pct(d.score)}`);
    const bad = labsFor(c.id).map(l => lastRun(l.id)).filter(r => r && r.result !== 'nailed').length;
    if (bad) out.push(`${bad} lab${bad > 1 ? 's' : ''} not clean`);
    const seen = c.cards.filter(k => L.st.srs[k.id]).length;
    if (seen && !d) out.push(`${seen}/${c.cards.length} cards seen`);
    return out.join(' · ') || 'not assessed';
  }
  // tested chapters weakest-first, then untested chapters in book order
  const ranked = b => live(b).map(c => ({ c, m: mastery(c) })).sort((x, y) => (x.m == null) - (y.m == null) || (x.m ?? 0) - (y.m ?? 0) || x.c.num - y.c.num);
  function weakest(b) {
    const r = live(b).map(c => ({ c, m: mastery(c) })).filter(x => x.m != null && x.c.cards.length > 0).sort((x, y) => x.m - y.m);
    if (r.length) return r[0].c;
    return live(b).find(c => c.cards.length) || null;
  }
  function dueCards(bookId) {
    const t = today(), out = [];
    for (const b of books()) {
      if (bookId && b.id !== bookId) continue;
      for (const c of live(b)) for (const k of c.cards) { const r = L.st.srs[k.id]; if (r && r.d && r.d <= t) out.push(k.id); }
    }
    return out;
  }
  function newCards(n) {
    if (n <= 0) return [];
    const out = [];
    const order = ranked(focusBook());
    for (const { c } of order) { for (const k of c.cards) { if (!L.st.srs[k.id]) out.push(k.id); if (out.length >= n) return out; } }
    return out;
  }
  const newLeft = () => Math.max(0, L.st.settings.newPerDay - (day().newSeen || 0));
  function labOfDay() {
    const b = focusBook(); if (!b || !L.labs.labs.length) return null;
    for (const { c } of ranked(b).filter(x => x.c.cards.length)) {
      const ls = labsFor(c.id); if (!ls.length) continue;
      const order = ls.slice().sort((a, z) => { const ra = lastRun(a.id), rz = lastRun(z.id); const s = r => !r ? 0 : r.result === 'failed' ? 1 : r.result === 'struggled' ? 2 : 3; return s(ra) - s(rz); });
      if (lastRun(order[0].id) && lastRun(order[0].id).result === 'nailed') continue;
      return order[0];
    }
    return L.labs.labs.find(l => l.book === b.id) || L.labs.labs[0];
  }
  function streak() {
    let n = 0, d = today();
    const active = x => { const v = L.st.days[x]; return v && (v.reviews > 0 || v.labs > 0); };
    if (!active(d)) d = addDays(d, -1);
    while (active(d)) { n++; d = addDays(d, -1); }
    return n;
  }

  /* ---------- spaced repetition ---------- */
  function grade(id, g) {
    const r = L.st.srs[id] ? { ...L.st.srs[id] } : { e: 2.5, i: 0, r: 0, l: 0 };
    const isNew = !L.st.srs[id];
    if (g === 'again') { r.l = (r.l || 0) + 1; r.r = 0; r.i = 0; r.e = Math.max(1.3, r.e - 0.2); }
    else if (g === 'hard') { r.i = r.r ? Math.max(1, Math.round(r.i * 1.2)) : 1; r.e = Math.max(1.3, r.e - 0.15); r.r++; }
    else if (g === 'good') { r.i = r.r === 0 ? 1 : r.r === 1 ? 3 : Math.max(r.i + 1, Math.round(r.i * r.e)); r.r++; }
    else { r.i = r.r === 0 ? 4 : Math.max(r.i + 2, Math.round(r.i * r.e * 1.3)); r.e += 0.15; r.r++; }
    r.d = addDays(today(), r.i); r.t = new Date().toISOString();
    L.st.srs[id] = r;
    const d = day(); d.reviews++; if (g !== 'again') d.correct++; if (isNew) d.newSeen++;
    save();
  }
  function startReview(mode, arg) {
    let ids = [];
    if (mode === 'due') { const fb = focusBook().id; ids = [...dueCards(fb), ...dueCards().filter(id => !id.startsWith(fb + '-')), ...newCards(newLeft())]; }
    else if (mode === 'chapter') { const c = ch(arg); const t = today(); ids = c.cards.map(k => k.id).sort((a, b) => { const ra = L.st.srs[a], rb = L.st.srs[b]; return (ra && ra.d <= t ? 0 : ra ? 2 : 1) - (rb && rb.d <= t ? 0 : rb ? 2 : 1); }).slice(0, 40); }
    else if (mode === 'weak') ids = Object.entries(L.st.srs).filter(([id, r]) => r.l > 0 && L.cards.has(id)).sort((a, b) => b[1].l - a[1].l).slice(0, 30).map(([id]) => id);
    ids = [...new Set(ids)];
    L.session = { mode, arg, queue: ids, total: ids.length, done: 0, again: 0, flipped: false, missed: [] };
    nav({ view: 'review' });
  }
  function answer(g) {
    const s = L.session; if (!s || !s.queue.length) return;
    const id = s.queue.shift();
    grade(id, g); s.done++; s.flipped = false;
    if (g === 'again') { s.again++; s.missed.push(id); s.queue.splice(Math.min(s.queue.length, 3 + Math.floor(Math.random() * 3)), 0, id); }
    paint();
  }

  /* ---------- diagnostic ---------- */
  function seeded(seed) { let x = 0; for (const ch2 of seed) x = (x * 31 + ch2.charCodeAt(0)) >>> 0; return () => { x ^= x << 13; x >>>= 0; x ^= x >> 17; x ^= x << 5; x >>>= 0; return x / 4294967296; }; }
  function startDiag(bookId) {
    const b = book(bookId);
    const queue = live(b).filter(c => c.cards.length && !L.st.diag[c.id]).map(c => {
      const rnd = seeded(c.id), pool = c.cards.slice();
      for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [pool[i], pool[j]] = [pool[j], pool[i]]; }
      return { chId: c.id, cards: pool.slice(0, 4).map(k => k.id) };
    });
    L.diag = { book: bookId, queue, ci: 0, ki: 0, flipped: false, tally: { knew: 0, shaky: 0, no: 0 } };
    nav({ view: 'diag' });
  }
  function diagAnswer(v) {
    const D = L.diag, item = D.queue[D.ci]; if (!item) return;
    const id = item.cards[D.ki], t = today();
    if (!L.st.srs[id] || (L.st.srs[id].r || 0) === 0) {
      L.st.srs[id] = v === 'knew' ? { e: 2.6, i: 7, r: 2, l: 0, d: addDays(t, 7), t: new Date().toISOString() }
        : v === 'shaky' ? { e: 2.4, i: 1, r: 1, l: 0, d: addDays(t, 1), t: new Date().toISOString() }
          : { e: 2.3, i: 0, r: 0, l: 1, d: t, t: new Date().toISOString() };
    }
    D.tally[v]++; item.res = item.res || []; item.res.push(v);
    D.ki++; D.flipped = false;
    if (D.ki >= item.cards.length) finishDiagChapter();
    save(); paint();
  }
  function finishDiagChapter(skip) {
    const D = L.diag, item = D.queue[D.ci]; if (!item) return;
    if (!skip) { const r = item.res || []; L.st.diag[item.chId] = { score: r.reduce((a, v) => a + (v === 'knew' ? 1 : v === 'shaky' ? 0.5 : 0), 0) / Math.max(1, r.length), at: new Date().toISOString() }; }
    else L.st.diag[item.chId] = { skipped: true, at: new Date().toISOString() };
    D.ci++; D.ki = 0; D.flipped = false; save();
  }

  /* ---------- rendering helpers ---------- */
  const bar = (v, cls = '') => `<div class="bar ${cls}"><i style="width:${v == null ? 0 : Math.round(v * 100)}%"></i></div>`;
  const mcls = v => v == null ? 'none' : v < 0.4 ? 'lo' : v < 0.7 ? 'mid' : 'hi';
  const tabBtn = (k, label, cur, attr = 'data-lv') => `<button class="btn ghost" ${attr}="${k}" ${cur === k ? 'aria-pressed="true"' : ''}>${label}</button>`;
  function chLabel(c) { return `${c.bookShort} ch ${c.num}`; }
  function fmt(t) {   // tiny, safe markdown for coach replies
    const blocks = String(t || '').split(/```/);
    return blocks.map((b, i) => {
      if (i % 2) return `<pre><code>${h(b.replace(/^[a-z]*\n/i, ''))}</code></pre>`;
      return h(b).replace(/\*\*([^*\n]+)\*\*/g, '<b>$1</b>').replace(/`([^`\n]+)`/g, '<code>$1</code>')
        .replace(/^#{1,4}\s*(.+)$/gm, '<b>$1</b>').replace(/^\s*[-*]\s+(.+)$/gm, '<span class="li">$1</span>').replace(/\n/g, '<br>');
    }).join('');
  }

  /* ---------- views ---------- */
  function vToday() {
    const b = focusBook(), d = day();
    const due = dueCards().length, nw = Math.min(newLeft(), newCards(newLeft()).length);
    const assessed = live(b).filter(c => L.st.diag[c.id] || c.cards.some(k => L.st.srs[k.id])).length;
    const mastered = [...L.cards.keys()].filter(id => (L.st.srs[id] || {}).i >= 21).length;
    const focus = weakest(b), lab = labOfDay();
    const noDiag = !live(b).some(c => L.st.diag[c.id]);
    const step = (n, done, title, sub, btn) => `<li class="step${done ? ' done' : ''}"><span class="num">${done ? '✓' : n}</span><div class="grow"><div class="st">${title}</div><div class="ss">${sub}</div></div>${btn}</li>`;
    const weak = ranked(b).filter(x => x.c.cards.length).slice(0, 6);
    return `
      ${noDiag ? `<section class="panel hero"><div><div class="ph-t">Start with a diagnostic</div><p>About 4 cards per chapter, ~${Math.round(live(b).length * 0.8)} minutes for ${h(b.short)}. Be honest. It decides what the planner puts in front of you every day. You can stop and resume any time.</p></div><button class="btn" data-act="diag" data-book="${b.id}">Start ${h(b.short)} diagnostic</button></section>` : ''}
      <div class="stats">
        <div class="stat"><div class="k">Due today</div><div class="v ${due ? 'warn' : ''}">${due}</div></div>
        <div class="stat"><div class="k">Streak</div><div class="v">${streak()}<span class="u">d</span></div></div>
        <div class="stat"><div class="k">Cards mastered</div><div class="v">${mastered}<span class="u">/ ${L.cards.size}</span></div></div>
        <div class="stat"><div class="k">${h(b.short)} assessed</div><div class="v">${assessed}<span class="u">/ ${live(b).length}</span></div></div>
      </div>
      <div class="grid">
        <section class="panel"><header class="ph"><h2>Today's plan</h2><span class="meta">${h(b.short)} FOCUS</span></header>
          <ol class="steps">
            ${step(1, d.reviews > 0 && due === 0, 'Flashcard review', `${due} due + ${nw} new · about ${Math.max(5, Math.round((due + nw) * 0.4))} min`, `<button class="btn ${due + nw ? '' : 'ghost'}" data-act="review">${due + nw ? 'Start' : 'Extra'}</button>`)}
            ${focus ? step(2, (d.opened || []).includes(focus.id), `Study ${h(chLabel(focus))}: ${h(focus.title)}`, `Mastery ${pct(mastery(focus))} · ${h(why(focus))}`, `<button class="btn ghost" data-ch="${focus.id}">Open</button>`) : ''}
            ${lab ? step(3, d.labs > 0, `CML lab: ${h(lab.title)}`, `${KIND[lab.kind] || h(lab.kind)} · ${h(lab.level || '')} · ~${lab.minutes || 30} min`, `<button class="btn ghost" data-lab="${h(lab.id)}">Open lab</button>`) : step(3, false, 'CML lab', 'Lab scenarios are not loaded yet.', '')}
            ${step(4, d.coach > 0, 'Debrief with the coach', 'What tripped you up today; get tomorrow\'s focus', '<button class="btn ghost" data-act="debrief">Debrief</button>')}
          </ol>
        </section>
        <section class="panel"><header class="ph"><h2>Weak areas</h2><span class="meta">${h(b.short)}</span></header>
          <ul class="list weak">${weak.map(({ c, m }) => `<li><button class="link grow" data-ch="${c.id}"><span class="t">${h(chLabel(c))} · ${h(c.title)}</span><span class="w">${h(why(c))}</span></button>${bar(m, mcls(m))}<span class="mono small">${pct(m)}</span></li>`).join('')}</ul>
          <div class="pbar-row"><button class="btn ghost" data-act="weak">Drill missed cards</button></div>
        </section>
      </div>
      ${books().map(bk => `<section class="panel"><header class="ph"><h2>${h(bk.short)} map</h2><span class="meta">${h(bk.exam)} · CLICK A CHAPTER</span></header>
        <div class="heat">${live(bk).map(c => { const m = mastery(c); return `<button class="cell ${mcls(m)}" data-ch="${c.id}" title="Ch ${c.num} ${h(c.title)} · ${pct(m)}"><b>${c.num}</b><span>${h(c.title)}</span></button>`; }).join('')}</div></section>`).join('')}`;
  }

  function vChapters() {
    const b = focusBook(), t = today();
    return `<section class="panel"><header class="ph"><h2>${h(b.short)} chapters</h2><span class="meta">${h(b.bookTitle)}</span></header>
      <table class="chs"><thead><tr><th>Ch</th><th>Title</th><th>Mastery</th><th class="num">Cards</th><th class="num">Due</th><th class="num">Labs</th><th class="num">Pages</th></tr></thead><tbody>
      ${b.chapters.map(c => {
        if (c.mergedInto) return `<tr class="merged"><td class="num">${c.num}</td><td colspan="6" class="mute">${h(c.title)} · covered with ch ${ch(c.mergedInto).num}</td></tr>`;
        const m = mastery(c), due = c.cards.filter(k => (L.st.srs[k.id] || {}).d <= t).length;
        return `<tr data-ch="${c.id}" tabindex="0"><td class="num">${c.num}</td><td>${h(c.title)}</td><td class="mcol">${bar(m, mcls(m))}<span class="mono small">${pct(m)}</span></td><td class="num">${c.cards.length}</td><td class="num ${due ? 'warn' : ''}">${due || ''}</td><td class="num">${labsFor(c.id).length || ''}</td><td class="num mute">${c.pages.join('–')}</td></tr>`;
      }).join('')}</tbody></table></section>`;
  }

  function vChapter() {
    let c = ch(L.chId); if (!c) return vChapters();
    if (c.mergedInto) c = ch(c.mergedInto);
    const m = mastery(c), ls = labsFor(c.id);
    const tabs = [['guide', 'Study guide'], ['quick', 'Quick reference'], ['cards', `Flashcards · ${c.cards.length}`], ['labs', `Labs · ${ls.length}`], ['notes', 'My notes']];
    let body = '';
    if (L.chTab === 'guide' || L.chTab === 'quick') body = `<div class="doc" data-doc="${L.chTab}"><p class="empty">Loading…</p></div>`;
    else if (L.chTab === 'cards') body = `<ul class="list cards">${c.cards.map(k => { const r = L.st.srs[k.id]; const s = !r ? ['new', 'New'] : r.l > 0 && r.i < 7 ? ['miss', `Missed ${r.l}×`] : r.i >= 21 ? ['ok', 'Mastered'] : ['learn', 'Learning']; return `<li><details><summary><span class="tag ${s[0]}">${s[1]}</span> ${h(k.q)}</summary><div class="ans">${h(k.a)}</div></details></li>`; }).join('')}</ul>`;
    else if (L.chTab === 'labs') body = ls.length ? labList(ls) : '<p class="empty">No CML lab for this chapter yet. Ask the coach for a break/fix ticket instead.</p>';
    else body = `<textarea class="notes" data-notes="${c.id}" rows="14" placeholder="What you want to remember, what confused you, configs that worked…">${h((L.st.chapters[c.id] || {}).notes || '')}</textarea><p class="small mute">Saved automatically. The coach does not read notes unless you paste them.</p>`;
    return `<section class="panel chhead">
        <div class="crumbs"><button class="link" data-lv="chapters">${h(c.bookShort)} chapters</button> / ch ${c.num}</div>
        <div class="chtop"><div><h2 class="cht">${h(c.title)}</h2>
          <div class="chm mono small"><span>Book p. ${c.pages.join('–')}</span><span>${c.cards.length} cards</span><span>${ls.length} labs</span><span>Mastery ${pct(m)}</span>${L.st.diag[c.id] && L.st.diag[c.id].score != null ? `<span>Diagnostic ${pct(L.st.diag[c.id].score)}</span>` : ''}</div></div>
          <div class="acts"><button class="btn" data-act="drill" data-id="${c.id}">Drill these cards</button><button class="btn ghost" data-coach="quizch">Coach: quiz me on this</button></div></div>
        <div class="seg chtabs">${tabs.map(([k, l]) => tabBtn(k, l, L.chTab, 'data-chtab')).join('')}</div>
      </section>
      <section class="panel">${body}</section>`;
  }

  function vReview() {
    const s = L.session;
    if (!s) return '<p class="empty">No session.</p>';
    if (!s.queue.length) {
      const acc = s.done ? Math.round((s.done - s.again) / s.done * 100) : 0;
      return `<section class="panel done-card"><div class="big">Session complete</div><p>${s.done} answers · ${acc}% first-time recall · ${s.missed.length} card${s.missed.length === 1 ? '' : 's'} to watch</p>
        ${s.missed.length ? `<ul class="list">${[...new Set(s.missed)].slice(0, 8).map(id => { const k = L.cards.get(id); return k ? `<li><span class="chip">${h(chLabel(k.ch))}</span><span class="grow">${h(k.q)}</span></li>` : ''; }).join('')}</ul>` : ''}
        <div class="pbar-row"><button class="btn" data-lv="today">Back to today</button><button class="btn ghost" data-coach="misses">Coach: go over my misses</button></div></section>`;
    }
    const k = L.cards.get(s.queue[0]); const r = L.st.srs[k.id];
    const pctDone = s.total ? Math.round(s.done / (s.done + s.queue.length) * 100) : 0;
    return `<div class="rv-top"><span class="mono small mute">${s.mode === 'due' ? 'Daily review' : s.mode === 'weak' ? 'Missed cards' : 'Chapter drill'} · ${s.queue.length} left</span>${bar(pctDone / 100)}<button class="btn ghost" data-lv="today">End</button></div>
      <section class="panel flash ${s.flipped ? 'flipped' : ''}">
        <div class="fmeta"><span class="chip">${h(chLabel(k.ch))} · ${h(k.ch.title)}</span>${!r ? '<span class="tag new">New</span>' : r.l ? `<span class="tag miss">Missed ${r.l}×</span>` : ''}</div>
        <div class="fq">${h(k.q)}</div>
        ${s.flipped ? `<div class="fa">${h(k.a)}</div>
          <div class="grades"><button class="btn g-again" data-grade="again">Again <kbd>1</kbd></button><button class="btn g-hard" data-grade="hard">Hard <kbd>2</kbd></button><button class="btn g-good" data-grade="good">Good <kbd>3</kbd></button><button class="btn g-easy" data-grade="easy">Easy <kbd>4</kbd></button></div>
          <div class="fhelp"><button class="link" data-coach="card">Not clear? Ask the coach about this card</button></div>`
        : `<div class="grades"><button class="btn" data-flip>Show answer <kbd>Space</kbd></button></div><p class="small mute center">Answer it out loud first: the why, not just the what.</p>`}
      </section>`;
  }

  function vDiag() {
    const D = L.diag; if (!D) return '<p class="empty">No diagnostic running.</p>';
    const total = D.queue.length;
    if (D.ci >= total) {
      const b = book(D.book), r = ranked(b).filter(x => x.m != null).slice(0, 5);
      return `<section class="panel done-card"><div class="big">${h(b.short)} diagnostic done</div><p>Knew ${D.tally.knew} · shaky ${D.tally.shaky} · no idea ${D.tally.no}. Shaky and missed cards are already in your review queue.</p>
        <h3 class="sec-label">Start here</h3><ul class="list">${r.map(({ c, m }) => `<li><button class="link grow" data-ch="${c.id}">${h(chLabel(c))} · ${h(c.title)}</button>${bar(m, mcls(m))}<span class="mono small">${pct(m)}</span></li>`).join('')}</ul>
        <div class="pbar-row"><button class="btn" data-lv="today">See today's plan</button>${books().filter(x => x.id !== D.book).map(x => `<button class="btn ghost" data-act="diag" data-book="${x.id}">Run ${h(x.short)} diagnostic</button>`).join('')}</div></section>`;
    }
    const item = D.queue[D.ci], c = ch(item.chId), k = L.cards.get(item.cards[D.ki]);
    return `<div class="rv-top"><span class="mono small mute">${h(book(D.book).short)} diagnostic · chapter ${D.ci + 1} of ${total} · card ${D.ki + 1} of ${item.cards.length}</span>${bar(D.ci / total)}<button class="btn ghost" data-lv="today">Pause</button></div>
      <section class="panel flash ${D.flipped ? 'flipped' : ''}">
        <div class="fmeta"><span class="chip">${h(chLabel(c))} · ${h(c.title)}</span><button class="link small" data-act="diagskip">Skip this chapter</button></div>
        <div class="fq">${h(k.q)}</div>
        ${D.flipped ? `<div class="fa">${h(k.a)}</div><div class="grades"><button class="btn g-again" data-diag="no">No idea <kbd>1</kbd></button><button class="btn g-hard" data-diag="shaky">Shaky <kbd>2</kbd></button><button class="btn g-good" data-diag="knew">Knew it <kbd>3</kbd></button></div>`
        : `<div class="grades"><button class="btn" data-flip>Show answer <kbd>Space</kbd></button></div><p class="small mute center">Say your answer before you look. "Knew it" means you'd explain it to a junior engineer without notes.</p>`}
      </section>`;
  }

  function labList(ls) {
    return `<ul class="list labs">${ls.map(l => { const r = lastRun(l.id); const c = ch((l.chapters || [])[0]); return `<li><button class="link grow" data-lab="${h(l.id)}"><span class="t">${h(l.title)}</span><span class="w">${c ? h(chLabel(c)) + ' · ' : ''}${h(l.level || '')} · ~${l.minutes || 30} min</span></button><span class="tag k-${h(l.kind)}">${KIND[l.kind] || h(l.kind)}</span>${r ? `<span class="tag r-${r.result}">${RESULT[r.result]}</span>` : '<span class="tag new">Not run</span>'}</li>`; }).join('')}</ul>`;
  }
  function topoBlock(t) {
    const open = L.topoOpen === t.id;
    return `<div class="topo"><button class="link topo-h" data-topo="${h(t.id)}"><b>${h(t.title)}</b><span class="mono small mute">${(t.nodes || []).length} nodes · ${(t.links || []).length} links</span><span class="mute">${open ? '▾' : '▸'}</span></button>
      ${open ? `<p class="small mute">${h(t.description || '')}</p>
        <div class="grid3"><div><div class="sec-label">Nodes</div><ul class="plain">${(t.nodes || []).map(n => `<li><b>${h(n.name)}</b> <span class="mono small mute">${h(n.node_definition)}</span><br><span class="small mute">${h(n.role || '')}</span></li>`).join('')}</ul></div>
        <div><div class="sec-label">Links</div><ul class="plain mono small">${(t.links || []).map(x => `<li>${h(x[0])} ${h(x[1])} ↔ ${h(x[2])} ${h(x[3])}</li>`).join('')}</ul></div>
        <div><div class="sec-label">Addressing</div><ul class="plain mono small">${(t.addressing || []).map(a => `<li>${h(a)}</li>`).join('')}</ul></div></div>` : ''}</div>`;
  }
  function vLabs() {
    if (L.labId) return vLab();
    const fb = L.labFilter;
    let ls = L.labs.labs.filter(l => fb === 'all' || l.book === fb || l.kind === fb);
    return `<section class="panel"><header class="ph"><h2>CML topologies</h2><span class="meta">BUILD ONCE · REUSE DAILY</span></header>
        ${L.labs.topologies.length ? L.labs.topologies.map(topoBlock).join('') : '<p class="empty">No topologies loaded yet.</p>'}
        <div class="pbar-row"><a class="btn ghost" href="${CML_URL}" target="_blank" rel="noopener noreferrer">Open CML ↗</a><span class="small mute">CML is on your local network (10.10.40.10), so open it from a machine at home or on the VPN.</span></div></section>
      <section class="panel"><header class="ph"><h2>Labs</h2><span class="meta">${ls.length} OF ${L.labs.labs.length}</span></header>
        <div class="seg filt">${[['all', 'All'], ['encor', 'ENCOR'], ['enarsi', 'ENARSI'], ['breakfix', 'Break/fix'], ['build', 'Build'], ['verify', 'Verify']].map(([k, l]) => tabBtn(k, l, fb, 'data-lf')).join('')}</div>
        ${ls.length ? labList(ls) : '<p class="empty">No labs match.</p>'}</section>`;
  }
  function vLab() {
    const l = L.labs.labs.find(x => x.id === L.labId); if (!l) { L.labId = null; return vLabs(); }
    const c = ch((l.chapters || [])[0]), t = L.labs.topologies.find(x => x.id === l.topology), bf = l.breakfix;
    const runs = ((L.st.labs[l.id] || {}).runs || []).slice().reverse();
    const rv = L.reveal[l.id] || {};
    return `<section class="panel chhead">
        <div class="crumbs"><button class="link" data-act="labsback">Labs</button>${c ? ` / <button class="link" data-ch="${c.id}">${h(chLabel(c))}</button>` : ''}</div>
        <div class="chtop"><div><h2 class="cht">${h(l.title)}</h2><div class="chm mono small"><span>${KIND[l.kind] || h(l.kind)}</span><span>${h(l.level || '')}</span><span>~${l.minutes || 30} min</span>${t ? `<span>Topology: ${h(t.title)}</span>` : ''}</div></div>
          <div class="acts"><a class="btn" href="${CML_URL}" target="_blank" rel="noopener noreferrer">Open CML ↗</a><button class="btn ghost" data-coach="lab">Coach: help me</button></div></div>
      </section>
      <div class="grid lab-grid">
        <section class="panel"><header class="ph"><h2>Mission</h2></header>
          <p class="obj">${h(l.objective)}</p>
          ${bf ? `<div class="callout trap"><b>Symptom.</b> ${h(bf.symptom)}</div>
            <details class="setup"><summary>Setup: break commands to paste on ${h(bf.device || 'the device')} (paste without reading closely)</summary><pre>${h((bf.break || []).join('\n'))}</pre></details>` : ''}
          <div class="sec-label">Tasks</div><ol class="tasks">${(l.tasks || []).map(x => `<li>${h(x)}</li>`).join('')}</ol>
          ${bf ? `<div class="sec-label">Hints</div><ol class="tasks">${(bf.hints || []).slice(0, rv.hints || 0).map(x => `<li>${h(x)}</li>`).join('')}</ol>
            <div class="pbar-row">${(rv.hints || 0) < (bf.hints || []).length ? `<button class="btn ghost" data-hint="${h(l.id)}">Show hint ${(rv.hints || 0) + 1} of ${(bf.hints || []).length}</button>` : ''}<button class="btn ghost" data-rev="${h(l.id)}" data-what="cause">${rv.cause ? 'Hide' : 'Show'} root cause + fix</button></div>
            ${rv.cause ? `<div class="callout blue"><b>Root cause.</b> ${h(bf.root_cause)}<pre>${h((bf.fix || []).join('\n'))}</pre></div>` : ''}` : ''}
          <details><summary>Verification commands</summary><ul class="list">${(l.verify || []).map(v => `<li><span class="grow"><code>${h(v.cmd)}</code><br><span class="small mute">${h(v.expect)}</span></span></li>`).join('')}</ul></details>
          ${l.solution && l.solution.length ? `<details><summary>Reference solution</summary><pre>${h(l.solution.join('\n'))}</pre></details>` : ''}
          ${(l.exam_traps || []).length ? `<div class="sec-label">Exam traps</div><ul class="plain traps">${l.exam_traps.map(x => `<li>${h(x)}</li>`).join('')}</ul>` : ''}
          ${gradeBlock(l, rv)}
        </section>
        <section class="panel"><header class="ph"><h2>Log this run</h2><span class="meta">FEEDS YOUR PLAN</span></header>
          <div class="seg res">${Object.entries(RESULT).map(([k, v]) => `<button class="btn ghost" data-res="${k}" ${L.reveal._res === k ? 'aria-pressed="true"' : ''}>${v}</button>`).join('')}</div>
          <label class="lbl" style="margin-top:12px">Minutes <input type="text" inputmode="numeric" data-labmin value="${h(L.reveal._min || l.minutes || 30)}" style="width:70px"></label>
          <textarea data-labnote rows="4" placeholder="What broke, what you missed, which command found it…">${h(L.reveal._note || '')}</textarea>
          <div class="pbar-row"><button class="btn" data-act="logrun" data-id="${h(l.id)}">Save run</button></div>
          ${runs.length ? `<div class="sec-label" style="margin-top:14px">History</div><ul class="list">${runs.slice(0, 8).map(r => `<li><span class="tag r-${r.result}">${RESULT[r.result]}</span><span class="grow small">${h(r.note || '')}</span><span class="mono small mute">${h(r.at.slice(0, 10))} · ${r.minutes}m</span></li>`).join('')}</ul>` : ''}
        </section>
      </div>`;
  }
  function gradeBlock(l, rv) {
    const g = rv.grade;
    const btn = `<button class="btn" data-gradelab="${h(l.id)}">${g && g.loading ? 'Reading configs…' : 'Check my config against CML'}</button>`;
    let body = '';
    if (g) {
      if (g.loading) body = '<p class="small mute">Pulling the live device configs from CML and grading your work…</p>';
      else if (g.needStart) body = `<div class="callout trap"><b>Lab isn't running.</b> “${h(g.cmlTitle || 'this topology')}” is ${h((g.state || 'stopped').toLowerCase())}.
        <div class="pbar-row" style="margin-top:8px"><button class="btn" data-startgrade="${h(l.id)}" data-cml="${h(g.cmlLabId || '')}">Start lab &amp; grade</button><button class="btn ghost" data-labstart="${h(g.cmlLabId || '')}">Start only</button></div>
        <span class="small">“Start lab &amp; grade” boots it (~4 min) and grades automatically when it's up.</span></div>`;
      else if (g.booting) body = `<div class="callout blue"><b>Booting on CML…</b>${g.nodes ? ' ' + h(g.nodes) + ' nodes up' : ''}${g.state ? ' · ' + h(g.state) : ''} — grading runs automatically when it finishes (~4 min). Leave this open, or keep configuring in CML.</div>`;
      else if (g.error) body = `<div class="callout trap"><b>Couldn't grade.</b> ${h(g.error)}</div>`;
      else { const cls = /verdict:\s*pass/i.test(g.text) ? 'pass' : /verdict:\s*fail/i.test(g.text) ? 'trap' : 'blue'; body = `<div class="callout ${cls}"><pre class="gradetext">${h(g.text)}</pre>${g.model ? `<div class="mono small mute" style="margin-top:6px">graded by ${h(g.model)} · read-only</div>` : ''}</div>`; }
    }
    // config gap view (learner's live configs + which reference-solution lines are present)
    const cfg = rv.configs; let cfgBody = '';
    if (cfg) {
      if (cfg.loading) cfgBody = '<p class="small mute">Reading the live configs from CML…</p>';
      else if (cfg.needStart) cfgBody = `<div class="callout trap">Lab isn't running — start it (above) first.</div>`;
      else if (cfg.error) cfgBody = `<div class="callout trap">${h(cfg.error)}</div>`;
      else {
        const cov = cfg.coverage || [], checks = cov.filter(c => c.present !== null), hit = checks.filter(c => c.present).length;
        cfgBody = `<div class="sec-label" style="margin-top:12px">Solution coverage <span class="meta" style="color:var(--mute);font-weight:400">${hit}/${checks.length} KEY LINES PRESENT</span></div>
          <ul class="list cov">${cov.map(c => c.present === null
            ? `<li class="covh"><span class="grow mono small mute">${h(c.line)}</span></li>`
            : `<li><span class="covmark ${c.present ? 'ok' : 'no'}">${c.present ? '✓' : '✗'}</span><span class="grow mono small">${h(c.line)}</span></li>`).join('')}</ul>
          <div class="sec-label" style="margin-top:12px">Live device configs <span class="meta" style="color:var(--mute);font-weight:400">READ-ONLY</span></div>
          ${(cfg.nodes || []).map(n => `<details class="cfgdev"><summary>${h(n.label)} <span class="mono small mute">${h(n.state)}</span></summary><pre class="cfgtext">${h(n.config)}</pre></details>`).join('')}`;
      }
    }
    const grades = ((L.st.labs[l.id] || {}).grades) || [];
    const hist = grades.length ? `<div class="sec-label" style="margin-top:14px">Grade history</div><ul class="list">${grades.slice().reverse().slice(0, 6).map(gr => `<li><span class="tag v-${gr.verdict.toLowerCase()}">${gr.verdict}</span><span class="grow small mute">${gr.variant ? h(gr.variant) + ' · ' : ''}${h((gr.model || '').split('/').pop())}</span><span class="mono small mute">${h((gr.at || '').slice(0, 16).replace('T', ' '))}</span></li>`).join('')}</ul>` : '';
    return `<div class="sec-label" style="margin-top:16px">Config check <span class="meta" style="color:var(--mute);font-weight:400">READS CML · READ-ONLY</span></div>
      <p class="small mute" style="margin:0 0 8px">The coach reads the running configs from your CML lab and grades them against the tasks. It never changes anything.</p>
      <div class="pbar-row">${btn}<button class="btn ghost" data-showcfg="${h(l.id)}">${cfg && cfg.loading ? 'Reading…' : 'My configs vs. solution'}</button></div>${body}${cfgBody ? `<div class="cfgpanel">${cfgBody}</div>` : ''}${hist}`;
  }
  // Save a grade into progress: a grades log for review + a run entry so the planner/mastery react to it.
  function recordGrade(id, j) {
    const text = j.reply || '';
    const verdict = j.verdict || (/verdict:\s*pass/i.test(text) ? 'PASS' : /verdict:\s*fail/i.test(text) ? 'FAIL' : 'PARTIAL');
    const rec = L.st.labs[id] = L.st.labs[id] || { runs: [] };
    rec.grades = (rec.grades || []).concat({ at: new Date().toISOString(), verdict, variant: j.variant || '', model: j.model || '', title: j.cmlTitle || '', text: text.slice(0, 8000) }).slice(-20);
    rec.runs = (rec.runs || []).concat({ at: new Date().toISOString(), result: verdict === 'PASS' ? 'nailed' : verdict === 'FAIL' ? 'failed' : 'struggled', minutes: 0, note: 'Config check: ' + verdict, graded: true }).slice(-50);
    save();
    return verdict;
  }
  async function gradeLab(id) {
    const rv = L.reveal[id] = L.reveal[id] || {};
    if (rv.grade && rv.grade.loading) return;
    rv.grade = { loading: true }; paint();
    try {
      const r = await fetch('/api/learn/grade', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ labId: id }) });
      const j = await r.json();
      if (r.status === 409) rv.grade = { needStart: true, cmlLabId: j.cmlLabId, cmlTitle: j.cmlTitle, state: j.state };
      else if (!r.ok || j.error) rv.grade = { error: j.error || ('HTTP ' + r.status) };
      else { rv.grade = { text: j.reply || '(empty reply)', model: j.model, cmlTitle: j.cmlTitle }; recordGrade(id, j); }
    } catch (e) { rv.grade = { error: e.message }; }
    paint();
  }
  async function loadConfigs(id) {
    const rv = L.reveal[id] = L.reveal[id] || {};
    if (rv.configs && rv.configs.loading) return;
    rv.configs = { loading: true }; paint();
    try {
      const r = await fetch('/api/learn/configs', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ labId: id }) });
      const j = await r.json();
      if (r.status === 409) rv.configs = { needStart: true };
      else if (!r.ok || j.error) rv.configs = { error: j.error || ('HTTP ' + r.status) };
      else rv.configs = { nodes: j.nodes, coverage: j.coverage, variant: j.variant };
    } catch (e) { rv.configs = { error: e.message }; }
    paint();
  }
  async function labStart(cmlLabId) {
    if (!cmlLabId) return;
    try { await fetch('/api/cml/lab/' + cmlLabId + '/start', { method: 'POST' }); } catch {}
    for (const id in L.reveal) { const g = L.reveal[id].grade; if (g && g.needStart && g.cmlLabId === cmlLabId) L.reveal[id].grade = { booting: true }; }
    paint();
  }
  // One-tap: start the lab, poll until every node is booted, then grade automatically.
  async function startAndGrade(labId, cmlLabId) {
    if (!cmlLabId) return;
    const rv = L.reveal[labId] = L.reveal[labId] || {};
    rv.grade = { booting: true }; paint();
    try { await fetch('/api/cml/lab/' + cmlLabId + '/start', { method: 'POST' }); } catch {}
    pollBootThenGrade(labId, cmlLabId, Date.now());
  }
  function pollBootThenGrade(labId, cmlLabId, startedAt) {
    if (!L.el) return;                                   // left the page
    const rv = L.reveal[labId]; if (!rv || !rv.grade || !rv.grade.booting) return;   // cancelled / superseded
    if (Date.now() - startedAt > 9 * 60e3) { rv.grade = { error: 'Lab did not finish booting in 9 minutes. Check CML, then press “Check my config”.' }; paint(); return; }
    fetch('/api/cml/lab/' + cmlLabId + '/nodes').then(r => r.json()).then(j => {
      const nodes = j.nodes || [];
      const up = nodes.filter(n => ['BOOTED', 'STARTED'].includes(n.state)).length;
      const ready = nodes.length && up === nodes.length && ['BOOTED', 'STARTED'].includes(j.state);
      if (ready) { gradeLab(labId); return; }
      rv.grade = { booting: true, state: j.state, nodes: up + '/' + (nodes.length || '?') }; paint();
      setTimeout(() => pollBootThenGrade(labId, cmlLabId, startedAt), 12e3);
    }).catch(() => setTimeout(() => pollBootThenGrade(labId, cmlLabId, startedAt), 12e3));
  }
  function vRefs() {
    const refs = books().flatMap(b => b.refs.map(r => ({ ...r, b })));
    if (!L.refId) L.refId = refs[0] && refs[0].id;
    return `<div class="seg filt">${refs.map(r => tabBtn(r.id, `${r.b.short} · ${r.title}`, L.refId, 'data-ref')).join('')}</div>
      <section class="panel"><div class="doc" data-refdoc="${h(L.refId || '')}"><p class="empty">Loading…</p></div></section>`;
  }

  /* ---------- paint ---------- */
  const TABS = [['today', 'Today'], ['chapters', 'Chapters'], ['review', 'Review'], ['diag', 'Diagnostic'], ['labs', 'Labs'], ['refs', 'References']];
  function html() {
    return `<div class="ln" id="lnRoot"><div class="pbar ln-bar"><span class="seg" role="tablist">${TABS.map(([k, l]) => `<button class="btn ghost" data-lv="${k}">${l}</button>`).join('')}</span>
      <span class="grow"></span><label class="lbl">Focus <select data-focus></select></label></div>
      <div class="ln-grid"><div class="ln-main" id="lnMain"><p class="empty">Loading your study plan…</p></div>
      <aside class="panel ln-coach"><header class="ph"><h2>Coach</h2><span class="meta" data-coachctx></span></header>
        <div class="msgs" id="lnMsgs"></div>
        <div class="qa"><button class="chipbtn" data-coach="weak">Quiz my weak spots</button><button class="chipbtn" data-coach="ticket">Break/fix ticket</button><button class="chipbtn" data-coach="explain">Explain my last miss</button><button class="chipbtn" data-coach="debrief">Debrief today</button><button class="chipbtn ghost" data-coach="clear">Clear</button></div>
        <p class="small mute hint">Type in the COMMS bar at the top to talk to the coach. It sees your weak chapters, missed cards and lab results.</p>
      </aside></div></div>`;
  }
  function paint() {
    const main = L.el && L.el.querySelector('#lnMain'); if (!main) return;
    if (L.err) { main.innerHTML = `<section class="panel"><p class="bad">${h(L.err)}</p></section>`; return; }
    if (!L.st) return;
    let v = L.view;
    if (v === 'review' && !L.session) v = 'today';
    if (v === 'diag' && !L.diag) { startDiag(focusBook().id); return; }
    L.el.querySelectorAll('[data-lv]').forEach(b => b.closest('.ln-bar') && b.setAttribute('aria-pressed', String(b.dataset.lv === v || (v === 'chapter' && b.dataset.lv === 'chapters'))));
    const sel = L.el.querySelector('[data-focus]');
    if (sel && !sel.options.length) sel.innerHTML = books().map(b => `<option value="${b.id}">${h(b.short)} ${h(b.exam)}</option>`).join('');
    if (sel) sel.value = L.st.settings.focus;
    main.innerHTML = ({ today: vToday, chapters: vChapters, chapter: vChapter, review: vReview, diag: vDiag, labs: vLabs, refs: vRefs }[v] || vToday)();
    const dd = main.querySelector('[data-doc]');
    if (dd) { const c = ch(L.chId); const id = c && (c.mergedInto || c.id); if (id) doc('ch', id).then(j => fillDoc(dd, j ? j[dd.dataset.doc] : '')); }
    const rd = main.querySelector('[data-refdoc]');
    if (rd && rd.dataset.refdoc) doc('ref', rd.dataset.refdoc).then(j => fillDoc(rd, j ? j.html : ''));
    if (v === 'chapter' && L.chTab === 'guide' && L.chId) { const d = day(); const id = (ch(L.chId) || {}).mergedInto || L.chId; if (!(d.opened || []).includes(id)) { d.opened = [...(d.opened || []), id]; (L.st.chapters[id] = L.st.chapters[id] || {}).lastRead = today(); save(); } }
  }
  function fillDoc(el, html) {
    if (!el.isConnected) return;
    if (!html) { el.innerHTML = '<p class="empty">No notes for this part yet.</p>'; return; }
    el.innerHTML = html;
    const hs = [...el.querySelectorAll('h2')];
    hs.forEach((x, i) => { x.id = 'sec-' + i; });
    if (hs.length > 2) el.insertAdjacentHTML('afterbegin', `<div class="toc">${hs.map((x, i) => `<button class="chipbtn" data-sec="${i}">${h(x.textContent.replace(/^\d+\s*[—–-]\s*/, ''))}</button>`).join('')}</div>`);
  }

  /* ---------- coach ---------- */
  function coachCtx() {
    if (L.view === 'labs' && L.labId) { const l = L.labs.labs.find(x => x.id === L.labId); return { labId: L.labId, chapterId: l && (l.chapters || [])[0], label: l ? 'Lab: ' + l.title : '' }; }
    if (L.view === 'chapter' && L.chId) { const c = ch(L.chId); return { chapterId: c && (c.mergedInto || c.id), label: c ? chLabel(c) + ' · ' + c.title : '' }; }
    if (L.view === 'review' && L.session && L.session.queue.length) { const k = L.cards.get(L.session.queue[0]); return { chapterId: k && k.ch.id, label: k ? chLabel(k.ch) : '' }; }
    return { label: 'General' };
  }
  function paintCoachCtx() { const e = L.el && L.el.querySelector('[data-coachctx]'); if (e) e.textContent = coachCtx().label.toUpperCase().slice(0, 60); }
  function paintChat() {
    const box = L.el && L.el.querySelector('#lnMsgs'); if (!box) return;
    box.innerHTML = L.chat.length ? L.chat.map(m => `<div class="cm ${m.role === 'user' ? 'me' : 'ai'}">${m.role === 'user' ? h(m.content) : fmt(m.content)}${m.model ? `<div class="mono small mute">${h(m.model)}</div>` : ''}</div>`).join('') + (L.busy ? '<div class="cm ai typing"><i></i><i></i><i></i></div>' : '')
      : `<div class="empty">Ask anything, or try a quick action below. The coach knows your weakest chapters and recent misses.${L.busy ? '<div class="cm ai typing"><i></i><i></i><i></i></div>' : ''}</div>`;
    box.scrollTop = box.scrollHeight;
    const inp = document.getElementById('hermesIn'); if (inp) inp.disabled = L.busy;
  }
  async function ask(text) {
    text = String(text || '').trim(); if (!text || L.busy || !L.st) return '';
    const ctx = coachCtx();
    const history = L.chat.map(m => ({ role: m.role, content: m.content }));
    L.chat.push({ role: 'user', content: text }); L.busy = true; paintChat();
    let reply = '';
    try {
      let scrub = false, session; try { scrub = localStorage.getItem('ops.scrub') === '1'; session = localStorage.getItem('ops.scrubSession') || undefined; } catch {}
      const r = await fetch('/api/learn/coach', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ message: text, history, chapterId: ctx.chapterId, labId: ctx.labId, scrub, session }) });
      const j = await r.json();
      reply = j.error ? 'Coach error: ' + j.error : (j.reply || '(empty reply)');
      L.chat.push(j.error ? { role: 'assistant', content: reply } : { role: 'assistant', content: reply, model: j.model });
      day().coach++; save();
    } catch (e) { reply = 'Coach error: ' + e.message; L.chat.push({ role: 'assistant', content: reply }); }
    L.busy = false; L.chat = L.chat.slice(-30);
    try { localStorage.setItem('ops.coach', JSON.stringify(L.chat)); } catch {}
    paintChat();
    const inp = document.getElementById('hermesIn'); if (inp && L.el) inp.focus();
    return reply;
  }
  function quick(kind) {
    if (kind === 'clear') { L.chat = []; try { localStorage.removeItem('ops.coach'); } catch {} paintChat(); return; }
    const ctx = coachCtx(), c = ctx.chapterId && ch(ctx.chapterId);
    const lastMiss = Object.entries(L.st.srs).filter(([id, r]) => r.l > 0 && L.cards.has(id)).sort((a, b) => String(b[1].t).localeCompare(String(a[1].t)))[0];
    const cur = L.session && L.session.queue.length ? L.cards.get(L.session.queue[0]) : null;
    const d = day();
    const prompts = {
      weak: 'Quiz me on my weakest areas. One scenario question at a time, go deep.',
      quizch: `Quiz me on ${c ? chLabel(c) + ' ' + c.title : 'this chapter'}. One question at a time, scenario and troubleshooting style, increasing difficulty.`,
      ticket: `Give me a realistic break/fix trouble ticket${c ? ' for ' + chLabel(c) + ' ' + c.title : ' in one of my weak areas'} that I can reproduce in CML: the topology in a few lines, the user-reported symptom, and nothing else. I will troubleshoot and tell you what I find.`,
      explain: lastMiss ? `Explain this flashcard I keep missing so it sticks, with a real-world example and the show command that proves it: "${L.cards.get(lastMiss[0]).q}"` : 'I have not missed any cards yet. Give me a hard question on my focus exam instead.',
      card: cur ? `Explain this card in depth (why it works that way, what breaks, which show/debug command proves it): "${cur.q}" — card answer: "${cur.a}"` : 'Explain my current card.',
      misses: 'Go over the cards I just missed: for each, a one-line memory hook and a follow-up question to test me.',
      lab: 'I am working on this CML lab. Ask me what I have checked so far, then give me the next hint only.',
      debrief: `Debrief my study day. Today: ${d.reviews} flashcard answers (${d.reviews - d.correct} missed), ${d.labs} lab run(s). Based on my weak areas, what exactly should I focus on tomorrow (chapter, lab, and 3 concepts), and why?`,
    };
    ask(prompts[kind] || kind);
  }

  /* ---------- events ---------- */
  function onClick(e) {
    const t = e.target.closest('button, tr[data-ch]'); if (!t || !L.el.contains(t)) return;
    const d = t.dataset;
    if (d.lv) { if (d.lv === 'review') return startReview('due'); if (d.lv === 'diag') return startDiag(focusBook().id); return nav({ view: d.lv, labId: d.lv === 'labs' ? null : L.labId }); }
    if (d.ch) return nav({ view: 'chapter', chId: d.ch, chTab: 'guide' });
    if (d.chtab) return nav({ chTab: d.chtab });
    if (d.lab) { L.reveal._res = null; L.reveal._note = ''; L.reveal._min = ''; return nav({ view: 'labs', labId: d.lab }); }
    if (d.lf) return nav({ labFilter: d.lf });
    if (d.ref) return nav({ refId: d.ref });
    if (d.topo) { L.topoOpen = L.topoOpen === d.topo ? null : d.topo; return paint(); }
    if (d.sec != null) { const s = L.el.querySelector('#sec-' + d.sec); if (s) s.scrollIntoView({ behavior: 'smooth', block: 'start' }); return; }
    if (d.flip != null) { if (L.view === 'diag') L.diag.flipped = true; else if (L.session) L.session.flipped = true; return paint(); }
    if (d.gradelab) return gradeLab(d.gradelab);
    if (d.startgrade) return startAndGrade(d.startgrade, d.cml);
    if (d.showcfg) return loadConfigs(d.showcfg);
    if (d.labstart) return labStart(d.labstart);
    if (d.grade) return answer(d.grade);
    if (d.diag) return diagAnswer(d.diag);
    if (d.coach) return quick(d.coach);
    if (d.hint) { const r = L.reveal[d.hint] = L.reveal[d.hint] || {}; r.hints = (r.hints || 0) + 1; return paint(); }
    if (d.rev) { const r = L.reveal[d.rev] = L.reveal[d.rev] || {}; if (!r.cause && !confirm('Show the root cause and fix? Try one more hint first if you can.')) return; r.cause = !r.cause; return paint(); }
    if (d.res) { L.reveal._res = d.res; return paint(); }
    switch (d.act) {
      case 'review': return startReview('due');
      case 'weak': return startReview('weak');
      case 'drill': return startReview('chapter', d.id);
      case 'diag': return startDiag(d.book);
      case 'diagskip': finishDiagChapter(true); return paint();
      case 'debrief': return quick('debrief');
      case 'labsback': return nav({ labId: null });
      case 'logrun': {
        if (!L.reveal._res) { alert('Pick how it went first.'); return; }
        const rec = L.st.labs[d.id] = L.st.labs[d.id] || { runs: [] };
        rec.runs.push({ at: new Date().toISOString(), result: L.reveal._res, minutes: Number(L.reveal._min || 0) || 0, note: L.reveal._note || '' });
        day().labs++; L.reveal._res = null; L.reveal._note = ''; save(); return paint();
      }
    }
  }
  function onInput(e) {
    const t = e.target;
    if (t.dataset.notes) { (L.st.chapters[t.dataset.notes] = L.st.chapters[t.dataset.notes] || {}).notes = t.value; save(); }
    if (t.dataset.labnote != null) L.reveal._note = t.value;
    if (t.dataset.labmin != null) L.reveal._min = t.value.replace(/\D/g, '');
  }
  function onChange(e) {
    if (e.target.dataset.focus != null) { L.st.settings.focus = e.target.value; save(); L.diag = null; paint(); }
  }
  function onKey(e) {
    if (!L.el || !document.body.contains(L.el)) return;
    if (e.target.closest && e.target.closest('input, textarea, select')) return;
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const inReview = L.view === 'review' && L.session && L.session.queue.length, inDiag = L.view === 'diag' && L.diag && L.diag.ci < L.diag.queue.length;
    if (!inReview && !inDiag) return;
    const flipped = inReview ? L.session.flipped : L.diag.flipped;
    if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); if (!flipped) { if (inReview) L.session.flipped = true; else L.diag.flipped = true; paint(); } return; }
    if (!flipped) return;
    if (inReview && '1234'.includes(e.key)) answer(['again', 'hard', 'good', 'easy'][+e.key - 1]);
    if (inDiag && '123'.includes(e.key)) diagAnswer(['no', 'shaky', 'knew'][+e.key - 1]);
  }

  async function mount() {
    const root = document.getElementById('lnRoot');
    if (!root || root === L.el) return;
    L.el = root;
    root.addEventListener('click', onClick);
    root.addEventListener('input', onInput);
    root.addEventListener('change', onChange);
    paintChat();
    await load();
    if (L.el !== root) return;
    paint(); paintCoachCtx(); paintChat();
    if (L.pending) { const a = L.pending; L.pending = null; if (a === 'review') startReview('due'); else if (a === 'weak') startReview('weak'); }
  }
  function unmount() { if (!L.el) return; L.el = null; flush(); const inp = document.getElementById('hermesIn'); if (inp) inp.disabled = false; }

  document.addEventListener('keydown', onKey);
  document.addEventListener('visibilitychange', () => { if (document.hidden) flush(); });
  window.addEventListener('beforeunload', () => { if (L.st && L.saveT) { try { fetch('/api/learn/state', { method: 'PUT', keepalive: true, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(L.st) }); } catch {} } });

  // Compact summary for the Overview "Today" card — reuses the exact planning logic above.
  async function summary() {
    await load();
    if (!L.st) return null;
    const b = focusBook(); if (!b) return null;
    const w = weakest(b), lab = labOfDay(), d = day();
    return {
      focus: b.short, exam: b.exam,
      due: dueCards().length, nw: Math.min(newLeft(), newCards(newLeft()).length),
      streak: streak(), reviewsToday: d.reviews || 0, labsToday: d.labs || 0, coachToday: d.coach || 0,
      weakest: w ? { num: w.num, title: w.title, short: w.bookShort, mastery: mastery(w), why: why(w) } : null,
      lab: lab ? { id: lab.id, title: lab.title, kind: lab.kind, minutes: lab.minutes, book: lab.book, lastRun: (lastRun(lab.id) || {}).result || null } : null,
      topologies: (L.labs.topologies || []).map(t => ({ id: t.id, title: t.title, nodes: (t.nodes || []).length, links: (t.links || []).length })),
      cml: CML_URL,
    };
  }
  // Set the Study view (and optional pending action) before the page mounts, e.g. from the Overview.
  function open(patch) {
    Object.assign(L, patch || {});
    try { localStorage.setItem('ops.learn.nav', JSON.stringify({ view: L.view, chId: L.chId, chTab: L.chTab, labId: L.labId, refId: L.refId, labFilter: L.labFilter })); } catch {}
  }
  window.Learn = { html, mount, unmount, ask, summary, open, isMounted: () => !!L.el && document.body.contains(L.el), busy: () => L.busy, _s: L };
})();

'use strict';
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const ago = t => { if (!t) return ''; const m = (Date.now() - t) / 6e4; return m < 60 ? Math.round(m) + 'm' : m < 1440 ? Math.round(m / 60) + 'h' : Math.round(m / 1440) + 'd'; };
const gb = b => b == null ? '—' : (b / 1073741824).toFixed(1) + ' GB';
const get = u => fetch(u, { credentials: 'same-origin' }).then(r => r.json());
const post = (u, b) => fetch(u, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(b) }).then(r => r.json());

const NAV = [
  ['PRACTICE', [['PRACTICE', 'M4 6h16v12H4zM8 10h8M8 14h5'], ['STUDY', 'M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2zM8 3v18M11 8h6M11 12h6'], ['BOARD', 'M3 4h18v12H3zM7 20h10M12 16v4']]],
  ['STATUS', [['OPS', 'M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z'], ['SERVERS', 'M4 4h16v6H4zM4 14h16v6H4zM8 7h.01M8 17h.01'], ['SQUADS', 'M9 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM3 20c0-3 3-5 6-5s6 2 6 5M17 11a2.5 2.5 0 1 0 0-5M21 20c0-2.5-1.5-4.2-4-4.8'], ['ARSENAL', 'M7 7h10v10H7zM10 3v4M14 3v4M10 17v4M14 17v4M3 10h4M3 14h4M17 10h4M17 14h4'], ['INSIGHT', 'M4 20V10M10 20V4M16 20v-7M22 20H2']]],
  ['TOOLS', [['COMMS', 'M4 5h16v11H8l-4 4z'], ['PROJECTS', 'M3 7h7l2 2h9v10H3zM8 3h8v4H8z'], ['DRIVE', 'M4 4h16v16H4zM4 9h16M4 14h16M9 4v16'], ['INTEL', 'M12 12l7-7M12 3a9 9 0 1 0 9 9M12 7a5 5 0 1 0 5 5'], ['WATCH', 'M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z']]],
  ['MY WORK', [['DUTY', 'M4 8h16v11H4zM9 8V5h6v3M4 13h16'], ['TRAINING', 'M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2zM4 19V5'], ['DRILLS', 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8z'], ['MISSIONS', 'M3 6h6l2 2h10v11H3z']]],
];
const icon = d => `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`;

const S = { page: 'OPS', cfg: null, hosts: null, squads: [], feeds: null, tasks: { duty: [], training: [], answers: {}, reminders: [] }, arsenal: null, insight: null, chat: [], bank: null, progress: { answers: {} }, pr: null, boards: [], board: null };
try { S.page = localStorage.getItem('ops.page') || 'OPS'; } catch {}

function renderNav() {
  $('#navItems').innerHTML = NAV.map(([g, items]) => `<div class="group">${g}</div>` + items.map(([n, d]) =>
    `<button class="nav" data-page="${n}" ${S.page === n ? 'aria-current="page"' : ''}>${icon(d)}<span>${n}</span>${badge(n)}</button>`).join('')).join('');
}
function badge(n) {
  if (n === 'DUTY') { const c = S.tasks.duty.filter(t => !t.done).length; return c ? `<span class="badge">${c}</span>` : ''; }
  if (n === 'SERVERS' && S.hosts && S.hosts.some(h => h.reboot || h.updates || h.stale)) return '<span class="badge">!</span>';
  return '';
}
$('#navItems').addEventListener('click', e => {
  const b = e.target.closest('[data-page]'); if (!b) return;
  if (b.dataset.page === 'STUDY') { location.href = '/study/'; return; }
  S.page = b.dataset.page; try { localStorage.setItem('ops.page', S.page); } catch {} render();
});

function panel(title, inner, cls = '') { return `<section class="panel ${cls}"><h2>${title}</h2>${inner}</section>`; }
function feedList(items, n = 8) { return items && items.length ? `<ul class="list">${items.slice(0, n).map(i => `<li><span class="grow"><a href="${esc(i.link)}" target="_blank" rel="noopener noreferrer">${esc(i.title)}</a><br><span class="mono mute small">${esc(i.src)} · ${ago(i.ts)}</span></span></li>`).join('')}</ul>` : '<p class="empty">Nothing came back from the feeds yet.</p>'; }

const P = {
  squads() { return panel('SQUADS · AGENTS', `<ul class="list">${S.squads.map(a => `<li><span class="dot ${esc(a.status)}"></span><span class="grow">${esc(a.name)}</span><span class="mono mute small">${esc(a.role)}${a.ms && a.status === 'up' ? ' · ' + a.ms + 'ms' : ''} · ${esc(a.status)}</span></li>`).join('') || '<li class="empty">Checking…</li>'}</ul>`); },
  servers() {
    const list = S.hosts;
    if (!list) return panel('SERVERS', '<p class="empty">Loading…</p>');
    const pct = (a, b) => b ? Math.round(a / b * 100) : 0;
    const card = h => {
      const memUsed = h.mem.total - h.mem.free, diskUsed = h.disk ? h.disk.total - h.disk.free : null;
      const flag = h.stale ? '<span class="mono small bad">no report</span>' : h.reboot ? '<span class="mono small warn">restart required</span>' : '<span class="mono small accent">nominal</span>';
      return `<div style="margin-bottom:16px"><div style="display:flex;justify-content:space-between"><strong>${esc(h.host)}</strong>${flag}</div>
      <div class="mono mute small">${h.cpus} cores · up ${Math.floor(h.uptime / 86400)}d${h.updates != null ? ' · ' + h.updates + ' updates' : ''}${h.at ? ' · seen ' + ago(Date.parse(h.at)) : ''}</div>
      <div class="meter"><span>Load</span><div class="bar"><i style="width:${Math.min(100, pct(h.load[0], h.cpus))}%"></i></div><span class="mono">${h.load[0].toFixed(2)}</span>
      <span>RAM</span><div class="bar"><i style="width:${pct(memUsed, h.mem.total)}%"></i></div><span class="mono">${gb(memUsed)} / ${gb(h.mem.total)}</span>
      <span>Disk</span><div class="bar"><i style="width:${pct(diskUsed, h.disk && h.disk.total)}%"></i></div><span class="mono">${gb(diskUsed)} / ${gb(h.disk && h.disk.total)}</span></div></div>`;
    };
    return panel(`SERVERS · ${list.length}`, list.map(card).join(''));
  },
  missions() { return panel('MISSIONS · GOOGLE DRIVE', `<div class="folders">${(S.cfg ? S.cfg.drive : []).map(f => `<a href="${esc(f.url)}" target="_blank" rel="noopener noreferrer">${esc(f.name)}</a>`).join('')}</div>`); },
  tasks(key, label, tagKey, ph) {
    const list = S.tasks[key];
    const rows = list.length ? list.map((t, i) => `<li class="${t.done ? 'done' : ''}"><input type="checkbox" data-k="${key}" data-i="${i}" ${t.done ? 'checked' : ''} aria-label="Done"><span class="grow">${t.high ? '<span class="chip hi">HIGH</span> ' : ''}${t[tagKey] ? `<span class="chip">${esc(t[tagKey])}</span> ` : ''}${esc(t.text)}</span><button class="x" data-del="${key}" data-i="${i}" aria-label="Remove">✕</button></li>`).join('') : `<li class="empty">Nothing yet. Add one below.</li>`;
    return panel(label, `<ul class="list">${rows}</ul><form class="add" data-add="${key}" data-tag="${tagKey}"><input type="text" class="tag" placeholder="${tagKey === 'project' ? 'Project' : 'Course'}" aria-label="${tagKey}"><input type="text" placeholder="${ph}" aria-label="Task">${key === 'duty' ? '<label class="mono small mute" style="display:flex;gap:6px;align-items:center"><input type="checkbox" name="high">High</label>' : ''}<button class="btn" type="submit">Add</button></form>`);
  },
  drills(all) {
    if (!S.cfg) return '';
    const entries = Object.entries(S.cfg.questions);
    return panel('DRILLS · TODAY', entries.slice(0, all ? 99 : 1).map(([k, q]) => `<div style="margin-bottom:14px"><div class="track">${esc(k.toUpperCase())}</div><p class="q">${esc(q)}</p>${all ? `<textarea data-ans="${esc(k)}" placeholder="Draft your answer: situation, task, action, result">${esc(S.tasks.answers[k] || '')}</textarea>` : ''}</div>`).join('') + (all ? '<p class="mono small mute">Answers save automatically and are logged by day.</p>' : '<button class="btn ghost" data-go="DRILLS">Open all four drills</button>'), all ? 'wide' : '');
  },
  watchReminders() { return panel('WATCH · TODAY', `<ul class="list">${(S.cfg ? S.cfg.reminders : []).map((r, i) => `<li><input type="checkbox" data-rem="${i}" ${S.tasks.reminders.includes(i) ? 'checked' : ''} aria-label="Done"><span class="grow">${esc(r)}</span></li>`).join('')}</ul>`); },
  watchFeed(n) { return panel('WATCH · ADVISORIES', feedList(S.feeds && S.feeds.watch, n)); },
  intelFeed(n) { return panel('INTEL · LLM NEWS', feedList(S.feeds && S.feeds.intel, n)); },
  models() { const m = (S.feeds && S.feeds.models) || []; return panel('INTEL · NEWEST MODELS', m.length ? `<table><thead><tr><th>Model</th><th class="num">Context</th><th class="num">Added</th></tr></thead><tbody>${m.map(x => `<tr><td>${esc(x.name)}</td><td class="num">${x.ctx ? Math.round(x.ctx / 1000) + 'k' : ''}</td><td class="num">${ago(x.added)}</td></tr>`).join('')}</tbody></table><p class="small" style="margin:10px 0 0">Leaderboards: <a href="https://lmarena.ai/leaderboard" target="_blank" rel="noopener">LMArena</a> · <a href="https://artificialanalysis.ai/" target="_blank" rel="noopener">Artificial Analysis</a> · <a href="https://openrouter.ai/rankings" target="_blank" rel="noopener">OpenRouter</a></p>` : '<p class="empty">Loading…</p>'); },
  news(n) { return panel('HEADLINES', feedList(S.feeds && S.feeds.news, n)); },
  arsenal() {
    const a = S.arsenal; if (!a) return panel('ARSENAL', '<p class="empty">Loading…</p>', 'wide');
    if (!a.configured) return panel('ARSENAL', '<p class="empty">Set OMNIROUTE_API_KEY in /opt/ops/.env to list your models.</p>', 'wide');
    if (a.error) return panel('ARSENAL', `<p class="bad">${esc(a.error)}</p>`, 'wide');
    return panel(`ARSENAL · ${a.models.length} MODELS VIA OMNIROUTE`, `<div class="folders">${a.models.map(m => `<button class="btn ghost" data-model="${esc(m.id)}" style="text-align:left">${esc(m.id)}<br><span class="mono small mute">${esc(m.owned_by)}</span></button>`).join('')}</div><p class="small mute">Click a model to test it in COMMS.</p>`, 'wide');
  },
  insight() {
    const d = S.insight; if (!d) return panel('INSIGHT', '<p class="empty">Loading…</p>', 'wide');
    const u = d.ufw, c = d.cloudflare;
    const max = u && u.hours ? Math.max(1, ...u.hours) : 1;
    const kv = list => list && list.length ? `<table><tbody>${list.map(x => `<tr><td class="mono">${esc(x.k)}</td><td class="num">${x.v.toLocaleString()}</td></tr>`).join('')}</tbody></table>` : '<p class="empty">No data yet.</p>';
    const ufw = !u || !u.available ? '<p class="empty">UFW log not readable. Check that UFW logging is on: ufw logging low</p>' :
      `<div class="stats" style="margin-bottom:14px"><div class="stat"><div class="k">BLOCKED · 24H</div><div class="v">${u.last24.toLocaleString()}</div></div><div class="stat"><div class="k">BLOCKED · IN LOG</div><div class="v">${u.total.toLocaleString()}</div></div></div><div class="mono small mute">Blocks per hour, last 24h</div><div class="hours" aria-label="Blocks per hour">${u.hours.map(h => `<i style="height:${Math.round(h / max * 100)}%" title="${h}"></i>`).join('')}</div>`;
    const cf = !c.configured ? '<p class="empty">Add CF_API_TOKEN (Zone · Analytics: Read) and CF_ZONE_ID to /opt/ops/.env to see Cloudflare edge blocks.</p>' : c.error ? `<p class="bad">${esc(c.error)}</p>` : `<div class="grid"><div><div class="mono small mute">BY ACTION</div>${kv(c.byAction)}</div><div><div class="mono small mute">BY COUNTRY</div>${kv(c.byCountry)}</div><div><div class="mono small mute">BY NETWORK</div>${kv(c.byAsn)}</div></div>`;
    return panel('INSIGHT · VPS FIREWALL (UFW)', ufw, 'wide') + (u && u.available ? panel('TOP SOURCES', kv(u.topSources)) + panel('MOST-SCANNED PORTS', kv(u.topPorts)) : '') + panel('INSIGHT · CLOUDFLARE EDGE · 24H', cf, 'wide');
  },
  comms() { return panel('COMMS · VIA OMNIROUTE', `<div class="chat">${S.chat.map(m => `<div class="msg ${m.me ? 'me' : 'ai'}">${m.model ? `<div class="mono small mute">${esc(m.model)}</div>` : ''}${esc(m.text)}</div>`).join('') || '<p class="empty">Use the COMMS bar above. Pick a model in ARSENAL to test it here.</p>'}</div>${S.model ? `<p class="mono small mute">Model: ${esc(S.model)} · <button class="x" data-model="">reset to auto</button></p>` : ''}`, 'wide'); },
};

function projectsPage() {
  const projects = [
    {
      name: 'OPS · Study Mode', tag: 'ENCOR / ENARSI', status: 'in progress upgrading', href: '/study/',
      note: 'Chapter-by-chapter study guide with flash cards, key terms, CLI/configs, CML labs and daily study tasks. Books stay at source; the VPS stores metadata and progress only.',
    },
    {
      name: 'JSF OPS · Hybrid Storage', tag: 'Forgejo + Drive', status: 'live', href: null,
      note: 'Code in Forgejo, large media in Google Drive. Nothing large is copied to the VPS.',
    },
  ];
  const card = p => `<section class="panel"><h2>${esc(p.name)}</h2>
    <p style="margin:6px 0"><span class="chip">${esc(p.tag)}</span> <span class="chip hi">${esc(p.status.toUpperCase())}</span></p>
    <p class="small mute" style="margin:8px 0 12px">${esc(p.note)}</p>
    ${p.href ? `<a class="btn" href="${esc(p.href)}">Open project</a>` : '<span class="mono small mute">Managed in DRIVE</span>'}
  </section>`;
  return projects.map(card).join('');
}

function drivePage() {
  return panel('GOOGLE DRIVE SYNC', `
    <div class="grid2">
      <div class="card">
        <h3>Disk Status</h3>
        <div id="diskStatus">Loading...</div>
      </div>
      <div class="card">
        <h3>Google Drive</h3>
        <div id="driveStatus">10TB Available</div>
      </div>
    </div>
    <div class="card">
      <h3>Sync Actions</h3>
      <button class="btn" data-drive="media">Sync Media</button>
      <button class="btn" data-drive="documents">Sync Documents</button>
      <button class="btn" data-drive="all">Sync All</button>
    </div>
    <div class="card">
      <h3>Auto-Sync</h3>
      <p class="mute small">Runs every 30 minutes when disk &gt; 75%</p>
      <button class="btn" id="autoSyncBtn" data-autosync="1">Enable Auto-Sync</button>
    </div>
    <div class="card">
      <h3>Sync Log</h3>
      <pre id="syncLog" class="mono small">Loading...</pre>
    </div>
  `);
}

function statsStrip() {
  const up = S.squads.filter(s => ['up','installed','active'].includes(s.status)).length;
  const st = [['SQUADS UP', `${up}/${S.squads.length || '—'}`, 'accent'], ['DUTY OPEN', S.tasks.duty.filter(t => !t.done).length, ''], ['TRAINING OPEN', S.tasks.training.filter(t => !t.done).length, ''],
    ['UPDATES', S.hosts ? S.hosts.reduce((n, h) => n + (h.updates || 0), 0) : '-', S.hosts && S.hosts.some(h => h.updates) ? 'warn' : ''], ['BLOCKED 24H', S.insight && S.insight.ufw && S.insight.ufw.available ? S.insight.ufw.last24.toLocaleString() : '-', '']];
  return `<div class="stats">${st.map(([k, v, c]) => `<div class="stat"><div class="k">${k}</div><div class="v ${c}">${esc(v)}</div></div>`).join('')}</div>`;
}

function render() {
  renderNav();
  $('#title').textContent = S.page === 'OPS' ? 'OPS // HQ' : S.page;
  const V = {
    PRACTICE: () => P.practice(),
    BOARD: () => P.board(),
    OPS: () => statsStrip() + `<div class="grid">${P.squads()}${P.servers()}${P.missions()}${P.tasks('duty', 'DUTY · WORK TODAY', 'project', 'Add a work task')}${P.tasks('training', 'TRAINING · SCHOOLWORK', 'course', 'Add an assignment')}${P.drills(false)}${P.watchReminders()}${P.intelFeed(4)}${P.watchFeed(4)}</div>`,
    COMMS: () => `<div class="grid">${P.comms()}</div>`,
    SQUADS: () => `<div class="grid">${P.squads()}</div>`,
    SERVERS: () => `<div class="grid">${P.servers()}${P.squads()}</div>`,
    ARSENAL: () => `<div class="grid">${P.arsenal()}</div>`,
    MISSIONS: () => `<div class="grid">${P.missions()}</div>`,
    DUTY: () => `<div class="grid">${P.tasks('duty', 'DUTY · WORK TODAY', 'project', 'Add a work task')}</div>`,
    TRAINING: () => `<div class="grid">${P.tasks('training', 'TRAINING · SCHOOLWORK', 'course', 'Add an assignment')}</div>`,
    DRILLS: () => `<div class="grid">${P.drills(true)}</div>`,
    WATCH: () => `<div class="grid">${P.watchReminders()}${P.watchFeed(15)}</div>`,
    INTEL: () => `<div class="grid">${P.models()}${P.intelFeed(15)}${P.news(12)}</div>`,
    INSIGHT: () => `<div class="grid">${P.insight()}</div>`,
    PROJECTS: () => `<div class="grid">${projectsPage()}</div>`,
    DRIVE: () => `<div class="grid">${drivePage()}</div>`,
  };
  $('#view').innerHTML = (V[S.page] || V.OPS)();
  const ok = S.squads.length && S.squads.every(s => s.status !== 'down' && s.status !== 'error');
  const bad = S.hosts ? S.hosts.filter(h => h.reboot || h.stale) : [];
  const warn = bad.length > 0;
  $('#status').className = 'pill ' + (ok && !warn ? 'ok' : 'warn');
  $('#status').innerHTML = `<span class="dot ${ok && !warn ? 'up' : 'error'}"></span><span>${ok && !warn ? 'All systems nominal' : warn ? esc(bad.map(h => h.host + (h.stale ? ' silent' : ' restart')).join(', ')) : 'Check squads'}</span>`;
  if (S.page === 'DRIVE') loadDriveStatus();
  afterRender();
}

let saveT;
function save() { clearTimeout(saveT); saveT = setTimeout(() => post('/api/tasks', S.tasks), 400); }
$('#view').addEventListener('change', e => {
  const t = e.target;
  if (t.dataset.k) { S.tasks[t.dataset.k][t.dataset.i].done = t.checked; save(); render(); }
  if (t.dataset.rem != null) { const i = +t.dataset.rem; S.tasks.reminders = t.checked ? [...new Set([...S.tasks.reminders, i])] : S.tasks.reminders.filter(x => x !== i); save(); }
});
$('#view').addEventListener('input', e => { const k = e.target.dataset.ans; if (k) { S.tasks.answers[k] = e.target.value; save(); } });
$('#view').addEventListener('click', e => {
  const t = e.target.closest('button'); if (!t) return;
  if (t.dataset.del) { S.tasks[t.dataset.del].splice(+t.dataset.i, 1); save(); render(); }
  if (t.dataset.go) { S.page = t.dataset.go; render(); }
  if (t.dataset.model != null) { S.model = t.dataset.model || null; S.page = 'COMMS'; render(); $('#hermesIn').focus(); }
  if (t.dataset.drive) syncDrive(t.dataset.drive);
  if (t.dataset.autosync) toggleAutoSync();
});
$('#view').addEventListener('submit', e => {
  const f = e.target.closest('form[data-add]'); if (!f) return; e.preventDefault();
  const [tagIn, textIn] = f.querySelectorAll('input[type=text]'); if (!textIn.value.trim()) return;
  const item = { text: textIn.value.trim(), done: false, [f.dataset.tag]: tagIn.value.trim() };
  if (f.elements.high) item.high = f.elements.high.checked;
  S.tasks[f.dataset.add].push(item); if (f.dataset.add === 'duty') S.tasks.duty.sort((a, b) => (a.done - b.done) || (b.high - a.high));
  save(); render(); const again = $(`form[data-add="${f.dataset.add}"] input[type=text]:not(.tag)`); if (again) again.focus();
});
$('#hermesForm').addEventListener('submit', async e => {
  e.preventDefault(); const v = $('#hermesIn').value.trim(); if (!v) return;
  $('#hermesIn').value = ''; S.chat.push({ me: true, text: v }); S.page = 'COMMS'; render();
  const r = await post('/api/comms', { prompt: v, model: S.model || 'auto' }).catch(err => ({ error: String(err) }));
  S.chat.push(r.error ? { text: 'Error: ' + r.error } : { text: r.reply || '(empty reply)', model: r.model }); render();
});

function clock() { $('#clock').textContent = new Intl.DateTimeFormat('en-US', { timeZone: (S.cfg && S.cfg.tz) || undefined, weekday: 'short', day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZoneName: 'short' }).format(new Date()).toUpperCase(); }
async function load(k, u) { try { S[k] = await get(u); } catch {} render(); }
async function loadHosts() { try { const j = await get('/api/host'); S.hosts = j && Array.isArray(j.hosts) ? j.hosts : [j]; } catch {} render(); }
// bootstrap runs at the end of this file, after WB and the PRACTICE/BOARD panels are defined

// Drive sync functions
async function syncDrive(type) {
  try {
    const r = await fetch('/api/drive-sync', { method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify({ type }) });
    const d = await r.json();
    alert(d.message || 'Sync complete');
    loadDriveStatus();
  } catch (e) { alert('Error: ' + e.message); }
}

async function loadDriveStatus() {
  try {
    const r = await fetch('/api/drive-status');
    const d = await r.json();
    document.getElementById('diskStatus').innerHTML = 'Usage: ' + d.usage + '%<br>Free: ' + d.free;
    document.getElementById('syncLog').textContent = d.log || 'No logs yet';
    if (d.autoSync) document.getElementById('autoSyncBtn').textContent = 'Disable Auto-Sync';
  } catch (e) { document.getElementById('diskStatus').textContent = 'Error loading'; }
}

function toggleAutoSync() {
  const btn = document.getElementById('autoSyncBtn');
  const enabled = btn.textContent.includes('Disable');
  fetch('/api/drive-autosync', { method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify({ enabled: !enabled }) })
    .then(() => { btn.textContent = enabled ? 'Enable Auto-Sync' : 'Disable Auto-Sync'; });
}

// Drive status loads from render() when the DRIVE page is active.

/* ============================================================
   INTERVIEW PRACTICE
   ============================================================ */
const PR_MODES = [['flash', 'Flashcards'], ['mcq', 'Quiz'], ['mock', 'Mock interview']];
const PR_RATE = [['again', 'Again'], ['hard', 'Hard'], ['good', 'Good'], ['easy', 'Easy']];
function prInit() {
  if (!S.pr) S.pr = { domain: 'all', mode: 'flash', queue: [], idx: 0, revealed: false, picked: null, text: '', grading: false, result: null };
  if (!S.pr.queue.length) prBuild();   // bank may arrive after the first render
  return S.pr;
}
function prAll() { return (S.bank && S.bank.questions) || []; }
function prPool() { const a = prAll(); return S.pr.domain === 'all' ? a : a.filter(q => q.domain === S.pr.domain); }
function prBuild(shuffle) {
  const pool = prPool().map(q => q.id);
  if (shuffle) for (let i = pool.length - 1; i > 0; i--) { const j = (Math.random() * (i + 1)) | 0; const t = pool[i]; pool[i] = pool[j]; pool[j] = t; }
  S.pr.queue = pool; S.pr.idx = 0; S.pr.revealed = false; S.pr.picked = null; S.pr.text = ''; S.pr.result = null;
}
function prQ() { return prAll().find(q => q.id === S.pr.queue[S.pr.idx]) || null; }
function prDomainName(id) { const d = ((S.bank && S.bank.domains) || []).find(x => x.id === id); return d ? d.name : id; }
function prStats() {
  const ans = S.progress.answers || {}, byDom = {};
  for (const d of ((S.bank && S.bank.domains) || [])) byDom[d.id] = { name: d.name, total: 0, seen: 0 };
  for (const q of prAll()) { const k = byDom[q.domain] || (byDom[q.domain] = { name: q.domain, total: 0, seen: 0 }); k.total++; if (ans[q.id]) k.seen++; }
  return { total: prAll().length, seen: Object.keys(ans).length, byDom };
}
function prAdvance() {
  S.pr.idx++; S.pr.revealed = false; S.pr.picked = null; S.pr.text = ''; S.pr.result = null;
}
function prRate(r) {
  const q = prQ(); if (!q) return;
  const cur = S.progress.answers[q.id] || { seen: 0 };
  S.progress.answers[q.id] = { rating: r, seen: (cur.seen || 0) + 1, last: new Date().toISOString() };
  post('/api/interview/progress', { answers: S.progress.answers }).catch(() => {});
  prAdvance(); render();
}

P.practice = function () {
  const pr = prInit(), st = prStats(), q = prQ();
  const sel = `<label class="lbl">Domain <select data-prdomain><option value="all" ${pr.domain === 'all' ? 'selected' : ''}>All domains (${st.total})</option>` +
    ((S.bank && S.bank.domains) || []).map(d => `<option value="${esc(d.id)}" ${pr.domain === d.id ? 'selected' : ''}>${esc(d.name)}</option>`).join('') + `</select></label>`;
  const modes = `<span class="seg">${PR_MODES.map(([k, l]) => `<button class="btn ghost" data-prmode="${k}" ${pr.mode === k ? 'aria-pressed="true"' : ''}>${l}</button>`).join('')}</span>`;
  const tools = `<div class="pbar">${sel}${modes}<button class="btn ghost" data-prshuffle>Shuffle</button><span class="mono mute small">${pr.queue.length ? (pr.idx + 1) + ' / ' + pr.queue.length : '0'}</span></div>`;

  const stat = panel('PROGRESS', `<div class="meters">
    <div class="mono mute small">${st.seen} of ${st.total} questions seen</div>
    ${Object.entries(st.byDom).map(([k, v]) => `<div class="meter"><span>${esc(v.name)}</span><div class="bar"><i style="width:${v.total ? Math.round(v.seen / v.total * 100) : 0}%"></i></div><span class="mono">${v.seen}/${v.total}</span></div>`).join('')}
    <p class="small mute">Progress is saved on the server — no account, no Google, works from any machine on the tailnet.</p></div>`);

  if (!q && !pr.queue.length) return tools + `<div class="grid">${panel('PRACTICE', `<p class="empty">${S.bank && S.bank.error ? esc(S.bank.error) : 'No questions in this domain yet.'}</p>`)}</div>`;
  if (!q && pr.idx < pr.queue.length) return tools + `<div class="grid">${panel('PRACTICE', '<p class="empty">Loading questions…</p>')}</div>`;

  const chip = q ? `<span class="chip">${esc(prDomainName(q.domain))}</span> <span class="chip">${esc(q.level)}</span> <span class="mono mute small">${esc(q.id)}</span>` : '';
  const pts = q ? `<ul class="list">${(q.points || []).map(p => `<li><span class="grow">${esc(p)}</span></li>`).join('')}</ul>` : '';
  const tips = q && q.tips ? `<p class="small mute" style="margin-top:10px"><strong>Coach note.</strong> ${esc(q.tips)}</p>` : '';
  const rated = `<div class="pbar" style="margin-top:14px"><span class="mono mute small">How did that go?</span>${PR_RATE.map(([k, l]) => `<button class="btn" data-prrate="${k}">${l}</button>`).join('')}</div>`;

  let body = '';
  if (pr.queue.length && pr.idx >= pr.queue.length) {
    body = panel('SESSION COMPLETE', `<p>You worked through ${pr.queue.length} questions.</p><p class="small mute">Hit Shuffle to run another set, or change domain.</p><button class="btn" data-prshuffle>Start another set</button>`);
  } else if (pr.mode === 'flash') {
    body = panel('PRACTICE · FLASHCARD', `<div class="qtext">${esc(q.q)}</div>${chip}
      ${pr.revealed ? `<div class="reveal">${pts}${tips}</div>${rated}` : `<button class="btn" data-prreveal>Show answer</button>`}`);
  } else if (pr.mode === 'mcq') {
    const right = q.answer;
    body = panel('PRACTICE · QUIZ', `<div class="qtext">${esc(q.q)}</div>${chip}
      <div class="choices">${(q.choices || []).map((c, i) => {
        const state = pr.picked == null ? '' : i === right ? ' ok' : i === pr.picked ? ' bad' : '';
        return `<button class="choice${state}" data-prpick="${i}" ${pr.picked != null ? 'disabled' : ''}><b>${'ABCD'[i]}</b> ${esc(c)}</button>`;
      }).join('')}</div>
      ${pr.picked != null ? `<div class="reveal">${pts}${tips}</div>${rated}` : `<p class="small mute">Pick one.</p>`}`);
  } else {
    body = panel('PRACTICE · MOCK INTERVIEW', `<div class="qtext">${esc(q.q)}</div>${chip}
      <p class="small mute">Answer out loud first, then type the gist here and get graded feedback. Aim for 2–3 minutes of speaking.</p>
      <textarea data-prtext rows="7" placeholder="Type your answer…">${esc(pr.text)}</textarea>
      <div class="pbar" style="margin-top:10px"><button class="btn" data-prgrade ${pr.grading ? 'disabled' : ''}>${pr.grading ? 'Grading…' : 'Get feedback'}</button>
      <button class="btn ghost" data-prreveal>Show model answer</button></div>
      ${pr.result ? `<div class="reveal"><div class="score">SCORE ${pr.result.score == null ? '—' : pr.result.score + ' / 10'}</div><pre class="fb">${esc(pr.result.feedback)}</pre></div>` : ''}
      ${pr.revealed && !pr.result ? `<div class="reveal">${pts}${tips}</div>` : ''}
      ${pr.result || pr.revealed ? rated : ''}`);
  }
  return tools + `<div class="grid">${body}${stat}</div>`;
};

/* ============================================================
   WHITEBOARD
   ============================================================ */
const WB = {
  W: 1600, H: 900, tool: 'pen', color: '#e8eef7', bg: '#12171f', width: 3,
  size: 28, objects: [], undo: [], redo: [], draft: null, name: 'board', dirty: false,
};
const WB_TOOLS = [['pen', 'Pen'], ['line', 'Line'], ['arrow', 'Arrow'], ['rect', 'Box'], ['ellipse', 'Circle'], ['text', 'Text'], ['eraser', 'Eraser']];
const WB_COLORS = ['#e8eef7', '#5eead4', '#60a5fa', '#f472b6', '#fbbf24', '#f87171', '#a78bfa', '#12171f'];

function wbDraw() {
  const c = document.getElementById('wb'); if (!c) return;
  const x = c.getContext('2d');
  x.fillStyle = WB.bg; x.fillRect(0, 0, WB.W, WB.H);
  x.lineCap = 'round'; x.lineJoin = 'round';
  for (const o of WB.objects.concat(WB.draft ? [WB.draft] : [])) wbShape(x, o);
}
function wbShape(x, o) {
  x.strokeStyle = o.color; x.fillStyle = o.color; x.lineWidth = o.width;
  if (o.type === 'text') { x.font = (o.size || 28) + 'px Inter, system-ui, sans-serif'; x.textBaseline = 'top'; x.fillText(o.text, o.x, o.y); return; }
  x.beginPath();
  if (o.type === 'path') {
    const p = o.points || []; if (!p.length) return;
    x.moveTo(p[0][0], p[0][1]); for (let i = 1; i < p.length; i++) x.lineTo(p[i][0], p[i][1]);
  } else if (o.type === 'line' || o.type === 'arrow') {
    x.moveTo(o.x1, o.y1); x.lineTo(o.x2, o.y2);
  } else if (o.type === 'rect') {
    x.rect(Math.min(o.x1, o.x2), Math.min(o.y1, o.y2), Math.abs(o.x2 - o.x1), Math.abs(o.y2 - o.y1));
  } else if (o.type === 'ellipse') {
    x.ellipse((o.x1 + o.x2) / 2, (o.y1 + o.y2) / 2, Math.abs(o.x2 - o.x1) / 2, Math.abs(o.y2 - o.y1) / 2, 0, 0, Math.PI * 2);
  }
  x.stroke();
  if (o.type === 'arrow') {
    const a = Math.atan2(o.y2 - o.y1, o.x2 - o.x1), s = Math.max(12, o.width * 5);
    x.beginPath(); x.moveTo(o.x2, o.y2);
    x.lineTo(o.x2 - s * Math.cos(a - 0.42), o.y2 - s * Math.sin(a - 0.42));
    x.moveTo(o.x2, o.y2);
    x.lineTo(o.x2 - s * Math.cos(a + 0.42), o.y2 - s * Math.sin(a + 0.42));
    x.stroke();
  }
}
function wbPush() { WB.undo.push(JSON.stringify(WB.objects)); if (WB.undo.length > 60) WB.undo.shift(); WB.redo.length = 0; WB.dirty = true; }
function wbUndo() { if (!WB.undo.length) return; WB.redo.push(JSON.stringify(WB.objects)); WB.objects = JSON.parse(WB.undo.pop()); wbDraw(); }
function wbRedo() { if (!WB.redo.length) return; WB.undo.push(JSON.stringify(WB.objects)); WB.objects = JSON.parse(WB.redo.pop()); wbDraw(); }
function wbPos(e, c) {
  const r = c.getBoundingClientRect();
  return [(e.clientX - r.left) * (c.width / r.width), (e.clientY - r.top) * (c.height / r.height)];
}

P.board = function () {
  const list = S.boards || [];
  return `<div class="pbar">
      <label class="lbl">Board <select data-wbselect>${list.map(b => `<option value="${esc(b.name)}" ${b.name === WB.name ? 'selected' : ''}>${esc(b.title)}</option>`).join('')}<option value="__new" ${!list.length ? 'selected' : ''}>+ New board</option></select></label>
      <span class="seg">${WB_TOOLS.map(([k, l]) => `<button class="btn ghost" data-wbtool="${k}" ${WB.tool === k ? 'aria-pressed="true"' : ''}>${l}</button>`).join('')}</span>
      <label class="lbl">Size <input type="range" data-wbwidth min="1" max="18" value="${WB.width}"></label>
      <span class="swatches">${WB_COLORS.map(c => `<button class="swatch${c === WB.color ? ' on' : ''}" data-wbcolor="${c}" style="background:${c}" aria-label="colour ${c}"></button>`).join('')}</span>
      <span class="seg"><button class="btn ghost" data-wbundo>Undo</button><button class="btn ghost" data-wbredo>Redo</button></span>
      <button class="btn ghost" data-wbexport>PNG</button>
      <button class="btn ghost" data-wbclear>Clear</button>
      <button class="btn" data-wbsave>Save</button>
      <span class="mono mute small" data-wbstate>${WB.dirty ? 'unsaved' : 'saved'}</span>
    </div>
    <section class="panel wide"><h2>BOARD</h2>
      <div class="wbwrap"><canvas id="wb" width="${WB.W}" height="${WB.H}"></canvas><input class="wbtext" id="wbtext" hidden placeholder="Type, then Enter"></div>
      <p class="small mute">Pen for freehand, Box / Circle / Arrow for diagrams — good for drawing topologies when you practise. Boards are saved on the server as <code>${esc(WB.name)}.json</code>.</p>
    </section>`;
};

async function wbLoad(name) {
  const j = await get('/api/boards/' + encodeURIComponent(name)).catch(() => null);
  WB.objects = (j && j.objects) || []; WB.undo = []; WB.redo = []; WB.name = name; WB.dirty = false;
  wbDraw();
}
async function wbSave() {
  await put('/api/boards/' + encodeURIComponent(WB.name), { title: WB.name, objects: WB.objects }).catch(() => {});
  WB.dirty = false; render();
}

function afterRender() {
  if (S.page !== 'BOARD') return;
  wbDraw();
  const c = document.getElementById('wb'); if (!c) return;
  const inp = document.getElementById('wbtext');
  let drawing = false;
  c.addEventListener('mousedown', e => {
    const [x, y] = wbPos(e, c);
    if (WB.tool === 'text') {
      const r = c.getBoundingClientRect();
      inp.hidden = false; inp.style.left = (e.clientX - r.left) + 'px'; inp.style.top = (e.clientY - r.top) + 'px';
      inp.value = ''; inp.focus();
      inp.onkeydown = ev => {
        if (ev.key === 'Enter' && inp.value.trim()) { wbPush(); WB.objects.push({ type: 'text', x, y, text: inp.value.trim().slice(0, 200), color: WB.color, size: WB.size }); inp.hidden = true; wbDraw(); }
        if (ev.key === 'Escape') inp.hidden = true;
      };
      return;
    }
    drawing = true; wbPush();
    if (WB.tool === 'pen' || WB.tool === 'eraser') WB.draft = { type: 'path', color: WB.tool === 'eraser' ? WB.bg : WB.color, width: WB.tool === 'eraser' ? WB.width * 4 : WB.width, points: [[x, y]] };
    else WB.draft = { type: WB.tool, color: WB.color, width: WB.width, x1: x, y1: y, x2: x, y2: y };
    wbDraw();
  });
  c.addEventListener('mousemove', e => {
    if (!drawing || !WB.draft) return;
    const [x, y] = wbPos(e, c);
    if (WB.draft.type === 'path') WB.draft.points.push([x, y]); else { WB.draft.x2 = x; WB.draft.y2 = y; }
    wbDraw();
  });
  const end = () => {
    if (!drawing) return; drawing = false;
    if (WB.draft) { WB.objects.push(WB.draft); WB.draft = null; WB.dirty = true; }
    wbDraw();
    const s = document.querySelector('[data-wbstate]'); if (s) s.textContent = WB.dirty ? 'unsaved' : 'saved';
  };
  c.addEventListener('mouseup', end);
  c.addEventListener('mouseleave', end);
}

/* --- controls for PRACTICE and BOARD --- */
const put = (u, b) => fetch(u, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(b) }).then(r => r.json());
document.addEventListener('change', e => {
  const t = e.target;
  if (t.dataset.prdomain) { S.pr.domain = t.value; prBuild(true); render(); }
  if (t.dataset.wbwidth) { WB.width = +t.value; }
  if (t.dataset.wbselect) {
    const v = t.value;
    if (v === '__new') { WB.objects = []; WB.name = 'board-' + Date.now().toString(36); WB.dirty = true; wbSave(); }
    else wbLoad(v).then(render);
  }
});
document.addEventListener('input', e => {
  if (e.target.dataset.prtext) S.pr.text = e.target.value;
  if (e.target.dataset.wbwidth) WB.width = +e.target.value;
});
document.addEventListener('click', async e => {
  const t = e.target.closest('[data-prmode],[data-prshuffle],[data-prreveal],[data-prrate],[data-prpick],[data-prgrade],[data-wbtool],[data-wbcolor],[data-wbundo],[data-wbredo],[data-wbclear],[data-wbsave],[data-wbexport]');
  if (!t) return;
  const d = t.dataset;
  if (d.prmode) { S.pr.mode = d.prmode; S.pr.revealed = false; S.pr.picked = null; S.pr.result = null; render(); }
  if (d.prshuffle != null) { prBuild(true); render(); }
  if (d.prreveal != null) { S.pr.revealed = true; render(); }
  if (d.prrate) prRate(d.prrate);
  if (d.prpick != null) { S.pr.picked = +d.prpick; S.pr.revealed = true; render(); }
  if (d.prgrade != null) {
    const q = prQ(); if (!q) return;
    S.pr.grading = true; render();
    try {
      const r = await post('/api/interview/grade', { qid: q.id, answer: S.pr.text });
      S.pr.result = r.error ? { score: null, feedback: 'Error: ' + r.error } : r;
    } catch (err) { S.pr.result = { score: null, feedback: 'Error: ' + String(err) }; }
    S.pr.grading = false; render();
  }
  if (d.wbtool) { WB.tool = d.wbtool; render(); }
  if (d.wbcolor) { WB.color = d.wbcolor; render(); }
  if (d.wbundo != null) wbUndo();
  if (d.wbredo != null) wbRedo();
  if (d.wbclear != null) { if (WB.objects.length) { wbPush(); WB.objects = []; wbDraw(); } }
  if (d.wbsave != null) wbSave();
  if (d.wbexport != null) {
    const c = document.getElementById('wb'); if (!c) return;
    const out = document.createElement('canvas'); out.width = c.width; out.height = c.height;
    const x = out.getContext('2d'); x.fillStyle = WB.bg; x.fillRect(0, 0, out.width, out.height);
    for (const o of WB.objects) wbShape(x, o);
    const a = document.createElement('a'); a.href = out.toDataURL('image/png'); a.download = WB.name + '.png'; a.click();
  }
});

(async () => {
  render();
  await Promise.all([load('cfg', '/api/config'), load('tasks', '/api/tasks')]);
  clock(); setInterval(clock, 30e3);
  loadHosts(); load('squads', '/api/squads'); load('feeds', '/api/feeds'); load('arsenal', '/api/arsenal'); load('insight', '/api/insight');
  load('bank', '/api/interview/bank'); load('progress', '/api/interview/progress');
  try {
    S.boards = await get('/api/boards');
    if (S.boards.length) await wbLoad(S.boards[0].name);
    render();
  } catch {}
  setInterval(() => { loadHosts(); load('squads', '/api/squads'); }, 30e3);
  setInterval(() => load('insight', '/api/insight'), 120e3);
})();

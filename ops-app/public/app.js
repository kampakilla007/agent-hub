'use strict';
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const ago = t => { if (!t) return ''; const m = (Date.now() - t) / 6e4; return m < 60 ? Math.round(m) + 'm' : m < 1440 ? Math.round(m / 60) + 'h' : Math.round(m / 1440) + 'd'; };
const gb = b => b == null ? '—' : (b / 1073741824).toFixed(1) + ' GB';
const get = u => fetch(u, { credentials: 'same-origin' }).then(r => r.json());
const post = (u, b) => fetch(u, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(b) }).then(r => r.json());

const NAV = [
  ['PRACTICE', [['PRACTICE', 'M4 6h16v12H4zM8 10h8M8 14h5'], ['STUDY', 'M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2zM8 3v18M11 8h6M11 12h6'], ['BOARD', 'M3 4h18v12H3zM7 20h10M12 16v4']]],
  ['STATUS', [['OPS', 'M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z'], ['SERVERS', 'M4 4h16v6H4zM4 14h16v6H4zM8 7h.01M8 17h.01'], ['AI', 'M8 8h8v8H8zM12 3v5M12 16v5M3 12h5M16 12h5M5 5l3 3M16 16l3 3M19 5l-3 3M8 16l-3 3'], ['SQUADS', 'M9 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM3 20c0-3 3-5 6-5s6 2 6 5M17 11a2.5 2.5 0 1 0 0-5M21 20c0-2.5-1.5-4.2-4-4.8'], ['ARSENAL', 'M7 7h10v10H7zM10 3v4M14 3v4M10 17v4M14 17v4M3 10h4M3 14h4M17 10h4M17 14h4'], ['INSIGHT', 'M4 20V10M10 20V4M16 20v-7M22 20H2']]],
  ['TOOLS', [['COMMS', 'M4 5h16v11H8l-4 4z'], ['SCRUB', 'M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6zM9 12l2 2 4-4'], ['PROJECTS', 'M3 7h7l2 2h9v10H3zM8 3h8v4H8z'], ['DRIVE', 'M4 4h16v16H4zM4 9h16M4 14h16M9 4v16'], ['INTEL', 'M12 12l7-7M12 3a9 9 0 1 0 9 9M12 7a5 5 0 1 0 5 5'], ['WATCH', 'M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z']]],
  ['MY WORK', [['DUTY', 'M4 8h16v11H4zM9 8V5h6v3M4 13h16'], ['TRAINING', 'M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2zM4 19V5'], ['DRILLS', 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8z'], ['MISSIONS', 'M3 6h6l2 2h10v11H3z']]],
];
const icon = d => `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`;

const S = { page: 'OPS', shown: null, cfg: null, hosts: null, squads: [], feeds: null, tasks: { duty: [], training: [], answers: {}, reminders: [] }, arsenal: null, insight: null, chat: [], bank: null, progress: { answers: {} }, pr: null, learn: null, cml: null, cmlLabs: null, scrubTool: null, ai: null, aiBusy: null, aiNotice: null, aiBench: null, aiLogs: null };

// Tiny inline sparkline from a list of numbers. Normalised to its own min/max; last point dotted.
function spark(vals, color = 'var(--accent)', w = 108, hgt = 26) {
  const a = (vals || []).filter(v => typeof v === 'number');
  if (a.length < 2) return `<svg class="spark" width="${w}" height="${hgt}" aria-hidden="true"></svg>`;
  const min = Math.min(...a), max = Math.max(...a), rng = max - min || 1, n = a.length;
  const x = i => (i / (n - 1)) * (w - 2) + 1, y = v => hgt - 2 - ((v - min) / rng) * (hgt - 4);
  const d = a.map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${y(v).toFixed(1)}`).join(' ');
  const area = `M1 ${hgt - 1} ` + a.map((v, i) => `L${x(i).toFixed(1)} ${y(v).toFixed(1)}`).join(' ') + ` L${(w - 1).toFixed(1)} ${hgt - 1} Z`;
  return `<svg class="spark" width="${w}" height="${hgt}" viewBox="0 0 ${w} ${hgt}" preserveAspectRatio="none" aria-hidden="true"><path d="${area}" fill="${color}" opacity=".10"/><path d="${d}" fill="none" stroke="${color}" stroke-width="1.5" stroke-linejoin="round" stroke-linecap="round"/><circle cx="${x(n - 1).toFixed(1)}" cy="${y(a[n - 1]).toFixed(1)}" r="2" fill="${color}"/></svg>`;
}
function trend(vals) {
  const a = (vals || []).filter(v => typeof v === 'number'); if (a.length < 3) return '';
  const first = a[0], last = a[a.length - 1], delta = last - first;
  if (Math.abs(delta) < (Math.abs(first) * 0.05 + 0.01)) return '<span class="trend flat">→</span>';
  return delta > 0 ? '<span class="trend up">▲</span>' : '<span class="trend dn">▼</span>';
}
try { S.page = localStorage.getItem('ops.page') || 'OPS'; } catch {}

const LABEL = { OPS: 'Overview', BOARD: 'Whiteboard' };
const SUB = {
  OPS: 'Everything at a glance', BOARD: 'Sketch topologies and plans. Autosaves to the VPS.', STUDY: 'ENCOR + ENARSI: review, weakest chapter, CML lab, debrief', PRACTICE: 'Flashcards, quizzes and graded mock answers',
  SERVERS: 'Host health across the fleet', AI: 'Local models on the AI host — start, stop, restart, benchmark', SQUADS: 'Agents and gateway status', ARSENAL: 'Models available through OmniRoute', INSIGHT: 'Firewall and edge activity',
  COMMS: 'Talk to the OPS assistant', SCRUB: 'Redact configs before sharing them with the AI or anyone', PROJECTS: 'Active projects', DRIVE: 'Google Drive sync and disk usage', INTEL: 'LLM news and newly released models',
  WATCH: 'Security advisories and daily checks', DUTY: 'Work tasks', TRAINING: 'Schoolwork and assignments', DRILLS: "Today's interview drills", MISSIONS: 'Google Drive folders',
};
const label = n => LABEL[n] || n.charAt(0) + n.slice(1).toLowerCase();

function renderNav() {
  $('#navItems').innerHTML = NAV.map(([g, items]) => `<div class="group">${g.toLowerCase()}</div>` + items.map(([n, d]) =>
    `<button class="nav" data-page="${n}" ${S.page === n ? 'aria-current="page"' : ''}>${icon(d)}<span>${label(n)}</span>${badge(n)}</button>`).join('')).join('');
}
function badge(n) {
  if (n === 'DUTY') { const c = S.tasks.duty.filter(t => !t.done).length; return c ? `<span class="badge">${c}</span>` : ''; }
  if (n === 'SERVERS' && S.hosts && S.hosts.some(h => h.reboot || h.updates || h.stale)) return '<span class="badge">!</span>';
  if (n === 'AI' && S.ai && S.ai.units && S.ai.units.some(u => u.active && !(u.serving && u.serving.up))) return '<span class="badge">!</span>';
  return '';
}
$('#navItems').addEventListener('click', e => {
  const b = e.target.closest('[data-page]'); if (!b) return;
  goPage(b.dataset.page);
});
function goPage(n) {
  S.page = n; try { localStorage.setItem('ops.page', n); } catch {}
  if (n === 'OPS') loadLearnSummary();
  render();
}
function goStudy(action) {
  if (window.Learn && Learn.open) Learn.open(action === 'labs' ? { view: 'labs' } : { view: 'today', pending: action === 'weak' ? 'weak' : 'review' });
  goPage('STUDY');
}
async function refreshFeeds() { try { S.feeds = await get('/api/feeds?refresh=1'); render(true); } catch {} }
async function loadLearnSummary() { try { if (window.Learn && Learn.summary) { S.learn = await Learn.summary(); render(true); } } catch {} }
async function loadCml() { try { S.cml = await get('/api/cml/status'); render(true); if (S.cml && S.cml.reachable && S.cml.configured) loadCmlLabs(); } catch {} }
let cmlPollT = null;
async function loadCmlLabs() {
  try { const r = await get('/api/cml/labs'); if (Array.isArray(r.labs)) { S.cmlLabs = r.labs; render(true); cmlMaybePoll(); } } catch {}
}
function cmlMaybePoll() {
  const moving = (S.cmlLabs || []).some(l => ['QUEUED', 'STARTED', 'STOPPING', 'BOOTING'].includes(l.state));
  if (moving && !cmlPollT) cmlPollT = setInterval(loadCmlLabs, 10e3);
  else if (!moving && cmlPollT) { clearInterval(cmlPollT); cmlPollT = null; }
}
async function cmlAction(id, action) {
  const l = (S.cmlLabs || []).find(x => x.id === id); if (l) { l.state = action === 'start' ? 'QUEUED' : 'STOPPING'; render(true); }
  try { await post('/api/cml/lab/' + id + '/' + action, {}); } catch {}
  cmlMaybePoll(); setTimeout(loadCmlLabs, 1500);
}

/* ---------- command palette (Ctrl/⌘ K) ---------- */
let palette, palFiltered = [], palSel = 0;
function palCommands() {
  const cmds = [];
  for (const [, items] of NAV) for (const [n] of items) cmds.push({ label: 'Go to ' + label(n), hint: 'page', run: () => goPage(n) });
  cmds.push({ label: 'Study · review due cards', hint: 'study', run: () => goStudy('review') });
  cmds.push({ label: 'Study · drill weak spots', hint: 'study', run: () => goStudy('weak') });
  cmds.push({ label: 'Study · open CML labs', hint: 'study', run: () => goStudy('labs') });
  cmds.push({ label: 'Refresh news & advisories', hint: 'action', run: refreshFeeds });
  cmds.push({ label: 'Open CML ↗', hint: 'action', run: () => window.open((S.cml && S.cml.url) || 'https://10.10.40.10/', '_blank', 'noopener') });
  cmds.push({ label: 'New duty task', hint: 'action', run: () => { goPage('DUTY'); setTimeout(() => { const i = document.querySelector('form[data-add=duty] input:not(.tag)'); if (i) i.focus(); }, 60); } });
  return cmds;
}
function buildPalette() {
  palette = document.createElement('div'); palette.className = 'palette hidden';
  palette.innerHTML = `<div class="palette-box"><input type="text" id="palInput" autocomplete="off" placeholder="Jump to a page or run an action…"><ul id="palList"></ul></div>`;
  document.body.appendChild(palette);
  palette.addEventListener('mousedown', e => { if (e.target === palette) closePalette(); });
  palette.addEventListener('click', e => { const li = e.target.closest('[data-i]'); if (li) runPal(+li.dataset.i); });
  const inp = palette.querySelector('#palInput');
  inp.addEventListener('input', renderPal);
  inp.addEventListener('keydown', palKey);
}
function renderPal() {
  const q = (palette.querySelector('#palInput').value || '').toLowerCase();
  palFiltered = palCommands().filter(c => c.label.toLowerCase().includes(q)); palSel = 0;
  palette.querySelector('#palList').innerHTML = palFiltered.map((c, i) => `<li data-i="${i}" class="${i === 0 ? 'sel' : ''}"><span class="grow">${esc(c.label)}</span><span class="mono mute small">${esc(c.hint)}</span></li>`).join('') || '<li class="empty">No match</li>';
}
function palKey(e) {
  if (e.key === 'ArrowDown') { e.preventDefault(); palSel = Math.min(palFiltered.length - 1, palSel + 1); palSelUpdate(); }
  else if (e.key === 'ArrowUp') { e.preventDefault(); palSel = Math.max(0, palSel - 1); palSelUpdate(); }
  else if (e.key === 'Enter') { e.preventDefault(); runPal(palSel); }
  else if (e.key === 'Escape') { e.preventDefault(); closePalette(); }
}
function palSelUpdate() { const ul = palette.querySelector('#palList'); [...ul.children].forEach((li, i) => li.classList.toggle('sel', i === palSel)); const el = ul.children[palSel]; if (el && el.scrollIntoView) el.scrollIntoView({ block: 'nearest' }); }
function runPal(i) { const c = palFiltered[i]; if (!c) return; closePalette(); c.run(); }
function openPalette() { if (!palette) buildPalette(); palette.classList.remove('hidden'); const inp = palette.querySelector('#palInput'); inp.value = ''; renderPal(); inp.focus(); }
function closePalette() { if (palette) palette.classList.add('hidden'); }
document.addEventListener('keydown', e => {
  if ((e.ctrlKey || e.metaKey) && (e.key === 'k' || e.key === 'K')) { e.preventDefault(); (palette && !palette.classList.contains('hidden')) ? closePalette() : openPalette(); }
});

// panel('Title · META', html): the first part is the heading, anything after " · " is a small mono tag on the right.
function panel(title, inner, cls = '') {
  const [t, ...meta] = String(title).split(' · ');
  return `<section class="panel ${cls}"><header class="ph"><h2>${t}</h2>${meta.length ? `<span class="meta">${meta.join(' · ')}</span>` : ''}</header>${inner}</section>`;
}
function feedList(items, n = 8) { return items && items.length ? `<ul class="list">${items.slice(0, n).map(i => `<li><span class="grow"><a href="${esc(i.link)}" target="_blank" rel="noopener noreferrer">${esc(i.title)}</a><br><span class="mono mute small">${esc(i.src)} · ${ago(i.ts)}</span></span></li>`).join('')}</ul>` : '<p class="empty">Nothing came back from the feeds yet.</p>'; }

const P = {
  squads() { return panel('Squads · AGENTS',`<ul class="list">${S.squads.map(a => `<li><span class="dot ${esc(a.status)}"></span><span class="grow">${esc(a.name)}</span><span class="mono mute small">${esc(a.role)}${a.ms && a.status === 'up' ? ' · ' + a.ms + 'ms' : ''} · ${esc(a.status)}</span></li>`).join('') || '<li class="empty">Checking…</li>'}</ul>`); },
  servers() {
    const list = S.hosts;
    if (!list) return panel('Servers', '<p class="empty">Loading…</p>');
    const pct = (a, b) => b ? Math.round(a / b * 100) : 0;
    const card = h => {
      const memUsed = h.mem.total - h.mem.free, diskUsed = h.disk ? h.disk.total - h.disk.free : null;
      const flag = h.stale ? '<span class="mono small bad">no report</span>' : h.reboot ? '<span class="mono small warn">restart required</span>' : '<span class="mono small accent">nominal</span>';
      return `<div class="host"><div class="host-h"><strong>${esc(h.host)}</strong>${flag}</div>
      <div class="mono mute small">${h.cpus} cores · up ${Math.floor(h.uptime / 86400)}d${h.updates != null ? ' · ' + h.updates + ' updates' : ''}${h.at ? ' · seen ' + ago(Date.parse(h.at)) : ''}</div>
      <div class="meter"><span>Load</span><div class="bar"><i style="width:${Math.min(100, pct(h.load[0], h.cpus))}%"></i></div><span class="mono">${h.load[0].toFixed(2)}</span>
      <span>RAM</span><div class="bar"><i style="width:${pct(memUsed, h.mem.total)}%"></i></div><span class="mono">${gb(memUsed)} / ${gb(h.mem.total)}</span>
      <span>Disk</span><div class="bar"><i style="width:${pct(diskUsed, h.disk && h.disk.total)}%"></i></div><span class="mono">${gb(diskUsed)} / ${gb(h.disk && h.disk.total)}</span></div>
      ${h.spark && h.spark.load && h.spark.load.length > 1 ? `<div class="sparks"><div class="sp"><span class="mono mute small">load ${trend(h.spark.load)}</span>${spark(h.spark.load, 'var(--info)')}</div><div class="sp"><span class="mono mute small">ram ${trend(h.spark.mem)}</span>${spark(h.spark.mem, 'var(--accent)')}</div><div class="sp"><span class="mono mute small">disk ${trend(h.spark.disk)}</span>${spark(h.spark.disk, 'var(--warn)')}</div></div>` : ''}</div>`;
    };
    return panel(`Servers · ${list.length} ${list.length === 1 ? 'HOST' : 'HOSTS'}`, list.map(card).join(''));
  },
  ai() {
    const a = S.ai;
    if (!a) return panel('AI server · LOCAL MODELS', '<p class="empty">Loading…</p>', 'wide');
    if (!a.configured) return panel('AI server · LOCAL MODELS',
      `<p class="empty">${esc(a.error || 'No report from the controller agent yet.')}</p>
       <p class="small mute">The dashboard reaches the AI host through <span class="mono">ops-ai-agent</span> on this VPS.
       Install it once: <span class="mono">sudo /opt/ops/app/ai-agent/install.sh</span>, then reload this page.</p>`, 'wide');
    const seen = a.at ? ago(Date.parse(a.at)) : '?';
    const stale = a.stale ? ` <span class="mono small warn">agent silent</span>` : '';
    const mgrErr = a.units && a.units.length && a.units[0].error ? a.units[0].error : '';
    const managed = a.manager === 'ok';
    const mgr = managed ? ''
      : `<p class="small warn" style="margin:10px 0 0">systemd --user is not answering on ${esc(a.host)}${mgrErr ? ' (' + esc(mgrErr) + ')' : ''} — start/stop will fail until that host is rebooted. Probing, logs and benchmarks still work.</p>`;
    const onAir = (a.units || []).filter(u => u.state === 'on');
    const air = onAir.length ? onAir.map(u => `${u.label} · :${u.port}`).join(' + ') : 'nothing answering on the model ports';
    const airBar = `<div class="ai-air ${onAir.length ? 'on' : 'off'}"><span class="dot ${onAir.length ? 'up' : ''}"></span>
      <strong>${onAir.length ? 'ON AIR' : 'IDLE'}</strong><span class="mono">${esc(air)}</span>
      ${managed ? '' : '<span class="mono small warn">· not under systemd</span>'}</div>`;
    const byPort = {};
    (a.units || []).forEach(u => { (byPort[u.port] = byPort[u.port] || []).push(u); });
    const shared = Object.entries(byPort).filter(([, list]) => list.length > 1);
    const sharedNote = shared.length
      ? `<p class="small mute" style="margin:8px 0 0">${shared.map(([p, list]) => `:${p} is used by ${list.map(u => esc(u.name)).join(' and ')} — starting one needs the other stopped`).join('; ')}.</p>` : '';
    const unitCard = u => {
      const foreign = !!(u.serving && u.serving.foreign);
      const up = u.state === 'on';
      const active = u.active === true;
      const other = (u.serving && u.serving.models && u.serving.models[0]) || 'another model';
      const label = up ? (managed ? 'ON' : 'ON · unmanaged')
        : foreign ? `OFF · :${u.port} serves ${other}`
        : active ? 'STARTING · no port yet' : 'OFF';
      const cls = up ? 'accent' : (foreign ? 'mute' : active ? 'warn' : 'mute');
      const dotc = up ? 'up' : active && !up ? 'unknown' : 'down';
      const btn = (act, text, style) => `<button class="btn sm ${style || 'ghost'}" data-ai-act="${act}" data-ai-unit="${esc(u.name)}" ${S.aiBusy ? 'disabled' : ''}${managed ? '' : ' title="systemd --user is not answering on this host — this action will fail until it is rebooted"'}>${S.aiBusy === u.name + ':' + act ? '…' : text}</button>`;
      const facts = [
        esc(u.name), esc(u.model), ':' + u.port,
        u.context ? Math.round(u.context / 1024) + 'k ctx' : '',
        u.engine ? esc(u.engine) : '',
        u.gpu != null && typeof u.gpu !== 'object' ? esc((u.backend || 'GPU') + ' ' + u.gpu) : '',
        u.pid ? 'pid ' + u.pid : '',
        u.enabled ? 'autostart' : '',
      ].filter(Boolean).join(' · ');
      const models = up && u.serving.models && u.serving.models.length
        ? `<div class="mono small mute">serving: ${u.serving.models.map(esc).join(', ')}${u.serving.ms ? ' · ' + u.serving.ms + 'ms' : ''}</div>`
        : foreign ? `<div class="mono small mute">not serving · :${u.port} answers as ${esc(other)}</div>`
        : (u.serving && u.serving.up ? `<div class="mono small mute">port answers (auth ${esc(u.serving.auth || '?')})</div>` : '');
      return `<div class="host"><div class="host-h"><strong>${esc(u.label)}</strong><span class="mono small ${cls}"><span class="dot ${dotc}"></span> ${esc(label)}</span></div>
        <div class="mono mute small">${facts}</div>
        <div class="ai-actions">${btn('start', 'Start')}${btn('stop', 'Stop', 'danger')}${btn('restart', 'Restart')}${btn('bench', 'Bench')}<button class="btn sm ghost" data-ai-logs="${esc(u.name)}" ${S.aiBusy ? 'disabled' : ''}>Logs</button></div>
        ${models}</div>`;
    };
    const notice = S.aiNotice ? `<p class="small ${S.aiNotice.ok ? 'accent' : 'bad'}" style="margin:0 0 10px">${esc(S.aiNotice.text)}</p>` : '';
    const units = (a.units || []).length
      ? (a.units || []).map(unitCard).join('')
      : '<p class="empty">No polystrata-* or llama-* units on the host.</p>';
    const bench = S.aiBench
      ? `<div class="meters"><div class="meter"><span>Decode</span><div class="bar"><i style="width:${Math.min(100, (S.aiBench.decode_tps || S.aiBench.tps || 0) / 2)}%"></i></div><span class="mono">${S.aiBench.decode_tps != null ? S.aiBench.decode_tps + ' tok/s' : S.aiBench.tps != null ? S.aiBench.tps + ' tok/s' : '—'}</span>
         <span>Prefill</span><div class="bar"><i style="width:${Math.min(100, (S.aiBench.prefill_tps || 0) / 8)}%"></i></div><span class="mono">${S.aiBench.prefill_tps != null ? S.aiBench.prefill_tps + ' tok/s' : '—'}</span>
         <span>Tokens</span><div class="bar"><i style="width:100%"></i></div><span class="mono">${S.aiBench.tokens || 0} out / ${S.aiBench.prompt_tokens || 0} in</span>
         <span>MTP</span><div class="bar"><i style="width:${S.aiBench.drafts ? Math.round(S.aiBench.drafts_ok / S.aiBench.drafts * 100) : 0}%"></i></div><span class="mono">${S.aiBench.drafts ? S.aiBench.drafts_ok + ' / ' + S.aiBench.drafts + ' drafts' : '—'}</span>
         <span>Wall</span><div class="bar"><i style="width:100%"></i></div><span class="mono">${S.aiBench.seconds || 0}s</span></div>
         <p class="mono small mute" style="margin:8px 0 0">${esc(S.aiBench.unit || '')} · ${esc(S.aiBench.model || '')} · ${esc(S.aiBench.at || '')}</p>`
      : '<p class="empty">Run Bench on a serving model to measure tokens/s at its own port.</p>';
    const gpus = (a.gpu || []).map(g => {
      const pct = g.vram_total ? Math.round(g.vram_used / g.vram_total * 100) : 0;
      return `<div class="meter"><span>${esc(g.card)}</span><div class="bar"><i style="width:${pct}%"></i></div><span class="mono">${gb(g.vram_used)} / ${gb(g.vram_total)} VRAM</span>
        <span>GTT</span><div class="bar"><i style="width:${g.gtt_total ? Math.round(g.gtt_used / g.gtt_total * 100) : 0}%"></i></div><span class="mono">${gb(g.gtt_used)}${g.gtt_total ? ' / ' + gb(g.gtt_total) : ''}</span></div>`;
    }).join('');
    const sys = a.system || {};
    const memUsed = sys.mem_total && sys.mem_avail ? sys.mem_total - sys.mem_avail : null;
    const meters = `<div class="meter"><span>RAM</span><div class="bar"><i style="width:${sys.mem_total ? Math.round(memUsed / sys.mem_total * 100) : 0}%"></i></div><span class="mono">${gb(memUsed)} / ${gb(sys.mem_total)}</span>
      <span>Load</span><div class="bar"><i style="width:${sys.cpus ? Math.min(100, Math.round(sys.load[0] / sys.cpus * 100)) : 0}%"></i></div><span class="mono">${(sys.load && sys.load[0] || 0).toFixed(2)} / ${sys.cpus || '?'} cores</span>
      <span>Disk</span><div class="bar"><i style="width:${sys.disk_total ? Math.round((sys.disk_total - sys.disk_free) / sys.disk_total * 100) : 0}%"></i></div><span class="mono">${gb(sys.disk_total - sys.disk_free)} / ${gb(sys.disk_total)}</span></div>`;
    return panel(`AI server · ${esc(a.host || 'AI HOST')}`, `<div class="mono small mute">${esc(a.user || '')} @ ${esc(a.host || '')} · seen ${esc(seen)} ago${stale}</div>${airBar}${mgr}${notice}${units}${sharedNote}`, 'wide')
      + panel('Benchmark · TOKENS/S', bench)
      + panel('Accelerators · VRAM / GTT', gpus || '<p class="empty">No AMD VRAM counters exposed on this host.</p>')
      + panel('Host · MEMORY / LOAD / DISK', meters)
      + (S.aiLogs ? panel(`Logs · ${esc(S.aiLogs.unit)}`, `<pre class="ai-log">${esc(S.aiLogs.text)}</pre>`, 'wide') : '');
  },
  missions() { return panel('Missions · GOOGLE DRIVE',`<div class="folders">${(S.cfg ? S.cfg.drive : []).map(f => `<a href="${esc(f.url)}" target="_blank" rel="noopener noreferrer">${esc(f.name)}</a>`).join('')}</div>`); },
  studyToday() {
    const s = S.learn;
    if (!s) return panel('Today · STUDY', '<p class="empty">Loading your study plan…</p>');
    const mcls = m => m == null ? 'mute' : m < 0.4 ? 'bad' : m < 0.7 ? 'warn' : 'accent';
    const w = s.weakest, lab = s.lab;
    return panel(`Today · ${esc(s.focus)} FOCUS`, `
      <div class="today-stats">
        <div class="tst"><div class="k">Due</div><div class="v ${s.due ? 'warn' : ''}">${s.due}</div></div>
        <div class="tst"><div class="k">New</div><div class="v">${s.nw}</div></div>
        <div class="tst"><div class="k">Streak</div><div class="v">${s.streak}<span class="u">d</span></div></div>
      </div>
      <div class="today-row"><span class="grow"><strong>Flashcard review</strong><br><span class="mono mute small">${s.due} due · ${s.nw} new</span></span><button class="btn ${s.due + s.nw ? '' : 'ghost'}" data-learn="review">${s.due + s.nw ? 'Start' : 'Extra'}</button></div>
      ${w ? `<div class="today-row"><span class="grow"><strong>Weakest · ${esc(w.short)} ch${w.num}</strong> ${esc(w.title)}<br><span class="mono mute small">${esc(w.why)}</span></span><span class="mono ${mcls(w.mastery)}">${w.mastery == null ? '—' : Math.round(w.mastery * 100) + '%'}</span></div>` : ''}
      ${lab ? `<div class="today-row"><span class="grow"><strong>CML lab</strong> ${esc(lab.title)}<br><span class="mono mute small">${esc(lab.kind)} · ~${lab.minutes || '?'} min${lab.lastRun ? ' · last ' + esc(lab.lastRun) : ''}</span></span><button class="btn ghost" data-learn="labs">Open</button></div>` : ''}
      <button class="btn ghost" data-go="STUDY">Open Study</button>`);
  },
  lab() {
    const s = S.learn, c = S.cml, labs = S.cmlLabs;
    const controllable = c && c.reachable && c.configured;
    const statusLine = !c ? '<span class="mono mute small">checking CML…</span>'
      : controllable ? `<span class="mono accent small">● CML ${esc(c.version || '')} · controllable from VPS</span>`
        : c.reachable ? `<span class="mono warn small">● reachable · creds not set (read-only)</span>`
          : `<span class="mono mute small">○ ${esc(c.reason || 'local network only')}</span>`;
    const url = (c && c.url) || (s && s.cml) || 'https://10.10.40.10/';
    const stCls = st => ['BOOTED', 'STARTED'].includes(st) ? 'accent' : st === 'STOPPED' ? 'mute' : 'warn';
    const short = t => t.replace(/^JSF OPS\s*[—–-]\s*/, '').replace(/\s*\((build|baseline)\)\s*/i, ' · $1');
    let rows;
    if (controllable && Array.isArray(labs)) {
      rows = labs.length ? labs.map(l => {
        const running = ['BOOTED', 'STARTED'].includes(l.state);
        const busy = ['QUEUED', 'STOPPING'].includes(l.state);
        const btn = busy ? `<span class="mono mute small">…</span>`
          : running ? `<button class="btn ghost sm" data-cml-stop="${esc(l.id)}">Stop</button>`
            : `<button class="btn sm" data-cml-start="${esc(l.id)}">Start</button>`;
        return `<div class="topo-row"><span class="grow">${esc(short(l.title))}</span><span class="mono ${stCls(l.state)} small">${esc(l.state || '?')}</span>${btn}</div>`;
      }).join('') : '<p class="empty">No JSF OPS labs on CML.</p>';
    } else if (controllable) {
      rows = '<p class="empty">Loading labs…</p>';
    } else {
      const topos = (s && s.topologies) || [];
      rows = topos.map(t => `<div class="topo-row"><span class="grow">${esc(t.title)}</span><span class="mono mute small">${t.nodes}n · ${t.links}l</span></div>`).join('') || '<p class="empty">Topologies load with the Study module.</p>';
    }
    const idle = controllable && c.idleStopMin ? `<div class="mono mute small" style="margin-top:6px">Idle labs auto-stop after ${c.idleStopMin} min.</div>` : '';
    return panel('Lab environment · CML', `
      <div class="lab-status">${statusLine}</div>
      <div class="topos">${rows}</div>${idle}
      <a class="btn ghost" href="${esc(url)}" target="_blank" rel="noopener noreferrer">Open CML ↗</a>`);
  },
  quickActions() {
    return panel('Quick actions', `<div class="qa-grid">
      <button class="btn ghost" data-learn="review">Review due cards</button>
      <button class="btn ghost" data-learn="weak">Drill weak spots</button>
      <button class="btn ghost" data-go="PRACTICE">Interview practice</button>
      <button class="btn ghost" data-act="feeds">Refresh feeds</button>
      <button class="btn ghost" data-go="DRIVE">Drive sync</button>
      <button class="btn ghost" data-palette="1">Command palette</button>
    </div><p class="mono mute small" style="margin-top:10px">Tip: press <b>Ctrl / ⌘ K</b> anywhere to jump or act.</p>`);
  },
  tasks(key, label, tagKey, ph) {
    const list = S.tasks[key];
    const rows = list.length ? list.map((t, i) => `<li class="${t.done ? 'done' : ''}"><input type="checkbox" data-k="${key}" data-i="${i}" ${t.done ? 'checked' : ''} aria-label="Done"><span class="grow">${t.high ? '<span class="chip hi">HIGH</span> ' : ''}${t[tagKey] ? `<span class="chip">${esc(t[tagKey])}</span> ` : ''}${esc(t.text)}</span><button class="x" data-del="${key}" data-i="${i}" aria-label="Remove">✕</button></li>`).join('') : `<li class="empty">Nothing yet. Add one below.</li>`;
    return panel(label, `<ul class="list">${rows}</ul><form class="add" data-add="${key}" data-tag="${tagKey}"><input type="text" class="tag" placeholder="${tagKey === 'project' ? 'Project' : 'Course'}" aria-label="${tagKey}"><input type="text" placeholder="${ph}" aria-label="Task">${key === 'duty' ? '<label class="mono small mute" style="display:flex;gap:6px;align-items:center"><input type="checkbox" name="high">High</label>' : ''}<button class="btn" type="submit">Add</button></form>`);
  },
  drills(all) {
    if (!S.cfg) return '';
    const entries = Object.entries(S.cfg.questions);
    return panel('Interview drills · TODAY', entries.slice(0, all ? 99 : 1).map(([k, q]) => `<div style="margin-bottom:16px"><div class="track">${esc(k.toUpperCase())}</div><p class="q">${esc(q)}</p>${all ? `<textarea data-ans="${esc(k)}" placeholder="Draft your answer: situation, task, action, result">${esc(S.tasks.answers[k] || '')}</textarea>` : ''}</div>`).join('') + (all ? '<p class="mono small mute">Answers save automatically and are logged by day.</p>' : '<button class="btn ghost" data-go="DRILLS">Open all four drills</button>'), all ? 'wide' : '');
  },
  watchReminders() { return panel('Security checklist · TODAY', `<ul class="list">${(S.cfg ? S.cfg.reminders : []).map((r, i) => `<li><input type="checkbox" data-rem="${i}" ${S.tasks.reminders.includes(i) ? 'checked' : ''} aria-label="Done"><span class="grow">${esc(r)}</span></li>`).join('')}</ul>`); },
  watchFeed(n) { return panel('Advisories · WATCH', feedList(S.feeds && S.feeds.watch, n)); },
  intelFeed(n) { return panel('LLM news · INTEL', feedList(S.feeds && S.feeds.intel, n)); },
  models() { const m = (S.feeds && S.feeds.models) || []; return panel('Newest models · OPENROUTER', m.length ? `<table><thead><tr><th>Model</th><th class="num">Context</th><th class="num">Added</th></tr></thead><tbody>${m.map(x => `<tr><td>${esc(x.name)}</td><td class="num">${x.ctx ? Math.round(x.ctx / 1000) + 'k' : ''}</td><td class="num">${ago(x.added)}</td></tr>`).join('')}</tbody></table><p class="small" style="margin:10px 0 0">Leaderboards: <a href="https://lmarena.ai/leaderboard" target="_blank" rel="noopener">LMArena</a> · <a href="https://artificialanalysis.ai/" target="_blank" rel="noopener">Artificial Analysis</a> · <a href="https://openrouter.ai/rankings" target="_blank" rel="noopener">OpenRouter</a></p>` : '<p class="empty">Loading…</p>'); },
  news(n) { return panel('Headlines · NPR · BBC', feedList(S.feeds && S.feeds.news, n)); },
  arsenal() {
    const a = S.arsenal; if (!a) return panel('Models', '<p class="empty">Loading…</p>', 'wide');
    if (!a.configured) return panel('Models', '<p class="empty">Set OMNIROUTE_API_KEY in /opt/ops/.env to list your models.</p>', 'wide');
    if (a.error) return panel('Models', `<p class="bad">${esc(a.error)}</p>`, 'wide');
    return panel(`Models · ${a.models.length} VIA OMNIROUTE`, `<div class="folders">${a.models.map(m => `<button class="btn ghost" data-model="${esc(m.id)}" style="text-align:left">${esc(m.id)}<br><span class="mono small mute">${esc(m.owned_by)}</span></button>`).join('')}</div><p class="small mute">Click a model to test it in COMMS.</p>`, 'wide');
  },
  insight() {
    const d = S.insight; if (!d) return panel('Insight', '<p class="empty">Loading…</p>', 'wide');
    const u = d.ufw, c = d.cloudflare;
    const max = u && u.hours ? Math.max(1, ...u.hours) : 1;
    const kv = list => list && list.length ? `<table><tbody>${list.map(x => `<tr><td class="mono">${esc(x.k)}</td><td class="num">${x.v.toLocaleString()}</td></tr>`).join('')}</tbody></table>` : '<p class="empty">No data yet.</p>';
    const ufw = !u || !u.available ? '<p class="empty">UFW log not readable. Check that UFW logging is on: ufw logging low</p>' :
      `<div class="stats" style="margin-bottom:14px"><div class="stat"><div class="k">BLOCKED · 24H</div><div class="v">${u.last24.toLocaleString()}</div></div><div class="stat"><div class="k">BLOCKED · IN LOG</div><div class="v">${u.total.toLocaleString()}</div></div></div><div class="sec-label">Blocks per hour · last 24h</div><div class="hours" aria-label="Blocks per hour">${u.hours.map(h => `<i style="height:${Math.round(h / max * 100)}%" title="${h}"></i>`).join('')}</div>`;
    const cf = !c.configured ? '<p class="empty">Add CF_API_TOKEN (Zone · Analytics: Read) and CF_ZONE_ID to /opt/ops/.env to see Cloudflare edge blocks.</p>' : c.error ? `<p class="bad">${esc(c.error)}</p>` : `<div class="grid"><div><div class="sec-label">By action</div>${kv(c.byAction)}</div><div><div class="sec-label">By country</div>${kv(c.byCountry)}</div><div><div class="sec-label">By network</div>${kv(c.byAsn)}</div></div>`;
    return panel('VPS firewall · UFW', ufw, 'wide') + (u && u.available ? panel('Top sources · 24H LOG', kv(u.topSources)) + panel('Most-scanned ports', kv(u.topPorts)) : '') + panel('Cloudflare edge · 24H', cf, 'wide');
  },
  scrub() {
    const t = S.scrubTool || (S.scrubTool = { input: '', out: null, busy: false, map: null });
    const out = t.out;
    const countline = out ? (Object.entries(out.counts || {}).map(([k, v]) => `${k} ×${v}`).join(' · ') || 'nothing matched') : '';
    return panel('Config scrubber · REDACT BEFORE SHARING', `
      <p class="small mute">Paste a config or any text. Sensitive values — passwords, keys, hashes, SNMP communities, usernames, emails, domains, MACs, hostnames, and public &amp; private IPs — are replaced with reversible tokens. Public vs private IPs get distinct labels so the structure stays readable. The token↔original map lives only in server memory for this session and is wiped when you hit <b>Clear session</b>.</p>
      <textarea data-scrubin rows="10" placeholder="Paste config or text here…">${esc(t.input)}</textarea>
      <div class="pbar" style="margin-top:10px"><button class="btn" data-scrubrun ${t.busy ? 'disabled' : ''}>${t.busy ? 'Scrubbing…' : 'Scrub'}</button>
        <button class="btn ghost" data-scrubclear>Clear session</button>
        <span class="mono mute small">session ${esc(scrubSession().slice(0, 8))}</span></div>
      ${out ? `<div class="sec-label" style="margin-top:14px">Redacted — safe to share <span class="meta">${esc(countline)}</span></div>
        <textarea data-scrubout rows="10" readonly>${esc(out.clean)}</textarea>
        <div class="pbar" style="margin-top:8px"><button class="btn ghost" data-scrubcopy>Copy redacted</button><button class="btn ghost" data-scrubmap>${t.map ? 'Hide' : 'Show'} mapping</button></div>
        ${t.map ? `<div class="sec-label" style="margin-top:12px">Mapping <span class="meta">TOKEN → ORIGINAL · YOUR SCREEN ONLY</span></div><table class="scrubmap"><tbody>${(t.map.length ? t.map : []).map(e => `<tr><td class="mono">${esc(e.token)}</td><td class="mono">${esc(e.original)}</td></tr>`).join('') || '<tr><td class="empty" colspan="2">No tokens stored for this session.</td></tr>'}</tbody></table>` : ''}` : ''}`, 'wide');
  },
  comms() { return panel('Conversation · VIA OMNIROUTE', `<div class="chat">${S.chat.map(m => `<div class="msg ${m.me ? 'me' : 'ai'}">${m.model ? `<div class="mono small mute">${esc(m.model)}</div>` : ''}${esc(m.text)}</div>`).join('') || '<p class="empty">Use the COMMS bar above. Pick a model in ARSENAL to test it here.</p>'}</div>${S.model ? `<p class="mono small mute">Model: ${esc(S.model)} · <button class="x" data-model="">reset to auto</button></p>` : ''}`, 'wide'); },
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
  const card = p => `<section class="panel proj"><header class="ph"><h2>${esc(p.name)}</h2><span class="meta">${esc(p.status)}</span></header>
    <p><span class="chip">${esc(p.tag)}</span></p>
    <p class="note">${esc(p.note)}</p>
    ${p.href ? `<a class="btn" href="${esc(p.href)}">Open project</a>` : '<span class="mono small mute">Managed in DRIVE</span>'}
  </section>`;
  return projects.map(card).join('');
}

function drivePage() {
  return panel('Google Drive sync', `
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
  const st = [['Squads up', `${up}/${S.squads.length || '—'}`, 'accent'], ['Duty open', S.tasks.duty.filter(t => !t.done).length, ''], ['Training open', S.tasks.training.filter(t => !t.done).length, ''],
    ['Updates', S.hosts ? S.hosts.reduce((n, h) => n + (h.updates || 0), 0) : '-', S.hosts && S.hosts.some(h => h.updates) ? 'warn' : ''], ['Blocked · 24h', S.insight && S.insight.ufw && S.insight.ufw.available ? S.insight.ufw.last24.toLocaleString() : '-', '']];
  return `<div class="stats">${st.map(([k, v, c]) => `<div class="stat"><div class="k">${k}</div><div class="v ${c}">${esc(v)}</div></div>`).join('')}</div>`;
}

// The top assistant bar carries a short, page-specific context so answers are grounded in what's on screen.
const PLACEHOLDER = {
  OPS: 'Ask about anything on screen — servers, study, security…',
  SERVERS: 'Ask about host health, load, disk, what to patch…',
  WATCH: "Ask about today's advisories or your security checklist…",
  INTEL: 'Ask about new models or the latest LLM news…',
  INSIGHT: 'Ask about firewall blocks and edge traffic…',
  SQUADS: 'Ask about your agents and gateways…',
  ARSENAL: 'Ask which model fits a task…',
  PRACTICE: 'Ask for a mock-interview follow-up or a hint…',
  DRIVE: 'Ask about disk usage and Drive sync…',
};
function contextFor(page) {
  try {
    if (page === 'SERVERS' && S.hosts) return S.hosts.map(h => `${h.host}: load ${h.load[0].toFixed(2)}, RAM ${gb(h.mem.total - h.mem.free)}/${gb(h.mem.total)}, disk ${h.disk ? gb(h.disk.total - h.disk.free) + '/' + gb(h.disk.total) : '?'}, ${h.updates || 0} pending updates${h.reboot ? ', REBOOT required' : ''}${h.stale ? ', STALE' : ''}`).join('\n');
    if (page === 'WATCH' && S.feeds && S.feeds.watch) return 'Top security advisories right now:\n' + S.feeds.watch.slice(0, 8).map(i => '- ' + i.title + ' (' + i.src + ')').join('\n');
    if (page === 'INTEL' && S.feeds) return 'Newest models: ' + ((S.feeds.models || []).slice(0, 6).map(m => m.name).join(', ')) + '\nLLM news:\n' + ((S.feeds.intel || []).slice(0, 6).map(i => '- ' + i.title).join('\n'));
    if (page === 'INSIGHT' && S.insight && S.insight.ufw && S.insight.ufw.available) return `UFW blocked ${S.insight.ufw.last24} connections in 24h. Top sources: ${(S.insight.ufw.topSources || []).slice(0, 5).map(x => x.k + '(' + x.v + ')').join(', ')}. Most-scanned ports: ${(S.insight.ufw.topPorts || []).slice(0, 5).map(x => x.k).join(', ')}.`;
    if ((page === 'SQUADS' || page === 'OPS') && S.squads.length) return 'Agents/gateways: ' + S.squads.map(a => a.name + '=' + a.status).join(', ');
    if (page === 'ARSENAL' && S.arsenal && S.arsenal.models) return 'Models available via OmniRoute: ' + S.arsenal.models.slice(0, 30).map(m => m.id).join(', ');
  } catch {}
  return '';
}

// render(true) is a background refresh (timers, data arriving). It updates nav and status but leaves the
// page alone while you're typing in it, and never rebuilds the whiteboard, which keeps its own canvas.
function render(bg) {
  renderNav();
  $('#title').textContent = label(S.page);
  $('#sub').textContent = SUB[S.page] || '';
  const V = {
    PRACTICE: () => P.practice(),
    BOARD: () => Board.html(),
    STUDY: () => Learn.html(),
    OPS: () => statsStrip() + `<div class="grid">${P.studyToday()}${P.servers()}${P.lab()}${P.quickActions()}${P.squads()}${P.missions()}${P.tasks('duty', 'Duty · WORK TODAY', 'project', 'Add a work task')}${P.tasks('training', 'Training · SCHOOLWORK', 'course', 'Add an assignment')}${P.drills(false)}${P.watchReminders()}${P.intelFeed(4)}${P.watchFeed(4)}</div>`,
    COMMS: () => `<div class="grid">${P.comms()}</div>`,
    SCRUB: () => `<div class="grid">${P.scrub()}</div>`,
    SQUADS: () => `<div class="grid">${P.squads()}</div>`,
    SERVERS: () => `<div class="grid">${P.servers()}${P.squads()}</div>`,
    AI: () => `<div class="grid">${P.ai()}</div>`,
    ARSENAL: () => `<div class="grid">${P.arsenal()}</div>`,
    MISSIONS: () => `<div class="grid">${P.missions()}</div>`,
    DUTY: () => `<div class="grid">${P.tasks('duty', 'Duty · WORK TODAY', 'project', 'Add a work task')}</div>`,
    TRAINING: () => `<div class="grid">${P.tasks('training', 'Training · SCHOOLWORK', 'course', 'Add an assignment')}</div>`,
    DRILLS: () => `<div class="grid">${P.drills(true)}</div>`,
    WATCH: () => `<div class="grid">${P.watchReminders()}${P.watchFeed(15)}</div>`,
    INTEL: () => `<div class="grid">${P.models()}${P.intelFeed(15)}${P.news(12)}</div>`,
    INSIGHT: () => `<div class="grid">${P.insight()}</div>`,
    PROJECTS: () => `<div class="grid">${projectsPage()}</div>`,
    DRIVE: () => `<div class="grid">${drivePage()}</div>`,
  };
  const view = $('#view'), ae = document.activeElement;
  const typing = bg && ae && view.contains(ae) && /^(INPUT|TEXTAREA|SELECT)$/.test(ae.tagName);
  const keepBoard = S.page === 'BOARD' && S.shown === 'BOARD' && Board.isMounted();
  const keepStudy = S.page === 'STUDY' && S.shown === 'STUDY' && Learn.isMounted();
  const rebuild = !typing && !keepBoard && !keepStudy;
  if (rebuild) {
    if (S.shown === 'BOARD') Board.unmount();
    if (S.shown === 'STUDY') Learn.unmount();
    view.innerHTML = (V[S.page] || V.OPS)();
    S.shown = S.page;
  }
  const ok = S.squads.length && S.squads.every(s => s.status !== 'down' && s.status !== 'error');
  const bad = S.hosts ? S.hosts.filter(h => h.reboot || h.stale) : [];
  const warn = bad.length > 0;
  $('#status').className = 'pill ' + (ok && !warn ? 'ok' : 'warn');
  $('#status').innerHTML = `<span class="dot ${ok && !warn ? 'up' : 'error'}"></span><span>${ok && !warn ? 'All systems nominal' : warn ? esc(bad.map(h => h.host + (h.stale ? ' silent' : ' restart')).join(', ')) : 'Check squads'}</span>`;
  if (rebuild && S.page === 'DRIVE') loadDriveStatus();
  if (S.page === 'BOARD') Board.mount();
  if (S.page === 'STUDY') Learn.mount();
  const hin = $('#hermesIn');
  hin.placeholder = S.page === 'STUDY' ? 'Ask your study coach: "quiz me on BGP path selection", "why does my OSPF neighbor stick in EXSTART?"…' : (PLACEHOLDER[S.page] || 'Ask the OPS assistant (via OmniRoute)…');
  $('#hermesForm label').textContent = S.page === 'STUDY' ? 'COACH' : 'COMMS';
  if (typeof setMicUI === 'function') setMicUI();
  if (typeof voiceOnRender === 'function') voiceOnRender();
}

let saveT;
function save() { clearTimeout(saveT); saveT = setTimeout(() => post('/api/tasks', S.tasks), 400); }
$('#view').addEventListener('change', e => {
  const t = e.target;
  if (t.dataset.k) { S.tasks[t.dataset.k][t.dataset.i].done = t.checked; save(); render(); }
  if (t.dataset.rem != null) { const i = +t.dataset.rem; S.tasks.reminders = t.checked ? [...new Set([...S.tasks.reminders, i])] : S.tasks.reminders.filter(x => x !== i); save(); }
});
$('#view').addEventListener('input', e => {
  const k = e.target.dataset.ans; if (k) { S.tasks.answers[k] = e.target.value; save(); }
  if (e.target.dataset.scrubin != null) { S.scrubTool = S.scrubTool || { input: '', out: null, busy: false, map: null }; S.scrubTool.input = e.target.value; }
});
$('#view').addEventListener('click', e => {
  const t = e.target.closest('button'); if (!t) return;
  if (t.dataset.del) { S.tasks[t.dataset.del].splice(+t.dataset.i, 1); save(); render(); }
  if (t.dataset.go) { goPage(t.dataset.go); }
  if (t.dataset.learn) goStudy(t.dataset.learn);
  if (t.dataset.act === 'feeds') refreshFeeds();
  if (t.dataset.cmlStart) cmlAction(t.dataset.cmlStart, 'start');
  if (t.dataset.cmlStop) cmlAction(t.dataset.cmlStop, 'stop');
  if (t.dataset.aiAct) aiAction(t.dataset.aiUnit, t.dataset.aiAct);
  if (t.dataset.aiLogs) aiLogs(t.dataset.aiLogs);
  if (t.dataset.palette) openPalette();
  if (t.dataset.model != null) { S.model = t.dataset.model || null; S.page = 'COMMS'; render(); $('#hermesIn').focus(); }
  if (t.dataset.drive) syncDrive(t.dataset.drive);
  if (t.dataset.autosync) toggleAutoSync();
  if (t.dataset.scrubrun != null) scrubRun();
  if (t.dataset.scrubclear != null) scrubClear();
  if (t.dataset.scrubcopy != null) scrubCopy();
  if (t.dataset.scrubmap != null) scrubToggleMap();
});
$('#view').addEventListener('submit', e => {
  const f = e.target.closest('form[data-add]'); if (!f) return; e.preventDefault();
  const [tagIn, textIn] = f.querySelectorAll('input[type=text]'); if (!textIn.value.trim()) return;
  const item = { text: textIn.value.trim(), done: false, [f.dataset.tag]: tagIn.value.trim() };
  if (f.elements.high) item.high = f.elements.high.checked;
  S.tasks[f.dataset.add].push(item); if (f.dataset.add === 'duty') S.tasks.duty.sort((a, b) => (a.done - b.done) || (b.high - a.high));
  save(); render(); const again = $(`form[data-add="${f.dataset.add}"] input[type=text]:not(.tag)`); if (again) again.focus();
});
// Send one prompt down whichever channel the current page uses, and return the reply text
// (so voice/conversation mode can read it back). STUDY → coach; everything else → COMMS assistant.
async function sendPrompt(text) {
  text = String(text || '').trim(); if (!text) return '';
  if (S.page === 'STUDY') { if (Learn.busy()) return ''; return (await Learn.ask(text)) || ''; }
  const fromPage = S.page;
  S.chat.push({ me: true, text }); S.page = 'COMMS'; render();
  const r = await post('/api/comms', { prompt: text, model: S.model || 'auto', page: fromPage, context: contextFor(fromPage), scrub: scrubOn(), session: scrubSession() }).catch(err => ({ error: String(err) }));
  const reply = r.error ? 'Error: ' + r.error : (r.reply || '(empty reply)');
  S.chat.push(r.error ? { text: reply } : { text: reply, model: r.model }); render();
  return reply;
}
$('#hermesForm').addEventListener('submit', async e => {
  e.preventDefault(); const v = $('#hermesIn').value.trim(); if (!v) return;
  $('#hermesIn').value = '';
  const reply = await sendPrompt(v);
  afterReply(reply);
});

function clock() { $('#clock').textContent = new Intl.DateTimeFormat('en-US', { timeZone: (S.cfg && S.cfg.tz) || undefined, weekday: 'short', day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZoneName: 'short' }).format(new Date()).toUpperCase(); }
async function load(k, u) { try { S[k] = await get(u); } catch {} render(true); }
async function loadHosts() { try { const j = await get('/api/host'); S.hosts = j && Array.isArray(j.hosts) ? j.hosts : [j]; } catch {} render(true); }

// AI host controller: the VPS agent owns the SSH key; this page only reads snapshots and
// queues action requests through /api/ai/*.
async function loadAi() {
  try { S.ai = await get('/api/ai/status'); }
  catch (e) { S.ai = S.ai || { configured: false, error: String(e.message || e) }; }
  render(true);
}
async function aiAction(unit, action) {
  if (S.aiBusy) return;
  if (action === 'bench' && !confirm(`Benchmark ${unit}? It sends one short prompt to the model and takes up to a minute.`)) return;
  S.aiBusy = unit + ':' + action; S.aiNotice = null; render(true);
  try {
    const r = await post('/api/ai/action', { action, unit });
    if (action === 'bench' && r && r.ok && !r.pending) S.aiBench = r;
    const text = r && r.pending ? r.message || 'Queued for the AI host.'
      : r && r.ok ? `${action} ${action === 'bench' ? 'finished' : 'sent'} · ${unit}`
      : `failed: ${(r && r.error) || 'no answer from the controller agent'}`;
    S.aiNotice = { ok: !!(r && r.ok), text };
  } catch (e) { S.aiNotice = { ok: false, text: String(e.message || e) }; }
  S.aiBusy = null;
  await loadAi();
}
async function aiLogs(unit) {
  if (S.aiBusy) return;
  if (S.aiLogs && S.aiLogs.unit === unit) { S.aiLogs = null; return render(true); }
  S.aiBusy = unit + ':logs'; render(true);
  try {
    const r = await post('/api/ai/action', { action: 'logs', unit, lines: 160 });
    S.aiLogs = r && r.ok && r.text != null ? { unit, text: r.text, source: r.source } : null;
    if (!S.aiLogs) S.aiNotice = { ok: false, text: `logs failed: ${(r && r.error) || 'no answer from the controller agent'}` };
  } catch (e) { S.aiNotice = { ok: false, text: String(e.message || e) }; }
  S.aiBusy = null;
  await loadAi();
}
// bootstrap runs at the end of this file, after the PRACTICE panel is defined; the whiteboard lives in board.js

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

  const stat = panel('Progress', `<div class="meters">
    <div class="mono mute small">${st.seen} of ${st.total} questions seen</div>
    ${Object.entries(st.byDom).map(([k, v]) => `<div class="meter"><span>${esc(v.name)}</span><div class="bar"><i style="width:${v.total ? Math.round(v.seen / v.total * 100) : 0}%"></i></div><span class="mono">${v.seen}/${v.total}</span></div>`).join('')}
    <p class="small mute">Progress is saved on the server — no account, no Google, works from any machine on the tailnet.</p></div>`);

  if (!q && !pr.queue.length) return tools + `<div class="grid">${panel('Practice', `<p class="empty">${S.bank && S.bank.error ? esc(S.bank.error) : 'No questions in this domain yet.'}</p>`)}</div>`;
  if (!q && pr.idx < pr.queue.length) return tools + `<div class="grid">${panel('Practice', '<p class="empty">Loading questions…</p>')}</div>`;

  const chip = q ? `<span class="chip">${esc(prDomainName(q.domain))}</span> <span class="chip">${esc(q.level)}</span> <span class="mono mute small">${esc(q.id)}</span>` : '';
  const pts = q ? `<ul class="list">${(q.points || []).map(p => `<li><span class="grow">${esc(p)}</span></li>`).join('')}</ul>` : '';
  const tips = q && q.tips ? `<p class="small mute" style="margin-top:10px"><strong>Coach note.</strong> ${esc(q.tips)}</p>` : '';
  const rated = `<div class="pbar" style="margin-top:14px"><span class="mono mute small">How did that go?</span>${PR_RATE.map(([k, l]) => `<button class="btn" data-prrate="${k}">${l}</button>`).join('')}</div>`;

  let body = '';
  if (pr.queue.length && pr.idx >= pr.queue.length) {
    body = panel('Session complete', `<p>You worked through ${pr.queue.length} questions.</p><p class="small mute">Hit Shuffle to run another set, or change domain.</p><button class="btn" data-prshuffle>Start another set</button>`);
  } else if (pr.mode === 'flash') {
    body = panel('Flashcard · PRACTICE', `<div class="qtext">${esc(q.q)}</div>${chip}
      ${pr.revealed ? `<div class="reveal">${pts}${tips}</div>${rated}` : `<button class="btn" data-prreveal>Show answer</button>`}`);
  } else if (pr.mode === 'mcq') {
    const right = q.answer;
    body = panel('Quiz · PRACTICE', `<div class="qtext">${esc(q.q)}</div>${chip}
      <div class="choices">${(q.choices || []).map((c, i) => {
        const state = pr.picked == null ? '' : i === right ? ' ok' : i === pr.picked ? ' bad' : '';
        return `<button class="choice${state}" data-prpick="${i}" ${pr.picked != null ? 'disabled' : ''}><b>${'ABCD'[i]}</b> ${esc(c)}</button>`;
      }).join('')}</div>
      ${pr.picked != null ? `<div class="reveal">${pts}${tips}</div>${rated}` : `<p class="small mute">Pick one.</p>`}`);
  } else {
    body = panel('Mock interview · PRACTICE', `<div class="qtext">${esc(q.q)}</div>${chip}
      <p class="small mute">Answer out loud, then get graded feedback — aim for 2–3 minutes. Tap <b>🎤</b> in the top bar to dictate, or <b>🔊</b> for conversation mode: it reads each question and grades you by voice.</p>
      <textarea data-prtext rows="7" placeholder="Type your answer, or tap the mic to dictate…">${esc(pr.text)}</textarea>
      <div class="pbar" style="margin-top:10px"><button class="btn" data-prgrade ${pr.grading ? 'disabled' : ''}>${pr.grading ? 'Grading…' : 'Get feedback'}</button>
      <button class="btn ghost" data-prreveal>Show model answer</button></div>
      ${pr.result ? `<div class="reveal"><div class="score">SCORE ${pr.result.score == null ? '—' : pr.result.score + ' / 10'}</div><pre class="fb">${esc(pr.result.feedback)}</pre></div>` : ''}
      ${pr.revealed && !pr.result ? `<div class="reveal">${pts}${tips}</div>` : ''}
      ${pr.result || pr.revealed ? rated : ''}`);
  }
  return tools + `<div class="grid">${body}${stat}</div>`;
};

/* --- controls for PRACTICE --- */
document.addEventListener('change', e => {
  const t = e.target;
  if (t.dataset.prdomain) { S.pr.domain = t.value; prBuild(true); render(); }
});
document.addEventListener('input', e => {
  if (e.target.dataset.prtext) S.pr.text = e.target.value;
});
document.addEventListener('click', async e => {
  const t = e.target.closest('[data-prmode],[data-prshuffle],[data-prreveal],[data-prrate],[data-prpick],[data-prgrade]');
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
      const r = await post('/api/interview/grade', { qid: q.id, answer: S.pr.text, scrub: scrubOn(), session: scrubSession() });
      S.pr.result = r.error ? { score: null, feedback: 'Error: ' + r.error } : r;
    } catch (err) { S.pr.result = { score: null, feedback: 'Error: ' + String(err) }; }
    S.pr.grading = false; render();
  }
});

/* ============================================================
   VOICE / CONVERSATION MODE  (mic in, spoken replies out — see voice.js)
   ============================================================ */
const VOICE = { convo: false, lastQ: null };
const isMockVoice = () => S.page === 'PRACTICE' && S.pr && S.pr.mode === 'mock';
// --- scrub (redact sensitive data before it leaves for the AI) ---
function scrubSession() { let s; try { s = localStorage.getItem('ops.scrubSession'); } catch {} if (!s) { s = (window.crypto && crypto.randomUUID) ? crypto.randomUUID() : 's' + Math.random().toString(36).slice(2) + Date.now().toString(36); try { localStorage.setItem('ops.scrubSession', s); } catch {} } return s; }
function scrubOn() { try { return localStorage.getItem('ops.scrub') === '1'; } catch { return false; } }
function setScrub(on) { try { localStorage.setItem('ops.scrub', on ? '1' : '0'); } catch {} const b = $('#scrubBtn'); if (b) { b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); b.title = on ? 'Scrub ON — sensitive data is redacted before it reaches the AI' : "Scrub sensitive data before it's sent to the AI"; } }
function setMicUI() {
  const mic = $('#micBtn'), tog = $('#voiceBtn');
  if (mic) { const on = window.Voice && Voice.isListening(); mic.classList.toggle('on', !!on); mic.setAttribute('aria-pressed', String(!!on)); }
  if (tog) { tog.classList.toggle('on', VOICE.convo); tog.setAttribute('aria-pressed', String(VOICE.convo)); }
}
function startListen() {
  if (!(window.Voice && Voice.supported.stt)) return;
  const inp = $('#hermesIn'), mock = isMockVoice();
  if (!mock && inp) inp.value = '';
  Voice.listen({
    oninterim: txt => {
      if (mock) { const ta = document.querySelector('[data-prtext]'); if (ta) ta.value = txt; if (S.pr) S.pr.text = txt; }
      else if (inp) inp.value = txt;
      setMicUI();
    },
    onresult: txt => {
      if (mock) { if (S.pr) { S.pr.text = txt; } render(); if (VOICE.convo) mockAutoGrade(); }
      else { if (inp) inp.value = ''; handleVoicePrompt(txt); }
    },
    onend: () => setMicUI(),
    onerror: msg => { if (inp && !mock) inp.placeholder = 'Mic: ' + msg; setMicUI(); },
  });
  setMicUI();
}
function micTap() {
  if (!(window.Voice && Voice.supported.stt)) return;
  if (Voice.isListening()) { Voice.stopListening(); setMicUI(); return; }
  Voice.cancel(); startListen();
}
async function handleVoicePrompt(txt) { const reply = await sendPrompt(txt); afterReply(reply); }
function afterReply(reply) {
  if (!VOICE.convo || !reply || !window.Voice) return;
  Voice.speak(reply, { onend: () => { if (VOICE.convo && !isMockVoice()) setTimeout(() => { if (VOICE.convo) startListen(); }, 450); } });
}
async function mockAutoGrade() {
  const q = prQ(); if (!q || !S.pr.text.trim()) return;
  S.pr.grading = true; render();
  try { const r = await post('/api/interview/grade', { qid: q.id, answer: S.pr.text, scrub: scrubOn(), session: scrubSession() }); S.pr.result = r.error ? { score: null, feedback: 'Error: ' + r.error } : r; }
  catch (err) { S.pr.result = { score: null, feedback: 'Error: ' + String(err) }; }
  S.pr.grading = false; render();
  if (VOICE.convo && S.pr.result && window.Voice) Voice.speak('Score ' + (S.pr.result.score == null ? '. ' : S.pr.result.score + ' out of 10. ') + S.pr.result.feedback);
}
function toggleConvo() {
  VOICE.convo = !VOICE.convo; setMicUI();
  if (!window.Voice) return;
  if (VOICE.convo) Voice.speak(isMockVoice() ? 'Conversation mode on. Here is your question.' : 'Conversation mode on.', { onend: () => { if (!VOICE.convo) return; if (isMockVoice()) { VOICE.lastQ = null; voiceOnRender(); } else startListen(); } });
  else { Voice.cancel(); Voice.stopListening(); setMicUI(); }
}
// Auto-read a new mock-interview question when conversation mode is on, then open the mic.
function voiceOnRender(force) {
  if (!VOICE.convo || !isMockVoice() || !window.Voice || S.pr.grading) return;
  const q = prQ(); if (!q) return;
  if (!force && VOICE.lastQ === q.id) return;
  VOICE.lastQ = q.id;
  Voice.speak(q.q, { onend: () => { if (VOICE.convo && isMockVoice()) setTimeout(() => { if (VOICE.convo) startListen(); }, 400); } });
}
async function scrubRun() {
  const t = S.scrubTool; if (!t || !t.input.trim()) return;
  t.busy = true; render();
  try { const r = await post('/api/scrub', { text: t.input, session: scrubSession() }); t.out = r; t.map = null; }
  catch (e) { t.out = { clean: 'Error: ' + String(e.message || e), counts: {} }; }
  t.busy = false; render();
}
async function scrubClear() {
  try { await post('/api/scrub/clear', { session: scrubSession() }); } catch {}
  try { localStorage.removeItem('ops.scrubSession'); } catch {}
  S.scrubTool = { input: '', out: null, busy: false, map: null }; render();
}
function scrubCopy() { const t = S.scrubTool; if (t && t.out && navigator.clipboard) navigator.clipboard.writeText(t.out.clean).catch(() => {}); }
async function scrubToggleMap() {
  const t = S.scrubTool; if (!t) return;
  if (t.map) { t.map = null; render(); return; }
  try { const r = await post('/api/scrub/map', { session: scrubSession() }); t.map = r.map || []; } catch { t.map = []; }
  render();
}
function initVoice() {
  const sb = $('#scrubBtn');
  if (sb) { setScrub(scrubOn()); sb.addEventListener('click', () => setScrub(!scrubOn())); }
  if (!window.Voice) return;
  const mic = $('#micBtn'), tog = $('#voiceBtn');
  if (mic && Voice.supported.stt) { mic.classList.remove('hidden'); mic.addEventListener('click', micTap); }
  if (tog && Voice.supported.tts) { tog.classList.remove('hidden'); tog.addEventListener('click', toggleConvo); }
}

(async () => {
  render();
  initVoice();
  await Promise.all([load('cfg', '/api/config'), load('tasks', '/api/tasks')]);
  clock(); setInterval(clock, 30e3);
  loadHosts(); load('squads', '/api/squads'); load('feeds', '/api/feeds'); load('arsenal', '/api/arsenal'); load('insight', '/api/insight');
  load('bank', '/api/interview/bank'); load('progress', '/api/interview/progress');
  loadLearnSummary(); loadCml(); loadAi();
  setInterval(() => { loadHosts(); load('squads', '/api/squads'); }, 30e3);
  setInterval(() => load('insight', '/api/insight'), 120e3);
  setInterval(() => { loadLearnSummary(); loadCml(); }, 60e3);
  setInterval(() => { if (S.page === 'AI') loadAi(); }, 12e3);
})();

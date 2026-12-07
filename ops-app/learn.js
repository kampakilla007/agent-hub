'use strict';
// JSF OPS — Study (v2): content from app/content (ships with the image), progress in DATA/study/learn.json,
// and a study coach that sees your weak spots. Routes: /api/learn/*
const fs = require('fs');
const fsp = fs.promises;
const path = require('path');
const cml = require('./cml');

const CONTENT = path.join(__dirname, 'content');
const SAFE_ID = /^[a-z0-9][a-z0-9-]{0,80}$/;
let INDEX = null, LABS = null;

function loadIndex() {
  if (!INDEX) { try { INDEX = JSON.parse(fs.readFileSync(path.join(CONTENT, 'study', 'index.json'), 'utf8')); } catch { INDEX = { books: [] }; } }
  return INDEX;
}
function loadLabs() {
  if (!LABS) { try { LABS = JSON.parse(fs.readFileSync(path.join(CONTENT, 'labs.json'), 'utf8')); } catch { LABS = { version: 0, topologies: [], labs: [] }; } }
  return LABS;
}
async function readJSON(file, fallback) { try { return JSON.parse(await fsp.readFile(file, 'utf8')); } catch { return fallback; } }
async function writeAtomic(file, obj) {
  await fsp.mkdir(path.dirname(file), { recursive: true });
  const tmp = file + '.tmp';
  await fsp.writeFile(tmp, JSON.stringify(obj));
  await fsp.rename(tmp, file);
}
const emptyState = () => ({ version: 1, settings: { focus: 'encor', newPerDay: 15 }, srs: {}, diag: {}, chapters: {}, labs: {}, days: {} });
const isObj = v => v && typeof v === 'object' && !Array.isArray(v);

function cleanState(b) {
  const s = emptyState();
  if (!isObj(b)) return s;
  if (isObj(b.settings)) s.settings = { focus: ['encor', 'enarsi'].includes(b.settings.focus) ? b.settings.focus : 'encor', newPerDay: Math.max(0, Math.min(100, Number(b.settings.newPerDay) || 15)) };
  for (const k of ['srs', 'diag', 'chapters', 'labs', 'days']) {
    if (!isObj(b[k])) continue;
    for (const [id, v] of Object.entries(b[k])) if (/^[\w.-]{1,100}$/.test(id) && isObj(v)) s[k][id] = v;
  }
  for (const c of Object.values(s.chapters)) if (typeof c.notes === 'string') c.notes = c.notes.slice(0, 20000);
  for (const l of Object.values(s.labs)) {
    if (Array.isArray(l.runs)) l.runs = l.runs.slice(-50).map(r => ({ at: String(r.at || '').slice(0, 30), result: ['nailed', 'struggled', 'failed'].includes(r.result) ? r.result : 'struggled', minutes: Math.min(600, Number(r.minutes) || 0), note: String(r.note || '').slice(0, 2000), graded: !!r.graded }));
    if (Array.isArray(l.grades)) l.grades = l.grades.slice(-20).map(g => ({ at: String(g.at || '').slice(0, 30), verdict: ['PASS', 'PARTIAL', 'FAIL'].includes(g.verdict) ? g.verdict : 'PARTIAL', variant: String(g.variant || '').slice(0, 20), model: String(g.model || '').slice(0, 80), title: String(g.title || '').slice(0, 120), text: String(g.text || '').slice(0, 8000) }));
  }
  return s;
}

/* ---------- mastery: same rules as the browser (learn-ui.js) ---------- */
function chapterMastery(ch, st) {
  if (!ch.cards.length) return null;
  let sum = 0, seen = 0;
  for (const c of ch.cards) {
    const r = st.srs[c.id]; if (!r) continue;
    seen++; sum += Math.min(1, (r.i || 0) / 21) / (1 + 0.5 * (r.l || 0));
  }
  const parts = [];   // cards only count once a fair share of the chapter has been seen (≥30%), same as learn-ui.js
  if (seen >= Math.ceil(ch.cards.length * 0.3)) parts.push([sum / ch.cards.length, 0.6]);
  const d = st.diag[ch.id]; if (d && typeof d.score === 'number') parts.push([d.score, 0.25]);
  const runs = Object.entries(st.labs).filter(([id]) => id.startsWith(ch.id + '-')).flatMap(([, l]) => l.runs || []);
  if (runs.length) parts.push([{ nailed: 1, struggled: 0.5, failed: 0 }[runs[runs.length - 1].result] ?? 0.5, 0.15]);
  if (!parts.length) return null;
  const w = parts.reduce((a, [, x]) => a + x, 0);
  return parts.reduce((a, [v, x]) => a + v * x, 0) / w;
}
const strip = h => String(h || '').replace(/<[^>]+>/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/\s+/g, ' ').trim();

async function coachContext(st, chapterId, labId) {
  const idx = loadIndex();
  const all = idx.books.flatMap(b => b.chapters.map(c => ({ ...c, book: b.short })));
  const lines = [];
  const focus = idx.books.find(b => b.id === st.settings.focus);
  lines.push(`Current exam focus: ${focus ? focus.short + ' ' + focus.exam : 'ENCOR 350-401'}.`);
  const scored = all.filter(c => !c.mergedInto).map(c => ({ c, m: chapterMastery(c, st) })).filter(x => x.m != null).sort((a, b) => a.m - b.m);
  if (scored.length) lines.push('Weakest chapters (mastery 0-100): ' + scored.slice(0, 8).map(x => `${x.c.book} ch${x.c.num} ${x.c.title} ${Math.round(x.m * 100)}`).join('; ') + '.');
  else lines.push('No diagnostic or review data yet.');
  const cardsById = new Map(all.flatMap(c => c.cards.map(k => [k.id, { ...k, ch: c }])));
  const missed = Object.entries(st.srs).filter(([, r]) => (r.l || 0) > 0).sort((a, b) => String(b[1].t || '').localeCompare(String(a[1].t || ''))).slice(0, 12)
    .map(([id, r]) => cardsById.get(id) && { k: cardsById.get(id), l: r.l }).filter(Boolean);
  if (missed.length) lines.push('Recently missed flashcards:\n' + missed.map(x => `- [${x.k.ch.book} ch${x.k.ch.num}, missed ${x.l}x] ${x.k.q} => ${x.k.a.slice(0, 260)}`).join('\n'));
  const runs = Object.entries(st.labs).flatMap(([id, l]) => (l.runs || []).map(r => ({ id, ...r }))).sort((a, b) => b.at.localeCompare(a.at)).slice(0, 5);
  if (runs.length) lines.push('Recent CML lab results:\n' + runs.map(r => `- ${r.id}: ${r.result}${r.note ? ' (' + r.note.slice(0, 200) + ')' : ''}`).join('\n'));
  const ch = chapterId && all.find(c => c.id === chapterId);
  if (ch) {
    const file = await readJSON(path.join(CONTENT, 'study', 'ch', (ch.mergedInto || ch.id) + '.json'), null);
    lines.push(`The learner is looking at ${ch.book} chapter ${ch.num}: ${ch.title} (book pages ${ch.pages.join('-')}). Sections: ${ch.sections.join(' | ')}.`);
    if (file && file.quick) lines.push('Their quick-reference notes for this chapter (excerpt):\n' + strip(file.quick).slice(0, 5000));
  }
  const lab = labId && loadLabs().labs.find(l => l.id === labId);
  if (lab) {
    lines.push(`The learner is working CML lab "${lab.title}" (${lab.kind}). Objective: ${lab.objective}. Tasks: ${(lab.tasks || []).join(' / ')}.`);
    if (lab.breakfix) lines.push(`Break/fix details (DO NOT reveal the root cause or fix unless the learner explicitly gives up or asks for the answer; give the next hint instead): symptom: ${lab.breakfix.symptom}; hints: ${(lab.breakfix.hints || []).join(' | ')}; root cause: ${lab.breakfix.root_cause}.`);
  }
  return lines.join('\n\n');
}
const COACH = [
  'You are a CCIE-level study coach for a network engineer with 10 years of experience who is preparing for Cisco CCNP ENCOR (350-401) and ENARSI (300-410) and wants true expert depth, not just a pass.',
  'Use the learner data below to target weak spots. Be direct and concise; skip basics they obviously know.',
  'When quizzing, ask ONE question at a time and wait for the answer, then grade it in one or two lines and follow up deeper (why, what breaks, which show command proves it).',
  'Prefer scenario and troubleshooting questions over definitions. Use correct IOS / IOS-XE syntax and real show-command output. If you are unsure of a detail, say so rather than guess.',
  'For labs, act like a senior engineer pairing with them: Socratic hints, one at a time, pointing to the next show command to run.',
].join(' ');

function labBrief(lab) {
  const L = [`Lab: "${lab.title}" (${lab.kind}; ${lab.book} ${(lab.chapters || []).join(',')}).`, `Objective: ${lab.objective}`];
  if ((lab.tasks || []).length) L.push('Required tasks:\n' + lab.tasks.map((t, i) => `${i + 1}. ${t}`).join('\n'));
  if ((lab.solution || []).length) L.push('Expected key configuration (reference solution):\n' + lab.solution.join('\n'));
  if ((lab.verify || []).length) L.push('Verification the learner should be able to pass:\n' + lab.verify.map(v => `- ${v.cmd} => ${v.expect}`).join('\n'));
  if (lab.breakfix) L.push(`This is a break/fix. Symptom: ${lab.breakfix.symptom}. Root cause (for YOUR grading only): ${lab.breakfix.root_cause}. Correct fix: ${(lab.breakfix.fix || []).join(' ; ')}.`);
  return L.join('\n\n');
}
const GRADER = [
  'You are grading a CCNP lab attempt by reading the LIVE device configurations pulled read-only from CML. The configs below are ground truth; do not invent lines that are not shown.',
  'Compare the running configs against the objective, required tasks, and reference solution.',
  'Start with one line: "Verdict: PASS", "Verdict: PARTIAL", or "Verdict: FAIL". Then a short per-task checklist — ✓ for what is correctly present (cite the exact config line or device), ✗ for what is missing or wrong (name the device and what is absent).',
  'Be precise and use correct IOS / IOS-XE syntax. For each ✗, give the next diagnostic step or a pointed hint — NOT the full fix — unless the learner explicitly asks for the answer, in which case give the exact commands.',
  'Keep it tight: no praise padding, no restating the whole objective. If a node config could not be read, note it and grade what you can.',
].join(' ');

const variantFor = lab => (['build', 'baseline', 'eigrp', 'bgp'].includes(lab.base) ? lab.base : 'baseline');
const FOUND = { baseline: 'the base IGP / reachability foundation', eigrp: 'a working classic EIGRP AS 100 dual-stack IGP', bgp: 'OSPF plus a full BGP fabric (AS 65001 with an R1 route-reflector and eBGP to the ISP R6)' };
const parseVerdict = t => { const m = String(t || '').match(/verdict:\s*(pass|partial|fail)/i); return m ? m[1].toUpperCase() : null; };
// Which reference-solution commands are present in the live configs (whitespace/case-insensitive).
// Solution entries look like "R3: router bgp 65001 / neighbor 1.1.1.1 update-source Loopback0":
// a device prefix plus one or more commands joined by " / ". Expand to one check per command.
const normLine = s => String(s).replace(/\s+/g, ' ').trim().toLowerCase();
function coverage(lab, configs) {
  const hay = '\n' + configs.map(c => normLine(c.config || '')).join('\n') + '\n';
  const out = [];
  for (const raw of (lab.solution || [])) {
    const t = String(raw).trim();
    if (!t || t.startsWith('!') || t.startsWith('#')) continue;
    const pm = t.match(/^([A-Za-z][\w./-]{0,15}):\s*(.+)$/);     // leading "R3:" / "SW1:" / "edge1:"
    const dev = pm ? pm[1] : '', rest = pm ? pm[2] : t;
    for (const cmd of rest.split(/\s+\/\s+/).map(s => s.trim()).filter(Boolean)) {
      const n = normLine(cmd);
      if (n.length <= 2) continue;
      out.push({ line: (dev ? dev + ': ' : '') + cmd, present: hay.includes(n) });
    }
  }
  return out;
}

module.exports = async function handleLearn(req, res, url, { send, body, DATA, llm, scrub }) {
  const p = url.pathname;
  const stateFile = path.join(DATA, 'study', 'learn.json');
  const SC = scrub || { text: t => t, restore: t => t };

  if (p === '/api/learn/index') return send(res, 200, loadIndex());
  if (p === '/api/learn/labs') return send(res, 200, loadLabs());
  if (p.startsWith('/api/learn/ch/') || p.startsWith('/api/learn/ref/')) {
    const kind = p.startsWith('/api/learn/ch/') ? 'ch' : 'ref';
    const id = decodeURIComponent(p.slice(`/api/learn/${kind}/`.length));
    if (!SAFE_ID.test(id)) return send(res, 400, { error: 'bad id' });
    const j = await readJSON(path.join(CONTENT, 'study', kind, id + '.json'), null);
    return j ? send(res, 200, j) : send(res, 404, { error: 'not found' });
  }
  if (p === '/api/learn/state') {
    if (req.method === 'PUT' || req.method === 'POST') {
      const s = cleanState(await body(req, 4e6));
      s.updatedAt = new Date().toISOString();
      await writeAtomic(stateFile, s);
      return send(res, 200, { ok: true, updatedAt: s.updatedAt });
    }
    return send(res, 200, await readJSON(stateFile, emptyState()));
  }
  if (p === '/api/learn/coach' && req.method === 'POST') {
    try {
      const b = await body(req);
      const st = cleanState(await readJSON(stateFile, emptyState()));
      const sc = !!b.scrub, sess = b.session;
      const scol = t => (sc ? SC.text(t, sess) : t);
      const ctx = await coachContext(st, typeof b.chapterId === 'string' ? b.chapterId : '', typeof b.labId === 'string' ? b.labId : '');
      const hist = (Array.isArray(b.history) ? b.history : []).slice(-12)
        .filter(m => m && (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string')
        .map(m => ({ role: m.role, content: scol(m.content.slice(0, 6000)) }));
      let sys = COACH + '\n\n--- LEARNER DATA ---\n' + ctx;
      if (sc) sys += '\n\nNote: sensitive values the learner pasted are shown as stable tokens like [PUB-IP-1]/[PRIV-IP-2]/[SECRET-1]/[HOST-1]; reuse the same token in your reply and never ask what a token stands for.';
      const messages = [{ role: 'system', content: sys }, ...hist, { role: 'user', content: scol(String(b.message || '').slice(0, 6000)) }];
      const out = await llm(messages, b.model);
      if (sc && out && out.reply) out.reply = SC.restore(out.reply, sess);
      return send(res, 200, out);
    } catch (e) { return send(res, 502, { error: String(e.message || e) }); }
  }
  if (p === '/api/learn/grade' && req.method === 'POST') {
    try {
      const b = await body(req);
      const lab = loadLabs().labs.find(l => l.id === b.labId);
      if (!lab) return send(res, 400, { error: 'unknown lab' });
      if (!cml.configured()) return send(res, 503, { error: 'CML is not configured on the server' });
      const variant = variantFor(lab);
      const g = await cml.gatherConfigs(lab.topology, variant);
      if (g.error) return send(res, 502, { error: g.error });
      if (!g.running) return send(res, 409, { error: 'lab not running', cmlLabId: g.labId, cmlTitle: g.title, state: g.state, variant });
      const cfgText = g.configs.map(c => `### ${c.label} (${c.state})\n${c.error ? '[config unavailable: ' + c.error + ']' : c.config.slice(0, 7000)}`).join('\n\n');
      const want = String(b.message || '').trim();
      const ask = want || 'Grade my work on this lab against the objective and tasks. Tell me what is correct and what still needs fixing.';
      const startNote = variant === 'build'
        ? 'The learner started from a BARE build lab (addressing/ports only), so every required feature below must have been added by them.'
        : `The learner started from a prebuilt foundation where ${FOUND[variant] || 'the baseline'} was already present; grade only the feature this lab adds or fixes on top of it, and do not credit or fault the pre-existing foundation itself.`;
      const messages = [
        { role: 'system', content: GRADER + '\n\n' + startNote + '\n\n--- LAB ---\n' + labBrief(lab) + '\n\n--- LIVE DEVICE CONFIGS (read-only from CML) ---\n' + cfgText.slice(0, 90000) },
        { role: 'user', content: ask.slice(0, 2000) },
      ];
      const out = await llm(messages, b.model);
      return send(res, 200, { ...out, verdict: parseVerdict(out.reply), variant, cmlLabId: g.labId, cmlTitle: g.title });
    } catch (e) { return send(res, 502, { error: String(e.message || e) }); }
  }
  // Read-only config gap view: the learner's live device configs + which reference-solution lines are present.
  if (p === '/api/learn/configs' && req.method === 'POST') {
    try {
      const b = await body(req);
      const lab = loadLabs().labs.find(l => l.id === b.labId);
      if (!lab) return send(res, 400, { error: 'unknown lab' });
      if (!cml.configured()) return send(res, 503, { error: 'CML is not configured on the server' });
      const variant = variantFor(lab);
      const g = await cml.gatherConfigs(lab.topology, variant);
      if (g.error) return send(res, 502, { error: g.error });
      if (!g.running) return send(res, 409, { error: 'lab not running', cmlLabId: g.labId, cmlTitle: g.title, state: g.state, variant });
      const nodes = g.configs.map(c => ({ label: c.label, state: c.state, config: c.error ? '[config unavailable: ' + c.error + ']' : String(c.config).slice(0, 16000) }));
      return send(res, 200, { nodes, coverage: coverage(lab, g.configs), variant, cmlLabId: g.labId, cmlTitle: g.title });
    } catch (e) { return send(res, 502, { error: String(e.message || e) }); }
  }
  return send(res, 404, { error: 'not found' });
};

'use strict';
// JSF OPS — CML control (read-mostly). Authenticates to the CML API with CML_USER/CML_PASS,
// lists/starts/stops ONLY labs titled "JSF OPS …", reads node states and device configs for grading.
// Never pushes device configuration. CML's cert is self-signed/expired on a trusted lab net, so TLS
// verification is disabled for this host only.
const https = require('https');

const BASE = (process.env.CML_URL || '').replace(/\/$/, '');
const USER = process.env.CML_USER || '';
const PASS = process.env.CML_PASS || '';
const PREFIX = 'JSF OPS';
const LAB_ID = /^[a-f0-9-]{36}$/i;

let token = null, tokenAt = 0;

// Idle auto-stop: leave a JSF lab running and it stops itself after this many minutes without activity
// (a start, a node poll, or a config/grade read all count as activity). 0 disables. Only JSF labs.
const IDLE_MIN = Math.max(0, Number(process.env.CML_IDLE_STOP_MIN || 120));
const IDLE_MS = IDLE_MIN * 60e3;
const activity = new Map();                 // lab id -> last-activity epoch ms
const touch = id => { if (id) activity.set(id, Date.now()); };

function raw(method, apiPath, { bodyObj, tk, ms = 8000 } = {}) {
  return new Promise((resolve, reject) => {
    const data = bodyObj != null ? JSON.stringify(bodyObj) : null;
    const req = https.request(BASE + '/api/v0' + apiPath, {
      method, rejectUnauthorized: false, timeout: ms,
      headers: { 'Content-Type': 'application/json', ...(tk ? { Authorization: 'Bearer ' + tk } : {}), ...(data ? { 'Content-Length': Buffer.byteLength(data) } : {}) },
    }, res => {
      let s = ''; res.on('data', c => s += c); res.on('end', () => { let j; try { j = s ? JSON.parse(s) : null; } catch { j = s; } resolve({ code: res.statusCode, j }); });
    });
    req.on('error', reject); req.on('timeout', () => req.destroy(new Error('timeout')));
    if (data) req.write(data); req.end();
  });
}
async function auth(force) {
  if (!BASE || !USER || !PASS) throw new Error('CML credentials not configured');
  if (!force && token && Date.now() - tokenAt < 50 * 60e3) return token;
  const { code, j } = await raw('POST', '/authenticate', { bodyObj: { username: USER, password: PASS } });
  if (code !== 200) throw new Error('CML authentication failed (' + code + ')');
  token = String(j).replace(/^"|"$/g, ''); tokenAt = Date.now(); return token;
}
async function api(method, apiPath, bodyObj) {
  let tk = await auth();
  let r = await raw(method, apiPath, { bodyObj, tk });
  if (r.code === 401 || r.code === 403) { tk = await auth(true); r = await raw(method, apiPath, { bodyObj, tk }); }
  if (r.code >= 400) throw new Error(method + ' ' + apiPath + ' -> ' + r.code);
  return r.j;
}
async function labMeta(id) { const d = await api('GET', '/labs/' + id); return { title: d.lab_title || d.title || '', state: d.state, nodes: d.node_count }; }
function isJsf(t) { return typeof t === 'string' && t.startsWith(PREFIX); }

let jsfCache = { at: 0, list: [] };   // {id,title} of our labs; titles don't change, so refresh rarely
async function jsfList() {
  if (Date.now() - jsfCache.at < 5 * 60e3 && jsfCache.list.length) return jsfCache.list;
  const ids = await api('GET', '/labs');
  const list = [];
  for (const id of Array.isArray(ids) ? ids : []) {
    try { const m = await labMeta(id); if (isJsf(m.title)) list.push({ id, title: m.title }); } catch {}
  }
  jsfCache = { at: Date.now(), list };
  return list;
}
async function jsfLabs() {
  const list = await jsfList();
  const out = [];
  for (const { id, title } of list) { try { const m = await labMeta(id); out.push({ id, title, state: m.state, nodes: m.nodes }); } catch {} }
  return out.sort((a, b) => a.title.localeCompare(b.title));
}
async function nodeStates(id) {
  const ns = await api('GET', '/labs/' + id + '/nodes?data=true');
  const a = Array.isArray(ns) ? ns : Object.values(ns || {});
  return a.map(n => ({ id: n.id, label: n.label, state: n.state })).sort((x, y) => x.label.localeCompare(y.label));
}

// --- helpers for the study coach (read-only config grading) ---
const TOPO_FRAG = { 'core-routing': 'Core Routing', 'campus-switching': 'Campus Switching', 'services-edge': 'Services Edge' };
async function labForTopology(topology, variant = 'baseline') {
  const frag = TOPO_FRAG[topology]; if (!frag) return null;
  const list = await jsfList();
  const want = frag + ' (' + variant + ')';
  return list.find(l => l.title.includes(want)) || list.find(l => l.title.includes(frag)) || null;
}
// Pull the running configs of every node in the CML lab for a study topology/variant. Read-only.
async function gatherConfigs(topology, variant = 'baseline') {
  const lab = await labForTopology(topology, variant);
  if (!lab) return { error: 'no CML lab found for topology "' + topology + '" (' + variant + ')' };
  touch(lab.id);
  const meta = await labMeta(lab.id);
  const running = ['BOOTED', 'STARTED'].includes(meta.state);
  const nodes = await nodeStates(lab.id);
  const configs = [];
  if (running) {
    for (const n of nodes) {
      try {
        await api('PUT', '/labs/' + lab.id + '/nodes/' + n.id + '/extract_configs').catch(() => {});
        const c = await api('GET', '/labs/' + lab.id + '/nodes/' + n.id + '/config');
        configs.push({ label: n.label, state: n.state, config: (typeof c === 'string' ? c : JSON.stringify(c)) });
      } catch (e) { configs.push({ label: n.label, state: n.state, error: String(e.message || e) }); }
    }
  }
  return { labId: lab.id, title: lab.title, state: meta.state, running, nodes: nodes.map(n => ({ label: n.label, state: n.state })), configs };
}

// Stop any JSF lab that has been running without activity for longer than IDLE_MS. A lab seen
// running for the first time gets one full idle window of grace. Never touches non-JSF labs.
async function idleSweep() {
  if (!(BASE && USER && PASS) || !IDLE_MS) return;
  let labs;
  try { labs = await jsfLabs(); } catch { return; }
  const now = Date.now();
  for (const l of labs) {
    const running = ['BOOTED', 'STARTED', 'QUEUED'].includes(l.state);
    if (!running) { activity.delete(l.id); continue; }
    const last = activity.get(l.id);
    if (last == null) { activity.set(l.id, now); continue; }   // first sighting = grace
    if (now - last > IDLE_MS) {
      try { await api('PUT', '/labs/' + l.id + '/stop'); activity.delete(l.id); console.log('CML idle auto-stop:', l.title); } catch (e) { console.error('CML idle stop failed:', String(e.message || e)); }
    }
  }
}

module.exports = async function handleCml(req, res, url, { send }) {
  const p = url.pathname;
  const configured = !!(BASE && USER && PASS);

  if (p === '/api/cml/status') {
    if (!BASE) return send(res, 200, { configured: false, reachable: false, reason: 'local network only — CML_URL not set on the VPS', url: 'https://10.10.40.10/' });
    try { const r = await raw('GET', '/system_information', { ms: 4000 }); return send(res, 200, { configured, reachable: r.code === 200, authed: configured, version: r.j && r.j.version, ready: !!(r.j && r.j.ready), idleStopMin: IDLE_MIN, url: BASE + '/' }); }
    catch { return send(res, 200, { configured, reachable: false, reason: 'not reachable', url: BASE + '/' }); }
  }
  if (!configured) return send(res, 503, { error: 'CML credentials are not configured on the server' });

  try {
    if (p === '/api/cml/labs') return send(res, 200, { labs: await jsfLabs() });

    const m = p.match(/^\/api\/cml\/lab\/([^/]+)\/(start|stop|nodes|config)$/);
    if (m) {
      const id = m[1], action = m[2];
      if (!LAB_ID.test(id)) return send(res, 400, { error: 'bad lab id' });
      const meta = await labMeta(id);
      if (!isJsf(meta.title)) return send(res, 403, { error: 'refusing to act on a lab not owned by JSF OPS' });

      if (action === 'start') { if (req.method !== 'POST') return send(res, 405, { error: 'POST only' }); await api('PUT', '/labs/' + id + '/start'); touch(id); return send(res, 200, { ok: true }); }
      if (action === 'stop') { if (req.method !== 'POST') return send(res, 405, { error: 'POST only' }); await api('PUT', '/labs/' + id + '/stop'); activity.delete(id); return send(res, 200, { ok: true }); }
      if (action === 'nodes') { touch(id); return send(res, 200, { state: meta.state, nodes: await nodeStates(id) }); }
      if (action === 'config') {   // read-only device config, for coach grading
        const nid = url.searchParams.get('node');
        if (!LAB_ID.test(nid || '')) return send(res, 400, { error: 'node id required' });
        touch(id);
        await api('PUT', '/labs/' + id + '/nodes/' + nid + '/extract_configs').catch(() => {});
        const c = await api('GET', '/labs/' + id + '/nodes/' + nid + '/config');
        return send(res, 200, { config: (typeof c === 'string' ? c : JSON.stringify(c)).slice(0, 20000) });
      }
    }
    return send(res, 404, { error: 'not found' });
  } catch (e) { return send(res, 502, { error: String(e.message || e) }); }
};
module.exports.configured = () => !!(BASE && USER && PASS);
module.exports.labForTopology = labForTopology;
module.exports.gatherConfigs = gatherConfigs;

// Idle-stop watchdog: runs in the background on the VPS so a lab left running (even with the
// browser closed) still stops itself. Only active when CML is configured and IDLE_MIN > 0.
if (BASE && USER && PASS && IDLE_MS) {
  const t = setInterval(() => { idleSweep().catch(() => {}); }, 2 * 60e3);
  if (t.unref) t.unref();
  console.log('CML idle auto-stop armed:', IDLE_MIN, 'min');
}

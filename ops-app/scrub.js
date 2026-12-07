'use strict';
// JSF OPS — outbound sanitizer. Replaces sensitive values in user-authored text with stable,
// REVERSIBLE tokens before the text is sent to the external LLM, and restores the originals in the
// reply the user sees. Public vs private IPs get the same mask style but distinct labels so the
// structure stays readable. The token<->original map lives ONLY in server memory, per session, and
// is cleared on demand or after the session goes idle. Nothing is ever written to disk (it never
// touches DATA or .env).

const SESS = new Map();                 // id -> { map:Map(token->orig), rev:Map(orig->token), seq:{}, at }
const TTL_MS = 2 * 60 * 60e3;           // idle sessions expire after 2h
const MAX_SESS = 80, MAX_TOKENS = 20000, MAX_TEXT = 200000;

const CATS = ['PRIV-IP', 'PUB-IP', 'IP6', 'SECRET', 'HASH', 'KEY', 'SNMP', 'USER', 'EMAIL', 'DOMAIN', 'MAC', 'HOST', 'INFO'];
const TOKEN_RE = new RegExp('\\[(?:' + CATS.join('|') + ')-\\d+\\]', 'g');

const normId = id => (/^[A-Za-z0-9_-]{6,64}$/.test(String(id || '')) ? String(id) : 'default');
function getSess(id) {
  id = normId(id);
  let s = SESS.get(id);
  if (!s) {
    s = { map: new Map(), rev: new Map(), seq: {}, at: Date.now() };
    SESS.set(id, s);
    if (SESS.size > MAX_SESS) { let old = null, ot = Infinity; for (const [k, v] of SESS) if (v.at < ot) { ot = v.at; old = k; } if (old) SESS.delete(old); }
  }
  s.at = Date.now();
  return s;
}
function sweep() { const now = Date.now(); for (const [k, v] of SESS) if (now - v.at > TTL_MS) SESS.delete(k); }
function token(s, cat, original) {
  if (s.rev.has(original)) return s.rev.get(original);
  if (s.map.size >= MAX_TOKENS) return '[' + cat + '-X]';          // safety cap — never fall back to the original
  const n = (s.seq[cat] = (s.seq[cat] || 0) + 1);
  const t = '[' + cat + '-' + n + ']';
  s.map.set(t, original); s.rev.set(original, t);
  return t;
}

/* ---- IPv4 helpers: skip subnet masks / wildcards / multicast / reserved, classify private vs public ---- */
const MASKS = new Set(); for (let i = 0; i <= 32; i++) MASKS.add(i === 0 ? 0 : (0xFFFFFFFF << (32 - i)) >>> 0);
const WILDS = new Set([...MASKS].map(m => (~m) >>> 0));
function ip4class(ip) {
  const o = ip.split('.').map(Number);
  if (o.length !== 4 || o.some(x => !Number.isInteger(x) || x < 0 || x > 255)) return null;
  const int = (((o[0] << 24) >>> 0) + (o[1] << 16) + (o[2] << 8) + o[3]) >>> 0;
  if (MASKS.has(int) || WILDS.has(int)) return null;               // 255.255.255.0, 0.0.0.255, etc.
  if (o[0] === 0 || o[0] >= 224) return null;                      // this-network, multicast, reserved
  const [a, b] = o;
  const priv = a === 10 || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || a === 127 || (a === 169 && b === 254) || (a === 100 && b >= 64 && b <= 127);
  return priv ? 'PRIV-IP' : 'PUB-IP';
}
function ip6class(ip) {
  const h = ip.toLowerCase();
  if (h === '::' || h === '::1') return h === '::' ? null : 'IP6';
  if (h.startsWith('ff')) return null;                             // multicast
  return 'IP6';                                                    // fe80/fc/fd and global all masked, same label
}

// Apply every rule in order; each unique original always maps to the same token within a session.
function scrubObj(text, id) {
  text = String(text || '').slice(0, MAX_TEXT);
  const s = getSess(id);
  const counts = {};
  const bump = c => { counts[c] = (counts[c] || 0) + 1; };
  const tok = (cat, val) => { const t = token(s, cat, val); bump(cat); return t; };

  // 1. PEM private keys / certs
  text = text.replace(/-----BEGIN [^-]+-----[\s\S]*?-----END [^-]+-----/g, m => tok('KEY', m));
  // 2. credentials anchored on a keyword (keeps the keyword, masks the value incl. a leading type digit)
  text = text.replace(/\b(password|secret|passphrase|pre-shared-key|key-string|auth|priv|md5)\b([ \t]+(?:\d+[ \t]+)?)(\S+)/ig, (m, kw, mid, val) => kw + mid + tok('SECRET', val));
  // 3. standalone Cisco/Unix hashes ($1$, $6$, $8$, $9$ …) not caught above
  text = text.replace(/\$\d[a-z]?\$[^\s"']+/ig, m => tok('HASH', m));
  // 4. SNMP community, then location/contact free text
  text = text.replace(/\b(snmp-server\s+community)[ \t]+(\S+)/ig, (m, kw, val) => kw + ' ' + tok('SNMP', val));
  text = text.replace(/\b(snmp-server\s+(?:location|contact))[ \t]+(.+)$/img, (m, kw, val) => kw + ' ' + tok('INFO', val.trim()));
  // 5. usernames
  text = text.replace(/\b(username|user-name|aaa\s+user)[ \t]+(\S+)/ig, (m, kw, val) => kw + ' ' + tok('USER', val));
  // 6. emails
  text = text.replace(/\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/ig, m => tok('EMAIL', m));
  // 7. domain name command
  text = text.replace(/\b(ip\s+domain[- ]name)[ \t]+(\S+)/ig, (m, kw, val) => kw + ' ' + tok('DOMAIN', val));
  // 8. MAC addresses (before IPv6 so they aren't mistaken for it)
  text = text.replace(/\b[0-9a-f]{4}\.[0-9a-f]{4}\.[0-9a-f]{4}\b/ig, m => tok('MAC', m));
  text = text.replace(/\b(?:[0-9a-f]{2}:){5}[0-9a-f]{2}\b/ig, m => tok('MAC', m));
  // 9. IPv6 (handles :: compression; trailing-group branches ordered before the ends-with-:: branch)
  text = text.replace(/(?:[0-9a-f]{1,4}:){7}[0-9a-f]{1,4}|(?:[0-9a-f]{1,4}:){1,6}:[0-9a-f]{1,4}|(?:[0-9a-f]{1,4}:){1,5}(?::[0-9a-f]{1,4}){1,2}|(?:[0-9a-f]{1,4}:){1,4}(?::[0-9a-f]{1,4}){1,3}|(?:[0-9a-f]{1,4}:){1,3}(?::[0-9a-f]{1,4}){1,4}|(?:[0-9a-f]{1,4}:){1,2}(?::[0-9a-f]{1,4}){1,5}|[0-9a-f]{1,4}:(?::[0-9a-f]{1,4}){1,6}|::(?:[0-9a-f]{1,4}:){0,6}[0-9a-f]{1,4}|(?:[0-9a-f]{1,4}:){1,7}:/ig, m => { const c = ip6class(m); return c ? tok(c, m) : m; });
  // 10. IPv4 (public and private masked with distinct labels; masks/multicast left intact)
  text = text.replace(/\b(?:\d{1,3}\.){3}\d{1,3}\b/g, m => { const c = ip4class(m); return c ? tok(c, m) : m; });
  // 11. hostname command
  text = text.replace(/^([ \t]*hostname[ \t]+)(\S+)/img, (m, kw, val) => kw + tok('HOST', val));

  return { text, counts, total: Object.values(counts).reduce((a, b) => a + b, 0) };
}
const scrubText = (text, id) => scrubObj(text, id).text;
function restoreText(text, id) {
  const s = SESS.get(normId(id)); if (!s) return String(text || '');
  return String(text || '').replace(TOKEN_RE, m => (s.map.has(m) ? s.map.get(m) : m));
}
function clearSession(id) { return SESS.delete(normId(id)); }
function dumpMap(id) {                       // token -> original, for the user's OWN review on their screen
  const s = SESS.get(normId(id)); if (!s) return [];
  return [...s.map.entries()].map(([token, original]) => ({ token, original }));
}

module.exports = async function handleScrub(req, res, url, { send, body }) {
  sweep();
  const p = url.pathname;
  if (p === '/api/scrub' && req.method === 'POST') {
    const b = await body(req, 2e6);
    const r = scrubObj(String(b.text || ''), b.session);
    return send(res, 200, { clean: r.text, counts: r.counts, total: r.total });
  }
  if (p === '/api/scrub/restore' && req.method === 'POST') {
    const b = await body(req, 2e6);
    return send(res, 200, { text: restoreText(String(b.text || ''), b.session) });
  }
  if (p === '/api/scrub/map' && req.method === 'POST') {
    const b = await body(req);
    return send(res, 200, { map: dumpMap(b.session) });
  }
  if (p === '/api/scrub/clear' && req.method === 'POST') {
    const b = await body(req);
    return send(res, 200, { ok: true, cleared: clearSession(b.session) });
  }
  return send(res, 404, { error: 'not found' });
};
module.exports.scrubText = scrubText;
module.exports.scrubObj = scrubObj;
module.exports.restoreText = restoreText;
module.exports.clearSession = clearSession;

'use strict';
/* JSF OPS — Whiteboard
   Infinite canvas with sticky notes, freehand pen, boxes, ellipses, arrows that stick to shapes,
   lines and text. Boards autosave to the VPS through PUT /api/boards/<name>.
   Boards made by the old whiteboard (path/line/arrow/rect/ellipse/text objects) open unchanged. */
(() => {
  const BG = '#0f1317';
  const LEGACY_BG = '#12171f';               // old board background; old eraser strokes used it
  const ACCENT = '#3ddc97';
  const NOTE_INK = '#1d2126';
  const FONT = 'Inter, ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif';
  const COLORS = ['#e8ebef', '#3ddc97', '#6cb6ff', '#b794f6', '#f472b6', '#f47174', '#f2b84b', '#7c8591'];
  const NOTE_COLORS = ['#fde68a', '#bbf7d0', '#bfdbfe', '#fbcfe8', '#fed7aa', '#ddd6fe'];
  const WIDTHS = [[2, 'S'], [4, 'M'], [7, 'L'], [12, 'XL']];
  const SIZES = [[16, 'S'], [24, 'M'], [36, 'L'], [56, 'XL']];
  const STROKED = new Set(['path', 'rect', 'ellipse', 'arrow', 'line', 'text']);
  const WIDTHED = new Set(['path', 'rect', 'ellipse', 'arrow', 'line']);
  const BINDABLE = new Set(['rect', 'ellipse', 'note', 'text']);
  const LABELLED = new Set(['rect', 'ellipse', 'note']);
  const KNOWN = new Set(['path', 'rect', 'ellipse', 'arrow', 'line', 'text', 'note']);
  const SAFE_NAME = /^[a-z0-9][a-z0-9._-]{0,63}$/i;

  const I = {
    select: 'M6 3l12 7.5-5.2 1.3L10.5 17z',
    hand: 'M8 12.5V5.8a1.4 1.4 0 0 1 2.8 0V11M10.8 10.5V4.4a1.4 1.4 0 0 1 2.8 0v6.1M13.6 10.8V5.8a1.4 1.4 0 0 1 2.8 0v5.7M16.4 11.2V8.6a1.4 1.4 0 0 1 2.8 0V15a6 6 0 0 1-6 6h-1.3a6 6 0 0 1-4.7-2.3l-3-3.8a1.4 1.4 0 0 1 2.1-1.8L8 14.6',
    pen: 'M4 20l1-4L16.5 4.5a2.1 2.1 0 0 1 3 3L8 19zM14.5 6.5l3 3',
    note: 'M5 4h14v10l-6 6H5zM13 20v-6h6',
    rect: 'M6 5h12a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2z',
    ellipse: 'M12 5c4.4 0 8 3.1 8 7s-3.6 7-8 7-8-3.1-8-7 3.6-7 8-7z',
    arrow: 'M5 19L19 5M10 5h9v9',
    line: 'M5 19L19 5',
    text: 'M5 7V5h14v2M12 5v14M9 19h6',
    eraser: 'M8 20h12M4.7 15.3l9.6-9.6a2 2 0 0 1 2.8 0l2.2 2.2a2 2 0 0 1 0 2.8L11 19H8.4zM9.5 10.5l5 5',
    undo: 'M9 14L4 9l5-5M4 9h10.5a5.5 5.5 0 0 1 0 11H11',
    redo: 'M15 14l5-5-5-5M20 9H9.5a5.5 5.5 0 0 0 0 11H13',
    plus: 'M12 5v14M5 12h14', minus: 'M5 12h14',
    fit: 'M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5',
    full: 'M9 4H4v5M15 4h5v5M9 20H4v-5M15 20h5v-5',
    png: 'M12 4v11M7 10l5 5 5-5M5 20h14',
    trash: 'M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3',
    front: 'M8 8h12v12H8zM4 16V4h12', back: 'M4 4h12v12H4zM20 8v12H8',
    newb: 'M12 5v14M5 12h14',
  };
  const ico = (d, s = 18) => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`;
  const TOOLS = [
    ['select', 'V', 'Select & move'], ['hand', 'H', 'Pan (or hold Space)'], null,
    ['note', 'N', 'Sticky note'], ['pen', 'P', 'Freehand pen'], ['rect', 'R', 'Box'], ['ellipse', 'O', 'Ellipse'],
    ['arrow', 'A', 'Arrow (snaps to shapes)'], ['line', 'L', 'Line'], ['text', 'T', 'Text'], null,
    ['eraser', 'E', 'Eraser'],
  ];
  const KEYS = Object.fromEntries(TOOLS.filter(Boolean).map(([t, k]) => [k.toLowerCase(), t]));

  const B = {
    boards: [], listed: false, name: null, title: '', objects: [], ready: false, failed: '',
    cam: { x: 0, y: 0, z: 1 }, tool: 'select',
    color: COLORS[0], noteColor: NOTE_COLORS[0], width: 4, fill: false, size: 24,
    sel: new Set(), undo: [], redo: [], pending: null,
    ver: 0, savedVer: 0, saving: false, saveErr: false, saveT: null,
    el: null, stage: null, cv: null, ctx: null, ta: null, ro: null, dpr: 1, W: 0, H: 0,
    drag: null, draft: null, editing: null, space: false, pointers: new Map(), mouse: null, hoverBind: null,
    clip: null, raf: 0,
  };

  /* ---------- small helpers ---------- */
  const h = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const uid = () => Math.random().toString(36).slice(2, 10);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const r1 = v => Math.round(v * 10) / 10;
  const q = s => B.el && B.el.querySelector(s);
  const find = id => B.objects.find(o => o.id === id);
  const index = () => new Map(B.objects.map(o => [o.id, o]));
  const hexA = (hex, a) => { const m = /^#([0-9a-f]{6})$/i.exec(hex || ''); if (!m) return hex; const n = parseInt(m[1], 16); return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`; };
  const toWorld = (sx, sy) => [sx / B.cam.z + B.cam.x, sy / B.cam.z + B.cam.y];
  const toScreen = (wx, wy) => [(wx - B.cam.x) * B.cam.z, (wy - B.cam.y) * B.cam.z];
  const strip = (k, v) => (k && k[0] === '_') ? undefined : v;
  const snapshot = () => JSON.stringify(B.objects, strip);
  const mctx = document.createElement('canvas').getContext('2d');

  /* ---------- history ---------- */
  function begin() { if (B.pending == null) B.pending = snapshot(); }
  function commit() {
    if (B.pending == null) return;
    const now = snapshot();
    if (now !== B.pending) { B.undo.push(B.pending); if (B.undo.length > 100) B.undo.shift(); B.redo.length = 0; changed(); }
    B.pending = null;
  }
  function rollback() { if (B.pending != null) { B.objects = JSON.parse(B.pending); B.pending = null; } }
  function changed() { B.ver++; scheduleSave(); paintChrome(); }
  function undo() { finishEdit(); if (!B.undo.length) return; B.redo.push(snapshot()); B.objects = JSON.parse(B.undo.pop()); pruneSel(); changed(); queue(); }
  function redo() { finishEdit(); if (!B.redo.length) return; B.undo.push(snapshot()); B.objects = JSON.parse(B.redo.pop()); pruneSel(); changed(); queue(); }
  function pruneSel() { for (const id of [...B.sel]) if (!find(id)) B.sel.delete(id); renderStyle(); }

  /* ---------- geometry ---------- */
  function textSize(o) {
    const k = o.text + '|' + o.size;
    if (o._m && o._m.k === k) return o._m;
    mctx.font = `500 ${o.size || 24}px ${FONT}`;
    const lines = String(o.text || '').split('\n');
    const w = Math.max(o.size * 0.6, ...lines.map(l => mctx.measureText(l).width));
    o._m = { k, w, h: lines.length * (o.size || 24) * 1.3, lines };
    return o._m;
  }
  function pathBounds(o) {
    if (o._b) return o._b;
    const p = o.points || [];
    let x1 = Infinity, y1 = Infinity, x2 = -Infinity, y2 = -Infinity;
    for (const [x, y] of p) { if (x < x1) x1 = x; if (y < y1) y1 = y; if (x > x2) x2 = x; if (y > y2) y2 = y; }
    const pad = (o.width || 2) / 2;
    o._b = p.length ? { x: x1 - pad, y: y1 - pad, w: x2 - x1 + pad * 2, h: y2 - y1 + pad * 2 } : { x: 0, y: 0, w: 0, h: 0 };
    return o._b;
  }
  function bounds(o, idx) {
    switch (o.type) {
      case 'rect': case 'ellipse': return { x: Math.min(o.x1, o.x2), y: Math.min(o.y1, o.y2), w: Math.abs(o.x2 - o.x1), h: Math.abs(o.y2 - o.y1) };
      case 'note': return { x: o.x, y: o.y, w: o.w, h: o.h };
      case 'text': { const m = textSize(o); return { x: o.x, y: o.y, w: m.w, h: m.h }; }
      case 'path': return pathBounds(o);
      case 'line': case 'arrow': {
        const [a, b] = ends(o, idx || index());
        return { x: Math.min(a[0], b[0]), y: Math.min(a[1], b[1]), w: Math.abs(b[0] - a[0]), h: Math.abs(b[1] - a[1]) };
      }
    }
    return null;
  }
  const center = o => { const b = bounds(o); return [b.x + b.w / 2, b.y + b.h / 2]; };
  function edgePoint(o, t) {
    const b = bounds(o), cx = b.x + b.w / 2, cy = b.y + b.h / 2;
    const dx = t[0] - cx, dy = t[1] - cy, len = Math.hypot(dx, dy);
    if (!len) return [cx, cy];
    let s;
    if (o.type === 'ellipse') s = 1 / Math.sqrt((dx / (b.w / 2 || 1)) ** 2 + (dy / (b.h / 2 || 1)) ** 2);
    else s = Math.min(dx ? (b.w / 2) / Math.abs(dx) : Infinity, dy ? (b.h / 2) / Math.abs(dy) : Infinity);
    const gap = 7;
    return [cx + dx * s + dx / len * gap, cy + dy * s + dy / len * gap];
  }
  function ends(o, idx) {
    const A = o.from && idx.get(o.from), Z = o.to && idx.get(o.to);
    let a = [o.x1, o.y1], b = [o.x2, o.y2];
    const ca = A ? center(A) : a, cb = Z ? center(Z) : b;
    if (A && A !== Z) a = edgePoint(A, cb);
    if (Z && A !== Z) b = edgePoint(Z, ca);
    return [a, b];
  }
  function segDist(p, a, b) {
    const dx = b[0] - a[0], dy = b[1] - a[1], l2 = dx * dx + dy * dy;
    const t = l2 ? clamp(((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / l2, 0, 1) : 0;
    return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy);
  }
  const inBox = (b, p, pad = 0) => p[0] >= b.x - pad && p[0] <= b.x + b.w + pad && p[1] >= b.y - pad && p[1] <= b.y + b.h + pad;
  function insideShape(o, p) {
    const b = bounds(o);
    if (o.type === 'ellipse') { const rx = b.w / 2 || 1, ry = b.h / 2 || 1; return ((p[0] - b.x - rx) / rx) ** 2 + ((p[1] - b.y - ry) / ry) ** 2 <= 1; }
    return inBox(b, p);
  }
  function strictHit(o, p, tol, idx) {
    const w = (o.width || 2) / 2 + tol;
    switch (o.type) {
      case 'note': case 'text': return inBox(bounds(o), p, tol / 2);
      case 'rect': {
        const b = bounds(o);
        if (o.fill || o.text) return inBox(b, p, w);
        return inBox(b, p, w) && !inBox({ x: b.x + w, y: b.y + w, w: b.w - 2 * w, h: b.h - 2 * w }, p);
      }
      case 'ellipse': {
        const b = bounds(o), rx = b.w / 2 || 1, ry = b.h / 2 || 1;
        const d = Math.sqrt(((p[0] - b.x - rx) / rx) ** 2 + ((p[1] - b.y - ry) / ry) ** 2);
        return (o.fill || o.text) ? d <= 1 + w / Math.min(rx, ry) : Math.abs(d - 1) * Math.min(rx, ry) <= w;
      }
      case 'path': {
        if (o.color === LEGACY_BG || !inBox(pathBounds(o), p, w)) return false;   // old eraser strokes are background
        const pts = o.points || [];
        if (pts.length === 1) return Math.hypot(p[0] - pts[0][0], p[1] - pts[0][1]) <= w;
        for (let i = 1; i < pts.length; i++) if (segDist(p, pts[i - 1], pts[i]) <= w) return true;
        return false;
      }
      case 'line': case 'arrow': { const [a, b] = ends(o, idx); return segDist(p, a, b) <= w + 2 / B.cam.z; }
    }
    return false;
  }
  function hitAt(p, interior = true) {
    const tol = 6 / B.cam.z, idx = index();
    for (let i = B.objects.length - 1; i >= 0; i--) if (strictHit(B.objects[i], p, tol, idx)) return B.objects[i];
    if (interior) for (let i = B.objects.length - 1; i >= 0; i--) { const o = B.objects[i]; if ((o.type === 'rect' || o.type === 'ellipse') && insideShape(o, p)) return o; }
    return null;
  }
  function bindAt(p, self) {
    for (let i = B.objects.length - 1; i >= 0; i--) {
      const o = B.objects[i];
      if (o === self || !BINDABLE.has(o.type)) continue;
      if (o.type === 'ellipse' ? insideShape(o, p) : inBox(bounds(o), p, 4 / B.cam.z)) return o;
    }
    return null;
  }
  function simplify(pts, eps) {   // Ramer–Douglas–Peucker
    if (pts.length < 3) return pts;
    const keep = new Uint8Array(pts.length); keep[0] = keep[pts.length - 1] = 1;
    const stack = [[0, pts.length - 1]];
    while (stack.length) {
      const [s, e] = stack.pop(); let md = 0, mi = -1;
      for (let i = s + 1; i < e; i++) { const d = segDist(pts[i], pts[s], pts[e]); if (d > md) { md = d; mi = i; } }
      if (md > eps && mi > 0) { keep[mi] = 1; stack.push([s, mi], [mi, e]); }
    }
    return pts.filter((_, i) => keep[i]);
  }

  /* ---------- text layout ---------- */
  function wrap(c, text, maxW) {
    const out = [];
    for (const para of String(text || '').split('\n')) {
      let line = '';
      for (const word of para.split(/(\s+)/)) {
        if (!word) continue;
        const test = line + word;
        if (c.measureText(test).width <= maxW || !line.trim()) {
          if (c.measureText(test).width > maxW && !/\s/.test(word)) {   // a single word wider than the box
            let chunk = line;
            for (const ch of word) { if (c.measureText(chunk + ch).width > maxW && chunk.trim()) { out.push(chunk); chunk = ch; } else chunk += ch; }
            line = chunk;
          } else line = test;
        } else { out.push(line.trimEnd()); line = /\s/.test(word) ? '' : word; }
      }
      out.push(line.trimEnd());
    }
    return out;
  }
  const layouts = new WeakMap();
  function labelLayout(o) {   // fit label text inside a note / box / ellipse by shrinking the font
    const b = bounds(o), note = o.type === 'note';
    const pad = note ? 14 : 10;
    const iw = Math.max(10, (o.type === 'ellipse' ? b.w * 0.72 : b.w) - pad * 2);
    const ih = Math.max(10, (o.type === 'ellipse' ? b.h * 0.72 : b.h) - pad * 2);
    const key = `${o.text}|${iw}|${ih}`;
    const hit = layouts.get(o); if (hit && hit.key === key) { hit.b = b; return hit; }
    let fs = note ? 20 : 18, lines = [];
    for (; fs >= 10; fs--) { mctx.font = `500 ${fs}px ${FONT}`; lines = wrap(mctx, o.text, iw); if (lines.length * fs * 1.3 <= ih) break; }
    fs = Math.max(fs, 10);
    const res = { key, fs, lines, pad, iw, ih, b };
    layouts.set(o, res);
    return res;
  }

  /* ---------- drawing ---------- */
  function queue() { if (!B.raf) B.raf = requestAnimationFrame(() => { B.raf = 0; draw(); }); }
  function drawGrid(c) {
    const z = B.cam.z;
    let step = 24; while (step * z < 14) step *= 2;
    const s = step * z;
    const ox = ((-B.cam.x * z) % s + s) % s, oy = ((-B.cam.y * z) % s + s) % s;
    c.fillStyle = 'rgba(255,255,255,0.075)';
    const d = z > 0.5 ? 1.6 : 1.2;
    for (let x = ox; x < B.W; x += s) for (let y = oy; y < B.H; y += s) c.fillRect(x - d / 2, y - d / 2, d, d);
  }
  function rounded(c, x, y, w, h, r) {
    c.beginPath();
    if (c.roundRect) c.roundRect(x, y, w, h, Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2)); else c.rect(x, y, w, h);
  }
  function drawLabel(c, o, color) {
    if (!o.text || (B.editing && B.editing.id === o.id)) return;
    const L = labelLayout(o), b = L.b, lh = L.fs * 1.3;
    c.fillStyle = color; c.font = `500 ${L.fs}px ${FONT}`; c.textBaseline = 'top';
    if (o.type === 'note') {
      c.textAlign = 'left';
      L.lines.forEach((ln, i) => c.fillText(ln, b.x + L.pad, b.y + L.pad + i * lh));
    } else {
      c.textAlign = 'center';
      const top = b.y + b.h / 2 - (L.lines.length * lh) / 2 + L.fs * 0.08;
      L.lines.forEach((ln, i) => c.fillText(ln, b.x + b.w / 2, top + i * lh));
    }
    c.textAlign = 'left';
  }
  function drawArrowHead(c, a, b, w, color) {
    const ang = Math.atan2(b[1] - a[1], b[0] - a[0]), s = Math.max(11, w * 3.4);
    c.fillStyle = color; c.beginPath();
    c.moveTo(b[0], b[1]);
    c.lineTo(b[0] - s * Math.cos(ang - 0.45), b[1] - s * Math.sin(ang - 0.45));
    c.lineTo(b[0] - s * 0.72 * Math.cos(ang), b[1] - s * 0.72 * Math.sin(ang));
    c.lineTo(b[0] - s * Math.cos(ang + 0.45), b[1] - s * Math.sin(ang + 0.45));
    c.closePath(); c.fill();
  }
  function drawObj(c, o, idx) {
    const color = o.color === LEGACY_BG ? BG : (o.color || COLORS[0]);
    c.save();
    c.lineCap = 'round'; c.lineJoin = 'round'; c.strokeStyle = color; c.lineWidth = o.width || 2;
    switch (o.type) {
      case 'path': {
        const p = o.points || []; if (!p.length) break;
        if (p.length === 1) { c.fillStyle = color; c.beginPath(); c.arc(p[0][0], p[0][1], (o.width || 2) / 2, 0, Math.PI * 2); c.fill(); break; }
        c.beginPath(); c.moveTo(p[0][0], p[0][1]);
        for (let i = 1; i < p.length - 1; i++) c.quadraticCurveTo(p[i][0], p[i][1], (p[i][0] + p[i + 1][0]) / 2, (p[i][1] + p[i + 1][1]) / 2);
        c.lineTo(p[p.length - 1][0], p[p.length - 1][1]); c.stroke();
        break;
      }
      case 'rect': case 'ellipse': {
        const b = bounds(o);
        if (o.type === 'rect') rounded(c, b.x, b.y, b.w, b.h, 8);
        else { c.beginPath(); c.ellipse(b.x + b.w / 2, b.y + b.h / 2, b.w / 2, b.h / 2, 0, 0, Math.PI * 2); }
        if (o.fill) { c.fillStyle = hexA(color, 0.16); c.fill(); }
        c.stroke();
        drawLabel(c, o, color === BG ? COLORS[0] : (o.fill ? '#f3f5f7' : color));
        break;
      }
      case 'note': {
        c.shadowColor = 'rgba(0,0,0,0.38)'; c.shadowBlur = 14; c.shadowOffsetY = 4;
        rounded(c, o.x, o.y, o.w, o.h, 6); c.fillStyle = o.fill || NOTE_COLORS[0]; c.fill();
        c.shadowColor = 'transparent';
        c.fillStyle = 'rgba(0,0,0,0.06)'; c.fillRect(o.x, o.y, o.w, 7);  // tape strip
        drawLabel(c, o, NOTE_INK);
        break;
      }
      case 'line': case 'arrow': {
        const [a, b] = ends(o, idx);
        let tip = b;
        if (o.type === 'arrow') { const len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, back = Math.min(len, Math.max(11, (o.width || 2) * 3.4) * 0.6); tip = [b[0] - (b[0] - a[0]) / len * back, b[1] - (b[1] - a[1]) / len * back]; }
        c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(tip[0], tip[1]); c.stroke();
        if (o.type === 'arrow') drawArrowHead(c, a, b, o.width || 2, color);
        break;
      }
      case 'text': {
        if (B.editing && B.editing.id === o.id) break;
        const m = textSize(o);
        c.fillStyle = color; c.font = `500 ${o.size || 24}px ${FONT}`; c.textBaseline = 'top';
        m.lines.forEach((ln, i) => c.fillText(ln, o.x, o.y + i * (o.size || 24) * 1.3 + (o.size || 24) * 0.08));
        break;
      }
    }
    c.restore();
  }
  function handlesFor(o, idx) {
    if (o.type === 'line' || o.type === 'arrow') { const [a, b] = ends(o, idx); return [{ k: 'end', i: 0, x: a[0], y: a[1] }, { k: 'end', i: 1, x: b[0], y: b[1] }]; }
    if (!['rect', 'ellipse', 'note', 'text'].includes(o.type)) return [];
    const b = bounds(o, idx), p = 5 / B.cam.z;
    return [['nw', b.x - p, b.y - p], ['ne', b.x + b.w + p, b.y - p], ['sw', b.x - p, b.y + b.h + p], ['se', b.x + b.w + p, b.y + b.h + p]].map(([c, x, y]) => ({ k: 'resize', c, x, y }));
  }
  function draw() {
    const c = B.ctx; if (!c) return;
    const z = B.cam.z, idx = index();
    c.setTransform(B.dpr, 0, 0, B.dpr, 0, 0);
    c.fillStyle = BG; c.fillRect(0, 0, B.W, B.H);
    drawGrid(c);
    c.setTransform(B.dpr * z, 0, 0, B.dpr * z, -B.cam.x * z * B.dpr, -B.cam.y * z * B.dpr);
    for (const o of B.objects) drawObj(c, o, idx);
    if (B.draft) drawObj(c, B.draft, idx);

    // overlays: bind target, selection, handles, marquee, eraser cursor
    c.lineWidth = 1.5 / z;
    if (B.hoverBind) { const b = bounds(B.hoverBind, idx); c.strokeStyle = hexA(ACCENT, 0.9); c.setLineDash([5 / z, 4 / z]); rounded(c, b.x - 6 / z, b.y - 6 / z, b.w + 12 / z, b.h + 12 / z, 10 / z); c.stroke(); c.setLineDash([]); }
    const sel = [...B.sel].map(id => idx.get(id)).filter(Boolean);
    c.strokeStyle = ACCENT;
    for (const o of sel) {
      if (o.type === 'line' || o.type === 'arrow') continue;
      const b = bounds(o, idx), p = 5 / z;
      c.strokeRect(b.x - p, b.y - p, b.w + 2 * p, b.h + 2 * p);
    }
    if (sel.length > 1) {
      let u = null;
      for (const o of sel) { const b = bounds(o, idx); u = u ? { x1: Math.min(u.x1, b.x), y1: Math.min(u.y1, b.y), x2: Math.max(u.x2, b.x + b.w), y2: Math.max(u.y2, b.y + b.h) } : { x1: b.x, y1: b.y, x2: b.x + b.w, y2: b.y + b.h }; }
      c.setLineDash([6 / z, 5 / z]); c.strokeStyle = hexA(ACCENT, 0.6); const p = 12 / z;
      c.strokeRect(u.x1 - p, u.y1 - p, u.x2 - u.x1 + 2 * p, u.y2 - u.y1 + 2 * p); c.setLineDash([]);
    }
    if (sel.length === 1 && !B.editing) {
      for (const hd of handlesFor(sel[0], idx)) {
        c.fillStyle = BG; c.strokeStyle = ACCENT; c.lineWidth = 1.5 / z; c.beginPath();
        if (hd.k === 'end') c.arc(hd.x, hd.y, 5 / z, 0, Math.PI * 2); else c.rect(hd.x - 4.5 / z, hd.y - 4.5 / z, 9 / z, 9 / z);
        c.fill(); c.stroke();
      }
    }
    if (B.drag && B.drag.kind === 'marquee') {
      const d = B.drag; c.fillStyle = hexA(ACCENT, 0.07); c.strokeStyle = hexA(ACCENT, 0.7); c.lineWidth = 1 / z;
      c.fillRect(Math.min(d.a[0], d.b[0]), Math.min(d.a[1], d.b[1]), Math.abs(d.b[0] - d.a[0]), Math.abs(d.b[1] - d.a[1]));
      c.strokeRect(Math.min(d.a[0], d.b[0]), Math.min(d.a[1], d.b[1]), Math.abs(d.b[0] - d.a[0]), Math.abs(d.b[1] - d.a[1]));
    }
    if (B.tool === 'eraser' && B.mouse) {
      c.strokeStyle = 'rgba(255,255,255,0.55)'; c.lineWidth = 1 / z; c.beginPath(); c.arc(B.mouse[0], B.mouse[1], 9 / z, 0, Math.PI * 2); c.stroke();
    }
    placeEditor();
    const empty = q('.wb-empty'); if (empty) empty.hidden = !B.ready || B.objects.length > 0 || !!B.draft || !!B.editing;
  }

  /* ---------- camera ---------- */
  function zoomAt(sx, sy, nz) {
    nz = clamp(nz, 0.1, 4);
    const [wx, wy] = toWorld(sx, sy);
    B.cam.z = nz; B.cam.x = wx - sx / nz; B.cam.y = wy - sy / nz;
    queue(); paintZoom();
  }
  function contentBounds() {
    const idx = index(); let u = null;
    for (const o of B.objects) { const b = bounds(o, idx); if (!b) continue; u = u ? { x1: Math.min(u.x1, b.x), y1: Math.min(u.y1, b.y), x2: Math.max(u.x2, b.x + b.w), y2: Math.max(u.y2, b.y + b.h) } : { x1: b.x, y1: b.y, x2: b.x + b.w, y2: b.y + b.h }; }
    return u;
  }
  function fit(maxZ = 1.25) {
    const u = contentBounds();
    if (!u || !B.W) { B.cam = { x: -B.W / 2, y: -B.H / 2, z: 1 }; queue(); paintZoom(); return; }
    const pad = 80, w = u.x2 - u.x1 || 1, hgt = u.y2 - u.y1 || 1;
    const z = clamp(Math.min((B.W - pad * 2) / w, (B.H - pad * 2) / hgt, maxZ), 0.1, 4);
    B.cam = { z, x: (u.x1 + u.x2) / 2 - B.W / 2 / z, y: (u.y1 + u.y2) / 2 - B.H / 2 / z };
    queue(); paintZoom();
  }

  /* ---------- object operations ---------- */
  function translate(o, orig, dx, dy) {
    if (o.type === 'note' || o.type === 'text') { o.x = orig.x + dx; o.y = orig.y + dy; }
    else if (o.type === 'path') { o.points = orig.points.map(([x, y]) => [x + dx, y + dy]); o._b = null; }
    else { o.x1 = orig.x1 + dx; o.y1 = orig.y1 + dy; o.x2 = orig.x2 + dx; o.y2 = orig.y2 + dy; }
  }
  function freeBindings(ids) {   // arrows pointing at removed objects keep their current position
    const idx = index();
    for (const o of B.objects) {
      if ((o.type !== 'arrow' && o.type !== 'line') || ids.has(o.id)) continue;
      if ((o.from && ids.has(o.from)) || (o.to && ids.has(o.to))) {
        const [a, b] = ends(o, idx);
        if (o.from && ids.has(o.from)) { o.x1 = a[0]; o.y1 = a[1]; delete o.from; }
        if (o.to && ids.has(o.to)) { o.x2 = b[0]; o.y2 = b[1]; delete o.to; }
      }
    }
  }
  function removeIds(ids) { freeBindings(ids); B.objects = B.objects.filter(o => !ids.has(o.id)); for (const id of ids) B.sel.delete(id); }
  function deleteSel() { if (!B.sel.size) return; begin(); removeIds(new Set(B.sel)); commit(); renderStyle(); queue(); }
  function cloneSet(list, off) {
    const map = new Map(list.map(o => [o.id, uid()])), idx = index();
    return list.map(src => {
      const o = JSON.parse(JSON.stringify(src, strip)); o.id = map.get(src.id);
      if (o.type === 'arrow' || o.type === 'line') {
        const [a, b] = idx.has(src.id) ? ends(src, idx) : [[o.x1, o.y1], [o.x2, o.y2]];
        if (o.from) { if (map.has(o.from)) o.from = map.get(o.from); else { delete o.from; o.x1 = a[0]; o.y1 = a[1]; } }
        if (o.to) { if (map.has(o.to)) o.to = map.get(o.to); else { delete o.to; o.x2 = b[0]; o.y2 = b[1]; } }
      }
      translate(o, JSON.parse(JSON.stringify(o)), off, off);
      return o;
    });
  }
  function duplicate(list) {
    if (!list.length) return;
    begin(); const copies = cloneSet(list, 24); B.objects.push(...copies); B.sel = new Set(copies.map(o => o.id)); commit(); renderStyle(); queue();
  }
  function selected() { return B.objects.filter(o => B.sel.has(o.id)); }
  function restack(front) {
    if (!B.sel.size) return; begin();
    const s = B.objects.filter(o => B.sel.has(o.id)), rest = B.objects.filter(o => !B.sel.has(o.id));
    B.objects = front ? rest.concat(s) : s.concat(rest); commit(); queue();
  }
  function syncArrows() {   // keep x1..y2 equal to the drawn position, so the file reads well without the bindings
    const idx = index();
    for (const o of B.objects) if ((o.type === 'arrow' || o.type === 'line') && (o.from || o.to)) { const [a, b] = ends(o, idx); o.x1 = a[0]; o.y1 = a[1]; o.x2 = b[0]; o.y2 = b[1]; }
  }

  /* ---------- text editor ---------- */
  function edit(o) {
    if (!o || !(LABELLED.has(o.type) || o.type === 'text')) return;
    if (B.editing && B.editing.id === o.id) return;
    finishEdit(); begin();
    B.editing = { id: o.id };
    B.sel = new Set([o.id]); renderStyle();
    const ta = B.ta; ta.hidden = false; ta.value = o.text || '';
    ta.dataset.kind = o.type;
    placeEditor(); queue();
    setTimeout(() => { ta.focus(); ta.setSelectionRange(ta.value.length, ta.value.length); }, 0);
  }
  function placeEditor() {
    const e = B.editing, ta = B.ta; if (!e || !ta) return;
    const o = find(e.id); if (!o) { finishEdit(); return; }
    const z = B.cam.z, s = ta.style;
    if (o.type === 'text') {
      const m = textSize(o), [sx, sy] = toScreen(o.x, o.y);
      s.left = sx + 'px'; s.top = sy + 'px'; s.fontSize = (o.size * z) + 'px'; s.color = o.color === LEGACY_BG ? BG : o.color;
      s.textAlign = 'left'; s.padding = '0'; s.width = Math.max(60, m.w * z + o.size * z) + 'px';
      s.height = '0px'; s.height = Math.max(o.size * 1.3 * z, ta.scrollHeight) + 'px';
      return;
    }
    const L = labelLayout(o), b = L.b, [sx, sy] = toScreen(b.x, b.y);
    s.fontSize = (L.fs * z) + 'px';
    s.color = o.type === 'note' ? NOTE_INK : (o.fill ? '#f3f5f7' : (o.color === LEGACY_BG ? COLORS[0] : o.color));
    if (o.type === 'note') {
      s.textAlign = 'left'; s.left = sx + 'px'; s.top = sy + 'px'; s.width = (b.w * z) + 'px'; s.height = (b.h * z) + 'px'; s.padding = (L.pad * z) + 'px';
    } else {
      const iw = L.iw * z, ih = L.ih * z;
      s.textAlign = 'center'; s.padding = '0'; s.width = iw + 'px';
      s.left = (sx + (b.w * z - iw) / 2) + 'px';
      s.height = '0px'; const th = Math.min(ih, Math.max(L.fs * 1.3 * z, ta.scrollHeight)); s.height = th + 'px';
      s.top = (sy + (b.h * z - th) / 2) + 'px';
    }
  }
  function finishEdit() {
    const e = B.editing; if (!e) return;
    B.editing = null;
    const o = find(e.id);
    if (o) {
      o.text = B.ta.value.replace(/\s+$/, '').slice(0, 2000); o._m = null;
      if (o.type === 'text' && !o.text.trim()) removeIds(new Set([o.id]));
    }
    B.ta.hidden = true; B.ta.blur();
    commit(); renderStyle(); queue();
  }

  /* ---------- pointer input ---------- */
  function localPt(e) { const r = B.cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; }
  function setCursor(cur) { if (B.cv && B.cv.style.cursor !== cur) B.cv.style.cursor = cur; }
  function toolCursor() {
    if (B.space || B.tool === 'hand') return 'grab';
    return { select: 'default', pen: 'crosshair', rect: 'crosshair', ellipse: 'crosshair', arrow: 'crosshair', line: 'crosshair', note: 'copy', text: 'text', eraser: 'none' }[B.tool] || 'default';
  }
  function handleAt(p) {
    if (B.sel.size !== 1) return null;
    const o = find([...B.sel][0]); if (!o) return null;
    const r = 8 / B.cam.z;
    for (const hd of handlesFor(o, index())) if (Math.hypot(p[0] - hd.x, p[1] - hd.y) <= r) return { ...hd, o };
    return null;
  }
  const RESIZE_CUR = { nw: 'nwse-resize', se: 'nwse-resize', ne: 'nesw-resize', sw: 'nesw-resize' };

  function onDown(e) {
    if (!B.ready) return;
    e.preventDefault();
    B.cv.setPointerCapture(e.pointerId);
    const sp = localPt(e);
    B.pointers.set(e.pointerId, sp);
    if (B.pointers.size === 2) {   // two fingers: pinch-zoom and pan, abandon whatever the first finger started
      rollback(); B.draft = null; B.hoverBind = null;
      const [p1, p2] = [...B.pointers.values()];
      const mid = [(p1[0] + p2[0]) / 2, (p1[1] + p2[1]) / 2];
      B.drag = { kind: 'pinch', d0: Math.hypot(p1[0] - p2[0], p1[1] - p2[1]) || 1, z0: B.cam.z, w: toWorld(mid[0], mid[1]) };
      queue(); return;
    }
    if (B.pointers.size > 2) return;
    if (B.editing) finishEdit();
    const ae = document.activeElement; if (ae && ae !== document.body && ae.blur) ae.blur();   // so shortcuts reach the board
    const p = toWorld(sp[0], sp[1]);

    if (e.button === 1 || B.space || B.tool === 'hand') { B.drag = { kind: 'pan', s: sp, cam: { ...B.cam } }; setCursor('grabbing'); return; }
    if (e.button === 2) return;

    switch (B.tool) {
      case 'select': {
        const hd = handleAt(p);
        if (hd) {
          begin();
          if (hd.k === 'end') B.drag = { kind: 'end', o: hd.o, i: hd.i };
          else B.drag = { kind: 'resize', o: hd.o, c: hd.c, b0: bounds(hd.o), orig: JSON.parse(JSON.stringify(hd.o, strip)) };
          return;
        }
        const o = hitAt(p);
        if (o) {
          if (e.shiftKey) { B.sel.has(o.id) ? B.sel.delete(o.id) : B.sel.add(o.id); renderStyle(); queue(); if (!B.sel.has(o.id)) return; }
          else if (!B.sel.has(o.id)) { B.sel = new Set([o.id]); renderStyle(); }
          if (e.altKey) { const copies = cloneSet(selected(), 0); begin(); B.objects.push(...copies); B.sel = new Set(copies.map(c => c.id)); renderStyle(); }
          else begin();
          B.drag = { kind: 'move', s: p, orig: new Map(selected().map(x => [x.id, JSON.parse(JSON.stringify(x, strip))])) };
          setCursor('move'); queue(); return;
        }
        if (!e.shiftKey && B.sel.size) { B.sel.clear(); renderStyle(); }
        B.drag = { kind: 'marquee', a: p, b: p, add: e.shiftKey, base: new Set(B.sel) };
        queue(); return;
      }
      case 'pen':
        begin();
        B.draft = { type: 'path', id: uid(), color: B.color, width: B.width, points: [[r1(p[0]), r1(p[1])]] };
        B.drag = { kind: 'pen' }; queue(); return;
      case 'rect': case 'ellipse':
        begin();
        B.draft = { type: B.tool, id: uid(), color: B.color, width: B.width, fill: B.fill, text: '', x1: p[0], y1: p[1], x2: p[0], y2: p[1] };
        B.drag = { kind: 'shape', s: sp, shift: e.shiftKey }; queue(); return;
      case 'arrow': case 'line': {
        begin();
        const from = bindAt(p, null);
        B.draft = { type: B.tool, id: uid(), color: B.color, width: B.width, x1: p[0], y1: p[1], x2: p[0], y2: p[1] };
        if (from) B.draft.from = from.id;
        B.drag = { kind: 'link', s: sp }; queue(); return;
      }
      case 'note': {
        begin();
        const o = { type: 'note', id: uid(), x: r1(p[0] - 100), y: r1(p[1] - 100), w: 200, h: 200, fill: B.noteColor, text: '' };
        B.objects.push(o); setTool('select', true); edit(o); return;
      }
      case 'text': {
        begin();
        const o = { type: 'text', id: uid(), x: r1(p[0]), y: r1(p[1] - B.size * 0.65), text: '', color: B.color, size: B.size };
        B.objects.push(o); edit(o); return;
      }
      case 'eraser':
        B.drag = { kind: 'erase', last: p, began: false }; eraseAt(p, p); return;
    }
  }
  function eraseAt(a, b) {
    const n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / (4 / B.cam.z)));
    const hit = new Set(), tol = 9 / B.cam.z, idx = index();
    for (let i = 0; i <= n; i++) {
      const p = [a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n];
      for (const o of B.objects) if (!hit.has(o.id) && strictHit(o, p, tol, idx)) hit.add(o.id);
    }
    if (hit.size) { if (!B.drag.began) { begin(); B.drag.began = true; } removeIds(hit); queue(); }
  }
  function onMove(e) {
    const sp = localPt(e);
    if (B.pointers.has(e.pointerId)) B.pointers.set(e.pointerId, sp);
    const p = toWorld(sp[0], sp[1]);
    B.mouse = p;
    const d = B.drag;
    if (!d) {   // hover feedback
      if (B.tool === 'select' && !B.space) {
        const hd = handleAt(p);
        setCursor(hd ? (hd.k === 'end' ? 'grab' : RESIZE_CUR[hd.c]) : hitAt(p) ? 'move' : 'default');
      } else setCursor(toolCursor());
      if (B.tool === 'arrow' || B.tool === 'line') { const t = bindAt(p, null); if (t !== B.hoverBind) { B.hoverBind = t; queue(); } }
      if (B.tool === 'eraser') queue();
      return;
    }
    switch (d.kind) {
      case 'pinch': {
        if (B.pointers.size < 2) return;
        const [p1, p2] = [...B.pointers.values()];
        const mid = [(p1[0] + p2[0]) / 2, (p1[1] + p2[1]) / 2];
        const z = clamp(d.z0 * Math.hypot(p1[0] - p2[0], p1[1] - p2[1]) / d.d0, 0.1, 4);
        B.cam = { z, x: d.w[0] - mid[0] / z, y: d.w[1] - mid[1] / z }; queue(); paintZoom(); return;
      }
      case 'pan': B.cam.x = d.cam.x - (sp[0] - d.s[0]) / B.cam.z; B.cam.y = d.cam.y - (sp[1] - d.s[1]) / B.cam.z; queue(); return;
      case 'move': {
        const dx = p[0] - d.s[0], dy = p[1] - d.s[1];
        for (const o of selected()) { const orig = d.orig.get(o.id); if (orig) translate(o, orig, dx, dy); }
        queue(); return;
      }
      case 'resize': {
        const { o, c: corner, b0, orig } = d;
        const ax = corner.includes('w') ? b0.x + b0.w : b0.x, ay = corner.includes('n') ? b0.y + b0.h : b0.y;
        if (o.type === 'text') {
          const s = clamp(Math.max(Math.abs(p[0] - ax) / (b0.w || 1), Math.abs(p[1] - ay) / (b0.h || 1)), 8 / orig.size, 240 / orig.size);
          o.size = r1(orig.size * s); o._m = null;
          const m = textSize(o);
          o.x = corner.includes('w') ? ax - m.w : ax; o.y = corner.includes('n') ? ay - m.h : ay;
        } else {
          const min = o.type === 'note' ? 60 : 12;
          let x2 = p[0], y2 = p[1];
          if (e.shiftKey && b0.w && b0.h) { const s = Math.max(Math.abs(x2 - ax) / b0.w, Math.abs(y2 - ay) / b0.h); x2 = ax + Math.sign(x2 - ax || 1) * b0.w * s; y2 = ay + Math.sign(y2 - ay || 1) * b0.h * s; }
          if (Math.abs(x2 - ax) < min) x2 = ax + (corner.includes('w') ? -min : min);
          if (Math.abs(y2 - ay) < min) y2 = ay + (corner.includes('n') ? -min : min);
          const nx = Math.min(ax, x2), ny = Math.min(ay, y2), nw = Math.abs(x2 - ax), nh = Math.abs(y2 - ay);
          if (o.type === 'note') { o.x = nx; o.y = ny; o.w = nw; o.h = nh; }
          else { o.x1 = nx; o.y1 = ny; o.x2 = nx + nw; o.y2 = ny + nh; }
        }
        queue(); return;
      }
      case 'end': {
        const o = d.o, t = bindAt(p, o);
        B.hoverBind = t;
        if (d.i === 0) { o.x1 = p[0]; o.y1 = p[1]; if (t && t.id !== o.to) o.from = t.id; else delete o.from; }
        else { o.x2 = p[0]; o.y2 = p[1]; if (t && t.id !== o.from) o.to = t.id; else delete o.to; }
        queue(); return;
      }
      case 'marquee': {
        d.b = p;
        const x1 = Math.min(d.a[0], p[0]), y1 = Math.min(d.a[1], p[1]), x2 = Math.max(d.a[0], p[0]), y2 = Math.max(d.a[1], p[1]);
        const idx = index(), next = new Set(d.add ? d.base : []);
        for (const o of B.objects) { const b = bounds(o, idx); if (b && b.x >= x1 && b.y >= y1 && b.x + b.w <= x2 && b.y + b.h <= y2) next.add(o.id); }
        B.sel = next; queue(); return;
      }
      case 'pen': {
        const pts = B.draft.points, last = pts[pts.length - 1];
        if (Math.hypot(p[0] - last[0], p[1] - last[1]) * B.cam.z >= 1.5) { pts.push([r1(p[0]), r1(p[1])]); B.draft._b = null; queue(); }
        return;
      }
      case 'shape': {
        let x2 = p[0], y2 = p[1];
        if (e.shiftKey) { const s = Math.max(Math.abs(x2 - B.draft.x1), Math.abs(y2 - B.draft.y1)); x2 = B.draft.x1 + Math.sign(x2 - B.draft.x1 || 1) * s; y2 = B.draft.y1 + Math.sign(y2 - B.draft.y1 || 1) * s; }
        B.draft.x2 = x2; B.draft.y2 = y2; queue(); return;
      }
      case 'link': {
        const t = bindAt(p, null);
        B.hoverBind = t && t.id !== B.draft.from ? t : null;
        let x2 = p[0], y2 = p[1];
        if (e.shiftKey && !B.hoverBind) {   // snap to 15° steps
          const a = Math.atan2(y2 - B.draft.y1, x2 - B.draft.x1), st = Math.PI / 12, L = Math.hypot(x2 - B.draft.x1, y2 - B.draft.y1);
          const sa = Math.round(a / st) * st; x2 = B.draft.x1 + Math.cos(sa) * L; y2 = B.draft.y1 + Math.sin(sa) * L;
        }
        B.draft.x2 = x2; B.draft.y2 = y2;
        if (B.hoverBind) B.draft.to = B.hoverBind.id; else delete B.draft.to;
        queue(); return;
      }
      case 'erase': eraseAt(d.last, p); d.last = p; return;
    }
  }
  function onUp(e) {
    B.pointers.delete(e.pointerId);
    const d = B.drag; if (!d) return;
    if (d.kind === 'pinch') { if (B.pointers.size < 2) B.drag = null; return; }
    if (B.pointers.size) return;
    B.drag = null;
    const sp = localPt(e);
    switch (d.kind) {
      case 'pen': {
        const o = B.draft; B.draft = null;
        o.points = simplify(o.points, 0.55 / B.cam.z).map(([x, y]) => [r1(x), r1(y)]); o._b = null;
        B.objects.push(o); commit(); break;
      }
      case 'shape': {
        const o = B.draft; B.draft = null;
        if (Math.hypot(sp[0] - d.s[0], sp[1] - d.s[1]) < 5) { o.x1 -= 80; o.y1 -= 50; o.x2 = o.x1 + 160; o.y2 = o.y1 + 100; }
        const x1 = Math.min(o.x1, o.x2), y1 = Math.min(o.y1, o.y2), x2 = Math.max(o.x1, o.x2), y2 = Math.max(o.y1, o.y2);
        Object.assign(o, { x1: r1(x1), y1: r1(y1), x2: r1(x2), y2: r1(y2) });
        B.objects.push(o); commit(); B.sel = new Set([o.id]); setTool('select', true); break;
      }
      case 'link': {
        const o = B.draft; B.draft = null; B.hoverBind = null;
        const moved = Math.hypot(sp[0] - d.s[0], sp[1] - d.s[1]) >= 6;
        if (moved && !(o.from && o.from === o.to)) { ['x1', 'y1', 'x2', 'y2'].forEach(k => { o[k] = r1(o[k]); }); B.objects.push(o); commit(); B.sel = new Set([o.id]); setTool('select', true); }
        else { B.pending = null; }
        break;
      }
      case 'move': case 'resize': case 'end': B.hoverBind = null; commit(); break;
      case 'erase': if (d.began) commit(); break;
      case 'pan': setCursor(toolCursor()); break;
    }
    renderStyle(); queue();
  }
  function onDbl(e) {
    if (!B.ready) return;
    const sp = localPt(e), p = toWorld(sp[0], sp[1]);
    const o = hitAt(p);
    if (o && (LABELLED.has(o.type) || o.type === 'text')) { setTool('select', true); edit(o); return; }
    if (!o && B.tool === 'select') {
      begin();
      const t = { type: 'text', id: uid(), x: r1(p[0]), y: r1(p[1] - B.size * 0.65), text: '', color: B.color, size: B.size };
      B.objects.push(t); edit(t);
    }
  }
  function onWheel(e) {
    e.preventDefault();
    const sp = localPt(e);
    if (e.ctrlKey || e.metaKey) zoomAt(sp[0], sp[1], B.cam.z * Math.exp(-clamp(e.deltaY, -60, 60) * 0.0125));
    else { const k = e.deltaMode === 1 ? 16 : 1; B.cam.x += e.deltaX * k / B.cam.z; B.cam.y += e.deltaY * k / B.cam.z; queue(); }
  }

  /* ---------- keyboard ---------- */
  function onKey(e) {
    if (!B.el || !document.body.contains(B.el) || !B.ready) return;
    const t = e.target;
    if (t && t.closest && t.closest('input, textarea, select, [contenteditable="true"]')) return;
    const mod = e.ctrlKey || e.metaKey, k = e.key.toLowerCase();
    if (mod && k === 'z') { e.preventDefault(); e.shiftKey ? redo() : undo(); return; }
    if (mod && k === 'y') { e.preventDefault(); redo(); return; }
    if (mod && k === 'a') { e.preventDefault(); B.sel = new Set(B.objects.map(o => o.id)); setTool('select', true); queue(); return; }
    if (mod && k === 'd') { e.preventDefault(); duplicate(selected()); return; }
    if (mod && k === 'c') { if (B.sel.size) { B.clip = JSON.stringify(selected(), strip); e.preventDefault(); } return; }
    if (mod && k === 'x') { if (B.sel.size) { B.clip = JSON.stringify(selected(), strip); deleteSel(); e.preventDefault(); } return; }
    if (mod && k === 'v') { if (B.clip) { e.preventDefault(); const list = JSON.parse(B.clip); begin(); const copies = cloneSet(list, 32); B.objects.push(...copies); B.sel = new Set(copies.map(o => o.id)); B.clip = JSON.stringify(copies); commit(); renderStyle(); queue(); } return; }
    if (mod && (k === '=' || k === '+')) { e.preventDefault(); zoomAt(B.W / 2, B.H / 2, B.cam.z * 1.2); return; }
    if (mod && k === '-') { e.preventDefault(); zoomAt(B.W / 2, B.H / 2, B.cam.z / 1.2); return; }
    if (mod && k === '0') { e.preventDefault(); zoomAt(B.W / 2, B.H / 2, 1); return; }
    if (mod) return;
    if (e.key === ' ') { e.preventDefault(); if (!B.space) { B.space = true; setCursor('grab'); } return; }
    if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); deleteSel(); return; }
    if (e.key === 'Escape') { B.sel.clear(); setTool('select'); queue(); return; }
    if (e.key === 'Enter' && B.sel.size === 1) { e.preventDefault(); edit(find([...B.sel][0])); return; }
    if (e.key.startsWith('Arrow') && B.sel.size) {
      e.preventDefault(); const s = e.shiftKey ? 10 : 1;
      const dx = e.key === 'ArrowLeft' ? -s : e.key === 'ArrowRight' ? s : 0, dy = e.key === 'ArrowUp' ? -s : e.key === 'ArrowDown' ? s : 0;
      begin(); for (const o of selected()) translate(o, JSON.parse(JSON.stringify(o, strip)), dx, dy); commit(); queue(); return;
    }
    if (e.shiftKey && e.key === '!') { fit(); return; }
    if (KEYS[k] && !e.altKey) { setTool(KEYS[k]); }
  }
  function onKeyUp(e) { if (e.key === ' ' && B.space) { B.space = false; setCursor(toolCursor()); } }

  /* ---------- chrome (toolbars, header, status) ---------- */
  function setTool(t, keepSel) {
    if (B.editing && t !== 'select') finishEdit();
    B.tool = t;
    if (!keepSel && t !== 'select') B.sel.clear();
    B.hoverBind = null;
    if (B.el) B.el.querySelectorAll('[data-tool]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.tool === t)));
    setCursor(toolCursor()); renderStyle(); queue();
  }
  function contextTypes() {
    if (B.sel.size) return new Set(selected().map(o => o.type));
    const m = { pen: 'path', note: 'note', rect: 'rect', ellipse: 'ellipse', arrow: 'arrow', line: 'line', text: 'text' };
    return new Set(m[B.tool] ? [m[B.tool]] : []);
  }
  function renderStyle() {
    const box = q('.wb-style'); if (!box) return;
    const types = contextTypes(), sel = selected(), first = sel[0];
    const any = set => [...types].some(t => set.has(t));
    const cur = (k, dflt) => first && first[k] !== undefined ? first[k] : dflt;
    const groups = [];
    if (any(STROKED)) groups.push(`<div class="wb-grp" role="group" aria-label="Colour">${COLORS.map(c => `<button class="sw${cur('color', B.color) === c ? ' on' : ''}" data-color="${c}" style="background:${c}" title="Colour" aria-label="Colour ${c}"></button>`).join('')}</div>`);
    if (types.has('note')) groups.push(`<div class="wb-grp" role="group" aria-label="Note colour">${NOTE_COLORS.map(c => `<button class="sw sq${(sel.find(o => o.type === 'note') || {}).fill === c || (!sel.length && B.noteColor === c) ? ' on' : ''}" data-note="${c}" style="background:${c}" title="Note colour" aria-label="Note colour ${c}"></button>`).join('')}</div>`);
    if (any(WIDTHED)) { const w = (sel.find(o => WIDTHED.has(o.type)) || {}).width ?? B.width; groups.push(`<div class="wb-grp" role="group" aria-label="Stroke">${WIDTHS.map(([v, l]) => `<button class="wb-chip${w === v ? ' on' : ''}" data-width="${v}" title="Stroke ${l}"><i style="height:${Math.max(1.5, v / 2.2)}px"></i></button>`).join('')}</div>`); }
    if (types.has('rect') || types.has('ellipse')) { const f = !!((sel.find(o => o.type === 'rect' || o.type === 'ellipse') || {}).fill ?? B.fill); groups.push(`<div class="wb-grp" role="group" aria-label="Fill"><button class="wb-chip txt${!f ? ' on' : ''}" data-fill="0">Outline</button><button class="wb-chip txt${f ? ' on' : ''}" data-fill="1">Filled</button></div>`); }
    if (types.has('text')) { const s = (sel.find(o => o.type === 'text') || {}).size ?? B.size; groups.push(`<div class="wb-grp" role="group" aria-label="Text size">${SIZES.map(([v, l]) => `<button class="wb-chip txt${s === v ? ' on' : ''}" data-size="${v}">${l}</button>`).join('')}</div>`); }
    if (sel.length) groups.push(`<div class="wb-grp"><button class="wb-chip" data-act="front" title="Bring to front">${ico(I.front, 15)}</button><button class="wb-chip" data-act="back" title="Send to back">${ico(I.back, 15)}</button><button class="wb-chip" data-act="dup" title="Duplicate (Ctrl+D)">${ico(I.plus, 15)}</button><button class="wb-chip danger" data-act="del" title="Delete (Del)">${ico(I.trash, 15)}</button></div>`);
    box.innerHTML = groups.join('');
    box.hidden = !groups.length;
  }
  function applyStyle(fn, setDefault) {
    setDefault();
    if (B.sel.size) { begin(); for (const o of selected()) { fn(o); o._m = null; } commit(); }
    renderStyle(); queue();
  }
  function paintZoom() { const z = q('[data-zoomlabel]'); if (z) z.textContent = Math.round(B.cam.z * 100) + '%'; }
  function paintStatus() {
    const s = q('.wb-status'); if (!s) return;
    let cls = 'saved', txt = 'Saved';
    if (B.failed) { cls = 'error'; txt = B.failed; }
    else if (!B.ready) { cls = 'saving'; txt = 'Loading…'; }
    else if (B.saveErr) { cls = 'error'; txt = 'Save failed · retrying'; }
    else if (B.saving) { cls = 'saving'; txt = 'Saving…'; }
    else if (B.ver !== B.savedVer) { cls = 'dirty'; txt = 'Unsaved'; }
    s.className = 'wb-status ' + cls; s.innerHTML = `<i></i>${h(txt)}`;
  }
  function paintChrome() {
    paintStatus();
    const u = q('[data-act="undo"]'), r = q('[data-act="redo"]');
    if (u) u.disabled = !B.undo.length; if (r) r.disabled = !B.redo.length;
  }
  function renderHeader() {
    const sel = q('[data-wbboard]'); if (!sel) return;
    const list = B.boards.slice();
    if (B.name && !list.find(b => b.name === B.name)) list.unshift({ name: B.name, title: B.title });
    sel.innerHTML = list.map(b => `<option value="${h(b.name)}" ${b.name === B.name ? 'selected' : ''}>${h(b.title || b.name)}</option>`).join('') || '<option>No boards</option>';
    const ti = q('[data-wbtitle]'); if (ti && document.activeElement !== ti) ti.value = B.title || '';
    paintChrome();
  }

  /* ---------- persistence ---------- */
  function scheduleSave() { paintStatus(); clearTimeout(B.saveT); B.saveT = setTimeout(save, 700); }
  async function save() {
    clearTimeout(B.saveT);
    if (!B.name || !B.ready || B.ver === B.savedVer) { paintStatus(); return; }
    if (B.saving) { B.saveAgain = true; return; }
    B.saving = true; paintStatus();
    const ver = B.ver, name = B.name;
    syncArrows();
    try {
      const r = await fetch('/api/boards/' + encodeURIComponent(name), { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ title: B.title, objects: B.objects }, strip) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(j.error || 'HTTP ' + r.status);
      if (name === B.name) { B.savedVer = Math.max(B.savedVer, ver); B.saveErr = false; }
      const ent = B.boards.find(b => b.name === name);
      if (ent) { ent.title = j.title; ent.updatedAt = j.updatedAt; } else B.boards.unshift({ name, title: j.title, updatedAt: j.updatedAt });
    } catch (err) {
      B.saveErr = true; console.warn('board save failed', err);
      clearTimeout(B.saveT); B.saveT = setTimeout(save, 5000);
    }
    B.saving = false; paintStatus();
    if (B.saveAgain || (B.ver !== B.savedVer && !B.saveErr)) { B.saveAgain = false; save(); }
  }
  async function flush() { if (B.ready && B.ver !== B.savedVer) await save(); }
  function normalize(list) {
    return (Array.isArray(list) ? list : []).filter(o => o && KNOWN.has(o.type)).map(o => {
      o = { ...o }; if (!o.id) o.id = uid();
      if (o.type === 'path' && !Array.isArray(o.points)) o.points = [];
      if (o.type === 'note') { o.w = +o.w || 200; o.h = +o.h || 200; o.fill = o.fill || NOTE_COLORS[0]; }
      if (o.type === 'text') o.size = +o.size || 24;
      if (o.width == null && o.type !== 'note' && o.type !== 'text') o.width = 3;
      return o;
    });
  }
  async function open(name) {
    finishEdit(); await flush();
    B.ready = false; B.failed = ''; B.sel.clear(); B.draft = null; paintStatus();
    let j = null, status = 0;
    try { const r = await fetch('/api/boards/' + encodeURIComponent(name)); status = r.status; if (r.ok) j = await r.json(); } catch {}
    if (!j) {
      if (status === 404) { B.boards = B.boards.filter(b => b.name !== name); return openFirst(); }
      B.failed = 'Could not load board'; paintStatus(); return;
    }
    B.name = name; B.title = String(j.title || name); B.objects = normalize(j.objects);
    B.undo = []; B.redo = []; B.pending = null; B.ver = B.savedVer = 0; B.saveErr = false; B.ready = true;
    try { localStorage.setItem('ops.board', name); } catch {}
    renderHeader(); renderStyle(); fit(1); paintChrome();
  }
  async function openFirst() {
    let want = null; try { want = localStorage.getItem('ops.board'); } catch {}
    if (!B.boards.find(b => b.name === want)) want = B.boards[0] && B.boards[0].name;
    if (want) return open(want);
    return createBoard('My first board');
  }
  async function createBoard(title) {
    finishEdit(); await flush();
    let name = 'board-' + Date.now().toString(36);
    if (!SAFE_NAME.test(name)) name = 'board-' + uid();
    try {
      const r = await fetch('/api/boards/' + encodeURIComponent(name), { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ title, objects: [] }) });
      const j = await r.json(); if (!r.ok) throw new Error(j.error || 'HTTP ' + r.status);
      B.boards.unshift({ name, title: j.title, updatedAt: j.updatedAt });
    } catch { B.failed = 'Could not create board'; paintStatus(); return; }
    await open(name);
    setTimeout(() => { const t = q('[data-wbtitle]'); if (t) { t.focus(); t.select(); } }, 0);
  }
  async function deleteBoard() {
    if (!B.name) return;
    if (!confirm(`Delete "${B.title}"? This removes it from the VPS.`)) return;
    const name = B.name;
    clearTimeout(B.saveT); B.ver = B.savedVer;
    try { await fetch('/api/boards/' + encodeURIComponent(name), { method: 'DELETE' }); } catch {}
    B.boards = B.boards.filter(b => b.name !== name); B.name = null;
    await openFirst();
  }
  async function ensureList() {
    if (B.listed) { renderHeader(); if (!B.ready && !B.name) openFirst(); return; }
    B.listed = true;
    try { const r = await fetch('/api/boards'); if (!r.ok) throw 0; B.boards = await r.json(); }
    catch { B.listed = false; B.failed = 'Could not reach the board API'; paintStatus(); return; }
    await openFirst();
  }
  function exportPng() {
    const u = contentBounds(); if (!u) return;
    const pad = 48, w = u.x2 - u.x1 + pad * 2, hgt = u.y2 - u.y1 + pad * 2;
    const s = Math.min(2, 8000 / w, 8000 / hgt);
    const c = document.createElement('canvas'); c.width = Math.ceil(w * s); c.height = Math.ceil(hgt * s);
    const x = c.getContext('2d'); x.fillStyle = BG; x.fillRect(0, 0, c.width, c.height);
    x.setTransform(s, 0, 0, s, (pad - u.x1) * s, (pad - u.y1) * s);
    const idx = index(), was = B.editing; B.editing = null;
    for (const o of B.objects) drawObj(x, o, idx);
    B.editing = was;
    const a = document.createElement('a');
    a.href = c.toDataURL('image/png');
    a.download = (B.title || B.name || 'board').replace(/[^\w.-]+/g, '-').replace(/^-+|-+$/g, '').toLowerCase() + '.png';
    a.click();
  }

  /* ---------- mount ---------- */
  function html() {
    const tools = TOOLS.map(t => t ? `<button class="wb-tool" data-tool="${t[0]}" aria-pressed="${B.tool === t[0]}" aria-label="${t[2]} (${t[1]})" data-tip="${t[2]} · ${t[1]}">${ico(I[t[0]])}<span class="k">${t[1]}</span></button>` : '<div class="wb-sep"></div>').join('');
    return `<div class="wb" id="wbRoot">
      <div class="wb-bar">
        <div class="wb-left">
          <select data-wbboard aria-label="Open board"></select>
          <input type="text" class="wb-title" data-wbtitle maxlength="80" placeholder="Board name" aria-label="Board name">
          <span class="wb-status"><i></i>Loading…</span>
        </div>
        <div class="wb-right">
          <button class="btn ghost" data-act="new">${ico(I.newb, 16)}New board</button>
          <button class="btn ghost" data-act="png" title="Download as PNG">${ico(I.png, 16)}PNG</button>
          <button class="btn ghost icon" data-act="full" title="Full screen" aria-label="Full screen">${ico(I.full, 16)}</button>
          <button class="btn ghost icon danger" data-act="delboard" title="Delete board" aria-label="Delete board">${ico(I.trash, 16)}</button>
        </div>
      </div>
      <div class="wb-stage">
        <canvas></canvas>
        <div class="wb-float wb-tools" role="toolbar" aria-label="Whiteboard tools">${tools}</div>
        <div class="wb-float wb-style" hidden></div>
        <div class="wb-float wb-zoom">
          <button class="wb-tool" data-act="undo" title="Undo (Ctrl+Z)" aria-label="Undo">${ico(I.undo, 17)}</button>
          <button class="wb-tool" data-act="redo" title="Redo (Ctrl+Shift+Z)" aria-label="Redo">${ico(I.redo, 17)}</button>
          <div class="wb-vsep"></div>
          <button class="wb-tool" data-act="zout" title="Zoom out" aria-label="Zoom out">${ico(I.minus, 17)}</button>
          <button class="wb-zl" data-act="z100" data-zoomlabel title="Reset to 100%">100%</button>
          <button class="wb-tool" data-act="zin" title="Zoom in" aria-label="Zoom in">${ico(I.plus, 17)}</button>
          <button class="wb-tool" data-act="fit" title="Fit to content (Shift+1)" aria-label="Fit to content">${ico(I.fit, 17)}</button>
        </div>
        <div class="wb-hint">Scroll to pan · Ctrl+scroll to zoom · Double-click to type · Space+drag to move around</div>
        <div class="wb-empty" hidden><div><div class="wb-empty-t">This board is empty</div><div>Press <kbd>N</kbd> for a sticky note, <kbd>P</kbd> to draw, <kbd>R</kbd> for a box, <kbd>A</kbd> for an arrow</div></div></div>
        <textarea class="wb-edit" hidden spellcheck="true" aria-label="Edit text"></textarea>
      </div>
    </div>`;
  }
  function resize() {
    if (!B.stage) return;
    const r = B.stage.getBoundingClientRect();
    const first = !B.W;
    B.W = r.width; B.H = r.height; B.dpr = window.devicePixelRatio || 1;
    B.cv.width = Math.round(B.W * B.dpr); B.cv.height = Math.round(B.H * B.dpr);
    B.cv.style.width = B.W + 'px'; B.cv.style.height = B.H + 'px';
    if (first && B.ready) fit(1);
    queue();
  }
  function onClick(e) {
    const t = e.target.closest('button'); if (!t || !B.el.contains(t)) return;
    const d = t.dataset;
    if (d.tool) { setTool(d.tool); return; }
    if (d.color) return applyStyle(o => { if (STROKED.has(o.type)) o.color = d.color; }, () => { B.color = d.color; });
    if (d.note) return applyStyle(o => { if (o.type === 'note') o.fill = d.note; }, () => { B.noteColor = d.note; });
    if (d.width) return applyStyle(o => { if (WIDTHED.has(o.type)) o.width = +d.width; }, () => { B.width = +d.width; });
    if (d.fill) return applyStyle(o => { if (o.type === 'rect' || o.type === 'ellipse') o.fill = d.fill === '1'; }, () => { B.fill = d.fill === '1'; });
    if (d.size) return applyStyle(o => { if (o.type === 'text') o.size = +d.size; }, () => { B.size = +d.size; });
    switch (d.act) {
      case 'undo': return undo();
      case 'redo': return redo();
      case 'zin': return zoomAt(B.W / 2, B.H / 2, B.cam.z * 1.2);
      case 'zout': return zoomAt(B.W / 2, B.H / 2, B.cam.z / 1.2);
      case 'z100': return zoomAt(B.W / 2, B.H / 2, 1);
      case 'fit': return fit();
      case 'front': return restack(true);
      case 'back': return restack(false);
      case 'dup': return duplicate(selected());
      case 'del': return deleteSel();
      case 'new': return createBoard('Untitled board');
      case 'png': return exportPng();
      case 'delboard': return deleteBoard();
      case 'full': if (document.fullscreenElement) document.exitFullscreen(); else if (B.stage.requestFullscreen) B.stage.requestFullscreen(); return;
    }
  }
  function mount() {
    const root = document.getElementById('wbRoot');
    if (!root || root === B.el) return;
    B.el = root; B.stage = root.querySelector('.wb-stage'); B.cv = root.querySelector('canvas'); B.ctx = B.cv.getContext('2d'); B.ta = root.querySelector('.wb-edit');
    B.W = 0; B.editing = null; B.drag = null; B.pointers.clear();
    B.cv.addEventListener('pointerdown', onDown);
    B.cv.addEventListener('pointermove', onMove);
    B.cv.addEventListener('pointerup', onUp);
    B.cv.addEventListener('pointercancel', onUp);
    B.cv.addEventListener('pointerleave', () => { B.mouse = null; if (B.tool === 'eraser') queue(); });
    B.cv.addEventListener('dblclick', onDbl);
    B.cv.addEventListener('wheel', onWheel, { passive: false });
    B.cv.addEventListener('contextmenu', e => e.preventDefault());
    root.addEventListener('click', onClick);
    B.ta.addEventListener('input', () => { const e = B.editing && find(B.editing.id); if (e) { e.text = B.ta.value; e._m = null; } queue(); });
    B.ta.addEventListener('blur', () => finishEdit());
    B.ta.addEventListener('keydown', e => {
      if (e.key === 'Escape' || (e.key === 'Enter' && (e.ctrlKey || e.metaKey))) { e.preventDefault(); finishEdit(); }
      e.stopPropagation();
    });
    root.querySelector('[data-wbboard]').addEventListener('change', e => { if (e.target.value && e.target.value !== B.name) open(e.target.value); });
    const ti = root.querySelector('[data-wbtitle]');
    ti.addEventListener('input', () => { if (!B.ready) return; B.title = ti.value.slice(0, 80) || 'Untitled board'; B.ver++; scheduleSave(); const o = root.querySelector(`[data-wbboard] option[value="${CSS.escape(B.name)}"]`); if (o) o.textContent = B.title; });
    ti.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === 'Escape') ti.blur(); });
    B.ro = new ResizeObserver(resize); B.ro.observe(B.stage);
    renderHeader(); renderStyle(); paintZoom(); setCursor(toolCursor());
    resize();
    if (B.ready) { paintChrome(); fit(1); } else ensureList();
  }
  function unmount() {
    if (!B.el) return;
    finishEdit();
    if (B.ro) B.ro.disconnect();
    B.el = null; B.stage = null; B.ctx = null; B.cv = null; B.ta = null;
    flush();
  }

  document.addEventListener('keydown', onKey);
  document.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', () => { B.space = false; });
  document.addEventListener('visibilitychange', () => { if (document.hidden) flush(); });
  window.addEventListener('beforeunload', e => {
    if (B.ready && B.ver !== B.savedVer) {
      try { fetch('/api/boards/' + encodeURIComponent(B.name), { method: 'PUT', keepalive: true, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ title: B.title, objects: B.objects }, strip) }); } catch {}
      e.preventDefault(); e.returnValue = '';
    }
  });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { B.objects.forEach(o => { o._m = null; }); queue(); });

  window.Board = { html, mount, unmount, isMounted: () => !!B.el && document.body.contains(B.el), _state: B };
})();

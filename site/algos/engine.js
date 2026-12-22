/* Algorithm Lab engine: a registry of step-through algorithms, six views and a player.
   Contract (docs/ALGO_BRIEF.md): each algorithm is a plain object passed to NXALGO.add().
   run(input) is pure and deterministic and returns { frames, result }. Every frame is
   { line, note, view-state... }: the renderer draws the state, highlights pseudocode line `line`
   and shows `note`. The same file runs in the browser and, through tools/verify_algos.js, in node. */
(function (root) {
  'use strict';
  const REG = {};
  const ORDER = [];
  const KIND = {
    compare: 'var(--al-compare)', swap: 'var(--al-swap)', write: 'var(--al-swap)', done: 'var(--al-done)', final: 'var(--al-done)',
    path: 'var(--al-done)', active: 'var(--al-active)', current: 'var(--al-active)', visited: 'var(--al-visited)',
    frontier: 'var(--al-frontier)', pivot: 'var(--al-pivot)', removed: 'var(--al-removed)', found: 'var(--al-done)',
    miss: 'var(--al-swap)', hit: 'var(--al-done)', low: 'var(--al-frontier)', high: 'var(--al-pivot)',
  };
  const KINDS = Object.keys(KIND);
  const VIEWS = ['array', 'graph', 'grid', 'table', 'tree', 'gantt'];

  function add(a) {
    if (!a || !a.id) throw new Error('algorithm needs an id');
    if (REG[a.id]) throw new Error('duplicate algorithm id ' + a.id);
    REG[a.id] = a;
    ORDER.push(a.id);
  }

  /* ---------- input parsing (shared by the browser form and the gate) ---------- */
  function parseValue(spec, raw) {
    const t = spec.type || 'text';
    if (t === 'numbers') {
      const s = String(raw == null ? '' : raw).trim();
      if (!s) return [];
      const v = s.split(/[\s,]+/).filter(Boolean).map(Number);
      if (v.some((x) => !Number.isFinite(x))) throw new Error(`${spec.label}: numbers only, separated by spaces or commas`);
      if (spec.max != null && v.length > spec.max) throw new Error(`${spec.label}: at most ${spec.max} numbers`);
      if (spec.min != null && v.length < spec.min) throw new Error(`${spec.label}: at least ${spec.min} numbers`);
      if (spec.lo != null && v.some((x) => x < spec.lo)) throw new Error(`${spec.label}: every number must be at least ${spec.lo}`);
      if (spec.hi != null && v.some((x) => x > spec.hi)) throw new Error(`${spec.label}: every number must be at most ${spec.hi}`);
      if (spec.int && v.some((x) => !Number.isInteger(x))) throw new Error(`${spec.label}: whole numbers only`);
      return v;
    }
    if (t === 'int') {
      const v = Number(String(raw).trim());
      if (!Number.isInteger(v)) throw new Error(`${spec.label}: a whole number`);
      if (spec.lo != null && v < spec.lo) throw new Error(`${spec.label}: at least ${spec.lo}`);
      if (spec.hi != null && v > spec.hi) throw new Error(`${spec.label}: at most ${spec.hi}`);
      return v;
    }
    if (t === 'choice') {
      const v = String(raw);
      if (!spec.options.some((o) => o[0] === v)) throw new Error(`${spec.label}: pick one of the options`);
      return v;
    }
    if (t === 'edges') {
      // "A-B 4, B-C 2" or one edge per line: "A B 4". Weight optional (default 1).
      const s = String(raw == null ? '' : raw).trim();
      if (!s) return [];
      return s.split(/[,\n;]+/).map((p) => p.trim()).filter(Boolean).map((p) => {
        const m = /^([A-Za-z0-9_]+)\s*(?:-|->|\s)\s*([A-Za-z0-9_]+)(?:\s+(-?\d+(?:\.\d+)?))?$/.exec(p);
        if (!m) throw new Error(`${spec.label}: write each edge as "A-B 4" (the weight is optional)`);
        return [m[1], m[2], m[3] == null ? 1 : Number(m[3])];
      }).slice(0, spec.max || 40);
    }
    const s = String(raw == null ? '' : raw);
    if (spec.max != null && s.length > spec.max) throw new Error(`${spec.label}: at most ${spec.max} characters`);
    return s;
  }
  function parseInput(a, rawByKey) {
    const out = {};
    (a.inputs || []).forEach((sp) => { out[sp.key] = parseValue(sp, rawByKey[sp.key] != null ? rawByKey[sp.key] : sp.default); });
    return out;
  }
  function defaults(a) {
    const o = {};
    (a.inputs || []).forEach((sp) => { o[sp.key] = sp.default; });
    return o;
  }
  function run(a, input) {
    const r = a.run(JSON.parse(JSON.stringify(input)));
    if (!r || !Array.isArray(r.frames)) throw new Error(a.id + ': run() must return { frames, result }');
    return r;
  }

  /* ---------- small helpers for algorithm authors ---------- */
  const H = {
    // seeded generator for gen(): H.rng(seed) -> () => [0,1)
    rng(seed) { let s = (seed >>> 0) || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; },
    ints(r, n, lo, hi) { const a = []; for (let i = 0; i < n; i++) a.push(lo + Math.floor(r() * (hi - lo + 1))); return a; },
    copy(x) { return JSON.parse(JSON.stringify(x)); },
    // an undirected/directed adjacency map from [[u,v,w],...]
    adj(edges, directed) {
      const g = {};
      edges.forEach(([u, v, w]) => { (g[u] = g[u] || []).push([v, w]); g[v] = g[v] || []; if (!directed) g[v].push([u, w]); });
      Object.keys(g).forEach((k) => g[k].sort((x, y) => (x[0] < y[0] ? -1 : x[0] > y[0] ? 1 : 0)));
      return g;
    },
    nodesOf(edges) { const s = new Set(); edges.forEach(([u, v]) => { s.add(u); s.add(v); }); return [...s].sort(); },
    ek(u, v, directed) { return directed ? `${u}>${v}` : (u < v ? `${u}-${v}` : `${v}-${u}`); },
  };

  /* ---------- rendering ---------- */
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const col = (k) => KIND[k] || 'var(--sheet)';
  const f1 = (v) => Math.round(v * 10) / 10;
  // wide content scrolls sideways inside .al-scroll; the player adds the edge fades and keeps the lit cell in view
  const scroller = (inner, cls) => `<div class="al-sw${cls ? ' ' + cls : ''}"><div class="al-scroll">${inner}</div></div>`;
  const legendOf = (kinds, L) => {
    const used = [...new Set(kinds.filter((k) => KIND[k]))];
    if (!used.length) return '';
    return `<div class="al-leg">${used.map((k) => `<span><i style="background:${col(k)}"></i>${esc((L && L[k]) || k)}</span>`).join('')}</div>`;
  };

  function viewArray(st, w) {
    const rows = st.rows || [];
    const kinds = [];
    const html = rows.map((r) => {
      const cells = r.cells || [];
      const hl = r.hl || {}, ptr = r.ptr || {};
      Object.values(hl).forEach((k) => kinds.push(k));
      const n = Math.max(1, cells.length);
      const nums = cells.filter((v) => typeof v === 'number');
      const bars = r.bars && nums.length === cells.length && cells.length > 0;
      const max = bars ? Math.max(1, ...nums.map(Math.abs)) : 1;
      const cw = Math.max(22, Math.min(56, Math.floor((w - 70) / n)));
      const byIdx = {};
      Object.entries(ptr).forEach(([name, i]) => { if (i != null && i >= 0 && i <= n) (byIdx[i] = byIdx[i] || []).push(name); });
      const cellsHtml = cells.map((v, i) => {
        const k = hl[i];
        const bar = bars ? `<b class="al-bar" style="height:${f1(8 + 72 * Math.abs(v) / max)}px;background:${k ? col(k) : 'var(--al-bar)'}"></b>` : '';
        return `<div class="al-cell${bars ? ' tall' : ''}${k ? ' hl' : ''}"${k ? ` data-k="${esc(k)}"` : ''} style="width:${cw}px">${bar}<span class="al-v" style="${!bars && k ? `background:${col(k)};color:#fff` : ''}">${esc(v === null ? '·' : v)}</span>${r.idx === false ? '' : `<small>${i}</small>`}<em>${(byIdx[i] || []).map(esc).join(' ')}</em></div>`;
      }).join('');
      const tail = byIdx[n] ? `<div class="al-cell" style="width:${cw}px"><span class="al-v ghost"></span><small></small><em>${byIdx[n].map(esc).join(' ')}</em></div>` : '';
      return `<div class="al-row">${r.label ? `<div class="al-rl">${esc(r.label)}</div>` : ''}<div class="al-cells">${cellsHtml}${tail}${!cells.length ? '<span class="al-empty">empty</span>' : ''}</div></div>`;
    }).join('');
    return { html: scroller(`<div class="al-arr">${html}</div>`), kinds };
  }

  function layoutCircle(ids, w, h) {
    const cx = w / 2, cy = h / 2, R = Math.min(w, h) / 2 - 34, pos = {};
    ids.forEach((id, i) => { const t = -Math.PI / 2 + (2 * Math.PI * i) / Math.max(1, ids.length); pos[id] = [cx + R * Math.cos(t), cy + R * Math.sin(t)]; });
    return pos;
  }
  function viewGraph(st, w) {
    const W = Math.max(280, Math.min(w, 720)), Hh = Math.round(W * 0.62);
    const nodes = st.nodes || [];
    const ids = nodes.map((n) => n.id);
    const auto = layoutCircle(ids, W, Hh);
    const pos = {};
    nodes.forEach((n) => { pos[n.id] = n.x != null ? [34 + n.x * (W - 68), 30 + n.y * (Hh - 60)] : auto[n.id]; });
    const nh = st.nodeHl || {}, eh = st.edgeHl || {}, nl = st.nodeLabel || {};
    const kinds = [...Object.values(nh), ...Object.values(eh)];
    const dir = !!st.directed;
    let g = `<svg viewBox="0 0 ${W} ${Hh}" class="al-svg" role="img" aria-label="graph">`;
    g += `<defs><marker id="al-ah" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="var(--mute)"/></marker></defs>`;
    (st.edges || []).forEach(([u, v, wt]) => {
      const a = pos[u], b = pos[v];
      if (!a || !b) return;
      const key = H.ek(u, v, dir), k = eh[key];
      const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) || 1, r = 19;
      const x1 = a[0] + (dx / L) * r, y1 = a[1] + (dy / L) * r, x2 = b[0] - (dx / L) * (r + (dir ? 3 : 0)), y2 = b[1] - (dy / L) * (r + (dir ? 3 : 0));
      g += `<line x1="${f1(x1)}" y1="${f1(y1)}" x2="${f1(x2)}" y2="${f1(y2)}" stroke="${k ? col(k) : 'var(--line)'}" stroke-width="${k ? 5 : 3}" stroke-linecap="round" ${dir ? 'marker-end="url(#al-ah)"' : ''} ${k === 'removed' ? 'stroke-dasharray="6 6"' : ''}/>`;
      if (st.weighted !== false && wt != null) {
        const mx = (a[0] + b[0]) / 2 - (dy / L) * 11, my = (a[1] + b[1]) / 2 + (dx / L) * 11;
        g += `<text x="${f1(mx)}" y="${f1(my + 4)}" class="al-wt">${esc(wt)}</text>`;
      }
    });
    nodes.forEach((n) => {
      const p = pos[n.id], k = nh[n.id];
      g += `<g><circle cx="${f1(p[0])}" cy="${f1(p[1])}" r="18" fill="${k ? col(k) : 'var(--sheet)'}" stroke="var(--ink)" stroke-width="2.5"/><text x="${f1(p[0])}" y="${f1(p[1] + 5)}" class="al-nl" fill="${k ? '#fff' : 'var(--ink)'}">${esc(n.label != null ? n.label : n.id)}</text>`;
      if (nl[n.id] != null) g += `<text x="${f1(p[0])}" y="${f1(p[1] - 25)}" class="al-nd">${esc(nl[n.id])}</text>`;
      g += '</g>';
    });
    g += '</svg>';
    return { html: g, kinds };
  }

  function viewGrid(st, w) {
    const W = st.w, Hh = st.h, hl = st.hl || {}, tx = st.text || {}, cells = st.cells || [];
    const cs = Math.max(16, Math.min(44, Math.floor((Math.min(w, 760) - 10) / W)));
    const kinds = Object.values(hl);
    const fill = { '#': 'var(--ink)', '.': 'var(--sheet)', S: 'var(--al-active)', G: 'var(--al-done)', Q: 'var(--sheet)', '~': '#7fb2e5' };
    let s = `<div class="al-grid" style="grid-template-columns:repeat(${W},${cs}px)">`;
    for (let i = 0; i < W * Hh; i++) {
      const c = cells[i] == null ? '.' : String(cells[i]), k = hl[i];
      const bg = k ? col(k) : fill[c] || 'var(--sheet)';
      const t = tx[i] != null ? tx[i] : c === 'Q' ? '♛' : c === 'S' ? 'S' : c === 'G' ? 'G' : /^[A-Za-z0-9]$/.test(c) && c !== '.' ? c : '';
      s += `<span${k ? ` class="hl" data-k="${esc(k)}"` : ''} style="width:${cs}px;height:${cs}px;background:${bg};color:${k || c === '#' || c === 'S' || c === 'G' ? '#fff' : 'var(--ink)'};font-size:${f1(Math.max(11, cs * 0.42))}px">${esc(t)}</span>`;
    }
    return { html: scroller(s + '</div>'), kinds };
  }

  function viewTable(st) {
    const hl = st.hl || {}, kinds = Object.values(hl);
    const cols = st.cols || [], rows = st.rows || [], rl = st.rowLabels;
    let s = `<table class="al-tab${rl ? ' rl' : ''}">`;
    if (cols.length) s += `<thead><tr>${rl ? `<th>${esc(st.corner || '')}</th>` : ''}${cols.map((c) => `<th>${esc(c)}</th>`).join('')}</tr></thead>`;
    s += '<tbody>' + rows.map((r, i) => `<tr>${rl ? `<th>${esc(rl[i])}</th>` : ''}${r.map((v, j) => { const k = hl[i + ',' + j], txt = String(v == null ? '' : v); const cl = [k ? 'hl' : '', txt.length > 22 ? 'long' : ''].filter(Boolean).join(' '); return `<td${cl ? ` class="${cl}"` : ''}${k ? ` data-k="${esc(k)}"` : ''} style="${k ? `background:${col(k)};color:#fff;font-weight:800` : ''}">${esc(txt)}</td>`; }).join('')}</tr>`).join('') + '</tbody></table>';
    return { html: scroller(s, 'al-tw'), kinds };
  }

  function viewTree(st, w) {
    const nodes = {};
    (st.nodes || []).forEach((n) => { nodes[n.id] = n; });
    const hl = st.hl || {}, kinds = Object.values(hl);
    const root = st.root;
    if (root == null || !nodes[root]) return { html: '<p class="al-empty">empty tree</p>', kinds };
    // tidy-ish layout: leaves get consecutive x slots, parents sit over their children
    const pos = {};
    let next = 0, depth = 0;
    const lw = (n) => Math.max(1, Math.ceil(String(n.label).length / 4));
    (function walk(id, d) {
      const n = nodes[id]; depth = Math.max(depth, d);
      const ch = (n.children || []).filter((c) => c != null && nodes[c]);
      if (!ch.length) { pos[id] = [next + lw(n) / 2, d]; next += lw(n); return; }
      ch.forEach((c) => walk(c, d + 1));
      pos[id] = [(pos[ch[0]][0] + pos[ch[ch.length - 1]][0]) / 2, d];
    })(root, 0);
    // never squeeze nodes below a readable width: a wide tree scrolls sideways instead
    const need = 40 + next * 50, W = Math.max(240, Math.min(w, 900), need), unit = Math.min(64, (W - 40) / Math.max(1, next)), Hh = 60 + depth * 64;
    const X = (x) => 20 + x * unit + Math.max(0, (W - 40 - next * unit) / 2), Y = (d) => 30 + d * 64;
    let g = `<svg viewBox="0 0 ${W} ${Hh}" class="al-svg" role="img" aria-label="tree">`;
    Object.values(nodes).forEach((n) => (n.children || []).forEach((c, i) => {
      if (c == null || !pos[c] || !pos[n.id]) return;
      g += `<line x1="${f1(X(pos[n.id][0]))}" y1="${f1(Y(pos[n.id][1]))}" x2="${f1(X(pos[c][0]))}" y2="${f1(Y(pos[c][1]))}" stroke="var(--line)" stroke-width="3"/>`;
      if (n.edgeLabels && n.edgeLabels[i] != null) g += `<text x="${f1((X(pos[n.id][0]) + X(pos[c][0])) / 2 - 6)}" y="${f1((Y(pos[n.id][1]) + Y(pos[c][1])) / 2)}" class="al-wt">${esc(n.edgeLabels[i])}</text>`;
    }));
    Object.values(nodes).forEach((n) => {
      if (!pos[n.id]) return;
      const k = hl[n.id], x = X(pos[n.id][0]), y = Y(pos[n.id][1]), lab = String(n.label), bw = Math.max(34, lab.length * 9 + 14);
      const base = n.color === 'red' ? '#c8202f' : n.color === 'black' ? '#2b2420' : 'var(--sheet)';
      const fill = k ? col(k) : base, ink = k || n.color ? '#fff' : 'var(--ink)';
      g += `${k ? `<g class="hl" data-k="${esc(k)}">` : '<g>'}<rect x="${f1(x - bw / 2)}" y="${f1(y - 16)}" width="${f1(bw)}" height="32" rx="${lab.length > 3 ? 8 : 16}" fill="${fill}" stroke="${k && n.color ? 'var(--ink)' : 'var(--ink)'}" stroke-width="${k && n.color ? 4 : 2.5}"/><text x="${f1(x)}" y="${f1(y + 5)}" class="al-nl" fill="${ink}">${esc(lab)}</text>`;
      if (n.note != null) g += `<text x="${f1(x)}" y="${f1(y + 30)}" class="al-nd">${esc(n.note)}</text>`;
      g += '</g>';
    });
    g += '</svg>';
    return { html: W > Math.max(w, 240) + 1 ? scroller(g.replace('class="al-svg"', `class="al-svg" style="width:${W}px;max-width:none"`)) : g, kinds };
  }

  function viewGantt(st, w) {
    const segs = st.segments || [], T = Math.max(1, st.end != null ? st.end : segs.reduce((m, s) => Math.max(m, s.end), 0));
    // the shortest piece gets at least 24 px so its label and tick stay readable; a long timeline scrolls sideways
    const minSeg = segs.reduce((m, s) => (s.end > s.start ? Math.min(m, s.end - s.start) : m), T);
    const W = Math.round(Math.max(Math.max(280, Math.min(w, 760)), Math.min(4000, 20 + T * Math.min(60, 24 / minSeg)))), unit = (W - 20) / T, kinds = segs.map((s) => s.kind).filter(Boolean);
    const pal = ['#5a7ec8', '#e88cb0', '#5fae8c', '#e2a23b', '#9a7fd1', '#d9694f', '#4fb0c6', '#a3a04a'];
    const cmap = {};
    let ci = 0;
    segs.forEach((s) => { if (s.label != null && cmap[s.label] == null) cmap[s.label] = pal[ci++ % pal.length]; });
    let g = `<svg viewBox="0 0 ${W} 86" class="al-svg" role="img" aria-label="timeline">`;
    segs.forEach((s) => {
      const x = 10 + s.start * unit, ww = Math.max(1, (s.end - s.start) * unit);
      g += `<rect x="${f1(x)}" y="14" width="${f1(ww)}" height="36" fill="${s.kind ? col(s.kind) : s.label == null ? 'var(--tint)' : cmap[s.label]}" stroke="var(--ink)" stroke-width="1.5"/>`;
      if (ww > 18) g += `<text x="${f1(x + ww / 2)}" y="37" class="al-nl" fill="#fff">${esc(s.label == null ? 'idle' : s.label)}</text>`;
    });
    const ticks = new Set([0, T]);
    segs.forEach((s) => { ticks.add(s.start); ticks.add(s.end); });
    [...ticks].sort((a, b) => a - b).forEach((t) => { g += `<text x="${f1(10 + t * unit)}" y="70" class="al-nd">${esc(t)}</text>`; });
    if (st.now != null) g += `<line class="hl" x1="${f1(10 + st.now * unit)}" y1="6" x2="${f1(10 + st.now * unit)}" y2="58" stroke="var(--red)" stroke-width="3"/>`;
    g += '</svg>';
    return { html: W > Math.max(280, Math.min(w, 760)) + 1 ? scroller(g.replace('class="al-svg"', `class="al-svg" style="width:${W}px;max-width:none"`)) : g, kinds };
  }

  const RENDER = { array: viewArray, graph: viewGraph, grid: viewGrid, table: viewTable, tree: viewTree, gantt: viewGantt };

  function renderFrame(a, fr, w) {
    const v = fr.view || a.view;
    const parts = [];
    let kinds = [];
    const one = (view, st) => { const r = RENDER[view](st, w); kinds = kinds.concat(r.kinds); parts.push(r.html); };
    if (RENDER[v]) one(v, fr);
    (fr.also || []).forEach((x) => { if (RENDER[x.view]) { if (x.title) parts.push(`<div class="al-sub">${esc(x.title)}</div>`); one(x.view, x); } });
    if (fr.side && fr.side.length) parts.push(`<div class="al-side">${fr.side.map((s) => `<div><b>${esc(s.label)}</b><span>${(s.items || []).length ? s.items.map((x) => `<i>${esc(x)}</i>`).join('') : '<em>empty</em>'}</span></div>`).join('')}</div>`);
    if (fr.vars) parts.push(`<div class="al-vars">${Object.entries(fr.vars).map(([k, x]) => `<span><b>${esc(k)}</b> = ${esc(typeof x === 'object' ? JSON.stringify(x) : x)}</span>`).join('')}</div>`);
    return parts.join('') + legendOf(kinds, a.legend);
  }

  /* ---------- frame validation (used by the gate, and by the player in dev) ---------- */
  function checkFrame(a, fr, i) {
    const errs = [];
    const where = `${a.id} frame ${i}`;
    if (!fr || typeof fr !== 'object') return [`${where}: not an object`];
    if (typeof fr.note !== 'string' || !fr.note.trim()) errs.push(`${where}: note must be a non-empty sentence`);
    if (!Number.isInteger(fr.line) || fr.line < -1 || fr.line >= (a.code || []).length) errs.push(`${where}: line ${fr.line} is not a pseudocode line index (or -1)`);
    const v = fr.view || a.view;
    const kindsOk = (obj, what) => Object.values(obj || {}).forEach((k) => { if (!KIND[k]) errs.push(`${where}: unknown highlight kind "${k}" in ${what}`); });
    const chk = (vv, st) => {
      if (!VIEWS.includes(vv)) { errs.push(`${where}: unknown view ${vv}`); return; }
      if (vv === 'array') {
        if (!Array.isArray(st.rows) || !st.rows.length) errs.push(`${where}: array view needs rows`);
        (st.rows || []).forEach((r, ri) => {
          if (!Array.isArray(r.cells)) errs.push(`${where}: row ${ri} needs cells`);
          Object.keys(r.hl || {}).forEach((k) => { if (+k < 0 || +k >= (r.cells || []).length) errs.push(`${where}: row ${ri} highlights index ${k} outside the row`); });
          Object.entries(r.ptr || {}).forEach(([n, k]) => { if (k != null && (k < -1 || k > (r.cells || []).length)) errs.push(`${where}: row ${ri} pointer ${n}=${k} outside the row`); });
          kindsOk(r.hl, 'hl');
        });
      } else if (vv === 'graph') {
        const ids = new Set((st.nodes || []).map((n) => n.id));
        if (!st.nodes) errs.push(`${where}: graph view needs nodes`);
        (st.edges || []).forEach((e) => { if (!ids.has(e[0]) || !ids.has(e[1])) errs.push(`${where}: edge ${e[0]}-${e[1]} names a missing node`); });
        Object.keys(st.nodeHl || {}).forEach((k) => { if (!ids.has(k)) errs.push(`${where}: nodeHl names missing node ${k}`); });
        kindsOk(st.nodeHl, 'nodeHl'); kindsOk(st.edgeHl, 'edgeHl');
      } else if (vv === 'grid') {
        if (!(st.w > 0 && st.h > 0) || !Array.isArray(st.cells) || st.cells.length !== st.w * st.h) errs.push(`${where}: grid needs w, h and w*h cells`);
        Object.keys(st.hl || {}).forEach((k) => { if (+k < 0 || +k >= st.w * st.h) errs.push(`${where}: grid hl index ${k} outside`); });
        kindsOk(st.hl, 'hl');
      } else if (vv === 'table') {
        if (!Array.isArray(st.rows)) errs.push(`${where}: table needs rows`);
        Object.keys(st.hl || {}).forEach((k) => { const [r, c] = k.split(',').map(Number); if (!st.rows || !st.rows[r] || c < 0 || c >= st.rows[r].length) errs.push(`${where}: table hl ${k} outside`); });
        kindsOk(st.hl, 'hl');
      } else if (vv === 'tree') {
        const ids = new Set((st.nodes || []).map((n) => n.id));
        if (st.root != null && !ids.has(st.root)) errs.push(`${where}: tree root ${st.root} missing`);
        (st.nodes || []).forEach((n) => (n.children || []).forEach((c) => { if (c != null && !ids.has(c)) errs.push(`${where}: tree child ${c} missing`); }));
        kindsOk(st.hl, 'hl');
      } else if (vv === 'gantt') {
        (st.segments || []).forEach((s) => { if (!(s.end >= s.start)) errs.push(`${where}: gantt segment ends before it starts`); });
      }
    };
    chk(v, fr);
    (fr.also || []).forEach((x) => chk(x.view, x));
    return errs;
  }

  const api = { add, get: (id) => REG[id], all: () => ORDER.map((id) => REG[id]), parseInput, parseValue, defaults, run, renderFrame, checkFrame, H, KIND, KINDS, VIEWS, esc };
  root.NXALGO = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);

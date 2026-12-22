/* Cache Clash (System Design Studio). A cache shelf in front of a database that can serve only so many reads a tick.
   Products #1..#30 are asked for with Zipf popularity (a few are very popular), so a small cache catches most reads.
   Requests in one tick are concurrent: misses for the same key all go to the database unless misses are coalesced.
   Writes change prices; a cached copy older than the database is a stale read. Eviction: LRU, LFU or FIFO. */
(function (root) {
  'use strict';
  const ID = 'cache-clash';
  const NK = 30;
  const LEVELS = [
    { title: 'Warm it up', goal: 'Keep the database at 11 reads a tick or fewer for 16 ticks, with as small a cache as you can. Popularity is skewed: a few products get most views.', req: 20, cap: 11, ticks: 16, size: 2, lock: ['policy', 'ttl', 'inv', 'coal'], ttl: 0, maxSize: 12, hitMin: 0 },
    { title: 'The nightly scan', goal: 'Every 4 ticks a report reads 12 products nobody else wants. Keep the database at 13 reads a tick or fewer through 20 ticks.', req: 20, cap: 13, ticks: 20, size: 6, lock: ['size', 'ttl', 'inv', 'coal'], ttl: 0, scan: 4, scanN: 12 },
    { title: 'Fresh prices', goal: 'Prices change every tick. Over 20 ticks, serve at most 3 stale prices and keep the hit ratio at 60% or more.', req: 20, cap: 14, ticks: 20, size: 8, lock: ['size', 'policy', 'coal'], ttl: 12, writes: 2, staleMax: 3, hitMin: 0.6 },
    { title: 'Viral product', goal: 'Product #1 goes viral: half of all views. Its price changes every 5 ticks. Survive 20 ticks without the database going over 10 reads.', req: 30, cap: 10, ticks: 20, size: 8, lock: ['size', 'policy', 'inv'], ttl: 8, inv: true, viral: 0.5, hotWrite: 5, fill: 24 },
  ];
  const SAND = { req: 20, cap: 10, ticks: 0, size: 6, lock: [], ttl: 10, writes: 1, scan: 0, maxSize: 16 };
  const POL = { lru: 'LRU (least recently used)', lfu: 'LFU (least frequently used)', fifo: 'FIFO (oldest first)' };
  const clone = (s) => JSON.parse(JSON.stringify(s));
  const lcg = (x) => ((Math.imul(x, 1103515245) + 12345) >>> 0) & 0x7fffffff;
  const W = Array.from({ length: NK }, (_, i) => 1 / Math.pow(i + 1, 1.35)), WT = W.reduce((a, b) => a + b, 0);
  const CDF = W.reduce((a, w) => { a.push((a.length ? a[a.length - 1] : 0) + w / WT); return a; }, []);
  /** the best possible hit ratio with n slots: the share of views the n most popular products get */
  const ideal = (n) => W.slice(0, n).reduce((a, b) => a + b, 0) / WT;
  const Ldef = (s) => (s.mode === 'challenge' ? LEVELS[s.level] : SAND);
  const engine = {
    id: ID, domain: 'swe', realtime: true, levels: LEVELS,
    create({ mode = 'sandbox', level = 0, seed = 7 } = {}) {
      const L = mode === 'challenge' ? LEVELS[level] : SAND;
      return { mode, level, seed, rng: (seed * 48271 + 11) % 2147483647 || 1, t: 0, size: L.size, policy: 'lru', ttl: L.ttl, inv: !!L.inv, coal: false,
        ver: Array(NK).fill(0), cache: [], dbw: [], lastReq: [], hist: [], last: null, stale: 0, hits: 0, miss: 0, over: 0, overT: [], scanN: 0, why: '', msg: '', done: false, maxDb: 0 };
    },
    actions(s) {
      const L = Ldef(s), out = [{ type: 'tick' }], lk = (k) => L.lock.includes(k);
      if (!lk('size')) { if (s.size > 1) out.push({ type: 'size', value: s.size - 1 }); if (s.size < (L.maxSize || 16)) out.push({ type: 'size', value: s.size + 1 }); }
      if (!lk('policy')) Object.keys(POL).forEach((p) => { if (p !== s.policy) out.push({ type: 'policy', value: p }); });
      if (!lk('ttl')) [0, 1, 2, 4, 8, 12].forEach((v) => { if (v !== s.ttl) out.push({ type: 'ttl', value: v }); });
      if (!lk('inv')) out.push({ type: 'inv' });
      if (!lk('coal')) out.push({ type: 'coal' });
      return out;
    },
    apply(s, a) {
      if (engine.status(s).phase !== 'playing') return s;
      const L = Ldef(s), lk = (k) => L.lock.includes(k);
      if (a.type === 'size') { const v = Math.max(1, Math.min(L.maxSize || 16, Math.round(+a.value))); if (lk('size') || !isFinite(v) || v === s.size) return s; const x = clone(s); x.size = v; while (x.cache.length > v) evict(x); x.msg = `Cache holds ${v} product${v > 1 ? 's' : ''}. At best that catches ${Math.round(ideal(v) * 100)}% of views: the share the top ${v} get.`; return x; }
      if (a.type === 'policy') { if (lk('policy') || !POL[a.value] || a.value === s.policy) return s; const x = clone(s); x.policy = a.value; x.msg = `Eviction is now ${POL[a.value]}.`; return x; }
      if (a.type === 'ttl') { const v = Math.max(0, Math.min(20, Math.round(+a.value))); if (lk('ttl') || !isFinite(v) || v === s.ttl) return s; const x = clone(s); x.ttl = v; x.msg = v ? `New copies expire after ${v} tick${v > 1 ? 's' : ''}.` : 'Copies never expire.'; return x; }
      if (a.type === 'inv') { if (lk('inv')) return s; const x = clone(s); x.inv = !x.inv; x.msg = x.inv ? 'A price change now deletes the cached copy, so the next read fetches the new price.' : 'Price changes no longer touch the cache.'; return x; }
      if (a.type === 'coal') { if (lk('coal')) return s; const x = clone(s); x.coal = !x.coal; x.msg = x.coal ? 'Coalescing on: when many requests miss the same key, one fetches it and the rest wait for that answer.' : 'Coalescing off: every miss goes to the database.'; return x; }
      if (a.type !== 'tick') return s;
      const x = clone(s); x.t++;
      const pick = () => { x.rng = lcg(x.rng); const r = (x.rng % 100000) / 100000; if (L.viral && r < L.viral) return 0; const q = L.viral ? (r - L.viral) / (1 - L.viral) : r; let i = 0; while (i < NK - 1 && CDF[i] < q) i++; return i; };
      // writes first: prices change
      const wrote = [];
      if (L.writes) for (let i = 0; i < L.writes; i++) { const k = pick(); x.ver[k]++; wrote.push(k); }
      if (L.hotWrite && x.t % L.hotWrite === 0) { x.ver[0]++; wrote.push(0); }
      if (x.inv) wrote.forEach((k) => { x.cache = x.cache.filter((e) => e.k !== k); });
      // expiry
      if (x.cache.some((e) => e.exp && e.exp <= x.t)) x.cache = x.cache.filter((e) => !(e.exp && e.exp <= x.t));
      const reqs = []; for (let i = 0; i < L.req; i++) reqs.push(pick());
      const scan = L.scan && x.t % L.scan === 2;
      if (scan) for (let i = 0; i < L.scanN; i++) reqs.push(100 + x.scanN++);
      let hits = 0, miss = 0, stale = 0, db = 0, waited = 0, scanMiss = 0;
      // requests run in order; a database fetch takes L.fill request-slots to come back, and requests for the
      // same key in that window miss too (each goes to the database unless misses are coalesced)
      const fly = {}, fill = L.fill || 3, out = [];
      const land = (upto) => { Object.keys(fly).map(Number).filter((k) => fly[k] <= upto).sort((a, b) => fly[a] - fly[b]).forEach((k) => { const at = x.t + fly[k] / 1000; delete fly[k]; if (x.size < 1 || x.cache.some((c) => c.k === k)) return; while (x.cache.length >= x.size) evict(x); const j = x.ttl > 2 ? ((k * 7 + x.t) % 3) - 1 : 0; x.cache.push({ k, v: k < NK ? x.ver[k] : 0, exp: x.ttl ? x.t + x.ttl + j : 0, last: at, freq: 1, born: at }); }); };
      reqs.forEach((k, ri) => {
        land(ri);
        const e = x.cache.find((c) => c.k === k), now = x.t + ri / 1000;
        if (e) { hits++; e.last = now; e.freq++; const st = k < NK && e.v < x.ver[k]; if (st) stale++; out.push([k, st ? 's' : 'h']); return; }
        if (k >= 100) scanMiss++; else miss++;
        if (fly[k] != null && x.coal) { waited++; out.push([k, 'w']); return; }
        out.push([k, 'm']); db++; if (fly[k] == null) fly[k] = ri + fill;
      });
      land(1e9); x.lastReq = out;
      x.stale += stale; if (x.t > 3) { x.hits += hits; x.miss += miss; x.maxDb = Math.max(x.maxDb, db); }
      x.last = { reqs: reqs.length, hits, miss, stale, db, waited, scan: scan ? L.scanN : 0, scanMiss, wrote, hot0: reqs.filter((k) => k === 0).length };
      if (x.t > 3) x.dbw = x.dbw.concat(db).slice(-3);
      const avg = x.dbw.length ? Math.round(x.dbw.reduce((q, v) => q + v, 0) / x.dbw.length * 10) / 10 : 0, warm = x.t <= 3, bad = avg > L.cap && !warm;
      x.last.avg = avg;
      x.hist.push({ t: x.t, hits, miss: miss + scanMiss, sm: scanMiss, db, stale, over: bad }); if (x.hist.length > 24) x.hist.shift();
      if (bad) { x.over++; x.overT.push(x.t); }
      // why it failed, in terms of the idea the level teaches
      if (s.mode === 'challenge' && bad) {
        const was = `the database averaged ${avg} reads a tick over the last 3 ticks, over its limit of ${L.cap}`;
        if (L.viral) x.why = `${was}. When #1 expired or changed, ${x.last.hot0} requests missed it at the same moment and each went to the database: a stampede. Let one request refill the key while the rest wait (coalesce misses).`;
        else if (L.scan) x.why = `${was}. The report's ${L.scanN} cold products pushed the popular ones out under ${POL[x.policy].split(' ')[0]}. An eviction policy that counts how often a key is used keeps the hot set through a scan.`;
        else if (L.writes) x.why = `${was}: copies expire before anyone reuses them. Keep copies longer and delete a copy when its price changes.`;
        else x.why = `${was}: a cache of ${x.size} cannot hold the hot set. The top ${x.size} products get only ${Math.round(ideal(x.size) * 100)}% of views.`;
      }
      if (s.mode === 'challenge' && L.staleMax != null && x.stale > L.staleMax) x.why = `${x.stale} shoppers saw an old price. A copy kept ${x.ttl ? x.ttl + ' ticks' : 'forever'} outlives the price; ${x.inv ? 'expire sooner' : 'delete the copy when the price changes (invalidate on write)'}.`;
      if (s.mode === 'challenge' && !x.why && L.ticks && x.t >= L.ticks) {
        const H = x.hits / Math.max(1, x.hits + x.miss);
        if (L.hitMin && H < L.hitMin) x.why = `the hit ratio was ${Math.round(H * 100)}%, under ${Math.round(L.hitMin * 100)}%: copies expire before anyone reuses them. A longer TTL is safe once changes delete the copy.`;
        else x.done = true;
      }
      x.msg = `${reqs.length} reads: ${hits} hits, ${miss + scanMiss} misses${x.last.waited ? ` (${x.last.waited} waited on a fetch)` : ''}, ${db} to the database${stale ? `, ${stale} stale` : ''}${scan ? '. The report job scanned cold products' : ''}${wrote.length ? `. Price change${wrote.length > 1 ? 's' : ''}: ${[...new Set(wrote)].map((k) => '#' + (k + 1)).join(', ')}` : ''}.`;
      return x;
    },
    status(s) {
      if (s.why) return { phase: 'lost', reason: s.why };
      if (s.done) { const L = LEVELS[s.level], H = s.hits / Math.max(1, s.hits + s.miss); return { phase: 'won', score: Math.max(1, Math.round(H * 100 - (L.lock.includes('size') ? 0 : s.size * 3) + 20)) }; }
      return { phase: 'playing' };
    },
    invariants(s) {
      const e = [];
      if (s.cache.length > s.size) e.push('cache holds more than its size');
      if (new Set(s.cache.map((c) => c.k)).size !== s.cache.length) e.push('a key is cached twice');
      if (s.cache.some((c) => c.k < NK && c.v > s.ver[c.k])) e.push('a cached copy is newer than the database');
      if (s.hits < 0 || s.miss < 0 || s.stale < 0) e.push('counters out of range');
      return e;
    },
    telemetry(prev, next, a) {
      const ev = [];
      if (a.type === 'tick' && next.last) {
        const L = Ldef(next), h = next.hist.slice(-6), H = h.reduce((q, x) => q + x.hits, 0) / Math.max(1, h.reduce((q, x) => q + x.hits + x.miss - (x.sm || 0), 0));
        if (h.length >= 4 && H >= 0.7 && prev.hist.length < 24) ev.push('cache_hit_ratio');
        if ((next.last.scan || next.last.waited >= 3) && next.t > 3 && next.last.avg <= L.cap) ev.push('traffic_spike_survived');
      }
      if ((a.type === 'policy' && a.value === 'lfu') || (a.type === 'coal' && next.coal) || (a.type === 'inv' && next.inv)) { if (prev.over || prev.stale || prev.t >= 2) ev.push('bottleneck_identified'); }
      return ev;
    },
    demo: {
      win: { opts: { mode: 'challenge', level: 1 }, actions: [{ type: 'tick' }, { type: 'tick' }, { type: 'policy', value: 'lfu' }, ...Array(18).fill({ type: 'tick' })] },
      loss: { opts: { mode: 'challenge', level: 1 }, actions: Array(7).fill({ type: 'tick' }) },
    },
    _ideal: ideal,
  };
  function evict(x) {
    let j = 0;
    for (let i = 1; i < x.cache.length; i++) {
      const a = x.cache[i], b = x.cache[j];
      if (x.policy === 'lru' ? a.last < b.last || (a.last === b.last && a.born < b.born) : x.policy === 'lfu' ? a.freq < b.freq || (a.freq === b.freq && a.last < b.last) : a.born < b.born) j = i;
    }
    x.cache.splice(j, 1);
  }
  if (typeof module !== 'undefined' && module.exports) { module.exports = engine; return; }

  /* ---------------- view ---------------- */
  const NX = root.NX, L_ = NX.label, f1 = (v) => Math.round(v * 10) / 10;
  const KC = ['#f0b43c', '#e07a5f', '#e88cb0', '#8e6cc2', '#5a7ec8', '#3a9e98', '#a8794c'], kcol = (k) => (k >= 100 ? '#a9a39a' : KC[Math.min(6, Math.floor(Math.log2(k + 1)))]);
  /** characters that fit in w px at this font size, sized for wide fallback fonts (about 0.6 em a character) */
  const fitN = (w, size) => Math.max(8, Math.floor(w / (size * 0.6))), tw = (t, size) => String(t).length * size * 0.6;
  /** panel heading that wraps when the font is wide; returns the markup and the extra height it took */
  const heading = (x, y, w, t) => { const n = NX.wrap(t, fitN(w - 28, 15)).length; return { g: NX.para(x + 14, y + 24, t, fitN(w - 28, 15), { anchor: 'start', size: 15, weight: 800, halo: false, lh: 20 }), dy: (n - 1) * 20 }; };
  const kname = (k) => (k >= 100 ? 'old' : '#' + (k + 1));
  function cylinder(I, x, y, r, h, fill, label) {
    const c = I.P(x, y, 0), t = I.P(x, y, h), rx = r * I.s, ry = rx / 2;
    return `<g><path d="M${f1(c[0] - rx)},${f1(t[1])} L${f1(c[0] - rx)},${f1(c[1])} A${f1(rx)},${f1(ry)} 0 0 0 ${f1(c[0] + rx)},${f1(c[1])} L${f1(c[0] + rx)},${f1(t[1])} Z" fill="${NX.shade(fill, -0.15)}"/><path d="M${f1(c[0])},${f1(t[1] + ry)} L${f1(c[0])},${f1(c[1] + ry)} A${f1(rx)},${f1(ry)} 0 0 0 ${f1(c[0] + rx)},${f1(c[1])} L${f1(c[0] + rx)},${f1(t[1])} A${f1(rx)},${f1(ry)} 0 0 1 ${f1(c[0])},${f1(t[1] + ry)}Z" fill="${NX.shade(fill, -0.3)}"/><ellipse cx="${f1(c[0])}" cy="${f1(t[1])}" rx="${f1(rx)}" ry="${f1(ry)}" fill="${NX.shade(fill, 0.15)}" stroke="#fff" stroke-opacity=".55" stroke-width="1.2"/>${label ? L_(c[0], t[1] + 5, label, { size: 13, weight: 800, fill: NX.onCol(NX.shade(fill, 0.15)), halo: false }) : ''}</g>`;
  }
  function shelfIso(ctx, s, Wd) {
    const L = Ldef(s), n = s.size, SP = 1.0, GX = Math.max(10.5, 4.4 + Math.min(n, 8) * SP + 2.8), GY = 3.6 + (n > 8 ? 1.1 : 0), sc = Math.min(64, (Wd - 24) / (GX + GY));
    const ox = 12 + GY * sc, oy = 12 + 1.8 * sc, I = NX.iso(ox, oy, sc), H = Math.ceil(oy + (GX + GY) * sc / 2 + 18);
    let g = I.tile(0, 0, GX, GY, ctx.color, { op: 0.16 }) + I.tile(3.4, 0.6, Math.min(n, 8) * SP + 0.3, n > 8 ? 2.5 : 1.4, 'var(--kraft)', { op: 0.55 });
    const last = s.last || { hits: 0, db: 0, reqs: 0 }, items = [], tags = [];
    const C = [1.2, 2.0], DBp = [GX - 1.5, 2.2];
    const dots = (a, b, k, col) => { const p = I.P(a[0], a[1], 0.05), q = I.P(b[0], b[1], 0.05); let o = I.link([a[0], a[1], 0.05], [b[0], b[1], 0.05], { width: 2 + Math.min(6, k * 0.35), color: col, op: k ? 0.8 : 0.25 }); const m = Math.min(6, k); for (let i = 0; i < m; i++) { const f = (i + 0.5) / m; o += `<circle cx="${f1(p[0] + (q[0] - p[0]) * f)}" cy="${f1(p[1] + (q[1] - p[1]) * f)}" r="${f1(Math.max(3.5, sc * 0.07))}" fill="${col}" stroke="#fff" stroke-width="1.2"/>`; } return o; };
    g += dots([C[0] + 0.6, C[1]], [3.3, C[1] - 0.2], Math.round(last.reqs / 4), '#e88cb0');
    g += dots([3.4 + Math.min(n, 8) * SP + 0.4, 1.6], [DBp[0] - 0.4, DBp[1]], last.db, last.db > L.cap ? '#c94b5f' : '#3a9e98');
    // shoppers
    [[0.4, 1.0], [1.3, 0.8], [0.5, 2.0], [1.6, 1.9], [0.9, 2.9], [1.8, 2.9]].forEach(([x, y], i) => items.push({ d: x + y, g: I.token(x, y, 0.35, NX.PALETTE[(i + 2) % 8], { r: sc * 0.26 }) }));
    // the shelf: one slot per cached copy
    for (let i = 0; i < n; i++) {
      const col = i % 8, row = Math.floor(i / 8), x = 3.55 + col * SP, y = 0.75 + row * 1.1, e = s.cache[i];
      if (!e) { items.push({ d: x + y, g: I.tile(x, y, 0.7, 0.8, 'var(--sheet)', { stroke: 'var(--mute)', dash: '4 4', sw: 1.4, op: 0.7 }) }); continue; }
      const stale = e.k < NK && e.v < s.ver[e.k], life = e.exp ? Math.max(0, Math.min(1, (e.exp - s.t) / Math.max(1, s.ttl))) : 1, hh = 0.35 + 0.5 * life;
      items.push({ d: x + y + 0.5, g: I.block(x, y, 0, 0.7, 0.8, hh, kcol(e.k), { label: kname(e.k), highlight: stale ? 'var(--red)' : null }) });
      if (stale) { const p = I.P(x + 0.35, y + 0.4, hh + 0.5); tags.push(L_(p[0], p[1], 'stale', { size: 13, weight: 800, fill: 'var(--red)' })); }
    }
    items.push({ d: DBp[0] + DBp[1] + 0.5, g: cylinder(I, DBp[0], DBp[1], 0.55, 1.1, last.db > L.cap ? '#c94b5f' : '#3a9e98', 'DB') });
    // database queue: one paper slip per read this tick, a red line at its limit
    const qn = Math.min(24, last.db); for (let i = 0; i < qn; i++) items.push({ d: DBp[0] + DBp[1] + 1 + i * 0.01, g: I.block(DBp[0] - 0.25 + (i % 2) * 0.2, DBp[1] + 0.8, 0.12 * i, 0.4, 0.4, 0.1, i >= L.cap ? '#c94b5f' : '#f4ecdd') });
    items.sort((a, b) => a.d - b.d).forEach((it) => { g += it.g; });
    const capP = I.P(DBp[0] - 0.25, DBp[1] + 0.8, 0.12 * L.cap); tags.push(`<line x1="${f1(capP[0] - 0.5 * sc)}" y1="${f1(capP[1])}" x2="${f1(capP[0] + 0.7 * sc)}" y2="${f1(capP[1])}" stroke="var(--red)" stroke-width="2.5" stroke-dasharray="5 4"/>`);
    const cp = I.P(DBp[0] + 0.5, DBp[1] + 1.3, 0); tags.push(L_(cp[0] + 14, cp[1] + 18, `${last.db} reads · limit ${L.cap}`, { size: 14, weight: 800, fill: last.db > L.cap ? 'var(--red)' : 'var(--ink)' }));
    const sp = I.P(3.4 + Math.min(n, 8) * SP * 0.5, (n > 8 ? 3.1 : 2.0) + 0.2, 0); tags.push(L_(sp[0], sp[1] + 22, `cache: ${s.cache.length} of ${n} slots · ${s.policy.toUpperCase()}${s.ttl ? ` · TTL ${s.ttl}` : ''}`, { size: 14, weight: 800 }));
    const up = I.P(0.9, 1.0, 0.9); tags.push(L_(up[0], up[1] - 4, `${last.reqs || L.req} reads a tick`, { size: 14, weight: 800 }));
    return { g: g + tags.join(''), h: H };
  }
  function histPanel(x, y, w, h, s, L) {
    let g = NX.sheet(x, y, w, h); const H = s.hist, n = Math.max(L.ticks || 20, H.length);
    const hd = heading(x, y, w, 'Each tick: hits and database reads'); g += hd.g;
    // legend: one row when it fits, else the limit gets its own row under hits and database reads
    const oneRow = 82 + tw('database reads', 13) + 16 + tw(`limit ${L.cap}`, 13) <= w - 28, legH = oneRow ? 0 : 20;
    const px = x + 14, pw = w - 28, py = y + 40 + hd.dy, ph = h - 70 - hd.dy - legH, max = Math.max(L.req + (L.scanN || 0), 10), bw = pw / n, Y = (v) => py + ph - (v / max) * ph;
    g += `<line x1="${px}" y1="${py + ph}" x2="${px + pw}" y2="${py + ph}" stroke="var(--line)" stroke-width="2"/><line x1="${px}" y1="${f1(Y(L.cap))}" x2="${px + pw}" y2="${f1(Y(L.cap))}" stroke="var(--red)" stroke-width="1.6" stroke-dasharray="5 4"/>`;
    H.forEach((p, i) => { const x0 = px + i * bw + 1.5, ww = Math.max(2, bw - 3); g += `<rect x="${f1(x0)}" y="${f1(Y(p.hits))}" width="${f1(ww)}" height="${f1(py + ph - Y(p.hits))}" fill="#5f9d5f" opacity=".75"/><rect x="${f1(x0 + ww * 0.2)}" y="${f1(Y(Math.min(max, p.db)))}" width="${f1(ww * 0.6)}" height="${f1(py + ph - Y(Math.min(max, p.db)))}" fill="${p.over ? '#c94b5f' : '#3a9e98'}"/>`; });
    const ly = y + h - 11 - legH;
    g += `<rect x="${px}" y="${ly - 11}" width="12" height="12" fill="#5f9d5f" opacity=".75"/>` + L_(px + 18, ly, 'hits', { anchor: 'start', size: 13, fill: 'var(--mute)', halo: false }) + `<rect x="${px + 64}" y="${ly - 11}" width="12" height="12" fill="#3a9e98"/>` + L_(px + 82, ly, 'database reads', { anchor: 'start', size: 13, fill: 'var(--mute)', halo: false });
    g += oneRow ? L_(x + w - 14, ly, `limit ${L.cap}`, { anchor: 'end', size: 13, fill: 'var(--red)', halo: false }) : `<line x1="${px}" y1="${y + h - 15}" x2="${px + 12}" y2="${y + h - 15}" stroke="var(--red)" stroke-width="2" stroke-dasharray="4 3"/>` + L_(px + 18, y + h - 11, `limit ${L.cap} reads a tick`, { anchor: 'start', size: 13, fill: 'var(--red)', halo: false });
    return g;
  }
  function lastPanel(x, y, w, h, s) {
    let g = NX.sheet(x, y, w, h); const L = Ldef(s), R = s.lastReq || [];
    const hd = heading(x, y, w, 'Last tick, read by read'); g += hd.g;
    if (!R.length) return g + L_(x + w / 2, y + h / 2 + 6, 'Press Run or Step', { size: 14, fill: 'var(--mute)', halo: false });
    // the legend takes one row when it fits, two otherwise; the grid of reads fills the space above it
    const legOne = tw('green hit · red miss · amber waited · purple stale', 13) <= w - 28, legH = legOne ? 24 : 42;
    const per = Math.max(5, Math.floor((w - 28) / 46)), cw = (w - 28) / per, rows = Math.ceil(Math.min(R.length, per * 5) / per), ch = Math.min(34, (h - 38 - hd.dy - legH - 4) / Math.max(1, rows));
    R.slice(0, per * 5).forEach((r, i) => { const cx = x + 14 + (i % per) * cw, cy = y + 38 + hd.dy + Math.floor(i / per) * ch, col = r[1] === 'h' ? '#5f9d5f' : r[1] === 'w' ? '#f0b43c' : r[1] === 's' ? '#6b2c91' : '#c94b5f';
      g += `<rect x="${f1(cx + 2)}" y="${f1(cy)}" width="${f1(cw - 4)}" height="${f1(ch - 5)}" rx="6" fill="${col}" opacity="${r[1] === 'h' ? 0.85 : 1}"/>` + L_(cx + cw / 2, cy + ch / 2 + 2, r[0] >= 100 ? 'old' : '#' + (r[0] + 1), { size: 13, weight: 800, fill: '#fff', halo: false }); });
    const leg = (t, yy) => L_(x + 14, yy, t, { anchor: 'start', size: 13, fill: 'var(--mute)', halo: false });
    g += legOne ? leg('green hit · red miss · amber waited · purple stale', y + h - 10) : leg('green hit · red miss', y + h - 26) + leg('amber waited · purple stale', y + h - 9);
    return g;
  }
  function curvePanel(x, y, w, h, s) {
    let g = NX.sheet(x, y, w, h);
    const hd = heading(x, y, w, 'Best hit ratio for each cache size'); g += hd.g;
    const px = x + 46, pw = w - 62, py = y + 46 + hd.dy, ph = h - 82 - hd.dy, X = (n) => px + ((n - 1) / 15) * pw, Y = (v) => py + ph - v * ph;
    let d = ''; for (let n = 1; n <= 16; n++) d += (n > 1 ? 'L' : 'M') + f1(X(n)) + ',' + f1(Y(engine._ideal(n)));
    g += `<line x1="${px}" y1="${py + ph}" x2="${px + pw}" y2="${py + ph}" stroke="var(--line)" stroke-width="2"/><path d="${d}" fill="none" stroke="var(--ink)" stroke-width="2.5"/>`;
    const hv = engine._ideal(s.size); g += `<circle cx="${f1(X(Math.min(16, s.size)))}" cy="${f1(Y(hv))}" r="7" fill="#f0b43c" stroke="var(--sheet)" stroke-width="2"/>`;
    g += L_(px - 6, Y(1) + 5, '100%', { anchor: 'end', size: 13, fill: 'var(--mute)', halo: false }) + L_(px - 6, py + ph + 4, '0', { anchor: 'end', size: 13, fill: 'var(--mute)', halo: false });
    g += L_(px, py + ph + 20, '1 slot', { anchor: 'start', size: 13, fill: 'var(--mute)', halo: false }) + L_(px + pw, py + ph + 20, '16 slots', { anchor: 'end', size: 13, fill: 'var(--mute)', halo: false });
    g += L_(x + 14, y + h - 12, '', { size: 13 });
    const tp = X(Math.min(16, s.size)); g += L_(Math.min(px + pw - 40, Math.max(px + 40, tp)), Y(hv) - 14, `${s.size} → ${Math.round(hv * 100)}%`, { size: 14, weight: 800 });
    return g;
  }
  function narrowList(ctx, s, Wd) {
    const L = Ldef(s), last = s.last || { db: 0, hits: 0, reqs: 0 };
    let g = L_(12, 24, `Cache: ${s.cache.length} of ${s.size} · ${s.policy.toUpperCase()}${s.ttl ? ` · TTL ${s.ttl}` : ''}`, { anchor: 'start', size: 15, weight: 800 });
    const per = Math.max(4, Math.floor((Wd - 24) / 54)), cw = (Wd - 24) / per;
    for (let i = 0; i < s.size; i++) { const e = s.cache[i], x = 12 + (i % per) * cw, y = 36 + Math.floor(i / per) * 50; if (!e) { g += `<rect x="${f1(x + 2)}" y="${y}" width="${f1(cw - 6)}" height="42" rx="6" fill="none" stroke="var(--mute)" stroke-dasharray="4 4"/>`; continue; } const st = e.k < NK && e.v < s.ver[e.k]; g += NX.box(x + 2, y, cw - 6, 42, kname(e.k), { fill: kcol(e.k), size: 14, stroke: st ? 'var(--red)' : null, sw: 3 }); }
    const y0 = 36 + Math.ceil(s.size / per) * 50 + 8;
    g += NX.sheet(12, y0, Wd - 24, 56, { shadow: false }) + L_(24, y0 + 24, `Database: ${last.db} reads this tick (limit ${L.cap})`, { anchor: 'start', size: 14, weight: 800, fill: last.db > L.cap ? 'var(--red)' : 'var(--ink)', halo: false });
    const bw = Wd - 48; g += `<rect x="24" y="${y0 + 34}" width="${bw}" height="10" rx="5" fill="var(--tint)"/><rect x="24" y="${y0 + 34}" width="${f1(Math.min(1, last.db / (L.cap * 2)) * bw)}" height="10" rx="5" fill="${last.db > L.cap ? '#c94b5f' : '#3a9e98'}"/><line x1="${f1(24 + bw / 2)}" y1="${y0 + 30}" x2="${f1(24 + bw / 2)}" y2="${y0 + 48}" stroke="var(--red)" stroke-width="2"/>`;
    return { g, h: y0 + 66 };
  }
  NX.registerSim({
    id: ID, title: 'Cache Clash', engine,
    howto: {
      tap: 'Set the cache size, the eviction policy and the time to live in the panel, then press Run. Each tick shoppers read prices; hits come from the cache, misses go to the database.',
      win: 'Keep database reads (and stale prices) under the limits in the goal for every tick.',
      terms: [['hit / miss', 'the price was in the cache, or had to be fetched from the database'], ['eviction', 'which item to throw out when the cache is full'], ['LRU / LFU', 'evict the least recently used, or the least often used'], ['TTL', 'how long a copy may live before it must be fetched again']],
    },
    sandbox: 'Shoppers read product prices; a few products are far more popular. Size the cache, pick an eviction policy and a TTL, and watch hits, database reads and stale prices.',
    view: {
      tickMs: 800,
      render(ctx, s) {
        const Wd = ctx.w, L = Ldef(s), lk = (k) => L.lock.includes(k);
        let svg, h;
        const side = s.mode === 'sandbox' || s.level === 0 ? curvePanel : lastPanel;
        if (ctx.narrow) { const a = narrowList(ctx, s, Wd); svg = a.g + histPanel(8, a.h + 4, Wd - 16, 200, s, L) + (side ? side(8, a.h + 216, Wd - 16, 200, s) : ''); h = a.h + (side ? 428 : 216); }
        else { const pw = Math.min(360, Math.round(Wd * 0.34)), a = shelfIso(ctx, s, Wd - pw - 16), ph = Math.max(a.h, side ? 470 : 260); svg = a.g + histPanel(Wd - pw - 8, 56, pw, 210, s, L) + side(Wd - pw - 8, 280, pw, 200, s); h = Math.max(ph, 492); }
        const dis = ctx.ended ? 'disabled' : '';
        let controls = '';
        if (!lk('size')) controls += `<h4>Cache size</h4><button type="button" data-a="size" data-p='{"value":${s.size - 1}}' ${s.size <= 1 || ctx.ended ? 'disabled' : ''} aria-label="Smaller cache">−</button><label style="display:flex;align-items:center;gap:8px;font-weight:800">${s.size} slots <input type="range" min="1" max="${L.maxSize || 16}" value="${s.size}" data-a="size" aria-label="Cache size in slots" ${dis}></label><button type="button" data-a="size" data-p='{"value":${s.size + 1}}' ${s.size >= (L.maxSize || 16) || ctx.ended ? 'disabled' : ''} aria-label="Bigger cache">+</button>`;
        if (!lk('policy')) controls += '<h4>When full, evict</h4>' + Object.keys(POL).map((p) => `<button type="button" data-a="policy" data-p='{"value":"${p}"}' aria-pressed="${s.policy === p}" ${dis}>${POL[p]}</button>`).join('');
        if (!lk('ttl')) controls += `<h4>Time to live</h4><select data-a="ttl" aria-label="Time to live" ${dis}>${[0, 1, 2, 3, 4, 6, 8, 12, 16].map((v) => `<option value="${v}" ${s.ttl === v ? 'selected' : ''}>${v ? v + ' tick' + (v > 1 ? 's' : '') : 'never expire'}</option>`).join('')}</select>`;
        if (!lk('inv') || !lk('coal')) controls += '<h4>On a change or a miss</h4>' + (!lk('inv') ? `<button type="button" data-a="inv" aria-pressed="${s.inv}" ${dis}>Delete copy on price change</button>` : '') + (!lk('coal') ? `<button type="button" data-a="coal" aria-pressed="${s.coal}" ${dis}>Coalesce misses</button>` : '');
        const H = s.hits / Math.max(1, s.hits + s.miss);
        const say = s.why ? 'Down: ' + s.why : s.msg || (s.mode === 'challenge' ? `${L.goal} Set it up, then press Run.` : 'Press Run. Shoppers read prices every tick; change the cache while it runs.');
        return { svg, h, controls, say, stats: [{ label: 'hit ratio so far', value: s.hits + s.miss ? Math.round(H * 100) + '%' : '–' }, { label: `database reads, worst tick (limit ${L.cap})`, value: s.maxDb }, { label: `stale prices served${L.staleMax != null ? ` (max ${L.staleMax})` : ''}`, value: s.stale }, { label: L.ticks ? `tick (of ${L.ticks})` : 'tick', value: s.t }] };
      },
    },
  });
})(typeof window !== 'undefined' ? window : globalThis);

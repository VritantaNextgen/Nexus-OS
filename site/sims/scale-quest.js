/* Scale Quest (System Design Studio). Grow a web service from a few thousand to fifteen million users.
   Each tick is a growth step: traffic rises and every tier is a queue. Utilisation ρ = load / capacity; a tier's
   time in system is service / (1 − ρ), so latency climbs slowly and then shoots up near saturation; past 100%
   the excess is dropped as errors. p95 is the 95th percentile of a mix of reads and writes (exponential per class).
   The player buys app servers, balancers, cache nodes, read replicas, shards, a CDN and a queue, against a budget. */
(function (root) {
  'use strict';
  const ID = 'scale-quest';
  // what each part costs per month and what it can do
  const PART = {
    app: { name: 'App server', cost: 100, max: 90 }, lb: { name: 'Load balancer', cost: 50, max: 4 }, cache: { name: 'Cache node', cost: 150, max: 3 },
    rep: { name: 'Read replica', cost: 200, max: 4 }, shard: { name: 'Shard', cost: 300, max: 6 }, cdn: { name: 'CDN', cost: 300, max: 1 }, queue: { name: 'Queue + workers', cost: 200, max: 1 },
  };
  const K = { perUser: 0.01, staticShare: 0.7, staticWork: 0.5, heavy: 3, appCap: 1000, lbCap: 40000, cacheCap: 60000, readCap: 1500, writeCap: 2000, hit: [0, 0.8, 0.88, 0.92], cdnHit: 0.95,
    S: { lb: 1, app: 15, cache: 1, read: 8, write: 12, heavy: 150 } };
  const LEVELS = [
    { title: 'First crowd', goal: 'Grow to 200,000 users with p95 under 400 ms, errors under 1% and the bill under $700 a month (the database is $300 of that).', start: 2000, target: 200000, grow: 7, hold: 3, budget: 700, p95: 400, err: 0.01, allow: ['app', 'lb'], wf: 0.1 },
    { title: 'Read-heavy', goal: 'Reach 1.5 million users on $2,100 a month. Nine requests in ten are reads.', start: 200000, target: 1500000, grow: 6, hold: 3, budget: 2100, p95: 400, err: 0.01, allow: ['app', 'lb', 'cache', 'rep'], wf: 0.1, base: { app: 2, lb: 1 } },
    { title: 'Pictures everywhere', goal: 'Reach 5 million users on $3,800. Seven requests in ten are images and scripts.', start: 1500000, target: 5000000, grow: 6, hold: 3, budget: 3800, p95: 400, err: 0.01, allow: ['app', 'lb', 'cache', 'rep', 'cdn'], wf: 0.1, base: { app: 14, lb: 1, cache: 1 } },
    { title: 'Write wall', goal: 'Reach 15 million users on $10,500. One database can only take so many writes.', start: 5000000, target: 15000000, grow: 6, hold: 3, budget: 10500, p95: 400, err: 0.01, allow: ['app', 'lb', 'cache', 'rep', 'cdn', 'shard'], wf: 0.1, base: { app: 26, lb: 1, cache: 3, cdn: 1 } },
    { title: 'Flash sale', goal: 'Hold 3 million users through a sale where 4 in 10 requests are checkouts. Keep p95 under 300 ms on $5,500.', start: 3000000, target: 3000000, grow: 0, hold: 10, budget: 5500, p95: 300, err: 0.01, allow: ['app', 'lb', 'cache', 'rep', 'cdn', 'shard', 'queue'], wf: 0.1, sale: [3, 8], base: { app: 24, lb: 1, cache: 3, cdn: 1, shard: 2 } },
  ];
  const SAND = { start: 1000, target: 15000000, grow: 24, hold: 1000, budget: null, p95: 400, err: 0.01, allow: Object.keys(PART), wf: 0.1 };
  const clone = (s) => JSON.parse(JSON.stringify(s));
  const r1 = (v) => Math.round(v * 10) / 10;
  const lcg = (x) => (Math.imul(x, 1103515245) + 12345) >>> 0 & 0x7fffffff;
  const T = (S, rho) => (rho < 0.97 ? S / (1 - rho) : S / 0.03);
  const drop = (rho) => (rho > 1 ? 1 - 1 / rho : 0);
  const cost = (c) => Object.keys(PART).reduce((a, k) => a + (k === 'rep' ? c.rep * c.shard : c[k]) * PART[k].cost, 0);
  const Ldef = (s) => (s.mode === 'challenge' ? LEVELS[s.level] : SAND);
  const usersAt = (L, t) => (L.grow ? Math.round(L.start * Math.pow(L.target / L.start, Math.min(t, L.grow) / L.grow)) : L.target);
  /* p95 of a mix of two exponential latencies (fraction fr with mean a, the rest with mean b) */
  function p95mix(fr, a, b) {
    let lo = 0, hi = 60 * Math.max(a, b, 1);
    for (let i = 0; i < 50; i++) { const x = (lo + hi) / 2, tail = fr * Math.exp(-x / a) + (1 - fr) * Math.exp(-x / b); if (tail > 0.05) lo = x; else hi = x; }
    return Math.round(hi);
  }
  /** One moment of traffic through the current build: loads, utilisation per tier, p95, errors. */
  function measure(c, users, wf) {
    const rps = users * K.perUser, stat = rps * K.staticShare, dyn = rps - stat, reads = dyn * (1 - wf), writes = dyn * wf;
    const edge = c.cdn ? stat * K.cdnHit : 0, origin = stat - edge, lbIn = dyn + origin;
    const apps = c.lb > 0 ? c.app : Math.min(1, c.app), h = K.hit[c.cache];
    const appWork = dyn + origin * K.staticWork + (c.queue ? 0 : writes * K.heavy);
    const u = {
      lb: c.lb ? lbIn / (c.lb * K.lbCap) : 0,
      app: appWork / (Math.max(1, apps) * K.appCap),
      cache: c.cache ? reads / (c.cache * K.cacheCap) : 0,
      read: (reads * (1 - h)) / (K.readCap * (1 + c.rep) * c.shard),
      write: writes / (K.writeCap * c.shard),
    };
    const Tl = c.lb ? T(K.S.lb, u.lb) : 0, Ta = T(K.S.app, u.app), Tc = T(K.S.cache, u.cache), Tr = T(K.S.read, u.read), Tw = T(K.S.write, u.write);
    const mr = Tl + Ta + h * Tc + (1 - h) * Tr, mw = Tl + Ta + Tw + (c.queue ? 0 : K.S.heavy);
    const p95 = p95mix(1 - wf, mr, mw);
    const dbDrop = ((reads * (1 - h)) * drop(u.read) + writes * drop(u.write)) / dyn;
    const err = 1 - (1 - drop(u.lb)) * (1 - drop(u.app)) * (1 - dbDrop);
    let bn = 'app', top = -1;
    for (const k of ['lb', 'app', 'cache', 'read', 'write']) if (u[k] > top) { top = u[k]; bn = k; }
    return { users, rps: Math.round(rps), edge: Math.round(edge), lbIn: Math.round(lbIn), appWork: Math.round(appWork), reads: Math.round(reads), dbReads: Math.round(reads * (1 - h)), writes: Math.round(writes), h, u, p95, err, bn, apps, mr: r1(mr), mw: r1(mw) };
  }
  // the misconception behind each way of falling over, and the fix
  const WHY = {
    nolb: 'the new app servers sat idle: without a load balancer every request still went to the first server. Add a balancer to spread traffic',
    app: 'the app servers ran out of CPU. Latency explodes as a server nears 100% busy, so add servers before they reach about 80%',
    lb: 'the load balancer itself saturated. A balancer is a server too: add another, or move static files to a CDN',
    read: 'every read still hit the database. More app servers cannot help a database that is full; cache hot reads or add read replicas',
    write: 'one database can take only so many writes. Replicas copy writes, they do not share them: split the data across shards',
    cache: 'the cache nodes were saturated: add a cache node',
    budget: 'the bill went over budget. Scaling is about the cheapest part that removes the bottleneck, not buying one of everything',
    heavy: 'checkout did slow work (receipts, stock, search) inside the request. Put it on a queue so workers do it after the reply',
  };
  const engine = {
    id: ID, domain: 'swe', realtime: true, levels: LEVELS,
    create({ mode = 'sandbox', level = 0, seed = 7 } = {}) {
      const L = mode === 'challenge' ? LEVELS[level] : SAND, c = { app: 1, lb: 0, cache: 0, rep: 0, shard: 1, cdn: 0, queue: 0, ...(L.base || {}) };
      const s = { mode, level, seed, rng: (seed * 7919 + 13) % 2147483647 || 1, t: 0, c, wf: L.wf, wave: 1, now: null, hist: [], badP: 0, badE: 0, over: 0, why: '', msg: '', done: false, peak: 0 };
      s.now = measure(c, usersAt(L, 0), L.wf);
      return s;
    },
    actions(s) {
      const L = Ldef(s), out = [{ type: 'tick' }];
      L.allow.forEach((k) => { if (s.c[k] < PART[k].max) out.push({ type: 'add', part: k }); if (s.c[k] > (k === 'app' || k === 'shard' ? 1 : 0)) out.push({ type: 'remove', part: k }); });
      if (L.allow.includes('app') && s.c.app + 5 <= PART.app.max) out.push({ type: 'add', part: 'app', n: 5 });
      return out;
    },
    apply(s, a) {
      const L = Ldef(s);
      if (engine.status(s).phase !== 'playing') return s;
      if (a.type === 'add' || a.type === 'remove') {
        const k = a.part; if (!PART[k] || !L.allow.includes(k)) return s;
        const n = Math.max(1, Math.min(5, Math.round(a.n) || 1)), min = k === 'app' || k === 'shard' ? 1 : 0;
        const v = a.type === 'add' ? Math.min(PART[k].max, s.c[k] + n) : Math.max(min, s.c[k] - n);
        if (v === s.c[k]) return s;
        const x = clone(s); x.c[k] = v; x.now = measure(x.c, x.now.users, x.wf);
        x.msg = `${a.type === 'add' ? 'Added' : 'Removed'} ${n > 1 ? n + ' ' : ''}${PART[k].name.toLowerCase()}${n > 1 ? 's' : ''}. ${k === 'shard' && a.type === 'add' ? 'Data is split by key, so each shard takes its share of reads and writes.' : k === 'rep' ? 'Each shard gets this many read copies; writes still go to its primary.' : k === 'cache' ? `Cache hit ratio is now ${Math.round(K.hit[x.c.cache] * 100)}%: that share of reads never reaches the database.` : k === 'cdn' && x.c.cdn ? 'Images and scripts are now served from edges near users; 95% never reach you.' : k === 'queue' && x.c.queue ? 'Slow follow-up work now goes on a queue; workers do it after the reply.' : ''}`.trim();
        return x;
      }
      if (a.type !== 'tick') return s;
      const x = clone(s); x.t++;
      x.rng = lcg(x.rng); x.wave = 0.94 + (x.rng % 1000) / 1000 * 0.12;
      const sale = L.sale && x.t >= L.sale[0] && x.t <= L.sale[1];
      x.wf = sale ? 0.4 : L.wf;
      const users = Math.round(usersAt(L, x.t) * x.wave);
      x.now = measure(x.c, users, x.wf); x.peak = Math.max(x.peak, users);
      const m = x.now, bill = cost(x.c);
      x.hist.push({ t: x.t, p95: m.p95, err: r1(m.err * 100), users, sale: !!sale }); if (x.hist.length > 24) x.hist.shift();
      x.badP = m.p95 > L.p95 ? x.badP + 1 : 0; x.badE = m.err > L.err ? x.badE + 1 : 0; x.over = L.budget != null && bill > L.budget ? x.over + 1 : 0;
      const nolb = x.c.app > 1 && !x.c.lb;
      const key = sale && !x.c.queue ? 'heavy' : nolb && m.bn === 'app' ? 'nolb' : m.bn;
      if (x.over) x.why = WHY.budget;
      else if (x.badE >= 2) x.why = `errors passed ${r1(L.err * 100)}% at ${fmtU(users)} users: ${WHY[key]}.`;
      else if (x.badP >= 3) x.why = `p95 stayed above ${L.p95} ms at ${fmtU(users)} users: ${WHY[key]}.`;
      if (x.over) x.why = `the bill reached $${bill.toLocaleString('en-US')} against a $${L.budget.toLocaleString('en-US')} budget: ${WHY.budget}.`;
      const tier = { lb: 'balancer', app: 'app servers', cache: 'cache', read: 'database reads', write: 'database writes' }[m.bn];
      x.msg = `${fmtU(users)} users send ${m.rps.toLocaleString('en-US')} requests a second${sale ? ' (sale: 4 in 10 are checkouts)' : ''}. Busiest tier: ${tier} at ${Math.round(m.u[m.bn] * 100)}%${m.u[m.bn] > 0.85 ? ', deep in the steep part of the curve' : ''}.`;
      if (s.mode === 'challenge' && x.t >= L.grow + L.hold && !x.why) x.done = true;
      return x;
    },
    status(s) {
      if (s.why && (s.mode === 'challenge' || s.badE >= 2)) return { phase: 'lost', reason: s.why };
      if (s.done) { const L = LEVELS[s.level]; return { phase: 'won', score: Math.max(1, Math.round(100 - 60 * cost(s.c) / L.budget + 40 * Math.max(0, 1 - s.now.p95 / L.p95))) }; }
      return { phase: 'playing' };
    },
    invariants(s) {
      const e = [];
      for (const k in PART) { if (!Number.isInteger(s.c[k]) || s.c[k] < 0 || s.c[k] > PART[k].max) e.push(`bad count for ${k}`); }
      if (s.c.app < 1 || s.c.shard < 1) e.push('needs at least one app server and one shard');
      const m = s.now; if (!m || !(m.p95 >= 0) || !(m.err >= 0 && m.err <= 1)) e.push('metrics out of range');
      if (m && m.h > 0.95) e.push('hit ratio above the model');
      return e;
    },
    telemetry(prev, next, a) {
      const ev = [], p = prev.now, n = next.now;
      if ((a.type === 'add') && p && n && p.u[p.bn] > 0.6 && n.u[p.bn] < p.u[p.bn] * 0.85) ev.push('bottleneck_identified');
      if (a.type === 'add' && a.part === 'cache' && n.dbReads < p.dbReads) ev.push('cache_hit_ratio');
      if (a.type === 'tick' && next.hist.length) { const h = next.hist[next.hist.length - 1], L = Ldef(next); if (h.err <= L.err * 100 && h.p95 <= L.p95 && (h.sale || Math.floor(Math.log10(h.users)) > Math.floor(Math.log10(Math.max(1, prev.peak))) && prev.peak > 0)) ev.push('traffic_spike_survived'); }
      return [...new Set(ev)];
    },
    demo: {
      win: { opts: { mode: 'challenge', level: 0 }, actions: [...Array(6).fill({ type: 'tick' }), { type: 'add', part: 'lb' }, { type: 'add', part: 'app' }, { type: 'add', part: 'app' }, ...Array(4).fill({ type: 'tick' })] },
      loss: { opts: { mode: 'challenge', level: 0 }, actions: [{ type: 'add', part: 'app' }, { type: 'add', part: 'app' }, ...Array(8).fill({ type: 'tick' })] },
    },
    _measure: measure, _cost: cost,
  };
  function fmtU(n) { return n >= 1e6 ? r1(n / 1e6) + ' million' : n >= 1e4 ? Math.round(n / 1000) + ',000' : n.toLocaleString('en-US'); }
  if (typeof module !== 'undefined' && module.exports) { module.exports = engine; return; }

  /* ---------------- view ---------------- */
  const NX = root.NX, L_ = NX.label, f1 = (v) => Math.round(v * 10) / 10;
  const heat = (u) => (u < 0.6 ? '#5f9d5f' : u < 0.85 ? '#f0b43c' : '#c94b5f');
  const pctS = (u) => (u > 9.99 ? '999%+' : Math.round(u * 100) + '%');
  /** characters that fit in w px at this font size, sized for wide fallback fonts (about 0.6 em a character) */
  const fitN = (w, size) => Math.max(8, Math.floor(w / (size * 0.6)));
  const short = (n) => (n >= 1e6 ? r1(n / 1e6) + 'M' : n >= 1e3 ? Math.round(n / 1e3) + 'k' : String(n));
  function cylinder(I, x, y, r, h, fill, o = {}) {
    const c = I.P(x, y, 0), t = I.P(x, y, h), rx = r * I.s, ry = rx / 2;
    return `<g${o.attrs ? ' ' + o.attrs : ''}><path d="M${f1(c[0] - rx)},${f1(t[1])} L${f1(c[0] - rx)},${f1(c[1])} A${f1(rx)},${f1(ry)} 0 0 0 ${f1(c[0] + rx)},${f1(c[1])} L${f1(c[0] + rx)},${f1(t[1])} Z" fill="${NX.shade(fill, -0.15)}"/><path d="M${f1(c[0])},${f1(t[1] + ry)} L${f1(c[0])},${f1(c[1] + ry)} A${f1(rx)},${f1(ry)} 0 0 0 ${f1(c[0] + rx)},${f1(c[1])} L${f1(c[0] + rx)},${f1(t[1])} A${f1(rx)},${f1(ry)} 0 0 1 ${f1(c[0])},${f1(t[1] + ry)}Z" fill="${NX.shade(fill, -0.3)}"/><ellipse cx="${f1(c[0])}" cy="${f1(t[1])}" rx="${f1(rx)}" ry="${f1(ry)}" fill="${NX.shade(fill, 0.15)}" stroke="#fff" stroke-opacity=".55" stroke-width="1.2"/>${o.label ? L_(c[0], t[1] + 5, o.label, { size: 13, weight: 800, fill: NX.onCol(NX.shade(fill, 0.15)), halo: false }) : ''}</g>`;
  }
  function house(I, x, y, col) { const b = I.block(x, y, 0, 0.5, 0.5, 0.35, col), a = I.P(x, y, 0.35), b2 = I.P(x + 0.5, y, 0.35), c = I.P(x + 0.5, y + 0.5, 0.35), d = I.P(x, y + 0.5, 0.35), top = I.P(x + 0.25, y + 0.25, 0.7); return b + `<polygon points="${a} ${top} ${d}" fill="#b24a3b"/><polygon points="${d} ${top} ${c}" fill="#c8634f"/><polygon points="${c} ${top} ${b2}" fill="#8f3a2e"/>`; }
  /** latency against load for the busiest tier: the hockey stick, with where you are now */
  function curve(x, y, w, h, s, L) {
    const m = s.now, u = Math.min(1.05, m.u[m.bn]), Sv = { lb: K.S.lb, app: K.S.app, cache: K.S.cache, read: K.S.read, write: K.S.write }[m.bn];
    let g = NX.sheet(x, y, w, h);
    const tn = { lb: 'balancer', app: 'app server', cache: 'cache', read: 'DB reads', write: 'DB writes' }[m.bn];
    // caption wraps under wide fallback fonts; the plot shrinks to leave it room below the axis labels
    const cap = NX.wrap(`${tn}: ${pctS(m.u[m.bn])} busy, ${Math.round(T(Sv, Math.min(m.u[m.bn], 0.97)))} ms each`, fitN(w - 28, 13)), capH = cap.length * 18;
    const head = 'Latency rises sharply near full', headH = NX.wrap(head, fitN(w - 28, 15)).length * 20;
    const px = x + 30, pw = w - 46, py = y + 36 + headH, ph = h - 78 - headH - capH, yMax = Sv * 12;
    const X = (r) => px + (r / 1.05) * pw, Y = (t) => py + ph - Math.min(1, t / yMax) * ph;
    g += NX.para(x + 14, y + 25, head, fitN(w - 28, 15), { anchor: 'start', size: 15, weight: 800, halo: false, lh: 20 });
    g += `<line x1="${px}" y1="${py + ph}" x2="${px + pw}" y2="${py + ph}" stroke="var(--line)" stroke-width="2"/><line x1="${px}" y1="${py}" x2="${px}" y2="${py + ph}" stroke="var(--line)" stroke-width="2"/>`;
    g += `<rect x="${f1(X(0.85))}" y="${py}" width="${f1(X(1.05) - X(0.85))}" height="${ph}" fill="var(--red)" opacity=".08"/>`;
    let d = ''; for (let i = 0; i <= 60; i++) { const r = (i / 60) * 0.985, t = Sv / (1 - r); d += (i ? 'L' : 'M') + f1(X(r)) + ',' + f1(Y(t)); }
    g += `<path d="${d}" fill="none" stroke="var(--ink)" stroke-width="2.5"/>`;
    const cy = Y(T(Sv, Math.min(u, 0.985)));
    g += `<circle cx="${f1(X(u))}" cy="${f1(cy)}" r="7" fill="${heat(u)}" stroke="var(--sheet)" stroke-width="2"/>`;
    // axis labels: the y maximum sits above the axis top, the x ends sit just under the axis, the caption below them
    g += L_(px + 6, py - 8, `${yMax} ms`, { size: 13, fill: 'var(--mute)', anchor: 'start', halo: false });
    g += L_(px, py + ph + 18, '0%', { size: 13, fill: 'var(--mute)', halo: false, anchor: 'start' }) + L_(X(1), py + ph + 18, '100% busy', { size: 13, fill: 'var(--mute)', halo: false, anchor: 'end' });
    cap.forEach((ln, i) => { g += L_(x + 14, py + ph + 42 + i * 18, ln, { anchor: 'start', size: 13, weight: 800, fill: heat(m.u[m.bn]), halo: false }); });
    return g;
  }
  function timeline(x, y, w, h, s, L) {
    let g = NX.sheet(x, y, w, h);
    g += L_(x + 14, y + 25, 'p95 per step', { anchor: 'start', size: 15, weight: 800, halo: false }) + L_(x + w - 14, y + 25, `limit ${L.p95} ms`, { anchor: 'end', size: 13, fill: 'var(--red)', halo: false });
    const px = x + 16, pw = w - 32, py = y + 40, ph = h - 56, max = L.p95 * 2, H = s.hist, n = Math.max(12, H.length);
    const Y = (v) => py + ph - Math.min(1, v / max) * ph;
    g += `<line x1="${px}" y1="${f1(Y(L.p95))}" x2="${px + pw}" y2="${f1(Y(L.p95))}" stroke="var(--red)" stroke-width="2" stroke-dasharray="6 5"/><line x1="${px}" y1="${py + ph}" x2="${px + pw}" y2="${py + ph}" stroke="var(--line)" stroke-width="2"/>`;
    const bw = pw / n;
    H.forEach((p, i) => { const v = Math.min(max, p.p95), hh = py + ph - Y(v); g += `<rect x="${f1(px + i * bw + 2)}" y="${f1(Y(v))}" width="${f1(Math.max(2, bw - 4))}" height="${f1(hh)}" rx="2" fill="${p.err > L.err * 100 ? 'var(--red)' : p.p95 > L.p95 ? '#f0b43c' : p.sale ? '#8e6cc2' : '#5f9d5f'}"/>`; });
    if (!H.length) g += L_(x + w / 2, py + ph * 0.3, 'Press Run or Step', { size: 14, fill: 'var(--mute)', halo: false });
    return g;
  }
  function ghost(I, x, y, w, d, label, attrs) { const c = I.P(x + w / 2, y + d / 2, 0); return `<g ${attrs}>${I.tile(x, y, w, d, 'var(--sheet)', { stroke: 'var(--mute)', dash: '5 4', sw: 1.6, op: 0.8 })}${L_(c[0], c[1] + 5, label, { size: 13, fill: 'var(--mute)', weight: 800 })}</g>`; }
  function scene(ctx, s, W) {
    const L = Ldef(s), m = s.now, c = s.c, allow = (k) => L.allow.includes(k);
    const GX = 12.2, GY = 6.4, sc = Math.min(60, (W - 24) / (GX + GY)), ox = 12 + GY * sc, oy = 12 + 2.2 * sc;
    const I = NX.iso(ox, oy, sc), H = Math.ceil(oy + (GX + GY) * sc / 2 + 14);
    let g = I.tile(0, 0, GX, GY, ctx.color, { op: 0.16 });
    const items = [], tags = [], ph = (s.t * 0.29) % 1;
    const link = (a, b, load, col) => {
      const w = 1.5 + Math.min(6, Math.log10(Math.max(1, load)) * 1.1); g += I.link(a, b, { width: w, color: col || 'var(--thread)', op: load > 0 ? 0.85 : 0.3 });
      const k = load > 0 ? Math.max(1, Math.min(5, Math.round(Math.log10(load)))) : 0, p = I.P(...a), q = I.P(...b);
      for (let i = 0; i < k; i++) { const f = (i + ph) / k; g += `<circle cx="${f1(p[0] + (q[0] - p[0]) * f)}" cy="${f1(p[1] + (q[1] - p[1]) * f)}" r="${f1(Math.max(3.5, sc * 0.07))}" fill="${col || '#e88cb0'}" stroke="#fff" stroke-width="1.2"/>`; }
    };
    const U = [1.2, 3.3, 0.05], CD = [2.8, 1.0, 0.05], LB = [4.1, 3.1, 0.05], AP = [6.6, 3.1, 0.05], CA = [9.4, 0.9, 0.05], DB = [10.6, 3.4, 0.05], Q = [9.0, 5.5, 0.05];
    if (c.cdn) link(U, CD, m.edge, '#8e6cc2');
    link(U, c.lb ? LB : AP, m.lbIn); if (c.lb) link(LB, AP, m.lbIn);
    if (c.cache) link(AP, CA, m.reads, '#d99a1e');
    link(AP, DB, m.dbReads + m.writes, '#3a9e98'); if (c.queue) link(AP, Q, m.writes, '#5a7ec8');
    [[0.2, 2.3], [1.0, 2.0], [0.4, 3.4], [1.3, 3.9], [0.3, 4.5]].forEach(([x, y]) => items.push({ d: x + y, g: house(I, x, y, '#efe2c8') }));
    if (c.cdn) items.push({ d: 4.4, g: I.block(2.2, 0.4, 0, 1.2, 1.2, 0.55, '#8e6cc2', { label: 'CDN' }) });
    else if (allow('cdn')) items.push({ d: 4.4, g: ghost(I, 2.2, 0.4, 1.2, 1.2, '+ CDN', `data-a="add" data-p='{"part":"cdn"}' aria-label="Add a CDN"`) });
    if (c.lb) for (let i = 0; i < c.lb; i++) { const y = 2.7 + i * 0.7 - (c.lb - 1) * 0.35; items.push({ d: 3.6 + y + 0.8, g: I.block(3.6, y, 0, 1.0, 0.6, 0.5, heat(m.u.lb), { label: i === c.lb - 1 ? `LB ${pctS(m.u.lb)}` : 'LB' }) }); }
    else if (allow('lb')) items.push({ d: 7, g: ghost(I, 3.6, 2.7, 1.0, 0.8, '+ LB', `data-a="add" data-p='{"part":"lb"}' aria-label="Add a load balancer"`) });
    const shown = Math.min(20, c.app), cols = Math.min(5, shown), rows = Math.ceil(shown / cols);
    for (let i = 0; i < shown; i++) { const cx = 5.4 + (i % cols) * 0.6, cy = 1.8 + Math.floor(i / cols) * 0.66 + (4 - rows) * 0.33, idle = !c.lb && i > 0; items.push({ d: cx + cy, g: I.block(cx, cy, 0, 0.46, 0.5, 0.85, idle ? '#a9a39a' : heat(m.u.app), { op: idle ? 0.55 : 1 }) }); }
    if (c.cache) for (let i = 0; i < c.cache; i++) items.push({ d: 8.8 + 1.1 + i * 0.6, g: I.block(8.8 + i * 0.6, 0.5, 0, 0.5, 0.9, 0.4, '#f0b43c') });
    else if (allow('cache')) items.push({ d: 10, g: ghost(I, 8.8, 0.5, 1.2, 0.9, '+ cache', `data-a="add" data-p='{"part":"cache"}' aria-label="Add a cache node"`) });
    for (let k = 0; k < c.shard; k++) {
      const sx = 10.0 + (k % 3) * 0.85, sy = 2.6 + Math.floor(k / 3) * 1.9;
      for (let r = 0; r < c.rep; r++) items.push({ d: sx + 0.4 + sy + 1.05 + r * 0.32, g: cylinder(I, sx + 0.4, sy + 1.05 + r * 0.34, 0.2, 0.48, NX.shade(heat(m.u.read), 0.15)) });
      items.push({ d: sx + 0.4 + sy + 0.4, g: cylinder(I, sx + 0.4, sy + 0.4, 0.33, 0.85, heat(Math.max(m.u.write, m.u.read)), { label: c.shard > 1 ? '' : 'DB' }) });
    }
    if (c.queue) { items.push({ d: 8.4 + 5.5, g: I.block(8.4, 5.2, 0, 1.1, 0.55, 0.32, '#5a7ec8', { label: 'queue' }) }); [0, 1].forEach((k) => items.push({ d: 9.9 + 5.2 + k * 0.5, g: I.block(9.9, 5.0 + k * 0.55, 0, 0.42, 0.42, 0.55, '#e88cb0') })); }
    else if (allow('queue')) items.push({ d: 14, g: ghost(I, 8.4, 5.2, 1.2, 0.7, '+ queue', `data-a="add" data-p='{"part":"queue"}' aria-label="Add a queue and workers"`) });
    items.sort((a, b) => a.d - b.d).forEach((it) => { g += it.g; });
    const tag = (pt, t, o = {}) => tags.push(L_(pt[0], pt[1], t, { size: 14, weight: 800, ...o }));
    tag(I.P(0.7, 2.3, 1.1), `${short(m.users)} users`);
    tag(I.P(6.6, 1.6 + rows * 0.66 + (4 - rows) * 0.33 + 0.4, 0), `${c.app} app server${c.app > 1 ? 's' : ''} · ${pctS(m.u.app)}${!c.lb && c.app > 1 ? ' (1 busy)' : ''}`, { fill: m.u.app > 0.85 ? 'var(--red)' : 'var(--ink)' });
    if (c.cache) tag(I.P(9.3, 0.5, 0.9), `cache · ${Math.round(m.h * 100)}% hits`, { size: 13 });
    if (c.cdn) tag(I.P(2.8, 0.4, 0.95), `${short(m.edge)}/s at the edge`, { size: 13 });
    const dy = 2.6 + Math.ceil(c.shard / 3) * 1.9 + (c.rep ? 0.6 : 0);
    tag(I.P(10.9, dy, 0), `${c.shard} shard${c.shard > 1 ? 's' : ''}${c.rep ? ` + ${c.rep} replica${c.rep > 1 ? 's' : ''} each` : ''}`, { size: 13 });
    tag(((q) => [q[0], q[1] + 18])(I.P(10.9, dy, 0)), `reads ${pctS(m.u.read)} · writes ${pctS(m.u.write)}`, { size: 13, fill: Math.max(m.u.read, m.u.write) > 0.85 ? 'var(--red)' : 'var(--mute)' });
    return { g: g + tags.join(''), h: H, I, GX, GY, sc };
  }
  function narrowScene(ctx, s, W) {
    const m = s.now, c = s.c, rows = [['Users', `${short(m.users)} · ${short(m.rps)} req/s`, null], ['CDN', c.cdn ? `serves ${short(m.edge)}/s` : 'none', null], ['Balancer', c.lb ? `×${c.lb}` : c.app > 1 ? 'none: 1 server busy' : 'none', c.lb ? m.u.lb : null], ['App servers', `×${c.app}`, m.u.app], ['Cache', c.cache ? `${Math.round(m.h * 100)}% hits` : 'none', c.cache ? m.u.cache : null], ['DB reads', `${c.shard} shard${c.shard > 1 ? 's' : ''}, ${c.rep} replica${c.rep === 1 ? '' : 's'}`, m.u.read], ['DB writes', `${short(m.writes)}/s`, m.u.write], ['Queue', c.queue ? 'on' : 'off', null]];
    let g = '', y = 10;
    rows.forEach(([a, b, u]) => { g += NX.sheet(8, y, W - 16, 44, { shadow: false, fill: 'var(--sheet)' }) + L_(18, y + 20, a, { anchor: 'start', size: 14, weight: 800, halo: false }) + L_(18, y + 37, b, { anchor: 'start', size: 13, fill: 'var(--mute)', halo: false });
      if (u != null) { const bw = Math.min(110, W * 0.3), bx = W - 18 - bw; g += `<rect x="${bx}" y="${y + 14}" width="${bw}" height="10" rx="5" fill="var(--tint)"/><rect x="${bx}" y="${y + 14}" width="${f1(Math.min(1, u) * bw)}" height="10" rx="5" fill="${heat(u)}"/>` + L_(W - 18, y + 39, pctS(u) + ' busy', { anchor: 'end', size: 13, weight: 800, fill: heat(u), halo: false }); }
      y += 50; });
    return { g, h: y };
  }
  NX.registerSim({
    id: ID, title: 'Scale Quest', engine,
    howto: {
      tap: 'Add parts in the panel (servers, a load balancer, a cache, replicas …), then press Run or Step. Each step the traffic grows; red parts are overloaded.',
      win: 'Reach the target users while p95 latency, errors and the monthly bill stay inside the limits in the goal.',
      terms: [['p95', 'the response time 95 in 100 requests beat'], ['load balancer', 'spreads requests over several servers'], ['replica', 'a read-only copy of the database'], ['CDN', 'servers near users that hand out images and scripts']],
    },
    sandbox: 'Traffic grows each step from a thousand users towards fifteen million. Add parts where the heat is, and watch p95, errors and the bill.',
    view: {
      tickMs: 900,
      render(ctx, s) {
        const W = ctx.w, L = Ldef(s), m = s.now;
        let svg, h;
        if (ctx.narrow) { const a = narrowScene(ctx, s, W), cw = W - 16; svg = a.g + curve(8, a.h + 6, cw, 220, s, L) + timeline(8, a.h + 240, cw, 150, s, L); h = a.h + 400; }
        else if (W >= 900) { const a = scene(ctx, s, W), pw = Math.min(330, Math.round(W * 0.3)); svg = a.g + curve(W - pw - 12, 56, pw, 230, s, L) + timeline(12, a.h - 176, pw, 164, s, L); h = a.h; }
        else { const a = scene(ctx, s, W), pw = Math.round((W - 36) / 2); svg = a.g + curve(12, a.h + 4, pw, 230, s, L) + timeline(24 + pw, a.h + 4, pw, 230, s, L); h = a.h + 248; }
        const btn = (k, label) => { const ok = L.allow.includes(k), v = s.c[k], min = k === 'app' || k === 'shard' ? 1 : 0; if (ok && PART[k].max === 1) return `<button type="button" data-a="${v ? 'remove' : 'add'}" data-p='{"part":"${k}"}' aria-pressed="${!!v}" ${ctx.ended ? 'disabled' : ''}>${PART[k].name}: ${v ? 'on' : 'off'}</button>`;
          return ok ? `<button type="button" data-a="remove" data-p='{"part":"${k}"}' ${v <= min || ctx.ended ? 'disabled' : ''} aria-label="Remove a ${PART[k].name.toLowerCase()}">−</button><button type="button" data-a="add" data-p='{"part":"${k}"}' ${v >= PART[k].max || ctx.ended ? 'disabled' : ''}>${PART[k].max === 1 ? (v ? PART[k].name + ' on' : 'Add ' + PART[k].name.toLowerCase()) : `${PART[k].name}s: ${k === 'rep' ? v + ' per shard' : v}`} +</button>` : ''; };
        let controls = '<h4>Web tier</h4>' + btn('app') + (L.allow.includes('app') ? `<button type="button" data-a="add" data-p='{"part":"app","n":5}' ${s.c.app + 5 > PART.app.max || ctx.ended ? 'disabled' : ''}>+5 servers</button>` : '') + btn('lb');
        if (['cache', 'rep', 'shard'].some((k) => L.allow.includes(k))) controls += '<h4>Data tier</h4>' + btn('cache') + btn('rep') + btn('shard');
        if (['cdn', 'queue'].some((k) => L.allow.includes(k))) controls += '<h4>Edge and async</h4>' + btn('cdn') + btn('queue');
        const bill = cost(s.c);
        const say = s.why ? 'Down: ' + s.why : s.msg || (s.mode === 'challenge' ? `${L.goal} Add parts, then press Run. Each step the crowd grows.` : 'Press Run: the crowd grows each step. Add parts where the heat is.');
        return { svg, h, controls, say, stats: [{ label: `p95 (limit ${L.p95} ms)`, value: `${m.p95} ms` }, { label: `errors (limit ${r1(L.err * 100)}%)`, value: `${r1(m.err * 100)}%` }, { label: L.budget ? `bill (budget $${L.budget.toLocaleString('en-US')})` : 'bill per month', value: '$' + bill.toLocaleString('en-US') }, { label: s.mode === 'challenge' ? `step (of ${L.grow + L.hold})` : 'users now', value: s.mode === 'challenge' ? s.t : short(m.users) }] };
      },
    },
  });
})(typeof window !== 'undefined' ? window : globalThis);

/* Pipeline Architect (island swe): part one is a CI/CD conveyor where commits ride through gates that each catch
   their own kind of bug with a known rate; part two is a service (load balancer, replicas, cache, database,
   payments) hit by traffic waves. Levels 1-3 teach gate order, test-first and canary rollback; levels 4-6 teach
   load-balancing policy, finding the bottleneck under a spike, and circuit breakers with idempotent retries. */
(function (root) {
  'use strict';
  const ID = 'pipeline-architect';
  const clone = (s) => JSON.parse(JSON.stringify(s));
  const r1 = (v) => Math.round(v * 10) / 10, r2 = (v) => Math.round(v * 100) / 100;
  const rnd = (n) => { n.rng = (n.rng * 16807) % 2147483647; return n.rng / 2147483647; };

  /* ---------- part one: the pipeline ---------- */
  const ST = {
    build: { name: 'Build', short: 'Build', the: 'the build', dur: 2, col: '#a8794c', c: {} },
    unit: { name: 'Unit tests', short: 'Unit tests', the: 'the unit tests', dur: 1, col: '#5a7ec8', c: { logic: 0.9, integ: 0.2 } },
    integ: { name: 'Integration tests', short: 'Integration', the: 'the integration tests', dur: 3, col: '#3a9e98', c: { logic: 0.5, integ: 0.9 } },
    scan: { name: 'Security scan', short: 'Scan', the: 'the security scan', dur: 2, col: '#8e6cc2', c: { vuln: 0.95 } },
    canary: { name: 'Canary (5% of users)', short: 'Canary 5%', the: 'the canary', dur: 4, col: '#f0b43c', c: {} },
    prod: { name: 'Deploy to production', short: 'Deploy', the: 'the deploy', dur: 1, col: '#e07a5f', c: {} },
  };
  const TESTS = ['unit', 'integ', 'scan'];
  const BUG = { logic: 'logic bug', integ: 'integration bug', vuln: 'vulnerable library', cfg: 'bad config flag' };
  const BEST = { logic: 'unit', integ: 'integ', vuln: 'scan' };
  const C = (id, note, o = {}) => ({ id, note, bug: o.bug || null, hard: o.hard ?? 0.5, reg: !!o.reg, fix: !!o.fix });
  const NOTES = ['Search box', 'Dark mode', 'Cart badge', 'Orders API', 'Image resize', 'Login copy', 'Wishlist', 'Price format', 'Footer links', 'Retry banner'];

  /* ---------- part two: the service ---------- */
  const SV = { cap: 50, ms: 40, dbMs: 12, cacheMs: 2, payMs: 80, timeout: 2000, H: 0.65, boot: 2, rep: 10, cache: 8 };
  const WAVE = [20, 50, 90, 100, 100, 100, 100, 100, 60, 30];
  const flat = (v, n) => Array.from({ length: n }, () => v);

  const LEVELS = [
    { title: 'Gates in order', part: 'pipe', goal: 'Ship all six commits and let no bug reach users: put each check where it can stop its kind of bug.',
      stages: ['build', 'prod', 'unit'], allowed: ['build', 'unit', 'integ', 'scan', 'prod'], every: 3,
      commits: [C(1, 'Search box'), C(2, 'Discount rule', { bug: 'logic', hard: 0.6 }), C(3, 'New footer'), C(4, 'New image lib', { bug: 'vuln', hard: 0.3 }), C(5, 'Orders API v2', { bug: 'integ', hard: 0.5 }), C(6, 'Copy fixes')] },
    { title: 'Test first', part: 'pipe', known: 'coupon', goal: 'Commit 2 fixes an old coupon bug. Pin that bug down with its own test so it can never quietly come back.',
      stages: ['build', 'unit', 'integ', 'scan', 'prod'], allowed: ['build', 'unit', 'integ', 'scan', 'prod'], every: 3,
      commits: [C(1, 'Wishlist page'), C(2, 'Fix coupon bug', { fix: true }), C(3, 'Faster images'), C(4, 'Cart API rename', { bug: 'integ', hard: 0.4 }), C(5, 'Refactor cart', { bug: 'logic', hard: 0.97, reg: true }), C(6, 'Copy fixes')] },
    { title: 'Canary watch', part: 'pipe', fixed: true, xray: false, goal: 'One release hides a bug no test can see. Watch the canary error rate and roll back the bad one before it reaches everyone.',
      stages: ['build', 'unit', 'canary', 'prod'], allowed: [], every: 5,
      commits: [C(1, 'Dark mode'), C(2, 'Search ranking'), C(3, 'Cache settings', { bug: 'cfg', hard: 0.5 }), C(4, 'Footer links'), C(5, 'Copy fixes')] },
    { title: 'Round robin is blind', part: 'svc', spike: true, goal: 'Keep p95 latency under 250 ms with under 1% errors as traffic rises. Replica 1 is an old, half-speed machine.',
      reps: [0.5, 1, 1], D: 300, traffic: [45, 45, 45, 45, 55, 65, 75, 85, ...flat(90, 16)], budget: 35, target: 250, maxErr: 0.01, levers: ['reps', 'lb', 'cache'] },
    { title: 'Survive the spike', part: 'svc', spike: true, goal: 'A 3× wave is coming. Keep p95 under 300 ms and errors under 1% while spending at most $50 an hour.',
      reps: [1, 1], D: 120, traffic: [60, 60, 60, 60, 60, 90, 130, 170, ...flat(180, 7), 150, 110, 80, 60, 60, 60, 60, 60, 60], budget: 50, target: 300, maxErr: 0.01, levers: ['reps', 'lb', 'cache'] },
    { title: 'Slow downstream', part: 'svc', goal: 'Payments will slow to a crawl. Keep browsing alive (under 20% of browse requests failing) and never charge a card twice.',
      reps: [1, 1, 1], D: 150, cache: true, mix: 0.3, slow: [6, 18], traffic: flat(100, 24), budget: 50, browseErr: 0.2, retries: true,
      levers: ['reps', 'lb', 'cache', 'breaker', 'retries', 'idem'] },
  ];
  const SAND_PIPE = { stages: ['build', 'unit', 'prod'], allowed: ['build', 'unit', 'integ', 'scan', 'canary', 'prod'], every: 3 };
  const SAND_SVC = { reps: [0.5, 1, 1], D: 150, mix: 0.3, budget: 50, target: 300, retries: true, levers: ['reps', 'lb', 'cache', 'breaker', 'retries', 'idem', 'traffic', 'spike', 'slowpay'] };

  function mkPipe(L, sandbox) {
    const commits = sandbox ? [] : clone(L.commits);
    return { t: 0, stages: L.stages.slice(), allowed: L.allowed.slice(), fixed: !!L.fixed, xray: L.xray !== false, every: L.every, due: 1,
      queue: commits, gen: sandbox ? 1 : 0, sel: 0, flight: [], log: [], spawned: 0, done: 0, shipped: 0, caught: 0, escaped: 0, late: 0, rolled: 0, falseRoll: 0, green: 0,
      by: {}, clean: commits.filter((c) => !c.bug).length, known: L.known || null, pinned: false, pinFirst: false, pen: 0, why: '', stuck: '' };
  }
  function mkSvc(L, sandbox) {
    const v = { t: 0, T: sandbox ? 0 : L.traffic.length, traffic: sandbox ? null : L.traffic.slice(), base: 90, wave: -1, waveBad: false, survived: 0, slowOn: false,
      reps: L.reps.map((sp) => ({ sp, q: 0, boot: 0 })), lb: 'rr', cache: !!L.cache, hit: L.cache ? SV.H : 0, D: L.D, dbq: 0,
      mix: L.mix || 0, slow: L.slow || null, breaker: false, br: 'closed', brT: 0, trips: 0, retries: !!L.retries, idem: false, tq: [{ f: 0, r: 0 }, { f: 0, r: 0 }],
      budget: L.budget, target: L.target || 0, maxErr: L.maxErr ?? 1, browseErr: L.browseErr ?? null, levers: L.levers.slice(), spike: !!L.spike,
      tot: { n: 0, err: 0, bn: 0, be: 0, cn: 0, ce: 0, dup: 0, dedup: 0, hist: flat(0, 81) }, maxCost: 0, bnCount: {}, ha: [], hp: [], he: [], now: null };
    return v;
  }

  /* ----- pipeline mechanics ----- */
  const idx = (p, k) => p.stages.indexOf(k);
  const isGreen = (p) => { const t = p.stages.filter((k) => TESTS.includes(k)); return t.length > 0 && t.every((k) => idx(p, k) > idx(p, 'build') && idx(p, k) < idx(p, 'prod')); };
  const logP = (p, q, out, by) => { p.log.unshift({ id: q.id, note: q.note, bug: q.bug, out, by: by || '' }); p.log = p.log.slice(0, 8); p.done++; };
  function whyEscape(p, q) {
    const what = `the ${BUG[q.bug]} in #${q.id} reached users`;
    if (q.reg) return `${what}: the usual unit tests miss it. A bug that escaped once needs its own test`;
    if (q.bug === 'cfg') return `${what}: no test sees it, but the canary errors jumped. Roll back when they do`;
    const k = BEST[q.bug], i = idx(p, k), S = ST[k];
    if (i < 0) return `${what}: nothing checks for it. Add ${S.name.toLowerCase()} before the deploy`;
    if (i > idx(p, 'prod')) return `${what}: ${S.the} ran after the deploy. Move that gate earlier`;
    if (i < idx(p, 'build')) return `${what}: ${S.the} ran before the build, with nothing to test`;
    return `${what}: it slipped past ${S.the}, which stop about ${Math.round(S.c[q.bug] * 100)}% of these`;
  }
  function canaryErr(n, q) {
    const base = 0.5 + rnd(n) * 0.9;
    if (!q.bug || q.bug === 'vuln') return r1(base);
    return r1([3, 7.5, 11, 12.5][Math.min(3, q.err.length)] + rnd(n) * 1.2);
  }
  /** A parcel finished stage k: returns 'gone' if it leaves the belt here. */
  function finish(n, q, k, say) {
    const p = n.pipe;
    if (k === 'build') { q.built = true; return 'next'; }
    if (!q.built) { if (!q.skip) q.skip = k; return 'next'; }
    if (TESTS.includes(k) && q.bug) {
      const pc = k === 'unit' && q.reg && p.pinned ? 1 : ST[k].c[q.bug] || 0;
      if (q.hard < pc) {
        if (q.live) { p.late++; logP(p, q, 'late', k); say.push(`${ST[k].name} flagged #${q.id} only after it was live: too late for users.`); }
        else { p.caught++; p.by[k] = (p.by[k] || 0) + 1; p.pen += p.t - q.t0; logP(p, q, 'caught', k); say.push(`${ST[k].name} caught the ${p.xray ? BUG[q.bug] : 'bug'} in #${q.id} after ${p.t - q.t0} min. It never reached users.`); }
        return 'gone';
      }
    }
    if (k === 'prod') {
      q.live = true;
      if (q.bug) { p.escaped++; if (!p.why) p.why = whyEscape(p, q); say.push(`#${q.id} went live with a ${BUG[q.bug]}.`); }
      else { p.shipped++; q.green = isGreen(p); if (q.green) p.green++; say.push(`#${q.id} is live${q.green ? ', green through every gate' : ''}.`); }
    }
    return 'next';
  }
  function pipeTick(n) {
    const p = n.pipe, say = [];
    p.t++;
    const keep = [];
    for (const q of p.flight) {
      const k = p.stages[q.at];
      q.prog++;
      if (k === 'canary' && q.built) q.err.push(canaryErr(n, q));
      if (q.prog < ST[k].dur) { keep.push(q); continue; }
      if (finish(n, q, k, say) === 'gone') continue;
      q.at++; q.prog = 0;
      if (q.at < p.stages.length) { keep.push(q); continue; }
      if (q.live) logP(p, q, q.bug ? 'escaped' : 'shipped');
      else { logP(p, q, 'stuck'); if (!p.stuck) p.stuck = q.skip === 'prod' ? `“${q.note}” was never deployed: the deploy ran before the build, so there was nothing to ship` : `“${q.note}” left the belt without being deployed`; say.push(`#${q.id} reached the end of the belt but was never deployed.`); }
    }
    p.flight = keep;
    if (p.t >= p.due && (p.queue.length || p.gen)) {
      let c = p.queue.shift();
      if (!c) { const r = rnd(n), bug = r < 0.55 ? null : r < 0.7 ? 'logic' : r < 0.82 ? 'integ' : r < 0.9 ? 'vuln' : 'cfg'; c = C(p.gen, NOTES[(p.gen - 1) % NOTES.length], { bug, hard: r2(rnd(n)) }); p.gen++; }
      p.flight.push({ ...c, at: 0, prog: 0, t0: p.t, built: false, live: false, skip: '', err: [] });
      p.spawned++; p.due = p.t + p.every;
      if (!say.length) say.push(`Commit #${c.id} “${c.note}” joins the belt.`);
    }
    n.msg = say.join(' ') || `Minute ${p.t}: commits move through the gates.`;
  }
  function pipeApply(s, a) {
    const p = s.pipe;
    if (a.type === 'tick') { const n = clone(s); pipeTick(n); return n; }
    if (a.type === 'pin') {
      if (!p.known || p.pinned) return s;
      const n = clone(s), m = n.pipe; m.pinned = true; m.pinFirst = m.queue.some((c) => c.fix);
      n.msg = m.pinFirst ? 'You wrote the coupon test before the fix: it fails on today’s code (red), so you know it really detects the bug. The fix will turn it green.' : 'Test added after the fix. It guards from now on, but you never saw it fail, so you can’t be sure it detects the bug.';
      return n;
    }
    if (a.type === 'rollback') {
      const q = p.flight.find((x) => x.id === a.id && p.stages[x.at] === 'canary' && x.built);
      if (!q) return s;
      const n = clone(s), m = n.pipe, Q = m.flight.find((x) => x.id === a.id);
      m.flight = m.flight.filter((x) => x !== Q);
      if (Q.bug) { m.rolled++; m.pen += 4 * Q.err.length; logP(m, Q, 'rolled'); n.msg = `Rolled back #${Q.id}: its canary errors were ${Q.err[Q.err.length - 1] || 0}% against a normal 1%. Only 5% of users saw it, for ${Q.err.length} min.`; }
      else { m.falseRoll++; logP(m, Q, 'rolled'); n.msg = `Rolled back #${Q.id}, but it was healthy: its errors (${Q.err[Q.err.length - 1] || 0}%) matched the normal 1% baseline.`; }
      return n;
    }
    if (p.fixed) return s;
    const n = clone(s), m = n.pipe, L = m.stages.length;
    if (a.type === 'select') { if (!(a.i >= 0 && a.i < L) || a.i === p.sel) return s; m.sel = a.i; n.msg = `${ST[m.stages[a.i]].name} selected.`; return n; }
    if (a.type === 'move') {
      const i = m.sel, j = i + a.d;
      if (!(a.d === 1 || a.d === -1) || j < 0 || j >= L) return s;
      [m.stages[i], m.stages[j]] = [m.stages[j], m.stages[i]];
      m.flight.forEach((q) => { if (q.at === i) q.at = j; else if (q.at === j) q.at = i; });
      m.sel = j; n.msg = `${ST[m.stages[j]].name} moved ${a.d < 0 ? 'earlier' : 'later'}.`; return n;
    }
    if (a.type === 'remove') {
      const k = m.stages[m.sel];
      if (k === 'build' || k === 'prod' || m.flight.some((q) => q.at === m.sel)) return s;
      m.stages.splice(m.sel, 1); m.flight.forEach((q) => { if (q.at > m.sel) q.at--; });
      m.sel = Math.min(m.sel, m.stages.length - 1); n.msg = `${ST[k].name} removed: faster pipeline, fewer checks.`; return n;
    }
    if (a.type === 'add') {
      if (!m.allowed.includes(a.kind) || m.stages.includes(a.kind)) return s;
      m.stages.push(a.kind); m.sel = m.stages.length - 1;
      n.msg = `${ST[a.kind].name} added at the end of the belt (+${ST[a.kind].dur} min). Move it to where it can do its job.`; return n;
    }
    return s;
  }
  function pipeActs(s) {
    const p = s.pipe, A = [{ type: 'tick' }];
    if (!p.fixed) {
      p.stages.forEach((k, i) => { if (i !== p.sel) A.push({ type: 'select', i }); });
      if (p.sel > 0) A.push({ type: 'move', d: -1 });
      if (p.sel < p.stages.length - 1) A.push({ type: 'move', d: 1 });
      const k = p.stages[p.sel];
      if (k !== 'build' && k !== 'prod' && !p.flight.some((q) => q.at === p.sel)) A.push({ type: 'remove' });
      p.allowed.forEach((k2) => { if (!p.stages.includes(k2)) A.push({ type: 'add', kind: k2 }); });
    }
    p.flight.forEach((q) => { if (p.stages[q.at] === 'canary' && q.built) A.push({ type: 'rollback', id: q.id }); });
    if (p.known && !p.pinned) A.push({ type: 'pin' });
    return A;
  }

  /* ----- service mechanics ----- */
  const cost = (v) => v.reps.length * SV.rep + (v.cache ? SV.cache : 0);
  const demand = (v, i) => v.traffic ? v.traffic[Math.min(i, v.traffic.length - 1)] : v.base + (v.wave >= 0 && i - v.wave < WAVE.length ? WAVE[i - v.wave] : 0);
  const paySlow = (v, i) => v.mix > 0 && (v.slowOn || (!!v.slow && i >= v.slow[0] && i < v.slow[1]));
  const histP95 = (h) => { const tot = h.reduce((x, y) => x + y, 0); if (!tot) return 0; let c = 0; for (let i = 0; i < h.length; i++) { c += h[i]; if (c >= tot * 0.95) return (i + 1) * 25; } return 2025; };
  /** Load-balancer split. Round robin: equal shares. Least connections: water-fill so every replica drains its queue at the same time. */
  function spread(v, A, cap) {
    const live = cap.map((c) => c > 0), nl = live.filter(Boolean).length;
    if (!nl) return cap.map(() => 0);
    if (v.lb === 'rr') return cap.map((c) => (c > 0 ? A / nl : 0));
    let lo = 0, hi = 50;
    const fill = (L) => cap.reduce((acc, c, k) => acc + (c > 0 ? Math.max(0, L * c - v.reps[k].q) : 0), 0);
    for (let it = 0; it < 50; it++) { const mid = (lo + hi) / 2; if (fill(mid) < A) lo = mid; else hi = mid; }
    return cap.map((c, k) => (c > 0 ? Math.max(0, hi * c - v.reps[k].q) : 0));
  }
  /** Utilisation each part would reach at the busiest moment still to come (capacity planning, not the live view). */
  function plan(v) {
    const left = v.traffic ? v.traffic.slice(Math.min(v.t, v.traffic.length - 1)) : [v.base + (v.wave >= 0 && v.t - v.wave < WAVE.length ? 100 : 0)];
    const P = Math.max(...left), caps = v.reps.map((r) => SV.cap * r.sp), sum = caps.reduce((x, y) => x + y, 0), u = {};
    v.reps.forEach((r, k) => { u['r' + k] = v.lb === 'rr' ? P / v.reps.length / caps[k] : P / sum; });
    u.db = (P * (1 - (v.cache ? SV.H : 0))) / v.D;
    const slowAhead = v.mix > 0 && (v.slowOn || (!!v.slow && v.t < v.slow[1]));
    u.pay = slowAhead && !v.breaker ? 9 : 0;
    let worst = 'db'; Object.keys(u).forEach((k) => { if (u[k] > u[worst]) worst = k; });
    return { u, worst };
  }
  function svcTick(n) {
    const v = n.svc, i = v.t, arr = demand(v, i), slow = paySlow(v, i);
    if (!v.breaker) v.br = 'closed';
    else if (v.br === 'open' && --v.brT <= 0) v.br = 'half';
    const probe = !v.breaker || v.br === 'closed' ? 1 : v.br === 'half' ? 0.1 : 0;
    const due = v.tq.shift(), retryIn = v.retries ? due.f : 0, A = arr + retryIn;
    const chkFrac = A > 0 ? (arr * v.mix + retryIn) / A : 0;
    const hold = SV.ms + chkFrac * (probe * (slow ? SV.timeout : SV.payMs) + (1 - probe) * 2);
    const factor = (SV.ms + v.mix * SV.payMs) / hold;
    const cap = v.reps.map((r) => (r.boot > 0 ? 0 : SV.cap * r.sp * factor));
    const a = spread(v, A, cap), lat = [], srv = [], u = {};
    let S = 0, drop = cap.some((c) => c > 0) ? 0 : A; const dr = [];
    v.reps.forEach((r, k) => {
      if (!cap[k]) { lat.push(0); srv.push(0); dr.push(0); u['r' + k] = 0; return; }
      const q0 = r.q, b = q0 + a[k], s = Math.min(b, cap[k]), mx = (cap[k] * SV.timeout) / 1000;
      let q = b - s; const d = Math.max(0, q - mx); q -= d;
      const rho = Math.min(0.97, a[k] / cap[k]), svc = SV.ms / r.sp;
      lat.push(svc + (1000 * q0) / cap[k] + (svc * rho) / (2 * (1 - rho)));
      srv.push(s); dr.push(r1(d)); r.q = r2(q); S += s; drop += d; u['r' + k] = r2((a[k] + q0) / cap[k]);
    });
    v.hit = v.cache ? r2(v.hit + (SV.H - v.hit) * 0.35) : 0;
    const miss = S * (1 - v.hit), bd = v.dbq + miss, sd = Math.min(bd, v.D);
    let qd = bd - sd; const dd = Math.max(0, qd - v.D); qd -= dd;
    const rd = Math.min(0.97, miss / v.D), latDb = SV.dbMs + (1000 * v.dbq) / v.D + (SV.dbMs * rd) / (2 * (1 - rd));
    v.dbq = r2(qd); u.db = r2((miss + (bd - miss)) / v.D);
    const chk = S * chkFrac, calls = chk * probe, fs = arr * v.mix + retryIn > 0 ? (arr * v.mix) / (arr * v.mix + retryIn) : 1;
    v.tq.push(slow ? { f: r2(calls * fs), r: r2(calls * (1 - fs)) } : { f: 0, r: 0 });
    const dupNow = A > 0 ? ((retryIn * S) / A) * probe : 0;
    if (dupNow > 0) { if (v.idem) v.tot.dedup = r2(v.tot.dedup + dupNow); else v.tot.dup = r2(v.tot.dup + dupNow); }
    u.pay = slow && probe > 0 && chkFrac > 0 ? r2(1 / factor) : 0;
    // successes by path, then p95 over successful requests
    const okDb = miss > 0 ? 1 - dd / miss : 1, groups = [];
    srv.forEach((s, k) => {
      if (!s) return;
      [[v.hit, SV.cacheMs], [(1 - v.hit) * okDb, latDb]].forEach(([w, ms]) => {
        if (w <= 0) return;
        groups.push({ w: s * (1 - chkFrac) * w, ms: lat[k] + ms, b: 1 });
        if (!slow && probe > 0) groups.push({ w: s * chkFrac * probe * w, ms: lat[k] + ms + SV.payMs, b: 0 });
      });
    });
    const succ = groups.reduce((x, g) => x + g.w, 0), bOk = groups.reduce((x, g) => x + (g.b ? g.w : 0), 0);
    groups.sort((x, y) => x.ms - y.ms);
    let c = 0, p95 = 0;
    for (const g of groups) { c += g.w; p95 = g.ms; if (c >= succ * 0.95) break; }
    groups.forEach((g) => { const b = Math.min(80, Math.floor(g.ms / 25)); v.tot.hist[b] = r2(v.tot.hist[b] + g.w); });
    const err = Math.max(0, A - succ), bn = A * (1 - chkFrac), be = Math.max(0, bn - bOk);
    const T = v.tot; T.n = r2(T.n + A); T.err = r2(T.err + err); T.bn = r2(T.bn + bn); T.be = r2(T.be + be); T.cn = r2(T.cn + A - bn); T.ce = r2(T.ce + Math.max(0, err - be));
    // breaker sees timeouts only when they fire (2 s after the call)
    if (v.breaker) {
      const fails = due.f + due.r, ok = slow ? 0 : calls;
      if (v.br !== 'open' && fails + ok >= 3 && fails / (fails + ok) >= 0.5) { v.br = 'open'; v.brT = 4; v.trips++; }
      else if (v.br === 'half' && ok > 0 && fails === 0) v.br = 'closed';
    }
    let bnk = ''; Object.keys(u).forEach((k) => { if (u[k] >= 0.85 && (!bnk || u[k] > u[bnk])) bnk = k; });
    if (bnk) { const key = bnk[0] === 'r' && v.reps[+bnk.slice(1)].sp < 1 && v.lb === 'rr' ? 'oldrr' : bnk[0] === 'r' ? 'reps' : bnk; v.bnCount[key] = (v.bnCount[key] || 0) + 1; }
    if (v.wave >= 0) {
      if (p95 > 300 || err > A * 0.01) v.waveBad = true;
      if (i - v.wave >= WAVE.length - 1) { if (!v.waveBad) v.survived++; v.wave = -1; v.waveBad = false; }
    }
    v.reps.forEach((r) => { if (r.boot > 0) r.boot--; });
    v.maxCost = Math.max(v.maxCost, cost(v));
    v.t++;
    const push = (arrK, x) => { v[arrK].push(x); if (v[arrK].length > 30) v[arrK].shift(); };
    push('ha', r1(arr)); push('hp', Math.round(p95)); push('he', r1((100 * err) / Math.max(1, A)));
    v.now = { arr: r1(A), retry: r1(retryIn), a: a.map(r1), cap: cap.map(r1), u, p95: Math.round(p95), err: r2(err / Math.max(1, A)), slow, probe, drop: r1(drop + dd), bn: bnk, dup: r1(dupNow), dr, dd: r1(dd), miss: r1(miss), hits: r1(S - miss), lat: lat.map(Math.round) };
    const brNote = v.breaker && v.br === 'open' ? ' The breaker is open: checkout calls fail fast and workers stay free.' : '';
    n.msg = `Second ${v.t}: ${Math.round(A)} requests${retryIn >= 1 ? ` (${Math.round(retryIn)} retries)` : ''}, p95 ${Math.round(p95)} ms, ${r1((100 * err) / Math.max(1, A))}% errors.`
      + (dupNow >= 0.5 ? (v.idem ? ` The idempotency key spotted ${Math.round(dupNow)} retried charges and skipped them.` : ` ${Math.round(dupNow)} retried payments went through a second time: customers charged twice.`) : '')
      + (bnk ? ` Bottleneck: ${bnName(v, bnk)}.` : '') + brNote;
  }
  const bnName = (v, k) => (k === 'db' ? 'the database' : k === 'pay' ? 'the slow payments service' : `replica ${+k.slice(1) + 1}${v.reps[+k.slice(1)] && v.reps[+k.slice(1)].sp < 1 ? ' (the old machine)' : ''}`);
  function svcApply(s, a) {
    const v = s.svc, has = (k) => v.levers.includes(k);
    if (a.type === 'tick') { if (v.T && v.t >= v.T) return s; const n = clone(s); svcTick(n); return n; }
    const n = clone(s), m = n.svc;
    if (a.type === 'rep' && has('reps')) {
      if (a.d === 1 && m.reps.length < 6) { m.reps.push({ sp: 1, q: 0, boot: SV.boot }); n.msg = `Replica ${m.reps.length} is booting (${SV.boot} s). Cost now $${cost(m)}/h.`; return n; }
      if (a.d === -1 && m.reps.length > 1) { const r = m.reps.pop(); m.reps[0].q = r2(m.reps[0].q + r.q); n.msg = `Replica removed; its queue moved to replica 1. Cost now $${cost(m)}/h.`; return n; }
      return s;
    }
    if (a.type === 'lb' && has('lb')) {
      const val = a.value === 'lc' || a.value === 'rr' ? a.value : v.lb === 'rr' ? 'lc' : 'rr';
      if (val === v.lb) return s;
      m.lb = val; n.msg = val === 'lc' ? 'Least connections: each request goes to the replica with the fewest open requests, so slow machines get less.' : 'Round robin: replicas take turns, whatever their speed or queue.';
      return n;
    }
    if (a.type === 'cache' && has('cache')) { m.cache = !m.cache; m.hit = 0; n.msg = m.cache ? `Cache on (+$${SV.cache}/h). It starts cold and warms toward a ${SV.H * 100}% hit ratio; hits skip the database.` : 'Cache off: every read goes to the database.'; return n; }
    if (a.type === 'breaker' && has('breaker')) { m.breaker = !m.breaker; m.br = 'closed'; m.brT = 0; n.msg = m.breaker ? 'Circuit breaker armed: when most payment calls time out, it opens and fails them fast for 4 s, then lets a few through to test.' : 'Circuit breaker removed: every checkout waits for payments, however slow.'; return n; }
    if (a.type === 'retries' && has('retries')) { m.retries = !m.retries; n.msg = m.retries ? 'The app will retry a timed-out checkout once.' : 'No retries: a timed-out checkout simply fails.'; return n; }
    if (a.type === 'idem' && has('idem')) { m.idem = !m.idem; n.msg = m.idem ? 'Each checkout now carries an idempotency key: payments remembers keys it has seen and will not charge the same one twice.' : 'Idempotency keys off.'; return n; }
    if (a.type === 'traffic' && has('traffic')) { const x = Math.max(20, Math.min(200, Math.round((+a.value || 0) / 10) * 10)); if (x === v.base) return s; m.base = x; n.msg = `Normal traffic set to ${x} requests a second.`; return n; }
    if (a.type === 'spike' && has('spike')) { if (m.wave >= 0) return s; m.wave = m.t; m.waveBad = false; n.msg = 'A traffic wave is on its way: +100 requests a second at its peak.'; return n; }
    if (a.type === 'slowpay' && has('slowpay')) { m.slowOn = !m.slowOn; n.msg = m.slowOn ? 'Payments is now crawling: each call takes 4 s, past the 2 s timeout.' : 'Payments is healthy again (80 ms a call).'; return n; }
    return s;
  }
  function svcActs(s) {
    const v = s.svc, A = [{ type: 'tick' }], has = (k) => v.levers.includes(k);
    if (has('reps')) { if (v.reps.length < 6) A.push({ type: 'rep', d: 1 }); if (v.reps.length > 1) A.push({ type: 'rep', d: -1 }); }
    if (has('lb')) A.push({ type: 'lb', value: v.lb === 'rr' ? 'lc' : 'rr' });
    ['cache', 'breaker', 'retries', 'idem', 'slowpay'].forEach((k) => { if (has(k === 'slowpay' ? 'slowpay' : k)) A.push({ type: k }); });
    if (has('traffic')) [40, 90, 140].forEach((x) => { if (x !== v.base) A.push({ type: 'traffic', value: x }); });
    if (has('spike') && v.wave < 0) A.push({ type: 'spike' });
    return A;
  }
  function svcStatus(s) {
    const v = s.svc, L = LEVELS[s.level];
    if (!v.T || v.t < v.T) return { phase: 'playing' };
    const p95 = histP95(v.tot.hist), er = v.tot.err / Math.max(1, v.tot.n), be = v.tot.be / Math.max(1, v.tot.bn);
    if (v.tot.dup >= 0.5) return { phase: 'lost', reason: `${Math.round(v.tot.dup)} customers were charged twice: retried payments had no idempotency key` };
    if (v.maxCost > v.budget) return { phase: 'lost', reason: `the fleet cost $${v.maxCost}/h, over the $${v.budget}/h budget. Fix the bottleneck, not everything` };
    const bad = L.browseErr != null ? be > L.browseErr : p95 > v.target || er > v.maxErr;
    if (bad) {
      let top = '', c = 0; Object.keys(v.bnCount).forEach((k) => { if (v.bnCount[k] > c) { c = v.bnCount[k]; top = k; } });
      const head = L.browseErr != null ? `${Math.round(be * 100)}% of browse requests failed` : p95 > v.target ? `p95 was ${p95 > 2000 ? 'over 2 s' : p95 + ' ms'}` : `${r1(er * 100)}% of requests failed`;
      if (top === 'pay') return { phase: 'lost', reason: `${head}: slow payments held every worker. A circuit breaker fails those calls fast` };
      if (top === 'db') return { phase: 'lost', reason: `${head}: the database was the bottleneck. Add a cache early; it starts cold` };
      if (top === 'oldrr') return { phase: 'lost', reason: `${head}: round robin gave the half-speed replica a full share. Least connections sends it less` };
      if (top === 'reps') return { phase: 'lost', reason: `${head}: the replicas were the bottleneck. Add them before the wave (${SV.boot} s to boot)` };
      return { phase: 'lost', reason: `${head}, over the target` };
    }
    const score = L.browseErr != null ? Math.round(100 - 300 * be) : Math.round(40 + 30 * (1 - p95 / v.target) + 30 * (1 - v.maxCost / v.budget) + 20);
    return { phase: 'won', score: Math.max(10, Math.min(100, score)) };
  }

  const engine = {
    id: ID, domain: 'swe', realtime: true, levels: LEVELS,
    create({ mode = 'sandbox', level = 0, seed = 7 } = {}) {
      const sb = mode !== 'challenge', L = sb ? null : LEVELS[Math.max(0, Math.min(LEVELS.length - 1, level))];
      const part = sb ? 'pipe' : L.part;
      return { mode: sb ? 'sandbox' : 'challenge', level: sb ? 0 : LEVELS.indexOf(L), seed, rng: (Math.abs(seed | 0) % 2147483646) + 1, part,
        pipe: sb || part === 'pipe' ? mkPipe(sb ? SAND_PIPE : L, sb) : null,
        svc: sb || part === 'svc' ? mkSvc(sb ? SAND_SVC : L, sb) : null, msg: '' };
    },
    actions(s) {
      const A = s.part === 'pipe' ? pipeActs(s) : svcActs(s);
      if (s.mode === 'sandbox') A.push({ type: 'part', value: s.part === 'pipe' ? 'svc' : 'pipe' });
      return A;
    },
    apply(s, a) {
      if (!a || engine.status(s).phase !== 'playing') return s;
      if (a.type === 'part') {
        if (s.mode !== 'sandbox' || (a.value !== 'pipe' && a.value !== 'svc') || a.value === s.part) return s;
        const n = clone(s); n.part = a.value; n.msg = a.value === 'pipe' ? 'The pipeline: commits ride the belt through your gates.' : 'The service: requests flow from users through the load balancer to replicas and the database.'; return n;
      }
      return s.part === 'pipe' ? pipeApply(s, a) : svcApply(s, a);
    },
    status(s) {
      if (s.mode !== 'challenge') return { phase: 'playing' };
      if (s.part === 'svc') return svcStatus(s);
      const p = s.pipe;
      if (p.escaped) return { phase: 'lost', reason: p.why };
      if (p.falseRoll) return { phase: 'lost', reason: 'you rolled back a healthy release: its canary errors matched the normal 1%' };
      if (!p.queue.length && !p.flight.length && p.t > 0) {
        if (p.shipped < p.clean) return { phase: 'lost', reason: p.stuck || 'a healthy commit never reached users' };
        return { phase: 'won', score: Math.max(20, Math.min(100, 100 - p.pen - (p.known && !p.pinFirst ? 15 : 0))) };
      }
      return { phase: 'playing' };
    },
    invariants(s) {
      const e = [];
      if (s.pipe) {
        const p = s.pipe;
        if (new Set(p.stages).size !== p.stages.length) e.push('a stage appears twice');
        if (!p.stages.includes('build') || !p.stages.includes('prod')) e.push('build and deploy must stay on the belt');
        if (!(p.sel >= 0 && p.sel < p.stages.length)) e.push('selection off the belt');
        p.flight.forEach((q) => { if (!(q.at >= 0 && q.at < p.stages.length) || q.prog < 0 || q.prog >= ST[p.stages[q.at]].dur) e.push(`parcel #${q.id} is off its stage`); });
        if (new Set(p.flight.map((q) => q.id)).size !== p.flight.length) e.push('duplicate parcel');
        if (p.spawned !== p.flight.length + p.done) e.push('parcels not conserved');
        ['shipped', 'caught', 'escaped', 'rolled', 'falseRoll', 'late'].forEach((k) => { if (p[k] < 0) e.push('negative ' + k); });
      }
      if (s.svc) {
        const v = s.svc;
        if (v.reps.length < 1 || v.reps.length > 6) e.push('replica count out of range');
        v.reps.forEach((r, k) => { if (!(r.q >= 0) || !isFinite(r.q) || r.boot < 0) e.push(`replica ${k + 1} has a bad queue`); });
        if (!(v.dbq >= 0) || !(v.hit >= 0 && v.hit <= SV.H + 1e-9)) e.push('database queue or hit ratio out of range');
        if (v.tot.err > v.tot.n + 0.05 || v.tot.be > v.tot.bn + 0.05) e.push('more errors than requests');
        if (!['closed', 'open', 'half'].includes(v.br)) e.push('breaker in an unknown state');
        if (v.T && v.t > v.T) e.push('ran past the end of the level');
      }
      return e;
    },
    telemetry(prev, next, a) {
      const ev = [];
      if (next.pipe && prev.pipe) {
        const p = prev.pipe, q = next.pipe;
        if (q.caught > p.caught) ev.push('regression_caught');
        if (q.green > p.green) ev.push('pipeline_green');
        if (q.rolled > p.rolled) ev.push('rollback_executed');
        if (a.type === 'pin' && q.pinFirst && !p.pinned) ev.push('test_written_first');
      }
      if (next.svc && prev.svc && next.part === 'svc') {
        const v = prev.svc, w = next.svc;
        if (a.type !== 'tick' && a.type !== 'part') { const P = plan(v), N = plan(w); if (P.u[P.worst] >= 1 && N.u[P.worst] != null && N.u[P.worst] < P.u[P.worst] - 0.05) ev.push('bottleneck_identified'); }
        if (w.cache && v.hit < 0.5 && w.hit >= 0.5) ev.push('cache_hit_ratio');
        if (w.tot.dedup > v.tot.dedup) ev.push('idempotency_checked');
        if (w.survived > v.survived) ev.push('traffic_spike_survived');
        if (next.mode === 'challenge' && w.spike && engine.status(next).phase === 'won' && engine.status(prev).phase !== 'won') ev.push('traffic_spike_survived');
      }
      return [...new Set(ev)];
    },
    demo: {
      win: { opts: { mode: 'challenge', level: 4 }, actions: [{ type: 'rep', d: 1 }, { type: 'rep', d: 1 }, { type: 'cache' }, ...flat({ type: 'tick' }, 24)] },
      loss: { opts: { mode: 'challenge', level: 0 }, actions: flat({ type: 'tick' }, 7) },
    },
  };
  if (typeof module !== 'undefined' && module.exports) { module.exports = engine; return; }

  /* ================= view ================= */
  const NX = root.NX;
  const f1 = (v) => (Math.round(v * 10) / 10).toString();
  const BUGS = { logic: 'logic bug', integ: 'API mismatch', vuln: 'vulnerable lib', cfg: 'bad config' };
  const KRAFT = '#d9b57c', BAD = '#c94b5f', OK = '#3a9e98', AMBER = '#f0b43c';
  const heat = (u) => (u <= 0.5 ? OK : u <= 0.85 ? NX.mix(OK, AMBER, (u - 0.5) / 0.35) : u <= 1.1 ? NX.mix(AMBER, BAD, (u - 0.85) / 0.25) : BAD);
  const L = (x, y, t, o = {}) => NX.label(x, y, t, { size: 13, ...o });
  const pct = (x) => `${Math.round(x * 100)}%`;
  const panel = (x, y, w, h, title) => NX.sheet(x, y, w, h) + L(x + 14, y + 25, title, { anchor: 'start', size: 15, weight: 800, halo: false });
  const rect = (x, y, w, h, fill, o = '') => `<rect x="${f1(x)}" y="${f1(y)}" width="${f1(Math.max(0, w))}" height="${f1(h)}" rx="${o.rx ?? Math.min(4, h / 2)}" fill="${fill}"${o.extra || ''}/>`;
  const bar = (x, y, w, h, frac, col) => rect(x, y, w, h, 'var(--tint)') + (frac > 0 ? rect(x, y, Math.max(h, w * Math.min(1, frac)), h, col) : '');
  const btn = (a, label, o = {}) => `<button type="button" data-a="${a}"${o.p ? ` data-p='${JSON.stringify(o.p)}'` : ''}${o.pressed != null ? ` aria-pressed="${!!o.pressed}"` : ''}${o.off ? ' disabled' : ''}>${NX.esc(label)}</button>`;
  const move = (svg, dy) => (dy ? `<g transform="translate(0,${f1(dy)})">${svg}</g>` : svg);
  const INTRO = [
    'Commits ride the belt from left to right. Each gate catches its own kind of bug, but only after the build and before the deploy. Fix the order, then press Run.',
    'Commit 2 fixes a coupon bug that once reached users, and commit 5 will quietly bring it back past the usual tests. Write its test before the fix lands, then press Run.',
    'Bugs are hidden now. The canary gives each release to 5% of users for 4 minutes; the normal error rate is about 1%. Press Run and roll back any release whose errors jump.',
    'Requests flow from users through the balancer to three replicas. Replica 1 is an old machine at half speed. Press Run and watch which part glows as traffic rises.',
    'The chart shows the wave that is coming. New replicas take 2 s to boot and a new cache starts cold, so plan before you press Run.',
    'Three in ten requests are checkouts that call the payments service. At second 6 it slows to 4 s a call, past the 2 s timeout. Decide what should happen to those calls.',
  ];

  /* ----- pipeline view ----- */
  const leadTime = (p) => { let m = 0; for (const k of p.stages) { m += ST[k].dur; if (k === 'prod') break; } return m; };
  const escapeOdds = (p, bug) => { const bi = idx(p, 'build'), pi = idx(p, 'prod'); let e = 1; p.stages.forEach((k, i) => { if (i > bi && i < pi && TESTS.includes(k)) e *= 1 - (ST[k].c[bug] || 0); }); return e; };
  const warnOf = (p, k, i) => (k !== 'build' && i < idx(p, 'build') ? 'nothing built yet' : (TESTS.includes(k) || k === 'canary') && i > idx(p, 'prod') ? 'after the deploy!' : '');
  const pcol = (p, q) => ((p.xray || q.live) && q.bug ? BAD : KRAFT);
  function commitRows(s) {
    const p = s.pipe, rows = [], seen = {};
    p.log.forEach((l) => { if (!seen[l.id]) { seen[l.id] = 1; rows.push({ ...l, st: l.out }); } });
    p.flight.forEach((q) => rows.push({ id: q.id, note: q.note, bug: q.bug, st: q.live ? (q.bug ? 'escaped' : 'shipped') : 'fly', by: p.stages[q.at] }));
    p.queue.forEach((c) => rows.push({ id: c.id, note: c.note, bug: c.bug, st: 'wait' }));
    rows.sort((a, b) => a.id - b.id);
    return s.mode === 'sandbox' ? rows.slice(-6) : rows;
  }
  const STATUS = { wait: ['waiting', 'var(--mute)'], caught: ['stopped', 'var(--good)'], late: ['caught too late', 'var(--red)'], rolled: ['rolled back', 'var(--good)'], escaped: ['reached users', 'var(--red)'], shipped: ['live', 'var(--good)'], stuck: ['never deployed', 'var(--red)'] };
  function commitsPanel(x, y, w, s) {
    const p = s.pipe, rows = commitRows(s), hs = rows.map((r) => (p.xray && r.bug ? 42 : 27)), h = 44 + Math.max(27, hs.reduce((a, b) => a + b, 0));
    let g = panel(x, y, w, h, 'Commits'), yy = y + 58;
    if (!rows.length) g += L(x + 14, y + 60, 'Press Run: commits arrive here.', { anchor: 'start', fill: 'var(--mute)', halo: false });
    rows.forEach((r, j) => {
      const bug = p.xray && r.bug;
      const [txt, col] = r.st === 'fly' ? [`in ${ST[r.by].short}`, 'var(--ink)'] : r.st === 'rolled' && !r.bug ? ['rolled back', 'var(--red)'] : STATUS[r.st];
      g += NX.token(x + 26, yy - 5, `${r.id}`, { r: 11, size: 13, fill: bug || r.st === 'escaped' ? BAD : KRAFT });
      g += L(x + 44, yy, r.note, { anchor: 'start', halo: false, weight: 800 }) + L(x + w - 14, yy, txt, { anchor: 'end', halo: false, fill: col });
      if (bug) {
        const sub = r.st === 'caught' ? `${BUGS[r.bug]}, caught by ${ST[r.by].short}` : r.st === 'rolled' ? `${BUGS[r.bug]}, seen on the canary` : BUGS[r.bug];
        g += L(x + 44, yy + 18, sub, { anchor: 'start', halo: false, weight: 600, fill: r.st === 'caught' || r.st === 'rolled' ? 'var(--mute)' : 'var(--red)' });
      }
      yy += hs[j];
    });
    return { g, h };
  }
  function safetyPanel(x, y, w, s) {
    const p = s.pipe, kinds = ['logic', 'integ', 'vuln'];
    if (s.mode === 'sandbox' || !p.xray) kinds.push('cfg');
    const rows = kinds.length + (p.known ? 1 : 0), h = 128 + rows * 26;
    let g = panel(x, y, w, h, 'Speed versus safety');
    const tot = p.stages.reduce((a, k) => a + ST[k].dur, 0), bw = w - 28, scale = bw / Math.max(13, tot);
    let bx = x + 14;
    p.stages.forEach((k) => { g += rect(bx, y + 38, ST[k].dur * scale - 2, 16, ST[k].col, { rx: 3 }); bx += ST[k].dur * scale; });
    g += L(x + 14, y + 76, `${leadTime(p)} min from commit to users`, { anchor: 'start', halo: false, weight: 800 });
    g += L(x + 14, y + 104, w < 330 ? 'Chance each bug kind slips by' : 'Chance a bug of each kind gets through', { anchor: 'start', halo: false, fill: 'var(--mute)', weight: 600 });
    const canary = idx(p, 'canary') >= 0 && idx(p, 'canary') < idx(p, 'prod') && idx(p, 'canary') > idx(p, 'build');
    const lw = Math.min(118, w * 0.38), pw = 76;
    const row = (j, name, frac, txt, col) => { const yy = y + 128 + j * 26; return L(x + 14, yy, name, { anchor: 'start', halo: false, weight: 700 }) + (txt.length > 10 ? '' : bar(x + 14 + lw, yy - 11, w - 28 - lw - pw, 12, frac, col)) + L(x + w - 14, yy, txt, { anchor: 'end', halo: false, fill: col === BAD ? 'var(--red)' : 'var(--ink)' }); };
    kinds.forEach((b, j) => {
      if (b === 'cfg') { g += row(j, BUGS[b], canary ? 0 : 1, canary ? 'canary shows it' : '100%', canary ? OK : BAD); return; }
      const e = escapeOdds(p, b); g += row(j, BUGS[b], e, e < 0.005 ? '0%' : pct(e), e > 0.3 ? BAD : e > 0.05 ? AMBER : OK);
    });
    if (p.known) g += row(kinds.length, 'coupon bug', p.pinned ? 0 : 1, p.pinned ? 'pinned: 0%' : 'slips past', p.pinned ? OK : BAD);
    return { g, h };
  }
  function canaryPanel(x, y, w, s) {
    // "normal: about 1%" shares the title row only when both fit in a wide fallback font (about 0.6 em a character)
    const one = (17 * 15 + 16 * 13) * 0.6 + 40 <= w, dy = one ? 0 : 20;
    const p = s.pipe, h = 168 + dy, cx = x + 46, cw = w - 64, cy = y + 42 + dy, ch = 82, mx = 15;
    let g = panel(x, y, w, h, 'Canary error rate');
    const Y = (e) => cy + ch - (ch * Math.min(e, mx)) / mx;
    g += `<line x1="${cx}" y1="${f1(cy + ch)}" x2="${f1(cx + cw)}" y2="${f1(cy + ch)}" stroke="var(--line)" stroke-width="2"/><line x1="${cx}" y1="${cy}" x2="${cx}" y2="${f1(cy + ch)}" stroke="var(--line)" stroke-width="2"/>`;
    g += L(cx - 6, cy + 9, '15%', { anchor: 'end', halo: false, fill: 'var(--mute)' }) + L(cx - 6, cy + ch + 4, '0', { anchor: 'end', halo: false, fill: 'var(--mute)' });
    g += `<line x1="${cx}" y1="${f1(Y(1))}" x2="${f1(cx + cw)}" y2="${f1(Y(1))}" stroke="var(--good)" stroke-width="2" stroke-dasharray="6 5"/>`;
    g += one ? L(x + w - 14, y + 25, 'normal: about 1%', { anchor: 'end', fill: 'var(--good)', weight: 800, halo: false }) : L(x + 14, y + 45, 'normal: about 1%', { anchor: 'start', fill: 'var(--good)', weight: 800, halo: false });
    const qs = p.flight.filter((q) => p.stages[q.at] === 'canary' && q.built && q.err.length);
    qs.forEach((q, j) => {
      const pts = q.err.map((e, i) => [cx + ((i + 0.5) * cw) / 4, Y(e)]), last = pts[pts.length - 1], col = q.err[q.err.length - 1] > 3 ? BAD : '#5a7ec8';
      g += `<polyline points="${pts.map((t) => t.map(f1).join(',')).join(' ')}" fill="none" stroke="${col}" stroke-width="3" stroke-linejoin="round"/>` + pts.map((t) => `<circle cx="${f1(t[0])}" cy="${f1(t[1])}" r="4" fill="${col}"/>`).join('');
      g += L(Math.min(last[0] + 8, cx + cw - 60), last[1] - 9 - j * 16, `#${q.id}: ${q.err[q.err.length - 1]}%`, { anchor: 'start', fill: col === BAD ? 'var(--red)' : 'var(--ink)', weight: 800 });
    });
    if (!qs.length) g += L(cx + cw / 2, cy + ch / 2 - 4, 'no release in the canary', { fill: 'var(--mute)', halo: false });
    g += L(cx + cw / 2, y + h - 14, 'minutes in the canary (4 in all)', { fill: 'var(--mute)', halo: false, weight: 600 });
    return { g, h };
  }
  function house(I, x, y, col) {
    const P = I.P, pt = (a) => a.map((q) => q.map(f1).join(',')).join(' ');
    return I.block(x, y, 0, 0.62, 0.62, 0.42, col) + `<polygon points="${pt([P(x, y + 0.62, 0.42), P(x + 0.62, y + 0.62, 0.42), P(x + 0.62, y + 0.31, 0.74), P(x, y + 0.31, 0.74)])}" fill="#b0553f"/><polygon points="${pt([P(x + 0.62, y, 0.42), P(x + 0.62, y + 0.62, 0.42), P(x + 0.62, y + 0.31, 0.74)])}" fill="#8e4433"/>`;
  }
  /** Places the top-right panel A, panel B (top-left or bottom-left, whichever keeps the stage shorter) and an
      optional panel C below the diorama. boxes: [x,y,z,w,d,h] of everything that stands on the floor. */
  function arrange(W, pad, sc, ox, GX, GY, boxes, A, B, C) {
    const I0 = NX.iso(ox, 0, sc), bb = boxes.map(([x, y, z, w, d, h]) => { const pts = [[x, y], [x + w, y], [x, y + d], [x + w, y + d]].flatMap(([a, b]) => [I0.P(a, b, z), I0.P(a, b, z + h)]); return [Math.min(...pts.map((q) => q[0])), Math.max(...pts.map((q) => q[0])), Math.min(...pts.map((q) => q[1]))]; });
    const f = (X1, X2) => { let m = X1 <= ox && X2 >= ox ? 0 : Math.min(Math.abs(X1 - ox), Math.abs(X2 - ox)) / 2; bb.forEach(([a, b, t]) => { if (b >= X1 && a <= X2) m = Math.min(m, t); }); return m; };
    const front = (X) => (X - ox) / 2 + GY * sc, dio = ((GX + GY) * sc) / 2 + 8;
    const oyA = Math.max(pad - f(0, W), pad + A.h + 16 - f(W - pad - A.w, W - pad));
    const opts = [];
    { const oy = oyA, yB = oy + front(pad + B.w) + 16; let xC = pad + B.w + 18, yC = 0;
      if (C) { if (xC + C.w <= W - pad) yC = oy + front(xC + C.w) + 16; else { xC = pad; yC = yB + B.h + 16; } }
      opts.push({ oy, xB: pad, yB, xC, yC, h: Math.max(oy + dio, yB + B.h, C ? yC + C.h : 0) + pad }); }
    if (pad + B.w + 16 <= W - pad - A.w) {
      const oy = Math.max(oyA, pad + B.h + 16 - f(pad, pad + B.w)), yC = C ? oy + front(pad + C.w) + 16 : 0;
      opts.push({ oy, xB: pad, yB: pad, xC: pad, yC, h: Math.max(oy + dio, pad + B.h, C ? yC + C.h : 0) + pad });
    }
    return opts.sort((a, b) => a.h - b.h)[0];
  }
  function pipeIso(ctx, s) {
    const p = s.pipe, W = ctx.w, pad = 16;
    const nMax = Math.max(p.stages.length, p.allowed.length), SW = 2.1, X0 = 2.1, LX = X0 + nMax * SW, GX = LX + 2.3, GY = 3;
    const sc = Math.min(54, (W - 2 * pad) / (GX + GY)), ox = pad + GY * sc, tall = p.known || p.allowed.includes('canary') || p.stages.includes('canary') ? 2.4 : 1.95;
    const boxes = [[0.1, 1.15, 0, 1.8, 0.9, 0.6], [LX + 0.45, 0.45, 0, 1.4, 1.65, 1.5]];
    for (let i = 0; i < nMax; i++) boxes.push([X0 + i * SW, 0.1, 0, 1.7, 1.0, tall]);
    const pwA = Math.round(Math.min(360, Math.max(250, W * 0.33))), pwB = Math.round(Math.min(340, Math.max(262, W * 0.32)));
    const PA = safetyPanel(W - pad - pwA, 0, pwA, s), PB = commitsPanel(0, 0, pwB, s), hasC = p.stages.includes('canary'), pwC = pwB;
    const PC = hasC ? canaryPanel(0, 0, pwC, s) : null;
    const lay = arrange(W, pad, sc, ox, GX, GY, boxes, { w: pwA, h: PA.h }, { w: pwB, h: PB.h }, PC ? { w: pwC, h: PC.h } : null), oy = lay.oy;
    const I = NX.iso(ox, oy, sc);
    let g = I.tile(0, 0, GX, GY, ctx.color, { op: 0.18 }) + I.tile(0.1, 1.15, 1.8, 0.9, 'var(--kraft)', { op: 0.55 });
    for (let i = p.stages.length; i < nMax; i++) g += I.tile(X0 + i * SW, 0.1, 1.7, 1.0, 'none', { stroke: 'var(--mute)', dash: '6 5', sw: 1.5 });
    const tags = [];
    p.stages.forEach((k, i) => {
      const a = X0 + i * SW, h = 0.45 + 0.25 * ST[k].dur, sel = !p.fixed && i === p.sel, top = I.P(a + 0.85, 0.6, h);
      if (sel) g += I.tile(a - 0.14, -0.04, 1.98, 1.28, 'none', { stroke: 'var(--ink)', dash: '7 5', sw: 2.5 });
      g += I.block(a, 0.1, 0, 1.7, 1.0, h, ST[k].col, { label: ST[k].short, highlight: sel ? 'var(--ink)' : '', attrs: p.fixed ? '' : `data-a="select" data-p='{"i":${i}}' aria-label="Select ${ST[k].name}"` });
      const w = warnOf(p, k, i), c = p.by[k] || 0, t = I.P(a + 1.15, 2.35);
      tags.push(L(t[0], t[1], w || `${ST[k].dur} min${c ? ` · caught ${c}` : ''}`, { fill: w ? 'var(--red)' : 'var(--ink)', weight: w ? 800 : 700 }));
      if (k === 'canary') {
        const qs = p.flight.filter((q) => q.at === i && q.built && q.err.length);
        if (qs.length) { const e = qs[0].err[qs[0].err.length - 1]; tags.push(L(top[0], top[1] - 0.5 * sc - 6, `${e}% errors`, { fill: e > 3 ? 'var(--red)' : 'var(--good)', weight: 800, size: 15 })); }
      }
      if (k === 'unit' && p.pinned) {
        const pending = p.queue.some((c2) => c2.fix) || p.flight.some((q) => q.fix && q.at <= i);
        const red = p.pinFirst && pending, col = red ? BAD : '#1f7a4a';
        tags.push(NX.sheet(top[0] - 62, top[1] - 0.5 * sc - 30, 124, 26, { fill: col, r: 4 }) + L(top[0], top[1] - 0.5 * sc - 12, red ? 'coupon test: red' : 'coupon test: green', { fill: '#fff', halo: false, weight: 800 }));
      }
    });
    g += I.block(0, 1.25, 0, LX + 0.25, 0.7, 0.1, '#7d6e62');
    for (let x = 0.45; x < LX + 0.2; x += 0.7) g += I.link([x, 1.25, 0.1], [x, 1.95, 0.1], { color: '#fff', width: 1.2, op: 0.3 });
    const parcels = [];
    p.queue.slice(0, 3).forEach((c, j) => parcels.push({ x: 1.35 - j * 0.6, q: c, attrs: '' }));
    p.flight.forEach((q) => {
      const k = p.stages[q.at], a = X0 + q.at * SW;
      parcels.push({ x: a + 0.25 + (q.prog / ST[k].dur) * 1.05, q, attrs: k === 'canary' && q.built ? `data-a="rollback" data-p='{"id":${q.id}}' aria-label="Roll back commit ${q.id}"` : '' });
    });
    parcels.sort((u, v) => u.x - v.x).forEach(({ x, q, attrs }) => { g += I.block(x, 1.38, 0.1, 0.44, 0.44, 0.34, pcol(p, q), { label: `#${q.id}`, attrs }); });
    const tx = LX + 0.45;
    [[tx + 0.75, 0.45], [tx, 0.85], [tx + 0.7, 1.45]].forEach(([hx, hy]) => { g += house(I, hx, hy, p.escaped ? '#e3a0a8' : '#efe2c8'); });
    const ut = I.P(tx + 0.75, 0.6, 1.25), uc = I.P(tx + 1.1, 2.6);
    tags.push(L(ut[0], ut[1], 'Users', { weight: 800, size: 15 }));
    tags.push(L(uc[0], uc[1], p.escaped ? `${p.escaped} bug${p.escaped > 1 ? 's' : ''} live!` : `${p.shipped} live`, { fill: p.escaped ? 'var(--red)' : 'var(--good)', weight: 800 }));
    if (p.escaped) { const cp = I.P(tx + 0.9, 1.2, 1.0); tags.push(NX.crack(cp[0], cp[1], 0.8)); }
    const dl = I.P(1.0, 2.45);
    tags.push(L(dl[0], dl[1], p.queue.length ? 'next up' : p.gen ? 'incoming' : 'all sent', { fill: 'var(--mute)' }));
    g += tags.join('') + move(PA.g, pad) + `<g transform="translate(${f1(lay.xB)},${f1(lay.yB)})">${PB.g}</g>`;
    if (PC) g += `<g transform="translate(${f1(lay.xC)},${f1(lay.yC)})">${PC.g}</g>`;
    return { svg: g, h: Math.ceil(lay.h) };
  }
  function pipeNarrow(ctx, s) {
    const p = s.pipe, W = ctx.w, pad = 12, fw = W - 2 * pad;
    let y = pad, g = L(pad, y + 18, p.queue.length ? 'Next commits' : 'Commits arrive here', { anchor: 'start', weight: 800, halo: false });
    p.queue.slice(0, 4).forEach((c, j) => { g += NX.token(W - pad - 16 - j * 34, y + 13, `${c.id}`, { r: 14, size: 13, fill: pcol(p, c) }); });
    y += 36;
    p.stages.forEach((k, i) => {
      const sel = !p.fixed && i === p.sel, w = warnOf(p, k, i), c = p.by[k] || 0;
      g += `<g${p.fixed ? '' : ` data-a="select" data-p='{"i":${i}}' aria-label="Select ${ST[k].name}"`}>` + NX.sheet(pad, y, fw, 52, { stroke: sel ? 'var(--ink)' : '', sw: 2.5 }) + rect(pad, y, 12, 52, ST[k].col, { rx: 4 })
        + L(pad + 22, y + 22, ST[k].short, { anchor: 'start', weight: 800, size: 14, halo: false })
        + L(pad + 22, y + 42, w || `${ST[k].dur} min${c ? ` · caught ${c}` : ''}`, { anchor: 'start', halo: false, fill: w ? 'var(--red)' : 'var(--mute)', weight: w ? 800 : 600 }) + '</g>';
      p.flight.filter((q) => q.at === i).forEach((q) => {
        const tx = pad + 150 + (q.prog / ST[k].dur) * Math.max(10, fw - 200);
        g += `<g${k === 'canary' && q.built ? ` data-a="rollback" data-p='{"id":${q.id}}' aria-label="Roll back commit ${q.id}"` : ''}>${NX.token(tx, y + 26, `${q.id}`, { r: 14, size: 13, fill: pcol(p, q) })}</g>`;
        if (k === 'canary' && q.err.length) { const e = q.err[q.err.length - 1], right = tx + 64 < W - pad; g += L(right ? tx + 20 : tx - 20, y + 31, `${e}%`, { anchor: right ? 'start' : 'end', fill: e > 3 ? 'var(--red)' : 'var(--good)', weight: 800 }); }
      });
      y += 52;
      g += NX.arrow(W / 2, y + 2, W / 2, y + 13, { head: 8, width: 2, color: 'var(--mute)' });
      y += 16;
    });
    g += NX.sheet(pad, y, fw, 40, { fill: p.escaped ? '#f3c9cf' : 'var(--tint)' }) + L(pad + 14, y + 26, 'Users', { anchor: 'start', weight: 800, halo: false, fill: p.escaped ? '#2b2420' : 'var(--ink)' })
      + L(W - pad - 14, y + 26, p.escaped ? `${p.escaped} bug live!` : `${p.shipped} live`, { anchor: 'end', halo: false, weight: 800, fill: p.escaped ? '#9e1824' : 'var(--good)' });
    y += 56;
    const parts = [safetyPanel(pad, 0, fw, s)];
    if (p.stages.includes('canary')) parts.push(canaryPanel(pad, 0, fw, s));
    parts.push(commitsPanel(pad, 0, fw, s));
    parts.forEach((P2) => { g += move(P2.g, y); y += P2.h + 14; });
    return { svg: g, h: Math.ceil(y + pad - 14) };
  }
  function pipeControls(s) {
    const p = s.pipe;
    let c = '';
    if (!p.fixed) {
      const k = p.stages[p.sel], rm = k !== 'build' && k !== 'prod' && !p.flight.some((q) => q.at === p.sel), hand = p.allowed.filter((x) => !p.stages.includes(x));
      c += `<h4>Selected: ${NX.esc(ST[k].name)} (tap a stage to pick another)</h4>` + btn('move', 'Move earlier', { p: { d: -1 }, off: p.sel === 0 }) + btn('move', 'Move later', { p: { d: 1 }, off: p.sel === p.stages.length - 1 }) + btn('remove', 'Remove', { off: !rm });
      if (hand.length) c += '<h4>Add a stage</h4>' + hand.map((x) => btn('add', `${ST[x].name} +${ST[x].dur} min`, { p: { kind: x } })).join('');
    }
    if (p.known) c += '<h4>The old coupon bug</h4>' + btn('pin', p.pinned ? 'Coupon test written' : 'Write a failing test for it', { off: p.pinned });
    if (p.stages.includes('canary')) {
      const qs = p.flight.filter((q) => p.stages[q.at] === 'canary' && q.built);
      c += '<h4>Canary</h4>' + (qs.length ? qs.map((q) => btn('rollback', `Roll back #${q.id}`, { p: { id: q.id } })).join('') : '<button type="button" disabled>Roll back (nothing in the canary)</button>');
    }
    return c;
  }

  /* ----- service view ----- */
  function chartsPanel(x, y, w, s) {
    const v = s.svc, h = 214, cx = x + 14, cw = w - 28;
    let g = panel(x, y, w, h, 'Traffic and latency');
    const N = v.traffic ? v.traffic.length : 30, fut = v.traffic || [], past = v.ha, off = v.traffic ? 0 : N - past.length;
    const maxA = Math.max(200, ...fut, ...past), bw = cw / N, c1 = y + 52, ch = 50;
    g += L(cx, y + 47, 'requests a second', { anchor: 'start', fill: 'var(--mute)', halo: false, weight: 600 });
    for (let i = 0; i < N; i++) {
      const f = v.traffic ? fut[i] : null, a = v.traffic ? (i < v.t ? past[past.length - (v.t - i)] : null) : past[i - off];
      if (f != null) g += rect(cx + i * bw + 1, c1 + 10 + ch - (ch * f) / maxA, bw - 2, (ch * f) / maxA, 'var(--line)', { rx: 1 });
      if (a != null) g += rect(cx + i * bw + 1, c1 + 10 + ch - (ch * a) / maxA, bw - 2, (ch * a) / maxA, s.svc.wave >= 0 || v.traffic ? NX.shade('#e88cb0', -0.15) : '#e88cb0', { rx: 1 });
    }
    if (v.traffic) { const nx = cx + Math.min(v.t, N) * bw; g += `<line x1="${f1(nx)}" y1="${f1(c1 + 4)}" x2="${f1(nx)}" y2="${f1(c1 + ch + 12)}" stroke="var(--ink)" stroke-width="2"/>`; g += L(cx + cw, y + 47, `peak ${Math.max(...fut)}/s`, { anchor: 'end', halo: false, weight: 800 }); }
    const c2 = c1 + ch + 44, top = Math.max(v.target * 2 || 600, ...v.hp.map((q) => Math.min(q, 2000))), Y = (ms) => c2 + 10 + ch - (ch * Math.min(ms, top)) / top;
    g += L(cx, c2 - 4, 'p95 latency', { anchor: 'start', fill: 'var(--mute)', halo: false, weight: 600 });
    if (v.target) { g += `<line x1="${cx}" y1="${f1(Y(v.target))}" x2="${f1(cx + cw)}" y2="${f1(Y(v.target))}" stroke="var(--red)" stroke-width="2" stroke-dasharray="6 5"/>`; g += L(cx + cw, c2 - 4, `target ${v.target} ms`, { anchor: 'end', fill: 'var(--red)', halo: false, weight: 800 }); }
    const pts = v.hp.map((q, i) => [cx + ((v.traffic ? i + Math.max(0, v.t - v.hp.length) : i + off) + 0.5) * bw, Y(q)]);
    if (pts.length) g += `<polyline points="${pts.map((t) => t.map(f1).join(',')).join(' ')}" fill="none" stroke="#5a7ec8" stroke-width="3" stroke-linejoin="round"/>`;
    g += `<line x1="${cx}" y1="${f1(c2 + 10 + ch)}" x2="${f1(cx + cw)}" y2="${f1(c2 + 10 + ch)}" stroke="var(--line)" stroke-width="2"/>`;
    return { g, h };
  }
  function capPanel(x, y, w, s) {
    const v0 = s.svc, v = v0.T && v0.t >= v0.T ? { ...v0, t: 0 } : v0, pl = plan(v), rows = [['Replicas', Math.max(...v.reps.map((r, k) => pl.u['r' + k]))], ['Database', pl.u.db]];
    if (v.mix) rows.push(['Payments', pl.u.pay]);
    const left = v.traffic ? v.traffic.slice(Math.min(v.t, v.traffic.length - 1)) : [demand(v, v.t)], P = Math.max(...left), h = 72 + rows.length * 28;
    let g = panel(x, y, w, h, `At the peak: ${P} requests/s`) + L(x + 14, y + 47, 'over 100% busy means queues grow', { anchor: 'start', fill: 'var(--mute)', halo: false, weight: 600 });
    const lw = 84, pw = 58, bw = w - 28 - lw - pw;
    rows.forEach(([name, u], j) => {
      const yy = y + 76 + j * 28, stuck = name === 'Payments' && u >= 9;
      g += L(x + 14, yy, name, { anchor: 'start', halo: false, weight: 700 }) + bar(x + 14 + lw, yy - 12, bw, 13, stuck ? 1 : u / 2, stuck || u > 1 ? BAD : heat(u));
      g += `<line x1="${f1(x + 14 + lw + bw / 2)}" y1="${f1(yy - 16)}" x2="${f1(x + 14 + lw + bw / 2)}" y2="${f1(yy + 5)}" stroke="var(--ink)" stroke-width="1.5"/>`;
      g += L(x + w - 14, yy, stuck ? 'stuck' : name === 'Payments' && !u ? 'ok' : pct(u), { anchor: 'end', halo: false, fill: stuck || u > 1 ? 'var(--red)' : 'var(--ink)', weight: 800 });
    });
    return { g, h };
  }
  function breakerPanel(x, y, w, s) {
    const v = s.svc, h = 148;
    let g = panel(x, y, w, h, 'Calls to payments');
    const st = [['closed', 'calls go through', OK], ['open', 'fail fast', BAD], ['half', 'test a few', AMBER]], bw = (w - 28 - 2 * 22) / 3;
    st.forEach(([k, sub, col], i) => {
      const bx = x + 14 + i * (bw + 22), on = v.breaker && v.br === k;
      g += NX.sheet(bx, y + 40, bw, 34, { fill: on ? col : 'var(--tint)', shadow: on, r: 17 }) + L(bx + bw / 2, y + 62, k === 'half' ? 'half-open' : k, { halo: false, weight: 800, fill: on ? NX.onCol(col) : v.breaker ? 'var(--ink)' : 'var(--mute)' });
      if (i < 2) g += NX.arrow(bx + bw + 3, y + 57, bx + bw + 19, y + 57, { head: 7, width: 2, color: 'var(--mute)' });
    });
    g += L(x + 14, y + 98, v.breaker ? (v.br === 'open' ? `open: failing fast for ${v.brT} more s` : v.br === 'half' ? 'half-open: letting 1 in 10 through' : 'closed: watching for timeouts') : 'no breaker: every call waits up to 2 s', { anchor: 'start', halo: false, weight: 700, fill: v.breaker ? 'var(--ink)' : 'var(--red)' });
    const d = Math.round(v.tot.dup), dd = Math.round(v.tot.dedup);
    g += L(x + 14, y + 124, `retry ${v.retries ? 'once' : 'off'} · key ${v.idem ? 'on' : 'off'} · ${d ? `${d} charged twice` : dd ? `${dd} repeats skipped` : 'no double charges'}`, { anchor: 'start', halo: false, weight: 700, fill: d ? 'var(--red)' : 'var(--mute)' });
    return { g, h };
  }
  function cylinder(I, x, y, r, h, fill, o = {}) {
    const c0 = I.P(x, y, 0), c1 = I.P(x, y, h), rx = r * I.s * 1.41, ry = rx / 2, top = NX.shade(fill, 0.12), side = NX.shade(fill, -0.15);
    return `<g${o.attrs ? ' ' + o.attrs : ''}><path d="M${f1(c0[0] - rx)},${f1(c0[1])} A${f1(rx)},${f1(ry)} 0 0 0 ${f1(c0[0] + rx)},${f1(c0[1])} L${f1(c1[0] + rx)},${f1(c1[1])} L${f1(c1[0] - rx)},${f1(c1[1])} Z" fill="${side}"/>`
      + `<ellipse cx="${f1(c1[0])}" cy="${f1(c1[1] + h * I.s * 0.45)}" rx="${f1(rx)}" ry="${f1(ry)}" fill="none" stroke="#fff" stroke-opacity=".35" stroke-width="1.5"/><ellipse cx="${f1(c1[0])}" cy="${f1(c1[1])}" rx="${f1(rx)}" ry="${f1(ry)}" fill="${top}" stroke="#fff" stroke-opacity=".55" stroke-width="1.2"${o.highlight ? ` stroke="${o.highlight}"` : ''}/>`
      + (o.label ? NX.label(c1[0], c1[1] + 5, o.label, { size: 13, halo: false, weight: 800, fill: NX.onCol(top) }) : '') + '</g>';
  }
  const glow = (I, x, y, r) => { const c = I.P(x, y, 0); return `<ellipse cx="${f1(c[0])}" cy="${f1(c[1])}" rx="${f1(r * I.s * 1.5)}" ry="${f1(r * I.s * 0.75)}" fill="${BAD}" opacity=".32"/><ellipse cx="${f1(c[0])}" cy="${f1(c[1])}" rx="${f1(r * I.s * 1.5)}" ry="${f1(r * I.s * 0.75)}" fill="none" stroke="${BAD}" stroke-width="2.5" stroke-dasharray="5 4"/>`; };
  function svcIso(ctx, s) {
    const v = s.svc, W = ctx.w, pad = 16, now = v.now || {}, n = v.reps.length, u = now.u || {};
    const GX = 11.2, GY = 7.2, sc = Math.min(54, (W - 2 * pad) / (GX + GY)), ox = pad + GY * sc;
    const repY = (k, m = n) => 3.6 - (m - 1) * 0.6 + k * 1.2 - 0.375, bn = now.bn || '', l6 = s.mode === 'challenge' && s.level === 5;
    const boxes = [[0.3, 2.3, 0, 1.4, 2.4, 1.4], [2.6, 2.9, 0, 0.95, 1.2, 0.9], [7.3, 3.2, 0, 0.8, 0.8, 0.9], [9.2, 2.8, 0, 1.6, 1.6, 1.7], [7.6, 5.7, 0, 1.0, 0.9, 1.0]];
    for (let k = 0; k < 6; k++) boxes.push([5.0, repY(k, 6), 0, 0.8, 0.75, 1.5]);
    const pwA = Math.round(Math.min(400, Math.max(270, W * 0.36))), pwB = Math.round(Math.min(360, Math.max(262, W * 0.33)));
    const PA = chartsPanel(W - pad - pwA, 0, pwA, s), PB = l6 ? breakerPanel(0, 0, pwB, s) : capPanel(0, 0, pwB, s), PC = s.mode === 'sandbox' ? breakerPanel(0, 0, pwB, s) : null;
    const lay = arrange(W, pad, sc, ox, GX, GY, boxes, { w: pwA, h: PA.h }, { w: pwB, h: PB.h }, PC ? { w: pwB, h: PC.h } : null), oy = lay.oy;
    const I = NX.iso(ox, oy, sc);
    const dot = (a, b, f, col) => { const p1 = I.P(...a), p2 = I.P(...b); return `<circle cx="${f1(p1[0] + (p2[0] - p1[0]) * f)}" cy="${f1(p1[1] + (p2[1] - p1[1]) * f)}" r="${f1(Math.max(3.5, sc * 0.085))}" fill="${col}" stroke="#fff" stroke-width="1.2"/>`; };
    const flow = (a, b, amount, per, col, o = {}) => { let out = I.link(a, b, { width: 2 + Math.min(5, amount / 30), color: o.color || 'var(--thread)', op: amount > 0 || o.solid ? 0.9 : 0.35, dash: o.dash }); const k = Math.min(4, Math.round(amount / per)); for (let i = 0; i < k; i++) out += dot(a, b, (i + 0.5) / k, col); return out; };
    let g = I.tile(0, 0, GX, GY, ctx.color, { op: 0.18 });
    const JOIN = [6.55, 3.6, 0.05], LBo = [3.55, 3.5, 0.05], CA = [7.7, 3.6, 0.05], DBc = [10.0, 3.6, 0.05];
    g += flow([1.7, 3.5, 0.05], [2.6, 3.5, 0.05], now.arr || 0, 40, '#e88cb0');
    v.reps.forEach((r, k) => { const yy = repY(k) + 0.375; g += flow(LBo, [5.0, yy, 0.05], now.a ? now.a[k] : 0, 15, '#e88cb0', { solid: !r.boot }) + I.link([5.8, yy, 0.05], JOIN, { width: 2, color: 'var(--thread)', op: r.boot ? 0.35 : 0.85 }); });
    g += flow(JOIN, CA, (now.hits || 0) + (now.miss || 0), 30, '#5a7ec8', { solid: true }) + flow(CA, DBc, now.miss || 0, 25, '#5a7ec8', { solid: true });
    if (v.mix) g += I.link(JOIN, [7.6, 6.1, 0.05], { width: 3, color: now.slow ? BAD : 'var(--thread)', dash: v.breaker && v.br === 'open' ? '4 7' : '' });
    if (bn === 'db') g += glow(I, 10.0, 3.6, 0.95);
    else if (bn === 'pay') g += glow(I, 8.1, 6.15, 0.75);
    else if (bn[0] === 'r') g += glow(I, 5.4, repY(+bn.slice(1)) + 0.375, 0.62);
    const items = [], tags = [], taken = [];
    // label placer: block labels are registered first; each tag tries its candidates in order and is dropped if all collide
    const rbox = (x, y, t, anchor, size) => { const w = t.length * size * 0.58 + 4, x0 = anchor === 'start' ? x : anchor === 'end' ? x - w : x - w / 2; return [x0 - 2, y - size, w + 4, size + 5]; };
    const free = (b) => !taken.some((o) => b[0] < o[0] + o[2] && b[0] + b[2] > o[0] && b[1] < o[1] + o[3] && b[1] + b[3] > o[1]);
    const reg = (p, t, size = 13) => taken.push(rbox(p[0], p[1] + 5, t, 'middle', size));
    const put = (cands, o = {}) => { const size = o.size || 13, anchor = o.anchor || 'middle'; for (const [x, y, t] of cands) { const b = rbox(x, y, t, anchor, size); if (free(b) && b[0] >= 0 && b[0] + b[2] <= W) { taken.push(b); tags.push(L(x, y, t, { weight: 800, ...o })); return; } } };
    [[0.35, 2.35], [1.05, 3.15], [0.35, 3.95]].forEach(([hx, hy]) => items.push({ d: hx + hy, g: house(I, hx, hy, '#efe2c8') }));
    items.push({ d: 2.6 + 4.1, g: I.block(2.6, 2.9, 0, 0.95, 1.2, 0.55, '#8e6cc2', { label: 'Balancer' }) });
    reg(I.P(3.075, 3.5, 0.55), 'Balancer');
    const repTags = [];
    v.reps.forEach((r, k) => {
      const yy = repY(k), uk = u['r' + k] || 0, q = r.q, cells = Math.min(5, Math.ceil(q / 10)), h = r.sp < 1 ? 0.5 : 0.85, label = r.boot ? 'boot' : now.u ? pct(Math.min(uk, 9.99)) : `R${k + 1}`;
      for (let j = 0; j < cells; j++) items.push({ d: 4.7 - j * 0.24 + yy + 0.4, g: I.token(4.72 - j * 0.24, yy + 0.375, 0.12, AMBER, { r: sc * 0.11 }) });
      items.push({ d: 5.0 + yy + 0.75, g: I.block(5.0, yy, 0, 0.8, 0.75, h, r.boot ? '#9a9a9a' : now.u ? heat(uk) : OK, { op: r.boot ? 0.55 : 1, label }) });
      reg(I.P(5.4, yy + 0.375, h), label);
      const lab = I.P(5.85, yy + 0.3, 0.15), dropped = now.dr && now.dr[k] >= 1 ? Math.round(now.dr[k]) : 0, x = lab[0] + 8, y = lab[1] + 4;
      if (q >= 1 || dropped) repTags.push([[[x, y, `${Math.round(q)} waiting${dropped ? `, ${dropped} dropped` : ''}`], [x, y, dropped ? `${dropped} dropped` : `${Math.round(q)} queued`], [x, y, dropped ? `−${dropped}` : `${Math.round(q)}`]], { anchor: 'start', fill: dropped || q > 40 ? 'var(--red)' : 'var(--ink)' }]);
      else if (r.sp < 1) repTags.push([[[x, y, 'old, half speed'], [x, y, 'half speed']], { anchor: 'start', fill: 'var(--mute)' }]);
    });
    if (v.cache) { items.push({ d: 7.3 + 4.0, g: I.block(7.3, 3.2, 0, 0.8, 0.8, 0.45, '#3a9e98', { label: 'Cache' }) }); reg(I.P(7.7, 3.6, 0.45), 'Cache'); }
    else items.push({ d: 7.3 + 3.2, g: I.tile(7.3, 3.2, 0.8, 0.8, 'none', { stroke: 'var(--mute)', dash: '5 4', sw: 1.5 }) });
    items.push({ d: 10.0 + 3.6 + 0.8, g: cylinder(I, 10.0, 3.6, 0.78, 1.0, now.u ? heat(u.db || 0) : '#5a7ec8', { label: 'Database' }) });
    reg(I.P(10.0, 3.6, 1.0), 'Database');
    if (v.mix) { items.push({ d: 7.6 + 6.6, g: I.block(7.6, 5.7, 0, 1.0, 0.9, 0.6, now.slow ? BAD : '#e07a5f', { label: 'Payments' }) }); reg(I.P(8.1, 6.15, 0.6), 'Payments'); }
    items.sort((a, b) => a.d - b.d).forEach((it) => { g += it.g; });
    const ul = I.P(0.75, 3.0, 1.15);
    put([[ul[0], ul[1] - 4, 'Users']], { size: 15 });
    if (bn && bn !== 'pay') {
      const bp = bn === 'db' ? I.P(10.0, 3.6, 1.0) : I.P(5.4, repY(+bn.slice(1)) + 0.375, 0.85);
      put([[bp[0], bp[1] - 0.32 * sc - 10, 'bottleneck'], [bp[0], bp[1] - 0.32 * sc - 28, 'bottleneck']], { fill: 'var(--red)', size: 14 });
    }
    const at = (x, y, texts, o) => { const q = I.P(x, y); put(texts.map((t) => [q[0], q[1], t]), o); };
    at(1.35, 5.15, [`${Math.round(now.arr ?? demand(v, v.t))} req/s`]);
    at(3.35, 4.55, v.lb === 'rr' ? ['round robin'] : ['least connections', 'least conn.']);
    at(7.75, 4.45, v.cache ? [`${pct(v.hit)} hits`] : ['no cache'], { fill: v.cache ? 'var(--ink)' : 'var(--mute)' });
    at(10.35, 4.95, now.u ? [`${pct(Math.min(u.db || 0, 9.99))} busy`] : [`${v.D} reads/s`], { fill: (u.db || 0) > 1 ? 'var(--red)' : 'var(--ink)' });
    if (v.mix) {
      at(8.45, 6.95, now.slow ? (bn === 'pay' ? ['bottleneck: 4 s a call', 'bottleneck'] : ['4 s a call!']) : ['80 ms a call'], { fill: now.slow ? 'var(--red)' : 'var(--ink)' });
      const b = I.P(6.75, 4.85, 0.1), col = !v.breaker ? 'var(--mute)' : v.br === 'open' ? 'var(--red)' : v.br === 'half' ? '#a86d00' : 'var(--good)';
      put([[b[0] - 10, b[1] + 4, v.breaker ? `breaker ${v.br === 'half' ? 'half-open' : v.br}` : 'no breaker']], { anchor: 'end', fill: col });
    }
    repTags.forEach(([c, o]) => put(c, o));
    g += tags.join('') + move(PA.g, pad) + `<g transform="translate(${f1(lay.xB)},${f1(lay.yB)})">${PB.g}</g>`;
    if (PC) g += `<g transform="translate(${f1(lay.xC)},${f1(lay.yC)})">${PC.g}</g>`;
    return { svg: g, h: Math.ceil(lay.h) };
  }
  function svcNarrow(ctx, s) {
    const v = s.svc, W = ctx.w, pad = 12, fw = W - 2 * pad, now = v.now || {}, u = now.u || {}, n = v.reps.length;
    let y = pad, g = '';
    const down = () => { g += NX.arrow(W / 2, y + 2, W / 2, y + 14, { head: 8, width: 2, color: 'var(--mute)' }); y += 18; };
    g += NX.sheet(pad, y, fw, 40, { fill: 'var(--tint)' }) + L(pad + 14, y + 26, 'Users', { anchor: 'start', weight: 800, halo: false }) + L(W - pad - 14, y + 26, `${Math.round(now.arr ?? demand(v, v.t))} req/s`, { anchor: 'end', weight: 800, halo: false });
    y += 40; down();
    g += NX.sheet(pad, y, fw, 40, { fill: '#8e6cc2' }) + L(pad + 14, y + 26, 'Balancer', { anchor: 'start', weight: 800, halo: false, fill: '#fff' }) + L(W - pad - 14, y + 26, v.lb === 'rr' ? 'round robin' : 'least connections', { anchor: 'end', halo: false, fill: '#fff' });
    y += 40; down();
    // every replica slot is reserved (spare ones dashed) so the stage keeps its height as replicas come and go
    const cols = fw < 340 ? 2 : 3, cw = (fw - (cols - 1) * 8) / cols, slots = v.levers.includes('reps') ? 6 : n;
    for (let k = n; k < slots; k++) { const cx = pad + (k % cols) * (cw + 8), cy = y + Math.floor(k / cols) * 66; g += NX.sheet(cx, cy, cw, 58, { fill: 'none', stroke: 'var(--line)', dash: '5 4', shadow: false }) + L(cx + cw / 2, cy + 34, 'spare slot', { halo: false, fill: 'var(--mute)', weight: 600 }); }
    v.reps.forEach((r, k) => {
      const cx = pad + (k % cols) * (cw + 8), cy = y + Math.floor(k / cols) * 66, uk = u['r' + k] || 0, fill = r.boot ? '#9a9a9a' : now.u ? heat(uk) : OK, tf = NX.onCol(fill);
      g += NX.sheet(cx, cy, cw, 58, { fill, stroke: now.bn === 'r' + k ? BAD : '', sw: 3 }) + L(cx + 10, cy + 22, `R${k + 1}`, { anchor: 'start', halo: false, fill: tf, weight: 800 });
      g += L(cx + cw - 10, cy + 22, r.boot ? 'boot' : now.u ? pct(Math.min(uk, 9.99)) : '', { anchor: 'end', halo: false, fill: tf, weight: 800 }) + L(cx + 10, cy + 46, r.q >= 1 ? `${Math.round(r.q)} waiting` : r.sp < 1 ? 'half speed' : 'no queue', { anchor: 'start', halo: false, fill: tf, weight: 600 });
    });
    y += Math.ceil(slots / cols) * 66 - 8; down();
    const hw = (fw - 8) / 2, dbf = now.u ? heat(u.db || 0) : '#5a7ec8';
    g += NX.sheet(pad, y, hw, 50, { fill: v.cache ? '#3a9e98' : 'var(--tint)', dash: v.cache ? '' : '5 4', stroke: v.cache ? '' : 'var(--mute)' }) + L(pad + hw / 2, y + 21, 'Cache', { halo: false, weight: 800, fill: v.cache ? '#fff' : 'var(--mute)' }) + L(pad + hw / 2, y + 40, v.cache ? `${pct(v.hit)} hits` : 'off', { halo: false, fill: v.cache ? '#fff' : 'var(--mute)' });
    g += NX.sheet(pad + hw + 8, y, hw, 50, { fill: dbf, stroke: now.bn === 'db' ? BAD : '', sw: 3 }) + L(pad + hw * 1.5 + 8, y + 21, 'Database', { halo: false, weight: 800, fill: NX.onCol(dbf) }) + L(pad + hw * 1.5 + 8, y + 40, now.u ? `${pct(Math.min(u.db || 0, 9.99))} busy` : `${v.D} reads/s`, { halo: false, fill: NX.onCol(dbf) });
    y += 50;
    if (v.mix) { y += 10; const pf = now.slow ? BAD : '#e07a5f'; g += NX.sheet(pad, y, fw, 40, { fill: pf, stroke: now.bn === 'pay' ? 'var(--ink)' : '', sw: 3 }) + L(pad + 14, y + 26, now.slow ? 'Payments: 4 s a call' : 'Payments: 80 ms', { anchor: 'start', halo: false, weight: 800, fill: '#fff' }) + L(W - pad - 14, y + 26, v.breaker ? `breaker ${v.br === 'half' ? 'half' : v.br}` : 'no breaker', { anchor: 'end', halo: false, fill: '#fff', weight: 800 }); y += 40; }
    const bnShort = now.bn === 'db' ? 'database' : now.bn === 'pay' ? 'payments' : now.bn ? `R${+now.bn.slice(1) + 1}${v.reps[+now.bn.slice(1)] && v.reps[+now.bn.slice(1)].sp < 1 ? ' (old)' : ''}` : '';
    if (bnShort) g += L(W / 2, y + 22, `bottleneck: ${bnShort}`, { fill: 'var(--red)', weight: 800 });
    y += 38;
    const parts = [chartsPanel(pad, 0, fw, s), s.level === 5 && s.mode === 'challenge' ? breakerPanel(pad, 0, fw, s) : capPanel(pad, 0, fw, s)];
    if (s.mode === 'sandbox') parts.push(breakerPanel(pad, 0, fw, s));
    parts.forEach((P2) => { g += move(P2.g, y); y += P2.h + 14; });
    return { svg: g, h: Math.ceil(y + pad - 14) };
  }
  function svcControls(s) {
    const v = s.svc, has = (k) => v.levers.includes(k), n = v.reps.length;
    let c = '';
    if (has('reps')) c += `<h4>Replicas: ${n} at $${SV.rep}/h each</h4>` + btn('rep', 'Remove one', { p: { d: -1 }, off: n <= 1 }) + btn('rep', 'Add one', { p: { d: 1 }, off: n >= 6 });
    if (has('lb')) c += '<h4>Load balancer</h4>' + btn('lb', 'Round robin', { p: { value: 'rr' }, pressed: v.lb === 'rr' }) + btn('lb', 'Least connections', { p: { value: 'lc' }, pressed: v.lb === 'lc' });
    if (has('cache')) c += `<h4>Cache in front of the database ($${SV.cache}/h)</h4>` + btn('cache', v.cache ? 'Cache: on' : 'Cache: off', { pressed: v.cache });
    if (has('breaker')) c += '<h4>Calls to payments</h4>' + btn('breaker', 'Circuit breaker', { pressed: v.breaker }) + btn('retries', 'Retry once on timeout', { pressed: v.retries }) + btn('idem', 'Idempotency key', { pressed: v.idem });
    if (has('traffic')) c += `<h4>Normal traffic: ${v.base} requests a second</h4><input type="range" min="40" max="160" step="10" value="${v.base}" data-a="traffic" aria-label="Normal traffic in requests a second">` + btn('spike', 'Send a wave', { off: v.wave >= 0 }) + btn('slowpay', 'Slow payments', { pressed: v.slowOn });
    return c;
  }

  NX.registerSim({
    id: ID, title: 'Pipeline Architect', engine,
    howto: {
      tap: 'Pipeline levels: tap a stage on the belt to select it, then move it earlier or later, or add a stage from the panel. Service levels: add replicas, pick the load balancer, switch the cache. Then press Run.',
      win: 'Meet the goal while commits or traffic flow: no bug reaches users, or latency and errors stay under the limits.',
      levels: [{ tap: 'Each check catches one kind of bug. Select a stage on the belt and move it, or add a missing check, so every bug is stopped before Deploy. Then press Run.', win: 'All six commits ship and no bug reaches users.' }, {}, {}, {}, {}, {}],
      terms: [['stage', 'one step of the pipeline: build, a test, a scan or deploy'], ['canary', 'a release sent to a few users first, to watch for errors'], ['p95', 'the latency 95 in 100 requests beat'], ['idempotency key', 'an ID that lets a repeated request be recognised and done only once']],
    },
    sandbox: 'Free play. Build any pipeline and watch random commits ride it, or switch to the service and push traffic, slow payments and every lever.',
    view: {
      tickMs: 650,
      render(ctx, s) {
        const narrow = ctx.narrow, pipe = s.part === 'pipe';
        const out = pipe ? (narrow ? pipeNarrow(ctx, s) : pipeIso(ctx, s)) : narrow ? svcNarrow(ctx, s) : svcIso(ctx, s);
        let controls = s.mode === 'sandbox' ? '<h4>Part</h4>' + btn('part', 'Pipeline', { p: { value: 'pipe' }, pressed: pipe }) + btn('part', 'Service', { p: { value: 'svc' }, pressed: !pipe }) : '';
        controls += pipe ? pipeControls(s) : svcControls(s);
        let stats;
        if (pipe) {
          const p = s.pipe;
          stats = [{ label: 'minutes from commit to users', value: leadTime(p) }, { label: 'healthy commits live', value: p.shipped + (s.mode === 'challenge' ? ` / ${p.clean}` : '') }, { label: 'bugs stopped', value: p.caught + p.rolled }, { label: 'bugs that reached users', value: p.escaped }];
        } else {
          const v = s.svc, T = v.tot, p95 = histP95(T.hist);
          stats = [{ label: v.target ? `p95 so far (target ${v.target} ms)` : 'p95 so far', value: T.n ? `${p95} ms` : '–' },
            v.browseErr != null ? { label: `browse errors (limit ${pct(v.browseErr)})`, value: T.bn ? `${r1((100 * T.be) / T.bn)}%` : '–' } : { label: `errors${v.maxErr < 1 ? ` (limit ${pct(v.maxErr)})` : ''}`, value: T.n ? `${r1((100 * T.err) / T.n)}%` : '–' },
            { label: `cost per hour (budget $${v.budget})`, value: `$${cost(v)}` },
            v.mix ? { label: 'customers charged twice', value: Math.round(T.dup) } : { label: 'cache hit ratio', value: v.cache ? pct(v.hit) : 'off' }];
        }
        const fresh = pipe ? s.pipe.t === 0 : s.svc.t === 0;
        const say = s.msg && !(fresh && !s.msg) ? s.msg : s.mode === 'challenge' ? INTRO[s.level] : pipe ? 'Commits arrive every 3 minutes with random bugs. Add, order and remove gates, then press Run.' : 'Requests flow from users to the balancer, replicas, cache and database. Press Run, then send a wave or slow payments down.';
        return { svg: out.svg, h: out.h, controls, say, stats };
      },
    },
  });
})(typeof window !== 'undefined' ? window : globalThis);

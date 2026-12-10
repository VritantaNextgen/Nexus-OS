/* Outage Drill (island swe, System Design Studio). An incident simulator over a small service graph:
   users -> gateway -> API servers (a pool of 100 worker threads) -> database (primary + standby),
   recommendations (optional: a page still renders without them) and payments.
   The mechanism: every request holds a thread for its own work plus every dependency call it waits on, so
   the pool serves at most threads / hold-time requests a second (Little's law). A slow dependency stretches
   the hold time and exhausts the pool; retries multiply load on a dependency that is already struggling; a
   circuit breaker fails calls fast when most of them fail; a bulkhead caps how many threads one dependency
   may tie up; health checks promote a standby database; rate limits and load shedding keep the core
   (checkout) fast when demand exceeds capacity. One tick is one second. Engine: pure, plain JSON. */
(function (root) {
  'use strict';
  const ID = 'outage-drill';
  const clone = (s) => JSON.parse(JSON.stringify(s));
  const r1 = (v) => Math.round(v * 10) / 10, r2 = (v) => Math.round(v * 100) / 100, r3 = (v) => Math.round(v * 1000) / 1000;
  const POOL = 100, DBCAP_N = 1500, PROMO = 2, RESYNC = 40, RL = 20, SHED_AT = 0.85, PROBES = 10;
  const TOS = [250, 1000, 3000, 10000], COOLS = [2, 5, 30], BHS = [0, 10, 25, 50], THRS = [1, 3, 10];
  const EDGE = [50, 100, 150, 200, 300, 400, 500, 700, 1000, 1500, 2000, 3000, 5000, 10000, 1e9];
  const between = (t, a, b) => t >= a && t < b;
  /** Mean queueing delay for c parallel servers each taking h seconds at utilisation rho (Sakasegawa's M/M/c approximation). */
  const waitQ = (h, rho, c) => (rho <= 0 ? 0 : (h * rho ** (Math.sqrt(2 * (c + 1)) - 1)) / (c * (1 - Math.min(0.97, rho))));

  /* Each level: traffic (browse b, checkout c, scraper x as functions of t), the recommendations service over
     time (base latency in s, capacity in calls/s, down = calls hang), database events, SLO and levers. */
  const LEVELS = [
    { title: 'Slow dependency', T: 40, slo: { scope: 'all', err: 0.02, p95: 800 },
      goal: 'From second 5 recommendations slow down, reaching 3 s a call. Keep errors under 2% and p95 under 800 ms.',
      b: () => 150, c: () => 20, recs: (t) => (t >= 5 ? { lat: [0.3, 0.8, 1.5][t - 5] || 3, cap: 1200 } : null), tr: 10000, ar: 0, cr: 0, levers: ['timeout'] },
    { title: 'Retry storm', T: 40, slo: { scope: 'all', err: 0.02, p95: 800 }, spike: true,
      goal: 'At second 5 recommendations lose most of their capacity. Every layer retries. Keep errors under 2% and p95 under 800 ms.',
      b: () => 300, c: () => 30, recs: (t) => (t >= 5 ? { lat: 0.05, cap: 250 } : null), tr: 250, ar: 3, cr: 2, levers: ['retries', 'timeout'] },
    { title: 'Circuit breaker', T: 50, slo: { scope: 'all', err: 0.02, p95: 800 }, recover: 25, back: 10,
      goal: 'Recommendations go dark from second 5 to 25. Keep errors under 2%, p95 under 800 ms, and show recommendations again within 10 s of their recovery.',
      b: () => 400, c: () => 40, recs: (t) => (between(t, 5, 25) ? { lat: 0.05, cap: 1200, down: 1 } : null), tr: 250, ar: 0, cr: 0, levers: ['breaker'] },
    { title: 'Bulkhead', T: 40, slo: { scope: 'checkout', err: 0.01, p95: 500 },
      goal: 'Recommendations turn sluggish (0.8 s a call, never failing) at second 5. Keep checkout errors under 1% and checkout p95 under 500 ms.',
      b: () => 300, c: () => 60, recs: (t) => (t >= 5 ? { lat: 0.8, cap: 1200 } : null), tr: 1000, ar: 0, cr: 0, breaker: true, levers: ['bulkhead', 'breaker'] },
    { title: 'Database failover', T: 60, slo: { scope: 'all', err: 0.1, p95: 800 }, blip: 6, crash: 30,
      goal: 'The primary database will blip for 1 s at second 6 and die for good at second 30. Keep errors this minute under 10%.',
      b: () => 200, c: () => 40, recs: () => null, tr: 250, ar: 0, cr: 0, levers: ['standby', 'failover', 'checks'] },
    { title: 'Protect the core', T: 50, slo: { scope: 'checkout', err: 0.01, p95: 500 }, spike: true, dbcap: 800, shedMax: 0.25,
      goal: 'From second 10 to 40 browsing more than doubles and a scraper adds 500 requests a second. Keep checkout errors under 1% and p95 under 500 ms, turning away at most 25% of real shoppers.',
      b: (t) => (between(t, 10, 40) ? 700 : 300), c: () => 60, x: (t) => (between(t, 10, 40) ? 500 : 0), recs: () => null, tr: 250, ar: 0, cr: 0, levers: ['ratelimit', 'shed'] },
  ];
  const SAND = { T: 0, slo: null, tr: 1000, ar: 1, cr: 1, levers: ['timeout', 'retries', 'breaker', 'bulkhead', 'standby', 'failover', 'checks', 'ratelimit', 'shed', 'traffic', 'incidents'] };
  const lv = (s) => (s.mode === 'challenge' ? LEVELS[s.level] : SAND);
  const RECS0 = { lat: 0.05, cap: 1200, down: 0 };

  function recsNow(s) {
    const L = lv(s);
    if (s.mode === 'challenge') return { ...RECS0, ...(L.recs(s.t) || {}) };
    return { lat: s.inc.slow ? 3 : 0.05, cap: s.inc.weak ? 250 : 1200, down: s.inc.dark ? 1 : 0 };
  }
  const demand = (s, t) => {
    const L = lv(s);
    if (s.mode === 'challenge') return { b: L.b(t), c: L.c(t), x: L.x ? L.x(t) : 0 };
    return { b: s.base, c: Math.round(s.base / 6), x: s.inc.scraper ? 500 : 0 };
  };
  const dbCap = (s) => (s.mode === 'challenge' && lv(s).dbcap) || (s.mode !== 'challenge' && s.inc.surge ? 800 : DBCAP_N);
  /** Hold times and pool load for given traffic, using the dependency state at the start of a tick. */
  function holds(s, rec, dbUp) {
    const latR = rec.down ? Infinity : rec.lat + s.recq / rec.cap;
    const fails = latR * 1000 > s.tr;
    const per = Math.min(latR, s.tr / 1000), att = fails ? 1 + s.ar : 1, hr = att * per;
    const rho = Math.min(0.95, s.dbRho);
    const dbLat = dbUp ? 0.01 + s.dbq / dbCap(s) + waitQ(0.01, rho, 16) : 0.005;
    return { latR, fails, att, hr, dbLat };
  }
  function project(s) {
    if (!s.now) return 0;
    const n = s.now, rec = recsNow(s), H = holds(s, rec, n.dbUp);
    const callFrac = s.br && s.brk === 'open' ? 0 : 1, fa = s.bh ? Math.min(1, s.bh / Math.max(1e-6, H.hr * (n.Db + n.X) * callFrac)) : 1;
    const hb = 0.02 + H.dbLat + callFrac * fa * H.hr, hc = 0.03 + 2 * H.dbLat + 0.08;
    const X = s.rl ? Math.min(n.X, RL) : n.X;
    let W = (n.Db + X) * hb + n.Dc * hc;
    if (s.shed) W = Math.min(W, Math.max(SHED_AT * POOL, n.Dc * hc));
    return W / POOL;
  }
  const bucket = (ms) => EDGE.findIndex((e) => ms <= e);
  const p95 = (h) => { const tot = h.reduce((a, b) => a + b, 0); if (!tot) return 0; let c = 0; for (let i = 0; i < h.length; i++) { c += h[i]; if (c >= tot * 0.95) return Math.min(EDGE[i], 10000); } return 10000; };

  function tick(n) {
    const L = lv(n);
    n.t++; const t = n.t, notes = [];
    /* ---- the database: blips, crashes, health checks and failover ---- */
    const D = n.db;
    if (D.promo > 0) { D.promo--; if (!D.promo) { D.dead = 0; D.ready = 0; D.resync = RESYNC; D.gen++; notes.push('The standby is now the primary.'); } }
    else if (D.resync > 0 && n.standby) { D.resync--; if (!D.resync) { D.ready = 1; notes.push('A fresh standby has caught up.'); } }
    if (n.mode === 'challenge' && L.crash === t) { D.dead = 1; notes.push('The primary database died.'); }
    if (n.mode !== 'challenge' && n.inc.kill) { D.dead = 1; n.inc.kill = 0; notes.push('The primary database died.'); }
    const blip = n.mode === 'challenge' && L.blip === t;
    const reach = !D.dead && !blip && !D.promo;
    if (!D.promo) D.miss = reach ? 0 : D.miss + 1;
    if (!D.promo && n.standby && n.fo && D.ready && D.miss >= n.thr) {
      D.promo = PROMO; D.ready = 0; D.fails++; if (blip) D.flap++;
      notes.push(`${D.miss} missed health check${D.miss > 1 ? 's' : ''}: promoting the standby (${PROMO} s).`);
    }
    const dbUp = reach && !D.promo;
    if (blip) notes.push('The network to the primary blipped for 1 s.');
    if (!reach && !D.promo) notes.push(`Health check missed (${D.miss} in a row${n.fo && n.standby ? `; failover at ${n.thr}` : ''}).`);
    /* ---- traffic in ---- */
    const dm = demand(n, t), rec = recsNow(n), H = holds(n, rec, dbUp);
    const rb = n.rq.b.reduce((a, b) => a + b, 0), rc = n.rq.c.reduce((a, b) => a + b, 0);
    const Db = dm.b + rb, Dc = dm.c + rc, Xw = dm.x, X = n.rl ? Math.min(Xw, RL) : Xw;
    n.tot.thr = r1(n.tot.thr + (Xw - X));
    /* ---- recommendations: breaker, bulkhead ---- */
    const open = n.br && n.brk === 'open', half = n.br && n.brk === 'half';
    const want = Db + X;
    let callFrac = open ? 0 : 1;
    if (half) callFrac = want > 0 ? Math.min(1, PROBES / want) : 0;
    const fa = n.bh && want > 0 && callFrac > 0 ? Math.min(1, n.bh / Math.max(1e-6, H.hr * want * callFrac)) : 1;
    const hb = 0.02 + H.dbLat + callFrac * fa * H.hr, hc = 0.03 + 2 * H.dbLat + 0.08;
    /* ---- the pool: shed browse first if asked, then serve what the threads allow ---- */
    let Db2 = Db, X2 = X, shed = 0;
    const W0 = (Db + X) * hb + Dc * hc;
    const capD = dbCap(n), dbLoad0 = Db + X + 2 * Dc;
    if (n.shed && (W0 > SHED_AT * POOL || (dbUp && dbLoad0 > SHED_AT * capD - n.dbq)) && Db + X > 0) {
      // admit checkout first, then as much browsing as both the threads and the database can take at 85%
      const kP = (SHED_AT * POOL - Dc * hc) / ((Db + X) * hb), kD = dbUp ? (SHED_AT * capD - n.dbq - 2 * Dc) / (Db + X) : 1;
      const k = Math.max(0, Math.min(1, kP, kD));
      shed = Db * (1 - k); Db2 = Db * k; X2 = X * k;
    }
    const W = Db2 * hb + X2 * hb + Dc * hc, u = W / POOL, f = u > 1 ? 1 / u : 1;
    const Sb = Db2 * f, Sx = X2 * f, Sc = Dc * f;
    /* ---- the database serves what reached it ---- */
    const cap = capD, dbLoad = Sb + Sx + 2 * Sc;
    let dbFailFrac = 0;
    if (dbUp) {
      let q = n.dbq + dbLoad - cap; q = Math.max(0, q);
      const over = Math.max(0, q - 2 * cap); q -= over; dbFailFrac = dbLoad > 0 ? over / dbLoad : 0;
      n.dbq = r1(q); n.dbRho = r2(Math.min(0.95, dbLoad / cap));
    } else { dbFailFrac = 1; n.dbq = 0; n.dbRho = 0; }
    /* ---- recommendations serve (or time out on) the calls that were made ---- */
    const calls = (Sb + Sx) * callFrac * fa, load = calls * H.att;
    const rcap = rec.cap;
    n.recq = r1(Math.max(0, Math.min(rcap * 20, n.recq + load - rcap)));
    const failed = H.fails ? calls : 0;
    n.tot.calls = r1(n.tot.calls + load);
    /* ---- the breaker learns from the calls it saw ---- */
    if (n.br) {
      if (n.brk === 'closed') { if (calls >= 10 && failed / calls >= 0.5) { n.brk = 'open'; n.brT = n.cool; n.trips++; notes.push(`Most recommendation calls failed: the breaker opened for ${n.cool} s.`); } }
      else if (n.brk === 'open') { n.brT--; if (n.brT <= 0) { n.brk = 'half'; notes.push('Breaker half-open: letting a few test calls through.'); } }
      else if (n.brk === 'half') { if (calls > 0 && failed / calls < 0.5) { n.brk = 'closed'; notes.push('Test calls succeeded: the breaker closed again.'); } else if (calls > 0) { n.brk = 'open'; n.brT = n.cool; notes.push('Test calls failed: the breaker opened again.'); } }
    }
    /* ---- outcomes ---- */
    const okRecs = H.fails ? 0 : callFrac * fa;
    const degB = Sb * (1 - dbFailFrac) * (1 - okRecs);
    const Eb = (Db - Sb) + Sb * dbFailFrac, Ec = (Dc - Sc) + Sc * dbFailFrac;
    const rho = Math.min(0.95, u), wait = u > 1 ? 1 : 0;
    const latB = 1000 * (hb + wait + (u <= 1 ? waitQ(hb, rho, POOL) : 0)), latC = 1000 * (hc + wait + (u <= 1 ? waitQ(hc, rho, POOL) : 0));
    const okB = Sb * (1 - dbFailFrac), okC = Sc * (1 - dbFailFrac);
    const T = n.tot;
    T.nb = r1(T.nb + Db); T.nc = r1(T.nc + Dc); T.eb = r1(T.eb + Eb); T.ec = r1(T.ec + Ec); T.deg = r1(T.deg + degB); T.shed = r1(T.shed + shed);
    T.hb[bucket(latB)] = r1(T.hb[bucket(latB)] + okB); T.hc[bucket(latC)] = r1(T.hc[bucket(latC)] + okC);
    /* client retries: failed user requests come back next second, up to cr times */
    const eB = Db > 0 ? Eb / Db : 0, eC = Dc > 0 ? Ec / Dc : 0, nb = [], nc = [];
    for (let k = 0; k < n.cr; k++) { nb.push(r1((k === 0 ? dm.b : n.rq.b[k - 1] || 0) * eB)); nc.push(r1((k === 0 ? dm.c : n.rq.c[k - 1] || 0) * eC)); }
    n.rq = { b: nb, c: nc };
    /* the main cause of trouble this second */
    let cause = '';
    if (!dbUp) cause = D.promo ? 'promo' : 'dbdown';
    else if (u > 1) {
      // blame whatever the threads spent most of their time waiting on
      const tDb = (Db2 + X2) * H.dbLat + Dc * 2 * H.dbLat, tRec = (Db2 + X2) * callFrac * fa * H.hr;
      cause = tDb > 0.4 * W ? 'db' : tRec > 0.4 * W ? (H.att > 1 || n.cr ? 'storm' : 'recs') : 'pool';
    }
    else if (dbFailFrac > 0) cause = 'db';
    if (cause && Eb + Ec > 0) n.cause[cause] = r1((n.cause[cause] || 0) + Eb + Ec);
    // restored recommendations after a recovery
    if (L.recover && t >= L.recover && n.backAt < 0 && okRecs > 0.5) n.backAt = t;
    const errNow = (Eb + Ec) / Math.max(1, Db + Dc);
    const push = (k, v) => { n.h[k].push(v); if (n.h[k].length > 40) n.h[k].shift(); };
    push('u', r2(Math.min(u, 9.99))); push('e', r3(errNow)); push('p', Math.round(latC));
    n.now = { Db: r1(Db), Dc: r1(Dc), X: r1(Xw), Xa: r1(X), u: r2(u), hb: r3(hb), hc: r3(hc), latR: H.latR === Infinity ? -1 : r2(H.latR), att: H.att, fails: H.fails ? 1 : 0, calls: r1(calls), load: r1(load), callFrac: r2(callFrac), fa: r2(fa), dbUp: dbUp ? 1 : 0, dbLat: r3(H.dbLat), shed: r1(shed), eb: r1(Eb), ec: r1(Ec), deg: r1(degB), latB: Math.round(latB), latC: Math.round(latC), cause, retryIn: r1(rb + rc), sb: r1(Sb), sc: r1(Sc), sx: r1(Sx) };
    let msg = `Second ${t}: ${Math.round(Db + Dc + Xw)} requests in${rb + rc >= 1 ? ` (${Math.round(rb + rc)} are browser retries)` : ''}, threads ${Math.round(Math.min(u, 9.99) * 100)}% busy, ${r1(100 * errNow)}% failed.`;
    if (u > 1) msg += ` The pool needs ${Math.round(W)} thread-seconds but has ${POOL}: each page holds a thread ${Math.round(hb * 1000)} ms.`;
    if (H.fails && callFrac > 0 && H.att > 1) msg += ` Every failing recommendation call is tried ${H.att} times.`;
    n.msg = msg + (notes.length ? ' ' + notes.join(' ') : '');
  }

  function create({ mode = 'sandbox', level = 0, seed = 7 } = {}) {
    const sb = mode !== 'challenge', li = sb ? 0 : Math.max(0, Math.min(LEVELS.length - 1, level | 0)), L = sb ? SAND : LEVELS[li];
    return {
      mode: sb ? 'sandbox' : 'challenge', level: li, seed, t: 0, levers: L.levers.slice(),
      tr: L.tr, ar: L.ar, cr: L.cr, br: false, brk: 'closed', brT: 0, trips: 0, cool: 5, bh: 0,
      standby: false, fo: false, thr: 3, rl: false, shed: false, base: 200, inc: { slow: 0, weak: 0, dark: 0, scraper: 0, surge: 0, kill: 0 },
      db: { dead: 0, miss: 0, promo: 0, ready: 0, resync: 0, fails: 0, flap: 0, gen: 0 }, dbq: 0, dbRho: 0, recq: 0, rq: { b: [], c: [] },
      tot: { nb: 0, nc: 0, eb: 0, ec: 0, deg: 0, shed: 0, thr: 0, calls: 0, hb: EDGE.map(() => 0), hc: EDGE.map(() => 0) },
      cause: {}, backAt: -1, h: { u: [], e: [], p: [] }, now: null, msg: '',
    };
  }
  const has = (s, k) => s.levers.includes(k);
  function apply(s, a) {
    if (!a || engine.status(s).phase !== 'playing') return s;
    if (a.type === 'tick') { if (s.mode === 'challenge' && s.t >= LEVELS[s.level].T) return s; const n = clone(s); tick(n); return n; }
    const n = clone(s), v = a.value;
    switch (a.type) {
      case 'timeout': if (!has(s, 'timeout') || !TOS.includes(+v) || +v === s.tr) return s; n.tr = +v; n.msg = +v >= 10000 ? 'No timeout of our own: a call waits as long as the dependency takes (up to 10 s), holding its thread the whole time.' : `Timeout ${+v} ms: a call that takes longer is abandoned and its thread freed. The page renders without that part.`; return n;
      case 'ar': if (!has(s, 'retries') || ![0, 1, 2, 3].includes(+v) || +v === s.ar) return s; n.ar = +v; n.msg = +v ? `The API now tries a failing recommendation call ${+v + 1} times: that is ${+v + 1}× the load on a struggling service.` : 'The API no longer retries recommendation calls.'; return n;
      case 'cr': if (!has(s, 'retries') || ![0, 1, 2].includes(+v) || +v === s.cr) return s; n.cr = +v; n.rq = { b: n.rq.b.slice(0, +v), c: n.rq.c.slice(0, +v) }; n.msg = +v ? `Browsers re-send a failed page up to ${+v} more time${+v > 1 ? 's' : ''}. Retries stack: browser tries × API tries.` : 'Browsers show the error instead of re-sending.'; return n;
      case 'breaker': if (!has(s, 'breaker')) return s; n.br = !n.br; n.brk = 'closed'; n.brT = 0; n.msg = n.br ? `Circuit breaker on recommendations: if half of the calls in a second fail, it opens and fails them instantly for ${n.cool} s, then lets ${PROBES} test calls through (half-open).` : 'Breaker removed: every page calls recommendations however badly they are doing.'; return n;
      case 'cool': if (!has(s, 'breaker') || !COOLS.includes(+v) || +v === s.cool) return s; n.cool = +v; n.msg = `The breaker will stay open ${+v} s before testing again.`; return n;
      case 'bulkhead': if (!has(s, 'bulkhead') || !BHS.includes(+v) || +v === s.bh) return s; n.bh = +v; n.msg = +v ? `Bulkhead: at most ${+v} of the ${POOL} threads may wait on recommendations at once; other pages skip them.` : 'No bulkhead: recommendations may tie up every thread.'; return n;
      case 'standby': if (!has(s, 'standby')) return s; n.standby = !n.standby; n.db.ready = n.standby && !n.db.resync ? 1 : 0; n.msg = n.standby ? 'A standby database now follows the primary, ready to take over.' : 'No standby: if the primary dies, so does the site.'; return n;
      case 'failover': if (!has(s, 'failover')) return s; n.fo = !n.fo; n.msg = n.fo ? `Automatic failover: after ${n.thr} missed health check${n.thr > 1 ? 's' : ''} (one a second) the standby is promoted, which takes ${PROMO} s.` : 'Failover is manual: nobody promotes the standby during this drill.'; return n;
      case 'checks': if (!has(s, 'checks') || !THRS.includes(+v) || +v === s.thr) return s; n.thr = +v; n.msg = `Fail over after ${+v} missed health check${+v > 1 ? 's' : ''}. Fewer reacts faster but also to a short blip.`; return n;
      case 'ratelimit': if (!has(s, 'ratelimit')) return s; n.rl = !n.rl; n.msg = n.rl ? `Rate limit at the gateway: each client gets a token bucket of ${RL} requests a second; extra requests get "429, slow down" without touching a thread.` : 'Rate limit off: any client may send as much as it likes.'; return n;
      case 'shed': if (!has(s, 'shed')) return s; n.shed = !n.shed; n.msg = n.shed ? `Load shedding: when threads would pass ${SHED_AT * 100}% busy, the gateway turns away browsing (fast "try again") so checkout always finds a thread.` : 'Load shedding off: everyone waits in the same line.'; return n;
      case 'traffic': { if (!has(s, 'traffic')) return s; const x = Math.max(50, Math.min(600, Math.round((+v || 0) / 50) * 50)); if (x === s.base) return s; n.base = x; n.msg = `Traffic set to ${x} pages a second (and ${Math.round(x / 6)} checkouts).`; return n; }
      case 'inc': { if (!has(s, 'incidents') || !['slow', 'weak', 'dark', 'scraper', 'surge', 'kill'].includes(v)) return s; if (v === 'kill') { if (s.db.dead) return s; n.inc.kill = 1; n.msg = 'The primary database will die next second.'; return n; } n.inc[v] = n.inc[v] ? 0 : 1; n.msg = { slow: 'Recommendations now take 3 s a call.', weak: 'Recommendations lost most of their capacity (250 calls a second).', dark: 'Recommendations are down: calls hang until they time out.', scraper: 'A scraper is sending 500 requests a second.', surge: 'The database is under pressure: its capacity is 800 queries a second.' }[v] + (n.inc[v] ? '' : ' (incident over)'); if (!n.inc[v]) n.msg = 'That incident is over.'; return n; }
      default: return s;
    }
  }
  function actions(s) {
    const A = [{ type: 'tick' }];
    if (has(s, 'timeout')) TOS.forEach((v) => { if (v !== s.tr) A.push({ type: 'timeout', value: v }); });
    if (has(s, 'retries')) { [0, 1, 3].forEach((v) => { if (v !== s.ar) A.push({ type: 'ar', value: v }); }); [0, 2].forEach((v) => { if (v !== s.cr) A.push({ type: 'cr', value: v }); }); }
    if (has(s, 'breaker')) { A.push({ type: 'breaker' }); COOLS.forEach((v) => { if (v !== s.cool) A.push({ type: 'cool', value: v }); }); }
    if (has(s, 'bulkhead')) BHS.forEach((v) => { if (v !== s.bh) A.push({ type: 'bulkhead', value: v }); });
    if (has(s, 'standby')) A.push({ type: 'standby' });
    if (has(s, 'failover')) A.push({ type: 'failover' });
    if (has(s, 'checks')) THRS.forEach((v) => { if (v !== s.thr) A.push({ type: 'checks', value: v }); });
    if (has(s, 'ratelimit')) A.push({ type: 'ratelimit' });
    if (has(s, 'shed')) A.push({ type: 'shed' });
    if (has(s, 'traffic')) [100, 300, 500].forEach((v) => { if (v !== s.base) A.push({ type: 'traffic', value: v }); });
    if (has(s, 'incidents')) ['slow', 'weak', 'dark', 'scraper', 'surge'].forEach((v) => A.push({ type: 'inc', value: v })), s.db.dead || A.push({ type: 'inc', value: 'kill' });
    return A;
  }

  /* SLO bookkeeping */
  const inScope = (s) => { const L = lv(s), T = s.tot, chk = L.slo && L.slo.scope === 'checkout'; return { n: chk ? T.nc : T.nb + T.nc, e: chk ? T.ec : T.eb + T.ec, h: chk ? T.hc : T.hb.map((v, i) => v + T.hc[i]) }; };
  const planned = (s) => { const L = lv(s); if (!L.slo) return 0; let n = 0; for (let t = 1; t <= L.T; t++) n += L.slo.scope === 'checkout' ? L.c(t) : L.b(t) + L.c(t); return n; };
  const budget = (s) => { const L = lv(s); return L.slo ? L.slo.err * planned(s) : 0; };
  function why(s, head) {
    const L = lv(s), c = s.cause; let top = '', m = 0; Object.keys(c).forEach((k) => { if (c[k] > m) { m = c[k]; top = k; } });
    if (s.db.flap) return `${head}: one missed health check during a 1 s blip promoted the standby, and when the primary really died the replacement standby was still catching up. Wait for 3 misses`;
    if (top === 'dbdown') return `${head}: the database was down and ${!s.standby ? 'there was no standby to take over' : !s.fo ? 'nobody promoted the standby' : `failover waited for ${s.thr} missed checks`}. ${!s.standby ? 'Add a standby and automatic failover' : !s.fo ? 'Turn on automatic failover' : 'Fail over after fewer misses'}`;
    if (top === 'storm') return `${head}: retries multiplied the load (${1 + s.ar} API tries × ${1 + s.cr} browser tries = up to ${(1 + s.ar) * (1 + s.cr)}× per page) on a dependency that was already overloaded. Retry at one layer at most`;
    if (top === 'recs') return s.level === 3 && s.mode === 'challenge' ? `${head}: slow recommendation calls held every thread, so checkout had none. A bulkhead caps the threads one dependency may hold` : `${head}: threads sat waiting on recommendations ${s.tr >= 1000 ? `for up to ${s.tr / 1000} s each` : 'until each timeout'}. ${s.tr > 250 ? 'A short timeout frees them' : 'A circuit breaker stops calling a dependency that keeps failing'}`;
    if (top === 'db') return `${head}: the database was overloaded, so every request held its thread waiting on it. ${!s.rl ? 'Rate-limit the scraper' : 'Shed browsing so checkout gets through'}`;
    if (top === 'pool') return `${head}: there were more requests than threads could serve. ${!s.rl ? 'Rate-limit the scraper' : 'Shed browsing so checkout gets through'}`;
    return `${head}: over the target`;
  }
  function status(s) {
    if (s.mode !== 'challenge') return { phase: 'playing' };
    const L = LEVELS[s.level], S = inScope(s), B = budget(s), scope = L.slo.scope === 'checkout' ? 'checkout ' : '';
    if (S.e > B) return { phase: 'lost', reason: why(s, `the ${scope}error budget (${Math.round(L.slo.err * 100)}% of the drill's requests) ran out at second ${s.t}`) };
    if (L.shedMax) { let pb = 0; for (let t = 1; t <= L.T; t++) pb += L.b(t); if (s.tot.shed > L.shedMax * pb) return { phase: 'lost', reason: `you turned away ${Math.round(s.tot.shed)} real shoppers, over the ${Math.round(L.shedMax * 100)}% allowed: ${s.rl ? 'shed less' : 'most of the extra load was one scraper. Rate-limit it per client first, then shed only what is left'}` }; }
    if (L.recover && s.backAt < 0 && s.t >= L.recover + L.back) return { phase: 'lost', reason: `recommendations recovered at second ${L.recover} but stayed hidden: ${s.br ? `a ${s.cool} s open breaker waits too long before testing again. Use a shorter cool-down` : 'the pages never got them back'}` };
    if (s.t < L.T) return { phase: 'playing' };
    const p = p95(S.h);
    if (p > L.slo.p95) return { phase: 'lost', reason: why(s, `${scope}p95 was ${p >= 10000 ? 'over 10 s' : p + ' ms'}, over the ${L.slo.p95} ms target`) };
    const used = B ? S.e / B : 0;
    return { phase: 'won', score: Math.max(10, Math.min(100, Math.round(100 - 60 * used - 20 * (p / L.slo.p95) + 10))) };
  }
  function invariants(s) {
    const e = [], T = s.tot;
    if (T.eb > T.nb + 0.5 || T.ec > T.nc + 0.5) e.push('more errors than requests');
    if (T.deg > T.nb + 0.5) e.push('more degraded pages than pages');
    if (!['closed', 'open', 'half'].includes(s.brk)) e.push('breaker in an unknown state');
    if (s.brk !== 'closed' && !s.br) e.push('breaker state without a breaker');
    if (s.db.promo < 0 || s.db.promo > PROMO || s.db.resync < 0) e.push('failover timer out of range');
    if (s.recq < 0 || s.dbq < 0) e.push('negative backlog');
    if (s.rq.b.length > s.cr || s.rq.c.length > s.cr) e.push('more retry waves than allowed');
    if (s.mode === 'challenge' && s.t > LEVELS[s.level].T) e.push('ran past the end of the drill');
    return e;
  }
  function telemetry(prev, next, a) {
    const ev = [];
    if (a.type !== 'tick' && prev.now && project(prev) > 1 && project(next) <= 1) ev.push('bottleneck_identified');
    const won = next.mode === 'challenge' && status(next).phase === 'won' && status(prev).phase !== 'won';
    if (won) { ev.push('requirement_traced'); if (LEVELS[next.level].spike) ev.push('traffic_spike_survived'); }
    if (a.type === 'tick' && next.db.fails > prev.db.fails && !next.db.flap) ev.push('rollback_executed');
    return [...new Set(ev)];
  }
  const T = (k) => Array.from({ length: k }, () => ({ type: 'tick' }));
  const engine = {
    id: ID, domain: 'swe', realtime: true, levels: LEVELS, create, actions, apply, status, invariants, telemetry,
    demo: {
      win: { opts: { mode: 'challenge', level: 0 }, actions: [...T(6), { type: 'timeout', value: 250 }, ...T(34)] },
      loss: { opts: { mode: 'challenge', level: 1 }, actions: T(8) },
    },
  };
  engine._ = { project, p95, inScope, budget, planned, LEVELS };
  if (typeof module !== 'undefined' && module.exports) { module.exports = engine; return; }

  /* ================= view ================= */
  const NX = root.NX;
  const f1 = (v) => (Math.round(v * 10) / 10).toString();
  const L = (x, y, t, o = {}) => NX.label(x, y, t, { size: 13, ...o });
  const BAD = '#c94b5f', OK = '#3a9e98', AMBER = '#f0b43c', BLUE = '#5a7ec8', PURP = '#8e6cc2', TERRA = '#e07a5f', IDLE = 'var(--tint)';
  const rect = (x, y, w, h, fill, o = {}) => `<rect x="${f1(x)}" y="${f1(y)}" width="${f1(Math.max(0, w))}" height="${f1(Math.max(0, h))}" rx="${o.rx ?? 3}" fill="${fill}"${o.extra || ''}/>`;
  const panel = (x, y, w, h, title) => NX.sheet(x, y, w, h) + L(x + 14, y + 25, title, { anchor: 'start', size: 15, weight: 800, halo: false });
  const btn = (a, label, o = {}) => `<button type="button" data-a="${a}"${o.p ? ` data-p='${JSON.stringify(o.p)}'` : ''}${o.pressed != null ? ` aria-pressed="${!!o.pressed}"` : ''}${o.off ? ' disabled' : ''}>${NX.esc(label)}</button>`;
  const move = (svg, x, y) => `<g transform="translate(${f1(x)},${f1(y)})">${svg}</g>`;
  const pct = (x) => `${Math.round(x * 100)}%`;
  const INTRO = [
    'Each page asks recommendations for suggestions and holds a worker thread while it waits. There are 100 threads. Press Run and watch the pool when recommendations slow down.',
    'Timeouts are short now, but the API tries a failing call 4 times and browsers re-send a failed page twice. Press Run and count what reaches recommendations.',
    'Timeouts are short and nobody retries, but 400 pages a second each still wait 250 ms on a dead service. A breaker could stop calling it at all.',
    'Recommendations will answer, just slowly. Nothing fails, so a breaker sees nothing wrong, yet checkout shares the same 100 threads.',
    'One health check runs every second. Choose a standby, automatic failover and how many missed checks should trigger it, then press Run.',
    'Checkout needs threads and database time. A surge and a scraper are about to take both. Decide who gets turned away.',
  ];
  const SAY0 = 'Free play: set traffic, start incidents (slow, weak or dark recommendations, a scraper, a struggling or dead database) and try every defence.';

  /** The pool: 100 cells, each a thread, coloured by what it is waiting on right now. */
  function poolPanel(s, w) {
    const n = s.now, cols = 20, cell = Math.max(9, Math.min(15, Math.floor((w - 28) / cols) - 2)), gap = 2, gw = cols * (cell + gap);
    const rows = 5, top = 52, h = top + rows * (cell + gap) + 64;
    let g = panel(0, 0, w, h, `Worker threads: ${POOL}`);
    let rec = 0, db = 0, own = 0, pay = 0;
    if (n) {
      const busy = Math.min(1, n.u), served = n.sb + n.sx + n.sc, tot = served > 0 ? (n.sb + n.sx) * n.hb + n.sc * n.hc : 0;
      if (tot > 0) {
        const recT = (n.sb + n.sx) * Math.max(0, n.hb - 0.02 - n.dbLat), dbT = (n.sb + n.sx) * n.dbLat + n.sc * 2 * n.dbLat, payT = n.sc * 0.08;
        const k = (POOL * busy) / tot;
        rec = Math.round(recT * k); db = Math.round(dbT * k); pay = Math.round(payT * k); own = Math.max(0, Math.round(POOL * busy) - rec - db - pay);
      }
    }
    const kinds = [];
    for (let i = 0; i < rec; i++) kinds.push(BAD);
    for (let i = 0; i < db; i++) kinds.push(BLUE);
    for (let i = 0; i < pay; i++) kinds.push(TERRA);
    for (let i = 0; i < own; i++) kinds.push(OK);
    const x0 = (w - gw) / 2;
    for (let i = 0; i < POOL; i++) { const c = i % cols, r = Math.floor(i / cols); g += rect(x0 + c * (cell + gap), top + r * (cell + gap), cell, cell, kinds[i] || IDLE, { rx: 2 }); }
    if (s.bh) { const bw = Math.min(s.bh, POOL), r0 = Math.ceil(bw / cols); g += `<rect x="${f1(x0 - 3)}" y="${f1(top - 3)}" width="${f1(Math.min(bw, cols) * (cell + gap) + 4)}" height="${f1(r0 * (cell + gap) + 4)}" rx="4" fill="none" stroke="var(--ink)" stroke-width="2" stroke-dasharray="5 4"/>`; }
    const ly = top + rows * (cell + gap) + 22, items = [['own work', OK], ['database', BLUE], ['recommendations', BAD], ['payments', TERRA]];
    let lx = 14, row = 0;
    items.forEach(([t, c]) => { const iw = 22 + t.length * 7.4 + 12; if (lx + iw > w - 8) { lx = 14; row++; } g += rect(lx, ly - 11 + row * 20, 12, 12, c) + L(lx + 18, ly + row * 20, t, { anchor: 'start', halo: false, weight: 600 }); lx += iw; });
    const over = n && n.u > 1;
    g += L(w - 14, 25, n ? (over ? `needs ${Math.round(n.u * 100)}%` : `${Math.round(n.u * 100)}% busy`) : 'idle', { anchor: 'end', halo: false, weight: 800, fill: over ? 'var(--red)' : 'var(--ink)' });
    return { g, h: h + (row ? 20 : 0) };
  }
  function sloPanel(s, w) {
    const Ld = lv(s);
    if (!Ld.slo) {
      const T = s.tot, h = 120;
      let g = panel(0, 0, w, h, 'So far');
      g += L(14, 58, `pages ${Math.round(T.nb)}, failed ${Math.round(T.eb)} (${T.nb ? f1((100 * T.eb) / T.nb) : 0}%)`, { anchor: 'start', halo: false, weight: 700 });
      g += L(14, 82, `checkouts ${Math.round(T.nc)}, failed ${Math.round(T.ec)}`, { anchor: 'start', halo: false, weight: 700 });
      g += L(14, 106, `pages without recommendations ${Math.round(T.deg)}`, { anchor: 'start', halo: false, fill: 'var(--mute)', weight: 600 });
      return { g, h };
    }
    const S = inScope(s), B = budget(s), used = B ? S.e / B : 0, p = p95(S.h), scope = Ld.slo.scope === 'checkout' ? 'Checkout' : 'All requests';
    const h = 210, bw = w - 28;
    let g = panel(0, 0, w, h, `${scope}: the promise`);
    g += L(14, 52, `errors under ${pct(Ld.slo.err)} · p95 under ${Ld.slo.p95} ms`, { anchor: 'start', halo: false, fill: 'var(--mute)', weight: 700 });
    g += L(14, 80, 'Error budget used', { anchor: 'start', halo: false, weight: 700 }) + L(w - 14, 80, pct(Math.min(used, 9.99)), { anchor: 'end', halo: false, weight: 800, fill: used > 0.8 ? 'var(--red)' : 'var(--ink)' });
    g += rect(14, 88, bw, 14, 'var(--tint)') + rect(14, 88, Math.max(0, Math.min(1, used)) * bw, 14, used > 0.8 ? BAD : used > 0.5 ? AMBER : OK);
    g += L(14, 126, `p95 so far ${S.n ? (p >= 10000 ? '> 10 s' : p + ' ms') : '–'}`, { anchor: 'start', halo: false, weight: 700, fill: p > Ld.slo.p95 ? 'var(--red)' : 'var(--ink)' });
    // error rate per second, last 40 s
    const cy = 140, ch = 46, cw = bw, n = s.h.e.length, bwid = cw / 40;
    g += `<line x1="14" y1="${cy + ch}" x2="${14 + cw}" y2="${cy + ch}" stroke="var(--line)" stroke-width="2"/>`;
    s.h.e.forEach((e, i) => { const hh = ch * Math.min(1, e * 2); g += rect(14 + (40 - n + i) * bwid + 1, cy + ch - hh, Math.max(1, bwid - 2), hh, e > Ld.slo.err ? BAD : OK, { rx: 1 }); });
    g += L(14, cy + ch + 18, w < 330 ? 'failed share a second (top = 50%)' : 'failed share each second (full height = 50%)', { anchor: 'start', halo: false, fill: 'var(--mute)', weight: 600 });
    return { g, h };
  }
  function cylinder(I, x, y, r, hgt, fill, o = {}) {
    const c0 = I.P(x, y, 0), c1 = I.P(x, y, hgt), rx = r * I.s * 1.41, ry = rx / 2, top = NX.shade(fill, 0.12), side = NX.shade(fill, -0.15);
    return `<g${o.op != null ? ` opacity="${o.op}"` : ''}><path d="M${f1(c0[0] - rx)},${f1(c0[1])} A${f1(rx)},${f1(ry)} 0 0 0 ${f1(c0[0] + rx)},${f1(c0[1])} L${f1(c1[0] + rx)},${f1(c1[1])} L${f1(c1[0] - rx)},${f1(c1[1])} Z" fill="${side}"/><ellipse cx="${f1(c1[0])}" cy="${f1(c1[1])}" rx="${f1(rx)}" ry="${f1(ry)}" fill="${top}" stroke="#fff" stroke-opacity=".55" stroke-width="1.2"/>${o.label ? NX.label(c1[0], c1[1] + 5, o.label, { size: 13, halo: false, weight: 800, fill: NX.onCol(top) }) : ''}</g>`;
  }
  const state = (s) => {
    const n = s.now || {}, rec = recsNow(s);
    return { n, rec, recBad: rec.down || rec.lat > 0.3 || rec.cap < 600, dbDown: s.db.dead || s.db.promo || n.dbUp === 0 };
  };
  function wide(ctx, s) {
    const W = ctx.w, pad = 16, GX = 12, GY = 6;
    const sc = Math.min(50, (W - 2 * pad) / (GX + GY)), ox = pad + GY * sc, oy = pad + 1.6 * sc;
    const I = NX.iso(ox, oy, sc), P = I.P, { n, rec, recBad, dbDown } = state(s);
    const fit = (x, t, size = 13) => { const w = t.length * size * 0.6; return Math.max(pad + w / 2, Math.min(x, W - pad - w / 2)); };
    let g = I.tile(0, 0, GX, GY, ctx.color, { op: 0.16 });
    const items = [], tags = [];
    const flow = (a, b, amt, col, o = {}) => I.link(a, b, { width: 2 + Math.min(6, (amt || 0) / 80), color: col || 'var(--thread)', op: amt > 0 || o.solid ? 0.9 : 0.3, dash: o.dash });
    // layout: users -> gateway -> API, then three dependencies stacked in a screen-vertical column (x - y = 5)
    const RX = [6.3, 0.4], DX = [8.3, 2.6], PX = [10.1, 4.6], SX = [9.9, 1.6];
    g += flow([1.3, 2.9, 0.05], [2.5, 2.9, 0.05], n.Db + n.Dc + n.X);
    g += flow([3.5, 2.9, 0.05], [4.4, 2.9, 0.05], (n.sb || 0) + (n.sc || 0) + (n.sx || 0));
    const brOpen = s.br && s.brk === 'open';
    g += flow([6.2, 2.4, 0.05], [RX[0] + 0.5, RX[1] + 0.5, 0.05], n.load || 0, recBad && n.fails ? BAD : null, { dash: brOpen ? '4 7' : '' });
    g += flow([6.2, 3.0, 0.05], [DX[0], DX[1], 0.05], (n.sb || 0) + 2 * (n.sc || 0), dbDown ? BAD : null);
    g += flow([5.6, 3.6, 0.05], [PX[0] + 0.5, PX[1] + 0.4, 0.05], n.sc || 0);
    if (s.standby) g += I.link([DX[0], DX[1], 0.05], [SX[0], SX[1], 0.05], { color: 'var(--mute)', width: 2, dash: '5 5' });
    [[0.1, 2.0], [0.7, 2.8], [0.1, 3.5]].forEach(([x, y]) => items.push({ d: x + y, g: I.block(x, y, 0, 0.55, 0.55, 0.45, '#efe2c8') }));
    if (n.X > 0) items.push({ d: 0.3 + 4.9, g: I.block(0.3, 4.5, 0, 0.6, 0.6, 0.6, '#6d6056') });
    const gwCol = s.rl || s.shed ? PURP : NX.shade(PURP, 0.25);
    items.push({ d: 2.5 + 2.4 + 0.8, g: I.block(2.5, 2.4, 0, 1.0, 1.0, 0.7, gwCol, { label: 'Gateway' }) });
    const u = n.u || 0, heat = u > 1 ? BAD : u > 0.85 ? AMBER : OK;
    items.push({ d: 4.4 + 2.1 + 1.6, g: I.block(4.4, 2.1, 0, 1.8, 1.6, 0.9, heat, { label: 'API' }) });
    items.push({ d: RX[0] + RX[1] + 1, g: I.block(RX[0], RX[1], 0, 1.0, 1.0, 0.7, rec.down ? '#9a9a9a' : recBad ? AMBER : TERRA, { label: 'Recs' }) });
    items.push({ d: DX[0] + DX[1] + 0.8, g: cylinder(I, DX[0], DX[1], 0.55, 0.9, s.db.dead ? '#9a9a9a' : BLUE, { label: s.db.promo ? '…' : 'DB' }) });
    if (s.standby) items.push({ d: SX[0] + SX[1] + 0.7, g: cylinder(I, SX[0], SX[1], 0.42, 0.7, s.db.ready ? '#7f9bd6' : '#b9c4dd', { op: s.db.ready ? 1 : 0.7 }) });
    items.push({ d: PX[0] + PX[1] + 1, g: I.block(PX[0], PX[1], 0, 1.0, 0.8, 0.6, '#d9b57c', { label: 'Pay' }) });
    items.sort((a, b) => a.d - b.d).forEach((it) => { g += it.g; });
    if (s.db.dead) { const c = P(DX[0], DX[1], 0.9); g += NX.crack(c[0], c[1] - 4, 0.8); }
    const at = (x, y, z, t, o = {}) => { const p = P(x, y, z); const size = o.size || 13, w = t.length * size * 0.6; let X = p[0] + (o.dx || 0); X = o.anchor === 'start' ? Math.min(X, W - pad - w) : fit(X, t, size); tags.push(L(X, p[1] + (o.dy || 0), t, { weight: 800, ...o })); };
    at(0.6, 2.2, 1.0, 'Users', { size: 15, dy: -6 });
    at(0.9, 4.6, 0, `${Math.round((n.Db || 0) + (n.Dc || 0))} req/s`, { dy: 14 });
    if (n.X > 0) at(0.6, 5.4, 0, s.rl ? `scraper ${Math.round(n.X)}/s, ${n.Xa} let in` : `scraper ${Math.round(n.X)}/s`, { dy: 18, fill: s.rl ? 'var(--good)' : 'var(--red)' });
    at(3.0, 3.7, 0, s.rl && s.shed ? 'rate limit · shed' : s.rl ? 'rate limit' : s.shed ? 'shedding' : 'no limits', { dy: 16, fill: s.rl || s.shed ? 'var(--ink)' : 'var(--mute)' });
    at(5.0, 4.1, 0, n.u ? `${n.u > 1 ? 'needs ' : ''}${Math.round(n.u * 100)}% of threads` : '100 threads', { dy: 18, fill: u > 1 ? 'var(--red)' : 'var(--ink)' });
    const lab = (X, t, o) => { const p = P(X[0] + 1.0, X[1] + 0.5, 0.35); at(X[0] + 1.0, X[1] + 0.5, 0.35, t, { anchor: 'start', dx: 10, dy: 5, ...o }); return p; };
    lab(RX, rec.down ? 'down: calls hang' : `${Math.round((n.latR > 0 ? n.latR : rec.lat) * 1000)} ms a call${n.att > 1 && n.calls > 0 ? `, ${n.att} tries` : ''}`, { fill: recBad ? 'var(--red)' : 'var(--ink)' });
    at(DX[0] + 0.55, DX[1] + 0.95, 0, s.db.promo ? 'promoting standby' : s.db.dead || s.db.miss ? `unreachable · ${s.db.miss} check${s.db.miss === 1 ? '' : 's'} missed` : `${Math.round((n.dbLat || 0.01) * 1000)} ms a query`, { dy: 14, fill: dbDown ? 'var(--red)' : 'var(--ink)' });
    lab(PX, 'payments 80 ms', {});
    if (s.standby) at(SX[0], SX[1], 0.7, s.db.ready ? 'standby' : 'syncing', { dy: -8, fill: s.db.ready ? 'var(--ink)' : 'var(--mute)' });
    const brCol = !s.br ? 'var(--mute)' : s.brk === 'open' ? 'var(--red)' : s.brk === 'half' ? '#a86d00' : 'var(--good)';
    at(RX[0] + 0.5, RX[1] + 0.5, 0.7, s.br ? `breaker ${s.brk === 'half' ? 'half-open' : s.brk}` : 'no breaker', { dy: -24, fill: brCol });
    g += tags.join('');
    const isoH = Math.ceil(oy + ((GX + GY) * sc) / 2 + 26);
    const two = W >= 860, pw = two ? Math.floor((W - 2 * pad - 18) / 2) : W - 2 * pad;
    const A = poolPanel(s, pw), B = sloPanel(s, pw);
    let y = isoH;
    if (two) { g += move(A.g, pad, y) + move(B.g, pad + pw + 18, y); y += Math.max(A.h, B.h); }
    else { g += move(A.g, pad, y); y += A.h + 16; g += move(B.g, pad, y); y += B.h; }
    return { svg: g, h: y + pad + 6 };
  }
  function narrow(ctx, s) {
    const W = ctx.w, pad = 12, fw = W - 2 * pad, { n, rec, recBad, dbDown } = state(s);
    let y = pad, g = '';
    const down = () => { g += NX.arrow(W / 2, y + 2, W / 2, y + 14, { head: 8, width: 2, color: 'var(--mute)' }); y += 18; };
    const row = (fill, a, b, o = {}) => { const tf = fill.startsWith('#') ? NX.onCol(fill) : 'var(--ink)'; g += NX.sheet(pad, y, fw, 40, { fill, stroke: o.stroke, sw: 3 }) + L(pad + 12, y + 26, a, { anchor: 'start', weight: 800, halo: false, fill: tf }) + L(W - pad - 12, y + 26, b, { anchor: 'end', halo: false, fill: tf, weight: 700 }); y += 40; };
    row('var(--tint)', 'Users', `${Math.round((n.Db || 0) + (n.Dc || 0))} req/s${n.X ? ` + bot ${Math.round(n.X)}` : ''}`); down();
    row(PURP, 'Gateway', s.rl && s.shed ? 'limit · shed' : s.rl ? 'rate limit' : s.shed ? 'shedding' : 'no limits'); down();
    const u = n.u || 0;
    row(u > 1 ? BAD : u > 0.85 ? AMBER : OK, 'API', n.u ? `${Math.round(n.u * 100)}% threads` : '100 threads'); down();
    const hw = (fw - 8) / 3, cell = (x, fill, a, b) => { const tf = NX.onCol(fill); g += NX.sheet(x, y, hw, 50, { fill }) + L(x + hw / 2, y + 21, a, { halo: false, weight: 800, fill: tf }) + L(x + hw / 2, y + 40, b, { halo: false, fill: tf, weight: 600 }); };
    cell(pad, rec.down ? '#9a9a9a' : recBad ? AMBER : TERRA, 'Recs', rec.down ? 'down' : `${Math.round((n.latR > 0 ? n.latR : rec.lat) * 1000)} ms`);
    cell(pad + hw + 4, dbDown ? '#9a9a9a' : BLUE, 'DB', s.db.promo ? 'promoting' : s.db.dead || s.db.miss ? `${s.db.miss} missed` : 'up');
    cell(pad + 2 * hw + 8, '#d9b57c', 'Pay', '80 ms');
    y += 58;
    g += L(pad + 4, y + 10, `${s.br ? `breaker ${s.brk === 'half' ? 'half-open' : s.brk}` : 'no breaker'} · ${s.standby ? (s.db.ready ? 'standby ready' : 'standby syncing') : 'no standby'}`, { anchor: 'start', weight: 800, fill: s.br && s.brk === 'open' ? 'var(--red)' : 'var(--ink)' });
    y += 26;
    [poolPanel(s, fw), sloPanel(s, fw)].forEach((P2) => { g += move(P2.g, pad, y); y += P2.h + 14; });
    return { svg: g, h: Math.ceil(y + pad - 14) };
  }
  function controls(s) {
    const c = controlsFlat(s);
    if (s.mode !== 'sandbox') return c;
    // the sandbox unlocks about thirty options: trouble first, the defences folded under one heading
    const cut = c.indexOf('<h4>Timeout on recommendation calls</h4>');
    if (cut < 0) return c;
    return `<details data-k="trouble" open><summary>Make trouble <small>traffic and incidents</small></summary><div class="nxs-in">${c.slice(0, cut)}</div></details>`
      + `<details data-k="def"><summary>Defences <small>timeouts, retries, breaker, bulkhead, failover, rate limit</small></summary><div class="nxs-in">${c.slice(cut)}</div></details>`;
  }
  function controlsFlat(s) {
    let c = '';
    if (has(s, 'traffic')) c += `<h4>Traffic: ${s.base} pages a second</h4><input type="range" min="50" max="600" step="50" value="${s.base}" data-a="traffic" aria-label="Pages a second">`;
    if (has(s, 'incidents')) c += '<h4>Start an incident</h4>' + btn('inc', 'Slow recs', { p: { value: 'slow' }, pressed: !!s.inc.slow }) + btn('inc', 'Weak recs', { p: { value: 'weak' }, pressed: !!s.inc.weak }) + btn('inc', 'Recs down', { p: { value: 'dark' }, pressed: !!s.inc.dark }) + btn('inc', 'Scraper', { p: { value: 'scraper' }, pressed: !!s.inc.scraper }) + btn('inc', 'Busy database', { p: { value: 'surge' }, pressed: !!s.inc.surge }) + btn('inc', 'Kill the primary', { p: { value: 'kill' }, off: !!s.db.dead });
    if (has(s, 'timeout')) c += '<h4>Timeout on recommendation calls</h4>' + TOS.map((v) => btn('timeout', v >= 10000 ? 'none (10 s)' : v >= 1000 ? `${v / 1000} s` : `${v} ms`, { p: { value: v }, pressed: s.tr === v })).join('');
    if (has(s, 'retries')) c += '<h4>API tries per recommendation call</h4>' + [0, 1, 2, 3].map((v) => btn('ar', String(v + 1), { p: { value: v }, pressed: s.ar === v })).join('') + '<h4>Browser re-sends a failed page</h4>' + [0, 1, 2].map((v) => btn('cr', v ? `${v}×` : 'never', { p: { value: v }, pressed: s.cr === v })).join('');
    if (has(s, 'breaker')) c += '<h4>Circuit breaker on recommendations</h4>' + btn('breaker', 'Breaker', { pressed: s.br }) + COOLS.map((v) => btn('cool', `open ${v} s`, { p: { value: v }, pressed: s.cool === v, off: !s.br })).join('');
    if (has(s, 'bulkhead')) c += '<h4>Bulkhead: threads recommendations may use</h4>' + BHS.map((v) => btn('bulkhead', v ? String(v) : 'all 100', { p: { value: v }, pressed: s.bh === v })).join('');
    if (has(s, 'standby')) c += '<h4>Database</h4>' + btn('standby', 'Standby replica', { pressed: s.standby }) + btn('failover', 'Automatic failover', { pressed: s.fo });
    if (has(s, 'checks')) c += '<h4>Fail over after this many missed health checks</h4>' + THRS.map((v) => btn('checks', String(v), { p: { value: v }, pressed: s.thr === v })).join('');
    if (has(s, 'ratelimit')) c += '<h4>At the gateway</h4>' + btn('ratelimit', `Rate limit (${RL}/s per client)`, { pressed: s.rl }) + btn('shed', 'Shed browsing when busy', { pressed: s.shed });
    return c;
  }
  NX.registerSim({
    id: ID, title: 'Outage Drill', engine,
    howto: {
      tap: 'Choose the defences in the panel (timeout, retries, breaker, bulkhead …), then press Run. Each second the service handles pages; the meters show threads in use, errors and latency.',
      win: 'Keep errors and p95 under the limits in the goal until the clock runs out.',
      sandboxWin: 'No score here. Open "Make trouble" to start an incident, then open "Defences" and see which one stops it.',
      terms: [['timeout', 'how long a call may wait before giving up'], ['retry storm', 'every layer retrying at once multiplies the load on a sick service'], ['circuit breaker', 'stops calling a failing service for a while and answers without it'], ['bulkhead', 'caps the threads one dependency may use so the rest keep working']],
    },
    sandbox: 'Free play: a service with 100 worker threads, a database, recommendations and payments. Break things and try every defence.',
    view: {
      tickMs: 600,
      /* level 1 is guided: watch the pool fill, then give the slow calls a deadline */
      guide(s) {
        if (s.mode !== 'challenge' || s.level !== 0) return null;
        const t0 = engine.create({ mode: 'challenge', level: 0 }).tr;
        const steps = [
          { t: 'Press Run (or Step) and watch the worker threads as recommendations slow down from second 5.', done: s.t > 0 },
          { t: 'Threads are stuck waiting. Pick a timeout under "Timeout on recommendation calls" so a slow call gives up.', done: s.tr !== t0 },
          { t: `Keep it running to second ${LEVELS[0].T}: errors under 2% and p95 under 800 ms.`, done: false },
        ];
        const k = steps.findIndex((x) => !x.done);
        return { steps, next: k === 0 ? '.nxs-acts [data-host="run"]' : k === 1 ? '.nxs-ctl [data-a="timeout"]' : null };
      },
      render(ctx, s) {
        const out = ctx.narrow ? narrow(ctx, s) : wide(ctx, s), n = s.now || {}, T = s.tot;
        const S = inScope(s), Ld = lv(s);
        const stats = [
          { label: 'threads needed (of 100)', value: n.u ? Math.round(n.u * 100) : 0 },
          { label: Ld.slo && Ld.slo.scope === 'checkout' ? 'checkout errors so far' : 'errors so far', value: S.n ? `${f1((100 * S.e) / S.n)}%` : '–' },
          { label: 'calls to recs a second', value: Math.round(n.load || 0) },
          { label: 'pages without recs', value: Math.round(T.deg) },
        ];
        return { svg: out.svg, h: out.h, controls: controls(s), say: s.msg || (s.mode === 'challenge' ? INTRO[s.level] : SAY0), stats };
      },
    },
  });
})(typeof window !== 'undefined' ? window : globalThis);

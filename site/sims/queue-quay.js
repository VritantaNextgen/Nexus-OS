/* Queue Quay (island swe, System Design Studio). A harbour of message queues: shops (producers) publish order
   messages onto a pier (the queue); consumers lease messages, work on them and acknowledge them. Every lease
   starts a visibility timeout: a message that is not acknowledged in time becomes visible again and is
   delivered a second time (at-least-once delivery). Failed messages are retried by a policy (at once or with
   exponential backoff) and, after the last try, parked in a dead-letter queue. A consumer that charges a card
   twice for one order breaks the customer unless it remembers idempotency keys. A bounded queue refuses new
   messages when full (backpressure); an unbounded one grows until the broker runs out of memory.
   Time: one tick is one second; a consumer works in half-second units and fetches new messages at the end
   of each second, so with prefetch 1 it idles after each message (a round trip). Engine: pure, plain JSON. */
(function (root) {
  'use strict';
  const ID = 'queue-quay';
  const clone = (s) => JSON.parse(JSON.stringify(s));
  const r1 = (v) => Math.round(v * 10) / 10;
  const U = 2; // work units (half-seconds) a consumer has each second
  const POL = {
    forever: { name: 'Retry forever, at once', short: 'forever, at once', max: 0, back: false },
    now3: { name: '3 tries at once, then dead-letter', short: '3 tries at once', max: 3, back: false },
    back3: { name: '3 tries with backoff (1 s, 2 s), then dead-letter', short: '3 tries, backoff', max: 3, back: true },
    back5: { name: '5 tries with backoff (1, 2, 4, 8 s), then dead-letter', short: '5 tries, backoff', max: 5, back: true },
  };
  const POLS = ['forever', 'now3', 'back3', 'back5'];
  const PREF = [1, 2, 5, 10], VIS = [5, 10, 20, 30], BOUNDS = [0, 20, 40, 60, 80, 120];
  const BOOT = 2, DOWN = 6, POISON_W = 6, HIST = 40;

  const LEVELS = [
    { title: 'Morning rush', goal: 'A burst of orders is coming. Serve every order within 15 seconds of it arriving, and pay for as few consumer-seconds as you can.',
      arr: [[1, 11, 3], [11, 21, 8], [21, 41, 3]], T: 75, w: 2, cons: 2, maxC: 8, pref: 2, vis: 30, pol: 'now3', slo: 15, mem: 500, levers: ['cons'] },
    { title: 'Prefetch and the timeout', goal: 'A batch of 24 orders lands at once. Charge each order exactly once and serve every order within 30 seconds.',
      arr: [[1, 2, 24], [2, 31, 1]], T: 70, w: 3, cons: 3, maxC: 3, pref: 10, vis: 5, pol: 'now3', slo: 30, mem: 500, levers: ['pref', 'vis'] },
    { title: 'At least once', goal: 'Consumer 2 will crash at second 8, right after charging a card but before it acknowledges. Charge nobody twice.',
      arr: [[1, 26, 2]], T: 70, w: 2, cons: 3, maxC: 3, pref: 2, vis: 10, pol: 'now3', slo: 30, mem: 500, crash: { at: 8, k: 1 }, levers: ['idem', 'pref', 'vis'] },
    { title: 'Poison pill', goal: 'Three malformed orders will never succeed. Keep every good order under 20 seconds and park the bad ones in the dead-letter queue.',
      arr: [[1, 41, 2]], T: 90, w: 2, cons: 3, maxC: 3, pref: 2, vis: 30, pol: 'forever', slo: 20, mem: 500, poison: [5, 14, 25], idem: true, levers: ['policy'] },
    { title: 'Flaky provider', goal: 'The card provider goes down from second 12 to 20. No good order may end up dead-lettered, and the malformed one must not loop forever.',
      arr: [[1, 36, 2]], T: 90, w: 2, cons: 3, maxC: 3, pref: 2, vis: 30, pol: 'now3', slo: 45, mem: 500, poison: [30], out: [12, 20], idem: true, levers: ['policy'] },
    { title: 'Flash sale', goal: 'Orders arrive at twice the rate 3 consumers can serve, for 40 seconds. Keep accepted orders under 20 seconds and the broker under its 100-message memory.',
      arr: [[1, 41, 6], [41, 51, 1]], T: 100, w: 2, cons: 3, maxC: 3, pref: 2, vis: 30, pol: 'now3', slo: 20, mem: 100, bound: 0, idem: true, levers: ['bound'] },
  ];
  const SAND = { arr: null, T: 0, w: 2, cons: 3, maxC: 8, pref: 2, vis: 10, pol: 'now3', slo: 0, mem: 400, levers: ['cons', 'pref', 'vis', 'policy', 'idem', 'bound', 'rate', 'burst', 'poison', 'outage', 'crash'] };
  const lvOf = (s) => (s.mode === 'challenge' ? LEVELS[s.level] : SAND);

  /* ---------- helpers on the state ---------- */
  const qlen = (s) => s.q.reduce((a, g) => a + g.n, 0);
  const waiting = (s) => qlen(s) + s.dly.length;
  const leased = (s) => s.cons.reduce((a, c) => a + c.buf.length, 0) + s.limbo.length;
  const stored = (s) => waiting(s) + leased(s);
  const live = (c) => !c.down && !c.boot;
  const perCons = (s) => (s.pref > 1 ? U / s.w : 1 / Math.ceil(s.w / U)); // messages a second
  const capacity = (s) => s.cons.filter(live).length * perCons(s);
  const arrAt = (L, t) => { let n = 0; (L.arr || []).forEach(([a, b, r]) => { if (t >= a && t < b) n += Math.floor(r * (t - a + 1)) - Math.floor(r * (t - a)); }); return n; };
  const arrEnd = (L) => (L.arr ? Math.max(...L.arr.map((x) => x[1])) - 1 : Infinity);
  const outage = (s) => s.outOn || (!!s.out && s.t >= s.out[0] && s.t < s.out[1]);
  /** Age of the oldest good order still waiting (malformed ones never complete, so they do not count). */
  const oldest = (s) => { let m = -1; s.q.forEach((g) => { if (g.n && !g.p && (m < 0 || g.t < m)) m = g.t; }); s.dly.forEach((d) => { if (!d.p && (m < 0 || d.t < m)) m = d.t; }); return m < 0 ? 0 : s.t - m; };
  function pushQ(s, m, front) {
    const g = { i: m.i, n: 1, t: m.t, a: m.a || 0, p: m.p ? 1 : 0, r: m.r ? 1 : 0 };
    if (front) { s.q.unshift(g); return; }
    const last = s.q[s.q.length - 1];
    if (last && last.i + last.n === g.i && last.t === g.t && last.a === g.a && last.p === g.p && last.r === g.r) last.n++; else s.q.push(g);
  }
  function popQ(s) {
    while (s.q.length && !s.q[0].n) s.q.shift();
    if (!s.q.length) return null;
    const g = s.q[0], m = { i: g.i, t: g.t, a: g.a, p: g.p, r: g.r };
    g.i++; g.n--; if (!g.n) s.q.shift();
    return m;
  }
  const note = (s, txt) => { if (s.notes.length < 3 && !s.notes.includes(txt)) s.notes.push(txt); };
  function charge(s, m) {
    const k = String(m.i);
    if (s.fork[k] != null) {
      if (s.fork[k] >= 1) {
        if (s.idem) { s.dedup++; note(s, `Order #${m.i} came back a second time; its idempotency key was already stored, so the charge was skipped.`); return; }
        s.dup++; s.charged++;
        if (!s.dupWhy) s.dupWhy = { i: m.i, why: s.fork['w' + k] || 'timeout' };
        note(s, `Order #${m.i} was charged twice!`);
        return;
      }
      s.fork[k] = 1;
    }
    s.charged++;
  }
  function fork(s, c, why) {
    const k = String(c.i);
    if (s.fork[k] == null) { s.fork[k] = c.pd ? 1 : 0; s.fork['w' + k] = why; }
    const keys = Object.keys(s.fork).filter((x) => x[0] !== 'w');
    if (keys.length > 160) { const old = keys.map(Number).sort((a, b) => a - b).slice(0, 40); old.forEach((x) => { delete s.fork[x]; delete s.fork['w' + x]; }); }
  }
  function finish(s, c) {
    const P = POL[s.pol];
    if (c.p || c.f) {
      s.fails++;
      if (c.st) return; // a stale copy failing changes nothing: the live copy is elsewhere
      const a = c.a + 1;
      if (P.max && a >= P.max) {
        s.dlq.push({ i: c.i, p: c.p });
        if (c.p) { s.dlqBad++; note(s, `Malformed order #${c.i} failed ${a} times and was parked in the dead-letter queue.`); }
        else { s.dlqGood++; if (!s.goodDead) s.goodDead = { i: c.i, a }; note(s, `Good order #${c.i} ran out of tries and was dead-lettered.`); }
        return;
      }
      if (c.p) s.poisonTries++;
      const d = P.back ? 2 ** (a - 1) : 0;
      if (d) s.dly.push({ i: c.i, t: c.t, a, p: c.p, v: s.t + d });
      else pushQ(s, { i: c.i, t: c.t, a, p: c.p }, true); // an instant retry goes back to the head of the queue
      return;
    }
    charge(s, c);
    if (c.st) { s.staleAcks++; return; } // the ack of an expired lease is refused: the message is already back in the queue
    s.done++;
    const lat = s.t - c.t;
    s.lat = Math.max(s.lat, lat); s.latSum += lat;
    if (s.slo && lat > s.slo && !s.late) s.late = { i: c.i, lat };
  }

  function tick(n) {
    const L = lvOf(n);
    n.t++; n.notes = [];
    const t = n.t;
    // 1. backoff timers that are due put messages back on the pier
    const due = n.dly.filter((d) => d.v <= t);
    n.dly = n.dly.filter((d) => d.v > t);
    due.forEach((d) => pushQ(n, d));
    // 2. arrivals (refused when the bound is reached: backpressure)
    let A = n.mode === 'challenge' ? arrAt(L, t) : 0;
    if (n.mode !== 'challenge') { n.acc = r1(n.acc + n.rate); A = Math.floor(n.acc); n.acc = r1(n.acc - A); A += n.burst; n.burst = 0; }
    let acc = 0, rej = 0;
    for (let j = 0; j < A; j++) {
      const id = n.next++;
      n.made++;
      if (n.bound && waiting(n) >= n.bound) { rej++; continue; }
      const p = (L.poison || []).includes(id) || n.poisonNext > 0;
      if (n.poisonNext > 0 && p) n.poisonNext--;
      pushQ(n, { i: id, t, a: 0, p });
      acc++;
    }
    n.rej += rej;
    // 3. visibility timeouts: an unacknowledged lease runs out and the message is visible again
    n.cons.forEach((c) => c.buf.forEach((m) => {
      if (!m.st && t - m.at >= n.vis) { m.st = 1; fork(n, m, 'timeout'); pushQ(n, { i: m.i, t: m.t, a: m.a, p: m.p, r: 1 }, true); n.redeliv++; note(n, `Order #${m.i} was not acknowledged within ${n.vis} s, so it became visible again.`); }
    }));
    const back = n.limbo.filter((m) => t - m.at >= n.vis);
    n.limbo = n.limbo.filter((m) => t - m.at < n.vis);
    back.reverse().forEach((m) => { fork(n, m, 'crash'); pushQ(n, { i: m.i, t: m.t, a: m.a, p: m.p, r: 1 }, true); n.redeliv++; note(n, `Order #${m.i}'s lease ran out on the crashed consumer, so it was delivered again.`); });
    // 4. a scripted crash: the current message is charged, then the consumer dies before it acknowledges
    const cr = n.mode === 'challenge' ? L.crash : null;
    const crashNow = (cr && cr.at === t) ? cr.k : n.crashNext;
    n.crashNext = -1;
    if (crashNow >= 0 && n.cons[crashNow] && !n.cons[crashNow].down) {
      const c = n.cons[crashNow];
      if (c.buf.length) { const m = c.buf[0]; if (!m.p && !m.st) { charge(n, m); m.pd = 1; } }
      c.buf.filter((m) => !m.st).forEach((m) => n.limbo.push({ i: m.i, t: m.t, a: m.a, p: m.p, at: m.at, pd: m.pd || 0 }));
      c.buf = []; c.down = DOWN; c.prog = 0; n.crashes++;
      note(n, `Consumer ${crashNow + 1} crashed after charging a card but before acknowledging. Its leases stay out until the ${n.vis} s timeout.`);
    }
    // 5. consumers work
    let served = 0;
    const done0 = n.done + n.dlq.length, out = outage(n);
    n.cons.forEach((c) => {
      if (c.down || c.boot) { n.paid += c.down ? 0 : 1; return; }
      n.paid++;
      let u = U;
      while (u > 0 && c.buf.length) {
        const m = c.buf[0];
        if (m.w == null) { m.f = !m.p && out ? 1 : 0; m.w = m.p ? POISON_W : m.f ? 1 : n.w; }
        const k = Math.min(u, m.w);
        m.w -= k; u -= k; n.busy += k;
        if (m.w <= 0) { c.buf.shift(); finish(n, m); }
      }
    });
    served = n.done + n.dlq.length - done0;
    // 6. downed and booting consumers recover
    n.cons.forEach((c) => { if (c.down) c.down--; else if (c.boot) c.boot--; });
    // 7. fetch: each live consumer tops its buffer up to the prefetch limit (starting with a different one each second)
    const k0 = n.cons.length ? t % n.cons.length : 0;
    for (let j = 0; j < n.cons.length; j++) {
      const c = n.cons[(k0 + j) % n.cons.length];
      if (!live(c)) continue;
      while (c.buf.length < n.pref) { const m = popQ(n); if (!m) break; m.at = t; c.buf.push(m); }
    }
    // 8. books
    const Q = waiting(n);
    n.peak = Math.max(n.peak, Q);
    if (Q >= 15) n.spike = Math.max(n.spike, Q);
    n.maxStore = Math.max(n.maxStore, stored(n));
    if (n.slo && !n.late && oldest(n) > n.slo) { const g = n.q.find((x) => x.n && !x.p) || n.dly.find((d) => !d.p); n.late = { i: g ? g.i : 0, lat: oldest(n), waiting: true }; }
    if (stored(n) > n.mem) n.crashed = stored(n);
    const push = (k, v) => { n.h[k].push(v); if (n.h[k].length > HIST) n.h[k].shift(); };
    push('q', Q); push('a', A); push('s', served);
    n.last = { A, acc, rej, served, Q, cap: r1(capacity(n)) };
    const wait = capacity(n) > 0 ? Math.round(Q / capacity(n)) : null;
    let msg = `Second ${t}: ${A} arrived${rej ? ` (${rej} refused: queue full)` : ''}, ${served} finished, ${Q} waiting${n.h.q.length > 1 ? ` (${Q - n.h.q[n.h.q.length - 2] >= 0 ? '+' : ''}${Q - n.h.q[n.h.q.length - 2]})` : ''}.`;
    if (Q > 0) msg += wait == null ? ' No consumer is working, so the queue only grows.' : ` At ${r1(capacity(n))} a second, a new order waits about ${wait} s.`;
    const stuck = n.cons.filter((c) => !c.down && c.buf.length && c.buf[0].p).length;
    if (stuck) msg += ` ${stuck} of ${n.cons.length} consumers are busy with malformed orders.`;
    if (out) msg += ' The card provider is down: charges fail.';
    n.msg = msg + (n.notes.length ? ' ' + n.notes.join(' ') : '');
  }

  function create({ mode = 'sandbox', level = 0, seed = 7 } = {}) {
    const sb = mode !== 'challenge', li = sb ? 0 : Math.max(0, Math.min(LEVELS.length - 1, level | 0)), L = sb ? SAND : LEVELS[li];
    return {
      mode: sb ? 'sandbox' : 'challenge', level: li, seed, t: 0, next: 1, made: 0,
      w: L.w, maxC: L.maxC, pref: L.pref, vis: L.vis, pol: L.pol, idem: !!L.idem, bound: L.bound || 0, slo: L.slo, mem: L.mem,
      out: L.out || null, outOn: false, rate: 3, acc: 0, burst: 0, poisonNext: 0, crashNext: -1, levers: L.levers.slice(),
      cons: Array.from({ length: L.cons }, () => ({ buf: [], down: 0, boot: 0 })),
      q: [], dly: [], limbo: [], dlq: [], fork: {},
      done: 0, charged: 0, dup: 0, dedup: 0, dupWhy: null, rej: 0, fails: 0, redeliv: 0, staleAcks: 0, poisonTries: 0, crashes: 0,
      dlqBad: 0, dlqGood: 0, goodDead: null, late: null, crashed: 0, lat: 0, latSum: 0, peak: 0, spike: 0, maxStore: 0, busy: 0, paid: 0,
      h: { q: [], a: [], s: [] }, last: null, notes: [], msg: '',
    };
  }

  function apply(s, a) {
    if (!a || engine.status(s).phase !== 'playing') return s;
    const has = (k) => s.levers.includes(k);
    if (a.type === 'tick') { if (s.mode === 'challenge' && s.t >= LEVELS[s.level].T) return s; const n = clone(s); tick(n); return n; }
    const n = clone(s);
    switch (a.type) {
      case 'cons': {
        if (!has('cons')) return s;
        if (a.d === 1 && n.cons.length < n.maxC) { n.cons.push({ buf: [], down: 0, boot: BOOT }); n.msg = `Consumer ${n.cons.length} is starting (${BOOT} s). Capacity will be ${r1((n.cons.length) * perCons(n))} orders a second.`; return n; }
        if (a.d === -1 && n.cons.length > 1) {
          const c = n.cons.pop();
          c.buf.filter((m) => !m.st).reverse().forEach((m) => pushQ(n, m, true));
          n.msg = `Consumer stopped; it handed its ${c.buf.length} unfinished lease${c.buf.length === 1 ? '' : 's'} back to the queue. Capacity ${r1(capacity(n))} a second.`;
          return n;
        }
        return s;
      }
      case 'pref': { const v = +a.value; if (!has('pref') || !PREF.includes(v) || v === s.pref) return s; n.pref = v; n.msg = v === 1 ? 'Prefetch 1: a consumer asks for the next message only after finishing one, so it waits a round trip each time.' : `Prefetch ${v}: each consumer may hold ${v} leased messages. Their visibility timers all start now, even for the ones still waiting in its buffer.`; return n; }
      case 'vis': { const v = +a.value; if (!has('vis') || !VIS.includes(v) || v === s.vis) return s; n.vis = v; n.msg = `Visibility timeout ${v} s: a leased message that is not acknowledged within ${v} s is delivered again. Longer is safer for slow work, but a crashed consumer's messages wait that long.`; return n; }
      case 'policy': { if (!has('policy') || !POL[a.value] || a.value === s.pol) return s; n.pol = a.value; n.msg = `Retry policy: ${POL[a.value].name}.`; return n; }
      case 'idem': { if (!has('idem')) return s; n.idem = !n.idem; n.msg = n.idem ? 'Idempotency keys on: before charging, the consumer records the order id; a repeat delivery of the same id is skipped.' : 'Idempotency keys off: every delivery charges the card.'; return n; }
      case 'bound': { const v = +a.value; if (!has('bound') || !BOUNDS.includes(v) || v === s.bound) return s; n.bound = v; n.msg = v ? `Queue bounded at ${v}: when ${v} orders are waiting, new ones are refused and the shop tells the customer to try again (backpressure).` : 'No bound: the queue accepts everything, however long the wait gets.'; return n; }
      case 'rate': { const v = Math.max(0, Math.min(10, Math.round(+a.value || 0))); if (!has('rate') || v === s.rate) return s; n.rate = v; n.msg = `Shops now publish ${v} orders a second. Each consumer serves ${r1(perCons(n))} a second.`; return n; }
      case 'burst': { if (!has('burst') || s.burst) return s; n.burst = 30; n.msg = '30 extra orders will arrive in the next second.'; return n; }
      case 'poison': { if (!has('poison') || s.poisonNext) return s; n.poisonNext = 1; n.msg = 'The next order will be malformed: every try at it will fail.'; return n; }
      case 'outage': { if (!has('outage')) return s; n.outOn = !n.outOn; n.msg = n.outOn ? 'The card provider is down: every charge fails fast until you switch it back.' : 'The card provider is back.'; return n; }
      case 'crash': { if (!has('crash') || s.crashNext >= 0 || !s.cons.some((c) => !c.down && c.buf.length)) return s; n.crashNext = n.cons.findIndex((c) => !c.down && c.buf.length); n.msg = `Consumer ${n.crashNext + 1} will crash next second, mid-order.`; return n; }
      default: return s;
    }
  }

  function actions(s) {
    const A = [{ type: 'tick' }], has = (k) => s.levers.includes(k);
    if (has('cons')) { if (s.cons.length < s.maxC) A.push({ type: 'cons', d: 1 }); if (s.cons.length > 1) A.push({ type: 'cons', d: -1 }); }
    if (has('pref')) PREF.forEach((v) => { if (v !== s.pref) A.push({ type: 'pref', value: v }); });
    if (has('vis')) VIS.forEach((v) => { if (v !== s.vis) A.push({ type: 'vis', value: v }); });
    if (has('policy')) POLS.forEach((v) => { if (v !== s.pol) A.push({ type: 'policy', value: v }); });
    if (has('idem')) A.push({ type: 'idem' });
    if (has('bound')) BOUNDS.forEach((v) => { if (v !== s.bound) A.push({ type: 'bound', value: v }); });
    if (has('rate')) [0, 2, 5, 8].forEach((v) => { if (v !== s.rate) A.push({ type: 'rate', value: v }); });
    if (has('burst') && !s.burst) A.push({ type: 'burst' });
    if (has('poison') && !s.poisonNext) A.push({ type: 'poison' });
    if (has('outage')) A.push({ type: 'outage' });
    if (has('crash') && s.crashNext < 0 && s.cons.some((c) => !c.down && c.buf.length)) A.push({ type: 'crash' });
    return A;
  }

  function status(s) {
    if (s.crashed) return { phase: 'lost', reason: `the broker ran out of memory holding ${s.crashed} messages: ${s.bound ? `a bound of ${s.bound} is above what the broker can hold, so it never pushed back` : 'an unbounded queue hides overload until it falls over'}. Bound it so producers feel the pushback` };
    if (s.mode !== 'challenge') return { phase: 'playing' };
    const L = LEVELS[s.level];
    if (s.dup) {
      const w = s.dupWhy || {};
      if (w.why === 'crash') return { phase: 'lost', reason: `order #${w.i} was charged twice: the consumer crashed after charging but before acknowledging, so the queue delivered it again. Delivery is at least once; only an idempotency key makes the repeat harmless` };
      return { phase: 'lost', reason: `order #${w.i} was charged twice: it sat leased longer than the ${s.vis} s visibility timeout, so it was delivered to a second consumer. Hold fewer messages per consumer (prefetch) or give the work a longer timeout` };
    }
    if (s.goodDead) { const P = POL[s.pol], span = P.back ? 2 ** (s.goodDead.a - 1) - 1 : 0; return { phase: 'lost', reason: `good order #${s.goodDead.i} was dead-lettered after ${s.goodDead.a} tries ${span ? `spread over only ${span} s` : 'in under a second'}: the provider was down for ${L.out ? L.out[1] - L.out[0] : 8} s, so every try landed inside the outage. Back off long enough that the tries outlast it` }; }
    if (s.late) {
      if (s.poisonTries >= 6 && POL[s.pol].max === 0) return { phase: 'lost', reason: `order #${s.late.i} waited ${s.late.lat} s: malformed orders were retried ${s.poisonTries} times and hogged the consumers. Cap the tries and dead-letter what keeps failing` };
      if (L.mem && L.levers.includes('bound')) return { phase: 'lost', reason: `order #${s.late.i} waited ${s.late.lat} s (limit ${s.slo} s): ${s.bound ? `a bound of ${s.bound} still lets ${Math.round(s.bound / 3)} s of work pile up at 3 a second` : 'the unbounded queue let everyone wait'}. Bound the queue near throughput × acceptable wait` };
      return { phase: 'lost', reason: `order #${s.late.i} waited ${s.late.lat} s (limit ${s.slo} s): the queue grew faster than the consumers drained it. Wait ≈ queue length ÷ throughput, so add consumers before the backlog builds (they take ${BOOT} s to start)` };
    }
    const left = waiting(s) + leased(s);
    if (s.t >= arrEnd(L) && !left) {
      const eff = s.paid ? s.busy / (s.paid * U) : 0;
      const score = L.levers.includes('bound') ? Math.round(30 + 70 * (1 - s.rej / Math.max(1, s.made))) : Math.round(25 + 75 * eff);
      return { phase: 'won', score: Math.max(10, Math.min(100, score)) };
    }
    if (s.t >= L.T) {
      if (s.poisonTries && POL[s.pol].max === 0) return { phase: 'lost', reason: `the malformed orders were still being retried at closing time (${s.poisonTries} tries so far): a message that can never succeed needs a try limit and a dead-letter queue` };
      return { phase: 'lost', reason: `${left} orders were still waiting at closing time: the consumers never caught up` };
    }
    return { phase: 'playing' };
  }

  function invariants(s) {
    const e = [];
    // every message made is in exactly one place: refused, done, dead-lettered, or live (one non-stale copy)
    const liveCopies = qlen(s) + s.dly.length + s.limbo.length + s.cons.reduce((a, c) => a + c.buf.filter((m) => !m.st).length, 0);
    if (s.made !== s.rej + s.done + s.dlq.length + liveCopies) e.push(`messages not conserved: made ${s.made}, accounted ${s.rej + s.done + s.dlq.length + liveCopies}`);
    s.cons.forEach((c, k) => { if (c.buf.length > Math.max(s.pref, 10)) e.push(`consumer ${k + 1} holds more than its prefetch`); if (c.down < 0 || c.boot < 0) e.push('negative timer'); });
    if (s.q.some((g) => g.n < 0)) e.push('negative queue segment');
    if (s.dup < 0 || s.dedup < 0 || s.charged < s.dup) e.push('bad charge counts');
    if (s.done > s.charged + s.dedup) e.push('an order was acknowledged without being charged');
    if (!POL[s.pol] || !PREF.includes(s.pref) || !VIS.includes(s.vis)) e.push('unknown setting');
    return e;
  }

  function telemetry(prev, next, a) {
    const ev = [];
    if (next.dedup > prev.dedup) ev.push('idempotency_checked');
    if (next.dlqBad > prev.dlqBad) ev.push('requirement_traced');
    if (a.type === 'tick' && prev.spike >= 15 && waiting(next) === 0 && leased(next) <= next.cons.length * next.pref && !next.late && !next.crashed) ev.push('traffic_spike_survived');
    if ((a.type === 'cons' && a.d === 1) || (a.type === 'pref' && prev.pref === 1)) {
      const h = prev.h.q, growing = h.length >= 2 && h[h.length - 1] > h[Math.max(0, h.length - 4)];
      if (growing && capacity(next) + (a.type === 'cons' ? perCons(next) : 0) > capacity(prev)) ev.push('bottleneck_identified');
    }
    return [...new Set(ev)];
  }
  // a drained spike resets so the hook fires once per spike
  const applyRaw = apply;
  const apply2 = (s, a) => { const n = applyRaw(s, a); if (n !== s && a.type === 'tick' && n.spike >= 15 && waiting(n) === 0) n.spike = 0; return n; };

  const T = (k) => Array.from({ length: k }, () => ({ type: 'tick' }));
  const engine = {
    id: ID, domain: 'swe', realtime: true, levels: LEVELS,
    create, actions, apply: apply2, status, invariants, telemetry,
    demo: {
      win: { opts: { mode: 'challenge', level: 0 }, actions: [{ type: 'cons', d: 1 }, { type: 'cons', d: 1 }, ...T(12), { type: 'cons', d: 1 }, { type: 'cons', d: 1 }, ...T(30)] },
      loss: { opts: { mode: 'challenge', level: 2 }, actions: T(18) },
    },
  };
  /* exposed for the view and tests */
  engine._ = { POL, POLS, PREF, VIS, BOUNDS, U, qlen, waiting, leased, stored, capacity, perCons, oldest, outage, arrEnd, LEVELS, SAND };
  if (typeof module !== 'undefined' && module.exports) { module.exports = engine; return; }

  /* ================= view ================= */
  const NX = root.NX;
  const f1 = (v) => (Math.round(v * 10) / 10).toString();
  const L = (x, y, t, o = {}) => NX.label(x, y, t, { size: 13, ...o });
  const KRAFT = '#d9b57c', BAD = '#c94b5f', OK = '#3a9e98', AMBER = '#f0b43c', SEA = '#5a7ec8', PURP = '#8e6cc2';
  const rect = (x, y, w, h, fill, o = {}) => `<rect x="${f1(x)}" y="${f1(y)}" width="${f1(Math.max(0, w))}" height="${f1(Math.max(0, h))}" rx="${o.rx ?? 3}" fill="${fill}"${o.extra || ''}/>`;
  const panel = (x, y, w, h, title) => NX.sheet(x, y, w, h) + L(x + 14, y + 25, title, { anchor: 'start', size: 15, weight: 800, halo: false });
  const btn = (a, label, o = {}) => `<button type="button" data-a="${a}"${o.p ? ` data-p='${JSON.stringify(o.p)}'` : ''}${o.pressed != null ? ` aria-pressed="${!!o.pressed}"` : ''}${o.off ? ' disabled' : ''}>${NX.esc(label)}</button>`;
  const crateCol = (m) => (m.p ? PURP : m.r ? BAD : m.a ? AMBER : KRAFT);
  const INTRO = [
    'Shops publish orders onto the pier; consumers lease them, charge the card and acknowledge. Each consumer finishes one order a second. The burst triples the arrival rate at second 11: press Run and watch the backlog.',
    'Each order takes 1.5 s. Every consumer may lease 10 at once, and each lease has a 5 s visibility timeout that starts the moment it is leased. Press Run and watch the buffers.',
    'Consumer 2 will crash at second 8 between charging and acknowledging. The queue cannot know the charge happened, so it will deliver that order again.',
    'Three malformed orders (purple) fail every time. Right now a failed order goes straight back on the pier, forever. Choose a retry policy, then press Run.',
    'The provider fails every charge from second 12 to 20. Each failed try counts. Choose how fast to retry so good orders outlast the outage.',
    'A flash sale sends 6 orders a second; 3 consumers serve 3. The broker can hold 100 messages. Decide how much backlog to accept before pushing back.',
  ];
  const SAY0 = 'Shops publish orders; consumers lease, work, then acknowledge. Turn every dial, inject bursts, malformed orders, outages and crashes, and watch the queue.';

  function ledger(s, w) {
    const rows = [
      ['Orders made', s.made, 'var(--ink)'],
      ...(s.levers.includes('bound') || s.levers.includes('rate') ? [['Refused (queue full)', s.rej, s.rej ? '#a86d00' : 'var(--ink)']] : []),
      ['Served and acknowledged', s.done, 'var(--good)'],
      ['Delivered again', s.redeliv, s.redeliv ? '#a86d00' : 'var(--ink)'],
      ['Charged twice', s.dup, s.dup ? 'var(--red)' : 'var(--ink)'],
      ...(s.levers.includes('idem') || s.idem ? [['Repeats skipped by key', s.dedup, s.dedup ? 'var(--good)' : 'var(--ink)']] : []),
      ['Dead-lettered', `${s.dlq.length}${s.dlqGood ? ` (${s.dlqGood} good!)` : ''}`, s.dlqGood ? 'var(--red)' : 'var(--ink)'],
      [s.slo ? `Longest wait (limit ${s.slo} s)` : 'Longest wait', `${Math.max(s.lat, s.late ? s.late.lat : 0)} s`, s.late ? 'var(--red)' : 'var(--ink)'],
    ];
    const h = 44 + rows.length * 24;
    let g = panel(0, 0, w, h, 'The order book');
    rows.forEach(([k, v, c], j) => { const y = 58 + j * 24; g += L(14, y, k, { anchor: 'start', halo: false, weight: 600 }) + L(w - 14, y, String(v), { anchor: 'end', halo: false, weight: 800, fill: c }); });
    return { g, h };
  }
  function chart(s, w) {
    const h = 204, cx = 14, cw = w - 28, top = 52, ch = 88;
    let g = panel(0, 0, w, h, 'Backlog over the last 40 s');
    const qs = s.h.q, max = Math.max(20, s.bound || 0, ...qs), bw = cw / HIST;
    g += L(w - 14, 25, `${qs.length ? qs[qs.length - 1] : 0} waiting`, { anchor: 'end', halo: false, weight: 800 });
    g += `<line x1="${cx}" y1="${top + ch}" x2="${cx + cw}" y2="${top + ch}" stroke="var(--line)" stroke-width="2"/>`;
    qs.forEach((q, i) => { const x = cx + (HIST - qs.length + i) * bw, hh = (ch * q) / max; g += rect(x + 1, top + ch - hh, Math.max(1, bw - 2), hh, q > (s.bound || 1e9) - 1 && s.bound ? AMBER : KRAFT, { rx: 1 }); });
    if (s.bound) { const y = top + ch - (ch * s.bound) / max; g += `<line x1="${cx}" y1="${f1(y)}" x2="${cx + cw}" y2="${f1(y)}" stroke="#a86d00" stroke-width="2" stroke-dasharray="6 5"/>`; }
    // arrivals and served as two lines over the bars, scaled to their own axis
    const am = Math.max(4, ...s.h.a, ...s.h.s), line = (arr, col) => (arr.length > 1 ? `<polyline points="${arr.map((v, i) => `${f1(cx + (HIST - arr.length + i + 0.5) * bw)},${f1(top + ch - (ch * Math.min(v, am)) / am)}`).join(' ')}" fill="none" stroke="${col}" stroke-width="2.5" stroke-linejoin="round"/>` : '');
    g += line(s.h.a, BAD) + line(s.h.s, OK);
    const ly = top + ch + 24, half = cw / 2;
    g += rect(cx, ly - 10, 14, 10, KRAFT) + L(cx + 20, ly, 'waiting', { anchor: 'start', halo: false, weight: 600 });
    g += `<line x1="${f1(cx + half * 0.55)}" y1="${ly - 5}" x2="${f1(cx + half * 0.55 + 16)}" y2="${ly - 5}" stroke="${BAD}" stroke-width="3"/>` + L(cx + half * 0.55 + 22, ly, 'arrived/s', { anchor: 'start', halo: false, weight: 600 });
    g += `<line x1="${f1(cx + half * 1.25)}" y1="${ly - 5}" x2="${f1(cx + half * 1.25 + 16)}" y2="${ly - 5}" stroke="${OK}" stroke-width="3"/>` + L(cx + half * 1.25 + 22, ly, 'served/s', { anchor: 'start', halo: false, weight: 600 });
    g += L(cx, ly + 22, s.bound ? `dashed: the bound (${s.bound})` : 'queue length = arrived − served, summed', { anchor: 'start', halo: false, fill: 'var(--mute)', weight: 600 });
    return { g, h };
  }
  const move = (svg, x, y) => `<g transform="translate(${f1(x)},${f1(y)})">${svg}</g>`;

  /** Every message on the pier, front first, as plain {p, a} for drawing. */
  const leaseAge = (s, c) => { const m = c.buf.filter((x) => !x.st); return m.length ? s.t - Math.min(...m.map((x) => x.at)) : -1; };
  const KEY = [['order', KRAFT], ['retried', AMBER], ['malformed', PURP], ['delivered again', BAD]];
  function legend(x, y, maxW) { let g = '', cx = x, cy = y; KEY.forEach(([t, c]) => { const w = 22 + t.length * 7.6 + 14; if (cx + w > x + maxW) { cx = x; cy += 22; } g += rect(cx, cy - 11, 13, 13, c) + L(cx + 19, cy, t, { anchor: 'start', halo: false, weight: 600 }); cx += w; }); return { g, h: cy - y + 22 }; }
  const pierList = (s, max) => { const out = []; for (const g of s.q) { for (let j = 0; j < g.n && out.length < max; j++) out.push({ i: g.i + j, p: g.p, a: g.a, r: g.r }); if (out.length >= max) break; } return out; };

  function wide(ctx, s) {
    const W = ctx.w, pad = 16, GX = 13, GY = 6;
    const sc = Math.min(52, (W - 2 * pad) / (GX + GY)), ox = pad + GY * sc, oy = pad + 1.6 * sc;
    const I = NX.iso(ox, oy, sc), P = I.P;
    /** keep a label inside the stage: est. width from its length */
    const fit = (x, t, anchor = 'middle', size = 13) => { const w = t.length * size * 0.6; return anchor === 'start' ? Math.min(x, W - pad - w) : Math.max(pad + w / 2, Math.min(x, W - pad - w / 2)); };
    let g = I.tile(0, 0, GX, GY, SEA, { op: 0.22 }); // the harbour water
    const items = [], tags = [];
    // producers: two shops on the quay
    g += I.tile(0, 0.6, 2.1, 4.6, 'var(--kraft)', { op: 0.75 });
    [[0.45, 1.2], [0.45, 3.4]].forEach(([x, y]) => items.push({ d: x + y + 1, g: I.block(x, y, 0, 1.0, 0.9, 0.55, '#e07a5f') }));
    const sp = P(0.2, 0.9, 0.7);
    tags.push(L(sp[0], sp[1] - 4, 'Shops', { size: 15, weight: 800 }));
    const ap = P(1.05, 5.6, 0);
    tags.push(L(ap[0], ap[1] + 14, s.last ? `${s.last.A} sent/s` : s.mode === 'sandbox' ? `${s.rate} sent/s` : 'publishing', { weight: 800, fill: s.last && s.last.rej ? '#a86d00' : 'var(--ink)' }));
    // the pier: back of the queue at x=2.4, front at x=8.6
    const PX0 = 2.4, PX1 = 8.6, PY = 2.1, slots = 24, per = 12, cw = (PX1 - PX0) / per;
    g += I.block(PX0 - 0.1, PY - 0.1, -0.15, PX1 - PX0 + 0.2, 1.4, 0.15, '#a6814c');
    const pier = pierList(s, slots);
    pier.forEach((m, j) => { const row = Math.floor(j / per), col = j % per, x = PX1 - (col + 1) * cw + 0.06, y = PY + 0.08 + row * 0.62; items.push({ d: x + y + 0.5, g: I.block(x, y, 0, cw - 0.12, 0.5, 0.36, crateCol(m)) }); });
    const qn = waiting(s), extra = qlen(s) - pier.length;
    if (s.bound) { const bpos = Math.min(s.bound, slots), col = (bpos - 1) % per, row = Math.floor((bpos - 1) / per); if (s.bound <= slots) { const x = PX1 - (col + 1) * cw - 0.02; g += I.link([x, PY + row * 0.62, 0.02], [x, PY + row * 0.62 + 0.62, 0.02], { color: '#a86d00', width: 4, dash: '5 4' }); } }
    const qp = P((PX0 + PX1) / 2 - 0.4, PY - 0.7, 0.2);
    tags.push(L(qp[0], qp[1] - 6, `Queue: ${qn} waiting${s.bound ? ` (bound ${s.bound})` : ''}`, { weight: 800, size: 15 }));
    if (extra > 0) { const ep = P(PX0 - 0.2, PY + 1.6, 0); tags.push(L(ep[0], ep[1] + 16, `+${extra} more`, { weight: 800, fill: 'var(--red)' })); }
    const fp = P(PX1 + 0.1, PY + 1.55, 0);
    tags.push(L(fp[0] + 4, fp[1] + 18, 'front', { fill: 'var(--mute)', anchor: 'start' }));
    // backoff raft
    if (s.dly.length || POL[s.pol].back) {
      g += I.tile(4.4, 4.3, 2.4, 1.0, 'var(--kraft)', { op: 0.6 });
      s.dly.slice(0, 8).forEach((m, j) => items.push({ d: 4.5 + (j % 4) * 0.55 + 4.4 + 0.5, g: I.block(4.5 + (j % 4) * 0.55, 4.4 + Math.floor(j / 4) * 0.45, 0, 0.42, 0.38, 0.3, AMBER) }));
      const bp = P(5.6, 5.5, 0);
      tags.push(L(bp[0], bp[1] + 16, `Backoff: ${s.dly.length} waiting to retry`, { weight: 700, fill: 'var(--mute)' }));
    }
    // dead-letter queue
    g += I.tile(9.2, 4.4, 2.6, 1.2, '#6d6056', { op: 0.35 });
    s.dlq.slice(-8).forEach((m, j) => items.push({ d: 9.3 + (j % 4) * 0.6 + 4.5 + 0.5, g: I.block(9.3 + (j % 4) * 0.6, 4.5 + Math.floor(j / 4) * 0.5, 0, 0.45, 0.4, 0.3, m.p ? PURP : BAD) }));
    const dp = P(10.5, 5.75, 0);
    tags.push(L(dp[0], dp[1] + 16, `Dead letters: ${s.dlq.length}`, { weight: 800, fill: s.dlqGood ? 'var(--red)' : 'var(--ink)' }));
    // consumers: cranes in two columns
    const n = s.cons.length, colN = n > 4 ? 2 : 1;
    s.cons.forEach((c, k) => {
      const col = colN === 2 ? k % 2 : 0, row = colN === 2 ? Math.floor(k / 2) : k, x = 9.7 + col * 1.6, y = 0.2 + row * (colN === 2 ? 1.0 : 1.0);
      const fill = c.down ? '#9a9a9a' : c.boot ? '#c8c0b4' : OK, busy = c.buf.length && !c.down;
      items.push({ d: x + y + 1, g: I.block(x, y, 0, 0.8, 0.75, busy ? 0.75 : 0.55, fill, { label: `C${k + 1}`, op: c.boot ? 0.7 : 1 }) });
      const held = c.buf.slice(0, 6);
      held.forEach((m, j) => items.push({ d: x + 0.85 + y + 0.2 + j * 0.01, g: I.block(x + 0.85 + (j % 3) * 0.28, y + 0.12 + Math.floor(j / 3) * 0.3, 0, 0.24, 0.26, 0.22, m.st ? BAD : crateCol(m)) }));
      if (c.down) { const cp = P(x + 0.4, y + 0.38, 0.6); tags.push(NX.crack(cp[0], cp[1], 0.7)); }
      const age = leaseAge(s, c);
      if (colN === 1 && age >= 0 && !c.down) { const tp = P(x + 1.75, y + 0.45, 0); tags.push(L(fit(tp[0] + 6, `lease ${age}/${s.vis} s`, 'start'), tp[1] + 4, `lease ${age}/${s.vis} s`, { anchor: 'start', weight: 800, fill: age >= s.vis - 1 ? 'var(--red)' : 'var(--ink)' })); }
    });
    const ct = P(9.7 + (colN === 2 ? 1.6 : 0.8), 0.0, 1.2);
    const ctT = `Consumers: ${n} · prefetch ${s.pref}`;
    tags.push(L(fit(ct[0], ctT, 'middle', 15), ct[1] - 6, ctT, { weight: 800, size: 15 }));
    // flow arrows: shops to pier, pier to consumers
    g += I.link([2.1, 2.8, 0.05], [PX0 - 0.1, 2.8, 0.05], { color: 'var(--thread)', width: 3 });
    g += I.link([PX1 + 0.1, 2.8, 0.05], [9.65, 2.8, 0.05], { color: 'var(--thread)', width: 3 });
    items.sort((a, b) => a.d - b.d).forEach((it) => { g += it.g; });
    g += tags.join('') + legend(pad, pad + 10, Math.min(420, W * 0.45)).g;
    if (outage(s)) { const op = P(11.6, 2.5, 0.2); g += NX.sheet(op[0] - 70, op[1] - 4, 140, 30, { fill: BAD, r: 5 }) + L(op[0], op[1] + 16, 'provider down', { fill: '#fff', halo: false, weight: 800 }); }
    const isoH = Math.ceil(oy + ((GX + GY) * sc) / 2 + 22);
    // panels under the harbour
    const two = W >= 860, pw = two ? Math.floor((W - 2 * pad - 18) / 2) : W - 2 * pad;
    const A = chart(s, pw), B = ledger(s, pw);
    let y = isoH + 8;
    if (two) { g += move(A.g, pad, y) + move(B.g, pad + pw + 18, y); y += Math.max(A.h, B.h); }
    else { g += move(A.g, pad, y); y += A.h + 16; g += move(B.g, pad, y); y += B.h; }
    return { svg: g, h: y + pad + 6 };
  }

  function narrow(ctx, s) {
    const W = ctx.w, pad = 12, fw = W - 2 * pad;
    let y = pad, g = '';
    const down = () => { g += NX.arrow(W / 2, y + 2, W / 2, y + 14, { head: 8, width: 2, color: 'var(--mute)' }); y += 18; };
    g += NX.sheet(pad, y, fw, 40, { fill: '#e07a5f' }) + L(pad + 14, y + 26, 'Shops', { anchor: 'start', weight: 800, halo: false, fill: '#fff' }) + L(W - pad - 14, y + 26, s.last ? `${s.last.A} sent/s${s.last.rej ? `, ${s.last.rej} refused` : ''}` : 'publishing', { anchor: 'end', halo: false, fill: '#fff', weight: 800 });
    y += 40; down();
    // the queue as rows of crates, front at the top left
    const per = Math.max(6, Math.floor((fw - 20) / 26)), rows = 3, pier = pierList(s, per * rows), qn = waiting(s);
    const qh = 40 + rows * 26 + 8;
    g += NX.sheet(pad, y, fw, qh) + L(pad + 12, y + 24, `Queue: ${qn} waiting${s.bound ? ` (bound ${s.bound})` : ''}`, { anchor: 'start', weight: 800, halo: false });
    pier.forEach((m, j) => { const x = pad + 12 + (j % per) * 26, yy = y + 36 + Math.floor(j / per) * 26; g += rect(x, yy, 22, 22, crateCol(m), { rx: 3 }); });
    if (qlen(s) > pier.length) g += L(W - pad - 12, y + 24, `+${qlen(s) - pier.length}`, { anchor: 'end', halo: false, weight: 800, fill: 'var(--red)' });
    y += qh + 8;
    const lg = legend(pad + 4, y + 12, fw - 8); g += lg.g; y += lg.h - 4; down();
    const cols = fw < 340 ? 2 : 3, cw = (fw - (cols - 1) * 8) / cols, slots = Math.max(s.cons.length, s.maxC);
    for (let k = s.cons.length; k < slots; k++) { const cx = pad + (k % cols) * (cw + 8), cy = y + Math.floor(k / cols) * 58; g += NX.sheet(cx, cy, cw, 50, { fill: 'none', stroke: 'var(--line)', dash: '5 4', shadow: false }) + L(cx + cw / 2, cy + 30, 'spare', { halo: false, fill: 'var(--mute)', weight: 600 }); }
    s.cons.forEach((c, k) => {
      const cx = pad + (k % cols) * (cw + 8), cy = y + Math.floor(k / cols) * 58, fill = c.down ? '#9a9a9a' : c.boot ? '#c8c0b4' : OK, tf = NX.onCol(fill);
      g += NX.sheet(cx, cy, cw, 50, { fill }) + L(cx + 10, cy + 21, `C${k + 1}`, { anchor: 'start', halo: false, weight: 800, fill: tf });
      const age = leaseAge(s, c);
      g += L(cx + cw - 10, cy + 21, c.down ? 'crashed' : c.boot ? 'starting' : age >= 0 ? `${age}/${s.vis} s` : '', { anchor: 'end', halo: false, fill: tf, weight: 700 });
      c.buf.slice(0, Math.floor((cw - 20) / 16)).forEach((m, j) => { g += rect(cx + 10 + j * 16, cy + 30, 12, 12, m.st ? BAD : crateCol(m), { rx: 2 }); });
    });
    y += Math.ceil(slots / cols) * 58 + 2;
    const hw = (fw - 8) / 2;
    g += NX.sheet(pad, y, hw, 46, { fill: 'var(--tint)' }) + L(pad + hw / 2, y + 20, 'Backoff', { halo: false, weight: 800 }) + L(pad + hw / 2, y + 38, `${s.dly.length} waiting`, { halo: false });
    g += NX.sheet(pad + hw + 8, y, hw, 46, { fill: s.dlqGood ? '#f3c9cf' : 'var(--tint)' }) + L(pad + hw * 1.5 + 8, y + 20, 'Dead letters', { halo: false, weight: 800, fill: s.dlqGood ? '#2b2420' : 'var(--ink)' }) + L(pad + hw * 1.5 + 8, y + 38, `${s.dlq.length}`, { halo: false, fill: s.dlqGood ? '#9e1824' : 'var(--ink)', weight: 800 });
    y += 46;
    y += 10; g += NX.sheet(pad, y, fw, 32, { fill: outage(s) ? BAD : 'var(--tint)' }) + L(W / 2, y + 21, outage(s) ? 'card provider down: charges fail' : 'card provider: up', { halo: false, fill: outage(s) ? '#fff' : 'var(--mute)', weight: 800 }); y += 32;
    y += 16;
    [chart(s, fw), ledger(s, fw)].forEach((P2) => { g += move(P2.g, pad, y); y += P2.h + 14; });
    return { svg: g, h: Math.ceil(y + pad - 14) };
  }

  function controls(s) {
    const has = (k) => s.levers.includes(k);
    let c = '';
    if (has('cons')) c += `<h4>Consumers: ${s.cons.length} (each serves ${f1(engine._.perCons(s))} a second)</h4>` + btn('cons', 'Remove one', { p: { d: -1 }, off: s.cons.length <= 1 }) + btn('cons', 'Add one', { p: { d: 1 }, off: s.cons.length >= s.maxC });
    if (has('pref')) c += '<h4>Prefetch: messages a consumer may hold at once</h4>' + PREF.map((v) => btn('pref', String(v), { p: { value: v }, pressed: s.pref === v })).join('');
    if (has('vis')) c += '<h4>Visibility timeout</h4>' + VIS.map((v) => btn('vis', `${v} s`, { p: { value: v }, pressed: s.vis === v })).join('');
    if (has('policy')) c += `<h4>When an order fails</h4><select data-a="policy" aria-label="Retry policy">${POLS.map((k) => `<option value="${k}"${k === s.pol ? ' selected' : ''}>${NX.esc(POL[k].name)}</option>`).join('')}</select>`;
    if (has('idem')) c += '<h4>Consumer safety</h4>' + btn('idem', 'Idempotency keys', { pressed: s.idem });
    if (has('bound')) c += '<h4>Queue bound (refuse new orders past it)</h4>' + BOUNDS.map((v) => btn('bound', v ? String(v) : 'none', { p: { value: v }, pressed: s.bound === v })).join('');
    if (has('rate')) c += `<h4>Arrivals: ${s.rate} orders a second</h4><input type="range" min="0" max="10" step="1" value="${s.rate}" data-a="rate" aria-label="Orders a second">`;
    if (has('burst')) c += '<h4>Make trouble</h4>' + btn('burst', 'Burst of 30', { off: !!s.burst }) + btn('poison', 'Malformed order', { off: !!s.poisonNext }) + btn('outage', 'Provider outage', { pressed: s.outOn }) + btn('crash', 'Crash a consumer', { off: s.crashNext >= 0 || !s.cons.some((x) => !x.down && x.buf.length) });
    return c;
  }

  NX.registerSim({
    id: ID, title: 'Queue Quay', engine,
    howto: {
      tap: 'Add or remove consumers and set prefetch, the visibility timeout, retries and idempotency keys in the panel, then press Run. Orders queue on the quay and consumers take them.',
      win: 'Meet the goal: every order served in time, nobody charged twice, bad orders parked, and the broker under its memory limit.',
      terms: [['consumer', 'a worker that takes orders from the queue'], ['ack', "the consumer's word that an order is done, so the queue can delete it"], ['visibility timeout', 'how long a taken order stays hidden before the queue hands it out again'], ['idempotency key', 'an order ID the consumer checks so a repeat is not charged twice'], ['dead-letter queue', 'where orders that keep failing are parked']],
    },
    sandbox: 'Free play on the harbour: set the arrival rate, consumers, prefetch, timeout, retries, idempotency and the queue bound, then make trouble.',
    view: {
      tickMs: 600,
      render(ctx, s) {
        const out = ctx.narrow ? narrow(ctx, s) : wide(ctx, s);
        const cap = capacity(s);
        const say = s.msg || (s.mode === 'challenge' ? INTRO[s.level] : SAY0);
        return {
          svg: out.svg, h: out.h, controls: controls(s), say,
          stats: [
            { label: 'waiting in the queue', value: waiting(s) },
            { label: 'served a second (capacity)', value: f1(cap) },
            { label: 'wait for a new order', value: waiting(s) && cap ? `≈${Math.round(waiting(s) / cap)} s` : waiting(s) ? '∞' : '0 s' },
            { label: 'charged twice', value: s.dup },
          ],
        };
      },
    },
  });
})(typeof window !== 'undefined' ? window : globalThis);

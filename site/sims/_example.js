/* Example sim for docs/SIM_CONTRACT.md: "Queue Bakery". Customers arrive on each tick; serve them in order.
   Small on purpose: it shows every part of the contract (levels, realtime ticks, demo scripts, invariants,
   telemetry, iso drawing, controls, two-step UI state) in one readable file. Not listed in the Workshop. */
(function (root) {
  'use strict';
  const ID = '_example';
  const LEVELS = [
    { title: 'Morning rush', goal: 'Serve 5 customers before the queue grows past 5.', every: 2, need: 5, cap: 5 },
    { title: 'Lunch', goal: 'Serve 8 with a customer arriving every tick. Never serve from the back.', every: 1, need: 8, cap: 4 },
    { title: 'Festival', goal: 'Serve 10; the queue may hold only 3.', every: 1, need: 10, cap: 3 },
  ];
  const clone = (s) => JSON.parse(JSON.stringify(s));
  const engine = {
    id: ID, domain: 'dsa', realtime: true, levels: LEVELS,
    create({ mode = 'sandbox', level = 0, seed = 7 } = {}) {
      const L = mode === 'challenge' ? LEVELS[level] : { every: 2, need: Infinity, cap: Infinity };
      return { mode, level, seed, t: 0, next: 1, queue: [], served: 0, complaints: 0, every: L.every, need: L.need === Infinity ? null : L.need, cap: L.cap === Infinity ? null : L.cap, last: '' };
    },
    actions(s) { return [{ type: 'tick' }, { type: 'serve' }, { type: 'serve_back' }]; },
    apply(s, a) {
      const n = clone(s);
      if (a.type === 'tick') { n.t++; if (n.t % n.every === 0) n.queue.push(n.next++); n.last = 'tick'; return n; }
      if (a.type === 'serve') { if (!n.queue.length) return s; n.queue.shift(); n.served++; n.last = 'served the front'; return n; }
      if (a.type === 'serve_back') { if (!n.queue.length) return s; n.queue.pop(); n.served++; n.complaints++; n.last = 'served the back: someone jumped the queue'; return n; }
      return s;
    },
    status(s) {
      if (s.mode !== 'challenge') return { phase: 'playing' };
      if (s.cap != null && s.queue.length > s.cap) return { phase: 'lost', reason: 'the queue overflowed' };
      if (s.complaints >= 2) return { phase: 'lost', reason: 'customers complained about queue-jumping' };
      if (s.served >= s.need) return { phase: 'won', score: Math.max(0, 100 - s.t * 2 - s.complaints * 20) };
      return { phase: 'playing' };
    },
    invariants(s) {
      const e = [];
      if (s.served < 0 || s.complaints < 0) e.push('negative counter');
      if (new Set(s.queue).size !== s.queue.length) e.push('duplicate customer');
      if (s.queue.some((q, i) => i && q < s.queue[i - 1])) e.push('queue out of arrival order');
      return e;
    },
    telemetry(prev, next, a) {
      const ev = [];
      if (a.type === 'serve' && next.served > prev.served) ev.push('splice_performed');
      if (a.type === 'serve_back' && next.served > prev.served) ev.push('access_cost_compared');
      if (engine.status(next).phase === 'won' && engine.status(prev).phase !== 'won') ev.push('ops_counter_predicted');
      return ev;
    },
    demo: {
      win: { opts: { mode: 'challenge', level: 0 }, actions: [{ type: 'tick' }, { type: 'tick' }, { type: 'serve' }, { type: 'tick' }, { type: 'tick' }, { type: 'serve' }, { type: 'tick' }, { type: 'tick' }, { type: 'serve' }, { type: 'tick' }, { type: 'tick' }, { type: 'serve_back' }, { type: 'tick' }, { type: 'tick' }, { type: 'serve' }] },
      loss: { opts: { mode: 'challenge', level: 2 }, actions: [{ type: 'tick' }, { type: 'tick' }, { type: 'tick' }, { type: 'tick' }] },
    },
  };
  if (typeof module !== 'undefined' && module.exports) { module.exports = engine; return; }

  const NX = root.NX;
  NX.registerSim({
    id: ID, title: 'Queue Bakery', engine,
    sandbox: 'Customers arrive on each tick. Serve from the front (FIFO) or from the back (LIFO) and watch what each does.',
    view: {
      tickMs: 600,
      render(ctx, s) {
        const cells = 8, I = NX.isoFit(ctx.w, cells, 2, 2.2, 18, ctx.narrow ? 34 : 52);
        let g = I.tile(0, 0, cells, 2, 'var(--kraft)') + I.block(0, 0, 0, 1, 2, 1.1, '#a8794c', { label: 'Till' });
        s.queue.forEach((c, i) => { g += I.token(1.6 + i * 0.85, 1, 0.5, '#f0b43c', { label: String(c), attrs: i === 0 ? `data-a="serve" aria-label="Serve customer ${c}"` : '' }); });
        if (!s.queue.length) { const p = I.P(4, 1, 0.6); g += NX.label(p[0], p[1], 'No one waiting', { size: 14, fill: 'var(--mute)' }); }
        const controls = `<button type="button" data-a="serve" ${s.queue.length ? '' : 'disabled'}>Serve the front</button><button type="button" data-a="serve_back" ${s.queue.length ? '' : 'disabled'}>Serve the back</button>`;
        return {
          svg: g, h: I.h, controls,
          say: s.last ? `t=${s.t}: ${s.last}.` : 'Press Run or Step to open the doors.',
          stats: [{ label: 'served', value: s.served + (s.need ? ` / ${s.need}` : '') }, { label: 'in queue', value: s.queue.length + (s.cap != null ? ` / ${s.cap}` : '') }, { label: 'complaints', value: s.complaints }],
        };
      },
    },
  });
})(typeof window !== 'undefined' ? window : globalThis);

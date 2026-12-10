/* Partition Panic (System Design Studio). A replicated key across N nodes in two data centres.
   Each tick every client writes, then reads. A write goes to every reachable replica and succeeds when W of them
   have applied it; a read asks replicas and returns what the fastest R hold. A lagging replica answers quickly but
   applies writes late, so a read that meets only lagging copies is stale: R + W > N makes every read set meet every
   write set. During a partition a node can reach only its own side. CP refuses an operation that cannot gather its
   quorum; AP (a sloppy quorum) accepts it on whatever is reachable. On healing, concurrent writes from the two sides
   are resolved by last-writer-wins (one side's writes are lost) or merged (a shopping cart keeps both). */
(function (root) {
  'use strict';
  const ID = 'partition-panic';
  const NAMES = 'ABCDE', TICK = 1000, TIMEOUT = 800;
  // per node: response time (ms), how long it takes to apply a write it receives (ms), side (0 left, 1 right)
  const NODES3 = [{ r: 6, ap: 1800, side: 0 }, { r: 10, ap: 350, side: 0 }, { r: 15, ap: 0, side: 1 }];
  const NODES5 = [{ r: 6, ap: 1800, side: 0 }, { r: 12, ap: 300, side: 0 }, { r: 16, ap: 0, side: 0 }, { r: 22, ap: 0, side: 1 }, { r: 260, ap: 0, side: 1 }];
  const NODES5P = [{ r: 8, ap: 0, side: 0 }, { r: 12, ap: 0, side: 0 }, { r: 16, ap: 0, side: 0 }, { r: 14, ap: 0, side: 1 }, { r: 18, ap: 0, side: 1 }];
  const LEVELS = [
    { title: 'Overlap', goal: 'Three replicas. A answers fastest but applies writes about 2 seconds late, B about 0.35 seconds late. Over 10 ticks: no stale read and no request timing out (0.8 s).', nodes: NODES3, ticks: 10, R: 1, W: 1, clients: [0], lock: ['mode', 'merge', 'cut'], staleMax: 0, availMin: 1 },
    { title: 'The slow replica', goal: 'Five replicas: A and B apply late, E answers slowly (about 260 ms). Over 10 ticks: no stale read, no failure, p95 under 100 ms.', nodes: NODES5, ticks: 10, R: 5, W: 5, clients: [0], lock: ['mode', 'merge', 'cut'], staleMax: 0, availMin: 1, p95: 100 },
    { title: 'Split brain', goal: 'An account balance on five replicas, three on the left. The link breaks on tick 3 and heals on tick 8. Lose no write, serve no stale balance, and keep at least half the requests working.', nodes: NODES5P, ticks: 10, R: 2, W: 2, clients: [0, 1], cut: [3, 8], lock: ['merge', 'cut'], staleMax: 0, lostMax: 0, availMin: 0.5, mode: 'ap' },
    { title: 'Shopping cart', goal: 'Now it is a shopping cart: adding an item must always work (95% of requests or more) and no added item may vanish after the network heals. Brief staleness is fine.', nodes: NODES5P, ticks: 10, R: 3, W: 3, clients: [0, 1], cut: [3, 8], lock: ['cut'], lostMax: 0, availMin: 0.95, mode: 'cp', cart: true },
  ];
  const SAND = { nodes: NODES5P, ticks: 0, R: 2, W: 2, clients: [0, 1], lock: [], mode: 'cp' };
  const clone = (s) => JSON.parse(JSON.stringify(s));
  const lcg = (x) => ((Math.imul(x, 1103515245) + 12345) >>> 0) & 0x7fffffff;
  const Ldef = (s) => (s.mode === 'challenge' ? LEVELS[s.level] : SAND);
  const cutNow = (s, L) => (L.cut ? s.t >= L.cut[0] && s.t < L.cut[1] : s.cut);
  const reach = (s, side, cut) => s.nodes.map((n, i) => i).filter((i) => !cut || s.nodes[i].side === side);
  const ins = (arr, id) => { if (!arr.includes(id)) { arr.push(id); arr.sort((a, b) => a - b); } };
  function heal(x, L) {
    // hinted handoff / anti-entropy: every replica gets every write it missed
    x.pending.forEach((p) => ins(x.nodes[p.node].h, p.id)); x.pending = [];
    const all = [...new Set(x.nodes.flatMap((n) => n.h))].sort((a, b) => a - b);
    const part = x.writes.filter((w) => w.acked && w.cut);
    const sides = [0, 1].map((sd) => part.filter((w) => w.side === sd));
    let lost = [];
    if (sides[0].length && sides[1].length && !(x.merge === 'merge')) {
      // last writer wins: the side whose newest write is older loses every write it accepted while cut off
      const win = Math.max(...part.map((w) => w.id)), loser = part.find((w) => w.id === win).side ? 0 : 1;
      lost = sides[loser].map((w) => w.id);
    }
    x.nodes.forEach((n) => { n.h = all.filter((id) => !lost.includes(id)); });
    x.writes.forEach((w) => { if (lost.includes(w.id)) w.gone = true; });
    x.lost += lost.length; x.lostIds = lost; x.healed = true;
    return lost.length;
  }
  const engine = {
    id: ID, domain: 'swe', realtime: true, levels: LEVELS,
    create({ mode = 'sandbox', level = 0, seed = 7 } = {}) {
      const L = mode === 'challenge' ? LEVELS[level] : SAND;
      return { mode, level, seed, rng: (seed * 16807 + 3) % 2147483647 || 1, t: 0, n: L.nodes.length, R: L.R, W: L.W, cmode: L.mode || 'cp', merge: 'lww', cut: false,
        nodes: L.nodes.map((n) => ({ ...n, h: [] })), pending: [], writes: [], next: 1, ops: 0, okOps: 0, stale: 0, lost: 0, lostIds: [], lat: [], log: [], healed: false, last: null, why: '', msg: '', done: false };
    },
    actions(s) {
      const L = Ldef(s), lk = (k) => L.lock.includes(k), out = [{ type: 'tick' }];
      if (s.W > 1) out.push({ type: 'W', value: s.W - 1 }); if (s.W < s.n) out.push({ type: 'W', value: s.W + 1 });
      if (s.R > 1) out.push({ type: 'R', value: s.R - 1 }); if (s.R < s.n) out.push({ type: 'R', value: s.R + 1 });
      if (!lk('mode')) out.push({ type: 'mode', value: s.cmode === 'cp' ? 'ap' : 'cp' });
      if (!lk('merge')) out.push({ type: 'merge', value: s.merge === 'lww' ? 'merge' : 'lww' });
      if (!lk('cut')) out.push({ type: 'cut' });
      return out;
    },
    apply(s, a) {
      if (engine.status(s).phase !== 'playing') return s;
      const L = Ldef(s), lk = (k) => L.lock.includes(k);
      if (a.type === 'W' || a.type === 'R') { const v = Math.round(+a.value); if (!(v >= 1 && v <= s.n) || v === s[a.type]) return s; const x = clone(s); x[a.type] = v; x.msg = `${a.type === 'W' ? 'Writes' : 'Reads'} now wait for ${v} of ${x.n} replicas. R + W = ${x.R + x.W} ${x.R + x.W > x.n ? `> N = ${x.n}: every read set overlaps every write set` : `≤ N = ${x.n}: a read can miss the latest write`}.`; return x; }
      if (a.type === 'mode') { if (lk('mode') || !['cp', 'ap'].includes(a.value) || a.value === s.cmode) return s; const x = clone(s); x.cmode = a.value; x.msg = a.value === 'cp' ? 'CP: an operation that cannot reach its quorum is refused. Correct, but unavailable on the small side of a partition.' : 'AP: an operation that cannot reach its quorum is accepted by whatever replicas it can reach (a sloppy quorum). Always available, but the two sides can disagree.'; return x; }
      if (a.type === 'merge') { if (lk('merge') || !['lww', 'merge'].includes(a.value) || a.value === s.merge) return s; const x = clone(s); x.merge = a.value; x.msg = a.value === 'lww' ? 'On healing, the newest write wins and concurrent writes from the other side are dropped.' : 'On healing, both sides’ items are kept: the cart is the union of everything added.'; return x; }
      if (a.type === 'cut') { if (lk('cut')) return s; const x = clone(s); x.cut = !x.cut; if (!x.cut) { const n = heal(x, L); x.msg = `The network healed and replicas swapped what they missed.${n ? ` ${n} write${n > 1 ? 's were' : ' was'} lost to last-writer-wins.` : ''}`; } else x.msg = 'The link between the two data centres is cut. Each side can reach only its own replicas.'; x.healed = false; return x; }
      if (a.type !== 'tick') return s;
      const x = clone(s); x.t++;
      const cut = cutNow(x, L), wasCut = cutNow(s, L);
      let healMsg = '';
      if (L.cut && wasCut && !cut) { const n = heal(x, L); healMsg = `The network healed. ${n ? `Last-writer-wins dropped ${n} write${n > 1 ? 's' : ''} from the side that lost.` : 'Nothing was lost.'} `; }
      // deliveries due by now (writes a replica received earlier and has finished applying)
      const T0 = x.t * TICK;
      x.pending = x.pending.filter((p) => { if (p.ms <= T0) { ins(x.nodes[p.node].h, p.id); return false; } return true; });
      const jit = (i) => { x.rng = lcg(x.rng); return Math.round(x.nodes[i].r * (0.5 + (x.rng % 1000) / 1000)); };
      const has = (i, id, at) => x.nodes[i].h.includes(id) || x.pending.some((p) => p.node === i && p.id === id && p.ms <= at);
      const view = (i, at) => [...new Set(x.nodes[i].h.concat(x.pending.filter((p) => p.node === i && p.ms <= at).map((p) => p.id)))];
      const ops = [];
      L.clients.forEach((side) => {
        const rs = reach(x, side, cut), tB = T0 + side * 300;
        // ---- write: sent to every reachable replica; done when W of them have applied it ----
        const id = x.next++, land = rs.map((i) => ({ i, at: jit(i) + x.nodes[i].ap })).sort((p, q) => p.at - q.at || p.i - q.i);
        const need = x.W, sloppy = x.cmode === 'ap' && cut && rs.length < need && rs.length > 0;
        const lat = rs.length >= need ? land[need - 1].at : sloppy ? land[land.length - 1].at : null, ok = lat != null && lat <= TIMEOUT;
        land.forEach((k) => x.pending.push({ node: k.i, id, ms: tB + k.at }));
        x.nodes.forEach((n, i) => { if (!rs.includes(i)) x.pending.push({ node: i, id, ms: 1e15 }); });
        x.writes.push({ id, t: x.t, side, acked: ok, cut });
        x.ops++; if (ok) { x.okOps++; x.lat.push(lat); }
        ops.push({ kind: 'w', side, id, ok, lat: lat == null ? null : Math.min(lat, 9999), acks: ok ? land.slice(0, sloppy ? land.length : need).map((k) => k.i) : [], why: ok ? (sloppy ? 'sloppy' : '') : rs.length < need && !sloppy ? `only ${rs.length} of ${need} replicas reachable` : 'timed out waiting for a late or slow replica' });
        // ---- read: right after the write; the fastest R replicas answer with what they hold when asked ----
        const tR = tB + Math.min(lat == null ? 0 : lat, TIMEOUT), resp = rs.map((i) => ({ i, at: jit(i) })).sort((p, q) => p.at - q.at || p.i - q.i), rneed = x.R, rsl = x.cmode === 'ap' && cut && rs.length < rneed && rs.length > 0;
        const rok = rs.length >= rneed || rsl, got = rok ? resp.slice(0, Math.min(rneed, resp.length)) : [];
        const seen = [...new Set(got.flatMap((g) => view(g.i, tR + g.at)))];
        const acked = x.writes.filter((w) => w.acked && !w.gone).map((w) => w.id);
        const latest = acked.length ? Math.max(...acked) : 0, val = seen.length ? Math.max(...seen) : 0;
        const missing = L.cart ? acked.filter((w) => !seen.includes(w)).length : latest > val ? 1 : 0;
        const rl = rok ? got[got.length - 1].at : null, rgood = rok && rl <= TIMEOUT;
        x.ops++; if (rgood) { x.okOps++; x.lat.push(rl); if (missing) x.stale++; }
        ops.push({ kind: 'r', side, ok: rgood, lat: rl, from: got.map((g) => g.i), val, stale: rgood && missing > 0, why: rok ? 'timed out' : `only ${rs.length} of ${rneed} replicas reachable` });
        void has;
      });
      // by the end of the tick, replicas have applied what reached them in time
      x.pending = x.pending.filter((p) => { if (p.ms < T0 + TICK) { ins(x.nodes[p.node].h, p.id); return false; } return true; });
      x.last = ops; x.log = ops.concat(x.log).slice(0, 8);
      if (x.lat.length > 40) x.lat = x.lat.slice(-40);
      // keep the history short in endless sandbox play
      if (x.next > 60) { const cut0 = x.next - 40; x.writes = x.writes.filter((w) => w.id >= cut0); x.nodes.forEach((n) => { n.h = n.h.filter((id) => id >= cut0); }); x.pending = x.pending.filter((p) => p.id >= cut0); }
      const p95 = engine._p95(x.lat), avail = x.okOps / Math.max(1, x.ops);
      const w = ops.find((o) => o.kind === 'w' && !o.ok), r = ops.find((o) => o.kind === 'r' && o.stale);
      x.msg = healMsg + ops.map((o) => `${L.clients.length > 1 ? (o.side ? 'Right' : 'Left') + ' client ' : ''}${o.kind === 'w' ? `wrote #${o.id}${o.ok ? ` (${o.acks.length} ack${o.acks.length === 1 ? '' : 's'}${o.why === 'sloppy' ? ', sloppy' : ''})` : `: failed, ${o.why}`}` : o.ok ? `read #${o.val}${o.stale ? ' (stale)' : ''} from ${o.from.map((i) => NAMES[i]).join('')}` : `read failed: ${o.why}`}`).join('; ') + '.';
      if (s.mode === 'challenge') {
        const RW = `R + W = ${x.R + x.W}`;
        if (L.lostMax != null && x.lost > L.lostMax) x.why = L.cart ? `${x.lost} item${x.lost > 1 ? 's' : ''} vanished from the cart when the network healed: last-writer-wins kept one side's cart and dropped the other's adds. Merge the two sides (a set union) instead of picking a winner.` : `${x.lost} accepted write${x.lost > 1 ? 's were' : ' was'} lost on healing: both sides accepted writes while cut off (${x.cmode === 'ap' ? 'AP accepts on any reachable replica' : `W = ${x.W} is not a majority of ${x.n}`}), and last-writer-wins dropped one side. For a balance, require a majority (W > N/2) and refuse the minority side (CP).`;
        else if (L.staleMax != null && x.stale > L.staleMax) x.why = r && cut ? `a read on the cut-off side returned an old balance: it could not see writes accepted on the other side. Make reads need a majority too (R > N/2), so the small side refuses instead of answering wrong.` : `a read returned an old value: ${RW} is not more than N = ${x.n}, so the replicas it asked (${r ? r.from.map((i) => NAMES[i]).join(', ') : ''}) had not applied the latest write. Pick R and W with R + W > N.`;
        else if (L.availMin === 1 && x.okOps < x.ops) x.why = `a ${w ? 'write' : 'read'} timed out: it waited for ${w && x.W === x.n ? 'every replica, including one that applies late' : 'too many replicas'}. A quorum lets you skip the slowest replicas; you do not need all N.`;
        else if (L.p95 && x.t >= 4 && p95 > L.p95) x.why = `p95 reached ${p95} ms (limit ${L.p95}): with ${x.W === x.n || x.R === x.n ? 'W or R equal to N, every request waits for the slow replica E' : 'these settings requests still wait on the slow replica'}. A quorum smaller than N lets the fast replicas answer.`;
        else if (x.t >= L.ticks) { if (avail < L.availMin) x.why = `only ${Math.round(avail * 100)}% of requests worked (need ${Math.round(L.availMin * 100)}%). ${L.cart ? 'CP refused the cut-off side; a cart should stay writable (AP) and merge later.' : 'Too many operations needed replicas they could not reach.'}`; else x.done = true; }
      }
      return x;
    },
    status(s) {
      if (s.why) return { phase: 'lost', reason: s.why };
      if (s.done) return { phase: 'won', score: Math.max(1, Math.round(60 + 40 * (s.okOps / Math.max(1, s.ops)) - Math.max(0, engine._p95(s.lat) - 40) / 10)) };
      return { phase: 'playing' };
    },
    invariants(s) {
      const e = [];
      if (s.R < 1 || s.W < 1 || s.R > s.n || s.W > s.n) e.push('R or W out of range');
      if (s.nodes.some((n) => n.h.some((id) => id >= s.next))) e.push('a replica holds a write that was never made');
      if (s.okOps > s.ops || s.stale > s.okOps) e.push('counts out of range');
      if (s.nodes.some((n) => n.h.some((id, i) => i && id <= n.h[i - 1]))) e.push('replica history out of order');
      return e;
    },
    telemetry(prev, next, a) {
      const ev = [], L = Ldef(next);
      if (a.type === 'tick' && next.last && next.R + next.W > next.n && next.last.some((o) => o.kind === 'r' && o.ok && !o.stale) && prev.t >= 1) ev.push('requirement_traced');
      if ((a.type === 'W' || a.type === 'R') && next.R + next.W > next.n && prev.R + prev.W <= prev.n) ev.push('bottleneck_identified');
      if ((a.type === 'W' || a.type === 'R') && next[a.type] < prev[a.type] && next.R + next.W > next.n && L.p95) ev.push('bottleneck_identified');
      if (a.type === 'tick' && L.cut && prev.t + 1 === L.cut[1] && next.lost === 0) ev.push('traffic_spike_survived');
      if (a.type === 'tick' && L.cart && next.merge === 'merge' && prev.t + 1 === L.cut[1] && next.lost === 0) ev.push('idempotency_checked');
      return [...new Set(ev)];
    },
    demo: {
      win: { opts: { mode: 'challenge', level: 0 }, actions: [{ type: 'W', value: 2 }, { type: 'R', value: 2 }, ...Array(10).fill({ type: 'tick' })] },
      loss: { opts: { mode: 'challenge', level: 0 }, actions: [{ type: 'tick' }] },
    },
    _p95: (a) => { if (!a.length) return 0; const b = a.slice().sort((p, q) => p - q); return b[Math.min(b.length - 1, Math.floor(b.length * 0.95))]; },
  };
  if (typeof module !== 'undefined' && module.exports) { module.exports = engine; return; }

  /* ---------------- view ---------------- */
  const NX = root.NX, L_ = NX.label, f1 = (v) => Math.round(v * 10) / 10;
  const SIDE = ['#5a7ec8', '#e07a5f'];
  function scene(ctx, s, Wd, L) {
    const cut = cutNow(s, L), n = s.n, GX = 11.4, GY = 5.2, sc = Math.min(62, (Wd - 24) / (GX + GY)), ox = 12 + GY * sc, oy = 14 + 1.9 * sc;
    const I = NX.iso(ox, oy, sc), H = Math.ceil(oy + (GX + GY) * sc / 2 + 16), items = [], tags = [];
    let g = I.tile(0, 0, 5.2, GY, SIDE[0], { op: 0.16 }) + I.tile(6.2, 0, 5.2, GY, SIDE[1], { op: 0.16 });
    // the link between data centres; torn when cut
    const la = I.P(5.2, 2.6, 0), lb = I.P(6.2, 2.6, 0);
    g += cut ? `<path d="M${f1(la[0])},${f1(la[1])} l${f1((lb[0] - la[0]) * 0.4)},${f1((lb[1] - la[1]) * 0.4 - 8)} l6,14 l${f1((lb[0] - la[0]) * 0.3)},${f1((lb[1] - la[1]) * 0.3 - 6)}" fill="none" stroke="var(--red)" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>` + NX.crack((la[0] + lb[0]) / 2, (la[1] + lb[1]) / 2, 0.9) : `<line x1="${f1(la[0])}" y1="${f1(la[1])}" x2="${f1(lb[0])}" y2="${f1(lb[1])}" stroke="var(--thread)" stroke-width="5" stroke-linecap="round"/>`;
    const left = s.nodes.map((nd, i) => i).filter((i) => s.nodes[i].side === 0), right = s.nodes.map((nd, i) => i).filter((i) => s.nodes[i].side === 1);
    const LP = [[1.2, 0.6], [3.3, 1.0], [1.5, 2.6]], RP = { 1: [[8.0, 1.2]], 2: [[7.2, 0.6], [9.3, 1.4]], 3: [[7.2, 0.6], [9.3, 1.0], [7.5, 2.6]] }, pos = {};
    left.forEach((i, k) => { pos[i] = LP[k]; }); right.forEach((i, k) => { pos[i] = (RP[right.length] || RP[3])[k]; });
    const lastW = (s.last || []).filter((o) => o.kind === 'w'), lastR = (s.last || []).filter((o) => o.kind === 'r');
    const cl = L.clients.map((side) => [side, side ? [10.0, 3.9] : [0.4, 4.0]]);
    // request lines from each client to the replicas of its last op
    cl.forEach(([side, p]) => { const wo = lastW.find((o) => o.side === side), ro = lastR.find((o) => o.side === side), A = [p[0] + 0.3, p[1] + 0.3, 0.3];
      (wo ? wo.acks : []).forEach((i) => { g += I.link(A, [pos[i][0] + 0.55, pos[i][1] + 0.55, 0.4], { color: SIDE[side], width: 3, op: 0.75 }); });
      (ro ? ro.from : []).forEach((i) => { g += I.link(A, [pos[i][0] + 0.55, pos[i][1] + 0.55, 0.4], { color: ro.stale ? 'var(--red)' : 'var(--good)', width: 2.5, dash: '6 5', op: 0.9 }); }); });
    s.nodes.forEach((nd, i) => {
      const [x, y] = pos[i], top = nd.h.length ? nd.h[nd.h.length - 1] : 0, behind = s.pending.filter((p) => p.node === i).length;
      const col = nd.r > 100 ? '#a8794c' : nd.ap > 1000 ? '#8e6cc2' : nd.ap ? '#b393d6' : '#3a9e98';
      items.push({ d: x + y, g: I.block(x, y, 0, 1.1, 1.1, 0.75, col) });
      // its newest few writes, as paper slips stacked on top, coloured by the side that wrote them
      nd.h.slice(-4).forEach((id, k) => { const w = s.writes.find((q) => q.id === id), c = w ? SIDE[w.side] : '#a9a39a'; items.push({ d: x + y + 0.01 * (k + 1), g: I.block(x + 0.22, y + 0.22, 0.75 + k * 0.13, 0.66, 0.66, 0.11, c) }); });
      const tp = I.P(x + 0.55, y + 0.55, 0.8 + Math.min(4, nd.h.length) * 0.13);
      const note = nd.r > 100 ? `slow: ${nd.r} ms` : nd.ap ? `applies ${nd.ap >= 1000 ? (nd.ap / 1000).toFixed(1) + ' s' : nd.ap + ' ms'} late` : behind && cutNow(s, L) ? `${behind} missed` : '';
      tags.push(L_(tp[0], tp[1] - (note ? 26 : 8), `${NAMES[i]}: ${top ? '#' + top : 'nothing yet'}`, { size: 14, weight: 800 }));
      if (note) tags.push(L_(tp[0], tp[1] - 9, note, { size: 13, weight: 800, fill: nd.ap || nd.r > 100 ? 'var(--mute)' : 'var(--red)' }));
    });
    cl.forEach(([side, p]) => { items.push({ d: p[0] + p[1], g: I.block(p[0], p[1], 0, 0.6, 0.6, 0.45, '#efe2c8') + I.token(p[0] + 0.3, p[1] + 0.3, 0.8, SIDE[side], { r: sc * 0.22 }) });
      const tp = I.P(p[0] + 0.3, p[1] + 0.3, 1.2); tags.push(L_(tp[0], tp[1] - 6, L.clients.length > 1 ? (side ? 'right client' : 'left client') : 'client', { size: 13, weight: 800 })); });
    items.sort((a, b) => a.d - b.d).forEach((it) => { g += it.g; });
    const c0 = I.P(0, 5.2, 0), c1 = I.P(11.4, 0, 0);
    tags.push(L_(c0[0] + 4, c0[1] + 28, 'left data centre', { anchor: 'start', size: 14, weight: 800, fill: SIDE[0] }), L_(c1[0] - 4, c1[1] + 30, 'right data centre', { anchor: 'end', size: 14, weight: 800, fill: SIDE[1] }));
    if (cut) { tags.push(L_((la[0] + lb[0]) / 2, (la[1] + lb[1]) / 2 + 34, 'partition', { size: 15, weight: 800, fill: 'var(--red)' })); }
    return { g: g + tags.join(''), h: H };
  }
  function quorumPanel(x, y, w, h, s) {
    let g = NX.sheet(x, y, w, h); const n = s.n, ok = s.R + s.W > s.n;
    g += L_(x + 14, y + 24, 'Do reads meet writes?', { anchor: 'start', size: 15, weight: 800, halo: false });
    const bw = Math.min(46, (w - 90) / n), bx = x + 70, rowW = y + 46, rowR = y + 96;
    g += L_(x + 14, rowW + 24, `W = ${s.W}`, { anchor: 'start', size: 14, weight: 800, halo: false }) + L_(x + 14, rowR + 24, `R = ${s.R}`, { anchor: 'start', size: 14, weight: 800, halo: false });
    // worst case: the write lands on the first W, the read asks the last R
    for (let i = 0; i < n; i++) {
      const inW = i < s.W, inR = i >= n - s.R, both = inW && inR;
      g += `<rect x="${f1(bx + i * bw + 2)}" y="${rowW}" width="${f1(bw - 4)}" height="34" rx="6" fill="${inW ? '#5a7ec8' : 'var(--tint)'}"/><rect x="${f1(bx + i * bw + 2)}" y="${rowR}" width="${f1(bw - 4)}" height="34" rx="6" fill="${inR ? '#5f9d5f' : 'var(--tint)'}"/>`;
      if (both) g += `<rect x="${f1(bx + i * bw)}" y="${rowW - 2}" width="${f1(bw)}" height="${rowR - rowW + 38}" rx="8" fill="none" stroke="var(--ink)" stroke-width="2.5" stroke-dasharray="5 4"/>`;
      g += L_(bx + i * bw + bw / 2, rowW + 22, NAMES[i], { size: 13, weight: 800, fill: inW ? '#fff' : 'var(--mute)', halo: false }) + L_(bx + i * bw + bw / 2, rowR + 22, NAMES[i], { size: 13, weight: 800, fill: inR ? '#fff' : 'var(--mute)', halo: false });
    }
    g += L_(x + 14, y + h - 30, `R + W = ${s.R + s.W} ${ok ? '>' : '≤'} N = ${n}`, { anchor: 'start', size: 15, weight: 800, fill: ok ? 'var(--good)' : 'var(--red)', halo: false });
    g += L_(x + 14, y + h - 11, ok ? 'even the worst pick overlaps (dashed)' : 'the worst pick misses every write', { anchor: 'start', size: 13, fill: 'var(--mute)', halo: false });
    return g;
  }
  function logPanel(x, y, w, h, s, L) {
    let g = NX.sheet(x, y, w, h);
    g += L_(x + 14, y + 24, 'Last requests', { anchor: 'start', size: 15, weight: 800, halo: false });
    if (!s.log.length) return g + L_(x + w / 2, y + h / 2 + 8, 'Press Run or Step', { size: 14, fill: 'var(--mute)', halo: false });
    const rows = Math.min(s.log.length, Math.floor((h - 36) / 22)), max = Math.max(16, Math.floor((w - 40) / 7.4));
    s.log.slice(0, rows).forEach((o, i) => { const yy = y + 48 + i * 22, tx = `${L.clients.length > 1 ? (o.side ? 'R ' : 'L ') : ''}${o.kind === 'w' ? `write #${o.id}` : `read`} ${o.ok ? (o.kind === 'w' ? `ok ${o.lat} ms` : `→ #${o.val}${o.stale ? ' stale' : ''} ${o.lat} ms`) : 'failed'}`;
      g += `<circle cx="${x + 20}" cy="${yy - 5}" r="5" fill="${!o.ok ? 'var(--red)' : o.stale ? '#f0b43c' : 'var(--good)'}"/>` + L_(x + 32, yy, tx.slice(0, max), { anchor: 'start', size: 13, weight: 700, halo: false, fill: !o.ok || o.stale ? 'var(--red)' : 'var(--ink)' }); });
    return g;
  }
  function narrowNodes(s, Wd, L) {
    const cut = cutNow(s, L); let g = '', y = 10;
    [0, 1].forEach((side) => { const ids = s.nodes.map((n, i) => i).filter((i) => s.nodes[i].side === side); if (!ids.length) return;
      g += L_(12, y + 16, side ? 'Right data centre' : 'Left data centre', { anchor: 'start', size: 14, weight: 800, fill: SIDE[side], halo: false }); y += 24;
      ids.forEach((i) => { const nd = s.nodes[i], top = nd.h.length ? nd.h[nd.h.length - 1] : 0; g += NX.sheet(12, y, Wd - 24, 38, { shadow: false }) + L_(24, y + 25, `${NAMES[i]} holds ${top ? '#' + top : Wd < 380 ? 'nothing' : 'nothing yet'}`, { anchor: 'start', size: 14, weight: 800, halo: false }) + L_(Wd - 22, y + 25, nd.r > 100 ? `slow ${nd.r} ms` : nd.ap ? (Wd < 380 ? `${nd.ap >= 1000 ? (nd.ap / 1000).toFixed(1) + ' s' : nd.ap + ' ms'} late` : `applies ${nd.ap} ms late`) : '', { anchor: 'end', size: 13, fill: 'var(--mute)', halo: false }); y += 44; });
      if (!side && cut) { g += `<line x1="12" y1="${y + 6}" x2="${Wd - 12}" y2="${y + 6}" stroke="var(--red)" stroke-width="4" stroke-dasharray="10 6"/>` + L_(Wd / 2, y + 26, 'partition: the sides cannot talk', { size: 14, weight: 800, fill: 'var(--red)', halo: false }); y += 36; }
      y += 6; });
    return { g, h: y };
  }
  NX.registerSim({
    id: ID, title: 'Partition Panic', engine,
    howto: {
      tap: 'Use the + and − buttons to set W and R, choose what happens when a quorum is out of reach, then press Run. Cut the link to split the replicas.',
      win: 'Over the ticks in the goal: no stale read and no lost write, and enough requests still succeed.',
      terms: [['N', 'how many replicas keep a copy of each value'], ['W', 'how many replicas must confirm a write before it counts'], ['R', 'how many replicas a read asks'], ['quorum', 'enough replicas to answer; if R + W > N, every read overlaps the latest write'], ['CP / AP', 'refuse requests to stay correct, or accept them and risk staleness']],
    },
    sandbox: 'One key on replicas in two data centres. Choose how many replicas a write (W) and a read (R) wait for, cut the network, and choose what happens when a quorum is out of reach.',
    view: {
      tickMs: 1000,
      render(ctx, s) {
        const Wd = ctx.w, L = Ldef(s), lk = (k) => L.lock.includes(k), dis = ctx.ended ? 'disabled' : '';
        let svg, h;
        if (ctx.narrow) { const a = narrowNodes(s, Wd, L); svg = a.g + quorumPanel(8, a.h + 4, Wd - 16, 196, s) + logPanel(8, a.h + 212, Wd - 16, 210, s, L); h = a.h + 432; }
        else if (Wd >= 980) { const pw = Math.min(360, Math.round(Wd * 0.33)), a = scene(ctx, s, Wd - pw - 18, L); svg = a.g + quorumPanel(Wd - pw - 8, 56, pw, 196, s) + logPanel(Wd - pw - 8, 266, pw, 214, s, L); h = Math.max(a.h, 492); }
        else { const a = scene(ctx, s, Wd, L), pw = Math.round((Wd - 30) / 2); svg = a.g + quorumPanel(10, a.h + 4, pw, 196, s) + logPanel(20 + pw, a.h + 4, pw, 196, s, L); h = a.h + 212; }
        const rw = (k) => `<button type="button" data-a="${k}" data-p='{"value":${s[k] - 1}}' ${s[k] <= 1 || ctx.ended ? 'disabled' : ''} aria-label="Lower ${k}">−</button><button type="button" data-a="${k}" data-p='{"value":${s[k] + 1}}' ${s[k] >= s.n || ctx.ended ? 'disabled' : ''}>${k === 'W' ? 'Write' : 'Read'} quorum ${k} = ${s[k]} +</button>`;
        let controls = `<h4>Quorums (N = ${s.n} copies): a read sees the newest write when R + W > N</h4>${rw('W')}${rw('R')}`;
        if (!lk('mode')) controls += `<h4>When a quorum is out of reach</h4><button type="button" data-a="mode" data-p='{"value":"cp"}' aria-pressed="${s.cmode === 'cp'}" ${dis}>Refuse (CP)</button><button type="button" data-a="mode" data-p='{"value":"ap"}' aria-pressed="${s.cmode === 'ap'}" ${dis}>Accept anyway (AP)</button>`;
        if (!lk('merge')) controls += `<h4>When the network heals</h4><button type="button" data-a="merge" data-p='{"value":"lww"}' aria-pressed="${s.merge === 'lww'}" ${dis}>Last writer wins</button><button type="button" data-a="merge" data-p='{"value":"merge"}' aria-pressed="${s.merge === 'merge'}" ${dis}>Merge both sides</button>`;
        if (!lk('cut')) controls += `<h4>Network</h4><button type="button" data-a="cut" aria-pressed="${s.cut}" ${dis}>${s.cut ? 'Heal the link' : 'Cut the link'}</button>`;
        const p95 = engine._p95(s.lat), av = s.ops ? Math.round((s.okOps / s.ops) * 100) : 100;
        const say = s.why ? 'Down: ' + s.why : s.msg || (s.mode === 'challenge' ? `${L.goal} Set R and W, then press Run.` : 'Press Run. Each tick each client writes, then reads.');
        const st = [{ label: `requests that worked${L.availMin ? ` (need ${Math.round(L.availMin * 100)}%)` : ''}`, value: av + '%' }, { label: 'stale reads', value: s.stale }];
        st.push(L.cut || !lk('cut') ? { label: L.cart ? 'cart items lost' : 'writes lost', value: s.lost } : { label: `p95${L.p95 ? ` (limit ${L.p95} ms)` : ''}`, value: s.lat.length ? p95 + ' ms' : '–' });
        st.push({ label: L.ticks ? `tick (of ${L.ticks})${L.cut ? `, cut ${L.cut[0]}–${L.cut[1] - 1}` : ''}` : 'tick', value: s.t });
        return { svg, h, controls, say, stats: st };
      },
    },
  });
})(typeof window !== 'undefined' ? window : globalThis);

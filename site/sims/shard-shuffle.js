/* Shard Shuffle (System Design Studio). 48 users' posts spread over database shards.
   Strategies: range by time (every new post lands on the newest range), hash mod N, or a consistent-hash ring with
   virtual nodes. Each tick every shard serves the writes (and reads) of the keys it owns; a shard over its capacity
   for two ticks running falls over. Changing the layout moves keys, and moving data costs capacity that tick.
   Hashes are FNV-1a of the key text, so the ring is the same on every run. */
(function (root) {
  'use strict';
  const ID = 'shard-shuffle';
  const NK = 48, KEYS = Array.from({ length: NK }, (_, i) => 'user' + String(i + 1).padStart(2, '0'));
  const fnv = (t) => { let h = 2166136261; for (let i = 0; i < t.length; i++) { h ^= t.charCodeAt(i); h = Math.imul(h, 16777619); } h ^= h >>> 16; h = Math.imul(h, 0x85ebca6b); h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35); h ^= h >>> 16; return h >>> 0; };
  const SAMP = 2400; // the hash space, sampled: shares and moves are measured over it, as if there were very many users
  const ang = (t) => fnv(t) % 3600 / 10; // position on the ring, degrees
  const fm = (h) => { h ^= h >>> 16; h = Math.imul(h, 0x85ebca6b); h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35); h ^= h >>> 16; return h >>> 0; };
  const pang = (i, v) => (fm(fm(Math.imul(i + 1, 0x9e3779b1) ^ Math.imul(v + 7, 0x85ebca77))) % 360000) / 1000; // shard i's v-th point
  const STRAT = { time: 'Range by time', mod: 'Hash mod N', ring: 'Consistent-hash ring' };
  const LEVELS = [
    { title: 'Pick a key', goal: 'Four shards take 40 writes a tick each. Survive 8 ticks of 100 writes a tick without a shard going over.', n: 4, cap: 40, load: 100, grow: 0, ticks: 8, strat: 'time', vn: 16, lock: ['n', 'vn', 'salt', 'route'], moveMax: 1 },
    { title: 'Grow without a shuffle', goal: 'On tick 4 the app launches abroad and writes jump from 120 to 200 a tick; shards take 48. Survive 10 ticks while moving at most 30% of the data in all.', n: 4, cap: 48, load: 120, jump: [4, 200], ticks: 10, strat: 'mod', vn: 256, lock: ['vn', 'salt', 'route'], moveMax: 0.3 },
    { title: 'Lumpy ring', goal: 'Five shards on a ring with one point each. Survive 8 ticks of 100 writes with no shard over 30.', n: 5, cap: 30, load: 100, grow: 0, ticks: 8, strat: 'ring', vn: 1, lock: ['strat', 'salt', 'route'], moveMax: 1 },
    { title: 'Celebrity', goal: 'One account gets 40% of all writes. Survive 8 ticks with no shard over 35.', n: 5, cap: 35, load: 100, grow: 0, ticks: 8, strat: 'ring', vn: 32, star: 0.4, lock: ['strat', 'vn', 'route'], moveMax: 1 },
    { title: 'Read your own posts', goal: 'Reads are twice the writes. Followers copy their leader two ticks late. Survive 10 ticks with no leader over 45 and no one missing their own new post.', n: 4, cap: 45, load: 80, grow: 0, ticks: 10, strat: 'ring', vn: 32, reads: 2, lag: 2, lock: ['strat', 'vn', 'salt', 'n'], moveMax: 1 },
  ];
  const SAND = { n: 4, cap: 40, load: 100, grow: 0.05, ticks: 0, strat: 'mod', vn: 8, star: 0.3, reads: 1, lag: 2, lock: [], moveMax: 1 };
  const clone = (s) => JSON.parse(JSON.stringify(s));
  const lcg = (x) => ((Math.imul(x, 1103515245) + 12345) >>> 0) & 0x7fffffff;
  const Ldef = (s) => (s.mode === 'challenge' ? LEVELS[s.level] : SAND);
  /** the ring's points, sorted by angle: [angle, shard] */
  const MEMO = {};
  function ringPoints(n, vn) { const k = n + ':' + vn; if (MEMO[k]) return MEMO[k]; const p = []; for (let i = 0; i < n; i++) for (let v = 0; v < vn; v++) p.push([pang(i, v), i]); return (MEMO[k] = p.sort((a, b) => a[0] - b[0] || a[1] - b[1])); }
  function onRing(pts, a) { let lo = 0, hi = pts.length; while (lo < hi) { const m = (lo + hi) >> 1; if (pts[m][0] >= a) hi = m; else lo = m + 1; } return pts[lo < pts.length ? lo : 0][1]; }
  /** owner of a position in hash space (0..SAMP-1) under a layout */
  const MAPS = {};
  function ownerMap(c) {
    const key = c.strat + c.n + ':' + c.vn; if (MAPS[key]) return MAPS[key];
    const out = new Array(SAMP);
    if (c.strat === 'time') out.fill(c.n - 1);
    else if (c.strat === 'mod') for (let i = 0; i < SAMP; i++) out[i] = fnv('v' + i) % c.n;
    else { const pts = ringPoints(c.n, c.vn); for (let i = 0; i < SAMP; i++) out[i] = onRing(pts, (i * 360) / SAMP); }
    return (MAPS[key] = out);
  }
  /** which shard owns each shown key (the hot key's salted parts follow the 48) */
  function owners(c) {
    const ks = KEYS.slice(); if (c.salt > 1) for (let j = 0; j < c.salt; j++) ks.push(KEYS[0] + '#' + j);
    if (c.strat === 'time') return ks.map(() => c.n - 1);
    if (c.strat === 'mod') return ks.map((k) => fnv(k) % c.n);
    const pts = ringPoints(c.n, c.vn); return ks.map((k) => onRing(pts, ang(k)));
  }
  function shares(c) { const m = ownerMap(c), sh = Array(c.n).fill(0); m.forEach((o) => { sh[o]++; }); return sh.map((v) => v / SAMP); }
  function movedFrac(a, b) { const x = ownerMap(a), y = ownerMap(b); let k = 0; for (let i = 0; i < SAMP; i++) if (x[i] !== y[i] || a.strat !== b.strat && (a.strat === 'time' || b.strat === 'time')) k++; return k / SAMP; }
  function measure(c, own, L, total, moveLoad, recent) {
    const n = c.n, sh = shares(c), star = L.star || 0, write = sh.map((v) => v * total * (1 - star));
    if (star) { if (c.salt > 1) for (let j = 0; j < c.salt; j++) write[own[NK + j]] += (total * star) / c.salt; else write[own[0]] += total * star; }
    const R = L.reads || 0, read = Array(n).fill(0), fol = Array(n).fill(0); let stale = 0;
    const fresh = recent.filter(Boolean).length;
    if (R) for (let i = 0; i < n; i++) { const r = write[i] * R; if (c.route === 'leader') read[i] += r; else fol[i] += r; }
    if (R && c.route === 'ryw') recent.forEach((v, i) => { if (v) { const o = own[i]; read[o] += 2; fol[o] = Math.max(0, fol[o] - 2); } });
    if (R && c.route === 'follower') stale = fresh;
    const load = write.map((x, i) => Math.round((x + read[i] + (moveLoad[i] || 0)) * 10) / 10);
    return { load, write: write.map((x) => Math.round(x * 100) / 100), read: read.map((x) => Math.round(x)), fol: fol.map((x) => Math.round(x)), stale, max: Math.max(...load), avg: load.reduce((a, b) => a + b, 0) / n, share: sh };
  }
  const engine = {
    id: ID, domain: 'swe', realtime: true, levels: LEVELS,
    create({ mode = 'sandbox', level = 0, seed = 7 } = {}) {
      const L = mode === 'challenge' ? LEVELS[level] : SAND;
      const c = { strat: L.strat, n: L.n, vn: L.vn, salt: 1, route: L.reads ? 'leader' : 'leader' };
      const s = { mode, level, seed, rng: (seed * 69069 + 5) % 2147483647 || 1, t: 0, c, total: L.load, own: owners(c), moved: 0, moveLoad: [], hot: 0, recent: Array(NK).fill(0), staleN: 0, hist: [], now: null, why: '', msg: '', done: false };
      s.now = measure(c, s.own, L, L.load, [], s.recent);
      return s;
    },
    actions(s) {
      const L = Ldef(s), lk = (k) => L.lock.includes(k), out = [{ type: 'tick' }];
      if (!lk('strat')) Object.keys(STRAT).forEach((k) => { if (k !== s.c.strat) out.push({ type: 'strat', value: k }); });
      if (!lk('n')) { if (s.c.n < 8) out.push({ type: 'shards', value: s.c.n + 1 }); if (s.c.n > 2) out.push({ type: 'shards', value: s.c.n - 1 }); }
      if (!lk('vn') && s.c.strat === 'ring') [1, 4, 16, 64, 256].forEach((v) => { if (v !== s.c.vn) out.push({ type: 'vnodes', value: v }); });
      if (!lk('salt')) [1, 2, 4, 8].forEach((v) => { if (v !== s.c.salt) out.push({ type: 'salt', value: v }); });
      if (!lk('route') && (L.reads || 0)) ['leader', 'follower', 'ryw'].forEach((v) => { if (v !== s.c.route) out.push({ type: 'route', value: v }); });
      return out;
    },
    apply(s, a) {
      if (engine.status(s).phase !== 'playing') return s;
      const L = Ldef(s), lk = (k) => L.lock.includes(k);
      const change = (fn, msg) => {
        const x = clone(s); fn(x.c); x.own = owners(x.c);
        const f = x.t > 0 ? movedFrac(s.c, x.c) : 0; x.moved = Math.round((x.moved + f) * 1000) / 1000;
        // moving data costs every shard capacity on the next tick: about a third of the moved share of a tick's traffic
        x.moveLoad = Array(x.c.n).fill(0).map((_, i) => (x.moveLoad[i] || 0) + (f * x.total) / 3 / x.c.n * 2);
        x.now = measure(x.c, x.own, L, x.total, x.moveLoad, x.recent);
        x.msg = msg(x) + (x.t > 0 ? ` ${Math.round(f * 100)}% of the data had to move.` : ' No data yet, so nothing moved.'); return x; };
      if (a.type === 'strat') { if (lk('strat') || !STRAT[a.value] || a.value === s.c.strat) return s; return change((c) => { c.strat = a.value; }, (x) => (a.value === 'time' ? 'Posts now go to ranges of time: the newest range takes every new post.' : a.value === 'mod' ? `Each user goes to shard hash(user) mod ${x.c.n}.` : `Each user goes to the next shard point clockwise on the ring (${x.c.vn} point${x.c.vn > 1 ? 's' : ''} per shard).`)); }
      if (a.type === 'shards') { const v = Math.round(+a.value); if (lk('n') || !(v >= 2 && v <= 8) || v === s.c.n) return s; return change((c) => { c.n = v; }, (x) => `${v} shards now.${s.c.strat === 'mod' ? ' With mod N, changing N re-deals almost every user.' : s.c.strat === 'ring' ? ' On a ring, only the users between the new points and their neighbours move.' : ''}`); }
      if (a.type === 'vnodes') { const v = Math.round(+a.value); if (lk('vn') || s.c.strat !== 'ring' || ![1, 4, 16, 32, 64, 256].includes(v) || v === s.c.vn) return s; return change((c) => { c.vn = v; }, () => `Each shard now has ${v} point${v > 1 ? 's' : ''} on the ring. More points cut the ring into more, smaller arcs, so shares even out.`); }
      if (a.type === 'salt') { const v = Math.round(+a.value); if (lk('salt') || ![1, 2, 4, 8].includes(v) || v === s.c.salt) return s; return change((c) => { c.salt = v; }, () => (v > 1 ? `The hot account's writes are now split over ${v} keys (${KEYS[0]}#0 to #${v - 1}); reading it means asking all ${v}.` : 'The hot account is one key again.')); }
      if (a.type === 'route') { if (lk('route') || !['leader', 'follower', 'ryw'].includes(a.value) || a.value === s.c.route) return s; const x = clone(s); x.c.route = a.value; x.now = measure(x.c, x.own, L, x.total, x.moveLoad, x.recent); x.msg = a.value === 'leader' ? 'Every read goes to the leader: always fresh, but the leader does all the work.' : a.value === 'follower' ? 'Reads go to followers, which copy the leader two ticks late.' : 'Reads go to followers, except a user reading right after their own post, who reads from the leader.'; return x; }
      if (a.type !== 'tick') return s;
      const x = clone(s); x.t++; x.rng = lcg(x.rng);
      x.total = Math.round((L.jump && x.t >= L.jump[0] ? L.jump[1] : L.load) * Math.pow(1 + (L.grow || 0), x.t) * (0.97 + (x.rng % 60) / 1000) * 10) / 10;
      // who posted this tick (and so will read their own post soon)
      x.recent = x.recent.map((v) => Math.max(0, v - 1)); if (L.reads) for (let j = 0; j < 6; j++) { x.rng = lcg(x.rng); x.recent[x.rng % NK] = L.lag || 2; }
      x.now = measure(x.c, x.own, L, x.total, x.moveLoad, x.recent); x.moveLoad = [];
      const m = x.now, over = m.load.map((v, i) => (v > L.cap ? i : -1)).filter((i) => i >= 0);
      x.hot = over.length ? x.hot + 1 : 0; x.staleN += m.stale;
      x.hist.push({ t: x.t, max: m.max, total: x.total, stale: m.stale }); if (x.hist.length > 24) x.hist.shift();
      const hs = over.length ? over.reduce((a, b) => (m.load[a] >= m.load[b] ? a : b)) : -1;
      if (s.mode === 'challenge') {
        if (x.moved > L.moveMax + 1e-9) x.why = `${Math.round(x.moved * 100)}% of the data moved, over the ${Math.round(L.moveMax * 100)}% budget. Hash mod N re-deals almost every key when N changes; a consistent-hash ring moves only the keys next to the new shard's points.`;
        else if (x.hot >= 2) {
          const sh = `shard ${hs + 1} ran at ${m.load[hs]} against a limit of ${L.cap}`;
          x.why = x.c.strat === 'time' ? `${sh}: ranging by time sends every new post to the newest range, so one shard takes all the writes. Partition by something spread evenly, such as a hash of the user.`
            : L.star && x.c.salt < 2 ? `${sh}: one celebrity account is a single key, and a key lives on one shard however many shards you add. Split the hot key into several salted keys.`
            : L.reads && x.c.route === 'leader' ? `${sh}: every read went to the leader. Followers exist to take reads.`
            : x.c.strat === 'ring' && x.c.vn < 8 ? `${sh}: with ${x.c.vn} point${x.c.vn > 1 ? 's' : ''} per shard the ring's arcs are uneven, so one shard owns a far bigger slice. Give each shard many virtual nodes.`
            : `${sh}: the shards are too few for the traffic. Add a shard${x.c.strat === 'mod' ? ' (and mind how much data moves)' : ''}.`;
        } else if (L.reads && x.staleN > 0) x.why = `${x.staleN} user${x.staleN > 1 ? 's' : ''} posted and then could not see their own post: the follower they read from was ${L.lag} ticks behind. Read a user's own recent writes from the leader (read-your-writes).`;
        else if (x.t >= L.ticks) x.done = true;
      } else if (x.hot >= 3) x.why = `shard ${hs + 1} stayed over its limit for 3 ticks.`;
      x.msg = (L.jump && x.t === L.jump[0] - 1 ? `Next tick the app launches abroad: writes jump to ${L.jump[1]} a tick. ` : '') + `${Math.round(x.total)} writes this tick${L.reads ? ` and ${Math.round(x.total * L.reads)} reads` : ''}. Busiest shard: ${m.load.indexOf(m.max) + 1} at ${m.max} (limit ${L.cap}); average ${Math.round(m.avg)}.${m.stale ? ` ${m.stale} users missed their own new post.` : ''}`;
      return x;
    },
    status(s) {
      if (s.why) return { phase: 'lost', reason: s.why };
      if (s.done) { const L = LEVELS[s.level]; return { phase: 'won', score: Math.max(1, Math.round(100 - s.moved * 60 - Math.max(0, (Math.max(...s.hist.map((h) => h.max)) / L.cap - 0.6) * 60))) }; }
      return { phase: 'playing' };
    },
    invariants(s) {
      const e = [];
      if (!STRAT[s.c.strat] || s.c.n < 2 || s.c.n > 8) e.push('bad layout');
      if (s.own.length !== NK + (s.c.salt > 1 ? s.c.salt : 0)) e.push('owner list out of step with keys');
      if (s.own.some((o) => !(o >= 0 && o < s.c.n))) e.push('a key is owned by a shard that does not exist');
      const sum = s.now.write.reduce((a, b) => a + b, 0); if (Math.abs(sum - s.total) > 0.5 + s.total * 0.01) e.push('writes not conserved across shards');
      if (!(s.moved >= 0)) e.push('moved share out of range');
      return e;
    },
    telemetry(prev, next, a) {
      const ev = [], L = Ldef(next);
      if (a.type !== 'tick' && a.type !== 'route' && next.now.max <= Math.min(L.cap, prev.now.max * 0.9)) ev.push('bottleneck_identified');
      if (a.type === 'tick' && next.total > prev.total * 1.05 && next.now.max <= L.cap) ev.push('traffic_spike_survived');
      if (a.type === 'tick' && L.reads && next.c.route === 'ryw' && next.now.stale === 0 && next.recent.some(Boolean)) ev.push('requirement_traced');
      return ev;
    },
    demo: {
      win: { opts: { mode: 'challenge', level: 1 }, actions: [{ type: 'strat', value: 'ring' }, { type: 'tick' }, { type: 'tick' }, { type: 'tick' }, { type: 'shards', value: 5 }, ...Array(7).fill({ type: 'tick' })] },
      loss: { opts: { mode: 'challenge', level: 0 }, actions: [{ type: 'tick' }, { type: 'tick' }] },
    },
    _owners: owners, _ring: ringPoints, _ang: ang, _shares: shares, _moved: movedFrac,
  };
  if (typeof module !== 'undefined' && module.exports) { module.exports = engine; return; }

  /* ---------------- view ---------------- */
  const NX = root.NX, L_ = NX.label, f1 = (v) => Math.round(v * 10) / 10;
  const SC = ['#3a9e98', '#e07a5f', '#5a7ec8', '#f0b43c', '#8e6cc2', '#e88cb0', '#a8794c', '#5f9d5f'];
  /** characters that fit in w px at this font size, sized for wide fallback fonts (about 0.6 em a character) */
  const fitN = (w, size) => Math.max(8, Math.floor(w / (size * 0.6)));
  const heat = (v, cap) => (v > cap ? '#c94b5f' : v > cap * 0.8 ? '#f0b43c' : null);
  function ringPanel(x, y, w, h, s, L) {
    let g = NX.sheet(x, y, w, h); const c = s.c;
    const title = c.strat === 'ring' ? `Hash ring · ${c.vn} point${c.vn > 1 ? 's' : ''} per shard` : c.strat === 'mod' ? `hash(user) mod ${c.n}` : 'Range by time';
    const dy = (NX.wrap(title, fitN(w - 28, 15)).length - 1) * 20;
    g += NX.para(x + 14, y + 24, title, fitN(w - 28, 15), { anchor: 'start', size: 15, weight: 800, halo: false, lh: 20 });
    y += dy; h -= dy;
    if (c.strat === 'time') {
      const bx = x + 16, bw = w - 32, by = y + 52, seg = bw / c.n;
      for (let i = 0; i < c.n; i++) g += `<rect x="${f1(bx + i * seg + 2)}" y="${by}" width="${f1(seg - 4)}" height="44" rx="6" fill="${SC[i]}" opacity="${i === c.n - 1 ? 1 : 0.35}"/>` + L_(bx + i * seg + seg / 2, by + 27, `S${i + 1}`, { size: 14, weight: 800, fill: NX.onCol(SC[i]), halo: false });
      g += NX.arrow(bx + 4, by + 70, bx + bw - 6, by + 70, { color: 'var(--mute)', width: 2 }) + L_(bx, by + 92, 'older posts', { anchor: 'start', size: 13, fill: 'var(--mute)', halo: false }) + L_(bx + bw, by + 92, 'now', { anchor: 'end', size: 13, fill: 'var(--mute)', halo: false });
      g += NX.para(x + 16, by + 124, 'Every new post belongs to the newest range, so one shard takes all the writes while the others sit idle.', fitN(w - 32, 14), { anchor: 'start', size: 14, halo: false });
      return g;
    }
    if (c.strat === 'mod') {
      const cap = NX.wrap('48 users, each a tile coloured by its shard', fitN(w - 28, 13));
      const per = 8, cw = (w - 28) / per, ch = Math.min(30, (h - 56 - (cap.length - 1) * 18) / 6.4);
      s.own.slice(0, NK).forEach((sh, i) => { const cx = x + 14 + (i % per) * cw, cy = y + 40 + Math.floor(i / per) * ch; g += `<rect x="${f1(cx + 1.5)}" y="${f1(cy)}" width="${f1(cw - 3)}" height="${f1(ch - 4)}" rx="5" fill="${SC[sh]}"/>` + (cw > 34 ? L_(cx + cw / 2, cy + ch / 2 + 3, `S${sh + 1}`, { size: 13, weight: 800, fill: NX.onCol(SC[sh]), halo: false }) : ''); });
      cap.forEach((ln, i) => { g += L_(x + 14, y + h - 12 - (cap.length - 1 - i) * 18, ln, { anchor: 'start', size: 13, fill: 'var(--mute)', halo: false }); });
      return g;
    }
    const cx = x + w / 2, cy = y + 38 + (h - 50) / 2, R = Math.min(w, h - 50) / 2 - 26, pts = engine._ring(c.n, c.vn), P = (a, r) => [cx + r * Math.sin((a * Math.PI) / 180), cy - r * Math.cos((a * Math.PI) / 180)];
    // arcs: each arc belongs to the shard at its clockwise end
    pts.forEach((p, i) => { const a0 = i ? pts[i - 1][0] : pts[pts.length - 1][0] - 360, a1 = p[0], s0 = P(a0, R), s1 = P(a1, R), big = a1 - a0 > 180 ? 1 : 0; g += `<path d="M${f1(s0[0])},${f1(s0[1])} A${f1(R)},${f1(R)} 0 ${big} 1 ${f1(s1[0])},${f1(s1[1])}" fill="none" stroke="${SC[p[1]]}" stroke-width="${c.vn > 16 ? 9 : 12}"/>`; });
    if (c.vn <= 16) pts.forEach((p) => { const q = P(p[0], R); g += `<circle cx="${f1(q[0])}" cy="${f1(q[1])}" r="${c.vn > 4 ? 4 : 7}" fill="var(--sheet)" stroke="${SC[p[1]]}" stroke-width="3"/>`; });
    KEYS.forEach((k, i) => { const q = P(ang(k), R - 20), hot = L.star && i === 0 && c.salt < 2; g += `<circle cx="${f1(q[0])}" cy="${f1(q[1])}" r="${hot ? 9 : 3.6}" fill="${SC[s.own[i]]}" stroke="${hot ? 'var(--red)' : 'none'}" stroke-width="2.5"/>`; });
    if (c.salt > 1) for (let j = 0; j < c.salt; j++) { const q = P(ang(KEYS[0] + '#' + j), R - 20); g += `<circle cx="${f1(q[0])}" cy="${f1(q[1])}" r="6.5" fill="${SC[s.own[NK + j]]}" stroke="var(--red)" stroke-width="2"/>`; }
    g += L_(cx, cy - 4, `${c.n} shards`, { size: 15, weight: 800, halo: false }) + L_(cx, cy + 15, 'keys go clockwise', { size: 13, fill: 'var(--mute)', halo: false });
    if (L.star) { const q = P(ang(c.salt > 1 ? KEYS[0] + '#0' : KEYS[0]), R - 44); g += L_(q[0], q[1] + 4, c.salt > 1 ? 'salted' : 'celebrity', { size: 13, weight: 800, fill: 'var(--red)' }); }
    return g;
  }
  function shardsIso(ctx, s, Wd, L) {
    const n = s.c.n, m = s.now, GX = n * 1.5 + 1.2, GY = L.reads ? 4.0 : 3.4, sc = Math.min(70, (Wd - 24) / (GX + GY)), maxH = 2.8, ox = 12 + GY * sc, oy = 16 + (maxH + 0.4) * sc;
    const I = NX.iso(ox, oy, sc), H = Math.ceil(oy + (GX + GY) * sc / 2 + 34);
    let g = I.tile(0, 0, GX, GY, ctx.color, { op: 0.15 }); const items = [], tags = [], unit = maxH / (L.cap * 1.6);
    for (let i = 0; i < n; i++) {
      const x = 0.7 + i * 1.5, y = 1.1, v = m.load[i], hh = Math.max(0.12, Math.min(maxH, v * unit)), hc = heat(v, L.cap);
      const cz = L.cap * unit, c1 = I.P(x - 0.05, y + 1.25, cz), c2 = I.P(x + 1.05, y + 1.25, cz), c3 = I.P(x + 1.05, y - 0.05, cz);
      items.push({ d: x + y, g: I.block(x, y, 0, 1.0, 1.2, hh, hc || SC[i]) + `<polyline points="${c1} ${c2} ${c3}" fill="none" stroke="var(--red)" stroke-width="2.2" stroke-dasharray="6 4"/>` });
      if (L.reads) { const fv = m.fol[i], fh = Math.max(0.1, Math.min(maxH, fv * unit)); items.push({ d: x + 3.0, g: I.block(x + 0.1, 2.6, 0, 0.8, 0.7, fh, NX.shade(SC[i], 0.35), { op: 0.92, label: 'F' }) }); }
      const tp = I.P(x + 0.5, y + 0.6, hh); tags.push(L_(tp[0], tp[1] - 10, `${Math.round(v)}`, { size: 14, weight: 800, fill: hc === '#c94b5f' ? 'var(--red)' : 'var(--ink)' }));
      const bp = I.P(x + 0.5, L.reads ? 3.3 : y + 1.2, 0); tags.push(L_(bp[0] - 0.2 * sc, bp[1] + 20, `S${i + 1}`, { size: 14, weight: 800 }));
    }
    items.sort((a, b) => a.d - b.d).forEach((it) => { g += it.g; });
    const lp = I.P(0.65, 2.35, L.cap * unit); tags.push(L_(lp[0] - 8, lp[1] + 5, `limit ${L.cap}`, { anchor: 'end', size: 13, weight: 800, fill: 'var(--red)' }));
    // followers legend in the empty corner under the grid's lower-left edge, clear of the shard names
    if (L.reads) tags.push(L_(12, H - 10, 'F: followers, 2 ticks behind', { anchor: 'start', size: 13, fill: 'var(--mute)' }));
    return { g: g + tags.join(''), h: H };
  }
  function barsNarrow(s, Wd, L, y0) {
    let g = '', y = y0; const m = s.now, bw = Wd - 120;
    m.load.forEach((v, i) => { const hc = heat(v, L.cap); g += L_(14, y + 15, `S${i + 1}`, { anchor: 'start', size: 14, weight: 800, halo: false }) + `<rect x="50" y="${y + 4}" width="${bw}" height="14" rx="7" fill="var(--tint)"/><rect x="50" y="${y + 4}" width="${f1(Math.min(1, v / (L.cap * 1.6)) * bw)}" height="14" rx="7" fill="${hc || SC[i]}"/>` + L_(Wd - 12, y + 16, `${Math.round(v)}`, { anchor: 'end', size: 14, weight: 800, fill: hc === '#c94b5f' ? 'var(--red)' : 'var(--ink)', halo: false }); y += 28; });
    const cx = 50 + (1 / 1.6) * bw; g += `<line x1="${f1(cx)}" y1="${y0}" x2="${f1(cx)}" y2="${y}" stroke="var(--red)" stroke-width="2" stroke-dasharray="4 4"/>` + L_(cx, y + 14, `limit ${L.cap}`, { size: 13, fill: 'var(--red)', halo: false });
    return { g, h: y + 34 };
  }
  NX.registerSim({
    id: ID, title: 'Shard Shuffle', engine,
    howto: {
      tap: 'Choose how to partition users, how many shards and ring points to use, then press Run. Each bar is one shard\'s load this tick.',
      win: 'No shard goes over its capacity line for the ticks in the goal (and you move no more data than allowed).',
      terms: [['shard', 'one database server holding part of the data'], ['partition key', 'what decides which shard a user lands on'], ['consistent-hash ring', 'shards own arcs of a circle, so adding one moves only a slice of the data'], ['virtual nodes', 'extra points per shard on the ring, to even out the arcs']],
    },
    sandbox: 'Spread 48 users over shards. Try each strategy, add shards, change virtual nodes and split a hot key; watch the load on each shard and how much data moves.',
    view: {
      tickMs: 900,
      render(ctx, s) {
        const Wd = ctx.w, L = Ldef(s), lk = (k) => L.lock.includes(k), c = s.c, dis = ctx.ended ? 'disabled' : '';
        let svg, h;
        if (ctx.narrow) { const ph = Math.min(320, Wd + 8), rp = ringPanel(8, 8, Wd - 16, ph, s, L), b = barsNarrow(s, Wd, L, ph + 22); svg = rp + b.g; h = lk('n') ? b.h : ph + 22 + 8 * 28 + 34; }
        else { const pw = Math.min(380, Math.round(Wd * 0.36)), a = shardsIso(ctx, s, Wd - pw - 20, L); svg = ringPanel(Wd - pw - 10, 56, pw, Math.min(pw + 40, 420), s, L) + a.g; h = Math.max(a.h, Math.min(pw + 40, 420) + 70); }
        let controls = '';
        if (!lk('strat')) controls += '<h4>Partition by</h4>' + Object.keys(STRAT).map((k) => `<button type="button" data-a="strat" data-p='{"value":"${k}"}' aria-pressed="${c.strat === k}" ${dis}>${STRAT[k]}</button>`).join('');
        if (!lk('n')) controls += `<h4>Shards</h4><button type="button" data-a="shards" data-p='{"value":${c.n - 1}}' ${c.n <= 2 || ctx.ended ? 'disabled' : ''} aria-label="Remove a shard">−</button><button type="button" data-a="shards" data-p='{"value":${c.n + 1}}' ${c.n >= 8 || ctx.ended ? 'disabled' : ''}>Shards: ${c.n} +</button>`;
        if (!lk('vn') && c.strat === 'ring') controls += '<h4>Points per shard on the ring</h4>' + [1, 4, 16, 64, 256].map((v) => `<button type="button" data-a="vnodes" data-p='{"value":${v}}' aria-pressed="${c.vn === v}" ${dis}>${v}</button>`).join('');
        if (!lk('salt')) controls += '<h4>Split the hot key into</h4>' + [1, 2, 4, 8].map((v) => `<button type="button" data-a="salt" data-p='{"value":${v}}' aria-pressed="${c.salt === v}" ${dis}>${v === 1 ? 'one key' : v + ' keys'}</button>`).join('');
        if (!lk('route') && L.reads) controls += '<h4>Send reads to</h4>' + [['leader', 'Leader only'], ['follower', 'Followers'], ['ryw', 'Followers, own posts from leader']].map(([k, l]) => `<button type="button" data-a="route" data-p='{"value":"${k}"}' aria-pressed="${c.route === k}" ${dis}>${l}</button>`).join('');
        const say = s.why ? 'Down: ' + s.why : s.msg || (s.mode === 'challenge' ? `${L.goal} Set it up, then press Run.` : 'Press Run and change the layout while it runs.');
        const st = [{ label: `busiest shard (limit ${L.cap})`, value: Math.round(s.now.max) }, { label: `data moved${L.moveMax < 1 ? ` (max ${Math.round(L.moveMax * 100)}%)` : ''}`, value: `${Math.round(s.moved * 100)}%` }];
        st.push(L.reads ? { label: 'missed their own post', value: s.staleN } : { label: 'writes this tick', value: Math.round(s.total) });
        st.push({ label: L.ticks ? `tick (of ${L.ticks})` : 'tick', value: s.t });
        return { svg, h, controls, say, stats: st };
      },
    },
  });
})(typeof window !== 'undefined' ? window : globalThis);

/* Algorithm Forge (island dsa). Three workshops on one engine:
     path    an isometric terrain grid; BFS, DFS, Dijkstra and A* expand a frontier one tile per tick
     sort    two sorts race on the same row of paper columns, one comparison per tick
     growth  mystery forges are measured as n doubles; read the ratio, name the curve, predict the next count
   The engine is pure: every search and sort is replayed from JSON state, so the same actions give the same run. */
(function (root) {
  'use strict';
  const ID = 'algorithm-forge';
  const GW = 11, GD = 7, NT = GW * GD;
  const COST = { g: 1, m: 3, w: 0, r: 0 };
  const TNAME = { g: 'grass', m: 'mud', w: 'water', r: 'wall' };
  const ALGO = {
    bfs: { name: 'BFS', ds: 'queue: first in, first out', big: 'O(V + E)', pick: 'the oldest tile in its queue' },
    dfs: { name: 'DFS', ds: 'stack: last in, first out', big: 'O(V + E)', pick: 'the newest tile on its stack' },
    dijkstra: { name: 'Dijkstra', ds: 'priority queue by cost so far (g)', big: 'O((V + E) log V)', pick: 'the cheapest frontier tile' },
    astar: { name: 'A*', ds: 'priority queue by g + h (cost so far + guess left)', big: 'O((V + E) log V), far fewer with a good h', pick: 'the tile with the lowest g + h' },
  };
  const HEUR = { manhattan: 'Manhattan distance', zero: 'zero (h = 0)', over: 'Manhattan × 3' };
  const SORTS = {
    bubble: { name: 'Bubble sort', big: 'best O(n), worst O(n²)', moves: 'swaps' },
    insertion: { name: 'Insertion sort', big: 'best O(n), worst O(n²)', moves: 'swaps' },
    merge: { name: 'Merge sort', big: 'always O(n log n)', moves: 'writes' },
    quick: { name: 'Quicksort', big: 'average O(n log n), worst O(n²)', moves: 'swaps' },
  };
  const KINDS = { random: 'random', nearly: 'nearly sorted', sorted: 'sorted', reversed: 'reversed' };
  const SIZES = [8, 12, 16, 20, 24];
  const NS = [8, 16, 32, 64];
  const CLASS = { n: 'linear', nlogn: 'n log n', n2: 'quadratic' };
  const MAPS = [
    ['gggggrggggg',
     'ggwmmmmmggg',
     'Sgwmmmmmmgg',
     'gggmmmmmmgg',
     'ggggmmmmggG',
     'grggmmmmgwg',
     'gggggggggwg'],
    ['ggggggggggg',
     'ggrgmmmmggg',
     'ggrmmmmmmgg',
     'SggmmmmmmgG',
     'ggwmmmmmmgg',
     'ggwgmmmmgrg',
     'ggggggggrgg'],
  ];
  const LEVELS = [
    { title: 'Weighted map', goal: 'Reach the crystal by the cheapest path (mud costs 3 a tile) within 70 expansions.', scene: 'path', map: 0, budget: 70, algos: ['bfs', 'dfs', 'dijkstra'] },
    { title: 'Admissible heuristic', goal: 'Give A* a heuristic that finds the cheapest path in at most 40 expansions while Dijkstra races beside it.', scene: 'path', map: 1, budget: 40, race: 'dijkstra' },
    { title: 'Nearly sorted', goal: 'Pick a sort that finishes this nearly sorted row in at most 24 comparisons and predict how its count grows.', scene: 'sort', n: 16, input: 'nearly', budget: 24, rival: 'merge' },
    { title: 'Doubling test', goal: 'Measure three mystery forges as n doubles, name each growth curve, and predict the marked forge at n = 64 within 10%.', scene: 'growth' },
  ];
  const clone = (s) => JSON.parse(JSON.stringify(s));
  const fmt = (v) => String(v).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  const xy = (i) => [i % GW, Math.floor(i / GW)];
  const man = (a, b) => { const p = xy(a), q = xy(b); return Math.abs(p[0] - q[0]) + Math.abs(p[1] - q[1]); };

  /* ---------- path search ---------- */
  function parseMap(rows) {
    let start = -1, goal = -1, tiles = '';
    rows.forEach((r, y) => [...r].forEach((c, x) => { if (c === 'S') start = y * GW + x; if (c === 'G') goal = y * GW + x; tiles += c === 'S' || c === 'G' ? 'g' : c; }));
    return { tiles, start, goal };
  }
  function nbrs(i, tiles) {
    const [x, y] = xy(i), out = [];
    [[0, -1], [1, 0], [0, 1], [-1, 0]].forEach(([dx, dy]) => { const a = x + dx, b = y + dy; if (a >= 0 && b >= 0 && a < GW && b < GD && COST[tiles[b * GW + a]] > 0) out.push(b * GW + a); });
    return out;
  }
  /** Reference Dijkstra: the cheapest cost from start to goal, or -1 if walled off. */
  function cheapest(tiles, start, goal) {
    const d = Array(NT).fill(-1), done = Array(NT).fill(0); d[start] = 0;
    for (;;) {
      let u = -1;
      for (let i = 0; i < NT; i++) if (!done[i] && d[i] >= 0 && (u < 0 || d[i] < d[u])) u = i;
      if (u < 0) return -1;
      if (u === goal) return d[u];
      done[u] = 1;
      nbrs(u, tiles).forEach((v) => { const nd = d[u] + COST[tiles[v]]; if (!done[v] && (d[v] < 0 || nd < d[v])) d[v] = nd; });
    }
  }
  const hval = (L, i, goal) => (L.algo !== 'astar' ? 0 : L.heur === 'manhattan' ? man(i, goal) : L.heur === 'over' ? 3 * man(i, goal) : 0);
  function newLane(algo, heur, P) {
    const L = { algo: algo || null, heur: algo === 'astar' ? heur || null : null, open: [], closed: Array(NT).fill(0), g: Array(NT).fill(-1), par: Array(NT).fill(-1), cur: -1, exp: 0, seq: 0, peak: 0, done: false, found: false, cost: -1, path: [], last: null };
    if (!L.algo || (L.algo === 'astar' && !L.heur)) return L;
    L.g[P.start] = 0;
    const h = hval(L, P.start, P.goal);
    L.open.push({ i: P.start, g: 0, h, f: h, s: L.seq++ });
    L.peak = 1;
    return L;
  }
  const ready = (L) => !!L && !!L.algo && !(L.algo === 'astar' && !L.heur);
  /** Pop order of a frontier: BFS oldest first, DFS newest first, Dijkstra / A* lowest f (ties: lower h, then older). */
  const before = (L, a, b) => (L.algo === 'bfs' ? a.s < b.s : L.algo === 'dfs' ? a.s > b.s : a.f < b.f || (a.f === b.f && (a.h < b.h || (a.h === b.h && a.s < b.s))));
  const order = (L) => L.open.slice().sort((a, b) => (before(L, a, b) ? -1 : before(L, b, a) ? 1 : 0));
  function expand(L, P) {
    if (!ready(L) || L.done) return false;
    if (!L.open.length) { L.done = true; L.cur = -1; L.last = { none: true }; return true; }
    let k = 0;
    for (let j = 1; j < L.open.length; j++) if (before(L, L.open[j], L.open[k])) k = j;
    const e = L.open.splice(k, 1)[0];
    L.closed[e.i] = 1; L.cur = e.i; L.exp++;
    if (e.i === P.goal) {
      L.done = true; L.found = true; L.cost = L.g[e.i];
      const path = []; for (let v = e.i; v >= 0; v = L.par[v]) path.unshift(v);
      L.path = path; L.last = { i: e.i, g: e.g, f: e.f, h: e.h, added: 0 };
      return true;
    }
    let added = 0;
    const nb = nbrs(e.i, P.tiles);
    if (L.algo === 'dfs') nb.reverse();
    nb.forEach((v) => {
      if (L.closed[v]) return;
      const ng = e.g + COST[P.tiles[v]];
      if (L.algo === 'bfs' && L.g[v] >= 0) return;
      if ((L.algo === 'dijkstra' || L.algo === 'astar') && L.g[v] >= 0 && ng >= L.g[v]) return;
      const at = L.open.findIndex((o) => o.i === v); if (at >= 0) L.open.splice(at, 1);
      L.g[v] = ng; L.par[v] = e.i;
      const h = hval(L, v, P.goal);
      L.open.push({ i: v, g: ng, h, f: ng + h, s: L.seq++ }); added++;
    });
    L.peak = Math.max(L.peak, L.open.length);
    L.last = { i: e.i, g: e.g, f: e.f, h: e.h, added };
    return true;
  }
  function newPath(map, lanes) {
    const P = clone(map); P.best = cheapest(P.tiles, P.start, P.goal);
    P.lanes = lanes.map((l) => (l ? newLane(l[0], l[1], P) : null));
    return P;
  }
  const relane = (P) => { P.best = cheapest(P.tiles, P.start, P.goal); P.lanes = P.lanes.map((L) => (L ? newLane(L.algo, L.heur, P) : null)); };
  const mudOn = (P, L) => L.path.filter((i) => P.tiles[i] === 'm').length;

  /* ---------- sorting: each sort is replayed as a trace of [0 compare | 1 swap | 2 write, i, j] ---------- */
  function trace(algo, input) {
    const a = input.slice(), ops = [], n = a.length;
    const sw = (i, j) => { const t = a[i]; a[i] = a[j]; a[j] = t; ops.push([1, i, j]); };
    if (algo === 'bubble') {
      for (let end = n - 1; end > 0; end--) { let any = false; for (let i = 0; i < end; i++) { ops.push([0, i, i + 1]); if (a[i] > a[i + 1]) { sw(i, i + 1); any = true; } } if (!any) break; }
    } else if (algo === 'insertion') {
      for (let i = 1; i < n; i++) for (let j = i; j > 0; j--) { ops.push([0, j - 1, j]); if (a[j - 1] > a[j]) sw(j - 1, j); else break; }
    } else if (algo === 'merge') {
      const aux = a.slice();
      const ms = (lo, hi) => {
        if (hi <= lo) return;
        const mid = (lo + hi) >> 1; ms(lo, mid); ms(mid + 1, hi);
        for (let k = lo; k <= hi; k++) aux[k] = a[k];
        let i = lo, j = mid + 1;
        for (let k = lo; k <= hi; k++) {
          if (i > mid) a[k] = aux[j++];
          else if (j > hi) a[k] = aux[i++];
          else { ops.push([0, k, j]); a[k] = aux[j] < aux[i] ? aux[j++] : aux[i++]; }
          ops.push([2, k, a[k]]);
        }
      };
      ms(0, n - 1);
    } else if (algo === 'quick') {
      const qs = (lo, hi) => {
        if (lo >= hi) return;
        const p = a[hi]; let i = lo - 1;
        for (let j = lo; j < hi; j++) { ops.push([0, j, hi]); if (a[j] < p) { i++; if (i !== j) sw(i, j); } }
        if (i + 1 !== hi) sw(i + 1, hi);
        qs(lo, i); qs(i + 2, hi);
      };
      qs(0, n - 1);
    }
    return ops;
  }
  const countCmp = (algo, input) => trace(algo, input).filter((o) => o[0] === 0).length;
  function makeInput(kind, n, seed) {
    const a = Array.from({ length: n }, (_, i) => i + 1);
    let r = (Math.abs(seed) * 7919 + 13) % 2147483647 || 1;
    const rnd = (m) => (r = (r * 16807) % 2147483647) % m;
    if (kind === 'reversed') return a.reverse();
    if (kind === 'sorted') return a;
    if (kind === 'random') { for (let i = n - 1; i > 0; i--) { const j = rnd(i + 1), t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
    const slots = []; for (let p = 0; p + 3 < n; p += 2) slots.push(p);   // disjoint pairs, never the last pair
    for (let k = Math.max(1, Math.floor(n / 8)); k > 0 && slots.length; k--) { const p = slots.splice(rnd(slots.length), 1)[0], t = a[p]; a[p] = a[p + 1]; a[p + 1] = t; }
    return a;
  }
  const newSortLane = (algo, base) => ({ algo: algo || null, arr: base.slice(), pos: 0, comps: 0, moves: 0, done: false, hi: [], mv: [] });
  function newSort(n, input, shuf, algos, seed) {
    const base = makeInput(input, n, seed * 31 + shuf);
    return { n, input, shuf, base, lanes: algos.map((a) => newSortLane(a, base)), pred: null };
  }
  function sortStep(L, base) {
    if (!L.algo || L.done) return false;
    const ops = trace(L.algo, base);
    L.hi = []; L.mv = [];
    let first = true;
    while (L.pos < ops.length && (first || ops[L.pos][0] !== 0)) {
      const [t, i, j] = ops[L.pos++]; first = false;
      if (t === 0) { L.comps++; L.hi = [i, j]; } else if (t === 1) { const x = L.arr[i]; L.arr[i] = L.arr[j]; L.arr[j] = x; L.moves++; L.mv.push(i, j); } else { L.arr[i] = j; L.moves++; L.mv.push(i); }
    }
    if (L.pos >= ops.length) { L.done = true; L.hi = []; }
    return true;
  }
  /** Which growth shape a comparison count looks like at size n: under 2n, 2n to n²/4, or over n²/4. */
  const bucket = (c, n) => (c < 2 * n ? 'n' : c <= (n * n) / 4 ? 'nlogn' : 'n2');
  const raceDone = (S) => S.lanes.every((L) => !L.algo || L.done) && S.lanes.some((L) => L.algo && L.pos > 0);

  /* ---------- growth: forges measured at n = 8, 16, 32, 64 ---------- */
  const FORGES = [{ algo: 'insertion', input: 'sorted', cls: 'n' }, { algo: 'merge', input: 'random', cls: 'nlogn' }, { algo: 'bubble', input: 'reversed', cls: 'n2' }];
  const PERMS = [[0, 1, 2], [0, 2, 1], [1, 0, 2], [1, 2, 0], [2, 0, 1], [2, 1, 0]];
  function measure(G) {
    if (G.k >= NS.length) return false;
    const n = NS[G.k];
    const avg = (f, j) => (f.input !== 'random' ? countCmp(f.algo, makeInput(f.input, n, G.seed + j)) : Math.round([0, 1, 2].reduce((t, r) => t + countCmp(f.algo, makeInput('random', n, G.seed + j + 101 * r)), 0) / 3));
    G.forges.forEach((f, j) => G.counts[j].push(avg(f, j)));
    G.k++;
    return true;
  }
  function newGrowth(forges, seed, mystery, upto) {
    const G = { forges, seed, mystery, k: 0, counts: forges.map(() => []), tags: forges.map(() => null), guess: null, target: forges.findIndex((f) => f.cls === 'n2') };
    while (G.k < upto) measure(G);
    return G;
  }
  const ratios = (c) => c.slice(1).map((v, i) => v / c[i]);
  /** Nearest of the three doubling ratios ×2, ×2.5, ×4 (on a log scale). */
  const looks = (c) => { const r = ratios(c); if (!r.length) return null; const m = r[r.length - 1]; return m < 2.24 ? 'n' : m < 3.16 ? 'nlogn' : 'n2'; };

  /* ---------- the engine ---------- */
  const engine = {
    id: ID, domain: 'dsa', realtime: true, levels: LEVELS,
    create({ mode = 'sandbox', level = 0, seed = 7 } = {}) {
      const s = { mode, level: mode === 'challenge' ? level : 0, seed, scene: 'path', path: null, sort: null, growth: null, note: '' };
      if (mode !== 'challenge') {
        s.path = newPath(parseMap(MAPS[0]), [['bfs'], ['dijkstra']]);
        s.sort = newSort(16, 'random', 0, ['insertion', 'merge'], seed);
        s.growth = newGrowth([{ algo: 'insertion', input: 'random', cls: null }], seed, false, 1);
        s.note = 'Lane A runs BFS and lane B runs Dijkstra on the same map. Press Step to expand one tile in each lane.';
        return s;
      }
      const L = LEVELS[level];
      s.scene = L.scene;
      if (L.scene === 'path') {
        s.path = newPath(parseMap(MAPS[L.map]), L.race ? [['astar'], [L.race]] : [[null]]);
        s.note = L.race ? 'Choose a heuristic for A*. Dijkstra runs beside it with no heuristic at all.' : 'Choose an algorithm, then Step or Run. Watch which tiles it expands first.';
      } else if (L.scene === 'sort') {
        s.sort = newSort(L.n, L.input, 0, [null, L.rival], seed);
        s.note = 'Pick your sort and predict its comparison count, then Run the race against merge sort.';
      } else {
        s.growth = newGrowth(PERMS[seed % 6].map((k) => FORGES[k]), seed, true, 3);
        s.note = 'Each forge sorted n = 8, 16 and 32 items. Read how the count grows each time n doubles.';
      }
      return s;
    },
    actions(s) {
      const a = [{ type: 'tick' }], ch = s.mode === 'challenge', L = ch ? LEVELS[s.level] : null;
      if (!ch) ['path', 'sort', 'growth'].filter((v) => v !== s.scene).forEach((value) => a.push({ type: 'scene', value }));
      if (s.scene === 'path') {
        const P = s.path;
        if (!ch || L.algos) (ch ? L.algos : Object.keys(ALGO)).forEach((value) => { if (P.lanes[0].algo !== value) a.push({ type: 'algo', lane: 0, value }); });
        if (!ch) ['off', ...Object.keys(ALGO)].forEach((value) => { if ((P.lanes[1] ? P.lanes[1].algo : 'off') !== value) a.push({ type: 'algo', lane: 1, value }); });
        P.lanes.forEach((Ln, lane) => { if (Ln && Ln.algo === 'astar' && (!ch || lane === 0)) Object.keys(HEUR).forEach((value) => { if (Ln.heur !== value) a.push({ type: 'heur', lane, value }); }); });
        if (!ch) {
          for (let i = (s.seed % 5); i < NT; i += 9) if (i !== P.start && i !== P.goal) ['g', 'm', 'w', 'r'].forEach((kind) => { if (P.tiles[i] !== kind) a.push({ type: 'paint', i, kind }); });
          [3, 25, 51, 73].forEach((i) => { if (COST[P.tiles[i]] > 0 && i !== P.start && i !== P.goal) { a.push({ type: 'place', what: 'start', i }); a.push({ type: 'place', what: 'goal', i }); } });
        }
      } else if (s.scene === 'sort') {
        const S = s.sort, fresh = S.lanes.every((Ln) => Ln.pos === 0);
        Object.keys(SORTS).forEach((value) => { if (S.lanes[0].algo !== value) a.push({ type: 'sort', lane: 0, value }); if (!ch && S.lanes[1].algo !== value) a.push({ type: 'sort', lane: 1, value }); });
        if (ch && fresh) Object.keys(CLASS).forEach((value) => { if (S.pred !== value) a.push({ type: 'pred', value }); });
        if (!ch) {
          Object.keys(KINDS).forEach((value) => { if (S.input !== value) a.push({ type: 'input', value }); });
          SIZES.forEach((value) => { if (S.n !== value) a.push({ type: 'size', value }); });
          a.push({ type: 'shuffle' });
        }
      } else {
        const G = s.growth;
        if (ch) {
          G.forges.forEach((f, j) => Object.keys(CLASS).forEach((value) => { if (G.tags[j] !== value) a.push({ type: 'tag', f: j, value }); }));
          [500, 1000, 1500, 2000, 2500].forEach((value) => { if (G.guess !== value) a.push({ type: 'guess', value }); });
        } else {
          Object.keys(SORTS).forEach((value) => { if (G.forges[0].algo !== value) a.push({ type: 'galgo', value }); });
          Object.keys(KINDS).forEach((value) => { if (G.forges[0].input !== value) a.push({ type: 'ginput', value }); });
        }
      }
      return a;
    },
    apply(s, a) {
      const ch = s.mode === 'challenge', L = ch ? LEVELS[s.level] : null, n = clone(s);
      if (a.type === 'scene') {
        if (ch || !['path', 'sort', 'growth'].includes(a.value) || a.value === s.scene) return s;
        n.scene = a.value;
        n.note = { path: 'Pathfinding: each Step expands one tile in every lane.', sort: 'Sorting race: each Step is one comparison in each lane.', growth: 'Growth: each Step doubles n and measures the comparisons again.' }[a.value];
        return n;
      }
      if (s.scene === 'path') {
        const P = n.path;
        if (a.type === 'tick') {
          let moved = false;
          P.lanes.forEach((Ln) => { if (Ln && expand(Ln, P)) moved = true; });
          if (!moved) return s;
          n.note = pathNote(n);
          return n;
        }
        if (a.type === 'algo') {
          const lane = a.lane === 1 ? 1 : 0, v = a.value;
          if (ch && (lane !== 0 || !L.algos || !L.algos.includes(v))) return s;
          if (!ch && !(v in ALGO) && !(lane === 1 && v === 'off')) return s;
          const cur = P.lanes[lane] ? P.lanes[lane].algo : 'off';
          if (cur === v) return s;
          P.lanes[lane] = v === 'off' ? null : newLane(v, v === 'astar' ? (P.lanes[lane] && P.lanes[lane].heur) || 'manhattan' : null, P);
          relane(P);
          n.note = v === 'off' ? 'Lane B is off: one search at a time.' : `${ALGO[v].name} keeps its frontier in a ${ALGO[v].ds}. Both lanes restart.`;
          return n;
        }
        if (a.type === 'heur') {
          const lane = a.lane === 1 ? 1 : 0, Ln = P.lanes[lane];
          if (!Ln || Ln.algo !== 'astar' || !(a.value in HEUR) || Ln.heur === a.value || (ch && lane !== 0)) return s;
          Ln.heur = a.value; relane(P);
          n.note = { manhattan: 'Manhattan distance counts the tiles left to the goal. Every tile costs at least 1, so it never overestimates.', zero: 'With h = 0, A* has no sense of direction: it orders the frontier exactly like Dijkstra.', over: 'Manhattan × 3 guesses three times the tiles left. On grass that overestimates the real cost.' }[a.value];
          return n;
        }
        if (a.type === 'paint') {
          if (ch || !(a.kind in COST) || !(a.i >= 0 && a.i < NT) || P.tiles[a.i] === a.kind) return s;
          if ((a.i === P.start || a.i === P.goal) && !COST[a.kind]) return s;
          P.tiles = P.tiles.slice(0, a.i) + a.kind + P.tiles.slice(a.i + 1);
          relane(P);
          n.note = `Painted ${TNAME[a.kind]}${COST[a.kind] ? ` (cost ${COST[a.kind]} to enter)` : ' (impassable)'}. The searches restart.${P.best < 0 ? ' The goal is now walled off.' : ''}`;
          return n;
        }
        if (a.type === 'place') {
          if (ch || !['start', 'goal'].includes(a.what) || !(a.i >= 0 && a.i < NT) || !COST[P.tiles[a.i]] || a.i === P.start || a.i === P.goal) return s;
          P[a.what] = a.i; relane(P);
          n.note = `Moved the ${a.what === 'start' ? 'start' : 'crystal'}. The searches restart.`;
          return n;
        }
        return s;
      }
      if (s.scene === 'sort') {
        const S = n.sort, fresh = s.sort.lanes.every((Ln) => Ln.pos === 0);
        if (a.type === 'tick') {
          if (ch && (!S.lanes[0].algo || !S.pred)) return s;
          let moved = false;
          S.lanes.forEach((Ln) => { if (sortStep(Ln, S.base)) moved = true; });
          if (!moved) return s;
          n.note = sortNote(n);
          return n;
        }
        if (a.type === 'sort') {
          const lane = a.lane === 1 ? 1 : 0;
          if (!(a.value in SORTS) || (ch && lane !== 0) || S.lanes[lane].algo === a.value) return s;
          S.lanes[lane].algo = a.value;
          S.lanes = S.lanes.map((Ln) => newSortLane(Ln.algo, S.base));
          n.note = `${SORTS[a.value].name}: ${SORTS[a.value].big}. The race restarts.`;
          return n;
        }
        if (a.type === 'pred') {
          if (!ch || !fresh || !(a.value in CLASS) || S.pred === a.value) return s;
          S.pred = a.value; n.note = `You predict your sort's count will look ${CLASS[a.value]}.`;
          return n;
        }
        if (ch) return s;
        if (a.type === 'input' || a.type === 'size' || a.type === 'shuffle') {
          const kind = a.type === 'input' ? a.value : S.input, size = a.type === 'size' ? +a.value : S.n;
          if (!(kind in KINDS) || !SIZES.includes(size) || (a.type === 'input' && kind === S.input) || (a.type === 'size' && size === S.n)) return s;
          n.sort = newSort(size, kind, S.shuf + (a.type === 'shuffle' ? 1 : 0), S.lanes.map((Ln) => Ln.algo), s.seed);
          n.note = `New ${KINDS[kind]} row of ${size}. The race restarts.`;
          return n;
        }
        return s;
      }
      const G = n.growth;
      if (a.type === 'tick') {
        if (G.k >= NS.length) return s;
        if (ch && G.k === NS.length - 1 && (G.tags.some((t) => !t) || G.guess == null)) return s;
        measure(G);
        n.note = growthNote(n);
        return n;
      }
      if (ch && a.type === 'tag') {
        if (!(a.f >= 0 && a.f < G.forges.length) || !(a.value in CLASS) || G.tags[a.f] === a.value || G.k >= NS.length) return s;
        G.tags[a.f] = a.value; n.note = `Forge ${'ABC'[a.f]} tagged ${CLASS[a.value]}.`;
        return n;
      }
      if (ch && a.type === 'guess') {
        const v = Math.round(+a.value);
        if (!Number.isFinite(v) || v < 0 || v > 4000 || v === G.guess || G.k >= NS.length) return s;
        G.guess = v; n.note = `Your guess for forge ${'ABC'[G.target]} at n = 64: ${fmt(v)} comparisons.`;
        return n;
      }
      if (!ch && (a.type === 'galgo' || a.type === 'ginput')) {
        const f = { ...G.forges[0] };
        if (a.type === 'galgo') { if (!(a.value in SORTS) || f.algo === a.value) return s; f.algo = a.value; } else { if (!(a.value in KINDS) || f.input === a.value) return s; f.input = a.value; }
        n.growth = newGrowth([f], s.seed, false, 1);
        n.note = `${SORTS[f.algo].name} on ${KINDS[f.input]} input. Step to double n and measure again.`;
        return n;
      }
      return s;
    },
    status(s) {
      if (s.mode !== 'challenge') return { phase: 'playing' };
      const L = LEVELS[s.level];
      if (L.scene === 'path') {
        const P = s.path, A = P.lanes[0];
        if (A.done) {
          if (A.found && A.cost === P.best) return { phase: 'won', score: Math.max(10, 100 - Math.round((40 * A.exp) / L.budget)) };
          return { phase: 'lost', reason: pathLoss(s) };
        }
        if (A.exp >= L.budget) {
          const why = A.algo === 'astar' && A.heur === 'zero' ? 'h = 0 is admissible but gives A* no direction, so it spread out like Dijkstra' : `${ALGO[A.algo].name} spread out in every direction`;
          return { phase: 'lost', reason: `all ${L.budget} expansions used: ${why}.` };
        }
        return { phase: 'playing' };
      }
      if (L.scene === 'sort') {
        const S = s.sort, A = S.lanes[0];
        if (A.comps > L.budget) return { phase: 'lost', reason: sortLoss(A, L.budget) };
        if (raceDone(S)) {
          const got = bucket(A.comps, S.n);
          if (got === S.pred) return { phase: 'won', score: Math.max(10, 100 - Math.round((40 * A.comps) / L.budget)) };
          return { phase: 'lost', reason: `${SORTS[A.algo].name} took ${A.comps} comparisons for n = ${S.n}: ${got === 'n' ? `under 2n = ${2 * S.n}, so linear` : CLASS[got]}, not ${CLASS[S.pred]}.` };
        }
        return { phase: 'playing' };
      }
      const G = s.growth;
      if (G.k < NS.length) return { phase: 'playing' };
      const bad = G.forges.findIndex((f, j) => G.tags[j] !== f.cls);
      if (bad >= 0) {
        const c = G.counts[bad], r = ratios(c).slice(0, 3).map((v) => '×' + v.toFixed(1)).join(', ');
        return { phase: 'lost', reason: `forge ${'ABC'[bad]} grew ${r} as n doubled: ${CLASS[G.forges[bad].cls]}, not ${CLASS[G.tags[bad]]}.` };
      }
      const c = G.counts[G.target], act = c[3], err = Math.abs(G.guess - act) / act;
      if (err > 0.1) return { phase: 'lost', reason: `forge ${'ABC'[G.target]} took ${fmt(act)} at n = 64, so your ${fmt(G.guess)} is ${Math.round(err * 100)}% off. Quadratic means ×4 per doubling.` };
      return { phase: 'won', score: Math.max(10, 100 - Math.round(err * 300)) };
    },
    invariants(s) {
      const e = [];
      if (s.path) {
        const P = s.path;
        if (P.tiles.length !== NT || /[^gmwr]/.test(P.tiles)) e.push('bad terrain string');
        if (P.start === P.goal || !COST[P.tiles[P.start]] || !COST[P.tiles[P.goal]]) e.push('start or goal on an impassable tile');
        P.lanes.forEach((L, k) => {
          if (!L) return;
          const ids = L.open.map((o) => o.i);
          if (new Set(ids).size !== ids.length) e.push(`lane ${k}: a tile is in the frontier twice`);
          if (L.open.some((o) => L.closed[o.i] || !COST[P.tiles[o.i]] || o.g !== L.g[o.i])) e.push(`lane ${k}: frontier entry is closed, walled or stale`);
          if (L.closed.reduce((t, v) => t + v, 0) !== L.exp) e.push(`lane ${k}: expanded count differs from closed tiles`);
          for (let i = 0; i < NT; i++) if (L.par[i] >= 0 && (!L.closed[L.par[i]] || L.g[i] !== L.g[L.par[i]] + COST[P.tiles[i]])) { e.push(`lane ${k}: parent of ${i} is not settled or g is wrong`); break; }
          if (L.found) {
            const p = L.path;
            if (p[0] !== P.start || p[p.length - 1] !== P.goal) e.push(`lane ${k}: path does not join start to goal`);
            if (p.some((v, j) => j && man(v, p[j - 1]) !== 1)) e.push(`lane ${k}: path jumps`);
            if (p.slice(1).reduce((t, v) => t + COST[P.tiles[v]], 0) !== L.cost) e.push(`lane ${k}: path cost is not the sum of its tiles`);
            if (P.best >= 0 && L.cost < P.best) e.push(`lane ${k}: beat the true cheapest path`);
          }
        });
      }
      if (s.sort) {
        const S = s.sort, sorted = S.base.slice().sort((x, y) => x - y).join();
        S.lanes.forEach((L, k) => {
          if (L.arr.slice().sort((x, y) => x - y).join() !== sorted) e.push(`sort lane ${k}: values were lost or duplicated`);
          if (L.done && L.arr.some((v, i) => i && v < L.arr[i - 1])) e.push(`sort lane ${k}: finished but not sorted`);
        });
      }
      if (s.growth) {
        const G = s.growth;
        if (G.k < 0 || G.k > NS.length || G.counts.some((c) => c.length !== G.k)) e.push('growth: measurement count mismatch');
      }
      return e;
    },
    telemetry(p, n, a) {
      const ev = new Set();
      if (a.type !== 'tick') return [];
      if (n.scene === 'path') {
        n.path.lanes.forEach((L, k) => {
          const B = p.path.lanes[k];
          if (!L || !B || B.done || !L.done || !L.found) return;
          ev.add('frontier_expanded');
          if (L.cost === n.path.best) { ev.add('shortest_path_found'); if (L.algo === 'astar' && L.heur === 'manhattan') ev.add('heuristic_admissible'); }
        });
      } else if (n.scene === 'sort') {
        if (!raceDone(p.sort) && raceDone(n.sort)) ev.add('sort_race_finished');
        const A = n.sort.lanes[0];
        if (n.mode === 'challenge' && !p.sort.lanes[0].done && A.done && A.comps <= LEVELS[n.level].budget && bucket(A.comps, n.sort.n) === n.sort.pred) ev.add('comparisons_counted');
      } else if (n.mode === 'challenge' && p.growth.k < NS.length && n.growth.k === NS.length) {
        const G = n.growth;
        if (G.forges.every((f, j) => G.tags[j] === f.cls)) ev.add('growth_curve_matched');
        const act = G.counts[G.target][3];
        if (Math.abs(G.guess - act) <= 0.1 * act) ev.add('ops_counter_predicted');
      }
      return [...ev];
    },
    demo: {
      win: { opts: { mode: 'challenge', level: 1 }, actions: [{ type: 'heur', lane: 0, value: 'manhattan' }].concat(Array.from({ length: 29 }, () => ({ type: 'tick' }))) },
      loss: { opts: { mode: 'challenge', level: 0 }, actions: [{ type: 'algo', lane: 0, value: 'bfs' }].concat(Array.from({ length: 65 }, () => ({ type: 'tick' }))) },
    },
  };
  function pathNote(s) {
    const P = s.path, A = P.lanes[0];
    if (!A || !A.last) return '';
    const nm = ALGO[A.algo].name;
    if (A.done && A.found) return `${nm} reached the crystal: path cost ${A.cost} through ${A.path.length - 1} tiles${A.cost === P.best ? ', the cheapest possible.' : `, but the cheapest costs ${P.best}.`}`;
    if (A.done) return `${nm} emptied its frontier: the crystal cannot be reached.`;
    const key = A.algo === 'astar' ? `g + h = ${A.last.g} + ${A.last.h} = ${A.last.f}` : `g = ${A.last.g}`;
    return `${nm} took ${ALGO[A.algo].pick} (${key}) and added ${A.last.added} new neighbour${A.last.added === 1 ? '' : 's'} to its frontier.`;
  }
  function pathLoss(s) {
    const P = s.path, A = P.lanes[0], m = mudOn(P, A);
    if (A.algo === 'bfs') return `BFS counts tiles, not cost: it crossed ${m} mud tile${m === 1 ? '' : 's'} (cost ${A.cost}, cheapest ${P.best}).`;
    if (A.algo === 'dfs') return `DFS kept the first path it dug out (cost ${A.cost}, cheapest ${P.best}).`;
    if (A.algo === 'astar' && A.heur === 'over') return `Manhattan × 3 overestimates, so A* ploughed through ${m} mud tiles (cost ${A.cost}, cheapest ${P.best}).`;
    return `the path cost ${A.cost}, but the cheapest costs ${P.best}`;
  }
  function sortNote(s) {
    const S = s.sort, [A, B] = S.lanes;
    const one = (L, t) => (!L.algo ? '' : L.done ? `${t} ${SORTS[L.algo].name} finished in ${L.comps} comparisons.` : '');
    const done = [one(A, 'A:'), one(B, 'B:')].filter(Boolean).join(' ');
    if (done) return done;
    const [i, j] = A.hi;
    return A.hi.length ? `${SORTS[A.algo].name} compared positions ${i + 1} and ${j + 1}${A.mv.length ? ' and moved values' : ''}: ${A.comps} comparisons so far.` : '';
  }
  function sortLoss(A, budget) {
    const why = { bubble: 'every pass sweeps the whole row', merge: 'it splits and merges even when the row is already in order', quick: 'its last-item pivot is the largest here, so each split peels off just one item' }[A.algo] || 'it compared too often';
    return `${SORTS[A.algo].name} went past ${budget} comparisons: ${why}.`;
  }
  function growthNote(s) {
    const G = s.growth, n = NS[G.k - 1];
    const parts = G.forges.map((f, j) => { const c = G.counts[j], r = c.length > 1 ? c[c.length - 1] / c[c.length - 2] : 0; return `${G.mystery ? 'forge ' + 'ABC'[j] : SORTS[f.algo].name} ${fmt(c[c.length - 1])}${r ? ` (×${r.toFixed(1)})` : ''}`; });
    const tail = !G.mystery && G.k > 1 ? ` That looks ${CLASS[looks(G.counts[0])]}.` : '';
    return `Measured n = ${n}: ${parts.join(', ')}.${tail}`;
  }
  if (typeof module !== 'undefined' && module.exports) { module.exports = engine; return; }

  /* ================= view ================= */
  const NX = root.NX;
  const AMBER = '#f0b43c', AMBER_L = '#f7d991', PAPER = '#fff3d9', RIBBON = '#c94b5f', TEAL = '#3a9e98', PLUM = '#8e6cc2', CORAL = '#e07a5f', BLUE = '#9fb8e6';
  const TCOL = { g: '#9cc46e', m: '#93653f', w: '#6cb0db', r: '#9a9dab' };
  const TH = { g: 0.2, m: 0.14, w: 0.06, r: 0.2 };
  const FCOL = [CORAL, '#5a7ec8', PLUM];
  const f1 = (v) => Math.round(v * 10) / 10;
  const T = (x, y, text, o = {}) => NX.label(x, y, text, { anchor: 'start', halo: false, size: 13, ...o });
  const chars = (w, size) => Math.max(10, Math.floor((w - 28) / (size * 0.6)));
  const btn = (a, p, label, on, dis) => `<button type="button" data-a="${a}" data-p='${JSON.stringify(p)}' aria-pressed="${!!on}"${dis ? ' disabled' : ''}>${label}</button>`;
  const sel = (a, p, opts, cur, aria, ph) => `<select data-a="${a}" data-p='${JSON.stringify(p)}' aria-label="${aria}">${cur == null ? `<option value="" selected disabled>${ph || 'choose…'}</option>` : ''}${opts.map(([v, t]) => `<option value="${v}"${v === cur ? ' selected' : ''}>${t}</option>`).join('')}</select>`;

  /** Centre an iso grid of gw x gd cells (gh tall) in a box at (bx, by) of width bw. */
  function fit(bx, by, bw, gw, gd, gh, pad, maxS) {
    const s = Math.max(8, Math.min(maxS, (bw - 2 * pad) / (gw + gd)));
    const I = NX.iso(bx + (bw - (gw + gd) * s) / 2 + gd * s, by + pad + gh * s, s);
    I.h = Math.ceil(((gw + gd) * s) / 2 + gh * s + 2 * pad);
    return I;
  }
  /** Iso columns in a row along the grid's anti-diagonal, so the row reads left to right on screen without
      occluding itself. Column k stands on a b x b footprint at I.at(k); a paper plank runs under the row. */
  function rowFit(bx, by, bw, m, b, st, maxH, pad, maxS) {
    const s = Math.max(8, Math.min(maxS, (bw - 2 * pad) / ((m - 1) * 2 * st + 2 * b))), W = ((m - 1) * 2 * st + 2 * b) * s;
    const I = NX.iso(bx + (bw - W) / 2 + ((m - 1) * st + b) * s, by + pad + maxH * s - ((m - 1) * st * s) / 2, s);
    I.at = (k) => [k * st, (m - 1 - k) * st];
    I.base = by + pad + maxH * s;
    I.h = Math.ceil(pad * 2 + maxH * s + b * s + 0.22 * s);
    I.plank = (fill) => { const L = bx + (bw - W) / 2 - 0.25 * s, R = L + W + 0.5 * s, t = I.base - 0.12 * s, u = I.base + (b + 0.12) * s, d = 0.2 * s; return `<rect x="${f1(L)}" y="${f1(t)}" width="${f1(R - L)}" height="${f1(u - t)}" fill="${NX.shade(fill, 0.1)}"/><rect x="${f1(L)}" y="${f1(u)}" width="${f1(R - L)}" height="${f1(d)}" fill="${NX.shade(fill, -0.22)}"/><line x1="${f1(L)}" y1="${f1(t)}" x2="${f1(R)}" y2="${f1(t)}" stroke="#fff" stroke-opacity=".5"/>`; };
    I.cx = (k) => I.P(I.at(k)[0] + b / 2, I.at(k)[1] + b / 2, 0);
    return I;
  }
  /** Flat paper card made of rows: {head,title}, {text}, {tokens,lead}, {bar}. */
  function card(x, y, w, rows, minH = 0) {
    let g = '', cy = y + 10;
    rows.filter(Boolean).forEach((r) => {
      if (r.head) {
        const lines = NX.wrap(r.title, chars(w - 34, 16));
        g += NX.token(x + 25, cy + 14, r.head, { r: 13, fill: r.color || AMBER, size: 13 });
        lines.forEach((ln, i) => { g += T(x + 46, cy + 20 + i * 20, ln, { size: 16, font: 'd', weight: 600, fill: 'var(--ink)' }); });
        cy += Math.max(30, lines.length * 20 + 10);
      } else if (r.text != null) {
        const size = r.size || 13, lines = NX.wrap(r.text, chars(w, size));
        lines.forEach((ln, i) => { g += T(x + 14, cy + size + i * (size + 5), ln, { size, fill: r.fill || 'var(--mute)', weight: r.weight || 700 }); });
        cy += lines.length * (size + 5) + 3;
      } else if (r.tokens) {
        const lw = r.lead.length * 7.3 + 8, per = Math.max(1, Math.floor((w - 30 - lw) / 28));
        const shown = r.tokens.slice(0, r.tokens.length > per ? per - 1 : per);
        g += T(x + 14, cy + 19, r.lead, { fill: 'var(--mute)' });
        shown.forEach((t, i) => { g += NX.token(x + 14 + lw + 13 + i * 28, cy + 14, t.label, { r: 12, fill: t.fill, size: 13 }); });
        if (shown.length < r.tokens.length) g += T(x + 14 + lw + shown.length * 28 + 2, cy + 19, `+${r.tokens.length - shown.length}`, { fill: 'var(--mute)' });
        if (!r.tokens.length) g += T(x + 14 + lw, cy + 19, r.empty, { fill: 'var(--mute)' });
        cy += 36;
      } else if (r.bar != null) {
        const bw = w - 28, fr = Math.max(0, Math.min(1, r.bar));
        g += `<rect x="${f1(x + 14)}" y="${f1(cy + 4)}" width="${f1(bw)}" height="10" rx="5" fill="var(--tint)" stroke="var(--line)"/><rect x="${f1(x + 14)}" y="${f1(cy + 4)}" width="${f1(Math.max(10, bw * fr))}" height="10" rx="5" fill="${r.color}"/>`;
        cy += 20;
      }
    });
    const h = Math.max(minH, cy - y + 6);
    return { svg: NX.sheet(x, y, w, h, { stroke: 'var(--line)', sw: 1.5 }) + g, h };
  }
  /** Equal-height cards side by side or stacked. */
  const cards = (specs) => { const hs = specs.map((c) => card(c.x, c.y, c.w, c.rows).h), m = Math.max(...hs); return specs.map((c) => card(c.x, c.y, c.w, c.rows, c.same ? m : 0)); };
  function legend(x, y, w, items) {
    let g = '', cx = x, cy = y;
    items.forEach((it) => {
      const iw = 26 + it.label.length * 7.3 + 16;
      if (cx + iw > x + w && cx > x) { cx = x; cy += 26; }
      g += it.line ? `<line x1="${f1(cx)}" y1="${f1(cy + 7)}" x2="${f1(cx + 18)}" y2="${f1(cy + 7)}" stroke="${it.fill}" stroke-width="5" stroke-linecap="round"/>` : `<rect x="${f1(cx)}" y="${f1(cy)}" width="18" height="14" rx="3" fill="${it.fill}" stroke="${it.stroke || 'var(--line)'}" stroke-width="1.5"/>`;
      g += T(cx + 24, cy + 12, it.label, { fill: 'var(--ink)' });
      cx += iw;
    });
    return { svg: g, h: cy - y + 18 };
  }

  /* ---------- pathfinding ---------- */
  function gem(I, x, y, z) {
    const c = I.P(x, y, z), s = I.s, top = [c[0], c[1] - 1.05 * s], l = [c[0] - 0.27 * s, c[1] - 0.5 * s], r = [c[0] + 0.27 * s, c[1] - 0.5 * s], b = [c[0], c[1] - 0.06 * s];
    const pts = (a) => a.map((p) => f1(p[0]) + ',' + f1(p[1])).join(' ');
    return `<g><ellipse cx="${f1(c[0])}" cy="${f1(c[1])}" rx="${f1(s * 0.3)}" ry="${f1(s * 0.13)}" fill="var(--shade)" opacity=".55"/><polygon points="${pts([top, l, b])}" fill="#b393e0"/><polygon points="${pts([top, r, b])}" fill="${PLUM}"/><polyline points="${pts([l, top, r])}" fill="none" stroke="#fff" stroke-opacity=".7" stroke-width="1.2"/></g>`;
  }
  function pathBoard(I, P, L, tool) {
    let g = '';
    const open = new Set(L ? L.open.map((o) => o.i) : []), next = L && !L.done && L.open.length ? order(L)[0].i : -1, live = L && !L.done ? L.cur : -1;
    const cells = Array.from({ length: NT }, (_, i) => i).sort((a, b) => { const p = xy(a), q = xy(b); return p[0] + p[1] - q[0] - q[1] || p[0] - q[0]; });
    cells.forEach((i) => {
      const [x, y] = xy(i), t = P.tiles[i], th = TH[t], s = I.s;
      let attrs = '';
      if (tool) attrs = tool === 'start' || tool === 'goal' ? `data-a="place" data-p='{"what":"${tool}","i":${i}}' aria-label="Move the ${tool === 'start' ? 'start' : 'crystal'} to ${x}, ${y}"` : `data-a="paint" data-p='{"i":${i},"kind":"${tool}"}' aria-label="Paint ${x}, ${y} as ${TNAME[tool]}"`;
      g += I.block(x, y, 0, 1, 1, th, TCOL[t], { attrs });
      if (t === 'm') [[0.3, 0.35], [0.68, 0.62], [0.35, 0.72]].forEach(([a, b]) => { const p = I.P(x + a, y + b, th); g += `<ellipse cx="${f1(p[0])}" cy="${f1(p[1])}" rx="${f1(s * 0.08)}" ry="${f1(s * 0.04)}" fill="#6b4529"/>`; });
      if (t === 'w') g += I.tile(x + 0.22, y + 0.42, 0.56, 0.14, '#ffffff', { z: th, op: 0.45 });
      if (t === 'g' && (x * 3 + y * 5) % 7 === 2) { const p = I.P(x + 0.72, y + 0.3, th), k = s * 0.09; g += `<path d="M${f1(p[0] - k)},${f1(p[1])} l${f1(-k * 0.6)},${f1(-k * 1.8)} M${f1(p[0])},${f1(p[1])} l0,${f1(-k * 2.4)} M${f1(p[0] + k)},${f1(p[1])} l${f1(k * 0.6)},${f1(-k * 1.8)}" stroke="#5f8f3e" stroke-width="${f1(Math.max(1.2, s * 0.05))}" stroke-linecap="round" fill="none"/>`; }
      if (t === 'r') g += I.block(x + 0.12, y + 0.12, th, 0.76, 0.76, 0.75, TCOL.r);
      if (L && COST[t]) {
        if (L.closed[i] && i !== live) g += I.block(x + 0.21, y + 0.21, th, 0.58, 0.58, 0.07, PAPER);
        if (open.has(i)) g += I.tile(x + 0.1, y + 0.1, 0.8, 0.8, AMBER, { z: th + 0.005, op: 0.88, stroke: i === next ? 'var(--ink)' : '#ffffff', sw: i === next ? 2.5 : 1.5 });
        if (i === live) g += I.tile(x + 0.13, y + 0.13, 0.74, 0.74, 'var(--shade)', { z: th + 0.01, op: 0.7 }) + I.block(x + 0.13, y + 0.13, th + 0.3, 0.74, 0.74, 0.09, PAPER, { highlight: AMBER });
      }
      if (i === P.start) g += I.block(x + 0.27, y + 0.27, th, 0.46, 0.46, 0.34, TEAL, { label: s >= 22 ? 'S' : '' });
      if (i === P.goal) g += gem(I, x + 0.5, y + 0.5, th);
      if (L && I.s >= 25 && L.g[i] > 0 && i !== P.goal && (L.closed[i] || open.has(i))) { const p = I.P(x + 0.5, y + 0.5, th + (i === live ? 0.39 : 0.07)); g += NX.label(p[0], p[1] + 5, String(L.g[i]), { size: 13, weight: 800 }); }
    });
    if (L && L.found) {
      const pts = L.path.map((i) => { const [x, y] = xy(i); const p = I.P(x + 0.5, y + 0.5, TH[P.tiles[i]] + 0.09); return f1(p[0]) + ',' + f1(p[1]); }).join(' ');
      g += `<polyline points="${pts}" fill="none" stroke="#ffffff" stroke-width="${f1(Math.max(5, I.s * 0.2))}" stroke-linecap="round" stroke-linejoin="round" opacity=".8"/><polyline points="${pts}" fill="none" stroke="${RIBBON}" stroke-width="${f1(Math.max(3, I.s * 0.12))}" stroke-linecap="round" stroke-linejoin="round"/>`;
    }
    return g;
  }
  function pathRows(L, tag, P, budget) {
    const A = L.algo ? ALGO[L.algo] : null;
    const title = !A ? 'Choose an algorithm' : A.name + (L.algo === 'astar' ? (L.heur ? `, h = ${HEUR[L.heur]}` : ': choose a heuristic') : '');
    const res = L.found ? `Path cost ${L.cost} in ${L.path.length - 1} steps${L.cost === P.best ? ': the cheapest.' : `; cheapest is ${P.best}.`}` : 'Frontier empty: no path to the crystal.';
    return [
      { head: tag, title, color: tag === 'A' ? AMBER : BLUE },
      { text: A ? `Frontier: ${A.ds}.` : 'Each one keeps its frontier in a different structure.' },
      { text: A ? `Time: ${A.big}.` : 'Time: depends on the structure.' },
      { text: `expanded ${L.exp}${budget ? ' / ' + budget : ''} · frontier ${L.open.length} · peak ${L.peak}`, fill: 'var(--ink)', weight: 800 },
      L.done ? { text: res, fill: L.found && L.cost === P.best ? 'var(--good)' : 'var(--red)', weight: 800 } : { tokens: order(L).map((o, k) => ({ label: String(L.algo === 'astar' ? o.f : o.g), fill: k ? AMBER_L : AMBER })), lead: L.algo === 'astar' ? 'next out (g+h)' : 'next out (g)', empty: A ? 'empty' : 'waiting' },
    ];
  }
  function pathView(ctx, s) {
    const P = s.path, w = ctx.w, ch = ctx.mode === 'challenge', budget = ch ? LEVELS[s.level].budget : 0;
    const lanes = P.lanes.map((L, k) => (L ? { L, tag: 'AB'[k] } : null)).filter(Boolean), tool = ch ? null : ctx.ui.tool || null;
    let g = '', y = 14;
    const keys = [{ fill: TCOL.g, label: 'grass: cost 1' }, { fill: TCOL.m, label: 'mud: cost 3' }, { fill: TCOL.w, label: 'water: blocked' }, { fill: TCOL.r, label: 'wall: blocked' }, { fill: AMBER, label: 'frontier' }, { fill: PAPER, stroke: AMBER, label: 'expanding now' }, { fill: PAPER, label: 'expanded' }, { fill: RIBBON, label: 'path found', line: true }];
    if (lanes.length === 1 && w >= 900) {
      const cw = 300, c = card(16, y, cw, pathRows(lanes[0].L, 'A', P, budget)), I = fit(cw + 24, y + 26, w - cw - 24, GW, GD, 1.3, 8, 46), lg = legend(22, y + c.h + 18, cw - 12, keys);
      g += c.svg + lg.svg + pathBoard(I, P, lanes[0].L, tool);
      return { svg: g, h: y + Math.max(c.h + 18 + lg.h, I.h + 26) + 10 };
    } else if (lanes.length === 2 && w >= 900) {
      const pw = (w - 48) / 2, cs = cards(lanes.map((ln, k) => ({ x: 16 + k * (pw + 16), y, w: pw, rows: pathRows(ln.L, ln.tag, P, k ? 0 : budget), same: true })));
      let bh = 0;
      lanes.forEach((ln, k) => { const I = fit(16 + k * (pw + 16), y + cs[0].h + 4, pw, GW, GD, 1.3, 8, 40); g += cs[k].svg + pathBoard(I, P, ln.L, tool); bh = Math.max(bh, I.h); });
      y += cs[0].h + 4 + bh;
    } else {
      lanes.forEach((ln, k) => {
        const c = card(16, y, w - 32, pathRows(ln.L, ln.tag, P, k ? 0 : budget)), I = fit(16, y + c.h + 2, w - 32, GW, GD, 1.3, 6, lanes.length === 2 ? 32 : 44);
        g += c.svg + pathBoard(I, P, ln.L, tool); y += c.h + 2 + I.h + 6;
      });
    }
    const lg = legend(16, y + 4, w - 32, keys);
    return { svg: g + lg.svg, h: y + lg.h + 14 };
  }
  function pathControls(ctx, s) {
    const P = s.path, ch = ctx.mode === 'challenge', L = ch ? LEVELS[s.level] : null, A = P.lanes[0];
    if (ch && L.algos) return `<h4>Algorithm</h4>${L.algos.map((v) => btn('algo', { lane: 0, value: v }, ALGO[v].name, A.algo === v)).join('')}`;
    if (ch) return `<h4>Heuristic h for A*</h4>${Object.keys(HEUR).map((v) => btn('heur', { lane: 0, value: v }, HEUR[v], A.heur === v)).join('')}`;
    const lane = (k) => { const Ln = P.lanes[k], opts = (k ? [['off', 'off']] : []).concat(Object.keys(ALGO).map((v) => [v, ALGO[v].name])); return sel('algo', { lane: k }, opts, Ln ? Ln.algo : 'off', `Lane ${'AB'[k]} algorithm`) + (Ln && Ln.algo === 'astar' ? sel('heur', { lane: k }, Object.keys(HEUR).map((v) => [v, 'h = ' + HEUR[v]]), Ln.heur, `Lane ${'AB'[k]} heuristic`) : ''); };
    const tools = [['g', 'Grass'], ['m', 'Mud'], ['w', 'Water'], ['r', 'Wall'], ['start', 'Move start'], ['goal', 'Move crystal']];
    return `<h4>Lane A</h4>${lane(0)}<h4>Lane B races on the same map</h4>${lane(1)}<h4>Paint the map, then click tiles</h4>${tools.map(([v, t]) => `<button type="button" data-ui='{"tool":"${v}"}' aria-pressed="${ctx.ui.tool === v}">${t}</button>`).join('')}${ctx.ui.tool ? `<button type="button" data-ui='{"tool":null}'>Stop painting</button>` : ''}`;
  }

  /* ---------- sorting race ---------- */
  function sortRows(L, k, S, ch, budget) {
    const M = L.algo ? SORTS[L.algo] : null;
    return [
      { head: 'AB'[k], title: M ? M.name + (ch && k ? ' (rival)' : '') : 'Choose your sort', color: k ? BLUE : AMBER },
      { text: M ? M.big : 'Bubble, insertion, merge or quicksort.' },
      { text: `${L.comps} comparisons · ${L.moves} ${M ? M.moves : 'moves'}`, fill: 'var(--ink)', weight: 800 },
      ch && !k ? { bar: L.comps / budget, color: L.comps > budget ? RIBBON : AMBER } : null,
      ch && !k ? { text: `budget ${budget} comparisons · you predict: ${S.pred ? CLASS[S.pred] : 'not yet'}` } : null,
      { text: L.done ? `Sorted after ${L.comps} comparisons.` : L.pos ? (L.mv.length ? 'Lifted pair compared, coral values moved.' : 'Lifted pair compared, nothing moved.') : 'Waiting at the start line.', fill: L.done ? 'var(--good)' : 'var(--mute)' },
    ];
  }
  const SB = 0.46;
  function sortBoard(I, L, n) {
    let g = I.plank('#c9a46c'), nums = '';
    for (let i = 0; i < n; i++) {
      const [x, y] = I.at(i), v = L.arr[i], h = 0.3 + (3.6 * v) / n, up = L.hi.includes(i), mv = L.mv.includes(i), z = up ? 0.32 : 0;
      const fill = L.done ? TEAL : mv ? CORAL : up ? AMBER : BLUE;
      if (up) g += I.tile(x, y, SB, SB, 'var(--shade)', { op: 0.5 });
      g += I.block(x, y, z, SB, SB, h, fill);
      if (I.s >= 28) { const p = I.P(x + SB / 2, y + SB / 2, z + h); nums += NX.label(p[0], p[1] + 5, String(v), { size: 13, weight: 800, fill: NX.onCol(NX.shade(fill, 0.12)), halo: false }); }
    }
    return g + nums;
  }
  function sortView(ctx, s) {
    const S = s.sort, w = ctx.w, ch = ctx.mode === 'challenge', budget = ch ? LEVELS[s.level].budget : 0, two = w >= 900, pw = two ? (w - 48) / 2 : w - 32;
    let g = '', y = 14;
    if (two) {
      const cs = cards(S.lanes.map((L, k) => ({ x: 16 + k * (pw + 16), y, w: pw, rows: sortRows(L, k, S, ch, budget), same: true })));
      let bh = 0;
      S.lanes.forEach((L, k) => { const I = rowFit(16 + k * (pw + 16), y + cs[0].h, pw, S.n, SB, 0.5, 4.3, 12, 40); g += cs[k].svg + sortBoard(I, L, S.n); bh = Math.max(bh, I.h); });
      y += cs[0].h + bh;
    } else {
      S.lanes.forEach((L, k) => { const c = card(16, y, pw, sortRows(L, k, S, ch, budget)), I = rowFit(16, y + c.h, pw, S.n, SB, 0.5, 4.3, 12, 40); g += c.svg + sortBoard(I, L, S.n); y += c.h + I.h + 6; });
    }
    const lg = legend(16, y + 4, w - 32, [{ fill: BLUE, label: 'waiting' }, { fill: AMBER, label: 'being compared (lifted)' }, { fill: CORAL, label: 'just moved' }, { fill: TEAL, label: 'sorted' }]);
    return { svg: g + lg.svg, h: y + lg.h + 16 };
  }
  function sortControls(ctx, s) {
    const S = s.sort, ch = ctx.mode === 'challenge', fresh = S.lanes.every((L) => L.pos === 0), opts = Object.keys(SORTS).map((v) => [v, SORTS[v].name]);
    if (ch) {
      const n = S.n, lab = { n: `linear: under ${2 * n}`, nlogn: `n log n: ${2 * n} to ${(n * n) / 4}`, n2: `quadratic: over ${(n * n) / 4}` };
      return `<h4>Your sort</h4>${Object.keys(SORTS).map((v) => btn('sort', { lane: 0, value: v }, SORTS[v].name, S.lanes[0].algo === v)).join('')}<h4>Predict its comparisons for n = ${n}</h4>${Object.keys(CLASS).map((v) => btn('pred', { value: v }, lab[v], S.pred === v, !fresh)).join('')}`;
    }
    return `<h4>Lane A and lane B</h4>${sel('sort', { lane: 0 }, opts, S.lanes[0].algo, 'Lane A sort')}${sel('sort', { lane: 1 }, opts, S.lanes[1].algo, 'Lane B sort')}<h4>Input</h4>${Object.keys(KINDS).map((v) => btn('input', { value: v }, KINDS[v], S.input === v)).join('')}${sel('size', {}, SIZES.map((v) => [v, `n = ${v}`]), S.n, 'Row size')}<button type="button" data-a="shuffle">New row</button>`;
  }

  /* ---------- growth ---------- */
  const GB = 0.8, GS = 1.3;
  function ladder(I, G, j, done) {
    const c = G.counts[j], guess = G.mystery && j === G.target && G.guess != null ? G.guess : 0, max = Math.max(1, ...c, guess), H = (v) => 0.15 + (2.6 * v) / max;
    let g = I.plank('#c9a46c'), lab = '';
    const pts = (arr) => arr.map((p) => f1(p[0]) + ',' + f1(p[1])).join(' '), chipY = I.base + (GB + 0.32) * I.s + 13, nY = chipY + 28;
    NS.forEach((n, k) => {
      const [x, y] = I.at(k), ctr = I.cx(k);
      if (k < c.length) {
        const h = H(c[k]), top = I.P(x + GB / 2, y + GB / 2, h);
        g += I.block(x, y, 0, GB, GB, h, FCOL[j % 3]);
        lab += NX.label(top[0], top[1] - (GB * I.s) / 2 - 8, fmt(c[k]), { size: 13, weight: 800 });
      } else {
        g += I.tile(x, y, GB, GB, 'none', { stroke: 'var(--mute)', sw: 2, dash: '5 4' });
        lab += NX.label(ctr[0], ctr[1] + 5, '?', { size: 15, weight: 800, fill: 'var(--mute)' });
      }
      if (k === 3 && guess) { const h = H(guess), q = (a, b, z) => I.P(a, b, z); g += `<polygon points="${pts([q(x, y + GB, 0), q(x + GB, y + GB, 0), q(x + GB, y, 0), q(x + GB, y, h), q(x, y, h), q(x, y + GB, h)])}" fill="${AMBER}" fill-opacity="${done ? 0.12 : 0.3}" stroke="${AMBER}" stroke-width="2.5" stroke-dasharray="6 4"/>`; }
      lab += NX.label(ctr[0], nY, `n=${n}`, { size: 13, fill: 'var(--mute)', halo: false });
      if (k && k < c.length) { const m = (I.cx(k - 1)[0] + ctr[0]) / 2, t = '×' + (c[k] / c[k - 1]).toFixed(1); g += `<rect x="${f1(m - 23)}" y="${f1(chipY - 15)}" width="46" height="22" rx="11" fill="var(--sheet)" stroke="var(--line)" stroke-width="1.5"/>`; lab += NX.label(m, chipY, t, { size: 13, weight: 800, halo: false }); }
    });
    return g + lab;
  }
  function forgeRows(G, j, done) {
    const f = G.forges[j], c = G.counts[j], lk = looks(c);
    if (!G.mystery) return [{ head: '1', title: `${SORTS[f.algo].name}, ${KINDS[f.input]} input`, color: FCOL[0] }, { text: c.length > 1 ? `Last doubling: ×${(c[c.length - 1] / c[c.length - 2]).toFixed(2)}, which looks ${CLASS[lk]}.` : 'Press Step to double n and count again.', fill: 'var(--ink)' }];
    return [
      { head: 'ABC'[j], title: `Forge ${'ABC'[j]}${done ? `: ${SORTS[f.algo].name}, ${KINDS[f.input]}` : ''}`, color: FCOL[j] },
      { text: G.tags[j] ? `You say: ${CLASS[G.tags[j]]}${done ? (G.tags[j] === f.cls ? ' (right)' : ` (it is ${CLASS[f.cls]})`) : ''}` : 'Not named yet.', fill: done ? (G.tags[j] === f.cls ? 'var(--good)' : 'var(--red)') : 'var(--ink)', weight: 800 },
      j === G.target ? { text: `Predict this one at n = 64: ${G.guess != null ? fmt(G.guess) : 'no guess yet'}`, fill: 'var(--mute)' } : null,
    ];
  }
  function growthView(ctx, s) {
    const G = s.growth, w = ctx.w, done = G.mystery && G.k === NS.length;
    let g = '', y = 14;
    const rule = card(16, y, w - 32, [{ text: 'Double n and count the work again. Linear work about doubles (×2). n log n grows about ×2.5: double, plus a little because log n also grows. Quadratic work about quadruples (×4).', fill: 'var(--ink)', size: 14 }]);
    g += rule.svg; y += rule.h + 12;
    const m = G.forges.length, cols = m === 3 && w >= 740 ? 3 : 1, pw = m === 1 ? Math.min(w - 32, 600) : cols === 3 ? (w - 56) / 3 : w - 32;
    const maxS = m === 1 ? 54 : ctx.narrow ? 30 : 40, px = (j) => (m === 1 ? (w - pw) / 2 : cols === 3 ? 16 + j * (pw + 12) : 16);
    if (cols === 3) {
      const cs = cards(G.forges.map((_, j) => ({ x: px(j), y, w: pw, rows: forgeRows(G, j, done), same: true })));
      let bh = 0;
      G.forges.forEach((_, j) => { const I = rowFit(px(j), y + cs[j].h + 6, pw, 4, GB, GS, 3.2, 10, maxS); g += cs[j].svg + ladder(I, G, j, done); bh = Math.max(bh, I.h + 66); });
      y += cs[0].h + 6 + bh;
    } else {
      G.forges.forEach((_, j) => { const c = card(px(j), y, pw, forgeRows(G, j, done)), I = rowFit(px(j), y + c.h + 6, pw, 4, GB, GS, 3.2, 10, maxS); g += c.svg + ladder(I, G, j, done); y += c.h + I.h + 72; });
    }
    return { svg: g, h: y + 12 };
  }
  function growthControls(ctx, s) {
    const G = s.growth;
    if (!G.mystery) return `<h4>Forge</h4>${sel('galgo', {}, Object.keys(SORTS).map((v) => [v, SORTS[v].name]), G.forges[0].algo, 'Algorithm')}${Object.keys(KINDS).map((v) => btn('ginput', { value: v }, KINDS[v], G.forges[0].input === v)).join('')}`;
    const ready = G.tags.every(Boolean) && G.guess != null && G.k === NS.length - 1;
    return `<h4>Name each growth curve</h4>${G.forges.map((_, j) => sel('tag', { f: j }, Object.keys(CLASS).map((v) => [v, `Forge ${'ABC'[j]}: ${CLASS[v]}`]), G.tags[j], `Forge ${'ABC'[j]} growth`, `Forge ${'ABC'[j]}: choose…`)).join('')}<h4>Guess forge ${'ABC'[G.target]} at n = 64</h4><input type="range" min="0" max="4000" step="8" value="${G.guess ?? 0}" data-a="guess" aria-label="Guess for n = 64"><input type="number" min="0" max="4000" value="${G.guess ?? ''}" data-a="guess" aria-label="Guess as a number" style="width:7em;min-height:40px;border-radius:8px;border:2px solid var(--ink);background:var(--sheet);color:var(--ink);font:800 14px var(--ft);padding:0 8px"><button type="button" data-a="tick"${ready ? '' : ' disabled'}>Measure n = 64</button>`;
  }

  /* ---------- frame ---------- */
  function say(ctx, s) {
    const st = engine.status(s);
    if (st.phase === 'won') {
      if (s.scene === 'path') { const A = s.path.lanes[0], B = s.path.lanes[1]; return A.algo === 'astar' ? `Cleared: Manhattan distance never overestimates, so A* reached the crystal at cost ${A.cost} after ${A.exp} expansions, while Dijkstra had settled ${B.exp} tiles and was still spreading in every direction.` : `Cleared: Dijkstra settles tiles in order of cost so far, so when the crystal left the frontier its cost (${A.cost}) was final.`; }
      if (s.scene === 'sort') return `Cleared: insertion sort did ${s.sort.lanes[0].comps} comparisons against merge sort's ${s.sort.lanes[1].comps}. On nearly sorted input each item moves only a step or two, so the "slow" O(n²) sort wins.`;
      return 'Cleared: you read the growth from the doubling ratio alone, and a ×4 ratio let you predict the next count before measuring it.';
    }
    if (st.phase === 'lost') {
      const hint = s.scene === 'path' ? (s.path.lanes[0].algo === 'astar' ? 'An admissible heuristic never overestimates the cost left; Manhattan distance is admissible here because every tile costs at least 1.' : 'Mud makes a short path expensive. Try the algorithm whose frontier is ordered by cost so far.') : s.scene === 'sort' ? 'Insertion sort only pays for items that are out of place, so on nearly sorted input it runs in about n comparisons.' : 'Read the ratio between neighbouring columns: ×2 is linear, about ×2.5 is n log n, ×4 is quadratic.';
      return `${st.reason.charAt(0).toUpperCase() + st.reason.slice(1)} ${hint}`;
    }
    return s.note;
  }
  function stats(ctx, s) {
    const ch = ctx.mode === 'challenge', Ldef = ch ? LEVELS[s.level] : null;
    if (s.scene === 'path') {
      const P = s.path, [A, B] = P.lanes, cost = (L) => (L && L.found ? L.cost : '–');
      if (B) return [{ label: 'lane A expanded', value: A.exp + (Ldef ? ` / ${Ldef.budget}` : '') }, { label: 'lane B expanded', value: B.exp }, { label: 'lane A path cost', value: cost(A) }, { label: 'cheapest', value: P.best < 0 ? 'none' : P.best }];
      return [{ label: 'tiles expanded', value: A.exp + (Ldef ? ` / ${Ldef.budget}` : '') }, { label: 'frontier now (peak)', value: `${A.open.length} (${A.peak})` }, { label: 'path cost', value: cost(A) }, { label: 'cheapest', value: P.best < 0 ? 'none' : P.best }];
    }
    if (s.scene === 'sort') { const [A, B] = s.sort.lanes; return [{ label: 'lane A comparisons', value: A.comps + (Ldef ? ` / ${Ldef.budget}` : '') }, { label: `lane A ${A.algo ? SORTS[A.algo].moves : 'moves'}`, value: A.moves }, { label: 'lane B comparisons', value: B.comps }, { label: `lane B ${SORTS[B.algo].moves}`, value: B.moves }]; }
    const G = s.growth, c = G.counts[0];
    if (!G.mystery) return [{ label: 'n now', value: NS[G.k - 1] }, { label: 'comparisons', value: fmt(c[c.length - 1]) }, { label: 'last ratio', value: c.length > 1 ? '×' + (c[c.length - 1] / c[c.length - 2]).toFixed(2) : '–' }];
    return [{ label: 'largest n measured', value: NS[G.k - 1] }, { label: 'curves named', value: `${G.tags.filter(Boolean).length} / 3` }, { label: `guess for forge ${'ABC'[G.target]}`, value: G.guess != null ? fmt(G.guess) : '–' }];
  }
  NX.registerSim({
    id: ID, title: 'Algorithm Forge', engine,
    howto: {
      tap: 'Pick the algorithm in the panel, then press Step for one unit of work or Run to watch it go. The counters under the scene count the work.',
      win: 'Meet the numbers in the goal: the counter must stay within the limit when the algorithm finishes.',
      levels: [
        { tap: 'Pick an algorithm (BFS, DFS or Dijkstra), then press Run or Step. Mud tiles cost 3 to cross; grass costs 1.', win: 'Reach the crystal by the cheapest path within 70 expansions.' },
        { tap: "Pick A*'s heuristic h, then press Run: lane B runs Dijkstra beside it for comparison.", win: 'A* must find the cheapest path in at most 40 expansions.' },
        { tap: 'Pick your sort, predict how its comparison count grows, then press Run.', win: 'Finish the nearly sorted row in at most 24 comparisons and predict the growth right.' },
        { tap: 'Run each mystery forge as n doubles, name each growth curve in the selects, then type your guess for the marked forge at n = 64.', win: 'Name every curve right and land within 10% at n = 64.' },
      ],
      terms: [['expansion', 'taking one tile off the frontier and looking at its neighbours'], ['heuristic', "A*'s guess of the cost still to go; admissible means it never guesses too high"], ['comparison', 'one check of two items in a sort']],
    },
    sandbox: 'Race search algorithms across weighted terrain, race sorts on the same row, and watch work grow as n doubles. Each Step is one unit of work.',
    view: {
      tickMs: 380,
      render(ctx, s) {
        const ch = ctx.mode === 'challenge';
        const scene = s.scene === 'path' ? pathView(ctx, s) : s.scene === 'sort' ? sortView(ctx, s) : growthView(ctx, s);
        const tabs = ch ? '' : `<h4>Workshop</h4>${[['path', 'Pathfinding'], ['sort', 'Sorting race'], ['growth', 'Growth']].map(([v, t]) => btn('scene', { value: v }, t, s.scene === v)).join('')}`;
        const controls = tabs + (s.scene === 'path' ? pathControls(ctx, s) : s.scene === 'sort' ? sortControls(ctx, s) : growthControls(ctx, s));
        return { svg: scene.svg, h: scene.h, controls, say: say(ctx, s), stats: stats(ctx, s) };
      },
    },
  });
})(typeof window !== 'undefined' ? window : globalThis);

/* Algorithm Lab, group "os-sync-disk": deadlock, synchronisation, disk scheduling,
   file-system block lookup and process creation. Every run is pure and deterministic.
   Conventions a second implementer needs are written in docs/algo_specs/os-sync-disk.md. */
(function () {
  'use strict';
  const A = (typeof window !== 'undefined' ? window : globalThis).NXALGO;
  const { H } = A;

  const RES = 'ABCD';
  const pname = (i) => 'P' + i;
  const vec = (v) => '[' + v.join(', ') + ']';
  const rowsOf = (flat, w) => {
    const out = [];
    for (let i = 0; i < flat.length; i += w) out.push(flat.slice(i, i + w));
    return out;
  };
  const badTable = (note) => ({ line: -1, note, cols: ['Problem'], rows: [[note]] });
  const badGraph = (note) => ({ line: -1, note, nodes: [], edges: [] });
  const badTree = (note) => ({ line: -1, note, root: null, nodes: [] });
  const badGantt = (note) => ({ line: -1, note, segments: [], end: 1 });

  // Shape check for the banker's problems: R resources (from Available), P processes.
  function shapeOf(avail, alloc, other) {
    const R = avail.length;
    if (R < 1) return { err: 'Available needs at least one resource.' };
    if (alloc.length % R !== 0 || other.length !== alloc.length) {
      return { err: 'The two matrices must have the same size: one row per process, one column per resource.' };
    }
    return { P: alloc.length / R, R };
  }

  // One table frame for the banker's problems: one row per process.
  function procFrame(o) {
    const cols = [];
    for (let j = 0; j < o.R; j++) cols.push(o.t1 + ' ' + RES[j]);
    for (let j = 0; j < o.R; j++) cols.push(o.t2 + ' ' + RES[j]);
    cols.push('Finished');
    const rows = [];
    const hl = Object.assign({}, o.hl || {});
    for (let i = 0; i < o.P; i++) {
      rows.push([...o.m1[i], ...o.m2[i], o.fin[i] ? 'yes' : 'no']);
      if (o.fin[i]) hl[i + ',' + (2 * o.R)] = 'done';
    }
    return {
      line: o.line, note: o.note, cols, rows,
      rowLabels: rows.map((_, i) => pname(i)), corner: 'Process',
      hl, vars: o.vars || {},
    };
  }

  /* ---------- 1. Banker's: safety check ---------- */
  const LN_SAFE = { init: 0, pick: 2, none: 3, take: 4, done: 5 };
  const LN_REQ = { init: 3, pick: 3, none: 3, take: 3, done: 3 };

  // Safety algorithm on (avail, alloc, need). Calls frame(line, note, work, fin, hl).
  function safetyRun(P, R, avail, alloc, need, ln, frame) {
    const work = avail.slice();
    const fin = Array(P).fill(false);
    const seq = [];
    frame(ln.init, `Work = Available = ${vec(work)}. No process has finished yet.`, work, fin, {});
    for (;;) {
      if (fin.every(Boolean)) {
        frame(ln.done, `Every process can finish, in the order ${seq.join(', ')}. The state is safe.`, work, fin, {});
        break;
      }
      let pick = -1;
      for (let i = 0; i < P; i++) {
        if (fin[i]) continue;
        const ok = need[i].every((v, j) => v <= work[j]);
        const hl = {};
        for (let j = 0; j < R; j++) hl[i + ',' + (R + j)] = ok ? 'compare' : 'miss';
        frame(ln.pick, ok
          ? `P${i} needs ${vec(need[i])}, which fits in Work ${vec(work)}. P${i} is the lowest-numbered process that can finish now.`
          : `P${i} needs ${vec(need[i])}, more than Work ${vec(work)}. Not yet, so try the next process.`, work, fin, hl);
        if (ok) { pick = i; break; }
      }
      if (pick < 0) {
        frame(ln.none, `No unfinished process fits in Work ${vec(work)}. Nothing else can finish, so the state is unsafe.`, work, fin, {});
        break;
      }
      for (let j = 0; j < R; j++) work[j] += alloc[pick][j];
      fin[pick] = true;
      seq.push(pname(pick));
      frame(ln.take, `P${pick} finishes and gives back its allocation. Work is now ${vec(work)}.`, work, fin, {});
    }
    return { safe: fin.every(Boolean), seq, fin };
  }

  /* ---------- 2. Banker's: resource request ---------- */
  A.add({
    id: 'bankers-safety', name: "Banker's algorithm: safety check", domain: 'os', skill: 'os.deadlock', view: 'table', family: 'Deadlock',
    summary: 'Before a system hands out resources, ask whether it can still finish every process in some order. Start with the free resources as Work. Repeatedly pick an unfinished process whose remaining Need fits inside Work (always the lowest-numbered one that fits), let it finish, and add its Allocation back to Work. If every process can finish, the state is safe and the order you found is a safe sequence. If you get stuck with unfinished processes, the state is unsafe.',
    complexity: [['Time', 'O(R × P²) for P processes and R resource types (the textbook O(m·n²), with m resources and n processes)'], ['Extra space', 'O(P × R)'], ['Rule', 'lowest-numbered process first at each step']],
    code: [
      'Work = Available; Finish[i] = false for every process',
      'while some process is unfinished:',
      '  pick the lowest-numbered i with Finish[i] false and Need[i] <= Work',
      '  if there is none: stop (unsafe)',
      '  Work = Work + Allocation[i]; Finish[i] = true; add P_i to the sequence',
      'done: safe if every Finish[i] is true; the sequence is a safe order',
    ],
    inputs: [
      { key: 'avail', label: 'Available (one number per resource)', type: 'numbers', default: '3 3 2', min: 1, max: 4, int: true, lo: 0, hi: 20 },
      { key: 'alloc', label: 'Allocation, row by row (one row per process)', type: 'numbers', default: '0 1 0 2 0 0 3 0 2 2 1 1 0 0 2', max: 20, int: true, lo: 0, hi: 20 },
      { key: 'max', label: 'Max, row by row (same shape as Allocation)', type: 'numbers', default: '7 5 3 3 2 2 9 0 2 2 2 2 4 3 3', max: 20, int: true, lo: 0, hi: 20 },
    ],
    presets: [
      { label: 'Textbook state (safe)', values: {} },
      { label: 'Unsafe state', values: { avail: '0', alloc: '1 1', max: '2 2' } },
      { label: 'No processes', values: { avail: '3', alloc: '', max: '' } },
    ],
    run({ avail, alloc, max }) {
      const s = shapeOf(avail, alloc, max);
      if (s.err) return { frames: [badTable(s.err)], result: null };
      const { P, R } = s;
      const over = alloc.findIndex((v, k) => v > max[k]);
      if (over >= 0) return { frames: [badTable(`P${Math.floor(over / R)} holds more than its Max. A process can never hold more than it may ask for.`)], result: null };
      const al = rowsOf(alloc, R);
      const need = rowsOf(max, R).map((row, i) => row.map((v, j) => v - al[i][j]));
      const frames = [];
      const out = safetyRun(P, R, avail, al, need, LN_SAFE, (line, note, work, fin, hl) =>
        frames.push(procFrame({ P, R, t1: 'Alloc', t2: 'Need', m1: al, m2: need, fin, hl, line, note, vars: { Work: work.slice() } })));
      return { frames, result: { safe: out.safe, sequence: out.safe ? out.seq : null } };
    },
    gen(r) {
      const R = 1 + Math.floor(r() * 3), P = Math.floor(r() * 5);
      const alloc = H.ints(r, P * R, 0, 3);
      const max = alloc.map((v) => v + Math.floor(r() * 3));
      return { avail: H.ints(r, R, 0, 4), alloc, max };
    },
    tests: [
      { input: { avail: [3, 3, 2], alloc: [0, 1, 0, 2, 0, 0, 3, 0, 2, 2, 1, 1, 0, 0, 2], max: [7, 5, 3, 3, 2, 2, 9, 0, 2, 2, 2, 2, 4, 3, 3] }, expect: { safe: true, sequence: ['P1', 'P3', 'P0', 'P2', 'P4'] } },
      { input: { avail: [0], alloc: [1, 1], max: [2, 2] }, expect: { safe: false, sequence: null } },
      { input: { avail: [3], alloc: [], max: [] }, expect: { safe: true, sequence: [] } },
    ],
  });

  A.add({
    id: 'bankers-request', name: "Banker's algorithm: resource request", domain: 'os', skill: 'os.deadlock', view: 'table', family: 'Deadlock',
    summary: 'A process asks for some resources. First check the request against its declared Need: asking for more than that is an error. Then check it against Available: if the resources are not free, the process waits. Otherwise pretend to grant it, and run the safety check on the pretend state. Grant only if the state stays safe; if it is unsafe, roll the pretend change back and make the process wait. This keeps the system in safe states, and a safe state cannot deadlock.',
    complexity: [['Time', 'O(P² × R) for the safety check'], ['Extra space', 'O(P × R) for the pretend copy'], ['Guarantee', 'never grants a request that leads to an unsafe state']],
    code: [
      'if Request[i] > Need[i]: error (asked for more than declared)',
      'if Request[i] > Available: P_i waits (resources not free)',
      'pretend: Available -= Request[i]; Allocation[i] += Request[i]; Need[i] -= Request[i]',
      'run the safety check on the pretend state (lowest-numbered first)',
      'if safe: grant the request and keep the new state',
      'if unsafe: roll the pretend state back; P_i waits',
    ],
    inputs: [
      { key: 'avail', label: 'Available (one number per resource)', type: 'numbers', default: '3 3 2', min: 1, max: 4, int: true, lo: 0, hi: 20 },
      { key: 'alloc', label: 'Allocation, row by row', type: 'numbers', default: '0 1 0 2 0 0 3 0 2 2 1 1 0 0 2', max: 20, int: true, lo: 0, hi: 20 },
      { key: 'max', label: 'Max, row by row', type: 'numbers', default: '7 5 3 3 2 2 9 0 2 2 2 2 4 3 3', max: 20, int: true, lo: 0, hi: 20 },
      { key: 'who', label: 'Requesting process number (0 = P0)', type: 'int', default: '1', lo: 0, hi: 9 },
      { key: 'req', label: 'Request (one number per resource)', type: 'numbers', default: '1 0 2', min: 1, max: 4, int: true, lo: 0, hi: 20 },
    ],
    presets: [
      { label: 'Granted: P1 asks 1 0 2', values: {} },
      { label: 'Unsafe: P4 asks 3 3 0', values: { who: '4', req: '3 3 0' } },
      { label: 'Must wait: P2 asks 4 0 0', values: { who: '2', req: '4 0 0' } },
      { label: 'Error: P0 asks 0 0 4', values: { who: '0', req: '0 0 4' } },
    ],
    run({ avail, alloc, max, who, req }) {
      const s = shapeOf(avail, alloc, max);
      if (s.err) return { frames: [badTable(s.err)], result: null };
      const { P, R } = s;
      if (req.length !== R) return { frames: [badTable('The request needs one number per resource.')], result: null };
      if (who >= P) return { frames: [badTable(`There is no P${who}: there are ${P} processes.`)], result: null };
      const over = alloc.findIndex((v, k) => v > max[k]);
      if (over >= 0) return { frames: [badTable(`P${Math.floor(over / R)} holds more than its Max.`)], result: null };
      const al = rowsOf(alloc, R);
      const need = rowsOf(max, R).map((row, i) => row.map((v, j) => v - al[i][j]));
      const fin0 = Array(P).fill(false);
      const frames = [];
      const mk = (line, note, work, fin, hl, a2, n2) => procFrame({ P, R, t1: 'Alloc', t2: 'Need', m1: a2, m2: n2, fin, hl, line, note, vars: { Work: work.slice() } });
      const hlReq = {};
      for (let j = 0; j < R; j++) hlReq[who + ',' + (R + j)] = 'compare';
      if (req.some((v, j) => v > need[who][j])) {
        frames.push(mk(0, `P${who} asks for ${vec(req)}, more than its Need ${vec(need[who])}. That is an error: the process asked for more than its declared Max.`, avail, fin0, hlReq, al, need));
        frames.push(mk(0, `Outcome: error. The request is refused and nothing changes.`, avail, fin0, hlReq, al, need));
        return { frames, result: { outcome: 'error', sequence: null } };
      }
      if (req.some((v, j) => v > avail[j])) {
        frames.push(mk(1, `${vec(req)} is more than Available ${vec(avail)}. The resources are not free, so P${who} must wait. Nothing changes.`, avail, fin0, hlReq, al, need));
        frames.push(mk(1, `Outcome: wait. P${who} stays blocked until enough resources are freed.`, avail, fin0, hlReq, al, need));
        return { frames, result: { outcome: 'wait', sequence: null } };
      }
      const av2 = avail.map((v, j) => v - req[j]);
      const al2 = al.map((row, i) => (i === who ? row.map((v, j) => v + req[j]) : row.slice()));
      const nd2 = need.map((row, i) => (i === who ? row.map((v, j) => v - req[j]) : row.slice()));
      frames.push(mk(2, `Pretend to grant it: Available drops to ${vec(av2)}. P${who} now holds ${vec(al2[who])} and needs ${vec(nd2[who])}. Test whether this state is safe.`, av2, fin0, hlReq, al2, nd2));
      const out = safetyRun(P, R, av2, al2, nd2, LN_REQ, (line, note, work, fin, hl) => frames.push(mk(line, note, work, fin, hl, al2, nd2)));
      if (out.safe) {
        frames.push(mk(4, `The pretend state is safe (order ${out.seq.join(', ')}). Grant the request for real.`, av2, fin0, {}, al2, nd2));
        return { frames, result: { outcome: 'grant', sequence: out.seq } };
      }
      frames.push(mk(5, `The pretend state is unsafe. Roll back: Available returns to ${vec(avail)} and P${who} waits.`, avail, fin0, hlReq, al, need));
      return { frames, result: { outcome: 'unsafe', sequence: null } };
    },
    gen(r) {
      const R = 1 + Math.floor(r() * 3), P = 1 + Math.floor(r() * 4);
      const alloc = H.ints(r, P * R, 0, 2);
      const max = alloc.map((v) => v + Math.floor(r() * 3));
      return { avail: H.ints(r, R, 0, 3), alloc, max, who: Math.floor(r() * P), req: H.ints(r, R, 0, 2) };
    },
    tests: [
      { input: { avail: [3, 3, 2], alloc: [0, 1, 0, 2, 0, 0, 3, 0, 2, 2, 1, 1, 0, 0, 2], max: [7, 5, 3, 3, 2, 2, 9, 0, 2, 2, 2, 2, 4, 3, 3], who: 1, req: [1, 0, 2] }, expect: { outcome: 'grant', sequence: ['P1', 'P3', 'P0', 'P2', 'P4'] } },
      { input: { avail: [3, 3, 2], alloc: [0, 1, 0, 2, 0, 0, 3, 0, 2, 2, 1, 1, 0, 0, 2], max: [7, 5, 3, 3, 2, 2, 9, 0, 2, 2, 2, 2, 4, 3, 3], who: 4, req: [3, 3, 0] }, expect: { outcome: 'unsafe', sequence: null } },
      { input: { avail: [3, 3, 2], alloc: [0, 1, 0, 2, 0, 0, 3, 0, 2, 2, 1, 1, 0, 0, 2], max: [7, 5, 3, 3, 2, 2, 9, 0, 2, 2, 2, 2, 4, 3, 3], who: 2, req: [4, 0, 0] }, expect: { outcome: 'wait', sequence: null } },
      { input: { avail: [3, 3, 2], alloc: [0, 1, 0, 2, 0, 0, 3, 0, 2, 2, 1, 1, 0, 0, 2], max: [7, 5, 3, 3, 2, 2, 9, 0, 2, 2, 2, 2, 4, 3, 3], who: 0, req: [0, 0, 4] }, expect: { outcome: 'error', sequence: null } },
    ],
  });

  /* ---------- 3. Deadlock detection (several instances) ---------- */
  A.add({
    id: 'deadlock-detection', name: 'Deadlock detection (multiple instances)', domain: 'os', skill: 'os.deadlock', view: 'table', family: 'Deadlock',
    summary: 'Look at the system as it is now, not at future needs. Mark as finished every process that holds nothing, since it cannot be part of a deadlock. Then repeatedly find an unfinished process whose current Request fits in Work, let it finish, and give back what it holds. Any process still unfinished at the end is deadlocked. This is the detection side: it finds deadlock after it happens, and the banker\'s algorithm is the avoidance side.',
    complexity: [['Time', 'O(P² × R)'], ['Extra space', 'O(P × R)'], ['Output', 'the set of deadlocked processes']],
    code: [
      'Work = Available; Finish[i] = true if Allocation[i] is all zero, else false',
      'find the lowest unfinished i with Request[i] <= Work; if none, go to line 3',
      '  Work = Work + Allocation[i]; Finish[i] = true; repeat from line 1',
      'done: every process still unfinished is deadlocked',
    ],
    inputs: [
      { key: 'avail', label: 'Available (one number per resource)', type: 'numbers', default: '0 0 0', min: 1, max: 4, int: true, lo: 0, hi: 20 },
      { key: 'alloc', label: 'Allocation, row by row', type: 'numbers', default: '0 1 0 2 0 0 3 0 2 2 1 1 0 0 2', max: 20, int: true, lo: 0, hi: 20 },
      { key: 'req', label: 'Request, row by row', type: 'numbers', default: '0 0 0 2 0 2 0 0 0 1 0 0 0 0 2', max: 20, int: true, lo: 0, hi: 20 },
    ],
    presets: [
      { label: 'No deadlock (default)', values: {} },
      { label: 'P2 now asks 0 0 2: deadlock', values: { req: '0 0 0 2 0 2 0 0 2 1 0 0 0 0 2' } },
      { label: 'Zero-allocation process', values: { avail: '0', alloc: '0 1', req: '1 1' } },
    ],
    run({ avail, alloc, req }) {
      const s = shapeOf(avail, alloc, req);
      if (s.err) return { frames: [badTable(s.err)], result: null };
      const { P, R } = s;
      const al = rowsOf(alloc, R), rq = rowsOf(req, R);
      const work = avail.slice();
      const fin = al.map((row) => row.every((v) => v === 0));
      const frames = [];
      const mk = (line, note, hl) => frames.push(procFrame({ P, R, t1: 'Alloc', t2: 'Request', m1: al, m2: rq, fin, hl, line, note, vars: { Work: work.slice() } }));
      mk(0, `Work = Available ${vec(work)}. A process that holds nothing cannot be deadlocked, so it starts as finished.`, {});
      for (;;) {
        let pick = -1;
        for (let i = 0; i < P; i++) {
          if (fin[i]) continue;
          const ok = rq[i].every((v, j) => v <= work[j]);
          const hl = {};
          for (let j = 0; j < R; j++) hl[i + ',' + (R + j)] = ok ? 'compare' : 'miss';
          mk(1, ok
            ? `P${i} requests ${vec(rq[i])}, which fits in Work ${vec(work)}. P${i} can finish.`
            : `P${i} requests ${vec(rq[i])}, more than Work ${vec(work)}. Not yet.`, hl);
          if (ok) { pick = i; break; }
        }
        if (pick < 0) break;
        for (let j = 0; j < R; j++) work[j] += al[pick][j];
        fin[pick] = true;
        mk(2, `P${pick} finishes and gives back ${vec(al[pick])}. Work is now ${vec(work)}.`, {});
      }
      const dead = [];
      for (let i = 0; i < P; i++) if (!fin[i]) dead.push(pname(i));
      mk(3, dead.length ? `${dead.join(', ')} can never finish. They are deadlocked.` : 'Every process can finish, so there is no deadlock.', {});
      return { frames, result: { deadlocked: dead } };
    },
    gen(r) {
      const R = 1 + Math.floor(r() * 3), P = Math.floor(r() * 5);
      return { avail: H.ints(r, R, 0, 2), alloc: H.ints(r, P * R, 0, 2), req: H.ints(r, P * R, 0, 1) };
    },
    tests: [
      { input: { avail: [0, 0, 0], alloc: [0, 1, 0, 2, 0, 0, 3, 0, 2, 2, 1, 1, 0, 0, 2], req: [0, 0, 0, 2, 0, 2, 0, 0, 0, 1, 0, 0, 0, 0, 2] }, expect: { deadlocked: [] } },
      { input: { avail: [0, 0, 0], alloc: [0, 1, 0, 2, 0, 0, 3, 0, 2, 2, 1, 1, 0, 0, 2], req: [0, 0, 0, 2, 0, 2, 0, 0, 2, 1, 0, 0, 0, 0, 2] }, expect: { deadlocked: ['P1', 'P2', 'P3', 'P4'] } },
      { input: { avail: [0], alloc: [0, 1], req: [1, 1] }, expect: { deadlocked: ['P1'] } },
      { input: { avail: [1], alloc: [], req: [] }, expect: { deadlocked: [] } },
    ],
  });

  /* ---------- 4. Wait-for graph cycle detection ---------- */
  A.add({
    id: 'wait-for-graph', name: 'Wait-for graph cycle detection', domain: 'os', skill: 'os.deadlock', view: 'graph', family: 'Deadlock',
    summary: 'When every resource has one instance, draw a wait-for graph: an arrow from A to B means A is waiting for something B holds. A cycle in this graph is a deadlock, because each process on the loop waits for the next. The search walks the graph depth-first, colouring nodes grey while they are on the current path. Reaching a grey node means the path has looped back, so there is a cycle.',
    complexity: [['Time', 'O(V + E) for the search'], ['Extra space', 'O(V) for colours and the path'], ['Result', 'deadlock if and only if some node lies on a cycle']],
    code: [
      'colour every node white (not visited)',
      'for each node v in alphabetical order: if v is white, search from v',
      'search(u): colour u grey (on the current path)',
      '  for each node w that u waits for, in alphabetical order:',
      '    if w is grey: w is on the path, so there is a cycle; if w is white: search(w)',
      '  colour u black when all its waits are checked',
      'done: deadlock if a cycle exists; the members are the nodes that lie on a cycle',
    ],
    inputs: [
      { key: 'edges', label: 'Waits (A-B means A waits for B)', type: 'edges', default: 'T1-T2, T2-T3, T3-T1, T4-T2', max: 30 },
    ],
    presets: [
      { label: 'Cycle with a waiter (default)', values: {} },
      { label: 'Chain: no deadlock', values: { edges: 'T1-T2, T2-T3, T3-T4' } },
      { label: 'Two separate cycles', values: { edges: 'A-B, B-A, C-D, D-E, E-C' } },
    ],
    run({ edges }) {
      const nodes = H.nodesOf(edges);
      const g = H.adj(edges, true);
      const state = {};
      nodes.forEach((v) => { state[v] = 0; });
      const frames = [];
      const frame = (line, note, eh, extra) => {
        const nodeHl = {};
        nodes.forEach((v) => {
          if (state[v] === 1) nodeHl[v] = 'active';
          else if (state[v] === 2) nodeHl[v] = 'visited';
        });
        Object.assign(nodeHl, extra || {});
        frames.push({
          line, note, nodes: nodes.map((id) => ({ id })), edges: edges.map((e) => e.slice()),
          directed: true, weighted: false, nodeHl, edgeHl: Object.assign({}, eh || {}),
        });
      };
      frame(0, nodes.length ? 'Every process starts white (not visited).' : 'No waits at all, so there is nothing to check.', {});
      const path = [];
      let cycle = null;
      const dfs = (u) => {
        state[u] = 1;
        path.push(u);
        frame(2, `Search from ${u}: colour it grey, because it is on the current path.`, {});
        for (const [w] of (g[u] || [])) {
          const eh = {};
          eh[H.ek(u, w, true)] = 'compare';
          if (state[w] === 1) {
            cycle = path.slice(path.indexOf(w)).concat([w]);
            frame(4, `${u} waits for ${w}, which is grey (on the path ${path.join(' → ')}). That closes a loop: ${cycle.join(' → ')}. Deadlock.`, eh);
            return true;
          }
          if (state[w] === 0) {
            frame(4, `${u} waits for ${w}, which is white. Search ${w} next.`, eh);
            if (dfs(w)) return true;
          } else {
            frame(4, `${u} waits for ${w}, which is already black. Nothing new there.`, eh);
          }
        }
        state[u] = 2;
        path.pop();
        frame(5, `${u} has no more waits to check: colour it black (finished).`, {});
        return false;
      };
      for (const v of nodes) {
        if (state[v] !== 0) continue;
        frame(1, `Next white node: ${v}. Start a search from it.`, {});
        if (dfs(v)) break;
      }
      const reach = (s) => {
        const seen = new Set();
        const st = (g[s] || []).map((x) => x[0]);
        while (st.length) {
          const x = st.pop();
          if (x === s) return true;
          if (seen.has(x)) continue;
          seen.add(x);
          (g[x] || []).forEach(([y]) => st.push(y));
        }
        return false;
      };
      const members = nodes.filter(reach);
      const memHl = {};
      members.forEach((v) => { memHl[v] = 'miss'; });
      frame(6, members.length
        ? `Deadlock. The processes that lie on a cycle are ${members.join(', ')}.`
        : 'No cycle was found, so there is no deadlock.', {}, memHl);
      return { frames, result: { deadlock: members.length > 0, members } };
    },
    gen(r) {
      const n = 1 + Math.floor(r() * 5);
      const ids = [];
      for (let i = 1; i <= n; i++) ids.push('T' + i);
      const k = Math.floor(r() * 7), e = [];
      for (let i = 0; i < k; i++) e.push([ids[Math.floor(r() * n)], ids[Math.floor(r() * n)], 1]);
      return { edges: e };
    },
    tests: [
      { input: { edges: [['T1', 'T2', 1], ['T2', 'T3', 1], ['T3', 'T1', 1], ['T4', 'T2', 1]] }, expect: { deadlock: true, members: ['T1', 'T2', 'T3'] } },
      { input: { edges: [['T1', 'T2', 1], ['T2', 'T3', 1]] }, expect: { deadlock: false, members: [] } },
      { input: { edges: [['A', 'A', 1]] }, expect: { deadlock: true, members: ['A'] } },
      { input: { edges: [] }, expect: { deadlock: false, members: [] } },
    ],
  });

  /* ---------- 5. Peterson's algorithm (two threads) ---------- */
  A.add({
    id: 'peterson', name: "Peterson's algorithm (two threads)", domain: 'os', skill: 'os.sync', view: 'table', family: 'Synchronization',
    summary: 'Two threads share a critical section and must never be inside it together. Each thread raises its own flag to say it wants in, then sets the shared turn variable to the other thread, which politely lets the other go first. A thread enters only when the other thread does not want in or turn points to it. This run takes an explicit schedule: each number says which thread takes its next step, so the interleaving is fixed and repeatable. This is the correct algorithm, so the result shows violated = false for every schedule. The lesson is why the turn variable stops both threads from entering together.',
    complexity: [['Time per entry', 'O(1) steps when uncontended; a spinning thread keeps testing'], ['Space', 'two flags and one turn variable'], ['Guarantees', 'mutual exclusion and bounded waiting for two threads']],
    code: [
      'flag[i] = true   (I want to enter)',
      'turn = j         (you go first)',
      'while flag[j] and turn == j: spin (test again)',
      'critical section (only one thread may be here)',
      'flag[i] = false  (I am done; leave the section)',
      'done: report the entries and whether two threads were ever inside together',
    ],
    inputs: [
      { key: 'schedule', label: 'Schedule: thread number for each step (0 or 1)', type: 'numbers', default: '0 0 0 1 1 1 0 1 1 0 0 0', max: 40, int: true, lo: 0, hi: 1 },
    ],
    presets: [
      { label: 'Interleaved, with spinning (default)', values: {} },
      { label: 'Strict alternation', values: { schedule: '0 1 0 1 0 1 0 1 0 1 0 1' } },
      { label: 'Thread 1 runs alone', values: { schedule: '1 1 1 1 1' } },
    ],
    run({ schedule }) {
      const T = [{ flag: false, pc: 0, entries: 0, inCS: false }, { flag: false, pc: 0, entries: 0, inCS: false }];
      const WHERE = ['line 0: set flag', 'line 1: set turn', 'line 2: test', 'in critical section'];
      let turn = 0;
      const order = [];
      let violated = false;
      const frames = [];
      const build = (line, note, actor) => {
        const hl = {};
        if (actor != null) hl[actor + ',1'] = 'active';
        return {
          line, note, cols: ['flag', 'next step', 'entries'], rowLabels: ['T0', 'T1'], corner: 'Thread',
          rows: T.map((t) => [t.flag ? 'true' : 'false', WHERE[t.pc], t.entries]),
          hl, vars: { turn, 'inside CS': T.map((t, i) => (t.inCS ? 'T' + i : null)).filter((x) => x !== null) },
        };
      };
      frames.push(build(-1, 'Both threads start in the remainder section. turn = 0. Nobody has entered yet.', null));
      schedule.forEach((i) => {
        const j = 1 - i, me = T[i], other = T[j];
        let line, note;
        if (me.pc === 0) {
          me.flag = true; me.pc = 1; line = 0;
          note = `T${i} sets flag[${i}] = true: it wants in.`;
        } else if (me.pc === 1) {
          turn = j; me.pc = 2; line = 1;
          note = `T${i} sets turn = ${j}: if T${j} also wants in, T${j} goes first.`;
        } else if (me.pc === 2) {
          if (other.flag && turn === j) {
            line = 2;
            note = `T${i} tests: flag[${j}] is true and turn = ${j}, so T${i} must spin.`;
          } else {
            me.pc = 3; me.inCS = true; me.entries += 1; order.push(i); line = 3;
            note = `T${i} tests: flag[${j}] = ${other.flag}, turn = ${turn}, so T${i} enters the critical section.`;
          }
        } else {
          me.inCS = false; me.flag = false; me.pc = 0; line = 4;
          note = `T${i} leaves the critical section and sets flag[${i}] = false.`;
        }
        if (T[0].inCS && T[1].inCS) violated = true;
        frames.push(build(line, note, i));
      });
      frames.push(build(5, `The schedule has run out. Entries: T0 ${T[0].entries}, T1 ${T[1].entries}. Two threads inside together: ${violated ? 'yes' : 'never'}.`, null));
      return { frames, result: { entries: [T[0].entries, T[1].entries], order: order.slice(), violated } };
    },
    gen(r) {
      return { schedule: H.ints(r, Math.floor(r() * 16), 0, 1) };
    },
    tests: [
      { input: { schedule: [0, 0, 0, 1, 1, 1, 0, 1, 1, 0, 0, 0] }, expect: { entries: [2, 1], order: [0, 1, 0], violated: false } },
      { input: { schedule: [] }, expect: { entries: [0, 0], order: [], violated: false } },
      { input: { schedule: [0, 1, 0, 1, 0] }, expect: { entries: [1, 0], order: [0], violated: false } },
    ],
  });

  /* ---------- 6. Producer-consumer with semaphores ---------- */
  A.add({
    id: 'producer-consumer', name: 'Producer-consumer with semaphores', domain: 'os', skill: 'os.sync', view: 'array', family: 'Synchronization',
    summary: 'A producer adds items to a shared buffer and a consumer removes them. Two counting semaphores keep them in step: empty counts free slots and full counts filled slots. A producer must wait(empty) before it writes, and a consumer must wait(full) before it reads, so neither can run past the buffer. A mutex makes each buffer update happen one at a time. This run takes an explicit list of P (produce) and C (consume) steps, so the order is fixed. A real producer or consumer would wait until its step can proceed. Here a step that would block is counted and skipped, so the run can finish.',
    complexity: [['Time per step', 'O(1)'], ['Space', 'O(size) buffer plus three semaphores'], ['Guarantees', 'no overflow, no underflow, FIFO order']],
    code: [
      'empty = size; full = 0; mutex = 1; in = out = 0',
      'produce: wait(empty); wait(mutex)',
      '  buffer[in] = item; in = (in + 1) mod size',
      '  signal(mutex); signal(full)',
      'consume: wait(full); wait(mutex)',
      '  item = buffer[out]; out = (out + 1) mod size',
      '  signal(mutex); signal(empty)',
      'done: report the consumed items and what is still in the buffer',
    ],
    inputs: [
      { key: 'size', label: 'Buffer size (slots)', type: 'int', default: '3', lo: 1, hi: 6 },
      { key: 'ops', label: 'Steps: P (produce) or C (consume), in order', type: 'text', default: 'P P P P C P C C C', max: 60 },
    ],
    presets: [
      { label: 'Buffer fills, producer waits (default)', values: {} },
      { label: 'Consumer waits first', values: { size: '2', ops: 'C P C' } },
      { label: 'Two slots, producer ahead', values: { size: '2', ops: 'P P P C P C' } },
    ],
    run({ size, ops }) {
      const N = size;
      const tokens = String(ops).toUpperCase().split(/[\s,]+/).filter(Boolean);
      const buf = Array(N).fill(null);
      let inP = 0, outP = 0, count = 0, empty = N, full = 0, nextItem = 1, blocked = 0;
      const consumed = [];
      const frames = [];
      const mk = (line, note, hl) => ({
        line, note,
        rows: [{ label: 'buffer', cells: buf.slice(), hl: hl || {}, ptr: { in: inP, out: outP } }],
        vars: { empty, full, mutex: 1, items: count },
      });
      frames.push(mk(0, `A buffer of ${N} slots. empty = ${N}, full = 0, mutex = 1. in and out both point at slot 0.`, {}));
      tokens.forEach((tk) => {
        if (tk === 'P') {
          if (empty === 0) {
            blocked += 1;
            frames.push(mk(1, 'Produce: wait(empty) would block, because every slot is full. The producer waits and nothing changes.', {}));
            return;
          }
          empty -= 1;
          frames.push(mk(1, `Produce: wait(empty) takes one free slot (empty is now ${empty}). wait(mutex) gets the lock.`, {}));
          const item = nextItem; nextItem += 1;
          const at = inP;
          buf[at] = item; inP = (inP + 1) % N; full += 1; count += 1;
          frames.push(mk(2, `Write item ${item} into slot ${at}. in moves on to ${inP}.`, { [at]: 'write' }));
          frames.push(mk(3, `signal(mutex) releases the lock. signal(full) says a slot is filled (full is now ${full}).`, {}));
        } else if (tk === 'C') {
          if (full === 0) {
            blocked += 1;
            frames.push(mk(4, 'Consume: wait(full) would block, because the buffer is empty. The consumer waits and nothing changes.', {}));
            return;
          }
          full -= 1;
          frames.push(mk(4, `Consume: wait(full) takes one filled slot (full is now ${full}). wait(mutex) gets the lock.`, {}));
          const at = outP;
          const item = buf[at];
          buf[at] = null; outP = (outP + 1) % N; count -= 1; empty += 1; consumed.push(item);
          frames.push(mk(5, `Take item ${item} from slot ${at}. out moves on to ${outP}.`, { [at]: 'done' }));
          frames.push(mk(6, `signal(mutex) releases the lock. signal(empty) says a slot is free (empty is now ${empty}).`, {}));
        } else {
          frames.push(mk(-1, `"${tk}" is not a step. Use P (produce) or C (consume). It is skipped.`, {}));
        }
      });
      const left = [];
      for (let k = 0; k < count; k++) left.push(buf[(outP + k) % N]);
      frames.push(mk(7, `Done. Consumed in order: ${consumed.join(', ') || 'nothing'}. Still in the buffer: ${left.join(', ') || 'nothing'}. Blocked steps: ${blocked}.`, {}));
      return { frames, result: { consumed: consumed.slice(), buffer: left, blocked } };
    },
    gen(r) {
      const k = Math.floor(r() * 11), s = [];
      for (let i = 0; i < k; i++) s.push(r() < 0.5 ? 'P' : 'C');
      return { size: 1 + Math.floor(r() * 4), ops: s.join(' ') };
    },
    tests: [
      { input: { size: 3, ops: 'P P P P C P C C C' }, expect: { consumed: [1, 2, 3, 4], buffer: [], blocked: 1 } },
      { input: { size: 2, ops: 'C P C' }, expect: { consumed: [1], buffer: [], blocked: 1 } },
      { input: { size: 2, ops: '' }, expect: { consumed: [], buffer: [], blocked: 0 } },
    ],
  });

  /* ---------- 7. Dining philosophers (resource ordering) ---------- */
  A.add({
    id: 'dining-philosophers', name: 'Dining philosophers (resource ordering)', domain: 'os', skill: 'os.sync', view: 'graph', family: 'Synchronization',
    summary: 'Philosophers sit around a table with one chopstick between each pair, and each needs the two chopsticks beside them to eat. If everyone grabs the left chopstick first, everyone waits for the right one and nobody can move: a circular wait. Resource ordering breaks the circle by numbering the chopsticks and always taking the lower-numbered one first, so a cycle of waits can never close. The graph shows who holds which chopstick (arrows from chopstick to holder) and who is waiting (arrows from philosopher to the chopstick it needs). The run uses an explicit schedule of philosopher numbers.',
    complexity: [['Time per step', 'O(1)'], ['Space', 'O(n) chopsticks and philosophers'], ['Guarantee (ordered)', 'no circular wait, so no deadlock']],
    code: [
      'each philosopher i needs its two chopsticks to eat',
      'naive: take left, then right. ordered: take the lower-numbered chopstick first',
      'if the next chopstick is free, take it; otherwise wait and keep what you hold',
      'eat (both held), then put both chopsticks down',
      'if every philosopher is waiting, nobody can move: deadlock',
      'done',
    ],
    inputs: [
      { key: 'n', label: 'Philosophers (chopsticks)', type: 'int', default: '5', lo: 2, hi: 5 },
      { key: 'policy', label: 'Policy', type: 'choice', default: 'naive', options: [['naive', 'naive: left, then right'], ['ordered', 'ordered: lower number first']] },
      { key: 'steps', label: 'Schedule: philosopher number for each step', type: 'numbers', default: '0 1 2 3 4', max: 40, int: true, lo: 0, hi: 4 },
    ],
    presets: [
      { label: 'Naive: everyone grabs left (default)', values: {} },
      { label: 'Ordered: same schedule, no deadlock', values: { policy: 'ordered' } },
      { label: 'Two philosophers, naive', values: { n: '2', steps: '0 1' } },
    ],
    run({ n, policy, steps }) {
      const N = n;
      const first = [], second = [];
      for (let i = 0; i < N; i++) {
        const left = i, right = (i + 1) % N;
        if (policy === 'ordered') { first.push(Math.min(left, right)); second.push(Math.max(left, right)); }
        else { first.push(left); second.push(right); }
      }
      const owner = Array(N).fill(null);
      const state = Array(N).fill('need1');
      const meals = Array(N).fill(0);
      const pos = {};
      for (let i = 0; i < N; i++) {
        const a = -Math.PI / 2 + (2 * Math.PI * i) / N;
        pos['P' + i] = [0.5 + 0.4 * Math.cos(a), 0.5 + 0.4 * Math.sin(a)];
        const b = -Math.PI / 2 + (2 * Math.PI * (i - 0.5)) / N;
        pos['C' + i] = [0.5 + 0.2 * Math.cos(b), 0.5 + 0.2 * Math.sin(b)];
      }
      const ids = Object.keys(pos);
      const waitingFor = (p) => {
        if (state[p] === 'need1' && owner[first[p]] != null) return first[p];
        if (state[p] === 'need2' && owner[second[p]] != null) return second[p];
        return null;
      };
      const frames = [];
      const build = (line, note) => {
        const edges = [], edgeHl = {}, nodeHl = {}, nodeLabel = {};
        for (let k = 0; k < N; k++) {
          if (owner[k] == null) continue;
          const u = 'C' + k, v = 'P' + owner[k];
          edges.push([u, v, 1]);
          edgeHl[H.ek(u, v, true)] = 'path';
        }
        for (let p = 0; p < N; p++) {
          nodeLabel['P' + p] = 'ate ' + meals[p];
          if (state[p] === 'eat') nodeHl['P' + p] = 'done';
          const w = waitingFor(p);
          if (w != null) {
            const u = 'P' + p, v = 'C' + w;
            edges.push([u, v, 1]);
            edgeHl[H.ek(u, v, true)] = 'miss';
            nodeHl[u] = 'miss';
          }
        }
        return {
          line, note, nodes: ids.map((id) => ({ id, label: id, x: pos[id][0], y: pos[id][1] })),
          edges, directed: true, weighted: false, nodeHl, edgeHl, nodeLabel,
          side: [{ label: 'Meals so far', items: meals.map((m, p) => 'P' + p + ': ' + m) }],
        };
      };
      frames.push(build(0, `${N} philosophers, each needs the chopsticks on both sides. Policy: ${policy}.`));
      let deadlocked = false;
      for (let k = 0; k < steps.length && !deadlocked; k++) {
        const p = steps[k];
        const tag = `Step ${k + 1}: P${p}`;
        if (p < 0 || p >= N) { frames.push(build(-1, `${tag} does not exist. Skipped.`)); continue; }
        if (state[p] === 'need1') {
          const f = first[p];
          if (owner[f] == null) {
            owner[f] = p; state[p] = 'need2';
            frames.push(build(1, `${tag} takes C${f}, its first chopstick.`));
          } else {
            frames.push(build(2, `${tag} wants C${f}, but it is held by P${owner[f]}. P${p} waits.`));
          }
        } else if (state[p] === 'need2') {
          const s2 = second[p];
          if (owner[s2] == null) {
            owner[s2] = p; state[p] = 'eat';
            frames.push(build(2, `${tag} takes C${s2}, its second chopstick. Now it can eat.`));
          } else {
            frames.push(build(2, `${tag} holds C${first[p]} and wants C${s2}, but P${owner[s2]} holds it. P${p} waits.`));
          }
        } else {
          owner[first[p]] = null; owner[second[p]] = null;
          meals[p] += 1; state[p] = 'need1';
          frames.push(build(3, `${tag} finishes eating, puts both chopsticks down, and is hungry again.`));
        }
        if (N > 0 && Array.from({ length: N }, (_, q) => q).every((q) => waitingFor(q) != null)) {
          deadlocked = true;
          frames.push(build(4, 'Deadlock: every philosopher holds one chopstick and waits for the next. The waits form a circle, so nobody can move.'));
        }
      }
      if (!deadlocked) frames.push(build(5, `The schedule is done. No deadlock. Meals: ${meals.join(', ')}.`));
      return { frames, result: { deadlocked, meals: meals.slice() } };
    },
    gen(r) {
      const n = 2 + Math.floor(r() * 3);
      return { n, policy: r() < 0.5 ? 'naive' : 'ordered', steps: H.ints(r, Math.floor(r() * 12), 0, n - 1) };
    },
    tests: [
      { input: { n: 5, policy: 'naive', steps: [0, 1, 2, 3, 4] }, expect: { deadlocked: true, meals: [0, 0, 0, 0, 0] } },
      { input: { n: 2, policy: 'naive', steps: [0, 1] }, expect: { deadlocked: true, meals: [0, 0] } },
      { input: { n: 2, policy: 'ordered', steps: [0, 1, 0, 1, 0, 1] }, expect: { deadlocked: false, meals: [1, 0] } },
    ],
  });

  /* ---------- 8. Readers-writers lock (readers preference) ---------- */
  A.add({
    id: 'readers-writers', name: 'Readers-writers lock', domain: 'os', skill: 'os.sync', view: 'gantt', family: 'Synchronization',
    summary: 'Many readers may read at the same time, but a writer needs the data to itself. This lock uses readers preference: a reader may join whenever no writer holds the lock, even while a writer is waiting, and a writer gets the lock only when nobody holds it. The price is that a steady stream of readers can keep writers waiting for a long time. The chart shows who holds the lock over time: several readers at once, one writer alone, or nobody. Time moves in whole units, and the schedule is fixed by the arrival times.',
    complexity: [['Time', 'O(T × N) for T time units and N requests'], ['Space', 'O(N)'], ['Fairness', 'readers preference: writers can starve']],
    code: [
      'time = 0; nobody holds the lock',
      'at each time: release every request that finishes now',
      'if no writer holds the lock and a reader waits: admit all waiting readers',
      'else if the lock is free and a writer waits: admit the earliest writer (ties by number)',
      'time = time + 1; repeat until every request is done',
      'done: report the start time of each request',
    ],
    inputs: [
      { key: 'kinds', label: 'Request kinds: R (reader) or W (writer), in order', type: 'text', default: 'R W R R W R', max: 30 },
      { key: 'arrive', label: 'Arrival times (same order)', type: 'numbers', default: '0 1 2 3 4 5', max: 12, int: true, lo: 0, hi: 30 },
      { key: 'dur', label: 'Durations (same order, at least 1)', type: 'numbers', default: '4 2 3 2 2 1', max: 12, int: true, lo: 1, hi: 10 },
    ],
    presets: [
      { label: 'Readers join a waiting writer (default)', values: {} },
      { label: 'Writers queue behind readers', values: { kinds: 'R R W W R', arrive: '0 1 2 3 3', dur: '3 3 2 2 2' } },
      { label: 'Writer listed first: the reader still goes first', values: { kinds: 'W R', arrive: '0 0', dur: '2 2' } },
    ],
    run({ kinds, arrive, dur }) {
      const letters = String(kinds).toUpperCase().replace(/[^RW]/g, '').split('');
      const N = letters.length;
      if (arrive.length !== N || dur.length !== N) {
        return { frames: [badGantt('Give one arrival time and one duration for each R or W.')], result: null };
      }
      const reqs = letters.map((k, i) => ({ k, a: arrive[i], d: dur[i], i, start: null, end: null }));
      const label = (r) => r.k + r.i;
      const holders = [], waitingAt = [], evt = {};
      const note = (t, line, msg) => {
        if (!evt[t]) evt[t] = { line: 1, msgs: [] };
        evt[t].msgs.push(msg);
        if (line != null) evt[t].line = line;
      };
      let active = [], finished = 0, t = 0, guard = 0;
      while (finished < N && guard < 500) {
        guard += 1;
        active.forEach((r) => { if (r.end === t) note(t, null, `${label(r)} releases the lock`); });
        const before = active.length;
        active = active.filter((r) => r.end !== t);
        finished += before - active.length;
        const waiting = reqs.filter((r) => r.start == null && r.a <= t);
        const wR = waiting.filter((r) => r.k === 'R');
        const wW = waiting.filter((r) => r.k === 'W').sort((x, y) => x.a - y.a || x.i - y.i);
        const writerActive = active.some((r) => r.k === 'W');
        if (!writerActive && wR.length) {
          wR.forEach((r) => { r.start = t; r.end = t + r.d; active.push(r); });
          note(t, 2, `Readers admitted: ${wR.map(label).join(', ')}, because no writer holds the lock`);
        } else if (active.length === 0 && wW.length) {
          const r = wW[0];
          r.start = t; r.end = t + r.d; active.push(r);
          note(t, 3, `${label(r)} gets the lock alone`);
        }
        holders[t] = active.slice();
        waitingAt[t] = reqs.filter((r) => r.start == null && r.a <= t).map(label);
        t += 1;
      }
      const T = Math.max(1, ...reqs.map((r) => (r.end == null ? 0 : r.end)));
      const timeline = (upTo) => {
        const segs = [];
        for (let u = 0; u < upTo; u++) {
          const h = holders[u] || [];
          const lab = h.length ? h.map(label).join(' ') : null;
          const kind = h.length ? (h[0].k === 'W' ? 'pivot' : 'frontier') : undefined;
          const last = segs[segs.length - 1];
          if (last && last.label === lab && last.end === u) last.end = u + 1;
          else segs.push({ start: u, end: u + 1, label: lab, kind });
        }
        return segs;
      };
      const frames = [{ line: 0, note: 'Nobody holds the lock at time 0.', segments: [], end: T, now: 0 }];
      Object.keys(evt).map(Number).sort((x, y) => x - y).forEach((e) => {
        const h = holders[e] || [];
        const readers = h.filter((r) => r.k === 'R').length;
        frames.push({
          line: evt[e].line,
          note: evt[e].msgs.join('. ') + '.',
          segments: timeline(e), end: T, now: e,
          side: [{ label: 'Waiting', items: waitingAt[e] || [] }],
          vars: { time: e, readers, writer: h.some((r) => r.k === 'W') ? label(h.find((r) => r.k === 'W')) : 'none' },
        });
      });
      frames.push({ line: 5, note: `All requests are done. Start times: ${reqs.map((r) => label(r) + ' at ' + r.start).join(', ') || 'none'}.`, segments: timeline(T), end: T, now: T });
      return { frames, result: { starts: reqs.map((r) => r.start) } };
    },
    legend: { frontier: 'readers hold the lock', pivot: 'a writer holds the lock' },
    gen(r) {
      const k = Math.floor(r() * 7);
      let kinds = '';
      for (let i = 0; i < k; i++) kinds += r() < 0.5 ? 'R' : 'W';
      return { kinds, arrive: H.ints(r, k, 0, 10), dur: H.ints(r, k, 1, 4) };
    },
    tests: [
      { input: { kinds: 'R W R R W R', arrive: [0, 1, 2, 3, 4, 5], dur: [4, 2, 3, 2, 2, 1] }, expect: { starts: [0, 6, 2, 3, 8, 5] } },
      { input: { kinds: 'WR', arrive: [0, 0], dur: [2, 2] }, expect: { starts: [2, 0] } },
      { input: { kinds: '', arrive: [], dur: [] }, expect: { starts: [] } },
    ],
  });

  /* ---------- 9. Disk scheduling (FCFS, SSTF, SCAN, C-SCAN, LOOK / C-LOOK) ---------- */
  const serveS = (pos, line) => ({ pos, served: true, kind: 'serve', line });
  const endS = (pos, line) => ({ pos, served: false, kind: 'end', line });
  const asc = (a) => a.slice().sort((x, y) => x - y);
  const desc = (a) => a.slice().sort((x, y) => y - x);

  // Each builder works in the "up" direction and returns the stops in order.
  // A stop is { pos, served, kind, line }. kind: serve, end (disk end), turn, return.
  const BUILD = {
    fcfs(head, top, reqs) {
      return reqs.map((r) => serveS(r, 2));
    },
    sstf(head, top, reqs) {
      const pend = reqs.slice();
      let h = head;
      const out = [];
      while (pend.length) {
        let bi = 0;
        for (let i = 1; i < pend.length; i++) {
          const di = Math.abs(pend[i] - h), db = Math.abs(pend[bi] - h);
          if (di < db || (di === db && pend[i] < pend[bi])) bi = i;
        }
        const r = pend.splice(bi, 1)[0];
        const s = serveS(r, 3);
        s.why = 'It is the nearest pending request.';
        out.push(s);
        h = r;
      }
      return out;
    },
    scan(head, top, reqs) {
      if (!reqs.length) return [];
      const up = asc(reqs.filter((r) => r >= head));
      const low = desc(reqs.filter((r) => r < head));
      return [...up.map((r) => serveS(r, 0)), endS(top, 1), ...low.map((r) => serveS(r, 2))];
    },
    cscan(head, top, reqs) {
      const up = asc(reqs.filter((r) => r >= head));
      const low = asc(reqs.filter((r) => r < head));
      const s = up.map((r) => serveS(r, 0));
      s.push(endS(top, 1));
      if (low.length) {
        s.push({ pos: 0, served: false, kind: 'return', line: 2 });
        low.forEach((r) => s.push(serveS(r, 3)));
      }
      return s;
    },
    look(head, top, reqs, cl) {
      const up = asc(reqs.filter((r) => r >= head));
      const low = reqs.filter((r) => r < head);
      const s = up.map((r) => serveS(r, 0));
      if (!cl) {
        if (up.length && low.length) s.push({ pos: up[up.length - 1], served: false, kind: 'turn', line: 1 });
        desc(low).forEach((r) => s.push(serveS(r, 2)));
      } else {
        asc(low).forEach((r, k) => s.push(k === 0 ? { pos: r, served: true, kind: 'return', line: 3 } : serveS(r, 3)));
      }
      return s;
    },
  };

  function noteFor(s, d, prev) {
    const why = s.why ? ' ' + s.why : '';
    if (s.kind === 'serve') {
      return d
        ? `Move ${d} cylinders from ${prev} to ${s.pos}, then serve ${s.pos}.${why}`
        : `Serve ${s.pos}: the head is already there, so it costs 0 cylinders.${why}`;
    }
    if (s.kind === 'end') {
      return d
        ? `The head reaches the disk end at ${s.pos} and turns around. Move ${d} cylinders.`
        : `The head is already at the disk end ${s.pos} and turns around.`;
    }
    if (s.kind === 'turn') return `The head reverses at ${s.pos}, the last request above it. No movement.`;
    if (s.kind === 'return') {
      return s.served
        ? `Return seek from ${prev} to ${s.pos}: ${d} cylinders, counted. Then serve ${s.pos}.`
        : `Return seek from ${prev} to ${s.pos}: ${d} cylinders, counted. Nothing is served on the way back.`;
    }
    return '';
  }

  // Draws the head path. Cylinders are nodes on a line; each move is an edge weighted by its distance.
  function diskFrames(head, top, reqs, stops, lastLine) {
    const cyl = [...new Set([0, top, head, ...reqs])].sort((x, y) => x - y);
    const id = (c) => 'c' + c;
    const nodes = cyl.map((c, i) => ({ id: id(c), label: String(c), x: top ? c / top : 0.5, y: i % 2 ? 0.3 : 0.7 }));
    const left = {}, seen = {}, nodeLabel = {}, served = [], edges = [];
    reqs.forEach((r) => { left[r] = (left[r] || 0) + 1; });
    let prev = head, total = 0;
    const shot = (line, note, cur) => {
      const nodeHl = {};
      cyl.forEach((c) => {
        if (left[c] > 0) nodeHl[id(c)] = 'frontier';
        else if (seen[c]) nodeHl[id(c)] = 'visited';
      });
      nodeHl[id(cur)] = 'active';
      const edgeHl = {};
      edges.forEach(([u, v], k) => { edgeHl[H.ek(u, v, false)] = k === edges.length - 1 ? 'active' : 'path'; });
      return {
        line, note, nodes: nodes.map((n) => Object.assign({}, n)), edges: edges.map((e) => e.slice()),
        weighted: true, nodeHl, edgeHl, nodeLabel: Object.assign({}, nodeLabel),
        side: [{ label: 'Served so far', items: served.map(String) }],
        vars: { head: cur, moved: total },
      };
    };
    const frames = [shot(0, `The head starts at ${head}. Requests waiting: ${reqs.length ? reqs.join(', ') : 'none'}.`, head)];
    stops.forEach((s) => {
      const d = Math.abs(s.pos - prev);
      total += d;
      if (d > 0) edges.push([id(prev), id(s.pos), d]);
      if (s.served) {
        served.push(s.pos);
        left[s.pos] -= 1;
        seen[s.pos] = true;
        nodeLabel[id(s.pos)] = '#' + served.length;
      }
      frames.push(shot(s.line, noteFor(s, d, prev), s.pos));
      prev = s.pos;
    });
    frames.push(shot(lastLine, `Done. Total head movement: ${total} cylinders. Service order: ${served.join(', ') || 'none'}.`, prev));
    return { frames, result: { order: served.slice(), total } };
  }

  // Validates the input, mirrors the cylinders for "down", builds the stops, then draws them.
  function diskRun(input, build, lastLine) {
    const { head, top, reqs } = input;
    const dir = input.dir || 'up';
    const bad = (note) => ({ frames: [badGraph(note)], result: null });
    if (top < 1) return bad('The top cylinder must be at least 1.');
    if (head > top) return bad('The head must be between 0 and the top cylinder.');
    if (reqs.some((r) => r > top)) return bad('Every request must be between 0 and the top cylinder.');
    const mirror = dir === 'down';
    const h0 = mirror ? top - head : head;
    const r0 = mirror ? reqs.map((r) => top - r) : reqs.slice();
    const stops = build(h0, top, r0).map((s) => Object.assign({}, s, { pos: mirror ? top - s.pos : s.pos }));
    return diskFrames(head, top, reqs, stops, lastLine);
  }

  const DISK_LEGEND = { frontier: 'waiting request', visited: 'already served', active: 'head now' };
  const DISK_INPUTS = [
    { key: 'head', label: 'Head start (cylinder)', type: 'int', default: '53', lo: 0, hi: 199 },
    { key: 'top', label: 'Top cylinder (range 0 to top)', type: 'int', default: '199', lo: 1, hi: 199 },
    { key: 'reqs', label: 'Request queue (cylinders, in arrival order)', type: 'numbers', default: '98 183 37 122 14 124 65 67', max: 12, int: true, lo: 0, hi: 199 },
  ];
  const DISK_DIR = { key: 'dir', label: 'Direction the head moves first', type: 'choice', default: 'up', options: [['up', 'up (toward higher cylinders)'], ['down', 'down (toward cylinder 0)']] };
  const DISK_TESTS_Q = { head: 53, top: 199, reqs: [98, 183, 37, 122, 14, 124, 65, 67] };
  const DISK_GEN = (r) => {
    const top = 4 + Math.floor(r() * 37);
    return { head: Math.floor(r() * (top + 1)), top, reqs: H.ints(r, Math.floor(r() * 9), 0, top) };
  };

  A.add({
    id: 'disk-fcfs', name: 'Disk scheduling: FCFS', domain: 'os', skill: 'os.fs_admin', view: 'graph', family: 'Disk scheduling',
    summary: 'First come, first served: the head visits the requests in the order they arrived. It is fair and simple, but the head can swing back and forth across the disk, so total movement is often large. Use it as the baseline that the smarter policies are measured against.',
    complexity: [['Time to decide', 'O(1) per request'], ['Head movement', 'sum of distances between consecutive requests'], ['Starvation', 'none']],
    code: [
      'queue = the requests in arrival order; head = start',
      'for each request r in the queue:',
      '  move the head to r; add the distance to the total; serve r',
      'done: the service order and the total are the answer',
    ],
    inputs: DISK_INPUTS,
    presets: [
      { label: 'Textbook queue (default)', values: {} },
      { label: 'Zig-zag across the disk', values: { head: '100', reqs: '10 190 20 180 30 170' } },
      { label: 'Requests already clustered', values: { reqs: '55 58 60 90 95' } },
    ],
    legend: DISK_LEGEND,
    run(input) { return diskRun(input, BUILD.fcfs, 3); },
    gen: DISK_GEN,
    tests: [
      { input: DISK_TESTS_Q, expect: { order: [98, 183, 37, 122, 14, 124, 65, 67], total: 640 } },
      { input: { head: 50, top: 99, reqs: [] }, expect: { order: [], total: 0 } },
      { input: { head: 53, top: 199, reqs: [53] }, expect: { order: [53], total: 0 } },
    ],
  });

  A.add({
    id: 'disk-sstf', name: 'Disk scheduling: SSTF', domain: 'os', skill: 'os.fs_admin', view: 'graph', family: 'Disk scheduling',
    summary: 'Shortest seek time first: at each step serve the pending request nearest to the head. It often cuts total movement a lot compared with FCFS, but a request far from the current position can wait a long time while nearer ones keep arriving, so it can starve. Ties are broken by the lower cylinder number.',
    complexity: [['Time to decide', 'O(n) per request, O(n²) total'], ['Head movement', 'usually much less than FCFS'], ['Starvation', 'possible for requests far from the head']],
    code: [
      'pending = all requests; head = start',
      'while pending is not empty:',
      '  pick the pending r with the smallest |r - head| (ties: lower cylinder)',
      '  move the head to r; add |r - head| to the total; remove r from pending',
      'done: the service order and the total are the answer',
    ],
    inputs: DISK_INPUTS,
    presets: [
      { label: 'Textbook queue (default)', values: {} },
      { label: 'Zig-zag across the disk', values: { head: '100', reqs: '10 190 20 180 30 170' } },
      { label: 'Requests already clustered', values: { reqs: '55 58 60 90 95' } },
    ],
    legend: DISK_LEGEND,
    run(input) { return diskRun(input, BUILD.sstf, 4); },
    gen: DISK_GEN,
    tests: [
      { input: DISK_TESTS_Q, expect: { order: [65, 67, 37, 14, 98, 122, 124, 183], total: 236 } },
      { input: { head: 50, top: 99, reqs: [50, 52, 48] }, expect: { order: [50, 48, 52], total: 6 } },
      { input: { head: 53, top: 199, reqs: [] }, expect: { order: [], total: 0 } },
    ],
  });

  A.add({
    id: 'disk-scan', name: 'Disk scheduling: SCAN (elevator)', domain: 'os', skill: 'os.fs_admin', view: 'graph', family: 'Disk scheduling',
    summary: 'The elevator: the head sweeps across the disk in one direction, serving every request it passes, and keeps going to the end of the disk before it reverses. On the way back it serves the remaining requests and stops at the last one. This is the standard textbook SCAN; LOOK is the variant that turns at the last request instead of the disk end. For the classic queue 98 183 37 122 14 124 65 67 with the head at 53 moving down (dir down, toward cylinder 0, on cylinders 0 to 199), SCAN goes to cylinder 0 and back up to 183: 53 + 183 = 236 cylinders.',
    complexity: [['Time to decide', 'O(n log n) to sort the queue'], ['Head movement', 'moving up: (top - head) + (top - lowest request below the head), or just top - head if nothing lies below; moving down: head + (highest request above the head), or just head if nothing lies above'], ['Starvation', 'none: every request is reached within two sweeps']],
    code: [
      'direction up: serve the requests at or above the head, lowest first',
      'keep going to the disk end (top), then reverse',
      'on the way back serve the requests below the head, highest first',
      'stop at the last request (do not travel on to the other end)',
      'done: total = every move, including the trip to the far end',
    ],
    inputs: [...DISK_INPUTS, DISK_DIR],
    presets: [
      { label: 'Textbook queue, moving up (default)', values: {} },
      { label: 'Same queue, moving down', values: { dir: 'down' } },
      { label: 'Empty queue', values: { reqs: '' } },
    ],
    legend: DISK_LEGEND,
    run(input) { return diskRun(input, BUILD.scan, 4); },
    gen(r) { return Object.assign(DISK_GEN(r), { dir: r() < 0.5 ? 'up' : 'down' }); },
    tests: [
      { input: Object.assign({ dir: 'up' }, DISK_TESTS_Q), expect: { order: [65, 67, 98, 122, 124, 183, 37, 14], total: 331 } },
      { input: Object.assign({ dir: 'down' }, DISK_TESTS_Q), expect: { order: [37, 14, 65, 67, 98, 122, 124, 183], total: 236 } },
      { input: { head: 50, top: 99, reqs: [], dir: 'up' }, expect: { order: [], total: 0 } },
      { input: { head: 50, top: 99, reqs: [10, 60, 70], dir: 'down' }, expect: { order: [10, 60, 70], total: 120 } },
    ],
  });

  A.add({
    id: 'disk-cscan', name: 'Disk scheduling: C-SCAN', domain: 'os', skill: 'os.fs_admin', view: 'graph', family: 'Disk scheduling',
    summary: 'Circular SCAN: the head sweeps in one direction only, serving requests on the way. At the disk end it makes a return seek back to cylinder 0, and nothing is served during that seek. Convention here: the return seek is counted in the total. Then the requests below the head are served, lowest first, and the sweep stops at the highest of them. This usually gives a more even wait than SCAN.',
    complexity: [['Time to decide', 'O(n log n) to sort the queue'], ['Head movement', 'one sweep, plus the return seek (counted)'], ['Fairness', 'usually a more uniform wait than SCAN']],
    code: [
      'direction up: serve the requests at or above the head, lowest first',
      'go to the disk end (top); nothing is served on the way back',
      'return seek from top to cylinder 0 (counted in the total)',
      'serve the requests below the head, lowest first, up to the highest of them',
      'done: total = every move, return seek included',
    ],
    inputs: [...DISK_INPUTS, DISK_DIR],
    presets: [
      { label: 'Textbook queue, moving up (default)', values: {} },
      { label: 'No requests below the head (no return)', values: { reqs: '70 90 120' } },
      { label: 'Same queue, moving down', values: { dir: 'down' } },
    ],
    legend: DISK_LEGEND,
    run(input) { return diskRun(input, BUILD.cscan, 4); },
    gen(r) { return Object.assign(DISK_GEN(r), { dir: r() < 0.5 ? 'up' : 'down' }); },
    tests: [
      { input: Object.assign({ dir: 'up' }, DISK_TESTS_Q), expect: { order: [65, 67, 98, 122, 124, 183, 14, 37], total: 382 } },
      { input: { head: 50, top: 99, reqs: [], dir: 'up' }, expect: { order: [], total: 49 } },
      { input: { head: 53, top: 199, reqs: [53], dir: 'up' }, expect: { order: [53], total: 146 } },
    ],
  });

  A.add({
    id: 'disk-look', name: 'Disk scheduling: LOOK and C-LOOK', domain: 'os', skill: 'os.fs_admin', view: 'graph', family: 'Disk scheduling',
    summary: 'LOOK is SCAN without the trips to the disk ends: the head reverses at the last request in each direction. C-LOOK is the circular version: it serves upward, jumps back to the lowest request below the head, and serves upward again. Choose the variant with the variant input. Both use the same sweep up to the last request above the head, so they differ only in how the head comes back. The jump in C-LOOK is counted in the total.',
    complexity: [['Time to decide', 'O(n log n) to sort the queue'], ['Head movement', 'no trips to the disk ends; C-LOOK counts its jump'], ['Starvation', 'none']],
    code: [
      'direction up: serve the requests at or above the head, lowest first',
      'LOOK: reverse at the highest of them (no trip to the disk end)',
      'LOOK: serve the requests below the head, highest first, going down',
      'C-LOOK instead: jump back to the lowest request, then serve upward',
      'done: stop at the last request served; total = every move (the C-LOOK jump counts)',
    ],
    inputs: [...DISK_INPUTS, DISK_DIR,
      { key: 'variant', label: 'Variant', type: 'choice', default: 'look', options: [['look', 'LOOK (reverse at the last request)'], ['c-look', 'C-LOOK (jump back, then serve upward)']] }],
    presets: [
      { label: 'LOOK, moving up (default)', values: {} },
      { label: 'C-LOOK, same queue', values: { variant: 'c-look' } },
      { label: 'LOOK, moving down', values: { dir: 'down' } },
    ],
    legend: DISK_LEGEND,
    run(input) {
      const cl = input.variant === 'c-look';
      return diskRun(input, (h, t, r) => BUILD.look(h, t, r, cl), 4);
    },
    gen(r) { return Object.assign(DISK_GEN(r), { dir: r() < 0.5 ? 'up' : 'down', variant: r() < 0.5 ? 'look' : 'c-look' }); },
    tests: [
      { input: Object.assign({ dir: 'up', variant: 'look' }, DISK_TESTS_Q), expect: { order: [65, 67, 98, 122, 124, 183, 37, 14], total: 299 } },
      { input: Object.assign({ dir: 'up', variant: 'c-look' }, DISK_TESTS_Q), expect: { order: [65, 67, 98, 122, 124, 183, 14, 37], total: 322 } },
      { input: { head: 50, top: 99, reqs: [10, 60, 70], dir: 'down', variant: 'look' }, expect: { order: [10, 60, 70], total: 100 } },
    ],
  });

  /* ---------- 10. Inode direct and indirect block lookup ---------- */
  const LEVEL_LINE = { single: 2, double: 3, triple: 4 };
  A.add({
    id: 'inode-blocks', name: 'Inode direct and indirect block lookup', domain: 'os', skill: 'os.fs_admin', view: 'tree', family: 'File system',
    summary: 'A file is stored as numbered blocks. The inode holds a few direct pointers to the first blocks, then one single, one double and one triple indirect pointer. An indirect block is itself a block full of pointers. To find block k, check which range k falls in, then follow the pointers level by level, dividing by the number of pointers per block to get each entry. This shows why small files are fast to read and very large files need more lookups.',
    complexity: [['Lookup time', 'O(1) disk reads per level: at most 4 reads for a triple lookup'], ['Max blocks', 'D + P + P² + P³ for D direct pointers and P pointers per block'], ['Space', 'one inode plus the indirect blocks it needs']],
    code: [
      'an inode has D direct pointers, then single, double and triple indirect pointers',
      'if block < D: the direct pointer gives the disk block',
      'else if block - D < P: single indirect block, entry (block - D)',
      'else if block - D - P < P²: double indirect: entries divmod(block - D - P, P)',
      'else if block - D - P - P² < P³: triple indirect: three entries, from the top down',
      'else: beyond the largest file size, so the lookup fails',
      'done: report the pointer level and the entries followed',
    ],
    inputs: [
      { key: 'direct', label: 'Direct pointers D', type: 'int', default: '3', lo: 1, hi: 12 },
      { key: 'ppb', label: 'Pointers per indirect block P', type: 'int', default: '4', lo: 2, hi: 8 },
      { key: 'block', label: 'Logical block number (0 = first block)', type: 'int', default: '9', lo: 0, hi: 600 },
    ],
    presets: [
      { label: 'Double indirect (default)', values: {} },
      { label: 'Direct block', values: { block: '1' } },
      { label: 'Triple indirect', values: { block: '40' } },
      { label: 'Beyond the largest file', values: { block: '100' } },
    ],
    legend: { active: 'pointer or block followed', done: 'data block reached', current: 'inode' },
    run({ direct, ppb, block }) {
      const D = direct, P = ppb, b = block;
      const c2 = D + P, c3 = c2 + P * P, c4 = c3 + P * P * P;
      let level, idx;
      if (b < D) { level = 'direct'; idx = [b]; }
      else if (b < c2) { level = 'single'; idx = [b - D]; }
      else if (b < c3) { const k = b - c2; level = 'double'; idx = [Math.floor(k / P), k % P]; }
      else if (b < c4) { const k = b - c3; level = 'triple'; idx = [Math.floor(k / (P * P)), Math.floor((k % (P * P)) / P), k % P]; }
      else { level = 'too-large'; idx = []; }
      const slots = [];
      for (let k = 0; k < D; k++) slots.push({ id: 'p' + k, label: 'ptr ' + k, children: [] });
      slots.push({ id: 'S', label: 'single', children: [] }, { id: 'Dd', label: 'double', children: [] }, { id: 'T', label: 'triple', children: [] });
      const nodes = [{ id: 'inode', label: 'inode', children: slots.map((s) => s.id) }].concat(slots);
      const at = (id) => nodes.find((n) => n.id === id);
      const chainOf = { single: ['Sb'], double: ['Db', 'Db2'], triple: ['Tb', 'Tb2', 'Tb3'] };
      const slotOf = { single: 'S', double: 'Dd', triple: 'T' };
      const chain = chainOf[level] || [];
      if (level === 'direct') at('p' + b).children = ['data'];
      if (chain.length) {
        at(slotOf[level]).children = [chain[0]];
        chain.forEach((id, k) => {
          const ch = Array(P).fill(null);
          ch[idx[k]] = k + 1 < chain.length ? chain[k + 1] : 'data';
          nodes.push({ id, label: k === 0 ? level + ' indirect' : 'indirect block', children: ch, edgeLabels: Array.from({ length: P }, (_, i) => 'entry ' + i) });
        });
      }
      if (level !== 'too-large') nodes.push({ id: 'data', label: 'block ' + b, children: [] });
      const frames = [];
      const snap = (line, note, hl) => frames.push({ line, note, root: 'inode', nodes: JSON.parse(JSON.stringify(nodes)), hl });
      snap(0, `An inode has ${D} direct pointers, then single, double and triple indirect pointers. Each indirect block holds ${P} pointers.`, { inode: 'current' });
      if (level === 'direct') {
        snap(1, `Block ${b} is below ${D}, so it is a direct pointer. Entry ${b} gives the disk block.`, { ['p' + b]: 'active', data: 'done' });
      } else if (level === 'too-large') {
        snap(5, `Block ${b} is beyond what this inode can address. The lookup fails.`, { inode: 'miss' });
      } else {
        const line = LEVEL_LINE[level];
        const range = { single: `past the ${D} direct pointers`, double: `past the single range`, triple: `past the double range` }[level];
        snap(line, `Block ${b} is ${range}, so it uses the ${level} indirect pointer.`, { [slotOf[level]]: 'active' });
        chain.forEach((id, k) => {
          const hl = { [slotOf[level]]: 'visited' };
          for (let m = 0; m < k; m++) hl[chain[m]] = 'visited';
          hl[id] = 'active';
          const last = k === chain.length - 1;
          snap(line, last ? `Entry ${idx[k]} of this block gives the disk block.` : `Entry ${idx[k]} of this block points to the next block.`, hl);
        });
        const done = { data: 'done' };
        chain.forEach((id) => { done[id] = 'visited'; });
        done[slotOf[level]] = 'visited';
        snap(6, `Done: block ${b} is found through ${level} pointers, entries ${idx.join(', ')}.`, done);
      }
      return { frames, result: { level, indices: idx } };
    },
    gen(r) {
      const D = 1 + Math.floor(r() * 4), P = 2 + Math.floor(r() * 3);
      return { direct: D, ppb: P, block: Math.floor(r() * (D + P + P * P + P * P * P + 4)) };
    },
    tests: [
      { input: { direct: 3, ppb: 4, block: 9 }, expect: { level: 'double', indices: [0, 2] } },
      { input: { direct: 3, ppb: 4, block: 1 }, expect: { level: 'direct', indices: [1] } },
      { input: { direct: 3, ppb: 4, block: 3 }, expect: { level: 'single', indices: [0] } },
      { input: { direct: 3, ppb: 4, block: 40 }, expect: { level: 'triple', indices: [1, 0, 1] } },
      { input: { direct: 3, ppb: 4, block: 100 }, expect: { level: 'too-large', indices: [] } },
    ],
  });

  /* ---------- 11. Process tree from repeated fork() ---------- */
  A.add({
    id: 'fork-tree', name: 'Process tree from repeated fork()', domain: 'os', skill: 'os.process', view: 'tree', family: 'Process creation',
    summary: 'fork() copies the calling process: the parent gets the child\'s id back and the child starts with a copy of the parent\'s memory, then both run the same code after the call. If a program calls fork() n times in a row, every process that exists at each call forks again, so the number of processes doubles each time: 2^n processes in total. This run builds the family tree one child at a time, in creation order, so the ids are fixed.',
    complexity: [['Processes after n forks', '2^n'], ['Time', 'O(2^n) to create them all'], ['Tree shape', 'each fork doubles the population']],
    code: [
      'start with one process, P0',
      'for each fork() call, in order:',
      '  every process that exists now calls fork(); each one gets a new child',
      '  the child runs the same code as its parent, from the line after fork()',
      'done: the number of processes is 2 ^ (number of forks)',
    ],
    inputs: [{ key: 'forks', label: 'Number of fork() calls in a row', type: 'int', default: '2', lo: 0, hi: 4 }],
    presets: [
      { label: 'Two forks (default)', values: {} },
      { label: 'No forks: one process', values: { forks: '0' } },
      { label: 'Three forks: eight processes', values: { forks: '3' } },
    ],
    legend: { active: 'parent that forks', done: 'new child' },
    run({ forks }) {
      const nodes = [{ id: '0', label: 'P0', children: [] }];
      const parents = [null];
      const procs = [0];
      const frames = [];
      const snap = (line, note, hl) => frames.push({ line, note, root: '0', nodes: JSON.parse(JSON.stringify(nodes)), hl: hl || {} });
      snap(0, forks ? 'Start with one process, P0. Each fork() call makes every existing process copy itself.' : 'No fork() calls: the program is one process, P0.');
      for (let f = 1; f <= forks; f++) {
        snap(1, `fork() call ${f}: every process that exists now calls it.`);
        const current = procs.slice();
        current.forEach((p) => {
          const cid = procs.length;
          procs.push(cid);
          parents.push(p);
          nodes.push({ id: String(cid), label: 'P' + cid, children: [] });
          nodes.find((n) => n.id === String(p)).children.push(String(cid));
          snap(2, `P${p} calls fork() and gets a new child, P${cid}. The child runs the same code from the line after fork().`, { [String(p)]: 'active', [String(cid)]: 'done' });
        });
      }
      snap(4, `Done: ${procs.length} processes after ${forks} fork() calls (2^${forks} = ${Math.pow(2, forks)}).`);
      return { frames, result: { count: procs.length, parents } };
    },
    gen(r) { return { forks: Math.floor(r() * 5) }; },
    tests: [
      { input: { forks: 2 }, expect: { count: 4, parents: [null, 0, 0, 1] } },
      { input: { forks: 0 }, expect: { count: 1, parents: [null] } },
      { input: { forks: 3 }, expect: { count: 8, parents: [null, 0, 0, 1, 0, 1, 2, 3] } },
    ],
  });
})();

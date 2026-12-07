/* Algorithm Lab, group "graphs-paths": traversal, components, cycles, ordering, shortest paths and grid search.
   Contract: docs/ALGO_BRIEF.md. Result conventions: docs/algo_specs/graphs-paths.md.
   Rule everywhere: neighbours are visited in alphabetical order (plain text order of the names). */
(function () {
  'use strict';
  const A = (typeof window !== 'undefined' ? window : globalThis).NXALGO;
  const { H } = A;

  const byText = (x, y) => (x < y ? -1 : x > y ? 1 : 0);
  const DIRS = [['down', 1, 0], ['left', 0, -1], ['right', 0, 1], ['up', -1, 0]];

  // adj[u] = [[v, w], ...] sorted by v, then w. Undirected: each edge is in both lists.
  // Directed: only in the list of its tail. Self-loops appear once per end (twice when undirected).
  function build(edges, directed) {
    const names = H.nodesOf(edges), adj = Object.create(null);
    names.forEach((n) => { adj[n] = []; });
    edges.forEach(([u, v, w]) => { adj[u].push([v, w]); if (!directed) adj[v].push([u, w]); });
    names.forEach((n) => adj[n].sort((x, y) => byText(x[0], y[0]) || x[1] - y[1]));
    return { names, adj };
  }

  // One graph frame. Every object is copied so frames never share state.
  function gframe(ctx, line, note, hl, eh, labels, extra) {
    return Object.assign({
      line, note, view: 'graph',
      nodes: ctx.names.map((id) => ({ id })),
      edges: ctx.edges.map((e) => e.slice()),
      directed: ctx.directed, weighted: ctx.weighted,
      nodeHl: Object.assign({}, hl), edgeHl: Object.assign({}, eh), nodeLabel: Object.assign({}, labels),
    }, extra || {});
  }
  // Missing start or invalid weights: two frames explain it and the result says what it is.
  function twoFrames(ctx, note, result) {
    return {
      frames: [gframe(ctx, -1, note, {}, {}, {}), gframe(ctx, -1, 'There is no answer for this input.', {}, {}, {})],
      result,
    };
  }

  // Random small graph on nodes A..H: a spanning tree (optional) plus extra random edges.
  // wf(r) gives a weight; null means weight 1.
  function randomGraph(r, wf, tree) {
    const L = 'ABCDEFGH', n = 2 + Math.floor(r() * 6), e = [];
    const wt = () => (wf ? wf(r) : 1);
    if (tree) for (let i = 1; i < n; i++) e.push([L[i], L[Math.floor(r() * i)], wt()]);
    for (let k = 0; k < n + 1; k++) {
      const a = Math.floor(r() * n), b = Math.floor(r() * n);
      if (a !== b) e.push([L[a], L[b], wt()]);
    }
    return e;
  }

  // Grid text: rows separated by "/" (or new lines). Returns { w, h, cells, start, goal } or { error }.
  function parseGrid(text, needGoal) {
    const rows = String(text == null ? '' : text).trim().split(/[\/\n]/);
    if (!rows[0]) return { error: 'The grid is empty.' };
    const w = rows[0].length, h = rows.length, allowed = needGoal ? '#.SG' : '#.S';
    if (rows.some((r) => r.length !== w)) return { error: 'Every row must be the same length.' };
    const cells = [];
    let start = -1, goal = -1, starts = 0, goals = 0;
    for (let r = 0; r < h; r++) {
      for (let c = 0; c < w; c++) {
        const ch = rows[r].charAt(c);
        if (!allowed.includes(ch)) return { error: `Unknown character "${ch}". Use ${needGoal ? 'S, G, # and .' : 'S, # and .'} only.` };
        if (ch === 'S') { starts += 1; start = r * w + c; }
        if (ch === 'G') { goals += 1; goal = r * w + c; }
        cells.push(ch);
      }
    }
    if (starts !== 1) return { error: 'Put exactly one S (the start) in the grid.' };
    if (needGoal && goals !== 1) return { error: 'Put exactly one G (the goal) in the grid.' };
    return { w, h, cells, start, goal };
  }
  function gridOops(note) {
    const base = { view: 'grid', w: 1, h: 1, cells: ['.'], hl: {}, text: {} };
    return {
      frames: [Object.assign({ line: -1, note }, base), Object.assign({ line: -1, note: 'There is no answer for this input.' }, base)],
      result: null,
    };
  }
  // Random grid text: S at the top-left, optional G at the bottom-right, walls about 30% of the time.
  function gridGen(r, withGoal) {
    const w = 2 + Math.floor(r() * 3), h = 2 + Math.floor(r() * 3), rows = [];
    for (let y = 0; y < h; y++) {
      let row = '';
      for (let x = 0; x < w; x++) {
        if (x === 0 && y === 0) row += 'S';
        else if (withGoal && x === w - 1 && y === h - 1) row += 'G';
        else row += r() < 0.3 ? '#' : '.';
      }
      rows.push(row);
    }
    return rows.join('/');
  }
  const wUnit = null;
  const wSmall = (r) => Math.floor(r() * 10);
  const wZeroOne = (r) => Math.floor(r() * 2);
  const wSigned = (r) => Math.floor(r() * 10) - 3;

  /* ---------- 1. Depth-first search ---------- */
  A.add({
    id: 'dfs', name: 'Depth-first search (DFS)', domain: 'dsa', skill: 'dsa.graphs', view: 'graph', family: 'Graph search',
    summary: 'Explore a graph by going as deep as possible before backing up. From the current node, look at its neighbours in alphabetical order, move into the first one not yet visited, and repeat from there. When a node has no unvisited neighbours left, return to the node that led to it and carry on. The call stack remembers the way back. DFS reaches every node connected to the start and gives a visit order. Use it for reachability, cycle checks and ordering tasks.',
    complexity: [['Time', 'O(V + E)'], ['Extra space', 'O(V) for the visited marks and the call stack'], ['Order', 'fixed by the alphabetical neighbour rule']],
    code: [
      'visit(u):',
      '  mark u visited and add it to the visit order',
      '  for each neighbour v of u, in alphabetical order:',
      '    if v is not visited: visit(v)',
      '  u has no unvisited neighbours left: return',
      'done: the visit order lists every node reachable from the start',
    ],
    inputs: [
      { key: 'edges', label: 'Edges (A-B, comma separated; undirected)', type: 'edges', default: 'A-B, A-C, B-D, C-D, C-E, D-F, E-F', max: 30 },
      { key: 'start', label: 'Start node', type: 'text', default: 'A', max: 8 },
    ],
    presets: [
      { label: 'Goes deep first', values: { edges: 'A-B, B-C, C-D, D-E', start: 'C' } },
      { label: 'Two parts', values: { edges: 'A-B, C-D', start: 'A' } },
    ],
    legend: { active: 'current', frontier: 'on the call stack', visited: 'finished', removed: 'not reachable' },
    run({ edges, start }) {
      const g = build(edges, false), names = g.names, frames = [];
      const ctx = { names, edges, directed: false, weighted: false };
      if (!names.includes(start)) return twoFrames(ctx, `Start node ${start} is not in the graph, so there is nothing to visit.`, []);
      const visited = {}, order = [], stack = [], eh = {};
      const side = () => [{ label: 'Call stack (top last)', items: stack.slice() }, { label: 'Visit order', items: order.slice() }];
      const snap = (line, note) => {
        const hl = {};
        names.forEach((n) => { if (visited[n]) hl[n] = 'visited'; });
        stack.forEach((n) => { hl[n] = 'frontier'; });
        if (stack.length) hl[stack[stack.length - 1]] = 'active';
        frames.push(gframe(ctx, line, note, hl, eh, {}, { side: side() }));
      };
      const visit = (u, from) => {
        visited[u] = true; order.push(u); stack.push(u);
        if (from != null) eh[H.ek(from, u, false)] = 'path';
        snap(1, from == null ? `Start at ${u}: mark it visited and add it to the visit order.` : `${u} is new: mark it visited, add it to the order, and go deeper.`);
        for (const [v] of g.adj[u]) {
          snap(2, `Next neighbour of ${u} is ${v}.`);
          if (visited[v]) snap(3, `${v} is already visited, so skip it.`);
          else visit(v, u);
        }
        snap(4, from == null ? `${u} has no unvisited neighbours left, so the search is complete.` : `${u} has no unvisited neighbours left: go back to ${from}.`);
        stack.pop();
      };
      snap(0, `Call visit(${start}) from the start node. Neighbours are always tried in alphabetical order.`);
      visit(start, null);
      const end = gframe(ctx, 5, `Done: ${order.length} of ${names.length} nodes were reached from ${start}.` + (order.length < names.length ? ' Unreached nodes are not connected to the start.' : ''), {}, eh, {}, { side: side() });
      names.forEach((n) => { end.nodeHl[n] = visited[n] ? 'visited' : 'removed'; });
      frames.push(end);
      return { frames, result: order.slice() };
    },
    gen(r) { const e = randomGraph(r, wUnit, true); return { edges: e, start: e[0][0] }; },
    tests: [
      { input: { edges: [['A', 'B', 1], ['A', 'C', 1], ['B', 'D', 1], ['C', 'D', 1], ['C', 'E', 1]], start: 'A' }, expect: ['A', 'B', 'D', 'C', 'E'] },
      { input: { edges: [['C', 'D', 1], ['A', 'B', 1]], start: 'C' }, expect: ['C', 'D'] },
      { input: { edges: [['A', 'A', 1], ['A', 'B', 1]], start: 'A' }, expect: ['A', 'B'] },
      { input: { edges: [['A', 'B', 1]], start: 'Z' }, expect: [] },
    ],
  });

  /* ---------- 2. Connected components ---------- */
  A.add({
    id: 'connected-components', name: 'Connected components', domain: 'dsa', skill: 'dsa.graphs', view: 'graph', family: 'Connectivity',
    summary: 'Find the groups of nodes linked to each other by some path. Scan the nodes in alphabetical order. When a node has no label yet, it starts a new component, and a depth-first walk labels everything it can reach with the same number. Two nodes share a label exactly when a path joins them. Use it to count separate islands in a network, or to check that a graph is all one piece.',
    complexity: [['Time', 'O(V + E)'], ['Extra space', 'O(V)'], ['Result', 'one sorted list per component, in order of each first node']],
    code: [
      'count = 0; no node has a label yet',
      'for each node s, in alphabetical order:',
      '  if s has no label: count = count + 1; explore(s)',
      'explore(u): label u with count',
      '  for each neighbour v of u, in alphabetical order:',
      '    if v has no label: explore(v)',
      'done: nodes with the same label form one connected component',
    ],
    inputs: [
      { key: 'edges', label: 'Edges (A-B, comma separated; undirected)', type: 'edges', default: 'A-B, B-C, D-E, F-G, G-H, H-F', max: 30 },
    ],
    presets: [
      { label: 'Three parts', values: { edges: 'A-B, C-D, E-F, F-G' } },
      { label: 'Self-loop alone', values: { edges: 'A-A, B-C' } },
    ],
    legend: { active: 'current', visited: 'labelled' },
    run({ edges }) {
      const g = build(edges, false), names = g.names, frames = [];
      const ctx = { names, edges, directed: false, weighted: false };
      const comp = {};
      let count = 0;
      const snap = (line, note, cur) => {
        const hl = {}, lab = {};
        names.forEach((n) => { if (comp[n] != null) { hl[n] = 'visited'; lab[n] = 'C' + comp[n]; } });
        if (cur != null) hl[cur] = 'active';
        frames.push(gframe(ctx, line, note, hl, {}, lab));
      };
      const explore = (u) => {
        comp[u] = count;
        snap(3, `Label ${u} with component ${count}.`, u);
        for (const [v] of g.adj[u]) {
          snap(4, `Next neighbour of ${u} is ${v}.`, u);
          if (comp[v] == null) explore(v);
          else snap(5, `${v} already has a label, so skip it.`, u);
        }
      };
      snap(0, 'Start with no labels. Each new label marks one connected component.', null);
      for (const s of names) {
        if (comp[s] != null) continue;
        count += 1;
        snap(2, `${s} has no label yet, so it starts component ${count}.`, s);
        explore(s);
      }
      snap(6, `Done: ${count} connected component(s).`, null);
      const out = [];
      for (let k = 1; k <= count; k++) out.push(names.filter((n) => comp[n] === k));
      return { frames, result: out };
    },
    gen(r) { return { edges: randomGraph(r, wUnit, false) }; },
    tests: [
      { input: { edges: [['A', 'B', 1], ['B', 'C', 1], ['D', 'E', 1]] }, expect: [['A', 'B', 'C'], ['D', 'E']] },
      { input: { edges: [] }, expect: [] },
      { input: { edges: [['A', 'A', 1], ['B', 'C', 1]] }, expect: [['A'], ['B', 'C']] },
      { input: { edges: [['A', 'B', 1], ['C', 'D', 1], ['B', 'C', 1]] }, expect: [['A', 'B', 'C', 'D']] },
    ],
  });

  /* ---------- 3. Bipartite check ---------- */
  A.add({
    id: 'bipartite-check', name: 'Bipartite check (two-colouring)', domain: 'dsa', skill: 'dsa.graphs', view: 'graph', family: 'Two-colouring',
    summary: 'A graph is bipartite when its nodes can be split into two sides so that every edge joins the two sides. Equivalently, colour the nodes with two colours so that no edge has the same colour at both ends. Colour each component with a breadth-first walk: a newly found node gets the opposite colour of the node it was found from. If an edge joins two nodes that already share a colour, the graph has an odd cycle and cannot be split. Bipartite graphs model matchings, such as jobs and workers.',
    complexity: [['Time', 'O(V + E)'], ['Extra space', 'O(V)'], ['Result', 'the two colour classes, each sorted; start colour is 0 in every component']],
    code: [
      'colour every node "none"',
      'for each node s, in alphabetical order:',
      '  if s is uncoloured: colour s 0; queue = [s]',
      '  while the queue is not empty: u = pop the front',
      '    for each neighbour v of u, in alphabetical order:',
      '      if v is uncoloured: colour v the opposite of u; push v',
      '      else if v has the same colour as u: conflict, stop',
      'done: the two colour classes are the two sides',
    ],
    inputs: [
      { key: 'edges', label: 'Edges (A-B, comma separated; undirected)', type: 'edges', default: 'A-B, B-C, C-D, D-E', max: 30 },
    ],
    presets: [
      { label: 'Odd cycle (triangle)', values: { edges: 'A-B, B-C, C-A' } },
      { label: 'Even cycle (square)', values: { edges: 'A-B, B-C, C-D, D-A' } },
    ],
    legend: { low: 'colour 0', high: 'colour 1', active: 'current', miss: 'conflict edge' },
    run({ edges }) {
      const g = build(edges, false), names = g.names, frames = [];
      const ctx = { names, edges, directed: false, weighted: false };
      const colour = {};
      const snap = (line, note, cur, bad) => {
        const hl = {}, lab = {}, eh = {};
        names.forEach((n) => { if (colour[n] != null) { hl[n] = colour[n] === 0 ? 'low' : 'high'; lab[n] = String(colour[n]); } });
        if (cur != null) hl[cur] = 'active';
        if (bad) eh[H.ek(bad[0], bad[1], false)] = 'miss';
        frames.push(gframe(ctx, line, note, hl, eh, lab));
      };
      let bad = null;
      snap(0, 'Try to colour every node 0 or 1 so that no edge joins two nodes of the same colour.', null);
      outer: for (const s of names) {
        if (colour[s] != null) continue;
        colour[s] = 0;
        const queue = [s];
        snap(2, `${s} is uncoloured: give it colour 0 and start a queue with it.`, s);
        while (queue.length) {
          const u = queue.shift();
          snap(3, `Take ${u} from the front of the queue.`, u);
          for (const [v] of g.adj[u]) {
            if (colour[v] == null) {
              colour[v] = 1 - colour[u];
              queue.push(v);
              snap(5, `${v} is uncoloured: give it colour ${colour[v]}, the opposite of ${u}.`, u);
            } else if (colour[v] === colour[u]) {
              bad = [u, v];
              snap(6, `${u} and ${v} are neighbours with the same colour ${colour[u]}. No two-colouring exists, so the graph is not bipartite.`, u, bad);
              break outer;
            } else {
              snap(4, `Neighbour ${v} of ${u} already has the other colour: fine.`, u);
            }
          }
        }
      }
      if (bad) return { frames, result: { bipartite: false, colour0: null, colour1: null } };
      snap(7, 'Done: every edge joins colour 0 to colour 1, so the two colour classes are the two sides.', null);
      return { frames, result: { bipartite: true, colour0: names.filter((n) => colour[n] === 0), colour1: names.filter((n) => colour[n] === 1) } };
    },
    gen(r) { return { edges: randomGraph(r, wUnit, true) }; },
    tests: [
      { input: { edges: [['A', 'B', 1], ['B', 'C', 1], ['C', 'D', 1], ['D', 'A', 1]] }, expect: { bipartite: true, colour0: ['A', 'C'], colour1: ['B', 'D'] } },
      { input: { edges: [['A', 'B', 1], ['B', 'C', 1], ['C', 'A', 1]] }, expect: { bipartite: false, colour0: null, colour1: null } },
      { input: { edges: [] }, expect: { bipartite: true, colour0: [], colour1: [] } },
      { input: { edges: [['A', 'A', 1]] }, expect: { bipartite: false, colour0: null, colour1: null } },
    ],
  });

  /* ---------- 4. Cycle detection in a directed graph ---------- */
  A.add({
    id: 'cycle-directed', name: 'Cycle detection in a directed graph (three colours)', domain: 'dsa', skill: 'dsa.graphs', view: 'graph', family: 'Cycles',
    summary: 'A directed cycle is a loop you can follow along the arrows. Run a depth-first search and colour each node white (not seen yet), grey (on the current path) or black (finished). An edge that points to a grey node closes a loop, because that node is still on the path we are walking. If the whole search finishes without meeting such an edge, the directed graph has no cycle. Cycles matter for scheduling, because a task cannot have to finish before itself.',
    complexity: [['Time', 'O(V + E)'], ['Extra space', 'O(V) for the colours and the path'], ['Result', 'the first cycle found, as a closed list of nodes']],
    code: [
      'colour every node white',
      'for each node s, in alphabetical order, if s is white: explore(s)',
      'explore(u): colour u grey and push it on the path',
      '  for each out-edge u to v, in alphabetical order:',
      '    if v is grey: cycle found (back edge u to v); stop',
      '    if v is white: explore(v)',
      '    else skip v (it is black)',
      'u has no more out-edges: colour u black, pop it, return',
    ],
    inputs: [
      { key: 'edges', label: 'Directed edges (A-B means A to B)', type: 'edges', default: 'A-B, B-C, C-D, D-B, A-E', max: 30 },
    ],
    presets: [
      { label: 'Back edge closes a loop', values: { edges: 'A-B, B-C, C-A' } },
      { label: 'Diamond, no loop', values: { edges: 'A-B, A-C, B-D, C-D' } },
    ],
    legend: { frontier: 'grey (on path)', visited: 'black (finished)', active: 'current', miss: 'back edge' },
    run({ edges }) {
      const g = build(edges, true), names = g.names, frames = [];
      const ctx = { names, edges, directed: true, weighted: false };
      const colour = {}, stack = [];
      names.forEach((n) => { colour[n] = 'white'; });
      let cycle = null;
      const snap = (line, note, cur, back) => {
        const hl = {}, eh = {};
        names.forEach((n) => {
          if (colour[n] === 'grey') hl[n] = 'frontier';
          else if (colour[n] === 'black') hl[n] = 'visited';
        });
        if (cur != null) hl[cur] = 'active';
        if (back) eh[H.ek(back[0], back[1], true)] = 'miss';
        frames.push(gframe(ctx, line, note, hl, eh, {}, { side: [{ label: 'Current path', items: stack.slice() }] }));
      };
      const explore = (u) => {
        colour[u] = 'grey';
        stack.push(u);
        snap(2, `Enter ${u} and colour it grey, because it is on the current path.`, u);
        for (const [v] of g.adj[u]) {
          if (cycle) return;
          if (colour[v] === 'grey') {
            cycle = stack.slice(stack.indexOf(v)).concat([v]);
            snap(4, `${u} to ${v} points back to ${v}, which is still on the path. That is a cycle: ${cycle.join(' to ')}.`, u, [u, v]);
            return;
          }
          if (colour[v] === 'white') explore(v);
          else snap(6, `${v} is black (finished), so skip the edge ${u} to ${v}.`, u);
        }
        if (cycle) return;
        colour[u] = 'black';
        stack.pop();
        snap(7, `${u} has no more out-edges to follow: colour it black and return.`, null);
      };
      snap(0, 'Every node starts white (not seen). Grey means on the current path; black means finished.', null);
      for (const s of names) {
        if (cycle) break;
        if (colour[s] === 'white') explore(s);
      }
      if (cycle) return { frames, result: { cyclic: true, cycle } };
      snap(7, 'Done: no back edge was found, so the graph has no cycle.', null);
      return { frames, result: { cyclic: false, cycle: null } };
    },
    gen(r) { return { edges: randomGraph(r, wUnit, false) }; },
    tests: [
      { input: { edges: [['A', 'B', 1], ['B', 'C', 1], ['C', 'A', 1]] }, expect: { cyclic: true, cycle: ['A', 'B', 'C', 'A'] } },
      { input: { edges: [['A', 'B', 1], ['A', 'C', 1], ['B', 'D', 1], ['C', 'D', 1]] }, expect: { cyclic: false, cycle: null } },
      { input: { edges: [] }, expect: { cyclic: false, cycle: null } },
      { input: { edges: [['A', 'A', 1]] }, expect: { cyclic: true, cycle: ['A', 'A'] } },
    ],
  });

  /* ---------- 5. Topological sort (Kahn) ---------- */
  A.add({
    id: 'topo-kahn', name: 'Topological sort (Kahn\'s algorithm)', domain: 'dsa', skill: 'dsa.graphs', view: 'graph', family: 'Topological order',
    summary: 'A topological order lists the nodes so that every edge points forward. That is the right order for tasks with prerequisites. Kahn\'s method counts the incoming edges of each node. It puts every node with no incoming edges in a queue, takes one out, adds it to the order, and removes its outgoing edges, which may leave new nodes with no incoming edges. If every node gets placed, the order is valid. If some nodes never reach zero incoming edges, a cycle blocks them and no order exists.',
    complexity: [['Time', 'O(V + E)'], ['Extra space', 'O(V)'], ['Cycle', 'found when fewer nodes are placed than exist']],
    code: [
      'indeg[v] = number of edges into v, for every node v',
      'queue = all nodes with indeg 0, in alphabetical order',
      'while the queue is not empty:',
      '  u = pop the front; add u to the order',
      '  for each out-neighbour v of u, in alphabetical order:',
      '    indeg[v] = indeg[v] - 1; if it is 0: push v to the back',
      'done: a full order is valid; if some node is missing, there is a cycle',
    ],
    inputs: [
      { key: 'edges', label: 'Directed edges (A-B means A before B)', type: 'edges', default: 'A-C, B-C, C-D, C-E, E-F', max: 30 },
    ],
    presets: [
      { label: 'Course prerequisites', values: { edges: 'Math-Algo, Prog-Algo, Algo-Ai, Math-Stat' } },
      { label: 'A cycle blocks it', values: { edges: 'A-B, B-C, C-A' } },
    ],
    legend: { visited: 'placed in order', frontier: 'in queue', active: 'current' },
    run({ edges }) {
      const g = build(edges, true), names = g.names, frames = [];
      const ctx = { names, edges, directed: true, weighted: false };
      const indeg = {}, order = [], queue = [];
      names.forEach((n) => { indeg[n] = 0; });
      edges.forEach(([, v]) => { indeg[v] += 1; });
      const snap = (line, note, cur) => {
        const hl = {}, lab = {};
        names.forEach((n) => {
          lab[n] = 'in=' + indeg[n];
          if (order.includes(n)) hl[n] = 'visited';
          else if (queue.includes(n)) hl[n] = 'frontier';
        });
        if (cur != null) hl[cur] = 'active';
        frames.push(gframe(ctx, line, note, hl, {}, lab, {
          side: [{ label: 'Queue (front first)', items: queue.slice() }, { label: 'Order so far', items: order.slice() }],
        }));
      };
      snap(0, 'Count the incoming edges of every node. The label on each node is that count.', null);
      names.forEach((n) => { if (indeg[n] === 0) queue.push(n); });
      snap(1, names.length === 0 ? 'There are no nodes, so the order is empty.'
        : queue.length ? `Nodes with no incoming edges go in the queue, in alphabetical order: ${queue.join(', ')}.`
        : 'Every node has an incoming edge, so no node can start the order.', null);
      while (queue.length) {
        const u = queue.shift();
        order.push(u);
        snap(3, `Take ${u} from the front and add it to the order.`, u);
        for (const [v] of g.adj[u]) {
          indeg[v] -= 1;
          if (indeg[v] === 0) {
            queue.push(v);
            snap(5, `${v} has no incoming edges left, so add it to the back of the queue.`, u);
          } else {
            snap(5, `Remove the edge ${u} to ${v}: ${v} still has ${indeg[v]} incoming edge(s).`, u);
          }
        }
      }
      const ok = order.length === names.length;
      snap(6, ok ? 'Done: every node is in the order, so this is a valid topological order.'
        : `Done: only ${order.length} of ${names.length} nodes were placed. The rest are blocked by a cycle, so there is no order.`, null);
      return { frames, result: ok ? order : null };
    },
    gen(r) { return { edges: randomGraph(r, wUnit, true) }; },
    tests: [
      { input: { edges: [['A', 'B', 1], ['A', 'C', 1], ['B', 'D', 1], ['C', 'D', 1]] }, expect: ['A', 'B', 'C', 'D'] },
      { input: { edges: [['B', 'A', 1], ['C', 'A', 1]] }, expect: ['B', 'C', 'A'] },
      { input: { edges: [['A', 'B', 1], ['B', 'A', 1]] }, expect: null },
      { input: { edges: [] }, expect: [] },
    ],
  });

  /* ---------- 6. Topological sort (DFS finish order) ---------- */
  A.add({
    id: 'topo-dfs', name: 'Topological sort (DFS finish order)', domain: 'dsa', skill: 'dsa.graphs', view: 'graph', family: 'Topological order',
    summary: 'The same goal as Kahn\'s method, reached with depth-first search. A node joins the finish list only after every node reachable from it has finished. Reversing that list gives a topological order, because each node comes before the nodes it points to. A grey node met during the search means a cycle, and then no order exists. Use this method when you already run a depth-first search.',
    complexity: [['Time', 'O(V + E)'], ['Extra space', 'O(V)'], ['Cycle', 'detected by meeting a grey node; result is null']],
    code: [
      'finish = empty list; every node is white',
      'for each node s, in alphabetical order, if s is white: visit(s)',
      'visit(u): colour u grey',
      '  for each out-neighbour v of u, in alphabetical order:',
      '    if v is grey: cycle found, no order exists; stop',
      '    if v is white: visit(v)',
      '    else skip v (it is black)',
      'done: colour u black, append u to finish; the order is finish reversed',
    ],
    inputs: [
      { key: 'edges', label: 'Directed edges (A-B means A before B)', type: 'edges', default: 'A-B, A-C, B-D, C-D, D-E', max: 30 },
    ],
    presets: [
      { label: 'Diamond', values: { edges: 'A-B, A-C, B-D, C-D' } },
      { label: 'A cycle', values: { edges: 'A-B, B-A' } },
    ],
    legend: { frontier: 'grey (on path)', visited: 'black (finished)', active: 'current', miss: 'back edge' },
    run({ edges }) {
      const g = build(edges, true), names = g.names, frames = [];
      const ctx = { names, edges, directed: true, weighted: false };
      const colour = {}, finish = [];
      names.forEach((n) => { colour[n] = 'white'; });
      let cycle = false;
      const snap = (line, note, cur, back) => {
        const hl = {}, eh = {};
        names.forEach((n) => {
          if (colour[n] === 'grey') hl[n] = 'frontier';
          else if (colour[n] === 'black') hl[n] = 'visited';
        });
        if (cur != null) hl[cur] = 'active';
        if (back) eh[H.ek(back[0], back[1], true)] = 'miss';
        frames.push(gframe(ctx, line, note, hl, eh, {}, { side: [{ label: 'Finish list', items: finish.slice() }] }));
      };
      const visit = (u) => {
        colour[u] = 'grey';
        snap(2, `Enter ${u} and colour it grey.`, u);
        for (const [v] of g.adj[u]) {
          if (cycle) return;
          if (colour[v] === 'grey') {
            cycle = true;
            snap(4, `${u} to ${v} points to ${v}, which is still on the path. That is a cycle, so no topological order exists.`, u, [u, v]);
            return;
          }
          if (colour[v] === 'white') visit(v);
          else snap(6, `${v} is black (finished), so skip the edge ${u} to ${v}.`, u);
        }
        if (cycle) return;
        colour[u] = 'black';
        finish.push(u);
        snap(7, `${u} is finished: colour it black and add it to the finish list.`, null);
      };
      snap(0, 'The finish list starts empty and every node is white.', null);
      for (const s of names) {
        if (cycle) break;
        if (colour[s] === 'white') visit(s);
      }
      if (cycle) return { frames, result: null };
      const order = finish.slice().reverse();
      snap(7, `Done: reverse the finish list to get the order ${order.join(', ')}.`, null);
      return { frames, result: order };
    },
    gen(r) { return { edges: randomGraph(r, wUnit, true) }; },
    tests: [
      { input: { edges: [['A', 'B', 1], ['A', 'C', 1], ['B', 'D', 1], ['C', 'D', 1]] }, expect: ['A', 'C', 'B', 'D'] },
      { input: { edges: [['B', 'A', 1], ['C', 'A', 1]] }, expect: ['C', 'B', 'A'] },
      { input: { edges: [['A', 'B', 1], ['B', 'A', 1]] }, expect: null },
      { input: { edges: [] }, expect: [] },
    ],
  });

  /* ---------- 7. Dijkstra ---------- */
  A.add({
    id: 'dijkstra', name: 'Dijkstra\'s shortest paths', domain: 'dsa', skill: 'dsa.graphs', view: 'graph', family: 'Shortest paths',
    summary: 'Finds the shortest distance from one start node to every node that can be reached. It needs every edge weight to be 0 or more (this lab uses whole numbers). Every node starts with an unknown distance, except the start, which is 0. Repeatedly take the unsettled node, meaning one whose distance is not yet final, with the smallest known distance. Its distance can no longer get smaller, so it is now settled and final. Then try to shorten each neighbour by going through it. Negative weights need Bellman-Ford instead.',
    complexity: [['Time', 'O(V² + E) with the plain scan this lab uses; O((V + E) log V) with a binary heap'], ['Extra space', 'O(V)'], ['Requires', 'weights of 0 or more']],
    code: [
      'd[start] = 0; every other node has an unknown distance',
      'repeat:',
      '  u = the unsettled node with the smallest known d (ties: alphabetical)',
      '  if there is no such u: stop',
      '  settle u (its d is final)',
      '  for each neighbour v of u, in alphabetical order:',
      '    if v is unsettled and d[u] + w < d[v]: set d[v] = d[u] + w; prev[v] = u',
      'done: d holds the shortest distance to every reachable node',
    ],
    inputs: [
      { key: 'edges', label: 'Edges (A-B 4: weight optional, default 1)', type: 'edges', default: 'A-B 4, A-C 2, B-C 1, B-D 5, C-D 8, D-E 3', max: 30 },
      { key: 'start', label: 'Start node', type: 'text', default: 'A', max: 8 },
    ],
    presets: [
      { label: 'Detour is shorter', values: { edges: 'A-B 10, A-C 3, C-B 4', start: 'A' } },
      { label: 'Unreachable node', values: { edges: 'A-B 2, C-D 5', start: 'A' } },
    ],
    legend: { visited: 'settled (final)', frontier: 'known, not final', active: 'current', removed: 'unreachable' },
    run({ edges, start }) {
      const g = build(edges, false), names = g.names, frames = [];
      const ctx = { names, edges, directed: false, weighted: true };
      if (edges.some(([, , w]) => !Number.isInteger(w) || w < 0)) {
        return twoFrames(ctx, 'Dijkstra needs whole-number weights of 0 or more. Use Bellman-Ford for negative weights.', null);
      }
      if (!names.includes(start)) return twoFrames(ctx, `Start node ${start} is not in the graph.`, {});
      const dist = {}, prev = {}, settled = {}, order = [];
      dist[start] = 0;
      const snap = (line, note, cur, done) => {
        const hl = {}, eh = {}, lab = {};
        names.forEach((n) => {
          if (settled[n]) hl[n] = 'visited';
          else if (dist[n] != null) hl[n] = 'frontier';
          else if (done) hl[n] = 'removed';
          if (dist[n] != null) lab[n] = 'd=' + dist[n];
          if (prev[n] != null) eh[H.ek(prev[n], n, false)] = 'path';
        });
        if (cur != null) hl[cur] = 'active';
        frames.push(gframe(ctx, line, note, hl, eh, lab, {
          side: [{ label: 'Settled (final)', items: order.map((n) => `${n}=${dist[n]}`) }],
        }));
      };
      snap(0, `Set d(${start}) = 0. Every other node starts with an unknown distance.`, null);
      for (;;) {
        let u = null;
        names.forEach((n) => { if (dist[n] != null && !settled[n] && (u === null || dist[n] < dist[u])) u = n; });
        if (u === null) break;
        settled[u] = true;
        order.push(u);
        snap(2, `${u} has the smallest distance among unsettled nodes, ${dist[u]}, so that distance is final. Settle it.`, u);
        for (const [v, w] of g.adj[u]) {
          if (settled[v]) continue;
          const cand = dist[u] + w;
          if (dist[v] == null || cand < dist[v]) {
            dist[v] = cand;
            prev[v] = u;
            snap(6, `${u} to ${v} costs ${w}: ${dist[u]} + ${w} = ${cand}, which is better, so d(${v}) = ${cand}.`, u);
          } else {
            snap(6, `${u} to ${v} costs ${w}: ${dist[u]} + ${w} = ${cand}, which is not better than ${dist[v]}.`, u);
          }
        }
      }
      snap(7, `Done: ${order.length} node(s) have a final distance from ${start}.`, null, true);
      const res = {};
      names.forEach((n) => { if (dist[n] != null) res[n] = dist[n]; });
      return { frames, result: res };
    },
    gen(r) { return { edges: randomGraph(r, wSmall, true), start: 'A' }; },
    tests: [
      { input: { edges: [['A', 'B', 4], ['A', 'C', 2], ['C', 'B', 1], ['B', 'D', 5]], start: 'A' }, expect: { A: 0, B: 3, C: 2, D: 8 } },
      { input: { edges: [['A', 'B', 7], ['C', 'D', 1]], start: 'A' }, expect: { A: 0, B: 7 } },
      { input: { edges: [['A', 'B', 0]], start: 'A' }, expect: { A: 0, B: 0 } },
      { input: { edges: [['A', 'B', 1]], start: 'Z' }, expect: {} },
    ],
  });

  /* ---------- 8. Bellman-Ford ---------- */
  A.add({
    id: 'bellman-ford', name: 'Bellman-Ford (with negative-cycle check)', domain: 'dsa', skill: 'dsa.graphs', view: 'graph', family: 'Shortest paths',
    summary: 'Shortest paths when some edges may have negative weights. Relax every edge: for an edge from u to v, check whether going through u gives v a shorter distance, and if so keep the shorter one. Repeat the pass round after round. A shortest path has at most V - 1 edges, so after V - 1 rounds every distance is final if no negative cycle is reachable. One more pass that still improves a distance proves a negative cycle is reachable from the start, and then shortest paths are not defined. It is slower than Dijkstra but handles negative weights.',
    complexity: [['Time', 'O(V × E)'], ['Extra space', 'O(V)'], ['Early exit', 'stops once a round changes nothing']],
    code: [
      'd[start] = 0; every other d is infinite',
      'repeat V - 1 times:',
      '  for each edge u to v with weight w, in the order given:',
      '    if d[u] is finite and d[u] + w < d[v]: d[v] = d[u] + w',
      'check: for each edge u to v with weight w:',
      '  if d[u] is finite and d[u] + w < d[v]: negative cycle reachable',
      'done: d holds the shortest distances, or a negative cycle was reported',
    ],
    inputs: [
      { key: 'edges', label: 'Directed edges (A-B 4 means A to B, weight 4)', type: 'edges', default: 'A-B 6, A-C 7, B-C 8, B-D 5, B-E -4, C-D -3, D-B -2, E-D 9', max: 30 },
      { key: 'start', label: 'Start node', type: 'text', default: 'A', max: 8 },
    ],
    presets: [
      { label: 'Negative edge, no cycle', values: { edges: 'A-B 4, A-C 5, B-C -2', start: 'A' } },
      { label: 'Negative cycle', values: { edges: 'A-B 1, B-A -3', start: 'A' } },
    ],
    legend: { frontier: 'known distance', active: 'tail u', compare: 'head v' },
    run({ edges, start }) {
      const names = H.nodesOf(edges), frames = [];
      const ctx = { names, edges, directed: true, weighted: true };
      if (edges.some(([, , w]) => !Number.isInteger(w))) return twoFrames(ctx, 'Bellman-Ford needs whole-number weights. Negative weights are fine.', null);
      if (!names.includes(start)) return twoFrames(ctx, `Start node ${start} is not in the graph.`, { negativeCycle: false, dist: {} });
      const dist = {}, V = names.length;
      dist[start] = 0;
      const snap = (line, note, u, v) => {
        const hl = {}, lab = {}, eh = {};
        names.forEach((n) => { if (dist[n] != null) { hl[n] = 'frontier'; lab[n] = 'd=' + dist[n]; } });
        if (u != null) hl[u] = 'active';
        if (v != null) hl[v] = 'compare';
        if (u != null && v != null) eh[H.ek(u, v, true)] = 'compare';
        frames.push(gframe(ctx, line, note, hl, eh, lab));
      };
      snap(0, `Set d(${start}) = 0 and every other distance to infinity. Then relax the edges up to ${V - 1} round(s).`, null);
      for (let round = 1; round <= V - 1; round++) {
        let changed = false;
        snap(1, `Round ${round}: go through the edges in the order given.`, null);
        for (const [u, v, w] of edges) {
          if (dist[u] == null) {
            snap(3, `${u} to ${v}: ${u} is still infinite, so there is nothing to pass on.`, u, v);
            continue;
          }
          const cand = dist[u] + w;
          if (dist[v] == null || cand < dist[v]) {
            dist[v] = cand;
            changed = true;
            snap(3, `${u} to ${v}, weight ${w}: ${dist[u]} + ${w} = ${cand}, which is better. Update d(${v}).`, u, v);
          } else {
            snap(3, `${u} to ${v}, weight ${w}: ${cand} is not better than ${dist[v]}.`, u, v);
          }
        }
        if (!changed) {
          snap(1, `Round ${round} changed nothing, so the distances are final. Stop early.`, null);
          break;
        }
      }
      snap(4, 'Check pass: try every edge once more. If one still improves a finite distance, a negative cycle is reachable.', null);
      let bad = null;
      for (const [u, v, w] of edges) {
        if (dist[u] == null) continue;
        const cand = dist[u] + w;
        if (dist[v] == null || cand < dist[v]) {
          bad = [u, v];
          snap(5, `${u} to ${v} still improves ${v}: a negative cycle is reachable from ${start}.`, u, v);
          break;
        }
      }
      if (bad) return { frames, result: { negativeCycle: true, dist: null } };
      snap(6, `Done: no edge improves anything, so no negative cycle is reachable from ${start}.`, null);
      const res = {};
      names.forEach((n) => { if (dist[n] != null) res[n] = dist[n]; });
      return { frames, result: { negativeCycle: false, dist: res } };
    },
    gen(r) { return { edges: randomGraph(r, wSigned, true), start: 'A' }; },
    tests: [
      { input: { edges: [['A', 'B', 4], ['A', 'C', 5], ['B', 'C', -2]], start: 'A' }, expect: { negativeCycle: false, dist: { A: 0, B: 4, C: 2 } } },
      { input: { edges: [['A', 'B', 1], ['B', 'A', -3]], start: 'A' }, expect: { negativeCycle: true, dist: null } },
      { input: { edges: [['A', 'B', 2], ['C', 'D', -1], ['D', 'C', -1]], start: 'A' }, expect: { negativeCycle: false, dist: { A: 0, B: 2 } } },
      { input: { edges: [['A', 'B', 1]], start: 'Z' }, expect: { negativeCycle: false, dist: {} } },
    ],
  });

  /* ---------- 9. Floyd-Warshall ---------- */
  A.add({
    id: 'floyd-warshall', name: 'Floyd-Warshall all-pairs shortest paths', domain: 'dsa', skill: 'dsa.graphs', view: 'table', family: 'Shortest paths',
    summary: 'Finds the shortest distance between every pair of nodes at once. Start with the direct edge weights, 0 on the diagonal, and infinity where there is no edge. Then, for each node k in turn, check whether going from i to k and then from k to j is cheaper than the current i to j distance, and keep the cheaper value. After every k has been tried, each table entry is a shortest distance. The method is short to write and costs O(V³) time, which suits small graphs.',
    complexity: [['Time', 'O(V³)'], ['Extra space', 'O(V²) for the distance table'], ['Lab limit', 'weights of 0 or more; the method itself also allows negative weights when there is no negative cycle']],
    code: [
      'nodes sorted alphabetically; d[i][i] = 0; d[i][j] = least edge weight i to j, else infinity',
      'for each k (the middle node):',
      '  for each row i and column j:',
      '    if d[i][k] + d[k][j] < d[i][j]: d[i][j] = d[i][k] + d[k][j]',
      'done: d[i][j] is the shortest distance from i to j; infinity means unreachable',
    ],
    inputs: [
      { key: 'edges', label: 'Directed edges (A-B 2 means A to B, weight 2)', type: 'edges', default: 'A-B 2, A-C 5, B-C 1, B-D 6, C-D 2, D-E 1', max: 30 },
    ],
    presets: [
      { label: 'Shortcut through B', values: { edges: 'A-B 3, B-C 4, A-C 9' } },
      { label: 'Unreachable pairs', values: { edges: 'A-B 1, C-B 2' } },
    ],
    legend: { pivot: 'middle node k', write: 'updated cell', compare: 'cells used' },
    run({ edges }) {
      const names = H.nodesOf(edges), n = names.length, frames = [];
      const cols = names.slice(), corner = 'from \\ to';
      if (edges.some(([, , w]) => !Number.isInteger(w) || w < 0)) {
        const note = 'Floyd-Warshall here needs whole-number weights of 0 or more.';
        const f = { line: -1, view: 'table', cols: ['info'], rows: [['-']], hl: {} };
        return { frames: [Object.assign({ note }, f), Object.assign({ note: 'There is no answer for this input.' }, f)], result: null };
      }
      const idx = {};
      names.forEach((x, i) => { idx[x] = i; });
      const d = Array.from({ length: n }, (_, i) => Array.from({ length: n }, (__, j) => (i === j ? 0 : null)));
      edges.forEach(([u, v, w]) => {
        const i = idx[u], j = idx[v];
        if (d[i][j] == null || w < d[i][j]) d[i][j] = w;
      });
      const show = (x) => (x == null ? '∞' : x);
      const view = (line, note, hl) => {
        frames.push({ line, note, view: 'table', cols, rows: d.map((row) => row.map(show)), rowLabels: names.slice(), corner, hl: Object.assign({}, hl || {}) });
      };
      view(0, 'Start with the direct edges: 0 on the diagonal, the cheapest direct edge where one exists, and ∞ elsewhere.');
      for (let k = 0; k < n; k++) {
        const pivot = {};
        for (let t = 0; t < n; t++) { pivot[`${t},${k}`] = 'pivot'; pivot[`${k},${t}`] = 'pivot'; }
        view(1, `Allow paths through ${names[k]}, which is now the middle node. Its row and column are highlighted.`, pivot);
        for (let i = 0; i < n; i++) {
          for (let j = 0; j < n; j++) {
            const a = d[i][k], b = d[k][j];
            if (a == null || b == null) continue;
            const cand = a + b;
            if (d[i][j] == null || cand < d[i][j]) {
              const old = d[i][j];
              d[i][j] = cand;
              view(3, `${names[i]} to ${names[j]} through ${names[k]}: ${a} + ${b} = ${cand}, which beats ${old == null ? '∞' : old}. Update it.`,
                { [`${i},${j}`]: 'write', [`${i},${k}`]: 'compare', [`${k},${j}`]: 'compare' });
            }
          }
        }
      }
      view(4, 'Done: each cell holds the shortest distance from its row node to its column node. ∞ means unreachable.', {});
      return { frames, result: d.map((row) => row.slice()) };
    },
    gen(r) { return { edges: randomGraph(r, wSmall, false) }; },
    tests: [
      { input: { edges: [['A', 'B', 3], ['B', 'C', 4], ['A', 'C', 9]] }, expect: [[0, 3, 7], [null, 0, 4], [null, null, 0]] },
      { input: { edges: [] }, expect: [] },
      { input: { edges: [['A', 'A', 0]] }, expect: [[0]] },
      { input: { edges: [['A', 'B', 1], ['C', 'B', 2]] }, expect: [[0, 1, null], [null, 0, null], [null, 2, 0]] },
    ],
  });

  /* ---------- 10. A* on a grid ---------- */
  A.add({
    id: 'astar-grid', name: 'A* search on a grid', domain: 'dsa', skill: 'dsa.graphs', view: 'grid', family: 'Grid shortest paths',
    summary: 'Finds the shortest route on a grid from S to G, moving down, left, right or up, never through walls. A* is Dijkstra with a guess: each cell gets f = g + h, where g is the cost so far and h estimates the cost still to go. Here h is the Manhattan distance, the rows apart plus the columns apart. On a four-way grid that never overestimates, so the first time G is chosen, the route is shortest. A good guess often means fewer cells are explored than plain Dijkstra would need.',
    complexity: [['Time, worst', 'O(N log N) with a heap, N = cells; this lab scans its open list, so it is slower'], ['Extra space', 'O(N)'], ['Shortest route', 'yes, because Manhattan distance never overestimates']],
    code: [
      'g[S] = 0; open = [S]; closed = empty',
      'while open is not empty:',
      '  u = open cell with the smallest f = g + h (ties: smaller h, then top-left)',
      '  if u is G: stop',
      '  move u from open to closed',
      '  for each neighbour v of u, in the order down, left, right, up:',
      '    if v is off the grid, a wall or closed: skip; if g[u] + 1 < g[v]: set g[v] and parent[v] = u; open v',
      'done: follow parent links back from G, or report no path',
    ],
    inputs: [
      { key: 'grid', label: 'Grid (S start, G goal, # wall, . open; rows separated by /)', type: 'text', default: 'S...#/.##.#/...#./.#.../...#G', max: 80 },
    ],
    presets: [
      { label: 'Wall with a gap', values: { grid: 'S.#/..#/#.G' } },
      { label: 'No route', values: { grid: 'S#G' } },
    ],
    legend: { active: 'current', frontier: 'open list', visited: 'closed', path: 'route' },
    run({ grid }) {
      const p = parseGrid(grid, true);
      if (p.error) return gridOops(p.error);
      const { w, h, cells, start, goal } = p;
      const rc = (i) => [Math.floor(i / w), i % w];
      const at = (i) => `(${Math.floor(i / w)}, ${i % w})`;
      const hOf = (i) => Math.abs(Math.floor(i / w) - Math.floor(goal / w)) + Math.abs((i % w) - (goal % w));
      const gCost = {}, parent = {}, closed = {}, frames = [];
      const fOf = (i) => gCost[i] + hOf(i);
      let open = [start];
      gCost[start] = 0;
      const frame = (line, note, cur, extra) => {
        const hl = {}, tx = {};
        Object.keys(closed).forEach((k) => { hl[k] = 'visited'; });
        open.forEach((i) => { hl[i] = 'frontier'; });
        Object.keys(gCost).forEach((k) => { if (cells[k] !== 'S' && cells[k] !== 'G') tx[k] = String(fOf(Number(k))); });
        if (cur != null) hl[cur] = 'active';
        Object.assign(hl, extra || {});
        frames.push({
          line, note, view: 'grid', w, h, cells: cells.slice(), hl, text: tx,
          side: [{ label: 'Open list (cell: f)', items: open.map((i) => `${at(i)}: ${fOf(i)}`) }],
        });
      };
      frame(0, `Start at S, ${at(start)}, with cost 0. The estimate h is the rows apart plus the columns apart from G.`, start);
      let found = false;
      while (open.length) {
        open.sort((a, b) => fOf(a) - fOf(b) || hOf(a) - hOf(b) || a - b);
        const u = open.shift();
        frame(2, `Pick ${at(u)}: f = ${gCost[u]} + ${hOf(u)} = ${fOf(u)}, the smallest in the open list.`, u);
        if (u === goal) {
          found = true;
          frame(3, `${at(u)} is G. Stop searching and rebuild the route.`, u);
          break;
        }
        closed[u] = true;
        const [r, c] = rc(u);
        for (const [name, dr, dc] of DIRS) {
          const nr = r + dr, nc = c + dc;
          if (nr < 0 || nc < 0 || nr >= h || nc >= w) continue;
          const v = nr * w + nc;
          if (cells[v] === '#' || closed[v]) continue;
          const cand = gCost[u] + 1;
          if (gCost[v] == null || cand < gCost[v]) {
            const isNew = gCost[v] == null;
            gCost[v] = cand;
            parent[v] = u;
            if (!open.includes(v)) open.push(v);
            frame(6, `${name} of ${at(u)} is ${at(v)}: ${isNew ? 'new' : 'a cheaper way'}, so g = ${cand} and f = ${fOf(v)}. Put it in the open list.`, u);
          }
        }
      }
      if (!found) {
        frame(7, 'The open list is empty and G was never reached, so there is no route.', null);
        return { frames, result: null };
      }
      const path = [];
      for (let x = goal; x !== undefined; x = parent[x]) path.push(x);
      path.reverse();
      const hl = {};
      path.forEach((i) => { hl[i] = 'path'; });
      frame(7, `Follow the parent links back from G and reverse them: ${path.length - 1} steps from S to G.`, null, hl);
      return { frames, result: { steps: path.length - 1, path: path.map((i) => rc(i)) } };
    },
    gen(r) { return { grid: gridGen(r, true) }; },
    tests: [
      { input: { grid: 'S.G' }, expect: { steps: 2, path: [[0, 0], [0, 1], [0, 2]] } },
      { input: { grid: 'S../.#./..G' }, expect: { steps: 4, path: [[0, 0], [0, 1], [0, 2], [1, 2], [2, 2]] } },
      { input: { grid: 'S#G' }, expect: null },
      { input: { grid: '.G' }, expect: null },
    ],
  });

  /* ---------- 11. Grid shortest path (BFS) ---------- */
  A.add({
    id: 'grid-bfs', name: 'Shortest path in a maze (grid BFS)', domain: 'dsa', skill: 'dsa.graphs', view: 'grid', family: 'Grid shortest paths',
    summary: 'Breadth-first search on a maze. Every move costs 1, so the search spreads in rings: first all cells one step from S, then all cells two steps away, and so on. A first-in, first-out queue keeps this order. Each cell remembers the cell it was first found from, so the route can be rebuilt backwards from G. The first time G is found, the route is a shortest one. The same grid run with A* can give a different route of the same length.',
    complexity: [['Time', 'O(N), N = cells'], ['Extra space', 'O(N) for the queue and parent links'], ['Shortest route', 'yes, every move costs 1']],
    code: [
      'mark S seen; queue = [S]; S has no parent',
      'while the queue is not empty:',
      '  u = pop the front of the queue',
      '  for each neighbour v of u, in the order down, left, right, up:',
      '    if v is open and not seen: mark v seen; parent[v] = u; push v to the back',
      '    if v is G: stop the search',
      'done: follow parent links back from G, or report no route',
    ],
    inputs: [
      { key: 'grid', label: 'Grid (S start, G goal, # wall, . open; rows separated by /)', type: 'text', default: 'S...#/.##.#/...#./.#.../...#G', max: 80 },
    ],
    presets: [
      { label: 'Wall with a gap', values: { grid: 'S.#/..#/#.G' } },
      { label: 'No route', values: { grid: 'S#G' } },
    ],
    legend: { active: 'current', frontier: 'in queue', visited: 'done', path: 'route' },
    run({ grid }) {
      const p = parseGrid(grid, true);
      if (p.error) return gridOops(p.error);
      const { w, h, cells, start, goal } = p;
      const rc = (i) => [Math.floor(i / w), i % w];
      const at = (i) => `(${Math.floor(i / w)}, ${i % w})`;
      const seen = {}, dist = {}, parent = {}, done = {}, frames = [];
      const queue = [start];
      seen[start] = true;
      dist[start] = 0;
      const frame = (line, note, cur, extra) => {
        const hl = {}, tx = {};
        Object.keys(done).forEach((k) => { hl[k] = 'visited'; });
        queue.forEach((i) => { hl[i] = 'frontier'; });
        Object.keys(dist).forEach((k) => { if (cells[k] !== 'S' && cells[k] !== 'G') tx[k] = String(dist[k]); });
        if (cur != null) hl[cur] = 'active';
        Object.assign(hl, extra || {});
        frames.push({
          line, note, view: 'grid', w, h, cells: cells.slice(), hl, text: tx,
          side: [{ label: 'Queue (front first)', items: queue.map((i) => at(i)) }],
        });
      };
      frame(0, `Start at S, ${at(start)}, at distance 0. The search will spread outward in rings.`, start);
      let found = false;
      outer: while (queue.length) {
        const u = queue.shift();
        done[u] = true;
        frame(2, `Pop ${at(u)} from the front of the queue (distance ${dist[u]}).`, u);
        const [r, c] = rc(u);
        for (const [name, dr, dc] of DIRS) {
          const nr = r + dr, nc = c + dc;
          if (nr < 0 || nc < 0 || nr >= h || nc >= w) continue;
          const v = nr * w + nc;
          if (cells[v] === '#' || seen[v]) continue;
          seen[v] = true;
          dist[v] = dist[u] + 1;
          parent[v] = u;
          queue.push(v);
          if (v === goal) {
            found = true;
            frame(5, `${name} of ${at(u)} is G, at distance ${dist[v]}. Stop: this is the shortest route.`, u);
            break outer;
          }
          frame(4, `${name} of ${at(u)} is ${at(v)}: open and new, so distance ${dist[v]}. Add it to the back of the queue.`, u);
        }
      }
      if (!found) {
        frame(6, 'The queue ran out before G was found, so there is no route.', null);
        return { frames, result: null };
      }
      const path = [];
      for (let x = goal; x !== undefined; x = parent[x]) path.push(x);
      path.reverse();
      const hl = {};
      path.forEach((i) => { hl[i] = 'path'; });
      frame(6, `Follow the parent links back from G: ${path.length - 1} steps from S to G.`, null, hl);
      return { frames, result: { steps: path.length - 1, path: path.map((i) => rc(i)) } };
    },
    gen(r) { return { grid: gridGen(r, true) }; },
    tests: [
      { input: { grid: 'S.G' }, expect: { steps: 2, path: [[0, 0], [0, 1], [0, 2]] } },
      { input: { grid: 'S../.#./..G' }, expect: { steps: 4, path: [[0, 0], [1, 0], [2, 0], [2, 1], [2, 2]] } },
      { input: { grid: 'S#G' }, expect: null },
      { input: { grid: '.G' }, expect: null },
    ],
  });

  /* ---------- 12. Flood fill ---------- */
  A.add({
    id: 'flood-fill', name: 'Flood fill', domain: 'dsa', skill: 'dsa.graphs', view: 'grid', family: 'Grid search',
    summary: 'Fill the region of empty cells connected to a starting cell, like the paint bucket in an image editor. Use a stack: pop a cell, and for each empty neighbour, paint it F and push it. Each cell is painted once, so the work grows with the size of the region. Walls stop the fill, and empty cells that are cut off from S are not touched. The result is the new grid and how many cells were painted.',
    complexity: [['Time', 'O(N), N = cells'], ['Extra space', 'O(N) for the stack'], ['Result', 'the number of painted cells and the final rows']],
    code: [
      'stack = [S]; S keeps its letter',
      'while the stack is not empty:',
      '  c = pop the top cell',
      '  for each neighbour n of c, in the order down, left, right, up:',
      '    if n is "." (empty and not yet painted): paint n as F; push n',
      'done: every empty cell connected to S is now F',
    ],
    inputs: [
      { key: 'grid', label: 'Grid (S start, # wall, . empty; rows separated by /)', type: 'text', default: 'S..#./.#.#./.#.../.####/.....', max: 80 },
    ],
    presets: [
      { label: 'Walled-off cell', values: { grid: 'S#.' } },
      { label: 'Open room', values: { grid: 'S..../.....' } },
    ],
    legend: { done: 'painted F', active: 'current' },
    run({ grid }) {
      const p = parseGrid(grid, false);
      if (p.error) return gridOops(p.error);
      const { w, h, start } = p, cur = p.cells.slice();
      const rc = (i) => [Math.floor(i / w), i % w];
      const at = (i) => `(${Math.floor(i / w)}, ${i % w})`;
      const painted = {}, stack = [start], frames = [];
      let filled = 0;
      const frame = (line, note, c0) => {
        const hl = {};
        Object.keys(painted).forEach((k) => { hl[k] = 'done'; });
        if (c0 != null) hl[c0] = 'active';
        frames.push({
          line, note, view: 'grid', w, h, cells: cur.slice(), hl, text: {},
          side: [{ label: 'Stack (top last)', items: stack.map((i) => at(i)) }],
        });
      };
      frame(0, `Start at S, ${at(start)}. Its empty neighbours will be painted F, and so on outward.`, null);
      while (stack.length) {
        const c0 = stack.pop();
        frame(2, `Pop ${at(c0)} from the top of the stack.`, c0);
        const [r, c] = rc(c0);
        for (const [name, dr, dc] of DIRS) {
          const nr = r + dr, nc = c + dc;
          if (nr < 0 || nc < 0 || nr >= h || nc >= w) continue;
          const n = nr * w + nc;
          if (cur[n] !== '.') continue;
          cur[n] = 'F';
          painted[n] = true;
          filled += 1;
          stack.push(n);
          frame(4, `${name} of ${at(c0)} is ${at(n)}, which is empty: paint it F and push it.`, c0);
        }
      }
      frame(5, `Done: ${filled} empty cell(s) were painted F. Walls and cells cut off from S were not touched.`, null);
      const rows = [];
      for (let r = 0; r < h; r++) rows.push(cur.slice(r * w, r * w + w).join(''));
      return { frames, result: { filled, rows } };
    },
    gen(r) { return { grid: gridGen(r, false) }; },
    tests: [
      { input: { grid: 'S.#/..#/#..' }, expect: { filled: 5, rows: ['SF#', 'FF#', '#FF'] } },
      { input: { grid: 'S#.' }, expect: { filled: 0, rows: ['S#.'] } },
      { input: { grid: 'S' }, expect: { filled: 0, rows: ['S'] } },
      { input: { grid: 'S#' }, expect: { filled: 0, rows: ['S#'] } },
    ],
  });

  /* ---------- 13. 0-1 BFS ---------- */
  A.add({
    id: 'zero-one-bfs', name: '0-1 BFS (deque)', domain: 'dsa', skill: 'dsa.graphs', view: 'graph', family: 'Shortest paths',
    summary: 'Shortest paths when every edge weight is 0 or 1. Use a double-ended queue. When an edge of weight 0 improves a node, push that node to the FRONT, because it costs nothing extra. When an edge of weight 1 improves a node, push it to the BACK. The queue then stays in order of distance, so each node is handled quickly without a heap. It is a fast special case of Dijkstra\'s method.',
    complexity: [['Time', 'O(V + E) with a true deque; this lab uses a plain array, so each push to the front costs up to O(n)'], ['Extra space', 'O(V + E) for the deque'], ['Requires', 'every weight is 0 or 1']],
    code: [
      'dist[start] = 0; deque = [start]',
      'while the deque is not empty:',
      '  u = pop from the FRONT',
      '  for each neighbour v of u with weight w, in alphabetical order:',
      '    if dist[u] + w < dist[v] (or v has no distance yet):',
      '      dist[v] = dist[u] + w',
      '      if w is 0: push v to the FRONT; if w is 1: push v to the BACK',
      'done: dist holds the shortest distance to every reachable node',
    ],
    inputs: [
      { key: 'edges', label: 'Edges (A-B 0 or A-B 1: weight 0 or 1, default 1)', type: 'edges', default: 'A-B 0, A-C 1, B-C 0, B-D 1, C-E 1, D-E 0', max: 30 },
      { key: 'start', label: 'Start node', type: 'text', default: 'A', max: 8 },
    ],
    presets: [
      { label: 'Mixed costs', values: { edges: 'A-B 0, B-C 1, C-D 0, A-D 1', start: 'A' } },
      { label: 'Free links', values: { edges: 'A-B 0, B-C 0, C-D 0', start: 'A' } },
    ],
    legend: { visited: 'finished', frontier: 'in deque', active: 'current', removed: 'unreachable' },
    run({ edges, start }) {
      const g = build(edges, false), names = g.names, frames = [];
      const ctx = { names, edges, directed: false, weighted: true };
      if (edges.some(([, , w]) => w !== 0 && w !== 1)) return twoFrames(ctx, '0-1 BFS needs every weight to be 0 or 1.', null);
      if (!names.includes(start)) return twoFrames(ctx, `Start node ${start} is not in the graph.`, {});
      const dist = {}, dq = [start];
      dist[start] = 0;
      const snap = (line, note, cur, done) => {
        const hl = {}, lab = {};
        names.forEach((n) => {
          if (dist[n] != null) lab[n] = 'd=' + dist[n];
          if (dq.includes(n)) hl[n] = 'frontier';
          else if (dist[n] == null && done) hl[n] = 'removed';
        });
        if (cur != null) hl[cur] = 'active';
        frames.push(gframe(ctx, line, note, hl, {}, lab, { side: [{ label: 'Deque (front first)', items: dq.map((n) => `${n}=${dist[n]}`) }] }));
      };
      snap(0, `Set d(${start}) = 0 and put ${start} in the deque.`, null);
      while (dq.length) {
        const u = dq.shift();
        snap(2, `Take ${u} from the front (distance ${dist[u]}).`, u);
        for (const [v, w] of g.adj[u]) {
          const cand = dist[u] + w;
          if (dist[v] == null || cand < dist[v]) {
            dist[v] = cand;
            if (w === 0) {
              dq.unshift(v);
              snap(6, `Edge ${u} to ${v} costs 0: d(${v}) = ${cand}. Push ${v} to the FRONT.`, u);
            } else {
              dq.push(v);
              snap(6, `Edge ${u} to ${v} costs 1: d(${v}) = ${cand}. Push ${v} to the BACK.`, u);
            }
          }
        }
      }
      snap(7, 'Done: every reachable node has its shortest distance.', null, true);
      const res = {};
      names.forEach((n) => { if (dist[n] != null) res[n] = dist[n]; });
      return { frames, result: res };
    },
    gen(r) { return { edges: randomGraph(r, wZeroOne, true), start: 'A' }; },
    tests: [
      { input: { edges: [['A', 'B', 0], ['A', 'C', 1], ['B', 'C', 0]], start: 'A' }, expect: { A: 0, B: 0, C: 0 } },
      { input: { edges: [['A', 'B', 1], ['B', 'C', 1], ['C', 'D', 0]], start: 'A' }, expect: { A: 0, B: 1, C: 2, D: 2 } },
      { input: { edges: [['A', 'B', 1]], start: 'Z' }, expect: {} },
      { input: { edges: [['A', 'B', 2]], start: 'A' }, expect: null },
    ],
  });

  /* ---------- end of group ---------- */
})();

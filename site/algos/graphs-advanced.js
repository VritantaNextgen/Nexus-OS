/* Advanced graph algorithms for the Algorithm Lab (group "graphs-advanced").
   Contract: docs/ALGO_BRIEF.md. Input and result rules: docs/algo_specs/graphs-advanced.md.
   Shared rules: nodes are the end points of the edges, sorted in plain code-unit order; a self-loop or a
   repeated edge gives result null. Every run is deterministic: neighbours are visited in alphabetical order. */
(function () {
  'use strict';
  const A = (typeof window !== 'undefined' ? window : globalThis).NXALGO;
  const { H } = A;

  const LABELS = 'ABCDEFGH';
  const cmp = (x, y) => (x < y ? -1 : x > y ? 1 : 0);
  const r2 = (x) => Math.round(x * 100) / 100;
  const fmt = (x) => (x === Infinity ? '∞' : String(x));

  // One graph frame. o.pos (optional) fixes x and y, each in 0..1, for node ids.
  function gframe(nodes, edges, directed, o) {
    const pos = o.pos || {};
    const f = Object.assign({ view: 'graph', directed: !!directed, weighted: true, nodeHl: {}, edgeHl: {}, nodeLabel: {} }, o);
    delete f.pos;
    f.nodes = nodes.map((id) => Object.assign({ id }, pos[id] || {}));
    f.edges = edges.map((e) => e.slice());
    return f;
  }

  // Returns a message when the graph breaks a rule of this lab, otherwise null.
  function problem(edges, directed) {
    const seen = new Set();
    for (const [u, v] of edges) {
      if (u === v) return `${u}-${v} is a loop. This lab does not allow self-loops.`;
      const key = (directed || u < v) ? `${u} ${v}` : `${v} ${u}`;
      if (seen.has(key)) return `${u}-${v} is repeated. This lab does not allow the same edge twice.`;
      seen.add(key);
    }
    return null;
  }

  // The reason for a null result, shown in two frames (the gate needs at least two).
  function refuse(nodes, edges, directed, msg, weighted) {
    const base = { weighted: weighted !== false };
    return {
      frames: [
        gframe(nodes, edges, directed, Object.assign({ line: -1, note: msg }, base)),
        gframe(nodes, edges, directed, Object.assign({ line: -1, note: 'This input has no answer, so the result is null.' }, base)),
      ],
      result: null,
    };
  }

  // Random simple graph on n of the labels A.. (used only by gen).
  function randGraph(r, n, p, directed, wmax) {
    const out = [];
    for (let i = 0; i < n; i++) {
      for (let j = 0; j < n; j++) {
        if (i === j || (!directed && j < i)) continue;
        if (r() < p) out.push([LABELS[i], LABELS[j], 1 + Math.floor(r() * wmax)]);
      }
    }
    return out;
  }

  /* ---------- Prim: minimum spanning tree ---------- */
  A.add({
    id: 'prim', name: "Prim's minimum spanning tree", domain: 'dsa', skill: 'dsa.graphs', view: 'graph', family: 'Minimum spanning trees',
    summary: 'Grow one tree from a start node. At each step, look at every edge that joins the tree to a node outside it, and take the cheapest one along with the outside node it reaches. Keep going until no edge leaves the tree. Each step adds the lightest edge that leaves the tree, so the finished tree has the smallest total weight among the spanning trees of the start node\'s part of the graph. It looks like Dijkstra\'s method, but it compares edge weights alone, not path totals.',
    complexity: [['Time with a plain scan (this lab)', 'O(V × E)'], ['Time with a binary heap', 'O(E log V)'], ['Extra space', 'O(V + E)'], ['Result', 'a tree over the start node\'s part of the graph']],
    code: [
      'in = {start}; chosen = []',
      'repeat:',
      '  look at every edge with one end in the tree and one end out',
      '  pick the lightest (ties: smaller outside label, then smaller inside label)',
      '  if there is none: stop',
      '  add that edge and its outside node to the tree',
      'done: chosen is a minimum spanning tree of the start\'s part',
    ],
    legend: { done: 'in tree', frontier: 'candidate edge', active: 'chosen next', final: 'tree edge' },
    inputs: [
      { key: 'edges', label: 'Weighted edges (A-B 4, …)', type: 'edges', default: 'A-B 4, A-C 3, B-C 1, B-D 2, C-D 4, D-E 3, C-E 5, E-F 6', max: 30 },
      { key: 'start', label: 'Start node', type: 'text', default: 'A', max: 8 },
    ],
    presets: [
      { label: 'Tie-break', values: { edges: 'A-B 1, A-C 1, B-C 1', start: 'A' } },
      { label: 'Disconnected', values: { edges: 'A-B 2, C-D 1', start: 'A' } },
      { label: 'Start in the middle', values: { edges: 'A-B 1, B-C 1, A-C 9', start: 'C' } },
    ],
    run({ edges, start }) {
      const nodes = H.nodesOf(edges), frames = [];
      const bad = problem(edges, false);
      if (bad) return refuse(nodes, edges, false, bad);
      if (!nodes.includes(start)) return refuse(nodes, edges, false, `Start node "${start}" is not in the graph.`);
      const inTree = new Set([start]), chosen = [];
      let total = 0;
      const frame = (line, note, cand, pick) => {
        const eh = {}, nh = {};
        cand.forEach(([i, o]) => { eh[H.ek(i, o)] = 'frontier'; });
        chosen.forEach(([u, v]) => { eh[H.ek(u, v)] = 'final'; });
        if (pick) eh[H.ek(pick[0], pick[1])] = 'active';
        inTree.forEach((n) => { nh[n] = 'done'; });
        if (pick) nh[pick[1]] = 'active';
        frames.push(gframe(nodes, edges, false, {
          line, note, nodeHl: nh, edgeHl: eh,
          side: [
            { label: 'In the tree', items: [...inTree].sort(cmp) },
            { label: 'Tree edges', items: chosen.map(([u, v, w]) => `${u}-${v} (${w})`) },
            { label: 'Total weight', items: [String(r2(total))] },
          ],
        }));
      };
      frame(0, `Start the tree at ${start}. It is the only node in the tree.`, [], null);
      for (;;) {
        const cand = [];
        edges.forEach(([u, v, w]) => {
          if (inTree.has(u) !== inTree.has(v)) cand.push(inTree.has(u) ? [u, v, w] : [v, u, w]);
        });
        if (!cand.length) {
          frame(4, 'No edge leaves the tree, so this part of the graph is finished.', [], null);
          break;
        }
        cand.sort((x, y) => x[2] - y[2] || cmp(x[1], y[1]) || cmp(x[0], y[0]));
        const pick = cand[0];
        frame(3, `Candidate edges leave the tree. The lightest is ${pick[0]}-${pick[1]} (weight ${pick[2]}), so take it.`, cand, pick);
        chosen.push(pick.slice());
        inTree.add(pick[1]);
        total += pick[2];
        frame(5, `Add ${pick[1]} to the tree through ${pick[0]}. The total weight is now ${r2(total)}.`, [], null);
      }
      const unreached = nodes.filter((n) => !inTree.has(n));
      frame(6, `Done: ${chosen.length} edges, total weight ${r2(total)}.` + (unreached.length ? ` ${unreached.join(', ')} cannot be reached from ${start}, so they are not in this tree.` : ''), [], null);
      return { frames, result: { edges: chosen.map(([a, b, w]) => (a < b ? [a, b, w] : [b, a, w])), total: r2(total) } };
    },
    gen(r) {
      const e = randGraph(r, 2 + Math.floor(r() * 6), 0.45, false, 9);
      if (!e.length) e.push(['A', 'B', 1 + Math.floor(r() * 9)]);
      return { edges: e, start: e[0][0] };
    },
    tests: [
      { input: { edges: [['A', 'B', 1], ['B', 'C', 2], ['A', 'C', 3]], start: 'A' }, expect: { edges: [['A', 'B', 1], ['B', 'C', 2]], total: 3 } },
      { input: { edges: [['A', 'B', 1], ['A', 'C', 1], ['B', 'C', 1]], start: 'A' }, expect: { edges: [['A', 'B', 1], ['A', 'C', 1]], total: 2 } },
      { input: { edges: [['A', 'B', 2], ['C', 'D', 1]], start: 'A' }, expect: { edges: [['A', 'B', 2]], total: 2 } },
      { input: { edges: [['A', 'B', 5]], start: 'Z' }, expect: null },
    ],
  });

  /* ---------- Kruskal: minimum spanning forest ---------- */
  A.add({
    id: 'kruskal', name: "Kruskal's minimum spanning tree", domain: 'dsa', skill: 'dsa.graphs', view: 'graph', family: 'Minimum spanning trees',
    summary: 'Sort every edge from lightest to heaviest. Walk down the list and keep an edge only when it joins two groups of nodes that are not yet connected. An edge whose ends are already connected would close a cycle, so it is skipped. A disjoint-set structure, called union-find, answers the question "are these two nodes already connected?" This lab keeps that structure simple, so it can be slower than the textbook version on large inputs. The kept edges form a minimum spanning forest: one minimum spanning tree for each connected part of the graph. Use it when the edges are already a list, or when the graph is sparse.',
    complexity: [['Time', 'O(E log E) for the sort; then almost constant work per edge with union by size and path compression. This lab uses neither, so a find can walk a long chain of parents'], ['Extra space', 'O(V + E)'], ['Result', 'a minimum spanning forest; one tree when the graph is connected']],
    code: [
      'sort the edges by weight (ties: smaller end label, then the other end)',
      'for each edge u-v in that order:',
      '  if find(u) != find(v): keep the edge and union the two sets',
      '  else: skip the edge (it would close a cycle)',
      'done: the kept edges form a minimum spanning forest',
    ],
    legend: { final: 'kept', miss: 'skipped: makes a cycle' },
    inputs: [
      { key: 'edges', label: 'Weighted edges (A-B 4, …)', type: 'edges', default: 'A-B 4, A-C 3, B-C 1, B-D 2, C-D 4, D-E 3, C-E 5, E-F 6, D-F 8', max: 30 },
    ],
    presets: [
      { label: 'Cycle skipped', values: { edges: 'A-B 3, B-C 1, A-C 2' } },
      { label: 'Two parts', values: { edges: 'A-B 2, C-D 1' } },
    ],
    run({ edges }) {
      const nodes = H.nodesOf(edges), frames = [];
      const bad = problem(edges, false);
      if (bad) return refuse(nodes, edges, false, bad);
      const es = edges.map(([u, v, w]) => (u < v ? [u, v, w] : [v, u, w]))
        .sort((x, y) => x[2] - y[2] || cmp(x[0], y[0]) || cmp(x[1], y[1]));
      const parent = {};
      nodes.forEach((n) => { parent[n] = n; });
      const find = (x) => (parent[x] === x ? x : find(parent[x]));
      const kept = [], eh = {};
      let total = 0;
      const frame = (line, note) => {
        const nl = {};
        nodes.forEach((n) => { nl[n] = 'set ' + find(n); });
        frames.push(gframe(nodes, edges, false, {
          line, note, nodeLabel: nl, edgeHl: Object.assign({}, eh),
          side: [
            { label: 'Edges, lightest first', items: es.map(([a, b, w]) => `${a}-${b} (${w})`) },
            { label: 'Kept', items: kept.map(([a, b, w]) => `${a}-${b} (${w})`) },
          ],
        }));
      };
      frame(0, `Sort the ${es.length} edges from lightest to heaviest. Each node starts in its own set.`);
      for (const [a, b, w] of es) {
        const key = H.ek(a, b);
        if (find(a) !== find(b)) {
          parent[find(b)] = find(a);
          kept.push([a, b, w]);
          total += w;
          eh[key] = 'final';
          frame(2, `${a}-${b} (${w}): ${a} and ${b} are in different sets, so keep the edge and join the sets.`);
        } else {
          eh[key] = 'miss';
          frame(3, `${a}-${b} (${w}): ${a} and ${b} are already connected, so this edge would close a cycle. Skip it.`);
        }
      }
      frame(4, `Done: kept ${kept.length} edges, total weight ${r2(total)}.`);
      return { frames, result: { edges: kept.map((e) => e.slice()), total: r2(total) } };
    },
    gen(r) {
      const e = randGraph(r, 2 + Math.floor(r() * 6), 0.45, false, 9);
      if (!e.length) e.push(['A', 'B', 1 + Math.floor(r() * 9)]);
      return { edges: e };
    },
    tests: [
      { input: { edges: [['A', 'B', 1], ['B', 'C', 2], ['A', 'C', 3]] }, expect: { edges: [['A', 'B', 1], ['B', 'C', 2]], total: 3 } },
      { input: { edges: [['A', 'B', 1], ['A', 'C', 1], ['B', 'C', 1]] }, expect: { edges: [['A', 'B', 1], ['A', 'C', 1]], total: 2 } },
      { input: { edges: [['A', 'B', 2], ['C', 'D', 1]] }, expect: { edges: [['C', 'D', 1], ['A', 'B', 2]], total: 3 } },
      { input: { edges: [['A', 'B', 3], ['B', 'C', 1], ['A', 'C', 2]] }, expect: { edges: [['B', 'C', 1], ['A', 'C', 2]], total: 3 } },
      { input: { edges: [] }, expect: { edges: [], total: 0 } },
    ],
  });

  /* ---------- Tarjan: strongly connected components ---------- */
  A.add({
    id: 'tarjan-scc', name: "Tarjan's strongly connected components", domain: 'dsa', skill: 'dsa.graphs', view: 'graph', family: 'Strongly connected components',
    summary: 'In a directed graph, a strongly connected component is a group of nodes in which every node can reach every other node. Tarjan\'s method does one depth-first search. Each node gets a number when it is first reached, and a low-link: the smallest number it can reach by going down its subtree and then using one edge to a node that is still on the stack. When a node\'s low-link equals its own number, it is the top of a component, and every node above it on the stack belongs to that same component.',
    complexity: [['Time', 'O(V + E)'], ['Extra space', 'O(V)'], ['Result', 'every node in exactly one component']],
    code: [
      'counter = 0; stack = []',
      'for each node v, alphabetically, if v is unvisited: visit(v)',
      'visit(v): num[v] = low[v] = counter; counter++; push v',
      '  for each out-neighbour w of v, alphabetically:',
      '    if w is unvisited: visit(w); low[v] = min(low[v], low[w])',
      '    else if w is on the stack: low[v] = min(low[v], num[w])',
      '  if low[v] == num[v]: pop down to v; those nodes are one component',
      'done: every node is in exactly one component',
    ],
    legend: { active: 'current node', frontier: 'on the stack', done: 'finished component', path: 'tree edge', compare: 'edge being checked' },
    inputs: [
      { key: 'edges', label: 'Directed edges (A-B means A to B)', type: 'edges', default: 'A-B, B-C, C-A, C-D, D-E, E-D, E-F', max: 30 },
    ],
    presets: [
      { label: 'One long chain', values: { edges: 'A-B, B-C, C-D' } },
      { label: 'Two cycles joined', values: { edges: 'A-B, B-A, B-C, C-D, D-C' } },
    ],
    run({ edges }) {
      const nodes = H.nodesOf(edges), frames = [];
      const bad = problem(edges, true);
      if (bad) return refuse(nodes, edges, true, bad, false);
      const out = {};
      nodes.forEach((n) => { out[n] = []; });
      edges.forEach(([u, v]) => out[u].push(v));
      nodes.forEach((n) => out[n].sort(cmp));
      const num = {}, low = {}, onStack = new Set(), stack = [], done = new Set(), comps = [], tree = new Set();
      let counter = 0;
      const frame = (line, note, cur, look) => {
        const nh = {}, eh = {}, nl = {};
        Object.keys(num).forEach((n) => { nl[n] = `i=${num[n]} low=${low[n]}`; });
        done.forEach((n) => { nh[n] = 'done'; });
        stack.forEach((n) => { if (!done.has(n)) nh[n] = 'frontier'; });
        if (cur != null) nh[cur] = 'active';
        tree.forEach((k) => { eh[k] = 'path'; });
        if (look) eh[H.ek(look[0], look[1], true)] = 'compare';
        frames.push(gframe(nodes, edges, true, {
          line, note, weighted: false, nodeHl: nh, edgeHl: eh, nodeLabel: nl,
          side: [
            { label: 'Stack', items: stack.slice() },
            { label: 'Components found', items: comps.map((c) => c.join(' ')) },
          ],
        }));
      };
      const visit = (v) => {
        num[v] = low[v] = counter++;
        stack.push(v);
        onStack.add(v);
        frame(2, `Reach ${v}: its number is ${num[v]}. Push it on the stack.`, v, null);
        for (const w of out[v]) {
          if (num[w] == null) {
            tree.add(H.ek(v, w, true));
            frame(4, `Follow ${v} to ${w}. ${w} is new, so visit it.`, v, [v, w]);
            visit(w);
            low[v] = Math.min(low[v], low[w]);
            frame(4, `Back at ${v} after ${w}: its low-link is now ${low[v]}.`, v, null);
          } else if (onStack.has(w)) {
            low[v] = Math.min(low[v], num[w]);
            frame(5, `${v} to ${w}: ${w} is still on the stack, so ${v} can reach number ${num[w]}. Its low-link is ${low[v]}.`, v, [v, w]);
          } else {
            frame(3, `${v} to ${w}: ${w} is in a finished component, so ignore it.`, v, [v, w]);
          }
        }
        if (low[v] === num[v]) {
          const comp = [];
          let x;
          do {
            x = stack.pop();
            onStack.delete(x);
            done.add(x);
            comp.push(x);
          } while (x !== v);
          comp.sort(cmp);
          comps.push(comp);
          frame(6, `${v} has low-link equal to its number, so it is the top of a component. Pop down to ${v}: ${comp.join(', ')} form one component.`, v, null);
        }
      };
      frame(0, 'Start the counter at 0 with an empty stack. Each node will show i (its number) and low (its low-link).', null, null);
      for (const v of nodes) {
        if (num[v] == null) visit(v);
      }
      frame(7, `Done: ${comps.length} strongly connected component${comps.length === 1 ? '' : 's'}.`, null, null);
      return { frames, result: { components: comps.map((c) => c.slice()).sort((x, y) => cmp(x[0], y[0])) } };
    },
    gen(r) {
      return { edges: randGraph(r, 2 + Math.floor(r() * 5), 0.3, true, 1) };
    },
    tests: [
      { input: { edges: [['A', 'B', 1], ['B', 'C', 1], ['C', 'A', 1]] }, expect: { components: [['A', 'B', 'C']] } },
      { input: { edges: [['A', 'B', 1], ['B', 'C', 1]] }, expect: { components: [['A'], ['B'], ['C']] } },
      { input: { edges: [['A', 'B', 1], ['B', 'A', 1], ['B', 'C', 1], ['C', 'D', 1], ['D', 'C', 1]] }, expect: { components: [['A', 'B'], ['C', 'D']] } },
      { input: { edges: [] }, expect: { components: [] } },
    ],
  });

  /* ---------- Kosaraju: strongly connected components ---------- */
  A.add({
    id: 'kosaraju', name: "Kosaraju's strongly connected components", domain: 'dsa', skill: 'dsa.graphs', view: 'graph', family: 'Strongly connected components',
    summary: 'Kosaraju\'s method also finds strongly connected components, in two depth-first passes. Pass one runs on the graph and records the order in which nodes finish. Pass two runs on the reversed edges, taking nodes from the last finisher back to the first. Each search in pass two collects exactly one strongly connected component. It is often easier to follow than Tarjan\'s method, but it walks the edges twice and needs the reversed graph.',
    complexity: [['Time', 'O(V + E)'], ['Extra space', 'O(V + E) for the reversed graph'], ['Result', 'every node in exactly one component']],
    code: [
      'pass 1, on the graph: order = []',
      'for each node v, alphabetically, if v is unvisited: first(v)',
      'first(v): mark v; for each unvisited out-neighbour w: first(w); then append v to order',
      'pass 2, on the reversed edges: go through order from its last item',
      '  an unassigned node starts a component; collect every unassigned node that reaches it',
      'done: each collected group is one strongly connected component',
    ],
    legend: { visited: 'visited', done: 'finished or assigned', active: 'current node' },
    inputs: [
      { key: 'edges', label: 'Directed edges (A-B means A to B)', type: 'edges', default: 'A-B, B-C, C-A, C-D, D-E, E-D, E-F', max: 30 },
    ],
    presets: [
      { label: 'One long chain', values: { edges: 'A-B, B-C, C-D' } },
      { label: 'Two cycles joined', values: { edges: 'A-B, B-A, B-C, C-D, D-C' } },
    ],
    run({ edges }) {
      const nodes = H.nodesOf(edges), frames = [];
      const bad = problem(edges, true);
      if (bad) return refuse(nodes, edges, true, bad, false);
      const out = {}, inn = {};
      nodes.forEach((n) => { out[n] = []; inn[n] = []; });
      edges.forEach(([u, v]) => { out[u].push(v); inn[v].push(u); });
      nodes.forEach((n) => { out[n].sort(cmp); inn[n].sort(cmp); });
      const seen = new Set(), finished = [], comp = {}, comps = [];
      const frame = (line, note, cur) => {
        const nh = {}, nl = {};
        seen.forEach((n) => { nh[n] = 'visited'; });
        finished.forEach((n) => { nh[n] = 'done'; });
        Object.keys(comp).forEach((n) => { nh[n] = 'done'; nl[n] = `component ${comp[n]}`; });
        if (cur != null) nh[cur] = 'active';
        frames.push(gframe(nodes, edges, true, {
          line, note, weighted: false, nodeHl: nh, nodeLabel: nl,
          side: [
            { label: 'Finish order', items: finished.slice() },
            { label: 'Components found', items: comps.map((c) => c.join(' ')) },
          ],
        }));
      };
      const first = (v) => {
        seen.add(v);
        frame(2, `Enter ${v}.`, v);
        for (const w of out[v]) {
          if (!seen.has(w)) first(w);
        }
        finished.push(v);
        frame(2, `${v} has no unvisited out-neighbours left, so it finishes. Finish order: ${finished.join(' ')}.`, null);
      };
      frame(0, 'Pass one runs on the graph. Start from each unvisited node in alphabetical order.', null);
      for (const v of nodes) {
        if (!seen.has(v)) first(v);
      }
      const reversed = finished.slice().reverse();
      frame(3, `Pass two runs on the reversed edges. Take nodes from the end of the finish order: ${reversed.join(' ')}.`, null);
      for (const v of reversed) {
        if (comp[v] != null) continue;
        const id = comps.length + 1, members = [];
        const grab = (x) => {
          comp[x] = id;
          members.push(x);
          frame(4, `${x} can reach ${v} and is not assigned yet, so it joins component ${id}.`, x);
          for (const y of inn[x]) {
            if (comp[y] == null) grab(y);
          }
        };
        grab(v);
        comps.push(members.sort(cmp));
      }
      frame(5, `Done: ${comps.length} strongly connected component${comps.length === 1 ? '' : 's'}.`, null);
      return { frames, result: { components: comps.map((c) => c.slice()).sort((x, y) => cmp(x[0], y[0])) } };
    },
    gen(r) {
      return { edges: randGraph(r, 2 + Math.floor(r() * 5), 0.3, true, 1) };
    },
    tests: [
      { input: { edges: [['A', 'B', 1], ['B', 'C', 1], ['C', 'A', 1]] }, expect: { components: [['A', 'B', 'C']] } },
      { input: { edges: [['A', 'B', 1], ['B', 'C', 1]] }, expect: { components: [['A'], ['B'], ['C']] } },
      { input: { edges: [['A', 'B', 1], ['B', 'A', 1], ['B', 'C', 1], ['C', 'D', 1], ['D', 'C', 1]] }, expect: { components: [['A', 'B'], ['C', 'D']] } },
      { input: { edges: [] }, expect: { components: [] } },
    ],
  });

  /* ---------- Bridges and articulation points ---------- */
  A.add({
    id: 'bridges-articulation', name: 'Bridges and articulation points', domain: 'dsa', skill: 'dsa.graphs', view: 'graph', family: 'Cut vertices and bridges',
    summary: 'A bridge is an edge whose removal splits its connected part into two pieces. An articulation point is a node whose removal splits its connected part into two or more pieces. One depth-first search finds both. Each node gets a number when it is visited, and a low-link: the smallest number it can reach by going down its subtree and then up at most one back edge. A tree edge to a child is a bridge when the child\'s low-link is above the parent\'s number. A non-root node is an articulation point when a child cannot climb above it.',
    complexity: [['Time', 'O(V + E)'], ['Extra space', 'O(V + E)'], ['Result', 'the bridges and the articulation points of the whole graph']],
    code: [
      'counter = 1; for each node v, alphabetically, if unvisited: dfs(v, no parent)',
      'dfs(v, parent): num[v] = low[v] = counter; counter++',
      '  for each neighbour w of v, alphabetically:',
      '    if w is unvisited: dfs(w, v); low[v] = min(low[v], low[w]); count a child',
      '      if low[w] > num[v]: edge v-w is a bridge',
      '      if v is not a root and low[w] >= num[v]: v is an articulation point',
      '    else if w is not the parent: low[v] = min(low[v], num[w])',
      '  if v is a root with two or more children: v is an articulation point',
      'done: the bridges and the articulation points are listed',
    ],
    legend: { pivot: 'articulation point', removed: 'bridge (dashed)', path: 'DFS tree edge', active: 'current node' },
    inputs: [
      { key: 'edges', label: 'Edges (A-B, comma separated)', type: 'edges', default: 'A-B, B-C, C-A, C-D, D-E, E-F, F-D', max: 30 },
    ],
    presets: [
      { label: 'A chain of bridges', values: { edges: 'A-B, B-C, C-D' } },
      { label: 'Star: centre is a cut point', values: { edges: 'A-B, A-C, A-D' } },
    ],
    run({ edges }) {
      const nodes = H.nodesOf(edges), frames = [];
      const bad = problem(edges, false);
      if (bad) return refuse(nodes, edges, false, bad, false);
      const nb = {};
      nodes.forEach((n) => { nb[n] = []; });
      edges.forEach(([u, v]) => { nb[u].push(v); nb[v].push(u); });
      nodes.forEach((n) => nb[n].sort(cmp));
      const num = {}, low = {}, tree = new Set(), bridges = [], arts = new Set();
      let counter = 1;
      const frame = (line, note, cur) => {
        const nh = {}, nl = {}, eh = {};
        Object.keys(num).forEach((n) => { nl[n] = `d=${num[n]} low=${low[n]}`; });
        arts.forEach((n) => { nh[n] = 'pivot'; });
        if (cur != null) nh[cur] = 'active';
        tree.forEach((k) => { eh[k] = 'path'; });
        bridges.forEach(([u, v]) => { eh[H.ek(u, v)] = 'removed'; });
        frames.push(gframe(nodes, edges, false, {
          line, note, weighted: false, nodeHl: nh, edgeHl: eh, nodeLabel: nl,
          side: [
            { label: 'Bridges', items: bridges.map(([u, v]) => `${u}-${v}`) },
            { label: 'Articulation points', items: [...arts].sort(cmp) },
          ],
        }));
      };
      const dfs = (v, p) => {
        num[v] = low[v] = counter++;
        frame(1, `Visit ${v}: its number is ${num[v]}, and its low-link starts at the same value.`, v);
        let children = 0;
        for (const w of nb[v]) {
          if (num[w] == null) {
            children++;
            tree.add(H.ek(v, w));
            dfs(w, v);
            low[v] = Math.min(low[v], low[w]);
            if (low[w] > num[v]) {
              bridges.push(cmp(v, w) < 0 ? [v, w] : [w, v]);
              frame(4, `${v}-${w} is a bridge: the part under ${w} cannot reach ${v} or anything above it without this edge.`, v);
            }
            if (p != null && low[w] >= num[v]) {
              arts.add(v);
              frame(5, `${v} is an articulation point: the part under ${w} cannot climb above ${v}.`, v);
            }
          } else if (w !== p) {
            low[v] = Math.min(low[v], num[w]);
            frame(6, `${v} to ${w}: ${w} is already visited. The low-link of ${v} is ${low[v]}.`, v);
          }
        }
        if (p == null && children >= 2) {
          arts.add(v);
          frame(7, `${v} is a root with ${children} children, so it is an articulation point.`, v);
        }
      };
      frame(0, 'Start the counter at 1. Nothing is visited yet.', null);
      for (const v of nodes) {
        if (num[v] == null) dfs(v, null);
      }
      frame(8, `Done: ${bridges.length} bridge${bridges.length === 1 ? '' : 's'} and ${arts.size} articulation point${arts.size === 1 ? '' : 's'}.`, null);
      return {
        frames,
        result: {
          bridges: bridges.map((b) => b.slice()).sort((x, y) => cmp(x[0], y[0]) || cmp(x[1], y[1])),
          articulation: [...arts].sort(cmp),
        },
      };
    },
    gen(r) {
      return { edges: randGraph(r, 2 + Math.floor(r() * 6), 0.4, false, 1) };
    },
    tests: [
      { input: { edges: [['A', 'B', 1], ['B', 'C', 1]] }, expect: { bridges: [['A', 'B'], ['B', 'C']], articulation: ['B'] } },
      { input: { edges: [['A', 'B', 1], ['B', 'C', 1], ['C', 'A', 1]] }, expect: { bridges: [], articulation: [] } },
      { input: { edges: [['A', 'B', 1], ['A', 'C', 1]] }, expect: { bridges: [['A', 'B'], ['A', 'C']], articulation: ['A'] } },
      { input: { edges: [['A', 'B', 1], ['B', 'C', 1], ['C', 'A', 1], ['C', 'D', 1]] }, expect: { bridges: [['C', 'D']], articulation: ['C'] } },
      { input: { edges: [] }, expect: { bridges: [], articulation: [] } },
    ],
  });

  /* ---------- Hierholzer: Euler trail or circuit ---------- */
  A.add({
    id: 'hierholzer', name: 'Euler path or circuit (Hierholzer)', domain: 'dsa', skill: 'dsa.graphs', view: 'graph', family: 'Euler trails',
    summary: 'An Euler trail uses every edge exactly once. In a connected undirected graph it exists when zero or two nodes have odd degree (degree is the number of edges at a node). With zero odd nodes the trail is a circuit that returns to its start; with two, it starts at one odd node and ends at the other. Hierholzer\'s method walks unused edges until it gets stuck, then backs up and writes down each node it leaves. The walk can only get stuck at its start or at the other odd node. Read backwards, the written list is an Euler trail.',
    complexity: [['Time', 'O(V + E) with a pointer per node; this lab rescans each node\'s list from its start, so the worst case is O(V × E)'], ['Extra space', 'O(V + E)'], ['Result', 'an Euler trail or circuit, or null when none exists']],
    code: [
      'odd = the nodes with an odd number of edges',
      'if odd has 0 nodes: start = smallest node; if 2 nodes: start = the smaller of them',
      'if odd has any other count: stop; there is no trail',
      'stack = [start]; written = []',
      'while the stack is not empty:',
      '  v = top; if v has an unused edge: use the one to its smallest neighbour and push that neighbour',
      '  else: pop v and write it down',
      'done: reverse(written) is the trail; null if some edge was never used',
    ],
    legend: { active: 'top of stack', path: 'used edge' },
    inputs: [
      { key: 'edges', label: 'Edges (A-B, comma separated)', type: 'edges', default: 'A-B, B-C, C-A, C-D, D-E, E-C', max: 30 },
    ],
    presets: [
      { label: 'Two odd nodes (a path)', values: { edges: 'B-A, A-C, C-D' } },
      { label: 'Four odd nodes (no trail)', values: { edges: 'A-B, A-C, A-D' } },
    ],
    run({ edges }) {
      const nodes = H.nodesOf(edges), frames = [];
      const bad = problem(edges, false);
      if (bad) return refuse(nodes, edges, false, bad, false);
      if (!edges.length) {
        const f = gframe([], [], false, { line: 7, note: 'There are no edges, so the empty trail is the answer.', weighted: false });
        return { frames: [f, Object.assign({}, f, { note: 'Result: an empty circuit.' })], result: { type: 'circuit', trail: [] } };
      }
      const deg = {};
      nodes.forEach((n) => { deg[n] = 0; });
      edges.forEach(([u, v]) => { deg[u]++; deg[v]++; });
      const odd = nodes.filter((n) => deg[n] % 2 === 1);
      const used = edges.map(() => false);
      const stack = [], written = [];
      const frame = (line, note, cur) => {
        const eh = {}, nh = {};
        edges.forEach(([u, v], i) => { if (used[i]) eh[H.ek(u, v)] = 'path'; });
        if (cur != null) nh[cur] = 'active';
        frames.push(gframe(nodes, edges, false, {
          line, note, weighted: false, nodeHl: nh, edgeHl: eh,
          side: [
            { label: 'Stack (top last)', items: stack.slice() },
            { label: 'Written down', items: written.slice() },
          ],
        }));
      };
      frame(0, `Degrees: ${nodes.map((n) => `${n}:${deg[n]}`).join(' ')}. Odd-degree nodes: ${odd.length ? odd.join(', ') : 'none'}.`, null);
      if (odd.length !== 0 && odd.length !== 2) {
        frame(2, `${odd.length} nodes have odd degree. An Euler trail needs 0 or 2, so there is none.`, null);
        return { frames, result: null };
      }
      const type = odd.length ? 'path' : 'circuit';
      const start = odd.length ? odd[0] : nodes[0];
      frame(1, `Start at ${start}${odd.length ? ', the smaller odd node' : ', the smallest node, since every degree is even'}.`, start);
      const nb = {};
      nodes.forEach((n) => { nb[n] = []; });
      edges.forEach(([u, v], i) => { nb[u].push({ to: v, id: i }); nb[v].push({ to: u, id: i }); });
      nodes.forEach((n) => nb[n].sort((x, y) => cmp(x.to, y.to)));
      stack.push(start);
      frame(3, `The stack holds ${start}. Nothing is written down yet.`, start);
      while (stack.length) {
        const v = stack[stack.length - 1];
        const e = nb[v].find((x) => !used[x.id]);
        if (e) {
          used[e.id] = true;
          stack.push(e.to);
          frame(5, `${v} has an unused edge to ${e.to}. Use it and push ${e.to}.`, e.to);
        } else {
          written.push(stack.pop());
          frame(6, `${v} has no unused edges left, so pop it and write it down.`, v);
        }
      }
      if (!used.every(Boolean)) {
        frame(7, 'Some edges were never reached, so the edges form more than one piece. There is no Euler trail.', null);
        return { frames, result: null };
      }
      const trail = written.slice().reverse();
      frame(7, `Read the written list backwards: ${trail.join(' → ')}. This ${type} uses every edge once.`, null);
      return { frames, result: { type, trail } };
    },
    gen(r) {
      return { edges: randGraph(r, 2 + Math.floor(r() * 5), 0.5, false, 1) };
    },
    tests: [
      { input: { edges: [['A', 'B', 1], ['B', 'C', 1], ['C', 'A', 1]] }, expect: { type: 'circuit', trail: ['A', 'B', 'C', 'A'] } },
      { input: { edges: [['A', 'B', 1]] }, expect: { type: 'path', trail: ['A', 'B'] } },
      { input: { edges: [['A', 'B', 1], ['A', 'C', 1], ['A', 'D', 1]] }, expect: null },
      { input: { edges: [['A', 'B', 1], ['B', 'C', 1], ['C', 'A', 1], ['D', 'E', 1], ['E', 'F', 1], ['F', 'D', 1]] }, expect: null },
      { input: { edges: [['B', 'A', 1], ['A', 'C', 1]] }, expect: { type: 'path', trail: ['B', 'A', 'C'] } },
      { input: { edges: [['A', 'B', 1], ['B', 'C', 1], ['C', 'A', 1], ['A', 'D', 1], ['D', 'E', 1], ['E', 'A', 1]] }, expect: { type: 'circuit', trail: ['A', 'B', 'C', 'A', 'D', 'E', 'A'] } },
    ],
  });

  /* ---------- Edmonds-Karp: maximum flow ---------- */
  // Shared pattern: residual capacity is capacity minus flow, with flow kept antisymmetric.
  A.add({
    id: 'edmonds-karp', name: 'Maximum flow (Edmonds-Karp)', domain: 'dsa', skill: 'dsa.graphs', view: 'graph', family: 'Network flow',
    summary: 'Send as much as possible from a source to a sink through arcs that each have a capacity. Repeatedly find a route with spare capacity, found by breadth-first search so that it has the fewest arcs, and push as much as that route allows. A step may also go backwards along an arc that already carries flow: this cancels flow and lets the method correct an earlier choice. When the sink can no longer be reached, the flow is maximum.',
    complexity: [['Time', 'O(V × E²) with adjacency lists; this lab checks every node each time it dequeues one, so each search costs O(V²) and the worst case is O(V³ × E)'], ['Extra space', 'O(V + E)'], ['Result', 'the maximum flow value']],
    code: [
      'flow = 0 on every arc',
      'repeat:',
      '  breadth-first search from source; step u to v when capacity minus flow is above 0',
      '  if the sink was not reached: stop',
      '  b = smallest spare capacity on that route; push b along it; flow += b',
      'done: flow is the maximum flow',
    ],
    legend: { path: 'route (forward)', miss: 'cancels flow', visited: 'taken from queue', frontier: 'queued', active: 'being searched', done: 'on route' },
    inputs: [
      { key: 'edges', label: 'Arcs with capacities (S-A 3 means S to A, capacity 3)', type: 'edges', default: 'S-A 3, S-B 2, A-B 1, A-T 2, B-T 3', max: 30 },
      { key: 'source', label: 'Source node', type: 'text', default: 'S', max: 8 },
      { key: 'sink', label: 'Sink node', type: 'text', default: 'T', max: 8 },
    ],
    presets: [
      { label: 'One narrow arc', values: { edges: 'S-A 10, A-B 1, B-T 10' } },
      { label: 'No route', values: { edges: 'S-A 4, B-T 5' } },
    ],
    run({ edges, source, sink }) {
      const nodes = H.nodesOf(edges), frames = [];
      const bad = problem(edges, true);
      if (bad) return refuse(nodes, edges, true, bad);
      if (edges.some(([, , w]) => !Number.isInteger(w) || w < 0)) return refuse(nodes, edges, true, 'Capacities must be whole numbers, 0 or more.');
      if (!nodes.includes(source) || !nodes.includes(sink) || source === sink) return refuse(nodes, edges, true, 'The source and the sink must be two different nodes of the graph.');
      const cap = {}, flow = {};
      edges.forEach(([u, v, w]) => { cap[`${u}|${v}`] = w; });
      const c = (u, v) => cap[`${u}|${v}`] || 0;
      const f = (u, v) => flow[`${u}|${v}`] || 0;
      const res = (u, v) => c(u, v) - f(u, v);
      const pushFlow = (u, v, b) => {
        const fuv = f(u, v), fvu = f(v, u);
        flow[`${u}|${v}`] = fuv + b;
        flow[`${v}|${u}`] = fvu - b;
      };
      let value = 0;
      const frame = (line, note, o) => {
        const nh = {}, eh = {};
        if (o.dequeued) o.dequeued.forEach((n) => { nh[n] = 'visited'; });
        if (o.queued) o.queued.forEach((n) => { nh[n] = 'frontier'; });
        if (o.cur != null) nh[o.cur] = 'active';
        if (o.steps) {
          o.steps.forEach(([u, v]) => {
            nh[u] = 'path';
            nh[v] = 'path';
            const fwd = c(u, v) > 0;
            eh[fwd ? H.ek(u, v, true) : H.ek(v, u, true)] = fwd ? 'path' : 'miss';
          });
        }
        frames.push(gframe(nodes, edges.map(([u, v, w]) => [u, v, `${f(u, v)}/${w}`]), true, {
          line, note, weighted: true, nodeHl: nh, edgeHl: eh, vars: { flow: value },
        }));
      };
      frame(0, `Start with zero flow. Send from ${source} to ${sink}.`, {});
      for (;;) {
        const par = new Map([[source, null]]), queue = [source];
        let qi = 0;
        while (qi < queue.length && !par.has(sink)) {
          const u = queue[qi++];
          const fresh = [];
          for (const v of nodes) {
            if (!par.has(v) && res(u, v) > 0) {
              par.set(v, u);
              queue.push(v);
              fresh.push(v);
            }
          }
          frame(2, fresh.length ? `Take ${u} from the queue. Reachable through spare capacity: ${fresh.join(', ')}.` : `Take ${u} from the queue. Nothing new is reachable from it.`,
            { dequeued: queue.slice(0, qi), queued: queue.slice(qi), cur: u });
        }
        if (!par.has(sink)) break;
        const steps = [];
        let x = sink;
        while (x !== source) {
          const p = par.get(x);
          steps.unshift([p, x]);
          x = p;
        }
        const b = Math.min(...steps.map(([u, v]) => res(u, v)));
        steps.forEach(([u, v]) => pushFlow(u, v, b));
        value += b;
        frame(4, `Route ${[source, ...steps.map(([, v]) => v)].join(' → ')}: the smallest spare capacity is ${b}, so push ${b} along it.`, { steps });
      }
      frame(5, `No route with spare capacity reaches ${sink}, so the flow ${value} is maximum.`, {});
      return { frames, result: value };
    },
    gen(r) {
      const L5 = ['S', 'A', 'B', 'C', 'T'], e = [];
      for (const u of L5) {
        for (const v of L5) {
          if (u !== v && r() < 0.4) e.push([u, v, Math.floor(r() * 9)]);
        }
      }
      if (!e.some((x) => x[0] === 'S')) e.push(['S', 'A', 1 + Math.floor(r() * 9)]);
      if (!e.some((x) => x[1] === 'T')) e.push(['B', 'T', 1 + Math.floor(r() * 9)]);
      return { edges: e, source: 'S', sink: 'T' };
    },
    tests: [
      { input: { edges: [['S', 'A', 3], ['S', 'B', 2], ['A', 'B', 1], ['A', 'T', 2], ['B', 'T', 3]], source: 'S', sink: 'T' }, expect: 5 },
      { input: { edges: [['S', 'A', 4], ['B', 'T', 5]], source: 'S', sink: 'T' }, expect: 0 },
      { input: { edges: [['S', 'A', 7], ['A', 'T', 4]], source: 'S', sink: 'T' }, expect: 4 },
      { input: { edges: [['S', 'A', 1]], source: 'S', sink: 'S' }, expect: null },
      { input: { edges: [['S', 'A', 1]], source: 'S', sink: 'Z' }, expect: null },
    ],
  });

  /* ---------- Min cut from a maximum flow ---------- */
  A.add({
    id: 'min-cut', name: 'Minimum s-t cut from a max flow', domain: 'dsa', skill: 'dsa.graphs', view: 'graph', family: 'Network flow',
    summary: 'A cut splits the nodes into a source side S and the rest. Its capacity is the total capacity of the arcs that leave S. The smallest such capacity equals the maximum flow, which is the max-flow min-cut theorem. After a maximum flow is found, the nodes the source can still reach through spare capacity form the source side of a minimum cut, and the arcs that leave that set are the cut edges. This lab finds the cut from the flow it has just built.',
    complexity: [['Time', 'O(V × E²) with adjacency lists for the flow (this lab is slower, see Edmonds-Karp), plus O(E log E) to list the cut'], ['Extra space', 'O(V + E)'], ['Result', 'the cut value, the source side and the cut edges']],
    code: [
      'run Edmonds-Karp: augment along shortest routes until the sink cannot be reached',
      'S = the nodes reachable from source in the final residual graph',
      'cut = every arc from a node in S to a node outside S',
      'done: value = capacity of the cut = maximum flow; (S, not S) is a minimum cut',
    ],
    legend: { path: 'route (forward)', miss: 'cancels flow or cut edge', visited: 'source side S', frontier: 'queued', active: 'being searched' },
    inputs: [
      { key: 'edges', label: 'Arcs with capacities (S-A 3 means S to A, capacity 3)', type: 'edges', default: 'S-A 3, S-B 2, A-B 1, A-T 2, B-T 3', max: 30 },
      { key: 'source', label: 'Source node', type: 'text', default: 'S', max: 8 },
      { key: 'sink', label: 'Sink node', type: 'text', default: 'T', max: 8 },
    ],
    presets: [
      { label: 'Narrow middle arc', values: { edges: 'S-A 10, A-B 1, B-T 10' } },
      { label: 'No route', values: { edges: 'S-A 1, B-T 2' } },
    ],
    run({ edges, source, sink }) {
      const nodes = H.nodesOf(edges), frames = [];
      const bad = problem(edges, true);
      if (bad) return refuse(nodes, edges, true, bad);
      if (edges.some(([, , w]) => !Number.isInteger(w) || w < 0)) return refuse(nodes, edges, true, 'Capacities must be whole numbers, 0 or more.');
      if (!nodes.includes(source) || !nodes.includes(sink) || source === sink) return refuse(nodes, edges, true, 'The source and the sink must be two different nodes of the graph.');
      const cap = {}, flow = {};
      edges.forEach(([u, v, w]) => { cap[`${u}|${v}`] = w; });
      const c = (u, v) => cap[`${u}|${v}`] || 0;
      const f = (u, v) => flow[`${u}|${v}`] || 0;
      const res = (u, v) => c(u, v) - f(u, v);
      const pushFlow = (u, v, b) => {
        const fuv = f(u, v), fvu = f(v, u);
        flow[`${u}|${v}`] = fuv + b;
        flow[`${v}|${u}`] = fvu - b;
      };
      let value = 0;
      const frame = (line, note, o) => {
        const nh = {}, eh = {};
        if (o.dequeued) o.dequeued.forEach((n) => { nh[n] = 'visited'; });
        if (o.queued) o.queued.forEach((n) => { nh[n] = 'frontier'; });
        if (o.cur != null) nh[o.cur] = 'active';
        if (o.steps) {
          o.steps.forEach(([u, v]) => {
            nh[u] = 'path';
            nh[v] = 'path';
            const fwd = c(u, v) > 0;
            eh[fwd ? H.ek(u, v, true) : H.ek(v, u, true)] = fwd ? 'path' : 'miss';
          });
        }
        if (o.cut) o.cut.forEach(([u, v]) => { eh[H.ek(u, v, true)] = 'miss'; });
        frames.push(gframe(nodes, edges.map(([u, v, w]) => [u, v, `${f(u, v)}/${w}`]), true, {
          line, note, weighted: true, nodeHl: nh, edgeHl: eh, vars: { flow: value },
        }));
      };
      frame(0, `Start with zero flow. Find the maximum flow from ${source} to ${sink} first.`, {});
      let par = null;
      for (;;) {
        par = new Map([[source, null]]);
        const queue = [source];
        let qi = 0;
        while (qi < queue.length && !par.has(sink)) {
          const u = queue[qi++];
          const fresh = [];
          for (const v of nodes) {
            if (!par.has(v) && res(u, v) > 0) {
              par.set(v, u);
              queue.push(v);
              fresh.push(v);
            }
          }
          frame(0, fresh.length ? `Take ${u} from the queue. Reachable through spare capacity: ${fresh.join(', ')}.` : `Take ${u} from the queue. Nothing new is reachable from it.`,
            { dequeued: queue.slice(0, qi), queued: queue.slice(qi), cur: u });
        }
        if (!par.has(sink)) break;
        const steps = [];
        let x = sink;
        while (x !== source) {
          const p = par.get(x);
          steps.unshift([p, x]);
          x = p;
        }
        const b = Math.min(...steps.map(([u, v]) => res(u, v)));
        steps.forEach(([u, v]) => pushFlow(u, v, b));
        value += b;
        frame(0, `Route ${[source, ...steps.map(([, v]) => v)].join(' → ')}: push ${b}. Flow is now ${value}.`, { steps });
      }
      // The last search did not reach the sink, so par holds exactly the nodes reachable from the source.
      const side = new Set(par.keys());
      const sourceSide = [...side].sort(cmp);
      frame(1, `Nodes the source can still reach through spare capacity: ${sourceSide.join(', ')}. This is the source side S.`, { dequeued: sourceSide });
      const cutEdges = edges.filter(([u, v]) => side.has(u) && !side.has(v)).map(([u, v]) => [u, v])
        .sort((x, y) => cmp(x[0], y[0]) || cmp(x[1], y[1]));
      const cutCap = cutEdges.reduce((s, [u, v]) => s + c(u, v), 0);
      frame(2, cutEdges.length ? `Cut edges leave S: ${cutEdges.map(([u, v]) => `${u}-${v}`).join(', ')}. Their capacity totals ${cutCap}.` : 'No arc leaves S, so the cut has capacity 0.', { cut: cutEdges, dequeued: sourceSide });
      frame(3, `The cut's capacity ${cutCap} equals the maximum flow ${value}, so this cut is a minimum cut.`, { cut: cutEdges, dequeued: sourceSide });
      return { frames, result: { value, sourceSide, cutEdges } };
    },
    gen(r) {
      const L5 = ['S', 'A', 'B', 'C', 'T'], e = [];
      for (const u of L5) {
        for (const v of L5) {
          if (u !== v && r() < 0.4) e.push([u, v, Math.floor(r() * 9)]);
        }
      }
      if (!e.some((x) => x[0] === 'S')) e.push(['S', 'A', 1 + Math.floor(r() * 9)]);
      if (!e.some((x) => x[1] === 'T')) e.push(['B', 'T', 1 + Math.floor(r() * 9)]);
      return { edges: e, source: 'S', sink: 'T' };
    },
    tests: [
      { input: { edges: [['S', 'A', 3], ['S', 'B', 2], ['A', 'B', 1], ['A', 'T', 2], ['B', 'T', 3]], source: 'S', sink: 'T' }, expect: { value: 5, sourceSide: ['S'], cutEdges: [['S', 'A'], ['S', 'B']] } },
      { input: { edges: [['S', 'A', 10], ['A', 'T', 1]], source: 'S', sink: 'T' }, expect: { value: 1, sourceSide: ['A', 'S'], cutEdges: [['A', 'T']] } },
      { input: { edges: [['S', 'A', 1], ['B', 'T', 2]], source: 'S', sink: 'T' }, expect: { value: 0, sourceSide: ['A', 'S'], cutEdges: [] } },
      { input: { edges: [['S', 'A', 1]], source: 'S', sink: 'Z' }, expect: null },
    ],
  });

  /* ---------- Kuhn: maximum bipartite matching ---------- */
  A.add({
    id: 'bipartite-matching', name: 'Maximum bipartite matching (augmenting paths)', domain: 'dsa', skill: 'dsa.graphs', view: 'graph', family: 'Bipartite matching',
    summary: 'Pair up the two sides of a bipartite graph so that as many pairs as possible are joined by an edge. Kuhn\'s method tries each left node in turn. It looks for an augmenting path: a route that starts at a free left node and alternates unmatched and matched edges until it reaches a free right node. Flipping the route along its edges adds one pair. The matching is maximum when every left node has been tried. Use it for assignment problems, such as matching workers to tasks.',
    complexity: [['Time', 'O(V × E)'], ['Extra space', 'O(V + E)'], ['Result', 'a maximum matching (its size and its pairs)']],
    code: [
      'matchL = {}; matchR = {}',
      'for each left node u, alphabetically:',
      '  seen = {}; try(u)',
      'try(u): for each right neighbour v of u, alphabetically:',
      '  if v is in seen: skip it; otherwise mark it seen',
      '  if v is free, or try(matchR[v]) succeeds: match u with v; return true',
      '  return false (no route from u)',
      'done: matchL holds a maximum matching',
    ],
    legend: { final: 'matched pair', compare: 'edge being tried', active: 'left node', done: 'matched node' },
    inputs: [
      { key: 'edges', label: 'Edges (left-right, comma separated)', type: 'edges', default: 'A-X, A-Y, B-X, C-Y, C-Z', max: 30 },
      { key: 'left', label: 'Left side (comma separated)', type: 'text', default: 'A,B,C', max: 60 },
    ],
    presets: [
      { label: 'Re-route needed', values: { edges: 'A-X, A-Y, B-X', left: 'A,B' } },
      { label: 'Only one can match', values: { edges: 'A-X, B-X', left: 'A,B' } },
    ],
    run({ edges, left }) {
      const nodes = H.nodesOf(edges), frames = [];
      const bad = problem(edges, false);
      if (bad) return refuse(nodes, edges, false, bad, false);
      const isLeft = new Set(String(left).split(',').map((s) => s.trim()).filter(Boolean));
      const same = edges.find(([u, v]) => isLeft.has(u) === isLeft.has(v));
      if (same) return refuse(nodes, edges, false, `${same[0]}-${same[1]} must join a left node to a right node, but both ends are on the same side.`, false);
      const lefts = nodes.filter((n) => isLeft.has(n)), rights = nodes.filter((n) => !isLeft.has(n));
      const adj = {};
      lefts.forEach((u) => { adj[u] = []; });
      edges.forEach(([u, v]) => {
        const l = isLeft.has(u) ? u : v, r = isLeft.has(u) ? v : u;
        adj[l].push(r);
      });
      lefts.forEach((u) => adj[u].sort(cmp));
      const pos = {};
      lefts.forEach((n, i) => { pos[n] = { x: 0.15, y: (i + 0.5) / lefts.length }; });
      rights.forEach((n, j) => { pos[n] = { x: 0.85, y: (j + 0.5) / rights.length }; });
      const matchL = {}, matchR = {};
      let seen = new Set();
      const frame = (line, note, cur, tryEdge) => {
        const nh = {}, eh = {};
        lefts.forEach((u) => { if (matchL[u] != null) { nh[u] = 'done'; nh[matchL[u]] = 'done'; eh[H.ek(u, matchL[u])] = 'final'; } });
        if (tryEdge) eh[H.ek(tryEdge[0], tryEdge[1])] = 'compare';
        if (cur != null) nh[cur] = 'active';
        frames.push(gframe(nodes, edges, false, {
          line, note, pos, weighted: false, nodeHl: nh, edgeHl: eh,
          side: [{ label: 'Pairs', items: lefts.filter((u) => matchL[u] != null).map((u) => `${u}-${matchL[u]}`) }],
        }));
      };
      const tryL = (u) => {
        for (const v of adj[u]) {
          if (seen.has(v)) {
            frame(4, `${v} was already tried in this search, so skip it.`, u, [u, v]);
            continue;
          }
          seen.add(v);
          const occ = matchR[v];
          if (occ == null) {
            matchL[u] = v;
            matchR[v] = u;
            frame(5, `${v} is free, so match ${u} with ${v}.`, u, [u, v]);
            return true;
          }
          frame(5, `${v} is already matched to ${occ}. Try to move ${occ} to another right node.`, u, [u, v]);
          if (tryL(occ)) {
            matchL[u] = v;
            matchR[v] = u;
            frame(5, `${occ} found another partner, so ${u} takes ${v}.`, u, [u, v]);
            return true;
          }
        }
        frame(6, `${u} cannot free a right node, so it stays unmatched for this search.`, u, null);
        return false;
      };
      frame(0, 'Start with no pairs.', null, null);
      for (const u of lefts) {
        seen = new Set();
        frame(1, `Try to match ${u}.`, u, null);
        tryL(u);
      }
      const pairs = lefts.filter((u) => matchL[u] != null).map((u) => [u, matchL[u]]);
      frame(7, `Done: ${pairs.length} pair${pairs.length === 1 ? '' : 's'}. Kuhn's method ends after every left node is tried, which gives a maximum matching.`, null, null);
      return { frames, result: { size: pairs.length, pairs } };
    },
    gen(r) {
      const e = [];
      for (const l of ['A', 'B', 'C']) {
        for (const x of ['W', 'X', 'Y']) {
          if (r() < 0.5) e.push([l, x, 1]);
        }
      }
      return { edges: e, left: 'A,B,C' };
    },
    tests: [
      { input: { edges: [['A', 'X', 1], ['A', 'Y', 1], ['B', 'X', 1]], left: 'A,B' }, expect: { size: 2, pairs: [['A', 'Y'], ['B', 'X']] } },
      { input: { edges: [['A', 'X', 1], ['B', 'X', 1], ['B', 'Y', 1]], left: 'A,B' }, expect: { size: 2, pairs: [['A', 'X'], ['B', 'Y']] } },
      { input: { edges: [['A', 'X', 1], ['B', 'X', 1]], left: 'A,B' }, expect: { size: 1, pairs: [['A', 'X']] } },
      { input: { edges: [], left: 'A,B' }, expect: { size: 0, pairs: [] } },
      { input: { edges: [['A', 'B', 1]], left: 'A,B' }, expect: null },
    ],
  });

  /* ---------- Greedy colouring ---------- */
  A.add({
    id: 'greedy-coloring', name: 'Greedy graph colouring', domain: 'dsa', skill: 'dsa.graphs', view: 'graph', family: 'Colouring',
    summary: 'Give each node the smallest colour number that none of its neighbours already has, visiting the nodes in alphabetical order. The method is quick, and it never gives two neighbours the same colour. It does not always use the fewest colours, because the visiting order can waste one. Finding the fewest colours is hard in general, so greedy colouring gives a practical upper bound on the number needed.',
    complexity: [['Time', 'O(V + E) for the colouring; the lab also sorts each neighbour list first, which adds O(E log E)'], ['Extra space', 'O(V)'], ['Result', 'a colour for every node and the number of colours used']],
    code: [
      'colour = {} (no node has a colour yet)',
      'for each node v, alphabetically:',
      '  used = the colours already taken by neighbours of v',
      '  colour[v] = the smallest positive whole number not in used',
      'done: count = the largest colour used',
    ],
    legend: { active: 'choosing now', compare: 'coloured neighbour', done: 'coloured' },
    inputs: [
      { key: 'edges', label: 'Edges (A-B, comma separated)', type: 'edges', default: 'A-B, B-C, C-D, D-E, E-F, F-A', max: 30 },
    ],
    presets: [
      { label: 'Greedy wastes a colour', values: { edges: 'A-C, B-D, C-D' } },
      { label: 'Triangle', values: { edges: 'A-B, B-C, A-C' } },
    ],
    run({ edges }) {
      const nodes = H.nodesOf(edges), frames = [];
      const bad = problem(edges, false);
      if (bad) return refuse(nodes, edges, false, bad, false);
      const nb = {};
      nodes.forEach((n) => { nb[n] = []; });
      edges.forEach(([u, v]) => { nb[u].push(v); nb[v].push(u); });
      nodes.forEach((n) => nb[n].sort(cmp));
      const colour = {};
      const frame = (line, note, cur, near) => {
        const nh = {}, nl = {};
        Object.keys(colour).forEach((n) => { nh[n] = 'done'; nl[n] = `colour ${colour[n]}`; });
        near.forEach((n) => { nh[n] = 'compare'; });
        if (cur != null) nh[cur] = 'active';
        frames.push(gframe(nodes, edges, false, {
          line, note, weighted: false, nodeHl: nh, nodeLabel: nl,
          side: [{ label: 'Coloured neighbours', items: near.map((n) => `${n}=${colour[n]}`) }],
        }));
      };
      frame(0, 'Start with no colours. Visit the nodes in alphabetical order.', null, []);
      for (const v of nodes) {
        const near = nb[v].filter((w) => colour[w] != null);
        const taken = new Set(near.map((w) => colour[w]));
        frame(2, `Look at ${v}. ${near.length ? 'Its coloured neighbours are ' + near.map((w) => `${w} (${colour[w]})`).join(', ') + '.' : 'No neighbour is coloured yet.'}`, v, near);
        let c = 1;
        while (taken.has(c)) c++;
        colour[v] = c;
        frame(3, `${v} takes colour ${c}, the smallest number that no neighbour has.`, v, near);
      }
      const count = nodes.length ? Math.max(...Object.values(colour)) : 0;
      frame(4, `Done: ${count} colour${count === 1 ? '' : 's'} used.`, null, []);
      return { frames, result: { colours: Object.assign({}, colour), count } };
    },
    gen(r) {
      return { edges: randGraph(r, 2 + Math.floor(r() * 7), 0.4, false, 1) };
    },
    tests: [
      { input: { edges: [['A', 'B', 1], ['B', 'C', 1]] }, expect: { colours: { A: 1, B: 2, C: 1 }, count: 2 } },
      { input: { edges: [['A', 'B', 1], ['B', 'C', 1], ['A', 'C', 1]] }, expect: { colours: { A: 1, B: 2, C: 3 }, count: 3 } },
      { input: { edges: [['A', 'C', 1], ['B', 'D', 1], ['C', 'D', 1]] }, expect: { colours: { A: 1, B: 1, C: 2, D: 3 }, count: 3 } },
      { input: { edges: [] }, expect: { colours: {}, count: 0 } },
    ],
  });

  /* ---------- Held-Karp: travelling salesman ---------- */
  A.add({
    id: 'held-karp', name: 'Travelling salesman (Held-Karp dynamic programming)', domain: 'dsa', skill: 'dsa.graphs', view: 'table', family: 'Travelling salesman',
    summary: 'Find the cheapest tour that visits every town once and returns to the start. Trying every order is too slow, so Held-Karp remembers partial answers: the cheapest walk that starts at the start, visits exactly a given set of towns, and ends at one of them. Each entry is built from entries for smaller sets. Each row of the table is one set of towns. The method is fast only for small graphs, because the table has about n × 2^n entries.',
    complexity: [['Time', 'O(V² × 2^V)'], ['Extra space', 'O(V × 2^V)'], ['Result', 'the cost of the cheapest tour, or null when no tour exists']],
    code: [
      'best[S][j] = cheapest walk from start that visits exactly the towns in S and ends at j',
      'for each set S of other towns, smallest sets first:',
      '  for each town j in S:',
      '    best[S][j] = min over i in S minus j of best[S minus j][i] + weight(i, j); if S is {j}: weight(start, j)',
      'done: tour cost = min over j of best[all][j] + weight(j, start)',
    ],
    legend: { write: 'computed in this row' },
    inputs: [
      { key: 'edges', label: 'Weighted edges (whole numbers, A-B 4, …)', type: 'edges', default: 'A-B 2, A-C 9, A-D 4, A-E 7, B-C 6, B-D 3, B-E 8, C-D 5, C-E 1, D-E 4', max: 30 },
      { key: 'start', label: 'Start (and end) town', type: 'text', default: 'A', max: 8 },
    ],
    presets: [
      { label: 'Square with a diagonal', values: { edges: 'A-B 1, B-C 1, C-D 1, D-A 1, A-C 5', start: 'A' } },
      { label: 'No tour (a path)', values: { edges: 'A-B 1, B-C 1', start: 'A' } },
    ],
    run({ edges, start }) {
      const nodes = H.nodesOf(edges), frames = [];
      const bad = problem(edges, false);
      if (bad) return refuse(nodes, edges, false, bad);
      if (!nodes.includes(start)) return refuse(nodes, edges, false, `Start node "${start}" is not in the graph.`);
      if (edges.some(([, , w]) => !Number.isInteger(w) || w < 0)) return refuse(nodes, edges, false, 'Held-Karp here needs whole-number weights of 0 or more.');
      const others = nodes.filter((n) => n !== start), m = others.length, full = (1 << m) - 1;
      const W = (a, b) => {
        const e = edges.find(([u, v]) => (u === a && v === b) || (u === b && v === a));
        return e ? e[2] : Infinity;
      };
      const bits = (x) => { let k = 0; while (x) { k += x & 1; x >>= 1; } return k; };
      const order = [];
      for (let s = 1; s <= full; s++) order.push(s);
      order.sort((x, y) => bits(x) - bits(y) || x - y);
      const setName = (s) => '{' + others.filter((_, j) => s & (1 << j)).join(', ') + '}';
      const rowLabels = order.map(setName);
      const dp = new Map();
      const table = () => order.map((s) => others.map((_, j) => {
        if (!dp.has(s)) return null;
        if (!(s & (1 << j))) return '-';
        const x = dp.get(s)[j];
        return x === Infinity ? '∞' : x;
      }));
      const frame = (line, note, hl) => {
        frames.push({ line, note, cols: others.slice(), rows: table(), rowLabels, corner: 'set \\ end', hl: hl || {} });
      };
      frame(0, `Each row is a set of towns to visit before returning to ${start}. Each column is the town where the trip ends. Blank rows are not computed yet.`, {});
      order.forEach((s, r) => {
        const row = others.map(() => Infinity), from = [];
        others.forEach((o, j) => {
          if (!(s & (1 << j))) return;
          const prev = s ^ (1 << j);
          let best = Infinity, arg = start;
          if (prev === 0) {
            best = W(start, o);
          } else {
            const pr = dp.get(prev);
            others.forEach((i2, k) => {
              if (prev & (1 << k)) {
                const cand = pr[k] + W(i2, o);
                if (cand < best) { best = cand; arg = i2; }
              }
            });
          }
          row[j] = best;
          from.push(`end ${o} from ${arg}: ${fmt(best)}`);
        });
        dp.set(s, row);
        const hl = {};
        others.forEach((_, j) => { if (s & (1 << j)) hl[`${r},${j}`] = 'write'; });
        frame(3, `Set ${setName(s)}. ${from.join('; ')}.`, hl);
      });
      let cost = Infinity, last = null;
      others.forEach((o, j) => {
        const c = dp.get(full)[j] + W(o, start);
        if (c < cost) { cost = c; last = o; }
      });
      frame(4, cost === Infinity
        ? `No tour visits every town and returns to ${start}, so there is no answer.`
        : `The cheapest tour costs ${cost}. It ends at ${last} and returns to ${start}.`, {});
      return { frames, result: cost === Infinity ? null : cost };
    },
    gen(r) {
      const n = 2 + Math.floor(r() * 6), e = [], has = new Set();
      const add = (i, j, w) => {
        const a = Math.min(i, j), b = Math.max(i, j);
        if (a === b || has.has(a * 10 + b)) return;
        has.add(a * 10 + b);
        e.push([LABELS[a], LABELS[b], w]);
      };
      for (let i = 0; i + 1 < n; i++) add(i, i + 1, 1 + Math.floor(r() * 9));
      if (n >= 3) add(0, n - 1, 1 + Math.floor(r() * 9));
      for (let i = 0; i < n; i++) {
        for (let j = i + 1; j < n; j++) {
          if (r() < 0.4) add(i, j, 1 + Math.floor(r() * 9));
        }
      }
      return { edges: e, start: 'A' };
    },
    tests: [
      { input: { edges: [['A', 'B', 1], ['B', 'C', 2], ['A', 'C', 3]], start: 'A' }, expect: 6 },
      { input: { edges: [['A', 'B', 1], ['B', 'C', 1], ['C', 'D', 1], ['D', 'A', 1], ['A', 'C', 5]], start: 'A' }, expect: 4 },
      { input: { edges: [['A', 'B', 3]], start: 'A' }, expect: 6 },
      { input: { edges: [['A', 'B', 1], ['B', 'C', 1]], start: 'A' }, expect: null },
    ],
  });

  /* ---------- Hamiltonian path: backtracking ---------- */
  A.add({
    id: 'hamiltonian-path', name: 'Hamiltonian path (backtracking)', domain: 'dsa', skill: 'dsa.graphs', view: 'graph', family: 'Path problems',
    summary: 'A Hamiltonian path visits every node exactly once. Backtracking extends a path one node at a time, trying neighbours in alphabetical order. When a path reaches a dead end, it removes the last node and tries the next option. The first path that covers every node is the answer, and null means no such path exists. Finding one is NP-complete, so no known method is fast on every graph. Keep the graph small.',
    complexity: [['Time, worst case', 'O(V × V!): every ordering of the nodes may be tried'], ['Extra space', 'O(V) for the path'], ['Result', 'the first Hamiltonian path found, or null']],
    code: [
      'for each start node s, alphabetically:',
      '  path = [s]; extend(path)',
      'extend(path): if the path holds every node: return true',
      '  for each neighbour v of the last node, alphabetically, not on the path:',
      '    add v to the path; if extend(path) returns true: return true',
      '    remove v again (dead end: back up)',
      '  return false',
      'done: the first full path found, or null if none',
    ],
    legend: { visited: 'on the path', active: 'newest node', path: 'path edge' },
    inputs: [
      { key: 'edges', label: 'Edges (A-B, comma separated)', type: 'edges', default: 'A-B, B-C, C-A, A-D, D-E', max: 30 },
    ],
    presets: [
      { label: 'Path graph', values: { edges: 'A-B, B-C, C-D' } },
      { label: 'Star (no path)', values: { edges: 'A-B, A-C, A-D' } },
    ],
    run({ edges }) {
      const nodes = H.nodesOf(edges), frames = [];
      const bad = problem(edges, false);
      if (bad) return refuse(nodes, edges, false, bad, false);
      if (!nodes.length) return refuse(nodes, edges, false, 'There are no edges, so there are no nodes to walk through.', false);
      const nb = {};
      nodes.forEach((n) => { nb[n] = []; });
      edges.forEach(([u, v]) => { nb[u].push(v); nb[v].push(u); });
      nodes.forEach((n) => nb[n].sort(cmp));
      const path = [], on = new Set();
      const frame = (line, note, cur) => {
        if (frames.length >= 1100) return;
        const nh = {}, eh = {};
        path.forEach((n) => { nh[n] = 'visited'; });
        for (let i = 1; i < path.length; i++) eh[H.ek(path[i - 1], path[i])] = 'path';
        if (cur != null) nh[cur] = 'active';
        frames.push(gframe(nodes, edges, false, {
          line, note, weighted: false, nodeHl: nh, edgeHl: eh,
          side: [{ label: 'Path so far', items: path.slice() }],
        }));
      };
      const extend = () => {
        const last = path[path.length - 1];
        if (path.length === nodes.length) {
          frame(2, `The path has all ${nodes.length} nodes, so it is a Hamiltonian path.`, last);
          return true;
        }
        for (const v of nb[last]) {
          if (on.has(v)) continue;
          path.push(v);
          on.add(v);
          frame(4, `Add ${v} after ${last}.`, v);
          if (extend()) return true;
          path.pop();
          on.delete(v);
          frame(5, `${v} leads to a dead end, so take it off the path and try the next neighbour of ${last}.`, last);
        }
        frame(6, `${last} has no more options, so back up.`, last);
        return false;
      };
      frame(0, 'Try each node as the first node, in alphabetical order.', null);
      for (const s of nodes) {
        path.length = 0;
        on.clear();
        path.push(s);
        on.add(s);
        frame(1, `Start the path at ${s}.`, s);
        if (extend()) {
          frame(7, `Found a path through every node: ${path.join(' - ')}.`, null);
          return { frames, result: path.slice() };
        }
      }
      frame(7, 'Every start failed, so there is no Hamiltonian path.', null);
      return { frames, result: null };
    },
    gen(r) {
      return { edges: randGraph(r, 2 + Math.floor(r() * 6), 0.4, false, 1) };
    },
    tests: [
      { input: { edges: [['A', 'B', 1], ['B', 'C', 1], ['C', 'D', 1]] }, expect: ['A', 'B', 'C', 'D'] },
      { input: { edges: [['A', 'B', 1], ['A', 'C', 1], ['A', 'D', 1]] }, expect: null },
      { input: { edges: [['A', 'B', 1], ['B', 'C', 1], ['C', 'A', 1], ['A', 'D', 1], ['D', 'E', 1]] }, expect: ['B', 'C', 'A', 'D', 'E'] },
      { input: { edges: [['A', 'B', 1]] }, expect: ['A', 'B'] },
      { input: { edges: [] }, expect: null },
    ],
  });

})();

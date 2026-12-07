/* Algorithm Lab, group "gaps-dsa": data-structure and algorithm topics that the other groups do not cover.
   Contract: docs/ALGO_BRIEF.md. Input/result contract for the validator: docs/algo_specs/gaps-dsa.md. */
(function () {
  'use strict';
  const A = (typeof window !== 'undefined' ? window : globalThis).NXALGO;
  const { H } = A;
  const r2 = (x) => Math.round(x * 100) / 100;
  const r4 = (x) => Math.round(x * 10000) / 10000;
  const CMP = (x, y) => (x < y ? -1 : x > y ? 1 : 0);
  const parseOps = (text) => String(text == null ? '' : text).split(',').map((s) => s.trim()).filter(Boolean);

  /* ---------- 1. graph representation: adjacency list and adjacency matrix ---------- */
  A.add({
    id: 'graph-representation', name: 'Graph representation: adjacency list and matrix', domain: 'dsa', skill: 'dsa.graphs', view: 'graph', family: 'Graphs',
    summary: 'A graph can be stored in two common ways. An adjacency list gives each node a list of its neighbours, so it stays small when there are few edges. An adjacency matrix is a grid with a 1 wherever two nodes are joined, so checking one edge takes constant time, but the grid always has one cell for every pair of nodes. This lab adds the edges one at a time and shows both forms of the same graph side by side.',
    complexity: [['Adjacency list, space', 'O(V + E)'], ['Adjacency matrix, space', 'O(V²)'], ['Is edge u-v present?', 'O(degree) in the list, O(1) in the matrix']],
    code: ['nodes = every endpoint, sorted', 'adjacency[v] = empty list, for every node v', 'for each edge (u, v) in input order:', '  if v is not listed: append v to adjacency[u] (undirected: also u to adjacency[v])', '  set matrix[u][v] = 1 (undirected: also matrix[v][u] = 1)', 'done: both forms describe the same graph'],
    inputs: [
      { key: 'edges', label: 'Edges (A-B, comma separated)', type: 'edges', default: 'A-B, A-C, B-C, C-D', max: 12 },
      { key: 'kind', label: 'Kind of graph', type: 'choice', default: 'undirected', options: [['undirected', 'Undirected'], ['directed', 'Directed']] },
    ],
    presets: [{ label: 'Directed triangle', values: { edges: 'A-B, B-C, C-A', kind: 'directed' } }, { label: 'Star', values: { edges: 'H-A, H-B, H-C, H-D', kind: 'undirected' } }],
    run({ edges, kind }) {
      const directed = kind === 'directed';
      const nodes = H.nodesOf(edges);
      const at = {};
      nodes.forEach((n, i) => { at[n] = i; });
      const M = Array.from({ length: nodes.length }, () => Array(nodes.length).fill(0));
      const adj = {};
      nodes.forEach((n) => { adj[n] = []; });
      const built = [], frames = [];
      const snap = (line, note, mhl, eh) => frames.push({
        line, note,
        nodes: nodes.map((id) => ({ id })), edges: built.map((e) => e.slice()), directed, weighted: false,
        nodeHl: {}, edgeHl: Object.assign({}, eh || {}),
        also: [{ view: 'table', title: 'Adjacency matrix', cols: nodes.slice(), rows: M.map((r) => r.slice()), rowLabels: nodes.slice(), corner: 'from \\ to', hl: Object.assign({}, mhl || {}) }],
        side: [{ label: 'Adjacency list', items: nodes.map((n) => `${n}: ${adj[n].join(' ') || '(none)'}`) }],
      });
      snap(0, nodes.length ? `The nodes are every endpoint of an edge, sorted: ${nodes.join(', ')}.` : 'There are no edges, so there are no nodes.');
      snap(1, 'Every list starts empty, and every matrix cell starts at 0.');
      for (const [u, v] of edges) {
        built.push([u, v, 1]);
        const key = H.ek(u, v, directed);
        const dup = adj[u].includes(v);
        if (!dup) adj[u].push(v);
        if (!directed && !adj[v].includes(u)) adj[v].push(u);
        const note = dup
          ? `Edge ${u}${directed ? '→' : '-'}${v} is already in the lists, so nothing changes.`
          : (directed ? `Edge ${u}→${v}: add ${v} to the list of ${u}.` : `Edge ${u}-${v}: each end goes into the other's list.`);
        snap(3, note, {}, { [key]: 'path' });
        const ui = at[u], vi = at[v];
        M[ui][vi] = 1;
        const mhl = { [`${ui},${vi}`]: 'write' };
        if (!directed) { M[vi][ui] = 1; mhl[`${vi},${ui}`] = 'write'; }
        snap(4, directed ? `Set the matrix cell in row ${u}, column ${v} to 1.` : `Set both cells ${u}-${v} and ${v}-${u} to 1, because the edge goes both ways.`, mhl, { [key]: 'path' });
      }
      snap(5, `Done. Both forms describe the same ${directed ? 'directed' : 'undirected'} graph with ${built.length} edge${built.length === 1 ? '' : 's'}.`);
      return { frames, result: { nodes: nodes.slice(), adjacency: adj, matrix: M } };
    },
    gen(r) {
      const L = 'ABCDE', m = Math.floor(r() * 7), e = [];
      for (let i = 0; i < m; i++) e.push([L[Math.floor(r() * 5)], L[Math.floor(r() * 5)], 1]);
      return { edges: e, kind: r() < 0.5 ? 'directed' : 'undirected' };
    },
    tests: [
      { input: { edges: [['A', 'B', 1], ['B', 'C', 1]], kind: 'undirected' }, expect: { nodes: ['A', 'B', 'C'], adjacency: { A: ['B'], B: ['A', 'C'], C: ['B'] }, matrix: [[0, 1, 0], [1, 0, 1], [0, 1, 0]] } },
      { input: { edges: [['A', 'B', 1], ['A', 'C', 1], ['B', 'A', 1]], kind: 'directed' }, expect: { nodes: ['A', 'B', 'C'], adjacency: { A: ['B', 'C'], B: ['A'], C: [] }, matrix: [[0, 1, 1], [1, 0, 0], [0, 0, 0]] } },
      { input: { edges: [], kind: 'undirected' }, expect: { nodes: [], adjacency: {}, matrix: [] } },
      { input: { edges: [['A', 'A', 1]], kind: 'undirected' }, expect: { nodes: ['A'], adjacency: { A: ['A'] }, matrix: [[1]] } },
    ],
  });

  /* ---------- 2. cycle detection in an undirected graph (depth-first search with parent) ---------- */
  A.add({
    id: 'undirected-cycle', name: 'Cycle detection in an undirected graph', domain: 'dsa', skill: 'dsa.graphs', view: 'graph', family: 'Graphs',
    summary: 'An undirected graph has a cycle when you can leave a node and come back to it without reusing an edge. Depth-first search finds one with a parent check. When the search at node u sees a neighbour v that is already visited and is not the node it came from, the edge u-v closes a loop. Neighbours are tried in alphabetical order, so the result is the same every time.',
    complexity: [['Time', 'O(V + E)'], ['Extra space', 'O(V) for the visited set and the search stack'], ['Works on', 'undirected graphs (directed graphs need a different test)']],
    code: ['visited = {}: no node has been visited yet', 'for each node s in alphabetical order:', '  if s is not visited: dfs(s, none)', 'dfs(u, p): mark u visited', '  for each neighbour v of u, alphabetically:', '    if v == p: skip it (the edge we came along)', '    else if v is visited: a cycle closes; stop', '    else: dfs(v, u)', 'done: no cycle if no back edge was found'],
    inputs: [{ key: 'edges', label: 'Edges (A-B, comma separated)', type: 'edges', default: 'A-B, B-C, C-A, C-D', max: 12 }],
    presets: [{ label: 'Triangle with a tail', values: { edges: 'A-B, B-C, C-A, C-D' } }, { label: 'A tree (no cycle)', values: { edges: 'A-B, A-C, B-D, C-E' } }],
    run({ edges }) {
      const nodes = H.nodesOf(edges);
      const nbr = {};
      nodes.forEach((n) => { nbr[n] = []; });
      edges.forEach(([u, v]) => {
        if (!nbr[u].includes(v)) nbr[u].push(v);
        if (!nbr[v].includes(u)) nbr[v].push(u);
      });
      nodes.forEach((n) => nbr[n].sort(CMP));
      const frames = [], visited = {}, order = [], stack = [], hl = {}, eh = {};
      let found = false, closing = null;
      const snap = (line, note) => frames.push({
        line, note,
        nodes: nodes.map((id) => ({ id })), edges: edges.map((e) => e.slice()), weighted: false,
        nodeHl: Object.assign({}, hl), edgeHl: Object.assign({}, eh),
        side: [{ label: 'Visit order', items: order.slice() }, { label: 'Stack (current path)', items: stack.slice() }],
      });
      const dfs = (u, p) => {
        visited[u] = true; order.push(u); stack.push(u); hl[u] = 'active';
        snap(3, p == null ? `Visit ${u}. It starts a new search.` : `Visit ${u}, reached from ${p}.`);
        for (const v of nbr[u]) {
          if (found) break;
          if (v === p) { snap(5, `${v} is where ${u} came from, so skip this edge.`); continue; }
          if (visited[v]) {
            found = true; closing = [u, v];
            eh[H.ek(u, v)] = 'miss'; hl[v] = 'miss';
            snap(6, `${v} is already visited and is not the parent of ${u}. The edge ${u}-${v} closes a cycle.`);
            break;
          }
          eh[H.ek(u, v)] = 'path';
          snap(7, `${v} is new, so explore it from ${u}.`);
          dfs(v, u);
        }
        if (!found) { hl[u] = 'visited'; stack.pop(); }
      };
      snap(0, 'No node is visited yet.');
      for (const s of nodes) {
        if (found) break;
        if (visited[s]) continue;
        snap(2, `Start a new search at ${s}, the first unvisited node in alphabetical order.`);
        dfs(s, null);
      }
      if (found) snap(6, `Stop: ${closing[0]}-${closing[1]} closes a cycle, so the graph is not a forest.`);
      else snap(8, 'Every node has been searched and no back edge was found, so the graph has no cycle.');
      return { frames, result: { hasCycle: found, visitOrder: order.slice(), closingEdge: closing } };
    },
    gen(r) {
      const L = 'ABCDE', m = Math.floor(r() * 8), e = [];
      for (let i = 0; i < m; i++) e.push([L[Math.floor(r() * 5)], L[Math.floor(r() * 5)], 1]);
      return { edges: e };
    },
    tests: [
      { input: { edges: [['A', 'B', 1], ['B', 'C', 1], ['C', 'A', 1], ['C', 'D', 1]] }, expect: { hasCycle: true, visitOrder: ['A', 'B', 'C'], closingEdge: ['C', 'A'] } },
      { input: { edges: [['A', 'B', 1], ['C', 'D', 1]] }, expect: { hasCycle: false, visitOrder: ['A', 'B', 'C', 'D'], closingEdge: null } },
      { input: { edges: [] }, expect: { hasCycle: false, visitOrder: [], closingEdge: null } },
      { input: { edges: [['A', 'A', 1]] }, expect: { hasCycle: true, visitOrder: ['A'], closingEdge: ['A', 'A'] } },
      { input: { edges: [['A', 'B', 1], ['B', 'A', 1]] }, expect: { hasCycle: false, visitOrder: ['A', 'B'], closingEdge: null } },
    ],
  });

  /* ---------- 3. queue: enqueue and dequeue in a ring buffer ---------- */
  A.add({
    id: 'queue-ops', name: 'Queue enqueue and dequeue (FIFO)', domain: 'dsa', skill: 'dsa.linear', view: 'array', family: 'Linear structures',
    summary: 'A queue is first in, first out: items join at the back and leave from the front. A ring buffer stores a queue in a fixed array. Keep the index of the front (head) and the number of items (count). An item goes into slot (head + count) mod capacity, and removing one moves head forward, wrapping back to 0 at the end. Both operations take constant time, and the wrap-around means nothing has to be shifted.',
    complexity: [['Enqueue, dequeue', 'O(1) each'], ['Space', 'O(capacity)'], ['Full ring', 'enqueue is refused, not resized']],
    code: ['head = 0 and count = 0: the items are the count slots from head on', 'enqueue(x): if count == capacity: refuse x (ring is full)', '  else write x at slot (head + count) mod capacity; count += 1', 'dequeue(): if count == 0: report empty', '  else take slot head; head = (head + 1) mod capacity; count -= 1', 'done: the queue is the count items from head, wrapping round'],
    inputs: [
      { key: 'ops', label: 'Operations (enq n or deq, comma separated)', type: 'text', default: 'enq 5, enq 7, deq, enq 2, deq', max: 90 },
      { key: 'cap', label: 'Capacity (slots)', type: 'int', default: '4', lo: 1, hi: 8 },
    ],
    presets: [{ label: 'Full ring', values: { ops: 'enq 1, enq 2, enq 3, enq 4, deq', cap: '3' } }, { label: 'Wrap-around', values: { ops: 'enq 1, enq 2, deq, enq 3, deq, deq', cap: '2' } }],
    run({ ops, cap }) {
      const slots = Array(cap).fill(null), frames = [], removed = [], rejected = [];
      let head = 0, count = 0;
      const items = () => { const out = []; for (let i = 0; i < count; i++) out.push(slots[(head + i) % cap]); return out; };
      const snap = (line, note, hl) => frames.push({
        line, note,
        rows: [{ label: 'slots', cells: slots.slice(), hl: hl || {}, ptr: { front: head, next: (head + count) % cap } }],
        side: [{ label: 'Queue (front first)', items: items() }],
        vars: { head, count, capacity: cap },
      });
      snap(0, `An empty ring of ${cap} slot${cap === 1 ? '' : 's'}: head = 0 and count = 0.`);
      for (const op of parseOps(ops)) {
        let m;
        if ((m = /^enq\s+(-?\d+)$/.exec(op))) {
          const x = Number(m[1]);
          snap(1, `enq ${x}: is there room? count is ${count} and capacity is ${cap}.`);
          if (count === cap) {
            rejected.push(x);
            snap(1, `The ring is full, so ${x} is refused.`);
          } else {
            const at = (head + count) % cap;
            slots[at] = x; count += 1;
            snap(2, `Write ${x} into slot ${at}. The queue now holds ${count} item${count === 1 ? '' : 's'}.`, { [at]: 'write' });
          }
        } else if (/^deq$/.test(op)) {
          if (count === 0) {
            removed.push(null);
            snap(3, 'deq: the queue is empty, so there is nothing to remove.');
          } else {
            const x = slots[head];
            removed.push(x);
            snap(4, `deq: take ${x} from slot ${head}.`, { [head]: 'compare' });
            slots[head] = null; head = (head + 1) % cap; count -= 1;
            snap(4, `head moves on to slot ${head}. ${x} has left the queue.`);
          }
        } else {
          snap(-1, `"${op}" is not an operation. Use enq n or deq.`);
        }
      }
      snap(5, `Done. The queue, front first, is ${items().join(', ') || 'empty'}.`);
      return { frames, result: { removed, rejected, queue: items() } };
    },
    gen(r) {
      const k = Math.floor(r() * 9), parts = [];
      for (let i = 0; i < k; i++) parts.push(r() < 0.5 ? 'enq ' + Math.floor(r() * 10) : 'deq');
      return { ops: parts.join(', '), cap: 1 + Math.floor(r() * 5) };
    },
    tests: [
      { input: { ops: 'enq 5, enq 7, deq, enq 2, deq', cap: 3 }, expect: { removed: [5, 7], rejected: [], queue: [2] } },
      { input: { ops: 'enq 1, enq 2, enq 3, enq 4, deq', cap: 3 }, expect: { removed: [1], rejected: [4], queue: [2, 3] } },
      { input: { ops: '', cap: 2 }, expect: { removed: [], rejected: [], queue: [] } },
      { input: { ops: 'deq', cap: 2 }, expect: { removed: [null], rejected: [], queue: [] } },
      { input: { ops: 'enq 1, enq 2, deq, enq 3, deq, deq, deq', cap: 2 }, expect: { removed: [1, 2, 3, null], rejected: [], queue: [] } },
    ],
  });

  /* ---------- 4. singly linked list: insert, delete and search ---------- */
  // Graph-view state for a list: nodes in a row, a null terminator, and the head labelled.
  const listState = (items, mark, line, note) => {
    const n = items.length;
    const x = (i) => (n ? 0.06 + 0.88 * (i / n) : 0.5);
    const nodes = items.map((it, i) => ({ id: it.id, label: String(it.v), x: x(i), y: 0.5 }));
    nodes.push({ id: 'nil', label: 'null', x: x(n), y: 0.5 });
    const edges = items.map((it, i) => [it.id, i + 1 < n ? items[i + 1].id : 'nil', 1]);
    const nodeLabel = {};
    if (n) nodeLabel[items[0].id] = 'head';
    return {
      line, note, nodes, edges, directed: true, weighted: false,
      nodeHl: Object.assign({}, mark || {}), edgeHl: {}, nodeLabel,
      side: [{ label: 'Values, head to tail', items: items.map((it) => it.v) }],
    };
  };
  A.add({
    id: 'singly-linked-list', name: 'Singly linked list insert, delete and search', domain: 'dsa', skill: 'dsa.linear', view: 'graph', family: 'Linear structures',
    summary: 'A singly linked list is a chain of nodes. Each node holds a value and a pointer to the next node, and only the head is known from outside. Inserting at the front takes constant time because only the head changes. Adding at the back, searching and deleting all walk from the head one node at a time, so their cost grows with the length. The lab counts every node it looks at, so you can compare the work of each operation.',
    complexity: [['Insert at head', 'O(1)'], ['Add at tail, search, delete', 'O(n): walk the chain'], ['Space', 'O(n), one pointer per node']],
    code: ['head = null (an empty list)', 'ins x: the new node points at the old head; it becomes the head', 'add x: walk from the head to the last node; link it to a new node', 'find x: cur = head; while cur is not null: if cur.value == x: return its position', 'del x: walk with a previous pointer; unlink the first node holding x', 'done: the list reads from head to tail'],
    inputs: [{ key: 'ops', label: 'Operations (ins n, add n, find n, del n)', type: 'text', default: 'ins 4, ins 2, add 7, find 2, del 4, find 4', max: 90 }],
    presets: [{ label: 'Build and delete', values: { ops: 'add 1, add 2, add 3, find 3, del 1' } }, { label: 'Missing value', values: { ops: 'ins 9, find 5, del 5' } }],
    run({ ops }) {
      let items = [];
      let serial = 0, visits = 0;
      const found = [], deleted = [], frames = [];
      const newNode = (v) => ({ id: 'n' + serial++, v });
      frames.push(listState(items, {}, 0, 'An empty list: head = null.'));
      for (const op of parseOps(ops)) {
        let m;
        if ((m = /^ins\s+(-?\d+)$/.exec(op))) {
          const node = newNode(Number(m[1]));
          items = [node].concat(items);
          frames.push(listState(items, { [node.id]: 'write' }, 1, `ins ${node.v}: the new node points at the old head and becomes the head. One step, whatever the length.`));
        } else if ((m = /^add\s+(-?\d+)$/.exec(op))) {
          const x = Number(m[1]), mark = {};
          for (let i = 0; i < items.length; i++) {
            visits++;
            frames.push(listState(items, Object.assign({}, mark, { [items[i].id]: 'active' }), 2, `add ${x}: walk from the head. ${items[i].v} is not the last node yet.`));
            mark[items[i].id] = 'visited';
          }
          const node = newNode(x);
          items = items.concat([node]);
          frames.push(listState(items, { [node.id]: 'write' }, 2, `The walk reached the end, so link the last node to ${x}.`));
        } else if ((m = /^find\s+(-?\d+)$/.exec(op))) {
          const x = Number(m[1]), mark = {};
          let at = -1;
          for (let i = 0; i < items.length; i++) {
            visits++;
            if (items[i].v === x) {
              at = i;
              frames.push(listState(items, Object.assign({}, mark, { [items[i].id]: 'found' }), 3, `find ${x}: match at position ${i}.`));
              break;
            }
            frames.push(listState(items, Object.assign({}, mark, { [items[i].id]: 'active' }), 3, `find ${x}: ${items[i].v} is not ${x}, so move to the next node.`));
            mark[items[i].id] = 'visited';
          }
          if (at < 0) frames.push(listState(items, Object.assign({}, mark, { nil: 'miss' }), 3, `find ${x}: the walk reached null, so ${x} is not in the list.`));
          found.push(at);
        } else if ((m = /^del\s+(-?\d+)$/.exec(op))) {
          const x = Number(m[1]), mark = {};
          let at = -1;
          for (let i = 0; i < items.length; i++) {
            visits++;
            if (items[i].v === x) { at = i; break; }
            frames.push(listState(items, Object.assign({}, mark, { [items[i].id]: 'active' }), 4, `del ${x}: ${items[i].v} is not ${x}. Keep walking, with a pointer to the node before.`));
            mark[items[i].id] = 'visited';
          }
          if (at >= 0) {
            frames.push(listState(items, Object.assign({}, mark, { [items[at].id]: 'removed' }), 4, `del ${x}: found it at position ${at}. The node before it will point past it.`));
            items = items.slice(0, at).concat(items.slice(at + 1));
            deleted.push(true);
            frames.push(listState(items, {}, 4, `Unlinked. The list is now ${items.map((it) => it.v).join(', ') || 'empty'}.`));
          } else {
            deleted.push(false);
            frames.push(listState(items, Object.assign({}, mark, { nil: 'miss' }), 4, `del ${x}: not in the list, so nothing is deleted.`));
          }
        } else {
          frames.push(listState(items, {}, -1, `"${op}" is not an operation. Use ins n, add n, find n or del n.`));
        }
      }
      frames.push(listState(items, {}, 5, `Done. The walk looked at ${visits} node${visits === 1 ? '' : 's'} in total.`));
      return { frames, result: { list: items.map((it) => it.v), found, deleted, visits } };
    },
    gen(r) {
      const kinds = ['ins', 'add', 'find', 'del'], k = Math.floor(r() * 7), parts = [];
      for (let i = 0; i < k; i++) parts.push(`${kinds[Math.floor(r() * 4)]} ${Math.floor(r() * 10)}`);
      return { ops: parts.join(', ') };
    },
    tests: [
      { input: { ops: 'ins 4, ins 2, add 7, find 2, del 4, find 4' }, expect: { list: [2, 7], found: [0, -1], deleted: [true], visits: 7 } },
      { input: { ops: '' }, expect: { list: [], found: [], deleted: [], visits: 0 } },
      { input: { ops: 'del 3' }, expect: { list: [], found: [], deleted: [false], visits: 0 } },
      { input: { ops: 'add 1, add 2, add 3, find 3, del 1' }, expect: { list: [2, 3], found: [2], deleted: [true], visits: 7 } },
    ],
  });

  /* ---------- 5. dynamic array: capacity doubling and amortised append ---------- */
  A.add({
    id: 'dynamic-array-resize', name: 'Dynamic array doubling and amortised append', domain: 'dsa', skill: 'dsa.complexity', view: 'array', family: 'Complexity analysis',
    summary: 'A dynamic array keeps a block of cells and a size. When the block is full, it allocates a block twice as large and copies every item across. One append can be expensive, but resizes are rare: the copies made so far add up to less than twice the number of appends. Dividing the total cost by the number of appends gives the amortised cost per append, which stays constant however many appends you make.',
    complexity: [['Single append, worst case', 'O(n), when a resize copies everything'], ['Amortised append', 'O(1)'], ['Space', 'O(n); at most about twice the items']],
    code: ['capacity = 1; size = 0', 'append(x): if size == capacity:', '  allocate 2 × capacity cells; copy all size items across', 'store x at index size; size += 1', 'done: amortised cost = total cost / number of appends'],
    inputs: [{ key: 'count', label: 'Number of appends', type: 'int', default: '9', lo: 0, hi: 24 }],
    presets: [{ label: 'Eight appends', values: { count: '8' } }, { label: 'Just past a doubling', values: { count: '5' } }],
    run({ count }) {
      let cap = 1, size = 0, cells = [null];
      const costs = [], resizes = [], frames = [];
      let total = 0;
      const row = (label, arr, hl) => ({ label, cells: arr.slice(), hl: hl || {} });
      const snap = (line, note, rows) => frames.push({ line, note, rows, vars: { size, capacity: cap } });
      snap(0, 'Capacity 1 and size 0: the array has one empty cell.', [row('array', cells)]);
      for (let x = 1; x <= count; x++) {
        snap(1, size === cap ? `Append ${x}: the array is full (size ${size} = capacity ${cap}).` : `Append ${x}: there is room (size ${size} < capacity ${cap}).`, [row('array', cells)]);
        let cost = 1;
        if (size === cap) {
          const oldCells = cells;
          const newCap = cap * 2;
          const copied = oldCells.slice(0, size).concat(Array(newCap - size).fill(null));
          cost = size + 1;
          cap = newCap;
          cells = copied;
          resizes.push(cap);
          const copyHl = {};
          for (let t = 0; t < size; t++) copyHl[t] = 'compare';
          snap(2, `Allocate capacity ${cap} and copy the ${size} old item${size === 1 ? '' : 's'} across: ${size} cop${size === 1 ? 'y' : 'ies'}.`, [row(`old (capacity ${oldCells.length})`, oldCells), row(`new (capacity ${cap})`, cells, copyHl)]);
        }
        cells[size] = x;
        size += 1;
        costs.push(cost);
        total += cost;
        snap(3, `Store ${x} at index ${size - 1}. This append cost ${cost}.`, [row('array', cells, { [size - 1]: 'write' })]);
      }
      const amortised = count ? r2(total / count) : 0;
      snap(4, `Done: ${count} append${count === 1 ? '' : 's'} cost ${total} in total, so the amortised cost is ${total} / ${count} = ${amortised}.`, [row('array', cells)]);
      return { frames, result: { capacity: cap, resizes, costs, total, amortised } };
    },
    gen(r) { return { count: Math.floor(r() * 21) }; },
    tests: [
      { input: { count: 0 }, expect: { capacity: 1, resizes: [], costs: [], total: 0, amortised: 0 } },
      { input: { count: 1 }, expect: { capacity: 1, resizes: [], costs: [1], total: 1, amortised: 1 } },
      { input: { count: 5 }, expect: { capacity: 8, resizes: [2, 4, 8], costs: [1, 2, 3, 1, 5], total: 12, amortised: 2.4 } },
      { input: { count: 8 }, expect: { capacity: 8, resizes: [2, 4, 8], costs: [1, 2, 3, 1, 5, 1, 1, 1], total: 15, amortised: 1.88 } },
    ],
  });


  /* ---------- 6. comparison sorting lower bound: decision trees and log2(n!) ---------- */
  const DT3 = [
    { id: 'R', label: 'a < b ?', children: ['Y', 'N'], edgeLabels: ['yes', 'no'] },
    { id: 'Y', label: 'b < c ?', children: ['abc', 'Yn'], edgeLabels: ['yes', 'no'] },
    { id: 'Yn', label: 'a < c ?', children: ['acb', 'cab'], edgeLabels: ['yes', 'no'] },
    { id: 'N', label: 'a < c ?', children: ['bac', 'Nn'], edgeLabels: ['yes', 'no'] },
    { id: 'Nn', label: 'b < c ?', children: ['bca', 'cba'], edgeLabels: ['yes', 'no'] },
    { id: 'abc', label: 'a<b<c', children: [] }, { id: 'acb', label: 'a<c<b', children: [] },
    { id: 'cab', label: 'c<a<b', children: [] }, { id: 'bac', label: 'b<a<c', children: [] },
    { id: 'bca', label: 'b<c<a', children: [] }, { id: 'cba', label: 'c<b<a', children: [] },
  ];
  const DT = {
    1: { root: 'L', nodes: [{ id: 'L', label: 'a', children: [] }], leaves: [['L', []]] },
    2: {
      root: 'R',
      nodes: [
        { id: 'R', label: 'a < b ?', children: ['L1', 'L2'], edgeLabels: ['yes', 'no'] },
        { id: 'L1', label: 'a<b', children: [] },
        { id: 'L2', label: 'b<a', children: [] },
      ],
      leaves: [['L1', ['R']], ['L2', ['R']]],
    },
    3: {
      root: 'R', nodes: DT3,
      leaves: [['abc', ['R', 'Y']], ['acb', ['R', 'Y', 'Yn']], ['cab', ['R', 'Y', 'Yn']], ['bac', ['R', 'N']], ['bca', ['R', 'N', 'Nn']], ['cba', ['R', 'N', 'Nn']]],
    },
  };
  A.add({
    id: 'comparison-lower-bound', name: 'Comparison sorting lower bound (decision tree)', domain: 'dsa', skill: 'dsa.complexity', view: 'tree', family: 'Complexity analysis',
    summary: 'Any sort that works only by comparing two items draws a decision tree. Each internal node is one comparison, each leaf is one final order, and there is a leaf for every possible input order. A tree of height h has at most 2^h leaves, so n items need at least log2(n!) comparisons in the worst case, rounded up to a whole number of comparisons. This lab draws the full tree for 1, 2 or 3 items. For larger n it shows the worst case instead: each yes-or-no answer leaves at least half of the remaining orders.',
    complexity: [['Worst case for any comparison sort', 'Ω(n log n), from log2(n!)'], ['Leaves of the decision tree', 'n!, one per input order'], ['Lab input', 'n up to 8']],
    code: ['orders = n! (the number of possible input orders)', 'worst = 0; while 2^worst < orders: worst += 1', 'bound = log2(orders); each comparison leaves at least half of the orders', 'after k comparisons, the worst answers leave at least ceil(orders / 2^k) orders', '  a leaf has one order left; its path is the answer for that input', 'done: any comparison sort needs at least worst comparisons in the worst case'],
    inputs: [{ key: 'n', label: 'Number of items n', type: 'int', default: '3', lo: 1, hi: 8 }],
    presets: [{ label: 'Three items (full tree)', values: { n: '3' } }, { label: 'Eight items (halving)', values: { n: '8' } }],
    run({ n }) {
      let orders = 1;
      for (let k = 2; k <= n; k++) orders *= k;
      let worst = 0;
      for (let p = 1; p < orders; p *= 2) worst++;
      const bound = r2(Math.log2(orders));
      const frames = [];
      const vars = { orders, worst };
      const single = (label) => [{ id: 'r', label, children: [] }];
      frames.push({ line: 0, note: `Sorting ${n} item${n === 1 ? '' : 's'}: there are ${n}! = ${orders} possible input orders, and each leaf of a decision tree is one of them.`, view: 'tree', root: 'r', nodes: single(`${orders} orders`), hl: { r: 'active' }, vars });
      frames.push({ line: 1, note: `The worst case is at least ${worst} comparisons, the smallest k with 2^k ≥ ${orders}.`, view: 'tree', root: 'r', nodes: single(`${orders} orders`), hl: { r: 'active' }, vars });
      frames.push({ line: 2, note: `log2(${orders}) ≈ ${bound}. Each yes-or-no answer keeps at least half of the orders, so the count must be at least ${bound}, which means at least ${worst} whole comparisons.`, view: 'tree', root: 'r', nodes: single(`log2 = ${bound}`), hl: { r: 'done' }, vars });
      if (DT[n]) {
        const t = DT[n];
        t.leaves.forEach(([leaf, path]) => {
          const hl = { [leaf]: 'final' };
          path.forEach((id) => { hl[id] = 'active'; });
          const k = path.length;
          const note = k === 0
            ? 'One item: there is only one order, so no comparison is needed.'
            : `Follow the answers from the top to reach ${t.nodes.find((x) => x.id === leaf).label}: ${k} comparison${k === 1 ? '' : 's'} for this order.`;
          frames.push({ line: 4, note, view: 'tree', root: t.root, nodes: t.nodes, hl, vars });
        });
      } else {
        // Larger n: a chain of halvings, one node per comparison in the worst case.
        const chain = [];
        const counts = [orders];
        for (let i = 1; i <= worst; i++) counts.push(Math.ceil(counts[i - 1] / 2));
        for (let i = 0; i <= worst; i++) {
          const label = i === 0 ? `${orders} orders` : (i === worst ? '1 order' : `≥ ${counts[i]}`);
          chain.push({ id: `c${i}`, label, children: i < worst ? [`c${i + 1}`] : [] });
        }
        for (let i = 0; i < worst; i++) {
          frames.push({ line: 3, note: `After ${i} comparison${i === 1 ? '' : 's'}, the worst answers have left at least ${counts[i]} order${counts[i] === 1 ? '' : 's'}. One more comparison leaves at least ${counts[i + 1]}.`, view: 'tree', root: 'c0', nodes: chain, hl: { [`c${i}`]: 'active' }, vars });
        }
        frames.push({ line: 4, note: `Halving ends with one order after ${worst} steps, so the worst case is ${worst} comparisons.`, view: 'tree', root: 'c0', nodes: chain, hl: { [`c${worst}`]: 'final' }, vars });
      }
      frames.push({ line: 5, note: `Done: sorting ${n} item${n === 1 ? '' : 's'} needs at least ${worst} comparison${worst === 1 ? '' : 's'} in the worst case, and log2(${orders}) ≈ ${bound} is the bound.`, view: 'tree', root: 'r', nodes: single(`${worst} comparisons`), hl: { r: 'done' }, vars });
      return { frames, result: { orders, bound, worst } };
    },
    gen(r) { return { n: 1 + Math.floor(r() * 5) }; },
    tests: [
      { input: { n: 3 }, expect: { orders: 6, bound: 2.58, worst: 3 } },
      { input: { n: 1 }, expect: { orders: 1, bound: 0, worst: 0 } },
      { input: { n: 4 }, expect: { orders: 24, bound: 4.58, worst: 5 } },
      { input: { n: 8 }, expect: { orders: 40320, bound: 15.3, worst: 16 } },
    ],
  });

  /* ---------- 7. master theorem: T(n) = a·T(n/b) + n^k ---------- */
  A.add({
    id: 'master-theorem', name: 'Master theorem for recurrences', domain: 'dsa', skill: 'dsa.complexity', view: 'table', family: 'Complexity analysis',
    summary: 'The master theorem gives the running time of a divide-and-conquer recurrence T(n) = a·T(n/b) + n^k, where a subproblems each have size n/b and the work outside the recursion is n^k. Compare k with c = log_b(a). If k is smaller, the leaves dominate and T is Θ(n^c); if they are equal, every level costs the same and T has an extra log n; if k is larger, the root dominates and T is Θ(n^k). The exponent c is shown rounded to 2 decimal places, so Θ(n^1.58) for a = 3, b = 2 stands for log₂3 ≈ 1.58496. The lab builds the recursion table level by level, then classifies the case.',
    complexity: [['Classifies', 'T(n) = a·T(n/b) + n^k with a ≥ 1, b > 1, k ≥ 0'], ['Not covered', 'extra log factors in f(n), and f(n) that is not a pure power'], ['Lab numbers', 'a, b, k as whole numbers in the ranges given']],
    code: ['T(n) = a·T(n/b) + n^k; level i has a^i subproblems of size n/b^i', 'level i: a^i subproblems, each of size n/b^i', 'c = log_b(a): compare k with c by comparing b^k with a', '  case 1 (k < c): leaves dominate; T = Θ(n^c)', '  case 2 (k = c): each level costs the same; T = Θ(n^c log n)', '  case 3 (k > c): the root dominates; T = Θ(n^k)', 'done: report the case and the bound'],
    inputs: [
      { key: 'a', label: 'a (subproblems)', type: 'int', default: '2', lo: 1, hi: 8 },
      { key: 'b', label: 'b (shrink factor)', type: 'int', default: '2', lo: 2, hi: 8 },
      { key: 'k', label: 'k (exponent of the work)', type: 'int', default: '1', lo: 0, hi: 4 },
    ],
    presets: [{ label: 'Merge sort', values: { a: '2', b: '2', k: '1' } }, { label: 'Binary search', values: { a: '1', b: '2', k: '0' } }, { label: 'Leaves dominate', values: { a: '8', b: '2', k: '2' } }],
    run({ a, b, k }) {
      const p = Math.pow(b, k);
      const cs = r2(Math.log(a) / Math.log(b));
      let cas, bound;
      if (p < a) { cas = 1; bound = `Θ(n^${cs})`; }
      else if (p === a) { cas = 2; bound = k === 0 ? 'Θ(log n)' : (k === 1 ? 'Θ(n log n)' : `Θ(n^${k} log n)`); }
      else { cas = 3; bound = `Θ(n^${k})`; }
      const cols = ['Level i', 'Subproblems (a^i)', 'Size of each (n / b^i)', 'Work on level i (× n^k)'];
      const cases = [['1', 'k < log_b a', 'Θ(n^c), c = log_b a'], ['2', 'k = log_b a', 'Θ(n^c log n)'], ['3', 'k > log_b a', 'Θ(n^k)']];
      const frames = [], rows = [];
      frames.push({ line: 0, note: `T(n) = ${a}·T(n/${b}) + n^${k}. Each level of the recursion tree does a^i pieces of work, each (n/b^i)^k.`, cols, rows: [] });
      for (let i = 0; i <= 4; i++) {
        const num = Math.pow(a, i), den = Math.pow(b, i * k);
        rows.push([String(i), String(num), `n / ${Math.pow(b, i)}`, den === 1 ? String(num) : `${num}/${den}`]);
        frames.push({ line: 1, note: `Level ${i}: ${num} subproblem${num === 1 ? '' : 's'}, each of size n / ${Math.pow(b, i)}. Its work is ${num}/${den} times n^k (a^i over b^(ik)).`, cols, rows: rows.map((r) => r.slice()), hl: { [`${i},3`]: 'active' } });
      }
      frames.push({ line: 2, note: `Work out b^k = ${b}^${k} = ${p}. The case depends on whether it is below, equal to, or above a = ${a}.`, cols, rows: rows.map((r) => r.slice()), hl: {} });
      frames.push({ line: 2, note: `Compare k with c = log_b a by comparing b^k = ${p} with a = ${a}.`, cols, rows: rows.map((r) => r.slice()), hl: {} });
      const hl = { [`${cas - 1},0`]: 'done', [`${cas - 1},1`]: 'done', [`${cas - 1},2`]: 'done' };
      const caseNote = cas === 1 ? `${p} < ${a}: the leaves dominate, so T(n) = ${bound}.${cas === 1 ? ' The exponent is rounded to 2 decimal places for display.' : ''}` : (cas === 2 ? `${p} = ${a}: every level costs the same, so T(n) = ${bound}.` : `${p} > ${a}: the root dominates, so T(n) = ${bound}.`);
      frames.push({ line: cas + 2, note: caseNote, cols, rows: rows.map((r) => r.slice()), hl: {}, also: [{ view: 'table', title: 'The three cases', cols: ['Case', 'Condition', 'Result'], rows: cases.map((r) => r.slice()), hl }] });
      frames.push({ line: 6, note: `Done: case ${cas}, T(n) = ${bound}.`, cols, rows: rows.map((r) => r.slice()), hl: {} });
      return { frames, result: { case: cas, logba: cs, bound } };
    },
    gen(r) { return { a: 1 + Math.floor(r() * 8), b: 2 + Math.floor(r() * 7), k: Math.floor(r() * 5) }; },
    tests: [
      { input: { a: 2, b: 2, k: 1 }, expect: { case: 2, logba: 1, bound: 'Θ(n log n)' } },
      { input: { a: 8, b: 2, k: 2 }, expect: { case: 1, logba: 3, bound: 'Θ(n^3)' } },
      { input: { a: 1, b: 2, k: 0 }, expect: { case: 2, logba: 0, bound: 'Θ(log n)' } },
      { input: { a: 1, b: 2, k: 2 }, expect: { case: 3, logba: 0, bound: 'Θ(n^2)' } },
      { input: { a: 3, b: 2, k: 1 }, expect: { case: 1, logba: 1.58, bound: 'Θ(n^1.58)' } },
    ],
  });

  /* ---------- 8. binary search on the answer: minimum capacity to ship in D days ---------- */
  A.add({
    id: 'binary-search-answer', name: 'Binary search on the answer (ship in D days)', domain: 'dsa', skill: 'dsa.complexity', view: 'array', family: 'Searching',
    summary: 'Sometimes the thing you search for is a number, not a position in an array. Here the question is: what is the smallest ship capacity that can carry the parcels, in their given order, within D days? A capacity that works also works when it is larger, so the answers that work form a block of values above some threshold. Binary search finds that threshold: test the middle value with a quick greedy check, then keep the half that could contain the answer. That monotone yes-or-no test (once it says yes for one capacity, it says yes for every larger one) is what makes binary search valid here.',
    complexity: [['Time', 'O(n · log(sum of weights)) for n parcels'], ['Check of one capacity', 'O(n) greedy days'], ['Space', 'O(1) besides the input']],
    code: ['lo = heaviest parcel; hi = total weight (the answer lies between them)', 'while lo < hi:', '  mid = floor((lo + hi) / 2); days = days needed with capacity mid', '  if days ≤ D: hi = mid (mid works; try smaller)', '  else: lo = mid + 1 (mid is too small)', 'days needed: fill each day in order; start a new day when a parcel would overflow', 'done: lo is the smallest capacity that works'],
    inputs: [
      { key: 'weights', label: 'Parcel weights, in order', type: 'numbers', default: '3 2 4 1 5 2', max: 12, min: 0, lo: 1, hi: 20, int: true },
      { key: 'days', label: 'Days D', type: 'int', default: '3', lo: 1, hi: 12 },
    ],
    presets: [{ label: 'Classic', values: { weights: '3 2 4 1 5 2', days: '3' } }, { label: 'One day only', values: { weights: '4 8 6', days: '1' } }],
    run({ weights, days }) {
      const w = weights.slice();
      const maxW = w.length ? Math.max(...w) : 0;
      const sum = w.reduce((s, x) => s + x, 0);
      let lo = maxW, hi = sum;
      const tried = [], frames = [];
      const vars = () => ({ lo, hi, days });
      const side = () => [{ label: 'Probe log', items: tried.map(([c, ok]) => `${c}: ${ok ? 'fits' : 'too many days'}`) }];
      const KINDS3 = ['done', 'frontier', 'compare'];
      const probe = (c) => {
        let day = 1, load = 0;
        const dayOf = [];
        w.forEach((x, i) => {
          let note;
          if (load + x > c) {
            note = `Package ${x} would make day ${day} carry ${load + x} > ${c}, so it starts day ${day + 1}.`;
            day += 1; load = 0;
          } else {
            note = `Package ${x} joins day ${day}; its load becomes ${load + x}.`;
          }
          load += x;
          dayOf.push(day);
          const hl = {};
          dayOf.forEach((d, j) => { hl[j] = KINDS3[(d - 1) % 3]; });
          hl[i] = 'active';
          frames.push({ line: 5, note: `Capacity ${c}: ${note}`, rows: [{ label: 'parcels', cells: w.slice(), hl }], vars: Object.assign({ capacity: c, day }, vars()), side: side() });
        });
        return day;
      };
      frames.push({ line: 0, note: `The answer lies between the heaviest parcel (${maxW}) and the total weight (${sum}).`, rows: [{ label: 'parcels', cells: w.slice(), hl: {} }], vars: vars(), side: side() });
      while (lo < hi) {
        const mid = Math.floor((lo + hi) / 2);
        frames.push({ line: 2, note: `Try the middle capacity ${mid}.`, rows: [{ label: 'parcels', cells: w.slice(), hl: {} }], vars: Object.assign({ mid }, vars()), side: side() });
        const need = probe(mid);
        const ok = need <= days;
        tried.push([mid, ok]);
        if (ok) hi = mid; else lo = mid + 1;
        frames.push({ line: ok ? 3 : 4, note: ok ? `${mid} needs ${need} day${need === 1 ? '' : 's'}, which is within ${days}. Keep the lower half.` : `${mid} needs ${need} days, more than ${days}. Keep the upper half.`, rows: [{ label: 'parcels', cells: w.slice(), hl: {} }], vars: vars(), side: side() });
      }
      frames.push({ line: 6, note: `Done: the smallest capacity that ships in ${days} day${days === 1 ? '' : 's'} is ${lo}.`, rows: [{ label: 'parcels', cells: w.slice(), hl: {} }], vars: vars(), side: side() });
      return { frames, result: { capacity: lo, tried } };
    },
    gen(r) {
      const k = Math.floor(r() * 8);
      return { weights: H.ints(r, k, 1, 9), days: 1 + Math.floor(r() * 4) };
    },
    tests: [
      { input: { weights: [3, 2, 4, 1, 5, 2], days: 3 }, expect: { capacity: 7, tried: [[11, true], [8, true], [6, false], [7, true]] } },
      { input: { weights: [10], days: 1 }, expect: { capacity: 10, tried: [] } },
      { input: { weights: [1, 2, 3, 4, 5], days: 1 }, expect: { capacity: 15, tried: [[10, false], [13, false], [14, false]] } },
      { input: { weights: [], days: 2 }, expect: { capacity: 0, tried: [] } },
    ],
  });

  /* ---------- 9. simplified Timsort: natural runs, minimum run length, and stack merging ---------- */
  A.add({
    id: 'timsort-lite', name: 'Run detection and merging (simplified Timsort)', domain: 'dsa', skill: 'dsa.sorting', view: 'array', family: 'Sorting',
    summary: 'Timsort sorts real data quickly because real data is often partly ordered. It finds runs that are already in order, makes short runs longer with insertion sort, and then merges neighbouring runs. A stack of runs keeps the merges balanced: when the lengths break a simple rule, the two runs that cause the trouble are merged. Merging equal items keeps the left one first, so the sort is stable. This lab uses a fixed minimum run of 4 and only non-decreasing runs: it never reverses a strictly descending run, as production Timsort does, and it has none of the galloping merges that production Timsort uses.',
    complexity: [['Time, worst and average', 'O(n log n)'], ['Time, already ordered', 'O(n)'], ['Extra space', 'O(n) for the merge copy'], ['Stable', 'yes']],
    code: ['MIN_RUN = 4; the stack of runs is empty', 'start = 0', 'while start < n: extend the non-decreasing run from start', '  if the run has fewer than MIN_RUN items: insertion-sort up to MIN_RUN', '  push the run; while X ≤ Y+Z (then merge X,Y if X < Z, else Y,Z) or Y ≤ Z: merge', 'merge(left, right): take the smaller head; the left wins ties', 'done: merge the rest of the stack, top first; a is sorted'],
    inputs: [{ key: 'arr', label: 'Numbers to sort', type: 'numbers', default: '5 9 1 4 3 8 7 2 6 0', max: 12, min: 0, int: true, lo: -9, hi: 20 }],
    presets: [{ label: 'Descending', values: { arr: '9 8 7 6 5 4 3 2 1 0' } }, { label: 'Nearly sorted', values: { arr: '1 3 2 4 6 5 7 8' } }],
    run({ arr }) {
      const a = arr.slice(), n = a.length, MIN = 4, frames = [];
      const runs = [], merges = [], stack = [];
      const stackSide = () => [{ label: 'Stack of runs (bottom first, lengths)', items: stack.map((r) => String(r.len)) }];
      const snap = (line, note, hl, ptr) => frames.push({ line, note, rows: [{ label: 'a', cells: a.slice(), hl: hl || {}, ptr: ptr || {} }], side: stackSide() });
      const mergeAt = (i) => {
        const L = stack[i], R = stack[i + 1];
        const left = a.slice(L.s, L.s + L.len);
        const rs = L.s + L.len;
        let x = 0, y = 0, k = L.s;
        while (x < left.length && y < R.len) {
          const rv = a[rs + y];
          if (left[x] <= rv) { a[k] = left[x]; x += 1; } else { a[k] = rv; y += 1; }
          k += 1;
          const hl = { [k - 1]: 'write' };
          if (x < left.length) hl[L.s + x] = hl[L.s + x] || 'frontier';
          frames.push({ line: 5, note: `Merge runs of ${L.len} and ${R.len}: the smaller head goes next.`, rows: [{ label: 'a', cells: a.slice(), hl }, { label: 'left copy', cells: left.slice(), hl: x < left.length ? { [x]: 'active' } : {} }], side: stackSide() });
        }
        while (x < left.length) { a[k] = left[x]; x += 1; k += 1; }
        merges.push([L.len, R.len]);
        stack.splice(i, 2, { s: L.s, len: L.len + R.len });
      };
      snap(0, `MIN_RUN is ${MIN}. The stack of runs starts empty.`);
      let start = 0;
      while (start < n) {
        let end = start + 1;
        while (end < n && a[end - 1] <= a[end]) end += 1;
        let len = end - start;
        const runHl = {};
        for (let t = start; t < end; t++) runHl[t] = 'frontier';
        snap(2, `Start a run at index ${start}. It continues while the items do not decrease: length ${len}.`, runHl, { start, end });
        if (len < MIN) {
          const target = Math.min(start + MIN, n);
          for (let i = start + 1; i < target; i++) {
            const key = a[i];
            let k = i - 1;
            while (k >= start && a[k] > key) { a[k + 1] = a[k]; k -= 1; }
            a[k + 1] = key;
            snap(3, `The run is short, so insert ${key} into the sorted block starting at ${start}.`, { [k + 1]: 'write' }, { start, end: target });
          }
          len = target - start;
        }
        runs.push(len);
        stack.push({ s: start, len });
        snap(4, `Push a run of length ${len} onto the stack.`, {}, { start });
        for (;;) {
          const m = stack.length;
          if (m >= 3 && stack[m - 3].len <= stack[m - 2].len + stack[m - 1].len) {
            mergeAt(stack[m - 3].len < stack[m - 1].len ? m - 3 : m - 2);
          } else if (m >= 2 && stack[m - 2].len <= stack[m - 1].len) {
            mergeAt(m - 2);
          } else {
            break;
          }
        }
        start += len;
      }
      while (stack.length > 1) {
        mergeAt(stack.length - 2);
      }
      frames.push({ line: 6, note: 'Done. The stack holds one run covering the whole row, so a is sorted.', rows: [{ label: 'a', cells: a.slice(), hl: a.reduce((h, _, i) => Object.assign(h, { [i]: 'done' }), {}) }], side: stackSide() });
      return { frames, result: { sorted: a.slice(), runs, merges } };
    },
    gen(r) { return { arr: H.ints(r, Math.floor(r() * 13), -9, 20) }; },
    tests: [
      { input: { arr: [] }, expect: { sorted: [], runs: [], merges: [] } },
      { input: { arr: [3] }, expect: { sorted: [3], runs: [1], merges: [] } },
      { input: { arr: [1, 2, 3, 4, 5] }, expect: { sorted: [1, 2, 3, 4, 5], runs: [5], merges: [] } },
      { input: { arr: [5, 4, 3, 2, 1] }, expect: { sorted: [1, 2, 3, 4, 5], runs: [4, 1], merges: [[4, 1]] } },
      { input: { arr: [2, 1, 2, 1] }, expect: { sorted: [1, 1, 2, 2], runs: [4], merges: [] } },
    ],
  });

  /* ---------- 10. introsort: quicksort with a depth limit, heapsort fallback and insertion sort for small ranges ---------- */
  A.add({
    id: 'introsort', name: 'Introsort (quicksort, heapsort fallback)', domain: 'dsa', skill: 'dsa.sorting', view: 'array', family: 'Sorting',
    summary: 'Quicksort is fast on average but can slow to n² when its pivots are unlucky. Introsort keeps quicksort, counts how deep the recursion goes, and switches to heapsort when the depth passes a limit of 2 × floor(log2 n). Small ranges of three or fewer items are sorted by insertion sort. The pivot is the median of the first, middle and last items. The result is never worse than n log n, and it is not stable. This lab version is simpler than production code: it uses Lomuto partitioning (one scan that moves each smaller item to the front, then places the pivot), and heapsort runs only when the depth limit is reached.',
    complexity: [['Time, worst case', 'O(n log n), because of the depth limit'], ['Time, typical', 'O(n log n)'], ['Extra space', 'O(log n) for the recursion'], ['Stable', 'no']],
    code: ['depth limit = 2 × floor(log2 n)', 'sort(lo, hi, depth) on the inclusive range [lo, hi]:', '  if the range has 3 or fewer items: insertion-sort it; return', '  if depth == 0: heapsort the range (the fallback); return', '  pivot = median of a[lo], a[mid], a[hi]; move it to a[hi]', '  Lomuto partition around the pivot; its final index is p', '  sort(lo, p-1, depth-1); sort(p+1, hi, depth-1)', 'done: a is sorted'],
    inputs: [{ key: 'arr', label: 'Numbers to sort', type: 'numbers', default: '5 2 9 1 7 3 8 4 6', max: 12, min: 0, int: true, lo: -9, hi: 20 }],
    presets: [{ label: 'Reversed', values: { arr: '9 8 7 6 5 4 3 2 1' } }, { label: 'All equal', values: { arr: '2 2 2 2' } }],
    run({ arr }) {
      const a = arr.slice(), n = a.length, frames = [], pivots = [];
      let heapsorts = 0;
      let lg = 0;
      for (let p = 2; p <= n; p *= 2) lg += 1;
      const maxDepth = 2 * lg;
      const swap = (i, j) => { const t = a[i]; a[i] = a[j]; a[j] = t; };
      const snap = (line, note, hl, ptr, depth) => frames.push({ line, note, rows: [{ label: 'a', cells: a.slice(), hl: hl || {}, ptr: ptr || {} }], vars: { depth: depth == null ? maxDepth : depth } });
      const insertion = (lo, hi, depth) => {
        for (let i = lo + 1; i <= hi; i++) {
          const key = a[i];
          let k = i - 1;
          while (k >= lo && a[k] > key) { a[k + 1] = a[k]; k -= 1; }
          a[k + 1] = key;
          snap(2, `Insertion sort on [${lo}, ${hi}]: place ${key} at index ${k + 1}.`, { [k + 1]: 'write' }, { lo, hi }, depth);
        }
      };
      const siftDown = (lo, root, size) => {
        for (;;) {
          let child = 2 * root + 1;
          if (child >= size) return;
          if (child + 1 < size && a[lo + child + 1] > a[lo + child]) child += 1;
          if (a[lo + child] > a[lo + root]) { swap(lo + child, lo + root); root = child; } else return;
        }
      };
      const heapsort = (lo, hi, depth) => {
        const m = hi - lo + 1;
        for (let s = Math.floor(m / 2) - 1; s >= 0; s--) siftDown(lo, s, m);
        snap(3, `Heapsort on [${lo}, ${hi}]: the heap is built; now take the largest to the end each time.`, {}, { lo, hi }, depth);
        for (let end = m - 1; end >= 1; end--) {
          swap(lo, lo + end);
          siftDown(lo, 0, end);
          snap(3, `Move the largest item to index ${lo + end} and sift the new root down.`, { [lo + end]: 'done' }, { lo, hi }, depth);
        }
      };
      const sortRange = (lo, hi, depth) => {
        if (hi - lo + 1 <= 3) { insertion(lo, hi, depth); return; }
        if (depth === 0) { heapsorts += 1; heapsort(lo, hi, depth); return; }
        const mid = lo + Math.floor((hi - lo) / 2);
        const cand = [[a[lo], 0, lo], [a[mid], 1, mid], [a[hi], 2, hi]].sort((x, y) => (x[0] - y[0]) || (x[1] - y[1]));
        const pick = cand[1][2];
        swap(pick, hi);
        snap(4, `The median of the three candidates (first, middle and last item) is ${a[hi]}: it moves to the end of [${lo}, ${hi}] as the pivot.`, { [hi]: 'pivot' }, { lo, hi }, depth);
        let p = lo;
        for (let j = lo; j < hi; j++) {
          if (a[j] < a[hi]) { swap(j, p); p += 1; }
          snap(5, `Compare ${a[j]} with the pivot ${a[hi]}.`, { [hi]: 'pivot', [j]: 'compare' }, { lo, hi, p, j }, depth);
        }
        swap(p, hi);
        pivots.push(p);
        snap(5, `The pivot is in its final place, index ${p}.`, { [p]: 'done' }, { lo, hi, p }, depth);
        sortRange(lo, p - 1, depth - 1);
        sortRange(p + 1, hi, depth - 1);
      };
      snap(0, `Depth limit is 2 × floor(log2 ${n}) = ${maxDepth}.`);
      if (n > 0) sortRange(0, n - 1, maxDepth);
      snap(7, 'Done: a is sorted.');
      return { frames, result: { sorted: a.slice(), pivots, heapsorts } };
    },
    gen(r) { return { arr: H.ints(r, Math.floor(r() * 11), -5, 9) }; },
    tests: [
      { input: { arr: [] }, expect: { sorted: [], pivots: [], heapsorts: 0 } },
      { input: { arr: [7] }, expect: { sorted: [7], pivots: [], heapsorts: 0 } },
      { input: { arr: [3, 1, 2] }, expect: { sorted: [1, 2, 3], pivots: [], heapsorts: 0 } },
      { input: { arr: [4, 3, 2, 1] }, expect: { sorted: [1, 2, 3, 4], pivots: [2], heapsorts: 0 } },
      { input: { arr: [5, 4, 3, 2, 1] }, expect: { sorted: [1, 2, 3, 4, 5], pivots: [2], heapsorts: 0 } },
      { input: { arr: [2, 2, 2, 2] }, expect: { sorted: [2, 2, 2, 2], pivots: [0], heapsorts: 0 } },
    ],
  });

  /* ---------- 11. counting inversions with merge sort ---------- */
  A.add({
    id: 'inversion-count', name: 'Counting inversions with merge sort', domain: 'dsa', skill: 'dsa.sorting', view: 'array', family: 'Sorting',
    summary: 'An inversion is a pair of positions i < j where the item at i is bigger than the item at j. Counting them by checking every pair takes about n²/2 comparisons. Merge sort finds the same number faster: when two sorted halves are merged and a right-hand item is taken before some left-hand items, every one of those left items forms an inversion with it. Equal items are not inversions, so the left item is taken first on ties.',
    complexity: [['Time', 'O(n log n)'], ['Extra space', 'O(n) for the merge copies'], ['Compare with', 'O(n²) for checking every pair']],
    code: ['count(lo, hi) on the half-open range [lo, hi)', '  if fewer than 2 items: return 0', '  split at mid; count the left half and the right half', '  merge: a right item taken before the rest of the left adds that many left items', 'done: total inversions = the sum of all counts'],
    inputs: [{ key: 'arr', label: 'Numbers', type: 'numbers', default: '2 4 1 3 5', max: 12, min: 0, int: true, lo: 0, hi: 9 }],
    presets: [{ label: 'Reversed', values: { arr: '5 4 3 2 1' } }, { label: 'Equal items', values: { arr: '3 3 3 1 1' } }],
    run({ arr }) {
      const a = arr.slice(), frames = [], byMerge = [];
      let total = 0;
      const mergeRange = (lo, mid, hi) => {
        const L = a.slice(lo, mid), R = a.slice(mid, hi);
        frames.push({ line: 3, note: `Both halves are sorted now. Merge [${lo}, ${mid}) and [${mid}, ${hi}), counting the jumps as we go.`, rows: [{ label: 'a', cells: a.slice(), hl: {} }], vars: { 'inversions so far': total } });
        let i = 0, j = 0, k = lo, cnt = 0;
        const frame = (note, hl) => frames.push({
          line: 3, note,
          rows: [{ label: 'a', cells: a.slice(), hl }, { label: 'left', cells: L.slice(), hl: i < L.length ? { [i]: 'active' } : {} }, { label: 'right', cells: R.slice(), hl: j < R.length ? { [j]: 'active' } : {} }],
          vars: { 'inversions in this merge': cnt, 'inversions so far': total + cnt },
        });
        while (i < L.length && j < R.length) {
          if (L[i] <= R[j]) {
            a[k] = L[i]; i += 1;
            frame(`${a[k]} from the left is not bigger than ${R[j]}: take it.`, { [k]: 'write' });
          } else {
            cnt += L.length - i;
            a[k] = R[j];
            frame(`${R[j]} from the right is smaller than ${L[i]}, so it jumps ${L.length - i} left item${L.length - i === 1 ? '' : 's'}. Each one is an inversion.`, { [k]: 'write' });
            j += 1;
          }
          k += 1;
        }
        while (i < L.length) { a[k] = L[i]; i += 1; k += 1; }
        while (j < R.length) { a[k] = R[j]; j += 1; k += 1; }
        return cnt;
      };
      const sortRange = (lo, hi) => {
        if (hi - lo <= 1) return 0;
        const mid = lo + Math.floor((hi - lo) / 2);
        let c = sortRange(lo, mid);
        c += sortRange(mid, hi);
        const m = mergeRange(lo, mid, hi);
        byMerge.push(m);
        return c + m;
      };
      frames.push({ line: 0, note: 'Split the row in halves until single items remain, then merge the sorted halves and count as we go.', rows: [{ label: 'a', cells: a.slice(), hl: {} }], vars: { 'inversions so far': 0 } });
      total = sortRange(0, a.length);
      frames.push({ line: 4, note: `Done: ${total} inversion${total === 1 ? '' : 's'} in total.`, rows: [{ label: 'a', cells: a.slice(), hl: a.reduce((h, _, t) => Object.assign(h, { [t]: 'done' }), {}) }], vars: { 'inversions so far': total } });
      return { frames, result: { inversions: total, byMerge, sorted: a.slice() } };
    },
    gen(r) { return { arr: H.ints(r, Math.floor(r() * 11), 0, 9) }; },
    tests: [
      { input: { arr: [2, 4, 1, 3, 5] }, expect: { inversions: 3, byMerge: [0, 0, 0, 3], sorted: [1, 2, 3, 4, 5] } },
      { input: { arr: [3, 2, 1] }, expect: { inversions: 3, byMerge: [1, 2], sorted: [1, 2, 3] } },
      { input: { arr: [] }, expect: { inversions: 0, byMerge: [], sorted: [] } },
      { input: { arr: [1, 1, 1] }, expect: { inversions: 0, byMerge: [0, 0], sorted: [1, 1, 1] } },
      { input: { arr: [7] }, expect: { inversions: 0, byMerge: [], sorted: [7] } },
    ],
  });

  /* ---------- 12. largest rectangle in a histogram (monotonic stack) ---------- */
  A.add({
    id: 'largest-rectangle', name: 'Largest rectangle in a histogram', domain: 'dsa', skill: 'dsa.linear', view: 'array', family: 'Stack patterns',
    summary: 'Each bar of a histogram is a column of a given height. The largest rectangle that fits under the bars is found with a stack of bar positions whose heights are not yet settled. When a bar shorter than the top of the stack arrives, the taller bars on top can extend no further right, so each is popped and its rectangle is measured. A zero-height bar is added at the end to empty the stack.',
    complexity: [['Time', 'O(n): each bar is pushed and popped once'], ['Extra space', 'O(n) for the stack'], ['Brute force for comparison', 'O(n²)']],
    code: ['stack = empty; best = 0', 'for i from 0 to n, where h[n] = 0: cur = h[i]', '  while stack is not empty and h[top] > cur:', '    pop top t; left = (new top + 1), or 0 if the stack is empty', '    area = h[t] × (i − left); keep it only if it beats the best so far (ties keep the earlier one)', '  push i (only when i < n)', 'done: best is the largest rectangle'],
    inputs: [{ key: 'heights', label: 'Bar heights, left to right', type: 'numbers', default: '2 1 5 6 2 3', max: 12, min: 0, int: true, lo: 0, hi: 9 }],
    presets: [{ label: 'Tall middle', values: { heights: '2 1 5 6 2 3' } }, { label: 'Flat', values: { heights: '3 3 3' } }],
    run({ heights }) {
      const h = heights.slice(), n = h.length, frames = [], popped = [], st = [];
      let best = 0, bestRect = null;
      const side = () => [{ label: 'Stack (bar indices)', items: st.map(String) }];
      const snap = (line, note, hl, i) => frames.push({ line, note, rows: [{ label: 'bars', cells: h.slice(), hl: hl || {}, ptr: { i } }], side: side(), vars: { best } });
      snap(0, n ? 'Scan the bars from left to right with an empty stack.' : 'There are no bars, so the largest rectangle has area 0.', {}, 0);
      for (let i = 0; i <= n; i++) {
        const cur = i < n ? h[i] : 0;
        snap(1, i < n ? `Bar ${i} has height ${cur}.` : 'The extra bar at the end has height 0, which empties the stack.', i < n ? { [i]: 'active' } : {}, i);
        while (st.length && h[st[st.length - 1]] > cur) {
          const t = st.pop(), ht = h[t];
          const left = st.length ? st[st.length - 1] + 1 : 0;
          const width = i - left;
          const area = ht * width;
          popped.push([ht, left, i - 1]);
          frames.push({ line: 4, note: `Bar ${t} (height ${ht}) cannot reach past bar ${i}. Its rectangle covers ${left} to ${i - 1}: ${ht} × ${width} = ${area}.`, rows: [{ label: 'bars', cells: h.slice(), hl: { [t]: 'removed' }, ptr: { i } }], side: side(), vars: { best, area } });
          if (area > best) { best = area; bestRect = [left, i - 1]; }
        }
        if (i < n) {
          st.push(i);
          snap(5, `Push bar ${i} onto the stack.`, { [i]: 'frontier' }, i);
        }
      }
      snap(6, `Done: the largest rectangle has area ${best}.`, {}, n);
      return { frames, result: { area: best, left: bestRect ? bestRect[0] : null, right: bestRect ? bestRect[1] : null, popped } };
    },
    gen(r) { return { heights: H.ints(r, Math.floor(r() * 10), 0, 6) }; },
    tests: [
      { input: { heights: [2, 1, 5, 6, 2, 3] }, expect: { area: 10, left: 2, right: 3, popped: [[2, 0, 0], [6, 3, 3], [5, 2, 3], [3, 5, 5], [2, 2, 5], [1, 0, 5]] } },
      { input: { heights: [] }, expect: { area: 0, left: null, right: null, popped: [] } },
      { input: { heights: [4] }, expect: { area: 4, left: 0, right: 0, popped: [[4, 0, 0]] } },
      { input: { heights: [0, 0] }, expect: { area: 0, left: null, right: null, popped: [] } },
      { input: { heights: [3, 3] }, expect: { area: 6, left: 0, right: 1, popped: [[3, 1, 1], [3, 0, 1]] } },
    ],
  });

  /* ---------- 13. doubly and circular linked lists ---------- */
  A.add({
    id: 'doubly-circular-list', name: 'Doubly and circular linked lists', domain: 'dsa', skill: 'dsa.linear', view: 'graph', family: 'Linear structures',
    summary: 'A doubly linked list gives every node two pointers, next and prev, so you can walk in either direction. Adding at the back or front is constant time, because the tail and head are known. A circular list joins the last node back to the first, so there is no end to reach, and walking round it needs a stop count. The lab draws next arrows and labels the head and tail, and it lists each node\'s prev pointer.',
    complexity: [['Add at front or back', 'O(1) with head and tail pointers'], ['Delete a known node', 'O(1)'], ['Search', 'O(n): walk from the head']],
    code: ['empty list: head = tail = null', 'add x: new.prev = tail; tail.next = new; tail = new', 'push x: new.next = head; head.prev = new; head = new', 'del x: walk from head until cur.value == x', '  unlink cur: cur.prev.next = cur.next; cur.next.prev = cur.prev', 'circular: the last next points to the head and the head prev points to the last', 'done: next pointers give the forward order, prev pointers the backward order'],
    inputs: [
      { key: 'kind', label: 'Kind of list', type: 'choice', default: 'doubly', options: [['doubly', 'Doubly linked'], ['circular', 'Circular (doubly linked)']] },
      { key: 'ops', label: 'Operations (add n, push n, del n)', type: 'text', default: 'add 2, add 4, push 1, del 4', max: 90 },
    ],
    presets: [{ label: 'Circular wrap', values: { kind: 'circular', ops: 'add 1, add 2, add 3, del 2' } }, { label: 'Front and back', values: { kind: 'doubly', ops: 'push 9, add 8, push 7, del 9' } }],
    run({ kind, ops }) {
      const circ = kind === 'circular';
      let items = [];
      let serial = 0, visits = 0;
      const deleted = [], frames = [];
      const snap = (line, note, hl) => {
        const n = items.length;
        const nodes = items.map((it, i) => (circ ? { id: it.id, label: String(it.v) } : { id: it.id, label: String(it.v), x: n === 1 ? 0.5 : 0.08 + 0.84 * (i / (n - 1)), y: 0.5 }));
        const edges = [];
        items.forEach((it, i) => { if (i + 1 < n) edges.push([it.id, items[i + 1].id, 1]); });
        if (circ && n) edges.push([items[n - 1].id, items[0].id, 1]);
        const nodeLabel = {};
        if (n) { nodeLabel[items[0].id] = 'head'; nodeLabel[items[n - 1].id] = 'tail'; }
        const prevOf = (i) => (i > 0 ? String(items[i - 1].v) : (circ ? String(items[n - 1].v) : 'null'));
        frames.push({
          line, note, nodes, edges, directed: true, weighted: false,
          nodeHl: Object.assign({}, hl || {}), edgeHl: {}, nodeLabel,
          side: [{ label: 'Values, head to tail', items: items.map((it) => it.v) }, { label: 'prev of each node', items: items.map((it, i) => `${it.v} → ${prevOf(i)}`) }],
          vars: { length: n },
        });
      };
      snap(0, 'The list is empty: head and tail are null.');
      for (const op of parseOps(ops)) {
        let m;
        if ((m = /^add\s+(-?\d+)$/.exec(op))) {
          const node = { id: 'n' + serial++, v: Number(m[1]) };
          snap(1, 'add: the tail pointer is known, so there is no walk. Link the new node after it.', {});
          items = items.concat([node]);
          snap(1, `add ${node.v}: link the old tail to it and make it the tail.${circ ? ' The circular link also points the new tail to the head.' : ''}`, { [node.id]: 'write' });
        } else if ((m = /^push\s+(-?\d+)$/.exec(op))) {
          const node = { id: 'n' + serial++, v: Number(m[1]) };
          snap(2, 'push: the head pointer is known, so there is no walk. Link the new node before it.', {});
          items = [node].concat(items);
          snap(2, `push ${node.v}: link it to the old head and make it the head.`, { [node.id]: 'write' });
        } else if ((m = /^del\s+(-?\d+)$/.exec(op))) {
          const x = Number(m[1]), mark = {};
          let at = -1;
          for (let i = 0; i < items.length; i++) {
            visits++;
            if (items[i].v === x) { at = i; break; }
            snap(3, `del ${x}: ${items[i].v} is not ${x}. Keep walking.`, Object.assign({}, mark, { [items[i].id]: 'active' }));
            mark[items[i].id] = 'visited';
          }
          if (at >= 0) {
            snap(4, `del ${x}: found it. Its neighbours will point at each other.`, Object.assign({}, mark, { [items[at].id]: 'removed' }));
            items = items.slice(0, at).concat(items.slice(at + 1));
            deleted.push(true);
            snap(4, `Unlinked. The list is now ${items.map((it) => it.v).join(', ') || 'empty'}.`, {});
          } else {
            deleted.push(false);
            snap(3, `del ${x}: not in the list, so nothing changes.`, mark);
          }
        } else {
          snap(-1, `"${op}" is not an operation. Use add n, push n or del n.`, {});
        }
      }
      snap(6, `Done. Walking next gives ${items.map((it) => it.v).join(' ') || 'nothing'}; walking prev gives the same list in reverse.`, {});
      const forward = items.map((it) => it.v);
      return { frames, result: { forward, backward: forward.slice().reverse(), deleted, visits } };
    },
    gen(r) {
      const kinds = ['add', 'push', 'del'], k = Math.floor(r() * 7), parts = [];
      for (let i = 0; i < k; i++) parts.push(`${kinds[Math.floor(r() * 3)]} ${Math.floor(r() * 10)}`);
      return { kind: r() < 0.5 ? 'doubly' : 'circular', ops: parts.join(', ') };
    },
    tests: [
      { input: { kind: 'doubly', ops: 'add 2, add 4, push 1, del 4' }, expect: { forward: [1, 2], backward: [2, 1], deleted: [true], visits: 3 } },
      { input: { kind: 'circular', ops: 'del 9' }, expect: { forward: [], backward: [], deleted: [false], visits: 0 } },
      { input: { kind: 'circular', ops: 'add 5' }, expect: { forward: [5], backward: [5], deleted: [], visits: 0 } },
      { input: { kind: 'doubly', ops: 'add 1, add 2, del 1, del 1' }, expect: { forward: [2], backward: [2], deleted: [true, false], visits: 2 } },
    ],
  });

  /* ---------- 14. Manacher's algorithm: longest palindromic substring in linear time ---------- */
  A.add({
    id: 'manacher', name: "Manacher's algorithm (longest palindrome)", domain: 'dsa', skill: 'dsa.hashing', view: 'array', family: 'Strings',
    summary: 'A palindrome reads the same forwards and backwards. Manacher\'s algorithm finds the longest one in a single pass. It writes the text with a separator # between letters, so odd and even palindromes both have a centre, and it records how far each centre extends. A centre at or before the right edge of the rightmost palindrome seen so far starts from its mirror image, so the expansion work is shared. The answer is the widest palindrome, and the earliest one wins a tie.',
    complexity: [['Time', 'O(n), with n the text length'], ['Extra space', 'O(n) for the separated text and radii'], ['Naive comparison', 'O(n²) or O(n³) by checking every centre']],
    code: ['T = # s0 # s1 # ... # : one code path for odd and even palindromes', 'for each centre i in T: if i <= R (the right edge), start from its mirror', '  p[i] = min(R − i, p[mirror]); expand while the two sides match', '  if the palindrome at i reaches past R, it becomes the rightmost one', 'best = the largest p; the earliest centre wins ties', 'done: the palindrome starts at (centre − p) / 2 in the text, with length p'],
    inputs: [{ key: 'text', label: 'Text', type: 'text', default: 'banana', max: 12 }],
    presets: [{ label: 'Two candidates', values: { text: 'babad' } }, { label: 'Even length', values: { text: 'cbbd' } }],
    run({ text }) {
      const s = text, frames = [];
      const T = ['#'];
      for (const ch of s) T.push(ch, '#');
      const m = T.length, p = Array(m).fill(0);
      let C = 0, R = 0, bestLen = 0, bestCenter = 0;
      const snap = (line, note, i, hl) => {
        const shown = p.map((v, j) => (j <= i ? v : null));
        frames.push({ line, note, rows: [{ label: 'T', cells: T.slice(), hl: hl || {} }, { label: 'radius p', cells: shown, hl: i < m ? { [i]: 'active' } : {} }], vars: { centre: i, rightmost: R, best: bestLen }, ptr: null });
      };
      snap(0, `The text ${s ? `"${s}"` : '(empty)'} becomes ${T.length} symbols with # between the letters.`, 0, {});
      for (let i = 0; i < m; i++) {
        if (i <= R) {
          const mirror = 2 * C - i;
          p[i] = Math.min(R - i, p[mirror]);
          snap(2, `Centre ${i} is at or before the right edge ${R}, so start from its mirror ${mirror}: p = ${p[i]}.`, i, { [mirror]: 'compare' });
        } else {
          p[i] = 0;
        }
        while (i - p[i] - 1 >= 0 && i + p[i] + 1 < m && T[i - p[i] - 1] === T[i + p[i] + 1]) {
          p[i] += 1;
          snap(2, `Expand: T[${i - p[i]}] = T[${i + p[i]}], so p grows to ${p[i]}.`, i, { [i - p[i]]: 'frontier', [i + p[i]]: 'frontier' });
        }
        if (i + p[i] > R) { C = i; R = i + p[i]; }
        if (p[i] > bestLen) { bestLen = p[i]; bestCenter = i; }
        snap(3, `Centre ${i} reaches ${p[i]} on each side, so its palindrome reaches T index ${i + p[i]}. The right edge is now ${R}.`, i, { [i]: 'active' });
      }
      const start = (bestCenter - bestLen) / 2;
      const palindrome = s.slice(start, start + bestLen);
      frames.push({ line: 5, note: bestLen ? `Longest palindrome: "${palindrome}" starts at ${start} and has length ${bestLen}.` : 'The text is empty, so there is no palindrome to report.', rows: [{ label: 'T', cells: T.slice(), hl: {} }, { label: 'radius p', cells: p.slice(), hl: {} }], vars: { best: bestLen }, ptr: null });
      return { frames, result: { start, length: bestLen, palindrome } };
    },
    gen(r) {
      const k = Math.floor(r() * 10), L = 'abc';
      let t = '';
      for (let i = 0; i < k; i++) t += L[Math.floor(r() * 3)];
      return { text: t };
    },
    tests: [
      { input: { text: 'babad' }, expect: { start: 0, length: 3, palindrome: 'bab' } },
      { input: { text: 'cbbd' }, expect: { start: 1, length: 2, palindrome: 'bb' } },
      { input: { text: '' }, expect: { start: 0, length: 0, palindrome: '' } },
      { input: { text: 'a' }, expect: { start: 0, length: 1, palindrome: 'a' } },
      { input: { text: 'abc' }, expect: { start: 0, length: 1, palindrome: 'a' } },
    ],
  });

  /* ---------- 15. multi-source BFS on a grid ---------- */
  A.add({
    id: 'multi-source-bfs', name: 'Multi-source BFS on a grid', domain: 'dsa', skill: 'dsa.graphs', view: 'grid', family: 'Graph search',
    summary: 'Breadth-first search from one start finds the distance to every cell. Start it from many sources at once and it finds the distance from each cell to its nearest source. All sources go into the queue at distance 0, and the search then expands in rings. The first time a cell is reached is always from a nearest source, so each cell is visited once. Typical uses are fire spread, rotting fruit, and nearest-exit questions.',
    complexity: [['Time', 'O(rows × cols)'], ['Extra space', 'O(rows × cols) for the distances and queue'], ['Single source', 'the same algorithm with one source']],
    code: ['queue = every source cell (distance 0), in reading order', 'while the queue is not empty:', '  u = pop the front; try its neighbours in the order up, down, left, right', '    if a neighbour is open and unvisited: dist = dist[u] + 1; push it', 'done: dist is the distance to the nearest source'],
    inputs: [{ key: 'grid', label: 'Grid: rows separated by /  (# wall, . open, S source)', type: 'text', default: 'S..#/.#../...S', max: 60 }],
    presets: [{ label: 'Two sources', values: { grid: 'S..#/.#../...S' } }, { label: 'Walled off', values: { grid: 'S#./##./..S' } }],
    run({ grid }) {
      const frames = [];
      const msg = (note) => frames.push({ line: -1, note, view: 'array', rows: [{ label: 'grid', cells: [] }] });
      if (grid === '') {
        msg('The grid is empty, so there are no cells.');
        msg('Done: nothing to measure.');
        return { frames, result: { dist: [], order: [] } };
      }
      const rows = grid.split('/');
      const W = rows[0].length;
      const bad = rows.some((r) => r.length !== W || W === 0 || /[^#.S]/.test(r));
      if (bad) {
        msg('Every row must have the same length and use only # . S. No answer.');
        msg('Done: no answer.');
        return { frames, result: null };
      }
      const H0 = rows.length, cells = rows.join('').split('');
      const dist = Array(W * H0).fill(-1);
      const queue = [], order = [], text = {}, hl = {};
      for (let i = 0; i < cells.length; i++) {
        if (cells[i] === 'S') { dist[i] = 0; queue.push(i); order.push(i); text[i] = '0'; hl[i] = 'frontier'; }
      }
      const snap = (line, note) => frames.push({
        line, note, w: W, h: H0, cells: cells.slice(), hl: Object.assign({}, hl), text: Object.assign({}, text),
        side: [{ label: 'Queue (front first, as row,col)', items: queue.map((i) => `${Math.floor(i / W)},${i % W}`) }],
      });
      snap(0, `Queue all ${order.length} source${order.length === 1 ? '' : 's'} at distance 0, in reading order.`);
      const dirs = [[-1, 0], [1, 0], [0, -1], [0, 1]];
      let head = 0;
      while (head < queue.length) {
        const u = queue[head++];
        const r = Math.floor(u / W), c = u % W;
        hl[u] = 'active';
        snap(2, `Pop the front cell (${r},${c}), at distance ${dist[u]}.`);
        for (const [dr, dc] of dirs) {
          const nr = r + dr, nc = c + dc;
          if (nr < 0 || nc < 0 || nr >= H0 || nc >= W) continue;
          const v = nr * W + nc;
          if (cells[v] === '#' || dist[v] !== -1) continue;
          dist[v] = dist[u] + 1;
          order.push(v); queue.push(v);
          hl[v] = 'frontier'; text[v] = String(dist[v]);
          snap(3, `Cell (${nr},${nc}) is open and unvisited: distance ${dist[v]}, push it.`);
        }
        hl[u] = 'visited';
      }
      snap(4, `Done. ${order.length} open cell${order.length === 1 ? '' : 's'} reached. An open cell left at -1 is cut off from every source; a wall shows as null.`);
      const out = [];
      for (let r = 0; r < H0; r++) {
        const row = [];
        for (let c = 0; c < W; c++) row.push(cells[r * W + c] === '#' ? null : dist[r * W + c]);
        out.push(row);
      }
      return { frames, result: { dist: out, order: order.slice() } };
    },
    gen(r) {
      const W = 1 + Math.floor(r() * 5), Hh = 1 + Math.floor(r() * 4), rows = [];
      const ch = '..#S';
      for (let y = 0; y < Hh; y++) {
        let row = '';
        for (let x = 0; x < W; x++) row += ch[Math.floor(r() * 4)];
        rows.push(row);
      }
      return { grid: rows.join('/') };
    },
    tests: [
      { input: { grid: 'S..#/.#../...S' }, expect: { dist: [[0, 1, 2, null], [1, null, 2, 1], [2, 2, 1, 0]], order: [0, 11, 4, 1, 7, 10, 8, 2, 6, 9] } },
      { input: { grid: 'S' }, expect: { dist: [[0]], order: [0] } },
      { input: { grid: 'S#.' }, expect: { dist: [[0, null, -1]], order: [0] } },
      { input: { grid: '' }, expect: { dist: [], order: [] } },
      { input: { grid: 'S./S' }, expect: null },
      { input: { grid: '..' }, expect: { dist: [[-1, -1]], order: [] } },
    ],
  });


  /* ---------- 16. shortest paths in a DAG (topological order, then one relaxation pass) ---------- */
  A.add({
    id: 'dag-shortest-path', name: 'Shortest paths in a DAG', domain: 'dsa', skill: 'dsa.graphs', view: 'graph', family: 'Shortest paths',
    summary: 'A directed acyclic graph has no cycles, so its nodes can be put in a topological order in which every edge points forward. Visit the nodes in that order and relax each outgoing edge once: the answer is exact even when some weights are negative, which the Dijkstra method cannot handle. Kahn\'s method builds the order by repeatedly taking a node with no unprocessed edges pointing into it. If some nodes never become ready, the graph has a cycle and there is no answer.',
    complexity: [['Time', 'O(V + E)'], ['Extra space', 'O(V + E)'], ['Negative weights', 'allowed, because the order is fixed first']],
    code: ['indeg[v] = number of edges into v; dist[start] = 0, every other dist = ∞', 'Kahn: queue the nodes with indeg 0 (smallest name first)', '  take the smallest ready node u, append it to order; for each edge u→v: indeg[v] −= 1; ready v if it reaches 0', 'if order is shorter than the node list: a cycle exists; no answer', 'for u in order: for each edge u→v (targets alphabetical): if dist[u] + w < dist[v]: update', 'done: dist holds the shortest path lengths from start (unreachable = null)'],
    inputs: [
      { key: 'edges', label: 'Directed edges (A-B 3 means A to B, weight 3)', type: 'edges', default: 'A-B 3, A-C 4, B-C 2, B-D 6, C-D 1', max: 14 },
      { key: 'start', label: 'Start node', type: 'text', default: 'A', max: 8 },
    ],
    presets: [{ label: 'Negative weight', values: { edges: 'S-A 5, S-B 2, B-A -4', start: 'S' } }, { label: 'A cycle (no answer)', values: { edges: 'A-B 1, B-A 2', start: 'A' } }],
    run({ edges, start }) {
      const nodes = H.nodesOf(edges);
      const frames = [];
      const out = {}, indeg = {};
      nodes.forEach((n) => { out[n] = []; indeg[n] = 0; });
      edges.forEach(([u, v, w]) => { out[u].push([v, w]); indeg[v] += 1; });
      nodes.forEach((n) => out[n].sort((x, y) => CMP(x[0], y[0])));
      const dist = {};
      nodes.forEach((n) => { dist[n] = null; });
      const known = nodes.indexOf(start) >= 0;
      if (known) dist[start] = 0;
      const plain = (d) => { const o = {}; nodes.forEach((n) => { o[n] = d[n]; }); return o; };
      const labels = () => { const o = {}; nodes.forEach((n) => { o[n] = dist[n] == null ? '∞' : 'd=' + dist[n]; }); return o; };
      const order = [];
      const snap = (line, note, eh, hl) => frames.push({
        line, note,
        nodes: nodes.map((id) => ({ id })), edges: edges.map((e) => e.slice()), directed: true, weighted: true,
        nodeHl: Object.assign({}, hl || {}), edgeHl: Object.assign({}, eh || {}), nodeLabel: labels(),
        side: [{ label: 'Order so far', items: order.slice() }],
      });
      if (!known) {
        snap(0, `The start node "${start}" is not in the graph, so there is no answer.`);
        snap(5, 'Done: no answer.');
        return { frames, result: null };
      }
      snap(0, `Start at ${start} with distance 0. Every other node starts at ∞.`, {}, { [start]: 'active' });
      const deg = Object.assign({}, indeg);
      let ready = nodes.filter((n) => deg[n] === 0);
      while (ready.length) {
        ready.sort(CMP);
        const u = ready.shift();
        order.push(u);
        snap(2, `Take ${u}: it has no unprocessed edges coming in. Append it to the order.`, {}, { [u]: 'current' });
        for (const [v] of out[u]) {
          deg[v] -= 1;
          if (deg[v] === 0) ready.push(v);
        }
      }
      if (order.length < nodes.length) {
        const stuck = nodes.filter((n) => order.indexOf(n) < 0);
        snap(3, `Only ${order.length} of ${nodes.length} nodes could be ordered: ${stuck.join(', ')} lie on a cycle. There is no answer.`);
        snap(5, 'Done: no answer.');
        return { frames, result: null };
      }
      snap(3, `The order is complete: ${order.join(', ')}. Every edge now points forward.`);
      for (const u of order) {
        if (dist[u] == null) {
          snap(4, `${u} is unreachable from ${start}, so its edges cannot improve anything.`, {}, { [u]: 'removed' });
          continue;
        }
        for (const [v, w] of out[u]) {
          const key = H.ek(u, v, true);
          if (dist[v] == null || dist[u] + w < dist[v]) {
            dist[v] = dist[u] + w;
            snap(4, `Edge ${u}→${v} (weight ${w}): ${dist[u]} + ${w} = ${dist[v]}, a new best path to ${v}.`, { [key]: 'path' }, { [u]: 'visited', [v]: 'active' });
          } else {
            snap(4, `Edge ${u}→${v} (weight ${w}): ${dist[u]} + ${w} = ${dist[u] + w} is not shorter than ${dist[v]}.`, { [key]: 'miss' }, { [u]: 'visited', [v]: 'visited' });
          }
        }
      }
      snap(5, `Done. Distances from ${start} are set. Nodes with ∞ cannot be reached.`, {}, {});
      return { frames, result: { order: order.slice(), dist: plain(dist) } };
    },
    gen(r) {
      const L = 'ABCDE', e = [];
      for (let i = 0; i < 5; i++) {
        for (let j = i + 1; j < 5; j++) {
          if (r() < 0.5) e.push([L[i], L[j], -2 + Math.floor(r() * 9)]);
        }
      }
      return { edges: e, start: 'A' };
    },
    tests: [
      { input: { edges: [['A', 'B', 1], ['A', 'C', 4], ['B', 'C', 2], ['B', 'D', 6], ['C', 'D', 1]], start: 'A' }, expect: { order: ['A', 'B', 'C', 'D'], dist: { A: 0, B: 1, C: 3, D: 4 } } },
      { input: { edges: [['A', 'B', 1], ['B', 'A', 2]], start: 'A' }, expect: null },
      { input: { edges: [['A', 'B', 1]], start: 'Z' }, expect: null },
      { input: { edges: [['S', 'A', 5], ['S', 'B', 2], ['B', 'A', -4]], start: 'S' }, expect: { order: ['S', 'B', 'A'], dist: { S: 0, A: -2, B: 2 } } },
      { input: { edges: [['A', 'B', 3], ['C', 'D', 1]], start: 'A' }, expect: { order: ['A', 'B', 'C', 'D'], dist: { A: 0, B: 3, C: null, D: null } } },
    ],
  });

  /* ---------- 17. stable matching (Gale-Shapley), proposer-optimal ---------- */
  const parsePrefs = (text) => {
    const pref = {}, order = [];
    const t = String(text == null ? '' : text).trim();
    if (!t) return { order, pref };
    for (const part of t.split(',')) {
      const m = /^\s*([A-Za-z0-9_]+)\s*:\s*(.*?)\s*$/.exec(part);
      if (!m || pref[m[1]]) return null;
      pref[m[1]] = m[2].split(/\s+/).filter(Boolean);
      order.push(m[1]);
    }
    return { order, pref };
  };
  A.add({
    id: 'stable-matching', name: 'Stable matching (Gale-Shapley)', domain: 'dsa', skill: 'dsa.paradigms', view: 'table', family: 'Greedy and matching',
    summary: 'Each proposer ranks every receiver, and each receiver ranks every proposer. A matching is stable when no proposer and receiver would both prefer each other to their partners. Gale-Shapley finds a stable matching: free proposers propose in turn to their next choice, and a receiver keeps the better of its current partner and the new proposer. The result is proposer-optimal, meaning each proposer gets the best partner possible in any stable matching.',
    complexity: [['Time', 'O(n²) proposals in the worst case'], ['Extra space', 'O(n²) for the preference lists'], ['Result', 'stable and proposer-optimal']],
    code: ['everyone starts free; queue the proposers in input order', 'while the queue is not empty:', '  p = pop the front; r = p\'s next choice; p proposes to r', '  if r is free: r holds p', '  else if r prefers p to its holder q: r holds p; q is queued again', '  else: r rejects p; p is queued again', 'done: every receiver holds one proposer; the matching is proposer-optimal'],
    inputs: [
      { key: 'proposers', label: 'Proposers: name: choices, most preferred first', type: 'text', default: 'A: X Y Z, B: Y X Z, C: X Y Z', max: 90 },
      { key: 'receivers', label: 'Receivers: name: choices, most preferred first', type: 'text', default: 'X: B A C, Y: A B C, Z: A B C', max: 90 },
    ],
    presets: [{ label: 'Two by two', values: { proposers: 'A: X Y, B: X Y', receivers: 'X: B A, Y: A B' } }, { label: 'Bad lists (no answer)', values: { proposers: 'A: X Y', receivers: 'X: A B' } }],
    run({ proposers, receivers }) {
      const P = parsePrefs(proposers), R = parsePrefs(receivers);
      const frames = [];
      const valid = P && R && P.order.length === R.order.length && (() => {
        const rs = R.order.slice().sort().join(' '), ps = P.order.slice().sort().join(' ');
        return P.order.every((p) => P.pref[p].slice().sort().join(' ') === rs) && R.order.every((r) => R.pref[r].slice().sort().join(' ') === ps);
      })();
      if (!valid) {
        frames.push({ line: -1, note: 'Each side needs unique names, and each list must hold every name on the other side exactly once. No answer.', view: 'array', rows: [{ label: 'input', cells: [] }] });
        frames.push({ line: 6, note: 'Done: no answer.', view: 'array', rows: [{ label: 'input', cells: [] }] });
        return { frames, result: null };
      }
      const next = {}, holds = {}, rank = {};
      P.order.forEach((p) => { next[p] = 0; });
      R.order.forEach((r) => {
        holds[r] = null;
        rank[r] = {};
        R.pref[r].forEach((p, i) => { rank[r][p] = i; });
      });
      const queue = P.order.slice();
      const proposals = [];
      const heldBy = (p) => { for (const r of R.order) if (holds[r] === p) return r; return '—'; };
      const snap = (line, note, idx) => {
        const rows = P.order.map((p) => [heldBy(p), next[p] < P.pref[p].length ? P.pref[p][next[p]] : '—']);
        const hl = idx == null ? {} : { [`${idx},0`]: 'active', [`${idx},1`]: 'active' };
        frames.push({ line, note, cols: ['Holding', 'Next to ask'], rowLabels: P.order.slice(), corner: 'proposer', rows, hl, side: [{ label: 'Queue of free proposers', items: queue.slice() }] });
      };
      snap(0, 'Everyone starts free. Queue the proposers in the order given.');
      while (queue.length) {
        const p = queue.shift();
        const idx = P.order.indexOf(p);
        const r = P.pref[p][next[p]];
        next[p] += 1;
        proposals.push([p, r]);
        snap(2, `${p} proposes to ${r}.`, idx);
        if (holds[r] === null) {
          holds[r] = p;
          snap(3, `${r} is free, so it holds ${p}.`, idx);
        } else if (rank[r][p] < rank[r][holds[r]]) {
          const q = holds[r];
          holds[r] = p;
          queue.push(q);
          snap(4, `${r} prefers ${p} to ${q}, so it holds ${p}. ${q} is free again.`, idx);
        } else {
          queue.push(p);
          snap(5, `${r} prefers its holder ${holds[r]} to ${p}, so it rejects ${p}. ${p} stays free and will try its next choice.`, idx);
        }
      }
      const match = {};
      P.order.slice().sort(CMP).forEach((p) => { match[p] = heldBy(p); });
      snap(6, `Done. Every proposer is matched, and no pair would both rather be together.`, null);
      return { frames, result: { match, proposals } };
    },
    gen(r) {
      const n = 1 + Math.floor(r() * 4), PN = 'ABCD', RN = 'WXYZ';
      const shuffle = (arr) => { const a = arr.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
      const names = (s) => s.split('').slice(0, n);
      const pLines = names(PN).map((p) => `${p}: ${shuffle(names(RN)).join(' ')}`);
      const rLines = names(RN).map((x) => `${x}: ${shuffle(names(PN)).join(' ')}`);
      return { proposers: pLines.join(', '), receivers: rLines.join(', ') };
    },
    tests: [
      { input: { proposers: 'A: X Y, B: X Y', receivers: 'X: B A, Y: A B' }, expect: { match: { A: 'Y', B: 'X' }, proposals: [['A', 'X'], ['B', 'X'], ['A', 'Y']] } },
      { input: { proposers: 'A: X Y, B: X Y', receivers: 'X: A B, Y: B A' }, expect: { match: { A: 'X', B: 'Y' }, proposals: [['A', 'X'], ['B', 'X'], ['B', 'Y']] } },
      { input: { proposers: 'A: X Y Z, B: Y X Z, C: X Y Z', receivers: 'X: B A C, Y: A B C, Z: A B C' }, expect: { match: { A: 'X', B: 'Y', C: 'Z' }, proposals: [['A', 'X'], ['B', 'Y'], ['C', 'X'], ['C', 'Y'], ['C', 'Z']] } },
      { input: { proposers: '', receivers: '' }, expect: { match: {}, proposals: [] } },
      { input: { proposers: 'A: X Y', receivers: 'X: A B' }, expect: null },
    ],
  });

  /* ---------- 18. jump game: greedy reachability ---------- */
  A.add({
    id: 'jump-game', name: 'Jump game (greedy reachability)', domain: 'dsa', skill: 'dsa.paradigms', view: 'array', family: 'Greedy',
    summary: 'Each cell says how far you may jump forward from it. Can you get from the first cell to the last? Greedy reasoning answers this in one pass: keep the farthest index you can reach so far. If you reach an index beyond that farthest point, you are stuck, because nothing before it reaches so far. Otherwise, the farthest reach grows by the jump from each cell you can stand on.',
    complexity: [['Time', 'O(n)'], ['Extra space', 'O(1) for the answer, O(n) for the reach trace shown']],
    code: ['if the row is empty: answer no (there is no last index)', 'reach = 0 (the farthest index known to be reachable)', 'for i from 0 to n − 1:', '  if i > reach: stuck; index i cannot be reached', '  reach = max(reach, i + jumps[i])', '  if reach ≥ n − 1: the last index is reachable; stop', 'done: reachable exactly when reach ≥ n − 1'],
    inputs: [{ key: 'jumps', label: 'Jump lengths (non-negative), left to right', type: 'numbers', default: '2 3 1 1 0 4 0 2', max: 12, min: 0, int: true, lo: 0, hi: 9 }],
    presets: [{ label: 'Reachable', values: { jumps: '2 3 1 1 4' } }, { label: 'Stuck at a zero', values: { jumps: '3 2 1 0 4' } }],
    run({ jumps }) {
      const a = jumps.slice(), n = a.length, frames = [], reach = [];
      let far = 0;
      const snap = (line, note, i) => {
        const hl = {};
        for (let t = 0; t <= Math.min(far, n - 1); t++) hl[t] = 'frontier';
        if (i != null && i < n) hl[i] = 'active';
        frames.push({ line, note, rows: [{ label: 'jumps', cells: a.slice(), hl, ptr: { i: i == null ? 0 : Math.min(i, n), reach: Math.min(far, n) } }], vars: { reach: far, 'last index': n - 1 } });
      };
      snap(n ? 1 : 0, n ? 'Start at index 0 with reach 0.' : 'An empty row has no last index to reach, so the answer is no.', null);
      let ok = false;
      for (let i = 0; i < n; i++) {
        snap(2, `Consider index ${i}.`, i);
        if (i > far) {
          snap(3, `Index ${i} is beyond the reach ${far}, so no jump can get there. Stuck.`, i);
          break;
        }
        far = Math.max(far, i + a[i]);
        reach.push(far);
        snap(4, `From index ${i} you may jump up to ${a[i]}, to index ${i + a[i]}. The farthest reach is now ${far}.`, i);
        if (far >= n - 1) {
          snap(5, `The reach ${far} covers the last index ${n - 1}. Stop.`, i);
          break;
        }
      }
      ok = n > 0 && far >= n - 1;
      snap(6, ok ? `Done: the last index is reachable.` : `Done: the last index is not reachable; the best reach was ${far}.`, null);
      return { frames, result: { reachable: ok, reach } };
    },
    gen(r) { return { jumps: H.ints(r, Math.floor(r() * 11), 0, 4) }; },
    tests: [
      { input: { jumps: [2, 3, 1, 1, 4] }, expect: { reachable: true, reach: [2, 4] } },
      { input: { jumps: [3, 2, 1, 0, 4] }, expect: { reachable: false, reach: [3, 3, 3, 3] } },
      { input: { jumps: [] }, expect: { reachable: false, reach: [] } },
      { input: { jumps: [0] }, expect: { reachable: true, reach: [0] } },
      { input: { jumps: [0, 1] }, expect: { reachable: false, reach: [0] } },
    ],
  });

  /* ---------- 19. optimal binary search tree (keys with frequencies) ---------- */
  A.add({
    id: 'optimal-bst', name: 'Optimal binary search tree', domain: 'dsa', skill: 'dsa.paradigms', view: 'table', family: 'Dynamic programming',
    summary: 'Given keys in sorted order and how often each one is searched, an optimal binary search tree minimises the total search cost, where a key at depth d costs its frequency times d (the root is at depth 1). The keys are fixed in order, so the tree is built by dynamic programming: for every block of keys, try each key as the root, and add the cost of the two sides plus the block\'s total frequency. Each block is solved once and reused, which keeps the work to cubic time.',
    complexity: [['Time', 'O(n³) with the simple version shown (Knuth optimisation gives O(n²); not shown here)'], ['Extra space', 'O(n²) for the cost and root tables'], ['Keys', 'fixed sorted order; only search frequencies are used here']],
    code: ['cost(i, i−1) = 0 for every empty block', 'for each block length l = 1..n, and each start i: j = i + l − 1', '  try each root r from i to j, smallest r first', '  candidate = cost(i, r−1) + cost(r+1, j) + freq(i..j)', '  cost(i, j) = the smallest candidate; root(i, j) = its r', 'done: cost(1, n) is the least total search cost'],
    inputs: [{ key: 'freq', label: 'Search frequencies of the keys k1, k2, …', type: 'numbers', default: '4 2 6 3', max: 8, min: 0, int: true, lo: 1, hi: 20 }],
    presets: [{ label: 'Four keys', values: { freq: '4 2 6 3' } }, { label: 'Equal frequencies', values: { freq: '1 1 1' } }],
    run({ freq }) {
      const f = freq.slice(), n = f.length, frames = [];
      const pre = [0];
      for (let i = 0; i < n; i++) pre.push(pre[i] + f[i]);
      const W = (i, j) => pre[j] - pre[i - 1];
      const cost = {}, root = {};
      const C = (i, j) => (j < i ? 0 : cost[`${i},${j}`]);
      const keys = f.map((_, t) => `k${t + 1}`);
      const table = (hl) => ({
        cols: keys.slice(),
        rows: Array.from({ length: n }, (_, i) => Array.from({ length: n }, (_, j) => (j + 1 >= i + 1 && cost[`${i + 1},${j + 1}`] != null ? cost[`${i + 1},${j + 1}`] : ''))),
        rowLabels: keys.slice(), corner: 'i \\ j', hl: hl || {},
      });
      frames.push(Object.assign({ line: 0, note: `Start with the blocks of one key: cost(i, i) is the frequency of key i. Empty blocks cost 0.`, view: 'table' }, table({})));
      for (let l = 1; l <= n; l++) {
        for (let i = 1; i + l - 1 <= n; i++) {
          const j = i + l - 1;
          let best = Infinity, bestR = null;
          for (let r = i; r <= j; r++) {
            const cand = C(i, r - 1) + C(r + 1, j) + W(i, j);
            if (cand < best) { best = cand; bestR = r; }
          }
          cost[`${i},${j}`] = best;
          root[`${i},${j}`] = bestR;
          frames.push(Object.assign({ line: 4, note: `Block k${i}..k${j}: cost ${best}, best root k${bestR}.`, view: 'table' }, table({ [`${i - 1},${j - 1}`]: 'write' })));
        }
      }
      const total = n ? cost[`1,${n}`] : 0;
      const rootTable = Array.from({ length: n }, (_, i) => Array.from({ length: n }, (_, j) => (j >= i ? root[`${i + 1},${j + 1}`] : null)));
      frames.push(Object.assign({ line: 5, note: n ? `Done: the least total search cost is ${total}, with root k${root[`1,${n}`]}.` : 'No keys: the cost is 0.', view: 'table' }, table({})));
      return { frames, result: { cost: total, root: n ? root[`1,${n}`] : null, rootTable } };
    },
    gen(r) { return { freq: H.ints(r, Math.floor(r() * 6), 1, 9) }; },
    tests: [
      { input: { freq: [1, 1] }, expect: { cost: 3, root: 1, rootTable: [[1, 1], [null, 2]] } },
      { input: { freq: [4, 2, 6] }, expect: { cost: 20, root: 3, rootTable: [[1, 1, 3], [null, 2, 3], [null, null, 3]] } },
      { input: { freq: [5] }, expect: { cost: 5, root: 1, rootTable: [[1]] } },
      { input: { freq: [] }, expect: { cost: 0, root: null, rootTable: [] } },
    ],
  });

  /* ---------- 20. Gray code: reflect and prefix ---------- */
  A.add({
    id: 'gray-code', name: 'Gray code generation', domain: 'dsa', skill: 'dsa.paradigms', view: 'array', family: 'Combinatorics',
    summary: 'A Gray code lists all n-bit numbers so that each code differs from the one before it in exactly one bit. The reflected Gray code is built by reflection: take the list for n − 1 bits, put a 0 in front of every code, then append the same list in reverse with a 1 in front. The last code of the first half and the first code of the second half differ only in the leading bit. Gray codes are used in rotary position encoders, where a small misreading changes only one bit.',
    complexity: [['Time', 'O(2^n × n) to write every code'], ['Extra space', 'O(2^n × n) for the list'], ['Property', 'neighbours differ in one bit, including the first and last']],
    code: ['G(1) = [0, 1]', 'for k = 2 to n: prefix the list G(k−1) with 0', '  then append its reverse, each code with a leading 1', 'done: G(n) lists all n-bit codes; neighbours differ in one bit'],
    inputs: [{ key: 'n', label: 'Number of bits n', type: 'int', default: '3', lo: 1, hi: 4 }],
    presets: [{ label: 'Two bits', values: { n: '2' } }, { label: 'Four bits', values: { n: '4' } }],
    run({ n }) {
      const frames = [];
      const rowsOf = (list) => list.map((w, i) => ({ label: String(i), cells: w.split(''), hl: {} }));
      let list = ['0', '1'];
      frames.push({ line: 0, note: 'Start with the 1-bit list: 0, then 1.', rows: rowsOf(list), vars: { bits: 1 } });
      for (let k = 2; k <= n; k++) {
        const pre = list.map((w) => '0' + w);
        frames.push({ line: 1, note: `Prefix each code of the ${k - 1}-bit list with 0.`, rows: rowsOf(pre), vars: { bits: k } });
        const refl = list.slice().reverse().map((w) => '1' + w);
        list = pre.concat(refl);
        frames.push({ line: 2, note: `Append the reversed list, each code with a leading 1. The join is one bit apart.`, rows: rowsOf(list), vars: { bits: k } });
      }
      const flips = [];
      for (let t = 0; t < list.length; t++) {
        const w = list[t];
        let pos = -1;
        if (t > 0) {
          const prev = list[t - 1];
          for (let i = 0; i < w.length; i++) { if (w[i] !== prev[i]) { pos = i; break; } }
          flips.push(w.length - 1 - pos);
        }
        frames.push({
          line: 3,
          note: t === 0 ? `Code 0 is ${w}.` : `Code ${t} is ${w}: bit ${w.length - 1 - pos} (counting from the right) changed.`,
          rows: [{ label: 'code', cells: w.split(''), hl: pos >= 0 ? { [pos]: 'write' } : {} }],
          side: [{ label: 'Codes so far', items: list.slice(0, t + 1) }],
          vars: { step: t, bits: n },
        });
      }
      frames.push({ line: 3, note: `Done: ${list.length} codes, and each step changes one bit.`, rows: rowsOf(list), vars: { bits: n } });
      return { frames, result: { words: list.slice(), flips } };
    },
    gen(r) { return { n: 1 + Math.floor(r() * 3) }; },
    tests: [
      { input: { n: 2 }, expect: { words: ['00', '01', '11', '10'], flips: [0, 1, 0] } },
      { input: { n: 1 }, expect: { words: ['0', '1'], flips: [0] } },
      { input: { n: 3 }, expect: { words: ['000', '001', '011', '010', '110', '111', '101', '100'], flips: [0, 1, 0, 2, 0, 1, 0] } },
    ],
  });


  /* ---------- 21. Euler's totient by sieve ---------- */
  A.add({
    id: 'euler-totient', name: "Euler's totient by sieve", domain: 'dsa', skill: 'dsa.paradigms', view: 'table', family: 'Number theory',
    summary: 'Euler\'s totient φ(k) counts the numbers from 1 to k that share no factor with k. A sieve finds every φ at once. Start with φ(k) = k. When k is still equal to its own φ, no smaller prime divides it, so k is prime. Each prime p then scales down the φ of every multiple of p by the factor (1 − 1/p), which is done exactly by subtracting φ/p. The whole table takes about n log log n steps.',
    complexity: [['Time', 'O(n log log n)'], ['Extra space', 'O(n)'], ['Single value by trial division', 'O(√k) per value']],
    code: ['phi[k] = k for k = 1..n', 'for k from 2 to n:', '  if phi[k] == k: k is prime (no smaller prime has divided it)', '    for each multiple m of k up to n:', '      phi[m] = phi[m] − phi[m] / k', 'done: phi[k] counts the numbers 1..k that share no factor with k'],
    inputs: [{ key: 'n', label: 'Compute φ(1) to φ(n)', type: 'int', default: '10', lo: 1, hi: 30 }],
    presets: [{ label: 'Up to six', values: { n: '6' } }, { label: 'Up to thirty', values: { n: '30' } }],
    run({ n }) {
      const phi = [0];
      for (let k = 1; k <= n; k++) phi[k] = k;
      const frames = [];
      let updates = 0;
      const table = (hl) => ({
        cols: ['k', 'φ(k)'],
        rows: Array.from({ length: n }, (_, t) => [t + 1, phi[t + 1]]),
        hl: hl || {},
      });
      frames.push(Object.assign({ line: 0, note: `Start with φ(k) = k for k = 1 to ${n}.`, view: 'table' }, table({})));
      for (let k = 2; k <= n; k++) {
        const prime = phi[k] === k;
        frames.push(Object.assign({ line: 2, note: prime ? `φ(${k}) is still ${k}, so ${k} is prime. Sieve its multiples.` : `φ(${k}) = ${phi[k]} is less than ${k}, so a smaller prime already divided it. Skip.`, view: 'table' }, table({ [`${k - 1},0`]: 'active' })));
        if (!prime) continue;
        for (let m = k; m <= n; m += k) {
          phi[m] -= phi[m] / k;
          updates += 1;
          frames.push(Object.assign({ line: 4, note: `φ(${m}) becomes ${phi[m]}: it loses the share that ${k} takes.`, view: 'table' }, table({ [`${m - 1},1`]: 'write' })));
        }
      }
      frames.push(Object.assign({ line: 5, note: `Done. The table gives φ(1) to φ(${n}), with ${updates} updates in total.`, view: 'table' }, table({})));
      return { frames, result: { phi: phi.slice(1), updates } };
    },
    gen(r) { return { n: 1 + Math.floor(r() * 12) }; },
    tests: [
      { input: { n: 6 }, expect: { phi: [1, 1, 2, 2, 4, 2], updates: 6 } },
      { input: { n: 10 }, expect: { phi: [1, 1, 2, 2, 4, 2, 6, 4, 6, 4], updates: 11 } },
      { input: { n: 1 }, expect: { phi: [1], updates: 0 } },
    ],
  });

  /* ---------- 22. maximum subarray by divide and conquer ---------- */
  A.add({
    id: 'max-subarray-dc', name: 'Maximum subarray by divide and conquer', domain: 'dsa', skill: 'dsa.paradigms', view: 'array', family: 'Divide and conquer',
    summary: 'The maximum subarray problem asks for the contiguous block of numbers with the largest sum. Split the row in half. The answer is either wholly in the left half, wholly in the right half, or it crosses the middle. The crossing case is solved directly: the best suffix of the left half (a block ending at the middle) plus the best prefix of the right half (a block starting at the middle). The recurrence T(n) = 2T(n/2) + O(n) gives O(n log n).',
    complexity: [['Time', 'O(n log n)'], ['Extra space', 'O(log n) for the recursion'], ['Linear alternative', 'Kadane\'s method, O(n); not shown here']],
    code: ['best(lo, hi) on the half-open range [lo, hi)', '  if one item: that item is the best; return it', '  split at mid; find best of the left and the right half', '  find the best crossing sum: best suffix of left + best prefix of right', '  return the largest of left, crossing and right (ties: left, then crossing, then right)', 'done: the largest sum over the whole row'],
    inputs: [{ key: 'arr', label: 'Numbers', type: 'numbers', default: '-2 1 -3 4 -1 2 1 -5 4', max: 12, min: 0, int: true, lo: -9, hi: 9 }],
    presets: [{ label: 'Classic', values: { arr: '-2 1 -3 4 -1 2 1 -5 4' } }, { label: 'All negative', values: { arr: '-3 -1 -4' } }],
    run({ arr }) {
      const a = arr.slice(), n = a.length, frames = [], crosses = [];
      const rowHl = (lo, hi, extra) => {
        const hl = {};
        for (let t = lo; t < hi; t++) hl[t] = 'frontier';
        return Object.assign(hl, extra || {});
      };
      const rec = (lo, hi) => {
        if (hi - lo === 1) {
          frames.push({ line: 1, note: `One item at index ${lo}: its value ${a[lo]} is the best here.`, rows: [{ label: 'a', cells: a.slice(), hl: { [lo]: 'active' } }], vars: { best: a[lo] } });
          return { sum: a[lo], from: lo, to: lo + 1 };
        }
        const mid = lo + Math.floor((hi - lo) / 2);
        const left = rec(lo, mid), right = rec(mid, hi);
        let ls = -Infinity, lFrom = mid, acc = 0;
        for (let i = mid - 1; i >= lo; i--) { acc += a[i]; if (acc > ls) { ls = acc; lFrom = i; } }
        let rs = -Infinity, rTo = mid;
        acc = 0;
        for (let j = mid; j < hi; j++) { acc += a[j]; if (acc > rs) { rs = acc; rTo = j + 1; } }
        const cross = { sum: ls + rs, from: lFrom, to: rTo };
        crosses.push(cross.sum);
        frames.push({ line: 3, note: `Crossing the middle at ${mid}: best suffix of the left is ${ls} (from ${lFrom}), best prefix of the right is ${rs} (to ${rTo - 1}). Sum ${cross.sum}.`, rows: [{ label: 'a', cells: a.slice(), hl: rowHl(lo, hi, Object.assign(lFrom < mid ? Object.fromEntries(Array.from({ length: mid - lFrom }, (_, t) => [lFrom + t, 'compare'])) : {}, Object.fromEntries(Array.from({ length: rTo - mid }, (_, t) => [mid + t, 'active'])))) }], vars: { cross: cross.sum } });
        let best = left;
        if (cross.sum > best.sum) best = cross;
        if (right.sum > best.sum) best = right;
        frames.push({ line: 4, note: `Largest of left ${left.sum}, crossing ${cross.sum} and right ${right.sum} is ${best.sum}.`, rows: [{ label: 'a', cells: a.slice(), hl: rowHl(lo, hi) }], vars: { best: best.sum } });
        return best;
      };
      if (n === 0) {
        frames.push({ line: 0, note: 'An empty row has no subarray, so there is no answer.', rows: [{ label: 'a', cells: [], hl: {} }], vars: {} });
        frames.push({ line: 5, note: 'Done: no answer.', rows: [{ label: 'a', cells: [], hl: {} }], vars: {} });
        return { frames, result: null };
      }
      const best = rec(0, n);
      frames.push({ line: 5, note: `Done: the best subarray is indices ${best.from} to ${best.to - 1} (${best.to} is the exclusive end), with sum ${best.sum}.`, rows: [{ label: 'a', cells: a.slice(), hl: rowHl(best.from, best.to, Object.fromEntries(Array.from({ length: best.to - best.from }, (_, t) => [best.from + t, 'done']))) }], vars: { best: best.sum } });
      return { frames, result: { sum: best.sum, from: best.from, to: best.to, crosses } };
    },
    gen(r) { return { arr: H.ints(r, Math.floor(r() * 9), -5, 5) }; },
    tests: [
      { input: { arr: [-2, 1, -3, 4, -1, 2, 1, -5, 4] }, expect: { sum: 6, from: 3, to: 7, crosses: [-1, 1, 2, 1, -1, 0, 3, 6] } },
      { input: { arr: [-3] }, expect: { sum: -3, from: 0, to: 1, crosses: [] } },
      { input: { arr: [] }, expect: null },
      { input: { arr: [1, 2, 3] }, expect: { sum: 6, from: 0, to: 3, crosses: [5, 6] } },
    ],
  });

  /* ---------- 23. Strassen matrix multiplication (2 × 2 blocks; 4 × 4 by blocks) ---------- */
  const parseMatrix = (text) => {
    const rowsTxt = String(text == null ? '' : text).split(';').map((s) => s.trim()).filter(Boolean);
    if (rowsTxt.length !== 2 && rowsTxt.length !== 4) return null;
    const M = rowsTxt.map((r) => r.split(/\s+/).map(Number));
    if (M.some((r) => r.length !== M.length || r.some((x) => !Number.isInteger(x)))) return null;
    return M;
  };
  const mAdd = (X, Y) => X.map((r, i) => r.map((v, j) => v + Y[i][j]));
  const mSub = (X, Y) => X.map((r, i) => r.map((v, j) => v - Y[i][j]));
  const mMul = (X, Y) => {
    const n = X.length;
    return Array.from({ length: n }, (_, i) => Array.from({ length: n }, (_, j) => {
      let s = 0;
      for (let t = 0; t < n; t++) s += X[i][t] * Y[t][j];
      return s;
    }));
  };
  const mBlock = (M, bi, bj, k) => M.slice(bi * k, bi * k + k).map((r) => r.slice(bj * k, bj * k + k));
  A.add({
    id: 'strassen', name: 'Strassen matrix multiplication (2 × 2 blocks)', domain: 'dsa', skill: 'dsa.paradigms', view: 'table', family: 'Divide and conquer',
    summary: 'Ordinary multiplication of two 2 × 2 block matrices needs eight block products. Strassen found seven products, M1 to M7, that give the same four result blocks using only additions and subtractions to form their inputs. Fewer multiplications means a lower exponent: applied recursively the cost is n to the power log2(7), about n^2.807, against n^3. This lab applies the seven products once to a 2 × 2 matrix of numbers, or to a 4 × 4 matrix by treating it as 2 × 2 blocks.',
    complexity: [['Block products per level', '7 instead of 8'], ['Time, applied recursively', 'O(n^(log₂7)), about O(n^2.807)'], ['Lab', 'one level only; block products done the ordinary way']],
    code: ['split A and B into blocks A11 A12 A21 A22 and B11 B12 B21 B22', 'M1 = (A11 + A22)(B11 + B22)', 'M2 = (A21 + A22) B11', 'M3 = A11 (B12 − B22)', 'M4 = A22 (B21 − B11)', 'M5 = (A11 + A12) B22', 'M6 = (A21 − A11)(B11 + B12)', 'M7 = (A12 − A22)(B21 + B22)', 'C11 = M1 + M4 − M5 + M7;  C12 = M3 + M5', 'C21 = M2 + M4;  C22 = M1 − M2 + M3 + M6', 'done: assemble C from its four blocks'],
    inputs: [
      { key: 'a', label: 'Matrix A (rows separated by ;)', type: 'text', default: '1 2; 3 4', max: 80 },
      { key: 'b', label: 'Matrix B (rows separated by ;)', type: 'text', default: '5 6; 7 8', max: 80 },
    ],
    presets: [{ label: 'Two by two', values: { a: '1 2; 3 4', b: '5 6; 7 8' } }, { label: 'Four by four, blocks', values: { a: '1 2 0 0; 3 4 0 0; 0 0 0 0; 0 0 0 0', b: '5 6 0 0; 7 8 0 0; 0 0 0 0; 0 0 0 0' } }],
    run({ a, b }) {
      const frames = [];
      const X = parseMatrix(a), Y = parseMatrix(b);
      if (!X || !Y || X.length !== Y.length) {
        frames.push({ line: -1, note: 'A and B must both be 2 × 2 or both 4 × 4 whole-number matrices. No answer.', view: 'array', rows: [{ label: 'input', cells: [] }] });
        frames.push({ line: 10, note: 'Done: no answer.', view: 'array', rows: [{ label: 'input', cells: [] }] });
        return { frames, result: null };
      }
      const n = X.length, k = n / 2;
      const A11 = mBlock(X, 0, 0, k), A12 = mBlock(X, 0, 1, k), A21 = mBlock(X, 1, 0, k), A22 = mBlock(X, 1, 1, k);
      const B11 = mBlock(Y, 0, 0, k), B12 = mBlock(Y, 0, 1, k), B21 = mBlock(Y, 1, 0, k), B22 = mBlock(Y, 1, 1, k);
      const show = (Mx) => (k === 1 ? String(Mx[0][0]) : JSON.stringify(Mx));
      const formulas = ['(A11 + A22)(B11 + B22)', '(A21 + A22) B11', 'A11 (B12 − B22)', 'A22 (B21 − B11)', '(A11 + A12) B22', '(A21 − A11)(B11 + B12)', '(A12 − A22)(B21 + B22)'];
      const labels = ['M1', 'M2', 'M3', 'M4', 'M5', 'M6', 'M7'];
      const Ms = [
        mMul(mAdd(A11, A22), mAdd(B11, B22)),
        mMul(mAdd(A21, A22), B11),
        mMul(A11, mSub(B12, B22)),
        mMul(A22, mSub(B21, B11)),
        mMul(mAdd(A11, A12), B22),
        mMul(mSub(A21, A11), mAdd(B11, B12)),
        mMul(mSub(A12, A22), mAdd(B21, B22)),
      ];
      const vals = Ms.map(() => '—');
      const tableRows = () => labels.map((lab, i) => [formulas[i], vals[i]]);
      const tbl = (hl, extra) => Object.assign({ line: 0, note: '', cols: ['Formula', 'Value'], rowLabels: labels.slice(), corner: 'product', rows: tableRows(), hl: hl || {} }, extra || {});
      frames.push(tbl({}, { note: 'Split A and B into four blocks each: A11, A12, A21, A22 and B11, B12, B21, B22.' }));
      Ms.forEach((M, i) => {
        vals[i] = show(M);
        frames.push(tbl({ [`${i},1`]: 'write' }, { line: i + 1, note: `${labels[i]} = ${formulas[i]} = ${vals[i]}.` }));
      });
      const C11 = mAdd(mSub(mAdd(Ms[0], Ms[3]), Ms[4]), Ms[6]);
      const C12 = mAdd(Ms[2], Ms[4]);
      const C21 = mAdd(Ms[1], Ms[3]);
      const C22 = mAdd(mAdd(mSub(Ms[0], Ms[1]), Ms[2]), Ms[5]);
      const C = Array.from({ length: n }, (_, i) => Array.from({ length: n }, (_, j) => {
        const bi = Math.floor(i / k), bj = Math.floor(j / k);
        return [[C11, C12], [C21, C22]][bi][bj][i % k][j % k] + 0;
      }));
      frames.push(tbl({ '0,1': 'done', '2,1': 'done', '4,1': 'done' }, { line: 8, note: 'C11 and C12 come from M1, M3, M4, M5 and M7.' }));
      frames.push(tbl({ '1,1': 'done', '3,1': 'done', '5,1': 'done' }, { line: 9, note: 'C21 and C22 come from M1, M2, M3, M4 and M6.', also: [{ view: 'table', title: 'C = A × B', cols: C.map((_, j) => `col ${j + 1}`), rows: C.map((r) => r.slice()) }] }));
      frames.push(tbl({}, { line: 10, note: `Done: C = A × B, with ${n}×${n} entries.`, also: [{ view: 'table', title: 'C = A × B', cols: C.map((_, j) => `col ${j + 1}`), rows: C.map((r) => r.slice()) }] }));
      const m = Ms.map((M) => (k === 1 ? M[0][0] : M.map((r) => r.slice())));
      return { frames, result: { c: C, m } };
    },
    gen(r) {
      const n = r() < 0.5 ? 2 : 4;
      const mk = () => Array.from({ length: n }, () => H.ints(r, n, -3, 3).join(' ')).join('; ');
      return { a: mk(), b: mk() };
    },
    tests: [
      { input: { a: '1 2; 3 4', b: '5 6; 7 8' }, expect: { c: [[19, 22], [43, 50]], m: [65, 35, -2, 8, 24, 22, -30] } },
      { input: { a: '1 0; 0 1', b: '2 3; 4 5' }, expect: { c: [[2, 3], [4, 5]], m: [14, 2, -2, 2, 5, -5, -9] } },
      { input: { a: '1 2 0 0; 3 4 0 0; 0 0 0 0; 0 0 0 0', b: '5 6 0 0; 7 8 0 0; 0 0 0 0; 0 0 0 0' }, expect: { c: [[19, 22, 0, 0], [43, 50, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0]], m: [[[19, 22], [43, 50]], [[0, 0], [0, 0]], [[0, 0], [0, 0]], [[0, 0], [0, 0]], [[0, 0], [0, 0]], [[-19, -22], [-43, -50]], [[0, 0], [0, 0]]] } },
      { input: { a: '1 2 3; 4 5 6', b: '1 2; 3 4' }, expect: null },
    ],
  });

  /* ---------- 24. fast Fourier transform: polynomial multiplication (small sizes) ---------- */
  A.add({
    id: 'fft', name: 'Fast Fourier transform (recursive, small sizes)', domain: 'dsa', skill: 'dsa.paradigms', view: 'array', family: 'Divide and conquer',
    summary: 'The fast Fourier transform turns a list of n values into its frequency content in O(n log n) steps, by splitting the list into even and odd positions and combining two half-size transforms with twiddle factors (complex roots of unity that rotate the odd half before it is added). Multiplying two polynomials is then easy: transform both, multiply the results entry by entry, and transform back. Coefficients are whole numbers here, and the rounding removes the small floating-point error, so the product comes out exactly for these small sizes. Floating-point rounding is still an approximation in general. Complex numbers are shown rounded to 2 decimal places.',
    complexity: [['Time', 'O(n log n) for the transform, O(n log n) for a product'], ['Extra space', 'O(n) live at a time; O(n log n) allocated over the recursion'], ['Naive product', 'O(n²)']],
    code: ['pad a and b with zeros to the same power of two N ≥ len(a) + len(b) − 1', 'FFT(x): if size is 1, return x; split into even and odd positions', '  combine: for k: t = w^k · odd[k]; out[k] = even[k] + t; out[k + N/2] = even[k] − t', 'multiply the two spectra entry by entry', 'inverse FFT (w uses the opposite sign), then divide by N and round', 'done: the rounded coefficients are the product'],
    inputs: [
      { key: 'a', label: 'Coefficients of the first polynomial (lowest power first)', type: 'numbers', default: '1 2 3', max: 4, int: true, lo: -9, hi: 9 },
      { key: 'b', label: 'Coefficients of the second polynomial', type: 'numbers', default: '4 5', max: 4, int: true, lo: -9, hi: 9 },
    ],
    presets: [{ label: 'Two ones', values: { a: '1 1', b: '1 1' } }, { label: 'Single terms', values: { a: '7', b: '3' } }],
    run({ a, b }) {
      const frames = [];
      if (!a.length || !b.length) {
        frames.push({ line: -1, note: 'An empty polynomial has no product.', view: 'array', rows: [{ label: 'product', cells: [] }] });
        frames.push({ line: 5, note: 'Done: the product is empty.', view: 'array', rows: [{ label: 'product', cells: [] }] });
        return { frames, result: { product: [], spectrum: [] } };
      }
      const len = a.length + b.length - 1;
      let N = 1;
      while (N < len) N *= 2;
      const cx = (re, im) => ({ re, im });
      const rnd = (v) => Math.round(v * 100) / 100;
      const fmt = (z) => `${rnd(z.re)}${z.im < 0 ? '-' : '+'}${Math.abs(rnd(z.im))}i`;
      const pad = (arr) => { const out = arr.map((v) => cx(v, 0)); while (out.length < N) out.push(cx(0, 0)); return out; };
      const transform = (x, sign, tag) => {
        if (x.length === 1) return x;
        const m = x.length, h = m / 2;
        const ev = transform(x.filter((_, i) => i % 2 === 0), sign, tag);
        const od = transform(x.filter((_, i) => i % 2 === 1), sign, tag);
        const out = Array(m);
        for (let k = 0; k < h; k++) {
          const ang = sign * 2 * Math.PI * k / m;
          const wr = Math.cos(ang), wi = Math.sin(ang);
          const tr = wr * od[k].re - wi * od[k].im, ti = wr * od[k].im + wi * od[k].re;
          out[k] = cx(ev[k].re + tr, ev[k].im + ti);
          out[k + h] = cx(ev[k].re - tr, ev[k].im - ti);
        }
        frames.push({ line: 2, note: `${tag}: combine two size-${h} results into size ${m} with twiddle factors.`, rows: [{ label: `${tag}, size ${m}`, cells: out.map(fmt), hl: {} }] });
        return out;
      };
      frames.push({ line: 0, note: `Pad both polynomials to size ${N}, the smallest power of two that holds ${len} coefficients.`, rows: [{ label: 'a', cells: pad(a).map(fmt), hl: {} }, { label: 'b', cells: pad(b).map(fmt), hl: {} }] });
      const SA = transform(pad(a), -1, 'FFT of a');
      const SB = transform(pad(b), -1, 'FFT of b');
      const P = SA.map((z, i) => cx(z.re * SB[i].re - z.im * SB[i].im, z.re * SB[i].im + z.im * SB[i].re));
      frames.push({ line: 3, note: 'Multiply the two spectra entry by entry.', rows: [{ label: 'product of spectra', cells: P.map(fmt), hl: {} }] });
      const inv = transform(P, 1, 'inverse');
      const product = inv.slice(0, len).map((z) => Math.round(z.re / N) + 0);
      frames.push({ line: 4, note: `Divide by ${N} and round: the coefficients are ${product.join(', ')}.`, rows: [{ label: 'product', cells: product.slice(), hl: product.reduce((h, _, t) => Object.assign(h, { [t]: 'done' }), {}) }] });
      frames.push({ line: 5, note: `Done: the product polynomial has ${len} coefficients.`, rows: [{ label: 'product', cells: product.slice(), hl: {} }] });
      const spectrum = SA.map((z) => [Math.round(z.re * 10000) / 10000 + 0, Math.round(z.im * 10000) / 10000 + 0]);
      return { frames, result: { product, spectrum } };
    },
    gen(r) {
      return { a: H.ints(r, Math.floor(r() * 5), -4, 4), b: H.ints(r, Math.floor(r() * 5), -4, 4) };
    },
    tests: [
      { input: { a: [1, 1], b: [1, 1] }, expect: { product: [1, 2, 1], spectrum: [[2, 0], [1, -1], [0, 0], [1, 1]] } },
      { input: { a: [3], b: [2] }, expect: { product: [6], spectrum: [[3, 0]] } },
      { input: { a: [1, 2, 3], b: [4, 5] }, expect: { product: [4, 13, 22, 15], spectrum: [[6, 0], [-2, -2], [2, 0], [-2, 2]] } },
      { input: { a: [], b: [1, 2] }, expect: { product: [], spectrum: [] } },
    ],
  });

  /* ---------- 25. matrix exponentiation for linear recurrences (Fibonacci) ---------- */
  A.add({
    id: 'matrix-exponentiation', name: 'Matrix exponentiation for linear recurrences', domain: 'dsa', skill: 'dsa.paradigms', view: 'table', family: 'Recurrences',
    summary: 'Fibonacci numbers satisfy a linear recurrence, and one step of it is a 2 × 2 matrix multiplication: [[1,1],[1,0]] to the power n holds F(n+1), F(n) and F(n-1). Raising a matrix to a power by repeated squaring takes O(log n) multiplications instead of n. Each bit of n decides whether the current square joins the answer. This lab shows each square and multiplication in a table, so you can follow the binary digits of n.',
    complexity: [['Time', 'O(log n) matrix products; each 2 × 2 product uses 8 multiplications (k × k matrices: O(k³) per product)'], ['Extra space', 'O(1)'], ['Naive recurrence', 'O(n) additions']],
    code: ['result = identity; base = [[1, 1], [1, 0]]; e = n', 'while e > 0:', '  if e is odd: result = result × base', '  e = e div 2; if e > 0: base = base × base', 'done: result = M^n, and F(n) is its top-right entry'],
    inputs: [{ key: 'n', label: 'n', type: 'int', default: '10', lo: 0, hi: 60 }],
    presets: [{ label: 'Five', values: { n: '5' } }, { label: 'Ten', values: { n: '10' } }],
    run({ n }) {
      const mul = (X, Y) => [
        [X[0][0] * Y[0][0] + X[0][1] * Y[1][0], X[0][0] * Y[0][1] + X[0][1] * Y[1][1]],
        [X[1][0] * Y[0][0] + X[1][1] * Y[1][0], X[1][0] * Y[0][1] + X[1][1] * Y[1][1]],
      ];
      const show = (X) => `[[${X[0][0]}, ${X[0][1]}], [${X[1][0]}, ${X[1][1]}]]`;
      let res = [[1, 0], [0, 1]], base = [[1, 1], [1, 0]], e = n;
      const ops = [];
      const rows = [['start', show(base), show(res)]];
      const frames = [];
      const cols = ['Step', 'Base', 'Result'];
      frames.push({ line: 0, note: `Start with result = identity and base = [[1,1],[1,0]]; e = ${n}.`, cols, rows: rows.map((r) => r.slice()) });
      while (e > 0) {
        frames.push({ line: 1, note: `e = ${e} (binary ${e.toString(2)}): the lowest bit is ${e % 2 === 1 ? '1' : '0'}.`, cols, rows: rows.map((r) => r.slice()) });
        if (e % 2 === 1) {
          res = mul(res, base);
          ops.push('M');
          rows.push(['multiply result by base (e is odd)', show(base), show(res)]);
          frames.push({ line: 2, note: `e is odd: result = result × base = ${show(res)}.`, cols, rows: rows.map((r) => r.slice()), hl: { [`${rows.length - 1},2`]: 'write' } });
        }
        e = Math.floor(e / 2);
        if (e > 0) {
          base = mul(base, base);
          ops.push('S');
          rows.push(['square base (e is now ' + e + ')', show(base), show(res)]);
          frames.push({ line: 3, note: `e is now ${e}: base = base × base = ${show(base)}.`, cols, rows: rows.map((r) => r.slice()), hl: { [`${rows.length - 1},1`]: 'write' } });
        }
      }
      const fib = res[0][1];
      frames.push({ line: 4, note: `Done: M^${n} = ${show(res)}, so F(${n}) = ${fib}.`, cols, rows: rows.map((r) => r.slice()), hl: { [`${rows.length - 1},2`]: 'done' } });
      return { frames, result: { fib, power: res, ops } };
    },
    gen(r) { return { n: Math.floor(r() * 31) }; },
    tests: [
      { input: { n: 0 }, expect: { fib: 0, power: [[1, 0], [0, 1]], ops: [] } },
      { input: { n: 1 }, expect: { fib: 1, power: [[1, 1], [1, 0]], ops: ['M'] } },
      { input: { n: 5 }, expect: { fib: 5, power: [[8, 5], [5, 3]], ops: ['M', 'S', 'S', 'M'] } },
      { input: { n: 10 }, expect: { fib: 55, power: [[89, 55], [55, 34]], ops: ['S', 'M', 'S', 'S', 'M'] } },
    ],
  });
})();

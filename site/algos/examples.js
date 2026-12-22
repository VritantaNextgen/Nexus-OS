/* Reference algorithms, one per view. They are real Lab entries and the templates writers copy.
   Contract: docs/ALGO_BRIEF.md. */
(function () {
  'use strict';
  const A = (typeof window !== 'undefined' ? window : globalThis).NXALGO;
  const { H } = A;

  /* ---------- array view: bubble sort ---------- */
  A.add({
    id: 'bubble-sort', name: 'Bubble sort', domain: 'dsa', skill: 'dsa.sorting', view: 'array', family: 'Sorting',
    summary: 'Walk the row again and again, swapping any neighbours that are out of order. After each pass the largest unsorted value has bubbled to the end, so the sorted tail grows by one. Stop early when a pass makes no swap.',
    complexity: [['Time, worst and average', 'O(n²)'], ['Time, best (already sorted)', 'O(n)'], ['Extra space', 'O(1)'], ['Stable', 'yes (equal values keep their order)']],
    code: ['for end from n-1 down to 1:', '  swapped = false', '  for i from 0 to end-1:', '    if a[i] > a[i+1]:', '      swap a[i], a[i+1]; swapped = true', '  if not swapped: stop (already sorted)', 'done: a is sorted'],
    inputs: [{ key: 'arr', label: 'Numbers to sort', type: 'numbers', default: '5 1 4 2 8 3', max: 16, min: 0 }],
    presets: [{ label: 'Reversed', values: { arr: '9 8 7 6 5 4 3 2' } }, { label: 'Already sorted', values: { arr: '1 2 3 4 5 6' } }, { label: 'With duplicates', values: { arr: '3 1 3 2 1' } }],
    run({ arr }) {
      const a = arr.slice(), n = a.length, frames = [];
      const done = {};
      const snap = (line, note, hl, ptr) => frames.push({ line, note, rows: [{ cells: a.slice(), bars: true, hl: Object.assign({}, done, hl || {}), ptr: ptr || {} }] });
      snap(-1, n < 2 ? 'A row of 0 or 1 items is already sorted.' : `Start with ${n} numbers. Each pass pushes the largest remaining value to the end.`);
      let comparisons = 0, swaps = 0;
      for (let end = n - 1; end >= 1; end--) {
        let swapped = false;
        snap(1, `Pass ${n - end}: compare neighbours up to index ${end}.`, {}, { end });
        for (let i = 0; i < end; i++) {
          comparisons++;
          snap(3, `Compare a[${i}] = ${a[i]} with a[${i + 1}] = ${a[i + 1]}.`, { [i]: 'compare', [i + 1]: 'compare' }, { i, end });
          if (a[i] > a[i + 1]) {
            [a[i], a[i + 1]] = [a[i + 1], a[i]]; swaps++; swapped = true;
            snap(4, `${a[i + 1]} > ${a[i]}, so swap them.`, { [i]: 'swap', [i + 1]: 'swap' }, { i, end });
          }
        }
        done[end] = 'done';
        if (!swapped) {
          for (let k = 0; k < end; k++) done[k] = 'done';
          snap(5, `No swaps in this pass, so the row is sorted. Stop early after ${comparisons} comparisons.`);
          break;
        }
        snap(2, `${a[end]} is now in its final place.`, {}, { end });
      }
      for (let k = 0; k < n; k++) done[k] = 'done';
      snap(6, `Sorted with ${comparisons} comparisons and ${swaps} swaps.`);
      return { frames, result: a };
    },
    gen(r) { return { arr: H.ints(r, Math.floor(r() * 12), -20, 40) }; },
    tests: [{ input: { arr: [5, 1, 4, 2, 8] }, expect: [1, 2, 4, 5, 8] }, { input: { arr: [] }, expect: [] }, { input: { arr: [7] }, expect: [7] }, { input: { arr: [2, 2, 1] }, expect: [1, 2, 2] }],
  });

  /* ---------- graph view: breadth-first search ---------- */
  A.add({
    id: 'bfs', name: 'Breadth-first search (BFS)', domain: 'dsa', skill: 'dsa.graphs', view: 'graph', family: 'Graph search',
    summary: 'Explore a graph in rings: first the start, then every neighbour one edge away, then everything two edges away, and so on. A first-in, first-out queue keeps the ring order, so in an unweighted graph BFS finds the path with the fewest edges.',
    complexity: [['Time', 'O(V + E)'], ['Extra space', 'O(V) for the queue and the visited set'], ['Finds', 'fewest-edge paths in unweighted graphs']],
    code: ['mark start visited; queue = [start]', 'while queue is not empty:', '  u = queue.pop_front()', '  for each neighbour v of u (in order):', '    if v not visited:', '      mark v visited; dist[v] = dist[u] + 1; queue.push_back(v)', 'done: dist holds the fewest edges from start'],
    inputs: [{ key: 'edges', label: 'Edges (A-B, comma separated)', type: 'edges', default: 'A-B, A-C, B-D, C-D, C-E, D-F, E-F', max: 30 }, { key: 'start', label: 'Start node', type: 'text', default: 'A', max: 8 }],
    presets: [{ label: 'A line', values: { edges: 'A-B, B-C, C-D, D-E', start: 'A' } }, { label: 'Two parts', values: { edges: 'A-B, B-C, D-E', start: 'A' } }],
    run({ edges, start }) {
      const g = H.adj(edges, false), nodes = H.nodesOf(edges);
      if (!g[start]) { return { frames: [{ line: -1, note: `Start node "${start}" is not in the graph.`, nodes: nodes.map((id) => ({ id })), edges, weighted: false }], result: {} }; }
      const frames = [], dist = { [start]: 0 }, order = [], hl = {}, eh = {};
      const q = [start];
      const snap = (line, note) => frames.push({ line, note, nodes: nodes.map((id) => ({ id })), edges, weighted: false, nodeHl: Object.assign({}, hl), edgeHl: Object.assign({}, eh), nodeLabel: Object.fromEntries(Object.entries(dist).map(([k, v]) => [k, 'd=' + v])), side: [{ label: 'Queue (front first)', items: q.slice() }, { label: 'Visit order', items: order.slice() }] });
      hl[start] = 'frontier';
      snap(0, `Mark ${start} visited (distance 0) and put it in the queue.`);
      while (q.length) {
        const u = q.shift();
        hl[u] = 'active'; order.push(u);
        snap(2, `Take ${u} from the front of the queue.`);
        for (const [v] of g[u]) {
          if (dist[v] == null) {
            dist[v] = dist[u] + 1; q.push(v); hl[v] = 'frontier'; eh[H.ek(u, v)] = 'path';
            snap(5, `${v} is new: distance ${dist[v]}, add it to the back of the queue.`);
          } else {
            snap(4, `${v} was already visited, skip it.`);
          }
        }
        hl[u] = 'visited';
      }
      nodes.forEach((n) => { if (dist[n] == null) hl[n] = 'removed'; });
      snap(6, `Done. ${order.length} of ${nodes.length} nodes are reachable from ${start}.${order.length < nodes.length ? ' Grey-dashed nodes cannot be reached.' : ''}`);
      return { frames, result: dist };
    },
    gen(r) {
      const n = 2 + Math.floor(r() * 7), L = 'ABCDEFGHIJ', e = [];
      for (let i = 1; i < n; i++) if (r() < 0.85) e.push([L[i], L[Math.floor(r() * i)], 1]);
      for (let k = 0; k < n; k++) { const a = Math.floor(r() * n), b = Math.floor(r() * n); if (a !== b) e.push([L[a], L[b], 1]); }
      if (!e.length) e.push(['A', 'B', 1]);
      return { edges: e, start: e[0][0] };
    },
    tests: [
      { input: { edges: [['A', 'B', 1], ['B', 'C', 1], ['A', 'C', 1]], start: 'A' }, expect: { A: 0, B: 1, C: 1 } },
      { input: { edges: [['A', 'B', 1], ['C', 'D', 1]], start: 'C' }, expect: { C: 0, D: 1 } },
      { input: { edges: [['A', 'B', 1]], start: 'Z' }, expect: {} },
    ],
  });

  /* ---------- grid view: N-queens backtracking ---------- */
  A.add({
    id: 'n-queens', name: 'N-queens (backtracking)', domain: 'dsa', skill: 'dsa.paradigms', view: 'grid', family: 'Backtracking',
    summary: 'Place one queen per row so that no two share a column or a diagonal. A queen attacks along its column and both of its diagonals, and one queen per row means rows never need checking.Try each column in the current row; if it is safe, move to the next row; if no column works, back up one row and try that queen\'s next column. This is backtracking: build a partial answer and undo the last choice when it leads nowhere.',
    complexity: [['Time, worst', 'O(n!) placements, far fewer with pruning'], ['Extra space', 'O(n)']],
    code: ['place(row):', '  if row == n: a solution is found', '  for col from 0 to n-1:', '    if no queen attacks (row, col):', '      put a queen at (row, col); place(row + 1)', '      if solved: return', '      remove the queen (backtrack)', 'no column fits this row: return to the row above'],
    inputs: [{ key: 'n', label: 'Board size n', type: 'int', default: '5', lo: 1, hi: 8 }],
    presets: [{ label: '4 × 4', values: { n: '4' } }, { label: '6 × 6', values: { n: '6' } }, { label: '3 × 3 (no answer)', values: { n: '3' } }],
    run({ n }) {
      const cols = [], frames = [];
      let steps = 0;
      const board = (hl) => {
        const cells = Array(n * n).fill('.');
        cols.forEach((c, r) => { cells[r * n + c] = 'Q'; });
        return { w: n, h: n, cells, hl: hl || {} };
      };
      const safe = (r, c) => cols.every((cc, rr) => cc !== c && Math.abs(cc - c) !== r - rr);
      const attacker = (r, c) => {
        for (let rr = 0; rr < cols.length; rr++) {
          const cc = cols[rr];
          if (cc === c) return `the queen at row ${rr}, column ${cc} shares its column`;
          if (Math.abs(cc - c) === r - rr) return `the queen at row ${rr}, column ${cc} is on its diagonal`;
        }
        return 'a queen above it';
      };
      const snap = (line, note, hl) => { if (frames.length < 900) frames.push(Object.assign({ line, note }, board(hl))); };
      snap(-1, `Place ${n} queens on a ${n} × ${n} board, one per row.`);
      let solved = false;
      (function place(r) {
        if (r === n) { solved = true; return; }
        for (let c = 0; c < n && !solved; c++) {
          steps++;
          if (safe(r, c)) {
            cols.push(c);
            snap(4, `Row ${r}, column ${c} is safe: place a queen.`, { [r * n + c]: 'active' });
            place(r + 1);
            if (solved) return;
            cols.pop();
            snap(6, `Nothing fits below, so remove the queen from row ${r}, column ${c}.`, { [r * n + c]: 'removed' });
          } else {
            snap(3, `Row ${r}, column ${c} is attacked: ${attacker(r, c)}.`, { [r * n + c]: 'miss' });
          }
        }
        if (!solved && r > 0) snap(7, `No column works in row ${r}: back up to row ${r - 1}.`);
      })(0);
      const hl = {};
      cols.forEach((c, r) => { hl[r * n + c] = 'done'; });
      if (solved) snap(1, `Solved after trying ${steps} squares.`, hl);
      else snap(7, `Every option failed: there is no way to place ${n} queens on a ${n} × ${n} board.`);
      return { frames, result: solved ? cols.slice() : null };
    },
    gen(r) { return { n: 1 + Math.floor(r() * 8) }; },
    tests: [{ input: { n: 4 }, expect: [1, 3, 0, 2] }, { input: { n: 1 }, expect: [0] }, { input: { n: 3 }, expect: null }, { input: { n: 2 }, expect: null }],
  });

  /* ---------- table view: longest common subsequence ---------- */
  A.add({
    id: 'lcs', name: 'Longest common subsequence (LCS)', domain: 'dsa', skill: 'dsa.paradigms', view: 'table', family: 'Dynamic programming',
    summary: 'Find the longest sequence of characters that appears in both strings in the same order (not necessarily side by side). Cell [i][j] holds the LCS length of the first i characters of A and the first j of B. If those characters match, take the diagonal plus one; otherwise take the better of the cell above and the cell to the left. Walk back from the corner to read the answer.',
    complexity: [['Time', 'O(m × n)'], ['Extra space', 'O(m × n) table (only two rows, O(min(m, n)), if you need just the length)']],
    code: ['dp[0][*] = dp[*][0] = 0', 'for i in 1..m, j in 1..n:', '  if A[i] == B[j]: dp[i][j] = dp[i-1][j-1] + 1', '  else: dp[i][j] = max(dp[i-1][j], dp[i][j-1])', 'walk back from dp[m][n]: diagonal on a match, else toward the larger neighbour', 'done: the collected characters, reversed, are an LCS'],
    inputs: [{ key: 'a', label: 'String A', type: 'text', default: 'ABCBDAB', max: 10 }, { key: 'b', label: 'String B', type: 'text', default: 'BDCABA', max: 10 }],
    presets: [{ label: 'No overlap', values: { a: 'ABC', b: 'XYZ' } }, { label: 'Same string', values: { a: 'DATA', b: 'DATA' } }],
    run({ a, b }) {
      const m = a.length, n = b.length, dp = Array.from({ length: m + 1 }, () => Array(n + 1).fill(0)), frames = [];
      const view = (hl) => ({ cols: ['ε', ...b], rows: dp.map((r) => r.slice()), rowLabels: ['ε', ...a], corner: 'A \\ B', hl: hl || {} });
      frames.push(Object.assign({ line: 0, note: 'Row 0 and column 0 compare against an empty string, so they are all 0.' }, view()));
      for (let i = 1; i <= m; i++) for (let j = 1; j <= n; j++) {
        if (a[i - 1] === b[j - 1]) {
          dp[i][j] = dp[i - 1][j - 1] + 1;
          frames.push(Object.assign({ line: 2, note: `${a[i - 1]} = ${b[j - 1]}: take the diagonal ${dp[i - 1][j - 1]} + 1 = ${dp[i][j]}.` }, view({ [`${i},${j}`]: 'write', [`${i - 1},${j - 1}`]: 'compare' })));
        } else {
          dp[i][j] = Math.max(dp[i - 1][j], dp[i][j - 1]);
          frames.push(Object.assign({ line: 3, note: `${a[i - 1]} ≠ ${b[j - 1]}: take the larger of above (${dp[i - 1][j]}) and left (${dp[i][j - 1]}) = ${dp[i][j]}.` }, view({ [`${i},${j}`]: 'write', [`${i - 1},${j}`]: 'compare', [`${i},${j - 1}`]: 'compare' })));
        }
      }
      let i = m, j = n, out = '';
      const hl = {};
      while (i > 0 && j > 0) {
        hl[`${i},${j}`] = 'path';
        if (a[i - 1] === b[j - 1]) { out = a[i - 1] + out; i--; j--; } else if (dp[i - 1][j] >= dp[i][j - 1]) i--; else j--;
      }
      frames.push(Object.assign({ line: 4, note: `Walk back from the bottom-right cell, following the cells you filled in. Every diagonal step on a match adds a character.` }, view(hl)));
      frames.push(Object.assign({ line: 5, note: m && n ? `An LCS is "${out}", length ${out.length}.` : 'One string is empty, so the LCS is empty.' }, view(hl)));
      return { frames, result: dp[m][n] };
    },
    gen(r) { const s = (k) => Array.from({ length: k }, () => 'ABCD'[Math.floor(r() * 4)]).join(''); return { a: s(Math.floor(r() * 9)), b: s(Math.floor(r() * 9)) }; },
    tests: [{ input: { a: 'ABCBDAB', b: 'BDCABA' }, expect: 4 }, { input: { a: '', b: 'ABC' }, expect: 0 }, { input: { a: 'ABC', b: 'XYZ' }, expect: 0 }, { input: { a: 'DATA', b: 'DATA' }, expect: 4 }],
  });

  /* ---------- tree view: binary search tree insert ---------- */
  A.add({
    id: 'bst-insert', name: 'Binary search tree insert', domain: 'dsa', skill: 'dsa.trees', view: 'tree', family: 'Trees',
    summary: 'Insert keys one at a time. Start at the root; go left if the new key is smaller, right if it is larger, and hang it where you fall off the tree. The shape depends on the insertion order: sorted input makes a long chain, which is why balanced trees exist. Reading the keys left, node, right (an in-order walk) lists them in sorted order.',
    complexity: [['Time per insert', 'O(height): O(log n) if balanced, O(n) for a chain'], ['Extra space', 'O(1) iterative']],
    code: ['for each key k:', '  if the tree is empty: k becomes the root', '  node = root', '  while true:', '    if k < node: go left (hang k here if empty)', '    else if k > node: go right (hang k here if empty)', '    else: k is already present, skip it', 'done: in-order walk gives the keys sorted'],
    inputs: [{ key: 'keys', label: 'Keys in insertion order', type: 'numbers', default: '50 30 70 20 40 60 80', max: 15, int: true }],
    presets: [{ label: 'Sorted input (a chain)', values: { keys: '10 20 30 40 50' } }, { label: 'Duplicates', values: { keys: '5 3 5 8 3' } }],
    run({ keys }) {
      const T = {}, frames = [];
      let root = null;
      const view = (hl) => ({ root, nodes: Object.values(T).map((x) => ({ id: x.id, label: String(x.k), children: x.l == null && x.r == null ? [] : [x.l, x.r] })), hl: hl || {} });
      const snap = (line, note, hl) => frames.push(Object.assign({ line, note }, view(hl)));
      snap(-1, keys.length ? `Insert ${keys.length} keys in the order given.` : 'No keys to insert.');
      let id = 0;
      for (const k of keys) {
        if (root == null) { T[id] = { id: String(id), k, l: null, r: null }; root = String(id); id++; snap(1, `The tree is empty, so ${k} becomes the root.`, { [root]: 'write' }); continue; }
        let cur = root;
        for (;;) {
          const nd = T[cur];
          if (k < nd.k) {
            snap(4, `${k} < ${nd.k}: go left.`, { [cur]: 'compare' });
            if (nd.l == null) { T[id] = { id: String(id), k, l: null, r: null }; nd.l = String(id); snap(4, `Left of ${nd.k} is empty: hang ${k} there.`, { [String(id)]: 'write' }); id++; break; }
            cur = nd.l;
          } else if (k > nd.k) {
            snap(5, `${k} > ${nd.k}: go right.`, { [cur]: 'compare' });
            if (nd.r == null) { T[id] = { id: String(id), k, l: null, r: null }; nd.r = String(id); snap(5, `Right of ${nd.k} is empty: hang ${k} there.`, { [String(id)]: 'write' }); id++; break; }
            cur = nd.r;
          } else { snap(6, `${k} is already in the tree: skip it.`, { [cur]: 'found' }); break; }
        }
      }
      const inorder = [];
      (function walk(x) { if (x == null) return; walk(T[x].l); inorder.push(T[x].k); walk(T[x].r); })(root);
      let h = 0;
      (function dep(x, d) { if (x == null) return; h = Math.max(h, d); dep(T[x].l, d + 1); dep(T[x].r, d + 1); })(root, 1);
      snap(7, `Done: ${inorder.length} keys, height ${h}. In-order: ${inorder.join(' ')}.`);
      return { frames, result: { inorder, height: h } };
    },
    gen(r) { return { keys: H.ints(r, Math.floor(r() * 12), 1, 40) }; },
    tests: [{ input: { keys: [50, 30, 70, 20, 40] }, expect: { inorder: [20, 30, 40, 50, 70], height: 3 } }, { input: { keys: [] }, expect: { inorder: [], height: 0 } }, { input: { keys: [1, 2, 3] }, expect: { inorder: [1, 2, 3], height: 3 } }, { input: { keys: [5, 5] }, expect: { inorder: [5], height: 1 } }],
  });

  /* ---------- gantt view: first-come, first-served CPU scheduling ---------- */
  A.add({
    id: 'fcfs', name: 'First-come, first-served (FCFS) scheduling', domain: 'os', skill: 'os.sched', view: 'gantt', family: 'CPU scheduling',
    summary: 'Run processes in the order they arrive, each to completion. It is simple and fair in arrival order, but one long job at the front makes every short job behind it wait (the convoy effect).',
    complexity: [['Decision cost', 'O(1) per pick (a FIFO queue)'], ['Preemptive', 'no (a running job is never interrupted)'], ['Weakness', 'convoy effect: high average waiting time']],
    code: ['sort processes by arrival time (ties: by name)', 'time = 0', 'for each process p in that order:', '  if time < p.arrival: CPU idles until p.arrival', '  run p for its whole burst', '  finish = time; turnaround = finish - arrival; waiting = turnaround - burst', 'done: report average waiting and turnaround'],
    inputs: [{ key: 'arrival', label: 'Arrival times (P1, P2, …)', type: 'numbers', default: '0 1 2 3', max: 8, int: true, lo: 0, hi: 50 }, { key: 'burst', label: 'Burst times (same order)', type: 'numbers', default: '8 4 2 1', max: 8, int: true, lo: 1, hi: 30 }],
    presets: [{ label: 'Convoy effect', values: { arrival: '0 0 0', burst: '20 2 2' } }, { label: 'Idle gap', values: { arrival: '0 10', burst: '3 2' } }],
    run({ arrival, burst }) {
      if (arrival.length !== burst.length) throw new Error('Give one burst time per arrival time.');
      const P = arrival.map((a, i) => ({ name: 'P' + (i + 1), a, b: burst[i] }));
      const order = P.slice().sort((x, y) => x.a - y.a || (x.name < y.name ? -1 : 1));
      const segs = [], frames = [], rows = {};
      let t = 0;
      const table = () => ({ view: 'table', cols: ['Process', 'Arrival', 'Burst', 'Finish', 'Turnaround', 'Waiting'], rows: P.map((p) => [p.name, p.a, p.b, rows[p.name] ? rows[p.name][0] : '', rows[p.name] ? rows[p.name][1] : '', rows[p.name] ? rows[p.name][2] : '']) });
      const snap = (line, note) => frames.push({ line, note, segments: segs.slice(), end: Math.max(t, 1), now: t, also: [table()] });
      snap(0, P.length ? `Order by arrival: ${order.map((p) => p.name).join(', ')}.` : 'No processes.');
      for (const p of order) {
        if (t < p.a) { segs.push({ start: t, end: p.a, label: null }); t = p.a; snap(3, `Nothing has arrived yet: the CPU idles until ${p.a}.`); }
        const s = t; t += p.b; segs.push({ start: s, end: t, label: p.name });
        const tat = t - p.a, w = tat - p.b; rows[p.name] = [t, tat, w];
        snap(5, `${p.name} runs from ${s} to ${t}. Turnaround ${t} − ${p.a} = ${tat}; waiting ${tat} − ${p.b} = ${w}.`);
      }
      const n = P.length || 1, avgW = P.reduce((s, p) => s + rows[p.name][2], 0) / n, avgT = P.reduce((s, p) => s + rows[p.name][1], 0) / n;
      const r2 = (x) => Math.round(x * 100) / 100;
      snap(6, P.length ? `Average waiting ${r2(avgW)}, average turnaround ${r2(avgT)}.` : 'Nothing to schedule.');
      return { frames, result: { order: order.map((p) => p.name), waiting: P.map((p) => rows[p.name][2]), avgWaiting: r2(P.length ? avgW : 0) } };
    },
    gen(r) { const k = 1 + Math.floor(r() * 6); return { arrival: H.ints(r, k, 0, 12), burst: H.ints(r, k, 1, 9) }; },
    tests: [{ input: { arrival: [0, 1, 2, 3], burst: [8, 4, 2, 1] }, expect: { order: ['P1', 'P2', 'P3', 'P4'], waiting: [0, 7, 10, 11], avgWaiting: 7 } }, { input: { arrival: [0, 10], burst: [3, 2] }, expect: { order: ['P1', 'P2'], waiting: [0, 0], avgWaiting: 0 } }, { input: { arrival: [], burst: [] }, expect: { order: [], waiting: [], avgWaiting: 0 } }],
  });
})();

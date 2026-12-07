/* Heaps and priority queues for the Algorithm Lab. Contract: docs/ALGO_BRIEF.md. Spec: docs/algo_specs/heaps.md.
   Every heap is a binary (or d-ary) tree stored in an array: node i has children at d*i+1 .. d*i+d,
   and its parent at (i-1) // d. Tree nodes use array positions as ids, so the tree and the array underneath line up. */
(function () {
  'use strict';
  const A = (typeof window !== 'undefined' ? window : globalThis).NXALGO;
  const { H } = A;

  /* ---------- helpers used only in this file ---------- */
  const sw = (a, i, j) => { const t = a[i]; a[i] = a[j]; a[j] = t; };
  // keep only highlights that point at a real cell, so every frame passes the engine checks
  const keep = (hl, n) => {
    const o = {};
    Object.keys(hl || {}).forEach((k) => { if (+k >= 0 && +k < n) o[k] = hl[k]; });
    return o;
  };
  // a heap drawn as a tree: node ids are array positions
  const treeOf = (a, hl, d, lab) => {
    const n = a.length, nodes = [];
    for (let i = 0; i < n; i++) {
      const kids = [];
      for (let c = 1; c <= d; c++) { const j = d * i + c; kids.push(j < n ? String(j) : null); }
      nodes.push({ id: String(i), label: lab ? lab(a[i]) : String(a[i]), children: kids });
    }
    return { root: n ? '0' : null, nodes, hl: keep(hl, n) };
  };
  // a frame that shows a binary min-heap as a tree, with the same heap as an array underneath
  const heapFrame = (line, note, a, hl, ptr, extra) => {
    const t = treeOf(a, hl, 2);
    return Object.assign({
      line, note, view: 'tree', root: t.root, nodes: t.nodes, hl: t.hl,
      also: [{ view: 'array', title: 'The same heap as an array (index under each cell)', rows: [{ cells: a.slice(), hl: keep(hl, a.length), ptr: ptr || {} }] }],
    }, extra || {});
  };

  /* ---------- 1. heap-insert ---------- */
  A.add({
    id: 'heap-insert', name: 'Binary heap insert (sift up)', domain: 'dsa', skill: 'dsa.heaps', view: 'tree', family: 'Heap basics',
    summary: 'A binary min-heap is a complete binary tree in which every parent is no bigger than its children, so the smallest value is always at the top. To insert, put the new value in the next free slot at the bottom, then sift it up: while it is smaller than its parent, swap them. Each swap moves it up one level, so one insert costs at most the height of the tree, about log2 n swaps. The tree is stored in an array with no pointers: the children of index i sit at 2i+1 and 2i+2.',
    complexity: [['Time per insert, worst', 'O(log n): one swap per level'], ['Time to insert n keys', 'O(n log n) (build-heap does O(n))'], ['Extra space', 'O(1) beyond the array'], ['Stable', 'no']],
    code: ['heap = []  (a min-heap: each parent <= its children)', 'for each key k:', '  append k at the end; let i be its index', '  while i > 0 and heap[parent(i)] > heap[i]:', '    swap them; i = parent(i)', 'done: the array is a valid min-heap'],
    inputs: [{ key: 'keys', label: 'Keys to insert, in order', type: 'numbers', default: '50 30 70 20 40 60 10 35', max: 12, int: true, lo: -99, hi: 99 }],
    presets: [{ label: 'Descending (worst case)', values: { keys: '9 7 5 3 1' } }, { label: 'Duplicates', values: { keys: '4 4 2 4' } }],
    run({ keys }) {
      const h = [], frames = [];
      const snap = (line, note, hl, ptr) => frames.push(heapFrame(line, note, h, hl, ptr, { vars: { size: h.length } }));
      snap(0, keys.length ? `Start with an empty heap and insert ${keys.length} keys one at a time.` : 'There are no keys, so the heap stays empty.');
      for (const k of keys) {
        h.push(k);
        let i = h.length - 1, stopped = false;
        snap(2, `Append ${k} at the end, index ${i}.`, { [i]: 'write' }, { new: i });
        while (i > 0) {
          const p = (i - 1) >> 1;
          if (h[p] > k) {
            const c = i;
            snap(3, `${h[p]} > ${k}, so swap them.`, { [p]: 'compare', [c]: 'compare' }, { new: c });
            sw(h, c, p); i = p;
            snap(4, `${k} moves up to index ${p}.`, { [p]: 'swap', [c]: 'swap' }, { new: p });
          } else {
            snap(3, `${h[p]} is not bigger than ${k}, so ${k} stays at index ${i}.`, { [p]: 'compare', [i]: 'done' }, { new: i });
            stopped = true;
            break;
          }
        }
        if (!stopped) snap(3, `${k} is at the top now, so it stops.`, { 0: 'done' }, { new: 0 });
      }
      snap(5, h.length ? `Done. The top, ${h[0]}, is the smallest key, as the heap rule requires.` : 'Done. The heap is empty.', { 0: 'final' });
      return { frames, result: h.slice() };
    },
    gen(r) { return { keys: H.ints(r, Math.floor(r() * 9), -20, 60) }; },
    tests: [
      { input: { keys: [5, 3, 8, 1] }, expect: [1, 3, 8, 5] },
      { input: { keys: [] }, expect: [] },
      { input: { keys: [7] }, expect: [7] },
      { input: { keys: [9, 7, 5, 3, 1] }, expect: [1, 3, 7, 9, 5] },
      { input: { keys: [4, 4, 2, 4] }, expect: [2, 4, 4, 4] },
    ],
  });

  /* ---------- 2. heap-extract ---------- */
  A.add({
    id: 'heap-extract', name: 'Binary heap extract-min (sift down)', domain: 'dsa', skill: 'dsa.heaps', view: 'tree', family: 'Heap basics',
    summary: 'Removing the smallest item from a min-heap takes three moves. Take the top value out. Move the last item from the bottom into the empty top slot, which leaves the tree one item smaller. Then sift that item down: while one of its children is smaller than it, swap it with the smaller child and keep going. The item sinks at most one level per swap, so the cost is the height of the tree, about log2 n. When it stops, the rule that each parent is no bigger than its children holds again.',
    complexity: [['Time', 'O(log n): at most one swap per level'], ['Extra space', 'O(1)'], ['Stable', 'no']],
    code: ['if the heap is empty: return null', 'min = heap[0]', 'move the last item to index 0; the heap shrinks by one', 'while the item at i has a child smaller than it:', '  swap it with its smaller child c (the left child wins a tie); i = c', 'return min'],
    inputs: [{ key: 'keys', label: 'Keys (the heap is built from them first)', type: 'numbers', default: '50 30 70 20 40 60 10', max: 12, int: true, lo: -99, hi: 99 }],
    presets: [{ label: 'Single item', values: { keys: '4' } }, { label: 'Equal values', values: { keys: '2 2 2' } }, { label: 'Empty heap', values: { keys: '' } }],
    run({ keys }) {
      const h = [], frames = [];
      const snap = (line, note, hl, ptr) => frames.push(heapFrame(line, note, h, hl, ptr));
      snap(-1, keys.length ? `Build the heap from your keys first, inserting them one at a time with the heap-insert rule.` : 'There are no keys, so the heap is empty.');
      for (const k of keys) {
        h.push(k);
        let i = h.length - 1;
        snap(-1, `Build step: insert ${k} at the end, index ${i}.`, { [i]: 'write' });
        while (i > 0) {
          const p = (i - 1) >> 1;
          if (h[p] <= h[i]) { snap(-1, `${h[p]} is not bigger than ${k}, so ${k} stays.`, { [p]: 'compare', [i]: 'done' }); break; }
          const c = i;
          snap(-1, `${h[p]} > ${k}, so swap them.`, { [p]: 'compare', [c]: 'compare' });
          sw(h, c, p); i = p;
          snap(-1, `${k} moves up to index ${p}.`, { [p]: 'swap', [c]: 'swap' });
        }
      }
      if (!h.length) {
        snap(0, 'The heap is empty, so there is no minimum to remove.');
        snap(5, 'Return null: there is no answer.');
        return { frames, result: { min: null, heap: [] } };
      }
      const min = h[0];
      snap(1, `The heap was built from your keys. Its top, ${min}, is the smallest, so that is the minimum.`, { 0: 'found' }, { min: 0 });
      const last = h.pop();
      if (!h.length) {
        snap(2, `${min} was the only item, so the heap is now empty.`, {}, {});
      } else {
        h[0] = last;
        snap(2, `Move the last item, ${last}, into the empty top slot. The heap now has ${h.length} items.`, { 0: 'write' }, { new: 0 });
        let i = 0;
        for (;;) {
          const l = 2 * i + 1, r = l + 1;
          if (l >= h.length) { snap(3, `${h[i]} has no children, so it is at the bottom and stays.`, { [i]: 'done' }, { sink: i }); break; }
          const c = r < h.length && h[r] < h[l] ? r : l;
          const kids = r < h.length ? `${h[l]} and ${h[r]}` : `${h[l]}`;
          snap(3, `${h[i]} has child ${kids}. The smaller child is ${h[c]}.`, { [i]: 'compare', [c]: 'compare' }, { sink: i });
          if (h[c] < h[i]) {
            const from = i, v = h[i], cv = h[c];
            sw(h, i, c); i = c;
            snap(4, `${cv} < ${v}, so swap them. ${v} sinks to index ${c}.`, { [from]: 'swap', [c]: 'swap' }, { sink: c });
          } else {
            snap(3, `${h[i]} is not bigger than ${h[c]}, so it stays.`, { [i]: 'done' }, { sink: i });
            break;
          }
        }
      }
      snap(5, `Return ${min} as the minimum. The heap left behind is ${h.length ? h.join(' ') : 'empty'}.`, {}, {});
      return { frames, result: { min, heap: h.slice() } };
    },
    gen(r) { return { keys: H.ints(r, Math.floor(r() * 9), -20, 60) }; },
    tests: [
      { input: { keys: [5, 3, 8, 1] }, expect: { min: 1, heap: [3, 5, 8] } },
      { input: { keys: [] }, expect: { min: null, heap: [] } },
      { input: { keys: [7] }, expect: { min: 7, heap: [] } },
      { input: { keys: [2, 2, 2] }, expect: { min: 2, heap: [2, 2] } },
    ],
  });

  /* ---------- 3. build-heap ---------- */
  A.add({
    id: 'build-heap', name: 'Build a heap in O(n) (Floyd)', domain: 'dsa', skill: 'dsa.heaps', view: 'tree', family: 'Heap basics',
    summary: 'Turn an unordered array into a min-heap in place. Do not insert the values one by one. Instead, start at the last node that has a child and sink each node down, moving from the bottom row up to the root. Every node from index n/2 onward has no children, and a node with no children is already a one-item heap, so the work starts at index n/2 - 1. Most nodes are near the bottom and sink only a level or two, which is why the total cost is O(n), faster than n separate inserts at O(n log n).',
    complexity: [['Time, worst', 'O(n) in total (a sum over levels)'], ['Extra space', 'O(1), in place'], ['Stable', 'no']],
    code: ['start = n // 2 - 1  (the last index that has a child)', 'for i from start down to 0:', '  sift heap[i] down:', '    while i has a child smaller than heap[i]:', '      swap heap[i] with its smaller child c (left wins a tie); i = c', 'done: heap is a valid min-heap'],
    inputs: [{ key: 'keys', label: 'Keys in any order', type: 'numbers', default: '4 10 3 5 1 8', max: 12, int: true, lo: -99, hi: 99 }],
    presets: [{ label: 'Sorted descending', values: { keys: '5 4 3 2 1' } }, { label: 'Already a heap', values: { keys: '1 2 3 4 5 6' } }],
    run({ keys }) {
      const h = keys.slice(), n = h.length, frames = [];
      const snap = (line, note, hl, ptr) => frames.push(heapFrame(line, note, h, hl, ptr));
      snap(0, n ? `Start with the keys in any order: ${h.join(' ')}. Read them as a tree and fix the parents from the bottom up.` : 'There are no keys, so there is nothing to fix.');
      const start = Math.floor(n / 2) - 1;
      for (let i = start; i >= 0; i--) {
        snap(1, `Fix index ${i} (value ${h[i]}). Its two subtrees are already heaps, so sinking this node is enough.`, { [i]: 'active' }, { fix: i });
        let j = i;
        for (;;) {
          const l = 2 * j + 1, r = l + 1;
          if (l >= n) { snap(3, `${h[j]} has no children, so it stays.`, { [j]: 'done' }, { fix: i }); break; }
          const c = r < n && h[r] < h[l] ? r : l;
          if (h[c] < h[j]) {
            const from = j, v = h[j], cv = h[c];
            sw(h, j, c); j = c;
            snap(4, `${cv} < ${v}, so swap them. ${v} sinks to index ${c}.`, { [from]: 'swap', [c]: 'swap' }, { fix: i });
          } else {
            snap(3, `${h[j]} is not bigger than its smaller child ${h[c]}, so it stays.`, { [j]: 'done' }, { fix: i });
            break;
          }
        }
      }
      snap(5, n ? `Done. ${n} keys became a heap in place. The top, ${h[0]}, is the smallest.` : 'Done. Nothing to build.', { 0: 'final' });
      return { frames, result: h.slice() };
    },
    gen(r) { return { keys: H.ints(r, Math.floor(r() * 11), -20, 60) }; },
    tests: [
      { input: { keys: [4, 10, 3, 5, 1] }, expect: [1, 4, 3, 5, 10] },
      { input: { keys: [5, 4, 3, 2, 1] }, expect: [1, 2, 3, 5, 4] },
      { input: { keys: [1, 2, 3, 4, 5, 6] }, expect: [1, 2, 3, 4, 5, 6] },
      { input: { keys: [] }, expect: [] },
      { input: { keys: [9] }, expect: [9] },
    ],
  });

  /* ---------- 4. k-way-merge ---------- */
  // Lists are written as "1 4 7 | 2 5 | 3 6 9". Empty parts are ignored.
  const parseLists = (s) => {
    const L = String(s).split('|').map((p) => p.trim()).filter(Boolean).map((p) => p.split(/\s+/).map(Number));
    L.forEach((list) => {
      if (list.some((v) => !Number.isInteger(v))) throw new Error('Write whole numbers, separated by spaces, with | between the lists.');
      if (list.some((v, i) => i > 0 && v < list[i - 1])) throw new Error('Each list must be sorted from smallest to largest.');
    });
    return L;
  };
  A.add({
    id: 'k-way-merge', name: 'Merge k sorted lists with a heap', domain: 'dsa', skill: 'dsa.heaps', view: 'array', family: 'Heap applications',
    summary: 'Merge several sorted lists into one sorted list. Keep a min-heap with one entry from each list: its current front number, tagged with the list it came from. Repeatedly take the smallest entry out of the heap, write it to the output, and push the next number from that same list. Because the heap always holds the smallest front number, the output comes out in order. With k lists and n numbers in total, each step costs O(log k), so the whole merge is O(n log k).',
    complexity: [['Time', 'O(n log k) for n numbers in k lists'], ['Extra space', 'O(k) for the heap, plus the output'], ['Stable', 'yes, when ties go to the earlier list']],
    code: ['heap = empty; for each list with items: push its first number, tagged with its list', 'while the heap is not empty:', '  pop the smallest entry (value v, from list l)', '  output v; if list l has a next number, push it', 'done: the output is the merged list'],
    inputs: [{ key: 'lists', label: 'Sorted lists, separated by |', type: 'text', default: '1 4 7 | 2 5 | 3 6 9', max: 80 }],
    presets: [{ label: 'Equal values in two lists', values: { lists: '4 4 | 4' } }, { label: 'Empty part ignored', values: { lists: '2 8 | | 5 6' } }],
    run({ lists }) {
      const L = parseLists(lists), pos = L.map(() => 0), popped = L.map(() => 0);
      const h = [], out = [], frames = [];
      const less = (x, y) => x.v < y.v || (x.v === y.v && x.l < y.l);
      const tag = (e) => `${e.v} (L${e.l + 1})`;
      const snap = (line, note, cur, hh) => {
        const x = hh || {};
        const rows = L.map((list, l) => {
          const hl = {};
          for (let j = 0; j < list.length; j++) { if (j < popped[l]) hl[j] = 'done'; else if (j < pos[l]) hl[j] = 'visited'; }
          if (cur && cur.l === l) hl[cur.p] = 'active';
          return { label: 'List ' + (l + 1), cells: list.slice(), hl };
        });
        rows.push({ label: 'Output', cells: out.slice(), hl: out.length ? { [out.length - 1]: 'write' } : {} });
        const t = treeOf(h, x, 2, tag);
        frames.push({ line, note, view: 'array', rows, also: [Object.assign({ view: 'tree', title: 'The min-heap: top = smallest entry (value and its list)' }, t)] });
      };
      const push = (e, line) => {
        h.push(e);
        let i = h.length - 1;
        snap(line, `Put ${tag(e)} at index ${i} of the heap.`, null, { [i]: 'write' });
        while (i > 0) {
          const p = (i - 1) >> 1;
          if (less(h[i], h[p])) {
            const c = i;
            snap(line, `${tag(h[c])} is smaller than its parent ${tag(h[p])}, so swap them.`, null, { [c]: 'compare', [p]: 'compare' });
            sw(h, c, p); i = p;
            snap(line, `${tag(h[p])} rises to index ${p}.`, null, { [p]: 'swap', [c]: 'swap' });
          } else {
            snap(line, `${tag(h[i])} is not smaller than its parent ${tag(h[p])}, so it stays.`, null, { [p]: 'compare', [i]: 'done' });
            break;
          }
        }
      };
      const pop = () => {
        const top = h[0], cur = { l: top.l, p: top.p };
        snap(2, `The smallest entry is ${tag(top)}. Take it out of the top.`, cur, { 0: 'found' });
        const last = h.pop();
        if (h.length) {
          h[0] = last;
          snap(2, `Move the last entry, ${tag(last)}, to the top, then sink it.`, cur, { 0: 'write' });
          let i = 0;
          for (;;) {
            const l = 2 * i + 1, r = l + 1;
            if (l >= h.length) break;
            const c = r < h.length && less(h[r], h[l]) ? r : l;
            if (less(h[c], h[i])) {
              const from = i;
              snap(2, `${tag(h[c])} is smaller than ${tag(h[i])}, so swap them.`, cur, { [from]: 'compare', [c]: 'compare' });
              sw(h, i, c); i = c;
              snap(2, `${tag(h[i])} sinks to index ${i}.`, cur, { [from]: 'swap', [c]: 'swap' });
            } else {
              snap(2, `${tag(h[i])} is not bigger than its smallest child, so it stays.`, cur, { [i]: 'done' });
              break;
            }
          }
        }
        return top;
      };
      snap(0, L.some((list) => list.length) ? 'Each list is already sorted, so its first number is its smallest. Put the first number of every list into a min-heap, tagged with its list.' : 'No list has any numbers, so the output will be empty.', null, {});
      L.forEach((list, l) => { if (list.length) { pos[l] = 1; push({ v: list[0], l, p: 0 }, 0); } });
      while (h.length) {
        const top = pop();
        out.push(top.v);
        popped[top.l] = top.p + 1;
        snap(3, `Output ${top.v}. It came from List ${top.l + 1}.`, null, {});
        if (pos[top.l] < L[top.l].length) {
          const j = pos[top.l];
          pos[top.l] = j + 1;
          push({ v: L[top.l][j], l: top.l, p: j }, 3);
        }
      }
      snap(4, `Done. The output holds ${out.length} numbers in order: ${out.length ? out.join(' ') : 'nothing'}.`, null, {});
      return { frames, result: out.slice() };
    },
    gen(r) {
      const k = 1 + Math.floor(r() * 3), parts = [];
      for (let l = 0; l < k; l++) parts.push(H.ints(r, Math.floor(r() * 5), -9, 40).sort((x, y) => x - y).join(' '));
      return { lists: parts.join(' | ') };
    },
    tests: [
      { input: { lists: '1 4 7 | 2 5 | 3 6 9' }, expect: [1, 2, 3, 4, 5, 6, 7, 9] },
      { input: { lists: '1 3 5 | 2 4 6' }, expect: [1, 2, 3, 4, 5, 6] },
      { input: { lists: '' }, expect: [] },
      { input: { lists: '7' }, expect: [7] },
      { input: { lists: '4 4 | 4' }, expect: [4, 4, 4] },
    ],
  });

  /* ---------- 5. top-k ---------- */
  A.add({
    id: 'top-k', name: 'Top k largest with a min-heap', domain: 'dsa', skill: 'dsa.heaps', view: 'array', family: 'Heap applications',
    summary: 'Find the k largest values in a stream of numbers without sorting all of them. Keep a min-heap of at most k values. Its top is the smallest value you keep, so it is the value a new number has to beat. For each new number: if there is room, push it; otherwise, if it is bigger than the top, replace the top with it and sink it. At the end the heap holds the k largest values. Each step costs O(log k), so the whole pass is O(n log k), which is better than a full sort when k is small.',
    complexity: [['Time', 'O(n log k)'], ['Extra space', 'O(k)'], ['Use', 'best when k is much smaller than n, and for streams']],
    code: ['heap = empty min-heap; it keeps the best k values seen so far', 'for each value x:', '  if heap size < k: push x (sift up)', '  else if x > heap[0]: replace the top with x and sift down', 'done: read the heap largest first; that is the answer'],
    inputs: [
      { key: 'values', label: 'Values', type: 'numbers', default: '3 1 4 1 5 9 2 6', max: 12, int: true, lo: -99, hi: 99 },
      { key: 'k', label: 'k (how many to keep)', type: 'int', default: '3', lo: 1, hi: 12 },
    ],
    presets: [{ label: 'k larger than the input', values: { values: '7 2', k: '5' } }, { label: 'Many duplicates', values: { values: '2 2 2 2', k: '2' } }],
    run({ values, k }) {
      const h = [], frames = [];
      const snap = (line, note, cur, hh) => {
        const x = hh || {};
        const hl = {};
        for (let j = 0; j < (cur == null ? 0 : cur); j++) hl[j] = 'visited';
        if (cur != null) hl[cur] = 'active';
        const t = treeOf(h, x, 2);
        frames.push({
          line, note, view: 'array',
          rows: [{ label: 'Input', cells: values.slice(), hl, ptr: cur == null ? {} : { now: cur } }],
          also: [Object.assign({ view: 'tree', title: `Min-heap of the best ${k} so far (top = smallest kept)` }, t)],
          vars: { k, kept: h.length },
        });
      };
      const up = (i, line, cur) => {
        while (i > 0) {
          const p = (i - 1) >> 1;
          if (h[i] < h[p]) {
            const c = i;
            snap(line, `${h[c]} < ${h[p]}, so swap them.`, cur, { [p]: 'compare', [c]: 'compare' });
            sw(h, c, p); i = p;
            snap(line, `${h[p]} rises to index ${p}.`, cur, { [p]: 'swap', [c]: 'swap' });
          } else {
            snap(line, `${h[i]} is not smaller than its parent ${h[p]}, so it stays.`, cur, { [p]: 'compare', [i]: 'done' });
            break;
          }
        }
      };
      const down = (i, line, cur) => {
        for (;;) {
          const l = 2 * i + 1, r = l + 1;
          if (l >= h.length) break;
          const c = r < h.length && h[r] < h[l] ? r : l;
          if (h[c] < h[i]) {
            const from = i;
            snap(line, `${h[c]} < ${h[i]}, so swap them.`, cur, { [from]: 'compare', [c]: 'compare' });
            sw(h, from, c); i = c;
            snap(line, `${h[i]} sinks to index ${i}.`, cur, { [from]: 'swap', [c]: 'swap' });
          } else {
            snap(line, `${h[i]} is not bigger than its smaller child ${h[c]}, so it stays.`, cur, { [i]: 'done' });
            break;
          }
        }
      };
      snap(0, `We keep a min-heap of at most ${k} numbers. Its top is the smallest number we keep, so it is the one a new number has to beat.`, null, {});
      values.forEach((x, i) => {
        if (h.length < k) {
          h.push(x);
          snap(2, `The heap has room (${h.length - 1} of ${k} used), so keep ${x}.`, i, { [h.length - 1]: 'write' });
          up(h.length - 1, 2, i);
        } else if (x > h[0]) {
          snap(3, `${x} > ${h[0]}, the smallest kept, so ${x} replaces it.`, i, { 0: 'swap' });
          h[0] = x;
          down(0, 3, i);
        } else {
          snap(3, `${x} is not bigger than the top ${h[0]}, so skip it.`, i, { 0: 'compare' });
        }
      });
      const res = h.slice().sort((a, b) => b - a);
      snap(4, res.length ? `Done. Read the heap largest first: ${res.join(' ')}.` : 'Done. Nothing was kept.', null, {});
      return { frames, result: res };
    },
    gen(r) { return { values: H.ints(r, Math.floor(r() * 11), -20, 60), k: 1 + Math.floor(r() * 6) }; },
    tests: [
      { input: { values: [3, 1, 4, 1, 5], k: 2 }, expect: [5, 4] },
      { input: { values: [], k: 3 }, expect: [] },
      { input: { values: [7, 2], k: 5 }, expect: [7, 2] },
      { input: { values: [2, 2, 2], k: 2 }, expect: [2, 2] },
      { input: { values: [-1, -5, 0], k: 1 }, expect: [0] },
    ],
  });

  /* ---------- 6. running-median ---------- */
  A.add({
    id: 'running-median', name: 'Running median with two heaps', domain: 'dsa', skill: 'dsa.heaps', view: 'array', family: 'Heap applications',
    summary: 'Report the median of the numbers seen so far, after every new number. Split the numbers into two halves: a low half stored in a max-heap, so its top is the largest low value, and a high half stored in a min-heap, so its top is the smallest high value. Keep every low value at or below every high value, and keep the sizes within one of each other. Then the median is the low top when the count is odd, and the average of the two tops when it is even. Each new number costs O(log n).',
    complexity: [['Time per value', 'O(log n)'], ['Median read', 'O(1)'], ['Extra space', 'O(n)']],
    code: ['low = max-heap (lower half), high = min-heap (upper half)', 'for each value x:', '  if low is empty or x <= low top: push x into low, else push x into high', '  if low has 2 more items than high: move low top to high', '  if high has more items than low: move high top to low', '  median = low top if low has more items; else (low top + high top) / 2', 'done: the list of medians'],
    inputs: [{ key: 'values', label: 'Values, in the order they arrive', type: 'numbers', default: '5 15 1 3 8 7', max: 12, int: true, lo: -99, hi: 99 }],
    presets: [{ label: 'Sorted input', values: { values: '1 2 3 4 5 6' } }, { label: 'All equal', values: { values: '4 4 4 4' } }],
    run({ values }) {
      const half = { low: [], high: [] }, frames = [], meds = [];
      const better = { low: (a, b) => a > b, high: (a, b) => a < b };
      const label = { low: 'low half', high: 'high half' };
      const snap = (line, note, cur, hl) => {
        const x = hl || {};
        const inHl = {};
        for (let j = 0; j < (cur == null ? 0 : cur); j++) inHl[j] = 'visited';
        if (cur != null) inHl[cur] = 'active';
        const lo = half.low, hi = half.high;
        frames.push({
          line, note, view: 'array',
          rows: [
            { label: 'Input', cells: values.slice(), hl: inHl, ptr: cur == null ? {} : { now: cur } },
            { label: 'Low half (max-heap)', cells: lo.slice(), hl: keep(x.low, lo.length) },
            { label: 'High half (min-heap)', cells: hi.slice(), hl: keep(x.high, hi.length) },
          ],
          also: [
            Object.assign({ view: 'tree', title: 'Low half as a tree (top = largest)' }, treeOf(lo, x.low, 2)),
            Object.assign({ view: 'tree', title: 'High half as a tree (top = smallest)' }, treeOf(hi, x.high, 2)),
          ],
          vars: { median: meds.length ? meds[meds.length - 1] : null },
        });
      };
      const up = (nm, i, line, cur) => {
        const a = half[nm], bet = better[nm];
        while (i > 0) {
          const p = (i - 1) >> 1;
          if (bet(a[i], a[p])) {
            const c = i;
            snap(line, `${a[c]} is ${nm === 'low' ? 'bigger' : 'smaller'} than its parent ${a[p]}, so swap them.`, cur, { [nm]: { [p]: 'compare', [c]: 'compare' } });
            sw(a, c, p); i = p;
            snap(line, `${a[p]} rises to index ${p}.`, cur, { [nm]: { [p]: 'swap', [c]: 'swap' } });
          } else {
            snap(line, `${a[i]} is not ${nm === 'low' ? 'bigger' : 'smaller'} than its parent ${a[p]}, so it stays.`, cur, { [nm]: { [p]: 'compare', [i]: 'done' } });
            break;
          }
        }
      };
      const down = (nm, i, line, cur) => {
        const a = half[nm], bet = better[nm];
        for (;;) {
          const l = 2 * i + 1, r = l + 1;
          if (l >= a.length) break;
          const c = r < a.length && bet(a[r], a[l]) ? r : l;
          if (bet(a[c], a[i])) {
            const from = i;
            snap(line, `${a[c]} is ${nm === 'low' ? 'bigger' : 'smaller'} than ${a[from]}, so swap them.`, cur, { [nm]: { [from]: 'compare', [c]: 'compare' } });
            sw(a, from, c); i = c;
            snap(line, `${a[i]} sinks to index ${i}.`, cur, { [nm]: { [from]: 'swap', [c]: 'swap' } });
          } else {
            snap(line, `${a[i]} is not ${nm === 'low' ? 'smaller' : 'bigger'} than its children, so it stays.`, cur, { [nm]: { [i]: 'done' } });
            break;
          }
        }
      };
      const pushTo = (nm, x, line, cur) => {
        const a = half[nm];
        a.push(x);
        snap(line, `Put ${x} at the end of the ${label[nm]}, index ${a.length - 1}.`, cur, { [nm]: { [a.length - 1]: 'write' } });
        up(nm, a.length - 1, line, cur);
      };
      const popTop = (nm, line, cur) => {
        const a = half[nm], top = a[0];
        snap(line, `Take the top, ${top}, out of the ${label[nm]}.`, cur, { [nm]: { 0: 'found' } });
        const last = a.pop();
        if (a.length) {
          a[0] = last;
          snap(line, `Move the last item, ${last}, to the top, then sink it.`, cur, { [nm]: { 0: 'write' } });
          down(nm, 0, line, cur);
        }
        return top;
      };
      snap(0, 'Two heaps split the values: the low half is a max-heap, so its top is the largest low value, and the high half is a min-heap, so its top is the smallest high value.', null, {});
      values.forEach((x, i) => {
        const lo = half.low;
        const toLow = !lo.length || x <= lo[0];
        if (!lo.length) snap(2, `The low half is empty, so ${x} goes there.`, i, {});
        else if (toLow) snap(2, `${x} <= ${lo[0]} (the low top), so ${x} goes in the low half.`, i, {});
        else snap(2, `${x} > ${lo[0]} (the low top), so ${x} goes in the high half.`, i, {});
        pushTo(toLow ? 'low' : 'high', x, 2, i);
        if (half.low.length > half.high.length + 1) {
          snap(3, `The low half has ${half.low.length} items and the high half has ${half.high.length}, so move the low top to the high half.`, i, {});
          const v = popTop('low', 3, i);
          pushTo('high', v, 3, i);
        } else if (half.high.length > half.low.length) {
          snap(4, `The high half has more items than the low half, so move its top, ${half.high[0]}, to the low half.`, i, {});
          const v = popTop('high', 4, i);
          pushTo('low', v, 4, i);
        } else {
          snap(4, 'The halves differ by at most one item, so nothing moves.', i, {});
        }
        const n = i + 1;
        let med;
        if (half.low.length > half.high.length) {
          med = half.low[0];
          snap(5, `The count so far is ${n} (odd): the median is the low top, ${med}.`, i, { low: { 0: 'final' } });
        } else {
          med = (half.low[0] + half.high[0]) / 2;
          snap(5, `The count so far is ${n} (even): median = (${half.low[0]} + ${half.high[0]}) / 2 = ${Math.round(med * 100) / 100}.`, i, { low: { 0: 'final' }, high: { 0: 'final' } });
        }
        meds.push(Math.round(med * 100) / 100);
      });
      snap(6, meds.length ? `Done. The median after each value: ${meds.join(' ')}.` : 'Done. There are no values, so there are no medians.', null, {});
      return { frames, result: meds };
    },
    gen(r) { return { values: H.ints(r, Math.floor(r() * 11), -20, 60) }; },
    tests: [
      { input: { values: [5, 15, 1, 3] }, expect: [5, 10, 5, 4] },
      { input: { values: [] }, expect: [] },
      { input: { values: [7] }, expect: [7] },
      { input: { values: [2, 2, 2, 2] }, expect: [2, 2, 2, 2] },
      { input: { values: [3, 2, 1] }, expect: [3, 2.5, 2] },
    ],
  });

  /* ---------- 7. heap-decrease-key ---------- */
  A.add({
    id: 'heap-decrease-key', name: 'Indexed priority queue: decrease-key', domain: 'dsa', skill: 'dsa.heaps', view: 'tree', family: 'Heap applications',
    summary: 'An indexed priority queue is a heap whose items carry an id, so you can change one item directly without searching for it. decrease-key lowers the value of item number p. Because a smaller value can only break the rule between the item and its parent, you sift that item up, swapping it with its parent while the parent is bigger. Shortest-path algorithms such as Dijkstra often use this operation, and it costs O(log n).',
    complexity: [['Time for decrease-key', 'O(log n): sift up'], ['Time to build from n items', 'O(n log n) here (inserts)'], ['Extra space', 'O(n) for the item index']],
    code: ['build: insert each item at the end and sift it up (as in heap-insert)', 'decrease-key(item, value): the new value must be smaller', '  i = the slot where the item sits; set its value', '  while i > 0 and heap[parent(i)] > heap[i]: swap them; i = parent(i)', 'done: the item is in place and the heap order holds again'],
    inputs: [
      { key: 'keys', label: 'Item values (item 1, item 2, ...)', type: 'numbers', default: '8 3 9 5 7 2', max: 12, int: true, lo: -99, hi: 99 },
      { key: 'pos', label: 'Item number to change (1 = the first value)', type: 'int', default: '5', lo: 1, hi: 12 },
      { key: 'value', label: 'New, smaller value', type: 'int', default: '1', lo: -99, hi: 99 },
    ],
    presets: [{ label: 'Shrink the first item', values: { keys: '8 3 9 5 7 2', pos: '1', value: '-4' } }, { label: 'Small change, no move', values: { keys: '8 3 9 5 7 2', pos: '2', value: '2' } }],
    run({ keys, pos, value }) {
      const n = keys.length;
      if (pos < 1 || pos > n) throw new Error(`Pick an item number from 1 to ${n}.`);
      if (value >= keys[pos - 1]) throw new Error(`Decrease-key needs a value smaller than ${keys[pos - 1]}.`);
      const h = [], frames = [];
      const tag = (e) => `${e.v} #${e.id}`;
      const snap = (line, note, hl) => {
        const t = treeOf(h, hl, 2, tag);
        const ptr = {};
        h.forEach((e, i) => { ptr['#' + e.id] = i; });
        frames.push({
          line, note, view: 'tree', root: t.root, nodes: t.nodes, hl: t.hl,
          also: [{ view: 'array', title: 'The same heap as an array (the #number names the item)', rows: [{ cells: h.map((e) => e.v), hl: keep(hl, h.length), ptr }] }],
        });
      };
      keys.forEach((v, idx) => {
        const e = { v, id: idx + 1 };
        h.push(e);
        let i = h.length - 1;
        snap(0, `Insert item #${e.id} (value ${v}) at the end, index ${i}.`, { [i]: 'write' });
        while (i > 0) {
          const p = (i - 1) >> 1;
          if (h[p].v > h[i].v) {
            const c = i;
            snap(0, `${h[p].v} > ${h[c].v}, so swap them.`, { [p]: 'compare', [c]: 'compare' });
            sw(h, c, p); i = p;
          } else break;
        }
      });
      const at = h.findIndex((e) => e.id === pos);
      const old = h[at].v;
      h[at].v = value;
      snap(1, `Item #${pos} goes from ${old} to ${value}. It sits at index ${at}, so change its value there.`, { [at]: 'active' });
      let i = at;
      while (i > 0) {
        const p = (i - 1) >> 1;
        if (h[p].v > h[i].v) {
          const c = i;
          snap(3, `${h[p].v} > ${h[c].v}, so swap them.`, { [p]: 'compare', [c]: 'active' });
          sw(h, c, p); i = p;
          snap(3, `Item #${pos} rises to index ${p}.`, { [p]: 'active', [c]: 'swap' });
        } else {
          snap(3, `${h[p].v} is not bigger than ${h[i].v}, so the order holds here.`, { [p]: 'compare', [i]: 'done' });
          break;
        }
      }
      snap(4, `Done. Item #${pos} is now at index ${i}, and the heap order holds again.`, { [i]: 'final' });
      const slotOf = {};
      h.forEach((e, j) => { slotOf[String(e.id)] = j; });
      return { frames, result: { heap: h.map((e) => e.v), slotOf } };
    },
    gen(r) {
      const n = 1 + Math.floor(r() * 8), keys = H.ints(r, n, -20, 60), p = 1 + Math.floor(r() * n);
      return { keys, pos: p, value: keys[p - 1] - 1 - Math.floor(r() * 10) };
    },
    tests: [
      { input: { keys: [5, 3, 8, 1], pos: 3, value: 2 }, expect: { heap: [1, 3, 2, 5], slotOf: { 1: 3, 2: 1, 3: 2, 4: 0 } } },
      { input: { keys: [5, 3, 8, 1], pos: 4, value: 0 }, expect: { heap: [0, 3, 8, 5], slotOf: { 1: 3, 2: 1, 3: 2, 4: 0 } } },
      { input: { keys: [4], pos: 1, value: -2 }, expect: { heap: [-2], slotOf: { 1: 0 } } },
      { input: { keys: [9, 8, 7, 6], pos: 1, value: 2 }, expect: { heap: [2, 6, 8, 7], slotOf: { 1: 0, 2: 2, 3: 3, 4: 1 } } },
    ],
  });

  /* ---------- 8. dary-heap ---------- */
  A.add({
    id: 'dary-heap', name: 'd-ary heap insert and extract', domain: 'dsa', skill: 'dsa.heaps', view: 'tree', family: 'Heap basics',
    summary: 'A d-ary heap is a min-heap in which each node has up to d children instead of two. A larger d makes the tree shorter, so inserts (which sift up) are quicker, while extract-min (which sinks an item) must compare up to d children at each level. Stored in an array, the children of index i are at d*i+1 to d*i+d, and the parent of index i is at (i-1) divided by d, rounded down. Insert and extract use the same two rules as the binary heap.',
    complexity: [['Height', 'log_d n levels'], ['Insert, worst', 'O(log_d n) swaps'], ['Extract-min, worst', 'O(d log_d n) comparisons'], ['Extra space', 'O(1)']],
    code: ['heap = []; for each key k:', '  append k; i = its index', '  while i > 0 and heap[(i-1)//d] > heap[i]:', '    swap with the parent; i = (i-1)//d', 'extract-min: min = heap[0]; move the last item to index 0', '  while a child of i is smaller than heap[i]:', '    swap with the smallest child (leftmost wins a tie); i = that child', 'done: return min and the heap'],
    inputs: [
      { key: 'keys', label: 'Keys to insert', type: 'numbers', default: '9 4 7 2 6 1 8', max: 12, int: true, lo: -99, hi: 99 },
      { key: 'd', label: 'd (children per node)', type: 'int', default: '3', lo: 2, hi: 4 },
    ],
    presets: [{ label: 'Four children (d = 4)', values: { keys: '9 4 7 2 6', d: '4' } }, { label: 'Binary (d = 2)', values: { keys: '5 3 8 1', d: '2' } }],
    run({ keys, d }) {
      const h = [], frames = [];
      const snap = (line, note, hl, ptr) => {
        const t = treeOf(h, hl, d);
        frames.push({
          line, note, view: 'tree', root: t.root, nodes: t.nodes, hl: t.hl,
          also: [{ view: 'array', title: `The same heap as an array (each node has up to ${d} children)`, rows: [{ cells: h.slice(), hl: keep(hl, h.length), ptr: ptr || {} }] }],
        });
      };
      snap(0, `A d-ary heap lets each node have up to ${d} children. Here d = ${d}: the children of index i are at ${d} * i + 1 to ${d} * i + ${d}, and the parent of index i is at (i - 1) divided by ${d}, rounded down.`);
      for (const k of keys) {
        h.push(k);
        let i = h.length - 1;
        snap(1, `Append ${k} at index ${i}.`, { [i]: 'write' });
        while (i > 0) {
          const p = Math.floor((i - 1) / d);
          if (h[p] > k) {
            const c = i;
            snap(2, `${h[p]} > ${k}, so swap them.`, { [p]: 'compare', [c]: 'compare' });
            sw(h, c, p); i = p;
            snap(3, `${k} moves up to index ${p}.`, { [p]: 'swap', [c]: 'swap' });
          } else {
            snap(2, `${h[p]} is not bigger than ${k}, so ${k} stays at index ${i}.`, { [p]: 'compare', [i]: 'done' });
            break;
          }
        }
      }
      if (!h.length) {
        snap(7, 'The heap is empty, so there is no minimum. Return null.');
        return { frames, result: { min: null, heap: [] } };
      }
      const min = h[0];
      snap(4, `The minimum is ${min}, at the top. Remove it: move the last item to the top.`, { 0: 'found' });
      const last = h.pop();
      if (h.length) {
        h[0] = last;
        snap(4, `The last item, ${last}, is now at index 0. Sink it.`, { 0: 'write' });
        let i = 0;
        for (;;) {
          const first = d * i + 1;
          if (first >= h.length) { snap(5, `${h[i]} has no children, so it stays.`, { [i]: 'done' }, { sink: i }); break; }
          let c = first;
          const kids = [];
          for (let j = first; j <= d * i + d && j < h.length; j++) { kids.push(j); if (h[j] < h[c]) c = j; }
          const hlK = { [i]: 'compare' };
          kids.forEach((j) => { hlK[j] = 'compare'; });
          snap(5, `Compare ${h[i]} with its children ${kids.map((j) => h[j]).join(', ')}. The smallest child is ${h[c]}.`, hlK, { sink: i });
          if (h[c] < h[i]) {
            const from = i, v = h[i], cv = h[c];
            sw(h, i, c); i = c;
            snap(6, `${cv} < ${v}, so swap them. ${v} sinks to index ${c}.`, { [from]: 'swap', [c]: 'swap' }, { sink: c });
          } else {
            snap(5, `${h[i]} is not bigger than its smallest child ${h[c]}, so it stays.`, { [i]: 'done' }, { sink: i });
            break;
          }
        }
      }
      snap(7, `Return ${min} as the minimum. The heap left behind is ${h.length ? h.join(' ') : 'empty'}.`, {});
      return { frames, result: { min, heap: h.slice() } };
    },
    gen(r) { return { keys: H.ints(r, Math.floor(r() * 10), -20, 60), d: 2 + Math.floor(r() * 3) }; },
    tests: [
      { input: { keys: [5, 3, 8, 1], d: 2 }, expect: { min: 1, heap: [3, 5, 8] } },
      { input: { keys: [9, 4, 7, 2, 6], d: 3 }, expect: { min: 2, heap: [4, 6, 7, 9] } },
      { input: { keys: [9, 4, 7, 2, 6], d: 4 }, expect: { min: 2, heap: [4, 9, 7, 6] } },
      { input: { keys: [], d: 3 }, expect: { min: null, heap: [] } },
      { input: { keys: [4], d: 2 }, expect: { min: 4, heap: [] } },
    ],
  });
})();

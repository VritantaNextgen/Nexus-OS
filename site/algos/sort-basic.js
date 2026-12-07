/* Algorithm Lab, group sort-basic: the simple comparison sorts (quadratic, no extra structure).
   Contract: docs/ALGO_BRIEF.md. Conventions for every algorithm are in docs/algo_specs/sort-basic.md. */
(function () {
  'use strict';
  const A = (typeof window !== 'undefined' ? window : globalThis).NXALGO;
  const { H } = A;

  const LEGEND = {
    compare: 'compared', swap: 'swapped', write: 'written or shifted', done: 'final place',
    visited: 'sorted so far', active: 'held value', pivot: 'smallest so far',
  };
  const FAMILY = 'Simple sorts';

  // the one input every sort takes: a row of whole numbers, 0 to 12 items, each from -20 to 40
  const input = () => [{ key: 'arr', label: 'Numbers to sort', type: 'numbers', default: '6 2 9 4 7 1', min: 0, max: 12, int: true, lo: -20, hi: 40 }];
  const gen = (r) => ({ arr: H.ints(r, Math.floor(r() * 13), -20, 40) });

  // records one frame: the row as it stands now (copied), with highlights, pointers and tracked variables
  const recorder = (a, frames) => (line, note, hl, ptr, vars) => {
    if (frames.length < 1200) {
      frames.push({ line, note, rows: [{ cells: a.slice(), bars: true, hl: Object.assign({}, hl), ptr: Object.assign({}, ptr) }], vars: Object.assign({}, vars) });
    }
  };
  // a highlight map that marks indices from (inclusive) to (exclusive) with one kind
  const span = (from, to, kind) => { const h = {}; for (let k = from; k < to; k++) h[k] = kind; return h; };

  /* ---------- selection sort ---------- */
  A.add({
    id: 'selection-sort', name: 'Selection sort', domain: 'dsa', skill: 'dsa.sorting', view: 'array', family: FAMILY,
    summary: 'Find the smallest value in the rest of the row and swap it into the next free slot at the front. Each pass fixes one more position, so n − 1 passes finish the job. It makes the same number of comparisons whatever the input, and at most n − 1 swaps, which helps when writes are expensive. It is not stable, because a swap can carry a value past an equal one.',
    complexity: [['Time, every case', 'O(n²) comparisons'], ['Swaps', 'at most n − 1'], ['Extra space', 'O(1)'], ['Stable', 'no']],
    code: ['for i from 0 to n-2:', '  min = i', '  for j from i+1 to n-1:', '    if a[j] < a[min]: min = j', '  if min != i: swap a[i] and a[min]', 'done: a is sorted'],
    legend: LEGEND,
    inputs: input(),
    presets: [{ label: 'Reversed', values: { arr: '9 8 7 6 5 4 3 2' } }, { label: 'With duplicates', values: { arr: '3 1 3 2 1' } }],
    run({ arr }) {
      const a = arr.slice(), n = a.length, frames = [], at = recorder(a, frames);
      let comps = 0, swaps = 0;
      at(-1, 'Selection sort keeps a sorted front. Each pass finds the smallest value in the rest of the row and swaps it into the next slot at the front.', {}, {}, {});
      for (let i = 0; i < n - 1; i++) {
        let min = i;
        at(0, i === 0 ? `Pass 1: nothing is final yet. Assume a[0] = ${a[0]} is the smallest.` : `Pass ${i + 1}: indices 0 to ${i - 1} are final. Assume a[${i}] = ${a[i]} is the smallest of the rest.`,
          Object.assign(span(0, i, 'done'), { [i]: 'pivot' }), { i, min }, { i, min });
        for (let j = i + 1; j < n; j++) {
          comps++;
          const smaller = a[j] < a[min];
          at(3, `Compare a[${j}] = ${a[j]} with the smallest so far, a[${min}] = ${a[min]}. ${smaller ? `${a[j]} is smaller, so the smallest is now index ${j}.` : `${a[j]} is not smaller, so index ${min} stays.`}`,
            Object.assign(span(0, i, 'done'), { [min]: 'pivot', [j]: 'compare' }), { min, j }, { i, min, j });
          if (smaller) min = j;
        }
        if (min !== i) {
          const x = a[min], y = a[i];
          at(4, `The smallest of the rest is ${x} at index ${min}. Swap it with a[${i}] = ${y}.`, Object.assign(span(0, i, 'done'), { [i]: 'swap', [min]: 'swap' }), { i, min }, { i, min });
          a[i] = x; a[min] = y; swaps++;
          at(4, `${x} is now in its final place at index ${i}.`, span(0, i + 1, 'done'), { i }, { i });
        } else {
          at(4, `${a[i]} is already the smallest, so no swap is needed. Index ${i} is final.`, span(0, i + 1, 'done'), { i }, { i });
        }
      }
      at(5, `Done: ${comps} comparisons and ${swaps} swaps. Every index is final.`, span(0, n, 'done'), {}, {});
      return { frames, result: a };
    },
    gen,
    tests: [
      { input: { arr: [5, 1, 4, 2, 8] }, expect: [1, 2, 4, 5, 8] },
      { input: { arr: [] }, expect: [] },
      { input: { arr: [7] }, expect: [7] },
      { input: { arr: [3, 1, 3, 2, 1] }, expect: [1, 1, 2, 3, 3] },
    ],
  });

  /* ---------- insertion sort ---------- */
  A.add({
    id: 'insertion-sort', name: 'Insertion sort', domain: 'dsa', skill: 'dsa.sorting', view: 'array', family: FAMILY,
    summary: 'Keep a sorted front and take the next item from the back. Slide it left, past every bigger item, until the item on its left is not bigger, then drop it there. It is quick on small rows and on rows that are nearly sorted, because a sorted row costs only one comparison per item. Equal items never swap places, so the sort is stable.',
    complexity: [['Time, worst and average', 'O(n²)'], ['Time, best (already sorted)', 'O(n)'], ['Extra space', 'O(1)'], ['Stable', 'yes']],
    code: ['for i from 1 to n-1:', '  key = a[i]; j = i - 1', '  while j >= 0 and a[j] > key:', '    a[j+1] = a[j]; j = j - 1', '  a[j+1] = key', 'done: a is sorted'],
    legend: LEGEND,
    inputs: input(),
    presets: [{ label: 'Reversed', values: { arr: '9 8 7 6 5 4 3 2' } }, { label: 'Already sorted', values: { arr: '1 2 3 4 5 6' } }],
    run({ arr }) {
      const a = arr.slice(), n = a.length, frames = [], at = recorder(a, frames);
      let comps = 0, shifts = 0;
      at(-1, 'Insertion sort keeps a sorted front. Take the next item and slide it left past every bigger item, the way you slot a new card into a sorted hand.', {}, {}, {});
      for (let i = 1; i < n; i++) {
        const key = a[i];
        let j = i - 1;
        at(0, `Take key = ${key} from index ${i}. Indices 0 to ${i - 1} are already sorted.`, Object.assign(span(0, i, 'visited'), { [i]: 'active' }), { i }, { key, j });
        while (j >= 0) {
          comps++;
          const bigger = a[j] > key;
          at(2, `Compare key ${key} with a[${j}] = ${a[j]}. ${bigger ? `${a[j]} is bigger, so it has to move right.` : `${a[j]} is not bigger, so the key stops here.`}`,
            Object.assign(span(0, i, 'visited'), { [j]: 'compare', [i]: 'active' }), { j }, { key, j });
          if (!bigger) break;
          a[j + 1] = a[j];
          shifts++;
          at(3, `Shift ${a[j + 1]} one place right, into index ${j + 1}. The key is still held in the variable key.`,
            Object.assign(span(0, i, 'visited'), { [i]: 'active', [j + 1]: 'write' }), { j }, { key, j });
          j--;
        }
        a[j + 1] = key;
        at(4, j + 1 === i ? `${key} is not smaller than a[${i - 1}], so it stays at index ${i}.` : `Write ${key} into index ${j + 1}. Indices 0 to ${i} are sorted now.`,
          Object.assign(span(0, i + 1, 'visited'), { [j + 1]: 'write' }), { j }, { key, j });
      }
      at(5, `Done: ${comps} comparisons and ${shifts} shifts. The row is sorted.`, span(0, n, 'done'), {}, {});
      return { frames, result: a };
    },
    gen,
    tests: [
      { input: { arr: [5, 1, 4, 2, 8] }, expect: [1, 2, 4, 5, 8] },
      { input: { arr: [] }, expect: [] },
      { input: { arr: [7] }, expect: [7] },
      { input: { arr: [2, 2, 1] }, expect: [1, 2, 2] },
    ],
  });

  /* ---------- shell sort ---------- */
  A.add({
    id: 'shell-sort', name: 'Shell sort (gap sequence n/2, n/4, ..., 1)', domain: 'dsa', skill: 'dsa.sorting', view: 'array', family: FAMILY,
    summary: 'Shell sort is insertion sort with gaps. It first sorts items that are far apart, then halves the gap and repeats, until the gap is 1 and the row is a plain insertion sort. Far-apart items can move a long way in one step, so by the time the gap is 1 very little work is left. The gap sequence sets the speed; this one has a quadratic worst case. It is not stable.',
    complexity: [['Time, worst (this gap sequence)', 'O(n²)'], ['Time, typical', 'much less than n² for larger rows'], ['Extra space', 'O(1)'], ['Stable', 'no']],
    code: ['gap = floor(n / 2)', 'while gap >= 1:', '  for i from gap to n-1:', '    x = a[i]; j = i', '    while j >= gap and a[j-gap] > x: a[j] = a[j-gap]; j = j - gap', '    a[j] = x', '  gap = floor(gap / 2)', 'done: a is sorted'],
    legend: LEGEND,
    inputs: input(),
    presets: [{ label: 'Reversed', values: { arr: '9 8 7 6 5 4 3 2' } }, { label: 'Already sorted', values: { arr: '1 2 3 4 5 6' } }],
    run({ arr }) {
      const a = arr.slice(), n = a.length, frames = [], at = recorder(a, frames);
      let comps = 0, shifts = 0;
      at(-1, 'Shell sort is insertion sort with gaps. It first sorts items that are far apart, then closer and closer, ending with gap 1, which is plain insertion sort.', {}, {}, {});
      let gap = Math.floor(n / 2);
      at(0, `The first gap is ${n} divided by 2, rounded down: ${gap}.`, {}, {}, { gap });
      while (gap >= 1) {
        at(1, `Gap ${gap}: insertion-sort the items that are ${gap} apart. Each step compares an item with the one ${gap} places to its left.`, {}, {}, { gap });
        for (let i = gap; i < n; i++) {
          const x = a[i];
          let j = i;
          at(3, `Take x = ${x} from index ${i}.`, { [i]: 'active' }, { i }, { gap, x, j });
          while (j >= gap) {
            comps++;
            const bigger = a[j - gap] > x;
            at(4, `Compare x = ${x} with a[${j - gap}] = ${a[j - gap]}, ${gap} places to the left. ${bigger ? 'It is bigger, so shift it right.' : 'It is not bigger, so x stops here.'}`,
              { [j - gap]: 'compare', [i]: 'active' }, { j }, { gap, x, j });
            if (!bigger) break;
            a[j] = a[j - gap];
            shifts++;
            at(4, `Shift ${a[j]} from index ${j - gap} to index ${j}.`, { [i]: 'active', [j]: 'write' }, { j }, { gap, x, j });
            j -= gap;
          }
          a[j] = x;
          at(5, `Write x = ${x} into index ${j}.`, { [j]: 'write' }, { j }, { gap, x, j });
        }
        at(6, `Gap ${gap} is finished: no item is bigger than the item ${gap} places to its right${gap === 1 ? ', so the row is sorted' : ''}.`, {}, {}, { gap });
        gap = Math.floor(gap / 2);
      }
      at(7, `Done: ${comps} comparisons and ${shifts} shifts. The row is sorted.`, span(0, n, 'done'), {}, {});
      return { frames, result: a };
    },
    gen,
    tests: [
      { input: { arr: [5, 1, 4, 2, 8] }, expect: [1, 2, 4, 5, 8] },
      { input: { arr: [] }, expect: [] },
      { input: { arr: [7] }, expect: [7] },
      { input: { arr: [3, 1, 3, 2, 1] }, expect: [1, 1, 2, 3, 3] },
    ],
  });

  /* ---------- cocktail shaker sort ---------- */
  A.add({
    id: 'cocktail-sort', name: 'Cocktail shaker sort', domain: 'dsa', skill: 'dsa.sorting', view: 'array', family: FAMILY,
    summary: 'Cocktail shaker sort is bubble sort that works in both directions. A forward pass carries the largest unsorted value to the right end. A backward pass carries the smallest unsorted value to the left end. Each round shrinks the unsorted middle from both sides. It helps when a small value sits near the right end, which plain bubble sort moves only one place per pass. It stops as soon as a forward pass makes no swap.',
    complexity: [['Time, worst', 'O(n²)'], ['Time, best (already sorted)', 'O(n)'], ['Extra space', 'O(1)'], ['Stable', 'yes']],
    code: ['start = 0; end = n - 1', 'loop:', '  forward: for i from start to end-1, swap a[i], a[i+1] if a[i] > a[i+1]', '  if the forward pass swapped nothing: stop', '  end = end - 1', '  backward: for i from end-1 down to start, swap a[i], a[i+1] if a[i] > a[i+1]', '  start = start + 1', 'done: a is sorted'],
    legend: LEGEND,
    inputs: input(),
    presets: [{ label: 'Reversed', values: { arr: '9 8 7 6 5 4 3 2' } }, { label: 'Small value at the end', values: { arr: '2 3 4 5 6 1' } }],
    run({ arr }) {
      const a = arr.slice(), n = a.length, frames = [], at = recorder(a, frames);
      let comps = 0, swaps = 0, start = 0, end = n - 1;
      // indices already in their final place: left of start, or right of end
      const outside = () => { const h = {}; for (let k = 0; k < n; k++) if (k < start || k > end) h[k] = 'done'; return h; };
      at(-1, 'Cocktail shaker sort is bubble sort that works both ways. A forward pass carries the largest unsorted value right. A backward pass carries the smallest unsorted value left.', {}, { start, end }, { start, end });
      for (;;) {
        let swapped = false;
        for (let i = start; i < end; i++) {
          comps++;
          const bigger = a[i] > a[i + 1];
          at(2, `Forward pass: compare a[${i}] = ${a[i]} with a[${i + 1}] = ${a[i + 1]}. ${bigger ? 'Out of order, so swap them.' : 'In order, so leave them.'}`,
            Object.assign(outside(), { [i]: 'compare', [i + 1]: 'compare' }), { i }, { start, end, i });
          if (bigger) {
            [a[i], a[i + 1]] = [a[i + 1], a[i]];
            swaps++; swapped = true;
            at(2, `Swapped: the bigger value ${a[i + 1]} moved right, to index ${i + 1}.`, Object.assign(outside(), { [i]: 'swap', [i + 1]: 'swap' }), { i }, { start, end, i });
          }
        }
        if (!swapped) {
          at(3, 'The forward pass made no swap, so the row is sorted.', span(0, n, 'done'), {}, { start, end });
          break;
        }
        end--;
        at(4, `The largest unsorted value is now at index ${end + 1}, so the unsorted part ends at index ${end}.`, outside(), { start, end }, { start, end });
        for (let i = end - 1; i >= start; i--) {
          comps++;
          const bigger = a[i] > a[i + 1];
          at(5, `Backward pass: compare a[${i}] = ${a[i]} with a[${i + 1}] = ${a[i + 1]}. ${bigger ? 'Out of order, so swap them.' : 'In order, so leave them.'}`,
            Object.assign(outside(), { [i]: 'compare', [i + 1]: 'compare' }), { i }, { start, end, i });
          if (bigger) {
            [a[i], a[i + 1]] = [a[i + 1], a[i]];
            swaps++;
            at(5, `Swapped: the smaller value ${a[i]} moved left, to index ${i}.`, Object.assign(outside(), { [i]: 'swap', [i + 1]: 'swap' }), { i }, { start, end, i });
          }
        }
        at(6, `The smallest unsorted value is at index ${start}, so the unsorted part now starts at index ${start + 1}.`, outside(), { start, end }, { start, end });
        start++;
      }
      at(7, `Done: ${comps} comparisons and ${swaps} swaps.`, span(0, n, 'done'), {}, {});
      return { frames, result: a };
    },
    gen,
    tests: [
      { input: { arr: [5, 1, 4, 2, 8] }, expect: [1, 2, 4, 5, 8] },
      { input: { arr: [] }, expect: [] },
      { input: { arr: [7] }, expect: [7] },
      { input: { arr: [3, 1, 3, 2, 1] }, expect: [1, 1, 2, 3, 3] },
    ],
  });

  /* ---------- comb sort ---------- */
  A.add({
    id: 'comb-sort', name: 'Comb sort', domain: 'dsa', skill: 'dsa.sorting', view: 'array', family: FAMILY,
    summary: 'Comb sort is bubble sort with a gap. It compares items that are gap places apart, not neighbours. The gap starts at the row length and shrinks by about 1.3 each pass, so a small value near the right end can jump far to the left early on. When the gap reaches 1 the method is plain bubble sort, and the passes stop once a gap-1 pass makes no swap. It is not stable.',
    complexity: [['Time, worst', 'O(n²)'], ['Time, typical', 'far fewer comparisons than bubble sort on random rows'], ['Extra space', 'O(1)'], ['Stable', 'no']],
    code: ['gap = n; swapped = true', 'while gap > 1 or swapped:', '  gap = max(1, floor(gap × 10 / 13))', '  swapped = false', '  for i from 0 to n-gap-1: if a[i] > a[i+gap]: swap them; swapped = true', 'done: a is sorted'],
    legend: LEGEND,
    inputs: input(),
    presets: [{ label: 'Reversed', values: { arr: '9 8 7 6 5 4 3 2' } }, { label: 'Small value at the end', values: { arr: '2 3 4 5 6 1' } }],
    run({ arr }) {
      const a = arr.slice(), n = a.length, frames = [], at = recorder(a, frames);
      let comps = 0, swaps = 0, gap = n, swapped = true;
      at(-1, 'Comb sort is bubble sort with a gap. It starts with a gap as big as the row, so small values can jump far left early, and the gap shrinks each pass.', {}, {}, { gap });
      while (gap > 1 || swapped) {
        gap = Math.max(1, Math.floor((gap * 10) / 13));
        swapped = false;
        at(2, `Shrink the gap to ${gap}. It is multiplied by 10 / 13 (about 1 / 1.3) and rounded down, but never goes below 1.`, {}, {}, { gap });
        for (let i = 0; i + gap < n; i++) {
          comps++;
          const bigger = a[i] > a[i + gap];
          at(4, `Compare a[${i}] = ${a[i]} with a[${i + gap}] = ${a[i + gap]}, ${gap} apart. ${bigger ? 'Out of order, so swap them.' : 'In order.'}`,
            { [i]: 'compare', [i + gap]: 'compare' }, { i }, { gap });
          if (bigger) {
            [a[i], a[i + gap]] = [a[i + gap], a[i]];
            swaps++; swapped = true;
            at(4, `After the swap, a[${i}] = ${a[i]} and a[${i + gap}] = ${a[i + gap]}.`, { [i]: 'swap', [i + gap]: 'swap' }, { i }, { gap });
          }
        }
      }
      at(5, `Done: ${comps} comparisons and ${swaps} swaps. The gap reached 1, and a gap-1 pass made no swap.`, span(0, n, 'done'), {}, {});
      return { frames, result: a };
    },
    gen,
    tests: [
      { input: { arr: [5, 1, 4, 2, 8] }, expect: [1, 2, 4, 5, 8] },
      { input: { arr: [] }, expect: [] },
      { input: { arr: [7] }, expect: [7] },
      { input: { arr: [3, 1, 3, 2, 1] }, expect: [1, 1, 2, 3, 3] },
    ],
  });

  /* ---------- odd-even transposition sort ---------- */
  A.add({
    id: 'odd-even-sort', name: 'Odd-even transposition sort', domain: 'dsa', skill: 'dsa.sorting', view: 'array', family: FAMILY,
    summary: 'Odd-even transposition sort is bubble sort with pairs that never overlap. A round has an even phase, which compares the pairs (0,1), (2,3), and so on, and an odd phase, which compares (1,2), (3,4), and so on. Swaps within one phase never touch each other, so every comparison in a phase could run on its own processor. The sort repeats rounds until a full round makes no swap.',
    complexity: [['Time, worst', 'O(n²) comparisons (about n rounds)'], ['Time, best (already sorted)', 'O(n): one round'], ['Extra space', 'O(1)'], ['Stable', 'yes']],
    code: ['repeat:', '  swapped = false', '  even phase: for i = 0, 2, 4, ...: if a[i] > a[i+1], swap them', '  odd phase: for i = 1, 3, 5, ...: if a[i] > a[i+1], swap them', '  if no swap in this round: stop', 'done: a is sorted'],
    legend: LEGEND,
    inputs: input(),
    presets: [{ label: 'Reversed', values: { arr: '9 8 7 6 5 4 3 2' } }, { label: 'Small value at the end', values: { arr: '2 3 4 5 6 1' } }],
    run({ arr }) {
      const a = arr.slice(), n = a.length, frames = [], at = recorder(a, frames);
      let comps = 0, swaps = 0, round = 0;
      at(-1, 'Odd-even sort works in rounds. Each round compares every pair in the even phase, then every pair in the odd phase. Pairs inside one phase never overlap.', {}, {}, { round });
      for (;;) {
        round++;
        let swapped = false;
        at(0, `Round ${round} starts with the even phase.`, {}, {}, { round });
        for (let i = 0; i + 1 < n; i += 2) {
          comps++;
          const bigger = a[i] > a[i + 1];
          at(2, `Even phase: compare a[${i}] = ${a[i]} with a[${i + 1}] = ${a[i + 1]}. ${bigger ? 'Out of order, so swap them.' : 'In order.'}`,
            { [i]: 'compare', [i + 1]: 'compare' }, { i }, { round, i });
          if (bigger) {
            [a[i], a[i + 1]] = [a[i + 1], a[i]];
            swaps++; swapped = true;
            at(2, `Swapped: now a[${i}] = ${a[i]} and a[${i + 1}] = ${a[i + 1]}.`, { [i]: 'swap', [i + 1]: 'swap' }, { i }, { round, i });
          }
        }
        at(3, `Odd phase of round ${round}: compare the pairs starting at index 1.`, {}, {}, { round });
        for (let i = 1; i + 1 < n; i += 2) {
          comps++;
          const bigger = a[i] > a[i + 1];
          at(3, `Odd phase: compare a[${i}] = ${a[i]} with a[${i + 1}] = ${a[i + 1]}. ${bigger ? 'Out of order, so swap them.' : 'In order.'}`,
            { [i]: 'compare', [i + 1]: 'compare' }, { i }, { round, i });
          if (bigger) {
            [a[i], a[i + 1]] = [a[i + 1], a[i]];
            swaps++; swapped = true;
            at(3, `Swapped: now a[${i}] = ${a[i]} and a[${i + 1}] = ${a[i + 1]}.`, { [i]: 'swap', [i + 1]: 'swap' }, { i }, { round, i });
          }
        }
        if (!swapped) {
          at(4, `Round ${round} made no swap, so the row is sorted.`, span(0, n, 'done'), {}, { round });
          break;
        }
        at(4, `Round ${round} made a swap, so another round is needed.`, {}, {}, { round });
      }
      at(5, `Done: ${round} rounds, ${comps} comparisons and ${swaps} swaps.`, span(0, n, 'done'), {}, {});
      return { frames, result: a };
    },
    gen,
    tests: [
      { input: { arr: [5, 1, 4, 2, 8] }, expect: [1, 2, 4, 5, 8] },
      { input: { arr: [] }, expect: [] },
      { input: { arr: [2, 2, 1] }, expect: [1, 2, 2] },
      { input: { arr: [3, 1, 3, 2, 1] }, expect: [1, 1, 2, 3, 3] },
    ],
  });

  /* ---------- gnome sort ---------- */
  A.add({
    id: 'gnome-sort', name: 'Gnome sort', domain: 'dsa', skill: 'dsa.sorting', view: 'array', family: FAMILY,
    summary: 'A pointer i starts at index 0 and walks right. If the item at i-1 is not bigger than the item at i, the pointer moves on. Otherwise the two items are swapped and the pointer steps back one place to check the swapped item against its new left neighbour. The sort is a single loop with no inner loop, and it is stable. Each swap removes one adjacent pair that is out of order, so reversed input needs n(n − 1) / 2 swaps, which is slow.',
    complexity: [['Time, worst', 'O(n²) (reversed input needs n(n − 1) / 2 swaps)'], ['Time, best (already sorted)', 'O(n)'], ['Extra space', 'O(1)'], ['Stable', 'yes']],
    code: ['i = 0', 'while i < n:', '  if i == 0 or a[i-1] <= a[i]:', '    i = i + 1 (step forward)', '  else: swap a[i-1] and a[i]; i = i - 1 (step back)', 'done: a is sorted'],
    legend: LEGEND,
    inputs: input(),
    presets: [{ label: 'Reversed', values: { arr: '9 8 7 6 5 4 3 2' } }, { label: 'Duplicates', values: { arr: '3 1 3 2 1' } }],
    run({ arr }) {
      const a = arr.slice(), n = a.length, frames = [], at = recorder(a, frames);
      let comps = 0, swaps = 0, i = 0;
      at(-1, 'A pointer i starts at index 0. It looks at the item at i and the item just left of it, and either steps forward or swaps them and steps back.', {}, { i }, { i });
      while (i < n) {
        if (i > 0) comps++;
        if (i === 0 || a[i - 1] <= a[i]) {
          at(3, i === 0 ? 'Index 0 has nothing on its left, so step forward.' : `a[${i - 1}] = ${a[i - 1]} is not bigger than a[${i}] = ${a[i]}, so they are in order. Step forward to index ${i + 1}.`,
            i > 0 ? { [i - 1]: 'compare', [i]: 'compare' } : {}, { i }, { i });
          i++;
        } else {
          at(4, `a[${i - 1}] = ${a[i - 1]} is bigger than a[${i}] = ${a[i]}, so swap them and step back to index ${i - 1}.`,
            { [i - 1]: 'swap', [i]: 'swap' }, { i }, { i });
          [a[i - 1], a[i]] = [a[i], a[i - 1]];
          swaps++;
          i--;
        }
      }
      at(5, `Done: ${comps} comparisons and ${swaps} swaps. The pointer reached the end.`, span(0, n, 'done'), {}, {});
      return { frames, result: a };
    },
    gen,
    tests: [
      { input: { arr: [5, 1, 4, 2, 8] }, expect: [1, 2, 4, 5, 8] },
      { input: { arr: [] }, expect: [] },
      { input: { arr: [7] }, expect: [7] },
      { input: { arr: [2, 2, 1] }, expect: [1, 2, 2] },
    ],
  });

  /* ---------- cycle sort ---------- */
  A.add({
    id: 'cycle-sort', name: 'Cycle sort (fewest writes)', domain: 'dsa', skill: 'dsa.sorting', view: 'array', family: FAMILY,
    summary: 'Cycle sort works out the final place of each value and writes it there directly. For each start index, it counts the later values that are smaller than the item in hand, to find where that item belongs. It writes the item there, picks up the value it replaced, and carries on until a cycle returns to its start. Every misplaced value is written exactly once, so it makes the fewest writes to the row, which matters when writes are slow. It still makes many comparisons, and it is not stable.',
    complexity: [['Time, every case', 'O(n²) comparisons'], ['Writes', 'exactly one per misplaced value (the fewest possible)'], ['Extra space', 'O(1)'], ['Stable', 'no']],
    code: ['for c from 0 to n-2:', '  item = a[c]; pos = c + (later values smaller than item)', '  if pos == c: continue (already in place)', '  skip equal values: while a[pos] == item: pos = pos + 1', '  write item into a[pos]; item = the value that was there', '  while pos != c:', '    pos = c + (later values smaller than item); skip equal values', '    write item into a[pos]; item = the value that was there', 'done: a is sorted'],
    legend: LEGEND,
    inputs: input(),
    presets: [{ label: 'Reversed', values: { arr: '9 8 7 6 5 4 3 2' } }, { label: 'Already sorted (no writes)', values: { arr: '1 2 3 4 5 6' } }],
    run({ arr }) {
      const a = arr.slice(), n = a.length, frames = [], at = recorder(a, frames);
      let writes = 0;
      // the final index for value x when it is in hand after index c: c plus the later values smaller than x
      const home = (c, x) => { let p = c; for (let k = c + 1; k < n; k++) if (a[k] < x) p++; return p; };
      const writeAt = (c, line, p, written, carried, skipped) => {
        const closes = p === c;
        at(line, `Write ${written} into index ${p}${skipped ? ', after skipping equal values' : ''}. ${closes ? `Index ${c} is final, so this cycle is closed.` : `The value ${carried} that was there is now the item in hand.`}`,
          Object.assign(span(0, c, 'done'), { [c]: 'active', [p]: 'write' }), { c }, { item: carried, pos: p });
      };
      at(-1, 'Cycle sort writes each value straight to its final place. For each start index, it works out where the item belongs, swaps the item into that place, picks up the value it replaced, and repeats until a cycle returns to the start.', {}, {}, {});
      for (let c = 0; c < n - 1; c++) {
        let item = a[c];
        let pos = home(c, item);
        at(1, pos === c ? `Item ${item} at index ${c} is already in its final place.` : `Item ${item} at index ${c} belongs at index ${pos}, because ${pos - c} later value(s) are smaller than it.`,
          Object.assign(span(0, c, 'done'), { [c]: 'active' }), { c }, { item, pos });
        if (pos === c) {
          at(2, `Nothing to write. Index ${c} stays as it is.`, span(0, c + 1, 'done'), { c }, { item, pos });
          continue;
        }
        let skipped = false;
        while (pos < n && a[pos] === item) { pos++; skipped = true; }
        const written = item, carried = a[pos];
        a[pos] = written; writes++; item = carried;
        writeAt(c, 4, pos, written, carried, skipped);
        while (pos !== c) {
          pos = home(c, item);
          skipped = false;
          while (pos < n && a[pos] === item) { pos++; skipped = true; }
          const w = item, old = a[pos];
          a[pos] = w; writes++; item = old;
          writeAt(c, 7, pos, w, old, skipped);
        }
      }
      at(8, `Done: ${writes} writes, one for each value that had to move. The row is sorted.`, span(0, n, 'done'), {}, {});
      return { frames, result: a };
    },
    gen,
    tests: [
      { input: { arr: [5, 1, 4, 2, 8] }, expect: [1, 2, 4, 5, 8] },
      { input: { arr: [] }, expect: [] },
      { input: { arr: [3, 1, 3, 2, 1] }, expect: [1, 1, 2, 3, 3] },
      { input: { arr: [2, 2, 1] }, expect: [1, 2, 2] },
    ],
  });

  /* ---------- binary insertion sort ---------- */
  A.add({
    id: 'binary-insertion-sort', name: 'Binary insertion sort', domain: 'dsa', skill: 'dsa.sorting', view: 'array', family: FAMILY,
    summary: 'Binary insertion sort is insertion sort with a faster search. To place each new item, it searches the sorted front by binary search: it checks the middle item and throws away the half that cannot hold the place. That takes only about log2 of the front\'s size in comparisons per item. The items after the insertion point still have to shift right one place each, so the moves stay quadratic in the worst case. The search finds the place after any equal items, so equal items keep their order and the sort is stable.',
    complexity: [['Comparisons, every case', 'O(n log n)'], ['Moves (shifts), worst', 'O(n²)'], ['Extra space', 'O(1)'], ['Stable', 'yes']],
    code: ['for i from 1 to n-1:', '  x = a[i]; lo = 0; hi = i', '  while lo < hi:', '    mid = floor((lo + hi) / 2)', '    if x < a[mid]: hi = mid, else lo = mid + 1', '  shift a[lo..i-1] right by one; a[lo] = x', 'done: a is sorted'],
    legend: LEGEND,
    inputs: input(),
    presets: [{ label: 'Reversed', values: { arr: '9 8 7 6 5 4 3 2' } }, { label: 'Already sorted (no shifts)', values: { arr: '1 2 3 4 5 6' } }],
    run({ arr }) {
      const a = arr.slice(), n = a.length, frames = [], at = recorder(a, frames);
      let comps = 0, moves = 0;
      at(-1, 'Binary insertion sort is insertion sort with a faster search. The place for each new item is found by halving the sorted front, then the items after that place shift right.', {}, {}, {});
      for (let i = 1; i < n; i++) {
        const x = a[i];
        let lo = 0, hi = i;
        at(1, `Take x = ${x} from index ${i}. Search the sorted part, indices 0 to ${i - 1}, for its place.`, Object.assign(span(0, i, 'visited'), { [i]: 'active' }), { i }, { x, lo, hi });
        while (lo < hi) {
          const mid = Math.floor((lo + hi) / 2);
          comps++;
          const probe = Object.assign(span(0, i, 'visited'), { [i]: 'active', [mid]: 'compare' });
          at(3, `The search range is ${lo} to ${hi - 1}. The middle index is mid = ${mid}, holding ${a[mid]}.`, probe, { lo, hi }, { x, lo, hi, mid });
          if (x < a[mid]) {
            at(4, `${x} < ${a[mid]}, so x belongs before mid. Set hi = ${mid}.`, probe, { lo, hi }, { x, lo, hi, mid });
            hi = mid;
          } else {
            at(4, `${x} is not smaller than ${a[mid]}, so x belongs after it. Set lo = ${mid + 1}.`, probe, { lo, hi }, { x, lo, hi, mid });
            lo = mid + 1;
          }
        }
        const shift = i - lo;
        for (let k = i; k > lo; k--) a[k] = a[k - 1];
        a[lo] = x;
        moves += shift;
        const hl = span(0, i + 1, 'visited');
        for (let k = lo; k <= i; k++) hl[k] = 'write';
        at(5, shift > 0 ? `Shift ${shift} item(s) one place right, then write x = ${x} into index ${lo}.` : `x = ${x} is not smaller than a[${i - 1}], so it stays at index ${i}.`, hl, { lo }, { x, lo });
      }
      at(6, `Done: ${comps} comparisons and ${moves} shifts. The row is sorted.`, span(0, n, 'done'), {}, {});
      return { frames, result: a };
    },
    gen,
    tests: [
      { input: { arr: [5, 1, 4, 2, 8] }, expect: [1, 2, 4, 5, 8] },
      { input: { arr: [] }, expect: [] },
      { input: { arr: [7] }, expect: [7] },
      { input: { arr: [2, 2, 1] }, expect: [1, 2, 2] },
    ],
  });
})();

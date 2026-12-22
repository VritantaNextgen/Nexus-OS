/* Search algorithms for the Algorithm Lab (group "search"). Contract: docs/ALGO_BRIEF.md.
   The spec the validator writes from is docs/algo_specs/search.md; keep the two in step. */
(function () {
  'use strict';
  const A = (typeof window !== 'undefined' ? window : globalThis).NXALGO;
  const { H } = A;

  const NOT_SORTED = 'The numbers must be in ascending order, smallest first.';
  // every item is at least the one before it (equal items are allowed)
  const ascending = (a) => a.every((x, i) => i === 0 || a[i - 1] <= a[i]);
  // climbs strictly to one peak, then falls strictly (an empty row counts as valid)
  const unimodal = (a) => {
    let i = 0;
    while (i + 1 < a.length && a[i] < a[i + 1]) i++;
    while (i + 1 < a.length && a[i] > a[i + 1]) i++;
    return a.length === 0 || i === a.length - 1;
  };
  const sortedGen = (r, count, lo, hi) => H.ints(r, count, lo, hi).sort((x, y) => x - y);
  // a target that is often in the row and sometimes is not
  const pickTarget = (r, arr, hi) => (arr.length && r() < 0.6 ? arr[Math.floor(r() * arr.length)] : Math.floor(r() * (hi + 1)));

  /* ---------- linear search ---------- */
  A.add({
    id: 'linear-search', name: 'Linear search', domain: 'dsa', skill: 'dsa.complexity', view: 'array', family: 'Searching',
    summary: 'Check the items one at a time, from the first to the last, until you find the target or run out of items. The row does not need any order, so this works on any list. The cost is time: when the target is missing, or sits near the end, you look at almost every item.',
    complexity: [['Time, worst and average', 'O(n)'], ['Time, best (target is first)', 'O(1)'], ['Extra space', 'O(1)'], ['Needs sorted input', 'no']],
    code: ['for i from 0 to n-1:', '  if a[i] == target: return i', 'return null (the target is not in the list)'],
    inputs: [
      { key: 'arr', label: 'Numbers (any order)', type: 'numbers', default: '4 9 2 7 5 1 8 6 3 10', max: 12, int: true, lo: -99, hi: 99 },
      { key: 'target', label: 'Target', type: 'int', default: '3', lo: -99, hi: 99 },
    ],
    presets: [{ label: 'Not in the list', values: { target: '42' } }, { label: 'Repeated value (first match wins)', values: { arr: '2 2 5', target: '2' } }],
    run({ arr, target }) {
      const frames = [], n = arr.length, seen = {};
      let found = null;
      const snap = (line, note, hl, ptr) => frames.push({ line, note, rows: [{ cells: arr.slice(), hl: Object.assign({}, seen, hl || {}), ptr: ptr || {} }], vars: { target } });
      snap(-1, n ? `Look for ${target} by checking the ${n} items in order, starting at index 0.` : 'The list is empty, so there is nothing to check.');
      for (let i = 0; i < n && found === null; i++) {
        snap(0, `Is a[${i}] = ${arr[i]} the target?`, { [i]: 'compare' }, { i });
        if (arr[i] === target) { found = i; snap(1, `${arr[i]} is the target. Found it at index ${i}.`, { [i]: 'found' }, { i }); }
        else { seen[i] = 'visited'; snap(1, `${arr[i]} is not ${target}. Move on to the next item.`, {}, { i }); }
      }
      if (found === null) snap(2, n ? `All ${n} items checked. ${target} is not in the list, so the answer is null.` : 'Nothing to check, so the answer is null.', {}, {});
      else snap(2, `Stop at index ${found}. The later items were never checked.`, { [found]: 'final' }, { i: found });
      return { frames, result: found };
    },
    gen(r) {
      const arr = H.ints(r, 1 + Math.floor(r() * 9), 0, 20);
      return { arr, target: pickTarget(r, arr, 25) };
    },
    tests: [
      { input: { arr: [4, 2, 7, 2], target: 2 }, expect: 1 },
      { input: { arr: [], target: 5 }, expect: null },
      { input: { arr: [3, 1, 4], target: 9 }, expect: null },
      { input: { arr: [5, 5, 5], target: 5 }, expect: 0 },
    ],
  });

  /* ---------- binary search ---------- */
  A.add({
    id: 'binary-search', name: 'Binary search', domain: 'dsa', skill: 'dsa.complexity', view: 'array', family: 'Searching',
    summary: 'Find a target in a sorted row by halving. Look at the middle item. If it is the target, stop. If the target is smaller, it can only sit in the left half, so throw the right half away; if it is larger, throw the left half away. Each look halves the range, so a row of a million items needs about twenty looks.',
    complexity: [['Time, worst and average', 'O(log n)'], ['Time, best (middle item is the target)', 'O(1)'], ['Extra space', 'O(1) when written as a loop'], ['Needs sorted input', 'yes']],
    code: ['lo = 0, hi = n - 1', 'while lo <= hi:', '  mid = floor((lo + hi) / 2)', '  if a[mid] == target: return mid', '  if a[mid] < target: lo = mid + 1, else hi = mid - 1', 'return null (the range is empty)'],
    inputs: [
      { key: 'arr', label: 'Sorted numbers', type: 'numbers', default: '2 5 8 12 16 23 38 56 72 91', max: 12, int: true, lo: -99, hi: 99 },
      { key: 'target', label: 'Target', type: 'int', default: '23', lo: -99, hi: 99 },
    ],
    presets: [{ label: 'Target at the far end', values: { target: '91' } }, { label: 'Missing value', values: { target: '50' } }],
    run({ arr, target }) {
      if (!ascending(arr)) throw new Error(NOT_SORTED);
      const a = arr, n = a.length, frames = [];
      let lo = 0, hi = n - 1;
      const snap = (line, note, mid, kind) => {
        const hl = {};
        for (let k = 0; k < n; k++) if (k < lo || k > hi) hl[k] = 'removed';
        if (mid != null) hl[mid] = kind || 'current';
        frames.push({ line, note, rows: [{ cells: a.slice(), hl, ptr: mid == null ? { lo, hi } : { lo, mid, hi } }], vars: { target } });
      };
      snap(0, n ? `Start with lo = 0 and hi = ${n - 1}, so the whole row is in range.` : 'The row is empty, so the range is empty from the start.', null);
      let answer = null;
      while (lo <= hi) {
        snap(1, `lo = ${lo} and hi = ${hi}: the range still has items.`, null);
        const mid = Math.floor((lo + hi) / 2);
        snap(2, `The middle is mid = ${mid}, holding ${a[mid]}.`, mid);
        if (a[mid] === target) { answer = mid; snap(3, `${a[mid]} is the target. Return index ${mid}.`, mid, 'found'); break; }
        if (a[mid] < target) { snap(4, `${a[mid]} < ${target}, so the target can only be to the right. Throw away the left half: lo = ${mid + 1}.`, mid); lo = mid + 1; }
        else { snap(4, `${a[mid]} > ${target}, so the target can only be to the left. Throw away the right half: hi = ${mid - 1}.`, mid); hi = mid - 1; }
      }
      if (answer === null) snap(5, `lo (${lo}) is now past hi (${hi}), so the range is empty. The target is not in the row.`, null);
      return { frames, result: answer };
    },
    gen(r) {
      const arr = sortedGen(r, Math.floor(r() * 10), 0, 30);
      return { arr, target: pickTarget(r, arr, 30) };
    },
    tests: [
      { input: { arr: [1, 3, 5, 7, 9], target: 7 }, expect: 3 },
      { input: { arr: [1, 3, 5, 7, 9], target: 4 }, expect: null },
      { input: { arr: [], target: 1 }, expect: null },
      { input: { arr: [4], target: 4 }, expect: 0 },
    ],
  });

  /* ---------- lower and upper bound ---------- */
  A.add({
    id: 'lower-upper-bound', name: 'Lower bound and upper bound (binary search variants)', domain: 'dsa', skill: 'dsa.complexity', view: 'array', family: 'Searching',
    summary: 'Two binary searches that answer a question about repeated values. The lower bound is the first index whose value is at least the target. The upper bound is the first index whose value is greater than the target. The items between the two bounds are the copies of the target, so their count is upper minus lower. Both still work when the target is missing, and then they show where it would fit.',
    complexity: [['Time', 'O(log n) for each bound'], ['Extra space', 'O(1)'], ['Needs sorted input', 'yes']],
    code: ['Lower bound: lo = 0, hi = n', 'while lo < hi:', '  mid = floor((lo + hi) / 2)', '  if a[mid] < target: lo = mid + 1, else hi = mid', 'Upper bound: lo = 0, hi = n', 'while lo < hi:', '  mid = floor((lo + hi) / 2)', '  if a[mid] <= target: lo = mid + 1, else hi = mid', 'done: lower is the lo left by lines 0-3; upper is the lo left by lines 4-7'],
    inputs: [
      { key: 'arr', label: 'Sorted numbers (repeats allowed)', type: 'numbers', default: '1 2 2 2 5 8 8 9', max: 12, int: true, lo: -99, hi: 99 },
      { key: 'target', label: 'Target', type: 'int', default: '2', lo: -99, hi: 99 },
    ],
    presets: [{ label: 'Target missing (where it would fit)', values: { target: '6' } }, { label: 'Repeated value 8', values: { target: '8' } }],
    run({ arr, target }) {
      if (!ascending(arr)) throw new Error(NOT_SORTED);
      const a = arr, n = a.length, frames = [];
      let lo = 0, hi = n;
      const snap = (line, note, mid) => {
        const hl = {};
        if (mid != null) {
          for (let k = 0; k < n; k++) if (k < lo || k >= hi) hl[k] = 'removed';
          hl[mid] = 'current';
        }
        frames.push({ line, note, rows: [{ cells: a.slice(), hl, ptr: mid == null ? { lo, hi } : { lo, mid, hi } }], vars: { target } });
      };
      snap(0, `Lower bound: find the first index whose value is at least ${target}. Start with lo = 0 and hi = ${n}, where hi is one past the end.`, null);
      while (lo < hi) {
        const mid = Math.floor((lo + hi) / 2);
        snap(2, `mid = ${mid}, holding ${a[mid]}.`, mid);
        if (a[mid] < target) { snap(3, `${a[mid]} < ${target}, so the answer is further right: lo = ${mid + 1}.`, mid); lo = mid + 1; }
        else { snap(3, `${a[mid]} is at least ${target}, so this index could be the answer: hi = ${mid}.`, mid); hi = mid; }
      }
      const lower = lo;
      snap(1, `lo and hi meet at ${lower}, so the lower bound is ${lower}.`, null);
      lo = 0; hi = n;
      snap(4, `Upper bound: find the first index whose value is greater than ${target}. Reset lo = 0 and hi = ${n}.`, null);
      while (lo < hi) {
        const mid = Math.floor((lo + hi) / 2);
        snap(6, `mid = ${mid}, holding ${a[mid]}.`, mid);
        if (a[mid] <= target) { snap(7, `${a[mid]} is at most ${target}, so the answer is further right: lo = ${mid + 1}.`, mid); lo = mid + 1; }
        else { snap(7, `${a[mid]} is above ${target}, so this index could be the answer: hi = ${mid}.`, mid); hi = mid; }
      }
      const upper = lo;
      snap(8, `Done: lower = ${lower} and upper = ${upper}, so there are ${upper - lower} copies of ${target}.`, null);
      return { frames, result: { lower, upper } };
    },
    gen(r) {
      const arr = sortedGen(r, Math.floor(r() * 10), 0, 6);
      return { arr, target: Math.floor(r() * 8) };
    },
    tests: [
      { input: { arr: [1, 2, 2, 2, 5], target: 2 }, expect: { lower: 1, upper: 4 } },
      { input: { arr: [], target: 1 }, expect: { lower: 0, upper: 0 } },
      { input: { arr: [1, 2, 2, 2, 5], target: 0 }, expect: { lower: 0, upper: 0 } },
      { input: { arr: [1, 3, 5], target: 9 }, expect: { lower: 3, upper: 3 } },
    ],
  });

  /* ---------- jump search ---------- */
  A.add({
    id: 'jump-search', name: 'Jump search', domain: 'dsa', skill: 'dsa.complexity', view: 'array', family: 'Searching',
    summary: 'Search a sorted row by jumping ahead in fixed blocks, then scanning a single block. The block size is the square root of n. Jump from block end to block end, checking the last item of each block, until a block ends at or above the target. If the target is there, it must be in that block, so scan only that block. The method only ever moves forward, which can suit storage where going backwards is costly.',
    complexity: [['Time, worst and average', 'O(sqrt n)'], ['Extra space', 'O(1)'], ['Needs sorted input', 'yes']],
    code: ['if n = 0: return null; step = floor(sqrt(n)); prev = 0; k = step','while a[min(k, n) - 1] < target:', '  prev = k; k = k + step', '  if prev >= n: return null (past the end)', 'scan i from prev to min(k, n) - 1:', '  if a[i] == target: return i', 'return null (not in the list)'],
    inputs: [
      { key: 'arr', label: 'Sorted numbers', type: 'numbers', default: '1 3 5 7 9 11 13 15 17 19 21 23', max: 12, int: true, lo: -99, hi: 99 },
      { key: 'target', label: 'Target', type: 'int', default: '21', lo: -99, hi: 99 },
    ],
    presets: [{ label: 'Target in the last block', values: { arr: '1 3 5 7 9 11 13 15 17 19', target: '19' } }, { label: 'Smaller than every item', values: { arr: '1 3 5 7 9 11 13 15 17 19', target: '0' } }],
    run({ arr, target }) {
      if (!ascending(arr)) throw new Error(NOT_SORTED);
      const a = arr, n = a.length, frames = [];
      const step = Math.max(1, Math.floor(Math.sqrt(n)));
      let prev = 0, k = step;
      const snap = (line, note, hl, ptr) => frames.push({ line, note, rows: [{ cells: a.slice(), hl: hl || {}, ptr: ptr || {} }], vars: { target, step } });
      if (!n) { snap(0, 'The row is empty, so the target is not here.', {}, {}); snap(6, 'Return null.', {}, {}); return { frames, result: null }; }
      snap(0, `Block size step = ${step}, the square root of ${n} rounded down. Jump ahead in steps of ${step}, checking the last item of each block.`, {}, { prev: 0 });
      for (;;) {
        const end = Math.min(k, n) - 1;
        const below = a[end] < target;
        snap(1, `Check index ${end}, holding ${a[end]}: ${below ? 'below' : 'not below'} ${target}.`, { [end]: 'compare' }, { prev: Math.min(prev, n), end });
        if (!below) break;
        prev = k; k += step;
        if (prev >= n) { snap(3, `The jump went past the end of the row, so ${target} is not here.`, {}, { prev: n }); return { frames, result: null }; }
        snap(2, `Jump. The next block starts at index ${prev}.`, {}, { prev });
      }
      const last = Math.min(k, n) - 1;
      snap(4, `The target, if it is here, is in the block from ${prev} to ${last}. Scan that block one item at a time.`, {}, { prev, end: last });
      for (let i = prev; i <= last; i++) {
        if (a[i] === target) { snap(5, `a[${i}] = ${a[i]} is the target. Return index ${i}.`, { [i]: 'found' }, { i }); return { frames, result: i }; }
        snap(5, `a[${i}] = ${a[i]} is not the target. Next item.`, { [i]: 'visited' }, { i });
      }
      snap(6, `The block holds no ${target}, so the target is not in the list.`, {}, {});
      return { frames, result: null };
    },
    gen(r) {
      const arr = sortedGen(r, Math.floor(r() * 10), 0, 30);
      return { arr, target: pickTarget(r, arr, 30) };
    },
    tests: [
      { input: { arr: [1, 3, 5, 7, 9, 11, 13], target: 9 }, expect: 4 },
      { input: { arr: [1, 3, 5], target: 4 }, expect: null },
      { input: { arr: [], target: 1 }, expect: null },
      { input: { arr: [2, 2, 2, 2], target: 2 }, expect: 0 },
      { input: { arr: [1, 2, 3], target: 9 }, expect: null },
    ],
  });

  /* ---------- interpolation search ---------- */
  A.add({
    id: 'interpolation-search', name: 'Interpolation search', domain: 'dsa', skill: 'dsa.complexity', view: 'array', family: 'Searching',
    summary: 'Like binary search, but it guesses where the target sits instead of always looking at the middle. The guess is the proportional spot between the two live ends (the ends of the part still in play): a value that is 60 percent of the way from the smallest to the largest is probably about 60 percent of the way along the row. When the values are spread roughly evenly, the guesses are very good, and the average cost is O(log log n). When they are lumpy, the guesses are poor, and in the worst case the search looks at every item, which is O(n).',
    complexity: [['Time, roughly even spread (average)', 'O(log log n)'], ['Time, lumpy values (worst case)', 'O(n)'], ['Extra space', 'O(1)'], ['Needs sorted input', 'yes']],
    code: ['lo = 0, hi = n - 1', 'while lo <= hi and a[lo] <= target <= a[hi]:', '  if a[hi] == a[lo]: return lo (every live item equals target)', '  pos = lo + floor((target - a[lo]) * (hi - lo) / (a[hi] - a[lo]))', '  if a[pos] == target: return pos', '  if a[pos] < target: lo = pos + 1, else hi = pos - 1', 'return null (the target is not in the list)'],
    inputs: [
      { key: 'arr', label: 'Sorted numbers', type: 'numbers', default: '2 4 7 9 12 15 18 23 30 41 55 70', max: 12, int: true, lo: -99, hi: 99 },
      { key: 'target', label: 'Target', type: 'int', default: '41', lo: -99, hi: 99 },
    ],
    presets: [{ label: 'Evenly spread values', values: { arr: '10 20 30 40 50 60 70 80', target: '60' } }, { label: 'Badly spread values', values: { arr: '1 2 3 4 5 6 7 90', target: '6' } }],
    run({ arr, target }) {
      if (!ascending(arr)) throw new Error(NOT_SORTED);
      const a = arr, n = a.length, frames = [];
      let lo = 0, hi = n - 1, answer = null, why = '';
      const snap = (line, note, pos, kind) => {
        const hl = {};
        for (let k = 0; k < n; k++) if (k < lo || k > hi) hl[k] = 'removed';
        if (pos != null) hl[pos] = kind || 'current';
        frames.push({ line, note, rows: [{ cells: a.slice(), hl, ptr: pos == null ? { lo, hi } : { lo, pos, hi } }], vars: { target } });
      };
      snap(0, n ? `Start with lo = 0 and hi = ${n - 1}. Each round, guess the spot from the values.` : 'The row is empty from the start.', null);
      for (;;) {
        if (lo > hi) { why = 'The live part is empty'; break; }
        if (!(a[lo] <= target && target <= a[hi])) { why = `${target} lies outside ${a[lo]} to ${a[hi]}`; break; }
        snap(1, `${target} lies between ${a[lo]} and ${a[hi]}, so it may still be here.`, null);
        if (a[hi] === a[lo]) { answer = lo; snap(2, `${a[lo]} equals ${a[hi]}, so every live item is the target. Return ${lo}.`, lo, 'found'); break; }
        const pos = lo + Math.floor(((target - a[lo]) * (hi - lo)) / (a[hi] - a[lo]));
        snap(3, `Guess pos = ${pos}. Work out ${target} - ${a[lo]} = ${target - a[lo]}, times ${hi - lo}, divided by ${a[hi] - a[lo]}, rounded down.`, pos);
        if (a[pos] === target) { answer = pos; snap(4, `a[${pos}] = ${a[pos]} is the target. Return ${pos}.`, pos, 'found'); break; }
        if (a[pos] < target) { snap(5, `${a[pos]} < ${target}: the target is to the right, so lo = ${pos + 1}.`, pos); lo = pos + 1; }
        else { snap(5, `${a[pos]} > ${target}: the target is to the left, so hi = ${pos - 1}.`, pos); hi = pos - 1; }
      }
      if (answer === null) snap(6, `${why}, so the target is not in the row. Return null.`, null);
      return { frames, result: answer };
    },
    gen(r) {
      const arr = sortedGen(r, Math.floor(r() * 11), 0, 40);
      return { arr, target: pickTarget(r, arr, 40) };
    },
    tests: [
      { input: { arr: [10, 20, 30, 40, 50], target: 40 }, expect: 3 },
      { input: { arr: [10, 20, 30, 40, 50], target: 35 }, expect: null },
      { input: { arr: [1, 2, 3], target: 0 }, expect: null },
      { input: { arr: [5, 5, 5], target: 5 }, expect: 0 },
      { input: { arr: [], target: 1 }, expect: null },
    ],
  });

  /* ---------- exponential search ---------- */
  A.add({
    id: 'exponential-search', name: 'Exponential search', domain: 'dsa', skill: 'dsa.complexity', view: 'array', family: 'Searching',
    summary: 'Find the right range first, then binary search inside it. Start at index 1 and keep doubling the index while the item there is still at most the target. When the doubling stops at index i, the target can only lie between i divided by 2 and i, so a binary search over that short range finishes the job. When the target is present, its cost grows with the position of the target, not with the length of the row, so it is most useful when the target is likely near the front of a very long row.',
    complexity: [['Time, worst and average', 'O(log n)'], ['Time, when the target is at index i', 'O(log i)'], ['Extra space', 'O(1)'], ['Needs sorted input', 'yes']],
    code: ['if the row is empty: return null', 'i = 1; while i < n and a[i] <= target: i = 2 * i', 'range: lo = floor(i / 2), hi = min(i, n - 1)', 'while lo <= hi: mid = floor((lo + hi) / 2)', '  if a[mid] == target: return mid', '  if a[mid] < target: lo = mid + 1, else hi = mid - 1', 'return null (the target is not in the list)'],
    inputs: [
      { key: 'arr', label: 'Sorted numbers', type: 'numbers', default: '1 3 5 7 9 11 13 15 17 19 21 23', max: 12, int: true, lo: -99, hi: 99 },
      { key: 'target', label: 'Target', type: 'int', default: '21', lo: -99, hi: 99 },
    ],
    presets: [{ label: 'Target near the front', values: { target: '3' } }, { label: 'Target missing', values: { target: '10' } }],
    run({ arr, target }) {
      if (!ascending(arr)) throw new Error(NOT_SORTED);
      const a = arr, n = a.length, frames = [];
      let lo = 0, hi = n - 1;
      const hlFor = (mid, kind) => {
        const hl = {};
        for (let k = 0; k < n; k++) if (k < lo || k > hi) hl[k] = 'removed';
        if (mid != null) hl[mid] = kind || 'current';
        return hl;
      };
      const snap = (line, note, mid, kind, ptr) => frames.push({ line, note, rows: [{ cells: a.slice(), hl: hlFor(mid, kind), ptr: ptr || {} }], vars: { target } });
      if (!n) { snap(0, 'The row is empty, so there is no doubling to do.', null, null, {}); snap(6, 'The target is not here. Return null.', null, null, {}); return { frames, result: null }; }
      snap(1, `Start with i = 1. Double i while a[i] is still at most ${target}.`, null, null, { i: 1 });
      let i = 1;
      while (i < n && a[i] <= target) {
        snap(1, `a[${i}] = ${a[i]} is at most ${target}, so the target is further right. Double i to ${2 * i}.`, i, 'compare', { i });
        i *= 2;
      }
      const lo0 = Math.floor(i / 2), hi0 = Math.min(i, n - 1);
      snap(1, i < n ? `a[${i}] = ${a[i]} is above ${target}, so the target is between index ${lo0} and index ${i}.` : `i = ${i} is past the end of the row, so the target, if present, is between index ${lo0} and the last item.`, null, null, { i: Math.min(i, n) });
      lo = lo0; hi = hi0;
      snap(2, `Binary search the range from ${lo} to ${hi}.`, null, null, { lo, hi });
      let answer = null;
      while (lo <= hi) {
        const mid = Math.floor((lo + hi) / 2);
        snap(3, `mid = ${mid}, holding ${a[mid]}.`, mid, 'current', { lo, mid, hi });
        if (a[mid] === target) { answer = mid; snap(4, `${a[mid]} is the target. Return index ${mid}.`, mid, 'found', { lo, mid, hi }); break; }
        if (a[mid] < target) { snap(5, `${a[mid]} < ${target}, so lo = ${mid + 1}.`, mid, 'current', { lo, mid, hi }); lo = mid + 1; }
        else { snap(5, `${a[mid]} > ${target}, so hi = ${mid - 1}.`, mid, 'current', { lo, mid, hi }); hi = mid - 1; }
      }
      if (answer === null) snap(6, `The range is empty, so ${target} is not in the row. Return null.`, null, null, {});
      return { frames, result: answer };
    },
    gen(r) {
      const arr = sortedGen(r, Math.floor(r() * 11), 0, 30);
      return { arr, target: pickTarget(r, arr, 30) };
    },
    tests: [
      { input: { arr: [1, 3, 5, 7, 9, 11], target: 9 }, expect: 4 },
      { input: { arr: [1, 3, 5, 7, 9, 11], target: 4 }, expect: null },
      { input: { arr: [], target: 1 }, expect: null },
      { input: { arr: [7], target: 7 }, expect: 0 },
      { input: { arr: [1, 2, 3, 4, 5], target: 0 }, expect: null },
    ],
  });

  /* ---------- ternary search on a unimodal row ---------- */
  A.add({
    id: 'ternary-search', name: 'Ternary search on a unimodal array', domain: 'dsa', skill: 'dsa.complexity', view: 'array', family: 'Searching',
    summary: 'Find the peak of a row that climbs to one top value and then falls. Probe two points, one a third of the way in from each end. If the left probe is smaller than the right probe, the peak lies to the right of the left probe, so drop everything before it. Otherwise the right probe is on the falling side, so drop everything from it onward. Each round keeps about two thirds of the range. When three or fewer items are left, check them directly.',
    complexity: [['Time, worst', 'O(log n)'], ['Extra space', 'O(1)'], ['Needs a row that rises to one peak then falls', 'yes']],
    code: ['lo = 0, hi = n - 1', 'while hi - lo > 2:', '  step = floor((hi - lo) / 3); m1 = lo + step; m2 = hi - step', '  if a[m1] < a[m2]: lo = m1 + 1, else hi = m2 - 1', 'scan lo to hi and keep the largest value', 'return the index of the largest value'],
    inputs: [
      { key: 'arr', label: 'Numbers that rise to one peak, then fall', type: 'numbers', default: '1 4 9 13 16 12 7 3', max: 12, int: true, lo: 0, hi: 99 },
    ],
    presets: [{ label: 'Peak at the start', values: { arr: '9 7 5 3 1' } }, { label: 'Longer row, peak near the middle', values: { arr: '1 2 3 5 8 13 21 17 11 6 2' } }],
    run({ arr }) {
      if (!unimodal(arr)) throw new Error('The numbers must climb to one peak, then fall, with no flat steps.');
      const a = arr, n = a.length, frames = [];
      if (!n) {
        frames.push({ line: -1, note: 'The row is empty, so there is no peak.', rows: [{ cells: [], hl: {}, ptr: {} }], vars: {} });
        frames.push({ line: 5, note: 'Return null.', rows: [{ cells: [], hl: {}, ptr: {} }], vars: {} });
        return { frames, result: null };
      }
      let lo = 0, hi = n - 1;
      const frameAt = (line, note, m1, m2) => {
        const hl = {};
        for (let k = 0; k < n; k++) if (k < lo || k > hi) hl[k] = 'removed';
        if (m1 != null) { hl[m1] = 'compare'; hl[m2] = 'compare'; }
        frames.push({ line, note, rows: [{ cells: a.slice(), hl, ptr: m1 == null ? { lo, hi } : { lo, m1, m2, hi } }], vars: { lo, hi } });
      };
      frameAt(0, `Start with lo = 0 and hi = ${n - 1}. The peak is somewhere in this range.`, null);
      while (hi - lo > 2) {
        frameAt(1, `hi - lo = ${hi - lo} is more than 2, so the peak still needs narrowing.`, null);
        const step = Math.floor((hi - lo) / 3), m1 = lo + step, m2 = hi - step;
        frameAt(2, `Probe m1 = ${m1} (value ${a[m1]}) and m2 = ${m2} (value ${a[m2]}).`, m1, m2);
        if (a[m1] < a[m2]) { frameAt(3, `${a[m1]} < ${a[m2]}: m1 is on the climb, so the peak is after m1. Set lo = ${m1 + 1}.`, m1, m2); lo = m1 + 1; }
        else { frameAt(3, `${a[m1]} >= ${a[m2]}: m2 is on the fall, so the peak is before m2. Set hi = ${m2 - 1}.`, m1, m2); hi = m2 - 1; }
      }
      frameAt(4, `Three or fewer items are left, from index ${lo} to ${hi}. Check each one for the largest value.`, null);
      let best = lo;
      for (let k = lo; k <= hi; k++) {
        if (a[k] > a[best]) best = k;
        const hl = { [k]: 'compare', [best]: 'found' };
        frames.push({ line: 4, note: `a[${k}] = ${a[k]}. The largest so far is a[${best}] = ${a[best]}.`, rows: [{ cells: a.slice(), hl, ptr: {} }], vars: { lo, hi } });
      }
      frames.push({ line: 5, note: `The largest value is ${a[best]} at index ${best}. That is the peak.`, rows: [{ cells: a.slice(), hl: { [best]: 'final' }, ptr: { best } }], vars: {} });
      return { frames, result: best };
    },
    gen(r) {
      const n = 1 + Math.floor(r() * 9), pool = [];
      while (pool.length < n) { const v = 1 + Math.floor(r() * 30); if (!pool.includes(v)) pool.push(v); }
      pool.sort((x, y) => x - y);
      const peak = pool.pop(), left = [], right = [];
      pool.forEach((v, i) => (i % 2 === 0 ? left : right).push(v));
      right.reverse();
      return { arr: [...left, peak, ...right] };
    },
    tests: [
      { input: { arr: [1, 3, 5, 4, 2] }, expect: 2 },
      { input: { arr: [1, 2, 3, 4, 5] }, expect: 4 },
      { input: { arr: [5, 4, 3] }, expect: 0 },
      { input: { arr: [] }, expect: null },
      { input: { arr: [7] }, expect: 0 },
    ],
  });

  /* ---------- two pointers: pair with a target sum ---------- */
  A.add({
    id: 'two-pointer-pair-sum', name: 'Two pointers: pair with a target sum', domain: 'dsa', skill: 'dsa.linear', view: 'array', family: 'Two pointers and windows',
    summary: 'In a sorted row, put one pointer on the smallest item and one on the largest, and add the two. If the sum is too small, move the left pointer right. Every right item still in range is no bigger than the current one, so the left item cannot reach the target with any of them and can be dropped. If the sum is too big, move the right pointer left, by the same reasoning. Each step rules out one item for good, so one pass through the row is enough to find a pair or prove that none exists.',
    complexity: [['Time', 'O(n)'], ['Extra space', 'O(1)'], ['Needs sorted input', 'yes']],
    code: ['i = 0, j = n - 1', 'while i < j:', '  s = a[i] + a[j]', '  if s == target: return [i, j]', '  if s < target: i = i + 1, else j = j - 1', 'return null (the pointers met and no pair fits)'],
    inputs: [
      { key: 'arr', label: 'Sorted numbers', type: 'numbers', default: '1 3 4 6 8 11 14 19', max: 12, int: true, lo: -99, hi: 99 },
      { key: 'target', label: 'Target sum', type: 'int', default: '25', lo: -99, hi: 199 },
    ],
    presets: [{ label: 'No pair adds up', values: { arr: '1 2 4 8 16', target: '7' } }, { label: 'Repeated value', values: { arr: '3 3 3', target: '6' } }],
    run({ arr, target }) {
      if (!ascending(arr)) throw new Error(NOT_SORTED);
      const a = arr, n = a.length, frames = [];
      let i = 0, j = n - 1;
      const snap = (line, note, hl) => {
        const o = {};
        for (let k = 0; k < n; k++) if (k < i || k > j) o[k] = 'removed';
        frames.push({ line, note, rows: [{ cells: a.slice(), hl: Object.assign(o, hl || {}), ptr: { i: Math.max(0, Math.min(i, n)), j: Math.max(-1, Math.min(j, n - 1)) } }], vars: { target } });
      };
      snap(0, n < 2 ? 'Fewer than two numbers, so there is no pair.' : `Put i on index 0 (${a[0]}) and j on index ${n - 1} (${a[n - 1]}).`, {});
      let answer = null;
      while (i < j) {
        snap(1, `i = ${i} is still left of j = ${j}, so keep going.`, { [i]: 'low', [j]: 'high' });
        const s = a[i] + a[j];
        snap(2, `a[${i}] + a[${j}] = ${a[i]} + ${a[j]} = ${s}.`, { [i]: 'low', [j]: 'high' });
        if (s === target) { answer = [i, j]; snap(3, `${s} is the target. The pair is index ${i} and index ${j}.`, { [i]: 'found', [j]: 'found' }); break; }
        if (s < target) { i += 1; snap(4, `${s} < ${target}: the sum is too small, so move i right to ${i}.`, { [i]: 'low', [j]: 'high' }); }
        else { j -= 1; snap(4, `${s} > ${target}: the sum is too big, so move j left to ${j}.`, { [i]: 'low', [j]: 'high' }); }
      }
      if (answer === null) snap(5, n < 2 ? 'Fewer than two numbers, so there is no pair. Return null.' : 'The pointers met, and no pair adds up to the target. Return null.', {});
      return { frames, result: answer };
    },
    gen(r) {
      const arr = sortedGen(r, Math.floor(r() * 10), 0, 20);
      return { arr, target: Math.floor(r() * 41) };
    },
    tests: [
      { input: { arr: [1, 2, 4, 7, 11, 15], target: 15 }, expect: [2, 4] },
      { input: { arr: [1, 2, 3], target: 10 }, expect: null },
      { input: { arr: [], target: 5 }, expect: null },
      { input: { arr: [3, 3], target: 6 }, expect: [0, 1] },
      { input: { arr: [5], target: 10 }, expect: null },
    ],
  });

  /* ---------- sliding window: best sum of k in a row ---------- */
  A.add({
    id: 'sliding-window', name: 'Sliding window: best sum of k in a row', domain: 'dsa', skill: 'dsa.linear', view: 'array', family: 'Two pointers and windows',
    summary: 'Find the block of k neighbouring items with the largest sum. Adding up k numbers for every block would repeat work, so keep one running sum instead. When the window slides one step right, add the new item and take away the item that drops out on the left. Each slide costs the same small amount of work, so the whole scan is linear in the length of the row.',
    complexity: [['Time', 'O(n)'], ['Extra space', 'O(1)'], ['Needs sorted input', 'no']],
    code: ['if k > n: return null; sum = a[0] + ... + a[k-1]; best = sum; start = 0','for i from k to n-1:', '  sum = sum + a[i] - a[i - k]  (slide one step right)', '  if sum > best: best = sum; start = i - k + 1', 'done: best and start; ties keep the earlier window'],
    inputs: [
      { key: 'arr', label: 'Numbers', type: 'numbers', default: '2 1 5 1 3 2 8 4', max: 12, int: true, lo: -99, hi: 99 },
      { key: 'k', label: 'Window size k', type: 'int', default: '3', lo: 1, hi: 12 },
    ],
    presets: [{ label: 'Ties go to the earlier window', values: { arr: '4 4 4 4', k: '2' } }, { label: 'Window bigger than the row', values: { arr: '4 5', k: '3' } }],
    run({ arr, k }) {
      const a = arr, n = a.length, frames = [];
      let sum = 0, best = null, bestStart = null;
      const snap = (line, note, cur) => {
        const hl = {};
        if (bestStart != null) for (let t = bestStart; t < bestStart + k; t++) hl[t] = 'done';
        if (cur != null) for (let t = cur; t < cur + k; t++) hl[t] = 'active';
        frames.push({ line, note, rows: [{ cells: a.slice(), hl, ptr: cur == null ? {} : { start: cur } }], vars: { k, sum, best } });
      };
      if (k > n) {
        snap(-1, `A block of ${k} items does not fit in ${n} items, so there is no answer.`, null);
        snap(4, 'Nothing to slide across. Return null.', null);
        return { frames, result: null };
      }
      for (let t = 0; t < k; t++) sum += a[t];
      best = sum; bestStart = 0;
      snap(0, `Add up the first ${k} items: ${sum}. That window is the best so far.`, 0);
      for (let i = k; i < n; i++) {
        const s0 = i - k + 1;
        sum = sum + a[i] - a[i - k];
        snap(2, `Slide right: add a[${i}] = ${a[i]} and drop a[${i - k}] = ${a[i - k]}. The window sum is ${sum}.`, s0);
        if (sum > best) { best = sum; bestStart = s0; snap(3, `${sum} beats the best, so this window, starting at ${s0}, is the new best.`, s0); }
        else snap(3, `${sum} does not beat the best ${best}, so keep the earlier one.`, s0);
      }
      snap(4, `Done. The best window sums to ${best} and starts at index ${bestStart}.`, bestStart);
      return { frames, result: { sum: best, start: bestStart } };
    },
    gen(r) {
      const arr = H.ints(r, Math.floor(r() * 10), -5, 9);
      return { arr, k: 1 + Math.floor(r() * (arr.length + 1)) };
    },
    tests: [
      { input: { arr: [2, 1, 5, 1, 3, 2], k: 3 }, expect: { sum: 9, start: 2 } },
      { input: { arr: [1, 2, 3, 4], k: 4 }, expect: { sum: 10, start: 0 } },
      { input: { arr: [], k: 2 }, expect: null },
      { input: { arr: [1, 1, 1, 1], k: 2 }, expect: { sum: 2, start: 0 } },
      { input: { arr: [4, 5], k: 3 }, expect: null },
    ],
  });

  /* ---------- Kadane: maximum subarray ---------- */
  A.add({
    id: 'kadane', name: "Kadane's maximum subarray", domain: 'dsa', skill: 'dsa.paradigms', view: 'array', family: 'Scanning and aggregates',
    summary: 'Find the run of neighbouring items with the largest sum. Walk the row once and keep the best sum of a run that ends at the current item. When the running sum has gone negative, it can only drag later sums down, so start a new run at the current item. Otherwise extend the run by the current item. Record the best run seen so far. A run must hold at least one item.',
    complexity: [['Time', 'O(n)'], ['Extra space', 'O(1)'], ['Needs sorted input', 'no']],
    code: ['if the row is empty: return null; best = cur = a[0]; the run starts at index 0','for i from 1 to n-1:', '  if cur < 0: cur = a[i] (restart here), else cur = cur + a[i]', '  if cur > best: best = cur; record the run start and i', 'done: best is the largest subarray sum'],
    inputs: [
      { key: 'arr', label: 'Numbers (negatives allowed)', type: 'numbers', default: '-2 1 -3 4 -1 2 1 -5 4', max: 12, int: true, lo: -20, hi: 20 },
    ],
    presets: [{ label: 'All negative: the best is the least bad item', values: { arr: '-3 -1 -2' } }, { label: 'A tie keeps the earlier run', values: { arr: '1 -1 1' } }],
    run({ arr }) {
      const a = arr, n = a.length, frames = [];
      if (!n) {
        frames.push({ line: -1, note: 'The row is empty. A run needs at least one item, so there is no answer.', rows: [{ cells: [], hl: {}, ptr: {} }], vars: {} });
        frames.push({ line: 4, note: 'Return null.', rows: [{ cells: [], hl: {}, ptr: {} }], vars: {} });
        return { frames, result: null };
      }
      let cur = a[0], cs = 0, best = a[0], bs = 0, be = 0;
      const frame = (line, note, i) => {
        const hl = {};
        for (let t = bs; t <= be; t++) hl[t] = 'done';
        for (let t = cs; t <= i; t++) hl[t] = 'active';
        frames.push({ line, note, rows: [{ cells: a.slice(), hl, ptr: { i } }], vars: { cur, best } });
      };
      frame(0, `Start with the first item. The running sum and the best are both ${a[0]}.`, 0);
      for (let i = 1; i < n; i++) {
        const prev = cur, oldBest = best;
        if (prev < 0) { cur = a[i]; cs = i; frame(2, `The running sum ${prev} is negative, so it can only drag later sums down. Restart at a[${i}] = ${a[i]}.`, i); }
        else { cur = prev + a[i]; frame(2, `The running sum ${prev} is not negative, so keep it: add a[${i}] = ${a[i]} to get ${cur}.`, i); }
        if (cur > best) { best = cur; bs = cs; be = i; frame(3, `${cur} beats the best ${oldBest}, so record this run.`, i); }
        else frame(3, `${cur} is not above the best ${best}, so keep the old record.`, i);
      }
      frame(4, `Done. The best run is indexes ${bs} to ${be} (0-based, both included), with sum ${best}.`, n - 1);
      return { frames, result: { sum: best, start: bs, end: be } };
    },
    gen(r) {
      return { arr: H.ints(r, 1 + Math.floor(r() * 9), -9, 9) };
    },
    tests: [
      { input: { arr: [-2, 1, -3, 4, -1, 2, 1, -5, 4] }, expect: { sum: 6, start: 3, end: 6 } },
      { input: { arr: [-3, -1, -2] }, expect: { sum: -1, start: 1, end: 1 } },
      { input: { arr: [5] }, expect: { sum: 5, start: 0, end: 0 } },
      { input: { arr: [1, -1, 1] }, expect: { sum: 1, start: 0, end: 0 } },
      { input: { arr: [] }, expect: null },
    ],
  });

  /* ---------- prefix sums and range queries ---------- */
  A.add({
    id: 'prefix-sums', name: 'Prefix sums and range queries', domain: 'dsa', skill: 'dsa.linear', view: 'array', family: 'Scanning and aggregates',
    summary: 'Answer many range-sum questions quickly. First build a prefix array P, where P[k] is the sum of the first k items, so P[0] is 0. The sum of the items from index l to index r, both included, is then P[r + 1] minus P[l]: one subtraction per question. The building work is paid once, and every question after that takes one subtraction, however long the row is.',
    complexity: [['Time to build', 'O(n)'], ['Time per query', 'O(1)'], ['Extra space', 'O(n) for the prefix array'], ['Needs sorted input', 'no']],
    code: ['P[0] = 0; P[k+1] = P[k] + a[k] for each k', 'for each query (l, r):', '  answer = P[r + 1] - P[l]', 'done: each query took one subtraction'],
    inputs: [
      { key: 'arr', label: 'Numbers', type: 'numbers', default: '3 1 4 1 5 9 2 6', max: 12, int: true, lo: -99, hi: 99 },
      { key: 'q', label: 'Queries as pairs: l r, l r (0-based, inclusive)', type: 'numbers', default: '0 2 3 6', max: 16, int: true, lo: 0, hi: 11 },
    ],
    presets: [{ label: 'One item as a query', values: { q: '5 5 0 7' } }, { label: 'No queries', values: { arr: '2 4 6', q: '' } }],
    run({ arr, q }) {
      const a = arr, n = a.length, frames = [];
      if (q.length % 2) throw new Error('Give the query bounds in pairs: l r, l r, ...');
      const queries = [];
      for (let t = 0; t < q.length; t += 2) {
        const l = q[t], r = q[t + 1];
        if (l < 0 || r >= n || l > r) throw new Error(`Query ${l} ${r}: need 0 <= l <= r < ${n}`);
        queries.push([l, r]);
      }
      const P = [0];
      const show = (line, note, hlA, hlP) => frames.push({ line, note, rows: [{ label: 'a', cells: a.slice(), hl: hlA || {}, ptr: {} }, { label: 'P', cells: P.slice(), hl: hlP || {}, ptr: {} }], vars: {} });
      show(0, n ? 'Start with P[0] = 0. P[k] will hold the sum of the first k items.' : 'The row is empty, so P is just P[0] = 0.', {}, { 0: 'done' });
      for (let i = 0; i < n; i++) {
        P.push(P[i] + a[i]);
        show(0, `P[${i + 1}] = P[${i}] + a[${i}] = ${P[i + 1]}.`, { [i]: 'active' }, { [i + 1]: 'write' });
      }
      const out = [];
      for (const [l, r] of queries) {
        const hlA = {}, s = P[r + 1] - P[l];
        for (let t = l; t <= r; t++) hlA[t] = 'compare';
        show(1, `Query ${l} to ${r}: look at P[${r + 1}] and P[${l}].`, hlA, { [r + 1]: 'compare', [l]: 'compare' });
        out.push(s);
        show(2, `Sum = P[${r + 1}] - P[${l}] = ${P[r + 1]} - ${P[l]} = ${s}.`, Object.fromEntries(Object.keys(hlA).map((t) => [t, 'done'])), { [r + 1]: 'compare', [l]: 'compare' });
      }
      show(3, queries.length ? `All ${queries.length} answers: ${out.join(', ')}.` : 'There were no queries, so the answer list is empty.', {}, {});
      return { frames, result: out };
    },
    gen(r) {
      const n = 1 + Math.floor(r() * 9), arr = H.ints(r, n, -5, 9), q = [];
      const pairs = Math.floor(r() * 4);
      for (let t = 0; t < pairs; t++) {
        const l = Math.floor(r() * n), rr = l + Math.floor(r() * (n - l));
        q.push(l, rr);
      }
      return { arr, q };
    },
    tests: [
      { input: { arr: [3, 1, 4, 1, 5], q: [0, 2] }, expect: [8] },
      { input: { arr: [3, 1, 4, 1, 5], q: [1, 4, 0, 0] }, expect: [11, 3] },
      { input: { arr: [], q: [] }, expect: [] },
      { input: { arr: [2, 2], q: [0, 1, 1, 1] }, expect: [4, 2] },
    ],
  });

  /* ---------- Boyer-Moore majority vote ---------- */
  A.add({
    id: 'majority-vote', name: 'Boyer-Moore majority vote', domain: 'dsa', skill: 'dsa.linear', view: 'array', family: 'Scanning and aggregates',
    summary: 'Find the value that appears in more than half of the items, if there is one. Keep one candidate and a count of votes. An equal item adds a vote; a different item cancels one. When the count reaches zero, the next item becomes the candidate. A true majority always survives this cancelling, so after the first pass, one more count of the candidate settles the answer.',
    complexity: [['Time', 'O(n)'], ['Extra space', 'O(1)'], ['Needs sorted input', 'no']],
    code: ['candidate = none; count = 0', 'for each x in a:', '  if count == 0: candidate = x, count = 1', '  else if x == candidate: count = count + 1, else count = count - 1', 'count how often candidate appears; if more than n / 2, it is the majority', 'return the majority, or null if there is none'],
    inputs: [
      { key: 'arr', label: 'Numbers', type: 'numbers', default: '3 3 4 2 3 3 1', max: 12, int: true, lo: -99, hi: 99 },
    ],
    presets: [{ label: 'No majority', values: { arr: '1 2 3 4' } }, { label: 'Exactly half is not a majority', values: { arr: '1 1 2 2' } }],
    run({ arr }) {
      const a = arr, n = a.length, frames = [];
      let cand = null, count = 0;
      const show = (line, note, i, hl) => frames.push({ line, note, rows: [{ cells: a.slice(), hl: hl || {}, ptr: i == null ? {} : { i } }], vars: { candidate: cand, count } });
      show(0, n ? 'Start with no candidate and a count of 0.' : 'The row is empty, so there is no majority.', null);
      for (let i = 0; i < n; i++) {
        show(1, `Look at a[${i}] = ${a[i]}.`, i, { [i]: 'current' });
        if (count === 0) { cand = a[i]; count = 1; show(2, `The count is 0, so ${cand} becomes the candidate. Count = 1.`, i, { [i]: 'active' }); }
        else if (a[i] === cand) { count += 1; show(3, `${a[i]} matches the candidate, so count = ${count}.`, i, { [i]: 'hit' }); }
        else { count -= 1; show(3, `${a[i]} differs from ${cand}, so count = ${count}. A different value cancels one vote.`, i, { [i]: 'miss' }); }
      }
      const hl = {};
      let tally = 0;
      if (cand !== null) a.forEach((x, i) => { if (x === cand) { tally += 1; hl[i] = 'found'; } });
      show(4, cand === null ? 'No candidate, so there is nothing to count.' : `Count how many items equal ${cand}: ${tally} of ${n} items.`, null, hl);
      const majority = cand !== null && tally * 2 > n ? cand : null;
      show(5, majority === null ? `${tally} is not more than half of ${n}, so there is no majority. Return null.` : `${tally} is more than half of ${n}, so ${cand} is the majority. Return it.`, null, hl);
      return { frames, result: majority };
    },
    gen(r) {
      return { arr: H.ints(r, Math.floor(r() * 10), 0, 3) };
    },
    tests: [
      { input: { arr: [2, 2, 1, 1, 1, 2, 2] }, expect: 2 },
      { input: { arr: [1, 2, 3] }, expect: null },
      { input: { arr: [] }, expect: null },
      { input: { arr: [7] }, expect: 7 },
      { input: { arr: [1, 1, 2, 2] }, expect: null },
    ],
  });

  /* ---------- integer square root by binary search ---------- */
  A.add({
    id: 'isqrt-binary', name: 'Integer square root by binary search', domain: 'dsa', skill: 'dsa.complexity', view: 'array', family: 'Searching',
    summary: 'Find the whole-number part of the square root of n without any floating-point maths. Binary search over the possible answers, from 0 up to n. Square the middle value: if the square still fits within n, keep that value as the answer and search higher; if it is too big, search lower. The last value that fitted is the integer square root.',
    complexity: [['Time', 'O(log n)'], ['Extra space', 'O(1)'], ['Exact', 'yes, with no rounding error']],
    code: ['lo = 0, hi = n, answer = 0', 'while lo <= hi:', '  mid = floor((lo + hi) / 2)', '  if mid * mid <= n: answer = mid, lo = mid + 1', '  else: hi = mid - 1', 'done: answer is the integer square root of n'],
    inputs: [
      { key: 'n', label: 'n (a whole number, 0 or more)', type: 'int', default: '1000', lo: 0, hi: 1000000 },
    ],
    presets: [{ label: 'Perfect square', values: { n: '144' } }, { label: 'Just below a square', values: { n: '99' } }],
    run({ n }) {
      const frames = [];
      let lo = 0, hi = n, ans = 0;
      const show = (line, note, mid) => {
        const rows = [{ label: 'range', cells: mid == null ? [lo, hi] : [lo, mid, hi], hl: mid == null ? {} : { 1: 'current' }, ptr: mid == null ? { lo: 0, hi: 1 } : { lo: 0, mid: 1, hi: 2 }, idx: false }];
        if (mid != null) rows.push({ label: 'mid squared', cells: [mid * mid, n], hl: { 0: mid * mid <= n ? 'hit' : 'miss' }, ptr: {}, idx: false });
        rows.push({ label: 'answer so far', cells: [ans], hl: {}, ptr: {}, idx: false });
        frames.push({ line, note, rows, vars: { n } });
      };
      show(0, `Look for the largest whole number m with m × m at most ${n}. Start with the range 0 to ${n}.`, null);
      while (lo <= hi) {
        show(1, `lo = ${lo} and hi = ${hi}: the range still has candidates.`, null);
        const mid = Math.floor((lo + hi) / 2);
        show(2, `Try mid = ${mid}: ${mid} × ${mid} = ${mid * mid}.`, mid);
        if (mid * mid <= n) { ans = mid; show(3, `${mid * mid} is at most ${n}, so ${mid} fits. Keep it and look higher: lo = ${mid + 1}.`, mid); lo = mid + 1; }
        else { show(4, `${mid * mid} is above ${n}, so look lower: hi = ${mid - 1}.`, mid); hi = mid - 1; }
      }
      show(5, `Done: the integer square root of ${n} is ${ans}.`, null);
      return { frames, result: ans };
    },
    gen(r) {
      return { n: Math.floor(r() * 1000) };
    },
    tests: [
      { input: { n: 16 }, expect: 4 },
      { input: { n: 15 }, expect: 3 },
      { input: { n: 0 }, expect: 0 },
      { input: { n: 1 }, expect: 1 },
    ],
  });
})();

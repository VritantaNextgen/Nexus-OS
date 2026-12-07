/* Advanced sorting and selection (group sort-advanced): merge sort (top-down and bottom-up),
   three quicksorts, heap sort, counting, radix and bucket sort, quickselect, and the k-way
   merge of sorted runs. Every convention is written in docs/algo_specs/sort-advanced.md. */
(function () {
  'use strict';
  const A = (typeof window !== 'undefined' ? window : globalThis).NXALGO;
  const { H } = A;

  /* ---------- shared helpers ---------- */
  // highlight the indices lo..hi with one kind
  const span = (lo, hi, kind) => {
    const h = {};
    for (let x = lo; x <= hi; x++) h[x] = kind;
    return h;
  };
  // one row of the array view; numbers are drawn as bars, blank (null) cells are not bars
  const row = (label, cells, hl, ptr) => ({
    label,
    cells: cells.slice(),
    hl: hl || {},
    ptr: ptr || {},
    bars: cells.length > 0 && cells.every((v) => typeof v === 'number'),
  });
  // frame builder: the main row is the array being sorted; `extra` adds rows (buffer, counters, output)
  const makeShot = (a, frames, fixed) => (line, note, o) => {
    const x = o || {};
    const rows = [row('Array', a, Object.assign({}, fixed, x.hl), x.ptr)].concat(x.extra || []);
    const f = { line, note, rows };
    if (x.vars) f.vars = x.vars;
    if (x.side) f.side = x.side;
    if (x.also) f.also = x.also;
    frames.push(f);
  };
  // the heap drawn as a tree; node ids are array indices
  const heapTree = (a, size, hl) => {
    const nodes = [];
    for (let i = 0; i < size; i++) {
      nodes.push({ id: i, label: String(a[i]), children: [2 * i + 1, 2 * i + 2].filter((c) => c < size) });
    }
    return { view: 'tree', title: 'The heap as a tree', root: size > 0 ? 0 : null, nodes, hl: hl || {} };
  };

  /* Merge the sorted runs a[lo..mid] and a[mid+1..hi] in place. The range is copied to a buffer
     first, so the row can be overwritten. Ties take the left item, so the merge is stable.
     L gives the pseudocode lines to light: intro, take, rest, done. */
  function mergeRuns(a, lo, mid, hi, shot, L) {
    const buf = Array(a.length).fill(null);
    for (let x = lo; x <= hi; x++) buf[x] = a[x];
    const act = span(lo, hi, 'active');
    let i = lo, j = mid + 1, k = lo;
    shot(L.intro, `Merge a[${lo}..${mid}] with a[${mid + 1}..${hi}]. Copy both runs to a buffer first, so the row can be overwritten.`,
      { hl: act, ptr: { k }, extra: [row('Buffer', buf, span(lo, hi, 'active'), { i, j })] });
    while (i <= mid && j <= hi) {
      const bi = i, bj = j, kOld = k, takeLeft = buf[bi] <= buf[bj];
      const v = takeLeft ? buf[bi] : buf[bj];
      a[k] = v;
      k++;
      if (takeLeft) i++; else j++;
      const why = takeLeft
        ? `${buf[bi]} <= ${buf[bj]}, so take the left item (ties go left)`
        : `${buf[bi]} > ${buf[bj]}, so take the right item`;
      shot(L.take, `Compare ${buf[bi]} (left) with ${buf[bj]} (right): ${why}. Write ${v} to position ${kOld}.`,
        { hl: Object.assign({}, act, { [kOld]: 'swap' }), ptr: { k }, extra: [row('Buffer', buf, { [bi]: 'compare', [bj]: 'compare' }, { i, j })] });
    }
    while (i <= mid) {
      const bi = i, kOld = k;
      a[k] = buf[bi];
      k++;
      i++;
      shot(L.rest, `The right run is used up, so copy the rest of the left run. Write ${a[kOld]} to position ${kOld}.`,
        { hl: Object.assign({}, act, { [kOld]: 'swap' }), ptr: { k }, extra: [row('Buffer', buf, { [bi]: 'compare' }, { i, j })] });
    }
    shot(L.done, `a[${lo}..${hi}] is now a sorted run.`, { hl: span(lo, hi, 'visited'), ptr: { k } });
  }

  /* Lomuto partition of a[lo..hi] around its last item. Returns the pivot's final index p.
     ln holds the pseudocode lines to light (pick, look, swap, place). ex adds extra pointers. */
  function lomuto(a, lo, hi, fixed, shot, ln, ex) {
    const extra = ex || {};
    const pv = a[hi];
    const pivHl = () => Object.assign(span(lo, hi, 'active'), { [hi]: 'pivot' });
    shot(ln.pick, `Pivot is a[${hi}] = ${pv}, the last item. Items <= ${pv} will go to its left.`,
      { hl: pivHl(), ptr: Object.assign({}, extra), vars: { pivot: pv } });
    let i = lo - 1;
    for (let j = lo; j < hi; j++) {
      if (a[j] <= pv) {
        i++;
        const v = a[j];
        if (i !== j) [a[i], a[j]] = [a[j], a[i]];
        const note = i !== j
          ? `${v} is <= ${pv}, so it joins the left side. Swap it into index ${i}.`
          : `${v} is <= ${pv}, so it joins the left side. It is already at index ${i}.`;
        shot(ln.swap, note, { hl: Object.assign(pivHl(), i !== j ? { [i]: 'swap', [j]: 'swap' } : { [j]: 'compare' }), ptr: Object.assign({ i, j }, extra) });
      } else {
        shot(ln.look, `${a[j]} is greater than ${pv}, so it stays on the right side.`,
          { hl: Object.assign(pivHl(), { [j]: 'compare' }), ptr: Object.assign({ i, j }, extra) });
      }
    }
    const p = i + 1;
    if (p !== hi) [a[p], a[hi]] = [a[hi], a[p]];
    fixed[p] = 'done';
    shot(ln.place, p === hi
      ? `The pivot is already at index ${p}. Everything on its left is <= ${pv}, and everything on its right is greater.`
      : `Swap the pivot into index ${p}. Everything on its left is <= ${pv}, and everything on its right is greater.`,
    { hl: { [p]: 'done' }, ptr: Object.assign({}, extra) });
    return p;
  }

  /* ---------- merge sort, top-down ---------- */
  function topDown(arr) {
    const a = arr.slice(), n = a.length, frames = [];
    const shot = makeShot(a, frames, {});
    const L = { intro: 4, take: 5, rest: 6, done: 3 };
    shot(0, n < 2 ? 'Zero or one item: there is nothing to split.' : `Sort indices 0 to ${n - 1}. Split the row in half, sort each half the same way, then merge the halves.`, {});
    const sort = (lo, hi) => {
      if (lo >= hi) return; // one item is already sorted
      const mid = Math.floor((lo + hi) / 2);
      shot(2, `Split a[${lo}..${hi}] at the middle: the left half is ${lo} to ${mid}, the right half is ${mid + 1} to ${hi}.`, { hl: span(lo, hi, 'active') });
      sort(lo, mid);
      sort(mid + 1, hi);
      mergeRuns(a, lo, mid, hi, shot, L);
    };
    sort(0, n - 1);
    shot(7, 'Every range has been merged, so a is sorted.', { hl: span(0, n - 1, 'done') });
    return { frames, result: a };
  }

  /* ---------- merge sort, bottom-up ---------- */
  function bottomUp(arr) {
    const a = arr.slice(), n = a.length, frames = [];
    const shot = makeShot(a, frames, {});
    const L = { intro: 6, take: 7, rest: 8, done: 4 };
    shot(0, 'Start with runs of length 1. Every single item is already a sorted run.', {});
    for (let w = 1; w < n; w *= 2) {
      shot(1, `Pass: runs have length ${w}. Merge each neighbouring pair of runs into one run of length ${2 * w}.`, {});
      for (let lo = 0; lo < n; lo += 2 * w) {
        const mid = Math.min(lo + w - 1, n - 1), hi = Math.min(lo + 2 * w - 1, n - 1);
        if (mid < hi) mergeRuns(a, lo, mid, hi, shot, L);
        else shot(4, `From index ${lo} there is only one run left, so there is nothing to merge in this pass.`, { hl: span(lo, hi, 'visited') });
      }
    }
    shot(9, 'The runs now cover the whole row, so a is sorted.', { hl: span(0, n - 1, 'done') });
    return { frames, result: a };
  }

  /* ---------- quicksort, Lomuto partition ---------- */
  function quickLomuto(arr) {
    const a = arr.slice(), n = a.length, frames = [], fixed = {};
    const shot = makeShot(a, frames, fixed);
    const ln = { pick: 2, look: 4, swap: 5, place: 6 };
    shot(0, n < 2 ? 'Zero or one item: already sorted.' : `Sort indices 0 to ${n - 1}. Each step puts one pivot into its final place.`, {});
    const qs = (lo, hi) => {
      if (lo >= hi) {
        if (lo === hi) fixed[lo] = 'done';
        return;
      }
      const p = lomuto(a, lo, hi, fixed, shot, ln, {});
      qs(lo, p - 1);
      qs(p + 1, hi);
    };
    qs(0, n - 1);
    shot(8, 'Every item is in its final place, so a is sorted.', { hl: span(0, n - 1, 'done') });
    return { frames, result: a };
  }

  /* ---------- quicksort, Hoare partition ---------- */
  function quickHoare(arr) {
    const a = arr.slice(), n = a.length, frames = [];
    const shot = makeShot(a, frames, {});
    shot(0, n < 2 ? 'Zero or one item: already sorted.' : `Sort indices 0 to ${n - 1}. Two pointers scan toward each other and swap items that are on the wrong side.`, {});
    const qs = (lo, hi) => {
      if (lo >= hi) return;
      const mid = Math.floor((lo + hi) / 2), pv = a[mid], vars = { pivot: pv };
      shot(2, `Pivot is the middle item, a[${mid}] = ${pv}. The left pointer starts left of the range and the right pointer starts right of it.`,
        { hl: span(lo, hi, 'active'), vars });
      let i = lo - 1, j = hi + 1, p = lo;
      for (;;) {
        let go;
        do {
          i++;
          go = a[i] < pv;
          shot(4, go
            ? `a[${i}] = ${a[i]} is less than ${pv}, so the left pointer keeps moving right.`
            : `a[${i}] = ${a[i]} is not less than ${pv}, so the left pointer stops here.`,
          { hl: Object.assign(span(lo, hi, 'active'), { [i]: 'compare' }), ptr: { i, j }, vars });
        } while (go);
        do {
          j--;
          go = a[j] > pv;
          shot(5, go
            ? `a[${j}] = ${a[j]} is greater than ${pv}, so the right pointer keeps moving left.`
            : `a[${j}] = ${a[j]} is not greater than ${pv}, so the right pointer stops here.`,
          { hl: Object.assign(span(lo, hi, 'active'), { [j]: 'compare' }), ptr: { i, j }, vars });
        } while (go);
        if (i >= j) {
          p = j;
          shot(6, `The pointers have met or crossed (i = ${i}, j = ${j}), so the split is after index ${p}.`,
            { hl: span(lo, hi, 'active'), ptr: { i, j }, vars });
          break;
        }
        [a[i], a[j]] = [a[j], a[i]];
        shot(7, `Swap a[${i}] and a[${j}]. The small item moves left and the big item moves right.`,
          { hl: Object.assign(span(lo, hi, 'active'), { [i]: 'swap', [j]: 'swap' }), ptr: { i, j }, vars });
      }
      qs(lo, p);
      qs(p + 1, hi);
    };
    qs(0, n - 1);
    shot(9, 'The ranges are all sorted, so a is sorted.', { hl: span(0, n - 1, 'done') });
    return { frames, result: a };
  }

  /* ---------- quicksort, three-way (Dutch national flag) ---------- */
  function quick3Way(arr) {
    const a = arr.slice(), n = a.length, frames = [], fixed = {};
    const shot = makeShot(a, frames, fixed);
    shot(0, n < 2 ? 'Zero or one item: already sorted.' : `Sort indices 0 to ${n - 1}. Split each range into three bands: less than the pivot value, equal to it, and greater than it.`, {});
    const qs = (lo, hi) => {
      if (lo >= hi) {
        if (lo === hi) fixed[lo] = 'done';
        return;
      }
      const v = a[lo];
      let lt = lo, i = lo, gt = hi;
      const bands = () => {
        const h = {};
        for (let x = lo; x <= hi; x++) {
          if (x < lt) h[x] = 'low';
          else if (x < i) h[x] = 'pivot';
          else if (x > gt) h[x] = 'high';
        }
        return h;
      };
      shot(2, `Pivot value v = a[${lo}] = ${v}. The bands are empty at first: low (< ${v}), equal (= ${v}) and high (> ${v}).`,
        { hl: bands(), ptr: { lt, i, gt }, vars: { v } });
      while (i <= gt) {
        if (a[i] < v) {
          const vv = a[i];
          [a[lt], a[i]] = [a[i], a[lt]];
          lt++;
          i++;
          shot(5, `${vv} is less than ${v}, so it joins the low band. Swap it to position ${lt - 1}, then move lt and i on.`,
            { hl: bands(), ptr: { lt, i, gt }, vars: { v } });
        } else if (a[i] > v) {
          const vv = a[i];
          [a[i], a[gt]] = [a[gt], a[i]];
          gt--;
          shot(6, `${vv} is greater than ${v}, so it joins the high band. Swap it with the item at position ${gt + 1}. i stays put, because the new item there has not been examined.`,
            { hl: bands(), ptr: { lt, i, gt }, vars: { v } });
        } else {
          const vv = a[i];
          i++;
          shot(7, `${vv} equals ${v}, so it joins the equal band. Move i on.`,
            { hl: bands(), ptr: { lt, i, gt }, vars: { v } });
        }
      }
      for (let x = lt; x <= gt; x++) fixed[x] = 'done';
      shot(8, `The equal band a[${lt}..${gt}] is in its final place. Now sort the low band and the high band.`,
        { hl: bands(), ptr: { lt, i, gt }, vars: { v } });
      qs(lo, lt - 1);
      qs(gt + 1, hi);
    };
    qs(0, n - 1);
    shot(9, 'Every band is sorted, so a is sorted.', { hl: span(0, n - 1, 'done') });
    return { frames, result: a };
  }

  /* ---------- heap sort ---------- */
  function heapSort(arr) {
    const a = arr.slice(), n = a.length, frames = [], fixed = {};
    let size = n;
    const base = makeShot(a, frames, fixed);
    const shot = (line, note, o) => {
      const x = o || {};
      base(line, note, Object.assign({}, x, { also: [heapTree(a, size, x.hl)] }));
    };
    shot(0, n < 2 ? 'Zero or one item: already sorted.' : `Sort ${n} items with a max-heap. Once the heap is built, its largest item is at the top, index 0.`, {});
    const sift = (start) => {
      let i = start;
      for (;;) {
        const l = 2 * i + 1, r = 2 * i + 2;
        let big = i;
        if (l < size && a[l] > a[big]) big = l;
        if (r < size && a[r] > a[big]) big = r;
        const hl = { [i]: 'current' };
        if (l < size) hl[l] = 'compare';
        if (r < size) hl[r] = 'compare';
        const kids = [l, r].filter((c) => c < size).map((c) => `${a[c]} at index ${c}`).join(' and ') || 'no children';
        shot(7, `Node ${i} holds ${a[i]}. Its children: ${kids}. The largest of the three is at index ${big}.`, { hl });
        if (big === i) {
          shot(8, `${a[i]} is at least as large as its children, so the heap is fixed from here down.`, { hl });
          return;
        }
        const vi = a[i], vb = a[big];
        [a[i], a[big]] = [a[big], a[i]];
        shot(8, `${vb} is larger, so swap it up to index ${i}. ${vi} sinks to index ${big}.`, { hl: { [i]: 'swap', [big]: 'swap' } });
        i = big;
      }
    };
    for (let i = Math.floor(n / 2) - 1; i >= 0; i--) {
      shot(2, `Build the heap: sift node ${i} down (swap it with its larger child until no child is larger), so the subtree below it becomes a heap.`, { hl: { [i]: 'current' } });
      sift(i);
    }
    for (let end = n - 1; end >= 1; end--) {
      const top = a[0];
      [a[0], a[end]] = [a[end], a[0]];
      fixed[end] = 'done';
      size = end;
      shot(4, `${top} is the largest item left, so swap it with a[${end}] to put it in its final place.`, { hl: { [0]: 'swap' } });
      sift(0);
    }
    if (n > 0) fixed[0] = 'done';
    size = 0;
    shot(9, 'Every item is in its final place, so a is sorted.', { hl: span(0, n - 1, 'done') });
    return { frames, result: a };
  }

  /* ---------- counting sort ---------- */
  function countingSort(arr) {
    const a = arr.slice(), n = a.length, frames = [];
    const out = Array(n).fill(null);
    const k = n ? Math.max(...a) : 0;
    const cnt = Array(k + 1).fill(0);
    const shot = (line, note, o) => {
      const x = o || {};
      frames.push({
        line,
        note,
        rows: [
          row('Input', a, x.hl, x.ptr),
          row('Count (index = value)', cnt, x.cHl, {}),
          row('Output', out, x.oHl, {}),
        ],
      });
    };
    shot(0, n ? `The largest value is k = ${k}, so make ${k + 1} counters, one for each possible value.` : 'Nothing to sort: the empty row is already sorted.', {});
    for (let i = 0; i < n; i++) {
      const v = a[i];
      cnt[v]++;
      shot(2, `a[${i}] = ${v}: add one to counter ${v}. It now holds ${cnt[v]}.`, { hl: { [i]: 'compare' }, ptr: { i }, cHl: { [v]: 'active' } });
    }
    for (let v = 1; v <= k; v++) {
      cnt[v] += cnt[v - 1];
      shot(3, `Counter ${v} adds the counter before it. Now it counts every item with value ${v} or less: ${cnt[v]} in all.`, { cHl: { [v]: 'active' } });
    }
    for (let i = n - 1; i >= 0; i--) {
      const v = a[i];
      cnt[v]--;
      out[cnt[v]] = v;
      shot(5, `a[${i}] = ${v} goes to output position ${cnt[v]}. Working right to left keeps equal values in their original order.`,
        { hl: { [i]: 'compare' }, ptr: { i }, cHl: { [v]: 'active' }, oHl: { [cnt[v]]: 'swap' } });
    }
    shot(6, 'Every item has been placed, so the output is sorted.', { oHl: span(0, n - 1, 'done') });
    return { frames, result: out };
  }

  /* ---------- radix sort, least significant digit first ---------- */
  function radixSort(arr) {
    let a = arr.slice(), n = a.length;
    const frames = [];
    let cnt = Array(10).fill(0), out = Array(n).fill(null);
    const digits = n ? String(Math.max(...a)).length : 1;
    const dig = (x, d) => Math.floor(x / Math.pow(10, d)) % 10;
    const shot = (line, note, o) => {
      const x = o || {};
      frames.push({
        line,
        note,
        rows: [
          row('Array', a, x.hl, x.ptr),
          row('Counter (index = digit)', cnt, x.cHl, {}),
          row('Output', out, x.oHl, {}),
        ],
      });
    };
    shot(0, n ? `The largest value has ${digits} digit${digits === 1 ? '' : 's'}, so the row is sorted ${digits} time${digits === 1 ? '' : 's'}, one digit each time.` : 'Nothing to sort.', {});
    for (let d = 0; d < digits; d++) {
      const name = ['ones', 'tens', 'hundreds'][d] || `10^${d}`;
      cnt = Array(10).fill(0);
      out = Array(n).fill(null);
      shot(2, `Pass ${d + 1}: sort by the ${name} digit with a stable counting sort.`, {});
      for (let i = 0; i < n; i++) {
        const g = dig(a[i], d);
        cnt[g]++;
        shot(4, `The ${name} digit of ${a[i]} is ${g}: add one to counter ${g}.`, { hl: { [i]: 'compare' }, ptr: { i }, cHl: { [g]: 'active' } });
      }
      for (let g = 1; g < 10; g++) cnt[g] += cnt[g - 1];
      shot(4, 'Running totals: each counter now holds how many items have a digit up to its own index. Next, place the items from right to left.', {});
      for (let i = n - 1; i >= 0; i--) {
        const g = dig(a[i], d);
        cnt[g]--;
        out[cnt[g]] = a[i];
        shot(4, `${a[i]} has digit ${g}, so it goes to output position ${cnt[g]}. Right to left keeps items with equal digits in order.`,
          { hl: { [i]: 'compare' }, ptr: { i }, cHl: { [g]: 'active' }, oHl: { [cnt[g]]: 'swap' } });
      }
      a = out.slice();
      shot(5, `Pass ${d + 1} is done. The row is sorted on its last ${d + 1} digit${d ? 's' : ''}.`, {});
    }
    shot(6, 'Every digit has been used, so the row is sorted.', { hl: span(0, n - 1, 'done') });
    return { frames, result: a };
  }

  /* ---------- bucket sort (10 buckets for the values 0 to 99) ---------- */
  function bucketSort(arr) {
    const a = arr.slice(), n = a.length, frames = [];
    const B = Array.from({ length: 10 }, () => []);
    let out = [];
    const shot = (line, note, o) => {
      const x = o || {};
      const rows = [row('Input', a, x.hl, x.ptr)];
      B.forEach((b, t) => rows.push(row(`Bucket ${t} (${t * 10} to ${t * 10 + 9})`, b, x.bk === t ? x.bhl : {}, {})));
      rows.push(row('Output', out, x.oHl, {}));
      frames.push({ line, note, rows });
    };
    shot(0, n ? 'Ten empty buckets. Bucket b will hold the values from b * 10 to b * 10 + 9.' : 'Nothing to sort.', {});
    for (let i = 0; i < n; i++) {
      const t = Math.floor(a[i] / 10);
      B[t].push(a[i]);
      shot(1, `${a[i]} goes to bucket ${t}, because ${t * 10} <= ${a[i]} <= ${t * 10 + 9}.`,
        { hl: { [i]: 'compare' }, ptr: { i }, bk: t, bhl: { [B[t].length - 1]: 'swap' } });
    }
    for (let t = 0; t < 10; t++) {
      const b = B[t];
      if (b.length < 2) continue;
      shot(2, `Bucket ${t} has ${b.length} items. Sort it with insertion sort.`, { bk: t, bhl: {} });
      for (let s = 1; s < b.length; s++) {
        const key = b[s];
        let j = s - 1;
        while (j >= 0 && b[j] > key) {
          const moved = b[j];
          b[j + 1] = b[j];
          j--;
          shot(3, `${moved} is greater than ${key}, so shift ${moved} one place right to make room. ${key} is held aside.`,
            { bk: t, bhl: { [j + 2]: 'swap', [s]: 'current' } });
        }
        b[j + 1] = key;
        const note = j + 1 === s
          ? `${key} is not smaller than the item before it, so it stays where it is.`
          : `${key} stops here: the items before it are all <= ${key}.`;
        shot(3, note, { bk: t, bhl: { [j + 1]: 'current' } });
      }
    }
    for (let t = 0; t < 10; t++) {
      if (!B[t].length) continue;
      out = out.concat(B[t]);
      shot(4, `Append bucket ${t} to the output: its ${B[t].length} sorted item${B[t].length === 1 ? '' : 's'} go at the end.`,
        { bk: t, bhl: span(0, B[t].length - 1, 'done') });
    }
    shot(5, 'All buckets are appended in order, so the output is sorted.', { oHl: span(0, out.length - 1, 'done') });
    return { frames, result: out };
  }

  /* ---------- quickselect ---------- */
  function quickselect(input) {
    const a = input.arr.slice(), n = a.length, k = input.k, frames = [], fixed = {};
    const shot = makeShot(a, frames, fixed);
    shot(0, `Find the item that would be number ${k} if the row were sorted (counting from 1).`, {});
    if (k > n) {
      shot(1, `The row has only ${n} item${n === 1 ? '' : 's'}, so there is no number ${k}. The answer is null.`, {});
      return { frames, result: null };
    }
    const target = k - 1;
    let lo = 0, hi = n - 1;
    while (lo < hi) {
      shot(3, `Search the range a[${lo}..${hi}] for index ${target}.`, { hl: span(lo, hi, 'active'), ptr: { target } });
      const p = lomuto(a, lo, hi, fixed, shot, { pick: 4, look: 4, swap: 4, place: 4 }, { target });
      if (p === target) {
        shot(5, `The pivot landed at index ${p}, which is the target, so ${a[p]} is the answer.`, { hl: { [p]: 'found' }, ptr: { target } });
        break;
      }
      if (target < p) {
        shot(5, `The target ${target} is left of ${p}, so search only a[${lo}..${p - 1}].`, { ptr: { target } });
        hi = p - 1;
      } else {
        shot(5, `The target ${target} is right of ${p}, so search only a[${p + 1}..${hi}].`, { ptr: { target } });
        lo = p + 1;
      }
    }
    const answer = a[target];
    shot(6, `Item number ${k} from the smallest is ${answer}, at index ${target} of the sorted row.`, { hl: { [target]: 'found' }, ptr: { target } });
    return { frames, result: answer };
  }

  /* ---------- k-way merge of sorted runs ---------- */
  // "1 4 9 | 2 3 8" -> [[1,4,9],[2,3,8]]; empty segments are skipped. Returns the runs or a message.
  function parseRuns(text) {
    const segs = String(text).split('|').map((s) => s.trim()).filter(Boolean);
    const runs = [];
    for (let r = 0; r < segs.length; r++) {
      const toks = segs[r].split(/[\s,]+/).filter(Boolean);
      if (toks.some((t) => !/^-?\d+$/.test(t))) return { bad: `Run ${runs.length} has a value that is not a whole number.` };
      const nums = toks.map(Number);
      for (let i = 1; i < nums.length; i++) {
        if (nums[i] < nums[i - 1]) return { bad: `Run ${runs.length} is not in ascending order (${nums[i - 1]} then ${nums[i]}), so the merge cannot start.` };
      }
      runs.push(nums);
    }
    return { runs };
  }
  function kWayMerge(text) {
    const frames = [];
    const parsed = parseRuns(text);
    const runs = parsed.runs || [];
    const out = [], heap = [], pos = runs.map(() => 0);
    const less = (x, y) => x.v < y.v || (x.v === y.v && x.r < y.r);
    const push = (e) => {
      heap.push(e);
      let i = heap.length - 1;
      while (i > 0) {
        const p = (i - 1) >> 1;
        if (!less(heap[i], heap[p])) break;
        [heap[i], heap[p]] = [heap[p], heap[i]];
        i = p;
      }
    };
    const pop = () => {
      const top = heap[0], last = heap.pop();
      if (heap.length) {
        heap[0] = last;
        let i = 0;
        for (;;) {
          const l = 2 * i + 1, r = 2 * i + 2;
          let m = i;
          if (l < heap.length && less(heap[l], heap[m])) m = l;
          if (r < heap.length && less(heap[r], heap[m])) m = r;
          if (m === i) break;
          [heap[i], heap[m]] = [heap[m], heap[i]];
          i = m;
        }
      }
      return top;
    };
    const view = (line, note, hl) => {
      const rows = runs.map((R, r) => {
        const h = {};
        for (let x = 0; x < pos[r]; x++) h[x] = 'visited';
        if (pos[r] < R.length) h[pos[r]] = 'frontier';
        return row(`Run ${r}`, R, h, { head: pos[r] });
      });
      rows.push(row('Output', out, hl || {}, {}));
      frames.push({
        line,
        note,
        rows,
        side: [{ label: 'Min-heap of heads (top first)', items: heap.map((e) => `${e.v} from run ${e.r}`) }],
      });
    };
    view(0, 'Each run is a sorted list. Merge them by always taking the smallest head.', {});
    if (parsed.bad) {
      view(0, `${parsed.bad} The answer is null.`, {});
      return { frames, result: null };
    }
    runs.forEach((R, r) => { if (R.length) push({ v: R[0], r }); });
    view(2, 'Put the first item of every non-empty run into a min-heap, which keeps the smallest on top.', {});
    while (heap.length) {
      const top = pop();
      out.push(top.v);
      pos[top.r]++;
      view(4, `Pop the smallest head, ${top.v} from run ${top.r}, and write it to the output.`, { [out.length - 1]: 'done' });
      if (pos[top.r] < runs[top.r].length) {
        const nx = runs[top.r][pos[top.r]];
        push({ v: nx, r: top.r });
        view(5, `Run ${top.r} has another item, ${nx}, so push it into the heap.`, { [out.length - 1]: 'done' });
      }
    }
    view(6, 'Every run is used up, so the output holds all items in ascending order.', span(0, out.length - 1, 'done'));
    return { frames, result: out };
  }

  /* ---------- the catalogue entries ---------- */
  A.add({
    id: 'merge-sort', name: 'Merge sort (top-down)', domain: 'dsa', skill: 'dsa.sorting', view: 'array', family: 'Merge sorting',
    summary: 'Split the row in half, sort each half the same way, then merge the two sorted halves. Splitting stops when a piece holds one item, because one item is already sorted. Merging two sorted halves takes one walk through both: compare the two front items, take the smaller, and repeat. Merge sort is stable, so equal items keep their order, and it takes about n log n steps in every case. It needs a buffer as big as the row.',
    complexity: [['Time, all cases', 'O(n log n)'], ['Extra space', 'O(n) for the buffer'], ['Stable', 'yes']],
    code: [
      'sort(lo, hi): sorts the inclusive range a[lo..hi]',
      '  if lo >= hi: return   // one item is already sorted',
      '  mid = floor((lo + hi) / 2); sort(lo, mid); sort(mid + 1, hi)',
      '  merge(lo, mid, hi)',
      '  copy a[lo..hi] to a buffer; i = lo, j = mid + 1, k = lo',
      '  while both halves have items: write the smaller front item to a[k] (ties go left)',
      '  then copy the rest of the left half; the rest of the right half is already in place',
      'done: a is sorted',
    ],
    inputs: [{ key: 'arr', label: 'Numbers to sort', type: 'numbers', default: '5 1 4 2 8 3', max: 12, lo: -20, hi: 99, int: true }],
    presets: [{ label: 'Reversed', values: { arr: '9 8 7 6 5 4 3 2' } }, { label: 'With duplicates', values: { arr: '3 1 3 2 1' } }],
    legend: { active: 'range being merged', compare: 'compared', swap: 'just written', visited: 'sorted run', done: 'in final place' },
    run({ arr }) { return topDown(arr); },
    gen(r) { return { arr: H.ints(r, Math.floor(r() * 12), -20, 99) }; },
    tests: [
      { input: { arr: [5, 1, 4, 2, 8] }, expect: [1, 2, 4, 5, 8] },
      { input: { arr: [] }, expect: [] },
      { input: { arr: [7] }, expect: [7] },
      { input: { arr: [2, 2, 1] }, expect: [1, 2, 2] },
      { input: { arr: [0, -3, 2] }, expect: [-3, 0, 2] },
    ],
  });

  A.add({
    id: 'merge-sort-bottom-up', name: 'Merge sort (bottom-up)', domain: 'dsa', skill: 'dsa.sorting', view: 'array', family: 'Merge sorting',
    summary: 'Merge sort without recursion. Start with runs of length 1, which are already sorted. Merge each neighbouring pair into a run of length 2, then each pair of those into runs of length 4, and so on, doubling the run length each pass, until one run covers the whole row. A run with no partner at the end of a pass is left alone for that pass. The result matches top-down merge sort, and the work is about n log n steps in every case.',
    complexity: [['Time, all cases', 'O(n log n)'], ['Extra space', 'O(n) for the buffer'], ['Stable', 'yes']],
    code: [
      'width = 1   // every single item is a sorted run',
      'while width < n:',
      '  for each pair of neighbouring runs starting at lo:',
      '    mid = min(lo + width - 1, n - 1); hi = min(lo + 2 * width - 1, n - 1)',
      '    if mid < hi: merge(lo, mid, hi)   // no right run: nothing to merge',
      '  width = 2 * width',
      '  merge: copy a[lo..hi] to a buffer; i = lo, j = mid + 1, k = lo',
      '    while both runs have items: write the smaller front item to a[k] (ties go left)',
      '    then copy the rest of the left run; the rest of the right run is already in place',
      'done: a is sorted',
    ],
    inputs: [{ key: 'arr', label: 'Numbers to sort', type: 'numbers', default: '5 1 4 2 8 3 7', max: 12, lo: -20, hi: 99, int: true }],
    presets: [{ label: 'Power of two', values: { arr: '8 7 6 5 4 3 2 1' } }, { label: 'One item left over', values: { arr: '4 2 9 1 7' } }],
    legend: { active: 'range being merged', compare: 'compared', swap: 'just written', visited: 'sorted run', done: 'in final place' },
    run({ arr }) { return bottomUp(arr); },
    gen(r) { return { arr: H.ints(r, Math.floor(r() * 12), -20, 99) }; },
    tests: [
      { input: { arr: [5, 1, 4, 2, 8] }, expect: [1, 2, 4, 5, 8] },
      { input: { arr: [5, 1, 4, 2, 8, 3, 7] }, expect: [1, 2, 3, 4, 5, 7, 8] },
      { input: { arr: [] }, expect: [] },
      { input: { arr: [7] }, expect: [7] },
      { input: { arr: [2, 2, 1] }, expect: [1, 2, 2] },
    ],
  });

  A.add({
    id: 'quicksort-lomuto', name: 'Quicksort (Lomuto partition)', domain: 'dsa', skill: 'dsa.sorting', view: 'array', family: 'Quicksort',
    summary: 'Pick a pivot, here the last item of the range. Walk the range once, moving every item that is less than or equal to the pivot to the left side. Then swap the pivot into the gap between the two sides. The pivot is now in its final place, so the two sides can be sorted the same way. Quicksort is fast in practice, but with a bad pivot it is slow: on a row that is already sorted, this pivot choice takes about n squared steps.',
    complexity: [['Time, average', 'O(n log n)'], ['Time, worst (sorted input, last item as pivot)', 'O(n²)'], ['Extra space', 'O(log n) for the recursion, on average'], ['Stable', 'no']],
    code: [
      'quicksort(lo, hi): sorts the inclusive range a[lo..hi]',
      '  if lo >= hi: return   // zero or one item is sorted',
      '  pivot = a[hi]   // the last item is the pivot',
      '  i = lo - 1   // i = last index known to hold an item <= pivot',
      '  for j from lo to hi - 1: if a[j] > pivot, leave it on the right',
      '    else: i = i + 1; swap a[i] and a[j]   // a[j] joins the left side',
      '  swap a[i + 1] and a[hi]   // the pivot is now in its final place p = i + 1',
      '  quicksort(lo, p - 1); quicksort(p + 1, hi)',
      'done: a is sorted',
    ],
    inputs: [{ key: 'arr', label: 'Numbers to sort', type: 'numbers', default: '5 1 4 2 8 3', max: 12, lo: -20, hi: 99, int: true }],
    presets: [{ label: 'Sorted row (worst case for this pivot)', values: { arr: '1 2 3 4 5 6' } }, { label: 'With duplicates', values: { arr: '3 1 3 2 1' } }],
    legend: { active: 'range being partitioned', pivot: 'pivot', compare: 'compared', swap: 'swapped', done: 'in final place' },
    run({ arr }) { return quickLomuto(arr); },
    gen(r) { return { arr: H.ints(r, Math.floor(r() * 12), -20, 99) }; },
    tests: [
      { input: { arr: [3, 1, 2] }, expect: [1, 2, 3] },
      { input: { arr: [] }, expect: [] },
      { input: { arr: [4, 4, 4] }, expect: [4, 4, 4] },
      { input: { arr: [9, -1, 0, 5] }, expect: [-1, 0, 5, 9] },
    ],
  });

  A.add({
    id: 'quicksort-hoare', name: 'Quicksort (Hoare partition)', domain: 'dsa', skill: 'dsa.sorting', view: 'array', family: 'Quicksort',
    summary: 'Quicksort with Hoare’s partition. The pivot is the middle item. A left pointer starts at the left end and moves right until it reaches an item that is not less than the pivot. A right pointer starts at the right end and moves left until it reaches an item that is not greater than the pivot. Swap the two stopped items and continue. When the pointers meet or cross, the split falls after the right pointer\'s index. Equal items stop both pointers, so repeated values are shared between the two sides instead of all landing on one side.',
    complexity: [['Time, average', 'O(n log n)'], ['Time, worst', 'O(n²)'], ['Extra space', 'O(log n) for the recursion, on average'], ['Stable', 'no']],
    code: [
      'quicksort(lo, hi): sorts the inclusive range a[lo..hi]',
      '  if lo >= hi: return',
      '  pivot = a[mid] where mid = floor((lo + hi) / 2)',
      '  i = lo - 1;  j = hi + 1',
      '  repeat: do i = i + 1 while a[i] < pivot',
      '          do j = j - 1 while a[j] > pivot',
      '          if i >= j: p = j; stop   // split after index j',
      '          swap a[i] and a[j]',
      '  quicksort(lo, p); quicksort(p + 1, hi)',
      'done: a is sorted',
    ],
    inputs: [{ key: 'arr', label: 'Numbers to sort', type: 'numbers', default: '5 1 4 2 8 3', max: 12, lo: -20, hi: 99, int: true }],
    presets: [{ label: 'Sorted row', values: { arr: '1 2 3 4 5 6' } }, { label: 'Many equal items', values: { arr: '2 2 2 1' } }],
    legend: { active: 'range being partitioned', compare: 'pointer is checking', swap: 'swapped', done: 'in final place' },
    run({ arr }) { return quickHoare(arr); },
    gen(r) { return { arr: H.ints(r, Math.floor(r() * 12), -20, 99) }; },
    tests: [
      { input: { arr: [3, 1, 2] }, expect: [1, 2, 3] },
      { input: { arr: [] }, expect: [] },
      { input: { arr: [4, 4, 4] }, expect: [4, 4, 4] },
      { input: { arr: [9, -1, 0, 5] }, expect: [-1, 0, 5, 9] },
    ],
  });

  A.add({
    id: 'quicksort-3way', name: 'Three-way quicksort (Dutch national flag)', domain: 'dsa', skill: 'dsa.sorting', view: 'array', family: 'Quicksort',
    summary: 'Quicksort that splits each range into three bands instead of two: items less than the pivot value, items equal to it, and items greater than it. One pass moves every item into its band, using three pointers. The equal band is already in its final place, so it is never sorted again. This is the right choice when a row has many repeated values. Lomuto quicksort slows to quadratic time on such rows, because every item equal to the pivot lands on one side.',
    complexity: [['Time, average', 'O(n log n)'], ['Time, many equal items', 'O(n log k), where k is the number of distinct values'], ['Time, worst', 'O(n²)'], ['Stable', 'no']],
    code: [
      'quicksort3(lo, hi): sorts the inclusive range a[lo..hi]',
      '  if lo >= hi: return',
      '  v = a[lo]   // the first item is the pivot value',
      '  lt = lo;  i = lo;  gt = hi',
      '  while i <= gt:   // low band < v, equal band = v, high band > v',
      '    if a[i] < v: swap a[lt] and a[i]; lt++; i++',
      '    else if a[i] > v: swap a[i] and a[gt]; gt--',
      '    else: i++   // equal to v',
      '  quicksort3(lo, lt - 1); quicksort3(gt + 1, hi)   // a[lt..gt] is final',
      'done: a is sorted',
    ],
    inputs: [{ key: 'arr', label: 'Numbers to sort', type: 'numbers', default: '4 2 4 1 3 2', max: 12, lo: -20, hi: 99, int: true }],
    presets: [{ label: 'Many duplicates', values: { arr: '3 1 3 3 2 1 3' } }, { label: 'All equal', values: { arr: '5 5 5 5' } }],
    legend: { active: 'range being partitioned', low: 'less than pivot value', pivot: 'equal to pivot value', high: 'greater than pivot value', compare: 'compared', swap: 'swapped', done: 'in final place' },
    run({ arr }) { return quick3Way(arr); },
    gen(r) { return { arr: H.ints(r, Math.floor(r() * 12), -20, 99) }; },
    tests: [
      { input: { arr: [3, 1, 3, 2, 1] }, expect: [1, 1, 2, 3, 3] },
      { input: { arr: [] }, expect: [] },
      { input: { arr: [7] }, expect: [7] },
      { input: { arr: [2, 2, 2] }, expect: [2, 2, 2] },
    ],
  });

  A.add({
    id: 'heap-sort', name: 'Heap sort', domain: 'dsa', skill: 'dsa.sorting', view: 'array', family: 'Heap',
    summary: 'Turn the row into a max-heap: a binary tree in which every parent is at least as large as its children, stored in the array with no pointers. The largest item is then at the top. Repeatedly swap the top to the end of the unsorted part, shrink the heap by one, and sift the new top down into its place. Sifting down means swapping an item with its larger child until no child is larger. Heap sort takes about n log n steps in every case and uses no extra memory, but it is not stable, so equal items can change order.',
    complexity: [['Time, all cases', 'O(n log n)'], ['Extra space', 'O(1)'], ['Stable', 'no']],
    code: [
      'heap_sort(a): n = length of a',
      '  build a max-heap: the largest item must sit at the top',
      '  for i from floor(n / 2) - 1 down to 0: sift_down(i, n)',
      '  for end from n - 1 down to 1:',
      '    swap a[0] and a[end]   // the largest item goes to its final place',
      '    sift_down(0, end)   // the heap now covers a[0..end-1]',
      'sift_down(i, size): repeat',
      '  big = i; if the left child 2i+1 or the right child 2i+2 (below size) is larger, big = that child',
      '  if big == i: stop; else swap a[i] and a[big], then i = big',
      'done: a is sorted',
    ],
    inputs: [{ key: 'arr', label: 'Numbers to sort', type: 'numbers', default: '5 1 4 2 8 3', max: 12, lo: -20, hi: 99, int: true }],
    presets: [{ label: 'Reversed', values: { arr: '9 8 7 6 5 4' } }, { label: 'With duplicates', values: { arr: '3 1 3 2 1' } }],
    legend: { current: 'node being sifted', compare: 'child compared', swap: 'swapped', done: 'sorted tail' },
    run({ arr }) { return heapSort(arr); },
    gen(r) { return { arr: H.ints(r, Math.floor(r() * 12), -20, 99) }; },
    tests: [
      { input: { arr: [5, 1, 4, 2, 8] }, expect: [1, 2, 4, 5, 8] },
      { input: { arr: [] }, expect: [] },
      { input: { arr: [7] }, expect: [7] },
      { input: { arr: [0, -1, -2] }, expect: [-2, -1, 0] },
    ],
  });

  A.add({
    id: 'counting-sort', name: 'Counting sort', domain: 'dsa', skill: 'dsa.sorting', view: 'array', family: 'Non-comparison sorting',
    summary: 'Counting sort does not compare items at all. For whole numbers from 0 to k, count how many times each value appears. Then turn the counts into running totals. The total for a value counts the items that are that value or smaller, so it marks the last output slot for that value, counting from 1. Walk the input from right to left and place each item at its position. The work is about n plus k steps, so it is fast when the values lie in a small range. It needs k + 1 counters, and it is stable.',
    complexity: [['Time', 'O(n + k), where k is the largest value'], ['Extra space', 'O(n + k)'], ['Stable', 'yes']],
    code: [
      'counting_sort(a): whole numbers from 0 to k',
      '  k = the largest value; count = k + 1 counters, all 0',
      '  for each item a[i]: count[a[i]] += 1',
      '  for v from 1 to k: count[v] += count[v - 1]   // now count[v] = how many items are <= v',
      '  for i from n - 1 down to 0:   // right to left keeps equal items in order',
      '    v = a[i]; count[v] -= 1; out[count[v]] = v',
      'done: out is sorted',
    ],
    inputs: [{ key: 'arr', label: 'Whole numbers from 0 to 20', type: 'numbers', default: '4 1 3 1 0 3 2', max: 12, lo: 0, hi: 20, int: true }],
    presets: [{ label: 'Repeats', values: { arr: '3 0 2 3 1 0' } }, { label: 'Empty row', values: { arr: '' } }],
    legend: { compare: 'item being read', active: 'counter being changed', swap: 'written to output', done: 'final output' },
    run({ arr }) { return countingSort(arr); },
    gen(r) { return { arr: H.ints(r, Math.floor(r() * 12), 0, 20) }; },
    tests: [
      { input: { arr: [3, 0, 2, 3, 1, 0] }, expect: [0, 0, 1, 2, 3, 3] },
      { input: { arr: [] }, expect: [] },
      { input: { arr: [5] }, expect: [5] },
      { input: { arr: [2, 2, 0] }, expect: [0, 2, 2] },
    ],
  });

  A.add({
    id: 'radix-sort-lsd', name: 'Radix sort (LSD, base 10)', domain: 'dsa', skill: 'dsa.sorting', view: 'array', family: 'Non-comparison sorting',
    summary: 'Sort whole numbers one decimal digit at a time, starting with the ones digit. Each pass is a stable counting sort on one digit, so items with the same digit keep the order they had before the pass. After the pass for the most significant digit, the row is in full order. The total work is about d times (n + 10) steps for d digits, so it suits whole numbers of a bounded size.',
    complexity: [['Time', 'O(d × (n + 10)), where d is the number of digits'], ['Extra space', 'O(n + 10)'], ['Stable', 'yes']],
    code: [
      'radix_sort(a): whole numbers, sorted one decimal digit at a time',
      '  passes = number of digits in the largest value (at least 1)',
      '  for d from 0 to passes - 1:   // d = 0 is the ones digit',
      '    digit(x) = floor(x / 10^d) mod 10',
      '    stable counting sort of a by digit(x): count, running totals, place right to left',
      '  end of pass d: the row is sorted on digits 0 to d',
      'done: a is sorted',
    ],
    inputs: [{ key: 'arr', label: 'Whole numbers from 0 to 999', type: 'numbers', default: '170 45 75 90 802 24 2 66', max: 12, lo: 0, hi: 999, int: true }],
    presets: [{ label: 'Mixed lengths', values: { arr: '5 100 20 9 999' } }, { label: 'Zeros', values: { arr: '0 0 10 0' } }],
    legend: { compare: 'item being read', active: 'counter being changed', swap: 'written to output', done: 'sorted' },
    run({ arr }) { return radixSort(arr); },
    gen(r) { return { arr: H.ints(r, Math.floor(r() * 12), 0, 999) }; },
    tests: [
      { input: { arr: [170, 45, 75, 90, 802, 24, 2, 66] }, expect: [2, 24, 45, 66, 75, 90, 170, 802] },
      { input: { arr: [10, 9] }, expect: [9, 10] },
      { input: { arr: [] }, expect: [] },
      { input: { arr: [0] }, expect: [0] },
    ],
  });

  A.add({
    id: 'bucket-sort', name: 'Bucket sort', domain: 'dsa', skill: 'dsa.sorting', view: 'array', family: 'Non-comparison sorting',
    summary: 'Split the values into buckets by range. Here there are ten buckets for the values 0 to 99: bucket b holds the values from b times 10 to b times 10 plus 9. Put each item into its bucket, sort each bucket by insertion, then join the buckets in order. The bucket count is fixed at ten, so with many items each bucket is long and insertion sort on it is slow. With evenly spread values each bucket holds about n / 10 items, and the shifts add up to about n² / 40. The textbook version uses about n buckets, which keeps each bucket short and gives about linear work.',
    complexity: [['Time, evenly spread values, ten fixed buckets', 'about n² / 40 shifts on average (insertion sort inside each bucket)'], ['Time, textbook version with about n buckets', 'O(n) on average'], ['Time, worst (all items in one bucket)', 'O(n²)'], ['Extra space', 'O(n + 10)'], ['Stable', 'yes (insertion sort inside buckets)']],
    code: [
      'bucket_sort(a): whole numbers from 0 to 99, with 10 buckets',
      '  for each x in a: put x at the end of bucket floor(x / 10)',
      '  for each bucket with 2 or more items: insertion sort it',
      '    move each larger item one place right until the key fits, then place the key',
      '  append buckets 0, 1, ..., 9 to the output, in order',
      'done: output is sorted',
    ],
    inputs: [{ key: 'arr', label: 'Whole numbers from 0 to 99', type: 'numbers', default: '23 5 47 12 5 99 61', max: 12, lo: 0, hi: 99, int: true }],
    presets: [{ label: 'Spread out', values: { arr: '99 0 50 42 7' } }, { label: 'All in one bucket', values: { arr: '41 47 42 44 40' } }],
    legend: { compare: 'item being read', swap: 'placed or moved', current: 'key being inserted', done: 'final output' },
    run({ arr }) { return bucketSort(arr); },
    gen(r) { return { arr: H.ints(r, Math.floor(r() * 12), 0, 99) }; },
    tests: [
      { input: { arr: [23, 5, 47, 12, 5, 99] }, expect: [5, 5, 12, 23, 47, 99] },
      { input: { arr: [] }, expect: [] },
      { input: { arr: [42, 42] }, expect: [42, 42] },
      { input: { arr: [7] }, expect: [7] },
    ],
  });

  A.add({
    id: 'quickselect', name: 'Quickselect (k-th smallest)', domain: 'dsa', skill: 'dsa.sorting', view: 'array', family: 'Selection',
    summary: 'Find the k-th smallest item without sorting the whole row. Partition the range the same way as Lomuto quicksort, so the pivot lands in its final index p. If p is the target index, the answer is found. If the target is smaller, keep only the left part. If it is larger, keep only the right part. Each step throws away a part of the row, so the average work is about n steps. A bad pivot choice makes it slower.',
    complexity: [['Time, average', 'O(n)'], ['Time, worst', 'O(n²)'], ['Extra space', 'O(1)']],
    code: [
      'quickselect(a, k): find the item that would be number k from the smallest',
      '  if k > n: return null   // there is no such item',
      '  target = k - 1;  lo = 0;  hi = n - 1',
      '  while lo < hi:',
      '    p = Lomuto partition of a[lo..hi] around its last item (p = final index of the pivot)',
      '    if p == target: stop; else if target < p: hi = p - 1; else lo = p + 1',
      'return a[target]',
    ],
    inputs: [
      { key: 'arr', label: 'Numbers', type: 'numbers', default: '7 2 9 4 1 8', max: 12, lo: -20, hi: 99, int: true },
      { key: 'k', label: 'k (counting from 1)', type: 'int', default: '3', lo: 1, hi: 12 },
    ],
    presets: [{ label: 'Median of seven', values: { arr: '12 3 9 15 4 7 1', k: '4' } }, { label: 'Too large (no answer)', values: { arr: '3 1 2', k: '5' } }],
    legend: { active: 'range being searched', pivot: 'pivot', compare: 'compared', swap: 'swapped', done: 'in final place', found: 'answer' },
    run(input) { return quickselect(input); },
    gen(r) { return { arr: H.ints(r, Math.floor(r() * 12), -20, 99), k: 1 + Math.floor(r() * 12) }; },
    tests: [
      { input: { arr: [7, 2, 9, 4, 1, 8], k: 3 }, expect: 4 },
      { input: { arr: [3, 1, 2], k: 1 }, expect: 1 },
      { input: { arr: [], k: 1 }, expect: null },
      { input: { arr: [5, 5, 5], k: 2 }, expect: 5 },
      { input: { arr: [3, 1, 2], k: 5 }, expect: null },
    ],
  });

  A.add({
    id: 'external-merge', name: 'K-way merge of sorted runs (external sorting)', domain: 'dsa', skill: 'dsa.sorting', view: 'array', family: 'External sorting',
    summary: 'Merge several sorted lists, called runs, into one sorted list. This merge is the core of external sorting, the method for data too big for memory: sort pieces that fit, write each sorted piece out as a run, then merge the runs. Keep the next unused item of each run as its head in a min-heap, with the smallest on top. Repeatedly pop the top, write it to the output, and push the next item from the same run. Each output item costs about log k steps for k runs.',
    complexity: [['Time, N items in k runs', 'O(N log k)'], ['Extra space', 'O(k) for the heap'], ['Stable', 'yes, when ties go to the earlier run']],
    code: [
      'k_way_merge(runs): each run is already in ascending order',
      '  output = []; heap = empty min-heap of (value, run number)',
      '  push the first item of every non-empty run',
      '  while the heap is not empty:',
      '    pop the smallest (value, run); append value to output',
      '    if that run has another item: push its next item',
      'done: output is sorted',
    ],
    inputs: [{ key: 'runs', label: 'Sorted runs (separate runs with |)', type: 'text', default: '1 4 9 | 2 3 8 | 0 5', max: 60 }],
    presets: [{ label: 'Empty run between bars', values: { runs: '3 | | 1' } }, { label: 'Not sorted (no answer)', values: { runs: '3 1 | 2 4' } }],
    legend: { frontier: 'head of a run', visited: 'already taken', done: 'written to output' },
    run({ runs }) { return kWayMerge(runs); },
    gen(r) {
      const count = 1 + Math.floor(r() * 3), parts = [];
      for (let i = 0; i < count; i++) {
        const R = H.ints(r, 1 + Math.floor(r() * 4), 0, 30).sort((x, y) => x - y);
        parts.push(R.join(' '));
      }
      return { runs: parts.join(' | ') };
    },
    tests: [
      { input: { runs: '1 4 9 | 2 3 8 | 0 5' }, expect: [0, 1, 2, 3, 4, 5, 8, 9] },
      { input: { runs: '' }, expect: [] },
      { input: { runs: '3 | | 1' }, expect: [1, 3] },
      { input: { runs: '3 1' }, expect: null },
      { input: { runs: '5 5 | 5' }, expect: [5, 5, 5] },
    ],
  });
})();

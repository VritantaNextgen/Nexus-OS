/* Algorithm Lab, group greedy-dc: greedy choices, divide and conquer, backtracking.
   Contract: docs/ALGO_BRIEF.md. Every convention used here is written in docs/algo_specs/greedy-dc.md. */
(function () {
  'use strict';
  const A = (typeof window !== 'undefined' ? window : globalThis).NXALGO;
  const { H } = A;
  const r2 = (x) => Math.round(x * 100) / 100;
  const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

  /* ---------- gantt: activity selection (greedy, earliest finish first) ---------- */
  A.add({
    id: 'activity-selection', name: 'Activity selection', domain: 'dsa', skill: 'dsa.paradigms', view: 'gantt', family: 'Interval scheduling',
    summary: 'You have several activities. Each has a start time and a finish time, and you can do only one at a time. Choose as many activities as possible so that no two chosen ones overlap. The greedy rule is to sort the activities by finish time and take each one that starts no earlier than the last finish you took. Finishing early leaves the most room for what comes after, and an exchange argument shows that this rule never gives up a better answer.',
    complexity: [['Time', 'O(n log n) for the sort, then O(n) for one scan'], ['Extra space', 'O(n)'], ['Why greedy works', 'the earliest-finishing activity is always safe to take first']],
    code: ['sort the activities by finish time (ties: start, then number)', 'last = nothing; chosen = []', 'for each activity (start s, finish f) in that order:', '  if s >= last: choose it; last = f', '  else: skip it (it overlaps the last one chosen)', 'done: chosen is a largest set of compatible activities'],
    inputs: [
      { key: 'starts', label: 'Start times', type: 'numbers', default: '1 3 0 5 3 5', max: 12, min: 0, lo: 0, hi: 30, int: true },
      { key: 'finishes', label: 'Finish times (same order)', type: 'numbers', default: '4 5 6 7 8 9', max: 12, min: 0, lo: 0, hi: 30, int: true },
    ],
    presets: [
      { label: 'Classic 11 activities', values: { starts: '1 3 0 5 3 5 6 8 8 2 12', finishes: '4 5 6 7 8 9 10 11 12 14 16' } },
      { label: 'Touching is allowed', values: { starts: '0 4 4', finishes: '4 8 6' } },
      { label: 'Everything overlaps', values: { starts: '0 1 2', finishes: '10 11 12' } },
    ],
    run({ starts, finishes }) {
      if (starts.length !== finishes.length) throw new Error('Give one finish time for each start time.');
      const acts = starts.map((s, i) => ({ no: i + 1, s, f: finishes[i] }));
      acts.forEach((a) => { if (a.f <= a.s) throw new Error(`Activity ${a.no}: the finish must be after the start.`); });
      const order = acts.slice().sort((x, y) => x.f - y.f || x.s - y.s || x.no - y.no);
      const T = acts.reduce((m, a) => Math.max(m, a.f), 1);
      const frames = [], segs = [], chosen = [];
      let last = null;
      const snap = (line, note, cand) => frames.push({
        line, note, view: 'gantt', segments: segs.map((g) => Object.assign({}, g)), end: T, now: last == null ? 0 : last,
        also: [{ view: 'gantt', title: 'Activity being checked', segments: cand ? [Object.assign({}, cand)] : [], end: T }],
        side: [{ label: 'Order by finish', items: order.map((a) => `#${a.no} ${a.s}–${a.f}`) }, { label: 'Chosen so far', items: chosen.map((n) => '#' + n) }],
      });
      snap(0, 'Sort the activities by finish time. An activity that ends early leaves the most room for the ones after it.', null);
      snap(1, 'Nothing is chosen yet. The last finish is "nothing", so the first activity in this order always fits.', null);
      for (const a of order) {
        const cand = { start: a.s, end: a.f, label: '#' + a.no, kind: 'active' };
        snap(2, `Look at #${a.no}: it runs from ${a.s} to ${a.f}.`, cand);
        if (last == null || a.s >= last) {
          const note = last == null ? `Nothing is chosen yet, so #${a.no} fits. Take it.` : `#${a.no} starts at ${a.s}, which is not before the last finish ${last}, so it fits. Take it.`;
          chosen.push(a.no); segs.push({ start: a.s, end: a.f, label: '#' + a.no, kind: 'done' });
          last = a.f;
          snap(3, note, Object.assign({}, cand, { kind: 'done' }));
        } else {
          snap(4, `#${a.no} starts at ${a.s}, before the last finish ${last}, so it overlaps. Skip it.`, Object.assign({}, cand, { kind: 'miss' }));
        }
      }
      snap(5, `Done. Chosen: ${chosen.map((n) => '#' + n).join(', ') || 'none'}: ${chosen.length} activit${chosen.length === 1 ? 'y' : 'ies'}.`, null);
      return { frames, result: { chosen: chosen.slice(), count: chosen.length } };
    },
    gen(r) {
      const k = Math.floor(r() * 7), starts = [], finishes = [];
      for (let i = 0; i < k; i++) { const s = Math.floor(r() * 11); starts.push(s); finishes.push(s + 1 + Math.floor(r() * 5)); }
      return { starts, finishes };
    },
    tests: [
      { input: { starts: [1, 3, 0, 5, 3, 5], finishes: [4, 5, 6, 7, 8, 9] }, expect: { chosen: [1, 4], count: 2 } },
      { input: { starts: [], finishes: [] }, expect: { chosen: [], count: 0 } },
      { input: { starts: [2], finishes: [5] }, expect: { chosen: [1], count: 1 } },
      { input: { starts: [0, 0], finishes: [3, 3] }, expect: { chosen: [1], count: 1 } },
      { input: { starts: [0, 4, 4], finishes: [4, 8, 6] }, expect: { chosen: [1, 3], count: 2 } },
    ],
  });

  /* ---------- table: fractional knapsack (greedy by value per unit) ---------- */
  A.add({
    id: 'fractional-knapsack', name: 'Fractional knapsack', domain: 'dsa', skill: 'dsa.paradigms', view: 'table', family: 'Greedy choice',
    summary: 'You have items with a value and a weight, and a bag with a fixed capacity. You may take any part of an item, so you can cut one to fill the last bit of room. Sort the items by value per unit of weight, highest first, and take as much of each as still fits. Because a fraction is allowed, this rule is optimal: every unit of room goes to the best value per unit that is still available.',
    complexity: [['Time', 'O(n log n) for the sort, then O(n) for the scan'], ['Extra space', 'O(n)'], ['Note', 'the 0/1 version (no cutting) can fail with this greedy rule; it needs dynamic programming (the knapsack-01 entry in the dp group), which is pseudo-polynomial in the capacity']],
    code: ['ratio[i] = value[i] / weight[i] for each item', 'sort items by ratio, highest first (ties: lower item number first)', 'room = capacity', 'for each item in that order:', '  if weight <= room: take all of it; room = room - weight', '  else if room > 0: take room units (a fraction of the item); room = 0', '  else: take nothing', 'done: value = sum of value * (taken / weight)'],
    inputs: [
      { key: 'values', label: 'Values', type: 'numbers', default: '60 100 120', max: 8, min: 0, lo: 0, hi: 200, int: true },
      { key: 'weights', label: 'Weights (same order)', type: 'numbers', default: '10 20 30', max: 8, min: 0, lo: 1, hi: 99, int: true },
      { key: 'capacity', label: 'Capacity (bag size)', type: 'int', default: '50', lo: 0, hi: 200 },
    ],
    presets: [
      { label: 'Last item is cut', values: { values: '60 100 120', weights: '10 20 30', capacity: '50' } },
      { label: 'Everything fits', values: { values: '10 20', weights: '1 2', capacity: '100' } },
      { label: 'Tie on value per unit', values: { values: '10 20', weights: '10 20', capacity: '15' } },
    ],
    run({ values, weights, capacity }) {
      if (values.length !== weights.length) throw new Error('Give one weight for each value.');
      const cols = ['Value', 'Weight', 'Per unit', 'Taken', 'Room left'];
      const items = values.map((v, i) => ({ no: i + 1, v, w: weights[i] }));
      const taken = items.map(() => null), roomAt = items.map(() => null);
      const frames = [];
      let room = capacity;
      const rowsOf = (list) => list.map((it) => [it.v, it.w, r2(it.v / it.w), taken[it.no - 1] == null ? '' : taken[it.no - 1], roomAt[it.no - 1] == null ? '' : roomAt[it.no - 1]]);
      const snap = (line, note, list, hl) => frames.push({ line, note, cols, corner: 'Item', rowLabels: list.map((it) => 'Item ' + it.no), rows: rowsOf(list), hl: Object.assign({}, hl || {}), vars: { room } });
      const rowHl = (k, kind) => { const h = {}; for (let c = 0; c < cols.length; c++) h[k + ',' + c] = kind; return h; };
      snap(0, 'Work out the value per unit of each item. The ratio tells us which item gives the most value for each unit of room.', items, {});
      const sorted = items.slice().sort((x, y) => (y.v * x.w) - (x.v * y.w) || x.no - y.no);
      snap(1, 'Sort the items by value per unit, highest first. Ties go to the lower item number.', sorted, {});
      snap(2, `Room starts at the capacity, ${capacity}.`, sorted, {});
      sorted.forEach((it, k) => {
        snap(3, `Look at item ${it.no}: value ${it.v}, weight ${it.w}, ${r2(it.v / it.w)} per unit.`, sorted, rowHl(k, 'active'));
        if (it.w <= room) {
          const before = room;
          room -= it.w; taken[it.no - 1] = it.w; roomAt[it.no - 1] = room;
          snap(4, `The whole item fits (${it.w} is not more than ${before}), so take all of it. Room left: ${room}.`, sorted, rowHl(k, 'done'));
        } else if (room > 0) {
          const part = room;
          taken[it.no - 1] = part; room = 0; roomAt[it.no - 1] = 0;
          snap(5, `Only ${part} units of room are left, so take ${part} of its ${it.w} units, a fraction of the item. Room left: 0.`, sorted, rowHl(k, 'pivot'));
        } else {
          taken[it.no - 1] = 0; roomAt[it.no - 1] = 0;
          snap(6, `No room is left, so take none of item ${it.no}.`, sorted, rowHl(k, 'miss'));
        }
      });
      let value = 0;
      items.forEach((it, i) => { value += (it.v * taken[i]) / it.w; });
      value = r2(value);
      snap(7, `Done. Total value ${value}. Each unit of room went to the best value per unit still available, so swapping in another item could not add value.`, items, {});
      return { frames, result: { value, taken: taken.slice() } };
    },
    gen(r) {
      const k = Math.floor(r() * 6), values = [], weights = [];
      for (let i = 0; i < k; i++) { values.push(1 + Math.floor(r() * 30)); weights.push(1 + Math.floor(r() * 20)); }
      return { values, weights, capacity: Math.floor(r() * 41) };
    },
    tests: [
      { input: { values: [60, 100, 120], weights: [10, 20, 30], capacity: 50 }, expect: { value: 240, taken: [10, 20, 20] } },
      { input: { values: [], weights: [], capacity: 10 }, expect: { value: 0, taken: [] } },
      { input: { values: [5], weights: [10], capacity: 4 }, expect: { value: 2, taken: [4] } },
      { input: { values: [10, 20], weights: [10, 20], capacity: 15 }, expect: { value: 15, taken: [10, 5] } },
      { input: { values: [3, 4], weights: [1, 2], capacity: 0 }, expect: { value: 0, taken: [0, 0] } },
    ],
  });

  /* ---------- array: job sequencing with deadlines (greedy by profit) ---------- */
  A.add({
    id: 'job-sequencing', name: 'Job sequencing with deadlines', domain: 'dsa', skill: 'dsa.paradigms', view: 'array', family: 'Greedy choice',
    summary: 'Each job takes one time slot. Job i must finish by its deadline and earns a profit if it does. Only one job can run in each slot. Sort the jobs by profit, highest first. For each job, use the latest free slot that is no later than its deadline; if no such slot is free, skip the job. Taking the biggest profit first and placing each job as late as allowed keeps the early slots free for jobs with short deadlines.',
    complexity: [['Time', 'O(n log n) for the sort, plus O(n × D) for the slot scan here (D = largest deadline); a union-find would make each slot search nearly constant'], ['Extra space', 'O(D)'], ['Property', 'the profit total is maximal for this model']],
    code: ['sort jobs by profit, highest first (ties: lower job number first)', 'slots 1 .. D, where D is the largest deadline; all empty', 'for each job (deadline d, profit p) in that order:', '  try slot t = d, then d-1, ..., 1 (the first empty one wins)', '  if a slot t is empty: put the job there; add its profit', '  else: skip the job (no empty slot by its deadline)', 'done: the schedule and its total profit'],
    inputs: [
      { key: 'deadlines', label: 'Deadlines (slot numbers)', type: 'numbers', default: '2 1 2 1 3', max: 8, min: 0, lo: 1, hi: 8, int: true },
      { key: 'profits', label: 'Profits (same order)', type: 'numbers', default: '100 19 27 25 15', max: 8, min: 0, lo: 0, hi: 200, int: true },
    ],
    presets: [
      { label: 'Classic five jobs', values: { deadlines: '2 1 2 1 3', profits: '100 19 27 25 15' } },
      { label: 'Everything fits', values: { deadlines: '1 2 3', profits: '5 6 7' } },
      { label: 'Deadlines clash', values: { deadlines: '1 1 1', profits: '4 5 6' } },
    ],
    run({ deadlines, profits }) {
      if (deadlines.length !== profits.length) throw new Error('Give one profit for each deadline.');
      const jobs = deadlines.map((d, i) => ({ no: i + 1, name: 'J' + (i + 1), d, p: profits[i] }));
      const D = jobs.reduce((m, j) => Math.max(m, j.d), 0);
      const order = jobs.slice().sort((x, y) => y.p - x.p || x.no - y.no);
      const slot = Array.from({ length: D }, () => null);
      let profit = 0;
      const frames = [];
      const snap = (line, note, cur, hlSlots) => frames.push({
        line, note,
        rows: [
          { label: 'Slot', cells: Array.from({ length: D }, (_, i) => i + 1), idx: false, hl: {} },
          { label: 'Job in slot', cells: slot.slice(), idx: false, hl: Object.assign({}, hlSlots || {}) },
          { label: 'Checking', cells: cur ? [cur.name] : [], idx: false, hl: cur ? { 0: 'active' } : {} },
        ],
        vars: { profit },
      });
      snap(0, 'Sort the jobs by profit, highest first. A big profit should get a slot before a small one.', null, {});
      snap(1, `Set up ${plural(D, 'slot')}, all empty. A job with deadline d may use slots 1 to d.`, null, {});
      for (const j of order) {
        snap(2, `Next job ${j.name}: deadline ${j.d}, profit ${j.p}.`, j, {});
        let placed = 0;
        for (let t = j.d; t >= 1 && !placed; t--) {
          if (slot[t - 1] == null) {
            snap(3, `Slot ${t} is empty and no later than deadline ${j.d}, so it is free.`, j, { [t - 1]: 'compare' });
            placed = t;
          } else {
            snap(3, `Slot ${t} is taken by ${slot[t - 1]}. Try the slot before it.`, j, { [t - 1]: 'miss' });
          }
        }
        if (placed) {
          slot[placed - 1] = j.name; profit += j.p;
          snap(4, `Put ${j.name} in slot ${placed}. Profit so far: ${profit}.`, j, { [placed - 1]: 'done' });
        } else {
          snap(5, `No free slot at or before ${j.d}, so skip ${j.name}.`, j, {});
        }
      }
      snap(6, `Done. Profit ${profit}. Empty slots are shown as dots.`, null, {});
      return { frames, result: { schedule: slot.slice(), profit } };
    },
    gen(r) {
      const k = Math.floor(r() * 7), deadlines = [], profits = [];
      for (let i = 0; i < k; i++) { deadlines.push(1 + Math.floor(r() * 5)); profits.push(Math.floor(r() * 21)); }
      return { deadlines, profits };
    },
    tests: [
      { input: { deadlines: [2, 1, 2, 1, 3], profits: [100, 19, 27, 25, 15] }, expect: { schedule: ['J3', 'J1', 'J5'], profit: 142 } },
      { input: { deadlines: [], profits: [] }, expect: { schedule: [], profit: 0 } },
      { input: { deadlines: [1], profits: [9] }, expect: { schedule: ['J1'], profit: 9 } },
      { input: { deadlines: [1, 1, 1], profits: [4, 5, 6] }, expect: { schedule: ['J3'], profit: 6 } },
    ],
  });

  /* ---------- gantt: merge overlapping intervals (greedy scan after sorting) ---------- */
  A.add({
    id: 'merge-intervals', name: 'Merge overlapping intervals', domain: 'dsa', skill: 'dsa.paradigms', view: 'gantt', family: 'Interval scheduling',
    summary: 'Given a list of intervals, combine every group that overlaps or touches into one interval. Sort the intervals by their start. Walk through them once, keeping the last merged block. If the next interval starts after that block ends, it begins a new block; otherwise it stretches the block so that it ends at the later of the two ends. Sorting first means only the last block ever needs checking.',
    complexity: [['Time', 'O(n log n) for the sort, then O(n) for the scan'], ['Extra space', 'O(n) for the output'], ['Touching', 'intervals that share an end point are merged']],
    code: ['sort the intervals by start (ties: by end)', 'merged = []', 'for each interval [s, e] in that order:', '  if merged is empty or s > the last merged end: append [s, e]', '  else: the last merged end becomes max(last end, e)', 'done: merged is the answer'],
    inputs: [
      { key: 'starts', label: 'Start times', type: 'numbers', default: '8 1 15 2', max: 8, min: 0, lo: 0, hi: 30, int: true },
      { key: 'ends', label: 'End times (same order)', type: 'numbers', default: '10 3 18 6', max: 8, min: 0, lo: 0, hi: 30, int: true },
    ],
    presets: [
      { label: 'Unsorted with overlaps', values: { starts: '8 1 15 2', ends: '10 3 18 6' } },
      { label: 'Touching intervals', values: { starts: '1 3', ends: '3 5' } },
      { label: 'Nested interval', values: { starts: '1 2', ends: '10 4' } },
    ],
    run({ starts, ends }) {
      if (starts.length !== ends.length) throw new Error('Give one end for each start.');
      const iv = starts.map((s, i) => ({ s, e: ends[i] }));
      iv.forEach((x) => { if (x.e < x.s) throw new Error(`An interval cannot end (${x.e}) before it starts (${x.s}).`); });
      const order = iv.slice().sort((x, y) => x.s - y.s || x.e - y.e);
      const T = iv.reduce((m, x) => Math.max(m, x.e), 1);
      const merged = [], frames = [];
      const segsOf = () => merged.map((m) => ({ start: m.s, end: m.e, label: `${m.s}-${m.e}`, kind: 'done' }));
      const snap = (line, note, cand) => frames.push({ line, note, view: 'gantt', segments: segsOf(), end: T, also: [{ view: 'gantt', title: 'Interval being merged', segments: cand ? [cand] : [], end: T }] });
      snap(0, 'Sort the intervals by start. Then an interval can only overlap the block at the end of the list, so one check per interval is enough.', null);
      snap(1, 'merged = [] (nothing yet).', null);
      for (const x of order) {
        const cand = { start: x.s, end: x.e, label: `${x.s}-${x.e}`, kind: 'active' };
        snap(2, `Look at [${x.s}, ${x.e}].`, cand);
        const last = merged[merged.length - 1];
        if (!last || x.s > last.e) {
          merged.push({ s: x.s, e: x.e });
          snap(3, last ? `${x.s} is after ${last.e}, so there is a gap. Start a new block.` : 'Nothing is merged yet, so this interval starts the first block.', Object.assign({}, cand, { kind: 'done' }));
        } else {
          const old = last.e;
          last.e = Math.max(last.e, x.e);
          snap(4, `${x.s} is not after ${old}, so they overlap or touch. Stretch the block to end at ${last.e}.`, Object.assign({}, cand, { kind: 'frontier' }));
        }
      }
      snap(5, `Done. ${plural(merged.length, 'block')}: ${merged.map((m) => `[${m.s}, ${m.e}]`).join(' ') || 'none'}.`, null);
      return { frames, result: merged.map((m) => [m.s, m.e]) };
    },
    gen(r) {
      const k = Math.floor(r() * 7), starts = [], ends = [];
      for (let i = 0; i < k; i++) { const s = Math.floor(r() * 15); starts.push(s); ends.push(s + Math.floor(r() * 6)); }
      return { starts, ends };
    },
    tests: [
      { input: { starts: [8, 1, 15, 2], ends: [10, 3, 18, 6] }, expect: [[1, 6], [8, 10], [15, 18]] },
      { input: { starts: [], ends: [] }, expect: [] },
      { input: { starts: [1, 3], ends: [3, 5] }, expect: [[1, 5]] },
      { input: { starts: [1, 2], ends: [10, 4] }, expect: [[1, 10]] },
      { input: { starts: [7], ends: [7] }, expect: [[7, 7]] },
    ],
  });

  /* ---------- gantt: minimum meeting rooms (one lane per room) ---------- */
  A.add({
    id: 'min-platforms', name: 'Minimum meeting rooms (interval partitioning)', domain: 'dsa', skill: 'dsa.paradigms', view: 'gantt', family: 'Interval scheduling',
    summary: 'Meetings have start and end times. Find the fewest rooms that can hold all of them, with no two meetings in one room at the same time. Sort the meetings by start time. For each meeting, reuse any room whose last meeting has already ended; if every room is still busy, open a new one. Because meetings arrive in start order, the number of rooms opened equals the largest number of meetings running at once.',
    complexity: [['Time', 'O(n log n) for the sort; O(n × r) for the room search (r = rooms)'], ['Extra space', 'O(r) room end times'], ['Meaning', 'the answer equals the largest number of meetings running at the same moment (a meeting that ends exactly when another starts does not count as overlapping)']],
    code: ['sort meetings by start time (ties: by end time)', 'rooms = []  (each room stores when its last meeting ends)', 'for each meeting [s, e] in that order:', '  if some room has ended by s (its end <= s): put the meeting there', '  else: open a new room for it', 'done: the number of rooms is the answer'],
    inputs: [
      { key: 'starts', label: 'Start times', type: 'numbers', default: '0 5 15 5', max: 8, min: 0, lo: 0, hi: 30, int: true },
      { key: 'ends', label: 'End times (same order)', type: 'numbers', default: '30 10 20 8', max: 8, min: 0, lo: 0, hi: 30, int: true },
    ],
    presets: [
      { label: 'Three rooms at 5 to 8', values: { starts: '0 5 15 5', ends: '30 10 20 8' } },
      { label: 'Back to back', values: { starts: '1 2 3', ends: '2 3 4' } },
      { label: 'All overlap', values: { starts: '1 1 1', ends: '5 6 7' } },
    ],
    run({ starts, ends }) {
      if (starts.length !== ends.length) throw new Error('Give one end time for each start time.');
      const mt = starts.map((s, i) => ({ no: i + 1, s, e: ends[i] }));
      mt.forEach((m) => { if (m.e <= m.s) throw new Error(`Meeting ${m.no}: the end must be after the start.`); });
      const order = mt.slice().sort((x, y) => x.s - y.s || x.e - y.e || x.no - y.no);
      const T = mt.reduce((m, x) => Math.max(m, x.e), 1);
      const rooms = [], lanes = [], frames = [];
      const seg = (m, kind) => ({ start: m.s, end: m.e, label: '#' + m.no, kind });
      const snap = (line, note, cand) => frames.push({
        line, note, view: 'gantt', segments: cand ? [cand] : [], end: T,
        also: lanes.map((segs, k) => ({ view: 'gantt', title: 'Room ' + (k + 1), segments: segs.map((g) => Object.assign({}, g)), end: T })),
      });
      snap(0, 'Sort the meetings by start time, so each meeting is placed after every meeting that starts before it.', null);
      snap(1, 'No rooms are open yet. Each room remembers when its last meeting ends. The meeting being placed is the top bar.', null);
      for (const m of order) {
        snap(2, `Meeting #${m.no} runs from ${m.s} to ${m.e}. Look for a room that is already free.`, seg(m, 'active'));
        const k = rooms.findIndex((end) => end <= m.s);
        if (k >= 0) {
          rooms[k] = m.e; lanes[k].push(seg(m, 'done'));
          snap(3, `Room ${k + 1} is free: its last meeting ends by ${m.s}. Put #${m.no} there.`, seg(m, 'done'));
        } else {
          rooms.push(m.e); lanes.push([seg(m, 'done')]);
          snap(4, `Every open room is still busy at ${m.s}, so open room ${rooms.length} for #${m.no}.`, seg(m, 'done'));
        }
      }
      snap(5, `Done. ${plural(rooms.length, 'room')} needed at the busiest moment.`, null);
      return { frames, result: rooms.length };
    },
    gen(r) {
      const k = Math.floor(r() * 7), starts = [], ends = [];
      for (let i = 0; i < k; i++) { const s = Math.floor(r() * 13); starts.push(s); ends.push(s + 1 + Math.floor(r() * 6)); }
      return { starts, ends };
    },
    tests: [
      { input: { starts: [0, 5, 15, 5], ends: [30, 10, 20, 8] }, expect: 3 },
      { input: { starts: [], ends: [] }, expect: 0 },
      { input: { starts: [1, 2, 3], ends: [2, 3, 4] }, expect: 1 },
      { input: { starts: [1, 1, 1], ends: [5, 6, 7] }, expect: 3 },
      { input: { starts: [4], ends: [9] }, expect: 1 },
    ],
  });

  /* ---------- tree: Huffman coding (greedy merge of the two lightest trees) ---------- */
  A.add({
    id: 'huffman', name: 'Huffman coding', domain: 'dsa', skill: 'dsa.paradigms', view: 'tree', family: 'Prefix codes',
    summary: 'Huffman coding gives frequent characters short bit codes and rare characters long ones, with no code being the start of another. Start with one leaf per distinct character, weighted by how often it appears. Repeatedly remove the two lightest trees, join them under a new node whose weight is their sum, and put that node back. When one tree is left, read each code from the path from the root: a left edge is 0 and a right edge is 1. The greedy merge is optimal for total bit length.',
    complexity: [['Time', 'O(k log k) with a heap for k distinct characters; this lab scans a plain queue, O(k²)'], ['Extra space', 'O(n) for the tree'], ['Ties', 'equal weights: the earlier-created tree is taken first, so codes are reproducible']],
    code: ['count how often each character appears', 'queue = one leaf per character, keyed by (weight, creation order)', 'while the queue holds more than one tree:', '  pop the two smallest trees: x first, then y', '  make a node of weight x + y: left child x (edge 0), right child y (edge 1)', '  push the new node back into the queue', 'walk from the root: each character gets its 0/1 path as its code', 'bits = sum over characters of (count x code length)'],
    inputs: [{ key: 'text', label: 'Text to encode (up to 12 characters)', type: 'text', default: 'ABRACADABRA', max: 12 }],
    presets: [
      { label: 'Two symbols', values: { text: 'AAAB' } },
      { label: 'Equal weights (ties)', values: { text: 'ABCD' } },
      { label: 'One symbol only', values: { text: 'AAAA' } },
    ],
    run({ text }) {
      const s = String(text);
      const frames = [], N = {}, first = [], freq = new Map();
      for (const ch of s) { if (!freq.has(ch)) { freq.set(ch, 0); first.push(ch); } freq.set(ch, freq.get(ch) + 1); }
      let queue = first.map((ch, i) => ({ id: 'n' + i, w: freq.get(ch), seq: i }));
      first.forEach((ch, i) => { N['n' + i] = { id: 'n' + i, label: ch, leaf: true, ch, w: freq.get(ch), children: [], edgeLabels: [], note: '×' + freq.get(ch) }; });
      let root = null, seq = first.length;
      const nodesNow = () => Object.values(N).map((n) => ({ id: n.id, label: n.label, children: n.children.slice(), edgeLabels: n.edgeLabels.slice(), note: n.note }));
      const byWSeq = (a, b) => a.w - b.w || a.seq - b.seq;
      const qLabel = (q) => (N[q.id].leaf ? N[q.id].ch : 'tree') + ':' + q.w;
      const snap = (line, note, hl, extra) => {
        if (frames.length >= 1200) return;
        frames.push(Object.assign({ line, note, root, nodes: nodesNow(), hl: Object.assign({}, hl || {}), side: [{ label: 'Queue (smallest first)', items: queue.slice().sort(byWSeq).map(qLabel) }] }, extra || {}));
      };
      const pop = () => {
        let bi = 0;
        for (let i = 1; i < queue.length; i++) { const a = queue[i], b = queue[bi]; if (a.w < b.w || (a.w === b.w && a.seq < b.seq)) bi = i; }
        return queue.splice(bi, 1)[0];
      };
      const nm = (q) => (N[q.id].leaf ? `the leaf '${N[q.id].ch}'` : `a tree of weight ${q.w}`);
      snap(0, `Count the characters: ${first.map((ch) => `${ch} x ${freq.get(ch)}`).join(', ') || 'none'}.`, {});
      snap(1, 'Make one leaf per character. The queue keeps the lightest tree at the front; ties go to the earlier one.', {});
      while (queue.length > 1) {
        const x = pop(), y = pop();
        snap(3, `Pop the two smallest: ${nm(x)} and ${nm(y)}.`, { [x.id]: 'compare', [y.id]: 'compare' });
        const sq = seq++, id = 'n' + sq, w = x.w + y.w;
        N[id] = { id, label: String(w), leaf: false, w, children: [x.id, y.id], edgeLabels: ['0', '1'], note: undefined };
        root = id;
        snap(4, `Join them under a new node of weight ${w}: ${nm(x)} gets edge 0 and ${nm(y)} gets edge 1.`, { [id]: 'write' });
        queue.push({ id, w, seq: sq });
        snap(5, `Put the new node back in the queue, which now holds ${plural(queue.length, 'tree')}.`, { [id]: 'done' });
      }
      if (queue.length) root = queue[0].id;
      const codes = {};
      const walk = (id, path) => {
        const n = N[id];
        if (n.leaf) { codes[n.ch] = path || '0'; return; }
        walk(n.children[0], path + '0');
        walk(n.children[1], path + '1');
      };
      if (root != null) walk(root, '');
      const bits = first.reduce((t, ch) => t + freq.get(ch) * codes[ch].length, 0);
      const codeTable = { view: 'table', title: 'Codes', cols: ['Character', 'Count', 'Code'], rows: first.map((ch) => [ch, freq.get(ch), codes[ch]]) };
      snap(6, 'Walk down from the root: each left edge adds a 0 and each right edge adds a 1. The path to a leaf is that character\'s code.', root == null ? {} : { [root]: 'path' }, { also: [codeTable] });
      snap(7, `Bits = sum of count x code length = ${bits}. Frequent characters get short codes.`, {}, { also: [codeTable] });
      return { frames, result: { bits, codes } };
    },
    gen(r) {
      const k = Math.floor(r() * 9), chars = [];
      for (let i = 0; i < k; i++) chars.push('ABCDE'[Math.floor(r() * 5)]);
      return { text: chars.join('') };
    },
    tests: [
      { input: { text: 'ABRACADABRA' }, expect: { bits: 23, codes: { A: '0', B: '110', C: '100', D: '101', R: '111' } } },
      { input: { text: '' }, expect: { bits: 0, codes: {} } },
      { input: { text: 'AAAA' }, expect: { bits: 4, codes: { A: '0' } } },
      { input: { text: 'ABCD' }, expect: { bits: 8, codes: { A: '00', B: '01', C: '10', D: '11' } } },
      { input: { text: 'AAAB' }, expect: { bits: 4, codes: { A: '1', B: '0' } } },
    ],
  });

  /* ---------- grid: Sudoku solver (backtracking, node limit) ---------- */
  A.add({
    id: 'sudoku', name: 'Sudoku solver (backtracking)', domain: 'dsa', skill: 'dsa.paradigms', view: 'grid', family: 'Backtracking',
    summary: 'A Sudoku grid is filled so that each row, each column and each box holds every digit once. This solver works through the empty cells in reading order. It tries the digits 1 to N in order and writes one only if it does not repeat in its row, column or box. If a cell has no digit that fits, it erases the last digit it wrote and tries the next choice. Backtracking gives up early when a choice fails, but the work can still grow quickly, so the solver stops after a fixed number of tries.',
    complexity: [['Time, worst', 'exponential in the number of empty cells'], ['Space', 'O(cells) for the recursion'], ['Limit', 'stops after 50000 tries and reports "node limit reached"']],
    code: ['find the first empty cell, reading row by row', 'if there is none: the board is solved', 'for each value v from 1 to N, in order:', '  if v repeats nothing in its row, column and box:', '    write v in the cell, then solve the rest', '    if the rest is solved: stop with success', '    erase v again (backtrack)', 'no value worked: return to the previous cell', 'done: the completed grid, or "no solution"'],
    inputs: [{ key: 'puzzle', label: 'Puzzle (16 or 81 characters; "." = empty)', type: 'text', default: '1.3..4.22.4..3.1', max: 81 }],
    presets: [
      { label: 'Empty 4 × 4', values: { puzzle: '................' } },
      { label: 'Two 1s in row 1 (no solution)', values: { puzzle: '11' + '.'.repeat(14) } },
      { label: 'Easy 9 × 9 (many tries)', values: { puzzle: '530070000600195000098000060800060003400803001700020006060000280000419005000080079' } },
    ],
    run({ puzzle }) {
      const s = String(puzzle).replace(/\s+/g, '');
      const L = s.length;
      if (L !== 16 && L !== 81) throw new Error('Give 16 characters (4 × 4) or 81 characters (9 × 9). Use "." for an empty cell.');
      const N = L === 16 ? 4 : 9, B = L === 16 ? 2 : 3;
      const g = [];
      for (let i = 0; i < L; i++) {
        const ch = s[i];
        if (ch === '.' || ch === '0') g.push(0);
        else if (/^[1-9]$/.test(ch) && Number(ch) <= N) g.push(Number(ch));
        else throw new Error(`Character ${i + 1} ("${ch}") must be a digit from 1 to ${N}, or "." for an empty cell.`);
      }
      const LIMIT = 50000;
      const frames = [];
      let tries = 0;
      const rc = (i) => `row ${Math.floor(i / N) + 1}, column ${(i % N) + 1}`;
      const snap = (line, note, hl) => {
        if (frames.length >= 1200) return;
        frames.push({ line, note, w: N, h: N, cells: g.map((v) => (v ? String(v) : '.')), hl: Object.assign({}, hl || {}) });
      };
      const fits = (i, v) => {
        const r = Math.floor(i / N), c = i % N, br = Math.floor(r / B) * B, bc = Math.floor(c / B) * B;
        for (let k = 0; k < N; k++) {
          if (g[r * N + k] === v || g[k * N + c] === v) return false;
          const rr = br + Math.floor(k / B), cc = bc + (k % B);
          if (g[rr * N + cc] === v) return false;
        }
        return true;
      };
      snap(-1, 'Check the given digits first: no digit may repeat in its row, column or box.', {});
      for (let i = 0; i < L; i++) {
        if (!g[i]) continue;
        const v = g[i];
        g[i] = 0;
        const ok = fits(i, v);
        g[i] = v;
        if (!ok) {
          snap(8, `The given ${v} at ${rc(i)} clashes with another given, so there is no solution.`, { [i]: 'miss' });
          return { frames, result: { status: 'no solution', grid: null } };
        }
      }
      const solve = () => {
        const i = g.indexOf(0);
        if (i < 0) return true;
        snap(0, `Next empty cell: ${rc(i)}. Try the digits 1 to ${N} in order.`, { [i]: 'active' });
        for (let v = 1; v <= N; v++) {
          tries++;
          if (tries > LIMIT) return 'limit';
          if (fits(i, v)) {
            g[i] = v;
            snap(4, `${v} fits ${rc(i)}, so write it. Then solve the rest.`, { [i]: 'write' });
            const res = solve();
            if (res !== false) return res;
            g[i] = 0;
            snap(6, `That led nowhere, so erase ${v} from ${rc(i)}.`, { [i]: 'removed' });
          } else {
            snap(3, `${v} already appears in the row, column or box of ${rc(i)}: skip it.`, { [i]: 'miss' });
          }
        }
        snap(7, `No digit fits ${rc(i)}: go back to the previous cell.`, { [i]: 'miss' });
        return false;
      };
      const rowsOf = () => { const out = []; for (let r = 0; r < N; r++) out.push(g.slice(r * N, r * N + N)); return out; };
      const outcome = solve();
      if (outcome === true) {
        const hl = {};
        g.forEach((_, i) => { hl[i] = 'done'; });
        snap(1, 'No empty cell is left, so the board is solved.', hl);
        return { frames, result: { status: 'solved', grid: rowsOf() } };
      }
      if (outcome === 'limit') {
        snap(8, `Stopped after ${LIMIT} tries: node limit reached, so no answer is given.`, {});
        return { frames, result: { status: 'node limit reached', grid: null } };
      }
      snap(8, 'Every choice failed from the first empty cell: this puzzle has no solution.', {});
      return { frames, result: { status: 'no solution', grid: null } };
    },
    gen(r) {
      let puzzle = '';
      for (let i = 0; i < 16; i++) puzzle += r() < 0.35 ? String(1 + Math.floor(r() * 4)) : '.';
      return { puzzle };
    },
    tests: [
      { input: { puzzle: '1.3..4.22.4..3.1' }, expect: { status: 'solved', grid: [[1, 2, 3, 4], [3, 4, 1, 2], [2, 1, 4, 3], [4, 3, 2, 1]] } },
      { input: { puzzle: '.'.repeat(16) }, expect: { status: 'solved', grid: [[1, 2, 3, 4], [3, 4, 1, 2], [2, 1, 4, 3], [4, 3, 2, 1]] } },
      { input: { puzzle: '11' + '.'.repeat(14) }, expect: { status: 'no solution', grid: null } },
      { input: { puzzle: '123....4' + '.'.repeat(8) }, expect: { status: 'no solution', grid: null } },
    ],
  });

  /* ---------- tree: all subsets (backtracking over include or exclude) ---------- */
  A.add({
    id: 'subsets', name: 'All subsets (backtracking)', domain: 'dsa', skill: 'dsa.paradigms', view: 'tree', family: 'Backtracking',
    summary: 'A set with n items has 2 to the power n subsets. Decide the items one at a time, in order. For each item, first recurse with the item left out, then recurse with it put in. Each path from the root to a leaf makes one subset, so the leaves list every subset exactly once. The picture is a decision tree: each level answers yes or no for one item.',
    complexity: [['Time', 'O(n × 2^n): 2^n subsets, each up to n items to copy'], ['Extra space', 'O(n) for the recursion (not counting the output)'], ['Order', 'leaves are visited left to right: leave out first, then put in']],
    code: ['subsets(i, chosen): decides item i and the ones after it', '  if i is past the last item: record chosen; return', '  recurse with item i left out', '  recurse with item i put in', 'done: every subset is recorded exactly once'],
    inputs: [{ key: 'items', label: 'Items (each character is one item, up to 5)', type: 'text', default: 'ABC', max: 5 }],
    presets: [
      { label: 'Three items', values: { items: 'ABC' } },
      { label: 'Four items', values: { items: 'ABCD' } },
      { label: 'Empty set', values: { items: '' } },
    ],
    run({ items }) {
      const xs = String(items).split('');
      const T = {}, frames = [], found = [], hl = {};
      let cnt = 0;
      const lab = (p) => (p.length ? '{' + p.join(',') + '}' : '{}');
      const node = (label, parent, edge) => {
        const id = 'n' + cnt++;
        T[id] = { id, label, children: [], edgeLabels: [] };
        if (parent != null) { T[parent].children.push(id); T[parent].edgeLabels.push(edge); }
        return id;
      };
      const snap = (line, note, cur) => {
        if (frames.length >= 1200) return;
        frames.push({
          line, note, root: 'n0',
          nodes: Object.values(T).map((n) => ({ id: n.id, label: n.label, children: n.children.slice(), edgeLabels: n.edgeLabels.slice() })),
          hl: Object.assign({}, hl, cur != null ? { [cur]: 'active' } : {}),
          side: [{ label: 'Subsets found', items: found.map(lab) }],
        });
      };
      const go = (i, chosen, id) => {
        if (i === xs.length) {
          found.push(chosen.slice()); hl[id] = 'done';
          snap(1, `Every item is decided. Record ${lab(chosen)}.`, id);
          return;
        }
        const x = xs[i];
        const skip = node(lab(chosen), id, `no ${x}`);
        const take = node(lab(chosen.concat([x])), id, `take ${x}`);
        snap(0, `Decide item ${x}. First, leave it out.`, id);
        go(i + 1, chosen, skip);
        snap(3, `Now put ${x} in.`, id);
        go(i + 1, chosen.concat([x]), take);
      };
      node('{}', null, '');
      snap(0, `Start with no items chosen. There are ${xs.length} item(s), so there will be ${2 ** xs.length} subsets.`, 'n0');
      go(0, [], 'n0');
      snap(4, `Done: ${found.length} subset(s) recorded.`, null);
      return { frames, result: found.map((p) => p.slice()) };
    },
    gen(r) {
      const k = Math.floor(r() * 4), chars = [];
      for (let i = 0; i < k; i++) chars.push('WXYZ'[Math.floor(r() * 4)]);
      return { items: chars.join('') };
    },
    tests: [
      { input: { items: 'ABC' }, expect: [[], ['C'], ['B'], ['B', 'C'], ['A'], ['A', 'C'], ['A', 'B'], ['A', 'B', 'C']] },
      { input: { items: '' }, expect: [[]] },
      { input: { items: 'A' }, expect: [[], ['A']] },
    ],
  });

  /* ---------- tree: all permutations (backtracking over the next position) ---------- */
  A.add({
    id: 'permutations', name: 'All permutations (backtracking)', domain: 'dsa', skill: 'dsa.paradigms', view: 'tree', family: 'Backtracking',
    summary: 'A permutation is one ordering of the items. To build one, fill the positions from left to right. At each position, try every item that is still unused, put it there, and recurse on the rest. When no item is left, the prefix is a full ordering. The tree has one level per position, and each leaf is one ordering. Items are treated as separate positions, so repeated letters give repeated orderings.',
    complexity: [['Time', 'O(n × n!): n! orderings, each up to n items to copy'], ['Extra space', 'O(n) for the recursion (not counting the output)'], ['Order', 'items are tried in input order, so results are in lexicographic order of positions']],
    code: ['permute(prefix, left): left = items not yet placed', '  if left is empty: record prefix; return', '  for each item x in left, in order:', '    permute(prefix + x, left without x)', 'done: every ordering is recorded once'],
    inputs: [{ key: 'items', label: 'Items (each character is one item, up to 4)', type: 'text', default: 'ABC', max: 4 }],
    presets: [
      { label: 'Three items', values: { items: 'ABC' } },
      { label: 'Four items', values: { items: 'ABCD' } },
      { label: 'Repeated letter', values: { items: 'AA' } },
    ],
    run({ items }) {
      const xs = String(items).split('');
      const T = {}, frames = [], found = [], hl = {};
      let cnt = 0;
      const lab = (p) => (p.length ? p.join('') : '()');
      const node = (label, parent, edge) => {
        const id = 'n' + cnt++;
        T[id] = { id, label, children: [], edgeLabels: [] };
        if (parent != null) { T[parent].children.push(id); T[parent].edgeLabels.push(edge); }
        return id;
      };
      const snap = (line, note, cur, extra) => {
        if (frames.length >= 1200) return;
        frames.push(Object.assign({
          line, note, root: 'n0',
          nodes: Object.values(T).map((n) => ({ id: n.id, label: n.label, children: n.children.slice(), edgeLabels: n.edgeLabels.slice() })),
          hl: Object.assign({}, hl, cur != null ? { [cur]: 'active' } : {}),
          side: [{ label: 'Orderings found', items: found.map(lab) }],
        }, extra || {}));
      };
      const go = (prefix, rem, id) => {
        if (rem.length === 0) {
          found.push(prefix.slice()); hl[id] = 'done';
          snap(1, `Nothing is left to place. Record ${lab(prefix)}.`, id);
          return;
        }
        snap(0, `${plural(rem.length, 'item')} still to place after ${lab(prefix)}. Try each one in turn.`, id);
        rem.forEach((k, pos) => {
          const x = xs[k];
          const child = node(lab(prefix.concat([x])), id, x);
          snap(2, `Place ${x} next.`, id);
          go(prefix.concat([x]), rem.filter((_, q) => q !== pos), child);
        });
      };
      node('()', null, '');
      snap(0, `Start with an empty prefix and ${plural(xs.length, 'item')} to place.`, 'n0');
      go([], xs.map((_, i) => i), 'n0');
      snap(4, `Done: ${found.length} ordering(s) recorded.`, null);
      return { frames, result: found.map((p) => p.slice()) };
    },
    gen(r) {
      const k = Math.floor(r() * 4), chars = [];
      for (let i = 0; i < k; i++) chars.push('ABC'[Math.floor(r() * 3)]);
      return { items: chars.join('') };
    },
    tests: [
      { input: { items: 'ABC' }, expect: [['A', 'B', 'C'], ['A', 'C', 'B'], ['B', 'A', 'C'], ['B', 'C', 'A'], ['C', 'A', 'B'], ['C', 'B', 'A']] },
      { input: { items: '' }, expect: [[]] },
      { input: { items: 'A' }, expect: [['A']] },
      { input: { items: 'AA' }, expect: [['A', 'A'], ['A', 'A']] },
    ],
  });

  /* ---------- tree: combination sum (backtracking with pruning) ---------- */
  A.add({
    id: 'combination-sum', name: 'Combination sum (backtracking with pruning)', domain: 'dsa', skill: 'dsa.paradigms', view: 'tree', family: 'Backtracking',
    summary: 'Find every combination of candidate numbers that adds up to a target. A candidate may be used again and again. Sort the candidates first. Then build a combination one number at a time, and whenever the number you want to add is bigger than what is still needed, stop the loop: because the list is sorted, every larger candidate is too big as well. This cut is called pruning, and it stops the search from exploring dead branches.',
    complexity: [['Time', 'at most about n^(T/m) search nodes, where n = candidates, T = target and m = smallest candidate (the depth is at most T/m); pruning cuts many branches'], ['Extra space', 'O(target) for the recursion (not counting the output)'], ['Reuse', 'the search restarts at the same index, so a candidate can repeat']],
    code: ['sort the candidates in ascending order (all different)', 'combine(start, path, need):', '  if need = 0: record path; return', '  for i from start to the last candidate:', '    if candidate[i] > need: stop the loop (pruned)', '    combine(i, path + candidate[i], need - candidate[i])', 'done: every recorded path sums to the target'],
    inputs: [
      { key: 'candidates', label: 'Candidates (different positive numbers)', type: 'numbers', default: '2 3 6 7', max: 6, min: 0, lo: 1, hi: 20, int: true },
      { key: 'target', label: 'Target sum', type: 'int', default: '7', lo: 0, hi: 40 },
    ],
    presets: [
      { label: 'Classic 2 3 6 7', values: { candidates: '2 3 6 7', target: '7' } },
      { label: 'Repeats allowed (2 3 5, 8)', values: { candidates: '2 3 5', target: '8' } },
      { label: 'Nothing fits', values: { candidates: '4 5', target: '3' } },
    ],
    run({ candidates, target }) {
      const cs = candidates.slice().sort((a, b) => a - b);
      if (new Set(cs).size !== cs.length) throw new Error('Candidates must be different numbers.');
      const T = {}, frames = [], found = [], hl = {};
      let cnt = 0;
      const sumText = (p) => (p.length ? p.join('+') : '∅');
      const node = (label, note, parent, edge) => {
        const id = 'n' + cnt++;
        T[id] = { id, label, note, children: [], edgeLabels: [] };
        if (parent != null) { T[parent].children.push(id); T[parent].edgeLabels.push(edge); }
        return id;
      };
      const snap = (line, note, cur) => {
        if (frames.length >= 1200) return;
        frames.push({
          line, note, root: 'n0',
          nodes: Object.values(T).map((n) => ({ id: n.id, label: n.label, note: n.note, children: n.children.slice(), edgeLabels: n.edgeLabels.slice() })),
          hl: Object.assign({}, hl, cur != null ? { [cur]: 'active' } : {}),
          side: [{ label: 'Candidates (sorted)', items: cs.map(String) }, { label: 'Combinations found', items: found.map(sumText) }],
        });
      };
      const go = (start, path, need, id) => {
        if (need === 0) {
          found.push(path.slice()); hl[id] = 'done';
          snap(2, `Still need 0: ${sumText(path)} is a combination. Record it.`, id);
          return;
        }
        snap(3, `Still need ${need}. Try the candidates from index ${start} on.`, id);
        for (let i = start; i < cs.length; i++) {
          const c = cs[i];
          if (c > need) {
            snap(4, `${c} is more than the ${need} still needed. The list is sorted, so every later candidate is too big too: stop here.`, id);
            break;
          }
          const child = node(sumText(path.concat([c])), `need ${need - c}`, id, String(c));
          snap(5, `Use ${c}: ${need - c} still needed. Stay at ${c}, because it may be used again.`, id);
          go(i, path.concat([c]), need - c, child);
        }
      };
      node('∅', `need ${target}`, null, '');
      snap(0, `Sort the candidates: ${cs.join(', ') || 'none'}. Sorting lets us stop early when a candidate is too big.`, 'n0');
      go(0, [], target, 'n0');
      snap(6, `Done: ${plural(found.length, 'combination')} found.`, null);
      return { frames, result: found.map((p) => p.slice()) };
    },
    gen(r) {
      const k = 1 + Math.floor(r() * 4), pool = [];
      while (pool.length < k) { const x = 1 + Math.floor(r() * 9); if (!pool.includes(x)) pool.push(x); }
      return { candidates: pool, target: Math.floor(r() * 13) };
    },
    tests: [
      { input: { candidates: [2, 3, 6, 7], target: 7 }, expect: [[2, 2, 3], [7]] },
      { input: { candidates: [2, 3, 5], target: 8 }, expect: [[2, 2, 2, 2], [2, 3, 3], [3, 5]] },
      { input: { candidates: [4, 5], target: 3 }, expect: [] },
      { input: { candidates: [2, 3], target: 0 }, expect: [[]] },
      { input: { candidates: [], target: 5 }, expect: [] },
    ],
  });

  /* ---------- array: Tower of Hanoi (recursion) ---------- */
  A.add({
    id: 'tower-of-hanoi', name: 'Tower of Hanoi', domain: 'dsa', skill: 'dsa.paradigms', view: 'array', family: 'Recursion',
    summary: 'Move a stack of disks from peg A to peg C, using peg B as a helper. You may move only the top disk, and you may never place a larger disk on a smaller one. To move n disks, first move the top n minus 1 disks to the helper peg, move the bottom disk to the target, then move the n minus 1 disks on top of it. The answer takes 2 to the power n minus 1 moves, which is the least possible.',
    complexity: [['Time', 'O(2^n): every move is needed, so the output alone has 2^n − 1 entries'], ['Extra space', 'O(n) for the recursion'], ['Minimum', 'no solution uses fewer moves']],
    code: ['hanoi(n, from, to, via):', '  if n = 0: return (nothing to move)', '  hanoi(n-1, from, via, to): move the n-1 small disks out of the way', '  move disk n from `from` to `to`', '  hanoi(n-1, via, to, from): bring the small disks back on top', 'done: 2^n - 1 moves'],
    inputs: [{ key: 'disks', label: 'Number of disks', type: 'int', default: '3', lo: 0, hi: 6 }],
    presets: [
      { label: 'Four disks', values: { disks: '4' } },
      { label: 'One disk', values: { disks: '1' } },
      { label: 'No disks', values: { disks: '0' } },
    ],
    run({ disks }) {
      const n = disks;
      const peg = { A: [], B: [], C: [] };
      for (let d = n; d >= 1; d--) peg.A.push(d);
      const moves = [], frames = [];
      const snap = (line, note, hl) => {
        if (frames.length >= 1200) return;
        frames.push({
          line, note,
          rows: ['A', 'B', 'C'].map((k) => ({ label: 'Peg ' + k, cells: peg[k].slice(), idx: false, hl: Object.assign({}, (hl && hl[k]) || {}) })),
        });
      };
      const solve = (k, from, to, via) => {
        if (k === 0) return;
        if (k >= 2) snap(2, `To move ${k} disks from ${from} to ${to}, first move the top ${k - 1} out of the way, to ${via}.`, null);
        solve(k - 1, from, via, to);
        const d = peg[from].pop();
        peg[to].push(d);
        moves.push([d, from, to]);
        snap(3, `Move disk ${d} from ${from} to ${to}.`, { [to]: { [peg[to].length - 1]: 'write' } });
        solve(k - 1, via, to, from);
      };
      snap(0, `Start: ${plural(n, 'disk')} on peg A, largest at the bottom. Move them all to peg C, one disk at a time, never putting a larger disk on a smaller one.`, null);
      solve(n, 'A', 'C', 'B');
      snap(5, `Done in ${moves.length} moves, which is 2^${n} − 1.`, null);
      return { frames, result: moves.map((m) => m.slice()) };
    },
    gen(r) { return { disks: Math.floor(r() * 5) }; },
    tests: [
      { input: { disks: 3 }, expect: [[1, 'A', 'C'], [2, 'A', 'B'], [1, 'C', 'B'], [3, 'A', 'C'], [1, 'B', 'A'], [2, 'B', 'C'], [1, 'A', 'C']] },
      { input: { disks: 1 }, expect: [[1, 'A', 'C']] },
      { input: { disks: 2 }, expect: [[1, 'A', 'B'], [2, 'A', 'C'], [1, 'B', 'C']] },
      { input: { disks: 0 }, expect: [] },
    ],
  });

  /* ---------- graph: closest pair of points (divide and conquer) ---------- */
  A.add({
    id: 'closest-pair', name: 'Closest pair of points (divide and conquer)', domain: 'dsa', skill: 'dsa.paradigms', view: 'graph', family: 'Divide and conquer',
    summary: 'Given points in a plane, find the two that are closest together. Sort the points by x and split them into a left half and a right half. Solve each half. The answer is either the closer of the two half answers, or a pair that straddles the split line. Only points within the best distance of that line can form such a pair, and sorting them by y means each point needs to be compared with only a few neighbours. Checking only that strip keeps the work far below the quadratic search of comparing every pair. The lab re-sorts each strip, so its running time is n log² n; the textbook version merges sorted halves to reach n log n.',
    complexity: [['Time', 'O(n log² n) in this lab (each strip is sorted again); the textbook O(n log n) reuses sorted halves'], ['Extra space', 'O(n)'], ['Base case', 'up to 3 points are checked by brute force']],
    code: ['sort the points by x (ties: by y)', 'closest(points): if there are 3 or fewer, check every pair', '  split at the middle x: solve the left half and the right half', '  best = the smaller of the two half answers', '  strip = points within distance best of the split line, sorted by y', '  for each strip point, check only the next strip points while their y gap is below best', 'done: report the smallest distance found'],
    inputs: [
      { key: 'xs', label: 'x coordinates (up to 8 points)', type: 'numbers', default: '0 3 1 6 5 2', max: 8, min: 0, lo: -20, hi: 20, int: true },
      { key: 'ys', label: 'y coordinates (same order)', type: 'numbers', default: '0 4 1 0 5 2', max: 8, min: 0, lo: -20, hi: 20, int: true },
    ],
    presets: [
      { label: 'Default cloud', values: { xs: '0 3 1 6 5 2', ys: '0 4 1 0 5 2' } },
      { label: 'Two far apart', values: { xs: '0 20', ys: '0 20' } },
      { label: 'Two on one spot', values: { xs: '2 2 9', ys: '2 2 9' } },
    ],
    run({ xs, ys }) {
      if (xs.length !== ys.length) throw new Error('Give one y value for each x value.');
      const n = xs.length;
      const P = xs.map((x, i) => ({ id: 'P' + (i + 1), x, y: ys[i], no: i }));
      const minX = n ? Math.min(...xs) : 0, minY = n ? Math.min(...ys) : 0;
      const spX = (n ? Math.max(...xs) - minX : 0) || 1, spY = (n ? Math.max(...ys) - minY : 0) || 1;
      const pos = (p) => ({ x: 0.08 + (0.84 * (p.x - minX)) / spX, y: 0.1 + (0.8 * (p.y - minY)) / spY });
      const sqd = (a, b) => (a.x - b.x) ** 2 + (a.y - b.y) ** 2;
      const frames = [];
      let best = { d2: Infinity, pair: null };
      const snap = (line, note, hl, cand) => {
        if (frames.length >= 1200) return;
        const edges = [], eh = {};
        const add = (pr, kind) => {
          if (!pr) return;
          const k = H.ek(pr[0].id, pr[1].id);
          if (eh[k]) return;
          eh[k] = kind;
          edges.push([pr[0].id, pr[1].id, r2(Math.sqrt(sqd(pr[0], pr[1])))]);
        };
        add(best.pair, 'done');
        if (cand) add(cand, 'active');
        frames.push({
          line, note, weighted: true,
          nodes: P.map((p) => ({ id: p.id, label: p.id, x: pos(p).x, y: pos(p).y })),
          edges, edgeHl: eh,
          nodeHl: Object.assign({}, hl || {}),
          nodeLabel: Object.fromEntries(P.map((p) => [p.id, `(${p.x}, ${p.y})`])),
        });
      };
      const hlOf = (list, kind) => Object.fromEntries(list.map((p) => [p.id, kind]));
      const solve = (arr) => {
        if (arr.length <= 3) {
          for (let i = 0; i < arr.length; i++) {
            for (let j = i + 1; j < arr.length; j++) {
              const a = arr[i], b = arr[j], v = sqd(a, b), pr = [a, b], dist = r2(Math.sqrt(v));
              if (v < best.d2) {
                best = { d2: v, pair: pr };
                snap(1, `Check ${a.id} and ${b.id}: distance ${dist}. This is the best so far.`, hlOf(arr, 'frontier'), pr);
              } else {
                snap(1, `Check ${a.id} and ${b.id}: distance ${dist}. Not better than the best.`, hlOf(arr, 'frontier'), pr);
              }
            }
          }
          return;
        }
        const mid = Math.floor(arr.length / 2), midX = arr[mid].x;
        const left = arr.slice(0, mid), right = arr.slice(mid);
        const halves = Object.assign(hlOf(left, 'low'), hlOf(right, 'high'));
        snap(2, `Split at x = ${midX}: left half ${left.map((p) => p.id).join(', ')}; right half ${right.map((p) => p.id).join(', ')}.`, halves, null);
        solve(left);
        solve(right);
        snap(3, `Best from the two halves: distance ${r2(Math.sqrt(best.d2))}.`, halves, best.pair);
        const strip = arr.filter((p) => (p.x - midX) ** 2 < best.d2).sort((a, b) => a.y - b.y || a.x - b.x || a.id.localeCompare(b.id));
        snap(4, `Strip: points within ${r2(Math.sqrt(best.d2))} of the split line, sorted by y: ${strip.map((p) => p.id).join(', ') || 'none'}. Only these can form a closer pair across the line.`, hlOf(strip, 'frontier'), best.pair);
        for (let i = 0; i < strip.length; i++) {
          for (let j = i + 1; j < strip.length && (strip[j].y - strip[i].y) ** 2 < best.d2; j++) {
            const a = strip[i], b = strip[j], v = sqd(a, b), pr = [a, b], dist = r2(Math.sqrt(v));
            if (v < best.d2) {
              best = { d2: v, pair: pr };
              snap(5, `${a.id} and ${b.id} are closer: distance ${dist}. New best.`, hlOf(pr, 'frontier'), pr);
            } else {
              snap(5, `${a.id} and ${b.id}: distance ${dist}, not better.`, hlOf(pr, 'frontier'), pr);
            }
          }
        }
      };
      if (n < 2) {
        snap(0, 'Sort the points by x. With fewer than two points there is nothing to sort or compare.', {}, null);
        snap(6, 'Fewer than two points, so there is no pair to compare. The answer is null.', {}, null);
        return { frames, result: null };
      }
      const sorted = P.slice().sort((a, b) => a.x - b.x || a.y - b.y || a.no - b.no);
      snap(0, `Sort the points by x: ${sorted.map((p) => p.id).join(', ')}.`, {}, null);
      solve(sorted);
      const distance = r2(Math.sqrt(best.d2));
      snap(6, `Done. The closest pair is ${best.pair[0].id} and ${best.pair[1].id}, at distance ${distance}.`, Object.fromEntries(best.pair.map((p) => [p.id, 'done'])), best.pair);
      return { frames, result: { distance } };
    },
    gen(r) {
      const k = Math.floor(r() * 8), xs = [], ys = [];
      for (let i = 0; i < k; i++) { xs.push(Math.floor(r() * 21) - 10); ys.push(Math.floor(r() * 21) - 10); }
      return { xs, ys };
    },
    tests: [
      { input: { xs: [0, 3, 1, 6, 5, 2], ys: [0, 4, 1, 0, 5, 2] }, expect: { distance: 1.41 } },
      { input: { xs: [0], ys: [0] }, expect: null },
      { input: { xs: [], ys: [] }, expect: null },
      { input: { xs: [0, 3], ys: [0, 4] }, expect: { distance: 5 } },
      { input: { xs: [1, 1, 4], ys: [1, 1, 4] }, expect: { distance: 0 } },
    ],
  });

  /* ---------- tree: Karatsuba multiplication (divide and conquer) ---------- */
  A.add({
    id: 'karatsuba', name: 'Karatsuba multiplication', domain: 'dsa', skill: 'dsa.paradigms', view: 'tree', family: 'Divide and conquer',
    summary: 'Multiply two whole numbers by splitting each into a high part and a low part. The schoolbook method needs four smaller products. Karatsuba notices that the middle term can be recovered from one more product: the sum of the high and low parts of the first number, times the sum of the high and low parts of the second, minus the two products already computed. That makes three recursive products instead of four, so the work grows like n to the power 1.58 instead of n squared. The tree below shows every recursive call.',
    complexity: [['Time', 'O(n^log2(3)), about O(n^1.58), for n-digit numbers'], ['Extra space', 'O(n) for the recursion'], ['Base case', 'two one-digit numbers are multiplied directly']],
    code: ['karatsuba(x, y):', '  if x and y each have one digit: return x * y', '  m = half the digit count of the longer number; x = a*10^m + b and y = c*10^m + d', '  z2 = karatsuba(a, c); z0 = karatsuba(b, d)', '  z1 = karatsuba(a + b, c + d) - z2 - z0', '  return z2*10^(2m) + z1*10^m + z0', 'done: the product'],
    inputs: [
      { key: 'x', label: 'First number (0 to 9999)', type: 'int', default: '1234', lo: 0, hi: 9999 },
      { key: 'y', label: 'Second number (0 to 9999)', type: 'int', default: '5678', lo: 0, hi: 9999 },
    ],
    presets: [
      { label: '12 × 34', values: { x: '12', y: '34' } },
      { label: 'Largest 4-digit pair', values: { x: '9999', y: '9999' } },
      { label: 'Zero times a number', values: { x: '0', y: '5678' } },
    ],
    run({ x, y }) {
      const frames = [], N = {}, done = {};
      let cnt = 0;
      const snap = (line, note, cur) => {
        if (frames.length >= 1200) return;
        frames.push({
          line, note, root: 'k0',
          nodes: Object.values(N).map((n) => ({ id: n.id, label: n.label, children: n.children.slice(), edgeLabels: n.edgeLabels.slice(), note: n.note })),
          hl: Object.assign({}, done, cur != null ? { [cur]: 'active' } : {}),
        });
      };
      const mul = (a, b, parent, edge) => {
        const id = 'k' + cnt++;
        N[id] = { id, label: `${a} × ${b}`, children: [], edgeLabels: [], note: undefined };
        if (parent != null) { N[parent].children.push(id); N[parent].edgeLabels.push(edge); }
        if (a < 10 && b < 10) {
          const p = a * b;
          N[id].note = `= ${p}`;
          snap(1, `${a} and ${b} each have one digit, so multiply them directly: ${p}.`, id);
          done[id] = 'done';
          return p;
        }
        const L = Math.max(String(a).length, String(b).length), m = Math.floor(L / 2), P = 10 ** m;
        const a1 = Math.floor(a / P), a0 = a % P, b1 = Math.floor(b / P), b0 = b % P;
        snap(2, `${a} = ${a1}·10^${m} + ${a0} and ${b} = ${b1}·10^${m} + ${b0}. Split both numbers, keeping the last ${m} digit(s) in the low part.`, id);
        const z2 = mul(a1, b1, id, `${a1}×${b1}`);
        const z0 = mul(a0, b0, id, `${a0}×${b0}`);
        snap(3, `z2 = ${z2} and z0 = ${z0}. One more product gives the middle term.`, id);
        const zs = mul(a1 + a0, b1 + b0, id, `(${a1}+${a0})×(${b1}+${b0})`);
        const z1 = zs - z2 - z0;
        snap(4, `Middle term: ${zs} − ${z2} − ${z0} = ${z1}. Three products (z2, z0 and this one) replace the schoolbook four.`, id);
        const p = z2 * 10 ** (2 * m) + z1 * P + z0;
        N[id].note = `= ${p}`;
        snap(5, `Combine: ${z2}·10^${2 * m} + ${z1}·10^${m} + ${z0} = ${p}.`, id);
        done[id] = 'done';
        return p;
      };
      const p = mul(x, y, null, '');
      snap(6, `Done: ${x} × ${y} = ${p}.`, null);
      return { frames, result: p };
    },
    gen(r) { return { x: Math.floor(r() * 1000), y: Math.floor(r() * 1000) }; },
    tests: [
      { input: { x: 1234, y: 5678 }, expect: 7006652 },
      { input: { x: 0, y: 5678 }, expect: 0 },
      { input: { x: 7, y: 8 }, expect: 56 },
      { input: { x: 99, y: 99 }, expect: 9801 },
    ],
  });

  /* ---------- table: fast exponentiation (square and multiply) ---------- */
  A.add({
    id: 'fast-power', name: 'Fast exponentiation (square and multiply)', domain: 'dsa', skill: 'dsa.paradigms', view: 'table', family: 'Divide and conquer',
    summary: 'Compute base to the power e without multiplying base by itself e times. Look at the lowest bit of e: if it is 1, multiply the result by the current base. Then square the base and shift e right by one bit, which halves it. Each step halves the exponent, so only about log2(e) steps are needed. The table shows the exponent, its lowest bit, the result and the base after every step.',
    complexity: [['Time', 'O(log e) multiplications'], ['Extra space', 'O(1) with the loop version'], ['Convention', '0 to the power 0 is 1']],
    code: ['r = 1; b = base; e = exponent', 'while e > 0:', '  if e is odd (lowest bit 1): r = r * b', '  b = b * b; e = e shifted right by one bit (e div 2)', 'done: r = base^exponent'],
    inputs: [
      { key: 'base', label: 'Base (0 to 9)', type: 'int', default: '3', lo: 0, hi: 9 },
      { key: 'exp', label: 'Exponent (0 to 15)', type: 'int', default: '13', lo: 0, hi: 15 },
    ],
    presets: [
      { label: 'Power of two', values: { base: '2', exp: '10' } },
      { label: 'Exponent zero', values: { base: '7', exp: '0' } },
      { label: 'Largest case', values: { base: '9', exp: '15' } },
    ],
    run({ base, exp }) {
      const cols = ['Exponent e', 'Lowest bit of e', 'Result r', 'Base b'];
      const labels = ['Start'], rows = [];
      let e = exp, b = base, r = 1;
      const frames = [];
      const snap = (line, note, hl) => {
        if (frames.length >= 1200) return;
        frames.push({ line, note, cols, corner: 'State', rowLabels: labels.slice(), rows: rows.map((row) => row.slice()), hl: Object.assign({}, hl || {}) });
      };
      const top = () => rows.length - 1;
      rows.push([e, e % 2, r, b]);
      snap(0, `Start with r = 1, b = ${b} and e = ${e}. The loop reads the bits of e from the lowest one.`, {});
      let step = 0;
      while (e > 0) {
        step++;
        const bit = e % 2;
        snap(1, `e = ${e} is not 0. Its lowest bit is ${bit}.`, { [top() + ',0']: 'active', [top() + ',1']: 'active' });
        if (bit === 1) r *= b;
        b *= b;
        e = Math.floor(e / 2);
        labels.push('Step ' + step);
        rows.push([e, e % 2, r, b]);
        snap(2, bit === 1 ? `The bit is 1, so r takes a factor of the base: r = ${r}.` : `The bit is 0, so skip the multiply. r stays ${r}.`, { [top() + ',2']: bit === 1 ? 'write' : 'miss' });
        snap(3, `Square the base: b = ${b}. Drop the lowest bit of e: e = ${e}.`, { [top() + ',3']: 'done' });
      }
      snap(4, `e = 0, so stop. ${base} to the power ${exp} is ${r}.`, { [top() + ',2']: 'done' });
      return { frames, result: r };
    },
    gen(r) { return { base: Math.floor(r() * 10), exp: Math.floor(r() * 16) }; },
    tests: [
      { input: { base: 3, exp: 13 }, expect: 1594323 },
      { input: { base: 2, exp: 0 }, expect: 1 },
      { input: { base: 0, exp: 0 }, expect: 1 },
      { input: { base: 5, exp: 1 }, expect: 5 },
      { input: { base: 2, exp: 10 }, expect: 1024 },
    ],
  });

  /* ---------- grid: maze solving by backtracking (depth-first, undo on dead end) ---------- */
  const MOVES = [[-1, 0, 'up'], [0, 1, 'right'], [1, 0, 'down'], [0, -1, 'left']];
  A.add({
    id: 'maze-backtracking', name: 'Maze solving by backtracking', domain: 'dsa', skill: 'dsa.paradigms', view: 'grid', family: 'Backtracking',
    summary: 'Find a path from S to G through open cells. Walk forward, trying the directions up, right, down and left in that order. Mark each cell as you enter it. If every direction from a cell fails, unmark it and step back: this is backtracking. The first path that reaches G is returned, so the answer depends on the direction order, which is fixed here.',
    complexity: [['Time, worst', 'exponential in the number of open cells (all simple paths)'], ['Space', 'O(cells) for the path and the recursion'], ['Limit', 'mazes are at most 4 × 4 here']],
    code: ['find S and G', 'walk(cell): mark the cell as on the path', '  if the cell is G: success, stop', '  for each direction in the order up, right, down, left:', '    if the next cell is open and not on the path: step into it', '    if the walk from there succeeded: return success', '  dead end: unmark the cell and step back', 'done: the path from S to G, or no path'],
    inputs: [{ key: 'maze', label: 'Maze (rows split by /; # wall, . open, S start, G goal)', type: 'text', default: 'S.#./.##./...#/##.G', max: 19 }],
    presets: [
      { label: 'Default maze', values: { maze: 'S.#./.##./...#/##.G' } },
      { label: 'No way through', values: { maze: 'S#../##../...G' } },
      { label: 'Open room', values: { maze: 'S.../..../..../...G' } },
    ],
    run({ maze }) {
      const rows = String(maze).split('/');
      const W = rows[0].length, HT = rows.length;
      if (W < 1 || W > 4 || HT > 4) throw new Error('The maze can be at most 4 × 4.');
      if (rows.some((row) => row.length !== W)) throw new Error('Every row needs the same length.');
      const grid = rows.join('').split('');
      if (grid.some((ch) => '#.SG'.indexOf(ch) < 0)) throw new Error('Use only #, ., S and G.');
      const sIdx = grid.indexOf('S'), gIdx = grid.indexOf('G');
      if (grid.filter((c) => c === 'S').length !== 1 || grid.filter((c) => c === 'G').length !== 1) throw new Error('Put exactly one S (start) and one G (goal) in the maze.');
      const frames = [];
      const onPath = new Set(), dead = new Set(), path = [];
      const snap = (line, note, cur) => {
        if (frames.length >= 1200) return;
        const hl = {};
        dead.forEach((i) => { hl[i] = 'removed'; });
        path.forEach((i) => { hl[i] = 'visited'; });
        if (cur != null) hl[cur] = 'active';
        frames.push({ line, note, w: W, h: HT, cells: grid.slice(), hl });
      };
      const dfs = (r, c) => {
        const id = r * W + c;
        dead.delete(id);
        path.push(id); onPath.add(id);
        snap(1, `Enter (row ${r + 1}, column ${c + 1}) and mark it as on the path.`, id);
        if (id === gIdx) {
          snap(2, 'This cell is G, the goal. The path so far is the answer.', id);
          return true;
        }
        for (const [dr, dc, name] of MOVES) {
          const nr = r + dr, nc = c + dc;
          if (nr < 0 || nc < 0 || nr >= HT || nc >= W) { snap(4, `Try ${name}: that is off the board.`, id); continue; }
          const nid = nr * W + nc;
          if (grid[nid] === '#') { snap(4, `Try ${name}: a wall, so skip it.`, id); continue; }
          if (onPath.has(nid)) { snap(4, `Try ${name}: already on the path, so skip it.`, id); continue; }
          snap(4, `Try ${name}: open. Step into it.`, id);
          if (dfs(nr, nc)) return true;
        }
        path.pop(); onPath.delete(id); dead.add(id);
        snap(6, 'Every direction from here failed. Unmark this cell and step back.', id);
        return false;
      };
      snap(0, `Start at S (row ${Math.floor(sIdx / W) + 1}, column ${(sIdx % W) + 1}) and look for G.`, null);
      const found = dfs(Math.floor(sIdx / W), sIdx % W);
      if (found) {
        const hl = {};
        path.forEach((i) => { hl[i] = 'path'; });
        frames.push({ line: 7, note: `Done: a path of ${plural(path.length, 'cell')} from S to G.`, w: W, h: HT, cells: grid.slice(), hl });
        return { frames, result: path.map((i) => [Math.floor(i / W), i % W]) };
      }
      snap(7, 'Every route from S is blocked, so there is no path to G.', null);
      return { frames, result: null };
    },
    gen(r) {
      const w = 2 + Math.floor(r() * 3), HT = 1 + Math.floor(r() * 4), n = w * HT;
      const s = Math.floor(r() * n);
      let g = Math.floor(r() * (n - 1));
      if (g >= s) g++;
      const cells = [];
      for (let i = 0; i < n; i++) cells.push(i === s ? 'S' : i === g ? 'G' : (r() < 0.3 ? '#' : '.'));
      const rowsOut = [];
      for (let y = 0; y < HT; y++) rowsOut.push(cells.slice(y * w, (y + 1) * w).join(''));
      return { maze: rowsOut.join('/') };
    },
    tests: [
      { input: { maze: 'S.#./.##./...#/##.G' }, expect: [[0, 0], [1, 0], [2, 0], [2, 1], [2, 2], [3, 2], [3, 3]] },
      { input: { maze: 'SG' }, expect: [[0, 0], [0, 1]] },
      { input: { maze: 'S#../##../...G' }, expect: null },
      { input: { maze: 'S.G' }, expect: [[0, 0], [0, 1], [0, 2]] },
    ],
  });
})();

/* Algorithm Lab, group os-sched: CPU scheduling policies. Each entry draws a Gantt chart and a
   result table, like the fcfs entry in examples.js. Conventions (time units, ties, queue order)
   are written in docs/algo_specs/os-sched.md. Process names are P1, P2, ... in input order. */
(function () {
  'use strict';
  const A = (typeof window !== 'undefined' ? window : globalThis).NXALGO;
  const { H } = A;

  const r2 = (x) => Math.round(x * 100) / 100;
  const MAX_FRAMES = 1000;
  const COLS = ['Process', 'Arrival', 'Burst', 'Finish', 'Turnaround', 'Waiting'];
  const MLFQ_Q = [2, 4, 8];
  const MLFQ_BOOST = 20;

  /* ---------- inputs ---------- */
  const arrivalIn = (d) => ({ key: 'arrival', label: 'Arrival times (P1, P2, …)', type: 'numbers', default: d, max: 8, int: true, lo: 0, hi: 30 });
  const burstIn = (d) => ({ key: 'burst', label: 'Burst times (same order)', type: 'numbers', default: d, max: 8, int: true, lo: 1, hi: 20 });
  const priorityIn = (d) => ({ key: 'priority', label: 'Priority, lower number = more urgent (same order)', type: 'numbers', default: d, max: 8, int: true, lo: 1, hi: 9 });
  const ticketsIn = (d) => ({ key: 'tickets', label: 'Tickets (same order)', type: 'numbers', default: d, max: 8, int: true, lo: 1, hi: 20 });
  const quantumIn = (d) => ({ key: 'quantum', label: 'Time quantum', type: 'int', default: d, lo: 1, hi: 10 });
  const seedIn = (d) => ({ key: 'seed', label: 'Random seed', type: 'int', default: d, lo: 1, hi: 99999 });
  const execIn = (d) => ({ key: 'burst', label: 'Execution time of each task (same order)', type: 'numbers', default: d, max: 3, int: true, lo: 1, hi: 12 });
  const periodIn = (d) => ({ key: 'period', label: 'Period of each task (same order)', type: 'numbers', default: d, max: 3, int: true, lo: 2, hi: 12 });

  /* ---------- generators (seeded, small) ---------- */
  const gen1 = (r) => { const k = 1 + Math.floor(r() * 6); return { arrival: H.ints(r, k, 0, 12), burst: H.ints(r, k, 1, 9) }; };
  const genWith = (extra) => (r) => { const g = gen1(r); extra(g, r); return g; };
  const genTasks = (r) => { const k = 1 + Math.floor(r() * 3); return { burst: H.ints(r, k, 1, 4), period: H.ints(r, k, 2, 8) }; };

  /* ---------- shared pieces ---------- */
  // Jobs from parallel input lists. x is the optional extra column (priority, or tickets).
  function jobsOf(arrival, burst, x) {
    if (arrival.length !== burst.length) throw new Error('Give one burst time per arrival time.');
    if (x && x.length !== arrival.length) throw new Error('Give one value per process.');
    return arrival.map((a, i) => ({ name: 'P' + (i + 1), a, b: burst[i], x: x ? x[i] : 0, i }));
  }

  // The result table under the Gantt chart. fin[name] is the finish time once a job has finished.
  function rowsFor(P, fin) {
    return () => P.map((p) => {
      const f = fin[p.name];
      return f == null ? [p.name, p.a, p.b, '', '', ''] : [p.name, p.a, p.b, f, f - p.a, f - p.a - p.b];
    });
  }

  // Frames and Gantt segments. A unit of time that continues the same label extends the segment.
  function timeline(cols, rowsOf) {
    const segs = [], frames = [];
    return {
      add(label, from, to) {
        if (to <= from) return;
        const last = segs[segs.length - 1];
        if (last && last.label === label && last.end === from) last.end = to;
        else segs.push({ start: from, end: to, label });
      },
      snap(line, now, note, extra) {
        if (frames.length >= MAX_FRAMES) return;
        const f = { line, note, segments: segs.map((s) => ({ start: s.start, end: s.end, label: s.label })), end: 1, now, also: [{ view: 'table', cols, rows: rowsOf() }] };
        if (extra) Object.assign(f, extra);
        frames.push(f);
      },
      close(T) { frames.forEach((f) => { f.end = Math.max(1, T); }); return frames; },
    };
  }

  // The answer every CPU policy returns. order lists the job names in the order they finish.
  function summary(P, fin) {
    const order = P.slice().sort((x, y) => fin[x.name] - fin[y.name]).map((p) => p.name);
    const waiting = P.map((p) => fin[p.name] - p.a - p.b);
    const total = waiting.reduce((s, w) => s + w, 0);
    return { order, waiting, avgWaiting: P.length ? r2(total / P.length) : 0 };
  }

  // Non-preemptive: when the CPU is free, the best ready job runs to the end.
  // better(x, y, t) is true when x should run before y at time t. Exact ties: earlier arrival, then lower number.
  function nonPreemptive(P, better, why, pick, intro) {
    const fin = {}, n = P.length, tl = timeline(COLS, rowsFor(P, fin)), done = new Set();
    let t = 0;
    tl.snap(0, 0, n ? intro : 'There are no processes, so there is nothing to schedule.');
    while (done.size < n) {
      const ready = P.filter((p) => !done.has(p.name) && p.a <= t);
      if (!ready.length) {
        const next = Math.min(...P.filter((p) => !done.has(p.name)).map((p) => p.a));
        tl.add(null, t, next);
        tl.snap(3, next, `Nothing has arrived yet, so the CPU idles from ${t} to ${next}.`);
        t = next;
        continue;
      }
      ready.sort((x, y) => (better(x, y, t) ? -1 : better(y, x, t) ? 1 : x.a - y.a || x.i - y.i));
      const best = ready[0], s = t;
      tl.snap(4, t, `Ready now: ${ready.map((p) => `${p.name} (${why(p, t)})`).join(', ')}. ${pick(best)}`);
      t += best.b;
      tl.add(best.name, s, t);
      fin[best.name] = t;
      done.add(best.name);
      tl.snap(5, t, `${best.name} runs from ${s} to ${t}. Turnaround ${t - best.a}, waiting ${t - best.a - best.b}.`);
    }
    const res = summary(P, fin);
    tl.snap(6, t, n ? `Average waiting ${res.avgWaiting}.` : 'Nothing to schedule.');
    return { frames: tl.close(t), result: res };
  }

  // Preemptive: at every time unit the CPU runs the ready job that ranks first.
  // rank(p, left) gives a number (smaller runs first). Exact ties: earlier arrival, then lower number.
  function preemptive(P, rank, why, intro) {
    const fin = {}, left = {}, n = P.length, tl = timeline(COLS, rowsFor(P, fin));
    P.forEach((p) => { left[p.name] = p.b; });
    let t = 0, cur = null, finished = 0;
    tl.snap(0, 0, n ? intro : 'There are no processes, so there is nothing to schedule.');
    while (finished < n) {
      P.forEach((p) => { if (p.a === t) tl.snap(2, t, `${p.name} arrives with ${left[p.name]} units to run and joins the ready jobs.`); });
      const ready = P.filter((p) => p.a <= t && left[p.name] > 0);
      if (!ready.length) {
        const next = Math.min(...P.filter((p) => left[p.name] > 0).map((p) => p.a));
        tl.add(null, t, next);
        tl.snap(3, next, `Nothing is ready, so the CPU idles from ${t} to ${next}.`);
        t = next; cur = null;
        continue;
      }
      ready.sort((x, y) => rank(x, left) - rank(y, left) || x.a - y.a || x.i - y.i);
      const best = ready[0];
      if (best !== cur) {
        tl.snap(4, t, cur && left[cur.name] > 0
          ? `${best.name} (${why(best, left)}) ranks above ${cur.name} (${why(cur, left)}), so it preempts ${cur.name}.`
          : `${best.name} (${why(best, left)}) ranks first among the ready jobs, so it gets the CPU.`);
        cur = best;
      }
      tl.add(best.name, t, t + 1);
      left[best.name]--;
      t++;
      if (left[best.name] === 0) {
        fin[best.name] = t; finished++; cur = null;
        tl.snap(5, t, `${best.name} finishes at ${t}.`);
      }
    }
    const res = summary(P, fin);
    tl.snap(6, t, n ? `Average waiting ${res.avgWaiting}.` : 'Nothing to schedule.');
    return { frames: tl.close(t), result: res };
  }

  // Periodic tasks, all released at time 0. Task i (numbered from 1) releases job k (k = 1, 2, ...)
  // at (k - 1) x period, due at k x period. The run covers one hyperperiod L, the LCM of the periods.
  function periodic(C, Tp, cmp, describe, head) {
    const n = C.length;
    const gcd = (a, b) => (b ? gcd(b, a % b) : a);
    const L = n ? Tp.reduce((acc, x) => (acc / gcd(acc, x)) * x, 1) : 0;
    const jobs = [];
    for (let i = 0; i < n; i++) {
      for (let k = 0; k * Tp[i] < L; k++) {
        jobs.push({ name: `P${i + 1}.${k + 1}`, task: i + 1, k, period: Tp[i], rel: k * Tp[i], dl: (k + 1) * Tp[i], rem: C[i], fin: null });
      }
    }
    let t = 0, cur = null, idle = false;
    const rowsOf = () => jobs.map((j) => {
      const status = j.fin != null ? (j.fin <= j.dl ? 'on time' : 'late') : (t >= j.dl ? 'missed' : '');
      return [j.name, j.rel, j.dl, j.fin == null ? '' : j.fin, status];
    });
    const tl = timeline(['Job', 'Release', 'Deadline', 'Finish', 'Status'], rowsOf);
    tl.snap(0, 0, n ? `${head} The run covers one hyperperiod: ${L} units.` : 'There are no tasks, so there is nothing to run.');
    for (t = 0; t < L; t++) {
      jobs.forEach((j) => { if (j.rel === t) tl.snap(2, t, `${j.name} is released: it needs ${j.rem} units and is due at ${j.dl}.`); });
      jobs.forEach((j) => { if (j.dl === t && j.fin == null) tl.snap(2, t, `${j.name} is still unfinished at its deadline ${t}, so it has missed.`); });
      const ready = jobs.filter((j) => j.rel <= t && j.rem > 0);
      if (!ready.length) {
        if (!idle) tl.snap(3, t, 'Nothing is ready, so the CPU is idle.');
        idle = true; cur = null;
        tl.add(null, t, t + 1);
        continue;
      }
      idle = false;
      ready.sort(cmp);
      const best = ready[0];
      if (best !== cur) {
        tl.snap(4, t, cur && cur.rem > 0
          ? `${best.name} (${describe(best)}) ranks above ${cur.name} (${describe(cur)}), so it preempts ${cur.name}.`
          : `${best.name} (${describe(best)}) ranks first among the ready jobs, so it gets the CPU.`);
        cur = best;
      }
      tl.add(best.name, t, t + 1);
      best.rem--;
      if (best.rem === 0) {
        best.fin = t + 1; cur = null;
        tl.snap(5, t + 1, `${best.name} finishes at ${t + 1}, ${best.fin <= best.dl ? `on time (due ${best.dl})` : `late (due ${best.dl})`}.`);
      }
    }
    const missed = jobs.filter((j) => j.fin == null || j.fin > j.dl).sort((x, y) => x.dl - y.dl || x.task - y.task).map((j) => j.name);
    tl.snap(6, L, missed.length ? `Missed: ${missed.join(', ')}.` : 'Every job met its deadline.');
    return { frames: tl.close(L), result: { hyperperiod: L, missed } };
  }

  const util = (C, Tp) => r2(C.reduce((s, c, i) => s + c / Tp[i], 0));

  /* ---------- non-preemptive and preemptive policies ---------- */
  A.add({
    id: 'sjf', name: 'Shortest job first (non-preemptive)', domain: 'os', skill: 'os.sched', view: 'gantt', family: 'CPU scheduling',
    summary: 'When the CPU is free, pick the job that has already arrived and has the shortest burst (the CPU time it needs in one go), then run it to the end. Short jobs no longer wait behind a long one, so the average waiting time drops. The weakness is that a long job can starve if short jobs keep arriving, and a job that has started cannot be paused. Because it cannot pause, it is not always optimal when jobs arrive at different times.',
    complexity: [['Decision cost', 'O(n) scan of the ready jobs'], ['Preemptive', 'no'], ['Optimal', 'lowest average waiting among non-preemptive orders, when all jobs are ready at time 0'], ['Weakness', 'long jobs can starve; not optimal when jobs arrive at different times']],
    code: ['time = 0', 'while some job is not done:', '  ready = jobs that have arrived and are not done', '  if ready is empty: the CPU idles until the next arrival', '  choose the ready job with the smallest burst (ties: earlier arrival, then lower number)', '  run it to completion: time = time + burst', 'done: waiting = finish − arrival − burst'],
    inputs: [arrivalIn('0 1 2 3'), burstIn('8 4 2 1')],
    presets: [
      { label: 'All arrive together', values: { arrival: '0 0 0', burst: '20 2 2' } },
      { label: 'Idle gap, then a short job', values: { arrival: '0 10', burst: '3 2' } },
      { label: 'Ties on burst', values: { arrival: '0 0 0', burst: '3 3 3' } },
    ],
    run({ arrival, burst }) {
      return nonPreemptive(jobsOf(arrival, burst), (x, y) => x.b < y.b, (p) => `burst ${p.b}`,
        (best) => `${best.name} has the shortest burst, so it goes next.`,
        'Nothing has run yet. When the CPU is free, it picks the ready job with the shortest burst and runs that job to the end. Short jobs go first so that fewer jobs wait behind a long one.');
    },
    gen: gen1,
    tests: [
      { input: { arrival: [0, 1, 2, 3], burst: [8, 4, 2, 1] }, expect: { order: ['P1', 'P4', 'P3', 'P2'], waiting: [0, 10, 7, 5], avgWaiting: 5.5 } },
      { input: { arrival: [0, 0, 0], burst: [3, 3, 3] }, expect: { order: ['P1', 'P2', 'P3'], waiting: [0, 3, 6], avgWaiting: 3 } },
      { input: { arrival: [0, 10], burst: [3, 2] }, expect: { order: ['P1', 'P2'], waiting: [0, 0], avgWaiting: 0 } },
      { input: { arrival: [0, 5, 5], burst: [6, 1, 2] }, expect: { order: ['P1', 'P2', 'P3'], waiting: [0, 1, 2], avgWaiting: 1 } },
      { input: { arrival: [], burst: [] }, expect: { order: [], waiting: [], avgWaiting: 0 } },
    ],
  });

  A.add({
    id: 'srtf', name: 'Shortest remaining time first (preemptive SJF)', domain: 'os', skill: 'os.sched', view: 'gantt', family: 'CPU scheduling',
    summary: 'The preemptive form of shortest job first. Time moves one unit at a time, and at each unit the CPU runs the arrived job with the least time left. When a new job arrives with less time left than the running job, the running job is paused and the new one takes over. A tie does not pause the running job, so the earlier arrival keeps the CPU. This gives the lowest average turnaround time, but it needs to know how much work each job still has, and long jobs can starve.',
    complexity: [['Decision cost', 'O(n) per time unit in this model'], ['Preemptive', 'yes, at an arrival with less time left'], ['Optimal', 'lowest average turnaround of any schedule'], ['Weakness', 'needs the time left of every job; long jobs can starve']],
    code: ['time = 0; each job needs its full burst', 'while some job is not done:', '  ready = arrived jobs that still need time', '  if ready is empty: the CPU idles until the next arrival', '  run the ready job with the least time left for 1 unit (ties: earlier arrival, then lower number)', '  if that job has no time left, it finishes', 'done: waiting = finish − arrival − burst'],
    inputs: [arrivalIn('0 1 2 3'), burstIn('8 4 2 1')],
    presets: [
      { label: 'Short job arrives later', values: { arrival: '0 2', burst: '7 2' } },
      { label: 'Tie: earlier arrival keeps the CPU', values: { arrival: '0 0', burst: '2 2' } },
      { label: 'Long job arrives first', values: { arrival: '0 1 2', burst: '9 3 1' } },
    ],
    run({ arrival, burst }) {
      return preemptive(jobsOf(arrival, burst), (p, left) => left[p.name], (p, left) => `${left[p.name]} units left`,
        'Time moves one unit at a time. At each unit the CPU runs the ready job with the least time left. A job that arrives with less time left than the running job takes the CPU at once.');
    },
    gen: gen1,
    tests: [
      { input: { arrival: [0, 1, 2, 3], burst: [8, 4, 2, 1] }, expect: { order: ['P3', 'P4', 'P2', 'P1'], waiting: [7, 3, 0, 1], avgWaiting: 2.75 } },
      { input: { arrival: [0, 0], burst: [2, 2] }, expect: { order: ['P1', 'P2'], waiting: [0, 2], avgWaiting: 1 } },
      { input: { arrival: [0, 1], burst: [3, 3] }, expect: { order: ['P1', 'P2'], waiting: [0, 2], avgWaiting: 1 } },
      { input: { arrival: [0], burst: [5] }, expect: { order: ['P1'], waiting: [0], avgWaiting: 0 } },
      { input: { arrival: [], burst: [] }, expect: { order: [], waiting: [], avgWaiting: 0 } },
    ],
  });

  A.add({
    id: 'priority-np', name: 'Priority scheduling (non-preemptive)', domain: 'os', skill: 'os.sched', view: 'gantt', family: 'CPU scheduling',
    summary: 'Each job has a priority number, and a lower number means more urgent, so priority 1 beats priority 4. When the CPU is free, the arrived job with the highest priority runs to the end, and a running job is never paused. Ties go to the earlier arrival, then to the lower process number. Urgent work is served first, but a low-priority job can wait a very long time.',
    complexity: [['Decision cost', 'O(n) scan per dispatch'], ['Preemptive', 'no'], ['Weakness', 'low-priority jobs can starve']],
    code: ['time = 0', 'while some job is not done:', '  ready = jobs that have arrived and are not done', '  if ready is empty: the CPU idles until the next arrival', '  choose the ready job with the lowest priority number (ties: earlier arrival, then lower number)', '  run it to completion: time = time + burst', 'done: waiting = finish − arrival − burst'],
    inputs: [arrivalIn('0 1 2 3'), burstIn('8 4 2 1'), priorityIn('3 1 4 2')],
    presets: [
      { label: 'Equal priorities: arrival order', values: { arrival: '0 0 0', burst: '4 3 2', priority: '2 2 2' } },
      { label: 'Urgent job waits for a running job', values: { arrival: '0 1', burst: '10 2', priority: '5 1' } },
    ],
    run({ arrival, burst, priority }) {
      return nonPreemptive(jobsOf(arrival, burst, priority), (x, y) => x.x < y.x, (p) => `priority ${p.x}`,
        (best) => `${best.name} has the highest priority (lowest number), so it goes next.`,
        'Nothing has run yet. When the CPU is free, it picks the ready job with the lowest priority number and runs that job to the end.');
    },
    gen: genWith((g, r) => { g.priority = H.ints(r, g.arrival.length, 1, 9); }),
    tests: [
      { input: { arrival: [0, 1, 2, 3], burst: [8, 4, 2, 1], priority: [3, 1, 4, 2] }, expect: { order: ['P1', 'P2', 'P4', 'P3'], waiting: [0, 7, 11, 9], avgWaiting: 6.75 } },
      { input: { arrival: [0, 0, 0], burst: [4, 3, 2], priority: [2, 2, 2] }, expect: { order: ['P1', 'P2', 'P3'], waiting: [0, 4, 7], avgWaiting: 3.67 } },
      { input: { arrival: [0, 10], burst: [3, 2], priority: [1, 1] }, expect: { order: ['P1', 'P2'], waiting: [0, 0], avgWaiting: 0 } },
      { input: { arrival: [0, 1], burst: [10, 2], priority: [5, 1] }, expect: { order: ['P1', 'P2'], waiting: [0, 9], avgWaiting: 4.5 } },
      { input: { arrival: [], burst: [], priority: [] }, expect: { order: [], waiting: [], avgWaiting: 0 } },
    ],
  });

  A.add({
    id: 'priority-p', name: 'Priority scheduling (preemptive)', domain: 'os', skill: 'os.sched', view: 'gantt', family: 'CPU scheduling',
    summary: 'The preemptive form of priority scheduling. Time moves one unit at a time, and at each unit the CPU runs the arrived job with the highest priority (lowest number). An urgent job that arrives during a long low-priority run takes the CPU at once. Ties go to the earlier arrival, then the lower process number. Low-priority jobs can starve; real systems fix this with aging, which this model does not use.',
    complexity: [['Decision cost', 'O(n) scan per time unit'], ['Preemptive', 'yes'], ['Weakness', 'low-priority jobs can starve (no aging here)']],
    code: ['time = 0; each job needs its full burst', 'while some job is not done:', '  ready = arrived jobs that still need time', '  if ready is empty: the CPU idles until the next arrival', '  run the ready job with the lowest priority number for 1 unit (ties: earlier arrival, then lower number)', '  if that job has no time left, it finishes', 'done: waiting = finish − arrival − burst'],
    inputs: [arrivalIn('0 1 2 3'), burstIn('8 4 2 1'), priorityIn('3 1 4 2')],
    presets: [
      { label: 'Urgent arrival preempts', values: { arrival: '0 1', burst: '4 1', priority: '3 1' } },
      { label: 'Equal priorities: no preemption', values: { arrival: '0 1', burst: '3 1', priority: '2 2' } },
    ],
    run({ arrival, burst, priority }) {
      return preemptive(jobsOf(arrival, burst, priority), (p) => p.x, (p, left) => `priority ${p.x}, ${left[p.name]} left`,
        'Time moves one unit at a time. Each job has a priority number, and a lower number is more urgent. At each unit the CPU runs the ready job with the lowest priority number.');
    },
    gen: genWith((g, r) => { g.priority = H.ints(r, g.arrival.length, 1, 9); }),
    tests: [
      { input: { arrival: [0, 1, 2, 3], burst: [8, 4, 2, 1], priority: [3, 1, 4, 2] }, expect: { order: ['P2', 'P4', 'P1', 'P3'], waiting: [5, 0, 11, 2], avgWaiting: 4.5 } },
      { input: { arrival: [0, 0, 0], burst: [4, 3, 2], priority: [2, 2, 2] }, expect: { order: ['P1', 'P2', 'P3'], waiting: [0, 4, 7], avgWaiting: 3.67 } },
      { input: { arrival: [0, 1], burst: [4, 1], priority: [3, 1] }, expect: { order: ['P2', 'P1'], waiting: [1, 0], avgWaiting: 0.5 } },
      { input: { arrival: [0, 1], burst: [3, 1], priority: [2, 2] }, expect: { order: ['P1', 'P2'], waiting: [0, 2], avgWaiting: 1 } },
      { input: { arrival: [], burst: [], priority: [] }, expect: { order: [], waiting: [], avgWaiting: 0 } },
    ],
  });

  A.add({
    id: 'hrrn', name: 'Highest response ratio next', domain: 'os', skill: 'os.sched', view: 'gantt', family: 'CPU scheduling',
    summary: 'Highest response ratio next is a non-preemptive scheduler that reduces the starvation problem of shortest job first. The response ratio is (time waited + burst) / burst. A job that waits longer gets a higher ratio, so an old long job eventually beats new short ones. When the CPU is free, the arrived job with the highest ratio runs to the end. Ties go to the earlier arrival, then the lower number.',
    complexity: [['Decision cost', 'O(n) scan per dispatch'], ['Preemptive', 'no'], ['Starvation', 'rare: a waiting job\'s ratio keeps rising until it is chosen']],
    code: ['time = 0', 'while some job is not done:', '  ready = jobs that have arrived and are not done', '  if ready is empty: the CPU idles until the next arrival', '  choose the ready job with the highest (time waited + burst) / burst (ties: earlier arrival, then lower number)', '  run it to completion: time = time + burst', 'done: waiting = finish − arrival − burst'],
    inputs: [arrivalIn('0 1 2 3'), burstIn('8 4 2 1')],
    presets: [
      { label: 'Ratio favours the job that waited', values: { arrival: '0 1 9', burst: '10 8 2' } },
      { label: 'Equal ratios: arrival order', values: { arrival: '0 0 0', burst: '2 2 2' } },
    ],
    run({ arrival, burst }) {
      return nonPreemptive(jobsOf(arrival, burst),
        (x, y, t) => (t - x.a + x.b) * y.b > (t - y.a + y.b) * x.b,
        (p, t) => `ratio ${r2((t - p.a + p.b) / p.b)}`,
        (best) => `${best.name} has the highest response ratio, (waited + burst) / burst, so it goes next.`,
        'Nothing has run yet. When the CPU is free, it picks the ready job with the highest response ratio and runs that job to the end.');
    },
    gen: gen1,
    tests: [
      { input: { arrival: [0, 1, 9], burst: [10, 8, 2] }, expect: { order: ['P1', 'P2', 'P3'], waiting: [0, 9, 9], avgWaiting: 6 } },
      { input: { arrival: [0, 0, 0], burst: [2, 2, 2] }, expect: { order: ['P1', 'P2', 'P3'], waiting: [0, 2, 4], avgWaiting: 2 } },
      { input: { arrival: [0, 0, 0], burst: [1, 3, 2] }, expect: { order: ['P1', 'P3', 'P2'], waiting: [0, 3, 1], avgWaiting: 1.33 } },
      { input: { arrival: [0, 5], burst: [2, 2] }, expect: { order: ['P1', 'P2'], waiting: [0, 0], avgWaiting: 0 } },
      { input: { arrival: [], burst: [] }, expect: { order: [], waiting: [], avgWaiting: 0 } },
    ],
  });

  /* ---------- round robin ---------- */
  A.add({
    id: 'round-robin', name: 'Round robin', domain: 'os', skill: 'os.sched', view: 'gantt', family: 'CPU scheduling',
    summary: 'Round robin gives each ready job the CPU for at most one fixed time quantum, then moves it to the back of the queue. No ready job waits longer than one full cycle of the queue, so response times stay short and fair. Choose the quantum with care: a very small one causes many context switches, and each real switch costs CPU time, while a very large one turns the scheme into first-come, first-served. Here switches cost no time, so only the order matters. A new arrival joins the queue before a job that has just used its quantum, and a job that is still running with an empty queue keeps the CPU.',
    complexity: [['Decision cost', 'O(1) per dispatch (FIFO queue)'], ['Preemptive', 'yes, at the end of each quantum'], ['Worst wait before a first run', 'at most (n − 1) × quantum, if each other job uses a full quantum']],
    code: ['queue = []; time = 0', 'while some job is not done:', '  add each job that arrives at this time to the back of the queue', '  if the running job has used its quantum: it goes to the back (or keeps the CPU if the queue is empty)', '  if nothing is running: take the front of the queue and restart its used count (the CPU idles if it is empty)', '  run the running job for 1 unit; if it has no time left, it finishes', 'done: waiting = finish − arrival − burst'],
    inputs: [arrivalIn('0 1 2 3'), burstIn('8 4 2 1'), quantumIn('2')],
    presets: [
      { label: 'Quantum 1: many switches', values: { arrival: '0 0 0', burst: '3 3 3', quantum: '1' } },
      { label: 'Arrival at the moment of a quantum end', values: { arrival: '0 2', burst: '4 2', quantum: '2' } },
      { label: 'Quantum larger than the bursts', values: { arrival: '0 0', burst: '2 3', quantum: '5' } },
    ],
    run({ arrival, burst, quantum }) {
      const P = jobsOf(arrival, burst), n = P.length, q = quantum;
      const fin = {}, left = {}, queue = [], tl = timeline(COLS, rowsFor(P, fin));
      P.forEach((p) => { left[p.name] = p.b; });
      const side = () => [{ label: 'Ready queue (front first)', items: queue.map((p) => p.name) }];
      let t = 0, cur = null, used = 0, finished = 0, idle = false;
      tl.snap(0, 0, n ? `Each ready job gets the CPU for at most ${q} units, then goes to the back of the queue.` : 'There are no processes, so there is nothing to schedule.', { side: side() });
      while (finished < n) {
        P.forEach((p) => {
          if (p.a === t) { queue.push(p); tl.snap(2, t, `${p.name} arrives and joins the back of the queue.`, { side: side() }); }
        });
        if (cur && used === q) {
          if (queue.length) {
            queue.push(cur);
            tl.snap(3, t, `${cur.name} has used its ${q} units, so it goes to the back of the queue.`, { side: side() });
            cur = null;
          } else {
            used = 0;
            tl.snap(3, t, `${cur.name} has used its ${q} units, but no other job is ready, so it keeps the CPU.`, { side: side() });
          }
        }
        if (!cur) {
          if (queue.length) {
            cur = queue.shift(); used = 0;
            tl.snap(4, t, `${cur.name} takes the CPU from the front of the queue for up to ${q} units.`, { side: side() });
          } else {
            if (!idle) tl.snap(4, t, 'The queue is empty, so the CPU is idle.', { side: side() });
            idle = true;
            tl.add(null, t, t + 1);
            t++;
            continue;
          }
        }
        idle = false;
        tl.add(cur.name, t, t + 1);
        left[cur.name]--; used++; t++;
        if (left[cur.name] === 0) {
          fin[cur.name] = t; finished++;
          tl.snap(5, t, `${cur.name} finishes at ${t}.`, { side: side() });
          cur = null;
        }
      }
      const res = summary(P, fin);
      tl.snap(6, t, n ? `Average waiting ${res.avgWaiting}.` : 'Nothing to schedule.');
      return { frames: tl.close(t), result: res };
    },
    gen: genWith((g, r) => { g.quantum = H.ints(r, 1, 1, 4)[0]; }),
    tests: [
      { input: { arrival: [0, 1, 2, 3], burst: [8, 4, 2, 1], quantum: 2 }, expect: { order: ['P3', 'P4', 'P2', 'P1'], waiting: [7, 6, 2, 5], avgWaiting: 5 } },
      { input: { arrival: [0], burst: [5], quantum: 2 }, expect: { order: ['P1'], waiting: [0], avgWaiting: 0 } },
      { input: { arrival: [0, 0], burst: [2, 3], quantum: 5 }, expect: { order: ['P1', 'P2'], waiting: [0, 2], avgWaiting: 1 } },
      { input: { arrival: [0, 0, 0], burst: [3, 3, 3], quantum: 1 }, expect: { order: ['P1', 'P2', 'P3'], waiting: [4, 5, 6], avgWaiting: 5 } },
      { input: { arrival: [0, 2], burst: [4, 2], quantum: 2 }, expect: { order: ['P2', 'P1'], waiting: [2, 0], avgWaiting: 1 } },
      { input: { arrival: [], burst: [], quantum: 2 }, expect: { order: [], waiting: [], avgWaiting: 0 } },
    ],
  });

  /* ---------- multilevel feedback queue ---------- */
  A.add({
    id: 'mlfq', name: 'Multilevel feedback queue', domain: 'os', skill: 'os.sched', view: 'gantt', family: 'CPU scheduling',
    summary: 'A multilevel feedback queue has several queues, each with its own priority. New jobs start at the top queue, which has the shortest quantum. A job that uses up its allotment at one level drops one level. The allotment counts all the time a job has spent at that level, even across preemptions, so short interactive work stays near the top and long CPU-heavy work sinks. At times 20, 40, 60 and so on (not at time 0), every unfinished job returns to the top, so no job starves at the bottom. This model has three levels with quanta of 2, 4 and 8, and the bottom level rotates after 8 units.',
    complexity: [['Decision cost', 'O(levels) per dispatch'], ['Preemptive', 'yes, when a higher queue becomes non-empty'], ['Goal', 'short jobs finish fast without knowing their burst lengths']],
    code: ['a new job enters the top queue (level 0)', 'while some job is not done:', '  at each time that is a multiple of 20 (not 0): boost, moving every unfinished job back to level 0', '  if a higher queue is not empty: preempt the running job (it keeps its time at its level)', '  take the front job of the highest non-empty queue (the CPU idles if none)', '  run it 1 unit; at its level allotment, drop one level (the bottom level rotates after 8 units)', 'done: waiting = finish − arrival − burst'],
    inputs: [arrivalIn('0 1 2 3'), burstIn('8 4 2 1')],
    presets: [
      { label: 'Long job sinks a level at a time', values: { arrival: '0', burst: '12' } },
      { label: 'Short job jumps ahead', values: { arrival: '0 3', burst: '10 2' } },
      { label: 'Two jobs at once', values: { arrival: '0 0', burst: '3 2' } },
    ],
    run({ arrival, burst }) {
      const P = jobsOf(arrival, burst), n = P.length;
      const fin = {}, left = {}, lev = {}, spent = {}, slice = {};
      P.forEach((p) => { left[p.name] = p.b; lev[p.name] = 0; spent[p.name] = 0; slice[p.name] = 0; });
      const qs = [[], [], []];
      let cur = null, t = 0, finished = 0, idle = false;
      const side = () => [
        { label: 'Running', items: cur ? [`${cur.name} (${spent[cur.name]} used at level ${lev[cur.name]})`] : [] },
        ...qs.map((q, L) => ({ label: `Level ${L} (quantum ${MLFQ_Q[L]})`, items: q.map((p) => `${p.name} (${spent[p.name]} used)`) })),
      ];
      const tl = timeline(COLS, rowsFor(P, fin));
      tl.snap(0, 0, n ? 'Three queues, from level 0 (top) to level 2 (bottom). New jobs start at level 0. The CPU serves the highest non-empty queue. A job that uses up its allotment at a level drops one level, and the allotment is the quantum of that level: 2, 4 and 8 units. The bottom level never drops, and there it rotates after 8 units.' : 'There are no processes, so there is nothing to schedule.', { side: side() });
      while (finished < n) {
        P.forEach((p) => {
          if (p.a === t) { qs[0].push(p); tl.snap(0, t, `${p.name} arrives and enters the top queue (level 0).`, { side: side() }); }
        });
        if (t > 0 && t % MLFQ_BOOST === 0) {
          const all = P.filter((p) => p.a <= t && left[p.name] > 0);
          qs[0] = all.slice(); qs[1] = []; qs[2] = [];
          all.forEach((p) => { lev[p.name] = 0; spent[p.name] = 0; });
          cur = null;
          tl.snap(2, t, `Boost: all ${all.length} unfinished jobs return to the top queue, so none can starve at the bottom.`, { side: side() });
        }
        const top = qs.findIndex((q) => q.length > 0);
        if (cur && top !== -1 && top < lev[cur.name]) {
          const winner = qs[top][0].name;
          qs[lev[cur.name]].push(cur);
          tl.snap(3, t, `${winner} is in level ${top}, above ${cur.name} (level ${lev[cur.name]}), so ${cur.name} is preempted and keeps its ${spent[cur.name]} used units at its level.`, { side: side() });
          cur = null;
        }
        if (!cur) {
          const L = qs.findIndex((q) => q.length > 0);
          if (L === -1) {
            if (!idle) tl.snap(4, t, 'No job is ready, so the CPU is idle.', { side: side() });
            idle = true;
            tl.add(null, t, t + 1);
            t++;
            continue;
          }
          cur = qs[L].shift(); slice[cur.name] = 0;
          tl.snap(4, t, `${cur.name} runs: level ${L} is the highest non-empty queue, and its quantum is ${MLFQ_Q[L]}.`, { side: side() });
        }
        idle = false;
        const name = cur.name, L = lev[name];
        tl.add(name, t, t + 1);
        left[name]--; spent[name]++; slice[name]++; t++;
        if (left[name] === 0) {
          fin[name] = t; finished++; cur = null;
          tl.snap(5, t, `${name} finishes at ${t}.`, { side: side() });
        } else if (L < 2 && spent[name] === MLFQ_Q[L]) {
          lev[name] = L + 1; spent[name] = 0; qs[L + 1].push(cur); cur = null;
          tl.snap(5, t, `${name} has used its ${MLFQ_Q[L]} units at level ${L}, so it drops to level ${L + 1}.`, { side: side() });
        } else if (L === 2 && slice[name] === MLFQ_Q[2]) {
          qs[2].push(cur); cur = null;
          tl.snap(5, t, `${name} has used its ${MLFQ_Q[2]}-unit quantum at the bottom level, so it goes to the back of that queue.`, { side: side() });
        }
      }
      const res = summary(P, fin);
      tl.snap(6, t, n ? `Average waiting ${res.avgWaiting}.` : 'Nothing to schedule.');
      return { frames: tl.close(t), result: res };
    },
    gen: gen1,
    tests: [
      { input: { arrival: [0], burst: [5] }, expect: { order: ['P1'], waiting: [0], avgWaiting: 0 } },
      { input: { arrival: [0, 0], burst: [3, 2] }, expect: { order: ['P2', 'P1'], waiting: [2, 2], avgWaiting: 2 } },
      { input: { arrival: [0, 1], burst: [6, 1] }, expect: { order: ['P2', 'P1'], waiting: [1, 1], avgWaiting: 1 } },
      { input: { arrival: [0, 3], burst: [10, 2] }, expect: { order: ['P2', 'P1'], waiting: [2, 0], avgWaiting: 1 } },
      { input: { arrival: [0], burst: [25] }, expect: { order: ['P1'], waiting: [0], avgWaiting: 0 } },
      { input: { arrival: [], burst: [] }, expect: { order: [], waiting: [], avgWaiting: 0 } },
    ],
  });

  /* ---------- lottery scheduling ---------- */
  A.add({
    id: 'lottery', name: 'Lottery scheduling (seeded)', domain: 'os', skill: 'os.sched', view: 'gantt', family: 'CPU scheduling',
    summary: 'Lottery scheduling gives each job tickets, and the number of tickets sets its share of the CPU. At each decision the scheduler draws one ticket from all ready jobs, and the job holding that ticket runs for up to one quantum. Over many draws each job gets CPU time in proportion to its tickets. The draws come from a seeded generator, so the same seed always gives the same run, which makes the lab repeatable. The generator is the Park–Miller minimal standard: state = 16807 × state mod (2^31 − 1).',
    complexity: [['Decision cost', 'O(n) to find the winning ticket'], ['Preemptive', 'yes, at the end of each quantum'], ['Fairness', 'expected CPU share is proportional to tickets']],
    code: ['time = 0; the random state starts at the seed', 'while some job is not done:', '  ready = arrived jobs that still need time', '  if ready is empty: the CPU idles until the next arrival', '  draw: state = 16807 × state mod (2^31 − 1); the owner of ticket (state mod total tickets) runs', '  run the winner for min(quantum, time left) units; if it has no time left, it finishes', 'done: waiting = finish − arrival − burst'],
    inputs: [arrivalIn('0 1 2 3'), burstIn('8 4 2 1'), ticketsIn('4 2 1 1'), quantumIn('2'), seedIn('7')],
    presets: [
      { label: 'Heavy ticket holder', values: { arrival: '0 0 0', burst: '4 4 4', tickets: '1 1 8', quantum: '2', seed: '7' } },
      { label: 'Same seed, same draws', values: { arrival: '0 0', burst: '3 3', tickets: '5 5', quantum: '1', seed: '99' } },
    ],
    run({ arrival, burst, tickets, quantum, seed }) {
      const P = jobsOf(arrival, burst, tickets), n = P.length;
      const fin = {}, left = {};
      P.forEach((p) => { left[p.name] = p.b; });
      const tl = timeline(COLS, rowsFor(P, fin));
      let t = 0, finished = 0, state = seed, draws = 0;
      tl.snap(0, 0, n ? `Each job holds tickets. At each decision one ticket is drawn from the ready jobs, and its owner runs for up to ${quantum} units. The draws come from a seeded generator.` : 'There are no processes, so there is nothing to schedule.');
      while (finished < n) {
        const ready = P.filter((p) => p.a <= t && left[p.name] > 0);
        if (!ready.length) {
          const next = Math.min(...P.filter((p) => left[p.name] > 0).map((p) => p.a));
          tl.add(null, t, next);
          tl.snap(3, next, `Nothing is ready, so the CPU idles from ${t} to ${next}.`);
          t = next;
          continue;
        }
        state = (16807 * state) % 2147483647;
        const total = ready.reduce((s, p) => s + p.x, 0), ticket = state % total;
        draws++;
        let acc = 0, win = ready[0];
        for (const p of ready) { acc += p.x; if (ticket < acc) { win = p; break; } }
        tl.snap(4, t, `Draw ${draws}: ticket ${ticket} of ${total} wins, so ${win.name} runs for up to ${quantum} units.`, {
          side: [{ label: 'Ready (tickets)', items: ready.map((p) => `${p.name}: ${p.x}`) }],
          vars: { ticket, tickets: total },
        });
        const s = t, runFor = Math.min(quantum, left[win.name]);
        t += runFor; left[win.name] -= runFor;
        tl.add(win.name, s, t);
        if (left[win.name] === 0) {
          fin[win.name] = t; finished++;
          tl.snap(5, t, `${win.name} finishes at ${t}.`);
        }
      }
      const res = summary(P, fin);
      tl.snap(6, t, n ? `Average waiting ${res.avgWaiting}.` : 'Nothing to schedule.');
      return { frames: tl.close(t), result: res };
    },
    gen: genWith((g, r) => {
      g.tickets = H.ints(r, g.arrival.length, 1, 9);
      g.quantum = H.ints(r, 1, 1, 4)[0];
      g.seed = 1 + Math.floor(r() * 9998);
    }),
    tests: [
      { input: { arrival: [0, 0], burst: [2, 2], tickets: [1, 1], quantum: 2, seed: 1 }, expect: { order: ['P2', 'P1'], waiting: [2, 0], avgWaiting: 1 } },
      { input: { arrival: [0, 0, 0], burst: [2, 2, 2], tickets: [1, 1, 1], quantum: 2, seed: 1 }, expect: { order: ['P2', 'P3', 'P1'], waiting: [4, 0, 2], avgWaiting: 2 } },
      { input: { arrival: [0, 0], burst: [2, 2], tickets: [2, 1], quantum: 2, seed: 1 }, expect: { order: ['P1', 'P2'], waiting: [0, 2], avgWaiting: 1 } },
      { input: { arrival: [0, 0], burst: [2, 2], tickets: [3, 1], quantum: 2, seed: 1 }, expect: { order: ['P2', 'P1'], waiting: [2, 0], avgWaiting: 1 } },
      { input: { arrival: [3], burst: [5], tickets: [4], quantum: 2, seed: 9 }, expect: { order: ['P1'], waiting: [0], avgWaiting: 0 } },
      { input: { arrival: [], burst: [], tickets: [], quantum: 2, seed: 1 }, expect: { order: [], waiting: [], avgWaiting: 0 } },
    ],
  });

  /* ---------- real-time policies (periodic tasks) ---------- */
  A.add({
    id: 'edf', name: 'Earliest deadline first (real time)', domain: 'os', skill: 'os.sched', view: 'gantt', family: 'Real-time scheduling',
    summary: 'Earliest deadline first is a real-time scheduler. Each task releases a job every period, and each job is due at the end of its period. At every time unit the CPU runs the ready job whose deadline is nearest. The run covers one hyperperiod, the LCM of the periods. On one CPU with preemption, EDF meets every deadline whenever the total utilisation (the sum of burst ÷ period) is at most 1, so it is optimal for this task model. Above 1, some deadline must be missed.',
    complexity: [['Decision cost', 'O(n) per time unit in this model'], ['Optimal', 'yes: all deadlines met when utilisation ≤ 1 (preemptive, deadline = period)'], ['Weakness', 'under overload many deadlines can be missed; priorities change from job to job']],
    code: ['release the first job of every task at time 0', 'for time from 0 to the hyperperiod:', '  release the jobs whose release time is now; a job still unfinished at its deadline has missed', '  if nothing is ready: the CPU idles', '  run the ready job with the earliest deadline (ties: lower task number)', '  run it 1 unit; finishing marks the job done', 'done: report the missed jobs'],
    inputs: [execIn('2 3'), periodIn('4 6')],
    presets: [
      { label: 'Overloaded: U above 1', values: { burst: '2 2', period: '3 3' } },
      { label: 'Light load: no misses', values: { burst: '1 1', period: '2 3' } },
    ],
    run({ burst, period }) {
      const n = burst.length;
      return periodic(burst, period, (x, y) => x.dl - y.dl || x.task - y.task, (j) => `deadline ${j.dl}`,
        n ? `Utilisation U (the sum of burst ÷ period over the tasks) = ${util(burst, period)}. On one CPU, earliest deadline first meets every deadline whenever U is at most 1. Late jobs keep running.` : '');
    },
    gen: genTasks,
    tests: [
      { input: { burst: [2, 3], period: [4, 6] }, expect: { hyperperiod: 12, missed: [] } },
      { input: { burst: [2, 2], period: [3, 3] }, expect: { hyperperiod: 3, missed: ['P2.1'] } },
      { input: { burst: [4], period: [3] }, expect: { hyperperiod: 3, missed: ['P1.1'] } },
      { input: { burst: [1, 1], period: [2, 3] }, expect: { hyperperiod: 6, missed: [] } },
      { input: { burst: [], period: [] }, expect: { hyperperiod: 0, missed: [] } },
    ],
  });

  A.add({
    id: 'rate-monotonic', name: 'Rate-monotonic scheduling', domain: 'os', skill: 'os.sched', view: 'gantt', family: 'Real-time scheduling',
    summary: 'Rate-monotonic scheduling is a fixed-priority real-time scheduler. The task with the shortest period gets the highest priority, and priorities never change. At every time unit the CPU runs the ready job from the highest-priority task. The method is simple, but it can miss a deadline even when the CPU is not fully used. The Liu and Layland utilisation bound gives a simple sufficient test.',
    complexity: [['Decision cost', 'O(n) per time unit in this model'], ['Optimal', 'best among fixed-priority schedulers (implicit deadlines)'], ['Bound', 'n(2^(1/n) − 1) utilisation is sufficient, not necessary']],
    code: ['release the first job of every task at time 0', 'for time from 0 to the hyperperiod:', '  release the jobs whose release time is now; a job still unfinished at its deadline has missed', '  if nothing is ready: the CPU idles', '  run the ready job of the task with the shortest period (ties: lower task number)', '  run it 1 unit; finishing marks the job done', 'done: report the missed jobs'],
    inputs: [execIn('2 3'), periodIn('4 6')],
    presets: [
      { label: 'Overloaded: U above 1', values: { burst: '2 2', period: '3 3' } },
      { label: 'Light load: no misses', values: { burst: '1 1', period: '2 3' } },
    ],
    run({ burst, period }) {
      const n = burst.length, U = util(burst, period), bound = n ? r2(n * (Math.pow(2, 1 / n) - 1)) : 0;
      return periodic(burst, period, (x, y) => x.period - y.period || x.task - y.task || x.k - y.k, (j) => `period ${j.period}`,
        n ? `Utilisation U (the sum of burst ÷ period) = ${U}. With ${n} task${n === 1 ? '' : 's'}, the Liu and Layland bound n(2^(1/n) − 1) is ${bound}. At or below the bound, rate-monotonic always meets every deadline. Above it, a schedule may still work, and above 1 it always fails. Shorter periods get higher priority.` : '');
    },
    gen: genTasks,
    tests: [
      { input: { burst: [2, 3], period: [4, 6] }, expect: { hyperperiod: 12, missed: ['P2.1'] } },
      { input: { burst: [2, 2], period: [3, 3] }, expect: { hyperperiod: 3, missed: ['P2.1'] } },
      { input: { burst: [4], period: [3] }, expect: { hyperperiod: 3, missed: ['P1.1'] } },
      { input: { burst: [1, 1], period: [2, 3] }, expect: { hyperperiod: 6, missed: [] } },
      { input: { burst: [], period: [] }, expect: { hyperperiod: 0, missed: [] } },
    ],
  });
})();

/* Algorithm Lab, group "gaps-os": operating-system ideas the other OS groups leave out. Access-time
   arithmetic, a spinlock, a ticket lock, disk timing, process states, two schedulers, an enhanced
   clock, an inverted page table, RAID parity, a free-space bitmap, FAT chains, deadlock detection,
   a bounded buffer with condition variables, and write-ahead journaling.
   Contract: docs/ALGO_BRIEF.md. Every convention used here is written in docs/algo_specs/gaps-os.md. */
(function () {
  'use strict';
  const A = (typeof window !== 'undefined' ? window : globalThis).NXALGO;
  const { H } = A;
  const copyRows = (rows) => rows.map((r) => r.slice());

  /* ---------- table view: effective access time with page faults ---------- */
  A.add({
    id: 'eat-page-fault', name: 'Effective access time with page faults', domain: 'os', skill: 'os.memory', view: 'table', family: 'Virtual memory',
    summary: 'Effective access time (EAT) is the average time for one memory access once page faults are counted. Most accesses find their page in memory and cost one memory access. A few find no page in memory, cause a page fault, and must read the page from disk, which takes far longer: about 40,000 times longer with the default numbers. Those rare faults pull the average up sharply, so the fault rate has to stay very small.',
    complexity: [['Time', 'O(1): a few multiplications'], ['Extra space', 'O(1)'], ['Unit of the result', 'whole nanoseconds, rounded half up']],
    code: ['hits = 1000 − faults   (out of every 1000 accesses)', 'hit total = hits × memory time', 'fault total = faults × fault time', 'EAT = (hit total + fault total) ÷ 1000, rounded half up', 'done: EAT is the average time for one memory access'],
    inputs: [
      { key: 'memNs', label: 'Memory access time (ns)', type: 'int', default: '200', lo: 1, hi: 100000 },
      { key: 'faultNs', label: 'Page-fault service time (ns)', type: 'int', default: '8000000', lo: 1, hi: 100000000 },
      { key: 'per1000', label: 'Page faults per 1000 accesses', type: 'int', default: '1', lo: 0, hi: 1000 },
    ],
    presets: [
      { label: 'Textbook: 1 fault in 1000', values: {} },
      { label: 'No faults at all', values: { per1000: '0' } },
      { label: 'Every access faults', values: { per1000: '1000' } },
      { label: 'Rounding half up', values: { memNs: '1', faultNs: '2', per1000: '500' } },
    ],
    run({ memNs, faultNs, per1000 }) {
      const hits = 1000 - per1000, hitTotal = hits * memNs, faultTotal = per1000 * faultNs;
      const sum = hitTotal + faultTotal, eat = Math.floor((sum + 500) / 1000);
      const full = [
        ['Memory hit', hits, memNs, hitTotal],
        ['Page fault', per1000, faultNs, faultTotal],
        ['Sum', 1000, '', sum],
        ['EAT (sum ÷ 1000, whole ns)', '', '', eat],
      ];
      const frames = [];
      const fr = (k, line, note, hl) => frames.push({
        line, note, view: 'table', cols: ['Case', 'Per 1000 accesses', 'Time each (ns)', 'Total'],
        rows: full.map((r, i) => (i < k ? r.slice() : [r[0], '', '', ''])), hl: hl || {},
      });
      fr(0, -1, `Of every 1000 memory accesses, ${per1000} cause a page fault and the rest hit memory.`);
      fr(0, 0, `Hits = 1000 − ${per1000} = ${hits}.`);
      fr(1, 1, `Hit total = ${hits} × ${memNs} ns = ${hitTotal}. Totals are in thousandths of a ns, so they stay whole.`, { '0,3': 'compare' });
      fr(2, 2, `Fault total = ${per1000} × ${faultNs} ns = ${faultTotal}.`, { '1,3': 'compare' });
      fr(3, 3, `Add the totals: ${hitTotal} + ${faultTotal} = ${sum}. Divide by 1000 and round half up.`, { '2,3': 'compare' });
      fr(4, 4, `EAT = ${eat} ns: the average time for one memory access.`, { '3,3': 'final' });
      return { frames, result: { eatNs: eat } };
    },
    gen(r) { return { memNs: 1 + Math.floor(r() * 500), faultNs: 1 + Math.floor(r() * 100000), per1000: Math.floor(r() * 1001) }; },
    tests: [
      { input: { memNs: 200, faultNs: 8000000, per1000: 1 }, expect: { eatNs: 8200 } },
      { input: { memNs: 200, faultNs: 8000000, per1000: 0 }, expect: { eatNs: 200 } },
      { input: { memNs: 100, faultNs: 1000, per1000: 500 }, expect: { eatNs: 550 } },
      { input: { memNs: 1, faultNs: 2, per1000: 500 }, expect: { eatNs: 2 } },
      { input: { memNs: 1, faultNs: 1, per1000: 0 }, expect: { eatNs: 1 } },
      { input: { memNs: 200, faultNs: 8000000, per1000: 1000 }, expect: { eatNs: 8000000 } },
    ],
  });

  /* ---------- table view: spinlock with test-and-set ---------- */
  A.add({
    id: 'test-and-set-lock', name: 'Spinlock with test-and-set', domain: 'os', skill: 'os.sync', view: 'table', family: 'Synchronization',
    summary: 'A spinlock is a lock that a waiting thread keeps checking in a loop instead of sleeping. Test-and-set is one atomic instruction: it reads the old value of the lock bit and writes 1 in a single indivisible step. Only the thread that reads 0 gets the lock. Every other thread spins and tries again, which wastes CPU time, so spinlocks suit only very short critical sections. The lab runs one turn at a time, so each test-and-set is one whole step here.',
    complexity: [['Time to acquire', 'O(1) per attempt; unbounded under contention'], ['Space', 'one bit'], ['Fairness', 'none: a fast thread can starve a slow one'], ['Mutual exclusion', 'yes, because each test-and-set is atomic']],
    code: ['lock = 0   (0 = free, 1 = taken)', 'repeat: old = test_and_set(lock)   (one atomic step: read old, write 1)', '  if old == 1: the lock is taken, so spin and try again', 'critical section: shared work', 'lock = 0   (release)', 'done: enterOrder shows who got in, in order'],
    inputs: [{ key: 'schedule', label: 'Turn order (A or B for each step)', type: 'text', default: 'A B B A A B', max: 40 }],
    presets: [
      { label: 'Quick turns, no spinning', values: { schedule: 'A A A B B B' } },
      { label: 'One thread holds, the other spins', values: { schedule: 'A B B B B' } },
    ],
    run({ schedule }) {
      const turns = schedule.split('').filter((c) => c === 'A' || c === 'B');
      const st = { A: 'try', B: 'try' };
      const NAME = { try: 'trying test-and-set', work: 'in critical section', release: 'about to release', done: 'finished' };
      let lock = 0, spins = 0, maxIn = 0;
      const enter = [], rows = [], frames = [];
      const inCS = () => ['A', 'B'].filter((t) => st[t] === 'work' || st[t] === 'release').length;
      const fr = (line, note, hl) => frames.push({
        line, note, view: 'table', cols: ['Turn', 'Thread', 'Action', 'Lock after', 'In critical section'],
        rows: copyRows(rows), hl: hl || {}, vars: { lock },
        side: ['A', 'B'].map((t) => ({ label: 'Thread ' + t, items: [NAME[st[t]]] })),
      });
      fr(0, 'Two threads share one lock bit. Test-and-set reads the old value and writes 1 in one indivisible step, so only one thread can read 0.');
      turns.forEach((t, i) => {
        let line, act, note;
        if (st[t] === 'done') { line = -1; act = 'finished: turn wasted'; note = `${t} has already left, so this turn does nothing.`; }
        else if (st[t] === 'try') {
          const old = lock; lock = 1;
          if (old === 0) { st[t] = 'work'; enter.push(t); line = 1; act = 'reads 0, sets 1, enters'; note = `${t} reads 0, so the lock was free. ${t} takes it and enters the critical section.`; }
          else { spins++; line = 2; act = 'reads 1, spins'; note = `${t} reads 1: the lock is taken. ${t} must spin and try again.`; }
        } else if (st[t] === 'work') { st[t] = 'release'; line = 3; act = 'shared work'; note = `${t} does its shared work. No other thread can be inside now.`; }
        else { lock = 0; st[t] = 'done'; line = 4; act = 'sets lock to 0'; note = `${t} releases the lock by writing 0. A spinning thread can now get it.`; }
        maxIn = Math.max(maxIn, inCS());
        rows.push([i + 1, t, act, lock, inCS()]);
        fr(line, note, { [`${rows.length - 1},2`]: 'active' });
      });
      fr(5, `Done. Entered: ${enter.join(' then ') || 'nobody'}. Failed attempts (spins): ${spins}. The lock is ${lock ? 'still held' : 'free'}.`);
      return { frames, result: { enterOrder: enter.slice(), spins, maxInCS: maxIn, lock } };
    },
    gen(r) {
      const n = Math.floor(r() * 11), s = [];
      for (let i = 0; i < n; i++) s.push(r() < 0.5 ? 'A' : 'B');
      return { schedule: s.join(' ') };
    },
    tests: [
      { input: { schedule: 'AB' }, expect: { enterOrder: ['A'], spins: 1, maxInCS: 1, lock: 1 } },
      { input: { schedule: 'AAAA' }, expect: { enterOrder: ['A'], spins: 0, maxInCS: 1, lock: 0 } },
      { input: { schedule: 'ABABAB' }, expect: { enterOrder: ['A', 'B'], spins: 2, maxInCS: 1, lock: 1 } },
      { input: { schedule: 'BB' }, expect: { enterOrder: ['B'], spins: 0, maxInCS: 1, lock: 1 } },
      { input: { schedule: '' }, expect: { enterOrder: [], spins: 0, maxInCS: 0, lock: 0 } },
    ],
  });

  /* ---------- table view: disk access time ---------- */
  A.add({
    id: 'disk-access-time', name: 'Disk access time: seek, rotation and transfer', domain: 'os', skill: 'os.fs_admin', view: 'table', family: 'Disk and files',
    summary: 'A disk read has three costs. The arm must seek to the right track, the platter must turn until the wanted sector passes under the head (rotational latency), and then the data is transferred. On average the wait for the sector is half a turn. Seek time is usually the largest cost of a small random read, so reading data in order, with few seeks, is much faster on spinning disks.',
    complexity: [['Time', 'O(1): three formulas'], ['Extra space', 'O(1)'], ['Units', 'microseconds, each step rounded half up']],
    code: ['rotation = round(60 000 000 µs ÷ rpm)', 'seek = seek ms × 1000', 'latency = half a rotation, rounded up', 'transfer = round(KB ÷ KB per track × rotation)', 'total = seek + latency + transfer', 'done: total is the average time for one read'],
    inputs: [
      { key: 'seekMs', label: 'Average seek time (ms)', type: 'int', default: '5', lo: 0, hi: 30 },
      { key: 'rpm', label: 'Spindle speed', type: 'choice', default: '7200', options: [['5400', '5400 rpm'], ['7200', '7200 rpm'], ['10000', '10000 rpm'], ['15000', '15000 rpm']] },
      { key: 'kb', label: 'Data to read (KB)', type: 'int', default: '4', lo: 1, hi: 4096 },
      { key: 'trackKb', label: 'Data per track (KB)', type: 'int', default: '512', lo: 1, hi: 4096 },
    ],
    presets: [
      { label: 'Random 4 KB read', values: {} },
      { label: 'No seek: 4 MB in order', values: { seekMs: '0', kb: '4096' } },
      { label: 'Fast drive, 15000 rpm', values: { rpm: '15000' } },
    ],
    run({ seekMs, rpm, kb, trackKb }) {
      const rpmN = Number(rpm);
      const R = Math.floor((2 * 60000000 + rpmN) / (2 * rpmN));
      const seekUs = seekMs * 1000;
      const latencyUs = Math.floor((R + 1) / 2);
      const transferUs = Math.floor((2 * kb * R + trackKb) / (2 * trackKb));
      const totalUs = seekUs + latencyUs + transferUs;
      const full = [
        ['One rotation', `60 000 000 µs ÷ ${rpmN} rpm, rounded`, R, ''],
        ['Seek', `${seekMs} ms × 1000`, seekUs, seekUs],
        ['Rotational latency', `half of ${R} µs, rounded up`, latencyUs, seekUs + latencyUs],
        ['Transfer', `${kb} KB ÷ ${trackKb} KB per track × ${R} µs, rounded`, transferUs, seekUs + latencyUs + transferUs],
        ['Total', 'seek + latency + transfer', totalUs, totalUs],
      ];
      const frames = [];
      const fr = (k, line, note) => frames.push({
        line, note, view: 'table', cols: ['Step', 'How it is worked out', 'Time (µs)', 'Running total (µs)'],
        rows: full.map((r, i) => (i < k ? r.slice() : [r[0], '', '', ''])), hl: k ? { [`${k - 1},2`]: 'active' } : {},
      });
      fr(0, -1, 'A read costs a seek, then a wait for the sector to come round, then the transfer. Each part is a whole number of microseconds here.');
      fr(1, 0, `One rotation takes ${R} µs at ${rpmN} rpm.`);
      fr(2, 1, `The seek costs ${seekUs} µs.`);
      fr(3, 2, `Waiting for the sector takes half a turn: ${latencyUs} µs.`);
      fr(4, 3, `Transfer reads ${kb} of the ${trackKb} KB on a track, so ${transferUs} µs.`);
      fr(5, 4, `Total: ${totalUs} µs for one read.`);
      return { frames, result: { rotationUs: R, seekUs, latencyUs, transferUs, totalUs } };
    },
    gen(r) {
      return { seekMs: Math.floor(r() * 31), rpm: ['5400', '7200', '10000', '15000'][Math.floor(r() * 4)], kb: 1 + Math.floor(r() * 64), trackKb: 1 + Math.floor(r() * 512) };
    },
    tests: [
      { input: { seekMs: 5, rpm: '7200', kb: 4, trackKb: 512 }, expect: { rotationUs: 8333, seekUs: 5000, latencyUs: 4167, transferUs: 65, totalUs: 9232 } },
      { input: { seekMs: 0, rpm: '10000', kb: 4096, trackKb: 512 }, expect: { rotationUs: 6000, seekUs: 0, latencyUs: 3000, transferUs: 48000, totalUs: 51000 } },
      { input: { seekMs: 0, rpm: '5400', kb: 1, trackKb: 1 }, expect: { rotationUs: 11111, seekUs: 0, latencyUs: 5556, transferUs: 11111, totalUs: 16667 } },
      { input: { seekMs: 30, rpm: '15000', kb: 1, trackKb: 4096 }, expect: { rotationUs: 4000, seekUs: 30000, latencyUs: 2000, transferUs: 1, totalUs: 32001 } },
    ],
  });

  /* ---------- graph view: process state transitions ---------- */
  A.add({
    id: 'process-states', name: 'Process state transitions', domain: 'os', skill: 'os.process', view: 'graph', family: 'Processes and scheduling',
    summary: 'A process moves through a small set of states. It is New when created, Ready while it waits for a CPU, Running while it holds the CPU, Waiting while it waits for an I/O event, and Terminated when it exits. Only some moves are legal. A timer interrupt sends a running process back to Ready, and a request for I/O sends it to Waiting.',
    complexity: [['Time per event', 'O(1): one table lookup'], ['States', '5: New, Ready, Running, Waiting, Terminated'], ['Extra space', 'O(1)']],
    code: ['state = New', 'for each event e, in order:', '  if (state, e) is a legal move: state = the target', '  else: ignore e and count it as illegal', 'done: state is the final state'],
    inputs: [{ key: 'events', label: 'Events in order (spaces or commas)', type: 'text', default: 'admit dispatch io_req io_done dispatch timeout dispatch exit', max: 80 }],
    presets: [
      { label: 'Waits for I/O', values: { events: 'admit dispatch io_req' } },
      { label: 'Illegal events are ignored', values: { events: 'io_req admit dispatch exit exit' } },
    ],
    run({ events }) {
      const MOVES = { new: { admit: 'ready' }, ready: { dispatch: 'running' }, running: { timeout: 'ready', io_req: 'waiting', exit: 'terminated' }, waiting: { io_done: 'ready' }, terminated: {} };
      const FULL = { new: 'New', ready: 'Ready', running: 'Running', waiting: 'Waiting', terminated: 'Terminated' };
      const LAB = { new: 'New', ready: 'Ready', running: 'Run', waiting: 'Wait', terminated: 'End' };
      const POS = { new: [0.08, 0.3], ready: [0.36, 0.3], running: [0.64, 0.3], waiting: [0.5, 0.9], terminated: [0.92, 0.3] };
      const EDGES = [['new', 'ready', 'admit'], ['ready', 'running', 'dispatch'], ['running', 'ready', 'timeout'], ['running', 'waiting', 'io_req'], ['waiting', 'ready', 'io_done'], ['running', 'terminated', 'exit']];
      const words = events.split(/[\s,]+/).filter(Boolean);
      const frames = [], states = ['new'], seen = [], taken = [];
      let state = 'new', illegal = 0;
      const fr = (line, note, extraNodeHl) => {
        const nodeHl = Object.assign({ [state]: 'active' }, extraNodeHl || {});
        const edgeHl = {};
        taken.forEach((k) => { edgeHl[k] = 'path'; });
        frames.push({
          line, note, view: 'graph', directed: true, weighted: true,
          nodes: Object.keys(POS).map((id) => ({ id, label: LAB[id], x: POS[id][0], y: POS[id][1] })),
          edges: EDGES.map((e) => e.slice()), nodeHl, edgeHl,
          side: [{ label: 'Events so far', items: seen.slice() }, { label: 'States visited', items: states.map((s) => FULL[s]) }],
        });
      };
      fr(0, 'Every process is in exactly one state. A legal event moves it along an arrow. An illegal event is ignored.');
      words.forEach((w) => {
        const legal = Object.prototype.hasOwnProperty.call(MOVES[state], w);
        if (legal) {
          const to = MOVES[state][w];
          taken.push(H.ek(state, to, true));
          state = to; states.push(to); seen.push(w);
          fr(2, `${w}: the process moves to ${FULL[to]}.`);
        } else {
          illegal++; seen.push(`${w} (ignored)`);
          fr(3, `"${w}" is not a legal move from ${FULL[state]}, so the state stays the same.`, { [state]: 'miss' });
        }
      });
      fr(4, `Done. Final state: ${FULL[state]}. Illegal events ignored: ${illegal}.`);
      return { frames, result: { states: states.slice(), final: state, illegal } };
    },
    gen(r) {
      const pool = ['admit', 'dispatch', 'io_req', 'io_done', 'timeout', 'exit', 'bogus'];
      const n = Math.floor(r() * 9), w = [];
      for (let i = 0; i < n; i++) w.push(pool[Math.floor(r() * pool.length)]);
      return { events: w.join(' ') };
    },
    tests: [
      { input: { events: 'admit dispatch io_req io_done dispatch timeout dispatch exit' }, expect: { states: ['new', 'ready', 'running', 'waiting', 'ready', 'running', 'ready', 'running', 'terminated'], final: 'terminated', illegal: 0 } },
      { input: { events: '' }, expect: { states: ['new'], final: 'new', illegal: 0 } },
      { input: { events: 'admit dispatch io_req' }, expect: { states: ['new', 'ready', 'running', 'waiting'], final: 'waiting', illegal: 0 } },
      { input: { events: 'io_req admit dispatch exit exit' }, expect: { states: ['new', 'ready', 'running', 'terminated'], final: 'terminated', illegal: 2 } },
    ],
  });

  /* ---------- gantt view: stride scheduling ---------- */
  A.add({
    id: 'stride-scheduling', name: 'Stride scheduling', domain: 'os', skill: 'os.sched', view: 'gantt', family: 'Processes and scheduling',
    summary: 'Stride scheduling gives each client CPU time in proportion to its tickets, with no random numbers. A client with more tickets gets a smaller stride. Each client keeps a pass value, which starts at 0. In each unit the client with the smallest pass runs, and its pass grows by its stride. Clients with many tickets are picked often, because their pass grows slowly, and over time the shares settle close to the ticket ratio.',
    complexity: [['Time per decision', 'O(n) scan over n clients'], ['Extra space', 'O(n)'], ['Property', 'deterministic; over long runs each share is close to its ticket ratio']],
    code: ['stride = floor(10000 ÷ tickets) for each client; pass = 0', 'repeat for each unit:', '  pick the client with the smallest pass (ties: lower number)', '  it runs one unit, then pass += its stride', 'done: picks lists who ran in each unit'],
    inputs: [
      { key: 'tickets', label: 'Tickets per client (P1, P2, …)', type: 'numbers', default: '3 1', min: 1, max: 6, lo: 1, hi: 100, int: true },
      { key: 'units', label: 'Units of CPU time to simulate', type: 'int', default: '8', lo: 1, hi: 60 },
    ],
    presets: [
      { label: 'Three to one', values: { tickets: '3 1', units: '8' } },
      { label: 'Equal tickets alternate', values: { tickets: '1 1 1', units: '6' } },
    ],
    run({ tickets, units }) {
      const BIG = 10000;
      const n = tickets.length;
      const stride = tickets.map((t) => Math.floor(BIG / t));
      const pass = tickets.map(() => 0);
      const name = (i) => 'P' + (i + 1);
      const picks = [], counts = tickets.map(() => 0), segs = [], frames = [];
      const fr = (line, note, cur, now) => {
        const rows = tickets.map((t, i) => [name(i), t, stride[i], pass[i]]);
        frames.push({
          line, note, view: 'gantt', segments: segs.map((s) => Object.assign({}, s)), end: units, now,
          also: [{ view: 'table', title: 'Clients: the smallest pass runs next', cols: ['Client', 'Tickets', 'Stride', 'Pass'], rows, hl: cur == null ? {} : { [`${cur},3`]: 'active' } }],
        });
      };
      fr(0, 'Each client has a stride: a bigger ticket count means a smaller stride. All passes start at 0.', null, 0);
      for (let u = 0; u < units; u++) {
        let p = 0;
        for (let i = 1; i < n; i++) if (pass[i] < pass[p]) p = i;
        fr(2, `Unit ${u}: the smallest pass is ${name(p)} (${pass[p]}). Ties go to the lower number.`, p, u);
        picks.push(name(p)); counts[p]++;
        segs.push({ start: u, end: u + 1, label: name(p) });
        pass[p] += stride[p];
        fr(3, `${name(p)} runs for one unit. Its pass grows by its stride ${stride[p]} to ${pass[p]}.`, p, u + 1);
      }
      fr(4, `Done. Units run: ${counts.map((c, i) => `${name(i)} ${c}`).join(', ')}.`, null, units);
      return { frames, result: { picks, counts: counts.slice() } };
    },
    gen(r) { const k = 1 + Math.floor(r() * 4); return { tickets: H.ints(r, k, 1, 9), units: 1 + Math.floor(r() * 12) }; },
    tests: [
      { input: { tickets: [3, 1], units: 8 }, expect: { picks: ['P1', 'P2', 'P1', 'P1', 'P1', 'P2', 'P1', 'P1'], counts: [6, 2] } },
      { input: { tickets: [1, 1], units: 4 }, expect: { picks: ['P1', 'P2', 'P1', 'P2'], counts: [2, 2] } },
      { input: { tickets: [2], units: 3 }, expect: { picks: ['P1', 'P1', 'P1'], counts: [3] } },
      { input: { tickets: [5, 5], units: 1 }, expect: { picks: ['P1'], counts: [1, 0] } },
    ],
  });

  /* ---------- gantt view: Completely Fair Scheduler virtual runtime ---------- */
  A.add({
    id: 'cfs-vruntime', name: 'Completely Fair Scheduler: virtual runtime order', domain: 'os', skill: 'os.sched', view: 'gantt', family: 'Processes and scheduling',
    summary: 'The Completely Fair Scheduler (CFS) tries to give every task an equal share of the CPU, scaled by weight. Each task keeps a virtual runtime that grows more slowly when its weight is higher. Nice is a priority setting (Linux uses -20 to 19): a lower nice value means a higher weight and so a bigger share. This lab offers six levels. The scheduler always runs the task with the smallest virtual runtime, so a task that has had less than its share runs next. This is a teaching model, not kernel code: every slice is a fixed 10 units, and the next task is found by a scan.',
    complexity: [['Time per decision', 'O(n) scan here (a red-black tree gives O(log n))'], ['Extra space', 'O(n)'], ['Slice length', 'fixed at 10 units in this model']],
    code: ['weight = table value for each nice level; vruntime = 0 for each task', 'repeat for each slice:', '  pick the task with the smallest vruntime (ties: earlier in the list)', '  it runs for 10 units (a fixed slice in this model)', '  vruntime += floor(10 × 1024 ÷ weight)', 'done: picks is the order; vruntime shows the balance'],
    inputs: [
      { key: 'nice', label: 'Nice values (P1, P2, …): one of -5, -1, 0, 1, 5, 10', type: 'numbers', default: '0 5 10', min: 1, max: 4, lo: -5, hi: 10, int: true },
      { key: 'slices', label: 'Slices to simulate (10 units each)', type: 'int', default: '9', lo: 1, hi: 30 },
    ],
    presets: [
      { label: 'Equal weights share evenly', values: { nice: '0 0', slices: '4' } },
      { label: 'Nice 0, 5 and 10', values: {} },
    ],
    run({ nice, slices }) {
      const WEIGHT = { '-5': 3121, '-1': 1277, '0': 1024, '1': 820, '5': 335, '10': 110 };
      const G = 10;
      const n = nice.length, name = (i) => 'P' + (i + 1);
      const w = nice.map((x) => {
        const k = String(x);
        if (!Object.prototype.hasOwnProperty.call(WEIGHT, k)) throw new Error('nice must be one of -5, -1, 0, 1, 5, 10');
        return WEIGHT[k];
      });
      const delta = w.map((x) => Math.floor((G * 1024) / x));
      const vr = nice.map(() => 0);
      const picks = [], segs = [], frames = [];
      const fr = (line, note, cur, now) => {
        const rows = nice.map((x, i) => [name(i), x, w[i], delta[i], vr[i]]);
        frames.push({
          line, note, view: 'gantt', segments: segs.map((s) => Object.assign({}, s)), end: slices * G, now,
          also: [{ view: 'table', title: 'Tasks: the smallest vruntime runs next', cols: ['Task', 'Nice', 'Weight', 'Step per slice', 'vruntime'], rows, hl: cur == null ? {} : { [`${cur},4`]: 'active' } }],
        });
      };
      fr(0, 'Each nice level has a weight. A higher weight makes vruntime grow more slowly. Every task starts at vruntime 0.', null, 0);
      for (let s = 0; s < slices; s++) {
        let p = 0;
        for (let i = 1; i < n; i++) if (vr[i] < vr[p]) p = i;
        fr(2, `Slice ${s}: ${name(p)} has the smallest vruntime (${vr[p]}), so it runs.`, p, s * G);
        picks.push(name(p));
        segs.push({ start: s * G, end: (s + 1) * G, label: name(p) });
        vr[p] += delta[p];
        fr(4, `${name(p)} ran ${G} units. Its vruntime grows by ${delta[p]} to ${vr[p]}.`, p, (s + 1) * G);
      }
      fr(5, `Done. Picks in order: ${picks.join(' ')}. Final vruntime: ${vr.join(', ')}.`, null, slices * G);
      return { frames, result: { picks, vruntime: vr.slice() } };
    },
    gen(r) {
      const L = [-5, -1, 0, 1, 5, 10], k = 1 + Math.floor(r() * 4), nice = [];
      for (let i = 0; i < k; i++) nice.push(L[Math.floor(r() * L.length)]);
      return { nice, slices: 1 + Math.floor(r() * 12) };
    },
    tests: [
      { input: { nice: [0, 5, 10], slices: 9 }, expect: { picks: ['P1', 'P2', 'P3', 'P1', 'P1', 'P1', 'P2', 'P1', 'P1'], vruntime: [60, 60, 93] } },
      { input: { nice: [0, 0], slices: 4 }, expect: { picks: ['P1', 'P2', 'P1', 'P2'], vruntime: [20, 20] } },
      { input: { nice: [-5], slices: 3 }, expect: { picks: ['P1', 'P1', 'P1'], vruntime: [9] } },
      { input: { nice: [10, -1], slices: 2 }, expect: { picks: ['P1', 'P2'], vruntime: [93, 8] } },
      { input: { nice: [1], slices: 1 }, expect: { picks: ['P1'], vruntime: [12] } },
    ],
  });

  /* ---------- table view: enhanced clock (reference and dirty bits) ---------- */
  A.add({
    id: 'enhanced-clock', name: 'Enhanced clock (reference and dirty bits)', domain: 'os', skill: 'os.replace', view: 'table', family: 'Virtual memory',
    summary: 'The enhanced clock keeps a hand that sweeps round the frames. Each frame has a reference bit R, set when the page is used, and a modify bit M, set when it is written. The hand first looks for a page with R = 0 and M = 0, the cheapest victim, and then for R = 0 and M = 1, which must be written back to disk first. Clearing R bits as the hand passes gives recently used pages a second chance.',
    complexity: [['Time per fault', 'O(k) for k frames, in at most three sweeps'], ['Extra space', 'O(k) frame table'], ['Victim order', '(R 0, M 0) first, then (R 0, M 1)']],
    code: ['hand = 0; every slot is empty', 'if the page is in memory: a hit; R = 1 (and M = 1 for a write)', 'else a fault: if a slot is empty, load the page there', 'pass A: find the first slot from the hand with R = 0 and M = 0', 'pass B: find R = 0 and M = 1, clearing R on the way; if none, go back to pass A', 'evict the victim, load the page with R = 1, hand = the slot after the victim', 'done: faults, evictions and write-backs'],
    inputs: [
      { key: 'refs', label: 'References: a page number, with w after it for a write', type: 'text', default: '1w 2 3w 4 1 2w 5 1 2 3 4 5', max: 60 },
      { key: 'slots', label: 'Memory slots (frames)', type: 'int', default: '3', lo: 1, hi: 6 },
    ],
    presets: [
      { label: 'Dirty pages are costly', values: { refs: '1w 2w 3w 4 5', slots: '3' } },
      { label: 'Reads only', values: { refs: '1 2 3 4 1 2 5', slots: '3' } },
    ],
    run({ refs, slots: k }) {
      const refList = refs.split(/[\s,]+/).filter(Boolean).map((t) => {
        const m = /^(\d+)(w?)$/.exec(t);
        if (!m) throw new Error(`"${t}" is not a reference: write a page number, with w after it for a write`);
        return { p: Number(m[1]), w: m[2] === 'w' };
      });
      const slot = Array.from({ length: k }, () => null);
      const frames = [];
      let hand = 0, faults = 0, writebacks = 0;
      const evicted = [];
      const rowsOf = () => slot.map((s) => (s ? [s.p, s.R, s.M] : ['', '', ''])).map((r) => r.slice());
      const labelsOf = () => slot.map((_, i) => `Slot ${i}${i === hand ? ' (hand)' : ''}`);
      const clearHl = (list, extra) => {
        const hl = {};
        list.forEach((s) => { hl[`${s},1`] = 'removed'; });
        return Object.assign(hl, extra || {});
      };
      const fr = (line, note, hl, ref) => frames.push({
        line, note, view: 'table', cols: ['Page', 'R bit', 'M bit'], rows: rowsOf(), rowLabels: labelsOf(), corner: 'Slot',
        hl: hl || {}, vars: { reference: ref || '-', faults, writebacks },
        side: [{ label: 'Evicted so far', items: evicted.map(String) }],
      });
      fr(-1, `${k} empty slots. The hand starts at slot 0. R is set when a page is used; M is set when it is written.`, {}, null);
      refList.forEach((rf) => {
        const label = `${rf.p}${rf.w ? 'w' : ''}`;
        const hit = slot.findIndex((s) => s && s.p === rf.p);
        if (hit >= 0) {
          slot[hit].R = 1;
          if (rf.w) slot[hit].M = 1;
          fr(1, `Page ${rf.p} is in slot ${hit}: a hit. R = 1${rf.w ? ' and M = 1 (a write)' : ''}.`, { [`${hit},0`]: 'hit' }, label);
          return;
        }
        faults++;
        const empty = slot.findIndex((s) => s === null);
        if (empty >= 0) {
          slot[empty] = { p: rf.p, R: 1, M: rf.w ? 1 : 0 };
          fr(2, `Page ${rf.p} is not in memory: a fault. Slot ${empty} is empty, so load it there with R = 1 and M = ${rf.w ? 1 : 0}.`, { [`${empty},0`]: 'write' }, label);
          return;
        }
        let v = -1;
        for (;;) {
          for (let i = 0; i < k && v < 0; i++) { const s = (hand + i) % k; if (!slot[s].R && !slot[s].M) v = s; }
          if (v >= 0) { fr(3, `Pass A: slot ${v} has R = 0 and M = 0 (not recently used and clean). It is the victim.`, { [`${v},0`]: 'compare' }, label); break; }
          fr(3, 'Pass A: no slot has R = 0 and M = 0, so look for a dirty one.', {}, label);
          const cleared = [];
          for (let i = 0; i < k && v < 0; i++) {
            const s = (hand + i) % k;
            if (!slot[s].R && slot[s].M) v = s;
            else if (slot[s].R) { slot[s].R = 0; cleared.push(s); }
          }
          if (v >= 0) { fr(4, `Pass B: slot ${v} has R = 0 and M = 1, so it is the victim. It must be written to disk first.`, clearHl(cleared, { [`${v},0`]: 'compare' }), label); break; }
          fr(4, `Pass B found no dirty page. R bits cleared on ${cleared.length ? 'slots ' + cleared.join(', ') : 'no slots'}. Go round again from pass A.`, clearHl(cleared), label);
        }
        const old = slot[v], dirty = old.M === 1;
        evicted.push(old.p);
        if (dirty) writebacks++;
        slot[v] = { p: rf.p, R: 1, M: rf.w ? 1 : 0 };
        hand = (v + 1) % k;
        fr(5, `Evict page ${old.p} from slot ${v}${dirty ? ' (dirty: write it to disk first)' : ' (clean: no write needed)'}. Load page ${rf.p} with R = 1 and M = ${rf.w ? 1 : 0}. The hand moves to slot ${hand}.`, { [`${v},0`]: 'write' }, label);
      });
      fr(6, `Done: ${faults} faults, ${evicted.length} evictions, ${writebacks} of them dirty (write-backs).`, {}, null);
      return { frames, result: { faults, evicted: evicted.slice(), writebacks } };
    },
    gen(r) {
      const n = 3 + Math.floor(r() * 8), t = [];
      for (let i = 0; i < n; i++) t.push(String(Math.floor(r() * 5)) + (r() < 0.35 ? 'w' : ''));
      return { refs: t.join(' '), slots: 1 + Math.floor(r() * 4) };
    },
    tests: [
      { input: { refs: '1 2 3', slots: 3 }, expect: { faults: 3, evicted: [], writebacks: 0 } },
      { input: { refs: '1w 2 3w 4', slots: 3 }, expect: { faults: 4, evicted: [2], writebacks: 0 } },
      { input: { refs: '1w 2w 3w 4', slots: 3 }, expect: { faults: 4, evicted: [1], writebacks: 1 } },
      { input: { refs: '1 2 1 3 2', slots: 2 }, expect: { faults: 3, evicted: [1], writebacks: 0 } },
      { input: { refs: '1w 2w 1 3', slots: 2 }, expect: { faults: 3, evicted: [1], writebacks: 1 } },
      { input: { refs: '', slots: 2 }, expect: { faults: 0, evicted: [], writebacks: 0 } },
    ],
  });

  /* ---------- table view: inverted page table lookup ---------- */
  A.add({
    id: 'inverted-page-table', name: 'Inverted page table lookup', domain: 'os', skill: 'os.memory', view: 'table', family: 'Virtual memory',
    summary: 'An inverted page table has one entry per physical frame, not one per page. Each entry names the process and page it holds. To find a page, the table must be searched. A hash anchor table cuts the search: the hash of (process, page) gives a chain head, and the chain links the frames whose entries hash to the same slot. A lookup then compares only a few entries, and an empty chain means a page fault. This lab uses the simple hash (pid + page) mod N; real systems use stronger hashes.',
    complexity: [['Lookup, average', 'O(1 + chain length) with a good hash'], ['Lookup, worst', 'O(frames) when every entry shares one chain'], ['Space', 'one entry per frame, plus the anchor table of one slot per frame']],
    code: ['build: for each frame i that holds (pid, page):', '  hash = (pid + page) mod N', '  next[i] = anchor[hash]; anchor[hash] = i', 'lookup (pid, page): start at anchor[hash]', '  follow next until a frame holds (pid, page)', 'found: that frame; end of chain: page fault (−1)', 'done'],
    inputs: [
      { key: 'entries', label: 'Frames 0, 1, …: pid:page, or - for an empty frame', type: 'text', default: '1:0 2:7 1:3 2:0', max: 80 },
      { key: 'lookups', label: 'Lookups in order: pid:page', type: 'text', default: '1:0 2:7 1:9 2:0 3:0', max: 80 },
    ],
    presets: [
      { label: 'Two frames empty', values: { entries: '1:0 - 2:4 -', lookups: '2:4 1:0' } },
      { label: 'A long chain', values: { entries: '1:1 2:0 3:2 4:0', lookups: '1:1 4:0 9:9' } },
    ],
    run({ entries, lookups }) {
      const parsePair = (t) => {
        const m = /^(\d+):(\d+)$/.exec(t);
        if (!m) throw new Error(`"${t}" should look like pid:page`);
        return { pid: Number(m[1]), page: Number(m[2]) };
      };
      const ents = entries.split(/[\s,]+/).filter(Boolean).map((t) => (t === '-' ? null : parsePair(t)));
      const looks = lookups.split(/[\s,]+/).filter(Boolean).map(parsePair);
      const N = ents.length;
      const hash = (pid, page) => (pid + page) % N;
      const next = ents.map(() => -1), anchor = ents.map(() => -1);
      const frames = [];
      const txt = (e) => (e ? `${e.pid}:${e.page}` : '-');
      const fr = (line, note, hl, extra) => {
        const rows = ents.map((e, i) => [i, txt(e), e ? hash(e.pid, e.page) : '-', next[i] < 0 ? '-' : next[i]]);
        frames.push(Object.assign({
          line, note, view: 'table', cols: ['Frame', 'Holds pid:page', 'Hash slot', 'Next frame in chain'], rows, hl: hl || {},
          also: N ? [{ view: 'table', title: 'Anchor table: hash slot, then the first frame in its chain', cols: ['Hash slot', 'Chain head'], rows: anchor.map((a, h) => [h, a < 0 ? '-' : a]) }] : undefined,
        }, extra || {}));
      };
      fr(0, 'Build the hash anchor table. Each occupied frame is pushed onto the front of the chain for its hash slot.', {});
      ents.forEach((e, i) => {
        if (!e) return;
        const h = hash(e.pid, e.page);
        next[i] = anchor[h]; anchor[h] = i;
        fr(2, `Frame ${i} holds ${txt(e)}, hash slot ${h}. Put it in front of the old head (${next[i] < 0 ? 'none' : next[i]}).`, { [`${i},0`]: 'write' });
      });
      const found = [], probes = [];
      looks.forEach((q) => {
        const label = `${q.pid}:${q.page}`;
        if (N === 0) {
          found.push(-1); probes.push(0);
          fr(5, `Lookup ${label}: there are no frames, so it is a page fault.`, {}, { lookup: label });
          return;
        }
        const h = hash(q.pid, q.page);
        fr(3, `Lookup ${label}: hash slot ${h}. Start at the chain head, anchor[${h}] = ${anchor[h] < 0 ? '-' : anchor[h]}.`, {}, { lookup: label });
        let j = anchor[h], cnt = 0, hit = -1;
        while (j >= 0) {
          cnt++;
          const same = ents[j].pid === q.pid && ents[j].page === q.page;
          fr(4, same ? `Frame ${j} holds ${label}: found.` : `Frame ${j} holds ${txt(ents[j])}, not ${label}. Follow the chain.`, { [`${j},1`]: same ? 'found' : 'compare' }, { lookup: label });
          if (same) { hit = j; break; }
          j = next[j];
        }
        found.push(hit); probes.push(cnt);
        fr(5, hit >= 0 ? `Found: ${label} is in frame ${hit}, after ${cnt} comparison(s).` : `Not in any chain: ${label} is not in memory, a page fault (−1). Comparisons: ${cnt}.`, hit >= 0 ? { [`${hit},1`]: 'found' } : {}, { lookup: label });
      });
      fr(6, `Done. Frames found: ${found.join(', ') || 'none'}. Comparisons: ${probes.join(', ') || 'none'}.`, {});
      return { frames, result: { found, probes } };
    },
    gen(r) {
      const N = Math.floor(r() * 5), e = [], l = [];
      for (let i = 0; i < N; i++) e.push(r() < 0.25 ? '-' : `${Math.floor(r() * 4)}:${Math.floor(r() * 4)}`);
      const L = Math.floor(r() * 5);
      for (let i = 0; i < L; i++) l.push(`${Math.floor(r() * 4)}:${Math.floor(r() * 4)}`);
      return { entries: e.join(' '), lookups: l.join(' ') };
    },
    tests: [
      { input: { entries: '1:0 2:7 1:3 2:0', lookups: '1:0 2:7 1:9 2:0 3:0' }, expect: { found: [0, 1, -1, 3, -1], probes: [2, 1, 1, 1, 0] } },
      { input: { entries: '', lookups: '1:0' }, expect: { found: [-1], probes: [0] } },
      { input: { entries: '5:5', lookups: '5:5 5:6' }, expect: { found: [0, -1], probes: [1, 1] } },
      { input: { entries: '- 3:1 -', lookups: '3:1 0:0' }, expect: { found: [1, -1], probes: [1, 0] } },
      { input: { entries: '1:0', lookups: '' }, expect: { found: [], probes: [] } },
    ],
  });

  /* ---------- table view: RAID 4 and 5 parity ---------- */
  A.add({
    id: 'raid-parity', name: 'RAID 4 and 5 parity and the small-write update', domain: 'os', skill: 'os.fs_admin', view: 'table', family: 'Disk and files',
    summary: 'RAID 4 and RAID 5 protect a stripe of data blocks with one parity block, which is the XOR of all the data blocks. If one disk fails, XOR of the others gives back its block. RAID 4 keeps all parity on one disk, so every small write touches that disk. RAID 5 rotates parity across the disks. Changing one data block does not need a full re-read: the new parity is the old parity XOR the old data XOR the new data.',
    complexity: [['Parity computation', 'O(d) XORs for d data blocks'], ['Small write', '4 I/Os: 2 reads and 2 writes'], ['Full-stripe recompute', '(d − 1) reads and 2 writes: d + 1 I/Os']],
    code: ['parity = 0; for each data block D: parity = parity XOR D', 'small write: read the old D and the old parity', '  newParity = old parity XOR old D XOR new D', 'write the new D and the new parity (4 I/Os)', 'done: newParity equals the XOR of the new data'],
    inputs: [
      { key: 'data', label: 'Data blocks in the stripe (byte values 0 to 255)', type: 'numbers', default: '3 5 6 9', min: 2, max: 6, lo: 0, hi: 255, int: true },
      { key: 'level', label: 'RAID level', type: 'choice', default: '5', options: [['4', 'RAID 4 (parity on the last disk)'], ['5', 'RAID 5 (parity rotates)']] },
      { key: 'stripe', label: 'Stripe number (used by RAID 5)', type: 'int', default: '0', lo: 0, hi: 99 },
      { key: 'disk', label: 'Which data block to rewrite (0 = first)', type: 'int', default: '1', lo: 0, hi: 5 },
      { key: 'newValue', label: 'New value for that block (0 to 255)', type: 'int', default: '12', lo: 0, hi: 255 },
    ],
    presets: [
      { label: 'RAID 4, parity on the last disk', values: { level: '4', stripe: '7', disk: '0', newValue: '3' } },
      { label: 'RAID 5, parity on disk 1', values: { data: '255 1', stripe: '1', disk: '0', newValue: '0' } },
    ],
    run({ data, level, stripe, disk, newValue }) {
      const n = data.length;
      if (disk < 0 || disk >= n) throw new Error('disk must name one of the data blocks (0 to the number of data blocks minus 1)');
      const N = n + 1;
      const parityDisk = level === '4' ? N - 1 : N - 1 - (stripe % N);
      const dataDisk = [];
      for (let c = 0; c < N; c++) if (c !== parityDisk) dataDisk.push(c);
      const cols = [];
      for (let c = 0; c < N; c++) cols.push(c === parityDisk ? 'P (parity)' : `D${dataDisk.indexOf(c)}`);
      const runPar = [];
      let par = 0;
      data.forEach((d) => { par ^= d; runPar.push(par); });
      const oldP = par, oldD = data[disk], newP = oldP ^ oldD ^ newValue;
      const after = data.slice(); after[disk] = newValue;
      let chk = 0;
      after.forEach((d) => { chk ^= d; });
      const cellsFor = (vals, parVal) => {
        const r = [];
        for (let c = 0; c < N; c++) r.push(c === parityDisk ? parVal : vals[dataDisk.indexOf(c)]);
        return r;
      };
      const blank = Array.from({ length: N }, () => '');
      const frames = [];
      const fr = (line, note, rowBefore, rowAfter, hl) => frames.push({
        line, note, view: 'table', cols: cols.slice(), rows: [rowBefore.slice(), rowAfter.slice()], rowLabels: ['Before', 'After'], corner: 'Stripe', hl: hl || {},
      });
      fr(-1, `One stripe on ${N} disks. The parity block sits on disk ${parityDisk}. Parity is the XOR of all data blocks.`, cellsFor(data, ''), blank);
      data.forEach((d, k) => {
        const seen = data.map((x, i) => (i <= k ? x : ''));
        fr(0, `XOR in data block ${k} (${d}): running parity is ${runPar[k]}.`, cellsFor(seen, runPar[k]), blank, { [`0,${dataDisk[k]}`]: 'compare' });
      });
      fr(1, `Small write: read the old data block (${oldD}) and the old parity (${oldP}).`, cellsFor(data, oldP), blank, { [`0,${dataDisk[disk]}`]: 'compare', [`0,${parityDisk}`]: 'compare' });
      fr(2, `New parity = ${oldP} XOR ${oldD} XOR ${newValue} = ${newP}. The old value is removed from the parity and the new one added.`, cellsFor(data, oldP), cellsFor(after, newP), { [`1,${parityDisk}`]: 'write' });
      fr(3, `Write the new data block and the new parity: 4 I/Os in all (2 reads, 2 writes). Recomputing from the other blocks would take ${n + 1}: read the ${n - 1} other data blocks, then write the new data and the new parity.`, cellsFor(data, oldP), cellsFor(after, newP), { [`1,${dataDisk[disk]}`]: 'write', [`1,${parityDisk}`]: 'write' });
      fr(4, `Check: the XOR of the new data is ${chk}, which equals the new parity ${newP}.`, cellsFor(data, oldP), cellsFor(after, newP), { [`1,${parityDisk}`]: 'final' });
      return { frames, result: { parityDisk, parity: oldP, newParity: newP, smallWriteIO: 4, fullStripeIO: n + 1 } };
    },
    gen(r) {
      const d = H.ints(r, 2 + Math.floor(r() * 4), 0, 255);
      return { data: d, level: r() < 0.5 ? '4' : '5', stripe: Math.floor(r() * 10), disk: Math.floor(r() * d.length), newValue: H.ints(r, 1, 0, 255)[0] };
    },
    tests: [
      { input: { data: [3, 5, 6, 9], level: '5', stripe: 0, disk: 1, newValue: 12 }, expect: { parityDisk: 4, parity: 9, newParity: 0, smallWriteIO: 4, fullStripeIO: 5 } },
      { input: { data: [3, 5, 6, 9], level: '4', stripe: 7, disk: 0, newValue: 3 }, expect: { parityDisk: 4, parity: 9, newParity: 9, smallWriteIO: 4, fullStripeIO: 5 } },
      { input: { data: [255, 1], level: '5', stripe: 1, disk: 0, newValue: 0 }, expect: { parityDisk: 1, parity: 254, newParity: 1, smallWriteIO: 4, fullStripeIO: 3 } },
      { input: { data: [1, 2, 3], level: '5', stripe: 2, disk: 2, newValue: 7 }, expect: { parityDisk: 1, parity: 0, newParity: 4, smallWriteIO: 4, fullStripeIO: 4 } },
    ],
  });

  /* ---------- table view: free-space bitmap ---------- */
  A.add({
    id: 'free-space-bitmap', name: 'Free-space management: bitmap and free list', domain: 'os', skill: 'os.fs_admin', view: 'array', family: 'Disk and files',
    summary: 'A file system must know which disk blocks are free. A bitmap keeps one bit per block: 1 means used and 0 means free. Finding room for a file of several blocks means finding a run of consecutive zeros. This entry scans the bitmap for the first run long enough (first fit), and lists every free run, which is the same information a free list of extents holds.',
    complexity: [['Time', 'O(n) bit reads for n blocks'], ['Space', 'n bits for the bitmap'], ['Free list', 'one entry per free run instead']],
    code: ['start = −1; run = 0', 'for i = 0 to n − 1:', '  if bit[i] == 1: run = 0   (block i is used)', '  else: run = run + 1   (block i is free)', '    if run == need: start = i − need + 1; stop', 'done: start is the first run of need free blocks, or −1; runs lists every free run'],
    inputs: [
      { key: 'bitmap', label: 'Bitmap, block 0 first (1 = used, 0 = free)', type: 'numbers', default: '1 1 0 0 1 0 0 0 1 0', min: 1, max: 20, lo: 0, hi: 1, int: true },
      { key: 'need', label: 'Blocks needed in a row', type: 'int', default: '3', lo: 1, hi: 8 },
    ],
    presets: [
      { label: 'No run long enough', values: { bitmap: '1 0 1 0 1 0', need: '2' } },
      { label: 'Run at the very start', values: { bitmap: '0 0 0 1', need: '3' } },
    ],
    run({ bitmap, need }) {
      const n = bitmap.length, frames = [];
      let start = -1, run = 0, examined = n;
      const fr = (line, note, i, hl) => frames.push({
        line, note, view: 'array', rows: [{ label: 'Bitmap', cells: bitmap.slice(), hl: hl || {}, ptr: i == null ? {} : { i }, idx: true }],
        vars: { run, need },
      });
      fr(0, 'Start with no run. Scan the bitmap from block 0 and count free blocks in a row.', null, {});
      let found = false;
      for (let i = 0; i < n && !found; i++) {
        if (bitmap[i] === 1) {
          run = 0;
          fr(2, `Block ${i} is used, so the run starts again.`, i, {});
        } else {
          run++;
          const hl = {};
          for (let j = i - run + 1; j < i; j++) hl[j] = 'frontier';
          hl[i] = 'active';
          fr(3, `Block ${i} is free: the run is now ${run} long.`, i, hl);
          if (run === need) {
            start = i - need + 1; examined = i + 1; found = true;
            const done = {};
            for (let j = start; j <= i; j++) done[j] = 'done';
            fr(4, `${need} free blocks in a row, from ${start} to ${i}. Stop: start = ${start}.`, i, done);
          }
        }
      }
      if (!found) fr(5, `No run of ${need} free blocks. start = −1, after reading all ${n} blocks.`, null, {});
      const runs = [];
      let s = -1;
      for (let i = 0; i <= n; i++) {
        const free = i < n && bitmap[i] === 0;
        if (free && s < 0) s = i;
        if (!free && s >= 0) { runs.push([s, i - s]); s = -1; }
      }
      frames.push({
        line: 5, note: `Done. Free runs as [start, length]: ${runs.map((r) => `[${r[0]}, ${r[1]}]`).join(' ') || 'none'}.`, view: 'array',
        rows: [{ label: 'Bitmap', cells: bitmap.slice(), hl: {}, idx: true }],
        side: [{ label: 'Free runs', items: runs.map((r) => `${r[0]} to ${r[0] + r[1] - 1} (${r[1]} blocks)`) }],
      });
      return { frames, result: { start, examined, runs } };
    },
    gen(r) { return { bitmap: H.ints(r, 1 + Math.floor(r() * 12), 0, 1), need: 1 + Math.floor(r() * 4) }; },
    tests: [
      { input: { bitmap: [1, 1, 0, 0, 1, 0, 0, 0, 1, 0], need: 3 }, expect: { start: 5, examined: 8, runs: [[2, 2], [5, 3], [9, 1]] } },
      { input: { bitmap: [0, 0, 0], need: 3 }, expect: { start: 0, examined: 3, runs: [[0, 3]] } },
      { input: { bitmap: [1, 1], need: 1 }, expect: { start: -1, examined: 2, runs: [] } },
      { input: { bitmap: [0, 1, 0, 0, 0, 1], need: 2 }, expect: { start: 2, examined: 4, runs: [[0, 1], [2, 3]] } },
      { input: { bitmap: [0, 0], need: 3 }, expect: { start: -1, examined: 2, runs: [[0, 2]] } },
    ],
  });

  /* ---------- array view: FAT block chain traversal ---------- */
  A.add({
    id: 'fat-chain', name: 'FAT block chain traversal', domain: 'os', skill: 'os.fs_admin', view: 'array', family: 'Disk and files',
    summary: 'The File Allocation Table (FAT) keeps one entry per disk block. A file is a chain of blocks: the entry for each block names the next block, and the last block holds an end-of-file mark. Reading a file means following the chain from its first block. A broken chain shows up as a pointer to a free block, a pointer off the end of the disk, or a loop.',
    complexity: [['Time', 'O(length of the chain) when the chain is sound'], ['Extra space', 'O(length) for the list of blocks'], ['Loop check', 'a block is seen at most once']],
    code: ['blocks = []; cur = start', 'loop:', '  if cur is not a block number: status bad, stop', '  if FAT[cur] == 0: status free, stop (the chain reached a free block)', '  if cur is already in blocks: status loop, stop', '  add cur to blocks; if FAT[cur] == −1: status eof, stop', '  cur = FAT[cur]; repeat', 'done: blocks is the file, in order'],
    inputs: [
      { key: 'fat', label: 'FAT entries, block 0 first (0 = free, −1 = end of file, else next block)', type: 'numbers', default: '4 0 0 0 5 -1 0 0', min: 1, max: 12, lo: -1, hi: 15, int: true },
      { key: 'start', label: 'First block of the file', type: 'int', default: '0', lo: 0, hi: 11 },
    ],
    presets: [
      { label: 'A loop in the chain', values: { fat: '1 2 1', start: '0' } },
      { label: 'Chain points at a free block', values: { fat: '2 0 -1', start: '0' } },
    ],
    run({ fat, start }) {
      const n = fat.length, frames = [], blocks = [];
      const isBlock = (c) => c >= 0 && c < n;
      const fr = (line, note, cur, extra) => {
        const hl = {};
        blocks.forEach((b) => { hl[b] = 'path'; });
        if (cur != null && isBlock(cur)) hl[cur] = 'active';
        Object.assign(hl, extra || {});
        frames.push({
          line, note, view: 'array',
          rows: [{ label: 'FAT', cells: fat.slice(), hl, ptr: cur != null && isBlock(cur) ? { cur } : {}, idx: true }],
          side: [{ label: 'Chain so far', items: blocks.map(String) }],
        });
      };
      let cur = start, status = null;
      fr(0, `Start at block ${start}. The chain is empty so far.`, start);
      for (;;) {
        if (!isBlock(cur)) { status = 'bad'; fr(2, `Block ${cur} does not exist on this disk, so the pointer is bad.`, null); break; }
        if (fat[cur] === 0) { status = 'free'; fr(3, `FAT[${cur}] is 0: block ${cur} is free. A chain must not reach a free block.`, cur, { [cur]: 'miss' }); break; }
        if (blocks.includes(cur)) { status = 'loop'; fr(4, `Block ${cur} is already in the chain. Following the pointers would go round forever.`, cur, { [cur]: 'miss' }); break; }
        blocks.push(cur);
        if (fat[cur] === -1) { status = 'eof'; fr(5, `Block ${cur} holds the end-of-file mark (−1). The chain is complete.`, cur); break; }
        const nxt = fat[cur];
        fr(6, `Block ${cur} is in the file. Its entry points to block ${nxt}, so follow the pointer.`, cur);
        cur = nxt;
      }
      fr(7, `Done: status ${status}, ${blocks.length} block(s) in the file.`, null);
      return { frames, result: { blocks: blocks.slice(), status } };
    },
    gen(r) {
      const n = 1 + Math.floor(r() * 8);
      return { fat: H.ints(r, n, -1, n - 1), start: Math.floor(r() * n) };
    },
    tests: [
      { input: { fat: [4, 0, 0, 0, 5, -1, 0, 0], start: 0 }, expect: { blocks: [0, 4, 5], status: 'eof' } },
      { input: { fat: [1, 2, 1], start: 0 }, expect: { blocks: [0, 1, 2], status: 'loop' } },
      { input: { fat: [2, 0, -1], start: 0 }, expect: { blocks: [0, 2], status: 'eof' } },
      { input: { fat: [0, -1], start: 0 }, expect: { blocks: [], status: 'free' } },
      { input: { fat: [3, -1], start: 0 }, expect: { blocks: [0], status: 'bad' } },
      { input: { fat: [1, -1], start: 5 }, expect: { blocks: [], status: 'bad' } },
    ],
  });

  /* ---------- graph view: resource allocation graph cycle check ---------- */
  A.add({
    id: 'rag-cycle', name: 'Resource allocation graph (single instance) cycle check', domain: 'os', skill: 'os.deadlock', view: 'graph', family: 'Deadlock',
    summary: 'A resource allocation graph has process nodes and resource nodes. An edge from a process to a resource means the process is requesting it. An edge from a resource to a process means the process holds it. When every resource has one instance, a cycle in this graph means deadlock. A depth-first search finds a cycle by meeting a node that is still on the current path, so the cycle is the stretch of path from that node onward.',
    complexity: [['Time', 'O(V + E)'], ['Extra space', 'O(V) for colours and the path'], ['Valid only for', 'single-instance resources']],
    code: ['colour every node white', 'for each node n, in name order, if white: visit(n)', 'visit(u): mark u grey (on the path)', '  for each neighbour v of u, in name order:', '    if v is grey: a back edge, so a cycle and a deadlock', '    if v is white: visit(v)', 'u is finished: mark u black', 'done: deadlock if a cycle was found'],
    inputs: [{ key: 'edges', label: 'Edges A-B: process to resource is a request, resource to process is a hold', type: 'edges', default: 'P1-R1, R1-P2, P2-R2, R2-P1', max: 20 }],
    presets: [
      { label: 'A chain, no deadlock', values: { edges: 'P1-R1, R1-P2, P2-R2' } },
      { label: 'Two processes wait in a ring', values: { edges: 'P1-R1, R1-P2, P2-R2, R2-P1' } },
    ],
    legend: { active: 'on the path', visited: 'finished', compare: 'being checked', path: 'tree edge', miss: 'cycle edge' },
    run({ edges }) {
      const nodes = H.nodesOf(edges), adj = H.adj(edges, true);
      const color = {};
      nodes.forEach((n) => { color[n] = 0; });
      const path = [], frames = [], eh = {};
      let cycle = null;
      const nodeHlNow = () => {
        const o = {};
        nodes.forEach((n) => { if (color[n] === 1) o[n] = 'active'; else if (color[n] === 2) o[n] = 'visited'; });
        return o;
      };
      const snap = (line, note, extraEdge) => {
        const edgeHl = Object.assign({}, eh, extraEdge || {});
        frames.push({
          line, note, view: 'graph', directed: true, weighted: false,
          nodes: nodes.map((id) => ({ id })), edges: edges.map((e) => e.slice()),
          nodeHl: nodeHlNow(), edgeHl,
        });
      };
      const visit = (u) => {
        color[u] = 1; path.push(u);
        snap(2, `Enter ${u}: mark it grey, because it is on the current path.`);
        for (const [v] of adj[u]) {
          if (cycle) return;
          const key = H.ek(u, v, true);
          snap(3, `Look at edge ${u} → ${v}.`, { [key]: 'compare' });
          if (color[v] === 1) {
            cycle = path.slice(path.indexOf(v));
            snap(4, `${v} is grey, so it is on the path. The edge ${u} → ${v} closes a cycle: deadlock.`, { [key]: 'miss' });
            return;
          }
          if (color[v] === 0) {
            eh[key] = 'path';
            visit(v);
            if (cycle) return;
          }
        }
        color[u] = 2; path.pop();
        snap(6, `${u} has no more edges to follow, so it is finished: mark it black.`);
      };
      snap(0, 'Every node starts white (not visited). Visit the nodes in name order.');
      for (const u of nodes) {
        if (cycle) break;
        if (color[u] === 0) visit(u);
      }
      snap(7, cycle ? `Deadlock. The cycle is ${cycle.join(' → ')} → ${cycle[0]}.` : 'No cycle was found, so there is no deadlock.');
      return { frames, result: { deadlock: cycle !== null, cycle } };
    },
    gen(r) {
      const P = ['P1', 'P2', 'P3'], R = ['R1', 'R2', 'R3'], e = [];
      const k = Math.floor(r() * 7);
      for (let i = 0; i < k; i++) {
        const p = P[Math.floor(r() * 3)], q = R[Math.floor(r() * 3)];
        e.push(r() < 0.5 ? [p, q, 1] : [q, p, 1]);
      }
      return { edges: e };
    },
    tests: [
      { input: { edges: [['P1', 'R1', 1], ['R1', 'P2', 1], ['P2', 'R2', 1], ['R2', 'P1', 1]] }, expect: { deadlock: true, cycle: ['P1', 'R1', 'P2', 'R2'] } },
      { input: { edges: [['P1', 'R1', 1], ['R1', 'P2', 1], ['P2', 'R2', 1]] }, expect: { deadlock: false, cycle: null } },
      { input: { edges: [] }, expect: { deadlock: false, cycle: null } },
      { input: { edges: [['P1', 'P1', 1]] }, expect: { deadlock: true, cycle: ['P1'] } },
      { input: { edges: [['A', 'B', 1], ['A', 'C', 1], ['C', 'B', 1]] }, expect: { deadlock: false, cycle: null } },
      { input: { edges: [['B', 'C', 1], ['C', 'A', 1], ['A', 'B', 1]] }, expect: { deadlock: true, cycle: ['A', 'B', 'C'] } },
    ],
  });

  /* ---------- table view: bounded buffer with condition variables ---------- */
  A.add({
    id: 'condvar-buffer', name: 'Bounded buffer with condition variables', domain: 'os', skill: 'os.sync', view: 'table', family: 'Synchronization',
    summary: 'A bounded buffer lets a producer and a consumer share a fixed number of slots. A mutex protects the count. A condition variable is a wait queue: a thread that finds the buffer full (producer) or empty (consumer) sleeps on it, and the sleep releases the mutex in the same step. The other thread signals the condition after it changes the count. A woken thread must take the mutex and check the count again, because the other thread may have used up the item or slot first.',
    complexity: [['Per item', 'O(1) under the lock'], ['Space', 'O(capacity) buffer plus two wait queues'], ['Rule', 'check with while, never if, after a wait']],
    code: ['Producer: lock(m)', 'Producer: while count == capacity: wait(notFull, m)   (sleeps, releases m)', 'Producer: put one item; count++; signal(notEmpty); unlock(m)', 'Consumer: lock(m)', 'Consumer: while count == 0: wait(notEmpty, m)   (sleeps, releases m)', 'Consumer: take one item; count--; signal(notFull); unlock(m)', 'done: both threads have moved all their items'],
    inputs: [
      { key: 'capacity', label: 'Buffer capacity (slots)', type: 'int', default: '2', lo: 1, hi: 3 },
      { key: 'items', label: 'Items each thread moves', type: 'int', default: '3', lo: 1, hi: 4 },
      { key: 'schedule', label: 'Turn order (P or C for each step)', type: 'text', default: 'C P P C P C C P P C C P C C P P', max: 60 },
    ],
    presets: [
      { label: 'Consumer waits on an empty buffer', values: { capacity: '1', items: '2', schedule: 'C C P P P P C C C C C C' } },
      { label: 'Producer runs ahead', values: { capacity: '2', items: '1', schedule: 'P P P P' } },
    ],
    run({ capacity, items, schedule }) {
      const turns = schedule.split('').filter((c) => c === 'P' || c === 'C');
      const other = { P: 'C', C: 'P' };
      const st = { P: 'lock', C: 'lock' };
      let count = 0, owner = null, produced = 0, consumed = 0;
      const events = [], rows = [], frames = [];
      const fr = (line, note, hl) => frames.push({
        line, note, view: 'table', cols: ['Turn', 'Thread', 'What happens', 'Items in buffer', 'Lock holder'],
        rows: copyRows(rows), hl: hl || {},
        side: [{ label: 'Producer', items: [st.P] }, { label: 'Consumer', items: [st.C] }],
      });
      fr(0, `The buffer holds up to ${capacity} item(s). Each step below is one turn for one thread.`, {});
      turns.forEach((X, i) => {
        const s = st[X];
        let line, ev, note;
        if (s === 'done') { line = -1; ev = `${X} finished`; note = `${X} has moved all its items, so this turn does nothing.`; }
        else if (s === 'sleep') { line = X === 'P' ? 1 : 4; ev = `${X} asleep`; note = `${X} is asleep on its condition variable, so this turn does nothing.`; }
        else if (s === 'lock') {
          line = X === 'P' ? 0 : 3;
          if (owner === null) { owner = X; st[X] = 'check'; ev = `${X} locks`; note = `${X} takes the mutex.`; }
          else { ev = `${X} finds lock held`; note = `The mutex is held by ${owner}, so ${X} waits its turn.`; }
        } else if (s === 'check') {
          if (X === 'P') {
            line = 1;
            if (count === capacity) { owner = null; st.P = 'sleep'; ev = 'P waits (full)'; note = 'The buffer is full. P sleeps on notFull and releases the mutex.'; }
            else { st.P = 'put'; ev = 'P sees room'; note = 'The buffer has room, so the while test is false and P goes on.'; }
          } else {
            line = 4;
            if (count === 0) { owner = null; st.C = 'sleep'; ev = 'C waits (empty)'; note = 'The buffer is empty. C sleeps on notEmpty and releases the mutex.'; }
            else { st.C = 'take'; ev = 'C sees item'; note = 'The buffer has an item, so C goes on.'; }
          }
        } else if (s === 'put') {
          count++; produced++; st.P = 'unlock'; line = 2;
          if (st.C === 'sleep') { st.C = 'lock'; ev = `P puts ${produced} and wakes C`; note = `P puts item ${produced} and signals notEmpty. C wakes, but must take the mutex again.`; }
          else { ev = `P puts ${produced}`; note = `P puts item ${produced} in the buffer. Nobody was waiting for it.`; }
        } else if (s === 'take') {
          count--; consumed++; st.C = 'unlock'; line = 5;
          if (st.P === 'sleep') { st.P = 'lock'; ev = `C takes ${consumed} and wakes P`; note = `C takes item ${consumed} and signals notFull. P wakes, but must take the mutex again.`; }
          else { ev = `C takes ${consumed}`; note = `C takes item ${consumed} out of the buffer.`; }
        } else {
          owner = null; line = X === 'P' ? 2 : 5; ev = `${X} unlocks`; note = `${X} releases the mutex.`;
          if (X === 'P') st.P = produced === items ? 'done' : 'lock';
          else st.C = consumed === items ? 'done' : 'lock';
        }
        events.push(ev);
        rows.push([i + 1, X, ev, count, owner || 'free']);
        fr(line, note, { [`${rows.length - 1},2`]: 'active' });
      });
      fr(6, `Done. Produced ${produced}, consumed ${consumed}, ${count} left in the buffer.`, {});
      return { frames, result: { events: events.slice(), count, produced, consumed } };
    },
    gen(r) {
      const n = Math.floor(r() * 13), s = [];
      for (let i = 0; i < n; i++) s.push(r() < 0.5 ? 'P' : 'C');
      return { capacity: 1 + Math.floor(r() * 3), items: 1 + Math.floor(r() * 3), schedule: s.join(' ') };
    },
    tests: [
      { input: { capacity: 1, items: 1, schedule: 'CP' }, expect: { events: ['C locks', 'P finds lock held'], count: 0, produced: 0, consumed: 0 } },
      { input: { capacity: 1, items: 1, schedule: 'PPPPCCCC' }, expect: { events: ['P locks', 'P sees room', 'P puts 1', 'P unlocks', 'C locks', 'C sees item', 'C takes 1', 'C unlocks'], count: 0, produced: 1, consumed: 1 } },
      { input: { capacity: 1, items: 2, schedule: 'CCPPPPCCCCCC' }, expect: { events: ['C locks', 'C waits (empty)', 'P locks', 'P sees room', 'P puts 1 and wakes C', 'P unlocks', 'C locks', 'C sees item', 'C takes 1', 'C unlocks', 'C locks', 'C waits (empty)'], count: 0, produced: 1, consumed: 1 } },
      { input: { capacity: 2, items: 1, schedule: 'PPPP' }, expect: { events: ['P locks', 'P sees room', 'P puts 1', 'P unlocks'], count: 1, produced: 1, consumed: 0 } },
      { input: { capacity: 2, items: 1, schedule: '' }, expect: { events: [], count: 0, produced: 0, consumed: 0 } },
    ],
  });

  /* ---------- table view: Lamport's bakery algorithm ---------- */
  A.add({
    id: 'bakery', name: 'Lamport\'s bakery algorithm', domain: 'os', skill: 'os.sync', view: 'table', family: 'Synchronization',
    summary: 'The bakery algorithm gives mutual exclusion to any number of threads without a hardware instruction. Each thread takes a ticket one larger than the largest ticket it sees. A thread first marks that it is choosing a ticket, so others wait for its number to be final. The thread with the smallest (ticket, id) pair enters first. Ties on ticket value are broken by thread id, so the order is always total. This lab runs two threads, A and B.',
    complexity: [['Time to enter', 'O(n) checks per entry, n threads'], ['Space', 'two arrays of n values'], ['Needs', 'only ordinary reads and writes, no atomic instruction'], ['Ticket size', 'can grow without limit in this simple form']],
    code: ['choosing[i] = true', 'number[i] = 1 + the largest number[j] over all threads j', 'choosing[i] = false', 'for the other thread j: while choosing[j]: wait', '  while number[j] != 0 and (number[j], j) < (number[i], i): wait', 'critical section', 'number[i] = 0   (leave)', 'done'],
    inputs: [{ key: 'schedule', label: 'Turn order (A or B for each step)', type: 'text', default: 'AAAAABBBBBAABBB', max: 60 }],
    presets: [
      { label: 'One thread alone', values: { schedule: 'AAAAAAA' } },
      { label: 'Both start at once', values: { schedule: 'ABABABABABABABAB' } },
    ],
    run({ schedule }) {
      const turns = schedule.split('').filter((c) => c === 'A' || c === 'B');
      const id = { A: 0, B: 1 }, other = { A: 'B', B: 'A' };
      const num = { A: 0, B: 0 }, ch = { A: false, B: false }, st = { A: 'start', B: 'start' };
      const taken = { A: 0, B: 0 };
      const enter = [], rows = [], frames = [];
      let waits = 0, maxIn = 0;
      const inCS = () => ['A', 'B'].filter((t) => st[t] === 'cs' || st[t] === 'exit').length;
      const fr = (line, note, hl) => frames.push({
        line, note, view: 'table', cols: ['Turn', 'Thread', 'What happens', 'Ticket A', 'Ticket B'],
        rows: copyRows(rows), hl: hl || {},
        side: ['A', 'B'].map((t) => ({ label: 'Thread ' + t, items: [st[t] + (ch[t] ? ' (choosing)' : '')] })),
      });
      fr(0, 'Each thread takes a ticket one above the largest ticket it can see. The lowest (ticket, id) pair goes first. A ticket of 0 means no ticket.', {});
      turns.forEach((X, i) => {
        const J = other[X], s = st[X];
        let line, ev, note;
        if (s === 'done') { line = -1; ev = `${X} finished`; note = `${X} has left, so this turn does nothing.`; }
        else if (s === 'start') { ch[X] = true; st[X] = 'ticket'; line = 0; ev = `${X} starts choosing`; note = `${X} sets choosing, so the other thread will wait for its ticket.`; }
        else if (s === 'ticket') {
          num[X] = 1 + Math.max(num.A, num.B); taken[X] = num[X]; st[X] = 'unchoose'; line = 1;
          ev = `${X} takes ticket ${num[X]}`; note = `${X} reads the largest ticket (${num[X] - 1}) and takes one more.`;
        } else if (s === 'unchoose') { ch[X] = false; st[X] = 'waitChoose'; line = 2; ev = `${X} stops choosing`; note = `${X} has a final ticket, so it clears choosing.`; }
        else if (s === 'waitChoose') {
          line = 3;
          if (ch[J]) { waits++; ev = `${X} waits: ${J} is choosing`; note = `${J} is still choosing a ticket, so ${X} must wait for it.`; }
          else { st[X] = 'waitNumber'; ev = `${X} sees ${J} is not choosing`; note = num[J] ? `${J} has a final ticket, so ${X} can compare tickets.` : `${J} is not choosing and holds no ticket yet, so ${X} does not wait for it.`; }
        } else if (s === 'waitNumber') {
          line = 4;
          const ahead = num[J] !== 0 && (num[J] < num[X] || (num[J] === num[X] && id[J] < id[X]));
          if (ahead) { waits++; ev = `${X} waits: ${J} has ticket ${num[J]} and goes first`; note = `${X} waits, because ${J} holds a smaller (ticket, id) pair, so ${J} goes first.`; }
          else { st[X] = 'cs'; enter.push(X); line = 5; ev = `${X} enters the critical section`; note = `${X} is first in line, so it enters.`; }
        } else if (s === 'cs') { st[X] = 'exit'; line = 5; ev = `${X} works in the critical section`; note = `${X} does its shared work.`; }
        else { num[X] = 0; st[X] = 'done'; line = 6; ev = `${X} leaves: ticket reset to 0`; note = `${X} leaves, so its ticket is reset to 0.`; }
        maxIn = Math.max(maxIn, inCS());
        rows.push([i + 1, X, ev, num.A, num.B]);
        fr(line, note, { [`${rows.length - 1},2`]: 'active' });
      });
      fr(7, `Done. Entered in order: ${enter.join(' then ') || 'nobody'}. Waits: ${waits}.`, {});
      return { frames, result: { order: enter.slice(), tickets: [taken.A, taken.B], maxInCS: maxIn, waits } };
    },
    gen(r) {
      const n = Math.floor(r() * 15), s = [];
      for (let i = 0; i < n; i++) s.push(r() < 0.5 ? 'A' : 'B');
      return { schedule: s.join(' ') };
    },
    tests: [
      { input: { schedule: 'AAAAAAA' }, expect: { order: ['A'], tickets: [1, 0], maxInCS: 1, waits: 0 } },
      { input: { schedule: 'AB' }, expect: { order: [], tickets: [0, 0], maxInCS: 0, waits: 0 } },
      { input: { schedule: 'ABAAAA' }, expect: { order: [], tickets: [1, 0], maxInCS: 0, waits: 2 } },
      { input: { schedule: 'AAAAABBBBBAABBB' }, expect: { order: ['A', 'B'], tickets: [1, 2], maxInCS: 1, waits: 1 } },
      { input: { schedule: '' }, expect: { order: [], tickets: [0, 0], maxInCS: 0, waits: 0 } },
    ],
  });

  /* ---------- table view: write-ahead journaling and crash replay ---------- */
  A.add({
    id: 'journal-replay', name: 'Write-ahead journaling and crash replay', domain: 'os', skill: 'os.fs_admin', view: 'table', family: 'Disk and files',
    summary: 'A write-ahead journal records every change in a log before the change reaches the data blocks. A transaction counts as committed only when its COMMIT record is in the log. After a crash, recovery reads the log from the start and redoes the changes of every committed transaction, in log order. Changes of transactions that never committed are ignored. Redo is safe to repeat, because writing the same value twice leaves the same result. This lab keeps a redo-only log of new values, so recovery never has to undo anything.',
    complexity: [['Recovery time', 'O(log length) for one scan and one redo pass'], ['Space', 'the log itself'], ['Rule', 'in this redo-only model, a block is written only after its COMMIT is logged']],
    code: ['scan the log from the start, up to the crash', '  BEGIN t: transaction t is open', '  SET t block value: log the new value first', '  COMMIT t: transaction t is committed', '  APPLY t: copy t’s logged values into the blocks', 'redo: for each SET of a committed transaction, in log order, write its value', 'discard: transactions that never committed are ignored', 'done: the disk holds every committed change'],
    inputs: [{ key: 'log', label: 'Log records separated by ; (BEGIN t, SET t block value, COMMIT t, APPLY t, CRASH)', type: 'text', default: 'BEGIN 1; SET 1 A 5; COMMIT 1; APPLY 1; BEGIN 2; SET 2 B 7; COMMIT 2; BEGIN 3; SET 3 A 8; CRASH', max: 240 }],
    presets: [
      { label: 'Crash before commit', values: { log: 'BEGIN 1; SET 1 A 4; CRASH' } },
      { label: 'Two commits on one block', values: { log: 'BEGIN 1; SET 1 A 1; COMMIT 1; APPLY 1; BEGIN 2; SET 2 A 2; COMMIT 2; CRASH' } },
    ],
    run({ log }) {
      const raw = log.split(/;|\n/).map((s) => s.trim()).filter(Boolean);
      const num = (x) => { if (!/^\d+$/.test(x)) throw new Error(`"${x}" should be a whole number`); return Number(x); };
      const ops = [];
      let crashed = false;
      for (const r of raw) {
        const w = r.split(/\s+/);
        if (w[0] === 'CRASH') { crashed = true; break; }
        if (w[0] === 'BEGIN' && w.length === 2) ops.push({ k: 'BEGIN', text: r, t: num(w[1]) });
        else if (w[0] === 'SET' && w.length === 4 && /^[A-Z]$/.test(w[2])) ops.push({ k: 'SET', text: r, t: num(w[1]), b: w[2], v: num(w[3]) });
        else if (w[0] === 'COMMIT' && w.length === 2) ops.push({ k: 'COMMIT', text: r, t: num(w[1]) });
        else if (w[0] === 'APPLY' && w.length === 2) ops.push({ k: 'APPLY', text: r, t: num(w[1]) });
        else throw new Error(`Cannot read "${r}". Write BEGIN t, SET t block value, COMMIT t, APPLY t or CRASH.`);
      }
      const blocks = [...new Set(ops.filter((o) => o.k === 'SET').map((o) => o.b))].sort();
      const disk = {};
      blocks.forEach((b) => { disk[b] = 0; });
      const status = {}, begins = [], setsLog = [], mainRows = [], frames = [];
      const last = () => ({ [`${mainRows.length - 1},1`]: 'active' });
      const also = (rows, labels) => (blocks.length ? [{ view: 'table', title: 'Disk blocks', cols: blocks.slice(), rows, rowLabels: labels, corner: 'Block' }] : undefined);
      const p1 = (line, note, hl) => frames.push({
        line, note, view: 'table', cols: ['Log record', 'What happens'], rows: copyRows(mainRows), hl: hl || {},
        also: also([blocks.map((b) => disk[b])], ['Disk']),
      });
      p1(0, 'Recovery reads the log from the first record up to the crash. The records describe what happened before the crash, so each one is shown as it is read.', {});
      for (const o of ops) {
        if (o.k === 'BEGIN') {
          if (status[o.t] !== undefined) throw new Error(`transaction ${o.t} began twice`);
          status[o.t] = 'open'; begins.push(o.t);
          mainRows.push([o.text, `Transaction ${o.t} is open.`]);
          p1(1, `BEGIN ${o.t}: transaction ${o.t} is open. Nothing from transaction ${o.t} is on disk yet.`, last());
        } else if (o.k === 'SET') {
          if (status[o.t] !== 'open') throw new Error(`SET ${o.t} needs an open transaction`);
          setsLog.push(o);
          mainRows.push([o.text, `New value ${o.v} for block ${o.b} is logged first.`]);
          p1(2, `SET: the log now holds ${o.b} = ${o.v} for transaction ${o.t}. The data block is not touched yet.`, last());
        } else if (o.k === 'COMMIT') {
          if (status[o.t] !== 'open') throw new Error(`COMMIT ${o.t} needs an open transaction`);
          status[o.t] = 'committed';
          mainRows.push([o.text, `Transaction ${o.t} is committed: it must survive a crash.`]);
          p1(3, `COMMIT ${o.t}: once this record is in the log, the transaction is durable.`, last());
        } else {
          if (status[o.t] !== 'committed') throw new Error(`APPLY ${o.t} before COMMIT breaks write-ahead logging`);
          setsLog.filter((s) => s.t === o.t).forEach((s) => { disk[s.b] = s.v; });
          mainRows.push([o.text, `The changes of transaction ${o.t} are written into the blocks.`]);
          p1(4, `APPLY ${o.t}: the blocks on disk now hold transaction ${o.t}'s values.`, last());
        }
      }
      if (crashed) {
        mainRows.push(['CRASH', 'Power fails here. Records after this point are never read.']);
        p1(0, 'CRASH: the power fails. Everything after this point is lost.', last());
      }
      const before = Object.assign({}, disk);
      const cur = Object.assign({}, disk);
      const p2 = (line, note, hl) => frames.push({
        line, note, view: 'table', cols: ['Log record', 'What happens'], rows: copyRows(mainRows), hl: hl || {},
        also: also([blocks.map((b) => before[b]), blocks.map((b) => cur[b])], ['At crash', 'After redo so far']),
      });
      const redone = [];
      setsLog.filter((s) => status[s.t] === 'committed').forEach((s) => {
        cur[s.b] = s.v;
        redone.push(`${s.t} ${s.b}=${s.v}`);
        p2(5, `Redo transaction ${s.t}: write ${s.b} = ${s.v} to its block.`, { [`1,${blocks.indexOf(s.b)}`]: 'write' });
      });
      const discarded = begins.filter((t) => status[t] === 'open');
      p2(6, discarded.length ? `${discarded.length === 1 ? 'Transaction' : 'Transactions'} ${discarded.join(', ')} ${discarded.length === 1 ? 'never committed, so its change is ignored.' : 'never committed, so their changes are ignored.'}` : 'No open transactions, so nothing is discarded.', {});
      p2(7, `Done. Disk after recovery: ${blocks.map((b) => `${b} = ${cur[b]}`).join(', ') || 'no blocks'}.`, {});
      return { frames, result: { before, after: Object.assign({}, cur), redone, discarded } };
    },
    gen(r) {
      const parts = [];
      for (let t = 1; t <= 2; t++) {
        parts.push(`BEGIN ${t}`);
        const k = 1 + Math.floor(r() * 2);
        for (let i = 0; i < k; i++) parts.push(`SET ${t} ${r() < 0.5 ? 'A' : 'B'} ${Math.floor(r() * 10)}`);
        if (r() < 0.7) {
          parts.push(`COMMIT ${t}`);
          if (r() < 0.5) parts.push(`APPLY ${t}`);
        }
        if (r() < 0.3) break;
      }
      if (r() < 0.6) parts.push('CRASH');
      return { log: parts.join('; ') };
    },
    tests: [
      { input: { log: 'BEGIN 1; SET 1 A 5; COMMIT 1; APPLY 1; BEGIN 2; SET 2 B 7; COMMIT 2; BEGIN 3; SET 3 A 8; CRASH' }, expect: { before: { A: 5, B: 0 }, after: { A: 5, B: 7 }, redone: ['1 A=5', '2 B=7'], discarded: [3] } },
      { input: { log: 'BEGIN 1; SET 1 A 4; CRASH' }, expect: { before: { A: 0 }, after: { A: 0 }, redone: [], discarded: [1] } },
      { input: { log: 'BEGIN 1; SET 1 A 4; COMMIT 1; CRASH' }, expect: { before: { A: 0 }, after: { A: 4 }, redone: ['1 A=4'], discarded: [] } },
      { input: { log: 'BEGIN 1; SET 1 A 1; COMMIT 1; APPLY 1; BEGIN 2; SET 2 A 2; COMMIT 2; CRASH' }, expect: { before: { A: 1 }, after: { A: 2 }, redone: ['1 A=1', '2 A=2'], discarded: [] } },
      { input: { log: 'BEGIN 1; SET 1 A 9; CRASH; COMMIT 1' }, expect: { before: { A: 0 }, after: { A: 0 }, redone: [], discarded: [1] } },
      { input: { log: '' }, expect: { before: {}, after: {}, redone: [], discarded: [] } },
    ],
  });
})();

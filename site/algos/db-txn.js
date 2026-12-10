/* Algorithm Lab, group db-txn: schedules, serializability, locking, timestamps, multiversion reads,
   isolation levels, recovery (undo/redo and ARIES) and two-phase commit.
   Contract: docs/ALGO_BRIEF.md. Every convention is written in docs/algo_specs/db-txn.md. */
(function () {
  'use strict';
  const A = (typeof window !== 'undefined' ? window : globalThis).NXALGO;
  const { H } = A;

  /* ---------- shared helpers ---------- */
  const numSort = (a, b) => a - b;
  const list = (ts) => ts.map((t) => 'T' + t).join(', ');
  const txnsOf = (ops) => [...new Set(ops.map((o) => o.t))].sort(numSort);

  // Schedule text: R1(A) reads A for T1, W2(B) writes B for T2, C1 commits T1.
  // Transactions are 1 to 9 and items are one capital letter. Operations run in the order written.
  function parseOps(text) {
    const s = String(text == null ? '' : text).trim();
    if (!s) return [];
    const toks = s.split(/\s+/);
    if (toks.length > 40) throw new Error('At most 40 operations.');
    const ops = [], ended = {};
    toks.forEach((tok) => {
      const m = /^([RWC])([1-9])(?:\(([A-Z])\))?$/.exec(tok);
      if (!m) throw new Error(`"${tok}" is not an operation. Write R1(A), W2(B) or C1.`);
      const kind = m[1], t = Number(m[2]), x = m[3] || null;
      if (kind !== 'C' && !x) throw new Error(`"${tok}" needs an item in brackets, such as ${kind}${t}(A).`);
      if (kind === 'C' && x) throw new Error(`"${tok}": a commit takes no item. Write C${t}.`);
      if (ended[t]) throw new Error(`"${tok}": transaction ${t} already committed.`);
      if (kind === 'C') ended[t] = true;
      ops.push({ kind, t, x, str: kind === 'C' ? `C${t}` : `${kind}${t}(${x})` });
    });
    return ops;
  }

  // Log text: "1 T1 UPDATE A 5 9, 2 T1 COMMIT". LSNs run 1, 2, 3 in order.
  // Locking rule (strict): an item may be updated by T only if every earlier uncommitted writer of it is T itself.
  function parseLog(text, allowEnd) {
    const s = String(text == null ? '' : text).trim();
    if (!s) return [];
    const parts = s.split(',').map((p) => p.trim()).filter(Boolean);
    const recs = [], committed = {}, ended = {}, last = {};
    parts.forEach((part, i) => {
      const tok = part.split(/\s+/), lsn = Number(tok[0]);
      if (lsn !== i + 1) throw new Error(`Record ${i + 1}: LSNs run 1, 2, 3 in order (found ${tok[0]}).`);
      const m = /^T([1-9])$/.exec(tok[1] || '');
      if (!m) throw new Error(`Record ${lsn}: the transaction is T1 to T9.`);
      const t = Number(m[1]), kind = tok[2];
      if (kind === 'UPDATE') {
        if (committed[t]) throw new Error(`Record ${lsn}: T${t} cannot update after its COMMIT.`);
        if (tok.length !== 6 || !/^[A-Z]$/.test(tok[3] || '') || !/^\d{1,2}$/.test(tok[4] || '') || !/^\d{1,2}$/.test(tok[5] || '')) {
          throw new Error(`Record ${lsn}: write UPDATE A 5 9 (item, old value, new value, each 0 to 99).`);
        }
        const x = tok[3];
        recs.forEach((u) => {
          if (u.type === 'UPDATE' && u.x === x && u.t !== t && committed[u.t] == null) {
            throw new Error(`Record ${lsn}: T${t} writes ${x} while T${u.t} has an uncommitted write to it. Strict locking forbids this.`);
          }
        });
        recs.push({ lsn, t, type: 'UPDATE', x, old: Number(tok[4]), nu: Number(tok[5]), prev: last[t] || 0 });
      } else if (kind === 'COMMIT' && tok.length === 3) {
        if (committed[t]) throw new Error(`Record ${lsn}: T${t} already committed.`);
        committed[t] = lsn;
        recs.push({ lsn, t, type: 'COMMIT', prev: last[t] || 0 });
      } else if (allowEnd && kind === 'END' && tok.length === 3) {
        if (!committed[t] || ended[t]) throw new Error(`Record ${lsn}: END follows the COMMIT of the same transaction.`);
        ended[t] = lsn;
        recs.push({ lsn, t, type: 'END', prev: last[t] || 0 });
      } else {
        throw new Error(`Record ${lsn}: use UPDATE or COMMIT${allowEnd ? ' or END' : ''}.`);
      }
      last[t] = lsn;
    });
    return recs;
  }

  // Disk text: "A=5 B=3" (undo/redo) or "A=5@1 B=3@0" (ARIES: value, then pageLSN). Missing items are 0 with pageLSN 0.
  function parseDisk(text, withLsn) {
    const s = String(text == null ? '' : text).trim(), out = {};
    if (!s) return out;
    s.split(/\s+/).forEach((tok) => {
      const m = withLsn ? /^([A-Z])=(\d{1,2})@(\d{1,2})$/.exec(tok) : /^([A-Z])=(\d{1,2})$/.exec(tok);
      if (!m) throw new Error(withLsn ? `"${tok}": write each item as A=5@0 (value, then pageLSN).` : `"${tok}": write each item as A=5.`);
      out[m[1]] = { v: Number(m[2]), p: withLsn ? Number(m[3]) : 0 };
    });
    return out;
  }

  function describeRec(r) {
    if (r.type === 'UPDATE') return `T${r.t} UPDATE ${r.x} ${r.old} ${r.nu}`;
    if (r.type === 'COMMIT') return `T${r.t} COMMIT`;
    if (r.type === 'END') return `T${r.t} END`;
    return `CLR for T${r.t}: undo ${r.x} to ${r.v}`;
  }

  /* ---------- locking simulator (strict two-phase locking, optional wait-die or wound-wait) ---------- */
  // Rules (also in the spec): R asks for S, W asks for X. Grant when no other holder has a conflicting mode.
  // A transaction that waits is blocked: its later operations queue behind the waiting one.
  // Commit releases all locks. Released items grant their queue in arrival order, one request at a time.
  function lockSim(text, policy, L) {
    const ops = parseOps(text), T = txnsOf(ops), cols = T.map((t) => 'T' + t);
    const frames = [], rows = [], hl = {};
    const hold = {}, queue = {}, blocked = {}, pending = {}, aborted = {};
    const executed = [], waited = [];
    const ci = (t) => T.indexOf(t);
    const lockVars = () => {
      const o = {};
      Object.keys(hold).sort().forEach((x) => {
        const ks = Object.keys(hold[x]).map(Number).sort(numSort);
        if (ks.length) o[x] = ks.map((t) => `T${t}:${hold[x][t]}`).join(' ');
      });
      return o;
    };
    const waitVars = () => {
      const o = {};
      Object.keys(queue).sort().forEach((x) => { if (queue[x].length) o[x] = queue[x].map((e) => e.op.str).join(' '); });
      return o;
    };
    const frame = (line, note, t, cell, kind) => {
      if (t != null) {
        const row = cols.map(() => '');
        row[ci(t)] = cell;
        rows.push(row);
        hl[(rows.length - 1) + ',' + ci(t)] = kind;
      }
      frames.push({ line, note, cols, rows: rows.map((r) => r.slice()), hl: Object.assign({}, hl), vars: { locks: lockVars(), waiting: waitVars() } });
    };
    const conflicts = (t, x, mode) => {
      const h = hold[x] || {};
      return Object.keys(h).map(Number).filter((o) => o !== t && !(mode === 'S' && h[o] === 'S')).sort(numSort);
    };
    const dropLocks = (t) => { Object.keys(hold).forEach((x) => { delete hold[x][t]; }); };
    const abortTxn = (t) => {
      aborted[t] = true;
      blocked[t] = false;
      pending[t] = [];
      Object.keys(queue).forEach((x) => { queue[x] = queue[x].filter((e) => e.t !== t); });
      dropLocks(t);
    };
    const grantOp = (op) => {
      const mode = op.kind === 'R' ? 'S' : 'X', was = (hold[op.x] || {})[op.t] || null;
      const word = was === 'S' && mode === 'X' ? 'S upgraded to X' : `${mode} lock granted`;
      if (was !== 'X') { hold[op.x] = hold[op.x] || {}; hold[op.x][op.t] = mode; }
      executed.push(op.str);
      return `${op.str}: ${word} on ${op.x}`;
    };
    function issue(op) {
      const t = op.t;
      if (op.kind === 'C') {
        executed.push(op.str);
        dropLocks(t);
        frame(L.commit, `T${t} commits. Strict two-phase locking keeps locks until commit, so every lock T${t} holds is released now.`, t, `${op.str}: commit, release locks`, 'final');
        return;
      }
      const mode = op.kind === 'R' ? 'S' : 'X';
      const was = (hold[op.x] || {})[t] || null;
      if (was === 'X' || was === mode) {
        executed.push(op.str);
        frame(L.grant, `T${t} already holds a lock on ${op.x} that covers ${op.str}, so nothing has to wait.`, t, `${op.str}: already covered`, 'done');
        return;
      }
      let c = conflicts(t, op.x, mode);
      if (policy === 'wait-die' && c.some((h) => h < t)) {
        const older = c.filter((h) => h < t);
        abortTxn(t);
        frame(L.die, `${op.str} needs a lock held by an older transaction (${list(older)}). Under wait-die the younger requester dies: T${t} aborts, releases its locks, and its later operations are skipped.`, t, `${op.str}: dies, aborted`, 'miss');
        return;
      }
      if (policy === 'wound-wait') {
        c.filter((h) => h > t).forEach((h) => {
          abortTxn(h);
          frame(L.wound, `T${t} is older than T${h}, which holds ${op.x}. Under wound-wait the older transaction wounds the younger one: T${h} aborts and releases its locks.`, h, `wounded by T${t}`, 'miss');
        });
        c = conflicts(t, op.x, mode);
      }
      if (!c.length) {
        const word = grantOp(op);
        frame(L.grant, `No other transaction holds a conflicting lock on ${op.x}, so ${op.str} runs at once.`, t, word, 'done');
        return;
      }
      blocked[t] = true;
      waited.push(op.str);
      (queue[op.x] = queue[op.x] || []).push({ t, mode, op });
      frame(L.wait, `${op.str} needs ${mode === 'S' ? 'a shared' : 'an exclusive'} lock on ${op.x}, but ${list(c)} holds a conflicting lock. T${t} waits in the queue for ${op.x}.`, t, `${op.str}: waits for ${list(c)}`, 'frontier');
    }
    function drain(t) {
      while (!blocked[t] && !aborted[t] && pending[t] && pending[t].length) issue(pending[t].shift());
    }
    function wake() {
      let go = true;
      while (go) {
        go = false;
        for (const x of Object.keys(queue).sort()) {
          const q = queue[x];
          if (!q || !q.length || conflicts(q[0].t, x, q[0].mode).length) continue;
          const e = q.shift();
          blocked[e.t] = false;
          const word = grantOp(e.op);
          frame(L.resume, `T${e.t} was waiting, and nothing holds a conflicting lock on ${x} now, so ${e.op.str} runs.`, e.t, `${word} (after waiting)`, 'current');
          drain(e.t);
          go = true;
          break;
        }
      }
    }
    frame(L.init, ops.length ? 'Operations run in the order given. A read takes an S lock, a write takes an X lock, and a commit releases everything.' : 'The schedule is empty, so nothing runs.', null, null, null);
    for (const op of ops) {
      if (aborted[op.t]) {
        frame(L.init, `${op.str} is skipped, because T${op.t} was aborted earlier.`, op.t, `${op.str}: skipped`, 'removed');
        continue;
      }
      (pending[op.t] = pending[op.t] || []).push(op);
      if (blocked[op.t]) {
        frame(L.queue, `T${op.t} is still waiting, so ${op.str} is queued behind its earlier operations.`, op.t, `${op.str}: queued`, 'frontier');
        continue;
      }
      drain(op.t);
      wake();
    }
    const stuck = Object.keys(blocked).filter((t) => blocked[t]).map(Number).sort(numSort);
    frame(L.done, stuck.length ? `The input is over and ${list(stuck)} still wait. Nothing is left that could release their locks, so they are stuck: a cycle of waits is a deadlock.` : 'The input is over and nothing is waiting.', null, null, null);
    return {
      frames,
      result: { executed: executed.slice(), waited: waited.slice(), aborted: Object.keys(aborted).map(Number).sort(numSort), stuck },
    };
  }

  const L_2PL = { init: 0, queue: 1, grant: 2, die: 3, wound: 3, wait: 3, commit: 4, resume: 5, done: 6 };
  const L_WD = (policy) => ({ init: 0, queue: 1, grant: 2, die: 3, wound: 4, wait: policy === 'wound-wait' ? 4 : 3, commit: 5, resume: 5, done: 6 });

  /* ---------- lock compatibility matrix ---------- */
  const MODES = ['IS', 'IX', 'S', 'SIX', 'X'];
  const OK = {
    IS: { IS: true, IX: true, S: true, SIX: true, X: false },
    IX: { IS: true, IX: true, S: false, SIX: false, X: false },
    S: { IS: true, IX: false, S: true, SIX: false, X: false },
    SIX: { IS: true, IX: false, S: false, SIX: false, X: false },
    X: { IS: false, IX: false, S: false, SIX: false, X: false },
  };

  /* ---------- two-phase commit helper ---------- */
  function parseVotes(text) {
    const toks = String(text == null ? '' : text).trim().split(/\s+/).filter(Boolean);
    if (!toks.length) throw new Error('Give one vote per participant: Y or N.');
    if (toks.length > 6) throw new Error('At most 6 participants.');
    return toks.map((tok) => {
      const u = tok.toUpperCase();
      if (u !== 'Y' && u !== 'N') throw new Error(`"${tok}": a vote is Y (yes) or N (no).`);
      return u;
    });
  }

  /* ---------- 1. conflict serializability (precedence graph) ---------- */
  A.add({
    id: 'precedence-graph', name: 'Conflict serializability (precedence graph)', domain: 'db', skill: 'db.isolation', view: 'graph', family: 'Serializability',
    summary: 'A schedule mixes the operations of several transactions. Two operations conflict when they come from different transactions, touch the same item, and at least one of them is a write. For every conflict, draw an arrow from the transaction whose operation comes first to the other one. If the arrows contain no cycle, the schedule is conflict serializable: running the transactions one after another, in an order that respects the arrows, gives a conflict-equivalent schedule: every conflicting pair runs in the same order. A cycle means no such serial order exists.',
    complexity: [['Build the graph', 'O(n²) pairs of operations'], ['Find a serial order', 'O(V × (V + E)) here: each pick scans the transactions and arrows; a queue of free transactions would give O(V + E)'], ['Serializable', 'yes exactly when the graph has no cycle']],
    code: [
      'for each operation, look at every later operation in the schedule',
      '  if they come from different transactions, touch the same item, and one is a write: draw an arrow from the earlier transaction to the later one',
      'repeat: take the lowest transaction with no arrow coming in, and remove it',
      'if none is free but some remain: there is a cycle, so the schedule is not serializable',
      'done: the order taken is an equivalent serial order',
    ],
    inputs: [{ key: 'schedule', label: 'Schedule (R1(A) W2(A) C1 …)', type: 'text', default: 'R1(A) W2(A) R2(B) W3(B) W1(C) R3(C) R2(C) R1(B) C2 C1 C3', max: 90 }],
    presets: [
      { label: 'Lost update (a cycle)', values: { schedule: 'R1(A) R2(A) W1(A) W2(A) C1 C2' } },
      { label: 'Serial order is 2 then 1', values: { schedule: 'R2(A) W2(B) R1(B) W1(A) C1 C2' } },
      { label: 'Three-way cycle', values: { schedule: 'R1(A) W2(A) W2(B) R3(B) W3(C) R1(C) C1 C2 C3' } },
    ],
    run({ schedule }) {
      const ops = parseOps(schedule), T = txnsOf(ops), frames = [];
      const ci = (t) => T.indexOf(t);
      const cols = T.map((t) => 'T' + t);
      const nodes = T.map((t) => ({ id: 'T' + t, label: 'T' + t }));
      const arcs = [], arcKeys = new Set(), edges = [], nodeHl = {};
      const sched = (hl) => ({ view: 'table', title: 'Schedule: one column per transaction', cols, rows: ops.map((o) => T.map((t) => (t === o.t ? o.str : ''))), rowLabels: ops.map((_, i) => String(i + 1)), corner: 'step', hl: hl || {} });
      const snap = (line, note, eh, hl) => frames.push({ line, note, nodes, edges: edges.slice(), directed: true, weighted: false, nodeHl: Object.assign({}, nodeHl), edgeHl: eh || {}, also: [sched(hl)] });
      snap(0, T.length ? 'Each operation is a point in the schedule. Check every pair from different transactions that touch the same item.' : 'The schedule is empty, so there is nothing to order.', {}, {});
      for (let i = 0; i < ops.length; i++) {
        const p = ops[i];
        snap(0, p.x ? `${p.str}: look at the later operations on ${p.x} from other transactions.` : `${p.str} touches no item, so it makes no conflict.`, {}, { [i + ',' + ci(p.t)]: 'compare' });
        for (let j = i + 1; j < ops.length; j++) {
          const q = ops[j];
          if (p.t === q.t || !p.x || !q.x || p.x !== q.x || (p.kind === 'R' && q.kind === 'R')) continue;
          const key = H.ek('T' + p.t, 'T' + q.t, true), fresh = !arcKeys.has(key);
          if (fresh) { arcKeys.add(key); arcs.push([p.t, q.t]); edges.push(['T' + p.t, 'T' + q.t, 1]); }
          snap(1, `${p.str} comes before ${q.str}. Both touch ${p.x} and one is a write, so T${p.t} must come before T${q.t}.${fresh ? ' Draw the arrow.' : ' That arrow is already drawn.'}`, fresh ? { [key]: 'active' } : {}, { [i + ',' + ci(p.t)]: 'compare', [j + ',' + ci(q.t)]: 'compare' });
        }
      }
      const ed = arcs.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]);
      const indeg = {}, left = T.slice(), order = [];
      T.forEach((t) => { indeg[t] = 0; });
      ed.forEach(([, v]) => { indeg[v] += 1; });
      while (left.length) {
        const pick = left.find((t) => indeg[t] === 0);
        if (pick === undefined) break;
        left.splice(left.indexOf(pick), 1);
        order.push(pick);
        ed.forEach(([u, v]) => { if (u === pick) indeg[v] -= 1; });
        nodeHl['T' + pick] = 'done';
        snap(2, `T${pick} has no arrows coming in from the transactions still left, so it comes next in the serial order.`, {}, {});
      }
      const ok = left.length === 0;
      if (!ok) {
        left.forEach((t) => { nodeHl['T' + t] = 'miss'; });
        snap(3, `Every transaction left (${list(left)}) has an arrow coming in from another one left, so none can go first. That is a cycle, so no serial order exists.`, {}, {});
      }
      snap(4, ok ? `Conflict serializable. An equivalent serial order is ${list(order)}.` : 'Not conflict serializable: the arrows contain a cycle.', {}, {});
      return { frames, result: { edges: ed.map((e) => e.slice()), serializable: ok, order: ok ? order : null } };
    },
    gen(r) {
      const n = 2 + Math.floor(r() * 2), k = 3 + Math.floor(r() * 5), parts = [], seen = new Set();
      for (let i = 0; i < k; i++) {
        const t = 1 + Math.floor(r() * n), x = 'ABC'[Math.floor(r() * 3)];
        parts.push((r() < 0.5 ? 'R' : 'W') + t + '(' + x + ')');
        seen.add(t);
      }
      [...seen].sort(numSort).forEach((t) => parts.push('C' + t));
      return { schedule: parts.join(' ') };
    },
    tests: [
      { input: { schedule: 'R1(A) W2(A) R2(B) C1 C2' }, expect: { edges: [[1, 2]], serializable: true, order: [1, 2] } },
      { input: { schedule: 'R1(A) R2(A) W1(A) W2(A) C1 C2' }, expect: { edges: [[1, 2], [2, 1]], serializable: false, order: null } },
      { input: { schedule: '' }, expect: { edges: [], serializable: true, order: [] } },
      { input: { schedule: 'R1(A) R2(A) C1 C2' }, expect: { edges: [], serializable: true, order: [1, 2] } },
      { input: { schedule: 'R2(A) W2(B) R1(B) W1(A) C1 C2' }, expect: { edges: [[2, 1]], serializable: true, order: [2, 1] } },
    ],
  });

  /* ---------- 2. two-phase locking schedule ---------- */
  A.add({
    id: 'two-phase-locking', name: 'Two-phase locking schedule', domain: 'db', skill: 'db.locking', view: 'table', family: 'Locking',
    summary: 'Two-phase locking (2PL) makes a transaction take a lock before it touches an item, and never take a new lock after it starts giving locks back. This simulation uses strict 2PL, where all locks are held until commit. A read takes a shared (S) lock and a write takes an exclusive (X) lock. If a lock clashes with one that another transaction holds, the requester waits in a queue, and everything behind it in its own transaction waits too. The lab has no queue-jumping rule: a new request is granted whenever no current holder conflicts, even if others are already queued. Two waiting transactions that each need what the other holds stay stuck: that is a deadlock.',
    complexity: [['Each lock request', 'O(holders on the item)'], ['Serializable', 'yes: the lock point of each transaction (the moment it holds all its locks) orders the transactions'], ['Weakness', 'deadlocks are possible; no aborts in this simulation']],
    code: [
      'for each operation, in the order given:',
      '  if its transaction is already waiting: queue it behind its earlier operations',
      '  a read needs an S lock, a write needs an X lock: grant it if no other holder conflicts',
      '  otherwise the transaction waits in the queue for that item',
      '  commit: run it, then release all of its locks (strict 2PL)',
      '  after a release: grant queued requests in arrival order while they fit',
      'done: executed, waited and stuck are the result',
    ],
    inputs: [{ key: 'schedule', label: 'Schedule (R1(A) W2(B) C1 …)', type: 'text', default: 'R1(A) W2(B) R2(A) R2(B) W1(B) C2 C1', max: 90 }],
    presets: [
      { label: 'Writer waits for a reader', values: { schedule: 'R1(A) W2(A) C1 C2' } },
      { label: 'Deadlock', values: { schedule: 'R1(A) W2(B) W1(B) W2(A) C1 C2' } },
      { label: 'Shared reads', values: { schedule: 'R1(A) R2(A) R3(A) C2 C1 C3' } },
    ],
    run({ schedule }) { return lockSim(schedule, 'none', L_2PL); },
    gen(r) {
      const pool = ['R1(A)', 'R1(B)', 'W1(A)', 'R2(A)', 'W2(B)', 'W2(A)', 'R2(B)', 'W1(B)', 'R3(A)', 'W3(B)'];
      const n = 3 + Math.floor(r() * 4), parts = [];
      for (let i = 0; i < n; i++) parts.push(pool[Math.floor(r() * pool.length)]);
      const used = [...new Set(parts.map((p) => Number(p[1])))].sort(numSort);
      used.forEach((t) => { if (r() < 0.6) parts.push('C' + t); });
      return { schedule: parts.join(' ') };
    },
    tests: [
      { input: { schedule: 'R1(A) W2(A) C1 C2' }, expect: { executed: ['R1(A)', 'C1', 'W2(A)', 'C2'], waited: ['W2(A)'], aborted: [], stuck: [] } },
      { input: { schedule: 'R1(A) W2(B) W1(B) W2(A) C1 C2' }, expect: { executed: ['R1(A)', 'W2(B)'], waited: ['W1(B)', 'W2(A)'], aborted: [], stuck: [1, 2] } },
      { input: { schedule: 'R1(A) R2(A) R3(A) C2 C1 C3' }, expect: { executed: ['R1(A)', 'R2(A)', 'R3(A)', 'C2', 'C1', 'C3'], waited: [], aborted: [], stuck: [] } },
      { input: { schedule: 'R1(A) W1(A) C1' }, expect: { executed: ['R1(A)', 'W1(A)', 'C1'], waited: [], aborted: [], stuck: [] } },
      { input: { schedule: '' }, expect: { executed: [], waited: [], aborted: [], stuck: [] } },
    ],
  });

  /* ---------- 3. timestamp ordering with the Thomas write rule ---------- */
  A.add({
    id: 'timestamp-ordering', name: 'Timestamp ordering (with Thomas write rule)', domain: 'db', skill: 'db.locking', view: 'table', family: 'Timestamps',
    summary: 'Timestamp ordering gives every transaction a timestamp when it starts and makes every operation respect that order. Each item remembers the largest timestamp that read it (RTS) and the timestamp of its latest write (WTS). A late read or a late write is rejected and its transaction is aborted. The Thomas write rule goes further: a write that is only obsolete, because a newer write is already there and no younger read was hurt, is ignored instead of aborting the transaction. This lab reports decisions only: it does not undo the earlier writes of an aborted transaction, which a real system must undo.',
    complexity: [['Each operation', 'O(1) per item touched'], ['Space', 'O(items): two timestamps per item'], ['Deadlocks', 'none: nobody waits, so nobody can wait in a cycle']],
    code: [
      'the timestamp of a transaction is its number: smaller means older',
      'read x: if TS < WTS(x), the value is too new to read: abort the transaction',
      '  otherwise set RTS(x) to the larger of RTS(x) and TS',
      'write x: if TS < RTS(x), a younger transaction already read x: abort the transaction',
      '  if TS < WTS(x), the write is obsolete: ignore it (Thomas rule), or abort without the rule',
      '  otherwise set WTS(x) to TS, and the write takes effect',
      'commit: the transaction keeps its writes, unless it was already aborted',
      'done: the verdict for each operation is the result',
    ],
    inputs: [
      { key: 'schedule', label: 'Schedule (R1(A) W2(A) C1 …)', type: 'text', default: 'R1(A) W2(A) R2(B) W1(B) W3(A) C1 C2 C3', max: 90 },
      { key: 'thomas', label: 'Thomas write rule', type: 'choice', default: 'yes', options: [['yes', 'Yes: ignore obsolete writes'], ['no', 'No: abort them']] },
    ],
    presets: [
      { label: 'Late read is aborted', values: { schedule: 'W2(A) R1(A) C1 C2', thomas: 'yes' } },
      { label: 'Obsolete write is ignored', values: { schedule: 'W2(A) W1(A) C1 C2', thomas: 'yes' } },
      { label: 'Same, without the rule', values: { schedule: 'W2(A) W1(A) C1 C2', thomas: 'no' } },
    ],
    run({ schedule, thomas }) {
      const ops = parseOps(schedule), T = txnsOf(ops), cols = T.map((t) => 'T' + t);
      const ignoreObsolete = thomas !== 'no';
      const items = [...new Set(ops.filter((o) => o.x).map((o) => o.x))].sort();
      const RTS = {}, WTS = {};
      items.forEach((x) => { RTS[x] = 0; WTS[x] = 0; });
      const aborted = {}, verdicts = [], rows = [], hl = {}, frames = [];
      const ci = (t) => T.indexOf(t);
      const snap = (line, note, t, cell, kind) => {
        if (t != null) {
          const row = cols.map(() => '');
          row[ci(t)] = cell;
          rows.push(row);
          hl[(rows.length - 1) + ',' + ci(t)] = kind;
        }
        frames.push({ line, note, cols, rows: rows.map((r) => r.slice()), hl: Object.assign({}, hl), vars: { RTS: Object.assign({}, RTS), WTS: Object.assign({}, WTS) } });
      };
      const abortOp = (op, line, note) => {
        aborted[op.t] = true;
        verdicts.push(`${op.str}: abort`);
        snap(line, note, op.t, `${op.str}: abort`, 'miss');
      };
      snap(0, 'A transaction\'s timestamp is its number, so smaller means older. Each item keeps RTS (the newest read) and WTS (the newest write).', null, null, null);
      ops.forEach((op) => {
        const t = op.t, x = op.x;
        if (aborted[t]) {
          verdicts.push(`${op.str}: skipped`);
          snap(6, `T${t} was aborted earlier, so ${op.str} is skipped.`, t, `${op.str}: skipped`, 'removed');
          return;
        }
        if (op.kind === 'C') {
          verdicts.push(`${op.str}: commit`);
          snap(6, `T${t} commits. The writes it made stay.`, t, `${op.str}: commit`, 'final');
          return;
        }
        if (op.kind === 'R') {
          if (t < WTS[x]) {
            abortOp(op, 1, `T${t} is older than the write already made to ${x} (WTS ${WTS[x]}), so this read would see a value from its future. Abort T${t}.`);
          } else {
            RTS[x] = Math.max(RTS[x], t);
            verdicts.push(`${op.str}: ok`);
            snap(2, `The read is in time, so RTS(${x}) becomes ${RTS[x]}.`, t, `${op.str}: ok`, 'done');
          }
          return;
        }
        if (t < RTS[x]) {
          abortOp(op, 3, `A younger transaction (RTS ${RTS[x]}) has already read ${x}, so this write would change what it saw. Abort T${t}.`);
        } else if (t < WTS[x]) {
          if (ignoreObsolete) {
            verdicts.push(`${op.str}: ignored`);
            snap(4, `A newer write (WTS ${WTS[x]}) is already there, so this write is obsolete. The Thomas rule ignores it, and T${t} carries on.`, t, `${op.str}: ignored`, 'frontier');
          } else {
            abortOp(op, 4, `A newer write (WTS ${WTS[x]}) is already there. Without the Thomas rule, T${t} is aborted.`);
          }
        } else {
          WTS[x] = t;
          verdicts.push(`${op.str}: ok`);
          snap(5, `The write takes effect, so WTS(${x}) becomes ${t}.`, t, `${op.str}: ok`, 'done');
        }
      });
      const ab = Object.keys(aborted).map(Number).sort(numSort);
      snap(7, ab.length ? `Done. Aborted: ${list(ab)}.` : 'Done. No transaction was aborted.', null, null, null);
      return { frames, result: { verdicts, aborted: ab } };
    },
    gen(r) {
      const n = 2 + Math.floor(r() * 2), k = 3 + Math.floor(r() * 4), parts = [], seen = new Set();
      for (let i = 0; i < k; i++) {
        const t = 1 + Math.floor(r() * n), x = 'AB'[Math.floor(r() * 2)];
        parts.push((r() < 0.5 ? 'R' : 'W') + t + '(' + x + ')');
        seen.add(t);
      }
      [...seen].sort(numSort).forEach((t) => parts.push('C' + t));
      return { schedule: parts.join(' '), thomas: r() < 0.5 ? 'yes' : 'no' };
    },
    tests: [
      { input: { schedule: 'W2(A) R1(A) C1 C2', thomas: 'yes' }, expect: { verdicts: ['W2(A): ok', 'R1(A): abort', 'C1: skipped', 'C2: commit'], aborted: [1] } },
      { input: { schedule: 'W2(A) W1(A) C1 C2', thomas: 'yes' }, expect: { verdicts: ['W2(A): ok', 'W1(A): ignored', 'C1: commit', 'C2: commit'], aborted: [] } },
      { input: { schedule: 'W2(A) W1(A) C1 C2', thomas: 'no' }, expect: { verdicts: ['W2(A): ok', 'W1(A): abort', 'C1: skipped', 'C2: commit'], aborted: [1] } },
      { input: { schedule: 'R2(A) W1(A) C1 C2', thomas: 'yes' }, expect: { verdicts: ['R2(A): ok', 'W1(A): abort', 'C1: skipped', 'C2: commit'], aborted: [1] } },
      { input: { schedule: '', thomas: 'yes' }, expect: { verdicts: [], aborted: [] } },
    ],
  });

  /* ---------- 4. wait-die and wound-wait ---------- */
  A.add({
    id: 'wait-die-wound-wait', name: 'Wait-die and wound-wait', domain: 'db', skill: 'db.locking', view: 'table', family: 'Locking',
    summary: 'Wait-die and wound-wait stop deadlocks before they form, using timestamps (older means smaller number). In wait-die an older transaction waits for a younger one, and a younger transaction that asks for something an older one holds dies: it aborts. In wound-wait an older transaction never waits for a younger one, because it wounds the younger holder and takes the lock, while a younger requester waits. Both rules are applied to the same strict locking as the two-phase locking simulation. Aborted transactions are not restarted here, so their later operations are skipped.',
    complexity: [['Each lock request', 'O(holders on the item)'], ['Deadlocks', 'none: every wait goes in one direction by age'], ['Cost', 'aborted work is repeated when a transaction restarts']],
    code: [
      'for each operation, in the order given (skip the operations of aborted transactions)',
      '  if its transaction is already waiting: queue it behind its earlier operations',
      '  if no other holder conflicts: grant the lock (a read needs S, a write needs X)',
      '  wait-die: if a conflicting holder is older, the requester dies (aborts); otherwise it waits',
      '  wound-wait: the requester wounds each younger conflicting holder; it waits if an older one still conflicts',
      '  commit: release all locks, then grant queued requests in arrival order',
      'done: executed, waited, aborted and stuck are the result',
    ],
    inputs: [
      { key: 'schedule', label: 'Schedule (R1(A) W2(B) C1 …)', type: 'text', default: 'R1(A) W2(B) W1(B) R3(A) W3(A) C2 C1 C3', max: 90 },
      { key: 'policy', label: 'Policy', type: 'choice', default: 'wait-die', options: [['wait-die', 'Wait-die: older waits, younger dies'], ['wound-wait', 'Wound-wait: older wounds, younger waits']] },
    ],
    presets: [
      { label: 'Younger dies (wait-die)', values: { schedule: 'W1(A) W2(A) C1 C2', policy: 'wait-die' } },
      { label: 'Older wounds (wound-wait)', values: { schedule: 'W2(A) W1(A) C1 C2', policy: 'wound-wait' } },
      { label: 'Older waits (wait-die)', values: { schedule: 'W2(A) W1(A) C2 C1', policy: 'wait-die' } },
    ],
    run({ schedule, policy }) {
      const pol = policy === 'wound-wait' ? 'wound-wait' : 'wait-die';
      return lockSim(schedule, pol, L_WD(pol));
    },
    gen(r) {
      const pool = ['R1(A)', 'W1(B)', 'W2(A)', 'R2(B)', 'W2(B)', 'R3(A)', 'W3(A)', 'W3(B)'];
      const n = 3 + Math.floor(r() * 3), parts = [];
      for (let i = 0; i < n; i++) parts.push(pool[Math.floor(r() * pool.length)]);
      [...new Set(parts.map((p) => Number(p[1])))].sort(numSort).forEach((t) => parts.push('C' + t));
      return { schedule: parts.join(' '), policy: r() < 0.5 ? 'wait-die' : 'wound-wait' };
    },
    tests: [
      { input: { schedule: 'W1(A) W2(A) C1 C2', policy: 'wait-die' }, expect: { executed: ['W1(A)', 'C1'], waited: [], aborted: [2], stuck: [] } },
      { input: { schedule: 'W2(A) W1(A) C1 C2', policy: 'wound-wait' }, expect: { executed: ['W2(A)', 'W1(A)', 'C1'], waited: [], aborted: [2], stuck: [] } },
      { input: { schedule: 'W2(A) W1(A) C2 C1', policy: 'wait-die' }, expect: { executed: ['W2(A)', 'C2', 'W1(A)', 'C1'], waited: ['W1(A)'], aborted: [], stuck: [] } },
      { input: { schedule: 'W2(A) W1(A) C2 C1', policy: 'wound-wait' }, expect: { executed: ['W2(A)', 'W1(A)', 'C1'], waited: [], aborted: [2], stuck: [] } },
      { input: { schedule: '', policy: 'wait-die' }, expect: { executed: [], waited: [], aborted: [], stuck: [] } },
    ],
  });

  /* ---------- 5. lock compatibility (S, X, IS, IX, SIX) ---------- */
  A.add({
    id: 'lock-compatibility', name: 'Lock compatibility (S, X, intention locks)', domain: 'db', skill: 'db.locking', view: 'table', family: 'Locking',
    summary: 'Locks come in modes. S (shared) lets many transactions read the same object, X (exclusive) lets one transaction write it. Intention locks IS and IX are taken on a larger object, such as a table, before locking a row inside it, so that a scan of the table can see at once that some row is locked. SIX means a shared lock on the whole table plus intent to write some rows. A request is granted only when it is compatible with every lock other transactions already hold.',
    complexity: [['Check one request', 'O(number of held modes)'], ['Matrix size', '5 × 5 modes'], ['Rule', 'a request is granted when every held mode is compatible with it']],
    code: [
      'read the matrix: the row is the mode requested, the column is a mode another transaction holds',
      '  for each mode already held by another transaction: look up its cell',
      '  a "no" cell is a conflict: record the held mode',
      'done: granted only if there are no conflicts',
    ],
    inputs: [
      { key: 'request', label: 'Mode requested', type: 'choice', default: 'S', options: [['IS', 'IS: intend to read rows'], ['IX', 'IX: intend to write rows'], ['S', 'S: shared read'], ['SIX', 'SIX: shared, and intend to write rows'], ['X', 'X: exclusive write']] },
      { key: 'holds', label: 'Modes held by others (IS IX …)', type: 'text', default: 'IS IX S IS', max: 30 },
    ],
    presets: [
      { label: 'Two readers share', values: { request: 'S', holds: 'IS IS' } },
      { label: 'Table scan vs a writer', values: { request: 'S', holds: 'IX' } },
      { label: 'Exclusive over readers', values: { request: 'X', holds: 'IS S' } },
    ],
    run({ request, holds }) {
      const held = String(holds == null ? '' : holds).trim().split(/[\s,]+/).filter(Boolean).map((s) => s.toUpperCase());
      held.forEach((m) => { if (!MODES.includes(m)) throw new Error(`"${m}" is not a mode. Use IS, IX, S, SIX or X.`); });
      if (!MODES.includes(request)) throw new Error('Pick a mode: IS, IX, S, SIX or X.');
      const ri = MODES.indexOf(request), frames = [];
      const tbl = (hl) => ({ cols: ['Requested', ...MODES.map((m) => 'held ' + m)], rows: MODES.map((r) => [r, ...MODES.map((c) => (OK[r][c] ? 'yes' : 'no'))]), hl: hl || {} });
      frames.push(Object.assign({ line: 0, note: `Read the matrix. The row is the mode you ask for (${request}); the column is a mode another transaction holds. yes means both can be held together.` }, tbl(Object.fromEntries(MODES.map((_, c) => [ri + ',' + (c + 1), 'compare'])))));
      const conflicting = [];
      held.forEach((h) => {
        const ci2 = MODES.indexOf(h) + 1, ok = OK[request][h];
        frames.push(Object.assign({ line: 1, note: `${request} against a held ${h}: look up row ${request}, column ${h}.` }, tbl({ [ri + ',' + ci2]: 'compare' })));
        if (!ok) conflicting.push(h);
        frames.push(Object.assign({ line: 2, note: ok ? `${request} and ${h} are compatible, so the cell says yes.` : `${request} and ${h} conflict, so the cell says no. ${request} cannot be granted while ${h} is held.` }, tbl({ [ri + ',' + ci2]: ok ? 'done' : 'miss' })));
      });
      const granted = conflicting.length === 0;
      frames.push(Object.assign({ line: 3, note: granted ? `No held mode conflicts with ${request}, so it is granted.` : `Conflicts: ${conflicting.join(', ')}. ${request} is not granted.` }, tbl({ [ri + ',0']: granted ? 'done' : 'miss' })));
      return { frames, result: { granted, conflicts: conflicting } };
    },
    gen(r) {
      const k = Math.floor(r() * 4), held = [];
      for (let i = 0; i < k; i++) held.push(MODES[Math.floor(r() * MODES.length)]);
      return { request: MODES[Math.floor(r() * MODES.length)], holds: held.join(' ') };
    },
    tests: [
      { input: { request: 'S', holds: 'IS IS' }, expect: { granted: true, conflicts: [] } },
      { input: { request: 'S', holds: 'IX' }, expect: { granted: false, conflicts: ['IX'] } },
      { input: { request: 'X', holds: 'IS S' }, expect: { granted: false, conflicts: ['IS', 'S'] } },
      { input: { request: 'IX', holds: '' }, expect: { granted: true, conflicts: [] } },
      { input: { request: 'SIX', holds: 'IS S IX' }, expect: { granted: false, conflicts: ['S', 'IX'] } },
    ],
  });

  /* ---------- 6. isolation levels and the anomalies they allow ---------- */
  const ALLOW = {
    ru: ['dirty read', 'non-repeatable read', 'phantom read'],
    rc: ['non-repeatable read', 'phantom read'],
    rr: ['phantom read'],
    ser: [],
  };
  const LEVEL_ROWS = [
    ['ru', 'READ UNCOMMITTED', ['possible', 'possible', 'possible']],
    ['rc', 'READ COMMITTED', ['prevented', 'possible', 'possible']],
    ['rr', 'REPEATABLE READ', ['prevented', 'prevented', 'possible']],
    ['ser', 'SERIALIZABLE', ['prevented', 'prevented', 'prevented']],
  ];
  A.add({
    id: 'isolation-anomalies', name: 'Isolation levels and the anomalies they allow', domain: 'db', skill: 'db.isolation', view: 'table', family: 'Serializability',
    summary: 'An isolation level says which anomalies a database may show. A dirty read sees a write from a transaction that has not committed yet. A non-repeatable read can give two different values to one transaction that reads the same item twice, because another transaction wrote and committed in between. A phantom read changes the rows a range query returns. This simulation finds dirty and non-repeatable reads in a schedule and compares them with the anomalies the chosen level allows, from the standard SQL-92 table. That table lists only these three anomalies, so lost updates and write skew are not checked here.',
    complexity: [['Scan for dirty reads', 'O(n²) for n operations, simple loops'], ['Scan for non-repeatable reads', 'O(n³) worst case, n at most 40'], ['Level lookup', 'O(1)']],
    code: [
      'for each read: is the last write to that item by another transaction that has not committed yet? then it is a dirty read',
      'for each pair of reads by one transaction with no write by it in between: did another transaction write and commit between them? then it is a non-repeatable read',
      'look up the chosen level: which anomalies does it allow?',
      'possible = shown in this schedule and allowed; prevented = shown but not allowed',
      'done: the four lists are the result',
    ],
    inputs: [
      { key: 'schedule', label: 'Schedule (R1(A) W2(A) C2 …)', type: 'text', default: 'R1(A) W2(A) C2 R1(A) C1', max: 90 },
      { key: 'level', label: 'Isolation level', type: 'choice', default: 'ru', options: [['ru', 'Read uncommitted'], ['rc', 'Read committed'], ['rr', 'Repeatable read'], ['ser', 'Serializable']] },
    ],
    presets: [
      { label: 'Dirty read at read uncommitted', values: { schedule: 'W1(A) R2(A) C2 C1', level: 'ru' } },
      { label: 'Same schedule at read committed', values: { schedule: 'W1(A) R2(A) C2 C1', level: 'rc' } },
      { label: 'Repeatable read stops the repeat', values: { schedule: 'R1(A) W2(A) C2 R1(A) C1', level: 'rr' } },
    ],
    run({ schedule, level }) {
      const ops = parseOps(schedule), T = txnsOf(ops), frames = [];
      const cols = T.map((t) => 'T' + t);
      const ci = (t) => T.indexOf(t);
      const perOp = ops.map((o) => (o.kind === 'R' ? `${o.str} reads ${o.x}. No write to ${o.x} came before it, so no dirty read.` : `${o.str} does not read, so it cannot show a dirty read.`));
      const kindOf = ops.map((o) => (o.kind === 'R' ? 'done' : 'compare'));
      const dirty = new Set(), pairsNR = [];
      ops.forEach((op, i) => {
        if (op.kind !== 'R') return;
        let w = -1;
        for (let k = i - 1; k >= 0; k--) { if (ops[k].kind === 'W' && ops[k].x === op.x) { w = k; break; } }
        if (w < 0 || ops[w].t === op.t) return;
        const j = ops[w].t;
        if (ops.slice(0, i).some((o) => o.kind === 'C' && o.t === j)) {
          perOp[i] = `${op.str} reads ${op.x}, and the last write to it is from T${j}, which had committed before. Not dirty.`;
        } else {
          dirty.add(i);
          kindOf[i] = 'miss';
          perOp[i] = `${op.str} reads ${op.x} while the last write to it is from T${j}, which has not committed yet. That is a dirty read.`;
        }
      });
      ops.forEach((a, p) => {
        if (a.kind !== 'R') return;
        ops.forEach((b, q) => {
          if (q <= p || b.kind !== 'R' || b.t !== a.t || b.x !== a.x) return;
          if (ops.slice(p + 1, q).some((o) => o.kind === 'W' && o.t === a.t && o.x === a.x)) return;
          const hit = ops.some((w, s) => s > p && s < q && w.kind === 'W' && w.x === a.x && w.t !== a.t && ops.some((c, k) => k > s && k < q && c.kind === 'C' && c.t === w.t));
          if (hit) pairsNR.push([p, q]);
        });
      });
      const shown = [];
      if (dirty.size) shown.push('dirty read');
      if (pairsNR.length) shown.push('non-repeatable read');
      const allowed = ALLOW[level] || [];
      const possible = shown.filter((a) => allowed.includes(a));
      const prevented = shown.filter((a) => !allowed.includes(a));
      const rowIdx = LEVEL_ROWS.findIndex((r) => r[0] === level);
      const lv = (hl) => ({ cols: ['Level', 'Dirty read', 'Non-repeatable read', 'Phantom read'], rows: LEVEL_ROWS.map((r) => [r[1], ...r[2]]), hl: hl || {} });
      const sch = (hl) => ({ view: 'table', title: 'Schedule', cols, rows: ops.map((o) => T.map((t) => (t === o.t ? o.str : ''))), rowLabels: ops.map((_, i) => String(i + 1)), corner: 'step', hl: hl || {} });
      const snap = (line, note, levelHl, shade, extra) => frames.push(Object.assign({ line, note }, lv(levelHl), { also: [sch(shade)] }, extra || {}));
      snap(0, 'Start: the table shows what each level allows. The schedule is checked read by read below.', {}, {});
      ops.forEach((o, i) => snap(0, perOp[i], {}, { [i + ',' + ci(o.t)]: kindOf[i] }));
      pairsNR.forEach(([p, q]) => snap(1, `${ops[p].str} and ${ops[q].str} read ${ops[p].x} twice in one transaction. Another transaction wrote and committed in between, so the second read can see a different value: a non-repeatable read.`, {}, { [p + ',' + ci(ops[p].t)]: 'miss', [q + ',' + ci(ops[q].t)]: 'miss' }));
      const lvHl = {};
      if (rowIdx >= 0) {
        LEVEL_ROWS[rowIdx][2].forEach((v, c) => { lvHl[rowIdx + ',' + (c + 1)] = v === 'possible' ? 'miss' : 'done'; });
      }
      snap(2, `Look up the chosen level: ${LEVEL_ROWS[rowIdx] ? LEVEL_ROWS[rowIdx][1] : level}. Its row is highlighted.`, lvHl, {});
      snap(3, `Shown in this schedule: ${shown.length ? shown.join(', ') : 'nothing'}. Possible at this level: ${possible.length ? possible.join(', ') : 'nothing'}. Prevented: ${prevented.length ? prevented.join(', ') : 'nothing'}.`, lvHl, {}, { side: [{ label: 'Shown here', items: shown }, { label: 'Possible', items: possible }, { label: 'Prevented', items: prevented }] });
      snap(4, 'Done. Only the anomalies the schedule shows can actually be checked; phantom reads need predicates, so they appear in the table only.', lvHl, {});
      return { frames, result: { shown, allowed: allowed.slice(), possible, prevented } };
    },
    gen(r) {
      const n = 2 + Math.floor(r() * 2), k = 3 + Math.floor(r() * 4), parts = [], seen = new Set();
      for (let i = 0; i < k; i++) {
        const t = 1 + Math.floor(r() * n), x = 'AB'[Math.floor(r() * 2)];
        parts.push((r() < 0.5 ? 'R' : 'W') + t + '(' + x + ')');
        seen.add(t);
      }
      [...seen].sort(numSort).forEach((t) => parts.push('C' + t));
      return { schedule: parts.join(' '), level: ['ru', 'rc', 'rr', 'ser'][Math.floor(r() * 4)] };
    },
    tests: [
      { input: { schedule: 'W1(A) R2(A) C2 C1', level: 'ru' }, expect: { shown: ['dirty read'], allowed: ['dirty read', 'non-repeatable read', 'phantom read'], possible: ['dirty read'], prevented: [] } },
      { input: { schedule: 'W1(A) R2(A) C2 C1', level: 'rc' }, expect: { shown: ['dirty read'], allowed: ['non-repeatable read', 'phantom read'], possible: [], prevented: ['dirty read'] } },
      { input: { schedule: 'R1(A) W2(A) C2 R1(A) C1', level: 'rr' }, expect: { shown: ['non-repeatable read'], allowed: ['phantom read'], possible: [], prevented: ['non-repeatable read'] } },
      { input: { schedule: 'R1(A) R2(A) C1 C2', level: 'ser' }, expect: { shown: [], allowed: [], possible: [], prevented: [] } },
      { input: { schedule: '', level: 'ser' }, expect: { shown: [], allowed: [], possible: [], prevented: [] } },
    ],
  });

  /* ---------- 7. MVCC snapshot visibility ---------- */
  function parseVersions(text) {
    const s = String(text == null ? '' : text).trim();
    if (!s) return [];
    const out = [];
    s.split(/\s+/).forEach((tok) => {
      const m = /^T([1-9]):([1-9]|1\d|20)$/.exec(tok);
      if (!m) throw new Error(`"${tok}": write each version as T1:2 (writer 1 to 9, commit time 1 to 20).`);
      out.push({ w: Number(m[1]), c: Number(m[2]) });
    });
    if (new Set(out.map((v) => v.c)).size !== out.length) throw new Error('Two versions cannot commit at the same time.');
    if (new Set(out.map((v) => v.w)).size !== out.length) throw new Error('Each writer makes one version of this item.');
    return out.sort((a, b) => a.c - b.c);
  }
  A.add({
    id: 'mvcc-visibility', name: 'MVCC snapshot visibility', domain: 'db', skill: 'db.isolation', view: 'table', family: 'Multiversion',
    summary: 'Multiversion concurrency control keeps several committed versions of each item, so readers never wait for writers. A reader works from a snapshot time. It sees the newest version that committed at or before that time, and it ignores newer versions. Older versions are kept only while some snapshot may still need them. This simulation takes the committed versions of one item and finds the one a reader with a given snapshot sees.',
    complexity: [['Find the visible version', 'O(v log v) to sort the v versions by commit time, then O(v) to scan them'], ['Space', 'one copy per committed version'], ['Readers', 'never block and never abort']],
    code: [
      'sort the versions by commit time, oldest first',
      '  if commit time > snapshot: the version is too new, so the reader cannot see it',
      '  otherwise it is a candidate: the latest candidate so far wins',
      'the newest candidate is visible; the earlier candidates are older history',
      'done: the writer of the visible version, or none, is the result',
    ],
    inputs: [
      { key: 'versions', label: 'Committed versions (T1:2 T2:5 …)', type: 'text', default: 'T1:2 T2:5 T3:9 T4:12 T5:15', max: 60 },
      { key: 'snapshot', label: 'Reader snapshot time', type: 'int', default: '10', lo: 0, hi: 20 },
    ],
    presets: [
      { label: 'Snapshot exactly at a commit', values: { snapshot: '5' } },
      { label: 'Before any commit', values: { snapshot: '1' } },
      { label: 'Newest snapshot', values: { versions: 'T3:4 T1:2 T2:7', snapshot: '20' } },
    ],
    run({ versions, snapshot }) {
      const vs = parseVersions(versions), frames = [], verdict = vs.map(() => '');
      const cols = ['Writer', 'Commit time', 'Verdict'];
      const rows = () => vs.map((v, i) => ['T' + v.w, String(v.c), verdict[i]]);
      const snap = (line, note, hl) => frames.push({ line, note, cols, rows: rows(), hl: hl || {}, vars: { snapshot } });
      snap(0, `The reader's snapshot is time ${snapshot}. It sees only versions committed at or before ${snapshot}, and of those the newest.`, {});
      let best = -1;
      vs.forEach((v, i) => {
        if (v.c > snapshot) {
          verdict[i] = 'too new';
          snap(1, `T${v.w} committed at ${v.c}, after the snapshot, so this version is invisible.`, { [i + ',2']: 'miss' });
        } else {
          best = i;
          verdict[i] = 'candidate';
          snap(2, `T${v.w} committed at ${v.c}, which is at or before ${snapshot}. It is the newest candidate so far.`, { [i + ',2']: 'frontier' });
        }
      });
      vs.forEach((v, i) => {
        if (verdict[i] !== 'candidate') return;
        verdict[i] = i === best ? 'visible' : 'older';
        snap(3, i === best ? `T${v.w}'s version is the newest one this snapshot can see, so it is visible.` : `T${v.w}'s version is at or before the snapshot, but a newer candidate exists, so it is older history.`, { [i + ',2']: i === best ? 'done' : 'removed' });
      });
      const visible = best >= 0 ? vs[best].w : null;
      snap(4, visible ? `Done. The reader sees the version written by T${visible}.` : 'Done. No version is old enough, so the reader sees nothing.', {});
      return { frames, result: { visible, verdicts: verdict.slice() } };
    },
    gen(r) {
      const k = Math.floor(r() * 5), parts = [], cs = new Set(), ws = new Set();
      while (parts.length < k) {
        const c = 1 + Math.floor(r() * 12), w = 1 + Math.floor(r() * 5);
        if (cs.has(c) || ws.has(w)) continue;
        cs.add(c);
        ws.add(w);
        parts.push('T' + w + ':' + c);
      }
      return { versions: parts.join(' '), snapshot: Math.floor(r() * 13) };
    },
    tests: [
      { input: { versions: 'T1:2 T2:5 T3:9', snapshot: 5 }, expect: { visible: 2, verdicts: ['older', 'visible', 'too new'] } },
      { input: { versions: 'T1:2 T2:5 T3:9', snapshot: 1 }, expect: { visible: null, verdicts: ['too new', 'too new', 'too new'] } },
      { input: { versions: '', snapshot: 3 }, expect: { visible: null, verdicts: [] } },
      { input: { versions: 'T3:4 T1:2', snapshot: 4 }, expect: { visible: 3, verdicts: ['older', 'visible'] } },
      { input: { versions: 'T3:4 T1:2 T2:7', snapshot: 20 }, expect: { visible: 2, verdicts: ['older', 'older', 'visible'] } },
    ],
  });

  /* ---------- 8. undo/redo log recovery ---------- */
  A.add({
    id: 'undo-redo-recovery', name: 'Undo/redo log recovery', domain: 'db', skill: 'db.txn', view: 'table', family: 'Recovery',
    summary: 'After a crash the disk may hold changes from unfinished transactions and may lack changes from finished ones. A log records each update with its old and new value. Recovery first scans the log once to sort transactions into winners and losers. Then it makes two passes: it redoes the new value of every update by a committed (winner) transaction, going forward through the log, and it undoes the old value of every update by an unfinished (loser) transaction, going backward. Strict locking is required here: no transaction may overwrite an item that an uncommitted transaction wrote. This is a simplified teaching version: it does not repeat history, as ARIES below does.',
    complexity: [['Time', 'O(L) for a log of L records, one scan per pass'], ['Space', 'O(items)'], ['Requires', 'strict locking, so undo never erases a committed write']],
    code: [
      'pass 1: a transaction with a COMMIT record is a winner; one with updates but no COMMIT is a loser',
      'pass 2 (forward): redo every update of a winner by writing its new value',
      'pass 3 (backward): undo every update of a loser by writing its old value',
      'done: the state is the recovered database',
    ],
    inputs: [
      { key: 'log', label: 'Log (1 T1 UPDATE A 5 9, 2 T1 COMMIT …)', type: 'text', default: '1 T1 UPDATE A 5 9, 2 T2 UPDATE B 3 4, 3 T1 COMMIT', max: 90 },
      { key: 'disk', label: 'Disk at the crash (A=5 B=4)', type: 'text', default: 'A=5 B=4', max: 40 },
    ],
    presets: [
      { label: 'Loser was written to disk', values: { log: '1 T1 UPDATE A 5 9, 2 T2 UPDATE B 3 4, 3 T1 COMMIT', disk: 'A=5 B=4' } },
      { label: 'Winner with two updates', values: { log: '1 T1 UPDATE A 0 5, 2 T1 UPDATE A 5 7, 3 T1 COMMIT, 4 T2 UPDATE B 1 2', disk: 'A=7 B=2' } },
      { label: 'Loser only', values: { log: '1 T3 UPDATE C 2 8', disk: 'C=8' } },
    ],
    run({ log, disk }) {
      const recs = parseLog(log, false), disk0 = parseDisk(disk, false);
      const items = [...new Set([...recs.filter((r) => r.type === 'UPDATE').map((r) => r.x), ...Object.keys(disk0)])].sort();
      const state = {};
      items.forEach((x) => { state[x] = disk0[x] ? disk0[x].v : 0; });
      const winnerSet = {}, updated = {};
      recs.forEach((r) => {
        if (r.type === 'COMMIT') winnerSet[r.t] = true;
        if (r.type === 'UPDATE') updated[r.t] = true;
      });
      const winners = Object.keys(winnerSet).map(Number).sort(numSort);
      const losers = Object.keys(updated).filter((t) => !winnerSet[t]).map(Number).sort(numSort);
      const act = recs.map(() => ''), hl = {}, frames = [], writes = [];
      const rowsNow = () => recs.map((r, i) => [String(r.lsn), describeRec(r), act[i]]);
      const snap = (line, note, i, kind) => {
        if (i != null) hl[i + ',1'] = kind;
        frames.push({ line, note, cols: ['LSN', 'Record', 'Action'], rows: rowsNow(), hl: Object.assign({}, hl), vars: { winners, losers, state: Object.assign({}, state) } });
      };
      snap(0, recs.length ? 'Pass 1 reads the log from LSN 1. A COMMIT makes a winner; updates without a COMMIT make a loser.' : 'The log is empty, so nothing is recovered.', null, null);
      recs.forEach((r, i) => {
        if (r.type === 'UPDATE') snap(0, `LSN ${r.lsn}: T${r.t} wrote ${r.x}. T${r.t} is ${winnerSet[r.t] ? 'a winner, because it has a COMMIT' : 'a loser, because it has no COMMIT'}.`, i, 'compare');
        else if (r.type === 'COMMIT') snap(0, `LSN ${r.lsn}: T${r.t} has a COMMIT, so it is a winner.`, i, 'final');
        else snap(0, `LSN ${r.lsn}: ${describeRec(r)}.`, i, 'compare');
      });
      recs.forEach((r, i) => {
        if (r.type === 'UPDATE' && winnerSet[r.t]) {
          state[r.x] = r.nu;
          writes.push(['redo', r.lsn, r.x, r.nu]);
          act[i] = `redo ${r.x} = ${r.nu}`;
          snap(1, `Redo LSN ${r.lsn}: T${r.t} is a winner, so write its new value ${r.nu} into ${r.x}.`, i, 'done');
        } else {
          snap(1, r.type === 'UPDATE' ? `Skip LSN ${r.lsn}: T${r.t} is a loser, so its update is not redone.` : `Skip LSN ${r.lsn}: nothing to redo in this record.`, i, 'removed');
        }
      });
      for (let i = recs.length - 1; i >= 0; i--) {
        const r = recs[i];
        if (r.type === 'UPDATE' && !winnerSet[r.t]) {
          state[r.x] = r.old;
          writes.push(['undo', r.lsn, r.x, r.old]);
          act[i] = `undo ${r.x} = ${r.old}`;
          snap(2, `Undo LSN ${r.lsn}: T${r.t} is a loser, so write the old value ${r.old} back into ${r.x}.`, i, 'miss');
        } else {
          snap(2, `Skip LSN ${r.lsn} in the undo pass: it is not a loser update.`, i, 'removed');
        }
      }
      snap(3, 'Done. The state holds the recovered values.', null, null);
      const sorted = {};
      items.forEach((x) => { sorted[x] = state[x]; });
      return { frames, result: { state: sorted, winners, losers, writes } };
    },
    gen(r) {
      const g = genLog(r, false);
      return { log: g.log, disk: ['A', 'B', 'C'].filter(() => r() < 0.5).map((x) => `${x}=${Math.floor(r() * 10)}`).join(' ') };
    },
    tests: [
      { input: { log: '1 T1 UPDATE A 5 9, 2 T2 UPDATE B 3 4, 3 T1 COMMIT', disk: 'A=5 B=4' }, expect: { state: { A: 9, B: 3 }, winners: [1], losers: [2], writes: [['redo', 1, 'A', 9], ['undo', 2, 'B', 3]] } },
      { input: { log: '1 T1 UPDATE A 0 5, 2 T1 UPDATE A 5 7, 3 T1 COMMIT, 4 T2 UPDATE B 1 2', disk: 'A=7 B=2' }, expect: { state: { A: 7, B: 1 }, winners: [1], losers: [2], writes: [['redo', 1, 'A', 5], ['redo', 2, 'A', 7], ['undo', 4, 'B', 1]] } },
      { input: { log: '1 T3 UPDATE C 2 8', disk: 'C=8' }, expect: { state: { C: 2 }, winners: [], losers: [3], writes: [['undo', 1, 'C', 2]] } },
      { input: { log: '', disk: '' }, expect: { state: {}, winners: [], losers: [], writes: [] } },
      { input: { log: '1 T1 UPDATE A 0 5, 2 T1 COMMIT', disk: '' }, expect: { state: { A: 5 }, winners: [1], losers: [], writes: [['redo', 1, 'A', 5]] } },
    ],
  });

  // Random log text that obeys the rules of parseLog (LSNs, strict locking). Used by the recovery entries.
  function genLog(r, allowEnd) {
    const parts = [], cur = { A: 0, B: 0, C: 0 }, committed = {}, ended = {}, lastWriter = {}, wrote = {};
    const n = 3 + Math.floor(r() * 4);
    let lsn = 0;
    for (let k = 0; k < n; k++) {
      const t = 1 + Math.floor(r() * 3);
      if (ended[t]) continue;
      if (committed[t]) {
        if (allowEnd && r() < 0.5) { ended[t] = true; lsn += 1; parts.push(`${lsn} T${t} END`); }
        continue;
      }
      if (r() < 0.3 && wrote[t]) { committed[t] = true; lsn += 1; parts.push(`${lsn} T${t} COMMIT`); continue; }
      const x = 'ABC'[Math.floor(r() * 3)];
      const w = lastWriter[x];
      if (w != null && w !== t && !committed[w]) continue;
      const old = cur[x], nu = Math.floor(r() * 10);
      cur[x] = nu;
      lastWriter[x] = t;
      wrote[t] = true;
      lsn += 1;
      parts.push(`${lsn} T${t} UPDATE ${x} ${old} ${nu}`);
    }
    if (!parts.length) parts.push('1 T1 UPDATE A 0 1');
    return { log: parts.join(', '), top: parts.length };
  }

  /* ---------- 9. ARIES recovery ---------- */
  A.add({
    id: 'aries', name: 'ARIES recovery: analysis, redo, undo', domain: 'db', skill: 'db.txn', view: 'table', family: 'Recovery',
    summary: 'ARIES is the standard recovery method for real databases. It writes a log record for every change, each with a log sequence number (LSN), and remembers for each page the LSN of the latest change applied to it (pageLSN). After a crash it runs three passes. Analysis rebuilds the transaction table (ATT) and the dirty page table (DPT). The DPT stores the recLSN of each dirty page: the LSN of the first change that made it dirty. Redo repeats history from the smallest recLSN, redoing an update only when the page is dirty, the recLSN is not later than the update, and the pageLSN is older than the update. Undo rolls back the losers, writing a compensation log record (CLR) for each undone update. Undo follows prevLSN, the link from each record to the previous record of the same transaction.',
    complexity: [['Analysis', 'O(L) for a log of L records'], ['Redo', 'one pass over the log from redoStart, skipping pages already current'], ['Undo', 'O(updates of losers), each one writes a CLR']],
    code: [
      'analysis: scan the log forward from the start, rebuilding the transaction table (ATT) and dirty page table (DPT)',
      '  UPDATE: the transaction is a loser until it commits; a page not yet in DPT gets recLSN = this LSN',
      '  COMMIT: the transaction is a winner; END: remove the transaction from ATT',
      '  each winner still in ATT gets an END record',
      'redo: from the smallest recLSN, repeat history: redo an update when its page is in DPT, recLSN <= LSN and pageLSN < LSN',
      'undo: repeatedly take the largest LSN among the losers; undo an update by writing a CLR, then follow prevLSN',
      'done: the database holds the recovered values',
    ],
    inputs: [
      { key: 'log', label: 'Log (1 T1 UPDATE A 5 9, 2 T1 COMMIT …)', type: 'text', default: '1 T1 UPDATE A 5 9, 2 T2 UPDATE B 3 4, 3 T1 COMMIT, 4 T1 END, 5 T2 UPDATE A 9 7', max: 90 },
      { key: 'disk', label: 'Disk pages (A=9@1: value @ pageLSN)', type: 'text', default: 'A=9@1 B=3@0', max: 40 },
    ],
    presets: [
      { label: 'Winner missing its END', values: { log: '1 T1 UPDATE A 0 4, 2 T1 COMMIT', disk: 'A=0@0' } },
      { label: 'Update already on disk', values: { log: '1 T1 UPDATE A 0 4, 2 T1 COMMIT', disk: 'A=4@1' } },
      { label: 'Empty log', values: { log: '', disk: '' } },
    ],
    run({ log, disk }) {
      const recs = parseLog(log, true), disk0 = parseDisk(disk, true);
      const items = [...new Set([...recs.filter((r) => r.type === 'UPDATE').map((r) => r.x), ...Object.keys(disk0)])].sort();
      const state = {}, pageLSN = {};
      items.forEach((x) => { state[x] = disk0[x] ? disk0[x].v : 0; pageLSN[x] = disk0[x] ? disk0[x].p : 0; });
      const act = recs.map(() => ''), hl = {}, frames = [];
      const att = {}, dpt = {}, ends = [], clrs = [];
      const top = () => (recs.length ? recs[recs.length - 1].lsn : 0);
      const attView = () => { const o = {}; Object.keys(att).map(Number).sort(numSort).forEach((t) => { o['T' + t] = Object.assign({}, att[t]); }); return o; };
      const rowsNow = () => recs.map((r, i) => [String(r.lsn), describeRec(r), act[i]]);
      const snap = (line, note, i, kind) => {
        if (i != null) hl[i + ',1'] = kind;
        frames.push({ line, note, cols: ['LSN', 'Record', 'Action'], rows: rowsNow(), hl: Object.assign({}, hl), vars: { ATT: attView(), DPT: Object.assign({}, dpt), pageLSN: Object.assign({}, pageLSN) } });
      };
      const winnersAll = [...new Set(recs.filter((r) => r.type === 'COMMIT').map((r) => r.t))].sort(numSort);
      snap(0, 'Analysis starts at the beginning of the log, since there is no checkpoint. It rebuilds ATT and DPT.', null, null);
      recs.forEach((r, i) => {
        if (r.type === 'UPDATE') {
          att[r.t] = { lastLSN: r.lsn, status: 'undo' };
          const fresh = dpt[r.x] == null;
          if (fresh) dpt[r.x] = r.lsn;
          act[i] = `ATT: T${r.t} loser; DPT: ${r.x} recLSN ${dpt[r.x]}`;
          snap(1, `LSN ${r.lsn}: T${r.t} is in ATT as a loser with lastLSN ${r.lsn}. Page ${r.x} ${fresh ? `enters DPT with recLSN ${r.lsn}` : `is already dirty since recLSN ${dpt[r.x]}`}.`, i, 'compare');
        } else if (r.type === 'COMMIT') {
          att[r.t] = { lastLSN: r.lsn, status: 'commit' };
          act[i] = `ATT: T${r.t} winner`;
          snap(2, `LSN ${r.lsn}: T${r.t} committed, so it is a winner in ATT.`, i, 'final');
        } else {
          delete att[r.t];
          act[i] = `ATT: T${r.t} removed`;
          snap(2, `LSN ${r.lsn}: T${r.t} has its END, so it leaves ATT.`, i, 'removed');
        }
      });
      Object.keys(att).filter((t) => att[t].status === 'commit').map(Number)
        .sort((a, b) => att[a].lastLSN - att[b].lastLSN)
        .forEach((t) => {
          const lsn = top() + 1;
          recs.push({ lsn, t, type: 'END', prev: att[t].lastLSN });
          act.push(`END written for winner T${t}`);
          ends.push(lsn);
          delete att[t];
          snap(3, `T${t} committed but has no END yet, so ARIES writes END at LSN ${lsn} and drops it from ATT.`, recs.length - 1, 'final');
        });
      const losers = Object.keys(att).map(Number).sort(numSort);
      const redoStart = Object.keys(dpt).length ? Math.min(...Object.values(dpt)) : null;
      const redo = [], skipped = [];
      recs.slice(0, recs.length).forEach((r, i) => {
        if (r.type !== 'UPDATE') {
          snap(4, `LSN ${r.lsn}: ${describeRec(r)} is not an update, so there is nothing to redo.`, i, 'removed');
          return;
        }
        const x = r.x;
        if (redoStart == null || r.lsn < redoStart || dpt[x] == null || r.lsn < dpt[x]) {
          skipped.push(r.lsn);
          act[i] = `skip: ${x} not dirty at LSN ${r.lsn}`;
          snap(4, `LSN ${r.lsn}: page ${x} is not dirty from this LSN on, so the update is not redone.`, i, 'removed');
        } else if (pageLSN[x] >= r.lsn) {
          skipped.push(r.lsn);
          act[i] = `skip: pageLSN ${pageLSN[x]} >= ${r.lsn}`;
          snap(4, `LSN ${r.lsn}: page ${x} is on disk with pageLSN ${pageLSN[x]}, which is not older than this update, so it is already there. Skip.`, i, 'removed');
        } else {
          const before = pageLSN[x];
          state[x] = r.nu;
          pageLSN[x] = r.lsn;
          redo.push(r.lsn);
          act[i] = `redo ${x} = ${r.nu}`;
          snap(4, `LSN ${r.lsn}: page ${x} is dirty from recLSN ${dpt[x]} and its pageLSN ${before} is older, so redo ${x} = ${r.nu} and set pageLSN ${r.lsn}.`, i, 'done');
        }
      });
      const undo = [];
      const todo = new Set(losers.map((t) => att[t].lastLSN));
      while (todo.size) {
        const L = Math.max(...todo);
        todo.delete(L);
        const i = recs.findIndex((r) => r.lsn === L);
        const r = recs[i];
        state[r.x] = r.old;
        undo.push(r.lsn);
        const clsn = top() + 1;
        recs.push({ lsn: clsn, t: r.t, type: 'CLR', x: r.x, v: r.old, prev: att[r.t].lastLSN, undoNext: r.prev });
        act.push(`CLR: undo ${r.x} = ${r.old}, undoNextLSN ${r.prev}`);
        clrs.push(clsn);
        pageLSN[r.x] = clsn;
        att[r.t].lastLSN = clsn;
        act[i] = `undone by CLR ${clsn}`;
        snap(5, `Undo LSN ${r.lsn}: write the old value ${r.old} back into ${r.x} and log CLR ${clsn} with undoNextLSN ${r.prev}.`, i, 'miss');
        if (r.prev) {
          todo.add(r.prev);
        } else {
          const elsn = top() + 1;
          recs.push({ lsn: elsn, t: r.t, type: 'END', prev: clsn });
          act.push(`END: T${r.t} fully undone`);
          ends.push(elsn);
          delete att[r.t];
          snap(5, `T${r.t} has no earlier record to undo (prevLSN 0), so ARIES writes END at LSN ${elsn}.`, recs.length - 1, 'final');
        }
      }
      const sortObj = (o) => { const out = {}; Object.keys(o).sort().forEach((k) => { out[k] = o[k]; }); return out; };
      snap(6, 'Done. The database holds the recovered values.', null, null);
      return {
        frames,
        result: { state: sortObj(state), winners: winnersAll, losers, dpt: sortObj(dpt), redoStart, redo, skipped, undo, clrs, ends },
      };
    },
    gen(r) {
      const g = genLog(r, true);
      const disk = ['A', 'B', 'C'].filter(() => r() < 0.5).map((x) => `${x}=${Math.floor(r() * 10)}@${Math.floor(r() * (g.top + 1))}`).join(' ');
      return { log: g.log, disk };
    },
    tests: [
      {
        input: { log: '1 T1 UPDATE A 5 9, 2 T2 UPDATE B 3 4, 3 T1 COMMIT, 4 T1 END, 5 T2 UPDATE A 9 7', disk: 'A=9@1 B=3@0' },
        expect: { state: { A: 9, B: 3 }, winners: [1], losers: [2], dpt: { A: 1, B: 2 }, redoStart: 1, redo: [2, 5], skipped: [1], undo: [5, 2], clrs: [6, 7], ends: [8] },
      },
      {
        input: { log: '1 T1 UPDATE A 0 4, 2 T1 COMMIT', disk: 'A=0@0' },
        expect: { state: { A: 4 }, winners: [1], losers: [], dpt: { A: 1 }, redoStart: 1, redo: [1], skipped: [], undo: [], clrs: [], ends: [3] },
      },
      {
        input: { log: '1 T1 UPDATE A 0 4, 2 T1 COMMIT', disk: 'A=4@1' },
        expect: { state: { A: 4 }, winners: [1], losers: [], dpt: { A: 1 }, redoStart: 1, redo: [], skipped: [1], undo: [], clrs: [], ends: [3] },
      },
      {
        input: { log: '1 T3 UPDATE C 2 8', disk: 'C=8@0' },
        expect: { state: { C: 2 }, winners: [], losers: [3], dpt: { C: 1 }, redoStart: 1, redo: [1], skipped: [], undo: [1], clrs: [2], ends: [3] },
      },
      {
        input: { log: '', disk: '' },
        expect: { state: {}, winners: [], losers: [], dpt: {}, redoStart: null, redo: [], skipped: [], undo: [], clrs: [], ends: [] },
      },
    ],
  });

  /* ---------- 10. two-phase commit ---------- */
  A.add({
    id: 'two-phase-commit', name: 'Two-phase commit', domain: 'db', skill: 'db.txn', view: 'table', family: 'Atomic commit',
    summary: 'Two-phase commit makes a transaction that spans several databases either commit everywhere or abort everywhere. In phase one the coordinator sends PREPARE and each participant votes YES (it has saved its changes and promises to obey) or NO (it aborts). In phase two the coordinator decides COMMIT only if every vote was YES, logs the decision, and sends it to every YES voter, who acknowledges. This lab sends the decision only to YES voters; the textbook version sends it to every participant. The weakness: a participant that voted YES and then loses the coordinator is blocked, because it cannot decide alone.',
    complexity: [['Messages, no failure', '4 n messages with n participants; fewer when some vote NO, because the lab sends the decision only to YES voters'], ['Rounds', '2 (prepare and decide)'], ['Weakness', 'blocking: prepared participants hold locks while the coordinator is down']],
    code: [
      'phase 1: send PREPARE to every participant',
      '  each participant votes YES (prepared, holds its locks) or NO (aborts now and releases its locks)',
      'coordinator: COMMIT if every vote is YES, otherwise ABORT; it logs the decision',
      '  send the decision to every YES voter; each one applies it and acknowledges',
      'if the coordinator crashes before deciding, the YES voters are blocked; NO voters have already aborted',
      'done: outcomes and the message count are the result',
    ],
    inputs: [
      { key: 'votes', label: 'Votes, one per participant (Y N Y …)', type: 'text', default: 'Y N Y', max: 20 },
      { key: 'crash', label: 'Coordinator failure', type: 'choice', default: 'none', options: [['none', 'No failure'], ['after votes', 'Crashes after the votes, before deciding']] },
    ],
    presets: [
      { label: 'All vote yes: commit', values: { votes: 'Y Y Y', crash: 'none' } },
      { label: 'Coordinator crash: blocked', values: { votes: 'Y Y N', crash: 'after votes' } },
      { label: 'One no vote: abort', values: { votes: 'Y N', crash: 'none' } },
    ],
    run({ votes, crash }) {
      const v = parseVotes(votes), n = v.length, frames = [], rows = [];
      const cols = ['Phase', 'Who', 'What happens'];
      const add = (line, note, cells, kind) => {
        rows.push(cells);
        frames.push({ line, note, cols, rows: rows.map((r) => r.slice()), hl: { [(rows.length - 1) + ',2']: kind } });
      };
      frames.push({ line: 0, note: `Phase 1: the coordinator sends PREPARE to all ${n} participants. Each one then votes.`, cols, rows: [], hl: {} });
      v.forEach((_, i) => add(0, `The coordinator sends PREPARE to P${i + 1}.`, ['1', 'Coordinator', `PREPARE to P${i + 1}`], 'compare'));
      v.forEach((x, i) => {
        if (x === 'Y') add(1, `P${i + 1} votes YES: it saves a prepared record and holds its locks, so it can no longer abort on its own.`, ['1', `P${i + 1}`, 'votes YES (prepared, holds locks)'], 'done');
        else add(1, `P${i + 1} votes NO and aborts at once, releasing its locks. A single NO forces the whole transaction to abort.`, ['1', `P${i + 1}`, 'votes NO, aborts now'], 'miss');
      });
      const yes = v.filter((x) => x === 'Y').length;
      let decision = null, outcomes, messages;
      if (crash === 'after votes') {
        add(4, 'The coordinator crashes after collecting the votes and before it decides. The YES voters cannot tell whether to commit or abort, so they are blocked and keep their locks.', ['Failure', 'Coordinator', 'crashes before deciding'], 'miss');
        v.forEach((x, i) => { if (x === 'Y') add(4, `P${i + 1} is in doubt. It cannot decide alone, so it blocks until the coordinator recovers.`, ['Failure', `P${i + 1}`, 'blocked, holds its locks'], 'frontier'); });
        outcomes = v.map((x) => (x === 'Y' ? 'blocked' : 'abort'));
        messages = 2 * n;
      } else {
        decision = yes === n ? 'commit' : 'abort';
        add(2, `The coordinator decides ${decision.toUpperCase()}: ${yes === n ? 'every participant voted YES' : 'at least one participant voted NO'}. It logs the decision and sends it to each YES voter.`, ['2', 'Coordinator', `decides ${decision.toUpperCase()}`], 'final');
        v.forEach((x, i) => {
          if (x === 'Y') add(3, `P${i + 1} receives ${decision.toUpperCase()}, ${decision === 'commit' ? 'commits' : 'aborts'}, releases its locks, and sends an acknowledgement.`, ['2', `P${i + 1}`, `${decision}, then ack`], 'done');
        });
        outcomes = v.map((x) => (x === 'Y' ? decision : 'abort'));
        messages = n + n + 2 * yes;
      }
      frames.push({ line: 5, note: `Done. Outcome: ${outcomes.join(', ')}. Messages sent: ${messages}.`, cols, rows: rows.map((r) => r.slice()), hl: {} });
      return { frames, result: { decision, outcomes, messages } };
    },
    gen(r) {
      const n = 1 + Math.floor(r() * 4), v = [];
      for (let i = 0; i < n; i++) v.push(r() < 0.6 ? 'Y' : 'N');
      return { votes: v.join(' '), crash: r() < 0.25 ? 'after votes' : 'none' };
    },
    tests: [
      { input: { votes: 'Y Y', crash: 'none' }, expect: { decision: 'commit', outcomes: ['commit', 'commit'], messages: 8 } },
      { input: { votes: 'Y N Y', crash: 'none' }, expect: { decision: 'abort', outcomes: ['abort', 'abort', 'abort'], messages: 10 } },
      { input: { votes: 'Y Y', crash: 'after votes' }, expect: { decision: null, outcomes: ['blocked', 'blocked'], messages: 4 } },
      { input: { votes: 'Y N', crash: 'after votes' }, expect: { decision: null, outcomes: ['blocked', 'abort'], messages: 4 } },
      { input: { votes: 'N', crash: 'none' }, expect: { decision: 'abort', outcomes: ['abort'], messages: 2 } },
    ],
  });
})();

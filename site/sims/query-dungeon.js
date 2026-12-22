/* Query Dungeon & Locksmith (db island). Two rooms over one idea: how a database finds rows and keeps them straight.
   Dungeon: a B+ tree of order 4 (at most 3 keys a page) indexing a heap table of 2 rows a page. Insert keys and watch
   full pages split and separators climb; answer queries with an index seek or a full table scan and count page reads.
   Locksmith: a lock manager. Transactions are lanes; the learner submits each one's next operation under an isolation
   level (locking implementation: no read locks at read uncommitted, short S locks at read committed, S locks held to
   commit at repeatable read and serializable). X locks always last until commit. Waits, the wait-for graph, anomalies
   (dirty read, lost update, non-repeatable read, wrong audit total), deadlock cycles, victims and rollback.
   Engine first (pure, JSON state), view second. Contract: docs/SIM_CONTRACT.md. */
(function (root) {
  'use strict';
  const ID = 'query-dungeon';
  const J = (s) => JSON.parse(JSON.stringify(s)), str = JSON.stringify;
  const MAXK = 3, PER = 2, CAP = 16;
  const HEROES = ['Ada', 'Bram', 'Cass', 'Dov', 'Esme', 'Finn', 'Gus', 'Hana', 'Ivo', 'Juno', 'Kai', 'Lior', 'Mara', 'Nico', 'Oona', 'Pip'];
  const LEVELS = [
    { title: 'The first split', room: 'dungeon', goal: 'Insert keys until a full page splits, then find row 36 in at most 3 page reads.', minRound: 1 },
    { title: 'Index or scan?', room: 'dungeon', goal: 'Answer all four queries, each with the cheaper plan: the index or a full table scan.', minRound: 1 },
    { title: 'Wet ink', room: 'locks', goal: 'Let the audit read the transfer\'s uncommitted write, then raise the isolation level so that read is blocked and the audit totals 200.', scen: 'audit', iso: 'RU', minRound: 2 },
    { title: 'Two deposits', room: 'locks', goal: 'Both tellers have read A = 100: pick an isolation level that blocks the stale write, and get both deposits in so A ends at 150.', scen: 'deposit', iso: 'RC', auto: true, minRound: 2 },
    { title: 'Crossed keys', room: 'locks', goal: 'Find the deadlock cycle, abort the right victim and retry it, so all three commit with A at 110 and B at 90.', scen: 'cross', iso: 'RC', auto: true, minRound: 1 },
  ];

  /* ============================== dungeon engine ============================== */
  const L1 = { leaves: [[8, 15], [24, 30, 36], [41, 47]], arr: [41, 8, 30, 47, 15, 24, 36], tray: [52, 30, 33, 12], find: 36 };
  const L2 = { leaves: [[5, 12, 20], [28, 33, 39], [47, 54, 63], [71, 85, 92]], arr: [47, 12, 63, 28, 85, 5, 39, 71, 54, 20, 92, 33] };
  const L2Q = [{ kind: 'eq', k: 54 }, { kind: 'range', lo: 10, hi: 90 }, { kind: 'range', lo: 47, hi: 60 }, { kind: 'name', nm: 'Gus' }];
  const rowsOf = (d) => d.heap.reduce((a, p) => a.concat(p), []);
  const nRows = (d) => d.heap.reduce((a, p) => a + p.length, 0);
  const pageOfRow = (d, k) => d.heap.findIndex((p) => p.some((r) => r.id === k));
  const rowById = (d, k) => rowsOf(d).find((r) => r.id === k) || null;
  const childAt = (p, k) => { let i = 0; while (i < p.keys.length && k >= p.keys[i]) i++; return i; };
  const descend = (d, k) => { const path = [d.root]; let p = d.pages[d.root]; while (!p.leaf) { const c = p.kids[childAt(p, k)]; path.push(c); p = d.pages[c]; } return path; };
  const levelsOf = (d) => { const lv = []; const go = (id, dep) => { (lv[dep] = lv[dep] || []).push(id); const p = d.pages[id]; if (!p.leaf) p.kids.forEach((c) => go(c, dep + 1)); }; go(d.root, 0); return lv; };
  const qText = (q) => (q.kind === 'eq' ? `id = ${q.k}` : q.kind === 'range' ? `id between ${q.lo} and ${q.hi}` : `name = '${q.nm}'`);
  const qKey = (q) => (q.kind === 'eq' ? 'eq:' + q.k : q.kind === 'range' ? `range:${q.lo}-${q.hi}` : 'name:' + q.nm);
  const parseQ = (v) => {
    const m = String(v).split(':'), kind = m[0], x = m[1] || '';
    if (kind === 'eq' && /^\d+$/.test(x)) return { kind, k: +x };
    if (kind === 'range' && /^\d+-\d+$/.test(x)) { const [lo, hi] = x.split('-').map(Number); return { kind, lo, hi }; }
    if (kind === 'name' && HEROES.includes(x)) return { kind, nm: x };
    return null;
  };
  const matches = (q, r) => (q.kind === 'name' ? r.nm === q.nm : q.kind === 'eq' ? r.id === q.k : r.id >= q.lo && r.id <= q.hi);
  const addRow = (d, k) => { const row = { id: k, nm: HEROES[nRows(d) % HEROES.length] }, last = d.heap[d.heap.length - 1]; if (last && last.length < PER) last.push(row); else d.heap.push([row]); };

  /** Bulk-load a two-level tree from sorted leaves; rows arrive in `arr` order. */
  function dgBuild(src, tray, rng) {
    const pages = src.leaves.map((k, i) => ({ leaf: true, keys: k.slice(), kids: [], next: i + 1 < src.leaves.length ? i + 1 : -1 }));
    pages.push({ leaf: false, keys: src.leaves.slice(1).map((l) => l[0]), kids: src.leaves.map((_, i) => i), next: -1 });
    const d = { pages, root: pages.length - 1, heap: [], tray: tray.slice(), rng, splits: 0, dups: 0, runs: 0, ins: null, q: null, run: null, qi: 0, log: [], msg: '' };
    src.arr.forEach((k) => addRow(d, k));
    return d;
  }
  function refill(d) {
    for (let g = 0; d.tray.length < 4 && g < 60; g++) { d.rng = (d.rng * 16807) % 2147483647; const k = 1 + (d.rng % 99); if (!d.tray.includes(k)) d.tray.push(k); }
  }
  /** B+ tree insert. A leaf over 3 keys splits 2 + 2 and copies the right half's first key up; an internal page over
      3 keys splits and moves its middle key up; a root split grows the tree by one level, at the top. */
  function insertKey(d, k) {
    const path = descend(d, k), leafId = path[path.length - 1], leaf = d.pages[leafId];
    if (leaf.keys.includes(k)) return { k, path, dup: true, made: [], ups: [], grew: false, full: [] };
    const info = { k, path, dup: false, made: [], ups: [], grew: false, full: [] };
    leaf.keys.push(k); leaf.keys.sort((a, b) => a - b); addRow(d, k);
    if (leaf.keys.length <= MAXK) return info;
    info.full.push(leaf.keys.slice());
    const rid = d.pages.length, right = { leaf: true, keys: leaf.keys.splice(2), kids: [], next: leaf.next };
    d.pages.push(right); leaf.next = rid; info.made.push(rid);
    let sep = right.keys[0], newId = rid; info.ups.push(sep);
    for (let i = path.length - 2; i >= 0; i--) {
      const P = d.pages[path[i]], at = childAt(P, sep);
      P.keys.splice(at, 0, sep); P.kids.splice(at + 1, 0, newId);
      if (P.keys.length <= MAXK) return info;
      const up = P.keys[2], R = { leaf: false, keys: P.keys.splice(3), kids: P.kids.splice(3), next: -1 };
      P.keys.pop();
      const id = d.pages.length; d.pages.push(R); info.made.push(id); info.ups.push(up);
      sep = up; newId = id;
    }
    const rootId = d.pages.length;
    d.pages.push({ leaf: false, keys: [sep], kids: [d.root, newId], next: -1 });
    d.root = rootId; info.grew = true; info.made.push(rootId);
    return info;
  }
  /** Page reads for a query. Index: one page per level down, then along the leaf chain while keys stay in range,
      jumping to the table page of each entry (a page already in hand is not read again). Scan: every table page once. */
  function plan(d, q, how) {
    const reads = [], fetch = [], hits = [];
    if (how === 'scan') { d.heap.forEach((pg, i) => { reads.push({ t: 'h', id: i }); pg.forEach((r) => { if (matches(q, r)) hits.push(r.id); }); }); return { reads, fetch, hits, cost: reads.length }; }
    const lo = q.kind === 'eq' ? q.k : q.kind === 'range' ? q.lo : -1, hi = q.kind === 'eq' ? q.k : q.kind === 'range' ? q.hi : 1e9;
    const path = descend(d, lo); path.forEach((id) => reads.push({ t: 'i', id }));
    let leaf = path[path.length - 1], last = -1;
    for (let g = 0; g < 40; g++) {
      const L = d.pages[leaf]; let stop = false;
      for (const k of L.keys) {
        if (k < lo) continue;
        if (k > hi) { stop = true; break; }
        const hp = pageOfRow(d, k);
        fetch.push({ k, leaf, hp });
        if (hp !== last) { reads.push({ t: 'h', id: hp }); last = hp; }
        if (matches(q, rowById(d, k))) hits.push(k);
      }
      if (stop || q.kind === 'eq' || L.next < 0) break;
      leaf = L.next; reads.push({ t: 'i', id: leaf });
    }
    return { reads, fetch, hits, cost: reads.length };
  }
  function queryOpts(d) {
    const rs = rowsOf(d), ks = rs.map((r) => r.id).sort((a, b) => a - b), out = ks.map((k) => 'eq:' + k).concat(['range:20-40', 'range:5-95']);
    [rs[0].nm, rs[rs.length - 1].nm].forEach((nm) => { if (!out.includes('name:' + nm)) out.push('name:' + nm); });
    return out;
  }
  function dgApply(s, a) {
    const n = J(s), d = n.dg, ch = s.mode === 'challenge';
    if (a.type === 'insert') {
      const k = +a.k;
      if (!d.tray.includes(k) || (nRows(d) >= CAP && !rowById(d, k))) return s;
      d.tray = d.tray.filter((x) => x !== k); d.run = null;
      const info = insertKey(d, k); d.ins = info;
      const leafKeys = d.pages[info.path[info.path.length - 1]].keys;
      if (info.dup) { d.dups++; d.msg = `${k} is already a key. The insert searched down to its leaf, found ${k} there and was refused: a key names exactly one row, and the index enforces it.`; }
      else if (!info.made.length) d.msg = `${k} went into the leaf that covers it, which now holds ${leafKeys.join(', ')}. The page had room, so nothing else changed. Its row went to the end of the table.`;
      else {
        d.splits++;
        const f = info.full[0];
        d.msg = `The leaf overflowed with ${f.join(', ')}: it split into two half-full pages, ${f.slice(0, 2).join(', ')} and ${f.slice(2).join(', ')}, and ${info.ups[0]} was copied up as a new separator.` +
          (info.grew ? ` The root overflowed too and split, so the tree grew one level taller, at the top: ${levelsOf(d).length} levels now.` : info.ups.length > 1 ? ` Its parent overflowed and split as well, pushing ${info.ups[1]} up.` : '');
      }
      if (ch && s.level === 0 && d.splits && !d.q) { d.q = { kind: 'eq', k: L1.find }; d.msg += ` Now find row ${L1.find}: choose a plan.`; }
      if (!ch) refill(d);
      return n;
    }
    if (a.type === 'run') {
      if (!d.q || (a.plan !== 'index' && a.plan !== 'scan') || (ch && d.run)) return s;
      const me = plan(d, d.q, a.plan), other = plan(d, d.q, a.plan === 'index' ? 'scan' : 'index');
      d.run = { plan: a.plan, reads: me.reads, fetch: me.fetch, hits: me.hits, cost: me.cost, alt: other.cost };
      d.runs++; d.ins = null;
      if (ch && s.level === 1) d.log.push({ qi: d.qi, plan: a.plan, cost: me.cost, alt: other.cost, hits: me.hits.length });
      const h = levelsOf(d).length, nh = me.hits.length, rowsW = nh === 1 ? 'row' : 'rows';
      if (a.plan === 'scan') d.msg = `Table scan: read all ${me.cost} table pages and checked every row; ${nh} ${rowsW} matched. The index plan would have cost ${other.cost}.`;
      else if (d.q.kind === 'name') d.msg = `The index is sorted by id, not by name, so it could not jump anywhere: it walked every leaf and fetched every row to check its name. ${me.cost} reads, against ${other.cost} for a scan.`;
      else d.msg = `Index: ${h} page${h > 1 ? 's' : ''} down the tree${me.reads.filter((r) => r.t === 'i').length > h ? ' and along the leaf chain' : ''}, then ${nh === 1 ? 'one jump to the table page holding the row' : nh ? `a jump to a table page for each of the ${nh} matching rows` : 'no row to fetch'}: ${me.cost} reads. A scan would read all ${other.cost} table pages.`;
      return n;
    }
    if (a.type === 'next') {
      if (!ch || s.level !== 1 || !d.run || d.qi >= L2Q.length - 1) return s;
      d.qi++; d.q = J(L2Q[d.qi]); d.run = null; d.msg = '';
      return n;
    }
    if (a.type === 'query') {
      const q = parseQ(a.value);
      if (ch || !q || !queryOpts(d).includes(qKey(q)) || (d.q && qKey(d.q) === qKey(q))) return s;
      d.q = q; d.run = null; d.ins = null; d.msg = '';
      return n;
    }
    return s;
  }

  /* ============================== locksmith engine ============================== */
  const ISO = ['RU', 'RC', 'RR', 'SER'];
  const ISON = { RU: 'read uncommitted', RC: 'read committed', RR: 'repeatable read', SER: 'serializable' };
  const R = (r) => ({ o: 'r', r }), W = (r, d) => ({ o: 'w', r, d }), U = (r, d) => ({ o: 'u', r, d }), C = { o: 'c' };
  const SCEN = {
    audit: { name: 'Transfer and audit', rows: { A: 100, B: 100 }, tx: [
      { id: 'T1', what: 'move 50 A → B', ops: [U('A', -50), U('B', 50), C] },
      { id: 'T2', what: 'audit: add up A and B', ops: [R('A'), R('B'), C], audit: 200 }] },
    deposit: { name: 'Two deposits', rows: { A: 100 }, tx: [
      { id: 'T1', what: 'deposit 30 into A', ops: [R('A'), W('A', 30), C] },
      { id: 'T2', what: 'deposit 20 into A', ops: [R('A'), W('A', 20), C] }] },
    reread: { name: 'Read twice', rows: { A: 100 }, tx: [
      { id: 'T1', what: 'add 50 to A', ops: [U('A', 50), C] },
      { id: 'T2', what: 'read A twice', ops: [R('A'), R('A'), C] }] },
    cross: { name: 'Crossed transfers', rows: { A: 100, B: 100 }, tx: [
      { id: 'T1', what: 'move 20 A → B', ops: [U('A', -20), U('B', 20), C] },
      { id: 'T2', what: 'move 30 B → A', ops: [U('B', -30), U('A', 30), C], alt: [U('A', 30), U('B', -30), C] },
      { id: 'T3', what: 'check A', ops: [R('A'), C] }] },
  };
  const txOf = (lk, id) => lk.tx.find((t) => t.id === id) || null;
  const live = (t) => !!t && (t.st === 'active' || t.st === 'wait');
  const holds = (lk, r, id) => lk.locks[r].X === id || lk.locks[r].S.includes(id);
  const blockers = (lk, r, id, m) => { const L = lk.locks[r], out = []; if (L.X && L.X !== id) out.push(L.X); if (m === 'X') L.S.forEach((h) => { if (h !== id && !out.includes(h)) out.push(h); }); return out; };
  const compatible = (lk, r, id, m) => !blockers(lk, r, id, m).length;
  const grant = (lk, r, id, m) => { const L = lk.locks[r]; if (m === 'X') { L.X = id; L.S = L.S.filter((h) => h !== id); } else if (L.X !== id && !L.S.includes(id)) L.S.push(id); };
  const release = (lk, id) => Object.keys(lk.locks).forEach((r) => { const L = lk.locks[r]; if (L.X === id) L.X = null; L.S = L.S.filter((h) => h !== id); });
  const say = (lk, t) => { lk.notes.push(t); };
  const sgn = (d) => (d > 0 ? `+ ${d}` : `− ${-d}`);
  const opText = (op) => (op.o === 'r' ? `read ${op.r}` : op.o === 'w' ? `write ${op.r} = ${op.r.toLowerCase()} ${sgn(op.d)}` : op.o === 'u' ? `update ${op.r} ${sgn(op.d)}` : 'commit');
  function edges(lk) { const E = []; lk.tx.forEach((t) => { if (t.st === 'wait') blockers(lk, t.wait.r, t.id, t.wait.m).forEach((h) => E.push({ a: t.id, b: h, r: t.wait.r })); }); return E; }
  function cycleOf(lk) {
    const E = edges(lk);
    for (const t of lk.tx) {
      const stack = [[t.id]];
      while (stack.length) {
        const path = stack.pop(), last = path[path.length - 1];
        for (const e of E) if (e.a === last) { if (e.b === t.id) return path; if (!path.includes(e.b)) stack.push(path.concat(e.b)); }
      }
    }
    return null;
  }
  function ev(lk, t, k, a, b, an, g) { const tx = txOf(lk, t); lk.ev.push({ c: lk.clock++, t, k, a, b, an: an || null, g: !!g, att: tx ? tx.att : 1 }); }
  function lkNew(scen, iso, auto) {
    const lk = { scen, iso, auto: !!auto, order: 'BA', round: 1, dirtySeen: false, nDirty: 0, nBlocked: 0, nVictim: 0, nRollback: 0, wrongVictim: null, notes: [], msg: '' };
    lkReset(lk);
    return lk;
  }
  function lkReset(lk) {
    const S = SCEN[lk.scen];
    lk.rows = {}; lk.locks = {}; lk.q = {};
    Object.keys(S.rows).forEach((r) => { lk.rows[r] = { v: S.rows[r], c: S.rows[r], w: null, by: null }; lk.locks[r] = { S: [], X: null }; lk.q[r] = []; });
    lk.tx = S.tx.map((t) => ({ id: t.id, what: t.what, ops: J(t.alt && lk.order === 'AB' ? t.alt : t.ops), pc: 0, st: 'idle', loc: {}, first: {}, undo: [], att: 1, wait: null, audit: t.audit || null, report: null }));
    if (lk.order === 'AB') lk.tx.forEach((t) => { if (t.id === 'T2' && S.tx[1].alt) t.what = 'move 30 B → A, locks A first'; });
    lk.ev = []; lk.clock = 0; lk.anom = []; lk.blocked = 0; lk.cycle = null;
    if (lk.auto) {
      stepTx(lk, 'T1'); stepTx(lk, 'T2'); lk.notes = [];
      say(lk, lk.scen === 'deposit' ? `Both tellers read A = 100 at the same moment, at ${ISON[lk.iso]}${lk.iso === 'RR' || lk.iso === 'SER' ? ', and each keeps an S lock on A until it commits' : lk.iso === 'RC' ? ', and their short read locks are already gone' : ', taking no locks at all'}. Now each writes its deposit.` : 'T1 has locked A for its first update and T2 has locked B for its own. Step them on and watch the wait-for graph.');
    }
  }
  function execOp(lk, t, g) {
    const op = t.ops[t.pc], row = lk.rows[op.r];
    let a, b, an = null;
    if (op.o === 'r') {
      const v = row.v; a = `read ${op.r}`; b = `= ${v}`;
      if (row.w && row.w !== t.id) { an = 'dirty read'; lk.dirtySeen = true; lk.nDirty++; lk.anom.push({ k: 'dirty', t: t.id, from: row.w }); say(lk, `${t.id} read ${op.r} = ${v}, ${row.w}'s uncommitted write (the committed value is ${row.c}). At read uncommitted a read takes no lock, so nothing stopped this dirty read.`); }
      else if (t.first[op.r] != null && t.first[op.r] !== v && !t.undo.some((u) => u.r === op.r)) { an = 'non-repeatable'; lk.anom.push({ k: 'nonrep', t: t.id }); say(lk, `${t.id} read ${op.r} again and got ${v}, not ${t.first[op.r]}: ${row.by} changed and committed it in between. A non-repeatable read: the same question, two answers.`); }
      else say(lk, `${t.id}${g ? ` got its lock on ${op.r} and` : ''} read ${op.r} = ${v}${lk.iso === 'RU' ? ' without taking any lock' : lk.iso === 'RC' ? ' under a short S lock, released at once' : ', and keeps its S lock until it commits'}.`);
      if (t.first[op.r] == null) t.first[op.r] = v;
      t.loc[op.r] = v;
      if (lk.iso === 'RC' && lk.locks[op.r].S.includes(t.id)) lk.locks[op.r].S = lk.locks[op.r].S.filter((h) => h !== t.id);
    } else {
      const base = op.o === 'w' && t.loc[op.r] != null ? t.loc[op.r] : row.v, nv = base + op.d;
      if (op.o === 'w' && t.loc[op.r] != null && t.loc[op.r] !== row.v) { an = 'lost update'; lk.anom.push({ k: 'lost', t: t.id }); say(lk, `${t.id} wrote ${op.r} = ${nv} from its stale read of ${t.loc[op.r]}. ${row.by}'s change to ${row.v} is wiped out: a lost update.`); }
      else say(lk, `${t.id}${g ? ` got the X lock on ${op.r} and` : ' took an X lock on ' + op.r + ' and'} wrote ${op.r} = ${nv}. Until ${t.id} commits that value is only pencil.`);
      t.undo.push({ r: op.r, v: row.v, w: row.w, by: row.by }); row.v = nv; row.w = t.id; row.by = t.id; t.loc[op.r] = nv;
      a = `${op.o === 'w' ? 'write' : 'update'} ${op.r}`; b = `= ${nv}`;
    }
    ev(lk, t.id, op.o, a, b, an, g);
    t.pc++; t.st = 'active'; t.wait = null;
  }
  function pump(lk) {
    for (let g = 0; g < 20; g++) {
      let moved = false;
      for (const r of Object.keys(lk.q)) {
        const e = lk.q[r].find((x) => compatible(lk, r, x.t, x.m));
        if (!e) continue;
        lk.q[r] = lk.q[r].filter((x) => x !== e);
        grant(lk, r, e.t, e.m); execOp(lk, txOf(lk, e.t), true); moved = true; break;
      }
      if (!moved) return;
    }
  }
  function commitTx(lk, t) {
    Object.keys(lk.rows).forEach((r) => { const row = lk.rows[r]; if (row.w === t.id) { row.c = row.v; row.w = null; } });
    let b = '', an = null;
    if (t.audit != null) {
      const tot = Object.keys(t.loc).reduce((a, r) => a + t.loc[r], 0); t.report = tot; b = `total ${tot}`;
      if (tot !== t.audit) { an = 'wrong total'; lk.anom.push({ k: 'total', t: t.id, v: tot }); }
      say(lk, `${t.id} committed an audit total of ${tot}${tot !== t.audit ? `, but the bank holds ${t.audit}: it saw the rows at two different moments` : ', which is right'}.`);
    } else say(lk, `${t.id} committed: its pencil becomes ink and every lock it held is released.`);
    ev(lk, t.id, 'c', 'commit', b, an, false);
    release(lk, t.id); t.pc++; t.st = 'done'; t.undo = [];
  }
  function stepTx(lk, id) {
    const t = txOf(lk, id);
    if (!t || !(t.st === 'idle' || t.st === 'active') || t.pc >= t.ops.length) return false;
    t.st = 'active';
    const op = t.ops[t.pc];
    if (op.o === 'c') { commitTx(lk, t); pump(lk); return true; }
    const m = op.o === 'r' ? (lk.iso === 'RU' || holds(lk, op.r, id) ? null : 'S') : lk.locks[op.r].X === id ? null : 'X';
    if (m && !compatible(lk, op.r, id, m)) {
      const L = lk.locks[op.r], by = blockers(lk, op.r, id, m), why = m === 'S' ? 'dirty' : L.X && L.X !== id ? 'x' : 'stale';
      t.st = 'wait'; t.wait = { r: op.r, m }; lk.q[op.r].push({ t: id, m });
      ev(lk, id, 'wait', `wants ${op.r}`, `waits (${m})`, null, false);
      if (why !== 'x') { lk.blocked++; lk.nBlocked++; }
      say(lk, why === 'dirty' ? `${id} asks to read ${op.r}, but ${by[0]} holds an X lock on it for an uncommitted write. At ${ISON[lk.iso]} a read needs an S lock, so ${id} waits: no dirty read.`
        : why === 'stale' ? `${id} needs an X lock to write ${op.r}, but ${by.join(' and ')} still hold${by.length > 1 ? '' : 's'} an S lock from reading it. ${id} waits, so nobody can change ${op.r} under a reader.`
          : `${id} needs ${op.r}, but ${by[0]} holds its X lock. ${id} waits in line.`);
      return true;
    }
    if (m) grant(lk, op.r, id, m);
    execOp(lk, t, false);
    pump(lk);
    return true;
  }
  function abortTx(lk, t) {
    const undone = [];
    for (let i = t.undo.length - 1; i >= 0; i--) { const u = t.undo[i], row = lk.rows[u.r]; row.v = u.v; row.w = u.w; row.by = u.by; if (!undone.includes(u.r)) undone.push(u.r); }
    if (t.wait) lk.q[t.wait.r] = lk.q[t.wait.r].filter((e) => e.t !== t.id);
    ev(lk, t.id, 'a', 'abort', undone.length ? `undo ${undone.join(', ')}` : '', null, false);
    release(lk, t.id); t.st = 'aborted'; t.wait = null; t.undo = [];
    return undone;
  }
  function lkApply(s, a) {
    const n = J(s), lk = n.lk, pre = cycleOf(s.lk);
    lk.notes = [];
    if (a.type === 'step') { if (!stepTx(lk, a.t)) return s; }
    else if (a.type === 'abort') {
      const t = txOf(lk, a.t);
      if (!live(t)) return s;
      const inCyc = !!pre && pre.includes(t.id), dirtyKids = lk.anom.filter((x) => x.k === 'dirty' && x.from === t.id).map((x) => x.t);
      const undone = abortTx(lk, t);
      if (inCyc) lk.nVictim++;
      if (undone.length) lk.nRollback++;
      if (pre && !inCyc) lk.wrongVictim = t.id;
      say(lk, `${t.id} aborted${undone.length ? `: its writes rolled back, so ${undone.map((r) => `${r} is ${lk.rows[r].v} again`).join(' and ')}` : ''}, and every lock it held was released.` +
        (inCyc ? ` That broke the cycle: ${t.id} was the victim and must retry.` : pre ? ` But ${t.id} was not in the cycle ${pre.join(' → ')} → ${pre[0]}, so the deadlock is still there.` : '') +
        (dirtyKids.length ? ` ${dirtyKids.join(' and ')} already read its uncommitted write: a value that now never existed.` : ''));
      pump(lk);
    } else if (a.type === 'retry') {
      const t = txOf(lk, a.t);
      if (!t || t.st !== 'aborted') return s;
      Object.assign(t, { pc: 0, st: 'idle', loc: {}, first: {}, undo: [], att: t.att + 1, wait: null, report: null });
      say(lk, `${t.id} starts again from its first step (attempt ${t.att}), as an application retries a deadlock victim.`);
    } else if (a.type === 'detect') {
      if (!lk.tx.some((t) => t.st === 'wait')) return s;
      const c = cycleOf(lk); lk.cycle = c;
      const E = edges(lk);
      say(lk, c ? `Cycle found: ${c.map((x, i) => `${x} waits for ${c[(i + 1) % c.length]}`).join(', ')}. None of them can ever move. Abort one of them, the victim, to free its locks.`
        : `No cycle: ${E.map((e) => `${e.a} waits for ${e.b}`).join(', ')}. That is only a queue; it clears when ${E[0].b} finishes.`);
    } else if (a.type === 'iso' || a.type === 'restart' || a.type === 'order') {
      if (a.type === 'iso' && (!ISO.includes(a.value) || a.value === lk.iso)) return s;
      if (a.type === 'order' && !SCEN[lk.scen].tx.some((t) => t.alt)) return s;
      if (a.type === 'iso') lk.iso = a.value;
      if (a.type === 'order') lk.order = lk.order === 'BA' ? 'AB' : 'BA';
      lk.round++; lkReset(lk);
      if (!lk.notes.length) say(lk, `Round ${lk.round} at ${ISON[lk.iso]}: every row is back to its starting value and no locks are held.${lk.iso === 'SER' ? ' On these existing rows serializable takes the same locks as repeatable read; it also locks key ranges, which matters only when rows are inserted.' : ''}`);
    } else if (a.type === 'scen') {
      if (s.mode === 'challenge' || !SCEN[a.value] || a.value === lk.scen) return s;
      n.lk = lkNew(a.value, lk.iso, false); n.lk.msg = `${SCEN[a.value].name}: step the transactions in any order you like.`;
      return n;
    } else return s;
    if (lk.cycle && !cycleOf(lk)) lk.cycle = null;
    if (cycleOf(lk) && !lk.cycle && a.type !== 'detect') say(lk, 'Nobody can move now. Look at the wait-for graph.');
    lk.msg = lk.notes.join(' '); lk.notes = [];
    return n;
  }

  /* ============================== engine ============================== */
  const engine = {
    id: ID, domain: 'db', realtime: false, levels: LEVELS,
    create({ mode = 'sandbox', level = 0, seed = 7 } = {}) {
      const ch = mode === 'challenge', lv = ch ? Math.max(0, Math.min(LEVELS.length - 1, level)) : 0, L = LEVELS[lv];
      const s = { mode: ch ? 'challenge' : 'sandbox', level: lv, seed, room: ch ? L.room : 'dungeon', dg: null, lk: null };
      if (!ch || L.room === 'dungeon') {
        s.dg = ch && lv === 1 ? dgBuild(L2, [], 1) : dgBuild(L1, ch ? L1.tray : [], ((seed * 7919 + 13) % 2147483647) || 1);
        if (ch && lv === 1) s.dg.q = J(L2Q[0]);
        if (!ch) { refill(s.dg); s.dg.q = { kind: 'eq', k: L1.find }; }
      }
      if (!ch || L.room === 'locks') { s.lk = lkNew(ch ? L.scen : 'audit', ch ? L.iso : 'RC', ch && L.auto); s.lk.msg = s.lk.notes.join(' '); s.lk.notes = []; }
      return s;
    },
    actions(s) {
      const A = [];
      if (s.mode === 'sandbox') A.push({ type: 'room', value: s.room === 'dungeon' ? 'locks' : 'dungeon' });
      if (s.room === 'dungeon') {
        const d = s.dg, ch = s.mode === 'challenge';
        d.tray.forEach((k) => { if (nRows(d) < CAP || rowById(d, k)) A.push({ type: 'insert', k }); });
        if (d.q && (!ch || !d.run)) A.push({ type: 'run', plan: 'index' }, { type: 'run', plan: 'scan' });
        if (ch && s.level === 1 && d.run && d.qi < L2Q.length - 1) A.push({ type: 'next' });
        if (!ch) queryOpts(d).forEach((v) => { if (!d.q || qKey(d.q) !== v) A.push({ type: 'query', value: v }); });
      } else {
        const lk = s.lk;
        lk.tx.forEach((t) => {
          if ((t.st === 'idle' || t.st === 'active') && t.pc < t.ops.length) A.push({ type: 'step', t: t.id });
          if (live(t)) A.push({ type: 'abort', t: t.id });
          if (t.st === 'aborted') A.push({ type: 'retry', t: t.id });
        });
        if (lk.tx.some((t) => t.st === 'wait')) A.push({ type: 'detect' });
        ISO.forEach((v) => { if (v !== lk.iso) A.push({ type: 'iso', value: v }); });
        A.push({ type: 'restart' });
        if (s.mode === 'sandbox') {
          Object.keys(SCEN).forEach((v) => { if (v !== lk.scen) A.push({ type: 'scen', value: v }); });
          if (SCEN[lk.scen].tx.some((t) => t.alt)) A.push({ type: 'order' });
        }
      }
      return A;
    },
    apply(s, a) {
      if (!a || !a.type) return s;
      if (a.type === 'room') { if (s.mode !== 'sandbox' || (a.value !== 'dungeon' && a.value !== 'locks') || a.value === s.room) return s; const n = J(s); n.room = a.value; return n; }
      if (s.room === 'dungeon') return dgApply(s, a);
      return lkApply(s, a);
    },
    status(s) {
      const P = { phase: 'playing' };
      if (s.mode !== 'challenge') return P;
      const lv = s.level;
      if (lv === 0) {
        const r = s.dg.run;
        if (r && r.plan === 'scan') return { phase: 'lost', reason: `a table scan reads every page (${r.cost}) to find one row; the index needed ${r.alt}` };
        if (r && r.plan === 'index' && r.cost <= 3 && r.hits.length) return { phase: 'won', score: 100 };
        return P;
      }
      if (lv === 1) {
        const d = s.dg, bad = d.log.find((e) => e.cost > e.alt);
        if (bad) {
          const q = L2Q[bad.qi];
          return { phase: 'lost', reason: bad.plan === 'scan' ? `only ${bad.hits} row${bad.hits === 1 ? '' : 's'} matched, so the index needed ${bad.alt} reads, not ${bad.cost}`
            : q.kind === 'name' ? `the index is sorted by id, not name: ${bad.cost} reads, a scan needs ${bad.alt}`
              : `${bad.hits} rows matched, one table jump each: ${bad.cost} reads, a scan needs ${bad.alt}` };
        }
        return d.log.length === L2Q.length ? { phase: 'won', score: 100 } : P;
      }
      const lk = s.lk, done = (id) => txOf(lk, id).st === 'done', score = Math.max(40, 100 - 15 * Math.max(0, lk.round - LEVELS[lv].minRound));
      if (lv === 2) {
        const tot = lk.anom.find((x) => x.k === 'total');
        if (tot && lk.iso !== 'RU') return { phase: 'lost', reason: `the audit reported ${tot.v}: read committed let B change after it read A` };
        if (lk.dirtySeen && lk.iso !== 'RU' && done('T1') && done('T2') && !lk.anom.length && lk.blocked > 0) return { phase: 'won', score };
        return P;
      }
      if (lv === 3) {
        if (done('T1') && done('T2')) {
          if (lk.rows.A.c !== 150) return { phase: 'lost', reason: `a deposit vanished: A is ${lk.rows.A.c}, not 150 (a write from a stale read)` };
          if ((lk.iso === 'RR' || lk.iso === 'SER') && !lk.anom.length) return { phase: 'won', score };
        }
        return P;
      }
      if (lk.wrongVictim) return { phase: 'lost', reason: `${lk.wrongVictim} was not in the cycle, so aborting it freed nothing` };
      if (['T1', 'T2', 'T3'].every(done) && lk.rows.A.c === 110 && lk.rows.B.c === 90 && !lk.anom.length) return { phase: 'won', score };
      return P;
    },
    invariants(s) {
      const e = [];
      if (s.dg) {
        const d = s.dg, lv = levelsOf(d), leaves = lv[lv.length - 1];
        lv.forEach((ids, dep) => ids.forEach((id) => {
          const p = d.pages[id];
          if (p.keys.length > MAXK || !p.keys.length) e.push('page holds the wrong number of keys');
          if (p.keys.some((k, i) => i && k <= p.keys[i - 1])) e.push('keys out of order in a page');
          if (p.leaf !== (dep === lv.length - 1)) e.push('leaves at different depths');
          if (!p.leaf && p.kids.length !== p.keys.length + 1) e.push('an internal page needs one more child than keys');
        }));
        const chk = (id, lo, hi) => { const p = d.pages[id]; p.keys.forEach((k) => { if (k < lo || k >= hi) e.push(`key ${k} sits outside its separator range`); }); if (!p.leaf) p.kids.forEach((c, i) => chk(c, i ? p.keys[i - 1] : lo, i < p.keys.length ? p.keys[i] : hi)); };
        chk(d.root, -Infinity, Infinity);
        const chain = []; for (let id = leaves[0]; id >= 0 && chain.length < 99; id = d.pages[id].next) chain.push(id);
        if (str(chain) !== str(leaves)) e.push('leaf chain broken');
        const keys = [].concat(...leaves.map((x) => d.pages[x].keys)), heapKeys = rowsOf(d).map((r) => r.id).sort((a, b) => a - b);
        if (str(keys) !== str(heapKeys)) e.push('index and table disagree');
        if (d.heap.some((p) => p.length > PER || !p.length)) e.push('a table page holds the wrong number of rows');
        if (new Set(heapKeys).size !== heapKeys.length) e.push('duplicate key in the table');
      }
      if (s.lk) {
        const lk = s.lk;
        Object.keys(lk.locks).forEach((r) => {
          const L = lk.locks[r], row = lk.rows[r];
          if (L.X && !live(txOf(lk, L.X))) e.push(`X lock on ${r} held by a transaction that is not running`);
          L.S.forEach((h) => { if (!live(txOf(lk, h))) e.push(`S lock on ${r} held by a transaction that is not running`); });
          if (L.X && L.S.some((h) => h !== L.X)) e.push(`X and S locks on ${r} held together`);
          if (lk.iso === 'RC' && L.S.length) e.push('read committed kept a read lock');
          if (lk.iso === 'RU' && L.S.length) e.push('read uncommitted took a read lock');
          if (row.w && L.X !== row.w) e.push(`uncommitted write on ${r} without its X lock`);
          if (!row.w && row.v !== row.c) e.push(`${r} differs from its committed value with no writer`);
          lk.q[r].forEach((q) => { const t = txOf(lk, q.t); if (!t || t.st !== 'wait' || t.wait.r !== r) e.push('a queue holds a transaction that is not waiting for it'); });
        });
        lk.tx.forEach((t) => {
          if (t.st === 'wait' && !lk.q[t.wait.r].some((q) => q.t === t.id)) e.push(`${t.id} waits but is not queued`);
          if (t.st === 'wait' && !blockers(lk, t.wait.r, t.id, t.wait.m).length) e.push(`${t.id} waits for nothing`);
          if ((t.st === 'done' || t.st === 'aborted' || t.st === 'idle') && t.undo.length) e.push(`${t.id} keeps undo records while not running`);
        });
      }
      return e;
    },
    telemetry(p, n, a) {
      const out = [];
      if (p.dg && n.dg) {
        const ran = a.type === 'run' && n.dg.runs > p.dg.runs;
        if (n.dg.splits > p.dg.splits) out.push('btree_split_observed');
        if (n.dg.dups > p.dg.dups || (ran && n.dg.run.plan === 'scan' && n.dg.q.kind === 'name')) out.push('key_identified');
        if (ran && n.dg.run.plan === 'index' && n.dg.run.cost < n.dg.run.alt) out.push('index_scan_chosen');
      }
      if (p.lk && n.lk && p.lk.scen === n.lk.scen) {
        if (n.lk.nDirty > p.lk.nDirty) out.push('dirty_read_reproduced');
        if (n.lk.nBlocked > p.lk.nBlocked) out.push('anomaly_blocked');
        if (a.type === 'detect' && n.lk.cycle && !p.lk.cycle) out.push('wait_for_cycle_found');
        if (n.lk.nVictim > p.lk.nVictim) out.push('victim_chosen');
        if (n.lk.nRollback > p.lk.nRollback) out.push('rollback_performed');
      }
      return out;
    },
    demo: {
      win: { opts: { mode: 'challenge', level: 4 }, actions: [{ type: 'step', t: 'T3' }, { type: 'step', t: 'T1' }, { type: 'step', t: 'T2' }, { type: 'detect' }, { type: 'abort', t: 'T2' }, { type: 'step', t: 'T1' }, { type: 'step', t: 'T3' }, { type: 'retry', t: 'T2' }, { type: 'step', t: 'T2' }, { type: 'step', t: 'T2' }, { type: 'step', t: 'T2' }] },
      loss: { opts: { mode: 'challenge', level: 3 }, actions: [{ type: 'step', t: 'T1' }, { type: 'step', t: 'T1' }, { type: 'step', t: 'T2' }, { type: 'step', t: 'T2' }] },
    },
  };
  engine._ = { ISO, ISON, SCEN, L2Q, matches, pageOfRow, qText, qKey, parseQ, levelsOf, rowsOf, nRows, queryOpts, edges, cycleOf, txOf, opText, CAP, HEROES };
  if (typeof module !== 'undefined' && module.exports) { module.exports = engine; return; }

  /* ============================== view ============================== */
  const NX = root.NX, X = engine._;
  const INK = 'var(--ink)', MUTE = 'var(--mute)', LINE = 'var(--line)', SHEET = 'var(--sheet)', TINT = 'var(--tint)', RED = 'var(--red)', GOOD = 'var(--good)';
  const PAPER = '#f6eedc', STONE = '#8d98a0', STEEL = '#6f8290', SUN = '#f0b43c', DARK = '#2b2420', AMBER = '#e0a030';
  const TC = { T1: '#e07a5f', T2: '#5a7ec8', T3: '#8e6cc2' };
  const f1 = (v) => (Math.round(v * 10) / 10).toString();
  const pts = (a) => a.map((p) => f1(p[0]) + ',' + f1(p[1])).join(' ');
  const TW = (t, z = 14) => String(t).length * z * 0.6;
  const LS = (x, y, t, o = {}) => NX.label(x, y, t, { anchor: 'start', ...o });
  const rect = (x, y, w, h, fill, o = {}) => `<rect x="${f1(x)}" y="${f1(y)}" width="${f1(Math.max(0, w))}" height="${f1(Math.max(0, h))}" rx="${o.r ?? 4}" fill="${fill}"${o.stroke ? ` stroke="${o.stroke}" stroke-width="${o.sw || 2}"` : ''}${o.dash ? ` stroke-dasharray="${o.dash}"` : ''}${o.op != null ? ` opacity="${o.op}"` : ''}/>`;
  const chip = (x, y, text, o = {}) => {
    const z = o.size || 14, h = o.h || 28, w = o.w || TW(text, z) + 20, x0 = o.mid ? x - w / 2 : x;
    const fill = o.fill || SHEET, ink = o.ink || (fill[0] === '#' ? NX.onCol(fill) : INK);
    return NX.sheet(x0, y, w, h, { fill, stroke: o.stroke === undefined ? (fill[0] === '#' ? '' : LINE) : o.stroke, r: o.r ?? 6, dash: o.dash, shadow: o.shadow, sw: o.sw }) +
      NX.label(x0 + w / 2, y + h / 2 + z * 0.36, text, { size: z, fill: ink, halo: false, font: o.font, weight: o.weight });
  };
  const btn = (a, p, label, o = {}) => `<button type="button" data-a="${a}"${p ? ` data-p='${JSON.stringify(p)}'` : ''}${o.pressed != null ? ` aria-pressed="${o.pressed}"` : ''}${o.off ? ' disabled' : ''}>${NX.esc(label)}</button>`;
  /** A paper slab seen from the front, with its top and right side folded back: a disk page, a ledge. */
  function slab(x, y, w, h, fill, o = {}) {
    const dx = o.dep ?? 8, dy = dx * 0.65;
    const top = [[x, y], [x + dx, y - dy], [x + w + dx, y - dy], [x + w, y]], side = [[x + w, y], [x + w + dx, y - dy], [x + w + dx, y + h - dy], [x + w, y + h]];
    return `<g${o.attrs ? ' ' + o.attrs : ''}${o.op != null ? ` opacity="${o.op}"` : ''}>${o.shadow === false ? '' : rect(x + 3, y + 4, w + dx * 0.4, h, 'var(--shade)', { r: 2 })}<polygon points="${pts(side)}" fill="${NX.shade(fill, -0.3)}"/><polygon points="${pts(top)}" fill="${NX.shade(fill, 0.18)}"/>${rect(x, y, w, h, fill, { r: 1.5, stroke: o.stroke, sw: o.sw || 2.5, dash: o.dash })}<polyline points="${pts([[x + 1, y + h - 1], [x + 1, y + 1], [x + w - 1, y + 1]])}" fill="none" stroke="#fff" stroke-opacity=".6" stroke-width="1.2"/></g>`;
  }
  /** A kraft board with faint brickwork and a paper tab: a room of the dungeon. */
  function board(x, y, w, h, label) {
    let ln = '';
    for (let r = 1; r * 24 < h - 6; r++) ln += `M${f1(x + 6)},${f1(y + r * 24)} H${f1(x + w - 6)} `;
    for (let r = 0; r * 24 < h - 8; r++) for (let c = r % 2 ? 34 : 68; c < w - 8; c += 68) ln += `M${f1(x + c)},${f1(y + r * 24 + 3)} V${f1(Math.min(y + h - 5, y + (r + 1) * 24 - 3))} `;
    return NX.sheet(x, y, w, h, { fill: 'var(--kraft)', r: 10 }) + `<path d="${ln}" stroke="var(--kraft-d)" stroke-width="1.3" opacity=".5" fill="none"/>` + (label ? chip(x + 14, y - 12, label, { size: 13, h: 24, fill: SHEET, stroke: LINE, shadow: false }) : '');
  }
  /** Gold read counter: the order in which a plan touched this page. */
  const coin = (x, y, nums) => {
    const t = nums.length === 1 ? String(nums[0]) : nums.length === 2 ? nums.join(',') : `×${nums.length}`, w = Math.max(24, TW(t, 13) + 12);
    return `<g>${rect(x - w / 2 + 1.5, y - 10, w, 22, 'var(--shade)', { r: 11 })}${rect(x - w / 2, y - 12, w, 22, SUN, { r: 11, stroke: '#fff', sw: 1.5 })}${NX.label(x, y + 4, t, { size: 13, fill: DARK, halo: false, weight: 800 })}</g>`;
  };
  /** Padlock hung on a row: X is exclusive (writer), S is shared (reader). */
  const padlock = (x, y, m, who) => {
    const c = TC[who] || STEEL, fill = m === 'X' ? c : NX.mix(c, '#ffffff', 0.55), w = 46, h = 25;
    return `<g><path d="M${f1(x - 9)},${f1(y - h / 2 + 2)} v-7 a9,9 0 0 1 18,0 v7" fill="none" stroke="${m === 'X' ? '#3b3330' : '#8b949a'}" stroke-width="${m === 'X' ? 4.5 : 3}" stroke-linecap="round"/>${rect(x - w / 2 + 2, y - h / 2 + 3, w, h, 'var(--shade)', { r: 5 })}${rect(x - w / 2, y - h / 2, w, h, fill, { r: 5, stroke: '#fff', sw: 1.3 })}${NX.label(x, y + 5, `${m} ${who}`, { size: 13, fill: NX.onCol(fill), halo: false, weight: 800 })}</g>`;
  };

  /* ---------------- the dungeon ---------------- */
  function dungeon(ctx, s) {
    const d = s.dg, W = ctx.w, nar = ctx.narrow, pad = nar ? 12 : 22, col = ctx.color, ch = s.mode === 'challenge';
    const lv = X.levelsOf(d), LV = lv.length, leaves = lv[LV - 1], run = d.run, ins = d.ins;
    const tint = NX.mix(col, '#ffffff', 0.72), want = d.q ? X.rowsOf(d).filter((r) => X.matches(d.q, r)).map((r) => r.id) : [];
    const readAt = {}; if (run) run.reads.forEach((r, i) => { (readAt[r.t + r.id] = readAt[r.t + r.id] || []).push(i + 1); });
    const hit = run ? run.hits : [], scan = run && run.plan === 'scan', L2 = ch && s.level === 1;
    let o = '', y = 14;
    /* --- top band: the query scroll, and the key tray or the answer list --- */
    const side = d.tray.length || L2, sideW = nar ? W - 2 * pad : 236, qh = 82;
    const qw = nar ? W - 2 * pad : side ? W - 2 * pad - sideW - 26 : Math.min(W - 2 * pad, 640);
    o += NX.sheet(pad, y, qw, qh, { fill: SHEET, stroke: LINE, r: 8 });
    o += LS(pad + 14, y + 22, L2 ? `query ${d.qi + 1} of 4` : 'query', { size: 13, fill: MUTE, halo: false });
    if (d.q) o += LS(pad + 14, y + 46, 'SELECT * FROM heroes', { size: 15, font: 'm', halo: false }) + LS(pad + 14, y + 68, 'WHERE ' + X.qText(d.q), { size: 15, font: 'm', halo: false, weight: 800 });
    else o += LS(pad + 14, y + 47, nar ? 'Insert keys until a page splits.' : 'Insert keys until a full page splits.', { size: 15, halo: false }) + LS(pad + 14, y + 68, 'Then a query appears here.', { size: 13, fill: MUTE, halo: false });
    const resW = 130, resIn = !nar && qw >= 480, good = run && run.cost <= run.alt;
    if (resIn && run) {
      const rx = pad + qw - resW / 2;
      o += `<line x1="${f1(pad + qw - resW)}" y1="${y + 12}" x2="${f1(pad + qw - resW)}" y2="${y + qh - 12}" stroke="var(--line)" stroke-width="1.5"/>` +
        NX.label(rx, y + 37, String(run.cost), { size: 30, font: 'd', halo: false, weight: 600 }) + NX.label(rx, y + 55, `reads, ${scan ? 'scan' : 'index'}`, { size: 13, fill: MUTE, halo: false }) +
        NX.label(rx, y + 73, `${scan ? 'index' : 'scan'} would be ${run.alt}`, { size: 13, fill: good ? GOOD : RED, halo: false });
    }
    let top = y + qh;
    if (side) {
      const sx = nar ? pad : W - pad - sideW, sy = nar ? top + 28 : y + 12, sh = nar ? 62 : qh - 12;
      o += board(sx, sy, sideW, sh, d.tray.length ? 'keys at the door' : 'your answers');
      if (d.tray.length) {
        const full = X.nRows(d) >= X.CAP, gap = Math.min(54, (sideW - 20) / 4);
        d.tray.forEach((k, i) => {
          const cx = sx + 10 + gap / 2 + i * gap, cy = sy + sh / 2 + 2, ok = !full || X.rowsOf(d).some((r) => r.id === k);
          o += `<g${ok ? ` data-a="insert" data-p='{"k":${k}}' aria-label="Insert key ${k}"` : ''}>${NX.token(cx, cy, String(k), { r: 19, fill: ok ? STONE : '#c9c2b6', size: 15 })}</g>`;
        });
      } else {
        const cw2 = (sideW - 30) / 2, chh = nar ? 22 : 24;
        X.L2Q.forEach((q, i) => {
          const e = d.log.find((x) => x.qi === i), cx = sx + 10 + (i % 2) * (cw2 + 10), cy = sy + 7 + Math.floor(i / 2) * (chh + 4), cur = i === d.qi && !e;
          const t = e ? `${i + 1}: ${e.plan}, ${e.cost}` : `${i + 1}: ${cur ? 'now' : '…'}`;
          o += chip(cx, cy, t, { w: cw2, h: chh, size: 13, fill: e ? (e.cost <= e.alt ? NX.mix('#1f7a4a', '#ffffff', 0.78) : NX.mix('#c8202f', '#ffffff', 0.78)) : SHEET, stroke: cur ? col : e ? '' : LINE, dash: e || cur ? null : '4 4', ink: e ? DARK : INK, shadow: false, sw: 2.5 });
        });
      }
      top = Math.max(top, sy + sh);
    }
    if (run && !resIn) { o += NX.sheet(pad, top + 12, W - 2 * pad, 48, { fill: SHEET, stroke: LINE, r: 8 }) + LS(pad + 14, top + 42, `${run.cost} reads, ${scan ? 'scan' : 'index'}`, { size: 15, halo: false, weight: 800 }) + NX.label(W - pad - 14, top + 42, `${scan ? 'index' : 'scan'} would be ${run.alt}`, { anchor: 'end', size: 14, fill: good ? GOOD : RED, halo: false }); top += 60; }
    /* --- the B+ tree: paper pages on stone ledges, one ledge per level, on a kraft wall --- */
    const dep = nar ? 7 : 8, dy = dep * 0.65, ph = nar ? 34 : 38, pos = {}, bY = top + 32, treeTop = bY + 42;
    let pw, cw, treeBot;
    if (!nar) {
      const n = leaves.length, gap = dep + 18;
      cw = Math.max(18, Math.min(40, Math.floor((W - 2 * pad - 30 - (n - 1) * gap - n * (10 + dep)) / (3 * n)))); pw = 3 * cw + 10;
      const span = n * pw + (n - 1) * gap + dep, x0 = (W - span) / 2, lvGap = 92;
      leaves.forEach((id, i) => { pos[id] = { x: x0 + i * (pw + gap), y: treeTop + (LV - 1) * lvGap }; });
      for (let k = LV - 2; k >= 0; k--) lv[k].forEach((id) => { const p = d.pages[id], a = pos[p.kids[0]], b = pos[p.kids[p.kids.length - 1]]; pos[id] = { x: (a.x + b.x) / 2, y: treeTop + k * lvGap }; });
      treeBot = treeTop + (LV - 1) * lvGap + ph;
    } else {
      const gx = 18, gy = 16;
      pw = Math.min(3 * 30 + 10, Math.floor((W - 2 * pad - 20 - (LV - 1) * gx - LV * dep) / LV)); cw = (pw - 10) / 3;
      leaves.forEach((id, i) => { pos[id] = { x: pad + 10 + (LV - 1) * (pw + dep + gx), y: treeTop + i * (ph + gy) }; });
      for (let k = LV - 2; k >= 0; k--) lv[k].forEach((id) => { const p = d.pages[id], a = pos[p.kids[0]], b = pos[p.kids[p.kids.length - 1]]; pos[id] = { x: pad + 10 + k * (pw + dep + gx), y: (a.y + b.y) / 2 }; });
      treeBot = treeTop + leaves.length * (ph + gy) - gy;
    }
    o += board(pad, bY, W - 2 * pad, treeBot + 24 - bY, nar ? `index · ${LV} level${LV > 1 ? 's' : ''}` : `index · a B+ tree, ${LV} level${LV > 1 ? 's' : ''} · each page holds up to 3 keys`);
    const kz = cw >= 30 ? 16 : cw >= 24 ? 15 : 13;
    let tree = '';
    if (!nar) lv.forEach((ids) => { const xs = ids.map((id) => pos[id].x), yy = pos[ids[0]].y + ph + 3; tree += slab(Math.min(...xs) - 12, yy, Math.max(...xs) - Math.min(...xs) + pw + 24, 7, STONE, { dep: 6, shadow: false }); });
    const onPath = (id) => !!readAt['i' + id] && !scan;
    lv.forEach((ids) => ids.forEach((id) => {
      const p = d.pages[id]; if (p.leaf) return;
      const a = pos[id];
      p.kids.forEach((c, i) => {
        const b = pos[c], hot = onPath(id) && onPath(c);
        const x1 = nar ? a.x + pw : a.x + 5 + i * cw, y1 = nar ? a.y + ph / 2 : a.y + ph, x2 = nar ? b.x : b.x + pw / 2, y2 = nar ? b.y + ph / 2 : b.y - dy;
        tree += `<path d="M${f1(x1)},${f1(y1)} C${nar ? `${f1(x1 + 12)},${f1(y1)} ${f1(x2 - 12)},${f1(y2)}` : `${f1(x1)},${f1(y1 + 26)} ${f1(x2)},${f1(y2 - 26)}`} ${f1(x2)},${f1(y2)}" fill="none" stroke="${hot ? col : 'var(--thread)'}" stroke-width="${hot ? 4 : 1.8}" stroke-linecap="round"${hot ? '' : ' opacity=".7"'}/>`;
        if (!nar) tree += `<circle cx="${f1(x1)}" cy="${f1(y1)}" r="3" fill="${hot ? col : 'var(--thread)'}"/>`;
      });
    }));
    leaves.forEach((id, i) => {
      if (!i) return;
      const a = pos[leaves[i - 1]], b = pos[id];
      tree += nar ? NX.arrow(a.x + pw - 14, a.y + ph + 2, b.x + pw - 14, b.y - dy - 1, { head: 6, width: 1.6, color: MUTE }) : NX.arrow(a.x + pw + dep + 2, a.y + ph / 2 - dy / 2, b.x - 2, b.y + ph / 2 - dy / 2, { head: 6, width: 1.6, color: MUTE });
    });
    lv.forEach((ids) => ids.forEach((id) => {
      const p = d.pages[id], a = pos[id], path = onPath(id), isNew = ins && !ins.dup && ins.made.includes(id), isDup = ins && ins.dup && ins.path.includes(id);
      tree += slab(a.x, a.y, pw, ph, path ? tint : PAPER, { dep, stroke: path ? col : isNew ? SUN : isDup ? 'var(--red)' : null, sw: 3, dash: isDup ? '5 4' : null });
      for (let j = 0; j < 3; j++) {
        const k = p.keys[j], cx = a.x + 5 + j * cw;
        if (k == null) { tree += rect(cx + 2, a.y + 6, cw - 4, ph - 12, 'none', { stroke: '#c9bba0', dash: '3 3', sw: 1.2 }); continue; }
        const isHit = p.leaf && hit.includes(k) && !scan, isWant = p.leaf && want.includes(k), isUp = ins && !ins.dup && !p.leaf && ins.ups.includes(k) && ins.made.concat(ins.path).includes(id), isIns = ins && p.leaf && ins.k === k;
        if (isHit) tree += rect(cx + 1, a.y + 5, cw - 2, ph - 10, col, { r: 3 });
        else if (isUp) tree += rect(cx + 1, a.y + 5, cw - 2, ph - 10, SUN, { r: 3 });
        else if (isWant) tree += rect(cx + 1, a.y + 5, cw - 2, ph - 10, NX.mix(col, '#ffffff', 0.5), { r: 3 });
        if (isIns) tree += rect(cx + 1, a.y + 5, cw - 2, ph - 10, 'none', { r: 3, stroke: ins.dup ? 'var(--red)' : col, sw: 2.2 });
        tree += NX.label(cx + cw / 2, a.y + ph / 2 + kz * 0.36, String(k), { size: kz, halo: false, fill: isHit ? NX.onCol(col) : DARK, weight: 800 });
      }
      if (path) tree += coin(a.x + 4, a.y - dy - 2, readAt['i' + id]);
    }));
    o += scan ? `<g opacity=".4">${tree}</g>` : tree;
    /* --- the table: heap pages in arrival order --- */
    const hn = d.heap.length, hg = nar ? 12 : 18, hw = nar ? Math.floor((W - 2 * pad - 24 - 2 * hg - 3 * dep) / 3) : 100, hh = 52;
    const cols = Math.max(1, Math.floor((W - 2 * pad - 24 + hg) / (hw + dep + hg))), hrows = Math.ceil(hn / cols);
    const hbY = treeBot + 24 + 38, hy0 = hbY + 34, hpos = [];
    d.heap.forEach((_, i) => { const r = Math.floor(i / cols), inRow = Math.min(cols, hn - r * cols), span = inRow * (hw + dep) + (inRow - 1) * hg; hpos.push({ x: (W - span) / 2 + (i % cols) * (hw + dep + hg), y: hy0 + r * (hh + 28) }); });
    const tblBot = hy0 + hrows * (hh + 28) - 28 + hh;
    o += board(pad, hbY, W - 2 * pad, tblBot + 20 - hbY, nar ? 'table · 2 rows a page' : 'table · rows stored in arrival order, 2 to a page');
    if (run && !scan && !nar) run.fetch.forEach((f) => {
      const a = pos[f.leaf], j = d.pages[f.leaf].keys.indexOf(f.k), b = hpos[f.hp]; if (!a || !b || j < 0) return;
      const x1 = a.x + 5 + j * cw + cw / 2, y1 = a.y + ph - 3, x2 = b.x + hw / 2, y2 = b.y - dy;
      o += `<path d="M${f1(x1)},${f1(y1)} C${f1(x1)},${f1(y1 + 40)} ${f1(x2)},${f1(y2 - 40)} ${f1(x2)},${f1(y2)}" fill="none" stroke="${col}" stroke-width="2" opacity=".75"/>`;
    });
    if (scan) d.heap.forEach((_, i) => { if (!i) return; const a = hpos[i - 1], b = hpos[i]; if (a.y === b.y) o += NX.arrow(a.x + hw + dep + 1, a.y + hh / 2, b.x - 2, b.y + hh / 2, { head: 6, width: 2, color: col, dash: '4 3' }); });
    d.heap.forEach((pg, i) => {
      const b = hpos[i], reads = readAt['h' + i];
      o += slab(b.x, b.y, hw, hh, PAPER, { dep, stroke: reads ? col : null, sw: 3 });
      pg.forEach((r, j) => {
        const ry = b.y + 6 + j * 21, isHit = hit.includes(r.id), isWant = want.includes(r.id);
        if (isHit) o += rect(b.x + 4, ry, hw - 8, 19, col, { r: 3 }); else if (isWant) o += rect(b.x + 4, ry, hw - 8, 19, NX.mix(col, '#ffffff', 0.5), { r: 3 });
        const ink = isHit ? NX.onCol(col) : DARK;
        o += LS(b.x + 9, ry + 15, String(r.id), { size: 13, halo: false, fill: ink, weight: 800 }) + NX.label(b.x + hw - 8, ry + 15, r.nm, { anchor: 'end', size: 13, halo: false, fill: ink, weight: 600 });
      });
      if (reads) o += coin(b.x + 4, b.y - dy - 2, reads);
    });
    let h = tblBot + 50;
    if (!nar) {
      const items = [[SUN, 'split: new page or separator'], [NX.mix(col, '#ffffff', 0.5), 'matches the query'], [col, 'found by the plan'], [SUN, 'page read, in order', true]];
      let lx = pad + 4;
      items.forEach(([c, t, round]) => { const w = TW(t, 13) + 34; if (lx + w > W - pad) return; o += (round ? coin(lx + 10, h + 2, ['1']) : rect(lx, h - 7, 20, 16, c, { r: 3 })) + LS(lx + 26, h + 6, t, { size: 13, fill: MUTE }); lx += w + 12; });
      h += 22;
    }
    /* --- controls, say, stats --- */
    let controls = '';
    if (s.mode === 'sandbox') controls += roomCtl(s);
    if (d.tray.length) controls += `<h4>Insert a key</h4>` + d.tray.map((k) => btn('insert', { k }, `Insert ${k}`, { off: X.nRows(d) >= X.CAP && !X.rowsOf(d).some((r) => r.id === k) })).join('');
    if (s.mode === 'sandbox') controls += `<h4>Query</h4><select data-a="query" aria-label="Query">${X.queryOpts(d).map((v) => { const q = X.parseQ(v); return `<option value="${v}"${d.q && X.qKey(d.q) === v ? ' selected' : ''}>${NX.esc(X.qText(q))}</option>`; }).join('')}</select>`;
    controls += `<h4>Plan</h4>` + btn('run', { plan: 'index' }, 'Use the index', { off: !d.q || (ch && !!run) }) + btn('run', { plan: 'scan' }, 'Scan the whole table', { off: !d.q || (ch && !!run) });
    if (L2) controls += btn('next', null, 'Next query', { off: !run || d.qi >= X.L2Q.length - 1 });
    const hint = s.mode === 'sandbox' ? 'Click a key at the door to insert it, or pick a query and a plan. An index page holds 3 keys; a table page holds 2 rows.'
      : s.level === 0 ? 'Click a key at the door to insert it. A page holds at most 3 keys: watch what a fourth one does.'
        : 'The index reads one page per tree level, then one table page for each matching row. A scan reads every table page once. Count the matches, then choose.';
    const stats = [{ label: 'page reads', value: run ? run.cost : '–' }, { label: 'tree levels', value: LV }, { label: 'table pages', value: hn }, L2 ? { label: 'queries answered', value: `${d.log.length} / 4` } : { label: 'splits', value: d.splits }];
    return { svg: o, h, controls, say: d.msg || hint, stats };
  }

  /* ---------------- the locksmith ---------------- */
  function locks(ctx, s) {
    const lk = s.lk, W = ctx.w, nar = ctx.narrow, pad = nar ? 12 : 22, col = ctx.color;
    const rows = Object.keys(lk.rows), E = X.edges(lk), cyc = X.cycleOf(lk), found = lk.cycle;
    let o = '';
    /* --- the vault: one strongbox per row, padlocks on the front, the queue on the floor --- */
    const vw = nar ? W : Math.round(W * 0.55), nr = rows.length, gwI = nr === 2 ? 7.0 : 3.8, gdI = 3.6;
    const I = NX.isoFit(vw, gwI, gdI, 2.0, 18, nr === 1 ? 52 : 42), vOff = vw < 340 ? 66 : 40, vh = I.h + vOff;
    o += `<g transform="translate(0,${vOff})">`;
    o += I.tile(0, 0, gwI, gdI, NX.shade('#b8a98c', 0), { stroke: '#fff', sw: 1 }) + I.tile(0.12, 0.12, gwI - 0.24, gdI - 0.24, '#a89878');
    for (let gx = 1; gx < gwI; gx += 1) o += I.link([gx, 0.12, 0], [gx, gdI - 0.12, 0], { color: '#97876a', width: 1 });
    for (let gy = 1; gy < gdI; gy += 1) o += I.link([0.12, gy, 0], [gwI - 0.12, gy, 0], { color: '#97876a', width: 1 });
    rows.forEach((r, i) => {
      const bx = 0.45 + i * 3.6, by = 0.35, bw = 2.2, bd = 1.25, bh = 1.15, row = lk.rows[r], L = lk.locks[r];
      o += I.block(bx, by, 0, bw, bd, bh, STEEL, { label: vw < 340 && nr > 1 ? r : `row ${r}`, size: 15 });
      const held = (L.X ? [['X', L.X]] : []).concat(L.S.map((h) => ['S', h])), fc = I.P(bx + bw / 2, by + bd, bh * 0.5);
      held.forEach(([m, who], j) => { o += padlock(fc[0] - (held.length - 1) * 26 + j * 52, fc[1] + 4, m, who); });
      if (!held.length) o += NX.label(fc[0], fc[1] + 9, 'unlocked', { size: 13, fill: '#ffffff', halo: false, weight: 700 });
      const tp = I.P(bx + bw / 2, by + bd / 2, bh);
      o += chip(tp[0] - (row.w ? 52 : 0), tp[1] - 62, `${r} = ${row.c}`, { mid: true, w: 84, h: 32, size: 16, fill: PAPER, ink: DARK, weight: 800 });
      if (row.w) o += chip(tp[0] + 52, tp[1] - 62, `${row.v}`, { mid: true, w: 60, h: 32, size: 16, fill: NX.mix(TC[row.w], '#ffffff', 0.7), stroke: TC[row.w], dash: '5 4', ink: DARK, weight: 800 }) + NX.label(Math.min(tp[0] + 58, vw - 6 - `${row.w}, uncommitted`.length * 13 * 0.3), tp[1] - 70, `${row.w}, uncommitted`, { size: 13, fill: INK, weight: 800 }) + NX.label(tp[0] - 56, tp[1] - 70, 'committed', { size: 13, fill: INK, weight: 800 });
      lk.q[r].forEach((e, j) => { o += I.token(bx + 0.5 + j * 0.9, by + bd + 1.45, 0.4, TC[e.t], { label: e.t, r: Math.max(14, I.s * 0.34) }); });
      if (lk.q[r].length) { const qp = I.P(bx + 0.5 + (lk.q[r].length - 1) * 0.9, by + bd + 1.45, 0.4); o += LS(qp[0] + Math.max(14, I.s * 0.34) + 8, qp[1] + 5, lk.q[r].length > 1 ? 'waiting, in order' : 'waiting', { size: 13, fill: INK }); }
    });
    o += '</g>' + chip(pad - 4, 12, `isolation: ${X.ISON[lk.iso]}`, { size: 14, fill: SHEET, stroke: col, sw: 2 });
    /* --- the wait-for graph --- */
    const gx0 = nar ? pad : vw + 6, gy0 = nar ? vh + 10 : 18, gwd = nar ? W - 2 * pad : W - pad - gx0, ght = nar ? (lk.tx.length === 3 ? 276 : 208) : vh - 34;
    const red = !!found;
    o += NX.sheet(gx0, gy0, gwd, ght, { fill: SHEET, stroke: red ? 'var(--red)' : LINE, r: 10 });
    o += LS(gx0 + 14, gy0 + 24, 'wait-for graph', { size: 15, font: 'd', halo: false }) + NX.label(gx0 + gwd - 14, gy0 + 24, nar ? 'arrow = waits for' : 'arrow: waits for', { anchor: 'end', size: 13, fill: MUTE, halo: false });
    const nodes = {}, n3 = lk.tx.length === 3, ya = gy0 + 76, yb = gy0 + ght - (n3 ? 112 : 80);
    lk.tx.forEach((t, i) => { nodes[t.id] = n3 ? [gx0 + gwd * [0.24, 0.76, 0.5][i], [ya, ya, yb][i]] : [gx0 + gwd * [0.26, 0.74][i], (ya + yb) / 2]; });
    const pair = (a, b) => E.some((e) => e.a === b && e.b === a);
    E.forEach((e) => {
      const p = nodes[e.a], q = nodes[e.b], dx = q[0] - p[0], dyy = q[1] - p[1], L = Math.hypot(dx, dyy) || 1, ux = dx / L, uy = dyy / L, r0 = 27;
      const inC = red && found.includes(e.a) && found.includes(e.b), c = inC ? 'var(--red)' : INK, bend = pair(e.a, e.b) ? 26 : 0;
      o += NX.arrow(p[0] + ux * r0, p[1] + uy * r0, q[0] - ux * (r0 + 3), q[1] - uy * (r0 + 3), { color: c, width: inC ? 3.5 : 2.5, curve: bend });
      const mx = (p[0] + q[0]) / 2 - uy * bend * 0.55, my = (p[1] + q[1]) / 2 + ux * bend * 0.55;
      o += chip(mx, my - 12, e.r, { mid: true, w: 30, h: 24, size: 13, fill: inC ? NX.mix('#c8202f', '#ffffff', 0.8) : TINT, stroke: '', ink: inC ? '#8e1520' : INK, shadow: false });
    });
    lk.tx.forEach((t) => {
      const [cx, cy] = nodes[t.id], canKill = !!cyc && live(t);
      const st = t.st === 'done' ? 'committed' : t.st === 'aborted' ? 'aborted' : t.st === 'wait' ? `waits for ${t.wait.r}` : t.st === 'idle' ? (t.att > 1 ? 'ready to retry' : 'not started') : 'running';
      let g = '';
      if (t.st === 'wait') g += `<circle cx="${f1(cx)}" cy="${f1(cy)}" r="27" fill="none" stroke="${AMBER}" stroke-width="2.5" stroke-dasharray="5 4"/>`;
      g += NX.token(cx, cy, t.id, { r: 22, fill: TC[t.id], size: 15, op: t.st === 'idle' || t.st === 'aborted' ? 0.55 : null });
      if (t.st === 'done') g += NX.tick(cx + 20, cy - 18, 0.55); if (t.st === 'aborted') g += NX.crack(cx, cy, 0.55);
      g += NX.label(cx, cy + 43, st, { size: 13, fill: t.st === 'wait' ? INK : MUTE, weight: 700 });
      o += canKill ? `<g data-a="abort" data-p='{"t":"${t.id}"}' aria-label="Abort ${t.id} as the deadlock victim">${g}</g>` : g;
    });
    if (!E.length) o += NX.label(gx0 + gwd / 2, gy0 + ght - 34, 'nobody is waiting', { size: 14, fill: INK, weight: 800 }) + NX.label(gx0 + gwd / 2, gy0 + ght - 14, gwd < 430 ? 'T1 → T2: T1 waits for T2\'s lock' : 'an arrow T1 → T2 means T1 waits for a lock T2 holds', { size: 13, fill: MUTE });
    else if (red) o += NX.label(gx0 + gwd / 2, gy0 + ght - 14, `deadlock: ${found.concat(found[0]).join(' → ')}`, { size: 14, fill: 'var(--red)', weight: 800 });
    else if (cyc) o += NX.label(gx0 + gwd / 2, gy0 + ght - 14, 'nobody can move', { size: 14, fill: INK, weight: 800 });
    /* --- the schedule. Wide: one lane per transaction, time runs right. Narrow: one column each, time runs down --- */
    const ty = nar ? gy0 + ght + 22 : vh + 22, nt = lk.tx.length;
    const cell = (e, x, y, w, compact) => {
      const tc = TC[e.t], bad = !!e.an;
      if (compact && bad) {
        const one = `${e.a} ${e.b}`, fits = TW(one, 13) <= w - 10;
        return NX.sheet(x, y, w, 40, { fill: NX.mix('#c8202f', '#ffffff', 0.82), stroke: 'var(--red)', sw: 3, r: 6 }) + NX.label(x + w / 2, y + 17, fits ? one : e.a, { size: 13, fill: DARK, halo: false, weight: 800 }) + NX.label(x + w / 2, y + 34, e.an, { size: 13, fill: '#9e1824', halo: false, weight: 800 });
      }
      const fill = e.k === 'wait' ? NX.mix(AMBER, '#ffffff', 0.75) : e.k === 'c' ? NX.mix('#1f7a4a', '#ffffff', 0.78) : e.k === 'a' ? NX.mix('#c8202f', '#ffffff', 0.78) : NX.mix(tc, '#ffffff', e.k === 'r' ? 0.72 : 0.5);
      return NX.sheet(x, y, w, 40, { fill, stroke: bad ? 'var(--red)' : e.k === 'wait' ? AMBER : '', sw: bad ? 3 : 2, dash: e.k === 'wait' ? '4 3' : null, r: 6, shadow: e.k !== 'wait' }) +
        NX.label(x + w / 2, y + 17, e.a, { size: 13, fill: DARK, halo: false, weight: 800 }) + (e.b ? NX.label(x + w / 2, y + 34, e.b, { size: 13, fill: DARK, halo: false, weight: 600 }) : '') +
        (bad ? NX.label(x + w / 2, y + 56, e.an, { size: 13, fill: 'var(--red)', weight: 800 }) : '');
    };
    const next = (t, x, y, w) => {
      const op = t.ops[t.pc], tc = TC[t.id];
      if (!((t.st === 'idle' || t.st === 'active') && op)) {
        const lab = t.st === 'done' ? 'committed' : t.st === 'aborted' ? 'aborted' : t.st === 'wait' ? `waiting for ${t.wait.r}` : '';
        return NX.label(x + w / 2, y + 25, lab, { size: 13, fill: t.st === 'done' ? GOOD : t.st === 'aborted' ? 'var(--red)' : INK, weight: 800 });
      }
      const lab = X.opText(op), two = op.o !== 'c' && TW(lab, 13) > w - 14, sp = lab.split(' '), l1 = two ? sp.slice(0, 2).join(' ') : lab, l2 = two ? sp.slice(2).join(' ') : '';
      return `<g data-a="step" data-p='{"t":"${t.id}"}' aria-label="Run ${t.id}'s next step: ${NX.esc(lab)}">${NX.sheet(x, y, w, 40, { fill: NX.mix(tc, '#ffffff', 0.85), stroke: tc, sw: 2.5, r: 8 })}${l2 ? NX.label(x + w / 2, y + 17, l1, { size: 13, fill: DARK, halo: false, weight: 800 }) + NX.label(x + w / 2, y + 34, l2, { size: 13, fill: DARK, halo: false, weight: 800 }) : NX.label(x + w / 2, y + 25, l1, { size: 13, fill: DARK, halo: false, weight: 800 })}</g>`;
    };
    let th;
    if (!nar) {
      const laneH = 66, lw = W >= 960 ? 170 : 58, nw = 136, area = W - 2 * pad - lw - nw - 16;
      const cwd = Math.max(74, Math.min(96, area / Math.max(1, lk.clock))), ncol = Math.max(1, Math.floor(area / cwd)), c0 = Math.max(0, lk.clock - ncol), ex = pad + lw;
      th = 34 + nt * laneH;
      o += NX.sheet(pad, ty, W - 2 * pad, th, { fill: SHEET, stroke: LINE, r: 10 });
      o += LS(pad + 14, ty + 23, lw > 100 ? `schedule · round ${lk.round}` : `round ${lk.round}`, { size: 14, font: 'd', halo: false });
      for (let c = 0; c < ncol; c++) { const x = ex + c * cwd; if (c0 + c < lk.clock) o += NX.label(x + cwd / 2, ty + 23, `t${c0 + c + 1}`, { size: 13, fill: MUTE, halo: false }); if (c) o += `<line x1="${f1(x)}" y1="${ty + 32}" x2="${f1(x)}" y2="${ty + th - 6}" stroke="var(--line)" stroke-width="1" stroke-dasharray="2 4"/>`; }
      o += `<line x1="${f1(W - pad - nw - 4)}" y1="${ty + 10}" x2="${f1(W - pad - nw - 4)}" y2="${ty + th - 10}" stroke="var(--line)" stroke-width="1.5"/>` + NX.label(W - pad - nw / 2 - 2, ty + 23, 'next step', { size: 13, fill: MUTE, halo: false });
      lk.tx.forEach((t, li) => {
        const ly = ty + 34 + li * laneH;
        o += NX.token(pad + 22, ly + 22, t.id, { r: 17, fill: TC[t.id], size: 14 });
        if (lw > 100) NX.wrap(t.what, 15).slice(0, 2).forEach((ln, k) => { o += LS(pad + 46, ly + 18 + k * 17, ln, { size: 13, fill: MUTE, halo: false }); });
        lk.ev.filter((e) => e.t === t.id && e.c >= c0).forEach((e) => {
          const x = ex + (e.c - c0) * cwd + 3;
          if (e.g) { const wv = lk.ev.filter((v) => v.t === t.id && v.k === 'wait' && v.c < e.c).pop(); if (wv && wv.c >= c0 && e.c - wv.c > 1) o += `<line x1="${f1(ex + (wv.c - c0) * cwd + cwd - 3)}" y1="${ly + 22}" x2="${f1(x)}" y2="${ly + 22}" stroke="${AMBER}" stroke-width="2.5" stroke-dasharray="5 4"/>`; }
          o += cell(e, x, ly + 2, cwd - 6);
        });
        o += next(t, W - pad - nw + 4, ly + 2, nw - 12);
      });
    } else {
      /* fixed height (a window of the last ROWS steps), so the stage never changes size while the round plays */
      const ROWS = 7, tcw = 34, colW = (W - 2 * pad - tcw - 12) / nt, evs = lk.ev.slice(-ROWS), hidden = lk.ev.length - evs.length, rh = () => 46, cx = (i) => pad + tcw + 6 + i * colW;
      const bodyY = ty + 94, bodyH = ROWS * 46;
      th = bodyY - ty + bodyH + 62;
      o += NX.sheet(pad, ty, W - 2 * pad, th, { fill: SHEET, stroke: LINE, r: 10 }) + LS(pad + 14, ty + 23, `schedule · round ${lk.round}`, { size: 14, font: 'd', halo: false });
      lk.tx.forEach((t, i) => { o += NX.token(cx(i) + colW / 2, ty + 50, t.id, { r: 15, fill: TC[t.id], size: 13 }); });
      o += LS(pad + 14, ty + 86, hidden ? `${hidden} earlier step${hidden > 1 ? 's' : ''} not shown` : lk.ev.length ? 'time runs down' : 'no steps yet: tap a next step below', { size: 13, fill: MUTE, halo: false });
      let yy = bodyY; const at = {};
      evs.forEach((e) => { at[e.c] = yy; yy += rh(e); });
      evs.forEach((e) => {
        const i = lk.tx.findIndex((t) => t.id === e.t), y0 = at[e.c];
        o += LS(pad + 8, y0 + 26, `t${e.c + 1}`, { size: 13, fill: MUTE, halo: false });
        if (e.g) { const wv = lk.ev.filter((v) => v.t === e.t && v.k === 'wait' && v.c < e.c).pop(); if (wv && at[wv.c] != null && e.c - wv.c > 1) o += `<line x1="${f1(cx(i) + colW / 2)}" y1="${f1(at[wv.c] + 42)}" x2="${f1(cx(i) + colW / 2)}" y2="${f1(y0)}" stroke="${AMBER}" stroke-width="2.5" stroke-dasharray="5 4"/>`; }
        o += cell(e, cx(i) + 3, y0 + 2, colW - 6, true);
      });
      yy = bodyY + bodyH;
      o += `<line x1="${pad + 10}" y1="${f1(yy + 4)}" x2="${W - pad - 10}" y2="${f1(yy + 4)}" stroke="var(--line)" stroke-width="1.5"/>` + LS(pad + 8, yy + 36, 'next', { size: 13, fill: MUTE, halo: false });
      lk.tx.forEach((t, i) => { o += next(t, cx(i) + 3, yy + 12, colW - 6); });
    }
    const h = ty + th + 16;
    /* --- controls, say, stats --- */
    let controls = s.mode === 'sandbox' ? roomCtl(s) : '';
    if (s.mode === 'sandbox') controls += `<h4>Scenario</h4><select data-a="scen" aria-label="Scenario">${Object.keys(X.SCEN).map((k) => `<option value="${k}"${k === lk.scen ? ' selected' : ''}>${NX.esc(X.SCEN[k].name)}</option>`).join('')}</select>` + (X.SCEN[lk.scen].tx.some((t) => t.alt) ? btn('order', null, 'T2 locks A first', { pressed: lk.order === 'AB' }) : '');
    controls += `<h4>Isolation level</h4><select data-a="iso" aria-label="Isolation level">${X.ISO.map((v) => `<option value="${v}"${v === lk.iso ? ' selected' : ''}>${X.ISON[v]}</option>`).join('')}</select>` + btn('restart', null, 'Restart the round');
    controls += `<h4>Next step</h4>` + lk.tx.map((t) => { const op = t.ops[t.pc], can = (t.st === 'idle' || t.st === 'active') && op; return btn('step', { t: t.id }, can ? `${t.id}: ${X.opText(op)}` : `${t.id}: ${t.st === 'wait' ? 'waiting' : t.st === 'done' ? 'committed' : 'aborted'}`, { off: !can }); }).join('');
    controls += `<h4>Deadlocks and rollback</h4>` + btn('detect', null, 'Find the cycle', { off: !lk.tx.some((t) => t.st === 'wait') }) + lk.tx.map((t) => (t.st === 'aborted' ? btn('retry', { t: t.id }, `Retry ${t.id}`) : btn('abort', { t: t.id }, `Abort ${t.id}`, { off: !live(t) }))).join('');
    const lv = s.mode === 'challenge' ? s.level : -1;
    const hint = lv === 2 ? (lk.dirtySeen && lk.iso === 'RU' ? 'Dirty read reproduced. Now raise the isolation level: the round restarts, and you can replay the same order.' : 'At read uncommitted, reads take no locks. Run T1\'s first update, then let T2 read A.')
      : 'Click a transaction\'s next step, in any order you like. The isolation level decides who must wait.';
    const anomalies = lk.anom.length;
    const stats = rows.map((r) => ({ label: `${r} committed`, value: lk.rows[r].c })).concat([{ label: 'round', value: lk.round }, { label: 'anomalies this round', value: anomalies }]);
    let say = lk.msg || hint;
    const done = lk.tx.every((t) => t.st === 'done');
    if (done && s.mode === 'challenge' && engine.status(s).phase === 'playing') {
      if (lv === 2) say += lk.iso === 'RU' ? ' Dirty read reproduced. Now raise the isolation level and replay the same order.' : !lk.dirtySeen ? ' First reproduce the dirty read at read uncommitted.' : lk.anom.length ? ' Something slipped through: restart the round.' : ' Both committed, but nothing was blocked: replay the order where T2 reads A after T1\'s first update.';
      if (lv === 3) say += lk.anom.length ? ' A dirty read slipped in, so this round does not count: restart it.' : ' Both landed, but only because of how you ordered or aborted them. Pick a level whose locks block the stale write by themselves.';
      if (lv === 4) say += ' An anomaly happened this round, so it does not count: raise the isolation level or restart.';
    }
    return { svg: o, h, controls, say, stats };
  }
  const roomCtl = (s) => `<h4>Room</h4>` + btn('room', { value: 'dungeon' }, 'Dungeon: the index', { pressed: s.room === 'dungeon' }) + btn('room', { value: 'locks' }, 'Locksmith: transactions', { pressed: s.room === 'locks' });

  NX.registerSim({
    id: ID, title: 'Query Dungeon & Locksmith', engine,
    howto: {
      tap: 'In the dungeon, tap "Insert" buttons to add keys, then pick a plan: use the index or scan the whole table. In the locksmith, tap each transaction\'s next step and watch who waits for whose lock.',
      win: 'Do what the goal says with the fewest page reads, or with every transaction committed and the totals right.',
      levels: [
        { tap: 'Tap "Insert" until a page splits (watch the tree grow a level), then tap "Use the index" to find the row.', win: 'A split must have happened and the search must take at most 3 page reads.' },
        { tap: 'For each query, choose "Use the index" or "Scan the whole table".', win: 'Pick the cheaper plan for all four queries.' },
        { tap: 'Step the transfer and the audit (T1, T2 buttons), then change the isolation level and restart.', win: 'Show the dirty read once, then block it so the audit totals 200.' },
        { tap: 'Pick an isolation level, then step both tellers.', win: 'Both deposits land and A ends at 150.' },
        { tap: 'Step the three transactions until they wait on each other, tap "Find the cycle", abort one and retry it.', win: 'All three commit with A at 110 and B at 90.' },
      ],
      terms: [['page', 'one block of the index or table read from disk'], ['B+ tree', 'an index whose pages split as they fill, keeping every search a few reads deep'], ['isolation level', 'how much one transaction may see of another\'s unfinished work'], ['deadlock', 'two transactions each waiting for a lock the other holds']],
    },
    sandbox: 'Two rooms. In the dungeon, grow a B+ tree index and race it against a full table scan. In the locksmith, run transactions under an isolation level and watch the locks.',
    view: { render: (ctx, s) => (s.room === 'dungeon' ? dungeon(ctx, s) : locks(ctx, s)) },
  });
})(typeof window !== 'undefined' ? window : globalThis);

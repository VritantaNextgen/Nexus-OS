/* Algorithm Lab, database group: B+ tree insert and range scan, extendible hashing, nested-loop,
   sort-merge and hash joins, external merge sort, relational algebra, attribute closure, candidate
   keys, minimal cover, BCNF decomposition, lossless-join chase and 3NF synthesis.
   Contract: docs/ALGO_BRIEF.md. Every convention used here is written in docs/algo_specs/db.md. */
(function () {
  'use strict';
  const A = (typeof window !== 'undefined' ? window : globalThis).NXALGO;
  const { H } = A;

  /* ---------- shared helpers ---------- */
  const noop = () => {};
  const cmpStr = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
  const cmpArr = (a, b) => {
    const n = Math.min(a.length, b.length);
    for (let i = 0; i < n; i++) { const c = cmpStr(a[i], b[i]); if (c) return c; }
    return a.length - b.length;
  };
  const numAsc = (a, b) => a - b;
  const sortedSet = (xs) => [...new Set(xs)].sort(cmpStr);
  const ATTR = /^[A-Za-z][A-Za-z0-9_]*$/;

  function attrList(s) {
    const w = String(s == null ? '' : s).split(/[\s,]+/).filter(Boolean);
    w.forEach((a) => { if (!ATTR.test(a)) throw new Error(`"${a}" is not an attribute name`); });
    return [...new Set(w)];
  }
  function parseFDs(text) {
    return String(text == null ? '' : text).split(';').map((s) => s.trim()).filter(Boolean).map((s) => {
      const p = s.split('->');
      if (p.length !== 2) throw new Error('write each dependency as "A B -> C"');
      const lhs = attrList(p[0]), rhs = attrList(p[1]);
      if (!lhs.length || !rhs.length) throw new Error('each side of a dependency needs an attribute');
      return { lhs, rhs };
    });
  }
  const fdTxt = (f) => `${f.lhs.join(' ')} -> ${f.rhs.join(' ')}`;
  function closureOf(X, fds) {
    const c = new Set(X);
    let changed = true;
    while (changed) {
      changed = false;
      for (const f of fds) {
        if (f.lhs.every((a) => c.has(a)) && f.rhs.some((a) => !c.has(a))) { f.rhs.forEach((a) => c.add(a)); changed = true; }
      }
    }
    return c;
  }
  function combos(xs, k) {
    const out = [], cur = [];
    (function rec(start) {
      if (cur.length === k) { out.push(cur.slice()); return; }
      for (let i = start; i < xs.length; i++) { cur.push(xs[i]); rec(i + 1); cur.pop(); }
    })(0);
    return out;
  }
  // candidate keys: minimal superkeys, ordered by size, then by the joined string
  function keysOf(U, F) {
    const sortedU = sortedSet(U), keys = [];
    const sup = (S) => { const c = closureOf(S, F); return U.every((a) => c.has(a)); };
    for (let s = 1; s <= sortedU.length; s++) {
      for (const S of combos(sortedU, s)) {
        if (sup(S) && S.every((a) => !sup(S.filter((x) => x !== a)))) keys.push(S);
      }
    }
    return keys.sort((a, b) => a.length - b.length || cmpStr(a.join(' '), b.join(' ')));
  }
  const dedupeRows = (rows) => {
    const seen = new Set();
    return rows.filter((r) => { const k = JSON.stringify(r); if (seen.has(k)) return false; seen.add(k); return true; });
  };
  const canonRows = (rows) => dedupeRows(rows).sort(cmpArr);
  const fmtRow = (row) => row.join(', ');
  const fmtKey = (k) => (k.length ? k.join(', ') : '(no shared columns)');
  const rowHl = (i, n, kind) => { const hl = {}; for (let c = 0; c < n; c++) hl[`${i},${c}`] = kind; return hl; };

  /* ---------- relations: text tables and natural join ---------- */
  // "id, name; 1, Ana; 2, Ben": first row is the header, rows are separated by ';', values by ','
  function parseTable(text) {
    const parts = String(text == null ? '' : text).split(';').map((s) => s.trim()).filter(Boolean);
    if (!parts.length) return { cols: [], rows: [] };
    const cols = parts[0].split(',').map((c) => c.trim());
    if (cols.some((c) => !ATTR.test(c)) || new Set(cols).size !== cols.length) {
      throw new Error('the first row names the columns: unique names separated by commas');
    }
    const rows = parts.slice(1).map((p) => {
      const v = p.split(',').map((x) => x.trim());
      if (v.length !== cols.length) throw new Error(`"${p}" needs ${cols.length} values`);
      return v;
    });
    return { cols, rows: dedupeRows(rows) };
  }
  function joinShape(L, R) {
    const common = L.cols.filter((c) => R.cols.includes(c));
    const extra = R.cols.map((c, k) => k).filter((k) => !L.cols.includes(R.cols[k]));
    return { common, extra, cols: L.cols.concat(extra.map((k) => R.cols[k])) };
  }
  const at = (T, row, c) => row[T.cols.indexOf(c)];
  const keyOf = (T, row, common) => common.map((c) => at(T, row, c));
  const joinRow = (lrow, rrow, sh) => lrow.concat(sh.extra.map((k) => rrow[k]));

  // nested loop over every pair; ln maps the step names to pseudocode lines
  function nestedLoop(L, R, ln) {
    const sh = joinShape(L, R), frames = [], seen = [], out = [];
    const show = (line, note, hl) => frames.push({ line, note, cols: ['Left row', 'Right row', 'Match?'], rows: seen.map((r) => r.slice()), hl: hl || {} });
    const agree = sh.common.length ? `agree on ${sh.common.join(', ')}` : 'agree (no shared columns)';
    show(ln.start, `Shared columns: ${sh.common.length ? sh.common.join(', ') : 'none'}. Output columns: ${sh.cols.join(', ')}.`);
    L.rows.forEach((lr) => {
      show(ln.outer, `Outer loop: take the left row (${fmtRow(lr)}).`);
      R.rows.forEach((rr) => {
        const ok = sh.common.every((c) => at(L, lr, c) === at(R, rr, c));
        seen.push([fmtRow(lr), fmtRow(rr), ok ? 'yes' : 'no']);
        const k = seen.length - 1;
        if (ok) out.push(joinRow(lr, rr, sh));
        show(ok ? ln.hit : ln.miss,
          ok ? `(${fmtRow(lr)}) and (${fmtRow(rr)}) ${agree}: emit the joined row.` : `(${fmtRow(lr)}) and (${fmtRow(rr)}) do not agree on ${sh.common.join(', ')}: skip the pair.`,
          { [`${k},0`]: 'active', [`${k},1`]: 'active', [`${k},2`]: ok ? 'hit' : 'miss' });
      });
    });
    const rows = canonRows(out);
    frames.push({ line: ln.done, note: rows.length ? `Done: ${rows.length} row(s), sorted and without duplicates.` : 'Done: no pair agrees, so the result is empty.', cols: sh.cols.slice(), rows: rows.map((r) => r.slice()), hl: {} });
    return { frames, columns: sh.cols, rows };
  }

  /* ---------- B+ tree core (shared by bplus-insert and bplus-range) ---------- */
  function bplusBuild(keys, maxKeys, emit) {
    const ev = emit || noop;
    let nextId = 0, root = null, first = null;
    const mk = (ks, leaf) => ({ id: 'n' + nextId++, keys: ks.slice(), children: leaf ? null : [], next: null });
    const snap = (line, note, hl) => ev(line, note, hl || {}, root, first);
    keys.forEach((k) => {
      if (root === null) {
        root = mk([k], true); first = root;
        snap(1, `The tree is empty, so ${k} becomes the only leaf.`, { [root.id]: 'write' });
        return;
      }
      const path = [];
      let node = root;
      while (node.children) {
        const i = node.keys.filter((x) => x <= k).length;
        snap(1, `At [${node.keys.join(' ')}]: ${i} key(s) are at most ${k}, so go to child ${i}.`, { [node.id]: 'compare' });
        path.push({ node, i });
        node = node.children[i];
      }
      if (node.keys.includes(k)) { snap(2, `${k} is already in [${node.keys.join(' ')}]: skip it.`, { [node.id]: 'found' }); return; }
      node.keys.push(k); node.keys.sort(numAsc);
      snap(3, `Insert ${k} into the leaf in sorted order: [${node.keys.join(' ')}].`, { [node.id]: 'write' });
      if (node.keys.length <= maxKeys) return;
      snap(4, `The leaf now holds ${node.keys.length} keys, more than ${maxKeys}: split it.`, { [node.id]: 'pivot' });
      const lc = Math.ceil(node.keys.length / 2);
      const right = mk(node.keys.slice(lc), true);
      right.next = node.next; node.next = right;
      node.keys = node.keys.slice(0, lc);
      let sep = right.keys[0], cur = node, child = right;
      snap(5, `Left keeps [${node.keys.join(' ')}] and right gets [${right.keys.join(' ')}]. Copy ${sep} up: the right leaf keeps it and the parent gets a copy.`, { [node.id]: 'compare', [right.id]: 'write' });
      for (;;) {
        if (!path.length) {
          const nr = mk([sep], false);
          nr.children = [cur, child];
          root = nr;
          snap(7, `The root was split, so a new root [${sep}] sits above the two halves. The tree is one level taller.`, { [nr.id]: 'write' });
          break;
        }
        const { node: p, i } = path.pop();
        p.keys.splice(i, 0, sep); p.children.splice(i + 1, 0, child);
        snap(5, `${sep} goes into the parent: [${p.keys.join(' ')}].`, { [p.id]: 'write' });
        if (p.keys.length <= maxKeys) break;
        snap(4, `The parent holds ${p.keys.length} keys, too many: split it.`, { [p.id]: 'pivot' });
        const m = Math.floor(p.keys.length / 2), up = p.keys[m];
        const rn = mk(p.keys.slice(m + 1), false);
        rn.children = p.children.slice(m + 1);
        p.keys = p.keys.slice(0, m); p.children = p.children.slice(0, m + 1);
        snap(6, `${up} moves up and is not kept in either half. Left [${p.keys.join(' ')}], right [${rn.keys.join(' ')}].`, { [p.id]: 'compare', [rn.id]: 'write' });
        sep = up; cur = p; child = rn;
      }
    });
    return { root, first };
  }
  function viewOf(root) {
    if (!root) return { root: null, nodes: [] };
    const nodes = [];
    (function walk(nd) {
      nodes.push({ id: nd.id, label: nd.keys.join(' '), children: nd.children ? nd.children.map((c) => c.id) : [] });
      if (nd.children) nd.children.forEach(walk);
    })(root);
    return { root: root.id, nodes };
  }
  const nest = (nd) => ({ keys: nd.keys.slice(), children: nd.children ? nd.children.map(nest) : null });
  const chainOf = (first) => { const out = []; for (let x = first; x; x = x.next) out.push(x.keys.slice()); return out; };
  const heightOf = (root) => { let h = 0; for (let x = root; x; x = x.children ? x.children[0] : null) h++; return h; };

  /* ---------- relational: functional dependencies and BCNF/3NF helpers ---------- */
  // minimal cover in working-list order; say(line, note, W, cur) is called at each step
  function coverSteps(F, say) {
    const toF = (W) => W.map((f) => ({ lhs: f.lhs, rhs: [f.rhs] }));
    const txt = (f) => `${f.lhs.join(' ')} -> ${f.rhs}`;
    const W = [];
    F.forEach((f) => f.rhs.forEach((a) => W.push({ lhs: f.lhs.slice(), rhs: a })));
    say(0, `Step 1: split each right side: ${W.length} dependency(ies) with one attribute on the right.`, W, null);
    for (let k = 0; k < W.length; k++) {
      const f = W[k];
      if (f.lhs.length < 2) { say(1, `${txt(f)}: the left side is one attribute, so there is nothing to drop.`, W, k); continue; }
      for (const a of f.lhs.slice()) {
        if (f.lhs.length < 2) break;
        const rest = f.lhs.filter((x) => x !== a);
        const ok = closureOf(rest, toF(W)).has(f.rhs);
        say(ok ? 2 : 1, ok ? `Without ${a}, ${rest.join(' ')} still gives ${f.rhs}, so ${a} is extraneous in ${txt(f)}.` : `Without ${a}, ${rest.join(' ')} does not give ${f.rhs}: keep ${a}.`, W, k);
        if (ok) f.lhs = rest;
      }
    }
    for (let k = 0; k < W.length; ) {
      const f = W[k];
      const others = W.filter((_, q) => q !== k);
      const implied = closureOf(f.lhs, toF(others)).has(f.rhs);
      say(3, implied ? `${txt(f)} follows from the others: drop it.` : `${txt(f)} does not follow from the others: keep it.`, W, k);
      if (implied) W.splice(k, 1); else k++;
    }
    return W;
  }
  // a violating X -> Y of R (sorted): first listed dependency whose left side fits, then every smaller set in order
  function findViolation(R, F, say) {
    const sup = (X) => { const c = closureOf(X, F); return R.every((a) => c.has(a)); };
    for (const f of F) {
      const txt = fdTxt(f);
      if (!f.lhs.every((a) => R.includes(a))) { say(`${txt}: its left side is not inside ${R.join(' ')}, so skip it.`); continue; }
      if (sup(f.lhs)) { say(`${f.lhs.join(' ')} is a superkey here, so ${txt} causes no trouble.`); continue; }
      const c = closureOf(f.lhs, F);
      const Y = R.filter((a) => c.has(a) && !f.lhs.includes(a));
      if (!Y.length) { say(`${f.lhs.join(' ')} adds nothing new inside ${R.join(' ')}, so ${txt} is fine.`); continue; }
      say(`${f.lhs.join(' ')} is not a superkey but determines ${Y.join(' ')}: ${txt} violates BCNF.`);
      return { X: sortedSet(f.lhs), Y: sortedSet(Y) };
    }
    say(`No listed dependency violates BCNF here, so check the smaller sets of attributes in order.`);
    for (let s = 1; s < R.length; s++) {
      for (const X of combos(R, s)) {
        if (sup(X)) continue;
        const c = closureOf(X, F);
        const Y = R.filter((a) => c.has(a) && !X.includes(a));
        if (Y.length) { say(`${X.join(' ')} is not a superkey but determines ${Y.join(' ')}: a violation.`); return { X, Y }; }
      }
    }
    return null;
  }

  /* random generators for dependency text */
  function pickLetters(r, U, k) {
    const out = [];
    while (out.length < k) { const a = U[Math.floor(r() * U.length)]; if (!out.includes(a)) out.push(a); }
    return out;
  }
  function genFDs(r, U, n) {
    const out = [];
    for (let i = 0; i < n; i++) {
      const l = pickLetters(r, U, 1 + Math.floor(r() * 2)), rr = pickLetters(r, U, 1);
      out.push(`${l.join(' ')} -> ${rr[0]}`);
    }
    return out.join('; ');
  }
  const IDS = ['1', '2', '3', '4'], NAMES = ['Ana', 'Ben', 'Cy'], CITIES = ['Oslo', 'Rome', 'Lima'];
  function genTable(r, cols, pools) {
    const n = Math.floor(r() * 5), rows = [];
    for (let i = 0; i < n; i++) rows.push(pools.map((p) => p[Math.floor(r() * p.length)]).join(', '));
    return [cols.join(', ')].concat(rows).join('; ');
  }

  const JOIN_DEFAULT = { left: 'id, name; 1, Ana; 2, Ben; 3, Cy', right: 'id, city; 1, Oslo; 3, Rome; 4, Lima' };
  const JOIN_INPUTS = [
    { key: 'left', label: 'Left table (header row, then rows separated by ;)', type: 'text', default: JOIN_DEFAULT.left, max: 160 },
    { key: 'right', label: 'Right table (header row, then rows separated by ;)', type: 'text', default: JOIN_DEFAULT.right, max: 160 },
  ];
  const JOIN_PRESETS = [
    { label: 'No shared columns: cross product', values: { left: 'a; p; q', right: 'b; 1; 2' } },
    { label: 'No matches: empty result', values: { left: 'id, name; 1, Ana', right: 'id, city; 2, Rome' } },
  ];
  const JOIN_TESTS = [
    { input: { left: 'id, name; 1, Ana; 2, Ben; 3, Cy', right: 'id, city; 1, Oslo; 3, Rome; 4, Lima' }, expect: { columns: ['id', 'name', 'city'], rows: [['1', 'Ana', 'Oslo'], ['3', 'Cy', 'Rome']] } },
    { input: { left: 'a; p; q', right: 'b; 1; 2' }, expect: { columns: ['a', 'b'], rows: [['p', '1'], ['p', '2'], ['q', '1'], ['q', '2']] } },
    { input: { left: 'id, name; 1, Ana', right: 'id, city; 2, Rome' }, expect: { columns: ['id', 'name', 'city'], rows: [] } },
    { input: { left: '', right: 'id, city; 1, Oslo' }, expect: { columns: ['id', 'city'], rows: [] } },
    { input: { left: 'id, name; 1, Ana; 1, Ana', right: 'id, city; 1, Oslo' }, expect: { columns: ['id', 'name', 'city'], rows: [['1', 'Ana', 'Oslo']] } },
  ];
  const genJoinTables = (r) => ({
    left: genTable(r, ['id', 'name'], [IDS, NAMES]),
    right: r() < 0.5 ? genTable(r, ['id', 'city'], [IDS, CITIES]) : genTable(r, ['name', 'city'], [NAMES, CITIES]),
  });

  /* ---------- 1. B+ tree insert ---------- */
  A.add({
    id: 'bplus-insert', name: 'B+ tree insert', domain: 'db', skill: 'db.index', view: 'tree', family: 'B+ trees',
    summary: 'A B+ tree is a balanced search tree built for disks. Every node holds several keys, so each level narrows the search a lot. All real data sits in the leaves, and the leaves are linked left to right. Insert by walking down to the right leaf and placing the key in order. A leaf that ends up with one key too many splits in two, and the first key of the right half is copied up as a separator. A separator is the key a parent uses to choose a child. An internal node with one key too many splits too, but its middle key moves up and is not kept below. Splits can climb to a new root, which makes the tree one level taller.',
    complexity: [['Search or insert, time', 'O(log_f n) node visits, where f is the fan-out (children per node); each visit reads one block'], ['Node size', 'at most maxKeys keys per node'], ['Space', 'O(n)'], ['Leaves', 'linked, so a range scan never climbs back up']],
    code: [
      'for each key k, in the order given:',
      '  walk down: at each node, go to child number (keys <= k)',
      '  if k is already in the leaf: skip it',
      '  insert k into its leaf, in sorted order',
      '  if a node holds more than maxKeys keys: split it',
      '  leaf split: copy the first key of the right leaf up',
      '  internal split: the middle key moves up, not kept below',
      '  if the root splits: make a new root with the moved-up key',
      'done: leaves are linked left to right',
    ],
    inputs: [
      { key: 'keys', label: 'Keys to insert, in order', type: 'numbers', default: '50 30 70 20 40 60 80', max: 12, min: 0, lo: 1, hi: 99, int: true },
      { key: 'maxKeys', label: 'Max keys per node', type: 'int', default: '3', lo: 3, hi: 5 },
    ],
    presets: [
      { label: 'Splits climb to a new root', values: { keys: '1 2 3 4 5 6 7 8 9 10', maxKeys: '3' } },
      { label: 'Four keys per node', values: { keys: '10 20 30 40 50 60 70', maxKeys: '4' } },
      { label: 'Duplicates are skipped', values: { keys: '5 3 5 8 3', maxKeys: '3' } },
    ],
    run({ keys, maxKeys }) {
      const frames = [];
      const emit = (line, note, hl, root, first) => frames.push(Object.assign({
        line, note, hl,
        side: [{ label: 'Leaf chain, left to right', items: first ? chainOf(first).map((x) => `[${x.join(' ')}]`) : [] }],
      }, viewOf(root)));
      emit(-1, keys.length ? `Insert ${keys.length} key(s) in the order given, with at most ${maxKeys} keys per node.` : 'No keys to insert.', {}, null, null);
      const { root, first } = bplusBuild(keys, maxKeys, emit);
      const result = { height: heightOf(root), tree: root ? nest(root) : null, leafChain: first ? chainOf(first) : [] };
      emit(8, root ? `Done: height ${result.height}. The leaves are linked, so a range scan can walk them.` : 'Done: the tree is empty.', {}, root, first);
      return { frames, result };
    },
    gen(r) { return { keys: H.ints(r, Math.floor(r() * 11), 1, 30), maxKeys: 3 + Math.floor(r() * 3) }; },
    tests: [
      { input: { keys: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10], maxKeys: 3 }, expect: { height: 3, tree: { keys: [7], children: [{ keys: [3, 5], children: [{ keys: [1, 2], children: null }, { keys: [3, 4], children: null }, { keys: [5, 6], children: null }] }, { keys: [9], children: [{ keys: [7, 8], children: null }, { keys: [9, 10], children: null }] }] }, leafChain: [[1, 2], [3, 4], [5, 6], [7, 8], [9, 10]] } },
      { input: { keys: [1, 2, 3, 4], maxKeys: 3 }, expect: { height: 2, tree: { keys: [3], children: [{ keys: [1, 2], children: null }, { keys: [3, 4], children: null }] }, leafChain: [[1, 2], [3, 4]] } },
      { input: { keys: [], maxKeys: 3 }, expect: { height: 0, tree: null, leafChain: [] } },
      { input: { keys: [5, 5, 2], maxKeys: 3 }, expect: { height: 1, tree: { keys: [2, 5], children: null }, leafChain: [[2, 5]] } },
    ],
  });

  /* ---------- 2. B+ tree range query ---------- */
  A.add({
    id: 'bplus-range', name: 'B+ tree range query along the leaves', domain: 'db', skill: 'db.index', view: 'tree', family: 'B+ trees',
    summary: 'A range query asks for every key between two bounds. In a B+ tree you walk down once, to the leaf that would hold the lower bound. From there you read keys along the linked leaves, left to right, and you stop as soon as a key goes above the upper bound. You never climb back up, so the cost is one descent plus the leaves that the range covers. This is why the leaves are linked in the first place.',
    complexity: [['Descent', 'O(log_f n) node visits, f the fan-out'], ['Scan', 'O(k) keys plus the leaves they fill'], ['Space', 'O(k) for the answer']],
    code: [
      'build the tree with the insert rules of B+ tree insert',
      'if the tree is empty or lo > hi: the answer is empty',
      'walk down to the leaf that would hold lo',
      'read the leaf: keep keys with lo <= k <= hi',
      'stop at a key above hi, or at the last leaf',
      'otherwise follow the leaf link to the next leaf',
      'done: the kept keys are sorted and in range',
    ],
    inputs: [
      { key: 'keys', label: 'Keys to insert, in order', type: 'numbers', default: '1 2 3 4 5 6 7 8 9 10', max: 12, min: 0, lo: 1, hi: 99, int: true },
      { key: 'maxKeys', label: 'Max keys per node', type: 'int', default: '3', lo: 3, hi: 5 },
      { key: 'lo', label: 'Lower bound lo', type: 'int', default: '3', lo: 0, hi: 99 },
      { key: 'hi', label: 'Upper bound hi', type: 'int', default: '8', lo: 0, hi: 99 },
    ],
    presets: [
      { label: 'Range past the data', values: { lo: '11', hi: '20' } },
      { label: 'Whole tree', values: { lo: '0', hi: '99' } },
    ],
    run({ keys, maxKeys, lo, hi }) {
      const frames = [], got = [];
      const { root } = bplusBuild(keys, maxKeys, null);
      const frame = (line, note, hl) => frames.push(Object.assign({
        line, note, hl: hl || {},
        side: [{ label: 'Collected so far', items: got.slice() }],
      }, viewOf(root)));
      frame(0, root ? `Built the tree with the insert rules. Range: ${lo} to ${hi}.` : 'The tree is empty.', {});
      if (!root || lo > hi) {
        frame(1, !root ? 'No leaves to read, so the answer is empty.' : `lo (${lo}) is above hi (${hi}), so the range is empty.`, {});
        return { frames, result: { keys: [], leavesRead: 0 } };
      }
      let node = root;
      while (node.children) {
        const i = node.keys.filter((x) => x <= lo).length;
        frame(2, `At [${node.keys.join(' ')}]: ${i} key(s) are at most ${lo}, so go to child ${i}.`, { [node.id]: 'compare' });
        node = node.children[i];
      }
      let leaf = node, leaves = 1;
      for (;;) {
        let past = false;
        for (const k of leaf.keys) {
          if (k < lo) { frame(3, `${k} is below ${lo}: skip it.`, { [leaf.id]: 'active' }); continue; }
          if (k > hi) { frame(4, `${k} is above ${hi}: the scan stops here.`, { [leaf.id]: 'active' }); past = true; break; }
          got.push(k);
          frame(3, `${k} is in range: keep it.`, { [leaf.id]: 'active' });
        }
        if (past) break;
        if (!leaf.next) { frame(4, 'This is the last leaf, so the scan stops.', { [leaf.id]: 'active' }); break; }
        leaf = leaf.next; leaves++;
        frame(5, `Follow the link to the next leaf [${leaf.keys.join(' ')}].`, { [leaf.id]: 'active' });
      }
      frame(6, `Done: ${got.length} key(s) in range, read from ${leaves} leaf(s).`, {});
      return { frames, result: { keys: got.slice(), leavesRead: leaves } };
    },
    gen(r) {
      const lo = Math.floor(r() * 36);
      return { keys: H.ints(r, Math.floor(r() * 11), 1, 30), maxKeys: 3 + Math.floor(r() * 3), lo, hi: lo + Math.floor(r() * 20) };
    },
    tests: [
      { input: { keys: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10], maxKeys: 3, lo: 4, hi: 7 }, expect: { keys: [4, 5, 6, 7], leavesRead: 3 } },
      { input: { keys: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10], maxKeys: 3, lo: 1, hi: 10 }, expect: { keys: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10], leavesRead: 5 } },
      { input: { keys: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10], maxKeys: 3, lo: 11, hi: 20 }, expect: { keys: [], leavesRead: 1 } },
      { input: { keys: [], maxKeys: 3, lo: 1, hi: 5 }, expect: { keys: [], leavesRead: 0 } },
      { input: { keys: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10], maxKeys: 3, lo: 5, hi: 4 }, expect: { keys: [], leavesRead: 0 } },
    ],
  });

  /* ---------- 3. extendible hashing ---------- */
  A.add({
    id: 'extendible-hashing', name: 'Extendible hashing', domain: 'db', skill: 'db.index', view: 'table', family: 'Hashing',
    summary: 'Extendible hashing grows a hash index without rebuilding it. A directory of 2 to the power d entries points at buckets, where d is the global depth, and the key picks its entry by its low d bits. Each bucket has a local depth: how many low bits its keys agree on. When a full bucket splits, only its own keys move, and the directory entries that now differ are repointed. The directory doubles only when the local depth of the full bucket already equals the global depth. Many entries can share one bucket, so lookups still take one directory read and one bucket read. This lab uses the low bits of the key itself; a real index hashes the key first.',
    complexity: [['Lookup', 'O(1): one directory entry, one bucket'], ['Insert, average', 'O(1) expected, plus O(2^d) copies when the directory doubles'], ['Directory size', '2^d entries, where d is the global depth'], ['Space', 'O(n) keys plus the directory']],
    code: [
      'for each key k (skip it if already stored):',
      '  i = k mod 2^d; b = the bucket at directory entry i',
      '  if b has room: add k to b; go to the next key',
      '  if b is full and its local depth = d: double the directory; d += 1',
      '  split b: local depth + 1; keys whose new bit is 1 move to a new bucket',
      '  repoint the directory entries whose new bit is 1 to the new bucket',
      '  try k again',
      'done: the directory has 2^d entries',
    ],
    inputs: [
      { key: 'keys', label: 'Keys to insert, in order (0 to 63)', type: 'numbers', default: '4 7 1 12 9 5 3', max: 12, min: 0, lo: 0, hi: 63, int: true },
      { key: 'capacity', label: 'Keys per bucket', type: 'int', default: '2', lo: 1, hi: 4 },
    ],
    presets: [
      { label: 'Directory doubles twice', values: { keys: '0 2 4 6', capacity: '2' } },
      { label: 'One key per bucket', values: { keys: '0 2 4 6 8', capacity: '1' } },
    ],
    run({ keys, capacity }) {
      const frames = [];
      let d = 0, nextId = 1;
      const buckets = [{ id: 0, ld: 0, keys: [] }];
      let dir = [buckets[0]];
      const bit = (x, b) => (x >> b) & 1;
      const binary = (j) => (d ? j.toString(2).padStart(d, '0') : '-');
      const show = (line, note, k, hlRow) => {
        const hl = {};
        if (hlRow != null) for (let c = 0; c < 3; c++) hl[`${hlRow},${c}`] = 'active';
        frames.push({
          line, note,
          rowLabels: dir.map((_, j) => binary(j)), corner: 'entry',
          cols: ['Bucket', 'Local depth', 'Keys'],
          rows: dir.map((b) => [`B${b.id}`, String(b.ld), b.keys.length ? b.keys.join(' ') : '(empty)']),
          hl, vars: { 'global depth d': d, key: k == null ? '-' : k },
        });
      };
      show(0, 'Start with depth 0: one directory entry pointing at one empty bucket.', null, null);
      keys.forEach((k) => {
        if (buckets.some((b) => b.keys.includes(k))) { show(0, `${k} is already stored: skip it.`, k, null); return; }
        let retry = false;
        for (;;) {
          if (retry) show(6, `Try ${k} again.`, k, null);
          const i = k & ((1 << d) - 1), b = dir[i];
          show(1, `${k} mod 2^${d} = ${i}: directory entry ${binary(i)} points at B${b.id}.`, k, i);
          if (b.keys.length < capacity) {
            b.keys.push(k); b.keys.sort(numAsc);
            show(2, `B${b.id} has room: add ${k}.`, k, i);
            break;
          }
          if (b.ld === d) {
            dir = dir.concat(dir);
            d++;
            show(3, `B${b.id} is full and its local depth ${b.ld} equals d, so double the directory to ${dir.length} entries.`, k, null);
          }
          const nb = { id: buckets.length, ld: b.ld + 1, keys: [] };
          buckets.push(nb);
          b.ld = nb.ld;
          nb.keys = b.keys.filter((x) => bit(x, nb.ld - 1) === 1);
          b.keys = b.keys.filter((x) => bit(x, nb.ld - 1) === 0);
          show(4, `Split B${b.id}: keys whose bit ${nb.ld - 1} is 1 move to the new bucket B${nb.id}.`, k, null);
          dir = dir.map((x, j) => (x === b && bit(j, nb.ld - 1) === 1 ? nb : x));
          show(5, `Directory entries whose bit ${nb.ld - 1} is 1 now point at B${nb.id}.`, k, null);
          retry = true;
        }
      });
      const result = {
        globalDepth: d,
        buckets: buckets.map((b) => ({ localDepth: b.ld, keys: b.keys.slice().sort(numAsc) })),
        directory: dir.map((b) => b.id),
      };
      show(7, `Done: depth ${d}, ${buckets.length} bucket(s), ${dir.length} directory entries.`, null, null);
      return { frames, result };
    },
    gen(r) { return { keys: H.ints(r, Math.floor(r() * 11), 0, 63), capacity: 1 + Math.floor(r() * 3) }; },
    tests: [
      { input: { keys: [1, 2, 3], capacity: 2 }, expect: { globalDepth: 1, buckets: [{ localDepth: 1, keys: [2] }, { localDepth: 1, keys: [1, 3] }], directory: [0, 1] } },
      { input: { keys: [0, 2, 4, 6], capacity: 2 }, expect: { globalDepth: 2, buckets: [{ localDepth: 2, keys: [0, 4] }, { localDepth: 1, keys: [] }, { localDepth: 2, keys: [2, 6] }], directory: [0, 1, 2, 1] } },
      { input: { keys: [], capacity: 2 }, expect: { globalDepth: 0, buckets: [{ localDepth: 0, keys: [] }], directory: [0] } },
      { input: { keys: [5, 5], capacity: 1 }, expect: { globalDepth: 0, buckets: [{ localDepth: 0, keys: [5] }], directory: [0] } },
      { input: { keys: [0, 2], capacity: 1 }, expect: { globalDepth: 2, buckets: [{ localDepth: 2, keys: [0] }, { localDepth: 1, keys: [] }, { localDepth: 2, keys: [2] }], directory: [0, 1, 2, 1] } },
    ],
  });

  /* ---------- 4. nested-loop join ---------- */
  A.add({
    id: 'nested-loop-join', name: 'Nested loop join', domain: 'db', skill: 'db.algebra', view: 'table', family: 'Joins',
    summary: 'A join pairs rows from two tables that agree on their shared columns. The nested loop join is the simplest way to do it: for each row of the left table, check every row of the right table. It needs no preparation and works for any condition, but it examines every pair, so the work grows with the product of the two sizes. Use it when one table is tiny, or as the reference that the faster joins must match. Here the join is natural: shared column names must match, and each shared name appears once in the output.',
    complexity: [['Time', 'O(|L| × |R|) pair checks'], ['Extra space', 'O(1) beyond the output'], ['Best for', 'a small table, or any join condition']],
    code: [
      'common = shared columns; output = left columns, then right-only columns',
      'for each row l of the left table:',
      '  for each row r of the right table: compare l and r on the shared columns',
      '    if they agree on every shared column: emit the joined row',
      'done: sort the output rows and drop duplicates',
    ],
    inputs: JOIN_INPUTS,
    presets: JOIN_PRESETS,
    run({ left, right }) {
      const r = nestedLoop(parseTable(left), parseTable(right), { start: 0, outer: 1, miss: 2, hit: 3, done: 4 });
      return { frames: r.frames, result: { columns: r.columns, rows: r.rows } };
    },
    gen: genJoinTables,
    tests: JOIN_TESTS,
  });

  /* ---------- 5. sort-merge join ---------- */
  A.add({
    id: 'sort-merge-join', name: 'Sort-merge join', domain: 'db', skill: 'db.algebra', view: 'table', family: 'Joins',
    summary: 'Sort-merge join sorts both tables on the shared columns, then walks them together with two cursors. When the left key is smaller, the left cursor moves on, because no remaining right row can match it. When the right key is smaller, the right cursor moves on. When the keys are equal, every left row with that key pairs with every right row with that key. It joins on equality only. Sorting is the expensive part, but the walk is one pass over each table, so it beats the nested loop on large inputs and is cheap when the inputs are already sorted.',
    complexity: [['Time', 'O(|L| log |L| + |R| log |R|) to sort, plus a linear merge'], ['Extra space', 'O(|L| + |R|) for the sorted copies'], ['Best for', 'large tables, or inputs that are already sorted']],
    code: [
      'sort the left rows by the shared columns',
      'sort the right rows by the shared columns',
      'i = 0; j = 0',
      'while both cursors are inside their tables: compare the keys',
      '  if the left key is smaller: i += 1; if the right key is smaller: j += 1',
      '  if equal: pair every left row of the run with every right row of the run',
      'done: sort the output rows and drop duplicates',
    ],
    inputs: JOIN_INPUTS,
    presets: JOIN_PRESETS,
    run({ left, right }) {
      const L = parseTable(left), R = parseTable(right), sh = joinShape(L, R);
      const kL = (row) => keyOf(L, row, sh.common), kR = (row) => keyOf(R, row, sh.common);
      const sortBy = (rows, key) => rows.map((r, i) => ({ r, i, k: key(r) })).sort((x, y) => cmpArr(x.k, y.k) || x.i - y.i).map((x) => x.r);
      const LS = sortBy(L.rows, kL), RS = sortBy(R.rows, kR);
      const frames = [], out = [];
      const show = (line, note, i, j) => frames.push({
        line, note,
        cols: L.cols.slice(), rows: LS.map((r) => r.slice()),
        hl: i == null ? {} : rowHl(i, L.cols.length, 'active'),
        also: [{ view: 'table', title: 'Right table, sorted', cols: R.cols.slice(), rows: RS.map((r) => r.slice()), hl: j == null ? {} : rowHl(j, R.cols.length, 'active') }],
        side: [{ label: 'Output so far', items: out.map(fmtRow) }],
      });
      show(0, `Sort the left table by ${sh.common.length ? sh.common.join(', ') : 'nothing: no shared columns, so every key is equal'}.`, null, null);
      show(1, 'Sort the right table the same way.', null, null);
      let i = 0, j = 0;
      show(2, 'Both cursors start at the top.', LS.length ? 0 : null, RS.length ? 0 : null);
      while (i < LS.length && j < RS.length) {
        const c = cmpArr(kL(LS[i]), kR(RS[j]));
        if (c < 0) {
          show(4, `${fmtKey(kL(LS[i]))} is smaller than ${fmtKey(kR(RS[j]))}: no right row left can match it, so move the left cursor down.`, i, j);
          i++;
        } else if (c > 0) {
          show(4, `${fmtKey(kL(LS[i]))} is larger than ${fmtKey(kR(RS[j]))}: no left row left can match it, so move the right cursor down.`, i, j);
          j++;
        } else {
          const key = kL(LS[i]);
          let i2 = i; while (i2 < LS.length && cmpArr(kL(LS[i2]), key) === 0) i2++;
          let j2 = j; while (j2 < RS.length && cmpArr(kR(RS[j2]), key) === 0) j2++;
          show(5, `Equal keys ${fmtKey(key)}: pair the ${i2 - i} left row(s) with the ${j2 - j} right row(s).`, i, j);
          for (let a = i; a < i2; a++) {
            for (let b = j; b < j2; b++) {
              out.push(joinRow(LS[a], RS[b], sh));
              show(5, `Emit (${fmtRow(joinRow(LS[a], RS[b], sh))}).`, a, b);
            }
          }
          i = i2; j = j2;
        }
      }
      show(3, 'One cursor has run past the end of its table, so no pair is left to compare. Stop the loop.', null, null);
      const rows = canonRows(out);
      frames.push({ line: 6, note: rows.length ? `Done: ${rows.length} row(s), sorted and without duplicates.` : 'Done: no keys match, so the result is empty.', cols: sh.cols.slice(), rows: rows.map((r) => r.slice()), hl: {} });
      return { frames, result: { columns: sh.cols.slice(), rows } };
    },
    gen: genJoinTables,
    tests: JOIN_TESTS,
  });

  /* ---------- 6. hash join ---------- */
  A.add({
    id: 'hash-join', name: 'Hash join (build and probe)', domain: 'db', skill: 'db.algebra', view: 'table', family: 'Joins',
    summary: 'Hash join works in two phases. In the build phase, every row of the right table goes into a hash table, filed under its shared-column values. In the probe phase, each row of the left table hashes its own shared values, looks up one bucket, and emits a joined row for every match there. Each table is read once and each lookup is cheap, so it is usually the fastest equality join when the build side fits in memory. It joins on equality only. A real optimizer builds on the smaller table; this lab always builds on the right table.',
    complexity: [['Time, average', 'O(|L| + |R|) plus the output'], ['Time, worst (all keys equal)', 'O(|L| × |R|), as a nested loop'], ['Extra space', 'O(|R|) for the hash table']],
    code: [
      'build: for each right row, put it in the bucket for its shared-column key',
      'probe: for each left row, look up its key in the buckets',
      '  for each right row in that bucket: emit the joined row',
      'done: sort the output rows and drop duplicates',
    ],
    inputs: JOIN_INPUTS,
    presets: JOIN_PRESETS,
    run({ left, right }) {
      const L = parseTable(left), R = parseTable(right), sh = joinShape(L, R);
      const frames = [], out = [], order = [], buckets = new Map();
      const keyStr = (row, T) => keyOf(T, row, sh.common).join(',');
      const BCOLS = ['Join key', 'Right rows in bucket'], PCOLS = ['Left row', 'Join key', 'Matches'];
      const bucketRows = () => order.map((k) => [k || '(no shared columns)', buckets.get(k).map(fmtRow).join(' | ')]);
      const show = (line, note, cols, rows, hl) => frames.push({ line, note, cols, rows, hl: hl || {} });
      show(0, 'Build phase: read the right table and file each row under its shared-column key.', BCOLS, []);
      R.rows.forEach((rr) => {
        const k = keyStr(rr, R);
        if (!buckets.has(k)) { buckets.set(k, []); order.push(k); }
        buckets.get(k).push(rr);
        show(0, `Right row (${fmtRow(rr)}) goes in bucket ${k || '(no shared columns)'}.`, BCOLS, bucketRows(), { [`${order.indexOf(k)},0`]: 'active' });
      });
      const probed = [];
      show(1, 'Probe phase: read the left table. Each row looks up its bucket, and every match is emitted.', PCOLS, []);
      L.rows.forEach((lr) => {
        const k = keyStr(lr, L), hits = buckets.get(k) || [];
        probed.push([fmtRow(lr), k || '(none)', hits.length ? hits.map(fmtRow).join(' | ') : 'none']);
        const here = probed.length - 1;
        show(1, `Look up (${fmtRow(lr)}) in bucket ${k || '(none)'}: ${hits.length} match(es).`, PCOLS, probed.map((r) => r.slice()), { [`${here},2`]: hits.length ? 'hit' : 'miss' });
        hits.forEach((rr) => {
          out.push(joinRow(lr, rr, sh));
          show(2, `Emit (${fmtRow(joinRow(lr, rr, sh))}).`, PCOLS, probed.map((r) => r.slice()), { [`${here},2`]: 'hit' });
        });
      });
      const rows = canonRows(out);
      show(3, rows.length ? `Done: ${rows.length} row(s), sorted and without duplicates.` : 'Done: no left row found a match.', sh.cols.slice(), rows.map((r) => r.slice()));
      return { frames, result: { columns: sh.cols.slice(), rows } };
    },
    gen: genJoinTables,
    tests: JOIN_TESTS,
  });

  /* ---------- 7. external merge sort ---------- */
  A.add({
    id: 'external-sort', name: 'External merge sort (passes and runs)', domain: 'db', skill: 'db.index', view: 'array', family: 'External sorting',
    summary: 'External merge sort sorts data that is too big for memory. First it reads the data in chunks that fit in memory, sorts each chunk, and writes each sorted chunk out as a run. Then it merges runs, a few at a time, into longer runs. Each merge pass keeps only one item per run in memory, so a pass reads and writes the whole data once. The fan-in, how many runs one merge takes, sets how many passes are needed: more runs per merge means fewer passes. The head of a run is its next item that has not been output yet. Fan-in is a free choice in this lab. A real merge needs one input buffer per run plus one output buffer, so fan-in is at most B - 1; here fan-in 3 with B = 2 is allowed so that you can see the pass count change.',
    complexity: [['Run formation', 'ceil(n / B) runs of B items each'], ['Merge passes', 'ceil(log base fanIn of the run count), not counting run formation'], ['Disk I/O', 'about 2n per pass'], ['Memory', 'B items for runs, one item per run while merging']],
    code: [
      'run formation: read B items at a time',
      '  sort the chunk in memory; write it out as a run',
      'while there is more than one run:',
      '  group the runs in order, fanIn runs per group',
      '  merge a group: repeatedly output the smallest head item',
      '  a group of one run is copied unchanged',
      'done: one sorted run remains',
    ],
    inputs: [
      { key: 'data', label: 'Data to sort', type: 'numbers', default: '9 4 7 1 8 2 6 3 5 0', max: 12, min: 0, lo: 0, hi: 99, int: true },
      { key: 'buffer', label: 'Items that fit in memory, B', type: 'int', default: '3', lo: 2, hi: 4 },
      { key: 'fanIn', label: 'Runs merged at once, fanIn', type: 'int', default: '2', lo: 2, hi: 3 },
    ],
    presets: [
      { label: 'Six runs, fan-in 2: three merge passes', values: { data: '9 8 7 6 5 4 3 2 1 0 11 10', buffer: '2', fanIn: '2' } },
      { label: 'Six runs, fan-in 3: two merge passes', values: { data: '9 8 7 6 5 4 3 2 1 0 11 10', buffer: '2', fanIn: '3' } },
    ],
    run({ data, buffer, fanIn }) {
      const frames = [];
      const runRows = (list) => list.map((r, k) => ({ label: `Run ${k + 1}`, cells: r.slice(), hl: {} }));
      const inputRow = (hl) => ({ label: 'Input', cells: data.slice(), hl: hl || {} });
      const show = (line, note, rows) => frames.push({ line, note, rows });
      let runs = [];
      show(0, data.length ? `Memory holds ${buffer} items, so read the data ${buffer} items at a time.` : 'No data, so there are no runs to make.', [inputRow()]);
      for (let c = 0; c < data.length; c += buffer) {
        const chunk = data.slice(c, c + buffer), hl = {};
        for (let k = c; k < c + chunk.length; k++) hl[k] = 'active';
        show(0, `Load items ${c} to ${c + chunk.length - 1} into memory: ${chunk.join(' ')}.`, [inputRow(hl), ...runRows(runs)]);
        runs.push(chunk.slice().sort(numAsc));
        show(1, `Sort them in memory and write run ${runs.length}: ${runs[runs.length - 1].join(' ')}.`, [inputRow(), ...runRows(runs)]);
      }
      const initialRuns = runs.length;
      let passes = 0;
      while (runs.length > 1) {
        passes++;
        show(2, `Merge pass ${passes}: ${runs.length} runs, ${fanIn} per group.`, runRows(runs));
        const next = [];
        for (let g = 0; g < runs.length; g += fanIn) {
          const group = runs.slice(g, g + fanIn);
          if (group.length === 1) {
            next.push(group[0].slice());
            show(5, `Run ${g + 1} is alone in its group, so copy it unchanged.`, runRows(runs));
            continue;
          }
          const pos = group.map(() => 0), out = [];
          const rowsNow = () => group.map((r, q) => ({
            label: `Run ${g + q + 1}`, cells: r.slice(),
            hl: pos[q] < r.length ? { [pos[q]]: 'compare' } : {},
            ptr: { head: pos[q] },
          })).concat([{ label: 'Output', cells: out.slice(), hl: {} }]);
          show(3, `Merge this group of ${group.length} runs.`, rowsNow());
          for (;;) {
            let best = -1;
            for (let q = 0; q < group.length; q++) {
              if (pos[q] < group[q].length && (best < 0 || group[q][pos[q]] < group[best][pos[best]])) best = q;
            }
            if (best < 0) break;
            out.push(group[best][pos[best]]);
            pos[best]++;
            show(4, `The smallest head is ${out[out.length - 1]}: output it.`, rowsNow());
          }
          next.push(out);
        }
        runs = next;
      }
      const sorted = runs.length ? runs[0].slice() : [];
      show(6, `Done: ${initialRuns} run(s) and ${passes} merge pass(es).`, [{ label: 'Sorted', cells: sorted.slice(), hl: {} }]);
      return { frames, result: { runs: initialRuns, passes, sorted } };
    },
    gen(r) { return { data: H.ints(r, Math.floor(r() * 11), 0, 50), buffer: 2 + Math.floor(r() * 3), fanIn: 2 + Math.floor(r() * 2) }; },
    tests: [
      { input: { data: [5, 1, 4, 2, 8], buffer: 3, fanIn: 2 }, expect: { runs: 2, passes: 1, sorted: [1, 2, 4, 5, 8] } },
      { input: { data: [], buffer: 2, fanIn: 2 }, expect: { runs: 0, passes: 0, sorted: [] } },
      { input: { data: [7], buffer: 2, fanIn: 2 }, expect: { runs: 1, passes: 0, sorted: [7] } },
      { input: { data: [9, 8, 7, 6, 5, 4, 3], buffer: 2, fanIn: 2 }, expect: { runs: 4, passes: 2, sorted: [3, 4, 5, 6, 7, 8, 9] } },
      { input: { data: [9, 8, 7, 6, 5, 4, 3], buffer: 2, fanIn: 3 }, expect: { runs: 4, passes: 2, sorted: [3, 4, 5, 6, 7, 8, 9] } },
    ],
  });

  /* ---------- 8. relational algebra ---------- */
  A.add({
    id: 'algebra-eval', name: 'Relational algebra: select, project, join', domain: 'db', skill: 'db.algebra', view: 'table', family: 'Relational algebra',
    summary: 'Relational algebra is a small set of operations on tables. Select keeps the rows that pass a test, and it keeps every column. Project keeps only the named columns and then drops duplicate rows. Join pairs rows that agree on their shared columns, meaning columns with the same name in both tables. This lab uses set semantics, so it never keeps duplicate rows. SQL uses bags: a SELECT keeps duplicates unless you write DISTINCT. Each operation returns another table, so you can chain them. This tool evaluates one operation on the tables you type, and it shows which rows survive each step.',
    complexity: [['Select', 'O(n) rows, one test each'], ['Project', 'O(n log n) with a sort to find duplicates; this tool checks each row against the output so far, O(n²)'], ['Join', 'O(|L| × |R|) as written here']],
    code: [
      'select: test each row against the condition',
      '  keep the row when the test holds',
      'project: keep the listed columns',
      '  drop duplicate rows',
      'join: for each left row',
      '  for each right row: keep the pair when the shared columns agree',
      'done: sort the result rows',
    ],
    inputs: [
      { key: 'op', label: 'Operation', type: 'choice', default: 'project', options: [['select', 'select: keep rows that pass a test'], ['project', 'project: keep some columns'], ['join', 'join: pair rows on shared columns']] },
      { key: 'rel', label: 'Table R (header row, then rows separated by ;)', type: 'text', default: 'id, name, city; 1, Ana, Oslo; 2, Ben, Rome; 3, Cy, Oslo; 4, Dan, Rome', max: 160 },
      { key: 'rel2', label: 'Table S, used by join only', type: 'text', default: '', max: 160 },
      { key: 'arg', label: 'Condition (select) or columns (project)', type: 'text', default: 'city', max: 80 },
    ],
    presets: [
      { label: 'Select: city = Oslo', values: { op: 'select', arg: 'city = Oslo' } },
      { label: 'Join two tables', values: { op: 'join', rel: 'id, name; 1, Ana; 2, Ben', rel2: 'id, city; 1, Oslo; 2, Rome' } },
    ],
    run({ op, rel, rel2, arg }) {
      const R = parseTable(rel);
      if (op === 'join') {
        const r = nestedLoop(R, parseTable(rel2), { start: 4, outer: 4, miss: 5, hit: 5, done: 6 });
        return { frames: r.frames, result: { columns: r.columns, rows: r.rows } };
      }
      const frames = [], out = [];
      if (op === 'select') {
        const m = /^\s*([A-Za-z][A-Za-z0-9_]*)\s*=\s*(.+?)\s*$/.exec(String(arg || ''));
        if (!m) throw new Error('write the condition as "attr = value" or "attr = other_attr"');
        if (!R.cols.includes(m[1])) throw new Error(`no column named ${m[1]}`);
        const other = R.cols.includes(m[2]);
        const show = (line, note, i, pass) => frames.push({
          line, note,
          cols: R.cols.slice(), rows: R.rows.map((r) => r.slice()),
          hl: i == null ? {} : rowHl(i, R.cols.length, pass ? 'hit' : 'miss'),
          also: [{ view: 'table', title: 'Output so far', cols: R.cols.slice(), rows: out.map((r) => r.slice()), hl: {} }],
        });
        show(0, `Select: test each row against ${m[1]} = ${m[2]}.`, null, null);
        R.rows.forEach((row, i) => {
          const pass = at(R, row, m[1]) === (other ? at(R, row, m[2]) : m[2]);
          show(1, pass ? `(${fmtRow(row)}) passes, so keep it.` : `(${fmtRow(row)}) fails, so drop it.`, i, pass);
          if (pass) out.push(row.slice());
        });
        const rows = canonRows(out);
        frames.push({ line: 6, note: `Done: ${rows.length} row(s) pass, sorted and without duplicates.`, cols: R.cols.slice(), rows: rows.map((r) => r.slice()), hl: {} });
        return { frames, result: { columns: R.cols.slice(), rows } };
      }
      if (op === 'project') {
        const attrs = attrList(arg);
        if (!attrs.length) throw new Error('name the columns to keep');
        attrs.forEach((a) => { if (!R.cols.includes(a)) throw new Error(`no column named ${a}`); });
        const idx = attrs.map((a) => R.cols.indexOf(a));
        const show = (line, note, hl) => frames.push({ line, note, cols: attrs.slice(), rows: out.map((r) => r.slice()), hl: hl || {} });
        show(2, `Project onto ${attrs.join(', ')}: keep only those columns.`, null);
        R.rows.forEach((row) => {
          const p = idx.map((k) => row[k]);
          show(2,`Read (${fmtRow(row)}) and keep only ${attrs.join(', ')}: giving (${fmtRow(p)}).`, null);
          if (out.some((q) => JSON.stringify(q) === JSON.stringify(p))) { show(3, `(${fmtRow(p)}) is already in the output: drop the duplicate.`, null); return; }
          out.push(p);
          show(2, `Keep (${fmtRow(p)}).`, { [`${out.length - 1},0`]: 'active' });
        });
        const rows = canonRows(out);
        frames.push({ line: 6, note: `Done: ${rows.length} distinct row(s), sorted.`, cols: attrs.slice(), rows: rows.map((r) => r.slice()), hl: {} });
        return { frames, result: { columns: attrs.slice(), rows } };
      }
      throw new Error(`unknown operation ${op}`);
    },
    gen(r) {
      const op = ['select', 'project', 'join'][Math.floor(r() * 3)];
      const rel = genTable(r, ['id', 'name'], [IDS, NAMES]);
      const rel2 = genTable(r, ['id', 'city'], [IDS, CITIES]);
      const arg = op === 'select' ? (r() < 0.5 ? 'name = Ben' : 'id = 2') : op === 'project' ? (r() < 0.5 ? 'name' : 'id name') : '';
      return { op, rel, rel2, arg };
    },
    tests: [
      { input: { op: 'select', rel: 'id, name, city; 1, Ana, Oslo; 2, Ben, Rome; 3, Cy, Oslo', rel2: '', arg: 'city = Oslo' }, expect: { columns: ['id', 'name', 'city'], rows: [['1', 'Ana', 'Oslo'], ['3', 'Cy', 'Oslo']] } },
      { input: { op: 'project', rel: 'id, name, city; 1, Ana, Oslo; 2, Ben, Rome; 3, Cy, Oslo', rel2: '', arg: 'city' }, expect: { columns: ['city'], rows: [['Oslo'], ['Rome']] } },
      { input: { op: 'join', rel: 'id, name; 1, Ana; 2, Ben', rel2: 'id, city; 1, Oslo; 2, Rome', arg: '' }, expect: { columns: ['id', 'name', 'city'], rows: [['1', 'Ana', 'Oslo'], ['2', 'Ben', 'Rome']] } },
      { input: { op: 'select', rel: 'a, b; 1, 1; 1, 2', rel2: '', arg: 'a = b' }, expect: { columns: ['a', 'b'], rows: [['1', '1']] } },
      { input: { op: 'select', rel: 'id, name; 1, Ana', rel2: '', arg: 'name = Ben' }, expect: { columns: ['id', 'name'], rows: [] } },
    ],
  });

  /* ---------- 9. attribute closure ---------- */
  A.add({
    id: 'attribute-closure', name: 'Attribute closure', domain: 'db', skill: 'db.normal', view: 'table', family: 'Functional dependencies',
    summary: 'The closure of a set of attributes X, under a list of functional dependencies, is every attribute that X determines. Start with X. Whenever a dependency has its whole left side inside the closure, add its right side to the closure. Repeat the pass until a full pass adds nothing. The closure answers the basic questions of normalization: X determines A exactly when A is in the closure, and X is a superkey of the relation exactly when the closure holds every attribute of the relation.',
    complexity: [['Time, as written here', 'at most n passes, each checks m dependencies'], ['Note', 'a linear-time version exists (count the left-side attributes still missing); this one repeats passes'], ['Extra space', 'O(n)']],
    code: [
      'closure = the given attributes',
      'repeat until nothing changes:',
      '  for each dependency X -> Y, in the order listed:',
      '    if X is inside the closure: add Y to the closure',
      'done: the closure is the answer',
    ],
    inputs: [
      { key: 'fds', label: 'Dependencies, like "A B -> C; C -> D"', type: 'text', default: 'A B -> C; C -> D', max: 120 },
      { key: 'attrs', label: 'Attributes X to close, like "A B"', type: 'text', default: 'A B', max: 40 },
    ],
    presets: [
      { label: 'A chain: A -> B -> C', values: { fds: 'A -> B; B -> C', attrs: 'A' } },
      { label: 'Needs both attributes', values: { fds: 'A B -> C; C -> D', attrs: 'A' } },
    ],
    run({ fds, attrs }) {
      const F = parseFDs(fds), X = attrList(attrs), frames = [];
      const c = new Set(X);
      const state = F.map(() => ['-', '']);
      const show = (line, note, cur) => frames.push({
        line, note,
        cols: ['Dependency', 'Left side inside closure?', 'Adds'],
        rows: F.map((f, k) => [fdTxt(f), state[k][0], state[k][1]]),
        hl: cur == null ? {} : { [`${cur},0`]: 'active', [`${cur},1`]: 'active' },
        vars: { closure: sortedSet([...c]).join(' ') },
      });
      show(0, `Start with X = ${X.length ? sortedSet(X).join(' ') : '(nothing)'}.`, null);
      let changed = true;
      while (changed) {
        changed = false;
        for (let k = 0; k < F.length; k++) {
          const f = F[k], inside = f.lhs.every((a) => c.has(a));
          state[k] = [inside ? 'yes' : 'no', ''];
          show(2, `Is ${f.lhs.join(' ')} inside the closure? ${inside ? 'yes' : 'no'}.`, k);
          if (inside && f.rhs.some((a) => !c.has(a))) {
            const add = f.rhs.filter((a) => !c.has(a));
            add.forEach((a) => c.add(a));
            state[k] = ['yes', add.join(' ')];
            changed = true;
            show(3, `Add ${add.join(' ')} to the closure.`, k);
          }
        }
        show(1, changed ? 'Something changed, so go through the list again.' : 'Nothing changed on this pass.', null);
      }
      const result = sortedSet([...c]).join(' ');
      show(4, `Done: the closure is ${result || '(empty)'}.`, null);
      return { frames, result };
    },
    gen(r) {
      const U = ['A', 'B', 'C', 'D'];
      return { fds: genFDs(r, U, Math.floor(r() * 4)), attrs: pickLetters(r, U, 1 + Math.floor(r() * 3)).join(' ') };
    },
    tests: [
      { input: { fds: 'A -> B; B -> C', attrs: 'A' }, expect: 'A B C' },
      { input: { fds: 'A B -> C; C -> D', attrs: 'A B' }, expect: 'A B C D' },
      { input: { fds: 'A -> B; B -> C', attrs: 'C' }, expect: 'C' },
      { input: { fds: 'A -> B', attrs: '' }, expect: '' },
    ],
  });

  /* ---------- 10. candidate keys ---------- */
  A.add({
    id: 'candidate-keys', name: 'Finding candidate keys', domain: 'db', skill: 'db.normal', view: 'table', family: 'Functional dependencies',
    summary: 'A superkey is a set of attributes whose closure holds every attribute of the relation. A candidate key is a superkey that stops being one as soon as any attribute is removed: a minimal superkey. Keys can differ in size, so a candidate key is not always the smallest possible set. The tool tests subsets from the smallest up. Adding attributes to a superkey keeps it a superkey, so a superkey that contains a smaller key is marked not minimal. Attributes that appear in no dependency belong to every key.',
    complexity: [['Time, as written here', 'O(2^n) subsets, each with a closure: exhaustive'], ['Space', 'O(n)'], ['Note', 'one key can be found greedily in polynomial time; this tool lists them all by search']],
    code: [
      'for each attribute set S, smallest sets first:',
      '  compute closure(S); if it holds every attribute, S is a superkey',
      '  if no smaller set (S minus one attribute) is a superkey, S is a candidate key',
      'done: the candidate keys, smallest first',
    ],
    inputs: [
      { key: 'attrs', label: 'All attributes of the relation', type: 'text', default: 'A B C D', max: 40 },
      { key: 'fds', label: 'Dependencies, like "A B -> C; C -> D"', type: 'text', default: 'A B -> C; C -> D; D -> A', max: 120 },
    ],
    presets: [
      { label: 'One key: A', values: { attrs: 'A B C D', fds: 'A -> B; A -> C; A -> D' } },
      { label: 'No dependencies: all attributes', values: { attrs: 'A B C', fds: '' } },
    ],
    run({ attrs, fds }) {
      const U = attrList(attrs), F = parseFDs(fds), frames = [], rows = [];
      if (!U.length) throw new Error('give at least one attribute');
      F.forEach((f) => f.lhs.concat(f.rhs).forEach((a) => { if (!U.includes(a)) throw new Error(`${a} is not in the relation`); }));
      const sortedU = sortedSet(U);
      const show = (line, note, hl) => frames.push({
        line, note,
        cols: ['Attribute set S', 'Closure of S', 'Status'],
        rows: rows.map((r) => r.slice()), hl: hl || {},
      });
      show(0, `Try every set of attributes, smallest first. The relation has ${U.length} attribute(s).`, null);
      for (let s = 1; s <= sortedU.length; s++) {
        for (const S of combos(sortedU, s)) {
          const cl = closureOf(S, F);
          const sup = U.every((a) => cl.has(a));
          const key = sup && S.every((a) => !U.every((u) => closureOf(S.filter((x) => x !== a), F).has(u)));
          const status = key ? 'candidate key' : sup ? 'superkey, not minimal' : 'not a superkey';
          rows.push([S.join(' '), sortedSet([...cl]).join(' '), status]);
          show(key ? 2 : sup ? 1 : 0, `${S.join(' ')}: closure ${sortedSet([...cl]).join(' ')}. ${status}.`, { [`${rows.length - 1},2`]: key ? 'found' : sup ? 'pivot' : 'miss' });
        }
      }
      const keys = keysOf(U, F).map((k) => k.join(' '));
      frames.push({ line: 3, note: `Done: candidate keys ${keys.map((k) => `[${k}]`).join(' ')}.`, cols: ['Attribute set S', 'Closure of S', 'Status'], rows: rows.map((r) => r.slice()), hl: {} });
      return { frames, result: keys };
    },
    gen(r) {
      const U = ['A', 'B', 'C', 'D'].slice(0, 2 + Math.floor(r() * 3));
      return { attrs: U.join(' '), fds: genFDs(r, U, Math.floor(r() * 3)) };
    },
    tests: [
      { input: { attrs: 'A B C D', fds: 'A B -> C; C -> D; D -> A' }, expect: ['A B', 'B C', 'B D'] },
      { input: { attrs: 'A B C', fds: '' }, expect: ['A B C'] },
      { input: { attrs: 'A', fds: '' }, expect: ['A'] },
      { input: { attrs: 'A B C', fds: 'A -> B C; B -> A' }, expect: ['A', 'B'] },
    ],
  });

  /* ---------- 11. minimal cover ---------- */
  A.add({
    id: 'minimal-cover', name: 'Minimal cover of functional dependencies', domain: 'db', skill: 'db.normal', view: 'table', family: 'Functional dependencies',
    summary: 'A minimal cover is a smaller set of dependencies with the same closures as the original. Three steps get there. First, split every right side into single attributes. Second, drop any extraneous left-side attribute: one the dependency does not need, because its right side still follows without it. Third, drop any dependency that the others already imply. The result depends on the order you apply the steps, so this tool fixes the order: the listed order, left to right, and it says which dependency each step looked at.',
    complexity: [['Time', 'O(m² × n) closure checks, fine for small inputs'], ['Space', 'O(m + n)'], ['Result', 'not unique in general; this order is fixed']],
    code: [
      'step 1: split each right side into single attributes',
      'step 2: for each left attribute a, test whether the right side still follows without a',
      '  if it does, a is extraneous: drop it from the left side',
      'step 3: drop each dependency that the others already imply',
      'done: the cover, sorted',
    ],
    inputs: [
      { key: 'fds', label: 'Dependencies, like "A -> B C; B -> C"', type: 'text', default: 'A -> B C; A B -> C; B -> C', max: 120 },
    ],
    presets: [
      { label: 'Redundant dependency', values: { fds: 'A -> B; B -> C; A -> C' } },
      { label: 'Trivial and duplicate parts', values: { fds: 'A -> A B' } },
    ],
    run({ fds }) {
      const F = parseFDs(fds), frames = [];
      const txt = (f) => `${f.lhs.join(' ')} -> ${f.rhs}`;
      const W = coverSteps(F, (line, note, list, cur) => frames.push({
        line, note,
        cols: ['#', 'Dependency in the working list'],
        rows: list.map((f, k) => [String(k + 1), txt(f)]),
        hl: cur == null ? {} : { [`${cur},0`]: 'active', [`${cur},1`]: 'active' },
      }));
      const result = sortedSet(W.map((f) => `${sortedSet(f.lhs).join(' ')} -> ${f.rhs}`));
      frames.push({
        line: 4, note: `Done: the cover is ${result.length ? result.join('; ') : 'empty'}.`,
        cols: ['#', 'Dependency in the working list'],
        rows: W.map((f, k) => [String(k + 1), txt(f)]), hl: {},
      });
      return { frames, result };
    },
    gen(r) { return { fds: genFDs(r, ['A', 'B', 'C', 'D'], 1 + Math.floor(r() * 4)) }; },
    tests: [
      { input: { fds: 'A -> B C; A B -> C; B -> C' }, expect: ['A -> B', 'B -> C'] },
      { input: { fds: 'A -> B; B -> A' }, expect: ['A -> B', 'B -> A'] },
      { input: { fds: '' }, expect: [] },
      { input: { fds: 'A -> A B' }, expect: ['A -> B'] },
      { input: { fds: 'A -> B; B -> C; A -> C' }, expect: ['A -> B', 'B -> C'] },
    ],
  });

  /* ---------- 12. BCNF decomposition ---------- */
  A.add({
    id: 'bcnf-decompose', name: 'BCNF decomposition', domain: 'db', skill: 'db.normal', view: 'tree', family: 'Normalization',
    summary: 'A relation is in BCNF when every dependency that holds in it has a superkey on the left. A dependency that breaks this rule is a violation: its left side is not a superkey. To fix a violation X -> Y, split the relation into X with Y, and everything except Y. The two parts together keep the data, and each part has fewer attributes. Repeat on each part until every part is in BCNF. The tree shows each split. The split is lossless, but the dependencies may not all survive, which is the price BCNF pays and the reason 3NF exists.',
    complexity: [['Time', 'exponential in the attributes for the subset search; fine for small relations'], ['Result', 'depends on the order of checks; this order is fixed'], ['Space', 'O(number of splits)']],
    code: [
      'R is the whole relation; the work list starts with it',
      'find a violating X -> Y in R: the listed dependencies first, then smaller sets',
      'if none: R is in BCNF, keep it',
      'split R into X+Y and R minus Y; handle the left part first',
      'done: the leaves are the BCNF relations',
    ],
    inputs: [
      { key: 'attrs', label: 'All attributes of the relation', type: 'text', default: 'A B C', max: 40 },
      { key: 'fds', label: 'Dependencies, like "A -> B; B -> C"', type: 'text', default: 'A -> B; B -> C', max: 120 },
    ],
    presets: [
      { label: 'Chain of splits', values: { attrs: 'A B C D', fds: 'A -> B; B -> C; C -> D' } },
      { label: 'Already in BCNF', values: { attrs: 'A B C', fds: 'A B -> C' } },
    ],
    run({ attrs, fds }) {
      const U = attrList(attrs), F = parseFDs(fds), frames = [], leaves = [];
      F.forEach((f) => f.lhs.concat(f.rhs).forEach((a) => { if (!U.includes(a)) throw new Error(`${a} is not in the relation`); }));
      let nextId = 0;
      const newNode = (ats) => ({ id: 'n' + nextId++, attrs: sortedSet(ats), children: [], note: '' });
      const rootNode = newNode(U);
      const frameTree = (line, note, hl) => {
        const nodes = [];
        (function walk(nd) {
          nodes.push({ id: nd.id, label: nd.attrs.join(' '), children: nd.children.map((c) => c.id), note: nd.note });
          nd.children.forEach(walk);
        })(rootNode);
        frames.push({ line, note, root: rootNode.id, nodes, hl: hl || {} });
      };
      frameTree(0, `Start with the whole relation: ${sortedSet(U).join(' ')}.`, { [rootNode.id]: 'active' });
      const decompose = (nd) => {
        const v = findViolation(nd.attrs, F, (msg) => frameTree(1, msg, { [nd.id]: 'compare' }));
        if (!v) {
          nd.note = 'BCNF';
          leaves.push(nd.attrs.slice());
          frameTree(2, `${nd.attrs.join(' ')} is in BCNF: keep it as a final relation.`, { [nd.id]: 'final' });
          return;
        }
        nd.note = `split on ${v.X.join(' ')} -> ${v.Y.join(' ')}`;
        const left = newNode(v.X.concat(v.Y)), right = newNode(nd.attrs.filter((a) => !v.Y.includes(a)));
        nd.children = [left, right];
        frameTree(3, `Split ${nd.attrs.join(' ')} into ${left.attrs.join(' ')} and ${right.attrs.join(' ')}. Handle the left part first.`, { [nd.id]: 'pivot' });
        decompose(left);
        decompose(right);
      };
      decompose(rootNode);
      const result = leaves.slice().sort(cmpArr);
      frames.push({ line: 4, note: `Done: ${result.length} BCNF relation(s): ${result.map((x) => `{${x.join(' ')}}`).join(' ')}.`, root: rootNode.id, nodes: [{ id: rootNode.id, label: sortedSet(U).join(' '), children: [] }], hl: {} });
      return { frames, result };
    },
    gen(r) {
      const U = ['A', 'B', 'C', 'D'].slice(0, 3 + Math.floor(r() * 2));
      return { attrs: U.join(' '), fds: genFDs(r, U, Math.floor(r() * 3)) };
    },
    tests: [
      { input: { attrs: 'A B C', fds: 'A -> B; B -> C' }, expect: [['A', 'B'], ['B', 'C']] },
      { input: { attrs: 'A B C D', fds: 'A -> B; B -> C; C -> D' }, expect: [['A', 'B'], ['B', 'C'], ['C', 'D']] },
      { input: { attrs: 'A B C', fds: '' }, expect: [['A', 'B', 'C']] },
      { input: { attrs: 'A B', fds: 'A -> B' }, expect: [['A', 'B']] },
    ],
  });

  /* ---------- 13. lossless join test (chase) ---------- */
  A.add({
    id: 'lossless-chase', name: 'Lossless join test (chase)', domain: 'db', skill: 'db.normal', view: 'table', family: 'Normalization',
    summary: 'A decomposition is lossless when splitting a relation and joining the parts gives the original back, with no invented rows. The chase tests this with a table. Each part is a row. Each attribute is a column. Where a part has an attribute, its cell holds a distinguished symbol, a marker that the value is that attribute. Every other cell holds a unique symbol. Whenever two rows agree on the left side of a dependency, their right-side symbols must be equal, so the tool makes them equal. If some row ends up all distinguished, the split is lossless.',
    complexity: [['Time', 'O(rounds × m × p² × n), small for small inputs'], ['Space', 'O(p × n) for the tableau'], ['Meaning', 'lossless exactly when a row becomes all distinguished']],
    code: [
      'tableau: a row per part; distinguished symbol where the part has the attribute',
      'repeat until nothing changes:',
      '  for each FD X -> Y, and each pair of rows that agree on X:',
      '    make their Y symbols equal (keep a distinguished symbol)',
      'done: lossless if some row is all distinguished',
    ],
    inputs: [
      { key: 'attrs', label: 'All attributes of the relation', type: 'text', default: 'A B C', max: 40 },
      { key: 'fds', label: 'Dependencies, like "B -> C"', type: 'text', default: 'B -> C', max: 120 },
      { key: 'parts', label: 'Parts, separated by ;', type: 'text', default: 'A B; B C', max: 120 },
    ],
    presets: [
      { label: 'Lossy: no dependency', values: { fds: '', parts: 'A B; B C' } },
      { label: 'Lossless: A determines both', values: { fds: 'A -> B; A -> C', parts: 'A B; A C' } },
    ],
    run({ attrs, fds, parts }) {
      const U = attrList(attrs), F = parseFDs(fds);
      const P = String(parts == null ? '' : parts).split(';').map((s) => attrList(s)).filter((p) => p.length);
      F.forEach((f) => f.lhs.concat(f.rhs).forEach((a) => { if (!U.includes(a)) throw new Error(`${a} is not in the relation`); }));
      P.forEach((p) => p.forEach((a) => { if (!U.includes(a)) throw new Error(`${a} is not in the relation`); }));
      const isA = (sym, c) => sym === 'a' + U[c];
      const T = P.map((p, i) => U.map((a) => (p.includes(a) ? 'a' + a : 'b' + (i + 1) + a)));
      const labels = P.map((p, i) => `R${i + 1} = ${p.join(' ')}`);
      const frames = [];
      const show = (line, note, hl) => frames.push({
        line, note, cols: U.slice(), rowLabels: labels.slice(), corner: 'part',
        rows: T.map((r) => r.slice()), hl: hl || {},
      });
      show(0, 'Tableau: one row per part. A column holds the distinguished symbol where the part has that attribute, and a unique symbol elsewhere.', null);
      let changed = true;
      while (changed) {
        changed = false;
        show(1, 'Go through every dependency and every pair of rows again.', null);
        for (const f of F) {
          const L = f.lhs.map((a) => U.indexOf(a));
          show(2, `Check ${fdTxt(f)} on every pair of rows.`, null);
          for (let r = 0; r < T.length; r++) {
            for (let s = r + 1; s < T.length; s++) {
              if (!L.every((c) => T[r][c] === T[s][c])) continue;
              show(2, `${fdTxt(f)}: rows ${r + 1} and ${s + 1} agree on ${f.lhs.join(' ')}.`, null);
              for (const b of f.rhs) {
                const c = U.indexOf(b);
                if (T[r][c] === T[s][c]) continue;
                const x = T[r][c], y = T[s][c];
                const keep = isA(y, c) ? y : x, drop = keep === x ? y : x;
                const hl = {};
                T.forEach((row, q) => { if (row[c] === drop) { row[c] = keep; hl[`${q},${c}`] = 'write'; changed = true; } });
                show(3, `Make them equal on ${b}: ${drop} becomes ${keep}.`, hl);
              }
            }
          }
        }
        show(1, changed ? 'This pass changed something, so go around again.' : 'This pass changed nothing, so the chase is finished.', null);
      }
      const full =T.findIndex((row) => row.every((s, c) => isA(s, c)));
      const lossless = full >= 0;
      show(4, lossless ? `Row ${full + 1} is all distinguished, so the split is lossless.` : 'No row is all distinguished, so the split is lossy.', lossless ? rowHl(full, U.length, 'final') : null);
      return { frames, result: lossless };
    },
    gen(r) {
      const U = r() < 0.5 ? ['A', 'B', 'C'] : ['A', 'B', 'C', 'D'];
      const pick = () => U.filter(() => r() < 0.5);
      const p1 = pick(), p2 = pick();
      if (!p1.length) p1.push(U[0]);
      if (!p2.length) p2.push(U[U.length - 1]);
      U.forEach((a) => { if (!p1.includes(a) && !p2.includes(a)) p2.push(a); });
      return { attrs: U.join(' '), fds: genFDs(r, U, Math.floor(r() * 3)), parts: `${p1.join(' ')}; ${p2.join(' ')}` };
    },
    tests: [
      { input: { attrs: 'A B C', fds: 'B -> C', parts: 'A B; B C' }, expect: true },
      { input: { attrs: 'A B C', fds: '', parts: 'A B; B C' }, expect: false },
      { input: { attrs: 'A B C', fds: 'A -> B; A -> C', parts: 'A B; A C' }, expect: true },
      { input: { attrs: 'A B C', fds: 'A -> B', parts: 'A B; B C' }, expect: false },
      { input: { attrs: 'A B', fds: '', parts: 'A B' }, expect: true },
    ],
  });

  /* ---------- 14. 3NF synthesis ---------- */
  A.add({
    id: 'synthesis-3nf', name: '3NF synthesis', domain: 'db', skill: 'db.normal', view: 'table', family: 'Normalization',
    summary: 'Synthesis builds a 3NF decomposition straight from the dependencies, with no splitting. A scheme is a set of attributes that becomes one table. Take a minimal cover. For each dependency, make a scheme of its left side plus its right side, unless an existing scheme already holds both. If no scheme holds a candidate key, add one. Last, drop any scheme that sits inside another. The result keeps every dependency and is lossless, and each scheme is in 3NF. Unlike BCNF it never needs to give up a dependency.',
    complexity: [['Time', 'minimal cover plus a key search, fine for small inputs'], ['Space', 'O(number of schemes × n)'], ['Guarantees', 'dependency preserving, lossless, in 3NF']],
    code: [
      'compute a minimal cover G of the dependencies',
      'for each X -> A in G: add X + A unless a scheme already holds it',
      'if no scheme holds a candidate key: add the first candidate key',
      'drop every scheme that is inside another scheme',
      'done: the schemes, sorted',
    ],
    inputs: [
      { key: 'attrs', label: 'All attributes of the relation', type: 'text', default: 'A B C D', max: 40 },
      { key: 'fds', label: 'Dependencies, like "A -> B; C -> D"', type: 'text', default: 'A -> B; C -> D', max: 120 },
    ],
    presets: [
      { label: 'Classic chain', values: { attrs: 'A B C', fds: 'A -> B; B -> C' } },
      { label: 'Adds a key scheme', values: { attrs: 'A B C D', fds: 'A -> B; C -> D' } },
    ],
    run({ attrs, fds }) {
      const U = attrList(attrs), F = parseFDs(fds), frames = [], sch = [];
      F.forEach((f) => f.lhs.concat(f.rhs).forEach((a) => { if (!U.includes(a)) throw new Error(`${a} is not in the relation`); }));
      const show = (line, note, list) => {
        const L = list || sch;
        frames.push({ line, note, cols: ['#', 'Scheme'], rows: L.map((s, k) => [String(k + 1), s.join(' ')]), hl: {} });
      };
      const G = coverSteps(F, noop);
      show(0, `Minimal cover G: ${G.map((f) => `${sortedSet(f.lhs).join(' ')} -> ${f.rhs}`).join('; ') || 'empty'}.`);
      G.forEach((f) => {
        const X = sortedSet(f.lhs.concat([f.rhs]));
        show(1, `Next, ${X.join(' ')} from ${f.lhs.join(' ')} -> ${f.rhs}: is it already inside a scheme?`);
        const holder = sch.find((s) => X.every((a) => s.includes(a)));
        if (holder) show(1, `${X.join(' ')} already fits in the scheme ${holder.join(' ')}: no new scheme.`);
        else { sch.push(X); show(1, `No scheme holds ${X.join(' ')}: add it.`); }
      });
      const K = keysOf(U, F)[0];
      if (!sch.some((s) => K.every((a) => s.includes(a)))) {
        sch.push(K);
        show(2, `No scheme holds a candidate key: add the first one, ${K.join(' ')}.`);
      } else {
        show(2, `A scheme already holds the candidate key ${K.join(' ')}: nothing to add.`);
      }
      const S = sch.slice();
      for (let i = 0; i < S.length; ) {
        const inside = S.some((t, j) => j !== i && S[i].every((a) => t.includes(a)) && (S[i].length < t.length || j < i));
        if (inside) { show(3, `${S[i].join(' ')} is inside another scheme: drop it.`, S); S.splice(i, 1); } else { show(3, `${S[i].join(' ')} is not inside another scheme: keep it.`, S); i++; }
      }
      const result = S.map((s) => s.slice()).sort(cmpArr);
      show(4, `Done: ${result.length} scheme(s): ${result.map((x) => `{${x.join(' ')}}`).join(' ')}.`, result);
      return { frames, result };
    },
    gen(r) {
      const U = ['A', 'B', 'C', 'D'].slice(0, 3 + Math.floor(r() * 2));
      return { attrs: U.join(' '), fds: genFDs(r, U, Math.floor(r() * 3)) };
    },
    tests: [
      { input: { attrs: 'A B C D', fds: 'A -> B; C -> D' }, expect: [['A', 'B'], ['A', 'C'], ['C', 'D']] },
      { input: { attrs: 'A B C', fds: 'A -> B; B -> C' }, expect: [['A', 'B'], ['B', 'C']] },
      { input: { attrs: 'A B', fds: '' }, expect: [['A', 'B']] },
      { input: { attrs: 'A B C', fds: 'A -> B; A -> C' }, expect: [['A', 'B'], ['A', 'C']] },
      { input: { attrs: 'A B', fds: 'A -> B; B -> A' }, expect: [['A', 'B']] },
    ],
  });
})();

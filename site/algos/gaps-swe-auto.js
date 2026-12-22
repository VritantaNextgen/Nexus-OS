/* Algorithm Lab, group gaps-swe-auto: test design, scheduling, replication, compression, parsing and debugging.
   Contract: docs/ALGO_BRIEF.md. The exact rules for every entry are in docs/algo_specs/gaps-swe-auto.md. */
(function () {
  'use strict';
  const A = (typeof window !== 'undefined' ? window : globalThis).NXALGO;
  const { H } = A;
  const r2 = (x) => Math.round(x * 100) / 100;
  const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

  /* ---------- table: boundary value analysis ---------- */
  const BVA_POS = {
    'min-1': 'one below the lower edge',
    min: 'the lower edge itself',
    'min+1': 'one above the lower edge',
    nominal: 'the middle of the range',
    'max-1': 'one below the upper edge',
    max: 'the upper edge itself',
    'max+1': 'one above the upper edge',
  };
  const BVA_COLS = ['Range', 'Test', 'Value', 'Position', 'Expected'];
  A.add({
    id: 'boundary-value-analysis', name: 'Boundary value analysis', domain: 'swe', skill: 'swe.testing', view: 'table', family: 'Test design',
    summary: 'Many bugs sit at the edges of an input range, for example where a "<" should have been "<=" or an off-by-one slipped in.Boundary value analysis picks test values right at each edge and just either side of it, plus one nominal value in the middle. For one range this gives seven values. A value between min and max should be accepted, and a value outside them rejected.',
    complexity: [['Tests per range', '7 values (3 at each edge, plus the middle)'], ['Time', 'O(number of ranges)'], ['Finds', 'off-by-one and comparison-operator faults at the edges']],
    legend: { active: 'current test', hit: 'should be accepted', miss: 'should be rejected' },
    code: ['check each range: if min > max, stop (an empty range has no answer)', 'for each range: nominal = floor((min + max) / 2)', 'test min-1, min, min+1, nominal, max-1, max, max+1', 'expected: accepted when min <= value <= max, else rejected', 'done: the cases, in table order'],
    inputs: [
      { key: 'ranges', label: 'Number of ranges', type: 'choice', options: [['1', 'One range'], ['2', 'Two ranges']], default: '2' },
      { key: 'min1', label: 'Range 1: min', type: 'int', default: '1', lo: -500, hi: 500 },
      { key: 'max1', label: 'Range 1: max', type: 'int', default: '10', lo: -500, hi: 500 },
      { key: 'min2', label: 'Range 2: min (used with two ranges)', type: 'int', default: '100', lo: -500, hi: 500 },
      { key: 'max2', label: 'Range 2: max (used with two ranges)', type: 'int', default: '200', lo: -500, hi: 500 },
    ],
    presets: [
      { label: 'Single value range (min = max)', values: { ranges: '1', min1: '5', max1: '5' } },
      { label: 'Two ranges, one negative', values: { ranges: '2', min1: '1', max1: '10', min2: '-5', max2: '-1' } },
      { label: 'Empty range (min above max)', values: { ranges: '1', min1: '9', max1: '3' } },
    ],
    run({ ranges, min1, max1, min2, max2 }) {
      const R = ranges === '2' ? [[min1, max1], [min2, max2]] : [[min1, max1]];
      const cases = [], frames = [];
      const rowsOf = () => cases.map((c) => [c.range, c.label, c.value, BVA_POS[c.label], c.expected ? 'accepted' : 'rejected']);
      const table = (hl) => ({ view: 'table', cols: BVA_COLS, rows: rowsOf(), hl: hl || {} });
      const empty = R.findIndex(([lo, hi]) => lo > hi);
      if (empty >= 0) {
        frames.push(Object.assign({ line: 0, note: `Range ${empty + 1} has min ${R[empty][0]} above max ${R[empty][1]}, so it is empty. An empty range has no edges to test, so the answer is null.` }, table()));
        frames.push(Object.assign({ line: 4, note: 'Stop: no test values are produced.' }, table()));
        return { frames, result: null };
      }
      frames.push(Object.assign({ line: 0, note: `Start with ${plural(R.length, 'range')}. Each range gets seven values: three at the lower edge, the middle, and three at the upper edge.` }, table()));
      R.forEach(([lo, hi], k) => {
        const nom = Math.floor((lo + hi) / 2);
        const list = [['min-1', lo - 1], ['min', lo], ['min+1', lo + 1], ['nominal', nom], ['max-1', hi - 1], ['max', hi], ['max+1', hi + 1]];
        list.forEach(([label, value]) => {
          const expected = value >= lo && value <= hi;
          cases.push({ range: k + 1, label, value, expected });
          const i = cases.length - 1;
          const hl = {};
          for (let j = 0; j < 4; j++) hl[`${i},${j}`] = 'active';
          hl[`${i},4`] = expected ? 'hit' : 'miss';
          frames.push(Object.assign({ line: 2, note: `Range ${k + 1}, ${label} = ${value}: ${BVA_POS[label]}, so it should be ${expected ? 'accepted' : 'rejected'}.` }, table(hl)));
        });
      });
      frames.push(Object.assign({ line: 4, note: `Done: ${plural(cases.length, 'test value')}. Each one should be accepted or rejected as the table says.` }, table()));
      return { frames, result: cases.map((c) => ({ range: c.range, label: c.label, value: c.value, expected: c.expected })) };
    },
    gen(r) {
      const pair = () => { const lo = Math.floor(r() * 41) - 20; return [lo, lo + Math.floor(r() * 21)]; };
      const [a, b] = pair(), [c, d] = pair();
      return { ranges: r() < 0.5 ? '1' : '2', min1: a, max1: b, min2: c, max2: d };
    },
    tests: [
      { input: { ranges: '1', min1: 1, max1: 10, min2: 0, max2: 0 }, expect: [
        { range: 1, label: 'min-1', value: 0, expected: false }, { range: 1, label: 'min', value: 1, expected: true },
        { range: 1, label: 'min+1', value: 2, expected: true }, { range: 1, label: 'nominal', value: 5, expected: true },
        { range: 1, label: 'max-1', value: 9, expected: true }, { range: 1, label: 'max', value: 10, expected: true },
        { range: 1, label: 'max+1', value: 11, expected: false }] },
      { input: { ranges: '1', min1: 5, max1: 5, min2: 0, max2: 0 }, expect: [
        { range: 1, label: 'min-1', value: 4, expected: false }, { range: 1, label: 'min', value: 5, expected: true },
        { range: 1, label: 'min+1', value: 6, expected: false }, { range: 1, label: 'nominal', value: 5, expected: true },
        { range: 1, label: 'max-1', value: 4, expected: false }, { range: 1, label: 'max', value: 5, expected: true },
        { range: 1, label: 'max+1', value: 6, expected: false }] },
      { input: { ranges: '2', min1: -5, max1: -1, min2: 100, max2: 102 }, expect: [
        { range: 1, label: 'min-1', value: -6, expected: false }, { range: 1, label: 'min', value: -5, expected: true },
        { range: 1, label: 'min+1', value: -4, expected: true }, { range: 1, label: 'nominal', value: -3, expected: true },
        { range: 1, label: 'max-1', value: -2, expected: true }, { range: 1, label: 'max', value: -1, expected: true },
        { range: 1, label: 'max+1', value: 0, expected: false },
        { range: 2, label: 'min-1', value: 99, expected: false }, { range: 2, label: 'min', value: 100, expected: true },
        { range: 2, label: 'min+1', value: 101, expected: true }, { range: 2, label: 'nominal', value: 101, expected: true },
        { range: 2, label: 'max-1', value: 101, expected: true }, { range: 2, label: 'max', value: 102, expected: true },
        { range: 2, label: 'max+1', value: 103, expected: false }] },
      { input: { ranges: '1', min1: 7, max1: 3, min2: 0, max2: 0 }, expect: null },
    ],
  });

  /* ---------- table: equivalence class partitioning ---------- */
  A.add({
    id: 'equivalence-partitioning', name: 'Equivalence class partitioning', domain: 'swe', skill: 'swe.testing', view: 'table', family: 'Test design',
    summary: 'Inputs in the same class should be handled the same way, so one test from each class stands for the whole class. For a field that accepts whole numbers from lo to hi there are three classes: below lo (rejected), from lo to hi (accepted) and above hi (rejected). Pick one representative from each class, then sort each sample value into the one class it belongs to.',
    complexity: [['Tests', 'one per class (3 here)'], ['Time', 'O(number of sample values)'], ['Assumes', 'every value falls in exactly one class']],
    legend: { active: 'class that the sample value fell into' },
    code: ['if lo > hi, stop: there is no valid class (null)', 'classes: below lo | lo to hi | above hi', 'representatives: lo - 1, floor((lo + hi) / 2), hi + 1', 'for each sample value: put it in the class whose rule it meets', 'done: the representatives and the class of each sample'],
    inputs: [
      { key: 'lo', label: 'Lowest accepted value (lo)', type: 'int', default: '1', lo: -500, hi: 500 },
      { key: 'hi', label: 'Highest accepted value (hi)', type: 'int', default: '100', lo: -500, hi: 500 },
      { key: 'values', label: 'Sample values (whole numbers)', type: 'numbers', default: '0 1 50 100 101 -3 2 99', max: 12, int: true, lo: -500, hi: 500 },
    ],
    presets: [
      { label: 'Age 18 to 65', values: { lo: '18', hi: '65', values: '17 18 40 65 66' } },
      { label: 'One allowed value', values: { lo: '7', hi: '7', values: '6 7 8' } },
      { label: 'Empty range (lo above hi)', values: { lo: '9', hi: '3', values: '5' } },
    ],
    run({ lo, hi, values }) {
      const cols = ['Class', 'Rule', 'Representative', 'Sample values so far'];
      const names = ['below', 'valid', 'above'];
      const rule = { below: 'value < lo', valid: 'lo <= value <= hi', above: 'value > hi' };
      const frames = [];
      if (lo > hi) {
        frames.push({ line: 0, note: `lo ${lo} is above hi ${hi}, so the valid class is empty and there is no partition. The answer is null.`, view: 'table', cols, rows: [], hl: {} });
        frames.push({ line: 4, note: 'Stop: no classes are made.', view: 'table', cols, rows: [], hl: {} });
        return { frames, result: null };
      }
      const rep = { below: lo - 1, valid: Math.floor((lo + hi) / 2), above: hi + 1 };
      const members = { below: [], valid: [], above: [] };
      const classOf = (v) => (v < lo ? 'below' : v > hi ? 'above' : 'valid');
      const tbl = (cur) => {
        const hl = {};
        if (cur) for (let j = 0; j < cols.length; j++) hl[`${names.indexOf(cur)},${j}`] = 'active';
        return { view: 'table', cols, rows: names.map((n) => [n, rule[n], rep[n], members[n].length ? members[n].join(' ') : '(none yet)']), hl };
      };
      frames.push(Object.assign({ line: 1, note: `Three classes for lo ${lo} and hi ${hi}: below, valid and above. Each class gets one representative.` }, tbl(null)));
      values.forEach((v) => {
        const cls = classOf(v);
        members[cls].push(v);
        const where = cls === 'below' ? 'is below lo' : cls === 'above' ? 'is above hi' : 'is between lo and hi';
        frames.push(Object.assign({ line: 3, note: `${v} ${where}, so it goes in the ${cls} class.` }, tbl(cls)));
      });
      frames.push(Object.assign({ line: 4, note: `Done: three classes, ${plural(values.length, 'sample value')} placed.` }, tbl(null)));
      return { frames, result: { representatives: { below: rep.below, valid: rep.valid, above: rep.above }, assigned: values.map(classOf) } };
    },
    gen(r) {
      const lo = Math.floor(r() * 21) - 10, hi = lo + Math.floor(r() * 15);
      return { lo, hi, values: H.ints(r, Math.floor(r() * 7), -15, 25) };
    },
    tests: [
      { input: { lo: 18, hi: 65, values: [17, 18, 40, 65, 66] }, expect: { representatives: { below: 17, valid: 41, above: 66 }, assigned: ['below', 'valid', 'valid', 'valid', 'above'] } },
      { input: { lo: 7, hi: 7, values: [6, 7, 8] }, expect: { representatives: { below: 6, valid: 7, above: 8 }, assigned: ['below', 'valid', 'above'] } },
      { input: { lo: 1, hi: 100, values: [] }, expect: { representatives: { below: 0, valid: 50, above: 101 }, assigned: [] } },
      { input: { lo: 5, hi: 3, values: [4] }, expect: null },
    ],
  });

  /* ---------- graph: branch coverage over a control-flow graph ---------- */
  A.add({
    id: 'branch-coverage', name: 'Branch coverage from a control-flow graph', domain: 'swe', skill: 'swe.testing', view: 'graph', family: 'Test design',
    summary: 'A control-flow graph has blocks of code as nodes and possible next steps as arrows. A decision node has two or more arrows out, and each of those arrows is a branch. Branch coverage asks whether every branch was taken by at least one test path. Replay the given paths one step at a time, mark each branch you take, then report what is still untested and the share that was taken.',
    complexity: [['Time', 'O(branches + steps in all paths)'], ['Extra space', 'O(edges)'], ['Measures', 'branch coverage, a stronger test than statement coverage (which only asks that each statement runs at least once)']],
    legend: { active: 'step being replayed', done: 'branch taken by a test', frontier: 'branch not yet taken' },
    code: ['branches = every arrow leaving a node with 2 or more arrows out', 'for each test path (every step must be an arrow, else stop with null):', '  for each step u -> v in the path:', '    if u -> v is a branch not yet taken, mark it taken', 'percent = 100 × taken branches ÷ all branches (100 if there are none)', 'done: list the taken and untaken branches'],
    inputs: [
      { key: 'edges', label: 'Arrows (A-B means A to B)', type: 'edges', default: 'S-A, A-B, A-C, B-D, C-D, D-E, D-A', max: 30 },
      { key: 'paths', label: 'Test paths (nodes separated by spaces, paths by semicolons)', type: 'text', default: 'S A B D E; S A C D E', max: 160 },
    ],
    presets: [
      { label: 'Only the first path', values: { paths: 'S A B D E' } },
      { label: 'A path that uses a missing arrow', values: { paths: 'S A D' } },
    ],
    run({ edges, paths }) {
      const seen = new Set(), E = [];
      edges.forEach(([u, v]) => { const k = H.ek(u, v, true); if (!seen.has(k)) { seen.add(k); E.push([u, v, 1]); } });
      const outs = {};
      E.forEach(([u, v]) => { (outs[u] = outs[u] || []).push(v); });
      const outDeg = (u) => (outs[u] || []).length;
      const branches = E.filter(([u]) => outDeg(u) >= 2).map(([u, v]) => H.ek(u, v, true)).sort();
      const branchSet = new Set(branches);
      const nodes = H.nodesOf(E);
      const hasEdge = (u, v) => seen.has(H.ek(u, v, true));
      const pathList = String(paths == null ? '' : paths).split(';').map((s) => s.trim()).filter(Boolean).map((s) => s.split(/\s+/));
      const frames = [], hlE = {}, taken = new Set();
      branches.forEach((k) => { hlE[k] = 'frontier'; });
      const snap = (line, note, nodeHl) => frames.push({ line, note, nodes: nodes.map((id) => ({ id })), edges: E, directed: true, weighted: false, nodeHl: nodeHl || {}, edgeHl: Object.assign({}, hlE), side: [{ label: 'Taken so far', items: [...taken].sort() }] });
      snap(0, `The graph has ${plural(E.length, 'arrow')}. ${plural(branches.length, 'arrow')} leave a decision node, so each of them is a branch that needs a test.`, {});
      const badIdx = pathList.findIndex((p) => {
        if (p.length < 2) return true;
        for (let i = 0; i < p.length - 1; i++) if (!hasEdge(p[i], p[i + 1])) return true;
        return false;
      });
      if (badIdx >= 0) {
        snap(1, `Path ${badIdx + 1} needs at least two nodes, and every step must be an arrow of the graph. Path ${badIdx + 1} breaks that rule, so the answer is null.`, {});
        return { frames, result: null };
      }
      let steps = 0;
      pathList.forEach((p, pi) => {
        for (let i = 0; i < p.length - 1; i++) {
          const u = p[i], v = p[i + 1], k = H.ek(u, v, true);
          const isBr = branchSet.has(k);
          let note;
          if (!isBr) note = `Path ${pi + 1}: ${u} to ${v}. ${u} has only one way out, so this arrow is not a branch.`;
          else if (taken.has(k)) note = `Path ${pi + 1}: ${u} to ${v} is a branch, already covered by an earlier step.`;
          else note = `Path ${pi + 1}: ${u} to ${v} is a branch that no earlier step took, so it is now covered.`;
          if (isBr) hlE[k] = 'active';
          snap(isBr ? 3 : 2, note, { [u]: 'active', [v]: 'visited' });
          if (isBr) { hlE[k] = 'done'; taken.add(k); }
          steps++;
        }
      });
      const covered = branches.filter((k) => taken.has(k));
      const uncovered = branches.filter((k) => !taken.has(k));
      const percent = branches.length ? r2((100 * covered.length) / branches.length) : 100;
      snap(4, branches.length ? `${covered.length} of ${branches.length} branches are covered: ${percent}%.` : 'There are no branches, so coverage is 100% by definition.', {});
      snap(5, `Done. Untested branches: ${uncovered.length ? uncovered.join(', ') : 'none'}.`, {});
      return { frames, result: { branches, covered, uncovered, percent, steps } };
    },
    gen(r) {
      const names = ['S', 'A', 'B', 'C', 'E'];
      const E = [['S', 'A', 1]], set = new Set(['S>A']);
      const want = 4 + Math.floor(r() * 4);
      for (let guard = 0; E.length < want && guard < 40; guard++) {
        const u = names[Math.floor(r() * names.length)], v = names[Math.floor(r() * names.length)];
        if (u === v || set.has(`${u}>${v}`)) continue;
        set.add(`${u}>${v}`); E.push([u, v, 1]);
      }
      const outs = {};
      E.forEach(([u, v]) => { (outs[u] = outs[u] || []).push(v); });
      const walks = [];
      const count = 1 + Math.floor(r() * 3);
      for (let k = 0; k < count; k++) {
        const p = ['S'];
        while (p.length < 6 && outs[p[p.length - 1]]) {
          const nx = outs[p[p.length - 1]];
          p.push(nx[Math.floor(r() * nx.length)]);
        }
        if (p.length >= 2) walks.push(p.join(' '));
      }
      return { edges: E, paths: walks.join('; ') };
    },
    tests: [
      { input: { edges: [['S', 'A', 1], ['A', 'B', 1], ['A', 'C', 1], ['B', 'D', 1], ['C', 'D', 1], ['D', 'E', 1], ['D', 'A', 1]], paths: 'S A B D E; S A C D E' },
        expect: { branches: ['A>B', 'A>C', 'D>A', 'D>E'], covered: ['A>B', 'A>C', 'D>E'], uncovered: ['D>A'], percent: 75, steps: 8 } },
      { input: { edges: [['S', 'A', 1], ['A', 'E', 1]], paths: 'S A E' },
        expect: { branches: [], covered: [], uncovered: [], percent: 100, steps: 2 } },
      { input: { edges: [['S', 'A', 1], ['A', 'B', 1], ['A', 'C', 1], ['B', 'E', 1], ['C', 'E', 1]], paths: 'S A B E; S A C E' },
        expect: { branches: ['A>B', 'A>C'], covered: ['A>B', 'A>C'], uncovered: [], percent: 100, steps: 6 } },
      { input: { edges: [['S', 'A', 1], ['A', 'B', 1], ['A', 'C', 1], ['B', 'D', 1], ['C', 'D', 1], ['D', 'E', 1], ['D', 'A', 1]], paths: '' },
        expect: { branches: ['A>B', 'A>C', 'D>A', 'D>E'], covered: [], uncovered: ['A>B', 'A>C', 'D>A', 'D>E'], percent: 0, steps: 0 } },
      { input: { edges: [['S', 'A', 1], ['A', 'B', 1], ['A', 'C', 1], ['B', 'D', 1], ['C', 'D', 1], ['D', 'E', 1], ['D', 'A', 1]], paths: 'S B' }, expect: null },
    ],
  });

  /* ---------- table: mutation testing ---------- */
  const MUT_ORIG = (a, b) => (a < b ? -1 : a === b ? 0 : 1);
  const MUTANTS = [
    { id: 'M1', change: 'first test: "<" becomes "<="', f: (a, b) => (a <= b ? -1 : a === b ? 0 : 1) },
    { id: 'M2', change: 'second test: "==" becomes "!="', f: (a, b) => (a < b ? -1 : a !== b ? 0 : 1) },
    { id: 'M3', change: 'first return: -1 becomes 1', f: (a, b) => (a < b ? 1 : a === b ? 0 : 1) },
    { id: 'M4', change: 'second return: 0 becomes 1', f: (a, b) => (a < b ? -1 : a === b ? 1 : 1) },
    { id: 'M5', change: 'first test: "<" becomes ">"', f: (a, b) => (a > b ? -1 : a === b ? 0 : 1) },
    { id: 'M6', change: 'last return: 1 becomes 0', f: (a, b) => (a < b ? -1 : a === b ? 0 : 0) },
  ];
  const MCOLS = ['Mutant', 'Change', 'Killed by test', 'Status'];
  A.add({
    id: 'mutation-testing', name: 'Mutation testing: mutants and kill rate', domain: 'swe', skill: 'swe.testing', view: 'table', family: 'Test quality',
    summary: 'Mutation testing checks the tests themselves. Make small deliberate changes to the code, one at a time, and call each changed copy a mutant. A test set kills a mutant when some test gives a different answer from the original. Mutants that no test kills survive, and they can show gaps in the tests. Some survivors are equivalent mutants: the change never alters an answer, so no test could catch it. The kill rate is the share of mutants killed.',
    complexity: [['Time', 'O(mutants × tests)'], ['Extra space', 'O(1)'], ['Measures', 'kill rate: the share of mutants the tests catch']],
    legend: { active: 'current row' },
    code: ['for each mutant m:', '  for each test pair (a, b), in order:', '    if m(a, b) differs from the original(a, b): m is killed; stop here', '  if no test pair differs: m survives', 'kill rate = killed mutants ÷ all mutants × 100'],
    inputs: [{ key: 'tests', label: 'Test pairs a b, separated by semicolons', type: 'text', default: '1 2; 3 1', max: 80 }],
    presets: [
      { label: 'Equal pair catches the equal-case mutants', values: { tests: '2 2; 1 2; 3 1' } },
      { label: 'Only an equal pair', values: { tests: '5 5' } },
      { label: 'Bad text (three numbers)', values: { tests: '1 2 3' } },
    ],
    run({ tests }) {
      const frames = [];
      const pieces = String(tests == null ? '' : tests).split(';').map((s) => s.trim()).filter(Boolean);
      const T = [];
      for (const p of pieces) {
        const t = p.split(/\s+/);
        if (t.length !== 2 || !t.every((x) => /^-?\d+$/.test(x) && Math.abs(Number(x)) <= 99)) {
          frames.push({ line: 0, note: 'Each test pair needs two whole numbers from -99 to 99, and pairs are separated by semicolons. This text breaks that rule, so the answer is null.', view: 'table', cols: MCOLS, rows: [], hl: {} });
          frames.push({ line: 4, note: 'Stop: no mutants are run.', view: 'table', cols: MCOLS, rows: [], hl: {} });
          return { frames, result: null };
        }
        T.push([Number(t[0]), Number(t[1])]);
      }
      const killedBy = MUTANTS.map(() => null), done = MUTANTS.map(() => false);
      const testRows = T.map((p, j) => [j + 1, p[0], p[1], MUT_ORIG(p[0], p[1])]);
      const rowsOf = (cur) => MUTANTS.map((m, i) => [m.id, m.change, killedBy[i] == null ? '-' : killedBy[i],
        killedBy[i] != null ? 'killed' : done[i] ? 'alive' : i === cur ? 'testing' : 'waiting']);
      const snap = (line, note, cur) => {
        const hl = {};
        if (cur != null) for (let j = 0; j < 4; j++) hl[`${cur},${j}`] = 'active';
        frames.push({ line, note, view: 'table', cols: MCOLS, rows: rowsOf(cur), hl, also: [{ view: 'table', title: 'Test set', cols: ['Test', 'a', 'b', 'Original gives'], rows: testRows.map((x) => x.slice()) }] });
      };
      snap(0, `The original returns -1 when a < b, 0 when a = b and 1 when a > b. There are ${plural(MUTANTS.length, 'mutant')} and ${plural(T.length, 'test pair')}.`, null);
      MUTANTS.forEach((m, i) => {
        snap(1, `Mutant ${m.id}: ${m.change}. Run the test pairs in order until one shows a different answer.`, i);
        let k = null;
        for (let j = 0; j < T.length && k === null; j++) {
          const a = T[j][0], b = T[j][1], o = MUT_ORIG(a, b), x = m.f(a, b);
          if (o !== x) {
            k = j + 1; killedBy[i] = k; done[i] = true;
            snap(2, `Test ${k}, (${a}, ${b}): the original gives ${o} and ${m.id} gives ${x}. They differ, so ${m.id} is killed.`, i);
          } else {
            snap(2, `Test ${j + 1}, (${a}, ${b}): both give ${o}. The same answer, so keep going.`, i);
          }
        }
        if (k === null) { done[i] = true; snap(3, `No test pair gives a different answer, so ${m.id} survives.`, i); }
      });
      const killed = killedBy.filter((x) => x !== null).length;
      const rate = r2((100 * killed) / MUTANTS.length);
      snap(4, `Killed ${killed} of ${MUTANTS.length} mutants: kill rate ${rate}%.`, null);
      return { frames, result: { killedBy: killedBy.slice(), killed, rate } };
    },
    gen(r) {
      const count = Math.floor(r() * 4), parts = [];
      for (let i = 0; i < count; i++) {
        const v = H.ints(r, 2, -3, 3);
        parts.push(`${v[0]} ${v[1]}`);
      }
      return { tests: parts.join('; ') };
    },
    tests: [
      { input: { tests: '1 2; 3 1' }, expect: { killedBy: [null, 2, 1, null, 1, 2], killed: 4, rate: 66.67 } },
      { input: { tests: '2 2; 1 2; 3 1' }, expect: { killedBy: [1, 1, 2, 1, 2, 3], killed: 6, rate: 100 } },
      { input: { tests: '' }, expect: { killedBy: [null, null, null, null, null, null], killed: 0, rate: 0 } },
      { input: { tests: '5 5' }, expect: { killedBy: [1, 1, null, 1, null, null], killed: 3, rate: 50 } },
      { input: { tests: '1 2 3' }, expect: null },
    ],
  });

  /* ---------- gantt: critical path method ---------- */
  function parseActs(text) {
    const pieces = String(text == null ? '' : text).split(',').map((s) => s.trim()).filter(Boolean);
    if (!pieces.length) return null;
    const acts = {}, names = [];
    for (const p of pieces) {
      const t = p.split(/\s+/);
      if (t.length < 2 || !/^[A-Z]$/.test(t[0]) || !/^\d+$/.test(t[1])) return null;
      const d = Number(t[1]);
      if (d < 1 || d > 20 || acts[t[0]]) return null;
      const deps = t.slice(2);
      if (!deps.every((x) => /^[A-Z]$/.test(x))) return null;
      acts[t[0]] = { name: t[0], d, deps: [...new Set(deps)] };
      names.push(t[0]);
    }
    if (names.some((n) => acts[n].deps.some((x) => !acts[x]))) return null;
    const done = new Set(), topo = [];
    while (topo.length < names.length) {
      const ready = names.filter((n) => !done.has(n) && acts[n].deps.every((x) => done.has(x))).sort();
      if (!ready.length) return null;
      topo.push(ready[0]);
      done.add(ready[0]);
    }
    return { acts, names, topo };
  }
  A.add({
    id: 'critical-path', name: 'Critical path method (earliest, latest, slack)', domain: 'swe', skill: 'swe.sdlc', view: 'gantt', family: 'Scheduling',
    summary: 'A project is a set of activities, and some must wait for others. The forward pass finds the earliest start and finish of each activity. The backward pass finds the latest start and finish that still keep the project on time. Slack is the difference. Activities with no slack are critical, and a chain of them from start to finish is the critical path. Delaying any critical activity delays the whole project.',
    complexity: [['Time', 'O(V + E) for the two passes (the simpler ordering step used here is slower, but fine at this size)'], ['Extra space', 'O(V)'], ['Finds', 'the longest chain of dependent work, which sets the project length']],
    legend: { active: 'activity in this step' },
    code: ['order the activities so each comes after its dependencies', 'forward pass, in that order:', '  ES = largest EF of its dependencies (0 if none); EF = ES + duration', 'project length D = largest EF', 'backward pass, in reverse order:', '  LF = smallest LS of its successors (D if none); LS = LF − duration', 'slack = LS − ES; slack 0 means critical', 'critical path: start at a critical activity with ES 0, then follow critical successors that start when the last one ends', 'done: the schedule and the path'],
    inputs: [{ key: 'acts', label: 'Activities: name duration, then the names it depends on', type: 'text', default: 'A 3, B 2 A, C 4 A, D 1 B C, E 3 C, F 2 D E', max: 120 }],
    presets: [
      { label: 'Two equal chains (a tie)', values: { acts: 'A 2, B 2' } },
      { label: 'Parallel branches', values: { acts: 'A 4, B 2, C 3 A, D 2 B' } },
      { label: 'A loop (no schedule)', values: { acts: 'A 1 B, B 2 A' } },
    ],
    run({ acts }) {
      const frames = [];
      const cols = ['Activity', 'Duration', 'Depends on', 'ES', 'EF', 'LS', 'LF', 'Slack'];
      const P = parseActs(acts);
      if (!P) {
        frames.push({ line: 0, note: 'The list does not parse, or two activities depend on each other in a loop. There is no schedule, so the answer is null.', view: 'table', cols, rows: [], hl: {} });
        frames.push({ line: 8, note: 'Stop: no schedule is built.', view: 'table', cols, rows: [], hl: {} });
        return { frames, result: null };
      }
      const ACT = P.acts, names = P.names, topo = P.topo;
      const ES = {}, EF = {}, LS = {}, LF = {}, SL = {};
      const cell = (v) => (v === undefined ? '' : v);
      const tbl = (cur) => {
        const hl = {};
        if (cur) for (let j = 0; j < cols.length; j++) hl[`${names.indexOf(cur)},${j}`] = 'active';
        return { view: 'table', cols, rows: names.map((n) => [n, ACT[n].d, ACT[n].deps.join(' ') || '-', cell(ES[n]), cell(EF[n]), cell(LS[n]), cell(LF[n]), cell(SL[n])]), hl };
      };
      frames.push(Object.assign({ line: 0, note: `Read ${names.length} ${names.length === 1 ? 'activity' : 'activities'}. Work in an order where every activity comes after its dependencies: ${topo.join(', ')}.` }, tbl(null)));
      topo.forEach((n) => {
        const deps = ACT[n].deps, d = ACT[n].d;
        const es = deps.length ? Math.max(...deps.map((x) => EF[x])) : 0;
        ES[n] = es; EF[n] = es + d;
        const note = deps.length
          ? `${n} waits for ${deps.join(' and ')}. The latest of their finish times is ${es}, so ES = ${es} and EF = ${es} + ${d} = ${EF[n]}.`
          : `${n} has no dependencies, so ES = 0 and EF = 0 + ${d} = ${EF[n]}.`;
        frames.push(Object.assign({ line: 2, note }, tbl(n)));
      });
      const D = Math.max(...names.map((n) => EF[n]));
      frames.push(Object.assign({ line: 3, note: `The project length D is the largest EF, which is ${D}.` }, tbl(null)));
      const succ = (n) => names.filter((m) => ACT[m].deps.includes(n));
      topo.slice().reverse().forEach((n) => {
        const ss = succ(n), d = ACT[n].d;
        const lf = ss.length ? Math.min(...ss.map((x) => LS[x])) : D;
        LF[n] = lf; LS[n] = lf - d;
        const note = ss.length
          ? `${n} is needed by ${ss.join(' and ')}. The earliest of their LS values is ${lf}, so LF = ${lf} and LS = ${lf} − ${d} = ${LS[n]}.`
          : `${n} has no successors, so LF = D = ${D} and LS = ${D} − ${d} = ${LS[n]}.`;
        frames.push(Object.assign({ line: 5, note }, tbl(n)));
      });
      names.forEach((n) => { SL[n] = LS[n] - ES[n]; });
      const crit = names.filter((n) => SL[n] === 0).sort();
      frames.push(Object.assign({ line: 6, note: `Slack = LS − ES. Activities with slack 0 are critical: ${crit.join(', ')}.` }, tbl(null)));
      const path = [crit.filter((n) => ES[n] === 0)[0]];
      for (;;) {
        const last = path[path.length - 1];
        const nxt = crit.filter((m) => ACT[m].deps.includes(last) && ES[m] === EF[last])[0];
        if (nxt === undefined) break;
        path.push(nxt);
      }
      frames.push(Object.assign({ line: 7, note: `Critical path: start at ${path[0]}, then follow a critical activity that starts the moment the last one ends (ties go to the alphabetically first). Path: ${path.join(' -> ')}.` }, tbl(null)));
      const segs = path.map((n) => ({ start: ES[n], end: EF[n], label: n }));
      frames.push({ line: 8, note: `Done: project length ${D}. The bars show the critical path. The table lists every activity, including the slack of the others.`, view: 'gantt', segments: segs, end: D, now: D, also: [Object.assign({ title: 'Every activity' }, tbl(null))] });
      return { frames, result: { order: topo.slice(), schedule: names.map((n) => ({ name: n, duration: ACT[n].d, ES: ES[n], EF: EF[n], LS: LS[n], LF: LF[n], slack: SL[n] })), duration: D, critical: crit.slice(), path: path.slice() } };
    },
    gen(r) {
      const L = 'ABCDEF', k = 1 + Math.floor(r() * 6), parts = [];
      for (let i = 0; i < k; i++) {
        const deps = [];
        for (let j = 0; j < i; j++) if (r() < 0.35) deps.push(L[j]);
        parts.push([L[i], String(1 + Math.floor(r() * 9)), ...deps].join(' '));
      }
      return { acts: parts.join(', ') };
    },
    tests: [
      { input: { acts: 'A 3, B 2 A, C 4 A, D 1 B C, E 3 C, F 2 D E' }, expect: {
        order: ['A', 'B', 'C', 'D', 'E', 'F'],
        schedule: [
          { name: 'A', duration: 3, ES: 0, EF: 3, LS: 0, LF: 3, slack: 0 },
          { name: 'B', duration: 2, ES: 3, EF: 5, LS: 7, LF: 9, slack: 4 },
          { name: 'C', duration: 4, ES: 3, EF: 7, LS: 3, LF: 7, slack: 0 },
          { name: 'D', duration: 1, ES: 7, EF: 8, LS: 9, LF: 10, slack: 2 },
          { name: 'E', duration: 3, ES: 7, EF: 10, LS: 7, LF: 10, slack: 0 },
          { name: 'F', duration: 2, ES: 10, EF: 12, LS: 10, LF: 12, slack: 0 }],
        duration: 12, critical: ['A', 'C', 'E', 'F'], path: ['A', 'C', 'E', 'F'] } },
      { input: { acts: 'A 5' }, expect: { order: ['A'], schedule: [{ name: 'A', duration: 5, ES: 0, EF: 5, LS: 0, LF: 5, slack: 0 }], duration: 5, critical: ['A'], path: ['A'] } },
      { input: { acts: 'A 2, B 2' }, expect: { order: ['A', 'B'], schedule: [
        { name: 'A', duration: 2, ES: 0, EF: 2, LS: 0, LF: 2, slack: 0 },
        { name: 'B', duration: 2, ES: 0, EF: 2, LS: 0, LF: 2, slack: 0 }], duration: 2, critical: ['A', 'B'], path: ['A'] } },
      { input: { acts: 'A 1 B, B 1 A' }, expect: null },
      { input: { acts: '' }, expect: null },
    ],
  });

  /* ---------- table: quorum reads and writes ---------- */
  function parseOps(text, N) {
    const pieces = String(text == null ? '' : text).split(',').map((s) => s.trim()).filter(Boolean);
    const ops = [];
    const repList = (toks) => {
      if (!toks.length || !toks.every((x) => /^\d+$/.test(x))) return null;
      const ids = [...new Set(toks.map(Number))].sort((a, b) => a - b);
      return ids.every((x) => x >= 1 && x <= N) ? ids : null;
    };
    for (const p of pieces) {
      const t = p.split(/\s+/), verb = t[0].toLowerCase();
      if (verb === 'write') {
        if (t.length < 4 || !/^-?\d+$/.test(t[1]) || Math.abs(Number(t[1])) > 99 || t[2].toLowerCase() !== 'at') return null;
        const L = repList(t.slice(3));
        if (!L) return null;
        ops.push({ kind: 'write', value: Number(t[1]), reps: L });
      } else if (verb === 'read') {
        if (t.length < 3 || t[1].toLowerCase() !== 'at') return null;
        const M = repList(t.slice(2));
        if (!M) return null;
        ops.push({ kind: 'read', reps: M });
      } else {
        return null;
      }
    }
    return ops;
  }
  const QCOLS = ['Version', 'Value'];
  A.add({
    id: 'quorum-rw', name: 'Quorum reads and writes (R + W > N)', domain: 'swe', skill: 'swe.design', view: 'table', family: 'Replication',
    summary: 'A replicated store keeps N copies of each value. A write must reach W replicas to succeed (its write quorum), and a read must get replies from R replicas (its read quorum). Every stored value carries a version number, and a read returns the newest version it sees. If R + W is more than N, any read set must share a replica with the last successful write, so the read sees the latest value. If R + W is at most N, a read can miss it.',
    complexity: [['Time per operation', 'O(N)'], ['Extra space', 'O(N) for the replicas'], ['Guarantee', 'if R + W > N, every read overlaps the last committed write']],
    legend: { write: 'written by this operation', active: 'contacted by a read', miss: 'did not reply enough' },
    code: ['every replica starts with version 0 and value 0', 'write v to replicas L: if |L| < W, the write fails and nothing is stored', 'otherwise commit: version = committed + 1, and every replica in L stores (version, v)', 'read from replicas M: if |M| < R, the read fails', 'otherwise return the value with the highest version among M', 'a successful read is stale if its version is below the committed count', 'done: each result, the committed count and the stale reads'],
    inputs: [
      { key: 'N', label: 'Replicas N', type: 'int', default: '3', lo: 1, hi: 5 },
      { key: 'R', label: 'Read quorum R', type: 'int', default: '2', lo: 1, hi: 5 },
      { key: 'W', label: 'Write quorum W', type: 'int', default: '2', lo: 1, hi: 5 },
      { key: 'script', label: 'Operations: write V at replicas, or read at replicas', type: 'text', default: 'write 7 at 1 2, read at 2 3, write 9 at 2 3, read at 1 3, write 4 at 1, read at 1 2, read at 3, write 5 at 1 2 3, read at 1 3', max: 160 },
    ],
    presets: [
      { label: 'R + W at most N: stale read', values: { N: '3', R: '1', W: '1', script: 'write 7 at 1, read at 2' } },
      { label: 'Failed write (too few replies)', values: { N: '3', R: '2', W: '2', script: 'write 5 at 1, read at 1 2' } },
    ],
    run({ N, R, W, script }) {
      const frames = [];
      const bad = R < 1 || W < 1 || R > N || W > N;
      const ops = bad ? null : parseOps(script, N);
      if (ops === null) {
        frames.push({ line: 0, note: 'Both quorums must be from 1 to N, and every operation must be well formed and name replicas from 1 to N. Otherwise there is no answer, so the answer is null.', view: 'table', cols: QCOLS, rows: [], hl: {} });
        frames.push({ line: 6, note: 'Stop: no operations are run.', view: 'table', cols: QCOLS, rows: [], hl: {} });
        return { frames, result: null };
      }
      const store = Array.from({ length: N }, () => ({ version: 0, value: 0 }));
      const rowLabels = store.map((_, i) => `Replica ${i + 1}`);
      const log = [], results = [], stale = [];
      let committed = 0;
      const state = (hl) => ({ view: 'table', cols: QCOLS, rowLabels, corner: 'Replica', rows: store.map((s) => [s.version, s.value]), hl: hl || {},
        also: [{ view: 'table', title: 'Operation log', cols: ['#', 'Operation', 'Result'], rows: log.map((x) => x.slice()) }] });
      frames.push(Object.assign({ line: 0, note: `${plural(N, 'replica')}, all at version 0 with value 0. A write needs ${W} replies and a read needs ${R}.` }, state({})));
      ops.forEach((op, i) => {
        const k = i + 1, reps = op.reps.map((x) => x - 1), list = op.reps.join(' ');
        const hl = {};
        if (op.kind === 'write') {
          const text = `write ${op.value} at ${list}`;
          if (op.reps.length < W) {
            reps.forEach((j) => { hl[`${j},0`] = 'miss'; hl[`${j},1`] = 'miss'; });
            results.push({ op: k, kind: 'write', ok: false, value: op.value, version: null });
            log.push([k, text, `fails: ${op.reps.length} of ${W} replies`]);
            frames.push(Object.assign({ line: 1, note: `Write ${op.value} to replicas ${list}: only ${op.reps.length} replied and ${W} are needed, so it fails. Nothing is stored.` }, state(hl)));
          } else {
            committed++;
            reps.forEach((j) => { store[j] = { version: committed, value: op.value }; hl[`${j},0`] = 'write'; hl[`${j},1`] = 'write'; });
            results.push({ op: k, kind: 'write', ok: true, value: op.value, version: committed });
            log.push([k, text, `committed as version ${committed}`]);
            frames.push(Object.assign({ line: 2, note: `Write ${op.value} to replicas ${list}: ${op.reps.length} replied, so it commits as version ${committed}. Each listed replica stores it.` }, state(hl)));
          }
        } else {
          const text = `read at ${list}`;
          if (op.reps.length < R) {
            reps.forEach((j) => { hl[`${j},0`] = 'miss'; hl[`${j},1`] = 'miss'; });
            results.push({ op: k, kind: 'read', ok: false, value: null, version: null });
            log.push([k, text, 'fails: too few replies']);
            frames.push(Object.assign({ line: 3, note: `Read from replicas ${list}: only ${op.reps.length} replied and ${R} are needed, so the read fails.` }, state(hl)));
          } else {
            let best = null;
            reps.forEach((j) => {
              hl[`${j},0`] = 'active'; hl[`${j},1`] = 'active';
              if (best === null || store[j].version > best.version) best = store[j];
            });
            const isStale = best.version < committed;
            results.push({ op: k, kind: 'read', ok: true, value: best.value, version: best.version });
            if (isStale) stale.push(k);
            log.push([k, text, `value ${best.value}, version ${best.version}${isStale ? ', stale' : ''}`]);
            const tail = isStale ? `Version ${committed} was already committed, so this read is stale.` : 'That is the latest committed value.';
            frames.push(Object.assign({ line: isStale ? 5 : 4, note: `Read from replicas ${list}: the newest reply is version ${best.version} with value ${best.value}. ${tail}` }, state(hl)));
          }
        }
      });
      const verdict = R + W > N
        ? `R + W = ${R + W} is more than N = ${N}, so every read set shares a replica with the last write, and no read is stale.`
        : `R + W = ${R + W} is not more than N = ${N}, so a read set can miss the last write.`;
      frames.push(Object.assign({ line: 6, note: `Done: ${plural(committed, 'write')} committed. Stale reads: ${stale.length ? stale.join(', ') : 'none'}. ${verdict}` }, state({})));
      return { frames, result: { ops: results, stale, committed } };
    },
    gen(r) {
      const N = 1 + Math.floor(r() * 4), R = 1 + Math.floor(r() * N), W = 1 + Math.floor(r() * N);
      const k = 1 + Math.floor(r() * 4), parts = [];
      for (let i = 0; i < k; i++) {
        const reps = [];
        for (let j = 1; j <= N; j++) if (r() < 0.6) reps.push(j);
        if (!reps.length) reps.push(1 + Math.floor(r() * N));
        const list = reps.join(' ');
        parts.push(r() < 0.5 ? `write ${Math.floor(r() * 19) - 9} at ${list}` : `read at ${list}`);
      }
      return { N, R, W, script: parts.join(', ') };
    },
    tests: [
      { input: { N: 3, R: 2, W: 2, script: 'write 7 at 1 2, read at 2 3, write 9 at 2 3, read at 1 3' }, expect: {
        ops: [
          { op: 1, kind: 'write', ok: true, value: 7, version: 1 },
          { op: 2, kind: 'read', ok: true, value: 7, version: 1 },
          { op: 3, kind: 'write', ok: true, value: 9, version: 2 },
          { op: 4, kind: 'read', ok: true, value: 9, version: 2 }],
        stale: [], committed: 2 } },
      { input: { N: 3, R: 1, W: 1, script: 'write 7 at 1, read at 2' }, expect: {
        ops: [
          { op: 1, kind: 'write', ok: true, value: 7, version: 1 },
          { op: 2, kind: 'read', ok: true, value: 0, version: 0 }],
        stale: [2], committed: 1 } },
      { input: { N: 3, R: 2, W: 2, script: 'write 5 at 1, read at 1 2' }, expect: {
        ops: [
          { op: 1, kind: 'write', ok: false, value: 5, version: null },
          { op: 2, kind: 'read', ok: true, value: 0, version: 0 }],
        stale: [], committed: 0 } },
      { input: { N: 3, R: 2, W: 2, script: 'read at 3' }, expect: { ops: [{ op: 1, kind: 'read', ok: false, value: null, version: null }], stale: [], committed: 0 } },
      { input: { N: 3, R: 2, W: 2, script: 'read at 4' }, expect: null },
      { input: { N: 3, R: 2, W: 2, script: '' }, expect: { ops: [], stale: [], committed: 0 } },
      { input: { N: 2, R: 3, W: 1, script: 'read at 1' }, expect: null },
    ],
  });

  /* ---------- array: LZ77 sliding-window compression ---------- */
  A.add({
    id: 'lz77', name: 'LZ77 sliding-window compression', domain: 'auto', skill: 'auto.data', view: 'array', family: 'Compression',
    summary: 'LZ77 compresses text by pointing back at text it has already passed. At each position it looks back over the window for the longest match with the text ahead, then writes a triple: how far back the match starts (offset), how long it is (length), and the next character. Repeated patterns turn into short triples, and a match may overlap the text it copies.',
    complexity: [['Time', 'O(n × window × lookahead) with this simple search'], ['Output', 'one (offset, length, next) triple per step'], ['Decoding', 'copy back from the output, then add the next character']],
    legend: { visited: 'in the window (already coded)', active: 'lookahead (not yet coded)', compare: 'candidate match', found: 'chosen match', write: 'next character' },
    code: ['p = 0; the output is empty', 'while p < n:', '  maxLen = min(lookahead, n − p − 1)', '  for each start s from p − 1 down to p − window (nearest first):', '    L = how many characters match from s and from p (at most maxLen)', '    if L > best: best = L and offset = p − s (an equal L keeps the nearer one)', '  emit (offset, best, text[p + best]); p = p + best + 1', 'done: the list of triples is the compressed form'],
    inputs: [
      { key: 'text', label: 'Text', type: 'text', default: 'abababa', max: 30 },
      { key: 'window', label: 'Window size (how far back)', type: 'int', default: '6', lo: 1, hi: 10 },
      { key: 'lookahead', label: 'Lookahead size (longest match)', type: 'int', default: '4', lo: 1, hi: 8 },
    ],
    presets: [
      { label: 'Overlapping copy', values: { text: 'aaaaaaaa', window: '4', lookahead: '8' } },
      { label: 'Tie: the nearer match wins', values: { text: 'abXabYab', window: '8', lookahead: '2' } },
      { label: 'Classic words', values: { text: 'abracadabra', window: '6', lookahead: '4' } },
    ],
    run({ text, window, lookahead }) {
      const s = text.split(''), n = s.length, frames = [], out = [];
      const rowsOf = (hl, ptr) => [
        { label: 'Text', cells: s.slice(), hl, ptr },
        { label: 'Output', cells: out.map((t) => `(${t.join(',')})`), idx: false },
      ];
      const snap = (line, note, hl, ptr, vars) => { if (frames.length < 1100) frames.push({ line, note, rows: rowsOf(hl || {}, ptr || {}), vars: vars || {} }); };
      if (n === 0) {
        snap(0, 'The text is empty, so the output is empty.', {}, {});
        snap(7, 'Done: no triples.', {}, {});
        return { frames, result: [] };
      }
      let p = 0;
      snap(0, `Start at position 0 of ${plural(n, 'character')}. The window is empty.`, {}, { p: 0 });
      while (p < n) {
        const maxLen = Math.min(lookahead, n - p - 1);
        const hl0 = {};
        for (let k = Math.max(0, p - window); k < p; k++) hl0[k] = 'visited';
        for (let k = p; k < Math.min(n, p + lookahead); k++) hl0[k] = 'active';
        snap(2, `Position ${p}: ${p === 0 ? 'nothing comes before it, so the window is empty' : `the window looks back up to ${window} characters`}. A match may be at most ${maxLen} long so that a next character still follows it.`, hl0, { p }, { p, 'best length': 0, 'best offset': 0 });
        let best = 0, off = 0;
        for (let st = p - 1; st >= Math.max(0, p - window); st--) {
          let L = 0;
          while (L < maxLen && s[st + L] === s[p + L]) L++;
          const off0 = p - st;
          const hlc = Object.assign({}, hl0);
          for (let j = 0; j < L; j++) hlc[st + j] = 'compare';
          const vars = { p, 'best length': best, 'best offset': off };
          if (L > best) {
            best = L; off = off0;
            vars['best length'] = best; vars['best offset'] = off;
            snap(5, `Offset ${off0} matches for ${plural(L, 'character')}, longer than the best so far, so it becomes the best.`, hlc, { p }, vars);
          } else if (L === 0) {
            snap(4, `Offset ${off0} does not match the text at p.`, hlc, { p }, vars);
          } else {
            snap(4, `Offset ${off0} matches for ${plural(L, 'character')}, which is not longer than the best ${best}, so the nearer match stays.`, hlc, { p }, vars);
          }
        }
        const next = s[p + best];
        out.push([off, best, next]);
        const hlE = {};
        for (let k = p; k < p + best; k++) hlE[k] = 'found';
        hlE[p + best] = 'write';
        const how = best ? `Copy ${best} characters from ${off} back, then add "${next}".` : `No match, so write "${next}" alone with offset 0 and length 0.`;
        snap(6, `Emit (${off}, ${best}, ${next}). ${how} Move p to ${p + best + 1}.`, hlE, { p }, { p, 'best length': best, 'best offset': off });
        p = p + best + 1;
      }
      snap(7, `Done: ${plural(out.length, 'triple')}. To decode, copy back from the output and add each next character.`, {}, { p: n });
      return { frames, result: out };
    },
    gen(r) {
      const k = Math.floor(r() * 13);
      let t = '';
      for (let i = 0; i < k; i++) t += 'abc'[Math.floor(r() * 3)];
      return { text: t, window: 1 + Math.floor(r() * 10), lookahead: 1 + Math.floor(r() * 8) };
    },
    tests: [
      { input: { text: 'abababa', window: 6, lookahead: 4 }, expect: [[0, 0, 'a'], [0, 0, 'b'], [2, 4, 'a']] },
      { input: { text: 'abXabYab', window: 8, lookahead: 2 }, expect: [[0, 0, 'a'], [0, 0, 'b'], [0, 0, 'X'], [3, 2, 'Y'], [3, 1, 'b']] },
      { input: { text: 'aaaa', window: 4, lookahead: 3 }, expect: [[0, 0, 'a'], [1, 2, 'a']] },
      { input: { text: '', window: 1, lookahead: 1 }, expect: [] },
      { input: { text: 'a', window: 1, lookahead: 1 }, expect: [[0, 0, 'a']] },
    ],
  });

  /* ---------- tree: JSON subset tokenise and parse ---------- */
  function jsonTokens(s) {
    const toks = [];
    let i = 0;
    while (i < s.length) {
      const c = s[i];
      if (c === ' ' || c === '\t') { i++; continue; }
      if ('{}[],:'.includes(c)) { toks.push({ k: c, pos: i }); i++; continue; }
      if (c === '"') {
        let j = i + 1, v = '';
        for (;;) {
          if (j >= s.length) throw new Error(`the string starting at position ${i} is not closed`);
          const d = s[j];
          if (d === '"') break;
          if (d === '\\') {
            const e = s[j + 1];
            if (e !== '"' && e !== '\\') throw new Error(`only the escapes \\" and \\\\ are allowed (position ${j})`);
            v += e; j += 2; continue;
          }
          v += d; j++;
        }
        toks.push({ k: 'str', v, pos: i });
        i = j + 1;
        continue;
      }
      const num = /^-?(0|[1-9][0-9]*)/.exec(s.slice(i));
      if (num) { toks.push({ k: 'num', v: Number(num[0]), pos: i }); i += num[0].length; continue; }
      const kw = /^(true|false|null)/.exec(s.slice(i));
      if (kw) {
        const w = kw[1];
        toks.push(w === 'null' ? { k: 'null', v: null, pos: i } : { k: 'bool', v: w === 'true', pos: i });
        i += w.length;
        continue;
      }
      throw new Error(`unexpected character "${c}" at position ${i}`);
    }
    return toks;
  }
  const showTok = (t) => (t.k === 'str' ? `"${t.v}"` : t.k === 'num' || t.k === 'bool' ? String(t.v) : t.k === 'null' ? 'null' : t.k);
  function canonOf(a) {
    if (a.type === 'object') return { type: 'object', members: a.members.map((m) => ({ key: m.key, value: canonOf(m.value) })).sort((x, y) => (x.key < y.key ? -1 : x.key > y.key ? 1 : 0)) };
    if (a.type === 'array') return { type: 'array', items: a.items.map((x) => canonOf(x)) };
    return Object.assign({}, a);
  }
  A.add({
    id: 'json-parse', name: 'JSON tokenise and parse into a tree', domain: 'auto', skill: 'auto.data', view: 'tree', family: 'Parsing',
    summary: 'A parser turns text into structure in two steps. The tokeniser cuts the text into tokens: brackets, commas, colons, strings, numbers and keywords. The parser then reads tokens by grammar, so an object is a { then key-colon-value members, and an array is a [ then values. This subset has objects, arrays, strings with simple escapes, integers, true, false and null. Real JSON also allows fractions, exponents and more escapes, and it treats newlines as whitespace; this lab leaves those out. A break in the grammar, a repeated key in one object, or extra text after the value stops the parse with null.',
    complexity: [['Time', 'O(n) for n characters, plus sorting the keys of each object'], ['Space', 'O(n) for the tokens and the tree'], ['Grammar', 'objects, arrays, strings with \\" and \\\\ escapes, integers, true, false, null']],
    legend: { write: 'node just made', active: 'node being read', done: 'node closed' },
    code: ['tokenise: read the text left to right and cut it into tokens', 'parse one value at the current token:', '  { }: for each "key": value (commas between), until }', '  [ ]: for each value (commas between), until ]', '  string, number, true, false or null: a leaf node', '  any other token, or a missing token: stop with null', 'after the top value, nothing may follow it', 'done: the canonical tree, with object keys sorted'],
    inputs: [{ key: 'text', label: 'JSON text', type: 'text', default: '{"name": "Ada", "tags": ["x", "y"], "age": 36}', max: 60 }],
    presets: [
      { label: 'Escapes and nesting', values: { text: '{"msg": "say \\"hi\\"", "ok": true}' } },
      { label: 'Trailing comma (invalid)', values: { text: '[1, 2,]' } },
    ],
    run({ text }) {
      const frames = [], nodes = {};
      let count = 0, root = null, toks = [], p = 0;
      const tree = (hl) => ({ view: 'tree', root, nodes: Object.values(nodes).map((n) => ({ id: n.id, label: n.label, children: n.children.slice() })), hl: hl || {} });
      const side = () => [{ label: 'Tokens left', items: toks.slice(p, p + 10).map(showTok) }];
      const step = (line, note, hl) => frames.push(Object.assign({ line, note, side: side() }, tree(hl)));
      try {
        toks = jsonTokens(String(text == null ? '' : text));
      } catch (e) {
        frames.push(Object.assign({ line: 0, note: `Tokenising stops: ${e.message}. The answer is null.`, side: [] }, tree({})));
        return { frames, result: null };
      }
      const mk = (label) => {
        const id = 'n' + count++;
        nodes[id] = { id, label, children: [] };
        if (root === null) root = id;
        return id;
      };
      const fail = (msg) => { throw new Error(msg); };
      function value() {
        const t = toks[p];
        if (!t) fail('the text ends before a value is complete');
        if (t.k === '{') {
          p++;
          const id = mk('{ }');
          step(2, 'Read {: open an object and make a node for it.', { [id]: 'write' });
          const members = [], keys = new Set();
          if (toks[p] && toks[p].k === '}') {
            p++;
            step(2, 'Read }: the object is empty, so it is closed.', { [id]: 'done' });
            return { ast: { type: 'object', members }, id };
          }
          for (;;) {
            const kt = toks[p];
            if (!kt || kt.k !== 'str') fail('an object key must be a string in double quotes');
            if (keys.has(kt.v)) fail(`the key "${kt.v}" appears twice`);
            keys.add(kt.v);
            p++;
            const mid = mk(`"${kt.v}"`);
            nodes[id].children.push(mid);
            step(2, `Read the key "${kt.v}": make a member node for it.`, { [mid]: 'write' });
            if (!toks[p] || toks[p].k !== ':') fail('a key must be followed by a colon');
            p++;
            step(2, 'Read the colon: the value for this key comes next.', { [mid]: 'active' });
            const v = value();
            nodes[mid].children.push(v.id);
            members.push({ key: kt.v, value: v.ast });
            const nx = toks[p];
            if (!nx) fail('the object is not closed');
            if (nx.k === ',') { p++; step(2, 'Read a comma: another member follows.', { [id]: 'active' }); continue; }
            if (nx.k === '}') { p++; step(2, 'Read }: the object is closed.', { [id]: 'done' }); return { ast: { type: 'object', members }, id }; }
            fail(`expected a comma or } but found ${showTok(nx)}`);
          }
        }
        if (t.k === '[') {
          p++;
          const id = mk('[ ]');
          step(3, 'Read [: open an array and make a node for it.', { [id]: 'write' });
          const items = [];
          if (toks[p] && toks[p].k === ']') {
            p++;
            step(3, 'Read ]: the array is empty, so it is closed.', { [id]: 'done' });
            return { ast: { type: 'array', items }, id };
          }
          for (;;) {
            const v = value();
            nodes[id].children.push(v.id);
            items.push(v.ast);
            const nx = toks[p];
            if (!nx) fail('the array is not closed');
            if (nx.k === ',') { p++; step(3, 'Read a comma: another item follows.', { [id]: 'active' }); continue; }
            if (nx.k === ']') { p++; step(3, 'Read ]: the array is closed.', { [id]: 'done' }); return { ast: { type: 'array', items }, id }; }
            fail(`expected a comma or ] but found ${showTok(nx)}`);
          }
        }
        if (t.k === 'str' || t.k === 'num' || t.k === 'bool' || t.k === 'null') {
          p++;
          const id = mk(showTok(t));
          step(4, `Read ${showTok(t)}: a leaf, so it becomes a node with no children.`, { [id]: 'write' });
          const ast = t.k === 'str' ? { type: 'string', value: t.v } : t.k === 'num' ? { type: 'number', value: t.v } : t.k === 'bool' ? { type: 'bool', value: t.v } : { type: 'null' };
          return { ast, id };
        }
        fail(`unexpected ${showTok(t)} where a value should start`);
      }
      step(0, `Cut the text into ${plural(toks.length, 'token')}. Punctuation, strings, numbers and keywords each become one token.`, {});
      try {
        const top = value();
        if (p < toks.length) { step(6, `Extra text after the value, starting at ${showTok(toks[p])}.`, {}); fail('nothing may follow the top value'); }
        const canon = canonOf(top.ast);
        step(7, 'Done: the whole text is one value. The canonical tree, with object keys sorted, is the answer.', {});
        return { frames, result: canon };
      } catch (e) {
        frames.push(Object.assign({ line: 5, note: `Error: ${e.message}. Stop with null.`, side: side() }, tree({})));
        return { frames, result: null };
      }
    },
    gen(r) {
      const pick = (a) => a[Math.floor(r() * a.length)];
      const leaf = () => pick(['0', '7', '-3', '42', 'true', 'false', 'null', '"x"', '"yy"']);
      const val = (d) => {
        const k = d > 0 ? Math.floor(r() * 5) : Math.floor(r() * 2);
        if (k === 3) {
          const n = Math.floor(r() * 3), items = [];
          for (let i = 0; i < n; i++) items.push(val(d - 1));
          return `[${items.join(', ')}]`;
        }
        if (k === 4) {
          const keys = ['a', 'b', 'c'].filter(() => r() < 0.5);
          return `{${keys.map((kk) => `"${kk}": ${val(d - 1)}`).join(', ')}}`;
        }
        return leaf();
      };
      const s = val(2);
      return { text: s.length <= 60 ? s : '1' };
    },
    tests: [
      { input: { text: '{"b": {}, "a": []}' }, expect: { type: 'object', members: [
        { key: 'a', value: { type: 'array', items: [] } },
        { key: 'b', value: { type: 'object', members: [] } }] } },
      { input: { text: '[1, true, null]' }, expect: { type: 'array', items: [{ type: 'number', value: 1 }, { type: 'bool', value: true }, { type: 'null' }] } },
      { input: { text: '{"a": 1, "a": 2}' }, expect: null },
      { input: { text: '' }, expect: null },
      { input: { text: '"x\\"y"' }, expect: { type: 'string', value: 'x"y' } },
      { input: { text: '[01]' }, expect: null },
      { input: { text: '-12' }, expect: { type: 'number', value: -12 } },
    ],
  });

  /* ---------- array: delta debugging (ddmin) ---------- */
  const DD_FAILS = (s) => {
    let sawX = false;
    for (const ch of s) {
      if (ch === 'x') sawX = true;
      else if (ch === 'y' && sawX) return true;
    }
    return false;
  };
  A.add({
    id: 'delta-debugging', name: 'Delta debugging: minimise a failing input', domain: 'auto', skill: 'auto.debug', view: 'array', family: 'Debugging',
    summary: 'A bug report often comes with a long failing input, and much of it is irrelevant. Delta debugging (ddmin) shrinks it automatically. Split the input into parts, test each part alone and each complement (the input with one part removed), keep any smaller piece that still fails, and split finer when nothing shrinks. The test used here fails when an x appears before a y, not necessarily next to it.',
    complexity: [['Tests', 'O(n²) in the worst case, usually far fewer'], ['Extra space', 'O(n)'], ['Result', 'one-minimal: removing any single character makes the failure disappear']],
    legend: { visited: 'odd-numbered part', frontier: 'even-numbered part', compare: 'tested now', removed: 'removed by this test' },
    code: ['if the input does not fail, stop: there is nothing to minimise', 'n = 2 (number of parts)', 'while the input has 2 or more characters:', '  split the input into n parts (sizes differ by at most 1)', '  if a part alone fails: keep it, set n = 2, start again', '  if the input without a part fails: drop that part, set n = max(n − 1, 2) capped at the length, start again', '  if neither: stop when n equals the length, else set n = min(2n, length)', 'done: the input, which no single character can shrink'],
    inputs: [{ key: 'text', label: 'Failing input (the test fails when an x comes before a y)', type: 'text', default: 'axbcy', max: 24 }],
    presets: [
      { label: 'Long input, one cause', values: { text: 'qqxqqqqqyqqq' } },
      { label: 'No failure (y comes before x)', values: { text: 'yyxx' } },
    ],
    run({ text }) {
      const frames = [];
      let c = String(text == null ? '' : text).split(''), calls = 0;
      const snap = (line, note, hl, cand) => {
        const rows = [{ label: 'Input', cells: c.slice(), hl: hl || {} }];
        if (cand) rows.push({ label: 'Test', cells: cand.slice(), hl: {} });
        frames.push({ line, note, rows, vars: { tests: calls } });
      };
      if (!DD_FAILS(c)) {
        snap(0, `"${c.join('')}" does not fail (no x comes before a y), so there is nothing to minimise. The answer is null.`, {}, null);
        snap(7, 'Stop: nothing was tested.', {}, null);
        return { frames, result: null };
      }
      let n = 2;
      snap(1, 'The input fails, so shrink it. Start with 2 parts.', {}, null);
      while (c.length >= 2) {
        const L = c.length;
        const bounds = [];
        for (let i = 0; i <= n; i++) bounds.push(Math.floor((i * L) / n));
        const parts = [];
        for (let i = 0; i < n; i++) parts.push(c.slice(bounds[i], bounds[i + 1]));
        const splitHl = {};
        parts.forEach((pt, i) => { for (let k = bounds[i]; k < bounds[i + 1]; k++) splitHl[k] = i % 2 === 0 ? 'visited' : 'frontier'; });
        snap(3, `Split the ${L} characters into ${plural(n, 'part')}.`, splitHl, null);
        let moved = false;
        for (let i = 0; i < n && !moved; i++) {
          const sub = parts[i], f = DD_FAILS(sub);
          calls++;
          const hlS = {};
          for (let k = bounds[i]; k < bounds[i + 1]; k++) hlS[k] = 'compare';
          snap(4, f ? `Part ${i + 1} alone, "${sub.join('')}", still fails. Keep only it and restart with 2 parts.` : `Part ${i + 1} alone, "${sub.join('')}", passes, so it is not enough by itself.`, hlS, sub);
          if (f) { c = sub; n = 2; moved = true; }
        }
        for (let i = 0; !moved && i < n; i++) {
          const comp = parts.reduce((acc, pt, j) => (j === i ? acc : acc.concat(pt)), []);
          const f = DD_FAILS(comp);
          calls++;
          const hlC = {};
          for (let k = 0; k < L; k++) hlC[k] = k >= bounds[i] && k < bounds[i + 1] ? 'removed' : 'compare';
          snap(5, f ? `Remove part ${i + 1}: "${comp.join('')}" still fails, so the removed characters were not needed.` : `Remove part ${i + 1}: "${comp.join('')}" passes, so part ${i + 1} is needed.`, hlC, comp);
          if (f) { c = comp; n = Math.min(Math.max(n - 1, 2), c.length); moved = true; }
        }
        if (!moved) {
          if (n >= L) break;
          n = Math.min(2 * n, L);
          snap(6, `Nothing shrank. Split finer into ${plural(n, 'part')}.`, {}, null);
        }
      }
      const minimal = c.join('');
      snap(7, `Done: "${minimal}" after ${plural(calls, 'test')}. Removing any one character makes the failure disappear.`, {}, null);
      return { frames, result: { minimal, tests: calls } };
    },
    gen(r) {
      const k = 2 + Math.floor(r() * 7);
      let t = '';
      for (let i = 0; i < k; i++) t += 'axby'[Math.floor(r() * 4)];
      return { text: t };
    },
    tests: [
      { input: { text: 'axbcy' }, expect: { minimal: 'xy', tests: 27 } },
      { input: { text: 'xy' }, expect: { minimal: 'xy', tests: 4 } },
      { input: { text: 'yx' }, expect: null },
      { input: { text: '' }, expect: null },
    ],
  });
})();

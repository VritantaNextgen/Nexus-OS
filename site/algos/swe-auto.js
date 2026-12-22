/* Algorithm Lab, swe-auto group: line diff, three-way merge, semantic version ordering, dependency
   install order, load balancing (round robin, smooth weighted, least connections), cache-aside with TTL,
   retry with seeded jitter, k-means, linear regression by gradient descent, k-nearest neighbours,
   perceptron, decision stump tree by Gini (score form), naive Bayes and the confusion matrix.
   Contract: docs/ALGO_BRIEF.md. Every convention used here is written in docs/algo_specs/swe-auto.md. */
(function () {
  'use strict';
  const A = (typeof window !== 'undefined' ? window : globalThis).NXALGO;
  const { H } = A;

  // shared helpers: text inputs and rounding (Math.round(x * 1e4) / 1e4, ties go up)
  const lines = (s) => (s === '' || s == null ? [] : String(s).split('|'));
  const words = (s) => String(s == null ? '' : s).trim().split(/\s+/).filter(Boolean);
  const r4 = (x) => Math.round(x * 1e4) / 1e4;
  const r2 = (x) => Math.round(x * 100) / 100;
  const layoutOf = (pts) => {
    const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
    const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
    return (p) => [x1 > x0 ? 0.08 + (0.84 * (p[0] - x0)) / (x1 - x0) : 0.5, y1 > y0 ? 0.08 + (0.84 * (p[1] - y0)) / (y1 - y0) : 0.5];
  };

  /* ---------- line diff ---------- */
  A.add({
    id: 'line-diff', name: 'Line diff (LCS-based, like diff)', domain: 'swe', skill: 'swe.vcs', view: 'table', family: 'Version control',
    summary: 'A diff finds the fewest line deletions and additions that turn an old file into a new one. The key idea is a longest common subsequence: the longest list of lines that appear in both files in the same order. Lines in that list stay, the other old lines are deleted, and the other new lines are added. A table of longest-common-subsequence lengths for every pair of file endings is filled from the bottom right, then walked from the top left to write the edit script. The Lab compares whole lines only and uses this table directly; real diff tools use faster methods that aim for the same kind of short script, and some trade exactness for speed on large files.',
    complexity: [['Time', 'O(n × m) for n old lines and m new lines'], ['Extra space', 'O(n × m) table'], ['Output', 'an edit script of keep, del and add lines']],
    code: [
      '// L[i][j] = longest common subsequence of old[i..] and new[j..]; row n and column m are 0',
      'for i from n-1 down to 0, and j from m-1 down to 0:',
      '  if old[i] == new[j]: L[i][j] = L[i+1][j+1] + 1',
      '  else: L[i][j] = max(L[i+1][j], L[i][j+1])',
      'walk from i = 0, j = 0 while i < n or j < m (a side that is used up counts as no match):',
      '  if i < n and j < m and old[i] == new[j]: keep it; i++, j++',
      '  else if i < n and (j == m or L[i+1][j] >= L[i][j+1]): delete old[i]; i++ (ties delete first)',
      '  else: add new[j]; j++',
      'done: the script turns old into new',
    ],
    inputs: [
      { key: 'oldText', label: 'Old file (lines separated by |)', type: 'text', default: 'a|b|c|d', max: 30 },
      { key: 'newText', label: 'New file (lines separated by |)', type: 'text', default: 'a|x|c|d', max: 30 },
    ],
    presets: [
      { label: 'Swapped lines (a tie)', values: { oldText: 'x|y', newText: 'y|x' } },
      { label: 'Nothing in common', values: { oldText: 'a|b', newText: 'x|y' } },
    ],
    run({ oldText, newText }) {
      const a = lines(oldText), b = lines(newText), n = a.length, m = b.length, frames = [];
      const L = Array.from({ length: n + 1 }, () => Array(m + 1).fill(null));
      for (let i = 0; i <= n; i++) L[i][m] = 0;
      for (let j = 0; j <= m; j++) L[n][j] = 0;
      const cols = ['(end)', ...b], rowLabels = ['(end)', ...a];
      const snap = (line, note, hl, extra) => frames.push(Object.assign({
        line, note, view: 'table', cols, rowLabels, corner: 'old \\ new', rows: L.map((r) => r.slice()), hl: hl || {},
      }, extra || {}));
      snap(0, 'Build a grid. Cell (i, j) answers: how many lines can be matched using old lines from index i on and new lines from index j on? Indices start at 0. "Below" means the next old line (i + 1), and "right" means the next new line (j + 1).', {});
      for (let i = n - 1; i >= 0; i--) {
        for (let j = m - 1; j >= 0; j--) {
          if (a[i] === b[j]) {
            L[i][j] = L[i + 1][j + 1] + 1;
            snap(2, `old[${i}] = "${a[i]}" equals new[${j}] = "${b[j]}": take the diagonal cell and add 1, giving ${L[i][j]}.`, { [`${i},${j}`]: 'write', [`${i + 1},${j + 1}`]: 'compare' });
          } else {
            L[i][j] = Math.max(L[i + 1][j], L[i][j + 1]);
            snap(3, `"${a[i]}" and "${b[j]}" differ: take the larger neighbour, below (${L[i + 1][j]}) or to the right (${L[i][j + 1]}), giving ${L[i][j]}.`, { [`${i},${j}`]: 'write', [`${i + 1},${j}`]: 'compare', [`${i},${j + 1}`]: 'compare' });
          }
        }
      }
      const script = [], path = {};
      let i = 0, j = 0;
      const walk = (line, note, cur) => snap(line, note, Object.assign({}, path, cur || {}), { also: [{ view: 'table', title: 'Edit script so far', cols: ['Op', 'Text'], rows: script.map((s) => [s[0], s[1]]) }] });
      walk(4, 'Walk from the top left. Keep a line when both files have it next; otherwise decide between delete and add.', { '0,0': 'active' });
      while (i < n || j < m) {
        path[`${i},${j}`] = 'path';
        const here = { [`${i},${j}`]: 'active' };
        if (i < n && j < m && a[i] === b[j]) {
          script.push(['keep', a[i]]);
          walk(5, `"${a[i]}" matches on both sides: keep it, and move diagonally.`, here);
          i++; j++;
        } else if (i < n && (j >= m || L[i + 1][j] >= L[i][j + 1])) {
          script.push(['del', a[i]]);
          const why = j >= m ? 'No new lines are left' : `below (${L[i + 1][j]}) is at least right (${L[i][j + 1]})`;
          walk(6, `${why}, so delete old[${i}] = "${a[i]}". Ties delete first.`, here);
          i++;
        } else {
          script.push(['add', b[j]]);
          const why = i >= n ? 'No old lines are left' : `below is less than right`;
          walk(7, `${why}, so add new[${j}] = "${b[j]}".`, here);
          j++;
        }
      }
      const removed = script.filter((s) => s[0] === 'del').length, added = script.filter((s) => s[0] === 'add').length;
      snap(8, `Done: ${script.length - removed - added} line(s) kept, ${removed} deleted, ${added} added.`, {}, { also: [{ view: 'table', title: 'Edit script', cols: ['Op', 'Text'], rows: script.map((s) => [s[0], s[1]]) }] });
      return { frames, result: { script, removed, added } };
    },
    gen(r) {
      const mk = () => Array.from({ length: Math.floor(r() * 6) }, () => 'abcd'[Math.floor(r() * 4)]).join('|');
      return { oldText: mk(), newText: mk() };
    },
    tests: [
      { input: { oldText: 'a|b|c', newText: 'a|c' }, expect: { script: [['keep', 'a'], ['del', 'b'], ['keep', 'c']], removed: 1, added: 0 } },
      { input: { oldText: 'x|y', newText: 'y|x' }, expect: { script: [['del', 'x'], ['keep', 'y'], ['add', 'x']], removed: 1, added: 1 } },
      { input: { oldText: '', newText: '' }, expect: { script: [], removed: 0, added: 0 } },
      { input: { oldText: '', newText: 'p|q' }, expect: { script: [['add', 'p'], ['add', 'q']], removed: 0, added: 2 } },
    ],
  });

  /* ---------- three-way merge ---------- */
  // LCS matching of a (base) against b (a side), same tie rule as line-diff: delete before add.
  // Returns map[i] = index in b of base line i, or -1 when base line i does not survive.
  function diffPairs(a, b) {
    const n = a.length, m = b.length;
    const L = Array.from({ length: n + 1 }, () => Array(m + 1).fill(0));
    for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) L[i][j] = a[i] === b[j] ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
    const map = Array(n).fill(-1);
    let i = 0, j = 0;
    while (i < n && j < m) {
      if (a[i] === b[j]) { map[i] = j; i++; j++; } else if (L[i + 1][j] >= L[i][j + 1]) i++; else j++;
    }
    return map;
  }
  A.add({
    id: 'three-way-merge', name: 'Three-way merge with conflicts', domain: 'swe', skill: 'swe.vcs', view: 'table', family: 'Version control',
    summary: 'A three-way merge combines two edited copies of a file, ours and theirs, using the common ancestor they both started from, called base. Lines that survive in both edits are anchors. Between anchors, if only one side changed a gap, that side wins. If both changed it in different ways, the merge writes a conflict block with both versions so a person can decide. Version control systems such as Git use this same idea with more refined rules; the Lab shows the basic version.',
    complexity: [['Time', 'O(n × m) for the two diffs against base'], ['Extra space', 'O(n × m) per diff table'], ['Output', 'merged lines plus a count of conflict blocks']],
    code: [
      'match base lines to ours and to theirs (line diff, as in line-diff)',
      'anchor = a base line that survives in both matches',
      'for each gap between anchors, and after the last anchor:',
      '  if ours == theirs: keep them (both sides agree)',
      '  else if ours == base: take theirs',
      '  else if theirs == base: take ours',
      '  else: conflict: write both versions between markers',
      '  write the anchor line, then move to the next gap',
      'done: merged lines and the conflict count',
    ],
    inputs: [
      { key: 'base', label: 'Base (lines separated by |)', type: 'text', default: 'a|b|c|d', max: 30 },
      { key: 'ours', label: 'Ours (lines separated by |)', type: 'text', default: 'a|X|c|d', max: 30 },
      { key: 'theirs', label: 'Theirs (lines separated by |)', type: 'text', default: 'a|Y|c|d', max: 30 },
    ],
    presets: [
      { label: 'Clean merge (one side adds, one side edits)', values: { base: 'a|b|c', ours: 'a|b|c|d', theirs: 'a|B|c' } },
      { label: 'Both sides delete the same line', values: { base: 'a|b', ours: 'a', theirs: 'a' } },
    ],
    run({ base, ours, theirs }) {
      const B = lines(base), O = lines(ours), T = lines(theirs);
      const mo = diffPairs(B, O), mt = diffPairs(B, T);
      const anchors = [];
      for (let i = 0; i < B.length; i++) if (mo[i] >= 0 && mt[i] >= 0) anchors.push(i);
      const frames = [], status = [];
      const colsA = ['Base line', 'Text', 'In ours', 'In theirs'];
      frames.push({ line: 0, note: 'Match the base file against ours, and against theirs. A base line that survives on both sides is an anchor: the two sides agree on where it is.', view: 'table', cols: colsA, rows: [], hl: {} });
      B.forEach((t, i) => {
        const inO = mo[i] >= 0, inT = mt[i] >= 0;
        status.push([String(i), t, inO ? 'kept' : 'changed', inT ? 'kept' : 'changed']);
        const note = inO && inT ? `Base line ${i} ("${t}") survives on both sides, so it is an anchor.` : `Base line ${i} ("${t}") was changed on at least one side, so it is not an anchor.`;
        frames.push({ line: 1, note, view: 'table', cols: colsA, rows: status.map((r) => r.slice()), hl: { [`${i},0`]: inO && inT ? 'done' : 'miss' } });
      });
      const regions = anchors.map((i) => ({ bi: i, oi: mo[i], ti: mt[i], end: false }));
      regions.push({ bi: B.length, oi: O.length, ti: T.length, end: true });
      const same = (x, y) => x.length === y.length && x.every((v, q) => v === y[q]);
      const shown = (x) => (x.length ? x.join(' / ') : '(none)');
      const regionRows = [], out = [];
      let pb = -1, po = -1, pt = -1, conflicts = 0;
      regions.forEach((g, k) => {
        const Bg = B.slice(pb + 1, g.bi), Og = O.slice(po + 1, g.oi), Tg = T.slice(pt + 1, g.ti);
        let res, kind, line, note;
        if (same(Og, Tg)) {
          res = Og; kind = 'agree'; line = 3;
          note = same(Og, Bg) ? 'Nothing changed in this gap on either side: keep it.' : 'Both sides made the same change in this gap: keep it.';
        } else if (same(Og, Bg)) {
          res = Tg; kind = 'theirs'; line = 4; note = 'Ours did not change this gap, so take theirs.';
        } else if (same(Tg, Bg)) {
          res = Og; kind = 'ours'; line = 5; note = 'Theirs did not change this gap, so take ours.';
        } else {
          res = ['<<<<<<< ours', ...Og, '||||||| base', ...Bg, '=======', ...Tg, '>>>>>>> theirs'];
          kind = 'conflict'; line = 6; conflicts += 1;
          note = 'Both sides changed this gap in different ways: write a conflict block for a person to resolve.';
        }
        out.push(...res);
        regionRows.push([`gap ${k + 1}`, shown(Bg), shown(Og), shown(Tg), (kind === 'conflict' ? 'CONFLICT: ' : '') + shown(res)]);
        frames.push({ line, note, view: 'table', cols: ['Gap', 'Base', 'Ours', 'Theirs', 'Result'], rows: regionRows.map((r) => r.slice()), hl: { [`${regionRows.length - 1},4`]: kind === 'conflict' ? 'miss' : 'done' } });
        if (!g.end) out.push(B[g.bi]);
        pb = g.bi; po = g.oi; pt = g.ti;
      });
      frames.push({ line: 8, note: `Done: ${out.length} merged line(s) with ${conflicts} conflict block(s).`, view: 'table', cols: ['Gap', 'Base', 'Ours', 'Theirs', 'Result'], rows: regionRows.map((r) => r.slice()), hl: {} });
      return { frames, result: { lines: out, conflicts } };
    },
    gen(r) {
      const mk = () => Array.from({ length: Math.floor(r() * 6) }, () => 'abcx'[Math.floor(r() * 4)]).join('|');
      return { base: mk(), ours: mk(), theirs: mk() };
    },
    tests: [
      { input: { base: 'a|b|c', ours: 'a|X|c', theirs: 'a|Y|c' }, expect: { lines: ['a', '<<<<<<< ours', 'X', '||||||| base', 'b', '=======', 'Y', '>>>>>>> theirs', 'c'], conflicts: 1 } },
      { input: { base: 'a|b|c', ours: 'a|b|c|d', theirs: 'a|B|c' }, expect: { lines: ['a', 'B', 'c', 'd'], conflicts: 0 } },
      { input: { base: '', ours: 'x', theirs: '' }, expect: { lines: ['x'], conflicts: 0 } },
      { input: { base: 'a|b', ours: 'a', theirs: 'a' }, expect: { lines: ['a'], conflicts: 0 } },
    ],
  });

  /* ---------- semantic versions ---------- */
  const SEMVER = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-([0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*))?(?:\+[0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*)?$/;
  const parseV = (s) => {
    const m = SEMVER.exec(s);
    return { core: [Number(m[1]), Number(m[2]), Number(m[3])], pre: m[4] ? m[4].split('.') : null };
  };
  const isNum = (x) => /^\d+$/.test(x);
  // returns { c: -1 | 0 | 1, why } comparing precedence (build metadata ignored)
  function cmpV(a, b) {
    const va = parseV(a), vb = parseV(b);
    for (let k = 0; k < 3; k++) {
      if (va.core[k] !== vb.core[k]) return { c: va.core[k] < vb.core[k] ? -1 : 1, why: `${['major', 'minor', 'patch'][k]} ${va.core[k]} vs ${vb.core[k]}` };
    }
    const pa = va.pre, pb = vb.pre;
    if (!pa && !pb) return { c: 0, why: 'same version (build metadata is ignored)' };
    if (!pa) return { c: 1, why: 'a release is higher than its pre-release' };
    if (!pb) return { c: -1, why: 'a pre-release is lower than its release' };
    for (let k = 0; k < Math.min(pa.length, pb.length); k++) {
      const x = pa[k], y = pb[k];
      if (x === y) continue;
      if (isNum(x) && isNum(y)) return { c: Number(x) < Number(y) ? -1 : 1, why: `numbers ${x} vs ${y}` };
      if (isNum(x)) return { c: -1, why: 'a number sorts below text' };
      if (isNum(y)) return { c: 1, why: 'a number sorts below text' };
      return { c: x < y ? -1 : 1, why: `text ${x} vs ${y} (ASCII order)` };
    }
    if (pa.length === pb.length) return { c: 0, why: 'identical pre-release' };
    return pa.length < pb.length ? { c: -1, why: 'fewer identifiers is lower' } : { c: 1, why: 'more identifiers is higher' };
  }
  A.add({
    id: 'semver-sort', name: 'Semantic version comparison and sorting', domain: 'swe', skill: 'swe.vcs', view: 'array', family: 'Versioning',
    summary: 'A semantic version has three numbers, MAJOR.MINOR.PATCH, and may add a pre-release tag such as -beta.2 and build metadata such as +build.5. Compare the numbers first, as numbers, so 1.10.0 is higher than 1.9.0. Then a release beats its own pre-release, and pre-release parts are compared one by one. Build metadata never changes the order. This program sorts a list with insertion sort, which keeps equal versions in the order they were given.',
    complexity: [['Time', 'O(n²) for insertion sort on n versions'], ['Extra space', 'O(1) beyond the list'], ['Stable', 'yes: equal versions keep their input order']],
    code: [
      'for i from 1 to n-1:',
      '  key = a[i]; hold it aside; j = i - 1',
      '  while j >= 0 and a[j] is higher than key (by semantic version order):',
      '    a[j+1] = a[j]; j = j - 1',
      '  a[j+1] = key',
      'done: a is sorted from lowest to highest',
    ],
    inputs: [
      { key: 'versions', label: 'Versions (separated by spaces or commas)', type: 'text', default: '1.0.0-beta 1.0.0 2.0.0-rc.1 1.10.0 1.9.0 1.0.0-alpha', max: 120 },
    ],
    presets: [
      { label: 'Pre-release ladder', values: { versions: '1.0.0 1.0.0-rc.1 1.0.0-beta.11 1.0.0-beta.2 1.0.0-beta 1.0.0-alpha.beta 1.0.0-alpha.1 1.0.0-alpha' } },
      { label: 'Build metadata ties', values: { versions: '2.0.0+build.5 1.9.9 2.0.0' } },
      { label: 'Numbers, not text', values: { versions: '1.10.0 1.9.0 1.9.10' } },
    ],
    run({ versions }) {
      const arr = String(versions).split(/[\s,]+/).filter(Boolean), frames = [];
      const snap = (line, note, hl, ptr, side) => frames.push({
        line, note, view: 'array', rows: [{ label: 'Versions', cells: arr.slice(), hl: hl || {}, ptr: ptr || {} }],
        side: side || undefined,
      });
      snap(-1, arr.length ? `Sort ${arr.length} version(s) from lowest to highest precedence.` : 'No versions to sort.');
      for (let i = 1; i < arr.length; i++) {
        const key = arr[i];
        let j = i - 1;
        const held = [{ label: 'Held aside', items: [key] }];
        snap(1, `Hold ${key} aside. The cells to its left are already sorted.`, { [i]: 'active' }, { key: i }, held);
        while (j >= 0) {
          const r = cmpV(arr[j], key);
          snap(2, `${arr[j]} vs ${key}: ${r.why}. ${r.c > 0 ? `${arr[j]} is higher, so move it one cell right.` : `${arr[j]} is not higher, so ${key} belongs right after it.`}`, { [j]: 'compare', [i]: 'active' }, { j }, held);
          if (r.c <= 0) break;
          arr[j + 1] = arr[j];
          j -= 1;
        }
        arr[j + 1] = key;
        snap(4, `Put ${key} in cell ${j + 1}. The first ${i + 1} cell(s) are now in order.`, { [j + 1]: 'done' });
      }
      const all = {};
      arr.forEach((_, q) => { all[q] = 'done'; });
      snap(5, arr.length ? `Done. The highest version is ${arr[arr.length - 1]}.` : 'Done. Nothing to sort.', all);
      return { frames, result: { sorted: arr.slice(), latest: arr.length ? arr[arr.length - 1] : null } };
    },
    gen(r) {
      const pre = ['', '', '-alpha', '-beta.2', '-rc.1', '-1', '-alpha.1', '+b.3'];
      const out = [];
      for (let i = 0; i < Math.floor(r() * 6); i++) {
        out.push(`${Math.floor(r() * 3)}.${Math.floor(r() * 3)}.${Math.floor(r() * 3)}${pre[Math.floor(r() * pre.length)]}`);
      }
      return { versions: out.join(' ') };
    },
    tests: [
      { input: { versions: '1.0.0, 1.0.0-alpha' }, expect: { sorted: ['1.0.0-alpha', '1.0.0'], latest: '1.0.0' } },
      { input: { versions: '2.0.0+build.5 1.9.9 2.0.0' }, expect: { sorted: ['1.9.9', '2.0.0+build.5', '2.0.0'], latest: '2.0.0' } },
      { input: { versions: '1.0.0 1.0.0-rc.1 1.0.0-beta.11 1.0.0-beta.2 1.0.0-beta 1.0.0-alpha.beta 1.0.0-alpha.1 1.0.0-alpha' }, expect: { sorted: ['1.0.0-alpha', '1.0.0-alpha.1', '1.0.0-alpha.beta', '1.0.0-beta', '1.0.0-beta.2', '1.0.0-beta.11', '1.0.0-rc.1', '1.0.0'], latest: '1.0.0' } },
      { input: { versions: '' }, expect: { sorted: [], latest: null } },
    ],
  });

  /* ---------- dependency install order ---------- */
  A.add({
    id: 'dependency-resolution', name: 'Dependency install order (topological)', domain: 'swe', skill: 'swe.devops', view: 'graph', family: 'Build and deploy',
    summary: 'When package B needs package A, A must be installed first. Each arrow A to B says A must come before B. Kahn\'s method repeatedly installs a package that has no arrows left pointing into it. When several are ready, this version picks the smallest name, so the order is always the same. If some packages never become ready, the arrows contain a cycle, so no order exists; the packages stuck behind the cycle are listed too. The graph view shows the arrows being removed one at a time.',
    complexity: [['Time', 'O((V + E) log V) with a sorted ready list (V names, E arrows)'], ['Extra space', 'O(V + E)'], ['Result', 'an order, or a cycle report']],
    code: [
      'indegree[v] = number of distinct arrows into v',
      'ready = all names with indegree 0',
      'while ready is not empty:',
      '  u = the smallest name in ready; remove it',
      '  install u (add it to the order)',
      '  for each arrow u -> v:',
      '    indegree[v] -= 1; if indegree[v] is 0: add v to ready',
      '  (the loop repeats)',
      'done: the order; names left over mean a cycle',
    ],
    inputs: [
      { key: 'edges', label: 'Arrows, each "A-B" meaning A before B', type: 'edges', default: 'A-C, B-C, C-D, B-D, E-D', max: 30 },
    ],
    presets: [
      { label: 'A cycle', values: { edges: 'A-B, B-C, C-A' } },
      { label: 'Two roots, one sink', values: { edges: 'X-Z, Y-Z' } },
    ],
    legend: { done: 'installed', frontier: 'ready', active: 'installing now', path: 'arrow just used' },
    run({ edges }) {
      const nodes = H.nodesOf(edges), frames = [];
      const seen = new Set(), E = [];
      edges.forEach(([u, v]) => { const k = u + '>' + v; if (!seen.has(k)) { seen.add(k); E.push([u, v]); } });
      const succ = {}, indeg = {};
      nodes.forEach((n) => { succ[n] = []; indeg[n] = 0; });
      E.forEach(([u, v]) => { succ[u].push(v); indeg[v] += 1; });
      nodes.forEach((n) => succ[n].sort());
      const ready = nodes.filter((n) => indeg[n] === 0), order = [];
      const frame = (line, note, cur, eh) => {
        const nh = {};
        nodes.forEach((n) => { if (order.includes(n)) nh[n] = 'done'; else if (ready.includes(n)) nh[n] = 'frontier'; });
        if (cur != null) nh[cur] = 'active';
        frames.push({
          line, note, nodes: nodes.map((id) => ({ id })), edges: E.map(([u, v]) => [u, v, 1]), directed: true, weighted: false,
          nodeHl: nh, edgeHl: eh || {}, nodeLabel: Object.fromEntries(nodes.map((n) => [n, 'in ' + indeg[n]])),
          side: [{ label: 'Ready (smallest name first)', items: ready.slice() }, { label: 'Install order', items: order.slice() }],
        });
      };
      frame(0, nodes.length ? 'Count the arrows into each name. A name with no arrows into it is ready to install.' : 'No names, so there is nothing to install.', null, {});
      while (ready.length) {
        ready.sort();
        const u = ready.shift();
        order.push(u);
        frame(3, `${u} is the smallest ready name, so install it next.`, u, {});
        for (const v of succ[u]) {
          indeg[v] -= 1;
          const eh = { [H.ek(u, v, true)]: 'path' };
          if (indeg[v] === 0) {
            ready.push(v);
            frame(6, `${v} has no arrows left into it, so it is ready.`, u, eh);
          } else {
            frame(6, `${v} still waits for ${indeg[v]} more arrow(s).`, u, eh);
          }
        }
      }
      const stuck = nodes.filter((n) => !order.includes(n));
      frame(stuck.length ? 7 : 8, stuck.length ? `Only ${order.length} of ${nodes.length} names could be ordered. ${stuck.join(', ')} cannot start, because of a cycle.` : `Done: install in this order: ${order.join(', ')}.`, null, {});
      return { frames, result: { order: stuck.length ? null : order, stuck } };
    },
    gen(r) {
      const names = 'ABCDE', m = Math.floor(r() * 8), edges = [];
      for (let i = 0; i < m; i++) edges.push([names[Math.floor(r() * 5)], names[Math.floor(r() * 5)], 1]);
      return { edges };
    },
    tests: [
      { input: { edges: [['A', 'C', 1], ['B', 'C', 1], ['C', 'D', 1], ['B', 'D', 1], ['E', 'D', 1]] }, expect: { order: ['A', 'B', 'C', 'E', 'D'], stuck: [] } },
      { input: { edges: [['A', 'B', 1], ['B', 'C', 1], ['C', 'A', 1]] }, expect: { order: null, stuck: ['A', 'B', 'C'] } },
      { input: { edges: [['A', 'B', 1], ['B', 'A', 1], ['B', 'C', 1]] }, expect: { order: null, stuck: ['A', 'B', 'C'] } },
      { input: { edges: [['X', 'X', 1]] }, expect: { order: null, stuck: ['X'] } },
      { input: { edges: [] }, expect: { order: [], stuck: [] } },
    ],
  });

  /* ---------- load balancing ---------- */
  A.add({
    id: 'round-robin-lb', name: 'Load balancing: round robin, weighted and least connections', domain: 'swe', skill: 'swe.design', view: 'table', family: 'System design',
    summary: 'A load balancer sends each request to one of several servers. Round robin takes the servers in turn and ignores their size. Smooth weighted round robin gives a server with weight 5 five out of every seven requests when the weights total 7 (the pattern repeats every seven requests), and it spreads those picks evenly instead of sending them in a block. Least connections sends each request to the server with the fewest open connections, so a slow server, which holds its connections longer, gets fewer new requests. The table shows the state after every decision.',
    complexity: [['Time per request', 'O(n) for n servers'], ['Extra space', 'O(n) for the counters'], ['Round robin', 'fixed order, no state beyond a counter']],
    code: [
      'for each request k from 0 to requests - 1:',
      '  rr: server = k mod n',
      '  wrr: add each weight to its running total; server = the largest total (ties: first); subtract the sum of weights from it',
      '  least: close connections whose hold time is over; server = the fewest open (ties: first); open one there',
      '  count the request on that server; record the row',
      'done: the server for each request, and the count per server',
    ],
    inputs: [
      { key: 'method', label: 'Method', type: 'choice', options: [['rr', 'Round robin'], ['wrr', 'Weighted round robin (smooth)'], ['least', 'Least connections']], default: 'wrr' },
      { key: 'servers', label: 'Server names (separated by spaces)', type: 'text', default: 'A B C', max: 40 },
      { key: 'weights', label: 'Weight of each server, in the same order (1 to 5)', type: 'numbers', default: '5 1 1', max: 8, int: true, lo: 1, hi: 5 },
      { key: 'requests', label: 'Number of requests', type: 'int', default: '7', lo: 0, hi: 20 },
      { key: 'hold', label: 'Hold time (later requests before a connection closes)', type: 'int', default: '2', lo: 1, hi: 6 },
    ],
    presets: [
      { label: 'Least connections', values: { method: 'least', servers: 'A B', weights: '1 1', requests: '4', hold: '2' } },
      { label: 'Round robin, three servers', values: { method: 'rr', servers: 'A B C', weights: '1 1 1', requests: '5', hold: '1' } },
    ],
    run({ method, servers, weights, requests, hold }) {
      const names = words(servers), n = names.length;
      if (weights.length !== n) throw new Error('Give one weight for each server name.');
      if (n === 0 && requests > 0) throw new Error('Name at least one server.');
      const counts = Array(n).fill(0), cur = Array(n).fill(0), open = Array(n).fill(0);
      const pending = [], assigned = [], rows = [], rowLabels = [], frames = [];
      const total = weights.reduce((x, y) => x + y, 0);
      const snap = (line, note, hl) => frames.push({ line, note, view: 'table', cols: names.slice(), rowLabels: rowLabels.slice(), corner: 'after request', rows: rows.map((r) => r.slice()), hl: hl || {} });
      snap(-1, `Send ${requests} request(s) to ${n} server(s) using the "${method}" method.`);
      for (let k = 0; k < requests; k++) {
        let s, note;
        if (method === 'rr') {
          s = k % n;
          snap(1, `Request ${k}: ${k} mod ${n} = ${s}, so it goes to ${names[s]}.`);
          note = `Round robin: request ${k} goes to ${names[s]}.`;
        } else if (method === 'wrr') {
          for (let q = 0; q < n; q++) cur[q] += weights[q];
          snap(2, `Request ${k}: each server's running total goes up by its weight. The totals are now ${cur.join(', ')}.`);
          s = 0;
          for (let q = 1; q < n; q++) if (cur[q] > cur[s]) s = q;
          cur[s] -= total;
          note = `${names[s]} has the largest total, so it takes request ${k}. Subtract the sum of all weights, ${total}, from its total, so the smaller servers get their turn.`;
        } else {
          for (let p = pending.length - 1; p >= 0; p--) {
            if (pending[p].at === k) { open[pending[p].s] -= 1; pending.splice(p, 1); }
          }
          snap(3, `Request ${k}: connections whose hold time is over are closed. Open now: ${open.join(', ')}.`);
          s = 0;
          for (let q = 1; q < n; q++) if (open[q] < open[s]) s = q;
          open[s] += 1;
          pending.push({ s, at: k + hold });
          note = `${names[s]} has the fewest open connections (ties go to the first), so it takes request ${k}.`;
        }
        counts[s] += 1;
        assigned.push(names[s]);
        rows.push(method === 'rr' ? counts.slice() : method === 'wrr' ? cur.slice() : open.slice());
        rowLabels.push(`#${k} → ${names[s]}`);
        snap(4, note, { [`${rows.length - 1},${s}`]: 'done' });
      }
      snap(5, `Done: ${assigned.length} request(s). Counts per server: ${counts.join(', ')}.`, {});
      return { frames, result: { assigned, counts: counts.slice() } };
    },
    gen(r) {
      const method = ['rr', 'wrr', 'least'][Math.floor(r() * 3)];
      const n = 1 + Math.floor(r() * 4);
      return {
        method,
        servers: 'ABCD'.slice(0, n).split('').join(' '),
        weights: Array.from({ length: n }, () => 1 + Math.floor(r() * 5)),
        requests: Math.floor(r() * 11),
        hold: 1 + Math.floor(r() * 4),
      };
    },
    tests: [
      { input: { method: 'wrr', servers: 'A B C', weights: [5, 1, 1], requests: 7, hold: 2 }, expect: { assigned: ['A', 'A', 'B', 'A', 'C', 'A', 'A'], counts: [5, 1, 1] } },
      { input: { method: 'rr', servers: 'A B C', weights: [1, 1, 1], requests: 5, hold: 1 }, expect: { assigned: ['A', 'B', 'C', 'A', 'B'], counts: [2, 2, 1] } },
      { input: { method: 'least', servers: 'A B', weights: [1, 1], requests: 4, hold: 2 }, expect: { assigned: ['A', 'B', 'A', 'B'], counts: [2, 2] } },
      { input: { method: 'least', servers: 'A B', weights: [1, 1], requests: 4, hold: 1 }, expect: { assigned: ['A', 'A', 'A', 'A'], counts: [4, 0] } },
      { input: { method: 'rr', servers: 'A B C', weights: [1, 1, 1], requests: 0, hold: 1 }, expect: { assigned: [], counts: [0, 0, 0] } },
    ],
  });

  /* ---------- cache-aside with TTL ---------- */
  A.add({
    id: 'cache-aside', name: 'Cache-aside with TTL expiry', domain: 'swe', skill: 'swe.design', view: 'table', family: 'System design',
    summary: 'In cache-aside, the application checks a fast cache first. On a miss it reads the database and stores the value in the cache for a time-to-live (TTL). Each entry expires after the TTL, so old data cannot live forever. On a write, the database is updated first and the cached copy is deleted, so the next read loads the new value. An entry stops counting as valid at the exact moment its time runs out. The Lab handles one operation at a time; a real cache can race, so a read that started before a write may put an old value back. The table shows the clock, the cache and the database after every step, with each read marked hit or miss.',
    complexity: [['Read', 'O(1) hash lookup, plus one database read on a miss'], ['Write', 'O(1) database write and cache delete'], ['Extra space', 'O(keys in cache)']],
    code: [
      'read(k):',
      '  if the cache has k and now < expires: hit, return the cached value',
      '  miss: value = database[k] (null if there is none)',
      '  if value is not null: store it in the cache until now + ttl',
      '  return value',
      'write(k, v): update the database first, then delete the cache entry for k',
      'tick(n): now = now + n',
      'done: the reads, the hit or miss trace, and the counts',
    ],
    inputs: [
      { key: 'ops', label: 'Operations: r key, w key value, t n (separated by commas)', type: 'text', default: 'w a 1, r a, r a, t 5, r a, w a 2, r a', max: 120 },
      { key: 'ttl', label: 'Time to live for a cached value', type: 'int', default: '10', lo: 1, hi: 20 },
    ],
    presets: [
      { label: 'Stale read prevented by a write', values: { ops: 'w a 1, r a, w a 2, r a', ttl: '10' } },
      { label: 'Expiry at exactly the TTL', values: { ops: 'w a 1, r a, t 5, r a', ttl: '5' } },
    ],
    run({ ops, ttl }) {
      const list = String(ops).split(',').map((s) => s.trim()).filter(Boolean);
      const db = new Map(), cache = new Map(), reads = [], trace = [], rows = [], frames = [];
      let now = 0, hits = 0, misses = 0;
      const cacheText = () => [...cache.keys()].sort().map((k) => { const e = cache.get(k); return `${k}=${e.v} until ${e.exp}${now >= e.exp ? ' (expired)' : ''}`; }).join(', ') || '(empty)';
      const dbText = () => [...db.keys()].sort().map((k) => `${k}=${db.get(k)}`).join(', ') || '(empty)';
      const show = (line, note) => frames.push({
        line, note, view: 'table', cols: ['Step', 'Op', 'Clock', 'Cache', 'Database', 'Result'],
        rows: rows.map((r) => r.slice()), hl: rows.length ? { [`${rows.length - 1},5`]: 'active' } : {},
      });
      show(-1, 'Start with an empty cache, an empty database and the clock at 0. A read always checks the cache first.');
      list.forEach((op, idx) => {
        const t = op.split(/\s+/);
        const step = String(idx + 1);
        if (t[0] === 'r' && t.length === 2) {
          const k = t[1];
          rows.push([step, op, String(now), cacheText(), dbText(), '…']);
          show(1, `Read ${k}: look in the cache first. Is there an entry that has not expired?`);
          const row = rows[rows.length - 1];
          const e = cache.get(k);
          if (e && now < e.exp) {
            hits += 1; trace.push('hit'); reads.push(e.v);
            row[3] = cacheText(); row[5] = `hit: ${e.v}`;
            show(1, `Hit: ${k} is ${e.v}. The database is not touched.`);
          } else {
            misses += 1; trace.push('miss');
            const v = db.has(k) ? db.get(k) : null;
            reads.push(v);
            if (v !== null) cache.set(k, { v, exp: now + ttl });
            row[3] = cacheText(); row[4] = dbText(); row[5] = `miss: ${v}`;
            show(v !== null ? 3 : 2, v !== null
              ? `Miss: read the database (${v}) and store it in the cache until ${now + ttl}.`
              : `Miss, and the database has no ${k} either, so the answer is null. Nothing is cached.`);
          }
        } else if (t[0] === 'w' && t.length === 3 && /^\d+$/.test(t[2])) {
          const k = t[1], v = Number(t[2]);
          db.set(k, v);
          cache.delete(k);
          rows.push([step, op, String(now), cacheText(), dbText(), 'stored']);
          show(5, `Write ${k} = ${v}: update the database first, then delete the cache entry for ${k}, so no stale copy survives.`);
        } else if (t[0] === 't' && t.length === 2 && /^\d+$/.test(t[1])) {
          now += Number(t[1]);
          rows.push([step, op, String(now), cacheText(), dbText(), 'time passes']);
          show(6, `Time moves forward by ${t[1]}. The clock is now ${now}.`);
        } else {
          throw new Error(`Cannot read "${op}". Use r key, w key value, or t n.`);
        }
      });
      show(7, `Done: ${reads.length} read(s), ${hits} hit(s) and ${misses} miss(es).`);
      return { frames, result: { reads, trace, hits, misses } };
    },
    gen(r) {
      const n = Math.floor(r() * 9), ops = [];
      for (let i = 0; i < n; i++) {
        const k = ['a', 'b'][Math.floor(r() * 2)], q = r();
        if (q < 0.4) ops.push(`r ${k}`);
        else if (q < 0.75) ops.push(`w ${k} ${1 + Math.floor(r() * 9)}`);
        else ops.push(`t ${1 + Math.floor(r() * 4)}`);
      }
      return { ops: ops.join(', '), ttl: 1 + Math.floor(r() * 6) };
    },
    tests: [
      { input: { ops: 'w a 1, r a, r a, t 5, r a, w a 2, r a', ttl: 10 }, expect: { reads: [1, 1, 1, 2], trace: ['miss', 'hit', 'hit', 'miss'], hits: 2, misses: 2 } },
      { input: { ops: 'w a 1, r a, t 5, r a', ttl: 5 }, expect: { reads: [1, 1], trace: ['miss', 'miss'], hits: 0, misses: 2 } },
      { input: { ops: 'r z, r z', ttl: 3 }, expect: { reads: [null, null], trace: ['miss', 'miss'], hits: 0, misses: 2 } },
      { input: { ops: 'w a 1, r a, w a 9, r a', ttl: 10 }, expect: { reads: [1, 9], trace: ['miss', 'miss'], hits: 0, misses: 2 } },
      { input: { ops: '', ttl: 3 }, expect: { reads: [], trace: [], hits: 0, misses: 0 } },
    ],
  });

  /* ---------- retry with exponential back-off and jitter ---------- */
  A.add({
    id: 'retry-backoff', name: 'Retry with exponential back-off and jitter (seeded)', domain: 'swe', skill: 'swe.api', view: 'table', family: 'Resilience',
    summary: 'When a call fails, retrying at once often fails again. Exponential back-off waits longer each time, doubling the base delay until it reaches a cap. Jitter adds randomness so many clients do not retry at the same instant. This version uses "equal jitter": each wait is between half and all of its delay. The random numbers come from a seed, so the same seed always gives the same waits, which makes the schedule testable.',
    complexity: [['Time', 'O(attempts)'], ['Extra space', 'O(attempts) for the list of waits'], ['Guarantee', 'each wait is at least half of its capped delay']],
    code: [
      'random = a seeded generator (seed): one number u in [0, 1) per retry, in order',
      'for k from 0 to attempts - 1:',
      '  delay = min(cap, base × 2^k)',
      '  u = next draw',
      '  wait = floor(delay × (0.5 + 0.5 × u))',
      '  total = total + wait',
      'done: the waits and their total',
    ],
    inputs: [
      { key: 'seed', label: 'Seed for the random draws', type: 'int', default: '7', lo: 1, hi: 99999 },
      { key: 'attempts', label: 'Number of retries', type: 'int', default: '5', lo: 0, hi: 6 },
      { key: 'base', label: 'Base delay', type: 'int', default: '50', lo: 1, hi: 100 },
      { key: 'cap', label: 'Cap on any single delay', type: 'int', default: '400', lo: 1, hi: 500 },
    ],
    presets: [
      { label: 'Cap reached', values: { seed: '1', attempts: '3', base: '100', cap: '150' } },
      { label: 'Different seed, same rule', values: { seed: '42', attempts: '3', base: '20', cap: '500' } },
    ],
    run({ seed, attempts, base, cap }) {
      const rng = H.rng(seed), waits = [], rows = [], frames = [];
      let total = 0;
      const snap = (line, note, hl) => frames.push({ line, note, view: 'table', cols: ['Retry', 'Delay (capped)', 'Draw u', 'Wait'], rows: rows.map((r) => r.slice()), hl: hl || {} });
      snap(-1, `Retry up to ${attempts} time(s). The same seed (${seed}) always gives the same waits.`);
      for (let k = 0; k < attempts; k++) {
        const delay = Math.min(cap, base * Math.pow(2, k));
        const u = rng();
        rows.push([String(k + 1), String(delay), String(r4(u)), '…']);
        snap(2, `Retry ${k + 1}: the capped delay is ${delay}. The random number is u = ${r4(u)}, from 0 up to, but not including, 1.`, { [`${k},1`]: 'active' });
        const wait = Math.floor(delay * (0.5 + 0.5 * u));
        waits.push(wait);
        total += wait;
        rows[k][3] = String(wait);
        snap(4, `Wait = floor(${delay} × (0.5 + 0.5 × ${r4(u)})) = ${wait}. Running total: ${total}.`, { [`${k},3`]: 'done' });
      }
      snap(6, `Done: waits ${waits.join(', ') || 'none'}, total ${total}.`, {});
      return { frames, result: { waits, total } };
    },
    gen(r) {
      return { seed: 1 + Math.floor(r() * 99999), attempts: Math.floor(r() * 7), base: 1 + Math.floor(r() * 50), cap: 1 + Math.floor(r() * 200) };
    },
    tests: [
      { input: { seed: 1, attempts: 2, base: 100, cap: 1000 }, expect: { waits: [50, 101], total: 151 } },
      { input: { seed: 1, attempts: 3, base: 100, cap: 150 }, expect: { waits: [50, 76, 121], total: 247 } },
      { input: { seed: 1, attempts: 1, base: 300, cap: 100 }, expect: { waits: [50], total: 50 } },
      { input: { seed: 1, attempts: 0, base: 10, cap: 10 }, expect: { waits: [], total: 0 } },
    ],
  });

  /* ---------- k-means ---------- */
  const KCOL = ['low', 'high', 'pivot', 'done'];
  A.add({
    id: 'kmeans', name: 'k-means clustering (fixed starting centres)', domain: 'swe', skill: 'swe.cloud_ai', view: 'graph', family: 'Machine learning',
    summary: 'k-means splits points into k groups. Start with k centres. Assign each point to its nearest centre. Then move each centre to the average of the points assigned to it, and repeat. Each round can only lower the total squared distance, so the groups settle. But they settle only at a local optimum: a different start can end in a different grouping that is worse. This version starts from the first k points and runs a fixed number of rounds, so every run gives the same answer. The graph shows points coloured by group.',
    complexity: [['Time per round', 'O(n × k) distance checks'], ['Extra space', 'O(n + k)'], ['Result', 'centres and labels, rounded to 4 decimals']],
    code: [
      'centres = the first k points (fixed start)',
      'repeat iters times:',
      '  for each point: label = its nearest centre (squared distance; ties go to the lower index)',
      '  for each centre: move it to the mean of its points (no points: keep it)',
      'final labels: each point goes to its nearest centre',
      'done: centres (rounded to 4 decimals) and labels',
    ],
    inputs: [
      { key: 'pts', label: 'Points as x y pairs', type: 'numbers', default: '1 1 1.5 2 1 0.5 8 8 9 9 8.5 9', max: 16, lo: -20, hi: 20 },
      { key: 'k', label: 'Number of groups k', type: 'int', default: '2', lo: 1, hi: 4 },
      { key: 'iters', label: 'Number of rounds', type: 'int', default: '3', lo: 1, hi: 6 },
    ],
    presets: [
      { label: 'Two clear groups', values: { pts: '0 0 0 1 10 10 10 11', k: '2', iters: '2' } },
      { label: 'Empty group keeps its centre', values: { pts: '0 0 0 0 5 5', k: '2', iters: '1' } },
    ],
    legend: { low: 'group 1', high: 'group 2', pivot: 'group 3', done: 'group 4', active: 'being assigned' },
    run({ pts, k, iters }) {
      if (pts.length % 2) throw new Error('Give an x and a y for every point.');
      const n = pts.length / 2, frames = [];
      const P = [];
      for (let i = 0; i < n; i++) P.push([pts[2 * i], pts[2 * i + 1]]);
      const pos = layoutOf(P.length ? P : [[0, 0]]);
      let C = P.slice(0, k).map((p) => p.slice());
      const lab = Array(n).fill(-1);
      const d2 = (p, c) => { const dx = p[0] - c[0], dy = p[1] - c[1]; return dx * dx + dy * dy; };
      const frame = (line, note, cur) => {
        const nodes = [], nh = {}, nl = {};
        P.forEach((p, i) => {
          const q = pos(p);
          nodes.push({ id: 'p' + i, label: 'p' + i, x: q[0], y: q[1] });
          if (lab[i] >= 0) { nh['p' + i] = KCOL[lab[i]]; nl['p' + i] = 'to C' + (lab[i] + 1); }
        });
        C.forEach((c, j) => { const q = pos(c); nodes.push({ id: 'c' + j, label: 'C' + (j + 1), x: q[0], y: q[1] }); });
        if (cur != null) nh['p' + cur] = 'active';
        frames.push({ line, note, nodes, edges: [], weighted: false, nodeHl: nh, nodeLabel: nl });
      };
      const assign = (line, it) => {
        for (let i = 0; i < n; i++) {
          const ds = C.map((c) => d2(P[i], c));
          let best = 0;
          for (let j = 1; j < k; j++) if (ds[j] < ds[best]) best = j;
          lab[i] = best;
          const tag = it ? `Round ${it}: ` : 'Final: ';
          frame(line, `${tag}p${i} at (${P[i][0]}, ${P[i][1]}) has squared distances ${ds.map((v) => r2(v)).join(', ')} to the centres in order (C1 first), so it joins C${best + 1}.`, i);
        }
      };
      if (k > n) {
        frame(0, `There are ${n} point(s) but ${k} groups were asked for, so there is no answer.`, null);
        frame(5, 'Done: no answer (null).', null);
        return { frames, result: null };
      }
      frame(0, `Start. The centres are the first ${k} point(s), called C1, C2 and so on.`, null);
      for (let it = 1; it <= iters; it++) {
        assign(2, it);
        C = C.map((c, j) => {
          const mem = [];
          for (let i = 0; i < n; i++) if (lab[i] === j) mem.push(P[i]);
          if (!mem.length) return c.slice();
          let sx = 0, sy = 0;
          mem.forEach((p) => { sx += p[0]; sy += p[1]; });
          return [sx / mem.length, sy / mem.length];
        });
        frame(3, `Round ${it} done: each centre moves to the mean of its points. A centre with no points stays put.`, null);
      }
      assign(4, 0);
      frame(5, `Done. The centres are ${C.map((c) => `(${r4(c[0])}, ${r4(c[1])})`).join(', ')}.`, null);
      if (!P.length) return { frames, result: { centres: [], labels: [] } };
      return { frames, result: { centres: C.map((c) => [r4(c[0]), r4(c[1])]), labels: lab.slice() } };
    },
    gen(r) {
      const n = 2 + Math.floor(r() * 5), pts = [];
      for (let i = 0; i < n; i++) pts.push(Math.floor(r() * 10), Math.floor(r() * 10));
      return { pts, k: 1 + Math.floor(r() * Math.min(3, n)), iters: 1 + Math.floor(r() * 4) };
    },
    tests: [
      { input: { pts: [0, 0, 0, 1, 10, 10, 10, 11], k: 2, iters: 2 }, expect: { centres: [[0, 0.5], [10, 10.5]], labels: [0, 0, 1, 1] } },
      { input: { pts: [0, 0, 0, 0, 5, 5], k: 2, iters: 1 }, expect: { centres: [[1.6667, 1.6667], [0, 0]], labels: [1, 1, 0] } },
      { input: { pts: [1, 2, 3, 4], k: 1, iters: 1 }, expect: { centres: [[2, 3]], labels: [0, 0] } },
      { input: { pts: [1, 1], k: 2, iters: 1 }, expect: null },
    ],
  });

  /* ---------- linear regression by gradient descent ---------- */
  A.add({
    id: 'linear-regression-gd', name: 'Linear regression by gradient descent', domain: 'swe', skill: 'swe.cloud_ai', view: 'table', family: 'Machine learning',
    summary: 'Linear regression fits a line y = w × x + b to points. Gradient descent starts with w = 0 and b = 0, then measures how wrong the line is with the mean squared error (the average of the squared gaps between the line and each y). The gradient is the slope of that error with respect to w or b. It moves w and b a small step (the learning rate) against the gradient, which lowers the error. Too large a step overshoots the lowest point, so the numbers blow up, which the table shows. Here the number of rounds is fixed, so the result is always the same.',
    complexity: [['Time per round', 'O(n) for n points'], ['Extra space', 'O(1)'], ['Result', 'w, b and the mean squared error, rounded to 4 decimals']],
    code: [
      'w = 0; b = 0 (fixed start)',
      'repeat iters times:',
      '  error_i = (w × x_i + b) − y_i for each point',
      '  dw = (2 / n) × sum(error_i × x_i);  db = (2 / n) × sum(error_i)',
      '  w = w − rate × dw;  b = b − rate × db (both use the old values)',
      '  (the table shows the new mean squared error)',
      'done: w, b and the mean squared error, rounded to 4 decimals',
    ],
    inputs: [
      { key: 'xs', label: 'x values', type: 'numbers', default: '0 1 2 3', max: 12, lo: -10, hi: 10 },
      { key: 'ys', label: 'y values (same count)', type: 'numbers', default: '1 3 5 7', max: 12, lo: -10, hi: 10 },
      { key: 'rate', label: 'Learning rate in hundredths (5 means 0.05)', type: 'int', default: '5', lo: 1, hi: 100 },
      { key: 'iters', label: 'Number of rounds', type: 'int', default: '6', lo: 1, hi: 50 },
    ],
    presets: [
      { label: 'Perfect line, slow steps', values: { xs: '0 1 2 3', ys: '1 3 5 7', rate: '5', iters: '30' } },
      { label: 'Step too big: values blow up', values: { xs: '0 1 2 3', ys: '1 3 5 7', rate: '100', iters: '6' } },
    ],
    run({ xs, ys, rate, iters }) {
      if (xs.length !== ys.length) throw new Error('Give one y for each x.');
      const n = xs.length, lr = rate / 100, frames = [], rows = [];
      const cols = ['Round', 'w', 'b', 'MSE'];
      const mse = (w, b) => { let s = 0; for (let i = 0; i < n; i++) { const e = w * xs[i] + b - ys[i]; s += e * e; } return s / n; };
      frames.push({ line: 0, note: n ? `Start with w = 0 and b = 0 on ${n} point(s). Learning rate ${lr}.` : 'No points: there is no line to fit.', view: 'table', cols, rows: [], hl: {} });
      if (!n) { frames.push({ line: 6, note: 'Done. No answer, because there are no points.', view: 'table', cols, rows: [], hl: {} }); return { frames, result: null }; }
      let w = 0, b = 0;
      for (let it = 1; it <= iters; it++) {
        let gw = 0, gb = 0;
        for (let i = 0; i < n; i++) {
          const e = w * xs[i] + b - ys[i];
          gw += e * xs[i];
          gb += e;
        }
        const dw = (2 / n) * gw, db = (2 / n) * gb;
        frames.push({ line: 3, note: `Round ${it}: the slope gradient is dw = ${r4(dw)} and the intercept gradient is db = ${r4(db)}.`, view: 'table', cols, rows: rows.map((r) => r.slice()), hl: {} });
        w = w - lr * dw;
        b = b - lr * db;
        rows.push([String(it), String(r4(w)), String(r4(b)), String(r4(mse(w, b)))]);
        frames.push({ line: 4, note: `Round ${it}: move w to ${r4(w)} and b to ${r4(b)}. The mean squared error is now ${r4(mse(w, b))}.`, view: 'table', cols, rows: rows.map((r) => r.slice()), hl: { [`${rows.length - 1},3`]: 'done' } });
      }
      frames.push({ line: 6, note: `Done: w = ${r4(w)}, b = ${r4(b)}, error ${r4(mse(w, b))}.`, view: 'table', cols, rows: rows.map((r) => r.slice()), hl: {} });
      return { frames, result: { w: r4(w), b: r4(b), mse: r4(mse(w, b)) } };
    },
    gen(r) {
      const n = Math.floor(r() * 7), xs = [], ys = [];
      for (let i = 0; i < n; i++) { xs.push(Math.floor(r() * 5) - 2); ys.push(Math.floor(r() * 5) - 2); }
      return { xs, ys, rate: 1 + Math.floor(r() * 10), iters: 1 + Math.floor(r() * 10) };
    },
    tests: [
      { input: { xs: [0, 1, 2], ys: [0, 2, 4], rate: 10, iters: 1 }, expect: { w: 0.6667, b: 0.4, mse: 2.0563 } },
      { input: { xs: [0, 1, 2], ys: [0, 2, 4], rate: 10, iters: 2 }, expect: { w: 1.0311, b: 0.5867, mse: 0.7719 } },
      { input: { xs: [], ys: [], rate: 10, iters: 3 }, expect: null },
    ],
  });

  /* ---------- k-nearest neighbours ---------- */
  A.add({
    id: 'knn', name: 'k-nearest neighbours classification', domain: 'swe', skill: 'swe.cloud_ai', view: 'graph', family: 'Machine learning',
    summary: 'To classify a new point with k-nearest neighbours, measure its distance to every labelled training point, take the k closest, and let them vote. There is no training step: the stored points are the model. The distance here is squared, which gives the same ranking and avoids square roots. Ties in distance go to the lower index, and a tie in the vote goes to the label that appears first in the neighbour order. The graph shows the measurements and the chosen neighbours.',
    complexity: [['Time per query', 'O(n × d) to measure distances (d = number of coordinates; here 2), plus O(n log n) to sort them in this version'], ['Extra space', 'O(n)'], ['Training', 'none: the stored points are the model']],
    code: [
      'for each training point: d = squared distance to the query',
      'order = the points sorted by d (ties: lower index first)',
      'neighbours = the first k points in that order',
      'count the labels among the neighbours',
      'label = the most votes (ties: the label seen first in the neighbour order)',
      'done: the label and the neighbour indices',
    ],
    inputs: [
      { key: 'pts', label: 'Training points as x y pairs', type: 'numbers', default: '0 0 1 0 5 5 6 5 2 2 6 1', max: 16, lo: -10, hi: 10 },
      { key: 'labs', label: 'Label of each point (separated by spaces)', type: 'text', default: 'A A B B A B', max: 30 },
      { key: 'query', label: 'Query point (x y)', type: 'numbers', default: '0.5 0.5', min: 2, max: 2, lo: -10, hi: 10 },
      { key: 'k', label: 'k (number of neighbours)', type: 'int', default: '3', lo: 1, hi: 5 },
    ],
    presets: [
      { label: 'Tie in the vote', values: { pts: '0 0 2 0', labs: 'A B', query: '1 0', k: '2' } },
      { label: 'k larger than the data', values: { pts: '0 0', labs: 'A', query: '3 3', k: '5' } },
    ],
    legend: { hit: 'nearest k', compare: 'being measured', current: 'query point' },
    run({ pts, labs, query, k }) {
      const names = words(labs), n = pts.length / 2;
      if (pts.length % 2 || names.length !== n) throw new Error('Give an x, a y and one label for every point.');
      const P = [];
      for (let i = 0; i < n; i++) P.push([pts[2 * i], pts[2 * i + 1]]);
      const d = P.map((p) => { const dx = p[0] - query[0], dy = p[1] - query[1]; return dx * dx + dy * dy; });
      const order = [...Array(n).keys()].sort((x, y) => d[x] - d[y] || x - y);
      const nb = order.slice(0, Math.min(k, n));
      const frames = [];
      const pos = layoutOf(P.concat([query]));
      const frame = (line, note, o) => {
        const nodes = P.map((p, i) => { const q = pos(p); return { id: 'p' + i, label: names[i] + i, x: q[0], y: q[1] }; });
        const qq = pos(query);
        nodes.push({ id: 'q', label: 'Q', x: qq[0], y: qq[1] });
        const nh = { q: 'current' }, nl = {};
        (o.seen || []).forEach((i) => { nl['p' + i] = 'd² ' + r2(d[i]); });
        if (o.cur != null) nh['p' + o.cur] = 'compare';
        (o.hit || []).forEach((i) => { nh['p' + i] = 'hit'; });
        frames.push({ line, note, nodes, edges: [], weighted: false, nodeHl: nh, nodeLabel: nl, side: o.side || undefined });
      };
      frame(0, n ? 'Measure the squared distance from the query to each training point. Squared distance ranks the points just as well as true distance.' : 'There are no training points, so there is no label to give.', {});
      for (let i = 0; i < n; i++) {
        frame(0, `Distance from p${i} (${names[i]}): (${P[i][0]} − ${query[0]})² + (${P[i][1]} − ${query[1]})² = ${d[i]}.`, { cur: i, seen: order.slice(0, 0).concat([...Array(i + 1).keys()]) });
      }
      frame(1, n ? `Sort by distance. The nearest ${nb.length} point(s) are the neighbours: ${nb.map((i) => 'p' + i).join(', ') || 'none'}.` : 'Nothing to sort.', { hit: nb, seen: [...Array(n).keys()] });
      const votes = new Map();
      let label = null;
      nb.forEach((i, t) => {
        const L = names[i];
        votes.set(L, (votes.get(L) || 0) + 1);
        frame(3, `Neighbour ${t + 1} is p${i} with label ${L}. ${L} now has ${votes.get(L)} vote(s).`, { hit: nb.slice(0, t + 1), side: [{ label: 'Votes so far', items: [...votes.entries()].map(([x, c]) => `${x}: ${c}`) }] });
      });
      nb.forEach((i) => {
        const L = names[i];
        if (label === null || votes.get(L) > votes.get(label)) label = L;
      });
      frame(4, n ? `${label} has the most votes. A tie would go to the label seen first among the neighbours.` : 'No votes, so the label is null.', { hit: nb, side: [{ label: 'Votes', items: [...votes.entries()].map(([x, c]) => `${x}: ${c}`) }] });
      frame(5, `Done: label ${label === null ? 'null' : label}.`, { hit: nb });
      return { frames, result: { label, neighbours: nb.slice() } };
    },
    gen(r) {
      const n = Math.floor(r() * 7), pts = [], labs = [];
      for (let i = 0; i < n; i++) {
        pts.push(Math.floor(r() * 11) - 5, Math.floor(r() * 11) - 5);
        labs.push('ABC'[Math.floor(r() * 3)]);
      }
      return { pts, labs: labs.join(' '), query: [Math.floor(r() * 11) - 5, Math.floor(r() * 11) - 5], k: 1 + Math.floor(r() * 5) };
    },
    tests: [
      { input: { pts: [0, 0, 1, 0, 5, 5, 6, 5], labs: 'A A B B', query: [0.5, 0], k: 3 }, expect: { label: 'A', neighbours: [0, 1, 2] } },
      { input: { pts: [0, 0, 2, 0], labs: 'A B', query: [1, 0], k: 2 }, expect: { label: 'A', neighbours: [0, 1] } },
      { input: { pts: [0, 0], labs: 'A', query: [3, 3], k: 5 }, expect: { label: 'A', neighbours: [0] } },
      { input: { pts: [0, 0, 10, 10], labs: 'A B', query: [9, 9], k: 1 }, expect: { label: 'B', neighbours: [1] } },
      { input: { pts: [], labs: '', query: [1, 1], k: 1 }, expect: { label: null, neighbours: [] } },
    ],
  });

  /* ---------- perceptron ---------- */
  A.add({
    id: 'perceptron', name: 'Perceptron learning', domain: 'swe', skill: 'swe.cloud_ai', view: 'table', family: 'Machine learning',
    summary: 'A perceptron is the simplest learning rule for a straight-line boundary. It keeps a weight for each coordinate and a bias. For each point it predicts a side, and when the prediction is wrong it adjusts the weights and bias so that point lands on its correct side. One full pass over the points is called an epoch. If the points can be split by a straight line, the rule stops after finitely many mistakes. If they cannot, as with the XOR pattern, it keeps going until the epoch limit. The table shows every decision.',
    complexity: [['Time per epoch', 'O(n) for n points'], ['Mistakes', 'at most a finite number when the classes are linearly separable'], ['Extra space', 'O(1)']],
    code: [
      'w = (0, 0); b = 0 (fixed start); target t = +1 for label 1, −1 for label 0',
      'repeat up to epochs times (one epoch = one pass over the points):',
      '  mistakes = 0',
      '  for each point (x, y) in order:',
      '    score = w · (x, y) + b; predict +1 if score ≥ 0, else −1',
      '    if prediction ≠ t: w = w + t·(x, y); b = b + t; mistakes += 1',
      '  if mistakes = 0: converged, stop',
      'done: w, b, the number of updates and whether it converged',
    ],
    inputs: [
      { key: 'pts', label: 'Points as x y pairs (whole numbers, −5 to 5)', type: 'numbers', default: '2 2 -1 -2 1 3 -2 0 3 1', max: 16, int: true, lo: -5, hi: 5 },
      { key: 'ys', label: 'Label of each point: 1 or 0', type: 'numbers', default: '1 0 1 0 1', max: 8, int: true, lo: 0, hi: 1 },
      { key: 'epochs', label: 'Maximum number of epochs', type: 'int', default: '5', lo: 1, hi: 20 },
    ],
    presets: [
      { label: 'Linearly separable: converges', values: { pts: '1 1 -1 -1', ys: '1 0', epochs: '5' } },
      { label: 'XOR: never converges', values: { pts: '0 0 1 1 1 0 0 1', ys: '0 0 1 1', epochs: '3' } },
    ],
    run({ pts, ys, epochs }) {
      if (pts.length % 2 || ys.length !== pts.length / 2) throw new Error('Give one 0 or 1 label for each x y point.');
      const n = pts.length / 2, rows = [], frames = [];
      const cols = ['Epoch', 'Point', 'x', 'y', 'target', 'score', 'predicted', 'update?', 'w1', 'w2', 'b'];
      let w = [0, 0], b = 0, updates = 0, converged = false;
      frames.push({ line: 0, note: 'Start with w = (0, 0) and b = 0. Label 1 is the target +1, and label 0 is the target −1.', view: 'table', cols, rows: [], hl: {} });
      for (let ep = 1; ep <= epochs && !converged; ep++) {
        let mistakes = 0;
        for (let i = 0; i < n; i++) {
          const x = pts[2 * i], y = pts[2 * i + 1], t = ys[i] === 1 ? 1 : -1;
          const score = w[0] * x + w[1] * y + b;
          const pred = score >= 0 ? 1 : -1;
          const wrong = pred !== t;
          if (wrong) {
            w = [w[0] + t * x, w[1] + t * y];
            b = b + t;
            mistakes += 1;
            updates += 1;
          }
          rows.push([String(ep), `p${i}`, String(x), String(y), String(t), String(score), String(pred), wrong ? 'yes' : 'no', String(w[0]), String(w[1]), String(b)]);
          frames.push({
            line: wrong ? 5 : 4,
            note: `Epoch ${ep}, p${i} = (${x}, ${y}), target ${t}: score ${score}, predicted ${pred}. ${wrong ? 'Wrong, so adjust w and b to push this point to its target side.' : 'Correct, so leave the boundary alone.'}`,
            view: 'table', cols, rows: rows.map((r) => r.slice()), hl: { [`${rows.length - 1},7`]: wrong ? 'miss' : 'hit' },
          });
        }
        if (mistakes === 0) converged = true;
      }
      frames.push({
        line: 7,
        note: converged ? `Done: converged. The line is w = (${w[0]}, ${w[1]}), b = ${b}, after ${updates} update(s).` : `Done: no clean epoch within the limit. ${updates} update(s) were made.`,
        view: 'table', cols, rows: rows.map((r) => r.slice()), hl: {},
      });
      return { frames, result: { w: w.slice(), b, updates, converged } };
    },
    gen(r) {
      const n = Math.floor(r() * 6), pts = [], ys = [];
      for (let i = 0; i < n; i++) {
        pts.push(Math.floor(r() * 7) - 3, Math.floor(r() * 7) - 3);
        ys.push(Math.floor(r() * 2));
      }
      return { pts, ys, epochs: 1 + Math.floor(r() * 6) };
    },
    tests: [
      { input: { pts: [1, 1, -1, -1], ys: [1, 0], epochs: 5 }, expect: { w: [1, 1], b: -1, updates: 1, converged: true } },
      { input: { pts: [0, 0, 1, 1, 1, 0, 0, 1], ys: [0, 0, 1, 1], epochs: 3 }, expect: { w: [1, 0], b: 0, updates: 10, converged: false } },
      { input: { pts: [], ys: [], epochs: 2 }, expect: { w: [0, 0], b: 0, updates: 0, converged: true } },
    ],
  });

  /* ---------- decision tree split by Gini (score form) ---------- */
  A.add({
    id: 'decision-tree-gini', name: 'Decision tree split by Gini impurity', domain: 'swe', skill: 'swe.cloud_ai', view: 'tree', family: 'Machine learning',
    summary: 'A decision tree asks yes-or-no questions about the features. At each node, the best question is the one that leaves each side as pure as possible. Gini impurity measures how mixed a group is: it is 0 for a pure group. This version tries every threshold on each of the two features and keeps the split with the lowest weighted Gini. It scores each split exactly, as a fraction, and compares those fractions without rounding, so ties are decided exactly. The notes show each score rounded to 2 decimals.',
    complexity: [['Time per node', 'O(f × n²) with this simple scan (f features, n samples)'], ['Extra space', 'O(n) per level'], ['Growth', 'stops at a pure node, a depth limit, or when no split exists']],
    code: [
      'node(samples, depth_left):',
      '  if no samples, all labels equal, or depth_left = 0: leaf (majority label, ties to 0)',
      '  for each feature f (0, then 1) and each threshold t between neighbouring values:',
      '    left = samples with x_f ≤ t; right = the rest',
      '    score = (left zeros² + left ones²) / |left| + (right zeros² + right ones²) / |right|',
      '  keep the largest score (the lowest Gini); ties keep the first found',
      '  if no threshold exists: leaf',
      '  split on (feature, threshold); recurse on left and right with depth_left − 1',
      'done: the nested tree',
    ],
    inputs: [
      { key: 'feat', label: 'Two features per sample (whole numbers, x0 x1 pairs)', type: 'numbers', default: '1 5 2 5 3 1 4 1 2 4 5 3', max: 16, int: true, lo: 0, hi: 9 },
      { key: 'ys', label: 'Label of each sample: 0 or 1', type: 'numbers', default: '0 0 1 1 0 1', max: 8, int: true, lo: 0, hi: 1 },
      { key: 'depth', label: 'Maximum depth', type: 'int', default: '2', lo: 1, hi: 3 },
    ],
    presets: [
      { label: 'One clean split', values: { feat: '1 5 2 5 3 1 4 1', ys: '0 0 1 1', depth: '1' } },
      { label: 'Pure leaves stop early', values: { feat: '1 5 2 5 3 1 4 1', ys: '0 0 1 1', depth: '3' } },
    ],
    run({ feat, ys, depth }) {
      if (feat.length % 2 || ys.length !== feat.length / 2) throw new Error('Give two features and one label (0 or 1) for each sample.');
      const S = ys.map((y, i) => ({ x: [feat[2 * i], feat[2 * i + 1]], y }));
      const nodes = [], frames = [];
      const newNode = () => { const id = 'n' + nodes.length; nodes.push({ id, label: '…', children: [] }); return id; };
      const at = (id) => nodes.find((q) => q.id === id);
      const snap = (line, note, hl) => frames.push({
        line, note, view: 'tree', root: nodes.length ? nodes[0].id : null,
        nodes: nodes.map((q) => ({ id: q.id, label: q.label, children: q.children.slice() })), hl: hl || {},
      });
      const zo = (G) => { let z = 0, o = 0; G.forEach((s) => { if (s.y === 1) o += 1; else z += 1; }); return [z, o]; };
      const pq = (G) => { const [z, o] = zo(G); return z * z + o * o; };
      const text = (G) => { const [z, o] = zo(G); return `${z} zero(s), ${o} one(s)`; };
      snap(-1, S.length ? `Grow a tree from ${S.length} sample(s). A split asks: is feature x_f at most t? Its score adds, for each side, (zeros squared plus ones squared) divided by that side's size. A higher score means purer sides.` : 'No samples: the tree is one empty leaf.');
      const rootId = newNode();
      const build = (G, d, id) => {
        const [z, o] = zo(G);
        if (G.length === 0) {
          at(id).label = 'empty';
          snap(1, 'No samples reach this node, so it is a leaf with no answer.', { [id]: 'active' });
          return { leaf: null };
        }
        if (z === 0 || o === 0 || d === 0) {
          const c = o > z ? 1 : 0;
          at(id).label = `leaf ${c}`;
          snap(1, `${z === 0 || o === 0 ? 'All labels are the same' : 'The depth limit is reached'}, so this is a leaf that predicts ${c}${z === o ? ' (a tie, so it predicts 0)' : ''}.`, { [id]: 'done' });
          return { leaf: c };
        }
        let best = null;
        for (let f = 0; f < 2; f++) {
          const vals = [...new Set(G.map((s) => s.x[f]))].sort((p, q) => p - q);
          for (let q = 0; q + 1 < vals.length; q++) {
            const t = (vals[q] + vals[q + 1]) / 2;
            const Lg = G.filter((s) => s.x[f] <= t), Rg = G.filter((s) => s.x[f] > t);
            const N = pq(Lg) * Rg.length + pq(Rg) * Lg.length, D = Lg.length * Rg.length;
            const better = !best || N * best.D > best.N * D;
            snap(4, `Try x${f} ≤ ${t}: left has ${text(Lg)}, right has ${text(Rg)}. Score ${r2(N / D)}${better ? ', the best so far' : ''}.`, { [id]: 'compare' });
            if (better) best = { f, t, N, D, Lg, Rg };
          }
        }
        if (!best) {
          const c = o > z ? 1 : 0;
          at(id).label = `leaf ${c}`;
          snap(6, 'No threshold separates these samples, so this is a leaf (ties go to 0).', { [id]: 'done' });
          return { leaf: c };
        }
        at(id).label = `x${best.f} ≤ ${best.t}`;
        const lid = newNode(), rid = newNode();
        at(id).children = [lid, rid];
        snap(7, `Best split: x${best.f} ≤ ${best.t}. Now build the left and right subtrees.`, { [id]: 'found' });
        const left = build(best.Lg, d - 1, lid);
        const right = build(best.Rg, d - 1, rid);
        return { feature: best.f, threshold: best.t, left, right };
      };
      const result = build(S, depth, rootId);
      snap(8, 'Done: the tree is written as nested rules.', {});
      return { frames, result };
    },
    gen(r) {
      const n = Math.floor(r() * 7), feat = [], ys = [];
      for (let i = 0; i < n; i++) { feat.push(Math.floor(r() * 5), Math.floor(r() * 5)); ys.push(Math.floor(r() * 2)); }
      return { feat, ys, depth: 1 + Math.floor(r() * 3) };
    },
    tests: [
      { input: { feat: [1, 5, 2, 5, 3, 1, 4, 1], ys: [0, 0, 1, 1], depth: 1 }, expect: { feature: 0, threshold: 2.5, left: { leaf: 0 }, right: { leaf: 1 } } },
      { input: { feat: [1, 5, 2, 5, 3, 1, 4, 1], ys: [0, 0, 1, 1], depth: 3 }, expect: { feature: 0, threshold: 2.5, left: { leaf: 0 }, right: { leaf: 1 } } },
      { input: { feat: [1, 1, 2, 2], ys: [1, 1], depth: 2 }, expect: { leaf: 1 } },
      { input: { feat: [1, 1, 1, 1], ys: [0, 1], depth: 1 }, expect: { leaf: 0 } },
      { input: { feat: [], ys: [], depth: 1 }, expect: { leaf: null } },
    ],
  });

  /* ---------- naive Bayes text classification ---------- */
  A.add({
    id: 'naive-bayes', name: 'Naive Bayes text classification', domain: 'swe', skill: 'swe.cloud_ai', view: 'table', family: 'Machine learning',
    summary: 'Naive Bayes labels a text by asking which class makes its words most likely. It multiplies a class prior by the chance of each word in that class. Laplace smoothing adds one to each word\'s count in a class and adds the vocabulary size to that class\'s word total, so a word never seen in a class still gets a small chance instead of zero. The calculation is done with logarithms (ln is the natural logarithm), so long texts do not underflow. The word "naive" means the words are assumed independent once the class is known.',
    complexity: [['Training', 'O(total words)'], ['Classify', 'O(query words × classes)'], ['Extra space', 'O(vocabulary × classes)']],
    code: [
      'vocab = every distinct word in the training documents; V = its size',
      'for each class c (alphabetical): prior = documents in c / all documents',
      '  total(c) = word tokens in the documents of class c',
      '  for each query word w that is in the vocabulary: add ln((count(w, c) + 1) / (total(c) + V))',
      '  score(c) = ln(prior) + those terms, rounded to 4 decimals',
      'label = the class with the highest score (ties: first alphabetically)',
      'done: label and all scores',
    ],
    inputs: [
      { key: 'train', label: 'Training documents (separated by |)', type: 'text', default: 'buy cheap now|meeting at noon', max: 80 },
      { key: 'labs', label: 'Class of each document (separated by spaces)', type: 'text', default: 'S H', max: 30 },
      { key: 'query', label: 'Text to classify', type: 'text', default: 'cheap now', max: 40 },
    ],
    presets: [
      { label: 'Repeated words count each time', values: { train: 'buy buy|buy cheap', labs: 'A B', query: 'buy' } },
      { label: 'Unknown word is ignored', values: { train: 'buy cheap now|meeting at noon', labs: 'S H', query: 'zebra' } },
    ],
    run({ train, labs, query }) {
      const docs = String(train) === '' ? [] : String(train).split('|');
      const names = words(labs);
      if (names.length !== docs.length) throw new Error('Give one class label for each document.');
      const toks = docs.map(words);
      const vocab = new Set();
      toks.forEach((t) => t.forEach((w) => vocab.add(w)));
      const V = vocab.size, N = docs.length;
      const classes = [...new Set(names)].sort();
      const q = words(query);
      const stats = classes.map((c) => {
        const cnt = new Map();
        let dc = 0, total = 0;
        toks.forEach((t, i) => { if (names[i] === c) { dc += 1; t.forEach((w) => { cnt.set(w, (cnt.get(w) || 0) + 1); total += 1; }); } });
        return { c, dc, total, cnt };
      });
      const rows = classes.map((c) => [c, '…', ...q.map(() => '…'), '…']);
      const cols = ['Class', 'Prior', ...q, 'Score'];
      const frames = [];
      const snap = (line, note, hl) => frames.push({ line, note, view: 'table', cols, rows: rows.map((r) => r.slice()), hl: hl || {} });
      snap(-1, `Vocabulary: ${V} distinct word(s) from ${N} document(s). Each chance is (the word's count in the class + 1) divided by (the class's word total + ${V}). Query words not in the vocabulary are skipped.`);
      const scores = [];
      stats.forEach((st, ci) => {
        const prior = st.dc / N;
        rows[ci][1] = `${st.dc}/${N}`;
        snap(1, `${st.c}: prior = ${st.dc} of ${N} document(s).`, { [`${ci},1`]: 'active' });
        let s = Math.log(prior);
        q.forEach((w, qi) => {
          if (!vocab.has(w)) {
            rows[ci][2 + qi] = '—';
            snap(3, `"${w}" is not in the vocabulary, so skip it.`, { [`${ci},${2 + qi}`]: 'miss' });
            return;
          }
          const cw = st.cnt.get(w) || 0;
          const term = Math.log((cw + 1) / (st.total + V));
          s += term;
          rows[ci][2 + qi] = `${cw + 1}/${st.total + V}`;
          snap(3, `${st.c}: "${w}" appears ${cw} time(s), so add ln((${cw} + 1) / (${st.total} + ${V})) = ${r4(term)}.`, { [`${ci},${2 + qi}`]: 'done' });
        });
        const sc = r4(s);
        rows[ci][cols.length - 1] = String(sc);
        scores.push([st.c, sc]);
        snap(4, `${st.c}: score ${sc}.`, { [`${ci},${cols.length - 1}`]: 'done' });
      });
      let label = null, bestSc = null;
      scores.forEach(([c, sc]) => { if (label === null || sc > bestSc) { label = c; bestSc = sc; } });
      frames.push({ line: 5, note: label === null ? 'No training documents, so there is no label.' : `Highest score: ${label} (a tie goes to the first class alphabetically).`, view: 'table', cols, rows: rows.map((r) => r.slice()), hl: {} });
      return { frames, result: { label, scores } };
    },
    gen(r) {
      const vocab = ['buy', 'cheap', 'now', 'meeting', 'noon'];
      const n = Math.floor(r() * 4), docs = [], labs = [];
      for (let i = 0; i < n; i++) {
        const m = 1 + Math.floor(r() * 3), ws = [];
        for (let j = 0; j < m; j++) ws.push(vocab[Math.floor(r() * vocab.length)]);
        docs.push(ws.join(' '));
        labs.push(['A', 'B'][Math.floor(r() * 2)]);
      }
      const qn = Math.floor(r() * 4), qw = [];
      for (let j = 0; j < qn; j++) qw.push([...vocab, 'zebra'][Math.floor(r() * (vocab.length + 1))]);
      return { train: docs.join('|'), labs: labs.join(' '), query: qw.join(' ') };
    },
    tests: [
      { input: { train: 'buy cheap now|meeting at noon', labs: 'S H', query: 'cheap now' }, expect: { label: 'S', scores: [['H', -5.0876], ['S', -3.7013]] } },
      { input: { train: 'buy cheap now|meeting at noon', labs: 'S H', query: 'zebra' }, expect: { label: 'H', scores: [['H', -0.6931], ['S', -0.6931]] } },
      { input: { train: 'buy buy|buy cheap', labs: 'A B', query: 'buy' }, expect: { label: 'A', scores: [['A', -0.9808], ['B', -1.3863]] } },
      { input: { train: '', labs: '', query: 'cheap' }, expect: { label: null, scores: [] } },
    ],
  });

  /* ---------- confusion matrix ---------- */
  A.add({
    id: 'confusion-matrix', name: 'Confusion matrix: precision, recall, F1', domain: 'swe', skill: 'swe.cloud_ai', view: 'table', family: 'Model evaluation',
    summary: 'A confusion matrix counts how often each true label was predicted as each label. For one positive label, the counts become true positives, false positives, false negatives and true negatives. Precision asks how many predicted positives were right. Recall asks how many real positives were found. F1 is the harmonic mean of the two, so it is high only when both are high. A zero denominator gives no answer, so the result is null instead of a division by zero.',
    complexity: [['Time', 'O(n + k²) for n samples and k labels'], ['Extra space', 'O(k²)'], ['Result', 'matrix, four counts and three scores rounded to 4 decimals']],
    code: [
      'labels = the distinct words in truth and pred, sorted; matrix[t][p] = 0 for every pair',
      'for each sample i: matrix[truth[i]][pred[i]] += 1',
      '  (for the positive label P) TP: truth P and pred P; FP: truth not P and pred P',
      '  FN: truth P and pred not P; TN: neither is P',
      'precision = TP / (TP + FP); recall = TP / (TP + FN); F1 = 2TP / (2TP + FP + FN)',
      '(a zero denominator gives null; other scores are rounded to 4 decimals)',
      'done: the matrix and the metrics',
    ],
    inputs: [
      { key: 'truth', label: 'True labels (separated by spaces)', type: 'text', default: 'spam ham spam spam ham ham', max: 60 },
      { key: 'pred', label: 'Predicted labels, same order', type: 'text', default: 'spam spam ham spam ham spam', max: 60 },
      { key: 'pos', label: 'Positive label', type: 'text', default: 'spam', max: 12 },
    ],
    presets: [
      { label: 'Nothing is predicted positive', values: { truth: 'a b', pred: 'a b', pos: 'z' } },
      { label: 'Perfect predictions', values: { truth: 'y n y', pred: 'y n y', pos: 'y' } },
    ],
    run({ truth, pred, pos }) {
      const T = words(truth), P = words(pred);
      if (T.length !== P.length) throw new Error('Give one predicted label for each true label.');
      const labels = [...new Set([...T, ...P])].sort();
      const ix = new Map(labels.map((l, i) => [l, i]));
      const M = labels.map(() => labels.map(() => 0));
      const p = words(pos)[0] || null;
      const frames = [];
      let tp = 0, fp = 0, fn = 0, tn = 0;
      const vars = () => ({ TP: tp, FP: fp, FN: fn, TN: tn });
      const snap = (line, note, hl, extra) => frames.push(Object.assign({
        line, note, view: 'table', cols: labels.slice(), rowLabels: labels.map((l) => 'true ' + l), corner: 'true \\ predicted',
        rows: M.map((r) => r.slice()), hl: hl || {},
      }, extra || {}));
      snap(0, `Pair up the ${T.length} sample(s). The positive label is ${p === null ? 'none' : `"${p}"`}.`, {});
      T.forEach((t, i) => {
        const q = P[i], cell = `${ix.get(t)},${ix.get(q)}`;
        snap(1, `Sample ${i}: true "${t}", predicted "${q}". Find its cell.`, { [cell]: 'compare' });
        M[ix.get(t)][ix.get(q)] += 1;
        const tPos = t === p, qPos = q === p;
        let kind;
        if (tPos && qPos) { tp += 1; kind = 'TP'; } else if (qPos) { fp += 1; kind = 'FP'; } else if (tPos) { fn += 1; kind = 'FN'; } else { tn += 1; kind = 'TN'; }
        snap(kind === 'FN' || kind === 'TN' ? 3 : 2, `Count it as ${kind}.`, { [cell]: 'write' }, { vars: vars() });
      });
      const precision = tp + fp > 0 ? r4(tp / (tp + fp)) : null;
      const recall = tp + fn > 0 ? r4(tp / (tp + fn)) : null;
      const f1 = 2 * tp + fp + fn > 0 ? r4((2 * tp) / (2 * tp + fp + fn)) : null;
      snap(6, `Done. Precision ${precision}, recall ${recall}, F1 ${f1}. A null means its denominator is zero.`, {}, { vars: Object.assign(vars(), { precision, recall, F1: f1 }) });
      return { frames, result: { labels, matrix: M, tp, fp, fn, tn, precision, recall, f1 } };
    },
    gen(r) {
      const n = Math.floor(r() * 9), T = [], P = [];
      for (let i = 0; i < n; i++) {
        T.push(['x', 'y', 'z'][Math.floor(r() * 3)]);
        P.push(['x', 'y', 'z'][Math.floor(r() * 3)]);
      }
      return { truth: T.join(' '), pred: P.join(' '), pos: ['x', 'y'][Math.floor(r() * 2)] };
    },
    tests: [
      { input: { truth: 'spam ham spam spam ham ham', pred: 'spam spam ham spam ham spam', pos: 'spam' }, expect: { labels: ['ham', 'spam'], matrix: [[1, 2], [1, 2]], tp: 2, fp: 2, fn: 1, tn: 1, precision: 0.5, recall: 0.6667, f1: 0.5714 } },
      { input: { truth: 'a b', pred: 'a b', pos: 'z' }, expect: { labels: ['a', 'b'], matrix: [[1, 0], [0, 1]], tp: 0, fp: 0, fn: 0, tn: 2, precision: null, recall: null, f1: null } },
      { input: { truth: 'y n y', pred: 'y n y', pos: 'y' }, expect: { labels: ['n', 'y'], matrix: [[1, 0], [0, 2]], tp: 2, fp: 0, fn: 0, tn: 1, precision: 1, recall: 1, f1: 1 } },
      { input: { truth: '', pred: '', pos: 'x' }, expect: { labels: [], matrix: [], tp: 0, fp: 0, fn: 0, tn: 0, precision: null, recall: null, f1: null } },
    ],
  });
})();

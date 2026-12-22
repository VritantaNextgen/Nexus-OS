/* Automation algorithms: pattern matching, scheduling, data formats, spreadsheets, compression and debugging.
   Contract: docs/ALGO_BRIEF.md. Every convention a second implementer needs is in docs/algo_specs/automation.md. */
(function () {
  'use strict';
  const A = (typeof window !== 'undefined' ? window : globalThis).NXALGO;
  const { H } = A;

  /* ---------- shared calendar helpers (proleptic Gregorian, UTC; day 0 = 1970-01-01, a Thursday) ---------- */
  const dayNum = (y, m, d) => {
    const yy = m <= 2 ? y - 1 : y, era = Math.floor(yy / 400), yoe = yy - era * 400;
    const mp = m > 2 ? m - 3 : m + 9, doy = Math.floor((153 * mp + 2) / 5) + d - 1;
    const doe = yoe * 365 + Math.floor(yoe / 4) - Math.floor(yoe / 100) + doy;
    return era * 146097 + doe - 719468;
  };
  const civil = (z) => {
    const zz = z + 719468, era = Math.floor(zz / 146097), doe = zz - era * 146097;
    const yoe = Math.floor((doe - Math.floor(doe / 1460) + Math.floor(doe / 36524) - Math.floor(doe / 146096)) / 365);
    const doy = doe - (365 * yoe + Math.floor(yoe / 4) - Math.floor(yoe / 100));
    const mp = Math.floor((5 * doy + 2) / 153), d = doy - Math.floor((153 * mp + 2) / 5) + 1;
    const m = mp < 10 ? mp + 3 : mp - 9;
    return [yoe + era * 400 + (m <= 2 ? 1 : 0), m, d];
  };
  const weekday = (z) => (((z + 4) % 7) + 7) % 7; // 0 = Sunday
  const pad = (x) => String(x).padStart(2, '0');
  const iso = (Y, M, D) => `${String(Y).padStart(4, '0')}-${pad(M)}-${pad(D)}`;
  const WD = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

  /* ---------- 1. regex NFA (Thompson construction) ---------- */
  function parseRegex(src) {
    let i = 0;
    const fail = (msg) => { throw new Error(`Pattern "${src}": ${msg}`); };
    const peek = () => src[i];
    const isRep = (c) => c === '*' || c === '+' || c === '?';
    function alt() {
      let node = seq();
      while (peek() === '|') { i++; node = { t: 'alt', a: node, b: seq() }; }
      return node;
    }
    function seq() {
      const items = [];
      while (i < src.length && peek() !== '|' && peek() !== ')') items.push(rep());
      if (!items.length) fail('an alternative or group is empty (write something on each side of | and inside ( ))');
      let node = items[0];
      for (let k = 1; k < items.length; k++) node = { t: 'cat', a: node, b: items[k] };
      return node;
    }
    function rep() {
      let node = atom();
      if (isRep(peek())) {
        const q = peek();
        i++;
        node = { t: q === '*' ? 'star' : q === '+' ? 'plus' : 'opt', x: node };
        if (isRep(peek())) fail('a repeat sign cannot follow another repeat sign');
      }
      return node;
    }
    function atom() {
      const c = peek();
      if (c === undefined) fail('the pattern ends where a letter, dot or group is needed');
      if (c === '(') {
        i++;
        const inner = alt();
        if (peek() !== ')') fail('a "(" has no matching ")"');
        i++;
        return inner;
      }
      if (c === '.') { i++; return { t: 'any' }; }
      if (/[a-z0-9]/.test(c)) { i++; return { t: 'chr', c }; }
      return fail(`"${c}" is not allowed here (use letters, digits, ., ( ), |, *, + and ?)`);
    }
    const root = alt();
    if (i < src.length) fail(`")" at position ${i + 1} has no matching "("`);
    return root;
  }

  function buildNfa(root) {
    const states = [];
    const add = () => { states.push({ out: [] }); return states.length - 1; };
    const link = (from, to, sym) => states[from].out.push([to, sym]);
    const build = (node) => {
      if (node.t === 'chr' || node.t === 'any') {
        const s = add(), t = add();
        link(s, t, node.t === 'any' ? '.' : node.c);
        return { s, t };
      }
      if (node.t === 'cat') {
        const f = build(node.a), g = build(node.b);
        link(f.t, g.s, null);
        return { s: f.s, t: g.t };
      }
      if (node.t === 'alt') {
        const f = build(node.a), g = build(node.b);
        const s = add(), t = add();
        link(s, f.s, null); link(s, g.s, null); link(f.t, t, null); link(g.t, t, null);
        return { s, t };
      }
      const f = build(node.x);
      const s = add(), t = add();
      if (node.t === 'star') { link(s, f.s, null); link(s, t, null); link(f.t, f.s, null); link(f.t, t, null); }
      else if (node.t === 'plus') { link(s, f.s, null); link(f.t, f.s, null); link(f.t, t, null); }
      else { link(s, f.s, null); link(s, t, null); link(f.t, t, null); }
      return { s, t };
    };
    const top = build(root);
    return { states, start: top.s, accept: top.t };
  }

  A.add({
    id: 'regex-nfa', name: 'Regular expression matching with an NFA (Thompson)', domain: 'auto', skill: 'auto.regex', view: 'graph', family: 'Pattern matching',
    summary: 'Check whether a whole string matches a small regular expression. The pattern becomes a Thompson NFA: a graph of states joined by arrows, where an arrow is a letter, a dot, or an empty move (ε, which reads no character). The Lab keeps the set of active states, follows empty moves after every letter, and asks at the end whether the accept state is active. Many everyday regex engines backtrack instead: they try one path, back up on failure, and can take exponential time on some patterns. This method tracks every active state at once, so the work grows with pattern size times text length. The Lab supports only the small subset listed below; real engines also offer character classes, escapes and anchors.',
    complexity: [['Time', 'O(m × n): m NFA states, n text characters'], ['Space', 'O(m) states'], ['Guarantee', 'no exponential backtracking'], ['Subset', 'letters, digits, dot, groups, |, *, +, ?']],
    code: ['parse the pattern into letters, dots, groups, |, * + ?', 'build the NFA (Thompson): each piece gets a start and an accept state', 'active = closure({start}), where closure follows empty (ε) arrows', 'for each character c of the text:', '  active = states reached from active by an arrow labelled c or "."', '  active = closure(active)', 'match = the accept state is in active after the last character'],
    inputs: [
      { key: 'pattern', label: 'Pattern', type: 'text', default: 'a(b|c)*d', max: 24 },
      { key: 'text', label: 'Text to test (letters and digits)', type: 'text', default: 'abcbd', max: 12 },
    ],
    presets: [
      { label: 'Alternation', values: { pattern: 'ab|c', text: 'ab' } },
      { label: 'Star and dot', values: { pattern: 'a.*c', text: 'abbbc' } },
      { label: 'Fails halfway', values: { pattern: 'ab+c', text: 'abbd' } },
    ],
    run({ pattern, text }) {
      const { states, start, accept } = buildNfa(parseRegex(pattern));
      const frames = [], act = new Set();
      let consumed = 0, line = 1, closureLine = 2;
      const show = (note) => {
        if (frames.length >= 1200) return;
        const nodeHl = {};
        if (!act.has(accept)) nodeHl[accept] = 'final';
        act.forEach((s) => { nodeHl[s] = 'active'; });
        frames.push({
          line, note, directed: true,
          nodes: states.map((_, k) => ({ id: String(k), label: String(k) })),
          edges: states.flatMap((s, u) => s.out.map(([v, sym]) => [String(u), String(v), sym === null ? 'ε' : sym])),
          nodeHl,
          vars: { 'read so far': text.slice(0, consumed) || '(nothing)', 'active states': [...act].sort((x, y) => x - y).join(', ') || 'none' },
        });
      };
      const addState = (s, why) => {
        if (act.has(s)) return;
        act.add(s);
        show(why);
        for (const [v, sym] of states[s].out) {
          if (sym === null) { line = closureLine; addState(v, `An empty arrow runs from state ${s} to state ${v}, so ${v} is active too.`); }
        }
      };
      show(`"${pattern}" is built into ${states.length} NFA states. Each letter or dot adds 2 states, each |, *, + or ? adds 2 more, and joining pieces adds none.`);
      line = 2; closureLine = 2;
      addState(start, `Start in state ${start}. Follow every empty arrow out of the active states.`);
      for (let i = 0; i < text.length; i++) {
        const ch = text[i], seeds = [];
        act.forEach((s) => states[s].out.forEach(([v, sym]) => { if (sym !== null && (sym === ch || sym === '.')) seeds.push(v); }));
        consumed = i + 1;
        act.clear();
        line = 4; closureLine = 5;
        if (!seeds.length) {
          show(`No arrow labelled "${ch}" leaves an active state, so nothing is active. The text cannot match.`);
          break;
        }
        seeds.forEach((v) => { line = 4; addState(v, `Read "${ch}": the arrow leads to state ${v}.`); });
      }
      const match = act.has(accept);
      line = 6;
      show(match ? `The text is used up and the accept state ${accept} is active: MATCH.` : `The accept state ${accept} is not active at the end: NO MATCH.`);
      return { frames, result: { match, states: states.length } };
    },
    gen(r) {
      const pick = (s) => s[Math.floor(r() * s.length)];
      const atom = () => { const x = r(); if (x < 0.55) return pick('abc'); if (x < 0.7) return '.'; return `(${pick('abc')}|${pick('abc')})`; };
      const rep = () => { const a = atom(), q = r(); return a + (q < 0.2 ? '*' : q < 0.35 ? '+' : q < 0.45 ? '?' : ''); };
      let pattern = '';
      const k = 1 + Math.floor(r() * 4);
      for (let j = 0; j < k; j++) pattern += rep();
      let text = '';
      const n = Math.floor(r() * 7);
      for (let j = 0; j < n; j++) text += pick('abc');
      return { pattern, text };
    },
    tests: [
      { input: { pattern: 'ab|c', text: 'ab' }, expect: { match: true, states: 8 } },
      { input: { pattern: 'a*', text: '' }, expect: { match: true, states: 4 } },
      { input: { pattern: 'a+', text: '' }, expect: { match: false, states: 4 } },
      { input: { pattern: 'a(b|c)*d', text: 'abcbd' }, expect: { match: true, states: 12 } },
      { input: { pattern: 'a.c', text: 'ac' }, expect: { match: false, states: 6 } },
      { input: { pattern: 'x?', text: '' }, expect: { match: true, states: 4 } },
    ],
  });

  /* ---------- 2. glob matching (dynamic programming table) ---------- */
  A.add({
    id: 'glob-match', name: 'Glob pattern matching (* and ?)', domain: 'auto', skill: 'auto.regex', view: 'table', family: 'Pattern matching',
    summary: 'Match a file-style pattern against a name. A star (*) stands for any run of characters, including none, and a question mark (?) stands for exactly one character. The table has one cell for each prefix of the pattern and each prefix of the text, and each cell answers whether those two prefixes match. Each cell is filled once, from cells already computed, so no path is tried twice and the method never backs up. The Lab has no brackets such as [a-z] and no path separators, which real shell globs do support.',
    complexity: [['Time', 'O(m × n): one cell per pair of prefixes'], ['Space', 'O(m × n) for the full table (O(n) if only one row is kept)'], ['Guarantee', 'no exponential backtracking']],
    code: ['dp[i][j] is T when pattern[0..i) matches text[0..j)', 'dp[0][0] = T; the rest of row 0 is F', 'column 0: dp[i][0] = dp[i-1][0] if pattern[i-1] is *, else F', 'if pattern[i-1] is *: dp[i][j] = dp[i-1][j] or dp[i][j-1]', 'if pattern[i-1] is ?: dp[i][j] = dp[i-1][j-1]', 'else: dp[i][j] = (pattern[i-1] == text[j-1]) and dp[i-1][j-1]', 'done: dp[m][n] is the answer'],
    inputs: [
      { key: 'pattern', label: 'Pattern (* any run, ? one character)', type: 'text', default: 'a*b?d', max: 12 },
      { key: 'text', label: 'Name to test', type: 'text', default: 'accbxd', max: 12 },
    ],
    presets: [
      { label: 'Star eats the middle', values: { pattern: 'a*c', text: 'abbbc' } },
      { label: 'Question mark needs a character', values: { pattern: 'a?c', text: 'ac' } },
      { label: 'Star alone', values: { pattern: '*', text: '' } },
    ],
    run({ pattern, text }) {
      if (!/^[A-Za-z0-9*?]*$/.test(pattern)) throw new Error('Pattern: use letters, digits, * and ? only');
      const p = pattern, t = text, m = p.length, n = t.length;
      const dp = Array.from({ length: m + 1 }, () => Array(n + 1).fill(null));
      const frames = [];
      const tf = (v) => (v ? 'T' : 'F');
      const snap = (line, note, hl) => {
        if (frames.length >= 1200) return;
        frames.push({
          line, note,
          cols: ['ε', ...t.split('')],
          rows: dp.map((r) => r.map((v) => (v == null ? '' : tf(v)))),
          rowLabels: ['ε', ...p.split('')],
          corner: 'pattern \\ text',
          hl: hl || {},
        });
      };
      dp[0][0] = true;
      snap(1, 'Empty pattern and empty text match, so dp[0][0] is T.', { '0,0': 'write' });
      for (let j = 1; j <= n; j++) {
        dp[0][j] = false;
        snap(1, `An empty pattern cannot match "${t.slice(0, j)}": F.`, { [`0,${j}`]: 'write' });
      }
      for (let i = 1; i <= m; i++) {
        const pc = p[i - 1];
        for (let j = 0; j <= n; j++) {
          const here = `${i},${j}`;
          if (j === 0) {
            dp[i][0] = pc === '*' ? dp[i - 1][0] : false;
            snap(2, pc === '*' ? `* can match nothing, so copy the cell above: ${tf(dp[i][0])}.` : `${pc} needs one character, and the text is empty: F.`, { [here]: 'write', [`${i - 1},0`]: 'compare' });
          } else if (pc === '*') {
            dp[i][j] = dp[i - 1][j] || dp[i][j - 1];
            snap(3, `* matches nothing (copy the cell above) or one more character (copy the cell to the left): ${tf(dp[i][j])}.`, { [here]: 'write', [`${i - 1},${j}`]: 'compare', [`${i},${j - 1}`]: 'compare' });
          } else if (pc === '?') {
            dp[i][j] = dp[i - 1][j - 1];
            snap(4, `? eats exactly one character, so look at the diagonal: ${tf(dp[i][j])}.`, { [here]: 'write', [`${i - 1},${j - 1}`]: 'compare' });
          } else {
            dp[i][j] = pc === t[j - 1] && dp[i - 1][j - 1];
            snap(5, pc === t[j - 1] ? `${pc} = ${t[j - 1]}, so take the diagonal: ${tf(dp[i][j])}.` : `${pc} is not ${t[j - 1]}, so this cell is F.`, { [here]: 'write', [`${i - 1},${j - 1}`]: 'compare' });
          }
        }
      }
      let trueCells = 0;
      dp.forEach((r) => r.forEach((v) => { if (v) trueCells++; }));
      const match = dp[m][n];
      snap(6, match ? 'Done: the whole pattern matches the whole text.' : 'Done: the whole pattern does not match the whole text.', { [`${m},${n}`]: 'final' });
      return { frames, result: { match, trueCells } };
    },
    gen(r) {
      const pick = (s) => s[Math.floor(r() * s.length)];
      let pattern = '', text = '';
      const m = Math.floor(r() * 7), n = Math.floor(r() * 7);
      for (let j = 0; j < m; j++) pattern += pick('abc*?');
      for (let j = 0; j < n; j++) text += pick('abc');
      return { pattern, text };
    },
    tests: [
      { input: { pattern: 'a*b', text: 'aab' }, expect: { match: true, trueCells: 6 } },
      { input: { pattern: '?', text: '' }, expect: { match: false, trueCells: 1 } },
      { input: { pattern: '', text: '' }, expect: { match: true, trueCells: 1 } },
      { input: { pattern: '*', text: 'abc' }, expect: { match: true, trueCells: 5 } },
      { input: { pattern: 'a?c', text: 'abc' }, expect: { match: true, trueCells: 4 } },
      { input: { pattern: 'a', text: 'a' }, expect: { match: true, trueCells: 2 } },
    ],
  });

  /* ---------- 3. cron: next run times ---------- */
  function cronField(text, lo, hi, name) {
    const set = new Set();
    text.split(',').forEach((part) => {
      const m = /^(\*|\d+(?:-\d+)?)(?:\/(\d+))?$/.exec(part);
      if (!m) throw new Error(`${name} "${text}": use numbers, ranges (a-b), lists (,), steps (/n) or *`);
      const step = m[2] == null ? 1 : Number(m[2]);
      if (step < 1) throw new Error(`${name}: a step must be at least 1`);
      let a, b;
      if (m[1] === '*') { a = lo; b = hi; }
      else if (m[1].includes('-')) { [a, b] = m[1].split('-').map(Number); }
      else { a = Number(m[1]); b = m[2] == null ? a : hi; }
      if (a < lo || b > hi || a > b) throw new Error(`${name}: values must be from ${lo} to ${hi}`);
      for (let x = a; x <= b; x += step) set.add(x);
    });
    return set;
  }
  function parseCron(expr) {
    const f = expr.trim().split(/\s+/);
    if (f.length !== 5) throw new Error('A cron expression has 5 fields: minute, hour, day of month, month, day of week');
    return {
      min: cronField(f[0], 0, 59, 'minute'), hour: cronField(f[1], 0, 23, 'hour'),
      dom: cronField(f[2], 1, 31, 'day of month'), month: cronField(f[3], 1, 12, 'month'),
      dow: cronField(f[4], 0, 6, 'day of week'), domStar: f[2] === '*', dowStar: f[4] === '*',
    };
  }

  A.add({
    id: 'cron-next', name: 'Next run times of a cron expression', domain: 'auto', skill: 'auto.workflow', view: 'table', family: 'Scheduling',
    summary: 'Work out when a cron job runs next. A cron expression has five fields (minute, hour, day of month, month and day of week), and each field is a set of allowed values. The search walks forward one day at a time in UTC, keeps the days whose fields match, and lists the first few times after a given minute. When both the day of month and the day of week are restricted, a day runs if either one matches (the OR rule). Only a bare * counts as wild here, so */2 is not wild. Some cron implementations treat any field that starts with * as wild, so check a schedule that uses both day fields in the tool you deploy to. The Lab uses UTC only, with no daylight saving, and searches five years ahead.',
    complexity: [['Time', 'O(days scanned × 24 × 60) at worst, with at most 366 × 5 days'], ['Space', 'O(count)'], ['Search window', 'five years from the start day']],
    code: ['parse the five fields into sets of allowed values', 'start at the day of from (UTC); a run must be strictly after from', 'for each day in order: skip it if the month or day fields do not match', '  if it matches: for each allowed hour, then each allowed minute', '    if the time is after from: it is the next run', '    stop as soon as count runs are found', 'done: the runs, in time order'],
    inputs: [
      { key: 'expr', label: 'Cron expression (5 fields)', type: 'text', default: '*/15 9-17 * * 1-5', max: 40 },
      { key: 'from', label: 'Start, UTC (YYYY-MM-DD HH:MM)', type: 'text', default: '2026-12-05 12:00', max: 16 },
      { key: 'count', label: 'How many runs', type: 'int', default: '6', lo: 1, hi: 8 },
    ],
    presets: [
      { label: 'Friday the 13th or any Friday (OR rule)', values: { expr: '0 12 13 * 5', from: '2026-12-07 00:00', count: 3 } },
      { label: 'Feb 29 (leap day)', values: { expr: '0 0 29 2 *', from: '2026-12-07 00:00', count: 1 } },
      { label: 'A run that never happens', values: { expr: '0 0 31 2 *', from: '2026-01-01 00:00', count: 2 } },
    ],
    run({ expr, from, count }) {
      const C = parseCron(expr);
      const m = /^(\d{4})-(\d{2})-(\d{2}) (\d{2}):(\d{2})$/.exec(from.trim());
      if (!m) throw new Error('From: write the time as YYYY-MM-DD HH:MM (UTC), for example 2026-12-07 08:00');
      const [y, mo, d, hh, mi] = m.slice(1).map(Number);
      if (mo < 1 || mo > 12 || hh > 23 || mi > 59 || civil(dayNum(y, mo, d)).join() !== [y, mo, d].join()) throw new Error('From: that is not a real date and time');
      const z0 = dayNum(y, mo, d), fromMin = hh * 60 + mi;
      const hours = [...C.hour].sort((a, b) => a - b), minutes = [...C.min].sort((a, b) => a - b);
      const runs = [], frames = [];
      let day = '';
      const snap = (line, note, hl, force) => {
        if (frames.length >= 1200 && !force) return;
        frames.push({ line, note, cols: ['#', 'Run (UTC)'], rows: runs.map((r, i) => [i + 1, r]), hl: hl || {}, vars: { 'last day checked': day || 'none yet' } });
      };
      snap(1, `Start at ${from} UTC. Look for ${count} runs, each strictly after this minute.`);
      outer:
      for (let k = 0; k < 366 * 5 && runs.length < count; k++) {
        const z = z0 + k, [Y, M, D] = civil(z), wd = weekday(z);
        day = `${iso(Y, M, D)} ${WD[wd]}`;
        const monthOk = C.month.has(M), domOk = C.dom.has(D), dowOk = C.dow.has(wd);
        const dayOk = monthOk && (C.domStar && C.dowStar ? true : C.domStar ? dowOk : C.dowStar ? domOk : domOk || dowOk);
        if (!monthOk) { snap(2, `${iso(Y, M, D)} is in a month the expression does not allow: skip the day.`); continue; }
        if (!dayOk) { snap(2, `${iso(Y, M, D)} is a ${WD[wd]}, and the day fields do not match: skip the day.`); continue; }
        snap(3, `${iso(Y, M, D)} matches the day fields: check its times in order.`);
        for (const hr of hours) {
          for (const mn of minutes) {
            if (runs.length >= count) break outer;
            const mins = hr * 60 + mn;
            if (k === 0 && mins <= fromMin) continue;
            runs.push(`${iso(Y, M, D)} ${pad(hr)}:${pad(mn)}`);
            snap(4, `${runs[runs.length - 1]} is a run: every field matches.`, { [`${runs.length - 1},1`]: 'found' });
          }
        }
      }
      snap(6, runs.length ? `Done: ${runs.length} of ${count} runs found.` : 'Done: no run exists in the next five years.', {}, true);
      return { frames, result: runs };
    },
    gen(r) {
      const pick = (a) => a[Math.floor(r() * a.length)];
      const expr = [
        pick(['*', '*/15', '0', '5,35', '10-20', '0-30/10', '*/5']),
        pick(['*', '9-17', '0', '6,18', '*/6', '8-10']),
        pick(['*', '*', '1', '15', '*/10']),
        pick(['*', '*', '1-6', '12']),
        pick(['*', '*', '1-5', '0', '5']),
      ].join(' ');
      const [Y, M, D] = civil(dayNum(2026, 1, 1) + Math.floor(r() * 365));
      return { expr, from: `${iso(Y, M, D)} ${pad(Math.floor(r() * 24))}:${pad(Math.floor(r() * 60))}`, count: 1 + Math.floor(r() * 4) };
    },
    tests: [
      { input: { expr: '0 9 * * 1', from: '2026-12-07 08:00', count: 2 }, expect: ['2026-12-07 09:00', '2026-12-14 09:00'] },
      { input: { expr: '*/20 * * * *', from: '2026-01-01 00:00', count: 3 }, expect: ['2026-01-01 00:20', '2026-01-01 00:40', '2026-01-01 01:00'] },
      { input: { expr: '0 12 13 * 5', from: '2026-12-07 00:00', count: 3 }, expect: ['2026-12-11 12:00', '2026-12-13 12:00', '2026-12-18 12:00'] },
      { input: { expr: '0 0 31 2 *', from: '2026-01-01 00:00', count: 2 }, expect: [] },
      { input: { expr: '0 0 29 2 *', from: '2026-12-07 00:00', count: 1 }, expect: ['2028-02-29 00:00'] },
      { input: { expr: '0 0 * * 0', from: '2026-12-07 00:00', count: 2 }, expect: ['2026-12-13 00:00', '2026-12-20 00:00'] },
      { input: { expr: '1-3/2 0 * * *', from: '2026-03-01 00:00', count: 3 }, expect: ['2026-03-01 00:01', '2026-03-01 00:03', '2026-03-02 00:01'] },
    ],
  });

  /* ---------- 4. CSV parsing state machine (RFC 4180 quoting) ---------- */
  A.add({
    id: 'csv-parse', name: 'CSV parsing state machine (quotes and commas)', domain: 'auto', skill: 'auto.data', view: 'table', family: 'Data formats',
    summary: 'Split CSV text into records and fields with a small state machine. A plain comma ends a field and a line break ends a record. A field that starts with a quote may hold commas and line breaks, and two quote marks inside it stand for one quote. The table shows the record being built and the state after every character, so you can watch the quotes open, close and double.',
    complexity: [['Time', 'O(n) for n characters'], ['Space', 'O(n) for the output'], ['Standard', 'RFC 4180 quoting. RFC 4180 names CRLF as the line break; the Lab ends each record at LF']],
    code: ['state = START; field = ""; record = []; decode the two-character line break into a real line break', 'for each character c:', '  START: quote -> QUOTED; comma -> end field; line break -> end record; else add c, state UNQUOTED', '  UNQUOTED: comma -> end field; line break -> end record; quote -> error; else add c', '  QUOTED: quote -> QUOTE_SEEN; else add c (commas and line breaks are data)', '  QUOTE_SEEN: quote -> add one quote, back to QUOTED; comma or line break -> end field; else error', 'end of text: inside quotes is an error; else end the last field and record', 'done: the list of records'],
    inputs: [
      { key: 'csv', label: 'CSV text (write a line break as \\n)', type: 'text', default: 'item,price\\n"Tea, black",3\\n"Mug ""large""",12', max: 90 },
    ],
    presets: [
      { label: 'Empty fields', values: { csv: ',x,\\n,,' } },
      { label: 'Line break inside quotes', values: { csv: '"two\\nlines",ok' } },
    ],
    run({ csv }) {
      const text = csv.replace(/\\n/g, '\n');
      const rows = [], frames = [];
      let state = 'START', field = '', rec = [];
      const live = () => (state === 'START' && rec.length === 0 && field === '' ? [] : rec.concat([field]));
      const snap = (line, note) => {
        if (frames.length >= 1200) return;
        const disp = rows.map((r) => r.slice());
        const cur = live();
        if (cur.length) disp.push(cur);
        const width = Math.max(1, ...disp.map((r) => r.length));
        const hl = cur.length ? { [`${rows.length},${cur.length - 1}`]: 'active' } : {};
        frames.push({
          line, note,
          cols: Array.from({ length: width }, (_, k) => `Field ${k + 1}`),
          rows: disp, hl,
          vars: { state, 'current field': field === '' ? '(empty)' : field },
        });
      };
      const endField = () => { rec.push(field); field = ''; };
      const endRecord = () => { endField(); rows.push(rec); rec = []; };
      snap(0, 'Start: no characters read yet, and the state is START.');
      for (let i = 0; i < text.length; i++) {
        const c = text[i];
        if (state === 'START') {
          if (c === '"') { state = 'QUOTED'; snap(2, 'A quote opens a quoted field. State: QUOTED.'); }
          else if (c === ',') { endField(); snap(2, 'A comma right away: the field is empty and it ends.'); }
          else if (c === '\n') { endRecord(); snap(2, 'A line break right away: an empty line is a record with one empty field.'); }
          else { field += c; state = 'UNQUOTED'; snap(2, `"${c}" starts an unquoted field.`); }
        } else if (state === 'UNQUOTED') {
          if (c === ',') { endField(); state = 'START'; snap(3, 'A comma ends the field. The next field starts.'); }
          else if (c === '\n') { endRecord(); state = 'START'; snap(3, 'A line break ends the field and the record.'); }
          else if (c === '"') throw new Error(`A quote inside an unquoted field (character ${i + 1}) is an error`);
          else { field += c; snap(3, `Add "${c}" to the field.`); }
        } else if (state === 'QUOTED') {
          if (c === '"') { state = 'QUOTE_SEEN'; snap(4, 'A quote: it either closes the field or is doubled. Look at the next character.'); }
          else { field += c; snap(4, c === ',' ? 'Inside quotes a comma is data.' : c === '\n' ? 'Inside quotes a line break is data.' : `Add "${c}" inside the quotes.`); }
        } else if (c === '"') {
          field += '"'; state = 'QUOTED';
          snap(5, 'Two quotes in a row: add one quote and stay inside the field.');
        } else if (c === ',') {
          endField(); state = 'START';
          snap(5, 'The closing quote is followed by a comma: the field ends.');
        } else if (c === '\n') {
          endRecord(); state = 'START';
          snap(5, 'The closing quote is followed by a line break: the record ends.');
        } else {
          throw new Error(`A character after a closing quote (character ${i + 1}) is an error`);
        }
      }
      if (state === 'QUOTED') throw new Error('The text ends inside a quoted field: the closing quote is missing');
      if (state !== 'START' || rec.length || field.length) { endRecord(); state = 'START'; }
      snap(6, 'End of text: the last field and record end here.');
      snap(7, `Done: ${rows.length} records.`);
      return { frames, result: rows };
    },
    gen(r) {
      const pick = (a) => a[Math.floor(r() * a.length)];
      const F = ['a', 'bc', '', '"x,y"', '"p""q"', '"m\\nn"'];
      const rowsN = 1 + Math.floor(r() * 3);
      const parts = [];
      for (let k = 0; k < rowsN; k++) {
        const width = 2 + Math.floor(r() * 2), cells = [];
        for (let j = 0; j < width; j++) cells.push(pick(F));
        parts.push(cells.join(','));
      }
      return { csv: parts.join('\\n') };
    },
    tests: [
      { input: { csv: 'a,b,c' }, expect: [['a', 'b', 'c']] },
      { input: { csv: 'name,note\\n"Ann","He said ""hi"""\\n' }, expect: [['name', 'note'], ['Ann', 'He said "hi"']] },
      { input: { csv: ',,\\n' }, expect: [['', '', '']] },
      { input: { csv: '' }, expect: [] },
      { input: { csv: '"a\\nb",c' }, expect: [['a\nb', 'c']] },
      { input: { csv: '""' }, expect: [['']] },
    ],
  });

  /* ---------- 5. group by and aggregate (pivot) ---------- */
  function parseRecords(data) {
    if (!data.trim()) return [];
    return data.split(',').map((p) => {
      const m = /^([A-Za-z0-9]+)\s+(\d{1,2})$/.exec(p.trim());
      if (!m) throw new Error(`"${p.trim()}": write each record as "key value", for example "East 10" (value 0 to 99)`);
      return [m[1], Number(m[2])];
    });
  }

  A.add({
    id: 'group-by-aggregate', name: 'Group by and aggregate (pivot)', domain: 'auto', skill: 'auto.reports', view: 'table', family: 'Reports',
    summary: 'Group records by a key and combine the values inside each group, the same idea as a pivot table or a GROUP BY query. The Lab keeps a running count, sum, minimum and maximum for every key, so each record updates one row of the table. At the end it reports the statistic you chose for each group, sorted by key. Try the average to see how a sum and a count combine. The Lab keeps keys to single words of letters and digits, and values to whole numbers from 0 to 99.',
    complexity: [['Time', 'O(n) for n records, plus a sort of the k groups'], ['Space', 'O(k) for k groups'], ['Sort order', 'keys by character code (capital letters before small ones)'], ['Average', 'sum divided by count, rounded half up to 2 decimals']],
    code: ['groups = {} (key -> count, sum, min, max)', 'for each record (key, value) in order:', '  if key is new: create its group', '  update count, sum, min and max of that group', 'for each key in sorted order: report op(group)', 'done: the list of [key, value]'],
    inputs: [
      { key: 'data', label: 'Records (key value, separated by commas)', type: 'text', default: 'East 10, West 5, East 7, North 3, West 9', max: 80 },
      { key: 'op', label: 'Statistic', type: 'choice', default: 'sum', options: [['sum', 'Sum'], ['count', 'Count'], ['min', 'Minimum'], ['max', 'Maximum'], ['avg', 'Average']] },
    ],
    presets: [
      { label: 'Averages by region', values: { data: 'East 10, West 5, East 7, North 3, West 9', op: 'avg' } },
      { label: 'Capitals sort first', values: { data: 'b 1, A 2, b 4', op: 'sum' } },
    ],
    run({ data, op }) {
      const recs = parseRecords(data);
      const order = [], g = {}, frames = [];
      const avgOf = (s) => Math.round((s.sum / s.n) * 100) / 100;
      const valueOf = (s) => (op === 'sum' ? s.sum : op === 'count' ? s.n : op === 'min' ? s.min : op === 'max' ? s.max : avgOf(s));
      const rowHl = (i, kind) => { const h = {}; for (let c = 0; c < 6; c++) h[`${i},${c}`] = kind; return h; };
      const snap = (line, note, hl) => {
        if (frames.length >= 1200) return;
        frames.push({
          line, note,
          cols: ['Group', 'Count', 'Sum', 'Min', 'Max', 'Average'],
          rows: order.map((k) => { const s = g[k]; return s.n ? [k, s.n, s.sum, s.min, s.max, avgOf(s)] : [k, 0, 0, '', '', '']; }),
          hl: hl || {}, vars: { statistic: op },
        });
      };
      snap(0, recs.length ? `Start with no groups. ${recs.length} records to read.` : 'No records, so there are no groups.');
      for (const [k, v] of recs) {
        if (!g[k]) {
          g[k] = { n: 0, sum: 0, min: null, max: null };
          order.push(k);
          snap(2, `${k} is new: make an empty group for it.`, rowHl(order.indexOf(k), 'compare'));
        }
        const s = g[k];
        s.n += 1; s.sum += v;
        s.min = s.min == null ? v : Math.min(s.min, v);
        s.max = s.max == null ? v : Math.max(s.max, v);
        snap(3, `Add ${v} to ${k}: count ${s.n}, sum ${s.sum}, min ${s.min}, max ${s.max}.`, rowHl(order.indexOf(k), 'active'));
      }
      const out = [];
      for (const k of order.slice().sort()) {
        const s = g[k], val = valueOf(s);
        out.push([k, val]);
        snap(4, `${k}: the ${op} of its ${s.n} values is ${val}.`, rowHl(order.indexOf(k), 'done'));
      }
      snap(5, out.length ? `Done: ${out.length} groups, sorted by key.` : 'Done: no groups.');
      return { frames, result: out };
    },
    gen(r) {
      const pick = (a) => a[Math.floor(r() * a.length)];
      const n = Math.floor(r() * 9), recs = [];
      for (let k = 0; k < n; k++) recs.push(`${pick(['Ann', 'Bob', 'Cy', 'Dee'])} ${Math.floor(r() * 100)}`);
      return { data: recs.join(', '), op: pick(['sum', 'count', 'min', 'max', 'avg']) };
    },
    tests: [
      { input: { data: 'East 10, West 5, East 7, North 3, West 9', op: 'sum' }, expect: [['East', 17], ['North', 3], ['West', 14]] },
      { input: { data: 'East 10, West 5, East 7, North 3, West 9', op: 'avg' }, expect: [['East', 8.5], ['North', 3], ['West', 7]] },
      { input: { data: 'East 10, West 5, East 7, North 3, West 9', op: 'count' }, expect: [['East', 2], ['North', 1], ['West', 2]] },
      { input: { data: '', op: 'sum' }, expect: [] },
      { input: { data: 'Z 1, a 9, Z 4', op: 'max' }, expect: [['Z', 4], ['a', 9]] },
      { input: { data: 'Q 1, Q 2, Q 2', op: 'avg' }, expect: [['Q', 1.67]] },
    ],
  });

  /* ---------- 6. VLOOKUP: exact and approximate match ---------- */
  function parseTable(t) {
    if (!t.trim()) return [];
    return t.split(',').map((p) => {
      const m = /^(\d{1,2})\s+([A-Za-z0-9]+)$/.exec(p.trim());
      if (!m) throw new Error(`"${p.trim()}": write each row as "key value", for example "20 pear" (key 0 to 99)`);
      return [Number(m[1]), m[2]];
    });
  }

  A.add({
    id: 'vlookup', name: 'VLOOKUP exact and approximate match', domain: 'auto', skill: 'auto.spreadsheet', view: 'table', family: 'Spreadsheets',
    summary: 'Look up a key in a two-column table and return the value beside it. Exact mode scans from the top until it finds the key. Approximate mode needs the keys sorted in ascending order (equal keys are allowed), and the Lab refuses an unsorted table. It uses a binary search: it looks at the middle row and throws away the half that cannot hold the answer. It returns the row with the largest key that is not bigger than the search key, which is how a spreadsheet pulls a price band or a grade from a lookup table.',
    complexity: [['Time, exact', 'O(n): scans rows one by one'], ['Time, approximate', 'O(log n): binary search on sorted keys'], ['Space', 'O(1)']],
    code: ['exact: scan the rows from the top', '  if the row key equals the search key: return its value', '  after the last row: return null (not found)', 'approximate: the keys must be sorted ascending', 'low = 0; high = last row; best = none', 'while low <= high:', '  mid = (low + high) // 2', '  if key[mid] <= search key: best = mid; low = mid + 1', '  else: high = mid - 1', 'return value[best], or null if best is none'],
    inputs: [
      { key: 'table', label: 'Table rows (key value, separated by commas)', type: 'text', default: '10 apple, 20 pear, 30 plum, 40 fig, 50 kiwi, 60 lime, 70 date, 80 grape', max: 80 },
      { key: 'key', label: 'Search key (0 to 99)', type: 'int', default: '80', lo: 0, hi: 99 },
      { key: 'mode', label: 'Match type', type: 'choice', default: 'exact', options: [['exact', 'Exact match'], ['approx', 'Approximate (keys sorted)']] },
    ],
    presets: [
      { label: 'Approximate: price band', values: { table: '0 bronze, 10 silver, 50 gold, 90 platinum', key: '60', mode: 'approx' } },
      { label: 'Key below the table', values: { table: '10 a, 20 b', key: '5', mode: 'approx' } },
    ],
    run({ table, key, mode }) {
      const rows = parseTable(table);
      const frames = [], probes = [];
      const rowHl = (i, kind) => ({ [`${i},0`]: kind, [`${i},1`]: kind });
      const snap = (line, note, hl) => {
        if (frames.length >= 1200) return;
        frames.push({
          line, note,
          cols: ['Key', 'Value'], rowLabels: rows.map((_, i) => String(i)), corner: 'row',
          rows: rows.map((r) => r.slice()), hl: hl || {}, vars: { 'search key': key, mode },
        });
      };
      if (mode === 'exact') {
        snap(0, `Exact match: scan from row 0 for key ${key}.`);
        let found = -1;
        for (let i = 0; i < rows.length && found < 0; i++) {
          probes.push(i);
          if (rows[i][0] === key) { found = i; snap(1, `Row ${i} has key ${key}: its value is ${rows[i][1]}.`, rowHl(i, 'found')); }
          else snap(1, `Row ${i} has key ${rows[i][0]}, not ${key}: move down.`, rowHl(i, 'compare'));
        }
        const value = found >= 0 ? rows[found][1] : null;
        snap(found >= 0 ? 1 : 2, found >= 0 ? `Done: the value is ${value}, after ${probes.length} probes.` : `Done: no row has key ${key}, so the answer is null.`);
        return { frames, result: { value, probes } };
      }
      for (let i = 1; i < rows.length; i++) {
        if (rows[i][0] < rows[i - 1][0]) throw new Error(`Approximate match needs keys sorted ascending: key ${rows[i][0]} in row ${i} comes after ${rows[i - 1][0]}`);
      }
      let lo = 0, hi = rows.length - 1, best = -1;
      const bounds = () => {
        const h = {};
        if (lo <= hi) { Object.assign(h, rowHl(lo, 'low')); Object.assign(h, rowHl(hi, 'high')); }
        return h;
      };
      snap(4, `Approximate match: low = 0 and high = ${hi}. The keys are sorted, so each look can drop half the rows.`, bounds());
      while (lo <= hi) {
        snap(5, `Low ${lo} is not above high ${hi}: keep searching.`, bounds());
        const mid = Math.floor((lo + hi) / 2);
        probes.push(mid);
        snap(6, `Look at the middle row ${mid}, which has key ${rows[mid][0]}.`, { ...bounds(), ...rowHl(mid, 'compare') });
        if (rows[mid][0] <= key) {
          best = mid; lo = mid + 1;
          snap(7, `${rows[mid][0]} is not above ${key}: row ${mid} is a candidate. Search the rows below it.`, rowHl(mid, 'found'));
        } else {
          hi = mid - 1;
          snap(8, `${rows[mid][0]} is above ${key}: search the rows above it.`, rowHl(mid, 'miss'));
        }
      }
      const value = best >= 0 ? rows[best][1] : null;
      snap(9, best >= 0 ? `Done: the largest key not above ${key} is in row ${best}, so the value is ${value}.` : `Done: every key is above ${key}, so the answer is null.`, best >= 0 ? rowHl(best, 'found') : {});
      return { frames, result: { value, probes } };
    },
    gen(r) {
      const pick = (a) => a[Math.floor(r() * a.length)];
      const n = Math.floor(r() * 8), names = ['ant', 'bee', 'cat', 'dog', 'elk', 'fox', 'gnu', 'hen'];
      const parts = [];
      let k = Math.floor(r() * 10);
      for (let i = 0; i < n; i++) {
        if (i > 0) k += Math.floor(r() * 8);
        parts.push(`${k} ${pick(names)}`);
      }
      return { table: parts.join(', '), key: Math.floor(r() * 60), mode: pick(['exact', 'approx']) };
    },
    tests: [
      { input: { table: '10 apple, 20 pear, 30 plum', key: 20, mode: 'exact' }, expect: { value: 'pear', probes: [0, 1] } },
      { input: { table: '10 apple, 20 pear, 30 plum', key: 25, mode: 'exact' }, expect: { value: null, probes: [0, 1, 2] } },
      { input: { table: '', key: 5, mode: 'exact' }, expect: { value: null, probes: [] } },
      { input: { table: '10 a, 20 b, 30 c, 40 d', key: 25, mode: 'approx' }, expect: { value: 'b', probes: [1, 2] } },
      { input: { table: '10 a, 20 b, 30 c, 40 d', key: 5, mode: 'approx' }, expect: { value: null, probes: [1, 0] } },
      { input: { table: '10 a, 20 b, 30 c, 40 d', key: 40, mode: 'approx' }, expect: { value: 'd', probes: [1, 2, 3] } },
      { input: { table: '5 x, 5 y, 9 z', key: 5, mode: 'approx' }, expect: { value: 'y', probes: [1, 2] } },
      { input: { table: '', key: 3, mode: 'approx' }, expect: { value: null, probes: [] } },
    ],
  });

  /* ---------- 7. run-length encoding ---------- */
  A.add({
    id: 'rle', name: 'Run-length encoding', domain: 'auto', skill: 'auto.data', view: 'array', family: 'Compression',
    summary: 'Shrink text by replacing each run of the same character with one character and a count. Run-length encoding is simple and lossless, so the original can always be rebuilt by repeating each character. It works well on data with long repeats, but it can make ordinary text larger. The Lab reads the text once and keeps one current run, which starts at a known index.',
    complexity: [['Time', 'O(n) for n characters'], ['Space', 'O(number of runs) for the output'], ['Lossless', 'yes: repeat each character count times to rebuild the text']],
    code: ['runs = []; start = 0 (the current run begins here)', 'for each index i from 1 to n-1:', '  if text[i] equals text[start]: the run goes on', '  else: add (text[start], i - start) to runs; start = i', 'add the last run (text[start], n - start)', 'done: runs, as (character, count) pairs'],
    inputs: [
      { key: 'text', label: 'Text', type: 'text', default: 'AAAABBBCCDAA', max: 24 },
    ],
    presets: [
      { label: 'Long run', values: { text: 'aaaaaaaaaaaaaaaa' } },
      { label: 'No repeats', values: { text: 'abcd' } },
    ],
    run({ text }) {
      const c = text.split(''), n = c.length, out = [], frames = [];
      let start = 0;
      const snap = (line, note, hl, ptr) => {
        if (frames.length >= 1200) return;
        frames.push({
          line, note,
          rows: [
            { label: 'Text', cells: c.slice(), hl: hl || {}, ptr: ptr || {} },
            { label: 'Runs', cells: out.map(([ch, k]) => `${ch} × ${k}`), hl: out.length ? { [out.length - 1]: 'done' } : {} },
          ],
        });
      };
      if (!n) {
        snap(0, 'The text is empty, so there are no runs.');
        snap(5, 'Done: 0 runs.');
        return { frames, result: [] };
      }
      snap(0, 'Start a run at index 0 with the first character.', { 0: 'active' }, { start: 0 });
      for (let i = 1; i < n; i++) {
        const hl = {};
        for (let k = start; k < i; k++) hl[k] = 'compare';
        if (c[i] === c[start]) {
          hl[i] = 'active';
          snap(2, `"${c[i]}" equals the run's character, so the count goes up to ${i - start + 1}.`, hl, { start, now: i });
        } else {
          out.push([c[start], i - start]);
          snap(3, `"${c[i]}" is different: write ${c[start]} × ${i - start} and start a new run at index ${i}.`, { [i]: 'active' }, { start: i, now: i });
          start = i;
        }
      }
      out.push([c[start], n - start]);
      snap(4, `End of text: write the last run, ${c[start]} × ${n - start}.`, {}, { start });
      snap(5, `Done: ${out.length} runs.`);
      return { frames, result: out };
    },
    gen(r) {
      let text = '';
      const n = Math.floor(r() * 13);
      for (let j = 0; j < n; j++) text += 'ab'[Math.floor(r() * 2)];
      return { text };
    },
    tests: [
      { input: { text: 'AAAABBBCCDAA' }, expect: [['A', 4], ['B', 3], ['C', 2], ['D', 1], ['A', 2]] },
      { input: { text: '' }, expect: [] },
      { input: { text: 'x' }, expect: [['x', 1]] },
      { input: { text: 'aab' }, expect: [['a', 2], ['b', 1]] },
      { input: { text: 'ABABAB' }, expect: [['A', 1], ['B', 1], ['A', 1], ['B', 1], ['A', 1], ['B', 1]] },
    ],
  });

  /* ---------- 8. LZW compression ---------- */
  A.add({
    id: 'lzw', name: 'LZW compression', domain: 'auto', skill: 'auto.data', view: 'table', family: 'Compression',
    summary: 'Compress text by building a dictionary of phrases while reading. The dictionary starts with the single letters, and each time the phrase being read stops matching, the encoder outputs the code of the longest known phrase and adds the new phrase with the next free code. Repeated patterns soon become single codes. The decoder rebuilds the same dictionary from the codes alone, which is why no table has to be sent. The Lab uses capital letters only, with no limit on code size and no reset. Real LZW formats, such as GIF, cap the code size and clear the dictionary when it fills.',
    complexity: [['Time', 'O(n) dictionary lookups (a hash map)'], ['Space', 'O(number of entries)'], ['Dictionary', 'A to Z are codes 0 to 25; one new entry for each code output except the last']],
    code: ['dictionary = codes 0..25 for A..Z; w = ""; next = 26', 'for each character c:', '  if w + c is in the dictionary: w = w + c', '  else: output code(w); add w + c as code next; next += 1; w = c', 'end of text: if w is not empty, output code(w)', 'done: the output codes and the added entries'],
    inputs: [
      { key: 'text', label: 'Text (capital letters A to Z only)', type: 'text', default: 'ABABABA', max: 20 },
    ],
    presets: [
      { label: 'Repeats grow the dictionary', values: { text: 'ABABABA' } },
      { label: 'One letter again and again', values: { text: 'AAAAAAAA' } },
      { label: 'No repeats', values: { text: 'ABCD' } },
    ],
    run({ text }) {
      if (!/^[A-Z]*$/.test(text)) throw new Error('LZW here takes capital letters A to Z only');
      const dict = new Map();
      for (let k = 0; k < 26; k++) dict.set(String.fromCharCode(65 + k), k);
      const codes = [], entries = [], rows = [], frames = [];
      let w = '', next = 26;
      const snap = (line, note) => {
        if (frames.length >= 1200) return;
        const last = rows.length - 1, hl = {};
        if (last >= 0) for (let c = 0; c < 5; c++) hl[`${last},${c}`] = 'active';
        frames.push({
          line, note,
          cols: ['Read', 'Candidate w + c', 'In dictionary?', 'Output code', 'Added entry'],
          rows: rows.map((r) => r.slice()), hl,
          vars: { w: w === '' ? '(empty)' : w, 'next free code': next },
        });
      };
      snap(0, 'The dictionary starts with A to Z as codes 0 to 25. w holds the phrase read so far; it is empty now, and the next free code is 26.');
      for (let i = 0; i < text.length; i++) {
        const c = text[i], cand = w + c;
        if (dict.has(cand)) {
          w = cand;
          rows.push([c, cand, 'yes', '', '']);
          snap(2, `${cand} is in the dictionary (code ${dict.get(cand)}), so keep reading: w = ${cand}.`);
        } else {
          const code = dict.get(w);
          codes.push(code);
          dict.set(cand, next);
          entries.push([cand, next]);
          rows.push([c, cand, 'no', code, `${cand} = ${next}`]);
          snap(3, `${cand} is new: output code ${code} for ${w}, add ${cand} as code ${next}, and restart w at ${c}.`);
          next += 1;
          w = c;
        }
      }
      if (w !== '') {
        codes.push(dict.get(w));
        rows.push(['end', '', '', dict.get(w), '']);
        snap(4, `End of text: output code ${dict.get(w)} for the last w, which is ${w}.`);
      }
      snap(5, `Done: ${codes.length} codes and ${entries.length} new dictionary entries.`);
      return { frames, result: { codes, entries } };
    },
    gen(r) {
      let text = '';
      const n = Math.floor(r() * 11);
      for (let j = 0; j < n; j++) text += 'AB'[Math.floor(r() * 2)];
      return { text };
    },
    tests: [
      { input: { text: 'ABABABA' }, expect: { codes: [0, 1, 26, 28], entries: [['AB', 26], ['BA', 27], ['ABA', 28]] } },
      { input: { text: '' }, expect: { codes: [], entries: [] } },
      { input: { text: 'A' }, expect: { codes: [0], entries: [] } },
      { input: { text: 'AA' }, expect: { codes: [0, 0], entries: [['AA', 26]] } },
      { input: { text: 'AAAA' }, expect: { codes: [0, 26, 0], entries: [['AA', 26], ['AAA', 27]] } },
      { input: { text: 'BA' }, expect: { codes: [1, 0], entries: [['BA', 26]] } },
    ],
  });

  /* ---------- 9. git bisect: binary search over commits ---------- */
  A.add({
    id: 'git-bisect', name: 'Git bisect (binary search over commits)', domain: 'auto', skill: 'auto.debug', view: 'array', family: 'Debugging',
    summary: 'Find the commit that first broke something by testing commits in a binary search. You mark the oldest commit as good and the newest as bad. The Lab tests the commit halfway between them, keeps the half where the change must be, and repeats. For n commits it needs about log2(n) tests. The method assumes that once a commit is bad, every later commit is bad too, so the history has a single change point. The Lab uses one straight line of history; real git can choose a different midpoint on branched history.',
    complexity: [['Tests', 'about log2(n) for n commits'], ['Space', 'O(1)'], ['Assumes', 'good commits, then bad commits, along one line of history']],
    code: ['good = 0 (oldest, known good); bad = last index (known bad)', 'while bad - good > 1:', '  mid = good + (bad - good) // 2; test commit mid', '  if mid is good: good = mid', '  else: bad = mid', 'done: names[bad] is the first bad commit'],
    inputs: [
      { key: 'commits', label: 'Commits, oldest first (names separated by spaces or commas)', type: 'text', default: 'v1 a2 b3 c4 d5 e6 f7 g8', max: 60 },
      { key: 'firstBad', label: 'First bad commit (the oracle answer)', type: 'text', default: 'd5', max: 12 },
    ],
    presets: [
      { label: 'Bug near the start', values: { commits: 'v1 a2 b3 c4 d5 e6 f7 g8', firstBad: 'a2' } },
      { label: 'Bug in the newest commit', values: { commits: 'v1 a2 b3 c4 d5 e6 f7 g8', firstBad: 'g8' } },
      { label: 'Only two commits', values: { commits: 'x y', firstBad: 'y' } },
    ],
    run({ commits, firstBad }) {
      const names = commits.split(/[\s,]+/).filter(Boolean), n = names.length;
      if (n < 2) throw new Error('Give at least two commits, oldest first.');
      if (new Set(names).size !== n) throw new Error('Commit names must be different.');
      const bad0 = names.indexOf(firstBad);
      if (bad0 < 1) throw new Error('The first bad commit must be one of the commits, and not the oldest (the oldest is the known good one).');
      let good = 0, bad = n - 1;
      const tested = [], frames = [];
      const snap = (line, note, mark, kind) => {
        if (frames.length >= 1200) return;
        const hl = {};
        for (let i = 0; i < n; i++) { if (i <= good) hl[i] = 'done'; else if (i >= bad) hl[i] = 'swap'; }
        if (mark != null) hl[mark] = kind || 'compare';
        frames.push({
          line, note,
          rows: [{ label: 'History, oldest first', cells: names.slice(), hl, ptr: { good, bad } }],
          side: [{ label: 'Tested so far', items: tested.slice() }],
        });
      };
      snap(0, `${names[0]} is known good and ${names[n - 1]} is known bad. Search the commits between them.`);
      while (bad - good > 1) {
        snap(1, `${names[good]} is good and ${names[bad]} is bad. ${bad - good - 1 === 1 ? 'There is 1 commit' : `There are ${bad - good - 1} commits`} between them, and the first bad one is among them or is ${names[bad]}.`);
        const mid = good + Math.floor((bad - good) / 2);
        tested.push(names[mid]);
        snap(2, `Test ${names[mid]} (index ${mid}), halfway along the range.`, mid);
        if (mid < bad0) {
          good = mid;
          snap(3, `${names[mid]} is good, so the first bad commit comes after it.`);
        } else {
          bad = mid;
          snap(4, `${names[mid]} is bad, so the first bad commit is at it or before it.`);
        }
      }
      snap(5, `Done: ${names[bad]} is the first bad commit, found after ${tested.length} tests.`, bad, 'final');
      return { frames, result: { culprit: names[bad], tested } };
    },
    gen(r) {
      const n = 2 + Math.floor(r() * 8), names = [];
      for (let i = 0; i < n; i++) names.push(`c${i + 1}`);
      return { commits: names.join(' '), firstBad: names[1 + Math.floor(r() * (n - 1))] };
    },
    tests: [
      { input: { commits: 'v1 a2 b3 c4 d5 e6 f7 g8', firstBad: 'd5' }, expect: { culprit: 'd5', tested: ['c4', 'e6', 'd5'] } },
      { input: { commits: 'v1 a2 b3 c4 d5 e6 f7 g8', firstBad: 'g8' }, expect: { culprit: 'g8', tested: ['c4', 'e6', 'f7'] } },
      { input: { commits: 'v1 a2 b3 c4 d5 e6 f7 g8', firstBad: 'a2' }, expect: { culprit: 'a2', tested: ['c4', 'a2'] } },
      { input: { commits: 'x y', firstBad: 'y' }, expect: { culprit: 'y', tested: [] } },
      { input: { commits: 'p q r s', firstBad: 'r' }, expect: { culprit: 'r', tested: ['q', 'r'] } },
    ],
  });
})();

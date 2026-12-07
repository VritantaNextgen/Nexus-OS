/* Algorithm Lab: string algorithms (group "strings"). Contract: docs/ALGO_BRIEF.md.
   Conventions for every entry are written in docs/algo_specs/strings.md. */
(function () {
  'use strict';
  const A = (typeof window !== 'undefined' ? window : globalThis).NXALGO;
  const { H } = A;

  // Plain ASCII only: each character is one unit, so indexes agree everywhere.
  const ascii = (s, label) => {
    if (/[^\x00-\x7f]/.test(s)) throw new Error(`${label}: plain English letters and digits only (ASCII)`);
    return s;
  };
  // Random string of length k from the alphabet, using only the seeded generator r.
  const word = (r, k, alpha) => { let s = ''; for (let i = 0; i < k; i++) s += alpha[Math.floor(r() * alpha.length)]; return s; };

  /* ---------- naive string matching ---------- */
  A.add({
    id: 'naive-match', name: 'Naive string matching', domain: 'dsa', skill: 'dsa.hashing', view: 'array', family: 'String matching',
    summary: 'Slide the pattern along the text one position at a time. At each start, compare characters from left to right and stop at the first difference, then try the next start. It needs no setup and is easy to follow. Its weakness is repeated work: searching for AAAB in a long run of A characters re-compares almost the whole pattern at every start. Use it for short patterns, or as a baseline to compare faster methods against.',
    complexity: [['Time, worst', 'O(n × m)'], ['Time, average on ordinary text', 'often close to O(n); not guaranteed'], ['Extra space', 'O(1)'], ['Finds', 'every match, including overlapping ones']],
    code: [
      'if the pattern is empty or longer than the text: report nothing; stop',
      'for s from 0 to n - m (each possible start):',
      '  for j from 0 to m - 1:',
      '    compare text[s + j] with pattern[j]',
      '    if they differ: break (this start fails)',
      '  if all m characters matched: report s',
      'done: the reported starts are all the matches',
    ],
    legend: { compare: 'being compared', miss: 'mismatch', found: 'full match' },
    inputs: [
      { key: 'text', label: 'Text to search', type: 'text', default: 'AABAACAADAABAABA', max: 24 },
      { key: 'pattern', label: 'Pattern', type: 'text', default: 'AABA', max: 8 },
    ],
    presets: [
      { label: 'Many near misses (slow case)', values: { text: 'AAAAAAAAAAAB', pattern: 'AAAB' } },
      { label: 'Overlapping matches', values: { text: 'AAAA', pattern: 'AA' } },
    ],
    run({ text, pattern }) {
      ascii(text, 'Text'); ascii(pattern, 'Pattern');
      const T = text.split(''), P = pattern.split(''), n = T.length, m = P.length;
      const frames = [], out = [];
      let comparisons = 0;
      const frame = (line, note, s, j, tHl, pHl) => frames.push({
        line, note,
        rows: [
          { label: 'Text', cells: T.slice(), hl: Object.assign({}, tHl || {}), ptr: s == null ? {} : { start: s } },
          { label: 'Pattern', cells: P.slice(), hl: Object.assign({}, pHl || {}), ptr: j == null ? {} : { j } },
        ],
        vars: { start: s == null ? 'none' : s, comparisons, matches: out.slice() },
      });
      if (m === 0 || m > n) {
        frame(0, m === 0 ? 'The pattern is empty, so there is nothing to find. Result: no matches.' : 'The pattern is longer than the text, so it cannot fit. Result: no matches.');
        frames.push(Object.assign({}, frames[frames.length - 1], { line: -1, note: 'Done: nothing to report.' }));
        return { frames, result: [] };
      }
      frame(-1, `Search for "${pattern}" in a text of ${n} characters. Try every start from 0 to ${n - m}.`);
      for (let s = 0; s <= n - m; s++) {
        frame(1, `Start ${s}: line the pattern up with text positions ${s} to ${s + m - 1}.`, s);
        let j = 0;
        while (j < m) {
          comparisons++;
          if (T[s + j] === P[j]) {
            frame(3, `text[${s + j}] = "${T[s + j]}" equals pattern[${j}] = "${P[j]}". Check the next character.`, s, j, { [s + j]: 'compare' }, { [j]: 'compare' });
            j++;
          } else {
            frame(4, `text[${s + j}] = "${T[s + j]}" differs from pattern[${j}] = "${P[j]}". Stop here: no need to check the rest of this start.`, s, j, { [s + j]: 'miss' }, { [j]: 'miss' });
            break;
          }
        }
        if (j === m) {
          out.push(s);
          const span = {};
          for (let k = s; k < s + m; k++) span[k] = 'found';
          const pAll = {};
          for (let k = 0; k < m; k++) pAll[k] = 'found';
          frame(5, `All ${m} characters matched: a match starts at ${s}.`, s, undefined, span, pAll);
        }
      }
      frame(6, `Done after ${comparisons} character comparisons. Matches start at: ${out.join(', ') || 'nowhere'}.`);
      return { frames, result: out };
    },
    gen(r) { return { text: word(r, Math.floor(r() * 13), 'ab'), pattern: word(r, 1 + Math.floor(r() * 4), 'ab') }; },
    tests: [
      { input: { text: 'AABAACAADAABAABA', pattern: 'AABA' }, expect: [0, 9, 12] },
      { input: { text: 'AAAA', pattern: 'AA' }, expect: [0, 1, 2] },
      { input: { text: 'XYZ', pattern: 'Z' }, expect: [2] },
      { input: { text: 'ABC', pattern: '' }, expect: [] },
      { input: { text: 'AB', pattern: 'ABC' }, expect: [] },
    ],
  });

  /* ---------- Knuth-Morris-Pratt search ---------- */
  A.add({
    id: 'kmp', name: 'Knuth-Morris-Pratt (KMP) search', domain: 'dsa', skill: 'dsa.hashing', view: 'array', family: 'String matching',
    summary: 'First study the pattern alone and build a table pi. Entry pi[i] is the length of the longest proper prefix of pattern[0..i] that is also a suffix of it. Then scan the text once. When a character breaks a partial match, the table says how far to fall back inside the pattern, so the text pointer never moves backwards. Use it when the text is long or when the same pattern is searched again and again.',
    complexity: [['Time', 'O(n + m), always'], ['Extra space', 'O(m) for the table'], ['Finds', 'every match, including overlapping ones']],
    code: [
      'if the pattern is empty or longer than the text: report nothing; stop',
      'pi[0] = 0; k = 0  (build the table from the pattern alone)',
      'for i from 1 to m - 1:',
      '  while k > 0 and pattern[i] != pattern[k]: k = pi[k - 1]',
      '  if pattern[i] == pattern[k]: k = k + 1',
      '  pi[i] = k',
      'q = 0  (how many pattern characters match right now)',
      'for i from 0 to n - 1 (scan the text once):',
      '  while q > 0 and text[i] != pattern[q]: q = pi[q - 1]',
      '  if text[i] == pattern[q]: q = q + 1',
      '  if q == m: report a match at i - m + 1; q = pi[m - 1]',
      'done: the reported starts are all the matches',
    ],
    legend: { compare: 'being compared', miss: 'mismatch, fall back', found: 'full match' },
    inputs: [
      { key: 'text', label: 'Text to search', type: 'text', default: 'ABABDABACDABABCABAB', max: 24 },
      { key: 'pattern', label: 'Pattern', type: 'text', default: 'ABABCABAB', max: 12 },
    ],
    presets: [
      { label: 'Classic textbook example', values: {} },
      { label: 'Many near misses (slow for naive)', values: { text: 'AAAAAAAAAAAB', pattern: 'AAAB' } },
      { label: 'Repeated prefix', values: { text: 'ABABABABC', pattern: 'ABABC' } },
    ],
    run({ text, pattern }) {
      ascii(text, 'Text'); ascii(pattern, 'Pattern');
      const T = text.split(''), P = pattern.split(''), n = T.length, m = P.length;
      const frames = [], out = [];
      const pi = Array(m).fill(null);
      const pRow = (hl, ptr) => ({ label: 'Pattern', cells: P.slice(), hl: Object.assign({}, hl || {}), ptr: ptr || {} });
      const piRow = () => ({ label: 'pi', cells: pi.slice(), hl: {}, ptr: {} });
      const build = (line, note, hl, ptr) => frames.push({ line, note, rows: [pRow(hl, ptr), piRow()], vars: { 'table entries done': pi.filter((x) => x !== null).length, matches: out.slice() } });
      const scan = (line, note, i, q, tHl, pHl) => frames.push({
        line, note,
        rows: [
          { label: 'Text', cells: T.slice(), hl: Object.assign({}, tHl || {}), ptr: i == null ? {} : { i } },
          pRow(pHl, { q }),
          piRow(),
        ],
        vars: { i: i == null ? 'done' : i, q, matches: out.slice() },
      });
      if (m === 0 || m > n) {
        build(0, m === 0 ? 'The pattern is empty, so there is nothing to find. Result: no matches.' : 'The pattern is longer than the text, so it cannot fit. Result: no matches.');
        frames.push(Object.assign({}, frames[frames.length - 1], { line: -1, note: 'Done: nothing to report.' }));
        return { frames, result: [] };
      }
      build(-1, 'First, build the table pi from the pattern alone. pi[i] is the border: the length of the longest proper prefix of pattern[0..i] that is also a suffix of it. It says how far the pattern can fall back.');
      pi[0] = 0;
      let k = 0;
      build(1, 'pi[0] = 0: one character has no shorter prefix that is also a suffix.', { 0: 'done' }, { k: 0 });
      for (let i = 1; i < m; i++) {
        build(2, `Look at pattern[${i}] = "${P[i]}".`, { [i]: 'compare' }, { i, k });
        while (k > 0 && P[i] !== P[k]) {
          build(3, `pattern[${i}] = "${P[i]}" differs from pattern[${k}] = "${P[k]}". Fall back to k = pi[${k - 1}] = ${pi[k - 1]}.`, { [i]: 'miss', [k]: 'miss' }, { i, k });
          k = pi[k - 1];
        }
        if (P[i] === P[k]) {
          build(4, `pattern[${i}] = pattern[${k}] = "${P[i]}": the border grows to ${k + 1}.`, { [i]: 'compare', [k]: 'compare' }, { i, k });
          k++;
        } else {
          build(4, `pattern[${i}] = "${P[i]}" does not match pattern[${k}] = "${P[k]}" and k is 0: the border is 0.`, { [i]: 'miss' }, { i, k });
        }
        pi[i] = k;
        build(5, `pi[${i}] = ${k}.`, { [i]: 'done' }, { i, k });
      }
      let q = 0;
      scan(6, 'Now scan the text once. q counts how many pattern characters match right now.', null, q);
      for (let i = 0; i < n; i++) {
        scan(7, `Read text[${i}] = "${T[i]}".`, i, q, { [i]: 'compare' }, { [q]: 'compare' });
        while (q > 0 && T[i] !== P[q]) {
          scan(8, `"${T[i]}" breaks the match. Fall back to q = pi[${q - 1}] = ${pi[q - 1]}; the text pointer stays put.`, i, q, { [i]: 'miss' }, { [q]: 'miss' });
          q = pi[q - 1];
        }
        if (T[i] === P[q]) {
          q++;
          scan(9, `"${T[i]}" matches pattern[${q - 1}]: q becomes ${q}.`, i, q - 1, { [i]: 'compare' }, { [q - 1]: 'compare' });
        } else {
          scan(9, `"${T[i]}" does not match pattern[0]: q stays 0.`, i, q, { [i]: 'miss' }, {});
        }
        if (q === m) {
          out.push(i - m + 1);
          scan(10, `q = ${m}: a full match starts at ${i - m + 1}. Set q = pi[${m - 1}] = ${pi[m - 1]} so overlapping matches are found.`, i, q, { [i - m + 1]: 'found', [i]: 'found' }, {});
          q = pi[m - 1];
        }
      }
      scan(11, `Done. Matches start at: ${out.join(', ') || 'nowhere'}.`, null, q);
      return { frames, result: out };
    },
    gen(r) { return { text: word(r, Math.floor(r() * 15), 'ab'), pattern: word(r, 1 + Math.floor(r() * 4), 'ab') }; },
    tests: [
      { input: { text: 'ABABDABACDABABCABAB', pattern: 'ABABCABAB' }, expect: [10] },
      { input: { text: 'AAAA', pattern: 'AA' }, expect: [0, 1, 2] },
      { input: { text: 'ABC', pattern: '' }, expect: [] },
      { input: { text: 'AB', pattern: 'ABC' }, expect: [] },
      { input: { text: 'ABCDE', pattern: 'CDF' }, expect: [] },
    ],
  });

  /* ---------- Rabin-Karp rolling hash search ---------- */
  A.add({
    id: 'rabin-karp', name: 'Rabin-Karp rolling hash search', domain: 'dsa', skill: 'dsa.hashing', view: 'array', family: 'String matching',
    summary: 'Give every string a number, its hash, and compare numbers instead of text. Slide a window along the text and update the window hash in constant time as one character leaves and another arrives. Only windows whose hash equals the pattern hash get a character-by-character check, because two different strings can share a hash. Because it compares numbers, it extends to a set of patterns: check each window\'s hash against every pattern hash.',
    complexity: [['Time, expected', 'O(n + m)'], ['Time, worst (every window a false alarm)', 'O(n × m)'], ['Extra space', 'O(1)'], ['Hash used here', 'base 256, modulus 101 (see spec)']],
    code: [
      'if the pattern is empty or longer than the text: report nothing; stop',
      'h = 256^(m-1) mod 101; hp = hash(pattern); ht = hash(text[0..m-1])',
      'for s from 0 to n - m:',
      '  if ht == hp: check the characters (equal hashes can be a false alarm)',
      '    if all m characters match: report s',
      '  roll: ht = (256 × (ht - text[s] × h) + text[s + m]) mod 101',
      'done: the reported starts are all the matches',
    ],
    legend: { compare: 'hash equal: check characters', miss: 'hash differs or false alarm', found: 'full match', removed: 'leaving the window', active: 'entering the window' },
    inputs: [
      { key: 'text', label: 'Text to search', type: 'text', default: 'GCATCGCAGAGAGTATACAGTACG', max: 24 },
      { key: 'pattern', label: 'Pattern', type: 'text', default: 'GCAGAGAG', max: 8 },
    ],
    presets: [
      { label: 'Repeated pattern', values: { text: 'ABABABAB', pattern: 'ABAB' } },
      { label: 'A false alarm (equal hashes, different text)', values: { text: 'BpAA', pattern: 'AA' } },
    ],
    run({ text, pattern }) {
      ascii(text, 'Text'); ascii(pattern, 'Pattern');
      const D = 256, Q = 101;
      const T = text.split(''), P = pattern.split(''), n = T.length, m = P.length;
      const code = (ch) => ch.charCodeAt(0);
      const mod = (x) => ((x % Q) + Q) % Q;
      const frames = [], out = [];
      let ht = 0, hp = 0, falseAlarms = 0, checks = 0;
      const frame = (line, note, s, tHl, pHl) => frames.push({
        line, note,
        rows: [
          { label: 'Text', cells: T.slice(), hl: Object.assign({}, tHl || {}), ptr: s == null ? {} : { start: s } },
          { label: 'Pattern', cells: P.slice(), hl: Object.assign({}, pHl || {}), ptr: {} },
        ],
        vars: { 'window hash': ht, 'pattern hash': hp, checks, 'false alarms': falseAlarms, matches: out.slice() },
      });
      const span = (s, kind) => { const o = {}; for (let k = s; k < s + m; k++) o[k] = kind; return o; };
      if (m === 0 || m > n) {
        frame(0, m === 0 ? 'The pattern is empty, so there is nothing to find. Result: no matches.' : 'The pattern is longer than the text, so it cannot fit. Result: no matches.');
        frames.push(Object.assign({}, frames[frames.length - 1], { line: -1, note: 'Done: nothing to report.' }));
        return { frames, result: [] };
      }
      const hashOf = (chars) => { let h = 0; for (const ch of chars) h = mod(h * D + code(ch)); return h; };
      let h = 1;
      for (let i = 0; i < m - 1; i++) h = mod(h * D);
      hp = hashOf(P);
      ht = hashOf(T.slice(0, m));
      frame(-1, `Give each string a number (its hash, computed from its character codes). The pattern's hash is ${hp}; the first window's hash is ${ht}.`);
      for (let s = 0; s <= n - m; s++) {
        frame(2, `Window at ${s}: hash ${ht}, pattern hash ${hp}.`, s, span(s, 'active'));
        if (ht === hp) {
          checks++;
          let j = 0;
          while (j < m && T[s + j] === P[j]) j++;
          frame(3, `The hashes are equal, so check the characters one by one.`, s, span(s, 'compare'));
          if (j === m) {
            out.push(s);
            frame(4, `All ${m} characters match: report a match at ${s}.`, s, span(s, 'found'), Object.fromEntries(P.map((_, k) => [k, 'found'])));
          } else {
            falseAlarms++;
            frame(4, `The characters differ at position ${j}. Equal hashes were a false alarm, so report nothing.`, s, span(s, 'miss'));
          }
        } else {
          frame(3, `The hashes differ, so the characters cannot match here. Skip the check.`, s, span(s, 'miss'));
        }
        if (s < n - m) {
          const old = ht;
          ht = mod(D * (ht - code(T[s]) * h) + code(T[s + m]));
          frame(5, `Slide right: remove "${T[s]}" (code ${code(T[s])}) and add "${T[s + m]}" (code ${code(T[s + m])}). The hash goes from ${old} to ${ht}.`, s + 1, { [s]: 'removed', [s + m]: 'active' });
        }
      }
      frame(6, `Done. ${checks} window(s) had equal hashes and were checked character by character; ${falseAlarms} of them were false alarm(s). Matches start at: ${out.join(', ') || 'nowhere'}.`);
      return { frames, result: out };
    },
    gen(r) { return { text: word(r, Math.floor(r() * 13), 'ab'), pattern: word(r, 1 + Math.floor(r() * 4), 'ab') }; },
    tests: [
      { input: { text: 'GCATCGCAGAGAGTATACAGTACG', pattern: 'GCAGAGAG' }, expect: [5] },
      { input: { text: 'ABABABAB', pattern: 'ABAB' }, expect: [0, 2, 4] },
      { input: { text: 'BpAA', pattern: 'AA' }, expect: [2] },
      { input: { text: 'ABC', pattern: '' }, expect: [] },
      { input: { text: 'AB', pattern: 'ABC' }, expect: [] },
    ],
  });

  /* ---------- Boyer-Moore-Horspool search ---------- */
  A.add({
    id: 'horspool', name: 'Boyer-Moore-Horspool search', domain: 'dsa', skill: 'dsa.hashing', view: 'array', family: 'String matching',
    summary: 'Line the pattern up at a window, compare from its right end toward the left, and on a mismatch shift the whole pattern by a value read from a small table. The table is keyed by the last character of the window: a letter that is absent from the pattern allows a jump of the full pattern length. On ordinary text it often skips many positions without comparing them, which is why it is fast in practice.',
    complexity: [['Time, average on ordinary text', 'sublinear: often about n / m comparisons'], ['Time, worst', 'O(n × m)'], ['Extra space', 'O(alphabet) for the shift table'], ['Finds', 'every match']],
    code: [
      'if the pattern is empty or longer than the text: report nothing; stop',
      'shift[c] = m for every character c',
      'for k from 0 to m - 2: shift[pattern[k]] = m - 1 - k  (the last occurrence wins)',
      's = 0',
      'while s <= n - m:',
      '  j = m - 1; compare right to left while text[s + j] == pattern[j]: j = j - 1',
      '  if j < 0: report s',
      '  s = s + shift[text[s + m - 1]]  (jump by the window\'s last character)',
      'done: the reported starts are all the matches',
    ],
    legend: { compare: 'being compared', miss: 'mismatch', found: 'full match', active: 'last character of window' },
    inputs: [
      { key: 'text', label: 'Text to search', type: 'text', default: 'HERE IS A SIMPLE EXAMPLE', max: 40 },
      { key: 'pattern', label: 'Pattern', type: 'text', default: 'EXAMPLE', max: 12 },
    ],
    presets: [
      { label: 'Big jumps (letters absent from the pattern)', values: { text: 'QQQQQQQQQQQQQQQQNEEDLE', pattern: 'NEEDLE' } },
      { label: 'Overlapping matches', values: { text: 'ABABABAB', pattern: 'BAB' } },
    ],
    run({ text, pattern }) {
      ascii(text, 'Text'); ascii(pattern, 'Pattern');
      const T = text.split(''), P = pattern.split(''), n = T.length, m = P.length;
      const frames = [], out = [];
      const shift = new Map();
      const letters = [...new Set(P)];
      const cols = [...letters, 'other'];
      const shiftOf = (c) => (shift.has(c) ? shift.get(c) : m);
      const tableView = (hlCol) => {
        const hl = {};
        if (hlCol != null) hl['0,' + hlCol] = 'active';
        return { view: 'table', title: 'Shift table (default m = ' + m + ')', cols: cols.slice(), rows: [cols.map((c) => (c === 'other' ? m : shiftOf(c)))], hl };
      };
      const frame = (line, note, s, j, tHl, pHl, hlCol) => frames.push({
        line, note,
        rows: [
          { label: 'Text', cells: T.slice(), hl: Object.assign({}, tHl || {}), ptr: s == null ? {} : { start: s } },
          { label: 'Pattern', cells: P.slice(), hl: Object.assign({}, pHl || {}), ptr: j == null ? {} : { j } },
        ],
        also: [tableView(hlCol)],
        vars: { start: s == null ? 'none' : s, matches: out.slice() },
      });
      if (m === 0 || m > n) {
        frame(0, m === 0 ? 'The pattern is empty, so there is nothing to find. Result: no matches.' : 'The pattern is longer than the text, so it cannot fit. Result: no matches.');
        frames.push(Object.assign({}, frames[frames.length - 1], { line: -1, note: 'Done: nothing to report.' }));
        return { frames, result: [] };
      }
      frame(-1, `Build the shift table from the pattern. Every letter starts with a shift of ${m}.`);
      frame(1, `Start: every character shifts by the full pattern length, ${m}.`);
      for (let k = 0; k <= m - 2; k++) {
        shift.set(P[k], m - 1 - k);
        frame(2, `pattern[${k}] = "${P[k]}" sits ${m - 1 - k} from the end (not counting the last character): shift["${P[k]}"] = ${m - 1 - k}.`, null, null, { [k]: 'compare' }, { [k]: 'compare' });
      }
      let s = 0;
      while (s <= n - m) {
        const last = T[s + m - 1];
        const hlCol = letters.includes(last) ? letters.indexOf(last) : letters.length;
        frame(4, `Window at ${s}. Compare from its right end.`, s, null, {}, {}, hlCol);
        let j = m - 1;
        while (j >= 0) {
          if (T[s + j] === P[j]) {
            frame(5, `text[${s + j}] = "${T[s + j]}" equals pattern[${j}]. Keep moving left.`, s, j, { [s + j]: 'compare' }, { [j]: 'compare' }, hlCol);
            j--;
          } else {
            frame(5, `text[${s + j}] = "${T[s + j]}" differs from pattern[${j}] = "${P[j]}". Stop comparing.`, s, j, { [s + j]: 'miss' }, { [j]: 'miss' }, hlCol);
            break;
          }
        }
        if (j < 0) {
          out.push(s);
          const span = {};
          for (let k = s; k < s + m; k++) span[k] = 'found';
          frame(6, `All ${m} characters match: report a match at ${s}.`, s, null, span, {}, hlCol);
        }
        const jump = shiftOf(last);
        frame(7, `The window's last character is "${last}", so jump by shift = ${jump}${jump === m ? ' (the full length: no earlier letter of the pattern matches it)' : ''}.`, s, null, { [s + m - 1]: 'active' }, {}, hlCol);
        s += jump;
      }
      frame(8, `Done. Matches start at: ${out.join(', ') || 'nowhere'}.`);
      return { frames, result: out };
    },
    gen(r) { return { text: word(r, Math.floor(r() * 15), 'ab'), pattern: word(r, 1 + Math.floor(r() * 4), 'ab') }; },
    tests: [
      { input: { text: 'HERE IS A SIMPLE EXAMPLE', pattern: 'EXAMPLE' }, expect: [17] },
      { input: { text: 'ABABABAB', pattern: 'BAB' }, expect: [1, 3, 5] },
      { input: { text: 'ABCAB', pattern: 'A' }, expect: [0, 3] },
      { input: { text: 'AAA', pattern: 'AAAA' }, expect: [] },
      { input: { text: 'ABC', pattern: '' }, expect: [] },
    ],
  });

  /* ---------- Z-algorithm ---------- */
  A.add({
    id: 'z-algorithm', name: 'Z-algorithm', domain: 'dsa', skill: 'dsa.hashing', view: 'array', family: 'String matching',
    summary: 'Join the pattern, one separator that matches nothing, and the text into one row S. For every position i, z[i] is the length of the longest stretch from i that equals the start of S. Keep the box [l, r), the rightmost stretch already known to match the start of S, and reuse its values, so each character is compared only a few times. A text position is a match when its z equals the pattern length.',
    complexity: [['Time', 'O(n + m), always'], ['Extra space', 'O(n + m) for S and z'], ['Finds', 'every match, including overlapping ones']],
    code: [
      'if the pattern is empty or longer than the text: report nothing; stop',
      'S = pattern, separator, text (the separator equals nothing); z[0] = 0; l = 0; r = 0',
      'for i from 1 to len(S) - 1:',
      '  z[i] = min(r - i, z[i - l]) if i < r, else 0',
      '  while i + z[i] < len(S) and S[z[i]] == S[i + z[i]]: z[i] = z[i] + 1',
      '  if i + z[i] > r: l = i; r = i + z[i]  (the box moves right)',
      '  if i > m and z[i] == m: report i - m - 1',
      'done: the reported starts are all the matches',
    ],
    legend: { active: 'current position i', frontier: 'known box [l, r)', found: 'full match' },
    inputs: [
      { key: 'text', label: 'Text to search', type: 'text', default: 'AABAACAADAABAABA', max: 24 },
      { key: 'pattern', label: 'Pattern', type: 'text', default: 'AABA', max: 8 },
    ],
    presets: [
      { label: 'Repeated letters', values: { text: 'AAAAAA', pattern: 'AAA' } },
      { label: 'Overlapping pattern', values: { text: 'XAXA', pattern: 'XA' } },
    ],
    run({ text, pattern }) {
      ascii(text, 'Text'); ascii(pattern, 'Pattern');
      const P = pattern.split(''), T = text.split(''), m = P.length, n = T.length;
      const frames = [], out = [];
      const S = [...P, null, ...T];   // null is the separator: it equals nothing, not even another null
      const L = S.length;
      const z = Array(L).fill(null);
      const eq = (a, b) => a !== null && a === b;
      let l = 0, r = 0;
      const show = (line, note, i, hl) => frames.push({
        line, note,
        rows: [
          { label: 'S', cells: S.map((x) => (x === null ? '|' : x)), hl: Object.assign({}, hl || {}), ptr: i == null ? { l, r } : { i, l, r } },
          { label: 'z', cells: z.slice(), hl: i == null ? {} : { [i]: 'active' }, ptr: {} },
        ],
        vars: { l, r, matches: out.slice() },
      });
      if (m === 0 || m > n) {
        show(0, m === 0 ? 'The pattern is empty, so there is nothing to find. Result: no matches.' : 'The pattern is longer than the text, so it cannot fit. Result: no matches.');
        frames.push(Object.assign({}, frames[frames.length - 1], { line: -1, note: 'Done: nothing to report.' }));
        return { frames, result: [] };
      }
      z[0] = 0;
      show(-1, 'Build S: the pattern, a separator that matches nothing, then the text. z[i] counts how many characters from position i of S match the start of S.');
      for (let i = 1; i < L; i++) {
        const inBox = i < r;
        z[i] = inBox ? Math.min(r - i, z[i - l]) : 0;
        if (inBox) show(3, `Position ${i} is inside the box [${l}, ${r}). Copy z[${i - l}] = ${z[i - l]}, capped at ${r - i}: z[${i}] = ${z[i]}.`, i, { [i]: 'active' });
        while (i + z[i] < L && eq(S[z[i]], S[i + z[i]])) z[i]++;
        show(4, `z[${i}] = ${z[i]}: S from position ${i} matches the start of S for ${z[i]} character(s).`, i);
        if (i + z[i] > r) {
          l = i; r = i + z[i];
          show(5, `The box moves right to [${l}, ${r}), the rightmost known match.`, i);
        }
        if (i > m && z[i] === m) {
          out.push(i - m - 1);
          const span = {};
          for (let k = i; k < i + m; k++) span[k] = 'found';
          show(6, `z[${i}] = ${m} equals the pattern length: a match starts at text position ${i - m - 1}.`, i, span);
        }
      }
      show(7, `Done. Matches start at: ${out.join(', ') || 'nowhere'}.`, null);
      return { frames, result: out };
    },
    gen(r) { return { text: word(r, Math.floor(r() * 13), 'ab'), pattern: word(r, 1 + Math.floor(r() * 4), 'ab') }; },
    tests: [
      { input: { text: 'AABAACAADAABAABA', pattern: 'AABA' }, expect: [0, 9, 12] },
      { input: { text: 'AAAA', pattern: 'AA' }, expect: [0, 1, 2] },
      { input: { text: 'XAXA', pattern: 'XA' }, expect: [0, 2] },
      { input: { text: 'ABC', pattern: '' }, expect: [] },
      { input: { text: 'AB', pattern: 'ABC' }, expect: [] },
    ],
  });

  /* ---------- longest palindromic substring ---------- */
  A.add({
    id: 'longest-palindrome', name: 'Longest palindromic substring (expand around centre)', domain: 'dsa', skill: 'dsa.hashing', view: 'array', family: 'String scanning',
    summary: 'A palindrome reads the same both ways, such as racecar. Every palindrome has a centre: either one letter (odd length) or the gap between two letters (even length). From each centre, grow outward while the two outer characters match, and remember the longest result. Trying all 2n - 1 centres finds the answer. It is simple and fast enough for short texts.',
    complexity: [['Time', 'O(n²): 2n - 1 centres, each expanding up to n characters'], ['Extra space', 'O(1)'], ['Ties', 'the earliest palindrome wins']],
    code: [
      'if the text is empty: result is null; stop',
      'best_start = 0; best_len = 0',
      'for c from 0 to 2n - 2 (even c is a letter, odd c is the gap after a letter):',
      '  lo = floor(c / 2); hi = lo + (c mod 2)',
      '  while lo >= 0 and hi < n and text[lo] == text[hi]: lo = lo - 1; hi = hi + 1',
      '  palindrome = text[lo + 1 .. hi - 1]; if longer than best: keep it',
      'done: best is the longest palindrome; ties keep the earlier one',
    ],
    legend: { compare: 'expanding pair', miss: 'stop: outer characters differ', done: 'best so far' },
    inputs: [{ key: 'text', label: 'Text', type: 'text', default: 'forgeeksskeegfor', max: 20 }],
    presets: [
      { label: 'Tie: the earliest longest wins', values: { text: 'abacdfgdcaba' } },
      { label: 'Even length centre', values: { text: 'abba' } },
    ],
    run({ text }) {
      ascii(text, 'Text');
      const T = text.split(''), n = T.length, frames = [];
      let bestStart = 0, bestLen = 0;
      const best = () => (bestLen ? text.slice(bestStart, bestStart + bestLen) : '');
      const show = (line, note, lo, hi, hl) => frames.push({
        line, note,
        rows: [{ label: 'Text', cells: T.slice(), hl: Object.assign({}, hl || {}), ptr: lo == null ? {} : { lo, hi } }],
        vars: { best: best() || '(none yet)', 'best length': bestLen },
      });
      if (n === 0) {
        show(0, 'The text is empty, so there is no palindrome. Result: null.');
        frames.push(Object.assign({}, frames[frames.length - 1], { line: -1, note: 'Done: there is no palindrome in an empty text.' }));
        return { frames, result: null };
      }
      show(1, 'Start with no best palindrome. Each centre will be tried in turn.');
      for (let c = 0; c <= 2 * n - 2; c++) {
        let lo = Math.floor(c / 2), hi = lo + (c % 2);
        show(3, c % 2 === 0 ? `Centre ${c}: the letter "${T[lo]}" at position ${lo}, odd length.` : `Centre ${c}: the gap between positions ${lo} and ${hi}, even length.`, lo, hi);
        while (lo >= 0 && hi < n && T[lo] === T[hi]) {
          show(4, `text[${lo}] = "${T[lo]}" equals text[${hi}] = "${T[hi]}": grow outward.`, lo, hi, { [lo]: 'compare', [hi]: 'compare' });
          lo--; hi++;
        }
        if (lo >= 0 && hi < n) {
          show(4, `text[${lo}] = "${T[lo]}" and text[${hi}] = "${T[hi]}" differ: stop growing.`, lo, hi, { [lo]: 'miss', [hi]: 'miss' });
        }
        const len = hi - lo - 1, start = lo + 1;
        if (len > bestLen) { bestLen = len; bestStart = start; }
        const hl = {};
        for (let k = bestStart; k < bestStart + bestLen; k++) hl[k] = 'done';
        show(5, len > 0 ? `This centre gives "${text.slice(start, start + len)}" (length ${len}). ${len > 0 && len === bestLen && start === bestStart ? 'It is the new best.' : 'Best is still ' + best() + '.'}` : `This centre gives no palindrome longer than the best so far.`, lo + 1, hi - 1, hl);
      }
      const hl = {};
      for (let k = bestStart; k < bestStart + bestLen; k++) hl[k] = 'final';
      show(6, `Done. The longest palindrome is "${best()}", starting at ${bestStart}.`, null, null, hl);
      return { frames, result: { start: bestStart, text: best() } };
    },
    gen(r) { return { text: word(r, Math.floor(r() * 11), 'abc') }; },
    tests: [
      { input: { text: 'forgeeksskeegfor' }, expect: { start: 3, text: 'geeksskeeg' } },
      { input: { text: 'abacdfgdcaba' }, expect: { start: 0, text: 'aba' } },
      { input: { text: 'abba' }, expect: { start: 0, text: 'abba' } },
      { input: { text: 'x' }, expect: { start: 0, text: 'x' } },
      { input: { text: '' }, expect: null },
    ],
  });

  /* ---------- trie insert and prefix search ---------- */
  A.add({
    id: 'trie', name: 'Trie insert and prefix search', domain: 'dsa', skill: 'dsa.trees', view: 'tree', family: 'Tries',
    summary: 'A trie (prefix tree) stores words one letter per node. The path from the root spells a prefix, so words that share a beginning share nodes. Insert a word by following its letters and creating missing nodes; mark the last node as a word end. To search by prefix, follow the prefix and then collect every word end below that point. Looking up one word costs time in its length, not in how many words are stored, which suits autocomplete and dictionary lookups.',
    complexity: [['Insert or search one word', 'O(L), where L is the word length'], ['Prefix listing', 'O(L + nodes below the prefix)'], ['Space', 'O(total letters) nodes']],
    code: [
      'root = an empty node (it holds no letter)',
      'for each word, from the first: cur = root',
      '  for each letter c of the word:',
      '    if cur has no child c: create one',
      '    cur = the child for c',
      '  mark cur as the end of a word (a repeat changes nothing)',
      'prefix search: cur = root; for each letter c of the prefix:',
      '  if cur has no child c: no word has this prefix; stop',
      '  cur = the child for c',
      'collect every word end at cur or below it, then sort',
      'done: count = distinct words; withPrefix = the sorted list',
    ],
    legend: { active: 'current node', write: 'new node created', done: 'word end', compare: 'walking the prefix', hit: 'word found under prefix' },
    inputs: [
      { key: 'words', label: 'Words (separated by spaces)', type: 'text', default: 'car cart cat dog do', max: 60 },
      { key: 'prefix', label: 'Prefix to search', type: 'text', default: 'ca', max: 8 },
    ],
    presets: [
      { label: 'Empty prefix lists everything', values: { words: 'tea ten to', prefix: '' } },
      { label: 'Missing prefix', values: { words: 'cat dog', prefix: 'x' } },
    ],
    run({ words, prefix }) {
      ascii(words, 'Words'); ascii(prefix, 'Prefix');
      const list = words.split(' ').filter(Boolean);
      const N = [{ ch: null, str: '', kids: [], end: false }];
      const frames = [];
      const view = (hl, count) => {
        const cnt = count == null ? N.length : count;
        return {
          root: 'n0',
          nodes: N.slice(0, cnt).map((x, i) => ({
            id: 'n' + i, label: x.ch == null ? 'root' : x.ch,
            children: x.kids.filter((k) => k < cnt).map((k) => 'n' + k),
            note: x.end ? x.str : undefined,
          })),
          hl: Object.assign({}, hl || {}),
        };
      };
      const show = (line, note, hl, count, extra) => frames.push(Object.assign({ line, note }, view(hl, count), extra || {}));
      const child = (idx, c) => N[idx].kids.find((k) => N[k].ch === c);
      show(0, 'Start with an empty root. Each word is spelled out letter by letter from the root.', { n0: 'active' }, 1);
      for (const w of list) {
        let cur = 0;
        show(1, `Insert "${w}": start at the root.`, { n0: 'active' }, N.length);
        for (const c of w) {
          let nx = child(cur, c);
          if (nx === undefined) {
            N.push({ ch: c, str: N[cur].str + c, kids: [], end: false });
            const idx = N.length - 1;
            N[cur].kids.push(idx);
            nx = idx;
            show(3, `No child "${c}" under this node, so create it.`, { ['n' + nx]: 'write', ['n' + cur]: 'active' }, N.length);
          } else {
            show(2, `The node already has a child "${c}": follow it.`, { ['n' + nx]: 'compare', ['n' + cur]: 'active' }, N.length);
          }
          cur = nx;
        }
        if (N[cur].end) {
          show(5, `"${w}" is already stored: nothing changes.`, { ['n' + cur]: 'done' }, N.length);
        } else {
          N[cur].end = true;
          show(5, `Mark the last node as the end of "${w}".`, { ['n' + cur]: 'done' }, N.length);
        }
      }
      const distinct = N.filter((x) => x.end).length;
      let cur = 0, missing = false;
      show(6, `Prefix search for "${prefix}": start at the root.`, { n0: 'active' });
      for (const c of prefix) {
        const nx = child(cur, c);
        if (nx === undefined) {
          missing = true;
          show(7, `No child "${c}" here, so no word starts with "${prefix}".`, { ['n' + cur]: 'miss' });
          break;
        }
        cur = nx;
        show(8, `Follow the child "${c}".`, { ['n' + cur]: 'compare' });
      }
      const found = [];
      if (!missing) {
        (function collect(x) {
          if (N[x].end) found.push(N[x].str);
          N[x].kids.forEach(collect);
        })(cur);
      }
      found.sort();
      const hl = {};
      if (!missing) {
        const mark = (x) => { hl['n' + x] = 'hit'; N[x].kids.forEach(mark); };
        mark(cur);
      }
      frames.push(Object.assign({ line: 9, note: `Collected ${found.length} word(s) below "${prefix}", sorted.`, side: [{ label: 'Words with this prefix', items: found.slice() }] }, view(hl)));
      frames.push(Object.assign({ line: 10, note: `Done. ${distinct} distinct word(s) stored; ${found.length} start with "${prefix}".`, side: [{ label: 'Words with this prefix', items: found.slice() }] }, view({})));
      return { frames, result: { count: distinct, withPrefix: found } };
    },
    gen(r) {
      const k = Math.floor(r() * 5), ws = [];
      for (let i = 0; i < k; i++) ws.push(word(r, 1 + Math.floor(r() * 3), 'abc'));
      return { words: ws.join(' '), prefix: word(r, Math.floor(r() * 3), 'abc') };
    },
    tests: [
      { input: { words: 'car cart cat dog do', prefix: 'ca' }, expect: { count: 5, withPrefix: ['car', 'cart', 'cat'] } },
      { input: { words: '', prefix: '' }, expect: { count: 0, withPrefix: [] } },
      { input: { words: 'a a', prefix: 'b' }, expect: { count: 1, withPrefix: [] } },
      { input: { words: 'tea ten to', prefix: '' }, expect: { count: 3, withPrefix: ['tea', 'ten', 'to'] } },
      { input: { words: 'cat dog', prefix: 'x' }, expect: { count: 2, withPrefix: [] } },
    ],
  });

  /* ---------- Aho-Corasick multi-pattern search ---------- */
  A.add({
    id: 'aho-corasick', name: 'Aho-Corasick multi-pattern search', domain: 'dsa', skill: 'dsa.hashing', view: 'tree', family: 'Multi-pattern search',
    summary: 'Search for many patterns in one pass. First build a trie of all the patterns, then add a fail link to every node: the longest proper suffix of that node\'s string (a shorter suffix) that is also a trie node. While reading the text, the current node is the longest suffix of the text read so far that is a prefix of some pattern. When the next letter does not extend it, follow fail links instead of starting over. Each text character is read once, so searching costs O(n) plus one step for each reported match, however many patterns there are.',
    complexity: [['Build', 'O(m), where m is the total pattern length'], ['Search', 'O(n + z), where z is the number of reported matches'], ['Overall', 'O(n + m + z)'], ['Space', 'O(m)']],
    code: [
      'build a trie of all patterns (each node spells a prefix)',
      'BFS from the root: a child\'s fail link is the longest proper suffix that is also a node',
      'out[node] = patterns ending there, plus out[fail[node]]',
      'state = root',
      'for each character c of the text:',
      '  while state is not root and state has no child c: state = fail[state]',
      '  if state has child c: state = that child (else stay at root)',
      '  report every pattern in out[state], starting at this position minus its length plus 1',
      'done: sort the reports by start, then by pattern',
    ],
    legend: { active: 'node being built', current: 'current state', frontier: 'fail link computed', found: 'pattern ends here', miss: 'no child: follow fail' },
    inputs: [
      { key: 'text', label: 'Text', type: 'text', default: 'ushers', max: 30 },
      { key: 'patterns', label: 'Patterns (separated by spaces)', type: 'text', default: 'he she his hers', max: 40 },
    ],
    presets: [
      { label: 'Overlapping patterns', values: { text: 'aaaa', patterns: 'a aa' } },
      { label: 'Nothing matches', values: { text: 'abc', patterns: 'd' } },
    ],
    run({ text, patterns }) {
      ascii(text, 'Text'); ascii(patterns, 'Patterns');
      const T = text.split(''), n = T.length;
      const pats = [...new Set(patterns.split(' ').filter(Boolean))];
      const N = [{ ch: null, str: '', kids: [], own: [], fail: 0, out: [] }];
      const frames = [];
      const child = (x, c) => N[x].kids.find((k) => N[k].ch === c);
      const textPanel = (i) => ({ view: 'array', title: 'Text', rows: [{ cells: T.slice(), hl: i == null ? {} : { [i]: 'active' }, ptr: i == null ? {} : { i } }] });
      const frame = (line, note, cnt, hl, i, extra) => frames.push(Object.assign({
        line, note,
        root: 'n0',
        nodes: N.slice(0, cnt == null ? N.length : cnt).map((x, k) => ({
          id: 'n' + k, label: x.ch == null ? 'root' : x.ch,
          children: x.kids.filter((y) => y < (cnt == null ? N.length : cnt)).map((y) => 'n' + y),
          note: k === 0 ? undefined : x.str,
        })),
        hl: Object.assign({}, hl || {}),
        also: [textPanel(i)],
      }, extra || {}));
      if (!pats.length) {
        frame(0, 'There are no patterns, so nothing can match. Result: no reports.', 1, {}, null);
        frame(8, 'Done. No reports.', 1, {}, null);
        frames.push(Object.assign({}, frames[frames.length - 1], { line: -1, note: 'Done: nothing to report.' }));
        return { frames, result: [] };
      }
      // 1. build the trie
      frame(0, 'Build a trie of all patterns. Start with just the root.', 1, { n0: 'active' }, null);
      for (const p of pats) {
        let cur = 0;
        for (const c of p) {
          let nx = child(cur, c);
          if (nx === undefined) {
            N.push({ ch: c, str: N[cur].str + c, kids: [], own: [], fail: 0, out: [] });
            nx = N.length - 1;
            N[cur].kids.push(nx);
          }
          cur = nx;
        }
        N[cur].own.push(p);
        frame(0, `Add the pattern "${p}" to the trie.`, N.length, { ['n' + cur]: 'active' }, null);
      }
      // 2. fail links and output lists, breadth first
      const fl = [];
      const q = [];
      N[0].kids.forEach((k) => { N[k].fail = 0; N[k].out = N[k].own.slice(); q.push(k); fl.push(`"${N[k].str}" → root`); });
      frame(1, 'Nodes one letter deep fail back to the root.', N.length, {}, null, { side: [{ label: 'Fail links', items: fl.slice() }] });
      while (q.length) {
        const u = q.shift();
        for (const v of N[u].kids) {
          const c = N[v].ch;
          let f = N[u].fail;
          while (f !== 0 && child(f, c) === undefined) f = N[f].fail;
          const cand = child(f, c);
          N[v].fail = cand === undefined ? 0 : cand;
          N[v].out = N[v].own.concat(N[N[v].fail].out);
          fl.push(`"${N[v].str}" → ${N[v].fail === 0 ? 'root' : '"' + N[N[v].fail].str + '"'}`);
          frame(1, `Fail link of "${N[v].str}": the longest proper suffix of it that is also a trie node. ${N[v].out.length ? 'Patterns ending here: ' + N[v].out.join(', ') + '.' : ''}`, N.length, { ['n' + v]: 'frontier' }, null, { side: [{ label: 'Fail links', items: fl.slice() }] });
          q.push(v);
        }
      }
      // 3. scan the text
      let st = 0;
      const reports = [];
      frame(3, 'Start the scan at the root.', N.length, { n0: 'current' }, null);
      for (let i = 0; i < n; i++) {
        const c = T[i];
        frame(4, `Read text[${i}] = "${c}".`, N.length, { ['n' + st]: 'current' }, i);
        while (st !== 0 && child(st, c) === undefined) {
          const nxt = N[st].fail;
          frame(5, `No child "${c}" under "${N[st].str}": follow the fail link to "${N[nxt].str}".`, N.length, { ['n' + st]: 'miss' }, i);
          st = nxt;
        }
        const nx = child(st, c);
        if (nx !== undefined) {
          st = nx;
          frame(6, `Move to the child "${c}", now at "${N[st].str}".`, N.length, { ['n' + st]: 'current' }, i, { side: [{ label: 'Reports so far', items: reports.map((r) => r[0] + ':' + r[1]) }] });
        } else {
          st = 0;
          frame(6, `No child "${c}" at the root: stay at the root.`, N.length, { n0: 'current' }, i, { side: [{ label: 'Reports so far', items: reports.map((r) => r[0] + ':' + r[1]) }] });
        }
        const hits = {};
        N[st].out.forEach((p) => { reports.push([i - p.length + 1, p]); });
        N[st].out.forEach((p) => { hits['n' + st] = 'found'; });
        if (N[st].out.length) {
          frame(7, `Reports ending at text[${i}]: ${N[st].out.map((p) => `"${p}" starts at ${i - p.length + 1}`).join(', ')}.`, N.length, hits, i, { side: [{ label: 'Reports so far', items: reports.map((r) => r[0] + ':' + r[1]) }] });
        }
      }
      reports.sort((a, b) => a[0] - b[0] || (a[1] < b[1] ? -1 : a[1] > b[1] ? 1 : 0));
      frame(8, `Done. ${reports.length} report(s), sorted by start and then by pattern.`, N.length, {}, null, { side: [{ label: 'Reports', items: reports.map((r) => r[0] + ':' + r[1]) }] });
      return { frames, result: reports.map((r) => [r[0], r[1]]) };
    },
    gen(r) {
      const k = 1 + Math.floor(r() * 3), ps = [];
      for (let i = 0; i < k; i++) ps.push(word(r, 1 + Math.floor(r() * 3), 'ab'));
      return { text: word(r, Math.floor(r() * 11), 'ab'), patterns: ps.join(' ') };
    },
    tests: [
      { input: { text: 'ushers', patterns: 'he she his hers' }, expect: [[1, 'she'], [2, 'he'], [2, 'hers']] },
      { input: { text: 'aaaa', patterns: 'a aa' }, expect: [[0, 'a'], [0, 'aa'], [1, 'a'], [1, 'aa'], [2, 'a'], [2, 'aa'], [3, 'a']] },
      { input: { text: 'aa', patterns: 'a a' }, expect: [[0, 'a'], [1, 'a']] },
      { input: { text: 'xyz', patterns: '' }, expect: [] },
      { input: { text: 'abc', patterns: 'd' }, expect: [] },
    ],
  });

  /* ---------- anagram check by counting ---------- */
  A.add({
    id: 'anagram-check', name: 'Anagram check by counting', domain: 'dsa', skill: 'dsa.hashing', view: 'array', family: 'Counting',
    summary: 'Two texts are anagrams when they use the same letters the same number of times. Keep 26 counters, one per letter. Add one for each letter of the first text and subtract one for each letter of the second. If every counter ends at zero, the texts are anagrams. Only the letters a to z count, letter case is ignored, and other characters are skipped. Counting avoids sorting, so it runs in linear time.',
    complexity: [['Time', 'O(n + m)'], ['Extra space', 'O(1): 26 counters'], ['Result', 'true or false']],
    code: [
      'counts = 26 zeros, one per letter a to z',
      'for each letter in the first text: counts[letter] += 1  (other characters are skipped)',
      'for each letter in the second text: counts[letter] -= 1',
      'if any count is not zero: not anagrams; stop',
      'done: every count is zero, so they are anagrams',
    ],
    legend: { active: 'first text: add', compare: 'second text: subtract', miss: 'not zero', done: 'all zero' },
    inputs: [
      { key: 'a', label: 'First text', type: 'text', default: 'Listen', max: 20 },
      { key: 'b', label: 'Second text', type: 'text', default: 'Silent', max: 20 },
    ],
    presets: [
      { label: 'Classic: dormitory and dirty room', values: { a: 'Dormitory', b: 'dirty room' } },
      { label: 'Same letters, different counts', values: { a: 'aabb', b: 'abbb' } },
    ],
    run({ a, b }) {
      ascii(a, 'First text'); ascii(b, 'Second text');
      const frames = [];
      const counts = Array(26).fill(0);
      const letters = 'abcdefghijklmnopqrstuvwxyz'.split('');
      const idxOf = (ch) => { const k = ch.toLowerCase().charCodeAt(0) - 97; return k >= 0 && k < 26 ? k : -1; };
      const show = (line, note, hl) => frames.push({
        line, note,
        rows: [
          { label: 'letter', cells: letters.slice(), hl: {}, ptr: {} },
          { label: 'count', cells: counts.slice(), hl: Object.assign({}, hl || {}), ptr: {} },
        ],
        vars: { 'first text': a, 'second text': b },
      });
      show(0, 'Start with 26 counters, all zero.');
      for (const ch of a) {
        const k = idxOf(ch);
        if (k < 0) { show(1, `"${ch}" is not a letter, so skip it.`); continue; }
        counts[k]++;
        show(1, `"${ch}" from the first text: add 1 to its counter (now ${counts[k]}).`, { [k]: 'active' });
      }
      for (const ch of b) {
        const k = idxOf(ch);
        if (k < 0) { show(2, `"${ch}" is not a letter, so skip it.`); continue; }
        counts[k]--;
        show(2, `"${ch}" from the second text: subtract 1 from its counter (now ${counts[k]}).`, { [k]: 'compare' });
      }
      const bad = counts.findIndex((x) => x !== 0);
      if (bad >= 0) {
        show(3, `The counter for "${letters[bad]}" is ${counts[bad]}, not zero. So the texts are not anagrams.`, { [bad]: 'miss' });
        show(4, 'Done. Result: false.');
        return { frames, result: false };
      }
      show(3, 'Every counter is zero.');
      show(4, 'Done. The texts are anagrams. Result: true.');
      return { frames, result: true };
    },
    gen(r) {
      const a = word(r, Math.floor(r() * 7), 'abc');
      let b;
      if (r() < 0.5) {
        const arr = a.split('');
        for (let i = arr.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [arr[i], arr[j]] = [arr[j], arr[i]]; }
        b = arr.join('');
      } else {
        b = word(r, Math.floor(r() * 7), 'abc');
      }
      return { a, b };
    },
    tests: [
      { input: { a: 'Listen', b: 'Silent' }, expect: true },
      { input: { a: 'Dormitory', b: 'dirty room' }, expect: true },
      { input: { a: '', b: '' }, expect: true },
      { input: { a: 'abc', b: 'abd' }, expect: false },
      { input: { a: 'aab', b: 'abb' }, expect: false },
    ],
  });

  /* ---------- suffix array (naive sort) ---------- */
  A.add({
    id: 'suffix-array', name: 'Suffix array (naive sort)', domain: 'dsa', skill: 'dsa.hashing', view: 'table', family: 'Text indexes',
    summary: 'A suffix is the tail of a text from some position to the end. A suffix array lists the starting positions of all suffixes in alphabetical order. Once you have it, you can locate any pattern by binary search, and it is the base of many full-text indexes. This version sorts the starts with insertion sort, comparing whole suffixes. It is slow for long texts, but each step is easy to see.',
    complexity: [['Time, naive sort', 'O(n³) worst: insertion sort makes up to about n²/2 comparisons, and each compares up to n characters'], ['Extra space', 'O(n)'], ['Ties', 'none: suffixes have different lengths']],
    code: [
      'suffix i is the text from position i to the end',
      'sa = [0, 1, ..., n - 1]  (starts, not yet sorted)',
      'for k from 1 to n - 1:',
      '  j = k; while j > 0 and suffix(sa[j - 1]) > suffix(sa[j]): swap sa[j - 1], sa[j]; j = j - 1',
      'done: sa lists the start of each suffix in sorted order',
    ],
    legend: { compare: 'being compared', swap: 'swapped', active: 'inserted element' },
    inputs: [{ key: 'text', label: 'Text', type: 'text', default: 'banana', max: 16 }],
    presets: [
      { label: 'Classic: banana', values: {} },
      { label: 'One letter repeated', values: { text: 'aaaa' } },
    ],
    run({ text }) {
      ascii(text, 'Text');
      const n = text.length, frames = [];
      const sa = Array.from({ length: n }, (_, i) => i);
      const suffix = (i) => text.slice(i);
      const rows = () => sa.map((s, slot) => [slot, s, suffix(s)]);
      const show = (line, note, hl) => frames.push({ line, note, view: 'table', cols: ['Slot', 'Start', 'Suffix'], rows: rows(), hl: Object.assign({}, hl || {}) });
      const rowHl = (slot, kind) => { const o = {}; for (let c = 0; c < 3; c++) o[slot + ',' + c] = kind; return o; };
      show(0, n ? 'Each suffix runs from its start to the end of the text. Here the starts are in their original order.' : 'The text is empty, so there are no suffixes. Result: [].');
      for (let k = 1; k < n; k++) {
        let j = k;
        show(2, `Insert the entry at slot ${k} into the sorted part before it.`, rowHl(k, 'active'));
        while (j > 0) {
          const a = sa[j - 1], b = sa[j];
          const bigger = suffix(a) > suffix(b);
          const hl = Object.assign({}, rowHl(j - 1, 'compare'), rowHl(j, 'compare'));
          show(3, `Compare "${suffix(a)}" (start ${a}) with "${suffix(b)}" (start ${b}). ${bigger ? 'The left one is larger, so swap them.' : 'They are in order.'}`, hl);
          if (!bigger) break;
          [sa[j - 1], sa[j]] = [sa[j], sa[j - 1]];
          j--;
        }
      }
      show(4, n ? `Done. Suffix order by start: ${sa.join(', ')}.` : 'Done. Result: [].');
      return { frames, result: sa.slice() };
    },
    gen(r) { return { text: word(r, Math.floor(r() * 9), 'ab') }; },
    tests: [
      { input: { text: 'banana' }, expect: [5, 3, 1, 0, 4, 2] },
      { input: { text: '' }, expect: [] },
      { input: { text: 'a' }, expect: [0] },
      { input: { text: 'aa' }, expect: [1, 0] },
      { input: { text: 'aaaa' }, expect: [3, 2, 1, 0] },
    ],
  });

})();


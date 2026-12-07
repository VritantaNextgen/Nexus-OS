/* Algorithm Lab, group "gaps-netdb": processor arithmetic, addressing, transport, routing,
   physical layer and database theory. Contract: docs/ALGO_BRIEF.md. Conventions: docs/algo_specs/gaps-netdb.md. */
(function () {
  'use strict';
  const A = (typeof window !== 'undefined' ? window : globalThis).NXALGO;
  const { H } = A;

  /* ---------- shared helpers ---------- */
  const R2 = (x) => Math.round(x * 100) / 100;
  // a table frame: cols, rows (copied), hl keyed "row,col"
  const T = (cols, rows, hl) => ({ view: 'table', cols, rows: rows.map((r) => r.slice()), hl: Object.assign({}, hl || {}) });
  const sortS = (set) => [...set].sort().join('');

  /* ---------- 1. multi-level cache AMAT ---------- */
  A.add({
    id: 'amat-multilevel', name: 'Multi-level cache average memory access time', domain: 'net', skill: 'net.cpu', view: 'table', family: 'Memory hierarchy',
    summary: 'Average memory access time (AMAT) for a stack of caches. Each level is only asked when the level above it misses, so a miss at level 1 costs the time of level 2, and so on down to main memory. Work from the bottom up: the time seen from level k is its hit time plus its local miss rate times the time seen from level k+1. The answer is the time seen from the top level. Local miss rate means misses at that level divided by the accesses that reached it, not by all CPU accesses. The lab tries the levels in order and leaves out writes and overlapping misses.',
    complexity: [['Time', 'O(number of levels)'], ['Space', 'O(number of levels)']],
    code: ['T(memory) = main memory time', 'for level k from the last cache up to L1:', '  T(k) = hit time(k) + local miss rate(k) × T(k+1)', 'done: AMAT = T(L1)'],
    inputs: [
      { key: 'hit', label: 'Hit time per cache level, cycles (L1, L2, …)', type: 'numbers', default: '1 4 12', min: 1, max: 4, lo: 1, hi: 500, int: true },
      { key: 'miss', label: 'Local miss rate per level, % (same order)', type: 'numbers', default: '5 20 50', min: 1, max: 4, lo: 0, hi: 100, int: true },
      { key: 'mem', label: 'Main memory time, cycles', type: 'int', default: '100', lo: 1, hi: 1000 },
    ],
    presets: [
      { label: 'Three levels (default)', values: {} },
      { label: 'Perfect L1 (no misses there)', values: { miss: '0 20 50' } },
      { label: 'Every level always misses', values: { hit: '1 4', miss: '100 100' } },
    ],
    run({ hit, miss, mem }) {
      if (hit.length !== miss.length) throw new Error('Give one miss rate for each hit time.');
      const n = hit.length, Tm = new Array(n + 1).fill(null), done = new Array(n).fill(false), frames = [];
      Tm[n] = mem;
      const rowsNow = () => {
        const out = [];
        for (let k = 0; k < n; k++) out.push([`L${k + 1}`, hit[k], miss[k], done[k] ? R2(Tm[k]) : '—']);
        out.push(['Memory', '—', '—', mem]);
        return out;
      };
      const frame = (line, note, hl) => frames.push(Object.assign({ line, note }, T(['Level', 'Hit time', 'Local miss %', 'Time from here'], rowsNow(), hl)));
      frame(0, `Start at main memory: it always answers, and it takes ${mem} cycles.`, { [`${n},3`]: 'final' });
      for (let k = n - 1; k >= 0; k--) {
        Tm[k] = hit[k] + (miss[k] * Tm[k + 1]) / 100;
        done[k] = true;
        frame(2, `L${k + 1}: ${hit[k]} + ${miss[k]}% of ${R2(Tm[k + 1])} = ${R2(Tm[k])} cycles. Only the misses pay for the level below.`, { [`${k},3`]: 'active' });
      }
      frame(3, `AMAT = ${R2(Tm[0])} cycles. This is the time an average access takes.`, { [`0,3`]: 'final' });
      const levelTimes = [];
      for (let k = 0; k < n; k++) levelTimes.push(R2(Tm[k]));
      return { frames, result: { amat: R2(Tm[0]), levelTimes } };
    },
    gen(r) { const n = 1 + Math.floor(r() * 4); return { hit: H.ints(r, n, 1, 20), miss: H.ints(r, n, 0, 100), mem: H.ints(r, 1, 50, 300)[0] }; },
    tests: [
      { input: { hit: [1, 4, 12], miss: [5, 20, 50], mem: 100 }, expect: { amat: 1.82, levelTimes: [1.82, 16.4, 62] } },
      { input: { hit: [2], miss: [0], mem: 50 }, expect: { amat: 2, levelTimes: [2] } },
      { input: { hit: [1, 4], miss: [100, 100], mem: 100 }, expect: { amat: 105, levelTimes: [105, 104] } },
      { input: { hit: [3], miss: [50], mem: 200 }, expect: { amat: 103, levelTimes: [103] } },
    ],
  });

  /* ---------- 2. carry-lookahead adder ---------- */
  A.add({
    id: 'carry-lookahead', name: 'Carry-lookahead adder (generate and propagate)', domain: 'net', skill: 'net.cpu', view: 'table', family: 'Adders',
    summary: 'Add two 4-bit numbers and a carry-in, but find every carry directly instead of waiting for it to ripple from bit to bit. Each bit gives two signals. Generate (g) says the bit makes a carry by itself: both inputs are 1. Propagate (p) says a carry passes through the bit: exactly one input is 1. Each carry is then an OR of ANDs of these signals, so all carries can be computed at the same time. The sum bit is p XOR the carry into that bit.',
    complexity: [['Gate delay (idealised)', 'a small fixed number of gate levels for one 4-bit block (each carry is one AND-OR expression); wider adders chain such blocks'], ['Space', 'O(n²) product terms for an n-bit block']],
    code: ['for each bit i: g_i = a_i AND b_i; p_i = a_i XOR b_i', 'c1 = g0 OR (p0 AND cin)', 'c2 = g1 OR (p1 AND g0) OR (p1 AND p0 AND cin)', 'c3 = g2 OR (p2 AND g1) OR (p2 AND p1 AND g0) OR (p2 AND p1 AND p0 AND cin)', 'c4 = g3 OR (p3 AND g2) OR (p3 AND p2 AND g1) OR (p3 AND p2 AND p1 AND g0) OR (p3 AND p2 AND p1 AND p0 AND cin)', 'sum bit i = p_i XOR c_i (c0 = cin)', 'done: sum and carry out c4'],
    inputs: [
      { key: 'a', label: 'First number a (0 to 15)', type: 'int', default: '11', lo: 0, hi: 15 },
      { key: 'b', label: 'Second number b (0 to 15)', type: 'int', default: '6', lo: 0, hi: 15 },
      { key: 'cin', label: 'Carry in (0 or 1)', type: 'int', default: '1', lo: 0, hi: 1 },
    ],
    presets: [
      { label: 'Carry ripples through all bits', values: { a: '15', b: '1', cin: '0' } },
      { label: 'Carry out of the top bit', values: { a: '15', b: '15', cin: '1' } },
      { label: 'No carries at all', values: { a: '5', b: '2', cin: '0' } },
    ],
    run({ a, b, cin }) {
      const ab = [0, 1, 2, 3].map((i) => (a >> i) & 1), bb = [0, 1, 2, 3].map((i) => (b >> i) & 1);
      const g = ab.map((x, i) => x & bb[i]), p = ab.map((x, i) => x ^ bb[i]);
      const cols = ['Bit', 'a', 'b', 'g = a AND b', 'p = a XOR b', 'Carry in', 'Sum bit'];
      const cells = () => [0, 1, 2, 3].map((i) => [i, ab[i], bb[i], '·', '·', '·', '·']);
      const rows = cells(), frames = [];
      const frame = (line, note, hl) => frames.push(Object.assign({ line, note }, T(cols, rows, hl)));
      frame(-1, `Add ${a} + ${b} + carry ${cin}. First find g and p for each bit, which needs only that bit.`, {});
      for (let i = 0; i < 4; i++) {
        rows[i][3] = g[i]; rows[i][4] = p[i];
        frame(0, `Bit ${i}: a = ${ab[i]}, b = ${bb[i]}, so g = ${g[i]} and p = ${p[i]}.`, { [`${i},3`]: 'compare', [`${i},4`]: 'compare' });
      }
      const c = [0, 0, 0, 0, 0];
      c[0] = cin;
      c[1] = g[0] | (p[0] & cin);
      c[2] = g[1] | (p[1] & g[0]) | (p[1] & p[0] & cin);
      c[3] = g[2] | (p[2] & g[1]) | (p[2] & p[1] & g[0]) | (p[2] & p[1] & p[0] & cin);
      c[4] = g[3] | (p[3] & g[2]) | (p[3] & p[2] & g[1]) | (p[3] & p[2] & p[1] & g[0]) | (p[3] & p[2] & p[1] & p[0] & cin);
      for (let i = 0; i < 4; i++) {
        rows[i][5] = c[i];
        const why = i === 0 ? `the carry in, cin = ${cin}` : `g${i} and p${i}, plus the lower g, p and cin terms, all at once`;
        frame(i + 1 < 4 ? 1 + i : 4, `Carry into bit ${i + 1} (c${i + 1}) = ${c[i + 1]}, found from ${why}.`, { [`${i},5`]: 'active' });
      }
      const sum = [];
      for (let i = 0; i < 4; i++) {
        const s = p[i] ^ c[i];
        sum.push(s);
        rows[i][6] = s;
        frame(5, `Sum bit ${i} = p${i} XOR c${i} = ${p[i]} XOR ${c[i]} = ${s}.`, { [`${i},6`]: 'write' });
      }
      const value = sum[0] + 2 * sum[1] + 4 * sum[2] + 8 * sum[3];
      frame(6, `Sum = ${value} and carry out = ${c[4]}. Check: ${a} + ${b} + ${cin} = ${a + b + cin}.`, { [`0,6`]: 'final' });
      return { frames, result: { sum: value, carries: [c[1], c[2], c[3], c[4]], generate: g, propagate: p } };
    },
    gen(r) { return { a: H.ints(r, 1, 0, 15)[0], b: H.ints(r, 1, 0, 15)[0], cin: H.ints(r, 1, 0, 1)[0] }; },
    tests: [
      { input: { a: 11, b: 6, cin: 1 }, expect: { sum: 2, carries: [1, 1, 1, 1], generate: [0, 1, 0, 0], propagate: [1, 0, 1, 1] } },
      { input: { a: 15, b: 1, cin: 0 }, expect: { sum: 0, carries: [1, 1, 1, 1], generate: [1, 0, 0, 0], propagate: [0, 1, 1, 1] } },
      { input: { a: 0, b: 0, cin: 0 }, expect: { sum: 0, carries: [0, 0, 0, 0], generate: [0, 0, 0, 0], propagate: [0, 0, 0, 0] } },
      { input: { a: 5, b: 2, cin: 0 }, expect: { sum: 7, carries: [0, 0, 0, 0], generate: [0, 0, 0, 0], propagate: [1, 1, 1, 0] } },
    ],
  });

  /* ---------- 3. non-restoring division ---------- */
  A.add({
    id: 'nonrestoring-division', name: 'Non-restoring division', domain: 'net', skill: 'net.cpu', view: 'table', family: 'Arithmetic units',
    summary: 'Divide a 4-bit dividend by a divisor using a remainder register A and a quotient register Q. Each step shifts A and Q left as one unit, then adds or subtracts the divisor depending on the sign of A. Unlike restoring division, the wrong-sign result is never undone: the next step simply adds the divisor instead of subtracting it. The quotient bit is 1 when A is non-negative after the step. A single correction at the end makes a negative remainder non-negative.',
    complexity: [['Steps', 'one per quotient bit: 4 here'], ['Space', 'O(1) registers']],
    code: ['A = 0; Q = dividend; M = divisor', 'repeat 4 times:', '  shift A:Q left one bit (top bit of Q enters A)', '  if A ≥ 0: A = A − M (sub) else A = A + M (add)', '  if A ≥ 0: lowest bit of Q = 1 else 0', 'if A < 0: A = A + M (correction)', 'done: Q is the quotient, A the remainder'],
    inputs: [
      { key: 'n', label: 'Dividend (0 to 15)', type: 'int', default: '7', lo: 0, hi: 15 },
      { key: 'd', label: 'Divisor (1 to 15)', type: 'int', default: '2', lo: 1, hi: 15 },
    ],
    presets: [
      { label: '7 ÷ 2 (default)', values: {} },
      { label: '15 ÷ 1 (all quotient bits 1)', values: { n: '15', d: '1' } },
      { label: '3 ÷ 5 (divisor is larger)', values: { n: '3', d: '5' } },
    ],
    run({ n, d }) {
      const bits = (x) => x.toString(2).padStart(4, '0');
      const rows = [], frames = [];
      let A = 0, Q = n, ops = '';
      const cols = ['Step', 'A after shift', 'Action', 'A after action', 'Q (bits)'];
      const frame = (line, note, hl) => frames.push(Object.assign({ line, note }, T(cols, rows, hl)));
      frame(0, `Start: A = 0, Q = ${n} (${bits(n)}), M = ${d}. Quotient bits will fill Q from the right.`, {});
      for (let i = 1; i <= 4; i++) {
        const top = (Q >> 3) & 1;
        Q = (Q << 1) & 15;
        A = 2 * A + top;
        const row = [i, A, '', '', bits(Q)];
        rows.push(row);
        frame(2, `Shift A:Q left. The top bit of Q (${top}) enters A, so A = ${A}.`, { [`${i - 1},1`]: 'active' });
        let act;
        if (A >= 0) { A = A - d; act = '-'; } else { A = A + d; act = '+'; }
        ops += act;
        row[2] = act === '-' ? `subtract ${d}` : `add ${d}`;
        row[3] = A;
        frame(3, `A was ${act === '-' ? 'non-negative, so subtract' : 'negative, so add'} ${d}. Now A = ${A}.`, { [`${i - 1},2`]: 'write' });
        if (A >= 0) { Q = Q | 1; }
        row[4] = bits(Q);
        frame(4, A >= 0 ? `A ≥ 0, so this quotient bit is 1.` : `A < 0, so this quotient bit is 0.`, { [`${i - 1},4`]: A >= 0 ? 'done' : 'miss' });
      }
      if (A < 0) {
        A = A + d;
        ops += 'c';
        rows.push(['fix', A, 'correct: add ' + d, A, bits(Q)]);
        frame(5, `A is still negative, so add ${d} once more. Remainder = ${A}.`, { [`${rows.length - 1},3`]: 'final' });
      }
      frame(6, `Quotient ${Q}, remainder ${A}. Check: ${n} = ${Q} × ${d} + ${A}.`, { [`0,4`]: 'final' });
      return { frames, result: { quotient: Q, remainder: A, steps: ops } };
    },
    gen(r) { return { n: H.ints(r, 1, 0, 15)[0], d: H.ints(r, 1, 1, 15)[0] }; },
    tests: [
      { input: { n: 7, d: 2 }, expect: { quotient: 3, remainder: 1, steps: '-++-' } },
      { input: { n: 15, d: 1 }, expect: { quotient: 15, remainder: 0, steps: '----' } },
      { input: { n: 3, d: 5 }, expect: { quotient: 0, remainder: 3, steps: '-+++c' } },
      { input: { n: 0, d: 3 }, expect: { quotient: 0, remainder: 0, steps: '-+++c' } },
    ],
  });

  /* ---------- 4. floating-point addition (3-digit decimal) ---------- */
  const roundDiv10 = (x, k) => {
    const p = Math.pow(10, k), q = Math.floor(x / p), r = x - q * p;
    return 2 * r >= p ? q + 1 : q;
  };
  A.add({
    id: 'float-add', name: 'Floating-point addition: align, add, normalise', domain: 'net', skill: 'net.cpu', view: 'table', family: 'Floating point',
    summary: 'Add two floating-point numbers in a toy format with three significant decimal digits. A number is mantissa × 10^exponent with a mantissa from 100 to 999. Before adding, shift the smaller number right so both use the same exponent, which can throw away low digits. After adding, the sum may have four digits, so shift it right once more and raise the exponent. Each shift rounds half up. A real FPU does these same steps in binary and usually rounds to nearest, ties to even; this toy uses decimal and round-half-up so it is easy to check by hand.',
    complexity: [['Time', 'O(number of digits)'], ['Space', 'O(1)']],
    code: ['big = operand with the larger exponent (ties: first operand)', 'd = difference of exponents', 'align: small mantissa = round(small / 10^d), half up', 'sum = big mantissa + aligned mantissa; exponent = big exponent', 'while sum ≥ 1000: sum = round(sum / 10), exponent + 1', 'done: sum × 10^exponent'],
    inputs: [
      { key: 'a', label: 'Mantissa a (100 to 999)', type: 'int', default: '123', lo: 100, hi: 999 },
      { key: 'ea', label: 'Exponent of a (−3 to 3)', type: 'int', default: '0', lo: -3, hi: 3 },
      { key: 'b', label: 'Mantissa b (100 to 999)', type: 'int', default: '456', lo: 100, hi: 999 },
      { key: 'eb', label: 'Exponent of b (−3 to 3)', type: 'int', default: '-1', lo: -3, hi: 3 },
    ],
    presets: [
      { label: '123 + 4.56 (default)', values: {} },
      { label: 'Overflow: 999 + 999', values: { a: '999', ea: '0', b: '999', eb: '0' } },
      { label: 'Tiny operand is lost', values: { a: '500', ea: '3', b: '999', eb: '0' } },
    ],
    run({ a, ea, b, eb }) {
      const bigIsA = ea >= eb;
      const M = bigIsA ? a : b, E = bigIsA ? ea : eb, sm = bigIsA ? b : a, es = bigIsA ? eb : ea;
      const d = E - es;
      const rows = [['a', a, ea], ['b', b, eb]], frames = [];
      const cols = ['Operand', 'Mantissa', 'Exponent'];
      const frame = (line, note, hl) => frames.push(Object.assign({ line, note }, T(cols, rows, hl)));
      frame(-1, `Write each number as mantissa × 10^exponent. Here a = ${a} × 10^${ea} and b = ${b} × 10^${eb}.`, {});
      frame(0, `The larger exponent is ${E}, so that operand stays. The other mantissa must move right by ${d} digit(s).`, { '0,2': 'compare', '1,2': 'compare' });
      const ms = roundDiv10(sm, d);
      rows.push(['aligned', ms, E]);
      frame(2, `${sm} shifted right by ${d} digit(s), rounded half up, is ${ms}.`, { '2,1': 'write' });
      let s = M + ms, e = E, k = 0;
      rows.push(['sum', s, e]);
      frame(3, `Add the mantissas: ${M} + ${ms} = ${s}, with exponent ${e}.`, { '3,1': 'write' });
      while (s >= 1000) {
        s = roundDiv10(s, 1); e += 1; k += 1;
        rows.push(['normalised', s, e]);
        frame(4, `Four digits is too many: divide by 10 with rounding, giving ${s}, and raise the exponent to ${e}.`, { [`${rows.length - 1},1`]: 'active' });
      }
      frame(5, `Result: ${s} × 10^${e}.`, { [`${rows.length - 1},1`]: 'final' });
      return { frames, result: { mantissa: s, exponent: e, alignShift: d, normShift: k } };
    },
    gen(r) { return { a: H.ints(r, 1, 100, 999)[0], ea: H.ints(r, 1, -3, 3)[0], b: H.ints(r, 1, 100, 999)[0], eb: H.ints(r, 1, -3, 3)[0] }; },
    tests: [
      { input: { a: 123, ea: 0, b: 456, eb: -1 }, expect: { mantissa: 169, exponent: 0, alignShift: 1, normShift: 0 } },
      { input: { a: 999, ea: 0, b: 999, eb: 0 }, expect: { mantissa: 200, exponent: 1, alignShift: 0, normShift: 1 } },
      { input: { a: 500, ea: 3, b: 999, eb: 0 }, expect: { mantissa: 501, exponent: 3, alignShift: 3, normShift: 0 } },
      { input: { a: 100, ea: -3, b: 100, eb: -3 }, expect: { mantissa: 200, exponent: -3, alignShift: 0, normShift: 0 } },
      { input: { a: 100, ea: 3, b: 999, eb: -3 }, expect: { mantissa: 100, exponent: 3, alignShift: 6, normShift: 0 } },
    ],
  });

  /* ---------- 5. IPv4 fragmentation ---------- */
  A.add({
    id: 'ipv4-fragmentation', name: 'IPv4 fragmentation and reassembly', domain: 'net', skill: 'net.addressing', view: 'table', family: 'IP',
    summary: 'Split an IPv4 datagram (a packet) that is larger than the link MTU (the largest packet the link carries) into fragments. Every fragment repeats the 20-byte header, so each one can carry at most MTU minus 20 bytes of data, rounded down to a multiple of 8, because the offset field counts in units of 8 bytes. The offset of each fragment says where its data starts in the original payload. Every fragment except the last sets the More Fragments (MF) flag, so the receiver knows when reassembly is complete. RFC 791 requires every host to accept datagrams of up to 576 bytes, so the default uses a 576-byte MTU. The lab assumes a 20-byte header with no options.',
    complexity: [['Time', 'O(number of fragments)'], ['Space', 'O(number of fragments)']],
    code: ['payload = total length − 20', 'per = floor((MTU − 20) / 8) × 8', 'offset = 0 (in bytes)', 'while payload left > 0:', '  data = min(per, payload left); MF = 1 if more payload remains, else 0', '  emit fragment (offset ÷ 8, data, MF); offset += data', 'done: the fragments reassemble to the original payload'],
    inputs: [
      { key: 'total', label: 'Total datagram length, bytes (21 to 4000)', type: 'int', default: '4000', lo: 21, hi: 4000 },
      { key: 'mtu', label: 'Link MTU, bytes (28 to 1500)', type: 'int', default: '576', lo: 28, hi: 1500 },
    ],
    presets: [
      { label: 'Default: 4000 bytes over a 576-byte MTU', values: {} },
      { label: 'Ethernet MTU of 1500: 4000 bytes, 3 fragments', values: { mtu: '1500' } },
      { label: 'Fits in one fragment: 500 bytes over 576', values: { total: '500' } },
      { label: 'Tiny MTU of 28', values: { total: '100', mtu: '28' } },
    ],
    run({ total, mtu }) {
      const payload = total - 20, per = Math.floor((mtu - 20) / 8) * 8;
      const cols = ['Fragment', 'Offset (× 8 bytes)', 'Data bytes', 'MF flag', 'Fragment length'];
      const rows = [], frames = [], out = [];
      frames.push(Object.assign({ line: 0, note: `Payload = ${total} − 20 = ${payload} bytes. Each fragment may carry ${per} bytes of data: (${mtu} − 20) = ${mtu - 20}, rounded down to a multiple of 8.` }, T(cols, rows, {})));
      let off = 0, left = payload, i = 0;
      while (left > 0) {
        const take = Math.min(per, left), mf = left > take ? 1 : 0;
        i++;
        const frag = { offset: off / 8, data: take, mf };
        out.push(frag);
        rows.push([i, frag.offset, take, mf, take + 20]);
        frames.push(Object.assign({ line: 4, note: `Fragment ${i}: data bytes ${off}–${off + take - 1} of the payload, offset ${frag.offset} in 8-byte units, MF = ${mf}.` }, T(cols, rows, { [`${i - 1},3`]: mf ? 'active' : 'final' })));
        off += take; left -= take;
      }
      frames.push(Object.assign({ line: 6, note: `${out.length} fragment(s). The receiver puts each one back at its offset and stops when the last one (MF = 0) arrives.` }, T(cols, rows, {})));
      return { frames, result: { count: out.length, fragments: out } };
    },
    gen(r) { return { total: H.ints(r, 1, 21, 300)[0], mtu: H.ints(r, 1, 28, 200)[0] }; },
    tests: [
      { input: { total: 4000, mtu: 1500 }, expect: { count: 3, fragments: [{ offset: 0, data: 1480, mf: 1 }, { offset: 185, data: 1480, mf: 1 }, { offset: 370, data: 1020, mf: 0 }] } },
      { input: { total: 21, mtu: 28 }, expect: { count: 1, fragments: [{ offset: 0, data: 1, mf: 0 }] } },
      { input: { total: 1500, mtu: 1500 }, expect: { count: 1, fragments: [{ offset: 0, data: 1480, mf: 0 }] } },
      { input: { total: 100, mtu: 28 }, expect: { count: 10, fragments: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((o) => ({ offset: o, data: 8, mf: o < 9 ? 1 : 0 })) } },
    ],
  });

  /* ---------- 6. TCP retransmission timeout (RFC 6298) ---------- */
  A.add({
    id: 'tcp-rto', name: 'RTT estimation and retransmission timeout', domain: 'net', skill: 'net.transport', view: 'table', family: 'TCP timers',
    summary: 'TCP measures round-trip times (RTT, the time from sending a segment to its acknowledgement) and keeps two smoothed values: SRTT, the smoothed RTT, and RTTVAR, the smoothed variation. The first sample sets SRTT to the sample and RTTVAR to half of it. Later samples move both by a fraction (1/8 for SRTT, 1/4 for RTTVAR). The retransmission timeout (RTO) is SRTT plus four times RTTVAR, so a jumpy link gets a longer timeout. This follows RFC 6298 with the clock granularity taken as zero. The RFC recommends a one-second minimum on the RTO (section 2.4, a SHOULD), which this lab applies; some real stacks use a smaller minimum.',
    complexity: [['Time', 'O(samples)'], ['Space', 'O(1)']],
    code: ['before any sample: RTO = 1000 ms', 'first sample R: SRTT = R; RTTVAR = R / 2', 'later sample R: RTTVAR = 0.75 × RTTVAR + 0.25 × |SRTT − R|; SRTT = 0.875 × SRTT + 0.125 × R', 'RTO = SRTT + 4 × RTTVAR; if RTO < 1000 then RTO = 1000', 'done: RTO is the timeout for the next segment'],
    inputs: [
      { key: 'rtt', label: 'RTT samples in ms, in order', type: 'numbers', default: '800 1000 900 1200 700 1100 950 1000', min: 0, max: 10, lo: 1, hi: 2000, int: true },
    ],
    presets: [
      { label: 'Eight samples, a jumpy link (default)', values: {} },
      { label: 'Two samples: the first sets SRTT', values: { rtt: '800 1000' } },
      { label: 'Steady link', values: { rtt: '500 500 500' } },
      { label: 'Fast link: the 1 s minimum applies', values: { rtt: '40 42 38' } },
    ],
    run({ rtt }) {
      const cols = ['Sample', 'R (ms)', 'RTTVAR', 'SRTT', 'RTO'];
      const rows = [], frames = [], history = [];
      let srtt = null, rttvar = null, rto = 1000;
      frames.push(Object.assign({ line: 0, note: 'Before any sample, RTO is 1 second (1000 ms).' }, T(cols, rows, {})));
      rtt.forEach((R, i) => {
        let note;
        if (srtt === null) {
          srtt = R; rttvar = R / 2;
          note = `First sample ${R} ms: SRTT = ${R} and RTTVAR = ${R} / 2 = ${rttvar}.`;
          rows.push([i + 1, R, rttvar, srtt, '']);
        } else {
          const dev = Math.abs(srtt - R);
          rttvar = 0.75 * rttvar + 0.25 * dev;
          srtt = 0.875 * srtt + 0.125 * R;
          note = `Sample ${R} ms: RTTVAR = 0.75 × old RTTVAR + 0.25 × |old SRTT − R| = ${R2(rttvar)}; SRTT = ${R2(srtt)}.`;
          rows.push([i + 1, R, R2(rttvar), R2(srtt), '']);
        }
        rto = srtt + 4 * rttvar;
        note += ` RTO = SRTT + 4 × RTTVAR = ${R2(rto)}`;
        if (rto < 1000) { rto = 1000; note += ', raised to the 1000 ms minimum.'; } else note += '.';
        rows[rows.length - 1][4] = R2(rto);
        history.push(R2(rto));
        frames.push(Object.assign({ line: i === 0 ? 1 : 2, note }, T(cols, rows, { [`${i},4`]: 'final' })));
      });
      frames.push(Object.assign({ line: 4, note: rtt.length ? `Final RTO: ${R2(rto)} ms.` : 'No samples: RTO stays at 1000 ms.' }, T(cols, rows, {})));
      return { frames, result: { srtt: srtt === null ? null : R2(srtt), rttvar: rttvar === null ? null : R2(rttvar), rto: R2(rto), history } };
    },
    gen(r) { return { rtt: H.ints(r, 1 + Math.floor(r() * 6), 50, 1500) }; },
    tests: [
      { input: { rtt: [800, 1000] }, expect: { srtt: 825, rttvar: 350, rto: 2225, history: [2400, 2225] } },
      { input: { rtt: [500, 500, 500] }, expect: { srtt: 500, rttvar: 140.63, rto: 1062.5, history: [1500, 1250, 1062.5] } },
      { input: { rtt: [100] }, expect: { srtt: 100, rttvar: 50, rto: 1000, history: [1000] } },
      { input: { rtt: [] }, expect: { srtt: null, rttvar: null, rto: 1000, history: [] } },
    ],
  });

  /* ---------- 7. DHCP DORA ---------- */
  A.add({
    id: 'dhcp-dora', name: 'DHCP discover, offer, request, acknowledge', domain: 'net', skill: 'net.app', view: 'table', family: 'Application protocols',
    summary: 'Walk through how a computer gets an IP address from DHCP. The client broadcasts DISCOVER (it reaches every host on the local network) because it has no address yet. Every DHCP server that hears it answers with an OFFER. The client picks one offer and broadcasts a REQUEST that names the chosen server, so the other servers know their offers were not taken and release them. The chosen server sends ACK, and the lease starts: the address is loaned to the client for a set time. The four steps are called DORA. This lab assumes every server answers the DISCOVER and leaves out timers and retries.',
    complexity: [['Messages', 'n + 3 for n servers: one DISCOVER, one OFFER per server, one REQUEST, one ACK'], ['Space', 'O(servers)']],
    code: ['client: broadcast DISCOVER', 'for each server S: S sends OFFER', 'client: choose one offer; broadcast REQUEST naming it', 'each other server: see the REQUEST for another server, release its offer', 'chosen server: send ACK', 'done: the client has a lease'],
    inputs: [
      { key: 'servers', label: 'Number of DHCP servers that answer (1 to 4)', type: 'int', default: '4', lo: 1, hi: 4 },
      { key: 'pick', label: 'Which offer the client accepts (1 up to the server count)', type: 'int', default: '2', lo: 1, hi: 4 },
    ],
    presets: [
      { label: 'Four servers, client takes S2 (default)', values: {} },
      { label: 'Single server', values: { servers: '1', pick: '1' } },
      { label: 'Four servers, client takes the last', values: { pick: '4' } },
    ],
    run({ servers, pick }) {
      if (pick > servers) throw new Error('The offer picked must be one of the servers.');
      const cols = ['#', 'From', 'Message', 'What it means'];
      const rows = [], frames = [], sequence = [], withdrawn = [];
      const frame = (line, note, hl) => frames.push(Object.assign({ line, note }, T(cols, rows, hl)));
      const send = (from, msg, meaning) => { sequence.push(msg); rows.push([rows.length + 1, from, msg, meaning]); };
      frame(0, `A new computer has no address, so it starts with DISCOVER.`, {});
      send('Client', 'DISCOVER', 'Is there a DHCP server? I need an address. Sent as a broadcast.');
      frame(0, 'DISCOVER goes out as a broadcast, so every DHCP server on the local network hears it.', { '0,2': 'active' });
      for (let s = 1; s <= servers; s++) {
        send(`S${s}`, `OFFER S${s}`, `S${s} offers an address and a lease time.`);
        frame(1, `S${s} answers with an OFFER.`, { [`${rows.length - 1},2`]: 'compare' });
      }
      const chosen = 'S' + pick;
      send('Client', `REQUEST ${chosen}`, `I accept the offer from ${chosen}. Sent as a broadcast so every server hears it.`);
      frame(2, `The client picks ${chosen} and broadcasts REQUEST naming it.`, { [`${rows.length - 1},2`]: 'write' });
      for (let s = 1; s <= servers; s++) {
        if (s === pick) continue;
        withdrawn.push(`S${s}`);
        frame(3, `S${s} sees the REQUEST names ${chosen}, so it releases its offered address.`, {});
      }
      send(chosen, `ACK ${chosen}`, `Lease confirmed. The client may use the address now.`);
      frame(4, `${chosen} sends ACK, and the lease begins.`, { [`${rows.length - 1},2`]: 'final' });
      return { frames, result: { sequence: ['DISCOVER', ...Array.from({ length: servers }, (_, i) => `OFFER S${i + 1}`), `REQUEST ${chosen}`, `ACK ${chosen}`], withdrawn, ack: chosen } };
    },
    gen(r) { const s = 1 + Math.floor(r() * 4); return { servers: s, pick: 1 + Math.floor(r() * s) }; },
    tests: [
      { input: { servers: 3, pick: 2 }, expect: { sequence: ['DISCOVER', 'OFFER S1', 'OFFER S2', 'OFFER S3', 'REQUEST S2', 'ACK S2'], withdrawn: ['S1', 'S3'], ack: 'S2' } },
      { input: { servers: 1, pick: 1 }, expect: { sequence: ['DISCOVER', 'OFFER S1', 'REQUEST S1', 'ACK S1'], withdrawn: [], ack: 'S1' } },
      { input: { servers: 2, pick: 1 }, expect: { sequence: ['DISCOVER', 'OFFER S1', 'OFFER S2', 'REQUEST S1', 'ACK S1'], withdrawn: ['S2'], ack: 'S1' } },
      { input: { servers: 4, pick: 4 }, expect: { sequence: ['DISCOVER', 'OFFER S1', 'OFFER S2', 'OFFER S3', 'OFFER S4', 'REQUEST S4', 'ACK S4'], withdrawn: ['S1', 'S2', 'S3'], ack: 'S4' } },
    ],
  });

  /* ---------- 8. BGP best path ---------- */
  A.add({
    id: 'bgp-best-path', name: 'BGP best-path selection', domain: 'net', skill: 'net.routing', view: 'table', family: 'Inter-domain routing',
    summary: 'A BGP router can hear several routes to the same prefix (a block of addresses) and must keep one as best. This entry uses a stated subset of the BGP decision process, in this order: highest LOCAL_PREF (a preference the operator sets), then shortest AS_PATH (the autonomous systems the route has crossed), then lowest ORIGIN (IGP before EGP before incomplete), then lowest MED (a hint from the neighbour about which entry point to use), then eBGP over iBGP, then lowest router ID. Each rule keeps only the routes that tie on it, and the first rule that leaves one route decides. Two simplifications: real routers compare MED only between routes from the same neighbouring AS by default, but this lab compares it across all routes; steps such as the IGP cost to the next hop, route age and the peer address are left out.',
    complexity: [['Time', 'O(routes × rules)'], ['Space', 'O(routes)']],
    code: ['candidates = all routes to the prefix', 'for each rule in order (LOCAL_PREF high, AS_PATH short, ORIGIN low, MED low, eBGP first, router ID low):', '  if one candidate is left: stop', '  keep only the candidates that are best on this rule', 'done: the one candidate left (or the first one if router IDs tie) is best'],
    inputs: [
      { key: 'lp', label: 'LOCAL_PREF per route (higher wins)', type: 'numbers', default: '100 200 200', min: 0, max: 5, lo: 0, hi: 300, int: true },
      { key: 'path', label: 'AS_PATH length per route (shorter wins)', type: 'numbers', default: '3 2 1', min: 0, max: 5, lo: 0, hi: 10, int: true },
      { key: 'origin', label: 'ORIGIN per route: 0 IGP, 1 EGP, 2 incomplete', type: 'numbers', default: '0 0 0', min: 0, max: 5, lo: 0, hi: 2, int: true },
      { key: 'med', label: 'MED per route (lower wins)', type: 'numbers', default: '0 0 0', min: 0, max: 5, lo: 0, hi: 100, int: true },
      { key: 'ebgp', label: 'Learned by eBGP? 1 yes, 0 iBGP', type: 'numbers', default: '1 1 1', min: 0, max: 5, lo: 0, hi: 1, int: true },
      { key: 'rid', label: 'Router ID of the advertising peer (lower wins)', type: 'numbers', default: '10 20 30', min: 0, max: 5, lo: 1, hi: 255, int: true },
    ],
    presets: [
      { label: 'LOCAL_PREF decides (default)', values: {} },
      { label: 'Tie all the way to router ID', values: { lp: '100 100', path: '2 2', origin: '0 0', med: '5 5', ebgp: '1 1', rid: '30 10' } },
      { label: 'eBGP beats iBGP', values: { lp: '100 100 100', path: '2 2 2', origin: '0 0 0', med: '0 0 0', ebgp: '0 1 0', rid: '5 9 1' } },
    ],
    run({ lp, path, origin, med, ebgp, rid }) {
      const n = lp.length;
      if ([path, origin, med, ebgp, rid].some((x) => x.length !== n)) throw new Error('Give one value of each kind for every route.');
      const label = (i) => 'R' + (i + 1);
      const rules = [
        ['LOCAL_PREF (highest)', (i) => -lp[i], 1],
        ['AS_PATH length (shortest)', (i) => path[i], 2],
        ['ORIGIN (lowest)', (i) => origin[i], 3],
        ['MED (lowest)', (i) => med[i], 4],
        ['eBGP over iBGP', (i) => -ebgp[i], 5],
        ['Router ID (lowest)', (i) => rid[i], 6],
      ];
      const cols = ['Route', 'LOCAL_PREF', 'AS_PATH', 'ORIGIN', 'MED', 'eBGP', 'Router ID', 'Still in the race'];
      let left = Array.from({ length: n }, (_, i) => i);
      const steps = [], frames = [];
      const rowsNow = () => Array.from({ length: n }, (_, i) => [label(i), lp[i], path[i], origin[i], med[i], ebgp[i], rid[i], left.includes(i) ? 'yes' : 'no']);
      frames.push(Object.assign({ line: 0, note: n ? `${n} route(s) to the same prefix. Apply the rules in order until one route is left.` : 'No routes: there is no best path.' }, T(cols, rowsNow(), {})));
      for (const [name, key, colIdx] of rules) {
        if (left.length <= 1) break;
        const best = Math.min(...left.map((i) => key(i)));
        const kept = left.filter((i) => key(i) === best);
        const dropped = left.filter((i) => !kept.includes(i));
        left = kept;
        steps.push(left.map(label));
        const hl = {};
        left.forEach((i) => { hl[`${i},${colIdx}`] = 'hit'; });
        dropped.forEach((i) => { hl[`${i},7`] = 'removed'; });
        frames.push(Object.assign({ line: 3, note: `${name}: ${dropped.length ? 'out: ' + dropped.map(label).join(', ') : 'every route ties'}. Still in the race: ${left.map(label).join(', ')}.` }, T(cols, rowsNow(), hl)));
      }
      const best = left.length ? label(left[0]) : null;
      frames.push(Object.assign({ line: 4, note: best ? `Best path: ${best}.${left.length > 1 ? ' Router IDs tied, so the first listed route wins.' : ''}` : 'No best path, because there are no routes.' }, T(cols, rowsNow(), best ? { [`${left[0]},0`]: 'final' } : {})));
      return { frames, result: { best, steps } };
    },
    gen(r) {
      const n = Math.floor(r() * 5);
      const ids = [];
      for (let i = 0; i < n; i++) ids.push(10 * i + 1 + Math.floor(r() * 9));
      return { lp: H.ints(r, n, 0, 300), path: H.ints(r, n, 0, 5), origin: H.ints(r, n, 0, 2), med: H.ints(r, n, 0, 5), ebgp: H.ints(r, n, 0, 1), rid: ids };
    },
    tests: [
      { input: { lp: [100, 200, 200], path: [3, 2, 1], origin: [0, 0, 0], med: [0, 0, 0], ebgp: [1, 1, 1], rid: [10, 20, 30] }, expect: { best: 'R3', steps: [['R2', 'R3'], ['R3']] } },
      { input: { lp: [100, 100], path: [2, 2], origin: [0, 0], med: [5, 5], ebgp: [1, 1], rid: [30, 10] }, expect: { best: 'R2', steps: [['R1', 'R2'], ['R1', 'R2'], ['R1', 'R2'], ['R1', 'R2'], ['R1', 'R2'], ['R2']] } },
      { input: { lp: [100, 100, 100], path: [2, 2, 2], origin: [0, 0, 0], med: [0, 0, 0], ebgp: [0, 1, 0], rid: [5, 9, 1] }, expect: { best: 'R2', steps: [['R1', 'R2', 'R3'], ['R1', 'R2', 'R3'], ['R1', 'R2', 'R3'], ['R1', 'R2', 'R3'], ['R2']] } },
      { input: { lp: [100], path: [1], origin: [0], med: [0], ebgp: [0], rid: [5] }, expect: { best: 'R1', steps: [] } },
      { input: { lp: [], path: [], origin: [], med: [], ebgp: [], rid: [] }, expect: { best: null, steps: [] } },
    ],
  });

  /* ---------- 9. split horizon and poison reverse ---------- */
  A.add({
    id: 'split-horizon', name: 'Split horizon and poison reverse', domain: 'net', skill: 'net.routing', view: 'table', family: 'Distance-vector routing',
    summary: 'Three routers A, B and C in a line. Network N hangs off A, and the link from A to N fails. Distance-vector routers (each one tells its neighbours its cost to every destination) can count to infinity: B believes the stale route through C, and the two keep raising the cost for each other. Split horizon stops a router from advertising a route back to the neighbour it learned it from, so that neighbour hears nothing about it. Poison reverse sends the route back with cost 16 (unreachable), which tells the neighbour at once. In this lab the code treats the two the same way, so both give identical numbers, and the lab does not show the difference between them. The table shows each router\'s cost to N, where 16 means unreachable.',
    complexity: [['Per round', 'O(links)'], ['Convergence without fixes', 'none in this line: the cost climbs by 1 or 2 per round until it reaches the cap of 16 (count to infinity)']],
    code: ['after failure: A has no route to N; B and C still believe their old costs', 'each round, every router X: for each neighbour Y, read Y\'s advertised cost to N', '  without fixes: advertise Y\'s cost; with split horizon: omit it if Y\'s next hop is X; with poison reverse: send 16 if Y\'s next hop is X', 'X takes the lowest neighbour cost + 1 (cap 16), and sets its next hop', 'done: when a round changes nothing, the costs are final'],
    inputs: [
      { key: 'mode', label: 'Loop prevention', type: 'choice', default: 'none', options: [['none', 'none (plain distance vector)'], ['split', 'split horizon'], ['poison', 'poison reverse']] },
      { key: 'rounds', label: 'Update rounds to simulate (1 to 8)', type: 'int', default: '8', lo: 1, hi: 8 },
    ],
    presets: [
      { label: 'No fix: counts upward (default)', values: {} },
      { label: 'Split horizon: the stale route is blocked (3 rounds)', values: { mode: 'split', rounds: '3' } },
      { label: 'Poison reverse: same numbers in this line (2 rounds)', values: { mode: 'poison', rounds: '2' } },
    ],
    run({ mode, rounds }) {
      const INF = 16, names = ['A', 'B', 'C'], nb = { A: ['B'], B: ['A', 'C'], C: ['B'] };
      let dist = { A: INF, B: 2, C: 3 }, nh = { A: null, B: 'A', C: 'B' };
      const hist = [[INF, 2, 3]];
      const cols = ['Time', 'A', 'B', 'C'];
      const rowsOf = () => hist.map((h, t) => [t === 0 ? 't=0 (after failure)' : `t=${t}`, ...h]);
      const frames = [];
      frames.push(Object.assign({ line: 0, note: `Link A–N fails. A's cost is now 16 (unreachable). B still believes 2 via A, and C believes 3 via B. Mode: ${mode}.` }, T(cols, rowsOf(), {})));
      for (let t = 1; t <= rounds; t++) {
        const adv = (y, x) => (mode !== 'none' && nh[y] === x ? INF : dist[y]);
        const nd = {}, nn = {};
        for (const x of names) {
          let best = INF, via = null;
          for (const y of nb[x]) {
            const c = Math.min(INF, adv(y, x) + 1);
            if (c < best) { best = c; via = y; }
          }
          nd[x] = best;
          nn[x] = best < INF ? via : null;
        }
        dist = nd; nh = nn;
        hist.push(names.map((x) => dist[x]));
        const last = hist[hist.length - 1];
        const hl = {};
        last.forEach((v, j) => { if (v !== hist[t - 1][j]) hl[`${t},${j + 1}`] = 'write'; });
        frames.push(Object.assign({ line: 3, note: `Round ${t}: costs to N are A=${last[0]}, B=${last[1]}, C=${last[2]}.${mode === 'none' ? ' Without a fix, the costs grow while the routers trade stale routes.' : ' With a fix, the stale route counts as unreachable (16), so the costs stop growing.'}` }, T(cols, rowsOf(), hl)));
      }
      frames.push(Object.assign({ line: 4, note: `After ${rounds} round(s): ${hist[hist.length - 1].join(', ')}.` }, T(cols, rowsOf(), {})));
      return { frames, result: { history: hist } };
    },
    gen(r) { return { mode: ['none', 'split', 'poison'][Math.floor(r() * 3)], rounds: 1 + Math.floor(r() * 6) }; },
    tests: [
      { input: { mode: 'none', rounds: 3 }, expect: { history: [[16, 2, 3], [3, 4, 3], [5, 4, 5], [5, 6, 5]] } },
      { input: { mode: 'none', rounds: 1 }, expect: { history: [[16, 2, 3], [3, 4, 3]] } },
      { input: { mode: 'split', rounds: 3 }, expect: { history: [[16, 2, 3], [16, 16, 3], [16, 16, 16], [16, 16, 16]] } },
      { input: { mode: 'poison', rounds: 2 }, expect: { history: [[16, 2, 3], [16, 16, 3], [16, 16, 16]] } },
    ],
  });

  /* ---------- 10. Shannon capacity and Nyquist rate ---------- */
  A.add({
    id: 'shannon-nyquist', name: 'Shannon capacity and Nyquist rate', domain: 'net', skill: 'net.physical', view: 'table', family: 'Channel capacity',
    summary: 'Two limits on how fast bits can move over a channel. Nyquist says a noiseless channel of bandwidth B can carry at most 2B symbols per second, and with L levels per symbol that is 2B log2(L) bits per second. Shannon adds noise: with signal-to-noise ratio S/N, the capacity is B log2(1 + S/N), and no coding can beat it. The table also finds the largest number of levels L whose Nyquist rate does not exceed the Shannon limit. Requiring 2B log2(L) at most B log2(1 + S/N) gives L² at most 1 + S/N, so the answer is the largest L with L × L at most 1 + S/N.',
    complexity: [['Time', 'O(1)'], ['Space', 'O(1)']],
    code: ['S/N = ratio (linear, not dB)', 'Shannon C = B × log2(1 + S/N)', 'Nyquist rate = 2 × B × log2(L)', 'maxLevels = largest L with L × L ≤ 1 + S/N', 'done: C and Nyquist rate in bits per second'],
    inputs: [
      { key: 'bw', label: 'Bandwidth B, Hz (1 to 10000)', type: 'int', default: '1000', lo: 1, hi: 10000 },
      { key: 'ratio', label: 'Signal-to-noise ratio S/N, linear (0 to 1000)', type: 'int', default: '3', lo: 0, hi: 1000 },
      { key: 'levels', label: 'Signal levels L for Nyquist (2 to 16)', type: 'int', default: '4', lo: 2, hi: 16 },
    ],
    presets: [
      { label: 'Telephone-like line (default)', values: {} },
      { label: 'Noisy channel, 16 levels', values: { bw: '3000', ratio: '1000', levels: '16' } },
      { label: 'Pure noise (ratio 0)', values: { ratio: '0', levels: '2' } },
    ],
    run({ bw, ratio, levels }) {
      const C = bw * Math.log2(1 + ratio), Ny = 2 * bw * Math.log2(levels);
      let maxL = 1;
      while ((maxL + 1) * (maxL + 1) <= 1 + ratio) maxL++;
      const cols = ['Quantity', 'Value', 'Formula'];
      const rows = [
        ['S/N (linear)', ratio, 'given'],
        ['log2(1 + S/N)', R2(Math.log2(1 + ratio)), 'bits per Hz'],
        ['Shannon capacity C', R2(C), 'B × log2(1 + S/N)'],
        ['log2(L)', R2(Math.log2(levels)), 'bits per symbol'],
        ['Nyquist rate', R2(Ny), '2 × B × log2(L)'],
        ['Largest L with L² ≤ 1 + S/N', maxL, 'integer search'],
      ];
      const frames = [];
      for (let i = 0; i < rows.length; i++) {
        frames.push(Object.assign({ line: i === 0 ? 0 : i < 3 ? 1 : i < 5 ? 2 : 3, note: `${rows[i][0]} = ${rows[i][1]} (${rows[i][2]}).` }, T(cols, rows.slice(0, i + 1), { [`${i},1`]: 'final' })));
      }
      frames.push(Object.assign({ line: 4, note: `Shannon limit ${R2(C)} bit/s. Nyquist at ${levels} levels gives ${R2(Ny)} bit/s, which ${Ny <= C ? 'fits under' : 'is above'} the Shannon limit, so ${Ny <= C ? 'this many levels is within what the channel can carry.' : 'this many levels cannot be carried reliably at this noise level.'}` }, T(cols, rows, {})));
      return { frames, result: { shannon: R2(C), nyquist: R2(Ny), maxLevels: maxL } };
    },
    gen(r) { return { bw: H.ints(r, 1, 1, 5000)[0], ratio: H.ints(r, 1, 0, 200)[0], levels: H.ints(r, 1, 2, 16)[0] }; },
    tests: [
      { input: { bw: 1000, ratio: 3, levels: 4 }, expect: { shannon: 2000, nyquist: 4000, maxLevels: 2 } },
      { input: { bw: 1000, ratio: 0, levels: 2 }, expect: { shannon: 0, nyquist: 2000, maxLevels: 1 } },
      { input: { bw: 2000, ratio: 7, levels: 16 }, expect: { shannon: 6000, nyquist: 16000, maxLevels: 2 } },
      { input: { bw: 3000, ratio: 8, levels: 2 }, expect: { shannon: 9509.78, nyquist: 6000, maxLevels: 3 } },
    ],
  });

  /* ---------- 11. CSMA/CA with random back-off (seeded) ---------- */
  A.add({
    id: 'csma-ca', name: 'CSMA/CA with random back-off (seeded)', domain: 'net', skill: 'net.physical', view: 'table', family: 'Medium access',
    summary: 'A wireless station that wants to send first listens to the channel. CSMA/CA (carrier sense, collision avoidance) makes it wait a random number of idle slots, the back-off, drawn from a window CW. If the frame collides, the window roughly doubles (CW + 1 doubles), so stations that keep colliding spread out in time. This model draws one back-off per attempt from a seeded random generator, so the same seed always gives the same story. The channel outcome for each attempt is given as input: 0 means the frame gets through, 1 means it collides. The lab leaves out the timing details (inter-frame gaps and acknowledgements) and uses small windows; 802.11 OFDM, for example, starts at 15 and grows to 1023.',
    complexity: [['Time', 'O(attempts)'], ['Space', 'O(attempts)']],
    code: ['CW = 3 (minimum window)', 'for each attempt:', '  draw u in [0, 1) from the seeded generator; back-off slots = floor(u × (CW + 1))', '  if the channel outcome is 0: the frame is sent; stop', '  else collision: CW = min(2 × (CW + 1) − 1, 15)', 'done: the attempt that delivered the frame, or none'],
    inputs: [
      { key: 'seed', label: 'Random seed (1 to 999)', type: 'int', default: '1', lo: 1, hi: 999 },
      { key: 'outcome', label: 'Channel outcome per attempt: 0 delivered, 1 collision', type: 'numbers', default: '1 1 1 1 1 1 1 0', min: 1, max: 8, lo: 0, hi: 1, int: true },
    ],
    presets: [
      { label: 'Seven collisions, then success (default)', values: {} },
      { label: 'First try succeeds', values: { outcome: '0' } },
      { label: 'Every attempt collides', values: { outcome: '1 1 1', seed: '7' } },
    ],
    run({ seed, outcome }) {
      const u = H.rng(seed), CWMIN = 3, CWMAX = 15;
      let cw = CWMIN, delivered = null;
      const backoffs = [], windows = [];
      const cols = ['Attempt', 'Window CW', 'Random draw', 'Back-off slots', 'Channel'];
      const rows = [], frames = [];
      frames.push(Object.assign({ line: 0, note: `Seed ${seed}. The first window is 0 to ${CWMIN} slots, so the first back-off is between 0 and ${CWMIN}.` }, T(cols, rows, {})));
      for (let k = 0; k < outcome.length; k++) {
        const draw = u();
        const slots = Math.floor(draw * (cw + 1));
        backoffs.push(slots); windows.push(cw);
        const ok = outcome[k] === 0;
        rows.push([k + 1, cw, draw.toFixed(4), slots, ok ? 'free: sent' : 'collision']);
        frames.push(Object.assign({ line: 2, note: `Attempt ${k + 1}: window ${cw}, draw ${draw.toFixed(4)}, so wait ${slots} slot(s).` }, T(cols, rows, { [`${k},4`]: ok ? 'final' : 'miss' })));
        if (ok) { delivered = k + 1; break; }
        cw = Math.min(2 * (cw + 1) - 1, CWMAX);
      }
      frames.push(Object.assign({ line: 5, note: delivered ? `Delivered on attempt ${delivered}.` : 'Every attempt collided, so the frame was not delivered.' }, T(cols, rows, {})));
      return { frames, result: { backoffs, windows, delivered } };
    },
    gen(r) { return { seed: 1 + Math.floor(r() * 998), outcome: H.ints(r, 1 + Math.floor(r() * 4), 0, 1) }; },
    tests: [
      { input: { seed: 1, outcome: [0] }, expect: { backoffs: [0], windows: [3], delivered: 1 } },
      { input: { seed: 1, outcome: [1, 0] }, expect: { backoffs: [0, 0], windows: [3, 7], delivered: 2 } },
      { input: { seed: 1, outcome: [1, 1, 0] }, expect: { backoffs: [0, 0, 9], windows: [3, 7, 15], delivered: 3 } },
      { input: { seed: 1, outcome: [1, 1, 1] }, expect: { backoffs: [0, 0, 9], windows: [3, 7, 15], delivered: null } },
    ],
  });

  /* ---------- 12. SQL logical evaluation order ---------- */
  const EMP = [['Ada', 'Eng', 90], ['Ben', 'Eng', 70], ['Cy', 'Ops', 60], ['Dee', 'Ops', 40], ['Eli', 'Eng', 80], ['Fay', 'Sales', 50]];
  A.add({
    id: 'sql-eval-order', name: 'SQL logical evaluation order (FROM to ORDER BY)', domain: 'db', skill: 'db.sql', view: 'table', family: 'SQL',
    summary: 'A SQL query is written in one order (SELECT first) but is logically evaluated in another: FROM, then WHERE, then GROUP BY, then HAVING, then SELECT, then ORDER BY, then LIMIT. This is why an alias made in SELECT can be used in ORDER BY but not in WHERE, and why WHERE filters rows while HAVING filters groups. The query here runs on a six-row table, and each stage shows how many rows are left. A real optimiser may do the work in another order, but it must give the same answer as this logical order. This lab lists GROUP BY groups alphabetically, which SQL does not require.',
    complexity: [['Logical cost', 'O(rows) for the scans; O(rows × log rows) if grouping and sorting use sorts'], ['Space', 'O(rows)']],
    code: ['FROM emp: all six rows', 'WHERE salary ≥ minSalary: keep matching rows', 'GROUP BY dept: one group per department (alphabetical in this lab)', 'HAVING COUNT(*) ≥ minCount: keep matching groups', 'SELECT dept, COUNT(*) AS n: one row per group', 'ORDER BY n DESC, dept: sort the rows', 'LIMIT 2: keep the first two rows'],
    inputs: [
      { key: 'minSalary', label: 'WHERE: salary at least (0 to 100)', type: 'int', default: '50', lo: 0, hi: 100 },
      { key: 'minCount', label: 'HAVING: group size at least (1 to 3)', type: 'int', default: '1', lo: 1, hi: 3 },
    ],
    presets: [
      { label: 'Default: salary 50 or more', values: {} },
      { label: 'Only the top earners (70 or more)', values: { minSalary: '70' } },
      { label: 'Departments with 3 or more staff', values: { minSalary: '0', minCount: '3' } },
    ],
    run({ minSalary, minCount }) {
      const cols = ['Stage', 'Rows left', 'What happens'];
      const frames = [], counts = [];
      const rowsOut = [];
      const show = (stage, n, text, line) => {
        counts.push(n);
        frames.push(Object.assign({ line, note: `${stage}: ${n} row(s). ${text}` }, T(cols, rowsOut, { [`${rowsOut.length - 1},1`]: 'active' })));
      };
      const add = (stage, n, text) => { rowsOut.push([stage, n, text]); };
      add('FROM', 6, 'All six rows of emp.');
      show('FROM', 6, 'Start with every row.', 0);
      const where = EMP.filter((r) => r[2] >= minSalary);
      add('WHERE', where.length, `Keep salary ≥ ${minSalary}: ${where.map((r) => r[0]).join(', ') || 'nobody'}.`);
      show('WHERE', where.length, 'Filters single rows, before any grouping.', 1);
      const depts = [...new Set(where.map((r) => r[1]))].sort();
      const groups = depts.map((d) => ({ dept: d, members: where.filter((r) => r[1] === d) }));
      add('GROUP BY', groups.length, groups.map((g) => `${g.dept}: ${g.members.length}`).join(', ') || 'no groups');
      show('GROUP BY', groups.length, 'One group per department.', 2);
      const kept = groups.filter((g) => g.members.length >= minCount);
      add('HAVING', kept.length, `Keep groups with COUNT(*) ≥ ${minCount}.`);
      show('HAVING', kept.length, 'Filters whole groups, after grouping.', 3);
      const sel = kept.map((g) => [g.dept, g.members.length]);
      add('SELECT', sel.length, 'Output dept and COUNT(*) as n.');
      show('SELECT', sel.length, 'The alias n now exists.', 4);
      const sorted = sel.slice().sort((x, y) => (y[1] - x[1]) || (x[0] < y[0] ? -1 : x[0] > y[0] ? 1 : 0));
      add('ORDER BY', sorted.length, 'Sort by n descending, then dept.');
      show('ORDER BY', sorted.length, 'Sorting can use the alias n, because SELECT already ran.', 5);
      const limited = sorted.slice(0, 2);
      add('LIMIT', limited.length, 'Keep the first two rows.');
      show('LIMIT', limited.length, 'LIMIT runs last.', 6);
      return { frames, result: { counts, rows: limited } };
    },
    gen(r) { return { minSalary: H.ints(r, 1, 0, 100)[0], minCount: H.ints(r, 1, 1, 3)[0] }; },
    tests: [
      { input: { minSalary: 50, minCount: 1 }, expect: { counts: [6, 5, 3, 3, 3, 3, 2], rows: [['Eng', 3], ['Ops', 1]] } },
      { input: { minSalary: 70, minCount: 1 }, expect: { counts: [6, 3, 1, 1, 1, 1, 1], rows: [['Eng', 3]] } },
      { input: { minSalary: 0, minCount: 3 }, expect: { counts: [6, 6, 3, 1, 1, 1, 1], rows: [['Eng', 3]] } },
      { input: { minSalary: 100, minCount: 1 }, expect: { counts: [6, 0, 0, 0, 0, 0, 0], rows: [] } },
    ],
  });

  /* ---------- 13. ER-to-relational mapping ---------- */
  function parseER(text) {
    const stmts = String(text).split(';').map((s) => s.trim()).filter(Boolean);
    const ents = {}, order = [], links = [];
    for (const s of stmts) {
      let m = /^entity\s+(\w+)\s*\(([^)]*)\)$/.exec(s);
      if (m) {
        const name = m[1];
        if (ents[name]) throw new Error(`entity ${name} is listed twice`);
        const attrs = m[2].split(',').map((x) => x.trim()).filter(Boolean);
        const cols = attrs.map((a) => a.replace(/^\*/, ''));
        const key = attrs.filter((a) => a.startsWith('*')).map((a) => a.slice(1));
        if (!key.length) throw new Error(`entity ${name} needs a key attribute marked with *`);
        ents[name] = { cols, key };
        order.push(name);
        continue;
      }
      m = /^link\s+(\w+)\s+(\w+)\s+(1:1|1:N|M:N)\s+(\w+)\s*(?:\(([^)]*)\))?$/.exec(s);
      if (m) {
        links.push({ name: m[1], a: m[2], card: m[3], b: m[4], attrs: (m[5] || '').split(',').map((x) => x.trim()).filter(Boolean) });
        continue;
      }
      throw new Error(`cannot read "${s}"`);
    }
    for (const l of links) {
      if (!ents[l.a] || !ents[l.b]) throw new Error(`link ${l.name} names an entity that is not defined`);
      if (l.a === l.b) throw new Error(`link ${l.name} must join two different entities`);
    }
    return { ents, order, links };
  }
  A.add({
    id: 'er-to-relational', name: 'ER-to-relational mapping', domain: 'db', skill: 'db.model', view: 'table', family: 'Data modelling',
    summary: 'Turn an entity-relationship design into tables. Each entity becomes a table with its attributes and its key. A one-to-many link puts a foreign key (a column that refers to another table\'s primary key) on the many side. A many-to-many link needs a new table, whose key is the pair of foreign keys. A one-to-one link puts a foreign key on one side (this lab uses the first entity) with a UNIQUE rule, so each row there points at at most one partner. The input is a short text description: entity Name(*key, attr, ...) and link Name A 1:N B(attr), separated by semicolons. A * marks the primary key, and in 1:N the first entity is the one side.',
    complexity: [['Time', 'O(statements)'], ['Space', 'O(attributes)']],
    code: ['for each entity: a table with its attributes; primary key = the * attributes', 'for each 1:N link (A is the one side): add A\'s key columns to B as foreign keys', 'for each 1:1 link: add B\'s key columns to A as foreign keys, marked UNIQUE', 'for each M:N link: new table with A\'s key and B\'s key; primary key = both', 'link attributes go on the table that gets the foreign keys (M:N: the new table)', 'done: the list of tables'],
    inputs: [
      { key: 'er', label: 'ER description (entity and link statements, separated by ;)', type: 'text', default: 'entity Dept(*dno, dname); entity Student(*sid, name); link Belongs Dept 1:N Student; entity Course(*code, title); link Enrols Student M:N Course(grade); entity Teacher(*tid); link Teaches Teacher 1:N Course(slot); entity Room(*rno); link Holds Room 1:N Course', max: 260 },
    ],
    presets: [
      { label: 'Departments, students, courses, teachers and rooms (default)', values: {} },
      { label: 'One-to-one: person and passport', values: { er: 'entity Person(*pid, name); entity Passport(*num); link Holds Person 1:1 Passport' } },
      { label: 'One-to-many with an attribute', values: { er: 'entity Dept(*dno); entity Emp(*eid, ename); link Works Dept 1:N Emp(since)' } },
    ],
    run({ er }) {
      const { ents, order, links } = parseER(er);
      const low = (s) => s.toLowerCase();
      const tables = order.map((name) => ({ name, columns: ents[name].cols.slice(), primaryKey: ents[name].key.slice(), foreignKeys: [], unique: [] }));
      const byName = (name) => tables.find((t) => t.name === name);
      const cols = ['Table', 'Columns', 'Primary key', 'Foreign keys', 'Unique'];
      const fmt = (t) => [t.name, t.columns.join(', '), t.primaryKey.join(', '), t.foreignKeys.map((f) => `${f[0]} -> ${f[1]}.${f[2]}`).join('; ') || '-', t.unique.join(', ') || '-'];
      const frames = [];
      const shown = [];
      const frame = (line, note) => frames.push(Object.assign({ line, note }, T(cols, shown.map(fmt), { [`${shown.length - 1},0`]: 'active' })));
      frames.push(Object.assign({ line: 0, note: order.length ? 'Each entity becomes a table. Its * attributes form the primary key.' : 'No statements: no tables.' }, T(cols, [], {})));
      for (const name of order) {
        const t = byName(name);
        shown.push(t);
        frame(0, `${name}: columns ${t.columns.join(', ')}; primary key ${t.primaryKey.join(', ')}.`);
      }
      for (const l of links) {
        if (l.card === '1:N') {
          const a = ents[l.a], b = byName(l.b);
          const fk = a.key.map((k) => `${low(l.a)}_${k}`);
          b.columns.push(...fk, ...l.attrs);
          fk.forEach((c, i) => b.foreignKeys.push([c, l.a, a.key[i]]));
          frame(1, `1:N ${l.name}: ${l.b} gets ${fk.join(', ')} as foreign keys to ${l.a}.`);
        } else if (l.card === '1:1') {
          const b = ents[l.b], t = byName(l.a);
          const fk = b.key.map((k) => `${low(l.b)}_${k}`);
          t.columns.push(...fk, ...l.attrs);
          fk.forEach((c, i) => { t.foreignKeys.push([c, l.b, b.key[i]]); t.unique.push(c); });
          frame(2, `1:1 ${l.name}: ${l.a} gets ${fk.join(', ')} as a foreign key with UNIQUE.`);
        } else {
          const a = ents[l.a], b = ents[l.b];
          const fa = a.key.map((k) => `${low(l.a)}_${k}`), fb = b.key.map((k) => `${low(l.b)}_${k}`);
          const t = { name: l.name, columns: [...fa, ...fb, ...l.attrs], primaryKey: [...fa, ...fb], foreignKeys: [], unique: [] };
          fa.forEach((c, i) => t.foreignKeys.push([c, l.a, a.key[i]]));
          fb.forEach((c, i) => t.foreignKeys.push([c, l.b, b.key[i]]));
          tables.push(t);
          shown.push(t);
          frame(3, `M:N ${l.name}: a new table keyed by both foreign keys.`);
        }
      }
      frame(5, `Done: ${tables.length} table(s).`);
      return { frames, result: { tables } };
    },
    gen(r) {
      const types = ['1:1', '1:N', 'M:N'];
      return { er: `entity A(*ka, x); entity B(*kb, y); link L A ${types[Math.floor(r() * 3)]} B(z)` };
    },
    tests: [
      {
        input: { er: 'entity Dept(*dno, dname); entity Student(*sid, name); link Belongs Dept 1:N Student; entity Course(*code, title); link Enrols Student M:N Course(grade)' },
        expect: {
          tables: [
            { name: 'Dept', columns: ['dno', 'dname'], primaryKey: ['dno'], foreignKeys: [], unique: [] },
            { name: 'Student', columns: ['sid', 'name', 'dept_dno'], primaryKey: ['sid'], foreignKeys: [['dept_dno', 'Dept', 'dno']], unique: [] },
            { name: 'Course', columns: ['code', 'title'], primaryKey: ['code'], foreignKeys: [], unique: [] },
            { name: 'Enrols', columns: ['student_sid', 'course_code', 'grade'], primaryKey: ['student_sid', 'course_code'], foreignKeys: [['student_sid', 'Student', 'sid'], ['course_code', 'Course', 'code']], unique: [] },
          ],
        },
      },
      {
        input: { er: 'entity Person(*pid, name); entity Passport(*num); link Holds Person 1:1 Passport' },
        expect: {
          tables: [
            { name: 'Person', columns: ['pid', 'name', 'passport_num'], primaryKey: ['pid'], foreignKeys: [['passport_num', 'Passport', 'num']], unique: ['passport_num'] },
            { name: 'Passport', columns: ['num'], primaryKey: ['num'], foreignKeys: [], unique: [] },
          ],
        },
      },
      {
        input: { er: 'entity Dept(*dno); entity Emp(*eid, ename); link Works Dept 1:N Emp(since)' },
        expect: {
          tables: [
            { name: 'Dept', columns: ['dno'], primaryKey: ['dno'], foreignKeys: [], unique: [] },
            { name: 'Emp', columns: ['eid', 'ename', 'dept_dno', 'since'], primaryKey: ['eid'], foreignKeys: [['dept_dno', 'Dept', 'dno']], unique: [] },
          ],
        },
      },
      { input: { er: '' }, expect: { tables: [] } },
    ],
  });

  /* ---------- 14. B+ tree delete ---------- */
  const BP_MAX = 3, BP_MIN = 1;
  const childIdx = (x, k) => { let i = 0; while (i < x.keys.length && k >= x.keys[i]) i++; return i; };
  const hgt = (x) => (x.leaf ? 1 : 1 + hgt(x.kids[0]));
  const leavesOf = (x, out) => { if (x.leaf) out.push(x.keys.slice()); else x.kids.forEach((k) => leavesOf(k, out)); return out; };
  function bpView(root, hl) {
    const nodes = [];
    (function walk(x) {
      nodes.push({ id: String(x.id), label: x.keys.length ? x.keys.join(' ') : '·', children: x.leaf ? [] : x.kids.map((k) => String(k.id)) });
      if (!x.leaf) x.kids.forEach(walk);
    })(root);
    return { view: 'tree', root: String(root.id), nodes, hl: Object.assign({}, hl || {}) };
  }
  A.add({
    id: 'bplus-delete', name: 'B+ tree delete with redistribution and merge', domain: 'db', skill: 'db.index', view: 'tree', family: 'B+ trees',
    summary: 'Delete keys from a B+ tree whose nodes hold at most 3 keys and, except for the root, at least 1. This lab uses that minimum for leaves too, which textbooks often set higher, so borrowing and merging happen more often here. All keys live in the leaves; internal nodes hold separators, copies of keys that tell the search which child to visit. After a delete leaves a leaf too empty, first try to borrow a key from a sibling that has a spare one, looking at the left sibling first. Only when neither sibling can lend does the node merge with a sibling, and the parent loses a separator, which may make the parent too empty too. If the root ends with no keys, its only child becomes the new root, so the tree gets shorter.',
    complexity: [['Time', 'O(height)'], ['Space', 'O(height)']],
    code: ['find the leaf for k (go right when k ≥ separator); remove k', 'if the node has at least 1 key: stop', 'if the left sibling has a spare key: borrow from it (left first)', 'else if the right sibling has a spare key: borrow from it', 'else merge with the left sibling (or the right if there is none); remove a separator from the parent and repeat for the parent', 'if the root has no keys: its only child becomes the root'],
    inputs: [
      { key: 'keys', label: 'Keys to insert, in order (0 to 99)', type: 'numbers', default: '1 2 3 4 5 6 7', min: 0, max: 12, lo: 0, hi: 99, int: true },
      { key: 'del', label: 'Keys to delete, in order', type: 'numbers', default: '4 3', min: 0, max: 8, lo: 0, hi: 99, int: true },
    ],
    presets: [
      { label: 'Borrow from the left sibling (default)', values: {} },
      { label: 'Merges, then the parent is fixed', values: { del: '4 3 6 7 5' } },
      { label: 'Root shrinks by one level', values: { keys: '1 2 3 4', del: '1 2 3' } },
    ],
    run({ keys, del }) {
      let nid = 0;
      const mk = (leaf, ks, kids) => ({ id: nid++, leaf, keys: ks || [], kids: kids || [] });
      let root = mk(true, []);
      const frames = [];
      const snap = (line, note, hl) => frames.push(Object.assign({ line, note }, bpView(root, hl)));

      function insert(k) {
        const path = [];
        let x = root;
        while (!x.leaf) { const i = childIdx(x, k); path.push({ node: x, idx: i }); x = x.kids[i]; }
        if (x.keys.includes(k)) return false;
        x.keys.push(k); x.keys.sort((p, q) => p - q);
        let split = false;
        let right = null, sep = null, child = x;
        if (x.keys.length > BP_MAX) {
          split = true;
          const mid = Math.floor(x.keys.length / 2);
          right = mk(true, x.keys.slice(mid));
          x.keys = x.keys.slice(0, mid);
          sep = right.keys[0];
        }
        while (right) {
          if (!path.length) { root = mk(false, [sep], [child, right]); break; }
          const { node: p, idx } = path.pop();
          p.keys.splice(idx, 0, sep);
          p.kids.splice(idx + 1, 0, right);
          if (p.keys.length <= BP_MAX) break;
          const mid = Math.floor(p.keys.length / 2);
          const up = p.keys[mid];
          const r2 = mk(false, p.keys.slice(mid + 1), p.kids.slice(mid + 1));
          p.keys = p.keys.slice(0, mid);
          p.kids = p.kids.slice(0, mid + 1);
          sep = up; right = r2; child = p;
        }
        return split;
      }

      function remove(k) {
        const path = [];
        let x = root;
        while (!x.leaf) { const i = childIdx(x, k); path.push({ node: x, idx: i }); x = x.kids[i]; }
        const at = x.keys.indexOf(k);
        if (at < 0) { snap(0, `${k} is not in the tree, so nothing changes.`, {}); return; }
        x.keys.splice(at, 1);
        snap(1, `Remove ${k}. The node now has ${x.keys.length} key(s); the minimum is ${BP_MIN}.`, { [String(x.id)]: 'removed' });
        let cur = x, depth = path.length;
        while (depth > 0 && cur.keys.length < BP_MIN) {
          const { node: p, idx } = path[depth - 1];
          const left = idx > 0 ? p.kids[idx - 1] : null;
          const right = idx + 1 < p.kids.length ? p.kids[idx + 1] : null;
          if (left && left.keys.length > BP_MIN) {
            if (cur.leaf) { cur.keys.unshift(left.keys.pop()); p.keys[idx - 1] = cur.keys[0]; }
            else { cur.keys.unshift(p.keys[idx - 1]); p.keys[idx - 1] = left.keys.pop(); cur.kids.unshift(left.kids.pop()); }
            snap(2, `The left sibling has a spare key, so borrow from it before merging. Separator updated.`, { [String(cur.id)]: 'active', [String(left.id)]: 'compare' });
            break;
          }
          if (right && right.keys.length > BP_MIN) {
            if (cur.leaf) { cur.keys.push(right.keys.shift()); p.keys[idx] = right.keys[0]; }
            else { cur.keys.push(p.keys[idx]); p.keys[idx] = right.keys.shift(); cur.kids.push(right.kids.shift()); }
            snap(3, `No left sibling can lend (or there is none), so borrow from the right sibling. Separator updated.`, { [String(cur.id)]: 'active', [String(right.id)]: 'compare' });
            break;
          }
          if (left) {
            if (cur.leaf) left.keys.push(...cur.keys);
            else { left.keys.push(p.keys[idx - 1], ...cur.keys); left.kids.push(...cur.kids); }
            p.keys.splice(idx - 1, 1); p.kids.splice(idx, 1);
            snap(4, `Neither sibling can lend, so merge into the left sibling and drop one separator from the parent.`, { [String(left.id)]: 'write' });
          } else {
            if (!right) throw new Error('internal error: a node without siblings');
            if (cur.leaf) cur.keys.push(...right.keys);
            else { cur.keys.push(p.keys[idx], ...right.keys); cur.kids.push(...right.kids); }
            p.keys.splice(idx, 1); p.kids.splice(idx + 1, 1);
            snap(4, `No left sibling and the right cannot lend, so merge the right sibling into this node.`, { [String(cur.id)]: 'write' });
          }
          cur = p; depth--;
        }
        if (!root.leaf && root.keys.length === 0) {
          root = root.kids[0];
          snap(5, `The root has no keys left, so its only child becomes the new root. The tree is one level shorter.`, { [String(root.id)]: 'final' });
        }
      }

      snap(-1, keys.length ? 'Build the tree by inserting the keys in order.' : 'Start with an empty tree: one empty leaf.', {});
      for (const k of keys) {
        const split = insert(k);
        snap(-1, `Insert ${k}${split ? ': a node overflowed and split' : ''}.`, {});
      }
      for (const k of del) remove(k);
      const leaves = leavesOf(root, []);
      frames.push(Object.assign({ line: -1, note: `Done. Leaves left to right: ${leaves.map((l) => '[' + l.join(' ') + ']').join(' ')}. Root keys: ${root.keys.join(' ') || 'none'}. Height ${hgt(root)}.` }, bpView(root, { [String(root.id)]: 'final' })));
      return { frames, result: { leaves, rootKeys: root.keys.slice(), height: hgt(root) } };
    },
    gen(r) { return { keys: H.ints(r, Math.floor(r() * 9), 0, 30), del: H.ints(r, Math.floor(r() * 7), 0, 30) }; },
    tests: [
      { input: { keys: [1, 2, 3, 4, 5, 6, 7], del: [4, 3] }, expect: { leaves: [[1], [2], [5, 6, 7]], rootKeys: [2, 5], height: 2 } },
      { input: { keys: [1, 2, 3, 4, 5, 6, 7], del: [4, 3, 6, 7, 5] }, expect: { leaves: [[1], [2]], rootKeys: [2], height: 2 } },
      { input: { keys: [1, 2, 3, 4], del: [1, 2, 3] }, expect: { leaves: [[4]], rootKeys: [4], height: 1 } },
      { input: { keys: [1, 2], del: [9] }, expect: { leaves: [[1, 2]], rootKeys: [1, 2], height: 1 } },
      { input: { keys: [], del: [] }, expect: { leaves: [[]], rootKeys: [], height: 1 } },
    ],
  });

  /* ---------- 15. attribute closure under functional dependencies ---------- */
  function parseFds(s) {
    const t = String(s).trim();
    if (!t) return [];
    return t.split(',').map((p) => p.trim()).filter(Boolean).map((p) => {
      const m = /^([A-Z]*)\s*->\s*([A-Z]+)$/.exec(p);
      if (!m) throw new Error(`"${p}" must look like AB->C`);
      const l = m[1].split('').sort(), r = m[2].split('').sort();
      return { l, r, text: `${l.join('')}->${r.join('')}` };
    });
  }
  A.add({
    id: 'fd-closure-set', name: 'Closure of a set of functional dependencies', domain: 'db', skill: 'db.normal', view: 'table', family: 'Functional dependencies',
    summary: 'Given a set of attributes X and functional dependencies (FDs) such as AB->C, find the attribute closure X+: every attribute that X determines under the FDs. Start with X. Repeatedly scan the FDs in the order given; when the left side of an FD is already inside the set, add its right side. Stop after a full scan adds nothing. A superkey is a set whose closure holds every attribute of the table, so the closure tells you whether X is one. It also tells you whether an FD X->Y follows from the given ones: it does exactly when Y is inside X+.',
    complexity: [['Time', 'O(passes × FDs), at most one pass per attribute added'], ['Space', 'O(attributes)']],
    code: ['X+ = the start set', 'repeat until a full pass adds nothing:', '  for each FD L -> R in order:', '    if L is inside X+ and R adds attributes: add R to X+; record the FD', 'done: X+ is the closure; the recorded FDs fired in that order'],
    inputs: [
      { key: 'fds', label: 'Functional dependencies, comma separated (AB->C, C->D)', type: 'text', default: 'AB->C, C->D, D->E, E->F', max: 80 },
      { key: 'start', label: 'Start attributes (letters, e.g. AB)', type: 'text', default: 'AB', max: 8 },
    ],
    presets: [
      { label: 'A chain of FDs (default)', values: {} },
      { label: 'Order matters: C->D is checked first', values: { fds: 'C->D, AB->C' } },
      { label: 'Nothing fires', values: { fds: 'A->B, B->A', start: 'C' } },
    ],
    run({ fds, start }) {
      const F = parseFds(fds);
      if (!/^[A-Z]*$/.test(start)) throw new Error('Start attributes are capital letters, such as AB.');
      const X = new Set(start.split(''));
      const cols = ['#', 'Dependency', 'Left side in closure?', 'Closure after check'];
      const status = F.map(() => ['—', '—']);
      const rows = () => F.map((f, i) => [i + 1, f.text, status[i][0], status[i][1]]);
      const cls = () => sortS(X);
      const fired = [], frames = [];
      frames.push(Object.assign({ line: 0, note: `Start with ${cls() || 'nothing'}.` }, T(cols, rows(), {})));
      let changed = true;
      while (changed) {
        changed = false;
        F.forEach((f, i) => {
          const inside = f.l.every((c) => X.has(c));
          const adds = f.r.filter((c) => !X.has(c));
          if (inside && adds.length) {
            adds.forEach((c) => X.add(c));
            fired.push(i + 1);
            changed = true;
            status[i] = ['yes', cls()];
            frames.push(Object.assign({ line: 3, note: `${f.text}: its left side is inside, so add ${adds.join('')}. Closure is now ${cls()}.` }, T(cols, rows(), { [`${i},2`]: 'write' })));
          } else {
            status[i] = [inside ? 'yes' : 'no', cls()];
            frames.push(Object.assign({ line: 2, note: `${f.text}: ${inside ? 'the right side adds nothing new' : 'the left side is not inside yet'}.` }, T(cols, rows(), { [`${i},2`]: inside ? 'compare' : 'miss' })));
          }
        });
      }
      frames.push(Object.assign({ line: 4, note: `Closure = ${cls() || 'nothing'}. FDs that fired, in order: ${fired.join(', ') || 'none'}.` }, T(cols, rows(), {})));
      return { frames, result: { closure: cls(), fired } };
    },
    gen(r) {
      const L = 'ABCDE', n = 1 + Math.floor(r() * 3), parts = [];
      for (let i = 0; i < n; i++) parts.push(`${L[Math.floor(r() * 5)]}->${L[Math.floor(r() * 5)]}`);
      return { fds: parts.join(', '), start: L[Math.floor(r() * 5)] + (r() < 0.5 ? L[Math.floor(r() * 5)] : '') };
    },
    tests: [
      { input: { fds: 'AB->C, C->D, D->E', start: 'AB' }, expect: { closure: 'ABCDE', fired: [1, 2, 3] } },
      { input: { fds: 'C->D, AB->C', start: 'AB' }, expect: { closure: 'ABCD', fired: [2, 1] } },
      { input: { fds: 'AB->C, C->D, D->E', start: 'A' }, expect: { closure: 'A', fired: [] } },
      { input: { fds: '', start: 'AB' }, expect: { closure: 'AB', fired: [] } },
    ],
  });

  /* ---------- 16. dependency-preserving decomposition ---------- */
  const parseSchemas = (s) => String(s).split(',').map((p) => p.trim()).filter(Boolean).map((p) => {
    if (!/^[A-Z]+$/.test(p)) throw new Error(`schema "${p}" must be capital letters, such as AB`);
    return new Set(p.split(''));
  });
  A.add({
    id: 'dependency-preserving', name: 'Dependency-preserving decomposition test', domain: 'db', skill: 'db.normal', view: 'table', family: 'Decomposition',
    summary: 'Decomposing a table into smaller schemas (tables) is safe for dependencies only if every original FD can still be checked inside one schema, directly or through the others. This test checks each FD X->Y without joining anything: start with Z = X, and repeatedly grow Z by the part of the attribute closure of (Z intersect Ri) that lies inside each schema Ri, until nothing changes. The FD is preserved if Y is inside the final Z. This is the standard textbook test, and it works on each FD separately.',
    complexity: [['Time', 'O(FDs × passes × schemas × closure cost)'], ['Space', 'O(attributes)']],
    code: ['for each FD X -> Y in the given set:', '  Z = X', '  repeat until Z stops growing:', '    for each schema Ri: Z = Z ∪ ((Z ∩ Ri)+ ∩ Ri)', '  preserved if Y is inside Z', 'done: the FDs that are not preserved'],
    inputs: [
      { key: 'fds', label: 'Functional dependencies, comma separated', type: 'text', default: 'A->B, B->C, D->E, E->F, F->G, G->H, H->I, I->J', max: 80 },
      { key: 'schemas', label: 'Decomposed schemas, comma separated (AC, BC, ...)', type: 'text', default: 'AC, BC, DEFG, GHIJ', max: 60 },
    ],
    presets: [
      { label: 'A->B is lost, the rest are kept (default)', values: {} },
      { label: 'Every FD is preserved: A->B, B->C only', values: { fds: 'A->B, B->C', schemas: 'AB, BC' } },
      { label: 'One schema holds everything', values: { schemas: 'ABCDEFGHIJ' } },
    ],
    run({ fds, schemas }) {
      const F = parseFds(fds), S = parseSchemas(schemas);
      const clos = (set) => {
        const X = new Set(set);
        let ch = true;
        while (ch) {
          ch = false;
          for (const f of F) if (f.l.every((c) => X.has(c)) && f.r.some((c) => !X.has(c))) { f.r.forEach((c) => X.add(c)); ch = true; }
        }
        return X;
      };
      const cols = ['FD', 'Z after the loop', 'Preserved?'];
      const status = F.map(() => ['—', '—']);
      const rows = () => F.map((f, i) => [f.text, status[i][0], status[i][1]]);
      const frames = [], zSets = [], lost = [];
      frames.push(Object.assign({ line: 0, note: F.length ? 'Test each FD on its own, without joining the schemas.' : 'No FDs: nothing can be lost.' }, T(cols, rows(), {})));
      F.forEach((f, i) => {
        const Z = new Set(f.l);
        let grew = true;
        while (grew) {
          grew = false;
          for (const s of S) {
            const inter = [...Z].filter((c) => s.has(c));
            const cl = clos(inter);
            for (const c of cl) if (s.has(c) && !Z.has(c)) { Z.add(c); grew = true; }
          }
        }
        const ok = f.r.every((c) => Z.has(c));
        zSets.push(sortS(Z));
        if (!ok) lost.push(f.text);
        status[i] = [sortS(Z), ok ? 'yes' : 'no'];
        frames.push(Object.assign({ line: 4, note: `${f.text}: Z grows to ${sortS(Z)}. ${ok ? 'It contains the right side, so the FD is preserved.' : 'The right side is missing, so the FD is lost.'}` }, T(cols, rows(), { [`${i},2`]: ok ? 'hit' : 'miss' })));
      });
      frames.push(Object.assign({ line: 5, note: lost.length ? `Lost: ${lost.join(', ')}. The decomposition does not preserve every dependency.` : 'Every FD is preserved.' }, T(cols, rows(), {})));
      return { frames, result: { preserved: lost.length === 0, lost, zSets } };
    },
    gen(r) {
      const L = 'ABCD', n = 1 + Math.floor(r() * 2), parts = [];
      for (let i = 0; i < n; i++) parts.push(`${L[Math.floor(r() * 4)]}->${L[Math.floor(r() * 4)]}`);
      const sc = ['AB', 'BC', 'CD', 'AC', 'BD', 'ABC'];
      return { fds: parts.join(', '), schemas: sc[Math.floor(r() * sc.length)] + ', ' + sc[Math.floor(r() * sc.length)] };
    },
    tests: [
      { input: { fds: 'A->B, B->C', schemas: 'AC, BC' }, expect: { preserved: false, lost: ['A->B'], zSets: ['AC', 'BC'] } },
      { input: { fds: 'A->B, B->C', schemas: 'AB, BC' }, expect: { preserved: true, lost: [], zSets: ['ABC', 'BC'] } },
      { input: { fds: 'A->B, B->C', schemas: 'ABC' }, expect: { preserved: true, lost: [], zSets: ['ABC', 'BC'] } },
      { input: { fds: '', schemas: 'A, B' }, expect: { preserved: true, lost: [], zSets: [] } },
    ],
  });

  /* ---------- 17. 4NF decomposition by multivalued dependencies ---------- */
  function parseMvds(s) {
    const t = String(s).trim();
    if (!t) return [];
    return t.split(',').map((p) => p.trim()).filter(Boolean).map((p) => {
      const m = /^([A-Z]*)->->([A-Z]+)$/.exec(p);
      if (!m) throw new Error(`"${p}" must look like C->->T`);
      return { x: new Set(m[1].split('')), y: new Set(m[2].split('')), text: `${sortS(new Set(m[1]))}->->${sortS(new Set(m[2]))}` };
    });
  }
  A.add({
    id: 'decompose-4nf', name: '4NF decomposition by multivalued dependencies', domain: 'db', skill: 'db.normal', view: 'tree', family: 'Normal forms',
    summary: 'Split a relation until every multivalued dependency (MVD) X->->Y is trivial or X is a superkey. An MVD says that the Y values paired with an X value do not depend on the other attributes; a superkey is a set that determines the whole schema. Here there are no FDs, so the only superkey of a schema is the schema itself. An MVD X->->Y that breaks this rule is a 4NF violation, and it is removed by splitting the schema into X union Y and X union the rest. Each piece is then checked again. The tree shows the splits: the first violating MVD in the given order is used at each node.',
    complexity: [['Time', 'O(splits × MVDs × attributes)'], ['Space', 'O(schemas)']],
    code: ['start with the whole relation as one schema S', 'pop a schema S; find the first MVD X->->Y that applies to S', 'if X is inside S, X is not all of S, Y adds attributes outside X, and X ∪ Y is not all of S: a violation', '  split S into X ∪ Y and X ∪ (S − X − Y), and check both', 'done: the schemas with no violation are the 4NF decomposition'],
    inputs: [
      { key: 'attrs', label: 'Attributes of the relation (letters, e.g. CTB)', type: 'text', default: 'CTBRGW', max: 10 },
      { key: 'mvds', label: 'MVDs, comma separated (C->->T)', type: 'text', default: 'C->->T, C->->B, C->->R, C->->G', max: 80 },
    ],
    presets: [
      { label: 'C course, T teacher, B book, R room, G group, W week (default)', values: {} },
      { label: 'Two independent MVDs on four attributes', values: { attrs: 'CTBR', mvds: 'C->->T, C->->B' } },
      { label: 'No MVDs: nothing to split', values: { attrs: 'AB', mvds: '' } },
    ],
    run({ attrs, mvds }) {
      const M = parseMvds(mvds);
      const U = new Set(attrs.split(''));
      const nodes = [{ id: 'n0', label: sortS(U), children: [] }];
      const splits = [], out = [], frames = [];
      const view = (hl) => ({ view: 'tree', root: 'n0', nodes: nodes.map((n) => ({ id: n.id, label: n.label, children: n.children.slice() })), hl: hl || {} });
      frames.push(Object.assign({ line: 0, note: `Start with the whole relation ${sortS(U)}.` }, view({ n0: 'active' })));
      const rec = (id, S) => {
        const Sset = new Set(S.split(''));
        for (const m of M) {
          if (![...m.x].every((c) => Sset.has(c))) continue;
          if (m.x.size >= Sset.size) continue;
          const Yp = [...m.y].filter((c) => Sset.has(c));
          if (Yp.every((c) => m.x.has(c))) continue;
          const un = new Set([...m.x, ...Yp]);
          if (un.size === Sset.size) continue;
          const S1 = sortS(un);
          const Z = [...Sset].filter((c) => !m.x.has(c) && !Yp.includes(c));
          const S2 = sortS(new Set([...m.x, ...Z]));
          const c1 = `n${nodes.length}`, c2 = `n${nodes.length + 1}`;
          nodes.push({ id: c1, label: S1, children: [] }, { id: c2, label: S2, children: [] });
          nodes.find((n) => n.id === id).children = [c1, c2];
          const ev = `${S}: ${sortS(m.x)}->->${sortS(new Set(Yp))}`;
          splits.push(ev);
          frames.push(Object.assign({ line: 3, note: `${S} has a violation ${ev}. Split into ${S1} and ${S2}.` }, view({ [id]: 'pivot' })));
          rec(c1, S1);
          rec(c2, S2);
          return;
        }
        out.push(S);
        frames.push(Object.assign({ line: 4, note: `${S} has no violation, so it is in 4NF.` }, view({ [id]: 'final' })));
      };
      rec('n0', sortS(U));
      frames.push(Object.assign({ line: 4, note: `4NF schemas: ${out.join(', ')}.` }, view({})));
      return { frames, result: { schemas: out, splits } };
    },
    gen(r) {
      const L = 'ABCD';
      const x = L[Math.floor(r() * 2)];
      const y = L[2 + Math.floor(r() * 2)];
      return { attrs: 'ABCD'.slice(0, 3 + Math.floor(r() * 2)), mvds: `${x}->->${y}` };
    },
    tests: [
      { input: { attrs: 'CTB', mvds: 'C->->T' }, expect: { schemas: ['CT', 'BC'], splits: ['BCT: C->->T'] } },
      { input: { attrs: 'CTBR', mvds: 'C->->T, C->->B' }, expect: { schemas: ['CT', 'BC', 'CR'], splits: ['BCRT: C->->T', 'BCR: C->->B'] } },
      { input: { attrs: 'AB', mvds: '' }, expect: { schemas: ['AB'], splits: [] } },
      { input: { attrs: 'AB', mvds: 'A->->B' }, expect: { schemas: ['AB'], splits: [] } },
    ],
  });

  /* ---------- 18. linear hashing ---------- */
  A.add({
    id: 'linear-hashing', name: 'Linear hashing (round-robin splits)', domain: 'db', skill: 'db.index', view: 'array', family: 'Dynamic hashing',
    summary: 'Linear hashing grows a hash file one bucket at a time, without a full rebuild. It starts with N0 = 2 buckets and a level. The bucket to split is named by a pointer p that moves round the buckets in order, so splits are not triggered by the bucket that overflowed. For this lab the file splits when the number of keys is more than twice the number of buckets, a simple trigger; real systems often split when a bucket fills or the load grows. A key goes to bucket k mod (N0 × 2^level), or to k mod (N0 × 2^(level+1)) if that bucket is already below the pointer. When the pointer passes the end, the level goes up by one.',
    complexity: [['Insert', 'O(1) expected'], ['Split', 'O(keys in one bucket)'], ['Space', 'O(keys)']],
    code: ['bucket = k mod (N0 × 2^level); if bucket < p: bucket = k mod (N0 × 2^(level+1))', 'put k in that bucket', 'if keys > 2 × (number of buckets): split bucket p', '  move each key of bucket p to p or to the new bucket, by k mod (N0 × 2^(level+1))', '  p = p + 1; if p = N0 × 2^level: level = level + 1 and p = 0', 'done: the buckets hold the keys'],
    inputs: [
      { key: 'keys', label: 'Keys to insert, in order (0 to 99)', type: 'numbers', default: '2 4 6 1 3 5 7', min: 0, max: 12, lo: 0, hi: 99, int: true },
    ],
    presets: [
      { label: 'Seven keys: two splits, level goes up (default)', values: {} },
      { label: 'Few keys: no split yet', values: { keys: '0 1' } },
      { label: 'Keys that all share a bucket', values: { keys: '0 2 4 6 8' } },
    ],
    run({ keys }) {
      const N0 = 2;
      let L = 0, p = 0, B = [[], []];
      const splits = [], frames = [];
      const hk = (k, lv) => k % (N0 * Math.pow(2, lv));
      const view = (hl) => [{ label: 'buckets', cells: B.map((b) => (b.length ? b.join(' ') : null)), hl: hl || {}, ptr: { split: p } }];
      frames.push(Object.assign({ line: -1, note: 'Start with N0 = 2 empty buckets, level 0 and split pointer 0.', rows: view({}) }, { view: 'array' }));
      for (const k of keys) {
        let b = hk(k, L);
        if (b < p) b = hk(k, L + 1);
        B[b].push(k);
        const cnt = B.reduce((s, x) => s + x.length, 0);
        frames.push(Object.assign({ line: 1, note: `Put ${k} into bucket ${b}. ${cnt} key(s) for ${B.length} bucket(s).`, rows: view({ [b]: 'active' }) }, { view: 'array' }));
        if (cnt > 2 * B.length) {
          const nb = B.length;
          B.push([]);
          const old = B[p];
          B[p] = [];
          for (const x of old) (hk(x, L + 1) === nb ? B[nb] : B[p]).push(x);
          splits.push(p);
          frames.push(Object.assign({ line: 3, note: `Too many keys: split bucket ${p}. Its keys go to ${p} or to new bucket ${nb}, by k mod ${N0 * Math.pow(2, L + 1)}.`, rows: view({ [p]: 'compare', [nb]: 'write' }) }, { view: 'array' }));
          p += 1;
          if (p === N0 * Math.pow(2, L)) { L += 1; p = 0; }
          frames.push(Object.assign({ line: 4, note: `The split pointer moves to ${p}, level ${L}.`, rows: view({}) }, { view: 'array' }));
        }
      }
      frames.push(Object.assign({ line: 5, note: `Done: level ${L}, pointer ${p}, ${B.length} bucket(s).`, rows: view({}) }, { view: 'array' }));
      return { frames, result: { buckets: B.map((b) => b.slice()), splits, level: L, pointer: p } };
    },
    gen(r) { return { keys: H.ints(r, Math.floor(r() * 9), 0, 40) }; },
    tests: [
      { input: { keys: [2, 4, 6, 1, 3] }, expect: { buckets: [[4], [1, 3], [2, 6]], splits: [0], level: 0, pointer: 1 } },
      { input: { keys: [2, 4, 6, 1, 3, 5, 7] }, expect: { buckets: [[4], [1, 5], [2, 6], [3, 7]], splits: [0, 1], level: 1, pointer: 0 } },
      { input: { keys: [] }, expect: { buckets: [[], []], splits: [], level: 0, pointer: 0 } },
    ],
  });

  /* ---------- 19. join ordering by dynamic programming ---------- */
  A.add({
    id: 'join-order-dp', name: 'Join ordering by dynamic programming', domain: 'db', skill: 'db.algebra', view: 'table', family: 'Query optimisation',
    summary: 'Pick the order in which to join relations so that the total size of the intermediate results is smallest. This lab searches only left-deep plans, where each join adds one base relation to the result so far. Estimate the size of joining a set S of relations as the product of their sizes times the selectivity (the percentage of row pairs that match, assumed independent) of each pair of relations inside S. The best cost of a set is the cheapest way to build it from a smaller set plus one more relation, counting the size of each intermediate result. Build the sets from small to large, and remember the relation joined last so that the join order can be read back.',
    complexity: [['Time', 'O(2^n × n)'], ['Space', 'O(2^n)']],
    code: ['for each set S of relations, smallest first: size(S) = product of sizes × selectivity of each pair inside S', 'best(one relation) = 0', 'best(S) = min over r in S of best(S − r) + size(S); remember that r was joined last', 'done: follow the remembered choices back to read the join order'],
    inputs: [
      { key: 'sizes', label: 'Relation sizes, rows (1 to 4 relations)', type: 'numbers', default: '10 20 30 40', min: 1, max: 4, lo: 1, hi: 1000, int: true },
      { key: 'sel', label: 'Pair selectivities in %, for pairs (1,2) (1,3) … (n-1,n)', type: 'numbers', default: '50 100 10 100 100 20', min: 0, max: 6, lo: 1, hi: 100, int: true },
    ],
    presets: [
      { label: 'Four relations (default)', values: {} },
      { label: 'Three relations: sizes 10, 20, 30', values: { sizes: '10 20 30', sel: '50 100 10' } },
      { label: 'Single relation: nothing to join', values: { sizes: '7', sel: '' } },
    ],
    run({ sizes, sel }) {
      const n = sizes.length;
      if (sel.length !== n * (n - 1) / 2) throw new Error(`Give ${n * (n - 1) / 2} selectivity value(s) for ${n} relation(s).`);
      const pairs = [];
      for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) pairs.push([i, j]);
      const full = (1 << n) - 1;
      const pc = (m) => { let c = 0; for (let x = m; x; x &= x - 1) c++; return c; };
      const size = (m) => {
        let x = 1;
        for (let i = 0; i < n; i++) if (m & (1 << i)) x *= sizes[i];
        pairs.forEach(([i, j], idx) => { if ((m & (1 << i)) && (m & (1 << j))) x = x * sel[idx] / 100; });
        return x;
      };
      const label = (m) => '{' + [...Array(n).keys()].filter((i) => m & (1 << i)).map((i) => 'R' + (i + 1)).join(',') + '}';
      const cost = {}, choice = {};
      const cols = ['Relations joined', 'Result rows', 'Best cost', 'Joined last'];
      const rows = [], frames = [];
      frames.push(Object.assign({ line: 0, note: `${n} relation(s). Build every set of relations, smallest first.` }, T(cols, rows, {})));
      for (let m = 1; m <= full; m++) {
        const sz = R2(size(m));
        if (pc(m) === 1) {
          cost[m] = 0; choice[m] = null;
          rows.push([label(m), sz, 0, '—']);
          frames.push(Object.assign({ line: 1, note: `${label(m)} alone costs 0.` }, T(cols, rows, { [`${rows.length - 1},2`]: 'final' })));
          continue;
        }
        let best = Infinity, bestR = -1;
        for (let r = 0; r < n; r++) {
          if (!(m & (1 << r))) continue;
          const cand = cost[m ^ (1 << r)] + size(m);
          if (cand < best) { best = cand; bestR = r; }
        }
        cost[m] = best; choice[m] = bestR;
        rows.push([label(m), sz, R2(best), 'R' + (bestR + 1)]);
        frames.push(Object.assign({ line: 2, note: `${label(m)}: cheapest is to join R${bestR + 1} last, cost ${R2(best)}.` }, T(cols, rows, { [`${rows.length - 1},2`]: 'write' })));
      }
      const seq = [];
      let m = full;
      while (pc(m) > 1) { const r = choice[m]; seq.push(r); m ^= 1 << r; }
      seq.push([...Array(n).keys()].find((i) => m & (1 << i)));
      const order = seq.reverse().map((i) => 'R' + (i + 1));
      const total = full ? R2(cost[full]) : 0;
      frames.push(Object.assign({ line: 3, note: `Join order: ${order.join(' ⋈ ')}. Total intermediate cost ${total}.` }, T(cols, rows, {})));
      return { frames, result: { cost: total, order } };
    },
    gen(r) {
      const n = 1 + Math.floor(r() * 4);
      return { sizes: H.ints(r, n, 1, 50), sel: H.ints(r, n * (n - 1) / 2, 1, 100) };
    },
    tests: [
      { input: { sizes: [10, 20], sel: [50] }, expect: { cost: 100, order: ['R2', 'R1'] } },
      { input: { sizes: [10, 20, 30], sel: [50, 100, 10] }, expect: { cost: 360, order: ['R3', 'R2', 'R1'] } },
      { input: { sizes: [5, 5], sel: [100] }, expect: { cost: 25, order: ['R2', 'R1'] } },
      { input: { sizes: [7], sel: [] }, expect: { cost: 0, order: ['R1'] } },
    ],
  });

  /* ---------- 20. checkpointing and log truncation ---------- */
  A.add({
    id: 'db-checkpoint', name: 'Checkpointing and log truncation', domain: 'db', skill: 'db.txn', view: 'table', family: 'Recovery',
    summary: 'A write-ahead log records every change, so a crash can be recovered by replaying it. In this lab, without a checkpoint nothing can be dropped, so the log only grows. A checkpoint records which transactions are still active at that moment. Records before the last checkpoint can be dropped, except that an active transaction still needs its records, back to its first one, so that it can be undone. The lab uses one simple rule: the truncation point is the earliest first record of any transaction active at the last checkpoint, or the checkpoint itself if none is active. Real systems keep more detail than this, which the lab leaves out.',
    complexity: [['Time', 'O(log length)'], ['Space', 'O(active transactions)']],
    code: ['scan the log from the start; track transactions that began and have not committed', 'at each checkpoint K: remember the active transactions and where each one first wrote', 'truncate before: earliest first record of those transactions; else the checkpoint itself', 'if there is no checkpoint: nothing can be dropped', 'done: the records from the truncation point on are kept'],
    inputs: [
      { key: 'log', label: 'Log: Bn begin, Un update, Cn commit, K checkpoint (space-separated)', type: 'text', default: 'B1 U1 B2 U2 C1 K B3 U3 C2 C3', max: 60 },
    ],
    presets: [
      { label: 'One transaction still active at the checkpoint (default)', values: {} },
      { label: 'Two active, earliest first write decides', values: { log: 'B1 B2 U2 K U1 C1 C2' } },
      { label: 'Nothing active: drop up to the checkpoint', values: { log: 'B1 C1 K B2 C2 K' } },
    ],
    run({ log }) {
      const toks = log.trim() ? log.trim().split(/\s+/) : [];
      const active = new Map();
      let ck = null;
      const cols = ['#', 'Record', 'Active now', 'Can drop log before'];
      const rows = [], frames = [];
      let drop = 0;
      frames.push(Object.assign({ line: 0, note: toks.length ? `${toks.length} record(s) to read.` : 'Empty log: nothing to drop.' }, T(cols, rows, {})));
      toks.forEach((tok, i) => {
        const m = /^([BUC])(\d+)$/.exec(tok);
        let note, line = 1;
        if (tok === 'K') {
          ck = { index: i, active: [...active.keys()].sort((a, b) => a - b).map((t) => [t, active.get(t)]) };
          drop = ck.active.length ? Math.min(...ck.active.map((x) => x[1])) : i;
          note = `Checkpoint: active transactions ${ck.active.map((x) => 'T' + x[0]).join(', ') || 'none'}. Log can be dropped before record ${drop}.`;
          line = 2;
        } else if (m) {
          const t = Number(m[2]);
          if (m[1] === 'B') {
            if (active.has(t)) throw new Error(`T${t} begins twice`);
            active.set(t, i);
            note = `T${t} begins at record ${i}.`;
          } else if (!active.has(t)) {
            throw new Error(`T${t} is not active`);
          } else if (m[1] === 'U') {
            note = `T${t} updates; its first record is ${active.get(t)}.`;
          } else {
            active.delete(t);
            note = `T${t} commits and leaves the active set.`;
          }
        } else {
          throw new Error(`cannot read "${tok}"`);
        }
        rows.push([i, tok, [...active.keys()].sort((a, b) => a - b).map((t) => 'T' + t).join(' ') || 'none', ck ? drop : 0]);
        frames.push(Object.assign({ line, note }, T(cols, rows, { [`${rows.length - 1},1`]: 'active' })));
      });
      frames.push(Object.assign({ line: 4, note: `Keep records from ${ck ? drop : 0} on: ${toks.length - (ck ? drop : 0)} record(s) kept.` }, T(cols, rows, {})));
      return { frames, result: { truncateBefore: ck ? drop : 0, kept: toks.length - (ck ? drop : 0), activeAtCheckpoint: ck ? ck.active.map((x) => x[0]) : null } };
    },
    gen(r) {
      const toks = [], act = [];
      let next = 1;
      const steps = 3 + Math.floor(r() * 8);
      for (let s = 0; s < steps; s++) {
        const x = r();
        if (!act.length || x < 0.3) { toks.push('B' + next); act.push(next); next++; }
        else if (x < 0.6) toks.push('U' + act[Math.floor(r() * act.length)]);
        else if (x < 0.8) toks.push('C' + act.splice(Math.floor(r() * act.length), 1)[0]);
        else toks.push('K');
      }
      return { log: toks.join(' ') };
    },
    tests: [
      { input: { log: 'B1 U1 B2 U2 C1 K B3 U3 C2 C3' }, expect: { truncateBefore: 2, kept: 8, activeAtCheckpoint: [2] } },
      { input: { log: 'B1 C1 K B2 C2 K' }, expect: { truncateBefore: 5, kept: 1, activeAtCheckpoint: [] } },
      { input: { log: 'B1 B2 U2 K U1 C1 C2' }, expect: { truncateBefore: 0, kept: 7, activeAtCheckpoint: [1, 2] } },
      { input: { log: 'B1 U1 C1' }, expect: { truncateBefore: 0, kept: 3, activeAtCheckpoint: null } },
      { input: { log: '' }, expect: { truncateBefore: 0, kept: 0, activeAtCheckpoint: null } },
    ],
  });

  /* ---------- 21. shadow paging ---------- */
  A.add({
    id: 'shadow-paging', name: 'Shadow paging', domain: 'db', skill: 'db.txn', view: 'table', family: 'Recovery',
    summary: 'Shadow paging avoids a log. The disk holds a master page table that maps each logical page to a physical page, and that table is always consistent. A transaction changes a page by copying it to a new physical page and updating only its own current table; the master table still points at the old pages. Commit switches the master table to the current one in one step (in a real system, by atomically updating one root pointer), and the old pages are then freed. A crash or abort throws the current table away, and the master table is still correct. Here, a page written twice in one transaction is updated in place on its private copy. The lab frees a crashed transaction\'s pages at once; a real system must find them again after a crash.',
    complexity: [['Write', 'O(1) per page'], ['Commit', 'O(pages changed)'], ['Recovery', 'O(1) to discard the current table; reclaiming lost pages needs a scan in a real system']],
    code: ['master = the table on disk; current = copy of master', 'write page p: if p has no private copy: allocate a new physical page, copy, point current at it', 'commit: master = current; free the old pages that were replaced', 'crash or abort: discard current; free its private pages', 'done: master is the database'],
    inputs: [
      { key: 'ops', label: 'Operations: Wp write page p (1 to 3), C commit, X crash (space-separated)', type: 'text', default: 'W1 W2 C W1 W3 X W2 C W1 C', max: 40 },
    ],
    presets: [
      { label: 'Four transactions: commit, crash, commit, commit (default)', values: {} },
      { label: 'Write the same page twice, then crash', values: { ops: 'W3 W3 X' } },
      { label: 'Two commits', values: { ops: 'W2 C W2 C' } },
    ],
    run({ ops }) {
      const toks = ops.trim() ? ops.trim().split(/\s+/) : [];
      let master = new Map([[1, 1], [2, 2], [3, 3]]);
      let cur = new Map(master);
      let priv = new Map(); // page -> private physical page written in this transaction
      let pendingFree = [];
      let next = 4;
      const allocated = [], freed = [];
      const cols = ['Page', 'On disk (master)', 'In memory (current)'];
      const pages = () => [1, 2, 3].map((p) => [p, master.get(p), cur.get(p)]);
      const frames = [];
      frames.push(Object.assign({ line: 0, note: 'Start: master and current tables are the same. Pages 1 to 3 live in physical pages 1 to 3.' }, T(cols, pages(), {})));
      toks.forEach((tok) => {
        if (tok === 'C') {
          freed.push(...pendingFree);
          master = new Map(cur);
          pendingFree = []; priv = new Map();
          frames.push(Object.assign({ line: 2, note: `Commit: the current table becomes the master in one step. Old pages freed.` }, T(cols, pages(), {})));
          return;
        }
        if (tok === 'X') {
          for (const phys of priv.values()) freed.push(phys);
          cur = new Map(master); priv = new Map(); pendingFree = [];
          frames.push(Object.assign({ line: 3, note: 'Crash or abort: the current table is discarded. The master table is still correct.' }, T(cols, pages(), {})));
          return;
        }
        const m = /^W([1-3])$/.exec(tok);
        if (!m) throw new Error(`cannot read "${tok}"`);
        const p = Number(m[1]);
        let note;
        if (priv.has(p)) {
          note = `Page ${p} already has a private copy in this transaction: update it in place.`;
        } else {
          const phys = next++;
          allocated.push(phys);
          pendingFree.push(cur.get(p));
          priv.set(p, phys);
          cur.set(p, phys);
          note = `Write page ${p}: copy it to new physical page ${phys}. The master still points at ${master.get(p)}.`;
        }
        frames.push(Object.assign({ line: 1, note }, T(cols, pages(), { [`${p - 1},2`]: 'write' })));
      });
      frames.push(Object.assign({ line: 4, note: `Done. Disk table: ${[...master.entries()].sort((x, y) => x[0] - y[0]).map((e) => e.join('→')).join(', ')}.` }, T(cols, pages(), {})));
      return { frames, result: { table: [...master.entries()].sort((x, y) => x[0] - y[0]), allocated, freed } };
    },
    gen(r) {
      const toks = [];
      const n = 1 + Math.floor(r() * 6);
      for (let i = 0; i < n; i++) {
        const x = r();
        toks.push(x < 0.6 ? 'W' + (1 + Math.floor(r() * 3)) : x < 0.85 ? 'C' : 'X');
      }
      return { ops: toks.join(' ') };
    },
    tests: [
      { input: { ops: 'W1 W2 C W1 X' }, expect: { table: [[1, 4], [2, 5], [3, 3]], allocated: [4, 5, 6], freed: [1, 2, 6] } },
      { input: { ops: 'W3 W3 X' }, expect: { table: [[1, 1], [2, 2], [3, 3]], allocated: [4], freed: [4] } },
      { input: { ops: 'W2 C W2 C' }, expect: { table: [[1, 1], [2, 5], [3, 3]], allocated: [4, 5], freed: [2, 4] } },
      { input: { ops: '' }, expect: { table: [[1, 1], [2, 2], [3, 3]], allocated: [], freed: [] } },
    ],
  });

  /* ---------- end ---------- */
})();

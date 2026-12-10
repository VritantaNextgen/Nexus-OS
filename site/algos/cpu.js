/* Algorithm Lab, group "cpu": digital logic and computer architecture.
   Spec: docs/algo_specs/cpu.md. Contract: docs/ALGO_BRIEF.md. */
(function () {
  'use strict';
  const A = (typeof window !== 'undefined' ? window : globalThis).NXALGO;
  const { H } = A;
  const bin = (u, w) => u.toString(2).padStart(w, '0');
  const r2 = (x) => Math.round(x * 100) / 100;
  const r4 = (x) => Math.round(x * 10000) / 10000;
  const sgn = (u, w) => (u >= w / 2 ? u - w : u);
  const toU = (x, w) => ((x % w) + w) % w;

  /* ---------- ripple-carry adder ---------- */
  A.add({
    id: 'ripple-carry-adder', name: 'Ripple-carry adder', domain: 'net', skill: 'net.cpu', view: 'table', family: 'Computer arithmetic',
    summary: 'A ripple-carry adder adds two binary numbers with one full adder per bit. Bit 0, the rightmost, is added first. Its carry out feeds the full adder for bit 1, and so on up the row. Each full adder combines two input bits with the carry in and gives a sum bit and a carry out. Each carry waits for the one before it, so the final answer is only settled after the carry has rippled through every bit. This is the basic adder inside a CPU.',
    complexity: [['Time (gate delays)', 'O(n): the carry crosses one full adder per bit'], ['Gates', 'O(n): about five gates per full adder'], ['Extra space', 'O(1) beyond the n sum bits']],
    code: ['carry = carry in', 'for i from 0 to n-1 (bit 0 is rightmost):', '  sum_i = a_i XOR b_i XOR carry', '  carry out = (a_i AND b_i) OR (carry AND (a_i XOR b_i))', '  carry = carry out', 'done: sum = sum_(n-1) ... sum_0; carry out = carry'],
    inputs: [
      { key: 'a', label: 'First number a (binary, up to 8 bits)', type: 'text', default: '0101', max: 8 },
      { key: 'b', label: 'Second number b (same number of bits as a)', type: 'text', default: '0011', max: 8 },
      { key: 'cin', label: 'Carry in (0 or 1)', type: 'int', default: '0', lo: 0, hi: 1 },
    ],
    presets: [
      { label: 'Carry ripples all the way (1111 + 0001)', values: { a: '1111', b: '0001', cin: '0' } },
      { label: 'Carry in alone (0 + 0, carry 1)', values: { a: '0', b: '0', cin: '1' } },
      { label: 'Overflow (1011 + 0110 + 1)', values: { a: '1011', b: '0110', cin: '1' } },
    ],
    run({ a, b, cin }) {
      if (!/^[01]+$/.test(a) || !/^[01]+$/.test(b)) throw new Error('a and b must be binary: only 0 and 1');
      if (a.length !== b.length) throw new Error('a and b must have the same number of bits');
      const n = a.length, cols = ['Bit', 'a', 'b', 'carry in', 'sum', 'carry out'];
      const rows = Array.from({ length: n }, (_, i) => [String(i), a.charAt(n - 1 - i), b.charAt(n - 1 - i), null, null, null]);
      const frames = [];
      const push = (line, note, hl) => frames.push({ line, note, cols, rows: rows.map((r) => r.slice()), hl: hl || {} });
      const sums = Array(n).fill(0);
      let carry = cin;
      push(-1, `Bit 0 is the rightmost digit. Each row is one full adder. The carry in is ${cin}.`);
      for (let i = 0; i < n; i++) {
        const ai = Number(rows[i][1]), bi = Number(rows[i][2]);
        rows[i][3] = String(carry);
        push(1, `Bit ${i}: a = ${ai}, b = ${bi}, carry in = ${carry}. Add the three bits.`, { [`${i},1`]: 'compare', [`${i},2`]: 'compare', [`${i},3`]: 'compare' });
        const s = ai ^ bi ^ carry;
        sums[i] = s;
        rows[i][4] = String(s);
        push(2, `The sum bit is ${ai} XOR ${bi} XOR ${carry} = ${s}.`, { [`${i},4`]: 'write' });
        const co = (ai & bi) | (carry & (ai ^ bi));
        rows[i][5] = String(co);
        const tail = i < n - 1 ? `It becomes the carry in for bit ${i + 1}.` : 'It is the final carry out.';
        push(3, `The carry out is ${co}: it is 1 when at least two of the three bits are 1. ${tail}`, { [`${i},5`]: 'write' });
        carry = co;
      }
      const sum = sums.slice().reverse().join('');
      frames.push({ line: 5, note: `Done. Read the sum from bit ${n - 1} down to bit 0: ${sum}. The carry out is ${carry}.`, cols, rows: rows.map((r) => r.slice()), hl: {}, vars: { sum, carry_out: carry } });
      return { frames, result: { sum, carryOut: carry } };
    },
    gen(r) {
      const n = 1 + Math.floor(r() * 6);
      const bits = () => Array.from({ length: n }, () => (r() < 0.5 ? '0' : '1')).join('');
      return { a: bits(), b: bits(), cin: Math.floor(r() * 2) };
    },
    tests: [
      { input: { a: '0101', b: '0011', cin: 0 }, expect: { sum: '1000', carryOut: 0 } },
      { input: { a: '1111', b: '0001', cin: 0 }, expect: { sum: '0000', carryOut: 1 } },
      { input: { a: '0', b: '0', cin: 1 }, expect: { sum: '1', carryOut: 0 } },
      { input: { a: '1011', b: '0110', cin: 1 }, expect: { sum: '0010', carryOut: 1 } },
    ],
  });

  /* ---------- table: Booth's multiplication ---------- */
  A.add({
    id: 'booth', name: "Booth's multiplication", domain: 'net', skill: 'net.cpu', view: 'table', family: 'Computer arithmetic',
    summary: "Booth's algorithm multiplies two signed numbers in two's complement. It looks at the pair of bits (Q0, Q-1) at the bottom of the multiplier. The pair 10 marks the lowest 1 of a run of ones, so the multiplicand is subtracted. The pair 01 marks the first 0 above a run, so it is added. Between these steps the registers shift right arithmetically, which keeps the sign. A long run of ones therefore costs two operations, not one per bit.",
    complexity: [['Time', 'O(n) steps, n = bits per number'], ['Space', 'O(n): registers A, Q, Q-1 and M; A has n + 1 bits, because the multiplicand −2^(n−1) overflows an n-bit A (for example −8 with 4 bits)'], ['Operands', 'signed two\'s complement']],
    code: ['A = 0 (n+1 bits); Q = multiplier; Q-1 = 0; M = multiplicand', 'repeat n times:', '  look at the pair (Q0, Q-1): 00 and 11 do nothing', '  if (Q0, Q-1) = (1, 0): A = A - M', '  if (Q0, Q-1) = (0, 1): A = A + M', '  arithmetic shift right A, Q and Q-1 by one bit', 'done: product = low n bits of A, then Q (2n bits, two\'s complement)'],
    inputs: [
      { key: 'bits', label: 'Bits per number n (2 to 6)', type: 'int', default: '4', lo: 2, hi: 6 },
      { key: 'm', label: 'Multiplicand M (signed)', type: 'int', default: '3', lo: -32, hi: 31 },
      { key: 'q', label: 'Multiplier Q (signed)', type: 'int', default: '-2', lo: -32, hi: 31 },
    ],
    presets: [
      { label: 'Two negatives: -3 × -5', values: { bits: '4', m: '-3', q: '-5' } },
      { label: 'Worst case: -8 × -8', values: { bits: '4', m: '-8', q: '-8' } },
      { label: 'Zero multiplier: 7 × 0', values: { bits: '4', m: '7', q: '0' } },
    ],
    run({ bits: n, m, q }) {
      const half = 2 ** (n - 1), wQ = 2 ** n, wA = 2 ** (n + 1);
      if (m < -half || m > half - 1 || q < -half || q > half - 1) throw new Error(`m and q must fit in ${n} bits: from ${-half} to ${half - 1}`);
      const mA = toU(m, wA);
      let Aa = 0, Q = toU(q, wQ), Qm1 = 0;
      const cols = ['Cycle', 'Q0 Q-1', 'Step', 'A (n+1 bits)', 'Q', 'Q-1'];
      const vars = { M: `${bin(toU(m, wQ), n)} = ${m}`, n };
      const rows = [], frames = [];
      const push = (line, note, hl, row, extra) => {
        if (row) rows.push(row);
        frames.push(Object.assign({ line, note, cols, rows: rows.map((r) => r.slice()), hl: hl || {}, vars }, extra || {}));
      };
      push(0, `Load the registers. A = 0 with ${n + 1} bits, Q = ${bin(Q, n)} (the multiplier, ${q}), Q-1 = 0, and M = ${m}.`, {}, ['0', '', 'start', bin(Aa, n + 1), bin(Q, n), '0']);
      for (let c = 1; c <= n; c++) {
        const pair = `${Q & 1}${Qm1}`;
        const ri = rows.length;
        const hl = { [`${ri},1`]: 'compare' };
        let op, line, note;
        if (pair === '10') {
          Aa = toU(Aa - mA, wA); op = '10: A = A − M'; line = 3; hl[`${ri},3`] = 'write';
          note = `Pair 10 is the lowest 1 of a run of ones, so A = A − M. A is now ${sgn(Aa, wA)}.`;
        } else if (pair === '01') {
          Aa = toU(Aa + mA, wA); op = '01: A = A + M'; line = 4; hl[`${ri},3`] = 'write';
          note = `Pair 01 is the first 0 above a run of ones, so A = A + M. A is now ${sgn(Aa, wA)}.`;
        } else {
          op = `${pair}: nothing to add`; line = 2;
          note = `Pair ${pair}: the two bits match, so A does not change.`;
        }
        push(line, note, hl, [String(c), pair, op, bin(Aa, n + 1), bin(Q, n), String(Qm1)]);
        const Anew = (Aa >> 1) | (Aa & 2 ** n);
        const Qnew = (Q >> 1) | ((Aa & 1) << (n - 1));
        const Qm1new = Q & 1;
        Aa = Anew; Q = Qnew; Qm1 = Qm1new;
        const r2i = rows.length;
        push(5, 'Shift A, Q and Q-1 right by one bit. A keeps its sign bit. The lowest bit of A moves into the top of Q, and the old Q0 moves into Q-1.',
          { [`${r2i},4`]: 'write', [`${r2i},5`]: 'write' }, ['', '', 'shift right', bin(Aa, n + 1), bin(Q, n), String(Qm1)]);
      }
      const lowA = Aa & (wQ - 1);
      let prod = lowA * wQ + Q;
      if (prod >= (wQ * wQ) / 2) prod -= wQ * wQ;
      push(6, `Done. The product is the low ${n} bits of A followed by Q: ${bin(lowA, n)} ${bin(Q, n)}, which is ${prod}.`, {}, ['', '', 'product', bin(Aa, n + 1), bin(Q, n), String(Qm1)], { vars: Object.assign({ product: prod }, vars) });
      return { frames, result: { product: prod } };
    },
    gen(r) {
      const n = 2 + Math.floor(r() * 4), half = 2 ** (n - 1);
      const pick = () => Math.floor(r() * (2 * half)) - half;
      return { bits: n, m: pick(), q: pick() };
    },
    tests: [
      { input: { bits: 4, m: 3, q: -2 }, expect: { product: -6 } },
      { input: { bits: 4, m: -8, q: -8 }, expect: { product: 64 } },
      { input: { bits: 2, m: 0, q: -1 }, expect: { product: 0 } },
      { input: { bits: 2, m: -2, q: 1 }, expect: { product: -2 } },
    ],
  });

  /* ---------- restoring division ---------- */
  A.add({
    id: 'restoring-division', name: 'Restoring division', domain: 'net', skill: 'net.cpu', view: 'table', family: 'Computer arithmetic',
    summary: 'Restoring division divides an unsigned n-bit dividend by a divisor, one quotient bit at a time. The registers A (the remainder so far) and Q (the dividend, which fills up with quotient bits) are shifted left together. Then the divisor M is subtracted from A. If the result is negative, the subtraction did not fit, so A is restored by adding M back and the quotient bit is 0. Otherwise the result stays and the quotient bit is 1.',
    complexity: [['Time', 'O(n) subtract-and-shift steps'], ['Space', 'O(n): registers Q and M, and A with n + 1 bits (the partial remainder needs one extra bit)'], ['Operands', 'unsigned integers']],
    code: ['A = 0; Q = dividend; M = divisor', 'repeat n times:', '  shift A and Q left together (A takes the top bit of Q)', '  A = A - M', '  if A < 0: restore A (A = A + M); the quotient bit is 0', '  else: the quotient bit is 1', 'done: quotient = Q, remainder = A'],
    inputs: [
      { key: 'bits', label: 'Bits per number n (1 to 8)', type: 'int', default: '4', lo: 1, hi: 8 },
      { key: 'dividend', label: 'Dividend (0 up to 2^n - 1)', type: 'int', default: '13', lo: 0, hi: 255 },
      { key: 'divisor', label: 'Divisor (1 up to 2^n - 1)', type: 'int', default: '4', lo: 1, hi: 255 },
    ],
    presets: [
      { label: 'Textbook: 13 ÷ 4', values: { bits: '4', dividend: '13', divisor: '4' } },
      { label: 'Dividend smaller than divisor: 5 ÷ 9 in 4 bits', values: { bits: '4', dividend: '5', divisor: '9' } },
      { label: 'Divide by one: 15 ÷ 1', values: { bits: '4', dividend: '15', divisor: '1' } },
    ],
    run({ bits: n, dividend, divisor }) {
      const top = 2 ** n;
      if (dividend < 0 || dividend >= top) throw new Error(`the dividend must be from 0 to ${top - 1} for ${n} bits`);
      if (divisor < 1 || divisor >= top) throw new Error(`the divisor must be from 1 to ${top - 1} for ${n} bits`);
      const cols = ['Cycle', 'Step', 'A (n+1 bits)', 'Q'];
      const vars = { M: `${bin(divisor, n)} = ${divisor}`, n };
      const rows = [], frames = [];
      let A = 0, Q = dividend;
      const qStr = (lsb) => bin(Q, n).slice(0, n - 1) + (lsb === null ? '_' : String(lsb));
      const push = (line, note, hl, row, extra) => {
        if (row) rows.push(row);
        frames.push(Object.assign({ line, note, cols, rows: rows.map((r) => r.slice()), hl: hl || {}, vars }, extra || {}));
      };
      push(0, `Start with A = 0 (the remainder so far), Q = ${bin(Q, n)} (the dividend), and M = ${divisor}.`, {}, ['', 'start', bin(A, n + 1), bin(Q, n)]);
      for (let k = 1; k <= n; k++) {
        const bit = (Q >> (n - 1)) & 1;
        A = A * 2 + bit;
        Q = (Q * 2) % top;
        push(2, `Shift A and Q left together. A takes the top bit of Q (${bit}). The lowest bit of Q is still empty, shown as _.`,
          { [`${rows.length},2`]: 'write' }, [String(k), 'shift left', bin(A, n + 1), qStr(null)]);
        const d = A - divisor;
        push(3, `Subtract: A − M = ${A} − ${divisor} = ${d}.`,
          { [`${rows.length},2`]: 'compare' }, [String(k), 'A − M', String(d), qStr(null)]);
        if (d < 0) {
          push(4, `${d} is negative, so M did not fit. Restore A by adding M back (A stays ${A}) and write 0 as the quotient bit.`,
            {}, [String(k), 'restore A, bit 0', bin(A, n + 1), qStr(0)]);
        } else {
          A = d;
          Q = Q + 1;
          push(5, `${d} is not negative, so keep it: A = ${d}. Write 1 as the quotient bit.`,
            {}, [String(k), 'keep A, bit 1', bin(A, n + 1), qStr(1)]);
        }
      }
      push(6, `Done. Quotient ${Q}, remainder ${A}. Check: ${divisor} × ${Q} + ${A} = ${dividend}.`,
        {}, ['', 'done', bin(A, n + 1), bin(Q, n)], { vars: Object.assign({ quotient: Q, remainder: A }, vars) });
      return { frames, result: { quotient: Q, remainder: A } };
    },
    gen(r) {
      const n = 1 + Math.floor(r() * 5), top = 2 ** n;
      return { bits: n, dividend: Math.floor(r() * top), divisor: 1 + Math.floor(r() * (top - 1)) };
    },
    tests: [
      { input: { bits: 4, dividend: 13, divisor: 4 }, expect: { quotient: 3, remainder: 1 } },
      { input: { bits: 4, dividend: 0, divisor: 5 }, expect: { quotient: 0, remainder: 0 } },
      { input: { bits: 3, dividend: 7, divisor: 1 }, expect: { quotient: 7, remainder: 0 } },
      { input: { bits: 4, dividend: 15, divisor: 15 }, expect: { quotient: 1, remainder: 0 } },
    ],
  });

  /* ---------- table: direct-mapped cache ---------- */
  A.add({
    id: 'cache-direct', name: 'Direct-mapped cache hits and misses', domain: 'net', skill: 'net.cpu', view: 'table', family: 'Memory hierarchy',
    summary: 'A direct-mapped cache gives every memory block exactly one line to live in. A byte address splits into three parts: the offset (the byte inside a block), the index (which line), and the tag (which block is stored there). On each access the line named by the index is checked. If it is valid and its tag matches, that is a hit. Otherwise it is a miss, and the new block replaces whatever was there. Two addresses with the same index keep evicting each other, which is a conflict miss.',
    complexity: [['Lookup time', 'O(1): one line is checked'], ['Space', 'O(2^index) lines'], ['Miss types', 'compulsory, conflict']],
    code: ['offset bits = b; index bits = s; tag = the rest of the 8-bit address', 'for each address a:', '  set = (a >> b) AND (2^s - 1); tag = a >> (b + s)', '  if line[set] is valid and its tag == tag: hit', '  else: miss; load the block; line[set] = valid, tag', 'done: count hits and misses'],
    inputs: [
      { key: 'offset', label: 'Offset bits (block size = 2^offset bytes)', type: 'int', default: '2', lo: 0, hi: 3 },
      { key: 'index', label: 'Index bits (number of lines = 2^index)', type: 'int', default: '2', lo: 0, hi: 3 },
      { key: 'addresses', label: 'Byte addresses, 0 to 255', type: 'numbers', default: '0 4 8 0 16 64 4 0', max: 12, int: true, lo: 0, hi: 255 },
    ],
    presets: [
      { label: 'Spatial locality (one block serves 0 to 3)', values: { offset: '2', index: '2', addresses: '0 1 2 3 4' } },
      { label: 'Conflict misses (16 and 0 share a line)', values: { offset: '2', index: '2', addresses: '0 16 0 16 0 16' } },
    ],
    run({ offset: b, index: s, addresses }) {
      const nSets = 2 ** s;
      const lines = Array.from({ length: nSets }, () => ({ valid: false, tag: 0 }));
      const cols = ['#', 'Address', 'Binary', 'Set', 'Tag', 'Result'];
      const setCols = ['Set', 'Valid', 'Tag'];
      const rows = [], frames = [], outcomes = [];
      let hits = 0, misses = 0;
      const lineRows = () => lines.map((ln, i) => [String(i), ln.valid ? '1' : '0', ln.valid ? String(ln.tag) : '—']);
      const push = (line, note, hl, alsoHl, extra) => frames.push(Object.assign({
        line, note, cols, rows: rows.map((r) => r.slice()), hl: hl || {},
        also: [{ view: 'table', title: 'Cache lines', cols: setCols, rows: lineRows(), hl: alsoHl || {} }],
        vars: { hits, misses },
      }, extra || {}));
      push(-1, `The cache starts empty: every line is invalid. Offset = ${b} bits, index = ${s} bits, so there are ${nSets} lines.`, {}, {});
      addresses.forEach((a) => {
        const set = (a >> b) & (nSets - 1), tag = a >> (b + s), bits8 = bin(a, 8);
        const ri = rows.length;
        rows.push([String(ri + 1), String(a), bits8, String(set), String(tag), '…']);
        push(2, `Address ${a} is ${bits8}. Its index picks line ${set}, and its tag is ${tag}.`,
          { [`${ri},3`]: 'compare' }, { [`${set},0`]: 'compare' });
        const ln = lines[set];
        if (ln.valid && ln.tag === tag) {
          hits++; outcomes.push('hit'); rows[ri][5] = 'hit';
          push(3, `Line ${set} is valid and holds tag ${ln.tag}, so this is a hit.`, { [`${ri},5`]: 'hit' }, { [`${set},2`]: 'hit' });
        } else {
          const note = ln.valid ? `Line ${set} holds tag ${ln.tag}, which does not match, so this is a miss. The new block replaces it.` : `Line ${set} is empty, so this is a miss. Load the block.`;
          misses++; outcomes.push('miss'); rows[ri][5] = 'miss';
          ln.valid = true; ln.tag = tag;
          push(4, note, { [`${ri},5`]: 'miss' }, { [`${set},2`]: 'write' });
        }
      });
      push(5, `Done: ${hits} hit${hits === 1 ? '' : 's'} and ${misses} miss${misses === 1 ? '' : 'es'}.`, {}, {}, { vars: { hits, misses } });
      return { frames, result: { outcomes, hits, misses } };
    },
    gen(r) {
      const k = Math.floor(r() * 11);
      return { offset: Math.floor(r() * 3), index: Math.floor(r() * 3), addresses: H.ints(r, k, 0, 63) };
    },
    tests: [
      { input: { offset: 2, index: 2, addresses: [0, 4, 8, 0, 16, 64, 4, 0] }, expect: { outcomes: ['miss', 'miss', 'miss', 'hit', 'miss', 'miss', 'hit', 'miss'], hits: 2, misses: 6 } },
      { input: { offset: 0, index: 0, addresses: [5, 5, 6, 5] }, expect: { outcomes: ['miss', 'hit', 'miss', 'miss'], hits: 1, misses: 3 } },
      { input: { offset: 3, index: 3, addresses: [0, 255] }, expect: { outcomes: ['miss', 'miss'], hits: 0, misses: 2 } },
      { input: { offset: 2, index: 2, addresses: [] }, expect: { outcomes: [], hits: 0, misses: 0 } },
    ],
  });

  /* ---------- table: set-associative cache with LRU ---------- */
  A.add({
    id: 'cache-set-assoc', name: 'Set-associative cache with LRU', domain: 'net', skill: 'net.cpu', view: 'table', family: 'Memory hierarchy',
    summary: 'A set-associative cache groups its lines into sets, and a block may sit in any line of its set. The index picks the set, and the tag is searched among that set\'s lines. On a miss, a free line is used if there is one. If the set is full, the least recently used (LRU) line is evicted. Every access marks the line it touches as most recently used. This reduces conflict misses compared with a direct-mapped cache, but it does not remove them: a set with more blocks than ways still evicts.',
    complexity: [['Lookup time', 'O(ways): every line in one set is compared'], ['Space', 'O(2^index × ways) lines'], ['Replacement', 'LRU: the line unused for the longest time']],
    code: ['every line starts invalid; time = 0', 'for each address a (time = 1, 2, ...):', '  set = index bits of a; tag = tag bits of a', '  if a valid line in the set has this tag: hit; mark it used now', '  else miss: if a line is free, use the lowest-numbered free way', '  else evict the least recently used line; load the block', 'done: hits, misses and evictions'],
    inputs: [
      { key: 'offset', label: 'Offset bits (block size = 2^offset bytes)', type: 'int', default: '0', lo: 0, hi: 3 },
      { key: 'index', label: 'Index bits (number of sets = 2^index)', type: 'int', default: '0', lo: 0, hi: 3 },
      { key: 'ways', label: 'Ways per set (1 to 4)', type: 'int', default: '2', lo: 1, hi: 4 },
      { key: 'addresses', label: 'Byte addresses, 0 to 255', type: 'numbers', default: '1 2 1 3 2 1', max: 12, int: true, lo: 0, hi: 255 },
    ],
    presets: [
      { label: 'Two ways keep both blocks', values: { offset: '0', index: '0', ways: '2', addresses: '1 2 1 2 1 2' } },
      { label: 'One way thrashes', values: { offset: '0', index: '0', ways: '1', addresses: '1 2 1 2 1 2' } },
    ],
    run({ offset: b, index: s, ways: w, addresses }) {
      const nSets = 2 ** s;
      const sets = Array.from({ length: nSets }, () => Array.from({ length: w }, () => ({ valid: false, tag: 0, used: 0 })));
      const lruWay = (ws) => ws.reduce((best, x, k) => (x.used < ws[best].used ? k : best), 0);
      const cols = ['#', 'Address', 'Set', 'Tag', 'Result', 'Evicted tag'];
      const wayCols = ['Set', ...Array.from({ length: w }, (_, k) => `Way ${k}`), 'Next miss uses'];
      const wayRows = () => sets.map((ws, i) => {
        const free = ws.findIndex((x) => !x.valid);
        return [String(i), ...ws.map((x) => (x.valid ? `${x.tag} (used ${x.used})` : '—')), `way ${free >= 0 ? free : lruWay(ws)}`];
      });
      const rows = [], frames = [], outcomes = [];
      let hits = 0, misses = 0, evictions = 0;
      const push = (line, note, hl, alsoHl, extra) => frames.push(Object.assign({
        line, note, cols, rows: rows.map((r) => r.slice()), hl: hl || {},
        also: [{ view: 'table', title: 'Sets', cols: wayCols, rows: wayRows(), hl: alsoHl || {} }],
        vars: { hits, misses, evictions },
      }, extra || {}));
      push(-1, `Each set has ${w} way${w === 1 ? '' : 's'}. Free ways are filled first, then the least recently used way is evicted.`, {}, {});
      addresses.forEach((a, k) => {
        const t = k + 1, set = (a >> b) & (nSets - 1), tag = a >> (b + s), ws = sets[set];
        const ri = rows.length;
        rows.push([String(t), String(a), String(set), String(tag), '…', '']);
        push(2, `Time ${t}: address ${a} maps to set ${set} with tag ${tag}.`, { [`${ri},2`]: 'compare' }, { [`${set},0`]: 'compare' });
        const hitWay = ws.findIndex((x) => x.valid && x.tag === tag);
        if (hitWay >= 0) {
          ws[hitWay].used = t; hits++; outcomes.push('hit');
          rows[ri][4] = 'hit';
          push(3, `Way ${hitWay} holds tag ${tag}, so this is a hit. It becomes the most recently used line.`, { [`${ri},4`]: 'hit' }, { [`${set},${hitWay + 1}`]: 'hit' });
        } else {
          misses++; outcomes.push('miss'); rows[ri][4] = 'miss';
          const free = ws.findIndex((x) => !x.valid);
          if (free >= 0) {
            ws[free] = { valid: true, tag, used: t };
            push(4, `No way holds tag ${tag}, so this is a miss. Way ${free} is free, so the block goes there.`, { [`${ri},4`]: 'miss' }, { [`${set},${free + 1}`]: 'write' });
          } else {
            const v = lruWay(ws), old = ws[v].tag;
            evictions++; rows[ri][5] = String(old);
            ws[v] = { valid: true, tag, used: t };
            push(5, `No way holds tag ${tag}, so this is a miss. The set is full, so way ${v} (tag ${old}) is evicted: it was used least recently.`, { [`${ri},4`]: 'miss', [`${ri},5`]: 'removed' }, { [`${set},${v + 1}`]: 'write' });
          }
        }
      });
      push(6, `Done: ${hits} hit${hits === 1 ? '' : 's'}, ${misses} miss${misses === 1 ? '' : 'es'} and ${evictions} eviction${evictions === 1 ? '' : 's'}.`, {}, {}, { vars: { hits, misses, evictions } });
      return { frames, result: { outcomes, hits, misses, evictions } };
    },
    gen(r) {
      const k = Math.floor(r() * 11);
      return { offset: Math.floor(r() * 3), index: Math.floor(r() * 3), ways: 1 + Math.floor(r() * 4), addresses: H.ints(r, k, 0, 31) };
    },
    tests: [
      { input: { offset: 0, index: 0, ways: 2, addresses: [1, 2, 1, 3, 2, 1] }, expect: { outcomes: ['miss', 'miss', 'hit', 'miss', 'miss', 'miss'], hits: 1, misses: 5, evictions: 3 } },
      { input: { offset: 0, index: 0, ways: 2, addresses: [] }, expect: { outcomes: [], hits: 0, misses: 0, evictions: 0 } },
      { input: { offset: 0, index: 0, ways: 1, addresses: [0, 0] }, expect: { outcomes: ['miss', 'hit'], hits: 1, misses: 1, evictions: 0 } },
      { input: { offset: 0, index: 1, ways: 1, addresses: [0, 1, 2, 3, 0] }, expect: { outcomes: ['miss', 'miss', 'miss', 'miss', 'miss'], hits: 0, misses: 5, evictions: 3 } },
    ],
  });

  /* ---------- table: two-bit branch predictor ---------- */
  A.add({
    id: 'branch-predictor', name: 'Two-bit branch predictor', domain: 'net', skill: 'net.cpu', view: 'table', family: 'Pipelining',
    summary: 'A two-bit predictor guesses whether a branch will be taken, using a counter from 0 to 3. Counters 2 and 3 predict taken, and counters 0 and 1 predict not taken. After each real outcome the counter moves one step toward it, and it stops at the ends. A single surprise therefore does not flip a strong prediction (a counter at 0 or 3). Each wrong guess makes the pipeline flush the instructions fetched after the branch, which wastes cycles, so a good predictor saves many.',
    complexity: [['Time per branch', 'O(1): one counter read and one update'], ['Space', 'two bits per branch entry'], ['Accuracy', 'strong on loops, weak on alternating patterns']],
    code: ['counter = start state (0 to 3); T = taken, N = not taken', 'for each branch outcome:', '  predict T if counter >= 2, else N', '  compare the prediction with the actual outcome', '  taken: counter = min(3, counter + 1)', '  not taken: counter = max(0, counter - 1)', 'done: report predictions and the number correct'],
    inputs: [
      { key: 'outcomes', label: 'Outcomes, T (taken) or N (not taken)', type: 'text', default: 'TTNTTNTTNN', max: 24 },
      { key: 'start', label: 'Starting counter', type: 'choice', default: '1', options: [['0', '0 (strongly not taken)'], ['1', '1 (weakly not taken)'], ['2', '2 (weakly taken)'], ['3', '3 (strongly taken)']] },
    ],
    presets: [
      { label: 'Loop: taken nine times, then not taken', values: { outcomes: 'TTTTTTTTTN', start: '0' } },
      { label: 'Alternating outcomes', values: { outcomes: 'TNTNTNTN', start: '1' } },
    ],
    run({ outcomes, start }) {
      const seq = outcomes.toUpperCase();
      if (!/^[TN]*$/.test(seq)) throw new Error('outcomes: use only T (taken) and N (not taken)');
      let c = Number(start);
      const cols = ['#', 'Actual', 'Counter before', 'Predicted', 'Result', 'Counter after'];
      const rows = [], frames = [], preds = [];
      let correct = 0, wrong = 0;
      const push = (line, note, hl, extra) => frames.push(Object.assign({ line, note, cols, rows: rows.map((r) => r.slice()), hl: hl || {} }, extra || {}));
      push(0, `Start with counter ${c}. Counters 0 and 1 predict N, and counters 2 and 3 predict T.`, {});
      for (let i = 0; i < seq.length; i++) {
        const ch = seq.charAt(i), before = c, pred = c >= 2 ? 'T' : 'N', ok = pred === ch;
        preds.push(pred);
        const ri = rows.length;
        rows.push([String(i + 1), ch, String(before), pred, '', '']);
        push(2, `The counter is ${before}, so predict ${pred}.`, { [`${ri},2`]: 'compare', [`${ri},3`]: 'compare' });
        if (ok) { correct++; rows[ri][4] = 'correct'; } else { wrong++; rows[ri][4] = 'wrong'; }
        push(3, `The actual outcome is ${ch}. ${ok ? 'The prediction was right.' : 'The prediction was wrong.'}`, { [`${ri},4`]: ok ? 'done' : 'miss' });
        if (ch === 'T') c = Math.min(3, c + 1); else c = Math.max(0, c - 1);
        rows[ri][5] = String(c);
        push(ch === 'T' ? 4 : 5, ch === 'T' ? `Taken: the counter goes up to ${c}. It never goes above 3.` : `Not taken: the counter goes down to ${c}. It never goes below 0.`, { [`${ri},5`]: 'write' });
      }
      push(6, `Done. ${correct} correct and ${wrong} wrong out of ${seq.length} predictions.`, {}, { vars: { correct, wrong } });
      return { frames, result: { predictions: preds.join(''), correct, wrong } };
    },
    gen(r) {
      const k = Math.floor(r() * 13);
      let s = '';
      for (let i = 0; i < k; i++) s += r() < 0.6 ? 'T' : 'N';
      return { outcomes: s, start: String(Math.floor(r() * 4)) };
    },
    tests: [
      { input: { outcomes: 'TTNTTN', start: '0' }, expect: { predictions: 'NNTNTT', correct: 1, wrong: 5 } },
      { input: { outcomes: 'TTTN', start: '3' }, expect: { predictions: 'TTTT', correct: 3, wrong: 1 } },
      { input: { outcomes: 'TNTN', start: '1' }, expect: { predictions: 'NTNT', correct: 0, wrong: 4 } },
      { input: { outcomes: '', start: '2' }, expect: { predictions: '', correct: 0, wrong: 0 } },
    ],
  });

  /* ---------- table: five-stage pipeline with stalls and forwarding ---------- */
  A.add({
    id: 'pipeline-hazards', name: 'Five-stage pipeline with stalls and forwarding', domain: 'net', skill: 'net.cpu', view: 'table', family: 'Pipelining',
    summary: 'A five-stage pipeline (IF, ID, EX, MEM, WB) overlaps the work of several instructions, so one instruction finishes each cycle once the pipe is full. A read-after-write hazard happens when an instruction needs a register that an earlier one has not yet written. Without forwarding, the consumer waits until the value is in the register file. With forwarding, the value is passed straight from the producer\'s EX or MEM output, so only a load followed at once by its user must stall.',
    complexity: [['Ideal time', 'n + 4 cycles for n instructions'], ['Stall cost', 'each stall cycle delays every later instruction'], ['Scope', 'read-after-write hazards only, in-order issue']],
    code: ['for each instruction, in program order:', '  IF: fetch; it waits while the instruction ahead is still in ID', '  ID: decode and read registers; it waits for its operands', '  EX: compute the result, or the address for lw', '  MEM: memory access (lw reads memory here)', '  WB: write the register (the write happens in the first half of the cycle)', 'stall rule with forwarding: wait until the value leaves EX (ALU) or MEM (lw)', 'stall rule without forwarding: wait until the producer has written WB', 'done: cycles = cycle of the last WB; stalls = extra EX gaps'],
    inputs: [
      { key: 'program', label: 'Program: add rd rs rt or lw rd rs, separated by ;', type: 'text', default: 'lw r1 r2; add r3 r1 r4; add r5 r3 r6', max: 120 },
      { key: 'forwarding', label: 'Forwarding', type: 'choice', default: 'on', options: [['on', 'On'], ['off', 'Off']] },
    ],
    presets: [
      { label: 'Back-to-back ALU use (forwarding on: no stall)', values: { program: 'add r1 r2 r3; add r4 r1 r5', forwarding: 'on' } },
      { label: 'Load then use (forwarding off: two stalls)', values: { program: 'lw r1 r2; add r3 r1 r4', forwarding: 'off' } },
      { label: 'Independent instructions (no stall)', values: { program: 'add r1 r2 r3; add r4 r5 r6', forwarding: 'off' } },
    ],
    run({ program, forwarding }) {
      const fwd = forwarding === 'on';
      const reg = (t) => { if (!/^r\d+$/.test(t)) throw new Error(`"${t}" is not a register: use r1, r2, and so on`); return t; };
      const ins = program.split(';').map((s) => s.trim()).filter(Boolean).map((text, i) => {
        const t = text.toLowerCase().split(/[\s,]+/).filter(Boolean);
        if (t[0] === 'add' && t.length === 4) return { text: `add ${reg(t[1])} ${reg(t[2])} ${reg(t[3])}`, load: false, dst: t[1], src: [t[2], t[3]] };
        if (t[0] === 'lw' && t.length === 3) return { text: `lw ${reg(t[1])} ${reg(t[2])}`, load: true, dst: t[1], src: [t[2]] };
        throw new Error(`instruction ${i + 1}: write "add rd rs rt" or "lw rd rs"`);
      });
      const N = ins.length;
      const producerOf = (i, r) => { for (let j = i - 1; j >= 0; j--) if (ins[j].dst === r) return j; return -1; };
      const need = (p) => (fwd ? (ins[p].load ? 2 : 1) : 3);
      const IF = [], FID = [], E = [];
      for (let i = 0; i < N; i++) {
        IF[i] = i === 0 ? 1 : Math.max(IF[i - 1] + 1, FID[i - 1]);
        FID[i] = Math.max(IF[i] + 1, i ? E[i - 1] : 0);
        let e = Math.max(FID[i] + 1, i ? E[i - 1] + 1 : 0);
        ins[i].src.forEach((r) => { const p = producerOf(i, r); if (p >= 0) e = Math.max(e, E[p] + need(p)); });
        E[i] = e;
      }
      const cycles = N ? E[N - 1] + 2 : 0;
      const stalls = N ? E[N - 1] - E[0] - (N - 1) : 0;
      const stage = (i, c) => {
        if (c < IF[i]) return '';
        if (c === IF[i]) return 'IF';
        if (c < FID[i]) return 'stall';
        if (c === FID[i]) return 'ID';
        if (c < E[i]) return 'stall';
        if (c === E[i]) return 'EX';
        if (c === E[i] + 1) return 'MEM';
        if (c === E[i] + 2) return 'WB';
        return '';
      };
      const cols = Array.from({ length: cycles }, (_, k) => `${k + 1}`);
      const rows = [], labels = [], frames = [];
      const push = (line, note, hl, extra) => frames.push(Object.assign({ line, note, cols, rows: rows.map((r) => r.slice()), rowLabels: labels.slice(), corner: 'Instruction', hl: hl || {} }, extra || {}));
      push(-1, N ? `Read the program. One instruction enters IF per cycle unless a hazard stalls it. Forwarding is ${fwd ? 'on' : 'off'}.` : 'There are no instructions, so nothing runs.', {});
      for (let i = 0; i < N; i++) {
        const row = [], hl = {};
        for (let c = 1; c <= cycles; c++) {
          const s = stage(i, c);
          row.push(s);
          if (s === 'stall') hl[`${i},${c - 1}`] = 'miss';
          if (s === 'EX') hl[`${i},${c - 1}`] = 'active';
        }
        rows.push(row); labels.push(ins[i].text);
        const stall = i ? E[i] - E[i - 1] - 1 : 0;
        let bind = null;
        ins[i].src.forEach((r) => { const p = producerOf(i, r); if (p >= 0 && (!bind || E[p] + need(p) > bind.need)) bind = { r, p, need: E[p] + need(p) }; });
        let note;
        if (i === 0) note = `${ins[i].text} goes first: IF in cycle 1, EX in cycle ${E[0]}, WB in cycle ${E[0] + 2}. Nothing ahead can stall it.`;
        else if (!bind) note = `${ins[i].text} uses no register written by an earlier instruction, so it does not wait for data.`;
        else if (stall === 0) note = `${ins[i].text} needs ${bind.r} from ${ins[bind.p].text}, and the value is ready in time: no stall.`;
        else if (bind.need === E[i]) {
          const how = fwd
            ? `With forwarding, the value is passed on once ${ins[bind.p].load ? 'the load finishes MEM' : 'the producer finishes EX'}.`
            : 'Without forwarding, the value is only in the register file after the producer\'s WB.';
          note = `${ins[i].text} waits ${stall} cycle${stall > 1 ? 's' : ''} for ${bind.r}, which ${ins[bind.p].text} produces. ${how}`;
        } else note = `${ins[i].text} waits ${stall} cycle${stall > 1 ? 's' : ''} because the instruction ahead of it is still stalled. EX runs in order.`;
        push(bind && (stall === 0 || bind.need === E[i]) ? (fwd ? 6 : 7) : 3, note, hl);
      }
      push(8, N ? `Done. The last WB is cycle ${cycles}, and there ${stalls === 1 ? 'was' : 'were'} ${stalls} stall cycle${stalls === 1 ? '' : 's'} in total.` : 'Nothing to run: 0 cycles.', {}, { vars: { cycles, stalls } });
      return { frames, result: { cycles, stalls } };
    },
    gen(r) {
      const k = 1 + Math.floor(r() * 4);
      const parts = [];
      for (let i = 0; i < k; i++) {
        const x = () => `r${1 + Math.floor(r() * 4)}`;
        parts.push(r() < 0.4 ? `lw ${x()} ${x()}` : `add ${x()} ${x()} ${x()}`);
      }
      return { program: parts.join('; '), forwarding: r() < 0.5 ? 'on' : 'off' };
    },
    tests: [
      { input: { program: 'add r1 r2 r3; add r4 r1 r5; add r6 r4 r7', forwarding: 'on' }, expect: { cycles: 7, stalls: 0 } },
      { input: { program: 'add r1 r2 r3; add r4 r1 r5; add r6 r4 r7', forwarding: 'off' }, expect: { cycles: 11, stalls: 4 } },
      { input: { program: 'lw r1 r2; add r3 r1 r4', forwarding: 'on' }, expect: { cycles: 7, stalls: 1 } },
      { input: { program: 'lw r1 r2; add r3 r1 r4', forwarding: 'off' }, expect: { cycles: 8, stalls: 2 } },
      { input: { program: '', forwarding: 'on' }, expect: { cycles: 0, stalls: 0 } },
    ],
  });

  /* ---------- grid: Karnaugh map simplification ---------- */
  A.add({
    id: 'kmap', name: 'Karnaugh map simplification (up to 4 variables)', domain: 'net', skill: 'net.cpu', view: 'grid', family: 'Logic minimisation',
    summary: 'A Karnaugh map lays out a truth table so that neighbouring squares differ in exactly one variable. Groups of 1, 2, 4, 8 or 16 squares that form a rectangle (wrapping around the edges) can each be written as one product term, with the variables that change dropped. The algorithm finds the prime implicants, which are groups that cannot grow any larger, then picks the fewest of them that cover every 1. Don\'t-care squares (x) may be used to make groups bigger but do not have to be covered.',
    complexity: [['Prime implicants', 'O(3^n) cube combinations for n variables'], ['Cover choice', 'exponential in the number of primes; fine for n up to 4'], ['Space', 'O(2^n)']],
    code: ['list the minterms (1s) and don\'t-cares (x) on the map', 'combine neighbouring cubes that differ in one variable, repeatedly', 'keep each cube that cannot combine: the prime implicants', 'pick the fewest primes that cover all 1s (fewest literals breaks ties)', 'write each group as a term: a variable is kept if it is fixed', 'done: sum of products, terms sorted'],
    inputs: [
      { key: 'vars', label: 'Number of variables (2 to 4, named A to D)', type: 'int', default: '4', lo: 2, hi: 4 },
      { key: 'minterms', label: 'Squares that are 1 (minterm numbers)', type: 'numbers', default: '0 2 5 7 8 10 13 15', max: 16, int: true, lo: 0, hi: 15 },
      { key: 'dontcares', label: "Don't-care squares (x)", type: 'numbers', default: '', max: 16, int: true, lo: 0, hi: 15 },
    ],
    presets: [
      { label: 'Four adjacent rows form one group (A\')', values: { vars: '4', minterms: '0 1 2 3 4 5 6 7', dontcares: '' } },
      { label: "Don't-care makes a bigger group", values: { vars: '2', minterms: '1', dontcares: '3' } },
      { label: 'Always 0 (no 1s)', values: { vars: '3', minterms: '', dontcares: '' } },
    ],
    run({ vars: n, minterms, dontcares }) {
      const size = 2 ** n;
      const on = [...new Set(minterms)].sort((x, y) => x - y);
      const dc = [...new Set(dontcares)].sort((x, y) => x - y);
      [...on, ...dc].forEach((m) => { if (m < 0 || m >= size) throw new Error(`every square must be from 0 to ${size - 1} for ${n} variables`); });
      if (on.some((m) => dc.includes(m))) throw new Error('a square cannot be both 1 and x');
      const letters = 'ABCD'.slice(0, n);
      const cubeOf = (m) => bin(m, n);
      const text = (cube) => {
        let s = '';
        [...cube].forEach((ch, k) => { if (ch === '1') s += letters[k]; else if (ch === '0') s += letters[k] + "'"; });
        return s || '1';
      };
      const gray = [0, 1, 3, 2];
      const pos = (v) => gray.indexOf(v);
      let w, h, place;
      if (n === 2) { w = 2; h = 2; place = (m) => (m >> 1) * 2 + (m & 1); }
      else if (n === 3) { w = 4; h = 2; place = (m) => (m >> 2) * 4 + pos(m & 3); }
      else { w = 4; h = 4; place = (m) => pos(m >> 2) * 4 + pos(m & 3); }
      const base = () => {
        const cells = Array(w * h).fill('0');
        dc.forEach((m) => { cells[place(m)] = 'x'; });
        on.forEach((m) => { cells[place(m)] = '1'; });
        return cells;
      };
      const frames = [];
      const frame = (line, note, hl, extra) => frames.push(Object.assign({ line, note, w, h, cells: base(), hl: hl || {} }, extra || {}));
      const inCube = (cube, m) => { const c = cubeOf(m); for (let k = 0; k < cube.length; k++) if (cube[k] !== '-' && cube[k] !== c[k]) return false; return true; };
      const cellsOf = (cube) => [...on, ...dc].filter((m) => inCube(cube, m));
      frame(-1, `Each square is one truth-table row: its number is the minterm. Squares that differ in one variable are neighbours and can form a group.`, {});
      if (on.length === 0) {
        frame(5, 'No square is 1, so the function is always 0. The result is an empty sum.', {}, { vars: { sum: '0' } });
        return { frames, result: [] };
      }
      const combine = (x, y) => {
        let d = -1;
        for (let k = 0; k < x.length; k++) {
          if (x[k] !== y[k]) {
            if (x[k] === '-' || y[k] === '-' || d >= 0) return null;
            d = k;
          }
        }
        return d < 0 ? null : x.slice(0, d) + '-' + x.slice(d + 1);
      };
      const primes = [];
      let level = [...new Set([...on, ...dc].map(cubeOf))].sort();
      while (level.length) {
        const used = new Set(), next = new Set();
        for (let i = 0; i < level.length; i++) {
          for (let j = i + 1; j < level.length; j++) {
            const c = combine(level[i], level[j]);
            if (c) { next.add(c); used.add(level[i]); used.add(level[j]); }
          }
        }
        level.forEach((c) => { if (!used.has(c)) primes.push(c); });
        level = [...next].sort();
      }
      primes.sort();
      primes.forEach((p) => {
        const hl = {};
        cellsOf(p).forEach((m) => { hl[place(m)] = 'compare'; });
        frame(2, `Group ${text(p)} covers ${cellsOf(p).length} squares. Variables marked with a dash change inside the group and drop out.`, hl);
      });
      const onCover = primes.map((p) => on.filter((m) => inCube(p, m)));
      let best = null;
      for (let mask = 1; mask < 2 ** primes.length; mask++) {
        const ids = [];
        for (let k = 0; k < primes.length; k++) if (mask & (1 << k)) ids.push(k);
        const covered = new Set();
        ids.forEach((k) => onCover[k].forEach((m) => covered.add(m)));
        if (!on.every((m) => covered.has(m))) continue;
        const terms = ids.map((k) => primes[k]).sort();
        const lits = terms.reduce((s, t) => s + [...t].filter((ch) => ch !== '-').length, 0);
        const better = !best || terms.length < best.terms.length ||
          (terms.length === best.terms.length && (lits < best.lits || (lits === best.lits && terms.join(',') < best.terms.join(','))));
        if (better) best = { terms, lits };
      }
      const result = best.terms;
      const done = {};
      result.forEach((t) => {
        const fresh = on.filter((m) => inCube(t, m) && !done[place(m)]);
        onCover[primes.indexOf(t)].forEach((m) => { done[place(m)] = 'done'; });
        frame(3, `Pick ${text(t)} for the cover. It covers ${fresh.length} 1s that no earlier pick covered.`, Object.assign({}, done));
      });
      const sum = result.map(text).join(' + ');
      frame(4, 'Write each chosen group as one product term: keep the fixed variables and drop the ones that change.', Object.assign({}, done), { vars: { sum } });
      frame(5, `Result: ${sum}. The cover uses the fewest terms, then the fewest literals.`, Object.assign({}, done), { vars: { sum } });
      return { frames, result };
    },
    gen(r) {
      const n = 2 + Math.floor(r() * 3), on = [], dc = [];
      for (let m = 0; m < 2 ** n; m++) {
        const x = r();
        if (x < 0.4) on.push(m); else if (x < 0.55) dc.push(m);
      }
      return { vars: n, minterms: on, dontcares: dc };
    },
    tests: [
      { input: { vars: 2, minterms: [0, 1, 2], dontcares: [] }, expect: ['-0', '0-'] },
      { input: { vars: 2, minterms: [], dontcares: [] }, expect: [] },
      { input: { vars: 2, minterms: [0, 1, 2, 3], dontcares: [] }, expect: ['--'] },
      { input: { vars: 3, minterms: [1, 3], dontcares: [] }, expect: ['0-1'] },
      { input: { vars: 2, minterms: [1], dontcares: [3] }, expect: ['-1'] },
      { input: { vars: 4, minterms: [0, 2, 8, 10], dontcares: [] }, expect: ['-0-0'] },
    ],
  });

  /* ---------- table: fetch-decode-execute on an accumulator machine ---------- */
  A.add({
    id: 'fetch-execute', name: 'Fetch-decode-execute on a tiny accumulator machine', domain: 'net', skill: 'net.cpu', view: 'table', family: 'Instruction cycle',
    summary: 'Most CPUs repeat the same basic loop: fetch an instruction from memory, decode it, then execute it. This machine has 16 memory cells, a program counter (PC) that holds the address of the next instruction, an instruction register (IR) that holds the current one, and an accumulator (ACC) that holds the working value. Instructions are LDA, ADD, SUB, STA, JMP and HLT. The only jump is unconditional, and a fetch from a cell that holds a number stops the run with an error. Watching PC, IR and ACC change one stage at a time shows what the hardware really does.',
    complexity: [['Time per instruction', 'O(1): three stages'], ['Memory', '16 cells here; a real CPU has far more'], ['Limit', 'the run is stopped after 30 instructions']],
    code: ['PC = 0; ACC = 0', 'repeat until HLT (or 30 instructions):', '  FETCH: IR = memory[PC]; PC = PC + 1', '  DECODE: split IR into opcode and address', '  EXECUTE LDA, ADD, SUB, STA: use memory[address] and ACC', '  EXECUTE JMP: PC = address', '  EXECUTE HLT: stop', 'done: result is ACC and memory'],
    inputs: [
      { key: 'program', label: 'Program: up to 8 instructions separated by ;', type: 'text', default: 'LDA 8; ADD 9; STA 10; HLT', max: 120 },
      { key: 'data', label: 'Data at addresses 8, 9, ... (numbers)', type: 'numbers', default: '5 7', max: 8, int: true, lo: -99, hi: 99 },
    ],
    presets: [
      { label: 'Load, add, store, halt', values: { program: 'LDA 8; ADD 9; STA 10; HLT', data: '5 7' } },
      { label: 'Subtract below zero', values: { program: 'LDA 8; SUB 9; HLT', data: '3 10' } },
      { label: 'Endless loop (stopped at 30)', values: { program: 'JMP 0', data: '' } },
    ],
    run({ program, data }) {
      const ops = ['LDA', 'ADD', 'SUB', 'STA', 'JMP', 'HLT'];
      const mem = Array(16).fill(0);
      const prog = program.split(';').map((s) => s.trim().toUpperCase().replace(/\s+/g, ' ')).filter(Boolean);
      if (prog.length > 8) throw new Error('at most 8 instructions');
      prog.forEach((s, i) => { mem[i] = s; });
      data.forEach((v, k) => { mem[8 + k] = v; });
      const cols = ['Step', 'Stage', 'PC', 'IR', 'ACC', 'What happens'];
      const rows = [], frames = [];
      let pc = 0, acc = 0, halted = false, steps = 0;
      const push = (line, note, hl, memHl, extra) => frames.push(Object.assign({
        line, note, cols, rows: rows.map((r) => r.slice()), hl: hl || {},
        also: [{ view: 'table', title: 'Memory (addresses 0 to 15)', cols: mem.map((_, i) => String(i)), rows: [mem.slice()], hl: memHl || {} }],
        vars: { PC: pc, ACC: acc },
      }, extra || {}));
      const valueAt = (a) => { const v = mem[a]; if (typeof v !== 'number') throw new Error(`address ${a} does not hold a number`); return v; };
      push(0, 'Start with PC = 0, the address of the next instruction, and ACC = 0.', {}, {});
      while (!halted && steps < 30) {
        const cur = pc, ir = mem[cur];
        if (typeof ir !== 'string') throw new Error(`address ${cur} holds a number, not an instruction`);
        pc = cur + 1; steps++;
        const parts = ir.split(' ');
        const op = parts[0];
        if (!ops.includes(op)) throw new Error(`unknown instruction "${ir}"`);
        const addr = parts.length > 1 ? Number(parts[1]) : null;
        if (op !== 'HLT' && !(Number.isInteger(addr) && addr >= 0 && addr <= 15)) throw new Error(`"${ir}": the address must be from 0 to 15`);
        const k = String(steps);
        rows.push([k, 'Fetch', String(pc), ir, String(acc), `IR = memory[${cur}]; PC moves on to ${pc}`]);
        push(2, `Fetch: copy the instruction at address ${cur} into IR, the instruction register. PC now points to ${pc}.`, { [`${rows.length - 1},1`]: 'compare' }, {});
        rows.push([k, 'Decode', String(pc), ir, String(acc), op === 'HLT' ? 'opcode HLT: stop' : `opcode ${op}, address ${addr}`]);
        push(3, `Decode: the opcode is ${op}${addr === null ? '' : ` and the address is ${addr}`}.`, { [`${rows.length - 1},1`]: 'compare' }, {});
        const ri = rows.length;
        let desc, line, memHl = {};
        if (op === 'LDA') { acc = valueAt(addr); desc = `ACC = memory[${addr}] = ${acc}`; line = 4; }
        else if (op === 'ADD') { const v = valueAt(addr), old = acc; acc = old + v; desc = `ACC = ${old} + ${v} = ${acc}`; line = 4; }
        else if (op === 'SUB') { const v = valueAt(addr), old = acc; acc = old - v; desc = `ACC = ${old} − ${v} = ${acc}`; line = 4; }
        else if (op === 'STA') { mem[addr] = acc; desc = `memory[${addr}] = ACC = ${acc}`; line = 4; memHl[`0,${addr}`] = 'write'; }
        else if (op === 'JMP') { pc = addr; desc = `PC = ${addr}, so the next fetch is from address ${addr}`; line = 5; }
        else { halted = true; desc = 'stop: the program has finished'; line = 6; }
        rows.push([k, 'Execute', String(pc), ir, String(acc), desc]);
        push(line, `Execute: ${desc}.`, { [`${ri},5`]: 'write' }, memHl);
      }
      push(7, halted ? `Done after ${steps} instruction${steps === 1 ? '' : 's'}. ACC = ${acc}.` : `Stopped after ${steps} instructions. The step limit stops endless loops.`, {}, {});
      return { frames, result: { acc, halted, steps, memory: mem.slice() } };
    },
    gen(r) {
      const k = 1 + Math.floor(r() * 4), ops = ['LDA', 'ADD', 'SUB', 'STA'], parts = [];
      for (let i = 0; i < k; i++) parts.push(`${ops[Math.floor(r() * 4)]} ${8 + Math.floor(r() * 4)}`);
      parts.push('HLT');
      return { program: parts.join('; '), data: H.ints(r, 4, -9, 9) };
    },
    tests: [
      { input: { program: 'LDA 8; ADD 9; STA 10; HLT', data: [5, 7] }, expect: { acc: 12, halted: true, steps: 4, memory: ['LDA 8', 'ADD 9', 'STA 10', 'HLT', 0, 0, 0, 0, 5, 7, 12, 0, 0, 0, 0, 0] } },
      { input: { program: 'LDA 8; SUB 9; HLT', data: [3, 10] }, expect: { acc: -7, halted: true, steps: 3, memory: ['LDA 8', 'SUB 9', 'HLT', 0, 0, 0, 0, 0, 3, 10, 0, 0, 0, 0, 0, 0] } },
      { input: { program: 'HLT', data: [] }, expect: { acc: 0, halted: true, steps: 1, memory: ['HLT', 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0] } },
      { input: { program: 'JMP 0', data: [] }, expect: { acc: 0, halted: false, steps: 30, memory: ['JMP 0', 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0] } },
    ],
  });

  /* ---------- table: Amdahl's law ---------- */
  A.add({
    id: 'amdahl', name: "Amdahl's law speed-up", domain: 'net', skill: 'net.cpu', view: 'table', family: 'Performance',
    summary: 'Amdahl\'s law says that the speed-up from parallel hardware is limited by the part of the work that cannot be parallelised. If a fraction p of the work can be split across n cores, the new time is (1 − p) + p ÷ n of the original. The speed-up is the reciprocal of that. Even with infinitely many cores, the speed-up can never pass 1 ÷ (1 − p), so the serial part sets the ceiling.',
    complexity: [['Formula', 'speed-up = 1 ÷ ((1 − p) + p ÷ n)'], ['Limit', '1 ÷ (1 − p) as n grows without bound'], ['Cost', 'O(1) per core count']],
    code: ['serial part = 1 − p', 'for each core count n:', '  time = (1 − p) + p ÷ n (fraction of the original time)', '  speed-up = 1 ÷ time', 'limit: as n grows, speed-up approaches 1 ÷ (1 − p)', 'done: report the speed-ups and the limit'],
    inputs: [
      { key: 'parallel', label: 'Parallel share p (percent, 0 to 100)', type: 'int', default: '90', lo: 0, hi: 100 },
      { key: 'cores', label: 'Core counts n (numbers, up to 8)', type: 'numbers', default: '1 2 4 8 16', max: 8, int: true, lo: 1, hi: 64 },
    ],
    presets: [
      { label: 'Typical: 90% parallel', values: { parallel: '90', cores: '1 2 4 8 16' } },
      { label: 'Mostly serial: 10% parallel', values: { parallel: '10', cores: '2 4 8' } },
      { label: 'Fully parallel: 100%', values: { parallel: '100', cores: '4' } },
    ],
    run({ parallel, cores }) {
      const p = parallel / 100, s = 1 - p;
      const cols = ['Cores n', '1 − p (serial)', 'p ÷ n (parallel)', 'Total time', 'Speed-up'];
      const rows = [], frames = [], speedups = [];
      const push = (line, note, hl, extra) => frames.push(Object.assign({ line, note, cols, rows: rows.map((r) => r.slice()), hl: hl || {} }, extra || {}));
      push(0, `The parallel share is ${parallel}%, so the serial share is ${r4(s)}. Total time is measured as a fraction of the original run. Numbers in these notes are shown to four decimals, so a sum can look one unit off in the last digit.`, {});
      cores.forEach((n) => {
        const t = s + p / n, S = 1 / t, ri = rows.length;
        rows.push([String(n), String(r4(s)), String(r4(p / n)), String(r4(t)), '…']);
        push(2, `With ${n} core${n === 1 ? '' : 's'}: total time = ${r4(s)} + ${r4(p / n)} = ${r4(t)}.`, { [`${ri},3`]: 'compare' });
        speedups.push(r2(S));
        rows[ri][4] = String(r2(S));
        push(3, `Speed-up = 1 ÷ ${r4(t)} = ${r2(S)}.`, { [`${ri},4`]: 'done' });
      });
      const limit = parallel === 100 ? null : r2(1 / s);
      push(4, parallel === 100 ? 'All of the work is parallel, so there is no upper limit on the speed-up.' : `However many cores, the speed-up cannot pass 1 ÷ (1 − p) = ${limit}.`, {});
      push(5, 'Done.', {}, { vars: { limit } });
      return { frames, result: { speedups, limit } };
    },
    gen(r) {
      return { parallel: Math.floor(r() * 101), cores: H.ints(r, 1 + Math.floor(r() * 4), 1, 32) };
    },
    tests: [
      { input: { parallel: 90, cores: [1, 2, 4, 8, 16] }, expect: { speedups: [1, 1.82, 3.08, 4.71, 6.4], limit: 10 } },
      { input: { parallel: 0, cores: [1, 8] }, expect: { speedups: [1, 1], limit: 1 } },
      { input: { parallel: 100, cores: [4] }, expect: { speedups: [4], limit: null } },
      { input: { parallel: 50, cores: [] }, expect: { speedups: [], limit: 2 } },
    ],
  });
})();

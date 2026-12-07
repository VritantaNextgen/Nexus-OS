/* Algorithm Lab, group prog-memory: number representation, heap memory, garbage collection,
   the call stack, dispatch and inheritance, and concurrency. Contract: docs/ALGO_BRIEF.md.
   Conventions for every rule are in docs/algo_specs/prog-memory.md. */
(function () {
  'use strict';
  const A = (typeof window !== 'undefined' ? window : globalThis).NXALGO;
  const { H } = A;
  const r2 = (x) => Math.round(x * 100) / 100;

  /* ---------- number representation: base conversion ---------- */
  A.add({
    id: 'base-conversion', name: 'Number base conversion (repeated division)', domain: 'prog', skill: 'prog.types', view: 'table', family: 'Number representation',
    summary: 'Write a whole number in another base, from 2 to 16. Divide the number by the base: the remainder is the rightmost digit, and the quotient is what is left to write. Repeat until the quotient is 0. The digits come out right to left, so the answer is read backwards. Programmers use base 2 to see the bits of a value and base 16 to read memory addresses compactly.',
    complexity: [['Time', 'O(log n) divisions, one for each digit'], ['Extra space', 'O(log n) for the digits'], ['Digit symbols', '0 to 9, then A to F for 10 to 15']],
    code: ['digits = empty list', 'repeat:', '  q = n div base; r = n mod base', '  add the digit for r; n = q; stop when n is 0', 'answer = digits read from last to first'],
    inputs: [
      { key: 'n', label: 'Whole number (0 to 1000000)', type: 'int', default: '45', lo: 0, hi: 1000000 },
      { key: 'base', label: 'Base (2 to 16)', type: 'int', default: '2', lo: 2, hi: 16 },
    ],
    presets: [{ label: 'Binary of 37', values: { n: '37', base: '2' } }, { label: 'Hex of 255', values: { n: '255', base: '16' } }, { label: 'Zero', values: { n: '0', base: '2' } }],
    run({ n, base }) {
      const DIG = '0123456789ABCDEF', frames = [], rows = [], digits = [];
      const view = (hl) => ({ cols: ['Value', 'Quotient', 'Remainder', 'Digit'], rows: rows.map((r) => r.slice()), hl: hl || {} });
      frames.push(Object.assign({ line: 0, note: `Write ${n} in base ${base}. Each division leaves a remainder, and each remainder is one digit.` }, view()));
      let v = n;
      do {
        const q = Math.floor(v / base), r = v % base;
        rows.push([v, q, r, DIG[r]]);
        const last = rows.length - 1;
        frames.push(Object.assign({ line: 2, note: `${v} ÷ ${base} = ${q}, remainder ${r}. The remainder ${r} is the digit ${DIG[r]}.` }, view({ [`${last},2`]: 'write' })));
        digits.push(DIG[r]);
        v = q;
        frames.push(Object.assign({ line: 3, note: v > 0 ? `Keep digit ${DIG[r]}. The quotient ${q} is not 0, so divide again.` : `Keep digit ${DIG[r]}. The quotient is 0, so stop.` }, view({ [`${last},3`]: 'done' })));
      } while (v > 0);
      const ans = digits.slice().reverse().join('');
      const hl = {};
      rows.forEach((_, i) => { hl[`${i},3`] = 'final'; });
      frames.push(Object.assign({ line: 4, note: `Read the digits from the last one written to the first: ${ans}.` }, view(hl)));
      return { frames, result: ans };
    },
    gen(r) { return { n: Math.floor(r() * 5000), base: 2 + Math.floor(r() * 15) }; },
    tests: [
      { input: { n: 45, base: 2 }, expect: '101101' },
      { input: { n: 0, base: 2 }, expect: '0' },
      { input: { n: 255, base: 16 }, expect: 'FF' },
      { input: { n: 10, base: 16 }, expect: 'A' },
      { input: { n: 1000, base: 10 }, expect: '1000' },
    ],
  });

  /* ---------- number representation: two's complement ---------- */
  A.add({
    id: 'twos-complement', name: "Two's complement and overflow", domain: 'prog', skill: 'prog.types', view: 'array', family: 'Number representation',
    summary: "Store a signed 8-bit number as two's complement. A negative value is stored as 256 minus its size, which you get by flipping every bit and adding 1. Addition works bit by bit with a carry, and the carry out of the top bit is thrown away. The sum reads back correctly only when the true answer is in the range -128 to 127. Outside that range the result wraps around and the sign bit lies: that is overflow.",
    complexity: [['Add', 'O(w) bit steps for w bits (here w = 8)'], ['Negate', 'flip every bit, then add 1'], ['Range, 8 bits', '-128 to 127']],
    code: ['work in 8 bits: a value is kept mod 256', 'if value < 0: take its magnitude (size without the sign), flip every bit, add 1', 'pattern = the 8 bits of value mod 256, top bit first', 'add the two patterns bit by bit with a carry; drop the last carry', 'overflow if value + add is outside -128..127', 'done: pattern, unsigned value, sum and overflow'],
    inputs: [
      { key: 'value', label: 'First value (-128 to 127)', type: 'int', default: '-5', lo: -128, hi: 127 },
      { key: 'add', label: 'Second value (-128 to 127)', type: 'int', default: '1', lo: -128, hi: 127 },
    ],
    presets: [{ label: 'Negative five', values: { value: '-5', add: '1' } }, { label: 'Overflow: 127 + 1', values: { value: '127', add: '1' } }, { label: 'Lowest value, minus 1', values: { value: '-128', add: '-1' } }],
    run({ value, add }) {
      const frames = [], M = 256;
      const wrap = (x) => ((x % M) + M) % M;
      const bitsOf = (x) => { const out = []; for (let i = 7; i >= 0; i--) out.push((x >> i) & 1); return out; };
      const signed = (x) => (x >= 128 ? x - 256 : x);
      const row = (label, cells, hl) => ({ label, cells, hl: hl || {} });
      const show = (line, note, rows, vars) => frames.push(vars ? { line, note, rows, vars } : { line, note, rows });
      const u = wrap(value), ua = wrap(add);
      const pat = bitsOf(u).join('');
      const sumTrue = value + add, sumU = wrap(sumTrue), sum = signed(sumU);
      const overflow = sumTrue < -128 || sumTrue > 127;
      show(0, `Write ${value} in 8 bits. A negative value is stored as its two's complement pattern.`, [row('value', bitsOf(u))]);
      if (value < 0) {
        const mag = -value, magBits = bitsOf(mag), flipped = bitsOf(255 - mag);
        show(1, `${value} is negative. Start with its magnitude, ${mag} (its size without the sign), in 8 bits: ${magBits.join('')}.`, [row('size', magBits)]);
        show(1, `Flip every bit (one's complement): ${flipped.join('')}.`, [row('size', magBits), row('flipped', flipped)]);
        const cells = flipped.slice();
        let carry = 1;
        for (let k = 7; k >= 0 && carry; k--) {
          const before = cells[k], total = before + carry;
          cells[k] = total % 2;
          const cin = carry;
          carry = total >> 1;
          show(1, `Add 1 at bit ${7 - k} (bit 0 is the rightmost): ${before} + ${cin} = ${total}. Write ${total % 2}${carry ? ', carry 1 to the left.' : ', no carry is left, so stop.'}`, [row('size', magBits), row('flipped', flipped), row("two's complement", cells, { [k]: 'write' })]);
        }
      }
      show(2, value < 0 ? `The two's complement pattern of ${value} is ${pat}. Read as unsigned it is ${u}; read as signed it is ${signed(u)}.` : `${value} is not negative, so its pattern is plain binary: ${pat}.`, [row('value', bitsOf(u), { 0: 'done', 1: 'done', 2: 'done', 3: 'done', 4: 'done', 5: 'done', 6: 'done', 7: 'done' })]);
      const a = bitsOf(u), b = bitsOf(ua), rs = Array(8).fill(null);
      let c = 0;
      for (let k = 7; k >= 0; k--) {
        const tot = a[k] + b[k] + c;
        rs[k] = tot % 2;
        const cnext = tot >> 1;
        show(3, `Bit ${7 - k} (bit 0 is the rightmost): ${a[k]} + ${b[k]} + carry ${c} = ${tot}. Write ${tot % 2}, and carry ${cnext}.`, [row('value', a), row('add', b), row('sum', rs.slice(), { [k]: 'write' })], { carry: cnext });
        c = cnext;
      }
      show(4, overflow
        ? `${value} + ${add} = ${sumTrue}, which is outside -128 to 127. The 8-bit result reads as ${sum}, with the wrong sign. That is overflow.`
        : `${value} + ${add} = ${sumTrue}, which fits in -128 to 127. There is no overflow.`,
      [row('value', a), row('add', b), row('sum', rs.slice(), { 0: overflow ? 'high' : 'done' })]);
      show(5, `Done: the sum is ${sum} and overflow is ${overflow}. The bit pattern of ${value} is ${pat}.`, [row('sum', rs.slice(), {})]);
      return { frames, result: { pattern: pat, unsigned: u, sum, overflow } };
    },
    gen(r) { return { value: Math.floor(r() * 256) - 128, add: Math.floor(r() * 256) - 128 }; },
    tests: [
      { input: { value: -5, add: 1 }, expect: { pattern: '11111011', unsigned: 251, sum: -4, overflow: false } },
      { input: { value: 127, add: 1 }, expect: { pattern: '01111111', unsigned: 127, sum: -128, overflow: true } },
      { input: { value: 0, add: 0 }, expect: { pattern: '00000000', unsigned: 0, sum: 0, overflow: false } },
      { input: { value: -128, add: -1 }, expect: { pattern: '10000000', unsigned: 128, sum: 127, overflow: true } },
    ],
  });

  /* ---------- number representation: IEEE 754 single precision ---------- */
  A.add({
    id: 'float-ieee754', name: 'IEEE 754 single-precision encoding', domain: 'prog', skill: 'prog.types', view: 'array', family: 'Number representation',
    summary: 'Store a decimal number in 32 bits: 1 sign bit, 8 exponent bits and 23 fraction bits. For a normal number the value is minus one to the power of the sign, times 1.fraction, times 2 to the exponent minus 127. Most decimal fractions, such as 0.1, have no exact binary form, so the fraction is rounded to the nearest value that fits, with ties going to the even last bit. That rounding is why small errors appear in floating-point arithmetic. This lab covers zero and normal numbers; it skips infinities, NaN and tiny subnormal numbers.',
    complexity: [['Encode one number', 'O(1): at most 23 fraction steps'], ['Size', '32 bits: 1 + 8 + 23'], ['Exponent bias', '127: the stored exponent is the real exponent plus 127']],
    code: ['sign = 1 if x < 0 else 0; m = |x|', 'halve or double m until 1 <= m < 2; count the exponent', 'exponent field = e + 127 (8 bits)', 'fraction: m - 1; double it, keep the whole part as the next bit, 23 times', 'round to nearest, ties to even, on what is left', 'pack sign, exponent and fraction into 32 bits'],
    inputs: [{ key: 'x', label: 'Number (between -1000000 and 1000000)', type: 'numbers', default: '-6.5', min: 1, max: 1, lo: -1000000, hi: 1000000 }],
    presets: [{ label: 'Minus six and a half', values: { x: '-6.5' } }, { label: 'One tenth (rounds)', values: { x: '0.1' } }, { label: 'One', values: { x: '1' } }, { label: 'One million', values: { x: '1000000' } }],
    run({ x }) {
      const v = x[0], frames = [];
      const sign = v < 0 ? 1 : 0, m0 = Math.abs(v);
      const nul = (k) => Array(k).fill(null);
      const bitsOf = (k, n) => Array.from({ length: n }, (_, i) => (k >> (n - 1 - i)) & 1);
      const show = (line, note, exp, frac, hl) => frames.push({ line, note, rows: [
        { label: 'sign', cells: [sign], hl: {} },
        { label: 'exponent', cells: exp, hl: (hl && hl.e) || {} },
        { label: 'fraction', cells: frac, hl: (hl && hl.f) || {} },
      ] });
      show(0, m0 === 0 ? 'Zero is special: its sign, exponent and fraction bits are all 0.' : `${v < 0 ? 'Negative, so the sign bit is 1.' : 'Not negative, so the sign bit is 0.'} Next, find the exponent of ${m0}.`, nul(8), nul(23));
      let expVal = 0, fracStr = '0'.repeat(23);
      if (m0 !== 0) {
        let e = Math.floor(Math.log2(m0));
        while (m0 / 2 ** e >= 2) e++;
        while (m0 / 2 ** e < 1) e--;
        let cur = m0;
        for (let i = 1; i <= Math.abs(e); i++) {
          cur = e > 0 ? cur / 2 : cur * 2;
          show(1, e > 0 ? `Halve (step ${i} of ${e}): now ${cur}. Each halving adds 1 to the exponent.` : `Double (step ${i} of ${-e}): now ${cur}. Each doubling takes 1 from the exponent.`, nul(8), nul(23));
        }
        const biased = e + 127;
        show(2, `The exponent is ${e}. Add the bias 127, a fixed offset stored with every exponent: ${e} + 127 = ${biased}.`, nul(8), nul(23));
        const expArr = bitsOf(biased, 8);
        show(2, `${biased} in 8 bits is ${expArr.join('')}.`, expArr, nul(23));
        let f = m0 / 2 ** e - 1;
        const frac = [];
        for (let i = 1; i <= 23 && f !== 0; i++) {
          const before = f, d = f * 2, b = d >= 1 ? 1 : 0;
          f = b ? d - 1 : d;
          frac.push(b);
          show(3, `Fraction bit ${i}: ${before} × 2 = ${d}. ${b ? `The whole part is 1, so bit ${i} is 1; keep ${f}.` : `That is below 1, so bit ${i} is 0.`}`, expArr, frac.concat(nul(23 - frac.length)), { f: { [i - 1]: 'write' } });
        }
        if (f === 0) show(3, 'The rest is 0, so the fraction ends exactly here. The remaining bits are 0.', expArr, frac.concat(nul(23 - frac.length)));
        let fracInt = frac.reduce((acc, bit) => acc * 2 + bit, 0) * 2 ** (23 - frac.length);
        if (f !== 0) {
          const up = f > 0.5 || (f === 0.5 && fracInt % 2 === 1);
          show(4, `The bits after bit 23 are worth ${f} of the last place. ${up ? 'That is more than half, or exactly half with an odd last bit, so round up.' : 'That is less than half, or exactly half with an even last bit, so round down.'}`, expArr, frac.concat(nul(23 - frac.length)));
          if (up) { fracInt += 1; if (fracInt === 2 ** 23) { fracInt = 0; e += 1; } }
        }
        expVal = e + 127;
        fracStr = fracInt.toString(2).padStart(23, '0');
        if (f !== 0) show(4, `Rounded fraction: ${fracStr}.${e !== biased - 127 ? ' The carry went out of the fraction, so the exponent goes up by 1.' : ''}`, bitsOf(expVal, 8), fracStr.split('').map(Number));
      }
      const expBits = bitsOf(expVal, 8), fracBits = fracStr.split('').map(Number);
      const bits = `${sign}${expBits.join('')}${fracStr}`;
      const hex = parseInt(bits, 2).toString(16).toUpperCase().padStart(8, '0');
      show(5, `Pack the 32 bits: ${sign} | ${expBits.join('')} | ${fracStr}. In hex that is ${hex}.`, expBits, fracBits);
      return { frames, result: { sign, exponent: expVal, fraction: fracStr, hex } };
    },
    gen(r) { const v = Math.round(r() * 100000) / 100; return { x: [r() < 0.5 && v !== 0 ? -v : v] }; },
    tests: [
      { input: { x: [-6.5] }, expect: { sign: 1, exponent: 129, fraction: '10100000000000000000000', hex: 'C0D00000' } },
      { input: { x: [0] }, expect: { sign: 0, exponent: 0, fraction: '00000000000000000000000', hex: '00000000' } },
      { input: { x: [1] }, expect: { sign: 0, exponent: 127, fraction: '00000000000000000000000', hex: '3F800000' } },
      { input: { x: [0.1] }, expect: { sign: 0, exponent: 123, fraction: '10011001100110011001101', hex: '3DCCCCCD' } },
    ],
  });

  /* ---------- heap memory: first fit with coalescing ---------- */
  A.add({
    id: 'first-fit-alloc', name: 'Heap allocator: first fit with coalescing', domain: 'prog', skill: 'prog.heap', view: 'array', family: 'Heap memory',
    summary: 'A heap allocator hands out pieces of one large memory area. First fit scans the free blocks in address order and takes the first one that is big enough, splitting off the leftover as a new free block. When a block is freed, it is merged with any free block next to it, so free space does not break into pieces too small to use. Simple allocators like this one are the basic idea behind malloc and free in C; real C libraries use more elaborate versions.',
    complexity: [['Allocate', 'O(number of blocks) scan'], ['Free', 'O(1) merge with neighbours using boundary tags; this lab keeps a plain list and scans it, O(number of blocks)'], ['Weakness', 'external fragmentation: many small gaps']],
    code: ['blocks = one free block covering the whole heap', 'for each step: NAME:size allocates, -NAME frees', 'allocate: take the first free block with size at least n', 'split it: NAME gets the first n units, the rest stays free', 'no free block is big enough: the request fails', 'free: mark the block free, then merge with free neighbours', 'merge with the free neighbour(s) on each side', 'done: report the layout, the failures and the free blocks'],
    inputs: [
      { key: 'size', label: 'Heap size (units, 1 to 24)', type: 'int', default: '16', lo: 1, hi: 24 },
      { key: 'ops', label: 'Steps: NAME:size to allocate, -NAME to free', type: 'text', default: 'A:4 B:3 C:5 -B -A D:6', max: 80 },
    ],
    presets: [{ label: 'Fragmentation: no room for D', values: { size: '10', ops: 'A:3 B:3 C:3 -A -C D:5' } }, { label: 'Full heap', values: { size: '4', ops: 'A:2 B:2 C:1' } }],
    run({ size, ops }) {
      const N = size, frames = [], failed = [];
      let blocks = [{ start: 0, size: N, name: null }];
      const cellsOf = () => { const c = Array(N).fill('.'); blocks.forEach((b) => { if (b.name) for (let i = b.start; i < b.start + b.size; i++) c[i] = b.name; }); return c; };
      const freeOf = () => blocks.filter((b) => !b.name).map((b) => [b.start, b.size]);
      const hlOf = (b, kind) => { const o = {}; for (let i = b.start; i < b.start + b.size; i++) o[i] = kind; return o; };
      const snap = (line, note, hl) => frames.push({ line, note,
        rows: [{ label: 'heap', cells: cellsOf(), hl: hl || {} }],
        side: [{ label: 'Free blocks (start, size)', items: freeOf().map(([s, z]) => `${s}, ${z}`) }, { label: 'Failed requests', items: failed.slice() }] });
      snap(0, `A heap of ${N} units, all free. Each letter shows which block owns that unit. A dot is a free unit.`);
      const steps = String(ops == null ? '' : ops).split(/\s+/).filter(Boolean);
      for (const t of steps) {
        let m = /^([A-Z]):(\d+)$/.exec(t);
        if (m && Number(m[2]) >= 1) {
          const nm = m[1], need = Number(m[2]);
          if (blocks.some((b) => b.name === nm)) { snap(1, `${nm} is already in use. Skip this step.`); continue; }
          let at = -1;
          for (let i = 0; i < blocks.length && at < 0; i++) {
            const b = blocks[i];
            if (b.name) continue;
            if (b.size >= need) { at = i; snap(2, `The free block that starts at unit ${b.start} has ${b.size} units, which is enough for ${need}. First fit takes the first block that is big enough.`, hlOf(b, 'compare')); }
            else snap(2, `The free block that starts at unit ${b.start} has ${b.size} units, too small for ${need}. Keep looking.`, hlOf(b, 'miss'));
          }
          if (at < 0) { failed.push(nm); snap(4, `No free block has ${need} units, so ${nm} fails.`); continue; }
          const b = blocks[at], got = { start: b.start, size: need, name: nm };
          blocks[at] = got;
          if (b.size > need) blocks.splice(at + 1, 0, { start: b.start + need, size: b.size - need, name: null });
          snap(3, `${nm} gets units ${got.start} to ${got.start + need - 1}.${b.size > need ? ` The other ${b.size - need} unit${b.size - need === 1 ? ' stays' : 's stay'} free.` : ''}`, hlOf(got, 'write'));
          continue;
        }
        m = /^-([A-Z])$/.exec(t);
        if (m) {
          const nm = m[1], b = blocks.find((x) => x.name === nm);
          if (!b) { snap(1, `${nm} is not allocated, so there is nothing to free.`); continue; }
          b.name = null;
          snap(5, `Free ${nm}: units ${b.start} to ${b.start + b.size - 1} are free again.`, hlOf(b, 'removed'));
          let merged = false;
          const i = blocks.indexOf(b);
          if (i + 1 < blocks.length && !blocks[i + 1].name) { b.size += blocks[i + 1].size; blocks.splice(i + 1, 1); merged = true; }
          if (i > 0 && !blocks[i - 1].name) { blocks[i - 1].size += b.size; blocks.splice(i, 1); merged = true; }
          const home = blocks.find((x) => x.start <= b.start && b.start < x.start + x.size);
          snap(6, merged ? `Merge with the free neighbour: the free block is now units ${home.start} to ${home.start + home.size - 1}.` : 'Neither neighbour is free, so nothing merges.', hlOf(home, 'done'));
          continue;
        }
        snap(1, `"${t}" is not a step. Use NAME:size or -NAME. Skip it.`);
      }
      snap(7, `Done: ${blocks.filter((b) => b.name).length} block(s) allocated, ${freeOf().length} free block(s), ${failed.length} failed.`);
      return { frames, result: { cells: cellsOf(), failed: failed.slice(), free: freeOf() } };
    },
    gen(r) {
      const size = 6 + Math.floor(r() * 11), names = 'ABCDEFGH', toks = [], live = [];
      const steps = 3 + Math.floor(r() * 5);
      let k = 0;
      for (let i = 0; i < steps; i++) {
        if (live.length && r() < 0.4) { const j = Math.floor(r() * live.length); toks.push('-' + live[j]); live.splice(j, 1); }
        else {
          if (k >= names.length) break;
          const nm = names[k++];
          toks.push(`${nm}:${1 + Math.floor(r() * 5)}`);
          live.push(nm);
        }
      }
      return { size, ops: toks.join(' ') };
    },
    tests: [
      { input: { size: 16, ops: 'A:4 B:3 C:5 -B -A D:6' }, expect: { cells: ['D', 'D', 'D', 'D', 'D', 'D', '.', 'C', 'C', 'C', 'C', 'C', '.', '.', '.', '.'], failed: [], free: [[6, 1], [12, 4]] } },
      { input: { size: 4, ops: 'A:2 B:2 C:1' }, expect: { cells: ['A', 'A', 'B', 'B'], failed: ['C'], free: [] } },
      { input: { size: 10, ops: 'A:3 B:3 C:3 -A -C D:5' }, expect: { cells: ['.', '.', '.', 'B', 'B', 'B', '.', '.', '.', '.'], failed: ['D'], free: [[0, 3], [6, 4]] } },
      { input: { size: 5, ops: '' }, expect: { cells: ['.', '.', '.', '.', '.'], failed: [], free: [[0, 5]] } },
      { input: { size: 5, ops: 'A:2 X!' }, expect: { cells: ['A', 'A', '.', '.', '.'], failed: [], free: [[2, 3]] } },
    ],
  });

  /* ---------- heap memory: buddy allocator ---------- */
  A.add({
    id: 'buddy-allocator', name: 'Buddy memory allocator', domain: 'prog', skill: 'prog.heap', view: 'tree', family: 'Heap memory',
    summary: 'A buddy allocator keeps the heap in blocks whose sizes are powers of two. To serve a request it rounds the size up to a power of two, takes the smallest free block that is big enough, and splits it in halves until the size fits. Two halves that came from the same split are buddies. When both buddies are free, they merge back into their parent, so the free space stays in clean, aligned blocks. Many operating-system kernels use this scheme for page memory, because the buddy of a block is easy to find from its address.',
    complexity: [['Allocate', 'O(number of blocks) to search, plus O(log N) splits'], ['Free', 'O(log N) merges up the tree'], ['Waste', 'internal: a request is rounded up to a power of two']],
    code: ['root = one free block of 2^k units', 'need = the smallest power of two >= the request', 'pick the smallest free block with size >= need (leftmost on ties)', 'if none: the request fails', 'while the block is bigger than need: split it into two buddies, keep the left', 'mark the block as taken by NAME', 'free: unmark it; while its buddy is free too, merge the two into the parent', 'done: report the taken blocks and the free blocks'],
    inputs: [
      { key: 'k', label: 'Heap is 2^k units (k from 1 to 5)', type: 'int', default: '4', lo: 1, hi: 5 },
      { key: 'ops', label: 'Steps: NAME:size to allocate, -NAME to free', type: 'text', default: 'A:3 B:3 C:5 -B -A D:4', max: 80 },
    ],
    presets: [{ label: 'Splits and merges (default)', values: { k: '4', ops: 'A:3 B:3 C:5 -B -A D:4' } }, { label: 'Too big for the heap', values: { k: '2', ops: 'A:3 B:2' } }, { label: 'Internal waste: 5 rounds to 8', values: { k: '3', ops: 'A:5' } }],
    run({ k, ops }) {
      const N = 2 ** k, frames = [], failed = [];
      const root = { start: 0, size: N, name: null, kids: null };
      const leaves = (nd, out) => { if (nd.kids) nd.kids.forEach((c) => leaves(c, out)); else out.push(nd); return out; };
      const parentOf = (nd, x) => { if (!nd.kids) return null; if (nd.kids.includes(x)) return nd; return parentOf(nd.kids[0], x) || parentOf(nd.kids[1], x); };
      const snap = (line, note, marks) => {
        const ids = new Map(), list = [];
        const visit = (nd) => { ids.set(nd, String(ids.size)); list.push(nd); if (nd.kids) nd.kids.forEach(visit); };
        visit(root);
        const hl = {};
        (marks || []).forEach(([nd, kind]) => { hl[ids.get(nd)] = kind; });
        frames.push({ line, note, root: '0',
          nodes: list.map((nd) => ({ id: ids.get(nd), label: `${nd.start}:${nd.size}`, note: nd.name ? nd.name : (nd.kids ? 'split' : 'free'), children: nd.kids ? nd.kids.map((c) => ids.get(c)) : [] })),
          hl,
          side: [{ label: 'Taken (name start:size)', items: leaves(root, []).filter((x) => x.name).map((x) => `${x.name} ${x.start}:${x.size}`) }, { label: 'Failed requests', items: failed.slice() }] });
      };
      snap(0, `One free block of ${N} units, which is 2 to the power ${k}. Every block has a size that is a power of two. Blocks are written start:size, so 0:${N} is the block that starts at unit 0 and has ${N} units.`, [[root, 'frontier']]);
      const steps = String(ops == null ? '' : ops).split(/\s+/).filter(Boolean);
      for (const t of steps) {
        let m = /^([A-Z]):(\d+)$/.exec(t);
        if (m && Number(m[2]) >= 1) {
          const nm = m[1], want = Number(m[2]);
          if (leaves(root, []).some((x) => x.name === nm)) { snap(1, `${nm} is already in use. Skip this step.`); continue; }
          let need = 1;
          while (need < want) need *= 2;
          snap(1, `${nm} asks for ${want} units. Round up to ${need}, the smallest power of two that fits.`);
          let best = null;
          for (const x of leaves(root, [])) if (!x.name && x.size >= need && (best === null || x.size < best.size)) best = x;
          if (best === null) { failed.push(nm); snap(3, `No free block of ${need} units or more, so ${nm} fails.`); continue; }
          snap(2, `The smallest free block that fits is ${best.start}:${best.size}.`, [[best, 'compare']]);
          let cur = best;
          while (cur.size > need) {
            const half = cur.size / 2;
            cur.kids = [{ start: cur.start, size: half, name: null, kids: null }, { start: cur.start + half, size: half, name: null, kids: null }];
            snap(4, `Split ${cur.start}:${cur.size} into two buddies of ${half}. Keep the left one; the right buddy stays free.`, [[cur, 'active']]);
            cur = cur.kids[0];
          }
          cur.name = nm;
          snap(5, `${nm} takes ${cur.start}:${cur.size}.`, [[cur, 'done']]);
          continue;
        }
        m = /^-([A-Z])$/.exec(t);
        if (m) {
          const nm = m[1];
          const target = leaves(root, []).find((x) => x.name === nm);
          if (!target) { snap(1, `${nm} is not allocated, so there is nothing to free.`); continue; }
          target.name = null;
          snap(6, `Free ${nm} at ${target.start}:${target.size}.`, [[target, 'removed']]);
          let node = target;
          for (;;) {
            const parent = parentOf(root, node);
            if (!parent) break;
            const buddy = parent.kids[0] === node ? parent.kids[1] : parent.kids[0];
            if (buddy.kids || buddy.name) break;
            parent.kids = null;
            snap(6, `Buddy ${buddy.start}:${buddy.size} is free too, so merge the two into ${parent.start}:${parent.size}.`, [[parent, 'done']]);
            node = parent;
          }
          continue;
        }
        snap(1, `"${t}" is not a step. Use NAME:size or -NAME. Skip it.`);
      }
      const taken = leaves(root, []).filter((x) => x.name), freeL = leaves(root, []).filter((x) => !x.name);
      snap(7, `Done: ${taken.length} block(s) taken, ${freeL.length} free block(s), ${failed.length} failed.`);
      return { frames, result: { blocks: taken.map((x) => [x.name, x.start, x.size]), failed: failed.slice(), free: freeL.map((x) => [x.start, x.size]) } };
    },
    gen(r) {
      const k = 1 + Math.floor(r() * 4), names = 'ABCDEFGH', toks = [], live = [];
      const steps = 3 + Math.floor(r() * 5);
      let n = 0;
      for (let i = 0; i < steps; i++) {
        if (live.length && r() < 0.4) { const j = Math.floor(r() * live.length); toks.push('-' + live[j]); live.splice(j, 1); }
        else {
          if (n >= names.length) break;
          const nm = names[n++];
          toks.push(`${nm}:${1 + Math.floor(r() * (1 << k))}`);
          live.push(nm);
        }
      }
      return { k, ops: toks.join(' ') };
    },
    tests: [
      { input: { k: 4, ops: 'A:3 B:3 C:5 -B -A D:4' }, expect: { blocks: [['D', 0, 4], ['C', 8, 8]], failed: [], free: [[4, 4]] } },
      { input: { k: 2, ops: 'A:3 B:2' }, expect: { blocks: [['A', 0, 4]], failed: ['B'], free: [] } },
      { input: { k: 1, ops: '' }, expect: { blocks: [], failed: [], free: [[0, 2]] } },
      { input: { k: 3, ops: 'A:1 B:1 C:1 D:1 -A -B' }, expect: { blocks: [['C', 2, 1], ['D', 3, 1]], failed: [], free: [[0, 2], [4, 4]] } },
    ],
  });

  /* ---------- garbage collection: mark and sweep ---------- */
  A.add({
    id: 'mark-sweep', name: 'Mark-and-sweep garbage collection', domain: 'prog', skill: 'prog.heap', view: 'graph', family: 'Garbage collection',
    summary: 'A garbage collector finds the objects the program can still reach. An object is reachable if the program can get to it by following references from a root. The mark phase starts at the roots, which are the variables the program holds, and follows every reference, marking each object it visits. The sweep phase then walks the whole heap and frees every object that is not marked. Because reachability decides, a cycle of objects that nothing from the roots points to is freed too. A simple collector like this usually stops the program while it runs.',
    complexity: [['Time', 'O(V + E) to mark, plus O(V) to sweep'], ['Extra space', 'O(V) for the marks and the stack'], ['Finds', 'all unreachable garbage, including cycles']],
    code: ['mark: push the roots (the first root on top)', 'pop x: if x is already marked, skip it', 'else mark x and push its references, smallest name on top', 'sweep: visit every object in name order', 'if x is not marked: it is garbage, so free it', 'else: x is reachable, so keep it', 'done: report the marked and freed objects'],
    inputs: [
      { key: 'edges', label: 'References (A-B means A refers to B)', type: 'edges', default: 'A-B, B-C, C-A, D-E, F-G', max: 12 },
      { key: 'roots', label: 'Roots (variables the program holds)', type: 'text', default: 'A', max: 30 },
    ],
    presets: [{ label: 'Cycle with no root', values: { edges: 'A-B, B-A', roots: '' } }, { label: 'Chain from one root', values: { edges: 'A-B, B-C, C-D, E-F', roots: 'A' } }],
    run({ edges, roots }) {
      const frames = [], rootList = [];
      String(roots == null ? '' : roots).split(/[\s,]+/).filter(Boolean).forEach((x) => { if (!rootList.includes(x)) rootList.push(x); });
      const kids = Object.create(null), names = new Set(rootList);
      edges.forEach(([u, v]) => { names.add(u); names.add(v); (kids[u] = kids[u] || new Set()).add(v); });
      const all = [...names].sort();
      const refsOf = (x) => [...(kids[x] || [])].sort();
      const marked = new Set(), freed = [], nodeHl = {}, edgeHl = {};
      const stack = rootList.slice().reverse();
      const snap = (line, note) => frames.push({ line, note,
        nodes: all.map((id) => ({ id, label: id })), edges: edges.map(([u, v]) => [u, v, 1]), directed: true, weighted: false,
        nodeHl: Object.assign({}, nodeHl), edgeHl: Object.assign({}, edgeHl),
        side: [{ label: 'Stack (top last)', items: stack.slice() }, { label: 'Marked so far', items: [...marked].sort() }] });
      snap(0, rootList.length ? `Roots: ${rootList.join(', ')}. Push them on the stack, so the first root is on top.` : 'There are no roots, so nothing is reachable.');
      while (stack.length) {
        const x = stack.pop();
        if (marked.has(x)) { snap(1, `${x} is already marked, so skip it.`); continue; }
        marked.add(x); nodeHl[x] = 'done';
        const refs = refsOf(x);
        for (const y of refs.slice().reverse()) {
          if (!marked.has(y)) { stack.push(y); if (!nodeHl[y]) nodeHl[y] = 'frontier'; }
          edgeHl[H.ek(x, y, true)] = 'path';
        }
        const fresh = refs.filter((y) => !marked.has(y));
        snap(2, refs.length ? `Mark ${x}: reachable. It refers to ${refs.join(', ')}. ${fresh.length ? `Push ${fresh.join(', ')}, which are not marked yet.` : 'All of them are already marked, so there is nothing new to push.'}` : `Mark ${x}: reachable. It refers to nothing.`);
      }
      snap(3, 'The mark phase is done. Sweep: walk every object in name order.');
      for (const x of all) {
        if (marked.has(x)) snap(5, `${x} is marked, so it is reachable: keep it.`);
        else { freed.push(x); nodeHl[x] = 'removed'; snap(4, `${x} is not marked, so no root leads to it. It is garbage: free it.`); }
      }
      snap(6, `Done: ${marked.size} object(s) are reachable and ${freed.length} garbage object(s) were freed.`);
      return { frames, result: { marked: [...marked].sort(), freed: freed.slice() } };
    },
    gen(r) {
      const L = 'ABCDEF', n = 2 + Math.floor(r() * 5), e = [];
      for (let k = 0; k < n + 1; k++) {
        const a = L[Math.floor(r() * n)], b = L[Math.floor(r() * n)];
        if (r() < 0.7) e.push([a, b, 1]);
      }
      const rs = [], nr = Math.floor(r() * 3);
      for (let k = 0; k < nr; k++) { const x = L[Math.floor(r() * n)]; if (!rs.includes(x)) rs.push(x); }
      return { edges: e, roots: rs.join(', ') };
    },
    tests: [
      { input: { edges: [['A', 'B', 1], ['B', 'C', 1], ['C', 'A', 1], ['D', 'E', 1], ['F', 'G', 1]], roots: 'A' }, expect: { marked: ['A', 'B', 'C'], freed: ['D', 'E', 'F', 'G'] } },
      { input: { edges: [['A', 'B', 1], ['A', 'C', 1], ['C', 'D', 1]], roots: '' }, expect: { marked: [], freed: ['A', 'B', 'C', 'D'] } },
      { input: { edges: [], roots: 'Q' }, expect: { marked: ['Q'], freed: [] } },
      { input: { edges: [], roots: '' }, expect: { marked: [], freed: [] } },
      { input: { edges: [['A', 'B', 1], ['B', 'C', 1]], roots: 'C, A' }, expect: { marked: ['A', 'B', 'C'], freed: [] } },
    ],
  });

  /* ---------- garbage collection: reference counting ---------- */
  A.add({
    id: 'ref-counting', name: 'Reference counting (and why cycles leak)', domain: 'prog', skill: 'prog.heap', view: 'graph', family: 'Garbage collection',
    summary: "Reference counting gives each object a count of the references that point to it. When a count drops to 0, no reference points to the object, so it is freed at once, and each object it refers to loses one count. Each object is freed as soon as its count drops to 0, with no separate sweep, but the method cannot see cycles. Two objects that refer to each other keep each other's counts above 0, so they leak even after the program has dropped them.",
    complexity: [['Work', 'O(1) per reference change; freeing an object costs O(its references)'], ['Pause time', 'no separate sweep pause, but freeing a long chain of objects can happen all at once'], ['Weakness', 'cycles are never freed']],
    code: ['count one reference per edge and one per variable that holds an object', 'queue every object whose count is 0, then free the queue in order', 'free x: each object y that x refers to loses one count', 'a count that reaches 0 means y is queued too', 'drop a variable: its object loses one count; at 0 it is queued', 'done: freed objects are reclaimed; a cycle keeps its counts above 0'],
    inputs: [
      { key: 'edges', label: 'References (A-B means A refers to B)', type: 'edges', default: 'A-B, B-A, C-D', max: 12 },
      { key: 'roots', label: 'Variables that hold objects (one entry each)', type: 'text', default: 'A, C', max: 30 },
      { key: 'drop', label: 'Variables to drop, in order', type: 'text', default: 'A, C', max: 30 },
    ],
    presets: [{ label: 'Cycle leaks', values: { edges: 'A-B, B-A', roots: 'A', drop: 'A' } }, { label: 'Chain frees in a cascade', values: { edges: 'A-B, B-C, C-D', roots: 'A', drop: 'A' } }],
    run({ edges, roots, drop }) {
      const frames = [], dead = new Set(), freed = [];
      const toks = (s) => String(s == null ? '' : s).split(/[\s,]+/).filter(Boolean);
      const rootList = toks(roots), dropList = toks(drop);
      const names = new Set(rootList), kids = Object.create(null);
      edges.forEach(([u, v]) => { names.add(u); names.add(v); (kids[u] = kids[u] || new Set()).add(v); });
      const all = [...names].sort();
      const count = Object.create(null), hold = Object.create(null), nodeHl = {}, edgeHl = {};
      all.forEach((x) => { count[x] = 0; hold[x] = 0; });
      all.forEach((x) => { [...(kids[x] || [])].forEach((y) => { count[y] += 1; }); });
      rootList.forEach((x) => { count[x] += 1; hold[x] += 1; });
      const snap = (line, note) => frames.push({ line, note,
        nodes: all.map((id) => ({ id, label: id })), edges: edges.map(([u, v]) => [u, v, 1]), directed: true, weighted: false,
        nodeHl: Object.assign({}, nodeHl), edgeHl: Object.assign({}, edgeHl),
        nodeLabel: Object.fromEntries(all.filter((x) => !dead.has(x)).map((x) => [x, `count ${count[x]}`])),
        side: [{ label: 'Freed so far', items: freed.slice() }] });
      const q = [];
      const freeObj = (x) => {
        nodeHl[x] = 'active';
        snap(2, `${x} has no references left, so free it. It lets go of each object it refers to.`);
        dead.add(x); freed.push(x); nodeHl[x] = 'removed';
        for (const y of [...(kids[x] || [])].sort()) {
          count[y] -= 1;
          edgeHl[H.ek(x, y, true)] = 'path';
          if (count[y] === 0) { nodeHl[y] = 'frontier'; q.push(y); snap(3, `${y} lost its last reference from ${x}, so queue ${y}.`); }
          else snap(3, `${x} refers to ${y}, which drops to ${count[y]} reference(s), so keep it.`);
        }
      };
      const drain = () => { while (q.length) freeObj(q.shift()); };
      snap(0, 'Count the references: each edge is one reference, and each variable that holds an object is one reference.');
      for (const x of all) snap(0, `${x} is referred to ${count[x]} time(s) in all, by edges and variables together.`);
      for (const x of all) {
        if (count[x] === 0) { nodeHl[x] = 'frontier'; q.push(x); snap(1, `${x} has no references at all, so queue it.`); }
      }
      drain();
      for (const d of dropList) {
        if (hold[d] === 0) { snap(4, `${d} is not held by any variable, so there is nothing to drop.`); continue; }
        hold[d] -= 1; count[d] -= 1;
        if (count[d] === 0) { nodeHl[d] = 'frontier'; q.push(d); snap(4, `Drop ${d}: its count reaches 0, so queue it.`); drain(); }
        else snap(4, `Drop ${d}: its count goes to ${count[d]}. Something still refers to it, so keep it.`);
      }
      const alive = all.filter((x) => !dead.has(x));
      alive.forEach((x) => { nodeHl[x] = 'done'; });
      snap(5, `Done. Freed: ${freed.join(', ') || 'nothing'}. Still alive: ${alive.join(', ') || 'nothing'}.${alive.length ? ' Each one still has a reference from something alive, so its count never reaches 0.' : ''}`);
      return { frames, result: { freed: freed.slice(), alive } };
    },
    gen(r) {
      const L = 'ABCDE'.slice(0, 2 + Math.floor(r() * 4)), e = [];
      L.split('').forEach((a) => L.split('').forEach((b) => { if (r() < 0.25) e.push([a, b, 1]); }));
      const rs = [], nr = 1 + Math.floor(r() * 3);
      for (let k = 0; k < nr; k++) rs.push(L[Math.floor(r() * L.length)]);
      const ds = rs.filter(() => r() < 0.6);
      return { edges: e.slice(0, 12), roots: rs.join(', '), drop: ds.join(', ') };
    },
    tests: [
      { input: { edges: [['A', 'B', 1], ['B', 'A', 1], ['C', 'D', 1]], roots: 'A, C', drop: 'A, C' }, expect: { freed: ['C', 'D'], alive: ['A', 'B'] } },
      { input: { edges: [['A', 'B', 1], ['B', 'C', 1]], roots: 'A', drop: 'A' }, expect: { freed: ['A', 'B', 'C'], alive: [] } },
      { input: { edges: [], roots: '', drop: '' }, expect: { freed: [], alive: [] } },
      { input: { edges: [['X', 'Y', 1]], roots: '', drop: '' }, expect: { freed: ['X', 'Y'], alive: [] } },
      { input: { edges: [['A', 'B', 1], ['B', 'A', 1]], roots: 'A', drop: 'A' }, expect: { freed: [], alive: ['A', 'B'] } },
    ],
  });

  /* ---------- the call stack: recursion ---------- */
  A.add({
    id: 'call-stack-recursion', name: 'Call stack during recursion (factorial)', domain: 'prog', skill: 'prog.control', view: 'array', family: 'Calls and the stack',
    summary: 'Each call to a function gets a frame on the call stack: its own copy of the parameters and a place to return to. A recursive function calls itself, so one frame waits on the stack for each unfinished call. Factorial shows the pattern: fact(4) waits for fact(3), which waits for fact(2), and so on, until the base case returns 1. Then each frame multiplies and returns. Deep recursion uses memory in proportion to its depth, so very deep recursion can overflow the stack.',
    complexity: [['Time', 'O(n) calls'], ['Space', 'O(n) stack frames at the deepest point'], ['Needs', 'a base case that stops the calls']],
    code: ['function fact(n):', '  if n <= 1: return 1', '  r = fact(n - 1)   (this frame waits here)', '  return n × r', 'done: fact(n) is the answer'],
    inputs: [{ key: 'n', label: 'n (0 to 10)', type: 'int', default: '4', lo: 0, hi: 10 }],
    presets: [{ label: 'Base case only (1)', values: { n: '1' } }, { label: 'Zero is a base case too', values: { n: '0' } }, { label: 'Deeper: 8', values: { n: '8' } }],
    run({ n }) {
      const stack = [], frames = [], ret = [];
      let maxDepth = 0;
      const snap = (line, note, hl) => frames.push({ line, note,
        rows: [{ label: 'call stack (bottom to top)', cells: stack.slice(), hl: hl || {} }],
        side: [{ label: 'Returned so far', items: ret.slice() }] });
      const fact = (k) => {
        stack.push(`fact(${k})`);
        maxDepth = Math.max(maxDepth, stack.length);
        const top = stack.length - 1;
        snap(0, `Call fact(${k}). Push its frame onto the stack.`, { [top]: 'active' });
        let res;
        if (k <= 1) {
          res = 1;
          snap(1, `fact(${k}) is the base case, so its answer is 1 with no further call.`, { [top]: 'done' });
        } else {
          snap(2, `fact(${k}) needs fact(${k - 1}) before it can multiply. Its frame waits on the stack.`, { [top]: 'current' });
          const sub = fact(k - 1);
          res = k * sub;
          snap(3, `fact(${k - 1}) returned ${sub}, so fact(${k}) computes ${k} × ${sub} = ${res}.`, { [top]: 'done' });
        }
        stack.pop();
        ret.push(`fact(${k}) = ${res}`);
        snap(3, `fact(${k}) returns ${res}, and its frame is removed.`);
        return res;
      };
      const value = fact(n);
      snap(4, `Done: fact(${n}) = ${value}. The deepest point had ${maxDepth} frame(s) on the stack.`);
      return { frames, result: { value, maxDepth } };
    },
    gen(r) { return { n: Math.floor(r() * 9) }; },
    tests: [
      { input: { n: 4 }, expect: { value: 24, maxDepth: 4 } },
      { input: { n: 0 }, expect: { value: 1, maxDepth: 1 } },
      { input: { n: 1 }, expect: { value: 1, maxDepth: 1 } },
      { input: { n: 5 }, expect: { value: 120, maxDepth: 5 } },
    ],
  });

  /* ---------- dispatch: virtual method table ---------- */
  A.add({
    id: 'vtable-dispatch', name: 'Virtual method dispatch through a vtable', domain: 'prog', skill: 'prog.poly', view: 'table', family: 'Dispatch and inheritance',
    summary: 'Virtual method dispatch lets a call pick the right method at run time. Each class gets a vtable, a table of function pointers with one slot per method. A derived class starts from a copy of its base class vtable and overwrites the slots it overrides. An object points to its class vtable, so a call reads the slot for the method name and jumps to the function stored there. Slot numbers never change, so the lookup takes a fixed number of steps. The lab uses single inheritance and three fixed slots; real compilers add details it leaves out, such as multiple inheritance.',
    complexity: [['Call', 'O(1): one pointer read and one indexed read'], ['Space', 'one pointer per object, one table per class'], ['Trade-off', 'an extra indirect jump, which the processor may fail to predict']],
    code: ['vtable of a class starts as a copy of its base class vtable', 'for each method the class defines: vtable[slot] = its own function', 'call obj.M(): read the class of obj and its vtable', 'f = vtable[class of obj][slot of M]', 'jump to f, which was chosen at run time', 'done: the function that runs'],
    inputs: [
      { key: 'type', label: 'Class of the object', type: 'choice', default: 'Puppy', options: [['Animal', 'Animal'], ['Dog', 'Dog'], ['Puppy', 'Puppy']] },
      { key: 'method', label: 'Method to call', type: 'choice', default: 'move', options: [['speak', 'speak'], ['move', 'move'], ['eat', 'eat']] },
    ],
    presets: [{ label: 'Puppy speaks its own way', values: { type: 'Puppy', method: 'speak' } }, { label: 'Dog eats (inherited)', values: { type: 'Dog', method: 'eat' } }],
    run({ type, method }) {
      const SLOTS = ['speak', 'move', 'eat'], ORDER = ['Animal', 'Dog', 'Puppy'];
      const BASE = { Animal: null, Dog: 'Animal', Puppy: 'Dog' };
      const OWN = { Animal: { speak: 'Animal.speak', move: 'Animal.move', eat: 'Animal.eat' }, Dog: { speak: 'Dog.speak', move: 'Dog.move' }, Puppy: { speak: 'Puppy.speak' } };
      const vt = Object.create(null), frames = [];
      const table = (hl) => ({ cols: SLOTS.map((s, i) => `slot ${i}: ${s}`), rows: ORDER.map((c) => (vt[c] ? vt[c].slice() : ['', '', ''])), rowLabels: ORDER.slice(), corner: 'class', hl: hl || {} });
      const rowHl = (row, kind) => { const o = {}; SLOTS.forEach((_, j) => { o[`${row},${j}`] = kind; }); return o; };
      frames.push(Object.assign({ line: 0, note: 'Each class has a vtable: a row of function pointers, one slot per method. A slot number never changes.' }, table()));
      for (const c of ORDER) {
        const row = ORDER.indexOf(c);
        vt[c] = BASE[c] ? vt[BASE[c]].slice() : ['', '', ''];
        if (BASE[c]) frames.push(Object.assign({ line: 0, note: `${c} extends ${BASE[c]}, so it starts from a copy of ${BASE[c]}'s row.` }, table(rowHl(row, 'frontier'))));
        else frames.push(Object.assign({ line: 0, note: `${c} has no base class, so its row starts empty.` }, table(rowHl(row, 'frontier'))));
        SLOTS.forEach((m, i) => {
          if (!OWN[c][m]) return;
          vt[c][i] = OWN[c][m];
          frames.push(Object.assign({ line: 1, note: `${c} ${BASE[c] ? 'overrides' : 'defines'} ${m}: slot ${i} now points to ${OWN[c][m]}.` }, table({ [`${row},${i}`]: 'write' })));
        });
      }
      const row = ORDER.indexOf(type), col = SLOTS.indexOf(method), impl = vt[type][col];
      frames.push(Object.assign({ line: 2, note: `Call ${method}() on a ${type} object. Its hidden pointer, set when the object was made, leads to the ${type} row of the table.` }, table(rowHl(row, 'active'))));
      frames.push(Object.assign({ line: 3, note: `${method} is in slot ${col}, so look in column ${col} of that row.` }, table({ [`${row},${col}`]: 'compare' })));
      frames.push(Object.assign({ line: 4, note: `The entry is ${impl}. Jump there.` }, table({ [`${row},${col}`]: 'done' })));
      frames.push(Object.assign({ line: 5, note: `${impl} runs. The function was chosen at run time, from the class of the object.` }, table({ [`${row},${col}`]: 'done' })));
      return { frames, result: { implementation: impl, slot: col } };
    },
    gen(r) {
      const types = ['Animal', 'Dog', 'Puppy'], methods = ['speak', 'move', 'eat'];
      return { type: types[Math.floor(r() * 3)], method: methods[Math.floor(r() * 3)] };
    },
    tests: [
      { input: { type: 'Puppy', method: 'move' }, expect: { implementation: 'Dog.move', slot: 1 } },
      { input: { type: 'Animal', method: 'eat' }, expect: { implementation: 'Animal.eat', slot: 2 } },
      { input: { type: 'Dog', method: 'speak' }, expect: { implementation: 'Dog.speak', slot: 0 } },
      { input: { type: 'Puppy', method: 'eat' }, expect: { implementation: 'Animal.eat', slot: 2 } },
    ],
  });

  /* ---------- inheritance: C3 method resolution order ---------- */
  A.add({
    id: 'c3-linearization', name: 'Method resolution order (C3 linearization)', domain: 'prog', skill: 'prog.poly', view: 'graph', family: 'Dispatch and inheritance',
    summary: 'When a class has several base classes, the language needs one fixed order in which to search for methods: the method resolution order, or MRO. C3 linearization builds that order. A class comes first, then comes the merge of the orders of its bases with the list of its bases. A head is the first item of a list, and a tail is everything after it. The merge takes the first head that is not in the tail of any list, and it fails when no such head exists. Python uses C3 for its MRO, and a failure means the class hierarchy has no consistent order.',
    complexity: [['Time', 'about O(n^2 × k) to merge an order of n classes with k bases, using the lab\'s simple scans'], ['Space', 'O(n) per class order'], ['Failure', 'the merge can be stuck, which gives no order']],
    code: ['L(c) = c, then merge(L(B1), ..., L(Bn), [B1, ..., Bn])', 'first work out each base, recursively', 'merge: scan the list heads in order; a head is good if it is in no list tail', 'take the first good head: append it, and remove it from the front of every list', 'no good head while lists remain: no order exists, so the answer is null', 'done: L(target) is the method resolution order'],
    inputs: [
      { key: 'classes', label: 'Classes: Name: Base1, Base2; ... (bases in order)', type: 'text', default: 'A: ; B: A; C: A; D: B, C', max: 120 },
      { key: 'target', label: 'Class to resolve', type: 'text', default: 'D', max: 20 },
    ],
    presets: [{ label: 'Chain', values: { classes: 'A: ; B: A; C: B; D: C', target: 'D' } }, { label: 'No consistent order', values: { classes: 'O: ; A: O; B: O; X: A, B; Y: B, A; Z: X, Y', target: 'Z' } }],
    run({ classes, target }) {
      const decl = Object.create(null), names = new Set(), frames = [];
      String(classes == null ? '' : classes).split(';').map((s) => s.trim()).filter(Boolean).forEach((entry) => {
        const i = entry.indexOf(':');
        const name = (i < 0 ? entry : entry.slice(0, i)).trim();
        if (!name) return;
        const bases = i < 0 ? [] : entry.slice(i + 1).split(',').map((s) => s.trim()).filter(Boolean);
        decl[name] = bases;
        names.add(name);
        bases.forEach((b) => names.add(b));
      });
      const T = String(target == null ? '' : target).trim();
      if (!T) {
        frames.push({ line: 0, note: 'Name the class to resolve.', nodes: [], edges: [], directed: true, weighted: false });
        frames.push({ line: 5, note: 'No class was named, so there is no order.', nodes: [], edges: [], directed: true, weighted: false });
        return { frames, result: null };
      }
      names.add(T);
      const basesOf = (c) => decl[c] || [];
      const nodeList = [...names].sort();
      const edgeList = [];
      Object.keys(decl).sort().forEach((c) => decl[c].forEach((b) => edgeList.push([c, b, 1])));
      const L = Object.create(null), busy = new Set(), nodeHl = {}, edgeHl = {};
      let lists = [], out = [];
      const snap = (line, note) => frames.push({ line, note,
        nodes: nodeList.map((id) => ({ id, label: id })), edges: edgeList, directed: true, weighted: false,
        nodeHl: Object.assign({}, nodeHl), edgeHl: Object.assign({}, edgeHl),
        side: [{ label: 'Lists being merged (head first)', items: lists.map((l) => (l.length ? l.join(' ') : '(empty)')) }, { label: 'Order built so far', items: out.slice() }] });
      const fail = (c, line, note) => { busy.delete(c); L[c] = null; nodeHl[c] = 'removed'; lists = []; out = []; snap(line, note); return null; };
      const lin = (c) => {
        if (c in L) return L[c];
        if (busy.has(c)) { snap(1, `${c} depends on itself, directly or through its bases: no order exists.`); return null; }
        busy.add(c); nodeHl[c] = 'active';
        const bs = basesOf(c);
        snap(1, bs.length ? `Work out ${c}. Its bases are ${bs.join(', ')}, so work those out first.` : `${c} has no bases, so its order is just ${c}.`);
        if (!bs.length) {
          L[c] = [c]; busy.delete(c); nodeHl[c] = 'done'; out = [c]; lists = [];
          snap(5, `${c} is done: its order is ${c}.`);
          return L[c];
        }
        const bl = [];
        for (const b of bs) {
          const lb = lin(b);
          if (lb === null) return fail(c, 4, `${c} cannot be ordered, because one of its bases cannot be.`);
          bl.push(lb.slice());
        }
        lists = [...bl, bs.slice()];
        out = [c];
        bs.forEach((b) => { edgeHl[H.ek(c, b, true)] = 'path'; });
        snap(2, `Merge the lists for ${c}. Each list is shown head first, and | separates them: ${lists.map((l) => l.join(' ')).join(' | ')}.`);
        while (lists.some((l) => l.length)) {
          let pick = null;
          for (const l of lists) {
            if (!l.length) continue;
            const h = l[0];
            if (lists.some((m) => m.slice(1).includes(h))) { snap(2, `${h} is in the tail of another list, so it must wait. Try the next head.`); continue; }
            pick = h;
            break;
          }
          if (pick === null) return fail(c, 4, `Every head is in some tail, so ${c} has no consistent order. The answer is null.`);
          lists = lists.map((l) => (l.length && l[0] === pick ? l.slice(1) : l));
          out.push(pick);
          snap(3, `Take ${pick}: it is a head that is in no tail. Add it to the order.`);
        }
        L[c] = out.slice(); busy.delete(c); nodeHl[c] = 'done';
        snap(5, `${c} is done: its order is ${out.join(' ')}.`);
        return L[c];
      };
      snap(0, `Work out the method resolution order for ${T}.`);
      const result = lin(T);
      lists = []; out = result ? result.slice() : [];
      snap(5, result ? `The method resolution order for ${T} is ${result.join(', ')}.` : `${T} has no consistent order, so the result is null.`);
      return { frames, result: result === undefined ? null : result };
    },
    gen(r) {
      const N = 3 + Math.floor(r() * 4), L = 'ABCDEFG', parts = [];
      for (let i = 0; i < N; i++) {
        const pool = L.slice(0, i);
        const nb = Math.min(pool.length, Math.floor(r() * 3));
        const bases = [];
        for (let k = 0; k < nb; k++) { const b = pool[Math.floor(r() * pool.length)]; if (!bases.includes(b)) bases.push(b); }
        parts.push(`${L[i]}: ${bases.join(', ')}`);
      }
      return { classes: parts.join('; '), target: L[N - 1] };
    },
    tests: [
      { input: { classes: 'A: ; B: A; C: A; D: B, C', target: 'D' }, expect: ['D', 'B', 'C', 'A'] },
      { input: { classes: 'A: ; B: A; C: A; D: B, C', target: 'A' }, expect: ['A'] },
      { input: { classes: 'O: ; A: O; B: O; X: A, B; Y: B, A; Z: X, Y', target: 'Z' }, expect: null },
      { input: { classes: 'A: ; B: A; C: B; D: C', target: 'D' }, expect: ['D', 'C', 'B', 'A'] },
    ],
  });

  /* ---------- concurrency: lost update ---------- */
  A.add({
    id: 'race-interleaving', name: 'Lost update: interleaving two threads', domain: 'prog', skill: 'prog.concurrency', view: 'table', family: 'Concurrency',
    summary: 'Two threads share a counter. Each thread reads the counter into a private register, adds 1, and writes the register back. If the steps interleave so that both threads read before either one writes, one update is lost. This is a race condition: the result depends on the order in which the steps run. The schedule you enter sets the exact order, so you can see when the loss happens and how a lock would prevent it. Real programs race on machine instructions rather than these three steps; this lab uses three steps per thread to keep the trace short.',
    complexity: [['Time', 'O(number of steps)'], ['Steps', 'three per thread: read, add, write'], ['Outcomes', 'the counter ends at 1 or 2 here']],
    code: ['x = 0; each thread has its own register', 'read: reg = x', 'add: reg = reg + 1', 'write: x = reg (x is overwritten without a check)', 'run the schedule one step at a time', 'done: x is 2 only if no update was lost'],
    inputs: [{ key: 'schedule', label: 'Schedule: letters A and B, three of each', type: 'text', default: 'A B A B A B', max: 30 }],
    presets: [{ label: 'Both read before either writes', values: { schedule: 'A B A B A B' } }, { label: 'Serial: A finishes first', values: { schedule: 'A A A B B B' } }, { label: 'Invalid: too few steps', values: { schedule: 'A A B B' } }],
    run({ schedule }) {
      const toks = String(schedule == null ? '' : schedule).trim().split(/\s+/).filter(Boolean);
      const frames = [], rows = [];
      const view = (hl) => ({ cols: ['Step', 'Runs', 'A register', 'B register', 'x (shared)'], rows: rows.map((r) => r.slice()), hl: hl || {} });
      const valid = toks.length === 6 && toks.every((t) => t === 'A' || t === 'B') && toks.filter((t) => t === 'A').length === 3;
      if (!valid) {
        frames.push(Object.assign({ line: 4, note: 'The schedule needs exactly three A steps and three B steps, written as letters, such as A B A B A B.' }, view()));
        frames.push(Object.assign({ line: 5, note: 'There is no valid schedule to run, so there is no result.' }, view()));
        return { frames, result: null };
      }
      let x = 0, regA = null, regB = null;
      const seen = { A: 0, B: 0 };
      frames.push(Object.assign({ line: 0, note: 'The shared counter x starts at 0. Each thread has its own register, a small private storage slot. Each thread reads x, adds 1, then writes back.' }, view()));
      frames.push(Object.assign({ line: 4, note: 'Thread A runs three steps in order: read x, add 1, write x. The other thread can run in between, so the schedule decides the order.' }, view()));
      frames.push(Object.assign({ line: 4, note: 'Thread B runs the same three steps in order. The schedule decides how A and B interleave.' }, view()));
      for (const t of toks) {
        const k = seen[t];
        seen[t] += 1;
        let line, note, kind = 'compare';
        if (k === 0) {
          if (t === 'A') regA = x; else regB = x;
          line = 1; note = `Thread ${t} reads x (${x}) into its register.`;
        } else if (k === 1) {
          if (t === 'A') regA += 1; else regB += 1;
          line = 2; note = `Thread ${t} adds 1 to its register, which now holds ${t === 'A' ? regA : regB}.`;
        } else {
          x = t === 'A' ? regA : regB;
          line = 3; note = `Thread ${t} writes ${x} to x. Whatever x held before is overwritten.`; kind = 'write';
        }
        rows.push([rows.length + 1, `${t}: ${['read', 'add', 'write'][k]}`, regA, regB, x]);
        frames.push(Object.assign({ line, note }, view({ [`${rows.length - 1},4`]: kind })));
      }
      frames.push(Object.assign({ line: 5, note: x === 2 ? 'Both updates were kept: x is 2.' : `x ends at ${x}, not 2. One update was lost, because both threads read the same old value.` }, view()));
      return { frames, result: { counter: x, outcome: x === 2 ? 'correct' : 'lost update' } };
    },
    gen(r) {
      const a = ['A', 'A', 'A', 'B', 'B', 'B'];
      for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); const tmp = a[i]; a[i] = a[j]; a[j] = tmp; }
      return { schedule: a.join(' ') };
    },
    tests: [
      { input: { schedule: 'A B A B A B' }, expect: { counter: 1, outcome: 'lost update' } },
      { input: { schedule: 'A A A B B B' }, expect: { counter: 2, outcome: 'correct' } },
      { input: { schedule: 'B B B A A A' }, expect: { counter: 2, outcome: 'correct' } },
      { input: { schedule: 'A B B B A A' }, expect: { counter: 1, outcome: 'lost update' } },
      { input: { schedule: 'A A B' }, expect: null },
    ],
  });

  /* ---------- concurrency: threads queued on a mutex ---------- */
  A.add({
    id: 'mutex-schedule', name: 'Mutex: threads queued on a lock', domain: 'prog', skill: 'prog.concurrency', view: 'gantt', family: 'Concurrency',
    summary: 'A mutex, or lock, lets only one thread hold a shared resource at a time. A thread that asks for a busy lock joins a queue and waits. When the holder releases the lock, the thread at the front of the queue takes it at once. The queue is first come, first served, so no waiting thread overtakes another. The timeline shows who holds the lock when, and the queue shows who is waiting. Long holds make the waits add up quickly.',
    complexity: [['Time', 'O(n log n) with a priority queue of events, the textbook bound; this lab re-sorts its event list at every step, which is slower (about O(n^2 log n))'], ['Queue rule', 'FIFO: first come, first served'], ['Risk', 'convoy: one long hold delays every thread behind it']],
    code: ['events: each thread asks for the lock at its arrival time', 'process events by time; a release comes before an arrival at the same time', 'arrival: if the lock is free, take it; else join the back of the queue', 'release: the front of the queue takes the lock at once', 'the holder keeps the lock for its hold time, then releases it', 'done: report the grant order and each wait'],
    inputs: [
      { key: 'arrival', label: 'Arrival times (T1, T2, ...)', type: 'numbers', default: '0 1 1 4', max: 6, int: true, lo: 0, hi: 20 },
      { key: 'hold', label: 'Hold times, same order', type: 'numbers', default: '3 2 2 1', max: 6, int: true, lo: 1, hi: 10 },
    ],
    presets: [{ label: 'Convoy: a long holder first', values: { arrival: '0 1 2', hold: '8 1 1' } }, { label: 'Idle gap', values: { arrival: '0 10', hold: '3 2' } }],
    run({ arrival, hold }) {
      const frames = [], N = arrival.length;
      const nm = (i) => `T${i + 1}`;
      if (hold.length !== N) {
        frames.push({ line: 0, note: 'Give one hold time for each arrival time.', segments: [], end: 1, now: 0 });
        frames.push({ line: 5, note: 'The two lists have different lengths, so there is no schedule.', segments: [], end: 1, now: 0 });
        return { frames, result: null };
      }
      let events = arrival.map((a, i) => ({ t: a, ord: 2, i, kind: 'arrive' }));
      let holder = null, holdStart = 0, idleFrom = 0;
      const queue = [], segs = [], acquired = [], waits = Array(N).fill(0), log = [];
      const acquire = (i, t) => {
        if (idleFrom !== null && t > idleFrom) segs.push({ start: idleFrom, end: t, label: null });
        idleFrom = null;
        holder = i; holdStart = t; waits[i] = t - arrival[i]; acquired.push(nm(i));
        events.push({ t: t + hold[i], ord: 0, i, kind: 'release' });
      };
      while (events.length) {
        events.sort((x, y) => x.t - y.t || x.ord - y.ord || x.i - y.i);
        const ev = events.shift(), t = ev.t;
        let line, note;
        if (ev.kind === 'arrive') {
          if (holder === null) {
            acquire(ev.i, t); line = 2;
            note = `${nm(ev.i)} asks for the lock at ${t}. The lock is free, so ${nm(ev.i)} takes it at once and keeps it for ${hold[ev.i]}.`;
          } else {
            queue.push(ev.i); line = 2;
            note = `${nm(ev.i)} asks for the lock at ${t}, but ${nm(holder)} holds it. ${nm(ev.i)} joins the back of the queue.`;
          }
        } else {
          const h = ev.i;
          segs.push({ start: holdStart, end: t, label: nm(h) });
          holder = null; line = 3;
          if (queue.length) {
            const nx = queue.shift();
            note = `${nm(h)} releases the lock at ${t}. ${nm(nx)} is at the front of the queue, so it takes the lock now, after waiting ${t - arrival[nx]}.`;
            acquire(nx, t);
          } else {
            idleFrom = t;
            note = `${nm(h)} releases the lock at ${t}. Nobody is waiting, so the lock is free.`;
          }
        }
        log.push({ t, line, note, holder, holdStart, idleFrom, queue: queue.slice(), segs: segs.slice() });
      }
      const end = Math.max(1, segs.length ? Math.max(...segs.map((s) => s.end)) : 1);
      frames.push({ line: 0, note: N ? `${N} thread(s) want the same lock. A mutex lets one thread hold it at a time; the rest wait in a queue.` : 'No threads: nothing to schedule.', segments: [], end, now: 0, side: [{ label: 'Queue (front first)', items: [] }], vars: { holder: 'none' } });
      for (const e of log) {
        const shown = e.segs.map((s) => ({ ...s }));
        if (e.holder !== null && e.t > e.holdStart) shown.push({ start: e.holdStart, end: e.t, label: nm(e.holder) });
        else if (e.holder === null && e.idleFrom !== null && e.t > e.idleFrom) shown.push({ start: e.idleFrom, end: e.t, label: null });
        frames.push({ line: e.line, note: e.note, segments: shown, end, now: e.t,
          side: [{ label: 'Queue (front first)', items: e.queue.map((i) => nm(i)) }],
          vars: { holder: e.holder === null ? 'none' : nm(e.holder), time: e.t } });
      }
      const avg = N ? waits.reduce((a, b) => a + b, 0) / N : 0;
      frames.push({ line: 5, note: N ? `Done. Grant order: ${acquired.join(', ')}. Average wait ${r2(avg)}.` : 'Nothing to schedule.', segments: segs.slice(), end, now: end, side: [{ label: 'Queue (front first)', items: [] }], vars: { holder: 'none' } });
      return { frames, result: { order: acquired.slice(), waits: waits.slice(), avgWait: r2(avg) } };
    },
    gen(r) {
      const k = 1 + Math.floor(r() * 5);
      return { arrival: H.ints(r, k, 0, 12), hold: H.ints(r, k, 1, 6) };
    },
    tests: [
      { input: { arrival: [0, 1, 1, 4], hold: [3, 2, 2, 1] }, expect: { order: ['T1', 'T2', 'T3', 'T4'], waits: [0, 2, 4, 3], avgWait: 2.25 } },
      { input: { arrival: [0, 0], hold: [2, 2] }, expect: { order: ['T1', 'T2'], waits: [0, 2], avgWait: 1 } },
      { input: { arrival: [5, 0, 9], hold: [1, 2, 1] }, expect: { order: ['T2', 'T1', 'T3'], waits: [0, 0, 0], avgWait: 0 } },
      { input: { arrival: [], hold: [] }, expect: { order: [], waits: [], avgWait: 0 } },
      { input: { arrival: [1, 2], hold: [3] }, expect: null },
    ],
  });
})();

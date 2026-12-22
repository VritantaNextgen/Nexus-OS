/* Algorithm Lab, math-geometry group: number theory, sampling, computational geometry,
   numerical methods, bit tricks and cellular automata. Spec: docs/algo_specs/math-geometry.md.
   Contract: docs/ALGO_BRIEF.md. */
(function () {
  'use strict';
  const A = (typeof window !== 'undefined' ? window : globalThis).NXALGO;
  const { H } = A;

  /* ================= Number theory ================= */

  A.add({
    id: 'gcd-euclid',
    name: "Euclid's greatest common divisor",
    domain: 'dsa',
    skill: 'dsa.paradigms',
    view: 'table',
    family: 'Number theory',
    summary: 'The greatest common divisor (GCD) of two whole numbers is the biggest whole number that divides both of them. Euclid noticed that gcd(a, b) equals gcd(b, a mod b), because any number that divides a and b also divides the remainder. So replace the pair again and again until the remainder is 0. The last non-zero number is the answer. It needs only a few steps even for large numbers, which is why it is used to simplify fractions and in some cryptographic computations.',
    complexity: [['Time', 'O(log min(a, b)) division steps'], ['Extra space', 'O(1)'], ['Use', 'reduce a fraction by dividing top and bottom by the GCD']],
    code: ['while b is not 0:', '  r = a mod b', '  a, b = b, r', 'done: a is the GCD'],
    inputs: [
      { key: 'a', label: 'First number a', type: 'int', default: '1071', lo: 0, hi: 9999 },
      { key: 'b', label: 'Second number b', type: 'int', default: '462', lo: 0, hi: 9999 },
    ],
    presets: [
      { label: 'Classic: 1071 and 462', values: { a: '1071', b: '462' } },
      { label: 'Coprime: 35 and 64', values: { a: '35', b: '64' } },
      { label: 'One is zero: 0 and 18', values: { a: '0', b: '18' } },
    ],
    run({ a, b }) {
      const frames = [], rows = [];
      let x = a, y = b;
      const state = (line, note, hl) => ({
        line, note, cols: ['a', 'b', 'a mod b'], rows: rows.map((rw) => rw.slice()), hl: hl || {}, vars: { a: x, b: y },
      });
      frames.push(state(0, `Start with a = ${x} and b = ${y}. Euclid's rule: gcd(a, b) = gcd(b, a mod b), and gcd(a, 0) = a.`));
      while (y !== 0) {
        frames.push(state(0, `b = ${y} is not 0, so keep going.`));
        const r = x % y;
        rows.push([x, y, r]);
        frames.push(state(1, `${x} mod ${y} = ${r}. The remainder is smaller than b, so the pair shrinks.`, { [`${rows.length - 1},2`]: 'compare' }));
        x = y;
        y = r;
        frames.push(state(2, `Now a = ${x} and b = ${y}.`, { [`${rows.length - 1},2`]: 'compare' }));
      }
      frames.push(state(0, 'b = 0, so stop.'));
      const hl = rows.length ? { [`${rows.length - 1},1`]: 'final' } : {};
      frames.push(state(3, rows.length
        ? `The last non-zero b, ${x}, is the GCD. Every common divisor divides it, and it divides both numbers.`
        : `b was 0 from the start, so the GCD is a = ${x}.`, hl));
      return { frames, result: x };
    },
    gen(r) { return { a: Math.floor(r() * 1000), b: Math.floor(r() * 1000) }; },
    tests: [
      { input: { a: 1071, b: 462 }, expect: 21 },
      { input: { a: 0, b: 0 }, expect: 0 },
      { input: { a: 7, b: 0 }, expect: 7 },
      { input: { a: 0, b: 5 }, expect: 5 },
      { input: { a: 12, b: 18 }, expect: 6 },
    ],
  });

  A.add({
    id: 'extended-euclid',
    name: 'Extended Euclid and modular inverse',
    domain: 'dsa',
    skill: 'dsa.paradigms',
    view: 'table',
    family: 'Number theory',
    summary: 'Extended Euclid goes one step further than the GCD. Next to the gcd it finds whole numbers x and y with a × x + m × y = gcd(a, m). Keep two extra columns of coefficients while the ordinary Euclidean steps run, and read x and y off the last row. When the gcd is 1, x mod m is the modular inverse of a: the whole number v that makes a × v leave remainder 1 when divided by m. Inverses let you divide in modular arithmetic, the kind of arithmetic that clock faces and many cryptosystems such as RSA use. If the gcd is larger than 1, a has no inverse modulo m.',
    complexity: [['Time', 'O(log m) division steps'], ['Extra space', 'O(1)'], ['Result', 'x, y with a·x + m·y = gcd(a, m)']],
    code: [
      'old_r, r = a, m;  old_s, s = 1, 0;  old_t, t = 0, 1',
      'while r is not 0:',
      '  q = old_r div r',
      '  (old_r, r) = (r, old_r − q·r);  (old_s, s) = (s, old_s − q·s);  (old_t, t) = (t, old_t − q·t)',
      'done: gcd = old_r, x = old_s, y = old_t',
      'if gcd = 1: inverse = x mod m',
    ],
    inputs: [
      { key: 'a', label: 'Number a', type: 'int', default: '3', lo: 0, hi: 9999 },
      { key: 'm', label: 'Modulus m', type: 'int', default: '7', lo: 1, hi: 9999 },
    ],
    presets: [
      { label: 'Inverse exists: 3 mod 7', values: { a: '3', m: '7' } },
      { label: 'No inverse: 6 mod 9', values: { a: '6', m: '9' } },
      { label: 'Modulus 1: 4 mod 1', values: { a: '4', m: '1' } },
    ],
    run({ a, m }) {
      const frames = [], rows = [], labels = ['a', 'm'];
      let oldR = a, r = m, oldS = 1, s = 0, oldT = 0, t = 1;
      rows.push([a, 1, 0]);
      rows.push([m, 0, 1]);
      const state = (line, note, hl) => ({
        line, note, cols: ['remainder', 's', 't'], rowLabels: labels.slice(), rows: rows.map((rw) => rw.slice()),
        hl: hl || {}, vars: { 'old r': oldR, r },
      });
      frames.push(state(0, `Start with old r = a = ${a} and r = m = ${m}. Each remainder keeps the rule remainder = a × s + m × t.`));
      while (r !== 0) {
        frames.push(state(1, `r = ${r} is not 0, so divide again.`));
        const q = Math.floor(oldR / r);
        const rem = oldR - q * r;
        frames.push(state(2, `q = floor(${oldR} / ${r}) = ${q}. The new remainder is ${oldR} − ${q} × ${r} = ${rem}.`));
        const ns = oldS - q * s, nt = oldT - q * t;
        oldR = r; r = rem;
        oldS = s; s = ns;
        oldT = t; t = nt;
        rows.push([r, s, t]);
        labels.push(`q = ${q}`);
        frames.push(state(3, `New pair: r = ${r}, s = ${s}, t = ${t}. Check: a × ${s} + m × ${t} = ${a * s + m * t}, which equals r.`, { [`${rows.length - 1},0`]: 'active' }));
      }
      frames.push(state(1, 'r = 0, so stop.'));
      const g = oldR, x = oldS, y = oldT;
      frames.push(state(4, `The last non-zero remainder is the gcd, ${g}. Check: ${a} × ${x} + ${m} × ${y} = ${a * x + m * y}.`, { [`${rows.length - 2},0`]: 'final' }));
      const inverse = g === 1 ? ((x % m) + m) % m : null;
      frames.push(state(5, inverse !== null
        ? `The gcd is 1, so x mod ${m} = ${inverse} is the inverse: ${a} × ${inverse} leaves remainder 1 when divided by ${m}.`
        : `The gcd is ${g}, not 1, so ${a} has no inverse modulo ${m}.`));
      return { frames, result: { gcd: g, x, y, inverse } };
    },
    gen(r) { return { a: Math.floor(r() * 100), m: 1 + Math.floor(r() * 99) }; },
    tests: [
      { input: { a: 3, m: 7 }, expect: { gcd: 1, x: -2, y: 1, inverse: 5 } },
      { input: { a: 0, m: 5 }, expect: { gcd: 5, x: 0, y: 1, inverse: null } },
      { input: { a: 4, m: 1 }, expect: { gcd: 1, x: 0, y: 1, inverse: 0 } },
      { input: { a: 6, m: 9 }, expect: { gcd: 3, x: -1, y: 1, inverse: null } },
    ],
  });

  A.add({
    id: 'sieve',
    name: 'Sieve of Eratosthenes',
    domain: 'dsa',
    skill: 'dsa.paradigms',
    view: 'grid',
    family: 'Number theory',
    summary: 'The Sieve of Eratosthenes lists every prime up to n without testing each number one by one. Write the numbers 2 to n and treat them all as possibly prime. Take the smallest number that is not yet crossed out; it must be prime. Cross out its multiples, starting at its square, because smaller multiples were already crossed out by smaller primes. Stop when the square passes n. Whatever is still uncrossed is prime. The work is about n log log n, far less than testing every number separately.',
    complexity: [['Time', 'O(n log log n)'], ['Extra space', 'O(n) flags'], ['Guarantee', 'exact: every prime up to n is found']],
    code: [
      'cross out 0 and 1; every other number starts unmarked',
      'for p from 2 while p × p ≤ n:',
      '  if p is unmarked: p is prime',
      '    cross out p × p, p × p + p, … up to n',
      'done: the unmarked numbers from 2 to n are the primes',
    ],
    inputs: [{ key: 'n', label: 'Find primes up to n', type: 'int', default: '30', lo: 0, hi: 100 }],
    presets: [
      { label: 'Up to 30', values: { n: '30' } },
      { label: 'Up to 100', values: { n: '100' } },
      { label: 'Up to 1: no primes', values: { n: '1' } },
    ],
    run({ n }) {
      const W = 10, Hh = Math.max(1, Math.ceil(n / W)), total = W * Hh;
      const crossed = new Array(n + 1).fill(false);
      crossed[0] = true;
      if (n >= 1) crossed[1] = true;
      const frames = [];
      const state = (line, note, extraHl) => {
        const hl = {};
        for (let k = 1; k <= n; k++) if (crossed[k]) hl[k - 1] = 'removed';
        Object.assign(hl, extraHl || {});
        const text = {};
        for (let k = 1; k <= n; k++) text[k - 1] = String(k);
        return { line, note, w: W, h: Hh, cells: new Array(total).fill('.'), text, hl };
      };
      frames.push(state(0, n >= 1
        ? `Write the numbers 1 to ${n}. Cross out 1, because it is not prime.`
        : 'n is 0, so there are no numbers to check and no primes.'));
      for (let p = 2; p * p <= n; p++) {
        if (crossed[p]) {
          frames.push(state(2, `${p} is already crossed out, so it is not prime. Skip it.`, { [p - 1]: 'miss' }));
          continue;
        }
        frames.push(state(2, `${p} is not crossed out, so ${p} is prime. Cross out its multiples, starting at ${p * p}.`, { [p - 1]: 'active' }));
        for (let m = p * p; m <= n; m += p) {
          const again = crossed[m];
          crossed[m] = true;
          frames.push(state(3, again
            ? `${m} is a multiple of ${p}, and it is already crossed out.`
            : `Cross out ${m}, a multiple of ${p}.`, { [p - 1]: 'active', [m - 1]: 'miss' }));
        }
      }
      const primes = [];
      for (let k = 2; k <= n; k++) if (!crossed[k]) primes.push(k);
      const finalHl = {};
      for (let k = 2; k <= n; k++) finalHl[k - 1] = crossed[k] ? 'removed' : 'done';
      frames.push(state(4, primes.length
        ? `The uncrossed numbers are the primes: ${primes.join(', ')}.`
        : 'No number up to n is prime.', finalHl));
      return { frames, result: primes };
    },
    gen(r) { return { n: Math.floor(r() * 60) }; },
    tests: [
      { input: { n: 30 }, expect: [2, 3, 5, 7, 11, 13, 17, 19, 23, 29] },
      { input: { n: 10 }, expect: [2, 3, 5, 7] },
      { input: { n: 2 }, expect: [2] },
      { input: { n: 1 }, expect: [] },
      { input: { n: 0 }, expect: [] },
    ],
  });

  A.add({
    id: 'miller-rabin',
    name: 'Miller-Rabin primality test (fixed bases)',
    domain: 'dsa',
    skill: 'dsa.paradigms',
    view: 'table',
    family: 'Number theory',
    summary: 'Miller-Rabin decides whether n is prime with a few modular powers. It never calls a prime composite. Write n − 1 as d × 2^s with d odd. A base a is a small whole number used as a test. For each base, compute x = a^d mod n, then square x up to s − 1 times. If no step lands on 1 or n − 1 where the test requires it, a is a witness: it proves n is composite. Four fixed bases, 2, 3, 5 and 7, are enough for every n below 3,215,031,751. Libraries that test numbers with hundreds of digits use more bases, often random ones. The lab keeps n at most 1,000,000 so that every product stays exact in JavaScript.',
    complexity: [['Time', 'O(b × log n) modular multiplications, b = 4 bases'], ['Extra space', 'O(1)'], ['Guarantee', 'exact for n below 3,215,031,751 with bases 2, 3, 5, 7']],
    code: [
      'if n < 8: decide by hand (the primes below 8 are 2, 3, 5, 7)',
      'if 2, 3, 5 or 7 divides n: n is composite',
      'write n − 1 = d × 2^s with d odd',
      'for each base a in 2, 3, 5, 7:',
      '  x = a^d mod n: one square per bit of d, and a multiply for each 1 bit',
      '  if x is 1 or n − 1: this base passes',
      '  square x up to s − 1 times; passes if it reaches n − 1',
      '  otherwise a is a witness: n is composite',
      'all four bases pass: n is prime',
    ],
    inputs: [{ key: 'n', label: 'Number n (0 to 1000000)', type: 'int', default: '221', lo: 0, hi: 1000000 }],
    presets: [
      { label: 'Prime: 97', values: { n: '97' } },
      { label: 'Composite: 221 (base 2 is a witness)', values: { n: '221' } },
      { label: 'Large prime: 999983', values: { n: '999983' } },
    ],
    run({ n }) {
      const frames = [], rows = [];
      const COLS = ['base a', 'step', 'x'];
      const state = (line, note, hl, extra) => Object.assign({ line, note, cols: COLS, rows: rows.map((rw) => rw.slice()), hl: hl || {} }, extra || {});
      const finish = (prime, witness) => ({ frames, result: { prime, witness } });
      if (n < 8) {
        const prime = n === 2 || n === 3 || n === 5 || n === 7;
        frames.push(state(0, `${n} is below 8. The primes there are 2, 3, 5 and 7, so ${n} is ${prime ? 'prime' : 'not prime'}.`));
        return finish(prime, null);
      }
      frames.push(state(0, `Test n = ${n}. Since n is at least 8, first check the small primes 2, 3, 5 and 7 as divisors.`));
      for (const p of [2, 3, 5, 7]) {
        if (n % p === 0) {
          frames.push(state(1, `${n} mod ${p} = 0, so ${p} divides ${n}. Then ${n} is composite, and no further test is needed.`));
          return finish(false, null);
        }
        frames.push(state(1, `${n} mod ${p} = ${n % p}, so ${p} does not divide ${n}.`));
      }
      let d = n - 1, s = 0;
      while (d % 2 === 0) { d /= 2; s++; }
      frames.push(state(2, `n − 1 = ${n - 1} = ${d} × 2^${s}, so d = ${d} (odd) and s = ${s}.`, null, { vars: { d, s } }));
      const bits = d.toString(2);
      for (const a of [2, 3, 5, 7]) {
        let x = 1;
        frames.push(state(3, `Base ${a}: start with x = 1, then go through the bits of d = ${d}, which are ${bits} in binary, from the left.`, null, { vars: { base: a } }));
        for (const bit of bits) {
          x = (x * x) % n;
          if (bit === '1') x = (x * a) % n;
          rows.push([a, bit === '1' ? `bit 1: square, then × ${a}` : 'bit 0: square', x]);
          frames.push(state(4, `Bit ${bit}: ${bit === '1' ? `square, then multiply by ${a}` : 'square'}, so x becomes ${x} (mod ${n}).`, { [`${rows.length - 1},2`]: 'active' }));
        }
        if (x === 1 || x === n - 1) {
          frames.push(state(5, `x = ${x} is ${x === 1 ? '1' : 'n − 1'}, so base ${a} passes.`, { [`${rows.length - 1},2`]: 'hit' }));
          continue;
        }
        frames.push(state(6, `x = ${x} is neither 1 nor n − 1 = ${n - 1}. Square it up to ${s - 1} more time(s), watching for n − 1.`));
        let passed = false;
        for (let i = 1; i < s; i++) {
          x = (x * x) % n;
          rows.push([a, 'square', x]);
          frames.push(state(6, `Square: x = ${x}.`, { [`${rows.length - 1},2`]: x === n - 1 ? 'hit' : 'compare' }));
          if (x === n - 1) { passed = true; break; }
        }
        if (passed) {
          frames.push(state(6, `x reached n − 1 = ${n - 1}, so base ${a} passes.`));
          continue;
        }
        frames.push(state(7, `No square reached n − 1 = ${n - 1}. So ${a} is a witness: n = ${n} is composite.`));
        return finish(false, a);
      }
      frames.push(state(8, `All four bases pass, so ${n} is prime. For n below 3,215,031,751, the bases 2, 3, 5 and 7 are enough.`));
      return finish(true, null);
    },
    gen(r) { return { n: Math.floor(r() * 2000) }; },
    tests: [
      { input: { n: 221 }, expect: { prime: false, witness: 2 } },
      { input: { n: 97 }, expect: { prime: true, witness: null } },
      { input: { n: 2 }, expect: { prime: true, witness: null } },
      { input: { n: 1 }, expect: { prime: false, witness: null } },
      { input: { n: 9 }, expect: { prime: false, witness: null } },
    ],
  });

  A.add({
    id: 'prime-factorization',
    name: 'Prime factorisation by trial division',
    domain: 'dsa',
    skill: 'dsa.paradigms',
    view: 'table',
    family: 'Number theory',
    summary: 'Trial division breaks a number into prime factors by testing candidate divisors in order: 2, 3, 4 and so on. Each time a divisor goes in, record it and divide it out, so the same divisor can repeat. Stop when the square of the divisor is bigger than what is left. Any composite number left over would have a factor no bigger than its square root, and those factors were already tried. So the number left over, if it is above 1, is prime. The method takes about √n steps, which is fine for numbers up to a few million.',
    complexity: [['Time', 'O(√n) trial divisions'], ['Extra space', 'O(log n) stored factors'], ['Output', 'primes in order, with repeats']],
    code: [
      'd = 2',
      'while d × d ≤ n:',
      '  while d divides n: record d and set n = n ÷ d',
      '  d = d + 1',
      'if n > 1: record n (it is prime)',
      'done: the recorded primes multiply to the input',
    ],
    inputs: [{ key: 'n', label: 'Number n (1 to 10000)', type: 'int', default: '360', lo: 1, hi: 10000 }],
    presets: [
      { label: 'Prime: 97', values: { n: '97' } },
      { label: 'Power of two: 1024', values: { n: '1024' } },
      { label: 'Mixed: 9999 = 3² × 11 × 101', values: { n: '9999' } },
    ],
    run({ n }) {
      const frames = [], rows = [], found = [];
      let m = n, d = 2;
      const state = (line, note, hl) => ({
        line, note, cols: ['d tried', 'n after', 'result'], rows: rows.map((rw) => rw.slice()), hl: hl || {},
        side: [{ label: 'Factors so far', items: found.slice() }], vars: { n: m, d },
      });
      frames.push(state(0, `Factor ${n} by trial division. Try d = 2, 3, 4, … and stop once d × d is larger than what is left.`));
      while (d * d <= m) {
        frames.push(state(1, `${d} × ${d} = ${d * d} is not larger than ${m}, so try d = ${d}.`));
        let k = 0;
        while (m % d === 0) {
          const before = m;
          m = m / d;
          k++;
          found.push(d);
          frames.push(state(2, `${before} mod ${d} = 0, so ${d} is a factor. Record it and divide: n becomes ${m}.`));
        }
        rows.push([d, m, k ? `${d} divides ${k} time${k > 1 ? 's' : ''}` : 'no']);
        frames.push(state(3, k ? `${d} went in ${k} time(s). Try the next d.` : `${d} does not divide ${m}. Try the next d.`, { [`${rows.length - 1},2`]: k ? 'hit' : 'miss' }));
        d++;
      }
      frames.push(state(1, `${d} × ${d} = ${d * d} is larger than ${m}, so stop trial division.`));
      if (m > 1) {
        found.push(m);
        frames.push(state(4, `${m} is left over. No d up to its square root divides it, so ${m} is prime. Record it.`));
      } else {
        frames.push(state(4, 'Nothing is left over.'));
      }
      frames.push(state(5, found.length ? `The prime factors are ${found.join(' × ')}.` : '1 has no prime factors, so the list is empty.'));
      return { frames, result: found.slice() };
    },
    gen(r) { return { n: 1 + Math.floor(r() * 500) }; },
    tests: [
      { input: { n: 360 }, expect: [2, 2, 2, 3, 3, 5] },
      { input: { n: 49 }, expect: [7, 7] },
      { input: { n: 97 }, expect: [97] },
      { input: { n: 2 }, expect: [2] },
      { input: { n: 1 }, expect: [] },
    ],
  });

  A.add({
    id: 'pascal-triangle',
    name: "Binomial coefficients (Pascal's triangle)",
    domain: 'dsa',
    skill: 'dsa.paradigms',
    view: 'table',
    family: 'Combinatorics',
    summary: "Pascal's triangle lists the binomial coefficients C(n, k), the number of ways to choose k items from n. Row 0 is a single 1. Every other entry is the sum of the two entries above it, one diagonally left and one straight up. This works because every choice of k items from n either includes the newest item or does not. The lab builds every row up to n, so you can watch each entry arise from the two above it. The table grows quadratically, but it never computes the huge factorials that can overflow a computer's numbers.",
    complexity: [['Time', 'O(n²) additions'], ['Extra space', 'O(n²) for the full table (O(n) if only one row is kept)'], ['Value', 'C(n, k) = n! / (k! (n − k)!)']],
    code: [
      'C(0, 0) = 1; every other entry starts empty',
      'for i from 0 to n:',
      '  for j from 0 to i:',
      '    C(i, j) = C(i−1, j−1) + C(i−1, j), with entries outside the triangle taken as 0',
      'done: the answer is C(n, k), or 0 when k > n',
    ],
    inputs: [
      { key: 'n', label: 'Row n (0 to 15)', type: 'int', default: '5', lo: 0, hi: 15 },
      { key: 'k', label: 'Choose k (0 to 15)', type: 'int', default: '2', lo: 0, hi: 15 },
    ],
    presets: [
      { label: 'Row 6, choose 3', values: { n: '6', k: '3' } },
      { label: 'k larger than n: 3 choose 5', values: { n: '3', k: '5' } },
      { label: 'Edge: 0 choose 0', values: { n: '0', k: '0' } },
    ],
    run({ n, k }) {
      const frames = [];
      const grid = Array.from({ length: n + 1 }, () => Array(n + 1).fill(''));
      const cols = Array.from({ length: n + 1 }, (_, j) => String(j));
      const rowLabels = Array.from({ length: n + 1 }, (_, i) => String(i));
      const state = (line, note, hl) => ({ line, note, cols, rowLabels, corner: 'n \\ k', rows: grid.map((rw) => rw.slice()), hl: hl || {} });
      const at = (i, j) => (i < 0 || j < 0 || j > i ? 0 : grid[i][j]);
      frames.push(state(0, 'Row 0 is just 1. Every other entry is the sum of the two entries above it. An entry outside the triangle counts as 0.'));
      for (let i = 0; i <= n; i++) {
        for (let j = 0; j <= i; j++) {
          const v = i === 0 ? 1 : at(i - 1, j - 1) + at(i - 1, j);
          grid[i][j] = v;
          const hl = { [`${i},${j}`]: 'write' };
          if (i > 0) {
            if (j - 1 >= 0) hl[`${i - 1},${j - 1}`] = 'compare';
            if (j <= i - 1) hl[`${i - 1},${j}`] = 'compare';
          }
          frames.push(state(3, i === 0
            ? 'Row 0: C(0, 0) = 1.'
            : `C(${i}, ${j}) = ${at(i - 1, j - 1)} + ${at(i - 1, j)} = ${v}.`, hl));
        }
      }
      const ans = k <= n ? grid[n][k] : 0;
      frames.push(state(4, k <= n
        ? `The answer is C(${n}, ${k}) = ${ans}: the number of ways to choose ${k} items from ${n}.`
        : `k = ${k} is larger than n = ${n}, so there are no ways to choose, and the answer is 0.`,
      k <= n ? { [`${n},${k}`]: 'final' } : {}));
      return { frames, result: ans };
    },
    gen(r) { return { n: Math.floor(r() * 12), k: Math.floor(r() * 14) }; },
    tests: [
      { input: { n: 5, k: 2 }, expect: 10 },
      { input: { n: 0, k: 0 }, expect: 1 },
      { input: { n: 3, k: 5 }, expect: 0 },
      { input: { n: 6, k: 3 }, expect: 20 },
    ],
  });

  /* ================= Sampling ================= */

  A.add({
    id: 'fisher-yates',
    name: 'Fisher-Yates shuffle (seeded)',
    domain: 'dsa',
    skill: 'dsa.paradigms',
    view: 'array',
    family: 'Random sampling',
    summary: 'Fisher-Yates is a standard way to shuffle a list so that every order is equally likely. Walk from the last position down to the second. For each position i, pick a random position j from 0 to i, inclusive, and swap the two items. Once a position is passed it is never chosen again, so it is fixed for good. With ideal random numbers, each arrangement is equally likely. This lab draws its random numbers from a seeded generator. A seed is a starting number, so the same seed always gives the same shuffle and every step can be repeated. The generator is simple and meant for teaching; it is not safe for secrets.',
    complexity: [['Time', 'O(n)'], ['Extra space', 'O(1), in place'], ['Bias', 'none, if the random numbers are uniform']],
    code: [
      'for i from n − 1 down to 1:',
      '  r = next seeded random number, in [0, 1)',
      '  j = floor(r × (i + 1)), so 0 ≤ j ≤ i',
      '  swap a[i] and a[j]',
      'done: a is the shuffled list',
    ],
    inputs: [
      { key: 'arr', label: 'Items to shuffle', type: 'numbers', default: '1 2 3 4 5 6', min: 0, max: 12, int: true, lo: -9, hi: 9 },
      { key: 'seed', label: 'Seed (whole number)', type: 'int', default: '42', lo: 1, hi: 99999 },
    ],
    presets: [
      { label: 'Six cards', values: { arr: '1 2 3 4 5 6', seed: '42' } },
      { label: 'Same seed, other list', values: { arr: '9 8 7 6 5', seed: '42' } },
      { label: 'Two items', values: { arr: '1 2', seed: '1' } },
    ],
    run({ arr, seed }) {
      const a = arr.slice(), n = a.length, next = H.rng(seed), frames = [];
      const placed = (from) => {
        const hl = {};
        for (let k = from; k < n; k++) hl[k] = 'done';
        return hl;
      };
      const state = (line, note, hl, ptr) => ({ line, note, rows: [{ cells: a.slice(), hl: hl || {}, ptr: ptr || {} }] });
      frames.push(state(0, `Shuffle ${n} item(s) with seed ${seed}. Work from the last position down to position 1. Each step picks a partner from the positions not yet fixed.`, {}, {}));
      for (let i = n - 1; i >= 1; i--) {
        const rv = next();
        const j = Math.floor(rv * (i + 1));
        frames.push(state(1, `Position ${i}: the seeded random number is r = ${rv.toFixed(3)}.`, Object.assign({ [i]: 'active' }, placed(i + 1)), { i }));
        frames.push(state(2, `j = floor(${rv.toFixed(3)} × ${i + 1}) = ${j}, so j is a position from 0 to ${i}.`, Object.assign({ [i]: 'active', [j]: 'compare' }, placed(i + 1)), { i, j }));
        const old = a[i];
        a[i] = a[j];
        a[j] = old;
        const hl = j === i ? { [i]: 'done' } : { [i]: 'swap', [j]: 'swap' };
        frames.push(state(3, j === i
          ? `j = ${i}, so the item at ${i} stays where it is. Position ${i} is now fixed.`
          : `Swap the items at ${i} and ${j}. Position ${i} is now fixed.`, Object.assign(hl, placed(i + 1)), { i, j }));
      }
      const all = {};
      for (let k = 0; k < n; k++) all[k] = 'done';
      frames.push(state(4, n > 1
        ? 'Every position is fixed. With ideal random numbers, each arrangement was equally likely.'
        : 'With zero or one item there is nothing to swap.', all));
      return { frames, result: a };
    },
    gen(r) {
      const arr = H.ints(r, Math.floor(r() * 9), -9, 9);
      return { arr, seed: 1 + Math.floor(r() * 99999) };
    },
    tests: [
      { input: { arr: [1, 2, 3], seed: 1 }, expect: [2, 3, 1] },
      { input: { arr: [1, 2], seed: 1 }, expect: [2, 1] },
      { input: { arr: [], seed: 5 }, expect: [] },
      { input: { arr: [7], seed: 9 }, expect: [7] },
    ],
  });

  A.add({
    id: 'reservoir-sampling',
    name: 'Reservoir sampling (seeded)',
    domain: 'dsa',
    skill: 'dsa.paradigms',
    view: 'array',
    family: 'Random sampling',
    summary: 'Reservoir sampling picks k items at random from a stream whose length you do not know in advance. Keep the first k items in a reservoir. For each later item i (counted from 0), draw a random number j from 0 to i. If j is less than k, the new item replaces the item in slot j. Otherwise the new item is skipped. At every point, each item seen so far has the same chance of being in the reservoir. The method uses only k slots of memory, which suits logs and network traffic that are too large to store.',
    complexity: [['Time', 'O(n)'], ['Extra space', 'O(k)'], ['Guarantee', 'each item is kept with probability k / n']],
    code: [
      'fill the reservoir with the first k items (k is capped at n)',
      'for each later item i (0-based):',
      '  r = next seeded random number, in [0, 1)',
      '  j = floor(r × (i + 1)), so 0 ≤ j ≤ i',
      '  if j < k: item i replaces reservoir[j]',
      'done: the reservoir is the sample',
    ],
    inputs: [
      { key: 'arr', label: 'Stream of items', type: 'numbers', default: '10 20 30 40 50 60 70 80', min: 0, max: 12, int: true, lo: -99, hi: 99 },
      { key: 'k', label: 'Sample size k (0 to 12)', type: 'int', default: '3', lo: 0, hi: 12 },
      { key: 'seed', label: 'Seed (whole number)', type: 'int', default: '7', lo: 1, hi: 99999 },
    ],
    presets: [
      { label: 'Keep 3 of 8', values: { arr: '10 20 30 40 50 60 70 80', k: '3', seed: '7' } },
      { label: 'Keep 1 of 4', values: { arr: '1 2 3 4', k: '1', seed: '1' } },
      { label: 'k at least n: keep all', values: { arr: '5 6', k: '3', seed: '1' } },
    ],
    run({ arr, k, seed }) {
      const n = arr.length, m = Math.min(k, n), next = H.rng(seed), frames = [];
      const res = Array(m).fill(null);
      const state = (line, note, i, resHl) => {
        const sHl = {};
        const seen = i === undefined ? 0 : i;
        for (let t = 0; t < seen; t++) sHl[t] = 'done';
        if (i !== undefined && i < n) sHl[i] = 'active';
        return {
          line,
          note,
          rows: [
            { label: 'Stream', cells: arr.slice(), hl: sHl, ptr: i !== undefined && i < n ? { i } : {} },
            { label: 'Reservoir', cells: res.slice(), hl: resHl || {} },
          ],
        };
      };
      frames.push(state(0, `Keep a reservoir with ${m} slot(s). Items arrive one at a time. Each later item may replace a random slot, with the chance that keeps every item equally likely to be in the final sample.`));
      for (let i = 0; i < m; i++) {
        res[i] = arr[i];
        frames.push(state(0, `Item ${i} (value ${arr[i]}) goes straight into slot ${i}, because the reservoir is not full yet.`, i, { [i]: 'write' }));
      }
      for (let i = m; i < n; i++) {
        frames.push(state(1, `Item ${i} (value ${arr[i]}) arrives. ${i + 1} item(s) have been seen so far.`, i, {}));
        const rv = next();
        const j = Math.floor(rv * (i + 1));
        frames.push(state(2, `Random number r = ${rv.toFixed(3)}, so j = floor(r × ${i + 1}) = ${j}.`, i, {}));
        if (j < m) {
          const old = res[j];
          res[j] = arr[i];
          frames.push(state(4, `j = ${j} is below ${m}, so item ${i} replaces the value ${old} in slot ${j}.`, i, { [j]: 'write' }));
        } else {
          frames.push(state(4, `j = ${j} is not below ${m}, so item ${i} is skipped.`, i, {}));
        }
      }
      const resHl = {};
      for (let t = 0; t < m; t++) resHl[t] = 'done';
      frames.push(state(5, `Done. The reservoir holds ${m} item(s).`, undefined, resHl));
      return { frames, result: res.slice() };
    },
    gen(r) {
      const arr = H.ints(r, Math.floor(r() * 9), -9, 9);
      return { arr, k: Math.floor(r() * 7), seed: 1 + Math.floor(r() * 99999) };
    },
    tests: [
      { input: { arr: [1, 2, 3], k: 2, seed: 1 }, expect: [3, 2] },
      { input: { arr: [1, 2, 3, 4], k: 1, seed: 1 }, expect: [3] },
      { input: { arr: [5, 6], k: 3, seed: 1 }, expect: [5, 6] },
      { input: { arr: [], k: 2, seed: 1 }, expect: [] },
      { input: { arr: [1, 2, 3], k: 0, seed: 1 }, expect: [] },
    ],
  });

  /* ================= Computational geometry ================= */

  A.add({
    id: 'convex-hull',
    name: 'Convex hull (monotone chain)',
    domain: 'dsa',
    skill: 'dsa.paradigms',
    view: 'graph',
    family: 'Computational geometry',
    summary: 'The convex hull of a set of points is the smallest convex shape that contains all of them, like a rubber band stretched around nails. Andrew\'s monotone chain sorts the points by x, then by y. It builds a lower chain from left to right and an upper chain from right to left. Each chain keeps only left turns: when a new point makes a right turn or a straight line, the last point is removed. Together the two chains give the hull corners counter-clockwise. The running time is O(n log n), and the sort does most of the work.',
    complexity: [['Time', 'O(n log n), the sort dominates'], ['Extra space', 'O(n)'], ['Output', 'hull corners, counter-clockwise']],
    code: [
      'sort the points by x, then y; drop repeated points',
      'lower hull: for each point p in that order:',
      '  while the last two hull points and p do not turn left: remove the last point',
      '  add p',
      'upper hull: the same, for the points from right to left',
      'hull = lower hull + upper hull, without the repeated ends',
      'done: the hull corners are the result',
    ],
    inputs: [{ key: 'pts', label: 'Points: x1 y1 x2 y2 …', type: 'numbers', default: '0 0 4 0 4 4 0 4 2 2 2 0 1 3', min: 0, max: 16, int: true, lo: -20, hi: 20 }],
    presets: [
      { label: 'Square with an inside point', values: { pts: '0 0 4 0 4 4 0 4 2 2' } },
      { label: 'All on one line', values: { pts: '0 0 1 1 2 2 3 3' } },
      { label: 'Repeated points', values: { pts: '1 1 1 1 2 2 0 5' } },
    ],
    run({ pts }) {
      if (pts.length % 2) throw new Error('Give an x and a y for every point.');
      const seen = new Set(), P = [];
      for (let t = 0; t < pts.length; t += 2) {
        const key = `${pts[t]},${pts[t + 1]}`;
        if (!seen.has(key)) { seen.add(key); P.push([pts[t], pts[t + 1]]); }
      }
      P.sort((p, q) => p[0] - q[0] || p[1] - q[1]);
      const N = P.length, id = (k) => `P${k + 1}`;
      const xs = P.map((p) => p[0]), ys = P.map((p) => p[1]);
      const x0 = N ? Math.min(...xs) : 0, x1 = N ? Math.max(...xs) : 0;
      const y0 = N ? Math.min(...ys) : 0, y1 = N ? Math.max(...ys) : 0;
      const pos = P.map((p) => [
        x1 > x0 ? 0.1 + (0.8 * (p[0] - x0)) / (x1 - x0) : 0.5,
        y1 > y0 ? 0.1 + (0.8 * (y1 - p[1])) / (y1 - y0) : 0.5,
      ]);
      const cross = (o, a, b) => (P[a][0] - P[o][0]) * (P[b][1] - P[o][1]) - (P[a][1] - P[o][1]) * (P[b][0] - P[o][0]);
      const lower = [], upper = [], frames = [];
      const nodesNow = () => P.map((p, k) => ({ id: id(k), label: id(k), x: pos[k][0], y: pos[k][1] }));
      const labelsNow = () => Object.fromEntries(P.map((p, k) => [id(k), `(${p[0]}, ${p[1]})`]));
      const chainEdges = (chains, kind) => {
        const edges = [], edgeHl = {}, have = {};
        chains.forEach((ch) => {
          for (let t = 1; t < ch.length; t++) {
            const u = id(ch[t - 1]), v = id(ch[t]), key = H.ek(u, v, false);
            if (!have[key]) { have[key] = true; edges.push([u, v, 1]); edgeHl[key] = kind; }
          }
        });
        return { edges, edgeHl };
      };
      const hlNow = (extra) => {
        const h = {};
        lower.forEach((k) => { h[id(k)] = 'frontier'; });
        upper.forEach((k) => { h[id(k)] = 'frontier'; });
        return Object.assign(h, extra || {});
      };
      const push = (line, note, extra, chains) => {
        const { edges, edgeHl } = chainEdges(chains || [lower, upper], 'path');
        frames.push({ line, note, nodes: nodesNow(), edges, weighted: false, nodeHl: hlNow(extra), edgeHl, nodeLabel: labelsNow() });
      };
      push(0, N
        ? `Sort the ${N} distinct point(s) by x, then by y. Repeated points are dropped.`
        : 'There are no points, so the hull is empty.', {}, []);
      if (N >= 2) {
        for (let k = 0; k < N; k++) {
          push(1, `Lower hull: take P${k + 1} = (${P[k][0]}, ${P[k][1]}), the next point from the left.`, { [id(k)]: 'active' });
          while (lower.length >= 2 && cross(lower[lower.length - 2], lower[lower.length - 1], k) <= 0) {
            const c = cross(lower[lower.length - 2], lower[lower.length - 1], k);
            const popped = lower.pop();
            push(2, `Not a left turn: the cross product is ${c}, and only a positive value means a left turn (zero means the three points lie in a line). Remove P${popped + 1}.`, { [id(popped)]: 'removed', [id(k)]: 'active' });
          }
          lower.push(k);
          push(3, `Add P${k + 1} to the lower hull.`, { [id(k)]: 'active' });
        }
        for (let k = N - 1; k >= 0; k--) {
          push(4, `Upper hull: take P${k + 1} = (${P[k][0]}, ${P[k][1]}), moving from right to left.`, { [id(k)]: 'active' });
          while (upper.length >= 2 && cross(upper[upper.length - 2], upper[upper.length - 1], k) <= 0) {
            const c = cross(upper[upper.length - 2], upper[upper.length - 1], k);
            const popped = upper.pop();
            push(2, `Not a left turn: the cross product is ${c}, and only a positive value means a left turn (zero means the three points lie in a line). Remove P${popped + 1}.`, { [id(popped)]: 'removed', [id(k)]: 'active' });
          }
          upper.push(k);
          push(3, `Add P${k + 1} to the upper hull.`, { [id(k)]: 'active' });
        }
      }
      let hull = [];
      if (N === 1) hull = [0];
      else if (N >= 2) hull = lower.slice(0, -1).concat(upper.slice(0, -1));
      const cyc = hull.length > 1 ? hull.concat([hull[0]]) : [];
      const hlHull = {};
      hull.forEach((k) => { hlHull[id(k)] = 'final'; });
      const fin = (line, note) => {
        const { edges, edgeHl } = chainEdges([cyc], 'final');
        frames.push({ line, note, nodes: nodesNow(), edges, weighted: false, nodeHl: Object.assign({}, hlHull), edgeHl, nodeLabel: labelsNow() });
      };
      const corners = hull.map((k) => `(${P[k][0]}, ${P[k][1]})`).join(', ');
      fin(5, hull.length ? `Join the two chains and drop the repeated ends. The corners are ${corners}.` : 'There are no corners.');
      fin(6, hull.length ? `Done. The hull has ${hull.length} corner(s), listed counter-clockwise from the leftmost point.` : 'Done: an empty set has an empty hull.');
      return { frames, result: hull.map((k) => [P[k][0], P[k][1]]) };
    },
    gen(r) { return { pts: H.ints(r, 2 * Math.floor(r() * 7), -5, 5) }; },
    tests: [
      { input: { pts: [0, 0, 4, 0, 4, 4, 0, 4, 2, 2] }, expect: [[0, 0], [4, 0], [4, 4], [0, 4]] },
      { input: { pts: [0, 0, 1, 1, 2, 2] }, expect: [[0, 0], [2, 2]] },
      { input: { pts: [3, 5] }, expect: [[3, 5]] },
      { input: { pts: [] }, expect: [] },
      { input: { pts: [1, 1, 1, 1] }, expect: [[1, 1]] },
    ],
  });

  A.add({
    id: 'segment-intersection',
    name: 'Line segment intersection (orientation test)',
    domain: 'dsa',
    skill: 'dsa.paradigms',
    view: 'graph',
    family: 'Computational geometry',
    summary: 'Two line segments intersect when they share at least one point, which includes an endpoint of one touching the other. The orientation test uses the sign of a cross product to say which side a point lies on, so it needs no division and stays exact on whole numbers. If the ends of each segment lie on opposite sides of the other segment, the segments cross. A zero means a point is on the other line, and then a bounding-box check decides whether it lies on the segment. Games and drawing tools often use tests like this one for collisions, and for checking that boundaries do not cross.',
    complexity: [['Time', 'O(1): four orientation tests'], ['Extra space', 'O(1)'], ['Exact', 'integer arithmetic, no division']],
    code: [
      'o1 = orientation(A, B, C); o2 = orientation(A, B, D)',
      'o3 = orientation(C, D, A); o4 = orientation(C, D, B)',
      'if o1, o2 have opposite signs and o3, o4 too: the segments cross',
      'if some o is 0 and that point lies inside the other segment: they touch',
      'result: intersects, if either test succeeds',
    ],
    inputs: [{ key: 'pts', label: 'Ends: Ax Ay Bx By Cx Cy Dx Dy', type: 'numbers', default: '0 0 4 4 0 4 4 0', min: 8, max: 8, int: true, lo: -20, hi: 20 }],
    presets: [
      { label: 'Crossing in an X', values: { pts: '0 0 4 4 0 4 4 0' } },
      { label: 'Touching at an end', values: { pts: '0 0 4 0 4 0 4 4' } },
      { label: 'Parallel and apart', values: { pts: '0 0 4 0 0 1 4 1' } },
    ],
    run({ pts }) {
      const [ax, ay, bx, by, cx, cy, dx, dy] = pts;
      if ((ax === bx && ay === by) || (cx === dx && cy === dy)) throw new Error('Each segment needs two different ends.');
      const orient = (px, py, qx, qy, rx, ry) => (qx - px) * (ry - py) - (qy - py) * (rx - px);
      const onSeg = (px, py, qx, qy, rx, ry) => Math.min(px, qx) <= rx && rx <= Math.max(px, qx) && Math.min(py, qy) <= ry && ry <= Math.max(py, qy);
      const sgn = (v) => (v > 0 ? '+' : v < 0 ? '−' : '0');
      const L = ['A', 'B', 'C', 'D'];
      const P = [[ax, ay], [bx, by], [cx, cy], [dx, dy]];
      const x0 = Math.min(...P.map((p) => p[0])), x1 = Math.max(...P.map((p) => p[0]));
      const y0 = Math.min(...P.map((p) => p[1])), y1 = Math.max(...P.map((p) => p[1]));
      const pos = P.map((p) => [
        x1 > x0 ? 0.1 + (0.8 * (p[0] - x0)) / (x1 - x0) : 0.5,
        y1 > y0 ? 0.1 + (0.8 * (y1 - p[1])) / (y1 - y0) : 0.5,
      ]);
      const frames = [];
      const state = (line, note, hl, edgeKind) => {
        const kind = edgeKind || 'path';
        const edgeHl = {};
        edgeHl[H.ek('A', 'B', false)] = kind;
        edgeHl[H.ek('C', 'D', false)] = kind;
        return {
          line,
          note,
          nodes: L.map((name, k) => ({ id: name, label: name, x: pos[k][0], y: pos[k][1] })),
          edges: [['A', 'B', 1], ['C', 'D', 1]],
          weighted: false,
          nodeHl: hl || {},
          edgeHl,
          nodeLabel: { A: `(${ax}, ${ay})`, B: `(${bx}, ${by})`, C: `(${cx}, ${cy})`, D: `(${dx}, ${dy})` },
        };
      };
      const o1 = orient(ax, ay, bx, by, cx, cy);
      const o2 = orient(ax, ay, bx, by, dx, dy);
      const o3 = orient(cx, cy, dx, dy, ax, ay);
      const o4 = orient(cx, cy, dx, dy, bx, by);
      frames.push(state(0, 'Two segments, AB and CD. The sign of a cross product says which side a point is on: + is a left turn, − is a right turn, and 0 means the points are in line.', {}));
      frames.push(state(0, `C against AB: orientation ${o1}, sign ${sgn(o1)}.`, { C: 'active' }));
      frames.push(state(0, `D against AB: orientation ${o2}, sign ${sgn(o2)}.`, { D: 'active' }));
      frames.push(state(1, `A against CD: orientation ${o3}, sign ${sgn(o3)}.`, { A: 'active' }));
      frames.push(state(1, `B against CD: orientation ${o4}, sign ${sgn(o4)}.`, { B: 'active' }));
      const opp = (u, v) => (u > 0 && v < 0) || (u < 0 && v > 0);
      const proper = opp(o1, o2) && opp(o3, o4);
      frames.push(state(2, `Signs of o1 and o2: ${sgn(o1)} and ${sgn(o2)}. ${opp(o1, o2) ? 'They differ: the ends of CD are on opposite sides of AB.' : 'They do not both differ, so CD does not cross AB.'}`, {}, opp(o1, o2) ? 'hit' : 'miss'));
      frames.push(state(2, `Signs of o3 and o4: ${sgn(o3)} and ${sgn(o4)}. ${opp(o3, o4) ? 'They differ: the ends of AB are on opposite sides of CD.' : 'They do not both differ, so AB does not cross CD.'}`, {}, opp(o3, o4) ? 'hit' : 'miss'));
      frames.push(state(2, `Both pairs differ? ${proper ? 'Yes, so the segments cross.' : 'No.'}`, {}, proper ? 'hit' : 'miss'));
      const touch = [];
      if (o1 === 0 && onSeg(ax, ay, bx, by, cx, cy)) touch.push('C lies on AB');
      if (o2 === 0 && onSeg(ax, ay, bx, by, dx, dy)) touch.push('D lies on AB');
      if (o3 === 0 && onSeg(cx, cy, dx, dy, ax, ay)) touch.push('A lies on CD');
      if (o4 === 0 && onSeg(cx, cy, dx, dy, bx, by)) touch.push('B lies on CD');
      frames.push(state(3, touch.length
        ? `Touching or overlapping: ${touch.join('; ')}.`
        : 'No endpoint lies on the other segment, so there is no touching case.', {}, touch.length ? 'hit' : 'miss'));
      const intersects = proper || touch.length > 0;
      frames.push(state(4, intersects ? 'The segments intersect.' : 'The segments do not intersect.', {}, intersects ? 'hit' : 'miss'));
      return { frames, result: { intersects } };
    },
    gen(r) {
      let p;
      do { p = H.ints(r, 8, -4, 4); } while ((p[0] === p[2] && p[1] === p[3]) || (p[4] === p[6] && p[5] === p[7]));
      return { pts: p };
    },
    tests: [
      { input: { pts: [0, 0, 4, 4, 0, 4, 4, 0] }, expect: { intersects: true } },
      { input: { pts: [0, 0, 4, 0, 0, 1, 4, 1] }, expect: { intersects: false } },
      { input: { pts: [0, 0, 4, 0, 2, 0, 2, 5] }, expect: { intersects: true } },
      { input: { pts: [0, 0, 1, 0, 2, 0, 3, 0] }, expect: { intersects: false } },
      { input: { pts: [0, 0, 4, 0, 2, 0, 6, 0] }, expect: { intersects: true } },
      { input: { pts: [0, 0, 1, 1, 3, 0, 0, 3] }, expect: { intersects: false } },
    ],
  });

  A.add({
    id: 'point-in-polygon',
    name: 'Point in polygon (ray casting)',
    domain: 'dsa',
    skill: 'dsa.paradigms',
    view: 'graph',
    family: 'Computational geometry',
    summary: 'Ray casting decides whether a point lies inside a polygon. Shoot a ray from the point to the right and count how many polygon edges it crosses. An odd count means inside; an even count means outside. An edge counts only if one end lies strictly above the point\'s height and the other end does not. This half-open rule means a ray through a corner is counted once, not twice. The test is exact with whole numbers, so no division is needed. It takes O(n) time for n corners, and drawing tools often use it to find the shape under the mouse.',
    complexity: [['Time', 'O(n) for n corners'], ['Extra space', 'O(1)'], ['Exact', 'integer arithmetic, no division']],
    code: [
      'crossings = 0',
      'for each edge A → B (the last corner joins back to the first):',
      '  if A and B are on opposite sides of the line y = py (half-open rule):',
      '    if the crossing point is to the right of the point: crossings = crossings + 1',
      'done: inside when crossings is odd',
    ],
    inputs: [
      { key: 'poly', label: 'Corners: x1 y1 x2 y2 … (at least 3)', type: 'numbers', default: '0 0 6 0 6 4 3 2 0 4', min: 6, max: 16, int: true, lo: -20, hi: 20 },
      { key: 'px', label: 'Point x', type: 'int', default: '2', lo: -20, hi: 20 },
      { key: 'py', label: 'Point y', type: 'int', default: '2', lo: -20, hi: 20 },
    ],
    presets: [
      { label: 'Square, point inside', values: { poly: '0 0 4 0 4 4 0 4', px: '2', py: '2' } },
      { label: 'Notch: point in the notch', values: { poly: '0 0 6 0 6 4 3 2 0 4', px: '4', py: '3' } },
      { label: 'Far to the right', values: { poly: '0 0 4 0 4 4 0 4', px: '9', py: '2' } },
    ],
    run({ poly, px, py }) {
      if (poly.length % 2 || poly.length < 6) throw new Error('Give an x and a y for each of at least 3 corners.');
      const n = poly.length / 2;
      const V = [];
      for (let k = 0; k < n; k++) V.push([poly[2 * k], poly[2 * k + 1]]);
      const label = (k) => `V${k + 1}`;
      const rx = Math.max(...V.map((v) => v[0])) + 2;
      const allX = V.map((v) => v[0]).concat([px, rx]);
      const allY = V.map((v) => v[1]).concat([py]);
      const x0 = Math.min(...allX), x1 = Math.max(...allX), y0 = Math.min(...allY), y1 = Math.max(...allY);
      const nx = (x) => (x1 > x0 ? 0.1 + (0.8 * (x - x0)) / (x1 - x0) : 0.5);
      const ny = (y) => (y1 > y0 ? 0.1 + (0.8 * (y1 - y)) / (y1 - y0) : 0.5);
      const polyEdges = V.map((v, k) => [label(k), label((k + 1) % n), 1]);
      const edgeKey = (k) => H.ek(label(k), label((k + 1) % n), false);
      const ray = H.ek('Q', 'R', false);
      const build = (line, note, nodeHl, edgeHl) => ({
        line,
        note,
        nodes: [
          ...V.map((v, k) => ({ id: label(k), label: label(k), x: nx(v[0]), y: ny(v[1]) })),
          { id: 'Q', label: 'Q', x: nx(px), y: ny(py) },
          { id: 'R', label: 'far', x: nx(rx), y: ny(py) },
        ],
        edges: polyEdges.map((e) => e.slice()).concat([['Q', 'R', 1]]),
        weighted: false,
        nodeHl,
        edgeHl,
        nodeLabel: Object.assign({ Q: `(${px}, ${py})` }, Object.fromEntries(V.map((v, k) => [label(k), `(${v[0]}, ${v[1]})`]))),
      });
      const frames = [];
      let crossings = 0;
      frames.push(build(0, `Q = (${px}, ${py}). Shoot a ray from Q to the right (the dashed line to R) and count the polygon edges it crosses.`, { Q: 'active' }, { [ray]: 'active' }));
      for (let k = 0; k < n; k++) {
        const a = V[k], b = V[(k + 1) % n];
        const nodeHl = { [label(k)]: 'current', [label((k + 1) % n)]: 'current' };
        frames.push(build(1, `Edge ${label(k)} to ${label((k + 1) % n)}: do its ends lie on opposite sides of the line y = ${py}?`, nodeHl, { [ray]: 'active', [edgeKey(k)]: 'compare' }));
        const straddle = (a[1] > py) !== (b[1] > py);
        if (!straddle) {
          frames.push(build(2, `Both ends are on the same side of y = ${py}, so this edge cannot cross the ray.`, nodeHl, { [ray]: 'active' }));
          continue;
        }
        const den = b[1] - a[1];
        const t = (a[0] - px) * den + (py - a[1]) * (b[0] - a[0]);
        const counted = t * den > 0;
        if (counted) crossings++;
        frames.push(build(3, counted
          ? `The edge crosses the ray to the right of Q, so count it: crossings = ${crossings}.`
          : 'The edge crosses the line y = ' + py + ' but not to the right of Q, so do not count it.', nodeHl, { [ray]: 'active', [edgeKey(k)]: counted ? 'hit' : 'miss' }));
      }
      const inside = crossings % 2 === 1;
      frames.push(build(4, inside
        ? `${crossings} crossing(s), an odd count, so Q is inside.`
        : `${crossings} crossing(s), an even count, so Q is outside.`, { Q: inside ? 'final' : 'miss' }, { [ray]: 'active' }));
      return { frames, result: { inside, crossings } };
    },
    gen(r) {
      let p;
      do { p = H.ints(r, 6, -6, 6); } while ((p[2] - p[0]) * (p[5] - p[1]) - (p[3] - p[1]) * (p[4] - p[0]) === 0);
      return { poly: p, px: H.ints(r, 1, -7, 7)[0], py: H.ints(r, 1, -7, 7)[0] };
    },
    tests: [
      { input: { poly: [0, 0, 4, 0, 4, 4, 0, 4], px: 2, py: 2 }, expect: { inside: true, crossings: 1 } },
      { input: { poly: [0, 0, 4, 0, 4, 4, 0, 4], px: 5, py: 2 }, expect: { inside: false, crossings: 0 } },
      { input: { poly: [0, 0, 4, 0, 4, 4, 0, 4], px: 2, py: 6 }, expect: { inside: false, crossings: 0 } },
      { input: { poly: [0, 0, 6, 0, 6, 4, 3, 2, 0, 4], px: 4, py: 3 }, expect: { inside: false, crossings: 2 } },
      { input: { poly: [0, 0, 6, 0, 6, 4, 3, 2, 0, 4], px: 1, py: 1 }, expect: { inside: true, crossings: 1 } },
    ],
  });

  /* ================= Numerical methods ================= */

  A.add({
    id: 'newton-sqrt',
    name: "Newton's method for square roots",
    domain: 'dsa',
    skill: 'dsa.complexity',
    view: 'table',
    family: 'Numerical methods',
    summary: "Newton's method finds the square root of n by repeated averaging. If the guess x is too high, then n / x is too low, so their average is closer. Start with x = n and replace x by (x + n / x) / 2 at each step. Once close, the number of correct digits roughly doubles each step; this is quadratic convergence. The lab stops when a step moves the guess by less than 0.000000001, then rounds the answer to 2 decimals. Newton's general method follows the tangent line of a function, and it finds roots of many other functions.",
    complexity: [['Time', 'O(log n) steps from x = n, then quadratic convergence'], ['Extra space', 'O(1)'], ['Convergence', 'correct digits roughly double each step']],
    code: [
      'if n = 0: the root is 0',
      'guess x = n',
      'next = (x + n / x) / 2',
      'if |next − x| < 0.000000001: stop; otherwise x = next and repeat',
      'done: round x to 2 decimals',
    ],
    inputs: [{ key: 'n', label: 'Number n (0 to 10000)', type: 'int', default: '2', lo: 0, hi: 10000 }],
    presets: [
      { label: 'Perfect square: 144', values: { n: '144' } },
      { label: 'Large: 9999', values: { n: '9999' } },
      { label: 'Zero: 0', values: { n: '0' } },
    ],
    run({ n }) {
      const fmt = (v) => v.toFixed(6);
      const frames = [], rows = [];
      const cols = ['step', 'guess x', 'n / x', 'next guess'];
      const state = (line, note, hl) => ({ line, note, cols, rows: rows.map((rw) => rw.slice()), hl: hl || {} });
      if (n === 0) {
        frames.push(state(0, 'The square root of 0 is 0, so there is nothing to iterate.'));
        frames.push(state(4, 'Done: the root is 0 after 0 steps.'));
        return { frames, result: { root: 0, steps: 0 } };
      }
      let x = n, steps = 0;
      frames.push(state(1, `Start with the guess x = ${n}. Newton's rule: the next guess is the average of x and n / x.`));
      for (;;) {
        const q = n / x;
        const next = (x + q) / 2;
        steps++;
        rows.push([String(steps), fmt(x), fmt(q), fmt(next)]);
        frames.push(state(2, `Average: (${fmt(x)} + ${fmt(q)}) / 2 = ${fmt(next)}.`, { [`${rows.length - 1},3`]: 'active' }));
        const diff = Math.abs(next - x);
        const stop = diff < 1e-9 || steps >= 100;
        frames.push(state(3, `The guess moved by ${diff < 1e-6 ? diff.toExponential(1) : fmt(diff)}. ${stop
          ? (diff < 1e-9 ? 'That is below 0.000000001, so stop.' : 'The step limit is reached, so stop.')
          : 'That is not below 0.000000001 yet, so repeat.'}`));
        x = next;
        if (stop) break;
      }
      const root = Math.floor(x * 100 + 0.5) / 100;
      frames.push(state(4, `Round the last guess ${fmt(x)} to 2 decimals: ${root}. It took ${steps} step(s).`, { [`${rows.length - 1},3`]: 'final' }));
      return { frames, result: { root, steps } };
    },
    gen(r) { return { n: Math.floor(r() * 201) }; },
    tests: [
      { input: { n: 0 }, expect: { root: 0, steps: 0 } },
      { input: { n: 1 }, expect: { root: 1, steps: 1 } },
      { input: { n: 4 }, expect: { root: 2, steps: 6 } },
      { input: { n: 2 }, expect: { root: 1.41, steps: 5 } },
    ],
  });

  A.add({
    id: 'horner',
    name: "Horner's rule for polynomials",
    domain: 'dsa',
    skill: 'dsa.complexity',
    view: 'table',
    family: 'Numerical methods',
    summary: "Horner's rule evaluates a polynomial using only one multiplication and one addition per coefficient. A polynomial of degree n has n + 1 coefficients. Instead of computing each power of x separately, start with value 0 and, for each coefficient from the highest power down, multiply the value by x and add the coefficient. For 2x³ − 6x² + 2x − 1 this is ((2x − 6)x + 2)x − 1. It needs no power function, and it is a common way to evaluate polynomials in code.",
    complexity: [['Time', 'O(n) multiplications and additions'], ['Extra space', 'O(1)'], ['Comparison', 'computing each power from scratch, one multiplication at a time, takes about n² / 2 multiplications']],
    code: [
      'value = 0',
      'for each coefficient c, from the highest power down:',
      '  value = value × x',
      '  value = value + c',
      'done: value is p(x)',
    ],
    inputs: [
      { key: 'coef', label: 'Coefficients, highest power first', type: 'numbers', default: '2 -6 2 -1', min: 0, max: 8, int: true, lo: -9, hi: 9 },
      { key: 'x', label: 'Value x', type: 'int', default: '3', lo: -9, hi: 9 },
    ],
    presets: [
      { label: '2x³ − 6x² + 2x − 1 at x = 3', values: { coef: '2 -6 2 -1', x: '3' } },
      { label: 'Degree 5 at x = −2', values: { coef: '1 0 -3 0 2 5', x: '-2' } },
      { label: 'Empty list: the zero polynomial', values: { coef: '', x: '5' } },
    ],
    run({ coef, x }) {
      const frames = [], rows = [];
      const cols = ['coefficient c', 'value × x', 'new value = value × x + c'];
      const state = (line, note, hl) => ({ line, note, cols, rows: rows.map((rw) => rw.slice()), hl: hl || {} });
      const deg = coef.length - 1;
      let v = 0;
      frames.push(state(0, `Evaluate p(${x}) with Horner's rule. Start with value = 0. For each coefficient, from the highest power down, do value = value × x + c.`));
      if (!coef.length) {
        frames.push(state(4, 'There are no coefficients, so the polynomial is 0.'));
        return { frames, result: 0 };
      }
      coef.forEach((c, i) => {
        const prod = v * x;
        frames.push(state(2, `Coefficient ${c} belongs to x^${deg - i}. Multiply: ${v} × ${x} = ${prod}.`));
        v = prod + c;
        rows.push([String(c), String(prod), String(v)]);
        frames.push(state(3, `Add the coefficient: ${prod} + ${c} = ${v}.`, { [`${rows.length - 1},2`]: 'write' }));
      });
      frames.push(state(4, `p(${x}) = ${v}.`, { [`${rows.length - 1},2`]: 'final' }));
      return { frames, result: v };
    },
    gen(r) {
      return { coef: H.ints(r, Math.floor(r() * 6), -9, 9), x: H.ints(r, 1, -9, 9)[0] };
    },
    tests: [
      { input: { coef: [2, -6, 2, -1], x: 3 }, expect: 5 },
      { input: { coef: [7], x: -2 }, expect: 7 },
      { input: { coef: [1, 0, -1], x: -1 }, expect: 0 },
      { input: { coef: [3, 0, 0, 0], x: 0 }, expect: 0 },
      { input: { coef: [], x: 5 }, expect: 0 },
    ],
  });

  /* ================= Bit tricks ================= */

  A.add({
    id: 'bit-count',
    name: 'Counting set bits (Kernighan)',
    domain: 'prog',
    skill: 'prog.types',
    view: 'array',
    family: 'Bit tricks',
    summary: "Kernighan's method counts the 1 bits of a number by clearing one bit per pass. The expression n AND (n − 1) removes the lowest 1 bit: subtracting 1 turns that bit into 0 and turns every 0 below it into 1, so the AND keeps only the bits above it. The loop runs once for each 1 bit, not once for each bit position, so it is fast when a number has few 1 bits. Many processors have a single instruction for this count, often called popcount. Where a processor lacks one, software often uses a trick like this one.",
    complexity: [['Time', 'O(k), where k is the number of 1 bits'], ['Extra space', 'O(1)'], ['Comparison', 'a plain loop over every bit position takes O(bits) passes']],
    code: [
      'count = 0',
      'while n is not 0:',
      '  n = n AND (n − 1)  (clears the lowest 1 bit)',
      '  count = count + 1',
      'done: count is the number of 1 bits',
    ],
    inputs: [{ key: 'n', label: 'Number n (0 to 1023)', type: 'int', default: '214', lo: 0, hi: 1023 }],
    presets: [
      { label: 'Zero', values: { n: '0' } },
      { label: '255: eight 1 bits', values: { n: '255' } },
      { label: '1023: all ten bits', values: { n: '1023' } },
    ],
    run({ n }) {
      const W = 10, frames = [];
      const bitsOf = (v) => Array.from({ length: W }, (_, k) => (v >> (W - 1 - k)) & 1);
      let v = n, count = 0;
      const state = (line, note, rows) => ({ line, note, rows, vars: { n: v, count } });
      frames.push(state(0, `Count the 1 bits of ${n}, which is ${bitsOf(n).join('')} in ${W}-bit binary. Each pass clears the lowest 1 bit, so the loop runs once per 1 bit.`, [{ label: 'n', cells: bitsOf(v) }]));
      while (v !== 0) {
        frames.push(state(1, `n = ${v} is not 0, so do another pass.`, [{ label: 'n', cells: bitsOf(v) }]));
        let p = 0;
        while (((v >> p) & 1) === 0) p++;
        const w = v - 1, clear = v & w, pos = W - 1 - p;
        frames.push(state(2, `${v} − 1 = ${w}. Then ${v} AND ${w} = ${clear}. The lowest 1 bit, worth ${1 << p}, is cleared.`, [
          { label: 'n', cells: bitsOf(v), hl: { [pos]: 'active' } },
          { label: 'n − 1', cells: bitsOf(w), hl: { [pos]: 'compare' } },
          { label: 'n AND (n − 1)', cells: bitsOf(clear), hl: { [pos]: 'removed' } },
        ]));
        v = clear;
        count++;
        frames.push(state(3, `count = ${count}. The new n is ${v}.`, [{ label: 'n', cells: bitsOf(v) }]));
      }
      frames.push(state(1, 'n = 0, so stop.', [{ label: 'n', cells: bitsOf(0) }]));
      frames.push(state(4, `The number of 1 bits is ${count}.`, [{ label: 'n', cells: bitsOf(0) }]));
      return { frames, result: count };
    },
    gen(r) { return { n: Math.floor(r() * 1024) }; },
    tests: [
      { input: { n: 214 }, expect: 5 },
      { input: { n: 0 }, expect: 0 },
      { input: { n: 1 }, expect: 1 },
      { input: { n: 7 }, expect: 3 },
      { input: { n: 8 }, expect: 1 },
      { input: { n: 1023 }, expect: 10 },
    ],
  });

  /* ================= Cellular automata ================= */

  A.add({
    id: 'game-of-life',
    name: "Conway's Game of Life",
    domain: 'dsa',
    skill: 'dsa.paradigms',
    view: 'grid',
    family: 'Cellular automata',
    summary: "Conway's Game of Life is a cellular automaton: a grid of cells, each alive or dead, that changes all at once by fixed rules. A live cell with two or three live neighbours survives. A dead cell with exactly three live neighbours comes alive. Every other cell is dead in the next generation. Simple starting patterns can oscillate, stay still, or travel across the grid. This lab uses an 8 by 8 board, and cells beyond the edge count as dead.",
    complexity: [['Time', 'O(w × h) per generation'], ['Extra space', 'O(w × h)'], ['Boundary', 'cells beyond the edge count as dead']],
    code: [
      'for each generation:',
      '  count the live neighbours of every cell (cells off the board are dead)',
      '  a live cell with 2 or 3 live neighbours survives; other live cells die',
      '  a dead cell with exactly 3 live neighbours is born',
      '  the new grid replaces the old one',
      'done: the grid after the last generation',
    ],
    inputs: [
      { key: 'pattern', label: 'Starting pattern', type: 'choice', default: 'blinker', options: [['blinker', 'Blinker (period 2)'], ['block', 'Block (never changes)'], ['glider', 'Glider (moves)']] },
      { key: 'gens', label: 'Generations (0 to 30)', type: 'int', default: '6', lo: 0, hi: 30 },
    ],
    presets: [
      { label: 'Blinker', values: { pattern: 'blinker', gens: '6' } },
      { label: 'Glider', values: { pattern: 'glider', gens: '12' } },
      { label: 'Block', values: { pattern: 'block', gens: '4' } },
    ],
    run({ pattern, gens }) {
      const W = 8, Hh = 8;
      const SEEDS = {
        blinker: [[2, 3], [3, 3], [4, 3]],
        block: [[3, 3], [4, 3], [3, 4], [4, 4]],
        glider: [[1, 0], [2, 1], [0, 2], [1, 2], [2, 2]],
      };
      let g = Array(W * Hh).fill(0);
      SEEDS[pattern].forEach(([x, y]) => { g[y * W + x] = 1; });
      const neighbours = (grid, i) => {
        const x = i % W, y = (i - x) / W;
        let c = 0;
        for (let dy = -1; dy <= 1; dy++) {
          for (let dx = -1; dx <= 1; dx++) {
            if (dx === 0 && dy === 0) continue;
            const nx = x + dx, ny = y + dy;
            if (nx >= 0 && nx < W && ny >= 0 && ny < Hh && grid[ny * W + nx]) c++;
          }
        }
        return c;
      };
      const show = (line, note, grid, hl, text, gen) => ({
        line,
        note,
        w: W,
        h: Hh,
        cells: grid.map((v) => (v ? '#' : '.')),
        hl: hl || {},
        text: text || {},
        vars: { generation: gen },
      });
      const frames = [];
      frames.push(show(-1, `Start with the ${pattern} pattern on an ${W} × ${Hh} board. Cells beyond the edge count as dead.`, g, {}, {}, 0));
      for (let gen = 1; gen <= gens; gen++) {
        const counts = g.map((_, i) => neighbours(g, i));
        const text = {};
        counts.forEach((c, i) => { if (c > 0) text[i] = String(c); });
        frames.push(show(1, `Generation ${gen - 1}: each cell shows how many live neighbours it has.`, g, {}, text, gen - 1));
        const next = g.map((v, i) => {
          const c = counts[i];
          if (v) return c === 2 || c === 3 ? 1 : 0;
          return c === 3 ? 1 : 0;
        });
        const surv = [], die = [], born = [];
        g.forEach((v, i) => {
          if (v) (next[i] ? surv : die).push(i);
          else if (next[i]) born.push(i);
        });
        const hlA = {};
        surv.forEach((i) => { hlA[i] = 'done'; });
        die.forEach((i) => { hlA[i] = 'miss'; });
        frames.push(show(2, `Live cells: ${surv.length} ${surv.length === 1 ? 'survives' : 'survive'} (green) and ${die.length} ${die.length === 1 ? 'dies' : 'die'} (red). A live cell survives with 2 or 3 live neighbours.`, g, hlA, {}, gen - 1));
        const hlB = {};
        born.forEach((i) => { hlB[i] = 'write'; });
        frames.push(show(3, `Dead cells: ${born.length} ${born.length === 1 ? 'is' : 'are'} born (yellow). A dead cell is born with exactly 3 live neighbours.`, g, hlB, {}, gen - 1));
        g = next;
        frames.push(show(4, `New generation ${gen}: the grid is replaced by the result.`, g, {}, {}, gen));
      }
      const alive = [];
      g.forEach((v, i) => { if (v) alive.push(i); });
      frames.push(show(5, `The board after ${gens} generation(s) has ${alive.length} live cell(s).`, g, {}, {}, gens));
      return { frames, result: alive };
    },
    gen(r) {
      return { pattern: ['blinker', 'block', 'glider'][Math.floor(r() * 3)], gens: Math.floor(r() * 13) };
    },
    tests: [
      { input: { pattern: 'blinker', gens: 0 }, expect: [26, 27, 28] },
      { input: { pattern: 'blinker', gens: 1 }, expect: [19, 27, 35] },
      { input: { pattern: 'blinker', gens: 2 }, expect: [26, 27, 28] },
      { input: { pattern: 'blinker', gens: 3 }, expect: [19, 27, 35] },
      { input: { pattern: 'block', gens: 5 }, expect: [27, 28, 35, 36] },
    ],
  });
})();

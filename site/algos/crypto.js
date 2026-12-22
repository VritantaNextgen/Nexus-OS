/* Crypto group for the Algorithm Lab: classical ciphers, public-key arithmetic (toy sizes),
   a Feistel toy, AES-128 rounds, SHA-256, HMAC, PBKDF2, a Merkle tree, Base64.
   Contract: docs/ALGO_BRIEF.md. Conventions for every algorithm: docs/algo_specs/crypto.md. */
(function () {
  'use strict';
  const A = (typeof window !== 'undefined' ? window : globalThis).NXALGO;
  const { H } = A;

  /* ---------- shared helpers ---------- */
  const pick = (r, arr) => arr[Math.floor(r() * arr.length)];
  const span = (r, lo, hi) => lo + Math.floor(r() * (hi - lo + 1));
  const lets = (r, lo, hi) => { const n = span(r, lo, hi); let s = ''; for (let i = 0; i < n; i++) s += String.fromCharCode(65 + Math.floor(r() * 26)); return s; };
  const printable = (r, lo, hi) => { const n = span(r, lo, hi); let s = ''; for (let i = 0; i < n; i++) s += String.fromCharCode(32 + Math.floor(r() * 95)); return s; };
  const hex32 = (r) => { let s = ''; for (let i = 0; i < 32; i++) s += '0123456789abcdef'[Math.floor(r() * 16)]; return s; };
  const clean = (s) => String(s).toUpperCase().replace(/[^A-Z]/g, '');
  const okBytes = (s) => { for (let i = 0; i < s.length; i++) if (s.charCodeAt(i) > 255) return false; return true; };
  const bytesOf = (s) => { const o = []; for (let i = 0; i < s.length; i++) o.push(s.charCodeAt(i)); return o; };
  const hx = (bytes) => bytes.map((b) => ('0' + (b & 255).toString(16)).slice(-2)).join('');
  const hw = (w) => ('0000000' + (w >>> 0).toString(16)).slice(-8);
  const isPrime = (n) => { if (n < 2) return false; for (let d = 2; d * d <= n; d++) if (n % d === 0) return false; return true; };
  const gcd = (a, b) => { while (b) { const t = a % b; a = b; b = t; } return a; };
  const PRIMES_LT_100 = [2, 3, 5, 7, 11, 13, 17, 19, 23, 29, 31, 37, 41, 43, 47, 53, 59, 61, 67, 71, 73, 79, 83, 89, 97];
  // square and multiply, right to left: returns the final value and one step per exponent bit
  function powSteps(b0, e, m) {
    const steps = [];
    let b = b0 % m, r = 1 % m, x = e;
    while (x > 0) {
      const bit = x & 1;
      if (bit) r = (r * b) % m;
      steps.push({ bit, base: b, res: r });
      b = (b * b) % m;
      x = Math.floor(x / 2);
    }
    return { value: r, steps };
  }
  const powv = (b, e, m) => powSteps(b, e, m).value;
  // modular inverse by extended Euclid; a and m coprime
  const inv = (a, m) => {
    let r0 = m, r1 = a % m, t0 = 0, t1 = 1;
    while (r1) { const q = Math.floor(r0 / r1); [r0, r1] = [r1, r0 - q * r1]; [t0, t1] = [t1, t0 - q * t1]; }
    return ((t0 % m) + m) % m;
  };
  // a run that cannot continue: two frames so the player always has something to show
  const twoFrames = (view, note) => ({ frames: [Object.assign({ line: -1, note: 'Start.' }, view), Object.assign({ line: -1, note }, view)], result: null });

  /* ---------- SHA-256 (FIPS 180-4) ---------- */
  const K256 = [0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
    0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
    0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
    0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2];
  const H256 = [0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19];
  const rotr = (x, n) => ((x >>> n) | (x << (32 - n))) >>> 0;
  const sig0 = (x) => (rotr(x, 7) ^ rotr(x, 18) ^ (x >>> 3)) >>> 0;
  const sig1 = (x) => (rotr(x, 17) ^ rotr(x, 19) ^ (x >>> 10)) >>> 0;
  const bsig0 = (x) => (rotr(x, 2) ^ rotr(x, 13) ^ rotr(x, 22)) >>> 0;
  const bsig1 = (x) => (rotr(x, 6) ^ rotr(x, 11) ^ rotr(x, 25)) >>> 0;
  function shaPad(bytes) {
    const m = bytes.slice();
    const bits = bytes.length * 8;
    m.push(0x80);
    while (m.length % 64 !== 56) m.push(0);
    const hi = Math.floor(bits / 4294967296), lo = bits >>> 0;
    m.push((hi >>> 24) & 255, (hi >>> 16) & 255, (hi >>> 8) & 255, hi & 255, (lo >>> 24) & 255, (lo >>> 16) & 255, (lo >>> 8) & 255, lo & 255);
    return m;
  }
  function shaSchedule(m, off) {
    const W = [];
    for (let t = 0; t < 16; t++) W.push(((m[off + 4 * t] << 24) | (m[off + 4 * t + 1] << 16) | (m[off + 4 * t + 2] << 8) | m[off + 4 * t + 3]) >>> 0);
    for (let t = 16; t < 64; t++) W.push((W[t - 16] + sig0(W[t - 15]) + W[t - 7] + sig1(W[t - 2])) >>> 0);
    return W;
  }
  // returns the 8 working words; when trace is given, records W and every round for the first block
  function shaCore(bytes, trace) {
    const m = shaPad(bytes);
    let st = H256.slice();
    for (let off = 0; off < m.length; off += 64) {
      const W = shaSchedule(m, off);
      if (trace && off === 0) trace.W = W;
      let a = st[0], b = st[1], c = st[2], d = st[3], e = st[4], f = st[5], g = st[6], hh = st[7];
      for (let t = 0; t < 64; t++) {
        const T1 = (hh + bsig1(e) + ((e & f) ^ (~e & g)) + K256[t] + W[t]) >>> 0;
        const T2 = (bsig0(a) + ((a & b) ^ (a & c) ^ (b & c))) >>> 0;
        hh = g; g = f; f = e; e = (d + T1) >>> 0; d = c; c = b; b = a; a = (T1 + T2) >>> 0;
        if (trace && off === 0) trace.rounds.push({ t, a, b, c, d, e, f, g, h: hh, T1, T2 });
      }
      st = [(st[0] + a) >>> 0, (st[1] + b) >>> 0, (st[2] + c) >>> 0, (st[3] + d) >>> 0, (st[4] + e) >>> 0, (st[5] + f) >>> 0, (st[6] + g) >>> 0, (st[7] + hh) >>> 0];
    }
    return st;
  }
  const wordsToBytes = (w) => { const o = []; w.forEach((x) => o.push((x >>> 24) & 255, (x >>> 16) & 255, (x >>> 8) & 255, x & 255)); return o; };
  const sha256 = (bytes, trace) => wordsToBytes(shaCore(bytes, trace));

  /* ---------- HMAC (RFC 2104) and PBKDF2 (RFC 8018) over SHA-256 ---------- */
  function hmacCore(keyB, msgB) {
    let k = keyB.length > 64 ? sha256(keyB) : keyB.slice();
    while (k.length < 64) k.push(0);
    const ip = k.map((x) => x ^ 0x36), op = k.map((x) => x ^ 0x5c);
    const inner = sha256(ip.concat(msgB));
    return { k0: k, ip, op, inner, tag: sha256(op.concat(inner)) };
  }

  /* ---------- AES-128 (FIPS-197) ---------- */
  const gmul = (a, b) => { let p = 0; for (let i = 0; i < 8; i++) { if (b & 1) p ^= a; const hi = a & 0x80; a = (a << 1) & 0xff; if (hi) a ^= 0x1b; b >>= 1; } return p; };
  const SBOX = [];
  (function buildSbox() {
    const rotl = (v, n) => ((v << n) | (v >>> (8 - n))) & 0xff;
    for (let x = 0; x < 256; x++) {
      let iv = 0;
      if (x) for (let y = 1; y < 256; y++) if (gmul(x, y) === 1) { iv = y; break; }
      SBOX[x] = iv ^ rotl(iv, 1) ^ rotl(iv, 2) ^ rotl(iv, 3) ^ rotl(iv, 4) ^ 0x63;
    }
  })();
  const RCON = [0x01, 0x02, 0x04, 0x08, 0x10, 0x20, 0x40, 0x80, 0x1b, 0x36];
  const xt = (x) => ((x << 1) ^ ((x & 0x80) ? 0x1b : 0)) & 0xff;
  function aesExpand(key) {
    const w = [];
    for (let i = 0; i < 4; i++) w.push(key.slice(4 * i, 4 * i + 4));
    for (let i = 4; i < 44; i++) {
      let t = w[i - 1].slice();
      if (i % 4 === 0) t = [SBOX[t[1]] ^ RCON[i / 4 - 1], SBOX[t[2]], SBOX[t[3]], SBOX[t[0]]];
      w.push([0, 1, 2, 3].map((j) => w[i - 4][j] ^ t[j]));
    }
    const rk = [];
    for (let r = 0; r <= 10; r++) rk.push([].concat(w[4 * r], w[4 * r + 1], w[4 * r + 2], w[4 * r + 3]));
    return rk;
  }
  const subBytes = (s) => s.map((b) => SBOX[b]);
  function shiftRows(s) {
    const o = new Array(16);
    for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) o[r + 4 * c] = s[r + 4 * ((c + r) % 4)];
    return o;
  }
  function mixCols(s) {
    const o = new Array(16);
    for (let c = 0; c < 4; c++) {
      const a0 = s[4 * c], a1 = s[4 * c + 1], a2 = s[4 * c + 2], a3 = s[4 * c + 3];
      const t = a0 ^ a1 ^ a2 ^ a3;
      o[4 * c] = a0 ^ t ^ xt(a0 ^ a1);
      o[4 * c + 1] = a1 ^ t ^ xt(a1 ^ a2);
      o[4 * c + 2] = a2 ^ t ^ xt(a2 ^ a3);
      o[4 * c + 3] = a3 ^ t ^ xt(a3 ^ a0);
    }
    return o;
  }
  const addKey = (s, k) => s.map((b, i) => b ^ k[i]);
  const hexBytes = (s) => { const o = []; for (let i = 0; i < s.length; i += 2) o.push(parseInt(s.substr(i, 2), 16)); return o; };
  // a 4 x 4 grid; state byte index is row + 4 * column (column by column)
  const grid = (bytes, hl, title) => {
    const g = { cols: ['c0', 'c1', 'c2', 'c3'], rowLabels: ['r0', 'r1', 'r2', 'r3'], corner: 'row', rows: [0, 1, 2, 3].map((r) => [0, 1, 2, 3].map((c) => hx([bytes[r + 4 * c]]))), hl: hl || {} };
    return title ? Object.assign({ view: 'table', title }, g) : g;
  };
  const hlAll = (kind, pickCell) => { const o = {}; for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) if (!pickCell || pickCell(r, c)) o[r + ',' + c] = kind; return o; };

  /* ---------- Merkle helpers ---------- */
  const short = (bytes) => hx(bytes).slice(0, 8);

  /* ---------- Caesar ---------- */
  const shiftLetters = (s, k) => s.replace(/[A-Z]/g, (ch) => String.fromCharCode(65 + ((((ch.charCodeAt(0) - 65) + k) % 26) + 26) % 26));

  A.add({
    id: 'caesar', name: 'Caesar cipher and brute force', domain: 'sec', skill: 'sec.crypto', view: 'array', family: 'Classical ciphers',
    summary: 'Each letter moves forward by the same number of places in the alphabet, wrapping from Z back to A. The shift is the key. Because there are only 26 possible shifts, an attacker can simply try all of them and look for a readable message. That is brute force: it works whenever the key space is small. This cipher is broken, so never use it to protect real data.',
    complexity: [['Encrypt and decrypt', 'O(n) for n letters'], ['Brute force', 'O(26 × n): try every shift'], ['Key space', '26 keys, far too few for real security']],
    code: ['for each letter: position = letter − A, plus the shift, mod 26', '  cipher letter = A + that position; other characters stay the same', 'brute force: for each k from 0 to 25, shift the cipher back by k', 'done: the cipher and the 26 tries'],
    inputs: [{ key: 'text', label: 'Text (letters are shifted, other characters stay)', type: 'text', default: 'HELLO WORLD', max: 30 }, { key: 'shift', label: 'Shift (0 to 25)', type: 'int', default: '3', lo: 0, hi: 25 }],
    presets: [{ label: 'Shift 3 (classic)', values: { text: 'HELLO WORLD', shift: '3' } }, { label: 'ROT13 (shift 13)', values: { text: 'HELLO', shift: '13' } }, { label: 'Shift 0 (no change)', values: { text: 'ABC', shift: '0' } }],
    run({ text, shift }) {
      const T = text.toUpperCase(), n = T.length;
      const C = new Array(n).fill(null);
      const frames = [];
      const rowsOf = (hlT, hlC) => [{ label: 'Text', cells: T.split(''), hl: hlT }, { label: 'Cipher', cells: C.slice(), hl: hlC }];
      frames.push({ line: -1, note: `Shift each letter forward by ${shift}. Other characters stay the same.`, rows: rowsOf({}, {}) });
      for (let i = 0; i < n; i++) {
        const ch = T[i], isL = /[A-Z]/.test(ch);
        C[i] = isL ? shiftLetters(ch, shift) : ch;
        frames.push({ line: 1, note: isL ? `${ch} + ${shift} = ${C[i]}.` : `${ch} is not a letter, so it stays the same.`, rows: rowsOf({ [i]: 'active' }, { [i]: 'write' }) });
      }
      const cipher = C.join('');
      const tries = [];
      for (let k = 0; k < 26; k++) {
        const t = shiftLetters(cipher, -k);
        tries.push(t);
        frames.push({ line: 2, note: `Try shifting back by ${k}: ${t}. Look for a readable message.`, rows: [{ label: 'Cipher', cells: cipher.split(''), hl: {} }, { label: `Back ${k}`, cells: t.split(''), hl: {} }] });
      }
      frames.push({ line: 3, note: 'Done. One of the 26 tries is the original text, at the shift that was used.', rows: rowsOf({}, {}) });
      return { frames, result: { cipher, tries } };
    },
    gen(r) { return { text: lets(r, 0, 12), shift: span(r, 0, 25) }; },
    tests: [
      { input: { text: 'ABC', shift: 3 }, expect: { cipher: 'DEF', tries: ['DEF', 'CDE', 'BCD', 'ABC', 'ZAB', 'YZA', 'XYZ', 'WXY', 'VWX', 'UVW', 'TUV', 'STU', 'RST', 'QRS', 'PQR', 'OPQ', 'NOP', 'MNO', 'LMN', 'KLM', 'JKL', 'IJK', 'HIJ', 'GHI', 'FGH', 'EFG'] } },
      { input: { text: 'z', shift: 1 }, expect: { cipher: 'A', tries: ['A', 'Z', 'Y', 'X', 'W', 'V', 'U', 'T', 'S', 'R', 'Q', 'P', 'O', 'N', 'M', 'L', 'K', 'J', 'I', 'H', 'G', 'F', 'E', 'D', 'C', 'B'] } },
      { input: { text: '', shift: 5 }, expect: { cipher: '', tries: Array(26).fill('') } },
    ],
  });

  /* ---------- Vigenere ---------- */
  A.add({
    id: 'vigenere', name: 'Vigenère cipher', domain: 'sec', skill: 'sec.crypto', view: 'table', family: 'Classical ciphers',
    summary: 'A Caesar cipher where the shift changes for every letter. The key word is repeated under the text, and each key letter gives the shift for the letter above it (A is 0, B is 1, and so on). Repeated letters in the text no longer produce repeated cipher letters, which defeats simple frequency counting when the key is long. Only letters are used; spaces and punctuation are dropped. Vigenère is broken for real use: once the key length is known, each group of letters is a Caesar cipher that frequency analysis can solve.',
    complexity: [['Encrypt', 'O(n) for n letters'], ['Key space', 'depends on key length: 26^k for a key of k letters'], ['Weakness', 'short repeated keys can be found by frequency analysis']],
    code: ['clean text and key to A to Z; repeat the key under the text', 'shift[i] = value of key[i mod length] (A = 0 ... Z = 25)', 'cipher[i] = (text[i] + shift[i]) mod 26', 'done: the cipher letters, in order'],
    inputs: [{ key: 'text', label: 'Text', type: 'text', default: 'ATTACK AT DAWN', max: 30 }, { key: 'key', label: 'Key word', type: 'text', default: 'LEMON', max: 8 }],
    presets: [{ label: 'Key D is a Caesar shift of 3', values: { text: 'HELLO', key: 'D' } }, { label: 'Key of length 3', values: { text: 'AAAAAA', key: 'ABC' } }],
    run({ text, key }) {
      const P = clean(text), K = clean(key), L = P.length;
      if (!K.length) return twoFrames({ cols: [], rows: [[], [], [], []], rowLabels: ['Plain', 'Key', 'Shift', 'Cipher'] }, 'A Vigenère key needs at least one letter.');
      const shifts = [];
      for (let i = 0; i < L; i++) shifts.push(K.charCodeAt(i % K.length) - 65);
      const cipher = P.split('').map((ch, i) => String.fromCharCode(65 + ((ch.charCodeAt(0) - 65 + shifts[i]) % 26))).join('');
      const cols = P.split('').map((_, i) => String(i + 1));
      const keyRow = P.split('').map((_, i) => K[i % K.length]);
      const frames = [];
      const table = (nFilled, hl) => ({
        cols, rowLabels: ['Plain', 'Key', 'Shift', 'Cipher'], corner: 'step',
        rows: [P.split('').map((c, i) => (i < nFilled ? c : '')), keyRow.slice(), shifts.map((s, i) => (i < nFilled ? s : '')), cipher.split('').map((c, i) => (i < nFilled ? c : ''))],
        hl: hl || {},
      });
      frames.push(Object.assign({ line: 0, note: 'Repeat the key under the text. Only letters count; spaces and punctuation are dropped.' }, table(0)));
      for (let i = 0; i < L; i++) {
        const hl = {};
        for (let r = 0; r < 4; r++) hl[r + ',' + i] = 'active';
        frames.push(Object.assign({ line: 2, note: `${P[i]} shifted by ${shifts[i]} (key ${keyRow[i]}) gives ${cipher[i]}.` }, table(i + 1, hl)));
      }
      frames.push(Object.assign({ line: 3, note: `Done. The cipher is ${cipher || '(empty)'}.` }, table(L)));
      return { frames, result: { cipher, shifts } };
    },
    gen(r) { return { text: lets(r, 0, 10), key: lets(r, 1, 4) }; },
    tests: [
      { input: { text: 'ATTACKATDAWN', key: 'LEMON' }, expect: { cipher: 'LXFOPVEFRNHR', shifts: [11, 4, 12, 14, 13, 11, 4, 12, 14, 13, 11, 4] } },
      { input: { text: '', key: 'ABC' }, expect: { cipher: '', shifts: [] } },
      { input: { text: 'HELLO', key: 'A' }, expect: { cipher: 'HELLO', shifts: [0, 0, 0, 0, 0] } },
      { input: { text: 'ATTACK', key: '' }, expect: null },
    ],
  });

  /* ---------- Frequency analysis ---------- */
  A.add({
    id: 'frequency-analysis', name: 'Frequency analysis attack', domain: 'sec', skill: 'sec.crypto', view: 'table', family: 'Classical ciphers',
    summary: 'Letters in a language are not used equally. In typical English text, E is the most common letter. In a simple shift cipher, the most common cipher letter probably stands for E, so the shift is the distance from E to that letter. Given enough text, this breaks any simple substitution in which each plain letter always has the same cipher letter. It fails on short texts, where the counts are too noisy to trust.',
    complexity: [['Count letters', 'O(n)'], ['Pick the top letter', 'O(26)'], ['Works when', 'the text is long and each plain letter has one fixed cipher letter']],
    code: ['for each letter in the ciphertext: count[letter] += 1', 'top = the letter with the highest count (ties: the earlier letter)', 'shift = (top − E) mod 26, where E is the 5th letter (index 4)', 'plain: each letter moves back by shift; other characters stay', 'done: counts, top letter, shift and plain text'],
    inputs: [{ key: 'cipher', label: 'Ciphertext (letters are counted)', type: 'text', default: 'HHHH WHH', max: 40 }],
    presets: [{ label: 'Short text can mislead', values: { cipher: 'LIPPS ASVPH' } }, { label: 'No letters at all', values: { cipher: '123 456' } }],
    run({ cipher }) {
      const LET = []; for (let i = 0; i < 26; i++) LET.push(String.fromCharCode(65 + i));
      const counts = new Array(26).fill(0);
      const frames = [];
      const view = (hl, vars) => ({ cols: LET, rows: [counts.slice()], hl: hl || {}, vars: vars || {} });
      frames.push(Object.assign({ line: 0, note: 'Count each letter A to Z in the ciphertext. Case does not matter.' }, view()));
      const letters = cipher.toUpperCase().split('');
      for (const ch of letters) {
        if (ch < 'A' || ch > 'Z') continue;
        const k = ch.charCodeAt(0) - 65;
        counts[k]++;
        frames.push(Object.assign({ line: 0, note: `Count ${ch}: now ${counts[k]}.` }, view({ ['0,' + k]: 'active' })));
      }
      let top = -1;
      for (let k = 0; k < 26; k++) if (counts[k] > 0 && (top < 0 || counts[k] > counts[top])) top = k;
      if (top < 0) {
        frames.push(Object.assign({ line: 4, note: 'There are no letters, so there is nothing to attack.' }, view()));
        return { frames, result: { counts, top: null, shift: null, plain: '' } };
      }
      const shift = (top - 4 + 26) % 26;
      frames.push(Object.assign({ line: 1, note: `The most common letter is ${LET[top]} (${counts[top]} times). Ties go to the earlier letter.` }, view({ ['0,' + top]: 'final' }, { top: LET[top] })));
      frames.push(Object.assign({ line: 2, note: `shift = (${LET[top]} − E) mod 26 = (${top} − 4) mod 26 = ${shift}. Letters are numbered from A = 0, so E = 4.` }, view({ ['0,' + top]: 'final' }, { top: LET[top], shift })));
      const plain = cipher.split('').map((ch) => (/[A-Za-z]/.test(ch) ? String.fromCharCode(65 + ((ch.toUpperCase().charCodeAt(0) - 65 - shift + 26) % 26)) : ch)).join('');
      frames.push(Object.assign({ line: 3, note: `Shift each letter back by ${shift}: ${plain}.` }, view({}, { top: LET[top], shift, plain })));
      frames.push(Object.assign({ line: 4, note: 'Done. Check that the result reads as a sentence. A short text can still mislead.' }, view({}, { top: LET[top], shift, plain })));
      return { frames, result: { counts, top: LET[top], shift, plain } };
    },
    gen(r) { return { cipher: lets(r, 0, 12) }; },
    tests: [
      { input: { cipher: 'HHHXJ' }, expect: { counts: [0, 0, 0, 0, 0, 0, 0, 3, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0], top: 'H', shift: 3, plain: 'EEEUG' } },
      { input: { cipher: '' }, expect: { counts: Array(26).fill(0), top: null, shift: null, plain: '' } },
      { input: { cipher: 'Hi, 42!' }, expect: { counts: [0, 0, 0, 0, 0, 0, 0, 1, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], top: 'H', shift: 3, plain: 'EF, 42!' } },
    ],
  });

  /* ---------- XOR cipher and one-time pad ---------- */
  A.add({
    id: 'xor-otp', name: 'XOR cipher and one-time pad', domain: 'sec', skill: 'sec.crypto', view: 'table', family: 'Stream and XOR',
    summary: 'XOR each byte of the message with a key byte. XOR is its own inverse, so applying the same key again gets the message back. With a key that is truly random, as long as the message, used only once and kept secret, this is a one-time pad. It gives perfect secrecy: the ciphertext reveals nothing about the message. A short key that repeats is only a weak cipher: XORing two ciphertexts made with the same key cancels the key and leaves the XOR of the two messages.',
    complexity: [['Encrypt and decrypt', 'O(n)'], ['Security', 'perfect only for a truly random key as long as the message, used once and kept secret'], ['Weakness', 'a repeated key lets an attacker cancel it']],
    code: ['for each byte i: cipher[i] = text[i] XOR key[i mod key length]', 'show each byte as 8 bits: XOR gives 1 where the bits differ', 'hex: write each cipher byte as two hex digits', 'decrypt: XOR the cipher with the same key again', 'done: the text comes back'],
    inputs: [{ key: 'text', label: 'Text (ASCII)', type: 'text', default: 'Hi there', max: 20 }, { key: 'key', label: 'Key (repeats if shorter)', type: 'text', default: 'secret', max: 12 }],
    presets: [{ label: 'Key shorter than the text', values: { text: 'Hello there!', key: 'xy' } }, { label: 'Same text and key: all zeros', values: { text: 'AAAA', key: 'A' } }],
    run({ text, key }) {
      if (!okBytes(text) || !okBytes(key)) return twoFrames({ cols: ['Check'], rows: [] }, 'Each character must have a code from 0 to 255 (one byte each).');
      if (!key.length) return twoFrames({ cols: ['Check'], rows: [] }, 'The key needs at least one character.');
      const T = bytesOf(text), K = bytesOf(key), n = T.length;
      const C = T.map((b, i) => b ^ K[i % K.length]);
      const back = C.map((b, i) => b ^ K[i % K.length]);
      const bits = (b) => b.toString(2).padStart(8, '0');
      const cols = text.split('');
      const labels = ['Text code', 'Key code', 'Text bits', 'Key bits', 'Cipher bits', 'Cipher hex'];
      const rowsFor = (upTo) => {
        const rows = [[], [], [], [], [], []];
        for (let j = 0; j < upTo; j++) {
          const k = K[j % K.length];
          rows[0].push(T[j]); rows[1].push(k); rows[2].push(bits(T[j])); rows[3].push(bits(k)); rows[4].push(bits(C[j])); rows[5].push(hx([C[j]]));
        }
        return rows;
      };
      const frames = [];
      frames.push({ line: 0, note: 'Each text character is one byte. The key repeats under the text.', cols, rowLabels: labels, corner: 'byte', rows: rowsFor(0) });
      for (let j = 0; j < n; j++) {
        const hl = {};
        for (let r = 0; r < 6; r++) hl[r + ',' + j] = 'active';
        frames.push({ line: 1, note: `${text[j]} (code ${T[j]}) XOR ${key[j % key.length]} (code ${K[j % K.length]}): ${bits(T[j])} XOR ${bits(K[j % K.length])} = ${bits(C[j])}.`, cols, rowLabels: labels, corner: 'byte', rows: rowsFor(j + 1), hl });
      }
      const hlHex = {}; for (let j = 0; j < n; j++) hlHex[5 + ',' + j] = 'done';
      frames.push({ line: 2, note: `The cipher bytes in hex are ${hx(C) || '(none)'}.`, cols, rowLabels: labels, corner: 'byte', rows: rowsFor(n), hl: hlHex });
      frames.push({ line: 3, note: 'XOR with the same key again: the text comes back.', cols, rowLabels: labels, corner: 'byte', rows: rowsFor(n), hl: {} });
      return { frames, result: { hex: hx(C), bytes: C, back: String.fromCharCode.apply(null, back) } };
    },
    gen(r) { return { text: printable(r, 0, 10).replace(/^ +| +$/g, 'x'), key: printable(r, 1, 8).replace(/^ +| +$/g, 'k') }; },
    tests: [
      { input: { text: 'A', key: 'K' }, expect: { hex: '0a', bytes: [10], back: 'A' } },
      { input: { text: 'Hi', key: 'k' }, expect: { hex: '2302', bytes: [35, 2], back: 'Hi' } },
      { input: { text: 'AAA', key: 'AB' }, expect: { hex: '000300', bytes: [0, 3, 0], back: 'AAA' } },
      { input: { text: 'AB', key: '' }, expect: null },
      { input: { text: '', key: 'xyz' }, expect: { hex: '', bytes: [], back: '' } },
    ],
  });

  /* ---------- Columnar transposition ---------- */
  A.add({
    id: 'columnar-transposition', name: 'Columnar transposition cipher', domain: 'sec', skill: 'sec.crypto', view: 'table', family: 'Classical ciphers',
    summary: 'Nothing is replaced. The letters are written in rows under the key word, then read out column by column, in the alphabetical order of the key letters. The letters keep their values but move to new places. The text is padded with X to fill the last row. Transposition alone is weak, but it is a useful building block for thinking about how ciphers move symbols around.',
    complexity: [['Encrypt', 'O(n) for n letters'], ['Key', 'the key sets the column order; k letters give k! orders'], ['Weakness', 'letter frequencies are unchanged, so frequency analysis still shows the language']],
    code: ['clean text and key to A to Z; pad text with X to fill the last row', 'write the text in rows; each row has as many letters as the key', 'rank key letters A to Z (ties: the letter on the left first)', 'read each column top to bottom, in rank order', 'done: the joined columns are the cipher'],
    inputs: [{ key: 'text', label: 'Text (letters only are used)', type: 'text', default: 'WE ARE DISCOVERED FLEE AT ONCE', max: 32 }, { key: 'key', label: 'Key word', type: 'text', default: 'ZEBRAS', max: 6 }],
    presets: [{ label: 'Needs padding', values: { text: 'HELLO', key: 'AB' } }, { label: 'Repeated key letters', values: { text: 'ATTACK', key: 'BAB' } }],
    run({ text, key }) {
      const T = clean(text), K = clean(key);
      if (!K.length) return twoFrames({ cols: [], rows: [] }, 'The key needs at least one letter.');
      const k = K.length, rowsN = Math.ceil(T.length / k);
      const padded = T + 'X'.repeat(rowsN * k - T.length);
      const order = K.split('').map((_, i) => i).sort((x, y) => (K[x] < K[y] ? -1 : K[x] > K[y] ? 1 : x - y));
      const cell = (r, c) => padded[r * k + c];
      const cipher = order.map((c) => { let s = ''; for (let r = 0; r < rowsN; r++) s += cell(r, c); return s; }).join('');
      const cols = K.split('');
      const frames = [];
      const grid2 = (nRows, hl, readSoFar) => ({ cols, rows: Array.from({ length: rowsN }, (_, r) => Array.from({ length: k }, (__, c) => (r < nRows ? cell(r, c) : ''))), hl: hl || {}, vars: readSoFar ? { read: readSoFar } : {} });
      frames.push(Object.assign({ line: 0, note: `Clean the text to letters and pad it with X to ${rowsN * k} letters.` }, grid2(0)));
      for (let r = 0; r < rowsN; r++) frames.push(Object.assign({ line: 1, note: `Write row ${r + 1}: ${padded.slice(r * k, r * k + k)}.` }, grid2(r + 1)));
      frames.push(Object.assign({ line: 2, note: `Rank the key letters: ${order.map((c) => K[c]).join(' ')}. Read the columns in that order.` }, grid2(rowsN)));
      let so = '';
      const hlRead = {};
      order.forEach((c) => {
        for (let r = 0; r < rowsN; r++) hlRead[r + ',' + c] = 'done';
        so += (so ? ' ' : '') + K[c];
        frames.push(Object.assign({ line: 3, note: `Read column ${K[c]}: ${Array.from({ length: rowsN }, (_, r) => cell(r, c)).join('')}.` }, grid2(rowsN, Object.assign({}, hlRead), so)));
      });
      frames.push(Object.assign({ line: 4, note: `Done. The cipher is ${cipher || '(empty)'}.` }, grid2(rowsN, hlRead, so)));
      return { frames, result: { cipher, order } };
    },
    gen(r) { return { text: lets(r, 0, 12), key: lets(r, 1, 4) }; },
    tests: [
      { input: { text: 'ATTACKATDAWN', key: 'ZEBRAS' }, expect: { cipher: 'CWTDTTAAKNAA', order: [4, 2, 1, 3, 5, 0] } },
      { input: { text: 'HELLO', key: 'AB' }, expect: { cipher: 'HLOELX', order: [0, 1] } },
      { input: { text: '', key: 'KEY' }, expect: { cipher: '', order: [1, 0, 2] } },
      { input: { text: 'ATTACK', key: 'BAB' }, expect: { cipher: 'TCAATK', order: [1, 0, 2] } },
      { input: { text: 'ATTACK', key: '' }, expect: null },
    ],
  });

  /* ---------- Modular exponentiation ---------- */
  A.add({
    id: 'modexp', name: 'Modular exponentiation (square and multiply)', domain: 'sec', skill: 'sec.crypto', view: 'table', family: 'Public-key math',
    summary: 'Computing base to the power exp, then taking the remainder mod m, by multiplying one at a time takes exp steps: far too many for the huge exponents used in public-key cryptography. Instead read the exponent in binary. Square the base at every bit, and multiply it into the result when the bit is 1. The loop runs once per bit of the exponent, so there are about log2(exp) squarings and at most as many multiplications.',
    complexity: [['Time', 'O(log exp) multiplications mod m'], ['Extra space', 'O(1)'], ['Naive method', 'O(exp) multiplications']],
    code: ['result = 1; base = base mod m', 'while exp > 0:', '  if exp is odd: result = result × base mod m', '  base = base × base mod m; exp = exp ÷ 2 (drop the lowest bit)', 'done: result = base^exp mod m'],
    inputs: [{ key: 'base', label: 'Base', type: 'int', default: '4', lo: 0, hi: 999 }, { key: 'exp', label: 'Exponent', type: 'int', default: '13', lo: 0, hi: 1000 }, { key: 'mod', label: 'Modulus m (2 or more)', type: 'int', default: '497', lo: 2, hi: 9999 }],
    presets: [{ label: 'Big exponent', values: { base: '3', exp: '1000', mod: '9973' } }, { label: 'Exponent zero', values: { base: '5', exp: '0', mod: '7' } }],
    run({ base, exp, mod }) {
      const m = mod, res = powSteps(base, exp, m), rows = [], frames = [];
      const cols = ['Bit i', 'Exponent bit', 'Base^(2^i) mod m', 'Result so far'];
      const view = (hl, vars) => ({ cols, rows: rows.map((x) => x.slice()), hl: hl || {}, vars: vars || {} });
      frames.push(Object.assign({ line: 0, note: `Compute ${base}^${exp} mod ${m}. Start with result = 1 and base = ${base % m}. Read exp from the lowest bit up.` }, view()));
      res.steps.forEach((s, i) => {
        frames.push(Object.assign({ line: 2, note: s.bit ? `Bit ${i} is 1: multiply the result by the base.` : `Bit ${i} is 0: the result stays the same.` }, view({}, { base: s.base, bit: s.bit, result: s.res })));
        rows.push([i, s.bit, s.base, s.res]);
        frames.push(Object.assign({ line: 3, note: `Square the base: it becomes ${(s.base * s.base) % m} mod ${m}.` }, view({ [(rows.length - 1) + ',3']: 'active' }, { base: (s.base * s.base) % m, result: s.res })));
      });
      const lastHl = rows.length ? { [(rows.length - 1) + ',3']: 'final' } : {};
      frames.push(Object.assign({ line: 4, note: `Done. ${base}^${exp} mod ${m} = ${res.value}.` }, view(lastHl, { result: res.value })));
      return { frames, result: { value: res.value, bases: res.steps.map((s) => s.base) } };
    },
    gen(r) { return { base: span(r, 0, 50), exp: span(r, 0, 60), mod: span(r, 2, 60) }; },
    tests: [
      { input: { base: 4, exp: 13, mod: 497 }, expect: { value: 445, bases: [4, 16, 256, 429] } },
      { input: { base: 2, exp: 10, mod: 1000 }, expect: { value: 24, bases: [2, 4, 16, 256] } },
      { input: { base: 0, exp: 5, mod: 7 }, expect: { value: 0, bases: [0, 0, 0] } },
      { input: { base: 5, exp: 0, mod: 7 }, expect: { value: 1, bases: [] } },
    ],
  });

  /* ---------- RSA ---------- */
  A.add({
    id: 'rsa', name: 'RSA key generation, encryption and signing (small numbers)', domain: 'sec', skill: 'sec.crypto', view: 'table', family: 'Public-key cryptography',
    summary: 'RSA multiplies two secret primes p and q to get n. Any number e with no common factor with φ(n) = (p−1)(q−1) has an inverse d mod φ(n). Encrypt with c = m^e mod n. Decrypt with m = c^d mod n. The same keys sign: s = m^d mod n, and anyone can check it with s^e mod n. The security rests on factoring n. Textbook RSA, which encrypts the raw number with no padding, is insecure: real systems use OAEP for encryption and PSS for signatures. These toy primes are tiny so every number can be checked by hand, and they are trivially broken. Real keys are 2048 bits or more.',
    complexity: [['Key generation', 'finding primes, then O(log e) for d'], ['Encrypt or verify', 'O(log e) modular multiplications'], ['Security', 'factoring n; toy sizes (p, q below 100) are trivially broken']],
    code: ['check p and q are different primes; n = p × q; φ = (p−1)(q−1)', 'e = the user value, or the first of 3, 5, 17, 257, 65537 with gcd(e, φ) = 1', 'd = e⁻¹ mod φ (the private key)', 'encrypt: c = m^e mod n; decrypt: m = c^d mod n', 'sign: s = m^d mod n; verify: s^e mod n = m', 'done: keys and results'],
    inputs: [{ key: 'p', label: 'Prime p (toy size, 2 to 97)', type: 'int', default: '61', lo: 2, hi: 97 }, { key: 'q', label: 'Prime q (different from p, 2 to 97)', type: 'int', default: '53', lo: 2, hi: 97 }, { key: 'e', label: 'Public exponent e (0 = choose automatically)', type: 'int', default: '0', lo: 0, hi: 65537 }, { key: 'msg', label: 'Message m (smaller than n)', type: 'int', default: '65', lo: 0, hi: 9408 }],
    presets: [{ label: 'Classic toy keys (61, 53)', values: { p: '61', q: '53', e: '0', msg: '65' } }, { label: 'e shares a factor with φ', values: { p: '3', q: '11', e: '2', msg: '2' } }, { label: 'Message too big for n', values: { p: '3', q: '11', e: '0', msg: '40' } }],
    run({ p, q, e, msg }) {
      const rows = [], frames = [];
      const snap = (line, note, hlRow) => frames.push({ line, note, cols: ['Step', 'Value'], rows: rows.map((x) => x.slice()), hl: hlRow == null ? {} : { [hlRow + ',1']: 'active' } });
      snap(0, `Start with p = ${p} and q = ${q}. Both must be different primes.`);
      if (!isPrime(p) || !isPrime(q) || p === q) {
        snap(0, `p = ${p} and q = ${q} do not make a key: both must be different primes.`);
        return { frames, result: null };
      }
      const n = p * q, phi = (p - 1) * (q - 1);
      rows.push(['n = p × q', n]); snap(0, `n = ${p} × ${q} = ${n}. This is the public modulus.`, rows.length - 1);
      rows.push(['φ(n) = (p − 1)(q − 1)', phi]); snap(0, `φ = ${p - 1} × ${q - 1} = ${phi}.`, rows.length - 1);
      if (msg >= n) { snap(0, `The message ${msg} must be smaller than n = ${n}.`); return { frames, result: null }; }
      let chosen = null;
      if (e === 0) { for (const c of [3, 5, 17, 257, 65537]) if (c < phi && gcd(c, phi) === 1) { chosen = c; break; } } else if (e > 1 && e < phi && gcd(e, phi) === 1) chosen = e;
      if (chosen == null) { snap(1, `No valid e: e must satisfy 1 < e < φ = ${phi} and share no factor with it.`); return { frames, result: null }; }
      rows.push(['e (public exponent)', chosen]); snap(1, `e = ${chosen}: it is coprime to φ, so an inverse exists.`, rows.length - 1);
      const d = inv(chosen, phi);
      rows.push(['d = e⁻¹ mod φ (private)', d]); snap(2, `d = ${d}, because ${chosen} × ${d} = ${chosen * d} = 1 mod ${phi}.`, rows.length - 1);
      const c = powv(msg, chosen, n);
      rows.push(['cipher c = m^e mod n', c]); snap(3, `Encrypt: ${msg}^${chosen} mod ${n} = ${c}.`, rows.length - 1);
      const plain = powv(c, d, n);
      rows.push(['decrypt m = c^d mod n', plain]); snap(3, `Decrypt: ${c}^${d} mod ${n} = ${plain}, the message again.`, rows.length - 1);
      const sig = powv(msg, d, n);
      rows.push(['signature s = m^d mod n', sig]); snap(4, `Sign with the private key: ${msg}^${d} mod ${n} = ${sig}.`, rows.length - 1);
      const verified = powv(sig, chosen, n) === msg;
      rows.push(['verify: s^e mod n equals m?', verified ? 'yes' : 'no']); snap(4, `Anyone checks with the public key: ${sig}^${chosen} mod ${n} gives ${verified ? 'the message, so the signature is valid' : 'a different value'}.`, rows.length - 1);
      snap(5, 'Done. Encryption and signing both use the same toy keys.');
      return { frames, result: { n, phi, e: chosen, d, cipher: c, decrypted: plain, signature: sig, verified } };
    },
    gen(r) { const p = pick(r, PRIMES_LT_100), q = pick(r, PRIMES_LT_100); return { p, q, e: pick(r, [0, 3, 5, 7, 17]), msg: Math.floor(r() * (p * q)) }; },
    tests: [
      { input: { p: 3, q: 11, e: 0, msg: 2 }, expect: { n: 33, phi: 20, e: 3, d: 7, cipher: 8, decrypted: 2, signature: 29, verified: true } },
      { input: { p: 4, q: 11, e: 0, msg: 2 }, expect: null },
      { input: { p: 2, q: 3, e: 0, msg: 2 }, expect: null },
      { input: { p: 3, q: 11, e: 2, msg: 2 }, expect: null },
      { input: { p: 3, q: 11, e: 3, msg: 40 }, expect: null },
    ],
  });

  /* ---------- Diffie-Hellman ---------- */
  A.add({
    id: 'diffie-hellman', name: 'Diffie-Hellman key exchange', domain: 'sec', skill: 'sec.crypto', view: 'table', family: 'Public-key cryptography',
    summary: 'Alice and Bob agree on a prime p and a base g in public. Each picks a secret number, sends g raised to that secret (mod p), and raises the value received to their own secret (mod p). Both end with g^(ab) mod p, a shared key that was never sent. An eavesdropper sees p, g and the two public values, but not a or b. Plain Diffie-Hellman does not prove who sent a value, so an attacker in the middle can run one exchange with each side; real use authenticates the public values. This toy uses p below 100 and is trivially broken. Real systems use prime groups of 2048 bits or more, or elliptic curves such as X25519.',
    complexity: [['Each side', 'O(log secret) modular multiplications'], ['Eavesdropper', 'must solve the discrete log problem to recover a or b, which is hard at real sizes'], ['Security', 'toy p below 100 is trivially broken']],
    code: ['public: agree on a prime p and a base g', 'Alice: pick secret a; send A = g^a mod p', 'Bob: pick secret b; send B = g^b mod p', 'Alice: key = B^a mod p', 'Bob: key = A^b mod p', 'both keys match: key = g^(ab) mod p'],
    inputs: [{ key: 'p', label: 'Prime p (2 to 97)', type: 'int', default: '23', lo: 2, hi: 97 }, { key: 'g', label: 'Base g (2 to p−1)', type: 'int', default: '5', lo: 2, hi: 96 }, { key: 'a', label: "Alice's secret a (1 to p−2)", type: 'int', default: '6', lo: 1, hi: 96 }, { key: 'b', label: "Bob's secret b (1 to p−2)", type: 'int', default: '15', lo: 1, hi: 96 }],
    presets: [{ label: 'Larger numbers', values: { p: '97', g: '5', a: '40', b: '71' } }, { label: 'Base too big for p', values: { p: '23', g: '23', a: '6', b: '15' } }],
    run({ p, g, a, b }) {
      const rows = [['Public (p, g)', '—', `p = ${p}, g = ${g}`, '']];
      const frames = [];
      const snap = (line, note, hl, vars) => frames.push({ line, note, cols: ['Who', 'Secret', 'Sends', 'Shared key'], rows: rows.map((x) => x.slice()), hl: hl || {}, vars: vars || {} });
      snap(0, `Agree in public: p = ${p} and g = ${g}. Only the public values travel over the network.`);
      if (!isPrime(p) || g < 2 || g > p - 1 || a < 1 || a > p - 2 || b < 1 || b > p - 2) {
        snap(0, `These numbers do not work: p must be prime, 2 ≤ g ≤ p−1, and each secret between 1 and p−2.`);
        return { frames, result: null };
      }
      const walk = (who, base, e, line) => {
        const st = powSteps(base, e, p);
        st.steps.forEach((s, i) => snap(line, `${who}: bit ${i} of the exponent is ${s.bit}. ${s.bit ? 'Multiply the running result by the current base value' : 'Skip the multiply'}, giving ${s.res}.`, {}, { base: s.base, bit: s.bit, partial: s.res }));
        return st.value;
      };
      const A_ = walk('Alice computes A = g^a', g, a, 1);
      rows[1] = ['Alice', a, A_, ''];
      snap(1, `Alice sends A = ${A_} to Bob. Her secret a = ${a} stays private.`, { '1,2': 'active' });
      const B_ = walk('Bob computes B = g^b', g, b, 2);
      rows[2] = ['Bob', b, B_, ''];
      snap(2, `Bob sends B = ${B_} to Alice.`, { '2,2': 'active' });
      const kA = walk('Alice computes key = B^a', B_, a, 3);
      rows[1][3] = kA;
      snap(3, `Alice: key = ${B_}^${a} mod ${p} = ${kA}.`, { '1,3': 'active' });
      const kB = walk('Bob computes key = A^b', A_, b, 4);
      rows[2][3] = kB;
      snap(4, `Bob: key = ${A_}^${b} mod ${p} = ${kB}.`, { '2,3': 'active' });
      snap(5, `Both keys are ${kA === kB ? kA : 'different'}. With real sizes, an eavesdropper who sees only p, g, A and B cannot compute the key efficiently. At this toy size, trying every value breaks it.`, { '1,3': 'final', '2,3': 'final' });
      return { frames, result: { alice: A_, bob: B_, key: kA } };
    },
    gen(r) { const p = pick(r, PRIMES_LT_100.filter((x) => x >= 3)); return { p, g: span(r, 2, p - 1), a: span(r, 1, p - 2), b: span(r, 1, p - 2) }; },
    tests: [
      { input: { p: 23, g: 5, a: 6, b: 15 }, expect: { alice: 8, bob: 19, key: 2 } },
      { input: { p: 23, g: 5, a: 1, b: 1 }, expect: { alice: 5, bob: 5, key: 5 } },
      { input: { p: 4, g: 2, a: 1, b: 1 }, expect: null },
      { input: { p: 23, g: 24, a: 6, b: 15 }, expect: null },
      { input: { p: 23, g: 5, a: 0, b: 15 }, expect: null },
    ],
  });

  /* ---------- Feistel network (toy round function) ---------- */
  A.add({
    id: 'feistel', name: 'Feistel network (toy round function)', domain: 'sec', skill: 'sec.crypto', view: 'table', family: 'Block ciphers',
    summary: 'A Feistel network splits a block into left and right halves. Each round moves the right half to the left unchanged, mixes that half through a round function F, and XORs the result into the old left half to form the new right half. Decryption runs the same rounds with the round keys in reverse order, so the round function F never has to be inverted. This toy uses 8-bit blocks and a round function F(x, k) = (x × x + k) mod 16, which is not secure. It shows only the structure.',
    complexity: [['Encrypt and decrypt', 'O(rounds)'], ['Round function', 'any function works, even one that is not invertible'], ['Toy sizes', '8-bit block, 4-bit round keys']],
    code: ['split the 8-bit block: left L = high 4 bits, right R = low 4 bits', 'for round i = 1 to rounds: K = (key + i) mod 16', '  F = (R × R + K) mod 16; then new L = R and new R = L XOR F', 'cipher = 16 × L + R', 'decrypt: for round i = rounds down to 1: F = (L × L + K) mod 16', '  new L = R XOR F; new R = L (same keys, reversed order)', 'done: the original block'],
    inputs: [{ key: 'block', label: 'Block (0 to 255)', type: 'int', default: '90', lo: 0, hi: 255 }, { key: 'key', label: 'Key (0 to 15)', type: 'int', default: '3', lo: 0, hi: 15 }, { key: 'rounds', label: 'Rounds (1 to 8)', type: 'int', default: '4', lo: 1, hi: 8 }],
    presets: [{ label: 'Two rounds (worked example)', values: { block: '90', key: '3', rounds: '2' } }, { label: 'Eight rounds', values: { block: '200', key: '9', rounds: '8' } }],
    run({ block, key, rounds }) {
      const frames = [];
      const cols = ['Round', 'Key K', 'Left in', 'Right in', 'F(right, K)', 'Left out', 'Right out'];
      const enc = [], dec = [];
      let L = block >> 4, R = block & 15;
      const halves = [];
      frames.push({ line: 0, note: `Split ${block} into left ${L} (high 4 bits) and right ${R} (low 4 bits).`, cols, rows: [], hl: {} });
      for (let i = 1; i <= rounds; i++) {
        const K = (key + i) % 16, F = (R * R + K) % 16;
        const row = [i, K, L, R, F, R, L ^ F];
        enc.push(row);
        const nl = R, nr = L ^ F;
        frames.push({ line: 2, note: `Round ${i}: round key ${K}. F = (${R} × ${R} + ${K}) mod 16 = ${F}. The new left half is the old right half, ${nl}. The new right half is the old left half XOR F: ${L} XOR ${F} = ${nr}.`, cols, rows: enc.map((x) => x.slice()), hl: { [(enc.length - 1) + ',6']: 'active' } });
        L = nl; R = nr;
        halves.push([L, R]);
      }
      const cipher = L * 16 + R;
      frames.push({ line: 3, note: `Cipher: 16 × ${L} + ${R} = ${cipher}.`, cols, rows: enc.map((x) => x.slice()), hl: { [(enc.length - 1) + ',6']: 'final' } });
      const dcols = ['Round', 'Key K', 'Left in', 'Right in', 'F(left, K)', 'Left out', 'Right out'];
      let DL = L, DR = R;
      for (let i = rounds; i >= 1; i--) {
        const K = (key + i) % 16, F = (DL * DL + K) % 16;
        const nl = DR ^ F, nr = DL;
        dec.push([i, K, DL, DR, F, nl, nr]);
        frames.push({ line: 5, note: `Decrypt round ${i}: round key ${K}. F = (${DL} × ${DL} + ${K}) mod 16 = ${F}. The new left half is the old right half XOR F: ${DR} XOR ${F} = ${nl}. The new right half is the old left half, ${nr}.`, cols, rows: enc.map((x) => x.slice()), hl: {}, also: [{ view: 'table', title: 'Decrypt', cols: dcols, rows: dec.map((x) => x.slice()), hl: { [(dec.length - 1) + ',6']: 'active' } }] });
        DL = nl; DR = nr;
      }
      const back = DL * 16 + DR;
      frames.push({ line: 6, note: `Done. Decrypting gives ${back}, the original block.`, cols, rows: enc.map((x) => x.slice()), hl: {}, also: [{ view: 'table', title: 'Decrypt', cols: dcols, rows: dec.map((x) => x.slice()), hl: {} }] });
      return { frames, result: { cipher, back, after: halves } };
    },
    gen(r) { return { block: span(r, 0, 255), key: span(r, 0, 15), rounds: span(r, 1, 8) }; },
    tests: [
      { input: { block: 90, key: 3, rounds: 1 }, expect: { cipher: 173, back: 90, after: [[10, 13]] } },
      { input: { block: 90, key: 3, rounds: 2 }, expect: { cipher: 212, back: 90, after: [[10, 13], [13, 4]] } },
      { input: { block: 0, key: 0, rounds: 1 }, expect: { cipher: 1, back: 0, after: [[0, 1]] } },
      { input: { block: 255, key: 15, rounds: 1 }, expect: { cipher: 254, back: 255, after: [[15, 14]] } },
    ],
  });

  /* ---------- AES-128 ---------- */
  A.add({
    id: 'aes-round', name: 'AES-128 encryption (rounds and key schedule)', domain: 'sec', skill: 'sec.crypto', view: 'table', family: 'Block ciphers',
    summary: 'AES encrypts a 16-byte block in 10 rounds with a 16-byte key. The state is a 4 by 4 grid of bytes. Each round substitutes every byte through an S-box, shifts the rows, mixes the columns, and XORs in a round key. The last round skips the mixing. The key schedule stretches the key into 11 round keys. After two rounds, every output bit depends on every input bit. This is the real AES-128 block function, but one block with a fixed key is not a way to encrypt a message: use a vetted library and a secure mode of operation.',
    complexity: [['Encrypt one block', '10 rounds of 16 table lookups and XORs'], ['Key schedule', '40 new words (44 in all), computed once per key'], ['Block size', '16 bytes (128 bits)']],
    code: ['key schedule: the first four key words are the key', 'for each new word i from 4 to 43: t = w[i−1]', '  if i mod 4 = 0: t = SubWord(RotWord(t)) XOR Rcon', '  w[i] = w[i−4] XOR t; every 4 words form a round key', 'state = plaintext XOR round key 0', 'rounds 1 to 9: SubBytes, ShiftRows, MixColumns, AddRoundKey', 'round 10: SubBytes, ShiftRows, AddRoundKey (no MixColumns)', 'output: the state read column by column is the ciphertext'],
    inputs: [{ key: 'key', label: 'Key (32 hex digits)', type: 'text', default: '000102030405060708090a0b0c0d0e0f', max: 32 }, { key: 'plaintext', label: 'Plaintext (32 hex digits)', type: 'text', default: '00112233445566778899aabbccddeeff', max: 32 }],
    presets: [{ label: 'FIPS-197 example', values: { key: '000102030405060708090a0b0c0d0e0f', plaintext: '00112233445566778899aabbccddeeff' } }, { label: 'All zeros', values: { key: '00'.repeat(16), plaintext: '00'.repeat(16) } }, { label: 'Key too short (no answer)', values: { key: '0011', plaintext: '00112233445566778899aabbccddeeff' } }],
    run({ key, plaintext }) {
      const hexOk = (s) => /^[0-9a-fA-F]{32}$/.test(s);
      if (!hexOk(key) || !hexOk(plaintext)) return twoFrames({ cols: ['Check'], rows: [['Need 32 hex digits']] }, 'The key and the plaintext must each be 32 hex digits (16 bytes).');
      const k = hexBytes(key.toLowerCase()), p = hexBytes(plaintext.toLowerCase());
      const rk = aesExpand(k);
      const frames = [];
      frames.push(Object.assign({ line: 0, note: 'The 16 key bytes form round key 0. Bytes fill the grid column by column.' }, grid(rk[0])));
      for (let i = 1; i <= 10; i++) frames.push(Object.assign({ line: 3, note: `Round key ${i} is built from round key ${i - 1}. The last word of round key ${i - 1} is rotated, substituted and XORed with a round constant; that feeds the first new word. Each new word is XORed with the word four places back.` }, grid(rk[i])));
      const also = (r) => [{ view: 'table', title: `Round key ${r}`, cols: ['c0', 'c1', 'c2', 'c3'], rowLabels: ['r0', 'r1', 'r2', 'r3'], corner: 'row', rows: grid(rk[r]).rows, hl: {} }];
      let s = addKey(p, rk[0]);
      frames.push(Object.assign({ line: 4, note: 'State = plaintext: the 16 bytes fill the grid column by column.', also: also(0) }, grid(p)));
      frames.push(Object.assign({ line: 4, note: 'AddRoundKey 0: XOR every byte with round key 0.', also: also(0) }, grid(s, hlAll('write'))));
      for (let r = 1; r <= 10; r++) {
        const last = r === 10, ln = last ? 6 : 5;
        const s1 = subBytes(s);
        frames.push(Object.assign({ line: ln, note: `Round ${r} SubBytes: every byte is replaced by its S-box value.`, also: also(r) }, grid(s1, hlAll('compare'))));
        const s2 = shiftRows(s1);
        frames.push(Object.assign({ line: ln, note: `Round ${r} ShiftRows: row 1 moves 1 place left, row 2 moves 2, row 3 moves 3.`, also: also(r) }, grid(s2, hlAll('swap', (rr) => rr > 0))));
        if (!last) {
          const s3 = mixCols(s2);
          frames.push(Object.assign({ line: 5, note: `Round ${r} MixColumns: each column is mixed by fixed multiplications in GF(2^8).`, also: also(r) }, grid(s3, hlAll('write'))));
          s = addKey(s3, rk[r]);
          frames.push(Object.assign({ line: 5, note: `Round ${r} AddRoundKey: XOR with round key ${r}.`, also: also(r) }, grid(s, hlAll('active'))));
        } else {
          s = addKey(s2, rk[10]);
          frames.push(Object.assign({ line: 6, note: 'Round 10 AddRoundKey: XOR with round key 10. The last round has no MixColumns.', also: also(10) }, grid(s, hlAll('active'))));
        }
      }
      frames.push(Object.assign({ line: 7, note: 'Output: read the state column by column. This is the ciphertext.' }, grid(s, hlAll('final'))));
      return { frames, result: { ciphertext: hx(s) } };
    },
    gen(r) { return { key: hex32(r), plaintext: hex32(r) }; },
    tests: [
      { input: { key: '000102030405060708090a0b0c0d0e0f', plaintext: '00112233445566778899aabbccddeeff' }, expect: { ciphertext: '69c4e0d86a7b0430d8cdb78070b4c55a' } },
      { input: { key: '2b7e151628aed2a6abf7158809cf4f3c', plaintext: '3243f6a8885a308d313198a2e0370734' }, expect: { ciphertext: '3925841d02dc09fbdc118597196a0b32' } },
      { input: { key: '00'.repeat(16), plaintext: '00'.repeat(16) }, expect: { ciphertext: '66e94bd4ef8a2c3b884cfa59ca342b2e' } },
      { input: { key: '0011', plaintext: '00'.repeat(16) }, expect: null },
    ],
  });

  /* ---------- SHA-256 ---------- */
  A.add({
    id: 'sha256', name: 'SHA-256 (message schedule and compression)', domain: 'sec', skill: 'sec.crypto', view: 'table', family: 'Hash functions',
    summary: 'SHA-256 turns a message into a 256-bit fingerprint. The message is padded to a block of 512 bits, expanded into 64 words, and then mixed by 64 rounds that each use one constant. Small changes to the input change the output completely. This demo takes one block only, so the message is at most 55 bytes. A good hash makes it hard to find two inputs with the same output.',
    complexity: [['Time', 'O(64 × blocks) word operations'], ['Output', '256 bits (64 hex digits)'], ['Collision resistance', 'about 2^128 work for a birthday attack']],
    code: ['pad the message to one 512-bit block', 'W[0..15] = the block; W[t] = σ1(W[t−2]) + W[t−7] + σ0(W[t−15]) + W[t−16]', 'working values a..h = H0..H7', 'for t = 0 to 63: T1 = h + Σ1(e) + Ch(e,f,g) + K[t] + W[t]; T2 = Σ0(a) + Maj(a,b,c)', 'then h = g, g = f, f = e, e = d + T1, d = c, c = b, b = a, a = T1 + T2', 'digest = H0..H7 + a..h, each word mod 2^32, written as hex'],
    inputs: [{ key: 'text', label: 'Message (ASCII, at most 55 characters)', type: 'text', default: 'abc', max: 55 }],
    presets: [{ label: 'Empty message', values: { text: '' } }, { label: 'Single letter a', values: { text: 'a' } }, { label: 'Pangram', values: { text: 'The quick brown fox jumps over the lazy dog' } }],
    run({ text }) {
      if (!okBytes(text)) return twoFrames({ cols: ['Check'], rows: [] }, 'Each character must have a code from 0 to 255 (one byte each).');
      const trace = { W: null, rounds: [] };
      const digest = sha256(bytesOf(text), trace);
      const W = trace.W, frames = [];
      const cols = ['Item', 'Value'];
      frames.push({ line: 0, note: `Message of ${text.length} bytes (${text.length * 8} bits). Pad it with a single 1 bit, then zeros, then the length as a 64-bit number, so the total is one 512-bit block.`, cols, rows: [['Message bytes', String(text.length)], ['Bits', String(text.length * 8)]], hl: {} });
      frames.push({ line: 2, note: 'The eight starting values H0..H7 are the first 32 bits of the fractional parts of the square roots of the first eight primes.', cols: ['H0', 'H1', 'H2', 'H3', 'H4', 'H5', 'H6', 'H7'], rows: [H256.map((x) => hw(x))], hl: {} });
      for (let t = 16; t < 64; t++) {
        const v = [t, hw(W[t - 16]), hw(sig0(W[t - 15])), hw(W[t - 7]), hw(sig1(W[t - 2])), hw(W[t])];
        frames.push({ line: 1, note: `W[${t}] = σ1(W[${t - 2}]) + W[${t - 7}] + σ0(W[${t - 15}]) + W[${t - 16}], mod 2^32.`, cols: ['t', 'W[t−16]', 'σ0(W[t−15])', 'W[t−7]', 'σ1(W[t−2])', 'W[t]'], rows: [v], hl: { '0,5': 'final' }, vars: { t } });
      }
      for (const st of trace.rounds) {
        frames.push({ line: 3, note: `Round ${st.t}: each working value moves one place along (h takes g, g takes f, and so on). The new e is d + T1 and the new a is T1 + T2.`, cols: ['t', 'a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'], rows: [[st.t, hw(st.a), hw(st.b), hw(st.c), hw(st.d), hw(st.e), hw(st.f), hw(st.g), hw(st.h)]], hl: st.t === 63 ? { '0,1': 'final' } : { '0,5': 'active' }, vars: { T1: hw(st.T1), T2: hw(st.T2) } });
      }
      const last = trace.rounds[63];
      const fin = [H256[0] + last.a, H256[1] + last.b, H256[2] + last.c, H256[3] + last.d, H256[4] + last.e, H256[5] + last.f, H256[6] + last.g, H256[7] + last.h].map((x) => hw(x));
      frames.push({ line: 5, note: 'Add the working values to the starting values, word by word. The result is the digest.', cols: ['H0', 'H1', 'H2', 'H3', 'H4', 'H5', 'H6', 'H7'], rows: [fin], hl: {}, vars: { digest: hx(digest) } });
      return { frames, result: hx(digest) };
    },
    gen(r) { return { text: printable(r, 0, 20) }; },
    tests: [
      { input: { text: '' }, expect: 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855' },
      { input: { text: 'abc' }, expect: 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad' },
      { input: { text: 'a' }, expect: 'ca978112ca1bbdcafac231b39a23dc4da786eff8147c4e72b9807785afee48bb' },
    ],
  });

  /* ---------- HMAC-SHA-256 ---------- */
  A.add({
    id: 'hmac', name: 'HMAC-SHA-256', domain: 'sec', skill: 'sec.crypto', view: 'table', family: 'Message authentication',
    summary: 'Hashing key plus message directly, as hash(key || message), is open to length-extension attacks with SHA-256: anyone holding a tag can append data and compute a valid tag for the longer message. So HMAC hashes twice, with two keys derived from the same key. The inner hash uses the key XORed with 0x36 repeated. The outer hash uses the key XORed with 0x5c repeated and the inner digest. While the key stays secret, only someone with the key can make the tag. Keys longer than the 64-byte block are hashed first.',
    complexity: [['Time', 'two SHA-256 runs over the message (plus one for a long key)'], ['Output', '256 bits'], ['Security', 'as strong as the underlying hash for forging tags']],
    code: ['K0 = key; if longer than 64 bytes, hash it first; then pad with zeros to 64 bytes', 'inner = SHA-256((K0 XOR 0x36 repeated) || message)', 'tag = SHA-256((K0 XOR 0x5c repeated) || inner)', 'done: the tag is the HMAC value'],
    inputs: [{ key: 'key', label: 'Key (characters 0 to 255)', type: 'text', default: 'key', max: 80 }, { key: 'message', label: 'Message', type: 'text', default: 'The quick brown fox jumps over the lazy dog', max: 48 }],
    presets: [{ label: 'Key longer than 64 bytes', values: { key: 'k'.repeat(70), message: 'hi' } }, { label: 'Empty message', values: { key: 'secret', message: '' } }],
    run({ key, message }) {
      if (!okBytes(key) || !okBytes(message)) return twoFrames({ cols: ['Step', 'Value (hex)'], rows: [] }, 'Each character must have a code from 0 to 255 (one byte each).');
      const kb = bytesOf(key), mb = bytesOf(message);
      const r = hmacCore(kb, mb);
      const frames = [];
      const cols = ['Step', 'Value (hex)'];
      const rows = [];
      const kHash = kb.length > 64;
      frames.push({ line: 0, note: kHash ? `The key is ${kb.length} bytes, more than 64: hash it first, then pad with zeros.` : `The key is ${kb.length} bytes: pad it with zeros to 64 bytes.`, cols, rows: [], hl: {} });
      rows.push(['K0 (key padded to 64 bytes)', hx(r.k0)]);
      frames.push({ line: 0, note: 'K0 is ready. Next, XOR each byte with 0x36 (the inner pad) in eight groups of eight bytes.', cols, rows: rows.map((x) => x.slice()), hl: {} });
      const ipadPart = [];
      for (let g = 0; g < 8; g++) {
        ipadPart.push(...r.ip.slice(g * 8, g * 8 + 8));
        frames.push({ line: 1, note: `XOR bytes ${g * 8} to ${g * 8 + 7} with 0x36.`, cols, rows: rows.map((x) => x.slice()).concat([['K0 XOR ipad (so far)', hx(ipadPart)]]), hl: { [rows.length + ',1']: 'active' } });
      }
      rows.push(['K0 XOR ipad', hx(r.ip)]);
      rows.push(['inner = SHA-256(K0 XOR ipad || message)', hx(r.inner)]);
      frames.push({ line: 1, note: 'Hash K0 XOR ipad followed by the message. This is the inner digest.', cols, rows: rows.map((x) => x.slice()), hl: { [rows.length - 1 + ',1']: 'compare' } });
      const opadPart = [];
      for (let g = 0; g < 8; g++) {
        opadPart.push(...r.op.slice(g * 8, g * 8 + 8));
        frames.push({ line: 2, note: `XOR bytes ${g * 8} to ${g * 8 + 7} with 0x5c.`, cols, rows: rows.map((x) => x.slice()).concat([['K0 XOR opad (so far)', hx(opadPart)]]), hl: {} });
      }
      rows.push(['K0 XOR opad', hx(r.op)]);
      rows.push(['tag = SHA-256(K0 XOR opad || inner)', hx(r.tag)]);
      frames.push({ line: 2, note: 'Hash K0 XOR opad followed by the inner digest. The result is the tag.', cols, rows: rows.map((x) => x.slice()), hl: { [rows.length - 1 + ',1']: 'final' } });
      frames.push({ line: 3, note: 'Done. The tag can be checked by anyone who knows the key.', cols, rows: rows.map((x) => x.slice()), hl: { [rows.length - 1 + ',1']: 'final' } });
      return { frames, result: { inner: hx(r.inner), tag: hx(r.tag) } };
    },
    gen(r) { return { key: printable(r, 0, 20), message: printable(r, 0, 20) }; },
    tests: [
      { input: { key: '\u000b'.repeat(20), message: 'Hi There' }, expect: { inner: '92ab4d9a1f3b6152bca9dd9e69af43f4ce99e42fd4e30ff972c48025b9f9cfef', tag: 'b0344c61d8db38535ca8afceaf0bf12b881dc200c9833da726e9376c2e32cff7' } },
      { input: { key: 'Jefe', message: 'what do ya want for nothing?' }, expect: { inner: 'a2e485863d27f9d864ac8d802432a1ed477d8c4c6f349d16d4e7e917c629cad7', tag: '5bdcc146bf60754e6a042426089575c75a003f089d2739839dec58b964ec3843' } },
      { input: { key: 'ª'.repeat(131), message: 'Test Using Larger Than Block-Size Key - Hash Key First' }, expect: { inner: 'a73038bbcc5d6f033721558ca481f37472ca01c3b4072f325c1072a192bfe2c0', tag: '60e431591ee0b67f0d8a26aacbf5b77f8e0bc6213728c5140546040f0ee37f54' } },
      { input: { key: '', message: '' }, expect: { inner: 'e72bbd4d429ac914a8a6c5bd49632ff6b00d4fef42afb443f0b8047df06c85d2', tag: 'b613679a0814d9ec772f95d778c35fc5ff1697c493715653c6c712144292c5ad' } },
    ],
  });

  /* ---------- Merkle tree ---------- */
  A.add({
    id: 'merkle-tree', name: 'Merkle tree and inclusion proof', domain: 'sec', skill: 'sec.crypto', view: 'tree', family: 'Hash trees',
    summary: 'A Merkle tree hashes each item, then hashes pairs of hashes up to a single root. Publishing only the root commits to every item. To prove that one item is in the set, give its hash and the sibling hash at each level, so anyone can rebuild the root and compare. The proof has one hash per level, so for n items it takes about log2(n) hashes. This demo does not add domain tags, which real systems use to stop some forgeries.',
    complexity: [['Build', 'O(n) hashes'], ['Proof size', 'O(log n) hashes'], ['Verify', 'O(log n) hashes']],
    code: ['leaf[i] = SHA-256(item i)', 'pair neighbours left to right; an odd last node is paired with a copy of itself', 'parent = SHA-256(left hash || right hash)', 'proof: at each level, keep the sibling hash and its side', 'verify: hash the leaf with each sibling in order; compare with the root', 'done: the root matches, so the item is in the tree'],
    inputs: [{ key: 'leaves', label: 'Items, separated by commas (1 to 8)', type: 'text', default: 'apple, banana, cherry', max: 80 }, { key: 'index', label: 'Index of the item to prove (0 = first)', type: 'int', default: '1', lo: 0, hi: 7 }],
    presets: [{ label: 'One item', values: { leaves: 'abc', index: '0' } }, { label: 'Index out of range (no answer)', values: { leaves: 'a, b', index: '5' } }],
    run({ leaves, index }) {
      const items = String(leaves).split(',').map((s) => s.trim()).filter((s) => s.length > 0);
      const noTree = (note) => ({ frames: [{ line: -1, note: 'Start.', root: null, nodes: [] }, { line: -1, note, root: null, nodes: [] }], result: null });
      if (!okBytes(String(leaves))) return noTree('Each character must have a code from 0 to 255.');
      if (!items.length) return noTree('There are no items, so there is no tree.');
      if (index >= items.length) return noTree(`Index ${index} is not an item: there are only ${items.length} (0 to ${items.length - 1}).`);
      const nodes = {}, order = [];
      const mk = (id, hash, children, note) => { nodes[id] = { id, hash, children, note }; order.push(id); };
      let level = items.map((t, i) => { const id = 'L' + i; mk(id, sha256(bytesOf(t)), [], t); return id; });
      const pads = [level.slice()];
      const pairs = [];
      let lvl = 0;
      while (level.length > 1) {
        const padded = level.slice();
        let copy = null;
        if (padded.length % 2 === 1) {
          const last = padded[padded.length - 1];
          copy = 'C' + lvl + '_' + (padded.length - 1);
          mk(copy, nodes[last].hash, [], 'copy of ' + last);
          padded.push(copy);
        }
        pads[lvl] = padded;
        const next = [];
        for (let i = 0; i < padded.length; i += 2) {
          const id = 'N' + (lvl + 1) + '_' + (i / 2);
          mk(id, sha256(nodes[padded[i]].hash.concat(nodes[padded[i + 1]].hash)), [padded[i], padded[i + 1]], undefined);
          pairs.push({ id, left: padded[i], right: padded[i + 1], copy: copy && padded[i + 1] === copy ? copy : null, lvl: lvl + 1 });
          next.push(id);
        }
        level = next;
        lvl++;
      }
      pads[lvl] = level.slice();
      const rootId = level[0];
      const known = new Set();
      const frames = [];
      const treeView = (hl) => ({ root: rootId, nodes: order.map((id) => ({ id, label: known.has(id) ? short(nodes[id].hash) : '…', children: nodes[id].children, note: nodes[id].note })), hl: hl || {} });
      frames.push(Object.assign({ line: 0, note: 'Start: the leaves are at the bottom and the root is at the top. No hashes yet.' }, treeView()));
      items.forEach((t, i) => {
        known.add('L' + i);
        frames.push(Object.assign({ line: 0, note: `Leaf ${i}: SHA-256("${t}") = ${short(nodes['L' + i].hash)}…`, }, treeView({ ['L' + i]: 'active' })));
      });
      pairs.forEach((pr) => {
        known.add(pr.id);
        if (pr.copy) known.add(pr.copy);
        const extra = pr.copy ? ` ${pr.right} is a copy of ${pr.left}, added because this level has an odd number of nodes.` : '';
        frames.push(Object.assign({ line: 2, note: `Parent ${pr.id} = SHA-256(left || right), made from ${pr.left} and ${pr.right}.${extra}` }, treeView({ [pr.id]: 'active', [pr.left]: 'compare', [pr.right]: 'compare' })));
      });
      // proof: walk up from the leaf, keeping the sibling and its side
      const proof = [];
      let pos = index;
      for (let l = 0; l < pads.length - 1; l++) {
        const sib = pads[l][pos ^ 1];
        const side = pos % 2 === 0 ? 'R' : 'L';
        proof.push({ bytes: nodes[sib].hash, side });
        frames.push(Object.assign({ line: 3, note: `Level ${l}: keep sibling ${sib} (hash ${short(nodes[sib].hash)}…) on the ${side === 'R' ? 'right' : 'left'}.` }, treeView({ [pads[l][pos]]: 'active', [sib]: 'path' })));
        pos = Math.floor(pos / 2);
      }
      // verify: rebuild the root from the leaf and the proof
      let h = nodes['L' + index].hash;
      let p2 = index;
      for (let l = 0; l < proof.length; l++) {
        const pr = proof[l];
        h = sha256(pr.side === 'L' ? pr.bytes.concat(h) : h.concat(pr.bytes));
        frames.push(Object.assign({ line: 4, note: `Rebuild level ${l + 1}: hash ${pr.side === 'L' ? 'sibling then current' : 'current then sibling'} = ${short(h)}….` }, treeView({ [pads[l][p2]]: 'active', [pads[l][p2 ^ 1]]: 'path' })));
        p2 = Math.floor(p2 / 2);
      }
      const verified = hx(h) === hx(nodes[rootId].hash);
      frames.push(Object.assign({ line: 5, note: verified ? 'The rebuilt root matches the root, so the item is in the tree.' : 'The rebuilt root does not match.' }, treeView({ [rootId]: 'final' })));
      return { frames, result: { root: hx(nodes[rootId].hash), proof: proof.map((pr) => [hx(pr.bytes), pr.side]), verified } };
    },
    gen(r) { const k = span(r, 1, 4); const parts = []; for (let i = 0; i < k; i++) parts.push(lets(r, 1, 5)); return { leaves: parts.join(', '), index: Math.floor(r() * k) }; },
    tests: [
      { input: { leaves: 'abc', index: 0 }, expect: { root: 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad', proof: [], verified: true } },
      { input: { leaves: 'a, b', index: 0 }, expect: { root: 'e5a01fee14e0ed5c48714f22180f25ad8365b53f9779f79dc4a3d7e93963f94a', proof: [['3e23e8160039594a33894f6564e1b1348bbd7a0088d42c4acb73eeaed59c009d', 'R']], verified: true } },
      { input: { leaves: 'a, b', index: 1 }, expect: { root: 'e5a01fee14e0ed5c48714f22180f25ad8365b53f9779f79dc4a3d7e93963f94a', proof: [['ca978112ca1bbdcafac231b39a23dc4da786eff8147c4e72b9807785afee48bb', 'L']], verified: true } },
      { input: { leaves: '', index: 0 }, expect: null },
      { input: { leaves: 'a, b', index: 2 }, expect: null },
    ],
  });

  /* ---------- Base64 ---------- */
  A.add({
    id: 'base64', name: 'Base64 encoding', domain: 'auto', skill: 'auto.data', view: 'table', family: 'Encoding',
    summary: 'Base64 turns bytes into plain text that systems which handle only text can carry without damage. Every three bytes (24 bits) become four 6-bit values, and each value picks one of 64 safe characters. When the input does not divide by three, the last group is padded with one or two = signs. Base64 is not encryption and offers no secrecy: it only changes how the bytes look. It makes data grow by about a third.',
    complexity: [['Time', 'O(n)'], ['Size', 'output is about 4/3 of the input, with padding'], ['Security', 'none: it is an encoding, not encryption']],
    code: ['split the bytes into groups of 3 (24 bits)', 'cut the 24 bits into four 6-bit values (missing bytes count as 0)', 'map each value to one character of the 64-character alphabet', 'missing bytes: drop the same number of letters and add = signs', 'done: the encoded text'],
    inputs: [{ key: 'text', label: 'Text (ASCII, one byte per character)', type: 'text', default: 'Hello, World! Base64 ok', max: 32 }],
    presets: [{ label: 'One byte: two padding signs', values: { text: 'M' } }, { label: 'Two bytes: one padding sign', values: { text: 'Ma' } }],
    run({ text }) {
      if (!okBytes(text)) return twoFrames({ cols: ['Check'], rows: [] }, 'Each character must have a code from 0 to 255 (one byte each).');
      const ALPHA = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
      const B = bytesOf(text);
      const cols = ['Input bytes', 'Bits (padded with 0s)', '6-bit values', 'Output'];
      const rows = [], frames = [];
      let out = '';
      const values = [];
      frames.push({ line: 0, note: `Split ${B.length} bytes into groups of three.`, cols, rows: [], hl: {} });
      for (let i = 0; i < B.length; i += 3) {
        const b0 = B[i], b1 = i + 1 < B.length ? B[i + 1] : null, b2 = i + 2 < B.length ? B[i + 2] : null;
        const x1 = b1 == null ? 0 : b1, x2 = b2 == null ? 0 : b2;
        const v = [b0 >> 2, ((b0 & 3) << 4) | (x1 >> 4), ((x1 & 15) << 2) | (x2 >> 6), x2 & 63];
        const emit = b1 == null ? 2 : b2 == null ? 3 : 4;
        const chars = v.slice(0, emit).map((x) => ALPHA[x]).join('') + '='.repeat(4 - emit);
        out += chars;
        v.slice(0, emit).forEach((x) => values.push(x));
        const bytesTxt = [b0, b1, b2].filter((x) => x != null).join(' ');
        const bitsTxt = [b0, x1, x2].map((b) => b.toString(2).padStart(8, '0')).join(' ');
        rows.push([bytesTxt, bitsTxt, v.slice(0, emit).join(' '), chars]);
        frames.push({ line: emit === 4 ? 2 : 3, note: emit === 4 ? `Bytes ${bytesTxt} make four letters: ${chars}.` : `Only ${emit - 1} byte${emit === 2 ? '' : 's'} here, so the group makes ${emit} letters and ${4 - emit} padding sign${4 - emit === 1 ? '' : 's'} ${4 - emit === 1 ? 'is' : 'are'} added.`, cols, rows: rows.map((x) => x.slice()), hl: { [rows.length - 1 + ',3']: 'active' } });
      }
      frames.push({ line: 4, note: `Done. The encoded text is ${out || '(empty)'}.`, cols, rows: rows.map((x) => x.slice()), hl: rows.map((_, r) => [r + ',3', 'done']).reduce((o, [k, v]) => { o[k] = v; return o; }, {}) });
      return { frames, result: { encoded: out, values } };
    },
    gen(r) { return { text: printable(r, 0, 12) }; },
    tests: [
      { input: { text: 'Man' }, expect: { encoded: 'TWFu', values: [19, 22, 5, 46] } },
      { input: { text: 'M' }, expect: { encoded: 'TQ==', values: [19, 16] } },
      { input: { text: 'Ma' }, expect: { encoded: 'TWE=', values: [19, 22, 4] } },
      { input: { text: '' }, expect: { encoded: '', values: [] } },
    ],
  });

  /* ---------- Password hashing (PBKDF2-HMAC-SHA-256) ---------- */
  A.add({
    id: 'password-hashing', name: 'Salted password hashing (PBKDF2-HMAC-SHA-256)', domain: 'sec', skill: 'sec.access', view: 'table', family: 'Password storage',
    summary: 'Never store passwords in plain text. Store a salt (random, public, unique per user) and a key derived from the password and salt. PBKDF2 runs HMAC many times, so each guess costs the attacker that many HMAC runs. The salt defeats precomputed tables, and the iteration count sets the cost. This demo uses one 32-byte output block and small counts so you can follow every HMAC. Current guidance for PBKDF2-HMAC-SHA-256 is hundreds of thousands of iterations, chosen to fit the hardware available.',
    complexity: [['Time', 'iterations × 2 SHA-256 runs (two HMAC hashes)'], ['Output', '32 bytes for this demo'], ['Defence', 'salt stops precomputed tables; iterations raise the cost of each guess']],
    code: ['key = password bytes; salt = salt bytes', 'U1 = HMAC(password, salt || 00000001); T = U1', 'Uj = HMAC(password, U(j−1)); T = T XOR Uj, for j = 2 to iterations', 'done: T is the derived key'],
    inputs: [{ key: 'password', label: 'Password (characters 0 to 255)', type: 'text', default: 'password', max: 80 }, { key: 'salt', label: 'Salt', type: 'text', default: 'salt', max: 32 }, { key: 'iterations', label: 'Iterations (1 to 8)', type: 'int', default: '4', lo: 1, hi: 8 }],
    presets: [{ label: 'One iteration', values: { password: 'password', salt: 'salt', iterations: '1' } }, { label: 'Password over 64 bytes', values: { password: 'p'.repeat(70), salt: 'salt', iterations: '2' } }],
    run({ password, salt, iterations }) {
      if (!okBytes(password) || !okBytes(salt)) return twoFrames({ cols: ['Step', 'Value (hex)'], rows: [] }, 'Each character must have a code from 0 to 255 (one byte each).');
      const pw = bytesOf(password), sl = bytesOf(salt), c = iterations;
      const cols = ['Step', 'Value (hex)'];
      const rows = [], frames = [];
      const us = [];
      let T = null;
      frames.push({ line: 0, note: `The HMAC key is the password (${pw.length} bytes). The salt is ${sl.length} bytes. Run ${c} iteration${c === 1 ? '' : 's'}.`, cols, rows: [], hl: {} });
      for (let j = 1; j <= c; j++) {
        const msg = j === 1 ? sl.concat([0, 0, 0, 1]) : us[j - 2];
        const h = hmacCore(pw, msg);
        const label = j === 1 ? `U1 inner = SHA-256(K0 XOR ipad || salt || 00000001)` : `U${j} inner = SHA-256(K0 XOR ipad || U${j - 1})`;
        frames.push({ line: j === 1 ? 1 : 2, note: j === 1 ? 'The first block is made from the salt and the block number 00000001.' : `Use the previous U${j - 1} as the message.`, cols, rows: rows.map((x) => x.slice()).concat([[label, hx(h.inner)]]), hl: {} });
        us.push(h.tag);
        T = T === null ? h.tag.slice() : T.map((x, i) => x ^ h.tag[i]);
        rows.push([`U${j} = HMAC(password, ${j === 1 ? 'salt || 00000001' : `U${j - 1}`})`, hx(h.tag)]);
        rows.push([`T after ${j}`, hx(T)]);
        frames.push({ line: j === 1 ? 1 : 2, note: j === 1 ? `U1 is the first tag. T starts as U1.` : `T = T XOR U${j}, byte by byte.`, cols, rows: rows.map((x) => x.slice()), hl: { [rows.length - 1 + ',1']: 'active' } });
      }
      frames.push({ line: 3, note: `Done. The derived key is T = ${hx(T)}.`, cols, rows: rows.map((x) => x.slice()), hl: { [rows.length - 1 + ',1']: 'final' } });
      return { frames, result: { key: hx(T), us: us.map((u) => hx(u)) } };
    },
    gen(r) { return { password: lets(r, 1, 8), salt: lets(r, 0, 8), iterations: span(r, 1, 4) }; },
    tests: [
      { input: { password: 'password', salt: 'salt', iterations: 1 }, expect: { key: '120fb6cffcf8b32c43e7225256c4f837a86548c92ccc35480805987cb70be17b', us: ['120fb6cffcf8b32c43e7225256c4f837a86548c92ccc35480805987cb70be17b'] } },
      { input: { password: 'password', salt: 'salt', iterations: 2 }, expect: { key: 'ae4d0c95af6b46d32d0adff928f06dd02a303f8ef3c251dfd6e2d85a95474c43', us: ['120fb6cffcf8b32c43e7225256c4f837a86548c92ccc35480805987cb70be17b', 'bc42ba5a5393f5ff6eedfdab7e3495e782557747df0e6497dee74026224cad38'] } },
      { input: { password: 'passwd', salt: 'salt', iterations: 1 }, expect: { key: '55ac046e56e3089fec1691c22544b605f94185216dde0465e68b9d57c20dacbc', us: ['55ac046e56e3089fec1691c22544b605f94185216dde0465e68b9d57c20dacbc'] } },
      { input: { password: '', salt: '', iterations: 1 }, expect: { key: 'f7ce0b653d2d72a4108cf5abe912ffdd777616dbbb27a70e8204f3ae2d0f6fad', us: ['f7ce0b653d2d72a4108cf5abe912ffdd777616dbbb27a70e8204f3ae2d0f6fad'] } },
    ],
  });
})();

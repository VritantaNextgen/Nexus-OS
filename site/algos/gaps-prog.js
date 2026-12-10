/* Algorithm Lab, group gaps-prog: pointers and memory, garbage collection, control flow,
   text encoding and functions. Contract: docs/ALGO_BRIEF.md. Conventions: docs/algo_specs/gaps-prog.md. */
(function () {
  'use strict';
  const A = (typeof window !== 'undefined' ? window : globalThis).NXALGO;
  const { H } = A;

  /* ---------- shared helpers ---------- */
  const hexB = (b) => ('0' + b.toString(16).toUpperCase()).slice(-2);
  const bitsB = (b) => ('00000000' + b.toString(2)).slice(-8);
  const cpHex = (cp) => 'U+' + cp.toString(16).toUpperCase().padStart(4, '0');
  const REPL = 0xFFFD;

  // UTF-8 encoder for one code point (surrogates must already be replaced).
  function encodeCp(cp) {
    if (cp < 0x80) return [cp];
    if (cp < 0x800) return [0xC0 | (cp >> 6), 0x80 | (cp & 0x3F)];
    if (cp < 0x10000) return [0xE0 | (cp >> 12), 0x80 | ((cp >> 6) & 0x3F), 0x80 | (cp & 0x3F)];
    return [0xF0 | (cp >> 18), 0x80 | ((cp >> 12) & 0x3F), 0x80 | ((cp >> 6) & 0x3F), 0x80 | (cp & 0x3F)];
  }

  // UTF-8 decoder for the sequence that starts at bs[i]. Returns { cp, len } or null when invalid.
  function decodeAt(bs, i) {
    const c = bs[i];
    if (c < 0x80) return { cp: c, len: 1 };
    let len, cp, min;
    if (c >= 0xC2 && c <= 0xDF) { len = 2; cp = c & 0x1F; min = 0x80; }
    else if (c >= 0xE0 && c <= 0xEF) { len = 3; cp = c & 0x0F; min = 0x800; }
    else if (c >= 0xF0 && c <= 0xF4) { len = 4; cp = c & 0x07; min = 0x10000; }
    else return null;
    if (i + len > bs.length) return null;
    for (let k = 1; k < len; k++) {
      const cc = bs[i + k];
      if ((cc & 0xC0) !== 0x80) return null;
      cp = (cp << 6) | (cc & 0x3F);
    }
    if (cp < min || cp > 0x10FFFF || (cp >= 0xD800 && cp <= 0xDFFF)) return null;
    return { cp, len };
  }

  // Decode a whole byte list without frames (used for the encoder's round-trip check).
  function decodeAll(bs) {
    const cps = [];
    let i = 0;
    while (i < bs.length) {
      const d = decodeAt(bs, i);
      if (d) { cps.push(d.cp); i += d.len; } else { cps.push(REPL); i += 1; }
    }
    return { cps, text: cps.map((cp) => String.fromCodePoint(cp)).join('') };
  }

  /* ---------- expression lexer and parser (short-circuit evaluation) ---------- */
  function lexExpr(s) {
    const out = [];
    let i = 0;
    while (i < s.length) {
      const c = s[i];
      if (/\s/.test(c)) { i++; continue; }
      if (s.startsWith('&&', i)) { out.push({ t: '&&' }); i += 2; continue; }
      if (s.startsWith('||', i)) { out.push({ t: '||' }); i += 2; continue; }
      if (c === '!' || c === '(' || c === ')') { out.push({ t: c }); i++; continue; }
      const m = /^[A-Za-z_][A-Za-z0-9_]*\*?/.exec(s.slice(i));
      if (m) { out.push({ t: 'name', name: m[0].replace(/\*$/, ''), star: /\*$/.test(m[0]) }); i += m[0].length; continue; }
      throw new Error(`the character "${c}" is not allowed here`);
    }
    return out;
  }

  function parseExpr(toks) {
    let pos = 0;
    const leaves = [];
    const peek = () => toks[pos];
    function atom() {
      const t = peek();
      if (!t) throw new Error('the expression ends too early');
      if (t.t === 'name') {
        pos++;
        const node = { op: 'leaf', name: t.name, star: t.star, idx: leaves.length };
        leaves.push(node);
        return node;
      }
      if (t.t === '(') {
        pos++;
        const e = orExpr();
        if (!peek() || peek().t !== ')') throw new Error('a "(" is missing its ")"');
        pos++;
        return e;
      }
      throw new Error(`"${t.t}" cannot start an operand`);
    }
    function notExpr() {
      if (peek() && peek().t === '!') { pos++; return { op: '!', child: notExpr() }; }
      return atom();
    }
    function andExpr() {
      let left = notExpr();
      while (peek() && peek().t === '&&') { pos++; const right = notExpr(); left = { op: '&&', left, right }; }
      return left;
    }
    function orExpr() {
      let left = andExpr();
      while (peek() && peek().t === '||') { pos++; const right = andExpr(); left = { op: '||', left, right }; }
      return left;
    }
    const root = orExpr();
    if (pos < toks.length) {
      const t = toks[pos];
      throw new Error(`"${t.t === 'name' ? t.name : t.t}" comes after a complete expression`);
    }
    return { root, leaves };
  }

  /* ---------- exception script parser (unwinding) ---------- */
  function parseScript(src) {
    const texts = String(src).split(';').map((s) => s.trim()).filter(Boolean);
    const S = texts.map((t) => {
      if (t === 'end' || t === 'try' || t === 'finally' || t === 'endtry') return { kw: t };
      let m = /^call ([A-Za-z_][A-Za-z0-9_]*)$/.exec(t);
      if (m) return { kw: 'call', name: m[1] };
      m = /^throw ([A-Za-z_][A-Za-z0-9_]*)$/.exec(t);
      if (m) return { kw: 'throw', name: m[1] };
      m = /^print (.+)$/.exec(t);
      if (m) return { kw: 'print', text: m[1] };
      throw new Error(`"${t}" is not a statement (use call, end, try, finally, endtry, throw or print)`);
    });
    const stack = [], finOf = {};
    S.forEach((s, i) => {
      if (s.kw === 'call') stack.push({ kw: 'call', i });
      else if (s.kw === 'try') stack.push({ kw: 'try', i, fin: null });
      else if (s.kw === 'end') {
        const t = stack.pop();
        if (!t || t.kw !== 'call') throw new Error('an "end" has no matching call');
      } else if (s.kw === 'finally') {
        const t = stack[stack.length - 1];
        if (!t || t.kw !== 'try' || t.fin != null) throw new Error('a "finally" must come directly inside a try');
        t.fin = i;
        finOf[t.i] = i;
      } else if (s.kw === 'endtry') {
        const t = stack.pop();
        if (!t || t.kw !== 'try' || t.fin == null) throw new Error('an "endtry" has no try with a finally');
      }
    });
    if (stack.length) throw new Error('a call or try is never closed');
    return { texts, S, finOf };
  }

  /* ---------- encode / decode runs (UTF-8) ---------- */
  function encodeRun(text) {
    const frames = [], chars = Array.from(text), outHex = [];
    const rows = (hlChars, hlBytes) => [
      { label: 'characters', cells: chars.slice(), hl: hlChars },
      { label: 'UTF-8 bytes', cells: outHex.slice(), hl: hlBytes },
    ];
    frames.push({
      line: 0,
      note: chars.length ? 'Read the text one code point at a time, from left to right. Each code point becomes one to four bytes.' : 'The text is empty, so there are no bytes to write.',
      rows: rows({}, {}),
    });
    chars.forEach((ch, k) => {
      const original = ch.codePointAt(0);
      const replaced = original >= 0xD800 && original <= 0xDFFF;
      const cp = replaced ? REPL : original;
      const enc = encodeCp(cp), n = enc.length;
      const line = replaced ? 5 : n === 1 ? 1 : n;
      const head = replaced
        ? `${cpHex(original)} is a lone surrogate, which UTF-8 cannot store, so it is replaced by U+FFFD. `
        : `${ch} is ${cpHex(cp)}, which is ${cp} in decimal. `;
      enc.forEach((b, j) => {
        outHex.push(hexB(b));
        const role = n === 1
          ? 'A byte below 0x80 is the code point itself.'
          : j === 0
            ? `The lead byte starts with ${n} ones, which says the character takes ${n} bytes.`
            : 'A continuation byte starts with 10 and carries 6 more bits.';
        frames.push({
          line,
          note: (j === 0 ? head : '') + `Byte ${j + 1} of ${n}: ${hexB(b)} = ${bitsB(b)}. ${role}`,
          rows: rows({ [k]: 'active' }, { [outHex.length - 1]: 'write' }),
        });
      });
    });
    const bytesNum = outHex.map((h) => parseInt(h, 16));
    const roundTrip = decodeAll(bytesNum).text;
    frames.push({
      line: 6,
      note: `Done: ${outHex.length} byte${outHex.length === 1 ? '' : 's'}. Decoding them again gives back "${roundTrip}".`,
      rows: rows({}, {}),
    });
    return { frames, result: { bytes: outHex.slice(), roundTrip } };
  }

  function decodeRun(src) {
    const frames = [];
    const toks = src.trim().split(/\s+/).filter(Boolean);
    if (toks.some((t) => !/^[0-9A-Fa-f]{2}$/.test(t))) {
      return {
        frames: [{ line: 0, note: 'Each byte must be two hex digits, such as C3 or 41. Fix the bytes and try again.', rows: [{ label: 'bytes', cells: [] }, { label: 'characters', cells: [] }] }],
        result: null,
      };
    }
    const bs = toks.map((t) => parseInt(t, 16)), out = [], cps = [];
    const rows = (hlB, hlC) => [
      { label: 'bytes', cells: toks.map((t) => t.toUpperCase()), hl: hlB },
      { label: 'characters', cells: out.slice(), hl: hlC },
    ];
    frames.push({
      line: 0,
      note: bs.length ? 'Read the bytes from left to right. The first byte of each character says how many bytes it uses.' : 'There are no bytes, so there is no text.',
      rows: rows({}, {}),
    });
    let i = 0;
    while (i < bs.length) {
      const d = decodeAt(bs, i);
      const span = d ? d.len : 1;
      const hlB = {};
      for (let k = 0; k < i; k++) hlB[k] = 'done';
      for (let k = 0; k < span; k++) hlB[i + k] = d ? 'active' : 'miss';
      const seq = toks.slice(i, i + span).map((t) => t.toUpperCase()).join(' ');
      if (d) {
        cps.push(d.cp);
        out.push(String.fromCodePoint(d.cp));
        const note = d.len === 1
          ? `${seq} is below 0x80, so it is one character: ${cpHex(d.cp)}.`
          : `${seq} is one character: ${cpHex(d.cp)}. The lead byte announces ${d.len} bytes, every continuation byte starts with 10, and the value is not overlong, surrogate or above U+10FFFF.`;
        frames.push({ line: d.len, note, rows: rows(hlB, { [out.length - 1]: 'write' }) });
      } else {
        cps.push(REPL);
        out.push(String.fromCodePoint(REPL));
        frames.push({
          line: 5,
          note: `${seq} cannot start a valid character here (bad lead byte, missing or wrong continuation byte, overlong, surrogate or above U+10FFFF). It becomes U+FFFD and decoding moves on by one byte.`,
          rows: rows(hlB, { [out.length - 1]: 'miss' }),
        });
      }
      i += span;
    }
    frames.push({
      line: 6,
      note: `Done: ${cps.length} character${cps.length === 1 ? '' : 's'}.`,
      rows: rows({}, {}),
    });
    return { frames, result: { codePoints: cps.slice(), text: out.join('') } };
  }

  /* ---------- 1. array view: pointer arithmetic ---------- */
  A.add({
    id: 'pointer-arithmetic',
    name: 'Pointer arithmetic: a[i] is *(a + i)',
    domain: 'prog', skill: 'prog.pointers', view: 'array', family: 'Pointers and memory',
    summary: 'An array is a block of bytes with its elements placed one after another. If a[0] starts at address B and each element takes S bytes, then a[i] starts at B + i × S. So adding 1 to a pointer moves it by one whole element, not by one byte, and that is why a[i] and *(a + i) name the same thing. This walk moves a pointer from a[0] to a[index] and reads each element as it passes, least significant byte first.',
    complexity: [['Access with the formula', 'O(1)'], ['Walking the pointer to index', 'O(index)'], ['Address rule', 'B + i × S'], ['Byte order used here', 'little-endian']],
    code: [
      'p = base                    (p holds the address of a[0])',
      'for i from 0 to index:',
      '  read size bytes at p, least significant byte first',
      '  p = p + size              (one element on, which is size bytes, not 1)',
      'done: the last value read is a[index]',
    ],
    inputs: [
      { key: 'base', label: 'Base address (where a[0] starts)', type: 'int', default: '4096', lo: 0, hi: 65536 },
      { key: 'size', label: 'Element size in bytes', type: 'choice', default: '4', options: [['1', '1 byte (char)'], ['2', '2 bytes (short)'], ['4', '4 bytes (int)']] },
      { key: 'vals', label: 'Values a[0], a[1], …', type: 'numbers', default: '10 258 3 7', min: 0, max: 8, int: true, lo: 0, hi: 65535 },
      { key: 'index', label: 'Read a[index]', type: 'int', default: '2', lo: 0, hi: 7 },
    ],
    presets: [
      { label: 'Chars: one byte each', values: { base: '1000', size: '1', vals: '65 66 67 68', index: '2' } },
      { label: 'Index past the end', values: { size: '2', vals: '7 8', index: '5' } },
      { label: 'Value too big for 1 byte', values: { size: '1', vals: '65 300', index: '1' } },
    ],
    run({ base, size, vals, index }) {
      const S = Number(size), M = Math.pow(256, S), N = vals.length, frames = [];
      const bytes = [];
      vals.forEach((x) => {
        const v = ((x % M) + M) % M;
        for (let j = 0; j < S; j++) bytes.push(Math.floor(v / Math.pow(256, j)) % 256);
      });
      const elemBytes = (i) => bytes.slice(i * S, i * S + S);
      const elemVal = (i) => elemBytes(i).reduce((acc, b, j) => acc + b * Math.pow(256, j), 0);
      const plural = S > 1 ? 's' : '';
      const hlOf = (i, kind) => { const h = {}; for (let j = 0; j < S; j++) h[i * S + j] = kind; return h; };
      const scene = (off, hl, extra) => ({
        rows: [{ label: 'memory (byte offset from base)', cells: bytes.slice(), hl: hl || {}, ptr: { p: off } }],
        vars: Object.assign({ base, p: base + off }, extra || {}),
      });
      const walk = [];
      const last = Math.min(index, N - 1);
      frames.push(Object.assign({ line: 0, note: `a[0] starts at address ${base}. Each element takes ${S} byte${plural}, so a[i] starts at ${base} + i × ${S}.` }, scene(0, {})));
      for (let i = 0; i <= last; i++) {
        const addr = base + i * S;
        walk.push(addr);
        frames.push(Object.assign({ line: 1, note: `i = ${i}. p holds ${addr}, the address of a[${i}].` }, scene(i * S, {}, { i })));
        frames.push(Object.assign({
          line: 2,
          note: `Read ${S} byte${plural} at ${addr}: ${elemBytes(i).map(hexB).join(' ')}. Least significant byte first, they make ${elemVal(i)}.`,
        }, scene(i * S, hlOf(i, 'active'), { i, read: elemVal(i) })));
        frames.push(Object.assign({ line: 3, note: `Move p on by ${S} byte${plural}, one whole element, to ${addr + S}.` }, scene((i + 1) * S, hlOf(i, 'done'), { i })));
      }
      const inRange = index < N;
      const value = inRange ? elemVal(index) : null;
      const address = base + index * S;
      frames.push(Object.assign({
        line: 4,
        note: inRange ? `Done: a[${index}] is ${value}, at address ${address}.` : `index ${index} is past the last element, so there is no value to read.`,
      }, scene(inRange ? index * S : bytes.length, inRange ? hlOf(index, 'final') : {}, { address })));
      return { frames, result: { walk, address, value } };
    },
    gen(r) {
      return {
        base: Math.floor(r() * 4096),
        size: ['1', '2', '4'][Math.floor(r() * 3)],
        vals: H.ints(r, Math.floor(r() * 7), 0, 255),
        index: Math.floor(r() * 8),
      };
    },
    tests: [
      { input: { base: 4096, size: '4', vals: [10, 258, 3], index: 1 }, expect: { walk: [4096, 4100], address: 4100, value: 258 } },
      { input: { base: 0, size: '1', vals: [65, 66, 67], index: 0 }, expect: { walk: [0], address: 0, value: 65 } },
      { input: { base: 100, size: '2', vals: [7], index: 3 }, expect: { walk: [100], address: 106, value: null } },
      { input: { base: 0, size: '4', vals: [], index: 0 }, expect: { walk: [], address: 0, value: null } },
      { input: { base: 50, size: '1', vals: [300], index: 0 }, expect: { walk: [50], address: 50, value: 44 } },
    ],
  });

  /* ---------- 2. table view: use-after-free and double free ---------- */
  A.add({
    id: 'use-after-free',
    name: 'Use-after-free and double free detection',
    domain: 'prog', skill: 'prog.pointers', view: 'table', family: 'Pointers and memory',
    summary: 'Memory is handed out in blocks. malloc gives you a block and a pointer to it, and free gives the block back. Freeing does not erase the pointers that still hold its address, so they are left dangling. Reading or writing a block through a dangling pointer is a use-after-free, and freeing a block that is already free is a double free. This model keeps a table of blocks and pointers and reports each error at the step where it happens. Real programs often give no warning, so the bug can stay hidden for a long time.',
    complexity: [['Time per operation', 'O(1)'], ['Space', 'O(blocks + pointers)'], ['Detects', 'use-after-free, double free, unknown pointers, bad operations']],
    code: [
      'blocks = none; pointers = none',
      'for each operation, in order:',
      '  malloc p: a new live block; p points to it',
      '  copy p q: p takes the address q holds (the block is not copied)',
      '  free p: a freed block is a double free; otherwise mark it freed',
      '  read p or write p: a freed block is a use-after-free',
      'done: report the errors, the freed blocks and any blocks still live',
    ],
    inputs: [
      { key: 'ops', label: 'Operations, comma separated (malloc p, copy p q, free p, read p, write p)', type: 'text', default: 'malloc a, copy b a, write b, free a, read b, malloc c, copy d c, free c, free d, write b, free b', max: 160 },
    ],
    presets: [
      { label: 'Use after free', values: { ops: 'malloc a, write a, free a, read a' } },
      { label: 'Double free', values: { ops: 'malloc a, free a, free a' } },
      { label: 'Alias left dangling', values: { ops: 'malloc a, copy b a, free a, write b, free b' } },
    ],
    run({ ops }) {
      const parts = String(ops).split(',').map((s) => s.trim()).filter(Boolean);
      const blocks = [], ptr = Object.create(null), errors = [], freeOrder = [], frames = [];
      const RE = {
        malloc: /^malloc ([a-z][a-z0-9]*)$/,
        free: /^free ([a-z][a-z0-9]*)$/,
        rw: /^(read|write) ([a-z][a-z0-9]*)$/,
        copy: /^copy ([a-z][a-z0-9]*) ([a-z][a-z0-9]*)$/,
      };
      const show = (line, note, cur, err) => {
        const names = Object.keys(ptr);
        const rows = names.map((n) => [n, '#' + ptr[n], blocks[ptr[n] - 1].state]);
        const hl = {};
        names.forEach((n, r) => { if (blocks[ptr[n] - 1].state === 'freed') hl[r + ',2'] = 'removed'; });
        const r = cur == null ? -1 : names.indexOf(cur);
        if (r >= 0) { hl[r + ',0'] = 'active'; if (err) hl[r + ',2'] = 'miss'; }
        const blockRows = blocks.map((b) => ['#' + b.id, b.state, b.freedAt == null ? '—' : b.freedAt]);
        const bhl = {};
        blocks.forEach((b, i) => { bhl[i + ',1'] = b.state === 'freed' ? 'removed' : 'done'; });
        frames.push({
          line, note,
          cols: ['Pointer', 'Points to', 'Block state'], rows, hl,
          side: [{ label: 'Errors so far', items: errors.map((e) => `step ${e.step}: ${e.kind}`) }],
          also: [{ view: 'table', title: 'Blocks', cols: ['Block', 'State', 'Freed at step'], rows: blockRows, hl: bhl }],
        });
      };
      show(0, 'Nothing is allocated yet and no pointer is set.', null, null);
      parts.forEach((p, k) => {
        const step = k + 1;
        let m, cur = null, err = null;
        const fail = (kind) => { errors.push({ step, kind }); err = kind; };
        if ((m = RE.malloc.exec(p))) {
          blocks.push({ id: blocks.length + 1, state: 'live', freedAt: null });
          ptr[m[1]] = blocks.length;
          cur = m[1];
          show(2, `malloc gives a new block #${blocks.length}. ${cur} now points to it.`, cur, null);
        } else if ((m = RE.copy.exec(p))) {
          if (!(m[2] in ptr)) {
            fail('unknown-pointer');
            show(3, `${m[2]} was never set, so ${m[1]} cannot copy it.`, null, null);
          } else {
            ptr[m[1]] = ptr[m[2]];
            cur = m[1];
            show(3, `${m[1]} = ${m[2]}: both names now hold the address of block #${ptr[m[1]]}. Copying a pointer does not copy the block.`, cur, null);
          }
        } else if ((m = RE.free.exec(p))) {
          if (!(m[1] in ptr)) {
            fail('unknown-pointer');
            show(4, `${m[1]} was never set, so there is nothing to free.`, null, null);
          } else {
            cur = m[1];
            const b = blocks[ptr[cur] - 1];
            if (b.state === 'freed') {
              fail('double-free');
              show(4, `${cur} points to block #${b.id}, which is already freed. Freeing it again is a double free.`, cur, err);
            } else {
              b.state = 'freed';
              b.freedAt = step;
              freeOrder.push(b.id);
              show(4, `Free block #${b.id}. ${cur} still holds its address, so it is now a dangling pointer.`, cur, null);
            }
          }
        } else if ((m = RE.rw.exec(p))) {
          const verb = m[1];
          cur = m[2] in ptr ? m[2] : null;
          if (cur == null) {
            fail('unknown-pointer');
            show(5, `${m[2]} was never set, so there is no block to ${verb}.`, null, null);
          } else {
            const b = blocks[ptr[cur] - 1];
            if (b.state === 'freed') {
              fail('use-after-free');
              show(5, `${cur} points to freed block #${b.id}. ${verb === 'read' ? 'Reading' : 'Writing'} it is a use-after-free.`, cur, err);
            } else {
              show(5, `${verb === 'read' ? 'Read' : 'Write'} block #${b.id} through ${cur}. The block is live, so this is fine.`, cur, null);
            }
          }
        } else {
          fail('bad-operation');
          show(1, `"${p}" is not a known operation (malloc, copy, free, read, write), so it is ignored.`, null, null);
        }
      });
      const leaked = blocks.filter((b) => b.state === 'live').map((b) => b.id);
      show(6,
        `Done after ${parts.length} operation${parts.length === 1 ? '' : 's'}: ${errors.length} error${errors.length === 1 ? '' : 's'}. ` +
        (leaked.length ? `Still allocated: ${leaked.map((x) => '#' + x).join(', ')}.` : 'Nothing is left allocated.'),
        null, null);
      return { frames, result: { errors: errors.slice(), freeOrder: freeOrder.slice(), leaked } };
    },
    gen(r) {
      const names = ['a', 'b', 'c'], kinds = ['malloc', 'free', 'read', 'write', 'copy'];
      const n = Math.floor(r() * 8), out = [];
      for (let k = 0; k < n; k++) {
        const kind = kinds[Math.floor(r() * kinds.length)];
        const x = names[Math.floor(r() * 3)], y = names[Math.floor(r() * 3)];
        out.push(kind === 'copy' ? `copy ${x} ${y}` : `${kind} ${x}`);
      }
      return { ops: out.join(', ') };
    },
    tests: [
      { input: { ops: 'malloc a, copy b a, free a, read a, free b' }, expect: { errors: [{ step: 4, kind: 'use-after-free' }, { step: 5, kind: 'double-free' }], freeOrder: [1], leaked: [] } },
      { input: { ops: '' }, expect: { errors: [], freeOrder: [], leaked: [] } },
      { input: { ops: 'malloc x, free y, write x, malloc z' }, expect: { errors: [{ step: 2, kind: 'unknown-pointer' }], freeOrder: [], leaked: [1, 2] } },
      { input: { ops: 'malloc a, frobnicate a, free a' }, expect: { errors: [{ step: 2, kind: 'bad-operation' }], freeOrder: [1], leaked: [] } },
    ],
  });

  /* ---------- 3. array view: stack buffer overflow and bounded copy ---------- */
  A.add({
    id: 'buffer-overflow-bounds',
    name: 'Stack buffer overflow and bounded copy',
    domain: 'prog', skill: 'prog.pointers', view: 'array', family: 'Pointers and memory',
    summary: 'A function keeps a buffer of fixed size in its stack frame, next to saved values: the saved frame pointer and the return address, which says where to go when the function ends. An unbounded copy writes every input byte and the terminating NUL, and nothing checks the buffer size. Input longer than the buffer then overwrites those saved values. A bounded copy stops at the buffer size, so it may cut the input short and leave no NUL terminator, but it never writes outside the buffer. This lab puts the buffer first in the frame and the saved values after it; real compilers choose their own layouts.',
    complexity: [['Unbounded copy time', 'O(length of input)'], ['Bounded copy time', 'O(buffer size)'], ['Safety rule', 'a bounded copy never writes past the buffer']],
    code: [
      'frame = [buffer (size bytes), saved frame pointer (4), return address (4)]',
      'unbounded: for i from 0: buf[i] = src[i]; stop after the NUL',
      '  (nothing compares i with size, so i can pass the end of buf)',
      'bounded: for i from 0 while i < size and i <= length: buf[i] = src[i]',
      'done: bytes written past buf have overwritten saved values',
    ],
    inputs: [
      { key: 'size', label: 'Buffer size in bytes', type: 'int', default: '4', lo: 1, hi: 8 },
      { key: 'data', label: 'Input string (copied into the buffer)', type: 'text', default: 'ABCDEFGH', max: 16 },
    ],
    presets: [
      { label: 'Fits in the buffer', values: { size: '8', data: 'HELLO' } },
      { label: 'Exact fit, no room for NUL', values: { size: '4', data: 'ABCD' } },
      { label: 'Overwrites the return address', values: { size: '4', data: 'ABCDEFGHIJKL' } },
    ],
    run({ size, data }) {
      const B = size, len = data.length, NUL = '␀', frames = [];
      const ch = (i) => (i < len ? data[i] : NUL);
      const show = (c) => (c === NUL ? 'NUL (end of string)' : `"${c}"`);
      // Fresh frame: B empty buffer bytes, then the saved frame pointer (f1..f4) and the return address (r1..r4).
      // The unbounded row grows past the frame if the input is longer, so it may hold extra empty cells.
      const frameCells = () => {
        const c = [];
        for (let i = 0; i < B; i++) c.push(null);
        for (let k = 1; k <= 4; k++) c.push('f' + k);
        for (let k = 1; k <= 4; k++) c.push('r' + k);
        return c;
      };
      const unbLen = Math.max(B + 8, len + 1);
      const unb = frameCells();
      while (unb.length < unbLen) unb.push(null);
      const bnd = frameCells();
      const ptr = () => ({ buf: 0, saved: B, ret: B + 4 });
      const region = (i) => (i < B ? 'the buffer' : i < B + 4 ? 'the saved frame pointer' : i < B + 8 ? 'the return address' : 'memory above the frame');
      const uWrites = [], bWrites = [];
      const rows = (uh, bh) => [
        { label: 'unbounded copy (no size check)', cells: unb.slice(), hl: Object.assign({}, uh), ptr: ptr() },
        { label: 'bounded copy (stops at size)', cells: bnd.slice(), hl: Object.assign({}, bh), ptr: ptr() },
      ];
      frames.push({
        line: 0,
        note: `The frame holds a buffer of ${B} byte${B > 1 ? 's' : ''}, then the saved frame pointer (f1 to f4) and the return address (r1 to r4). Both copies start from the same input.`,
        rows: rows({}, {}),
        vars: { size: B, length: len },
      });
      for (let i = 0; i <= len; i++) {
        const c = ch(i);
        unb[i] = c;
        uWrites.push(i);
        const bh = {};
        if (i < B) {
          bnd[i] = c;
          bWrites.push(i);
          bh[i] = 'write';
        }
        const uh = {};
        uWrites.forEach((w) => { if (w >= B) uh[w] = 'miss'; });
        if (i < B) uh[i] = 'write';
        const note = i < B
          ? `Both copies write ${show(c)} at index ${i}.`
          : `Unbounded copy writes ${show(c)} at index ${i}, past the end of the buffer. That byte lands in ${region(i)}. The bounded copy has already stopped, so it writes nothing here.`;
        frames.push({ line: i < B ? 1 : 2, note, rows: rows(uh, bh), vars: { size: B, length: len } });
      }
      const over = uWrites.filter((w) => w >= B);
      const retHit = uWrites.some((w) => w >= B + 4 && w < B + 8);
      let note;
      if (retHit) note = 'The unbounded copy overwrote the return address, so returning from the function would jump to the wrong place. The bounded copy wrote only inside the buffer.';
      else if (over.length) note = `The unbounded copy overwrote ${over.length} saved byte${over.length === 1 ? '' : 's'} but not the return address. The bounded copy wrote only inside the buffer.`;
      else note = 'Both copies fit in the buffer.';
      if (len >= B) note += ` The bounded copy kept only the first ${B} character${B === 1 ? '' : 's'}, with no terminator.`;
      frames.push({ line: 4, note, rows: rows({}, {}), vars: { size: B, length: len } });
      return {
        frames,
        result: {
          unbounded: { writes: uWrites.slice(), overflow: over, returnAddressHit: retHit },
          bounded: { writes: bWrites.slice(), overflow: bWrites.filter((w) => w >= B), returnAddressHit: bWrites.some((w) => w >= B + 4 && w < B + 8) },
        },
      };
    },
    gen(r) {
      const size = 1 + Math.floor(r() * 6), L = 'ABCDEFGHIJKLMNOP', n = Math.floor(r() * 12);
      let data = '';
      for (let k = 0; k < n; k++) data += L[Math.floor(r() * L.length)];
      return { size, data };
    },
    tests: [
      { input: { size: 4, data: 'ABCDEFGH' }, expect: { unbounded: { writes: [0, 1, 2, 3, 4, 5, 6, 7, 8], overflow: [4, 5, 6, 7, 8], returnAddressHit: true }, bounded: { writes: [0, 1, 2, 3], overflow: [], returnAddressHit: false } } },
      { input: { size: 4, data: '' }, expect: { unbounded: { writes: [0], overflow: [], returnAddressHit: false }, bounded: { writes: [0], overflow: [], returnAddressHit: false } } },
      { input: { size: 4, data: 'ABCD' }, expect: { unbounded: { writes: [0, 1, 2, 3, 4], overflow: [4], returnAddressHit: false }, bounded: { writes: [0, 1, 2, 3], overflow: [], returnAddressHit: false } } },
      { input: { size: 1, data: 'A' }, expect: { unbounded: { writes: [0, 1], overflow: [1], returnAddressHit: false }, bounded: { writes: [0], overflow: [], returnAddressHit: false } } },
      { input: { size: 2, data: 'ABCDEFG' }, expect: { unbounded: { writes: [0, 1, 2, 3, 4, 5, 6, 7], overflow: [2, 3, 4, 5, 6, 7], returnAddressHit: true }, bounded: { writes: [0, 1], overflow: [], returnAddressHit: false } } },
    ],
  });

  /* ---------- 4. graph view: Cheney copying collector ---------- */
  A.add({
    id: 'copying-gc-cheney',
    name: 'Cheney semi-space copying collector',
    domain: 'prog', skill: 'prog.heap', view: 'graph', family: 'Garbage collection',
    summary: 'A copying collector splits memory into two equal halves, called semi-spaces. It copies only the objects that can still be reached from the roots (the names the program holds) out of the old half and into the new one. Everything left behind is garbage, and its space is reused at once. Cheney\'s method needs no separate stack: the new half itself is the queue. The scan pointer walks over the copies made so far, and the free pointer marks where the next copy goes.',
    complexity: [['Time', 'O(live objects + their pointers)'], ['Space', 'two semi-spaces of equal size'], ['Result', 'survivors end up packed together, in queue order']],
    code: [
      'to-space starts empty: free = 0 and scan = 0',
      'for each root r, in the order given:',
      '  forward(r): if r has no forwarding pointer, copy it to free and move free on',
      'while scan < free:',
      '  x = to-space[scan]; scan = scan + 1',
      '  for each pointer field of x (alphabetical order): forward(field), then rewrite the field',
      'done: objects that were never copied are garbage',
    ],
    inputs: [
      { key: 'edges', label: 'Pointers (A-B means object A points to object B)', type: 'edges', default: 'A-B, A-C, B-D, C-D, D-A, E-F', max: 30 },
      { key: 'roots', label: 'Roots (names the program holds, space separated)', type: 'text', default: 'A', max: 40 },
    ],
    presets: [
      { label: 'Cycle that is garbage', values: { edges: 'A-B, B-A, C-D, D-C', roots: 'A' } },
      { label: 'Shared child', values: { edges: 'R-X, R-Y, X-Z, Y-Z', roots: 'R' } },
      { label: 'Nothing reachable', values: { edges: 'P-Q', roots: '' } },
    ],
    run({ edges, roots }) {
      const rootList = String(roots).split(/[\s,]+/).filter(Boolean);
      const names = [...new Set([...edges.flatMap(([u, v]) => [u, v]), ...rootList])].sort();
      const kids = {};
      names.forEach((n) => { kids[n] = []; });
      edges.forEach(([u, v]) => { if (!kids[u].includes(v)) kids[u].push(v); });
      names.forEach((n) => kids[n].sort());
      const to = [], fwd = {}, scanned = new Set(), frames = [];
      let scan = 0;
      const forward = (o) => {
        if (fwd[o] == null) { fwd[o] = to.length; to.push(o); return true; }
        return false;
      };
      const state = (line, note, cur, edgeKey, final) => {
        const nh = {}, nl = {};
        names.forEach((n) => {
          if (fwd[n] != null) {
            nh[n] = scanned.has(n) ? 'visited' : 'frontier';
            nl[n] = '→' + fwd[n];
          } else if (final) {
            nh[n] = 'removed';
          }
        });
        if (cur != null) nh[cur] = 'active';
        const eh = {};
        if (edgeKey) eh[edgeKey] = 'path';
        frames.push({
          line, note,
          nodes: names.map((id) => ({ id })),
          edges: edges.map(([u, v]) => [u, v, 1]),
          directed: true,
          weighted: false,
          nodeHl: nh,
          edgeHl: eh,
          nodeLabel: nl,
          side: [{ label: 'To-space (address: object)', items: to.map((n, k) => `${k}: ${n}`) }],
          vars: { scan, free: to.length },
        });
      };
      state(0, 'To-space starts empty, so free and scan both point at address 0. Nothing is copied yet.', null, null, false);
      rootList.forEach((r) => {
        state(1, `Root ${r}: forward it.`, r, null, false);
        if (forward(r)) state(2, `${r} is not copied yet: copy it to address ${fwd[r]} and leave a forwarding pointer in its old copy.`, r, null, false);
        else state(2, `${r} already has a forwarding pointer to address ${fwd[r]}, so the root points there too.`, r, null, false);
      });
      while (scan < to.length) {
        state(3, `scan = ${scan} is behind free = ${to.length}, so there is copied work to scan.`, null, null, false);
        const x = to[scan];
        scan += 1;
        scanned.add(x);
        state(4, `Scan ${x}, the object at the scan pointer. Its pointers come next.`, x, null, false);
        kids[x].forEach((c) => {
          if (forward(c)) state(5, `${c} is not copied yet: copy it to address ${fwd[c]} and point ${x}'s field at the new copy.`, x, H.ek(x, c, true), false);
          else state(5, `${c} already has a forwarding pointer: point ${x}'s field at address ${fwd[c]}.`, x, H.ek(x, c, true), false);
        });
      }
      const garbage = names.filter((n) => fwd[n] == null);
      state(6,
        garbage.length
          ? `scan has caught up with free, so everything reachable is copied. Never copied, so garbage: ${garbage.join(', ')}.`
          : 'scan has caught up with free, and every object was reachable, so there is no garbage.',
        null, null, true);
      return { frames, result: { order: to.slice(), garbage } };
    },
    gen(r) {
      const L = 'ABCDEFGH', n = 1 + Math.floor(r() * 7), m = Math.floor(r() * 9), edges = [];
      for (let k = 0; k < m; k++) edges.push([L[Math.floor(r() * n)], L[Math.floor(r() * n)], 1]);
      const rc = Math.floor(r() * 3), picks = [];
      for (let k = 0; k < rc; k++) picks.push(L[Math.floor(r() * n)]);
      return { edges, roots: picks.join(' ') };
    },
    tests: [
      { input: { edges: [['A', 'B', 1], ['A', 'C', 1], ['B', 'D', 1], ['C', 'D', 1], ['D', 'A', 1], ['E', 'F', 1]], roots: 'A' }, expect: { order: ['A', 'B', 'C', 'D'], garbage: ['E', 'F'] } },
      { input: { edges: [['A', 'B', 1], ['A', 'C', 1], ['B', 'D', 1], ['C', 'D', 1], ['D', 'A', 1], ['E', 'F', 1]], roots: 'D' }, expect: { order: ['D', 'A', 'B', 'C'], garbage: ['E', 'F'] } },
      { input: { edges: [['A', 'B', 1]], roots: '' }, expect: { order: [], garbage: ['A', 'B'] } },
      { input: { edges: [['X', 'X', 1]], roots: 'X X Y' }, expect: { order: ['X', 'Y'], garbage: [] } },
      { input: { edges: [['A', 'B', 1], ['A', 'C', 1], ['B', 'D', 1], ['C', 'D', 1], ['D', 'A', 1], ['E', 'F', 1]], roots: 'C A' }, expect: { order: ['C', 'A', 'D', 'B'], garbage: ['E', 'F'] } },
    ],
  });

  /* ---------- 5. table view: short-circuit evaluation ---------- */
  A.add({
    id: 'short-circuit-eval',
    name: 'Short-circuit evaluation of AND and OR',
    domain: 'prog', skill: 'prog.control', view: 'table', family: 'Control flow',
    summary: 'For A && B, the left side A is evaluated first. If A is false, the answer is already false, so B is never evaluated. For A || B, a true A already gives the answer, so B is skipped. Programs use this to guard against errors, such as checking a pointer before reading through it, and to avoid needless work. A name ending in * stands for a call with a side effect, such as writing a log line, so skipping that operand also skips the effect.',
    complexity: [['Time', 'O(operands evaluated), at most all of them'], ['Space', 'O(depth of the expression)'], ['Precedence used', '! binds first, then &&, then ||; both operators go left to right']],
    code: [
      'evaluate left to right; && and || may stop early',
      'A && B: evaluate A first',
      '  if A is false: the result is false, and B is skipped',
      'A || B: evaluate A first',
      '  if A is true: the result is true, and B is skipped',
      'a name ending in * is a call: its side effect runs when it is evaluated',
      'done: the value of the whole expression',
    ],
    inputs: [
      { key: 'expr', label: 'Expression (names, &&, ||, !, parentheses; name* is a call)', type: 'text', default: 'ready && load* || cached && check* || fallback*', max: 80 },
      { key: 'vals', label: 'Values (name=true or name=false, separated by spaces)', type: 'text', default: 'ready=false load=true cached=true check=false fallback=true', max: 160 },
    ],
    presets: [
      { label: 'Guard stops the call', values: { expr: 'ready && check*', vals: 'ready=false check=true' } },
      { label: 'OR skips the fallback', values: { expr: 'cached || load*', vals: 'cached=true load=false' } },
      { label: 'Precedence: && binds tighter', values: { expr: 'a || a && b*', vals: 'a=true b=false' } },
    ],
    run({ expr, vals }) {
      const frames = [];
      const fail = (msg) => ({
        frames: [{ line: 0, note: `Cannot evaluate: ${msg}. Check the expression and the values.`, cols: ['Operand', 'Value', 'Status'], rows: [] }],
        result: null,
      });
      let parsed, val = Object.create(null);
      try {
        const toks = lexExpr(String(expr));
        if (!toks.length) throw new Error('the expression is empty');
        parsed = parseExpr(toks);
        String(vals).split(/[\s,]+/).filter(Boolean).forEach((tok) => {
          const m = /^([A-Za-z_][A-Za-z0-9_]*)=(true|false)$/.exec(tok);
          if (!m) throw new Error(`"${tok}" should look like name=true or name=false`);
          val[m[1]] = m[2] === 'true';
        });
        parsed.leaves.forEach((lf) => {
          if (!(lf.name in val)) throw new Error(`no value is given for ${lf.name}`);
        });
      } catch (e) {
        return fail(e.message);
      }
      const { root, leaves } = parsed;
      const n = leaves.length, status = new Array(n).fill('not yet'), shown = new Array(n).fill('—');
      const evaluated = [];
      const label = (lf) => lf.name + (lf.star ? '*' : '');
      const snap = (line, note, cur, kind) => {
        const rows = leaves.map((lf, i) => [label(lf), shown[i], status[i]]);
        const hl = {};
        leaves.forEach((lf, i) => {
          if (status[i] === 'skipped') hl[i + ',2'] = 'removed';
          else if (status[i] === 'side effect ran') hl[i + ',2'] = 'pivot';
          else if (status[i] === 'evaluated') hl[i + ',2'] = 'done';
        });
        if (cur != null) hl[cur + ',2'] = kind;
        frames.push({
          line, note,
          cols: ['Operand', 'Value', 'Status'], rows,
          rowLabels: leaves.map((_, i) => String(i + 1)), corner: '#', hl,
        });
      };
      const skipRight = (node) => {
        const stack = [node];
        while (stack.length) {
          const x = stack.pop();
          if (x.op === 'leaf') status[x.idx] = 'skipped';
          else if (x.op === '!') stack.push(x.child);
          else stack.push(x.left, x.right);
        }
      };
      const ev = (node) => {
        if (node.op === 'leaf') {
          const v = val[node.name];
          shown[node.idx] = v ? 'true' : 'false';
          status[node.idx] = node.star ? 'side effect ran' : 'evaluated';
          evaluated.push(label(node));
          const txt = node.star
            ? `${label(node)} is a call: its side effect runs now, and it returns ${shown[node.idx]}.`
            : `Read ${label(node)} = ${shown[node.idx]}.`;
          snap(node.star ? 5 : 0, txt, node.idx, node.star ? 'pivot' : 'active');
          return v;
        }
        if (node.op === '!') return !ev(node.child);
        if (node.op === '&&') {
          const l = ev(node.left);
          if (!l) {
            skipRight(node.right);
            snap(2, 'The left side is false, so the && is already false. The right side is skipped and never runs.', null, null);
            return false;
          }
          const r = ev(node.right);
          snap(1, `true && ${r} is ${r}.`, null, null);
          return r;
        }
        const l = ev(node.left);
        if (l) {
          skipRight(node.right);
          snap(4, 'The left side is true, so the || is already true. The right side is skipped and never runs.', null, null);
          return true;
        }
        const r = ev(node.right);
        snap(3, `false || ${r} is ${r}.`, null, null);
        return r;
      };
      snap(0, 'Read the values. Evaluate left to right; && and || may stop early.', null, null);
      const value = ev(root);
      const skippedNames = leaves.filter((lf) => status[lf.idx] === 'skipped').map(label);
      snap(6, `The whole expression is ${value}. Evaluated: ${evaluated.join(', ') || 'nothing'}. Skipped: ${skippedNames.join(', ') || 'nothing'}.`, null, null);
      return { frames, result: { value, evaluated: evaluated.slice(), skipped: skippedNames } };
    },
    gen(r) {
      const names = ['a', 'b', 'c'], k = 2 + Math.floor(r() * 3), parts = [], used = {};
      for (let i = 0; i < k; i++) {
        const nm = names[Math.floor(r() * 3)];
        used[nm] = r() < 0.5;
        const star = r() < 0.4 ? '*' : '';
        parts.push((r() < 0.2 ? '!' : '') + nm + star);
        if (i < k - 1) parts.push(r() < 0.5 ? '&&' : '||');
      }
      const valText = Object.keys(used).map((nm) => `${nm}=${used[nm]}`).join(' ');
      return { expr: parts.join(' '), vals: valText };
    },
    tests: [
      { input: { expr: 'a && b* || c*', vals: 'a=false b=true c=true' }, expect: { value: true, evaluated: ['a', 'c*'], skipped: ['b*'] } },
      { input: { expr: 'a || b*', vals: 'a=true b=false' }, expect: { value: true, evaluated: ['a'], skipped: ['b*'] } },
      { input: { expr: 'x*', vals: 'x=false' }, expect: { value: false, evaluated: ['x*'], skipped: [] } },
      { input: { expr: 'a && !b*', vals: 'a=true b=true' }, expect: { value: false, evaluated: ['a', 'b*'], skipped: [] } },
      { input: { expr: 'a || a && b*', vals: 'a=true b=false' }, expect: { value: true, evaluated: ['a'], skipped: ['a', 'b*'] } },
      { input: { expr: '(a && b', vals: 'a=true b=true' }, expect: null },
      { input: { expr: 'a || b', vals: 'a=true' }, expect: null },
    ],
  });

  /* ---------- 6. table view: exception unwinding with try and finally ---------- */
  A.add({
    id: 'exception-unwind',
    name: 'Exception unwinding with try and finally',
    domain: 'prog', skill: 'prog.control', view: 'table', family: 'Control flow',
    summary: 'When an exception is thrown, normal flow stops. The program leaves each open call, so the rest of that call is skipped, until it reaches a try block. Then control jumps to the finally part of that try, which always runs, and the exception keeps travelling outward when the finally part ends. If nothing catches it, the program stops. This model runs a small script of call, end, try, finally, endtry, throw and print statements and shows which statements ran and which were skipped. It has no catch statement, so an exception that reaches the top stops the program.',
    complexity: [['Time', 'O(statements), each run or skipped once'], ['Space', 'O(depth of nested calls and try blocks)'], ['Script rules', 'every call needs an end, every try needs a finally and an endtry']],
    code: [
      'run each statement from top to bottom',
      '  call f: push f.  end: pop f (a normal return)',
      '  try: push a try block.  finally: its finally part starts here',
      '  throw E: normal flow stops and unwinding starts',
      '  unwinding: pop calls and jump to the finally of the nearest try',
      '  endtry: close the try; a pending exception keeps unwinding',
      'done: report the trace, the output and any uncaught exception',
    ],
    inputs: [
      { key: 'script', label: 'Script (statements separated by ;: call f, end, try, finally, endtry, throw E, print text)', type: 'text', default: 'call main; try; call open; throw IOError; end; finally; print close file; endtry; end', max: 200 },
    ],
    presets: [
      { label: 'No exception', values: { script: 'try; print work; finally; print cleanup; endtry' } },
      { label: 'Nested try', values: { script: 'try; try; throw E; finally; print inner; endtry; finally; print outer; endtry' } },
      { label: 'Throw inside finally', values: { script: 'try; throw A; finally; throw B; endtry' } },
    ],
    run({ script }) {
      const frames = [];
      let P;
      try {
        P = parseScript(script);
      } catch (e) {
        return {
          frames: [{ line: 0, note: `Cannot run this script: ${e.message}.`, cols: ['Statement', 'Status'], rows: [] }],
          result: null,
        };
      }
      const { texts, S, finOf } = P;
      const n = S.length;
      const status = new Array(n).fill('not yet');
      const st = [], output = [], trace = [];
      let exc = null, uncaught = null, pc = 0;
      const snap = (line, note, cur, kind) => {
        const rows = texts.map((t, i) => [t, status[i]]);
        const hl = {};
        status.forEach((s, i) => {
          if (s === 'ran') hl[i + ',1'] = 'done';
          else if (s === 'skipped') hl[i + ',1'] = 'removed';
          else if (s === 'threw') hl[i + ',1'] = 'miss';
        });
        if (cur != null) hl[cur + ',1'] = kind;
        const items = st.slice().reverse().map((f) => (f.kw === 'call'
          ? `call ${f.name}`
          : `try (${f.phase === 'body' ? 'body' : 'finally'}${f.pending ? ', holding ' + f.pending : ''})`));
        frames.push({
          line, note,
          cols: ['Statement', 'Status'], rows,
          rowLabels: texts.map((_, i) => String(i)), corner: '#', hl,
          side: [
            { label: 'Open calls and try blocks (innermost first)', items },
            { label: 'Output', items: output.slice() },
          ],
          vars: { 'exception in flight': exc == null ? 'none' : exc },
        });
      };
      const skipTo = (target) => {
        for (let k = pc; k < target; k++) if (status[k] === 'not yet') status[k] = 'skipped';
      };
      snap(0, 'Run the statements from top to bottom. Keep a stack of open calls and try blocks.', null, null);
      for (;;) {
        if (exc != null) {
          if (st.length && st[st.length - 1].kw === 'call') {
            const f = st.pop();
            snap(4, `${exc} is in flight, so call ${f.name} is left early and its remaining statements are skipped.`, null, null);
            continue;
          }
          if (!st.length) {
            skipTo(n);
            uncaught = exc;
            break;
          }
          const top = st[st.length - 1];
          if (top.phase === 'finally') {
            st.pop();
            snap(4, `This try was already running its finally part when ${exc} was thrown, so the try is left and ${exc} keeps unwinding.`, null, null);
            continue;
          }
          const fin = finOf[top.i];
          skipTo(fin);
          pc = fin;
          top.phase = 'finally';
          top.pending = exc;
          snap(4, `Jump forward to the finally part of this try. Statements in between are skipped, and ${exc} is held until the finally part ends.`, null, null);
          exc = null;
          continue;
        }
        if (pc >= n) break;
        const s = S[pc];
        if (s.kw === 'call') {
          st.push({ kw: 'call', name: s.name, i: pc });
          status[pc] = 'ran'; trace.push(pc);
          snap(1, `Call ${s.name}: push it on the stack of open calls.`, pc, 'active');
        } else if (s.kw === 'end') {
          st.pop();
          status[pc] = 'ran'; trace.push(pc);
          snap(1, 'End of a call: pop it. This is a normal return.', pc, 'active');
        } else if (s.kw === 'try') {
          st.push({ kw: 'try', i: pc, phase: 'body', pending: null });
          status[pc] = 'ran'; trace.push(pc);
          snap(2, 'Enter a try block. Its body runs first.', pc, 'active');
        } else if (s.kw === 'finally') {
          st[st.length - 1].phase = 'finally';
          status[pc] = 'ran'; trace.push(pc);
          snap(2, 'The finally part runs now.', pc, 'active');
        } else if (s.kw === 'print') {
          output.push(s.text);
          status[pc] = 'ran'; trace.push(pc);
          snap(0, `Print "${s.text}".`, pc, 'active');
        } else if (s.kw === 'throw') {
          status[pc] = 'threw'; trace.push(pc);
          exc = s.name;
          snap(3, `Throw ${s.name}: normal flow stops here and unwinding starts.`, pc, 'miss');
        } else if (s.kw === 'endtry') {
          const t = st.pop();
          status[pc] = 'ran'; trace.push(pc);
          if (t.pending != null) {
            exc = t.pending;
            snap(5, `End of try: ${t.pending} is still pending, so it keeps unwinding from here.`, pc, 'active');
          } else {
            snap(5, 'End of try: no exception is pending, so the program carries on.', pc, 'active');
          }
        }
        pc += 1;
      }
      snap(6,
        uncaught != null
          ? `${uncaught} reaches the top of the program with nothing to catch it, so the program stops.`
          : 'The program finished normally.',
        null, null);
      return { frames, result: { trace: trace.slice(), output: output.slice(), uncaught } };
    },
    gen(r) {
      const f = ['main', 'open', 'read', 'load'][Math.floor(r() * 4)];
      const e = ['IOError', 'KeyError'][Math.floor(r() * 2)];
      const p = ['close file', 'cleanup', 'log done'][Math.floor(r() * 3)];
      const shape = Math.floor(r() * 4);
      const shapes = [
        `call ${f}; try; call ${f}; throw ${e}; end; finally; print ${p}; endtry; end`,
        `try; print ${p}; finally; print ${p}; endtry`,
        `try; try; throw ${e}; finally; print ${p}; endtry; finally; print ${p}; endtry`,
        `call ${f}; print ${p}; end`,
      ];
      return { script: shapes[shape] };
    },
    tests: [
      { input: { script: 'call main; try; call open; throw IOError; end; finally; print close file; endtry; end' }, expect: { trace: [0, 1, 2, 3, 5, 6, 7], output: ['close file'], uncaught: 'IOError' } },
      { input: { script: 'try; print work; finally; print cleanup; endtry' }, expect: { trace: [0, 1, 2, 3, 4], output: ['work', 'cleanup'], uncaught: null } },
      { input: { script: 'try; try; throw E; finally; print inner; endtry; finally; print outer; endtry' }, expect: { trace: [0, 1, 2, 3, 4, 5, 6, 7, 8], output: ['inner', 'outer'], uncaught: 'E' } },
      { input: { script: 'try; throw A; finally; throw B; endtry' }, expect: { trace: [0, 1, 2, 3], output: [], uncaught: 'B' } },
      { input: { script: '' }, expect: { trace: [], output: [], uncaught: null } },
      { input: { script: 'call f; end; end' }, expect: null },
    ],
  });

  /* ---------- 7. array view: UTF-8 encoding and decoding ---------- */
  A.add({
    id: 'utf8-encoding',
    name: 'UTF-8 encoding and decoding',
    domain: 'prog', skill: 'prog.types', view: 'array', family: 'Text encoding',
    summary: 'UTF-8 stores each Unicode code point as one to four bytes. Code points below 0x80 take one byte, and the lead byte of a longer character says how many bytes follow: 110 for two, 1110 for three and 11110 for four. Every byte after the lead starts with 10. Decoding reads the lead byte, checks the continuation bytes and rejects overlong forms, surrogates and values above U+10FFFF, replacing each bad byte with U+FFFD. This lab moves on one byte after each bad byte, so a cut-off sequence such as E2 82 gives two U+FFFD characters; many real decoders give one for the whole cut-off sequence. Encode the text below to see each byte and its bits.',
    complexity: [['Time', 'O(number of bytes)'], ['Space', 'O(1) beyond the output'], ['Size', '1 to 4 bytes per code point']],
    code: [
      'for each code point (encode) or byte position (decode), left to right:',
      '  one byte below 0x80: the byte is the character',
      '  110xxxxx, 1110xxxx or 11110xxx starts a 2, 3 or 4 byte character',
      '  check continuation bytes (10xxxxxx), the minimum for the length, and the range',
      '  surrogates (D800 to DFFF) and bad bytes become U+FFFD (decode moves on one byte)',
      'done: the bytes and the characters they make',
      'lines 2 to 4 are for encoding and for decoding a valid sequence',
    ],
    inputs: [
      { key: 'mode', label: 'Direction', type: 'choice', default: 'encode', options: [['encode', 'Encode text to UTF-8 bytes'], ['decode', 'Decode UTF-8 bytes to text']] },
      { key: 'text', label: 'Text to encode', type: 'text', default: 'Aé€\u{1D11E}', max: 24 },
      { key: 'bytes', label: 'Bytes to decode (hex, space separated)', type: 'text', default: '41 C3 A9 E2 82 AC', max: 48 },
    ],
    presets: [
      { label: 'Euro sign', values: { mode: 'encode', text: '€' } },
      { label: 'Bad bytes, decoded safely', values: { mode: 'decode', bytes: 'C3 28 E2 82' } },
      { label: 'Surrogate sent as bytes', values: { mode: 'decode', bytes: 'ED A0 80' } },
    ],
    run({ mode, text, bytes }) {
      if (mode === 'encode') return encodeRun(String(text));
      return decodeRun(String(bytes));
    },
    gen(r) {
      const cps = [0x41, 0x7A, 0xE9, 0x3B1, 0x4E2D, 0x20AC, 0x1D11E];
      const n = Math.floor(r() * 6);
      let text = '';
      for (let k = 0; k < n; k++) text += String.fromCodePoint(cps[Math.floor(r() * cps.length)]);
      const pool = [0x41, 0x7F, 0xC0, 0xC3, 0xA9, 0xE2, 0x82, 0xAC, 0xF0, 0x9D, 0x80, 0xBF, 0xED, 0xA0, 0xFF];
      const m = Math.floor(r() * 7), hex = [];
      for (let k = 0; k < m; k++) hex.push(hexB(pool[Math.floor(r() * pool.length)]));
      return { mode: r() < 0.5 ? 'encode' : 'decode', text, bytes: hex.join(' ') };
    },
    tests: [
      { input: { mode: 'encode', text: '€', bytes: '' }, expect: { bytes: ['E2', '82', 'AC'], roundTrip: '€' } },
      { input: { mode: 'encode', text: '', bytes: '' }, expect: { bytes: [], roundTrip: '' } },
      { input: { mode: 'encode', text: '\u{1D11E}', bytes: '' }, expect: { bytes: ['F0', '9D', '84', '9E'], roundTrip: '\u{1D11E}' } },
      { input: { mode: 'decode', text: '', bytes: 'E2 82 AC' }, expect: { codePoints: [8364], text: '€' } },
      { input: { mode: 'decode', text: '', bytes: 'C0 80 41' }, expect: { codePoints: [65533, 65533, 65], text: '��A' } },
      { input: { mode: 'decode', text: '', bytes: 'ED A0 80' }, expect: { codePoints: [65533, 65533, 65533], text: '���' } },
      { input: { mode: 'decode', text: '', bytes: 'E2 82' }, expect: { codePoints: [65533, 65533], text: '��' } },
      { input: { mode: 'decode', text: '', bytes: '' }, expect: { codePoints: [], text: '' } },
    ],
  });

  /* ---------- 8. array view: map, filter and reduce ---------- */
  A.add({
    id: 'map-filter-reduce',
    name: 'Map, filter and reduce',
    domain: 'prog', skill: 'prog.paradigms', view: 'array', family: 'Higher-order functions',
    summary: 'Map applies one function to every item and keeps one output per input. Filter keeps only the items that pass a test, in their original order. Reduce folds a list into a single value by combining the items one at a time, starting from a starting value; here that is addition from 0. Chaining the three describes a job on a list as a pipeline: each step returns new data and leaves its input alone.',
    complexity: [['Time', 'O(n) for each of the three steps'], ['Space', 'O(n) for the intermediate lists'], ['Order', 'filter and reduce keep the input order']],
    code: [
      'mapped = [f(x) for x in input]             (map: one output per input)',
      'kept = [y for y in mapped if y > above]    (filter: keep some, in order)',
      'total = 0; for y in kept: total = total + y   (reduce: fold to one value)',
      'done: total is the reduced value',
    ],
    inputs: [
      { key: 'arr', label: 'Input numbers', type: 'numbers', default: '2 3 4 5 6', min: 0, max: 8, int: true, lo: -9, hi: 9 },
      { key: 'fn', label: 'Map function f', type: 'choice', default: 'square', options: [['square', 'square: x × x'], ['double', 'double: x + x'], ['negate', 'negate: 0 − x']] },
      { key: 'above', label: 'Keep values above', type: 'int', default: '10', lo: -50, hi: 50 },
    ],
    presets: [
      { label: 'Negate, then keep positives', values: { arr: '-3 0 2', fn: 'negate', above: '0' } },
      { label: 'Nothing passes the filter', values: { arr: '1 2', fn: 'double', above: '50' } },
    ],
    run({ arr, fn, above }) {
      const f = fn === 'double' ? (x) => x + x : fn === 'negate' ? (x) => 0 - x : (x) => x * x;
      const fnText = fn === 'double' ? 'x + x' : fn === 'negate' ? '0 − x' : 'x × x';
      const frames = [], mapped = [], kept = [], running = [];
      let total = 0;
      const rows = (hlIn, hlMap, hlKept, hlRun) => [
        { label: 'input', cells: arr.slice(), hl: hlIn },
        { label: `mapped (${fnText})`, cells: mapped.slice(), hl: hlMap },
        { label: `kept (above ${above})`, cells: kept.slice(), hl: hlKept },
        { label: 'running total', cells: running.slice(), hl: hlRun },
      ];
      frames.push({
        line: -1,
        note: arr.length
          ? 'Three steps: map every input, filter the results, then reduce the kept values to one total. The total starts at 0.'
          : 'The input is empty, so every step has nothing to do and the total is 0.',
        rows: rows({}, {}, {}, {}),
      });
      arr.forEach((x, i) => {
        mapped.push(f(x));
        frames.push({ line: 0, note: `${fnText} with x = ${x} gives ${mapped[i]}.`, rows: rows({ [i]: 'active' }, { [i]: 'write' }, {}, {}) });
      });
      mapped.forEach((y, j) => {
        const keep = y > above;
        if (keep) kept.push(y);
        frames.push({
          line: 1,
          note: keep ? `${y} is above ${above}, so keep it.` : `${y} is not above ${above}, so drop it.`,
          rows: rows({}, { [j]: keep ? 'done' : 'removed' }, keep ? { [kept.length - 1]: 'write' } : {}, {}),
        });
      });
      kept.forEach((y, k) => {
        const before = total;
        total += y;
        running.push(total);
        frames.push({ line: 2, note: `Add ${y} to the total: ${before} + ${y} = ${total}.`, rows: rows({}, {}, { [k]: 'active' }, { [k]: 'write' }) });
      });
      frames.push({ line: 3, note: `Done: the reduced value is ${total}.`, rows: rows({}, {}, {}, {}) });
      return { frames, result: { mapped: mapped.slice(), kept: kept.slice(), total, running: running.slice() } };
    },
    gen(r) {
      return {
        arr: H.ints(r, Math.floor(r() * 7), -9, 9),
        fn: ['square', 'double', 'negate'][Math.floor(r() * 3)],
        above: -5 + Math.floor(r() * 11),
      };
    },
    tests: [
      { input: { arr: [1, 2, 3, 4, 5], fn: 'square', above: 10 }, expect: { mapped: [1, 4, 9, 16, 25], kept: [16, 25], total: 41, running: [16, 41] } },
      { input: { arr: [], fn: 'double', above: 0 }, expect: { mapped: [], kept: [], total: 0, running: [] } },
      { input: { arr: [-3, 0, 2], fn: 'negate', above: 0 }, expect: { mapped: [3, 0, -2], kept: [3], total: 3, running: [3] } },
      { input: { arr: [5], fn: 'double', above: 10 }, expect: { mapped: [10], kept: [], total: 0, running: [] } },
    ],
  });

  /* ---------- 9. table view: closure capture and late binding ---------- */
  A.add({
    id: 'closure-capture',
    name: 'Closure capture and late binding',
    domain: 'prog', skill: 'prog.paradigms', view: 'table', family: 'Closures and functions',
    summary: 'A closure is a function that remembers variables from the place where it was made. If it links to a shared variable, it reads that variable when it is called, which is late binding. If it copies the value when it is made, it keeps that value for good. In a loop that reuses one counter, a closure that links to the counter sees the counter\'s final value, while a closure that captured a copy each pass keeps the value from its own pass. This lab models a while loop with one shared variable, as a JavaScript var does. A JavaScript let in a for loop gives each pass its own variable, so there the late closures keep their own values. A Python for loop also shares one variable, but it stops at count − 1, so its late closures see count − 1.',
    complexity: [['Creating a closure', 'O(1)'], ['Calling a closure', 'O(1)'], ['Memory', 'one shared variable, plus one copy per by-value closure']],
    code: [
      'one shared variable i; closures = []',
      'for i = 0 while i < count, i = i + 1:',
      '  closures.push(late: reads the shared i; by value: a copy of i now)',
      'after the loop, i equals count',
      'call each closure, in the order it was made:',
      '  a late closure reads the shared i, which is now count',
      '  a by-value closure returns the copy it kept',
      'done: compare the two sets of results',
    ],
    inputs: [
      { key: 'count', label: 'Loop count', type: 'int', default: '3', lo: 0, hi: 6 },
    ],
    presets: [
      { label: 'Classic loop', values: { count: '3' } },
      { label: 'One closure', values: { count: '1' } },
      { label: 'No closures', values: { count: '0' } },
    ],
    run({ count }) {
      const frames = [], closures = [];
      let i = 0;
      const snap = (line, note, hl, vars) => {
        const rows = closures.map((c, k) => [
          'f' + k,
          c.captured,
          'shared i',
          c.res1 == null ? '—' : c.res1,
          c.res2 == null ? '—' : c.res2,
        ]);
        frames.push({
          line, note,
          cols: ['Closure', 'Captured by value', 'Late: reads shared i', 'Called: by value', 'Called: late'],
          rows, hl: hl || {}, vars: vars || { i },
        });
      };
      snap(0, 'Make one shared variable i and an empty list of closures.', {});
      for (i = 0; i < count; i++) {
        snap(1, `i = ${i} is less than ${count}, so run the loop body.`, {});
        closures.push({ captured: i, res1: null, res2: null });
        const k = closures.length - 1;
        snap(2, `Make closure f${k}. It keeps a copy of i (${i}) and a link to the shared i.`, { [k + ',0']: 'active' });
      }
      snap(1, `i = ${i} is not less than ${count}, so the loop ends and the shared i is ${i}.`, {});
      closures.forEach((c, k) => {
        c.res2 = i;
        snap(5, `f${k} is a late closure. It reads the shared i, which is now ${i}, so it returns ${c.res2}.`, { [k + ',4']: 'pivot' });
        c.res1 = c.captured;
        snap(6, `f${k} is a by-value closure. It returns the copy it kept, ${c.res1}.`, { [k + ',3']: 'done' });
      });
      snap(7,
        closures.length
          ? `Late closures all return ${i}. By-value closures return ${closures.map((c) => c.captured).join(', ')}.`
          : 'There are no closures, so there is nothing to compare.',
        {});
      return { frames, result: { byValue: closures.map((c) => c.res1), late: closures.map((c) => c.res2) } };
    },
    gen(r) {
      return { count: Math.floor(r() * 6) };
    },
    tests: [
      { input: { count: 3 }, expect: { byValue: [0, 1, 2], late: [3, 3, 3] } },
      { input: { count: 0 }, expect: { byValue: [], late: [] } },
      { input: { count: 1 }, expect: { byValue: [0], late: [1] } },
      { input: { count: 5 }, expect: { byValue: [0, 1, 2, 3, 4], late: [5, 5, 5, 5, 5] } },
    ],
  });
})();

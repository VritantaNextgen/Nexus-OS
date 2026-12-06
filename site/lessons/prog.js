/* NEXUS-CS "How it works" lessons: Programming domain (prog.*). One NX.register per skill node. */
(function () {
  'use strict';
  /* ---------- shared local helpers (no globals) ---------- */
  const hx = (v, n = 2) => (v >>> 0).toString(16).toUpperCase().padStart(n, '0');
  const by4 = (v) => { const x = v | 0; return [x & 255, (x >>> 8) & 255, (x >>> 16) & 255, (x >>> 24) & 255]; };
  const mono = (x, y, t, o = {}) => NX.label(x, y, t, Object.assign({ font: 'm', size: 14, anchor: 'start', halo: false, weight: 500 }, o));
  const isHex = (c) => typeof c === 'string' && c[0] === '#';
  /** A paper chip with centred (monospace by default) text. */
  const chip = (x, y, w, h, t, fill, o = {}) => {
    const sz = o.size || 15;
    return NX.sheet(x, y, w, h, { fill, stroke: o.stroke || (isHex(fill) ? null : 'var(--line)'), dash: o.dash, r: o.r ?? 6, shadow: o.shadow, op: o.op, sw: o.sw }) +
      NX.label(x + w / 2, y + h / 2 + sz * 0.36, t, { font: o.font || 'm', size: sz, weight: o.weight || 700, fill: o.ink || (isHex(fill) ? NX.onCol(fill) : 'var(--ink)'), halo: false });
  };
  /** Code card. lines: strings or {t, hl:true|'bad', n (line number), dim}. Returns {s, h}. */
  const card = (x, y, w, lines, col, o = {}) => {
    const sz = o.size || 14, lh = Math.round(sz * 1.6), h = lines.length * lh + 14, gut = lines.some((l) => l && l.n != null) ? 30 : 12;
    let s = NX.sheet(x, y, w, h, { fill: 'var(--sheet)', stroke: 'var(--line)', r: 8 });
    lines.forEach((L, i) => {
      const l = typeof L === 'string' ? { t: L } : L, yy = y + 7 + i * lh, by = yy + lh / 2 + sz * 0.36;
      if (l.hl) s += `<rect x="${x + 5}" y="${yy}" width="${w - 10}" height="${lh}" rx="4" fill="${l.hl === 'bad' ? 'var(--red)' : col}" opacity="${l.hl === 'bad' ? 0.16 : 0.3}"/>`;
      if (l.n != null) s += mono(x + 10, by, String(l.n), { size: 13, fill: 'var(--mute)' });
      s += mono(x + gut, by, l.t.replace(/ /g, '\u00a0'), { size: sz, weight: l.hl ? 700 : 500, fill: l.hl === 'bad' ? 'var(--red)' : l.dim ? 'var(--mute)' : 'var(--ink)' });
    });
    return { s, h };
  };
  /** Point at t on the same quadratic curve NX.arrow draws. */
  const qp = (x1, y1, x2, y2, bend, t) => { const dx = x2 - x1, dy = y2 - y1, L = Math.hypot(dx, dy) || 1, cx = (x1 + x2) / 2 - (dy / L) * bend, cy = (y1 + y2) / 2 + (dx / L) * bend, u = 1 - t; return [u * u * x1 + 2 * u * t * cx + t * t * x2, u * u * y1 + 2 * u * t * cy + t * t * y2]; };
  /** A row of chips joined by arrows, wrapping at maxX. items: {t, fill, ink, stroke}. */
  const chain = (x0, y, maxX, items, o = {}) => {
    const h = o.h || 34, sz = o.size || 15, gap = o.gap || 30; let x = x0, s = '', yy = y;
    items.forEach((it, i) => {
      const w = Math.max(40, it.t.length * sz * 0.6 + 22);
      if (i && x + gap + w > maxX) { x = x0; yy += h + 16; } else if (i) { s += NX.arrow(x + 4, yy + h / 2, x + gap - 4, yy + h / 2, { color: 'var(--mute)', width: 2, head: 8 }); x += gap; }
      s += chip(x, yy, w, h, it.t, it.fill || 'var(--sheet)', { size: sz, ink: it.ink, stroke: it.stroke, dash: it.dash, shadow: it.shadow });
      x += w;
    });
    return { s, h: yy - y + h };
  };
  const LM = { anchor: 'start', size: 14, fill: 'var(--mute)' }, LS = (o) => Object.assign({}, LM, o);
  const plural = (n, w) => `${n} ${w}${n === 1 ? '' : /s$/.test(w) ? 'es' : 's'}`;

  /* =====================================================================
     prog.types: memory as a street of byte-boxes, types as reading glasses
     ===================================================================== */
  NX.register({
    id: 'prog.types',
    title: 'How a type turns raw bits into a value',
    hook: 'Memory is a long street of numbered byte-boxes. A variable is a name painted over some of them, and its type is the pair of glasses you read their bits through.',
    steps: [
      { t: 'Memory is a street of byte-boxes', x: 'Each box holds exactly 8 bits, one byte, and has a number: its address. A box nobody has written yet still holds whatever bits were left in it.' },
      { t: 'A variable names a box', x: 'uint8_t c = 65 claims one box and writes the bits for 65 into it. The name c is the compiler\'s label for address 0x1000; only the bits are stored.' },
      { t: 'The type is the reading glasses', x: 'The same 8 bits mean different things through different types. Unsigned, the top bit is worth 128; signed (two\'s complement), it is worth -128; as a char, the number is looked up as a letter.' },
      { t: 'Bigger types take more boxes', x: 'int32_t n takes 4 boxes, lowest byte at the lowest address (little-endian, as on most CPUs). It usually starts at an address divisible by 4, so 3 boxes are skipped as padding. Plain int is often 4 bytes, but C only promises at least 16 bits.' },
      { t: 'Assignment copies bits', x: 'int32_t m = n copies n\'s four bytes into m\'s own boxes. Change n afterwards and m keeps the old bits: the two variables were never linked.' },
    ],
    brk: { label: 'store 255 + 1 in one byte', x: '255 + 1 = 256 needs 9 bits, but c\'s box has only 8. The ninth bit falls off the end, so c silently reads 0. Unsigned types wrap like this by rule; for signed types, overflow is undefined behaviour in C and C++.' },
    mount(ctx) {
      const BASE = 0x1000, N = 12, R = NX.rng(11), _w = R(), junk = Array.from({ length: N }, () => Math.floor(R() * 256));
      let cv = 65, nv = 1000, mv = 1000;
      const u8 = (v) => ((v % 256) + 256) % 256, bin = (b) => b.toString(2).padStart(8, '0');
      const chr = (u) => (u > 32 && u < 127 ? `'${String.fromCharCode(u)}'` : u === 32 ? 'a space' : u < 32 || u === 127 ? 'a control code' : 'not ASCII');
      const num = (v) => { const k = Math.round(Number(String(v).replace(/[\s,_]/g, ''))); return Number.isFinite(k) ? NX.clamp(k, -2147483648, 4294967295) : null; };
      ctx.input('Store a number', 'a number, e.g. 200', (v) => { const k = num(v); if (k === null) return; if (ctx.step >= 3) nv = k; else { cv = k; if (!ctx.step) ctx.go(1); } ctx.redraw(); }, { button: 'Store' });
      ctx.button('Add 1', () => { if (ctx.step >= 3) nv = (nv | 0) + 1; else { cv = u8(cv) + 1; if (!ctx.step) ctx.go(1); } ctx.redraw(); });
      ctx.button('Reset', () => { cv = 65; mv = 1000; nv = ctx.step === 4 ? 2000 : 1000; ctx.redraw(); });

      function paint() {
        const W = ctx.w, s = ctx.step, B = ctx.broken, wide = W >= NX.WIDE, pad = wide ? 28 : 14;
        const cu = u8(B ? 256 : cv), sv = cu > 127 ? cu - 256 : cu, ni = nv | 0, nb = by4(ni), mb = by4(mv);
        const mem = junk.slice(), own = Array(N).fill('');
        if (s >= 1 || B) { mem[0] = cu; own[0] = 'c'; }
        if (s >= 3) { own[1] = own[2] = own[3] = 'pad'; nb.forEach((b, i) => { mem[4 + i] = b; own[4 + i] = 'n'; }); }
        if (s >= 4) mb.forEach((b, i) => { mem[8 + i] = b; own[8 + i] = 'm'; });
        const COL = { c: ctx.color, n: NX.PALETTE[1], m: NX.PALETTE[3] }, code = [];
        if (s >= 1 || B) code.push(B ? 'uint8_t c = 255; c = c + 1;' : `uint8_t c = ${cv};`);
        if (s >= 3) code.push(`int32_t n = ${s >= 4 ? mv : nv};`);
        if (s >= 4) { code.push('int32_t m = n;'); if (ni !== mv) code.push(`n = ${nv};`); }
        if (!code.length) code.push('// nothing declared yet');
        const span = (v) => { const ix = []; own.forEach((k, i) => k === v && ix.push(i)); return ix; };
        const bracket = (v, path, lx, ly, anchor) => (v === 'pad' ? NX.label(lx, ly, 'padding', { size: 13, anchor, fill: 'var(--mute)' }) : NX.label(lx, ly + 1, v, { font: 'm', size: 19, anchor })) +
          `<path d="${path}" fill="none" stroke="${v === 'pad' ? 'var(--line)' : COL[v]}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>`;
        let o = '', py;
        if (wide) {
          o += mono(pad, 30, code.join('   '), { size: 15, weight: 700 });
          const top = 86, bw = (W - 2 * pad) / N, bh = 64, one = bw >= 84;
          ['c', 'n', 'm', 'pad'].forEach((v) => { const ix = span(v); if (!ix.length) return; const x1 = pad + ix[0] * bw + 6, x2 = pad + (ix[ix.length - 1] + 1) * bw - 6; o += bracket(v, `M${x1},${top - 6} v-8 H${x2} v8`, (x1 + x2) / 2, top - 22, 'middle'); });
          for (let i = 0; i < N; i++) {
            const k = own[i], live = k && k !== 'pad', f = live ? COL[k] : 'var(--sheet)', ink = live ? NX.onCol(f) : 'var(--mute)', x = pad + i * bw + 3, w = bw - 6, b = bin(mem[i]);
            o += NX.sheet(x, top, w, bh, { fill: f, stroke: live ? null : 'var(--line)', dash: k === 'pad' ? '5 4' : null });
            o += NX.label(x + w / 2, top + (one ? 30 : 25), hx(mem[i]), { font: 'm', size: 20, fill: ink, halo: false });
            o += one ? mono(x + w / 2, top + 51, b, { size: 13, anchor: 'middle', fill: ink }) : mono(x + w / 2, top + 44, b.slice(0, 4), { size: 13, anchor: 'middle', fill: ink }) + mono(x + w / 2, top + 58, b.slice(4), { size: 13, anchor: 'middle', fill: ink });
            o += mono(x + w / 2, top + bh + 21, '0x' + hx(BASE + i, 4), { size: 13, anchor: 'middle', fill: 'var(--mute)' });
          }
          if (B) o += `<rect x="${pad}" y="${top - 3}" width="${bw}" height="${bh + 6}" rx="8" fill="none" stroke="var(--red)" stroke-width="3"/>`;
          py = top + bh + 58;
        } else {
          code.forEach((ln, i) => (o += mono(pad, 22 + i * 21, ln, { size: 14, weight: 700 })));
          const top = 22 + code.length * 21 + 2, rh = 28, rows = s >= 3 ? N : 8, bx = pad + 56, bwd = Math.min(170, W - bx - pad - 90);
          for (let i = 0; i < rows; i++) {
            const k = own[i], live = k && k !== 'pad', f = live ? COL[k] : 'var(--sheet)', ink = live ? NX.onCol(f) : 'var(--mute)', y = top + i * rh, b = bin(mem[i]);
            o += mono(pad, y + 17, '0x' + hx(BASE + i, 4), { size: 13, fill: 'var(--mute)' });
            o += NX.sheet(bx, y, bwd, rh - 5, { fill: f, stroke: live ? null : 'var(--line)', dash: k === 'pad' ? '5 4' : null, r: 5 });
            o += mono(bx + 10, y + 17, hx(mem[i]), { size: 15, weight: 700, fill: ink });
            o += mono(bx + bwd - 10, y + 17, b.slice(0, 4) + ' ' + b.slice(4), { size: 13, anchor: 'end', fill: ink });
          }
          ['c', 'n', 'm', 'pad'].forEach((v) => { const ix = span(v).filter((i) => i < rows); if (!ix.length) return; const x = bx + bwd + 10, y1 = top + ix[0] * rh + 3, y2 = top + (ix[ix.length - 1] + 1) * rh - 8; o += bracket(v, `M${x},${y1} h6 V${y2} h-6`, x + 15, (y1 + y2) / 2 + 5, 'start'); });
          if (B) o += `<rect x="${bx - 3}" y="${top - 3}" width="${bwd + 6}" height="${rh + 1}" rx="7" fill="none" stroke="var(--red)" stroke-width="3"/>`;
          py = top + rows * rh + 24;
        }

        /* ---- the close-up panel under the street ---- */
        const cell = wide ? 46 : 36;
        if (B) {
          const cw = wide ? 44 : 30, x0 = pad + (wide ? 92 : 56), rs = cw + 6, y0 = py + 16;
          o += NX.label(pad, py, '255 + 1 inside one 8-bit box', { anchor: 'start', size: 15 });
          o += `<rect x="${x0 + cw - 5}" y="${y0 - 5}" width="${8 * cw + 6}" height="${3 * rs + 4}" rx="8" fill="none" stroke="${ctx.color}" stroke-width="2.5" stroke-dasharray="7 5"/>`;
          [['255', 255], ['+ 1', 1], ['= 256', 256]].forEach(([lab, v], r) => {
            const y = y0 + r * rs;
            o += mono(pad, y + cw / 2 + 3, lab, { size: 15, weight: 700 });
            for (let k = r === 2 ? 0 : 1; k < 9; k++) {
              const bit = (v >> (8 - k)) & 1, x = x0 + k * cw, lost = k === 0;
              o += lost ? `<rect x="${x}" y="${y}" width="${cw - 5}" height="${cw - 5}" rx="4" fill="none" stroke="var(--red)" stroke-width="2.5" stroke-dasharray="4 3"/>` : NX.sheet(x, y, cw - 5, cw - 5, { fill: bit ? ctx.color : 'var(--sheet)', stroke: bit ? null : 'var(--line)', r: 4, shadow: false });
              o += mono(x + (cw - 5) / 2, y + (cw - 5) / 2 + 6, String(bit), { size: 16, weight: 700, anchor: 'middle', fill: lost ? 'var(--red)' : bit ? NX.onCol(ctx.color) : 'var(--ink)' });
            }
          });
          const yb = y0 + 3 * rs;
          if (wide) { o += NX.label(x0 + 9 * cw + 28, y0 + rs + 8, 'c reads 0', { anchor: 'start', size: 24, font: 'd', fill: 'var(--red)' }) + NX.label(x0 + 9 * cw + 28, y0 + rs + 32, 'the 9th bit had no box to go in', LM) + NX.label(x0 + (cw - 5) / 2, yb + 14, 'lost', { size: 13, fill: 'var(--red)' }); py = yb + 22; }
          else { o += NX.label(pad, yb + 20, 'The 9th bit had no box: c reads 0', { anchor: 'start', size: 15, fill: 'var(--red)' }); py = yb + 32; }
        } else if (s <= 2) {
          const byte = s ? cu : junk[0], bits = bin(byte), y = py + 14;
          o += NX.label(pad, py, s ? 'c\'s box up close' : 'Box 0x1000 up close: 8 bits make 1 byte', { anchor: 'start', size: 15 });
          for (let k = 0; k < 8; k++) {
            const on = bits[k] === '1', x = pad + k * cell;
            o += NX.sheet(x, y, cell - 6, cell - 6, { fill: on ? (s ? ctx.color : 'var(--line)') : 'var(--sheet)', stroke: on ? null : 'var(--line)', r: 5 });
            o += mono(x + (cell - 6) / 2, y + (cell - 6) / 2 + 7, bits[k], { size: 19, weight: 700, anchor: 'middle', fill: on && s ? NX.onCol(ctx.color) : 'var(--ink)' });
            if (s >= 2) o += NX.label(x + (cell - 6) / 2, y + cell + 12, String(2 ** (7 - k)), { size: 13, fill: on ? 'var(--ink)' : 'var(--mute)' });
          }
          if (s >= 2) {
            const set = [...bits].map((b, k) => (b === '1' ? 2 ** (7 - k) : 0)).filter(Boolean);
            const rowsR = [['uint8_t', `${set.join('+') || '0'} = ${cu}`], ['int8_t', `${set.map((v) => (v === 128 ? -128 : v)).join('+').replace(/\+-/g, '-') || '0'} = ${sv}`], ['char', `code ${cu} = ${chr(cu)}`]];
            const rx = wide ? pad + 8 * cell + 44 : pad, ry = wide ? py + 22 : y + cell + 46, gp = wide ? 34 : 25, sz = wide ? 15 : 13;
            if (wide) o += NX.label(rx, py, 'Read through each type', { anchor: 'start', size: 15 });
            rowsR.forEach(([t, e], r) => (o += mono(rx, ry + r * gp, t, { size: sz, weight: 700 }) + mono(rx + (wide ? 96 : 70), ry + r * gp, e, { size: sz })));
            py = wide ? Math.max(y + cell + 26, ry + 2 * gp + 14) : ry + 2 * gp + 14;
          } else {
            const note = s ? 'Only bits live in the box. The name c is the compiler\'s label for this address; it is not stored in memory.' : 'Boxes nobody has written still hold leftover bits. Read one before writing it and you get junk.';
            if (wide) { const bx = pad + 8 * cell + 86, bw2 = Math.min(400, W - pad - bx); o += NX.bubble(bx, py - 10, bw2, note, { px: bx - 4, py: py + 84 }) + NX.crane(bx - 36, py + 92, { scale: 1.4 }); py = y + cell + 54; }
            else { o += NX.para(pad, y + cell + 20, note, 40, { anchor: 'start', size: 14, weight: 600, fill: 'var(--mute)' }); py = y + cell + 14 + NX.wrap(note, 40).length * 18; }
          }
        } else if (s === 3) {
          const cw = wide ? 58 : 48, g = wide ? 14 : 8, x0 = pad + (wide ? 118 : 84), yA = py + 2, yB = yA + 112;
          o += NX.label(pad, yA + 23, 'in memory', LM) + NX.label(pad, yB + 23, 'read as', LM);
          for (let i = 0; i < 4; i++) {
            const xa = x0 + i * (cw + g), xb = x0 + (3 - i) * (cw + g);
            o += `<path d="M${xa + cw / 2},${yA + 60} C${xa + cw / 2},${yA + 86} ${xb + cw / 2},${yB - 32} ${xb + cw / 2},${yB - 6}" fill="none" stroke="${COL.n}" stroke-width="2.2" opacity=".7"/>`;
            o += chip(xa, yA, cw, 34, hx(nb[i]), COL.n, { size: 17 }) + mono(xa + cw / 2, yA + 52, '0x' + hx(0x1004 + i, 4), { size: 13, anchor: 'middle', fill: 'var(--mute)' });
            o += chip(xb, yB, cw, 34, hx(nb[i]), COL.n, { size: 17 });
          }
          const res = `= 0x${hx(ni, 8)} = ${ni}`;
          if (wide) { o += mono(x0 + 4 * (cw + g) + 10, yB + 23, res, { size: 16, weight: 700 }); py = yB + 52; }
          else { o += mono(x0, yB + 58, res, { size: 14, weight: 700 }); py = yB + 72; }
        } else {
          const cw = wide ? 58 : 40, g = wide ? 12 : 5, x0 = pad + 36;
          [['n', nb, ni, COL.n], ['m', mb, mv, COL.m]].forEach(([nm, bb, val, c], r) => {
            const y = py + r * 50, vx = x0 + 4 * (cw + g) + 8, str = '= ' + val, sz = !wide && str.length > 11 ? 13 : wide ? 17 : 15;
            o += mono(pad + 2, y + 24, nm, { size: 19, weight: 700 });
            bb.forEach((b, i) => (o += chip(x0 + i * (cw + g), y, cw, 34, hx(b), c, { size: 16 })));
            o += mono(vx, y + 23, str, { size: sz, weight: 700 });
          });
          const note = ni === mv ? 'Same bits for now. Store a new n: m keeps its own copy.' : 'n changed and m did not: m = n copied bytes once, it made no link.';
          o += NX.para(pad, py + 120, note, wide ? 90 : 42, LM);
          py += 120 + NX.wrap(note, wide ? 90 : 42).length * 18;
        }
        ctx.setH(py + 6);
        ctx.draw(o);
        const wrapNote = !B && s >= 1 && s <= 2 && cv !== cu ? `${cv} does not fit in 8 bits, so c kept the low 8: ` : '';
        let say;
        if (B) say = 'c = 255 + 1 = 256, which is 1 0000 0000 in binary: 9 bits. The 9th is dropped, so c reads 0.';
        else if (s === 0) say = `${N} boxes from 0x1000 to 0x100B, 8 bits each. Nothing is declared yet, so their bits are leftovers.`;
        else if (s === 1) say = wrapNote ? wrapNote + `${bin(cu)} = ${cu}.` : `c = ${cv} is stored at 0x1000 as ${bin(cu)} (hex ${hx(cu)}).`;
        else if (s === 2) say = wrapNote + `${bin(cu)} reads as ${cu} unsigned, ${sv} signed and ${chr(cu)} as a char.`;
        else if (s === 3) say = `n = ${ni} is 0x${hx(ni, 8)}, stored lowest byte first: ${nb.map((b) => hx(b)).join(' ')} at 0x1004 to 0x1007.`;
        else say = ni === mv ? `m = n copied 4 bytes; both hold ${mv}. Store a new n and watch m stay put.` : `n is now ${ni}, but m still holds ${mv}: assignment copied bits, it did not link the two.`;
        if (!B && s >= 3 && nv !== ni) say += ` (${nv} does not fit in 32 bits, so it wrapped.)`;
        ctx.say(say);
      }
      return { render: paint, onStep(i) { if (i === 4) { mv = nv | 0; nv = (mv * 2) | 0; } } };
    },
  });

  /* =====================================================================
     prog.control: the call stack as a pile of paper trays
     ===================================================================== */
  NX.register({
    id: 'prog.control',
    title: 'How the call stack runs a recursive function',
    hook: 'Every call gets a fresh paper tray on top of the pile. The tray holds that call\'s own variables and a note saying where to go back to; returning throws the tray away.',
    steps: [
      { t: 'main gets the first tray', x: 'When the program starts, main gets a stack frame: a tray holding its local variables. Here that is r, which has no value yet.' },
      { t: 'A call pushes a frame', x: 'Calling fact(4) puts a new tray on top. It holds a copy of the argument, n = 4, and the return address: the spot in main to resume when fact is done.' },
      { t: 'Recursion piles up trays', x: 'fact(4) calls fact(3), which calls fact(2), and so on. Each call gets its own tray with its own n, so the pile grows by one frame per level.' },
      { t: 'The base case stops the climb', x: 'fact(1) meets n <= 1 and returns 1 without calling again. Its tray is thrown away and its n is gone: a pointer to it would now point at junk.' },
      { t: 'Returns unwind the pile', x: 'Each waiting frame resumes where it stopped, multiplies its n by the value handed back, and returns in turn. When the last fact tray is gone, main receives the answer.' },
    ],
    brk: { label: 'remove the base case', x: 'Without the base case, fact(1) calls fact(0), then fact(-1), and no call ever returns. Every call adds a frame until the stack runs out of room (often just 1 to 8 MB): a stack overflow crash.' },
    mount(ctx) {
      let N = 4, k = 1;
      const fact = (n) => (n <= 1 ? 1 : n * fact(n - 1));
      ctx.slider('fact(n) with n =', 1, 7, N, (v) => { N = v; k = 1; ctx.redraw(); });
      ctx.button('Replay', () => play());
      function play() { if (ctx.step !== 2 && ctx.step !== 4) { ctx.redraw(); return; } k = 0; ctx.tween(360 * N + 240, (t) => { k = t; paint(); }); }

      function paint() {
        const W = ctx.w, s = ctx.step, B = ctx.broken, wide = W >= NX.WIDE, pad = wide ? 28 : 14, aw = W - 2 * pad;
        const lines = [
          { t: 'int fact(int n) {', n: 1 },
          B ? { t: '  // base case removed', n: 2, hl: 'bad' } : { t: '  if (n <= 1) return 1;', n: 2, hl: s === 3 },
          { t: '  return n * fact(n - 1);', n: 3, hl: s === 2 || s === 4 || B },
          { t: '}', n: 4 }, { t: 'int main(void) {', n: 5 }, { t: `  int r = fact(${N});`, n: 6, hl: s <= 1 && !B }, { t: '}', n: 7 },
        ];
        const cd = card(pad, wide ? 22 : 14, wide ? 360 : aw, lines, ctx.color, { size: wide ? 14 : 13 });
        const fh = B ? 34 : wide ? 42 : 38, fs = fh + 7, tx = wide ? pad + 410 : pad, tw = wide ? Math.min(380, W - tx - pad - 150) : aw - 62;
        const top0 = wide ? 30 : 14 + cd.h + 26;
        const H = B ? (wide ? 560 : 640) : Math.max(wide ? cd.h + 60 : 0, top0 + (N + 1) * fs + 34);
        const floorY = H - 26;
        // which frames exist
        const pushed = B ? 99 : s === 0 ? 0 : s === 1 ? 1 : s === 2 ? Math.max(1, Math.ceil(k * N)) : N;
        const popped = B ? 0 : s === 3 ? 1 : s === 4 ? 1 + Math.round(k * (N - 1)) : 0;
        const ceilY = B ? (wide ? 48 : 14 + cd.h + 40) : -1, slots = B ? Math.floor((floorY - ceilY - 6) / fs) : 99;
        let o = cd.s, topY = 0, topIdx = 0;
        o += `<rect x="${tx - 12}" y="${floorY + 3}" width="${tw + 24}" height="9" rx="4" fill="var(--kraft)"/>`;
        const frames = [{ main: true }];
        for (let j = 0; j < Math.min(pushed, slots - 1); j++) frames.push({ n: N - j });
        frames.forEach((f, j) => {
          const y = floorY - (j + 1) * fs + 7;
          if (B && j === slots - 1) return;
          const ghost = !B && !f.main && f.n <= popped;
          if (ghost) { o += `<rect x="${tx}" y="${y}" width="${tw}" height="${fh}" rx="7" fill="none" stroke="var(--line)" stroke-width="2" stroke-dasharray="6 5"/>` + NX.label(tx + 14, y + fh / 2 + 5, `fact(${f.n}) returned ${fact(f.n)}`, { anchor: 'start', size: 14, fill: 'var(--mute)', halo: false }); return; }
          topY = y; topIdx = j;
        });
        frames.forEach((f, j) => {
          const y = floorY - (j + 1) * fs + 7, ghost = !B && !f.main && f.n <= popped;
          if (ghost || (B && j === slots - 1)) return;
          const isTop = j === topIdx, fill = isTop ? ctx.color : 'var(--sheet)', ink = isTop ? NX.onCol(ctx.color) : 'var(--ink)', sub = isTop ? NX.onCol(ctx.color) : 'var(--mute)';
          o += NX.sheet(tx, y, tw, fh, { fill, stroke: isTop ? null : 'var(--line)', r: 7 });
          o += mono(tx + 12, y + fh / 2 + 5, f.main ? 'main' : 'fact', { size: 15, weight: 700, fill: ink });
          const val = f.main ? `r = ${s === 4 && popped >= N && !B ? fact(N) : '?'}` : `n = ${f.n}`;
          o += chip(tx + (wide ? 66 : 58), y + 6, wide ? 84 : 70, fh - 12, val, 'var(--sheet)', { size: 14, shadow: false });
          const right = f.main ? (s === 0 && !B ? '' : s === 4 && popped >= N && !B ? `received ${fact(N)}` : 'waiting for fact') : s === 4 && isTop && popped > 0 ? `${f.n} × ${fact(f.n - 1)} = ${fact(f.n)}` : `back to ${f.n === N ? 'main:6' : 'fact:3'}`;
          if (right) o += NX.label(tx + tw - 12, y + fh / 2 + 5, right, { anchor: 'end', size: 13, fill: sub, halo: false });
        });
        if (B) {
          const yy = floorY - slots * fs + 7;
          o += NX.label(tx + tw / 2, yy + fh / 2 + 6, '… and so on, never returning', { size: 14, fill: 'var(--red)' });
          o += `<line x1="${tx - 12}" y1="${ceilY}" x2="${tx + tw + 12}" y2="${ceilY}" stroke="var(--red)" stroke-width="3" stroke-dasharray="9 6"/>`;
          o += NX.label(tx + tw + (wide ? 20 : 0), ceilY + (wide ? 5 : -8), wide ? 'stack limit' : 'stack limit', { anchor: wide ? 'start' : 'end', size: 14, fill: 'var(--red)' }) + NX.crack(tx + tw * 0.3, ceilY, 0.75);
          if (wide) o += NX.bubble(pad + 40, 22 + cd.h + 40, 300, 'No call ever reaches a return, so the pile can only grow.', { px: pad + 30, py: 22 + cd.h + 140 }) + NX.crane(pad + 10, 22 + cd.h + 150, { scale: 1.5 });
        } else if (topY) {
          const ay = topY + fh / 2;
          o += wide ? NX.arrow(tx + tw + 74, ay, tx + tw + 10, ay, { color: 'var(--ink)', width: 2.5 }) + NX.label(tx + tw + 80, ay + 5, 'stack pointer', { anchor: 'start', size: 14 })
            : NX.arrow(tx + tw + 36, ay, tx + tw + 8, ay, { color: 'var(--ink)', width: 2.5 }) + NX.label(tx + tw + 40, ay + 5, 'sp', { anchor: 'start', size: 14 });
        }
        const live = frames.filter((f) => B || f.main || f.n > popped).length;
        if (wide && !B && s > 0) { const dy = 22 + cd.h + 34; o += NX.label(pad, dy, 'Frames on the stack', LM) + NX.label(pad, dy + 40, String(live), { anchor: 'start', size: 38, font: 'd', fill: ctx.color }) + NX.label(pad + 56, dy + 38, s === 4 && popped >= N ? `peak was ${N + 1}` : `of ${N + 1} at the peak`, LM); }
        ctx.setH(H);
        ctx.draw(o);
        const depth = frames.length;
        let say;
        if (B) say = `No base case: fact(${N}), fact(${N - 1}), … fact(0), fact(-1), … Every call pushes a frame and none returns, until the stack limit: stack overflow.`;
        else if (s === 0) say = '1 frame on the stack: main, with r not set yet.';
        else if (s === 1) say = `main called fact(${N}): frame 2 holds n = ${N} and the way back to main, line 6.`;
        else if (s === 2) say = `${plural(depth, 'frame')} deep: fact(${N}) down to fact(${N - pushed + 1}), each with its own n.`;
        else if (s === 3) say = N === 1 ? 'fact(1) returned 1 straight away and its frame is gone.' : `fact(1) returned 1 and its frame was popped. fact(2) is on top again, still holding n = 2.`;
        else say = popped >= N ? `r = ${Array.from({ length: N }, (_, i) => N - i).join(' × ')} = ${fact(N)}. The pile peaked at ${plural(N + 1, 'frame')}.` : `fact(${popped + 1}) resumes: ${popped + 1} × ${fact(popped)} = ${fact(popped + 1)}.`;
        ctx.say(say);
      }
      return { render: paint, onStep(i) { k = 1; if (i === 2 || i === 4) play(); } };
    },
  });

  /* =====================================================================
     prog.pointers: a tag tied by string to a mailbox
     ===================================================================== */
  NX.register({
    id: 'prog.pointers',
    title: 'How a pointer finds a value by following an address',
    hook: 'A pointer is a mailbox whose letter is just another mailbox\'s number, tied to it with string. Dereferencing means walking along the string and opening the box at the end.',
    steps: [
      { t: 'A variable is a box at an address', x: 'int x = 42 puts 42 in a box at address 0x2000. Every box in memory has a number like this.' },
      { t: 'A pointer is a box holding an address', x: 'int *p = &x makes another box, at its own address 0x2008. What it holds is the number 0x2000: the address of x, not 42. On a 64-bit machine that address takes 8 bytes.' },
      { t: 'Dereferencing follows the string', x: '*p means: read the address in p, go to that box, and use what is inside. Writing *p = 7 changes x itself, because p leads straight to it.' },
      { t: 'A pointer to a pointer', x: 'int **pp = &p holds p\'s address. **pp follows two strings: first to p, then to x. Each star is one hop.' },
      { t: 'NULL means no box at all', x: 'p = NULL stores address 0, where no variable lives. Reading *p now does not give 0; on most systems it crashes the program at once, which at least makes the bug loud.' },
    ],
    brk: { label: 'free the box, keep the string', x: 'free(p) hands the box back, but p still holds its address. The allocator soon gives the same box to someone else, so *p quietly reads their bytes. Unlike NULL, a dangling pointer usually does not crash; it returns wrong data, or corrupts someone else\'s.' },
    mount(ctx) {
      let wv = 7, walk = 1, bwv = null;
      ctx.input('Write through *p', 'a number, e.g. 99', (v) => {
        const k = parseInt(v, 10); if (!Number.isFinite(k)) return; const val = NX.clamp(k, -99999, 99999);
        if (ctx.broken) bwv = val; else { wv = val; if (ctx.step !== 2 && ctx.step !== 3) { ctx.go(2); return; } }
        follow();
      }, { button: 'Write *p' });
      ctx.button('Follow the string', () => follow());
      ctx.button('Reset', () => { wv = 7; bwv = null; ctx.redraw(); });
      function follow() { walk = 0; ctx.tween(1200, (t) => { walk = t; paint(); }); }

      function paint() {
        const W = ctx.w, s = ctx.step, B = ctx.broken, wide = W >= NX.WIDE, pad = wide ? 28 : 14, aw = W - 2 * pad;
        const xv = s >= 2 ? wv : 42, hb = bwv == null ? [0x68, 0x65, 0x79, 0] : by4(bwv), hint = hb[0] | (hb[1] << 8) | (hb[2] << 16) | (hb[3] << 24);
        const isStr = bwv == null, heapTxt = isStr ? '"hey"' : hb.map((b) => hx(b)).join(' ');
        const L = B ? ['int *p = malloc(sizeof(int));', '*p = 42;', 'free(p);', 'char *s = malloc(4);', 'strcpy(s, "hey");', bwv == null ? 'int v = *p;' : `*p = ${bwv};`].map((t, i) => ({ t, hl: i === 2 || i === 5 ? 'bad' : false }))
          : ['int x = 42;', 'int *p = &x;', `*p = ${wv};`, 'int **pp = &p;', 'p = NULL;'].slice(0, s + 1).map((t, i) => ({ t, hl: i === s }));
        const cd = card(pad, wide ? 24 : 14, wide ? 330 : aw, L, ctx.color, { size: wide ? 14 : 13 });
        const bw = wide ? 150 : Math.floor((aw - 32) / 3), bh = wide ? 96 : 86, gap = wide ? (W - pad - (pad + 370) - 3 * bw) / 2 : 16;
        const x0 = wide ? pad + 370 : pad, y0 = wide ? 104 : 14 + cd.h + 82, bx = (i) => x0 + i * (bw + gap);
        const boxes = B ? [
          { name: 's', type: 'char *', addr: '0x2010', val: '0x5000', col: NX.PALETTE[3] },
          { name: 'p', type: 'int *', addr: '0x2008', val: '0x5000', col: NX.PALETTE[1] },
          { name: 'freed', type: 'heap box', addr: '0x5000', val: heapTxt, bad: true },
        ] : [
          s >= 3 && { name: 'pp', type: 'int **', addr: '0x2010', val: '0x2008', col: NX.PALETTE[5] },
          s >= 1 && { name: 'p', type: 'int *', addr: '0x2008', val: s >= 4 ? 'NULL' : '0x2000', col: NX.PALETTE[1] },
          { name: 'x', type: 'int', addr: '0x2000', val: String(xv), col: ctx.color },
        ];
        let o = cd.s;
        // strings first, so the boxes sit on top of their ends
        const str = (a, b, bend, col, dash) => { const p = [bx(a) + bw / 2, y0 + 2, bx(b) + bw / 2 + (a < b - 1 ? -bw * 0.18 : 0), y0 - 3]; return { p, bend, s: NX.arrow(p[0], p[1], p[2], p[3], { color: col, width: 3, curve: bend, dash }) + `<circle cx="${p[0]}" cy="${p[1]}" r="5" fill="${col}"/>` }; };
        const segs = [];
        if (B) { segs.push(str(0, 2, -150, 'var(--good)')); segs.push(str(1, 2, -90, 'var(--red)', '7 5')); }
        else { if (s >= 3) segs.push(str(0, 1, -90, NX.PALETTE[5])); if (s >= 1 && s <= 3) segs.push(str(1, 2, -90, NX.PALETTE[1])); }
        segs.forEach((g) => (o += g.s));
        if (!B && s >= 4) { const sx = bx(1) + bw / 2; o += `<path d="M${sx},${y0 + 2} q 10,-40 46,-44" fill="none" stroke="${NX.PALETTE[1]}" stroke-width="3" stroke-dasharray="3 5"/><circle cx="${sx}" cy="${y0 + 2}" r="5" fill="${NX.PALETTE[1]}"/>` + NX.crack(sx + 50, y0 - 42, 0.5); }
        boxes.forEach((b, i) => {
          if (!b) return;
          const x = bx(i), f = b.bad ? 'var(--tint)' : b.col, ink = b.bad ? 'var(--ink)' : NX.onCol(b.col);
          o += NX.sheet(x, y0, bw, bh, { fill: f, stroke: b.bad ? 'var(--red)' : null, dash: b.bad ? '7 5' : null, r: 14 });
          o += `<rect x="${x + bw / 2 - 18}" y="${y0 + 9}" width="36" height="6" rx="3" fill="${ink}" opacity=".45"/>`;
          o += mono(x + bw / 2, y0 + 36, b.name, { size: 16, weight: 700, anchor: 'middle', fill: ink }) + mono(x + bw / 2, y0 + 54, b.type, { size: 13, anchor: 'middle', fill: ink });
          const vs = b.bad && !isStr ? 13 : wide ? 20 : 16;
          o += mono(x + bw / 2, y0 + bh - 13, b.val, { size: vs, weight: 700, anchor: 'middle', fill: b.bad ? 'var(--red)' : ink });
          o += chip(x + bw / 2 - 38, y0 + bh + 9, 76, 24, b.addr, 'var(--kraft)', { size: 13, r: 4, shadow: false });
        });
        // walking finger along the strings
        if (walk > 0 && walk < 1 && segs.length && !(s >= 4 && !B)) {
          const use = B ? [segs[1]] : segs, n = use.length, i = Math.min(n - 1, Math.floor(walk * n)), t = walk * n - i, g = use[i];
          const [px, py] = qp(g.p[0], g.p[1], g.p[2], g.p[3], g.bend, NX.ease(t));
          o += `<circle cx="${px}" cy="${py}" r="10" fill="var(--sheet)" stroke="var(--ink)" stroke-width="3"/>`;
        }
        // the readout: follow the expression hop by hop
        const ry = Math.max(wide ? cd.h + 24 : 0, y0 + bh + 34) + 26;
        const A = (t) => ({ t, fill: 'var(--sheet)' }), V = (t, c) => ({ t, fill: c || ctx.color });
        const items = B ? [A('*p'), A('0x5000'), { t: 'freed box', fill: 'var(--tint)', stroke: 'var(--red)', dash: '6 4' }, { t: String(hint), fill: 'var(--sheet)', ink: 'var(--red)', stroke: 'var(--red)' }]
          : s === 0 ? [A('x'), A('0x2000'), V(String(xv))] : s === 1 ? [A('p'), A('0x2008'), V('0x2000', NX.PALETTE[1])]
            : s === 2 ? [A('*p'), A('0x2000'), V(String(xv))] : s === 3 ? [A('**pp'), A('0x2008'), A('0x2000'), V(String(xv))]
              : [A('*p'), A('0x0'), { t: 'no box: crash', fill: 'var(--sheet)', ink: 'var(--red)', stroke: 'var(--red)' }];
        const lead = B ? 'Reading *p hop by hop' : s <= 1 ? 'What the box holds' : 'Following ' + items[0].t;
        o += NX.label(pad, ry, lead, LM);
        const ch = chain(pad, ry + 12, W - pad, items, { size: wide ? 15 : 14, gap: wide ? 34 : 24 });
        o += ch.s;
        ctx.setH(ry + 12 + ch.h + 18);
        ctx.draw(o);
        let say;
        if (B) say = bwv == null ? `p still holds 0x5000, but free(p) gave that box back and s now owns it. *p reads ${hint}, the bytes of "hey", not 42.` : `*p = ${bwv} just wrote into s's box: s no longer holds "hey". The dangling pointer corrupted someone else's data.`;
        else if (s === 0) say = `x lives at 0x2000 and holds ${xv}.`;
        else if (s === 1) say = 'p lives at 0x2008 and holds 0x2000, the address of x. Its value is an address, not 42.';
        else if (s === 2) say = `*p follows 0x2000 to x. *p = ${wv} changed x to ${wv}.`;
        else if (s === 3) say = `**pp: pp holds 0x2008, which leads to p; p holds 0x2000, which leads to x = ${xv}. Two hops.`;
        else say = 'p holds 0 (NULL): no box lives there. *p would crash the program, not read the value 0.';
        ctx.say(say);
      }
      return { render: paint, onStep(i) { walk = 1; if (i >= 2 && i <= 3) follow(); }, onBreak() { walk = 1; } };
    },
  });

  /* =====================================================================
     prog.heap: a warehouse floor of crates
     ===================================================================== */
  NX.register({
    id: 'prog.heap',
    title: 'How the heap hands out memory and takes it back',
    hook: 'The heap is a warehouse floor. malloc finds an empty stretch and sets down a crate; free clears the crate away. The floor never tidies itself.',
    steps: [
      { t: 'malloc places a crate', x: 'malloc(32) looks for the first empty stretch big enough, marks it used and returns its address. That address goes on a tag: a pointer variable, usually living on the stack.' },
      { t: 'free clears the floor, not the tag', x: 'free(b) gives the 16 bytes back, but the tag b still says 0x5020. It now points at space you do not own, so set it to NULL straight after.' },
      { t: 'Free space can come in useless pieces', x: 'After more mallocs and frees, 64 bytes are free in total but split into 16- and 32-byte gaps. A request for 48 bytes fails even though the total would cover it: that is fragmentation.' },
      { t: 'A loop must give back what it takes', x: 'Each pass of this loop takes a 16-byte crate and frees it before its tag goes out of scope. Run it as often as you like and the floor looks the same.' },
    ],
    brk: { label: 'forget free() in the loop', x: 'Each pass now leaves its crate behind, and the only tag for it dies when the pass ends, so nothing can ever free it: a leak. A real heap keeps asking the OS for more, so a leaking server grows until it is killed. A garbage collector sweeps crates with no tag, but not ones a forgotten list still holds.' },
    mount(ctx) {
      const S = 16, U = 16, BASE = 0x5000, ad = (i) => '0x' + hx(BASE + i * U, 4);
      let size = 32, extra = [], L = 5;
      ctx.slider('Request', 16, 64, 32, (v) => { size = v; }, { step: 16, fmt: (v) => v + ' B' });
      ctx.button('malloc', () => { extra.push(size); ctx.redraw(); });
      ctx.button('free newest', () => { extra.push(0); ctx.redraw(); });
      ctx.button('Run the loop', () => { if (ctx.step !== 3) ctx.go(3); else runLoop(); });
      function runLoop() { L = 0; ctx.tween(2600, (t) => { L = t * 5; paint(); }); }

      function build() {
        const s = ctx.step, B = ctx.broken, fl = Array(S).fill(null), cr = {}, tags = {};
        let fail = null, leaks = 0, ghost = -1, passes = 0, msg = '', uc = 0;
        const mal = (nm, bytes, tag) => { const k = bytes / U; for (let i = 0; i + k <= S; i++) if (fl.slice(i, i + k).every((v) => v === null)) { fl.fill(nm, i, i + k); cr[nm] = { i, k }; if (tag) tags[tag] = i; return i; } return -1; };
        const fre = (nm) => { for (let j = 0; j < S; j++) if (fl[j] === nm) fl[j] = null; delete cr[nm]; };
        mal('a', 32, 'a'); mal('b', 16, 'b'); mal('c', 48, 'c'); mal('d', 16, 'd');
        if (s >= 1) fre('b');
        if (s >= 2) { delete tags.b; mal('e', 64, 'e'); mal('f', 48, 'f'); fre('d'); delete tags.d; if (s === 2 && mal('h', 48, 'h') < 0) fail = { bytes: 48, who: 'h = malloc(48)' }; }
        if (s >= 3) {
          const done = Math.floor(L + 1e-9), part = L - done;
          for (let r = 1; r <= Math.min(5, done + (part > 0 ? 1 : 0)); r++) {
            const nm = 'L' + r, at = mal(nm, 16, null);
            if (at < 0) { fail = { bytes: 16, who: `pass ${r}: malloc(16)` }; break; }
            passes = r;
            if (r > done) tags.buf = at; else if (!B) { fre(nm); ghost = at; } else leaks++;
          }
        }
        const mine = [];
        extra.forEach((b) => {
          if (b) { uc++; const nm = 'u' + uc, at = mal(nm, b, 'p' + uc); if (at < 0) msg = `p${uc} = malloc(${b}) returned NULL: no gap of ${b} B.`; else { mine.push(uc); msg = `p${uc} = malloc(${b}) returned ${ad(at)}.`; } }
          else if (mine.length) { const u = mine.pop(); fre('u' + u); delete tags['p' + u]; msg = `free(p${u}); p${u} = NULL; ${'gave back its crate'}.`; }
          else msg = 'Nothing of yours to free yet: press malloc first.';
        });
        let gaps = 0, big = 0, run = 0, used = 0;
        fl.forEach((v) => { if (v === null) { run++; big = Math.max(big, run); if (run === 1) gaps++; } else { run = 0; used++; } });
        return { fl, cr, tags, fail, leaks, ghost, passes, msg, gaps, big: big * U, free: (S - used) * U, used: used * U };
      }

      function paint() {
        const W = ctx.w, s = ctx.step, B = ctx.broken, wide = W >= NX.WIDE, pad = wide ? 28 : 14, aw = W - 2 * pad, st = build();
        const code = [
          ['a = malloc(32);', 'b = malloc(16);', 'c = malloc(48);', 'd = malloc(16);'],
          ['free(b);', '// b still holds 0x5020'],
          ['b = NULL;', 'e = malloc(64);  f = malloc(48);', 'free(d);  d = NULL;', 'h = malloc(48);  // NULL'],
          ['for (int i = 0; i < 5; i++) {', '  char *buf = malloc(16);', '  use(buf);', B ? '  // free(buf) forgotten' : '  free(buf);', '}'],
        ][s].map((t, i, a) => ({ t, hl: s === 3 ? (i === 3 ? (B ? 'bad' : true) : false) : s === 1 ? i === 0 : s === 2 ? i === a.length - 1 : false, dim: t.startsWith('//') }));
        const cd = card(pad, 16, wide ? 380 : aw, code, ctx.color, { size: wide ? 14 : 13 });
        let o = cd.s;
        const stat = [`used ${st.used} B, free ${st.free} B`, `${plural(st.gaps, 'gap')}, largest ${st.big} B`];
        if (s === 3) stat.push(B ? `pass ${st.passes}: ${st.leaks * 16} B leaked` : `pass ${st.passes} of 5: 0 B leaked`);
        const sx = wide ? pad + 410 : pad, sy = wide ? 40 : 16 + cd.h + 24;
        stat.forEach((t, i) => (o += NX.label(sx, sy + i * 22, t, { anchor: 'start', size: 15, fill: i === 2 && B ? 'var(--red)' : 'var(--ink)' })));
        const rowsN = wide ? 1 : 2, per = S / rowsN, sw = aw / per, th = wide ? 42 : 28, rowH = wide ? 0 : 124;
        const base = wide ? Math.max(16 + cd.h, sy + stat.length * 22) + 26 : sy + stat.length * 22 + 6;
        const crateCol = (nm) => (nm[0] === 'u' ? NX.PALETTE[6] : nm[0] === 'L' ? NX.PALETTE[3] : NX.PALETTE['abcdefgh'.indexOf(nm)] || NX.PALETTE[7]);
        for (let r = 0; r < rowsN; r++) {
          const tagY = base + r * rowH, floorY = tagY + th + 34, lo = r * per;
          o += `<rect x="${pad - 6}" y="${floorY + 50}" width="${aw + 12}" height="9" rx="4" fill="var(--kraft)"/>`;
          for (let j = 0; j < per; j++) o += `<rect x="${pad + j * sw + 2}" y="${floorY}" width="${sw - 4}" height="48" rx="5" fill="none" stroke="var(--line)" stroke-width="1.5" stroke-dasharray="4 4"/>`;
          if (wide) for (let j = 0; j < per; j++) o += mono(pad + j * sw + sw / 2, floorY + 76, ad(lo + j), { size: 13, anchor: 'middle', fill: 'var(--mute)' });
          // crates, split per row
          Object.entries(st.cr).forEach(([nm, c]) => {
            const a = Math.max(c.i, lo), b = Math.min(c.i + c.k, lo + per); if (a >= b) return;
            const x = pad + (a - lo) * sw + 3, w = (b - a) * sw - 6, leak = nm[0] === 'L' && !Object.values(st.tags).includes(c.i);
            const f = leak ? 'var(--tint)' : crateCol(nm), ink = leak ? 'var(--red)' : NX.onCol(f);
            o += NX.sheet(x, floorY + 1, w, 46, { fill: f, stroke: leak ? 'var(--red)' : null, dash: leak ? '5 4' : null, r: 4 });
            o += `<path d="M${x + 5},${floorY + 9} H${x + w - 5} M${x + 5},${floorY + 39} H${x + w - 5}" stroke="${leak ? 'var(--red)' : '#000'}" stroke-opacity=".16" stroke-width="2"/>`;
            const s0 = Math.max(0, Math.min(c.i + c.k, per) - c.i), best = rowsN === 1 || (r === 0 ? s0 >= c.k - s0 : c.k - s0 > s0);
            if (best) o += mono(x + w / 2, floorY + 29, leak ? 'leak' : w < 40 ? String(c.k * U) : c.k * U + ' B', { size: 13, weight: 700, anchor: 'middle', fill: ink });
          });
          if (st.ghost >= lo && st.ghost < lo + per && !st.tags.buf) { const x = pad + (st.ghost - lo) * sw; o += `<rect x="${x + 2}" y="${floorY}" width="${sw - 4}" height="48" rx="5" fill="none" stroke="${ctx.color}" stroke-width="2" stroke-dasharray="4 4"/>` + NX.label(x + sw / 2, floorY + 29, 'buf', { size: 13, fill: 'var(--mute)' }); }
          // tags = pointers, strung to their crate
          Object.entries(st.tags).forEach(([nm, i]) => {
            if (i < lo || i >= lo + per) return;
            const cx = pad + (i - lo) * sw + sw / 2, tw = Math.min(sw - 6, 62), dang = st.fl[i] === null;
            o += NX.arrow(cx, tagY + th + 2, cx, floorY - 3, { color: dang ? 'var(--red)' : 'var(--ink)', width: 2, head: 8, dash: dang ? '4 4' : null });
            o += NX.sheet(cx - tw / 2, tagY, tw, th, { fill: 'var(--sheet)', stroke: dang ? 'var(--red)' : 'var(--ink)', r: 5, sw: 1.5 });
            o += mono(cx, tagY + (wide ? 18 : 19), nm, { size: 15, weight: 700, anchor: 'middle', fill: dang ? 'var(--red)' : 'var(--ink)' });
            if (wide) o += mono(cx, tagY + 35, ad(i), { size: 13, anchor: 'middle', fill: dang ? 'var(--red)' : 'var(--mute)' });
          });
        }
        let H = base + (wide ? th + 34 + 84 : rowsN * rowH + 26);
        if (!wide) o += NX.label(pad, H - 9, 'Each slot is 16 bytes, from 0x5000.', LS({ size: 13 }));
        if (st.fail) {
          const k = st.fail.bytes / U, fw = k * sw - 6, fx = wide ? W - pad - fw - 4 : pad + 4, fy = wide ? 30 : H + 16;
          o += NX.sheet(fx, fy, fw, 44, { fill: 'var(--tint)', stroke: 'var(--red)', dash: '6 4', r: 4 }) + mono(fx + fw / 2, fy + 27, fw < 40 ? String(st.fail.bytes) : st.fail.bytes + ' B', { size: 13, weight: 700, anchor: 'middle', fill: 'var(--red)' });
          o += wide ? NX.label(fx - 14, fy + 18, st.fail.who, { anchor: 'end', size: 14, fill: 'var(--red)' }) + NX.label(fx - 14, fy + 38, 'no gap fits: NULL', { anchor: 'end', size: 14, fill: 'var(--red)' })
            : NX.label(fx + fw + 14, fy + 20, st.fail.who, { anchor: 'start', size: 14, fill: 'var(--red)' }) + NX.label(fx + fw + 14, fy + 38, 'no gap fits: NULL', { anchor: 'start', size: 14, fill: 'var(--red)' });
          if (!wide) H = fy + 56;
        }
        ctx.setH(H);
        ctx.draw(o);
        let say;
        if (st.msg) say = st.msg;
        else if (s === 0) say = `4 crates set down first-fit: a at 0x5000 (32 B), b at 0x5020, c at 0x5030, d at 0x5060. ${st.free} B still free.`;
        else if (s === 1) say = 'free(b) cleared 16 B at 0x5020, but b still holds 0x5020: a dangling pointer.';
        else if (s === 2) say = `${st.free} B free in ${plural(st.gaps, 'gap')}, but the largest gap is ${st.big} B, so malloc(48) returns NULL.`;
        else if (B) say = st.fail ? `${st.leaks} passes leaked ${st.leaks * 16} B in crates nobody points to. On ${st.fail.who.split(':')[0]}, malloc(16) returns NULL.` : `${st.leaks} B leaked so far: ${plural(st.leaks, 'crate')} with no tag.`;
        else say = `${plural(st.passes, 'pass')}, each malloc(16) then free(buf): 0 B leaked and the floor is unchanged.`;
        ctx.say(say);
      }
      return { render: paint, onStep(i) { extra = []; L = 5; if (i === 3) runLoop(); }, onBreak() { extra = []; if (ctx.step === 3) runLoop(); } };
    },
  });
  /* =====================================================================
     prog.oop: a blueprint, houses, and methods as the only doors
     ===================================================================== */
  NX.register({
    id: 'prog.oop',
    title: 'How a class guards its data behind methods',
    hook: 'A class is a blueprint and each object is a house built from it. The data lives inside the walls, and the methods are the only doors.',
    steps: [
      { t: 'The class is a blueprint', x: 'class Account lists one field, balance, and two methods. It also carries a promise: balance never drops below zero. No balance exists yet, because a blueprint holds no money.' },
      { t: 'new builds houses', x: 'Each new Account(...) builds a separate object with its own balance. The method code is not copied: every house shares the one set of instructions.' },
      { t: 'Methods are the only doors', x: 'b.withdraw(50) runs the method, which checks the promise before touching the balance. b holds only 30, so the withdrawal is refused and the balance stays valid.' },
      { t: 'The wall is checked by the compiler', x: 'Code outside the class that writes b.balance directly does not compile, because balance is private. That is a compile-time rule, not a vault: the bytes are still in memory, and a debugger can read them.' },
    ],
    brk: { label: 'make balance public', x: 'Now any code can write b.balance -= 500 and nothing checks it, so b ends at -470. Every method that trusted the promise is now wrong. A public setBalance() that just assigns would open the very same hole.' },
    mount(ctx) {
      let bal = { a: 100, b: 30 }, last = null, amt = 50;
      function act(op, m) {
        const v = bal.b; let ok = true, msg, res;
        if (op === 'deposit') { bal.b += m; res = `allowed: now ${bal.b}`; msg = `b.deposit(${m}) ran: b now holds ${bal.b}.`; }
        else if (op === 'withdraw') { if (v >= m) { bal.b -= m; res = `allowed: now ${bal.b}`; msg = `b.withdraw(${m}) checked ${v} >= ${m}, so it went ahead: b now holds ${bal.b}.`; } else { ok = false; res = `refused: ${v} < ${m}`; msg = `b.withdraw(${m}) checked the promise: ${v} < ${m}, so it refused. b still holds ${v}.`; } }
        else if (ctx.broken) { bal.b -= m; ok = bal.b >= 0; res = `went in: now ${bal.b}`; msg = `b.balance -= ${m} went straight in: b now holds ${bal.b}${ok ? ', and nothing checked it' : ', breaking the promise'}.`; }
        else { ok = false; res = 'compile error: private'; msg = `b.balance -= ${m} does not compile: balance is private to Account.`; }
        last = { op, ok, msg, res, code: op === 'direct' ? `b.balance -= ${m};` : `b.${op}(${m});` };
      }
      function reset() { bal = { a: 100, b: 30 }; last = null; if (ctx.step === 2) act('withdraw', 50); if (ctx.step === 3) act('direct', 500); }
      ctx.slider('Amount', 10, 500, 50, (v) => { amt = v; }, { step: 10 });
      ['deposit', 'withdraw'].forEach((op) => ctx.button(op, () => user(op)));
      ctx.button('write b.balance directly', () => user('direct'));
      ctx.button('Reset', () => { reset(); ctx.redraw(); });
      function user(op) { if (ctx.step < 2) ctx.go(2); act(op, amt); ctx.redraw(); }

      function paint() {
        const W = ctx.w, s = ctx.step, B = ctx.broken, wide = W >= 800, pad = wide ? 28 : 14, aw = W - 2 * pad, BL = NX.PALETTE[1];
        let o = '';
        const bpW = wide ? 250 : aw, bpH = wide ? 196 : 136, bx = pad, by = wide ? 24 : 14;
        o += NX.sheet(bx, by, bpW, bpH, { fill: BL });
        for (let g = 16; g < bpW - 4; g += 18) o += `<line x1="${bx + g}" y1="${by + 3}" x2="${bx + g}" y2="${by + bpH - 3}" stroke="#fff" stroke-opacity=".12"/>`;
        for (let g = 16; g < bpH - 4; g += 18) o += `<line x1="${bx + 3}" y1="${by + g}" x2="${bx + bpW - 3}" y2="${by + g}" stroke="#fff" stroke-opacity=".12"/>`;
        const wt = (x, y, t, o2 = {}) => NX.label(x, y, t, Object.assign({ anchor: 'start', fill: '#fff', halo: false }, o2));
        o += wt(bx + 14, by + 28, 'class Account', { font: 'd', size: 19 });
        if (B) o += `<rect x="${bx + 8}" y="${by + 40}" width="${wide ? bpW - 16 : 170}" height="24" rx="5" fill="var(--red)"/>`;
        [[B ? '+ balance: long' : '- balance: long'], ['+ deposit(amt)'], ['+ withdraw(amt)']].forEach(([t], i) => (o += wt(bx + 14, by + 57 + i * 24, t, { font: 'm', size: 14, weight: 600 })));
        if (wide) o += wt(bx + 14, by + 146, 'promise: balance >= 0', { size: 14 }) + wt(bx + 14, by + 176, '-  private    +  public', { font: 'm', size: 13, weight: 500 });
        else o += wt(bx + 196, by + 57, 'promise:', { size: 13 }) + wt(bx + 196, by + 77, 'balance >= 0', { font: 'm', size: 13 }) + wt(bx + 196, by + 105, '- private', { font: 'm', size: 13, weight: 500 }) + wt(bx + 196, by + 123, '+ public', { font: 'm', size: 13, weight: 500 });
        const aFull = wide || aw >= 450, hw = 210, wa = aFull ? hw : 108, hwB = aFull ? hw : Math.min(hw, aw - wa - 20), g = wide ? Math.min(110, (aw - bpW - 2 * hw - 20) / 2) : 0, hxA = wide ? pad + bpW + g : pad, hxB = wide ? hxA + hw + g : pad + wa + (aFull ? 30 : 20), hy = wide ? by + 76 : by + bpH + 76, hh = 156;
        let H;
        if (s === 0) {
          const note = 'A blueprint holds no money: no balance exists until new builds a house from it.';
          if (wide) { o += NX.bubble(pad + bpW + 90, by + 30, 330, note, { px: pad + bpW + 70, py: by + 120 }) + NX.crane(pad + bpW + 50, by + 130, { scale: 1.5 }); H = by + bpH + 24; }
          else { o += NX.para(pad, by + bpH + 30, note, 42, LM); H = by + bpH + 66; }
          ctx.setH(H); ctx.draw(o); ctx.say(B ? 'balance is marked public on the blueprint, so every house built from it will have a hole in its wall.' : 'class Account: one private field, two public methods and one promise. No balance exists yet.'); return;
        }
        const door = (x, w, lab, on) => `<path d="M${x},${hy + hh} V${hy + hh - 40} q0,-10 10,-10 H${x + w - 10} q10,0 10,10 V${hy + hh}" fill="${ctx.color}" stroke="var(--ink)" stroke-width="${on ? 3.5 : 2}"/>` + (lab ? NX.label(x + w / 2, hy + hh - 14, lab, { size: 13, fill: NX.onCol(ctx.color), halo: false }) : '');
        const house = (x, w, nm, v, full, tgt) => {
          let t = `<polygon points="${x - 10},${hy + 2} ${x + w / 2},${hy - 46} ${x + w + 10},${hy + 2}" fill="var(--kraft)" stroke="var(--ink)" stroke-width="2.5" stroke-linejoin="round"/>` + mono(x + w / 2, hy - 10, nm, { size: 17, weight: 700, anchor: 'middle' });
          t += `<rect x="${x + 3}" y="${hy + 5}" width="${w}" height="${hh}" fill="var(--shade)"/><rect x="${x}" y="${hy}" width="${w}" height="${hh}" fill="var(--sheet)"/>`;
          const dw = full ? 72 : 34, d1 = x + (full ? 10 : 8), d2 = d1 + dw + (full ? 6 : 6), plain = d2 + dw;
          t += door(d1, dw, full ? 'deposit' : '', tgt && last && last.op === 'deposit') + door(d2, dw, full ? 'withdraw' : '', tgt && last && last.op === 'withdraw');
          t += `<path d="${B ? `M${plain + 4},${hy + hh} H${x} V${hy} H${x + w} V${hy + hh}` : `M${x},${hy} H${x + w} V${hy + hh} H${x} Z`}" fill="none" stroke="var(--ink)" stroke-width="3.5" stroke-linejoin="round"/>`;
          if (B) t += `<line x1="${plain + 8}" y1="${hy + hh}" x2="${x + w - 4}" y2="${hy + hh}" stroke="var(--red)" stroke-width="3" stroke-dasharray="4 4"/>`;
          const sw2 = full ? 116 : 88, sx = x + (w - sw2) / 2, bad = v < 0;
          t += NX.sheet(sx, hy + 18, sw2, 66, { fill: 'var(--tint)', stroke: bad ? 'var(--red)' : 'var(--line)', r: 8 }) + NX.label(sx + sw2 / 2, hy + 38, 'balance', { size: 13, fill: 'var(--mute)', halo: false });
          t += mono(sx + sw2 / 2, hy + 70, String(v), { size: full ? 24 : 19, weight: 700, anchor: 'middle', fill: bad ? 'var(--red)' : 'var(--ink)' });
          if (bad) t += NX.crack(sx + sw2 + 14, hy + 30, 0.55);
          return { s: t, d1: d1 + dw / 2, d2: d2 + dw / 2, wall: (plain + x + w) / 2 };
        };
        const A = house(hxA, wa, 'a', bal.a, aFull, false), Bh = house(hxB, hwB, 'b', bal.b, true, true);
        o += A.s + Bh.s;
        if (s === 1) {
          [[hxA + wa / 2, hy - 48], [hxB + hwB / 2, hy - 48]].forEach(([x2, y2], i) => {
            o += wide ? NX.arrow(bx + bpW + 4, by + (i ? 22 : 70), i ? x2 - 12 : hxA - 8, i ? y2 + 2 : hy - 6, { color: BL, dash: '6 5', curve: i ? -34 : -14 }) : NX.arrow(x2, by + bpH + 6, x2, y2 - 4, { color: BL, dash: '5 4' });
          });
          if (wide) o += NX.label(bx + bpW + 22, by + 92, 'new', { size: 14, fill: BL, anchor: 'start' });
        }
        // the caller outside the class
        const cy0 = hy + hh + 44, cx0 = wide ? hxA : pad, cw = wide ? hxB + hwB - hxA : aw, ch = wide ? 64 : 82;
        if (s >= 2 && last) {
          const tx = last.op === 'deposit' ? Bh.d1 : last.op === 'withdraw' ? Bh.d2 : Bh.wall, blocked = last.op === 'direct' && !B, col = last.ok ? 'var(--good)' : 'var(--red)';
          o += NX.sheet(cx0, cy0, cw, ch, { fill: 'var(--sheet)', stroke: 'var(--line)', r: 8 }) + NX.label(cx0 + 14, cy0 + 22, 'outside code', LS({ size: 13 }));
          o += mono(cx0 + 14, cy0 + 48, last.code, { size: 15, weight: 700 });
          o += wide ? NX.label(cx0 + cw - 14, cy0 + 48, last.res, { anchor: 'end', size: 14, fill: col }) : NX.label(cx0 + 14, cy0 + 72, last.res, { anchor: 'start', size: 14, fill: col });
          o += NX.arrow(tx, cy0 - 2, tx, blocked ? hy + hh + 10 : last.op === 'direct' ? hy + 90 : hy + hh + 2, { color: blocked ? 'var(--red)' : 'var(--ink)', width: 3 });
          if (blocked) o += NX.crack(tx, hy + hh + 2, 0.6);
          H = cy0 + ch + 18;
        } else H = cy0 - 20;
        ctx.setH(H);
        ctx.draw(o);
        ctx.say(s === 1 ? `Two objects from one blueprint: a holds ${bal.a} and b holds ${bal.b}, each in its own memory.` + (B ? ' Both walls have the public hole.' : '') : last ? last.msg : '');
      }
      return { render: paint, onStep() { reset(); }, onBreak() { reset(); } };
    },
  });

  /* =====================================================================
     prog.poly: every object carries a phone directory (vtable)
     ===================================================================== */
  NX.register({
    id: 'prog.poly',
    title: 'How a virtual call finds the right method at run time',
    hook: 'Every object carries a hidden note pointing to its class\'s phone directory. A virtual call never asks what the variable claims to hold; it dials the number listed in the real object\'s directory.',
    steps: [
      { t: 'A base pointer, a derived object', x: 'Shape *s = new Circle(2) declares s as a pointer to Shape, but the object it points at really is a Circle. The declared type and the real type can differ.' },
      { t: 'Each object carries a vptr', x: 'An object of a class with virtual methods gets a hidden first field, the vptr. It points to its class\'s vtable: one shared directory per class, listing which function answers each virtual method.' },
      { t: 'A virtual call dials through the table', x: 's->area() follows s to the object, reads its vptr, looks up slot 0 in that vtable and jumps there. The lookup happens at run time, every call.' },
      { t: 'Same call, different object', x: 'Point s at a Square and the very same line of code now lands in Square::area, because the Square\'s vptr leads to the Square vtable. Its label slot still lists Shape::label: Square did not override it.' },
    ],
    brk: { label: 'remove virtual from area()', x: 'Without virtual, the compiler picks the function from the declared type, Shape *, and bakes in a direct call to Shape::area. The real object is never asked, so every shape reports an area of 0. Java methods are virtual by default; C++ and C# make you ask for it.' },
    mount(ctx) {
      let kind = 'circle', sz = 2, walk = 1;
      const K = { circle: { C: 'Circle', f: 'r', area: (v) => Math.PI * v * v, body: 'π*r*r' }, square: { C: 'Square', f: 'side', area: (v) => v * v, body: 'side*side' } };
      const cb = ctx.button('Circle', () => pick('circle'), { pressed: true }), sb = ctx.button('Square', () => pick('square'), { pressed: false });
      ctx.slider('Size', 1, 5, 2, (v) => { sz = v; ctx.redraw(); });
      ctx.button('Trace the call', () => { if (ctx.step < 2) ctx.go(2); else trace(); });
      function pick(k) { kind = k; cb.setAttribute('aria-pressed', String(k === 'circle')); sb.setAttribute('aria-pressed', String(k === 'square')); trace(); }
      function trace() { walk = 0; ctx.tween(1500, (t) => { walk = t; paint(); }); }

      function paint() {
        const W = ctx.w, s = ctx.step, B = ctx.broken, wide = W >= 980, pad = wide ? 28 : 14, aw = W - 2 * pad, k = K[kind], val = (B ? 0 : k.area(sz)).toFixed(2);
        const cd = card(pad, wide ? 26 : 14, wide ? 250 : aw, [{ t: `Shape *s = new ${k.C}(${sz});`, hl: s === 0 }, { t: 'double a = s->area();', hl: s >= 2 ? (B ? 'bad' : true) : false }], ctx.color, { size: wide ? 14 : 13 });
        let o = '';
        const g = wide ? (aw - 830) / 3 : 0, c2 = pad + 250 + g, c3 = c2 + 170 + g, c4 = c3 + 210 + g;
        const sb2 = wide ? { x: pad, y: 26 + cd.h + 22, w: 160, h: 68 } : { x: pad, y: 14 + cd.h + 22, w: 124, h: 66 };
        const ob = wide ? { x: c2, y: 72, w: 170 } : { x: pad + 152, y: 14 + cd.h + 16, w: Math.min(190, aw - 152) }; ob.h = s >= 1 ? 128 : 92;
        const vw = wide ? 210 : (aw - 12) / 2, vt = { circle: wide ? { x: c3, y: 66 } : { x: pad, y: ob.y + 128 + 34 }, square: wide ? { x: c3, y: 196 } : { x: pad + vw + 12, y: ob.y + 128 + 34 } };
        const fy0 = wide ? 30 : vt.circle.y + 116 + 30, fw = wide ? 200 : (aw - 16) / 3, fns = [['Shape::area', '0'], ['Circle::area', K.circle.body], ['Square::area', K.square.body]];
        const fpos = (i) => (wide ? { x: c4, y: fy0 + i * 76 } : { x: pad + i * (fw + 8), y: fy0 }), fh = wide ? 62 : 56;
        const active = B ? 0 : kind === 'circle' ? 1 : 2;
        // arrows first
        const segs = [], va = vt[kind];
        segs.push(wide ? [sb2.x + sb2.w, sb2.y + 34, ob.x - 4, ob.y + 46, -18] : [sb2.x + sb2.w, sb2.y + 33, ob.x - 4, ob.y + 40, 0]);
        if (s >= 1) segs.push(wide ? [ob.x + ob.w, ob.y + 72, va.x - 4, va.y + 18, -14] : [ob.x + 40, ob.y + ob.h + 2, va.x + vw / 2, va.y - 4, 12]);
        if (s >= 2) { const fp = fpos(kind === 'circle' ? 1 : 2); segs.push(wide ? [va.x + vw, va.y + 50, fp.x - 4, fp.y + 31, -10] : [va.x + vw / 2, va.y + 98, fp.x + fw / 2, fp.y - 4, 0]); }
        let tk = '';
        segs.forEach((q, i) => { o += NX.arrow(q[0], q[1], q[2], q[3], { color: 'var(--ink)', width: 2.5, curve: q[4], op: B && i ? 0.25 : null }); if (s >= 2 && !B && wide) { const [mx, my] = qp(q[0], q[1], q[2], q[3], q[4], 0.5); tk += NX.token(mx, my, String(i + 1), { r: 11, size: 13, fill: 'var(--ink)' }).replace('fill="#ffffff"', 'fill="var(--sheet)"'); } });
        o += cd.s;
        // s, the pointer variable
        o += NX.sheet(sb2.x, sb2.y, sb2.w, sb2.h, { fill: 'var(--sheet)', stroke: 'var(--line)' }) + mono(sb2.x + 12, sb2.y + 24, 's', { size: 16, weight: 700 }) + mono(sb2.x + sb2.w - 12, sb2.y + 24, 'Shape *', { size: 13, anchor: 'end', fill: 'var(--mute)' }) + mono(sb2.x + sb2.w / 2, sb2.y + 54, '0x6010', { size: wide ? 19 : 17, weight: 700, anchor: 'middle' });
        // the object
        const ink = NX.onCol(ctx.color);
        o += NX.sheet(ob.x, ob.y, ob.w, ob.h, { fill: ctx.color }) + NX.label(ob.x + 12, ob.y + 24, `${k.C} object`, { anchor: 'start', size: 15, fill: ink, halo: false }) + mono(ob.x + 12, ob.y + 44, 'at 0x6010', { size: 13, fill: ink });
        const row = (y, t, dash) => NX.sheet(ob.x + 10, y, ob.w - 20, 28, { fill: 'var(--sheet)', stroke: dash ? 'var(--ink)' : null, dash: dash ? '4 3' : null, r: 5, shadow: false }) + mono(ob.x + 20, y + 19, t, { size: 14, weight: 700 });
        if (s >= 1) o += row(ob.y + 56, 'vptr (hidden)', true);
        o += row(ob.y + (s >= 1 ? 90 : 54), `${k.f} = ${sz}`);
        // vtables
        if (s >= 1) ['circle', 'square'].forEach((kk) => {
          if (s < 3 && kk !== kind) return;
          const v = vt[kk], on = kk === kind, C = K[kk].C, rows = [['0', 'area', `${C}::area`], ['1', 'label', kk === 'square' ? 'Shape::label' : 'Circle::label']];
          o += `<g opacity="${on ? 1 : 0.45}">` + NX.sheet(v.x, v.y, vw, 108, { fill: 'var(--sheet)', stroke: on ? ctx.color : 'var(--line)', sw: on ? 3 : 2 }) + NX.label(v.x + 12, v.y + 23, `${C} vtable`, { anchor: 'start', size: 14 });
          rows.forEach(([i, nm, fn], r) => { const y = v.y + 36 + r * 34; o += `<rect x="${v.x + 8}" y="${y}" width="${vw - 16}" height="28" rx="5" fill="var(--tint)"/>` + mono(v.x + 16, y + 19, wide ? `${i} ${nm}` : i, { size: 13, fill: 'var(--mute)' }) + mono(v.x + vw - 14, y + 19, fn, { size: 13, weight: 700, anchor: 'end' }); });
          o += '</g>';
        });
        // the functions
        if (s >= 2) fns.forEach(([nm, body], i) => {
          const p = fpos(i), on = i === active, f = on ? (B ? 'var(--tint)' : ctx.color) : 'var(--sheet)', ik = on && !B ? ink : 'var(--ink)';
          o += NX.sheet(p.x, p.y, fw, fh, { fill: f, stroke: on && B ? 'var(--red)' : on ? null : 'var(--line)', sw: on && B ? 3 : 2 });
          o += mono(p.x + (wide ? 12 : fw / 2), p.y + 22, nm, { size: 13, weight: 700, anchor: wide ? 'start' : 'middle', fill: ik }) + mono(p.x + (wide ? 12 : fw / 2), p.y + 44, wide ? `return ${body};` : body, { size: 13, anchor: wide ? 'start' : 'middle', fill: ik });
        });
        if (B && s >= 2) {
          const p = fpos(0);
          o += wide ? NX.arrow(pad + 250, 26 + 7 + 22 * 1.5, p.x - 4, p.y + 24, { color: 'var(--red)', width: 3, dash: '8 6', curve: -60 }) + NX.label((pad + 250 + p.x) / 2, 22, 'picked at compile time from Shape *', { size: 13, fill: 'var(--red)' })
            : NX.label(p.x, p.y + fh + 22, 'picked at compile time from Shape *', { anchor: 'start', size: 13, fill: 'var(--red)' });
        }
        o += tk;
        if (walk > 0 && walk < 1 && !B) { const n = segs.length, i = Math.min(n - 1, Math.floor(walk * n)), q = segs[i], [px, py] = qp(q[0], q[1], q[2], q[3], q[4], NX.ease(walk * n - i)); o += `<circle cx="${px}" cy="${py}" r="9" fill="var(--sheet)" stroke="var(--ink)" stroke-width="3"/>`; }
        // result
        let H;
        const ry = wide ? sb2.y + sb2.h + 46 : fy0 + fh + (B && s >= 2 ? 62 : 36);
        if (s >= 2) { o += NX.label(pad, ry, `a = ${val}`, { anchor: 'start', font: 'd', size: 26, fill: B ? 'var(--red)' : 'var(--ink)' }) + NX.label(pad, ry + 24, B ? `Shape::area ran for a ${k.C}` : `${k.C}::area ran`, LM); if (B) o += NX.crack(pad + 150, ry - 9, 0.6); }
        if (wide) H = Math.max(s >= 3 || (s >= 1 && kind === 'square') ? 196 + 108 : s >= 1 ? 66 + 108 : 72 + ob.h, s >= 2 ? Math.max(ry + 34, fy0 + 2 * 76 + fh) : sb2.y + sb2.h, ob.y + ob.h) + 22;
        else H = s >= 2 ? ry + 36 : s >= 1 ? vt.circle.y + 108 + 20 : ob.y + ob.h + 20;
        ctx.setH(H);
        ctx.draw(o);
        const tru = k.area(sz).toFixed(2);
        ctx.say(B ? (s >= 2 ? `area() is not virtual, so Shape::area was picked from the declared type. The ${k.C} answers 0.00 instead of ${tru}.` : 'With area() non-virtual, the call will skip the vtable entirely: see step 3.')
          : s === 0 ? `s is declared Shape *, but it holds 0x6010: the address of a ${k.C} with ${k.f} = ${sz}.`
            : s === 1 ? `The ${k.C}'s hidden vptr points to the ${k.C} vtable, whose slot 0 lists ${k.C}::area.`
              : `s->area(): s → object → vptr → ${k.C} vtable, slot 0 → ${k.C}::area = ${val}.`);
      }
      return { render: paint, onStep(i) { walk = 1; if (i === 3 && kind === 'circle') pick('square'); else if (i >= 2) trace(); }, onBreak() { walk = 1; } };
    },
  });

  /* =====================================================================
     prog.concurrency: two bakers, one tally board
     ===================================================================== */
  NX.register({
    id: 'prog.concurrency',
    title: 'How two threads lose updates, and how a lock helps',
    hook: 'Two bakers share one tally board. To add a loaf, each must read the board, add one in their head, then write the new number back, and the moves of the two can interleave in any order.',
    steps: [
      { t: 'count++ is three moves', x: 'The CPU cannot change the number on the board in place. It reads count into a register, adds 1 there, and writes the register back. Between any two of those moves, the thread can be paused.' },
      { t: 'Two threads, one board', x: 'Threads A and B each run count++ once. If A finishes all three moves before B starts, the board correctly ends at 2. Use the Order slider to try other interleavings.' },
      { t: 'A bad order loses an update', x: 'Here both threads read 0 before either writes. Both write 1, so one loaf vanishes. Of the 20 possible orders of these six moves, 18 lose an update.' },
      { t: 'A lock makes the three moves one', x: 'With a mutex, a thread must hold the lock to start count++ and keeps it until it has written. If B tries while A holds it, B waits. Every order now ends at 2, at the cost of that waiting.' },
      { t: 'At scale: thousands of moves', x: 'Each thread now runs count++ 1,000 times while a scheduler switches between them at random. With the lock the count is exactly 2,000 every run.' },
    ],
    brk: { label: 'remove the lock', x: 'Without the lock, reads and writes from the two threads overlap and updates silently disappear; run it again and the total changes. Marking count volatile would not help: each read and write still happens separately. Use a mutex or an atomic increment.' },
    mount(ctx) {
      const ORD = []; (function g(p, a, b) { if (p.length === 6) { ORD.push(p); return; } if (a < 3) g(p + 'A', a + 1, b); if (b < 3) g(p + 'B', a, b + 1); })('', 0, 0);
      const BAD = ORD.indexOf('ABABAB'), DEF = [0, 0, BAD, BAD, 0];
      let ord = 0, swc = 25, seed = 1, k = 1, keep = false;
      const os = ctx.slider('Order', 1, 20, 1, (v) => { ord = v - 1; if (ctx.step < 1 || ctx.step > 3) { keep = true; ctx.go(2); } else play(); }, { fmt: (v) => `#${v}` });
      ctx.slider('Switch chance', 5, 60, 25, (v) => { swc = v; if (ctx.step !== 4) ctx.go(4); else ctx.redraw(); }, { step: 5, fmt: (v) => v + '%' });
      ctx.button('Run again', () => { seed++; if (ctx.step === 4) ctx.redraw(); else play(); });
      function setOrd(i) { ord = i; os.value = String(i + 1); if (os.nextElementSibling) os.nextElementSibling.textContent = `#${i + 1}`; }
      function play() { k = 0; ctx.tween(2400, (t) => { k = t; paint(); }); }
      function run(order, lock, solo) {
        const T = { A: { pc: 0, reg: 0, ver: 0 }, B: { pc: 0, reg: 0, ver: 0 } }, rows = [], q = order.split('');
        let board = 0, ver = 0, hold = '';
        for (let g = 0; g < 40 && (T.A.pc < 3 || (!solo && T.B.pc < 3)); g++) {
          const w = q.length ? q.shift() : T.A.pc < 3 ? 'A' : 'B', t = T[w];
          if (t.pc > 2 || (solo && w === 'B')) continue;
          let r;
          if (lock && t.pc === 0 && hold && hold !== w) r = { k: 'wait' };
          else if (t.pc === 0) { t.reg = board; t.ver = ver; if (lock) hold = w; r = { k: 'read', v: board }; t.pc++; }
          else if (t.pc === 1) { t.reg++; r = { k: 'add', v: t.reg }; t.pc++; }
          else { r = { k: 'write', v: t.reg, lost: t.ver !== ver }; board = t.reg; ver++; if (lock) hold = ''; t.pc++; }
          rows.push(Object.assign(r, { w, board, hold, ra: T.A.pc ? T.A.reg : null, rb: T.B.pc ? T.B.reg : null }));
        }
        return { rows, board };
      }
      function scale(p, lock) {
        const R = NX.rng(seed * 7919 + p), T = [{ pc: 0, reg: 0, n: 0 }, { pc: 0, reg: 0, n: 0 }], strip = [];
        let board = 0, cur = 0, hold = -1, waits = 0;
        for (let g = 0; g < 50000 && (T[0].n < 1000 || T[1].n < 1000); g++) {
          if (T[cur].n >= 1000 || R() < p / 100) { if (T[1 - cur].n < 1000) cur = 1 - cur; }
          const t = T[cur];
          if (lock && t.pc === 0 && hold >= 0 && hold !== cur) { waits++; if (strip.length < 60) strip.push([cur, 3]); cur = 1 - cur; continue; }
          if (strip.length < 60) strip.push([cur, t.pc]);
          if (t.pc === 0) { t.reg = board; if (lock) hold = cur; } else if (t.pc === 1) t.reg++; else { board = t.reg; t.n++; if (lock) hold = -1; }
          t.pc = (t.pc + 1) % 3;
        }
        return { board, waits, strip };
      }

      function paint() {
        const W = ctx.w, s = ctx.step, B = ctx.broken, wide = W >= NX.WIDE, pad = wide ? 28 : 14, aw = W - 2 * pad, lock = s >= 3 && !B;
        const CA = ctx.color, CB = NX.PALETTE[1], col = (w) => (w === 'A' ? CA : CB);
        const res = s < 4 ? run(s === 0 ? 'AAA' : ORD[ord], lock, s === 0) : null, sc = s === 4 ? scale(swc, lock) : null;
        const vis = res ? Math.max(1, Math.ceil(k * res.rows.length)) : 0, cur = res ? res.rows[vis - 1] : null;
        let o = '';
        // ---- the scene: board, lock, two bakers ----
        const bw = wide ? 160 : 140, bh = wide ? 96 : 84, bxx = wide ? pad + 140 : W / 2 - bw / 2, byy = wide ? 24 : 14;
        const board = sc ? sc.board : cur ? cur.board : 0;
        o += NX.sheet(bxx, byy, bw, bh, { fill: '#2f3b33' }) + NX.label(bxx + bw / 2, byy + 24, 'count', { size: 14, fill: '#d6e2d3', halo: false }) + NX.label(bxx + bw / 2, byy + bh - 16, sc ? sc.board.toLocaleString('en-US') : String(board), { size: sc ? 30 : 40, font: 'd', fill: '#ffffff', halo: false });
        if (lock) {
          const lx = bxx + bw + (wide ? 46 : 40), ly = byy + 30, h = s === 4 ? '' : cur ? cur.hold : '', lc = h ? col(h) : 'var(--mute)';
          o += `<path d="M${lx - 8},${ly} v-8 a8,8 0 0 1 16,0 v8" fill="none" stroke="var(--ink)" stroke-width="3.5"/>` + NX.sheet(lx - 13, ly, 26, 22, { fill: lc, r: 4, shadow: false });
          o += NX.label(lx, ly + 42, h ? `${h} holds it` : 'lock free', { size: 13, fill: 'var(--mute)' });
        }
        const bk = [['A', wide ? pad + 60 : pad + 50], ['B', wide ? pad + 380 : W - pad - 50]], by = wide ? 196 : 162;
        bk.forEach(([w, x]) => {
          const idle = s === 0 && w === 'B', c = col(w), here = cur && cur.w === w;
          let t = NX.cloud(x - 16, by - 34, 0.34) + NX.token(x, by, w, { r: 26, fill: c, size: 18 }) + NX.label(x, by + 46, `Thread ${w}`, { size: 14 });
          const rv = sc ? `${'1,000'} done` : idle ? 'idle' : cur && (w === 'A' ? cur.ra : cur.rb) != null ? `reg = ${w === 'A' ? cur.ra : cur.rb}` : 'reg = –';
          t += chip(x - 52, by + 58, 104, 30, rv, 'var(--sheet)', { size: 14, stroke: here ? c : null, sw: 3 });
          o += `<g opacity="${idle ? 0.35 : 1}">${t}</g>`;
          if (here && !sc) {
            const bxm = bxx + bw / 2, xr = x + (x < bxm ? 46 : -46), b0 = bxm + (x < bxm ? -30 : 30);
            if (cur.k === 'read') o += NX.arrow(b0, byy + bh + 6, xr, by + 56, { color: c, width: 3, curve: x < bxm ? 16 : -16 });
            if (cur.k === 'write') o += NX.arrow(xr, by + 56, b0, byy + bh + 6, { color: cur.lost ? 'var(--red)' : c, width: 3, curve: x < bxm ? -16 : 16 });
            if (cur.k === 'add') o += NX.label(x + (x < bxm ? 70 : -70), by + 78, '+1', { size: 18, font: 'd', fill: c });
            if (cur.k === 'wait') o += NX.label(x, by - 50, 'waiting for the lock', { size: 13, fill: 'var(--red)' });
          }
        });
        // ---- right side: the timeline table, or the at-scale results ----
        const tx = wide ? pad + 480 : pad, tw = wide ? W - pad - tx : aw, ty = wide ? 24 : by + 104;
        let H;
        if (res) {
          const cw = wide ? (tw - 110) / 2 : (tw - 64) / 2, rh = wide ? 32 : 30, cx = [tx + 34, tx + 34 + cw + 6, tx + 40 + 2 * cw + 6];
          o += NX.label(cx[0] + cw / 2, ty + 14, 'Thread A', { size: 14, fill: 'var(--mute)' }) + NX.label(cx[1] + cw / 2, ty + 14, 'Thread B', { size: 14, fill: 'var(--mute)' }) + NX.label(cx[2] + (tx + tw - cx[2]) / 2, ty + 14, 'count', { size: 14, fill: 'var(--mute)' });
          res.rows.slice(0, vis).forEach((r, i) => {
            const y = ty + 26 + i * rh, c = r.w === 'A' ? 0 : 1, txt = r.k === 'wait' ? 'blocked' : r.k === 'read' ? (lock ? `lock, read ${r.v}` : `read ${r.v}`) : r.k === 'add' ? `add 1 → ${r.v}` : lock ? `write ${r.v}, unlock` : `write ${r.v}`;
            if (i === vis - 1 && k < 1) o += `<rect x="${tx}" y="${y - 2}" width="${tw}" height="${rh}" rx="5" fill="var(--tint)"/>`;
            o += mono(tx + 4, y + 18, String(i + 1), { size: 13, fill: 'var(--mute)' });
            o += r.k === 'wait' ? chip(cx[c], y, cw, rh - 6, txt, 'var(--sheet)', { font: 't', size: 13, ink: 'var(--red)', stroke: 'var(--red)', dash: '4 3', shadow: false })
              : chip(cx[c], y, cw, rh - 6, txt, col(r.w), { font: 't', size: 13, stroke: r.lost ? 'var(--red)' : null, sw: 3, shadow: false });
            o += mono(cx[2] + (tx + tw - cx[2]) / 2, y + 18, String(r.board), { size: 15, weight: 700, anchor: 'middle', fill: r.lost ? 'var(--red)' : 'var(--ink)' });
          });
          H = Math.max(wide ? by + 104 : 0, ty + 26 + Math.max(res.rows.length, s === 0 ? 3 : 6) * rh + 14);
        } else {
          const ok = sc.board === 2000, lost = 2000 - sc.board;
          o += NX.label(tx, ty + 14, '2 threads × 1,000 count++ each', { anchor: 'start', size: 15 });
          const tl = (x, lab, v, bad) => NX.sheet(x, ty + 30, 150, 70, { fill: 'var(--sheet)', stroke: bad ? 'var(--red)' : 'var(--line)', sw: bad ? 3 : 2 }) + NX.label(x + 75, ty + 52, lab, { size: 13, fill: 'var(--mute)' }) + NX.label(x + 75, ty + 86, v, { size: 26, font: 'd', fill: bad ? 'var(--red)' : 'var(--ink)' });
          o += tl(tx, 'expected', '2,000') + tl(tx + 166, 'count', sc.board.toLocaleString('en-US'), !ok);
          if (!ok) o += NX.crack(tx + 166 + 140, ty + 34, 0.55);
          o += NX.label(tx, ty + 128, lock ? `0 lost; ${sc.waits.toLocaleString('en-US')} turns spent blocked on the lock` : `${lost.toLocaleString('en-US')} updates lost`, { anchor: 'start', size: 15, fill: ok ? 'var(--good)' : 'var(--red)' });
          const n = sc.strip.length, dx = Math.min(9, (tw - 20) / 60);
          o += NX.label(tx, ty + 160, `The first ${n} moves: who ran each one`, LS({ size: 13 }));
          sc.strip.forEach(([t, m], j) => { const x = tx + 20 + j * dx, y = ty + 172 + t * 22; o += m === 3 ? `<rect x="${x}" y="${y}" width="${dx - 2}" height="16" rx="2" fill="none" stroke="var(--red)" stroke-width="1.5"/>` : `<rect x="${x}" y="${y}" width="${dx - 2}" height="16" rx="2" fill="${t ? CB : CA}" opacity="${[0.45, 0.7, 1][m]}"/>`; });
          o += mono(tx, ty + 185, 'A', { size: 13, weight: 700 }) + mono(tx, ty + 207, 'B', { size: 13, weight: 700 });
          H = Math.max(wide ? by + 104 : 0, ty + 226);
        }
        ctx.setH(H);
        ctx.draw(o);
        let say;
        if (s === 0) say = `Thread A alone: read 0, add 1, write 1. One count++, three separate moves.`;
        else if (s <= 3) {
          const nBad = ORD.filter((x) => run(x, lock).board !== 2).length, waits = res.rows.filter((r) => r.k === 'wait').length;
          say = `Order #${ord + 1} (${ORD[ord]}): count = ${res.board}${res.board === 2 ? '' : ', one update lost'}. ${lock ? `${waits ? `B waited ${plural(waits, 'time')}. ` : ''}With the lock, ${20 - nBad} of 20 orders end at 2.` : `${nBad} of the 20 possible orders lose an update.`}`;
          if (B && s === 3) say = 'No lock: ' + say;
        } else say = lock ? `With the lock: count = 2,000 exactly, after ${sc.waits.toLocaleString('en-US')} turns spent waiting.` : `No lock: count = ${sc.board.toLocaleString('en-US')}, so ${(2000 - sc.board).toLocaleString('en-US')} updates were lost. Run it again and the number changes.`;
        ctx.say(say);
      }
      return { render: paint, onStep(i) { if (!keep) setOrd(DEF[i]); keep = false; k = 1; if (i <= 3) play(); }, onBreak() { k = 1; } };
    },
  });

  /* =====================================================================
     prog.paradigms: a mixing bowl vs. a conveyor of sealed machines
     ===================================================================== */
  NX.register({
    id: 'prog.paradigms',
    title: 'How imperative loops and pure pipelines differ',
    hook: 'One kitchen has a single bowl that every step keeps changing. The other has a conveyor of sealed machines: each takes items in and passes new ones out, and none of them reaches back.',
    steps: [
      { t: 'Imperative: change one variable, step by step', x: 'The loop walks the list and keeps updating total in place. To know what total means at any moment, you have to know how far the loop has got.' },
      { t: 'Functional: values flow through machines', x: 'filter keeps the even numbers, map squares each one, reduce adds them up. Each machine builds a new list; xs itself is never changed. Python runs both styles happily: it is multi-paradigm.' },
      { t: 'Generic machines take any type', x: 'filter, map and reduce do not care what the items are. The same machines handle words, and map can even change the type, turning strings into lengths. C++ and Rust stamp out a copy per type at compile time, so generics cost nothing at run time there.' },
      { t: 'Pure means same input, same output', x: 'Each machine depends only on what goes in. Run the pipeline again and you get the same answer, so each piece can be tested alone and reused safely. Side effects such as printing still happen, at the edges.' },
    ],
    brk: { label: 'give map a hidden memory', x: 'The map step now stores results in a list that outlives each call (in Python, a default argument like out=[] is created only once). The first run looks fine; the second returns double. Code with hidden state passes its test once and fails later.' },
    mount(ctx) {
      let xs = [3, 4, 1, 6, 5, 2], runs = 3, k = 1;
      const WORDS = ['ox', 'tiger', 'yak', 'heron'];
      ctx.input('Numbers', 'up to 6 numbers, 0-20', (v) => { const a = (v.match(/\d+/g) || []).map(Number).filter((n) => n <= 20).slice(0, 6); if (a.length) { xs = a; runs = 3; play(); } }, { button: 'Use these' });
      ctx.button('Run again', () => { if (ctx.step === 3) { runs = Math.min(6, runs + 1); ctx.redraw(); } else play(); });
      ctx.button('Reset', () => { xs = [3, 4, 1, 6, 5, 2]; runs = 3; ctx.redraw(); });
      function play() { k = 0; ctx.tween(1800, (t) => { k = t; paint(); }); }

      function paint() {
        const W = ctx.w, s = ctx.step, B = ctx.broken, wide = W >= NX.WIDE, pad = wide ? 28 : 14, aw = W - 2 * pad;
        const ev = xs.filter((x) => x % 2 === 0), sq = ev.map((x) => x * x), tot = sq.reduce((a, b) => a + b, 0);
        const hist = [0]; xs.forEach((x) => { if (x % 2 === 0) hist.push(hist[hist.length - 1] + x * x); });
        const mem = B ? (s === 3 ? runs : 1) : 1, mapped = [].concat(...Array(mem).fill(sq)), shownTot = mapped.reduce((a, b) => a + b, 0);
        let o = '', y;
        // ---- imperative bowl ----
        const ci = s === 0 ? Math.min(xs.length - 1, Math.floor(k * xs.length - 1e-9)) : xs.length - 1, hh = [0];
        xs.slice(0, ci + 1).forEach((x) => { if (x % 2 === 0) hh.push(hh[hh.length - 1] + x * x); });
        if (s === 0 || wide) {
          const cd = card(pad, 18, wide ? 290 : aw, ['total = 0', 'for x in xs:', '    if x % 2 == 0:', '        total += x * x'].map((t, i) => ({ t, hl: s === 0 && i === 3 })), ctx.color, { size: wide ? 14 : 13 });
          o += cd.s;
          const x1 = wide ? pad + 320 : pad, y1 = wide ? 30 : 18 + cd.h + 20;
          o += NX.label(x1, y1, 'Imperative: one variable, changed in place', LM);
          o += mono(x1, y1 + 36, 'xs', { size: 15, weight: 700 });
          xs.forEach((x, i) => { const on = s === 0 && i === ci; o += chip(x1 + 46 + i * 40, y1 + 14, 34, 32, String(x), on ? ctx.color : 'var(--sheet)', { size: 14 }); });
          if (s === 0) o += `<polygon points="${x1 + 63 + ci * 40},${y1 + 52} ${x1 + 56 + ci * 40},${y1 + 62} ${x1 + 70 + ci * 40},${y1 + 62}" fill="var(--ink)"/>`;
          o += mono(x1, y1 + 92, 'total', { size: 15, weight: 700 });
          let hx2 = x1 + 56; hh.forEach((v, i) => { const last = i === hh.length - 1, w = String(v).length * 8.4 + 22; o += chip(hx2, y1 + 70, w, 32, String(v), last ? ctx.color : 'var(--sheet)', { size: 14, op: last ? null : 0.5, shadow: last }); if (!last) o += `<line x1="${hx2 + 4}" y1="${y1 + 86}" x2="${hx2 + w - 4}" y2="${y1 + 86}" stroke="var(--ink)" stroke-width="2"/>` + NX.arrow(hx2 + w + 3, y1 + 86, hx2 + w + 15, y1 + 86, { color: 'var(--mute)', width: 2, head: 7 }); hx2 += w + 18; });
          y = Math.max(18 + cd.h, y1 + 104) + (wide ? 30 : 16);
        } else { o += NX.label(pad, 22, `Loop version: total = ${tot}, overwritten ${plural(hist.length - 1, 'time')}.`, LM); y = 46; }
        if (s === 0) { ctx.setH(y); ctx.draw(o); ctx.say(k < 1 ? `x = ${xs[ci]}: ${xs[ci] % 2 === 0 ? `even, so total becomes ${hh[hh.length - 1]}` : 'odd, skipped'}.` : `total went ${hist.join(' → ')}: one variable, overwritten ${plural(hist.length - 1, 'time')}.`); return; }
        // ---- the conveyor ----
        const words = s === 2 && !wide, ex = words ? WORDS : xs;
        const belt = (y0, groups, mach, types, label) => {
          const all = groups.map((gr) => gr.map(String)), cw = (t) => Math.max(30, t.length * 8.4 + 14);
          let t = label ? NX.label(pad, y0, label, LM) : '', yy = y0 + (label ? 18 : 0);
          if (wide) {
            let cap = 9, gw; const width = (c) => (gw = all.map((gr) => gr.slice(0, gr.length > c ? c - 1 : c).concat(gr.length > c ? [`+${gr.length - c + 1}`] : []).reduce((a, tt) => a + cw(tt) + 4, -4))).reduce((a, b) => a + b, 0) + 3 * 112 + 6 * 18;
            while (cap > 2 && width(cap) > aw) cap--;
            let x = pad;
            all.forEach((gr, gi) => {
              const shown = gr.length > cap ? gr.slice(0, cap - 1).concat([`+${gr.length - cap + 1}`]) : gr, gx = x;
              t += `<rect x="${gx - 4}" y="${yy + 50}" width="${Math.max(gw[gi], 30) + 8}" height="7" rx="3" fill="var(--kraft)"/>`;
              if (!gr.length) t += mono(gx + 4, yy + 39, '[]', { size: 14, fill: 'var(--mute)' });
              shown.forEach((tt, i) => { const w = cw(tt), last = gi === 3; t += chip(x, yy + 14, w, 32, tt, last ? ctx.color : tt[0] === '+' ? 'var(--tint)' : 'var(--sheet)', { size: 14 }); x += w + 4; });
              if (!gr.length) x += 30;
              if (types && s >= 2) t += mono(gx, yy + 76, types[gi], { size: 13, fill: 'var(--mute)' });
              if (gi < 3) { x += 14; const m = mach[gi]; t += NX.box(x, yy, 112, 58, '', { fill: 'var(--sheet)', stroke: 'var(--ink)', r: 10 }) + NX.label(x + 56, yy + 24, m[0], { size: 15 }) + mono(x + 56, yy + 45, m[1], { size: 13, anchor: 'middle', fill: 'var(--mute)' });
                if (m[2]) t += NX.sheet(x, yy + 66, 112, 26, { fill: 'var(--tint)', stroke: 'var(--red)', dash: '4 3', r: 5, shadow: false }) + mono(x + 56, yy + 84, m[2], { size: 13, anchor: 'middle', fill: 'var(--red)' });
                x += 112 + 18; }
            });
            return { s: t, h: (label ? 18 : 0) + (types && s >= 2 ? 84 : B ? 96 : 62) };
          }
          groups.forEach((gr, gi) => {
            const g2 = all[gi], fit = Math.max(2, Math.floor((aw - 40) / 38)), shown = g2.length > fit ? g2.slice(0, fit - 1).concat([`+${g2.length - fit + 1}`]) : g2;
            let x = pad + 40; t += mono(pad, yy + 21, ['in', '', '', 'out'][gi], { size: 13, fill: 'var(--mute)' });
            shown.forEach((tt) => { const w = cw(tt); t += chip(x, yy, w, 30, tt, gi === 3 ? ctx.color : tt[0] === '+' ? 'var(--tint)' : 'var(--sheet)', { size: 14 }); x += w + 4; });
            if (!g2.length) t += mono(x, yy + 20, '[]', { size: 14, fill: 'var(--mute)' });
            yy += 30 + 10;
            if (gi < 3) { const m = mach[gi]; t += NX.box(pad + 40, yy, 190, 34, '', { fill: 'var(--sheet)', stroke: 'var(--ink)', r: 8 }) + NX.label(pad + 52, yy + 22, m[0], { anchor: 'start', size: 14 }) + mono(pad + 220, yy + 22, m[1], { size: 13, anchor: 'end', fill: 'var(--mute)' });
              if (m[2]) t += mono(pad + 242, yy + 22, m[2], { size: 13, fill: 'var(--red)', weight: 700 }); else if (types && s >= 2) t += mono(pad + 242, yy + 22, '→ ' + types[gi + 1], { size: 13, fill: 'var(--mute)' });
              yy += 34 + 10; }
          });
          return { s: t, h: yy - y0 };
        };
        const code = words ? ['n = reduce(add, map(len,', '  filter(lambda w: len(w) > 2,', '         words)), 0)'] : wide ? ['total = reduce(add, map(square, filter(is_even, xs)), 0)'] : ['total = reduce(add, map(square,', '          filter(is_even, xs)), 0)'];
        o += NX.label(pad, y + 4, words ? 'Functional, on words: the same machines' : 'Functional: values flow through sealed machines', LM); y += 16;
        const cd2 = card(pad, y, wide ? Math.min(aw, 520) : aw, code.map((t) => ({ t, hl: s === 1 })), ctx.color, { size: wide ? 14 : 13 });
        o += cd2.s; y += cd2.h + 22;
        const numG = [ex === WORDS ? WORDS : xs, ex === WORDS ? WORDS.filter((w) => w.length > 2) : ev, ex === WORDS ? WORDS.filter((w) => w.length > 2).map((w) => w.length) : mapped, [ex === WORDS ? 13 : shownTot]];
        const numM = ex === WORDS ? [['filter', 'len(w) > 2'], ['map', 'len'], ['reduce', 'add']] : [['filter', 'is_even'], ['map', B ? 'square, out=[]' : 'square', B ? (wide ? `out keeps ${mapped.length}` : `keeps ${mapped.length}`) : ''], ['reduce', 'add']];
        if (B && !wide) numM[1][1] = 'square';
        const b1 = belt(y, numG, numM, ex === WORDS ? ['list[str]', 'list[str]', 'list[int]', 'int'] : ['list[int]', 'list[int]', 'list[int]', 'int'], '');
        o += b1.s; y += b1.h + 14;
        if (s === 2 && wide) { const wg = [WORDS, WORDS.filter((w) => w.length > 2), WORDS.filter((w) => w.length > 2).map((w) => w.length), [13]]; const b2 = belt(y, wg, [['filter', 'len(w) > 2'], ['map', 'len'], ['reduce', 'add']], ['list[str]', 'list[str]', 'list[int]', 'int'], 'The same machines on words: map turns str into int'); o += b2.s; y += b2.h + 10; }
        if (s === 3) {
          const vals = Array.from({ length: runs }, (_, i) => (B ? (i + 1) * tot : tot));
          o += NX.label(pad, y + 4, 'Runs with the same xs', LM);
          const tw = wide ? 132 : (aw - 16) / 3;
          vals.forEach((v, i) => { const same = v === vals[0], x = pad + (wide ? i : i % 3) * (tw + 8), yy = y + 16 + (wide ? 0 : Math.floor(i / 3) * 44); o += chip(x, yy, tw, 34, `run ${i + 1}: ${v}`, 'var(--sheet)', { size: 14, stroke: same ? 'var(--good)' : 'var(--red)', sw: 3, dash: same ? null : '5 4', ink: same ? 'var(--ink)' : 'var(--red)' }); });
          y += 16 + (wide ? 44 : Math.ceil(runs / 3) * 44) + 6;
        }
        ctx.setH(y + 4);
        ctx.draw(o);
        let say;
        if (s === 1) say = B ? `First run: still ${tot}, because the hidden list starts empty. Step 4 runs it again.` : `filter kept ${ev.join(', ') || 'nothing'}; map made ${sq.join(', ') || 'nothing'}; reduce added them: ${tot}. xs is unchanged.`;
        else if (s === 2) say = 'Same machines on words: filter kept 3 of 4, map turned them into lengths 5, 3, 5, and reduce gave 13.';
        else { const vals = Array.from({ length: runs }, (_, i) => (B ? (i + 1) * tot : tot)); say = B ? `Run ${runs}: ${vals[runs - 1]}. map kept old results, so the same xs gave ${vals.join(', ')}.` : `Run ${runs}: ${tot} again. Same input, same output, every time.`; }
        ctx.say(say);
      }
      return { render: paint, onStep(i) { k = 1; if (i === 0) play(); }, onBreak() { runs = 3; } };
    },
  });
})();

/* NEXUS-CS lessons: Networks & Hardware (net.*). One NX.register per skill node. */
(function () {
  'use strict';
  /* ---- local helpers (kept inside this closure so no globals leak) ---- */
  const lab = NX.label;
  const mono = (x, y, t, o = {}) => NX.label(x, y, t, Object.assign({ font: 'm', size: 14 }, o));
  const tw = (t, s = 15, m) => String(t).length * s * (m ? 0.61 : 0.6);
  const ln = (x1, y1, x2, y2, c = 'var(--line)', w = 2, d) => `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${c}" stroke-width="${w}" stroke-linecap="round"${d ? ` stroke-dasharray="${d}"` : ''}/>`;
  const pl = (pts, c, w = 3, o = {}) => `<polyline points="${pts.map((p) => p.map((v) => Math.round(v * 10) / 10).join(',')).join(' ')}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"${o.d ? ` stroke-dasharray="${o.d}"` : ''}${o.op != null ? ` opacity="${o.op}"` : ''}/>`;
  const rc = (x, y, w, h, fill, o = {}) => `<rect x="${x}" y="${y}" width="${Math.max(0, w)}" height="${Math.max(0, h)}" rx="${o.r ?? 4}" fill="${fill}"${o.stroke ? ` stroke="${o.stroke}" stroke-width="${o.sw || 2}"` : ''}${o.d ? ` stroke-dasharray="${o.d}"` : ''}${o.op != null ? ` opacity="${o.op}"` : ''}/>`;
  /* a coloured tag with readable text */
  const chip = (x, y, text, fill, o = {}) => { const s = o.size || 13, w = o.w || tw(text, s, o.m) + 14, h = o.h || 22; return { w, m: rc(x, y, w, h, fill, { r: o.r ?? 6 }) + NX.label(x + w / 2, y + h / 2 + s * 0.36, text, { size: s, fill: fill[0] === '#' ? NX.onCol(fill) : 'var(--ink)', halo: false, font: o.m ? 'm' : 't' }) }; };
  /* show / hide a control made with ctx.slider / ctx.input / ctx.button */
  const vis = (el, on) => { const p = (el && (el.closest('label,form') || el)); if (p) p.style.display = on ? '' : 'none'; };
  const setSlider = (inp, v) => { inp.value = v; inp.dispatchEvent(new Event('input')); };
  const ip2s = (n) => [24, 16, 8, 0].map((s) => (n >>> s) & 255).join('.');
  const s2ip = (t) => { const p = String(t).trim().split('.'); if (p.length !== 4 || p.some((q) => !/^\d{1,3}$/.test(q) || +q > 255)) return null; return p.reduce((a, q) => (a * 256 + +q) >>> 0, 0); };
  const maskOf = (p) => (p === 0 ? 0 : (0xffffffff << (32 - p)) >>> 0);

  /* =====================================================================
     net.cpu
     ===================================================================== */
  NX.register({
    id: 'net.cpu',
    title: 'How a CPU runs a program, one tick at a time',
    hook: 'A one-cook paper kitchen: a bookmark marks the next recipe card on the shelf, the cook reads it, two trays hold the ingredients, and a mixer combines them.',
    steps: [
      { t: 'Fetch: the program counter points', x: 'The program counter (PC) holds the address of the next instruction. The CPU copies that memory cell across the bus into the instruction register (IR) and moves the PC on by one.' },
      { t: 'Decode: read the card', x: 'The control unit splits the instruction into an operation and its operands, then opens the right paths. LOAD A,[8] means: copy memory cell 8 into register A.' },
      { t: 'Execute: the ALU does the arithmetic', x: 'For ADD, registers A and B feed the arithmetic logic unit (ALU). It adds them and sets two flags: Z when the result is zero, C when the sum carried out of the top bit.' },
      { t: 'Write back: results live in registers', x: 'The ALU remembers nothing. Its output is written into register A before the next instruction drives new inputs. Registers sit inside the core; memory is a slower trip across the bus, which is why caches exist in between.' },
      { t: 'Flags steer, ticks add up', x: 'JC jumps only if the carry flag is set, so an overflow skips the STORE. Each instruction here costs about four ticks, so run time is instructions × ticks each ÷ clock rate: clock speed is only one of three factors.' },
    ],
    brk: { label: 'ignore the carry flag', x: '200 + 70 = 270 needs 9 bits. The 8-bit register keeps only the low 8 bits, 14, and sets C, but without the JC check the program stores 14 as the total. Counters and prices wrap silently like this in real code.' },
    mount(ctx) {
      let a = 100, b = 70, pos = 0, T = null;
      const OK = [['LOAD', 'A', 8], ['LOAD', 'B', 9], ['ADD', 'A', 'B'], ['JC', 6], ['STORE', 'A', 10], ['HALT'], ['ERR']];
      const BAD = [['LOAD', 'A', 8], ['LOAD', 'B', 9], ['ADD', 'A', 'B'], ['STORE', 'A', 10], ['HALT']];
      const txt = (i) => (!i ? '' : i[0] === 'LOAD' || i[0] === 'STORE' ? `${i[0]} ${i[1]},[${i[2]}]` : i[0] === 'ADD' ? 'ADD A,B' : i[0] === 'JC' ? `JC ${i[1]}` : i[0]);
      const fields = (i) => (i[0] === 'LOAD' || i[0] === 'STORE' ? [i[0], i[1], `[${i[2]}]`] : i[0] === 'ADD' ? ['ADD', 'A', 'B'] : i[0] === 'JC' ? ['JC', String(i[1])] : [i[0]]);
      const dec = (i) => ({ LOAD: `copy memory cell ${i[2]} into register ${i[1]}`, STORE: `copy register ${i[1]} into memory cell ${i[2]}`, ADD: 'add A and B in the ALU, result into A', JC: `jump to ${i[1]} only if the carry flag is set`, HALT: 'stop', ERR: 'stop and report an overflow' }[i[0]]);
      const bin = (v) => v.toString(2).padStart(8, '0').replace(/^(....)/, '$1 ');
      function sim() {
        const prog = ctx.broken ? BAD : OK, mem = Array(11).fill(null), R = { A: 0, B: 0 }, S = [];
        prog.forEach((p, k) => (mem[k] = p)); mem[8] = a; mem[9] = b; mem[10] = 0;
        let pc = 0, Z = 0, C = 0;
        const snap = (stage, ins, e) => S.push(Object.assign({ stage, ins, pc, A: R.A, B: R.B, Z, C, m10: mem[10] }, e));
        for (let g = 0; g < 8; g++) {
          const ins = mem[pc], at = pc, op = ins[0]; pc++;
          snap(0, ins, { at, path: ['m' + at, 'ir'], val: txt(ins), note: `Fetch: PC was ${at}, so IR ← "${txt(ins)}" and PC moves to ${pc}.` });
          snap(1, ins, { note: `Decode: ${txt(ins)} means ${dec(ins)}.` });
          if (op === 'HALT' || op === 'ERR') { snap(2, ins, { end: op, note: op === 'ERR' ? 'Execute: ERR stops the program and reports the overflow. Cell 10 is never touched.' : 'Execute: HALT. The program is done.' }); break; }
          if (op === 'LOAD') { const v = mem[ins[2]]; snap(2, ins, { path: ['m' + ins[2], 'r' + ins[1]], val: v, note: `Execute: memory cell ${ins[2]} sends ${v} across the bus.` }); R[ins[1]] = v; snap(3, ins, { hot: 'r' + ins[1], note: `Write back: register ${ins[1]} ← ${v}.` }); }
          if (op === 'ADD') { const s = R.A + R.B, o = s & 255, c = s > 255 ? 1 : 0, alu = { x: R.A, y: R.B, s, o, c }; snap(2, ins, { alu, note: `Execute: ALU ${R.A} + ${R.B} = ${s}${c ? `, which needs 9 bits: 8 bits keep ${o} and the carry is 1` : ''}.` }); R.A = o; Z = o === 0 ? 1 : 0; C = c; snap(3, ins, { alu, wb: 1, hot: 'rA', note: `Write back: A ← ${o}, flags Z=${Z} C=${C}. The ALU itself keeps nothing.` }); }
          if (op === 'JC') { snap(2, ins, { hot: 'fl', note: `Execute: check the carry flag: C = ${C}.` }); if (C) pc = ins[1]; snap(3, ins, { hot: 'pc', note: C ? `Write back: PC ← ${ins[1]}, jumping over the STORE.` : `Write back: no carry, so PC stays at ${pc} and the STORE runs.` }); }
          if (op === 'STORE') { const v = R[ins[1]]; snap(2, ins, { path: ['r' + ins[1], 'm' + ins[2]], val: v, note: `Execute: register ${ins[1]} sends ${v} toward cell ${ins[2]}.` }); mem[ins[2]] = v; snap(3, ins, { hot: 'm' + ins[2], note: `Write back: memory cell ${ins[2]} ← ${v}.` }); }
        }
        return { S, prog };
      }
      const trace = () => T || (T = sim());
      const defPos = (s) => { const S = trace().S, i = S.findIndex((q) => q.ins[0] === 'ADD' && q.stage === 2); return [0, 1, i, i + 1, S.length - 1][s]; };
      const sa = ctx.slider('Cell 8', 0, 255, a, (v) => { a = v; T = null; ctx.redraw(); });
      const sb = ctx.slider('Cell 9', 0, 255, b, (v) => { b = v; T = null; ctx.redraw(); });
      ctx.button('Tick', () => { const n = trace().S.length; pos = pos + 1 >= n ? 0 : pos + 1; ctx.redraw(); }, { primary: true });
      ctx.button('Run to end', () => { const n = trace().S.length, p0 = pos >= n - 1 ? 0 : pos; ctx.tween((n - 1 - p0) * 240, (t) => { pos = p0 + Math.round(t * (n - 1 - p0)); paint(); }); });
      ctx.button('Restart', () => { pos = 0; ctx.redraw(); });

      function paint() {
        const W = ctx.w, wide = W >= NX.WIDE, pad = wide ? 24 : 14, { S, prog } = trace();
        pos = NX.clamp(pos, 0, S.length - 1);
        const q = S[pos], st = q.stage, op = q.ins[0], g = {};
        if (wide) {
          const cw = Math.round(W * 0.56);
          Object.assign(g, { py: 14, pc: [pad + 20, 96, 100, 58], ir: [pad + 136, 96, cw - 156, 58], busY: 182, rA: [pad + 40, 208, 170, 70], rB: [pad + 250, 208, 170, 70], alu: { cx: pad + 230, top: 316, w: 230, h: 64 }, fl: [pad + 440, 316, 150, 64], zone: [pad, 78, cw, 352] });
          g.mem = { x: pad + cw + 78, y: 96, w: W - 2 * pad - cw - 78 - 52, rh: 27 }; g.mbx = g.mem.x - 26; ctx.setH(448);
        } else {
          const x0 = pad + 16, iw = W - x0 - pad, rw = (iw - 14) / 2;
          Object.assign(g, { py: 10, pc: [x0, 62, 72, 54], ir: [x0 + 82, 62, iw - 82, 54], busY: 136, rA: [x0, 154, rw, 64], rB: [x0 + rw + 14, 154, rw, 64], alu: { cx: x0 + 96, top: 244, w: 184, h: 54 }, fl: [W - pad - 118, 244, 118, 54] });
          g.mem = { x: x0, y: 360, w: iw - 46, rh: 23 }; g.mbx = pad + 3; ctx.setH(g.mem.y + 11 * g.mem.rh + 12);
        }
        let o = '';
        /* stage pills */
        const names = wide ? ['Fetch', 'Decode', 'Execute', 'Write back'] : ['Fetch', 'Decode', 'Execute', 'Write'], pw = wide ? 128 : (W - 2 * pad - 18) / 4;
        names.forEach((nm, k) => { o += NX.box(pad + k * (pw + 6), g.py, pw, 32, nm, { fill: k === st ? ctx.color : 'var(--sheet)', stroke: k === st ? null : 'var(--line)', size: wide ? 15 : 13, r: 16 }); });
        if (wide) o += lab(W - pad, g.py + 22, `Tick ${pos + 1} of ${S.length}`, { anchor: 'end', size: 15 }) + NX.zone(...g.zone, 'CPU core: the counter');
        /* the bus: one shared road between core and memory */
        const rowY = (k) => g.mem.y + k * g.mem.rh + g.mem.rh / 2;
        o += ln(wide ? pad + 30 : pad + 3, g.busY, g.mbx, g.busY, 'var(--kraft)', 7) + ln(g.mbx, g.busY, g.mbx, rowY(10), 'var(--kraft)', 7);
        for (let k = 0; k < 11; k++) o += ln(g.mbx, rowY(k), g.mem.x, rowY(k), 'var(--kraft)', 2);
        if (wide) o += lab(pad + 34, g.busY - 10, 'bus: one shared road', { anchor: 'start', size: 13, fill: 'var(--mute)' });
        /* boxes */
        const hotK = q.hot || (q.path && q.path[1]) || '';
        const box = (b, name, val, sub, hot, vs) => { const f = hot ? ctx.color : 'var(--sheet)', ink = hot ? NX.onCol(ctx.color) : 'var(--ink)'; return NX.sheet(b[0], b[1], b[2], b[3], { fill: f, stroke: hot ? null : 'var(--line)' }) + lab(b[0] + 8, b[1] + 17, name, { anchor: 'start', size: 13, fill: hot ? ink : 'var(--mute)', halo: false }) + lab(b[0] + b[2] / 2 + (wide ? 8 : 6), b[1] + (sub ? 38 : 40), String(val), { size: vs || 24, font: 'd', fill: ink, halo: false }) + (sub ? mono(b[0] + b[2] / 2 + 6, b[1] + b[3] - 9, sub, { size: 13, fill: ink, halo: false }) : ''); };
        o += box(g.pc, 'PC', q.pc, '', st === 0 || hotK === 'pc');
        /* IR: plain text, or split into fields while decoding */
        const ir = g.ir;
        o += NX.sheet(ir[0], ir[1], ir[2], ir[3], { fill: st === 0 ? ctx.color : 'var(--sheet)', stroke: st === 0 ? null : 'var(--line)' }) + lab(ir[0] + 8, ir[1] + 17, wide ? 'IR: the card being read' : 'IR', { anchor: 'start', size: 13, fill: st === 0 ? NX.onCol(ctx.color) : 'var(--mute)', halo: false });
        if (st === 1) { const fs = fields(q.ins), cw2 = fs.map((f) => tw(f, 15, 1) + 16), tot = cw2.reduce((s, v) => s + v, 0) + 6 * (fs.length - 1); let x = ir[0] + ir[2] / 2 - tot / 2 + (wide ? 0 : 10); fs.forEach((f, k) => { const c = chip(x, ir[1] + 24, f, [ctx.color, NX.PALETTE[3], NX.PALETTE[1]][k], { size: 15, m: 1, w: cw2[k], h: 26 }); o += c.m; x += cw2[k] + 6; }); }
        else o += mono(ir[0] + ir[2] / 2 + (wide ? 0 : 10), ir[1] + 42, txt(q.ins), { size: wide ? 19 : 16, fill: st === 0 ? NX.onCol(ctx.color) : 'var(--ink)', halo: false });
        o += box(g.rA, 'Register A', q.A, bin(q.A), hotK === 'rA');
        o += box(g.rB, 'Register B', q.B, bin(q.B), hotK === 'rB');
        /* ALU */
        const A = g.alu, aluOn = st === 2 && op === 'ADD', cA = g.rA[0] + g.rA[2] / 2, cB = g.rB[0] + g.rB[2] / 2;
        o += pl([[cA, g.rA[1] + g.rA[3]], [A.cx - A.w * 0.3, A.top]], aluOn ? ctx.color : 'var(--line)', aluOn ? 4 : 2.5) + pl([[cB, g.rB[1] + g.rB[3]], [A.cx + A.w * 0.3, A.top]], aluOn ? ctx.color : 'var(--line)', aluOn ? 4 : 2.5);
        const ap = [[A.cx - A.w / 2, A.top], [A.cx - 20, A.top], [A.cx, A.top + 15], [A.cx + 20, A.top], [A.cx + A.w / 2, A.top], [A.cx + A.w / 2 - 40, A.top + A.h], [A.cx - A.w / 2 + 40, A.top + A.h]];
        o += `<polygon points="${ap.map((p) => p.join(',')).join(' ')}" fill="var(--shade)" transform="translate(4,5)"/><polygon points="${ap.map((p) => p.join(',')).join(' ')}" fill="${aluOn ? ctx.color : 'var(--tint)'}" stroke="var(--line)" stroke-width="2"/>`;
        o += lab(A.cx, A.top + A.h * 0.62 + 4, aluOn ? `${q.alu.x} + ${q.alu.y}` : 'ALU: the mixer', { size: aluOn ? 18 : 14, font: aluOn ? 'd' : 't', fill: aluOn ? NX.onCol(ctx.color) : 'var(--mute)', halo: false });
        if (q.alu) {
          const ov = q.alu.c, t = ov ? `= ${q.alu.s} → keeps ${q.alu.o}` : `= ${q.alu.s}`;
          o += lab(A.cx, A.top + A.h + 22, t, { size: 15, fill: ov ? 'var(--red)' : 'var(--ink)' });
          if (q.wb) o += NX.arrow(A.cx - A.w / 2 + 22, A.top + A.h * 0.5, g.rA[0] + 20, g.rA[1] + g.rA[3] + 4, { color: ctx.color, width: 4, curve: -18 }) + lab(g.rA[0] + 2, A.top + A.h + 2, 'write back', { anchor: 'start', size: 13, fill: ctx.color });
        }
        /* flags */
        const F = g.fl, fhot = hotK === 'fl';
        o += NX.sheet(F[0], F[1], F[2], F[3], { fill: 'var(--sheet)', stroke: fhot ? ctx.color : 'var(--line)', sw: fhot ? 4 : 2 }) + lab(F[0] + 8, F[1] + 17, 'Flags', { anchor: 'start', size: 13, fill: 'var(--mute)', halo: false });
        [['Z', q.Z], ['C', q.C]].forEach(([n, v], k) => { const x = F[0] + 20 + k * (F[2] / 2 - 4), y = F[1] + F[3] - 18; o += `<circle cx="${x}" cy="${y}" r="8" fill="${v ? (n === 'C' ? 'var(--red)' : ctx.color) : 'var(--tint)'}" stroke="var(--line)" stroke-width="2"/>` + lab(x + 12, y + 5, `${n}=${v}`, { anchor: 'start', size: 14, halo: false }); });
        /* memory shelf */
        o += lab(g.mem.x, g.mem.y - 10, 'Memory: the shelf', { anchor: 'start', size: 14, fill: 'var(--mute)' });
        for (let k = 0; k < 11; k++) {
          const y = g.mem.y + k * g.mem.rh, ins = prog[k], val = k === 8 ? a : k === 9 ? b : k === 10 ? q.m10 : ins ? txt(ins) : '';
          const hot = (q.path && (q.path[0] === 'm' + k || q.path[1] === 'm' + k)) || q.hot === 'm' + k || (q.end && q.at === k);
          const bad = k === 10 && ctx.broken && pos === S.length - 1 && a + b > 255;
          o += rc(g.mem.x, y + 1, g.mem.w, g.mem.rh - 3, hot ? ctx.color : k >= 8 ? 'var(--tint)' : 'var(--sheet)', { stroke: bad ? 'var(--red)' : 'var(--line)', sw: bad ? 3 : 1.5 });
          o += lab(g.mem.x + 16, y + g.mem.rh / 2 + 5, String(k), { size: 13, fill: hot ? NX.onCol(ctx.color) : 'var(--mute)', halo: false });
          o += mono(g.mem.x + 36, y + g.mem.rh / 2 + 5, String(val), { anchor: 'start', size: wide ? 14 : 13, fill: hot ? NX.onCol(ctx.color) : bad ? 'var(--red)' : 'var(--ink)', halo: false });
          if (k === 10) o += lab(g.mem.x + g.mem.w - 8, y + g.mem.rh / 2 + 5, bad ? `true sum ${a + b}` : 'total', { anchor: 'end', size: 13, fill: bad ? 'var(--red)' : hot ? NX.onCol(ctx.color) : 'var(--mute)', halo: false });
          if (k === q.pc && !q.end) o += `<polygon points="${g.mem.x + g.mem.w + 6},${y + g.mem.rh / 2 - 1} ${g.mem.x + g.mem.w + 16},${y + 6} ${g.mem.x + g.mem.w + 16},${y + g.mem.rh - 8}" fill="${ctx.color}"/>` + lab(g.mem.x + g.mem.w + 20, y + g.mem.rh / 2 + 4, 'PC', { anchor: 'start', size: 13, fill: ctx.color });
        }
        /* the active transfer, routed along the bus */
        if (q.path) {
          const chain = (key) => { if (key[0] === 'm') { const y = rowY(+key.slice(1)); return [[g.mem.x, y], [g.mbx, y], [g.mbx, g.busY]]; } const bx = key === 'ir' ? g.ir : key === 'rA' ? g.rA : g.rB, cx = key === 'ir' ? bx[0] + bx[2] - 34 : bx[0] + bx[2] / 2; return [[cx, key === 'ir' ? bx[1] + bx[3] : bx[1]], [cx, g.busY]]; };
          const pts = chain(q.path[0]).concat(chain(q.path[1]).reverse()), n = pts.length;
          o += pl(pts.slice(0, n - 1), ctx.color, 4) + NX.arrow(pts[n - 2][0], pts[n - 2][1], pts[n - 1][0], pts[n - 1][1], { color: ctx.color, width: 4 });
          const px = (g.mbx + chain(q.path[0][0] === 'm' ? q.path[1] : q.path[0])[0][0]) / 2, cw3 = tw(q.val, 14, 1) + 14;
          o += chip(NX.clamp(px - cw3 / 2, pad, W - pad - cw3), g.busY - 12, String(q.val), ctx.color, { size: 14, m: 1, h: 24 }).m;
        }
        if (ctx.broken && pos === S.length - 1 && a + b > 255) o += NX.crack(wide ? g.mem.x + g.mem.w + 26 : W - pad - 14, rowY(10), 0.7);
        if (!ctx.broken && q.end === 'ERR') o += NX.tick(wide ? g.mem.x + g.mem.w + 26 : W - pad - 14, rowY(6), 0.8);
        ctx.draw(o);
        const done = pos === S.length - 1;
        ctx.say(`Tick ${pos + 1}/${S.length}. ${q.note}${done ? ` ${S.length} ticks: ${S.length} ns at 1 GHz, ${(S.length / 3).toFixed(1)} ns at 3 GHz.` : ''}`);
      }
      return {
        render: paint,
        onStep(i) { pos = defPos(i); },
        onBreak(on) { T = null; if (on) { setSlider(sa, 200); setSlider(sb, 70); } pos = defPos(ctx.step); },
      };
    },
  });

  /* =====================================================================
     net.layers
     ===================================================================== */
  NX.register({
    id: 'net.layers',
    title: 'How data rides down the stack in nested envelopes',
    hook: 'Posting a letter through a building of mailrooms: each floor slips it into its own envelope with its own address, and the matching floor at the other end opens only that envelope.',
    steps: [
      { t: 'The application writes the letter', x: 'The browser writes an HTTP request: plain text naming the page it wants. HTTP only describes the conversation between browser and server, not how the bytes travel.' },
      { t: 'Transport adds ports and numbers', x: 'TCP wraps the request in a 20-byte header with port numbers (which program) and a sequence number (which byte). HTTP and TCP are separate layers: one is the letter, the other the tracked envelope.' },
      { t: 'Network adds IP addresses', x: 'IP wraps the segment in another 20-byte header holding the source and destination IP addresses and a hop limit called TTL. This is the envelope routers read.' },
      { t: 'Link adds MAC addresses, then bits', x: 'Ethernet wraps the packet in a frame addressed to the next device on this wire, plus a 4-byte checksum. The physical layer sends the frame as voltage or light pulses.' },
      { t: 'A router opens only two envelopes', x: 'The router strips the frame, reads the destination IP, lowers TTL by one and wraps the packet in a fresh frame for the next wire. A switch stops one floor lower: it reads only the Ethernet header.' },
      { t: 'The receiver unwraps going up', x: 'Each layer on the server removes the header its peer added and hands the rest up. The internet runs this TCP/IP stack; the seven-layer OSI model is the reference map that gives layers their numbers.' },
    ],
    brk: { label: 'tear off the IP envelope', x: 'With no IP header the router has no destination address and no TTL, so it cannot choose a next hop and discards the frame. Every layer relies on the header its peer expects; none can be skipped.' },
    mount(ctx) {
      let path = '/menu', fp = 0;
      const COL = { http: NX.PALETTE[2], tcp: NX.PALETTE[3], ip: ctx.color, eth: NX.PALETTE[1], phy: NX.PALETTE[7] };
      const LAY = [['Application', 'HTTP', 7, 'http'], ['Transport', 'TCP', 4, 'tcp'], ['Network', 'IP', 3, 'ip'], ['Link', 'Ethernet', 2, 'eth'], ['Physical', 'signals', 1, 'phy']];
      const J = [[0, 0], [0, 1], [0, 2], [0, 3], [0, 4], [1, 4], [1, 3], [1, 2], [1, 3], [1, 4], [2, 4], [2, 3], [2, 2], [2, 1], [2, 0]];
      const DEF = [0, 1, 2, 4, 7, 14], SZ = { tcp: 20, ip: 20, eth: 18 };
      const req = () => `GET ${path} HTTP/1.1\r\nHost: shop.example\r\n\r\n`;
      const last = () => (ctx.broken ? 7 : J.length - 1);
      const wraps = (p) => { const [c, li] = J[p]; let w = c === 1 && li === 2 ? ['ip', 'tcp', 'http'] : ['eth', 'ip', 'tcp', 'http'].slice(3 - Math.min(li, 3)); return ctx.broken ? w.map((k) => (k === 'ip' ? 'torn' : k)) : w; };
      const head = (k, p) => ({ eth: p >= 8 ? 'to server …:c3, from router …:b2' : 'to router …:b1, from laptop …:a7', ip: `192.0.2.10 → 203.0.113.80, TTL ${p >= 7 ? 63 : 64}`, tcp: 'port 49152 → 80, seq 1', torn: 'IP envelope torn off' }[k]);
      ctx.input('Page path', 'page path, e.g. /about', (v) => { v = v.replace(/[^a-zA-Z0-9/_.-]/g, '').slice(0, 14); if (!v) return; path = v[0] === '/' ? v : '/' + v; ctx.redraw(); }, { button: 'Write request' });
      ctx.button('Send it', () => { const e = last(); ctx.tween(e * 330, (t) => { fp = t * e; paint(); }); }, { primary: true });

      function env(x, y, w, list, p, wide) {
        const k = list[0], s = wide ? 14 : 13;
        if (k === 'http') {
          const c = chip(x + 8, y + 8, 'HTTP', COL.http), tx = wide ? x + c.w + 18 : x + 10, h = wide ? 56 : 74, t0 = wide ? y + 24 : y + 48;
          return { h, m: NX.sheet(x, y, w, h, { stroke: COL.http, sw: 2.5 }) + c.m + mono(tx, t0, `GET ${path} HTTP/1.1`, { anchor: 'start', size: s, halo: false }) + mono(tx, t0 + 19, 'Host: shop.example', { anchor: 'start', size: s, halo: false }) };
        }
        const torn = k === 'torn', c = torn ? { w: 0, m: '' } : chip(x + 8, y + 8, LAY.find((l) => l[3] === k)[1], COL[k]);
        const lines = NX.wrap(head(k, p), Math.floor((w - c.w - 30) / (s * 0.6))), hh = 16 + lines.length * 18;
        const inner = env(x + 12, y + hh, w - 24, list.slice(1), p, wide), h = hh + inner.h + 10;
        const box = torn ? rc(x, y, w, h, 'none', { stroke: 'var(--red)', sw: 2.5, d: '8 6', r: 6 }) : NX.sheet(x, y, w, h, { stroke: COL[k], sw: 2.5 });
        return { h, m: box + c.m + lines.map((t, i) => lab(x + c.w + (torn ? 10 : 18), y + 24 + i * 18, t, { anchor: 'start', size: s, halo: false, fill: torn ? 'var(--red)' : 'var(--ink)' })).join('') + inner.m };
      }

      function paint() {
        const W = ctx.w, wide = W >= NX.WIDE, pad = wide ? 24 : 14, gap = wide ? 0 : 8;
        const cw = wide ? 230 : (W - 2 * pad - 2 * gap) / 3, cx = wide ? [pad, W / 2 - cw / 2, W - pad - cw] : [0, 1, 2].map((i) => pad + i * (cw + gap));
        const bh = wide ? 38 : 40, y0 = wide ? 40 : 34, by = (li) => y0 + li * (bh + 5), p = NX.clamp(Math.round(fp), 0, last()), s = ctx.step;
        let o = '';
        const titles = wide ? ['Laptop 192.0.2.10', 'Router', 'Server 203.0.113.80'] : ['Laptop', 'Router', 'Server'];
        titles.forEach((t, c) => { o += lab(cx[c] + cw / 2, c === 1 ? by(2) - 10 : y0 - 12, t, { size: wide ? 15 : 14 }); });
        /* the wire */
        const pb = by(4) + bh, wy = pb + 12, mid = (c) => cx[c] + cw / 2;
        o += `<path d="M${mid(0)},${pb} V${wy} H${mid(1)} V${pb} M${mid(1)},${pb} V${wy} H${mid(2)} V${pb}" fill="none" stroke="var(--kraft)" stroke-width="5"/>`;
        /* peer conversations */
        if (s >= 5 && !ctx.broken) LAY.forEach((l, li) => { const y = by(li) + bh / 2; if (li < 2) o += ln(cx[0] + cw, y, cx[2], y, COL[l[3]], 2.5, '6 6'); else { o += ln(cx[0] + cw, y, cx[1], y, COL[l[3]], 2.5, '6 6') + ln(cx[1] + cw, y, cx[2], y, COL[l[3]], 2.5, '6 6'); } });
        if (s >= 5 && !ctx.broken && wide) o += lab(W / 2, by(0) + bh / 2 - 6, 'same layer talks to same layer', { size: 13, fill: 'var(--mute)' });
        /* the three stacks */
        [0, 1, 2].forEach((c) => LAY.forEach((l, li) => {
          if (c === 1 && li < 2) return;
          const x = cx[c], y = by(li), on = J[p][0] === c && J[p][1] === li, f = on ? COL[l[3]] : 'var(--sheet)', ink = on ? NX.onCol(COL[l[3]]) : 'var(--ink)';
          o += NX.sheet(x, y, cw, bh, { fill: f, stroke: on ? null : 'var(--line)' }) + rc(x + 3, y + 3, 6, bh - 6, COL[l[3]], { r: 3 });
          if (wide) o += lab(x + 26, y + bh / 2 + 5, String(l[2]), { size: 13, fill: on ? ink : 'var(--mute)', halo: false }) + lab(x + 42, y + bh / 2 + 5, `${l[0]} · ${l[1]}`, { anchor: 'start', size: 15, fill: ink, halo: false });
          else o += lab(x + 15, y + 17, l[0], { anchor: 'start', size: 13, fill: ink, halo: false }) + lab(x + 15, y + 34, `L${l[2]} ${l[1]}`, { anchor: 'start', size: 13, fill: on ? ink : 'var(--mute)', halo: false, weight: 600 });
        }));
        /* the packet token, sliding between bands */
        const at = (i) => { const [c, li] = J[i]; return [cx[c] + cw - (wide ? 26 : 18), by(li) + bh / 2]; };
        const f0 = Math.floor(fp), f1 = Math.min(last(), f0 + 1), A = at(NX.clamp(f0, 0, last())), B = at(f1), tt = fp - f0;
        const px = NX.lerp(A[0], B[0], tt), py = NX.lerp(A[1], B[1], tt), ew = wide ? 30 : 24, eh = wide ? 20 : 16;
        if (wide) o += rc(px - ew / 2 + 3, py - eh / 2 + 4, ew, eh, 'var(--shade)', { r: 3 }) + rc(px - ew / 2, py - eh / 2, ew, eh, 'var(--sheet)', { stroke: 'var(--ink)', sw: 2, r: 3 }) + pl([[px - ew / 2 + 2, py - eh / 2 + 2], [px, py + 1], [px + ew / 2 - 2, py - eh / 2 + 2]], 'var(--ink)', 1.8);
        if (ctx.broken && p === 7) o += NX.crack(cx[1] + cw - (wide ? 26 : 16), by(2) + bh / 2, wide ? 0.9 : 0.6) + lab(cx[1] + cw / 2, by(1) + 10, wide ? 'dropped: no IP header' : 'dropped', { size: 14, fill: 'var(--red)' });
        /* zoom: the envelope as it is right now */
        const ey = wy + (wide ? 44 : 40), ewd = Math.min(620, W - 2 * pad), ex = (W - ewd) / 2, list = wraps(p), [c0, li0] = J[p];
        o += lab(ex, ey - 12, `Zoom: the packet at the ${['laptop', 'router', 'server'][c0]}'s ${LAY[li0][0].toLowerCase()} layer`, { anchor: 'start', size: wide ? 15 : 13, fill: 'var(--mute)' });
        const E = env(ex, ey, ewd, list, p, wide);
        o += E.m;
        const n = req().length, parts = [`HTTP ${n} B`].concat(['tcp', 'ip', 'eth'].filter((k) => list.includes(k)).map((k) => `${k === 'eth' ? 'Ethernet' : k.toUpperCase()} ${SZ[k]}`));
        const tot = n + ['tcp', 'ip', 'eth'].filter((k) => list.includes(k)).reduce((a, k) => a + SZ[k], 0);
        const bl = `${parts.join(' + ')}${parts.length > 1 ? ` = ${tot} bytes` : ''}${li0 === 4 ? ` = ${tot * 8} bits` : ''}`;
        const bls = NX.wrap(bl, Math.floor(ewd / (wide ? 8.4 : 7.8)));
        bls.forEach((t, i) => { o += lab(ex, ey + E.h + 26 + i * 18, t, { anchor: 'start', size: wide ? 14 : 13 }); });
        ctx.setH(ey + E.h + 26 + bls.length * 18 + 8);
        ctx.draw(o);
        const cap = [`Laptop: the browser writes a ${n}-byte request for ${path}.`, `TCP adds 20 bytes: ports 49152 → 80 and sequence number 1.`, ctx.broken ? 'IP should add its 20-byte header here, but it is torn off.' : 'IP adds 20 bytes: from 192.0.2.10 to 203.0.113.80, TTL 64.', `Ethernet adds 14 header bytes and a 4-byte checksum: ${tot} bytes, addressed to the router's MAC.`, `${tot * 8} bits leave the laptop as signals.`, 'The router receives the signals.', 'Router link layer: checksum is good, frame removed.',
          ctx.broken ? 'Router network layer: there is no IP header to read, so the frame is dropped.' : 'Router network layer: destination 203.0.113.80, TTL 64 → 63, next hop chosen.', 'Router wraps the packet in a new frame for the next wire: new MACs, same IP header.', 'New signals leave on the next wire.', 'Server receives the signals.', 'Server link layer: addressed to my MAC, frame removed.', 'Server IP layer: 203.0.113.80 is me, IP header removed.', 'Server TCP layer: port 80, byte 1, header removed.', `Server: the web app reads "GET ${path}". Every header has been opened by its peer.`];
        ctx.say(cap[p]);
      }
      return { render: paint, onStep(i) { fp = Math.min(DEF[i], last()); }, onBreak() { fp = Math.min(DEF[ctx.step], last()); } };
    },
  });
  /* =====================================================================
     net.physical
     ===================================================================== */
  NX.register({
    id: 'net.physical',
    title: 'How bits travel through copper, glass and air',
    hook: 'Three roads for the same bits: a copper lane where street noise bleeds in, a glass tunnel whose walls act as perfect mirrors, and an open square where only one person can speak at a time.',
    steps: [
      { t: 'Copper: bits ride as voltages', x: 'The transmitter sends each bit as a voltage level. Motors and nearby cables add noise, and when a sample lands on the wrong side of the threshold the receiver reads the wrong bit.' },
      { t: 'Twisted pairs cancel the noise', x: 'Ethernet sends a signal and its mirror image on two wires twisted together, so outside noise hits both almost equally. The receiver subtracts one from the other: the signal doubles and the shared noise cancels.' },
      { t: 'Glass traps light by total internal reflection', x: 'Fibre has a glass core inside glass with a slightly lower refractive index. Light meeting the wall at a grazing enough angle cannot escape and reflects completely. Light ignores electrical noise, so fibre runs for kilometres.' },
      { t: 'Single-mode fibre goes the distance', x: 'In a wide multimode core, steep and straight paths arrive at different times and smear each pulse, which keeps 10 Gb/s links to a few hundred metres. A 9-micrometre single-mode core leaves one path and carries 10 km and more.' },
      { t: 'Wi-Fi: one channel, one talker at a time', x: 'Every laptop on a Wi-Fi channel shares the same air. Each one listens, waits a random backoff, sends, then waits for an acknowledgement. Nobody sends and receives at once, so the airtime is split, unlike full-duplex switched Ethernet.' },
    ],
    brk: { label: 'bend the fibre too tight', x: 'A sharp bend makes the light meet the outer wall at a steeper angle than total internal reflection allows. Most of it refracts out into the cladding at every bounce and the far end goes dark, which is why fibre has a minimum bend radius.' },
    mount(ctx) {
      let noise = 60, ang = 7, nl = 3;
      const BITS = [1, 0, 1, 1, 0, 0, 1, 0, 1, 1, 1, 0, 0, 1, 0, 1], K = 6, r = NX.rng(6), NZ = Array.from({ length: 16 * K }, () => (r() + r() + r() + r() - 2) * 1.2);
      const N1 = 1.48, N2 = 1.46, D = Math.PI / 180, TC = Math.asin(N2 / N1) / D, TMAX = 90 - TC, BEND = 12, RAY = NX.PALETTE[0];
      const refl = (th) => { const ti = (90 - th) * D, s = (N1 / N2) * Math.sin(ti); if (s >= 1) return 1; const tt = Math.asin(s), ci = Math.cos(ti), ct = Math.cos(tt), rs = (N1 * ci - N2 * ct) / (N1 * ci + N2 * ct), rp = (N2 * ci - N1 * ct) / (N2 * ci + N1 * ct); return (rs * rs + rp * rp) / 2; };
      const sN = ctx.slider('Noise', 0, 100, noise, (v) => { noise = v; ctx.redraw(); }, { fmt: (v) => v + '%' });
      const sA = ctx.slider('Ray angle', 0, 20, ang, (v) => { ang = v; ctx.redraw(); }, { step: 0.5, fmt: (v) => v + '°' });
      const sL = ctx.slider('Laptops', 1, 6, nl, (v) => { nl = v; ctx.redraw(); });
      /* trace a ray inside a straight core of half-height a, from u=0 to len; returns segments, leaks and power left */
      function trace(len, a, v0, d, th, P) {
        const segs = [], leaks = [], t = Math.tan(th * D), R = refl(th); let u = 0, v = v0;
        if (t < 1e-4) return { segs: [[0, v0, len, v0, P]], leaks, P, v: v0 };
        for (let k = 0; k < 80 && u < len && P > 0.004; k++) {
          const wall = d < 0 ? -a : a, u2 = Math.min(len, u + Math.abs(wall - v) / t), v2 = v + d * (u2 - u) * t;
          segs.push([u, v, u2, v2, P]); u = u2; v = v2;
          if (u >= len) break;
          if (R < 1) { leaks.push([u, wall, P * (1 - R), d]); P *= R; }
          d = -d;
        }
        return { segs, leaks, P, v };
      }
      function fibre(x, cy, len, a, th, P, o2 = {}) {
        const cl = o2.thin ? 8 : 11, s = trace(len, a, 0 + (o2.v0 || 0), o2.d || -1, th, P);
        let m = rc(x, cy - a - cl - 5, len, 2 * (a + cl + 5), 'var(--kraft)', { r: 6 }) + rc(x, cy - a - cl, len, 2 * (a + cl), 'var(--tint)', { r: 3 }) + rc(x, cy - a, len, 2 * a, ctx.color, { r: 2, op: 0.28 });
        s.leaks.forEach(([u, w, p, d]) => { const ti = (90 - th) * D, tt = Math.asin(Math.min(1, (N1 / N2) * Math.sin(ti))), du = (cl + 5) / Math.tan(Math.PI / 2 - tt); m += ln(x + u, cy + w, x + u + du, cy + w + d * (cl + 9), 'var(--red)', 3).replace('/>', ` opacity="${Math.max(0.25, p).toFixed(2)}"/>`) + `<circle cx="${x + u + du}" cy="${cy + w + d * (cl + 9)}" r="${2 + 5 * p}" fill="var(--red)" opacity="${Math.max(0.3, p)}"/>`; });
        s.segs.forEach(([u1, v1, u2, v2, p]) => { m += ln(x + u1, cy + v1, x + u2, cy + v2, RAY, o2.thin ? 2.5 : 3.5) .replace('/>', ` opacity="${Math.max(0.12, p).toFixed(2)}"/>`); });
        return { m, s };
      }
      function airSched(n, T) {
        const rr = NX.rng(n * 7 + 3), c = Array.from({ length: n }, () => Math.floor(rr() * 16)), out = []; let t = 0;
        while (t < T) { let w = 0; c.forEach((v, i) => { if (v < c[w]) w = i; }); const bo = c[w]; c.forEach((v, i) => (c[i] = v - bo)); t += 34 + bo * 9; out.push([t, 242, w]); t += 258; out.push([t, 44, -1]); t += 44; let nb; do { nb = Math.floor(rr() * 16); } while (n > 1 && c.some((v, i) => i !== w && v === nb)); c[w] = nb; }
        return out;
      }
      function paint() {
        const W = ctx.w, wide = W >= NX.WIDE, pad = wide ? 24 : 14, s = ctx.step, x0 = pad + 14, x1 = W - pad - 14, cap = [];
        const showF = s >= 2 || ctx.broken, showA = s >= 4;
        vis(sA, showF); vis(sL, showA);
        let o = '', y = 30;
        /* ---- copper ---- */
        const tp = s >= 1, L = noise / 100, wx0 = x0 + 34, wx1 = x1 - 34, dx = (wx1 - wx0) / (16 * K), amp = tp ? 9 : 12;
        const hC = tp ? 168 : 124;
        o += NX.zone(pad, y, W - 2 * pad, hC, tp ? 'Copper twisted pair: signal and mirror image' : 'Copper wire: bits as voltage levels', { color: 'var(--line)' });
        const wave = (yc, sg, k, col) => { let pts = []; BITS.forEach((b, i) => { for (let j = 0; j < K; j++) { const n = NZ[i * K + j], v = NX.clamp(sg * (b ? 1 : -1) + L * 2.2 * n * k, -2.6, 2.6); pts.push([wx0 + (i * K + j + 0.5) * dx, yc - v * amp]); } }); return ln(wx0, yc, wx1, yc, 'var(--line)', 1.5, '4 5') + pl(pts, col, 2.5); };
        const yc1 = y + (tp ? 34 : 40), yc2 = y + 84;
        o += wave(yc1, 1, 1, ctx.color) + lab(x0, yc1 + 5, tp ? 'TX +' : 'TX', { anchor: 'start', size: 13 }) + lab(x1, yc1 + 5, 'RX', { anchor: 'end', size: 13 });
        if (tp) o += wave(yc2, -1, 0.95, NX.PALETTE[1]) + lab(x0, yc2 + 5, 'TX −', { anchor: 'start', size: 13 }) + lab(x1, yc2 + 5, 'RX', { anchor: 'end', size: 13 });
        let err = 0; const got = BITS.map((b, i) => { const n = NZ[i * K + 3] * L * 2.2, v = tp ? ((b ? 1 : -1) + n - (-(b ? 1 : -1) + n * 0.95)) / 2 : (b ? 1 : -1) + n, g = v > 0 ? 1 : 0; if (g !== b) err++; return g; });
        const ry = y + (tp ? 124 : 84);
        o += lab(x0, ry + 5, 'sent', { anchor: 'start', size: 13, fill: 'var(--mute)' }) + lab(x0, ry + 25, 'got', { anchor: 'start', size: 13, fill: 'var(--mute)' });
        BITS.forEach((b, i) => { const x = wx0 + (i + 0.5) * K * dx; o += mono(x, ry + 5, String(b), { size: 13, halo: false }) + (got[i] !== b ? rc(x - 7, ry + 11, 14, 19, 'var(--red)', { r: 3 }) : '') + mono(x, ry + 25, String(got[i]), { size: 13, halo: false, fill: got[i] !== b ? '#fff' : 'var(--ink)' }); });
        cap.push(tp ? `Twisted pair at ${noise}% noise: (+) − (−) cancels the shared noise, ${err} of 16 bits flipped.` : `Single wire at ${noise}% noise: ${err} of 16 bits flipped.`);
        y += hC + 34;
        /* ---- fibre ---- */
        if (showF) {
          const mm = s >= 3, sm = mm && !ctx.broken, a = wide ? 20 : 11, fx = wide ? x0 + 4 : x0, flen = (wide ? x1 - 110 : x1) - fx, jh = a + 16;
          const lg = NX.wrap(`core n = ${N1}, cladding n = ${N2}: critical angle ${TC.toFixed(1)}°, so light must stay within ${TMAX.toFixed(1)}° of the axis`, Math.floor((x1 - x0) / 7.9));
          const le = y + 22 + (lg.length - 1) * 17, cy = (mm ? le + 34 : le + 16) + jh, sy = cy + jh + 50;
          let body = lg.map((t, i) => lab(x0, y + 22 + i * 17, t, { anchor: 'start', size: 13, fill: 'var(--mute)' })).join(''), P = 1, endY = cy, hF = (sm ? sy + 14 : cy + jh) - y + 14;
          if (mm) body += lab(x0, cy - jh - 8, 'Multimode, 50 µm core: many paths', { anchor: 'start', size: 13 });
          if (ctx.broken) {
            const t = Math.tan(ang * D), uk = Math.round(flen * 0.42), d0 = t < 1e-4 || ((uk * t) / a + 1) % 4 < 2 ? -1 : 1;
            const f1 = fibre(fx, cy, uk, a, ang, 1, { d: d0 }), f2 = fibre(fx + uk, cy, flen - uk, a, ang + BEND, f1.s.P, { v0: f1.s.v, d: -1 }), drop = Math.sin(BEND * D) * (flen - uk);
            body += f1.m + `<g transform="rotate(${BEND},${fx + uk},${cy})">${f2.m}</g>` + NX.crack(fx + uk, cy + jh + 18, 0.55) + lab(fx + uk + 16, cy + jh + 23, `${BEND}° bend`, { anchor: 'start', size: 13, fill: 'var(--red)' });
            P = f2.s.P; endY = cy + drop; hF += drop;
            cap.push(`After the ${BEND}° bend the light runs at ${ang + BEND}° to the new axis, past the ${TMAX.toFixed(1)}° limit: ${(P * 100).toFixed(1)}% reaches the end.`);
          } else {
            const f = fibre(fx, cy, flen, a, ang, 1); body += f.m; P = f.s.P;
            if (mm) body += fibre(fx, cy, flen, a, 0, 0.5).m.replace(/^.*?<line/, '<line');
            const R = refl(ang);
            if (!mm) cap.push(ang <= TMAX ? `Ray at ${ang}° to the axis meets the wall at ${(90 - ang).toFixed(1)}°, beyond the ${TC.toFixed(1)}° critical angle: total internal reflection, 100% arrives.` : `Ray at ${ang}° meets the wall at ${(90 - ang).toFixed(1)}°, short of ${TC.toFixed(1)}°: only ${(R * 100).toFixed(0)}% reflects per bounce, ${(P * 100).toFixed(1)}% arrives.`);
          }
          const pct = `${(P * 100).toFixed(P < 0.1 ? 1 : 0)}%`;
          if (wide) body += lab(x1, endY - 4, 'light out', { anchor: 'end', size: 13, fill: 'var(--mute)' }) + lab(x1, endY + 16, pct, { anchor: 'end', size: 17, font: 'd', fill: P < 0.5 ? 'var(--red)' : 'var(--good)' });
          if (sm) {
            const dt = (th) => (N1 / 3e8) * 1000 * (1 / Math.cos(th * D) - 1) * 1e9, us = ((N1 / 3e8) * 1e9).toFixed(1);
            body += lab(x0, sy - 24, 'Single-mode, 9 µm core: one path', { anchor: 'start', size: 13 }) + fibre(fx, sy, flen, 3, 0, 1, { thin: 1 }).m;
            cap.push(ang <= TMAX ? `The ${ang}° path falls ${dt(ang).toFixed(0)} ns per km behind the straight one in multimode. Light needs ${us} µs per km of glass at any bit rate: that is latency, not bandwidth.` : `At ${ang}° the ray is no longer guided. The steepest guided path (${TMAX.toFixed(1)}°) falls ${dt(TMAX).toFixed(0)} ns per km behind; single-mode avoids that spread.`);
          }
          o += NX.zone(pad, y, W - 2 * pad, hF, 'Optical fibre: light in glass', { color: 'var(--line)' }) + body;
          y += hF + 34;
        }
        /* ---- air ---- */
        if (showA) {
          const hA = wide ? 96 : 132, sched = airSched(nl, 2000), cols = [ctx.color, NX.PALETTE[1], NX.PALETTE[3], NX.PALETTE[0], NX.PALETTE[6], NX.PALETTE[7]];
          o += NX.zone(pad, y, W - 2 * pad, hA, 'Wi-Fi: one shared channel', { color: 'var(--line)' });
          const ty = wide ? y + 30 : y + 66, tx0 = wide ? x0 + 290 : x0, tx1 = x1, k = (tx1 - tx0) / 2000;
          o += NX.token(x0 + 18, y + 36, 'AP', { r: 16, fill: '#6d6056', size: 13 });
          for (let i = 0; i < nl; i++) o += NX.token(x0 + 60 + i * (wide ? 38 : 42), y + 36, 'L' + (i + 1), { r: 16, fill: cols[i], size: 13 });
          o += rc(tx0, ty, tx1 - tx0, 28, 'var(--tint)', { r: 4, stroke: 'var(--line)', sw: 1.5 });
          sched.forEach(([t, d, w]) => { if (t >= 2000) return; const x = tx0 + t * k, ww = Math.min(d, 2000 - t) * k; o += rc(x, ty + (w < 0 ? 8 : 2), ww, w < 0 ? 12 : 24, w < 0 ? '#6d6056' : cols[w], { r: 3 }); if (w >= 0 && ww > 26) o += lab(x + ww / 2, ty + 19, 'L' + (w + 1), { size: 13, halo: false, fill: NX.onCol(cols[w]) }); });
          o += lab(tx0, ty + 46, '0 ms', { anchor: 'start', size: 13, fill: 'var(--mute)' }) + lab(tx1, ty + 46, '2 ms', { anchor: 'end', size: 13, fill: 'var(--mute)' }) + lab((tx0 + tx1) / 2, ty + 46, 'dark ticks = ACKs from the AP', { size: 13, fill: 'var(--mute)' });
          const tot = (1500 * 8) / (34 + 7.5 * 9 + 242 + 16 + 44);
          cap.push(`${nl} laptop${nl > 1 ? 's' : ''} share one 54 Mb/s channel: about ${tot.toFixed(0)} Mb/s of real data in total, ${nl > 1 ? `roughly ${(tot / nl).toFixed(1)} Mb/s each, ` : ''}never two at once.`);
          y += hA + 10;
        }
        ctx.setH(y - 18 + (showA ? 18 : 0));
        ctx.draw(o);
        ctx.say(ctx.broken ? cap.find((c) => c.includes('bend')) : cap[cap.length - 1]);
      }
      return { render: paint };
    },
  });
  /* =====================================================================
     net.addressing
     ===================================================================== */
  NX.register({
    id: 'net.addressing',
    title: 'How a mask splits an IP address in two',
    hook: 'An address is a row of 32 paper switches, and the mask is a sliding fence: everything left of the fence names the street, everything right of it names the house.',
    steps: [
      { t: '32 switches in four octets', x: 'An IPv4 address is 32 bits, written as four 8-bit numbers from 0 to 255. Some ranges, such as 192.168.x.x and 10.x.x.x, are private: fine inside a building, never carried across the internet without address translation (NAT).' },
      { t: 'The mask draws the fence', x: 'The prefix length, such as /26, says how many bits from the left name the network. The mask writes the same thing as an address: 26 ones then 6 zeros is 255.255.255.192.' },
      { t: 'Two addresses are reserved', x: 'Set every host bit to 0 and you get the network address; set every host bit to 1 and you get the broadcast address. Neither can be given to a machine, so a /24 has 256 addresses but 254 usable hosts.' },
      { t: 'Borrow bits to make subnets', x: 'Moving the fence right borrows host bits for the network part. Every borrowed bit doubles the number of subnets and halves their size, so a /24 split into /26s gives four subnets of 64 addresses.' },
      { t: 'Same network? Ask the mask', x: 'Before sending, a host ANDs the destination with its own mask. Same network: deliver directly, finding the MAC with ARP. Different network: hand the packet to the default gateway, a router.' },
    ],
    brk: { label: 'give the host a wrong mask', x: 'The host was set to /28 while the network is /26. Its own idea of "my network" shrinks to 16 addresses, so the gateway looks like it lives somewhere else and nothing can leave the subnet. One wrong mask quietly cuts a machine off.' },
    mount(ctx) {
      let addr = s2ip('192.168.10.100'), p = 26;
      const sP = ctx.slider('Mask', 16, 30, p, (v) => { p = v; ctx.redraw(); }, { fmt: (v) => '/' + v });
      ctx.input('Try an address', 'e.g. 10.4.7.200/20', (v) => { const [a, q] = v.split('/'), n = s2ip(a); if (n == null) { ctx.say(`"${v}" is not an IPv4 address: four numbers 0-255 separated by dots.`); return; } addr = n; if (q && +q >= 16 && +q <= 30) setSlider(sP, +q); ctx.redraw(); }, { button: 'Set address' });
      const priv = (n) => n >>> 24 === 10 || (n >>> 20) === 0xac1 || (n >>> 16) === 0xc0a8;
      const info = (n, q) => { const m = maskOf(q), net = (n & m) >>> 0, bc = (net | ~m) >>> 0; return { m, net, bc, size: 2 ** (32 - q), hosts: Math.max(0, 2 ** (32 - q) - 2) }; };
      const short = (n, ref) => { const a = ip2s(n).split('.'), b = ip2s(ref).split('.'); let k = 0; while (k < 3 && a[k] === b[k]) k++; return k ? '.' + a.slice(k).join('.') : a.join('.'); };

      function paint() {
        const W = ctx.w, wide = W >= NX.WIDE, pad = wide ? 24 : 14, s = ctx.step, x0 = pad + 6, x1 = W - pad - 6, I = info(addr, p);
        const hostP = ctx.broken ? Math.min(32, p + 2) : p, H = info(addr, hostP), gw = addr - I.net >= I.size / 2 ? I.net + 1 : I.bc - 1;
        let o = '', y = 30;
        o += lab(x0, y, `${ip2s(addr)}${s >= 1 ? ' /' + p : ''}`, { anchor: 'start', size: wide ? 24 : 20, font: 'd' });
        const tag = priv(addr) ? 'private range' : 'public address';
        if (wide) o += chip(x1 - tw(tag, 13) - 14, y - 17, tag, priv(addr) ? NX.PALETTE[3] : NX.PALETTE[1]).m; else o += chip(x1 - tw(tag, 13) - 14, y - 17, tag, priv(addr) ? NX.PALETTE[3] : NX.PALETTE[1]).m;
        y += wide ? 40 : 22;
        /* 32 switches */
        const bw = wide ? 24 : 30, bh = wide ? 38 : 32, gx = wide ? 3 : 4, rowH = bh + 12;
        const pos = (i) => (wide ? [x0 + i * (bw + gx) + Math.floor(i / 8) * 13, y + 10] : [x0, y + 4 + Math.floor(i / 8) * rowH].map((v, k) => (k ? v : v + (i % 8) * (bw + gx))));
        for (let i = 0; i < 32; i++) {
          const [x, yy] = pos(i), bit = (addr >>> (31 - i)) & 1, net = s >= 1 && i < p, f = net ? ctx.color : 'var(--sheet)', ink = net ? NX.onCol(ctx.color) : 'var(--ink)';
          o += NX.sheet(x, yy, bw, bh, { fill: f, stroke: net ? null : 'var(--line)', r: 5 }) + rc(x + bw / 2 - 5, bit ? yy + 4 : yy + bh - 9, 10, 5, ink, { r: 2, op: 0.45 }) + mono(x + bw / 2, yy + bh / 2 + 5, String(bit), { size: 14, fill: ink, halo: false });
        }
        const oct = ip2s(addr).split('.');
        for (let k = 0; k < 4; k++) { if (wide) { const [a] = pos(k * 8), [b] = pos(k * 8 + 7); o += lab((a + b + bw) / 2, y + bh + 30, oct[k], { size: 14, fill: 'var(--mute)' }); } else { const [, yy] = pos(k * 8); o += lab(x0 + 8 * (bw + gx) + 12, yy + bh / 2 + 5, '= ' + oct[k], { anchor: 'start', size: 14, fill: 'var(--mute)' }); } }
        const fence = (q, col, dash) => { if (q <= 0 || q >= 32) return ''; if (wide || q % 8) { const [a, yy] = pos(q - 1), [b] = pos(q), fx = q % 8 || !wide ? (a + bw + b) / 2 : (a + bw + b) / 2; return ln(fx, yy - 8, fx, yy + bh + 8, col, 4, dash); } const [, yy] = pos(q); return ln(x0 - 4, yy - 6, x0 + 8 * (bw + gx), yy - 6, col, 4, dash); };
        if (s >= 1) o += fence(p, 'var(--ink)');
        if (s >= 1 && wide) { const [a, yy] = pos(p - 1), fx = a + bw + (p % 8 ? gx / 2 : 7); o += lab(fx - 8, yy - 14, `← network: ${p} bits`, { anchor: 'end', size: 13, fill: ctx.color }) + lab(fx + 8, yy - 14, `host: ${32 - p} bits →`, { anchor: 'start', size: 13, fill: 'var(--mute)' }); }
        if (s >= 1 && ctx.broken) o += fence(hostP, 'var(--red)', '6 5');
        y += wide ? bh + 46 : 4 * rowH + 8;
        /* computed rows */
        if (s >= 1) {
          const rows = [['Mask', ip2s(I.m)]];
          if (s >= 2) rows.push(['Network (host bits 0)', ip2s(I.net)], ['Broadcast (host bits 1)', ip2s(I.bc)], ['Usable hosts', `${ip2s(I.net + 1)} – ${short(I.bc - 1, I.net)}`], ['Count', `2^${32 - p} − 2 = ${I.hosts.toLocaleString('en')}`]);
          const colW = wide ? (x1 - x0) / 2 : x1 - x0, per = wide ? Math.ceil(rows.length / 2) : rows.length;
          rows.forEach(([k, v], i) => { const cx = x0 + (wide ? Math.floor(i / per) * colW : 0), ry = y + 14 + (i % per) * 24; o += lab(cx, ry, k, { anchor: 'start', size: 13, fill: 'var(--mute)' }) + mono(cx + (wide ? 200 : 168), ry, v, { anchor: 'start', size: wide ? 15 : 13 }); });
          y += 14 + per * 24;
        }
        /* subnet strip */
        if (s >= 3) {
          const par = p > 24 ? 24 : 16, n = 2 ** (p - par), sw = x1 - x0, segW = sw / n, pm = maskOf(par), pn = (addr & pm) >>> 0, idx = Math.floor((I.net - pn) / I.size);
          y += 14;
          o += lab(x0, y + 4, wide ? `${ip2s(pn)}/${par} with ${p - par} borrowed bit${p - par === 1 ? '' : 's'}: ${n} subnets of ${I.size.toLocaleString('en')}` : `${ip2s(pn)}/${par} → ${n} subnets of ${I.size.toLocaleString('en')}`, { anchor: 'start', size: 13, fill: 'var(--mute)' });
          y += 14;
          o += rc(x0, y, sw, 26, 'var(--tint)', { stroke: 'var(--line)', sw: 1.5 });
          if (segW >= 3) for (let k = 1; k < n; k++) o += ln(x0 + k * segW, y + 2, x0 + k * segW, y + 24, 'var(--line)', segW > 12 ? 2 : 1);
          o += rc(x0 + idx * segW, y, Math.max(3, segW), 26, ctx.color, { r: 3 });
          if (n <= 16 && segW >= 44) for (let k = 0; k < n; k++) o += lab(x0 + k * segW + segW / 2, y + 18, short(pn + k * I.size, pn).replace(/^\./, '.'), { size: 13, halo: false, fill: k === idx ? NX.onCol(ctx.color) : 'var(--ink)' });
          if (ctx.broken) { const hx = x0 + ((H.net - pn) / (2 ** (32 - par))) * sw; o += rc(hx, y - 5, Math.max(3, (H.size / 2 ** (32 - par)) * sw), 36, 'none', { stroke: 'var(--red)', sw: 2.5, d: '5 4' }); }
          y += 42;
        }
        /* send decisions */
        let say = '';
        if (s >= 4) {
          const cand = [I.net + 5, I.net + 2, I.bc - 2, I.bc - 5].find((c) => c > I.net && c < I.bc && c !== addr && c !== gw);
          const checks = [['Gateway', gw]].concat(cand != null ? [['Neighbour', cand]] : [], [['Web server', s2ip('198.51.100.7')]]);
          const mt = [`${ctx.broken ? 'Host believes' : 'My network'}: ${ip2s(H.net)}/${hostP}`, `(AND with ${ip2s(H.m)})`];
          (wide ? [mt.join('  ')] : mt).forEach((t, i) => { o += lab(x0, y + 4 + i * 18, t, { anchor: 'start', size: 14, fill: ctx.broken ? 'var(--red)' : 'var(--ink)' }); });
          y += wide ? 14 : 32;
          const res = checks.map(([name, ipn]) => { const and = (ipn & H.m) >>> 0, same = and === H.net; return { name, ipn, and, same }; });
          const gwOk = res[0].same;
          res.forEach((r, i) => {
            const ry = y + 22 + i * (wide ? 32 : 46), ok = r.name === 'Gateway' ? r.same : r.same || gwOk;
            const verdict = r.name === 'Gateway' ? (r.same ? 'on my network: reachable' : 'not on my network: unreachable') : r.same ? 'same network: send directly' : gwOk ? 'other network: via gateway' : 'needs the gateway: fails';
            o += (ok ? NX.tick(x0 + 10, ry - 5, 0.7) : NX.crack(x0 + 10, ry - 5, 0.5));
            o += lab(x0 + 28, ry, `${r.name} ${ip2s(r.ipn)}`, { anchor: 'start', size: 14 });
            if (wide) o += mono(x0 + 330, ry, `→ ${ip2s(r.and)}`, { anchor: 'start', size: 14, fill: 'var(--mute)' }) + lab(x0 + 530, ry, verdict, { anchor: 'start', size: 14, fill: ok ? 'var(--good)' : 'var(--red)' });
            else o += lab(x0 + 28, ry + 19, `→ ${ip2s(r.and)}: ${r.name === 'Gateway' ? (r.same ? 'reachable' : 'unreachable') : r.same ? 'send directly' : gwOk ? 'via gateway' : 'fails, no gateway'}`, { anchor: 'start', size: 13, fill: ok ? 'var(--good)' : 'var(--red)' });
          });
          y += 22 + res.length * (wide ? 32 : 46);
          const nb = res.find((r) => r.name === 'Neighbour');
          say = ctx.broken ? `Host uses /${hostP}, so it thinks its network is ${ip2s(H.net)} to ${short(H.bc, H.net)}. Gateway ${ip2s(gw)} looks foreign: nothing can leave.` : `${nb ? `Neighbour ${ip2s(nb.ipn)} is on my network: send directly. ` : ''}198.51.100.7 is not: hand it to gateway ${ip2s(gw)}.`;
        }
        ctx.setH(y + 12);
        ctx.draw(o);
        const pv = priv(addr) ? ' A private address: fine inside a site, never routed on the internet.' : '';
        const wrongHost = addr === I.net || addr === I.bc ? ` Careful: ${ip2s(addr)} is the ${addr === I.net ? 'network' : 'broadcast'} address of this /${p}, not a usable host.` : '';
        ctx.say([`${ip2s(addr)} is four octets, ${oct.join(' · ')}, stored as 32 bits.${pv}`, `/${p}: the first ${p} bits name the network, the last ${32 - p} the host. Mask ${ip2s(I.m)}.`, `Network ${ip2s(I.net)}, broadcast ${ip2s(I.bc)}: 2^${32 - p} − 2 = ${I.hosts.toLocaleString('en')} usable hosts.${wrongHost}`, `Borrowing ${p - (p > 24 ? 24 : 16)} bit${p - (p > 24 ? 24 : 16) === 1 ? '' : 's'} gives ${2 ** (p - (p > 24 ? 24 : 16))} subnets of ${I.size.toLocaleString('en')} addresses; this host is in ${ip2s(I.net)}/${p}.`, say][s] + (s === 4 ? wrongHost : ''));
      }
      return { render: paint };
    },
  });
  /* =====================================================================
     net.switching
     ===================================================================== */
  NX.register({
    id: 'net.switching',
    title: 'How a switch learns where everyone sits',
    hook: 'A post-room clerk who starts out knowing nobody: every letter that arrives tells her which door its sender sits behind, so soon she delivers to one door instead of shouting down every corridor.',
    steps: [
      { t: 'A frame carries two MAC addresses', x: 'Inside a local network, machines address each other by MAC address, a 48-bit number assigned to each network card. A frame from A to C carries C as destination and A as source. The switch starts with an empty table.' },
      { t: 'Learn the sender, flood the unknown', x: 'The switch notes the source MAC against the port it arrived on: A lives behind port 1. It has never seen C, so it floods copies out of every other port. Hosts that are not C ignore their copy.' },
      { t: 'Known destinations get one port', x: 'When C replies, the switch learns C is behind port 3. A is already in the table, so the reply leaves through port 1 only. After a few frames the switch rarely floods.' },
      { t: 'ARP: who has 10.0.0.7?', x: 'A knows the IP address it wants but not the MAC. It broadcasts an ARP request to ff:ff:ff:ff:ff:ff, which every port receives; only the owner answers, directly. Broadcasts stop at a router, so ARP never leaves the local network.' },
      { t: 'VLANs: one switch, separate lanes', x: 'Ports 1-3 are put in VLAN 10 and ports 4-6 in VLAN 20. Floods and broadcasts stay inside their own VLAN, as if they were two separate switches. Traffic between VLANs has to go through a router.' },
    ],
    brk: { label: 'swap the switch for a hub', x: 'A hub has no table: it repeats every bit out of every other port. Every host sees every frame, so anyone can read traffic meant for others, and all ports share one half-duplex collision domain, so only one can talk at a time.' },
    mount(ctx) {
      const N = ['A', 'B', 'C', 'D', 'E', 'F'], mac = (i) => (i < 0 ? 'ff:ff:ff:ff:ff:ff' : `02:00:00:00:00:${(10 + i).toString(16).padStart(2, '0')}`), tail = (i) => (i < 0 ? 'ff:ff:ff:ff:ff:ff' : '…:' + mac(i).slice(-2)), ipOf = (i) => `10.0.0.${i + 2}`;
      const SCR = [[[[0, 2]]], [[[0, 2]]], [[[0, 2]], [[2, 0]]], [[[0, 2]], [[2, 0]], [[0, -1, 5], [5, 0, 'r']]], [[[0, 2]], [[2, 0]], [[0, -1, 1], [1, 0, 'r']]]];
      let log = SCR[0], fresh = 0, anim = 1;
      const vl = (port) => (ctx.step >= 4 ? (port <= 3 ? 10 : 20) : 1);
      ctx.input('Send a frame', 'e.g. B>E or B>*', (v) => { const m = v.toUpperCase().match(/^([A-F])\s*[>\- ]+\s*([A-F*])$/); if (!m) { ctx.say('Type two hosts like B>E, or B>* for a broadcast.'); return; } const a = N.indexOf(m[1]), b = m[2] === '*' ? -1 : N.indexOf(m[2]); if (a === b) return; send([[a, b]]); }, { button: 'Send', max: 8 });
      ctx.button('Random frame', () => { const r = Math.random, a = Math.floor(r() * 6); let b = Math.floor(r() * 5); if (b >= a) b++; send([[a, b]]); });
      ctx.button('Forget table', () => { log = []; fresh = 1; ctx.redraw(); });
      function send(ev) { log = log.concat([ev]); fresh = 1; anim = 0; ctx.tween(1100, (t) => { anim = t; paint(); }); }
      function run() {
        const tab = new Map(), hub = ctx.broken, out = [];
        const pending = ctx.step === 0 && !fresh;
        log.forEach((ev, k) => ev.forEach(([src, dst, x]) => {
          const inP = src + 1, v = vl(inP), key = (h) => v + '|' + h, had = tab.has(key(src)), last = k === log.length - 1;
          if (last && pending) { out.push({ src, dst, outs: [], pend: 1 }); return; }
          if (!hub) tab.set(key(src), { port: inP, mac: mac(src), v, h: src, nu: last && !had });
          const known = dst >= 0 && tab.has(key(dst)), outs = hub ? [1, 2, 3, 4, 5, 6].filter((q) => q !== inP) : known ? [tab.get(key(dst)).port] : [1, 2, 3, 4, 5, 6].filter((q) => q !== inP && vl(q) === v);
          if (last) out.push({ src, dst, x, outs, flood: !hub && !known });
        }));
        return { tab, cur: out };
      }
      function paint() {
        const W = ctx.w, wide = W >= NX.WIDE, pad = wide ? 24 : 14, x0 = pad, x1 = W - pad, s = ctx.step, { tab, cur } = run(), hub = ctx.broken;
        let o = '', y = 16;
        const VC = { 10: NX.PALETTE[3], 20: NX.PALETTE[0] };
        /* frame anatomy, one row per frame of the current exchange */
        cur.forEach((f, k) => {
          const pay = f.dst < 0 ? `ARP: who has ${ipOf(f.x)}? tell ${ipOf(f.src)}` : f.x === 'r' ? `ARP reply: ${ipOf(f.src)} is at ${tail(f.src)}` : 'data';
          const parts = [[`${k + 1}. ${N[f.src]} → ${f.dst < 0 ? 'all' : N[f.dst]}`, null], [`to ${f.dst < 0 ? mac(-1) : wide ? mac(f.dst) : tail(f.dst)}`, k === cur.length - 1 ? ctx.color : '#6d6056'], [`from ${wide ? mac(f.src) : tail(f.src)}`, NX.PALETTE[1]], [pay, NX.PALETTE[2]]];
          let x = x0;
          parts.forEach(([t, c]) => { const w = c ? tw(t, 13, 1) + 14 : tw(t, 14) + 6; if (x + w > x1) { x = x0 + 20; y += 28; } o += c ? chip(x, y, t, c, { m: 1, h: 23 }).m : lab(x, y + 17, t, { anchor: 'start', size: 14 }); x += w + 6; });
          y += 30;
        });
        if (!cur.length) { o += lab(x0, y + 17, fresh ? 'Table forgotten: send a frame to start learning again.' : 'No frame yet.', { anchor: 'start', size: 14, fill: 'var(--mute)' }); y += 30; }
        /* the switch and its ports */
        const sw = wide ? W - 2 * pad - 330 : W - 2 * pad, sy = y + 6, shh = wide ? 64 : 52, px = (i) => x0 + sw * (i + 0.5) / 6;
        o += NX.sheet(x0, sy, sw, shh, { fill: hub ? 'var(--tint)' : 'var(--sheet)', stroke: hub ? 'var(--red)' : 'var(--line)' }) + lab(x0 + 12, sy + 22, hub ? (wide ? 'Hub: repeats every bit to every port' : 'Hub: repeats to all') : 'Switch', { anchor: 'start', size: 14, fill: hub ? 'var(--red)' : 'var(--ink)' });
        const hy = sy + shh + (wide ? 58 : 46), hw = wide ? 84 : 48, hh = wide ? (s >= 3 ? 66 : 52) : 50;
        const f = cur[cur.length - 1], prev = cur.length > 1 ? cur[0] : null;
        const route = (fr, col, w, dash, t) => {
          if (!fr) return '';
          let m = '', a = px(fr.src), mid = sy + shh / 2 + 8;
          const up = NX.clamp(t / 0.45, 0, 1), dn = NX.clamp((t - 0.55) / 0.45, 0, 1);
          m += pl([[a, hy], [a, NX.lerp(hy, sy + shh, up)]], col, w, { d: dash });
          if (fr.pend) return m + NX.arrow(a, hy - 2, a, sy + shh + 4, { color: col, width: w });
          if (t >= 0.45) fr.outs.forEach((q) => { const b = px(q - 1), tgt = q - 1 === fr.dst || fr.dst < 0; m += pl([[a, sy + shh], [a, mid], [b, mid], [b, sy + shh]], tgt ? col : 'var(--mute)', tgt ? w : 2, { d: tgt ? dash : '5 5', op: tgt ? 1 : 0.8 }); if (dn > 0) m += NX.arrow(b, sy + shh, b, NX.lerp(sy + shh, hy - 4, dn), { color: tgt ? col : 'var(--mute)', width: tgt ? w : 2, dash: tgt ? dash : '5 5' }); });
          return m;
        };
        o += route(prev, 'var(--mute)', 2.5, '7 5', 1) + route(f, ctx.color, 4, '', anim);
        for (let i = 0; i < 6; i++) {
          const x = px(i), v = vl(i + 1);
          o += rc(x - 13, sy + shh - 10, 26, 18, s >= 4 ? VC[v] : '#6d6056', { r: 3 }) + lab(x, sy + shh + 3, String(i + 1), { size: 13, halo: false, fill: '#fff' });
          const got = f && !f.pend && anim >= 1 && f.outs.includes(i + 1), mine = f && (f.dst === i || (f.dst < 0 && got)), src = f && f.src === i;
          o += NX.sheet(x - hw / 2, hy, hw, hh, { fill: src ? ctx.color : 'var(--sheet)', stroke: s >= 4 ? VC[v] : src ? null : 'var(--line)', sw: s >= 4 ? 3 : 2 });
          const ink = src ? NX.onCol(ctx.color) : 'var(--ink)';
          o += lab(x, hy + 24, N[i], { size: 20, font: 'd', fill: ink, halo: false }) + mono(x, hy + 42, '…' + mac(i).slice(-2), { size: 13, fill: src ? ink : 'var(--mute)', halo: false });
          if (wide && s >= 3) o += mono(x, hy + 59, ipOf(i), { size: 13, fill: src ? ink : 'var(--mute)', halo: false });
          if (got) o += mine ? NX.tick(x + hw / 2 - 2, hy - 4, 0.6) : lab(x, hy + hh + 18, hub ? 'sees it' : 'ignores', { size: 13, fill: hub ? 'var(--red)' : 'var(--mute)' });
        }
        y = hy + hh + (wide ? 30 : 34);
        /* the MAC table */
        const tx = wide ? x1 - 300 : x0, ty = wide ? sy : y + 8, tW = wide ? 300 : x1 - x0, rows = [...tab.values()];
        o += lab(tx, ty - 6 + (wide ? 0 : 0), hub ? 'Hub: no table at all' : `MAC table (${rows.length} learned)`, { anchor: 'start', size: 14, fill: hub ? 'var(--red)' : 'var(--mute)' });
        if (hub) o += NX.crack(tx + tW - 20, ty - 12, 0.5) + NX.para(tx, ty + 22, 'Nothing to learn and nowhere to look: every frame is copied to every other port, and only one host can talk at a time.', Math.floor(tW / 8), { anchor: 'start', size: 14, fill: 'var(--ink)' });
        else {
          const cols = s >= 4 ? [['Port', 10], ['MAC', 70], ['VLAN', tW - 56]] : [['Port', 10], ['MAC', 70], ['Host', tW - 56]];
          o += rc(tx, ty + 4, tW, 24, 'var(--tint)', { r: 4 }) + cols.map(([c, dx]) => lab(tx + dx, ty + 21, c, { anchor: 'start', size: 13, fill: 'var(--mute)', halo: false })).join('');
          rows.forEach((r, k) => { const ry = ty + 30 + k * 26; o += rc(tx, ry, tW, 24, r.nu ? ctx.color : 'var(--sheet)', { r: 4, stroke: r.nu ? null : 'var(--line)', sw: 1 }); const ink = r.nu ? NX.onCol(ctx.color) : 'var(--ink)'; o += lab(tx + 22, ry + 17, String(r.port), { size: 14, fill: ink, halo: false }) + mono(tx + 70, ry + 17, wide ? r.mac : r.mac, { anchor: 'start', size: 13, fill: ink, halo: false }) + lab(tx + tW - 56, ry + 17, s >= 4 ? String(r.v) : N[r.h], { anchor: 'start', size: 14, fill: ink, halo: false }); });
          if (!rows.length) o += lab(tx + 10, ty + 50, 'empty: nothing learned yet', { anchor: 'start', size: 13, fill: 'var(--mute)' });
        }
        const tb = ty + 30 + Math.max(hub ? 3 : 1, rows.length) * 26;
        ctx.setH(Math.max(y, tb) + 10);
        ctx.draw(o);
        /* caption */
        if (!f) { ctx.say(fresh ? 'Table cleared. Real switches also forget idle entries, typically after about 5 minutes.' : ''); return; }
        const who = (i) => N[i], ports = f.outs.join(', ');
        let c;
        if (f.pend) c = `A frame from ${who(f.src)} to ${who(f.dst)} arrives at port ${f.src + 1}: destination ${mac(f.dst)}, source ${mac(f.src)}.`;
        else if (hub) c = `Hub: the frame from ${who(f.src)} went out ports ${ports}; ${f.dst < 0 ? 'every host' : `${f.outs.length - 1} hosts that are not ${who(f.dst)}`} saw it.`;
        else if (prev && f.x === 'r') c = `The request flooded ${prev.outs.length} port${prev.outs.length > 1 ? 's' : ''}${s >= 4 ? ' inside VLAN 10 only' : ''}; ${who(f.src)} answered straight to port ${f.outs[0]}: ${ipOf(f.src)} is at ${mac(f.src)}.`;
        else if (f.dst < 0) c = `Broadcast from ${who(f.src)}: copies out of ports ${ports}${s >= 4 ? ` (VLAN ${vl(f.src + 1)} only)` : ''}.`;
        else if (f.flood) c = `Learned ${who(f.src)} on port ${f.src + 1}. ${who(f.dst)} is unknown${s >= 4 && vl(f.dst + 1) !== vl(f.src + 1) ? ' in this VLAN' : ''}, so the frame floods to ports ${ports}${s >= 4 && vl(f.dst + 1) !== vl(f.src + 1) ? `; ${who(f.dst)} is in another VLAN and never gets it` : `; only ${who(f.dst)} keeps it`}.`;
        else c = `${who(f.dst)} is known on port ${f.outs[0]}, so the frame from ${who(f.src)} leaves through that port only.`;
        ctx.say(c);
      }
      return { render: paint, onStep(i) { log = SCR[i]; fresh = 0; anim = 1; }, onBreak() { anim = 1; } };
    },
  });
  /* =====================================================================
     net.routing
     ===================================================================== */
  NX.register({
    id: 'net.routing',
    title: 'How routers pass a packet hop by hop',
    hook: 'A relay of post offices: none knows the whole road, each reads the address, picks its most specific signpost and hands the parcel one office closer.',
    steps: [
      { t: 'A packet carries a destination and a TTL', x: 'The laptop puts the destination IP and a time to live (TTL) of 64 in the packet. The address is not on its own network, so it hands the packet to its default gateway, router R1.' },
      { t: 'Each router keeps a small table', x: 'A routing table lists prefixes and the next hop for each. R1 does not know the whole path to any host; it only knows which neighbour is one step closer.' },
      { t: 'Longest prefix wins', x: 'The destination can match several rows. The router picks the row with the most matching bits, the most specific and therefore the smallest network. A /24 beats a /16, and the /0 default only wins when nothing else matches.' },
      { t: 'One hop closer, TTL minus one', x: 'Every router repeats the lookup and lowers TTL by one before forwarding. R3 finds the destination on a network it is directly connected to and delivers it there.' },
      { t: 'The default route catches the rest', x: 'An address that matches no specific row follows 0.0.0.0/0. Every edge network, campus and provider points a default route toward the wider internet; only the largest backbone routers carry full tables with no default.' },
    ],
    brk: { label: 'misconfigure a route into a loop', x: 'LAN C is unplugged and a stale static route on R3 sends 10.2.5.0/24 back to R2, while R2 still sends it to R3. The packet ping-pongs between them; TTL is the only thing that stops it, and the packet is dropped when TTL reaches 0.' },
    mount(ctx) {
      const DEF = ['10.2.5.9', '10.2.5.9', '10.2.5.9', '10.2.5.9', '198.51.100.7'];
      let dst = s2ip(DEF[0]), ttl0 = 64, fp = 0;
      const TB = { R1: [['10.1.1.0', 24, 'H'], ['10.2.0.0', 16, 'R2'], ['10.2.5.0', 24, 'R3'], ['0.0.0.0', 0, 'R3']], R2: [['10.2.1.0', 24, 'B'], ['10.2.5.0', 24, 'R3'], ['10.1.1.0', 24, 'R1'], ['0.0.0.0', 0, 'R1']], R3: [['10.2.5.0', 24, 'C'], ['10.1.1.0', 24, 'R1'], ['10.2.0.0', 16, 'R2'], ['0.0.0.0', 0, 'I']] };
      const NH = { H: 'direct: LAN A', B: 'direct: LAN B', C: 'direct: LAN C', I: 'ISP link', R1: 'R1', R2: 'R2', R3: 'R3' };
      const tab = (r) => (ctx.broken && r === 'R3' ? [['10.2.5.0', 24, 'R2', 1]].concat(TB.R3.slice(1)) : TB[r]);
      ctx.input('Destination IP', 'e.g. 10.2.1.20', (v) => { const n = s2ip(v); if (n == null) { ctx.say(`"${v}" is not an IPv4 address.`); return; } dst = n; fly(); }, { button: 'Send packet' });
      ctx.slider('Start TTL', 2, 64, ttl0, (v) => { ttl0 = v; fp = Math.min(fp, run().nodes.length - 1); ctx.redraw(); });
      function fly() { const n = run().nodes.length - 1; fp = 0; ctx.tween(Math.min(6500, n * 420), (t) => { fp = t * n; paint(); }); }
      function run() {
        const nodes = ['H'], hops = []; let at = 'R1', ttl = ttl0, end = '';
        if (((dst & maskOf(24)) >>> 0) === s2ip('10.1.1.0')) return { nodes, hops, end: 'local' };
        for (let k = 0; k < 80; k++) {
          nodes.push(at);
          const rows = tab(at).map(([pfx, len, nh, bad]) => ({ pfx, len, nh, bad, hit: ((dst & maskOf(len)) >>> 0) === s2ip(pfx) }));
          const best = rows.filter((r) => r.hit).sort((a, b) => b.len - a.len)[0];
          ttl -= 1; hops.push({ at, rows, best, ttl });
          if (ttl <= 0) { end = 'ttl'; break; }
          if (!best) { end = 'none'; break; }
          if (!best.nh.startsWith('R')) { nodes.push(best.nh); end = best.nh; break; }
          at = best.nh;
        }
        return { nodes, hops, end };
      }
      function paint() {
        const W = ctx.w, wide = W >= NX.WIDE, pad = wide ? 24 : 14, s = ctx.step, R = run(), n = R.nodes.length - 1;
        fp = NX.clamp(fp, 0, n);
        const k = Math.floor(fp + 1e-6), t = fp - k, here = R.nodes[k];
        const tw0 = wide ? Math.min(700, W - 2 * pad - 330) /* leave the route table 300px */ : W - 2 * pad, sx = (v) => pad + v * tw0, P = wide ? { H: [0.06, 180], R1: [0.3, 180], R2: [0.58, 78], R3: [0.58, 282], B: [0.88, 78], C: [0.88, 212], I: [0.88, 330] } : { H: [0.08, 140], R1: [0.33, 140], R2: [0.6, 72], R3: [0.6, 208], B: [0.88, 72], C: [0.88, 170], I: [0.88, 256] };
        const xy = (id) => [sx(P[id][0]), P[id][1]];
        let o = '';
        const L = [['H', 'R1'], ['R1', 'R2'], ['R1', 'R3'], ['R2', 'R3'], ['R2', 'B'], ['R3', 'C'], ['R3', 'I']];
        L.forEach(([a, b]) => { const A = xy(a), B = xy(b), cut = ctx.broken && b === 'C'; o += ln(A[0], A[1], B[0], B[1], 'var(--kraft)', 5, cut ? '3 9' : ''); if (cut) o += NX.crack((A[0] + B[0]) / 2, (A[1] + B[1]) / 2, 0.5); });
        /* path travelled so far */
        const seen = {};
        for (let i = 0; i < Math.min(k, n); i++) { const a = R.nodes[i], b = R.nodes[i + 1], key = [a, b].sort().join(); seen[key] = (seen[key] || 0) + 1; }
        Object.keys(seen).forEach((key) => { const [a, b] = key.split(','), A = xy(a), B = xy(b), loop = seen[key] > 1; o += ln(A[0], A[1], B[0], B[1], loop ? 'var(--red)' : ctx.color, 6); if (loop) o += lab((A[0] + B[0]) / 2 + 12, (A[1] + B[1]) / 2 + 5, `× ${seen[key]}`, { anchor: 'start', size: 15, fill: 'var(--red)' }); });
        /* nodes */
        const sub = { H: '10.1.1.10', B: '10.2.1.0/24', C: '10.2.5.0/24', I: 'internet' };
        ['R1', 'R2', 'R3'].forEach((r) => { const [x, y] = xy(r), on = r === here; o += NX.token(x, y, r, { r: wide ? 26 : 21, fill: on ? ctx.color : '#6d6056', size: 15 }); });
        ['H', 'B', 'C'].forEach((h) => { const [x, y] = xy(h), w = wide ? 64 : 46, on = here === h; o += NX.box(x - w / 2, y - 18, w, 36, h === 'H' ? 'Laptop' : h === 'B' ? 'LAN B' : 'LAN C', { fill: on ? ctx.color : 'var(--sheet)', stroke: on ? null : 'var(--line)', size: 13 }) + lab(x, y + 36, sub[h], { size: 13, fill: 'var(--mute)' }); });
        { const [x, y] = xy('I'); o += NX.cloud(x - (wide ? 22 : 16), y - 4, wide ? 0.75 : 0.55) + lab(x, y + 34, 'internet', { size: 13, fill: here === 'I' ? ctx.color : 'var(--mute)' }); }
        if (wide) o += lab(xy('H')[0], xy('H')[1] - 30, 'LAN A', { size: 13, fill: 'var(--mute)' });
        /* the packet tag */
        const A = xy(R.nodes[k]), B = xy(R.nodes[Math.min(n, k + 1)]), pxy = [NX.lerp(A[0], B[0], t), NX.lerp(A[1], B[1], t)];
        const ttlNow = k === 0 ? ttl0 : R.hops[k - 1] ? R.hops[k - 1].ttl : R.hops[R.hops.length - 1].ttl, dead = R.end === 'ttl' && k >= n;
        const ptxt = `Packet: to ${ip2s(dst)} · TTL ${Math.max(0, ttlNow)}`, pw = tw(ptxt, 13, 1) + 16, off = wide ? 24 : 19;
        o += chip(pad, wide ? 14 : 8, ptxt, dead ? '#c8202f' : ctx.color, { m: 1, w: pw, h: 24 }).m + NX.token(pxy[0] + off, pxy[1] - off, String(Math.max(0, ttlNow)), { r: 14, fill: dead ? '#c8202f' : ctx.color, size: 13 });
        /* the routing table of the router at hand */
        const hop = R.hops[Math.min(R.hops.length - 1, Math.max(0, k - 1))], tx = wide ? pad + tw0 + 24 : pad, tW = wide ? W - pad - tx : W - 2 * pad, ty = wide ? 28 : 310;
        let ey = ty;
        if (s === 0 && k === 0 || R.end === 'local') {
          o += NX.para(tx, ty + 10, R.end === 'local' ? `${ip2s(dst)} is inside 10.1.1.0/24, the laptop's own network: it is delivered directly, no router involved.` : `Laptop: ${ip2s(dst)} is not inside 10.1.1.0/24, so the packet goes to the default gateway, R1.`, Math.floor(tW / 8), { anchor: 'start', size: 14 });
          ey = ty + 70;
        } else if (hop) {
          o += lab(tx, ty + 4, `${hop.at} routing table`, { anchor: 'start', size: 15 });
          const showHit = s >= 2 || k > 1;
          o += rc(tx, ty + 14, tW, 24, 'var(--tint)', { r: 4 }) + lab(tx + 8, ty + 31, 'Prefix', { anchor: 'start', size: 13, fill: 'var(--mute)', halo: false }) + lab(tx + (wide ? 118 : 116), ty + 31, 'Next hop', { anchor: 'start', size: 13, fill: 'var(--mute)', halo: false }) + (showHit ? lab(tx + tW - 8, ty + 31, 'Match', { anchor: 'end', size: 13, fill: 'var(--mute)', halo: false }) : '');
          hop.rows.forEach((r, i) => {
            const ry = ty + 42 + i * 28, best = showHit && r === hop.best, f = best ? (r.bad ? '#c8202f' : ctx.color) : 'var(--sheet)', ink = best ? '#fff' : r.bad ? 'var(--red)' : 'var(--ink)';
            o += rc(tx, ry, tW, 25, f, { r: 4, stroke: best ? null : r.bad ? 'var(--red)' : 'var(--line)', sw: 1.5 }) + mono(tx + 8, ry + 18, `${r.pfx}/${r.len}`, { anchor: 'start', size: 13, fill: ink, halo: false }) + lab(tx + (wide ? 118 : 116), ry + 18, NH[r.nh], { anchor: 'start', size: 13, fill: ink, halo: false });
            if (showHit) o += lab(tx + tW - 8, ry + 18, r.hit ? `${r.len} bits` : 'no', { anchor: 'end', size: 13, fill: best ? '#fff' : r.hit ? 'var(--good)' : 'var(--mute)', halo: false });
          });
          ey = ty + 42 + hop.rows.length * 28;
        }
        ctx.setH(Math.max(wide ? 372 : 0, ey + 14));
        ctx.draw(o);
        /* caption */
        const hits = hop ? hop.rows.filter((r) => r.hit) : [];
        let c = '';
        if (R.end === 'local') c = `${ip2s(dst)} is on the laptop's own network: no router needed.`;
        else if (k === 0) c = `Packet to ${ip2s(dst)}, TTL ${ttl0}. Not on 10.1.1.0/24, so it goes to gateway R1.`;
        else if (s === 1 && k === 1) c = `R1 has ${hop.rows.length} rows. It knows next hops, not whole paths.`;
        else if (k < n || (s === 2 && k === 1)) c = `${hop.at}: ${ip2s(dst)} matches ${hits.map((r) => '/' + r.len).join(', ')}. Longest is /${hop.best.len}, so next hop ${NH[hop.best.nh]}. TTL now ${hop.ttl}.`;
        else if (R.end === 'ttl') c = `TTL hit 0 at ${hop.at} after ${R.hops.length} router hops${R.hops.length > 3 ? ', most of them between R2 and R3' : ''}. The packet is dropped and an ICMP "time exceeded" message goes back to the laptop.`;
        else if (R.end === 'I') c = `${ip2s(dst)} matched only 0.0.0.0/0 at R1 and R3, so it left through R3's ISP link with TTL ${hop.ttl}.`;
        else c = `Delivered to ${ip2s(dst)} on ${NH[R.end].replace('direct: ', '')} after ${R.hops.length} router hops; TTL ${ttl0} → ${hop.ttl}.`;
        ctx.say(c);
      }
      return { render: paint, onStep(i) { dst = s2ip(ctx.broken ? DEF[0] : DEF[i]); const n = run().nodes.length - 1; fp = [0, 1, 1, n, n][i]; }, onBreak(b) { if (b || ctx.step === 4) dst = s2ip(b ? DEF[0] : DEF[ctx.step]); const n = run().nodes.length - 1; fp = ctx.step >= 3 ? n : Math.min(fp, n); } };
    },
  });
  /* =====================================================================
     net.transport
     ===================================================================== */
  NX.register({
    id: 'net.transport',
    title: 'How TCP makes a lossy network reliable',
    hook: 'Passing numbered pages through a letterbox: every page carries a number, the reader calls back the next number they need, and the sender only lets a few pages ride at once, fewer when pages go missing.',
    steps: [
      { t: 'Three-way handshake', x: 'Before any data, the client sends SYN with a starting sequence number, the server answers SYN-ACK with its own, and the client confirms with ACK. Both sides now agree on numbers. Nothing here is encrypted; that is TLS, a separate layer on top.' },
      { t: 'Sequence numbers count bytes', x: 'Each segment is stamped with the number of its first byte. The receiver replies with the next byte it expects, so ACK 5001 means everything up to byte 5000 arrived. Missing bytes show up as a gap in the numbers.' },
      { t: 'A window of segments in flight', x: 'The sender may have up to cwnd segments sent but not yet acknowledged. Each round trip the ACKs come back, the window slides forward and the next batch goes out. A bigger window means more data per round trip.' },
      { t: 'Slow start doubles each round trip', x: 'A new connection does not know how much the network can take, so it starts small and every ACK grows cwnd by one segment, doubling it each round trip. Modern stacks start at 10 segments; this one starts at 1 so you can watch it grow.' },
      { t: 'Loss halves the window', x: 'A lost segment makes the receiver repeat the same ACK. After three duplicates the sender resends at once and halves cwnd, then grows by one segment per round trip. Delivery and order are guaranteed; delivery time is not.' },
    ],
    brk: { label: 'switch to UDP', x: 'UDP has no handshake, no sequence numbers, no ACKs and no window. A lost datagram is simply gone, and the sender never slows down for congestion. Right for live voice or games where late is useless; wrong for a file, where a gap is corruption.' },
    mount(ctx) {
      const ISN = 4000, SRV = 9000, NR = 12, CUR = [-1, 0, 2, 4, 6];
      let losses = new Set([5]), cur = 0;
      ctx.button('Next round trip', () => { cur = cur >= NR - 1 ? 0 : cur + 1; ctx.redraw(); }, { primary: true });
      ctx.button('Lose a segment', () => { if (cur < 0) cur = 0; losses.add(cur); ctx.redraw(); });
      ctx.button('Restart', () => { losses = new Set([5]); cur = 0; ctx.redraw(); });
      function sim() {
        const R = []; let c = 1, th = 64, base = 1, re = 0;
        for (let r = 0; r < NR; r++) {
          const udp = ctx.broken, cw = udp ? 8 : c, tiles = [];
          if (re && !udp) tiles.push({ n: re, re: 1 });
          while (tiles.length < cw) tiles.push({ n: base++ });
          const lossT = losses.has(r) ? tiles.find((t) => !t.re) : null;
          if (lossT) lossT.lost = 1;
          const after = lossT ? tiles.length - tiles.indexOf(lossT) - 1 : 0, fast = after >= 3;
          R.push({ r, cw, th, tiles, lost: lossT && lossT.n, fast, after });
          if (udp) { re = 0; continue; }
          re = lossT ? lossT.n : 0;
          if (lossT) { th = Math.max(2, Math.floor(c / 2)); c = fast ? th : 1; } else c = c < th ? Math.min(2 * c, th) : c + 1;
        }
        return R;
      }
      const byte = (n) => ISN + 1 + (n - 1) * 1000;
      function paint() {
        const W = ctx.w, wide = W >= NX.WIDE, pad = wide ? 24 : 14, s = ctx.step, udp = ctx.broken, R = sim(), rr = R[Math.max(0, cur)];
        let o = '';
        /* ---- ladder diagram ---- */
        const lx0 = pad + (wide ? 40 : 34), lx1 = wide ? pad + 330 : W - pad - 34, ly = 30, rh = wide ? 26 : 24;
        o += lab(lx0, 20, 'Client', { size: 14 }) + lab(lx1, 20, 'Server', { size: 14 });
        let msgs = udp ? [[1, 'datagram 1'], [1, 'datagram 2'], [1, 'datagram 3', 1], [1, 'datagram 4']] : [[1, `SYN seq=${ISN}`], [0, `SYN-ACK seq=${SRV} ack=${ISN + 1}`], [1, `ACK ack=${SRV + 1}`]];
        if (!udp && (s >= 1 || cur >= 0)) msgs = msgs.concat([[1, `seq=${byte(1)}, 1000 B`], [0, `ACK ${byte(2)}`], [1, `seq=${byte(2)}`], [1, `seq=${byte(3)}`], [0, `ACK ${byte(3)}`], [0, `ACK ${byte(4)}`]]);
        if (udp && s === 0) msgs = msgs.slice(0, 2);
        const lh = ly + 14 + msgs.length * rh + 8;
        o += ln(lx0, ly, lx0, lh, 'var(--ink)', 2.5) + ln(lx1, ly, lx1, lh, 'var(--ink)', 2.5);
        msgs.forEach(([dir, t, lost], i) => {
          const y = ly + 14 + i * rh, a = dir ? lx0 : lx1, b = dir ? lx1 : lx0, col = i < 3 && !udp ? NX.PALETTE[1] : dir ? ctx.color : NX.PALETTE[3];
          if (lost) { const mx = (a + b) / 2; o += NX.arrow(a, y + 1, mx, y + 1 + rh * 0.3, { color: 'var(--red)', width: 2.5, head: 0 }) + NX.crack(mx, y + 1 + rh * 0.3, 0.4); }
          else o += NX.arrow(a, y + 1, b, y + 1 + rh * 0.6, { color: col, width: 2.5, head: 9 });
          o += lab((lx0 + lx1) / 2 + (lost ? 40 : 0), y - 1, t, { size: 13, fill: lost ? 'var(--red)' : 'var(--ink)' });
        });
        let y = wide ? 30 : lh + 34;
        /* ---- the window strip ---- */
        const sx0 = wide ? pad + 380 : pad, sx1 = W - pad, sw = sx1 - sx0;
        if (udp && cur >= 0) {
          const all = R.slice(0, cur + 1).flatMap((q) => q.tiles), n = all.length, k = sw / n, miss = all.filter((t) => t.lost).map((t) => t.n);
          o += lab(sx0, y, wide ? `The server has datagrams 1–${n}${miss.length ? `, but ${miss.join(', ')} never came` : ''}` : `Server has 1–${n}${miss.length ? `, minus ${miss.join(', ')}` : ''}`, { anchor: 'start', size: 14, fill: miss.length ? 'var(--red)' : 'var(--ink)' });
          o += rc(sx0, y + 12, sw, 26, ctx.color, { r: 4 });
          all.forEach((t, i) => { if (t.lost) o += rc(sx0 + i * k - 1, y + 6, Math.max(4, k) + 2, 38, '#c8202f', { r: 2 }); });
          if (miss.length) o += lab(sx0, y + 60, 'a hole in the data: nothing will ever fill it', { anchor: 'start', size: 13, fill: 'var(--red)' });
          y += 74;
        } else if (s >= 2 && !udp) {
          const n = rr.tiles.length, tw2 = Math.min(30, sw / Math.max(n, 8)), lbl = tw2 >= 24;
          o += lab(sx0, y, wide ? `Round ${rr.r + 1}: window of ${n} segment${n > 1 ? 's' : ''} in flight (cwnd ${n})` : `Round ${rr.r + 1}: ${n} segment${n > 1 ? 's' : ''} in flight`, { anchor: 'start', size: 14 });
          rr.tiles.forEach((t, i) => { const x = sx0 + i * tw2, f = t.lost ? '#c8202f' : t.re ? NX.PALETTE[2] : ctx.color; o += rc(x + 1, y + 12, tw2 - 2, 26, f, { r: 3 }); if (lbl) o += lab(x + tw2 / 2, y + 30, String(t.n), { size: 13, halo: false, fill: NX.onCol(f) }); });
          o += rc(sx0 - 3, y + 8, n * tw2 + 6, 34, 'none', { stroke: 'var(--ink)', sw: 2.5, r: 6 });
          const reT = rr.tiles[0].re && n > 1, note = [lbl ? '' : reT ? `${rr.tiles[0].n} resent, then ${rr.tiles[1].n}–${rr.tiles[n - 1].n}` : `segments ${rr.tiles[0].n}–${rr.tiles[n - 1].n}`, rr.lost ? (rr.fast ? `${rr.lost} lost: ${rr.after} duplicate ACKs` : `${rr.lost} lost: timeout`) : lbl && reT ? `${rr.tiles[0].n} resent first` : ''].filter(Boolean).join(' · ');
          if (note) o += lab(sx0, y + 58, note, { anchor: 'start', size: 13, fill: rr.lost ? 'var(--red)' : 'var(--mute)' });
          y += 74;
        }
        /* ---- cwnd chart ---- */
        if (s >= 3 || (udp && s >= 1)) {
          const top = y + 22, ch = wide ? 150 : 140, bot = top + ch, cx0 = sx0 + 34, cx1 = sx1 - 8, vis = R.slice(0, Math.max(0, cur) + 1), mx = Math.max(16, ...R.map((q) => q.cw)), X = (r) => cx0 + (r + 0.5) * ((cx1 - cx0) / NR), Y = (v) => bot - (v / mx) * ch;
          o += lab(sx0, y + 4, udp ? 'Sending rate per round trip (no congestion control)' : 'cwnd per round trip (segments)', { anchor: 'start', size: 13, fill: 'var(--mute)' });
          o += ln(cx0, top, cx0, bot, 'var(--line)', 2) + ln(cx0, bot, cx1, bot, 'var(--line)', 2) + lab(cx0 - 6, top + 10, String(mx), { anchor: 'end', size: 13, fill: 'var(--mute)' }) + lab(cx0 - 6, bot, '0', { anchor: 'end', size: 13, fill: 'var(--mute)' });
          for (let r = 0; r < NR; r += wide ? 1 : 2) o += lab(X(r), bot + 18, String(r + 1), { size: 13, fill: 'var(--mute)' });
          const th = vis.length ? vis[vis.length - 1].th : 64;
          if (!udp && th < mx) o += ln(cx0, Y(th), cx1, Y(th), NX.PALETTE[2], 2, '6 5') + lab(cx1, Y(th) - 6, `ssthresh ${th}`, { anchor: 'end', size: 13, fill: 'var(--mute)' });
          o += pl(vis.map((q) => [X(q.r), Y(q.cw)]), udp ? 'var(--mute)' : ctx.color, 3);
          vis.forEach((q) => { const on = q.r === cur; if (q.lost) o += ln(X(q.r), Y(q.cw), X(q.r), bot, 'var(--red)', 2, '4 4'); o += `<circle cx="${X(q.r)}" cy="${Y(q.cw)}" r="${on ? 7 : 4.5}" fill="${q.lost ? 'var(--red)' : on ? ctx.color : 'var(--sheet)'}" stroke="${q.lost ? 'var(--red)' : ctx.color}" stroke-width="2.5"/>`; });
          if (vis.length) { const q = vis[vis.length - 1]; o += lab(X(q.r) + (q.r > NR - 3 ? -12 : 12), Y(q.cw) + (q.lost ? 20 : 5), String(q.cw), { anchor: q.r > NR - 3 ? 'end' : 'start', size: 15 }); }
          o += lab((cx0 + cx1) / 2, bot + 36, 'round trip', { size: 13, fill: 'var(--mute)' });
          y = bot + 44;
        }
        ctx.setH(Math.max(lh + 14, y + 6));
        ctx.draw(o);
        /* caption */
        let c;
        if (udp) c = s === 0 ? 'UDP: no handshake. The first datagram leaves at once, with no sequence numbers to track it.' : `UDP at a steady 8 datagrams per round trip.${R.slice(0, cur + 1).some((q) => q.lost) ? ` Datagram${R.slice(0, cur + 1).filter((q) => q.lost).length > 1 ? 's' : ''} ${R.slice(0, cur + 1).filter((q) => q.lost).map((q) => q.lost).join(', ')} never arrived and nothing resends ${R.slice(0, cur + 1).filter((q) => q.lost).length > 1 ? 'them' : 'it'}.` : ' Press "Lose a segment": nothing will notice.'}`;
        else if (s === 0 && cur < 0) c = `SYN ${ISN} → SYN-ACK ${SRV}, ack ${ISN + 1} → ACK ${SRV + 1}. Connected after one round trip, nothing encrypted.`;
        else if (s === 1) c = `Segment 1 carries bytes ${byte(1)}–${byte(2) - 1}; ACK ${byte(2)} means "send byte ${byte(2)} next".`;
        else if (cur > 0 && R[cur - 1].lost) c = `Round ${rr.r + 1}: segment ${R[cur - 1].lost} goes again first. cwnd ${R[cur - 1].cw} → ${rr.cw}${R[cur - 1].fast ? ' (halved)' : ' (timeout: back to 1)'}, ssthresh ${rr.th}; it now grows by 1 per round trip.`;
        else if (rr.lost) c = rr.fast ? `Round ${rr.r + 1}: segment ${rr.lost} lost. ${rr.after} later segments each trigger a duplicate ACK ${byte(rr.lost)}, so TCP resends it and halves cwnd: ${rr.cw} → ${Math.max(2, Math.floor(rr.cw / 2))}.` : `Round ${rr.r + 1}: segment ${rr.lost} lost with too few segments behind it for 3 duplicate ACKs. The retransmission timer fires and cwnd falls to 1.`;
        else c = `Round ${rr.r + 1}: cwnd ${rr.cw} segment${rr.cw > 1 ? 's' : ''} = ${rr.cw} KB per round trip${rr.cw < rr.th ? ', doubling (slow start)' : ', +1 per round trip (congestion avoidance)'}.`;
        ctx.say(c);
      }
      return { render: paint, onStep(i) { cur = CUR[i]; }, onBreak() { cur = Math.max(cur, CUR[ctx.step]); } };
    },
  });
  /* =====================================================================
     net.app
     ===================================================================== */
  NX.register({
    id: 'net.app',
    title: 'What happens when you type a URL',
    hook: 'Asking for directions in a city of signposts: a helper with a good memory asks city hall, then the district office, then the building, and only then do you knock and ask for the page.',
    steps: [
      { t: 'A name must become an address', x: 'The browser cannot connect to a name. It asks a recursive resolver, usually run by your network or provider, for the A record of www.shop.example: the IPv4 address behind the name.' },
      { t: 'The resolver walks the tree', x: 'With nothing cached, the resolver asks a root server, which points to the servers for example., which point to the servers for shop.example. That last, authoritative server gives the answer and a time to live (TTL).' },
      { t: 'Answers are cached for their TTL', x: 'The resolver keeps the answer for TTL seconds and replies from memory until it expires; then it asks again. DNS is not looked up once forever: a record can change, and caches only follow after the TTL runs out.' },
      { t: 'Connect: TCP, then TLS', x: 'The browser opens a TCP connection to port 443, then TLS checks the server certificate for www.shop.example and agrees keys. The content is now private, but the name is not: the resolver saw it, and the TLS hello usually carries it in plain text.' },
      { t: 'Ask: one HTTP request, one response', x: 'The browser sends GET /menu with a Host header and a cookie; the server answers 200 OK. HTTP itself remembers nothing between requests: the cookie is what carries your session from one request to the next.' },
    ],
    brk: { label: 'serve a stale DNS answer', x: 'The shop moved from 203.0.113.10 to 203.0.113.80, but the resolver cached the old record with a 24-hour TTL. Until it expires, everyone behind that resolver is sent to the old machine. Teams lower the TTL days before a move for exactly this reason.' },
    mount(ctx) {
      const TTL = 300, NEW = '203.0.113.80', OLD = '203.0.113.10', NAME = 'www.shop.example', RR = 10, RD = 30;
      let rtt = 40, age = 600;
      const sR = ctx.slider('Round trip to server', 10, 200, rtt, (v) => { rtt = v; ctx.redraw(); }, { step: 5, fmt: (v) => v + ' ms' });
      const sA = ctx.slider('Seconds since cached', 0, 900, age, (v) => { age = v; ctx.redraw(); }, { step: 10, fmt: (v) => v + ' s' });
      function paint() {
        const W = ctx.w, wide = W >= NX.WIDE, pad = wide ? 24 : 14, s = ctx.step, bad = ctx.broken, cached = bad || age < TTL, ip = bad ? OLD : NEW;
        vis(sA, s >= 2 && !bad);
        const hw3 = (W - 2 * pad + 8) / 3;
        const G = wide ? { B: [pad, 40, 200, 104], R: [pad + 316, 40, 240, 104], H: [0, 1, 2].map((i) => [W - pad - 330, 22 + i * 54, 330, 46]), S: [W - pad - 330, 210, 330, 112], O: [pad + 316, 210, 240, 112], tl: 360 }
          : { B: [pad, 14, W - 2 * pad, 58], R: [pad + 166, 110, W - 2 * pad - 172, 74], H: [0, 1, 2].map((i) => [pad + 166, 214 + i * 54, W - 2 * pad - 172, 46]), S: [pad, 110, 152, 112], O: [pad, 110, 152, 112], tl: 398 };
        const B = G.B, Rz = G.R, S = bad ? G.O : G.S;
        let o = '';
        const card = (b, title, lines, o2 = {}) => NX.sheet(b[0], b[1], b[2], b[3], { fill: o2.fill || 'var(--sheet)', stroke: o2.stroke || 'var(--line)', sw: o2.sw || 2 }) + lab(b[0] + 10, b[1] + 20, title, { anchor: 'start', size: 14, halo: false, fill: o2.tf || 'var(--ink)' }) + lines.map(([t, c], i) => lab(b[0] + 10, b[1] + 40 + i * 19, t, { anchor: 'start', size: 13, halo: false, fill: c || 'var(--mute)' })).join('');
        /* browser */
        o += card(B, 'Browser', []) + rc(B[0] + (wide ? 10 : 80), B[1] + (wide ? 30 : 16), B[2] - (wide ? 20 : 90), 26, 'var(--tint)', { r: 13, stroke: 'var(--line)', sw: 1.5 }) + mono(B[0] + (wide ? 22 : 92), B[1] + (wide ? 48 : 34), `${NAME}/menu`, { anchor: 'start', size: 13, halo: false });
        if (wide) o += lab(B[0] + 10, B[1] + 80, s === 0 && !bad ? 'own cache: empty' : `knows: ${ip}`, { anchor: 'start', size: 13, fill: 'var(--mute)' });
        /* resolver with its cache card */
        const left = bad ? 86400 - 3600 : TTL - age, cl = s >= 2 || bad ? (cached ? [`${NAME.slice(wide ? 0 : 4)} → ${wide ? ip : '.' + ip.split('.')[3]}`, bad ? 'var(--red)' : 'var(--good)'] : ['expired: must ask again', 'var(--red)']) : s >= 1 ? [wide ? `stores ${NEW}, TTL ${TTL} s` : `stores .80, TTL ${TTL}`, 'var(--ink)'] : ['cache: nothing yet', null];
        const cl2 = s >= 2 || bad ? [cached ? (bad ? `TTL left: ${Math.round(left / 3600)} h (stale)` : `TTL left: ${left} s`) : wide ? `cached ${age} s ago, TTL ${TTL}` : `cached ${age} s ago`, cached && bad ? 'var(--red)' : null] : null;
        o += card(Rz, wide ? 'Recursive resolver' : 'Resolver', [cl].concat(cl2 ? [cl2] : []), { stroke: bad ? 'var(--red)' : 'var(--line)' });
        const arrowL = (x1, y1, x2, y2, t, col, o2 = {}) => NX.arrow(x1, y1, x2, y2, { color: col, width: 3, dash: o2.dash }) + (t ? lab((x1 + x2) / 2 + (o2.dx || 0), (y1 + y2) / 2 - 7 + (o2.dy || 0), t, { size: 13, fill: col === 'var(--line)' ? 'var(--mute)' : 'var(--ink)' }) : '');
        if (wide) { o += arrowL(B[0] + B[2] + 4, B[1] + 30, Rz[0] - 4, Rz[1] + 30, '1 ask', ctx.color); if (s >= 1 || bad) o += arrowL(Rz[0] - 4, Rz[1] + 76, B[0] + B[2] + 4, B[1] + 76, '5 answer', NX.PALETTE[3]); }
        else { const ax = Rz[0] + Rz[2] / 2; o += arrowL(ax - 24, B[1] + B[3] + 4, ax - 24, Rz[1] - 4, '1', ctx.color, { dx: -10 }); if (s >= 1 || bad) o += arrowL(ax + 24, Rz[1] - 4, ax + 24, B[1] + B[3] + 4, '5', NX.PALETTE[3], { dx: 10 }); }
        /* the DNS tree */
        if (s >= 1 || bad) {
          const walk = !cached, H = G.H, said = wide ? ['"ask the example. servers"', '"ask the shop.example servers"', `"${NAME} is ${NEW}, TTL ${TTL}"`] : ['→ example.', '→ shop…', `.80, TTL ${TTL}`];
          const names = wide ? ['Root server  ( . )', 'TLD server  ( example. )', 'Authoritative  ( shop.example )'] : ['Root .', 'example.', 'shop.example'];
          H.forEach((b, i) => { o += card(b, names[i], walk ? [[said[i], i === 2 ? 'var(--ink)' : null]] : [['not asked', null]], { fill: walk ? 'var(--sheet)' : 'var(--tint)' }); const col = walk ? ctx.color : 'var(--line)', d = walk ? '' : '5 5'; o += wide ? arrowL(Rz[0] + Rz[2] + 4, Rz[1] + 18 + i * 32, b[0] - 4, b[1] + 23, `${i + 2}`, col, { dash: d, dy: 2 }) : pl([[Rz[0] + Rz[2], Rz[1] + 50], [W - 6, Rz[1] + 50], [W - 6, b[1] + 23]], col, 3, { d }) + NX.arrow(W - 6, b[1] + 23, b[0] + b[2] + 3, b[1] + 23, { color: col, width: 3, head: 9 }); });
          if (!walk) o += lab(wide ? Rz[0] + Rz[2] / 2 : Rz[0] + 4, wide ? Rz[1] + Rz[3] + 24 : Rz[1] + Rz[3] + 20, 'answered from cache', { anchor: wide ? 'middle' : 'start', size: 13, fill: bad ? 'var(--red)' : 'var(--good)' });
        }
        /* the web server conversation */
        const dns = cached ? RR : RR + 3 * RD;
        if (s >= 3 || bad) {
          if (bad && wide) o += card(G.S, `Web server ${NEW}`, [['the shop lives here now', 'var(--good)']], { fill: 'var(--tint)' });
          const lines = bad ? [['TCP SYN → refused', 'var(--red)'], ['nothing listens here', 'var(--red)']] : [[wide ? `TCP handshake · ${rtt} ms` : `TCP · ${rtt} ms`, 'var(--ink)'], [wide ? `TLS: certificate for ${NAME} · ${rtt} ms` : `TLS · ${rtt} ms`, 'var(--ink)']].concat(s >= 4 ? [[wide ? `GET /menu + cookie → 200 OK · ${rtt} ms` : 'GET /menu → 200', 'var(--ink)']] : []);
          o += card(S, bad ? `Old server ${wide ? OLD : '.10'}` : wide ? `Web server ${NEW}` : 'Web server', lines, { stroke: bad ? 'var(--red)' : ctx.color, sw: 3, tf: bad ? 'var(--red)' : 'var(--ink)' });
          if (bad) o += NX.crack(S[0] + S[2] - 22, S[1] + 22, 0.6);
          const sy = S[1] + 56;
          o += wide ? NX.arrow(B[0] + 60, B[1] + B[3] + 4, S[0] - 4, sy, { color: bad ? 'var(--red)' : ctx.color, width: 4, curve: 40 }) + lab((B[0] + 60 + S[0]) / 2, (B[1] + B[3] + sy) / 2 - 12, `connect to ${ip}:443`, { size: 13, fill: bad ? 'var(--red)' : 'var(--ink)' }) : NX.arrow(S[0] + 40, B[1] + B[3] + 4, S[0] + 40, S[1] - 4, { color: bad ? 'var(--red)' : ctx.color, width: 4 });
        }
        /* timeline */
        const segs = [['DNS', dns, NX.PALETTE[1]]].concat(bad ? [['TCP refused', rtt, '#c8202f']] : s >= 3 ? [['TCP', rtt, NX.PALETTE[3]], ['TLS', rtt, NX.PALETTE[5]]] : [], !bad && s >= 4 ? [['HTTP', rtt, ctx.color]] : []);
        const tot = segs.reduce((a, q) => a + q[1], 0), ty = G.tl, k = (W - 2 * pad) / Math.max(tot, bad || s >= 4 ? tot : 400);
        o += lab(pad, ty, s >= 1 || bad ? `${bad ? 'Until failure' : s >= 4 ? 'Time to first byte' : 'Time so far'}: ${tot} ms` : 'Time so far: waiting for DNS', { anchor: 'start', size: 14 });
        let x = pad;
        if (s >= 1 || bad) segs.forEach(([t, v, c]) => { const w = v * k; o += rc(x, ty + 10, Math.max(2, w - 2), 28, c, { r: 4 }); const lt = w > tw(`${t} ${v}`, 13) + 10 ? `${t} ${v}` : w > tw(t, 13) + 8 ? t : ''; if (lt) o += lab(x + w / 2, ty + 29, lt, { size: 13, halo: false, fill: NX.onCol(c) }); x += w; });
        ctx.setH(ty + 52);
        ctx.draw(o);
        let c;
        if (bad) c = `Cached answer ${OLD} still has ${Math.round(left / 3600)} h to live, so the browser connects to the old server and is refused after ${RR + rtt} ms. The shop at ${NEW} is never asked.`;
        else if (s === 0) c = `Browser: no cached address for ${NAME}. Step 1: ask the resolver for its A record.`;
        else if (s === 1) c = cached ? `The resolver still has the answer cached (${TTL - age} s left), so no walk: ${RR} ms. Drag "Seconds since cached" past ${TTL} to see the walk.` : `Cold cache: root, then example., then shop.example answers ${NEW} with TTL ${TTL} s. DNS took ${RR} + 3 × ${RD} = ${dns} ms.`;
        else if (s === 2) c = cached ? `Cached ${age} s ago with TTL ${TTL}: answered from memory in ${RR} ms, ${TTL - age} s left.` : `The entry expired ${age - TTL} s ago, so the resolver walks the tree again: ${dns} ms.`;
        else if (s === 3) c = `TCP handshake ${rtt} ms, then TLS ${rtt} ms: certificate for ${NAME} checked, keys agreed. The resolver and anyone watching the TLS hello still saw the name.`;
        else c = `GET /menu → 200 OK. First byte after ${tot} ms: DNS ${dns}, TCP ${rtt}, TLS ${rtt}, HTTP ${rtt}.`;
        ctx.say(c);
      }
      return { render: paint, onStep(i) { setSlider(sA, i === 2 ? 120 : 600); } };
    },
  });
})();

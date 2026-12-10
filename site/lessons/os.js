/* NEXUS-CS "How it works" lessons: Operating Systems (8 skill nodes). See lessons/README.md. */
(function () {
  'use strict';
  const T = NX.label, P = NX.PALETTE;
  const r1 = (v) => Math.round(v * 10) / 10;
  const hex = (n, d) => '0x' + n.toString(16).toUpperCase().padStart(d || 3, '0');
  const R = (x, y, w, h, fill, o = {}) => `<rect x="${r1(x)}" y="${r1(y)}" width="${r1(Math.max(0, w))}" height="${r1(Math.max(0, h))}" rx="${o.r ?? 4}" fill="${fill}"${o.st ? ` stroke="${o.st}" stroke-width="${o.sw || 2}"` : ''}${o.dash ? ` stroke-dasharray="${o.dash}"` : ''}${o.op != null ? ` opacity="${o.op}"` : ''}/>`;
  const Ln = (x1, y1, x2, y2, c, w, dash) => `<line x1="${r1(x1)}" y1="${r1(y1)}" x2="${r1(x2)}" y2="${r1(y2)}" stroke="${c || 'var(--line)'}" stroke-width="${w || 2}" stroke-linecap="round"${dash ? ` stroke-dasharray="${dash}"` : ''}/>`;
  const G = (inner, o = {}) => `<g${o.op != null ? ` opacity="${o.op}"` : ''}${o.tr ? ` transform="${o.tr}"` : ''}>${inner}</g>`;
  const lite = (c, t) => NX.mix(c, '#ffffff', t ?? 0.55);
  const RED = '#c8202f', OK = '#1f7a4a', DARK = '#2b2420';
  const outSync = (inp, v) => { inp.value = v; if (inp.nextElementSibling) inp.nextElementSibling.textContent = String(v); };

  /* ---------------- os.process ---------------- */
  NX.register({
    id: 'os.process',
    title: 'How a process pauses and resumes without losing its place',
    hook: 'Every running program is a traveller with a backpack. When the CPU is handed to someone else, the traveller packs its exact state into the backpack and waits in the right room for its next turn.',
    steps: [
      { t: 'A program becomes a process', x: 'A program is a file on disk. Launching it makes a process: a PID, its own memory map, open files and a process control block (PCB) to keep its state. Launch the same file three times and you get three processes.' },
      { t: 'Ready: everything but the CPU', x: 'Admitted processes wait in the ready queue. Each has its memory and files set up; all it lacks is a turn on the CPU.' },
      { t: 'Running: the CPU holds the live state', x: 'The dispatcher puts one process on the CPU. Every instruction moves its program counter (PC) and changes its registers, while its PCB still holds the values from its last switch.' },
      { t: 'Context switch: pack, swap, unpack', x: "A timer interrupt ends the turn. The kernel copies the CPU registers into the outgoing PCB, then loads the next process's saved registers, so each one resumes exactly where it stopped." },
      { t: 'Waiting, and done', x: 'A process that asks for the disk moves to Waiting and gives up the CPU until the data arrives. A process that exits becomes a zombie: it uses no CPU and keeps only its exit code until its parent collects it.' },
    ],
    brk: { label: 'skip the register save and restore', x: "The kernel changes who is running but leaves the registers alone. The next process carries on with the previous one's PC and accumulator, so it computes with someone else's numbers in the middle of someone else's work." },
    mount(ctx) {
      const INC = [1, 10, 100], COL = [P[0], P[3], P[5]], nm = (j) => 'P' + (j + 1);
      const S2 = ['admit', 'go', 'run', 'run', 'run'], S3 = S2.concat(['timer', 'run', 'run']), S4 = S3.concat(['io', 'run', 'exit', 'run']);
      const SCRIPT = [[], ['admit'], S2, S3, S4];
      let extra = [];
      const fresh = () => ({ ps: INC.map((inc, i) => ({ i, inc, pc: 0x400, acc: 0, st: 'New', io: 0 })), cpu: { pc: 0x400, acc: 0, src: -1 }, run: -1, prev: -1, rq: [], sw: 0, out: -1, inn: -1, how: '', note: '' });
      function act(S, a, brk) {
        const p = S.ps, r = S.run;
        const go = () => {
          if (S.run >= 0 || !S.rq.length) return;
          const j = S.rq.shift(); S.run = j; p[j].st = 'Running'; S.inn = j;
          if (!brk || S.prev < 0) S.cpu = { pc: p[j].pc, acc: p[j].acc, src: j }; else if (S.prev !== j) S.cpu.src = S.prev;
        };
        S.note = '';
        if (a === 'admit') p.forEach((q) => { if (q.st === 'New') { q.st = 'Ready'; S.rq.push(q.i); } });
        else if (a === 'go') go();
        else if (a === 'run') {
          if (r >= 0) { S.cpu.pc += 4; S.cpu.acc += p[r].inc; S.prev = r; }
          p.forEach((q) => { if (q.st === 'Waiting' && --q.io <= 0) { q.st = 'Ready'; S.rq.push(q.i); S.note = `${nm(q.i)}'s disk read finished, so it is back in Ready. `; } });
          go();
        } else if (r < 0) S.note = 'Nothing is running right now. ';
        else if (a === 'timer' && !S.rq.length) S.note = 'Nobody else is ready, so the timer lets it keep the CPU. ';
        else {
          if (a !== 'exit' && !brk) { p[r].pc = S.cpu.pc; p[r].acc = S.cpu.acc; }
          p[r].st = a === 'timer' ? 'Ready' : a === 'io' ? 'Waiting' : 'Done';
          if (a === 'timer') S.rq.push(r);
          if (a === 'io') p[r].io = 3;
          S.prev = r; S.out = r; S.how = a; S.run = -1; S.sw++; go();
        }
      }
      const push = (a, need) => { if (ctx.step < need) { ctx.go(need); return; } if (extra.length < 80) extra.push(a); ctx.redraw(); };
      ctx.button('Run one instruction', () => push('run', 2), { primary: true });
      ctx.button('Timer interrupt', () => push('timer', 3));
      ctx.button('Ask for the disk', () => push('io', 4));
      ctx.button('Reset', () => { extra = []; ctx.redraw(); });

      function paint() {
        const W = ctx.w, s = ctx.step, wide = W >= NX.WIDE, pad = wide ? 24 : 14, brk = ctx.broken;
        const A = fresh(), B = fresh();
        SCRIPT[s].concat(extra).forEach((a) => { act(A, a, brk); act(B, a, false); });
        const M = {};
        if (wide) {
          const g = 72, wt = [1.6, 2.5, 3.3, 1.8], tot = W - 2 * pad - 3 * g; let x = pad;
          ['New', 'Ready', 'Running', 'Done'].forEach((k, i) => { M[k] = { x, y: 34, w: (tot * wt[i]) / 9.2, h: 112 }; x += M[k].w + g; });
          const a = M.Ready.x + M.Ready.w / 2; M.Waiting = { x: a, y: 196, w: M.Running.x + M.Running.w / 2 - a, h: 84 };
        } else {
          const fw = W - 2 * pad, hw = (fw - 16) / 2;
          Object.assign(M, { New: { x: pad, y: 82, w: fw, h: 54 }, Ready: { x: pad, y: 166, w: fw, h: 56 }, Running: { x: pad, y: 254, w: fw, h: 90 }, Waiting: { x: pad, y: 386, w: hw, h: 78 }, Done: { x: pad + hw + 16, y: 386, w: hw, h: 78 } });
        }
        const { New: N, Ready: Rd, Running: Ru, Waiting: Wt, Done: D } = M;
        const LAB = { New: 'New', Ready: 'Ready queue', Running: 'Running', Waiting: wide ? 'Waiting for I/O' : 'Waiting', Done: 'Done (zombie)' };
        let o = '';
        Object.keys(M).forEach((k) => { const m = M[k], hot = k === 'Running'; o += NX.zone(m.x, m.y, m.w, m.h, LAB[k], { color: hot ? ctx.color : 'var(--line)', fill: hot ? 'var(--sheet)' : 'none', textFill: hot ? 'var(--ink)' : 'var(--mute)' }); });
        const ar = (x1, y1, x2, y2, t, lx, ly, an) => NX.arrow(x1, y1, x2, y2, { color: 'var(--mute)', width: 2, head: 9 }) + T(lx, ly, t, { size: 13, fill: 'var(--mute)', anchor: an || 'middle' });
        if (wide) {
          const gx = (a, b) => (a.x + a.w + b.x) / 2, xi = Ru.x + 44, xo = Rd.x + Rd.w - 44, my = (Ru.y + Ru.h + Wt.y) / 2;
          o += ar(N.x + N.w + 6, N.y + 64, Rd.x - 6, Rd.y + 64, 'admit', gx(N, Rd), N.y + 54);
          o += ar(Rd.x + Rd.w + 6, Rd.y + 40, Ru.x - 6, Ru.y + 40, 'dispatch', gx(Rd, Ru), Rd.y + 30);
          o += ar(Ru.x - 6, Ru.y + 78, Rd.x + Rd.w + 6, Rd.y + 78, 'timer', gx(Rd, Ru), Rd.y + 98);
          o += ar(Ru.x + Ru.w + 6, Ru.y + 56, D.x - 6, D.y + 56, 'exit', gx(Ru, D), Ru.y + 46);
          o += ar(xi, Ru.y + Ru.h + 4, xi, Wt.y - 4, 'I/O request', xi + 10, my, 'start');
          o += ar(xo, Wt.y - 4, xo, Rd.y + Rd.h + 4, 'I/O done', xo - 10, my, 'end');
        } else {
          const ax = W - pad - 24, m1 = (a, b) => (a.y + a.h + b.y) / 2 + 5, ly = Ru.y + Ru.h + 19;
          o += ar(ax, N.y + N.h + 4, ax, Rd.y - 4, 'admit', ax - 10, m1(N, Rd), 'end');
          o += ar(ax, Rd.y + Rd.h + 4, ax, Ru.y - 4, 'dispatch', ax - 10, m1(Rd, Ru), 'end');
          o += ar(ax - 116, Ru.y - 4, ax - 116, Rd.y + Rd.h + 4, 'timer', ax - 126, m1(Rd, Ru), 'end');
          o += ar(Wt.x + Wt.w - 30, Ru.y + Ru.h + 4, Wt.x + Wt.w - 30, Wt.y - 4, 'I/O', Wt.x + Wt.w - 40, ly, 'end');
          o += ar(D.x + D.w - 30, Ru.y + Ru.h + 4, D.x + D.w - 30, D.y - 4, 'exit', D.x + D.w - 40, ly, 'end');
        }
        /* the program file */
        const py = wide ? 312 : 492, cols = wide ? 4 : 3, gp = wide ? 16 : 8, cw = (W - 2 * pad - (cols - 1) * gp) / cols, ch = wide ? 138 : 114;
        if (wide) {
          o += NX.sheet(pad, py, cw, ch, { fill: 'var(--tint)' }) + T(pad + 12, py + 22, 'tally: program file on disk', { anchor: 'start', size: 14, halo: false });
          ['0x400', '0x404', '0x408', '0x40C'].forEach((ad, k) => (o += T(pad + 12, py + 48 + k * 21, `${ad}  add acc, n`, { anchor: 'start', size: 13, font: 'm', fill: 'var(--mute)', halo: false })));
          o += ar(pad + 60, py - 6, pad + 60, N.y + N.h + 6, 'launched 3 times', pad + 72, (py + N.y + N.h) / 2 + 5, 'start');
        } else {
          o += NX.sheet(pad, 10, W - 2 * pad, 38, { fill: 'var(--tint)' }) + T(pad + 12, 34, 'tally: program file on disk', { anchor: 'start', size: 14, halo: false });
          o += ar(W / 2, 52, W / 2, N.y - 4, 'launched 3 times', W / 2 + 10, 70, 'start');
        }
        /* travellers in their rooms */
        const trav = (x, y, j, op) => G(`<rect x="${r1(x + 6)}" y="${r1(y - 21)}" width="17" height="22" rx="5" fill="var(--kraft)" stroke="var(--kraft-d)" stroke-width="1.5"/>` + NX.token(x, y, nm(j), { r: 18, fill: COL[j], size: 14 }), { op });
        const put = (m, list, sub) => { const sp = list.length > 1 ? Math.min(50, (m.w - 60) / (list.length - 1)) : 0; list.forEach((j, n) => { const x = m.x + 30 + n * sp, y = m.y + m.h / 2 + (sub ? -8 : 2); o += trav(x, y, j, sub === 'exit 0' ? 0.55 : 1); if (sub) o += T(x, y + 37, typeof sub === 'function' ? sub(j) : sub, { size: 13, fill: 'var(--mute)' }); }); };
        put(N, A.ps.filter((q) => q.st === 'New').map((q) => q.i));
        put(Rd, A.rq);
        put(Wt, A.ps.filter((q) => q.st === 'Waiting').map((q) => q.i), (j) => `${A.ps[j].io} to go`);
        put(D, A.ps.filter((q) => q.st === 'Done').map((q) => q.i), 'exit 0');
        /* the CPU */
        const c = A.cpu, r = A.run, bad = brk && r >= 0 && c.src >= 0 && c.src !== r;
        if (r >= 0) o += trav(Ru.x + 30, Ru.y + Ru.h / 2 + 6, r);
        const kx = Ru.x + 62, kw = Ru.w - 74, ky = Ru.y + 12, kh = Ru.h - 24, bw = (kw - 36) / 2;
        o += NX.sheet(kx, ky, kw, kh, { fill: 'var(--tint)', stroke: bad ? 'var(--red)' : ctx.color, shadow: false });
        o += T(kx + 12, ky + 20, 'CPU registers', { anchor: 'start', size: 13, fill: 'var(--mute)', halo: false });
        if (bad) o += T(kx + kw - 12, ky + 20, `${nm(c.src)}'s values`, { anchor: 'end', size: 13, fill: 'var(--red)', halo: false });
        const rf = r >= 0 && c.src >= 0 ? lite(COL[c.src], 0.5) : '#ece5d8';
        [['PC', hex(c.pc)], ['ACC', String(c.acc)]].forEach(([k, v], n) => (o += NX.box(kx + 12 + n * (bw + 12), ky + 30, bw, kh - 42, r >= 0 ? `${k} ${v}` : `${k} -`, { fill: rf, size: 15, font: 'm', shadow: false })));
        if (bad) o += NX.crack(kx + kw - 10, ky + kh - 8, 0.5);
        /* the PCBs (backpacks) */
        A.ps.forEach((q, j) => {
          const x = pad + (wide ? j + 1 : j) * (cw + gp), live = r === j;
          o += NX.sheet(x, py, cw, ch, { stroke: live ? ctx.color : 'var(--line)' }) + R(x, py, cw, 28, COL[j], { r: 6 });
          o += T(x + 10, py + 19, wide ? `${nm(j)} PCB · tally ${INC[j]}` : `${nm(j)} PCB`, { anchor: 'start', size: 14, fill: NX.onCol(COL[j]), halo: false });
          const st = (q.st === 'Done' ? 'zombie' : q.st).toLowerCase();
          const rows = (wide ? [['state', st]] : [['', st]]).concat([['PC', hex(q.pc)], ['ACC', String(q.acc)]], wide ? [['memory', 'own page table'], ['files', 'fd 0, 1, 2']] : [['files', '0 1 2']]);
          rows.forEach(([k, v], n) => { const yy = py + 47 + n * 20, stale = live && (k === 'PC' || k === 'ACC'); o += T(x + 10, yy, k, { anchor: 'start', size: 13, fill: 'var(--mute)', halo: false }) + T(x + (k ? (wide ? 78 : 46) : 10), yy, v, { anchor: 'start', size: 14, font: k === 'PC' ? 'm' : 't', fill: stale ? 'var(--mute)' : 'var(--ink)', halo: false }); });
        });
        if (s >= 3 && A.sw && A.out >= 0 && A.out !== A.inn) {
          const badge = (j, t, b) => { const bwd = wide ? 88 : 80, x = pad + (wide ? j + 1 : j) * (cw + gp) + cw - bwd - 6; o += R(x, py - 13, bwd, 24, b ? RED : ctx.color, { r: 12 }) + T(x + bwd / 2, py + 4, t, { size: 13, fill: '#ffffff', halo: false }); };
          badge(A.out, A.how === 'exit' ? 'exited' : brk ? 'not saved' : 'saved', brk && A.how !== 'exit');
          if (A.inn >= 0 && A.ps[A.inn].st === 'Running') badge(A.inn, brk ? 'not loaded' : 'loaded', brk);
        }
        ctx.setH(py + ch + 14);
        ctx.draw(o);
        const tr = B.cpu, last = SCRIPT[s].concat(extra).slice(-1)[0];
        let cap;
        if (s === 0) cap = 'One program file, three launches: P1, P2 and P3 share the code of tally, but each has its own PID, memory map and PCB.';
        else if (s === 1 && !extra.length) cap = `Ready queue: ${A.rq.map(nm).join(', ')}. Each is set up and waiting for a turn on the CPU.`;
        else if (r < 0) cap = A.note + 'The CPU is idle until a process is ready.';
        else if (bad) cap = A.note + `${nm(r)} is running on ${nm(c.src)}'s leftovers: PC ${hex(c.pc)}, ACC ${c.acc}. Its own state would be PC ${hex(tr.pc)}, ACC ${tr.acc}.`;
        else if (!extra.length && s === 2) cap = `P1 is running: PC ${hex(c.pc)}, ACC ${c.acc}. Its PCB still says PC 0x400, ACC 0, because a PCB is only written at a switch.`;
        else if (!extra.length && s === 4) cap = `P2 waits for the disk (${A.ps[1].io} more instruction). P3 exited and is a zombie holding exit code 0. P1 resumed from its PCB at PC 0x40C and is now at ${hex(c.pc)}.`;
        else if (last === 'run') cap = A.note + `${nm(r)} ran one instruction: PC ${hex(c.pc)}, ACC ${c.acc}.`;
        else cap = A.note + `Switch ${A.sw}: ${nm(A.out)}'s registers ${A.how === 'exit' ? 'were dropped as it exited' : 'were packed into its PCB'}; ${nm(r)} resumed at PC ${hex(c.pc)}, ACC ${c.acc}.`;
        ctx.say(cap);
      }
      return { render: paint, onStep() { extra = []; } };
    },
  });

  /* ---------------- os.threads ---------------- */
  NX.register({
    id: 'os.threads',
    title: 'How threads share a process but never a stack',
    hook: 'A process is a house. Its threads are workers inside: they share the bookshelf (code), the kitchen (heap) and the phone line (open files), but each carries a private notebook (its stack) and a pencil marking its place (its PC).',
    steps: [
      { t: 'One house, one address space', x: 'A process owns an address space: its code, global data, heap and open files. Its first thread runs main() with one stack and one set of registers.' },
      { t: 'A new thread gets a notebook, nothing more', x: 'Creating a thread allocates a fresh stack and a register set, including a PC and a stack pointer (SP). Code, heap and files are not copied: the new worker walks into the same house.' },
      { t: 'Each stack grows its own frames', x: "A call pushes a frame with that call's local variables and return address onto the calling thread's stack. Two threads can be deep inside different functions at the same moment." },
      { t: 'The heap is shared, really shared', x: 'A pointer to a heap object means the same thing in every thread, so a write by one is seen by all. That is what makes threads cheap to cooperate, and why they need locks.' },
      { t: 'Switching workers is cheaper than switching houses', x: 'A thread switch saves and loads registers but keeps the page table, so cached address translations stay valid. A process switch also changes the address space. Neither is free: both enter the kernel and cool the caches.' },
    ],
    brk: { label: 'make two threads share one stack', x: "Both threads now push frames onto the same memory, so their frames land on the same addresses. Each overwrites the other's locals and return address, and the next return jumps somewhere wrong." },
    mount(ctx) {
      const CH = [['main', 'work', 'add', 'log', 'fmt'], ['worker', 'parse', 'scan', 'log', 'fmt']];
      const ARG = { main: '()', work: '(n=3)', add: '(a, b)', log: '(msg)', fmt: '(s)', worker: '(id)', parse: '(buf)', scan: '(i)' };
      const FN = ['main', 'work', 'add', 'log', 'worker', 'parse', 'scan', 'fmt'], COL = [P[0], P[3], P[5], P[6]];
      let th = [], cur = 0, sw = 0, msg = '';
      const reset = (s) => { th = [{ d: s >= 2 ? 3 : 1, c: 0 }]; if (s >= 1) th.push({ d: s >= 2 ? 2 : 1, c: 1 }); cur = s >= 4 ? 1 : 0; sw = s >= 4 ? 1 : 0; msg = ''; };
      const top = (t) => CH[t.c][t.d - 1], base = (i) => (ctx.broken ? 0x7F00 : 0x7F00 - i * 0x1000), sp = (i) => base(i) - th[i].d * 0x40;
      reset(ctx.step);
      ctx.button('Spawn a thread', () => { if (ctx.step < 1) return ctx.go(1); if (th.length < 4) { th.push({ d: 1, c: 1 }); msg = `T${th.length} spawned with a new stack at ${hex(base(th.length - 1), 4)} and its own PC and SP. Nothing else was copied.`; } else msg = 'Four workers is plenty for this house.'; ctx.redraw(); });
      ctx.button('Call a function', () => { if (ctx.step < 2) return ctx.go(2); const t = th[cur]; if (t.d < 5) { t.d++; msg = `T${cur + 1} called ${top(t)}(): a new frame on its own stack, SP now ${hex(sp(cur), 4)}.`; } else msg = 'Five frames deep is enough for this picture.'; ctx.redraw(); });
      ctx.button('Return', () => { const t = th[cur]; if (t.d > 1) { const f = top(t); t.d--; msg = `T${cur + 1} returned from ${f}(): its frame is popped, SP back to ${hex(sp(cur), 4)}.`; } ctx.redraw(); });
      ctx.button('Switch thread', () => { if (ctx.step < 4) return ctx.go(4); if (th.length > 1) { const a = cur; cur = (cur + 1) % th.length; sw++; msg = `Switch ${sw}: saved T${a + 1}'s registers and loaded T${cur + 1}'s (PC in ${top(th[cur])}, SP ${hex(sp(cur), 4)}). Same page table.`; } ctx.redraw(); });

      function paint() {
        const W = ctx.w, s = ctx.step, wide = W >= NX.WIDE, pad = wide ? 24 : 14, brk = ctx.broken, n = th.length, iw = W - 2 * pad;
        const rb = 58, sy = rb + 14, sh = wide ? 128 : 162, ty = sy + sh + 20;
        const maxD = Math.max(2, ...th.map((t) => t.d)), fy0 = ty + (wide ? 48 : 74), fh = wide ? 28 : 24, fg = 4, hb = fy0 + maxD * (fh + fg) + 10;
        let o = NX.sheet(pad - 8, rb, iw + 16, hb - rb, { fill: 'var(--sheet)', stroke: 'var(--kraft-d)' });
        o += `<path d="M${pad - 16},${rb + 2} L${W / 2},12 L${W - pad + 16},${rb + 2} Z" fill="var(--kraft)" stroke="var(--kraft-d)" stroke-width="2" stroke-linejoin="round"/>`;
        o += T(W / 2, rb - 10, wide ? 'Process 42: one address space, one page table' : 'Process 42: one address space', { size: 14, halo: false });
        /* shared rooms */
        const gap = wide ? 14 : 8, fr = wide ? [0.4, 0.33, 0.27] : [1 / 3, 1 / 3, 1 / 3], inner = iw - 2 * gap, rm = []; let rx = pad;
        fr.forEach((f) => { rm.push({ x: rx, w: inner * f }); rx += inner * f + gap; });
        const TT = wide ? ['code (shared)', 'heap (shared)', 'open files (shared)'] : ['code', 'heap', 'files'];
        rm.forEach((m, k) => (o += NX.sheet(m.x, sy, m.w, sh, { fill: 'var(--tint)', shadow: false }) + T(m.x + 10, sy + 20, TT[k], { anchor: 'start', size: 13, fill: 'var(--mute)', halo: false })));
        const at = {};
        FN.forEach((f, k) => {
          const col = wide && k >= 4 ? 1 : 0, row = wide ? k % 4 : k, x = rm[0].x + 12 + col * (rm[0].w / 2), y = sy + (wide ? 48 : 42) + row * (wide ? 22 : 16);
          const lab = wide ? f + '()' : f; at[f] = { x: x + lab.length * 7.8 + 9, y: y - 5 };
          o += T(x, y, lab, { anchor: 'start', size: 13, font: 'm', halo: false });
        });
        const cnt = {};
        th.forEach((t, i) => { const f = top(t), k = (cnt[f] = (cnt[f] || 0) + 1) - 1; o += `<circle cx="${r1(at[f].x + k * 10)}" cy="${r1(at[f].y)}" r="4.5" fill="${COL[i]}" stroke="var(--sheet)" stroke-width="1.5"/>`; });
        const hR = rm[1], hx = hR.x + 12, hw = hR.w - 24, hy = sy + 34, hh = wide ? 56 : 70;
        o += NX.sheet(hx, hy, hw, hh, { fill: 'var(--sheet)', stroke: s >= 3 ? ctx.color : 'var(--line)' });
        (wide ? ['list @0x2000', '[3, 7, 9]'] : ['list', '@0x2000', '[3, 7, 9]']).forEach((l, k) => (o += T(hx + hw / 2, hy + 22 + k * 19, l, { size: k ? 13 : 14, font: 'm', fill: k ? 'var(--mute)' : 'var(--ink)', halo: false })));
        const fR = rm[2];
        (wide ? ['fd 0  stdin', 'fd 1  stdout', 'fd 3  log.txt'] : ['0 stdin', '1 stdout', '3 log']).forEach((l, k) => (o += T(fR.x + 12, sy + (wide ? 50 : 46) + k * 22, l, { anchor: 'start', size: 13, font: 'm', halo: false })));
        /* the workers */
        const cg = wide ? 16 : 8, cw = wide ? Math.min(240, (iw - (n - 1) * cg) / n) : (iw - (n - 1) * cg) / n, cx = (i) => pad + i * (cw + cg);
        th.forEach((t, i) => {
          const x = cx(i);
          if (i === cur) o += R(x - 4, ty - 6, cw + 8, wide ? 46 : 72, 'none', { st: ctx.color, sw: 2.5, r: 8 });
          o += NX.token(x + 18, ty + 16, 'T' + (i + 1), { r: wide ? 17 : 15, fill: COL[i], size: 14 });
          if (wide) o += T(x + 44, ty + 13, `PC → ${top(t)}()`, { anchor: 'start', size: 13, halo: false }) + T(x + 44, ty + 31, `SP ${hex(sp(i), 4)}`, { anchor: 'start', size: 13, font: 'm', fill: 'var(--mute)', halo: false }) + (i === cur ? T(x + cw - 6, ty + 13, 'on CPU', { anchor: 'end', size: 13, fill: 'var(--mute)', halo: false }) : '');
          else o += T(x + 4, ty + 48, `PC ${top(t)}`, { anchor: 'start', size: 13, halo: false }) + T(x + 4, ty + 64, hex(sp(i), 4), { anchor: 'start', size: 13, font: 'm', fill: 'var(--mute)', halo: false });
        });
        const frame = (x, y, w, f, i, hot, addr) => { const fill = hot ? lite(COL[i], 0.5) : 'var(--sheet)'; return NX.sheet(x, y, w, fh, { fill, stroke: 'var(--line)', shadow: false }) + T(x + 8, y + fh / 2 + 5, wide ? f + ARG[f] : f, { anchor: 'start', size: 13, font: 'm', fill: hot ? DARK : 'var(--ink)', halo: false }) + (wide ? T(x + w - 8, y + fh / 2 + 5, hex(addr, 4), { anchor: 'end', size: 13, font: 'm', fill: hot ? '#5d5249' : 'var(--mute)', halo: false }) : ''); };
        let lostN = 0;
        if (!brk) th.forEach((t, i) => {
          o += R(cx(i) - 2, fy0 - 6, cw + 4, maxD * (fh + fg) + 8, 'none', { st: 'var(--line)', sw: 1.5, dash: '5 4', r: 6 });
          for (let d = 0; d < t.d; d++) o += frame(cx(i), fy0 + d * (fh + fg), cw, CH[t.c][d], i, d === t.d - 1, base(i) - (d + 1) * 0x40);
        });
        else {
          const w2 = wide ? 300 : iw - 130;
          o += R(pad - 2, fy0 - 6, w2 + 4, maxD * (fh + fg) + 8, 'none', { st: 'var(--red)', sw: 1.5, dash: '5 4', r: 6 });
          for (let d = 0; d < maxD; d++) {
            const wr = th.map((t, i) => (t.d > d ? i : -1)).filter((i) => i >= 0); if (!wr.length) continue;
            const y = fy0 + d * (fh + fg), w0 = wr[wr.length - 1];
            wr.slice(0, -1).forEach((i, k) => (o += G(NX.sheet(pad + 6 + k * 4, y + 3, w2 - 6, fh, { fill: lite(COL[i], 0.5), shadow: false }), { tr: `rotate(-2 ${pad} ${y})` })));
            o += frame(pad, y, w2, CH[th[w0].c][d], w0, true, 0x7F00 - (d + 1) * 0x40);
            if (wr.length > 1) { lostN++; o += NX.crack(pad + w2 - 12, y + fh / 2, 0.45) + T(pad + w2 + 12, y + fh / 2 + 5, `T${wr[0] + 1}'s ${CH[th[wr[0]].c][d]} lost`, { anchor: 'start', size: 13, fill: 'var(--red)' }); }
          }
        }
        if (s >= 3) th.forEach((t, i) => (o += NX.arrow(cx(i) + 30, ty - 4, hx + hw * (n > 1 ? 0.25 + (0.5 * i) / (n - 1) : 0.5), hy + hh + 4, { color: COL[i], width: 2.5, dash: '6 4', head: 9, curve: wide ? -30 : -12 })));
        let H = hb + 14;
        if (s >= 4) {
          const y = hb + 22, w2 = wide ? (iw - 16) / 2 : iw, h2 = 74;
          [[`Thread switch (${sw} so far)`, 'saves and loads: PC, SP, registers', 'keeps: page table, TLB entries, heap', OK], ['Process switch', 'saves and loads: PC, SP, registers', 'also: new page table, TLB flushed', RED]].forEach((c, k) => {
            const x = pad + (wide ? k * (w2 + 16) : 0), yy = y + (wide ? 0 : k * (h2 + 10));
            o += NX.sheet(x, yy, w2, h2, { fill: k ? 'var(--tint)' : 'var(--sheet)', stroke: k ? 'var(--line)' : ctx.color });
            o += T(x + 12, yy + 22, c[0], { anchor: 'start', size: 15, font: 'd', halo: false }) + T(x + 12, yy + 44, c[1], { anchor: 'start', size: 13, fill: 'var(--mute)', halo: false }) + T(x + 12, yy + 63, c[2], { anchor: 'start', size: 13, fill: k ? 'var(--red)' : 'var(--good)', halo: false });
          });
          H = y + (wide ? h2 : 2 * h2 + 10) + 14;
        }
        ctx.setH(H);
        ctx.draw(o);
        let cap = msg;
        if (brk) cap = n < 2 ? "Only one thread so far: spawn another and watch it write over T1's frames." : `Every thread pushes onto one stack at 0x7F00: ${lostN} frame${lostN === 1 ? '' : 's'} share addresses, so the later thread's frames overwrote the earlier one's locals and return addresses.`;
        else if (!cap) cap = [
          `One thread, T1, running main() with SP ${hex(sp(0), 4)}. The code, heap and files belong to the process, not the thread.`,
          'T2 has its own stack at 0x6F00 and its own PC and SP. The code, heap and files were not copied.',
          `T1 is ${th[0].d} calls deep (${CH[0].slice(0, th[0].d).join(' → ')}), T2 is ${th[1] ? th[1].d : 0} deep (${th[1] ? CH[1].slice(0, th[1].d).join(' → ') : '-'}). Each frame keeps its own locals.`,
          'T1 and T2 both point at list @0x2000: one heap, one copy. If T1 appends 9, T2 sees it on its next read.',
          `The CPU is running T${cur + 1}. The switch saved T1's registers and loaded T2's; the page table and TLB stayed put.`][s];
        ctx.say(cap);
      }
      return { render: paint, onStep(i) { reset(i); } };
    },
  });

  /* ---------------- os.sched ---------------- */
  NX.register({
    id: 'os.sched',
    title: 'How the scheduler decides who runs and who waits',
    hook: 'One stage, one spotlight. Jobs wait in the wings (the ready queue), and the CPU ribbon records who held the light and for how long.',
    steps: [
      { t: 'Jobs arrive needing CPU time', x: 'Each job arrives at some moment and needs a burst of CPU time. Its waiting time is how long it sits ready without running, between arriving and finishing.' },
      { t: 'First come, first served', x: 'FCFS runs jobs in arrival order, each to completion. It sounds fair, but one long job at the front makes every short job behind it wait: the convoy effect.' },
      { t: 'Shortest job first', x: 'Whenever the CPU frees up, SJF picks the shortest waiting burst. For jobs that run to completion this gives the lowest possible average wait, but it needs burst lengths in advance, so real schedulers estimate them.' },
      { t: 'Round Robin: everyone gets a slice', x: 'Each job runs for at most one quantum, then rejoins the back of the queue. Nobody waits long to start, but every slice ends in a context switch: a tiny quantum wastes time switching, a huge one turns back into FCFS.' },
      { t: 'Priority, with aging', x: 'Priority scheduling runs the most urgent waiting job first. To stop a low-priority job from waiting forever, aging raises its priority the longer it waits.' },
    ],
    brk: { label: 'priority without aging', x: 'A new priority-1 job arrives every 3 ms, and job L, at priority 5, is never the most urgent one waiting. It starves: ready to run, never chosen.' },
    mount(ctx) {
      const BASE = [{ n: 'A', a: 0, b: 8 }, { n: 'B', a: 1, b: 4 }, { n: 'C', a: 2, b: 9 }, { n: 'D', a: 3, b: 5 }], MORE = [{ n: 'E', a: 4, b: 2 }, { n: 'F', a: 6, b: 6 }, { n: 'G', a: 8, b: 1 }];
      const JC = [P[0], P[2], P[3], P[5], P[6], P[7], P[4]], AGE = 4, WIN = 42, LC = P[4], HC = P[2];
      const PRI = [{ n: 'L', a: 0, b: 6, p: 5 }].concat(Array.from({ length: 14 }, (_, k) => ({ n: 'H' + (k + 1), a: 3 * k, b: 3, p: 1 })));
      let jobs = BASE.slice(), q = 3;
      function sim(js, pol, aging) {
        const n = js.length, left = js.map((j) => j.b), fin = Array(n).fill(0), first = Array(n).fill(-1), segs = [];
        let t = 0, done = 0;
        const run = (i, d) => { if (first[i] < 0) first[i] = t; const L = segs[segs.length - 1]; if (L && L.j === i && L.e === t) L.e += d; else segs.push({ j: i, s: t, e: t + d }); t += d; left[i] -= d; if (!left[i]) { fin[i] = t; done++; } };
        const nextArr = () => Math.min(...js.filter((j, i) => left[i] > 0 && j.a > t).map((j) => j.a));
        if (pol === 'rr') {
          const qu = [], seen = new Set(), admit = () => js.forEach((j, i) => { if (j.a <= t && !seen.has(i)) { seen.add(i); qu.push(i); } });
          admit();
          while (done < n) { if (!qu.length) { t = nextArr(); admit(); continue; } const i = qu.shift(); run(i, Math.min(q, left[i])); admit(); if (left[i]) qu.push(i); }
        } else {
          while (done < n) {
            const c = js.map((j, i) => i).filter((i) => left[i] > 0 && js[i].a <= t);
            if (!c.length) { t = nextArr(); continue; }
            const key = (i) => (pol === 'fcfs' ? js[i].a : pol === 'sjf' ? js[i].b : js[i].p - (aging ? Math.floor((t - js[i].a) / AGE) : 0));
            c.sort((x, y) => key(x) - key(y) || js[x].a - js[y].a || x - y);
            run(c[0], left[c[0]]);
          }
        }
        return { segs, fin, first, wait: js.map((j, i) => fin[i] - j.a - j.b) };
      }
      ctx.slider('Quantum', 1, 8, q, (v) => { q = v; if (ctx.step !== 3) ctx.go(3); else ctx.redraw(); }, { fmt: (v) => v + ' ms' });
      ctx.button('Add a job', () => { if (jobs.length < 7) jobs.push(MORE[jobs.length - 4]); if (ctx.step === 4) ctx.go(1); else ctx.redraw(); });
      ctx.button('Reset jobs', () => { jobs = BASE.slice(); ctx.redraw(); });

      function paint() {
        const W = ctx.w, s = ctx.step, wide = W >= NX.WIDE, pad = wide ? 24 : 14, brk = ctx.broken, pr = s === 4;
        const js = pr ? PRI : jobs, pol = ['fcfs', 'fcfs', 'sjf', 'rr', 'prio'][s], res = sim(js, pol, !brk);
        const Tm = pr ? WIN : Math.max(...res.fin), lw = wide ? 46 : 32, rw = wide ? 84 : 62;
        const x0 = pad + lw, x1 = W - pad - rw, sc = (x1 - x0) / Tm, X = (t) => x0 + Math.min(t, Tm) * sc;
        const col = (i) => (pr ? (i ? HC : LC) : JC[i]), arrow = (x, y) => `<path d="M${r1(x)},${r1(y + 2)} l-5,-7 h10 z" fill="var(--ink)"/>`;
        const fm = (v) => String(+v.toFixed(2)), avg = (r) => r.wait.reduce((a, b) => a + b, 0) / r.wait.length;
        let o = '', y = 14;
        const title = [`${js.length} jobs arrive`, 'First come, first served', 'Shortest job first', `Round Robin, quantum ${q} ms`, brk ? 'Priority without aging' : wide ? `Priority with aging: +1 level per ${AGE} ms waited` : 'Priority with aging'][s];
        o += T(pad, y + 18, title, { anchor: 'start', size: wide ? 20 : 17, font: 'd' });
        y += 34;
        o += T(pad, y + 23, 'CPU', { anchor: 'start', size: 14 }) + R(x0, y, x1 - x0, 34, 'var(--tint)', { st: 'var(--line)', sw: 1.5 });
        if (s) res.segs.forEach((g) => { const a = X(g.s), b = X(g.e); if (b - a < 1) return; const c = col(g.j); o += R(a, y, b - a, 34, c, { r: 2, st: 'var(--sheet)', sw: 1.5 }); if (b - a >= js[g.j].n.length * 9 + 8) o += T((a + b) / 2, y + 22, js[g.j].n, { size: 13, fill: NX.onCol(c), halo: false }); });
        else o += T((x0 + x1) / 2, y + 22, 'nothing scheduled yet', { size: 13, fill: 'var(--mute)', halo: false });
        y += 34;
        const st = [1, 2, 4, 5, 10].find((k) => k * sc >= (wide ? 34 : 28)) || 10;
        for (let t = 0; t <= Tm; t += st) o += Ln(X(t), y + 1, X(t), y + 6, 'var(--mute)', 1.5) + T(X(t), y + 20, String(t), { size: 13, fill: 'var(--mute)' });
        o += T(x1 + 10, y + 20, 'ms', { anchor: 'start', size: 13, fill: 'var(--mute)' });
        y += 34;
        const tok = (ly, l, c) => NX.token(pad + 12, ly + 12, l, { r: 12, fill: c, size: 13 });
        let st0 = -1, ran = false;
        if (!pr) {
          js.forEach((j, i) => {
            const c = col(i), ly = y + i * 30, a = X(j.a);
            o += tok(ly, j.n, c);
            if (!s) o += R(a, ly + 3, j.b * sc, 18, 'none', { st: c, sw: 2, dash: '5 3' }) + T(a + j.b * sc + 6, ly + 17, `needs ${j.b}`, { anchor: 'start', size: 13, fill: 'var(--mute)' });
            else {
              o += R(a, ly + 9, X(res.fin[i]) - a, 6, 'var(--line)', { r: 3 });
              res.segs.forEach((g) => { if (g.j === i) o += R(X(g.s), ly + 3, X(g.e) - X(g.s), 18, c, { r: 3 }); });
              o += T(W - pad, ly + 17, `wait ${res.wait[i]}`, { anchor: 'end', size: 13 });
            }
            o += arrow(a, ly);
          });
          y += js.length * 30 + 10;
          if (s) {
            const av = {}; ['fcfs', 'sjf', 'rr'].forEach((p) => (av[p] = avg(sim(jobs, p, true))));
            const chips = [['fcfs', 'FCFS'], ['sjf', 'SJF'], ['rr', wide ? `RR (q=${q})` : 'RR']], bw = wide ? 150 : (W - 2 * pad - 16) / 3, cx0 = wide ? pad + 130 : pad, cy = wide ? y : y + 26;
            o += T(pad, y + 19, wide ? 'Average wait' : 'Average wait (ms)', { anchor: 'start', size: 14 });
            chips.forEach(([p, l], k) => { const hot = p === pol; o += NX.box(cx0 + k * (bw + 8), cy, bw, 28, wide ? `${l}: ${fm(av[p])} ms` : `${l} ${fm(av[p])}`, { fill: hot ? ctx.color : 'var(--sheet)', stroke: hot ? null : 'var(--line)', size: 13, shadow: hot }); });
            y = cy + 40;
          }
        } else {
          st0 = res.first[0]; ran = st0 >= 0 && st0 < WIN;
          const wEnd = ran ? st0 : WIN, y2 = y + 30;
          o += tok(y, 'L', LC) + R(X(0), y + 9, X(wEnd) - X(0), 6, brk ? RED : 'var(--line)', { r: 3 }) + arrow(X(0), y);
          if (ran) o += R(X(st0), y + 3, X(st0 + 6) - X(st0), 18, LC, { r: 3 });
          o += T(W - pad, y + 17, ran ? `wait ${st0}` : `wait ${WIN}+`, { anchor: 'end', size: 13, fill: ran ? 'var(--ink)' : 'var(--red)' });
          o += tok(y2, 'H', HC);
          res.segs.forEach((g) => { if (g.j) o += R(X(g.s) + 1, y2 + 3, X(g.e) - X(g.s) - 2, 18, lite(HC, 0.35), { r: 3 }); });
          for (let k = 0; k < 14; k++) o += arrow(X(3 * k), y2);
          o += T(W - pad, y2 + 17, 'one per 3 ms', { anchor: 'end', size: 13, fill: 'var(--mute)' });
          const cy0 = y2 + 58, chh = wide ? 96 : 88, lv = (p) => cy0 + ((p - 1) / 4) * chh, pAt = (t) => (brk ? 5 : Math.max(1, 5 - Math.floor(t / AGE)));
          o += T(pad, cy0 - 18, wide ? "L's priority while it waits (1 = most urgent)" : "L's priority (1 = most urgent)", { anchor: 'start', size: 13, fill: 'var(--mute)' });
          for (let p = 1; p <= 5; p++) o += Ln(x0, lv(p), x1, lv(p), 'var(--line)', 1, p === 1 ? '' : '3 4') + T(x0 - 10, lv(p) + 5, String(p), { anchor: 'end', size: 13, fill: 'var(--mute)' });
          o += T(x1 + 8, lv(1) + 5, 'H jobs', { anchor: 'start', size: 13, fill: 'var(--mute)' });
          let d = `M${r1(X(0))},${r1(lv(pAt(0)))}`;
          for (let t = 1; t <= wEnd; t++) d += ` L${r1(X(t))},${r1(lv(pAt(t - 1)))} L${r1(X(t))},${r1(lv(pAt(t)))}`;
          o += `<path d="${d}" fill="none" stroke="${LC}" stroke-width="3.5" stroke-linejoin="round"/>`;
          if (ran) o += `<circle cx="${r1(X(st0))}" cy="${r1(lv(pAt(st0)))}" r="6" fill="${LC}"/>` + T(X(st0) + 10, lv(1) + 20, `runs at ${st0} ms`, { anchor: 'start', size: 13 });
          else o += NX.crack(X(WIN) - 8, lv(5), 0.5) + T(X(WIN) - 26, lv(5) - 10, 'still waiting', { anchor: 'end', size: 13, fill: 'var(--red)' });
          y = cy0 + chh + 18;
        }
        ctx.setH(y + 4);
        ctx.draw(o);
        let cap;
        if (s === 0) cap = `Arrivals (ms): ${js.map((j) => `${j.n} ${j.a}`).join(', ')}. Bursts (ms): ${js.map((j) => `${j.n} ${j.b}`).join(', ')}.`;
        else if (s === 1) cap = `FCFS waits: ${js.map((j, i) => `${j.n} ${res.wait[i]}`).join(', ')} ms. Average ${fm(avg(res))} ms: short jobs sat behind long ones.`;
        else if (s === 2) cap = `SJF average wait ${fm(avg(res))} ms, against ${fm(avg(sim(js, 'fcfs', true)))} ms for FCFS. Same work, different order.`;
        else if (s === 3) cap = `Quantum ${q} ms: average wait ${fm(avg(res))} ms, every job starts within ${Math.max(...js.map((j, i) => res.first[i] - j.a))} ms, and ${res.segs.length - 1} context switches.`;
        else cap = ran ? `Aging lifted L one level per ${AGE} ms of waiting. At ${st0} ms it reached priority 1 and ran, after waiting ${st0} ms.` : `Without aging, L has waited ${WIN} ms and still has not run: a fresh priority-1 job is always ahead of it.`;
        ctx.say(cap);
      }
      return { render: paint };
    },
  });

  /* ---------------- os.sync ---------------- */
  NX.register({
    id: 'os.sync',
    title: "How a lock stops two threads losing each other's work",
    hook: 'A one-lane bridge with a single key: only the driver holding the key may cross, and anyone else waits at the bank. A semaphore is a car park whose gate counts the free bays.',
    steps: [
      { t: 'Read, change, write: three steps', x: 'Adding to a shared balance is not one action. The thread loads the value into a register, adds to it, and stores it back, and another thread can run between any two of those steps.' },
      { t: 'One key to the bridge', x: "Those steps are a critical section: the bridge. T1 takes the lock (the key) before crossing; when T2 tries to lock, the key is gone, so T2 sleeps in the lock's wait queue." },
      { t: 'Unlock hands over the key', x: 'When T1 stores and unlocks, T2 wakes, takes the key and loads the new balance. Both deposits count, whatever order the scheduler picked.' },
      { t: 'A semaphore counts free bays', x: 'A counting semaphore is a number with two operations: wait() takes one unit or sleeps if the count is 0, and signal() gives one back and wakes a sleeper. Here, empty counts the free bays in a 4-slot buffer.' },
      { t: 'Producer and consumer take turns', x: "A second semaphore, full, counts parked items, so the consumer sleeps when there is nothing to take. Unlike a mutex, a semaphore has no owner: the consumer's signal is what wakes the producer." },
    ],
    brk: { label: 'remove the lock', x: 'Without the key both threads can be on the bridge at once. Each loads 100, adds its deposit and stores its own answer, so the second store wipes out the first: a lost update, and only on some schedules.' },
    mount(ctx) {
      const C = [P[0], P[3]], AMT = [50, 30], GOLD = '#d9a520';
      let pref = [1, 2], pos = null, items = 3, bp = false, bc = false, seed = 3, msg = '';
      function run() {
        const lock = !ctx.broken && ctx.step > 0, prog = lock ? ['lock', 'load', 'add', 'store', 'unlock'] : ['load', 'add', 'store'];
        const th = [0, 1].map(() => ({ pc: 0, r: null, blk: false })), ev = [], solo = ctx.step === 0;
        let bal = 100, own = -1, k = 0;
        const ok = (i) => th[i].pc < prog.length && !th[i].blk && !(solo && i === 1);
        while (ev.length < 30) {
          let i = pref[k++ % pref.length] - 1;
          if (!ok(i)) i = 1 - i;
          if (!ok(i)) break;
          const t = th[i], op = prog[t.pc]; let txt;
          if (op === 'lock' && own >= 0 && own !== i) { t.blk = true; txt = 'waits'; }
          else {
            if (op === 'lock') { own = i; txt = 'LOCK'; }
            else if (op === 'unlock') { own = -1; txt = 'UNLOCK'; th.forEach((u) => (u.blk = false)); }
            else if (op === 'load') { t.r = bal; txt = 'LOAD ' + bal; }
            else if (op === 'add') { t.r += AMT[i]; txt = 'ADD → ' + t.r; }
            else { bal = t.r; txt = 'STORE ' + bal; }
            t.pc++;
          }
          ev.push({ i, op: txt === 'waits' ? 'wait' : op, txt, bal, own, pc: th.map((u) => u.pc), r: th.map((u) => u.r), blk: th.map((u) => u.blk) });
        }
        return { ev, n: prog.length, lock };
      }
      const play = () => { const n = run().ev.length; pos = 0; paint(); ctx.tween(Math.max(1500, n * 300), (t) => { pos = Math.round(t * n); paint(); }); };
      function produce() { if (bp) { msg = 'The producer is already asleep, waiting for a free bay.'; return; } if (items < 4) { items++; msg = `Producer: wait(empty) passed, parked one item, signal(full). Now empty = ${4 - items}, full = ${items}.`; if (bc) { bc = false; items--; msg = 'The consumer was asleep on full = 0. The signal woke it and it took the new item at once.'; } } else { bp = true; msg = 'empty = 0, so wait(empty) blocks: the producer sleeps until a bay frees up.'; } }
      function consume() { if (bc) { msg = 'The consumer is already asleep, waiting for an item.'; return; } if (items > 0) { items--; msg = `Consumer: wait(full) passed, took one item, signal(empty). Now empty = ${4 - items}, full = ${items}.`; if (bp) { bp = false; items++; msg = 'The consumer freed a bay and its signal(empty) woke the sleeping producer, which parked straight away.'; } } else { bc = true; msg = 'full = 0, so wait(full) blocks: the consumer sleeps until something is produced.'; } }
      ctx.button('Play the schedule', () => { if (ctx.step === 0) ctx.go(1); play(); }, { primary: true });
      ctx.button('Shuffle the schedule', () => { const g = NX.rng(++seed * 7919); pref = Array.from({ length: 16 }, () => (g() < 0.5 ? 1 : 2)); if (ctx.step === 0) ctx.go(1); play(); });
      ctx.button('Produce', () => { if (ctx.step < 3) ctx.go(3); produce(); ctx.redraw(); });
      ctx.button('Consume', () => { if (ctx.step < 3) ctx.go(3); consume(); ctx.redraw(); });

      function paint() {
        const W = ctx.w, s = ctx.step, wide = W >= NX.WIDE, pad = wide ? 24 : 14, brk = ctx.broken;
        const { ev, n, lock } = run(), N = ev.length, p = pos == null ? (s === 1 ? Math.min(4, N) : N) : NX.clamp(pos, 0, N);
        const S = p ? ev[p - 1] : { bal: 100, own: -1, pc: [0, 0], r: [null, null], blk: [false, false] };
        const on = (i) => S.pc[i] > 0 && S.pc[i] < n, crash = !lock && s > 0 && on(0) && on(1), fin = N ? ev[N - 1].bal : 100, lost = p === N && s > 0 && fin !== 180;
        let o = '';
        /* the bridge */
        const by = 118, bk = wide ? 170 : 64, xl = pad + bk, xr = W - pad - bk, mid = W / 2, sw = wide ? 210 : 176;
        o += R(xl - 12, by + 6, xr - xl + 24, 46, 'var(--cloud-s)', { r: 8 });
        for (let x = xl + 12; x < xr - 36; x += 52) o += `<path d="M${x},${by + 34} q8,-6 16,0 t16,0" fill="none" stroke="var(--cloud)" stroke-width="2" stroke-linecap="round"/>`;
        o += NX.sheet(pad, by - 2, bk, 56, { fill: 'var(--kraft)', r: 6 }) + NX.sheet(xr, by - 2, bk, 56, { fill: 'var(--kraft)', r: 6 });
        [0.25, 0.75].forEach((f) => (o += R(xl + (xr - xl) * f - 4, by + 4, 8, 44, 'var(--kraft-d)', { r: 2 })));
        o += R(xl - 10, by - 6, xr - xl + 20, 11, 'var(--kraft-d)', { r: 3 });
        for (let x = xl; x <= xr; x += 16) o += Ln(x, by - 5, x, by + 4, 'var(--kraft)', 1.5);
        o += T(mid, by + 30, wide ? 'critical section: one lane' : 'critical section', { size: 13, halo: 'var(--cloud-s)' });
        o += Ln(mid, 52, mid, by - 6, 'var(--kraft-d)', 4);
        o += NX.sheet(mid - sw / 2, 12, sw, 40, { stroke: lost || crash ? 'var(--red)' : ctx.color }) + T(mid, 39, `balance = ${S.bal}`, { size: 17, font: 'm', fill: lost ? 'var(--red)' : 'var(--ink)', halo: false });
        const key = (x, y) => `<g transform="translate(${r1(x)},${r1(y)})"><circle r="6.5" fill="var(--sheet)" stroke="${GOLD}" stroke-width="3.5"/><path d="M6,0 h15 M15,0 v6 M20,0 v5" fill="none" stroke="${GOLD}" stroke-width="3.5" stroke-linecap="round"/></g>`;
        const carX = (i) => { const pc = S.pc[i]; if (pc === 0) return i ? xr + 24 : xl - 24; if (pc >= n) return i ? xl - bk + 26 : xr + bk - 26; return NX.lerp(i ? xr - 28 : xl + 28, i ? xl + 28 : xr - 28, pc / n); };
        [0, 1].forEach((i) => {
          if (s === 0 && i === 1) { o += G(NX.token(xr + 24, by - 20, 'T2', { r: wide ? 17 : 15, fill: C[1], size: 14 }), { op: 0.35 }); return; }
          const done = S.pc[i] >= n, x = carX(i), y = done ? by + 28 : by - 20;
          o += NX.token(x, y, 'T' + (i + 1), { r: wide ? 17 : 15, fill: C[i], size: 14 });
          if (!done && S.r[i] != null) o += T(x, y - 27, `r = ${S.r[i]}`, { size: 13 });
          if (S.blk[i]) o += T(x, by + 40, 'asleep', { size: 13, fill: 'var(--ink)', halo: 'var(--kraft)' });
          if (lock && S.own === i) o += key(x + 15, y + 15);
        });
        if (lock && S.own < 0) o += key(mid + sw / 2 + 14, 32);
        if (crash) o += NX.crack(mid, by - 24, 0.9);
        /* the instruction timeline */
        let y = by + 76;
        const fillOf = (e) => (e.op === 'wait' ? 'var(--tint)' : e.op === 'lock' || e.op === 'unlock' ? '#f3d98b' : lite(C[e.i], 0.45));
        if (wide) {
          const lw = 76, cw = (W - 2 * pad - lw) / Math.max(N, 6);
          o += T(pad, y + 19, 'T1', { anchor: 'start', size: 14 }) + T(pad, y + 55, 'T2', { anchor: 'start', size: 14 }) + T(pad, y + 89, 'balance', { anchor: 'start', size: 13, fill: 'var(--mute)' });
          ev.forEach((e, k) => {
            const x = pad + lw + k * cw;
            o += G(NX.box(x + 3, y + e.i * 36, cw - 6, 28, e.txt, { fill: fillOf(e), size: 13, shadow: false }), { op: k < p ? 1 : 0.3 });
            if (e.op === 'store') o += G(T(x + cw / 2, y + 89, String(e.bal), { size: 14, font: 'm', fill: k === N - 1 && lost ? 'var(--red)' : 'var(--ink)' }), { op: k < p ? 1 : 0.3 });
          });
          if (s) o += Ln(pad + lw + p * cw, y - 6, pad + lw + p * cw, y + 98, ctx.color, 2.5, '4 4');
          y += 106;
        } else {
          const c1 = pad + 26, cw = (W - 2 * pad - 26 - 64) / 2, rh = 24;
          o += T(c1 + cw / 2, y + 12, 'T1', { size: 14 }) + T(c1 + cw * 1.5, y + 12, 'T2', { size: 14 }) + T(W - pad - 30, y + 12, 'balance', { size: 13, fill: 'var(--mute)' });
          ev.forEach((e, k) => {
            const ry = y + 22 + k * rh, op = k < p ? 1 : 0.3;
            o += G(T(pad, ry + 15, String(k + 1), { anchor: 'start', size: 13, fill: 'var(--mute)' }) + NX.box(c1 + e.i * cw + 2, ry, cw - 4, rh - 4, e.txt, { fill: fillOf(e), size: 13, shadow: false }), { op });
            if (e.op === 'store') o += G(T(W - pad - 30, ry + 15, String(e.bal), { size: 14, font: 'm', fill: k === N - 1 && lost ? 'var(--red)' : 'var(--ink)' }), { op });
          });
          if (s) o += Ln(pad, y + 20 + p * rh, W - pad, y + 20 + p * rh, ctx.color, 2.5, '4 4');
          y += 26 + N * rh;
        }
        /* the car park (semaphores) */
        if (s >= 3) {
          const zy = y + 22, zh = 136, px = pad + (wide ? 54 : 26), qx = W - pad - (wide ? 54 : 26), bx0 = pad + (wide ? 120 : 56), bx1 = W - pad - (wide ? 120 : 56), bw = (bx1 - bx0 - 30) / 4, cw = wide ? 150 : 120;
          o += NX.zone(pad, zy, W - 2 * pad, zh, wide ? 'bounded buffer: a car park with 4 bays' : 'buffer: 4 bays', { color: ctx.color, textFill: 'var(--ink)' });
          const cnt = (x, lab, v) => NX.box(x, zy + 14, cw, 30, `${lab} = ${v}`, { fill: v ? 'var(--sheet)' : RED, stroke: v ? 'var(--line)' : null, size: 14, font: 'm' });
          o += cnt(wide ? bx0 : pad + 10, 'empty', 4 - items) + cnt(wide ? bx1 - cw : W - pad - 10 - cw, 'full', items);
          for (let k = 0; k < 4; k++) { const x = bx0 + k * (bw + 10); o += R(x, zy + 58, bw, 50, 'none', { st: 'var(--line)', sw: 2, dash: '5 4', r: 6 }); if (k < items) o += NX.token(x + bw / 2, zy + 83, '', { r: Math.min(17, bw / 2 - 5), fill: P[2] }); }
          o += NX.token(px, zy + 83, 'P', { r: 18, fill: P[7], size: 14 }) + NX.token(qx, zy + 83, 'C', { r: 18, fill: P[6], size: 14 });
          o += T(px, zy + 126, bp ? 'asleep' : 'producer', { size: 13, fill: bp ? 'var(--red)' : 'var(--mute)' }) + T(qx, zy + 126, bc ? 'asleep' : 'consumer', { size: 13, fill: bc ? 'var(--red)' : 'var(--mute)' });
          y = zy + zh + 4;
        }
        ctx.setH(y + 10);
        ctx.draw(o);
        let cap;
        if (s === 0) cap = 'T1 alone: LOAD 100, ADD → 150, STORE 150. Three separate instructions, and a switch could land between any two.';
        else if (crash) cap = `T1 and T2 are both on the bridge, holding ${S.r[0] ?? '-'} and ${S.r[1] ?? '-'} in their own registers. Whoever stores last wins.`;
        else if (S.blk[0] || S.blk[1]) cap = `T${S.own + 1} holds the key and is mid-crossing. T${S.blk[0] ? 1 : 2} tried LOCK, found the key gone, and is asleep until it is handed back.`;
        else if (p < N) cap = `Instruction ${p} of ${N}: balance ${S.bal}.`;
        else if (lock) cap = `Final balance ${fin}: the second thread waited for the key, then loaded the updated balance, so both deposits count.`;
        else cap = fin === 180 ? 'This schedule happened to finish at 180. Without a lock the right answer is luck: shuffle again.' : `Final balance ${fin}, not 180: both threads loaded 100 before either stored, so one deposit vanished.`;
        if (s >= 3 && !brk) cap = msg || (s === 3 ? `empty = ${4 - items}, full = ${items}. Each Produce calls wait(empty); at empty = 0 the producer has to sleep.` : bp ? 'The producer is asleep on empty = 0. Consume one: its signal(empty) wakes the producer.' : `empty = ${4 - items}, full = ${items}. Empty the buffer and the consumer sleeps at full = 0.`);
        ctx.say(cap);
      }
      return { render: paint, onStep(i) { pos = null; msg = ''; pref = [1, 2]; items = i === 4 ? 4 : 3; bp = i === 4; bc = false; }, onBreak() { pos = null; } };
    },
  });

  /* ---------------- os.deadlock ---------------- */
  NX.register({
    id: 'os.deadlock',
    title: 'How deadlock forms, and the simple rule that prevents it',
    hook: 'Five philosophers share a round table with one fork between each pair, and each needs both neighbouring forks to eat. If they all pick up the left fork and politely wait for the right one, nobody ever eats.',
    steps: [
      { t: 'Threads, locks and a round table', x: 'Each philosopher is a thread and each fork is a lock. To do its work a thread must hold the two locks on either side of it, and a lock has one holder at a time.' },
      { t: 'Everyone grabs the left fork', x: "Each thread takes its left fork, then asks for its right one. Every right fork is already in a neighbour's hand, so all five wait." },
      { t: 'A cycle of waiting is deadlock', x: 'P0 waits for P1, P1 for P2, and so on round to P4, who waits for P0. Deadlock needs four conditions at once (mutual exclusion, hold and wait, no preemption, circular wait), and here all four hold.' },
      { t: 'Switch off any one condition', x: 'Remove any one condition and the cycle cannot close. Use the switches under the stage: take both forks at once, let a waiting thread lose its fork, or (rarely possible) share forks.' },
      { t: 'Avoid: grant only safe requests', x: "The Banker's algorithm grants a request only if some order still exists in which every thread can finish. A state with no such order is unsafe: not a deadlock yet, but one step from it." },
      { t: 'Prevent: one global lock order', x: 'Number the forks and make every thread take its lower-numbered fork first. P4 must reach for fork 0 before fork 4, so the circle can never close. This is the everyday fix in real code.' },
    ],
    brk: { label: 'let one thread ignore the lock order', x: 'P4 grabs fork 4 first, as if no rule existed, and the circle closes again. One code path that takes locks in a different order is enough to bring deadlock back.' },
    mount(ctx) {
      const N = 5, EAT = 2, NM = ['Mutual exclusion', 'Hold and wait', 'No preemption', 'Circular wait'];
      const ON = ['a fork has one holder at a time', 'holding one fork while waiting for another', 'nobody can take a held fork away', 'a ring of threads, each waiting on the next'];
      const OFF = ['forks are shared (rarely possible)', 'take both forks at once, or none', 'a waiting thread can lose its fork', 'take the lower-numbered fork first'];
      const SC = { think: '#b9b0a3', wait: '#f0b43c', eat: '#3a9e98', done: '#8796b5', stuck: '#c94b5f' };
      let cond = [1, 0, 1, 1], tick = null;
      const btn = NM.map((nm, k) => ctx.button('', () => { cond[k] = cond[k] ? 0 : 1; tick = null; sync(); if (ctx.step !== 3) ctx.go(3); else ctx.redraw(); }));
      const sync = () => btn.forEach((b, k) => { b.textContent = `${NM[k]}: ${cond[k] ? 'on' : 'off'}`; b.setAttribute('aria-pressed', String(!cond[k])); });
      sync();
      const tk = ctx.slider('Tick', 0, 12, 0, (v) => { tick = v; ctx.redraw(); });
      const modeOf = () => { const s = ctx.step; if (s <= 2) return 'left'; if (s === 4) return 'banker'; if (s === 5) return 'order'; return !cond[0] ? 'share' : !cond[1] ? 'atomic' : !cond[3] ? 'order' : !cond[2] ? 'preempt' : 'left'; };
      function safe(hold, ph, pair) {
        const work = hold.map((h) => h < 0), fin = ph.map((p) => p.done), seq = [];
        let go = true;
        while (go) { go = false; for (let i = 0; i < N; i++) if (!fin[i] && pair(i).every((f) => work[f] || hold[f] === i)) { fin[i] = true; pair(i).forEach((f) => { if (hold[f] === i) work[f] = true; }); seq.push(i); go = true; } }
        return fin.every(Boolean) ? seq : null;
      }
      function sim(mode, rogue) {
        const hold = Array(N).fill(-1), ph = Array.from({ length: N }, () => ({ has: [], eat: 0, done: false, wait: -1, den: -1 })), hist = [];
        const pair = (i) => { const l = i, r = (i + 1) % N; return mode === 'order' && !(rogue && i === N - 1) ? [Math.min(l, r), Math.max(l, r)] : [l, r]; };
        const take = (i, f) => { hold[f] = i; ph[i].has.push(f); };
        let dead = false;
        for (let t = 0; t < 30 && !dead; t++) {
          let moved = false;
          for (let i = 0; i < N; i++) {
            const p = ph[i]; p.den = -1;
            if (p.done) continue;
            if (p.eat) { if (--p.eat === 0) { if (mode !== 'share') p.has.forEach((f) => (hold[f] = -1)); p.has = []; p.done = true; } moved = true; continue; }
            const [a, b] = pair(i);
            if (mode === 'share') { p.has = [a, b]; p.eat = EAT; moved = true; continue; }
            if (mode === 'atomic') { if (hold[a] < 0 && hold[b] < 0) { take(i, a); take(i, b); p.eat = EAT; p.wait = -1; moved = true; } else p.wait = hold[a] >= 0 ? a : b; continue; }
            const f = p.has.includes(a) ? b : a;
            if (hold[f] < 0) {
              take(i, f);
              if (mode === 'banker' && !safe(hold, ph, pair)) { hold[f] = -1; p.has.pop(); p.den = f; p.wait = f; continue; }
              moved = true; p.wait = -1; if (p.has.length === 2) p.eat = EAT;
            } else {
              p.wait = f;
              const j = hold[f];
              if (mode === 'preempt' && p.has.length && !ph[j].eat) { ph[j].has = ph[j].has.filter((g) => g !== f); hold[f] = -1; take(i, f); p.wait = -1; p.eat = EAT; moved = true; }
            }
          }
          hist.push({ hold: hold.slice(), ph: ph.map((p) => ({ ...p, has: p.has.slice() })) });
          if (ph.every((p) => p.done)) break;
          if (!moved) dead = true;
        }
        return { hist, dead, pair };
      }

      function paint() {
        const W = ctx.w, s = ctx.step, wide = W >= NX.WIDE, pad = wide ? 24 : 14, brk = ctx.broken, mode = modeOf(), rogue = brk && mode === 'order';
        const res = sim(mode, rogue), last = res.hist.length - 1;
        const def = s === 0 ? -1 : mode === 'left' || res.dead ? last : ['atomic', 'banker', 'share'].includes(mode) ? 0 : Math.min(1, last);
        const t = tick == null || s === 0 ? def : NX.clamp(tick, 0, last);
        const snap = t < 0 ? { hold: Array(N).fill(-1), ph: Array.from({ length: N }, () => ({ has: [], eat: 0, done: false, wait: -1, den: -1 })) } : res.hist[t];
        const cyc = (() => { if (s < 2) return []; for (let st = 0; st < N; st++) { const path = []; let i = st; while (i >= 0 && !path.includes(i)) { path.push(i); const f = snap.ph[i].wait; i = f >= 0 ? snap.hold[f] : -1; } if (i >= 0) return path.slice(path.indexOf(i)); } return []; })();
        const inC = (i) => cyc.includes(i);
        let o = '';
        /* the table */
        const cx = wide ? pad + 196 : W / 2, cy = wide ? 206 : 174, Rt = wide ? 84 : 60, Rp = wide ? 130 : 98, Rl = wide ? 172 : 140;
        const A = (k) => ((-90 + k * 72) * Math.PI) / 180, at = (a, r) => [cx + r * Math.cos(a), cy + r * Math.sin(a)];
        o += `<circle cx="${cx + 4}" cy="${cy + 5}" r="${Rt}" fill="var(--shade)"/><circle cx="${cx}" cy="${cy}" r="${Rt}" fill="var(--kraft)" stroke="var(--kraft-d)" stroke-width="3"/>`;
        for (let i = 0; i < N; i++) { const [x, y] = at(A(i), Rt - 24); o += `<circle cx="${r1(x)}" cy="${r1(y)}" r="${wide ? 13 : 10}" fill="var(--sheet)" opacity=".8"/>`; }
        const fpos = (f) => { const a = A(f) - (36 * Math.PI) / 180, h = snap.hold[f], home = at(a, Rt - 14); if (h < 0) return [home, a]; const pp = at(A(h), Rp - 30); return [[NX.lerp(home[0], pp[0], 0.55), NX.lerp(home[1], pp[1], 0.55)], a]; };
        const fork = (x, y, deg, c) => `<g transform="translate(${r1(x)},${r1(y)}) rotate(${r1(deg)})"><path d="M0,14 V-3 M-5,-14 V-7 Q-5,-2 0,-2 Q5,-2 5,-7 V-14 M0,-14 V-6" fill="none" stroke="${c}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></g>`;
        for (let i = 0; i < N; i++) {
          const p = snap.ph[i]; if (p.wait < 0 || p.done || p.eat) continue;
          const [px, py] = at(A(i), Rp), [[fx, fy]] = fpos(p.wait), d = Math.hypot(fx - px, fy - py) || 1, ux = (fx - px) / d, uy = (fy - py) / d;
          const a1 = px + ux * 24, b1 = py + uy * 24, a2 = fx - ux * 12, b2 = fy - uy * 12, bad = inC(i) || p.den >= 0;
          o += NX.arrow(a1, b1, a2, b2, { color: bad ? RED : 'var(--ink)', width: 2.5, dash: '6 4', head: 9 });
          if (p.den >= 0) o += NX.crack((a1 + a2) / 2, (b1 + b2) / 2, 0.42);
        }
        for (let f = 0; f < N; f++) {
          const [[x, y], a] = fpos(f), h = snap.hold[f], d = Math.hypot(x - cx, y - cy) || 1, lx = cx + ((x - cx) / d) * (d - 24), ly = cy + ((y - cy) / d) * (d - 24);
          o += fork(x, y, (a * 180) / Math.PI + 90, h >= 0 && inC(h) ? RED : 'var(--ink)') + T(lx, ly + 5, 'f' + f, { size: 13, halo: 'var(--kraft)' });
        }
        for (let i = 0; i < N; i++) {
          const p = snap.ph[i], [x, y] = at(A(i), Rp), st = inC(i) ? 'stuck' : p.done ? 'done' : p.eat ? 'eat' : p.wait >= 0 || p.has.length ? 'wait' : 'think';
          o += NX.token(x, y, 'P' + i, { r: wide ? 21 : 18, fill: SC[st], size: 14 });
          const [lx, ly] = at(A(i), Rl), txt = p.done ? 'done' : p.eat ? 'eating' : p.wait >= 0 ? `wants f${p.wait}` : p.has.length ? `holds f${p.has[0]}` : 'thinking';
          o += T(lx, ly + 5, txt, { size: 13, fill: st === 'stuck' ? 'var(--red)' : 'var(--ink)' });
        }
        /* conditions, Banker's check and the timeline */
        let px0 = wide ? pad + 430 : pad, py0 = wide ? 26 : cy + Rl + 24;
        const pw = W - pad - px0;
        if (s >= 2 && (wide || s !== 4)) {
          const c4 = s === 3 ? cond : s === 5 && !brk ? [1, 1, 1, 0] : [1, 1, 1, 1], rh = wide ? 34 : 27;
          c4.forEach((v, k) => { const y = py0 + k * rh + 11; o += R(px0, y - 11, 40, 22, v ? RED : OK, { r: 11 }) + `<circle cx="${v ? px0 + 29 : px0 + 11}" cy="${y}" r="8" fill="#ffffff"/>` + T(px0 + 52, y + 5, NM[k], { anchor: 'start', size: 14 }); if (wide) o += T(px0 + 205, y + 5, v ? ON[k] : OFF[k], { anchor: 'start', size: 13, fill: v ? 'var(--mute)' : 'var(--good)' }); });
          py0 += 4 * rh + 4;
          const all = c4.every(Boolean);
          o += T(px0, py0 + 12, all ? (s === 4 ? 'All four can hold: the kernel steers around unsafe states.' : 'All four hold: deadlock is possible.') : 'A condition is off: the cycle cannot close.', { anchor: 'start', size: 13, fill: all ? 'var(--red)' : 'var(--good)' });
          py0 += 28;
        }
        if (s === 4) {
          const seq = t < 0 ? null : safe(snap.hold, snap.ph, res.pair), dn = snap.ph.findIndex((p) => p.den >= 0);
          const l1 = dn >= 0 ? `P${dn} asked for f${snap.ph[dn].den}: no safe order would remain, so it waits.` : 'Each grant so far left a safe order.';
          const l2 = seq ? (seq.length ? `Safe order now: ${seq.map((i) => 'P' + i).join(', ')}` : 'Everyone has finished.') : 'No safe order: unsafe.';
          const lines = (wide ? [l1] : NX.wrap(l1, 42)).concat([l2]), bh = 16 + lines.length * 21;
          o += NX.sheet(px0, py0, pw, bh, { stroke: ctx.color });
          lines.forEach((l, k) => (o += T(px0 + 12, py0 + 25 + k * 21, l, { anchor: 'start', size: k === lines.length - 1 ? 14 : 13, fill: k === lines.length - 1 ? 'var(--good)' : 'var(--ink)', halo: false })));
          py0 += bh + 18;
        }
        if (s >= 3) {
          const nt = res.hist.length, lw = 34, cw = Math.min(wide ? 30 : 22, (pw - lw) / Math.max(nt, 1)), rh = wide ? 18 : 17;
          o += T(px0, py0 + 12, `Timeline: ${nt} tick${nt === 1 ? '' : 's'}, ${res.dead ? 'then stuck for good' : 'everyone ate'}`, { anchor: 'start', size: 13, fill: 'var(--mute)' });
          const ty0 = py0 + 22;
          for (let i = 0; i < N; i++) {
            o += T(px0, ty0 + i * rh + rh - 5, 'P' + i, { anchor: 'start', size: 13 });
            res.hist.forEach((h, k) => { const p = h.ph[i], st = p.done ? 'done' : p.eat ? 'eat' : p.wait >= 0 || p.has.length ? (res.dead && k === nt - 1 ? 'stuck' : 'wait') : 'think'; o += R(px0 + lw + k * cw, ty0 + i * rh, cw - 2, rh - 3, st === 'think' ? 'var(--tint)' : SC[st], { r: 2 }); });
          }
          if (t >= 0) o += R(px0 + lw + t * cw - 2, ty0 - 3, cw + 2, N * rh + 3, 'none', { st: 'var(--ink)', sw: 2, r: 3 });
          py0 = ty0 + N * rh + 8;
          [['wants', 'wait'], ['eating', 'eat'], ['done', 'done'], ['stuck', 'stuck']].forEach(([l, k], j) => { const x = px0 + j * (wide ? 96 : 80); o += R(x, py0 + 2, 14, 14, SC[k], { r: 3 }) + T(x + 20, py0 + 14, l, { anchor: 'start', size: 13 }); });
          py0 += 22;
        }
        ctx.setH(Math.max(wide || s < 2 ? cy + Rl + 24 : 0, py0 + 12));
        ctx.draw(o);
        tk.max = String(Math.max(0, last)); outSync(tk, Math.max(0, t));
        let cap;
        if (s === 0) cap = 'Five threads (P0 to P4) and five locks (f0 to f4). Each thread needs the two forks beside it.';
        else if (s === 1) cap = 'Every philosopher holds its left fork and wants the right one, which a neighbour holds. All five wait.';
        else if (cyc.length) cap = `Stuck at tick ${t}: ${cyc.concat(cyc[0]).map((i) => 'P' + i).join(' → ')}. Each holds one fork and waits for the next.` + (s === 5 ? ' P4 ignored the order and took f4 first.' : '');
        else if (s === 4 && snap.ph.some((p) => p.den >= 0)) cap = 'P4 asked for f4, the last free fork. Granting it would leave no safe order, so the kernel makes P4 wait with empty hands, and P3 can finish first.';
        else { const eat = snap.ph.map((p, i) => (p.eat ? 'P' + i : '')).filter(Boolean); cap = `Tick ${t}: ${eat.length ? eat.join(' and ') + (eat.length > 1 ? ' are' : ' is') + ' eating' : 'nobody is eating'}. ${res.dead ? 'Deadlock is coming.' : `Everyone has eaten by tick ${last}.`}` + (s === 5 && t <= 1 ? ' P4 reached for f0 first and waits holding nothing, so P3 gets f4.' : ''); }
        ctx.say(cap);
      }
      return { render: paint, onStep() { tick = null; }, onBreak() { tick = null; } };
    },
  });

  /* ---------------- os.memory ---------------- */
  NX.register({
    id: 'os.memory',
    title: 'How every address your program uses gets translated',
    hook: 'Every address a program sees is a street address in an imaginary city. The page table is the map that turns "page 3, house A7C" into a real plot of land: frame 7, same house number.',
    steps: [
      { t: 'An address is a page and an offset', x: 'With 4 KiB pages, the low 12 bits of an address are the offset inside the page and the bits above them are the page number. In this 16-bit address that is one hex digit of page and three of offset.' },
      { t: 'The page table maps page to frame', x: 'Each process has a page table with one entry per virtual page. A valid entry names the physical frame holding that page; most entries are empty.' },
      { t: 'Swap the page for a frame, keep the offset', x: 'The MMU replaces the page number with the frame number and leaves the offset alone. Physical address = frame × 4096 + offset.' },
      { t: 'The TLB remembers recent translations', x: 'Walking the page table costs extra memory reads, so the MMU keeps recent translations on a few sticky notes: the TLB. A hit skips the walk; a miss walks the table and writes a new note.' },
      { t: 'Every process has its own map', x: 'Process B uses the very same virtual address and lands in a different frame. Programs never see physical addresses, and a process switch swaps the page table, so old TLB notes no longer apply.' },
    ],
    brk: { label: 'touch an unmapped page', x: 'Page 9 has no valid entry, so the MMU cannot translate the address and traps into the kernel with a page fault. With no mapping at all, the kernel ends it with a segmentation fault; had the page only been swapped out, the kernel would load it from disk and retry.' },
    mount(ctx) {
      const PT = { A: { 0: 2, 1: 5, 3: 7, 4: 1, 15: 6 }, B: { 0: 2, 1: 3, 3: 4, 15: 0 } };
      const SEQ = [0x3A7C, 0x0142, 0x3B10, 0xF3C8, 0x1ABC, 0x3004, 0x4F00, 0x9010];
      const CAN = [[0x3A7C], [0x3A7C], [0x3A7C], [0x0142, 0x3A7C, 0xF3C8, 0x3B10], [0x3A7C]];
      let proc = 'A', hist = CAN[0].slice(), k = 0, tlb = [], hits = 0, miss = 0, clock = 0;
      const look = (v) => {
        clock++; const pg = v >> 12, off = v & 0xfff, fr = PT[proc][pg], e = tlb.find((x) => x.p === pg), base = { v, pg, off, fr };
        if (e) { e.u = clock; hits++; return { ...base, hit: true, slot: tlb.indexOf(e) }; }
        miss++; if (fr == null) return { ...base, fault: true, slot: -1 };
        const ne = { p: pg, f: fr, u: clock }; let slot;
        if (tlb.length < 4) { tlb.push(ne); slot = tlb.length - 1; } else { slot = tlb.reduce((m, x, i) => (x.u < tlb[m].u ? i : m), 0); tlb[slot] = ne; }
        return { ...base, slot };
      };
      const add = (v) => { hist.push(v & 0xffff); if (hist.length > 40) hist.shift(); ctx.redraw(); };
      ctx.input('Translate an address', 'hex address, e.g. 3A7C', (v) => { const n = parseInt(v.replace(/^0x/i, ''), 16); if (!isNaN(n)) add(n); }, { button: 'Translate', max: 6 });
      ctx.button('Next address', () => add(SEQ[k++ % SEQ.length]));
      ctx.button('Switch process', () => { proc = proc === 'A' ? 'B' : 'A'; hist = [hist[hist.length - 1]]; ctx.redraw(); });

      function paint() {
        const W = ctx.w, s = ctx.step, wide = W >= NX.WIDE, pad = wide ? 24 : 14, brk = ctx.broken, pc = ctx.color, oc = P[0];
        tlb = []; hits = 0; miss = 0; clock = 0;
        let cur; hist.forEach((v) => (cur = look(v)));
        if (brk) cur = look(0x9000 | (hist[hist.length - 1] & 0xfff));
        const { v, pg, off, fr, hit, fault } = cur, phys = fault ? 0 : fr * 4096 + off;
        let o = '';
        /* the virtual address */
        const big = wide ? 30 : 24, cwc = big * 0.6, ay = wide ? 66 : 52;
        o += T(pad, 22, `virtual address, process ${proc}`, { anchor: 'start', size: 13, fill: 'var(--mute)' });
        o += T(pad, ay, '0x', { anchor: 'start', size: big, font: 'm', fill: 'var(--mute)' });
        hex(v, 4).slice(2).split('').forEach((c, i) => (o += T(pad + (2 + i) * cwc + cwc / 2, ay, c, { size: big, font: 'm', fill: i ? oc : pc })));
        const bw = wide ? 24 : 18, bg = wide ? 2 : 1, gg = wide ? 12 : 6, bx0 = wide ? pad + 160 : pad, by0 = wide ? 40 : 66, bh = wide ? 28 : 22;
        const bitX = (b) => bx0 + b * (bw + bg) + (b >= 4 ? gg : 0);
        for (let b = 0; b < 16; b++) { const bit = (v >> (15 - b)) & 1; o += R(bitX(b), by0, bw, bh, lite(b < 4 ? pc : oc, bit ? 0.2 : 0.8), { r: 3 }) + T(bitX(b) + bw / 2, by0 + bh / 2 + 5, String(bit), { size: 13, font: 'm', fill: bit ? '#ffffff' : DARK, halo: false }); }
        const gl = (a, b) => (bitX(a) + bitX(b) + bw) / 2, ly = by0 + bh + 20;
        o += Ln(bitX(0), by0 + bh + 4, bitX(3) + bw, by0 + bh + 4, pc, 2.5) + Ln(bitX(4), by0 + bh + 4, bitX(15) + bw, by0 + bh + 4, oc, 2.5);
        o += T(gl(0, 3), ly, `page ${pg}`, { size: 14, fill: pc }) + T(gl(4, 15), ly, `offset ${hex(off)} = ${off}`, { size: 14, fill: oc });
        /* the result */
        let y = ly + 8;
        if (s >= 2) {
          if (wide) {
            const rx = pad + 650;
            o += NX.arrow(bitX(15) + bw + 12, by0 + bh / 2, rx - 14, by0 + bh / 2, { color: 'var(--mute)', width: 2.5 }) + T((bitX(15) + bw + rx) / 2, by0 - 6, 'MMU', { size: 13, fill: 'var(--mute)' });
            if (fault) o += NX.sheet(rx, 14, W - pad - rx, 76, { fill: RED }) + T(rx + 14, 44, `Page fault: page ${pg} is not mapped`, { anchor: 'start', size: 16, fill: '#ffffff', halo: false }) + T(rx + 14, 70, 'trap to the kernel → segmentation fault', { anchor: 'start', size: 14, fill: '#ffffff', halo: false });
            else {
              o += T(rx, 22, 'physical address', { anchor: 'start', size: 13, fill: 'var(--mute)' }) + T(rx, ay, '0x', { anchor: 'start', size: big, font: 'm', fill: 'var(--mute)' });
              hex(phys, 4).slice(2).split('').forEach((c, i) => (o += T(rx + (2 + i) * cwc + cwc / 2, ay, c, { size: big, font: 'm', fill: i ? oc : 'var(--good)' })));
              o += T(rx, ly, `= frame ${fr} × 4096 + ${hex(off)}`, { anchor: 'start', size: 14 });
            }
          } else {
            if (fault) o += T(pad, y + 16, `Page fault: page ${pg} is not mapped`, { anchor: 'start', size: 15, fill: 'var(--red)' }) + T(pad, y + 36, 'trap to the kernel → segmentation fault', { anchor: 'start', size: 13, fill: 'var(--red)' });
            else o += T(pad, y + 16, `physical ${hex(phys, 4)}`, { anchor: 'start', size: 16, font: 'm', fill: 'var(--good)' }) + T(pad, y + 36, `= frame ${fr} × 4096 + ${hex(off)}`, { anchor: 'start', size: 13 });
            y += 44;
          }
        }
        /* the TLB */
        if (s >= 3) {
          const ty = wide ? 116 : y + 6, nw = wide ? 112 : (W - 2 * pad - 24) / 4, nx0 = wide ? pad + 210 : pad, ny = wide ? ty : ty + 12;
          o += T(pad, wide ? ty + 16 : ty + 4, wide ? 'TLB: last 4 translations' : 'TLB: last 4 translations, on sticky notes', { anchor: 'start', size: 13, fill: 'var(--mute)' });
          if (wide) o += T(pad, ty + 36, fault ? 'miss, then fault' : hit ? 'hit: no table walk' : 'miss: table walked', { anchor: 'start', size: 14, fill: hit ? 'var(--good)' : 'var(--ink)' });
          for (let i = 0; i < 4; i++) {
            const e = tlb[i], x = nx0 + i * (nw + 8), hot = e && cur.slot === i;
            if (!e) { o += R(x, ny, nw, 38, 'none', { st: 'var(--line)', dash: '4 4', r: 3 }); continue; }
            o += G(NX.sheet(x, ny, nw, 38, { fill: '#f7dc7a', r: 3, stroke: hot ? (hit ? OK : pc) : null, sw: 3 }) + T(x + nw / 2, ny + 25, `p${e.p} → f${e.f}`, { size: 14, font: 'm', fill: DARK, halo: false }), { tr: `rotate(${[-2, 1.5, -1, 2][i]} ${r1(x + nw / 2)} ${ny + 19})` });
          }
          y = wide ? ty + 50 : ny + 50;
        }
        /* page table and physical memory */
        if (s >= 1) {
          const t0 = wide ? Math.max(y, 112) + 6 : y + 8, rh = wide ? 19 : 18, tw = wide ? 300 : 124, mw = wide ? 340 : 166, mx = W - pad - mw, fh = rh * 2, r0 = t0 + 42;
          o += T(pad, t0 + 12, wide ? `page table of process ${proc}` : `table, process ${proc}`, { anchor: 'start', size: 13, fill: 'var(--mute)' });
          const cols = wide ? [['page', 8], ['covers', 52], ['frame', 196], ['valid', 252]] : [['page', 6], ['frame', 50], ['ok', 96]];
          cols.forEach(([h, dx]) => (o += T(pad + dx, t0 + 34, h, { anchor: 'start', size: 13, fill: 'var(--mute)' })));
          for (let p = 0; p < 16; p++) {
            const ry = r0 + p * rh, f = PT[proc][p], isHot = p === pg, walk = isHot && !(s >= 3 && hit), bad = isHot && fault;
            if (isHot) o += R(pad, ry + 1, tw, rh - 2, bad ? '#f4c7cb' : walk ? lite(pc, 0.6) : 'none', { r: 3, st: walk || bad ? null : OK, sw: 2 });
            const ink = bad || walk ? DARK : f == null ? 'var(--mute)' : 'var(--ink)', vals = wide ? [p, `${hex(p << 12, 4)}-${hex((p << 12) + 0xfff, 4)}`, f ?? '-', f == null ? 0 : 1] : [p, f ?? '-', f == null ? 0 : 1];
            vals.forEach((val, j) => (o += T(pad + cols[j][1], ry + rh - 5, String(val), { anchor: 'start', size: 13, font: 'm', fill: ink, halo: false })));
            if (bad) o += NX.crack(pad + tw + 16, ry + rh / 2, 0.5);
          }
          if (s >= 2) {
            o += T(mx, t0 + 12, 'physical memory (8 frames)', { anchor: 'start', size: 13, fill: 'var(--mute)' });
            const other = proc === 'A' ? 'B' : 'A', of = PT[other][pg];
            for (let f = 0; f < 8; f++) {
              const yy = r0 + f * fh, hot = !fault && f === fr, own = ['A', 'B'].map((q) => Object.keys(PT[q]).filter((p) => PT[q][p] === f).map((p) => `${q} p${p}`)).flat().join(', ');
              o += NX.sheet(mx, yy + 2, mw, fh - 5, { fill: hot ? lite(pc, 0.55) : 'var(--sheet)', stroke: 'var(--line)', shadow: false }) + T(mx + 10, yy + fh / 2 + 4, wide ? `frame ${f}` : `f${f}`, { anchor: 'start', size: 13, font: 'm', fill: hot ? DARK : 'var(--ink)', halo: false }) + T(mx + mw - 10, yy + fh / 2 + 4, own || 'free', { anchor: 'end', size: 13, fill: hot ? '#5d5249' : 'var(--mute)', halo: false });
              if (s >= 4 && f === of && of !== fr) o += R(mx - 3, yy, mw + 6, fh - 1, 'none', { st: 'var(--mute)', dash: '4 3', r: 6 });
              if (hot) { const oy = yy + 5 + (off / 4096) * (fh - 14); o += `<path d="M${r1(mx - 11)},${r1(oy - 6)} l10,6 l-10,6 z" fill="${oc}"/>`; }
            }
            if (!fault) {
              const fy = r0 + fr * fh + fh / 2, ry = r0 + pg * rh + rh / 2;
              if (s >= 3 && hit && wide) { const nx = pad + 210 + cur.slot * 120 + 56; o += NX.arrow(nx, 158, mx - 14, fy, { color: OK, width: 3, curve: 40 }); }
              else if (!(s >= 3 && hit)) o += NX.arrow(pad + tw + 6, ry, mx - 14, fy, { color: pc, width: 3 }) + (wide ? T((pad + tw + mx) / 2, (ry + fy) / 2 - 10, `frame ${fr}`, { size: 14, fill: pc }) : '');
            }
          }
          y = r0 + 16 * rh + 12;
        }
        ctx.setH(y + 6);
        ctx.draw(o);
        const rate = hits + miss ? Math.round((100 * hits) / (hits + miss)) : 0;
        let cap;
        if (fault) cap = `${hex(v, 4)} is page ${pg}, which has no valid entry in process ${proc}'s table: page fault, trap to the kernel.`;
        else if (s === 0) cap = `${hex(v, 4)} = page ${pg} (top 4 bits) + offset ${hex(off)} (low 12 bits, ${off} bytes into the page).`;
        else if (s === 1) cap = `Page ${pg} → entry ${pg} of the page table → frame ${fr}, valid.`;
        else if (s === 2) cap = `${hex(v, 4)} → frame ${fr} × 4096 + ${hex(off)} = ${hex(phys, 4)}. The offset ${hex(off)} never changes.`;
        else if (s === 3) cap = `${hit ? `TLB hit for page ${pg}: no table walk` : `TLB miss for page ${pg}: table walked, note written`}. ${hits} hit${hits === 1 ? '' : 's'}, ${miss} miss${miss === 1 ? '' : 'es'} so far (${rate}% hits).`;
        else { const ot = PT[proc === 'A' ? 'B' : 'A'][pg], oth = proc === 'A' ? 'B' : 'A'; cap = `Process ${proc}: ${hex(v, 4)} → ${hex(phys, 4)} in frame ${fr}.${ot != null && ot !== fr ? ` The same address in process ${oth} lands in frame ${ot}.` : ''} The TLB starts empty after the switch.`; }
        ctx.say(cap);
      }
      return { render: paint, onStep(i) { hist = CAN[i].slice(); proc = i === 4 ? 'B' : 'A'; } };
    },
  });

  /* ---------------- os.replace ---------------- */
  NX.register({
    id: 'os.replace',
    title: 'How the OS picks which page to throw out',
    hook: 'Memory is a short shelf with room for only a few books. When a new one arrives and the shelf is full, one has to go back to the library, and choosing badly means walking back for it a minute later.',
    steps: [
      { t: 'Frames fill, then something must go', x: 'The first references fill empty frames, and each is a page fault because the page was never loaded. Once every frame is full, each new page needs a victim.' },
      { t: 'FIFO: evict the oldest arrival', x: 'FIFO throws out whichever page has been in memory longest, however busy it is. It is simple, and it happily evicts a page that is used constantly.' },
      { t: 'LRU: evict the least recently used', x: 'LRU evicts the page whose last use is furthest in the past, betting that the recent past predicts the near future. Real systems approximate it with reference bits, because timestamping every access is too costly.' },
      { t: 'Optimal: evict what is needed last', x: 'The optimal policy evicts the page whose next use is furthest in the future. Nothing can fault less, but it needs to know the future, so it is a yardstick, not something an OS can build.' },
      { t: 'More frames, fewer faults?', x: 'With LRU or Optimal, adding a frame never adds faults: the pages kept with n frames are always among those kept with n + 1. Compare 3 and 4 frames on this string.' },
    ],
    brk: { label: 'use FIFO on this string', x: "FIFO has no such guarantee. On 1 2 3 4 1 2 5 1 2 3 4 5 it takes 9 faults with 3 frames and 10 with 4: more memory, more faults. This is Belady's anomaly." },
    mount(ctx) {
      const DEF = [7, 0, 1, 2, 0, 3, 0, 4, 2, 3, 0, 3, 2, 1, 2, 0, 1, 7, 0, 1], BEL = [1, 2, 3, 4, 1, 2, 5, 1, 2, 3, 4, 5], NAME = { FIFO: 'FIFO', LRU: 'LRU', OPT: 'Optimal' };
      let k = 3, t = null, custom = null, wide = true;
      function sim(refs, k, pol) {
        const fr = [], cols = [], load = {}, used = {};
        let faults = 0;
        refs.forEach((p, i) => {
          const why = fr.map((q) => (pol === 'FIFO' ? load[q] : pol === 'LRU' ? used[q] : (() => { const j = refs.indexOf(q, i + 1); return j < 0 ? Infinity : j; })()));
          let slot = fr.indexOf(p), ev = null; const hit = slot >= 0;
          if (!hit) { faults++; if (fr.length < k) { fr.push(p); slot = fr.length - 1; } else { slot = why.reduce((m, w, j) => ((pol === 'OPT' ? w > why[m] : w < why[m]) ? j : m), 0); ev = fr[slot]; fr[slot] = p; } load[p] = i; }
          used[p] = i;
          cols.push({ p, fr: fr.slice(), hit, ev, slot, why });
        });
        return { cols, faults };
      }
      const fs = ctx.slider('Frames', 1, 5, k, (v) => { k = v; t = null; ctx.redraw(); });
      const ts = ctx.slider('Time', 1, 20, 20, (v) => { if (ctx.step === 0) ctx.go(1); t = v - 1; ctx.redraw(); });
      ctx.input('Reference string', 'pages, e.g. 1 2 3 1 4', (v) => { const a = (v.match(/\d/g) || []).map(Number).slice(0, 24); if (a.length >= 3) { custom = a; t = null; ctx.redraw(); } }, { button: 'Use string', max: 60 });
      ctx.button('Reset', () => { custom = null; k = 3; outSync(fs, 3); t = null; ctx.redraw(); });

      function grid(x, y, w, refs, res, kk, opt = {}) {
        const n = refs.length, lw = wide ? 70 : 30;
        let per = n, cw = (w - lw) / n; if (cw < 24) { per = Math.ceil(n / 2); cw = (w - lw) / per; } cw = Math.min(cw, 52);
        const ch = wide ? 32 : 26, bands = Math.ceil(n / per); let o = '', yy = y;
        for (let b = 0; b < bands; b++) {
          o += T(x, yy + ch * 0.68, wide ? 'page' : 'ref', { anchor: 'start', size: 13, fill: 'var(--mute)' });
          for (let r = 0; r < kk; r++) o += T(x, yy + ch * (r + 1) + ch * 0.68, wide ? `frame ${r + 1}` : `f${r + 1}`, { anchor: 'start', size: 13, fill: 'var(--mute)' });
          o += T(x, yy + ch * (kk + 1) + 15, wide ? 'evicted' : 'out', { anchor: 'start', size: 13, fill: 'var(--mute)' });
          for (let c = b * per; c < Math.min(n, (b + 1) * per); c++) {
            const cx = x + lw + (c - b * per) * cw, col = res.cols[c], show = opt.upto == null || c < opt.upto, q = opt.upto === c;
            o += G(NX.box(cx + 2, yy + 2, cw - 4, ch - 4, String(refs[c]), { fill: 'var(--sheet)', stroke: 'var(--line)', size: 14, font: 'm', shadow: false }), { op: show || q ? 1 : 0.45 });
            for (let r = 0; r < kk; r++) {
              const cy = yy + ch * (r + 1), pg = col.fr[r];
              if (q) { o += R(cx + 2, cy + 2, cw - 4, ch - 4, 'none', { st: 'var(--red)', dash: '3 3', sw: 1.5 }) + T(cx + cw / 2, cy + ch * 0.68, '?', { size: 14, fill: 'var(--red)', halo: false }); continue; }
              if (!show || pg == null) { o += R(cx + 2, cy + 2, cw - 4, ch - 4, 'none', { st: 'var(--line)', dash: '3 3', sw: 1.2, r: 3 }); continue; }
              const isNew = !col.hit && col.slot === r, isHit = col.hit && col.slot === r, f = isNew ? ctx.color : isHit ? '#bfe3cc' : 'var(--tint)';
              o += R(cx + 2, cy + 2, cw - 4, ch - 4, f, { r: 3, st: isHit ? OK : null }) + T(cx + cw / 2, cy + ch * 0.68, String(pg), { size: 14, font: 'm', fill: isNew ? NX.onCol(ctx.color) : isHit ? DARK : 'var(--ink)', halo: false });
            }
            if (show && col.ev != null) { const ey = yy + ch * (kk + 1) + 15; o += T(cx + cw / 2, ey, String(col.ev), { size: 13, font: 'm', fill: 'var(--red)', halo: false }) + Ln(cx + cw / 2 - 7, ey - 4, cx + cw / 2 + 7, ey - 4, RED, 2); }
            if (opt.cur === c) o += R(cx, yy, cw, ch * (kk + 1) + 22, 'none', { st: 'var(--ink)', sw: 2.5, r: 5 });
          }
          yy += ch * (kk + 1) + 30;
        }
        return [o, yy - y];
      }

      function paint() {
        const W = ctx.w, s = ctx.step, pad = W >= 720 ? 24 : 14, brk = ctx.broken, cmp = s === 4 || brk;
        wide = W >= NX.WIDE;
        const refs = brk ? BEL : custom || (s === 4 ? BEL : DEF), n = refs.length;
        let o = '', y = 12, cap;
        if (!cmp) {
          const pol = ['FIFO', 'FIFO', 'LRU', 'OPT'][s], res = sim(refs, k, pol), fe = res.cols.findIndex((c) => c.ev != null);
          const lastEv = res.cols.reduce((m, c, i) => (c.ev != null ? i : m), n - 1), tt = s === 0 ? fe : t == null ? lastEv : NX.clamp(t, 0, n - 1);
          o += T(pad, y + 18, s === 0 ? `${k} frame${k > 1 ? 's' : ''}, ${n} references, streaming in` : `${NAME[pol]} · ${k} frame${k > 1 ? 's' : ''} · ${res.faults} faults / ${n} refs`, { anchor: 'start', size: wide ? 20 : 17, font: 'd' });
          if (wide && s) o += T(W - pad, y + 18, 'blue = fault, green = hit, struck = evicted', { anchor: 'end', size: 13, fill: 'var(--mute)' });
          y += 32;
          const [g, gh] = grid(pad, y, W - 2 * pad, refs, res, k, s === 0 ? { upto: fe < 0 ? null : fe } : { cur: tt });
          o += g; y += gh;
          if (s > 0) {
            const c = res.cols[tt], prev = tt ? res.cols[tt - 1].fr : [], inW = wide ? 70 : 54, bh = wide ? 62 : 52, sx0 = pad + (wide ? 160 : 92);
            const bw = Math.min(wide ? 92 : 62, (W - pad - sx0 - (k - 1) * 8) / k), sy = y + 30;
            o += T(pad, y + 14, `At t=${tt + 1}, page ${c.p} arrives`, { anchor: 'start', size: 15, font: 'd' });
            o += NX.box(pad + 6, sy, inW, bh, String(c.p), { fill: c.hit ? 'var(--sheet)' : ctx.color, stroke: c.hit ? 'var(--line)' : null, size: 24, font: 'm' });
            o += T(pad + 6, sy + bh + 24, { FIFO: 'arrived', LRU: 'last used', OPT: 'next use' }[pol], { anchor: 'start', size: 13, fill: 'var(--mute)' });
            o += R(sx0 - 8, sy + bh + 2, k * (bw + 8) + 8, 8, 'var(--kraft-d)', { r: 3 });
            for (let r = 0; r < k; r++) {
              const x = sx0 + r * (bw + 8), pg = prev[r];
              if (pg == null) { o += R(x, sy, bw, bh, 'none', { st: 'var(--line)', dash: '4 4' }) + T(x + bw / 2, sy + bh / 2 + 5, 'empty', { size: 13, fill: 'var(--mute)' }); continue; }
              const vic = c.ev === pg && c.slot === r, hb = c.hit && c.slot === r, w = c.why[r];
              const book = NX.box(x, sy, bw, bh, String(pg), { fill: vic ? '#f4c7cb' : hb ? '#bfe3cc' : 'var(--sheet)', stroke: vic ? RED : hb ? OK : 'var(--line)', size: 24, font: 'm' });
              o += vic ? G(book, { tr: `rotate(9 ${r1(x + bw / 2)} ${sy + bh})` }) : book;
              o += T(x + bw / 2, sy + bh + 24, w === Infinity ? 'never' : `t=${w + 1}`, { size: 13, fill: vic ? 'var(--red)' : 'var(--mute)' });
            }
            if (!c.hit) o += NX.arrow(pad + 6 + inW / 2, sy - 4, sx0 + c.slot * (bw + 8) + bw / 2, sy - 6, { color: ctx.color, width: 2.5, curve: -26, head: 9 });
            y = sy + bh + 36;
            const w0 = c.ev != null ? c.why[c.slot] : null, at = `At t=${tt + 1}, page ${c.p} `;
            const why = c.hit ? `${at}is already in a frame: a hit.` : c.ev == null ? `${at}takes an empty frame.` : pol === 'FIFO' ? `${at}evicts ${c.ev}, the oldest arrival (loaded at t=${w0 + 1}).` : pol === 'LRU' ? `${at}evicts ${c.ev}, unused since t=${w0 + 1}.` : `${at}evicts ${c.ev}, ${w0 === Infinity ? 'never needed again' : `not needed until t=${w0 + 1}`}.`;
            cap = `${NAME[pol]}: ${res.faults} faults in ${n} references. ${why}`;
          } else {
            y += 4;
            const first = fe < 0 ? [] : refs.slice(0, fe).filter((p, i, a) => a.indexOf(p) === i);
            cap = fe < 0 ? `${k} frames hold every page of this string: only the first touch of each page faults.` : `Pages ${first.join(', ')} filled ${k} empty frames: ${first.length} compulsory faults. Page ${refs[fe]} arrives to a full shelf: which one goes?`;
          }
          ts.max = String(n); outSync(ts, (tt < 0 ? n - 1 : tt) + 1);
        } else {
          const pol = brk ? 'FIFO' : 'LRU', a = sim(refs, k, pol), b = sim(refs, k + 1, pol), worse = b.faults > a.faults;
          o += T(pad, y + 18, `${NAME[pol]} on ${refs.join(' ')}`, { anchor: 'start', size: wide ? 20 : 17, font: 'd' });
          y += 34;
          const gw = wide ? W - 2 * pad - 340 : W - 2 * pad, y0 = y;
          [[a, k], [b, k + 1]].forEach(([r, kk], j) => {
            o += T(pad, y + 14, `${kk} frame${kk > 1 ? 's' : ''}: ${r.faults} faults`, { anchor: 'start', size: 15, fill: j && worse ? 'var(--red)' : 'var(--ink)' }) + (j && worse ? T(pad + (wide ? 170 : 158), y + 14, wide ? 'one more frame, one more fault' : 'Belady anomaly', { anchor: 'start', size: 13, fill: 'var(--red)' }) : '');
            const [g, h] = grid(pad, y + 24, gw, refs, r, kk); o += g; y += h + 30;
          });
          const cxp = wide ? W - pad - 290 : pad + 34, cyp = wide ? y0 + 26 : y + 22, cwp = wide ? 270 : W - 2 * pad - 50, chp = wide ? 190 : 140;
          const PCOL = { LRU: ctx.color, OPT: OK, FIFO: RED }, pols = brk ? ['LRU', 'OPT', 'FIFO'] : ['LRU', 'OPT'];
          const X = (f) => cxp + ((f - 1) / 5) * cwp, Y = (v) => cyp + chp - (v / n) * chp;
          o += T(cxp - 30, cyp - 12, 'faults by number of frames', { anchor: 'start', size: 13, fill: 'var(--mute)' });
          o += Ln(cxp, cyp, cxp, cyp + chp, 'var(--mute)', 1.5) + Ln(cxp, cyp + chp, cxp + cwp, cyp + chp, 'var(--mute)', 1.5);
          [0, Math.round(n / 2), n].forEach((v) => (o += T(cxp - 8, Y(v) + 5, String(v), { anchor: 'end', size: 13, fill: 'var(--mute)' })));
          for (let f = 1; f <= 6; f++) o += T(X(f), cyp + chp + 18, String(f), { size: 13, fill: f === k || f === k + 1 ? 'var(--ink)' : 'var(--mute)' });
          pols.forEach((p) => {
            const vs = [1, 2, 3, 4, 5, 6].map((f) => sim(refs, f, p).faults);
            o += `<polyline points="${vs.map((v, i) => `${r1(X(i + 1))},${r1(Y(v))}`).join(' ')}" fill="none" stroke="${PCOL[p]}" stroke-width="${p === pol ? 3.5 : 2}"${p === pol ? '' : ' stroke-dasharray="5 4"'}/>`;
            vs.forEach((v, i) => (o += `<circle cx="${r1(X(i + 1))}" cy="${r1(Y(v))}" r="${p === pol && (i + 1 === k || i === k) ? 6 : 3.5}" fill="${PCOL[p]}"/>`));
            if (p === pol) [k, k + 1].forEach((f) => { if (f <= 6) o += T(X(f) + (f === k ? -10 : 10), Y(vs[f - 1]) - 10, String(vs[f - 1]), { anchor: f === k ? 'end' : 'start', size: 14, fill: PCOL[p] }); });
          });
          pols.forEach((p, i) => { const lx = cxp + i * (wide ? 92 : 86); o += R(lx, cyp + chp + 30, 14, 14, PCOL[p], { r: 3 }) + T(lx + 20, cyp + chp + 42, NAME[p], { anchor: 'start', size: 13 }); });
          y = Math.max(y, cyp + chp + 52);
          cap = brk ? (worse ? `FIFO: ${a.faults} faults with ${k} frames but ${b.faults} with ${k + 1}. More memory, more faults: Belady's anomaly.` : `FIFO: ${a.faults} faults with ${k} frames, ${b.faults} with ${k + 1}. On this string the anomaly shows at 3 versus 4 frames.`) : `LRU: ${a.faults} faults with ${k} frames, ${b.faults} with ${k + 1}. Adding a frame never adds faults under LRU or Optimal.`;
        }
        ctx.setH(y + 4);
        ctx.draw(o);
        ctx.say(cap);
      }
      return { render: paint, onStep() { t = null; }, onBreak() { t = null; } };
    },
  });

  /* ---------------- os.fs_admin ---------------- */
  NX.register({
    id: 'os.fs_admin',
    title: 'What a file really is: names, inodes and blocks',
    hook: 'A file is a recipe card in a filing box. The card (the inode) says who owns it, how big it is and which pantry shelves (disk blocks) hold the ingredients; a directory is just an index that points names at cards.',
    steps: [
      { t: 'A directory maps names to inode numbers', x: 'A directory is itself a small file: a list of entries, each a name and an inode number. The name lives here and nowhere else.' },
      { t: 'The inode holds everything but the name', x: 'The inode records the file type, owner, group, permission bits, size, link count, timestamps and the list of data blocks. Tools like ls -l and stat read it.' },
      { t: 'Blocks hold the bytes', x: 'Data lives in fixed-size blocks, 4 KiB here. A 9,000-byte file needs three blocks, listed in order in the inode; the last one is only partly used.' },
      { t: 'Hard links: two names, one inode', x: 'A hard link is a second directory entry with the same inode number, and the link count rises. Removing a name only lowers the count: the inode and its blocks are freed when it reaches 0 and no process still has the file open.' },
      { t: 'Permissions: owner, group, other', x: 'Nine bits, rwx three times, say who may read, write and run the file. The kernel uses the owner bits if you own it, else the group bits if you are in its group, else the other bits.' },
    ],
    brk: { label: 'chmod 777 to make an error go away', x: '777 gives read, write and execute to every account on the machine, so any user or compromised service can overwrite or replace the file. Grant only what is needed: add the user to the group and use 660 or 640.' },
    mount(ctx) {
      const LINKS = ['backup.txt', 'old.txt', 'copy.txt'], C12 = ctx.color, C15 = P[3];
      const USERS = [['ana', 'owner'], ['ben', 'group dev'], ['eve', 'other']];
      let names = [], mode = 0o640, msg = '';
      const reset = (s) => { names = [{ n: 'notes.txt', i: 12 }, { n: 'todo.md', i: 15 }]; if (s >= 3) names.push({ n: 'backup.txt', i: 12 }); mode = 0o640; msg = ''; };
      const rwx = (m) => ['r', 'w', 'x'].map((c, j) => ((m >> (2 - j)) & 1 ? c : '-')).join(''), mstr = (m) => '-' + rwx(m >> 6) + rwx((m >> 3) & 7) + rwx(m & 7), oct = (m) => m.toString(8).padStart(3, '0');
      const n12 = () => names.filter((e) => e.i === 12).length;
      reset(ctx.step);
      ctx.button('Add a hard link', () => { if (ctx.step < 3) return ctx.go(3); const c = n12(); const nm = LINKS.find((l) => !names.some((e) => e.n === l)); if (!c) msg = 'No name points to inode 12 any more, so there is nothing left to link.'; else if (!nm) msg = 'That is enough names for one file.'; else { names.push({ n: nm, i: 12 }); msg = `ln: ${nm} is a new name for inode 12. Link count ${c + 1}, and no data was copied.`; } ctx.redraw(); });
      ctx.button('Remove a name', () => { if (ctx.step < 3) return ctx.go(3); const j = names.findIndex((e) => e.i === 12); if (j < 0) msg = 'Inode 12 is already free.'; else { const nm = names[j].n; names.splice(j, 1); const c = n12(); msg = c ? `rm ${nm}: one name gone, link count ${c}. Inode 12 and blocks 41, 42 and 47 are untouched.` : `rm ${nm}: the link count reached 0, so inode 12 and blocks 41, 42 and 47 are free again.`; } ctx.redraw(); });
      ctx.input('chmod', 'mode, e.g. 600', (v) => { if (!/^[0-7]{3}$/.test(v)) { msg = 'chmod takes three octal digits, such as 640, 660 or 600.'; ctx.redraw(); return; } if (ctx.step < 4) ctx.go(4); mode = parseInt(v, 8); msg = `chmod ${v}: ${mstr(mode)}.`; ctx.redraw(); }, { button: 'chmod', max: 3 });
      ctx.button('Reset', () => { reset(ctx.step); ctx.redraw(); });

      function paint() {
        const W = ctx.w, s = ctx.step, wide = W >= NX.WIDE, pad = wide ? 24 : 14, brk = ctx.broken, m = brk ? 0o777 : mode, c12 = n12(), live = c12 > 0;
        let o = '';
        const card = (x, y, w, h, title, fill, op) => NX.sheet(x, y, w, h, { stroke: 'var(--line)', op }) + R(x, y, w, 30, fill, { r: 6, op }) + T(x + 12, y + 20, title, { anchor: 'start', size: 14, fill: fill.startsWith('#') ? NX.onCol(fill) : 'var(--ink)', halo: false });
        /* the directory */
        const ent = (wide ? [{ n: '.', i: 7 }, { n: '..', i: 2 }] : []).concat(names), dw = wide ? 250 : W - 2 * pad, rh = wide ? 30 : 24, dy = 14, dh = 40 + ent.length * rh;
        o += card(pad, dy, dw, dh, 'directory /home/ana', 'var(--tint)') + T(pad + dw - 12, dy + 20, 'inode', { anchor: 'end', size: 13, fill: 'var(--mute)', halo: false });
        const pts = [];
        ent.forEach((e, k) => {
          const y = dy + 36 + k * rh, sys = e.i < 10, c = e.i === 12 ? C12 : e.i === 15 ? C15 : '#b9b0a3';
          o += T(pad + 14, y + rh / 2 + 5, e.n, { anchor: 'start', size: 14, font: 'm', fill: sys ? 'var(--mute)' : 'var(--ink)', halo: false }) + NX.token(pad + dw - 26, y + rh / 2, String(e.i), { r: 12, fill: c, size: 13 });
          if (!sys) pts.push([pad + dw - 12, y + rh / 2, e.i]);
        });
        /* the inode */
        const ix = wide ? pad + 300 : pad, iy = wide ? dy : dy + dh + 22, iw = wide ? 300 : W - 2 * pad, irh = wide ? 26 : 21;
        const rows = (wide ? [['type', 'regular file']] : []).concat([['mode', `${mstr(m)}  ${oct(m)}`], ['owner', 'ana, group dev'], ['size', '9,000 bytes'], ['links', String(c12)], ['blocks', live ? '41, 42, 47' : 'none']]);
        const ih = s >= 1 ? 40 + rows.length * irh : 36;
        o += card(ix, iy, iw, ih, live ? 'inode 12' : 'inode 12 (free)', live ? C12 : '#b9b0a3', live ? 1 : 0.7);
        if (s >= 1) rows.forEach(([k, v], j) => { const y = iy + 36 + j * irh + irh * 0.68, hot = (s === 3 && k === 'links') || (s === 2 && k === 'blocks') || (s >= 4 && k === 'mode') || (brk && k === 'mode'); o += T(ix + 12, y, k, { anchor: 'start', size: 13, fill: 'var(--mute)', halo: false }) + T(ix + (wide ? 80 : 66), y, v, { anchor: 'start', size: 14, font: k === 'mode' ? 'm' : 't', fill: brk && k === 'mode' ? 'var(--red)' : hot ? C12 : 'var(--ink)', halo: false }); });
        let sy = iy + ih + 12;
        if (wide) { o += card(ix, sy, iw, 30, 'inode 15: todo.md, 2,100 bytes', C15); sy += 30; }
        if (wide) pts.forEach(([x, y, i]) => { const ty = i === 12 ? iy + 15 : iy + ih + 27; o += NX.arrow(x + 2, y, ix - 6, ty, { color: i === 12 ? C12 : C15, width: 2.5, curve: (ty - y) * 0.15, head: 9 }); });
        let H = Math.max(dy + dh, sy) + 14;
        /* the disk blocks */
        if (s >= 2) {
          const bx = wide ? pad + 630 : pad, bw = W - pad - bx, byy = wide ? dy : sy + 14, cols = 8, gp = wide ? 6 : 5, cw = (bw - 20 - (cols - 1) * gp) / cols, chh = wide ? 40 : 32;
          o += card(bx, byy, bw, 46 + 2 * (chh + gp), wide ? 'disk blocks, 4 KiB each' : 'disk blocks (4 KiB)', 'var(--tint)');
          const blk = {};
          for (let b = 0; b < 16; b++) {
            const num = 40 + b, x = bx + 10 + (b % cols) * (cw + gp), y = byy + 38 + Math.floor(b / cols) * (chh + gp), own = live && [41, 42, 47].includes(num) ? 12 : num === 44 ? 15 : 0;
            blk[num] = [x + cw / 2, y];
            if (!own) { o += R(x, y, cw, chh, 'none', { st: 'var(--line)', dash: '4 3', r: 4 }) + T(x + cw / 2, y + chh / 2 + 5, String(num), { size: 13, fill: 'var(--mute)', halo: false }); continue; }
            const c = own === 12 ? C12 : C15, part = num === 47 ? 808 / 4096 : 1;
            o += R(x, y, cw, chh, lite(c, 0.72), { r: 4 }) + R(x, y, cw * part, chh, c, { r: 4 }) + T(x + cw / 2, y + chh / 2 + 5, String(num), { size: 13, fill: part < 1 ? DARK : NX.onCol(c), halo: false });
          }
          if (wide && live) [41, 42, 47].forEach((b, j) => { const [x, y] = blk[b]; o += NX.arrow(ix + iw + 6, iy + 36 + (rows.length - 1) * irh + irh * 0.4, x, y - 4, { color: C12, width: 2, curve: 16 + j * 8, head: 8 }); });
          H = Math.max(H, byy + 46 + 2 * (chh + gp) + 14);
          sy = byy + 46 + 2 * (chh + gp) + 18;
        }
        /* permissions */
        if (s >= 4) {
          const px = wide ? pad + 630 : pad, pw = W - pad - px, py = wide ? sy + 4 : sy, ph = 40 + 26 + USERS.length * 28;
          o += card(px, py, pw, ph, `notes.txt  ${mstr(m)}  (${oct(m)})`, brk ? RED : 'var(--tint)');
          const c0 = px + (wide ? 150 : 140), cw = 40;
          ['r', 'w', 'x'].forEach((h, j) => (o += T(c0 + j * (cw + 8) + cw / 2, py + 52, h, { size: 14, font: 'm', fill: 'var(--mute)', halo: false })));
          USERS.forEach(([u, cls], k) => {
            const y = py + 62 + k * 28, b = (m >> (6 - 3 * k)) & 7;
            o += T(px + 12, y + 18, u, { anchor: 'start', size: 14, font: 'm', halo: false }) + T(px + 52, y + 18, cls, { anchor: 'start', size: 13, fill: 'var(--mute)', halo: false });
            for (let j = 0; j < 3; j++) {
              const g = (b >> (2 - j)) & 1, x = c0 + j * (cw + 8), danger = g && k === 2 && j > 0;
              o += R(x, y + 2, cw, 22, g ? (danger ? RED : '#bfe3cc') : 'var(--tint)', { r: 4 }) + (g ? `<path d="M${r1(x + cw / 2 - 7)},${y + 13} l5,5 l9,-10" fill="none" stroke="${danger ? '#ffffff' : OK}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>` : Ln(x + cw / 2 - 6, y + 13, x + cw / 2 + 6, y + 13, 'var(--mute)', 2));
            }
          });
          H = Math.max(H, py + ph + 14);
        }
        ctx.setH(H);
        ctx.draw(o);
        const who = (k) => rwx((m >> (6 - 3 * k)) & 7);
        let cap = msg;
        if (brk) cap = `chmod 777 = ${mstr(m)}: eve, who is neither the owner nor in group dev, can now overwrite notes.txt and run it as a program.`;
        else if (!cap) cap = [
          `/home/ana maps ${names.map((e) => `${e.n} → ${e.i}`).join(', ')}. That is all a directory holds.`,
          `Inode 12: regular file, owner ana, group dev, mode ${oct(m)}, 9,000 bytes, ${c12} link${c12 === 1 ? '' : 's'}. Note what is missing: the name.`,
          '9,000 bytes at 4,096 per block needs 3 blocks: 41, 42 and 47. Block 47 holds only the last 808 bytes.',
          `${names.filter((e) => e.i === 12).map((e) => e.n).join(' and ') || 'No name'} → inode 12, link count ${c12}. Remove a name: the data stays until the count reaches 0.`,
          `Mode ${oct(m)}: ana (owner) ${who(0)}, ben (group dev) ${who(1)}, eve (other) ${who(2)}.`][s];
        ctx.say(cap);
      }
      return { render: paint, onStep(i) { reset(i); } };
    },
  });
})();

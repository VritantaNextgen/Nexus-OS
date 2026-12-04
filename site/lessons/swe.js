/* NEXUS-CS "How it works" lessons: Software Engineering & Web (swe). One NX.register per skill node. */
(function () {
  'use strict';
  const INK = 'var(--ink)', SH = 'var(--sheet)', RED = 'var(--red)', LINE = 'var(--line)', MUTE = 'var(--mute)', GOOD = 'var(--good)', TINT = 'var(--tint)';
  const SM = { anchor: 'start', size: 13, fill: MUTE, halo: false }, CM = { size: 13, fill: MUTE };
  const L = NX.label, Ls = (x, y, t, o) => L(x, y, t, { anchor: 'start', ...o }), Lt = (x, y, t, o) => L(x, y, t, { anchor: 'start', halo: false, ...o }), BLUE = NX.PALETTE[1], GOLD = NX.PALETTE[2], TEAL = NX.PALETTE[3], PURP = NX.PALETTE[5], KRAFT = 'var(--kraft,#c9a46c)';
  const f1 = (v) => Math.round(v * 10) / 10;
  const tw = (s, z = 15) => String(s).length * z * 0.62;
  const R = (x, y, w, h, fill, o = {}) => `<rect x="${f1(x)}" y="${f1(y)}" width="${f1(Math.max(0, w))}" height="${f1(Math.max(0, h))}" rx="${o.r ?? 4}" fill="${fill}"${o.stroke ? ` stroke="${o.stroke}" stroke-width="${o.sw || 2}"` : ''}${o.dash ? ` stroke-dasharray="${o.dash}"` : ''}${o.op != null ? ` opacity="${o.op}"` : ''}/>`;
  const ln = (x1, y1, x2, y2, c, w, o = {}) => `<line x1="${f1(x1)}" y1="${f1(y1)}" x2="${f1(x2)}" y2="${f1(y2)}" stroke="${c || LINE}" stroke-width="${w || 2}" stroke-linecap="round"${o.dash ? ` stroke-dasharray="${o.dash}"` : ''}${o.op != null ? ` opacity="${o.op}"` : ''}/>`;
  const dot = (x, y, r, fill, o = {}) => `<circle cx="${f1(x)}" cy="${f1(y)}" r="${r}" fill="${fill}"${o.stroke ? ` stroke="${o.stroke}" stroke-width="${o.sw || 2}"` : ''}${o.op != null ? ` opacity="${o.op}"` : ''}/>`;
  const meter = (x, y, w, v, o = {}) => { const h = o.h || 12, c = o.color || (v >= 1 ? RED : v >= 0.8 ? GOLD : GOOD); return R(x, y, w, h, TINT, { r: h / 2, stroke: LINE, sw: 1.5 }) + (v > 0 ? R(x, y, Math.max(h, w * Math.min(1, v)), h, c, { r: h / 2 }) : ''); };
  const chip = (x, y, text, o = {}) => { const z = o.size || 13, w = tw(text, z) + 18, h = z + 12, x0 = o.anchor === 'start' ? x : o.anchor === 'end' ? x - w : x - w / 2, fill = o.fill || SH; return R(x0, y - h / 2, w, h, fill, { r: h / 2, stroke: o.stroke || LINE, sw: 1.5, dash: o.dash }) + L(x0 + w / 2, y + z * 0.36, text, { size: z, halo: false, fill: o.ink || (fill[0] === '#' ? NX.onCol(fill) : INK) }); };
  const mono = (x, y, text, o = {}) => L(x, y, text, { anchor: o.anchor || 'start', font: 'm', size: o.size || 13, weight: o.weight || 600, fill: o.fill || INK, halo: false }).replace('<text ', '<text style="white-space:pre" ');
  const show = (el, on) => { const n = el && (el.closest('label,form') || el); if (n) n.style.display = on ? '' : 'none'; };
  const setSlider = (inp, v, fmt) => { inp.value = v; const out = inp.nextElementSibling; if (out) out.textContent = fmt ? fmt(v) : v; };
  const press = (b, on) => b.setAttribute('aria-pressed', String(!!on));
  const xmark = (x, y, s = 0.4) => NX.crack(x, y, s);
  const panel = (x, y, w, h, title, o = {}) => NX.sheet(x, y, w, h, { fill: o.fill || SH, stroke: o.stroke || LINE, r: 10 }) + (title ? Lt(x + 12, y + 22, title, { size: 14, fill: o.tc || MUTE }) : '');

  /* ------------------------------------------------------------------ swe.sdlc */
  NX.register({
    id: 'swe.sdlc',
    title: 'How Waterfall and Agile steer toward what users need',
    hook: 'Two paper boats sail for an island that drifts: what users really need. One aims once from the harbour; the other looks up at every sprint and corrects course.',
    steps: [
      { t: 'The target moves', x: 'What users need is an island that drifts. Markets shift, and people only learn what they want once they see something real. Watch it move over a 24-week project.' },
      { t: 'Waterfall: aim once, sail long', x: 'The waterfall boat writes the requirements in week 0, aims at where the island is then, and sails through design, build and test without looking up. It lands where users needed it 24 weeks ago.' },
      { t: 'Agile: look up every sprint', x: 'The agile boat sails in 2-week sprints. At each sprint review users see working software, the team spots where the island is now and plans the next leg. Agile still plans; it just plans less far ahead.' },
      { t: 'Feedback frequency is the dial', x: 'Slide the check interval. Every process model answers one question differently: how often do we check we are building the right thing? Each check costs a meeting, so teams pick a rhythm.' },
      { t: 'A still island favours one good plan', x: 'Set drift to none and both boats land. When needs are fixed and well understood, such as a published interface or a hardware spec, a careful plan up front is the cheaper route.' },
    ],
    brk: { label: 'no feedback until launch', x: 'The agile boat keeps its sprints but shows nobody the work until launch, so it never learns the island moved. It arrives on schedule at the wrong island: everything was built to the week-0 wish list.' },
    mount(ctx) {
      const T = 24, KS = [1, 2, 3, 4, 6, 8, 12, 24], AMP = [0, 0.22, 0.4], DR = ['none', 'some', 'lots'];
      let ki = 1, drift = 2, prog = 1;
      const isl = (t) => 0.2 + AMP[drift] * (1.15 * t / T + 0.35 * Math.sin(t / 3.2) - 0.1 * Math.sin(t / 1.7));
      const every = (k) => { const c = []; for (let a = 0; a < T; a += k) c.push(a); return c; };
      const by = (cs, t) => { let y = isl(0); for (let i = 0; i < cs.length; i++) { const a = cs[i], b = i + 1 < cs.length ? cs[i + 1] : T; if (t <= a) break; y += (isl(a) - y) * (Math.min(b, t) - a) / (T - a); } return y; };
      const sail = () => { prog = 0; ctx.tween(2600, (t) => { prog = t; paint(); }); };
      ctx.slider('Check every', 0, 7, ki, (v) => { ki = v; prog = 1; ctx.redraw(); }, { fmt: (v) => (KS[v] === T ? 'once' : KS[v] + ' wk') });
      ctx.slider('Drift', 0, 2, drift, (v) => { drift = v; prog = 1; ctx.redraw(); }, { fmt: (v) => DR[v] });
      ctx.button('Sail again', sail, { primary: true });
      const boat = (x, y, col, k) => `<g transform="translate(${f1(x)},${f1(y)}) scale(${k})"><path d="M-15,0 L15,0 L9,9 L-9,9 Z" fill="var(--shade)" transform="translate(2,3)"/><path d="M-15,0 L15,0 L9,9 L-9,9 Z" fill="${col}"/><path d="M-1,-3 L-1,-24 L13,-3 Z" fill="var(--sheet)" stroke="${col}" stroke-width="2" stroke-linejoin="round"/></g>`;
      const island = (x, y, rx, ghost) => ghost ? `<ellipse cx="${f1(x)}" cy="${f1(y)}" rx="${rx}" ry="12" fill="none" stroke="var(--mute)" stroke-width="2" stroke-dasharray="5 4"/>`
        : `<ellipse cx="${f1(x + 3)}" cy="${f1(y + 4)}" rx="${rx}" ry="12" fill="var(--shade)"/><ellipse cx="${f1(x)}" cy="${f1(y)}" rx="${rx}" ry="12" fill="${KRAFT}"/><path d="M${f1(x - rx * 0.6)},${f1(y - 2)} Q${f1(x)},${f1(y - 30)} ${f1(x + rx * 0.6)},${f1(y - 2)} Z" fill="#5f9d5f"/><path d="M${f1(x + 3)},${f1(y - 14)} v-18" stroke="var(--ink)" stroke-width="2"/><path d="M${f1(x + 3)},${f1(y - 32)} l13,5 l-13,5 Z" fill="${ctx.color}"/>`;

      function paint() {
        const W = ctx.w, s = ctx.step, br = ctx.broken, wide = W >= NX.WIDE, pad = wide ? 24 : 12, now = prog * T, k = KS[ki], done = prog >= 1, z = wide ? 14 : 13;
        const boats = [];
        if (s >= 1) boats.push({ n: 'Waterfall', col: BLUE, cs: [0] });
        if (s >= 2 || br) boats.push({ n: 'Agile', col: ctx.color, cs: br ? [0] : every(k), plan: every(k) });
        boats.forEach((b) => { b.gap = Math.abs(by(b.cs, T) - isl(T)) * 100; });
        let o = '', ly = 18, cx = pad;
        const chips = s === 0 && !br ? [[`Users' needs, week ${Math.round(now)}`, SH]] : boats.map((b) => [`${b.n} · ${b.cs.length} check${b.cs.length > 1 ? 's' : ''}${done ? ` · miss ${b.gap.toFixed(0)}%` : ''}`, b.col]);
        chips.forEach(([t, c], i) => { if (!wide && i) { ly += 32; cx = pad; } o += chip(cx, ly, t, { anchor: 'start', fill: c, size: z }); cx += tw(t, z) + 30; });
        const sy = ly + 22, seaH = wide ? 196 : 190, rx = wide ? 34 : 24, ix = W - pad - rx - (wide ? 28 : 10), lx = ix - rx - 6, hx = pad + (wide ? 60 : 30);
        const X = (t) => hx + 16 + (lx - hx - 16) * t / T, Y = (v) => sy + 18 + v * (seaH - 36);

        /* sea, harbour, island */
        o += R(pad, sy, W - 2 * pad, seaH, BLUE, { r: 14, op: 0.14 });
        const rnd = NX.rng(11);
        for (let i = 0; i < (wide ? 16 : 8); i++) { const x = hx + 30 + rnd() * (lx - hx - 90), y = sy + 16 + rnd() * (seaH - 30); o += `<path d="M${f1(x)},${f1(y)} q6,-5 12,0 t12,0" fill="none" stroke="${BLUE}" stroke-opacity=".35" stroke-width="2"/>`; }
        const y0 = Y(isl(0));
        o += R(pad, sy, wide ? 30 : 16, seaH, KRAFT, { r: 10 }) + R(pad, y0 + 9, hx - pad + 8, 9, KRAFT, { r: 3 });
        if (wide) o += L(pad + 40, sy + seaH - 12, 'harbour', { size: 13, fill: MUTE, anchor: 'start', halo: false });
        for (let t = 0; t <= now + 1e-6; t += 1) o += dot(ix, Y(isl(t)), 3, MUTE, { op: 0.55 });
        const yN = Y(isl(now)), apart = Math.abs(yN - y0) > 46;
        if (apart) o += island(ix, y0, rx, true) + L(ix, yN > y0 && yN - y0 < 70 ? y0 - 18 : y0 + 30, wide ? 'week-0 wish list' : 'wk 0', CM);
        if (s === 0 && !br) { const bw = wide ? 330 : 190, bx = hx + (wide ? 90 : 16), b = NX.bubble(bx, sy + 18, bw, 'The island is what users need. It drifts while you build.', { px: bx + 30, py: sy + (wide ? 92 : 116) }); o += b + NX.crane(bx + 34, sy + (wide ? 128 : 150), { scale: wide ? 1.5 : 1.2 }); }
        o += island(ix, yN, rx) + L(ix, yN + 30, wide ? `needs, week ${Math.round(now)}` : `wk ${Math.round(now)}`, { size: 13 });

        /* boats: wake, sight lines at each check, the boat */
        boats.forEach((b, bi) => {
          const pts = []; for (let t = 0; t <= now + 1e-6; t += 0.25) pts.push(`${f1(X(t))},${f1(Y(by(b.cs, t)))}`);
          b.cs.forEach((c, j) => { if (c <= now) o += ln(X(c), Y(by(b.cs, c)), ix - rx, Y(isl(c)), b.col, 1.5, { dash: '3 5', op: j === b.cs.length - 1 || b.cs[j + 1] > now ? 0.9 : 0.35 }); });
          o += `<polyline points="${pts.join(' ')}" fill="none" stroke="${b.col}" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"${br && bi ? ' stroke-dasharray="9 7"' : ''}/>`;
          b.cs.forEach((c) => { if (c <= now) o += dot(X(c), Y(by(b.cs, c)), 5, b.col, { stroke: SH }); });
          o += boat(X(now), Y(by(b.cs, now)) - 2, b.col, wide ? 1 : 0.85);
          if (done && b.gap > 2) o += ln(lx + 18 + bi * 8, Y(by(b.cs, T)), lx + 18 + bi * 8, yN, RED, 2.5, { dash: '4 4' });
        });
        if (done && br) o += xmark(lx - 34, Y(by([0], T)) - 18, 0.5);

        /* timeline + plans */
        const ty = sy + seaH + 22;
        o += ln(X(0), ty, X(T), ty, LINE, 2);
        for (let t = 0; t <= T; t += 2) { o += ln(X(t), ty - 4, X(t), ty + 4, LINE, 2); if (t % (wide ? 4 : 6) === 0) o += L(X(t), ty + 20, t ? String(t) : wide ? 'week 0' : 'wk 0', { size: 13, fill: MUTE, halo: false }); }
        o += `<path d="M${f1(X(now))},${ty - 5} l-6,-9 h12 z" fill="var(--ink)"/>`;
        let yb = ty + 32;
        if (s >= 1) {
          o += boat(X(0) - (wide ? 30 : 24), yb + 15, BLUE, 0.6);
          [[0, 6, wide ? 'Requirements + design' : 'Plan'], [6, 19, 'Build'], [19, T, 'Test']].forEach(([a, b, n]) => { o += R(X(a) + 1, yb, X(b) - X(a) - 2, 26, BLUE, { r: 5, op: 0.22 }) + L((X(a) + X(b)) / 2, yb + 18, n, { size: 13, halo: false }); });
          o += dot(X(0) + 1, yb + 13, 5, BLUE, { stroke: SH });
          yb += 34;
        }
        if (s >= 2 || br) {
          const pl = every(k);
          o += boat(X(0) - (wide ? 30 : 24), yb + 15, ctx.color, 0.6);
          pl.forEach((c, j) => { const e = Math.min(T, c + k); o += R(X(c) + 1, yb, X(e) - X(c) - 2, 26, ctx.color, { r: 5, op: 0.24 }); if (X(e) - X(c) >= 32) o += L((X(c) + X(e)) / 2, yb + 18, 'S' + (j + 1), { size: 13, halo: false }); o += br && c ? dot(X(c) + 1, yb + 13, 4, SH, { stroke: MUTE }) : dot(X(c) + 1, yb + 13, 5, ctx.color, { stroke: SH }); });
          yb += 34;
        }
        ctx.setH(yb + 6);
        ctx.draw(o);

        const wk = Math.round(now), A = boats.find((b) => b.n === 'Agile'), Wf = boats.find((b) => b.n === 'Waterfall');
        if (s === 0 && !br) ctx.say(drift ? `Week ${wk}: users' needs have drifted ${(Math.abs(isl(now) - isl(0)) * 100).toFixed(0)}% of the map away from the week-0 wish list.` : 'Drift is none: the island stays where it was in week 0.');
        else if (!done) ctx.say(`Week ${wk} of ${T}: sailing.`);
        else if (br) { const n = A.plan.length - 1; ctx.say(`No demos: ${n ? `all ${n} sprint reviews were skipped` : 'there were no reviews to skip'}, so agile also lands on week-0 needs and misses by ${A.gap.toFixed(0)}%.`); }
        else if (!A) ctx.say(`Waterfall checked once, in week 0, so it lands on week-0 needs and misses the island by ${Wf.gap.toFixed(0)}%.`);
        else if (!drift) ctx.say(`No drift: both boats land on target. Waterfall needed 1 check, agile ${A.cs.length}.`);
        else ctx.say(`Waterfall misses by ${Wf.gap.toFixed(0)}%. Agile checked ${A.cs.length} time${A.cs.length > 1 ? 's' : ''}, last in week ${A.cs[A.cs.length - 1]}, and misses by ${A.gap.toFixed(0)}%.`);
      }
      return { render: paint, onStep() { sail(); }, onBreak() { prog = 1; } };
    },
  });

  /* ------------------------------------------------------------------ swe.testing */
  NX.register({
    id: 'swe.testing',
    title: 'How a test pyramid catches bugs early and cheaply',
    hook: 'Tests are sensors along a pipe. Small cheap ones sit on every joint and pinpoint a leak where it starts; one big meter at the tap only says something, somewhere, is wrong.',
    steps: [
      { t: 'A test is an executable claim', x: 'A test runs a piece of code with chosen inputs and checks the answer. This one claims that 10% off a $20 mug gives $18. It runs in milliseconds, so it can run on every save.' },
      { t: 'Unit tests: one part, many edge cases', x: 'Unit tests check one part on its own, with its neighbours replaced by stand-ins called mocks. They are cheap, so you can afford one for every awkward input: 100% off, half a cent, an empty cart.' },
      { t: 'Integration tests: do the parts fit?', x: 'Integration tests run real parts together. Each part can pass alone and still disagree at the seam, such as one sending dollars where the other expects cents. A mock cannot catch that; the real neighbour can.' },
      { t: 'End-to-end: one real journey, slowly', x: 'An end-to-end test drives the whole app like a user, from browser to payment. It catches what nothing else can, but it is slow and only walks the happy path, so keep just a few.' },
      { t: 'Plant a bug, see who catches it', x: 'Pick a bug. The first suite to fail tells you fastest, and the smallest failing test tells you where. Passing tests only show these claims hold; they can never prove no bug is left.' },
    ],
    brk: { label: 'delete the unit tests', x: 'With only broad tests left, the suite stays green: one happy-path journey never tries 100% off. Every part is still exercised, so coverage looks complete, yet the bug ships and a customer finds it.' },
    mount(ctx) {
      const P = ['Discount', 'Tax', 'Cart', 'Payment', 'Gateway'];
      const TS = [
        { k: 0, n: '10% off', at: [0], c: 'h' }, { k: 0, n: '100% off', at: [0], c: 'f' },
        { k: 0, n: '8% tax', at: [1], c: 'h' }, { k: 0, n: 'half-cent', at: [1], c: 'r' },
        { k: 0, n: 'cart total', at: [2], c: 'h' }, { k: 0, n: 'empty cart', at: [2], c: 'e' },
        { k: 0, n: 'pay (mock)', at: [3], c: 'h' },
        { k: 1, n: 'cart + discount + tax', at: [0, 1, 2], c: 'he' },
        { k: 1, n: 'payment + gateway sandbox', at: [3, 4], c: 'h' },
        { k: 2, n: 'end-to-end: buy 2 mugs in a browser', at: [0, 1, 2, 3, 4], c: 'h' },
      ];
      const BUGS = [
        { n: '100% off', at: [0], c: 'f', say: 'My free mug says -$2.00.' },
        { n: 'half-cent tax', at: [1], c: 'r', say: 'Some receipts are a cent short.' },
        { n: 'empty cart', at: [2], c: 'e', say: 'Checkout crashed on an empty cart.' },
        { n: 'dollars vs cents', at: [3, 4], c: 'hfre', say: 'I was charged $0.18, not $18.' },
      ];
      const KIND = [{ n: 'Unit', each: 0.005, e: '~5 ms each', c: ctx.color }, { n: 'Integration', each: 1, e: '~1 s each', c: BLUE }, { n: 'End-to-end', each: 30, e: '~30 s each', c: PURP }];
      let bug = 0;
      const btns = BUGS.map((b, i) => ctx.button('Bug: ' + b.n, () => { bug = i; btns.forEach((x, j) => press(x, j === i)); if (ctx.step < 4) ctx.go(4); else ctx.redraw(); }, { pressed: i === 0 }));
      const hits = (t, b) => b.at.every((p) => t.at.includes(p)) && [...t.c].some((c) => b.c.includes(c));
      const fmtT = (v) => (v < 1 ? Math.round(v * 1000) + ' ms' : (v < 10 ? v.toFixed(1) : Math.round(v)) + ' s');

      function paint() {
        const W = ctx.w, s = ctx.step, br = ctx.broken, wide = W >= NX.WIDE, pad = wide ? 24 : 12;
        const act = TS.filter((t, i) => (br ? t.k > 0 : s === 0 ? i === 0 : t.k <= s - 1));
        const B = s >= 4 || br ? BUGS[bug] : null, fails = (t) => !!B && hits(t, B);
        const counts = [0, 1, 2].map((k) => act.filter((t) => t.k === k).length);
        let clock = 0, caught = null;
        [0, 1, 2].forEach((k) => { clock += counts[k] * KIND[k].each; if (!caught && act.some((t) => t.k === k && fails(t))) caught = { k, at: clock }; });
        const failing = act.filter(fails).sort((a, b) => a.at.length - b.at.length), cov = new Set(act.flatMap((t) => t.at)).size;
        let o = '';

        /* the pyramid */
        const pyB = wide ? 170 : 120, th = wide ? 48 : 40, pBot = wide ? 196 : 14 + 3 * th, pcx = pad + pyB / 2, wAt = (h) => pyB * (1 - h / (3 * th));
        for (let k = 0; k < 3; k++) {
          const yb = pBot - k * th, yt = yb - th + 4, wb = wAt(k * th), wt = wAt((k + 1) * th - 4), on = counts[k] > 0;
          o += `<polygon points="${f1(pcx - wb / 2)},${yb} ${f1(pcx + wb / 2)},${yb} ${f1(pcx + wt / 2)},${yt} ${f1(pcx - wt / 2)},${yt}" fill="${on ? KIND[k].c : TINT}" stroke="var(--line)" stroke-width="1.5"${on ? '' : ' stroke-dasharray="4 4"'}/>`;
          const lx = pad + pyB + 14;
          const first = caught && caught.k === k;
          o += Ls(lx, yb - th / 2 - 1, `${KIND[k].n} · ${counts[k]}`, { size: 14, fill: on ? INK : MUTE }) + Ls(lx, yb - th / 2 + 16, first ? `fails first: ${fmtT(caught.at)}` : KIND[k].e, { size: 13, fill: first ? RED : MUTE });
        }
        if (wide) o += Ls(pad, 26, `Suite: about ${fmtT(clock)}`, { size: 14 });

        /* the pipe: parts, unit sensors above, broad brackets below */
        const tag = (x, y, w, t) => {
          if (br && t.k === 0) return R(x, y, w, 24, 'none', { r: 6, stroke: MUTE, sw: 1.5, dash: '4 4' }) + L(x + w / 2, y + 17, 'deleted', { size: 13, fill: MUTE, halo: false });
          const f = fails(t);
          return NX.sheet(x, y, w, 24, { fill: f ? NX.mix('#c8202f', '#ffffff', 0.8) : SH, stroke: f ? RED : LINE, r: 6 }) + dot(x + 11, y + 12, 5, f ? RED : GOOD) + Lt(x + 22, y + 17, t.n, { size: 13, fill: f ? '#2b2420' : INK });
        };
        const shown = br ? TS : act, units = (p) => shown.filter((t) => t.k === 0 && t.at[0] === p);
        const part = (x, y, w, h, i) => { const bad = B && B.at.includes(i); return NX.box(x, y, w, h, P[i], { size: 14, fill: SH, stroke: bad ? RED : LINE }) + (bad ? xmark(x + w - 6, y + 4, 0.35) : ''); };
        const person = (x, y) => `<circle cx="${x}" cy="${y - 14}" r="9" fill="var(--ink)"/><path d="M${x - 14},${y + 16} q0,-20 14,-20 q14,0 14,20 z" fill="var(--ink)"/>`;
        const bubble = (x, y, w, text, tipX) => { const ls = NX.wrap(text, Math.floor((w - 20) / 7.6)), h = ls.length * 18 + 14; return NX.sheet(x, y, w, h, { fill: SH, stroke: RED, r: 10 }) + (tipX < x ? `<path d="M${f1(x + 1)},${f1(y + h / 2 - 8)} l-12,8 l12,8 z" fill="var(--red)"/>` : `<path d="M${f1(tipX - 8)},${f1(y + h - 1)} l8,12 l8,-12 z" fill="var(--red)"/>`) + ls.map((l, i) => Lt(x + 10, y + 22 + i * 18, l, { size: 13 })).join(''); };
        const ships = B && !caught;
        let H;
        if (wide) {
          const px0 = pad + 350, px1 = W - pad - 70, cw = (px1 - px0) / 5, py = 100, cx = (i) => px0 + cw * i + cw / 2;
          o += ln(px0 - 8, py + 22, W - pad - 40, py + 22, KRAFT, 12);
          P.forEach((_, i) => { o += part(px0 + cw * i + 8, py, cw - 16, 44, i); if (units(i).length) o += ln(cx(i), py - 10, cx(i), py, LINE, 2); units(i).forEach((t, r) => { o += tag(px0 + cw * i + 4, py - 34 - r * 30, cw - 8, t); }); });
          o += person(W - pad - 28, py + 22) + L(W - pad - 28, py + 58, 'customer', CM);
          if (s === 0 && !br) {
            o += panel(px0, py + 70, 400, 66, '') + mono(px0 + 14, py + 96, 'expect(discount(20, 0.10)).toBe(18)', { size: 14 }) + Lt(px0 + 14, py + 122, 'input $20 and 10% off; expected 18, got 18', { size: 13, fill: GOOD });
            o += ln(cx(0), py + 44, cx(0), py + 70, LINE, 2, { dash: '3 4' });
          }
          shown.filter((t) => t.k > 0 && (br || t.k <= s - 1)).forEach((t) => {
            const a = Math.min(...t.at), b = Math.max(...t.at), y = t.k === 1 ? py + 74 : py + 122, x1 = px0 + cw * a + 10, x2 = px0 + cw * (b + 1) - 10, f = fails(t), c = f ? RED : KIND[t.k].c;
            o += `<path d="M${f1(x1)},${y - 10} v10 h${f1(x2 - x1)} v-10" fill="none" stroke="${c}" stroke-width="3" stroke-linejoin="round"/>` + L((x1 + x2) / 2, y + 20, t.n, { size: 13, fill: f ? RED : INK });
          });
          if (ships) o += bubble(W - pad - 200, 8, 196, B.say, W - pad - 28) + NX.arrow(cx(B.at[0]) + 20, py + 56, W - pad - 50, py + 44, { color: RED, dash: '5 5', curve: 18 });
          H = Math.max(pBot + 20, py + 158);
        } else {
          const y0 = pBot + 32, rh = 60, bx = pad, bw = 100, tx = pad + 112, tW = 168, cy = (i) => y0 + i * rh + 28;
          o += ln(bx + bw / 2, y0 - 6, bx + bw / 2, y0 + 5 * rh + 12, KRAFT, 10);
          P.forEach((_, i) => { o += part(bx, y0 + i * rh + 8, bw, 40, i); units(i).forEach((t, r) => { o += tag(tx, y0 + i * rh + 3 + r * 28, tW, t); }); if (units(i).length) o += ln(bx + bw, cy(i), tx, cy(i), LINE, 2); });
          const bars = shown.filter((t) => t.k > 0 && (br || t.k <= s - 1));
          if (bars.length) o += L(W - pad - 46, y0 - 8, 'int', CM) + (bars.some((t) => t.k === 2) ? L(W - pad - 14, y0 - 8, 'e2e', CM) : '');
          bars.forEach((t) => { const a = Math.min(...t.at), b = Math.max(...t.at), x = t.k === 1 ? W - pad - 46 : W - pad - 14, f = fails(t), c = f ? RED : KIND[t.k].c; o += `<path d="M${x - 8},${y0 + a * rh + 10} h8 V${y0 + (b + 1) * rh - 10} h-8" fill="none" stroke="${c}" stroke-width="3.5" stroke-linejoin="round"/>`; });
          const uy = y0 + 5 * rh + 40;
          o += person(bx + bw / 2, uy) + L(bx + bw / 2, uy + 36, 'customer', CM);
          H = uy + 46;
          if (ships) o += bubble(pad + 104, uy - 34, W - 2 * pad - 104, B.say, 0);
          if (s === 0 && !br) { o += panel(pad, H, W - 2 * pad, 62, '') + mono(pad + 10, H + 25, 'expect(discount(20, 0.10)).toBe(18)') + Lt(pad + 10, H + 48, 'expected 18, got 18: pass', { size: 13, fill: GOOD }); H += 72; }
        }
        ctx.setH(H);
        ctx.draw(o);
        if (B) {
          const f = failing[0];
          ctx.say(f ? `Bug "${B.n}": caught by the ${KIND[f.k].n.toLowerCase()} test "${f.n}" after about ${fmtT(caught.at)}, pointing at ${f.at.length === 1 ? 'one part' : f.at.length + ' parts'}.`
            : `Bug "${B.n}": all ${act.length} tests pass and they exercise ${cov} of 5 parts, yet the bug ships. A customer reports it.`);
        } else if (s === 0) ctx.say('discount(20, 0.10) returned 18, as claimed: 1 test passed in about 5 ms.');
        else if (s === 1) ctx.say(`${counts[0]} unit tests over 4 parts take about ${fmtT(clock)} in all: cheap enough to run on every save.`);
        else if (s === 2) ctx.say(`${counts[0]} unit and ${counts[1]} integration tests: about ${fmtT(clock)}. Only the sandbox test talks to the real gateway.`);
        else ctx.say(`${act.length} tests take about ${fmtT(clock)}; the one browser journey alone takes ${fmtT(30)}.`);
      }
      return { render: paint };
    },
  });

  /* ------------------------------------------------------------------ swe.vcs */
  NX.register({
    id: 'swe.vcs',
    title: 'How Git branches, merges and rebases',
    hook: 'Commits are paper beads, each tied by string to its parent. A branch is only a clothes-peg label clipped to one bead, and it slides forward each time you commit.',
    steps: [
      { t: 'A commit is a snapshot plus a parent', x: 'Each commit records the whole project as it was, plus a link to the commit before it. Unchanged files point at the same stored copy, so a snapshot costs little. The id is a hash of all of that.' },
      { t: 'A branch is a movable label', x: 'Making a branch writes one tiny file holding a commit id; no project files are copied. Commit on feature and only that label slides forward.' },
      { t: 'Work diverges', x: 'Meanwhile a teammate commits on main. Both lines share a common ancestor, C, and now hold different changes.' },
      { t: 'Review, then merge', x: 'A pull request asks teammates to review the change before main moves. Merging adds one bead with two parents, so history shows exactly what happened, side branch and all.' },
      { t: 'Or rebase: replay the beads', x: 'Rebase copies your commits onto the new tip of main, one by one. The copies get new ids because their parent changed, and the originals are left with no label. History reads as one straight line.' },
    ],
    brk: { label: 'force-push a rebased shared branch', x: 'A teammate had already pushed commit T to the shared feature branch. Your rebased copy never had T, but a force-push moves the shared label to your beads anyway. T is now on no branch: their work has dropped off the string.' },
    mount(ctx) {
      let nf = 0, nm = 0;
      const hx = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0).toString(16).padStart(8, '0').slice(0, 4); };
      ctx.button('Commit on feature', () => { nf = Math.min(2, nf + 1); if (ctx.step < 1) ctx.go(1); else ctx.redraw(); });
      ctx.button('Commit on main', () => { nm = Math.min(2, nm + 1); if (ctx.step < 2) ctx.go(2); else ctx.redraw(); });
      ctx.button('Reset', () => { nf = nm = 0; ctx.redraw(); });
      function graph() {
        const br = ctx.broken, e = br ? 4 : ctx.step, C = {}, list = [], lab = {};
        const add = (n, msg, par, lane, col, x = {}) => { C[n] = { n, msg, par, lane, col, id: hx(msg + ':' + par.map((p) => C[p].id).join(',')), ...x }; list.push(C[n]); return n; };
        add('A', 'init', [], 0, 0); add('B', 'add styles', ['A'], 0, 1); add('C', 'checkout page', ['B'], 0, 2);
        lab.main = 'C';
        let feat = [], mainNew = [];
        if (e >= 1) { let p = 'C'; feat = ['D', 'E', 'J', 'K'].slice(0, 2 + nf); feat.forEach((n, i) => { p = add(n, 'feature ' + n, [p], 1, 3 + i); }); lab.feature = p; }
        if (e >= 2) { let p = 'C'; mainNew = ['F', 'G', 'H'].slice(0, 1 + nm); mainNew.forEach((n, i) => { p = add(n, 'fix ' + n, [p], 0, 3 + i); }); lab.main = p; }
        if (br) { add('T', 'teammate T', [lab.feature], 1, 3 + feat.length, { mate: 1 }); lab.origin = 'T'; }
        const tipM = lab.main, tipF = lab.feature;
        if (e === 3) { add('M', 'merge', [lab.main, lab.feature], 0, Math.max(...list.map((c) => c.col)) + 1, { merge: 1 }); lab.main = 'M'; }
        if (e === 4) {
          let p = lab.main; const base = C[lab.main].col;
          feat.forEach((n, i) => { C[n].lane = 2; C[n].ghost = 1; p = add(n + "'", 'feature ' + n, [p], 1, base + 1 + i, { from: n }); });
          lab.feature = p;
          if (br) { C.T.lane = 2; C.T.ghost = C.T.lost = 1; lab.origin = p; }
        }
        return { C, list, lab, e, feat, mainNew, tipM, tipF };
      }
      const blob = (s) => hx('blob ' + s);

      function paint() {
        const W = ctx.w, wide = W >= NX.WIDE, pad = wide ? 24 : 12, br = ctx.broken, G = graph(), { C, list, lab, e } = G;
        const cols = Math.max(...list.map((c) => c.col)) + 1, lanes = list.some((c) => c.lane === 2) ? 3 : list.some((c) => c.lane === 1) ? 2 : 1;
        const cardW = wide ? 360 : W - 2 * pad;
        let pos, o = '';
        if (wide) { const gx0 = pad + 34, gx1 = W - pad - cardW - 50, sp = Math.min(e === 0 ? 170 : 86, (gx1 - gx0) / Math.max(1, cols - 1)); pos = (c) => [gx0 + c.col * sp, 66 + c.lane * 92]; }
        else { const lx = [44, 150, 262]; pos = (c) => [lx[c.lane], 32 + c.col * 44]; }
        /* strings */
        list.forEach((c) => c.par.forEach((pn) => { const p = C[pn], [x1, y1] = pos(p), [x2, y2] = pos(c), d = c.ghost || p.ghost && !c.ghost ? ' stroke-dasharray="5 5"' : '';
          const path = wide ? `M${f1(x1)},${f1(y1)} C${f1((x1 + x2) / 2)},${f1(y1)} ${f1((x1 + x2) / 2)},${f1(y2)} ${f1(x2)},${f1(y2)}` : `M${f1(x1)},${f1(y1)} C${f1(x1)},${f1((y1 + y2) / 2)} ${f1(x2)},${f1((y1 + y2) / 2)} ${f1(x2)},${f1(y2)}`;
          o += `<path d="${path}" fill="none" stroke="${c.lost ? RED : 'var(--thread,#6b5a4c)'}" stroke-width="2.5"${d}${c.ghost ? ' opacity=".55"' : ''}/>`; }));
        /* beads */
        list.forEach((c) => {
          const [x, y] = pos(c), fill = c.mate ? TEAL : c.merge ? GOLD : c.lane === 0 ? BLUE : ctx.color;
          if (c.ghost) o += dot(x, y, 17, SH, { stroke: c.lost ? RED : MUTE, sw: 2 }) + L(x, y + 5, c.n, { size: 14, fill: MUTE, halo: false }) + (c.lost ? xmark(x + 15, y - 15, 0.4) : '');
          else o += NX.token(x, y, c.n, { r: 17, fill, size: 14 });
          if (wide) o += mono(x, c.lane === 0 ? y + 34 : y - 25, c.id, { anchor: 'middle', fill: MUTE });
        });
        /* labels (pegs) */
        const at = {}; Object.entries(lab).forEach(([k, v]) => { (at[v] = at[v] || []).push(k === 'origin' ? (wide ? 'origin/feature' : 'origin') : k); });
        Object.entries(at).forEach(([n, names]) => {
          const c = C[n], [x, y] = pos(c), t = names.join(' · '), w = tw(t, 13) + 18;
          if (wide) { const gx1 = W - pad - cardW - 30, x0 = Math.min(x - w / 2, gx1 - w); o += chip(x0, c.lane === 0 ? y - 34 : y + 37, t, { anchor: 'start', fill: KRAFT }); }
          else if (c.lane === 0) o += chip(x + 23, y, t, { anchor: 'start', fill: KRAFT });
          else o += chip(NX.clamp(x, pad + w / 2, W - pad - w / 2), y + 33, t, { fill: KRAFT });
        });
        if (lanes === 3) { const g = list.filter((c) => c.ghost), last = g[g.length - 1], [x, y] = pos(last); o += wide ? Ls(x + 26, y + 5, 'on no branch', { size: 13, fill: MUTE }) : L(x, y + 32, 'no branch', CM); }
        const gH = wide ? 66 + (lanes - 1) * 92 + 54 : 32 + (cols - 1) * 44 + (lanes > 1 ? 52 : 26);

        /* the card: what Git actually stores */
        const id = (n) => C[n].id, fe = G.feat, last = lab.feature;
        let title, lines;
        if (br) { title = 'git push --force'; lines = [`origin/feature: T ${id('T')}`, `    moved to ${last} ${id(last)}`, 'T is on no branch: lost', 'safer: --force-with-lease', 'refuses if origin moved']; }
        else if (e === 0) { title = 'snapshots, not diffs'; lines = ['', '', '', '', '', '']; }
        else if (e === 1) { title = 'branches are labels'; lines = [`main     -> ${id(lab.main)}`, `feature  -> ${id(last)}`, 'each is a 41-byte file:', '40-char id + newline.', 'No project files copied.']; }
        else if (e === 2) { title = 'diverged at C'; lines = [`common ancestor C ${id('C')}`, `main     +${G.mainNew.length} commit${G.mainNew.length > 1 ? 's' : ''}`, `feature  +${fe.length} commits`]; }
        else if (e === 3) { title = 'pull request: feature -> main'; lines = ['review: approved', 'checks: passed', `merge M  ${id('M')}`, `parents  ${G.tipM} + ${G.tipF}`]; }
        else { title = `rebased onto ${G.tipM}`; lines = fe.map((n) => `${n} ${id(n)}  ->  ${n}' ${id(n + "'")}`).concat(['new parent, so new ids']); }
        const cx0 = wide ? W - pad - cardW : pad, cy0 = wide ? 16 : gH + 8, cH = 46 + lines.length * 21;
        o += panel(cx0, cy0, cardW, cH, '', { stroke: br ? RED : LINE }) + mono(cx0 + 14, cy0 + 26, title, { size: 14, weight: 700, fill: br ? RED : INK });
        lines.forEach((t, i) => { o += mono(cx0 + 14, cy0 + 50 + i * 21, t, { fill: e === 0 && !br ? MUTE : INK }); });
        if (e === 0 && !br) {
          const FILES = ['app.js', 'style.css', 'README'], SNAP = { A: ['app1', '', 'rd'], B: ['app1', 'css1', 'rd'], C: ['app3', 'css1', 'rd'] }, BC = { app1: TEAL, app3: ctx.color, css1: GOLD, rd: PURP }, cw = (cardW - 70) / 3;
          o += mono(cx0 + 14, cy0 + 166, 'same id = one stored copy', { fill: MUTE });
          FILES.forEach((f, j) => { o += L(cx0 + 60 + cw * j + cw / 2, cy0 + 50, f, { size: 13, fill: MUTE, halo: false }); });
          ['A', 'B', 'C'].forEach((n, i) => { const yy = cy0 + 74 + i * 28; o += L(cx0 + 20, yy + 4, n, { size: 14, halo: false }); SNAP[n].forEach((b, j) => { o += b ? chip(cx0 + 60 + cw * j + cw / 2, yy, blob(b), { fill: BC[b], size: 13 }) : L(cx0 + 60 + cw * j + cw / 2, yy + 4, '-', { size: 13, fill: MUTE, halo: false }); }); });
        }
        ctx.setH(wide ? Math.max(gH, cy0 + cH + 14) : cy0 + cH + 14);
        ctx.draw(o);

        if (br) ctx.say(`Force-push moved origin/feature from T (${id('T')}) to ${last} (${id(last)}). T is on no branch now, so the teammate's work is gone from the shared repo.`);
        else if (e === 0) ctx.say(`Commit C is ${id('C')}: a hash of its snapshot and its parent B (${id('B')}).`);
        else if (e === 1) ctx.say(`feature points at ${last} (${id(last)}), ${fe.length} commits ahead of main. Making it copied no files.`);
        else if (e === 2) ctx.say(`main and feature split at C: ${G.mainNew.length} new on main, ${fe.length} on feature.`);
        else if (e === 3) ctx.say(`Merge commit M (${id('M')}) has two parents, ${G.tipM} and ${G.tipF}; main now points at M.`);
        else ctx.say(`${fe.length} commits replayed onto ${G.tipM} with new ids; the originals ${fe.join(', ')} are on no branch.`);
      }
      return { render: paint };
    },
  });

  /* ------------------------------------------------------------------ swe.web */
  NX.register({
    id: 'swe.web',
    title: 'How a browser turns HTML, CSS and JS into a live page',
    hook: 'The browser is a paper theatre: HTML is the script that becomes a cast tree, CSS is the costume desk where the most specific note wins, and JavaScript is one stage manager calling one cue at a time.',
    steps: [
      { t: 'HTML becomes a tree', x: 'The parser reads the HTML text and builds the DOM: one node per element, nested the way the tags nest. Styles and scripts work on this tree, not on the text.' },
      { t: 'JavaScript edits the tree, not the file', x: 'Press Add item: a script appends a new li node and the page updates at once. The HTML file on the server never changes; the DOM is a live object model built from it.' },
      { t: 'CSS: the most specific selector wins', x: 'Four rules colour the Buy button. The browser scores each selector by counting ids, then classes, then element names, and the highest score wins; source order only breaks a tie. Remove the winner to see who takes over.' },
      { t: 'One call stack runs your script', x: 'JavaScript (no relation to Java beyond the name) runs one thing at a time on a single call stack. setTimeout and promises do not run their callbacks now; they leave them in queues for later.' },
      { t: 'Microtasks jump the queue', x: 'When the stack empties, the browser runs every waiting microtask, such as promise callbacks, before it takes the next task. So C prints before B, even though the timer asked for 0 ms.' },
      { t: 'Paint happens between tasks', x: 'After each task and its microtasks, the browser can paint a frame. A click is just another task: its handler waits its turn in the queue.' },
    ],
    brk: { label: 'run a 3-second loop', x: 'A long synchronous loop holds the call stack for 3000 ms. Nothing else can run: no timers, no click handlers and no painting, so the page looks frozen while clicks pile up in the task queue.' },
    mount(ctx) {
      const EXTRA = ['Pen', 'Cap', 'Lamp'], GREY = '#8a8f98';
      let items = 0, off = 0, tick = 0, clickAt = [], busyClicks = 0;
      const spec = (sel) => { const r = [0, 0, 0]; sel.split(/\s+/).forEach((p) => { r[0] += (p.match(/#/g) || []).length; r[1] += (p.match(/\./g) || []).length; if (/^[a-z]/i.test(p)) r[2]++; }); return r; };
      const RULES = [['#buy', ctx.color, 'pink'], ['body .cta', TEAL, 'teal'], ['.cta', BLUE, 'blue'], ['button', GREY, 'grey']].map(([sel, col, name]) => ({ sel, col, name, sp: spec(sel) }));
      const winner = () => { let w = -1; RULES.forEach((r, i) => { if (off & (1 << i)) return; if (w < 0) { w = i; return; } const a = r.sp, b = RULES[w].sp, d = a[0] - b[0] || a[1] - b[1] || a[2] - b[2]; if (d > 0 || (d === 0 && i > w)) w = i; }); return w; };
      const PROG = [["log('A');", 'log', 'A'], ["setTimeout(() => log('B'), 0);", 'task', 'B'], ["Promise.resolve().then(() => log('C'));", 'micro', 'C'], ["log('D');", 'log', 'D']];
      function sim() {
        const F = [], st = { stack: ['script'], mic: [], tsk: [], out: [], paint: 0 };
        const snap = (line, note) => { clickAt.forEach((a) => { if (a === F.length) st.tsk.push('click'); }); F.push({ stack: st.stack.slice(), mic: st.mic.slice(), tsk: st.tsk.slice(), out: st.out.slice(), paint: st.paint, line, note }); };
        snap(-1, 'The script is pushed onto the call stack.');
        PROG.forEach(([, op, v], i) => { if (op === 'log') st.out.push(v); else if (op === 'task') st.tsk.push(v); else st.mic.push(v); snap(i, op === 'log' ? `log('${v}') runs right now and prints ${v}.` : op === 'task' ? 'The 0 ms timer is due at once, so its callback joins the task queue.' : 'The promise is already resolved, so its callback joins the microtask queue.'); });
        st.stack = []; snap(-1, 'The script has finished: the call stack is empty.');
        const drain = () => { while (st.mic.length) { const m = st.mic.shift(); st.stack = ['then callback']; st.out.push(m); snap(-1, `Microtasks first: the promise callback prints ${m}.`); st.stack = []; } };
        drain(); st.paint++; snap(-1, 'Stack and microtasks are empty: the browser paints a frame.');
        while (st.tsk.length) { const t = st.tsk.shift(), c = t === 'click'; st.stack = [c ? 'click handler' : 'timer callback']; st.out.push(c ? 'buy!' : t); snap(-1, c ? 'The click is just a task: its handler runs now and prints buy!' : `Next task: the timer callback prints ${t}, after C despite its 0 ms.`); st.stack = []; drain(); st.paint++; snap(-1, 'Task done: the browser paints another frame.'); }
        return F;
      }
      const bAdd = ctx.button('Add item with JS', () => { items = Math.min(3, items + 1); if (ctx.step !== 1) ctx.go(1); else ctx.redraw(); });
      const bRule = ctx.button('Remove the winning rule', () => { const w = winner(); if (w >= 0) off |= 1 << w; else off = 0; bRule.textContent = winner() < 0 ? 'Restore all rules' : 'Remove the winning rule'; ctx.redraw(); });
      const bStep = ctx.button('Step the loop', () => { tick++; ctx.redraw(); }, { primary: true });
      const bClick = ctx.button('Click Buy', () => { if (ctx.broken) busyClicks++; else clickAt.push(tick); ctx.redraw(); });
      ctx.button('Reset', () => { items = 0; off = 0; tick = 0; clickAt = []; busyClicks = 0; bRule.textContent = 'Remove the winning rule'; ctx.redraw(); });
      const vis = () => { const s = ctx.step, br = ctx.broken; show(bAdd, s <= 1 && !br); show(bRule, s === 2 && !br); show(bStep, s >= 3 && !br); show(bClick, s >= 5 || br); };

      function paint() {
        vis();
        const W = ctx.w, s = ctx.step, br = ctx.broken, wide = W >= NX.WIDE, pad = wide ? 24 : 12, win = winner(), btnCol = win >= 0 ? RULES[win].col : '#dcdcdc';
        const F = sim(), fr = br ? { stack: ['script', 'while loop: 3000 ms'], mic: [], tsk: Array(3 + busyClicks).fill('click'), out: ['A'], paint: 0, line: 1 } : F[NX.clamp(tick, 0, F.length - 1)];
        const loop = s >= 3 || br;
        let o = '';
        const HTML = wide ? ['<body>', '  <h1>Shop</h1>', '  <ul>', '    <li>Mug</li>', '  </ul>', '  <button id="buy" class="cta">Buy</button>', '</body>']
          : ['<body>', '  <h1>Shop</h1>', '  <ul>', '    <li>Mug</li>', '  </ul>', '  <button id="buy" class="cta">', '    Buy</button>', '</body>'];
        const src = (x, y, w, h) => {
          let q = '';
          if (loop) {
            const code = br ? [PROG[0][0], 'while (Date.now() - t0 < 3000) {}', ...PROG.slice(1).map((p) => p[0])] : PROG.map((p) => p[0]);
            q += panel(x, y, w, h, 'app.js');
            code.forEach((c, i) => { const yy = y + 50 + i * 21; if (i === fr.line) q += R(x + 6, yy - 15, w - 12, 21, br ? NX.mix('#c8202f', '#ffffff', 0.75) : NX.mix(ctx.color, '#ffffff', 0.6), { r: 4 }); q += mono(x + 12, yy, c, { fill: i === fr.line ? '#2b2420' : INK }); });
          } else if (s === 2) {
            q += panel(x, y, w, h, 'style.css');
            RULES.forEach((r, i) => { const yy = y + 54 + i * 32, dis = off & (1 << i), wn = i === win; if (wn) q += R(x + 6, yy - 19, w - 12, 28, r.col, { r: 6, op: 0.3 }); q += mono(x + 12, yy, `${r.sel.padEnd(9)} { background: ${r.name} }`, { fill: dis ? MUTE : INK }); if (dis) q += ln(x + 10, yy - 4, x + 12 + 30 * 7.8, yy - 4, RED, 2); q += chip(x + w - 10, yy - 4, `(${r.sp.join(',')})`, { anchor: 'end', fill: wn ? r.col : SH }); });
            q += L(x + 12, y + h - 12, 'score = (ids, classes, elements)', SM);
          } else { q += panel(x, y, w, h, 'index.html'); HTML.forEach((c, i) => { q += mono(x + 12, y + 50 + i * 20, c); }); if (s === 1) q += L(x + w - 12, y + 22, 'file unchanged', { anchor: 'end', size: 13, fill: GOOD, halo: false }); }
          return q;
        };
        const dom = (x, y, w) => {
          let q = panel(x, y, w, 236, 'DOM tree');
          const node = (cx, cy, t, o2 = {}) => NX.box(cx - (o2.w || 54) / 2, cy - 13, o2.w || 54, 26, t, { size: 13, fill: o2.fill || SH, stroke: o2.stroke || LINE, shadow: false });
          const bx = x + w / 2, by = y + 56, ky = y + 120, ly2 = y + 184, kx = [x + w * 0.18, x + w / 2, x + w * 0.82];
          kx.forEach((k) => { q += ln(bx, by + 13, k, ky - 13, 'var(--thread,#6b5a4c)', 2); });
          const li = ['Mug', ...EXTRA.slice(0, items)], gap = Math.min(64, (w - 40) / Math.max(1, li.length)), lx0 = kx[1] - ((li.length - 1) * gap) / 2;
          li.forEach((t, i) => { const lx = lx0 + i * gap, nw = i > 0; q += ln(kx[1], ky + 13, lx, ly2 - 13, 'var(--thread,#6b5a4c)', 2) + node(lx, ly2, 'li', { w: 40, fill: nw ? ctx.color : SH }) + L(lx, ly2 + 32, t, { size: 13, fill: MUTE, halo: false }); });
          q += node(bx, by, 'body') + node(kx[0], ky, 'h1') + node(kx[1], ky, 'ul') + node(kx[2], ky, 'button', { w: 70, fill: s === 2 ? btnCol : SH, stroke: s === 2 ? INK : LINE });
          if (items && s === 1) q += L(x + w - 12, y + 22, `+${items} by JS`, { anchor: 'end', size: 13, fill: INK, halo: false });
          return q;
        };
        const page = (x, y, w, h) => {
          let q = NX.sheet(x, y, w, h, { fill: SH, stroke: LINE, r: 10 }) + R(x + 2, y + 2, w - 4, 28, TINT, { r: 8 });
          [0, 1, 2].forEach((i) => { q += dot(x + 16 + i * 14, y + 16, 4.5, ['#e0505c', GOLD, '#5f9d5f'][i]); });
          q += chip(x + 70, y + 16, 'shop.example', { anchor: 'start', size: 13 });
          q += Lt(x + 16, y + 60, 'Shop', { size: 22, font: 'd' });
          ['Mug', ...EXTRA.slice(0, items)].forEach((t, i) => { q += dot(x + 22, y + 78 + i * 20, 3, INK) + Lt(x + 32, y + 83 + i * 20, t, { size: 14 }); });
          const byy = y + 78 + 4 * 20;
          q += NX.box(x + 16, byy, 92, 32, 'Buy', { size: 14, fill: btnCol }) + (br ? Lt(x + 120, byy + 21, 'clicked, no response', { size: 13, fill: RED }) : '');
          return q;
        };
        const queues = (x, y, w, small) => {
          let q = '', yy = y;
          const box = (title, hh, inner) => { const r = L(x, yy + 14, title, SM) + R(x, yy + 22, w, hh, TINT, { r: 8, stroke: LINE, sw: 1.5 }) + inner(yy + 22); yy += hh + 34; return r; };
          const toks = (arr, y0, col) => { let t = '', cx = x + 12; const max = Math.floor((w - 60) / 62); arr.slice(0, max).forEach((v) => { const lab = v === 'click' ? 'click' : v; t += chip(cx, y0 + 21, lab, { anchor: 'start', fill: v === 'click' ? GOLD : col }); cx += tw(lab, 13) + 26; }); if (arr.length > max) t += Lt(cx + 4, y0 + 26, `+${arr.length - max}`, { size: 14, fill: RED }); return t; };
          q += box('Call stack', small ? 72 : 76, (y0) => fr.stack.map((f, i) => NX.box(x + 10, y0 + (small ? 72 : 76) - 32 - i * 32, w - 20, 26, f, { size: 13, fill: f.startsWith('while') ? '#c8202f' : i ? ctx.color : SH, stroke: LINE, shadow: false })).join('') || L(x + w / 2, y0 + 42, 'empty', { size: 13, fill: MUTE, halo: false }));
          q += box('Microtasks: all of them run first', 42, (y0) => toks(fr.mic, y0, TEAL));
          q += box('Tasks: one per turn', 42, (y0) => toks(fr.tsk, y0, BLUE));
          return { q, h: yy - y };
        };
        const render = (x, y, w) => {
          let q = L(x, y + 14, 'Rendering', SM) + R(x, y + 22, w, 42, br ? NX.mix('#c8202f', '#ffffff', 0.8) : TINT, { r: 8, stroke: br ? RED : LINE, sw: 1.5 });
          q += br ? Lt(x + 12, y + 48, 'no frame for 3000 ms', { size: 14, fill: '#2b2420' }) : Lt(x + 12, y + 48, `frames painted: ${fr.paint}`, { size: 14 });
          return q;
        };
        const consoleRow = (x, y, w) => { let q = L(x, y + 14, 'Console', SM) + R(x, y + 22, w, 42, SH, { r: 8, stroke: LINE, sw: 1.5 }); let cx = x + 10; fr.out.slice(-6).forEach((t) => { q += chip(cx, y + 43, t, { anchor: 'start', fill: t === 'buy!' ? GOLD : SH }); cx += tw(t, 13) + 26; }); return q; };

        let H;
        if (wide) {
          const pw = 300, sw = 370, dw = W - 2 * pad - pw - sw - 32, ph = 236;
          o += src(pad, 16, sw, ph) + dom(pad + sw + 16, 16, dw) + page(W - pad - pw, 16, pw, ph);
          H = 16 + ph + 16;
          if (loop) {
            const y = H + 4, qw = 280, q = queues(pad, y, qw);
            o += q.q;
            o += NX.arrow(pad + qw + 6, y + 153, pad + qw + 6, y + 72, { color: TEAL, curve: 24 }) + NX.arrow(pad + qw + 6, y + 229, pad + qw + 6, y + 86, { color: BLUE, curve: 48, dash: '5 5' });
            const rx = pad + qw + 60, rw = W - pad - rx;
            o += consoleRow(rx, y, rw) + render(rx, y + 84, rw);
            o += NX.bubble(rx, y + 160, Math.min(rw, 520), br ? `Stack busy for 3000 ms: ${3 + busyClicks} clicks waiting, ${Math.round(3000 / (1000 / 60))} frames missed at 60 fps.` : fr.note, { px: rx - 8, py: y + 220 });
            H = y + Math.max(q.h, 236) + 6;
          }
        } else {
          let y = 12;
          if (loop) {
            const ch = br ? 160 : 140; o += src(pad, y, W - 2 * pad, ch); y += ch + 10;
            const q = queues(pad, y, W - 2 * pad, true); o += q.q; y += q.h;
            o += render(pad, y, W - 2 * pad); y += 76; o += consoleRow(pad, y, W - 2 * pad); y += 74;
          } else {
            if (s !== 1) { const sh = s === 2 ? 190 : 222; o += src(pad, y, W - 2 * pad, sh); y += sh + 12; }
            if (s <= 1) { o += dom(pad, y, W - 2 * pad); y += 248; }
            if (s === 1) { o += Lt(pad, y + 6, 'index.html on the server: still 1 li', { size: 13, fill: GOOD }); y += 24; }
            if (s >= 1) { o += page(pad, y, W - 2 * pad, 200); y += 212; }
          }
          H = y;
        }
        ctx.setH(H);
        ctx.draw(o);
        if (br) ctx.say(`The loop holds the stack for 3000 ms: ${3 + busyClicks} clicks are waiting, B has not even been scheduled, and about ${Math.round(3000 / (1000 / 60))} frames are missed at 60 fps.`);
        else if (s === 0) ctx.say(`The parser built ${5 + items} element nodes from ${HTML.length} lines of text. body is the root; li sits inside ul.`);
        else if (s === 1) ctx.say(items ? `The DOM now has ${1 + items} li nodes; index.html still has 1.` : 'One li node so far. Press Add item to change the DOM with JavaScript.');
        else if (s === 2) ctx.say(win >= 0 ? `${RULES[win].sel} wins with score (${RULES[win].sp.join(',')}), so the button is ${RULES[win].name}.` : 'No author rules left: the browser\'s default button style applies.');
        else ctx.say(`Step ${NX.clamp(tick, 0, F.length - 1) + 1} of ${F.length}. Console so far: ${fr.out.join(' ') || 'nothing'}.`);
      }
      return {
        render: paint,
        onStep(i) {
          if (i === 1 && !items) items = 1;
          if (i < 3) return;
          if (i === 5) clickAt = [2]; else clickAt = [];
          const end = i === 3 ? 5 : i === 4 ? 6 : sim().length - 1;
          tick = i === 3 ? 0 : end - 1;
          ctx.tween(i === 3 ? 2400 : 900, (t) => { const v = Math.round(NX.lerp(i === 3 ? 0 : end - 1, end, t)); if (v !== tick) { tick = v; paint(); } });
          tick = ctx.reduced ? end : tick;
        },
      };
    },
  });

  /* ------------------------------------------------------------------ swe.api */
  NX.register({
    id: 'swe.api',
    title: 'How REST APIs name things and stay safe to retry',
    hook: 'An API is a filing office: every resource is a paper folder with its address on the tab, the HTTP verb says what to do with it, and every reply comes back with a status stamp.',
    steps: [
      { t: 'Resources live at URLs', x: 'REST names things, not actions. The collection of orders lives at /orders and each order at its own URL. What travels is a representation of the folder, here JSON, though REST works with any format.' },
      { t: 'Verbs say what to do', x: 'GET reads and changes nothing, so it is safe. PUT replaces a folder and DELETE removes it; doing either twice leaves the same result, which is what idempotent means. POST asks the collection to make something new.' },
      { t: 'Status codes are stamps', x: 'The stamp says what happened: 201 Created with the new address, 204 No Content, 404 Not Found. 202 Accepted only means queued, and a 200 with an error hidden in the body fools every client and cache.' },
      { t: 'A timeout leaves you guessing', x: 'The server creates order 43, but the reply is lost on the way back. The client only sees a timeout and cannot tell whether the order exists.' },
      { t: 'An idempotency key makes retry safe', x: 'The client sends a unique Idempotency-Key with the POST. The server stores the key with its first reply, so a retry gets the same 201 for order 43 instead of a second order.' },
    ],
    brk: { label: 'retry the POST without a key', x: 'Each retry is a brand-new POST, so the server dutifully creates order 44, then 45. One click, three orders, three charges. POST is not idempotent, so blind retries are only safe with a key.' },
    mount(ctx) {
      const BASE = { 41: ['mug', 1], 42: ['pen', 3] }, NAME = { 200: 'OK', 201: 'Created', 204: 'No Content', 404: 'Not Found' };
      const VC = { GET: TEAL, PUT: BLUE, DELETE: '#c94b5f', POST: ctx.color };
      let extra = [], anim = 1, kseq = 0;
      const post = { m: 'POST', p: '/orders', b: ['cap', 1] };
      const scn = () => (ctx.broken ? [{ ...post, lost: 1 }, { ...post, lost: 1, retry: 1 }, { ...post, retry: 1 }]
        : [[], [{ m: 'GET', p: '/orders/42' }], [post], [{ ...post, lost: 1 }], [{ ...post, lost: 1, key: 'k-7f3' }, { ...post, key: 'k-7f3', retry: 1 }]][ctx.step]);
      function run() {
        const db = { next: 43 }, keys = {}, log = [];
        Object.entries(BASE).forEach(([id, [item, qty]]) => { db[id] = { item, qty }; });
        scn().concat(extra).forEach((r) => {
          let res; const id = +((r.p.match(/^\/orders\/(\d+)$/) || [])[1] || 0);
          if (r.m === 'POST') { if (r.key && keys[r.key]) res = { ...keys[r.key], replay: 1 }; else { const n = db.next++; db[n] = { item: r.b[0], qty: r.b[1], fresh: 1, dup: !!r.retry }; res = { code: 201, id: n }; if (r.key) keys[r.key] = res; } }
          else if (r.m === 'GET') res = db[id] ? { code: 200, id, body: { ...db[id] } } : { code: 404 };
          else if (r.m === 'PUT') { res = { code: db[id] ? 200 : 201, id }; db[id] = { item: r.b[0], qty: r.b[1], fresh: 1 }; }
          else { res = db[id] ? { code: 204 } : { code: 404 }; delete db[id]; }
          log.push({ r, res });
        });
        return { db, log };
      }
      const go = () => { anim = 0; ctx.tween(1500, (t) => { anim = t; paint(); }); };
      const send = (r) => { extra.push(r); if (extra.length > 5) extra.shift(); go(); };
      ctx.button('GET /orders/42', () => send({ m: 'GET', p: '/orders/42' }));
      ctx.button('PUT /orders/42', () => send({ m: 'PUT', p: '/orders/42', b: ['pen', 5] }));
      ctx.button('DELETE /orders/42', () => send({ m: 'DELETE', p: '/orders/42' }));
      ctx.button('POST /orders', () => send({ m: 'POST', p: '/orders', b: ['lamp', 1], lost: ctx.step >= 3 || ctx.broken ? 1 : 0, key: ctx.step >= 4 && !ctx.broken ? 'k-' + (0x9a0 + 37 * ++kseq).toString(16) : undefined }));
      ctx.button('Retry last', () => { const all = scn().concat(extra), last = all[all.length - 1]; if (last) send({ ...last, lost: 0, retry: 1 }); }, { primary: true });

      function paint() {
        const W = ctx.w, s = ctx.step, br = ctx.broken, wide = W >= NX.WIDE, pad = wide ? 24 : 12, { db, log } = run(), ex = log[log.length - 1];
        const ids = Object.keys(db).filter((k) => k !== 'next').map(Number).sort((a, b) => a - b);
        let o = '';
        const slipLines = (r) => [r.key ? 'Idempotency-Key:' : r.b ? 'body' : r.m === 'GET' ? 'Accept: application/json' : '', r.key ? r.key : r.b ? JSON.stringify({ item: r.b[0], qty: r.b[1] }) : ''].filter(Boolean);
        const slip = (x, y, w, r) => { const ls = [slipLines(r).join(' ')].filter(Boolean); return NX.sheet(x, y, w, 30 + ls.length * 19, { fill: SH, stroke: LINE }) + chip(x + 8, y + 17, r.m, { anchor: 'start', fill: VC[r.m] }) + mono(x + 18 + tw(r.m, 13) + 16, y + 22, r.p) + ls.map((t, i) => mono(x + 10, y + 44 + i * 19, t, { fill: MUTE })).join(''); };
        const stampLines = (res) => res.code === 201 ? [res.replay ? `replayed: order ${res.id}` : `Location: /orders/${res.id}`] : res.code === 200 && res.body ? [JSON.stringify({ item: res.body.item, qty: res.body.qty })] : res.code === 200 ? [`order ${res.id} replaced`] : [res.code === 204 ? 'nothing to return' : 'no such folder'];
        const stamp = (x, y, w, res) => { const ok = res.code < 400, c = ok ? GOOD : RED, ls = stampLines(res); return NX.sheet(x, y, w, 30 + ls.length * 19, { fill: SH, stroke: c, sw: 3, r: 8 }) + R(x + 5, y + 5, w - 10, 20 + ls.length * 19, 'none', { r: 5, stroke: c, sw: 1.2 }) + Lt(x + 12, y + 22, `${res.code} ${NAME[res.code]}`, { size: 15, fill: c }) + ls.map((t, i) => mono(x + 12, y + 42 + i * 19, t, { size: 13 })).join(''); };
        const folder = (x, y, w, id) => { const d = db[id], c = d.dup ? RED : d.fresh ? GOOD : LINE; return R(x, y, 92, 12, KRAFT, { r: 4 }) + NX.sheet(x, y + 8, w, 28, { fill: d.dup ? NX.mix('#c8202f', '#ffffff', 0.82) : NX.mix('#c9a46c', '#ffffff', 0.55), stroke: c, r: 5 }) + mono(x + 8, y + 27, `/orders/${id}`, { fill: '#2b2420' }) + L(x + w - 10, y + 27, d.dup ? `${d.item} × ${d.qty} duplicate` : `${d.item} × ${d.qty}`, { anchor: 'end', size: 13, fill: d.dup ? '#c8202f' : '#2b2420', halo: false }); };
        const client = (x, y, w, h) => {
          let q = panel(x, y, w, h, '') + Lt(x + 12, y + 24, 'Shop app', { size: 15 });
          if (!ex) return q + L(x + 12, y + 46, 'idle', SM);
          const lost = ex.r.lost, done = anim >= 1, t = !done ? 'waiting…' : lost ? 'timed out: did it work?' : `${ex.res.code} ${NAME[ex.res.code]}`;
          return q + Lt(x + 12, y + 46, t, { size: 14, fill: done && lost ? RED : INK });
        };
        const lostMark = (x, y) => xmark(x, y, 0.55) + L(x, y + 32, 'reply lost', { size: 13, fill: RED });
        const table = (x, y) => { let q = ''; [['verb', 'does', 'safe', 'idempotent']].concat([['GET', 'read', 1, 1], ['PUT', 'replace', 0, 1], ['DELETE', 'remove', 0, 1], ['POST', 'create', 0, 0]]).forEach((r, i) => { const yy = y + i * 27; if (!i) { q += r.map((t, j) => L(x + [0, 76, 168, 228][j], yy, t, SM)).join(''); return; } q += chip(x, yy - 5, r[0], { anchor: 'start', fill: VC[r[0]] }) + Lt(x + 76, yy, r[1], { size: 14 }) + (r[2] ? NX.tick(x + 182, yy - 5, 0.6) : xmark(x + 182, yy - 5, 0.3)) + (r[3] ? NX.tick(x + 254, yy - 5, 0.6) : xmark(x + 254, yy - 5, 0.3)); }); return q; };
        const rep42 = (x, y, w) => panel(x, y, w, 104, 'inside /orders/42') + mono(x + 14, y + 48, 'Content-Type: application/json', { fill: MUTE }) + mono(x + 14, y + 70, '{ "id": 42, "item": "pen", "qty": 3 }') + L(x + 14, y + 92, wide ? 'The same resource could be sent as XML or CSV.' : 'Could also be XML or CSV.', SM);
        const logLines = log.slice(-4).map(({ r, res }) => `${r.retry ? 'retry ' : ''}${r.m} ${r.p} -> ${r.lost ? 'lost' : res.code}${res.code === 201 && !r.lost ? (res.replay ? ' replay ' : ' order ') + res.id : ''}`);
        let H;
        if (wide) {
          const cw = 190, sx = W - pad - 300, wx0 = pad + cw + 20, wx1 = sx - 20, k1 = NX.clamp(anim * 2, 0, 1), k2 = NX.clamp(anim * 2 - 1, 0, 1);
          o += client(pad, 20, cw, 64);
          o += panel(sx, 20, 300, 52 + Math.max(2, ids.length) * 40, 'Orders API') + chip(sx + 300 - 12, 40, '/orders', { anchor: 'end', size: 13 });
          ids.forEach((id, i) => { o += folder(sx + 12, 58 + i * 40, 276, id); });
          if (ex) o += NX.arrow(wx0, 44, wx1, 44, { color: LINE, dash: '6 6' }) + NX.arrow(wx1, 126, wx0, 126, { color: LINE, dash: '6 6' }) + L(wx0, 34, 'request', SM) + L(wx1, 158, 'response', { anchor: 'end', size: 13, fill: MUTE, halo: false });
          if (ex) {
            const sw = 280; o += slip(NX.lerp(wx0, wx1 - sw, k1), 52, sw, ex.r);
            if (anim > 0.5) { if (ex.r.lost) o += `<g opacity="${f1(1 - k2 * 0.5)}">${stamp(NX.lerp(wx1 - 230, (wx0 + wx1) / 2 - 115, k2), 100 + k2 * 10, 230, ex.res)}</g>` + (k2 >= 1 ? lostMark((wx0 + wx1) / 2 - 140, 112) : ''); else o += stamp(NX.lerp(wx1 - 230, wx0, k2), 100, 230, ex.res); }
          }
          if (!ex) { const rw = Math.min(440, wx1 - wx0 - 40), rx0 = wx1 - rw - 10; o += rep42(rx0, 40, rw) + NX.arrow(sx + 8, 120, rx0 + rw + 8, 96, { color: MUTE, dash: '5 5', curve: 10 }); }
          let y = 186;
          if (s >= 1 || br) { o += table(pad, y + 6); }
          if (s >= 2 || br) { const lx = pad + 350, lw = sx - 20 - lx; o += panel(lx, y - 14, lw, 34 + logLines.length * 21, 'log'); logLines.forEach((t, i) => { o += mono(lx + 14, y + 30 + i * 21, t, { fill: t.includes('lost') ? RED : INK }); }); }
          H = Math.max(s >= 1 || br ? y + 128 : 186, 20 + 52 + Math.max(2, ids.length) * 40 + 16);
        } else {
          const fw = W - 2 * pad;
          o += client(pad, 12, fw, 58);
          let y = 82;
          if (ex) {
            o += slip(pad, y, fw, ex.r); y += 60;
            if (anim > 0.5) o += ex.r.lost ? lostMark(W / 2, y + 12) : stamp(pad, y, fw, ex.res);
            y += 60;
          } else { o += rep42(pad, y, fw); y += 116; }
          o += panel(pad, y, W - 2 * pad, 52 + Math.max(2, ids.length) * 40, 'Orders API') + chip(W - pad - 12, y + 20, '/orders', { anchor: 'end' });
          ids.forEach((id, i) => { o += folder(pad + 10, y + 38 + i * 40, W - 2 * pad - 20, id); });
          y += 52 + Math.max(2, ids.length) * 40 + 12;
          if (s === 1 || s === 2) { o += table(pad + 4, y + 16); y += 4 * 27 + 34; }
          if (s >= 2 || br) { o += panel(pad, y, W - 2 * pad, 34 + logLines.length * 21, 'log'); logLines.forEach((t, i) => { o += mono(pad + 12, y + 44 + i * 21, t, { fill: t.includes('lost') ? RED : INK }); }); y += 34 + logLines.length * 21 + 10; }
          H = y + 4;
        }
        ctx.setH(H);
        ctx.draw(o);
        const made = ids.filter((i) => i >= 43), dups = ids.filter((i) => db[i].dup);
        if (!ex) ctx.say(`2 folders in the /orders collection: ${ids.map((i) => '/orders/' + i).join(' and ')}.`);
        else if (dups.length) ctx.say(`${log.length} POSTs for one click created ${made.length} orders (${made.join(', ')}): ${dups.length} duplicate${dups.length > 1 ? 's' : ''}, each one a real charge.`);
        else if (ex.r.lost) ctx.say(`The server created order ${ex.res.id}, but the reply was lost. The client saw only a timeout.`);
        else if (ex.res.replay) ctx.say(`Retry with key ${ex.r.key}: the server replayed its stored 201 for order ${ex.res.id}. Orders in the cabinet: ${ids.length}, no duplicate.`);
        else if (ex.r.retry && ex.r.m === 'DELETE') ctx.say(`DELETE retried: ${ex.res.code} this time, but the server state is the same: order 42 is gone either way.`);
        else ctx.say(`${ex.r.m} ${ex.r.p} -> ${ex.res.code} ${NAME[ex.res.code]}${ex.res.code === 201 ? `, new folder at /orders/${ex.res.id}` : ''}. The cabinet holds ${ids.length} orders.`);
      }
      return { render: paint, onStep() { extra = []; go(); }, onBreak() { extra = []; go(); } };
    },
  });

  /* ------------------------------------------------------------------ swe.devops */
  NX.register({
    id: 'swe.devops',
    title: 'How a CI/CD pipeline keeps bad builds from users',
    hook: 'Every commit is a paper token rolling down a marble run of gates. Any gate can close and send it back, and the last gate lets only a handful of users see the new version first.',
    steps: [
      { t: 'Review, then build once', x: 'A teammate reviews the change; the pipeline checks what machines can check and does not replace that review. After merge, the build gate compiles the code once into a sealed artifact, and every later gate uses that same box.' },
      { t: 'Fast gates first', x: 'Gates run cheapest first: build, unit tests, a security scan, then the slower integration suite. A broken commit is turned back within minutes, while its author still remembers the change.' },
      { t: 'A failing test closes the gate', x: 'Inject a failing test and the token stops at the unit gate. Nothing ships, production keeps v41, and the author hears about it in 3 minutes rather than from users.' },
      { t: 'Green means ready, not live', x: 'Continuous integration means every commit is merged and tested, not shipped. With continuous delivery a green artifact waits for a person to release it; continuous deployment releases it automatically. Toggle Auto-release to compare.' },
      { t: 'Canary first, everyone later', x: 'The release goes to a small share of traffic while the old version keeps the rest. If the canary\'s error rate stays under the limit it rolls out to everyone; if not, traffic flips back to v41.' },
    ],
    brk: { label: 'skip the test gates', x: 'With the unit and integration gates skipped, the commit with a failing test sails through to production. The canary\'s error rate spikes and the pipeline rolls back to v41, but every request the canary served badly has already failed.' },
    mount(ctx) {
      const G = [['Build', 2], ['Unit tests', 1, 1], ['Security scan', 3], ['Integration', 5, 1], ['Release', 0], ['Canary', 10]];
      const RPM = 1200, OK_ERR = 0.5, BAD_ERR = 20, LIMIT = 2, ALERT = 3;
      let bad = false, auto = true, share = 5, prog = 1;
      const run = () => { prog = 0; ctx.tween(2400, (t) => { prog = t; paint(); }); };
      const bBad = ctx.button('Inject a failing test', () => { bad = !bad; press(bBad, bad); run(); }, { pressed: false });
      const bAuto = ctx.button('Auto-release', () => { auto = !auto; press(bAuto, auto); run(); }, { pressed: true });
      const sShare = ctx.slider('Canary share', 1, 50, share, (v) => { share = v; ctx.redraw(); }, { fmt: (v) => v + '%' });
      ctx.button('Push a commit', run, { primary: true });
      function plan() {
        const s = ctx.step, br = ctx.broken, isBad = bad || br, skip = (i) => br && !!G[i][2];
        let stop = s === 0 && !br ? 0 : s < 3 && !br ? 3 : 5, fail = -1, wait = false;
        if (isBad && !br) { fail = 1; stop = 1; } else if ((s >= 3 || br) && !auto && !br) { stop = 4; wait = true; }
        let t = 0; const at = G.map((g, i) => (t += skip(i) ? 0 : g[1]));
        const live = stop === 5, err = isBad ? BAD_ERR : OK_ERR, rolled = live && err > LIMIT;
        return { stop, fail, wait, live, rolled, err, at, skip, br };
      }
      function paint() {
        show(bAuto, ctx.step >= 3 && !ctx.broken); show(sShare, ctx.step >= 3 || ctx.broken); show(bBad, !ctx.broken);
        const W = ctx.w, s = ctx.step, wide = W >= NX.WIDE, pad = wide ? 24 : 12, p = plan(), pos = prog * (p.stop + 0.5) - 0.5, end = prog >= 1;
        const state = (i) => (p.skip(i) ? 'skip' : i > p.stop || i > pos + 0.5 ? 'idle' : i === p.fail && end ? 'fail' : i === 4 && p.wait && end ? 'wait' : i <= pos ? 'pass' : 'idle');
        const SC = { pass: GOOD, fail: RED, wait: GOLD, skip: MUTE, idle: LINE };
        let o = '';
        const gate = (x, y, w, h, i) => { const st = state(i), c = SC[st]; return NX.sheet(x, y, w, h, { fill: st === 'fail' ? NX.mix('#c8202f', '#ffffff', 0.8) : SH, stroke: c, dash: st === 'skip' ? '6 5' : '', sw: st === 'idle' ? 2 : 3, r: 8 }) + L(x + w / 2, y + h / 2 + 5, G[i][0], { size: 14, halo: false, fill: st === 'fail' ? '#2b2420' : st === 'skip' ? MUTE : INK }); };
        const tag = (i) => (p.skip(i) ? 'skipped' : G[i][1] ? `${G[i][1]} min` : p.wait && i === 4 ? 'waits' : 'auto');
        const clock = (x, y, a) => (end ? chip(x, y, `clock: ${p.at[NX.clamp(p.fail >= 0 ? 1 : p.stop, 0, 3)]} min`, { anchor: a, fill: TINT }) : '');
        const tokenAt = (x, y) => NX.token(x, y, 'v42', { r: 21, fill: p.fail >= 0 && end ? '#c8202f' : ctx.color, size: 13 });
        let H, prodY;
        if (wide) {
          const gx0 = pad + 120, gx1 = W - pad - 104, gw = (gx1 - gx0) / 6, ty = 112, cxg = (i) => gx0 + gw * i + gw / 2;
          o += ln(pad + 40, ty, gx1 + 30, ty, KRAFT, 8);
          o += chip(pad, 56, 'reviewed', { anchor: 'start', stroke: GOOD }) + NX.tick(pad + 44, 30, 0.7);
          G.forEach((g, i) => { o += gate(gx0 + gw * i + 8, 34, gw - 16, 44, i) + ln(cxg(i), 78, cxg(i), ty - 6, SC[state(i)], 3) + L(cxg(i), ty + 40, tag(i), { size: 13, fill: p.skip(i) ? RED : MUTE }); if (state(i) === 'fail') o += R(cxg(i) - 4, ty - 26, 8, 52, RED, { r: 3 }); });
          const tx = pos < 0 ? pad + 40 : NX.lerp(cxg(Math.floor(pos)), cxg(Math.min(5, Math.floor(pos) + 1)), pos - Math.floor(pos)) - (state(Math.round(pos)) === 'fail' && end ? 30 : 0);
          o += tokenAt(Math.min(tx, cxg(5)), ty);
          o += clock(pad, ty + 40, 'start');
          const ux = W - pad - 50; [-14, 0, 14].forEach((d) => { o += dot(ux + d, ty - 10, 6, INK) + `<path d="M${ux + d - 9},${ty + 10} q0,-12 9,-12 q9,0 9,12 z" fill="var(--ink)"/>`; });
          o += L(ux, ty + 32, 'users', CM);
          prodY = 176; H = prodY;
        } else {
          const tx = pad + 24, gy0 = 58, rh = 46, gyc = (i) => gy0 + i * rh + 18;
          o += chip(pad, 22, 'reviewed', { anchor: 'start', stroke: GOOD }) + NX.tick(pad + 104, 22, 0.6) + clock(W - pad, 22, 'end');
          o += ln(tx, gy0 - 8, tx, gy0 + 6 * rh + 10, KRAFT, 8);
          G.forEach((g, i) => { o += gate(pad + 52, gy0 + i * rh, W - 2 * pad - 130, 36, i) + L(W - pad, gyc(i) + 5, tag(i), { anchor: 'end', size: 13, fill: p.skip(i) ? RED : MUTE }); if (state(i) === 'fail') o += R(tx - 18, gyc(i) - 4, 36, 8, RED, { r: 3 }); });
          const ty = pos < 0 ? gy0 - 20 : NX.lerp(gyc(Math.floor(pos)), gyc(Math.min(5, Math.floor(pos) + 1)), pos - Math.floor(pos)) - (state(Math.round(pos)) === 'fail' && end ? 24 : 0);
          o += tokenAt(tx, Math.min(ty, gyc(5)));
          prodY = gy0 + 6 * rh + 16; H = prodY;
        }
        /* production: traffic split, error meter, outcome */
        if (s >= 3 || p.br) {
          const x = pad, w = W - 2 * pad, out = p.live && end, v42 = out ? (p.rolled ? 0 : 100) : 0, failed = Math.round(RPM * share / 100 * p.err / 100 * ALERT);
          const ph = wide ? 118 : out ? 196 : 116;
          o += panel(x, prodY, w, ph, `Production · ${RPM.toLocaleString('en-US')} req/min`);
          const bw = wide ? 460 : w - 24, by = prodY + 40, cs = out ? share : 0;
          o += R(x + 12, by, bw, 26, KRAFT, { r: 6 }) + (cs ? R(x + 12 + bw * (1 - cs / 100), by, bw * cs / 100, 26, p.rolled ? '#c8202f' : ctx.color, { r: 6, op: p.rolled ? 0.5 : 1 }) : '');
          o += Lt(x + 20, by + 18, out && !p.rolled ? 'v41' : 'v41 · 100%', { size: 13, fill: '#2b2420' });
          if (cs) o += L(x + 12 + bw - 6, by + 46, `v42 canary ${share}%`, { anchor: 'end', size: 13, fill: p.rolled ? RED : INK });
          const mx = wide ? x + 500 : x + 12, my = wide ? prodY + 40 : prodY + 104, mw = wide ? 260 : w - 24;
          if (out) { o += Lt(mx, my + 10, `v42 errors: ${p.err}%`, { size: 14, fill: p.rolled ? RED : INK }) + meter(mx, my + 18, mw, p.err / 25, { color: p.rolled ? RED : GOOD }) + ln(mx + mw * LIMIT / 25, my + 13, mx + mw * LIMIT / 25, my + 36, INK, 2) + Ls(mx + mw * LIMIT / 25 + 4, my + 50, `limit ${LIMIT}%`, { size: 13, fill: MUTE }); }
          const res = !end ? ['deploying…', SH] : p.fail >= 0 ? ['not deployed: v41 stays live', SH] : p.wait ? [wide ? 'green: waiting for a person to release' : 'green: waiting for release', GOLD] : p.rolled ? [wide ? `rolled back to v41 · ${failed} failed requests` : `rolled back · ${failed} failed`, '#c8202f'] : ['healthy: promoted to 100%', TEAL];
          o += chip(wide ? W - pad - 12 : x + 12, prodY + ph - 22, res[0], { anchor: wide ? 'end' : 'start', fill: res[1], size: wide ? 14 : 13 });
          if (p.rolled && end && wide) o += NX.arrow(x + 12 + bw * (1 - share / 200), by - 4, x + 12 + bw * 0.3, by - 4, { color: RED, curve: 16 });
          H = prodY + ph + 12;
        }
        ctx.setH(H);
        ctx.draw(o);
        const failed = Math.round(RPM * share / 100 * p.err / 100 * ALERT);
        if (!end) ctx.say('The commit is rolling through the gates.');
        else if (p.fail >= 0) ctx.say(`Unit tests failed at minute ${p.at[1]}. The pipeline stopped there: nothing was deployed and production stays on v41.`);
        else if (s === 0 && !p.br) ctx.say(`Review approved, then one build: artifact v42 is sealed after ${p.at[0]} min and reused by every later gate.`);
        else if (p.stop === 3) ctx.say(`All checks green at minute ${p.at[3]}: unit tests done at ${p.at[1]}, the scan at ${p.at[2]}, integration at ${p.at[3]}.`);
        else if (p.wait) ctx.say(`Green at minute ${p.at[3]} and ready, but not live: v42 waits at Release for a person (continuous delivery).`);
        else if (p.rolled) ctx.say(`Tests skipped: v42 reached ${share}% of traffic at ${p.err}% errors. The alert fired after ${ALERT} min and rolled back to v41, but ${failed} requests had already failed.`);
        else ctx.say(`Canary: v42 took ${share}% of traffic (${Math.round(RPM * share / 100)} req/min) at ${p.err}% errors, under the ${LIMIT}% limit, so it was promoted to everyone.`);
      }
      return { render: paint, onStep(i) { bad = i === 2; press(bBad, bad); auto = i !== 3; press(bAuto, auto); run(); }, onBreak() { run(); } };
    },
  });

  /* ------------------------------------------------------------------ swe.design */
  NX.register({
    id: 'swe.design',
    title: 'How a web system scales without melting',
    hook: 'A paper post office at rush hour: a doorman sends each letter to any free clerk, a pinboard by the door answers the common questions, and only the rest go down to the one archive in the basement.',
    steps: [
      { t: 'One server, one queue', x: 'Requests queue for a server that can handle 300 a second. Latency stays low until the server is nearly full, then shoots up, because each new arrival waits behind a growing line.' },
      { t: 'Stateless servers behind a balancer', x: 'A load balancer spreads requests across identical servers. Because none keeps a user\'s session in its own memory, any server can take any request, so adding servers adds capacity. A bigger single machine helps too, but only up to the biggest one you can buy.' },
      { t: 'The database becomes the bottleneck', x: 'Every request still reads from one database that handles 600 queries a second. Add app servers all you like: past that rate its queue grows without limit.' },
      { t: 'A cache absorbs repeat reads', x: 'A cache keeps recent answers in memory. At an 80% hit ratio only one request in five reaches the database. The price is freshness: a cached answer can be stale until it expires or is invalidated.' },
      { t: 'Remove one bottleneck at a time', x: 'Push traffic up and watch which meter fills first: that tier is the bottleneck, and fixing it reveals the next one. Measure before you add servers, caches or a split database.' },
    ],
    brk: { label: 'remove the cache', x: 'Without the cache every request goes to the database. At this traffic it is asked for more than it can serve, so its queue grows every second and requests time out, however many app servers you add.' },
    mount(ctx) {
      const MA = 300, MD = 600, PRE = [[240, 1, 0], [900, 4, 0], [900, 4, 0], [900, 4, 80], [1100, 4, 80]];
      let lam = 240, n = 1, hit = 0;
      const fT = (v) => v + ' req/s', fH = (v) => v + '%';
      const sT = ctx.slider('Traffic', 100, 2400, lam, (v) => { lam = v; ctx.redraw(); }, { step: 50, fmt: fT });
      const sN = ctx.slider('Servers', 1, 8, n, (v) => { n = v; ctx.redraw(); });
      const sH = ctx.slider('Cache hits', 0, 95, hit, (v) => { hit = v; ctx.redraw(); }, { step: 5, fmt: fH });
      function model() {
        const s = ctx.step, br = ctx.broken, lb = s >= 1 || br, hasDB = s >= 2 || br, hasC = s >= 3 && !br, nn = lb ? n : 1, h = hasC ? hit / 100 : 0;
        const ra = lam / (nn * MA), ld = hasDB ? lam * (1 - h) : 0, rd = ld / MD;
        let p95 = Infinity;
        if (ra < 1 && rd < 1) { const rnd = NX.rng(4242), xs = []; for (let i = 0; i < 2000; i++) { let t = 2 - Math.log(1 - rnd()) / (MA - lam / nn) * 1000; if (hasDB) { if (hasC) t += 1; if (!hasC || rnd() >= h) t += -Math.log(1 - rnd()) / (MD - ld) * 1000; } xs.push(t); } xs.sort((a, b) => a - b); p95 = xs[1899]; }
        const tiers = [['app servers', ra, lam - nn * MA]].concat(hasDB ? [['database', rd, ld - MD]] : []), bott = tiers.reduce((a, b) => (b[1] > a[1] ? b : a));
        return { lb, hasDB, hasC, nn, h, ra, ld, rd, p95, bott };
      }
      const pct = (v) => Math.round(v * 100) + '%';
      const qdots = (rho) => (rho >= 1 ? 9 : Math.min(9, Math.round(rho / (1 - rho))));
      const cyl = (x, y, w, h, fill, stroke) => `<path d="M${x},${y + 10} v${h - 20} a${w / 2},10 0 0 0 ${w},0 v-${h - 20}" fill="${fill}" stroke="${stroke}" stroke-width="2"/><ellipse cx="${x + w / 2}" cy="${y + 10}" rx="${w / 2}" ry="10" fill="${fill}" stroke="${stroke}" stroke-width="2"/>`;
      function paint() {
        show(sN, ctx.step >= 1 || ctx.broken); show(sH, ctx.step >= 3 && !ctx.broken);
        const W = ctx.w, s = ctx.step, wide = W >= NX.WIDE, pad = wide ? 24 : 12, m = model();
        const col = (r) => (r >= 1 ? RED : r >= 0.8 ? GOLD : GOOD);
        let o = '';
        const tierMeter = (x, y, w, label, r) => L(x, y, label, SM) + L(x + w, y, r >= 1 ? `${pct(r)} · overflowing` : pct(r), { anchor: 'end', size: 13, fill: r >= 1 ? RED : INK, halo: false }) + meter(x, y + 8, w, r);
        const hasB = s >= 2 || ctx.broken, rH = hasB ? 108 : 74;
        const readout = (x, y, w) => { const sat = !isFinite(m.p95); return panel(x, y, w, rH, 'p95 latency') + Lt(x + 12, y + 58, sat ? 'timeouts' : `${Math.round(m.p95)} ms`, { size: 26, font: 'd', fill: sat ? RED : INK }) + (hasB ? chip(x + 12, y + 86, `bottleneck: ${m.bott[0]}`, { anchor: 'start', fill: m.bott[1] >= 1 ? '#c8202f' : TINT }) : ''); };
        const curve = (x, y, w, h) => {
          let q = panel(x, y, w, h, 'one server: mean time in system');
          const gx = x + 40, gy = y + 36, gw = w - 56, gh = h - 74, Wm = (r) => 1000 / (MA * (1 - r)), ym = 100, P = (r, v) => [gx + gw * r, gy + gh - gh * Math.min(1, v / ym)];
          q += ln(gx, gy + gh, gx + gw, gy + gh, LINE) + ln(gx, gy, gx, gy + gh, LINE);
          let d = ''; for (let r = 0; r <= 0.97; r += 0.01) { const [a, b] = P(r, Wm(r)); d += (d ? ' L' : 'M') + f1(a) + ',' + f1(b); }
          q += `<path d="${d}" fill="none" stroke="${ctx.color}" stroke-width="3"/>` + L(gx, gy + gh + 20, '0%', CM) + L(gx + gw, gy + gh + 20, '100% load', { anchor: 'end', size: 13, fill: MUTE }) + L(gx - 6, gy + 6, '100 ms', { anchor: 'end', size: 13, fill: MUTE });
          const r = Math.min(0.99, m.ra), [a, b] = P(r, Wm(r)); q += dot(a, b, 6, m.ra >= 1 ? RED : INK, { stroke: SH });
          return q;
        };
        let H;
        if (wide) {
          const cy = 176, ux = pad + 44, lbx = pad + 124, sx = pad + 330, sw = 130, cx2 = pad + 520, dbx = pad + 520, rx = W - pad - 220;
          const nn = m.nn, sh = 30, sg = 38, top = cy - ((nn - 1) * sg) / 2 - sh / 2;
          o += NX.cloud(ux - 20, cy - 16, 0.75) + L(ux, cy + 36, `${lam} req/s`, { size: 14 });
          const entry = m.lb ? lbx : sx;
          if (m.lb) o += NX.arrow(ux + 44, cy, lbx - 6, cy, { color: INK }) + NX.box(lbx, cy - 26, 100, 52, 'balancer', { size: 14, fill: SH, stroke: LINE });
          for (let i = 0; i < nn; i++) {
            const y = top + i * sg;
            const q = Math.min(6, qdots(m.ra));
            o += NX.arrow(m.lb ? lbx + 100 : ux + 44, cy, sx - 8 - q * 10, y + sh / 2, { color: LINE, head: 8, width: 2 });
            for (let j = 0; j < q; j++) o += dot(sx - 10 - j * 10, y + sh / 2, 4, m.ra >= 1 ? RED : INK);
            o += NX.box(sx, y, sw, sh, `app server ${i + 1}`, { size: 13, fill: SH, stroke: col(m.ra) });
          }
          o += tierMeter(sx - 10, top + nn * sg + 10, sw + 20, 'app', m.ra);
          if (m.hasC) { o += NX.box(cx2, 40, 150, 50, `cache · ${hit}% hits`, { size: 14, fill: GOLD }) + NX.arrow(sx + sw + 6, cy - 8, cx2 - 6, 66, { color: INK, curve: -10 }) + L((sx + sw + cx2) / 2 + 6, 76, `${Math.round(lam * m.h)}/s`, CM); }
          if (m.hasDB) {
            const dy = cy - 14;
            o += NX.arrow(sx + sw + 6, cy + 6, dbx - 8, dy + 40, { color: INK }) + L((sx + sw + dbx) / 2 - 4, cy + 42, `${Math.round(m.ld)}/s`, CM);
            for (let j = 0; j < qdots(m.rd); j++) o += dot(dbx + 18 + j * 12, dy - 10, 4, m.rd >= 1 ? RED : INK);
            o += cyl(dbx, dy, 150, 84, SH, col(m.rd)) + L(dbx + 75, dy + 48, 'database', { size: 14, halo: false }) + L(dbx + 75, dy + 68, '600 req/s', { size: 13, fill: MUTE, halo: false });
            o += tierMeter(dbx, dy + 104, 150, 'DB', m.rd);
            if (m.rd >= 1) o += xmark(dbx + 140, dy + 4, 0.5);
          }
          o += readout(rx, 20, 220);
          if (s === 0) o += curve(rx, 108, 220, 190);
          H = Math.max(cy + 150, top + nn * sg + 44, 330);
        } else {
          const ux = pad + 40;
          o += NX.cloud(ux - 24, 34, 0.6) + Ls(ux + 50, 40, `${lam} req/s`, { size: 14 });
          if (m.lb) o += NX.box(W / 2 - 55, 70, 110, 36, 'balancer', { size: 14, fill: SH, stroke: LINE });
          const nn = m.nn, bw = Math.min(70, (W - 2 * pad - (nn - 1) * 6) / nn), sx0 = W / 2 - (nn * bw + (nn - 1) * 6) / 2, sy = 176;
          for (let i = 0; i < nn; i++) {
            const x = sx0 + i * (bw + 6);
            o += NX.arrow(m.lb ? W / 2 : ux, m.lb ? 106 : 54, x + bw / 2, sy - 8 - Math.min(5, qdots(m.ra)) * 9, { color: LINE, head: 7, width: 2 });
            for (let j = 0; j < Math.min(5, qdots(m.ra)); j++) o += dot(x + bw / 2, sy - 8 - j * 9, 3.5, m.ra >= 1 ? RED : INK);
            o += NX.box(x, sy, bw, 30, nn > 4 ? String(i + 1) : `app ${i + 1}`, { size: 13, fill: SH, stroke: col(m.ra) });
          }
          o += tierMeter(pad, sy + 52, W - 2 * pad, 'app servers · 300 req/s each', m.ra);
          let y = sy + 90;
          if (m.hasDB) {
            const half = (W - 2 * pad - 14) / 2;
            if (m.hasC) o += NX.box(pad, y + 16, half, 52, `cache ${hit}%`, { size: 14, fill: GOLD });
            const dx = m.hasC ? pad + half + 14 : W / 2 - half / 2;
            for (let j = 0; j < qdots(m.rd); j++) o += dot(dx + 8 + j * 9, y + 6, 3.5, m.rd >= 1 ? RED : INK);
            o += cyl(dx, y + 14, half, 70, SH, col(m.rd)) + L(dx + half / 2, y + 58, 'database', { size: 14, halo: false });
            y += 98;
            o += tierMeter(pad, y, W - 2 * pad, `DB · ${Math.round(m.ld)} of 600 req/s`, m.rd);
            y += 36;
          } else if (s === 0) { o += curve(pad, y, W - 2 * pad, 180); y += 192; }
          o += readout(pad, y, W - 2 * pad);
          H = y + rH + 12;
        }
        ctx.setH(H);
        ctx.draw(o);
        const p95 = isFinite(m.p95) ? `p95 ${Math.round(m.p95)} ms` : 'requests time out';
        const [bn, br2, over] = m.bott;
        if (br2 >= 1) ctx.say(`The ${bn} ${bn === 'database' ? 'is' : 'are'} asked for ${pct(br2)} of capacity: the queue grows by ${Math.round(over)} requests every second, so ${p95}.`);
        else if (s === 0) ctx.say(`One server at ${pct(m.ra)} load: mean time in system ${Math.round(1000 / (MA - lam))} ms, ${p95}.`);
        else if (s === 1) ctx.say(`${m.nn} servers share ${lam} req/s, each at ${pct(m.ra)} load: ${p95}.`);
        else if (s === 3 && !ctx.broken) ctx.say(`The cache answers ${Math.round(lam * m.h)} req/s; only ${Math.round(m.ld)} reach the database (${pct(m.rd)} load). ${p95}.`);
        else ctx.say(`Bottleneck: ${bn} at ${pct(br2)} load. App ${pct(m.ra)}, database ${pct(m.rd)}, ${p95}.`);
      }
      return { render: paint, onStep(i) { [lam, n, hit] = PRE[i]; setSlider(sT, lam, fT); setSlider(sN, n); setSlider(sH, hit, fH); } };
    },
  });

  /* ------------------------------------------------------------------ swe.cloud_ai */
  NX.register({
    id: 'swe.cloud_ai',
    title: 'Who runs what in the cloud, and how a model learns',
    hook: 'The cloud is a layer cake you can rent by the slice, and a machine-learning model is a bendy paper strip pinned to example points: bend it too much and it fits the pins but not the world.',
    steps: [
      { t: 'Rent the layers you do not want to run', x: 'Every app sits on a stack, from building and power up to your data. Each cloud model rents you more of that stack, and the rented part grows or shrinks with demand. Pick a model to see where your job stops.' },
      { t: 'Your data and access stay yours', x: 'Even in SaaS the provider secures the platform, but you decide who can log in and what is shared. A storage bucket left public is the customer\'s mistake, not the provider\'s.' },
      { t: 'Serverless still runs on servers', x: 'With serverless functions the provider also runs the runtime and the scaling: you upload code and pay per request. The servers are real; they are simply not yours to see or patch.' },
      { t: 'A model is a function fitted to data', x: 'Machine learning does not write rules by hand. It picks the numbers of a function, here a polynomial curve, that make its error on example points as small as possible. It has no idea what the points mean; language models are fitted the same way, to text.' },
      { t: 'Judge it on data it never saw', x: 'Hold some points back as a test set. Extra degrees always lower training error, but test error falls and then rises: past that point the model is memorising noise instead of learning the pattern.' },
    ],
    brk: { label: 'overfit with a degree-9 curve', x: 'Ten training points and a degree-9 polynomial: the curve threads every point exactly, so training error is zero. Between the points it swings wildly, and on the held-out test points the error is many times larger.' },
    mount(ctx) {
      const LAY = [['Data & access', 'Data & access', 'data and access'], ['Application code', 'App code', 'app code'], ['Capacity & scaling', 'Scaling', 'scaling'], ['Runtime', 'Runtime', 'runtime'], ['Operating system', 'OS', 'OS'], ['Virtualization', 'VMs', 'VMs'], ['Hardware', 'Hardware', 'hardware'], ['Network & power', 'Network, power', 'network and power']];
      const MOD = [['On-prem', 'Own', 8], ['IaaS', 'IaaS', 5], ['PaaS', 'PaaS', 3], ['Serverless', 'FaaS', 2], ['SaaS', 'SaaS', 1]];
      let sel = 2, deg = 3;
      const mb = MOD.map((m, i) => ctx.button(m[0], () => { sel = i; mb.forEach((b, j) => press(b, j === i)); if (ctx.step > 2) ctx.go(i === 3 ? 2 : 0); else ctx.redraw(); }, { pressed: i === sel }));
      const sD = ctx.slider('Model degree', 0, 9, deg, (v) => { deg = v; if (ctx.step < 3) ctx.go(3); else ctx.redraw(); });
      /* data and least-squares fit in a Chebyshev basis (well conditioned on [-1, 1]) */
      const rnd = NX.rng(342), gauss = () => Math.sqrt(-2 * Math.log(rnd())) * Math.cos(2 * Math.PI * rnd()), truth = (x) => 0.6 * Math.sin(2.4 * x) + 0.2 * x;
      const TR = Array.from({ length: 10 }, () => -0.98 + 1.96 * rnd()).sort((a, b) => a - b).map((x) => [x, truth(x) + 0.15 * gauss()]);
      const TE = Array.from({ length: 8 }, (_, i) => { const x = -0.9 + (i + 0.1 + 0.8 * rnd()) * 0.225; return [x, truth(x) + 0.15 * gauss()]; });
      const cheb = (x, d) => { const t = [1, x]; for (let k = 2; k <= d; k++) t.push(2 * x * t[k - 1] - t[k - 2]); return t.slice(0, d + 1); };
      const fit = (pts, d) => {
        const m = d + 1, A = Array.from({ length: m }, () => new Array(m + 1).fill(0));
        pts.forEach(([x, y]) => { const t = cheb(x, d); for (let i = 0; i < m; i++) { for (let j = 0; j < m; j++) A[i][j] += t[i] * t[j]; A[i][m] += t[i] * y; } });
        for (let i = 0; i < m; i++) A[i][i] += 1e-10;
        for (let c = 0; c < m; c++) { let p = c; for (let r = c + 1; r < m; r++) if (Math.abs(A[r][c]) > Math.abs(A[p][c])) p = r; [A[c], A[p]] = [A[p], A[c]]; for (let r = 0; r < m; r++) if (r !== c) { const f = A[r][c] / A[c][c]; for (let k = c; k <= m; k++) A[r][k] -= f * A[c][k]; } }
        const w = A.map((row, i) => row[m] / row[i]);
        return (x) => cheb(x, d).reduce((s, t, i) => s + t * w[i], 0);
      };
      const rmse = (f, P) => Math.sqrt(P.reduce((s, [x, y]) => s + (f(x) - y) ** 2, 0) / P.length);
      const FITS = Array.from({ length: 10 }, (_, d) => fit(TR, d)), ERR = FITS.map((f) => [rmse(f, TR), rmse(f, TE)]);
      const best = ERR.reduce((b, e, d) => (e[1] < ERR[b][1] ? d : b), 0);

      function table(x, y, w, wide, dim) {
        const s = ctx.step, lw = wide ? 150 : 104, cw = (w - lw) / 5, rh = wide ? 30 : 29;
        let q = `<g opacity="${dim ? 0.35 : 1}">`;
        MOD.forEach((m, j) => { q += L(x + lw + cw * j + cw / 2, y + 14, wide ? m[0] : m[1], { size: 13, fill: j === sel ? INK : MUTE, halo: false }); });
        LAY.forEach((l, i) => {
          const yy = y + 26 + i * rh;
          q += Lt(x, yy + rh / 2 + 4, wide ? l[0] : l[1], { size: 13 });
          MOD.forEach((m, j) => { const you = i < m[2], on = j === sel; q += R(x + lw + cw * j + 2, yy + 2, cw - 4, rh - 4, you ? ctx.color : BLUE, { r: 4, op: on ? 1 : 0.42 }); if (on && wide) q += L(x + lw + cw * j + cw / 2, yy + rh / 2 + 5, you ? 'you' : 'provider', { size: 13, halo: false, fill: you ? '#2b2420' : '#ffffff' }); });
        });
        q += R(x + lw + cw * sel, y + 22, cw, 8 * rh + 8, 'none', { r: 6, stroke: INK, sw: 2.5 });
        if (s === 1) q += R(x - 6, y + 24, w + 10, rh + 4, 'none', { r: 6, stroke: RED, sw: 3, dash: '7 5' });
        if (s === 2) q += R(x + lw + cw * 3 + 1, y + 26 + 6 * rh + 1, cw - 2, rh - 2, 'none', { r: 4, stroke: INK, sw: 3 }) + NX.arrow(x + lw + cw * 3.5, y + 26 + 8 * rh + 30, x + lw + cw * 3.5, y + 26 + 7 * rh + 2, { color: INK });
        const ny = y + 26 + 8 * rh + 22;
        q += chip(x, ny, 'you manage', { anchor: 'start', fill: ctx.color }) + chip(x + 118, ny, 'provider manages', { anchor: 'start', fill: BLUE });
        if (s === 1) q += Lt(x, ny + 34, wide ? 'Always yours: who can log in, what is shared.' : 'Always yours: logins and sharing.', { size: 13, fill: RED });
        if (s === 2) q += Lt(x, ny + 34, 'The servers exist; the provider runs them.', { size: 13 });
        if (!wide) q += L(x, ny + (s === 1 || s === 2 ? 56 : 34), 'Own = on-premises · FaaS = serverless', SM);
        return q + '</g>';
      }
      function plot(x, y, w, h, dim, d) {
        const s = ctx.step, test = s >= 4 || ctx.broken, f = FITS[d], X = (v) => x + 10 + (v + 1) / 2 * (w - 20), Y = (v) => y + 30 + (1.3 - v) / 2.6 * (h - 66);
        let q = `<g opacity="${dim ? 0.35 : 1}">` + panel(x, y, w, h, 'a model fitted to points') + `<clipPath id="nx-swe-ca-clip"><rect x="${x + 4}" y="${y + 28}" width="${w - 8}" height="${h - 58}"/></clipPath>`;
        const ly = y + h - 15; q += dot(x + 18, ly - 4, 5, ctx.color) + Lt(x + 28, ly, 'train', { size: 13 }) + (test ? dot(x + 84, ly - 4, 5, SH, { stroke: BLUE, sw: 3 }) + Lt(x + 94, ly, 'test', { size: 13 }) : '') + ln(x + 140, ly - 4, x + 164, ly - 4, MUTE, 2, { dash: '5 4' }) + L(x + 170, ly, 'true pattern', SM);
        const path = (fn) => { let p = ''; for (let i = 0; i <= 160; i++) { const v = -1 + i / 80; p += (i ? ' L' : 'M') + f1(X(v)) + ',' + f1(Y(NX.clamp(fn(v), -3, 3))); } return p; };
        q += `<g clip-path="url(#nx-swe-ca-clip)"><path d="${path(truth)}" fill="none" stroke="var(--mute)" stroke-width="2" stroke-dasharray="5 6"/><path d="${path(f)}" fill="none" stroke="${ctx.broken ? RED : INK}" stroke-width="3"/></g>`;
        TR.forEach(([a, b]) => { q += dot(X(a), Y(b), 6, ctx.color, { stroke: SH }); });
        if (test) TE.forEach(([a, b]) => { q += dot(X(a), Y(b), 6, SH, { stroke: BLUE, sw: 3 }); });
        q += chip(x + w - 10, y + 20, `degree ${d}`, { anchor: 'end', fill: ctx.broken ? '#c8202f' : SH });
        return q + '</g>';
      }
      function errs(x, y, w, h, d) {
        const top = 0.9, gx = x + 44, gw = w - 60, gy = y + 40, gh = h - 68, P = (k, v) => [gx + gw * k / 9, gy + gh - gh * Math.min(1, v / top)];
        let q = panel(x, y, w, h, 'error (RMSE) by degree') + ln(gx, gy + gh, gx + gw, gy + gh, LINE) + ln(gx, gy, gx, gy + gh, LINE);
        q += L(gx - 6, gy + 5, String(top), { anchor: 'end', size: 13, fill: MUTE }) + L(gx - 6, gy + gh + 4, '0', { anchor: 'end', size: 13, fill: MUTE });
        [0, 3, 6, 9].forEach((k) => { q += L(P(k, 0)[0], gy + gh + 20, String(k), CM); });
        q += ln(P(d, 0)[0], gy, P(d, 0)[0], gy + gh, INK, 2, { dash: '4 4' });
        [[0, ctx.color, 'train'], [1, BLUE, 'test']].forEach(([j, c, n]) => { if (j && !(ctx.step >= 4 || ctx.broken)) return; q += `<polyline points="${ERR.map((e, k) => P(k, e[j]).map(f1).join(',')).join(' ')}" fill="none" stroke="${c}" stroke-width="3"/>`; ERR.forEach((e, k) => { const [a, b] = P(k, e[j]); q += dot(a, b, k === d ? 6 : 3.5, c); }); const [a, b] = P(j ? 4.6 : 1.2, ERR[j ? 5 : 1][j]); q += L(a, b + (j ? -12 : 22), n, { size: 13, fill: c }); });
        return q;
      }
      function paint() {
        const W = ctx.w, s = ctx.step, br = ctx.broken, wide = W >= NX.WIDE, pad = wide ? 24 : 12, d = br ? 9 : deg, ml = s >= 3 || br;
        mb.forEach((b) => show(b, wide || !ml)); show(sD, wide || ml);
        let o = '', H;
        if (wide) {
          const tw2 = 560, px = pad + tw2 + 30, pw = W - pad - px;
          o += table(pad, 14, tw2, true, ml);
          o += plot(px, 10, pw, 236, !ml, d) + errs(px, 256, pw, 150, d);
          if (!ml) o += chip(px + pw / 2, 120, 'steps 4 and 5', { fill: TINT });
          H = 418;
        } else if (!ml) { o += table(pad, 10, W - 2 * pad, false, false); H = 10 + 26 + 8 * 29 + 22 + (s === 1 || s === 2 ? 70 : 48); }
        else { o += plot(pad, 10, W - 2 * pad, 244, false, d) + errs(pad, 266, W - 2 * pad, 160, d); H = 438; }
        ctx.setH(H);
        ctx.draw(o);
        const m = MOD[sel], yours = LAY.slice(0, m[2]).map((l) => l[2]), [tr, te] = ERR[d];
        if (br) ctx.say(`Degree 9 through 10 points: training error ${tr.toFixed(3)}, test error ${te.toFixed(2)}, about ${Math.round(te / ERR[best][1])} times the best (degree ${best}, ${ERR[best][1].toFixed(2)}).`);
        else if (s <= 2) ctx.say(`${m[0]}: you run ${m[2]} of 8 layers (${yours.join(', ')}); the provider runs ${8 - m[2] ? LAY.slice(m[2]).map((l) => l[2]).join(', ') : 'nothing'}.`);
        else if (s === 3) ctx.say(`Degree ${d}: training error ${tr.toFixed(3)}. ${d < best ? 'Too stiff to follow the pattern.' : 'Higher degrees keep lowering it.'}`);
        else ctx.say(`Degree ${d}: train ${tr.toFixed(3)}, test ${te.toFixed(3)}. Test error is lowest at degree ${best} (${ERR[best][1].toFixed(3)}).`);
      }
      return { render: paint };
    },
  });
})();

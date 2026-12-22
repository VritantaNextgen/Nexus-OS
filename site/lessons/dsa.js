/* NEXUS-CS "How it works" lessons for the Algorithms domain (dsa.*). One NX.register call per skill node.
   Everything sits inside this closure so no names leak into the page. */
(function () {
  'use strict';
  const r1 = (v) => Math.round(v * 10) / 10;
  /** Text colour that reads on a fill: hex fills get NX.onCol, theme variables get ink. */
  const inkOn = (f) => (f && f[0] === '#' ? NX.onCol(f) : 'var(--ink)');
  /** Round paper chip like NX.token, but safe with theme-variable fills and an optional ring. */
  const chip = (x, y, r, label, fill, o = {}) =>
    `<g${o.op != null ? ` opacity="${o.op}"` : ''}><circle cx="${r1(x + 2.5)}" cy="${r1(y + 3)}" r="${r}" fill="var(--shade)"/>` +
    `<circle cx="${r1(x)}" cy="${r1(y)}" r="${r}" fill="${fill}" stroke="${o.ring || '#fff'}" stroke-opacity="${o.ring ? 1 : 0.55}" stroke-width="${o.sw || 1.4}"${o.dash ? ` stroke-dasharray="${o.dash}"` : ''}/>` +
    (label === '' || label == null ? '' : NX.label(x, y + (o.size || 14) * 0.36, label, { size: o.size || 14, fill: o.ink || inkOn(fill), halo: false })) + '</g>';
  const fmt1 = (v) => (Math.abs(v - Math.round(v)) < 1e-9 ? String(Math.round(v)) : v.toFixed(1));
  const plural = (k, w) => `${k} ${w}${k === 1 ? '' : 's'}`;

/* ------------------------------------------------------------------ dsa.hashing (reference lesson) */
NX.register({
  id: 'dsa.hashing',
  title: 'How a hash table finds anything in one jump',
  hook: 'A cloakroom with numbered hooks: the attendant never searches the racks, because a formula tells her which hook your coat is on.',
  steps: [
    { t: 'A key becomes a number', x: 'The hash function walks the letters of the key and mixes their character codes into one number. The same key always gives the same number.' },
    { t: 'The remainder picks a hook', x: 'Divide the hash by the number of buckets and keep the remainder. That remainder is the bucket index, so every key lands on exactly one hook.' },
    { t: 'Collisions share a hook', x: 'Different keys can land in the same bucket. Each bucket keeps a short chain, and a new key joins the end of its chain.' },
    { t: 'Lookup: one jump, then a short walk', x: 'To find a key, hash it, jump straight to its bucket and compare only the keys in that chain. With short chains that is about one comparison, however big the table.' },
    { t: 'Too crowded? Grow and rehash', x: 'The load factor is keys divided by buckets. Past 0.75 the table doubles its buckets and re-places every key, which keeps chains short on average.' },
  ],
  brk: { label: 'use a lazy hash (key length)', x: 'Every three-letter key now hashes to 3, so they all pile onto one hook. Each lookup walks one long chain: the table has quietly become a linear search.' },
  mount(ctx) {
    const START = ['cat', 'dog', 'owl', 'yak', 'emu', 'bee', 'ant', 'koi', 'fox'];
    let keys = START.slice(), focus = 'owl', walk = 1;
    const poly = (k) => { let h = 0; for (const ch of k) h = (h * 31 + ch.charCodeAt(0)) % 997; return h; };
    const hash = (k) => (ctx.broken ? k.length : poly(k));
    const size = () => (ctx.step >= 4 && keys.length / 8 > 0.75 ? 16 : 8);
    const clean = (v) => v.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 10);

    ctx.input('Add a key', 'add a key, e.g. lynx', (v) => { const k = clean(v); if (!k) return; if (!keys.includes(k)) keys.push(k); focus = k; ctx.redraw(); }, { button: 'Add key' });
    ctx.input('Find a key', 'find a key', (v) => { const k = clean(v); if (!k) return; focus = k; if (ctx.step !== 3) ctx.go(3); else { animateWalk(); } }, { button: 'Find' });
    ctx.button('Reset', () => { keys = START.slice(); focus = 'owl'; ctx.redraw(); });

    function animateWalk() { walk = 0; ctx.tween(1400, (t) => { walk = t; paint(); }); }

    function tag(x, y, w, text, o = {}) {
      const label = text.length * 8.6 > w - 8 ? text.slice(0, Math.max(2, Math.floor((w - 16) / 8.6))) + '…' : text;
      return NX.sheet(x, y, w, 28, { fill: o.fill || 'var(--sheet)', stroke: o.stroke || 'var(--line)', r: 5 }) +
        `<circle cx="${x + 9}" cy="${y + 14}" r="3" fill="var(--desk,#e4d3b2)"/>` + NX.label(x + w / 2 + 4, y + 19, label, { size: 14, halo: false, fill: o.ink || 'var(--ink)' });
    }

    function paint() {
      const W = ctx.w, s = ctx.step, wide = W >= NX.WIDE, pad = wide ? 28 : 14, m = size();
      const shown = s >= 2 ? keys : [focus];
      const buckets = Array.from({ length: m }, () => []);
      shown.forEach((k) => buckets[hash(k) % m].push(k));
      const fk = focus, h = hash(fk), b = h % m, chain = buckets[b] || [];
      let o = '';

      /* --- the formula strip --- */
      const n = fk.length, tw = NX.clamp(((wide ? W * 0.42 : W - 2 * pad) - 8 * (n - 1)) / n, 30, 46);
      fk.split('').forEach((ch, i) => {
        const x = pad + i * (tw + 8);
        o += NX.box(x, 18, tw, 46, ch, { size: 22, font: 'd', fill: ctx.color });
        o += NX.label(x + tw / 2, 84, ctx.broken ? '1' : String(ch.charCodeAt(0)), { size: 13, fill: 'var(--mute)' });
      });
      const rowX = wide ? pad + n * (tw + 8) + 20 : pad, rowY = wide ? 41 : 128;
      o += NX.label(rowX, rowY + 6, ctx.broken ? 'length =' : 'mix × 31 =', { anchor: 'start', size: 15 });
      o += NX.token(rowX + (ctx.broken ? 100 : 118), rowY, String(h), { r: 24, fill: 'var(--ink)', size: 15 });
      o = o.replace(/fill="var\(--ink\)" stroke="#fff"([^>]*)\/>(<text[^>]*)fill="#ffffff"/, 'fill="var(--ink)" stroke="#fff"$1/>$2fill="var(--sheet)"');
      const modX = rowX + (ctx.broken ? 140 : 158);
      if (s >= 1) {
        o += NX.label(modX, rowY + 6, `mod ${m} =`, { anchor: 'start', size: 15 });
        o += NX.token(modX + 90, rowY, String(b), { r: 22, fill: ctx.color, size: 16 });
      }

      /* --- the hooks --- */
      const top = wide ? 128 : 186;
      if (s >= 1) {
        if (wide) {
          const bw = (W - 2 * pad) / m, tagW = Math.min(bw - 10, 76), maxC = Math.max(1, ...buckets.map((c) => c.length));
          o += `<rect x="${pad - 8}" y="${top - 6}" width="${W - 2 * pad + 16}" height="12" rx="6" fill="var(--kraft,#c9a46c)"/>`;
          buckets.forEach((c, i) => {
            const cx = pad + i * bw + bw / 2, hot = i === b;
            o += `<path d="M${cx},${top} v18 q0,10 -10,10" fill="none" stroke="${hot ? ctx.color : 'var(--ink)'}" stroke-width="${hot ? 4 : 2.5}" stroke-linecap="round"/>`;
            o += NX.label(cx, top - 16, String(i), { size: 14, fill: hot ? 'var(--ink)' : 'var(--mute)' });
            const showN = Math.min(c.length, 7);
            c.slice(0, showN).forEach((k, j) => {
              const y = top + 36 + j * 36, onWalk = s === 3 && hot && j < Math.ceil(walk * (chain.indexOf(fk) + 1 || chain.length)) ;
              o += `<line x1="${cx}" y1="${y - 8}" x2="${cx}" y2="${y}" stroke="var(--line)" stroke-width="2"/>`;
              o += tag(cx - tagW / 2, y, tagW, k, { fill: k === fk && s !== 3 ? ctx.color : onWalk ? NX.mix(ctx.color, '#ffffff', k === fk ? 0 : 0.6) : 'var(--sheet)', ink: k === fk && (s !== 3 || onWalk) ? NX.onCol(ctx.color) : 'var(--ink)' });
            });
            if (c.length > showN) o += NX.label(cx, top + 36 + showN * 36 + 18, `+${c.length - showN} more`, { size: 13, fill: 'var(--red)' });
          });
          ctx.setH(top + 60 + Math.min(maxC, 8) * 36 + (s >= 4 ? 70 : 20));
        } else {
          const rowH = 36, tagW = 62;
          buckets.forEach((c, i) => {
            const y = top + i * rowH, hot = i === b;
            o += `<rect x="${pad}" y="${y + 2}" width="30" height="28" rx="6" fill="${hot ? ctx.color : 'var(--tint)'}"/>` + NX.label(pad + 15, y + 21, String(i), { size: 14, halo: false, fill: hot ? NX.onCol(ctx.color) : 'var(--ink)' });
            const fit = Math.max(1, Math.floor((W - pad * 2 - 44) / (tagW + 6)));
            const showN = c.length > fit ? fit - 1 : c.length;
            c.slice(0, showN).forEach((k, j) => {
              const x = pad + 40 + j * (tagW + 6), onWalk = s === 3 && hot && j < Math.ceil(walk * (chain.indexOf(fk) + 1 || chain.length));
              o += tag(x, y + 2, tagW, k, { fill: k === fk && s !== 3 ? ctx.color : onWalk ? NX.mix(ctx.color, '#ffffff', k === fk ? 0 : 0.6) : 'var(--sheet)', ink: k === fk && (s !== 3 || onWalk) ? NX.onCol(ctx.color) : 'var(--ink)' });
            });
            if (c.length > showN) o += NX.label(pad + 40 + showN * (tagW + 6) + 4, y + 21, `+${c.length - showN}`, { anchor: 'start', size: 14, fill: 'var(--red)' });
          });
          ctx.setH(top + m * rowH + (s >= 4 ? 80 : 16));
        }
        if (s >= 1 && wide) o += NX.arrow(modX + 90, rowY + 26, pad + b * ((W - 2 * pad) / m) + (W - 2 * pad) / m / 2, top - 30, { color: ctx.color, curve: -20 });
      } else {
        ctx.setH(wide ? 120 : 170);
        if (wide) o += NX.crane(W - 90, 70, { scale: 1.6 }) + NX.bubble(W - 330, 14, 200, 'Same key in, same number out.', { px: W - 120, py: 56 });
      }

      /* --- load factor meter --- */
      if (s >= 4) {
        const lf = keys.length / m, y = ctx.h - (wide ? 44 : 52), mw = Math.min(360, W - 2 * pad - 150);
        o += NX.label(pad, y + 4, `Load ${keys.length}/${m} = ${lf.toFixed(2)}`, { anchor: 'start', size: 15 });
        o += `<rect x="${pad + 150}" y="${y - 10}" width="${mw}" height="14" rx="7" fill="var(--tint)" stroke="var(--line)"/><rect x="${pad + 150}" y="${y - 10}" width="${mw * Math.min(1, lf / 1.5)}" height="14" rx="7" fill="${lf > 0.75 ? 'var(--red)' : 'var(--good)'}"/><line x1="${pad + 150 + mw * 0.5}" y1="${y - 16}" x2="${pad + 150 + mw * 0.5}" y2="${y + 10}" stroke="var(--ink)" stroke-width="2"/>`;
        o += NX.label(pad + 150 + mw * 0.5, y + 26, '0.75', { size: 13, fill: 'var(--mute)' });
      }

      ctx.draw(o);
      const pos = chain.indexOf(fk);
      if (s === 0) ctx.say(`"${fk}" hashes to ${h}.`);
      else if (s === 1) ctx.say(`"${fk}" → ${h} mod ${m} = bucket ${b}.`);
      else if (s === 2) ctx.say(`${keys.length} keys in ${m} buckets. Bucket ${b} holds ${chain.length} key${chain.length === 1 ? '' : 's'}${chain.length > 1 ? ': a collision' : ''}.`);
      else if (s === 3) ctx.say(pos >= 0 ? `Found "${fk}" in bucket ${b} after ${pos + 1} comparison${pos ? 's' : ''}.` : `"${fk}" is not here: bucket ${b} checked with ${chain.length} comparison${chain.length === 1 ? '' : 's'}.`);
      else ctx.say(m === 16 ? `Load passed 0.75, so the table grew to 16 buckets and rehashed every key.` : `Load is ${(keys.length / m).toFixed(2)}: under the limit, no resize yet.`);
    }

    return {
      render: paint,
      onStep(i) { if (i === 3) animateWalk(); else walk = 1; },
    };
  },
});

/* ------------------------------------------------------------------ dsa.complexity */
NX.register({
  id: 'dsa.complexity',
  title: 'How Big-O predicts the cost of a bigger input',
  hook: 'Three paper workshops take the same order of n parts. One lays a single row of work blocks, one builds a low wall, one fills a whole square, and only the square buries you as orders grow.',
  steps: [
    { t: 'Count steps, not seconds', x: 'A loop that looks at each of the n items once does n steps: one row of n blocks. Counting steps instead of seconds gives an answer that holds on any machine.' },
    { t: 'Halving rounds: n log n', x: 'Merge sort halves the list until every piece holds one item, which takes log₂ n rounds, and each round touches all n items. Its work is a wall n blocks wide and log₂ n rows tall.' },
    { t: 'Every pair: n squared', x: 'Comparing every item with every other item fills an n by n square. The chart plots the size of all three piles for every n up to 32.' },
    { t: 'Double n and compare', x: 'The dashed outline is each pile for half as many items. Doubling n doubles the row, a little more than doubles the wall and makes the square four times bigger. Big-O names exactly that growth.' },
    { t: 'Big-O drops the constants', x: 'Real code costs a constant times its growth term, like 3n or n²/2. Big-O keeps only the growth term, because for big enough n it decides the winner. O(1) means the cost does not grow with n, not that it is small.' },
  ],
  brk: { label: 'make the O(n) code do 20 steps per item', x: 'The linear code now costs 20n. Below n = 20 the "slower" O(n²) code does fewer steps, because n² is smaller than 20n there; past 20 the linear code wins for good. Big-O says who wins eventually, not who wins at your input size.' },
  mount(ctx) {
    const C = 20, MAXN = 32, lg = Math.log2;
    let n = 16, grow = 1;
    ctx.slider('Items n', 2, MAXN, n, (v) => { n = v; ctx.redraw(); }, { step: 2 });
    const kinds = () => [
      { nm: ctx.broken ? '20n' : 'O(n)', sub: ctx.broken ? '20 steps per item' : 'look at each item once', rows: () => (ctx.broken ? C : 1), col: NX.PALETTE[3], lab: ctx.broken ? '20n' : 'n' },
      { nm: 'O(n log n)', sub: 'halve, then merge', rows: (m) => lg(m), col: ctx.color, lab: 'n log n' },
      { nm: 'O(n²)', sub: 'compare every pair', rows: (m) => m, col: NX.PALETTE[0], lab: 'n²' },
    ];
    const cost = (p, m) => m * p.rows(m);

    /* a pile of work blocks: m wide, rows tall (rows may be fractional), anchored at its bottom (up) or top */
    function pile(x, y, m, rows, cell, col, up, ghost) {
      const w = r1(m * cell), h = r1(rows * cell * (ghost ? 1 : grow)), t = r1(up ? y - h : y);
      if (ghost) return h > 0 ? `<rect x="${x}" y="${t}" width="${w}" height="${h}" fill="none" stroke="var(--ink)" stroke-width="2" stroke-dasharray="5 4"/>` : '';
      if (h < 0.5) return '';
      let d = '';
      for (let i = 1; i < m; i++) d += `M${r1(x + i * cell)},${t}v${h}`;
      for (let r = 1; r < rows * grow; r++) d += `M${x},${r1(up ? y - r * cell : y + r * cell)}h${w}`;
      return `<rect x="${x + 3}" y="${t + 3}" width="${w}" height="${h}" fill="var(--shade)"/><rect x="${x}" y="${t}" width="${w}" height="${h}" fill="${col}"/>` +
        `<path d="${d}" stroke="var(--sheet)" stroke-opacity=".75" stroke-width="1.2" fill="none"/><rect x="${x}" y="${t}" width="${w}" height="${h}" fill="none" stroke="var(--ink)" stroke-width="1.5"/>`;
    }

    function chart(x, y, w, h, P) {
      const ymax = ctx.broken ? 700 : 400, L = x + 44, R = x + w - 14, T = y + 28, B = y + h - 26;
      const X = (v) => r1(L + (v / MAXN) * (R - L)), Y = (v) => r1(B - (v / ymax) * (B - T));
      let o = NX.sheet(x, y, w, h, { stroke: 'var(--line)', r: 8 });
      if (ctx.broken) o += `<rect x="${L}" y="${T}" width="${r1(X(C) - L)}" height="${B - T}" fill="var(--red)" opacity=".13"/>` + NX.label((L + X(C)) / 2, Y(ymax * 0.84), 'n² cheaper', { size: 13, fill: 'var(--red)' });
      o += `<path d="M${L},${T - 8} V${B} H${R + 6}" fill="none" stroke="var(--ink)" stroke-width="1.5"/>`;
      o += NX.label(L + 6, y + 18, 'steps', { anchor: 'start', size: 13, fill: 'var(--mute)' }) + NX.label(L - 6, T + 5, String(ymax), { anchor: 'end', size: 13, fill: 'var(--mute)' });
      o += NX.label(L, B + 18, '0', { size: 13, fill: 'var(--mute)' }) + NX.label(R, B + 18, String(MAXN), { size: 13, fill: 'var(--mute)' }) + NX.label((L + R) / 2, B + 18, 'items n', { size: 13, fill: 'var(--mute)' });
      o += `<line x1="${X(n)}" y1="${T}" x2="${X(n)}" y2="${B}" stroke="var(--ink)" stroke-width="1.5" stroke-dasharray="4 4"/>`;
      P.forEach((p) => {
        const pts = []; let ex = null;
        for (let v = 1; v <= MAXN + 1e-9; v += 0.25) {
          const c = cost(p, v);
          if (c > ymax) { let a = v - 0.25, b = v; for (let k = 0; k < 24; k++) { const md = (a + b) / 2; if (cost(p, md) > ymax) b = md; else a = md; } pts.push(`${X(a)},${T}`); ex = a; break; }
          pts.push(`${X(v)},${Y(c)}`);
        }
        o += `<polyline points="${pts.join(' ')}" fill="none" stroke="${p.col}" stroke-width="3.5" stroke-linejoin="round" stroke-linecap="round"/>`;
        o += ex != null ? NX.label(X(ex) + (ctx.broken ? -7 : 7), T + 16, p.lab, { anchor: ctx.broken ? 'end' : 'start', size: 14 })
          : NX.label(R - 2, Y(cost(p, MAXN)) + (ctx.broken ? 22 : -10), p.lab, { anchor: 'end', size: 14 });
        const cv = cost(p, n);
        if (cv <= ymax) o += `<circle cx="${X(n)}" cy="${Y(cv)}" r="5" fill="${p.col}" stroke="var(--ink)" stroke-width="1.5"/>`;
      });
      if (ctx.broken) o += `<circle cx="${X(C)}" cy="${Y(C * C)}" r="6" fill="var(--red)"/>` + NX.label(X(C) + 9, Y(C * C) + 20, 'n = 20', { anchor: 'start', size: 13, fill: 'var(--red)' });
      return o;
    }

    function paint() {
      const W = ctx.w, s = ctx.step, wide = W >= NX.WIDE, pad = wide ? 28 : 14, half = n / 2;
      const K = kinds(), P = K.slice(0, s === 0 ? 1 : s === 1 ? 2 : 3), showChart = s >= 2;
      const ratio = (p) => (cost(p, half) > 0 ? '×' + fmt1(cost(p, n) / cost(p, half)) : '');
      let o = '';
      if (wide) {
        const cw = showChart ? 270 : 0, gap = 28;
        const slotW = (W - 2 * pad - (cw ? cw + 36 : 0) - (P.length - 1) * gap) / P.length;
        const maxR = Math.max(...P.map((p) => p.rows(MAXN)));
        const cell = Math.min(s === 0 ? 22 : 28, slotW / MAXN, 230 / maxR);
        const top = 46, base = top + maxR * cell;
        P.forEach((p, i) => {
          const x = pad + i * (slotW + gap), hgt = p.rows(n) * cell * grow;
          o += pile(x, base, n, p.rows(n), cell, p.col, true);
          if (s >= 3) o += pile(x, base, half, p.rows(half), cell, p.col, true, true) + NX.label(x + (n * cell) / 2, base - hgt - 10, ratio(p), { size: 15 });
          else if (i === 1) o += NX.label(x, base - hgt - 10, `log₂ ${n} ${Number.isInteger(lg(n)) ? '=' : '≈'} ${fmt1(lg(n))} rounds`, { anchor: 'start', size: 14, fill: 'var(--mute)' });
          o += NX.label(x, base + 24, `${p.nm}: ${Math.round(cost(p, n))} steps`, { anchor: 'start', size: 15 });
          o += NX.label(x, base + 44, p.sub, { anchor: 'start', size: 13, fill: 'var(--mute)' });
        });
        if (showChart) o += chart(W - pad - cw, top - 30, cw, maxR * cell + 30 + 50, P);
        if (s === 0) o += NX.bubble(W - 300, 10, 250, 'Double the items, double the steps.', { px: W - 270, py: 84 }) + NX.crane(W - 262, 108, { scale: 1.4 });
        ctx.setH(Math.max(base + 58, s === 0 ? 132 : 0));
      } else {
        const cell = s >= 2 ? 8 : 10; let y = 6;
        P.forEach((p) => {
          o += NX.label(pad, y + 16, `${p.nm}: ${Math.round(cost(p, n))} steps`, { anchor: 'start', size: 14 });
          if (s >= 3 || (s >= 1 && p === K[1])) o += NX.label(W - pad, y + 16, s >= 3 ? ratio(p) : `${fmt1(lg(n))} rounds`, { anchor: 'end', size: 14, fill: s >= 3 ? 'var(--ink)' : 'var(--mute)' });
          y += 26;
          o += pile(pad, y, n, p.rows(n), cell, p.col, false);
          if (s >= 3) o += pile(pad, y, half, p.rows(half), cell, p.col, false, true);
          y += Math.max(1, p.rows(n)) * cell + 12;
        });
        if (showChart) { o += chart(pad, y + 4, W - 2 * pad, 176, P); y += 188; }
        if (s === 0) { o += NX.bubble(pad + 58, y + 4, W - 2 * pad - 58, 'Double the items, double the steps.', { px: pad + 40, py: y + 64 }) + NX.crane(pad + 22, y + 78, { scale: 1.3 }); y += 92; }
        ctx.setH(y + 6);
      }
      ctx.draw(o);
      const [a, b, c] = K.map((p) => Math.round(cost(p, n))), L = lg(n), eq = Number.isInteger(L) ? '=' : '≈';
      if (s === 0) ctx.say(ctx.broken ? `n = ${n}: 20 steps for each item, ${a} steps in all.` : `n = ${n}: one look per item, ${a} steps.`);
      else if (s === 1) ctx.say(`n = ${n}: log₂ ${n} ${eq} ${fmt1(L)} rounds × ${n} items ${eq} ${b} steps.`);
      else if (s === 2) ctx.say(`n = ${n}: ${a}, ${b} and ${c} steps. The square is ${fmt1(c / b)}× the wall.`);
      else if (s === 3) ctx.say(`n ${half} → ${n}: ${K[0].lab} ${ratio(K[0])}, n log n ${ratio(K[1]) || 'from 0'}, n² ${ratio(K[2])}.`);
      else if (!ctx.broken) ctx.say(`n = ${n}: ${a}, ${b} and ${c} steps. At n = 1,000,000 that becomes 1 million, about ${Math.round(Math.log2(1e6))} million and 1 trillion.`);
      else if (n < C) ctx.say(`n = ${n}: 20n = ${a} steps but n² = ${c}. The O(n²) code wins everywhere below n = 20.`);
      else if (n === C) ctx.say(`n = 20: both cost 400 steps. This is the crossover.`);
      else ctx.say(`n = ${n}: 20n = ${a}, n² = ${c}. Past n = 20 the O(n) code wins, and the gap keeps growing.`);
    }

    return {
      render: paint,
      onStep() { grow = 0; ctx.tween(700, (t) => { grow = NX.ease(t); paint(); }); },
    };
  },
});

/* ------------------------------------------------------------------ dsa.linear */
NX.register({
  id: 'dsa.linear',
  title: 'Why arrays jump and linked lists splice',
  hook: 'An array is a row of numbered theatre seats: you walk straight to seat 5. A linked list is a treasure hunt: each note tells you where the next note is hidden.',
  steps: [
    { t: 'An array: numbered seats in one block', x: 'The values sit side by side in one block of memory, 8 bytes each. Seat i lives at start + i × 8, so any index costs one sum and one jump: O(1).' },
    { t: 'A linked list: a treasure hunt', x: 'Each note holds a value and the address of the next note, and notes can sit anywhere in memory. To reach item i you follow i next pointers from the head: O(n).' },
    { t: 'Insert at the front', x: 'To fill seat 0, the array must first move every value one seat to the right: n moves. The list writes just two pointers: the new note points at the old head, then head points at the new note.' },
    { t: 'Stacks and queues are rules about ends', x: 'A stack adds and removes at the same end, so it hands back the newest value; the end of an array does that with no shifting. A queue adds at the back and removes at the front, so it hands back the oldest; a list with a tail pointer does both in O(1).' },
    { t: 'Neighbours load together', x: 'The processor fetches memory in 64-byte cache lines, 8 seats at a time, so scanning an array needs few fetches. Each note can sit in a different line. That is why arrays usually win in practice despite their slow front insert.' },
  ],
  brk: { label: 'lose one next pointer', x: 'The third note’s next pointer is overwritten with null, so every note after it floats away. Nothing points to them any more: the list looks shorter, those values cannot be reached, and in C their memory leaks. An array has no links to lose.' },
  mount(ctx) {
    const BASE = ['ant', 'bee', 'cat', 'dog', 'eel', 'fox'], POOL = ['emu', 'owl', 'koi'], CAP = 10, CUT = 2;
    const ADDR = { ant: 5216, bee: 2176, cat: 7344, dog: 3920, eel: 6128, fox: 2864, yak: 4512, emu: 6800, owl: 3344, koi: 7856 };
    const SLOT_W = { owl: 0, yak: 1, bee: 2, dog: 3, fox: 4, emu: 5, ant: 6, cat: 7, koi: 8, eel: 9 };
    const SLOT_N = { yak: 0, ant: 1, cat: 2, bee: 3, dog: 4, eel: 5, emu: 6, fox: 7, owl: 8, koi: 9 };
    let user = [], idx = 3, slide = 1, note = '';
    const vals = () => user.slice().reverse().concat(ctx.step >= 2 ? ['yak'] : [], BASE);
    ctx.slider('Index', 0, 9, idx, (v) => { idx = v; ctx.redraw(); });
    ctx.button('Insert at front', () => {
      if (ctx.step < 2) { ctx.go(2); return; }
      if (user.length >= POOL.length) { note = 'All 10 seats are full: a real array would now copy itself into a bigger block.'; ctx.redraw(); return; }
      user.push(POOL[user.length]); animate();
    });
    ctx.button('Reset', () => { user = []; note = ''; ctx.redraw(); });
    function animate() { slide = 0; ctx.tween(900, (t) => { slide = NX.ease(t); paint(); }); }

    function noteCard(x, y, w, h, v, nxt, o = {}) {
      const pw = Math.min(54, w * 0.48);
      return `<g${o.tf ? ` transform="${o.tf}"` : ''}${o.op != null ? ` opacity="${o.op}"` : ''}>` + NX.sheet(x, y, w, h, { fill: o.fill || 'var(--sheet)', stroke: o.stroke || 'var(--line)', dash: o.dash, r: 5 }) +
        NX.label(x + (w - pw) / 2, y + h / 2 + 5, v, { size: 15, halo: false, fill: inkOn(o.fill) }) +
        `<rect x="${r1(x + w - pw)}" y="${y + 4}" width="${r1(pw - 4)}" height="${h - 8}" rx="4" fill="var(--tint)"/>` +
        NX.label(x + w - pw / 2 - 2, y + h / 2 + 5, nxt, { size: 13, halo: false, fill: nxt === 'null' ? 'var(--red)' : 'var(--ink)' }) + '</g>';
    }
    /* attach points for a pointer arrow from note a to note b */
    function link(a, b) {
      if (Math.abs(b.y - a.y) < a.h) return b.x > a.x ? [a.x + a.w - 4, a.y + a.h / 2, b.x - 2, b.y + b.h / 2, 14] : [a.x + 4, a.y + a.h / 2, b.x + b.w + 2, b.y + b.h / 2, 14];
      if (Math.abs(b.x - a.x) < 30 && Math.abs(b.y - a.y) > 2.2 * a.h) return [a.x + 2, a.y + a.h / 2, b.x - 2, b.y + b.h / 2, b.y < a.y ? -26 : 26];
      const sx = a.x + a.w - 24;
      return b.y > a.y ? [sx, a.y + a.h, b.x + b.w / 2, b.y - 4, 14] : [sx, a.y, b.x + b.w / 2, b.y + b.h + 4, 14];
    }

    function paint() {
      const W = ctx.w, s = ctx.step, wide = W >= NX.WIDE, pad = wide ? 28 : 14, V = vals(), len = V.length, i = Math.min(idx, len - 1);
      const br = ctx.broken, reach = br ? Math.min(len, CUT + 1) : len;
      let o = '';
      /* ---- the array: seats in one block ---- */
      const sg = wide ? 6 : 3, sw = wide ? Math.min(84, (W - 2 * pad - 9 * sg) / CAP) : (W - 2 * pad - 9 * sg) / CAP;
      const ax = (k) => pad + k * (sw + sg), ay = wide ? 76 : 70, sh = wide ? 44 : 36;
      const aNote = s <= 1 ? `seat ${i} → 1024 + ${i} × 8 = ${1024 + 8 * i}` : s === 2 ? `insert at front: ${len - 1} values moved right` : s === 3 ? 'as a stack: push and pop at the top' : '8 seats share one 64-byte cache line';
      o += NX.label(pad, wide ? 24 : 18, wide ? 'Array: one block of memory, 8 bytes a seat' : 'Array: one block, 8 bytes a seat', { anchor: 'start', size: wide ? 16 : 14 });
      o += NX.label(wide ? W - pad : pad, wide ? 24 : 40, aNote, { anchor: wide ? 'end' : 'start', size: wide ? 15 : 13, fill: s <= 1 ? 'var(--ink)' : 'var(--mute)' });
      const animIns = slide < 1 && s >= 2;
      for (let k = 0; k < CAP; k++) {
        const hot = s <= 1 && k === i;
        o += NX.label(ax(k) + sw / 2, ay - 8, String(k), { size: 13, fill: hot ? 'var(--ink)' : 'var(--mute)' });
        if (k >= len) { o += `<rect x="${r1(ax(k))}" y="${ay}" width="${r1(sw)}" height="${sh}" rx="4" fill="none" stroke="var(--line)" stroke-width="2" stroke-dasharray="5 4"/>`; continue; }
        const xk = animIns && k > 0 ? ax(k - 1 + slide) : ax(k), yk = animIns && k === 0 ? ay - (1 - slide) * 40 : ay;
        const fill = hot || (s === 2 && k === 0) ? ctx.color : s === 3 && k === len - 1 ? NX.mix(ctx.color, '#ffffff', 0.55) : 'var(--sheet)';
        o += NX.sheet(xk, yk, sw, sh, { fill, stroke: hot ? 'var(--ink)' : 'var(--line)', r: 4, op: animIns && k === 0 ? slide : null });
        o += NX.label(xk + sw / 2, yk + sh / 2 + 5, V[k], { size: wide ? 15 : 13, halo: false, fill: inkOn(fill) });
        if (wide) o += NX.label(ax(k) + sw / 2, ay + sh + 20, String(1024 + 8 * k), { size: 13, fill: 'var(--mute)' });
      }
      if (s <= 1 && wide) o += NX.arrow(W - pad - 120, 34, ax(i) + sw / 2, ay - 26, { color: ctx.color, curve: 12 });
      if (s === 2 && len > 1) o += NX.arrow(ax(0) + sw / 2, ay + sh + (wide ? 40 : 10), ax(len - 1) + sw / 2, ay + sh + (wide ? 40 : 10), { color: 'var(--red)', curve: -10, width: 2 });
      if (s === 3 && len < CAP) o += `<rect x="${r1(ax(len))}" y="${ay}" width="${r1(sw)}" height="${sh}" rx="4" fill="${ctx.color}" opacity=".3" stroke="var(--ink)" stroke-dasharray="4 3"/>` + NX.label(ax(len) + sw / 2, ay + sh / 2 + 5, 'owl', { size: wide ? 15 : 13, halo: false, fill: 'var(--mute)' }) + (wide ? NX.label(ax(len) + sw / 2, ay + sh + 20, 'push, pop', { size: 13 }) : '');
      if (s === 4) for (let l = 0; l * 8 < CAP; l++) {
        const x0 = ax(l * 8), x1 = ax(Math.min(CAP, l * 8 + 8) - 1) + sw, yb = ay + sh + (wide ? 30 : 8);
        o += `<path d="M${r1(x0)},${yb} v8 h${r1(x1 - x0)} v-8" fill="none" stroke="${l * 8 < len ? ctx.color : 'var(--line)'}" stroke-width="3"/>`;
      }

      /* ---- the linked list: notes anywhere ---- */
      const top = ay + sh + (wide ? 70 : 44);
      const gut = wide ? 90 : 22, cols = wide ? 5 : 2, colW = (W - 2 * pad - gut) / cols, nw = wide ? 132 : colW - 16, nh = wide ? 40 : 34, rowH = wide ? 100 : 62;
      const lNote = s === 1 ? `item ${i}: follow ${i} pointer${i === 1 ? '' : 's'}` : s === 2 ? 'insert at front: 2 pointer writes' : s === 3 ? 'as a queue: enqueue at tail, dequeue at head' : s === 4 ? `${len} notes, up to ${len} cache lines` : 'each note: a value and the next address';
      o += NX.label(pad, top, wide ? 'Linked list: notes anywhere in memory' : 'Linked list: notes anywhere', { anchor: 'start', size: wide ? 16 : 14 });
      o += NX.label(wide ? W - pad : pad, wide ? top : top + 20, lNote, { anchor: wide ? 'end' : 'start', size: wide ? 15 : 13, fill: 'var(--mute)' });
      const gy = top + (wide ? 34 : 50);
      const box = (v) => {
        const sl = wide ? SLOT_W[v] : SLOT_N[v], c = sl % cols, r = Math.floor(sl / cols), jit = ((sl * 37) % 11) - 5;
        return { x: r1(pad + gut + c * colW + (colW - nw) / 2 + jit), y: gy + 16 + r * rowH + jit, w: nw, h: nh };
      };
      const B = V.map(box), float = (k) => br && k > CUT;
      const tf = (k) => (float(k) ? `translate(${B[k].x + nw / 2 > W / 2 ? -6 : 6},-5) rotate(${k % 2 ? 3 : -3} ${B[k].x + nw / 2} ${B[k].y + nh / 2})` : '');
      const walk = s === 1 ? Math.min(i, reach - 1) : -1;
      /* pointers first, so notes sit on top of them */
      for (let k = 0; k < len - 1; k++) {
        if (br && k === CUT) continue;
        const [x1, y1, x2, y2, cv] = link(B[k], B[k + 1]), on = k < walk;
        o += `<g${float(k + 1) ? ' opacity=".35"' : ''}>` + NX.arrow(x1, y1, x2, y2, { color: on ? ctx.color : 'var(--ink)', width: on ? 4 : 2, curve: cv }) + '</g>';
      }
      const hx = wide ? pad : pad + 2, hy = wide ? gy + 40 : top - 36 + 52;
      if (wide) o += NX.box(hx, hy, 60, 30, 'head', { size: 14, fill: 'var(--tint)' }) + NX.arrow(hx + 62, hy + 15, B[0].x - 3, B[0].y + nh / 2, { color: ctx.color, width: 3, curve: -10 }) + (s === 3 ? NX.label(hx, hy + 50, 'dequeue', { anchor: 'start', size: 13 }) : '');
      V.forEach((v, k) => {
        const nxt = k === len - 1 || (br && k === CUT) ? 'null' : '→' + ADDR[V[k + 1]];
        const hotN = (s === 1 && k <= walk) || (s === 2 && k === 0) || (s === 3 && (k === 0 || k === len - 1));
        const fill = hotN ? (s === 3 ? NX.mix(ctx.color, '#ffffff', 0.55) : ctx.color) : 'var(--sheet)';
        o += `<g${float(k) ? ` transform="${tf(k)}" opacity=".45"` : ''}${animIns && k === 0 ? ` opacity="${r1(slide)}"` : ''}>` + NX.label(B[k].x + 2, B[k].y - 6, String(ADDR[v]), { anchor: 'start', size: 13, fill: 'var(--mute)' }) +
          noteCard(B[k].x, B[k].y, nw, nh, v, nxt, { fill, stroke: float(k) ? 'var(--red)' : hotN ? 'var(--ink)' : 'var(--line)', dash: float(k) ? '5 4' : null }) + '</g>';
        if (s === 4 && !float(k)) o += `<rect x="${B[k].x - 5}" y="${B[k].y - 24}" width="${nw + 10}" height="${nh + 29}" rx="7" fill="none" stroke="${ctx.color}" stroke-width="2" stroke-dasharray="6 4"/>`;
      });
      if (!wide) o += NX.label(B[0].x + nw - 2, B[0].y - 6, 'head', { anchor: 'end', size: 13 });
      if (s === 3) { const t = B[len - 1]; o += `<g${float(len - 1) ? ` transform="${tf(len - 1)}"` : ''}>` + NX.label(t.x + nw - 2, t.y + nh + 18, wide ? 'tail: enqueue here' : 'tail', { anchor: 'end', size: 13 }) + '</g>'; }
      if (br && len > CUT + 1) {
        const c = B[CUT]; o += NX.crack(c.x + nw - 4, c.y + nh - 2, 0.5);
        o += NX.label(W / 2, Math.max(...B.map((b) => b.y)) + nh + 24, `${plural(len - CUT - 1, 'note')} cut loose: unreachable`, { size: 14, fill: 'var(--red)' });
      }
      ctx.setH(gy + 16 + (Math.max(...B.map((b) => b.y)) - gy - 16) + nh + (wide ? 36 : 32));
      ctx.draw(o);

      if (note) { ctx.say(note); note = ''; return; }
      if (s === 0) ctx.say(`Index ${i}: the array computes 1024 + ${i} × 8 = ${1024 + 8 * i} and jumps there. One step, whatever the index.`);
      else if (s === 1) ctx.say(br && i > CUT ? `Index ${i}: the walk hits null after ${CUT + 1} notes, so "${V[i]}" cannot be reached at all.` : `Index ${i}: the array jumps in 1 step; the list follows ${plural(i, 'next pointer')} from the head.`);
      else if (s === 2) ctx.say(`Inserted "${V[0]}" at the front: the array moved ${plural(len - 1, 'value')} one seat right; the list wrote 2 pointers.`);
      else if (s === 3) ctx.say(br ? `Dequeue from the head reaches ${reach} values, then null. The tail still points at "${V[len - 1]}", stranded with ${len - reach - 1} others nobody can dequeue.` : `Push "owl" then pop: the stack hands back "owl", the newest. Enqueue "owl" then dequeue: the queue hands back "${V[0]}", the oldest.`);
      else ctx.say(br ? `The scan stops at null after ${reach} notes: ${plural(len - reach, 'value')} unreachable, their memory leaked.` : `Scanning ${len} values: the array touches ${plural(Math.ceil(len / 8), 'cache line')}, the list ${len}, one per note.`);
    }

    return { render: paint, onStep(k) { if (k === 2) animate(); else slide = 1; } };
  },
});

/* ------------------------------------------------------------------ dsa.trees */
NX.register({
  id: 'dsa.trees',
  title: 'How a balanced tree keeps search at log n',
  hook: 'A sorting tree of paper tags: at every tag, smaller keys hang to the left and larger keys to the right, so each question drops you one level closer.',
  steps: [
    { t: 'Smaller left, larger right', x: 'A binary search tree keeps one rule at every node: everything in its left subtree is smaller and everything in its right subtree is larger. A new key walks down, turning left or right at each node, and hangs where the path runs out.' },
    { t: 'Search asks one question per level', x: 'To find a key, compare it with the node and go left or right. Each comparison drops one level, so a search costs the height of the tree, not the number of keys.' },
    { t: 'In order, it reads sorted', x: 'Visit the left subtree, then the node, then the right subtree, and the keys come out sorted. That is exactly the order of the tags from left to right.' },
    { t: 'A rotation fixes a lean', x: 'Two more keys, 84 and 88, make one node lean: its right side is two levels taller than its left. An AVL tree rotates there. The middle key moves up, the leaning node becomes its child, and the left-to-right order does not change.' },
    { t: 'Sorted input, still short', x: 'Now feed every key in sorted order, the worst case for a plain search tree. The AVL tree rotates whenever a node leans by two, and its height stays close to log₂ n.' },
  ],
  brk: { label: 'turn balancing off, insert sorted keys', x: 'Each new key is larger than every key before it, so it always goes right. The tree becomes a chain as tall as the number of keys, and a search walks it like a linked list: O(n), not O(log n).' },
  mount(ctx) {
    const BASE = [50, 30, 70, 20, 40, 60, 80], RUN = [84, 88], MAX = 12;
    let user = [], focus = 40, mv = 1, note = '';
    const H = (t) => (t ? t.h : 0), up = (t) => { t.h = 1 + Math.max(H(t.l), H(t.r)); return t; };
    const rotR = (t) => { const l = t.l; t.l = l.r; l.r = t; up(t); return up(l); };
    const rotL = (t) => { const r = t.r; t.r = r.l; r.l = t; up(t); return up(r); };
    function ins(t, k, bal, log) {
      if (!t) return { k, l: null, r: null, h: 1 };
      if (k < t.k) t.l = ins(t.l, k, bal, log); else if (k > t.k) t.r = ins(t.r, k, bal, log); else return t;
      up(t);
      if (!bal) return t;
      const b = H(t.l) - H(t.r);
      if (b > 1) { if (k > t.l.k) { t.l = rotL(t.l); log.push(t.l.k); } log.push(t.k); return rotR(t); }
      if (b < -1) { if (k < t.r.k) { t.r = rotR(t.r); log.push(t.r.k); } log.push(t.k); return rotL(t); }
      return t;
    }
    const build = (ks, bal) => { const log = []; let t = null; ks.forEach((k) => { t = ins(t, k, bal, log); }); return { t, log }; };
    const layout = (t) => { const P = {}, E = []; (function walk(n, d, p) { if (!n) return; if (p) E.push([p.k, n.k]); walk(n.l, d + 1, n); P[n.k] = { d, h: n.h }; walk(n.r, d + 1, n); })(t, 0, null); return { P, E }; };
    const pathTo = (t, k) => { const p = []; for (let n = t; n; n = k < n.k ? n.l : n.r) { p.push(n.k); if (n.k === k) return { p, found: true }; } return { p, found: false }; };
    const keys = () => [...new Set(BASE.concat(user, ctx.step >= 3 ? RUN : []))];
    const num = (v) => { const k = parseInt(v, 10); return k >= 1 && k <= 99 ? k : null; };

    ctx.input('Insert a key', 'key 1-99, e.g. 45', (v) => {
      const k = num(v); if (k == null) return;
      if (!keys().includes(k)) { if (keys().length >= MAX) note = `This demo holds ${MAX} keys. Press Reset to start again.`; else user.push(k); }
      focus = k; ctx.redraw();
    }, { button: 'Insert' });
    ctx.input('Find a key', 'find, e.g. 60', (v) => { const k = num(v); if (k == null) return; focus = k; if (ctx.step < 1) ctx.go(1); else ctx.redraw(); }, { button: 'Find' });
    ctx.button('Reset', () => { user = []; focus = 40; ctx.redraw(); });

    function paint() {
      const W = ctx.w, s = ctx.step, wide = W >= NX.WIDE, pad = wide ? 28 : 14, br = ctx.broken;
      const ks = keys(), sorted = ks.slice().sort((a, b) => a - b), nK = ks.length;
      const order = br || s === 4 ? sorted : ks, bal = !br && s >= 3;
      const { t, log } = build(order, bal), { P, E } = layout(t), height = H(t);
      const plain = s === 3 && !br ? layout(build(order, false).t).P : null, plainH = build(order, false).t.h;
      const target = br ? sorted[nK - 1] : focus, sp = pathTo(t, target);
      const ruler = 30, avail = W - 2 * pad - ruler, slot = Math.min(wide ? 84 : 44, avail / nK), x0 = pad + ruler + (avail - slot * nK) / 2;
      const levels = Math.max(height, plain ? Math.max(...Object.values(plain).map((p) => p.d + 1)) : 0);
      const lh = Math.min(wide ? 58 : 46, (wide ? 420 : 400) / levels), y0 = 34, r = wide ? 18 : Math.min(14, slot / 2 - 1);
      const X = (k) => x0 + (sorted.indexOf(k) + 0.5) * slot;
      const Y = (k) => { const d = plain && plain[k] ? NX.lerp(plain[k].d, P[k].d, mv) : P[k].d; return y0 + d * lh; };
      let o = '';
      /* level ruler: height is the real cost */
      if (s >= 1) for (let d = 0; d < height; d++) o += NX.label(pad + 8, y0 + d * lh + 5, String(d + 1), { size: 13, fill: 'var(--mute)' }) + `<line x1="${pad + 20}" y1="${r1(y0 + d * lh)}" x2="${W - pad}" y2="${r1(y0 + d * lh)}" stroke="var(--line)" stroke-dasharray="2 6"/>`;
      if (s >= 1) o += NX.label(pad, 14, 'level', { anchor: 'start', size: 13, fill: 'var(--mute)' });
      /* edges, highlighted along the search or insert path */
      const onPath = (a, b) => sp.p.includes(a) && sp.p.includes(b);
      E.forEach(([a, b]) => { const hot = onPath(a, b); o += `<line x1="${r1(X(a))}" y1="${r1(Y(a))}" x2="${r1(X(b))}" y2="${r1(Y(b))}" stroke="${hot ? ctx.color : 'var(--ink)'}" stroke-width="${hot ? 5 : 2}" stroke-linecap="round"/>`; });
      /* ghosts of where nodes sat before the rotation */
      if (plain) sorted.forEach((k) => { if (plain[k].d !== P[k].d) { const gy = y0 + plain[k].d * lh, ny = y0 + P[k].d * lh, dn = ny > gy ? 1 : -1; o += `<circle cx="${r1(X(k))}" cy="${r1(gy)}" r="${r}" fill="none" stroke="var(--mute)" stroke-width="1.5" stroke-dasharray="4 3"/>` + NX.label(X(k), gy + 5, String(k), { size: 13, fill: 'var(--mute)', halo: false }) + NX.arrow(X(k) - r - 5, gy + dn * (r - 2), X(k) - r - 5, ny - dn * (r - 4), { color: 'var(--red)', width: 2.5, head: 9 }); } });
      /* in-order strip */
      const stripY = y0 + (levels - 1) * lh + r + 30;
      if (s >= 2) sorted.forEach((k) => { o += `<line x1="${r1(X(k))}" y1="${r1(Y(k) + r)}" x2="${r1(X(k))}" y2="${stripY - 4}" stroke="var(--mute)" stroke-width="1" stroke-dasharray="2 4"/>` + NX.box(X(k) - slot / 2 + 3, stripY, slot - 6, 26, String(k), { size: 13, fill: 'var(--tint)', shadow: false }); });
      /* nodes */
      sorted.forEach((k) => {
        const hot = sp.p.includes(k), end = k === target && sp.found, rot = log.includes(k) && s >= 3 && !br;
        const fill = end ? ctx.color : hot ? NX.mix(ctx.color, '#ffffff', 0.6) : 'var(--sheet)';
        o += chip(X(k), Y(k), r, String(k), fill, { ring: rot ? 'var(--red)' : hot ? 'var(--ink)' : 'var(--line)', sw: rot ? 3 : 2, size: wide ? 15 : 13 });
        if (wide && s >= 3) o += NX.label(X(k) + r + 6, Y(k) - r + 4, 'h' + P[k].h, { anchor: 'start', size: 13, fill: 'var(--mute)' });
      });
      if (s === 0 && wide && sp.p.length > 1) sp.p.slice(0, -1).forEach((k, j) => { const nx = sp.p[j + 1]; o += NX.label((X(k) + X(nx)) / 2 + (nx < k ? -14 : 14), (Y(k) + Y(nx)) / 2 - 4, target < k ? '<' : '>', { size: 16, fill: 'var(--red)' }); });
      if (br) o += NX.label(W - pad, stripY - (s >= 2 ? 16 : -10), `height ${height} = number of keys`, { anchor: 'end', size: 15, fill: 'var(--red)' });
      else if (s >= 3) o += NX.label(W - pad, 16, s === 3 ? (log.length ? `rotation at ${log.join(', ')}` : 'no rotation needed') : `${plural(log.length, 'rotation')}, height ${height}`, { anchor: 'end', size: 14, fill: 'var(--red)' });
      ctx.setH(s >= 2 ? stripY + 40 : y0 + (levels - 1) * lh + r + 24);
      ctx.draw(o);

      if (note) { ctx.say(note); note = ''; return; }
      const steps = sp.p.map((k, j) => (j < sp.p.length - 1 || !sp.found ? `${target} ${target < k ? '<' : '>'} ${k}` : `${target} = ${k}`));
      if (br) ctx.say(`Balancing off, keys in sorted order: each went right. Height ${height} for ${nK} keys, so finding ${target} takes ${sp.p.length} comparisons.`);
      else if (s === 0) ctx.say(sp.p.length === 1 ? `${target} is the root.` : `Walk for ${target}: ${steps.join(', ')}. It hangs ${target < sp.p[sp.p.length - 2] ? 'left' : 'right'} of ${sp.p[sp.p.length - 2]}.`);
      else if (s === 1) ctx.say(`Find ${target}: ${plural(sp.p.length, 'comparison')} (${steps.join(', ')})${sp.found ? '' : ', then nothing: not in the tree'}. Height ${height}, so no search needs more than ${height}.`);
      else if (s === 2) ctx.say(`In order: ${sorted.join(' ')}. Sorted, because every left subtree is smaller and every right one larger.`);
      else if (s === 3) ctx.say(log.length ? `Rotation at ${log.join(' and ')}: some keys changed level, none changed left-to-right place. Height ${height} instead of ${plainH}.` : `No node leans by two, so no rotation was needed. Height ${height}.`);
      else ctx.say(`${nK} keys in sorted order: ${plural(log.length, 'rotation')}, height ${height} (log₂ ${nK} ≈ ${fmt1(Math.log2(nK))}). Without balancing the height would be ${nK}.`);
    }

    return {
      render: paint,
      onStep(i) { if (i === 3) { mv = 0; ctx.tween(1100, (t) => { mv = NX.ease(t); paint(); }); } else mv = 1; },
    };
  },
});

/* ------------------------------------------------------------------ dsa.heaps */
NX.register({
  id: 'dsa.heaps',
  title: 'How a heap hands you the smallest item fast',
  hook: 'A knockout tournament on paper: every parent has beaten its two children, so the champion, the smallest value, always stands on the top step.',
  steps: [
    { t: 'A tree packed into an array', x: 'The pyramid is stored level by level in a plain array, with no pointers. The children of slot i are slots 2i + 1 and 2i + 2, and its parent is (i − 1) / 2 rounded down. (This heap has nothing to do with heap memory; it just shares the name.)' },
    { t: 'Parents beat children, nothing more', x: 'The only rule: every parent is smaller than or equal to its children. Brothers and cousins can be in any order, so the array is not sorted. That partial order is cheap to keep and still puts the minimum on top.' },
    { t: 'Insert: add at the end, sift up', x: 'A new value goes into the first free slot, then swaps with its parent while it is smaller. It climbs at most one level per swap.' },
    { t: 'Pop: take the top, sift down', x: 'Remove the top value, move the last value up to the empty top, then swap it down with its smaller child until both children are larger. The new minimum ends up on top.' },
    { t: 'Why it is log n', x: 'A heap of n items has about log₂ n levels, and sift-up or sift-down moves one level per swap, so insert and pop are O(log n). Searching for an arbitrary value is still O(n): the heap only knows where the minimum is.' },
  ],
  brk: { label: 'skip sift-down after pop', x: 'Pop moves the last value to the top but never sifts it down. The top now holds a value that is not the minimum, so the next pop returns the wrong answer, and every later insert compares against a broken parent.' },
  mount(ctx) {
    const BASE = [3, 8, 5, 12, 9, 7, 6, 15, 13, 21], MAX = 15;
    let user = [], frame = 1, note = '';
    const demo = () => (ctx.step >= 2 || ctx.broken ? [['ins', 4]] : []).concat(ctx.step >= 3 || ctx.broken ? [['pop']] : []);
    function run() {
      const a = BASE.slice(); let last = null;
      demo().concat(user).forEach(([op, v]) => {
        if (op === 'ins') {
          if (a.length >= MAX) return;
          a.push(v); let i = a.length - 1; const tr = [i], fr = [a.slice()];
          while (i > 0) { const p = (i - 1) >> 1; if (a[p] <= a[i]) break; [a[p], a[i]] = [a[i], a[p]]; i = p; tr.push(i); fr.push(a.slice()); }
          last = { op, v, tr, fr, at: i, from: tr[0] };
        } else if (a.length) {
          const top = a[0], end = a.pop(); const tr = [0], fr = [];
          if (a.length) {
            a[0] = end; fr.push(a.slice()); let i = 0;
            while (!ctx.broken) { const l = 2 * i + 1, r = l + 1; let m = i; if (l < a.length && a[l] < a[m]) m = l; if (r < a.length && a[r] < a[m]) m = r; if (m === i) break; [a[m], a[i]] = [a[i], a[m]]; i = m; tr.push(i); fr.push(a.slice()); }
            last = { op, top, v: end, tr, fr, at: i };
          } else last = { op, top, v: null, tr: [], fr: [[]], at: -1 };
        }
      });
      return { a, last };
    }
    function play() { frame = 0; ctx.tween(1300, (t) => { frame = t; paint(); }); }
    ctx.input('Insert', 'value, e.g. 2', (v) => {
      const k = parseInt(v, 10); if (!(k >= 0 && k <= 99)) return;
      if (ctx.step < 2) { ctx.go(2); return; }
      if (run().a.length >= MAX) { note = `This demo heap holds ${MAX} items: pop one first.`; ctx.redraw(); return; }
      user.push(['ins', k]); play();
    }, { button: 'Insert', max: 3 });
    ctx.button('Pop min', () => { if (ctx.step < 3) { ctx.go(3); return; } user.push(['pop']); play(); }, { primary: true });
    ctx.button('Reset', () => { user = []; frame = 1; ctx.redraw(); });

    function paint() {
      const W = ctx.w, s = ctx.step, wide = W >= NX.WIDE, pad = wide ? 28 : 14, br = ctx.broken;
      const { a: fin, last } = run();
      const anim = last && last.fr && frame < 1 && last.fr.length > 1, fi = anim ? Math.min(last.fr.length - 1, Math.floor(frame * last.fr.length)) : -1;
      const a = anim ? last.fr[fi] : fin, n = a.length, levels = n ? Math.floor(Math.log2(n)) + 1 : 1;
      const showOp = last && ((s === 2 && last.op === 'ins') || (s >= 3 && last.op === 'pop') || user.length);
      const trail = showOp ? last.tr.slice(0, anim ? fi + 1 : last.tr.length) : [];
      const focus = s === 0 ? 1 : -1, kids = s === 0 ? [3, 4] : [];
      const min = n ? Math.min(...a) : null, badTop = n && a[0] !== min;
      const lh = wide ? 60 : 50, r = wide ? 20 : 15, top = 34;
      const lm = wide ? 60 : 20, pos = (i) => { const d = Math.floor(Math.log2(i + 1)), p = i - (2 ** d - 1), span = (W - 2 * pad - lm) / 2 ** d; return [pad + lm + (p + 0.5) * span, top + d * lh]; };
      let o = '';
      if (s >= 4) for (let d = 0; d < levels; d++) o += `<rect x="${pad}" y="${top + d * lh - r - 4}" width="${W - 2 * pad}" height="${2 * r + 8}" rx="${r + 4}" fill="var(--tint)" opacity=".7"/>` + NX.label(pad + 6, top + d * lh + 5, wide ? `level ${d}` : String(d), { anchor: 'start', size: 13, fill: 'var(--mute)' });
      for (let i = 1; i < n; i++) { const [x1, y1] = pos((i - 1) >> 1), [x2, y2] = pos(i), hot = trail.includes(i) && trail.includes((i - 1) >> 1); o += `<line x1="${r1(x1)}" y1="${y1}" x2="${r1(x2)}" y2="${y2}" stroke="${hot ? ctx.color : 'var(--ink)'}" stroke-width="${hot ? 5 : 2}"/>`; }
      for (let i = 0; i < n; i++) {
        const [x, y] = pos(i), moving = showOp && i === trail[trail.length - 1];
        const fill = moving || i === focus ? ctx.color : trail.includes(i) || kids.includes(i) ? NX.mix(ctx.color, '#ffffff', 0.6) : i === 0 && s === 1 ? NX.mix(ctx.color, '#ffffff', 0.6) : 'var(--sheet)';
        o += chip(x, y, r, String(a[i]), fill, { ring: br && i === 0 && badTop ? 'var(--red)' : br && a[i] === min && badTop ? 'var(--good)' : 'var(--line)', sw: br && (i === 0 || a[i] === min) && badTop ? 3.5 : 1.5, size: wide ? 16 : 14 });
        if (wide) o += NX.label(x + r + 4, y + r + 2, String(i), { anchor: 'start', size: 13, fill: 'var(--mute)' });
      }
      if (br && badTop) { const [x, y] = pos(0), mi = a.indexOf(min), [mx, my] = pos(mi); o += NX.crack(x - r - 18, y, 0.6) + (wide ? NX.label(x + r + 24, y - 8, 'not the min', { anchor: 'start', size: 13, fill: 'var(--red)' }) : NX.label(x, y - r - 7, 'not the min', { size: 13, fill: 'var(--red)' })) + NX.label(mx, my - r - 8, 'real min', { size: 13, fill: 'var(--good)' }); }
      if (showOp && last.op === 'pop' && !anim) { const [x, y] = pos(0); const px = wide ? x - 250 : x + 112; o += chip(px, y, r, String(last.top), 'var(--tint)', { ring: 'var(--ink)', sw: 2, dash: '3 3' }) + (wide ? NX.label(px - r - 6, y + 5, 'popped', { anchor: 'end', size: 13, fill: 'var(--mute)' }) + NX.arrow(x - r - (br && badTop ? 34 : 8), y, px + r + 6, y, { color: 'var(--mute)', width: 2, head: 8, dash: '4 4' }) : NX.label(px, y + r + 17, 'popped', { size: 13, fill: 'var(--mute)' }) + NX.arrow(x + r + 8, y, px - r - 6, y, { color: 'var(--mute)', width: 2, head: 8, dash: '4 4' })); }

      /* the same heap as an array */
      const ay = top + (levels - 1) * lh + r + (wide ? 56 : 46), perRow = wide ? MAX : 8, gap = 4;
      const cw = Math.min(wide ? 60 : 40, (W - 2 * pad - (perRow - 1) * gap) / perRow);
      let unsorted = -1; if (s === 1) for (let i = 0; i + 1 < n; i++) if (a[i] > a[i + 1]) { unsorted = i; break; }
      o += NX.label(pad, ay - 26, wide ? 'The same heap as an array: children of i at 2i + 1 and 2i + 2' : unsorted >= 0 ? `As an array it is not sorted: ${a[unsorted]} before ${a[unsorted + 1]}` : 'As an array: kids of i at 2i+1, 2i+2', { anchor: 'start', size: wide ? 15 : 13, fill: !wide && unsorted >= 0 ? 'var(--red)' : 'var(--ink)' });
      const cell = (i) => [pad + (i % perRow) * (cw + gap), ay + Math.floor(i / perRow) * 62];
      for (let i = 0; i < Math.max(n, wide ? MAX : 16); i++) {
        const [x, y] = cell(i);
        o += NX.label(x + cw / 2, y + 2, String(i), { size: 13, fill: 'var(--mute)' });
        if (i >= n) { if (i < MAX) o += `<rect x="${r1(x)}" y="${y + 8}" width="${r1(cw)}" height="34" rx="4" fill="none" stroke="var(--line)" stroke-dasharray="4 3" stroke-width="1.5"/>`; continue; }
        const hot = (showOp && i === trail[trail.length - 1]) || i === focus, soft = trail.includes(i) || kids.includes(i), bad = unsorted >= 0 && (i === unsorted || i === unsorted + 1);
        o += NX.box(x, y + 8, cw, 34, String(a[i]), { size: 15, fill: hot ? ctx.color : soft ? NX.mix(ctx.color, '#ffffff', 0.6) : 'var(--sheet)', stroke: bad ? 'var(--red)' : 'var(--line)', sw: bad ? 3 : 1.5, r: 4 });
      }
      if (s === 0) kids.forEach((c) => { const [x1, y1] = cell(focus), [x2] = cell(c); o += NX.arrow(x1 + cw / 2, y1 + 46, x2 + cw / 2, y1 + 48, { color: 'var(--ink)', width: 2, curve: 14, head: 8 }); });
      if (unsorted >= 0 && wide) { const [x, y] = cell(unsorted); o += NX.label(x + cw + gap / 2, y + 62, 'not sorted', { size: 13, fill: 'var(--red)' }); }
      ctx.setH(ay + Math.ceil(Math.max(n, wide ? MAX : 16) / perRow) * 62 + (s <= 1 ? 22 : 6));
      ctx.draw(o);

      if (note) { ctx.say(note); note = ''; return; }
      if (br && badTop) ctx.say(`Popped ${last && last.op === 'pop' ? last.top : 3} but skipped sift-down: the top holds ${a[0]} while ${min} is the smallest. The next pop returns ${a[0]}: wrong.`);
      else if (s === 0) ctx.say(`Slot 1 holds ${a[1]}. Its children are slots 2·1 + 1 = 3 and 2·1 + 2 = 4 (${a[3]} and ${a[4]}); its parent is slot 0 (${a[0]}).`);
      else if (s === 1) ctx.say(`Every parent ≤ its children, so ${a[0]} is on top. Yet the array is not sorted: ${a[unsorted]} sits before ${a[unsorted + 1]}.`);
      else if (showOp && last.op === 'ins') ctx.say(`Inserted ${last.v} at slot ${last.from}, then ${plural(last.tr.length - 1, 'swap')} up: it now sits in slot ${last.at}.`);
      else if (showOp && last.op === 'pop') ctx.say(last.v == null ? `Popped ${last.top}: the heap is now empty.` : `Popped ${last.top}. Moved ${last.v} from the end to the top, then ${plural(last.tr.length - 1, 'swap')} down: the top is now ${a[0]}.`);
      if (s === 4 && !(br && badTop)) ctx.say(`${n} items in ${plural(levels, 'level')}: any sift makes at most ${levels - 1} swaps. Finding a value like 13 can still mean checking all ${n} slots.`);
    }

    return { render: paint, onStep(i) { if (i === 2 || i === 3) play(); else frame = 1; } };
  },
});

/* ------------------------------------------------------------------ dsa.sorting */
NX.register({
  id: 'dsa.sorting',
  title: 'How merge sort and quicksort divide the work',
  hook: 'A deck of paper cards: merge sort tears it in half again and again down to single cards, then zips neighbouring piles back together in order.',
  steps: [
    { t: 'Split until each pile is one card', x: 'Merge sort cuts the deck in half, then cuts each half, until every pile holds one card. A single card is already sorted, and no comparison has been made yet.' },
    { t: 'Merging does the real work', x: 'To merge two sorted piles, compare their front cards and take the smaller, again and again. Each level of merging costs at most n comparisons, and there are about log₂ n levels: n log n in all.' },
    { t: 'Quicksort: a pivot splits the deck', x: 'Quicksort picks a pivot card, here the middle one, and partitions: smaller cards to its left, larger to its right. The pivot is now in its final place.' },
    { t: 'Recurse on each side', x: 'Each side is partitioned the same way around its own pivot. When pivots land near the middle, the depth of this recursion is about log₂ n, and quicksort also does about n log n comparisons.' },
    { t: 'The n log n floor', x: 'A deck of n cards has n! possible orders, and one comparison can at best halve the orders still possible. So any sort that only compares cards needs at least log₂ n! comparisons on its worst deck. Counting sort escapes the floor by counting key values instead of comparing.' },
  ],
  brk: { label: 'pick the first card as pivot on a sorted deck', x: 'On an already sorted deck the first card is always the smallest, so every partition peels off just one card. The recursion goes n levels deep and makes n(n − 1)/2 comparisons: quicksort’s O(n²) worst case. Merge sort does not care.' },
  mount(ctx) {
    let n = 8, seed = 7, sorted = false, reveal = 1;
    ctx.slider('Cards', 4, 10, n, (v) => { n = v; ctx.redraw(); });
    ctx.button('Shuffle', () => { seed = (seed * 48271) % 2147483647; sorted = false; ctx.redraw(); });
    ctx.button('Sorted deck', () => { sorted = true; ctx.redraw(); });
    function deck() {
      const rnd = NX.rng(seed); for (let i = 0; i < 5; i++) rnd();
      const pool = Array.from({ length: 40 }, (_, i) => i + 1);
      for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [pool[i], pool[j]] = [pool[j], pool[i]]; }
      const d = pool.slice(0, n);
      return sorted || ctx.broken ? d.sort((a, b) => a - b) : d;
    }
    /* merge sort: segments per depth, comparisons per depth */
    function merge(d) {
      const lvl = [], srt = {}; let D = 0, total = 0;
      (function ms(lo, hi, dep) {
        D = Math.max(D, dep);
        if (hi - lo <= 1) { srt[lo + ',' + hi] = d.slice(lo, hi); return srt[lo + ',' + hi]; }
        const mid = lo + ((hi - lo) >> 1), A = ms(lo, mid, dep + 1), B = ms(mid, hi, dep + 1), out = []; let i = 0, j = 0, c = 0;
        while (i < A.length && j < B.length) { c++; out.push(A[i] <= B[j] ? A[i++] : B[j++]); }
        out.push(...A.slice(i), ...B.slice(j)); lvl[dep] = (lvl[dep] || 0) + c; total += c; srt[lo + ',' + hi] = out; return out;
      })(0, d.length, 0);
      const segs = (dep) => { const out = []; (function g(lo, hi, k) { if (k === dep || hi - lo <= 1) { out.push([lo, hi]); return; } const m = lo + ((hi - lo) >> 1); g(lo, m, k + 1); g(m, hi, k + 1); })(0, d.length, 0); return out; };
      return { D, lvl, total, segs, srt };
    }
    /* quicksort: one row per recursion depth; each card is open, pivot or done */
    function quick(d, first) {
      let cur = d.map((v) => ({ v, st: 'open' })), segs = [[0, d.length]], cmp = 0; const rows = [];
      while (segs.length) {
        const row = cur.map((c) => ({ ...c })), next = [];
        segs.forEach(([lo, hi]) => {
          if (hi - lo === 1) { cur[lo].st = 'done'; row[lo].st = 'done'; return; }
          const p = first ? lo : lo + ((hi - lo) >> 1), pv = cur[p].v, rest = cur.slice(lo, hi).map((c) => c.v).filter((v, k) => k !== p - lo);
          row[p].st = 'pivot'; cmp += rest.length;
          const L = rest.filter((v) => v < pv), R = rest.filter((v) => v > pv);
          L.concat([pv], R).forEach((v, k) => { cur[lo + k] = { v, st: v === pv ? 'done' : 'open' }; });
          if (L.length) next.push([lo, lo + L.length]); if (R.length) next.push([lo + L.length + 1, hi]);
        });
        rows.push(row); segs = next;
      }
      if (rows[rows.length - 1].some((c) => c.st !== 'done')) rows.push(cur.map((c) => ({ ...c, st: 'done' })));
      return { rows, cmp, depth: rows.filter((r) => r.some((c) => c.st === 'pivot')).length };
    }
    const card = (x, y, w, h, v, o = {}) => NX.box(x, y, w, h, String(v), { size: w < 30 ? 13 : 15, fill: o.fill || 'var(--sheet)', stroke: o.stroke || 'var(--line)', sw: o.sw || 1.5, r: 4, op: o.op });

    function paint() {
      const W = ctx.w, s = ctx.step, wide = W >= NX.WIDE, pad = wide ? 28 : 14, br = ctx.broken;
      const d = deck(), M = merge(d), Q = quick(d, br), fl = Math.ceil(Array.from({ length: n }, (_, i) => Math.log2(i + 1)).reduce((a, b) => a + b, 0));
      const both = wide && s >= 2, showM = s <= 1 || both, showQ = s >= 2;
      const rowH = wide ? 40 : 36, ch = wide ? 30 : 28;
      let o = '', yEnd = 0;
      /* ---- merge sort panel ---- */
      if (showM) {
        const x0 = pad, pw = both ? (W - 2 * pad) / 2 - 18 : W - 2 * pad, lab = wide ? 64 : 40;
        const rows = []; for (let k = 0; k <= M.D; k++) rows.push({ k, merged: false }); if (s >= 1) for (let k = M.D - 1; k >= 0; k--) rows.push({ k, merged: true });
        const shown = s === 1 ? M.D + 1 + Math.ceil(M.D * reveal) : rows.length;
        const sg = Math.min(14, (pw - lab) / n / 3), cw = Math.min(44, (pw - lab - (n - 1) * (sg + 3)) / n);
        o += NX.label(x0, 18, both ? 'Merge sort' : 'Merge sort: split, then merge', { anchor: 'start', size: 15 }) + (s >= 1 ? NX.label(x0 + pw, 18, `${M.total} comparisons`, { anchor: 'end', size: 14, fill: 'var(--mute)' }) : '');
        rows.slice(0, shown).forEach((rw, ri) => {
          const segs = M.segs(rw.k), y = 32 + ri * rowH, width = n * cw + (n - 1) * 3 + (segs.length - 1) * sg, sx = x0 + (pw - lab - width) / 2;
          segs.forEach(([lo, hi], si) => {
            const vals = rw.merged ? M.srt[lo + ',' + hi] : d.slice(lo, hi);
            vals.forEach((v, j) => { o += card(sx + (lo + j) * (cw + 3) + si * sg, y, cw, ch, v, { fill: rw.merged ? NX.mix(ctx.color, '#ffffff', rw.k === 0 ? 0 : 0.55) : 'var(--sheet)' }); });
          });
          if (rw.merged) o += NX.label(x0 + pw, y + ch / 2 + 5, '+' + (M.lvl[rw.k] || 0), { anchor: 'end', size: 14, fill: 'var(--red)' });
          else if (ri === M.D && wide) o += NX.label(x0 + pw, y + ch / 2 + 5, 'singles', { anchor: 'end', size: 13, fill: 'var(--mute)' });
        });
        yEnd = 32 + shown * rowH;
      }
      if (!wide && s >= 2) { o += NX.label(pad, 18, `Merge sort on this deck: ${M.total} comparisons, ${M.D} levels`, { anchor: 'start', size: 13, fill: 'var(--mute)' }); }
      /* ---- quicksort panel ---- */
      if (showQ) {
        const x0 = both ? W / 2 + 18 : pad, pw = both ? W - pad - x0 : W - 2 * pad, lab = 30, yq = wide ? 0 : 26;
        const rows = s === 2 ? Q.rows.slice(0, 2) : Q.rows, cw = Math.min(44, (pw - lab - (n - 1) * 4) / n), sx = x0 + lab + (pw - lab - (n * cw + (n - 1) * 4)) / 2;
        o += NX.label(x0, yq + 18, `Quicksort, ${br ? 'first' : 'middle'} card as pivot`, { anchor: 'start', size: 15, fill: br ? 'var(--red)' : 'var(--ink)' }) + (s >= 3 ? NX.label(x0 + pw, yq + 18, `${Q.cmp} comparisons`, { anchor: 'end', size: 14, fill: br ? 'var(--red)' : 'var(--mute)' }) : '');
        const qh = Math.min(rowH, ((wide ? 400 : 430) - 40) / Math.max(rows.length, 1)), qch = Math.min(ch, qh - 6);
        rows.forEach((row, ri) => {
          const y = yq + 50 + ri * qh;
          o += NX.label(x0 + 12, y + qch / 2 + 5, String(ri), { size: 13, fill: 'var(--mute)' });
          row.forEach((c, j) => {
            const x = sx + j * (cw + 4);
            o += card(x, y, cw, qch, c.v, { fill: c.st === 'pivot' ? ctx.color : c.st === 'done' ? 'var(--tint)' : 'var(--sheet)', stroke: c.st === 'pivot' ? 'var(--ink)' : 'var(--line)', sw: c.st === 'pivot' ? 2.5 : 1.5, op: c.st === 'done' ? 0.6 : null });
            if (c.st === 'pivot') o += `<path d="M${r1(x + cw - 8)},${r1(y + 2)} v-8 l9,3 l-9,3" fill="var(--red)" stroke="var(--ink)" stroke-width="1"/>`;
          });
        });
        o += NX.label(x0, yq + 40, 'depth', { anchor: 'start', size: 13, fill: 'var(--mute)' });
        yEnd = Math.max(yEnd, yq + 50 + rows.length * qh);
      }
      /* ---- the floor: comparisons on one scale ---- */
      if (s >= 4) {
        const pairs = (n * (n - 1)) / 2, bars = [['every pair, n(n−1)/2', pairs, 'var(--line)'], ['quicksort, this deck', Q.cmp, br ? 'var(--red)' : NX.PALETTE[1]], ['merge sort, this deck', M.total, NX.PALETTE[3]], ['floor, ⌈log₂ n!⌉', fl, 'var(--ink)']];
        const y0 = yEnd + 16, lw = wide ? 230 : 0, bw = W - 2 * pad - lw - 40, bh = wide ? 26 : 44;
        bars.forEach(([t, v, c], k) => {
          const y = y0 + k * bh, bx = pad + lw, by = wide ? y : y + 18;
          o += NX.label(pad, wide ? y + 17 : y + 13, t, { anchor: 'start', size: 13 });
          o += `<rect x="${bx}" y="${by}" width="${r1(Math.max(3, (bw * v) / Math.max(pairs, Q.cmp)))}" height="18" rx="4" fill="${c}"/>` + NX.label(bx + (bw * v) / Math.max(pairs, Q.cmp) + 6, by + 14, String(v), { anchor: 'start', size: 13 });
        });
        yEnd = y0 + bars.length * bh;
      }
      ctx.setH(yEnd + 10);
      ctx.draw(o);

      const piv = Q.rows[0].find((c) => c.st === 'pivot'), less = d.filter((v) => piv && v < piv.v).length;
      if (br && s >= 2) ctx.say(`Sorted deck, first card as pivot: each partition peels off one card. Depth ${Q.depth}, ${Q.cmp} comparisons, the same as comparing every pair. Merge sort still needs ${M.total}.`);
      else if (s === 0) ctx.say(`${n} cards split over ${plural(M.D, 'level')} until every pile holds one card. Comparisons so far: 0.`);
      else if (s === 1) ctx.say(`Merging costs ${M.lvl.slice().reverse().join(' + ')} = ${M.total} comparisons over ${plural(M.D, 'level')}.`);
      else if (s === 2) ctx.say(`Pivot ${piv.v}: ${less} smaller cards go left, ${n - 1 - less} larger go right, after ${n - 1} comparisons. ${piv.v} is now in its final place.`);
      else if (s === 3) ctx.say(`Quicksort: ${Q.cmp} comparisons, recursion depth ${Q.depth}. Merge sort on the same deck: ${M.total}.`);
      else ctx.say(`${n} cards have ${Array.from({ length: n }, (_, i) => i + 1).reduce((a, b) => a * b, 1).toLocaleString('en-US')} possible orders, so the worst deck needs at least ${fl} comparisons. This deck: merge sort ${M.total}, quicksort ${Q.cmp}.`);
    }

    return { render: paint, onStep(i) { if (i === 1) { reveal = 0; ctx.tween(1200, (t) => { reveal = t; paint(); }); } else reveal = 1; } };
  },
});

/* ------------------------------------------------------------------ dsa.graphs */
NX.register({
  id: 'dsa.graphs',
  title: 'How BFS, Dijkstra and A* search a map',
  hook: 'A paper town where every road has a length. The search spreads outward from the start like ink, and the three methods differ only in which house the ink reaches next.',
  steps: [
    { t: 'One loop, one frontier', x: 'Places are nodes and roads are weighted edges. Every search runs the same loop: take a place off the frontier, settle it, and put its unsettled neighbours on the frontier. Only the rule for "take next" changes.' },
    { t: 'BFS takes the oldest first', x: 'Breadth-first search keeps the frontier in a plain queue, so it settles places in rings of 1 road, 2 roads, 3 roads. It finds the route with the fewest roads, which is not always the shortest. (Depth-first search, with a stack, does not even promise that.)' },
    { t: 'Dijkstra takes the closest first', x: 'Dijkstra keeps the frontier in a priority queue ordered by distance from the start. Tags show tentative distances; each one shrinks when a shorter way in is found. The goal is settled at its true shortest distance.' },
    { t: 'A* adds a straight-line guess', x: 'A* orders the frontier by distance so far plus a guess of the distance left: here the straight line to the goal, which never overestimates. Places that point away from the goal score badly and are never settled.' },
    { t: 'Settled means final', x: 'Dijkstra and A* both rely on one promise: when a place is settled, no cheaper way to it can turn up later, because every road adds length. The table compares the three frontiers on the same map.' },
  ],
  brk: { label: 'add a one-way road of length −4', x: 'With a negative road, a place settled early can later be reached more cheaply, but Dijkstra never looks at it again. Its distance, and every distance built on it, stays wrong. Graphs with negative edges need Bellman-Ford instead.' },
  mount(ctx) {
    const P0 = { A: [0.6, 1.0], B: [0.8, 5.0], C: [2.9, 3.0], D: [2.6, 0.6], E: [3.2, 5.4], F: [5.2, 1.8], G: [5.6, 4.4], H: [7.4, 0.8], I: [7.6, 3.2], J: [9.5, 2.2], K: [8.8, 5.2] };
    const ROADS = [['A', 'C', 7], ['A', 'D', 5], ['B', 'C', 7], ['B', 'E', 6], ['C', 'D', 8], ['C', 'E', 7], ['C', 'F', 6], ['C', 'G', 10], ['D', 'F', 7], ['E', 'G', 6], ['F', 'H', 8], ['F', 'I', 6], ['G', 'I', 6], ['G', 'K', 7], ['H', 'J', 8], ['I', 'J', 5], ['K', 'J', 7]];
    const NEG = ['H', 'I', -4], N = Object.keys(P0);
    const line = (a, b) => 2 * Math.hypot(P0[a][0] - P0[b][0], P0[a][1] - P0[b][1]);
    let S = 'C', G = 'J', k = 99, animK = null;
    const bS = ctx.button('Start: C', () => { S = N[(N.indexOf(S) + 1) % N.length]; if (S === G) S = N[(N.indexOf(S) + 1) % N.length]; bS.textContent = 'Start: ' + S; replay(); });
    const bG = ctx.button('Goal: J', () => setGoal(N[(N.indexOf(G) + 1) % N.length] === S ? N[(N.indexOf(G) + 2) % N.length] : N[(N.indexOf(G) + 1) % N.length]));
    const sl = ctx.slider('Search step', 0, 11, 11, (v) => { animK = null; k = v >= 11 ? 99 : v; ctx.redraw(); }, { fmt: (v) => (v >= 11 ? 'end' : v) });
    function setGoal(g) { if (g === S) return; G = g; bG.textContent = 'Goal: ' + G; replay(); }
    const onClick = (e) => { const h = e.target.closest && e.target.closest('[data-n]'); if (h) setGoal(h.getAttribute('data-n')); };
    ctx.svg.addEventListener('click', onClick);
    function replay() {
      k = 99; sl.value = 11; if (sl.nextElementSibling) sl.nextElementSibling.textContent = 'end';
      const total = search(kind(), false, 99).done.length; animK = 0;
      ctx.tween(260 * total, (t) => { if (animK == null) return; animK = t < 1 ? t * total : null; paint(); });
    }
    const kind = () => (ctx.broken ? 'dij' : ['none', 'bfs', 'dij', 'astar', 'dij'][ctx.step]);
    function search(kd, neg, kmax) {
      const adj = {}; N.forEach((v) => (adj[v] = []));
      ROADS.forEach(([a, b, w]) => { adj[a].push([b, w]); adj[b].push([a, w]); });
      if (neg) adj[NEG[0]].push([NEG[1], NEG[2]]);
      const h = (v) => (kd === 'astar' ? Math.floor(line(v, G)) : 0), d = { [S]: 0 }, prev = {}, done = [], fr = [S];
      let found = false;
      while (kd !== 'none' && fr.length && done.length < kmax) {
        let i = 0;
        if (kd !== 'bfs') fr.forEach((v, j) => { if (d[v] + h(v) < d[fr[i]] + h(fr[i])) i = j; });
        const u = fr.splice(i, 1)[0]; done.push(u);
        if (u === G) { found = true; break; }
        for (const [v, w] of adj[u]) {
          if (done.includes(v)) continue;
          const nd = kd === 'bfs' ? d[u] + 1 : d[u] + w;
          if (d[v] === undefined || (kd !== 'bfs' && nd < d[v])) { d[v] = nd; prev[v] = u; if (!fr.includes(v)) fr.push(v); }
        }
      }
      const path = []; if (found) for (let c = G; c !== undefined; c = prev[c]) path.unshift(c);
      let len = 0; for (let i = 1; i < path.length; i++) { const a = path[i - 1], b = path[i]; len += neg && a === NEG[0] && b === NEG[1] ? NEG[2] : ROADS.find((e) => (e[0] === a && e[1] === b) || (e[0] === b && e[1] === a))[2]; }
      return { d, done, fr, found, path, len, h };
    }
    function truth() {
      const d = {}; N.forEach((v) => (d[v] = Infinity)); d[S] = 0;
      const E = []; ROADS.forEach(([a, b, w]) => E.push([a, b, w], [b, a, w])); E.push(NEG);
      for (let i = 0; i < N.length; i++) E.forEach(([a, b, w]) => { if (d[a] + w < d[b]) d[b] = d[a] + w; });
      return d;
    }
    function house(x, y, L, fill, o) {
      const sc = o.sc;
      return `<g data-n="${L}" style="cursor:pointer"><g transform="translate(${r1(x)},${r1(y)}) scale(${sc})"><rect x="-22" y="-26" width="44" height="46" fill="transparent"/>` +
        `<path d="M-18,-5 L0,-20 L18,-5 Z" fill="var(--kraft)" stroke="var(--ink)" stroke-width="1.5" stroke-linejoin="round"/>` +
        (o.flag ? `<path d="M0,-20 v-12 l11,4 l-11,4" fill="${o.flag}" stroke="var(--ink)" stroke-width="1.2"/>` : '') +
        `<rect x="-14" y="-5" width="28" height="21" rx="2" fill="${fill}" stroke="${o.stroke}" stroke-width="${o.sw}"${o.dash ? ' stroke-dasharray="4 3"' : ''}/></g>` +
        NX.label(x, y + 10 * sc, L, { size: 14, halo: false, fill: inkOn(fill) }) + '</g>';
    }

    function paint() {
      const W = ctx.w, s = ctx.step, wide = W >= NX.WIDE, pad = wide ? 28 : 14, br = ctx.broken, kd = kind();
      const kmax = animK != null ? Math.floor(animK) : k, R = search(kd, br, kmax), full = search(kd, br, 99), T = br ? truth() : null;
      const mw = wide ? W - 2 * pad - 310 : W - 2 * pad, mh = wide ? 370 : 440, mx = pad, my = 6, sc = wide ? 1 : 0.85;
      /* wide: landscape map; narrow: the same map turned on its side so it fits a phone */
      const X = (v) => (wide ? mx + 28 + ((P0[v][0] - 0.6) / 8.9) * (mw - 64) : mx + 34 + ((P0[v][1] - 0.6) / 4.8) * (mw - 84));
      const Y = (v) => (wide ? my + 48 + ((P0[v][1] - 0.6) / 4.8) * (mh - 84) : my + 50 + ((P0[v][0] - 0.6) / 8.9) * (mh - 84));
      const done = full.found && R.done.length >= full.done.length, onPath = (a, b) => { const i = R.path.indexOf(a), j = R.path.indexOf(b); return done && i >= 0 && j >= 0 && Math.abs(i - j) === 1; };
      let o = NX.sheet(mx, my, mw, mh, { fill: 'var(--sheet)', stroke: 'var(--line)', r: 10 });
      /* roads: winding roads (length well above the straight line) are drawn bent */
      /* distance tags first (as boxes), so road-length pills can step around them */
      const stOf = (v) => (R.done.includes(v) ? 'done' : R.fr.includes(v) ? 'fr' : 'none'), tags = {}, boxes = [];
      const hit = (b) => boxes.some((q) => b[0] < q[0] + q[2] && q[0] < b[0] + b[2] && b[1] < q[1] + q[3] && q[1] < b[1] + b[3]);
      N.forEach((v) => {
        boxes.push([X(v) - 19 * sc, Y(v) - 34 * sc, 38 * sc, 52 * sc]);
        if (R.d[v] === undefined || kd === 'none') return;
        const st = stOf(v), txt = kd === 'astar' && st === 'fr' ? `${R.d[v]}+${R.h(v)}` : String(R.d[v]), tw = txt.length * 8 + 12, ty = Y(v) - 30 * sc;
        const tx = X(v) + 16 * sc + tw > mx + mw - 6 ? X(v) - 16 * sc - tw : X(v) + 16 * sc, wrong = !!(T && st === 'done' && T[v] !== R.d[v]);
        tags[v] = { st, txt, tw, tx, ty, wrong }; boxes.push(wrong ? [tx, ty - 12, tw + 66, 20] : [tx, ty - 12, tw, 20]);  // the red "true N" note is wider in the web font
      });
      const lap = (b) => boxes.reduce((t, q) => t + Math.max(0, Math.min(b[0] + b[2], q[0] + q[2]) - Math.max(b[0], q[0])) * Math.max(0, Math.min(b[1] + b[3], q[1] + q[3]) - Math.max(b[1], q[1])), 0);
      const pill = (pts, w) => { let p = pts.find((q) => !hit([q[0] - 19, q[1] - 16, 38, 31])) || pts.find((q) => !hit([q[0] - 13, q[1] - 11, 26, 21])) || pts.slice().sort((u, v) => lap([u[0] - 13, u[1] - 11, 26, 21]) - lap([v[0] - 13, v[1] - 11, 26, 21]))[0]; boxes.push([p[0] - 13, p[1] - 11, 26, 21]); return `<rect x="${r1(p[0] - 12)}" y="${r1(p[1] - 10)}" width="24" height="19" rx="9" fill="${w < 0 ? 'var(--red)' : 'var(--sheet)'}" stroke="var(--line)"/>` + NX.label(p[0], p[1] + 4.5, w < 0 ? '−' + -w : String(w), { size: 13, halo: false, fill: w < 0 ? '#ffffff' : 'var(--mute)' }); };
      /* roads: winding roads (length well above the straight line) are drawn bent */
      let pills = '';
      ROADS.forEach(([a, b, w], i) => {
        const x1 = X(a), y1 = Y(a), x2 = X(b), y2 = Y(b), L = Math.hypot(x2 - x1, y2 - y1), f = w / line(a, b), bend = f > 1.15 ? (i % 2 ? 1 : -1) * Math.min(40, (f - 1) * L * 0.45) : 0;
        const cx = (x1 + x2) / 2 - ((y2 - y1) / L) * bend, cy = (y1 + y2) / 2 + ((x2 - x1) / L) * bend, hot = onPath(a, b);
        o += `<path d="M${r1(x1)},${r1(y1)} Q${r1(cx)},${r1(cy)} ${r1(x2)},${r1(y2)}" fill="none" stroke="${hot ? ctx.color : 'var(--kraft)'}" stroke-width="${hot ? 9 : 6}" stroke-linecap="round" opacity="${hot ? 1 : 0.75}"/>`;
        const at = (t) => [(1 - t) * (1 - t) * x1 + 2 * (1 - t) * t * cx + t * t * x2, (1 - t) * (1 - t) * y1 + 2 * (1 - t) * t * cy + t * t * y2];
        const nx = -(y2 - y1) / L, ny = (x2 - x1) / L, m = at(0.5);
        pills += pill([0.5, 0.38, 0.62, 0.3, 0.7, 0.22, 0.78].map(at).concat([[m[0] + nx * 18, m[1] + ny * 18], [m[0] - nx * 18, m[1] - ny * 18]]), w);
      });
      if (br) {
        const ax = X(NEG[0]), ay = Y(NEG[0]), bx = X(NEG[1]), by = Y(NEG[1]), L = Math.hypot(bx - ax, by - ay), ux = (bx - ax) / L, uy = (by - ay) / L;
        o += NX.arrow(ax + ux * 22 + uy * 8, ay + uy * 22 - ux * 8, bx - ux * 26 + uy * 8, by - uy * 26 - ux * 8, { color: 'var(--red)', width: 4, dash: '7 5' });
        pills += pill([0.5, 0.35, 0.65, 0.25, 0.75].flatMap((t) => { const mx = ax + (bx - ax) * t, my = ay + (by - ay) * t; return [[mx + uy * 26, my - ux * 26], [mx - uy * 22, my + ux * 22]]; }), NEG[2]);
      }
      o += pills;
      /* A*: dashed guesses from frontier houses straight to the goal */
      if (kd === 'astar') R.fr.forEach((v) => { o += `<line x1="${r1(X(v))}" y1="${r1(Y(v))}" x2="${r1(X(G))}" y2="${r1(Y(G))}" stroke="var(--mute)" stroke-width="1.5" stroke-dasharray="3 5"/>`; });
      /* houses and their distance tags */
      N.forEach((v) => {
        const st = stOf(v), fill = st === 'done' ? ctx.color : st === 'fr' ? NX.mix(ctx.color, '#ffffff', 0.7) : 'var(--sheet)';
        o += house(X(v), Y(v), v, fill, { sc, stroke: st === 'fr' ? 'var(--ink)' : 'var(--line)', sw: st === 'none' ? 1.5 : 2, dash: st === 'fr', flag: v === S ? NX.PALETTE[3] : v === G ? 'var(--red)' : null });
      });
      Object.entries(tags).forEach(([v, g]) => {
        o += `<rect x="${r1(g.tx)}" y="${r1(g.ty - 12)}" width="${g.tw}" height="20" rx="6" fill="${g.wrong ? 'var(--red)' : g.st === 'done' ? 'var(--ink)' : 'var(--sheet)'}" stroke="var(--ink)" stroke-width="1"${g.st === 'fr' ? ' stroke-dasharray="3 2"' : ''}/>` + NX.label(g.tx + g.tw / 2, g.ty + 3, g.txt, { size: 13, halo: false, fill: g.wrong ? '#ffffff' : g.st === 'done' ? 'var(--sheet)' : 'var(--ink)' });
        if (g.wrong) o += NX.label(g.tx + g.tw + 5, g.ty + 3, `true ${T[v]}`, { anchor: 'start', size: 13, fill: 'var(--red)' });
      });
      /* the loop card */
      const rule = { none: 'take next: ?', bfs: 'take next: oldest (queue)', dij: 'take next: smallest d', astar: 'take next: smallest d + h' }[kd];
      const name = { none: 'The search loop', bfs: 'Breadth-first search', dij: br ? 'Dijkstra, negative road' : 'Dijkstra', astar: 'A* search' }[kd];
      const px = wide ? W - pad - 290 : pad, py = wide ? my : my + mh + 14, pw = wide ? 290 : W - 2 * pad;
      const lines = wide ? ['frontier = [start]', 'repeat:', '  ' + rule, '  stop if it is the goal', '  settle it', '  push its neighbours'] : [rule];
      const stats = [];
      if (s === 4 && !br) {
        [['bfs', 'BFS'], ['dij', 'Dijkstra'], ['astar', 'A*']].forEach(([kk, nm]) => { const q = search(kk, false, 99); stats.push(`${nm}: length ${q.len}, ${q.done.length} settled`); });
      } else if (kd !== 'none') {
        stats.push(`settled ${R.done.length} of ${N.length}` + (R.fr.length ? `, frontier ${R.fr.length}` : ''));
        if (done) stats.push(`route ${R.path.join(' ')}`, `${plural(R.path.length - 1, 'road')}, length ${R.len}`);
      } else stats.push(`${N.length} places, ${ROADS.length} roads`, `start ${S}, goal ${G}`);
      const ch = 40 + lines.length * 22 + stats.length * 22 + 8;
      o += NX.sheet(px, py, pw, ch, { fill: 'var(--sheet)', stroke: 'var(--line)', r: 10 });
      o += NX.label(px + 14, py + 26, name, { anchor: 'start', size: 15, fill: br ? 'var(--red)' : 'var(--ink)' });
      lines.forEach((ln, i) => {
        const y = py + 52 + i * 22, hot = ln.includes('take next');
        if (hot) o += `<rect x="${px + 8}" y="${y - 15}" width="${pw - 16}" height="21" rx="5" fill="${ctx.color}" opacity=".55"/>`;
        o += NX.label(px + 14, y, ln, { anchor: 'start', size: 13, font: 'm', weight: hot ? 800 : 600, halo: false });
      });
      stats.forEach((t, i) => { o += NX.label(px + 14, py + 52 + lines.length * 22 + 6 + i * 22, t, { anchor: 'start', size: 14, halo: false, fill: 'var(--ink)' }); });
      if (wide) {
        const ly = py + ch + 30, sw = (fill, dash) => `<rect x="${px + 14}" y="${ly}" width="20" height="16" rx="2" fill="${fill}" stroke="var(--ink)" stroke-width="1.5"${dash ? ' stroke-dasharray="3 2"' : ''}/>`;
        o += sw(ctx.color) + NX.label(px + 44, ly + 13, 'settled', { anchor: 'start', size: 13 });
        o += sw(NX.mix(ctx.color, '#ffffff', 0.7), true).replace(`y="${ly}"`, `y="${ly + 26}"`) + NX.label(px + 44, ly + 39, 'on the frontier', { anchor: 'start', size: 13 });
        o += `<rect x="${px + 12}" y="${ly + 52}" width="24" height="18" rx="6" fill="var(--ink)"/>` + NX.label(px + 24, ly + 65, '7', { size: 13, halo: false, fill: 'var(--sheet)' }) + NX.label(px + 44, ly + 65, kd === 'bfs' ? 'roads from the start' : kd === 'astar' ? 'distance (frontier: d + h)' : 'distance from the start', { anchor: 'start', size: 13 });
      }
      ctx.setH(wide ? Math.max(my + mh, py + ch) + 8 : py + ch + 8);
      ctx.draw(o);

      const run = animK != null || (k < 99 && !done);
      if (run) ctx.say(`After ${plural(R.done.length, 'settle')}: settled ${R.done.join(' ') || 'nothing'}; frontier ${R.fr.join(' ') || 'empty'}.`);
      else if (br) {
        const bad = R.done.filter((v) => T[v] !== R.d[v]);
        ctx.say(bad.length ? `Dijkstra settled ${bad[0]} at ${R.d[bad[0]]}, but the −4 road makes it ${T[bad[0]]}.` + (bad.length > 1 ? ` ${bad.slice(1).join(', ')} inherit${bad.length === 2 ? 's' : ''} the error: ${G} reads ${R.d[G]}, truly ${T[G]}.` : '') : `From ${S} the −4 road happens not to fool Dijkstra. Try start C and goal J.`);
      } else if (s === 0) ctx.say(`Start ${S}, goal ${G}. Tap a house to move the goal; the flags mark start and goal.`);
      else if (s === 1) ctx.say(`BFS reached ${G} in ${plural(R.path.length - 1, 'road')}: ${R.path.join(' ')}, length ${R.len}. Dijkstra will find ${search('dij', false, 99).len}.`);
      else if (s === 2) ctx.say(`Dijkstra settled ${R.done.length} places in distance order. Shortest route ${R.path.join(' ')}, length ${R.len}.`);
      else if (s === 3) ctx.say(`A* settled only ${R.done.length} places (Dijkstra: ${search('dij', false, 99).done.length}) and found the same length, ${R.len}.`);
      else ctx.say(`Same loop, three frontiers. Dijkstra settled ${R.done.length} places, each at its final distance.`);
    }

    return {
      render: paint,
      onStep() { replay(); },
      onBreak() { replay(); },
      destroy() { ctx.svg.removeEventListener('click', onClick); },
    };
  },
});

/* ------------------------------------------------------------------ dsa.paradigms */
NX.register({
  id: 'dsa.paradigms',
  title: 'How dynamic programming beats greedy at making change',
  hook: 'A purse of paper coins and a price to pay. Greedy grabs the biggest coin that fits; dynamic programming fills a ledger so every smaller amount is worked out once and reused.',
  steps: [
    { t: 'Greedy: biggest coin first', x: 'Greedy takes the biggest coin that still fits, again and again, and never looks back. It is fast, and for coins 1, 2 and 5 it happens to give the fewest coins.' },
    { t: 'Recursion tries every first coin', x: 'The sure way: the fewest coins for an amount is 1 plus the best answer for (amount − c), tried for every coin c. As plain recursion, the same smaller amounts get solved again and again; repeats are ringed in red.' },
    { t: 'A memo: solve each amount once', x: 'Keep a note of every answer. The first call for an amount works it out and writes it down; every later call just reads the note, so the repeated branches are never explored.' },
    { t: 'Bottom-up: fill the ledger', x: 'Dynamic programming does the same work in a fixed order: best(0), best(1), up to the amount. Each cell reads one earlier cell per coin. Memoization and this table are one idea, run top-down or bottom-up.' },
    { t: 'Read the answer back', x: 'Follow each cell’s best coin back to 0 to list the coins, then compare with greedy. With coins 1, 2 and 5 they always agree, but only because those coins are well chosen.' },
  ],
  brk: { label: 'use coins 1, 3 and 4', x: 'To pay 6, greedy grabs 4 and then 1 + 1: three coins. The table finds 3 + 3: two coins. Greedy never reconsiders a choice, so it is only safe when a locally best step is guaranteed to be part of a best answer.' },
  mount(ctx) {
    let amt = 6, fill = 1;
    const sl = ctx.slider('Amount', 1, 15, amt, (v) => { amt = v; ctx.redraw(); });
    const coins = () => (ctx.broken ? [1, 3, 4] : [1, 2, 5]);
    const COL = { 1: NX.PALETTE[3], 2: NX.PALETTE[1], 3: NX.PALETTE[5], 4: NX.PALETTE[0], 5: NX.PALETTE[2] };
    function greedy(a, cs) { const out = []; let r = a; cs.slice().sort((x, y) => y - x).forEach((c) => { while (r >= c) { out.push(c); r -= c; } }); return out; }
    function dp(a, cs) {
      const best = [0], pick = [0];
      for (let i = 1; i <= a; i++) { best[i] = Infinity; cs.forEach((c) => { if (c <= i && best[i - c] + 1 < best[i]) { best[i] = best[i - c] + 1; pick[i] = c; } }); }
      const used = []; for (let i = a; i > 0; i -= pick[i]) used.push(pick[i]);
      return { best, pick, used };
    }
    const naive = (a, cs) => { const m = {}; const f = (v) => (m[v] != null ? m[v] : (m[v] = 1 + cs.filter((c) => c <= v).reduce((t, c) => t + f(v - c), 0))); return f(a); };
    function reach(v, cs) { const s = new Set([v]), q = [v]; while (q.length) { const x = q.pop(); cs.forEach((c) => { if (x - c >= 0 && !s.has(x - c)) { s.add(x - c); q.push(x - c); } }); } return s; }
    /* the top three levels of the call tree, in call order; fresh = first time this amount is met */
    function tree(a, cs, memo, maxD) {
      const seen = new Set(), nodes = [];
      (function go(v, d, parent, coin) {
        const fresh = !seen.has(v), id = nodes.push({ v, d, parent, coin, fresh, kids: [] }) - 1;
        if (parent >= 0) nodes[parent].kids.push(id);
        seen.add(v);
        if (memo && !fresh) return;
        if (d < maxD) cs.forEach((c) => { if (c <= v) go(v - c, d + 1, id, c); });
        reach(v, cs).forEach((x) => seen.add(x));
      })(a, 0, -1, null);
      let slot = 0; const place = (i) => { const n = nodes[i]; if (!n.kids.length) n.x = slot++; else { n.kids.forEach(place); n.x = (nodes[n.kids[0]].x + nodes[n.kids[n.kids.length - 1]].x) / 2; } };
      place(0);
      return { nodes, slots: slot };
    }
    const coin = (x, y, c, r) => chip(x, y, r, String(c), COL[c], { size: r > 15 ? 15 : 13 });

    function paint() {
      const W = ctx.w, s = ctx.step, wide = W >= NX.WIDE, pad = wide ? 28 : 14, br = ctx.broken, cs = coins();
      const g = greedy(amt, cs), D = dp(amt, cs), cr = wide ? 18 : 14, step = cr * 2 + 6;
      let o = '', y = 0;
      /* purse and price */
      o += NX.label(pad, 30, 'Coins', { anchor: 'start', size: 15 });
      cs.forEach((c, i) => { o += coin(pad + 70 + i * (step + 2), 25, c, cr); });
      o += NX.label(W - pad, 32, `pay ${amt}`, { anchor: 'end', size: 20, font: 'd', fill: br ? 'var(--red)' : 'var(--ink)' });
      y = 50;
      /* greedy row (and, at the end, the table's answer) */
      const row = (label, list, yy, bad) => {
        let r = NX.label(pad, yy + 5, label, { anchor: 'start', size: 15 });
        const x0 = pad + (wide ? 96 : 70), fit = Math.floor((W - pad - x0 - (wide ? 110 : 64)) / step), shown = list.slice(0, fit);
        shown.forEach((c, i) => { r += coin(x0 + cr + i * step, yy, c, cr); });
        if (list.length > fit) r += NX.label(x0 + fit * step + 6, yy + 5, '…', { anchor: 'start', size: 15 });
        r += NX.label(W - pad, yy + 5, plural(list.length, 'coin'), { anchor: 'end', size: 15, fill: bad ? 'var(--red)' : 'var(--ink)' });
        return r;
      };
      const worse = g.length > D.used.length;
      o += row('Greedy', g, y + 22, s >= 4 && worse);
      y += 50;
      if (s >= 4) { o += row('Ledger', D.used, y + 22, false) + (worse ? NX.crack(W - pad - (wide ? 92 : 80), y - 23, 0.5) : NX.tick(W - pad - (wide ? 92 : 80), y + 22, 0.7)); y += 50; }
      /* call tree: plain recursion (step 2) or with a memo (step 3+) */
      if (s >= 1) {
        let T = tree(amt, cs, s >= 2, wide ? 3 : 2); if (T.slots > (wide ? 15 : 9)) T = tree(amt, cs, s >= 2, 2);
        const depth = Math.max(...T.nodes.map((q) => q.d)), lh = wide ? 54 : 50, ty = y + 34, slotW = Math.min(wide ? 90 : 60, (W - 2 * pad) / Math.max(T.slots, 1)), tx0 = pad + (W - 2 * pad - slotW * T.slots) / 2, r = wide ? 17 : 14;
        const NXp = (n) => [tx0 + (n.x + 0.5) * slotW, ty + n.d * lh];
        o += NX.label(pad, y + 8, s === 1 ? (wide ? 'Plain recursion: best(v) asks best(v − c) for every coin c' : 'Plain recursion: repeats in red') : (wide ? 'With a memo: repeats are looked up, not solved' : 'With a memo: repeats are looked up'), { anchor: 'start', size: wide ? 14 : 13, fill: 'var(--mute)' });
        T.nodes.forEach((n) => { if (n.parent >= 0) { const [x1, y1] = NXp(T.nodes[n.parent]), [x2, y2] = NXp(n); o += `<line x1="${r1(x1)}" y1="${y1}" x2="${r1(x2)}" y2="${y2}" stroke="${COL[n.coin]}" stroke-width="3"${!n.fresh && s >= 2 ? ' stroke-dasharray="4 4"' : ''}/>`; } });
        T.nodes.forEach((n) => {
          const [x, yy] = NXp(n), rep = !n.fresh;
          o += chip(x, yy, r, String(n.v), rep ? (s >= 2 ? 'var(--tint)' : 'var(--sheet)') : NX.mix(ctx.color, '#ffffff', 0.35), { ring: rep && s === 1 ? 'var(--red)' : 'var(--line)', sw: rep && s === 1 ? 3 : 1.5, dash: rep && s >= 2 ? '3 3' : null, op: rep && s >= 2 ? 0.75 : null, size: 13 });
          if (n.fresh && n.d === depth && n.v > 0) o += `<path d="M${r1(x)},${yy + r + 4} v12" stroke="var(--mute)" stroke-width="2" stroke-dasharray="2 3"/>`;
        });
        const calls = naive(amt, cs), dist = reach(amt, cs).size, memoCalls = 1 + [...reach(amt, cs)].reduce((t, v) => t + cs.filter((c) => c <= v).length, 0);
        y = ty + depth * lh + r + 34;
        o += NX.label(W / 2, y, s === 1 ? `${calls.toLocaleString('en-US')} calls in all, for only ${dist} different amounts` : `${memoCalls} calls: ${dist} solved, ${memoCalls - dist} read from the memo (plain: ${calls.toLocaleString('en-US')})`, { size: 14, fill: s === 1 ? 'var(--red)' : 'var(--ink)' });
        y += 16;
      }
      /* the DP ledger, filled left to right */
      if (s >= 3) {
        const n = amt + 1, gap = 3, cw = Math.min(wide ? 56 : 44, (W - 2 * pad - (n - 1) * gap) / n), rowW = n * cw + (n - 1) * gap, x0 = pad + (W - 2 * pad - rowW) / 2;
        const top = y + (s === 3 ? 76 : 44), done = s === 3 ? Math.floor(fill * n) : n, cur = Math.min(done, n) - 1, cx = (i) => x0 + i * (cw + gap) + cw / 2;
        o += NX.label(pad, y + 14, 'Ledger: best(v) = fewest coins for v', { anchor: 'start', size: wide ? 14 : 13, fill: 'var(--mute)' });
        if (cur >= 1 && s === 3) cs.forEach((c) => { if (c <= cur) { const on = D.pick[cur] === c; o += NX.arrow(cx(cur - c), top - 24, cx(cur), top - 24, { color: on ? COL[c] : 'var(--mute)', width: on ? 4 : 1.5, curve: -Math.min(46, 14 + c * cw * 0.35), head: 8 }); } });
        for (let i = 0; i < n; i++) {
          const x = x0 + i * (cw + gap), on = i < done, hot = i === cur && s === 3, tr = s >= 4 && (i === amt || D.used.reduce((acc, c, k) => (acc.push(acc[k] - c), acc), [amt]).includes(i));
          o += NX.label(cx(i), top - 8, String(i), { size: 13, fill: 'var(--mute)' });
          o += NX.box(x, top, cw, 34, on ? String(D.best[i]) : '', { size: cw < 26 ? 13 : 15, fill: hot ? ctx.color : tr ? NX.mix(ctx.color, '#ffffff', 0.5) : on ? 'var(--sheet)' : 'var(--tint)', stroke: hot ? 'var(--ink)' : 'var(--line)', r: 4, shadow: on });
        }
        if (s >= 4) { let v = amt; D.used.forEach((c) => { o += NX.arrow(cx(v), top + 44, cx(v - c), top + 44, { color: COL[c], width: 3.5, curve: -Math.min(26, 10 + c * 4), head: 8 }); v -= c; }); }
        y = top + (s >= 4 ? 76 : 44);
      }
      ctx.setH(y + 10);
      ctx.draw(o);

      const dist = reach(amt, cs).size;
      if (br && s >= 4) ctx.say(worse ? `Coins ${cs.join(', ')} for ${amt}: greedy pays ${g.join(' + ')} = ${plural(g.length, 'coin')}, but the table finds ${D.used.join(' + ')} = ${D.used.length}.` : `Coins ${cs.join(', ')} for ${amt}: greedy and the table agree on ${plural(g.length, 'coin')}. Try 6.`);
      else if (s === 0) ctx.say(`Greedy pays ${amt} as ${g.join(' + ')}: ${plural(g.length, 'coin')}.` + (br && worse ? ` The fewest possible is ${D.used.length}.` : ''));
      else if (s === 1) ctx.say(`best(${amt}) recurses into ${plural(cs.filter((c) => c <= amt).length, 'smaller amount')}. Without notes it makes ${naive(amt, cs).toLocaleString('en-US')} calls for only ${dist} different amounts.`);
      else if (s === 2) ctx.say(`With a memo: each of the ${dist} amounts is solved once; every other call is a lookup.`);
      else if (s === 3) ctx.say(`best(${amt}) = ${D.best[amt]} coins, after filling ${amt + 1} cells with at most ${cs.length} reads each.`);
      else ctx.say(`The table pays ${amt} as ${D.used.join(' + ')}: ${plural(D.used.length, 'coin')}. Greedy used ${g.length}: ${worse ? 'worse' : 'the same'}.`);
    }

    return {
      render: paint,
      onStep(i) { if (i === 3) { fill = 0; ctx.tween(1400, (t) => { fill = t; paint(); }); } else fill = 1; },
      onBreak(b) { if (b) { amt = 6; sl.value = 6; if (sl.nextElementSibling) sl.nextElementSibling.textContent = '6'; } },
    };
  },
});
})();

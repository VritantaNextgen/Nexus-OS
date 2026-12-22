/* Reference lesson: copy its structure. One NX.register call per skill node. */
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

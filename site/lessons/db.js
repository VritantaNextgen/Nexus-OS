/* NEXUS-CS lessons: Databases (db.*). One NX.register per skill node. Shared helpers stay inside this closure. */
(function () {
'use strict';
const INK = 'var(--ink)', MUTE = 'var(--mute)', RED = 'var(--red)', LINE = 'var(--line)', SHEET = 'var(--sheet)', TINT = 'var(--tint)';
const LS = (x, y, t, o = {}) => NX.label(x, y, t, { anchor: 'start', ...o });
/* text width estimate (bold UI font ~0.6em, mono ~0.61em) */
const TW = (s, z = 14, mono) => String(s).length * z * (mono ? 0.62 : 0.6);
/* a paper chip with centred text; o.w fixes the width, o.mid centres it on x */
const chip = (x, y, text, o = {}) => {
  const z = o.size || 14, h = o.h || 28, w = o.w || TW(text, z, o.font === 'm') + 20, x0 = o.mid ? x - w / 2 : x;
  const fill = o.fill || SHEET, ink = o.ink || (fill[0] === '#' ? NX.onCol(fill) : INK);
  return NX.sheet(x0, y, w, h, { fill, stroke: o.stroke === undefined ? (fill[0] === '#' ? '' : LINE) : o.stroke, r: o.r ?? 6, dash: o.dash, shadow: o.shadow }) +
    NX.label(x0 + w / 2, y + h / 2 + z * 0.36, text, { size: z, fill: ink, halo: false, font: o.font, weight: o.weight });
};
const fade = (m, op) => `<g opacity="${op}">${m}</g>`;
const rect = (x, y, w, h, fill, o = {}) => `<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${Math.max(0, w).toFixed(1)}" height="${Math.max(0, h).toFixed(1)}" rx="${o.r ?? 4}" fill="${fill}"${o.stroke ? ` stroke="${o.stroke}" stroke-width="${o.sw || 2}"` : ''}${o.dash ? ` stroke-dasharray="${o.dash}"` : ''}/>`;
/* a row card split into cells: cells [{t, w, fill, ink, font}] (w in px) */
const rowCard = (x, y, cells, o = {}) => {
  const h = o.h || 34, w = cells.reduce((a, c) => a + c.w, 0), z = o.size || 14;
  let m = NX.sheet(x, y, w, h, { fill: o.fill || SHEET, stroke: o.stroke || LINE, r: 5, dash: o.dash, shadow: o.shadow });
  let cx = x;
  cells.forEach((c, i) => {
    if (c.fill) m += rect(cx + 3, y + 3, c.w - 6, h - 6, c.fill);
    if (i) m += `<line x1="${cx.toFixed(1)}" y1="${y + 6}" x2="${cx.toFixed(1)}" y2="${y + h - 6}" stroke="var(--line)" stroke-width="1.5"/>`;
    if (c.t !== '') m += NX.label(cx + c.w / 2, y + h / 2 + z * 0.36, c.t, { size: z, halo: false, font: c.font, fill: c.ink || (c.fill && c.fill[0] === '#' ? NX.onCol(c.fill) : INK) });
    cx += c.w;
  });
  return m;
};
/* a lightning bolt (crash) */
const bolt = (x, y, k = 1) => `<g transform="translate(${x},${y}) scale(${k})"><path d="M4,-22 L-10,2 L0,2 L-6,22 L12,-4 L2,-4 L8,-22 Z" fill="var(--sun)" stroke="var(--red)" stroke-width="2.5" stroke-linejoin="round"/></g>`;

/* ===================================================================== db.model */
NX.register({
  id: 'db.model',
  title: 'How keys name one row and tie tables together',
  hook: 'Two card-index drawers. Each customer card carries a stamped number no other card may share, and each order card has a string tied to one card in the customers drawer.',
  steps: [
    { t: 'A table is a drawer of facts', x: 'Each card states one fact: customer 7 is Sam, who lives in Paris. The drawer is a set, so shuffling the cards changes nothing. Only the values on a card carry meaning.' },
    { t: 'A key names exactly one card', x: 'A key is the smallest set of columns whose values can never repeat. cust_id does it alone. A key may also span columns, like name plus city, but only if that rule holds for every future card, not just today\'s.' },
    { t: 'A foreign key is a string to another drawer', x: 'Each order card stores a cust_id. That value is a string tied to exactly one customer card, which is how one table refers to a row in another.' },
    { t: 'The database checks every new string', x: 'A FOREIGN KEY constraint makes the database refuse an order whose string would tie to nothing. Add an order for a customer that exists, then for one that does not.' },
    { t: 'A delete may not cut strings', x: 'Deleting a customer who still has orders is refused. With ON DELETE CASCADE the orders would go too. Either way, no string is left hanging.' },
  ],
  brk: { label: 'drop the foreign key constraint', x: 'Now the delete goes through and orders 101 and 103 point at a customer who no longer exists. Joins silently drop orphans like these, so reports under-count and nothing warns you.' },
  mount(ctx) {
    const C0 = [{ id: 3, name: 'Sam', city: 'Leeds' }, { id: 5, name: 'Ana', city: 'Paris' }, { id: 7, name: 'Sam', city: 'Paris' }, { id: 8, name: 'Lee', city: 'Leeds' }];
    const O0 = [{ id: 101, c: 7, t: 40 }, { id: 102, c: 3, t: 25 }, { id: 103, c: 7, t: 15 }, { id: 104, c: 8, t: 60 }, { id: 105, c: 5, t: 30 }];
    let cust, ord, seed, tryC, tryId, delC, nextId;
    const reset = () => { cust = C0.slice(); ord = O0.map((o) => ({ ...o })); seed = 1; tryC = 9; tryId = 0; delC = 7; nextId = 106; };
    reset();
    const num = (v) => { const n = parseInt(String(v).replace(/\D/g, ''), 10); return Number.isFinite(n) ? n % 1000 : null; };
    const has = (id) => cust.some((c) => c.id === id);
    ctx.button('Shuffle the cards', () => { const r = NX.rng(++seed * 7919), sh = (a) => a.map((v) => [r(), v]).sort((p, q) => p[0] - q[0]).map((p) => p[1]); cust = sh(cust); ord = sh(ord); ctx.redraw(); });
    ctx.input('Add order', 'customer id, e.g. 9', (v) => { const n = num(v); if (n == null) return; tryC = n; tryId = 0; if (has(n) || ctx.broken) { tryId = nextId++; ord.push({ id: tryId, c: n, t: 20 }); } if (ctx.step !== 3) ctx.go(3); else ctx.redraw(); }, { button: 'Add order' });
    ctx.input('Delete customer', 'customer id, e.g. 7', (v) => { const n = num(v); if (n == null) return; delC = n; if (ctx.step !== 4) ctx.go(4); else ctx.redraw(); }, { button: 'Delete' });
    ctx.button('Reset', () => { reset(); ctx.redraw(); });

    function paint() {
      const W = ctx.w, s = ctx.step, B = ctx.broken, wide = W >= NX.WIDE, pad = wide ? 28 : 14, col = ctx.color;
      const refs = s >= 4 ? ord.filter((o) => o.c === delC) : [];
      const gone = s >= 4 && has(delC) && (B || !refs.length) ? delC : null;
      const virt = s === 3 && !tryId && (B || has(tryC)) ? { id: nextId, c: tryC, t: 20 } : null;
      const refused = s === 3 && !tryId && !virt;
      const orders = virt ? ord.concat(virt) : ord, live = (id) => has(id) && id !== gone;
      const ch = 34, gap = 8, gut = wide ? 0 : 46;
      const dw = wide ? Math.min(330, (W - 2 * pad) * 0.33) : W - 2 * pad - gut;
      const cx = pad + gut, cy = 40, cH = 44 + cust.length * (ch + gap);
      const ox = wide ? W - pad - dw : pad + gut, oy = wide ? cy : cy + cH + (s === 1 ? 128 : 52), oH = 44 + orders.length * (ch + gap);
      const cardY = (y, i) => y + 36 + i * (ch + gap);
      let o = '', bot = cy + cH;

      /* drawers */
      const drawer = (x, y, h, name, heads) => LS(x - 4, y - 10, name, { size: 16, font: 'd' }) + NX.sheet(x - 8, y, dw + 16, h, { fill: 'var(--kraft)', r: 8 }) +
        heads.map(([t, hx]) => NX.label(x + hx, y + 24, t, { size: 13, halo: false })).join('');
      const cw = wide ? [dw * 0.34, dw * 0.38, dw * 0.28] : [dw * 0.26, dw * 0.34, dw * 0.4];
      const cCells = (c) => {
        const dupN = s === 1 && cust.filter((d) => d.name === c.name).length > 1, dupC = s === 1 && cust.filter((d) => d.city === c.city).length > 1;
        const idc = { t: String(c.id), w: wide ? cw[2] : cw[0], fill: s >= 1 ? col : TINT }, nm = { t: c.name, w: wide ? cw[0] : cw[1], ink: dupN ? RED : null }, ci = { t: c.city, w: wide ? cw[1] : cw[2], ink: dupC ? RED : null };
        return wide ? [nm, ci, idc] : [idc, nm, ci];
      };
      const cHeads = wide ? [['name', cw[0] / 2], ['city', cw[0] + cw[1] / 2], ['cust_id', cw[0] + cw[1] + cw[2] / 2]] : [['cust_id', cw[0] / 2], ['name', cw[0] + cw[1] / 2], ['city', cw[0] + cw[1] + cw[2] / 2]];
      o += drawer(cx, cy, cH, 'customers', cHeads);
      cust.forEach((c, i) => {
        const y = cardY(cy, i);
        if (c.id === gone) { o += rect(cx, y, dw, ch, 'none', { stroke: RED, dash: '6 5', r: 5 }) + NX.label(cx + dw / 2, y + 22, `card ${c.id} deleted`, { size: 14, fill: RED, halo: false }); return; }
        const hot = s >= 4 && c.id === delC;
        o += rowCard(cx, y, cCells(c), { h: ch, stroke: hot ? RED : LINE });
      });

      if (s === 0) {
        const qx = wide ? cx + dw + 80 : cx, qy = wide ? cy + 24 : cy + cH + 28, ans = cust.filter((c) => c.city === 'Paris');
        o += LS(qx, qy, 'Ask: who lives in Paris?', { size: 15, font: 'd' }) + LS(qx, qy + 24, 'SELECT name FROM customers', { size: 13, font: 'm', fill: MUTE }) + LS(qx, qy + 42, "WHERE city = 'Paris'", { size: 13, font: 'm', fill: MUTE });
        ans.forEach((c, i) => { o += chip(qx + i * 92, qy + 56, `${c.name} (${c.id})`, { w: 84, fill: col }); });
        o += NX.para(qx, qy + 112, 'Shuffle the drawer: the same set comes back. Only ORDER BY promises an order.', wide ? 44 : 40, { anchor: 'start', size: 14, fill: MUTE, lh: 19 });
        if (wide) o += NX.crane(W - 90, qy + 160, { scale: 1.5 });
        bot = Math.max(bot, qy + 156);
      }

      /* key test */
      if (s === 1) {
        const tests = [['cust_id'], ['name'], ['city'], ['name', 'city']].map((cols) => {
          const seen = {}; let dup = null;
          cust.forEach((c) => { const k = cols.map((q) => (q === 'cust_id' ? c.id : c[q])).join(' + '); seen[k] = (seen[k] || 0) + 1; if (seen[k] > 1 && !dup) dup = k; });
          return { cols: cols.join(' + '), dup, n: dup ? seen[dup] : 0 };
        });
        const kx = wide ? cx + dw + 70 : cx, ky = wide ? cy + 30 : cy + cH + 30;
        o += LS(kx, ky - 6, 'Does it name exactly one card?', { size: 15, font: 'd' });
        tests.forEach((t, i) => {
          const y = ky + 12 + i * 24;
          o += (t.dup ? NX.crack(kx + 10, y + 6, 0.45) : NX.tick(kx + 10, y + 6, 0.6)) + LS(kx + 28, y + 11, t.dup ? `${t.cols}: "${t.dup}" on ${t.n} cards` : `${t.cols}: never repeats${t.cols.includes('+') ? ' (today)' : ''}`, { size: 14, fill: t.dup ? RED : INK });
        });
        bot = Math.max(bot, ky + 110);
      }

      /* orders + strings */
      if (s >= 2) {
        const ow = wide ? [dw * 0.3, dw * 0.38, dw * 0.32] : [dw * 0.3, dw * 0.36, dw * 0.34];
        o += drawer(ox, oy, oH, 'orders', [['cust_id', ow[0] / 2], ['order_id', ow[0] + ow[1] / 2], ['total', ow[0] + ow[1] + ow[2] / 2]]);
        let str = '', top = '';
        const lines = [];
        orders.forEach((r, j) => {
          const y = cardY(oy, j), ok = live(r.c), ci = cust.findIndex((c) => c.id === r.c), isNew = r.id === tryId || r === virt;
          const pc = NX.PALETTE[[3, 5, 7, 8].indexOf(r.c) + 1] || col, sc = ok ? (wide ? col : pc) : RED;
          o += rowCard(ox, y, [{ t: String(r.c), w: ow[0], fill: ok ? NX.mix(wide ? col : pc, '#ffffff', 0.55) : RED, ink: ok ? '#2b2420' : '#ffffff' }, { t: String(r.id), w: ow[1], fill: col }, { t: `£${r.t}`, w: ow[2] }], { h: ch, stroke: isNew ? col : !ok ? RED : LINE, dash: r === virt ? '6 4' : null });
          const ex = ox, ey = y + ch / 2;
          if (ci >= 0) lines.push({ sy: cardY(cy, ci) + ch / 2, ey, ok, sc, hot: s >= 4 && r.c === delC });
          else top += `<path d="M${ex},${ey} q-${wide ? 14 : 6},-10 -${wide ? 28 : 12},0 t-${wide ? 28 : 12},0" fill="none" stroke="var(--red)" stroke-width="2.5" stroke-dasharray="5 5"/>` + NX.crack(ex - (wide ? 66 : 28), ey, 0.45);
        });
        lines.sort((a, b) => Math.abs(a.ey - a.sy) - Math.abs(b.ey - b.sy)).forEach((l, k) => {
          const sx = wide ? cx + dw : cx, ex = ox, b = 10 + (k * (gut - 14)) / Math.max(1, lines.length - 1);
          const c1 = wide ? `${sx + 90},${l.sy} ${ex - 90},${l.ey}` : `${sx - b * 1.3},${l.sy} ${ex - b * 1.3},${l.ey}`;
          const m = `<path d="M${sx},${l.sy} C${c1} ${ex},${l.ey}" fill="none" stroke="${l.sc}" stroke-width="${l.hot ? 4 : 2.5}"${l.ok ? '' : ' stroke-dasharray="7 6"'} stroke-linecap="round"/><circle cx="${sx}" cy="${l.sy}" r="4" fill="${l.sc}"/><circle cx="${ex}" cy="${l.ey}" r="4" fill="${l.sc}"/>` +
            (l.ok ? '' : NX.crack(wide ? (sx + ex) / 2 : sx - b, (l.sy + l.ey) / 2, 0.5));
          if (wide) str += m; else top += m;
        });
        o += top;
        o = str + o;
        bot = Math.max(bot, oy + oH);
      }

      /* slips: refused insert, refused delete */
      const slip = (text, ok) => {
        const lines = NX.wrap(text, wide ? 30 : 38), w = wide ? 300 : W - 2 * pad, h = 16 + lines.length * 20;
        const x = wide ? cx + dw + (ox - cx - dw - w) / 2 : pad, y = wide ? (s === 3 ? cy + cH + 10 : cy + cH + 14) : bot + 14;
        const yy = wide ? Math.max(y, bot - h) : y;
        bot = Math.max(bot, yy + h + 6);
        return NX.sheet(x, yy, w, h, { fill: SHEET, stroke: ok ? 'var(--good)' : RED, r: 8 }) + lines.map((ln, i) => LS(x + 14, yy + 25 + i * 20, ln, { size: 14, halo: false, fill: ok ? INK : RED })).join('');
      };
      const sum = (rs) => rs.reduce((a, r) => a + r.t, 0);
      let say = '';
      if (s === 0) say = `${cust.length} cards in the order ${cust.map((c) => c.id).join(', ')}. Paris query: ${cust.filter((c) => c.city === 'Paris').map((c) => c.name + ' ' + c.id).join(', ')}.`;
      else if (s === 1) say = 'cust_id never repeats, so it is a key. name and city each repeat, so neither can name a card alone.';
      else if (s === 2) { const n = ord.filter((r) => r.c === 7); say = `${orders.length} orders, each tied to one customer. Customer 7 holds ${n.length} strings: orders ${n.map((r) => r.id).join(' and ')}.`; }
      else if (s === 3) {
        if (refused) { o += slip(`INSERT order for customer ${tryC}: refused. No card ${tryC} in customers.`, false); say = `Insert refused: there is no customer ${tryC} to tie the string to.`; }
        else if (!has(tryC)) { o += slip(`INSERT order for customer ${tryC}: accepted, string tied to nothing.`, false); say = `With no constraint the order for customer ${tryC} is stored, dangling.`; }
        else say = `Order ${tryId} added and tied to customer ${tryC}.`;
      } else {
        if (!has(delC)) say = `There is no customer ${delC} to delete.`;
        else if (gone && refs.length) { o += slip(`DELETE customer ${delC}: done. ${refs.length} order${refs.length > 1 ? 's' : ''} now point at nobody.`, false); say = `Customer ${delC} deleted. Order${refs.length > 1 ? 's' : ''} ${refs.map((r) => r.id).join(' and ')} (£${sum(refs)}) now point at nobody, so a join to customers silently drops them.`; }
        else if (gone) say = `Customer ${delC} had no orders, so the delete was safe.`;
        else { o += slip(`DELETE customer ${delC}: refused. Order${refs.length > 1 ? 's' : ''} ${refs.map((r) => r.id).join(', ')} still tied.`, false); say = `Delete refused: ${refs.length} order${refs.length > 1 ? 's' : ''} (£${sum(refs)}) still hang from customer ${delC}.`; }
      }
      ctx.setH(Math.max(wide ? 260 : 240, bot + 16));
      ctx.draw(o);
      ctx.say(say);
    }
    return { render: paint };
  },
});
/* ===================================================================== db.algebra */
NX.register({
  id: 'db.algebra',
  title: 'How a query becomes a tree of σ, π and ⋈',
  hook: 'A tiny factory: row cards ride conveyor belts through three machines. One keeps rows that pass a test, one pairs cards that match, one trims off columns.',
  steps: [
    { t: 'σ (select) keeps rows', x: 'Selection tests each row and keeps the ones that pass. It never removes a column: every card that comes out still has id, name and city.' },
    { t: '⋈ (join) pairs cards that match', x: 'The join meets each customer card with each order card and keeps only the pairs whose ids agree. Pick another city and watch the counts change.' },
    { t: 'π (project) keeps columns', x: 'Projection trims each card down to the columns you ask for. Relational algebra works on sets, so the two identical "Sam £40" cards become one. SQL keeps both unless you write DISTINCT.' },
    { t: 'SQL compiles to this tree', x: 'Each clause becomes one machine: WHERE is σ, JOIN … ON is ⋈, SELECT is π. The database runs the tree, not the text you typed.' },
    { t: 'Same answer, cheaper tree', x: 'Because σ and ⋈ can swap places, the optimiser filters first. Fewer cards reach the join, so it tests far fewer pairs and the answer is identical.' },
  ],
  brk: { label: 'join without a condition', x: 'With no ON condition the join becomes a cross product: every customer meets every order. False pairs flood the belts, and the row count is the product of the table sizes.' },
  mount(ctx) {
    const CU = [{ id: 3, n: 'Sam', c: 'Leeds' }, { id: 5, n: 'Ana', c: 'Paris' }, { id: 7, n: 'Lee', c: 'Leeds' }, { id: 8, n: 'Dee', c: 'Oslo' }];
    const OR = [{ o: 101, c: 3, t: 40 }, { o: 102, c: 5, t: 25 }, { o: 103, c: 7, t: 15 }, { o: 104, c: 3, t: 40 }, { o: 105, c: 8, t: 30 }, { o: 106, c: 5, t: 20 }];
    let city = 'Leeds', grow = 1;
    const btns = ['Leeds', 'Paris', 'Oslo'].map((c) => ctx.button(`σ city = ${c}`, () => { city = c; btns.forEach((b, i) => b.setAttribute('aria-pressed', String(['Leeds', 'Paris', 'Oslo'][i] === c))); grow = 1; ctx.redraw(); }, { pressed: c === city }));
    const run = () => {
      const sel = CU.filter((c) => c.c === city), drop = CU.filter((c) => c.c !== city), pairs = [];
      sel.forEach((c) => OR.forEach((o) => pairs.push({ c, o, ok: c.id === o.c })));
      const join = ctx.broken ? pairs : pairs.filter((p) => p.ok), seen = new Set();
      const res = join.map((p) => { const k = p.c.n + p.o.t, dup = seen.has(k); seen.add(k); return { n: p.c.n, t: p.o.t, dup }; });
      return { sel, drop, pairs, join, res, uniq: res.filter((r) => !r.dup).length };
    };
    const tint = NX.mix(ctx.color, '#ffffff', 0.55);
    const cCells = (c, w) => [{ t: String(c.id), w: w * 0.22, fill: tint, ink: '#2b2420' }, { t: c.n, w: w * 0.36 }, { t: c.c, w: w * 0.42 }];
    const oCells = (o, w) => [{ t: String(o.o), w: w * 0.36 }, { t: String(o.c), w: w * 0.24, fill: tint, ink: '#2b2420' }, { t: `£${o.t}`, w: w * 0.4 }];
    const jCells = (p, w) => [{ t: p.c.n, w: w * 0.33 }, { t: `${p.c.id}${p.ok ? '=' : '≠'}${p.o.c}`, w: w * 0.34, fill: p.ok ? tint : '#c8202f', ink: p.ok ? '#2b2420' : '#ffffff' }, { t: `£${p.o.t}`, w: w * 0.33 }];
    const rCells = (r, w) => [{ t: r.n, w: w / 2 }, { t: `£${r.t}`, w: w / 2 }];
    const stack = (x, y, w, items, cells, o = {}) => {
      const cols = o.cols || 1, g = 6, cw = (w - (cols - 1) * g) / cols, h = 28, max = o.max || 99;
      const vis = Math.ceil(items.length * (o.grow ?? 1)), list = items.slice(0, vis), show = list.length > max ? list.slice(0, max - 1) : list;
      let m = '';
      show.forEach((it, i) => { const cx = x + (i % cols) * (cw + g), cy = y + Math.floor(i / cols) * (h + g), card = rowCard(cx, cy, cells(it, cw), { h, size: 13, stroke: it.dup ? LINE : null, dash: it.dup ? '5 4' : null }); m += it.dup ? fade(card, 0.45) + NX.crack(cx + cw - 8, cy + 6, 0.32) : card; });
      const more = list.length - show.length, slots = show.length + (more ? 1 : 0);
      if (more) { const i = show.length; m += NX.label(x + (i % cols) * (cw + g) + cw / 2, y + Math.floor(i / cols) * (h + g) + 19, `+${more} more`, { size: 14, fill: ctx.broken ? RED : MUTE }); }
      return { m, h: Math.max(1, Math.ceil(slots / cols)) * (h + g) - g };
    };
    const machine = (x, y, w, h, sym, cond, count, wide, bad) => {
      let m = NX.sheet(x, y, w, h, { fill: bad ? RED : 'var(--kraft)', r: 10 });
      if (wide) {
        m += NX.label(x + w / 2, y + h / 2 + 14, sym, { size: 40, font: 'd', halo: false, fill: bad ? '#ffffff' : INK });
        NX.wrap(cond, 13).forEach((ln, i) => { m += NX.label(x + w / 2, y + h + 20 + i * 17, ln, { size: 13, font: 'm', fill: bad ? RED : INK }); });
        m += NX.label(x + w / 2, y - 10, count, { size: 14, fill: bad ? RED : MUTE });
      } else {
        m += NX.label(x + 22, y + h / 2 + 9, sym, { size: 26, font: 'd', halo: false, fill: bad ? '#ffffff' : INK }) + LS(x + 44, y + h / 2 + 5, cond, { size: 13, font: 'm', halo: false, fill: bad ? '#ffffff' : INK }) +
          NX.label(x + w - 10, y + h / 2 + 5, count, { anchor: 'end', size: 13, halo: false, fill: bad ? '#ffffff' : INK });
      }
      return m;
    };
    const belt = (pts, col) => `<polyline points="${pts.map((p) => p.join(',')).join(' ')}" fill="none" stroke="var(--kraft)" stroke-width="10" stroke-linejoin="round" opacity=".55"/><polyline points="${pts.map((p) => p.join(',')).join(' ')}" fill="none" stroke="${col || INK}" stroke-width="2" stroke-dasharray="3 7" stroke-linejoin="round"/>` + NX.arrow(pts[pts.length - 2][0], pts[pts.length - 2][1], pts[pts.length - 1][0], pts[pts.length - 1][1], { head: 10, width: 2, color: col || INK });

    function paint() {
      const W = ctx.w, s = ctx.step, B = ctx.broken, wide = W >= 940, pad = wide ? 28 : 14, R = run(), col = ctx.color;
      const cond = B ? 'no ON clause' : 'c.id = o.cust', jsym = B ? '×' : '⋈';
      const jc = `${R.sel.length} × ${OR.length} = ${R.pairs.length} tested`, ji = s >= 1;
      let o = '', bot = 0;
      const sqlLines = [['SELECT name, total', 'π'], ['FROM customers c', ''], [B ? 'JOIN orders o' : 'JOIN orders o ON c.id = o.cust', '⋈'], [`WHERE c.city = '${city}'`, 'σ']];
      const sqlBox = (x, y, w) => {
        let m = NX.sheet(x, y, w, 26 + sqlLines.length * 22, { fill: SHEET, stroke: LINE, r: 8 });
        sqlLines.forEach(([t, sym], i) => { m += LS(x + 14, y + 26 + i * 22, t, { size: 13, font: 'm', halo: false, fill: B && sym === '⋈' ? RED : INK }); if (sym) m += chip(x + w - 40, y + 10 + i * 22, sym, { w: 30, h: 22, size: 15, fill: sym === '⋈' && B ? '#c8202f' : col }); });
        return { m, h: 26 + sqlLines.length * 22 };
      };
      const cost = (x, y, w) => {
        const early = R.pairs.length, late = CU.length * OR.length, mx = Math.max(early, late), lw = 88, bw = w - lw - 36;
        let m = LS(x, y + 4, B ? 'Pairs the join keeps' : 'Pairs the join must test', { size: 14, font: 'd' });
        const rows = B ? [['true pairs', R.pairs.filter((p) => p.ok).length], ['kept', early]] : [['σ first', early], ['σ after ⋈', late]];
        rows.forEach(([lab, v], i) => { const yy = y + 18 + i * 30; m += LS(x, yy + 16, lab, { size: 14 }) + rect(x + lw, yy + 2, Math.max(4, bw * (v / mx)), 20, i && B ? RED : i ? MUTE : ctx.color) + LS(x + lw + 8 + bw * (v / mx), yy + 17, String(v), { size: 14 }); });
        return { m, h: 80 };
      };
      if (wide) {
        const top = 64, sw = 120, mw = 96, mh = 96, gp = (W - 2 * pad - sw * 2 - 156 - 110 - mw * 3) / 6;
        const x0 = pad, x1 = x0 + sw + gp, x2 = x1 + mw + gp, x3 = x2 + sw + gp, x4 = x3 + mw + gp, x5 = x4 + 156 + gp, x6 = x5 + mw + gp;
        o += LS(x0, top - 12, 'customers', { size: 15, font: 'd' }) + stack(x0, top, sw, CU, cCells).m;
        o += belt([[x0 + sw + 4, top + 48], [x1 - 2, top + 48]]) + machine(x1, top, mw, mh, 'σ', `city = '${city}'`, `${CU.length} in, ${R.sel.length} out`, true);
        const so = stack(x2, top, sw, R.sel, cCells, { grow: s === 0 ? grow : 1 });
        o += belt([[x1 + mw + 2, top + 48], [x2 - 4, top + 48]]) + so.m;
        const dr = stack(x1 - 6, top + mh + 76, mw + 12, R.drop, (c, w) => [{ t: `${c.id} ${c.n}`, w }]);
        o += NX.label(x1 + mw / 2, top + mh + 66, 'dropped', { size: 13, fill: MUTE }) + fade(dr.m, 0.5);
        bot = Math.max(top + 4 * 34, top + mh + 76 + dr.h);
        if (ji) {
          const oy = top + so.h + 52, os = stack(x2, oy, sw, OR, oCells), om = oy + os.h / 2;
          o += LS(x2, oy - 12, 'orders', { size: 15, font: 'd' }) + os.m;
          o += belt([[x2 + sw + 4, top + 34], [x3 - 2, top + 34]]) + belt([[x2 + sw + 4, om], [x3 - 20, om], [x3 - 20, top + 70], [x3 - 2, top + 70]]);
          o += machine(x3, top, mw, mh, jsym, cond, jc, true, B);
          const jo = stack(x4, top, 156, R.join, jCells, { max: 7, grow: s === 1 ? grow : 1 });
          o += belt([[x3 + mw + 2, top + 48], [x4 - 4, top + 48]], B ? RED : null) + jo.m;
          bot = Math.max(bot, oy + os.h, top + jo.h);
        }
        if (s >= 2) {
          const ro = stack(x6, top, 110, R.res, rCells, { max: 7, grow: s === 2 ? grow : 1 });
          o += belt([[x4 + 160, top + 48], [x5 - 2, top + 48]]) + machine(x5, top, mw, mh, 'π', 'name, total', `${R.join.length} in, ${R.uniq} out`, true) + belt([[x5 + mw + 2, top + 48], [x6 - 4, top + 48]]) + LS(x6, top - 12, 'result', { size: 15, font: 'd' }) + ro.m;
          if (s === 2 && R.uniq < R.join.length) o += NX.para(x6, top + ro.h + 28, 'A set holds each row once. SQL keeps both copies unless you write DISTINCT.', 15, { anchor: 'start', size: 14, fill: MUTE, lh: 19 });
        }
        const ghost = (x, sym) => fade(rect(x, top, mw, mh, 'none', { stroke: MUTE, dash: '7 6', r: 10 }) + NX.label(x + mw / 2, top + mh / 2 + 14, sym, { size: 40, font: 'd', halo: false, fill: MUTE }) + NX.label(x + mw / 2, top + mh + 22, 'next', { size: 13, fill: MUTE }), 0.6);
        if (s === 0) o += ghost(x3, '⋈');
        if (s <= 1) o += ghost(x5, 'π');
        const py = Math.max(top + 8 * 34 + 8, top + mh + 120);
        if (s >= 3) { const q = sqlBox(x2 + sw + gp, py, 340); o += q.m; bot = Math.max(bot, py + q.h); }
        if (s >= 4) { const cx4 = x2 + sw + gp + 370, c = cost(cx4, py + 6, W - pad - cx4); o += c.m; bot = Math.max(bot, py + c.h); }
      } else {
        const w = W - 2 * pad, cols = 3, mh = 36;
        let y = 28;
        o += LS(pad, y - 8, 'customers', { size: 15, font: 'd' });
        const a = stack(pad, y, w, CU, cCells, { cols }); o += a.m; y += a.h + 12;
        o += machine(pad, y, w, mh, 'σ', `city='${city}'`, `${CU.length} → ${R.sel.length}`, false); y += mh + 10;
        const b = stack(pad, y, w, R.sel, cCells, { cols, grow: s === 0 ? grow : 1 }); o += b.m; y += b.h + 14;
        if (ji) {
          o += LS(pad, y + 8, 'orders', { size: 15, font: 'd' }); y += 16;
          const c = stack(pad, y, w, OR, oCells, { cols }); o += c.m; y += c.h + 12;
          o += machine(pad, y, w, mh, jsym, B ? 'no ON' : cond, `${R.pairs.length} → ${R.join.length}`, false, B); y += mh + 10;
          const d = stack(pad, y, w, R.join, jCells, { cols, max: 6, grow: s === 1 ? grow : 1 }); o += d.m; y += d.h + 14;
        }
        if (s >= 2) {
          o += machine(pad, y, w, mh, 'π', 'name, total', `${R.join.length} → ${R.uniq}`, false); y += mh + 10;
          const e = stack(pad, y, w, R.res, rCells, { cols, max: 6, grow: s === 2 ? grow : 1 }); o += e.m; y += e.h + 16;
        }
        if (s === 3) { const q = sqlBox(pad, y, w); o += q.m; y += q.h + 10; }
        if (s >= 4) { const c = cost(pad, y + 10, w); o += c.m; y += c.h + 10; }
        bot = y;
      }
      ctx.setH(bot + 18);
      ctx.draw(o);
      const tp = R.pairs.filter((p) => p.ok).length;
      if (B && s >= 1) ctx.say(`No join condition: ${R.sel.length} × ${OR.length} = ${R.pairs.length} pairs all kept, ${R.pairs.length - tp} of them false. At 10,000 customers × 1,000,000 orders that is 10,000,000,000 rows.`);
      else if (s === 0) ctx.say(`σ city = '${city}': ${CU.length} rows in, ${R.sel.length} out. Every column survives.`);
      else if (s === 1) ctx.say(`⋈ tested ${R.sel.length} × ${OR.length} = ${R.pairs.length} pairs and kept the ${R.join.length} whose ids match.`);
      else if (s === 2) ctx.say(`π kept name and total: ${R.join.length} rows in, ${R.uniq} distinct out${R.uniq < R.join.length ? ' (a repeated row counts once in a set)' : ''}.`);
      else if (s === 3) ctx.say('WHERE became σ, JOIN … ON became ⋈, SELECT became π.');
      else ctx.say(`σ first: the join tests ${R.pairs.length} pairs. σ after ⋈: ${CU.length * OR.length} pairs. Both give the same ${R.uniq} row${R.uniq === 1 ? '' : 's'}.`);
    }
    return {
      render: paint,
      onStep(i) { if (i <= 2) { grow = 0; ctx.tween(900, (t) => { grow = t; paint(); }); } else grow = 1; },
    };
  },
});
/* ===================================================================== db.sql */
NX.register({
  id: 'db.sql',
  title: 'Why SQL runs its clauses in a different order',
  hook: 'You write the work order starting with SELECT, but the assembly line starts at FROM. Each station hands its output to the next, and the result is plated last.',
  steps: [
    { t: 'FROM loads every row', x: 'The line starts with the table named in FROM. Every order enters as a card, whatever you typed first. The numbers on the ticket give the real running order.' },
    { t: 'WHERE tests one row at a time', x: 'WHERE keeps rows whose test is TRUE. It sees single rows only, before any groups exist, which is why SUM(total) cannot appear in WHERE.' },
    { t: 'GROUP BY makes piles, HAVING judges piles', x: 'GROUP BY sorts the survivors into one pile per city and totals each pile. HAVING then tests whole piles. Drag the HAVING slider to move the bar.' },
    { t: 'SELECT runs late, ORDER BY last', x: 'Only now does SELECT build the output columns and name SUM(total) as spend. ORDER BY runs after it, so it can use that name. WHERE never could.' },
    { t: 'NULL means unknown', x: 'A NULL coupon is not a value but a blank. Comparing anything with a blank gives UNKNOWN, not TRUE, and WHERE keeps only TRUE. IS NULL is the test that asks about blanks.' },
  ],
  brk: { label: 'write coupon = NULL', x: 'Every comparison with NULL is UNKNOWN, even NULL = NULL, so WHERE drops all 8 rows. The query succeeds and returns nothing: no error, just a silently empty report.' },
  mount(ctx) {
    const R0 = [['Leeds', 40, null], ['Paris', 30, 'SAVE10'], ['Leeds', 25, null], ['Oslo', 60, null], ['Paris', 45, null], ['Leeds', 35, 'SAVE10'], ['Oslo', 20, null], ['Paris', 15, null]].map(([c, t, cp], i) => ({ id: i + 1, c, t, cp }));
    let bar = 60, agg = false;
    ctx.slider('HAVING >', 0, 150, bar, (v) => { bar = v; if (ctx.step < 2) ctx.go(2); else ctx.redraw(); }, { step: 5 });
    const aggBtn = ctx.button('Put the SUM test in WHERE', () => { agg = !agg; aggBtn.setAttribute('aria-pressed', String(agg)); if (ctx.step < 1) ctx.go(1); else ctx.redraw(); }, { pressed: false });
    const run = () => {
      const truth = (r) => (agg ? 'ERROR' : ctx.broken ? 'UNKNOWN' : r.cp === null ? 'TRUE' : 'FALSE');
      const kept = agg ? [] : R0.filter((r) => truth(r) === 'TRUE');
      const groups = [];
      kept.forEach((r) => { let g = groups.find((q) => q.c === r.c); if (!g) groups.push((g = { c: r.c, rows: [] })); g.rows.push(r); });
      groups.forEach((g) => { g.sum = g.rows.reduce((a, r) => a + r.t, 0); g.ok = g.sum > bar; });
      const out = groups.filter((g) => g.ok), sorted = out.slice().sort((a, b) => b.sum - a.sum);
      return { truth, kept, groups, out, sorted };
    };
    function paint() {
      const W = ctx.w, s = ctx.step, B = ctx.broken, wide = W >= NX.WIDE, pad = wide ? 28 : 14, col = ctx.color, R = run();
      const vis = [[1], [1, 2], [1, 2, 3, 4], [1, 2, 3, 4, 5, 6], [1, 2, 3, 4, 5, 6]][s], cur = [[1], [2], [3, 4], [5, 6], [2]][s];
      const whereTxt = agg ? `WHERE SUM(total) > ${bar}` : B ? 'WHERE coupon = NULL' : 'WHERE coupon IS NULL';
      const lines = [['SELECT city, SUM(total) AS spend', 5], ['FROM orders', 1], [whereTxt, 2], ['GROUP BY city', 3], [agg ? '' : `HAVING SUM(total) > ${bar}`, 4], ['ORDER BY spend DESC', 6]];
      const bad = (n) => n === 2 && (agg || B);
      let o = '';
      /* the typed ticket */
      const tw = wide ? 326 : W - 2 * pad, lh = wide ? 26 : 22, th = 40 + lines.length * lh;
      o += NX.sheet(pad, 16, tw, th, { fill: SHEET, stroke: LINE, r: 8 }) + LS(pad + 14, 38, 'as typed', { size: 13, fill: MUTE }) + NX.label(pad + tw - 14, 38, 'runs', { anchor: 'end', size: 13, fill: MUTE });
      lines.forEach(([t, n], i) => {
        const y = 50 + i * lh, on = vis.includes(n), now = cur.includes(n);
        if (now) o += rect(pad + 6, y - 2, tw - 12, lh - 2, NX.mix(col, '#ffffff', 0.75));
        if (t) o += LS(pad + 14, y + lh / 2 + 3, t, { size: 13, font: 'm', halo: false, fill: bad(n) ? RED : now ? '#2b2420' : INK });
        o += `<circle cx="${pad + tw - 22}" cy="${y + lh / 2 - 1}" r="${lh / 2 - 2}" fill="${on ? col : TINT}"/>` + NX.label(pad + tw - 22, y + lh / 2 + 4, String(n), { size: 13, halo: false, fill: on ? NX.onCol(col) : MUTE });
      });
      /* the line */
      const sx = wide ? pad + tw + 36 : pad, sw = W - pad - sx, cols = wide ? 8 : 4, g = 8, cw = (sw - (cols - 1) * g) / cols;
      let y = wide ? 16 : 16 + th + 18;
      const head = (nums, text, note, red) => {
        let m = '', x = sx;
        nums.forEach((n) => { m += `<circle cx="${x + 11}" cy="${y + 8}" r="11" fill="${col}"/>` + NX.label(x + 11, y + 13, String(n), { size: 13, halo: false, fill: NX.onCol(col) }); x += 26; });
        m += LS(x + 4, y + 13, text, { size: 13, font: 'm', fill: red ? RED : INK });
        if (note) m += NX.label(W - pad, y + 13, note, { anchor: 'end', size: 13, fill: red ? RED : MUTE });
        y += 26; return m;
      };
      const card = (x, yy, r, l2, ink2, faded) => { const m = NX.sheet(x, yy, cw, 42, { fill: SHEET, stroke: LINE, r: 5 }) + NX.label(x + cw / 2, yy + 18, `${r.c} ${r.t}`, { size: 13, halo: false }) + NX.label(x + cw / 2, yy + 35, l2, { size: 13, font: 'm', halo: false, fill: ink2 }); return faded ? fade(m, 0.4) : m; };
      const cards = (fn) => { let m = ''; R0.forEach((r, i) => { m += fn(sx + (i % cols) * (cw + g), y + Math.floor(i / cols) * 48, r); }); y += Math.ceil(R0.length / cols) * 48 + 10; return m; };
      const pileW = wide ? 150 : (sw - 2 * g) / 3;
      const piles = (judge) => {
        let m = '';
        if (!R.groups.length) m += LS(sx, y + 22, 'no rows reach this station', { size: 14, fill: RED });
        R.groups.forEach((gr, i) => {
          const x = sx + i * (pileW + g), off = Math.min(gr.rows.length - 1, 2) * 4, fail = judge && !gr.ok;
          for (let k = off; k > 0; k -= 4) m += NX.sheet(x + k, y + k, pileW - off, 42, { fill: SHEET, stroke: LINE, r: 5, shadow: false });
          const top = NX.sheet(x, y, pileW - off, 42, { fill: SHEET, stroke: judge ? (fail ? RED : 'var(--good)') : LINE, r: 5 }) + NX.label(x + (pileW - off) / 2, y + 18, gr.c, { size: 13, halo: false }) +
            NX.label(x + (pileW - off) / 2, y + 35, judge ? `SUM ${gr.sum}` : gr.rows.map((r) => r.t).join(' + '), { size: 13, font: 'm', halo: false, fill: fail ? RED : INK });
          m += (fail ? fade(top, 0.55) : top) + (judge ? (gr.ok ? NX.tick(x + pileW - off - 2, y + 2, 0.55) : NX.crack(x + pileW - off - 2, y + 2, 0.4)) : '');
        });
        y += 56; return m;
      };
      const results = (list, named) => {
        let m = '';
        if (!list.length) m += LS(sx, y + 20, '0 rows', { size: 14, fill: RED });
        list.forEach((gr, i) => { m += rowCard(sx + i * (pileW + g), y, [{ t: gr.c, w: pileW * 0.5 }, { t: String(gr.sum), w: pileW * 0.5, fill: named ? col : null }], { h: 32, size: 13 }); });
        y += 44; return m;
      };
      o += head([1], 'FROM orders', `${R0.length} rows`);
      o += cards((x, yy, r) => card(x, yy, r, r.cp === null ? 'NULL' : r.cp, r.cp === null ? MUTE : INK));
      if (s >= 1) {
        o += head([2], whereTxt.slice(6), agg ? 'error' : `${R.kept.length} of ${R0.length} kept`, agg || B);
        if (agg) { o += chip(sx, y, 'ERROR: aggregates are not allowed in WHERE', { fill: '#c8202f', size: 13 }); y += 40; }
        else o += cards((x, yy, r) => { const t = R.truth(r); return card(x, yy, r, t, t === 'TRUE' ? 'var(--good)' : t === 'FALSE' ? MUTE : RED, t !== 'TRUE'); });
      }
      if (s >= 2) {
        if (wide) { o += head([3], 'GROUP BY city', `${R.groups.length} piles`); o += piles(false); o += head([4], `HAVING SUM(total) > ${bar}`, `${R.out.length} of ${R.groups.length} kept`); o += piles(true); }
        else { o += head([3, 4], `GROUP BY, HAVING > ${bar}`, `${R.out.length} of ${R.groups.length}`); o += piles(true); }
      }
      if (s >= 3) {
        if (wide) { o += head([5], 'SELECT city, SUM(total) AS spend', 'spend named'); o += results(R.out, true); o += head([6], 'ORDER BY spend DESC', 'sorted'); o += results(R.sorted, true); }
        else { o += head([5, 6], 'SELECT …, ORDER BY spend', `${R.sorted.length} rows`); o += results(R.sorted, true); }
      }
      let bot = Math.max(y, 16 + th);
      /* side notes under the ticket (wide) or below the line (narrow) */
      const notes = s === 1 ? ['WHERE sees single rows.', 'No piles exist yet, so', 'SUM(total) is not allowed.'] : s === 3 ? ['ORDER BY spend works:', 'SELECT (5) already named it.', 'WHERE spend > 60 would fail.'] : s === 4 ? ['NULL = NULL   → UNKNOWN', "'SAVE10' = NULL → UNKNOWN", 'NULL IS NULL  → TRUE', 'WHERE keeps only TRUE'] : null;
      if (notes && (wide || s === 4)) {
        const nx = pad, ny = wide ? 16 + th + 24 : y + 4, nw = wide ? tw : W - 2 * pad;
        o += NX.sheet(nx, ny, nw, 18 + notes.length * 22, { fill: TINT, stroke: s === 4 && B ? RED : LINE, r: 8 });
        notes.forEach((t, i) => { o += LS(nx + 14, ny + 26 + i * 22, t, { size: 13, font: s === 4 ? 'm' : 't', halo: false, fill: s === 4 && B && i < 2 ? RED : INK }); });
        bot = Math.max(bot, ny + 18 + notes.length * 22);
      }
      ctx.setH(bot + 16);
      ctx.draw(o);
      const drop = R0.length - R.kept.length;
      if (s === 0) ctx.say(`FROM orders: ${R0.length} rows enter the line, though FROM was typed second.`);
      else if (agg) ctx.say('Error: WHERE runs before GROUP BY, so there is no SUM to test yet. Move the test to HAVING.');
      else if (B) ctx.say(`coupon = NULL is UNKNOWN for all ${R0.length} rows, so WHERE keeps none. The result has 0 rows and no error.`);
      else if (s === 1) ctx.say(`WHERE kept ${R.kept.length} of ${R0.length} rows; ${drop} had a coupon, so the test was FALSE.`);
      else if (s === 2) ctx.say(`${R.groups.length} piles: ${R.groups.map((q) => `${q.c} ${q.sum}`).join(', ')}. HAVING SUM > ${bar} keeps ${R.out.length}.`);
      else if (s === 3) ctx.say(R.sorted.length ? `Result: ${R.sorted.map((q) => `${q.c} ${q.sum}`).join(', ')}. ORDER BY used the name spend that SELECT just created.` : 'No pile passed HAVING, so SELECT has nothing to plate.');
      else ctx.say(`coupon IS NULL: TRUE for ${R.kept.length} rows, FALSE for ${drop}. No row is UNKNOWN, so nothing vanishes silently.`);
    }
    return { render: paint };
  },
});
/* ===================================================================== db.normal */
NX.register({
  id: 'db.normal',
  title: 'How normalization stores each fact exactly once',
  hook: 'One wide sheet copies "DB meets in room R2" onto every DB line. Change one copy and the sheet holds two truths. Normalizing gives every fact a single home.',
  steps: [
    { t: 'One sheet copies the same facts', x: 'Each row is an enrolment, but it also repeats facts about courses and rooms. "DB meets in R2" is written three times, so every change must find all three copies.' },
    { t: 'An update misses a copy', x: 'Moving DB to room R5 changed only the first row. The sheet now says DB meets in two rooms at once, and no query can tell which copy is right.' },
    { t: 'Dependencies are arrows', x: 'X → Y means each X value fixes one Y value. The key {student, course} fixes the tutor. Each red arrow starts somewhere that is not a key: a fact being copied row after row.' },
    { t: '2NF: nothing hangs off part of the key', x: 'room depends on course alone, only half the key. A Courses table stores "DB meets in R2" once. Press the move button now: one cell changes and nothing can disagree.' },
    { t: '3NF: nothing hangs off a non-key column', x: 'bldg depends on room, not on the course. A Rooms table records each building once, and can even list R5, which the sheet had nowhere to write.' },
    { t: 'BCNF: every arrow starts at a key', x: 'tutor → course starts at a non-key, so "Kim teaches DB" repeats per student. Splitting it out fixes that, at a price: one tutor per student per course is no longer enforced by a single key, which is why many designs stop at 3NF.' },
  ],
  brk: { label: 'split on the wrong column', x: 'Splitting into (student, course) and (course, tutor) ignores the arrows: a course does not fix one tutor. Joining back pairs every DB student with every DB tutor and invents enrolments that never happened.' },
  mount(ctx) {
    const BASE = [['Ada', 'DB', 'Kim'], ['Ben', 'DB', 'Kim'], ['Cat', 'DB', 'Lou'], ['Ada', 'OS', 'Max'], ['Dan', 'OS', 'Max'], ['Ben', 'Net', 'Ned']];
    const ROOM = { DB: 'R2', OS: 'R7', Net: 'R7' }, BLDG = { R2: 'East', R5: 'North', R7: 'West' };
    const KC = { key: '#1f7a4a', '2NF': '#c8202f', '3NF': '#c8202f', BCNF: '#c8202f' };
    let moved = true;
    const mv = ctx.button('Move DB to room R5', () => { moved = !moved; mv.setAttribute('aria-pressed', String(moved)); if (ctx.step === 0 || ctx.step === 2) ctx.go(1); else ctx.redraw(); }, { pressed: true });
    const roomOf = (c) => (c === 'DB' && moved ? 'R5' : ROOM[c]);
    const uniq = (rows) => { const seen = new Set(); return rows.filter((r) => { const k = r.join('|'); if (seen.has(k)) return false; seen.add(k); return true; }); };

    function table(x, y, name, heads, rows, o) {
      const cw = o.cw, rh = o.rh, lv = Math.max(0, ...(o.fds || []).map((f) => f.lv)), ay = y + 24 + (lv ? lv * 24 + 14 : 0), col = ctx.color;
      const cxp = (c) => x + c * cw + cw / 2;
      let m = LS(x, y + 14, name, { size: 15, font: 'd' }), tags = '';
      (o.fds || []).forEach((f) => {
        const sx = f.f.reduce((a, c) => a + cxp(c), 0) / f.f.length - (f.f.length > 1 ? 0 : 8), tx = cxp(f.t) + 8, y0 = ay - 3, top = f.lv * 24 + 6, c = f.kind === 'key' ? 'var(--good)' : RED, cy = y0 - top / 0.75;
        if (f.f.length > 1) m += `<path d="M${cxp(f.f[0])},${y0} v-6 H${cxp(f.f[f.f.length - 1])} v6" fill="none" stroke="${c}" stroke-width="2.5"/>`;
        m += `<path d="M${sx},${y0 - (f.f.length > 1 ? 6 : 0)} C${sx},${cy} ${tx},${cy} ${tx},${y0 - 9}" fill="none" stroke="${c}" stroke-width="2.5"/><polygon points="${tx - 6},${y0 - 10} ${tx + 6},${y0 - 10} ${tx},${y0}" fill="${c}"/>`;
        tags += chip((sx + tx) / 2, y0 - top - 10, f.kind, { mid: true, h: 20, size: 13, fill: KC[f.kind], w: TW(f.kind, 13) + 14, shadow: false });
      });
      m += tags + NX.sheet(x, ay, heads.length * cw, rh * (rows.length + 1), { fill: SHEET, stroke: o.bad ? RED : LINE, r: 6 });
      heads.forEach((h, c) => { if (h.key) m += rect(x + c * cw + 3, ay + 3, cw - 6, rh - 6, col); m += NX.label(cxp(c), ay + rh / 2 + 5, h.t, { size: 13, halo: false, fill: h.key ? NX.onCol(col) : MUTE }); });
      rows.forEach((r, i) => {
        const yy = ay + (i + 1) * rh;
        m += `<line x1="${x + 4}" y1="${yy}" x2="${x + heads.length * cw - 4}" y2="${yy}" stroke="var(--line)" stroke-width="1"/>`;
        r.forEach((v, c) => {
          const st = (o.cell && o.cell(i, c, v)) || {};
          if (st.fill) m += rect(x + c * cw + 3, yy + 3, cw - 6, rh - 6, st.fill);
          m += NX.label(cxp(c), yy + rh / 2 + 5, v, { size: 14, halo: false, fill: st.ink || (st.fill && st.fill[0] === '#' ? NX.onCol(st.fill) : INK) });
        });
        if (o.rowMark && o.rowMark(i)) m += NX.crack(x + heads.length * cw + 12, yy + rh / 2, 0.38);
      });
      return { m, w: heads.length * cw + (o.rowMark ? 20 : 0), h: ay - y + rh * (rows.length + 1) };
    }

    function paint() {
      const W = ctx.w, s = ctx.step, B = ctx.broken, wide = W >= NX.WIDE, pad = wide ? 28 : 14, cw = wide ? 84 : 64, rh = wide ? 30 : 27, gap = wide ? 40 : 18;
      const orange = NX.mix(NX.PALETTE[0], '#ffffff', 0.45), blue = NX.mix(NX.PALETTE[1], '#ffffff', 0.55), good = NX.mix('#1f7a4a', '#ffffff', 0.7);
      const H = (names, keys) => names.map((t) => ({ t, key: keys.includes(t) }));
      const tabs = [];
      let say = '';
      if (s <= 2) {
        const rows = BASE.map(([st, c, t], i) => { const r = s === 1 && moved && i === 0 ? 'R5' : ROOM[c]; return [st, c, r, BLDG[r], t]; });
        const cell = (i, c, v) => {
          const r = rows[i];
          if (s === 0 && r[1] === 'DB' && (c === 1 || c === 2)) return { fill: orange };
          if (s === 0 && r[2] === 'R7' && (c === 2 || c === 3)) return { fill: blue };
          if (s === 1 && r[1] === 'DB' && (c === 2 || c === 3)) return moved ? { fill: '#c8202f' } : { fill: orange };
          return null;
        };
        const fds = s === 2 ? [{ f: [0, 1], t: 4, lv: 3, kind: 'key' }, { f: [4], t: 1, lv: 2, kind: 'BCNF' }, { f: [1], t: 2, lv: 1, kind: '2NF' }, { f: [2], t: 3, lv: 1, kind: '3NF' }] : [];
        tabs.push(['Enrolments (one wide sheet)', H(['student', 'course', 'room', 'bldg', 'tutor'], ['student', 'course']), rows, { cell, fds }]);
        const dbRooms = [...new Set(rows.filter((r) => r[1] === 'DB').map((r) => r[2]))];
        say = s === 0 ? '"DB meets in R2" is written 3 times and "R7 is in West" 3 times.' : s === 1 ? (moved ? `UPDATE changed 1 of 3 copies: the sheet now says DB meets in ${dbRooms.join(' and ')}.` : 'All 3 copies agree on R2. Press the move button to update just one row.') : '4 arrows. Only the one from the key is safe; the 3 red ones each mark a copied fact.';
      } else if (B && s === 5) {
        const A = uniq(BASE.map((r) => [r[0], r[1]])), Bt = uniq(BASE.map((r) => [r[1], r[2]]));
        const J = []; A.forEach((a) => Bt.forEach((b) => { if (a[1] === b[0]) J.push([a[0], a[1], b[1]]); }));
        const real = (r) => BASE.some((q) => q[0] === r[0] && q[1] === r[1] && q[2] === r[2]), fake = J.filter((r) => !real(r)).length;
        tabs.push(['(student, course)', H(['student', 'course'], []), A, {}], ['(course, tutor)', H(['course', 'tutor'], []), Bt, {}]);
        tabs.push([`joined back: ${J.length} rows`, H(['student', 'course', 'tutor'], []), J, { bad: true, cell: (i) => (real(J[i]) ? null : { fill: '#c8202f' }), rowMark: (i) => !real(J[i]) }]);
        say = `Joined back on course: ${J.length} rows instead of ${BASE.length}. ${fake} enrolments were invented, such as ${J.filter((r) => !real(r)).slice(0, 1).map((r) => `${r[0]} with ${r[2]}`)[0]}.`;
      } else {
        const enrol = s >= 5 ? BASE.map((r) => [r[0], r[2]]) : BASE.map((r) => [r[0], r[1], r[2]]);
        tabs.push(s >= 5 ? ['Enrol', H(['student', 'tutor'], ['student', 'tutor']), enrol, {}] : ['Enrol', H(['student', 'course', 'tutor'], ['student', 'course']), enrol, { fds: [{ f: [0, 1], t: 2, lv: 2, kind: 'key' }, { f: [2], t: 1, lv: 1, kind: 'BCNF' }] }]);
        if (s >= 5) tabs.push(['Teaches', H(['tutor', 'course'], ['tutor']), uniq(BASE.map((r) => [r[2], r[1]])), { fds: [{ f: [0], t: 1, lv: 1, kind: 'key' }] }]);
        const hot = (i, c, v) => (moved && (v === 'R5' || v === 'North') && (c >= 1 || v === 'R5') ? { fill: col2() } : null);
        if (s === 3) tabs.push(['Courses', H(['course', 'room', 'bldg'], ['course']), Object.keys(ROOM).map((c) => [c, roomOf(c), BLDG[roomOf(c)]]), { cell: hot, fds: [{ f: [0], t: 1, lv: 1, kind: 'key' }, { f: [1], t: 2, lv: 1, kind: '3NF' }] }]);
        else tabs.push(['Courses', H(['course', 'room'], ['course']), Object.keys(ROOM).map((c) => [c, roomOf(c)]), { cell: hot, fds: [{ f: [0], t: 1, lv: 1, kind: 'key' }] }], ['Rooms', H(['room', 'bldg'], ['room']), Object.keys(BLDG).map((r) => [r, BLDG[r]]), { fds: [{ f: [0], t: 1, lv: 1, kind: 'key' }] }]);
        const m = moved ? 'DB moved to R5 by changing 1 cell in Courses; every DB enrolment now reads R5.' : 'DB meets in R2, stored once in Courses.';
        say = s === 3 ? `${m} 1 red arrow left in each table.` : s === 4 ? `${m} Rooms lists R5 even with no course in it.` : 'Every arrow now starts at a key: each fact is stored exactly once.';
      }
      function col2() { return good; }
      /* flow the tables */
      let x = pad, y = 12, rowH = 0, o = '';
      tabs.forEach(([name, heads, rows, opt]) => {
        const t = table(0, 0, name, heads, rows, { cw, rh, ...opt });
        if (x > pad && x + t.w > W - pad) { x = pad; y += rowH + 22; rowH = 0; }
        o += `<g transform="translate(${x},${y})">${t.m}</g>`;
        x += t.w + gap; rowH = Math.max(rowH, t.h);
      });
      /* side notes for the sheet steps */
      const NOTES = [
        ['Copied facts', [['DB meets in R2: 3 copies', orange], ['R7 is in West: 3 copies', blue], ['Kim teaches DB: 2 copies']]],
        ['The update', moved ? [['UPDATE enrolments', 0, 1], ["SET room = 'R5', bldg = 'North'", 0, 1], ["WHERE student = 'Ada'", 0, 1], ["AND course = 'DB';", 0, 1], ['1 row changed. 2 copies still say R2.', '#c8202f']] : [['Press the move button to run the update on one row.']]],
        ['The arrows', [['student, course → tutor: the key', '#1f7a4a'], ['course → room: starts at half the key (2NF)', '#c8202f'], ['room → bldg: starts at a non-key (3NF)', '#c8202f'], ['tutor → course: starts at a non-key (BCNF)', '#c8202f']]],
      ][s];
      if (NOTES && !(B && s === 5)) {
        const nx = wide ? x + 10 : pad, nw = wide ? Math.min(420, W - pad - nx) : W - 2 * pad, chars = Math.floor((nw - 40) / 8.4);
        let ny = wide ? y + 40 : y + rowH + 24, m = LS(nx, ny, NOTES[0], { size: 16, font: 'd' });
        ny += 12;
        NOTES[1].forEach(([t, sw, mono]) => {
          const ls = mono ? [t] : NX.wrap(t, sw ? chars : chars + 3);
          if (sw) m += rect(nx, ny + 6, 16, 16, sw);
          ls.forEach((ln, i) => { m += LS(nx + (sw ? 26 : 0), ny + 20 + i * 19, ln, { size: mono ? 13 : 14, font: mono ? 'm' : 't', fill: sw === '#c8202f' && !mono && NOTES[0] === 'The update' ? RED : INK }); });
          ny += ls.length * 19 + (mono ? 2 : 8);
        });
        o += m; rowH = Math.max(rowH, ny - y + 6);
      }
      ctx.setH(y + rowH + 20);
      ctx.draw(o);
      ctx.say(say);
    }
    return { render: paint, onStep(i) { if (i === 1 && !moved) { moved = true; mv.setAttribute('aria-pressed', 'true'); } } };
  },
});
/* ===================================================================== db.index */
NX.register({
  id: 'db.index',
  title: 'How a B+ tree finds one row in a handful of reads',
  hook: 'A card catalogue with very wide drawers. Each guide card splits the keys into ranges, so a few hops reach any card, even among a billion.',
  steps: [
    { t: 'Leaves hold the keys, in order', x: 'Each box is one disk page. The bottom pages hold every key in sorted order, linked left to right so range scans just walk along. Here a page fits 3 keys; a real 8 KB page fits hundreds.' },
    { t: 'Guide pages route the search', x: 'Pages above the leaves hold only separator keys. Each gap between separators points to the child covering that range: below 52 go left, 52 and up go right.' },
    { t: 'Search: one page per level', x: 'Finding a key reads one page per level, top to bottom. The cost is the height of the tree, not the number of rows. It only helps queries that search on the indexed column.' },
    { t: 'A full leaf splits in two', x: 'An insert into a full leaf splits it into two half-full pages and copies the first key of the new page up as a separator. The tree only grows taller when the root itself splits. Every index must do this on every insert, which is why extra indexes slow writes.' },
    { t: 'Wide beats tall', x: 'Because each page holds hundreds of keys, every level multiplies the reach by hundreds. Drag the slider: a binary tree needs 30 reads for a billion rows; a B+ tree needs about 4.' },
  ],
  brk: { label: 'drop the index', x: 'Without the index the database cannot jump anywhere. It reads every page of the table and checks every row, so the cost grows with the table instead of with the height of a tree.' },
  mount(ctx) {
    const LMAX = 3, IMAX = 3, N = 1e9;
    let root, focus, walk, fan = 300, split, demo, last;
    const Lf = (...k) => ({ leaf: true, keys: k });
    const build = () => {
      const ls = [Lf(5, 9), Lf(12, 18, 21), Lf(27, 31), Lf(37, 42, 46), Lf(52, 58), Lf(63, 67, 71), Lf(80, 88)];
      root = { keys: [52], kids: [{ keys: [12, 27, 37], kids: ls.slice(0, 4) }, { keys: [63, 80], kids: ls.slice(4) }] };
      focus = 42; walk = 99; split = null; demo = false; last = null;
    };
    build();
    const child = (n, k) => { let i = 0; while (i < n.keys.length && k >= n.keys[i]) i++; return i; };
    const path = (k) => { const p = [root]; let n = root; while (!n.leaf) { n = n.kids[child(n, k)]; p.push(n); } return p; };
    const leaves = () => { const out = []; const go = (n) => (n.leaf ? out.push(n) : n.kids.forEach(go)); go(root); return out; };
    function ins(n, k) {
      if (n.leaf) {
        n.keys.push(k); n.keys.sort((a, b) => a - b);
        if (n.keys.length <= LMAX) return null;
        const r = { leaf: true, keys: n.keys.splice(Math.ceil(n.keys.length / 2)) };
        split = { a: n, b: r, sep: r.keys[0], up: [] };
        return { sep: r.keys[0], r };
      }
      const i = child(n, k), res = ins(n.kids[i], k);
      if (!res) return null;
      n.keys.splice(i, 0, res.sep); n.kids.splice(i + 1, 0, res.r); split.up.push(n);
      if (n.keys.length <= IMAX) return null;
      const m = Math.floor(n.keys.length / 2), sep = n.keys[m], r = { keys: n.keys.splice(m + 1), kids: n.kids.splice(m + 1) };
      n.keys.pop(); split.up.push(r);
      return { sep, r };
    }
    function insert(k) {
      if (leaves().some((l) => l.keys.includes(k))) { last = { k, dup: true }; return; }
      if (leaves().length >= 12) { last = { k, full: true }; return; }
      split = null;
      const res = ins(root, k);
      if (res) { root = { keys: [res.sep], kids: [root, res.r] }; split.grew = true; }
      last = { k, split };
      focus = k;
    }
    const num = (v) => { const n = parseInt(String(v).replace(/\D/g, ''), 10); return Number.isFinite(n) ? NX.clamp(n, 1, 99) : null; };
    const animate = () => { walk = 0; return ctx.tween(1500, (t) => { walk = t * path(focus).length; paint(); }); };
    ctx.input('Find key', 'find a key, e.g. 42', (v) => { const n = num(v); if (n == null) return; focus = n; if (ctx.step !== 2) ctx.go(2); else animate(); }, { button: 'Find' });
    ctx.input('Insert key', 'insert a key, e.g. 66', (v) => { const n = num(v); if (n == null) return; demo = true; insert(n); if (ctx.step !== 3) ctx.go(3); else animate(); }, { button: 'Insert' });
    ctx.slider('Keys per page', 2, 500, fan, (v) => { fan = v; if (ctx.step !== 4) ctx.go(4); else ctx.redraw(); });
    ctx.button('Reset', () => { build(); ctx.redraw(); });

    function paint() {
      const W = ctx.w, s = ctx.step, B = ctx.broken, wide = W >= NX.WIDE, pad = wide ? 28 : 14, col = ctx.color, sun = NX.PALETTE[2];
      const levels = []; (function walkL(n, d) { (levels[d] = levels[d] || []).push(n); if (!n.leaf) n.kids.forEach((c) => walkL(c, d + 1)); })(root, 0);
      const LV = levels.length, lfs = levels[LV - 1], P = path(focus), found = P[P.length - 1].keys.includes(focus);
      const show = (d) => s >= 1 || d === LV - 1, onPath = (n) => s >= 2 && P.indexOf(n) >= 0 && P.indexOf(n) < walk;
      const reads = Math.min(P.length, Math.floor(walk + 1e-9));
      let o = '';
      /* geometry */
      const pos = new Map();
      let pw, ph = 34, treeBot;
      if (wide) {
        const gap = 12; pw = Math.min(104, (W - 2 * pad - (lfs.length - 1) * gap) / lfs.length);
        const span = lfs.length * pw + (lfs.length - 1) * gap, x0 = (W - span) / 2, top = s === 0 ? 60 : 50;
        lfs.forEach((l, i) => pos.set(l, { x: x0 + i * (pw + gap), y: top + (LV - 1) * 86 }));
        for (let d = LV - 2; d >= 0; d--) levels[d].forEach((n) => { const a = pos.get(n.kids[0]), b = pos.get(n.kids[n.kids.length - 1]); pos.set(n, { x: (a.x + b.x) / 2, y: top + d * 86 }); });
        treeBot = top + (LV - 1) * 86 + ph;
      } else {
        const gx = 12; pw = Math.min(96, (W - 2 * pad - (LV - 1) * gx) / LV);
        lfs.forEach((l, i) => pos.set(l, { x: pad + (LV - 1) * (pw + gx), y: 30 + i * 42 }));
        for (let d = LV - 2; d >= 0; d--) levels[d].forEach((n) => { const a = pos.get(n.kids[0]), b = pos.get(n.kids[n.kids.length - 1]); pos.set(n, { x: pad + d * (pw + gx), y: (a.y + b.y) / 2 }); });
        treeBot = 30 + lfs.length * 42 - 8;
      }
      const slotW = (pw - 10) / LMAX;
      let tree = '';
      /* edges */
      levels.forEach((lv, d) => lv.forEach((n) => {
        if (n.leaf || !show(d)) return;
        const p = pos.get(n);
        n.kids.forEach((c, i) => {
          const q = pos.get(c), hot = onPath(n) && onPath(c);
          const x1 = wide ? p.x + 5 + i * slotW : p.x + pw, y1 = wide ? p.y + ph : p.y + ph / 2, x2 = wide ? q.x + pw / 2 : q.x, y2 = wide ? q.y : q.y + ph / 2;
          tree += `<path d="M${x1},${y1} C${wide ? `${x1},${y1 + 30} ${x2},${y2 - 30}` : `${x1 + 10},${y1} ${x2 - 10},${y2}`} ${x2},${y2}" fill="none" stroke="${hot ? col : LINE}" stroke-width="${hot ? 4 : 2}"/>`;
        if (s === 1 && n === root && i < 2) tree += NX.label(wide ? (x1 + x2) / 2 : p.x + pw / 2, wide ? (y1 + y2) / 2 - 6 : i ? p.y + ph + 22 : p.y - 12, i ? `≥ ${n.keys[0]} ${wide ? '' : '↓'}` : `< ${n.keys[0]} ${wide ? '' : '↑'}`, { size: 14, fill: col, weight: 800 });
        });
      }));
      /* leaf chain */
      lfs.forEach((l, i) => { if (!i) return; const a = pos.get(lfs[i - 1]), b = pos.get(l); tree += wide ? NX.arrow(a.x + pw + 1, a.y + ph / 2, b.x - 1, b.y + ph / 2, { head: 6, width: 1.5, color: MUTE }) : NX.arrow(a.x + pw - 12, a.y + ph + 1, b.x + pw - 12, b.y - 1, { head: 6, width: 1.5, color: MUTE }); });
      /* pages */
      levels.forEach((lv, d) => lv.forEach((n) => {
        if (!show(d)) return;
        const p = pos.get(n), hot = onPath(n), isNew = s >= 3 && split && (n === split.a || n === split.b || split.up.includes(n));
        tree += NX.sheet(p.x, p.y, pw, ph, { fill: hot ? NX.mix(col, '#ffffff', 0.7) : SHEET, stroke: hot ? col : isNew ? sun : LINE, sw: hot || isNew ? 3 : 2, r: 5 });
        for (let j = 0; j < (n.leaf ? LMAX : IMAX); j++) {
          const k = n.keys[j], sx = p.x + 5 + j * slotW;
          if (k == null) { tree += rect(sx + 2, p.y + 6, slotW - 4, ph - 12, 'none', { stroke: LINE, dash: '3 3', sw: 1.2 }); continue; }
          const hit = hot && n.leaf && k === focus && s >= 2, sep = s >= 3 && split && !n.leaf && k === split.sep && split.up.includes(n);
          if (hit || sep) tree += rect(sx + 1, p.y + 5, slotW - 2, ph - 10, hit ? col : sun);
          tree += NX.label(sx + slotW / 2, p.y + ph / 2 + 5, String(k), { size: 13, halo: false, fill: hit ? NX.onCol(col) : sep ? '#2b2420' : hot ? '#2b2420' : INK });
        }
      }));
      o += B ? fade(tree, 0.25) : tree;
      let bot = treeBot;
      if (s === 0) {
        const t = 'Each box is one disk page. A real 8 KB page holds hundreds of keys; these hold 3.';
        o += wide ? NX.label(W / 2, 30, t, { size: 15, fill: MUTE }) : NX.para(pad, 44, t, Math.floor((pos.get(lfs[0]).x - pad - 16) / 8), { anchor: 'start', size: 14, fill: MUTE, lh: 19 });
      }
      const counter = (x, y, text, bad) => chip(x, y, text, { fill: bad ? '#c8202f' : col, size: 14 });
      if (s >= 2 && !B) {
        const t = `page reads: ${reads}`;
        o += wide ? counter(pad, 14, t) : counter(pad, bot + 14, t);
        if (!wide) bot += 50;
      }
      /* fan-out panel */
      const panelW = wide ? Math.min(620, W - 2 * pad) : W - 2 * pad, px = wide ? (W - panelW) / 2 : pad;
      if (B) {
        const order = leaves().flatMap((l) => l.keys), r = NX.rng(11), heap = order.map((k) => [r(), k]).sort((a, b) => a[0] - b[0]).map((p) => p[1]);
        const pages = []; for (let i = 0; i < heap.length; i += 3) pages.push(heap.slice(i, i + 3));
        const cols = wide ? pages.length : 3, hw = Math.min(104, (panelW - (cols - 1) * 10) / cols), hy = bot + 46;
        o += NX.crack(W / 2, wide ? (50 + treeBot) / 2 : bot / 2, 1.4) + LS(px, hy - 14, `No index: scan the table, page by page, for ${focus}`, { size: 15, font: 'd', fill: RED });
        pages.forEach((pg, i) => {
          const x = px + (i % cols) * (hw + 10), y = hy + Math.floor(i / cols) * 46;
          o += NX.sheet(x, y, hw, ph, { fill: NX.mix('#c8202f', '#ffffff', 0.85), stroke: RED, r: 5 }) + NX.label(x + hw / 2, y + 22, pg.join('  '), { size: 13, halo: false, fill: pg.includes(focus) ? '#c8202f' : '#2b2420' });
        });
        bot = hy + Math.ceil(pages.length / cols) * 46;
        o += counter(px, bot + 4, `page reads: ${pages.length} (the tree needed ${P.length})`, true);
        bot += 44;
      } else if (s >= 4) {
        const bin = Math.ceil(Math.log2(N)), bt = Math.ceil(Math.log(N) / Math.log(fan) - 1e-9), lw = wide ? 230 : 150, bw = panelW - lw - 50, y = bot + 34;
        o += LS(px, y, '1,000,000,000 rows: page reads per lookup', { size: 15, font: 'd' });
        [[wide ? 'binary tree (2 per node)' : 'binary tree', bin, MUTE], [wide ? `B+ tree (${fan} keys per page)` : `B+ tree, ${fan}/page`, bt, col]].forEach(([lab, v, c], i) => {
          const yy = y + 14 + i * 34;
          o += LS(px, yy + 17, lab, { size: 14 }) + rect(px + lw, yy + 4, Math.max(4, bw * (v / bin)), 20, c) + LS(px + lw + bw * (v / bin) + 8, yy + 19, String(v), { size: 14 });
        });
        bot = y + 86;
      }
      ctx.setH(bot + 18);
      ctx.draw(o);
      const nk = leaves().reduce((a, l) => a + l.keys.length, 0);
      if (B) ctx.say(`No index: read all ${Math.ceil(nk / 3)} pages and checked ${nk} rows to find ${focus}; the tree needed ${P.length} reads. At 100 rows per page, 1 billion rows is 10,000,000 page reads.`);
      else if (s === 0) ctx.say(`${lfs.length} leaf pages hold ${nk} keys in order, each linked to the next.`);
      else if (s === 1) ctx.say(`The root sends keys below ${root.keys[0]} left and ${root.keys[0]} or more right. ${LV} levels in all.`);
      else if (s === 2) ctx.say(`Find ${focus}: ${P.length} page reads, one per level. ${found ? `Found in a leaf with ${P[P.length - 1].keys.join(', ')}.` : `${focus} is not in the index.`}`);
      else if (s === 3) ctx.say(!last ? 'Insert a key to watch a leaf fill up and split.' : last.dup ? `${last.k} is already in the index.` : last.full ? 'The stage is full. Reset to insert more keys.' : last.split ? `Inserted ${last.k} into a full leaf: it split into [${last.split.a.keys.join(' ')}] and [${last.split.b.keys.join(' ')}], and ${last.split.sep} was copied up${last.split.grew ? '. The root split too, so the tree grew a level' : ''}.` : `Inserted ${last.k} into a leaf with room: no split needed.`);
      else ctx.say(`1 billion rows: a binary tree needs ${Math.ceil(Math.log2(N))} reads; a B+ tree with ${fan} keys per page needs ${Math.ceil(Math.log(N) / Math.log(fan) - 1e-9)}.`);
    }
    return {
      render: paint,
      onStep(i) { if (i === 3 && !demo) { demo = true; insert(66); } if (i === 2 || i === 3) animate(); else walk = 99; },
    };
  },
});
/* ===================================================================== db.txn */
NX.register({
  id: 'db.txn',
  title: 'How a write-ahead log makes a transfer all or nothing',
  hook: 'A bank clerk keeps a journal. Before touching any ledger page she writes down what she is about to change, so after a power cut the journal says what to finish and what to take back.',
  steps: [
    { t: 'A transfer is two writes', x: 'Moving £100 from A to B changes two pages. Pages are edited in memory and copied to disk later, so memory and disk often disagree. In between the two writes, £100 is in flight.' },
    { t: 'Write the journal first', x: 'Every change is appended to the log with its before and after values. The rule is write-ahead: a page may reach disk only after the log records describing it are on disk.' },
    { t: 'COMMIT forces the log, not the pages', x: 'COMMIT appends a commit record and flushes the log to disk. That one sequential write makes the transaction durable. Page B can stay in memory and be written whenever convenient.' },
    { t: 'Crash: memory is gone', x: 'A crash wipes memory, including log records not yet flushed. The disk now holds a mix of old and new pages. Drag the crash point to see different mixes.' },
    { t: 'Restart: redo winners, undo losers', x: 'Recovery reads the log. A transaction with a commit record is redone from after-values; one without is undone from before-values. Try crashing after event 3 or 4 to see an undo.' },
  ],
  brk: { label: 'skip the log', x: 'With no journal, restart finds a half-written transfer and no record of what was in flight. It cannot finish or undo the change, so the debit stays and the credit never happens.' },
  mount(ctx) {
    const EV = ['begin', 'A: −£100', 'A to disk', 'B: +£100', 'commit', 'B to disk'];
    let k = 5, touched = false;
    const sl = ctx.slider('Crash point: after event', 1, 6, k, (v) => { k = v; touched = true; ctx.redraw(); });
    const state = () => {
      const B = ctx.broken;
      const mem = { A: k >= 2 ? 400 : 500, B: k >= 4 ? 300 : 200, dA: k === 2, dB: k >= 4 && k < 6 };
      const disk = { A: k >= 3 ? 400 : 500, B: k >= 6 ? 300 : 200 };
      const recs = [['T1 begin', 1, 3], ['T1 A: 500 → 400', 2, 3], ['T1 B: 200 → 300', 4, 5], ['T1 commit', 5, 5]].map(([t, made, fl]) => ({ t, made: k >= made, flushed: k >= fl }));
      const committed = !B && recs[3].flushed;
      const fin = { ...disk }, acts = {};
      if (!B) {
        if (committed) { if (fin.B !== 300) acts.B = 'redo'; if (fin.A !== 400) acts.A = 'redo'; fin.A = 400; fin.B = 300; }
        else if (recs[1].flushed && fin.A === 400) { acts.A = 'undo'; fin.A = 500; }
      }
      return { B, mem, disk, recs, committed, fin, acts };
    };
    function page(x, y, w, name, val, o = {}) {
      const h = 56;
      if (o.lost) return rect(x, y, w, h, 'none', { stroke: MUTE, dash: '6 5', r: 6 }) + NX.label(x + w / 2, y + 33, `page ${name}: lost`, { size: 14, fill: MUTE });
      let m = NX.sheet(x, y, w, h, { fill: SHEET, stroke: o.stroke || LINE, r: 6 }) + LS(x + 12, y + 22, `page ${name}`, { size: 13, fill: MUTE, halo: false }) + LS(x + 12, y + 46, `£${val}`, { size: 20, font: 'd', halo: false, fill: o.ink || INK });
      if (o.tag) m += chip(x + w - 10 - (TW(o.tag, 13) + 16), y + 28, o.tag, { h: 22, size: 13, fill: o.tagFill || '#f0b43c', w: TW(o.tag, 13) + 16, shadow: false });
      return m;
    }
    function paint() {
      const W = ctx.w, s = ctx.step, wide = W >= NX.WIDE, pad = wide ? 28 : 14, col = ctx.color, S = state(), crashed = s >= 3;
      let o = '', y = 14;
      /* timeline */
      const perRow = wide ? 6 : 3, tw = (W - 2 * pad) / perRow;
      EV.forEach((e, i) => {
        const r = Math.floor(i / perRow), cx = pad + (i % perRow) * tw + tw / 2, cy = y + 22 + r * 66, done = i < k, lbl = S.B && i === 4 ? 'commit (no log)' : e;
        if (i % perRow) o += `<line x1="${cx - tw + 22}" y1="${cy}" x2="${cx - 22}" y2="${cy}" stroke="${done ? col : LINE}" stroke-width="3"/>`;
        o += NX.token(cx, cy, String(i + 1), { r: 18, fill: done ? col : '#bdb5a8', op: done ? 1 : 0.6 }) + NX.label(cx, cy + 38, lbl, { size: 13, fill: done ? INK : MUTE });
        if (i === k - 1) o += crashed ? bolt(cx + Math.min(tw / 2, 40), cy - 2, 0.9) : LS(cx + 24, cy - 14, 'now', { size: 13, fill: col });
      });
      y += Math.ceil(EV.length / perRow) * 66 + 36;
      /* panels */
      const zw = wide ? (W - 2 * pad - 2 * 24) / 3 : W - 2 * pad, pw = wide ? zw - 24 : (zw - 34) / 2, zh = wide ? 214 : 92, lh = wide ? 214 : S.B ? 92 : 200;
      const zones = wide ? [[pad, y], [pad + zw + 24, y], [pad + 2 * (zw + 24), y]] : [[pad, y], [pad, y + 92 + 30], [pad, y + 92 + 30 + lh + 30]];
      const [mz, lz, dz] = zones;
      /* memory */
      o += NX.zone(mz[0], mz[1], zw, zh, crashed ? 'memory: wiped by the crash' : 'memory (fast, lost in a crash)', { color: crashed ? RED : LINE, textFill: crashed ? RED : MUTE });
      const mp = (i) => (wide ? [mz[0] + 12, mz[1] + 18 + i * 70] : [mz[0] + 12 + i * (pw + 10), mz[1] + 18]);
      ['A', 'B'].forEach((n, i) => { const [x, yy] = mp(i); o += page(x, yy, pw, n, S.mem[n], { lost: crashed, tag: S.mem['d' + n] ? 'dirty' : '' }); });
      if (wide && !crashed) o += LS(mz[0] + 14, mz[1] + zh - 16, `memory total: £${S.mem.A + S.mem.B}`, { size: 14, fill: S.mem.A + S.mem.B === 700 ? INK : RED });
      /* log */
      if (s >= 1 || S.B) {
        o += NX.zone(lz[0], lz[1], zw, lh, S.B ? 'log: switched off' : 'log (append-only journal)', { color: S.B ? RED : col, textFill: S.B ? RED : INK });
        if (S.B) o += NX.crack(lz[0] + zw / 2, lz[1] + lh / 2 - (wide ? 0 : 12), wide ? 1.2 : 0.8) + NX.label(lz[0] + zw / 2, lz[1] + lh / 2 + (wide ? 44 : 26), 'nothing is written down', { size: 14, fill: RED });
        else S.recs.forEach((r, i) => {
          if (!r.made) return;
          const x = lz[0] + 12, yy = lz[1] + 16 + i * 38, w = zw - 24, lost = crashed && !r.flushed;
          const act = s >= 4 && r.flushed && i > 0 && i < 3 ? (S.committed ? 'redo' : 'undo') : '';
          let m = NX.sheet(x, yy, w, 30, { fill: r.flushed ? SHEET : TINT, stroke: i === 3 ? col : LINE, dash: r.flushed ? null : '5 4', r: 5, shadow: r.flushed }) + LS(x + 10, yy + 20, r.t, { size: 13, font: 'm', halo: false });
          m += act ? chip(x + w - 58, yy + 4, act, { w: 50, h: 22, size: 13, fill: act === 'redo' ? '#1f7a4a' : '#5a7ec8', shadow: false }) : NX.label(x + w - 10, yy + 20, r.flushed ? 'on disk' : 'buffer', { anchor: 'end', size: 13, halo: false, fill: MUTE });
          o += lost ? fade(m, 0.35) + `<line x1="${x + 6}" y1="${yy + 15}" x2="${x + w - 6}" y2="${yy + 15}" stroke="var(--red)" stroke-width="2"/>` : m;
        });
        if (!S.B && s >= 2 && !crashed) o += LS(lz[0] + 14, lz[1] + lh - 16, S.recs[3].made ? 'commit flushed the whole log' : 'no commit record yet', { size: 14, fill: S.recs[3].made ? col : MUTE });
      }
      /* disk */
      const dk = s >= 4 ? S.fin : S.disk, dtot = dk.A + dk.B;
      o += NX.zone(dz[0], dz[1], zw, zh, s >= 4 ? 'disk after restart' : 'disk (survives a crash)', { color: LINE });
      const dp = (i) => (wide ? [dz[0] + 12, dz[1] + 18 + i * 70] : [dz[0] + 12 + i * (pw + 10), dz[1] + 18]);
      ['A', 'B'].forEach((n, i) => { const [x, yy] = dp(i), act = s >= 4 && S.acts[n]; o += page(x, yy, pw, n, dk[n], { tag: act || (dk[n] !== S.mem[n] && !crashed ? 'stale' : ''), tagFill: act === 'redo' ? '#1f7a4a' : act === 'undo' ? '#5a7ec8' : '#f0b43c', stroke: act ? col : null }); });
      const bad = dtot !== 700, ty = wide ? dz[1] + zh - 16 : dz[1] + zh + 22;
      if (s >= 3 || wide) o += LS(dz[0] + 14, ty, `${s >= 4 ? 'after restart' : 'disk total'}: £${dtot}${bad && s >= 3 ? `, £${700 - dtot} missing` : ''}`, { size: 14, fill: bad && s >= 3 ? RED : INK });
      if (s >= 4 && bad) o += NX.crack(dz[0] + zw - 24, ty - 5, 0.7);
      else if (s >= 4) o += NX.tick(dz[0] + zw - 24, ty - 5, 0.8);
      const bot = wide ? y + zh + 14 : ty + 16;
      ctx.setH(bot + 10);
      ctx.draw(o);
      const d = S.disk;
      if (s === 0) ctx.say(`After event ${k}: memory has A = £${S.mem.A}, B = £${S.mem.B}; disk has A = £${d.A}, B = £${d.B}.`);
      else if (S.B && s < 3) ctx.say('No log: nothing records which pages belong to an unfinished transfer.');
      else if (s === 1) ctx.say(`${S.recs.filter((r) => r.made).length} log records written, ${S.recs.filter((r) => r.flushed).length} on disk.${k >= 3 ? ' Page A reached disk only after its log record did.' : ''}`);
      else if (s === 2) ctx.say(k >= 5 ? `Committed: the log is on disk, while page B is ${k >= 6 ? 'now on disk too' : 'still only in memory, and that is fine'}.` : 'Not committed yet: no commit record exists.');
      else if (s === 3) ctx.say(`Crash after event ${k}: memory is gone. Disk holds A = £${d.A}, B = £${d.B}, total £${d.A + d.B}.`);
      else if (S.B) ctx.say(d.A + d.B === 700 ? 'No log, but this time the disk happens to be consistent. Move the crash point.' : `No log to read. Disk keeps A = £${d.A}, B = £${d.B}: £${700 - d.A - d.B} has vanished${k >= 5 ? ', after the customer was told it worked' : ''}.`);
      else if (S.committed) ctx.say(`T1 has a commit record: redo it. ${S.acts.B ? 'B set to £300 from the log.' : 'Pages already match.'} Total £${S.fin.A + S.fin.B}.`);
      else ctx.say(S.acts.A ? 'T1 has no commit record: undo it. A restored to £500 from the before-value. Total £700.' : 'Nothing from T1 reached disk, so there is nothing to undo. Total £700.');
    }
    return { render: paint, onStep(i) { if (!touched) { k = [4, 4, 5, 5, 5][i]; sl.value = k; if (sl.nextElementSibling) sl.nextElementSibling.textContent = k; } } };
  },
});
/* ===================================================================== db.isolation */
NX.register({
  id: 'db.isolation',
  title: 'Which anomalies each isolation level lets through',
  hook: 'Two clerks share one ledger. The isolation level is the house rule for how much of the other clerk\'s pencil marks you may see before they are inked in.',
  steps: [
    { t: 'Two transactions, one row', x: 'T1 has pencilled A = 50 but not committed. T2 now reads A. Whether T2 sees the pencil mark or the inked value 100 depends only on the isolation level.' },
    { t: 'Dirty read', x: 'If T2 may read the pencil mark and T1 then rolls back, T2 acted on a value that never officially existed. Read Committed and stricter levels only show committed data.' },
    { t: 'Non-repeatable read', x: 'T2 reads A twice. Between the reads T1 commits a change. Under Read Committed the second read sees the new value, so one transaction gets two answers to the same question.' },
    { t: 'Phantom', x: 'T2 counts rows matching a condition, T1 inserts a matching row and commits, and T2 counts again. The standard allows the new phantom row at Repeatable Read; many engines block it there anyway.' },
    { t: 'Each level is a list of what gets through', x: 'Stricter levels block more anomalies but make transactions wait or retry more often. Serializable does not run transactions one at a time; it only promises the result matches some one-at-a-time order.' },
  ],
  brk: { label: 'force Read Uncommitted', x: 'T2 copies the pencilled 50 into a committed report, then T1 rolls back. The ledger says 100 and the report says 50 forever: a decision was made on data that never existed.' },
  mount(ctx) {
    const NAMES = ['Read Uncommitted', 'Read Committed', 'Repeatable Read', 'Serializable'], SHORT = ['RU', 'RC', 'RR', 'SER'];
    let lv = 1;
    const btns = SHORT.map((t, i) => ctx.button(NAMES[i], () => { lv = i; btns.forEach((b, j) => b.setAttribute('aria-pressed', String(j === i))); ctx.redraw(); }, { pressed: i === lv }));
    const T1 = NX.PALETTE[0], T2 = NX.PALETTE[1];
    function scen(L) {
      const dirty = L === 0, nonrep = L <= 1, phantom = L <= 2;
      return [
        { name: 'Dirty read', bad: dirty, ops: [[0, 1, 'A := 50'], [1, 2, 'read', dirty ? 50 : 100, dirty], [2, 1, 'rollback'], [3, 2, 'report', dirty ? 50 : 100, dirty]], out: dirty ? 'report says 50, A is 100' : 'saw the committed 100' },
        { name: 'Non-repeatable read', bad: nonrep, ops: [[0, 2, 'read', 100], [1, 1, 'A := 50'], [2, 1, 'commit'], [3, 2, 'read', nonrep ? 50 : 100, nonrep]], out: nonrep ? 'same read, new answer' : 'both reads say 100' },
        { name: 'Phantom', bad: phantom, ops: [[0, 2, 'count', 2], [1, 1, 'insert', 70], [2, 1, 'commit'], [3, 2, 'count', phantom ? 3 : 2, phantom]], out: phantom ? (L === 2 ? 'phantom (the standard allows it)' : 'a phantom row appeared') : 'still 2 rows' },
      ];
    }
    function paint() {
      const W = ctx.w, s = ctx.step, B = ctx.broken, wide = W >= NX.WIDE, pad = wide ? 28 : 14, col = ctx.color, L = B ? 0 : lv, SC = scen(L);
      let o = '', y = 12;
      o += LS(pad, y + 16, `Isolation level: ${NAMES[L]}${B ? ' (forced)' : ''}`, { size: 16, font: 'd', fill: B ? RED : INK });
      y += 34;
      const nShow = s === 0 ? 1 : Math.min(3, s), labW = wide ? 170 : 0, outW = wide ? 230 : 0, lx = pad + labW + (wide ? 30 : 34), lw = W - pad - outW - lx - 10, slot = lw / 4;
      for (let i = 0; i < nShow; i++) {
        const sc = SC[i], ops = s === 0 ? sc.ops.slice(0, 2) : sc.ops, showOut = s > 0;
        if (wide) o += LS(pad, y + 38, sc.name, { size: 15, font: 'd' }) + LS(pad, y + 58, `step ${i + 2}`, { size: 13, fill: MUTE });
        else { o += LS(pad, y + 14, sc.name, { size: 15, font: 'd' }); y += 22; }
        [1, 2].forEach((t, k) => {
          const ly = y + 18 + k * (wide ? 40 : 46);
          o += `<line x1="${lx}" y1="${ly}" x2="${lx + lw}" y2="${ly}" stroke="var(--line)" stroke-width="3" stroke-linecap="round"/>` + NX.token(lx - (wide ? 14 : 20), ly, `T${t}`, { r: wide ? 15 : 14, fill: t === 1 ? T1 : T2, size: 13 });
        });
        ops.forEach(([at, t, main, val, flag]) => {
          const ly = y + 18 + (t - 1) * (wide ? 40 : 46), text = val == null ? main : `${main}${main === 'insert' ? ' ' : main === 'report' ? ': ' : ' → '}${val}`;
          const fill = flag ? '#c8202f' : NX.mix(t === 1 ? T1 : T2, '#ffffff', 0.6), ink = flag ? '#ffffff' : '#2b2420';
          if (wide || val == null) o += chip(lx + at * slot + slot / 2, ly - 14, text, { mid: true, w: Math.min(slot - 6, TW(text, 13) + 18), size: 13, fill, ink });
          else { const cx = lx + at * slot + slot / 2, w = slot - 6; o += NX.sheet(cx - w / 2, ly - 19, w, 38, { fill, r: 6 }) + NX.label(cx, ly - 4, main, { size: 13, halo: false, fill: ink }) + NX.label(cx, ly + 13, String(val), { size: 13, halo: false, fill: ink }); }
        });
        if (showOut) {
          const ok = !sc.bad, ox = wide ? W - pad - outW + 6 : pad, oy = wide ? y + 26 : y + 92;
          o += (ok ? NX.tick(ox + 10, oy + 10, 0.7) : NX.crack(ox + 10, oy + 10, 0.5)) + LS(ox + 28, oy + 15, sc.out, { size: 14, fill: ok ? 'var(--good)' : RED });
          if (B && i === 0 && wide) o += NX.crack(lx + 3 * slot + slot / 2 + 64, y + 58, 0.5);
        }
        y += wide ? 100 : s === 0 ? 96 : 126;
      }
      if (s === 0) {
        const rx = wide ? lx - 10 : pad, rw = wide ? 2 * slot + 20 : W - 2 * pad, ry = y + 16, pc = wide ? lx + slot / 2 : pad + rw * 0.25, ic = wide ? lx + slot * 1.5 : pad + rw * 0.75, top = y - (wide ? 100 : 96);
        o += NX.sheet(rx, ry, rw, 96, { fill: SHEET, stroke: LINE, r: 8 });
        [[pc, wide ? 'pencil, T1 only' : 'pencil (T1)', '50', T1], [ic, wide ? 'ink, committed' : 'ink (committed)', '100', '#6d6056']].forEach(([cx, lab, v, c]) => {
          o += NX.label(cx, ry + 80, lab, { size: 13, halo: false, fill: c === T1 ? T1 : INK }) + chip(cx, ry + 16, v, { mid: true, w: 64, h: 40, size: 20, fill: c === T1 ? NX.mix(T1, '#ffffff', 0.6) : TINT, dash: c === T1 ? '5 4' : null, stroke: c === T1 ? T1 : LINE, ink: c === T1 ? '#2b2420' : INK });
        });
        if (wide) o += LS(rx + rw + 12, ry + 54, 'row A', { size: 14, fill: MUTE });
        o += NX.arrow(lx + slot / 2, top + 32, pc, ry + 12, { color: T1, width: 2.5 }) + NX.arrow(lx + slot * 1.5, top + 18 + (wide ? 40 : 46) + 20, L === 0 ? pc + 26 : ic, ry + 12, { color: T2, width: 2.5, curve: L === 0 ? -16 : 0 });
        y = ry + 108;
      }
      if (s >= 4) {
        const cols = ['dirty', 'non-rep.', 'phantom'], mw = wide ? 520 : W - 2 * pad, c0 = wide ? 180 : 128, cwm = (mw - c0) / 3, rh = 28, my = y + 6;
        o += NX.sheet(pad, my, mw, rh * 5, { fill: SHEET, stroke: LINE, r: 8 });
        cols.forEach((c, j) => { o += NX.label(pad + c0 + j * cwm + cwm / 2, my + 19, c, { size: 13, fill: MUTE, halo: false }); });
        NAMES.forEach((n, r) => {
          const yy = my + (r + 1) * rh, sc = scen(r), hot = r === L;
          if (hot) o += rect(pad + 3, yy + 2, mw - 6, rh - 4, B ? NX.mix('#c8202f', '#ffffff', 0.75) : NX.mix(col, '#ffffff', 0.7));
          o += LS(pad + 12, yy + 19, wide ? n : SHORT[r] === 'SER' ? 'Serializable' : n.replace('Read ', 'R. '), { size: 13, halo: false, fill: hot ? '#2b2420' : INK });
          sc.forEach((q, j) => { const cx = pad + c0 + j * cwm + cwm / 2; o += q.bad ? NX.crack(cx, yy + 14, 0.38) : NX.tick(cx, yy + 14, 0.5); });
        });
        if (wide) o += NX.para(pad + mw + 30, my + 22, 'A cross means the anomaly gets through. Serializable blocks all three without running transactions one at a time: it may make one wait, or abort it and ask for a retry.', Math.floor((W - 2 * pad - mw - 30) / 8.2), { anchor: 'start', size: 14, fill: MUTE, lh: 20 });
        y = my + rh * 5 + 4;
      }
      ctx.setH(y + 14);
      ctx.draw(o);
      const through = SC.slice(0, Math.max(1, nShow)).filter((q) => q.bad).map((q) => q.name.toLowerCase());
      if (B) ctx.say('Read Uncommitted: T2 read the pencilled 50 and committed a report. T1 rolled back, so A is 100 while the report says 50.');
      else if (s === 0) ctx.say(`${NAMES[L]}: T2 reads ${L === 0 ? '50, the uncommitted pencil mark' : '100, the last committed value'}.`);
      else if (s < 4) ctx.say(`${NAMES[L]}: ${SC[s - 1].bad ? `the ${SC[s - 1].name.toLowerCase()} gets through` : `the ${SC[s - 1].name.toLowerCase()} is blocked`}. Try another level.`);
      else ctx.say(`${NAMES[L]} lets through: ${through.length ? through.join(', ') : 'none of the three'}.`);
    }
    return { render: paint };
  },
});
/* ===================================================================== db.locking */
NX.register({
  id: 'db.locking',
  title: 'How two-phase locking keeps order and causes deadlocks',
  hook: 'Each transaction climbs a mountain of locks: on the way up it may only take keys, on the way down it may only hand them back. Two climbers holding the key the other needs freeze on the slope.',
  steps: [
    { t: 'Readers share, writers wait', x: 'A shared (S) lock lets many readers in at once. An exclusive (X) lock is for writing, and it must wait until every other lock on the row has gone. Readers never block readers.' },
    { t: 'Grow, then shrink', x: 'Two-phase locking means a transaction takes all the locks it needs before releasing any. The peak is its lock point. Most engines hold write locks until commit, so the shrink happens all at once.' },
    { t: 'A conflict waits in line', x: 'T2 asks for row A while T1 holds it, so T2 queues. The wait-for graph gets an arrow T2 → T1. Drag the time slider to watch the queue form and clear.' },
    { t: 'Same order, no cycle', x: 'Both transactions lock A before B. T2 waits while holding nothing, so no arrow can ever point back at it. Both finish, one after the other.' },
    { t: 'The detector hunts for cycles', x: 'The database regularly checks the wait-for graph. No cycle means everyone is just queuing. A lock timeout is a blunter tool: it gives up on any long wait, deadlocked or not.' },
  ],
  brk: { label: 'reverse T2\'s lock order', x: 'T2 now locks B first. Each transaction holds one row and waits for the other\'s, so the graph closes into a cycle and neither can ever move. The detector aborts a victim to free its locks, and the application must retry it. Correct code can still deadlock.' },
  mount(ctx) {
    const SAME = [['T1', 'lock', 'A'], ['T2', 'lock', 'A'], ['T1', 'lock', 'B'], ['T1', 'unlock', 'A'], ['T1', 'unlock', 'B'], ['T2', 'lock', 'B'], ['T2', 'unlock', 'A'], ['T2', 'unlock', 'B']];
    const REV = [['T1', 'lock', 'A'], ['T2', 'lock', 'B'], ['T1', 'lock', 'B'], ['T2', 'lock', 'A'], ['T2', 'abort', ''], ['T1', 'unlock', 'A'], ['T1', 'unlock', 'B']];
    const TC = { T1: NX.PALETTE[0], T2: NX.PALETTE[1] }, TX = ['T1', 'T2'];
    let t = 8, touched = false;
    function frames(list) {
      const held = { A: null, B: null }, wait = { T1: null, T2: null }, cnt = { T1: 0, T2: 0 }, out = [];
      const grant = (r) => { const w = TX.find((x) => wait[x] === r); if (w && !held[r]) { held[r] = w; wait[w] = null; cnt[w]++; return w; } return null; };
      list.forEach(([tx, op, r]) => {
        let st = '', got = null; const prev = out.length ? out[out.length - 1].edges : [];
        if (op === 'lock') { if (!held[r]) { held[r] = tx; cnt[tx]++; st = 'granted'; } else { wait[tx] = r; st = 'waits'; } }
        else if (op === 'unlock') { held[r] = null; cnt[tx]--; got = grant(r); st = got ? `${got} gets ${r}` : 'released'; }
        else { ['A', 'B'].forEach((q) => { if (held[q] === tx) { held[q] = null; cnt[tx]--; } }); wait[tx] = null; got = ['A', 'B'].map(grant).filter(Boolean)[0] || null; st = 'victim'; }
        const edges = TX.filter((x) => wait[x]).map((x) => [x, held[wait[x]], wait[x]]);
        out.push({ tx, op, r, st, got, held: { ...held }, wait: { ...wait }, cnt: { ...cnt }, edges, cycle: edges.length === 2, broke: op === 'abort' ? prev : null });
      });
      return out;
    }
    const sl = ctx.slider('Time', 1, 8, t, (v) => { t = v; touched = true; ctx.redraw(); });
    ctx.button('Play the schedule', () => { touched = true; if (ctx.step === 0) ctx.go(1); const n = (ctx.broken ? REV : SAME).length; ctx.tween(2600, (p) => { t = 1 + Math.min(n - 1, Math.floor(p * n)); paint(); }); });
    function paint() {
      const W = ctx.w, s = ctx.step, B = ctx.broken, wide = W >= NX.WIDE, pad = wide ? 28 : 14, col = ctx.color;
      let o = '', bot = 0;
      if (s === 0) {
        const cw = wide ? 460 : W - 2 * pad;
        o += NX.sheet(pad, 20, cw, 150, { fill: SHEET, stroke: LINE, r: 10 }) + LS(pad + 16, 46, 'row A', { size: 16, font: 'd', halo: false });
        o += LS(pad + 16, 82, 'holding', { size: 14, fill: MUTE, halo: false }) + LS(pad + 16, 138, 'waiting', { size: 14, fill: MUTE, halo: false });
        [['T1', 'S'], ['T2', 'S']].forEach(([x, m], i) => { o += chip(pad + 96 + i * 92, 62, `${x} · ${m}`, { w: 80, fill: TC[x] }) + NX.tick(pad + 96 + i * 92 + 80, 62, 0.45); });
        o += chip(pad + 96, 118, 'T3 · X', { w: 80, fill: NX.mix(NX.PALETTE[3], '#ffffff', 0.5), dash: '5 4', stroke: NX.PALETTE[3] }) + LS(pad + 188, 137, wide ? 'until both S locks are gone' : 'until both S leave', { size: 14, fill: MUTE, halo: false });
        const mx = wide ? pad + cw + 60 : pad, my = wide ? 20 : 196, c = 56;
        o += LS(mx, my + 18, 'held → / asked ↓', { size: 13, fill: MUTE });
        ['S', 'X'].forEach((h, j) => { o += NX.label(mx + 150 + j * c + c / 2, my + 18, h, { size: 15, font: 'd' }); });
        ['S', 'X'].forEach((a, i) => {
          o += NX.label(mx + 120, my + 58 + i * 44, a, { size: 15, font: 'd' });
          ['S', 'X'].forEach((h, j) => { const ok = a === 'S' && h === 'S', x = mx + 150 + j * c, y = my + 32 + i * 44; o += NX.sheet(x + 4, y, c - 8, 38, { fill: TINT, stroke: ok ? 'var(--good)' : RED, r: 6, shadow: false }) + (ok ? NX.tick(x + c / 2, y + 19, 0.55) : NX.crack(x + c / 2, y + 19, 0.4)); });
        });
        bot = wide ? 180 : my + 130;
        ctx.setH(bot + 12); ctx.draw(o);
        ctx.say('T1 and T2 both hold S locks on row A, so both read at once. T3 wants X and waits for both to finish.');
        return;
      }
      const F = frames(B ? REV : SAME), N = F.length;
      const T = touched ? NX.clamp(t, 1, N) : s === 2 ? (B ? 4 : 2) : s === 4 && B ? 5 : N;
      if (!touched) { sl.value = T; if (sl.nextElementSibling) sl.nextElementSibling.textContent = T; }
      const f = F[T - 1];
      /* schedule strip */
      const per = wide ? N : 4, gw = 6, cwd = (W - 2 * pad - (per - 1) * gw) / per, chH = wide ? 30 : 40;
      F.forEach((q, i) => {
        const x = pad + (i % per) * (cwd + gw), y = 14 + Math.floor(i / per) * (chH + 26), fut = i >= T, cur = i === T - 1;
        const stc = q.st === 'waits' ? '#f0b43c' : q.st === 'victim' ? '#c8202f' : '#1f7a4a', txt = q.op === 'abort' ? 'abort' : `${q.op} ${q.r}`;
        let m = NX.sheet(x, y, cwd, chH, { fill: NX.mix(TC[q.tx], '#ffffff', 0.62), stroke: cur ? INK : null, sw: 2.5, r: 6 });
        m += wide ? NX.label(x + cwd / 2, y + 20, `${q.tx} ${txt}`, { size: 13, halo: false, fill: '#2b2420' }) : NX.label(x + cwd / 2, y + 17, q.tx, { size: 13, halo: false, fill: '#2b2420' }) + NX.label(x + cwd / 2, y + 33, txt, { size: 13, halo: false, fill: '#2b2420' });
        m += NX.label(x + cwd / 2, y + chH + 17, q.st === 'granted' ? 'granted' : q.st === 'waits' ? (q.cycle ? 'waits: cycle' : 'waits') : q.st === 'victim' ? 'victim' : q.got ? `${q.got} gets ${q.r}` : 'released', { size: 13, fill: q.st === 'waits' || q.st === 'victim' ? (q.cycle || q.st === 'victim' ? RED : INK) : MUTE });
        if (q.st === 'waits' || q.st === 'victim') m += rect(x + 4, y + chH - 5, cwd - 8, 3, stc, { r: 1 });
        o += fut ? fade(m, 0.3) : m;
      });
      let y = 14 + Math.ceil(N / per) * (chH + 26) + 18;
      /* lock table */
      const lw = wide ? 270 : W - 2 * pad, lx = pad;
      o += NX.zone(lx, y + 10, lw, 118, 'lock table', { color: LINE });
      ['A', 'B'].forEach((r, i) => {
        const ry = y + 24 + i * 50, h = f.held[r], q = TX.filter((x) => f.wait[x] === r);
        o += LS(lx + 14, ry + 24, `row ${r}`, { size: 15, font: 'd' });
        o += h ? chip(lx + 74, ry + 6, `${h} · X`, { w: 74, fill: TC[h] }) : chip(lx + 74, ry + 6, 'free', { w: 74, fill: TINT, dash: '4 4', ink: MUTE });
        q.forEach((x, j) => { o += LS(lx + 160 + j * 86, ry + 25, 'queue', { size: 13, fill: MUTE }) + chip(lx + 204 + j * 86, ry + 6, x, { w: 46, fill: NX.mix(TC[x], '#ffffff', 0.55), dash: '5 4', stroke: TC[x] }); });
      });
      /* wait-for graph */
      const showG = s >= 2, gx = wide ? lx + lw + 40 : pad, gy = wide ? y : y + 150, gwid = wide ? 250 : W - 2 * pad;
      if (showG) {
        const edges = f.broke || f.edges, red = f.cycle || !!f.broke, n1 = [gx + 50, gy + 74], n2 = [gx + gwid - 50, gy + 74];
        o += NX.zone(gx, gy + 10, gwid, 118, 'wait-for graph', { color: red ? RED : LINE, textFill: red ? RED : MUTE });
        edges.forEach(([a, b, r]) => {
          const [p1, p2] = a === 'T1' ? [n1, n2] : [n2, n1], up = a === 'T1' ? -1 : 1;
          o += NX.arrow(p1[0] + (p2[0] > p1[0] ? 22 : -22), p1[1] + up * 10, p2[0] + (p2[0] > p1[0] ? -24 : 24), p2[1] + up * 10, { color: red ? RED : INK, curve: -18, width: 3, dash: f.broke ? '6 5' : null });
          o += NX.label((p1[0] + p2[0]) / 2, p1[1] + up * 34 + (up > 0 ? 12 : 0), `${a} waits for ${r}`, { size: 13, fill: red ? RED : INK });
        });
        [['T1', n1], ['T2', n2]].forEach(([x, [cx, cy]]) => { o += NX.token(cx, cy, x, { r: 22, fill: TC[x], size: 15 }); if (f.broke && x === f.tx) o += NX.crack(cx, cy, 0.9); });
        if (!edges.length) o += NX.label(gx + gwid / 2, gy + 116, 'no one is waiting', { size: 13, fill: MUTE });
      }
      /* mountains */
      const mx0 = wide ? (showG ? gx + gwid + 40 : lx + lw + 40) : pad, myp = wide ? y + 10 : (showG ? gy + 150 : y + 150), mw0 = W - pad - mx0, mxp = mx0 + 22, mw = mw0 - 26, mh = s === 1 ? 140 : 118, fw = mw / N, yv = (c) => myp + 100 - c * 38;
      o += NX.zone(mx0, myp, mw0, mh, 'locks held over time', { color: LINE });
      [0, 1, 2].forEach((c) => { o += `<line x1="${mxp + 4}" y1="${yv(c)}" x2="${mxp + mw - 4}" y2="${yv(c)}" stroke="var(--line)" stroke-width="1" stroke-dasharray="2 5"/>` + NX.label(mx0 + 12, yv(c) + 5, String(c), { size: 13, fill: MUTE }); });
      TX.forEach((x, k) => {
        let d = `M${mxp + 4},${yv(0)}`;
        F.slice(0, T).forEach((q, i) => { d += ` L${mxp + i * fw + 4},${yv(q.cnt[x]) + k * 3} L${mxp + (i + 1) * fw},${yv(q.cnt[x]) + k * 3}`; });
        o += `<path d="${d}" fill="none" stroke="${TC[x]}" stroke-width="3.5" stroke-linejoin="round"/>`;
        const pk = F.findIndex((q, i) => q.cnt[x] === 2 && i < T);
        if (pk >= 0 && (s === 1 || x === 'T1')) o += NX.label(mxp + pk * fw + fw / 2, yv(2) - 8, `${x} lock point`, { size: 13, fill: TC[x] === '#5a7ec8' ? INK : INK });
        if (B && F.some((q, i) => q.op === 'abort' && q.tx === x && i < T)) { const i = F.findIndex((q) => q.op === 'abort'); o += NX.crack(mxp + i * fw + 4, yv(1), 0.45); }
      });
      o += `<line x1="${mxp + T * fw}" y1="${myp + 6}" x2="${mxp + T * fw}" y2="${myp + mh - 6}" stroke="var(--ink)" stroke-width="1.5" stroke-dasharray="4 4"/>`;
      if (s === 1) {
        const pk = F.findIndex((q) => q.cnt.T1 === 2), end = F.findIndex((q, i) => i > pk && q.cnt.T1 === 0) + 1, by = yv(0) + 12;
        [[0, pk + 1, 'T1 growing', 'var(--good)'], [pk + 1, end, 'T1 shrinking', RED]].forEach(([a, b, lab, c]) => { o += `<path d="M${mxp + a * fw + 6},${by - 4} v4 H${mxp + b * fw - 6} v-4" fill="none" stroke="${c}" stroke-width="2"/>` + NX.label(mxp + ((a + b) / 2) * fw, by + 18, lab, { size: 13, fill: c }); });
      }
      bot = wide ? y + 132 : myp + mh + 8;
      /* detector */
      if (s >= 4) {
        const cyc = f.cycle || f.broke, msg = f.broke ? `cycle T1 → T2 → T1 found: ${f.tx} is the victim, aborted and retried later` : f.cycle ? 'cycle T1 → T2 → T1: neither can ever move' : B && T < 4 ? 'detector: no cycle yet, only queuing' : B ? 'detector: graph is clear again' : 'detector: no cycle at any time. T2 only queued behind T1, so nothing needed aborting';
        const lines = NX.wrap(msg, wide ? 120 : 40);
        o += NX.sheet(pad, bot + 10, W - 2 * pad, 16 + lines.length * 20, { fill: cyc ? NX.mix('#c8202f', '#ffffff', 0.85) : NX.mix('#1f7a4a', '#ffffff', 0.85), stroke: cyc ? RED : 'var(--good)', r: 8 });
        lines.forEach((ln, i) => { o += LS(pad + 14, bot + 34 + i * 20, ln, { size: 14, halo: false, fill: cyc ? '#9e1824' : '#14532d' }); });
        bot += 26 + lines.length * 20;
      }
      ctx.setH(bot + 14);
      ctx.draw(o);
      const what = `${f.tx} ${f.op === 'abort' ? 'aborted' : `${f.op} ${f.r}`}`;
      if (f.broke) ctx.say(`Time ${T}: cycle found. ${f.tx} is the victim: its lock on B is freed, so T1 gets B and finishes. ${f.tx} must retry.`);
      else if (f.cycle) ctx.say(`Time ${T}: T1 waits for B, held by T2, and T2 waits for A, held by T1. A cycle: deadlock.`);
      else if (s === 1) ctx.say(`Time ${T}: ${what}. T1 holds ${f.cnt.T1} lock${f.cnt.T1 === 1 ? '' : 's'}, T2 holds ${f.cnt.T2}. Each line rises, peaks, then only falls.`);
      else if (s === 2) ctx.say(f.edges.length ? `Time ${T}: ${f.edges.map(([a, b, r]) => `${a} waits for ${r}, held by ${b}`).join('; ')}.` : `Time ${T}: ${what}. Nobody is waiting.`);
      else if (s === 3) ctx.say(B ? 'With T2 locking B first, both hold one row and want the other: see the cycle at time 4.' : `Both lock A before B. T2 waited holding nothing, so no cycle formed; both finished by time ${N}.`);
      else ctx.say(B ? `Time ${T}: ${what}.` : 'The detector found no cycle at any time: T2 simply queued behind T1.');
    }
    return { render: paint, onBreak() { if (!touched) t = 8; } };
  },
});
})();

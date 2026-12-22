/* Algorithm Lab, group "os-memory": page replacement, working sets, contiguous allocation,
   address translation, the TLB, two-level paging and segmentation.
   Contract: docs/ALGO_BRIEF.md. Every convention used here is written in docs/algo_specs/os-memory.md. */
(function () {
  'use strict';
  const A = (typeof window !== 'undefined' ? window : globalThis).NXALGO;
  const { H } = A;

  const key = (r, c) => r + ',' + c;
  const round2 = (x) => Math.round(x * 100) / 100;
  const REFS = '7 0 1 2 0 3 0 4 2 3 0 3 2 1 2 0 1 7 0 1';
  const BELADY = '1 2 3 4 1 2 5 1 2 3 4 5';
  const REF_INPUT = { key: 'refs', label: 'Page references, in order', type: 'numbers', default: REFS, max: 24, int: true, lo: 0, hi: 99 };
  const FRAME_INPUT = { key: 'frames', label: 'Frames (memory slots)', type: 'int', default: '3', lo: 1, hi: 8 };
  const pageGen = (r) => ({ refs: H.ints(r, Math.floor(r() * 11), 0, 5), frames: 1 + Math.floor(r() * 4) });
  const PAGE_LINES = { hit: 1, fault: 2, victim: 3, load: 4, done: 5 };

  /* ---------- page replacement: shared frame table ---------- */
  // One column per reference, one row per frame slot, then a fault row.
  // hist[c] = { slots, fault } for each finished column c; cur = slot contents of column t.
  function pageTable(refs, k, hist, t, cur, curFault, hl) {
    const rows = [];
    for (let j = 0; j <= k; j++) {
      const row = [];
      for (let c = 0; c < refs.length; c++) {
        if (c < t) row.push(j < k ? hist[c].slots[j] : (hist[c].fault ? 'F' : ''));
        else if (c === t) row.push(j < k ? cur[j] : (curFault ? 'F' : ''));
        else row.push(null);
      }
      rows.push(row);
    }
    const labels = Array.from({ length: k }, (_, j) => 'Frame ' + j).concat(['Fault?']);
    return { cols: refs.map(String), rows, rowLabels: labels, corner: 'Reference', hl: hl || {} };
  }

  // Shared driver for FIFO, LRU, Optimal and LFU. The policy supplies the rules.
  function pagingRun(refs, k, pol) {
    const n = refs.length, frames = [], hist = [], slots = Array(k).fill(null), st = pol.init(refs, k);
    let faults = 0, hits = 0;
    const push = (line, note, t, cur, curFault, hl) => {
      const side = [{ label: pol.sideLabel, items: pol.side(st, cur, t) }];
      frames.push(Object.assign({ line, note, view: 'table', side, vars: { faults, hits } }, pageTable(refs, k, hist, t, cur, curFault, hl)));
    };
    push(-1, pol.intro(n, k), -1, slots, false, {});
    for (let t = 0; t < n; t++) {
      const p = refs[t], j = slots.indexOf(p);
      if (j >= 0) {
        hits++;
        pol.onHit(st, t, p);
        hist.push({ slots: slots.slice(), fault: false });
        push(pol.lines.hit, `Step ${t + 1}: ${pol.hitNote(p, j)}`, t, slots, false, { [key(j, t)]: 'hit', [key(k, t)]: 'hit' });
        continue;
      }
      faults++;
      const empty = slots.indexOf(null);
      if (empty >= 0) {
        push(pol.lines.fault, `Step ${t + 1}: page ${p} is not in memory, a page fault. Frame ${empty} is empty, so there is room.`, t, slots, true, { [key(k, t)]: 'miss' });
        slots[empty] = p;
        pol.onLoad(st, t, empty, p, null);
        hist.push({ slots: slots.slice(), fault: true });
        push(pol.lines.fault, `Load ${p} into frame ${empty}.`, t, slots, true, { [key(empty, t)]: 'write', [key(k, t)]: 'miss' });
      } else {
        const c = pol.choose(st, t, slots, refs);
        const old = slots[c.slot];
        push(pol.lines.victim, `Step ${t + 1}: page ${p} is not in memory, a page fault, and every frame is full. ${c.why}`, t, slots, true, { [key(c.slot, t)]: 'removed', [key(k, t)]: 'miss' });
        slots[c.slot] = p;
        pol.onLoad(st, t, c.slot, p, old);
        hist.push({ slots: slots.slice(), fault: true });
        push(pol.lines.load, `Replace ${old} with ${p} in frame ${c.slot}.`, t, slots, true, { [key(c.slot, t)]: 'write', [key(k, t)]: 'miss' });
      }
    }
    push(pol.lines.done, `Done: ${faults} faults and ${hits} hits in ${n} references.`, n, slots, false, {});
    return { frames, result: { faults, hits, frames: hist.map((h) => h.slots.slice()) } };
  }

  const FIFO_POLICY = {
    sideLabel: 'Loaded earliest first',
    lines: PAGE_LINES,
    intro: (n, k) => `${n} page references and ${k} frames. Frames start empty. A fault loads the page; once every frame is full, a victim must leave.`,
    init: (refs, k) => ({ when: Array(k).fill(-1) }),
    onHit: () => {},
    onLoad: (st, t, slot) => { st.when[slot] = t; },
    choose(st, t, slots) {
      let v = 0;
      slots.forEach((q, j) => { if (st.when[j] < st.when[v]) v = j; });
      return { slot: v, why: `Frame ${v} holds page ${slots[v]}, which was loaded first (at step ${st.when[v] + 1}), so it is the victim.` };
    },
    side: (st, cur) => cur.map((q, j) => j).filter((j) => cur[j] != null).sort((a, b) => st.when[a] - st.when[b]).map((j) => cur[j]),
    hitNote: (p, j) => `page ${p} is already in frame ${j}, so it is a hit and nothing is loaded.`,
  };

  const LRU_POLICY = {
    sideLabel: 'Least recently used first',
    lines: PAGE_LINES,
    intro: (n, k) => `${n} page references and ${k} frames. Frames start empty. A hit makes its page the most recently used; the victim is the page used least recently.`,
    init: () => ({ last: {} }),
    onHit(st, t, p) { st.last[p] = t; },
    onLoad(st, t, slot, p, old) { if (old != null) delete st.last[old]; st.last[p] = t; },
    choose(st, t, slots) {
      let v = -1;
      slots.forEach((q, j) => { if (v < 0 || st.last[q] < st.last[slots[v]]) v = j; });
      const q = slots[v];
      return { slot: v, why: `Page ${q} was last used at step ${st.last[q] + 1}, the oldest last use, so it is the victim.` };
    },
    side: (st, cur) => cur.filter((q) => q != null).sort((a, b) => st.last[a] - st.last[b]),
    hitNote: (p, j) => `page ${p} is already in frame ${j}, so it is a hit. It becomes the most recently used page.`,
  };

  // Next step after t at which page p is referenced, or Infinity when it is never used again.
  const nextUse = (refs, p, t) => {
    for (let u = t + 1; u < refs.length; u++) if (refs[u] === p) return u;
    return Infinity;
  };
  const OPT_POLICY = {
    sideLabel: 'Next use (step)',
    lines: PAGE_LINES,
    intro: (n, k) => `${n} page references and ${k} frames. Optimal looks ahead: when a victim is needed it evicts the page whose next use is farthest away.`,
    init: (refs) => ({ refs }),
    onHit() {},
    onLoad() {},
    choose(st, t, slots) {
      let v = -1, far = -2;
      slots.forEach((q, j) => {
        const nx = nextUse(st.refs, q, t);
        if (nx > far) { far = nx; v = j; }
      });
      const q = slots[v];
      const why = far === Infinity
        ? `Page ${q} is never used again, so it is the victim. (If several pages are never used again, the one in the lowest frame goes.)`
        : `Page ${q} is not used again until step ${far + 1}, the farthest away, so it is the victim.`;
      return { slot: v, why };
    },
    side: (st, cur, t) => cur.filter((q) => q != null).map((q) => (t >= st.refs.length ? `${q}` : `${q}: ${nextUse(st.refs, q, t) === Infinity ? 'never' : 'step ' + (nextUse(st.refs, q, t) + 1)}`)),
    hitNote: (p, j) => `page ${p} is already in frame ${j}, so it is a hit and nothing is loaded.`,
  };

  const LFU_POLICY = {
    sideLabel: 'Uses since loaded',
    lines: PAGE_LINES,
    intro: (n, k) => `${n} page references and ${k} frames. LFU counts each resident page's uses from the moment it was loaded. The victim has the fewest uses; ties go to the least recently used page.`,
    init: () => ({ count: {}, last: {} }),
    onHit(st, t, p) { st.count[p] += 1; st.last[p] = t; },
    onLoad(st, t, slot, p, old) {
      if (old != null) { delete st.count[old]; delete st.last[old]; }
      st.count[p] = 1;
      st.last[p] = t;
    },
    choose(st, t, slots) {
      let v = -1;
      slots.forEach((q, j) => {
        if (v < 0) { v = j; return; }
        const b = slots[v];
        if (st.count[q] < st.count[b] || (st.count[q] === st.count[b] && st.last[q] < st.last[b])) v = j;
      });
      const q = slots[v];
      return { slot: v, why: `Page ${q} has been used ${st.count[q]} time(s) since it was loaded, which is the fewest. Ties go to the least recently used page.` };
    },
    side: (st, cur) => cur.filter((q) => q != null).map((q) => `${q}: ${st.count[q]}`),
    hitNote: (p, j) => `page ${p} is already in frame ${j}, so it is a hit. Its use count goes up by one.`,
  };

  /* ---------- page replacement: clock (second chance) ---------- */
  function clockRun(refs, k) {
    const n = refs.length, frames = [], hist = [], slots = Array(k).fill(null), bit = Array(k).fill(0);
    let hand = 0, faults = 0, hits = 0;
    const push = (line, note, t, cur, curFault, hl) => {
      const side = [{ label: 'Frame: page (reference bit)', items: cur.map((q, j) => (q == null ? `frame ${j}: empty` : `frame ${j}: ${q} (bit ${bit[j]})`)) }];
      frames.push(Object.assign({ line, note, view: 'table', side, vars: { hand, faults, hits } }, pageTable(refs, k, hist, t, cur, curFault, hl)));
    };
    push(-1, `${n} page references and ${k} frames. Every loaded page has a reference bit: 1 means it was used since the hand last passed it. The hand starts at frame 0.`, -1, slots, false, {});
    for (let t = 0; t < n; t++) {
      const p = refs[t], j = slots.indexOf(p);
      if (j >= 0) {
        hits++;
        bit[j] = 1;
        hist.push({ slots: slots.slice(), fault: false });
        push(1, `Step ${t + 1}: page ${p} is in frame ${j}, a hit. Set its bit to 1, so the page gets a second chance later.`, t, slots, false, { [key(j, t)]: 'hit', [key(k, t)]: 'hit' });
        continue;
      }
      faults++;
      const empty = slots.indexOf(null);
      if (empty >= 0) {
        push(2, `Step ${t + 1}: page ${p} is not in memory, a page fault. Frame ${empty} is empty, so load ${p} there.`, t, slots, true, { [key(k, t)]: 'miss' });
        slots[empty] = p;
        bit[empty] = 1;
        hist.push({ slots: slots.slice(), fault: true });
        push(2, `Load ${p} into frame ${empty} with its bit set to 1.`, t, slots, true, { [key(empty, t)]: 'write', [key(k, t)]: 'miss' });
        continue;
      }
      push(3, `Step ${t + 1}: page ${p} is not in memory and every frame is full. Look at the frame under the hand, frame ${hand}.`, t, slots, true, { [key(hand, t)]: 'pivot', [key(k, t)]: 'miss' });
      while (bit[hand] === 1) {
        const from = hand;
        bit[from] = 0;
        hand = (hand + 1) % k;
        push(4, `Frame ${from} holds page ${slots[from]} with bit 1. Clear the bit to 0 (a second chance) and move the hand to frame ${hand}.`, t, slots, true, { [key(from, t)]: 'pivot', [key(k, t)]: 'miss' });
      }
      const v = hand, old = slots[v];
      push(5, `Frame ${v} has bit 0, so page ${old} is the victim.`, t, slots, true, { [key(v, t)]: 'removed', [key(k, t)]: 'miss' });
      slots[v] = p;
      bit[v] = 1;
      hand = (v + 1) % k;
      hist.push({ slots: slots.slice(), fault: true });
      push(6, `Replace ${old} with ${p}, set its bit to 1, and move the hand to frame ${hand}.`, t, slots, true, { [key(v, t)]: 'write', [key(k, t)]: 'miss' });
    }
    push(7, `Done: ${faults} faults and ${hits} hits in ${n} references.`, n, slots, false, {});
    return { frames, result: { faults, hits, frames: hist.map((h) => h.slots.slice()) } };
  }

  /* ---------- page replacement: Belady's anomaly (FIFO with 3 and 4 frames) ---------- */
  // FIFO on its own, used to precompute both runs: cols[t] = slots after step t, flt[t] = fault at step t.
  function fifoCols(refs, k) {
    const slots = Array(k).fill(null), when = Array(k).fill(-1), cols = [], flt = [];
    refs.forEach((p, t) => {
      let f = false;
      if (slots.indexOf(p) < 0) {
        f = true;
        let v = slots.indexOf(null);
        if (v < 0) { v = 0; for (let j = 1; j < k; j++) if (when[j] < when[v]) v = j; }
        slots[v] = p;
        when[v] = t;
      }
      flt.push(f);
      cols.push(slots.slice());
    });
    return { cols, flt };
  }
  function beladyRun(refs) {
    const n = refs.length, F3 = fifoCols(refs, 3), F4 = fifoCols(refs, 4), frames = [];
    const count = (F, t) => F.flt.slice(0, t + 1).filter(Boolean).length;
    const table = (t, hl) => {
      const rows = [], labels = [];
      [[3, F3], [4, F4]].forEach(([k, F]) => {
        for (let j = 0; j < k; j++) {
          rows.push(refs.map((_, c) => (c <= t ? F.cols[c][j] : null)));
          labels.push(`${k} frames, frame ${j}`);
        }
        rows.push(refs.map((_, c) => (c <= t ? (F.flt[c] ? 'F' : '') : null)));
        labels.push(`${k} frames, fault?`);
      });
      return { view: 'table', cols: refs.map(String), rows, rowLabels: labels, corner: 'Reference', hl: hl || {} };
    };
    frames.push(Object.assign({ line: -1, note: `${n} page references. Run FIFO twice on the same string: once with 3 frames and once with 4 frames.`, vars: { faults3: 0, faults4: 0 } }, table(-1)));
    refs.forEach((p, t) => {
      const hl = { [key(3, t)]: F3.flt[t] ? 'miss' : 'hit', [key(8, t)]: F4.flt[t] ? 'miss' : 'hit' };
      frames.push(Object.assign({
        line: 2,
        note: `Step ${t + 1}: page ${p}. With 3 frames it is a ${F3.flt[t] ? 'fault' : 'hit'}; with 4 frames it is a ${F4.flt[t] ? 'fault' : 'hit'}. Faults so far: ${count(F3, t)} with 3 frames, ${count(F4, t)} with 4.`,
        vars: { faults3: count(F3, t), faults4: count(F4, t) },
      }, table(t, hl)));
    });
    const f3 = count(F3, n - 1), f4 = count(F4, n - 1), anomaly = f4 > f3;
    frames.push(Object.assign({
      line: 3,
      note: anomaly
        ? `Done. With 3 frames: ${f3} faults. With 4 frames: ${f4} faults. More frames gave more faults, which is Belady's anomaly.`
        : `Done. With 3 frames: ${f3} faults. With 4 frames: ${f4} faults. No anomaly on this string.`,
      vars: { faults3: f3, faults4: f4 },
    }, table(n - 1)));
    return { frames, result: { faults3: f3, faults4: f4, anomaly } };
  }

  /* ---------- working set ---------- */
  function wsRun(refs, w) {
    const n = refs.length, sets = [], sizes = [], frames = [];
    for (let t = 0; t < n; t++) {
      const from = Math.max(0, t - w + 1);
      const s = [...new Set(refs.slice(from, t + 1))].sort((a, b) => a - b);
      sets.push(s);
      sizes.push(s.length);
    }
    const cols = refs.map((_, c) => 'Step ' + (c + 1));
    const table = (t, showCur, hl) => {
      const rows = [[], [], []];
      for (let c = 0; c < n; c++) {
        if (c > t) { rows[0].push(null); rows[1].push(null); rows[2].push(null); continue; }
        rows[0].push(refs[c]);
        if (c < t || showCur) { rows[1].push('{' + sets[c].join(', ') + '}'); rows[2].push(sizes[c]); }
        else { rows[1].push(null); rows[2].push(null); }
      }
      return { view: 'table', cols, rows, rowLabels: ['Reference', 'Working set', 'Size'], corner: 'Measure', hl: hl || {} };
    };
    frames.push(Object.assign({ line: -1, note: `${n} page references and a window of ${w}. For each step, the working set is the distinct pages in the last ${w} references.` }, table(-1, false, {})));
    for (let t = 0; t < n; t++) {
      const from = Math.max(0, t - w + 1), hl = {};
      for (let c = from; c <= t; c++) hl[key(0, c)] = 'frontier';
      hl[key(0, t)] = 'active';
      const pages = refs.slice(from, t + 1).join(', ');
      frames.push(Object.assign({ line: 1, note: `Step ${t + 1}: the window is steps ${from + 1} to ${t + 1}, with pages ${pages}.` }, table(t, false, hl)));
      frames.push(Object.assign({ line: 2, note: `The distinct pages are {${sets[t].join(', ')}}, so the working set has size ${sizes[t]}.` }, table(t, true, hl)));
    }
    const lo = sizes.length ? Math.min(...sizes) : 0, hi = sizes.length ? Math.max(...sizes) : 0;
    frames.push(Object.assign({
      line: 3,
      note: n ? `Done. The working set size ranged from ${lo} to ${hi}.` : 'No references, so there are no working sets.',
    }, table(n - 1, true, {})));
    return { frames, result: { sets, sizes } };
  }

  /* ---------- contiguous allocation: first, best, worst and next fit ---------- */
  const STRATS = { first: 'First fit', best: 'Best fit', worst: 'Worst fit', next: 'Next fit' };
  function allocRun(strategy, holes0, reqs) {
    const h = holes0.slice(), m = h.length, frames = [], placed = [];
    let ptr = 0;
    const name = STRATS[strategy];
    const frame = (line, note, hl, from) => {
      frames.push({
        line, note, view: 'array',
        rows: [{ label: 'Holes', cells: h.slice(), hl: hl || {}, ptr: strategy === 'next' ? { start: ptr } : {} }],
        side: [{ label: 'Requests waiting', items: reqs.slice(from) }],
      });
    };
    frame(-1, `${reqs.length} requests, strategy ${name}. Holes are free blocks in memory order; index 0 is the first hole.`, {}, 0);
    reqs.forEach((s, i) => {
      frame(1, `Request ${s}: scan the holes with the ${name.toLowerCase()} rule.`, {}, i);
      const order = strategy === 'next'
        ? Array.from({ length: m }, (_, q) => (ptr + q) % m)
        : Array.from({ length: m }, (_, q) => q);
      let chosen = -1, best = -1;
      for (const idx of order) {
        const hl = {};
        if (best >= 0) hl[best] = 'done';
        if (h[idx] < s) {
          hl[idx] = 'miss';
          frame(2, `Hole ${idx} has ${h[idx]}, which is too small for ${s}.`, hl, i);
          continue;
        }
        if (strategy === 'first' || strategy === 'next') {
          chosen = idx;
          hl[idx] = 'done';
          frame(strategy === 'first' ? 3 : 6, `Hole ${idx} has ${h[idx]}, enough for ${s}. The ${name.toLowerCase()} rule takes it.`, hl, i);
          break;
        }
        const better = best < 0 || (strategy === 'best' ? h[idx] < h[best] : h[idx] > h[best]);
        if (better) best = idx;
        hl[idx] = 'compare';
        hl[best] = 'done';
        frame(strategy === 'best' ? 4 : 5, `Hole ${idx} has ${h[idx]} and fits ${s}. ${better ? 'It is the best choice so far.' : 'It is not better than hole ' + best + '.'}`, hl, i);
      }
      if (strategy === 'best' || strategy === 'worst') chosen = best;
      if (chosen >= 0) {
        const left = h[chosen] - s;
        h[chosen] = left;
        placed.push(chosen);
        if (strategy === 'next') ptr = chosen;
        frame(7, `Give request ${s} the space in hole ${chosen}. Hole ${chosen} now has ${left} left.`, { [chosen]: 'done' }, i + 1);
      } else {
        placed.push(null);
        frame(7, `No hole fits ${s}, so this request waits (recorded as null).`, {}, i + 1);
      }
    });
    frame(8, `Done: ${placed.filter((x) => x !== null).length} of ${reqs.length} requests were placed.`, {}, reqs.length);
    return { frames, result: { placed, holes: h.slice() } };
  }

  /* ---------- address translation ---------- */
  function addrRun(table, size, addrs) {
    const frames = [], out = [], rows = [];
    const cols = ['Logical address', 'Page', 'Offset', 'Result'];
    const also = () => [{ view: 'table', title: 'Page table', cols: ['Page', 'Frame'], rows: table.map((f, p) => [p, f < 0 ? 'not in memory' : f]), hl: {} }];
    const push = (line, note, hl, pending) => frames.push({ line, note, view: 'table', cols, rows: rows.concat(pending ? [pending] : []), hl: hl || {}, also: also() });
    push(-1, `${addrs.length} logical addresses, page size ${size}. Each address becomes a page number and an offset.`, {}, null);
    addrs.forEach((a) => {
      const r = rows.length;
      const page = Math.floor(a / size), off = a - page * size;
      push(1, `Address ${a}: ${a} ÷ ${size} gives page ${page} with offset ${off}. Look the page up in the page table.`, { [key(r, 0)]: 'active', [key(r, 1)]: 'active', [key(r, 2)]: 'active' }, [a, '…', '…', '…']);
      const inTable = page < table.length;
      const ok = inTable && table[page] >= 0;
      const phys = ok ? table[page] * size + off : null;
      out.push({ page, offset: off, physical: phys });
      rows.push([a, page, off, ok ? `frame ${table[page]}, physical ${phys}` : (inTable ? 'trap: not in memory' : 'trap: outside the table')]);
      push(ok ? 3 : 2,
        ok ? `Frame ${table[page]} × ${size} + ${off} = ${phys}.`
          : `Page ${page} ${inTable ? 'is not in memory' : 'is outside the page table'}, so this is a trap.`,
        { [key(r, 3)]: ok ? 'done' : 'miss' }, null);
    });
    push(4, `Done: ${addrs.length} addresses translated.`, {}, null);
    return { frames, result: out };
  }

  /* ---------- TLB and effective access time ---------- */
  function tlbRun(refs, entries, tlbTime, memTime) {
    const n = refs.length, frames = [], hist = [], tlb = [];
    const cols = refs.map(String);
    let hits = 0, misses = 0, total = 0;
    const table = (upto, hl) => {
      const cells = (fn) => refs.map((_, c) => (c <= upto ? fn(hist[c]) : null));
      return { view: 'table', cols, rows: [cells((x) => x.tlb), cells((x) => x.res), cells((x) => x.cost)], rowLabels: ['TLB after (least recent first)', 'Result', 'Cost (ns)'], corner: 'Reference', hl: hl || {} };
    };
    frames.push(Object.assign({ line: -1, note: `${n} page references, a TLB with ${entries} entries. A hit costs ${tlbTime} + ${memTime} ns. A miss costs ${tlbTime} + 2 × ${memTime} ns.`, vars: { hits: 0, misses: 0 } }, table(-1)));
    refs.forEach((p, t) => {
      const j = tlb.indexOf(p), hl = {};
      let res, cost, line, note;
      if (j >= 0) {
        tlb.splice(j, 1);
        tlb.push(p);
        hits++;
        cost = tlbTime + memTime;
        total += cost;
        res = 'hit';
        line = 1;
        note = `Step ${t + 1}: page ${p} is in the TLB, a hit. Cost ${tlbTime} + ${memTime} = ${cost} ns. It becomes the most recently used entry.`;
        hl[key(1, t)] = 'hit';
      } else {
        misses++;
        cost = tlbTime + 2 * memTime;
        total += cost;
        res = 'miss';
        const ev = tlb.length === entries ? tlb.shift() : null;
        tlb.push(p);
        line = ev == null ? 2 : 3;
        note = `Step ${t + 1}: page ${p} is not in the TLB, a miss. Cost ${tlbTime} + 2 × ${memTime} = ${cost} ns (read the page table, then the data).`
          + (ev == null ? ' There was room, so the entry is added.' : ` The TLB is full, so entry ${ev}, the least recently used, is evicted and ${p} is added.`);
        hl[key(1, t)] = 'miss';
      }
      hist.push({ tlb: tlb.length ? tlb.join(' ') : '(empty)', res, cost });
      frames.push(Object.assign({ line, note, vars: { hits, misses, 'average so far': round2(total / (t + 1)) } }, table(t, hl)));
    });
    const eat = n ? round2(total / n) : 0;
    frames.push(Object.assign({
      line: 4,
      note: n ? `Done: ${hits} hits and ${misses} misses. Effective access time = ${total} ÷ ${n} = ${eat} ns.` : 'No references, so there is nothing to time.',
      vars: { hits, misses, eat },
    }, table(n - 1)));
    return { frames, result: { hits, misses, eat } };
  }

  /* ---------- two-level page table walk ---------- */
  function mlRun(o, i, d, pageNos, frameNos, addrs) {
    if (pageNos.length !== frameNos.length) throw new Error('Give one frame number for each page number.');
    const pI = 2 ** i, dS = 2 ** d, total = 2 ** (o + i + d), map = {}, hasInner = {};
    pageNos.forEach((p, q) => { map[p] = frameNos[q]; hasInner[Math.floor(p / pI)] = true; });
    const cols = ['Address', 'Outer index', 'Inner index', 'Offset', 'Result'];
    const rows = [], out = [], frames = [];
    const push = (line, note, hl, pending) => frames.push({ line, note, view: 'table', cols, rows: rows.concat(pending ? [pending] : []), hl: hl || {} });
    push(-1, `Two-level walk with ${o} outer bits, ${i} inner bits and ${d} offset bits. Each page-table entry maps a page number to a frame.`, {}, null);
    addrs.forEach((a) => {
      const r = rows.length;
      push(1, `Address ${a}: split it into the offset (low ${d} bits) and the page number (the rest).`, { [key(r, 0)]: 'active' }, [a, '…', '…', '…', '…']);
      if (a >= total) {
        out.push({ outer: null, inner: null, offset: null, fault: 'range', physical: null });
        rows.push([a, '-', '-', '-', 'fault: outside the address space']);
        push(5, `Address ${a} is ${total} or more, which is outside the address space, so this is a range fault.`, { [key(r, 4)]: 'miss' }, null);
        return;
      }
      const off = a % dS, p = Math.floor(a / dS), outer = Math.floor(p / pI), inner = p - outer * pI;
      let fault = null, phys = null, line, note;
      if (!hasInner[outer]) {
        fault = 'outer';
        line = 2;
        note = `No entry of the top-level table leads to an inner table for outer index ${outer}, so this is an outer fault.`;
      } else if (map[p] === undefined) {
        fault = 'inner';
        line = 3;
        note = `The inner table for outer index ${outer} has no entry for page ${p}, so this is an inner fault.`;
      } else {
        phys = map[p] * dS + off;
        line = 4;
        note = `Frame ${map[p]} × ${dS} + offset ${off} = ${phys}.`;
      }
      out.push({ outer, inner, offset: off, fault, physical: phys });
      rows.push([a, outer, inner, off, fault ? `fault: ${fault}` : `frame ${map[p]}, physical ${phys}`]);
      push(line, note, { [key(r, 4)]: fault ? 'miss' : 'done' }, null);
    });
    push(6, `Done: ${addrs.length} addresses walked.`, {}, null);
    return { frames, result: out };
  }

  /* ---------- segmentation ---------- */
  function segRun(bases, limits, segs, offs) {
    if (bases.length !== limits.length) throw new Error('Give one limit for each base.');
    if (segs.length !== offs.length) throw new Error('Give one offset for each segment number.');
    const m = bases.length, cols = ['Request', 'Segment', 'Offset', 'Base', 'Limit', 'Result'];
    const rows = [], out = [], frames = [];
    const segTable = (hl) => ({ view: 'table', title: 'Segment table', cols: ['Segment', 'Base', 'Limit'], rows: bases.map((b, s) => [s, b, limits[s]]), hl: hl || {} });
    const push = (line, note, hl, pending, hlSeg) => frames.push({ line, note, view: 'table', cols, rows: rows.concat(pending ? [pending] : []), hl: hl || {}, also: [segTable(hlSeg)] });
    push(-1, `${segs.length} requests against a table of ${m} segments. Each request is a segment number and an offset.`, {}, null, {});
    segs.forEach((s, i) => {
      const d = offs[i], r = rows.length;
      push(1, `Request ${i + 1}: segment ${s}, offset ${d}. Is there a segment ${s} in the table?`,
        { [key(r, 1)]: 'active', [key(r, 2)]: 'active' }, [i + 1, s, d, '…', '…', '…'], s < m ? { [key(s, 0)]: 'active' } : {});
      if (s >= m) {
        out.push({ segment: s, offset: d, physical: null, trap: 'segment' });
        rows.push([i + 1, s, d, '-', '-', 'trap: no such segment']);
        push(1, `The table has ${m} segments, so segment ${s} does not exist. This is a segment trap.`, { [key(r, 5)]: 'miss' }, null, {});
      } else if (d >= limits[s]) {
        out.push({ segment: s, offset: d, physical: null, trap: 'offset' });
        rows.push([i + 1, s, d, bases[s], limits[s], 'trap: offset not below the limit']);
        push(2, `Offset ${d} is not below the limit ${limits[s]}, so this is an offset trap.`, { [key(r, 5)]: 'miss' }, null, { [key(s, 0)]: 'miss' });
      } else {
        const phys = bases[s] + d;
        out.push({ segment: s, offset: d, physical: phys, trap: null });
        rows.push([i + 1, s, d, bases[s], limits[s], `physical ${phys}`]);
        push(3, `Offset ${d} is below the limit ${limits[s]}, so physical = base ${bases[s]} + ${d} = ${phys}.`, { [key(r, 5)]: 'done' }, null, { [key(s, 0)]: 'done' });
      }
    });
    push(4, `Done: ${out.filter((x) => x.trap === null).length} of ${segs.length} requests translated.`, {}, null, {});
    return { frames, result: out };
  }

  /* ---------- registry entries ---------- */
  A.add({
    id: 'page-fifo', name: 'Page replacement: FIFO', domain: 'os', skill: 'os.replace', view: 'table', family: 'Page replacement',
    summary: 'Replace the page that has been in memory the longest. A first-in, first-out order remembers when each page was loaded, and the earliest load leaves first. FIFO is easy to build, but it can evict a heavily used page, and with some reference strings more frames give more faults (Belady\'s anomaly).',
    complexity: [['Time', 'O(n × k) for n references and k frames (a scan for the victim)'], ['Extra space', 'O(k)'], ['Weakness', 'ignores how often a page is used; can show Belady\'s anomaly']],
    code: ['for each page reference p, in order:', '  if p is in a frame: hit, nothing is loaded', '  else fault: if a frame is empty, load p into the lowest empty frame', '  else victim = the page loaded earliest (first in, first out)', '  replace the victim with p; p is now the newest load', 'done: count the faults and hits'],
    inputs: [REF_INPUT, FRAME_INPUT],
    presets: [{ label: 'Belady sequence, 3 frames', values: { refs: BELADY, frames: '3' } }, { label: 'One frame: every change faults', values: { refs: '1 2 1 2 3', frames: '1' } }],
    run({ refs, frames }) { return pagingRun(refs, frames, FIFO_POLICY); },
    gen: pageGen,
    tests: [
      { input: { refs: [], frames: 1 }, expect: { faults: 0, hits: 0, frames: [] } },
      { input: { refs: [1, 2, 3, 1], frames: 3 }, expect: { faults: 3, hits: 1, frames: [[1, null, null], [1, 2, null], [1, 2, 3], [1, 2, 3]] } },
      { input: { refs: [1, 2, 3, 4, 1], frames: 3 }, expect: { faults: 5, hits: 0, frames: [[1, null, null], [1, 2, null], [1, 2, 3], [4, 2, 3], [4, 1, 3]] } },
      { input: { refs: [1, 2, 3, 4, 1, 2, 5, 1, 2, 3, 4, 5], frames: 3 }, expect: { faults: 9, hits: 3, frames: [[1, null, null], [1, 2, null], [1, 2, 3], [4, 2, 3], [4, 1, 3], [4, 1, 2], [5, 1, 2], [5, 1, 2], [5, 1, 2], [5, 3, 2], [5, 3, 4], [5, 3, 4]] } },
    ],
  });

  A.add({
    id: 'page-lru', name: 'Page replacement: LRU', domain: 'os', skill: 'os.replace', view: 'table', family: 'Page replacement',
    summary: 'Replace the page that was used least recently. A page used recently is likely to be used again soon, so the page whose last use lies furthest in the past is the best guess. Every hit updates the last-use time, which costs more bookkeeping than FIFO, but LRU avoids evicting the page that is busy right now.',
    complexity: [['Time', 'O(n × k) with this simple scan (O(1) per step with a hash map and a linked list)'], ['Extra space', 'O(k) plus a last-use time per page'], ['Stack algorithm', 'yes: more frames never give more faults']],
    code: ['for each page reference p, in order:', '  if p is in a frame: hit, and p becomes the most recently used', '  else fault: if a frame is empty, load p into the lowest empty frame', '  else victim = the page whose last use is oldest', '  replace the victim with p; p is the most recently used', 'done: count the faults and hits'],
    inputs: [REF_INPUT, FRAME_INPUT],
    presets: [{ label: 'Belady sequence, 3 frames', values: { refs: BELADY, frames: '3' } }, { label: 'A hit saves the old page', values: { refs: '1 2 3 1 4', frames: '3' } }],
    run({ refs, frames }) { return pagingRun(refs, frames, LRU_POLICY); },
    gen: pageGen,
    tests: [
      { input: { refs: [], frames: 2 }, expect: { faults: 0, hits: 0, frames: [] } },
      { input: { refs: [1, 2, 3, 1, 4], frames: 3 }, expect: { faults: 4, hits: 1, frames: [[1, null, null], [1, 2, null], [1, 2, 3], [1, 2, 3], [1, 4, 3]] } },
      { input: { refs: [1, 2, 3, 4, 1, 2, 5, 1, 2, 3, 4, 5], frames: 3 }, expect: { faults: 10, hits: 2, frames: [[1, null, null], [1, 2, null], [1, 2, 3], [4, 2, 3], [4, 1, 3], [4, 1, 2], [5, 1, 2], [5, 1, 2], [5, 1, 2], [3, 1, 2], [3, 4, 2], [3, 4, 5]] } },
    ],
  });

  A.add({
    id: 'page-optimal', name: 'Page replacement: Optimal (Belady)', domain: 'os', skill: 'os.replace', view: 'table', family: 'Page replacement',
    summary: 'Replace the page that will not be used for the longest time in the future. For a given reference string no policy can fault less, but a real operating system cannot see the future, so Optimal is the yardstick that other policies are measured against. Pages never used again count as farthest away; ties go to the lowest frame.',
    complexity: [['Time', 'O(n² × k) with this simple look-ahead scan'], ['Extra space', 'O(k)'], ['Use', 'a benchmark only: it needs the future']],
    code: ['for each page reference p, in order:', '  if p is in a frame: hit, nothing is loaded', '  else fault: if a frame is empty, load p into the lowest empty frame', '  else victim = the page whose next use is farthest (never used again = farthest; ties: lowest frame)', '  replace the victim with p', 'done: count the faults and hits'],
    inputs: [REF_INPUT, FRAME_INPUT],
    presets: [{ label: 'Belady sequence, 3 frames', values: { refs: BELADY, frames: '3' } }, { label: 'Several pages never used again', values: { refs: '1 2 3 4 5 1 2', frames: '3' } }],
    run({ refs, frames }) { return pagingRun(refs, frames, OPT_POLICY); },
    gen: pageGen,
    tests: [
      { input: { refs: [], frames: 2 }, expect: { faults: 0, hits: 0, frames: [] } },
      { input: { refs: [1, 2, 1], frames: 1 }, expect: { faults: 3, hits: 0, frames: [[1], [2], [1]] } },
      { input: { refs: [1, 2, 3, 4, 1, 2, 5, 1, 2, 3, 4, 5], frames: 3 }, expect: { faults: 7, hits: 5, frames: [[1, null, null], [1, 2, null], [1, 2, 3], [1, 2, 4], [1, 2, 4], [1, 2, 4], [1, 2, 5], [1, 2, 5], [1, 2, 5], [3, 2, 5], [4, 2, 5], [4, 2, 5]] } },
    ],
  });

  A.add({
    id: 'page-clock', name: 'Page replacement: Clock (second chance)', domain: 'os', skill: 'os.replace', view: 'table', family: 'Page replacement',
    summary: 'A cheap approximation of LRU. Each frame has a reference bit, set to 1 when its page is used. A hand moves round the frames: a frame with bit 1 gets a second chance (its bit is cleared and the hand moves on), and the first frame with bit 0 under the hand is the victim. No list has to be reordered on every access.',
    complexity: [['Time', 'O(n × k) worst case in this simulation; O(1) amortised per fault in practice'], ['Extra space', 'O(k) bits'], ['Relation', 'a practical approximation of LRU']],
    code: ['for each page reference p, in order:', '  if p is in a frame: hit; set that frame\'s bit to 1', '  else fault: if a frame is empty, load p there with bit 1', '  else look at the frame under the hand', '    while its bit is 1: clear it and move the hand (second chance)', '  the frame under the hand has bit 0: it is the victim', '  replace it with p, set bit 1, move the hand past it', 'done: count the faults and hits'],
    inputs: [REF_INPUT, FRAME_INPUT],
    presets: [{ label: 'Second chance saves page 2', values: { refs: '1 2 3 4 2', frames: '3' } }, { label: 'Belady sequence, 3 frames', values: { refs: BELADY, frames: '3' } }],
    run({ refs, frames }) { return clockRun(refs, frames); },
    gen: pageGen,
    tests: [
      { input: { refs: [], frames: 2 }, expect: { faults: 0, hits: 0, frames: [] } },
      { input: { refs: [1, 2, 3, 4, 2], frames: 3 }, expect: { faults: 4, hits: 1, frames: [[1, null, null], [1, 2, null], [1, 2, 3], [4, 2, 3], [4, 2, 3]] } },
      { input: { refs: [1, 2, 1], frames: 1 }, expect: { faults: 3, hits: 0, frames: [[1], [2], [1]] } },
    ],
  });

  A.add({
    id: 'page-lfu', name: 'Page replacement: LFU', domain: 'os', skill: 'os.replace', view: 'table', family: 'Page replacement',
    summary: 'Replace the page that has been used the fewest times since it was loaded. Each resident page keeps a use count, which starts at 1 when the page is loaded and goes up on every hit. LFU suits pages that are busy throughout, but a page that was popular long ago can stay in memory after it is no longer needed. Ties go to the least recently used page.',
    complexity: [['Time', 'O(n × k) with this simple scan'], ['Extra space', 'O(k) counts and last-use times'], ['Weakness', 'old popular pages can stay too long']],
    code: ['for each page reference p, in order:', '  if p is in a frame: hit, add one to its use count', '  else fault: if a frame is empty, load p there with use count 1', '  else victim = the fewest uses since loaded (ties: least recently used)', '  replace the victim with p, with use count 1', 'done: count the faults and hits'],
    inputs: [REF_INPUT, FRAME_INPUT],
    presets: [{ label: 'Frequent page stays', values: { refs: '1 1 1 2 3 4 1', frames: '2' } }, { label: 'Belady sequence, 3 frames', values: { refs: BELADY, frames: '3' } }],
    run({ refs, frames }) { return pagingRun(refs, frames, LFU_POLICY); },
    gen: pageGen,
    tests: [
      { input: { refs: [], frames: 2 }, expect: { faults: 0, hits: 0, frames: [] } },
      { input: { refs: [1, 1, 2, 3, 4], frames: 2 }, expect: { faults: 4, hits: 1, frames: [[1, null], [1, null], [1, 2], [1, 3], [1, 4]] } },
      { input: { refs: [1, 2, 3], frames: 2 }, expect: { faults: 3, hits: 0, frames: [[1, null], [1, 2], [3, 2]] } },
    ],
  });

  A.add({
    id: 'belady-anomaly', name: "Belady's anomaly (FIFO with 3 and 4 frames)", domain: 'os', skill: 'os.replace', view: 'table', family: 'Page replacement',
    summary: 'Shows that FIFO can break the rule that more memory means fewer faults. The same reference string is run with 3 frames and with 4 frames. For the classic string 1 2 3 4 1 2 5 1 2 3 4 5, four frames fault more often than three. Stack algorithms such as LRU and Optimal never show this effect.',
    complexity: [['Time', 'O(n × k) for each of the two runs'], ['Extra space', 'O(k) per run'], ['Lesson', 'FIFO is not a stack algorithm']],
    code: ['for each page reference p, in order:', '  FIFO with 3 frames: hit, or a fault that evicts the oldest page', '  FIFO with 4 frames: the same rule on its own memory; compare the counts', 'done: more faults with 4 frames than with 3 is Belady\'s anomaly'],
    inputs: [{ key: 'refs', label: 'Page references, in order', type: 'numbers', default: BELADY, max: 16, int: true, lo: 0, hi: 99 }],
    presets: [{ label: 'Short string, no anomaly', values: { refs: '1 2 3 1 2 3' } }, { label: 'Empty input', values: { refs: '' } }],
    run({ refs }) { return beladyRun(refs); },
    gen: (r) => ({ refs: H.ints(r, Math.floor(r() * 11), 0, 4) }),
    tests: [
      { input: { refs: [1, 2, 3, 4, 1, 2, 5, 1, 2, 3, 4, 5] }, expect: { faults3: 9, faults4: 10, anomaly: true } },
      { input: { refs: [1, 2, 3] }, expect: { faults3: 3, faults4: 3, anomaly: false } },
      { input: { refs: [] }, expect: { faults3: 0, faults4: 0, anomaly: false } },
    ],
  });

  A.add({
    id: 'working-set', name: 'Working set', domain: 'os', skill: 'os.replace', view: 'table', family: 'Page replacement',
    summary: 'The working set of a process at step t is the set of distinct pages it used in its last window references. If the working sets of the running processes fit in memory, few faults happen; if they do not fit, the system spends its time moving pages in and out, which is called thrashing. This program computes the working set and its size at every step.',
    complexity: [['Time', 'O(n × Δ) with a direct scan of each window'], ['Extra space', 'O(Δ)'], ['Use', 'deciding how many frames a process needs']],
    code: ['for each step t (the newest reference):', '  the window is the references from step t - Δ + 1 to step t (fewer at the start)', '  working set = the distinct pages in the window; size = how many', 'done: report every working set and its size'],
    inputs: [
      { key: 'refs', label: 'Page references, in order', type: 'numbers', default: '1 2 3 1 4 2 1 5 2 3', max: 14, int: true, lo: 0, hi: 9 },
      { key: 'window', label: 'Window Δ (references)', type: 'int', default: '4', lo: 1, hi: 10 },
    ],
    presets: [{ label: 'Locality: a small window', values: { refs: '1 1 2 2 1 1 3 3', window: '2' } }, { label: 'Window of one page', values: { refs: '4 4 7 9', window: '1' } }],
    run({ refs, window }) { return wsRun(refs, window); },
    gen: (r) => ({ refs: H.ints(r, 1 + Math.floor(r() * 10), 0, 5), window: 1 + Math.floor(r() * 4) }),
    tests: [
      { input: { refs: [1, 2, 1, 3, 4], window: 3 }, expect: { sets: [[1], [1, 2], [1, 2], [1, 2, 3], [1, 3, 4]], sizes: [1, 2, 2, 3, 3] } },
      { input: { refs: [], window: 2 }, expect: { sets: [], sizes: [] } },
      { input: { refs: [1, 2, 3, 1], window: 2 }, expect: { sets: [[1], [1, 2], [2, 3], [1, 3]], sizes: [1, 2, 2, 2] } },
      { input: { refs: [5, 5, 5, 5], window: 1 }, expect: { sets: [[5], [5], [5], [5]], sizes: [1, 1, 1, 1] } },
    ],
  });

  A.add({
    id: 'mem-fit', name: 'Contiguous allocation: first, best, worst and next fit', domain: 'os', skill: 'os.memory', view: 'array', family: 'Memory allocation',
    summary: 'Place each variable-size request in one free hole of memory. First fit takes the first hole that is big enough. It is usually the fastest, because it stops at the first hole that fits. Best fit takes the smallest hole that fits, which leaves small pieces that are often too small to use. Worst fit takes the largest hole, which splits up the big holes. Next fit behaves like first fit but resumes the search where the last one ended.',
    complexity: [['Time per request', 'O(h), where h is the number of holes'], ['Extra space', 'O(1) beyond the hole list'], ['Trade-off', 'best fit leaves many tiny holes; worst fit splits the big holes and often wastes more memory than first or best fit']],
    code: ['for each request s, in order:', '  scan the holes in the order this strategy uses', '  a hole is too small if its size is below s', '  first fit: take the first hole that fits', '  best fit: keep the smallest fitting hole so far (ties: lowest index)', '  worst fit: keep the largest fitting hole so far (ties: lowest index)', '  next fit: start at the last hole used and wrap round; take the first that fits', '  take s from the chosen hole, or record that the request waits', 'done: report where each request went and the holes left'],
    inputs: [
      { key: 'strategy', label: 'Strategy', type: 'choice', default: 'first', options: [['first', 'First fit'], ['best', 'Best fit'], ['worst', 'Worst fit'], ['next', 'Next fit']] },
      { key: 'holes', label: 'Free holes, in memory order', type: 'numbers', default: '100 500 200 300 600', max: 8, int: true, lo: 1, hi: 999 },
      { key: 'requests', label: 'Requests, in order', type: 'numbers', default: '212 417 112 426', max: 8, int: true, lo: 1, hi: 999 },
    ],
    presets: [{ label: 'Worst fit on the same holes', values: { strategy: 'worst' } }, { label: 'Next fit on the same holes', values: { strategy: 'next' } }, { label: 'Best fit on the same holes', values: { strategy: 'best' } }],
    run({ strategy, holes, requests }) { return allocRun(strategy, holes, requests); },
    gen: (r) => ({
      strategy: ['first', 'best', 'worst', 'next'][Math.floor(r() * 4)],
      holes: H.ints(r, 1 + Math.floor(r() * 5), 1, 30),
      requests: H.ints(r, Math.floor(r() * 5), 1, 30),
    }),
    tests: [
      { input: { strategy: 'first', holes: [100, 500, 200, 300, 600], requests: [212, 417, 112, 426] }, expect: { placed: [1, 4, 1, null], holes: [100, 176, 200, 300, 183] } },
      { input: { strategy: 'best', holes: [5, 5, 8], requests: [5] }, expect: { placed: [0], holes: [0, 5, 8] } },
      { input: { strategy: 'worst', holes: [100, 500, 200, 300, 600], requests: [212] }, expect: { placed: [4], holes: [100, 500, 200, 300, 388] } },
      { input: { strategy: 'next', holes: [100, 500, 200, 300, 600], requests: [212, 100] }, expect: { placed: [1, 1], holes: [100, 188, 200, 300, 600] } },
      { input: { strategy: 'first', holes: [100], requests: [] }, expect: { placed: [], holes: [100] } },
      { input: { strategy: 'first', holes: [10, 20], requests: [30] }, expect: { placed: [null], holes: [10, 20] } },
    ],
  });

  A.add({
    id: 'address-translation', name: 'Paging: logical to physical address', domain: 'os', skill: 'os.memory', view: 'table', family: 'Address translation',
    summary: 'Turn a logical address into a physical one. Split the address into a page number and an offset: the page number indexes the page table, which gives a frame number, and the offset is copied unchanged. A page that is outside the table, or whose entry says it is not in memory, causes a trap, which the operating system handles as a page fault.',
    complexity: [['Time per address', 'O(1)'], ['Extra space', 'O(pages) for the page table'], ['Key idea', 'physical = frame × page size + offset']],
    code: ['page = address div page size', 'offset = address mod page size', 'if page is outside the table or its frame is -1: trap', 'frame = table[page]; physical = frame × page size + offset', 'done: report the physical address for each logical address'],
    inputs: [
      { key: 'table', label: 'Frame for each page (-1 = not in memory)', type: 'numbers', default: '5 6 1 2', max: 16, int: true, lo: -1, hi: 99 },
      { key: 'size', label: 'Page size (bytes)', type: 'int', default: '4', lo: 1, hi: 4096 },
      { key: 'addrs', label: 'Logical addresses', type: 'numbers', default: '0 3 4 9 13 16', max: 8, int: true, lo: 0, hi: 65535 },
    ],
    presets: [{ label: 'Page 2 is not in memory', values: { table: '5 6 -1 2' } }, { label: 'Addresses past the table', values: { addrs: '15 16 40' } }],
    run({ table, size, addrs }) { return addrRun(table, size, addrs); },
    gen: (r) => ({ table: H.ints(r, 1 + Math.floor(r() * 5), -1, 6), size: 1 + Math.floor(r() * 8), addrs: H.ints(r, Math.floor(r() * 6), 0, 40) }),
    tests: [
      { input: { table: [5, 6, 1, 2], size: 4, addrs: [0, 3, 4, 9, 13, 16] }, expect: [{ page: 0, offset: 0, physical: 20 }, { page: 0, offset: 3, physical: 23 }, { page: 1, offset: 0, physical: 24 }, { page: 2, offset: 1, physical: 5 }, { page: 3, offset: 1, physical: 9 }, { page: 4, offset: 0, physical: null }] },
      { input: { table: [-1, 0], size: 10, addrs: [5, 12] }, expect: [{ page: 0, offset: 5, physical: null }, { page: 1, offset: 2, physical: 2 }] },
      { input: { table: [], size: 4, addrs: [0] }, expect: [{ page: 0, offset: 0, physical: null }] },
      { input: { table: [5], size: 4, addrs: [] }, expect: [] },
    ],
  });

  A.add({
    id: 'tlb-lookup', name: 'TLB lookup and effective access time', domain: 'os', skill: 'os.memory', view: 'table', family: 'Address translation',
    summary: 'The translation lookaside buffer (TLB) is a small cache of recent page-table entries. On a hit, a translation costs one TLB lookup and one memory access. On a miss, the page table in memory must also be read. The effective access time is the average cost per reference, which depends on the hit rate. The TLB here evicts its least recently used entry. This model charges the TLB lookup on every reference, and a miss adds one page-table read.',
    complexity: [['Time', 'O(n × e) for n references and e TLB entries (a scan)'], ['Extra space', 'O(e)'], ['Formula', 'EAT = hit rate × (t_TLB + t_mem) + miss rate × (t_TLB + 2 t_mem)']],
    code: ['for each page reference p, in order:', '  if p is in the TLB: hit, cost = TLB time + memory time; p becomes most recent', '  else miss: cost = TLB time + 2 × memory time; p must be loaded', '  if the TLB is full, evict its least recently used entry first', 'done: EAT = total cost ÷ number of references'],
    inputs: [
      { key: 'refs', label: 'Page references, in order', type: 'numbers', default: '1 2 1 3 2 1 4 1', max: 14, int: true, lo: 0, hi: 99 },
      { key: 'entries', label: 'TLB entries', type: 'int', default: '2', lo: 1, hi: 4 },
      { key: 'tlbTime', label: 'TLB lookup time (ns)', type: 'int', default: '20', lo: 0, hi: 100 },
      { key: 'memTime', label: 'Memory access time (ns)', type: 'int', default: '100', lo: 1, hi: 500 },
    ],
    presets: [{ label: 'Larger TLB, some locality', values: { entries: '4' } }, { label: 'Every reference misses', values: { refs: '1 2 3 4 5 6', entries: '2' } }],
    run({ refs, entries, tlbTime, memTime }) { return tlbRun(refs, entries, tlbTime, memTime); },
    gen: (r) => ({ refs: H.ints(r, Math.floor(r() * 10), 0, 6), entries: 1 + Math.floor(r() * 3), tlbTime: Math.floor(r() * 30), memTime: 1 + Math.floor(r() * 200) }),
    tests: [
      { input: { refs: [1, 2, 1, 3, 2], entries: 2, tlbTime: 20, memTime: 100 }, expect: { hits: 1, misses: 4, eat: 200 } },
      { input: { refs: [], entries: 1, tlbTime: 10, memTime: 50 }, expect: { hits: 0, misses: 0, eat: 0 } },
      { input: { refs: [5, 5, 5], entries: 1, tlbTime: 10, memTime: 50 }, expect: { hits: 2, misses: 1, eat: 76.67 } },
      { input: { refs: [1, 2, 3, 1], entries: 2, tlbTime: 20, memTime: 100 }, expect: { hits: 0, misses: 4, eat: 220 } },
    ],
  });

  A.add({
    id: 'multilevel-paging', name: 'Two-level page table walk', domain: 'os', skill: 'os.memory', view: 'table', family: 'Address translation',
    summary: 'A two-level page table avoids one huge flat table. The top level points to inner tables, and an inner table exists only for the parts of the address space that are in use. The address is split into an outer index, an inner index and an offset. A missing inner table, a missing entry, or an address beyond the space is a fault.',
    complexity: [['Time per address', 'O(1): two index lookups'], ['Extra space', 'O(used inner tables) instead of one table for every page'], ['Cost', 'one extra memory access per translation, compared with a flat table, unless the TLB hits']],
    code: ['offset = low d bits of the address; page = the rest', '  outer index = high bits of page; inner index = next i bits', '  if no inner table exists for the outer index: outer fault', '  if the inner table has no entry for the page: inner fault', '  else physical = frame × 2^d + offset', '  if the address is at least 2^(outer + inner + offset bits): range fault', 'done: report each address and its result'],
    inputs: [
      { key: 'outer', label: 'Outer index bits', type: 'int', default: '2', lo: 1, hi: 4 },
      { key: 'inner', label: 'Inner index bits', type: 'int', default: '2', lo: 1, hi: 4 },
      { key: 'offset', label: 'Offset bits', type: 'int', default: '4', lo: 1, hi: 8 },
      { key: 'pageNos', label: 'Mapped page numbers', type: 'numbers', default: '0 1 2 4', max: 8, int: true, lo: 0, hi: 255 },
      { key: 'frameNos', label: 'Frame for each page (same order)', type: 'numbers', default: '5 9 3 7', max: 8, int: true, lo: 0, hi: 255 },
      { key: 'addrs', label: 'Logical addresses', type: 'numbers', default: '5 37 70 200 300', max: 6, int: true, lo: 0, hi: 65535 },
    ],
    presets: [
      { label: 'Outer entry leads nowhere', values: { pageNos: '0 1', frameNos: '4 6', addrs: '200 9' } },
      { label: 'Small 1-bit levels', values: { outer: '1', inner: '1', offset: '2', pageNos: '0 3', frameNos: '2 1', addrs: '0 5 9 14 16' } },
    ],
    run({ outer, inner, offset, pageNos, frameNos, addrs }) { return mlRun(outer, inner, offset, pageNos, frameNos, addrs); },
    gen: (r) => {
      const o = 1 + Math.floor(r() * 2), i = 1 + Math.floor(r() * 2), d = 1 + Math.floor(r() * 3);
      const cnt = 1 + Math.floor(r() * 4);
      return {
        outer: o, inner: i, offset: d,
        pageNos: H.ints(r, cnt, 0, 2 ** (o + i) - 1),
        frameNos: H.ints(r, cnt, 0, 7),
        addrs: H.ints(r, Math.floor(r() * 6), 0, 2 ** (o + i + d) + 3),
      };
    },
    tests: [
      { input: { outer: 1, inner: 1, offset: 2, pageNos: [0, 3], frameNos: [2, 1], addrs: [0, 5, 9, 14, 16] }, expect: [{ outer: 0, inner: 0, offset: 0, fault: null, physical: 8 }, { outer: 0, inner: 1, offset: 1, fault: 'inner', physical: null }, { outer: 1, inner: 0, offset: 1, fault: 'inner', physical: null }, { outer: 1, inner: 1, offset: 2, fault: null, physical: 6 }, { outer: null, inner: null, offset: null, fault: 'range', physical: null }] },
      { input: { outer: 1, inner: 1, offset: 2, pageNos: [0], frameNos: [2], addrs: [9] }, expect: [{ outer: 1, inner: 0, offset: 1, fault: 'outer', physical: null }] },
      { input: { outer: 1, inner: 1, offset: 2, pageNos: [1, 1], frameNos: [3, 2], addrs: [4] }, expect: [{ outer: 0, inner: 1, offset: 0, fault: null, physical: 8 }] },
      { input: { outer: 1, inner: 1, offset: 2, pageNos: [], frameNos: [], addrs: [] }, expect: [] },
    ],
  });

  A.add({
    id: 'segmentation', name: 'Segmentation address translation', domain: 'os', skill: 'os.memory', view: 'table', family: 'Address translation',
    summary: 'Segmentation translates a (segment, offset) pair with a segment table. Each row holds a base address and a limit, which is the segment length. If the segment number is not in the table, or the offset is not below the limit, the hardware traps. Otherwise the physical address is the base plus the offset.',
    complexity: [['Time per request', 'O(1): one table lookup and one comparison'], ['Extra space', 'O(segments)'], ['Weakness', 'variable-size segments cause external fragmentation (free memory split into unusable gaps)']],
    code: ['for each request (segment s, offset d), in order:', '  if s is not a segment in the table: segment trap', '  if d is not below the limit of segment s: offset trap', '  else physical = base of s + d', 'done: report each physical address or trap'],
    inputs: [
      { key: 'bases', label: 'Base of each segment', type: 'numbers', default: '1400 6300 4300 3200', max: 6, int: true, lo: 0, hi: 9999 },
      { key: 'limits', label: 'Limit (length) of each segment', type: 'numbers', default: '1000 400 400 1100', max: 6, int: true, lo: 0, hi: 9999 },
      { key: 'segments', label: 'Segment number of each request', type: 'numbers', default: '0 2 3 1 1', max: 8, int: true, lo: 0, hi: 9 },
      { key: 'offsets', label: 'Offset of each request (same order)', type: 'numbers', default: '53 399 1100 1 400', max: 8, int: true, lo: 0, hi: 9999 },
    ],
    presets: [
      { label: 'Segment number too big', values: { bases: '1400 6300', limits: '1000 400', segments: '0 5', offsets: '10 10' } },
      { label: 'Zero-length segment', values: { bases: '50 90', limits: '0 20', segments: '0 1', offsets: '0 19' } },
    ],
    run({ bases, limits, segments, offsets }) { return segRun(bases, limits, segments, offsets); },
    gen: (r) => {
      const m = 1 + Math.floor(r() * 4), k = Math.floor(r() * 6);
      return {
        bases: H.ints(r, m, 0, 999), limits: H.ints(r, m, 0, 20),
        segments: H.ints(r, k, 0, 4), offsets: H.ints(r, k, 0, 25),
      };
    },
    tests: [
      { input: { bases: [1000, 6300], limits: [600, 400], segments: [0, 1, 1, 0], offsets: [430, 10, 500, 600] }, expect: [{ segment: 0, offset: 430, physical: 1430, trap: null }, { segment: 1, offset: 10, physical: 6310, trap: null }, { segment: 1, offset: 500, physical: null, trap: 'offset' }, { segment: 0, offset: 600, physical: null, trap: 'offset' }] },
      { input: { bases: [1000], limits: [600], segments: [2], offsets: [0] }, expect: [{ segment: 2, offset: 0, physical: null, trap: 'segment' }] },
      { input: { bases: [], limits: [], segments: [], offsets: [] }, expect: [] },
      { input: { bases: [50], limits: [0], segments: [0], offsets: [0] }, expect: [{ segment: 0, offset: 0, physical: null, trap: 'offset' }] },
    ],
  });
})();

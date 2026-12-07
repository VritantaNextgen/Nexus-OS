/* Algorithm Lab, hashing group: separate chaining, open addressing (linear, quadratic and double
   probing), rehashing, cuckoo hashing, Bloom filter, consistent hashing ring and count-min sketch.
   Contract: docs/ALGO_BRIEF.md. Every convention used here is written in docs/algo_specs/hashing.md. */
(function () {
  'use strict';
  const A = (typeof window !== 'undefined' ? window : globalThis).NXALGO;
  const { H } = A;

  // one-row array view helper: a labelled row of cells with optional highlights and pointers
  const oneRow = (label, cells, hl, ptr) => [{ label, cells, hl: hl || {}, ptr: ptr || {} }];
  const texts = (tbl) => tbl.map((c) => (c.length ? c.join(', ') : null));

  /* ---------- separate chaining ---------- */
  A.add({
    id: 'hash-chaining', name: 'Hash table with separate chaining', domain: 'dsa', skill: 'dsa.hashing', view: 'array', family: 'Hash tables',
    summary: 'A hash table stores each key in the slot named by its hash. Here the hash is key mod m. Two keys can land in the same slot, so each slot keeps a chain, a list of the keys that landed there. To insert, hash the key, check its chain for a copy, and append the key only if it is new. To look a key up, hash it and scan just that one chain. When the keys spread evenly, every chain stays short, so each job checks only a few keys. A chain grows as you add keys, so the work tracks the average chain length, n divided by m.',
    complexity: [['Insert or search, average (n keys, m slots)', 'O(1 + n/m)'], ['Worst case (every key in one chain)', 'O(n)'], ['Extra space', 'O(m + n)']],
    code: ['for each key k to insert:', '  s = k mod m', '  if k is already in chain s: skip it', '  else: append k to the end of chain s', 'for each key k to look up:', '  s = k mod m; scan chain s from the front', 'done: report the chains and the answers'],
    inputs: [
      { key: 'keys', label: 'Keys to insert', type: 'numbers', default: '12 25 7 20 14 3', max: 12, min: 0, lo: 0, hi: 99, int: true },
      { key: 'm', label: 'Number of slots m', type: 'int', default: '5', lo: 1, hi: 12 },
      { key: 'look', label: 'Keys to look up', type: 'numbers', default: '20 9', max: 6, min: 0, lo: 0, hi: 99, int: true },
    ],
    presets: [
      { label: 'Every key collides', values: { keys: '1 6 11 16', m: '5', look: '16 2' } },
      { label: 'Duplicates', values: { keys: '5 5 10', m: '5', look: '10' } },
    ],
    run({ keys, m, look }) {
      const buckets = Array.from({ length: m }, () => []);
      const frames = [];
      const snap = (line, note, hl, slot, vars) => frames.push({
        line, note,
        rows: oneRow('Slots', buckets.map((c) => (c.length ? c.join(' → ') : null)), hl, slot == null ? {} : { slot }),
        vars: vars || {},
      });
      snap(-1, keys.length ? `Insert ${keys.length} key(s) into ${m} slots. The slot for key k is k mod ${m}.` : `Nothing to insert. All ${m} chains start empty.`);
      for (const k of keys) {
        const s = k % m;
        snap(1, `${k} mod ${m} = ${s}, so ${k} belongs in chain ${s}.`, { [s]: 'active' }, s, { key: k, slot: s });
        if (buckets[s].includes(k)) {
          snap(2, `${k} is already in chain ${s}, so skip it. Each key is stored once.`, { [s]: 'found' }, s, { key: k, slot: s });
          continue;
        }
        buckets[s].push(k);
        snap(3, `${k} is new: add it to the end of chain ${s}.`, { [s]: 'write' }, s, { key: k, slot: s });
      }
      const found = [];
      if (look.length) snap(4, `Now look up ${look.length} key(s). Only one chain needs scanning for each.`);
      for (const k of look) {
        const s = k % m;
        snap(5, `${k} mod ${m} = ${s}: scan chain ${s} from the front.`, { [s]: 'active' }, s, { key: k, slot: s });
        const at = buckets[s].indexOf(k);
        if (at >= 0) {
          found.push(true);
          snap(5, `${k} is in chain ${s} at place ${at + 1}, so it is found after ${at + 1} comparison(s).`, { [s]: 'hit' }, s, { key: k, slot: s });
        } else {
          found.push(false);
          snap(5, `${k} is not in chain ${s}, so it is not in the table.`, { [s]: 'miss' }, s, { key: k, slot: s });
        }
      }
      const total = buckets.reduce((x, c) => x + c.length, 0);
      const longest = Math.max(...buckets.map((c) => c.length));
      snap(6, `Done. ${total} key(s) are stored. The longest chain has ${longest} key(s).`);
      return { frames, result: { buckets: buckets.map((c) => c.slice()), found } };
    },
    gen(r) { return { keys: H.ints(r, Math.floor(r() * 9), 0, 40), m: 1 + Math.floor(r() * 6), look: H.ints(r, Math.floor(r() * 4), 0, 40) }; },
    tests: [
      { input: { keys: [12, 25, 7, 20, 14, 3], m: 5, look: [20, 9] }, expect: { buckets: [[25, 20], [], [12, 7], [3], [14]], found: [true, false] } },
      { input: { keys: [], m: 3, look: [5] }, expect: { buckets: [[], [], []], found: [false] } },
      { input: { keys: [5, 5, 10], m: 5, look: [] }, expect: { buckets: [[5, 10], [], [], [], []], found: [] } },
      { input: { keys: [1, 6, 11], m: 5, look: [11] }, expect: { buckets: [[], [1, 6, 11], [], [], []], found: [true] } },
    ],
  });

  /* ---------- open addressing: linear probing with tombstones ---------- */
  A.add({
    id: 'linear-probing', name: 'Open addressing: linear probing (with delete tombstones)', domain: 'dsa', skill: 'dsa.hashing', view: 'array', family: 'Open addressing',
    summary: 'Open addressing keeps every key in the table itself, with no chains. The home slot is k mod m. If it is taken, look at the next slot (each look is called a probe), then the one after, wrapping past the end. Deleting needs care: emptying a slot would cut off keys further along their probe path. So a deleted slot becomes a tombstone, a marker that says "something was here, keep searching". An insert may reuse a tombstone, but only after it has confirmed the key is not further along.',
    complexity: [['Insert or unsuccessful search, average, random keys (load a = n/m below 1)', 'about (1 + 1 / (1 - a)^2) / 2 probes'], ['Successful search, average, random keys', 'about (1 + 1 / (1 - a)) / 2 probes'], ['Worst case', 'O(m) probes'], ['Extra space', 'O(m)']],
    code: ['for each key k to insert:', '  probe slots h, h+1, ... (mod m), where h = k mod m', '  if the slot holds k: skip it', '  if the slot is a tombstone: remember the first one; keep probing', '  if the slot is empty: stop; put k at the remembered spot or here (if no spot is found after m probes, reject k)', 'for each key k to delete: probe until k or an empty slot', '  if found: replace k with a tombstone T', 'done: report the slots and the rejected keys'],
    inputs: [
      { key: 'keys', label: 'Keys to insert first', type: 'numbers', default: '10 17 3', max: 8, min: 0, lo: 0, hi: 99, int: true },
      { key: 'remove', label: 'Keys to delete', type: 'numbers', default: '17', max: 3, min: 0, lo: 0, hi: 99, int: true },
      { key: 'later', label: 'Keys to insert after the deletes', type: 'numbers', default: '24', max: 3, min: 0, lo: 0, hi: 99, int: true },
      { key: 'm', label: 'Number of slots m', type: 'int', default: '7', lo: 1, hi: 12 },
    ],
    presets: [
      { label: 'Full table (one key rejected)', values: { keys: '1 2 3', m: '2', remove: '', later: '' } },
      { label: 'Duplicates', values: { keys: '5 5', m: '5', remove: '', later: '' } },
    ],
    run({ keys, m, remove, later }) {
      const TOMB = 'T';
      const slots = Array(m).fill(null);
      const rejected = [];
      const frames = [];
      const snap = (line, note, hl, slot, vars) => frames.push({
        line, note,
        rows: oneRow('Slots', slots.slice(), hl, slot == null ? {} : { probe: slot }),
        vars: vars || {},
      });
      const insert = (k) => {
        const h = k % m;
        snap(1, `${k} mod ${m} = ${h}: probe from slot ${h}.`, { [h]: 'active' }, h, { key: k });
        let spot = -1, present = false, stop = false;
        for (let i = 0; i < m && !stop; i++) {
          const s = (h + i) % m, v = slots[s];
          if (v === k) {
            present = true; stop = true;
            snap(2, `Slot ${s} already holds ${k}, so skip it. Each key is stored once.`, { [s]: 'found' }, s, { key: k });
          } else if (v === null) {
            stop = true;
            if (spot < 0) spot = s;
            snap(4, `Slot ${s} is empty, so the search for ${k} ends here.`, { [s]: 'miss' }, s, { key: k });
          } else if (v === TOMB) {
            if (spot < 0) spot = s;
            snap(3, `Slot ${s} is a tombstone. Keep it as a spot for ${k}, but keep searching in case ${k} is further along.`, { [s]: 'compare' }, s, { key: k });
          } else {
            snap(1, `Slot ${s} holds ${v}, not ${k}: probe the next slot.`, { [s]: 'compare' }, s, { key: k });
          }
        }
        if (present) return;
        if (spot < 0) {
          rejected.push(k);
          snap(4, `No empty slot or tombstone was found in ${m} probes, so ${k} is rejected.`, {}, null, { key: k });
          return;
        }
        slots[spot] = k;
        snap(4, `Put ${k} into slot ${spot}.`, { [spot]: 'write' }, spot, { key: k });
      };
      snap(-1, keys.length ? `Insert ${keys.length} key(s) into ${m} slots. Each key starts probing at k mod ${m}.` : `Nothing to insert yet. All ${m} slots are empty.`);
      keys.forEach((k) => insert(k));
      if (remove.length) snap(5, `Now delete ${remove.join(', ')}. A deleted slot gets a tombstone, not an empty mark.`);
      for (const k of remove) {
        const h = k % m;
        let at = -1;
        for (let i = 0; i < m; i++) {
          const s = (h + i) % m;
          if (slots[s] === k) { at = s; break; }
          if (slots[s] === null) break;
        }
        if (at < 0) snap(5, `${k} is not in the table, so there is nothing to delete.`, {}, null, { key: k });
        else {
          slots[at] = TOMB;
          snap(6, `Found ${k} in slot ${at}. Replace it with a tombstone T, so searches that pass this slot keep going.`, { [at]: 'removed' }, at, { key: k });
        }
      }
      if (later.length) snap(0, `Insert ${later.join(', ')}. An insert may reuse a tombstone, after checking the key is not further along.`);
      later.forEach((k) => insert(k));
      const used = slots.filter((v) => typeof v === 'number').length;
      const tombs = slots.filter((v) => v === TOMB).length;
      snap(7, `Done. ${used} key(s) stored, ${tombs} tombstone(s), ${rejected.length} rejected.`);
      return { frames, result: { slots: slots.slice(), rejected: rejected.slice() } };
    },
    gen(r) { return { keys: H.ints(r, Math.floor(r() * 9), 0, 40), m: 1 + Math.floor(r() * 10), remove: H.ints(r, Math.floor(r() * 3), 0, 40), later: H.ints(r, Math.floor(r() * 3), 0, 40) }; },
    tests: [
      { input: { keys: [10, 17, 3], m: 7, remove: [17], later: [24] }, expect: { slots: [null, null, null, 10, 24, 3, null], rejected: [] } },
      { input: { keys: [1, 2, 3], m: 2, remove: [], later: [] }, expect: { slots: [2, 1], rejected: [3] } },
      { input: { keys: [], m: 3, remove: [], later: [] }, expect: { slots: [null, null, null], rejected: [] } },
      { input: { keys: [5, 5], m: 5, remove: [], later: [] }, expect: { slots: [5, null, null, null, null], rejected: [] } },
    ],
  });

  /* ---------- open addressing: quadratic probing ---------- */
  A.add({
    id: 'quadratic-probing', name: 'Open addressing: quadratic probing', domain: 'dsa', skill: 'dsa.hashing', view: 'array', family: 'Open addressing',
    summary: 'Quadratic probing changes the step between probes. Instead of moving one slot at a time, probe i lands on (h + i × i) mod m, where h = k mod m. Keys with different home slots take different paths, so the long runs of filled slots that linear probing builds are less likely. Keys that share a home slot still follow the same path. The price: a key only reaches a limited set of slots, so it can be rejected while an empty slot still exists. With a prime m, the first (m + 1) / 2 probes are all different. With other m, some slots may never be probed. This lab only inserts.',
    complexity: [['Insert, average', 'fewer probes than linear probing at the same load a = n/m'], ['Worst case', 'O(m) probes'], ['Extra space', 'O(m)']],
    code: ['for each key k to insert:', '  h = k mod m', '  for probe i = 0, 1, ..., m-1: s = (h + i*i) mod m', '    if slot s holds k: skip it; if slot s is empty: put k there and stop', 'if all m probes hit taken slots: reject k', 'done: report the slots and the rejected keys'],
    inputs: [
      { key: 'keys', label: 'Keys to insert', type: 'numbers', default: '7 14 0 21', max: 8, min: 0, lo: 0, hi: 99, int: true },
      { key: 'm', label: 'Number of slots m', type: 'int', default: '7', lo: 1, hi: 12 },
    ],
    presets: [
      { label: 'Empty slots the probes never reach', values: { keys: '0 4 8', m: '4' } },
      { label: 'Keys with one home slot', values: { keys: '0 7 14 21', m: '7' } },
    ],
    run({ keys, m }) {
      const slots = Array(m).fill(null);
      const rejected = [];
      const frames = [];
      const snap = (line, note, hl, slot, vars) => frames.push({
        line, note,
        rows: oneRow('Slots', slots.slice(), hl, slot == null ? {} : { slot }),
        vars: vars || {},
      });
      snap(-1, keys.length ? `Insert ${keys.length} key(s) into ${m} slots. Probe i checks (home + i × i) mod ${m}, so the gaps between probes grow.` : `Nothing to insert. All ${m} slots are empty.`);
      for (const k of keys) {
        const h = k % m;
        let spot = -1, present = false;
        for (let i = 0; i < m; i++) {
          const s = (h + i * i) % m, v = slots[s];
          if (v === k) {
            present = true;
            snap(3, `Probe ${i}: slot ${s} already holds ${k}, so skip it.`, { [s]: 'found' }, s, { key: k, probe: i });
            break;
          }
          if (v === null) {
            spot = s;
            snap(3, `Probe ${i}: slot ${s} is empty, so ${k} goes here.`, { [s]: 'miss' }, s, { key: k, probe: i });
            break;
          }
          snap(2, `Probe ${i}: (${h} + ${i}×${i}) mod ${m} = ${s} holds ${v}, so try the next probe.`, { [s]: 'compare' }, s, { key: k, probe: i });
        }
        if (present) continue;
        if (spot < 0) {
          rejected.push(k);
          snap(4, `All ${m} probes hit taken slots, so ${k} is rejected. An empty slot may still exist that these probes never reach.`, {}, null, { key: k });
          continue;
        }
        slots[spot] = k;
        snap(3, `Write ${k} into slot ${spot}.`, { [spot]: 'write' }, spot, { key: k });
      }
      snap(5, `Done. ${slots.filter((v) => typeof v === 'number').length} key(s) stored, ${rejected.length} rejected.`);
      return { frames, result: { slots: slots.slice(), rejected: rejected.slice() } };
    },
    gen(r) { return { keys: H.ints(r, Math.floor(r() * 9), 0, 40), m: 1 + Math.floor(r() * 10) }; },
    tests: [
      { input: { keys: [7, 14, 0], m: 7 }, expect: { slots: [7, 14, null, null, 0, null, null], rejected: [] } },
      { input: { keys: [0, 4, 8], m: 4 }, expect: { slots: [0, 4, null, null], rejected: [8] } },
      { input: { keys: [], m: 3 }, expect: { slots: [null, null, null], rejected: [] } },
      { input: { keys: [5, 5], m: 5 }, expect: { slots: [5, null, null, null, null], rejected: [] } },
    ],
  });

  /* ---------- open addressing: double hashing ---------- */
  A.add({
    id: 'double-hashing', name: 'Open addressing: double hashing', domain: 'dsa', skill: 'dsa.hashing', view: 'array', family: 'Open addressing',
    summary: 'Double hashing fixes clustering by letting the step depend on the key. The first slot is h1 = k mod m. The step is a second hash, h2 = 1 + (k mod (m - 1)), which is never 0. Probe i lands on (h1 + i × h2) mod m. Two keys with the same first slot almost always take different paths. Choose m prime so that every step visits all m slots. This lab only inserts.',
    complexity: [['Insert, average', 'about 1 / (1 - a) probes, if the steps behave like random ones'], ['Worst case', 'O(m) probes'], ['Extra space', 'O(m)']],
    code: ['for each key k to insert:', '  h1 = k mod m; h2 = 1 + (k mod (m - 1))', '  for probe i = 0, 1, ..., m-1: s = (h1 + i*h2) mod m', '    if slot s holds k: skip it; if slot s is empty: put k there and stop', 'if all m probes hit taken slots: reject k', 'done: report the slots and the rejected keys'],
    inputs: [
      { key: 'keys', label: 'Keys to insert', type: 'numbers', default: '7 14 21 5', max: 8, min: 0, lo: 0, hi: 99, int: true },
      { key: 'm', label: 'Number of slots m', type: 'int', default: '7', lo: 2, hi: 12 },
    ],
    presets: [
      { label: 'Full table (one key rejected)', values: { keys: '1 2 3', m: '2' } },
      { label: 'Keys with one home slot', values: { keys: '0 7 14 21', m: '7' } },
    ],
    run({ keys, m }) {
      const slots = Array(m).fill(null);
      const rejected = [];
      const frames = [];
      const snap = (line, note, hl, slot, vars) => frames.push({
        line, note,
        rows: oneRow('Slots', slots.slice(), hl, slot == null ? {} : { slot }),
        vars: vars || {},
      });
      snap(-1, keys.length ? `Insert ${keys.length} key(s) into ${m} slots. The second hash sets the step size.` : `Nothing to insert. All ${m} slots are empty.`);
      for (const k of keys) {
        const h1 = k % m, h2 = 1 + (k % (m - 1));
        snap(1, `h1 = ${k} mod ${m} = ${h1}; h2 = 1 + (${k} mod ${m - 1}) = ${h2}. The step is ${h2}.`, { [h1]: 'active' }, h1, { key: k, h2 });
        let spot = -1, present = false;
        for (let i = 0; i < m; i++) {
          const s = (h1 + i * h2) % m, v = slots[s];
          if (v === k) {
            present = true;
            snap(3, `Probe ${i}: slot ${s} already holds ${k}, so skip it.`, { [s]: 'found' }, s, { key: k, h2 });
            break;
          }
          if (v === null) {
            spot = s;
            snap(3, `Probe ${i}: slot ${s} is empty, so ${k} goes here.`, { [s]: 'miss' }, s, { key: k, h2 });
            break;
          }
          snap(2, `Probe ${i}: slot ${s} holds ${v}, so step by ${h2} to try slot ${(s + h2) % m}.`, { [s]: 'compare' }, s, { key: k, h2 });
        }
        if (present) continue;
        if (spot < 0) {
          rejected.push(k);
          snap(4, `All ${m} probes hit taken slots, so ${k} is rejected.`, {}, null, { key: k });
          continue;
        }
        slots[spot] = k;
        snap(3, `Write ${k} into slot ${spot}.`, { [spot]: 'write' }, spot, { key: k });
      }
      const stored = slots.filter((v) => typeof v === 'number').length;
      snap(5, `Done. ${stored} key(s) stored, ${rejected.length} rejected.`);
      return { frames, result: { slots: slots.slice(), rejected: rejected.slice() } };
    },
    gen(r) { return { keys: H.ints(r, Math.floor(r() * 9), 0, 40), m: 2 + Math.floor(r() * 9) }; },
    tests: [
      { input: { keys: [7, 14, 21], m: 7 }, expect: { slots: [7, null, null, 14, 21, null, null], rejected: [] } },
      { input: { keys: [2, 7], m: 5 }, expect: { slots: [null, 7, 2, null, null], rejected: [] } },
      { input: { keys: [1, 2, 3], m: 2 }, expect: { slots: [2, 1], rejected: [3] } },
      { input: { keys: [], m: 3 }, expect: { slots: [null, null, null], rejected: [] } },
    ],
  });

  /* ---------- load factor and rehashing ---------- */
  A.add({
    id: 'rehashing', name: 'Load factor and rehashing', domain: 'dsa', skill: 'dsa.hashing', view: 'array', family: 'Hash tables',
    summary: 'A chained table slows down as it fills: the load factor n / m is the average chain length. This lab grows the table when n * 4 > 3 * m, that is, when the load passes 3/4. Growing means doubling m and moving every key into the new table, because each key now sits at (key mod the new m). One rehash costs O(n), but it happens rarely. Averaged over all the inserts (this average is called amortised cost), each insert still costs O(1).',
    complexity: [['Insert, amortised (averaged over all inserts)', 'O(1)'], ['One rehash', 'O(n), but rare'], ['Extra space', 'O(m + n) during a rehash']],
    code: ['for each key k to insert:', '  if k is already stored: skip it', '  append k to chain (k mod m); n = n + 1', '  if n * 4 > 3 * m: rehash', '    new m = 2 * m, with empty chains', '    move each key, old slots in order, into chain (key mod new m)', 'done: report the size, the rehash count and the chains'],
    inputs: [
      { key: 'keys', label: 'Keys to insert', type: 'numbers', default: '10 20 30 40 50 60', max: 12, min: 0, lo: 0, hi: 99, int: true },
      { key: 'm', label: 'Starting size m', type: 'int', default: '4', lo: 1, hi: 8 },
    ],
    presets: [
      { label: 'Several doublings', values: { keys: '0 1 2 3 4 5 6 7 8 9', m: '1' } },
      { label: 'Duplicates do not count', values: { keys: '7 7 7 7', m: '3' } },
    ],
    run({ keys, m }) {
      let size = m;
      let table = Array.from({ length: size }, () => []);
      let n = 0, rehashes = 0;
      const frames = [];
      const snap = (line, note, hl, rows) => frames.push({
        line, note,
        rows: rows || oneRow(`m = ${size}`, texts(table), hl, {}),
        vars: { n, m: size, load: Math.round((n / size) * 100) / 100 },
      });
      const twoRows = (old, oldSize) => [
        { label: `old m = ${oldSize}`, cells: texts(old), hl: {}, ptr: {} },
        { label: `new m = ${size}`, cells: texts(table), hl: {}, ptr: {} },
      ];
      snap(-1, keys.length ? `Insert ${keys.length} key(s) into a table of size ${size}. Grow when n * 4 > 3 * m.` : `Nothing to insert. The table has ${size} empty chains.`);
      for (const k of keys) {
        if (table.some((c) => c.includes(k))) {
          snap(1, `${k} is already stored, so skip it. n stays ${n}.`);
          continue;
        }
        const s = k % size;
        table[s].push(k);
        n++;
        snap(2, `${k} mod ${size} = ${s}: append ${k} to chain ${s}. Now n = ${n}.`, { [s]: 'write' });
        if (n * 4 > 3 * size) {
          snap(3, `n * 4 = ${n * 4} is more than 3 * ${size} = ${3 * size}, so the load is too high. Rehash.`);
          const old = table, oldSize = size;
          size = size * 2;
          table = Array.from({ length: size }, () => []);
          rehashes++;
          snap(4, `Double m to ${size}. The new table starts empty.`, null, twoRows(old, oldSize));
          for (let s0 = 0; s0 < oldSize; s0++) for (const x of old[s0]) table[x % size].push(x);
          snap(5, `Move every key: old slots in order, each chain front to back. Each key goes to (key mod ${size}).`, null, twoRows(old, oldSize));
        }
      }
      snap(6, `Done. ${n} key(s) in ${size} chains after ${rehashes} rehash(es). Load ${n}/${size}.`);
      return { frames, result: { size, rehashes, buckets: table.map((c) => c.slice()) } };
    },
    gen(r) { return { keys: H.ints(r, Math.floor(r() * 11), 0, 40), m: 1 + Math.floor(r() * 6) }; },
    tests: [
      { input: { keys: [10, 20, 30, 40, 50, 60], m: 4 }, expect: { size: 8, rehashes: 1, buckets: [[40], [], [10, 50], [], [20, 60], [], [30], []] } },
      { input: { keys: [], m: 3 }, expect: { size: 3, rehashes: 0, buckets: [[], [], []] } },
      { input: { keys: [1], m: 1 }, expect: { size: 2, rehashes: 1, buckets: [[], [1]] } },
      { input: { keys: [5, 5], m: 2 }, expect: { size: 2, rehashes: 0, buckets: [[], [5]] } },
    ],
  });

  /* ---------- cuckoo hashing ---------- */
  A.add({
    id: 'cuckoo-hashing', name: 'Cuckoo hashing', domain: 'dsa', skill: 'dsa.hashing', view: 'array', family: 'Open addressing',
    summary: 'Cuckoo hashing gives every key two possible homes, one slot in each of two tables. A lookup checks exactly those two slots, so it always takes constant time. To insert, put the key in its table 1 slot. If that slot is taken, evict the old key, put the new key there, and send the evicted key to its slot in table 2. If that slot is taken too, keep evicting, alternating tables. If the moves reach a limit of 2 × m, the lab undoes every move and rejects the key. A real table would then rehash.',
    complexity: [['Lookup', 'O(1): at most 2 probes'], ['Insert, expected', 'O(1) when the tables are not too full, but an insert can fail'], ['Extra space', 'O(m)']],
    code: ['for each key k to insert:', '  if k is at h1(k) in table 1 or h2(k) in table 2: skip it', '  x = k; t = 1', '  if table t slot h_t(x) is empty: put x there; done', '  else evict y from that slot: put x there; x = y; t = the other table', '  after an eviction, if 2m evictions have happened: undo every move and reject k', 'done: report both tables and the rejected keys'],
    inputs: [
      { key: 'keys', label: 'Keys to insert', type: 'numbers', default: '0 3 6 1', max: 8, min: 0, lo: 0, hi: 99, int: true },
      { key: 'm', label: 'Slots per table m', type: 'int', default: '3', lo: 1, hi: 8 },
    ],
    presets: [
      { label: 'Eviction chain', values: { keys: '0 3 6 1', m: '3' } },
      { label: 'Cycle, then undo', values: { keys: '0 2 4 6', m: '2' } },
    ],
    run({ keys, m }) {
      const T = [Array(m).fill(null), Array(m).fill(null)];
      const LIMIT = 2 * m;
      const hs = (t, x) => (t === 0 ? x % m : Math.floor(x / m) % m);
      const failed = [];
      const frames = [];
      const snap = (line, note, hl, vars) => frames.push({
        line, note,
        rows: [
          { label: 'Table 1', cells: T[0].slice(), hl: (hl && hl[0]) || {}, ptr: {} },
          { label: 'Table 2', cells: T[1].slice(), hl: (hl && hl[1]) || {}, ptr: {} },
        ],
        vars: vars || {},
      });
      const mark = (t, s, kind) => (t === 0 ? [{ [s]: kind }, {}] : [{}, { [s]: kind }]);
      snap(-1, keys.length ? `Insert ${keys.length} key(s). Each key has a home in table 1 (k mod ${m}) and in table 2 (floor(k / ${m}) mod ${m}).` : 'Nothing to insert. Both tables are empty.');
      for (const k of keys) {
        const a1 = hs(0, k), a2 = hs(1, k);
        if (T[0][a1] === k || T[1][a2] === k) {
          snap(1, `${k} is already stored, so skip it.`, T[0][a1] === k ? mark(0, a1, 'found') : mark(1, a2, 'found'));
          continue;
        }
        let x = k, t = 0, ev = 0, placed = false;
        const log = [];
        for (;;) {
          const s = hs(t, x), y = T[t][s];
          if (y === null) {
            T[t][s] = x; placed = true;
            snap(3, `Table ${t + 1}, slot ${s} is empty: put ${x} there. ${x === k ? `${k} is stored.` : `The evicted key ${x} is stored.`}`, mark(t, s, 'write'));
            break;
          }
          log.push([t, s, y]);
          T[t][s] = x; ev++;
          snap(4, `Table ${t + 1}, slot ${s} holds ${y}. Put ${x} there and evict ${y} (eviction ${ev}).`, mark(t, s, 'swap'));
          if (ev === LIMIT) break;
          x = y; t = 1 - t;
        }
        if (!placed) {
          for (let j = log.length - 1; j >= 0; j--) { const [tt, ss, prev] = log[j]; T[tt][ss] = prev; }
          failed.push(k);
          snap(5, `${LIMIT} evictions reached the limit: undo every move, so both tables are as before, and reject ${k}.`, [{}, {}]);
        }
      }
      const stored = T[0].filter((v) => v !== null).length + T[1].filter((v) => v !== null).length;
      snap(6, `Done. ${stored} key(s) stored, ${failed.length} rejected.`);
      return { frames, result: { t1: T[0].slice(), t2: T[1].slice(), failed: failed.slice() } };
    },
    gen(r) { return { keys: H.ints(r, Math.floor(r() * 9), 0, 40), m: 1 + Math.floor(r() * 8) }; },
    tests: [
      { input: { keys: [0, 3, 6, 1], m: 3 }, expect: { t1: [6, 1, null], t2: [0, 3, null], failed: [] } },
      { input: { keys: [0, 2, 4, 6], m: 2 }, expect: { t1: [4, null], t2: [0, 2], failed: [6] } },
      { input: { keys: [], m: 3 }, expect: { t1: [null, null, null], t2: [null, null, null], failed: [] } },
      { input: { keys: [3, 3], m: 3 }, expect: { t1: [3, null, null], t2: [null, null, null], failed: [] } },
    ],
  });

  /* ---------- Bloom filter ---------- */
  A.add({
    id: 'bloom-filter', name: 'Bloom filter', domain: 'dsa', skill: 'dsa.hashing', view: 'array', family: 'Probabilistic sets',
    summary: 'A Bloom filter answers "is x in the set?" with a bit array and k bit positions per key, using far less space than the keys themselves. The positions come from two base hashes (double hashing), so each key needs only two hash calculations. Inserting a key sets k bits. A check looks at the same k bits: if any is 0, the key was definitely never inserted. If all are 1, the answer is only "maybe", because other keys may have set those bits. A "maybe" for a key that was never inserted is a false positive. A stored key never gets a "no", so there are no false negatives. Use it to skip slow lookups that would fail anyway.',
    complexity: [['Insert and check', 'O(k) per key'], ['Space', 'm bits, fixed in advance'], ['Error', 'false positives possible, no false negatives']],
    code: ['bits = m zeros', 'for each key x to insert:', '  for i = 0 .. k-1: set bit (h1(x) + i*h2(x)) mod m to 1', 'for each key x to check:', '  for i = 0 .. k-1: if that bit is 0, answer no and stop', '  if all k bits are 1: answer maybe', 'done: report the bits and the answers'],
    inputs: [
      { key: 'm', label: 'Number of bits m', type: 'int', default: '10', lo: 2, hi: 30 },
      { key: 'k', label: 'Number of hash functions k', type: 'int', default: '2', lo: 1, hi: 5 },
      { key: 'insert', label: 'Keys to insert', type: 'numbers', default: '3 12', max: 8, min: 0, lo: 0, hi: 99, int: true },
      { key: 'check', label: 'Keys to check', type: 'numbers', default: '3 13 7 22', max: 8, min: 0, lo: 0, hi: 99, int: true },
    ],
    presets: [
      { label: 'Empty filter says no', values: { insert: '', check: '4 9' } },
      { label: 'Few bits, false positive', values: { m: '4', k: '1', insert: '0 4', check: '8 12' } },
    ],
    run({ m, k, insert, check }) {
      const bits = Array(m).fill(0);
      const stored = new Set(insert);
      const h1 = (x) => x % m;
      const h2 = (x) => 1 + (x % (m - 1));
      const pos = (x, i) => (h1(x) + i * h2(x)) % m;
      const frames = [];
      const snap = (line, note, hl) => frames.push({ line, note, rows: oneRow('bits', bits.slice(), hl, {}), vars: {} });
      snap(0, `${m} bits, all 0. Each key sets ${k} bit(s), at positions (h1 + i × h2) mod ${m}. Here h1 is the key mod ${m}, and h2 is 1 + (key mod ${m - 1}).`);
      for (const x of insert) {
        for (let i = 0; i < k; i++) {
          const p = pos(x, i);
          bits[p] = 1;
          snap(2, `${x}: h1 = ${h1(x)}, h2 = ${h2(x)}. Probe ${i} sets bit ${p} to 1.`, { [p]: 'write' });
        }
      }
      const maybe = [];
      if (check.length) snap(3, `Now check ${check.length} key(s). Every bit must be 1 for a "maybe".`);
      for (const x of check) {
        let ok = true;
        for (let i = 0; i < k && ok; i++) {
          const p = pos(x, i);
          if (bits[p] === 1) {
            snap(4, `${x}: bit ${p} is 1, so keep checking.`, { [p]: 'hit' });
          } else {
            ok = false;
            snap(4, `${x}: bit ${p} is 0, so ${x} was never inserted. The answer is no.`, { [p]: 'miss' });
          }
        }
        maybe.push(ok);
        if (ok) {
          const note = stored.has(x) ? `${x}: all ${k} bits are 1, so the answer is maybe. ${x} was inserted, so this is a true positive.` : `${x}: all ${k} bits are 1, so the answer is maybe. ${x} was never inserted, so this is a false positive.`;
          snap(5, note, null);
        }
      }
      snap(6, `Done. ${bits.filter((b) => b === 1).length} of ${m} bits are set. ${maybe.filter(Boolean).length} of ${check.length} check(s) answered maybe.`);
      return { frames, result: { bits: bits.slice(), maybe } };
    },
    gen(r) { return { m: 2 + Math.floor(r() * 12), k: 1 + Math.floor(r() * 4), insert: H.ints(r, Math.floor(r() * 7), 0, 40), check: H.ints(r, Math.floor(r() * 7), 0, 40) }; },
    tests: [
      { input: { m: 10, k: 2, insert: [3, 12], check: [3, 13, 7, 22] }, expect: { bits: [0, 0, 1, 1, 0, 0, 1, 1, 0, 0], maybe: [true, false, false, true] } },
      { input: { m: 5, k: 3, insert: [], check: [4] }, expect: { bits: [0, 0, 0, 0, 0], maybe: [false] } },
      { input: { m: 2, k: 1, insert: [1], check: [1, 2] }, expect: { bits: [0, 1], maybe: [true, false] } },
      { input: { m: 4, k: 2, insert: [], check: [] }, expect: { bits: [0, 0, 0, 0], maybe: [] } },
    ],
  });

  /* ---------- consistent hashing ring ---------- */
  A.add({
    id: 'consistent-hashing', name: 'Consistent hashing ring', domain: 'swe', skill: 'swe.design', view: 'graph', family: 'Distributed hashing',
    summary: 'Consistent hashing puts servers and keys on the same ring of positions. A key belongs to the first server at or after its position, going clockwise and wrapping past the end. When a server leaves, only the keys it owned move, each to the next server clockwise. Everything else stays put. With key mod number-of-servers instead, changing the server count would reshuffle most keys, which is why many caches and sharded stores use a ring.',
    complexity: [['Find the owner of a key', 'O(s) here, because the lab scans the sorted list; O(log s) with binary search (s servers)'], ['Keys moved when one server leaves', 'roughly 1/s of the keys'], ['Extra space', 'O(s)']],
    code: ['place each server at position (id mod ring)', 'for each key k: p = k mod ring', '  owner = first server at or after p, clockwise', '  if there is none: wrap around to the first server', 'remove every server in the remove list', '  recompute each owner; a key that changed owner has moved', 'done: report the owners and the number of moved keys'],
    inputs: [
      { key: 'ring', label: 'Ring size (positions)', type: 'int', default: '12', lo: 2, hi: 24 },
      { key: 'servers', label: 'Server ids', type: 'numbers', default: '2 6 10', max: 6, min: 0, lo: 0, hi: 99, int: true },
      { key: 'keys', label: 'Keys', type: 'numbers', default: '0 1 3 5 7 9 11 4', max: 10, min: 0, lo: 0, hi: 99, int: true },
      { key: 'remove', label: 'Servers to remove', type: 'numbers', default: '6', max: 3, min: 0, lo: 0, hi: 99, int: true },
    ],
    presets: [
      { label: 'Keys wrap around', values: { ring: '8', servers: '1 5', keys: '5 0 6', remove: '' } },
      { label: 'Two servers on one spot', values: { ring: '8', servers: '1 9', keys: '1 2', remove: '1' } },
    ],
    run({ ring: R, servers, keys, remove }) {
      const pos = (x) => x % R;
      let live = Array.from(new Set(servers)).map((id) => ({ id, p: pos(id) })).sort((a, b) => a.p - b.p || a.id - b.id);
      const ownerOf = (list, key) => {
        if (!list.length) return null;
        const p = pos(key);
        const hit = list.find((s) => s.p >= p);
        return (hit || list[0]).id;
      };
      const xy = (p, rad) => {
        const t = (2 * Math.PI * p) / R - Math.PI / 2;
        return [Math.round((0.5 + rad * Math.cos(t)) * 10000) / 10000, Math.round((0.5 + rad * Math.sin(t)) * 10000) / 10000];
      };
      const frame = (line, note, list, owners, nodeHl) => {
        const nodes = list.map((s) => { const [x, y] = xy(s.p, 0.42); return { id: 'S' + s.id, label: 'S' + s.id, x, y }; });
        keys.forEach((k, i) => { const [x, y] = xy(pos(k), 0.2); nodes.push({ id: 'k' + i, label: String(k), x, y }); });
        const edges = [];
        if (list.length >= 2) {
          list.forEach((s, j) => {
            if (list.length === 2 && j === 1) return;
            edges.push(['S' + s.id, 'S' + list[(j + 1) % list.length].id, 1]);
          });
        }
        const edgeHl = {};
        keys.forEach((k, i) => {
          const o = owners[i];
          if (o != null) { edges.push(['k' + i, 'S' + o, 1]); edgeHl[H.ek('k' + i, 'S' + o)] = 'path'; }
        });
        return { line, note, nodes, edges, weighted: false, nodeHl: nodeHl || {}, edgeHl };
      };
      const frames = [];
      const cur = keys.map(() => null);
      frames.push(frame(0, `Each server sits on a ring of ${R} positions at (id mod ${R}). Two servers on the same spot are ordered by id.`, live, cur.slice(), {}));
      keys.forEach((k, i) => {
        const p = pos(k), o = ownerOf(live, k);
        cur[i] = o;
        const wrap = live.length > 0 && !live.some((s) => s.p >= p);
        const text = o == null ? `There are no servers, so key ${k} has no owner.` : wrap ? `No server is at or after ${p}, so wrap around to the first server, S${o}.` : `The first server at or after ${p} is S${o}.`;
        frames.push(frame(wrap ? 3 : 2, `Key ${k} is at ${p} (${k} mod ${R}). ${text}`, live, cur.slice(), { ['k' + i]: 'active', ...(o != null ? { ['S' + o]: 'final' } : {}) }));
      });
      const gone = new Set(remove);
      const leaving = live.filter((s) => gone.has(s.id));
      if (leaving.length) {
        const hl = {};
        leaving.forEach((s) => { hl['S' + s.id] = 'removed'; });
        frames.push(frame(4, `Remove ${leaving.map((s) => 'S' + s.id).join(', ')} from the ring. Their keys must move clockwise.`, live, cur.slice(), hl));
      }
      live = live.filter((s) => !gone.has(s.id));
      const after = keys.map((k) => ownerOf(live, k));
      let moved = 0;
      keys.forEach((k, i) => {
        if (after[i] === cur[i]) return;
        moved++;
        const was = cur[i] == null ? 'nobody' : 'S' + cur[i], now = after[i] == null ? 'nobody' : 'S' + after[i];
        frames.push(frame(5, `Key ${k} moved from ${was} to ${now}.`, live, after.slice(), { ['k' + i]: 'active', ...(after[i] != null ? { ['S' + after[i]]: 'final' } : {}) }));
      });
      frames.push(frame(6, `Done. ${moved} of ${keys.length} key(s) moved. Every key that moved used to belong to a removed server; the others kept their owners.`, live, after.slice(), {}));
      return { frames, result: { owners: after.slice(), moved } };
    },
    gen(r) { return { ring: 2 + Math.floor(r() * 11), servers: H.ints(r, Math.floor(r() * 5), 0, 40), keys: H.ints(r, Math.floor(r() * 8), 0, 40), remove: H.ints(r, Math.floor(r() * 3), 0, 40) }; },
    tests: [
      { input: { ring: 12, servers: [2, 6, 10], keys: [0, 1, 3, 5, 7, 9, 11, 4], remove: [6] }, expect: { owners: [2, 2, 10, 10, 10, 10, 2, 10], moved: 3 } },
      { input: { ring: 12, servers: [], keys: [5], remove: [] }, expect: { owners: [null], moved: 0 } },
      { input: { ring: 8, servers: [1, 5], keys: [5, 0, 6], remove: [] }, expect: { owners: [5, 1, 1], moved: 0 } },
      { input: { ring: 8, servers: [1, 9], keys: [1, 2], remove: [1] }, expect: { owners: [9, 9], moved: 2 } },
    ],
  });

  /* ---------- count-min sketch ---------- */
  A.add({
    id: 'count-min-sketch', name: 'Count-min sketch', domain: 'dsa', skill: 'dsa.hashing', view: 'table', family: 'Probabilistic counting',
    summary: 'A count-min sketch counts how often each item appears, using a small grid of counters with depth rows and width columns. Each row has its own hash function. Adding an item adds 1 to one counter in every row. To estimate an item, read its counter in each row and take the smallest. Other items can only push counters up, so the smallest one is the least inflated. Estimates never fall below the true count, but collisions can make them too high.',
    complexity: [['Add or estimate', 'O(d) per item, d rows'], ['Space', 'O(w × d) counters, fixed in advance'], ['Error', 'never under-counts; over-counts when rows collide']],
    code: ['for each item x to add:', '  for each row i: j = h_i(x); counter[i][j] = counter[i][j] + 1', 'for each item x to query:', '  estimate = the smallest of counter[i][h_i(x)] over all rows i', 'done: report the table and the estimates'],
    inputs: [
      { key: 'width', label: 'Width w (columns)', type: 'int', default: '4', lo: 1, hi: 8 },
      { key: 'depth', label: 'Depth d (rows)', type: 'int', default: '2', lo: 1, hi: 4 },
      { key: 'add', label: 'Items to add', type: 'numbers', default: '5 5 9', max: 12, min: 0, lo: 0, hi: 99, int: true },
      { key: 'query', label: 'Items to estimate', type: 'numbers', default: '5 13 2', max: 6, min: 0, lo: 0, hi: 99, int: true },
    ],
    presets: [
      { label: 'Narrow table, collisions', values: { width: '1', depth: '2', add: '4 5 6', query: '9' } },
      { label: 'Wide table, exact counts', values: { width: '8', depth: '3', add: '1 2 2 3', query: '2 7' } },
    ],
    run({ width: W, depth: D, add, query }) {
      const T = Array.from({ length: D }, () => Array(W).fill(0));
      const col = (i, x) => ((2 * i + 1) * x + 3 * i) % W;
      const cols = Array.from({ length: W }, (_, j) => String(j));
      const rowLabels = Array.from({ length: D }, (_, i) => `row ${i}`);
      const frames = [];
      const view = (line, note, hl) => ({ line, note, cols, rowLabels, corner: 'row', rows: T.map((r) => r.slice()), hl: hl || {}, vars: {} });
      frames.push(view(-1, `An empty ${D} × ${W} grid of counters. Row i uses the hash (2i+1)·x + 3i, mod ${W}.`));
      for (const x of add) {
        const hl = {}, spots = [];
        for (let i = 0; i < D; i++) {
          const j = col(i, x);
          T[i][j] += 1;
          hl[`${i},${j}`] = 'write';
          spots.push(`row ${i} column ${j}`);
        }
        frames.push(view(1, `Add ${x} (each copy counts): +1 at ${spots.join(', ')}.`, hl));
      }
      const estimates = [];
      if (query.length) frames.push(view(2, `Now estimate ${query.length} item(s). Read each row and keep the smallest counter.`));
      for (const x of query) {
        const reads = [], hl = {};
        let best = Infinity, bestRow = 0;
        for (let i = 0; i < D; i++) {
          const j = col(i, x);
          reads.push(T[i][j]);
          hl[`${i},${j}`] = 'compare';
          if (T[i][j] < best) { best = T[i][j]; bestRow = i; }
        }
        hl[`${bestRow},${col(bestRow, x)}`] = 'final';
        estimates.push(best);
        frames.push(view(3, `Estimate for ${x}: the counters read ${reads.join(', ')}, so the smallest, ${best}, is the estimate. Other items can share these counters, so the estimate can be above the true count, but never below it.`, hl));
      }
      frames.push(view(4, `Done. ${add.length} item(s) added. ${estimates.length} estimate(s) reported.`));
      return { frames, result: { table: T.map((r) => r.slice()), estimates } };
    },
    gen(r) { return { width: 1 + Math.floor(r() * 6), depth: 1 + Math.floor(r() * 3), add: H.ints(r, Math.floor(r() * 9), 0, 40), query: H.ints(r, Math.floor(r() * 4), 0, 40) }; },
    tests: [
      { input: { width: 4, depth: 2, add: [5, 5, 9], query: [5, 13, 2] }, expect: { table: [[0, 3, 0, 0], [0, 0, 3, 0]], estimates: [3, 3, 0] } },
      { input: { width: 1, depth: 1, add: [7, 8, 8], query: [7] }, expect: { table: [[3]], estimates: [3] } },
      { input: { width: 3, depth: 2, add: [], query: [4] }, expect: { table: [[0, 0, 0], [0, 0, 0]], estimates: [0] } },
      { input: { width: 2, depth: 3, add: [0, 2], query: [] }, expect: { table: [[2, 0], [0, 2], [2, 0]], estimates: [] } },
    ],
  });
})();

/* Heap & Pointer Arena (island: prog). Pointers live in stack frames; blocks live on a 96-byte heap of
   twelve 8-byte cells. Allocate (first fit), copy, follow, link and free; return from functions; call
   virtual methods through vtables. Leaks, dangling pointers, double frees, NULL dereferences and
   fragmentation all happen for real, each with the reason it happened. Contract: docs/SIM_CONTRACT.md. */
(function (root) {
  'use strict';
  const ID = 'heap-arena', CELLS = 12;
  const KIND = { node: { n: 2 }, b16: { n: 2 }, b32: { n: 4 }, b64: { n: 8 }, Dog: { n: 2, obj: 1 }, Cat: { n: 2, obj: 1 }, Fish: { n: 2, obj: 1 } };
  /* One vtable per class; Fish does not override speak(), so its slot still lists Animal::speak. */
  const VT = { Dog: { at: 0x900, m: 'Dog::speak', say: 'Woof!' }, Cat: { at: 0x910, m: 'Cat::speak', say: 'Meow!' }, Fish: { at: 0x920, m: 'Animal::speak', say: '...' } };
  const GUESS = ['Dog::speak', 'Cat::speak', 'Fish::speak', 'Animal::speak'];
  const PET = { Dog: 'Pip', Cat: 'Mo', Fish: 'Fin' };
  const LEVELS = [
    { key: 'list', par: 18, title: 'Chain and unchain', goal: 'Build a list of three nodes from head, walk it once, then free every node without leaking any.' },
    { key: 'alias', par: 3, title: 'Two names, one block', goal: 'p and q share one buffer. Free it exactly once, give p a fresh buffer, and leave no dangling pointer behind.' },
    { key: 'frame', par: 4, title: 'Hand it back', goal: 'Call make(), build a node in it and return the node to p. Nothing make() allocated may leak when its frame pops.' },
    { key: 'frag', par: 7, title: 'Leave room', goal: 'Allocate k1, k2, t1 and t2, free the two temps, then fit big = malloc(64) while k1 and k2 stay alive.' },
    { key: 'poly', par: 7, title: 'Who answers speak()?', goal: 'Put a new animal in zoo[2], predict which method each zoo[i]->speak() runs, then delete every animal exactly once.' },
  ];
  const ALL = 'alloc copy null next link free read speak call';
  const SET = {
    sandbox: { sel: 'p', vars: [['p', 'void*', null], ['q', 'void*', null], ['r', 'void*', null]], ops: ALL, allocs: ['node', 'b32', 'b64', 'Dog', 'Cat', 'Fish'], fn: { name: 'helper', ret: 'void*', into: 'r', locals: [['a', 'void*'], ['b', 'void*']] }, tape: ['/* p, q, r = NULL */'],
      intro: 'Pick a pointer on the stack, then give it a block, copy it, follow it or free it. Threads show where each pointer points; a block no thread reaches is leaked.' },
    list: { sel: 'head', vars: [['head', 'Node*', null], ['n', 'Node*', null], ['tmp', 'Node*', null]], ops: 'alloc copy null next link free read', allocs: ['node'], tape: ['Node *head = NULL;', 'Node *n = NULL;', 'Node *tmp = NULL;'],
      intro: 'Pointers live on the stack, nodes on the heap. Tip: push to the front with n = new_node(), n->next = head, head = n.' },
    alias: { sel: 'p', pre: [['b32', 0]], vars: [['p', 'char*', 1], ['q', 'char*', 1]], ops: 'alloc copy null free read', allocs: ['b32'], tape: ['char *p = malloc(32);', 'char *q = p;  // alias'],
      intro: 'p and q hold the same address: two names for one block. Whatever you free through one is gone for both.' },
    frame: { sel: 'node', vars: [['p', 'Node*', null]], ops: 'call', fnOps: 'alloc null free', allocs: { node: ['node'], buf: ['b32'] }, fn: { name: 'make', ret: 'Node*', into: 'p', once: 1, locals: [['buf', 'char*', 'b32'], ['node', 'Node*']] }, tape: ['Node *p = NULL;'],
      intro: 'main() is running. Press call make(): a new frame lands on top of the stack, and its locals vanish when it returns.' },
    frag: { sel: 'k1', vars: [['k1', 'char*', null], ['k2', 'char*', null], ['t1', 'char*', null], ['t2', 'char*', null], ['big', 'char*', null]], ops: 'alloc null free', allocs: { k1: ['b16'], k2: ['b16'], t1: ['b32'], t2: ['b32'], big: ['b64'] }, tape: ['// all five start NULL', '// k1, k2: kept', '// t1, t2: temporary'],
      intro: 'malloc takes the first gap that fits (first fit), so the order you allocate in decides where each block lands. Blocks never move.' },
    poly: { sel: 'zoo[2]', pre: [['Fish', 0], ['Cat', 2]], vars: [['zoo[0]', 'Animal*', 2], ['zoo[1]', 'Animal*', 1], ['zoo[2]', 'Animal*', null], ['pet', 'Animal*', 2]], ops: 'alloc null free speak', allocs: ['Dog', 'Cat', 'Fish'], tape: ['Animal *zoo[3];', 'zoo[0] = new Cat;', 'zoo[1] = new Fish;', 'zoo[2] = NULL;', 'Animal *pet = zoo[0];'],
      intro: "Each object's first word is its vptr: the address of its class's vtable. Follow the threads, not the pointer's declared type, to predict speak()." },
  };

  /* ---------- small helpers (pure) ---------- */
  const clone = (s) => JSON.parse(JSON.stringify(s));
  const hex = (a) => '0x' + a.toString(16);
  const addr = (at) => hex(0x100 + at * 8);
  const isP = (v) => typeof v === 'number';
  const blk = (s, id) => s.blocks.find((b) => b.id === id) || null;
  const top = (s) => s.frames[s.frames.length - 1];
  const size = (b) => KIND[b.kind].n * 8;
  const live = (s) => s.blocks.filter((b) => b.live);
  const isLive = (s, v) => isP(v) && !!blk(s, v) && blk(s, v).live;
  const isDang = (s, v) => isP(v) && !!blk(s, v) && !blk(s, v).live;
  const desc = (b) => (b.kind === 'node' ? `node ${b.val}` : KIND[b.kind].obj ? `the ${b.kind} at ${addr(b.at)}` : `the ${size(b)} B block at ${addr(b.at)}`);
  const list = (a) => (a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1]);
  const compat = (a, b) => a === b || a === 'void*' || b === 'void*';
  const kindIs = (s, x, k) => isP(x.v) && !!blk(s, x.v) && (k === 'obj' ? !!KIND[blk(s, x.v).kind].obj : blk(s, x.v).kind === k);
  const nodeVar = (s, x) => x.t === 'Node*' || (x.t === 'void*' && kindIs(s, x, 'node'));
  const objVar = (s, x) => x.t === 'Animal*' || (x.t === 'void*' && kindIs(s, x, 'obj'));
  const used = (s) => { const u = Array(CELLS).fill(0); live(s).forEach((b) => { for (let i = 0; i < KIND[b.kind].n; i++) u[b.at + i] = b.id; }); return u; };
  const gaps = (s) => { const u = used(s), g = []; for (let i = 0; i < CELLS; i++) if (!u[i]) { if (g.length && g[g.length - 1].at + g[g.length - 1].n === i) g[g.length - 1].n++; else g.push({ at: i, n: 1 }); } return g; };
  const fit = (s, n) => { const g = gaps(s).find((x) => x.n >= n); return g ? g.at : -1; };
  const liveAt = (s, at) => live(s).find((b) => b.at === at) || null;
  /** Every block a valid pointer can reach: start from all stack variables, follow next fields of live nodes. */
  const reach = (s) => {
    const seen = {}, st = [];
    s.frames.forEach((f) => f.vars.forEach((x) => { if (isP(x.v)) st.push(x.v); }));
    while (st.length) { const id = st.pop(), b = blk(s, id); if (!b || !b.live || seen[id]) continue; seen[id] = 1; if (b.kind === 'node' && isP(b.next)) st.push(b.next); }
    return seen;
  };
  const holders = (s, id) => { const h = []; s.frames.forEach((f) => f.vars.forEach((x) => { if (x.v === id) h.push(x.name); })); live(s).forEach((b) => { if (b.kind === 'node' && b.next === id) h.push(`node ${b.val}'s next`); }); return h; };
  const mk = (s, kind, at) => {
    const b = { id: s.nextId++, at, kind, live: true, leaked: false };
    if (kind === 'node') { b.val = s.nextVal; s.nextVal += 10; b.next = null; }
    if (KIND[kind].obj) b.name = PET[kind];
    s.blocks.push(b); return b;
  };
  const allocsFor = (s, x) => { const A = SET[s.key].allocs; const k = Array.isArray(A) ? A : A[x.name] || []; return k.filter((kind) => x.t === 'void*' || (x.t === 'Node*' ? kind === 'node' : x.t === 'Animal*' ? !!KIND[kind].obj : kind[0] === 'b')); };
  const ops = (s) => { const C = SET[s.key]; return (s.frames.length > 1 ? C.fnOps || C.ops : C.ops).split(' '); };

  /** Every move with its availability: ok:false marks a move the level has not unlocked yet (the view greys it out). */
  const opts = (s) => {
    const C = SET[s.key], T = top(s), F = s.flags, out = [], has = (o) => ops(s).includes(o), ch = s.mode === 'challenge';
    T.vars.forEach((x) => {
      const v = x.name;
      if (has('alloc')) allocsFor(s, x).forEach((kind) => out.push({ type: 'alloc', v, kind, ok: s.key !== 'frag' || (!F['got_' + v] && (v !== 'big' || (!!F.free_t1 && !!F.free_t2))) }));
      if (has('null')) out.push({ type: 'set', v, src: 'NULL' });
      if (has('copy')) T.vars.forEach((y) => { if (y !== x && compat(x.t, y.t)) out.push({ type: 'set', v, src: y.name }); });
      if (has('next') && compat(x.t, 'Node*')) T.vars.forEach((y) => { if (nodeVar(s, y)) out.push({ type: 'set', v, src: y.name + '->next' }); });
      if (has('link') && nodeVar(s, x)) T.vars.filter((y) => y.t === 'Node*' || kindIs(s, y, 'node')).map((y) => y.name).concat(['NULL']).forEach((src) => out.push({ type: 'link', v, src }));
      if (has('free')) out.push({ type: 'free', v, ok: s.key !== 'frag' || !/^t/.test(v) || !!F.allFour });
      if (has('read')) out.push({ type: 'read', v });
      if (has('speak') && objVar(s, x)) { if (ch) GUESS.forEach((guess) => out.push({ type: 'speak', v, guess })); else out.push({ type: 'speak', v }); }
    });
    if (C.fn && s.frames.length === 1 && ops(s).includes('call') && !(C.fn.once && F.called)) out.push({ type: 'call' });
    if (s.frames.length > 1) { T.vars.filter((x) => compat(C.fn.ret, x.t)).forEach((x) => out.push({ type: 'ret', v: x.name })); out.push({ type: 'ret', v: 'NULL' }); }
    return out;
  };
  const FIELDS = ['v', 'kind', 'src', 'guess'];
  const norm = (a) => { const o = { type: a.type }; ['v', 'kind', 'src', 'guess'].forEach((k) => { if (a[k] != null) o[k] = a[k]; }); if (a.value != null && a.value !== '') { const k = a.type === 'alloc' ? 'kind' : a.type === 'speak' ? 'guess' : a.type === 'ret' ? 'v' : 'src'; if (o[k] == null) o[k] = a.value; } return o; };
  const same = (x, y) => x.type === y.type && FIELDS.every((k) => (x[k] ?? null) === (y[k] ?? null));

  /* ---------- engine ---------- */
  const engine = {
    id: ID, domain: 'prog', realtime: false, levels: LEVELS,
    create({ mode = 'sandbox', level = 0, seed = 7 } = {}) {
      const ch = mode === 'challenge', L = ch ? LEVELS[level] || LEVELS[0] : null, key = L ? L.key : 'sandbox', C = SET[key];
      const s = { mode: ch ? 'challenge' : 'sandbox', level: ch ? LEVELS.indexOf(L) : 0, seed, key, blocks: [], frames: [{ fn: 'main', vars: C.vars.map(([name, t, v]) => ({ name, t, v })) }], nextId: 1, nextVal: 10, moves: 0, strikes: 0, flags: {}, preds: {}, tape: C.tape.map((t) => ({ t, bad: false })), msg: C.intro, ev: [], hl: null, popped: null, fail: null };
      (C.pre || []).forEach(([kind, at]) => mk(s, kind, at));
      return s;
    },
    actions(s) { if (s.fail || engine.status(s).phase !== 'playing') return []; return opts(s).filter((a) => a.ok !== false).map((a) => { const o = { ...a }; delete o.ok; return o; }); },
    options: opts,
    apply(s, a0) {
      if (!a0 || !a0.type) return s;
      const a = norm(a0);
      if (!engine.actions(s).some((x) => same(x, a))) return s;
      const n = clone(s), ch = n.mode === 'challenge', T = top(n), fi = n.frames.length - 1, F = n.flags;
      n.ev = []; n.hl = null; n.popped = null; n.moves++;
      const X = (nm) => T.vars.find((x) => x.name === nm);
      const tape = (t, bad) => { n.tape.push({ t, bad: !!bad }); n.tape = n.tape.slice(-8); };
      const die = (short, long, hl) => { n.fail = short; n.msg = long; n.hl = hl || null; return n; };
      /** A deref through a pointer that is not live: NULL, garbage or dangling. */
      const badDeref = (nm, val, doing) => {
        if (val === null) return die(`NULL dereference: ${nm} is NULL`, `${nm} is NULL (address 0), so ${doing} touched memory no program owns: segmentation fault. Check a pointer for NULL before you follow it.`, { kind: 'crash', v: nm });
        if (val === 'junk') return die(`${nm} was never set: it held stack garbage`, `${nm} was declared but never assigned, so it held whatever bytes the last call left on the stack, and ${doing} jumped to a random address. Start pointers at NULL.`, { kind: 'crash', v: nm });
        const b = blk(n, val), y = used(n)[b.at] ? blk(n, used(n)[b.at]) : null;
        return die(`use after free through ${nm}`, y ? `${nm} still held ${addr(b.at)}, but that block was freed and the allocator reused the address for ${desc(y)}, so ${doing} through ${nm} quietly touched someone else's data: a use-after-free that does not even crash.` : `${nm} still held ${addr(b.at)}, but that block was freed. Freed memory belongs to the allocator again, so ${doing} reads garbage or crashes. Set a pointer to NULL right after freeing it.`, { kind: 'crash', v: nm, id: val });
      };
      /** Mark blocks no valid pointer reaches. In a challenge a new leak ends the run. */
      const leaks = (why) => {
        const r = reach(n), fresh = n.blocks.filter((b) => b.live && !r[b.id] && !b.leaked);
        fresh.forEach((b) => { b.leaked = true; });
        if (!fresh.length) return false;
        const what = list(fresh.map(desc)), bytes = fresh.reduce((t, b) => t + size(b), 0);
        const long = why(what, fresh) + ` ${bytes} B can never be freed now: a leak.`;
        if (ch && !n.fail) die(`leak: ${list(fresh.map((b) => (b.kind === 'node' ? 'node ' + b.val : `${addr(b.at)} (${size(b)} B)`)))} became unreachable`, long, { kind: 'leak', ids: fresh.map((b) => b.id) });
        else if (!n.fail) { n.msg = long; n.hl = { kind: 'leak', ids: fresh.map((b) => b.id) }; }
        return true;
      };
      const t = a.type;
      if (t === 'alloc') {
        const x = X(a.v), K = KIND[a.kind], at = fit(n, K.n), old = x.v;
        const code = a.kind === 'node' ? `${a.v} = new_node(${n.nextVal});` : K.obj ? `${a.v} = new ${a.kind};` : `${a.v} = malloc(${K.n * 8});`;
        if (n.key === 'frag') F['got_' + a.v] = 1;
        if (at < 0) {
          const g = gaps(n), free = g.reduce((s2, x2) => s2 + x2.n, 0) * 8, big = g.reduce((m, x2) => Math.max(m, x2.n), 0) * 8;
          x.v = null; tape(code + ' /* NULL */', true);
          n.hl = { kind: 'oom', need: K.n };
          n.msg = `malloc(${K.n * 8}) returned NULL: ${free} B are free in total, but the largest gap is ${big} B. Blocks never move in C, so free space split into small gaps is wasted: fragmentation.`;
          if (ch && n.key === 'frag') return die(`big did not fit: ${free} B free, but in gaps of ${big} B`, n.msg + ' Allocate blocks that die together next to each other, so their gaps merge.', n.hl);
          leaks((w) => `malloc failed and stored NULL in ${a.v}, which held the only pointer to ${w}.`);
          return n;
        }
        const reused = n.blocks.filter((b) => !b.live && b.at >= at && b.at < at + K.n).map((b) => holders(n, b.id)).flat().filter((h) => h !== a.v);
        const b = mk(n, a.kind, at);
        x.v = b.id; tape(code);
        n.hl = { kind: 'new', id: b.id };
        n.msg = `First fit: the allocator scanned from ${addr(0)} and took the first gap big enough, at ${addr(at)}. ${a.v} now holds that address.` + (a.kind === 'node' ? ' Its next starts as NULL.' : K.obj ? ` new ${a.kind} also wrote the ${a.kind} vtable's address into the object's first word, its vptr.` : '') + (reused.length ? ` Careful: ${list(reused)} still ${reused.length > 1 ? 'hold' : 'holds'} ${addr(at)} from a freed block, so ${reused.length > 1 ? 'they' : 'it'} now aim${reused.length > 1 ? '' : 's'} at this new one.` : '');
        if (n.key === 'frag' && ['k1', 'k2', 't1', 't2'].every((v) => isLive(n, X(v).v))) F.allFour = 1;
        if (!leaks((w) => `${a.v} held the only pointer to ${w}; assigning the new block overwrote it.`) && isP(b.id)) { n.ev.push('block_allocated'); if (K.obj) n.ev.push('object_instantiated'); }
        return n;
      }
      if (t === 'set') {
        const x = X(a.v), was = x.v;
        let val, code;
        if (a.src === 'NULL') { val = null; code = `${a.v} = NULL;`; }
        else if (a.src.endsWith('->next')) {
          const u = a.src.slice(0, -6), y = X(u);
          code = `${a.v} = ${a.src};`; tape(code, !isLive(n, y.v));
          if (!isLive(n, y.v)) return badDeref(u, y.v, `reading ${u}->next`);
          val = blk(n, y.v).next; n.hl = { kind: 'step', v: a.v, ids: [y.v].concat(isP(val) ? [val] : []) };
        } else { val = X(a.src).v; code = `${a.v} = ${a.src};`; }
        if (a.src === 'NULL' || !a.src.endsWith('->next')) tape(code);
        x.v = val;
        if (a.src === 'NULL') {
          if (isDang(n, was)) {
            const b = blk(n, was), other = b.freedVia && b.freedVia !== fi + ':' + a.v;
            n.ev.push('dangling_pointer_detected'); if (other) n.ev.push('double_free_blocked');
            n.msg = `${a.v} pointed at freed memory; now it is NULL. ` + (other ? `It was an alias: the block was freed through ${b.freedVia.split(':')[1]}, so a later free(${a.v}) would have been a double free. free(NULL) does nothing, so that danger is gone.` : `A later free(${a.v}) is now harmless, and an "if (${a.v})" check can tell it is empty.`);
          } else n.msg = was === 'junk' ? `${a.v} held stack garbage; now it is a clean NULL.` : isP(was) ? `${a.v} let go of ${desc(blk(n, was))}.` : `${a.v} was already NULL.`;
        } else if (a.src.endsWith('->next')) n.msg = `${a.v} = ${a.src} followed one arrow: ${a.v} now ${val === null ? 'is NULL, the end of the list' : isP(val) ? `points to ${desc(blk(n, val))}` + (isDang(n, val) ? ', which was freed: it dangles' : '') : 'holds garbage'}.`;
        else n.msg = val === null ? `${a.v} = ${a.src} copied NULL.` : val === 'junk' ? `${a.v} = ${a.src} copied stack garbage: ${a.src} was never set.` : isDang(n, val) ? `${a.v} = ${a.src} copied an address whose block was already freed: now two pointers dangle.` : `${a.v} and ${a.src} now hold the same address, ${addr(blk(n, val).at)}: two names for one block (aliases). Freeing through either frees it for both.`;
        if (isP(val) && !isDang(n, val)) n.hl = n.hl || { kind: 'point', v: a.v };
        leaks((w) => `${a.v} held the only pointer to ${w}, and ${code} overwrote it.`);
        return n;
      }
      if (t === 'link') {
        const x = X(a.v), val = a.src === 'NULL' ? null : X(a.src).v;
        tape(`${a.v}->next = ${a.src};`, !isLive(n, x.v));
        if (!isLive(n, x.v)) return badDeref(a.v, x.v, `writing ${a.v}->next`);
        const b = blk(n, x.v); b.next = val;
        n.hl = { kind: 'link', ids: [b.id].concat(isP(val) ? [val] : []) };
        n.msg = `node ${b.val}'s next now ${val === null ? 'is NULL: the list ends there' : isP(val) ? `points to ${desc(blk(n, val))}` + (val === b.id ? ': the node points to itself, a cycle' : isDang(n, val) ? ', a freed block: it dangles' : '') : 'holds garbage'}.`;
        leaks((w) => `node ${b.val}'s next was the only pointer to ${w}, and ${a.v}->next = ${a.src} overwrote it.`);
        return n;
      }
      if (t === 'free') {
        const x = X(a.v), val = x.v, del = x.t === 'Animal*' || kindIs(n, x, 'obj'), code = del ? `delete ${a.v};` : `free(${a.v});`;
        if (val === null) { tape(code); n.msg = `${code.slice(0, -1)} on NULL does nothing at all. That is why setting a pointer to NULL after freeing it makes a second free harmless.`; return n; }
        if (val === 'junk') { tape(code, true); return badDeref(a.v, val, 'freeing it'); }
        if (isDang(n, val)) {
          const b = blk(n, val), y = liveAt(n, b.at);
          tape(code, true);
          if (y) {
            const long = `${a.v} still held ${addr(b.at)}, and the allocator had already handed that address to a new block held by ${list(holders(n, y.id).filter((h) => h !== a.v)) || 'nobody'}. ${code.slice(0, -1)} released it out from under its owner: a stale pointer is as dangerous as a double free.`;
            if (ch) return die(`${a.v} was stale: it freed a reused block`, long + ` Set ${a.v} to NULL right after the first free.`, { kind: 'crash', v: a.v, id: y.id });
            y.live = false; y.freedVia = fi + ':' + a.v; n.msg = long; n.hl = { kind: 'free', id: y.id };
            leaks((w) => `It also held the only pointer to ${w}.`);
            return n;
          }
          const long = `${desc(b)} was already freed${b.freedVia ? ` through ${b.freedVia.split(':')[1]}` : ''}. Freeing it again corrupts the allocator's free list; real programs abort or get exploited. After a free, set every pointer to that block to NULL.`;
          if (ch) return die(`double free through ${a.v}`, long, { kind: 'crash', v: a.v, id: b.id });
          n.strikes++; n.msg = 'Blocked: ' + long; n.hl = { kind: 'crash', v: a.v, id: b.id };
          return n;
        }
        const b = blk(n, val), others = holders(n, val).filter((h) => h !== a.v);
        tape(code);
        b.live = false; b.freedVia = fi + ':' + a.v;
        n.hl = { kind: 'free', id: b.id, v: a.v };
        n.msg = `${code.slice(0, -1)} gave ${desc(b)} back to the allocator.` + (b.kind === 'Fish' || b.kind === 'Dog' || b.kind === 'Cat' ? ` (delete runs the destructor, then frees the memory.)` : '') + ` ${list([a.v].concat(others))} still ${others.length ? 'hold' : 'holds'} ${addr(b.at)}: ${others.length ? 'dangling pointers' : 'a dangling pointer'}. Do not use ${others.length ? 'them' : 'it'} again.`;
        if (n.key === 'frag' && /^k/.test(a.v) && ch) return die(`${a.v} was freed while the program still needed it`, `${a.v} holds data the program uses until the end. Free a block only when you are done with it; here only t1 and t2 are temporary.`, n.hl);
        if (n.key === 'frag') F['free_' + a.v] = 1;
        if (!leaks((w) => `${desc(b)} held the only pointer to ${w}. Once it was freed, its next field no longer counts. Save ${a.v}->next in another pointer before freeing.`)) n.ev.push('leak_prevented');
        return n;
      }
      if (t === 'read') {
        const x = X(a.v);
        if (!isLive(n, x.v)) { tape(kindIs(n, x, 'node') || x.t === 'Node*' ? `print_list(${a.v});` : `puts(${a.v});`, true); return badDeref(a.v, x.v, 'reading'); }
        const b = blk(n, x.v);
        if (b.kind !== 'node') { tape(KIND[b.kind].obj ? `puts(${a.v}->name);` : `puts(${a.v});`); n.hl = { kind: 'walk', v: a.v, ids: [b.id] }; n.msg = KIND[b.kind].obj ? `${a.v}->name is "${b.name}": ${a.v} points to a live object.` : `Read ${size(b)} B at ${addr(b.at)}: fine, ${a.v} points to a live block.`; return n; }
        tape(`print_list(${a.v});`);
        const ids = [b.id]; let cur = b.next, loop = false;
        while (cur !== null) {
          if (cur === 'junk') return badDeref(`node ${blk(n, ids[ids.length - 1]).val}'s next`, 'junk', 'the walk');
          if (!isLive(n, cur)) return badDeref(`node ${blk(n, ids[ids.length - 1]).val}'s next`, cur, 'the walk');
          if (ids.includes(cur)) { loop = true; break; }
          ids.push(cur); cur = blk(n, cur).next;
        }
        const vals = ids.map((id) => blk(n, id).val).join(' → ');
        n.hl = { kind: 'walk', v: a.v, ids };
        if (loop) { const long = `The walk ${vals} came back to a node it had already visited: the list loops, so a real "while (p)" walk would never reach NULL.`; if (ch) return die('the list loops back on itself', long, n.hl); n.msg = long; return n; }
        n.msg = `Walked ${ids.length} node${ids.length > 1 ? 's' : ''} by following next arrows: ${vals} → NULL.`;
        if (ids.length >= 2) n.ev.push('deref_chain_followed');
        if (n.key === 'list' && a.v === 'head' && ids.length >= 3) F.walk3 = 1;
        return n;
      }
      if (t === 'speak') {
        const x = X(a.v);
        tape(`${a.v}->speak();`, !isLive(n, x.v));
        if (!isLive(n, x.v)) return badDeref(a.v, x.v, 'calling speak()');
        const b = blk(n, x.v), vt = VT[b.kind];
        n.hl = { kind: 'speak', v: a.v, id: b.id, cls: b.kind };
        const path = `${a.v} → object at ${addr(b.at)} → vptr ${hex(vt.at)} → ${b.kind} vtable → slot speak → ${vt.m}`;
        const why = b.kind === 'Fish' ? ' Fish never overrides speak(), so its vtable slot still lists Animal::speak.' : ` The pointer's type (Animal*) did not decide; the object's vptr did.`;
        n.ev.push('dispatch_traced');
        if (a.guess && a.guess !== vt.m) {
          const long = `You predicted ${a.guess}, but the call went ${path}.${why}`;
          if (ch) return die(`${a.v}->speak() ran ${vt.m}, not ${a.guess}`, long, n.hl);
          n.msg = long; return n;
        }
        if (a.guess) { n.ev.push('vtable_lookup_predicted'); n.preds[a.v] = 1; }
        n.msg = (a.guess ? 'Right. ' : '') + `${path}: "${vt.say}"${why}`;
        return n;
      }
      if (t === 'call') {
        const fn = SET[n.key].fn;
        n.frames.push({ fn: fn.name, into: fn.into, vars: fn.locals.map(([name, ty]) => ({ name, t: ty, v: 'junk' })) });
        tape(`${fn.into} = ${fn.name}();`);
        F.called = 1; n.ev.push('stack_frame_pushed');
        const L = top(n), pre = fn.locals.filter((l) => l[2]);
        pre.forEach(([name, , kind]) => { const b = mk(n, kind, fit(n, KIND[kind].n)); L.vars.find((x) => x.name === name).v = b.id; tape(`  ${name} = malloc(${KIND[kind].n * 8});`); });
        n.msg = `Calling ${fn.name}() pushed a new frame on top of main's. Its locals start as leftover stack bytes (??), not NULL.` + (pre.length ? ` Its first line already ran: ${pre[0][0]} = malloc(${KIND[pre[0][2]].n * 8}), a scratch buffer.` : '') + ` main's ${fn.into} is out of reach until ${fn.name}() returns.`;
        n.hl = { kind: 'call' };
        return n;
      }
      if (t === 'ret') {
        const fr = n.frames.pop(), val = a.v === 'NULL' ? null : fr.vars.find((x) => x.name === a.v).v, dst = top(n).vars.find((x) => x.name === fr.into);
        tape(`  return ${a.v};`);
        dst.v = val;
        n.popped = { fn: fr.fn, vars: fr.vars.map((x) => x.name) };
        n.hl = { kind: 'ret', v: fr.into };
        n.msg = `${fr.fn}() returned: its frame popped and ${list(fr.vars.map((x) => x.name))} vanished. ${fr.into} now ${val === null ? 'is NULL' : val === 'junk' ? 'holds garbage' : `holds ${addr(blk(n, val).at)}, so ${desc(blk(n, val))} lives on`}.`;
        if (isDang(n, val)) { const long = `${fr.fn}() returned ${a.v} after its block was freed, so ${fr.into} dangles from the start. Free only what the caller will not use.`; if (ch) return die(`${fr.fn}() returned a dangling pointer`, long, { kind: 'crash', v: fr.into, id: val }); n.msg = long; }
        const leaked = leaks((w) => `${fr.fn}() returned, and its locals vanished with its frame, so nothing points to ${w} any more. Free it before returning, or return it.`);
        if (ch && !n.fail && n.key === 'frame' && !isLive(n, val)) return die(val === null ? `${fr.fn}() returned NULL: p got nothing` : `${fr.fn}() returned node before it was set`, val === null ? `p is NULL: the node was freed or never made. Build the node, free only the scratch buffer, then return node.` : `node was never assigned, so it held stack garbage, and now p does too. Assign node = new_node() before returning it.`, { kind: 'crash', v: 'p' });
        if (!leaked && isLive(n, val)) n.ev.push('leak_prevented');
        return n;
      }
      return s;
    },
    status(s) {
      if (s.fail) return { phase: 'lost', reason: s.fail };
      if (s.mode !== 'challenge') return { phase: 'playing' };
      const M = s.frames[0].vars, V = (nm) => (M.find((x) => x.name === nm) || {}).v, L = live(s), F = s.flags;
      const leaked = L.some((b) => b.leaked), dang = s.frames.some((f) => f.vars.some((x) => isDang(s, x.v)));
      let won = false;
      if (s.key === 'list') won = !!F.walk3 && !L.length;
      if (s.key === 'alias') won = !L.some((b) => b.id === 1) && isLive(s, V('p')) && !dang && !leaked;
      if (s.key === 'frame') won = s.frames.length === 1 && !!F.called && isLive(s, V('p')) && blk(s, V('p')).kind === 'node' && L.length === 1 && !leaked;
      if (s.key === 'frag') won = ['k1', 'k2', 'big'].every((v) => isLive(s, V(v))) && !leaked;
      if (s.key === 'poly') won = ['zoo[0]', 'zoo[1]', 'zoo[2]'].every((v) => s.preds[v]) && !L.length;
      if (!won) return { phase: 'playing' };
      const par = LEVELS[s.level].par;
      return { phase: 'won', score: Math.max(40, 100 - 4 * Math.max(0, s.moves - par) - 10 * s.strikes) };
    },
    invariants(s) {
      const e = [], ids = new Set();
      s.blocks.forEach((b) => { if (ids.has(b.id)) e.push('duplicate block id ' + b.id); ids.add(b.id); if (b.id >= s.nextId) e.push('block id ahead of the counter'); });
      const cell = Array(CELLS).fill(0);
      live(s).forEach((b) => { const k = KIND[b.kind]; if (!k) { e.push('unknown block kind'); return; } if (b.at < 0 || b.at + k.n > CELLS) e.push(`block ${b.id} outside the heap`); for (let i = 0; i < k.n; i++) { if (cell[b.at + i]) e.push(`blocks ${cell[b.at + i]} and ${b.id} overlap`); cell[b.at + i] = b.id; } });
      const ok = (v) => v === null || v === 'junk' || (isP(v) && ids.has(v));
      s.frames.forEach((f) => f.vars.forEach((x) => { if (!ok(x.v)) e.push(`${x.name} holds an unknown value`); }));
      live(s).forEach((b) => { if (b.kind === 'node' && !ok(b.next)) e.push(`node ${b.val} has a broken next`); });
      const r = reach(s);
      live(s).forEach((b) => { if (!!b.leaked === !!r[b.id]) e.push(`block ${b.id} leak flag is ${b.leaked ? 'set but it is reachable' : 'missing'}`); });
      s.blocks.forEach((b) => { if (!b.live && b.leaked) e.push('a freed block is marked leaked'); });
      if (!s.frames.length || s.frames[0].fn !== 'main' || s.frames.length > 2) e.push('bad stack frames');
      return e;
    },
    telemetry(prev, next) { return next === prev ? [] : (next.ev || []).slice(); },
    demo: {
      win: { opts: { mode: 'challenge', level: 0 }, actions: [
        { type: 'alloc', v: 'head', kind: 'node' }, { type: 'alloc', v: 'n', kind: 'node' }, { type: 'link', v: 'n', src: 'head' }, { type: 'set', v: 'head', src: 'n' },
        { type: 'alloc', v: 'n', kind: 'node' }, { type: 'link', v: 'n', src: 'head' }, { type: 'set', v: 'head', src: 'n' }, { type: 'read', v: 'head' },
        { type: 'set', v: 'tmp', src: 'head->next' }, { type: 'free', v: 'head' }, { type: 'set', v: 'head', src: 'tmp' },
        { type: 'set', v: 'tmp', src: 'head->next' }, { type: 'free', v: 'head' }, { type: 'set', v: 'head', src: 'tmp' }, { type: 'free', v: 'head' }] },
      loss: { opts: { mode: 'challenge', level: 1 }, actions: [{ type: 'free', v: 'p' }, { type: 'alloc', v: 'p', kind: 'b32' }, { type: 'read', v: 'q' }] },
    },
  };
  /* After each action the engine also prunes freed blocks nobody points to any more. */
  const apply0 = engine.apply;
  engine.apply = (s, a) => { const n = apply0(s, a); if (n === s) return s; if (/^(the |node \d)/.test(n.msg || '')) n.msg = n.msg[0].toUpperCase() + n.msg.slice(1); const ref = {}; n.frames.forEach((f) => f.vars.forEach((x) => { if (isP(x.v)) ref[x.v] = 1; })); live(n).forEach((b) => { if (b.kind === 'node' && isP(b.next)) ref[b.next] = 1; }); n.blocks = n.blocks.filter((b) => b.live || ref[b.id]); return n; };
  if (typeof module !== 'undefined' && module.exports) { module.exports = engine; return; }
  /* ---------- view: stack frames are paper cards (newest on top), the heap is an isometric strip of
     twelve 8-byte cells with an address ruler. Threads are pointers; arcs over the strip are next fields. ---------- */
  const NX = root.NX;
  const D = 1.3, Z0 = 0.16, BH = 0.55, TZ = Z0 + BH, VH = 176;
  const HUE = { node: '#3a9e98', buf: '#5a7ec8', obj: '#8e6cc2', leak: '#9b8f84' };
  const f1 = (v) => Math.round(v * 10) / 10;
  const pts = (a) => a.map((p) => f1(p[0]) + ',' + f1(p[1])).join(' ');
  const attr = (o) => NX.esc(JSON.stringify(o));
  const hueOf = (b) => (b.leaked ? HUE.leak : b.kind === 'node' ? HUE.node : KIND[b.kind].obj ? HUE.obj : HUE.buf);
  const valText = (s, v) => (v === null ? 'NULL' : v === 'junk' ? '??' : addr(blk(s, v).at));
  const valFill = (s, v) => (v === null ? 'var(--mute)' : v === 'junk' || isDang(s, v) ? 'var(--red)' : 'var(--ink)');
  /** A thread with an arrowhead at q: quadratic (one control point) or cubic (two). */
  const thread = (p, c1, c2, q, o = {}) => {
    const col = o.color || 'var(--thread)', hl = o.head || 10, from = c2 || c1;
    const ang = Math.atan2(q[1] - from[1], q[0] - from[0]), e = [q[0] - hl * 0.7 * Math.cos(ang), q[1] - hl * 0.7 * Math.sin(ang)];
    const d = `M${f1(p[0])},${f1(p[1])} ${c2 ? 'C' + pts([c1, c2]) : 'Q' + pts([c1])} ${pts([e])}`;
    const head = [q, [q[0] - hl * Math.cos(ang - 0.42), q[1] - hl * Math.sin(ang - 0.42)], [q[0] - hl * Math.cos(ang + 0.42), q[1] - hl * Math.sin(ang + 0.42)]];
    return `<g${o.op != null ? ` opacity="${o.op}"` : ''}><path d="${d}" fill="none" stroke="${col}" stroke-width="${o.width || 2.2}" stroke-linecap="round"${o.dash ? ` stroke-dasharray="${o.dash}"` : ''}/><polygon points="${pts(head)}" fill="${col}"/></g>`;
  };
  const knot = (p, col) => `<circle cx="${f1(p[0])}" cy="${f1(p[1])}" r="4.5" fill="${col}" stroke="var(--sheet)" stroke-width="1.5"/>`;
  /* What each level was really about, said once the level is cleared. */
  const WIN = {
    list: 'Every node went back and nothing leaked. The trick: save head->next before free(head), because a freed node\'s next no longer counts.',
    alias: 'One free, and no name left aiming at freed memory: q was an alias, so it had to let go too.',
    frame: 'make()\'s frame popped and took buf and node with it, but the node survived because its address was returned. The scratch buffer was freed first.',
    frag: 'k1 and k2 sat side by side, and so did t1 and t2, so freeing the temps left one 64 B gap. Group blocks that die together.',
    poly: 'Every call went object → vptr → vtable → method. The pointer\'s declared type (Animal*) never chose; Fish fell back to Animal::speak because it has no override.',
  };
  const KLAB = { node: 'new_node()', b16: 'malloc(16)', b32: 'malloc(32)', b64: 'malloc(64)', Dog: 'new Dog', Cat: 'new Cat', Fish: 'new Fish' };

  const render = (ctx, s) => {
    const w = ctx.w, nar = ctx.narrow, col = ctx.color, pad = nar ? 12 : 18, T = top(s), fi = s.frames.length - 1, hl = s.hl || {};
    const sel = (T.vars.find((x) => x.name === ctx.ui.sel) || T.vars.find((x) => x.name === SET[s.key].sel) || T.vars[0]).name;
    const showVT = s.key === 'poly' || s.key === 'sandbox';
    const anchors = {};
    /* --- left column: call stack cards --- */
    const stack = (x, y0, W, cols) => {
      let y = y0, o = '';
      if (s.popped) {
        o += `<rect x="${x}" y="${y}" width="${W}" height="46" rx="8" fill="none" stroke="var(--mute)" stroke-width="2" stroke-dasharray="6 5"/>`;
        o += NX.label(x + 14, y + 20, `${s.popped.fn}() returned`, { anchor: 'start', size: 14, weight: 800, halo: false, fill: 'var(--mute)' });
        o += NX.label(x + 14, y + 38, `popped: ${s.popped.vars.join(', ')} gone`, { anchor: 'start', size: 13, halo: false, fill: 'var(--mute)' });
        y += 58;
      }
      for (let k = fi; k >= 0; k--) {
        const f = s.frames[k], isTop = k === fi, rows = Math.ceil(f.vars.length / cols), cw = (W - 20 - (cols - 1) * 10) / cols, H = 40 + rows * 46;
        o += NX.sheet(x, y, W, H, { fill: isTop ? 'var(--sheet)' : 'var(--tint)', stroke: isTop && fi ? col : 'var(--line)', sw: isTop && fi ? 3 : 2 });
        o += NX.label(x + 14, y + 26, `${f.fn}()`, { anchor: 'start', size: 16, font: 'd', weight: 600, halo: false });
        o += NX.label(x + W - 14, y + 26, isTop ? 'running' : 'waiting', { anchor: 'end', size: 13, halo: false, fill: isTop ? col : 'var(--mute)', weight: 800 });
        f.vars.forEach((v, i) => {
          const cx = x + 10 + (i % cols) * (cw + 10), cy = y + 36 + Math.floor(i / cols) * 46, on = isTop && v.name === sel;
          let chip = NX.sheet(cx, cy, cw, 38, { fill: isTop ? 'var(--sheet)' : 'var(--tint)', stroke: on ? col : 'var(--line)', sw: on ? 3 : 1.5, r: 6, shadow: false });
          const typed = !nar && cw >= 210, tw = typed ? v.t.length * 7.9 + 7 : 0;
          if (typed) chip += NX.label(cx + 12, cy + 24, v.t, { anchor: 'start', size: 13, font: 'm', weight: 600, fill: 'var(--mute)', halo: false });
          chip += NX.label(cx + 12 + tw, cy + 25, v.name, { anchor: 'start', size: 15, weight: 800, halo: false });
          chip += NX.label(cx + cw - (nar ? 12 : 20), cy + 25, valText(s, v.v), { anchor: 'end', size: 14, font: 'm', fill: valFill(s, v.v), halo: false });
          o += isTop ? `<g data-ui='${attr({ sel: v.name })}' aria-label="Select pointer ${NX.esc(v.name)}">${chip}</g>` : chip;
          anchors[k + ':' + v.name] = nar ? [cx + cw / 2, cy + 38] : [cx + cw, cy + 19];
        });
        y += H + 14;
      }
      return { o, y };
    };
    const tape = (x, y, W, N) => {
      const H = 34 + N * 19, maxc = Math.floor((W - 24) / 7.9), lines = s.tape.slice(-N);
      let o = NX.sheet(x, y, W, H, { fill: 'var(--sheet)', stroke: 'var(--line)', sw: 1.5 }) + NX.label(x + 12, y + 23, 'Program so far', { anchor: 'start', size: 14, weight: 800, halo: false });
      lines.forEach((ln, i) => { const t = ln.t.length > maxc ? ln.t.slice(0, maxc - 1) + '…' : ln.t; o += NX.label(x + 12, y + 44 + i * 19, t, { anchor: 'start', size: 13, font: 'm', halo: false, fill: ln.bad ? 'var(--red)' : i === lines.length - 1 ? 'var(--ink)' : 'var(--mute)', weight: i === lines.length - 1 ? 800 : 600 }); });
      return { o, H };
    };
    const vtables = (x, y, W) => {
      let o = NX.sheet(x, y, W, VH, { fill: 'var(--sheet)', stroke: 'var(--line)', sw: 1.5 }) + NX.label(x + 12, y + 23, 'vtables (read-only)', { anchor: 'start', size: 14, weight: 800, halo: false });
      const A = {};
      ['Dog', 'Cat', 'Fish'].forEach((c, i) => {
        const ry = y + 34 + i * 46, on = hl.kind === 'speak' && hl.cls === c;
        o += NX.sheet(x + 8, ry, W - 16, 40, { fill: 'var(--tint)', stroke: on ? col : 'none', sw: 3, shadow: false, r: 5 });
        o += NX.label(x + 18, ry + 17, `${c} vtable · ${hex(VT[c].at)}`, { anchor: 'start', size: 13, weight: 800, halo: false });
        o += NX.label(x + 18, ry + 34, `speak → ${VT[c].m}`, { anchor: 'start', size: 13, font: 'm', halo: false, weight: on ? 800 : 600 });
        A[c] = nar ? [x + W - 20, ry + 20] : [x + 8, ry + 20];
      });
      return { o, A };
    };

    /* --- layout --- */
    let S, ox, oy, h, left = '', right = '', VA = {};
    if (!nar) {
      const SW = w >= 1000 ? 250 : 236, x0 = pad + SW + 30;
      S = Math.min(50, (w - x0 - pad) / (12 + D)); ox = x0 + D * S; oy = pad + (TZ + 1.05) * S + 18;
      if (showVT) { const VW = Math.round(Math.max(220, Math.min(270, w * 0.25))), VX = w - pad - VW; oy = Math.max(oy, 62 + VH + 14 + (TZ + 1.05) * S - (VX - ox) / 2); const v = vtables(VX, 62, VW); right = v.o; VA = v.A; }
      const tp = tape(pad, pad, SW, 6), st = stack(pad, Math.max(pad + tp.H + 20, oy + D * S / 2 + 16), SW, 1);
      left = tp.o + st.o;
      h = Math.ceil(Math.max(st.y, oy + (12 + D) * S / 2 + 52) + pad);
    } else {
      const st = stack(pad, pad, w - 2 * pad, 2);
      left = st.o;
      S = Math.min(34, (w - 2 * pad - 24) / (12 + D)); ox = pad + 24 + D * S; oy = st.y + 10 + (TZ + 1.05) * S;
      let y = oy + (12 + D) * S / 2 + 52;
      if (showVT) { const v = vtables(pad, y, w - 2 * pad); right = v.o; VA = v.A; y += VH + 16; }
      const tp = tape(pad, y, w - 2 * pad, 4); right += tp.o;
      h = Math.ceil(y + tp.H + pad);
    }
    const I = NX.iso(ox, oy, S), P = I.P;

    /* --- heap floor, ruler, freed ghosts, gaps --- */
    const poly = (a, fill, op) => `<polygon points="${pts(a)}" fill="${fill}"${op ? ` opacity="${op}"` : ''}/>`;
    let floor = poly([P(0, D, 0), P(12, D, 0), P(12, D, Z0), P(0, D, Z0)], 'var(--kraft-d)') + poly([P(12, 0, 0), P(12, D, 0), P(12, D, Z0), P(12, 0, Z0)], 'var(--kraft-d)', 0.75) + poly([P(0, 0, Z0), P(12, 0, Z0), P(12, D, Z0), P(0, D, Z0)], 'var(--kraft)');
    for (let i = 1; i < CELLS; i++) floor += I.link([i, 0, Z0], [i, D, Z0], { color: 'var(--kraft-d)', width: i % 2 ? 1 : 2.2 });
    for (let i = 0; i < CELLS; i += 2) { const p = P(i, D, 0); floor += `<line x1="${f1(p[0])}" y1="${f1(p[1])}" x2="${f1(p[0])}" y2="${f1(p[1] + 7)}" stroke="var(--mute)" stroke-width="1.5"/>` + NX.label(p[0], p[1] + 22, addr(i), { size: 13, font: 'm', fill: 'var(--mute)', weight: 600 }); }
    { const p = P(12, D, 0); floor += NX.label(p[0] + 4, p[1] + 26, 'heap · 96 B', { anchor: 'end', size: 14, weight: 800, fill: 'var(--mute)' }); }
    const cover = used(s), placed = {};
    let tags = '';
    s.blocks.filter((b) => !b.live).forEach((b) => {
      const n = KIND[b.kind].n;
      floor += I.tile(b.at + 0.06, 0.08, n - 0.12, D - 0.16, 'none', { z: Z0, stroke: 'var(--red)', sw: 2, dash: '5 4' });
      let free = true; for (let i = 0; i < n; i++) if (cover[b.at + i]) free = false;
      if (free && hl.kind !== 'oom' && !placed[b.at]) { placed[b.at] = 1; const c = P(b.at + n / 2, D / 2, Z0); tags += NX.label(c[0], c[1] + 5, 'freed', { size: 13, fill: 'var(--red)', weight: 800 }); }
    });
    if (hl.kind === 'oom') gaps(s).forEach((gp) => { floor += I.tile(gp.at + 0.08, 0.1, gp.n - 0.16, D - 0.2, 'none', { z: Z0, stroke: col, sw: 2.5, dash: '7 5' }); const c = P(gp.at + gp.n / 2, D / 2, Z0); tags += NX.label(c[0], c[1] + 5, `${gp.n * 8} B gap`, { size: 13, weight: 800 }); });

    /* --- blocks --- */
    const ids = hl.ids || (hl.id ? [hl.id] : []);
    const hot = (b) => (hl.kind === 'leak' && ids.includes(b.id) ? 'var(--red)' : ['new', 'walk', 'link', 'step', 'speak'].includes(hl.kind) && ids.includes(b.id) ? col : null);
    let blocks = '', labels = '', arcs = '';
    live(s).sort((a, b) => a.at - b.at).forEach((b) => {
      const n = KIND[b.kind].n, hue = hueOf(b), ink = NX.onCol(NX.shade(hue, 0.12)), lb = (x, y, t, o) => NX.label(x, y, t, { halo: false, weight: 800, fill: ink, ...o });
      blocks += I.block(b.at + 0.05, 0.05, Z0, n - 0.1, D - 0.1, BH, hue, { highlight: hot(b) });
      if (b.kind === 'node' || KIND[b.kind].obj) blocks += I.link([b.at + 1, 0, TZ], [b.at + 1, D, TZ], { color: '#fff', width: 1.5, op: 0.75 });
      const c0 = P(b.at + 0.5, D / 2, TZ), c1 = P(b.at + 1.5, D / 2, TZ), cm = P(b.at + n / 2, D / 2, TZ);
      if (b.kind === 'node') {
        labels += lb(c0[0], c0[1] + 5, String(b.val), { size: 15 });
        if (!isP(b.next)) labels += lb(c1[0], c1[1] + 5, b.next === null ? 'NULL' : '??', { size: 13, font: 'm', fill: b.next === null ? ink : 'var(--red)' });
      } else if (KIND[b.kind].obj) {
        labels += nar ? lb(cm[0], cm[1] + 5, hex(VT[b.kind].at), { size: 13, font: 'm' }) : lb(c0[0], c0[1] + 5, hex(VT[b.kind].at), { size: 13, font: 'm' }) + lb(c1[0], c1[1] + 5, b.name, { size: 14 });
      } else labels += lb(cm[0], cm[1] + 5, `${size(b)} B`, { size: 15 });
      if (b.leaked) tags += NX.label(cm[0], cm[1] - BH * S - 6, 'leaked', { size: 14, fill: 'var(--red)', weight: 800 });
    });
    /* next fields: arcs over the strip */
    const tgt = (id, x, y) => { const b = blk(s, id); return P(b.at + x, y, b.live || cover[b.at] ? TZ : Z0); };
    const walkPair = (a, b) => hl.kind === 'walk' && ids.indexOf(b) === ids.indexOf(a) + 1 && ids.indexOf(a) >= 0;
    live(s).filter((b) => b.kind === 'node' && isP(b.next)).forEach((b) => {
      const p = P(b.at + 1.5, D * 0.4, TZ), q = tgt(b.next, 0.24, 0.2), dang = !blk(s, b.next).live;
      const on = walkPair(b.id, b.next) || (['link', 'step'].includes(hl.kind) && ids[0] === b.id);
      const lift = 0.5 * S + 0.16 * Math.abs(q[0] - p[0]);
      arcs += knot(p, on ? col : 'var(--thread)') + thread(p, [(p[0] + q[0]) / 2, Math.min(p[1], q[1]) - lift], null, q, { color: dang ? 'var(--red)' : on ? col : 'var(--thread)', width: on ? 3.5 : 2.2, dash: dang ? '6 5' : '', op: b.leaked ? 0.55 : null });
    });
    /* vptrs: object -> its class's vtable row */
    live(s).filter((b) => KIND[b.kind].obj).forEach((b) => {
      const on = hl.kind === 'speak' && hl.id === b.id, a = VA[b.kind];
      if (!a || (nar && !on)) return;
      const p = P(b.at + 0.5, 0.25, TZ);
      arcs += knot(p, on ? col : 'var(--thread)') + (nar ? thread(p, [p[0], p[1] + 2.2 * S], [a[0], a[1] - 34 - VH], a, { color: col, width: 3.5 }) : thread(p, [p[0], p[1] - 0.8 * S], [a[0] - 60, a[1]], a, { color: on ? col : 'var(--thread)', width: on ? 3.5 : 1.8, op: on ? null : 0.7 }));
    });

    /* --- threads: stack variables -> heap --- */
    let threads = '', knots = '', marks = '';
    const per = {}, refs = {};
    s.frames.forEach((f) => f.vars.forEach((v) => { if (isP(v.v)) refs[v.v] = (refs[v.v] || 0) + 1; }));
    s.frames.forEach((f, k) => f.vars.forEach((v) => {
      const a = anchors[k + ':' + v.name];
      if (!a) return;
      const isHot = k === fi && hl.v === v.name && ['walk', 'speak', 'point', 'step', 'ret', 'free'].includes(hl.kind), on = k === fi && v.name === sel;
      if (!isP(v.v)) { knots += knot(a, 'var(--line)'); return; }
      const b = blk(s, v.v), j = (per[b.id] = (per[b.id] ?? -1) + 1), cnt = refs[b.id], dx = 1 + (j - (cnt - 1) / 2) * (nar ? 0.5 : 0.36);
      const dang = !b.live, z = b.live || cover[b.at] ? (nar ? TZ : Z0 + BH * 0.5) : Z0;
      const q = nar ? P(b.at + dx, 0.05, z) : P(b.at + dx, D - 0.05, z);
      const Y = Math.max(a[1] + 0.6 * S, q[1] + 1.35 * S), c1 = nar ? [a[0], a[1] + 34] : [a[0] + 0.7 * S, Y], c2 = nar ? [q[0], q[1] - 46] : [q[0], Y];
      const colr = dang ? 'var(--red)' : isHot || on ? col : 'var(--thread)';
      threads += thread(a, c1, c2, q, { color: colr, width: isHot ? 4 : on ? 3 : 2.2, dash: dang ? '6 5' : '' });
      knots += knot(a, colr);
      if (hl.kind === 'crash' && hl.v === v.name && k === fi && hl.id) marks += NX.crack(q[0], q[1] - 4, 0.75);
    }));
    if (hl.kind === 'crash' && !(hl.id && T.vars.some((x) => x.name === hl.v && isP(x.v)))) { const a = anchors[fi + ':' + hl.v]; if (a) marks += NX.crack(nar ? a[0] : a[0] - 70, nar ? a[1] - 19 : a[1], 0.75); }
    if (hl.kind === 'speak' && isLive(s, hl.id)) {
      const b = blk(s, hl.id), c = P(b.at + 1, D / 2, TZ), t = `${VT[b.kind].m}: "${VT[b.kind].say}"`, bw = t.length * 8.2 + 26, bx = Math.max(nar ? 4 : pad + (w >= 1000 ? 250 : 236) + 12, Math.min(w - bw - 4, c[0] - bw / 2)), by = c[1] - BH * S - 46;
      marks += NX.sheet(bx, by, bw, 30, { fill: 'var(--sheet)', stroke: col, sw: 2, r: 14 }) + NX.label(bx + bw / 2, by + 21, t, { size: 15, weight: 800, halo: false });
    }
    const svg = (nar ? floor + blocks + arcs + threads + left + knots : left + right + floor + blocks + arcs + threads + knots) + labels + tags + (nar ? right : '') + marks;

    /* --- controls --- */
    const O = engine.options(s), legal = engine.actions(s), ok = (a) => !ctx.ended && legal.some((x) => same(x, a)), ended = !!ctx.ended;
    const load = (a) => { const o = {}; ['v', 'kind', 'src', 'guess'].forEach((k) => { if (a[k] != null) o[k] = a[k]; }); return o; };
    const btn = (a, label) => `<button type="button" data-a="${a.type}" data-p='${attr(load(a))}'${ok(a) ? '' : ' disabled'}>${NX.esc(label)}</button>`;
    const pick = (type, ph, items) => `<select data-a="${type}" data-p='${attr({ v: sel })}' aria-label="${NX.esc(ph)}"${ended || !items.some((i) => ok(i.a)) ? ' disabled' : ''}><option value="">${NX.esc(ph)}</option>${items.map((i) => `<option value="${NX.esc(i.val)}"${ok(i.a) ? '' : ' disabled'}>${NX.esc(i.label)}</option>`).join('')}</select>`;
    const mine = (type) => O.filter((a) => a.type === type && a.v === sel);
    const sv = T.vars.find((x) => x.name === sel), isObj = sv.t === 'Animal*' || kindIs(s, sv, 'obj');
    let c = `<h4>Pointers in ${NX.esc(T.fn)}()</h4>` + T.vars.map((x) => `<button type="button" data-ui='${attr({ sel: x.name })}' aria-pressed="${x.name === sel}">${NX.esc(x.name)}</button>`).join('');
    const al = mine('alloc'), st = mine('set'), lk = mine('link'), sp = mine('speak');
    if (O.some((a) => a.v === sel && a.type !== 'ret')) c += `<h4>With ${NX.esc(sel)}</h4>`;
    if (al.length === 1) c += btn(al[0], `${sel} = ${KLAB[al[0].kind]}`);
    else if (al.length) c += pick('alloc', `${sel} = new …`, al.map((a) => ({ a, val: a.kind, label: a.kind === 'node' ? `new_node(${s.nextVal})` : KLAB[a.kind] })));
    if (st.length === 1) c += btn(st[0], `${sel} = NULL`);
    else if (st.length) c += pick('set', `${sel} = …`, st.map((a) => ({ a, val: a.src, label: a.src })));
    if (lk.length) c += pick('link', `${sel}->next = …`, lk.map((a) => ({ a, val: a.src, label: a.src })));
    mine('free').forEach((a) => { c += btn(a, isObj ? `delete ${sel}` : `free(${sel})`); });
    mine('read').forEach((a) => { c += btn(a, nodeVar(s, sv) ? `walk the list from ${sel}` : isObj ? `read ${sel}->name` : `read *${sel}`); });
    if (sp.length && sp[0].guess) c += pick('speak', `predict ${sel}->speak()`, sp.map((a) => ({ a, val: a.guess, label: `runs ${a.guess}` })));
    else sp.forEach((a) => { c += btn(a, `${sel}->speak()`); });
    const calls = O.filter((a) => a.type === 'call' || a.type === 'ret');
    if (SET[s.key].fn) { const fn = SET[s.key].fn; c += `<h4>Function call</h4>` + (fi ? '' : btn({ type: 'call' }, `call ${fn.into} = ${fn.name}()`)) + calls.filter((a) => a.type === 'ret').map((a) => btn(a, `return ${a.v}`)).join(''); }
    if (s.key === 'frag' && s.mode === 'challenge' && !ended) c += `<p style="width:100%;margin:4px 0 0;color:var(--mute);font-size:14px">${!s.flags.allFour ? 'The program needs all four blocks at once: t1 and t2 can be freed only after k1, k2, t1 and t2 are allocated.' : 'big can be allocated once t1 and t2 are freed.'}</p>`;

    const L = live(s), dang = s.frames.reduce((t, f) => t + f.vars.filter((x) => isDang(s, x.v)).length, 0) + L.filter((b) => b.kind === 'node' && isDang(s, b.next)).length;
    const stats = [
      { label: 'in use of 96 B', value: `${L.reduce((t, b) => t + size(b), 0)} B` },
      { label: 'leaked', value: `${L.filter((b) => b.leaked).reduce((t, b) => t + size(b), 0)} B` },
      { label: 'largest free gap', value: `${gaps(s).reduce((m, x) => Math.max(m, x.n), 0) * 8} B` },
      s.key === 'poly' ? { label: 'speak() predicted', value: `${['zoo[0]', 'zoo[1]', 'zoo[2]'].filter((v) => s.preds[v]).length} / 3` } : { label: 'dangling pointers', value: dang },
    ];
    const won = engine.status(s).phase === 'won';
    const say = won ? WIN[s.key] + (dang ? ` (${dang === 1 ? 'One pointer still dangles' : dang + ' pointers still dangle'}; real code sets them to NULL.)` : '') : s.msg;
    return { svg, h, controls: c, say, stats };
  };

  NX.registerSim({
    id: ID, title: 'Heap & Pointer Arena', engine,
    howto: {
      tap: 'Tap a pointer name (p, q, r …) under "Pointers in", then use the buttons under "With p": give it a new block, copy another pointer into it, follow it, or free it. "call" pushes a function frame on the stack.',
      win: 'Finish what the goal asks with no leak (a block nothing points to), no double free and no read through a dangling pointer. A slip ends the level at once and the verdict says why.',
      sandboxWin: 'No score here: build, follow and free blocks and see what goes wrong. A segfault or a double free ends the run; press Try again.',
      terms: [['stack frame', 'the local variables of one running function; they vanish when it returns'], ['heap block', 'memory from malloc or new that lives until it is freed'], ['leak', 'a block nothing points to any more, so it can never be freed'], ['dangling pointer', 'a pointer to a block that was already freed']],
      levels: [{}, {}, {}, { terms: [['first fit', 'malloc takes the first gap big enough']] }, { terms: [['vptr / vtable', "an object's first word points to its class's table of methods; that table decides which speak() runs"]] }],
    },
    sandbox: 'Pointers live in stack frames; blocks live on the heap. Allocate, copy, follow, link and free, call helper(), and make objects speak. Watch for leaks, dangling pointers and fragmentation.',
    view: { render },
  });
})(typeof window !== 'undefined' ? window : globalThis);

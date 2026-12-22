/* Algorithm Lab, linear group: stacks, queues, deques, bracket and expression checks, linked lists,
   a monotonic stack, an LRU cache and sparse matrices. Contract: docs/ALGO_BRIEF.md.
   Operation-sequence entries read text such as "push 3, push 5, pop"; the grammar is in docs/algo_specs/linear.md. */
(function () {
  'use strict';
  const A = (typeof window !== 'undefined' ? window : globalThis).NXALGO;
  const { H } = A;

  /* ---------- shared helpers ---------- */
  // Reads "verb arg, verb, ..." text. spec maps each verb to how many whole numbers it takes.
  function readOps(text, spec) {
    const ops = [];
    const parts = String(text == null ? '' : text).split(',').map((s) => s.trim()).filter((s) => s.length > 0);
    for (let k = 0; k < parts.length; k++) {
      const words = parts[k].split(/\s+/);
      const verb = words[0].toLowerCase();
      const args = words.slice(1);
      if (!Object.prototype.hasOwnProperty.call(spec, verb)) return { error: `operation ${k + 1} ("${parts[k]}") is not a listed operation`, ops };
      if (args.length !== spec[verb] || !args.every((x) => /^-?\d+$/.test(x) && Math.abs(Number(x)) <= 99)) {
        return { error: `operation ${k + 1} ("${parts[k]}") needs ${spec[verb]} whole number${spec[verb] === 1 ? '' : 's'} from -99 to 99`, ops };
      }
      ops.push({ verb, args: args.map(Number) });
    }
    return { ops };
  }

  // A run that cannot start: two frames (so the player has something to show) and no answer.
  function refuse(makeView, note) {
    return {
      frames: [
        Object.assign({ line: -1, note: 'The input is read before any step runs.' }, makeView()),
        Object.assign({ line: -1, note }, makeView()),
      ],
      result: null,
    };
  }

  /* ---------- stack: push and pop ---------- */
  A.add({
    id: 'stack-ops', name: 'Stack: push and pop', domain: 'dsa', skill: 'dsa.linear', view: 'array', family: 'Stacks and queues',
    summary: 'A stack is a pile you can only touch at the top. Push puts a value on top; pop takes the top value off and reports it. Values come off in the reverse of the order they went on. Computer science calls this last in, first out (LIFO). Function calls, undo lists and bracket checks all use this shape. Every operation touches only the top, so each one costs the same however deep the stack is. A pop on an empty stack is refused, because there is nothing to take.',
    complexity: [['Push', 'O(1)'], ['Pop', 'O(1)'], ['Space', 'O(n) for n values']],
    code: ['stack = empty', 'for each operation, in order:', '  push x: put x on top', '  pop: take the top value off and report it', '  pop on an empty stack: refuse it and carry on', 'done: report the popped values and the stack'],
    inputs: [{ key: 'ops', label: 'Operations (push N, pop)', type: 'text', default: 'push 3, push 5, pop, push 7, pop', max: 60 }],
    presets: [
      { label: 'Last in, first out', values: { ops: 'push 3, push 5, pop' } },
      { label: 'Underflow (refused pops)', values: { ops: 'pop, push 4, pop, pop' } },
      { label: 'Reversal', values: { ops: 'push 1, push 2, push 3, pop, pop, pop' } },
    ],
    legend: { write: 'just pushed', active: 'about to be popped' },
    run({ ops: text }) {
      const p = readOps(text, { push: 1, pop: 0 });
      if (p.error) return refuse(() => ({ rows: [{ label: 'Stack (bottom to top)', cells: [] }] }), `Cannot read the operations: ${p.error}. Write them like "push 3, push 5, pop".`);
      const st = [], popped = [], refused = [], frames = [];
      const snap = (line, note, hl) => frames.push({
        line, note,
        rows: [{ label: 'Stack (bottom to top)', cells: st.slice(), hl: hl || {}, ptr: st.length ? { top: st.length - 1 } : {} }],
        side: [{ label: 'Popped (in order)', items: popped.slice() }],
      });
      snap(0, 'Start with an empty stack. Operations run one at a time, from left to right.');
      p.ops.forEach((op, k) => {
        const n = k + 1;
        if (op.verb === 'push') {
          const x = op.args[0];
          snap(1, `Operation ${n}: push ${x}. The new value will go on top.`);
          st.push(x);
          snap(2, `${x} is on top now. The stack holds ${st.length} value${st.length === 1 ? '' : 's'}.`, { [st.length - 1]: 'write' });
        } else if (!st.length) {
          snap(1, `Operation ${n}: pop, but the stack is empty.`);
          snap(4, `There is nothing to take, so the operation is refused.`);
          refused.push(n);
        } else {
          const top = st.length - 1, x = st[top];
          snap(1, `Operation ${n}: pop. The top value is ${x}.`, { [top]: 'active' });
          st.pop();
          popped.push(x);
          snap(3, `${x} leaves the stack and is reported. ${st.length ? `The new top is ${st[st.length - 1]}.` : 'The stack is now empty.'}`);
        }
      });
      snap(5, `Done. Popped: ${popped.length ? popped.join(', ') : 'nothing'}. Final stack, bottom to top: ${st.length ? st.join(' ') : 'empty'}.`);
      return { frames, result: { popped: popped.slice(), final: st.slice(), refused: refused.slice() } };
    },
    gen(r) {
      const n = Math.floor(r() * 9), parts = [];
      for (let k = 0; k < n; k++) parts.push(r() < 0.6 ? `push ${Math.floor(r() * 19) - 9}` : 'pop');
      return { ops: parts.join(', ') };
    },
    tests: [
      { input: { ops: 'push 3, push 5, pop' }, expect: { popped: [5], final: [3], refused: [] } },
      { input: { ops: '' }, expect: { popped: [], final: [], refused: [] } },
      { input: { ops: 'pop' }, expect: { popped: [], final: [], refused: [1] } },
      { input: { ops: 'push 1, pop, pop' }, expect: { popped: [1], final: [], refused: [3] } },
    ],
  });

  /* ---------- circular queue (ring buffer) ---------- */
  A.add({
    id: 'circular-queue', name: 'Circular queue (ring buffer)', domain: 'dsa', skill: 'dsa.linear', view: 'array', family: 'Stacks and queues',
    summary: 'A queue is first in, first out: values join at the back and leave at the front. A ring buffer keeps a fixed row of slots and two pointers. Head marks the front item and tail marks the next free slot. Both wrap back to slot 0 after the last slot, so the row is reused. Nothing has to move when a value leaves, so both operations are O(1). When every slot is used the queue is full, and an enqueue is refused rather than overwriting a waiting value.',
    complexity: [['Enqueue', 'O(1)'], ['Dequeue', 'O(1)'], ['Space', 'O(capacity), fixed in advance']],
    code: ['head = tail = count = 0; all slots empty', 'for each operation, in order:', '  enqueue x: if count == capacity, refuse it (full)', '  otherwise: slots[tail] = x; tail = (tail + 1) mod capacity; count += 1', '  dequeue: if count == 0, refuse it (empty)', '  otherwise: take slots[head]; head = (head + 1) mod capacity; count -= 1', 'done: report the values taken out and the items still queued'],
    inputs: [
      { key: 'ops', label: 'Operations (enqueue N, dequeue)', type: 'text', default: 'enqueue 3, enqueue 5, dequeue, enqueue 7, enqueue 9, enqueue 1, enqueue 2, dequeue', max: 120 },
      { key: 'capacity', label: 'Slots', type: 'int', default: '4', lo: 1, hi: 6 },
    ],
    presets: [
      { label: 'Wrap around the end', values: { ops: 'enqueue 1, enqueue 2, dequeue, enqueue 3, enqueue 4, dequeue', capacity: '3' } },
      { label: 'Full and empty', values: { ops: 'dequeue, enqueue 1, enqueue 2, enqueue 3', capacity: '2' } },
    ],
    legend: { write: 'just written', active: 'front item', removed: 'just taken out' },
    run({ ops: text, capacity: cap }) {
      const p = readOps(text, { enqueue: 1, dequeue: 0 });
      if (p.error) return refuse(() => ({ rows: [{ label: 'Slots', cells: [] }] }), `Cannot read the operations: ${p.error}. Write them like "enqueue 3, enqueue 5, dequeue".`);
      const slots = Array(cap).fill(null), out = [], refused = [], frames = [];
      let head = 0, tail = 0, count = 0;
      const items = () => {
        const a = [];
        for (let k = 0; k < count; k++) a.push(slots[(head + k) % cap]);
        return a;
      };
      const snap = (line, note, hl) => frames.push({
        line, note,
        rows: [{ label: 'Slots', cells: slots.slice(), hl: hl || {}, ptr: { head, tail } }],
        side: [{ label: 'Queue (front first)', items: items() }, { label: 'Taken out (in order)', items: out.slice() }],
        vars: { count, capacity: cap },
      });
      snap(0, `Ring of ${cap} slot${cap === 1 ? '' : 's'}. Head and tail both start at slot 0, and the queue is empty.`);
      p.ops.forEach((op, k) => {
        const n = k + 1;
        if (op.verb === 'enqueue') {
          const x = op.args[0];
          if (count === cap) {
            snap(2, `Operation ${n}: enqueue ${x}. All ${cap} slot${cap === 1 ? ' is' : 's are'} used, so it is refused.`);
            refused.push(n);
            return;
          }
          snap(2, `Operation ${n}: enqueue ${x}. ${count} of ${cap} slots are used, so there is room at the tail.`);
          const at = tail;
          slots[at] = x;
          tail = (tail + 1) % cap;
          count++;
          snap(3, `${x} is written into slot ${at}. Tail moves on to slot ${tail}.`, { [at]: 'write' });
        } else {
          if (count === 0) {
            snap(4, `Operation ${n}: dequeue. The queue is empty, so it is refused.`);
            refused.push(n);
            return;
          }
          snap(4, `Operation ${n}: dequeue. The front item is in slot ${head}.`, { [head]: 'active' });
          const was = head, x = slots[head];
          slots[was] = null;
          out.push(x);
          head = (head + 1) % cap;
          count--;
          snap(5, `${x} is taken from slot ${was}. Head moves on to slot ${head}.`, { [was]: 'removed' });
        }
      });
      snap(6, `Done. Taken out: ${out.length ? out.join(', ') : 'nothing'}. Still queued, front first: ${count ? items().join(' ') : 'nothing'}.`);
      return { frames, result: { dequeued: out.slice(), final: items(), refused: refused.slice() } };
    },
    gen(r) {
      const n = Math.floor(r() * 9), parts = [];
      for (let k = 0; k < n; k++) parts.push(r() < 0.6 ? `enqueue ${Math.floor(r() * 19) - 9}` : 'dequeue');
      return { ops: parts.join(', '), capacity: 1 + Math.floor(r() * 4) };
    },
    tests: [
      { input: { ops: 'enqueue 3, enqueue 5, dequeue', capacity: 4 }, expect: { dequeued: [3], final: [5], refused: [] } },
      { input: { ops: '', capacity: 2 }, expect: { dequeued: [], final: [], refused: [] } },
      { input: { ops: 'dequeue', capacity: 1 }, expect: { dequeued: [], final: [], refused: [1] } },
      { input: { ops: 'enqueue 1, enqueue 2', capacity: 1 }, expect: { dequeued: [], final: [1], refused: [2] } },
    ],
  });

  /* ---------- deque: both ends ---------- */
  A.add({
    id: 'deque-ops', name: 'Double-ended queue (deque)', domain: 'dsa', skill: 'dsa.linear', view: 'array', family: 'Stacks and queues',
    summary: 'A deque (double-ended queue) lets you add and remove at both ends. Used from one end it behaves like a stack; used from the back for adding and the front for removing it behaves like a queue. A deque is often built as a ring buffer or a doubly linked list, and either way every end operation is O(1). This lab draws the deque as a plain array with the front at index 0, so a front push visibly shifts the other values one place. That shifting is only the picture; the textbook cost stays O(1).',
    complexity: [['Push or pop at either end', 'O(1) with a ring buffer or linked list (the lab picture shifts)'], ['Space', 'O(n)']],
    code: ['deque = empty (front is index 0, back is the last index)', 'for each operation, in order:', '  push_front x: put x at the front', '  push_back x: put x at the back', '  pop_front: take the front value (refuse if empty)', '  pop_back: take the back value (refuse if empty)', 'done: report the taken values and the deque'],
    inputs: [{ key: 'ops', label: 'Operations (push_front N, push_back N, pop_front, pop_back)', type: 'text', default: 'push_back 3, push_front 1, push_back 5, pop_front, pop_back', max: 80 }],
    presets: [
      { label: 'Both ends', values: { ops: 'push_back 1, push_back 2, push_front 0, pop_back' } },
      { label: 'Empty ends (refused)', values: { ops: 'pop_front, push_front 9, pop_back, pop_back' } },
      { label: 'Used as a queue', values: { ops: 'push_back 1, push_back 2, pop_front, pop_front' } },
    ],
    legend: { write: 'just added', active: 'about to leave' },
    run({ ops: text }) {
      const p = readOps(text, { push_front: 1, push_back: 1, pop_front: 0, pop_back: 0 });
      if (p.error) return refuse(() => ({ rows: [{ label: 'Deque (front to back)', cells: [] }] }), `Cannot read the operations: ${p.error}. Write them like "push_back 3, push_front 1, pop_back".`);
      const d = [], taken = [], refused = [], frames = [];
      const snap = (line, note, hl) => frames.push({
        line, note,
        rows: [{ label: 'Deque (front to back)', cells: d.slice(), hl: hl || {}, ptr: d.length ? { front: 0, back: d.length - 1 } : {} }],
        side: [{ label: 'Taken out (in order)', items: taken.slice() }],
      });
      snap(0, 'Start with an empty deque. In this lab the row is a plain array, so index 0 is the front and the last index is the back.');
      p.ops.forEach((op, k) => {
        const n = k + 1, x = op.args[0];
        if (op.verb === 'push_front') {
          snap(1, `Operation ${n}: push_front ${x}. It goes in at the front.`);
          d.unshift(x);
          snap(2, `${x} is at the front now. In this array picture every other value moved one place right.`, { 0: 'write' });
        } else if (op.verb === 'push_back') {
          snap(1, `Operation ${n}: push_back ${x}. It goes in at the back.`);
          d.push(x);
          snap(3, `${x} is at the back now.`, { [d.length - 1]: 'write' });
        } else if (op.verb === 'pop_front') {
          if (!d.length) {
            snap(4, `Operation ${n}: pop_front, but the deque is empty, so it is refused.`);
            refused.push(n);
          } else {
            snap(4, `Operation ${n}: pop_front. The front value is ${d[0]}.`, { 0: 'active' });
            const v = d.shift();
            taken.push(v);
            snap(4, `${v} leaves from the front.`);
          }
        } else {
          if (!d.length) {
            snap(5, `Operation ${n}: pop_back, but the deque is empty, so it is refused.`);
            refused.push(n);
          } else {
            const last = d.length - 1;
            snap(5, `Operation ${n}: pop_back. The back value is ${d[last]}.`, { [last]: 'active' });
            const v = d.pop();
            taken.push(v);
            snap(5, `${v} leaves from the back.`);
          }
        }
      });
      snap(6, `Done. Taken out: ${taken.length ? taken.join(', ') : 'nothing'}. Left in the deque, front to back: ${d.length ? d.join(' ') : 'nothing'}.`);
      return { frames, result: { popped: taken.slice(), final: d.slice(), refused: refused.slice() } };
    },
    gen(r) {
      const n = Math.floor(r() * 9), parts = [];
      const verbs = ['push_front', 'push_back', 'pop_front', 'pop_back'];
      for (let k = 0; k < n; k++) {
        const v = verbs[Math.floor(r() * 4)];
        parts.push(v.startsWith('push') ? `${v} ${Math.floor(r() * 19) - 9}` : v);
      }
      return { ops: parts.join(', ') };
    },
    tests: [
      { input: { ops: 'push_back 3, push_front 1, push_back 5, pop_front, pop_back' }, expect: { popped: [1, 5], final: [3], refused: [] } },
      { input: { ops: '' }, expect: { popped: [], final: [], refused: [] } },
      { input: { ops: 'pop_back' }, expect: { popped: [], final: [], refused: [1] } },
      { input: { ops: 'push_front 2, push_front 1, pop_back' }, expect: { popped: [2], final: [1], refused: [] } },
    ],
  });

  /* ---------- balanced brackets ---------- */
  A.add({
    id: 'balanced-brackets', name: 'Balanced brackets with a stack', domain: 'dsa', skill: 'dsa.linear', view: 'array', family: 'Stacks in action',
    summary: 'Brackets are balanced when every opener has a closer of the same kind and the pairs nest properly: ( [ ] ) is fine, ( [ ) ] is not. Read left to right and push each opener. When a closer arrives it must match the top of the stack; if it does, pop, and if it does not, the text is not balanced. At the end the stack must be empty. The stack remembers exactly the openers still waiting for their closers, which is why one stack is enough.',
    complexity: [['Time', 'O(n)'], ['Extra space', 'O(n) in the worst case (all openers)']],
    code: ['stack = empty', 'for each character c, left to right:', '  opener ( [ {: push c onto the stack', '  closer ) ] }: if the stack is empty or its top is not the matching opener, fail here', '  otherwise pop the top: it matches c', 'done: pass if the stack is empty; otherwise fail at the leftmost unmatched opener'],
    inputs: [{ key: 'brackets', label: 'Brackets (only ( ) [ ] { })', type: 'text', default: '{[()]}', max: 30 }],
    presets: [
      { label: 'Nested and balanced', values: { brackets: '([]{})' } },
      { label: 'Wrong closer', values: { brackets: '{[(])}' } },
      { label: 'Never closed', values: { brackets: '(((' } },
    ],
    legend: { active: 'being read', write: 'pushed', hit: 'matched and popped', miss: 'mismatch' },
    run({ brackets: s }) {
      const txt = String(s == null ? '' : s), chars = txt.split(''), opens = '([{';
      const closers = { ')': '(', ']': '[', '}': '{' };
      const bad = chars.findIndex((c) => !(opens.includes(c) || Object.prototype.hasOwnProperty.call(closers, c)));
      if (bad >= 0) return refuse(() => ({ rows: [{ label: 'Input', cells: chars.slice() }, { label: 'Stack of openers (bottom to top)', cells: [] }] }), `"${chars[bad]}" at index ${bad} is not a bracket. Only ( ) [ ] { } are allowed.`);
      const st = [], frames = [];
      const snap = (line, note, cur, hl) => frames.push({
        line, note,
        rows: [
          { label: 'Input', cells: chars.slice(), hl: hl || {}, ptr: cur == null ? {} : { read: cur } },
          { label: 'Stack of openers (bottom to top)', cells: st.map((o) => o.c), hl: {}, ptr: st.length ? { top: st.length - 1 } : {} },
        ],
      });
      snap(0, 'Start with an empty stack. Read the brackets from left to right.', null);
      let fail = null;
      for (let i = 0; i < chars.length && fail === null; i++) {
        const c = chars[i];
        snap(1, `Read "${c}" at index ${i}.`, i, { [i]: 'active' });
        if (opens.includes(c)) {
          st.push({ c, i });
          snap(2, `"${c}" is an opener, so push it. It must be closed later.`, i, { [i]: 'write' });
        } else {
          const top = st.length ? st[st.length - 1] : null;
          if (top === null || top.c !== closers[c]) {
            fail = i;
            snap(3, top === null ? `"${c}" closes nothing, because the stack is empty. Stop: not balanced.` : `"${c}" needs "${closers[c]}" to close, but the top is "${top.c}". Stop: not balanced.`, i, { [i]: 'miss' });
          } else {
            st.pop();
            snap(4, `"${c}" matches the top "${top.c}", so pop it.`, i, { [i]: 'hit' });
          }
        }
      }
      let at = null, balanced = false;
      if (fail !== null) at = fail;
      else if (st.length) at = st[0].i;
      else balanced = true;
      if (balanced) snap(5, 'Done. The stack is empty, so every opener was closed in the right order. Balanced.', null);
      else if (fail !== null) snap(5, `Not balanced: the problem is at index ${fail}.`, fail);
      else snap(5, `Not balanced: "${chars[at]}" at index ${at} is never closed.`, null);
      return { frames, result: { balanced, at: balanced ? null : at } };
    },
    gen(r) {
      const n = Math.floor(r() * 8), set = '()[]{}';
      let s = '';
      for (let k = 0; k < n; k++) s += set[Math.floor(r() * set.length)];
      return { brackets: s };
    },
    tests: [
      { input: { brackets: '{[()]}' }, expect: { balanced: true, at: null } },
      { input: { brackets: '' }, expect: { balanced: true, at: null } },
      { input: { brackets: '(]' }, expect: { balanced: false, at: 1 } },
      { input: { brackets: '(()' }, expect: { balanced: false, at: 0 } },
      { input: { brackets: ')(' }, expect: { balanced: false, at: 0 } },
    ],
  });

  /* ---------- infix to postfix (shunting yard) ---------- */
  A.add({
    id: 'shunting-yard', name: 'Infix to postfix (shunting yard)', domain: 'dsa', skill: 'dsa.linear', view: 'array', family: 'Stacks in action',
    summary: 'Infix notation puts each operator between its operands, as in 3 + 4, and needs precedence rules and brackets to be read correctly. Postfix puts each operator after its operands (3 4 +), so it needs neither. The shunting-yard method converts infix to postfix with one operator stack. Numbers go straight to the output. An operator waits on the stack until a new operator that binds no more tightly arrives (or a closing bracket does), and that pops it. Brackets fence off a group. Powers are right-associative; the other operators are left-associative.',
    complexity: [['Time', 'O(n) for n tokens'], ['Extra space', 'O(n) for the output and the operator stack']],
    code: ['output = []; operators = []', 'for each token t, left to right:', '  number: append it to output', '  "(": push it onto operators', '  ")": pop operators to output until "(", then discard the "("', '  operator o: pop while the top binds tighter than o (equal counts when o is left-associative), then push o', 'done: pop all remaining operators to output'],
    inputs: [{ key: 'expr', label: 'Infix expression (numbers, + - * / ^, brackets)', type: 'text', default: '3 + 4 * 2 / (1 - 5)', max: 40 }],
    presets: [
      { label: 'Right-associative power', values: { expr: '2 ^ 3 ^ 2' } },
      { label: 'Brackets override precedence', values: { expr: '(1 + 2) * 3' } },
      { label: 'Missing operand (no answer)', values: { expr: '3 + * 4' } },
    ],
    legend: { active: 'token being read', write: 'just added to output' },
    run({ expr }) {
      const prec = { '+': 1, '-': 1, '*': 2, '/': 2, '^': 3 };
      const s = String(expr == null ? '' : expr), toks = [], frames = [];
      let problem = null;
      for (let i = 0; i < s.length && problem === null;) {
        const c = s[i];
        if (c === ' ') { i++; continue; }
        if (c >= '0' && c <= '9') {
          let j = i;
          while (j < s.length && s[j] >= '0' && s[j] <= '9') j++;
          toks.push(s.slice(i, j));
          i = j;
          continue;
        }
        if ('+-*/^()'.includes(c)) { toks.push(c); i++; continue; }
        problem = `"${c}" is not a number, an operator or a bracket`;
      }
      if (problem === null) {
        let expectOperand = true, depth = 0;
        for (let k = 0; k < toks.length && problem === null; k++) {
          const t = toks[k];
          if (/^\d/.test(t)) {
            if (!expectOperand) problem = `"${t}" comes straight after another number, so an operator is missing`;
            expectOperand = false;
          } else if (t === '(') {
            if (!expectOperand) problem = '"(" comes straight after a number, so an operator is missing';
            depth++;
          } else if (t === ')') {
            if (expectOperand) problem = '")" has no number or group before it';
            else if (depth === 0) problem = '")" has no matching "("';
            depth--;
          } else {
            if (expectOperand) problem = `"${t}" has no number on its left`;
            expectOperand = true;
          }
        }
        if (problem === null && toks.length && expectOperand) problem = 'the expression ends where a number was expected';
        if (problem === null && depth !== 0) problem = '"(" is never closed';
      }
      if (problem !== null) {
        return refuse(() => ({ rows: [
          { label: 'Input tokens', cells: toks.slice() },
          { label: 'Output (postfix)', cells: [] },
          { label: 'Operator stack (bottom to top)', cells: [] },
        ] }), `Not a valid expression: ${problem}. A valid example is 3 + 4 * 2.`);
      }
      const out = [], ops = [];
      const show = (line, note, cur, hl) => frames.push({
        line, note,
        rows: [
          { label: 'Input tokens', cells: toks.slice(), hl: cur == null ? {} : { [cur]: 'active' }, ptr: cur == null ? {} : { read: cur } },
          { label: 'Output (postfix)', cells: out.slice(), hl: hl || {} },
          { label: 'Operator stack (bottom to top)', cells: ops.slice(), hl: {}, ptr: ops.length ? { top: ops.length - 1 } : {} },
        ],
      });
      show(0, 'Start with an empty output and an empty operator stack. Read the tokens from left to right.', null);
      for (let k = 0; k < toks.length; k++) {
        const t = toks[k];
        show(1, `Read "${t}".`, k);
        if (/^\d/.test(t)) {
          out.push(t);
          show(2, `${t} is a number, so it goes straight to the output.`, k, { [out.length - 1]: 'write' });
        } else if (t === '(') {
          ops.push(t);
          show(3, '"(" opens a group. Push it onto the operator stack; it marks where popping must stop.', k);
        } else if (t === ')') {
          show(4, '")" closes a group. Pop operators to the output until the matching "(".', k);
          while (ops.length && ops[ops.length - 1] !== '(') {
            const o = ops.pop();
            out.push(o);
            show(4, `Pop "${o}" to the output.`, k, { [out.length - 1]: 'write' });
          }
          ops.pop();
          show(4, 'Discard the "(": brackets do not appear in postfix.', k);
        } else {
          let pops = 0;
          while (ops.length && ops[ops.length - 1] !== '(' && (prec[ops[ops.length - 1]] > prec[t] || (prec[ops[ops.length - 1]] === prec[t] && t !== '^'))) {
            const o = ops.pop();
            out.push(o);
            pops++;
            show(5, `"${o}" on the stack binds at least as tightly as "${t}", so it goes to the output first.`, k, { [out.length - 1]: 'write' });
          }
          ops.push(t);
          show(5, pops ? `Push "${t}" onto the operator stack.` : `Nothing on the stack binds more tightly than "${t}", so push it.`, k);
        }
      }
      while (ops.length) {
        const o = ops.pop();
        out.push(o);
        show(6, `The input is used up: pop "${o}" to the output.`, null, { [out.length - 1]: 'write' });
      }
      const post = out.join(' ');
      show(6, post ? `Done. Postfix: ${post}.` : 'Done. The expression is empty, so its postfix form is empty too.', null);
      return { frames, result: post };
    },
    gen(r) {
      const n = 1 + Math.floor(r() * 4), ops = '+-*/^', parts = [String(Math.floor(r() * 10))];
      for (let k = 1; k < n; k++) parts.push(ops[Math.floor(r() * ops.length)], String(Math.floor(r() * 10)));
      if (r() < 0.5) return { expr: ['('].concat(parts, [')']).join(' ') };
      return { expr: parts.join(' ') };
    },
    tests: [
      { input: { expr: '3 + 4 * 2 / (1 - 5)' }, expect: '3 4 2 * 1 5 - / +' },
      { input: { expr: '' }, expect: '' },
      { input: { expr: '2 ^ 3 ^ 2' }, expect: '2 3 2 ^ ^' },
      { input: { expr: '8 - 3 - 2' }, expect: '8 3 - 2 -' },
      { input: { expr: '(1 + 2' }, expect: null },
      { input: { expr: '3 + * 4' }, expect: null },
    ],
  });

  /* ---------- postfix evaluation ---------- */
  A.add({
    id: 'postfix-eval', name: 'Evaluate a postfix expression', domain: 'dsa', skill: 'dsa.linear', view: 'array', family: 'Stacks in action',
    summary: 'Postfix (reverse Polish) notation writes each operator after its operands, so an expression can be evaluated left to right with one stack. Push each number. When an operator arrives, pop the two top numbers, apply the operator with the earlier one on the left, and push the result. At the end exactly one number must remain; it is the value. This lab uses whole numbers, and integer division truncates toward zero.',
    complexity: [['Time', 'O(n) for n tokens'], ['Extra space', 'O(n) for the operand stack (at most about n/2, because a valid expression has about one operator for each extra number)']],
    code: ['stack = empty', 'for each token, left to right:', '  number: push it', '  operator: pop b, then pop a (b is the top)', '  push a op b (a / b truncates toward zero; a zero divisor is invalid)', 'done: exactly one number must remain; it is the value'],
    inputs: [{ key: 'expr', label: 'Postfix tokens separated by spaces', type: 'text', default: '3 4 2 * + 1 -', max: 40 }],
    presets: [
      { label: 'Integer division (7 / 2 = 3)', values: { expr: '7 2 / 3 *' } },
      { label: 'Not enough operands (no answer)', values: { expr: '4 +' } },
      { label: 'Numbers left over (no answer)', values: { expr: '1 2 3 +' } },
    ],
    legend: { active: 'token being read', write: 'just computed', final: 'the value' },
    run({ expr }) {
      const toks = String(expr == null ? '' : expr).trim().split(/\s+/).filter((t) => t.length > 0);
      const st = [], frames = [];
      const show = (line, note, cur, hl) => frames.push({
        line, note,
        rows: [
          { label: 'Tokens', cells: toks.slice(), hl: cur == null ? {} : { [cur]: 'active' }, ptr: cur == null ? {} : { read: cur } },
          { label: 'Operand stack (bottom to top)', cells: st.slice(), hl: hl || {}, ptr: st.length ? { top: st.length - 1 } : {} },
        ],
      });
      const invalid = (line, note) => {
        show(line, `${note} The expression is invalid, so there is no value.`, null);
        return { frames, result: null };
      };
      show(0, 'Start with an empty operand stack. Read the tokens from left to right.', null);
      if (!toks.length) return invalid(5, 'The expression is empty.');
      for (let k = 0; k < toks.length; k++) {
        const t = toks[k];
        if (/^\d+$/.test(t)) {
          if (!Number.isSafeInteger(Number(t))) return invalid(2, `${t} is too large to hold exactly.`);
          st.push(Number(t));
          show(2, `${t} is a number, so push it.`, k, { [st.length - 1]: 'write' });
        } else if (['+', '-', '*', '/'].includes(t)) {
          show(3, `"${t}" is an operator. It needs two numbers on the stack.`, k);
          if (st.length < 2) return invalid(3, `"${t}" needs two numbers, but the stack holds ${st.length}.`);
          const b = st.pop(), a = st.pop();
          if (t === '/' && b === 0) return invalid(4, `Cannot divide ${a} by 0.`);
          const v = t === '+' ? a + b : t === '-' ? a - b : t === '*' ? a * b : Math.trunc(a / b);
          if (!Number.isSafeInteger(v)) return invalid(4, `${a} ${t} ${b} is too large to hold exactly.`);
          st.push(v);
          show(4, `${a} ${t} ${b} = ${v}. Push the result.`, k, { [st.length - 1]: 'write' });
        } else {
          return invalid(2, `"${t}" is not a whole number or one of + - * /.`);
        }
      }
      if (st.length !== 1) return invalid(5, `${st.length} numbers are left at the end, but exactly one must remain.`);
      show(5, `Done. One number is left, so the value is ${st[0]}.`, null, { [0]: 'final' });
      return { frames, result: st[0] };
    },
    gen(r) {
      const k = 1 + Math.floor(r() * 4), parts = [String(1 + Math.floor(r() * 9))];
      for (let i = 1; i < k; i++) parts.push(String(1 + Math.floor(r() * 9)), '+-*/'[Math.floor(r() * 4)]);
      return { expr: parts.join(' ') };
    },
    tests: [
      { input: { expr: '3 4 2 * + 1 -' }, expect: 10 },
      { input: { expr: '5' }, expect: 5 },
      { input: { expr: '' }, expect: null },
      { input: { expr: '4 0 /' }, expect: null },
      { input: { expr: '1 2' }, expect: null },
      { input: { expr: '7 2 /' }, expect: 3 },
    ],
  });

  /* ---------- linked list: reverse ---------- */
  A.add({
    id: 'linked-list-reverse', name: 'Reverse a singly linked list', domain: 'dsa', skill: 'dsa.linear', view: 'graph', family: 'Linked lists',
    summary: 'A singly linked list is a chain of nodes. Each node holds a value and an arrow to the next node, and the last arrow is null. To reverse the chain, walk it once and turn each arrow around so it points back to the node before. Keep three pointers: prev, cur and next. Save next before you turn cur\'s arrow, or the rest of the chain is lost. When cur runs off the end, prev is sitting on the old tail, which is the new head.',
    complexity: [['Time', 'O(n)'], ['Extra space', 'O(1): only three pointers']],
    code: ['prev = null; cur = head', 'while cur is not null:', '  next = cur.next (save it first)', '  cur.next = prev (turn the arrow around)', '  prev = cur; cur = next', 'done: head = prev, the old tail'],
    inputs: [{ key: 'values', label: 'Node values in list order', type: 'numbers', default: '1 2 3 4', max: 8, int: true, lo: -99, hi: 99 }],
    presets: [
      { label: 'Single node', values: { values: '5' } },
      { label: 'Negative, zero and repeated', values: { values: '-3 0 7 7' } },
    ],
    legend: { active: 'cur', frontier: 'next (saved)', visited: 'prev', write: 'arrow just turned' },
    run({ values }) {
      const n = values.length, vals = values.slice();
      const nxt = vals.map((_, i) => (i + 1 < n ? i + 1 : -1));
      const idOf = (i) => (i === -1 ? 'nil' : 'p' + i);
      const frames = [];
      const view = (curN, prevN, nextN, changed) => {
        const nodes = vals.map((v, i) => ({ id: 'p' + i, label: String(v), x: (i + 0.5) / n, y: 0.35 }));
        nodes.push({ id: 'nil', label: 'null', x: 0.5, y: 0.9 });
        const edges = vals.map((_, i) => ['p' + i, idOf(nxt[i]), 1]);
        const nodeHl = {}, nodeLabel = {}, edgeHl = {};
        const put = (i, kind, text) => { nodeHl[idOf(i)] = kind; nodeLabel[idOf(i)] = text; };
        if (prevN != null) put(prevN, 'visited', 'prev');
        if (curN != null) put(curN, 'active', 'cur');
        if (nextN != null) put(nextN, 'frontier', 'next');
        if (changed != null) edgeHl[H.ek('p' + changed, idOf(nxt[changed]), true)] = 'write';
        return { nodes, edges, directed: true, weighted: false, nodeHl, nodeLabel, edgeHl };
      };
      const snap = (line, note, curN, prevN, nextN, changed) => frames.push(Object.assign({ line, note }, view(curN, prevN, nextN, changed)));
      if (!n) {
        snap(0, 'The list is empty (its head is null), so there is nothing to reverse.', null, null, null, null);
        snap(5, 'Done. The reversed list is empty too.', null, null, null, null);
        return { frames, result: [] };
      }
      let cur = 0, prev = -1;
      snap(0, `Start with prev = null and cur = the head, ${vals[0]}. Nothing has been reversed yet.`, cur, prev, null, null);
      while (cur !== -1) {
        const nx = nxt[cur];
        snap(1, `cur is ${vals[cur]}, which is not null, so keep going.`, cur, prev, null, null);
        snap(2, nx === -1 ? `Save next first: it is null, so ${vals[cur]} is the last node.` : `Save next first: it is ${vals[nx]}. Without this we would lose the rest of the list.`, cur, prev, nx === -1 ? null : nx, null);
        nxt[cur] = prev;
        snap(3, `Turn the arrow of ${vals[cur]} around so it points to ${prev === -1 ? 'null' : vals[prev]}.`, cur, prev, nx === -1 ? null : nx, cur);
        prev = cur;
        cur = nx;
        snap(4, `Move on: prev is now ${vals[prev]} and cur is ${cur === -1 ? 'null' : vals[cur]}.`, cur, prev, null, null);
      }
      snap(1, 'cur is null, so the loop stops.', -1, prev, null, null);
      const out = [];
      for (let h = prev; h !== -1; h = nxt[h]) out.push(vals[h]);
      snap(5, `head = prev, which is ${vals[prev]}. The list now reads ${out.join(' -> ')}.`, null, prev, null, null);
      return { frames, result: out };
    },
    gen(r) {
      const k = Math.floor(r() * 9);
      return { values: H.ints(r, k, -9, 9) };
    },
    tests: [
      { input: { values: [1, 2, 3, 4] }, expect: [4, 3, 2, 1] },
      { input: { values: [] }, expect: [] },
      { input: { values: [5] }, expect: [5] },
      { input: { values: [7, 7, 3] }, expect: [3, 7, 7] },
    ],
  });

  /* ---------- Floyd cycle detection ---------- */
  A.add({
    id: 'floyd-cycle', name: 'Floyd cycle detection (tortoise and hare)', domain: 'dsa', skill: 'dsa.linear', view: 'graph', family: 'Linked lists',
    summary: 'A linked list can loop back to an earlier node, and then walking it never ends. Floyd\'s tortoise and hare solves this with two pointers. The slow pointer moves one step per round and the fast pointer moves two. If there is no cycle, the fast pointer reaches null. If there is one, the fast pointer eventually laps the slow one and they meet inside the cycle. To find where the cycle starts, reset one pointer to the head, keep the other at the meeting point, and move both one step at a time; they meet at the first node of the cycle.',
    complexity: [['Time', 'O(n)'], ['Extra space', 'O(1): two or three pointers, no visited set']],
    code: ['slow = fast = head (node 0)', 'loop:', '  if fast is null or next of fast is null: no cycle, stop', '  slow = next[slow]; fast = next[next[fast]]', '  if slow == fast: a cycle exists; go to phase 2', '  p = head (node 0)', '  while p != slow: p = next[p]; slow = next[slow]', 'done: p is the first node of the cycle'],
    inputs: [{ key: 'next', label: 'Next pointers: node i points to node next[i] (-1 = null)', type: 'numbers', default: '1 2 3 1', max: 10, int: true, lo: -1, hi: 9 }],
    presets: [
      { label: 'No cycle', values: { next: '1 2 -1' } },
      { label: 'Tail, then a cycle', values: { next: '1 2 3 4 2' } },
      { label: 'Self loop', values: { next: '0' } },
    ],
    legend: { active: 'slow', frontier: 'fast', current: 'p (phase 2)', found: 'meeting point' },
    run({ next }) {
      const n = next.length, frames = [];
      const snap = (line, note, ptr, found) => {
        const nodeHl = {}, nodeLabel = {};
        const add = (name, i, kind) => {
          if (i == null || i < 0 || i >= n) return;
          const id = String(i);
          nodeLabel[id] = nodeLabel[id] ? `${nodeLabel[id]}, ${name}` : name;
          if (!nodeHl[id]) nodeHl[id] = kind;
        };
        add('p', ptr.p, 'current');
        add('slow', ptr.slow, 'active');
        add('fast', ptr.fast, 'frontier');
        if (found != null) nodeHl[String(found)] = 'found';
        const nodes = next.map((_, i) => ({ id: String(i), label: String(i) }));
        const edges = [];
        next.forEach((v, i) => { if (v >= 0 && v < n) edges.push([String(i), String(v), 1]); });
        frames.push({ line, note, nodes, edges, directed: true, weighted: false, nodeHl, nodeLabel });
      };
      const bad = next.findIndex((v) => v < -1 || v >= n);
      if (bad >= 0) {
        return refuse(() => ({ nodes: next.map((_, i) => ({ id: String(i), label: String(i) })), edges: [] }),
          `Node ${bad} points to ${next[bad]}, which is not in the list. Use -1 for null, or a node number from 0 to ${n - 1}.`);
      }
      if (!n) {
        snap(0, 'The list is empty, so there is no cycle.', {});
        snap(7, 'Done: no cycle.', {});
        return { frames, result: { cycle: false, start: null } };
      }
      let slow = 0, fast = 0;
      snap(0, 'slow and fast both start at node 0, the head. slow moves one step per round; fast moves two.', { slow, fast });
      let meet = null;
      for (;;) {
        if (fast === -1 || next[fast] === -1) {
          snap(2, 'fast cannot take two steps because it meets null. The list ends, so there is no cycle.', { slow, fast });
          break;
        }
        snap(2, `fast is on node ${fast} and can take two steps, so keep going.`, { slow, fast });
        slow = next[slow];
        fast = next[next[fast]];
        const fastTxt = fast === -1 ? 'null' : String(fast);
        snap(3, `slow moves one step to ${slow}; fast moves two steps to ${fastTxt}.`, { slow, fast });
        if (slow === fast) {
          meet = slow;
          snap(4, `They meet on node ${slow}, so the list has a cycle. Phase 2 finds where it starts.`, { slow, fast }, slow);
          break;
        }
        snap(4, `slow (${slow}) and fast (${fastTxt}) are not equal, so repeat.`, { slow, fast });
      }
      if (meet === null) {
        snap(7, 'Done: fast reached null, so there is no cycle.', {});
        return { frames, result: { cycle: false, start: null } };
      }
      let p = 0;
      snap(5, 'Phase 2: reset p to node 0, the head. Move p and slow one step at a time; they meet at the start of the cycle.', { p, slow });
      while (p !== slow) {
        p = next[p];
        slow = next[slow];
        snap(6, `p moves to ${p} and slow moves to ${slow}. ${p === slow ? 'They meet.' : 'Not equal yet, so repeat.'}`, { p, slow });
      }
      snap(7, `They meet on node ${p}. That is where the cycle starts.`, { p }, p);
      return { frames, result: { cycle: true, start: p } };
    },
    gen(r) {
      const n = Math.floor(r() * 8);
      return { next: H.ints(r, n, -1, n - 1) };
    },
    tests: [
      { input: { next: [1, 2, 3, 1] }, expect: { cycle: true, start: 1 } },
      { input: { next: [1, 2, -1] }, expect: { cycle: false, start: null } },
      { input: { next: [] }, expect: { cycle: false, start: null } },
      { input: { next: [0] }, expect: { cycle: true, start: 0 } },
      { input: { next: [1, 2, 3, 4, 2] }, expect: { cycle: true, start: 2 } },
      { input: { next: [-1] }, expect: { cycle: false, start: null } },
      { input: { next: [5] }, expect: null },
    ],
  });

  /* ---------- merge two sorted lists ---------- */
  A.add({
    id: 'merge-sorted-lists', name: 'Merge two sorted lists', domain: 'dsa', skill: 'dsa.linear', view: 'array', family: 'Linked lists',
    summary: 'Two sorted lists can be merged into one sorted list in a single pass. Keep a pointer at the front of each list. Compare the two current values, copy the smaller one to the output, and advance that list\'s pointer. When one list runs out, copy the rest of the other. Each element is visited once, so the work is linear in the total length. Ties go to the first list, which keeps equal values in their original order. The lists are drawn as rows here, but the walk is the same as on linked lists.',
    complexity: [['Time', 'O(n + m) for lists of length n and m'], ['Extra space', 'O(n + m) for the output (O(1) if the nodes are relinked)']],
    code: ['i = 0 (front of A), j = 0 (front of B), merged = empty', 'while both lists still have items:', '  if A[i] <= B[j]: take A[i]; i += 1', '  else: take B[j]; j += 1', 'when one list runs out, copy the rest of the other', 'done: merged is sorted'],
    inputs: [
      { key: 'a', label: 'List A (sorted, smallest first)', type: 'numbers', default: '1 4 7', max: 8, int: true, lo: -99, hi: 99 },
      { key: 'b', label: 'List B (sorted, smallest first)', type: 'numbers', default: '2 3 8 9', max: 8, int: true, lo: -99, hi: 99 },
    ],
    presets: [
      { label: 'Ties go to A', values: { a: '2 5', b: '2 3' } },
      { label: 'One list empty', values: { a: '', b: '4 6' } },
    ],
    legend: { compare: 'being compared', write: 'just added', active: 'pointer', done: 'already merged' },
    run({ a, b }) {
      const frames = [];
      const sorted = (x) => x.every((v, k) => k === 0 || x[k - 1] <= v);
      const snap = (line, note, i, j, merged, hlA, hlB, hlM) => {
        const ha = {}, hb = {};
        for (let k = 0; k < i; k++) ha[k] = 'done';
        for (let k = 0; k < j; k++) hb[k] = 'done';
        frames.push({
          line, note,
          rows: [
            { label: 'List A', cells: a.slice(), hl: Object.assign(ha, hlA || {}), ptr: { i } },
            { label: 'List B', cells: b.slice(), hl: Object.assign(hb, hlB || {}), ptr: { j } },
            { label: 'Merged', cells: merged.slice(), hl: hlM || {} },
          ],
        });
      };
      if (!sorted(a) || !sorted(b)) {
        const which = sorted(a) ? 'List B' : 'List A';
        return refuse(() => ({ rows: [
          { label: 'List A', cells: a.slice() },
          { label: 'List B', cells: b.slice() },
          { label: 'Merged', cells: [] },
        ] }), `${which} is not sorted, so the merge cannot start. Both lists must be sorted from smallest to largest.`);
      }
      const out = [];
      let i = 0, j = 0;
      snap(0, 'Start with i at the front of List A, j at the front of List B, and an empty merged list.', 0, 0, out);
      while (i < a.length && j < b.length) {
        const x = a[i], y = b[j];
        snap(2, `Compare A[${i}] = ${x} with B[${j}] = ${y}.`, i, j, out, { [i]: 'compare' }, { [j]: 'compare' });
        if (x <= y) {
          out.push(x);
          i++;
          snap(2, `${x} <= ${y}, so take ${x} from A (on a tie, A goes first).`, i, j, out, null, null, { [out.length - 1]: 'write' });
        } else {
          out.push(y);
          j++;
          snap(3, `${x} > ${y}, so take ${y} from B.`, i, j, out, null, null, { [out.length - 1]: 'write' });
        }
      }
      if (i < a.length || j < b.length) {
        const fromA = i < a.length, rest = fromA ? a.slice(i) : b.slice(j), start = out.length;
        out.push(...rest);
        const hl = {};
        rest.forEach((_, k) => { hl[start + k] = 'write'; });
        snap(4, `List ${fromA ? 'B' : 'A'} is used up, so copy the rest of List ${fromA ? 'A' : 'B'}: ${rest.join(' ')}.`, i, j, out, null, null, hl);
      }
      snap(5, `Done. Merged: ${out.length ? out.join(' ') : 'empty'}.`, i, j, out);
      return { frames, result: out };
    },
    gen(r) {
      const sortedRandom = (k) => H.ints(r, k, -5, 20).sort((x, y) => x - y);
      return { a: sortedRandom(Math.floor(r() * 6)), b: sortedRandom(Math.floor(r() * 6)) };
    },
    tests: [
      { input: { a: [1, 4, 7], b: [2, 3, 8, 9] }, expect: [1, 2, 3, 4, 7, 8, 9] },
      { input: { a: [], b: [] }, expect: [] },
      { input: { a: [2, 5], b: [2, 3] }, expect: [2, 2, 3, 5] },
      { input: { a: [3, 1], b: [2] }, expect: null },
    ],
  });

  /* ---------- next greater element (monotonic stack) ---------- */
  A.add({
    id: 'next-greater', name: 'Next greater element (monotonic stack)', domain: 'dsa', skill: 'dsa.linear', view: 'array', family: 'Stacks in action',
    summary: 'For each value, find the first value to its right that is strictly greater. A stack holds the positions of values still waiting for an answer, with the smallest waiting value on top. When a new value arrives, every waiting value smaller than it gets the new value as its answer and is popped. Then the new value waits. Each position is pushed and popped at most once, so the whole scan is linear even though the inner loop sometimes pops several values.',
    complexity: [['Time', 'O(n) (each position is pushed and popped at most once)'], ['Extra space', 'O(n)']],
    code: ['for i from 0 to n-1:', '  while the stack is not empty and a[top] < a[i]:', '    answer[top] = a[i]; pop', '  push i', 'done: positions left on the stack have no greater value; their answers stay null'],
    inputs: [{ key: 'values', label: 'Values', type: 'numbers', default: '2 1 2 4 3', max: 10, int: true, lo: -99, hi: 99 }],
    presets: [
      { label: 'Decreasing: nothing is answered', values: { values: '5 4 3 2 1' } },
      { label: 'Increasing: each answers the one before', values: { values: '1 2 3 4' } },
      { label: 'Ties do not count as greater', values: { values: '3 3 3' } },
    ],
    legend: { active: 'being read', found: 'answer just found', write: 'just pushed' },
    run({ values }) {
      const n = values.length, ans = Array(n).fill(null), stack = [], frames = [];
      const snap = (line, note, i, hlV, hlA) => frames.push({
        line, note,
        rows: [
          { label: 'Values', cells: values.slice(), hl: hlV || {}, ptr: i == null ? {} : { i } },
          { label: 'Stack (values still waiting)', cells: stack.map((k) => values[k]), hl: {} },
          { label: 'Answer (next greater, or null)', cells: ans.slice(), hl: hlA || {} },
        ],
      });
      snap(-1, n ? 'Walk the values from left to right. The stack holds the values still waiting for a greater one to their right.' : 'There are no values, so there are no answers.', null);
      for (let i = 0; i < n; i++) {
        snap(0, `Next value is ${values[i]} at index ${i}.`, i, { [i]: 'active' });
        let popped = false;
        while (stack.length && values[stack[stack.length - 1]] < values[i]) {
          const top = stack.pop();
          ans[top] = values[i];
          popped = true;
          snap(2, `${values[top]} is smaller than ${values[i]}, so ${values[i]} is its next greater. Record it and pop.`, i, { [i]: 'active' }, { [top]: 'found' });
        }
        stack.push(i);
        snap(3, popped ? `Nothing left on the stack is smaller than ${values[i]}, so push its index: it waits for a greater value.` : `Nothing on the stack is smaller than ${values[i]}, so push its index: it waits for a greater value.`, i, { [i]: 'write' });
      }
      snap(4, `Done. Answers: ${ans.map((x) => (x === null ? 'null' : String(x))).join(', ') || 'none'}.`, null);
      return { frames, result: ans.slice() };
    },
    gen(r) {
      const k = Math.floor(r() * 9);
      return { values: H.ints(r, k, -9, 9) };
    },
    tests: [
      { input: { values: [2, 1, 2, 4, 3] }, expect: [4, 2, 4, null, null] },
      { input: { values: [] }, expect: [] },
      { input: { values: [7] }, expect: [null] },
      { input: { values: [3, 3, 3] }, expect: [null, null, null] },
    ],
  });

  /* ---------- LRU cache ---------- */
  A.add({
    id: 'lru-cache', name: 'LRU cache (least recently used)', domain: 'dsa', skill: 'dsa.linear', view: 'array', family: 'Caching',
    summary: 'A least-recently-used cache holds a fixed number of entries. When it is full and a new key arrives, the entry that was used least recently is evicted to make room. Every get and every put counts as a use and moves its key to the most-recent end. Many real caches pair a hash map, for fast lookup, with a doubly linked list, for fast reordering. This lab shows the keys as one row, least recent first, so the order is easy to see.',
    complexity: [['get and put', 'O(1) with a hash map plus a doubly linked list'], ['Space', 'O(capacity)']],
    code: ['get(k): if k is not cached, return miss (null)', '  otherwise move k to the most-recent end; return its value', 'put(k, v): if k is cached, update its value and move it to the most-recent end', '  otherwise, if full, evict the least-recent key; then insert k as the most recent', 'done: the cache holds the most recent keys'],
    inputs: [
      { key: 'ops', label: 'Operations (put K V, get K)', type: 'text', default: 'put 1 10, put 2 20, get 1, put 3 30, get 2', max: 120 },
      { key: 'capacity', label: 'Capacity (keys the cache holds)', type: 'int', default: '2', lo: 1, hi: 5 },
    ],
    presets: [
      { label: 'Recent use saves a key', values: { ops: 'put 1 1, put 2 2, get 1, put 3 3, get 2, get 1, get 3', capacity: '2' } },
      { label: 'Capacity one', values: { ops: 'put 1 5, put 2 6, get 1', capacity: '1' } },
    ],
    legend: { active: 'looked at', write: 'now most recent', removed: 'evicted' },
    run({ ops: text, capacity: cap }) {
      const p = readOps(text, { put: 2, get: 1 });
      if (p.error) return refuse(() => ({ rows: [{ label: 'Keys (least recent first)', cells: [] }, { label: 'Values', cells: [] }] }), `Cannot read the operations: ${p.error}. Write them like "put 1 10, get 1".`);
      const keys = [], vals = [], gets = [], frames = [];
      const snap = (line, note, hl) => frames.push({
        line, note,
        rows: [
          { label: 'Keys (least recent first)', cells: keys.slice(), hl: hl || {}, ptr: keys.length ? { lru: 0, mru: keys.length - 1 } : {} },
          { label: 'Values', cells: vals.slice(), hl: {} },
        ],
        side: [{ label: 'get answers so far', items: gets.map((x) => (x === null ? 'miss' : String(x))) }],
        vars: { held: keys.length, capacity: cap },
      });
      snap(-1, `A cache that holds ${cap} key${cap === 1 ? '' : 's'}. The row runs least recent first, so the left end is evicted first.`, null);
      p.ops.forEach((op, k) => {
        const n = k + 1, key = op.args[0];
        if (op.verb === 'get') {
          const at = keys.indexOf(key);
          snap(0, `Operation ${n}: get ${key}. ${at >= 0 ? `${key} is cached.` : `${key} is not cached.`}`, at >= 0 ? { [at]: 'active' } : null);
          if (at >= 0) {
            const v = vals[at];
            keys.splice(at, 1);
            vals.splice(at, 1);
            keys.push(key);
            vals.push(v);
            gets.push(v);
            snap(1, `Answer ${v}. ${key} is now the most recent key, so it moves to the back.`, { [keys.length - 1]: 'write' });
          } else {
            gets.push(null);
            snap(0, 'Answer: miss (null). The order does not change.', null);
          }
        } else {
          const v = op.args[1], at = keys.indexOf(key);
          if (at >= 0) {
            snap(2, `Operation ${n}: put ${key} ${v}. ${key} is cached, so update its value and mark it most recent.`, { [at]: 'active' });
            keys.splice(at, 1);
            vals.splice(at, 1);
            keys.push(key);
            vals.push(v);
            snap(2, `${key} now holds ${v} and sits at the most recent end.`, { [keys.length - 1]: 'write' });
          } else if (keys.length >= cap) {
            snap(3, `Operation ${n}: put ${key} ${v}. The cache is full, so evict the least recent key, ${keys[0]}.`, { 0: 'removed' });
            keys.shift();
            vals.shift();
            keys.push(key);
            vals.push(v);
            snap(3, `${key} is inserted at the most recent end with value ${v}.`, { [keys.length - 1]: 'write' });
          } else {
            snap(3, `Operation ${n}: put ${key} ${v}. There is room, so insert it as the most recent key.`);
            keys.push(key);
            vals.push(v);
            snap(3, `${key} is inserted at the most recent end with value ${v}.`, { [keys.length - 1]: 'write' });
          }
        }
      });
      snap(4, `Done. Answers to get: ${gets.map((x) => (x === null ? 'miss' : String(x))).join(', ') || 'none'}. Final order, least recent first: ${keys.join(', ') || 'empty'}.`, null);
      return { frames, result: { gets: gets.slice(), order: keys.slice() } };
    },
    gen(r) {
      const n = Math.floor(r() * 7), parts = [];
      for (let k = 0; k < n; k++) parts.push(r() < 0.5 ? `put ${Math.floor(r() * 5)} ${Math.floor(r() * 10)}` : `get ${Math.floor(r() * 5)}`);
      return { ops: parts.join(', '), capacity: 1 + Math.floor(r() * 3) };
    },
    tests: [
      { input: { ops: 'put 1 10, put 2 20, get 1, put 3 30, get 2', capacity: 2 }, expect: { gets: [10, null], order: [1, 3] } },
      { input: { ops: 'put 1 5, put 1 6, get 1', capacity: 1 }, expect: { gets: [6], order: [1] } },
      { input: { ops: '', capacity: 3 }, expect: { gets: [], order: [] } },
      { input: { ops: 'get 9', capacity: 1 }, expect: { gets: [null], order: [] } },
      { input: { ops: 'put 1 1, put 2 2, get 1, put 3 3, get 2, get 1, get 3', capacity: 2 }, expect: { gets: [1, null, 1, 3], order: [1, 3] } },
    ],
  });

  /* ---------- sparse matrix as triplets ---------- */
  // Reads "r c v, r c v" text into sorted triplets. Zero values are dropped; errors are reported as text.
  function readTriplets(text, rows, cols) {
    const list = [], seen = new Set();
    const parts = String(text == null ? '' : text).split(',').map((s) => s.trim()).filter((s) => s.length > 0);
    for (const part of parts) {
      const w = part.split(/\s+/);
      if (w.length !== 3 || !w.every((x) => /^-?\d+$/.test(x))) return { error: `"${part}" is not a triplet written as "row column value"` };
      const r = Number(w[0]), c = Number(w[1]), v = Number(w[2]);
      if (Math.abs(v) > 1000000000) return { error: `value ${w[2]} is outside -1000000000 to 1000000000` };
      if (r < 0 || r >= rows || c < 0 || c >= cols) return { error: `position (${r}, ${c}) is outside the ${rows} x ${cols} matrix` };
      const key = r + ',' + c;
      if (seen.has(key)) return { error: `position (${r}, ${c}) is given twice` };
      seen.add(key);
      if (v !== 0) list.push([r, c, v]);
    }
    list.sort((x, y) => x[0] - y[0] || x[1] - y[1]);
    return { list };
  }

  A.add({
    id: 'sparse-matrix', name: 'Sparse matrix as triplets (add two matrices)', domain: 'dsa', skill: 'dsa.linear', view: 'table', family: 'Sparse data',
    summary: 'A sparse matrix has mostly zeros, so storing every cell wastes space. A triplet list stores only the non-zero entries, each as (row, column, value). To add two matrices of the same size, merge their triplet lists. Both lists are first sorted row by row, so the merge walks each list once: equal positions are added together and a zero sum is dropped, and otherwise the earlier position is copied to the output. The work depends on the number of non-zero entries, not on the size of the grid.',
    complexity: [['Time', 'O(p + q) for the merge, for p and q stored entries (the sort first costs O(p log p + q log q))'], ['Space', 'O(p + q)']],
    code: ['sort A and B by (row, column); zero values are dropped', 'i = 0, j = 0; output = empty', 'while both lists have entries: compare A[i] and B[j] by (row, column)', '  same position: add the values; keep the sum unless it is zero', '  otherwise: take the entry with the smaller position', 'when one list runs out: copy the rest of the other', 'done: output is the sum, sorted row by row'],
    inputs: [
      { key: 'a', label: 'Matrix A triplets: row col value, ...', type: 'text', default: '0 0 5, 1 2 3, 2 2 7', max: 200 },
      { key: 'b', label: 'Matrix B triplets: row col value, ...', type: 'text', default: '0 0 -5, 1 0 4, 2 1 4, 2 2 1', max: 200 },
      { key: 'rows', label: 'Rows in both matrices', type: 'int', default: '3', lo: 1, hi: 6 },
      { key: 'cols', label: 'Columns in both matrices', type: 'int', default: '3', lo: 1, hi: 6 },
    ],
    presets: [
      { label: 'Entries cancel to zero', values: { a: '0 0 5', b: '0 0 -5', rows: '1', cols: '1' } },
      { label: 'Same position given twice (no answer)', values: { a: '1 1 2, 1 1 3', b: '0 0 1', rows: '2', cols: '2' } },
      { label: 'Position outside the matrix (no answer)', values: { a: '2 0 1', b: '', rows: '2', cols: '2' } },
    ],
    legend: { compare: 'being compared', write: 'written to output', miss: 'cancelled to zero' },
    run({ a: ta, b: tb, rows, cols }) {
      const cols4 = ['Step', 'A entry', 'B entry', 'Output'];
      const fa = readTriplets(ta, rows, cols), fb = readTriplets(tb, rows, cols);
      const fail = fa.error ? `A: ${fa.error}` : fb.error ? `B: ${fb.error}` : null;
      if (fail !== null) return refuse(() => ({ cols: cols4.slice(), rows: [] }), `Cannot add these matrices: ${fail}.`);
      const LA = fa.list, LB = fb.list, frames = [], trace = [], out = [];
      const fmt = (t) => (t ? `(${t[0]},${t[1]},${t[2]})` : '-');
      const snap = (line, note, hl, vars) => {
        const f = { line, note, cols: cols4.slice(), rows: trace.map((r) => r.slice()), hl: hl || {} };
        if (vars) f.vars = vars;
        frames.push(f);
      };
      snap(0, `A has ${LA.length} entr${LA.length === 1 ? 'y' : 'ies'} and B has ${LB.length}. Both are sorted row by row (row first, then column). Zero values have been dropped.`, null,
        { A: LA.map(fmt).join(' ') || 'none', B: LB.map(fmt).join(' ') || 'none' });
      let i = 0, j = 0, step = 0;
      while (i < LA.length || j < LB.length) {
        step++;
        const ea = i < LA.length ? LA[i] : null, eb = j < LB.length ? LB[j] : null;
        trace.push([String(step), fmt(ea), fmt(eb), '?']);
        const r = trace.length - 1;
        const cmp = ea && eb ? (ea[0] - eb[0]) || (ea[1] - eb[1]) : 0;
        const hlCmp = {};
        if (ea) hlCmp[`${r},1`] = 'compare';
        if (eb) hlCmp[`${r},2`] = 'compare';
        let compareNote;
        if (ea && eb) {
          if (cmp === 0) compareNote = `A and B both have an entry at (${ea[0]},${ea[1]}), so their values combine.`;
          else if (cmp < 0) compareNote = `A's position (${ea[0]},${ea[1]}) comes first in row-major order (row first, then column).`;
          else compareNote = `B's position (${eb[0]},${eb[1]}) comes first in row-major order (row first, then column).`;
        } else if (ea) compareNote = 'B has no entries left, so the next entry of A is copied.';
        else compareNote = 'A has no entries left, so the next entry of B is copied.';
        snap(2, compareNote, hlCmp);
        let outEntry = null, line, note, advA = false, advB = false;
        if (ea && eb && cmp === 0) {
          const s = ea[2] + eb[2];
          advA = true;
          advB = true;
          if (s !== 0) outEntry = [ea[0], ea[1], s];
          line = 3;
          note = s === 0 ? `${ea[2]} + ${eb[2]} = 0, so the position cancels and is dropped.` : `${ea[2]} + ${eb[2]} = ${s}, so write (${ea[0]},${ea[1]},${s}) to the output.`;
        } else if (ea && eb) {
          line = 4;
          if (cmp < 0) { outEntry = ea; advA = true; note = `Copy ${fmt(ea)} to the output and move on in A.`; }
          else { outEntry = eb; advB = true; note = `Copy ${fmt(eb)} to the output and move on in B.`; }
        } else if (ea) {
          line = 5;
          outEntry = ea; advA = true;
          note = `B is used up, so copy the rest of A: ${fmt(ea)}.`;
        } else {
          line = 5;
          outEntry = eb; advB = true;
          note = `A is used up, so copy the rest of B: ${fmt(eb)}.`;
        }
        trace[r][3] = outEntry ? fmt(outEntry) : 'dropped';
        if (outEntry) out.push(outEntry.slice());
        if (advA) i++;
        if (advB) j++;
        snap(line, note, { [`${r},3`]: outEntry ? 'write' : 'miss' });
      }
      snap(6, out.length ? `Done. The sum has ${out.length} entr${out.length === 1 ? 'y' : 'ies'}: ${out.map(fmt).join(' ')}.` : 'Done. The sum has no entries: every position cancelled or the matrices were empty.', {});
      return { frames, result: out };
    },
    gen(r) {
      const rows = 1 + Math.floor(r() * 4), cols = 1 + Math.floor(r() * 4);
      const one = () => {
        const t = [];
        for (let i = 0; i < rows; i++) {
          for (let j = 0; j < cols; j++) {
            if (r() < 0.35) {
              let v = Math.floor(r() * 11) - 5;
              if (v === 0) v = 3;
              t.push(`${i} ${j} ${v}`);
            }
          }
        }
        return t.join(', ');
      };
      return { a: one(), b: one(), rows, cols };
    },
    tests: [
      { input: { a: '0 0 5, 1 2 3, 2 2 7', b: '0 0 -5, 1 0 4, 2 1 4, 2 2 1', rows: 3, cols: 3 }, expect: [[1, 0, 4], [1, 2, 3], [2, 1, 4], [2, 2, 8]] },
      { input: { a: '0 0 5, 1 2 3', b: '0 0 -5, 2 1 4', rows: 3, cols: 3 }, expect: [[1, 2, 3], [2, 1, 4]] },
      { input: { a: '', b: '', rows: 2, cols: 2 }, expect: [] },
      { input: { a: '1 1 2', b: '1 1 3', rows: 2, cols: 2 }, expect: [[1, 1, 5]] },
      { input: { a: '2 0 1', b: '', rows: 2, cols: 2 }, expect: null },
    ],
  });
})();

/* Algorithm Lab, group "compilers". Contract: docs/ALGO_BRIEF.md. Specification: docs/algo_specs/compilers.md.
   Nine entries: maximal-munch-lexer, nfa-to-dfa, dfa-minimization, recursive-descent, ll1-first-follow,
   lr0-items, three-address-code, liveness-analysis, regex-backtracking-blowup. */
(function () {
  'use strict';
  const A = (typeof window !== 'undefined' ? window : globalThis).NXALGO;
  const { H } = A;

  /* ---------- shared helpers ---------- */
  const isNT = (s) => /^[A-Z]$/.test(s);
  const cmp = (x, y) => (x < y ? -1 : x > y ? 1 : 0);
  const sortedSet = (it) => [...new Set(it)].sort(cmp);
  const numSort = (arr) => arr.slice().sort((x, y) => x - y);
  const setText = (arr) => '{' + arr.join(', ') + '}';
  const sameSet = (a, b) => a.size === b.size && [...a].every((x) => b.has(x));
  const plainErr = (note) => [
    { line: -1, note: 'Read the input first.', cols: [], rows: [] },
    { line: 0, note, cols: [], rows: [] },
  ];

  /* grammar text shared by ll1-first-follow and lr0-items: "E -> T X; X -> + T X | eps; ..." */
  function parseGrammar(text) {
    const lines = String(text).split(/[;\n]/).map((s) => s.trim()).filter(Boolean);
    if (!lines.length) return null;
    const prods = [], nts = [];
    for (const ln of lines) {
      const m = /^([A-Z])\s*->\s*(.+)$/.exec(ln);
      if (!m) return null;
      if (!nts.includes(m[1])) nts.push(m[1]);
      for (const alt of m[2].split('|')) {
        const syms = alt.trim().split(/\s+/).filter(Boolean);
        if (!syms.length) return null;
        if (syms.includes('eps') && syms.length > 1) return null;
        if (syms.includes('$')) return null;
        prods.push({ lhs: m[1], rhs: syms[0] === 'eps' ? [] : syms });
      }
    }
    for (const p of prods) for (const x of p.rhs) if (isNT(x) && !nts.includes(x)) return null;
    const terms = sortedSet([...prods.flatMap((p) => p.rhs).filter((x) => !isNT(x)), '$']);
    return { prods, nts, terms };
  }
  const rhsText = (p) => (p.rhs.length ? p.rhs.join(' ') : 'eps');
  const pTxt = (p) => `${p.lhs} -> ${rhsText(p)}`;

  /* FIRST of a sequence; 'eps' is included when every symbol can vanish */
  function firstOf(seq, FIRST) {
    const out = new Set();
    for (const x of seq) {
      if (!isNT(x)) { out.add(x); return out; }
      for (const t of FIRST[x]) if (t !== 'eps') out.add(t);
      if (!FIRST[x].has('eps')) return out;
    }
    out.add('eps');
    return out;
  }

  /* random grammar for gen(): nonterminals A, B, C (start A), alternatives of 0 to 2 symbols */
  function genGrammar(r, count) {
    const nts = 'ABC'.slice(0, count).split('');
    const syms = [...nts, 'a', 'b'];
    const rules = nts.map((X) => {
      const k = 1 + Math.floor(r() * 2);
      const alts = [];
      for (let j = 0; j < k; j++) {
        const len = Math.floor(r() * 3);
        if (!len) alts.push('eps');
        else {
          const xs = [];
          for (let q = 0; q < len; q++) xs.push(syms[Math.floor(r() * syms.length)]);
          alts.push(xs.join(' '));
        }
      }
      return `${X} -> ${alts.join(' | ')}`;
    });
    return rules.join('; ');
  }

  /* ================= 1. maximal munch lexer ================= */
  const OPS = ['==', '<=', '>=', '!=', '=', '<', '>', '+', '-', '*', '/', '(', ')'];
  const LEX = [
    { name: 'keyword if', type: 'if', lit: 'if' },
    { name: 'keyword while', type: 'while', lit: 'while' },
    { name: 'keyword return', type: 'return', lit: 'return' },
    { name: 'identifier', type: 'id', re: /[A-Za-z_][A-Za-z0-9_]*/y },
    { name: 'integer', type: 'int', re: /[0-9]+/y },
    ...OPS.map((o) => ({ name: 'operator ' + o, type: o, lit: o })),
  ];
  function lexMatch(r, src, p) {
    if (r.lit != null) return src.startsWith(r.lit, p) ? r.lit.length : 0;
    r.re.lastIndex = p;
    const m = r.re.exec(src);
    return m ? m[0].length : 0;
  }

  A.add({
    id: 'maximal-munch-lexer', name: 'Lexing with maximal munch', domain: 'prog', skill: 'prog.paradigms', view: 'array', family: 'Lexing',
    summary: 'Split source text into tokens, the smallest meaningful pieces such as a name, a number or an operator. At each position, try every rule and keep the longest match. This rule is called maximal munch, and it is why <= is read as one token and not as < followed by =, and why iffy is one name even though it starts with if. When two rules match the same length, the rule listed first wins, so the keyword if beats the name rule. A character that no rule matches stops the lexer with an error, and the tokens found so far are kept.',
    complexity: [['Time', 'O(n) for n characters, because the token table has a fixed size'], ['Space', 'O(n) for the token list'], ['Rule', 'longest match wins; on a tie the rule listed first wins']],
    code: [
      'pos = 0; tokens = []',
      'while pos < length of source:',
      '  if source[pos] is a space: skip it; continue',
      '  m = length of the match of each rule at pos (table order)',
      '  best = largest m; a tie keeps the rule listed first',
      '  if best = 0: stop with an error at pos',
      '  emit the token; pos = pos + best',
      'done: tokens, and the error if there is one',
    ],
    inputs: [{ key: 'src', label: 'Source text', type: 'text', default: 'if iffy<=10 return x', max: 40 }],
    presets: [
      { label: 'Longest match wins', values: { src: 'a<==b' } },
      { label: 'Keyword or name?', values: { src: 'iffy if' } },
      { label: 'Stops at a bad character', values: { src: 'x ! 1' } },
    ],
    legend: { active: 'position now', compare: 'candidate match', done: 'emitted token', miss: 'error' },
    run({ src }) {
      const frames = [], tokens = [];
      const n = src.length;
      let error = null, pos = 0;
      const cells = () => [...src].map((c) => (c === ' ' ? null : c));
      const side = () => [{ label: 'Tokens so far', items: tokens.map((t) => (t[0] === t[1] ? t[1] : `${t[0]} ${t[1]}`)) }];
      const frame = (line, note, hl, at) => frames.push({ line, note, rows: [{ label: 'source', cells: cells(), hl: hl || {}, ptr: at == null ? {} : { pos: at } }], side: side() });
      const span = (p, len, kind) => { const h = {}; for (let k = p; k < p + len; k++) h[k] = kind; return h; };

      frame(0, n ? `Read the source from left to right. Position 0 holds "${src[0]}".` : 'The source is empty, so there are no tokens.', {}, n ? 0 : null);
      while (pos < n) {
        const c = src[pos];
        if (c === ' ') {
          frame(2, `Position ${pos} is a space. A space is never part of a token, so skip it.`, {}, pos);
          pos++;
          continue;
        }
        const matches = LEX.map((r) => ({ r, m: lexMatch(r, src, pos) }));
        const hits = matches.filter((x) => x.m > 0);
        const listTxt = hits.length ? hits.map((x) => `${x.r.name} (${x.m})`).join(', ') : 'no rule';
        frame(3, `At position ${pos}, the rules that match are: ${listTxt}.`, { [pos]: 'active' }, pos);
        if (!hits.length) {
          error = { at: pos, char: c };
          frame(5, `"${c}" starts no token, so stop here and report it.`, { [pos]: 'miss' }, pos);
          break;
        }
        let best = 0, win = null;
        for (const x of matches) if (x.m > best) { best = x.m; win = x.r; }
        const lex = src.slice(pos, pos + best);
        const tie = hits.filter((x) => x.m === best).length > 1;
        frame(4, `The longest match is "${lex}" (${win.name}, ${best} ${best === 1 ? 'character' : 'characters'}).${tie ? ' Another rule matches that length too, but the rule listed first wins ties.' : ''}`, span(pos, best, 'compare'), pos);
        tokens.push([win.type, lex, pos]);
        frame(6, `Emit "${lex}" as ${win.name}, then move to position ${pos + best}.`, span(pos, best, 'done'), pos + best);
        pos += best;
      }
      frame(7, error ? `Stopped with an error at position ${error.at}. The tokens found so far are kept.` : `Done: ${tokens.length} tokens and no errors.`, {}, null);
      return { frames, result: { tokens, error } };
    },
    gen(r) {
      const AL = 'if x1=<>+-*/() 2';
      const k = Math.floor(r() * 13);
      let s = '';
      for (let i = 0; i < k; i++) s += AL[Math.floor(r() * AL.length)];
      return { src: s };
    },
    tests: [
      { input: { src: 'x1<=10' }, expect: { tokens: [['id', 'x1', 0], ['<=', '<=', 2], ['int', '10', 4]], error: null } },
      { input: { src: 'iffy if' }, expect: { tokens: [['id', 'iffy', 0], ['if', 'if', 5]], error: null } },
      { input: { src: 'a ! b' }, expect: { tokens: [['id', 'a', 0]], error: { at: 2, char: '!' } } },
      { input: { src: '' }, expect: { tokens: [], error: null } },
      { input: { src: 'a<==b' }, expect: { tokens: [['id', 'a', 0], ['<=', '<=', 1], ['=', '=', 3], ['id', 'b', 4]], error: null } },
    ],
  });

  /* ================= 2. NFA to DFA (Thompson, then subset construction) ================= */
  function parseRe(src) {
    let i = 0;
    const bad = () => { throw new Error('bad pattern'); };
    const atom = () => {
      const c = src[i];
      if (c === 'a' || c === 'b') { i++; return { op: 'sym', c }; }
      if (c === '(') { i++; const e = expr(); if (src[i] !== ')') bad(); i++; return e; }
      return bad();
    };
    const factor = () => { let a = atom(); while (src[i] === '*') { i++; a = { op: 'star', x: a }; } return a; };
    const term = () => {
      const fs = [];
      while (src[i] === 'a' || src[i] === 'b' || src[i] === '(') fs.push(factor());
      if (!fs.length) bad();
      return fs.length === 1 ? fs[0] : { op: 'cat', xs: fs };
    };
    function expr() {
      const alts = [term()];
      while (src[i] === '|') { i++; alts.push(term()); }
      return alts.length === 1 ? alts[0] : { op: 'alt', xs: alts };
    }
    try {
      if (!src.length) return null;
      const t = expr();
      return i === src.length ? t : null;
    } catch (e) {
      return null;
    }
  }
  function genRe(r) {
    const atom = (d) => {
      if (d < 2 && r() < 0.25) return '(' + expr(d + 1) + ')';
      return r() < 0.5 ? 'a' : 'b';
    };
    const factor = (d) => atom(d) + (r() < 0.2 ? '*' : '');
    const term = (d) => { let s = factor(d); if (r() < 0.5) s += factor(d); return s; };
    const expr = (d) => { let s = term(d); if (r() < 0.3) s += '|' + term(d); return s; };
    let s = expr(0);
    if (s.length > 12) s = 'ab';
    return s;
  }

  A.add({
    id: 'nfa-to-dfa', name: 'NFA to DFA (subset construction)', domain: 'auto', skill: 'auto.regex', view: 'graph', family: 'Regular languages',
    summary: 'Turn a regular expression into a deterministic finite automaton (DFA) in two steps. Thompson\'s construction first builds a nondeterministic automaton (NFA) with one start state and one accept state for each piece of the pattern, joined by empty arrows. The subset construction then runs that NFA on whole sets of states: each DFA state is the set of NFA states the input could be in, so the DFA never has to guess. The result is a table with one row per DFA state and one column per letter, which a program can run one character at a time.',
    complexity: [['Thompson construction', 'O(m) NFA states for a pattern of m letters and operators'], ['Subset construction', 'up to 2^k DFA states for k NFA states; each state is worked out once'], ['Output', 'deterministic: states are named by their sorted NFA-state sets']],
    code: [
      'build the NFA of the pattern by Thompson\'s rules (states numbered as created)',
      'closure(S): every state reachable from S by eps arrows alone',
      'start = closure({NFA start}); queue = [start]',
      'pop X from the front of the queue',
      'for c in a, b: M = the NFA states that X reaches on c',
      'if M is empty: X has no c-arrow',
      'else Y = closure(M); name Y by its sorted states; queue Y if new; X -c-> Y',
      'done: a DFA state accepts when its set holds the NFA accept state',
    ],
    inputs: [{ key: 'regex', label: 'Pattern (letters a and b, |, *, parentheses)', type: 'text', default: '(a|b)*abb', max: 12 }],
    presets: [
      { label: 'Classic (a|b)*abb', values: { regex: '(a|b)*abb' } },
      { label: 'Concatenation ab', values: { regex: 'ab' } },
      { label: 'Invalid: unmatched )', values: { regex: 'a)b' } },
    ],
    legend: { active: 'current', done: 'accept or end', visited: 'processed', frontier: 'waiting' },
    run({ regex }) {
      const frames = [];
      const ast = parseRe(regex);
      if (!ast) {
        const empty = { nodes: [], edges: [], directed: true };
        return {
          frames: [
            { line: -1, note: 'Read the pattern first.', ...empty },
            { line: 0, note: 'That is not a valid pattern. A valid pattern is not empty, has no empty option such as "a|", and has every ( matched by a ).', ...empty },
          ],
          result: null,
        };
      }
      let next = 0;
      const trans = [];
      const nodesNow = () => Array.from({ length: next }, (_, k) => ({ id: String(k), label: String(k) }));
      const edgesNow = () => trans.map(([f, t, c]) => [String(f), String(t), c]);
      const nfaFrame = (note, s, t) => frames.push({ line: 0, note, nodes: nodesNow(), edges: edgesNow(), directed: true, weighted: true, nodeHl: { [String(s)]: 'active', [String(t)]: 'done' } });

      function build(nd) {
        if (nd.op === 'sym') {
          const s = next++, t = next++;
          trans.push([s, t, nd.c]);
          nfaFrame(`A letter ${nd.c} becomes two states joined by an arrow labelled ${nd.c}.`, s, t);
          return { s, t };
        }
        if (nd.op === 'cat') {
          let cur = null;
          for (const x of nd.xs) {
            const f = build(x);
            if (cur) { trans.push([cur.t, f.s, 'eps']); cur = { s: cur.s, t: f.t }; } else cur = f;
          }
          return cur;
        }
        if (nd.op === 'alt') {
          const fs = nd.xs.map(build);
          const s = next++, t = next++;
          fs.forEach((f) => { trans.push([s, f.s, 'eps']); trans.push([f.t, t, 'eps']); });
          nfaFrame(`Join the ${fs.length} options with a new start state and a new accept state, using eps arrows.`, s, t);
          return { s, t };
        }
        const f = build(nd.x);
        const s = next++, t = next++;
        trans.push([s, f.s, 'eps'], [s, t, 'eps'], [f.t, f.s, 'eps'], [f.t, t, 'eps']);
        nfaFrame('Wrap the starred part in a new start and accept state. The arrows allow zero repeats or many.', s, t);
        return { s, t };
      }
      const top = build(ast);
      const acc = top.t;
      const nfaStates = next;

      const closure = (set) => {
        const seen = new Set(set), stack = [...set];
        while (stack.length) {
          const x = stack.pop();
          trans.forEach(([f, t, c]) => { if (f === x && c === 'eps' && !seen.has(t)) { seen.add(t); stack.push(t); } });
        }
        return numSort([...seen]);
      };
      const move = (set, c) => numSort([...new Set(trans.filter(([f, , cc]) => cc === c && set.includes(f)).map(([, t]) => t))]);
      const nameOf = (set) => '{' + set.join(',') + '}';

      const states = [], idx = {}, edges = [];
      const addState = (set) => {
        const nm = nameOf(set);
        if (idx[nm] === undefined) { idx[nm] = states.length; states.push({ name: nm, set, a: null, b: null }); }
        return nm;
      };
      const addEdge = (u, v, c) => {
        const e = edges.find((x) => x[0] === u && x[1] === v);
        if (e) e[2] = e[2] + ',' + c; else edges.push([u, v, c]);
      };
      const dfaFrame = (line, note, cur) => frames.push({
        line, note,
        nodes: states.map((s, k) => ({ id: s.name, label: 'D' + k })),
        edges: edges.map((e) => e.slice()),
        directed: true, weighted: true,
        nodeHl: Object.fromEntries(states.map((s, k) => [s.name, k === cur ? 'active' : k < cur ? 'visited' : 'frontier'])),
        nodeLabel: Object.fromEntries(states.map((s) => [s.name, s.name + (s.set.includes(acc) ? ' (accept)' : '')])),
      });

      const start0 = closure([top.s]);
      addState(start0);
      dfaFrame(2, `Close the NFA start state ${top.s} under eps arrows. The set ${nameOf(start0)} is the DFA start state.`, 0);
      for (let q = 0; q < states.length; q++) {
        const X = states[q];
        dfaFrame(3, `Take ${X.name} from the queue. Those NFA states are all active at once.`, q);
        for (const c of ['a', 'b']) {
          const M = move(X.set, c);
          if (!M.length) {
            X[c] = null;
            dfaFrame(5, `No NFA state in ${X.name} moves on ${c}, so there is no ${c}-arrow from it.`, q);
            continue;
          }
          const Y = closure(M), yn = nameOf(Y);
          const isNew = idx[yn] === undefined;
          addState(Y);
          X[c] = yn;
          addEdge(X.name, yn, c);
          dfaFrame(6, `On ${c}, ${X.name} reaches ${nameOf(M)}. Closed under eps, that is ${yn}${isNew ? ', a new state, so queue it' : ', an existing state'}.`, q);
        }
      }
      dfaFrame(7, `Done: ${states.length} DFA states from ${nfaStates} NFA states. Accept states contain the NFA accept state ${acc}. Some of these states may be equivalent; the DFA minimisation entry merges such states.`, states.length);
      return {
        frames,
        result: { nfaStates, dfa: states.map((s) => ({ name: s.name, accept: s.set.includes(acc), a: s.a, b: s.b })) },
      };
    },
    gen(r) { return { regex: genRe(r) }; },
    tests: [
      { input: { regex: 'a' }, expect: { nfaStates: 2, dfa: [{ name: '{0}', accept: false, a: '{1}', b: null }, { name: '{1}', accept: true, a: null, b: null }] } },
      { input: { regex: 'a*' }, expect: { nfaStates: 4, dfa: [{ name: '{0,2,3}', accept: true, a: '{0,1,3}', b: null }, { name: '{0,1,3}', accept: true, a: '{0,1,3}', b: null }] } },
      { input: { regex: 'a|b' }, expect: { nfaStates: 6, dfa: [{ name: '{0,2,4}', accept: false, a: '{1,5}', b: '{3,5}' }, { name: '{1,5}', accept: true, a: null, b: null }, { name: '{3,5}', accept: true, a: null, b: null }] } },
      { input: { regex: 'ab' }, expect: { nfaStates: 4, dfa: [{ name: '{0}', accept: false, a: '{1,2}', b: null }, { name: '{1,2}', accept: false, a: null, b: '{3}' }, { name: '{3}', accept: true, a: null, b: null }] } },
      { input: { regex: 'a|' }, expect: null },
    ],
  });

  /* ================= 3. DFA minimisation (Moore partition refinement) ================= */
  function parseDfa(trans, start, accept) {
    const delta = {}, names = new Set();
    const parts = String(trans).split(',').map((s) => s.trim()).filter(Boolean);
    for (const p of parts) {
      const t = p.split(/\s+/);
      if (t.length !== 3 || (t[1] !== 'a' && t[1] !== 'b')) return null;
      const key = t[0] + '|' + t[1];
      if (delta[key] !== undefined) return null;
      delta[key] = t[2];
      names.add(t[0]);
      names.add(t[2]);
    }
    const st = String(start).trim();
    if (!st || /\s/.test(st)) return null;
    names.add(st);
    const acc = new Set(String(accept).split(/\s+/).filter(Boolean));
    acc.forEach((x) => names.add(x));
    for (const s of names) if (delta[s + '|a'] === undefined || delta[s + '|b'] === undefined) return null;
    return { delta, start: st, acc };
  }

  A.add({
    id: 'dfa-minimization', name: 'DFA minimisation (partition refinement)', domain: 'auto', skill: 'auto.regex', view: 'table', family: 'Regular languages',
    summary: 'Find the smallest DFA that accepts the same strings. First drop the states that cannot be reached from the start. Then start with two classes, accepting and non-accepting, and keep splitting a class whenever two of its states go to different classes on some letter. Two states that never split are equivalent, and each final class becomes one state of the minimal machine. This is Moore\'s partition refinement. The table shows each state with its class and the classes its two arrows reach.',
    complexity: [['Time', 'O(k * n) for n states and k refinement rounds, at most n rounds'], ['Space', 'O(n) for the class labels'], ['Result', 'the number of states and the classes of equivalent states']],
    code: [
      'remove unreachable states; start with the accepting and non-accepting classes',
      'repeat:',
      '  signature of a state = (its class, class of its a-target, class of its b-target)',
      '  split each class by signature; if no class splits, stop',
      'done: each final class is one state of the minimal DFA',
    ],
    inputs: [
      { key: 'trans', label: 'Transitions ("from a to, from b to", comma separated)', type: 'text', default: '0 a 1, 0 b 3, 1 a 2, 1 b 4, 2 a 0, 2 b 5, 3 a 4, 3 b 0, 4 a 5, 4 b 1, 5 a 3, 5 b 2', max: 200 },
      { key: 'start', label: 'Start state', type: 'text', default: '0', max: 8 },
      { key: 'accept', label: 'Accepting states (space separated)', type: 'text', default: '0 3', max: 60 },
    ],
    presets: [
      { label: 'Redundant copies', values: {} },
      { label: 'Two states merge', values: { trans: 'A a B, A b C, B a B, B b D, C a B, C b C, D a B, D b C', start: 'A', accept: 'C D' } },
      { label: 'Unreachable states', values: { trans: 'p a p, p b p, q a r, q b r, r a q, r b q', start: 'p', accept: 'p q r' } },
    ],
    legend: { pivot: 'splitting class', active: 'state being checked' },
    run({ trans, start, accept }) {
      const frames = [];
      const D = parseDfa(trans, start, accept);
      if (!D) return { frames: plainErr('This automaton is not valid: every state needs exactly one a-arrow and one b-arrow, and no state may have two arrows on the same letter.'), result: null };
      const reach = new Set([D.start]), stack = [D.start];
      while (stack.length) {
        const s = stack.pop();
        for (const c of ['a', 'b']) {
          const t = D.delta[s + '|' + c];
          if (!reach.has(t)) { reach.add(t); stack.push(t); }
        }
      }
      const R = sortedSet([...reach]);
      const tgt = (s, c) => D.delta[s + '|' + c];
      const canon = (keyOf) => {
        const id = {}, seenKey = {};
        let k = 0;
        for (const s of R) {
          const key = keyOf(s);
          if (seenKey[key] === undefined) seenKey[key] = k++;
          id[s] = seenKey[key];
        }
        return { id, count: k };
      };
      const tableOf = (P, hl) => ({
        cols: ['class', 'on a', 'on b'],
        rows: R.map((s) => [P.id[s], P.id[tgt(s, 'a')], P.id[tgt(s, 'b')]]),
        rowLabels: R.slice(), corner: 'state', hl: hl || {},
      });
      const splitNote = (P, Q) => {
        for (const s of R) for (const t of R) {
          if (s < t && P.id[s] === P.id[t] && Q.id[s] !== Q.id[t]) return `${s} and ${t} share a class, but their arrows reach different classes, so they part.`;
        }
        return '';
      };

      let P = canon((s) => (D.acc.has(s) ? 'accepting' : 'non-accepting'));
      frames.push(Object.assign({ line: 0, note: `Reachable states: ${R.join(', ')}. Start with the accepting and non-accepting classes: ${P.count} classes.` }, tableOf(P)));
      let rounds = 0;
      for (;;) {
        rounds++;
        for (const s of R) {
          frames.push(Object.assign({
            line: 2,
            note: `Round ${rounds}, state ${s}: class ${P.id[s]}, a-arrow to class ${P.id[tgt(s, 'a')]}, b-arrow to class ${P.id[tgt(s, 'b')]}.`,
          }, tableOf(P, { [R.indexOf(s) + ',0']: 'active' })));
        }
        const Q = canon((s) => `${P.id[s]}|${P.id[tgt(s, 'a')]}|${P.id[tgt(s, 'b')]}`);
        if (Q.count === P.count) {
          frames.push(Object.assign({ line: 3, note: `Round ${rounds} splits nothing, so the ${P.count} classes are final.` }, tableOf(P)));
          break;
        }
        frames.push(Object.assign({ line: 3, note: `Round ${rounds} splits ${P.count} classes into ${Q.count}. ${splitNote(P, Q)}` }, tableOf(Q)));
        P = Q;
      }
      const classes = [];
      for (let k = 0; k < P.count; k++) classes.push(R.filter((s) => P.id[s] === k));
      frames.push(Object.assign({ line: 4, note: `Minimal DFA: ${P.count} states. ${classes.map((c) => setText(c)).join(' ')}.` }, tableOf(P)));
      return { frames, result: { count: P.count, classes, rounds } };
    },
    gen(r) {
      const n = 2 + Math.floor(r() * 4);
      const names = [];
      for (let i = 0; i < n; i++) names.push('q' + i);
      const items = [];
      for (const s of names) {
        items.push(`${s} a ${names[Math.floor(r() * n)]}`);
        items.push(`${s} b ${names[Math.floor(r() * n)]}`);
      }
      const acc = names.filter(() => r() < 0.5);
      return { trans: items.join(', '), start: 'q0', accept: acc.join(' ') };
    },
    tests: [
      { input: { trans: '0 a 1, 0 b 3, 1 a 2, 1 b 4, 2 a 0, 2 b 5, 3 a 4, 3 b 0, 4 a 5, 4 b 1, 5 a 3, 5 b 2', start: '0', accept: '0 3' }, expect: { count: 3, classes: [['0', '3'], ['1', '4'], ['2', '5']], rounds: 2 } },
      { input: { trans: 's a s, s b s', start: 's', accept: '' }, expect: { count: 1, classes: [['s']], rounds: 1 } },
      { input: { trans: 'p a p, p b p, q a r, q b r, r a q, r b q', start: 'p', accept: 'p q r' }, expect: { count: 1, classes: [['p']], rounds: 1 } },
      { input: { trans: 'x a y, x b x, y a x', start: 'x', accept: '' }, expect: null },
      { input: { trans: 'A a B, A b C, B a B, B b D, C a B, C b C, D a B, D b C', start: 'A', accept: 'C D' }, expect: { count: 2, classes: [['A', 'B'], ['C', 'D']], rounds: 1 } },
    ],
  });

  /* ================= 4. recursive descent: arithmetic to prefix tree and value ================= */
  function lexArith(src) {
    const out = [];
    let i = 0;
    while (i < src.length) {
      const c = src[i];
      if (c === ' ') { i++; continue; }
      if (c >= '0' && c <= '9') {
        let j = i;
        while (j < src.length && src[j] >= '0' && src[j] <= '9') j++;
        out.push({ k: 'num', v: Number(src.slice(i, j)) });
        i = j;
        continue;
      }
      if ('+-*/()'.includes(c)) { out.push({ k: 'op', v: c }); i++; continue; }
      return null;
    }
    return out;
  }

  A.add({
    id: 'recursive-descent', name: 'Recursive descent parsing of arithmetic', domain: 'prog', skill: 'prog.paradigms', view: 'tree', family: 'Parsing',
    summary: 'Parse arithmetic by giving each precedence level its own function. expr reads + and -, term reads * and /, and factor reads a number or a parenthesised expression. Each level calls the level below it, so * and / group before + and -: in 2 + 3 * 4 the product is built first. Loops make the operators left-associative, so 8 - 3 - 2 means (8 - 3) - 2. The tree is built as the parse goes, and the frames show each node the moment it is made.',
    complexity: [['Time', 'O(n) for n tokens: each token is read once'], ['Space', 'O(n) for the tree and the call stack, which grows with parenthesis depth'], ['Output', 'the tree in prefix form and its value, rounded to 2 decimals']],
    code: [
      'expr():  left = term()',
      '         while the next token is + or -:',
      '           take it; right = term(); left = node(op, left, right)',
      '         return left',
      'term():  left = factor()',
      '         while the next token is * or /:',
      '           take it; right = factor(); left = node(op, left, right)',
      '         return left',
      'factor(): if the next token is a number: take it; return a leaf',
      '          if the next token is (: take it; e = expr(); expect ); return e',
      '          otherwise: syntax error',
      'done: prefix form of the tree and its value',
    ],
    inputs: [{ key: 'expr', label: 'Expression', type: 'text', default: '2 + 3 * (4 - 1)', max: 40 }],
    presets: [
      { label: 'Precedence', values: { expr: '2 + 3 * 4' } },
      { label: 'Left to right', values: { expr: '8 - 3 - 2' } },
      { label: 'Division by zero', values: { expr: '4 / (2 - 2)' } },
    ],
    run({ expr: text }) {
      const frames = [];
      const toks = lexArith(text);
      const nodes = [];
      let i = 0;
      const byId = (id) => nodes[Number(id.slice(1))];
      const pre = (id) => { const x = byId(id); return x.children.length ? [x.label, pre(x.children[0]), pre(x.children[1])].join(' ') : x.label; };
      const left = () => (toks ? toks.slice(i).map((t) => (t.k === 'num' ? String(t.v) : t.v)) : []);
      const snap = (line, note, root) => frames.push({
        line, note,
        root: root == null ? null : root,
        nodes: nodes.map((x) => ({ id: x.id, label: x.label, children: x.children.slice() })),
        hl: root == null ? {} : { [root]: 'done' },
        side: [{ label: 'Still to read', items: left() }],
      });
      const newNode = (label, children) => { const id = 'n' + nodes.length; nodes.push({ id, label, children }); return id; };
      const peekOp = () => (toks && i < toks.length && toks[i].k === 'op' ? toks[i].v : null);
      const fail = () => { throw new Error('syntax'); };
      function expr() {
        let lf = term();
        while (peekOp() === '+' || peekOp() === '-') {
          const op = toks[i++].v;
          const rt = term();
          lf = newNode(op, [lf, rt]);
          snap(2, `Combine the two parts with ${op}. The tree so far gives ${pre(lf)}.`, lf);
        }
        return lf;
      }
      function term() {
        let lf = factor();
        while (peekOp() === '*' || peekOp() === '/') {
          const op = toks[i++].v;
          const rt = factor();
          lf = newNode(op, [lf, rt]);
          snap(6, `${op === '*' ? '*' : '/'} binds tighter than + and -, so this node is built before any + or -: ${pre(lf)}.`, lf);
        }
        return lf;
      }
      function factor() {
        const t = toks[i];
        if (t && t.k === 'num') {
          i++;
          const id = newNode(String(t.v), []);
          snap(8, `Read the number ${t.v} and make it a leaf.`, id);
          return id;
        }
        if (t && t.k === 'op' && t.v === '(') {
          i++;
          snap(9, 'Open a parenthesised group. Its inside is read first, by a full expr() call, so its operators are not mixed with the outside ones.', nodes.length ? 'n' + (nodes.length - 1) : null);
          const e = expr();
          const close = toks[i];
          if (!(close && close.k === 'op' && close.v === ')')) fail();
          i++;
          return e;
        }
        return fail();
      }

      snap(0, 'Start with expr(), which reads the whole text as one expression. The tree grows as numbers and operators are read.', null);
      if (!toks) {
        frames.push({ line: 10, note: 'A character here is neither a digit nor an operator, so the text is rejected.', root: null, nodes: [], hl: {}, side: [] });
        return { frames, result: null };
      }
      let root = null;
      try {
        root = expr();
        if (i !== toks.length) fail();
      } catch (e) {
        frames.push({ line: 10, note: 'The next token does not fit the grammar here, so the text is rejected and there is no tree.', root: null, nodes: [], hl: {}, side: [{ label: 'Still to read', items: left() }] });
        return { frames, result: null };
      }
      const ev = (id) => {
        const x = byId(id);
        if (!x.children.length) return Number(x.label);
        const l = ev(x.children[0]), r = ev(x.children[1]);
        if (l === null || r === null) return null;
        if (x.label === '+') return l + r;
        if (x.label === '-') return l - r;
        if (x.label === '*') return l * r;
        return r === 0 ? null : l / r;
      };
      const v = ev(root);
      if (v === null) {
        snap(11, 'The tree divides by zero somewhere, so there is no value. The answer is null.', root);
        return { frames, result: null };
      }
      const value = Math.round(v * 100) / 100;
      snap(11, `Done. The prefix form is ${pre(root)} and the value is ${value}.`, root);
      return { frames, result: { prefix: pre(root), value } };
    },
    gen(r) {
      const num = () => String(1 + Math.floor(r() * 9));
      const op = (set) => set[Math.floor(r() * set.length)];
      const k = 2 + Math.floor(r() * 3);
      const parts = [num()];
      for (let i = 1; i < k; i++) parts.push(op('+-*/'), num());
      let s = parts.join(' ');
      if (k >= 3 && r() < 0.5) s = '(' + parts.slice(0, 3).join(' ') + ') ' + parts.slice(3).join(' ');
      return { expr: s.trim() };
    },
    tests: [
      { input: { expr: '2 + 3 * 4' }, expect: { prefix: '+ 2 * 3 4', value: 14 } },
      { input: { expr: '8 - 3 - 2' }, expect: { prefix: '- - 8 3 2', value: 3 } },
      { input: { expr: '(2 + 3) * 4' }, expect: { prefix: '* + 2 3 4', value: 20 } },
      { input: { expr: '7 / 2' }, expect: { prefix: '/ 7 2', value: 3.5 } },
      { input: { expr: '' }, expect: null },
      { input: { expr: '1 2' }, expect: null },
      { input: { expr: '4 / (2 - 2)' }, expect: null },
    ],
  });

  /* ================= 5. FIRST, FOLLOW and the LL(1) table ================= */
  A.add({
    id: 'll1-first-follow', name: 'FIRST and FOLLOW sets and the LL(1) table', domain: 'prog', skill: 'prog.paradigms', view: 'table', family: 'Parsing',
    summary: 'An LL(1) parser reads one token ahead and uses a table to choose the rule to apply. FIRST(X) is the set of terminals that can begin a string derived from X. FOLLOW(X) is the set of terminals that can come right after X in some sentence (the end marker $ is included). A production goes into the table under each token of FIRST of its right side, and also under FOLLOW of its left side when its right side can be empty. A cell that receives two productions is a conflict, and a grammar with any conflict is not LL(1).',
    complexity: [['FIRST and FOLLOW', 'repeat passes until no set grows; each pass is O(size of the grammar)'], ['Table', 'O(size of the grammar * number of terminals)'], ['Output', 'the sets, the table and any conflicts']],
    code: [
      'repeat until nothing changes: for each production A -> X1 X2 ...:',
      '  FIRST(A) gets FIRST(X1 X2 ...) minus eps, plus eps if every Xi can vanish',
      '  add the terminals that are new to FIRST(A)',
      'FOLLOW(start) gets $; then repeat until nothing changes:',
      '  for each production A -> alpha B beta: FOLLOW(B) gets FIRST(beta) minus eps',
      '    plus FOLLOW(A) when beta can vanish; add the new terminals to FOLLOW(B)',
      'for each production A -> alpha (number i): fill M[A][t]',
      '  for t in FIRST(alpha) minus eps, and for t in FOLLOW(A) when eps is in FIRST(alpha)',
      '  a cell that receives two productions is a conflict',
      'done: FIRST, FOLLOW, the table and the conflicts',
    ],
    inputs: [{ key: 'grammar', label: 'Grammar (rules separated by ;)', type: 'text', default: 'E -> T X; X -> + T X | eps; T -> F Y; Y -> * F Y | eps; F -> ( E ) | id', max: 200 }],
    presets: [
      { label: 'Expressions', values: {} },
      { label: 'Balanced a and b', values: { grammar: 'S -> a S b | eps' } },
      { label: 'Conflict: common prefix', values: { grammar: 'S -> a | a b' } },
    ],
    legend: { write: 'changed or filled', miss: 'conflict' },
    run({ grammar }) {
      const G = parseGrammar(grammar);
      if (!G) return { frames: plainErr('This grammar is not valid. Write rules like "A -> x y | eps", one nonterminal (a capital letter) per left side, and define every nonterminal you use.'), result: null };
      const frames = [];
      const { prods, nts, terms } = G;
      const FIRST = {}, FOLLOW = {};
      nts.forEach((X) => { FIRST[X] = new Set(); FOLLOW[X] = new Set(); });
      const setsFrame = (line, note, hl, withFollow) => frames.push({
        line, note,
        cols: ['FIRST', 'FOLLOW'],
        rows: nts.map((X) => [setText(sortedSet(FIRST[X])), withFollow ? setText(sortedSet(FOLLOW[X])) : '-']),
        rowLabels: nts.slice(), corner: 'symbol', hl: hl || {},
      });

      setsFrame(0, 'Start with empty sets. FIRST(X) is the terminals that can begin a string derived from X. "eps" in FIRST(X) means X can derive the empty string.', {}, false);
      let changed = true;
      while (changed) {
        changed = false;
        for (const p of prods) {
          const add = firstOf(p.rhs, FIRST);
          const gained = [...add].filter((t) => !FIRST[p.lhs].has(t));
          if (!gained.length) continue;
          gained.forEach((t) => FIRST[p.lhs].add(t));
          changed = true;
          setsFrame(2, `Production ${pTxt(p)}: add ${gained.join(', ')} to FIRST(${p.lhs}).`, { [nts.indexOf(p.lhs) + ',0']: 'write' }, false);
        }
      }

      FOLLOW[nts[0]].add('$');
      setsFrame(3, `FOLLOW(${nts[0]}) gets the end marker $, because ${nts[0]} is the start symbol.`, { [nts.indexOf(nts[0]) + ',1']: 'write' }, true);
      changed = true;
      while (changed) {
        changed = false;
        for (const p of prods) {
          p.rhs.forEach((B, idx) => {
            if (!isNT(B)) return;
            const beta = p.rhs.slice(idx + 1);
            const fb = firstOf(beta, FIRST);
            const add = [...fb].filter((t) => t !== 'eps');
            if (fb.has('eps')) add.push(...FOLLOW[p.lhs]);
            const gained = [...new Set(add)].filter((t) => !FOLLOW[B].has(t));
            if (!gained.length) return;
            gained.forEach((t) => FOLLOW[B].add(t));
            changed = true;
            const why = [];
            if (beta.length === 0) why.push(`${B} is last, so whatever follows ${p.lhs} also follows ${B}`);
            else {
              why.push(`${B} is followed by ${beta.join(' ')}`);
              if (fb.has('eps')) why.push(`${beta.join(' ')} can be empty, so whatever follows ${p.lhs} also follows ${B}`);
            }
            setsFrame(fb.has('eps') ? 5 : 4, `In ${pTxt(p)}, ${why.join('; ')}: add ${gained.join(', ')} to FOLLOW(${B}).`, { [nts.indexOf(B) + ',1']: 'write' }, true);
          });
        }
      }

      const cellSets = {};
      const tabFrame = (line, note, hl) => frames.push({
        line, note,
        cols: terms.slice(),
        rows: nts.map((X) => terms.map((t) => {
          const s = cellSets[X + '|' + t];
          return s && s.size ? [...s].sort((x, y) => x - y).map((i) => rhsText(prods[i])).join(' / ') : '';
        })),
        rowLabels: nts.slice(), corner: 'M', hl: hl || {},
      });
      tabFrame(7, 'Now fill the LL(1) table. Each production goes under the terminals that can start its right side.', {});
      prods.forEach((p, i) => {
        const f = firstOf(p.rhs, FIRST);
        const targets = [...f].filter((t) => t !== 'eps');
        if (f.has('eps')) targets.push(...FOLLOW[p.lhs]);
        const hl = {};
        for (const t of [...new Set(targets)]) {
          const key = p.lhs + '|' + t;
          cellSets[key] = cellSets[key] || new Set();
          cellSets[key].add(i);
          hl[nts.indexOf(p.lhs) + ',' + terms.indexOf(t)] = cellSets[key].size > 1 ? 'miss' : 'write';
        }
        tabFrame(8, `Production ${i}, ${pTxt(p)}: its right side starts with ${[...f].filter((t) => t !== 'eps').join(', ') || 'nothing'}${f.has('eps') ? `; it can be empty, so it also goes under FOLLOW(${p.lhs})` : ''}.`, hl);
      });

      const table = [], conflicts = [];
      for (const X of nts) for (const t of terms) {
        const s = cellSets[X + '|' + t];
        if (!s || !s.size) continue;
        const idxs = numSort([...s]);
        table.push([X, t, idxs]);
        if (idxs.length > 1) conflicts.push([X, t, idxs]);
      }
      tabFrame(9, conflicts.length ? `Done. ${conflicts.length} cell(s) hold two productions, so this grammar is not LL(1).` : 'Done. Every cell holds at most one production, so this grammar is LL(1).', {});
      const first = {}, follow = {};
      nts.forEach((X) => { first[X] = sortedSet(FIRST[X]); follow[X] = sortedSet(FOLLOW[X]); });
      return { frames, result: { first, follow, table, conflicts } };
    },
    gen(r) { return { grammar: genGrammar(r, 2 + Math.floor(r() * 2)) }; },
    tests: [
      { input: { grammar: 'E -> T X; X -> + T X | eps; T -> F Y; Y -> * F Y | eps; F -> ( E ) | id' }, expect: {
        first: { E: ['(', 'id'], X: ['+', 'eps'], T: ['(', 'id'], Y: ['*', 'eps'], F: ['(', 'id'] },
        follow: { E: ['$', ')'], X: ['$', ')'], T: ['$', ')', '+'], Y: ['$', ')', '+'], F: ['$', ')', '*', '+'] },
        table: [['E', '(', [0]], ['E', 'id', [0]], ['X', '$', [2]], ['X', ')', [2]], ['X', '+', [1]], ['T', '(', [3]], ['T', 'id', [3]], ['Y', '$', [5]], ['Y', ')', [5]], ['Y', '*', [4]], ['Y', '+', [5]], ['F', '(', [6]], ['F', 'id', [7]]],
        conflicts: [],
      } },
      { input: { grammar: 'S -> a S b | eps' }, expect: {
        first: { S: ['a', 'eps'] }, follow: { S: ['$', 'b'] },
        table: [['S', '$', [1]], ['S', 'a', [0]], ['S', 'b', [1]]], conflicts: [],
      } },
      { input: { grammar: 'S -> a | a b' }, expect: {
        first: { S: ['a'] }, follow: { S: ['$'] },
        table: [['S', 'a', [0, 1]]], conflicts: [['S', 'a', [0, 1]]],
      } },
      { input: { grammar: 'S -> eps' }, expect: {
        first: { S: ['eps'] }, follow: { S: ['$'] }, table: [['S', '$', [0]]], conflicts: [],
      } },
      { input: { grammar: 'S -> A' }, expect: null },
    ],
  });

  /* ================= 6. LR(0) item sets ================= */
  A.add({
    id: 'lr0-items', name: 'LR(0) item sets and the shift-reduce table', domain: 'prog', skill: 'prog.paradigms', view: 'table', family: 'Parsing',
    summary: 'An LR(0) parser reads tokens left to right and reduces a finished right side to its left side. Its states are sets of items, where an item is a rule with a dot showing how much of it has been read. The closure adds every rule that could start at a dot, goto moves the dot over one symbol, and the states are collected by starting from the augmented start rule. If a state holds a finished item beside a shift item, or two finished items, the parser cannot choose one action, and that is reported as a conflict. This lab uses LR(0) items with no lookahead, so it can report conflicts that SLR, LALR or LR(1) parsers would resolve.',
    complexity: [['States', 'up to exponential in the grammar size; this entry uses canonical item sets'], ['Time', 'O(states * items * symbols) for the construction'], ['Output', 'the item sets in closure order, the transitions and the conflicts']],
    code: [
      'augment with S\' -> S; state 0 = closure of the kernel { S\' -> .S }',
      'closure(I): for each item A -> alpha . B beta in I, add B -> .gamma for every rule of B, in order',
      'goto(I, X): move the dot over X in each item that has X after its dot, then close',
      'for each state I in number order, for each symbol X after a dot (first-seen order):',
      '  J = goto(I, X); if J is new, number it next; record I -X-> J',
      'conflicts: shift-reduce if a finished item sits beside a shift item; reduce-reduce if two finished items',
      'done: states, transitions and conflicts',
    ],
    inputs: [{ key: 'grammar', label: 'Grammar (rules separated by ;)', type: 'text', default: 'S -> ( S ) | x', max: 200 }],
    presets: [
      { label: 'Nested parentheses', values: {} },
      { label: 'Shift-reduce conflict', values: { grammar: 'S -> a S | a' } },
      { label: 'Reduce-reduce conflict', values: { grammar: 'S -> A | B; A -> x; B -> x' } },
    ],
    legend: { active: 'kernel item', compare: 'added by closure', current: 'state being processed' },
    run({ grammar }) {
      const G = parseGrammar(grammar);
      if (!G) return { frames: plainErr('This grammar is not valid. Every nonterminal you use needs its own rule.'), result: null };
      const frames = [];
      const start = G.prods[0].lhs, aug = start + "'";
      const P = [{ lhs: aug, rhs: [start] }].concat(G.prods);
      const itemText = ([p, d]) => {
        const r = P[p].rhs, L = r.slice(0, d), Rr = r.slice(d);
        return `${P[p].lhs} ->${L.length ? ' ' + L.join(' ') : ''} .${Rr.length ? ' ' + Rr.join(' ') : ''}`;
      };
      const prodsOf = (X) => P.map((q, j) => (q.lhs === X ? j : -1)).filter((j) => j >= 0);
      const closure = (kernel) => {
        const I = kernel.map((x) => x.slice());
        for (let k = 0; k < I.length; k++) {
          const [p, d] = I[k];
          const X = P[p].rhs[d];
          if (X === undefined || !isNT(X)) continue;
          for (const q of prodsOf(X)) if (!I.some(([pp, dd]) => pp === q && dd === 0)) I.push([q, 0]);
        }
        return I;
      };
      const gotoK = (I, X) => {
        const K = [];
        for (const [p, d] of I) if (P[p].rhs[d] === X && !K.some(([pp, dd]) => pp === p && dd === d + 1)) K.push([p, d + 1]);
        return K;
      };
      const key = (K) => K.map(([p, d]) => p + ':' + d).sort().join(';');
      const states = [], keyIdx = {}, trans = [];
      const K0 = [[0, 0]];
      states.push({ kernel: K0, items: closure(K0) });
      keyIdx[key(K0)] = 0;
      const showFrame = (line, note, cur) => {
        const S = states[cur], kl = S.kernel.length;
        frames.push({
          line, note,
          cols: ['Item', 'Next symbol'],
          rows: S.items.map(([p, d]) => [itemText([p, d]), P[p].rhs[d] === undefined ? '-' : P[p].rhs[d]]),
          hl: Object.fromEntries(S.items.map((_, k) => [k + ',0', k < kl ? 'active' : 'compare'])),
          also: [{
            view: 'table', title: 'States so far',
            cols: ['State', 'Kernel items'],
            rows: states.map((s, k) => [String(k), s.kernel.map(itemText).join(' ; ')]),
            hl: { [cur + ',0']: 'current' },
          }],
        });
      };
      showFrame(0, `Augment the grammar with ${aug} -> ${start}. State 0 is the closure of ${itemText([0, 0])}.`, 0);
      for (let s = 0; s < states.length; s++) {
        const S = states[s];
        const syms = [];
        for (const [p, d] of S.items) { const X = P[p].rhs[d]; if (X !== undefined && !syms.includes(X)) syms.push(X); }
        showFrame(3, `Process state ${s}. The symbols after dots, in order, are: ${syms.join(', ') || 'none'}.`, s);
        for (const X of syms) {
          const K = gotoK(S.items, X), kk = key(K);
          let to = keyIdx[kk];
          const isNew = to === undefined;
          if (isNew) { to = states.length; keyIdx[kk] = to; states.push({ kernel: K, items: closure(K) }); }
          trans.push([s, X, to]);
          const sym = /^[A-Za-z]$/.test(X) ? X : `'${X}'`;
          showFrame(4, `goto(${s}, ${sym}) moves the dot over ${X}. ${isNew ? `That kernel is new, so it becomes state ${to}.` : `That kernel is state ${to}, so reuse it.`}`, to);
        }
      }
      const conflicts = [];
      states.forEach((S, s) => {
        const reduces = S.items.filter(([p, d]) => p !== 0 && d === P[p].rhs.length);
        const shifts = S.items.filter(([p, d]) => d < P[p].rhs.length && !isNT(P[p].rhs[d]));
        if (reduces.length >= 2) conflicts.push([s, 'reduce-reduce', reduces.map(itemText)]);
        if (reduces.length >= 1 && shifts.length >= 1) conflicts.push([s, 'shift-reduce', reduces.map(itemText)]);
      });
      if (!conflicts.length) showFrame(5, 'No state holds a shift-reduce or reduce-reduce conflict.', states.length - 1);
      conflicts.forEach(([s, kind]) => showFrame(5, `State ${s} has a ${kind} conflict: its finished item competes with another action.`, s));
      showFrame(6, `Done: ${states.length} states, ${trans.length} transitions, ${conflicts.length} conflict(s).`, states.length - 1);
      return { frames, result: { states: states.map((S) => S.items.map(itemText)), transitions: trans, conflicts } };
    },
    gen(r) { return { grammar: genGrammar(r, 2 + Math.floor(r() * 2)) }; },
    tests: [
      { input: { grammar: 'S -> a' }, expect: {
        states: [["S' -> . S", 'S -> . a'], ["S' -> S ."], ['S -> a .']],
        transitions: [[0, 'S', 1], [0, 'a', 2]], conflicts: [],
      } },
      { input: { grammar: 'S -> A | B; A -> x; B -> x' }, expect: {
        states: [["S' -> . S", 'S -> . A', 'S -> . B', 'A -> . x', 'B -> . x'], ["S' -> S ."], ['S -> A .'], ['S -> B .'], ['A -> x .', 'B -> x .']],
        transitions: [[0, 'S', 1], [0, 'A', 2], [0, 'B', 3], [0, 'x', 4]],
        conflicts: [[4, 'reduce-reduce', ['A -> x .', 'B -> x .']]],
      } },
      { input: { grammar: 'S -> a S | a' }, expect: {
        states: [["S' -> . S", 'S -> . a S', 'S -> . a'], ["S' -> S ."], ['S -> a . S', 'S -> a .', 'S -> . a S', 'S -> . a'], ['S -> a S .']],
        transitions: [[0, 'S', 1], [0, 'a', 2], [2, 'S', 3], [2, 'a', 2]],
        conflicts: [[2, 'shift-reduce', ['S -> a .']]],
      } },
      { input: { grammar: 'S -> A' }, expect: null },
    ],
  });

  /* ================= 7. three-address code from an expression ================= */
  function lexTac(src) {
    const out = [];
    let i = 0;
    while (i < src.length) {
      const c = src[i];
      if (c === ' ') { i++; continue; }
      if (c >= 'a' && c <= 'z') { out.push({ k: 'opnd', v: c }); i++; continue; }
      if (c >= '0' && c <= '9') {
        let j = i;
        while (j < src.length && src[j] >= '0' && src[j] <= '9') j++;
        out.push({ k: 'opnd', v: src.slice(i, j) });
        i = j;
        continue;
      }
      if ('+-*/()'.includes(c)) { out.push({ k: 'op', v: c }); i++; continue; }
      return null;
    }
    return out;
  }

  A.add({
    id: 'three-address-code', name: 'Three-address code from an expression tree', domain: 'prog', skill: 'prog.paradigms', view: 'table', family: 'Code generation',
    summary: 'Turn an expression into three-address code, where each instruction has at most one operator, such as t1 = b * c. Build the tree with the usual precedence, then walk it in post-order: generate code for the left part, then for the right part, then emit one instruction for the operator into a fresh temporary. A plain name or number needs no code, and its own name is its value. Temporaries are numbered in the order they are emitted, so the last one holds the final value.',
    complexity: [['Time', 'O(n) for n nodes in the tree'], ['Space', 'O(n) for the code list and the call stack'], ['Output', 'the instruction list and the name that holds the value']],
    code: [
      'parse expr into a tree (usual precedence, left to right)',
      'gen(node): if node is a name or number, return it',
      '  else: l = gen(left); r = gen(right)',
      '        t = next temporary t1, t2, ...; emit "t = l op r"; return t',
      'return the name that holds the value',
      'done: the instructions and the result name',
    ],
    inputs: [{ key: 'expr', label: 'Expression (letters are variables, digits are numbers)', type: 'text', default: '(a + b) * c - d / 2', max: 40 }],
    presets: [
      { label: 'Precedence', values: { expr: 'a + b * c' } },
      { label: 'Two groups', values: { expr: '(a + b) * (c - d)' } },
      { label: 'Constants', values: { expr: '2 * x + 10 / 5' } },
    ],
    legend: { done: 'new instruction' },
    run({ expr }) {
      const frames = [], code = [];
      const toks = lexTac(expr);
      const tableRows = () => code.map((c, k) => [String(k + 1), c]);
      const frame = (line, note, hl) => frames.push({ line, note, cols: ['Step', 'Instruction'], rows: tableRows(), hl: hl || {} });
      frame(0, 'Walk the tree in post-order: the left part, then the right part, then the operator. Each operator writes one instruction.', {});
      if (!toks) return { frames: [...frames, { line: 0, note: 'A character here is not a letter, digit, operator or parenthesis, so there is no code.', cols: ['Step', 'Instruction'], rows: [], hl: {} }], result: null };
      let i = 0;
      const peekOp = () => (i < toks.length && toks[i].k === 'op' ? toks[i].v : null);
      const fail = () => { throw new Error('syntax'); };
      function expr2() {
        let lf = term();
        while (peekOp() === '+' || peekOp() === '-') { const op = toks[i++].v; const rt = term(); lf = { op, l: lf, r: rt }; }
        return lf;
      }
      function term() {
        let lf = factor();
        while (peekOp() === '*' || peekOp() === '/') { const op = toks[i++].v; const rt = factor(); lf = { op, l: lf, r: rt }; }
        return lf;
      }
      function factor() {
        const t = toks[i];
        if (t && t.k === 'opnd') { i++; return { name: t.v }; }
        if (t && t.k === 'op' && t.v === '(') {
          i++;
          const e = expr2();
          const close = toks[i];
          if (!(close && close.k === 'op' && close.v === ')')) fail();
          i++;
          return e;
        }
        return fail();
      }
      let tree;
      try {
        tree = expr2();
        if (i !== toks.length) fail();
      } catch (e) {
        frames.push({ line: 0, note: 'The expression does not fit the grammar, so there is no code.', cols: ['Step', 'Instruction'], rows: [], hl: {} });
        return { frames, result: null };
      }
      let temps = 0;
      const gen = (nd) => {
        if (nd.name !== undefined) {
          frame(1, `Operand ${nd.name} is a leaf. It needs no code, and its own name is its value.`, {});
          return nd.name;
        }
        const l = gen(nd.l), r = gen(nd.r);
        temps++;
        const t = 't' + temps;
        code.push(`${t} = ${l} ${nd.op} ${r}`);
        frame(3, `Emit ${t} = ${l} ${nd.op} ${r}. ${t} now holds that value.`, { [code.length - 1 + ',1']: 'done' });
        return t;
      };
      const result = gen(tree);
      frame(5, code.length ? `Done. The value is in ${result}, which is the last temporary.` : `Done. There is no code: the expression is just ${result}.`, {});
      return { frames, result: { code: code.slice(), result } };
    },
    gen(r) {
      const opnd = () => (r() < 0.6 ? 'abcd'[Math.floor(r() * 4)] : String(1 + Math.floor(r() * 9)));
      const op = () => '+-*/'[Math.floor(r() * 4)];
      const k = 2 + Math.floor(r() * 3);
      const parts = [opnd()];
      for (let i = 1; i < k; i++) parts.push(op(), opnd());
      let s = parts.join(' ');
      if (k >= 3 && r() < 0.5) s = '(' + parts.slice(0, 3).join(' ') + ') ' + parts.slice(3).join(' ');
      return { expr: s.trim() };
    },
    tests: [
      { input: { expr: 'a' }, expect: { code: [], result: 'a' } },
      { input: { expr: 'a + b * c' }, expect: { code: ['t1 = b * c', 't2 = a + t1'], result: 't2' } },
      { input: { expr: 'a - b - c' }, expect: { code: ['t1 = a - b', 't2 = t1 - c'], result: 't2' } },
      { input: { expr: 'a +' }, expect: null },
    ],
  });

  /* ================= 8. live-variable analysis (backward fixed point) ================= */
  function parseProg(text) {
    const parts = String(text).split(';').map((s) => s.trim());
    if (!parts.length || parts.some((s) => !s)) return null;
    const isVar = (x) => /^[a-z]$/.test(x);
    const st = [];
    for (const s of parts) {
      let m;
      if ((m = /^if ([a-z]) goto (\d+)$/.exec(s))) st.push({ text: s, use: [m[1]], def: [], kind: 'if', target: Number(m[2]) });
      else if ((m = /^goto (\d+)$/.exec(s))) st.push({ text: s, use: [], def: [], kind: 'goto', target: Number(m[1]) });
      else if ((m = /^ret ([a-z])$/.exec(s))) st.push({ text: s, use: [m[1]], def: [], kind: 'ret' });
      else if ((m = /^([a-z]) := ([a-z]|\d+) ([+\-*\/]) ([a-z]|\d+)$/.exec(s))) st.push({ text: s, use: [m[2], m[4]].filter(isVar), def: [m[1]], kind: 'next' });
      else if ((m = /^([a-z]) := ([a-z]|\d+)$/.exec(s))) st.push({ text: s, use: [m[2]].filter(isVar), def: [m[1]], kind: 'next' });
      else return null;
    }
    const n = st.length;
    if (st.some((x) => x.target !== undefined && x.target >= n)) return null;
    const succ = st.map((x, i) => {
      const fall = i + 1 < n ? [i + 1] : [];
      if (x.kind === 'ret') return [];
      if (x.kind === 'goto') return [x.target];
      if (x.kind === 'if') return [...new Set([x.target, ...fall])];
      return fall;
    });
    return { st, n, succ };
  }

  A.add({
    id: 'liveness-analysis', name: 'Live-variable analysis (dataflow fixed point)', domain: 'prog', skill: 'prog.paradigms', view: 'table', family: 'Dataflow analysis',
    summary: 'Find which variables are live at each point of a small program. A variable is live when its current value may be read later before it is overwritten. Working backwards, a statement\'s live-in set is its uses plus its live-out set without its definitions, and its live-out set is the union of the live-in sets of its successors. Sweep the program backwards again and again until no set changes; the sets that remain are the answer. Compilers use this to find dead stores and to decide which values to keep in registers.',
    complexity: [['Time', 'O(passes * statements * variables); passes are few for small programs'], ['Space', 'O(statements * variables)'], ['Result', 'live-in and live-out sets for each statement, and the number of passes']],
    code: [
      'set every in[i] and out[i] to the empty set',
      'repeat:',
      '  for i from the last statement down to the first:',
      '    out[i] = union of in[s] over the successors s of i',
      '    in[i] = use[i] union (out[i] minus def[i])',
      '  until a full pass changes no set',
      'done: in[i] and out[i] are the live variables at each point',
    ],
    inputs: [{ key: 'prog', label: 'Program (statements separated by ;)', type: 'text', default: 'n := 5; s := 0; if n goto 4; goto 7; s := s + n; n := n - 1; goto 2; ret s', max: 200 }],
    presets: [
      { label: 'Loop', values: {} },
      { label: 'Dead store', values: { prog: 'a := 1; a := 2; ret a' } },
      { label: 'Invalid jump', values: { prog: 'goto 9; ret a' } },
    ],
    legend: { write: 'changed', active: 'statement being updated' },
    run({ prog }) {
      const frames = [];
      const S = parseProg(prog);
      if (!S) return { frames: plainErr('This program is not valid. Use forms such as "x := y", "x := y + 2", "if x goto 4", "goto 7" and "ret x", with statements numbered from 0 in the order written, and jump targets inside the program.'), result: null };
      const { st, n, succ } = S;
      const IN = st.map(() => new Set()), OUT = st.map(() => new Set());
      const tf = (line, note, hl) => frames.push({
        line, note,
        cols: ['Statement', 'Use', 'Def', 'In', 'Out'],
        rows: st.map((x, i) => [`${i}: ${x.text}`, setText(sortedSet(x.use)), setText(sortedSet(x.def)), setText(sortedSet(IN[i])), setText(sortedSet(OUT[i]))]),
        hl: hl || {},
      });
      tf(0, 'Start with every in and out set empty. A variable is live at a point when its value may be read later before it is overwritten.', {});
      let passes = 0;
      for (;;) {
        passes++;
        let changed = false;
        for (let i = n - 1; i >= 0; i--) {
          const out = new Set();
          for (const s of succ[i]) for (const v of IN[s]) out.add(v);
          const inn = new Set(st[i].use);
          for (const v of out) if (!st[i].def.includes(v)) inn.add(v);
          const dOut = !sameSet(out, OUT[i]), dIn = !sameSet(inn, IN[i]);
          OUT[i] = out;
          IN[i] = inn;
          if (dOut || dIn) changed = true;
          tf(4, `Statement ${i}, ${st[i].text}: its successors are ${succ[i].join(', ') || 'none'}. Out is ${setText(sortedSet(OUT[i]))} and in is ${setText(sortedSet(IN[i]))}.`, { [`${i},0`]: 'active', [`${i},3`]: dIn ? 'write' : 'visited', [`${i},4`]: dOut ? 'write' : 'visited' });
        }
        tf(5, changed ? `Pass ${passes} changed some set, so make another backward pass.` : `Pass ${passes} changed nothing, so the sets are final.`, {});
        if (!changed) break;
      }
      tf(6, `Done after ${passes} passes. The in and out columns are the live variables at each point.`, {});
      return {
        frames,
        result: { liveIn: IN.map((s) => sortedSet(s)), liveOut: OUT.map((s) => sortedSet(s)), passes },
      };
    },
    gen(r) {
      const n = 2 + Math.floor(r() * 5);
      const V = 'abc';
      const v = () => V[Math.floor(r() * 3)];
      const parts = [];
      for (let i = 0; i < n - 1; i++) {
        const k = Math.floor(r() * 4);
        if (k === 0) parts.push(`${v()} := ${r() < 0.5 ? v() : String(1 + Math.floor(r() * 9))}`);
        else if (k === 1) parts.push(`${v()} := ${v()} + ${r() < 0.5 ? v() : '1'}`);
        else if (k === 2) parts.push(`if ${v()} goto ${Math.floor(r() * n)}`);
        else parts.push(`goto ${Math.floor(r() * n)}`);
      }
      parts.push(`ret ${v()}`);
      return { prog: parts.join('; ') };
    },
    tests: [
      { input: { prog: 'n := 5; s := 0; if n goto 4; goto 7; s := s + n; n := n - 1; goto 2; ret s' }, expect: {
        liveIn: [[], ['n'], ['n', 's'], ['s'], ['n', 's'], ['n', 's'], ['n', 's'], ['s']],
        liveOut: [['n'], ['n', 's'], ['n', 's'], ['s'], ['n', 's'], ['n', 's'], ['n', 's'], []],
        passes: 3,
      } },
      { input: { prog: 'x := 1; ret x' }, expect: { liveIn: [[], ['x']], liveOut: [['x'], []], passes: 2 } },
      { input: { prog: 'a := 1; b := a + 2; ret b' }, expect: { liveIn: [[], ['a'], ['b']], liveOut: [['a'], ['b'], []], passes: 2 } },
      { input: { prog: 'goto 3; ret x' }, expect: null },
      { input: { prog: '' }, expect: null },
    ],
  });

  /* ================= 9. catastrophic regex backtracking, (a+)+b on a^n ================= */
  A.add({
    id: 'regex-backtracking-blowup', name: 'Catastrophic regex backtracking', domain: 'auto', skill: 'auto.regex', view: 'table', family: 'Regular languages',
    summary: 'A naive backtracking matcher tries every way a pattern could split its input, and it retries each alternative after a failure. The pattern (a+)+b can split a run of a letters into groups in many ways. On a string of a\'s with no b, every split fails, so the work roughly doubles with each extra letter. This entry counts the steps of the exact matcher written in the spec, so the exponential growth is visible step by step. Some engines avoid this by remembering failed attempts (memoisation), and others use an automaton that never backtracks.',
    complexity: [['Time', 'O(2^n) steps on a string of n letters with no b'], ['Space', 'O(n) for the recursion'], ['Result', 'whether a match exists and the exact step count']],
    code: [
      'for start from 0 to n:',
      '  if group(start) matches: stop with a match',
      'done: no b is ever found, so there is no match; report the steps',
      'group(i): if not ch(i, a): return false; return more(i + 1)',
      'more(i): if ch(i, a) and more(i + 1): return true; return outer(i)',
      'outer(i): if group(i): return true; return ch(i, b)',
      'ch(i, c): steps += 1; true only if i < n and the letter at i is c',
    ],
    inputs: [{ key: 'n', label: 'Number of a letters (n)', type: 'int', default: '8', lo: 0, hi: 16 }],
    presets: [
      { label: 'Four a letters', values: { n: '4' } },
      { label: 'No letters', values: { n: '0' } },
      { label: 'Twelve a letters', values: { n: '12' } },
    ],
    legend: { compare: 'latest start' },
    run({ n }) {
      const frames = [];
      let steps = 0;
      const ch = (i, c) => { steps++; return i < n && c === 'a'; };
      const group = (i) => (ch(i, 'a') ? more(i + 1) : false);
      const more = (i) => (ch(i, 'a') && more(i + 1)) || outer(i);
      const outer = (i) => group(i) || ch(i, 'b');
      const cols = ['Start', 'a letters left', 'Steps here', 'Total so far'];
      const rows = [];
      frames.push({ line: 0, note: `Try the pattern at every start position from 0 to ${n}. The string is ${n === 1 ? '1 a letter' : `${n} a letters`} and no b.`, cols, rows: [], hl: {} });
      let matched = false;
      for (let p = 0; p <= n; p++) {
        const before = steps;
        const ok = group(p);
        const cost = steps - before;
        rows.push([String(p), String(n - p), String(cost), String(steps)]);
        frames.push({
          line: 1,
          note: `From start ${p}, ${n - p === 1 ? '1 a letter' : `${n - p} a letters`} ${n - p === 1 ? 'is' : 'are'} left. The matcher does ${cost} ${cost === 1 ? 'step' : 'steps'} here, ${steps} so far.`,
          cols, rows: rows.map((r) => r.slice()), hl: { [rows.length - 1 + ',2']: 'compare' },
        });
        if (ok) { matched = true; break; }
      }
      frames.push({
        line: 2,
        note: matched ? `A match was found after ${steps} steps.` : `No match: there is no b, so every split fails. Total steps: ${steps}.`,
        cols, rows: rows.map((r) => r.slice()), hl: {},
      });
      return { frames, result: { matched, steps } };
    },
    gen(r) { return { n: Math.floor(r() * 9) }; },
    tests: [
      { input: { n: 0 }, expect: { matched: false, steps: 1 } },
      { input: { n: 1 }, expect: { matched: false, steps: 5 } },
      { input: { n: 2 }, expect: { matched: false, steps: 15 } },
      { input: { n: 3 }, expect: { matched: false, steps: 37 } },
      { input: { n: 8 }, expect: { matched: false, steps: 1515 } },
    ],
  });
})();

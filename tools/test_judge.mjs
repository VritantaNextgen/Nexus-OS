// Unit tests for the coding judge (site/app/49-judge.js) without a browser: the compare rules, and the
// JavaScript worker's protocol run in a Node vm. The Python harness is tested by tools/test_judge.py.
//   node tools/test_judge.mjs
import fs from 'node:fs';
import vm from 'node:vm';
const src = fs.readFileSync(new URL('../site/app/49-judge.js', import.meta.url), 'utf8');
const J = new Function('window', src + ';return JUDGE')({});
let fails = 0;
const ok = (name, c) => { console.log((c ? 'PASS ' : 'FAIL ') + name); if (!c) fails++; };
// ---- compare rules ----
ok('exact: lists in order', J.same([0, 1], [0, 1], 'exact') && !J.same([1, 0], [0, 1], 'exact'));
ok('exact: 2 and 2.0 are the same number', J.same(2, 2.0, 'exact'));
ok('exact: true is not 1', !J.same(true, 1, 'exact'));
ok('exact: nested objects, key order ignored', J.same({ a: [1, { b: 2 }], c: 'x' }, { c: 'x', a: [1, { b: 2 }] }, 'exact'));
ok('exact: different lengths fail', !J.same([1, 2], [1, 2, 3], 'exact') && !J.same(null, [], 'exact'));
ok('float: within 1e-6 relative', J.same(0.1 + 0.2, 0.3, 'float') && J.same([1e9 + 0.0001], [1e9], 'float') && !J.same(0.31, 0.3, 'float'));
ok('exact: floats must match exactly', !J.same(0.1 + 0.2, 0.3, 'exact'));
ok('unordered: any order, same multiset', J.same([3, 1, 2], [1, 2, 3], 'unordered') && !J.same([1, 1, 2], [1, 2, 2], 'unordered'));
ok('unordered: inner order still matters', !J.same([[2, 1]], [[1, 2]], 'unordered') && J.same([[1, 2], [3]], [[3], [1, 2]], 'unordered'));
ok('set-of-lists: outer and inner order ignored', J.same([[2, 1, 0], [-1, 1, 0]], [[-1, 0, 1], [0, 1, 2]], 'set-of-lists'));
ok('set-of-lists: a missing triple fails', !J.same([[0, 1, 2]], [[0, 1, 2], [1, 1, -2]], 'set-of-lists'));
ok('show: long values are cut', J.show(Array.from({ length: 500 }, (_, i) => i)).length < 420 && J.show(null) === 'null');
// ---- the JavaScript worker, message by message ----
function worker() {
  const out = [];
  const ctx = { postMessage: (m) => out.push(m), console: {}, performance, JSON, Math, Set, Map, Object, Array, Number, String, Error };
  ctx.self = ctx;
  vm.createContext(ctx);
  vm.runInContext(J.JS_WORKER, ctx);
  return { send: (m) => { ctx.onmessage({ data: m }); return out.pop(); } };
}
let w = worker();
ok('js: load answers ready', w.send({ op: 'load' }).op === 'ready');
ok('js: prep finds solve', w.send({ op: 'prep', src: 'function solve(a, b) { return a + b }', name: 'solve' }).r.ok);
let r = w.send({ op: 'test', args: [2, 3] }).r;
ok('js: a test returns the value', r.ok && r.got === 5);
w.send({ op: 'prep', src: 'const solve = (xs) => { console.log("seen", xs.length); return new Set(xs) }', name: 'solve' });
r = w.send({ op: 'test', args: [[1, 1, 2]] }).r;
ok('js: arrow functions, Sets become lists, printed output kept', r.ok && JSON.stringify(r.got) === '[1,2]' && r.out === 'seen 3');
w.send({ op: 'prep', src: 'function solve() { throw new TypeError("bad input") }', name: 'solve' });
r = w.send({ op: 'test', args: [] }).r;
ok('js: an exception is an error with its message', !r.ok && /TypeError: bad input/.test(r.err));
ok('js: a syntax error fails prep', !w.send({ op: 'prep', src: 'function solve( {', name: 'solve' }).r.ok);
ok('js: a missing solve says so', /No function called solve/.test(w.send({ op: 'prep', src: 'function other() {}', name: 'solve' }).r.err));
w.send({ op: 'prep', src: 'function solve() {}', name: 'solve' });
r = w.send({ op: 'test', args: [] }).r;
ok('js: undefined becomes null', r.ok && r.got === null);
console.log(fails ? `${fails} failed` : 'all judge (JavaScript side) tests pass');
process.exit(fails ? 1 : 0);

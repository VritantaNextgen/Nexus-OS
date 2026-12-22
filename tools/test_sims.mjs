// Headless tests for every simulation engine in site/sims/ (the contract is docs/SIM_CONTRACT.md).
//   node tools/test_sims.mjs            all sims
//   node tools/test_sims.mjs packet-router
// For each engine: shape, every level starts "playing" with no invariant broken, the demo scripts reach a
// win and a loss, reset returns the start state, runs are deterministic, apply() never mutates its input,
// and a seeded fuzz of legal actions never throws or breaks an invariant. Telemetry must use the hook
// names the curriculum defines for the sim's island. Exit 1 on any failure.
import { createRequire } from 'node:module';
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const SIMDIR = join(ROOT, 'site', 'sims');
const curr = JSON.parse(readFileSync(join(ROOT, 'data', 'curriculum_graph.json'), 'utf8'));
const TEL = {};
curr.nodes.forEach((n) => { (TEL[n.d] = TEL[n.d] || new Set()); n.tel.forEach((t) => TEL[n.d].add(t)); });
const only = process.argv[2];
const files = readdirSync(SIMDIR).filter((f) => f.endsWith('.js') && f !== 'simkit.js' && (!only || f === only + '.js'));
let fails = 0;
const fail = (sim, msg) => { fails++; console.log(`FAIL ${sim}: ${msg}`); };
const J = (x) => JSON.stringify(x);
const rng = (seed) => { let s = seed % 2147483647 || 1; return () => (s = (s * 16807) % 2147483647) / 2147483647; };

for (const f of files) {
  const id = f.replace(/\.js$/, '');
  let E;
  try { E = require(join(SIMDIR, f)); } catch (e) { fail(id, `could not load: ${e.message}`); continue; }
  const t0 = Date.now();
  let ok = true;
  const bad = (m) => { ok = false; fail(id, m); };
  for (const k of ['create', 'apply', 'status', 'actions', 'invariants', 'telemetry']) if (typeof E[k] !== 'function') bad(`engine.${k} is not a function`);
  if (!E.id || E.id !== id) bad(`engine.id must be "${id}"`);
  if (!TEL[E.domain]) bad(`engine.domain "${E.domain}" is not an island id`);
  if (!Array.isArray(E.levels) || E.levels.length < (id.startsWith('_') ? 1 : 3)) bad('needs at least 3 challenge levels');
  (E.levels || []).forEach((L, i) => { if (!L.title || !L.goal) bad(`level ${i + 1} needs title and goal`); });
  if (!E.demo || !E.demo.win || !E.demo.loss) bad('needs demo.win and demo.loss scripts');
  if (!ok) continue;
  const tel = TEL[E.domain], seen = new Set();
  const step = (s, a, where) => {
    const before = J(s);
    let n;
    try { n = E.apply(s, a); } catch (e) { bad(`${where}: apply(${J(a)}) threw: ${e.message}`); return null; }
    if (J(s) !== before) bad(`${where}: apply(${a.type}) mutated its input state`);
    if (!n || typeof n !== 'object') { bad(`${where}: apply(${a.type}) returned ${n}`); return null; }
    let ev = [];
    try { ev = E.telemetry(s, n, a) || []; } catch (e) { bad(`${where}: telemetry threw: ${e.message}`); }
    ev.forEach((x) => { if (!tel.has(x)) bad(`${where}: telemetry "${x}" is not a ${E.domain} hook (${[...tel].join(', ')})`); seen.add(x); });
    let inv = [];
    try { inv = E.invariants(n) || []; } catch (e) { bad(`${where}: invariants threw: ${e.message}`); }
    if (inv.length) bad(`${where}: after ${J(a)} invariants broken: ${inv.join('; ')}`);
    try { if (J(JSON.parse(J(n))) !== J(n)) bad(`${where}: state is not plain JSON`); } catch (e) { bad(`${where}: state is not JSON-serialisable`); }
    return n;
  };
  const phase = (s) => { const st = E.status(s) || {}; if (!['playing', 'won', 'lost'].includes(st.phase)) bad(`status phase "${st.phase}" is not playing/won/lost`); return st; };
  // every start state
  const starts = [{ mode: 'sandbox', level: 0, seed: 7 }, ...E.levels.map((_, i) => ({ mode: 'challenge', level: i, seed: 7 + i }))];
  for (const o of starts) {
    const s = E.create(o), w = `${o.mode}${o.mode === 'challenge' ? ' L' + (o.level + 1) : ''}`;
    if (phase(s).phase !== 'playing') bad(`${w}: does not start "playing"`);
    const inv = E.invariants(s) || []; if (inv.length) bad(`${w}: start state breaks invariants: ${inv.join('; ')}`);
    if (J(E.create(o)) !== J(s)) bad(`${w}: reset (create again) differs from the start state`);
    if (!Array.isArray(E.actions(s)) || !E.actions(s).length) bad(`${w}: actions() is empty at the start`);
  }
  // demo scripts
  const runDemo = (kind) => {
    const d = E.demo[kind], o = { mode: 'challenge', level: 0, seed: 7, ...d.opts }; o.seed = d.opts?.seed ?? 7 + (o.level || 0);
    let s = E.create(o), ended = null;
    for (let i = 0; i < d.actions.length; i++) {
      if (ended) { bad(`demo.${kind}: the game ended at action ${i} of ${d.actions.length}; trim the script`); break; }
      s = step(s, d.actions[i], `demo.${kind} #${i + 1}`); if (!s) return null;
      const st = phase(s); if (st.phase !== 'playing') ended = st;
    }
    return { s, ended };
  };
  const w1 = runDemo('win'), l1 = runDemo('loss');
  if (w1 && (!w1.ended || w1.ended.phase !== 'won')) bad(`demo.win ends "${w1.ended ? w1.ended.phase : 'playing'}", not "won"`);
  if (l1 && (!l1.ended || l1.ended.phase !== 'lost')) bad(`demo.loss ends "${l1.ended ? l1.ended.phase : 'playing'}", not "lost"`);
  if (l1 && l1.ended && l1.ended.phase === 'lost' && !l1.ended.reason) bad('a loss needs a reason the player can read');
  const demoEvents = new Set(seen);
  if (demoEvents.size < 2) bad(`the demos emit ${demoEvents.size} telemetry hooks; a win should prove at least 2`);
  const w2 = runDemo('win');
  if (w1 && w2 && J(w1.s) !== J(w2.s)) bad('not deterministic: the same demo gave two different states');
  // seeded fuzz
  let steps = 0;
  for (let seed = 1; seed <= 25 && ok; seed++) for (const o of starts) {
    const r = rng(seed * 97 + o.level * 13 + (o.mode === 'sandbox' ? 5 : 0));
    let s = E.create({ ...o, seed: seed + o.level });
    for (let i = 0; i < 250; i++) {
      const acts = E.actions(s); if (!acts.length) break;
      const a = acts[Math.floor(r() * acts.length)];
      s = step(s, a, `fuzz seed ${seed} ${o.mode}${o.mode === 'challenge' ? ' L' + (o.level + 1) : ''} step ${i + 1}`); steps++;
      if (!s || !ok) break;
      if (phase(s).phase !== 'playing') break;
    }
  }
  if (seen.size < 3) bad(`only ${seen.size} distinct telemetry hooks across demos and fuzz; expect at least 3`);
  const ms = Date.now() - t0;
  if (ms > 8000) bad(`too slow: ${ms} ms for the suite`);
  if (ok) console.log(`PASS ${id}: ${E.levels.length} levels, win/loss/reset, deterministic, pure, ${steps} fuzz steps, telemetry ${[...seen].join(', ')} (${ms} ms)`);
}
console.log(`${files.length} sims, ${fails} failures`);
process.exit(fails ? 1 : 0);

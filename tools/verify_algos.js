#!/usr/bin/env node
/* Algorithm Lab gate, node half. Loads site/algos/engine.js and every module in site/algos/,
   checks each algorithm's shape, runs its defaults, presets and tests, checks every frame,
   checks determinism, then runs N seeded random inputs from gen() and writes
   { id: [{ input, result }] } to the file named by --out for tools/verify_algos.py to compare
   against the independent Python references in tools/algo_ref/.
   Usage: node tools/verify_algos.js [--out runs.json] [--only id,id] [--files a.js,b.js] [--seeds 30] */
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.join(__dirname, '..');
const DIR = path.join(ROOT, 'site', 'algos');
const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const OUT = arg('--out', null);
const ONLY = arg('--only', null) ? new Set(arg('--only').split(',')) : null;
const FILES = arg('--files', null) ? arg('--files').split(',').map((f) => path.basename(f)) : null;
const SEEDS = +arg('--seeds', 30);
const MAXF = 1500;

const curr = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'curriculum_graph.json'), 'utf8'));
const SKILLS = new Set(curr.nodes.map((n) => n.id));
const DOMS = new Set(curr.domains.map((d) => d.id));

const errors = [];
const err = (m) => errors.push(m);

const ctx = { console, Math, JSON, Object, Array, Number, String, Set, Map, Error, RegExp, Infinity, NaN, isFinite, parseInt, parseFloat, Symbol, Boolean, BigInt, WeakMap };
ctx.globalThis = ctx;
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(DIR, 'engine.js'), 'utf8'), ctx, { filename: 'engine.js' });
const A = ctx.NXALGO;
const owner = {};
const files = fs.readdirSync(DIR).filter((f) => f.endsWith('.js') && f !== 'engine.js').sort().filter((f) => !FILES || FILES.includes(f));
for (const f of files) {
  const src = fs.readFileSync(path.join(DIR, f), 'utf8');
  if (/Math\.random|Date\.now|new Date\b|performance\.now|setTimeout|fetch\(|document\.[A-Za-z_]|window\.(?!NXALGO)[A-Za-z_]|localStorage/.test(src)) err(`${f}: modules must be pure: no Math.random, dates, timers, DOM or network (use H.rng in gen)`);
  const before = new Set(A.all().map((a) => a.id));
  try { vm.runInContext(src, ctx, { filename: f, timeout: 5000 }); } catch (e) { err(`${f}: failed to load: ${e.message}`); continue; }
  A.all().forEach((a) => { if (!before.has(a.id)) owner[a.id] = f; });
}

const canon = (x) => JSON.stringify(x, (k, v) => (v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.keys(v).sort().map((kk) => [kk, v[kk]])) : v));
const runs = {};
let nalg = 0, nframes = 0, ntests = 0, ngen = 0;

for (const a of A.all()) {
  if (ONLY && !ONLY.has(a.id)) continue;
  nalg++;
  const W = `${a.id} (${owner[a.id]})`;
  // ---- shape ----
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(a.id)) err(`${W}: id must be kebab-case`);
  if (!a.name || a.name.length > 70) err(`${W}: name missing or over 70 characters`);
  if (!DOMS.has(a.domain)) err(`${W}: domain ${a.domain} unknown`);
  if (!SKILLS.has(a.skill)) err(`${W}: skill ${a.skill} not in the curriculum`);
  else if (a.skill.split('.')[0] !== a.domain) err(`${W}: skill ${a.skill} is not in domain ${a.domain}`);
  if (!A.VIEWS.includes(a.view)) err(`${W}: view ${a.view} unknown`);
  if (!a.family || typeof a.family !== 'string') err(`${W}: family (e.g. "Sorting") missing`);
  if (!a.summary || a.summary.length < 120 || a.summary.length > 900) err(`${W}: summary must be 120-900 characters of plain explanation`);
  if (!Array.isArray(a.complexity) || !a.complexity.length || a.complexity.some((p) => !Array.isArray(p) || p.length !== 2)) err(`${W}: complexity must be [[label, value], ...]`);
  if (!Array.isArray(a.code) || a.code.length < 3 || a.code.some((l) => typeof l !== 'string')) err(`${W}: code must be 3+ pseudocode lines`);
  if (!Array.isArray(a.inputs)) err(`${W}: inputs must be an array`);
  if (!Array.isArray(a.presets) || !a.presets.length) err(`${W}: give at least one preset`);
  if (typeof a.run !== 'function' || typeof a.gen !== 'function') { err(`${W}: run and gen must be functions`); continue; }
  if (!Array.isArray(a.tests) || a.tests.length < 3) err(`${W}: give at least 3 tests, including an edge case`);
  // ---- defaults + presets parse and run ----
  const exec = (input, label) => {
    let r;
    try { r = A.run(a, input); } catch (e) { err(`${W}: ${label}: run threw ${e.message}`); return null; }
    if (r.frames.length < 2) err(`${W}: ${label}: needs at least 2 frames`);
    if (r.frames.length > MAXF) err(`${W}: ${label}: ${r.frames.length} frames (max ${MAXF}); cap long runs`);
    r.frames.slice(0, MAXF + 1).forEach((fr, i) => {
      const fe = A.checkFrame(a, fr, i);
      if (fe.length) err(`${W}: ${label}: ${fe[0]}${fe.length > 1 ? ` (+${fe.length - 1} more)` : ''}`);
      try { A.renderFrame(a, fr, 700); } catch (e) { err(`${W}: ${label}: frame ${i} failed to render: ${e.message}`); }
    });
    if (r.result === undefined) err(`${W}: ${label}: result is undefined (use null for "no answer")`);
    try { JSON.stringify(r.result); } catch (e) { err(`${W}: ${label}: result is not JSON`); }
    nframes += r.frames.length;
    return r;
  };
  let defIn = null;
  try { defIn = A.parseInput(a, A.defaults(a)); } catch (e) { err(`${W}: default input does not parse: ${e.message}`); }
  if (defIn) {
    const r1 = exec(defIn, 'defaults');
    const r2 = r1 && (() => { try { return A.run(a, defIn); } catch (e) { return null; } })();
    if (r1 && r2 && canon(r1) !== canon(r2)) err(`${W}: not deterministic: two runs on the defaults differ`);
    if (r1 && r1.frames.length < 4) err(`${W}: the default run should show the idea in at least 4 frames`);
  }
  (a.presets || []).forEach((p, i) => {
    let inp;
    try { inp = A.parseInput(a, Object.assign(A.defaults(a), p.values)); } catch (e) { err(`${W}: preset ${p.label || i} does not parse: ${e.message}`); return; }
    if (!p.label) err(`${W}: preset ${i} needs a label`);
    exec(inp, `preset "${p.label}"`);
  });
  // ---- tests ----
  (a.tests || []).forEach((t, i) => {
    ntests++;
    const want = (a.inputs || []).map((sp) => sp.key).sort().join(',');
    if (!t.input || Object.keys(t.input).sort().join(',') !== want) err(`${W}: test ${i} input must have exactly the keys {${want}}`);
    (a.inputs || []).forEach((sp) => {
      const v = t.input ? t.input[sp.key] : undefined;
      const ok = sp.type === 'int' ? Number.isInteger(v) : (sp.type === 'numbers' || sp.type === 'edges') ? Array.isArray(v) : typeof v === 'string';
      if (!ok) err(`${W}: test ${i} input ${sp.key} must be a parsed ${sp.type} value (got ${JSON.stringify(v)})`);
    });
    let r;
    try { r = A.run(a, t.input); } catch (e) { err(`${W}: test ${i} threw ${e.message}`); return; }
    if (canon(r.result) !== canon(t.expect)) err(`${W}: test ${i} expected ${canon(t.expect)} but got ${canon(r.result)}`);
  });
  // ---- random inputs, plus the defaults, presets and test inputs (so the reference also judges edge cases) ----
  runs[a.id] = [];
  const fixed = [];
  if (defIn) fixed.push(defIn);
  (a.presets || []).forEach((p) => { try { fixed.push(A.parseInput(a, Object.assign(A.defaults(a), p.values))); } catch (e) { /* reported above */ } });
  (a.tests || []).forEach((t) => fixed.push(t.input));
  fixed.forEach((input) => { try { const r = A.run(a, input); runs[a.id].push({ input, result: r.result }); } catch (e) { /* reported above */ } });
  for (let s = 1; s <= SEEDS; s++) {
    let input;
    try { input = a.gen(A.H.rng(s * 2654435761)); } catch (e) { err(`${W}: gen threw ${e.message}`); break; }
    const want = (a.inputs || []).map((sp) => sp.key).sort().join(',');
    if (!input || typeof input !== 'object' || Array.isArray(input) || Object.keys(input).sort().join(',') !== want) {
      err(`${W}: gen must return an object with exactly the input keys {${want}}, got ${JSON.stringify(input).slice(0, 80)}`); break;
    }
    const r = exec(input, `random input seed ${s}`);
    ngen++;
    if (r) runs[a.id].push({ input, result: r.result });
  }
}

if (OUT) fs.writeFileSync(OUT, JSON.stringify({ algos: A.all().filter((a) => !ONLY || ONLY.has(a.id)).map((a) => ({ id: a.id, file: owner[a.id], domain: a.domain, skill: a.skill, view: a.view, family: a.family, name: a.name })), runs }));
console.log(`algorithms=${nalg} files=${files.length} frames=${nframes} tests=${ntests} random-runs=${ngen}`);
if (errors.length) {
  console.log(`FAIL (${errors.length} problems)`);
  errors.slice(0, 80).forEach((e) => console.log(' - ' + e));
  process.exit(1);
}
console.log('PASS (node half)');

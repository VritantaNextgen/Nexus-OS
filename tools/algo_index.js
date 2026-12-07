#!/usr/bin/env node
/* Print the Algorithm Lab index as JSON: [[id, name, domain, skill, family, view, file], ...] in catalogue order
   (docs/algo_catalogue.json order first, then any others by file). Used by tools/build.py. */
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const ROOT = path.join(__dirname, '..');
const DIR = path.join(ROOT, 'site', 'algos');
const ctx = { console, Math, JSON, Object, Array, Number, String, Set, Map, Error, RegExp, Infinity, NaN, isFinite, parseInt, parseFloat, Symbol, Boolean };
ctx.globalThis = ctx;
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(DIR, 'engine.js'), 'utf8'), ctx);
const owner = {};
for (const f of fs.readdirSync(DIR).filter((f) => f.endsWith('.js') && f !== 'engine.js').sort()) {
  const before = new Set(ctx.NXALGO.all().map((a) => a.id));
  vm.runInContext(fs.readFileSync(path.join(DIR, f), 'utf8'), ctx, { filename: f });
  ctx.NXALGO.all().forEach((a) => { if (!before.has(a.id)) owner[a.id] = f; });
}
let rank = {};
const cat = path.join(ROOT, 'docs', 'algo_catalogue.json');
if (fs.existsSync(cat)) JSON.parse(fs.readFileSync(cat, 'utf8')).algorithms.forEach((c, i) => { rank[c.id] = i; });
const all = ctx.NXALGO.all().slice().sort((a, b) => (rank[a.id] ?? 1e6) - (rank[b.id] ?? 1e6) || (owner[a.id] < owner[b.id] ? -1 : owner[a.id] > owner[b.id] ? 1 : 0));
process.stdout.write(JSON.stringify(all.map((a) => [a.id, a.name, a.domain, a.skill, a.family, a.view, owner[a.id]])));

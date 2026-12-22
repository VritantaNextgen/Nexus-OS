#!/usr/bin/env node
/* Export everything a learner reads for one Algorithm Lab group, for content review:
   name, summary, complexity, pseudocode, inputs, presets, and every step note of the default run
   with the pseudocode line it lights. Usage: node tools/algo_text.js <group>.js > out.md */
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const ROOT = path.join(__dirname, '..');
const DIR = path.join(ROOT, 'site', 'algos');
const file = path.basename(process.argv[2] || '');
if (!file || !fs.existsSync(path.join(DIR, file))) { console.error('usage: node tools/algo_text.js <group>.js'); process.exit(2); }
const ctx = { console, Math, JSON, Object, Array, Number, String, Set, Map, Error, RegExp, Infinity, NaN, isFinite, parseInt, parseFloat, Symbol, Boolean, BigInt };
ctx.globalThis = ctx;
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(DIR, 'engine.js'), 'utf8'), ctx);
const A = ctx.NXALGO;
vm.runInContext(fs.readFileSync(path.join(DIR, file), 'utf8'), ctx, { filename: file });
const out = [`# Learner-facing text of ${file}`, ''];
for (const a of A.all()) {
  out.push(`## ${a.id}: ${a.name}`, '', `Skill ${a.skill}, family ${a.family}, view ${a.view}.`, '', `**Summary.** ${a.summary}`, '', '**Complexity.**');
  a.complexity.forEach(([k, v]) => out.push(`- ${k}: ${v}`));
  out.push('', '**Pseudocode.**', '```');
  a.code.forEach((l, i) => out.push(`${i}: ${l}`));
  out.push('```', '', '**Inputs.** ' + (a.inputs || []).map((s) => `${s.label} (${s.type}) default "${s.default}"`).join('; '));
  out.push('', '**Presets.** ' + (a.presets || []).map((p) => `${p.label}: ${JSON.stringify(p.values)}`).join('; '));
  let r = null;
  try { r = A.run(a, A.parseInput(a, A.defaults(a))); } catch (e) { out.push('', `Default run failed: ${e.message}`); }
  if (r) {
    out.push('', `**Default run** (${r.frames.length} steps, result ${JSON.stringify(r.result)}):`);
    r.frames.slice(0, 160).forEach((f, i) => out.push(`${i + 1}. [line ${f.line}${f.line >= 0 ? `: ${a.code[f.line]}` : ''}] ${f.note}`));
    if (r.frames.length > 160) out.push(`... ${r.frames.length - 160} more steps`);
  }
  out.push('');
}
process.stdout.write(out.join('\n'));

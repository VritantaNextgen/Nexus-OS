// Unit tests for the Kernel Command scheduling engine (site/sched.js). Run: node tools/test_sched.mjs
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const here = path.dirname(fileURLToPath(import.meta.url));
const schedule = new Function(readFileSync(path.join(here, '..', 'site', 'sched.js'), 'utf8') + '\nreturn schedule;')();
const W = [{ id: 'P1', arr: 0, burst: 8, pri: 3 }, { id: 'P2', arr: 1, burst: 4, pri: 1 }, { id: 'P3', arr: 2, burst: 9, pri: 4 }, { id: 'P4', arr: 3, burst: 5, pri: 2 }, { id: 'P5', arr: 4, burst: 2, pri: 5 }];
let fails = 0;
const check = (name, cond) => { console.log((cond ? 'PASS ' : 'FAIL ') + name); if (!cond) fails++; };
const near = (a, b) => Math.abs(a - b) < 1e-9;

check('FCFS average wait 11.4', near(schedule(W, 'FCFS').avgWait, 11.4));
check('SJF average wait 8.2', near(schedule(W, 'SJF').avgWait, 8.2));
check('SRTF average wait 6.6', near(schedule(W, 'SRTF').avgWait, 6.6));
check('Priority average wait 10.6', near(schedule(W, 'Priority').avgWait, 10.6));
for (const a of ['FCFS', 'SJF', 'SRTF', 'RR', 'Priority']) {
  for (const q of [1, 2, 3, 5, 8]) {
    const r = schedule(W, a, q);
    const busy = r.segs.reduce((s, g) => s + (g.id ? g.e - g.s : 0), 0);
    check(`${a} q=${q}: CPU time equals total burst, waits non-negative`, busy === 28 && r.rows.every((x) => x.wait >= 0 && x.resp >= 0 && x.resp <= x.wait + 0));
    if (a !== 'RR') break;
  }
}
const g = schedule([{ id: 'A', arr: 2, burst: 3, pri: 1 }, { id: 'B', arr: 10, burst: 1, pri: 1 }], 'RR', 2);
check('idle gap before the first arrival', g.segs[0].id === null && g.segs[0].e === 2);
check('idle gap between jobs and end time', g.end === 11);
check('empty workload', schedule([], 'FCFS').end === 0);
check('Fair start contract: only RR q=2 meets max response <= 6 with <= 15 switches', [1, 2, 3, 4].filter((q) => { const r = schedule(W, 'RR', q); return Math.max(...r.rows.map((x) => x.resp)) <= 6 && r.switches <= 15; }).join() === '2');
console.log(fails ? `${fails} failed` : 'all scheduler tests passed');
process.exit(fails ? 1 : 0);

# Algorithm check: os-sched (CPU and periodic scheduling)

Validator audit under docs/ALGO_BRIEF.md. Inputs read: docs/algo_catalogue.json, docs/algo_specs/os-sched.md, tools/algo_ref/examples.py (file shape only). The JavaScript was not opened or edited. Scratch work is in /tmp/algo-os-sched-validator.

## Result

- Algorithms checked: 10 (sjf, srtf, priority-np, priority-p, round-robin, mlfq, hrrn, edf, rate-monotonic, lottery).
- Reference written: tools/algo_ref/os-sched.py, one `REF` entry per algorithm, all deterministic, so no `CHECK` entries. Each policy is a unit-time tick loop. The spec's conventions are applied per unit, not per event.
- Verifier: `python3 tools/verify_algos.py --files os-sched.js` printed `algorithms=10 files=1 frames=7004 tests=53 random-runs=300`, `PASS (node half)`, then `reference comparisons: 387`, `PASS`.
- Disagreements: 0. No verdicts were needed and the JavaScript was not touched.
- Hand checks in scratch: 20 cases, all agree with the reference (details below).
- Spec factual review: 0 factual errors found in the spec. Summary, complexity and pseudocode are not in the spec file, so none were reviewed (see "Gaps").

Note: the brief names `node tools/verify_algos.js`, while the task names `python3 tools/verify_algos.py --files os-sched.js`. The task's command was run.

## Hand checks (scratch, all passing)

| Case | Hand result |
|---|---|
| Spec worked examples: sjf, srtf, priority-np, priority-p, hrrn, round-robin (q=2), mlfq, lottery, edf (x2), rate-monotonic | match the spec's stated results exactly |
| Empty input: sjf, lottery, edf | `order`/`waiting` empty, `avgWaiting` 0; edf `hyperperiod` 0, `missed` [] |
| Classic 4-process set P1(0,7) P2(2,4) P3(4,1) P4(5,4), derived by hand: SJF non-preemptive | waiting [0,6,3,7], avg 4.0, order P1,P3,P2,P4 |
| Same set, SRTF | waiting [9,1,0,2], avg 3.0, order P3,P2,P4,P1 |
| Same set, round robin q=2, spec order | waiting [9,3,2,6], avg 5.0, order P3,P2,P4,P1 |
| MLFQ, one job burst 30 (boost at t=20 exercised) | finishes at 30, waiting 0 |
| EDF, (C,T) = (2,5),(4,7), L=35 | no misses (utilisation 0.971) |
| RM, same tasks | misses P2.1 (deadline 7) |

Hand derivations for the classic set are in the scratch script. The SJF and SRTF averages (4.0 and 3.0) match the values I derived by hand for this set.

Sensitivity run: round robin with a preempted process queued before same-instant arrivals (the reverse of the spec) gives waiting [7,7,4,7], average 6.25, on the classic set. The spec's order gives 5.0. The convention changes the answer, so it has to stay stated.

## Judgement on each convention

- **sjf, priority-np, hrrn (non-preemptive).** Standard. Ties are stated. HRRN's ratio (waiting + burst) / burst is the textbook formula, and the spec's exact fraction comparison is the right way to avoid float error. Recognised.
- **srtf, priority-p (preemptive).** Standard. The spec's preemption wording reads awkwardly, but it is equivalent to choosing the minimum of (time left or priority, arrival, number) at every unit. I checked this: an earlier-arrived ready process always has at least the running process's key, so no extra "keep running" rule changes the result. Recognised.
- **Priority: lower number is more urgent.** A common convention, and the spec states it. Recognised.
- **Round robin: new arrivals before a preempted process.** A recognised convention, not the only one. It is stated explicitly, so there is no ambiguity. The one gap is that the spec does not say when the used-units count resets. The worked example implies it resets at dispatch, and that is what the reference does.
- **MLFQ.** Recognised model: multi-level queues, allotment accounting per level (`spent` survives preemption and resets on demotion or boost), a periodic boost, and round robin at the bottom. The specific numbers (quanta 2/4/8, boost every 20) are lab choices, not a standard, and the spec states them. Recognised, with those parameters fixed by the lab.
- **Lottery.** The generator is the well-known minimal-standard multiplicative LCG (multiplier 16807, modulus 2^31 − 1). Ticket blocks in number order is a stated choice. Recognised.
- **EDF and rate-monotonic (periodic tasks).** This is the standard periodic-task model: preemptive, relative deadline = period, synchronous release at 0, one hyperperiod. "Late jobs keep running" is a real choice (some models abort at the deadline), and the spec states it. Recognised.
- **EDF utilisation claim.** "Every deadline is met whenever total utilisation is at most 1" is correct for this model (implicit deadlines, preemptive EDF, one CPU).
- **RM bound.** n(2^(1/n) − 1) is the Liu and Layland bound (about 0.828 for n = 2). Correct. The spec marks it display-only, which is right.
- **RM example.** The (2,5),(4,7) set has utilisation 0.971, above the 0.828 bound, and RM misses P2.1 while EDF does not. This agrees with the theory.

## Factual and wording notes (no change to the JavaScript)

1. Seed range mismatch: the lottery input bound is 1 to 99999, but the generator note says seed 1 to 9998. Harmless (the generator is inside the bound), but the two should agree.
2. srtf conventions: "one with equal time left does not preempt when its arrival is later, or its number is higher" reads awkwardly. The arrival tie can only be later or equal, so the rule is correct as a minimum over (left, arrival, number).
3. MLFQ worked example: "keeps running until its spent reaches 4 at t 7." The arithmetic is right: `spent` becomes 4 at the end of unit 7, and the drop happens at t 8, as the example says. Only the wording is loose.
4. Round robin: the reset of the used-units count on dispatch is implied, not stated. Suggest one explicit sentence.

## Gaps

- The brief asks for summary, complexity and pseudocode to be reviewed "in the spec". The spec file has none of these. The catalogue has only id, name, skill, view and group. The JavaScript holds them, and it was not opened. Count reviewed: 0. Count of factual errors found: 0 in what was available.
- The spec's `gen` bounds were used for the random comparisons. The verifier ran 300 random inputs, and all matched.

## Counts

- Algorithms: 10 checked, 0 with disagreements.
- Verifier comparisons: 387, 0 disagreements.
- Hand-derived cases: 20, all agree.
- Spec factual errors: 0. Wording or consistency notes: 4.

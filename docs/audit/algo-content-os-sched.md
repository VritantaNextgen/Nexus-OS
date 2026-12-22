# Algorithm content review: os-sched (CPU scheduling)

Editorial pass under docs/ALGO_BRIEF.md and the content task. Files changed: `site/algos/os-sched.js` (text only) and `docs/algo_specs/os-sched.md` (prose only). No logic, results, tests, gen or input keys were changed. Verifier after edits: `python3 tools/verify_algos.py --files os-sched.js` prints PASS (node half) and PASS (reference comparisons: 387).

Frame line-index fixes: **0**. Checked every note against its pseudocode line; each lit line matches.

## Counts

- Factual fixes: 9 (8 in the JavaScript, 1 in the spec).
- Clarity fixes: 14 (11 in the JavaScript, 3 in the spec).
- Frame line-index fixes: 0.

## Factual fixes (JavaScript)

1. **sjf, complexity "Optimal" and summary.** Was "lowest average waiting when all jobs arrive together". Non-preemptive SJF is optimal for average waiting only among non-preemptive orders, and only when every job is ready at time 0. Now says so, and the summary and weakness line say it is not optimal when arrivals differ. Why: with staggered arrivals and no preemption, SJF can be beaten.
2. **srtf, complexity "Optimal".** Was "lowest average turnaround (preemption allowed)". Now "lowest average turnaround of any schedule". Why: SRTF is optimal over all schedules, not only the preemptive ones; the old wording undersold it.
3. **hrrn, complexity "Starvation".** Was "none". Now "rare: a waiting job's ratio keeps rising until it is chosen". Why: "none" overclaims; the summary already says HRRN reduces starvation rather than removing it.
4. **round-robin, complexity "Worst wait before a first run".** Was "about (n − 1) × quantum". Now "at most (n − 1) × quantum, if each other job uses a full quantum". Why: the figure is an upper bound and holds only under that condition, not an approximation.
5. **mlfq, summary.** Was "A job that uses up its time at one level drops one level" and "every so often". Now the allotment counts all time at that level across preemptions; boost happens at 20, 40, 60 and so on (not at time 0); the bottom level rotates after 8 units. Why: these are the rules the code implements (`spent` survives preemption; boost requires t > 0 and t mod 20 = 0). The old text hid the boost-time and allotment conventions.
6. **mlfq, pseudocode lines 2 and 5.** Line 2 now says the boost is at each multiple of 20 (not 0). Line 5 now says drop at the level allotment and that the bottom level rotates after 8 units. Why: "every 20 units" and "its level quantum" were ambiguous against the code.
7. **edf and rate-monotonic, pseudocode line 2.** Was "release the jobs due now". Now "release the jobs whose release time is now". Why: a job is released at its release time, not due at it; the old wording mixed up release and deadline.
8. **rate-monotonic, note with the Liu and Layland bound.** Was "below it, rate-monotonic always meets every deadline". Now "at or below the bound" and the formula n(2^(1/n) − 1) is written out. Why: the bound is a sufficient test that holds at equality as well; "below" understated it.

## Factual fixes (spec)

9. **mlfq worked example, t 5 step.** Was "keeps running until its spent reaches 4 at t 7. It drops to level 2 at t 8." Now the units 5–6, 6–7, 7–8 run and `spent` reaches 4 at t 8. Why: `spent` is 1 at t 5, so three more units are needed; the fourth unit ends at t 8, which is the drop time. The old text gave the wrong time for the count.

## Clarity fixes (JavaScript)

10. **Input label `execIn`** (edf, rate-monotonic): "Work per job" is now "Execution time of each task". Why: those inputs are per task, not per job.
11. **sjf opening note.** Adds why short jobs go first. Why: the learner should see the reason at the start, not only in the summary.
12. **srtf summary.** States that a tie does not preempt. Why: the tie rule is the one convention that changes the numbers.
13. **hrrn decision note.** Writes out (waited + burst) / burst. Why: the term "ratio" is used before it is defined in the frames.
14. **round-robin summary.** Says that real switches cost CPU time and that here they cost 0, and says that a job keeps the CPU when no one else is ready. Why: makes the switch convention visible.
15. **round-robin pseudocode line 4.** Says the used count restarts when a job takes the CPU. Why: this is a convention that changes results.
16. **mlfq opening note.** Says the allotment is the level's quantum and that the bottom level rotates. Why: matches the summary and code.
17. **lottery summary.** Names the generator (Park–Miller minimal standard, multiplier 16807, modulus 2^31 − 1). Why: the seed determines results, so the generator is part of the convention.
18. **edf summary.** Adds the hyperperiod, defines utilisation as sum of burst ÷ period, and says that U above 1 forces a miss. Why: the learner needs the terms before the numbers.
19. **edf complexity "Weakness".** "needs dynamic priorities" becomes "priorities change from job to job". Why: plainer, and says what dynamic means.
20. **edf and rate-monotonic head notes.** Define U as sum of burst ÷ period, and say late jobs keep running (EDF). Why: terms defined before use.
## Clarity fixes (spec)

22. **Seed range** (audit item 1). Generated seeds are 1 to 9998; the input accepts 1 to 99999. Both statements now appear together. Why: the two ranges disagreed as written.
23. **srtf conventions** (audit item 2). The tie rule is rewritten as "smallest key (time left, arrival, number); an equal-time arrival never takes over", with the reason (a new arrival has arrival t, the incumbent arrived by t − 1). Why: the old sentence was awkward and only implied the rule.
24. **round-robin step 3** (audit item 4). Says the used count restarts at 0 when a process takes the CPU from the front of the queue. Why: the reference relies on this; it was implied, not stated.

## Notes

- The audit for this group said the spec had no factual errors. That review was done before the MLFQ worked-example timing was checked; item 9 is the error it missed.
- The spec and JavaScript both state the round-robin arrival order, the MLFQ parameters 2/4/8 with boost every 20, and the tie rules, so no convention is hidden.

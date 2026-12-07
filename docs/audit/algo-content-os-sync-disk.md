# Algorithm content review: os-sync-disk (banker's, deadlock, wait-for graph, Peterson, producer-consumer, dining philosophers, readers-writers, disk scheduling, inode blocks, fork tree)

Editorial pass under docs/ALGO_BRIEF.md and the content task. Files changed: `site/algos/os-sync-disk.js` (text only) and `docs/algo_specs/os-sync-disk.md` (prose only). No logic, results, tests, gen or input keys were changed. Verifier after edits: `python3 tools/verify_algos.py --files os-sync-disk.js` prints PASS (node half) and PASS (reference comparisons: 563).

Frame line-index fixes: **0**. Every note was checked against its pseudocode line (banker's safety and request, deadlock detection, wait-for DFS, Peterson, producer-consumer, dining, readers-writers, all five disk builders, inode levels and fork). Each lit line matches.

## Counts

- Factual fixes: 6, all in the JavaScript. The spec had no factual error.
- Clarity fixes: 11 (6 in the JavaScript, 5 in the spec).
- Frame line-index fixes: 0.

## Factual fixes (JavaScript)

1. **bankers-request, summary.** Was "keeps the system out of a state where deadlock is unavoidable". Now "keeps the system in safe states, and a safe state cannot deadlock". Why: the old wording did not say what the algorithm guarantees; a safe state is the property that rules out deadlock.
2. **dining-philosophers, summary.** Was "each needs both neighbours to eat". Now "each needs the two chopsticks beside them to eat". Why: a philosopher needs chopsticks, not neighbours; the neighbours are the cause of the contention.
3. **disk-cscan, summary.** Three errors fixed. (a) "returns to the start" is now "makes a return seek back to cylinder 0". (b) "that return is served by nothing" is now "nothing is served during that seek". (c) "Only the requests on the far side of the head are served after the return" is now "the requests below the head are served, lowest first, and the sweep stops at the highest of them". Why: after the return, the requests served are on the side the head started from, below the head, not on the far side; the old sentence described the wrong set.
4. **disk-cscan, complexity "Fairness".** "more uniform wait than SCAN" is now "usually a more uniform wait than SCAN". Why: a general claim, not a theorem for every queue.
5. **disk-sstf, summary.** "It cuts total movement a lot" is now "It often cuts total movement a lot compared with FCFS". Why: SSTF is not always shorter than FCFS on every queue; "often" with the baseline named is accurate.
6. **disk-look, summary.** "jumps straight back to the lowest request" is now "jumps back to the lowest request below the head". Why: the C-LOOK jump goes to the lowest request still to be served, which is below the head; "lowest request" alone is not the same set.

## Clarity fixes (JavaScript)

7. **bankers-safety, summary.** Adds that the pick is always the lowest-numbered process that fits. Why: this rule is the convention behind the sequence in the worked example (P1, P3, P0, P2, P4), and the old summary did not state it.
8. **bankers-safety, complexity.** Writes the cost as O(R × P²) and names the textbook O(m·n²) with m resources and n processes. Why: the reader meets the textbook notation; the two are the same.
9. **disk-scan, summary and complexity.** The summary now says the default example is the head moving down (toward cylinder 0), which gives 236. The complexity line gains the downward formula: head + (highest request above head), or head if nothing lies above. Why: the example's direction was not stated, and the downward total had no stated formula.
10. **peterson, summary.** States that this is the correct algorithm, so the result shows violated = false for every schedule, and says what to notice. Why: a learner cannot see a violation with this model, and should be told so rather than look for one.
11. **producer-consumer, summary.** Says that a real producer or consumer would wait, and that here a blocked step is counted and skipped so the run can finish. Why: the skip is a model convention that changes the `blocked` count.
12. **readers-writers, preset label.** "Writer first, reader at the same time" is now "Writer listed first: the reader still goes first". Why: the label now states the readers-preference lesson the result shows.

## Clarity fixes (spec)

13. **readers-writers, `kinds`** (audit item 1). Letters are read in either case: `r` is a reader, `w` is a writer. The JavaScript already uppercases the input, so this states what it does. Why: the audit found the spec silent on lowercase; the code reads it.
14. **producer-consumer, `ops`** (audit item 2). A run such as `PPC` is one token, is not a step, and is skipped. Why: the audit flagged that a learner may expect character-by-character reading.
15. **peterson, conventions** (audit item 3). Adds that `violated` is false for every schedule because this is the correct algorithm. Why: the spec should say what the validator and learner can expect.
16. **wait-for-graph, `edges`** (audit item 4). The text form `T1-T2, T2-T3` parses to triples `[A, B, 1]`, and `gen` and `tests` use the triple form. Why: the spec named only the text form, while the tests and generator use triples.
17. **disk-scan, conventions step 4** (new). Adds the downward total: head + (highest request above head), or head if nothing lies above. Why: the mirror of the upward formula was missing, and the downward example depends on it.

## Audit findings resolved or superseded here

- **SCAN convention (validator audit, `docs/audit/algo-check-os-sync-disk.md`).** That audit described the SCAN rule as full-stroke and gave 252 for the downward example. The current spec already follows the textbook rule the brief sets: the head goes to the far end, then returns to the last request, not to cylinder 0. Its downward example gives 236 (53 + 183). The audit's full-stroke finding therefore describes an earlier spec revision and no longer applies. The current spec and JavaScript agree.
- **C-SCAN return seek** (same audit): counted in the total, as the brief requires. No change.
- **LOOK and C-LOOK turn at the last request** (same audit): as the brief requires. No change.

## Follow-up for the validator (not edited here)

- `tools/algo_ref/os-sync-disk.py` reads only uppercase `R` and `W` in `kinds` (per the validator audit). The revised spec (item 13) says either case is read. The random generator and the tests use uppercase only, so no current disagreement appears, but the reference should accept lowercase to match the spec. The validator owns that file; this review did not edit it.

# Content review: gaps-swe-auto

Scope: learner text in `site/algos/gaps-swe-auto.js` (summary, complexity, pseudocode, input labels, presets, step notes) and the prose of `docs/algo_specs/gaps-swe-auto.md`. No logic, results, tests, `gen` or input keys were changed. Each default-run note was read against the pseudocode line it lights (export from `tools/algo_text.js`).

Verification after the edits: `python3 tools/verify_algos.py --files gaps-swe-auto.js` prints `PASS (node half)` and `PASS` (9 algorithms, 46 tests, 270 random runs, 348 reference comparisons).

Edge cases behind the spec edits were probed in a scratch script (`/tmp/algo-content-swecomp/probe.js`, outside the repo).

## Counts

- Learner text: 11 changes (6 summaries, 3 complexity lines, 2 step notes).
- Frame line index: 1 (branch coverage, step 9).
- Spec: 4 edits covering 5 rules.
- Pseudocode: no changes needed; every default-run note already lights the right line except the one listed below.

## Factual and wording changes

1. **boundary-value-analysis, summary.** "Bugs cluster at the edges" overstated a general rule. Now "Many bugs sit at the edges", with the example kept.
2. **branch-coverage, complexity "Measures".** "A stronger test than statement coverage" used a term the page never defines. Added what statement coverage asks (each statement runs at least once).
3. **mutation-testing, summary.** "Mutants that no test kills ... show the gaps in the tests" was an overclaim: a surviving mutant can be an equivalent mutant (the change never alters an answer), and then no test could catch it. Now says survivors "can show gaps" and explains equivalent mutants.
4. **critical-path, summary.** "Activities with no slack form the critical path" was imprecise: zero-slack activities are critical, and the critical path is one chain of them from start to finish (the "Two equal chains" preset shows two zero-slack chains and one path). Reworded.
5. **critical-path, complexity "Time".** Added that this lab's ordering step (rescanning the list on each pick) is slower than the textbook O(V + E). The claim is now about the textbook passes and says so.
6. **quorum-rw, summary.** "Quorum" was used in the title but never defined, and "a read must ask R replicas" misdescribed the rule (the read needs R replies). Now defines the write quorum and the read quorum by their sizes.
7. **json-parse, summary.** Stated the lab's simplifications plainly: real JSON also allows fractions, exponents, more escapes and newlines as whitespace, and this subset leaves them out. Added that a repeated key or trailing text gives `null`, which the summary omitted.
8. **json-parse, complexity "Time".** O(n) omitted the cost of sorting each object's keys. Added.
9. **delta-debugging, summary.** "Most of it is noise" overstated. Now "much of it is irrelevant".
10. **critical-path, step 1 note.** "Read 6 activitys" was a plural bug. Now "activities", with the singular handled too.
11. **lz77, step 2 note at position 0.** Said the window "looks back up to 6 characters" at position 0, where nothing comes before it. Position 0 now says the window is empty; other positions are unchanged.

## Frame line index

12. **branch-coverage, path steps where the branch was already covered (default run step 9).** Pointed at pseudocode line 2 (the loop), but the note explains the check at line 3 (`if u -> v is a branch not yet taken`), which is why nothing is marked. Changed the frame's line from 2 to 3 for branches (`isBr ? 3 : 2`). Results are unchanged; only the lit line moves.

## Spec changes (`docs/algo_specs/gaps-swe-auto.md`)

Each rule was checked with a node run before it was written down.

1. **branch-coverage, conventions (self-loops).** A self-loop such as `A-A` is an ordinary arrow: it counts toward the arrows out of its node, so with `A-A, A-B` both `A>A` and `A>B` are branches, and a step `A A` is valid. (Audit item: self-loop, now resolved.)
2. **critical-path, input.** Empty pieces (for example after a trailing comma) are ignored, and words are separated by one or more spaces. Checked: `A 3, B 2 A,` and `A 3,, B 2 A` give the same schedule as `A 3, B 2 A`; `A  3,  B 2  A` is accepted. (Audit item: empty piece, now resolved as "ignored".)
3. **critical-path, conventions.** (a) If no activity is left after ignoring empty pieces (for example a text of only commas, or an empty text), the answer is `null`; an activity that depends on itself is a loop. Checked: `" , "` and `""` give `null`; `A 3 A` gives `null`. (b) A dependency named twice on one activity counts once. Checked: `B 2 A A` gives the same result as `B 2 A`. (Audit item: duplicate dependency, now resolved.)
4. **json-parse, grammar.** Outside a string, a newline or carriage return is an error, since only spaces and tabs are skipped. Checked: a text with a raw newline between tokens gives `null`. (Audit item: newlines, now resolved. The audit's remaining difference was between this lab and `json.loads`, which accepts newlines as whitespace; the lab rule is the one in the spec.)

## Audit ambiguities, status

- critical-path empty piece: resolved as "ignored", matching the JavaScript.
- critical-path duplicate dependency: resolved as "counts once".
- branch-coverage self-loop: resolved; self-loops count as arrows and branches.
- json-parse newline and carriage return: resolved; they are errors outside strings.

**Validator follow-up (not edited here).** `tools/algo_ref/gaps-swe-auto.py`, `_acts`, returns `None` for an empty piece (`if not toks: return None`), but the spec now says empty pieces are ignored, as the JavaScript does. The verifier still passes because `gen` and the tests never produce empty pieces. The validator should change `_acts` to skip empty pieces, and add a case with a trailing comma.

## Factual checks that passed (no change needed)

- boundary-value-analysis: seven values per range, with the expected accept/reject results shown in the default run.
- equivalence-partitioning: representatives `lo − 1`, midpoint, `hi + 1`; class assignments in the default run.
- branch-coverage: 4 branches, 3 covered, 75% for the default paths; the step count of 8.
- mutation-testing: killed-by list `[null, 2, 1, null, 1, 2]`, 4 killed, 66.67%.
- critical-path: forward and backward passes, slack values, the critical path `A, C, E, F`, project length 12.
- quorum-rw: the default run's committed count (3), stale reads (none), and the failed-write steps.
- lz77: the default run's triples `[0,0,a] [0,0,b] [2,4,a]` and the tie rule (a nearer match wins on equal length).
- json-parse: 17 tokens in the default text; the key sort order.
- delta-debugging: 27 calls to the failure test and the 1-minimal result `xy`.

## Memory

None used.

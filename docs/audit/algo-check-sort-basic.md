# Algorithm check: sort-basic

Validator: independent reference, written from `docs/ALGO_BRIEF.md`, `docs/algo_catalogue.json`, `docs/algo_specs/sort-basic.md` and `tools/algo_ref/examples.py` (file shape only). The JavaScript was not opened. The verifier was run as `python3 tools/verify_algos.py --files sort-basic.js`.

## Result

- Algorithms in group: 9 (selection, insertion, shell, cocktail, comb, odd-even, gnome, cycle, binary insertion).
- Reference: `tools/algo_ref/sort-basic.py`. Each algorithm has a `REF` entry. All nine use the same counting sort over the spec's value range (-20 to 40). No `CHECK` entries were needed, because the spec makes the result unique.
- Verifier run: `algorithms=9 files=1 frames=12349 tests=36 random-runs=270`, `PASS (node half)`, `reference comparisons: 270`, `PASS`.
- Disagreements between JavaScript and reference: **0**.

## Comparisons run

| Check | Runs | Mismatches |
|---|---|---|
| Verifier reference comparisons (9 algorithms x 30 random inputs) | 270 | 0 |
| Spec worked example `[5, 1, 4, 2, 8]`, final result, all 9 algorithms | 9 | 0 |
| Spec worked-example intermediate states (selection, insertion, shell, cocktail, comb, odd-even, binary insertion), compared by eye against the spec's stated states | all listed steps | 0 |
| Spec cycle-sort example: 3 writes, final `[1, 2, 4, 5, 8]` | 1 | 0 |
| Exhaustive: every sequence of length 0 to 6 over values {0, 1, 2} (includes ties), all 9 procedures as written in the spec | 9837 | 0 |
| Random: 3000 inputs of length 0 to 12 over -20 to 40, all 9 procedures, against the counting reference | 27000 | 0 |
| Cycle sort: writes >= misplaced-value count on 500 random inputs | 500 | 0 |

Scratch code: `/tmp/algo-sort-basic-validator/spec_trace.py`.

## Disagreements

None. No JavaScript verdict was needed and no reference fix was needed.

## Factual check of the spec's stated claims

The spec has no `summary`, `complexity` or pseudocode sections of its own, so only the claims it does make could be checked. All of them hold:

- Stability: selection, shell, comb and cycle are not stable; insertion, cocktail, odd-even, gnome and binary insertion are stable. Each claim matches the strict comparisons written in the spec.
- Shell gap sequence: n = 6 gives 3, 1; n = 8 gives 4, 2, 1; n = 5 gives 2, 1. The rule is floor halving, which matches the catalogue name "n/2, n/4, ..., 1".
- Comb shrink factor 10/13 with integer arithmetic: n = 5 gives gaps 3, 2, 1, as the spec says.
- Worked-example traces: every intermediate state and the final result I checked matches the spec text. For gnome sort I traced the swap order by hand (5/4, 5/2, 4/2) and the stop at i = 5, which matches the spec.

## Spec wording notes (no effect on results)

1. The spec defines no `summary`, `complexity` or pseudocode content. A future spec revision that adds these should be checked against the textbook complexities (all nine are O(n^2) in the worst case; the spec does not say so).
2. The cycle-sort step 5 phrase "with the same skip of equal values" is clear once step 3 is read, but a second implementer could miss that the skip applies in the recomputed positions too. The exhaustive and random checks pass with that reading.
3. The cocktail sort stop rule "only the forward pass decides when to stop" is accurate: if the forward pass makes no swap, the range is already sorted, so no backward swap is possible afterwards.

No spec ambiguity changed a result.

## Verdict

sort-basic: all 9 algorithms agree with the independent reference. No JavaScript change is needed, and no reference change was needed.

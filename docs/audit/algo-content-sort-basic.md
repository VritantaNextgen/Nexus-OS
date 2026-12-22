# Content review: sort-basic

Scope: the learner-facing text in `site/algos/sort-basic.js` (summary, complexity, notes) and the prose of `docs/algo_specs/sort-basic.md`. No logic, results, tests, `gen`, input keys, or pseudocode lines were changed. Every frame still points at the same pseudocode line, and the frame counts are unchanged (default-run frame total 12349).

Gate after editing: `python3 tools/verify_algos.py --files sort-basic.js` prints `PASS (node half)`, then `PASS` with 333 reference comparisons.

## What was checked

- Summary and complexity for all 9 algorithms (best, average and worst case, extra space, stability, in-place claims).
- Pseudocode against what each algorithm does, and that each note lights the right line.
- Every spec worked example, re-traced by hand. All nine give the stated intermediate states and final result.
- Names against standard textbook names: all correct.
- Notes for plain English, terms defined before use, and "why" as well as "what".

## Changes

| # | Where | Type | Before | After | Why |
|---|---|---|---|---|---|
| 1 | gnome-sort summary | factual (precision) | "It does one swap for every pair that is out of order, so reversed input is slow." | Each swap removes one adjacent out-of-order pair, so reversed input needs n(n − 1) / 2 swaps. | Gnome sort does one adjacent swap per inversion, so the swap count is exactly the number of inversions. "Pair" alone did not say which pairs, and the count was not stated. |
| 2 | gnome-sort complexity, worst case | factual (precision) | "O(n²) (one swap per out-of-order pair)" | "O(n²) (reversed input needs n(n − 1) / 2 swaps)" | Same reason as change 1. The worst case now gives the exact count. |
| 3 | shell-sort gap-finished note (every pass) | clarity | "Gap N is finished: every item is in order with the items N places away." | "Gap N is finished: no item is bigger than the item N places to its right." On gap 1, adds ", so the row is sorted". | "In order with" did not say what holds. The new wording states the invariant the pass gives, and the gap-1 pass ends with a sorted row. |
| 4 | cycle-sort summary | clarity | "For a start index, it counts the later values that are smaller than the item in hand..." | "For each start index, it counts ... to find where that item belongs." | Names the item whose place is being found, and drops the vague "a start index". |
| 5 | binary-insertion-sort summary | clarity | "...binary search, which needs only about log2 of the size in comparisons." | Defines binary search (check the middle item, drop the half that cannot hold the place) and says "about log2 of the front's size in comparisons per item". | Binary search was used before it was defined. The old wording did not say the cost is per item. |

## Spec changes (`docs/algo_specs/sort-basic.md`)

| # | Section | Type | Before | After | Why |
|---|---|---|---|---|---|
| 6 | cycle-sort, conventions step 5 | clarity (ambiguity from the audit) | "recompute `pos` ... (step 1 rule, with the same skip of equal values)" | Recompute `pos` with the step 1 count, then skip equal values exactly as step 3 does, then write, and repeat until `pos` returns to `c`. | The audit flagged that a second implementer could miss that the equal-value skip applies to recomputed positions as well. The step now says so. |

## Checked and left unchanged

- Shell-sort complexity line "Time, typical: much less than n² for larger rows" is vague but not wrong, so it is kept.
- Comb-sort "far fewer comparisons than bubble sort on random rows" is accurate, so it is kept.
- All worst-case and best-case claims, and all stability claims, match the algorithms. Selection, shell, comb and cycle are not stable. Insertion, cocktail, odd-even, gnome and binary insertion are stable.

## Counts

- Factual or precision fixes: 2 (changes 1 and 2).
- Clarity fixes: 3 in the text, plus 1 spec ambiguity (change 6).
- Algorithms with no text change: 5 (selection, insertion, cocktail, comb, odd-even), each checked and kept. The other 4 (shell, gnome, cycle, binary insertion) have a text change.

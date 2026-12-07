# Content review: examples

Scope: learner text in `site/algos/examples.js` only (there is no spec for this group). No logic, results, tests, `gen` or input keys were changed. Each default-run note was checked against its pseudocode line.

Checked by hand, all correct: the bubble-sort passes and counts (14 comparisons, 7 swaps); the BFS distances and visit order; the n-queens placements for n = 5 and the result `[0,2,4,1,3]`; the LCS table trace and the answer `BCBA` (length 4); the BST inserts, height 3 and in-order result; the FCFS waiting times (0, 7, 10, 11, average 7) and turnarounds (average 10.75).

Verification after the edits: `python3 tools/verify_algos.py --files examples.js` prints `PASS (node half)` and `PASS` (6 algorithms, 22 tests, 180 random runs, 222 reference comparisons).

## Counts

- Factual fixes: 2.
- Clarity fixes: 5.
- Frame line indices: none needed.

## Factual fixes

1. **lcs, complexity "Extra space".** Old text said "O(min) for the length only". Keeping two rows gives O(min(m, n)) space only when the shorter string is used for the row; the text now says that.
2. **lcs, walk-back note (frame 44).** Said "(green cells)". The lab does not state which colour the walk uses, so the colour claim was unsupported. The note now says "following the cells you filled in".

## Clarity fixes

1. **bubble-sort, complexity "Stable".** Defined stable: equal values keep their order.
2. **n-queens, summary.** Added the attack rule (a queen attacks its column and both diagonals, and one queen per row means rows never need checking). Learners could not otherwise see why a square is "attacked".
3. **n-queens, "is attacked" note.** Now names the queen that does the attacking, for example "the queen at row 0, column 0 shares its column" or "is on its diagonal". Computed from the existing placed-queen list; no logic changed.
4. **bst-insert, summary.** Defined the in-order walk (left, node, right) and said it lists the keys in sorted order.
5. **fcfs, complexity "Preemptive".** Now "no (a running job is never interrupted)".

# Algorithm content review: group `greedy-dc`

Scope: learner-facing text only. Edited files: `site/algos/greedy-dc.js` (summary, complexity, note strings, and one frame line index) and `docs/algo_specs/greedy-dc.md` (prose). Logic, results, tests, `gen` and input keys were not changed.

Gate: `python3 tools/verify_algos.py --files greedy-dc.js` prints `PASS (node half)` and `reference comparisons: 577  PASS`.

## Counts

- Factual fixes: 8 in `greedy-dc.js`, 3 in `greedy-dc.md`.
- Clarity fixes: 7 in `greedy-dc.js`, 1 in `greedy-dc.md`.
- Frame line-index fixes: 1 (subsets).
- Checked with no change needed: activity-selection, merge-intervals, job-sequencing bound (other than the note below), min-platforms bound, permutations, subsets, tower-of-hanoi, sudoku bound, fast-power, maze-backtracking, and the Huffman worked examples.

## Factual fixes

1. **fractional-knapsack: 0/1 note.** Said the 0/1 version "needs dynamic programming instead". The per-unit greedy can fail on 0/1 items; dynamic programming is needed, and it is pseudo-polynomial in the capacity. Now says so, and points to the knapsack-01 entry in the dp group.
2. **job-sequencing: complexity.** The `O(n × D)` slot search is what this lab does. Added that a union-find would make each slot search nearly constant, so the learner sees where the lab differs from the faster textbook method.
3. **min-platforms: meaning.** "the maximum overlap at any moment" did not say how touching meetings count. Now: the largest number of meetings running at the same moment, where a meeting ending exactly when another starts does not overlap it. This matches the lab's `end <= s` test.
4. **huffman: summary.** "one leaf per character" is wrong when a character repeats. Now "one leaf per distinct character".
5. **huffman: complexity.** Now `O(k log k)` with a heap and `O(k²)` for this lab, where k is the number of distinct characters. The old text used n characters.
6. **combination-sum: complexity.** "exponential in the target" overstates the bound. Now "at most about n^(T/m) search nodes", where m is the smallest candidate, since the depth is at most T/m.
7. **closest-pair: summary.** The summary said the method "turns a quadratic search into an n log n one". The lab re-sorts each strip at every level, so it is n log² n. The summary now states this and the textbook n log n version that merges sorted halves.
8. **closest-pair: complexity.** Was `O(n log n)`, which is not this lab's bound. Now `O(n log² n)` in this lab, with the textbook `O(n log n)` named.

## Clarity fixes

1. fractional-knapsack, done note: explains why the greedy total is best (each unit of room went to the best value per unit still available).
2. merge-intervals, first note: explains why one check per interval is enough (sorting by start).
3. min-platforms, first note: explains why sorting by start is the order to place meetings in.
4. karatsuba, summary: "(high a + low b) times (high c + low d)" was confusing because a and b are the high and low parts of different numbers. Now written as "the sum of the high and low parts of the first number, times the sum of the high and low parts of the second".
5. karatsuba, pseudocode line 2: "m = half the digits" now says "half the digit count of the longer number", which is what the code uses.
6. karatsuba, middle-term note: "Three products are enough" now names them (z2, z0 and this one) and says they replace the schoolbook four.
7. closest-pair, strip note: adds "Only these can form a closer pair across the line", the reason the strip is checked.

## Frame line-index fix

1. subsets, "Now put x in": `line 2` to `line 3`. Line 2 is "recurse with item i left out"; line 3 is "recurse with item i put in", which the note describes.

Checked and left alone: the sudoku frame at line -1 (before the run, for the givens check), and the frames for the other entries, whose indices match their pseudocode.

## Spec fixes (`docs/algo_specs/greedy-dc.md`)

1. **sudoku, "no solution".** Was "If the first empty cell has no allowed digit, the search gives up at that point. If this happens at the top level, the status is no solution." This could be read two ways. Now: the top-level call is for the first empty cell of the starting board; if every digit there has been tried and none led to a full solution, the status is "no solution". A dead end deeper in the search only makes the search step back. This matches the code, which returns false from the top-level call only after all its digits fail.
2. **fractional-knapsack, summation order.** Was "computed in floating point". The order of summation can change the last bit, so the spec now says "added in input order (item 1 first)".
3. **karatsuba, worked example.** The two-digit products 12 × 56 and 34 × 78 were shown as plain products, while the rules say every recursive call splits again. Now written as K(12, 56) = 672, K(34, 78) = 2652 and K(46, 134) = 6164, with a note that the same rules applied to these give the same values. Checked: K(12, 56) = 5·100 + 16·10 + 12 = 672; K(34, 78) = 21·100 + 52·10 + 32 = 2652; K(46, 134) = 52·100 + 94·10 + 24 = 6164.

Clarity in the spec: the fractional worked example's "120 * 20 / 30" was written without brackets. Now "Value: 60 + 100 + 120 × 20 / 30 = 60 + 100 + 80 = 240".

## Examples re-derived by hand (no change needed)

- Huffman ABRACADABRA: bits 23, codes A 0, C 100, D 101, B 110, R 111. ABCD: bits 8. Both consistent with the spec.
- Closest pair example: P1–P3 and P3–P6 at squared distance 2, distance 1.41.
- Maze example path, and the 4-level fast-power trace for 3^13 = 1594323.
- Combination sum 2 3 5, target 8, and the sudoku example.
- Min-platforms example: 3 rooms.

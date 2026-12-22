# Algorithm validator audit: greedy-dc

Validator: independent reference `tools/algo_ref/greedy-dc.py`, written from `docs/algo_specs/greedy-dc.md`,
`docs/algo_catalogue.json` and `tools/algo_ref/examples.py` only. The JavaScript
(`site/algos/greedy-dc.js`) was not opened or read.

Gate run: `python3 tools/verify_algos.py --files greedy-dc.js`

## Final result

- Algorithms checked: 15 (all `greedy-dc` catalogue entries).
- Gate: `PASS (node half)`, then `PASS`. 67 tests, 450 random runs (30 per algorithm), 577 reference comparisons.
- Disagreements in the final run: 0.

## Disagreements found during the run

The first run of the gate produced 3 reference problems, all in `huffman`.

| Algorithm | Input | JS result | Reference result (first run) | Verdict |
|---|---|---|---|---|
| huffman | `{"text": "ABRACADABRA"}` | bits 23, codes A 0, C 100, D 101, B 110, R 111 | bits 55, same codes | Reference fixed |
| huffman | `{"text": "AAAB"}` | bits 4, codes B 0, A 1 | bits 10, same codes | Reference fixed |
| huffman | 22 of 30 random inputs | bits as spec | bits too large | Reference fixed |

Reasoning, by hand on the first failing input `ABRACADABRA`:
- Counts A 5, B 2, R 2, C 1, D 1. The codes are A `0` (1 bit each), C `100`, D `101` (3 bits each), B `110`, R `111` (3 bits each).
- Bits = 5*1 + 1*3 + 1*3 + 2*3 + 2*3 = 23. This matches the spec's own worked example, and the JS output.
- My reference computed `sum(cnt[ch] * len(codes[ch]) for ch in text)`. It multiplied each count by the code length again while looping over every occurrence, so the total was counted twice. Result: 55.
- The fix was `sum(len(codes[ch]) for ch in text)`. That is my bug, not the JavaScript's. The codes agreed in every failing case; only `bits` differed.
- `AAAB` by hand: A (3 times, code length 1) and B (once, code length 1) give 4 bits. The JS value 4 is correct.

No JavaScript was changed.

## What each check tests

Every algorithm has a CHECK. It recomputes the spec's exact result, then tests it independently.

| Algorithm | Exact result check | Independent method |
|---|---|---|
| activity-selection | greedy order and count | brute force over all subsets: maximum pairwise-compatible set size |
| fractional-knapsack | `taken` list exact; value rounded half-up from an exact `Fraction` sum | brute force over subsets for the fractional optimum (vertex argument: at most one fractional item) |
| job-sequencing | schedule and profit exact | brute force over all subsets: max profit of feasible subsets (deadline test) |
| merge-intervals | exact blocks | union-find on closed-interval intersection (no sort-and-walk) |
| min-platforms | exact count | peak overlap of half-open intervals over all integer times |
| huffman | `bits` and codes exact (spec tie rule) | sum of merged weights equals bits; Kraft-inequality brute force over length vectors (k <= 6 distinct symbols); codes prefix-free |
| sudoku | status and grid | spec search replayed with a try counter; solved grid checked row/column/box and against givens; 4x4 "no solution" checked against all 288 enumerated valid boards |
| subsets | exact order | bitmask enumeration (exclude-first order) |
| permutations | exact order | `itertools.permutations` over position indices |
| combination-sum | exact order | `itertools.combinations_with_replacement`, filtered by sum and sorted |
| tower-of-hanoi | exact move list | move legality simulated on three pegs; final state; 2^n - 1 moves |
| closest-pair | exact distance | O(n^2) brute force on integer squared distances; integer square-root rounding |
| karatsuba | exact product | Python integer multiplication |
| fast-power | exact power | Python `**` (with 0^0 = 1) |
| maze-backtracking | exact path | exact DFS order; BFS reachability; path validity (adjacent open cells, no repeats, S to G) |

## Self-tests of the reference (scratch: /tmp/algo-greedy-dc-validator/selftest.py)

- All 15 worked examples in the spec reproduce exactly (activity 1,4; knapsack 240 with [10,20,20]; job schedule J3,J1,J5 with profit 142; merge blocks; 3 platforms; Huffman 23 and 8 bits; sudoku solution; subsets and permutations order; combination sums; Hanoi 3 moves; closest 1.41; Karatsuba 7006652; fast power 1594323; maze path).
- Fractional greedy vs brute-force optimum: 3000 random inputs, 0 mismatches.
- Job greedy vs brute-force best feasible profit: 3000 random inputs, 0 mismatches.
- Huffman bits vs Kraft brute-force optimum: 3000 random texts, 0 mismatches.
- Sudoku 4x4 replay: 400 random puzzles, 154 solved and 246 "no solution", all consistent with the enumeration.
- The spec's sudoku example has exactly one completion, as the spec says.

## Spec review: factual and ambiguity notes

1. **sudoku, Conventions (ambiguous).** "If the first empty cell has no allowed digit, the search gives up at that point. If this happens at the top level, the status is no solution." It is unclear whether "no solution" means (a) the top-level call exhausted its digits, or (b) only the case where the first empty cell of the starting board has no allowed digit. Under (b), a top-level exhaustion after some allowed digits would have no defined status. The reference uses (a), and the JS agrees on all sampled inputs. Suggest rewording to "when every digit at the first empty cell of the starting board has been tried and failed".
2. **karatsuba, worked example (presentational inconsistency).** The example computes `z2 = 12 × 56` and `z0 = 34 × 78` directly. Under the stated rules, 12 and 56 have 2 digits, so the recursion would split them again (m = 1). The final number is still correct (7006652). Suggest noting that these are base-case products shown for brevity, or using the recursive rule.
3. **fractional-knapsack, Conventions (unspecified order).** The spec says the value is "the sum of v_i * taken_i / w_i ... computed in floating point". The order of summation is not stated, and floating-point rounding can differ by order at a rounding boundary. The reference sums exactly and rounds half-up. No disagreement occurred. Suggest stating "in input order".
4. **Summary, complexity and pseudocode (not in the spec).** `docs/algo_specs/greedy-dc.md` contains only input/result/conventions/worked example sections. It has no `summary`, `complexity` or `code` text, so there was nothing to review for factual errors in those fields. Those fields are in the JS, which this validator was instructed not to read. A separate review of them is needed.

Factual errors found: none in the spec's input/result rules, its worked examples (all 15 re-derived and matched), or its stated complexity claims (none present).

## Counts

- Algorithms checked: 15.
- Gate reference comparisons: 577 (as printed by the verifier; the 450 random runs are the sampled part).
- Disagreements at the end: 0. Disagreements in the first run: 3 reported problems (1 bug in the reference, 22 random inputs).
- Verdicts: 1 reference fixed (huffman bits count). 0 JS wrong. 0 spec-based JS disagreements.
- Spec ambiguities listed: 2 (sudoku "no solution" meaning, fractional-knapsack summation order). Presentational issue: 1 (karatsuba example).

# Algorithm check: gaps-dsa

Validator: independent reference `tools/algo_ref/gaps-dsa.py`, written from `docs/algo_specs/gaps-dsa.md` and `docs/algo_catalogue.json` (gaps-dsa entries only). `tools/algo_ref/examples.py` was used for the file shape. The JavaScript `site/algos/gaps-dsa.js` was not opened; the gate runs it through node.

## Command and output

```
$ python3 -I tools/verify_algos.py --files gaps-dsa.js
algorithms=25 files=1 frames=11030 tests=112 random-runs=750
PASS (node half)
reference comparisons: 938
PASS
exit=0
```

## Result

- Algorithms in the group: 25. Each has one `REF` entry and no `CHECK` entry. Every spec rule is deterministic, so every answer is unique.
- Reference comparisons: 938.
- Disagreements between the JavaScript and the reference: **none**. No verdicts were needed, and the JavaScript was not changed.
- Changes to the reference after the first gate run: none. The gate passed on its first run.

## Reference self-checks (scratch, before the gate)

Scratch script: `/tmp/algo-gaps-dsa-validator/crosscheck.py`, run with `python3 -I`. It reported `failures: 0`.

- **Spec worked examples:** all 25 algorithms' worked examples in the spec, plus a second `jump-game` example (`3 2 1 0 4`). Expected values were typed from the spec prose, not from the reference. All match.
- **Brute force and alternative methods:**
  - inversions: O(n²) pair count against the merge-count `byMerge`, and `sum(byMerge)` against the count;
  - largest rectangle: O(n²) window minimum against the stack result, and the reported span checked for the area;
  - max subarray: Kadane's algorithm and an O(n²) brute force against the divide-and-conquer sum, and the reported block sum checked;
  - Euler totient: gcd count and a direct sieve simulation, and the `updates` total against the sieve count;
  - Strassen: naive product against the block formulas, and the 4×4 `m` shape;
  - FFT: schoolbook product against a recursive FFT written in the scratch script, and the spectrum against the recursion;
  - matrix exponentiation: naive matrix power for n = 0 to 60 and Fibonacci by iteration;
  - Gray code: the reflected construction from the spec, one-bit adjacency, and the flip positions;
  - optimal BST: exhaustive enumeration of all binary search trees for n up to 6, for both the minimum cost and the smallest optimal root;
  - stable matching: a stability check and a brute-force check of proposer-optimality for n up to 4;
  - binary search answer: a linear scan for the least feasible capacity;
  - jump game: a brute-force reachability;
  - DAG shortest path: a topological-order check and a Bellman-style relaxation;
  - undirected cycle: union-find for `hasCycle`;
  - manacher: the spec's Manacher procedure, reimplemented in the scratch script, against the brute-force longest palindrome, on 600 random strings;
  - sorts: timsort-lite and introsort against `sorted()`;
  - comparison lower bound: `ceil(log2 n!)` from floats;
  - master theorem: the case split against an exact integer comparison.
- **Probe:** the spec's Manacher procedure against brute force on 3000 strings over `a`, `b`, `#`. No mismatch. See the ambiguity note on the alphabet below.

One self-inflicted fault, fixed before any run: a leftover dead loop in the max-subarray Kadane cross-check in my first draft. I removed it before running anything. No reference result changed because of it.

## Disagreements and verdicts

None. The JavaScript and the reference agree on all 938 comparisons.

## Spec ambiguities

These are places where a second implementer could reasonably choose differently. My reference took the reading noted. The JavaScript agreed with that reading on every tested input, so these are not current failures, but each should be pinned down in the spec.

1. **Operation text (queue-ops, singly-linked-list, doubly-circular-list).** The spec does not say whether items are trimmed, or whether `n` may carry a sign or a leading `+` or leading zeros. The reference trims each item, accepts an optional `-`, and treats `deq 3` or `find` without a number as skipped. Queue-ops says `n` may be negative; the other two sections do not say so.
2. **stable-matching input.** The spec does not say what a blank item in the comma list means, such as a trailing comma or an empty entry. The reference returns `null`. The spec should say so.
3. **manacher alphabet.** The spec uses `#` as the separator but does not restrict the text to letters that exclude `#`. The probe above found no disagreement for `a`, `b`, `#`, so this is an unstated assumption rather than a current defect. The spec should state it.
4. **largest-rectangle tie-break.** "A tie ... goes to the one found first" means the pop order, not the left-to-right order. This is well defined by the algorithm, but the spec should say "popped first".
5. **master-theorem case 1 bound.** The bound string uses the exponent after rounding `logba` to 2 decimals. See factual error 1 below. The spec does not say whether the rounded or the exact exponent is meant.
6. **undirected-cycle, visitOrder.** The spec says "up to the point where the search stops". The reference includes every node entered before the stop, including the node whose neighbour closed the cycle. The worked example agrees.
7. **dag-shortest-path with parallel edges.** Each parallel edge is relaxed separately, and `indeg` counts repeats. The spec implies this. It is consistent, but a sentence would help.
8. **fft rounding.** Values exactly on a half-unit of the fourth decimal are rounded up by `Math.round`. This is stated. The reference uses the same floor(x + 0.5) rule.

## Factual errors in spec prose

1. **master-theorem, Θ bound.** The example `Θ(n^1.58)` and the rule "c is the value of logba written as a JavaScript number" give an exponent that is wrong. `log_2 3` is about 1.585, so `Θ(n^1.58)` is not the same bound. The bound string should print the exact exponent, such as `log_b a` or `log₂3`, or the spec should explicitly say that the printed exponent is a display rounding. As written, the rule produces a wrong statement about growth.
2. **comparison-lower-bound, worked example.** "`log2(6)` = 2.585 rounds to 2.58" is misleading. Rounding the printed 2.585 to two decimals gives 2.59, not 2.58. The true value is log2(6) ≈ 2.58496, which rounds to 2.58. The example should show the true value.
3. **Missing fields.** The task asked for a review of each algorithm's `summary`, `complexity` and pseudocode "in the spec". The spec has no `summary`, `complexity` or pseudocode sections. Only the conventions, input, result and one worked example are present. So those fields could not be reviewed from the spec, and nothing was checked against them. A reviewer would need the catalogue text or a per-algorithm spec section for this.
4. **timsort-lite name.** The spec says runs are non-decreasing only and that a strictly descending run is not reversed. That is a real simplification: production Timsort reverses strictly descending runs. The name "timsort-lite" is acceptable, but any summary should not describe the reversal behaviour as Timsort's.

Other prose checked and found correct: the worked examples for all 25 algorithms (checked by hand and by the scratch script), Strassen's seven products and four result blocks, Kahn's method, Gale-Shapley proposer-optimality, the reflected Gray code, Euler's sieve (its update count is the sum of floor(n/p) over primes p ≤ n), the Manacher radius-to-start conversion, the introsort depth limit 2 × floor(log2 n), the Lomuto partition, the master-theorem case conditions, and the greedy jump-game reach.

## Counts

- Algorithms: 25 (25 REF, 0 CHECK).
- Node-half tests: 112. Frames: 11030. Random runs: 750.
- Reference comparisons: 938. Disagreements: 0. Verdicts: 0. JavaScript changes: 0.
- Spec ambiguities: 8. Factual errors in spec prose: 4 (one with a fix needed, one misleading example, one missing-fields gap, one naming caveat).

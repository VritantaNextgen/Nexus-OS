# Algorithm check: group `dp`

Validator: independent reference written from `docs/algo_specs/dp.md` and `docs/algo_catalogue.json` only. `site/algos/dp.js` was not opened by the validator; it was run only through `tools/verify_algos.py`.

Reference: `tools/algo_ref/dp.py`. Scratch: `/tmp/algo-dp-validator`.

## Result

- Verifier: `python3 tools/verify_algos.py --files dp.js` prints `PASS (node half)` and `reference comparisons: 555  PASS`.
- Disagreements between the JavaScript and the reference: **0**. No verdicts needed on JavaScript.
- Spec ambiguities found: **2 real, 2 minor** (listed below). None caused a disagreement.

## Algorithms checked (15 of 15)

| id | reference method | fixed traceback reproduced |
|---|---|---|
| fibonacci-dp | memoised recursion | n/a |
| coin-change-min | BFS over sums for the count; memoised recursion for `pick` | yes (first coin in given order) |
| coin-change-ways | memoised recursion over list entries | n/a (see ambiguity A) |
| knapsack-01 | brute force over subsets; recursion for table; spec traceback | yes (skip on tie) |
| knapsack-unbounded | brute force over count vectors; recursion; spec `choice` rule | yes (first item attaining best) |
| lis | brute force over subsets for length; spec patience procedure via `bisect_left` | yes (spec parent pointers) |
| edit-distance | Dijkstra over edit graph for distance; memoised recursion; spec traceback | yes (priority order) |
| matrix-chain | enumeration of every bracketing (costs only); spec smallest-k split | yes |
| rod-cutting | enumeration of every composition of each length | yes (smallest first piece) |
| subset-sum | brute force over subsets; memoised `can`; spec skip-first traceback | yes |
| longest-palindromic-subsequence | brute force over subsequences; memoised recursion; spec traceback | yes |
| word-break | brute force over every cut set; memoised `ok`; spec smallest-j `prev` | yes |
| catalan | memoised recursion, cross-checked with `comb(2n, n) / (n + 1)` | n/a |
| grid-paths | memoised recursion from the bottom-right; DFS path enumeration when H + W <= 14 | n/a |
| egg-drop | memoised recurrence from the spec, cross-checked with the sum-of-binomials closed form | n/a |

All 15 are exact `REF` entries. No `CHECK` entries were needed: the spec fixes every result, including each traceback.

## Comparisons run

1. Verifier, JavaScript against reference: 555 comparisons, PASS.
2. Spec worked examples, every one given in `dp.md` (32 cases including the traceback examples): 32 of 32 match.
3. Internal cross-checks inside `dp.py` (brute force or second method against the spec method), run on every call: no assertion failures in 6,000 random in-bound inputs (15 algorithms x 400).
4. Extra oracle checks in scratch: `coin-change-ways` against enumeration of every count vector (400 inputs, 0 mismatches); `coin-change-min` against exhaustive search for amount <= 14 and a sum/length check on the coin list (400 inputs, 0 mismatches).

## Spec ambiguities

**A. coin-change-ways: repeated coin values (ambiguous, real).** The spec says the coins are "0 to 6 integers 1..50" and gives the outer-loop-over-coins convention, but never says what a repeated value means. Under that convention each list entry is a separate coin type, so `coins [1, 1]`, `amount 2` gives **3** (vectors (2,0), (1,1), (0,2)). If the intended meaning is distinct denominations, the answer is **1**. The reference follows the literal convention (result 3). `coin-change-min` says repeats "never change the result", which contrasts with this. Recommend the spec state either "duplicates are separate coin types" or "duplicates are removed", and say which. The verifier reported no disagreement, but I did not check whether its generated inputs contained duplicate values, so the JavaScript's behaviour on duplicates is unverified. This should be fixed in the spec, not the JavaScript.

**B. lis: "one such subsequence" wording (minor).** The result section says `sequence` is "one such subsequence", which reads as any valid answer. The conventions fix one exact answer (the patience parent pointers). The reference follows the conventions. Recommend "the subsequence produced by the traceback below" so a second implementer does not treat any valid subsequence as correct.

**C. egg-drop: the "no break" outcome is only implied (minor).** The text says the answer identifies "the critical floor (or establish that the egg breaks on none of the floors)", but the set of outcomes is never defined (critical floor in 1..F or none). The recurrence fixes the answer, so the reference is unambiguous, but the spec should state that there are F + 1 outcomes.

**D. grid-paths: invalid input is undefined (minor).** The spec says rows "must" be equal length and the string "must hold at least one character", but says nothing about what to return when this fails. The reference raises an `AssertionError`. Recommend the spec define the result (for example `null`) or state that such input is never generated.

## Review of summary, complexity and pseudocode

`docs/algo_specs/dp.md` contains no `summary`, `complexity` or pseudocode fields, so there was nothing in the spec to review. Count of factual errors found: **0 (0 items reviewed)**. Those fields live in `site/algos/dp.js`, which the validator was not permitted to read.

## Verdict per disagreement

No disagreements. Nothing to adjudicate. The JavaScript was not touched.

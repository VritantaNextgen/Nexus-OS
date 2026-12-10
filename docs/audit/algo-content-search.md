# Algorithm content review: search group

Reviewer: content editor. Scope: learner-facing text in `site/algos/search.js` (summary, complexity, name, family, pseudocode, input labels, preset labels, note strings) and the prose of `docs/algo_specs/search.md`. No logic, results, tests, generators or input keys were changed. No pseudocode line was added or removed, so every frame's line index still points at the same line.

## Checks made

- Every summary and complexity line checked against the textbook definition: linear, binary, lower/upper bound, jump (O(sqrt n)), interpolation (O(log log n) only for roughly uniform keys, O(n) worst case), exponential (O(log i) for a present target at position i), ternary, two-pointer pair sum, sliding window, Kadane, prefix sums, Boyer-Moore, integer square root.
- Every default run's notes were rechecked by hand against the state each step describes, including the sliding-window sums, the Kadane running sums, the prefix sums, and the interpolation divisions.
- Every frame's pseudocode index was checked against its step.
- Names checked against standard usage. All are standard; none changed.
- The verifier was run after the edits: `python3 tools/verify_algos.py --files search.js` prints PASS (489 reference comparisons).

## Factual fixes (9)

1. **interpolation summary.** It said the search "can be slow" when values are lumpy. Changed to say the average cost is O(log log n) when values are roughly evenly spread, and that the worst case looks at every item, O(n). Reason: the O(log log n) average holds only for roughly uniform keys.
2. **interpolation complexity rows.** "Time, evenly spread values: O(log log n) on average" became "Time, roughly even spread (average): O(log log n)", and "Time, badly spread values: O(n) worst case" became "Time, lumpy values (worst case): O(n)". Reason: the average bound needs roughly uniform keys, and the row should name the condition.
3. **exponential summary.** "The target can only lie between the last index you tried and half of it" was imprecise. Changed to "between i divided by 2 and i", where i is the index where doubling stopped (matches `lo = floor(i / 2)`, `hi = min(i, n - 1)`). Added that, for a present target, the cost grows with the target's position, not the row length (O(log i)). An absent target past the end costs O(log n), so the qualifier "when the target is present" is required.
4. **two-pointer summary.** "Move the left pointer right, because that is the only way to make the sum bigger" overclaimed. Changed to give the reason: every remaining right item is no bigger than the current one, so the left item cannot reach the target with any of them and can be dropped. The right-pointer move is justified the same way.
5. **lower/upper bound pseudocode, line 8.** "lower and upper are the values left in lo" was wrong: `lo` is overwritten by the second search. Changed to "lower is the lo left by lines 0-3; upper is the lo left by lines 4-7", which matches the spec (`L = lo` after the first search, `U = lo` after the second).
6. **jump search pseudocode, line 0.** Added "if n = 0: return null", matching spec convention 1. Without it the pseudocode did not describe the procedure for an empty row.
7. **sliding window pseudocode, line 0.** Added "if k > n: return null", matching spec convention 1 (which also covers an empty row).
8. **Kadane pseudocode, line 0.** Added "if the row is empty: return null" before `best = cur = a[0]`, matching the spec's empty-row rule. This resolves the ambiguity the search audit recorded (the procedure read `a[0]` on an empty row).
9. **prefix sums summary.** "Every question after that is instant" overclaimed. Changed to "takes one subtraction, however long the row is", which is constant time, not zero time.

## Clarity fixes (5)

1. **linear search summary.** "The cost is speed" became "The cost is time", since the sentence is about how many items are checked.
2. **Kadane default run, final note.** "The best run is items 3 to 6" became "indexes 3 to 6 (0-based, both included)", matching the spec's 0-based rule.
3. **majority vote summary.** "so after one pass a second check of the candidate settles the answer" became "so after the first pass, one more count of the candidate settles the answer", which says what the check is.
4. **majority vote default run, count note.** "Count every 3" became "Count how many items equal 3", which says what is counted.
5. **interpolation summary.** Defined "the two live ends" as the ends of the part still in play.

## Spec edits (`docs/algo_specs/search.md`)

- **kadane, conventions.** Added: "If `n = 0`, return `null` first. There is no `a[0]` to start from, so step 1 never runs for an empty row." This resolves the audit's only ambiguity for this group. The reference already returned `null` for an empty row, so no result changed.

## Not changed (checked, judged acceptable)

- Linear, binary, lower/upper, two-pointer and prefix-sums worked examples in the spec match the code's default runs.
- Names: all standard. "Sliding window: best sum of k in a row" and "Ternary search on a unimodal array" were kept.
- Family labels were kept.

## Files

- `site/algos/search.js` (edited, text only)
- `docs/algo_specs/search.md` (one prose addition)
- `docs/audit/algo-content-search.md` (this file)
- Scratch: `/tmp/algo-content-search-hashing/` (text dumps before and after edits)

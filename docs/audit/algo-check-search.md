# Algorithm validator audit: group `search`

Validator: independent Python references in `tools/algo_ref/search.py`, written from `docs/algo_specs/search.md` and the textbook definitions. The JavaScript (`site/algos/search.js`) was not opened. Only the catalogue, the spec, the brief and `tools/algo_ref/examples.py` were read, as instructed.

## Result

| Item | Count |
|---|---|
| Algorithms checked | 13 |
| Random runs compared (default gate, 30 per algorithm) | 390 |
| Random runs compared (`--seeds 400`, 400 per algorithm) | 5200 |
| Worked examples from the spec checked by hand against the reference | 14 (all match) |
| Disagreements between JavaScript and reference | 0 |
| Verdicts needed (JS wrong / reference fixed / spec ambiguous) | 0 |
| Factual errors found in the spec | 0 |
| Spec ambiguities noted (no disagreement arose) | 1 (kadane, empty row) |

Commands run from `/home/claude/nexus-os`:
- `python3 tools/verify_algos.py --files search.js` gives `PASS`, 390 comparisons.
- `python3 tools/verify_algos.py --files search.js --seeds 400` gives `PASS`, 5200 comparisons.

The gate passes on the first run of the reference, so no reference was revised. Scratch test: `/tmp/algo-search-validator/worked.py`, which checks the 14 spec worked examples.

## Disagreements

None. Every random input for all 13 algorithms gave the same canonical JSON from the JavaScript and from the reference, at both sample sizes.

## How each reference is judged correct

Where the spec fixes an exact procedure, the reference implements that procedure and also checks the result by brute force inside the reference, so a wrong answer would raise an assertion rather than pass silently:

- `binary-search`, `interpolation-search`, `exponential-search`: the result is `null` exactly when the value is absent, and otherwise indexes a copy of the target.
- `jump-search`: the result equals the first occurrence of the target, which the procedure always finds (argued below).
- `two-pointer-pair-sum`: the result is a valid pair `i < j` summing to the target, and a pair exists exactly when the reference returns non-null.
- `kadane`: the recorded sum equals the brute-force maximum over all runs, and `arr[start..end]` sums to it.

Where the answer is unique, the reference uses a different method from the spec's loop:
- `lower-upper-bound` uses `bisect_left` and `bisect_right`, cross-checked by counting items below and at-or-below the target.
- `ternary-search` uses the position of the unique maximum. A strictly rising-then-falling row has exactly one peak.
- `majority-vote` uses `Counter`, not Boyer-Moore, and keeps the "more than n/2" rule.
- `isqrt-binary` uses `math.isqrt` and checks `m*m <= n < (m+1)^2`.
- `sliding-window` brute-forces every window and keeps the earliest maximum, matching the "strictly greater" tie rule.
- `prefix-sums` checks the prefix difference against a direct slice sum.
- `linear-search` returns the first match by enumeration.

## Review of the spec's claims and procedures

The spec contains no `summary`, `complexity` or pseudocode text, so there were no such texts to check beyond the two claims named in the task. The procedures themselves were checked by reasoning, as follows.

**Jump search returns the first occurrence.** The spec says this, and it holds. Each skipped block ends below the target, so every index before `prev` holds a value below the target. The block ending at `last` holds a value at or above the target, so any copy of the target lies at or before `last`. The first copy therefore lies in `[prev, last]`, and the scan finds it.

**Interpolation search: the divisor is never zero and the quotient stays in range.** The procedure returns early when `a[lo] == a[hi]`, and the range check guarantees `0 <= target - a[lo] <= a[hi] - a[lo]`. So `pos` lies in `[lo, hi]`, and each step strictly shrinks the range.

**Exponential search: the target lies in `[lo, hi]` whenever it is present.** Every doubling that was taken from `i/2` had `a[i/2] <= target`, so the lower bound is safe. Any copy of the target sits below `i` (because `a[i] > target`) or below `n`, so it is inside `hi`.

**Kadane with an empty row.** Step 1 reads `a[0]`, so an empty row is undefined by the procedure. The spec's result section does say `null` for an empty row. This is an ambiguity, not an error: the procedure should state an explicit `n = 0` guard. The reference returns `null` as the result section says. The generator never makes an empty row (1 to 9 items), so no random run was affected.

**Ternary search: the peak is unique.** The spec says the row is strictly rising then strictly falling, with equal values allowed only once on each side. Equal neighbours are forbidden, so the peak index is unique. The procedure's "strictly larger replaces" scan therefore returns the same index as the position of the maximum.

**Two-pointer pair sum: the walk returns the first pair found.** The spec says this and it is correct. The reference follows the walk exactly and is compared by exact match, so a JavaScript that returned a different valid pair would be flagged as a disagreement. The brute-force check only confirms that the walk's pair is valid and that no pair was missed.

**Binary-search and interpolation duplicate handling.** The spec says "the index the loop reaches". Both loops are deterministic, so the single result is well defined.

## The two complexity claims named in the task

These were judged as textbook claims. Neither was checked against a web source. The summary text lives in the JavaScript, which was not opened.

**Interpolation search: O(log log n) average on uniform data.** This is correct as a claim about expected probes on uniformly distributed keys (Perl, Itai and Avni, 1978). Two caveats must be stated next to it. The worst case is O(n), for example when keys grow exponentially, and the bound depends on the keys being roughly uniform. If the summary states the average without these conditions, it overclaims.

**Exponential search: O(log i).** This is correct, where `i` is the position of the target (or of the first element larger than it). Doubling takes about log2(i) steps, and the binary search over a range of about i items takes O(log i). If the target is absent and lies past the end, the cost is O(log n). The claim is standard (Bentley and Yao, 1976). The summary should say "position of the target" rather than "array length", or it should give both.

## Files

- Reference (new): `/home/claude/nexus-os/tools/algo_ref/search.py`
- Audit (this file): `/home/claude/nexus-os/docs/audit/algo-check-search.md`
- Scratch: `/tmp/algo-search-validator/worked.py`
- Not touched: `site/algos/search.js`, `docs/algo_specs/search.md`, `engine.js`, `examples.js`, and any other group's files.

# Algorithm validator audit: gaps-prog

Validator reference: `tools/algo_ref/gaps-prog.py`, written from `docs/algo_specs/gaps-prog.md` and the catalogue entries for this group only.
Scratch work: `/tmp/algo-gaps-prog-validator/crosscheck.py`.

## Scope

- Algorithms checked (9): pointer-arithmetic, use-after-free, buffer-overflow-bounds, copying-gc-cheney, short-circuit-eval, exception-unwind, utf8-encoding, map-filter-reduce, closure-capture.
- Every algorithm in the group has a `REF` entry. No `CHECK` entries were needed, because each spec defines a unique result.

## Verifier run

Command: `python3 tools/verify_algos.py --files gaps-prog.js`

- Output: `algorithms=9 files=1 frames=2685 tests=48 random-runs=270`, then `PASS (node half)`, then `reference comparisons: 353`, then `PASS`.
- Disagreements between the JavaScript and the reference: **0**.
- Because there were no disagreements, no verdicts were needed. The JavaScript was not opened or edited, and the reference was not changed after its first write.

## Scratch cross-checks (independent of the verifier)

Comparisons, about 3,300 in total, all passing after the harness fixes below:

| Check | Cases | Result |
|---|---|---|
| Every worked example in the spec | 11 | match |
| short-circuit-eval: `value` against Python `and`/`or`/`not` on random boolean expressions | 400 | match |
| short-circuit-eval: `evaluated` plus `skipped` equal the names in the expression, as a multiset | 400 | match |
| utf8-encoding encode: bytes equal `str.encode('utf-8')` for non-surrogate code points; round trip equals input | 300 | match |
| utf8-encoding decode: where strict `bytes.decode('utf-8')` succeeds, the spec decoder agrees | 2,000 random byte strings | match |
| closure-capture: equal to a real Python closure demonstration (while loop, by-value via default argument, late via the shared variable), for count 0 to 6 | 7 | match |
| map-filter-reduce: equal to a plain-loop reference | 300 | match |
| copying-gc-cheney: `order` equals the reachable set from the roots (no duplicates); `garbage` equals the rest | 300 | match |
| exception-unwind: hand-worked cases (single try/finally with uncaught exception; nested try with exception passing through two finally parts; throw inside finally replacing pending exception; finally outside try rejected) | 4 | match |

Two harness bugs were found during the run. Both were in the scratch generator, not in the reference:

1. The generator prefixed `!` onto an unparenthesised compound expression, so the text and the Python translation had different precedence.
2. The generator joined binary operands without parentheses, so the text parsed right-associatively in the generator tree but as written in the reference.

Both were fixed in scratch only. After the fix there were 0 failures. The reference was correct from the first write.

## Points where the spec is ambiguous or where Python differs

These are not disagreements. The reference follows the stated rule, and each point is listed so the writer and the spec owner can confirm the intended reading.

1. **short-circuit-eval, whitespace.** The spec says "Whitespace is ignored" but also says `*` must be "directly after a name". The reference treats whitespace as a token separator, so `a *` is read as starred `a*`, and `a b` is a syntax error. Reading whitespace as removed entirely would turn `a b` into the single name `ab`. The spec should say which is meant.
2. **exception-unwind, malformed statements.** The spec does not say what to do with an unknown keyword, a `call` or `throw` without a valid name, or an `end`/`try`/`finally`/`endtry` with trailing text. The reference returns `null` for all of these. It also accepts `print` with empty text and outputs `""`, and trims the text after the keyword.
3. **utf8-encoding decode, replacement rule.** The spec's one-byte-advance rule differs from `bytes.decode('utf-8', 'replace')`. For `E2 82` the spec gives two `FFFD` (`[65533, 65533]`), while Python's `replace` gives one (`[65533]`). The reference follows the spec. This is the simplification the brief describes.
4. **closure-capture, loop model.** The spec's model is a `while` loop that creates the closure, then increments. A Python `for` loop gives `[2, 2, 2]` for count 3 in the late case, not `[3, 3, 3]`. The reference follows the spec model, which matches a `while` loop.

## Spec review of summary, complexity and pseudocode

`docs/algo_specs/gaps-prog.md` contains no `summary`, `complexity` or pseudocode sections. It holds only the input, result and conventions per algorithm, plus worked examples. So there was nothing in the spec to review for factual errors in these fields, and no such errors are listed. The catalogue entries for this group carry only `name`, `skill`, `domain` and `view`, with no summaries or complexity fields to check.

## Summary

| Item | Count |
|---|---|
| Algorithms checked | 9 |
| Verifier comparisons | 353 |
| Verifier disagreements | 0 |
| Reference fixes after first write | 0 |
| Scratch comparisons | about 3,300 |
| Scratch failures after harness fixes | 0 |
| Spec ambiguities noted | 4 |
| Summary, complexity or pseudocode errors found | not applicable (fields absent from spec) |

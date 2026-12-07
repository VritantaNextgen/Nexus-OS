# Algorithm check: gaps-swe-auto

Validator: independent Python reference at `tools/algo_ref/gaps-swe-auto.py`, written from `docs/algo_specs/gaps-swe-auto.md` and the catalogue entries for this group. The JavaScript (`site/algos/gaps-swe-auto.js`) was not opened.

## Scope
- 9 algorithms: boundary-value-analysis, equivalence-partitioning, branch-coverage, mutation-testing, critical-path, quorum-rw, lz77, json-parse, delta-debugging.
- All 9 are `REF` entries. Each answer is unique under the spec's conventions, so no `CHECK` was needed.

## Verifier run
`python3 tools/verify_algos.py --files gaps-swe-auto.js`
- Output: `algorithms=9 files=1 frames=3375 tests=46 random-runs=270`, `PASS (node half)`, `reference comparisons: 348`, `PASS`.
- Disagreements: none.

## Own checks (scratch: `/tmp/algo-gaps-swe-auto-validator/selfcheck.py`)
- Worked examples from the spec: 14 comparisons, all match. This covers every algorithm's worked example plus the negative-nominal and empty-input cases.
- Property checks: 9,031 comparisons, 0 failures.
  - critical-path: brute-force longest path through the DAG (400 random graphs) equals D; each returned path sums to D.
  - quorum-rw: when R + W > N, no successful read is stale and every successful read returns the last committed value (400 random scripts).
  - lz77: decode(encode(x)) == x and triple ranges hold (600 random strings).
  - json-parse: cross-checked with `json.loads` (duplicate keys rejected, unrestricted control characters allowed, NaN/Infinity rejected) on 800 random texts, valid and mutated. Every text the spec accepts matches `json.loads`; no text the spec rejects is accepted.
  - delta-debugging: the worked example gives 27 tests and `xy`; 500 random inputs give results that still fail and are 1-minimal.

## Findings
1. Reference bug, fixed (reference was wrong, JS not involved). The quorum-rw `write` parser required 5 tokens instead of 4, so every valid write was rejected. The self-check caught it before the verifier run. Verdict: reference fixed.
2. Spec gaps, resolved by the reference, not by JS changes:
   - critical-path: the spec does not say how an empty piece between commas (for example a trailing comma) is handled. The reference returns `null`, because an empty piece has no activity name.
   - critical-path: a dependency listed twice on one activity is accepted and treated as one dependency. The spec does not forbid it.
   - branch-coverage: a self-loop such as `A-A` is an arrow and counts as a branch when its source has two or more distinct arrows out. The spec does not mention self-loops.
   - json-parse: the spec forbids newlines and raw `\r`, but `json.loads` accepts them. The cross-check treats a `json.loads` acceptance of a text containing these characters as expected.
   Verdict for each: spec ambiguous (minor). None of these produced a disagreement.

## Summary, complexity and pseudocode review
Not performed. `docs/algo_specs/gaps-swe-auto.md` contains no summary, complexity or pseudocode fields; those live in the JavaScript, which this validator was instructed not to open.

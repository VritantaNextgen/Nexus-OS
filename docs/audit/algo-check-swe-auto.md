# Algorithm check: swe-auto

Validator: independent reference, written from `docs/ALGO_BRIEF.md`, `docs/algo_catalogue.json`, `docs/algo_specs/swe-auto.md` and `tools/algo_ref/examples.py` (file shape only). The JavaScript was not opened. The verifier was run as `python3 tools/verify_algos.py --files swe-auto.js`.

## Result

- Algorithms in group: 14 (line-diff, three-way-merge, semver-sort, dependency-resolution, round-robin-lb, cache-aside, retry-backoff, kmeans, linear-regression-gd, knn, perceptron, decision-tree-gini, naive-bayes, confusion-matrix).
- Reference: `tools/algo_ref/swe-auto.py`. All 14 are `REF` entries. Each spec result is unique under the spec's tie rules, so no `CHECK` entries were needed. Line-diff also asserts, inside the reference, that the edit script rebuilds both inputs and keeps exactly as many lines as a second, forward-direction LCS computation gives.
- Verifier run: `algorithms=14 files=1 frames=4430 tests=59 random-runs=420`, `PASS (node half)`, `reference comparisons: 522`, `PASS`.
- Disagreements between JavaScript and reference: **0**.

## Comparisons run

| Check | Runs | Mismatches |
|---|---|---|
| Verifier reference comparisons | 522 | 0 |
| Verifier random runs (14 algorithms, about 30 each) | 420 | 0 |
| Verifier spec tests counted by the verifier | 59 | 0 |
| Own check: spec worked examples and hand-checked values, all 14 algorithms (including the wrr trace, the k-means two-round example, the regression step and mse, the perceptron, the Gini split and the Naive Bayes scores) | 20 | 0 |
| Own check: line-diff shortest-script assertion on every run (both the verifier's runs and my tests) | every line-diff run | 0 assertion failures |
| Own check: extra sanity runs (least connections with hold 2; round robin; a 10-version semver precedence list including pre-release numeric and alphanumeric ordering) | 3 | 0 |

Scratch code: `/tmp/algo-auto-validator/selftest_swe.py`.

## Disagreements

None between the JavaScript and the reference.

One mismatch appeared during my own checks: the dependency-resolution cycle example `A->B, B->A, C->A`. My hand expectation listed `C` as stuck, but `C` has no incoming arrow, so it installs first and only `A` and `B` are stuck (`order` null, `stuck` `["A","B"]`). The reference was right, and I corrected my expectation. The reference was not changed, and the JavaScript was not involved.

## Spec review

- The spec's text does not carry summaries, complexity strings or pseudocode, so there were no such claims to check in the spec. The catalogue entries for this group have only `id`, `name`, `skill`, `domain`, `view` and `group`. The summary, complexity and pseudocode text is in `site/algos/swe-auto.js`, which I did not open, so this part of the brief is not done here.
- Spec points I checked by hand and found consistent with the textbook definitions: xorshift32 with shifts 13, 17 and 5 (the spec's seed-1 states `270369` and `67634689` both follow from the formula); semver precedence (numeric identifiers sort below alphanumeric ones, and a version with no pre-release is higher than one with a pre-release); Kahn's method with the smallest-name rule; the Gini score identity `N / D = pq(left)/|left| + pq(right)/|right|`.
- Ambiguity 1, low risk: the semver section says versions are "separated by spaces or commas", but the common convention says "split on runs of whitespace". The reference accepts both. The random runs did not expose a difference.
- Ambiguity 2, low risk: `linear-regression-gd` says the result is `null` "when there are no points". It is not stated whether the whole result is `null` or each field is. The reference returns a whole-result `null`. The verifier reported no disagreement, so the JavaScript either agrees with that reading on the random runs or none of them had empty `xs`; the verdict does not depend on which.
- Ambiguity 3, low risk: `round-robin-lb` says `weights` must match the server count, otherwise the run throws. For `requests = 0` with no servers, the spec does not say whether an empty `weights` is required. The reference requires the lengths to match in every case.

## Verdict summary

- JS wrong: 0.
- Reference fixed: 0.
- Spec ambiguous (not affecting this run): 3 (listed above).

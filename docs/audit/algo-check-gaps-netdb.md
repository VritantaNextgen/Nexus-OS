# Algorithm validator audit: gaps-netdb

Group: `gaps-netdb` (21 algorithms). Reference: `tools/algo_ref/gaps-netdb.py`.
Read only: `docs/ALGO_BRIEF.md`, `docs/algo_catalogue.json`, `docs/algo_specs/gaps-netdb.md`, `tools/algo_ref/examples.py`. The JavaScript was not opened or read by the validator; it was run only through `tools/verify_algos.py`.

## Result

- `python3 tools/verify_algos.py --files gaps-netdb.js`: `algorithms=21 files=1 frames=4946 tests=87 random-runs=630`, `PASS (node half)`, `reference comparisons: 801`, `PASS`.
- Disagreements between the verifier and the reference: 0. No JavaScript change was needed or made.
- Independent self-tests in `/tmp/algo-gaps-netdb-validator/selftest.py`: 790,662 comparisons, 0 failures after fixing two defects in the test harness (see "Harness defects" below).

## Disagreements

None reported by `verify_algos.py`.

## Harness defects found while validating (reference unchanged)

Two failures appeared in my own cross-checks. Both were defects in the checking code, not in the reference:

1. Dependency-preserving projection cross-check (171 failures). The projection enumeration skipped the empty subset, so dependencies with an empty left side (`->D`) were wrongly judged lost. Verdict: test wrong. Fixed the test to include the empty subset. The reference already matched the spec's Z-method, which gives `->D` as preserved when `D` is in the closure of the empty set.
2. Float cross-check for TCP RTO (11 failures). The float check used Python's `round`, which is half-even, while the spec requires round-half-up on `x * 100`. On exact half-cent values (for example 1513.125) the reference's 1513.13 is correct per spec. Verdict: test wrong. Switched the check to `floor(x * 100 + 0.5) / 100`.

## Checks run in the reference (by method)

- AMAT: exact `Fraction` recursion from the bottom, rounded half-up. Worked example reproduced.
- Carry-lookahead: exhaustive over 16 x 16 x 2 inputs. Carries from integer addition of the low bits; checked against the spec's explicit lookahead formulas `c1..c4`; sum checked as the bitwise sum of `p_i XOR c_i`.
- Non-restoring division: exhaustive over 16 x 15 inputs. Quotient and remainder checked against `divmod`; step string length 4 or 5. Worked example `-++-` reproduced.
- Float add: 4 x 4 x 4 x 4 sample grid. Mantissa range 100 to 999 and relative error below 1 percent against exact decimal values.
- IPv4 fragmentation: all `total` 21 to 300 by `mtu` 28 to 200. Offsets contiguous in 8-byte units, `mf` correct, non-final data a multiple of 8, data sum equals payload.
- TCP RTO: 300 random sample lists against a float RFC 6298 implementation with the spec's rounding. Worked example `2225` reproduced.
- DHCP DORA: spec worked example; order and withdrawn set by construction.
- BGP best path: 400 random inputs (0 to 4 routes) against an independent lexicographic `min` over the key tuple. Decision order as spec.
- Split horizon and poison reverse: worked example; 8 round counts; split equals poison (see spec note below); no costs above 16; both reach `[16, 16, 16]` after 8 rounds.
- Shannon and Nyquist: 4 bandwidths x 5 SNRs x 5 level counts against a `ln(x) / ln(2)` floating expression, with the spec's rounding; `maxLevels` checked as the exact integer boundary.
- CSMA/CA: 59 seeds with random outcome lists against a separately written xorshift32 step. Worked example draws `0x00042021` and `0x04080601` reproduced.
- SQL evaluation order: 21 minimum-salary values x 3 minimum counts, stage counts and rows recomputed independently.
- ER to relational: spec worked example reproduced; error paths (entity without key, entity declared twice, self link, unknown entity, unrecognised statement) raise; empty text gives no tables.
- B+ tree delete: spec worked example reproduced; 300 random insert/delete sequences checked for: remaining keys exactly as expected, sorted leaf chain, all leaves at one depth, node fill bounds.
- FD closure: spec worked example reproduced (`ABCD`, fired `[2, 1]`).
- Dependency preserving: spec worked example reproduced; 300 random FD and schema sets against an independent projection-based test (projections of F onto each schema, closure under their union). Lost list and preserved flag agreed on all cases.
- 4NF decomposition: spec worked example reproduced; 300 random inputs: every leaf is in 4NF with respect to the projected MVDs (no remaining violation); split text checked.
- Linear hashing: spec worked example reproduced; 300 random key lists: key multiset preserved, each key in a bucket reachable by its hash at the current or next level, bucket count equals `N0 * 2^level + pointer`.
- Join order DP: 200 random instances (1 to 4 relations) against brute force over all left-deep permutations; cost matches within rounding, and the returned order achieves the minimum cost.
- DB checkpoint: spec worked example reproduced; 300 random valid logs; `kept` equals records minus `truncateBefore`.
- Shadow paging: spec worked example reproduced; 300 random operation sequences: table maps distinct physical pages; freed pages are among allocated pages or the initial pages.

Totals: 21 algorithms; 790,662 self-test comparisons; 801 reference comparisons, 87 tests and 630 random runs in the verifier; 4,946 frames rendered and checked by the verifier.

## Spec ambiguities and observations

These are not JavaScript disagreements. The verifier passed, so the JavaScript matches the reading I used, at least on the inputs the verifier ran. The main session should decide whether the spec wording should change.

1. Split horizon and poison reverse are defined identically in the spec. Under "split", a neighbour whose next hop is this router is counted as 16, and under "poison" it is also 16. The two modes therefore always give the same history. This is consistent with the stated rule ("the route is omitted, which counts as unreachable"), but the two modes are not distinguishable in the lab. Consider making "split" omit the candidate entirely, or stating that the modes are equal in cost by design.
2. ER to relational, column order for 1:1. The 1:N sentence places foreign key columns after the own attributes and then the link attributes. The 1:1 sentence can be read as placing link attributes before the foreign key columns. I used the same order for both: own attributes, foreign key columns, then link attributes. The spec should state the order explicitly.
3. ER to relational, other choices the spec leaves open: empty statements (for example from a trailing `;`) are skipped; an entity may be declared after a link that uses it; link attributes may not carry `*`.
4. Join order DP, read-back. The spec says the record is reversed to give the join order, but the record as described omits the relation left at the end. The worked example (`R3, R2, R1`) includes it. I followed the example.
5. Decompose 4NF, dependency text. The spec does not say whether `X` in `S: X->->Y` is printed sorted. I printed it sorted (single letters in all examples, so no effect there).
6. CSMA/CA wording. "Each call does three xorshift32 steps" is read as one call performing the three operations (`x ^= x << 13`, `x ^= x >> 17`, `x ^= x << 5`). The worked example's draws (`0x00042021`, `0x04080601`) confirm this reading.
7. Dependency preserving and FD closure accept empty left sides (for example `->D`) and empty start sets. The spec implies this; it is worth stating.
8. TCP RTO cites "RFC 6298, section 2.4" for the 1-second floor. I did not check the section number against the RFC text.

## Review of summaries, complexity and pseudocode

The spec file `docs/algo_specs/gaps-netdb.md` contains no `summary`, `complexity` or pseudocode fields. The catalogue holds names only. So there was nothing in the spec to review for factual errors, and the count of factual errors found is 0 by this scope. The brief asks for these to be reviewed; they live in `site/algos/gaps-netdb.js`, which the validator was instructed not to read. They need a separate review by someone who may read the writer's files.

# Algorithm validator audit: math-geometry

Validator scope: `tools/algo_ref/math-geometry.py`, written from `docs/algo_catalogue.json` (group entries), `docs/algo_specs/math-geometry.md` and `tools/algo_ref/examples.py` (shape only). The JavaScript (`site/algos/math-geometry.js`) was not opened by the validator. Scratch files are in `/tmp/algo-math-geometry-validator`.

## Gate result

`python3 tools/verify_algos.py --files math-geometry.js`

- algorithms = 15, files = 1, frames = 9114, tests = 73, random runs = 450
- `PASS (node half)`
- reference comparisons = 583, `PASS`
- Disagreements between the JavaScript and the reference: **0**

## Algorithms and method

| id | Reference kind | Independent method used |
|---|---|---|
| gcd-euclid | REF | `math.gcd` (checked against the spec's Euclid loop over 200 x 200 pairs) |
| extended-euclid | CHECK | identity `a*x + m*y == g`, `pow(a, -1, m)` for the inverse, spec recipe for x and y |
| sieve | REF | trial division per number (not a sieve) |
| miller-rabin | REF | trial division for `prime`, Miller-Rabin with `pow()` for `witness` |
| prime-factorization | REF | smallest-prime-factor sieve (not trial division) |
| pascal-triangle | REF | `math.comb` |
| fisher-yates | REF | spec's xorshift32 generator, exact integer index |
| reservoir-sampling | REF | spec's xorshift32 generator, exact integer index |
| convex-hull | REF | brute force: a point is a corner if it is not in the hull of the other points |
| segment-intersection | REF | orientation tests (spec rule) |
| point-in-polygon | REF | spec crossing count (`inside` = count is odd) |
| newton-sqrt | REF | spec float order; rounding cross-checked against `math.isqrt` |
| horner | REF | direct polynomial sum |
| bit-count | REF | `bin(n).count('1')` |
| game-of-life | REF | explicit neighbour count, bounded 8 x 8 board |

Algorithms checked: **15** (all catalogue entries of the group).

## Comparisons run

Gate comparisons (verifier): 583, all agree.

Independent cross-checks run on the reference itself:

| Check | Cases | Result |
|---|---|---|
| Spec worked examples (one per section, plus a second Game of Life example and the extended-euclid identity) | 16 | all match |
| Miller-Rabin reference vs trial division, full spec input range | 0 to 1,000,000 | 0 disagreements |
| Newton `root` (spec float order) vs exact rounding by `math.isqrt` | 0 to 10,000 | 0 disagreements; max steps = 12 |
| xorshift32 first raw outputs, seed 1 | 3 | 270369, 67634689, 2647435461 (matches spec) |
| Segment intersection: orientation REF vs exact parametric test with `Fraction` | 300,000 random | 0 disagreements |
| Point in polygon: `inside` vs winding number, strictly interior points | 20,000 random triangles and points | 0 disagreements |
| Point in polygon: boundary points where the spec rule might differ from winding | seen in the same run | 0 cases |
| Convex hull: brute force vs monotone chain (spec algorithm) | 20,000 random sets of up to 8 points | 0 disagreements |
| Prime factorisation: REF vs trial division | 1 to 10,000 | 0 disagreements |
| Sieve REF vs trial division | 2 to 100 | match |
| gcd REF vs `math.gcd` (self-consistency) | 200 x 200 | 0 disagreements |

## Miller-Rabin claim (bases 2, 3, 5, 7 exact below 3,215,031,751)

**Verdict: confirmed.** The spec's claim holds for every n below the bound.

Method: a C program (`/tmp/algo-math-geometry-validator/mr_full.c`, gcc -O2) tested every n from 11 to 3,215,031,750 that is not divisible by 2, 3, 5 or 7. That is 734,864,399 candidates. For each n that bases 2, 3, 5, 7 call prime (154,287,843 numbers), the program checked a second test with bases 2, 3, 5, 7, 11. That second test is a published deterministic set below 2,152,302,898,747; this bound was taken from the literature, not recomputed here. For n that bases 2, 3, 5, 7 call composite, the answer is composite for every prime, since Miller-Rabin never rejects a prime.

Result: one mismatch was printed, at n = 11. This is a bug in the scratch oracle, not in the claim. The oracle used base 11 against n = 11, so the base equalled n and the test failed on a prime. No other n disagreed, so the claim is confirmed for all n below 3,215,031,751.

Boundary check: 3,215,031,751 passes bases 2, 3, 5, 7 (so the bound is tight) and fails the 5-base oracle, so it is composite. The spec's worked example for `n = 221` (witness 2) also matches. The spec's input range is only 0 to 1,000,000, so the claim is not needed for tests; the check is for the wording.

## Disagreements and verdicts

**None.** The verifier reported zero disagreements.

The only failure seen during this audit was the scratch oracle at n = 11 (described above). It was a bug in the scratch harness, so no reference change and no JavaScript change was needed.

No reference was changed during this audit: the reference file was written once, and every later check agreed with it.

## Spec review (summary, complexity, pseudocode)

The spec file (`docs/algo_specs/math-geometry.md`) does not contain `summary`, `complexity` or pseudocode text; those fields live in the JavaScript and the catalogue, and the validator did not open the JavaScript. The catalogue entries for this group carry only `id`, `name`, `skill`, `domain`, `view` and `group`. So there was nothing to check for summary, complexity or pseudocode factual errors.

Checks on the spec's own statements that the validator could test:

- Worked examples: all 16 examples in the spec match the reference output.
- Miller-Rabin products below 10^12: true for n up to 1,000,000.
- Miller-Rabin bound 3,215,031,751: confirmed (see above).
- Newton: the spec's float order gives the same 2-decimal root as exact rounding for every n from 0 to 10,000.

Factual errors found in the spec: **0**.

Observations (not errors):

- `extended-euclid`: the spec's `x` and `y` are not unique in general. The spec fixes them by its recipe, so the reference checks the recipe values and does not accept other valid pairs. This is consistent with the spec as written.
- `point-in-polygon`: the spec's `inside` (count is odd) and winding number agree on all tested interior points. On boundary points the spec rule decides, as the spec says; the random sample produced no such case that differed.

## Notes for the writer

- No disagreement required a JavaScript change, and none was made. The JavaScript was not opened by the validator.
- `verify_algos.py` passes with the current reference file. No change to the spec is needed for this group.

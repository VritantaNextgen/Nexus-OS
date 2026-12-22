# Algorithm content review: math-geometry

Reviewer: content editor pass over the learner-facing text. Edited files: `site/algos/math-geometry.js` (text only, plus one frame line index) and `docs/algo_specs/math-geometry.md` (prose only). No logic, results, tests, `gen` or input keys were changed. Scratch files are in `/tmp/algo-content-prog-math`.

## Gate

- `python3 tools/verify_algos.py --files math-geometry.js`: algorithms=15, frames=9114, tests=73, random-runs=450, **PASS (node half)**, reference comparisons 583, **PASS**.
- Frame count is unchanged from before the edit.

## Counts

| Kind | Count |
|---|---|
| Factual fixes (accuracy, overclaim, imprecise definition) | 9 |
| Clarity fixes (terms defined, notes made precise, wording) | 13 |
| Frame line-index fixes | 1 |
| Lab simplifications made visible | 1 |
| Spec ambiguities resolved | 2 |

The 24 text edits touch 25 string locations, because the cross-product note in `convex-hull` appears in both the lower and upper chains.

## Factual fixes

1. **gcd-euclid summary.** "inside cryptography" overstated the use of Euclid's algorithm. Now "in some cryptographic computations".
2. **extended-euclid summary.** The inverse was described as "the number that multiplies a to give 1 when you count around m", which is not a precise definition. Now: the whole number v that makes a × v leave remainder 1 when divided by m. Also "RSA-style cryptography" hedged to "many cryptosystems such as RSA".
3. **miller-rabin summary.** "Real libraries run the same test on numbers with hundreds of digits" was an overclaim about one method. Now: libraries that test numbers with hundreds of digits use more bases, often random ones.
4. **fisher-yates summary.** "the standard way" changed to "a standard way".
5. **horner summary.** "the standard way to evaluate polynomials" changed to "a common way".
6. **bit-count summary.** "compilers use this trick when they do not" was an unhedged claim about processors and compilers. Now: many processors have a popcount instruction; where a processor lacks one, software often uses a trick like this one.
7. **segment-intersection summary.** "Maps, games and drawing tools use this test" was an overgeneral claim. Now: games and drawing tools often use tests like this one.
8. **point-in-polygon summary.** "drawing tools use it" changed to "drawing tools often use it to find the shape under the mouse".
9. **newton-sqrt summary, last sentence.** "The same averaging idea, with a different formula, finds roots of many other functions" was inaccurate: general Newton's method follows the tangent line. Now says that.

## Simplification made visible

- **fisher-yates summary.** The seeded generator is a simple teaching generator and is not safe for secrets. Also defines "seed".

## Frame line-index fix

- **sieve-of-eratosthenes, "is not crossed out, so p is prime".** Was line 1 (the `for` loop). The note describes the decision in `if p is unmarked: p is prime`, which is line 2. Now line 2, matching the skip frame that already lights line 2.

## Clarity fixes

- **miller-rabin summary.** Defines "base" (a small whole number used as a test) and "witness" (a base that proves n composite). The rule for a witness is stated as "no step lands on 1 or n - 1 where the test requires it" instead of "never shows 1 or n - 1 in the right place".
- **miller-rabin bit frames.** Each bit frame now says what the step does ("square, then multiply by a" for a 1 bit, "square" for a 0 bit) before giving the new value of x.
- **pascal-triangle summary.** "This works because a new item is either chosen or not chosen" replaced by a precise statement: every choice of k items from n either includes the newest item or does not. Also "the huge factorials that overflow a computer" now says "can overflow a computer's numbers".
- **reservoir-sampling frame 0.** "replaces a random slot with the right chance" replaced by "may replace a random slot, with the chance that keeps every item equally likely".
- **convex-hull frames (lower and upper chain).** The cross product is explained the first time it is used: a positive value means a left turn, and zero means the three points lie in a line. Previously "cross product -4, which is 0 or negative" appeared with no explanation.
- **point-in-polygon summary.** The half-open rule is now stated as the rule itself: an edge counts only if one end lies strictly above the point's height and the other does not.
- **point-in-polygon final frame.** "3 crossing(s) is odd" changed to "3 crossing(s), an odd count, so Q is inside" (and the even case likewise).
- **newton-sqrt frame 3.** The step size was printed to 6 decimals, so a step that is below 0.000000001 showed as "0.000000", which looks like a contradiction. Steps below 0.000001 are now printed in exponent form (for example 2.0e-9).
- **horner-rule comparison.** "computing each power separately" changed to "computing each power from scratch, one multiplication at a time", so the n squared over 2 count has a stated method.
- **game-of-life frames 2 and 3.** Grammar fixed: "1 survives" and "2 die", and "2 are born" (not "2 is or are born").

## Spec ambiguities resolved (`docs/algo_specs/math-geometry.md`)

1. **extended-euclid.** `x` and `y` are not unique: for any integer k, `x + k × m` and `y - k × a` also satisfy the identity. The spec now says the result is the pair the recipe produces, and a second implementer must follow the recipe exactly. (Audit observation.)
2. **point-in-polygon.** Points on an edge or corner get no special treatment: the same rule decides them, so the answer may be inside or outside, and no separate boundary test should be used. (Audit observation.)

## Checked and left unchanged

Euclid's O(log min(a, b)) and the default run (21); extended Euclid's identity and the inverse 5 for 3 mod 7; sieve O(n log log n) and the 30-step run; Miller-Rabin's bases 2, 3, 5, 7 exact below 3,215,031,751 and the 221 witness trace (values 2, 8, 64, 15, 8, 128, 30); prime factorisation; Pascal's triangle values; Fisher-Yates and reservoir sampling pseudocode against the steps; convex hull monotone chain O(n log n) and counter-clockwise corners; segment crossing by orientation tests; point-in-polygon's half-open rule and integer-only test (no division); Newton's quadratic convergence; Horner's n multiplications; Game of Life rules (survive on 2 or 3, born on exactly 3), with the 8 by 8 board and dead edges stated.

# Algorithm check: heaps group

Validator: independent Python reference written from `docs/algo_specs/heaps.md` and `docs/algo_catalogue.json` only. The JavaScript (`site/algos/heaps.js`) was not opened.

## Scope

Eight algorithms, all with `view: tree` or `view: array` in the catalogue:

| id | Reference method |
|---|---|
| heap-insert | `heapq.heappush` (its sift-up uses the same strict rule, so the array is identical) |
| heap-extract | Heap built by the spec's insert rule, then the spec's sift-down. Removed value cross-checked against `min(keys)` |
| build-heap | Floyd's method with the spec's sift-down. Not an independent method (see below) |
| k-way-merge | `sorted` over all numbers, since the output is the sorted multiset |
| top-k | `heapq.nlargest` |
| running-median | Sorted list with `bisect.insort`, median read from the middle of each prefix |
| heap-decrease-key | Own item-tracking build and decrease-key, following the spec's sift-up rule |
| dary-heap | The spec's d-ary insert and sift-down, with `d` taken from the input |

Reference file: `tools/algo_ref/heaps.py` (`REF` for all eight; no `CHECK` needed because every spec result is unique).

## Comparisons run

1. `python3 tools/verify_algos.py --files heaps.js`: `PASS`, 8 algorithms, 38 tests, 240 random runs (30 per algorithm), 240 reference comparisons, `PASS`.
2. Worked examples from the spec text: 11 expected values, all match (heap-insert, heap-extract (two cases), build-heap (two cases), k-way-merge, top-k, running-median, heap-decrease-key, dary-heap with d=3 and d=4).
3. Spec edge cases: `top-k` with empty values and with k above the length, `k-way-merge` with empty and blank-list input, `running-median` with one value and with none.
4. Property checks on 3000 random inputs (scratch script, `/tmp/algo-heaps-validator/check.py`):
   - heap-insert equals `heapq.heappush` element by element;
   - build-heap is a valid min-heap and a permutation of the keys;
   - dary-heap with d=2 equals heap-extract;
   - top-k equals `sorted(values, reverse=True)[:k]`;
   - running-median equals a direct sort-based median at each prefix;
   - heap-decrease-key gives a valid heap, a bijective `slotOf`, and the new value at the item's slot.

## Disagreements

None. The verifier reported no disagreement on any of the 240 random runs, and no reference was changed after its first run.

## Verdicts

No disagreements, so no verdicts were needed. No reference was fixed after writing, and the JavaScript was not touched.

## Limits of this check

- **build-heap and heap-extract, d-ary extract:** the spec fixes exact arrays, and there is no second method that gives the same arrays (heapq's `heapify` and `heappop` sift differently). The reference therefore re-implements the spec's sift-down, so it shares that rule with the JavaScript. Confidence in those comparisons rests on the hand-checked worked examples and the structural properties above, not on method independence.
- **Spec summary, complexity and pseudocode:** `docs/algo_specs/heaps.md` contains only input, result and conventions. It has no `summary`, `complexity` or pseudocode, so those could not be reviewed against the spec. This was not checked and is not certified.

## Factual observations in the spec

Checked by hand; all statements are correct. Two wording points:

1. **top-k, Conventions:** "The result is the heap's values sorted in descending order. Equal to the top of the input, `sorted(values, reverse=True)[:k]`." The phrase "Equal to the top of the input" is unclear. It should say the result equals the first `k` items of `sorted(values, reverse=True)`. The meaning is still correct.
2. **heap-decrease-key, Conventions:** "sift up from `at` with the shared insert rule". "Shared insert rule" is used for the sift-up in the shared conventions, but the shared section names it "Sift up (used on insert)". The rule is the same, so this is a naming inconsistency only.

Everything else checked: parent and child index formulas (binary and d-ary), the build-heap `start = n // 2 - 1` (gives -1 for n < 2), the tie-breaking rules, the worked examples (each step rechecked by hand), the d=4 result of dary-heap, and the running-median algorithm sketch.

## Verifier note

The brief names `node tools/verify_algos.js`. The task named `python3 tools/verify_algos.py`, which is the command that was run. It accepted `--files heaps.js` and ran this group only.

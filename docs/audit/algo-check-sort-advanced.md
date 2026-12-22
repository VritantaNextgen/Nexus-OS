# Independent validation: sort-advanced group

Validator: `tools/algo_ref/sort-advanced.py`, written from `docs/algo_specs/sort-advanced.md` and `docs/algo_catalogue.json` only. The JavaScript (`site/algos/sort-advanced.js`) was not opened. Scratch files are in `/tmp/algo-sort-advanced-validator`.

## Result of the gate

`python3 tools/verify_algos.py --files sort-advanced.js` (final run):

- algorithms=11, tests=48, random-runs=330 (11 algorithms x 30 random inputs)
- node half: PASS
- reference comparisons: 330
- 3 reference problems, all for `external-merge`: 30 of 30 random inputs disagree.

The other 10 algorithms agree with the reference on all 30 random inputs each.

## Algorithms checked

| id | Reference method | Result |
|---|---|---|
| merge-sort | `sorted()` | agrees (30/30) |
| merge-sort-bottom-up | `sorted()` | agrees (30/30) |
| quicksort-lomuto | `sorted()` | agrees (30/30) |
| quicksort-hoare | `sorted()` | agrees (30/30) |
| quicksort-3way | `sorted()` | agrees (30/30) |
| heap-sort | `heapq.heapify` and repeated `heappop` | agrees (30/30) |
| counting-sort | frequency table expanded over 0..20 with `collections.Counter` | agrees (30/30) |
| radix-sort-lsd | `sorted()` | agrees (30/30) |
| bucket-sort | `sorted()` | agrees (30/30) |
| quickselect | `sorted(arr)[k-1]`, `None` when `k > n` | agrees (30/30) |
| external-merge | parse per spec, check each run is non-decreasing, then sort the concatenation | 0/30 agree (see below) |

Comparisons run: 330 random comparisons from the verifier, plus about 2,000 self-checks of my own references (heap-sort and counting-sort against `sorted()`, 0 mismatches), plus hand checks of the spec's worked examples and of the external-merge parser on edge inputs.

## Disagreements and verdicts

### D1. Reference input shape (external-merge) - reference fixed

- **Failing input:** `runs = "17 19 26 28"` (and every other random input for this algorithm).
- **What happened:** my first reference read `inp["runs"]`. The harness passes the bare text for this single `text` input, so the reference raised `TypeError`.
- **Verdict:** reference fixed. The reference now accepts a bare string or a dict with `runs`. This is my error, not the JavaScript's.

### D2. JavaScript returns `null` for valid input (external-merge) - JS wrong per spec, cause not located

- **Failing inputs:** `"17 19 26 28"` (expected `[17, 19, 26, 28]`, got `null`); `"3 5 25 | 7 9 13 23"` (expected `[3, 5, 7, 9, 13, 23, 25]`, got `null`). The same pattern holds for all 30 random inputs.
- **Reference check, by hand:** `"17 19 26 28"` has one run with four tokens, all whole numbers, non-decreasing, so the spec's result is `[17, 19, 26, 28]`. `"3 5 25 | 7 9 13 23"` has two sorted runs, so the result is the sorted union. The reference matches the spec on these.
- **Spec's own worked example** (`"1 4 9 | 2 3 8 | 0 5"` gives `[0, 1, 2, 3, 4, 5, 8, 9]`) is reproduced exactly by the reference.
- **Verdict:** the JavaScript disagrees with the spec on every random input. The spec is clear that valid sorted runs give a sorted list, so the JavaScript is wrong against the spec. I did not open the JavaScript, so I cannot say whether the fault is in the parser, in how the engine hands over the input, or elsewhere. The writer should check how `run()` receives the `runs` text. The JavaScript's own tests pass, which suggests the fault is limited to the random-input path or to how the text is received. The writer should investigate; I did not touch the JavaScript.
- **Contributing spec ambiguity (see S1):** the spec names the input key `runs`, but for a single `text` input it does not say whether `run()` receives the bare string or `{ runs: string }`. The other algorithms in the group receive `{ arr: ... }`.

No other disagreements.

## Spec review

The spec contains no `summary` or `complexity` fields, and no pseudocode lines (those live in the catalogue or the JavaScript). I checked the conventions, worked examples and result shapes:

- **S1 (ambiguity, external-merge):** the input is named `runs` but the spec does not say whether the value is passed bare or wrapped. Recommend stating it explicitly.
- **S2 (internal inconsistency):** the shared rules say "All results are exact integers or arrays of integers", but `quickselect` returns `null` when `k > n` and `external-merge` returns `null` on parse failure or an unsorted run. Recommend amending the shared rule to say that `null` is also a valid result where the algorithm's own section says so.
- **S3 (minor, external-merge parsing):** a segment that contains only separators, such as `", ,"`, survives the "drop empty segments" step (it is non-empty after trimming) and becomes an empty run. This does not change the result (empty runs contribute nothing), but the spec could say so.
- **S4 (minor, counting-sort):** "`k` is undefined when the array is empty" is correct but could be read as an error; the result `[]` is what matters, and the spec already gives it.

Checked and correct: the merge-sort, bottom-up merge, Lomuto, Hoare, three-way, heap-sort, counting, radix, bucket, quickselect and external-merge worked examples. I re-traced each step by hand; each final result matches the spec.

## Summary of counts

- Algorithms in the group: 11
- Algorithms agreeing with the reference on all random inputs: 10
- Disagreements found: 2 (D1, D2), plus the 30 random inputs that make up D2
- Verdicts: 1 reference fixed (D1), 1 JavaScript wrong against the spec (D2, cause not located)
- Spec issues: 4 (S1 to S4), 2 of them substantive (S1, S2)

## Side note

During the work I ran `verify_algos.py` once without `--files` (by mistake, via `--help`). It ran every group. The extra output reported missing independent references for other groups, such as `dp.js`, `os-memory.js` and `search.js`. I did not edit any file for those groups.

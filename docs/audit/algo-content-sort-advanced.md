# Content review: sort-advanced

Scope: the learner-facing text in `site/algos/sort-advanced.js` (summary, complexity, notes) and the prose of `docs/algo_specs/sort-advanced.md`. No logic, results, tests, `gen`, input keys, or pseudocode lines were changed. Every frame still points at the same pseudocode line, and the frame counts are unchanged (default-run frame total 10420).

Gate after editing: `python3 tools/verify_algos.py --files sort-advanced.js` prints `PASS (node half)`, then `PASS` with 411 reference comparisons.

Note on the earlier audit: `docs/audit/algo-check-sort-advanced.md` reports external-merge returning `null` on random inputs (its D2). That no longer reproduces: the current file passes all 330 random runs, so that audit entry is stale.

## What was checked

- Summary and complexity for all 11 algorithms.
- Pseudocode against what each algorithm does, and that each note lights the right line (line maps for merge, Lomuto, Hoare, 3-way, heap, counting, radix, bucket, quickselect and k-way merge all checked).
- Every spec worked example, re-traced by hand. All 11 give the stated results and intermediate states.
- Names: all standard (merge sort, Lomuto and Hoare partitions, Dutch national flag, heap sort, LSD radix sort, quickselect, external sorting).
- Terms defined before use, and "why" as well as "what".

## Changes

| # | Where | Type | Before | After | Why |
|---|---|---|---|---|---|
| 1 | heap-sort first note | factual | "The largest item is always at the top, index 0." | "Once the heap is built, its largest item is at the top, index 0." | Before the build the top is not yet the largest, so "always" was false on the first frame. |
| 2 | heap-sort summary | clarity | "...sift the new top down into its place." | Adds: "Sifting down means swapping an item with its larger child until no child is larger." | "Sift" was used without a definition. |
| 3 | heap-sort build note | clarity | "Build the heap: sift node i down, so the subtree below it becomes a heap." | Adds the meaning in brackets: "(swap it with its larger child until no child is larger)". | Learners meet this note before the summary is read in full. |
| 4 | quicksort-hoare summary | factual | "When the pointers meet or cross, the split falls between them." | "...the split falls after the right pointer's index." | The code and spec split after index `p = j`, the right pointer, not between the two pointers. |
| 5 | quicksort-3way summary | factual (overclaim) | "...where plain quicksort keeps sorting equal items over and over." | "...Lomuto quicksort slows to quadratic time on such rows, because every item equal to the pivot lands on one side." | Hoare partition handles repeated values well, so "plain quicksort" was too broad. The slowdown is specific to Lomuto, which sends all items equal to the pivot to the left. |
| 6 | counting-sort summary | factual (off-by-one ambiguity) | "...running totals, which give the last output position of each value." | "The total for a value counts the items that are that value or smaller, so it marks the last output slot for that value, counting from 1." | Output positions are 0-based in the code (`out[count[v]]`), so "position" was ambiguous by one. The new sentence states what the total counts and that slots are counted from 1. |
| 7 | bucket-sort summary and complexity line | factual | Summary: "about n squared over 10 steps for evenly spread values". Complexity: "about n² / 10 (insertion sort inside each bucket)". | Summary: each bucket holds about n / 10 items and the shifts add up to about n² / 40. Complexity: "about n² / 40 shifts on average". | With n evenly spread items in 10 buckets, average insertion-sort shifts are about 10 × (n/10)² / 4 = n² / 40. The old n² / 10 is the worst case inside the buckets, not the average. |
| 8 | external-merge summary | factual (overclaim) | "This is how data too big for memory is sorted: ..." | "This merge is the core of external sorting, the method for data too big for memory: ..." | The k-way merge is the merge step of external sorting, not the whole method. The old sentence claimed more than the algorithm does. |

## Spec changes (`docs/algo_specs/sort-advanced.md`)

| # | Section | Type | Before | After | Why |
|---|---|---|---|---|---|
| 9 | shared rules, results | factual (internal contradiction, audit S2) | "All results are exact integers or arrays of integers." | Adds: "The one exception is `null`, which a section may return to mean 'no answer' (quickselect and external-merge say when)." | quickselect and external-merge return `null`, so the shared rule contradicted their sections. |
| 10 | external-merge, input | clarity (audit S1) | "**Input:** `runs`: text, at most 60 characters." | "Input: the input object has one key, `runs`, whose value is a string ... Written as an object it is `{ "runs": "1 4 9 \| 2 3 8 \| 0 5" }`." | The spec did not say whether the value is bare or wrapped. The JavaScript and the reference both use the `{ runs }` object form. |
| 11 | external-merge, parsing | clarity (audit S3) | Parsing rules did not cover a segment with only separators. | Adds: a segment such as `", ,"` is not dropped by the first step, but has no tokens, so it is an empty run and adds nothing. | The result is unchanged, but a second implementer could read the step order differently. |

## Checked and left unchanged

- Merge-sort (top-down and bottom-up): complexity, stability and buffer claims are correct.
- Lomuto quicksort: average and worst-case claims, and the sorted-input worst case, are correct.
- Quicksort-hoare complexity and stability claims are correct.
- Heap sort: n log n in every case, O(1) extra space, not stable. Correct.
- Counting, radix: stability and cost claims are correct.
- Quickselect: average O(n), worst O(n²), and the `null` case for k > n are correct.
- External-merge: O(N log k) and tie-breaking by earlier run are correct.

## Counts

- Factual or precision fixes: 6 in the text (changes 1, 4, 5, 6, 7, 8), plus 1 spec contradiction (change 9). Total 7.
- Clarity fixes: 2 in the text (changes 2, 3), plus 2 spec clarifications (changes 10, 11). Total 4.
- Algorithms with no text change: 4 (merge-sort, merge-sort-bottom-up, quicksort-lomuto, quickselect), each checked and kept.

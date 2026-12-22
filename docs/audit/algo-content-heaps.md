# Algorithm content review: heaps group

Reviewer: content editor. Scope: learner-facing text only in `site/algos/heaps.js` (summary, complexity, name, family, pseudocode, input labels, preset labels, note strings) and the prose of `docs/algo_specs/heaps.md`. No logic, results, tests, generators or input keys were changed. The pseudocode line count did not change, so every frame's line index still points at the same line.

## Checks made

- Every summary and complexity line checked against the textbook definition. Binary heap insert and extract are O(log n) worst case per operation. Build-heap (Floyd) is O(n). Top-k with a size-k min-heap is O(n log k). Running median is O(log n) per value. d-ary extract is O(d log_d n) comparisons and insert is O(log_d n) swaps. Decrease-key is O(log n).
- Every default run's notes were rechecked by hand against the arrays they describe, step by step, for all eight algorithms. The arithmetic and the array states in the notes are correct. The result of each default run matches the spec's worked example for the same input.
- Every note's pseudocode line index was checked. Each frame lights the line that matches what the step does.
- Names checked against standard usage: "Binary heap", "Floyd", "k-way merge", "top-k", "running median (two heaps)", "indexed priority queue (decrease-key)", "d-ary heap". All are standard.

## Factual fixes (3)

1. **decrease-key summary, "Shrinking a value is the only change that keeps the heap cheap to fix."** Overclaim, and false. Raising a value is also O(log n), by sifting down. Changed to "Shortest-path algorithms such as Dijkstra often use this operation, and it costs O(log n)."
2. **decrease-key summary, "Shortest-path algorithms such as Dijkstra rely on this operation."** Overclaim. Many Dijkstra implementations use decrease-key, but some use lazy insertion instead. Changed to "often use" (merged into fix 1).
3. **decrease-key summary, "a smaller value can only break the rule at the item itself".** Imprecise. The broken rule is between the item and its parent. The children are unaffected, because they were at least the old value, which was bigger than the new one. Changed to "between the item and its parent".
4. **build-heap summary, "Every node in the bottom half is a leaf".** Imprecise. Nodes from index n/2 onward are the leaves, and that is not exactly "the bottom half" in every case. Changed to "Every node from index n/2 onward has no children, and a node with no children is already a one-item heap".

## Clarity fixes (6)

5. **build-heap frame, "Fix node 2 (value 3)" (and the same for nodes 1 and 0).** The spec and the lab use 0-based indices. Changed to "Fix index ${i}" so the learner is not asked to count nodes from 1.
6. **running-median frames, "1 values so far (odd count)".** Ungrammatical. Changed to "The count so far is 1 (odd): ..." and the even form the same way. This avoids a plural check in the code.
7. **running-median pseudocode line 5, "median = low top if low is bigger".** Ambiguous. "Bigger" could mean a larger value or more items. Changed to "if low has more items", which matches the frame text and the rule.
8. **docs/algo_specs/heaps.md, top-k Conventions, "Equal to the top of the input".** Unclear wording. Changed to "It equals the first `k` items of `sorted(values, reverse=True)`." The meaning is unchanged. This is the spec ambiguity listed in the check audit.
9. **docs/algo_specs/heaps.md, decrease-key Conventions, "with the shared insert rule".** Name mismatch. The shared conventions call this rule "Sift up (used on insert)". Changed to "with the sift-up rule from the shared conventions". This is the second spec ambiguity listed in the check audit.

## Items checked and left unchanged

- The spec's shared conventions (parent and child formulas, strict-comparison tie rules, `start = n // 2 - 1`).
- The complexity of heap-insert, heap-extract, k-way-merge and dary-heap, including "Stable: yes, when ties go to the earlier list" for k-way-merge.
- The worked examples in the spec for all eight entries (heap-insert `[1, 3, 8, 5]`, heap-extract `{"min": 1, "heap": [3, 5, 8]}`, build-heap `[1, 4, 3, 5, 10]`, k-way-merge `[1, 2, 3, 4, 5, 6, 7, 9]`, top-k `[5, 4]`, running-median `[5, 10, 5, 4]`, decrease-key, and dary-heap for d = 3 and d = 4).

## Verifier

`python3 tools/verify_algos.py --files heaps.js`: `algorithms=8 files=1 frames=4972 tests=38 random-runs=240`, `PASS (node half)`, `reference comparisons: 303`, `PASS`. The comparison count is higher than the 240 in the earlier check audit, which counted only the random runs. The verifier was not changed.

## Totals

- Factual fixes: 4 (fixes 1 to 4, of which fixes 1 and 2 are a single edit).
- Clarity fixes: 6 (fixes 5 to 9, where fix 9 is in the spec).
- Logic, results, tests, generators and input keys changed: none.

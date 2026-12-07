# Heaps and priority queues: input/result contract

This file is the contract for the `heaps` group. Every entry below has a `## <id>` section. Indices are 0-based unless a section says otherwise.

## Shared conventions (all heap entries)

- A **binary min-heap** is stored in an array `h` of length `n`. The parent of index `i` is `(i - 1) // 2` (rounded down). The children of index `i` are `2i + 1` and `2i + 2`, when those indices are less than `n`. The top, the smallest value, is `h[0]`.
- A **d-ary min-heap** (entry `dary-heap`) works the same way with `d` children. The parent of index `i` is `(i - 1) // d`. The children of index `i` are `d*i + 1` through `d*i + d`, keeping only those less than `n`.
- **Sift up** (used on insert): while the index `i` is greater than 0, let `p` be its parent. Swap `h[i]` and `h[p]` only if `h[p] > h[i]` (strictly). Otherwise stop. Equal values never move past each other.
- **Sift down** (used on extract and on build): while the index `i` has at least one child, let `c` be the smaller child. If there are two children, `c` is the right child only when `h[right] < h[left]` (strictly), so the left child wins a tie. Swap `h[i]` and `h[c]` only if `h[c] < h[i]` (strictly), then set `i = c`. Otherwise stop.
- Comparisons are on the number values. Ties are never reordered beyond what the rules above do.
- Numbers are whole integers in the entries below, so no rounding is needed except where a section says so.
- "Empty" means zero items. A missing answer is written as JSON `null`.
- Inputs that break a stated rule are rejected by the lab with an error and have no result. The gate never generates them, so the validator need not test them.

## heap-insert

**Input:** `keys`: `numbers`, whole integers from -99 to 99, at most 12 items, may be empty. The keys are inserted in the order given. The lab's default is `50 30 70 20 40 60 10 35`. The random generator produces 0 to 8 keys from -20 to 60.

**Result:** the array `h` after all inserts, as a JSON array of integers. `h[0]` is the smallest key. Empty keys give `[]`.

**Conventions:**
- Start with an empty array. For each key `k` in order, append `k` at index `n` (the old length), then sift up as in the shared conventions.
- Duplicates are kept. A key equal to its parent does not move.

**Worked example:** keys `[5, 3, 8, 1]`.
- Append 5: `[5]`.
- Append 3 at index 1. Parent index 0 holds 5, and 5 > 3, so swap: `[3, 5]`.
- Append 8 at index 2. Parent index 0 holds 3, and 3 > 8 is false, so it stays: `[3, 5, 8]`.
- Append 1 at index 3. Parent index 1 holds 5, and 5 > 1, so swap: `[3, 1, 8, 5]`. Now index 1 has parent index 0 holding 3, and 3 > 1, so swap: `[1, 3, 8, 5]`.
- Result: `[1, 3, 8, 5]`.

## heap-extract

**Input:** `keys`: `numbers`, whole integers from -99 to 99, at most 12 items, may be empty. The lab's default is `50 30 70 20 40 60 10`. The random generator produces 0 to 8 keys from -20 to 60.

**Result:** a JSON object `{"min": m, "heap": h}`.
- `m` is the value removed, that is the minimum of the heap built from the keys, or `null` if there were no keys.
- `h` is the array left after the removal, as a JSON array of integers.

**Conventions:**
- Build the heap first with the insert rule from `heap-insert` (append, then sift up). The lab shows this build, but the result depends only on the final array.
- Remove: `m = h[0]`. Move the last element to index 0 and shorten the array by one. If the array was a single item, it is now empty and `h` is `[]`. Then sift down from index 0 as in the shared conventions.

**Worked example:** keys `[5, 3, 8, 1]`.
- Build (as in `heap-insert`): `[1, 3, 8, 5]`.
- `m = 1`. Move the last element, 5, to index 0 and shorten: `[5, 3, 8]`.
- Sift down from index 0. Children: index 1 holds 3 and index 2 holds 8. The smaller child is index 1 (3). Since 3 < 5, swap: `[3, 5, 8]`. Index 1 has no children (its child index 3 is outside the array), so stop.
- Result: `{"min": 1, "heap": [3, 5, 8]}`.

Keys `[]` give `{"min": null, "heap": []}`.

## build-heap

**Input:** `keys`: `numbers`, whole integers from -99 to 99, at most 12 items, may be empty, in any order. The lab's default is `4 10 3 5 1 8`. The random generator produces 0 to 10 keys from -20 to 60.

**Result:** the array `h` after Floyd's method, as a JSON array of integers.

**Conventions:**
- Work in place on a copy of the keys. Let `n` be the length. Let `start = n // 2 - 1`, using integer division, so `start = -1` when `n < 2` (no work).
- For `i` from `start` down to `0`, sift down from `i` as in the shared conventions.
- The result is the final array, not a count of swaps.

**Worked example:** keys `[4, 10, 3, 5, 1]`, so `n = 5` and `start = 1`.
- `i = 1`, value 10. Children: index 3 holds 5, index 4 holds 1. The smaller is index 4 (1), since 1 < 5. Since 1 < 10, swap: `[4, 1, 3, 5, 10]`. Index 4 has no children.
- `i = 0`, value 4. Children: index 1 holds 1 and index 2 holds 3. The left child 1 is not beaten by 3, so `c = 1`. Since 1 < 4, swap: `[1, 4, 3, 5, 10]`. At index 1, children are index 3 (5) and index 4 (10). The smaller is 5, and 5 < 4 is false, so stop.
- Result: `[1, 4, 3, 5, 10]`.

Keys `[5, 4, 3, 2, 1]` give `[1, 2, 3, 5, 4]`.

## k-way-merge

**Input:** `lists`: `text`, at most 80 characters. Lists are separated by `|`. Within a list, numbers are separated by one or more spaces. Each number is a whole integer. A part that is empty after trimming is ignored. The lab's default is `1 4 7 | 2 5 | 3 6 9`. The random generator produces 1 to 3 lists, each with 0 to 4 numbers from -9 to 40, sorted, joined with ` | `.

Each list must be sorted from smallest to largest, with equal values allowed. A list that is not sorted is rejected.

**Result:** the merged array, as a JSON array of integers, in ascending order. All numbers from all lists appear, with multiplicity. Empty input gives `[]`.

**Conventions:**
- Number the non-empty lists 1, 2, 3, ... in the order written. The heap compares entries by value first, then by list number (the smaller list number wins a tie).
- Start with the first number of each non-empty list in the heap. Repeatedly remove the smallest entry, append its value to the output, and if its list has another number, put that next number into the heap.
- Because the output is the sorted multiset of all numbers, any valid implementation gives the same result.

**Worked example:** lists `1 4 7 | 2 5 | 3 6 9`.
- Heap starts with 1 (list 1), 2 (list 2), 3 (list 3). Remove 1, output `[1]`; push 4 from list 1.
- Remove 2, output `[1, 2]`; push 5 from list 2. Remove 3, output `[1, 2, 3]`; push 6 from list 3.
- Remove 4 (list 1), output `[1, 2, 3, 4]`; push 7 from list 1. Remove 5 (list 2), which has no more numbers, so nothing is pushed.
- Remove 6 (list 3), output `[1, 2, 3, 4, 5, 6]`; push 9 from list 3. Then 7 and 9 come out in order.
- Result: `[1, 2, 3, 4, 5, 6, 7, 9]`.

## top-k

**Input:** `values`: `numbers`, whole integers from -99 to 99, at most 12 items, may be empty. The lab's default is `3 1 4 1 5 9 2 6`. The random generator produces 0 to 10 values from -20 to 60. `k`: `int`, whole number from 1 to 12. The lab's default is `3`. The random generator produces `k` from 1 to 6.

**Result:** a JSON array of the `k` largest values, sorted from largest to smallest. If there are fewer than `k` values, return all of them, sorted largest first. Empty `values` give `[]`. Duplicates count separately.

**Conventions:**
- Keep a min-heap of at most `k` values. For each value `x` in order: if the heap has fewer than `k` items, push `x` (sift up). Otherwise, if `x > h[0]` (strictly), replace `h[0]` with `x` and sift down. Otherwise skip `x`.
- The result is the heap's values sorted in descending order. It equals the first `k` items of `sorted(values, reverse=True)`.

**Worked example:** values `[3, 1, 4, 1, 5]`, `k = 2`.
- Keep 3, then 1 (heap `[1, 3]`). 4 > 1, so replace the top: `[4, 3]`, sift down to `[3, 4]`. 1 is not greater than 3, so skip. 5 > 3, so replace: `[5, 4]`, sift down to `[4, 5]`.
- Result: `[5, 4]`.

## running-median

**Input:** `values`: `numbers`, whole integers from -99 to 99, at most 12 items, may be empty, given in arrival order. The lab's default is `5 15 1 3 8 7`. The random generator produces 0 to 10 values from -20 to 60.

**Result:** a JSON array with one median per value. The entry at index `i` is the median of the first `i + 1` values, as a number, rounded with `Math.round(x * 100) / 100`. Empty `values` give `[]`.

**Conventions:**
- Median of a count `c` of values: sort the first `c` values. If `c` is odd, the median is the middle value. If `c` is even, the median is the average of the two middle values, `(a + b) / 2`. An average of two integers is an integer or a whole number plus one half, so rounding changes nothing.
- The algorithm (for reference only): keep a low max-heap and a high min-heap. For each value `x`: if the low half is empty or `x <= low top`, put `x` in the low half, otherwise in the high half. If the low half has 2 more items than the high half, move the low top to the high half. If the high half has more items than the low half, move the high top to the low half. Read the median from the tops.
- Any correct method gives the same numbers.

**Worked example:** values `[5, 15, 1, 3]`.
- After 5: median 5. After 15: sorted `[5, 15]`, median `(5 + 15) / 2 = 10`. After 1: sorted `[1, 5, 15]`, median 5. After 3: sorted `[1, 3, 5, 15]`, median `(3 + 5) / 2 = 4`.
- Result: `[5, 10, 5, 4]`.

## heap-decrease-key

**Input:** three keys.
- `keys`: `numbers`, whole integers from -99 to 99, 1 to 12 items. The lab's default is `8 3 9 5 7 2`. The random generator produces 1 to 8 values from -20 to 60.
- `pos`: `int`, from 1 to 12. It is the 1-based number of the item to change, which means the item that started as `keys[pos - 1]`. It must be at most the number of keys. The lab's default is `5`. The random generator picks a number from 1 to the count of keys.
- `value`: `int`, from -99 to 99. It must be strictly smaller than `keys[pos - 1]`. The lab's default is `1`. The random generator picks a value 1 to 10 below the current value.

**Result:** a JSON object `{"heap": h, "slotOf": s}`.
- `h` is the array of values after the operation, as a JSON array of integers.
- `s` is an object mapping each item number, as a string such as `"3"`, to its 0-based index in `h`.

**Conventions:**
- Build: for item numbers `1, 2, ..., n` in order, append the item's value to the heap array and sift up with the shared insert rule. Each slot records which item is there.
- Decrease-key: find the slot `at` of item `pos`. Set its value to `value`. Then sift up from `at` with the sift-up rule from the shared conventions: while the parent value is strictly greater than the item's value, swap them (the item moves up and keeps its item number).
- Item numbers are not reused. Ties do not move.

**Worked example:** keys `[5, 3, 8, 1]`, `pos = 3`, `value = 2`.
- Build: item 1 (5), item 2 (3), item 3 (8), item 4 (1). The heap becomes `[1, 3, 8, 5]` with slots: item 4 at 0, item 2 at 1, item 3 at 2, item 1 at 3.
- Item 3 is at index 2 with value 8. Set it to 2. Its parent is index 0 with value 1, and 1 > 2 is false, so it stays.
- Result: `{"heap": [1, 3, 2, 5], "slotOf": {"1": 3, "2": 1, "3": 2, "4": 0}}`.

## dary-heap

**Input:** two keys.
- `keys`: `numbers`, whole integers from -99 to 99, at most 12 items, may be empty. The lab's default is `9 4 7 2 6 1 8`. The random generator produces 0 to 9 values from -20 to 60.
- `d`: `int`, from 2 to 4. The lab's default is `3`. The random generator picks 2, 3 or 4.

**Result:** a JSON object `{"min": m, "heap": h}`, as in `heap-extract`. `m` is the removed minimum, or `null` when there were no keys. `h` is the array left after removal, as integers.

**Conventions:**
- Insert: append each key, then while the index is greater than 0 and the parent `(i - 1) // d` holds a value strictly greater than the item, swap them and set `i` to the parent index.
- Extract: `m = h[0]`. If the heap had one item, `h` becomes `[]`. Otherwise move the last item to index 0 and shorten. Then sift down: among the children `d*i + 1` through `d*i + d` that are less than the length, pick the smallest value; in ascending index order, a child replaces the current pick only if strictly smaller, so the leftmost of equal smallest children wins. If that child is strictly smaller than `h[i]`, swap and set `i` to that child. Otherwise stop.

**Worked example:** keys `[9, 4, 7, 2, 6]`, `d = 3`.
- Insert 9: `[9]`. Insert 4: index 1, parent 0 holds 9 > 4, swap: `[4, 9]`. Insert 7: index 2, parent 0 holds 4, not greater: `[4, 9, 7]`. Insert 2: index 3, parent `(3 - 1) // 3 = 0` holds 4 > 2, swap: `[2, 9, 7, 4]`. Insert 6: index 4, parent `(4 - 1) // 3 = 1` holds 9 > 6, swap: `[2, 6, 7, 4, 9]`. Index 1's parent 0 holds 2, not greater, stop.
- Extract: `m = 2`. Move 9 to index 0: `[9, 6, 7, 4]`. Children of 0 are indices 1 to 3, values 6, 7, 4. The smallest is 4 at index 3, and 4 < 9, so swap: `[4, 6, 7, 9]`. Index 3 has no children.
- Result: `{"min": 2, "heap": [4, 6, 7, 9]}`.

With `d = 4` the same keys give `{"min": 2, "heap": [4, 9, 7, 6]}`.

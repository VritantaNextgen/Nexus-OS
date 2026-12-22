# Spec: sort-advanced

This file is the only input the independent validator uses. Every algorithm has the same shape: an input (the keys and types below), a result (JSON), and conventions that fix the exact output. All results are JSON values. "Ascending" means non-decreasing: equal values may sit in any order, but the result values are what is compared.

Shared rules:
- A "numbers" input is a JSON array of whole numbers. Its entries are integers, and the bounds on each algorithm say which range. Empty array `[]` is allowed.
- Indexing is 0-based. A range `a[lo..hi]` is inclusive at both ends. `floor` rounds down toward minus infinity.
- All results are exact integers or arrays of integers. No rounding is needed. The one exception is `null`, which a section may return to mean "no answer" (quickselect and external-merge say when). Every other result is a value, never `null`.

---

## merge-sort

**Input:** `arr`: numbers, 0 to 12 items, each an integer from -20 to 99.

**Result:** the array `arr` sorted ascending, as a JSON array of the same length.

**Conventions:** top-down merge sort on the inclusive range `a[0..n-1]`. A range with `lo >= hi` is returned unchanged. Otherwise `mid = floor((lo + hi) / 2)`; sort `a[lo..mid]`, then sort `a[mid+1..hi]`, then merge. A merge copies `a[lo..hi]` to a buffer, then walks the two runs with pointers `i` (starting at `lo`) and `j` (starting at `mid + 1`), writing into `a[k]` with `k` starting at `lo`. While both runs have items, write the smaller front item; on a tie take the left item. When the left run is used up, the right run is already in place. When the right run is used up, copy the rest of the left run. Stable.

**Worked example:** `arr = [3, 1, 2]`. Sort `[0..2]`, `mid = 1`. Sort `[0..1]`: `mid = 0`, merge `[3]` with `[1]` gives `[1, 3]`, so `a = [1, 3, 2]`. Merge `[1, 3]` with `[2]`: take 1, take 2, then copy 3. Result `[1, 2, 3]`.

## merge-sort-bottom-up

**Input:** `arr`: numbers, 0 to 12 items, each an integer from -20 to 99.

**Result:** the array `arr` sorted ascending, as a JSON array of the same length.

**Conventions:** no recursion. Set `width = 1`. While `width < n`: for `lo = 0, 2*width, 4*width, ...` while `lo < n`: `mid = min(lo + width - 1, n - 1)` and `hi = min(lo + 2*width - 1, n - 1)`. If `mid < hi`, merge `a[lo..mid]` with `a[mid+1..hi]`; otherwise do nothing. Then `width = 2 * width`. The merge is the same as in merge-sort: copy to a buffer, take the smaller front item, ties take the left item, copy the rest of the left run. Stable.

**Worked example:** `arr = [3, 1, 2]`. Width 1: merge `[3]` and `[1]` gives `a = [1, 3, 2]`; for `lo = 2`, `mid = 2` and `hi = 2`, so nothing happens. Width 2: `mid = 1`, `hi = 2`; merge `[1, 3]` with `[2]` gives `[1, 2, 3]`.

## quicksort-lomuto

**Input:** `arr`: numbers, 0 to 12 items, each an integer from -20 to 99.

**Result:** the array `arr` sorted ascending, as a JSON array of the same length.

**Conventions:** Lomuto partition with the last item as pivot. For `lo >= hi`, return. Otherwise `pivot = a[hi]`, `i = lo - 1`. For `j` from `lo` to `hi - 1`: if `a[j] <= pivot`, then `i = i + 1` and swap `a[i]` with `a[j]` (the swap may be a no-op when `i == j`). After the loop, swap `a[i + 1]` with `a[hi]`; the pivot's final index is `p = i + 1`. Then sort `a[lo..p-1]` and `a[p+1..hi]`, left range first. Items equal to the pivot go to the left side. Not stable.

**Worked example:** `arr = [3, 1, 2]`. Pivot `a[2] = 2`. `j = 0`: `3 > 2`, nothing. `j = 1`: `1 <= 2`, `i = 0`, swap `a[0]` and `a[1]`, giving `[1, 3, 2]`. Then `p = 1`: swap `a[1]` and `a[2]`, giving `[1, 2, 3]`. Result `[1, 2, 3]`.

## quicksort-hoare

**Input:** `arr`: numbers, 0 to 12 items, each an integer from -20 to 99.

**Result:** the array `arr` sorted ascending, as a JSON array of the same length.

**Conventions:** Hoare partition with the middle item as pivot. For `lo >= hi`, return. Otherwise `mid = floor((lo + hi) / 2)`, `pivot = a[mid]` (the value at that index when the range is entered), `i = lo - 1`, `j = hi + 1`. Repeat: (1) move `i` right, `i = i + 1`, until `a[i] >= pivot`; (2) move `j` left, `j = j - 1`, until `a[j] <= pivot`; (3) if `i >= j`, the split point is `p = j` and the partition ends; (4) otherwise swap `a[i]` and `a[j]` and repeat. After partition, sort `a[lo..p]` and then `a[p+1..hi]`. The split point is never `hi`, so both ranges are shorter. Not stable.

**Worked example:** `arr = [3, 1, 2]`. Pivot is `a[1] = 1`. `i` stops at 0 (3 is not less than 1). `j` stops at 1 (1 is not greater than 1). `i < j`: swap, giving `[1, 3, 2]`. `i` stops at 1 (3 is not less than 1). `j` stops at 0 (1 is not greater than 1). `i >= j`, so `p = 0`. Sort `[1]`, then `[3, 2]`: pivot `a[1] = 3`, which becomes `[1, 2, 3]`. Result `[1, 2, 3]`.

## quicksort-3way

**Input:** `arr`: numbers, 0 to 12 items, each an integer from -20 to 99.

**Result:** the array `arr` sorted ascending, as a JSON array of the same length.

**Conventions:** Dijkstra's three-way partition with the first item of the range as pivot value. For `lo >= hi`, return. Otherwise `v = a[lo]`, `lt = lo`, `i = lo`, `gt = hi`. While `i <= gt`: if `a[i] < v`, swap `a[lt]` with `a[i]`, then `lt = lt + 1` and `i = i + 1`; else if `a[i] > v`, swap `a[i]` with `a[gt]` and then `gt = gt - 1` (`i` does not move); else `i = i + 1`. Afterwards `a[lt..gt]` all equal `v` and are final. Sort `a[lo..lt-1]`, then `a[gt+1..hi]`. Not stable.

**Worked example:** `arr = [3, 1, 3, 2, 1]`. Pivot `v = 3`. Scanning: `a[0] = 3` is equal, `i = 1`; `a[1] = 1` is less, swap with `a[0]`, giving `[1, 3, 3, 2, 1]`, `lt = 1`, `i = 2`; `a[2] = 3` is equal, `i = 3`; `a[3] = 2` is less, swap with `a[1]`, giving `[1, 2, 3, 3, 1]`, `lt = 2`, `i = 4`; `a[4] = 1` is less, swap with `a[2]`, giving `[1, 2, 1, 3, 3]`, `lt = 3`, `i = 5`. Equal band `a[3..4] = [3, 3]`. Sort `[1, 2, 1]` and get `[1, 1, 2]`. Result `[1, 1, 2, 3, 3]`.

## heap-sort

**Input:** `arr`: numbers, 0 to 12 items, each an integer from -20 to 99.

**Result:** the array `arr` sorted ascending, as a JSON array of the same length.

**Conventions:** max-heap stored in the array; the children of node `i` are `2i+1` and `2i+2`, and only indices below `size` count. Build: for `i` from `floor(n / 2) - 1` down to 0, sift down `i` with `size = n`. Sort: for `end` from `n - 1` down to 1, swap `a[0]` and `a[end]`, set `size = end`, then sift down 0. Sift down `i`: let `big = i`; if the left child is below `size` and is greater than `a[big]`, set `big` to it; then if the right child is below `size` and is greater than `a[big]` (strictly), set `big` to it. If `big == i`, stop; otherwise swap `a[i]` and `a[big]` and continue at `i = big`. Ties keep the parent in place. Not stable.

**Worked example:** `arr = [3, 1, 2]`. Build: node 0 holds 3, children 1 and 2 are smaller, so no change. Sort: `end = 2`: swap `a[0]` and `a[2]`, giving `[2, 1, 3]`; sift 0 with `size = 2`: child 1 is not greater than 2, so no change. `end = 1`: swap `a[0]` and `a[1]`, giving `[1, 2, 3]`. Result `[1, 2, 3]`.

## counting-sort

**Input:** `arr`: numbers, 0 to 11 items, each an integer from 0 to 20.

**Result:** the array `arr` sorted ascending, as a JSON array of the same length. The empty array gives `[]`.

**Conventions:** `k` is the largest value (`k` is undefined when the array is empty, and the result is `[]`). `count` has indices 0 to `k`, all 0. Count: for each item, `count[item] += 1`. Prefix: for `v` from 1 to `k`, `count[v] += count[v - 1]`, so `count[v]` is the number of items `<= v`. Place: for `i` from `n - 1` down to 0, with `v = a[i]`: `count[v] -= 1` and `out[count[v]] = v`. Right to left keeps equal values in their original order. Stable.

**Worked example:** `arr = [3, 0, 2]`. `k = 3`. Counts `[1, 0, 1, 1]`; prefix sums `[1, 1, 2, 3]`. Place `a[2] = 2`: `count[2] = 1`, so `out[1] = 2`. Place `a[1] = 0`: `count[0] = 0`, so `out[0] = 0`. Place `a[0] = 3`: `count[3] = 2`, so `out[2] = 3`. Result `[0, 2, 3]`.

## radix-sort-lsd

**Input:** `arr`: numbers, 0 to 12 items, each an integer from 0 to 999.

**Result:** the array `arr` sorted ascending, as a JSON array of the same length.

**Conventions:** LSD radix sort in base 10. `passes` is the number of decimal digits of the largest value (`String(max).length`); with the empty array, passes is 1 and the result is `[]`. Digit `d` of `x` is `floor(x / 10^d) mod 10`, with `d = 0` the ones digit. For each pass `d` from 0 to `passes - 1`: run a stable counting sort of the current array by digit `d` (count the 10 digit values, prefix sums, place items from right to left in the order they stand in the current array). The output of each pass is the next current array. Result: the array after the last pass.

**Worked example:** `arr = [10, 9]`. Passes: 2 (the largest value 10 has two digits). Pass 0 (ones digits 0 and 9): `10` has digit 0, `9` has digit 9, so the order is `[10, 9]`. Pass 1 (tens digits: `10` has digit 1, `9` has digit 0): order `[9, 10]`. Result `[9, 10]`.

## bucket-sort

**Input:** `arr`: numbers, 0 to 12 items, each an integer from 0 to 99.

**Result:** the array `arr` sorted ascending, as a JSON array of the same length.

**Conventions:** exactly 10 buckets, numbered 0 to 9; the bucket of `x` is `floor(x / 10)`. Distribute in input order, appending each item to the end of its bucket. Then sort each bucket with insertion sort (for `s` from 1 to its length minus 1: key = that item; shift larger items one place right while they are greater than the key; put the key in the gap). Insertion sort keeps equal items in order. Finally concatenate buckets 0 to 9 in order. Result: the concatenation.

**Worked example:** `arr = [23, 5, 47, 12, 5]`. Buckets: 0 gets `[5, 5]`; 1 gets `[12]`; 2 gets `[23]`; 4 gets `[47]`. Concatenation: `[5, 5, 12, 23, 47]`. Result `[5, 5, 12, 23, 47]`.

## quickselect

**Input:**
- `arr`: numbers, 0 to 12 items, each an integer from -20 to 99.
- `k`: an integer from 1 to 12, counting from 1 (`k = 1` means the smallest item).

**Result:** a single JSON number, the `k`-th smallest value of `arr` counting duplicates (the value at index `k - 1` of the sorted array). If `k > n` (which includes any `k` with an empty array), the result is `null`. The result is never an array.

**Conventions:** `target = k - 1`, `lo = 0`, `hi = n - 1`. While `lo < hi`: partition `a[lo..hi]` with Lomuto partition using the last item as pivot (`pivot = a[hi]`; `i = lo - 1`; for `j` from `lo` to `hi - 1`, if `a[j] <= pivot` then `i = i + 1` and swap `a[i]` and `a[j]`; finally swap `a[i + 1]` with `a[hi]`). Let `p = i + 1`. If `p == target`, stop. If `target < p`, set `hi = p - 1`; otherwise set `lo = p + 1`. After the loop the answer is `a[target]`. The array is modified in place, but only the value is the result.

**Worked example:** `arr = [7, 2, 9, 4, 1, 8]`, `k = 3`. Sorted, the row is `1, 2, 4, 7, 8, 9`, and the third smallest is 4. The partition finds it: it is the value at index 2 of the sorted row. Result `4`.

## external-merge

**Input:** the input object has one key, `runs`, whose value is a string (type text), at most 60 characters. Written as an object it is `{ "runs": "1 4 9 | 2 3 8 | 0 5" }`. Runs are separated by `|`. Within a run, numbers are separated by spaces or commas. Example: `"1 4 9 | 2 3 8 | 0 5"`.

**Parsing (part of the algorithm):** split the text on `|`; trim each segment; drop empty segments. Each remaining segment is one run, numbered from 0 in order of appearance among the non-empty segments. Within a segment, split on whitespace or commas and drop empty tokens. A segment that holds only separators, such as `", ,"`, is not dropped by the first step, but it has no tokens, so it is an empty run and adds nothing to the result. A token must be a whole number (an optional leading minus sign and digits); if any token is not, the result is `null`. If a run is not non-decreasing (some value is less than the value before it), the result is `null`. Zero runs (for example `""` or `"  |  "`) give the result `[]`.

**Result:** a JSON array of all values from every run, in ascending order, or `null` when parsing fails or a run is not sorted.

**Conventions:** k-way merge with a binary min-heap of entries `(value, run number)`. Compare by value; on equal values, the smaller run number is the smaller entry. Push the first item of every run. While the heap is not empty: pop the smallest entry, append its value to the output, and if its run has another item, push that item with the same run number. Ties go to the earlier run.

**Worked example:** `runs = "1 4 9 | 2 3 8 | 0 5"`. Three runs: `[1, 4, 9]`, `[2, 3, 8]`, `[0, 5]`. Heads are 1, 2, 0. Pop 0 (run 2), push 5. Pop 1 (run 0), push 4. Pop 2 (run 1), push 3. Pop 3, push 8. Pop 4, push 9. Pop 5 from run 2; run 2 has no more items. Pop 8, pop 9. Result `[0, 1, 2, 3, 4, 5, 8, 9]`.

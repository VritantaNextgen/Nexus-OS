# Algorithm specs: sort-basic

The simple comparison sorts. This file is the contract the validator reads to write an independent reference. Each algorithm has its own section below.

Shared rules for every section:

- **Input:** key `arr`, type `numbers`: a list of 0 to 12 whole numbers, each from -20 to 40 inclusive. The random generator produces exactly this range. Default `6 2 9 4 7 1`.
- **Result:** a JSON array holding the same numbers in ascending order, smallest first. Duplicates are kept, so the result has the same length as `arr`. Empty input gives `[]`.
- **Indexing:** 0-based. Positions in the conventions are array indices; `n` is the length of `arr`.
- **Comparison:** numeric `<` and `>` on the values.
- Because the result is the sorted list, every correct sort gives the same result. The conventions below describe the exact trace (the order of comparisons and swaps) that the Lab shows, so a second implementer can reproduce the frames.

## selection-sort

**Input:** `arr`, a list of 0 to 12 whole numbers, each from -20 to 40.

**Result:** a JSON array: the same numbers in ascending order, duplicates kept.

**Conventions:**
- Passes run for i = 0 to n-2. At the start of pass i, set `min = i`.
- Scan j from i+1 to n-1. Set `min = j` only when `a[j] < a[min]` (strictly smaller). So among equal minima the first one found is kept.
- After the scan, if `min != i`, swap `a[i]` and `a[min]`. If `min == i`, do nothing.
- The sort is not stable, because a swap can carry a value past an equal one.

**Worked example:** input `[5, 1, 4, 2, 8]`.
- Pass 0: the smallest is 1 at index 1. Swap indices 0 and 1, giving `[1, 5, 4, 2, 8]`.
- Pass 1: the smallest of indices 1 to 4 is 2 at index 3. Swap indices 1 and 3, giving `[1, 2, 4, 5, 8]`.
- Passes 2 and 3 find nothing to swap.
- Result: `[1, 2, 4, 5, 8]`.

## insertion-sort

**Input:** `arr`, a list of 0 to 12 whole numbers, each from -20 to 40.

**Result:** a JSON array: the same numbers in ascending order, duplicates kept.

**Conventions:**
- For i = 1 to n-1: set `key = a[i]` and `j = i - 1`.
- While `j >= 0` and `a[j] > key` (strictly bigger): set `a[j+1] = a[j]`, then `j = j - 1`.
- After the loop, set `a[j+1] = key`.
- The comparison is strict, so equal values are never moved past each other. The sort is stable.

**Worked example:** input `[5, 1, 4, 2, 8]`.
- After i = 1 (key 1 moves to the front): `[1, 5, 4, 2, 8]`.
- After i = 2 (key 4 moves before 5): `[1, 4, 5, 2, 8]`.
- After i = 3 (key 2 moves before 4 and 5): `[1, 2, 4, 5, 8]`.
- i = 4 changes nothing.
- Result: `[1, 2, 4, 5, 8]`.

## shell-sort

**Input:** `arr`, a list of 0 to 12 whole numbers, each from -20 to 40.

**Result:** a JSON array: the same numbers in ascending order, duplicates kept.

**Conventions:**
- Gap sequence: start with `gap = floor(n / 2)`. After each gap pass, set `gap = floor(gap / 2)`. Stop when `gap < 1`. So n = 6 gives gaps 3 and 1, n = 8 gives 4, 2 and 1, and n of 0 or 1 gives no passes.
- Each gap pass is an insertion sort over the items that are `gap` apart. For i = gap to n-1: set `x = a[i]` and `j = i`. While `j >= gap` and `a[j-gap] > x` (strict), set `a[j] = a[j-gap]` and `j = j - gap`. After the loop, set `a[j] = x`.
- Gap passes do not stop early. The gap-1 pass is a plain insertion sort.
- Not stable, because a gap pass can move an item past an equal item.

**Worked example:** input `[5, 1, 4, 2, 8]`, n = 5, so gaps are 2 then 1.
- Gap 2: i = 2 moves 4 before 5, giving `[4, 1, 5, 2, 8]`. The later items need no moves.
- Gap 1 (plain insertion sort on `[4, 1, 5, 2, 8]`) gives `[1, 2, 4, 5, 8]`.
- Result: `[1, 2, 4, 5, 8]`.

## cocktail-sort

**Input:** `arr`, a list of 0 to 12 whole numbers, each from -20 to 40.

**Result:** a JSON array: the same numbers in ascending order, duplicates kept.

**Conventions:**
- Set `start = 0` and `end = n - 1`.
- Repeat:
  1. Forward pass: for i = start to end-1 (inclusive), if `a[i] > a[i+1]`, swap them.
  2. If the forward pass made no swap, stop.
  3. Set `end = end - 1`.
  4. Backward pass: for i = end-1 down to start (inclusive), if `a[i] > a[i+1]`, swap them.
  5. Set `start = start + 1`.
- Only the forward pass decides when to stop.
- Comparisons are strict, so the sort is stable.

**Worked example:** input `[5, 1, 4, 2, 8]`.
- Forward pass (indices 0 to 3): swaps at (0,1), (1,2) and (2,3) give `[1, 4, 2, 5, 8]`.
- `end` becomes 3. Backward pass from index 2 down to 0: the swap at (1,2) gives `[1, 2, 4, 5, 8]`.
- `start` becomes 1. The next forward pass (indices 1 to 2) makes no swap, so the sort stops.
- Result: `[1, 2, 4, 5, 8]`.

## comb-sort

**Input:** `arr`, a list of 0 to 12 whole numbers, each from -20 to 40.

**Result:** a JSON array: the same numbers in ascending order, duplicates kept.

**Conventions:**
- Set `gap = n` and `swapped = true`.
- While `gap > 1` or `swapped`:
  1. Set `gap = max(1, floor(gap × 10 / 13))`. This is integer arithmetic, not a floating-point division by 1.3.
  2. Set `swapped = false`.
  3. For i = 0 to n-gap-1 (inclusive), if `a[i] > a[i+gap]`, swap them and set `swapped = true`.
- Comparisons are strict.
- Not stable, because a swap across a gap can reorder equal values.

**Worked example:** input `[5, 1, 4, 2, 8]`.
- Gap 3 (5 × 10 / 13 = 3.8, rounded down): the only swap is at (0,3), giving `[2, 1, 4, 5, 8]`.
- Gap 2 (3 × 10 / 13 = 2.3, rounded down): no swaps.
- Gap 1 (2 × 10 / 13 = 1.5, rounded down): swap at (0,1) gives `[1, 2, 4, 5, 8]`. The loop runs once more with gap 1 and no swap, then stops.
- Result: `[1, 2, 4, 5, 8]`.

## odd-even-sort

**Input:** `arr`, a list of 0 to 12 whole numbers, each from -20 to 40.

**Result:** a JSON array: the same numbers in ascending order, duplicates kept.

**Conventions:**
- A round has two phases.
  - Even phase: for i = 0, 2, 4, ... while `i + 1 <= n-1`, if `a[i] > a[i+1]`, swap them.
  - Odd phase: for i = 1, 3, 5, ... while `i + 1 <= n-1`, the same rule.
- Repeat rounds. After a round in which neither phase made a swap, stop. That round still counts.
- Comparisons are strict, so the sort is stable.

**Worked example:** input `[5, 1, 4, 2, 8]`.
- Round 1, even phase: swaps at (0,1) and (2,3) give `[1, 5, 2, 4, 8]`. Odd phase: swap at (1,2) gives `[1, 2, 5, 4, 8]`.
- Round 2, even phase: swap at (2,3) gives `[1, 2, 4, 5, 8]`. Odd phase: no swap.
- Round 3: no swap in either phase, so the sort stops.
- Result: `[1, 2, 4, 5, 8]`.

## gnome-sort

**Input:** `arr`, a list of 0 to 12 whole numbers, each from -20 to 40.

**Result:** a JSON array: the same numbers in ascending order, duplicates kept.

**Conventions:**
- Set `i = 0`.
- While `i < n`:
  - If `i == 0` or `a[i-1] <= a[i]`, set `i = i + 1`.
  - Otherwise swap `a[i-1]` and `a[i]`, then set `i = i - 1`.
- The test is `<=`, so equal values are never swapped. The sort is stable.

**Worked example:** input `[5, 1, 4, 2, 8]`.
- At i = 1, `a[0] = 5 > a[1] = 1`, so swap them to get `[1, 5, 4, 2, 8]` and step back to i = 0.
- The pointer then walks right. It swaps 5 with 4, then 5 with 2, then 4 with 2 (stepping back after each swap), and finishes at i = 5.
- Result: `[1, 2, 4, 5, 8]`.

## cycle-sort

**Input:** `arr`, a list of 0 to 12 whole numbers, each from -20 to 40.

**Result:** a JSON array: the same numbers in ascending order, duplicates kept.

**Conventions:**
- For c = 0 to n-2:
  1. Set `item = a[c]`. Compute `pos = c + (number of k in c+1..n-1 with a[k] < item)`. Count only indices after c, using the current array. Index c itself is never counted.
  2. If `pos == c`, the item is in place. Go to the next c.
  3. Skip equal values: while `pos < n` and `a[pos] == item`, set `pos = pos + 1`.
  4. Write: set `carried = a[pos]`, set `a[pos] = item`, then set `item = carried`.
  5. While `pos != c`: recompute `pos` for the item now in hand, using the step 1 count. Then skip equal values exactly as step 3 does, moving `pos` right while `a[pos] == item`. Then write it into `a[pos]` and pick up the value that was there, as in step 4. Repeat this until `pos` returns to `c`.
- The number of writes is the number of misplaced values, one write each. No write is made for a value already in its place.
- The sort is not stable.

**Worked example:** input `[5, 1, 4, 2, 8]`.
- c = 0: item 5 has three smaller values after it, so `pos = 3`. Write 5 to index 3 and pick up 2.
- Recompute for 2: one smaller value (1) follows, so `pos = 1`. Write 2 to index 1 and pick up 1.
- Recompute for 1: no smaller values follow, so `pos = 0`. Write 1 to index 0. The cycle closes.
- c = 1, 2 and 3 find their items already in place.
- Result: `[1, 2, 4, 5, 8]`, after 3 writes.

## binary-insertion-sort

**Input:** `arr`, a list of 0 to 12 whole numbers, each from -20 to 40.

**Result:** a JSON array: the same numbers in ascending order, duplicates kept.

**Conventions:**
- For i = 1 to n-1: set `x = a[i]`, `lo = 0`, `hi = i`.
- While `lo < hi`: set `mid = floor((lo + hi) / 2)`. If `x < a[mid]`, set `hi = mid`. Otherwise set `lo = mid + 1`.
- Shift `a[lo]` to `a[i-1]` one place right, so they occupy `a[lo+1]` to `a[i]`. Then set `a[lo] = x`. If `lo == i`, nothing moves.
- A value equal to `a[mid]` is not smaller, so `x` goes after it. The sort is stable.

**Worked example:** input `[5, 1, 4, 2, 8]`.
- i = 1, x = 1: the search gives `lo = 0`. Result: `[1, 5, 4, 2, 8]`.
- i = 2, x = 4: the search gives `lo = 1`. Result: `[1, 4, 5, 2, 8]`.
- i = 3, x = 2: the search gives `lo = 1`, so 4 and 5 shift right. Result: `[1, 2, 4, 5, 8]`.
- i = 4, x = 8: the search gives `lo = 4`, so nothing moves.
- Result: `[1, 2, 4, 5, 8]`.

# Search algorithms: spec (group `search`)

This spec is the contract for the validator's reference. It is written from the textbook definitions and every rule that changes the result is stated here. Do not assume a convention that is not written down.

## Global conventions (apply to every algorithm)

- Indices are 0-based. `n` is the number of items in the row.
- "Ascending" means non-decreasing: `a[i-1] <= a[i]` for every `i`. Equal items are allowed.
- All numbers are integers. Results are JSON: integers, arrays, objects, or `null`.
- `null` means "no answer" (the target is absent, the input is empty, or no solution exists).
- Inputs that break a precondition (for example an unsorted row where sorting is required) are refused with an error by the Lab. They never produce a result, and the generator never produces them, so they are outside this contract.
- Random inputs (`gen`) use the value ranges given below. Presets and tests may use any value inside the input bounds.

---

## linear-search

**Input:**
- `arr`: a list of integers, 0 to 12 items, each in -99..99. Any order. The generator makes 1 to 9 items with values 0..20.
- `target`: an integer in -99..99. The generator picks an item of `arr` about 60% of the time, otherwise a value in 0..25.

**Result:** an integer index, or `null`.
- The 0-based index of the first item equal to `target`, scanning from index 0 upward.
- `null` if no item equals `target`, including when `arr` is empty.

**Conventions:**
- Scan `i = 0, 1, 2, ...` and stop at the first `a[i] == target`.
- Duplicates: the smallest index wins.
- The row is not sorted or changed.

**Worked example:** `arr = [4, 9, 2, 7, 5, 1, 8, 6, 3, 10]`, `target = 3`. Items at indexes 0..7 are not 3. Index 8 holds 3. Result: `8`.

---

## binary-search

**Input:**
- `arr`: an ascending list of integers, 0 to 12 items, each in -99..99. The generator makes 0 to 9 items with values 0..30, sorted.
- `target`: an integer in -99..99. The generator picks an item of `arr` about 60% of the time (when `arr` is non-empty), otherwise a value in 0..30.

**Result:** an integer index, or `null`.

**Conventions (exact loop):**
1. `lo = 0`, `hi = n - 1`.
2. While `lo <= hi`:
   - `mid = floor((lo + hi) / 2)`.
   - If `a[mid] == target`, return `mid`.
   - If `a[mid] < target`, set `lo = mid + 1`; otherwise set `hi = mid - 1`.
3. When the loop ends, return `null`.

Duplicates: the index returned is the one this loop reaches. Do not pick another equal index.

**Worked example:** `arr = [2, 5, 8, 12, 16, 23, 38, 56, 72, 91]`, `target = 23`.
- `lo=0, hi=9`, `mid=4`, `a[4]=16 < 23`, so `lo=5`.
- `lo=5, hi=9`, `mid=7`, `a[7]=56 > 23`, so `hi=6`.
- `lo=5, hi=6`, `mid=5`, `a[5]=23`. Return `5`.

---

## lower-upper-bound

**Input:**
- `arr`: an ascending list of integers, 0 to 12 items, each in -99..99 (repeats allowed). The generator makes 0 to 9 items with values 0..6, sorted.
- `target`: an integer in -99..99. The generator draws an integer in 0..7.

**Result:** an object `{ "lower": L, "upper": U }`, both integers in `0..n`.
- `L` is the first index `i` with `a[i] >= target`, or `n` if there is none.
- `U` is the first index `i` with `a[i] > target`, or `n` if there is none.
- The number of copies of `target` is `U - L`.

**Conventions (two half-open searches, with `hi` one past the end):**
1. Lower: `lo = 0`, `hi = n`. While `lo < hi`: `mid = floor((lo + hi) / 2)`. If `a[mid] < target`, set `lo = mid + 1`; otherwise set `hi = mid`. Then `L = lo`.
2. Upper: reset `lo = 0`, `hi = n`. While `lo < hi`: `mid = floor((lo + hi) / 2)`. If `a[mid] <= target`, set `lo = mid + 1`; otherwise set `hi = mid`. Then `U = lo`.

**Worked example:** `arr = [1, 2, 2, 2, 5, 8, 8, 9]`, `target = 2`.
- Lower: the first index with value >= 2 is index 1, so `L = 1`.
- Upper: the first index with value > 2 is index 4 (the value 5), so `U = 4`.
- Result: `{ "lower": 1, "upper": 4 }`.
- The same row with `target = 6` gives `{ "lower": 5, "upper": 5 }`.

---

## jump-search

**Input:**
- `arr`: an ascending list of integers, 0 to 12 items, each in -99..99. The generator makes 0 to 9 items with values 0..30, sorted.
- `target`: an integer in -99..99. The generator uses the same rule as binary-search (an item about 60% of the time, otherwise 0..30).

**Result:** an integer index, or `null`.

**Conventions (exact procedure):**
1. If `n = 0`, return `null`.
2. `step = max(1, floor(sqrt(n)))`. `prev = 0`. `k = step`.
3. Loop:
   - `end = min(k, n) - 1`.
   - If `a[end] < target`:
     - `prev = k`, `k = k + step`.
     - If `prev >= n`, return `null`.
     - Repeat the loop.
   - Otherwise stop the loop.
4. `last = min(k, n) - 1`. Scan `i` from `prev` up to `last` in order. The first `i` with `a[i] == target` is returned.
5. If the scan finishes without a match, return `null`.

Because the row is sorted, a match is always the first occurrence, found in the block that starts at `prev`.

**Worked example:** `arr = [1, 3, 5, 7, 9, 11, 13, 15, 17, 19, 21, 23]`, `target = 21`.
- `n = 12`, `step = 3`.
- `end = 2` holds 5 < 21: `prev = 3`, `k = 6`.
- `end = 5` holds 11 < 21: `prev = 6`, `k = 9`.
- `end = 8` holds 17 < 21: `prev = 9`, `k = 12`.
- `end = 11` holds 23, which is not below 21. Stop.
- Scan `i = 9..11`: `a[9]=19`, `a[10]=21`. Return `10`.

---

## interpolation-search

**Input:**
- `arr`: an ascending list of integers, 0 to 12 items, each in -99..99 (repeats allowed). The generator makes 0 to 10 items with values 0..40, sorted.
- `target`: an integer in -99..99. The generator uses an item of `arr` about 60% of the time (when `arr` is non-empty), otherwise a value in 0..40.

**Result:** an integer index, or `null`.

**Conventions (exact procedure):**
1. `lo = 0`, `hi = n - 1`.
2. Loop:
   - If `lo > hi`, return `null`.
   - If not `a[lo] <= target <= a[hi]`, return `null`.
   - If `a[hi] == a[lo]`, return `lo`. (Then `a[lo]` equals `target`.)
   - `pos = lo + floor((target - a[lo]) * (hi - lo) / (a[hi] - a[lo]))`. The numerator is never negative and the denominator is always positive, so `floor` is ordinary integer division.
   - If `a[pos] == target`, return `pos`.
   - If `a[pos] < target`, set `lo = pos + 1`; otherwise set `hi = pos - 1`.

Duplicates: the index returned is the one the formula reaches. Do not search for another equal index.

**Worked example:** `arr = [2, 4, 7, 9, 12, 15, 18, 23, 30, 41, 55, 70]`, `target = 41`.
- `lo=0, hi=11`: `pos = 0 + floor(39 * 11 / 68) = 6`. `a[6]=18 < 41`, so `lo=7`.
- `lo=7, hi=11`: `pos = 7 + floor(18 * 4 / 47) = 8`. `a[8]=30 < 41`, so `lo=9`.
- `lo=9, hi=11`: `pos = 9 + floor(0 * 2 / 29) = 9`. `a[9]=41`. Return `9`.

---

## exponential-search

**Input:**
- `arr`: an ascending list of integers, 0 to 12 items, each in -99..99. The generator makes 0 to 10 items with values 0..30, sorted.
- `target`: an integer in -99..99. The generator uses an item of `arr` about 60% of the time (when `arr` is non-empty), otherwise a value in 0..30.

**Result:** an integer index, or `null`.

**Conventions (exact procedure):**
1. If `n = 0`, return `null`.
2. `i = 1`. While `i < n` and `a[i] <= target`: set `i = 2 * i`.
3. `lo = floor(i / 2)`, `hi = min(i, n - 1)`.
4. Run the binary-search loop from binary-search on `[lo, hi]` (inclusive): while `lo <= hi`, `mid = floor((lo + hi) / 2)`; equal returns `mid`; `a[mid] < target` sets `lo = mid + 1`; otherwise `hi = mid - 1`.
5. If the loop ends, return `null`.

**Worked example:** `arr = [1, 3, 5, 7, 9, 11, 13, 15, 17, 19, 21, 23]`, `target = 21`.
- Doubling: `i = 1` (3 <= 21), `i = 2` (5 <= 21), `i = 4` (9 <= 21), `i = 8` (17 <= 21), `i = 16`. Stop, since `16 >= n`.
- `lo = 8`, `hi = min(16, 11) = 11`.
- `mid = 9` holds 19 < 21: `lo = 10`. `mid = 10` holds 21. Return `10`.

---

## ternary-search

**Input:**
- `arr`: a list of integers, 0 to 12 items, each in 0..99. The row is strictly increasing up to one peak and strictly decreasing after it. The same value may appear once before the peak and once after it, but no two neighbours are equal. An empty row is allowed. The generator makes 1 to 9 items with distinct values in 1..30, and the peak is the largest value.

**Result:** an integer index of the peak (the unique largest value), or `null` for an empty row.

**Conventions (exact procedure):**
1. `lo = 0`, `hi = n - 1`.
2. While `hi - lo > 2`:
   - `step = floor((hi - lo) / 3)`, `m1 = lo + step`, `m2 = hi - step`.
   - If `a[m1] < a[m2]`, set `lo = m1 + 1`; otherwise set `hi = m2 - 1`.
3. Scan `i` from `lo` to `hi`. Keep the index of the largest value; a strictly larger value replaces it.
4. Return that index.

**Worked example:** `arr = [1, 4, 9, 13, 16, 12, 7, 3]`.
- `lo=0, hi=7`: `step=2`, `m1=2` (9), `m2=5` (12). `9 < 12`, so `lo=3`.
- `lo=3, hi=7`: `step=1`, `m1=4` (16), `m2=6` (7). `16 >= 7`, so `hi=5`.
- `hi - lo = 2`, so the loop stops. Scan indexes 3..5: values 13, 16, 12. The largest is 16 at index 4. Return `4`.

---

## two-pointer-pair-sum

**Input:**
- `arr`: an ascending list of integers, 0 to 12 items, each in -99..99 (repeats allowed). The generator makes 0 to 9 items with values 0..20, sorted.
- `target`: an integer in -99..199. The generator draws an integer in 0..40.

**Result:** a two-element list `[i, j]` with `i < j` (0-based indices), or `null`.

**Conventions (exact procedure):**
1. `i = 0`, `j = n - 1`.
2. While `i < j`:
   - `s = a[i] + a[j]`.
   - If `s == target`, return `[i, j]`.
   - If `s < target`, set `i = i + 1`; otherwise set `j = j - 1`.
3. Return `null`.

The answer is the pair this walk finds first. A row can hold more than one pair with the same sum, so the validator must follow this procedure exactly rather than returning any pair.

**Worked example:** `arr = [1, 2, 4, 7, 11, 15]`, `target = 15`.
- `(i,j)=(0,5)`: sum 16 > 15, so `j=4`.
- `(0,4)`: sum 12 < 15, so `i=1`.
- `(1,4)`: sum 13 < 15, so `i=2`.
- `(2,4)`: sum 15. Return `[2, 4]`.

---

## sliding-window

**Input:**
- `arr`: a list of integers, 0 to 12 items, each in -99..99. Any order. The generator makes 0 to 9 items with values -5..9.
- `k`: an integer in 1..12. The generator draws `k = 1 + floor(r * (n + 1))`, so `k` can be larger than `n`.

**Result:** an object `{ "sum": S, "start": s }`, or `null`.
- `S` is the largest sum of `k` neighbouring items.
- `s` is the 0-based index where that window starts; the window covers `s` to `s + k - 1`.

**Conventions (exact procedure):**
1. If `k > n` (this includes an empty row), return `null`.
2. `sum` = sum of `a[0..k-1]`. `best = sum`, `bestStart = 0`.
3. For `i` from `k` to `n - 1`:
   - `sum = sum + a[i] - a[i - k]`.
   - `s = i - k + 1`.
   - If `sum > best`, set `best = sum`, `bestStart = s`.
4. Return `{ "sum": best, "start": bestStart }`.

Ties: a later window with an equal sum does not replace the earlier one (strictly greater is required).

**Worked example:** `arr = [2, 1, 5, 1, 3, 2, 8, 4]`, `k = 3`.
- Windows: `[2,1,5]=8`, `[1,5,1]=7`, `[5,1,3]=9`, `[1,3,2]=6`, `[3,2,8]=13`, `[2,8,4]=14`.
- The largest is 14, starting at index 5. Result: `{ "sum": 14, "start": 5 }`.

---

## kadane

**Input:**
- `arr`: a list of integers, 0 to 12 items, each in -20..20 (the Lab's bounds). The generator makes 1 to 9 items with values -9..9. Negatives are allowed.

**Result:** an object `{ "sum": S, "start": s, "end": e }`, with `s <= e`, or `null` for an empty row.
- `S` is the sum of `a[s..e]` (both ends included).
- `S` is the largest sum over all non-empty contiguous runs.

**Conventions (exact procedure):**
- If `n = 0`, return `null` first. There is no `a[0]` to start from, so step 1 never runs for an empty row.
1. `cur = best = a[0]`. `cs = bs = be = 0`.
2. For `i` from 1 to `n - 1`:
   - If `cur < 0`, set `cur = a[i]` and `cs = i` (restart the run here). Otherwise set `cur = cur + a[i]`.
   - If `cur > best`, set `best = cur`, `bs = cs`, `be = i`.
3. Return `{ "sum": best, "start": bs, "end": be }`.

Ties: a later run with an equal sum does not replace the recorded one (strictly greater is required). A running sum of exactly 0 is extended, not restarted (only `cur < 0` restarts).

**Worked example:** `arr = [-2, 1, -3, 4, -1, 2, 1, -5, 4]`.
- The runs restart at index 1 (best 1), then at index 3 (best 4). Then the run extends: sums 3, 5, 6 at indexes 4, 5, 6. Then 1, then 5 (no new best).
- Result: `{ "sum": 6, "start": 3, "end": 6 }`.

---

## prefix-sums

**Input:**
- `arr`: a list of integers, 0 to 12 items, each in -99..99. The generator makes 1 to 9 items with values -5..9.
- `q`: a flat list of integers in 0..11, read as pairs `l r` (0-based, inclusive). It holds 0 to 16 numbers, so an even count. Each pair must satisfy `0 <= l <= r < n`. The generator makes 0 to 3 pairs that satisfy this.

**Result:** a list of integers, one per query in the order given. Empty when there are no queries.

**Conventions (exact procedure):**
1. `P[0] = 0`, and `P[k + 1] = P[k] + a[k]` for `k = 0..n-1`.
2. For each query `(l, r)`: the answer is `P[r + 1] - P[l]`, the sum of `a[l..r]` with both ends included.

**Worked example:** `arr = [3, 1, 4, 1, 5, 9, 2, 6]`, `q = [0, 2, 3, 6]`.
- `P = [0, 3, 4, 8, 9, 14, 23, 25, 31]`.
- Query `(0, 2)`: `P[3] - P[0] = 8`.
- Query `(3, 6)`: `P[7] - P[3] = 25 - 8 = 17`.
- Result: `[8, 17]`.

---

## majority-vote

**Input:**
- `arr`: a list of integers, 0 to 12 items, each in -99..99. The generator makes 0 to 9 items with values 0..3.

**Result:** the majority value (an integer), or `null`. The majority value is the one that appears more than `n / 2` times.

**Conventions (exact procedure, Boyer-Moore):**
1. `cand = null`, `count = 0`.
2. For each `x` in order:
   - If `count == 0`, set `cand = x` and `count = 1`.
   - Else if `x == cand`, set `count = count + 1`.
   - Else set `count = count - 1`.
3. If `cand` is `null` (the row is empty), return `null`.
4. `tally` = the number of items equal to `cand`.
5. If `tally * 2 > n`, return `cand`. Otherwise return `null`.

Exactly half is not a majority.

**Worked example:** `arr = [3, 3, 4, 2, 3, 3, 1]`.
- The candidate after the pass is 3 (the counts go 1, 2, 1, 0, 1, 2, 1).
- `tally = 4` of 7 items. `4 * 2 = 8 > 7`. Return `3`.

---

## isqrt-binary

**Input:**
- `n`: an integer in 0..1000000. The generator draws an integer in 0..999.

**Result:** an integer, the whole-number part of the square root of `n` (the largest `m` with `m * m <= n`).

**Conventions (exact procedure):**
1. `lo = 0`, `hi = n`, `ans = 0`.
2. While `lo <= hi`:
   - `mid = floor((lo + hi) / 2)`.
   - If `mid * mid <= n`, set `ans = mid` and `lo = mid + 1`.
   - Otherwise set `hi = mid - 1`.
3. Return `ans`.

**Worked example:** `n = 50`.
- `mid = 25` (625 > 50): `hi = 24`. `mid = 12` (144 > 50): `hi = 11`. `mid = 5` (25 <= 50): `ans = 5`, `lo = 6`.
- `mid = 8` (64 > 50): `hi = 7`. `mid = 6` (36 <= 50): `ans = 6`, `lo = 7`. `mid = 7` (49 <= 50): `ans = 7`, `lo = 8`.
- `lo = 8 > hi = 7`. Return `7`.

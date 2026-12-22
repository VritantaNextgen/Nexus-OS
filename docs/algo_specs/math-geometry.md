# math-geometry: algorithm specs

These are the input and result contracts for the `math-geometry` group, written so that an independent reference can be built from this file alone. Each algorithm has `Input`, `Result`, `Conventions` and one worked example. Inputs are the parsed values (numbers, not strings). Results are JSON.

Shared conventions for every section below:

- **Integers.** Inputs marked "integer" are whole numbers. Arithmetic is exact integer arithmetic unless a section says otherwise.
- **Indexing.** Lists and positions are 0-based. A range "a to b" includes both ends.
- **Rounding.** Only `newton-sqrt` rounds. Every other result is exact.
- **Seeded generator.** Used by `fisher-yates` and `reservoir-sampling`. The seed is an integer `s` with 1 ≤ s ≤ 99999. Let `x` be a 32-bit unsigned state, starting at `x = s mod 2^32`. If that is 0, use `x = 1`. Each draw does these steps, in order, with every shift and XOR taken modulo 2^32:
  1. `x = x XOR (x << 13)`
  2. `x = x XOR (x >> 17)` (logical shift, so zeros come in from the top)
  3. `x = x XOR (x << 5)`
  4. the draw is `r = x / 2^32`, a number in [0, 1).

  This is the xorshift32 generator with shifts 13, 17, 5. The first three raw outputs for seed 1 are `x = 270369`, `x = 67634689`, `x = 2647435461`. So the first draw for seed 1 is about 0.0000629, the second about 0.0157, the third about 0.6164.
- **Random index.** Wherever a draw is turned into a position, use the exact integer form `j = floor(r × (i + 1)) = (x × (i + 1)) >> 32`, where `x` is the raw 32-bit output. The result is always an integer from 0 to i.

Frames, pseudocode and views do not affect results. The validator reads only the `Result` of each section.

---

## gcd-euclid

**Input:** `a` integer, 0 to 9999; `b` integer, 0 to 9999. Generator: both uniform on 0 to 999.

**Result:** a single integer, the greatest common divisor of `a` and `b`.

**Conventions:**
- Euclid's rule: while `b` ≠ 0, set `(a, b) = (b, a mod b)`, where `mod` is the remainder of a non-negative division. When `b` = 0, the answer is `a`.
- `gcd(0, 0) = 0`. `gcd(a, 0) = a`. `gcd(0, b) = b`.

**Worked example:** `a = 1071`, `b = 462`. The steps are 1071 = 2 × 462 + 147, then 462 = 3 × 147 + 21, then 147 = 7 × 21 + 0. The result is `21`.

---

## extended-euclid

**Input:** `a` integer, 0 to 9999; `m` integer, 1 to 9999. Generator: `a` uniform on 0 to 99, `m` uniform on 1 to 99.

**Result:** a JSON object `{"gcd": g, "x": x, "y": y, "inverse": v}`.
- `g` is gcd(a, m).
- `x` and `y` are integers with `a × x + m × y = g`.
- `v` is the modular inverse of a modulo m, an integer from 0 to m − 1, or `null` when `g` ≠ 1.

**Conventions:**
- Start with `old_r = a`, `r = m`, `old_s = 1`, `s = 0`, `old_t = 0`, `t = 1`.
- While `r` ≠ 0: `q = floor(old_r / r)`, then, using the old values on the right-hand side of each line:
  - `(old_r, r) = (r, old_r − q × r)`
  - `(old_s, s) = (s, old_s − q × s)`
  - `(old_t, t) = (t, old_t − q × t)`
- When `r` = 0: `g = old_r`, `x = old_s`, `y = old_t`. Because `m ≥ 1`, the loop always runs at least once.
- `inverse` is `((x mod m) + m) mod m`, using the non-negative remainder, when `g = 1`. This gives 0 when `m = 1`. Otherwise `inverse` is `null`.
- `x` and `y` are not unique: for any integer `k`, `x + k × m` and `y − k × a` also satisfy the identity. The result is the pair this recipe produces, so a second implementer must follow the recipe exactly to get the same `x` and `y`.
- The rule `remainder = a × s + m × t` holds at every step. It is a useful check.

**Worked example:** `a = 3`, `m = 7`. Start with the rows `(3, 1, 0)` for `a` and `(7, 0, 1)` for `m`. Quotient `q = 0` gives remainder 3, so the row is `(3, 1, 0)`. Quotient `q = 2` gives remainder 1, row `(1, −2, 1)`. Quotient `q = 3` gives remainder 0, row `(0, 7, −3)`. Then `g = 1`, `x = −2`, `y = 1`. Check: 3 × (−2) + 7 × 1 = 1. The inverse is `(−2 mod 7) = 5`, and 3 × 5 = 15 ≡ 1 (mod 7). Result: `{"gcd": 1, "x": -2, "y": 1, "inverse": 5}`.

---

## sieve

**Input:** `n` integer, 0 to 100. Generator: uniform on 0 to 59.

**Result:** a list of integers, the primes from 2 to `n` in increasing order. Empty when `n` < 2.

**Conventions:**
- Mark 0 and 1 as not prime. Every number from 2 to `n` starts unmarked.
- For each `p` from 2 while `p × p ≤ n`: if `p` is already marked, skip it. Otherwise mark `p × p`, `p × p + p`, … up to `n`. Marking a number that is already marked changes nothing.
- The primes are the unmarked numbers from 2 to `n`.

**Worked example:** `n = 10`. For `p = 2`, mark 4, 6, 8, 10. For `p = 3`, mark 9. The loop stops because 4² = 16 > 10. The unmarked numbers are 2, 3, 5, 7. Result: `[2, 3, 5, 7]`.

---

## miller-rabin

**Input:** `n` integer, 0 to 1000000. Generator: uniform on 0 to 1999.

**Result:** a JSON object `{"prime": p, "witness": w}`.
- `p` is `true` or `false`.
- `w` is the base that proved `n` composite, or `null` when `p` is true or when a small prime decided the answer.

**Conventions:**
1. If `n` < 8: `prime` is true exactly when `n` is 2, 3, 5 or 7. `witness` is `null`. This covers 0 and 1, which are not prime.
2. Otherwise, if 2, 3, 5 or 7 divides `n`: `prime` is `false` and `witness` is `null`.
3. Otherwise write `n − 1 = d × 2^s` with `d` odd. Since `n` is odd here, `s` ≥ 1.
4. For each base `a` in the order 2, 3, 5, 7:
   - Compute `x = a^d mod n` by left-to-right binary powering. Start with `x = 1`. For each bit of `d` from the most significant bit down: `x = (x × x) mod n`, and if the bit is 1 then `x = (x × a) mod n`.
   - If `x` = 1 or `x` = `n − 1`, this base passes. Go to the next base.
   - Otherwise repeat `s − 1` times: `x = (x × x) mod n`. If `x` = `n − 1` at any point, this base passes and the repeats stop.
   - If the base did not pass, `a` is a witness. Result: `prime` = `false`, `witness` = `a`. Stop.
5. If all four bases pass: `prime` = `true`, `witness` = `null`.
- The bases 2, 3, 5 and 7 give the correct answer for every n below 3,215,031,751. This range covers all inputs.
- Every product is below 10^12, so exact arithmetic is used.

**Worked example:** `n = 221`. Then `n − 1 = 220 = 55 × 2²`, so `d = 55` (binary 110111) and `s = 2`. For base 2 the running values after each bit are 2, 8, 64, 15, 8, 128. So `x = 128`. This is neither 1 nor 220. One square gives 128² mod 221 = 30, which is not 220, and `s − 1 = 1` square is the limit. So 2 is a witness. Result: `{"prime": false, "witness": 2}`.

---

## prime-factorization

**Input:** `n` integer, 1 to 10000. Generator: uniform on 1 to 500.

**Result:** a list of integers in non-decreasing order whose product is `n`. Each prime appears as many times as it divides `n`. For `n` = 1 the list is empty.

**Conventions:**
- `d` starts at 2 and `m = n`.
- While `d × d ≤ m`: while `d` divides `m`, append `d` to the list and set `m = m / d`. Then increase `d` by 1.
- After the loop, if `m` > 1, append `m`. It is prime.

**Worked example:** `n = 360`. `d = 2` divides 360 → 180 → 90 → 45, so three 2s are appended. `d = 3` divides 45 → 15 → 5, so two 3s are appended. Then `d = 4` and 16 > 5, so the loop stops. Append `m = 5`. Result: `[2, 2, 2, 3, 3, 5]`.

---

## pascal-triangle

**Input:** `n` integer, 0 to 15, and `k` integer, 0 to 15. Generator: `n` uniform on 0 to 11, `k` uniform on 0 to 13.

**Result:** a single integer, `C(n, k)`. It is 0 when `k` > `n`.

**Conventions:**
- Build a table `T[i][j]` for rows `i` = 0 to `n` and columns `j` = 0 to `i`.
- `T[0][0]` = 1. For `i` ≥ 1 and `j` from 0 to `i`: `T[i][j] = T[i−1][j−1] + T[i−1][j]`. A term whose column is negative, or greater than its row index, counts as 0. For example, `T[i][0]` = 1 and `T[i][i]` = 1.
- Build rows in order and columns from 0 upward. The result is `T[n][k]`, or 0 when `k` > `n`.

**Worked example:** `n = 5`, `k = 2`. Row 5 is 1, 5, 10, 10, 5, 1. So `T[5][2] = 10`. Result: `10`.

---

## fisher-yates

**Input:**
- `arr`: a list of 0 to 12 integers, each from −9 to 9. Generator: a list of length uniform on 0 to 8, values uniform on −9 to 9.
- `seed`: integer, 1 to 99999. Generator: uniform on 1 to 99999.

**Result:** a list with the same values as `arr` in a new order. Length and multiset are unchanged.

**Conventions:**
- Use the seeded generator with `s = seed`.
- Let `n` be the length of the list. For `i` from `n − 1` down to 1, draw one random number and use it to compute `j = (x × (i + 1)) >> 32`, where `x` is that draw's raw output. Then swap the items at `i` and `j`. If `j` = `i`, the swap changes nothing.
- No draws are made when `n` ≤ 1.
- Each `i` uses exactly one draw, in this order.

**Worked example:** `arr = [1, 2, 3]`, `seed = 1`. The raw outputs are 270369 and 67634689.
- `i = 2`: `j = (270369 × 3) >> 32 = 0`. Swap positions 2 and 0: `[3, 2, 1]`.
- `i = 1`: `j = (67634689 × 2) >> 32 = 0`. Swap positions 1 and 0: `[2, 3, 1]`.
Result: `[2, 3, 1]`.

---

## reservoir-sampling

**Input:**
- `arr`: a list of 0 to 12 integers, each from −99 to 99. Generator: a list of length uniform on 0 to 8, values uniform on −9 to 9.
- `k`: integer, 0 to 12. Generator: uniform on 0 to 6.
- `seed`: integer, 1 to 99999. Generator: uniform on 1 to 99999.

**Result:** a list of length `m` = min(`k`, `n`), where `n` is the length of `arr`. It holds the reservoir in slot order.

**Conventions:**
- Use the seeded generator with `s = seed`.
- Slots `0` to `m − 1` are filled with `arr[0]` to `arr[m − 1]`.
- For `i` from `m` to `n − 1`: draw one random number, compute `j = (x × (i + 1)) >> 32`, and if `j` < `m`, set `slot[j] = arr[i]`. Otherwise skip `arr[i]`.
- Every `i` from `m` to `n − 1` uses one draw, in this order, even when `m` = 0.

**Worked example:** `arr = [1, 2, 3, 4]`, `k = 1`, `seed = 1`. The first three raw outputs are 270369, 67634689 and 2647435461. The slot starts as `[1]`.
- `i = 1`: `j = (270369 × 2) >> 32 = 0`. Set slot 0 to 2.
- `i = 2`: `j = (67634689 × 3) >> 32 = 0`. Set slot 0 to 3.
- `i = 3`: `j = (2647435461 × 4) >> 32 = 2`. Since 2 is not below `m` = 1, skip.
Result: `[3]`.

---

## convex-hull

**Input:** `pts`, a list of an even number of integers, 0 to 16 values, each from −20 to 20. The values are read as `x1 y1 x2 y2 …`. An odd count is an error and is not tested. Generator: a list of length 2 × uniform on 0 to 6 values in −5 to 5.

**Result:** a list of `[x, y]` pairs. These are the corners of the convex hull, listed counter-clockwise from the smallest point, which has the smallest x and, among ties, the smallest y. Points on the hull's edges that are not corners are left out.

**Conventions:**
- Remove repeated points (points with the same x and y). Keep the first copy.
- Sort the remaining points by x, then by y, in increasing order. Let `P` be the sorted list.
- If there are no points, the result is `[]`. If there is one point, the result is that point.
- For `N` ≥ 2 points:
  - `cross(o, a, b) = (a.x − o.x) × (b.y − o.y) − (a.y − o.y) × (b.x − o.x)`.
  - Lower chain: for each point `p` in sorted order, while the chain has at least two points and `cross(second-last, last, p)` ≤ 0, remove the last point. Then add `p`.
  - Upper chain: the same, processing the points in reverse sorted order.
  - Hull = the lower chain without its last point, followed by the upper chain without its last point.
- A turn with cross product 0 (three points in a line) is removed. So collinear middle points are not corners.

**Worked example:** `pts = 0 0 4 0 4 4 0 4 2 2`. Sorted: (0,0), (0,4), (2,2), (4,0), (4,4). The lower chain ends as (0,0), (4,0), (4,4). The upper chain ends as (4,4), (0,4), (0,0). Hull = (0,0), (4,0), (4,4), (0,4). Result: `[[0,0],[4,0],[4,4],[0,4]]`.

---

## segment-intersection

**Input:** `pts`, a list of exactly 8 integers, each from −20 to 20, read as `Ax Ay Bx By Cx Cy Dx Dy`. Segment AB runs from A to B. Segment CD runs from C to D. Each segment must have two different ends. Inputs that break this are an error and are not tested. Generator: 8 values uniform on −4 to 4, redrawn until neither segment has equal ends.

**Result:** a JSON object `{"intersects": b}`, where `b` is `true` or `false`.

**Conventions:**
- `orient(P, Q, R) = (Q.x − P.x) × (R.y − P.y) − (Q.y − P.y) × (R.x − P.x)`.
- `o1 = orient(A, B, C)`, `o2 = orient(A, B, D)`, `o3 = orient(C, D, A)`, `o4 = orient(C, D, B)`.
- A point `R` lies in the box of segment `PQ` when `min(P.x, Q.x) ≤ R.x ≤ max(P.x, Q.x)` and `min(P.y, Q.y) ≤ R.y ≤ max(P.y, Q.y)`.
- `b` is `true` if either of these holds:
  1. Crossing: `o1` and `o2` are both non-zero with opposite signs, and `o3` and `o4` are both non-zero with opposite signs.
  2. Touching or overlap: `o1` = 0 and `C` is in the box of AB; or `o2` = 0 and `D` is in the box of AB; or `o3` = 0 and `A` is in the box of CD; or `o4` = 0 and `B` is in the box of CD.
- Otherwise `b` is `false`.

**Worked example:** `pts = 0 0 4 4 0 4 4 0`. So A = (0,0), B = (4,4), C = (0,4), D = (4,0). Then o1 = 16, o2 = −16, o3 = −16, o4 = 16. Both pairs have opposite signs, so the segments cross. Result: `{"intersects": true}`.

---

## point-in-polygon

**Input:**
- `poly`: an even number of integers, 6 to 16 values, each from −20 to 20. The values are `x1 y1 x2 y2 …` for the corners in order. The polygon is simple. The last corner joins back to the first. Generator: a non-degenerate triangle, with coordinates uniform on −6 to 6.
- `px`: integer, −20 to 20. `py`: integer, −20 to 20. The query point Q = (px, py). Generator: uniform on −7 to 7.

**Result:** a JSON object `{"inside": b, "crossings": c}`.
- `c` is the number of edges counted by the rule below.
- `b` is `true` when `c` is odd, otherwise `false`.

**Conventions:**
- Edges run from corner `i` to corner `(i + 1) mod n` for `i` = 0 to `n − 1`. Let `A` be the start and `B` the end of an edge.
- An edge is considered only if `(A.y > py)` is not the same as `(B.y > py)`. This is the half-open rule. Edges that do not satisfy it are not counted.
- For a considered edge, let `den = B.y − A.y`, which is not zero, and `t = (A.x − px) × den + (py − A.y) × (B.x − A.x)`. Count the edge when `t × den` > 0. This means the crossing point lies strictly to the right of Q. A crossing exactly at Q (where `t` = 0) is not counted.
- Points on the boundary (on an edge or at a corner) get no special treatment. The same rule decides them, so the answer for such a point is whatever the rule gives, inside or outside. Do not substitute a separate boundary test.

**Worked example:** the square `poly = 0 0 4 0 4 4 0 4` and Q = (2, 2). Edge (0,0)→(4,0): both ends have y ≤ 2, not considered. Edge (4,0)→(4,4): one end is above, so considered. `den = 4`, `t = (4−2)×4 + (2−0)×0 = 8`, `t × den = 32` > 0, so counted. Edge (4,4)→(0,4): both ends above, not considered. Edge (0,4)→(0,0): considered. `den = −4`, `t = (0−2)(−4) + (2−4)(0−0) = 8`, `t × den = −32`, not counted. So `c = 1`. Result: `{"inside": true, "crossings": 1}`.

---

## newton-sqrt

**Input:** `n` integer, 0 to 10000. Generator: uniform on 0 to 200.

**Result:** a JSON object `{"root": r, "steps": k}`.
- `r` is the approximate square root of `n`, rounded to 2 decimals.
- `k` is the number of Newton updates performed.

**Conventions:**
- If `n` = 0: `r` = 0 and `k` = 0. Stop.
- Otherwise set `x = n` (as a double). Repeat:
  - `q = n / x`
  - `next = (x + q) / 2`
  - `k = k + 1`
  - if `|next − x|` < 0.000000001, set `x = next` and stop.
  - otherwise set `x = next` and repeat.
- Stop after 100 updates at the latest. This limit is never reached for n ≤ 10000.
- `r = floor(x × 100 + 0.5) / 100`, computed in that order in double-precision arithmetic.
- All arithmetic is IEEE double precision in the order written.

**Worked example:** `n = 2`. The guesses are 2, then 1.5, then 1.416667, then 1.414216, then 1.41421356237. Updates 1 to 4 each change the guess by more than 0.000000001. Update 5 changes it by about 1.6e-12, so it stops with `k = 5`. The last guess is about 1.414213562, and `floor(141.4213… + 0.5) = 141`, so `r = 1.41`. Result: `{"root": 1.41, "steps": 5}`.

---

## horner

**Input:**
- `coef`: a list of 0 to 8 integers, each from −9 to 9, with the highest power first. An empty list is allowed. Generator: a length uniform on 0 to 5, values uniform on −9 to 9.
- `x`: integer, −9 to 9. Generator: uniform on −9 to 9.

**Result:** a single integer, `p(x)`, where `p(x) = c[0] × x^(n−1) + … + c[n−1]` for `n` coefficients.

**Conventions:**
- `value = 0`. For each coefficient `c` in list order: `value = value × x + c`.
- An empty list gives 0.
- Exact integer arithmetic. All values stay small in this group.

**Worked example:** `coef = [2, −6, 2, −1]`, `x = 3`. Start with 0. Then 0 × 3 + 2 = 2. Then 2 × 3 − 6 = 0. Then 0 × 3 + 2 = 2. Then 2 × 3 − 1 = 5. Result: `5`.

---

## bit-count

**Input:** `n` integer, 0 to 1023. Generator: uniform on 0 to 1023.

**Result:** a single integer, the number of 1 bits in the binary form of `n`.

**Conventions:**
- `count = 0`. While `n` ≠ 0: `n = n AND (n − 1)` and then `count = count + 1`.
- The view shows 10 bits. The count does not depend on the width.
- `n` = 0 gives 0.

**Worked example:** `n = 214`, which is 11010110 in binary. The successive values of `n` are 214, 212, 208, 192, 128, 0. That is five passes. Result: `5`.

---

## game-of-life

**Input:**
- `pattern`: one of `blinker`, `block`, `glider`. Generator: uniform over the three options.
- `gens`: integer, 0 to 30. Generator: uniform on 0 to 12.

**Result:** a sorted list of integers. Each entry is `y × 8 + x` for a live cell at column `x` (0 to 7) and row `y` (0 to 7), after `gens` generations.

**Conventions:**
- The board is 8 by 8. Cells beyond the edge are dead.
- Starting live cells, as `(x, y)` pairs:
  - `blinker`: (2,3), (3,3), (4,3).
  - `block`: (3,3), (4,3), (3,4), (4,4).
  - `glider`: (1,0), (2,1), (0,2), (1,2), (2,2).
- Each generation is computed for the whole board at once from the previous generation. For each cell, count its 8 neighbours that are alive.
  - A live cell with 2 or 3 live neighbours stays alive. Otherwise it dies.
  - A dead cell with exactly 3 live neighbours becomes alive. Otherwise it stays dead.

**Worked example:** `pattern = blinker`.
- `gens = 0`: the cells are indices 26, 27, 28. Result `[26, 27, 28]`.
- `gens = 1`: the row becomes a column at x = 3, with cells at y = 2, 3, 4. Those cells are indices 19, 27, 35. Result `[19, 27, 35]`.

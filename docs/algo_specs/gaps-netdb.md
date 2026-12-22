# Algorithm Lab spec: gaps-netdb

Group `gaps-netdb`, file `site/algos/gaps-netdb.js`. This spec is the contract for the independent reference in `tools/algo_ref/gaps-netdb.py`. Each section gives the input as the lab passes it to `run`, the result shape, every convention a second implementer needs, and one worked example.

## General rules

- **Inputs** arrive as parsed values: `numbers` as a list of numbers, `int` as an integer, `text` as a string, `choice` as the option value. Random inputs and tests always stay inside the stated bounds.
- **Integers.** All arithmetic in the integer algorithms is exact integer arithmetic. Floating-point algorithms are stated per section.
- **Rounding.** Where a result is a decimal, round it to 2 decimals with round-half-up on `x × 100`: `floor(x × 100 + 0.5) / 100`. Do not use banker's rounding. Numbers are output as JSON numbers, so `2.0` is `2`.
- **Results** are JSON. Use `null` for "no answer". Lists keep the order stated in the section.
- **Frames** are a teaching aid. They are not part of the result, so the validator ignores them.
- **Names.** Relations, routes, and processes are named as stated in each section. Lists of letters are written in sorted order when the section says so.

## amat-multilevel

- **Input:** `hit` (list of 1 to 4 integers, each 1 to 500, cycles per cache level, L1 first), `miss` (list of the same length, integers 0 to 100, the local miss rate in per cent of accesses that reached that level), `mem` (integer 1 to 1000, main memory time in cycles). Random inputs use 1 to 4 levels, hit 1 to 20, miss 0 to 100, mem 50 to 300.
- **Result:** an object with keys:
  - `amat`: the average memory access time, rounded to 2 decimals.
  - `levelTimes`: a list, one per level from L1 down, of the time seen from that level, rounded to 2 decimals.
- **Conventions:**
  - Work from the bottom. Set `T[n] = mem`, where `n` is the number of levels.
  - For `k` from `n-1` down to `0`: `T[k] = hit[k] + (miss[k] × T[k+1]) / 100`. Compute with unrounded values, in this order of operations.
  - `amat = T[0]`, and `levelTimes` is `T[0..n-1]`, each rounded.
  - The miss rate is local: misses at that level divided by the accesses that reached it.
- **Worked example:** `hit = [1, 4, 12]`, `miss = [5, 20, 50]`, `mem = 100`. `T[3] = 100`. `T[2] = 12 + 50 × 100 / 100 = 62`. `T[1] = 4 + 20 × 62 / 100 = 16.4`. `T[0] = 1 + 5 × 16.4 / 100 = 1.82`. Result `{amat: 1.82, levelTimes: [1.82, 16.4, 62]}`.

## carry-lookahead

- **Input:** `a` (integer 0 to 15), `b` (integer 0 to 15), `cin` (integer 0 or 1). Random inputs draw each uniformly from its range.
- **Result:** an object with keys:
  - `sum`: integer 0 to 15, the 4-bit sum `(a + b + cin) mod 16`.
  - `carries`: list of 4 integers `[c1, c2, c3, c4]`, where `ci` is the carry into bit `i` (bit 0 is the least significant), and `c4` is the carry out.
  - `generate`: list of 4 integers `[g0, g1, g2, g3]`, `gi = a_i AND b_i`.
  - `propagate`: list of 4 integers `[p0, p1, p2, p3]`, `pi = a_i XOR b_i`.
- **Conventions:**
  - Bit `i` of a number is `(x >> i) & 1`.
  - `c1 = g0 OR (p0 AND cin)`.
  - `c2 = g1 OR (p1 AND g0) OR (p1 AND p0 AND cin)`.
  - `c3 = g2 OR (p2 AND g1) OR (p2 AND p1 AND g0) OR (p2 AND p1 AND p0 AND cin)`.
  - `c4 = g3 OR (p3 AND g2) OR (p3 AND p2 AND g1) OR (p3 AND p2 AND p1 AND g0) OR (p3 AND p2 AND p1 AND p0 AND cin)`.
  - Sum bit `si = pi XOR ci`, where `c0 = cin`. `sum = s0 + 2 s1 + 4 s2 + 8 s3`.
- **Worked example:** `a = 11` (1011), `b = 6` (0110), `cin = 1`. `g = [0, 1, 0, 0]`, `p = [1, 0, 1, 1]`. `c1 = 0 OR 1 = 1`; `c2 = 1`; `c3 = 1` (from `p2 AND g1`); `c4 = 1` (from `p3 AND p2 AND g1`). Sum bits `[0, 1, 0, 0]`, so `sum = 2`. Result `{sum: 2, carries: [1, 1, 1, 1], generate: [0, 1, 0, 0], propagate: [1, 0, 1, 1]}`.

## nonrestoring-division

- **Input:** `n` (integer 0 to 15, the dividend), `d` (integer 1 to 15, the divisor). Random inputs draw `n` from 0 to 15 and `d` from 1 to 15.
- **Result:** an object with keys:
  - `quotient`: integer.
  - `remainder`: integer, `0 ≤ remainder < d`.
  - `steps`: text of length 4 or 5. Each of the four steps adds `-` (a subtract) or `+` (an add). A final correction adds `c` at the end, and only when it happens.
- **Conventions:**
  - Registers: `A = 0`, `Q = n`, `M = d`. Use unbounded signed integers for `A` (the hardware width of N+1 bits is not modelled).
  - Repeat 4 times: shift `A:Q` left one bit, where the top bit of `Q` enters `A`. Then, if `A ≥ 0`, set `A = A − M` and record `-`; otherwise set `A = A + M` and record `+`. Then if `A ≥ 0` the lowest bit of `Q` is 1, else 0.
  - After the four steps, if `A < 0`, set `A = A + M` and record `c`.
  - `Q` is kept to 4 bits: the shift drops the old top bit of `Q`.
- **Worked example:** `n = 7` (0111), `d = 2`. Step 1: top bit 0, `A = 0`, subtract, `A = -2`, quotient bit 0. Step 2: top bit 1, `A = -3`, add, `A = -1`, bit 0. Step 3: top bit 1, `A = -1`, add, `A = 1`, bit 1. Step 4: top bit 1, `A = 3`, subtract, `A = 1`, bit 1. `Q = 0011 = 3`, `A = 1`, no correction. Result `{quotient: 3, remainder: 1, steps: "-++-"}`.

## float-add

- **Input:** `a` and `b` (integers 100 to 999, the mantissas), `ea` and `eb` (integers -3 to 3, the exponents). Each number is `mantissa × 10^exponent`. Random inputs draw each uniformly from its range.
- **Result:** an object with keys `mantissa` (integer 100 to 999), `exponent` (integer), `alignShift` (integer, the exponent difference used), and `normShift` (integer, the number of divisions by 10 in normalising).
- **Conventions:**
  - Round-half-up division: for a non-negative integer `x` and `k ≥ 0`, let `p = 10^k`, `q = floor(x / p)`, `r = x − q·p`. The result is `q + 1` if `2r ≥ p`, else `q`.
  - The big operand is `a` if `ea ≥ eb`, otherwise `b`. Its exponent `E` is kept. Let `d = E − (the other exponent)`.
  - Align: the other mantissa becomes `round(m / 10^d)`, with round-half-up as above.
  - Sum: `s = M_big + aligned`. Exponent `e = E`.
  - Normalise: while `s ≥ 1000`: `s = round(s / 10)`, `e = e + 1`, count one `normShift`.
- **Worked example:** `a = 123, ea = 0`; `b = 456, eb = -1`. The big operand is `a` (exponent 0). `d = 1`. Aligned `b` = `round(456 / 10) = round(45.6) = 46`. Sum `123 + 46 = 169`. No normalising. Result `{mantissa: 169, exponent: 0, alignShift: 1, normShift: 0}`.

## ipv4-fragmentation

- **Input:** `total` (integer 21 to 4000, the total datagram length in bytes, including the 20-byte header), `mtu` (integer 28 to 1500). Random inputs use `total` 21 to 300 and `mtu` 28 to 200.
- **Result:** an object with keys:
  - `count`: integer, the number of fragments.
  - `fragments`: a list of objects, in order, each with `offset` (integer, the offset in 8-byte units), `data` (integer, data bytes in this fragment), and `mf` (0 or 1, the More Fragments flag).
- **Conventions:**
  - The header is always 20 bytes, with no options.
  - `payload = total − 20`.
  - `per = floor((mtu − 20) / 8) × 8`, the largest data size that is a multiple of 8 and fits.
  - Fragments take the payload in order: each takes `min(per, payload left)` bytes. Its `offset` is the number of bytes already sent divided by 8. Its `mf` is 1 when payload is left after it, else 0.
- **Worked example:** `total = 4000`, `mtu = 1500`. `payload = 3980`, `per = floor(1480 / 8) × 8 = 1480`. Fragments: `{offset: 0, data: 1480, mf: 1}`, `{offset: 185, data: 1480, mf: 1}`, `{offset: 370, data: 1020, mf: 0}`. Result `count: 3`.

## tcp-rto

- **Input:** `rtt`, a list of 0 to 10 integers, each 1 to 2000 (milliseconds, in the order measured). Random inputs use 1 to 6 samples from 50 to 1500.
- **Result:** an object with keys:
  - `srtt`: smoothed RTT after the last sample, rounded to 2 decimals, or `null` with no samples.
  - `rttvar`: smoothed variation after the last sample, rounded to 2 decimals, or `null`.
  - `rto`: the retransmission timeout after the last sample, rounded to 2 decimals. With no samples it is `1000`.
  - `history`: list of the `rto` after each sample, each rounded to 2 decimals.
- **Conventions (RFC 6298):**
  - Clock granularity `G` is taken as zero, so the term `max(G, K × RTTVAR)` is `K × RTTVAR`.
  - Initial RTO is 1000 ms, before any sample.
  - First sample `R`: `SRTT = R`, `RTTVAR = R / 2`.
  - Later sample `R`: first `RTTVAR = (1 − 1/4) × RTTVAR + 1/4 × |SRTT − R|` using the old `SRTT`, then `SRTT = (1 − 1/8) × SRTT + 1/8 × R`.
  - `RTO = SRTT + 4 × RTTVAR`. If `RTO < 1000`, `RTO = 1000` (the one-second minimum of RFC 6298, section 2.4; the RFC states it as a SHOULD, and this lab applies it as a rule).
  - Compute with unrounded values; round only when output.
- **Worked example:** samples `[800, 1000]`. First: `SRTT = 800`, `RTTVAR = 400`, `RTO = 800 + 1600 = 2400`. Second: `RTTVAR = 0.75 × 400 + 0.25 × 200 = 350`, `SRTT = 0.875 × 800 + 0.125 × 1000 = 825`, `RTO = 825 + 1400 = 2225`. Result `{srtt: 825, rttvar: 350, rto: 2225, history: [2400, 2225]}`.

## dhcp-dora

- **Input:** `servers` (integer 1 to 4, the number of DHCP servers that answer), `pick` (integer 1 to 4, the offer the client accepts; it must not exceed `servers`, or `run` throws). Random inputs draw `servers` from 1 to 4 and `pick` from 1 to `servers`.
- **Result:** an object with keys:
  - `sequence`: list of message strings in order: `"DISCOVER"`, then `"OFFER Sk"` for `k = 1..servers` in order, then `"REQUEST Sp"` where `p = pick`, then `"ACK Sp"`.
  - `withdrawn`: list of the server names, in ascending order, that did not get the REQUEST: every `Sk` with `k ≠ pick`.
  - `ack`: the server name that sent the ACK, `"Sp"`.
- **Conventions:**
  - Servers are named `S1`, `S2`, … in order.
  - Every server answers DISCOVER with an OFFER, even if the client will not accept it.
  - The client accepts the offer `pick`. Servers that were not picked release their offer and appear in `withdrawn`; they send no message.
- **Worked example:** `servers = 3`, `pick = 2`. Sequence `["DISCOVER", "OFFER S1", "OFFER S2", "OFFER S3", "REQUEST S2", "ACK S2"]`. Withdrawn `["S1", "S3"]`. Ack `"S2"`.

## bgp-best-path

- **Input:** six lists of equal length `n` (0 to 5 routes), one entry per route, route `i` named `R(i+1)`: `lp` (LOCAL_PREF, integer 0 to 300), `path` (AS_PATH length, integer 0 to 10), `origin` (integer 0 IGP, 1 EGP, 2 incomplete), `med` (integer 0 to 100), `ebgp` (1 learned by eBGP, 0 by iBGP), `rid` (router ID, integer 1 to 255, distinct). A list length mismatch makes `run` throw. Random inputs use `n` from 0 to 4, and distinct router IDs.
- **Result:** an object with keys:
  - `best`: the label of the best route, such as `"R3"`, or `null` if `n = 0`.
  - `steps`: list of survivor lists. Each entry lists the labels still in the race, in index order, after one rule that was applied.
- **Conventions:**
  - Rules are applied in this order. Each keeps only the routes that are best on it: highest LOCAL_PREF, shortest AS_PATH, lowest ORIGIN, lowest MED, eBGP (1) before iBGP (0), lowest router ID.
  - A rule is applied only while more than one route remains. When one route remains, stop. Each applied rule adds one entry to `steps`, even if no route is dropped.
  - MED is compared across all candidates, not only those from the same neighbouring AS (a stated simplification).
  - If the router IDs tie (they are distinct in the inputs, so only a hand-written input could tie), the first route in index order wins.
- **Worked example:** `lp = [100, 200, 200]`, `path = [3, 2, 1]`, the rest equal. LOCAL_PREF keeps `R2, R3`, and AS_PATH keeps `R3`. Result `{best: "R3", steps: [["R2", "R3"], ["R3"]]}`.

## split-horizon

- **Input:** `mode`, one of `"none"`, `"split"`, `"poison"`. `rounds`, an integer 1 to 8, the number of update rounds to simulate.
- **Result:** an object with key `history`: a list of `rounds + 1` entries. Entry 0 is the state after the failure. Each entry is `[costA, costB, costC]`, the cost to network N from routers A, B and C. Cost 16 means unreachable.
- **Conventions:**
  - Topology: A–B and B–C are links of cost 1. Network N is attached to A, and the link to N fails before round 1.
  - Start (entry 0): `costA = 16`, `costB = 2` with next hop A, `costC = 3` with next hop B. Next hop `nh(A) = null`.
  - Each round is synchronous: all routers use the state of the previous round. For router X, for each neighbour Y in alphabetical order, the advertised cost `adv(Y, X)` is:
    - `none`: the cost of Y;
    - `split`: 16 if Y's next hop is X (the route is omitted, which counts as unreachable), otherwise the cost of Y;
    - `poison`: 16 if Y's next hop is X, otherwise the cost of Y.
  - In this lab `split` and `poison` are the same rule in the code: both give 16 for a neighbour whose next hop is X, so the two modes always give equal histories. The lab does not model the timing difference between an omitted route and an explicit poisoned one.
  - `new cost(X) = min over Y of min(16, adv(Y, X) + 1)`, taking the first neighbour that gives a strictly lower value. Next hop is that neighbour, or `null` if the cost is 16.
- **Worked example:** `mode = "none"`, `rounds = 1`. Start `[16, 2, 3]`. Round 1: A hears B's cost 2, so `A = 3`. B hears A's 16 and C's 3, so `B = 4`. C hears B's 2, so `C = 3`. Result `{history: [[16, 2, 3], [3, 4, 3]]}`.

## shannon-nyquist

- **Input:** `bw` (integer 1 to 10000, bandwidth in Hz), `ratio` (integer 0 to 1000, the linear signal-to-noise ratio S/N, not dB), `levels` (integer 2 to 16, signal levels L).
- **Result:** an object with keys:
  - `shannon`: the Shannon capacity `C = bw × log2(1 + ratio)` in bit/s, rounded to 2 decimals.
  - `nyquist`: the Nyquist rate `2 × bw × log2(levels)` in bit/s, rounded to 2 decimals.
  - `maxLevels`: integer, the largest `L ≥ 1` with `L × L ≤ 1 + ratio`.
- **Conventions:**
  - `log2` is the base-2 logarithm, computed in floating point, then rounded as stated.
  - `maxLevels` is found by integer search from `L = 1` upward, so it is exact.
- **Worked example:** `bw = 1000`, `ratio = 3`, `levels = 4`. `C = 1000 × log2(4) = 2000`. Nyquist `= 2 × 1000 × 2 = 4000`. `maxLevels`: `2 × 2 = 4 ≤ 4`, and `3 × 3 = 9 > 4`, so 2. Result `{shannon: 2000, nyquist: 4000, maxLevels: 2}`.

## csma-ca

- **Input:** `seed` (integer 1 to 999), `outcome` (list of 1 to 8 integers, each 0 or 1, one per attempt: 0 the frame is delivered, 1 it collides).
- **Result:** an object with keys:
  - `backoffs`: list of integers, the back-off slots drawn for each attempt that was simulated.
  - `windows`: list of integers, the contention window CW used for each attempt that was simulated.
  - `delivered`: the 1-based number of the attempt that delivered the frame, or `null` if every attempt collided.
- **Conventions:**
  - Random numbers come from the seeded generator `H.rng(seed)`: state `x = seed mod 2^32`, or 1 if that is 0. Each draw is one call to the generator, which applies three xorshift32 steps in this order to the same 32-bit state: `x ^= x << 13`, `x ^= x >> 17`, `x ^= x << 5`, all modulo 2^32 (the right shift is logical). The result is `x / 2^32`, a number in [0, 1).
  - `CWmin = 3`, `CWmax = 15`. The first window is `CWmin`.
  - For each attempt in order: draw `u`, set `slots = floor(u × (CW + 1))`, record the slots and `CW`. If the outcome is 0, the frame is delivered: stop. Otherwise set `CW = min(2 × (CW + 1) − 1, CWmax)`.
  - Exactly one draw is made per attempt simulated, so draws never depend on later outcomes.
- **Worked example:** `seed = 1`, `outcome = [1, 0]`. The first draw is `x = 0x00042021`, so `u ≈ 0.00006`, `slots = floor(0.00024) = 0`, window 3. Collision, so `CW = 7`. The second draw is `x = 0x04080601`, `u ≈ 0.0157`, `slots = floor(0.126) = 0`, window 7. Delivered. Result `{backoffs: [0, 0], windows: [3, 7], delivered: 2}`.

## sql-eval-order

- **Input:** `minSalary` (integer 0 to 100), `minCount` (integer 1 to 3). The table is fixed:
  `emp(name, dept, salary)` = `(Ada, Eng, 90)`, `(Ben, Eng, 70)`, `(Cy, Ops, 60)`, `(Dee, Ops, 40)`, `(Eli, Eng, 80)`, `(Fay, Sales, 50)`.
  The logical query is: `SELECT dept, COUNT(*) AS n FROM emp WHERE salary >= minSalary GROUP BY dept HAVING COUNT(*) >= minCount ORDER BY n DESC, dept LIMIT 2`.
- **Result:** an object with keys:
  - `counts`: list of 7 integers, the number of rows after each stage in this order: FROM, WHERE, GROUP BY (number of groups), HAVING, SELECT, ORDER BY, LIMIT.
  - `rows`: list of the output rows, each `[dept, n]`.
- **Conventions:**
  - Stages are logical; the result must match this order even if a real engine runs them differently.
  - GROUP BY groups are listed in ascending alphabetical order of `dept`. This is a stated convention; SQL does not fix it.
  - ORDER BY sorts by `n` descending, then `dept` ascending.
  - An empty input at any stage gives zero for every later stage.
- **Worked example:** `minSalary = 50`, `minCount = 1`. FROM 6. WHERE keeps all but Dee (40), so 5. GROUP BY gives Eng (3), Ops (1), Sales (1), so 3 groups. HAVING keeps all 3. SELECT gives 3 rows. ORDER BY gives `Eng 3, Ops 1, Sales 1`. LIMIT 2 keeps `Eng 3, Ops 1`. Result `{counts: [6, 5, 3, 3, 3, 3, 2], rows: [["Eng", 3], ["Ops", 1]]}`.

## er-to-relational

- **Input:** `er`, a text of at most 260 characters. Statements are separated by `;` and are one of:
  - `entity NAME(attr, *key, ...)`: the attributes marked `*` form the primary key (at least one is required).
  - `link NAME A CARD B` or `link NAME A CARD B(attr, ...)`, where `CARD` is `1:1`, `1:N` or `M:N`, and A and B are entity names. In `1:N`, A is the one side and B the many side.
  - Names are word characters. Spaces around parts are ignored. An empty string is valid and gives no tables.
- **Result:** an object with key `tables`: a list of tables in order. Each table is an object with `name`, `columns` (list), `primaryKey` (list), `foreignKeys` (list of `[column, referencedTable, referencedColumn]`), and `unique` (list of column names).
- **Conventions:**
  - Entity tables come first, in declared order. Then the link tables of `M:N` links, in declared order.
  - Foreign key column names are `lowercase(entity) + "_" + key attribute`, one per key attribute of the referenced entity, in key order.
  - `1:N`: the foreign key columns are added to B, after its own attributes, and then the link attributes. Both are in order. The primary key of B is unchanged.
  - `1:1`: the foreign key columns for B are added to A (the first entity), after its attributes and then the link attributes, and each is listed in `unique`.
  - `M:N`: a new table named NAME with the foreign key columns for A, then for B, then the link attributes. Its primary key is the foreign key columns for A and B, in that order.
  - Errors: an entity used twice, an entity without a key, an unknown entity in a link, a link from an entity to itself, or a statement that is not recognised, all make `run` throw.
  - Column order for 1:N and 1:1 is the same: the own attributes, then the foreign key columns, then the link attributes. Empty statements (such as one left after a trailing `;`) are skipped, a link may come before the entities it names, and a `*` on a link attribute is kept in the column name and makes no key.
- **Worked example:** the first test input. `Dept(dno, dname)`; `Student(sid, name)` gets `dept_dno` as a foreign key to `Dept.dno` (from `1:N`); `Course(code, title)`; and the `M:N` link `Enrols` gets `student_sid`, `course_code`, `grade`, with primary key `(student_sid, course_code)`.

## bplus-delete

- **Input:** `keys` (list of 0 to 12 integers, each 0 to 99, inserted in order; duplicates are ignored), `del` (list of 0 to 8 integers, each 0 to 99, deleted in order; an absent key does nothing).
- **Result:** an object with keys:
  - `leaves`: list of the keys in each leaf, from left to right.
  - `rootKeys`: the keys of the root, in order (for a tree that is one leaf, the keys of that leaf).
  - `height`: integer, the number of levels, a single leaf being 1.
- **Conventions:**
  - Order: each node holds at most 3 keys. Every node except the root holds at least 1 key.
  - Insertion: a key `k` goes right of a separator `s` when `k ≥ s`. A leaf keeps its keys sorted. A leaf that overflows (4 keys) splits: the left keeps the first 2 keys, the right the last 2, and the right's first key is copied up as the separator. An internal node that overflows (4 keys, 5 children) splits: the middle key (index 2) moves up, the left keeps keys 0 and 1 with children 0 to 2, and the right keeps key 3 with children 3 and 4.
  - Delete: find the leaf (go right when `k ≥ separator`) and remove `k`. Separators are not changed by removing from a leaf, except through a borrow or merge.
  - Underflow at node `cur` (fewer than 1 key), with parent `P` and `cur` at child index `i`:
    1. If the left sibling has more than 1 key, borrow from it first, left before right. Leaf: move its last key to the front of `cur`; set `P.keys[i−1]` to the new first key of `cur`. Internal: `cur` takes `P.keys[i−1]` at the front, `P.keys[i−1]` becomes the left sibling's last key, and the left sibling's last child moves to the front of `cur`.
    2. Else, if the right sibling has more than 1 key, borrow from it. Leaf: move its first key to the end of `cur`; set `P.keys[i]` to the right sibling's new first key. Internal: `cur` takes `P.keys[i]` at the end, `P.keys[i]` becomes the right sibling's first key, and its first child moves to the end of `cur`.
    3. Else merge. If there is a left sibling, merge `cur` into it (leaf: append keys; internal: append `P.keys[i−1]` then the keys, and the children), remove `P.keys[i−1]` and child `i` from `P`. If there is no left sibling, merge the right sibling into `cur` (the same, with `P.keys[i]`), and remove `P.keys[i]` and child `i+1`. Then repeat the underflow check on `P` if `P` is not the root.
  - Root: if the root is internal and has no keys, its only child becomes the root.
  - Results list leaves by walking the tree left to right; leaf sibling links are not needed for the result.
- **Worked example:** keys `1..7` build leaves `[1,2]`, `[3,4]`, `[5,6,7]` with root keys `[3, 5]`. Delete 4: leaf `[3]`, which is fine. Delete 3: leaf `[]`, underflow. The left sibling `[1,2]` has 2 keys, so borrow 2. Leaves `[1]`, `[2]`, `[5,6,7]`, root keys `[2, 5]`. Result `{leaves: [[1], [2], [5, 6, 7]], rootKeys: [2, 5], height: 2}`.

## fd-closure-set

- **Input:** `fds` (text: comma-separated dependencies `L->R`, capital letters, L may be empty; `""` gives none, at most 80 characters), `start` (text: capital letters, at most 8 characters; `""` gives the empty set). Random inputs use 1 to 3 dependencies over `A` to `E`.
- **Result:** an object with keys:
  - `closure`: the attribute closure of `start` under the dependencies, as sorted letters. If nothing is added it is `start` itself, sorted.
  - `fired`: list of the 1-based positions of the dependencies that added at least one attribute, in the order they fired (a dependency can appear more than once).
- **Conventions:**
  - Dependencies are used in the order written. Each pass scans all of them. A dependency fires when its left side is inside the closure and its right side adds an attribute.
  - Passes repeat until a full pass adds nothing.
  - Letters of a dependency are read as sets.
  - This computes `start+` (the attribute closure), not the full set of implied dependencies.
  - An FD with an empty left side (for example `->D`) has its left side inside the closure from the start, so it fires as soon as its right side adds an attribute.
- **Worked example:** `fds = "C->D, AB->C"`, `start = "AB"`. Pass 1: `C->D` has `C` outside, so no. `AB->C` fires, adding `C` (position 2). Pass 2: `C->D` fires, adding `D` (position 1). Pass 3 adds nothing. Result `{closure: "ABCD", fired: [2, 1]}`.

## dependency-preserving

- **Input:** `fds` (text, dependencies as in fd-closure-set, at most 80 characters, `""` for none; an empty left side such as `->D` is allowed), `schemas` (text: comma-separated schemas of capital letters, at most 60 characters). Random inputs use 1 or 2 dependencies and 2 schemas.
- **Result:** an object with keys:
  - `preserved`: `true` if every dependency is preserved.
  - `lost`: list of the dependencies not preserved, written as normalised text (letters of the left and right side each sorted, `L->R`), in the input order.
  - `zSets`: for each dependency in input order, the final set Z for that dependency, as sorted letters.
- **Conventions:**
  - For dependency `X->Y`: `Z = X`. Repeat until Z stops growing: for each schema `Ri` in listed order, let `inter = Z ∩ Ri`, compute `inter+` under the full set of dependencies, and add `inter+ ∩ Ri` to Z.
  - The dependency is preserved if `Y ⊆ Z`.
  - The final Z is the least fixed point, so it does not depend on the order of schemas.
  - An FD with an empty left side starts from Z = empty, so it is preserved only if the loop brings its right side into Z.
- **Worked example:** `fds = "A->B, B->C"`, `schemas = "AC, BC"`. For `A->B`: `Z = A`. `Ri = AC` gives `A+ ∩ AC = AC`, so Z = AC. `Ri = BC` gives `C+ ∩ BC = C`, no change. `B` is not in AC, so `A->B` is lost. For `B->C`: `Z = B`; `BC` gives `B+ ∩ BC = BC`, so Z = BC, and C is in Z. Result `{preserved: false, lost: ["A->B"], zSets: ["AC", "BC"]}`.

## decompose-4nf

- **Input:** `attrs` (text: the capital letters of the relation, at most 10), `mvds` (text: comma-separated multivalued dependencies `X->->Y`, capital letters, at most 80 characters; `""` for none). There are no functional dependencies, so a superkey of a schema S is only S itself.
- **Result:** an object with keys:
  - `schemas`: list of the final schemas, each as sorted letters, in the order produced.
  - `splits`: list of the splits made, in the order made, each as `"S: X->->Y"` where S is the schema split (sorted letters) and `X->->Y` is the dependency used, with `Y` restricted to S and sorted.
- **Conventions:**
  - Start with the whole relation as schema S. Find the first dependency in the list that is a violation for S:
    - `X ⊆ S` and `X ≠ S`;
    - `Y' = Y ∩ S` is not inside X;
    - `X ∪ Y' ≠ S`.
  - If one exists, split S into `S1 = X ∪ Y'` and `S2 = X ∪ (S − X − Y')`. Recursively process `S1` first, then `S2`. The order of `schemas` is the order of leaves in that recursion.
  - If none exists, S is a leaf.
  - Schemas are sorted letters, so the default `CTB` is written `BCT`. The `X` in each `splits` entry is also written as sorted letters.
- **Worked example:** `attrs = "CTB"`, `mvds = "C->->T"`. S = `BCT`. `X = C` is inside, `Y' = T`, `X ∪ Y' = CT ≠ BCT`. Split into `CT` and `BC` (the remaining letter B joins X). Both are leaves. Result `{schemas: ["CT", "BC"], splits: ["BCT: C->->T"]}`.

## linear-hashing

- **Input:** `keys` (list of 0 to 12 integers, each 0 to 99, inserted in order; duplicates are kept).
- **Result:** an object with keys:
  - `buckets`: list of the buckets in index order, each a list of keys in the order they are stored.
  - `splits`: list of the bucket indices split, in order.
  - `level`: integer, the final level.
  - `pointer`: integer, the final split pointer.
- **Conventions:**
  - `N0 = 2`. Start with 2 empty buckets, `level = 0`, `pointer p = 0`.
  - `h(k, L) = k mod (N0 × 2^L)`.
  - Insert `k`: bucket `b = h(k, level)`; if `b < p`, `b = h(k, level + 1)`. Append `k` to bucket `b`.
  - Count all keys, `cnt`. If `cnt > 2 × (number of buckets)`, split bucket `p`: append a new bucket with index `nb` (the old bucket count). Take the keys of bucket `p` in order and empty it. Each key goes to `nb` if `h(k, level + 1) = nb`, otherwise back to `p`, keeping order. Record `p` in `splits`. Then `p = p + 1`; if `p = N0 × 2^level`, set `level = level + 1` and `p = 0`.
  - At most one split is made per insert.
- **Worked example:** keys `2 4 6 1 3`. Insert 2, 4, 6 into bucket 0; 1 into bucket 1. Insert 3 into bucket 1, so 5 keys for 2 buckets: 5 > 4, so split bucket 0. New bucket 2. Keys `2, 4, 6` go by `k mod 4`: 2 and 6 to bucket 2, 4 stays in bucket 0. Pointer becomes 1. Result `{buckets: [[4], [1, 3], [2, 6]], splits: [0], level: 0, pointer: 1}`.

## join-order-dp

- **Input:** `sizes` (list of 1 to 4 integers, each 1 to 1000, the number of rows of each relation, in order `R1, R2, ...`), `sel` (list of `n(n−1)/2` integers, each 1 to 100, the selectivity in per cent of each pair, in the order `(1,2), (1,3), …, (n−1,n)`). A wrong length makes `run` throw. Random inputs use 1 to 4 relations, sizes 1 to 50, selectivities 1 to 100.
- **Result:** an object with keys:
  - `cost`: the cost of the best plan, rounded to 2 decimals.
  - `order`: list of relation names such as `"R3"`, in the order they are joined (first joined first).
- **Conventions:**
  - Size of a set S of relations: start with the product of `sizes` of the members in index order. Then, for each pair `(i, j)` in the listed pair order with both members in S, set `x = x × sel / 100`. Compute as `x * pct / 100` in that order.
  - Cost of a single relation is 0. For a larger set S: `best(S) = min over r in S of best(S − r) + size(S)`, where `r` is the relation joined last. The sum counts the size of every intermediate result, including the full result, and not the base relations.
  - Ties: try `r` in ascending index order and keep the first candidate that is strictly lower. So the lowest-indexed `r` wins ties.
  - Sets are processed in ascending numeric order of their bitmask (bit `i` means relation `i+1` is in the set).
  - The join order is read back: starting from the full set, record `choice(S)` (the relation joined last), remove it, repeat until one relation remains. The walk stops when one relation is left, and that last relation is added to the record too. The record is then reversed to get the first-joined-first order.
- **Worked example:** sizes `10 20 30`, selectivities `50 100 10`. Sizes: `R1R2 = 200 × 0.5 = 100`, `R2R3 = 600 × 0.1 = 60`, `R1R3 = 300`, all three `= 6000 × 0.5 × 1 × 0.1 = 300`. `best({R2,R3}) = 60` (tie between R2 and R3: R2 is tried first and wins). `best({R1,R2,R3})`: removing R1 gives `60 + 300 = 360`, which is the minimum. Order: R3, then R2, then R1. Result `{cost: 360, order: ["R3", "R2", "R1"]}`.

## db-checkpoint

- **Input:** `log` (text: records separated by spaces; `Bn` begin transaction n, `Un` update by n, `Cn` commit of n, `K` checkpoint; at most 60 characters). `Un` and `Cn` must refer to a transaction that began and has not committed, and `Bn` must not repeat an active transaction, or `run` throws. Random inputs are valid logs of 3 to 10 records.
- **Result:** an object with keys:
  - `truncateBefore`: integer, the 0-based index of the first record that must be kept.
  - `kept`: integer, the number of records from `truncateBefore` to the end.
  - `activeAtCheckpoint`: the list of transaction numbers active at the last checkpoint, sorted ascending, or `null` if the log has no checkpoint.
- **Conventions:**
  - The active set changes at `Bn` (add) and `Cn` (remove). Positions are 0-based indices of records.
  - For the last checkpoint at index `c`: let `f` be the first record index of each active transaction (its `B` record). `truncateBefore = min(f)` if any transaction is active, else `c`.
  - Without a checkpoint, `truncateBefore = 0`.
  - An earlier checkpoint is superseded by a later one.
- **Worked example:** `log = "B1 U1 B2 U2 C1 K B3 U3 C2 C3"`. The checkpoint is at index 5. Active then: T2, whose first record is index 2. `truncateBefore = 2`, `kept = 10 − 2 = 8`. Result `{truncateBefore: 2, kept: 8, activeAtCheckpoint: [2]}`.

## shadow-paging

- **Input:** `ops` (text: space-separated operations `Wp` for p in 1 to 3, `C` commit, `X` crash or abort; at most 40 characters). Random inputs have 1 to 6 operations.
- **Result:** an object with keys:
  - `table`: the master table after all operations, a list of `[page, physical]` pairs sorted by page.
  - `allocated`: list of physical pages allocated, in allocation order.
  - `freed`: list of physical pages freed, in the order freed.
- **Conventions:**
  - Initially pages 1, 2, 3 map to physical pages 1, 2, 3. Physical pages are allocated from a counter starting at 4 and incremented on each allocation. Freed pages are never reused.
  - `Wp`: if page `p` already has a private copy in this transaction, update it in place (no allocation). Otherwise allocate the next physical page, add the page's current physical page (from the master, or the current table) to the pending-free list, point the current table at the new page, and record it as the private copy.
  - `C`: append the pending-free pages to `freed` in order; the master becomes a copy of the current table; clear the pending list and the private copies.
  - `X`: append the private copies, in the order their pages were first written, to `freed`; the current table becomes a copy of the master; clear pending and private.
  - Pages that are only in the pending list are still used by the master after a crash, so they are not freed by `X`.
  - An unknown operation makes `run` throw.
- **Worked example:** `ops = "W1 W2 C W1 X"`. `W1` allocates 4 (pending: page 1's physical page 1). `W2` allocates 5 (pending: 2). `C` frees 1 and 2, and the master becomes `{1:4, 2:5, 3:3}`. `W1` allocates 6 (pending: 4). `X` frees the private 6, and the master stays. Result `{table: [[1, 4], [2, 5], [3, 3]], allocated: [4, 5, 6], freed: [1, 2, 6]}`.

# swe-auto group: specification

This file is the contract for `site/algos/swe-auto.js`. A second implementer should be able to produce the same `result` for every input from this file alone.

## Common conventions

- **Indexing** is 0-based everywhere: lines, items, nodes, servers, samples, features, grid cells.
- **Text lines** (`line-diff`, `three-way-merge`): the text is split on `|` exactly, with no trimming. The empty text `""` means zero lines. A line may contain spaces.
- **Words** (`round-robin-lb`, `knn`, `naive-bayes`, `confusion-matrix`): the text is trimmed, then split on runs of whitespace. Empty text gives zero words. (`semver-sort` is the one exception: it splits on runs of whitespace or commas, as its section says.)
- **Rounding:** every rounded value uses `round4(x) = Math.round(x * 1e4) / 1e4`. Ties go up (towards +infinity). In Python write `math.floor(x * 1e4 + 0.5) / 1e4`. Only final result values are rounded. Intermediate values keep full double precision, and every float expression below is evaluated in the order written, so Python and JavaScript agree.
- **round2** (used in notes only, never in results) is `Math.round(x * 100) / 100`.
- **Sorting of strings:** plain ASCII (code point) order, as in Python `sorted()` for ASCII text.
- **Missing answers:** `null` means "no answer" (for example, no training data, a zero denominator, or `k` larger than the number of points). Use JSON `null`, never a missing key.
- **Input types:** `numbers` is a list of numbers; `int` is a whole number; `text` is a string; `choice` is one of the listed values.

---

## line-diff

Algorithm: line diff by longest common subsequence (LCS), with a fixed tie rule.

**Input:**
- `oldText`: text, at most 30 characters. Lines: see Common conventions.
- `newText`: text, at most 30 characters. Lines: see Common conventions.

Let `a` be the old lines (length `n`) and `b` the new lines (length `m`).

**Result:** `{ "script": [[op, text], ...], "removed": r, "added": d }`
- `op` is `"keep"`, `"del"` or `"add"`. `text` is the line text.
- `removed` is the number of `del` entries. `added` is the number of `add` entries.
- The script read in order, keeping `keep` and `del` lines, gives `a`. Keeping `keep` and `add` lines gives `b`.

**Conventions:**
- Table: `L[i][j]` for `0 <= i <= n`, `0 <= j <= m` is the LCS length of `a[i..]` and `b[j..]`. Row `n` and column `m` are 0.
- Fill: for `i` from `n-1` down to `0`, and for each `j` from `m-1` down to `0`: if `a[i] == b[j]` then `L[i][j] = L[i+1][j+1] + 1`, else `L[i][j] = max(L[i+1][j], L[i][j+1])`.
- Walk: start at `i = 0, j = 0`. While `i < n` or `j < m`:
  1. If `i < n` and `j < m` and `a[i] == b[j]`: emit `["keep", a[i]]`, then `i++`, `j++`.
  2. Else if `i < n` and (`j == m`, or `L[i+1][j] >= L[i][j+1]`): emit `["del", a[i]]`, then `i++`. **Tie rule: when the two values are equal, delete comes first.**
  3. Else: emit `["add", b[j]]`, then `j++`.
- The rule "keep when equal" is always taken (greedy matching of an equal pair).

**Worked example:** `oldText = "a|b|c"`, `newText = "a|c"`.
- `L` gives: `L[1][1] = 1` (b vs c, and c), so at `i=1, j=1`: `L[2][1] = 1 >= L[1][2] = 0`, so delete `b`.
- Result: `{"script": [["keep","a"],["del","b"],["keep","c"]], "removed": 1, "added": 0}`.

**Tie example:** `oldText = "x|y"`, `newText = "y|x"`. At `i=0, j=0` the lines differ; `L[1][0] = 1` and `L[0][1] = 1` are equal, so delete `x`. Then keep `y`, then add `x`.
- Result: `{"script": [["del","x"],["keep","y"],["add","x"]], "removed": 1, "added": 1}`.

---

## three-way-merge

Algorithm: diff3-style three-way merge. It uses the line diff matching of `base` against `ours` and against `theirs`.

**Input:**
- `base`: text, at most 30 characters.
- `ours`: text, at most 30 characters.
- `theirs`: text, at most 30 characters.

**Result:** `{ "lines": [...], "conflicts": c }`
- `lines` is the merged list of strings. `conflicts` is the number of conflict blocks.

**Conventions:**
- **Matching** `diffPairs(base, side)`: the same LCS table and walk as line-diff, with the same tie rule (delete first). It returns `map[i]` = index in `side` of base line `i` if the line is kept, else `-1`. Matching only: no edit script is output.
- **Anchor:** a base line `i` with `mo[i] >= 0` and `mt[i] >= 0`. Anchors are in increasing order of `i`.
- **Regions:** the anchors split the text. There is one region before each anchor (from just after the previous anchor, or the start, up to the anchor), and one final region after the last anchor up to the end of each file. The final region uses `bi = len(base)`, `oi = len(ours)`, `ti = len(theirs)`.
- For each region, let `Bg`, `Og`, `Tg` be the lines of base, ours and theirs strictly between the previous anchor positions and this anchor (`prev + 1` up to the anchor index, exclusive). The previous positions start at `-1` for base, ours and theirs.
- **Resolve, in this order:**
  1. If `Og == Tg` (same lines, including both empty): output `Og`.
  2. Else if `Og == Bg`: output `Tg` (only theirs changed).
  3. Else if `Tg == Bg`: output `Og` (only ours changed).
  4. Else conflict: output, in order, `"<<<<<<< ours"`, all of `Og`, `"||||||| base"`, all of `Bg`, `"======="`, all of `Tg`, `">>>>>>> theirs"`. Add 1 to `conflicts`.
- After a region that is not the final one, output the anchor base line `base[bi]`. Then set `prev = (bi, oi, ti)`.

**Worked example:** `base = "a|b|c"`, `ours = "a|X|c"`, `theirs = "a|Y|c"`.
- Anchors: base 0 (`a`) and base 2 (`c`). Base line 1 is changed on both sides.
- Regions: before `a` (empty, output `a`); between `a` and `c`: `Bg=[b]`, `Og=[X]`, `Tg=[Y]`, conflict; output `c`; final region is empty.
- Result: `{"lines": ["a","<<<<<<< ours","X","||||||| base","b","=======","Y",">>>>>>> theirs","c"], "conflicts": 1}`.

---

## semver-sort

Algorithm: semantic version precedence (the pre-release precedence rules of the semantic versioning 2.0.0 scheme), with insertion sort.

**Input:**
- `versions`: text, at most 120 characters. The text is split on runs of spaces, commas, or both (a comma and a space together count as one separator, and empty items are dropped; so `"1.0.0,2.0.0 , 0.9.0"` gives three versions). The text is not split on anything else. Every item is a valid semantic version (generated and tested inputs always are): `MAJOR.MINOR.PATCH` with optional `-pre-release` and optional `+build`. Numeric parts have no leading zeros.

**Result:** `{ "sorted": [...], "latest": s }`
- `sorted` is the list of the version strings exactly as written in the input, in ascending precedence.
- `latest` is the last item of `sorted`, or `null` when there are no versions.

**Conventions:**
- **Precedence** `cmp(a, b)` (returns -1, 0 or 1):
  1. Compare `MAJOR`, then `MINOR`, then `PATCH`, as numbers. The first unequal one decides.
  2. Build metadata (after `+`) is ignored.
  3. If neither has a pre-release, the result is 0 (equal).
  4. A version with no pre-release is higher than one with a pre-release (`1.0.0` > `1.0.0-rc.1`).
  5. Otherwise split both pre-releases on `.`. Compare identifiers pair by pair from the left:
     - if both identifiers are digits only: compare as numbers;
     - if only one is digits only: the numeric one is lower;
     - otherwise compare as ASCII strings.
  6. If all compared pairs are equal: the pre-release with fewer identifiers is lower. If the counts are equal, the result is 0.
- **Sort:** insertion sort. For `i` from `1` to `n-1`: `key = a[i]`; `j = i - 1`; while `j >= 0` and `cmp(a[j], key) > 0`: `a[j+1] = a[j]`, `j--`. Then `a[j+1] = key`. This is stable: equal versions keep their input order.

**Worked example:** `versions = "2.0.0+build.5 1.9.9 2.0.0"`.
- `cmp(2.0.0+build.5, 1.9.9) > 0`, so the list becomes `[1.9.9, 2.0.0+build.5]` after the first pass. `cmp(2.0.0+build.5, 2.0.0) = 0`, so `2.0.0` stays last.
- Result: `{"sorted": ["1.9.9", "2.0.0+build.5", "2.0.0"], "latest": "2.0.0"}`.

---

## dependency-resolution

Algorithm: topological sort by Kahn's method, always taking the smallest ready name.

**Input:**
- `edges`: list of `[u, v, w]` with names `u` and `v` (letters, digits or `_`). Each arrow `u -> v` means "install `u` before `v`". The weight `w` is ignored. At most 30 edges.

**Result:** `{ "order": [...] or null, "stuck": [...] }`
- `order` is the install order, or `null` when a cycle blocks some names.
- `stuck` is the sorted list of names that could not be installed (empty when there is no cycle).

**Conventions:**
- **Names** are the distinct names that appear in the edges, sorted in ASCII order. A name with no arrows is not in the graph.
- **Duplicates:** an arrow `u -> v` that appears more than once counts once. A self-loop `X -> X` is a real arrow.
- `indegree[v]` = number of distinct arrows into `v`.
- `ready` = names with indegree 0, in ASCII order.
- While `ready` is not empty: take the smallest name `u` from `ready` (remove it). Append `u` to `order`. For each arrow `u -> v` in ascending order of `v`: `indegree[v] -= 1`; if it becomes 0, add `v` to `ready`.
- When the loop ends: `stuck` = names not in `order`, sorted. If `stuck` is not empty, `order` is `null`.

**Worked example:** `edges = A->C, B->C, C->D, B->D, E->D`.
- Start: ready = `[A, B, E]`. Take `A`; `C` falls to 1. Take `B`; `C` falls to 0 (ready), `D` falls to 2. Take `C`; `D` falls to 1. Take `E`; `D` falls to 0. Take `D`.
- Result: `{"order": ["A","B","C","E","D"], "stuck": []}`.

---

## round-robin-lb

Algorithm: three load-balancing methods in one procedure: round robin, smooth weighted round robin and least connections.

**Input:**
- `method`: choice: `rr` (round robin), `wrr` (smooth weighted round robin), `least` (least connections).
- `servers`: text. Server names separated by spaces. At least one name when `requests > 0`; otherwise the run throws.
- `weights`: list of whole numbers, 1 to 5, one per server in the same order. Its length must equal the number of names, otherwise the run throws. With no names, `weights` must be empty too; then `requests` must be 0 (any larger value throws), and the result is `{"assigned": [], "counts": []}`.
- `requests`: whole number, 0 to 20.
- `hold`: whole number, 1 to 6. Used by `least` only. A connection opened at request `k` closes at the start of request `k + hold`.

**Result:** `{ "assigned": [name, ...], "counts": [c0, c1, ...] }`
- `assigned` has one name per request, in order. `counts` has one number per server, in the order of `servers`.

**Conventions:**
- Let `n` be the number of servers and `total` the sum of `weights`.
- **rr:** request `k` goes to server `k mod n`.
- **wrr (smooth):** keep `cur[s] = 0` for every server at the start. For each request: `cur[s] += weights[s]` for every `s`; the chosen server is the one with the largest `cur` (ties go to the first in the list, found with a strict `>`); then `cur[chosen] -= total`.
- **least:** keep `open[s] = 0` and a list of pending closings. At request `k`, first close every connection whose closing step is `k`: `open[s] -= 1`. Then choose the server with the fewest open connections (ties go to the first in the list, strict `<`). Then `open[chosen] += 1` and schedule a closing at `k + hold`.
- `counts[chosen] += 1` for every request.

**Worked example (wrr):** `servers = "A B C"`, `weights = [5, 1, 1]`, `requests = 7`, `total = 7`.
- Request 0: totals `5,1,1`, choose A, A becomes -2. Totals `-2,1,1`.
- Request 1: `3,2,2`, choose A, becomes -4. Request 2: `1,3,3`, tie B and C, choose B, becomes -4. Request 3: `6,-3,4`, choose A, becomes -1. Request 4: `4,-2,5`, choose C, becomes -2. Request 5: `9,-1,-1`, choose A, becomes 2. Request 6: `7,0,0`, choose A, becomes 0.
- Result: `{"assigned": ["A","A","B","A","C","A","A"], "counts": [5, 1, 1]}`.

---

## cache-aside

Algorithm: cache-aside reads with time-to-live (TTL) expiry, and writes that delete the cached copy.

**Input:**
- `ops`: text, at most 120 characters. Operations separated by commas. Each is one of: `r key` (read), `w key value` (write, value a whole number from 0 up), `t n` (advance the clock by whole number `n` from 0 up). Empty text means no operations. Any other form makes the run throw.
- `ttl`: whole number, 1 to 20.

**Result:** `{ "reads": [...], "trace": [...], "hits": h, "misses": m }`
- `reads` has one value per `r` operation, in order: the value, or `null` when the database has no such key.
- `trace` has `"hit"` or `"miss"` per read, in order.

**Conventions:**
- State: `now` starts at 0. `db` starts empty. `cache` starts empty. Each cache entry stores `value` and `expires`.
- `r k`: if the cache has `k` and `now < expires`, it is a **hit**: return the cached value. Otherwise it is a **miss**: `v = db[k]` (or `null` if absent). If `v` is not `null`, store `cache[k] = (v, now + ttl)`, overwriting any old entry. Return `v`. A `null` is never cached.
- `w k v`: `db[k] = v`, then delete `cache[k]` if present.
- `t n`: `now = now + n`.
- An entry is valid only while `now < expires`. At `now == expires` it has expired.

**Worked example:** `ops = "w a 1, r a, r a, t 5, r a, w a 2, r a"`, `ttl = 10`.
- Write a=1. Read a at time 0: miss, store `a` until 10, read 1. Read a: hit (1). Time moves to 5. Read a: hit (5 < 10). Write a=2 deletes the cache entry. Read a: miss, store until 15, read 2.
- Result: `{"reads": [1, 1, 1, 2], "trace": ["miss","hit","hit","miss"], "hits": 2, "misses": 2}`.

---

## retry-backoff

Algorithm: exponential back-off with "equal jitter", drawn from a seeded generator.

**Input:**
- `seed`: whole number, 1 to 99999.
- `attempts`: whole number, 0 to 6. The number of retries.
- `base`: whole number, 1 to 100.
- `cap`: whole number, 1 to 500.

**Result:** `{ "waits": [w0, ...], "total": T }`
- `waits` has `attempts` whole numbers, in retry order. `total` is their sum.

**Conventions:**
- **Random draws** come from `H.rng(seed)`, the engine's generator. Its formula, with state `s` an unsigned 32-bit integer starting at `seed` (where `s = 1` if `seed` is 0), is, for each draw:
  1. `s = (s XOR (s << 13)) mod 2^32`
  2. `s = s XOR (s >> 17)`
  3. `s = (s XOR (s << 5)) mod 2^32`
  4. draw `u = s / 2^32`, in `[0, 1)`.

  This is xorshift32 with shifts 13, 17 and 5. Each retry uses exactly one draw, in order.
- For retry `k` from `0` to `attempts - 1`:
  - `delay = min(cap, base * 2^k)` (an integer);
  - `u` = the next draw;
  - `wait = floor(delay * (0.5 + 0.5 * u))`. This is a whole number between `delay / 2` and `delay`;
  - `total = total + wait`.

**Worked example:** `seed = 1`, `attempts = 2`, `base = 100`, `cap = 1000`.
- The draws from seed 1 are `u0 = 0.0000629...` (state `270369`) and `u1 = 0.0157...` (state `67634689`).
- Retry 0: delay 100, wait = floor(100 × (0.5 + 0.5 × 0.0000629)) = floor(50.003) = 50.
- Retry 1: delay 200, wait = floor(200 × (0.5 + 0.5 × 0.0157)) = floor(101.57) = 101.
- Result: `{"waits": [50, 101], "total": 151}`.

---

## kmeans

Algorithm: k-means with fixed starting centres and a fixed number of rounds.

**Input:**
- `pts`: list of numbers, even length, at most 16 numbers (8 points), each from -20 to 20. Points are `x y` pairs in order.
- `k`: whole number, 1 to 4.
- `iters`: whole number, 1 to 6. The number of rounds.

**Result:** `{ "centres": [[x, y], ...], "labels": [...] }`, or `null` when `k` is larger than the number of points.
- `centres` has `k` pairs, each value rounded with `round4`.
- `labels[i]` is the index (0 to `k-1`) of the centre of point `i`.

**Conventions:**
- Squared distance: `d2(p, c) = dx*dx + dy*dy` with `dx = p.x - c.x`, `dy = p.y - c.y`.
- Starting centres: the first `k` points, in input order. Centres keep full precision during the run.
- Each round: for each point in order, its label is the nearest centre (ties go to the lower index, found with a strict `<`). Then each centre moves to the mean of its points, computed as `sum_x / count` and `sum_y / count`, summing in input order. A centre with no points stays where it was.
- After the last round: one more assignment of every point to its nearest centre, with the final centres. These are the labels.

**Worked example:** `pts = [0,0, 0,1, 10,10, 10,11]`, `k = 2`, `iters = 2`.
- Start centres `(0,0)` and `(0,1)`. Round 1: labels `0,1,1,1`. Centres `(0,0)` and `(20/3, 22/3)`.
- Round 2: labels `0,0,1,1`. Centres `(0, 0.5)` and `(10, 10.5)`.
- Final labels `0,0,1,1`.
- Result: `{"centres": [[0, 0.5], [10, 10.5]], "labels": [0, 0, 1, 1]}`.

---

## linear-regression-gd

Algorithm: gradient descent for `y = w × x + b` on the mean squared error.

**Input:**
- `xs`: list of numbers, at most 12, each from -10 to 10.
- `ys`: list of numbers, same length as `xs`, at most 12, each from -10 to 10.
- `rate`: whole number, 1 to 100. The learning rate is `lr = rate / 100`.
- `iters`: whole number, 1 to 50.

**Result:** `{ "w": w, "b": b, "mse": m }`, with each value rounded by `round4`, or the single value `null` for the whole result when there are no points (`xs` empty). No field is returned separately: the answer is either the full object or `null`.

**Conventions:**
- Start with `w = 0`, `b = 0`. Let `n = len(xs)`.
- Each round, for each point `i` in order: `e = (w * xs[i] + b) - ys[i]`; accumulate `gw += e * xs[i]` and `gb += e`. Then `dw = (2 / n) * gw` and `db = (2 / n) * gb`, both from the values at the start of the round.
- Update: `w = w - lr * dw` and `b = b - lr * db`, both using the old `dw` and `db`.
- `mse(w, b)`: sum `e*e` for every point in order with `e = (w * xs[i] + b) - ys[i]`, then divide by `n`.
- The result is `mse` at the final `w` and `b`.

**Worked example:** `xs = [0,1,2]`, `ys = [0,2,4]`, `rate = 10` (lr = 0.1), `iters = 1`.
- Start `w = b = 0`: errors `0, -2, -4`. `dw = (2/3)(-10) = -20/3`, `db = (2/3)(-6) = -4`.
- New `w = 2/3`, `b = 0.4`. Error sum of squares is `0.16 + 196/225 + 1156/225`, divided by 3 gives `2.0562963`.
- Result: `{"w": 0.6667, "b": 0.4, "mse": 2.0563}`.

---

## knn

Algorithm: k-nearest neighbours classification by majority vote.

**Input:**
- `pts`: list of numbers, even length, at most 16 numbers, each from -10 to 10. `x y` pairs.
- `labs`: text, at most 30 characters. One label per point, separated by spaces. The number of labels must equal the number of points, otherwise the run throws.
- `query`: list of exactly 2 numbers, each from -10 to 10.
- `k`: whole number, 1 to 5.

**Result:** `{ "label": L, "neighbours": [i, ...] }`
- `neighbours` are the indices of the `min(k, n)` nearest points, nearest first.
- `label` is the winning label, or `null` when there are no training points.

**Conventions:**
- Squared distance: `d[i] = dx*dx + dy*dy` with `dx = pts_x[i] - query_x`, `dy = pts_y[i] - query_y`.
- Order: the indices sorted by `d` ascending; ties go to the lower index.
- Neighbours: the first `min(k, n)` indices of that order.
- Vote: count each label among the neighbours (final counts). The winner is the label with the largest count. A tie goes to the label that appears first in the neighbour order: scan the neighbours in order, and replace the current winner only when a label's final count is strictly larger than the winner's.

**Worked example:** `pts = [0,0, 1,0, 5,5, 6,5]`, `labs = "A A B B"`, `query = [0.5, 0]`, `k = 3`.
- Distances: `0.25, 0.25, 45.25, 55.25`. Order `0, 1, 2, 3`. Neighbours `0, 1, 2` with labels `A, A, B`. Winner A.
- Result: `{"label": "A", "neighbours": [0, 1, 2]}`.

---

## perceptron

Algorithm: the perceptron learning rule on a fixed number of epochs.

**Input:**
- `pts`: list of whole numbers, even length, at most 16 numbers, each from -5 to 5. `x y` pairs.
- `ys`: list of whole numbers, 0 or 1, at most 8. One label per point, same count as the points.
- `epochs`: whole number, 1 to 20.

**Result:** `{ "w": [w0, w1], "b": b, "updates": u, "converged": c }`
- `updates` is the total number of weight updates. `converged` is `true` when the last epoch run had zero mistakes.

**Conventions:**
- Target `t = +1` when the label is 1, `t = -1` when it is 0.
- Start `w = [0, 0]`, `b = 0`.
- Each epoch is one pass over the points in order. For each point: `score = w0*x + w1*y + b`; prediction is `+1` if `score >= 0`, else `-1`. If the prediction differs from `t`: `w0 = w0 + t*x`, `w1 = w1 + t*y`, `b = b + t`, and count an update and a mistake. A correct point changes nothing.
- After an epoch with zero mistakes, stop and set `converged = true`. Stop also after `epochs` epochs. Empty input counts as one clean epoch (converged, zero updates).

**Worked example:** `pts = [1,1, -1,-1]`, `ys = [1,0]`, `epochs = 5`.
- Epoch 1: point (1,1), target +1, score 0, predicted +1: correct. Point (-1,-1), target -1, score 0, predicted +1: wrong, so `w = (1,1)`, `b = -1`.
- Epoch 2: both points correct. Clean epoch, so stop.
- Result: `{"w": [1, 1], "b": -1, "updates": 1, "converged": true}`.

---

## decision-tree-gini

Algorithm: greedy decision tree on two features, split by Gini impurity, with a depth limit.

**Input:**
- `feat`: list of whole numbers, even length, at most 16 numbers, each from 0 to 9. Two features per sample, in order: `x0 x1` pairs.
- `ys`: list of whole numbers, 0 or 1, at most 8. One label per sample.
- `depth`: whole number, 1 to 3. The maximum number of splits from the root to a leaf.

**Result:** a nested object.
- A leaf is `{"leaf": c}` where `c` is 0 or 1, or `{"leaf": null}` for an empty sample set.
- A split is `{"feature": f, "threshold": t, "left": node, "right": node}`. Samples with `x_f <= t` go left; the rest go right.

**Conventions:**
- A node stops and becomes a leaf when: it has no samples (only possible at the top, gives `null`); all its labels are equal; its remaining depth is 0; or no candidate threshold exists. A leaf predicts the majority label, and a tie predicts 0.
- **Candidates:** for feature `f` = 0, then 1: take the distinct values of that feature among the node's samples, sorted ascending. For each consecutive pair `(a, b)`, the threshold is `t = (a + b) / 2`. The left side is `x_f <= t`, the right side the rest. Both sides are non-empty.
- **Score (exact):** for a group with `z` zeros and `o` ones, let `pq = z*z + o*o` and its size `s = z + o`. For a candidate, `N = pq(left) * |right| + pq(right) * |left|` and `D = |left| * |right|`. The score is `N / D`, which equals `pq(left)/|left| + pq(right)/|right|`.
- **Best split:** the largest score. Gini impurity is smallest when this score is largest, because the weighted Gini equals `1 - score / n`. Compare two candidates exactly by `N1 * D2` against `N2 * D1` (integers), so ties are exact. Scan candidates in the order above; a later candidate replaces the best only when its score is strictly larger. So ties go to the lower feature, then the lower threshold.
- Recurse on left (with depth minus 1), then on right.

**Worked example:** `feat = [1,5, 2,5, 3,1, 4,1]`, `ys = [0,0,1,1]`, `depth = 1`.
- Feature 0 candidates: `t = 1.5` score 8/3; `t = 2.5` score 4; `t = 3.5` score 8/3. Feature 1, `t = 3`: score 4. The first score 4 is feature 0 at `t = 2.5`, and feature 1 does not beat it.
- Both sides are pure, so the leaves are `0` and `1`.
- Result: `{"feature": 0, "threshold": 2.5, "left": {"leaf": 0}, "right": {"leaf": 1}}`.

---

## naive-bayes

Algorithm: multinomial naive Bayes with Laplace (add-one) smoothing and natural logarithms.

**Input:**
- `train`: text, at most 80 characters. Documents separated by `|`. Each document is split into words by whitespace. Empty text means no documents.
- `labs`: text, at most 30 characters. One class label per document, separated by spaces. The number of labels must equal the number of documents, otherwise the run throws.
- `query`: text, at most 40 characters. Words separated by spaces.

**Result:** `{ "label": L, "scores": [[class, score], ...] }`
- `scores` lists every class in ASCII order, with each score rounded by `round4`.
- `label` is the class with the highest score, or `null` when there are no documents.

**Conventions:**
- Vocabulary: all distinct words across all documents. `V` is its size.
- Classes: the distinct labels, in ASCII order.
- For class `c`: `prior = docs(c) / N`, where `N` is the number of documents. `total(c)` is the number of word tokens (counting repeats) in the documents of class `c`. `count(w, c)` is how many times word `w` occurs in those documents.
- Query words are scanned in order. A query word that is not in the vocabulary is skipped. Each other occurrence (repeats count) adds `ln((count(w, c) + 1) / (total(c) + V))`.
- Score: start with `s = ln(prior)`, add the terms in query order (sum in that order), then round: `score = round4(s)`.
- Label: the first class in ASCII order with the highest rounded score (strict `>` when scanning classes in order).
- `ln` is the natural logarithm.

**Worked example:** `train = "buy cheap now|meeting at noon"`, `labs = "S H"`, `query = "cheap now"`.
- Vocabulary `V = 6`. Class H: prior 1/2, `total = 3`, `count(cheap,H) = count(now,H) = 0`. Score `ln(0.5) + 2 ln(1/9) = -5.0876`.
- Class S: prior 1/2, `total = 3`, each query word count 1. Score `ln(0.5) + 2 ln(2/9) = -3.7013`.
- Result: `{"label": "S", "scores": [["H", -5.0876], ["S", -3.7013]]}`.

---

## confusion-matrix

Algorithm: confusion matrix and binary metrics for one positive label.

**Input:**
- `truth`: text, at most 60 characters. True labels separated by spaces.
- `pred`: text, at most 60 characters. Predicted labels in the same order. Must have the same number of words as `truth`, otherwise the run throws.
- `pos`: text, at most 12 characters. The positive label (its first word). If it has no word, no label is positive.

**Result:** `{ "labels": [...], "matrix": [[...], ...], "tp": tp, "fp": fp, "fn": fn, "tn": tn, "precision": p, "recall": r, "f1": f }`
- `labels` is the sorted distinct words of `truth` and `pred`, in ASCII order.
- `matrix[i][j]` is the count of samples whose true label is `labels[i]` and predicted label is `labels[j]`.
- `precision`, `recall` and `f1` are rounded by `round4`, or `null` when the denominator is 0.

**Conventions:**
- For each sample: if true = positive and predicted = positive: TP. If true is not positive and predicted = positive: FP. If true = positive and predicted is not positive: FN. Otherwise TN.
- `precision = tp / (tp + fp)`, `recall = tp / (tp + fn)`, `f1 = (2 * tp) / (2 * tp + fp + fn)`. Each is `null` when its denominator is 0. These are the exact forms; `f1` is not computed as the harmonic mean of rounded values.

**Worked example:** `truth = "spam ham spam spam ham ham"`, `pred = "spam spam ham spam ham spam"`, `pos = "spam"`.
- Pairs: (spam,spam) TP, (ham,spam) FP, (spam,ham) FN, (spam,spam) TP, (ham,ham) TN, (ham,spam) FP. So `tp=2, fp=2, fn=1, tn=1`.
- `precision = 2/4 = 0.5`, `recall = 2/3 → 0.6667`, `f1 = 4/7 → 0.5714`.
- Matrix over `["ham","spam"]`: `[[1, 2], [1, 2]]`.
- Result: `{"labels": ["ham","spam"], "matrix": [[1,2],[1,2]], "tp": 2, "fp": 2, "fn": 1, "tn": 1, "precision": 0.5, "recall": 0.6667, "f1": 0.5714}`.

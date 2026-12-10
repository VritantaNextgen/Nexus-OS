# Algorithm specs: gaps-dsa

The data-structure and algorithm topics that the other groups do not cover. This file is the contract the validator reads to write an independent reference. Each algorithm has its own section below, in the same order as the catalogue.

Shared rules for every section:

- **Numbers in results** are JSON numbers. Whole results use JSON types only: arrays, objects with string keys, strings, booleans and `null`.
- **Rounding** where a section says "rounded to 2 decimal places" means `Math.round(x * 100) / 100` on the exact value, so 2.345 becomes 2.35 and 1.875 becomes 1.88. Round half up, not to even.
- **Indexing** is 0-based unless a section says otherwise (for example Euler's totient, Strassen's blocks and the decision-tree labels).
- **Ranges** written `[lo, hi)` are half-open (hi excluded). Ranges written `[lo, hi]` are inclusive.
- **Names** in edge lists, preference lists and graphs are strings made of letters, digits or `_`. Sorting names alphabetically means ordinary string comparison (`A` before `B`, `B` before `C`).
- **Edge text** `"A-B 4, B-C"` gives edges `[u, v, w]`. The weight is the number after the names, and it defaults to 1. The arrow form is the same: `"A->B 4"`.
- **Operation text** is a comma-separated list. Blank items are ignored. Other items that are not a valid operation do nothing and are skipped, unless the section says otherwise.
- **Random inputs** (`gen`) are always inside the bounds given in the section.

## graph-representation

**Input:**
- `edges`: a list of edges `[u, v, w]`. The weight is ignored by this algorithm. Self-loops and repeated edges are allowed. Random generator: 0 to 6 edges, each with both ends chosen from `A` to `E`.
- `kind`: `undirected` (each edge joins both ends) or `directed` (each edge goes from `u` to `v` only). Random generator: one of the two, with equal chance.

**Result:** an object `{ nodes, adjacency, matrix }`:
- `nodes`: the distinct endpoints in alphabetical order.
- `adjacency`: an object with one key per node. Each value is the list of that node's neighbours (out-neighbours for a directed graph), in insertion order (see conventions).
- `matrix`: an `N × N` array of `0` and `1`, where `N` is the number of nodes, in the same order as `nodes`. Entry `[i][j]` is `1` when there is an edge from `nodes[i]` to `nodes[j]`.

**Conventions:**
- Process the edges in input order. For edge `(u, v)`:
  - If `v` is not already in `adjacency[u]`, append `v`.
  - If the graph is undirected and `u` is not already in `adjacency[v]`, append `u`. A self-loop in an undirected graph is therefore listed once.
  - Set `matrix[u][v] = 1`. If the graph is undirected, also set `matrix[v][u] = 1`.
- A repeated edge changes nothing, and an edge that repeats a listed neighbour is not appended again.
- A directed sink node has an empty list. Every node appears as a key, even with an empty list.
- With no edges, `nodes`, `adjacency` and `matrix` are empty (`[]`, `{}` and `[]`).

**Worked example:** `edges` = `A-B, B-C`, `kind` = `undirected`. Edge A-B: `adjacency[A]` gets B and `adjacency[B]` gets A. Edge B-C: `adjacency[B]` gets C and `adjacency[C]` gets B. Result: `{ "nodes": ["A", "B", "C"], "adjacency": { "A": ["B"], "B": ["A", "C"], "C": ["B"] }, "matrix": [[0, 1, 0], [1, 0, 1], [0, 1, 0]] }`.

## undirected-cycle

**Input:**
- `edges`: a list of edges `[u, v, w]`. The weight is ignored. Duplicate edges are merged into one, and a self-loop is an edge from a node to itself. Random generator: 0 to 7 edges, each with both ends chosen from `A` to `E`.

**Result:** an object `{ hasCycle, visitOrder, closingEdge }`:
- `hasCycle`: `true` when the graph has a cycle.
- `visitOrder`: the nodes in the order depth-first search visits them, up to the point where the search stops.
- `closingEdge`: `[u, v]` for the edge that closed the first cycle found, where `u` is the node being explored and `v` is an already visited node, or `null` when there is no cycle.

**Conventions:**
- Nodes are the distinct endpoints in alphabetical order. Each node's neighbour list has no repeats (a self-loop appears once) and is sorted alphabetically.
- Set `visited` to empty and `visitOrder` to empty. For each node `s` in alphabetical order, if `s` is not visited, run `dfs(s, none)`. Stop the outer loop once a cycle is found.
- `dfs(u, p)`: mark `u` visited and append it to `visitOrder`. For each neighbour `v` of `u`, in alphabetical order:
  - If a cycle has already been found, stop.
  - If `v` equals `p`, skip it (this is the edge the search came along). `p` is `none` for a search's start node, so nothing is skipped there.
  - Otherwise, if `v` is visited, a cycle has been found: `closingEdge = [u, v]`, and stop.
  - Otherwise call `dfs(v, u)`.
- A self-loop at `u` is a cycle: `v = u` is visited and is not `p`, so `closingEdge = [u, u]`.
- The search does not explore after it finds a cycle.
- `visitOrder` gets each node when the search enters it, in entry order. The node `v` of the closing edge is already in the list, so it is not added again.

**Worked example:** `edges` = `A-B, B-C, C-A, C-D`. Sorted neighbours: A: B, C; B: A, C; C: A, B, D; D: C. Search from A visits A, then B (from A), then C (from B). From C, neighbour A is visited and is not the parent B, so the edge C-A closes a cycle. Result: `{ "hasCycle": true, "visitOrder": ["A", "B", "C"], "closingEdge": ["C", "A"] }`.

## queue-ops

**Input:**
- `ops`: text, a comma-separated list of operations. `enq n` adds the integer `n` (it may be negative) to the back of the queue. `deq` removes the front item. Matching is case-sensitive, and one or more spaces separate `enq` from `n`. `n` is an optional minus sign followed by digits (leading zeros are read as usual; a leading `+` is not accepted). Items are trimmed of surrounding spaces. Blank items are ignored. Any other item is skipped and has no effect.
- `cap`: integer from 1 to 8. The number of slots in the ring buffer.
- Random generator: 0 to 8 operations, each `enq` with a digit 0 to 9 or `deq`, and `cap` from 1 to 5.

**Result:** an object `{ removed, rejected, queue }`:
- `removed`: the value returned by each `deq`, in order. A `deq` on an empty queue adds `null` to this list.
- `rejected`: the values of `enq` operations that were refused because the ring was full, in order.
- `queue`: the items still in the queue, front first.

**Conventions:**
- The ring has `cap` slots, all empty at first. Keep `head = 0` and `count = 0`.
- `enq x`: if `count == cap`, refuse `x` (add it to `rejected`). Otherwise write `x` into slot `(head + count) mod cap`, then add 1 to `count`.
- `deq`: if `count == 0`, add `null` to `removed`. Otherwise take `x = slot[head]`, add `x` to `removed`, set `slot[head]` to empty, set `head = (head + 1) mod cap` and subtract 1 from `count`.
- `queue` reads the `count` items starting at `head`, wrapping round past the last slot.

**Worked example:** `ops` = `enq 5, enq 7, deq, enq 2, deq`, `cap` = 3. Enqueue 5 into slot 0, enqueue 7 into slot 1. Dequeue returns 5, head becomes 1. Enqueue 2 goes to slot (1 + 1) mod 3 = 2. Dequeue returns 7, head becomes 2. Result: `{ "removed": [5, 7], "rejected": [], "queue": [2] }`.

## singly-linked-list

**Input:**
- `ops`: text, a comma-separated list. `ins n` inserts the integer `n` at the head. `add n` inserts `n` at the tail. `find n` searches for `n`. `del n` deletes the first node holding `n`, searching from the head. Matching is case-sensitive, and one or more spaces separate the word from `n`. `n` is an optional minus sign followed by digits (leading zeros are read as usual; a leading `+` is not accepted). Items are trimmed of surrounding spaces. Blank items are ignored. Any other item is skipped and has no effect.
- Random generator: 0 to 6 operations, each one of `ins`, `add`, `find` or `del` followed by a digit 0 to 9.

**Result:** an object `{ list, found, deleted, visits }`:
- `list`: the values from head to tail after all operations.
- `found`: one entry for each `find` operation, in order: the 0-based position of the first node holding `n`, counted from the head, or `-1` if no node holds it.
- `deleted`: one entry for each `del` operation, in order: `true` if a node was removed, `false` if no node held the value.
- `visits`: the total number of nodes examined by all operations.

**Conventions:**
- `ins n`: one new node is placed at the head. It examines no nodes, so it adds 0 to `visits`.
- `add n`: walk from the head through every existing node, adding 1 to `visits` for each, then place the new node at the end. An empty list adds 0.
- `find n`: examine nodes from the head in order. Each examined node adds 1 to `visits`, including the node that matches. Stop at the first match. If there is no match, every node is examined.
- `del n`: examine nodes from the head in order, adding 1 to `visits` for each examined node, including the matching node. Remove the first node that matches. If nothing matches, nothing is removed and every node is examined. Only the first match is removed.
- Operations on an empty list follow the same rules: no nodes are examined, `find` gives `-1` and `del` gives `false`.

**Worked example:** `ops` = `ins 4, ins 2, add 7, find 2, del 4, find 4`. After the inserts the list is 2, 4. `add 7` examines 2 nodes (visits 2) and appends 7: list 2, 4, 7. `find 2` examines node 2 and matches at position 0 (visits 3). `del 4` examines node 2 (visits 4) and node 4 (visits 5), which matches: list 2, 7. `find 4` examines 2 (visits 6) and 7 (visits 7), with no match. Result: `{ "list": [2, 7], "found": [0, -1], "deleted": [true], "visits": 7 }`.

## dynamic-array-resize

**Input:**
- `count`: integer from 0 to 24, the number of appends. Random generator: 0 to 20.

**Result:** an object `{ capacity, resizes, costs, total, amortised }`:
- `capacity`: the capacity after all appends.
- `resizes`: the new capacity after each doubling, in order.
- `costs`: the cost of each append, in order.
- `total`: the sum of `costs`.
- `amortised`: `total / count` rounded to 2 decimal places. It is `0` when `count` is 0.

**Conventions:**
- Start with capacity 1 and size 0.
- For each append of a value: if `size == capacity`, the array doubles. The new capacity is `2 × capacity`, the cost of this append is `size + 1` (one copy for each existing item, plus the store), and the new capacity is added to `resizes`. Otherwise the cost is 1.
- The new value is stored at index `size`, and then `size` increases by 1.
- The values appended are the numbers 1, 2, 3, … in order. They do not affect the result.

**Worked example:** `count` = 5. The appends cost 1, 2, 3, 1, 5. Resizes happen when the size is 1, 2 and 4, giving capacities 2, 4 and 8. Result: `{ "capacity": 8, "resizes": [2, 4, 8], "costs": [1, 2, 3, 1, 5], "total": 12, "amortised": 2.4 }`.

## comparison-lower-bound

**Input:**
- `n`: integer from 1 to 8, the number of items to sort. Random generator: 1 to 5.

**Result:** an object `{ orders, bound, worst }`:
- `orders`: `n!`, the number of orders the input could be in. `1` when `n` is 0 or 1.
- `bound`: `log2(n!)` rounded to 2 decimal places.
- `worst`: the smallest whole number `k` with `2^k ≥ orders`. This is the least possible number of comparisons in the worst case.

**Conventions:**
- `n!` is the product `1 × 2 × … × n`.
- `log2` is the base-2 logarithm of the exact value of `n!`, rounded as stated.
- `worst` is found by counting: start with `p = 1` and `k = 0`, and while `p < orders`, double `p` and add 1 to `k`.

**Worked example:** `n` = 3. There are 3! = 6 orders. `log2(6)` ≈ 2.58496, which rounds to 2.58. The smallest `k` with 2^k ≥ 6 is 3. Result: `{ "orders": 6, "bound": 2.58, "worst": 3 }`.

## master-theorem

**Input:**
- `a`: integer from 1 to 8, the number of subproblems.
- `b`: integer from 2 to 8, the factor by which each subproblem shrinks.
- `k`: integer from 0 to 4, the exponent of the work outside the recursion, `f(n) = n^k`.
- Random generator: `a` from 1 to 8, `b` from 2 to 8, `k` from 0 to 4.
- The recurrence is `T(n) = a·T(n/b) + n^k`. Extra logarithmic factors in `f(n)` are not covered, and the input never produces them.

**Result:** an object `{ case, logba, bound }`:
- `case`: the case number, 1, 2 or 3.
- `logba`: `log_b(a)`, computed as `Math.log(a) / Math.log(b)`, rounded to 2 decimal places (a JSON number).
- `bound`: a string using the Greek letter Θ.

**Conventions:**
- Compare the exact integers `p = b^k` and `a`. This decides the case, with no rounding.
- Case 1 when `p < a` (that is, `k < log_b a`): `bound` is `Θ(n^c)`, where `c` is the value of `logba` as it appears in the result, rounded to 2 decimal places. The printed exponent is therefore rounded: for `a` = 3 and `b` = 2, `log_2(3)` = 1.58496... is printed as `Θ(n^1.58)`. For `a` = 8, `b` = 2, `k` = 2 the exponent is exactly 3, printed as `Θ(n^3)`.
- Case 2 when `p = a` (that is, `k = log_b a`): `bound` is `Θ(log n)` when `k` is 0, `Θ(n log n)` when `k` is 1, and `Θ(n^k log n)` for `k` of 2 or more.
- Case 3 when `p > a` (that is, `k > log_b a`): `bound` is `Θ(n^k)`.
- Case 1 cannot occur with `a = 1`, because then `p ≥ 1 = a`.

**Worked example:** `a` = 8, `b` = 2, `k` = 2. Here `p = 2^2 = 4`, which is less than 8, so it is case 1. `log_2(8) = 3`. Result: `{ "case": 1, "logba": 3, "bound": "Θ(n^3)" }`.

## binary-search-answer

**Input:**
- `weights`: a list of 0 to 12 whole numbers, each from 1 to 20, the weights of the parcels in order.
- `days`: integer from 1 to 12, the number of days D.
- Random generator: 0 to 7 weights, each from 1 to 9; `days` from 1 to 4.

**Result:** an object `{ capacity, tried }`:
- `capacity`: the smallest capacity `c` that ships all parcels in at most `days` days.
- `tried`: the probes made by the binary search, in order. Each probe is a pair `[mid, feasible]` where `feasible` is `true` when `mid` works.

**Conventions:**
- A day takes parcels in the given order. Days needed for capacity `c`: start with `day = 1` and `load = 0`. For each weight `w` in order, if `load + w > c`, start a new day (`day` increases by 1 and `load` becomes 0). Then add `w` to `load`. The days needed is the final `day`. The greedy check is not stopped early.
- Search range: `lo = max(weights)` and `hi = sum(weights)`. When there are no weights, both are 0.
- While `lo < hi`: `mid = floor((lo + hi) / 2)`. If the days needed for `mid` is at most `days`, set `hi = mid` and record `[mid, true]`. Otherwise set `lo = mid + 1` and record `[mid, false]`.
- The result `capacity` is the final `lo`. With no weights the loop does not run, so `capacity` is 0 and `tried` is empty.

**Worked example:** `weights` = 3 2 4 1 5 2, `days` = 3. The range is 5 to 17. Probes: mid 11 needs 2 days (true), so hi = 11. Mid 8 needs 3 days (true), so hi = 8. Mid 6 needs 4 days (false), so lo = 7. Mid 7 needs 3 days (true), so hi = 7. Result: `{ "capacity": 7, "tried": [[11, true], [8, true], [6, false], [7, true]] }`.

## timsort-lite

**Input:**
- `arr`: a list of 0 to 12 whole numbers, each from -9 to 20. Duplicates are allowed.
- Random generator: 0 to 12 numbers from -9 to 20.

**Result:** an object `{ sorted, runs, merges }`:
- `sorted`: the numbers in ascending order, with duplicates kept.
- `runs`: the length of each run, in the order the runs were pushed onto the stack (after the minimum-run extension below).
- `merges`: each merge as a pair `[leftLength, rightLength]`, in the order the merges happen.

**Conventions:**
- `MIN_RUN` is 4.
- Start with `start = 0` and an empty stack of runs. While `start < n`:
  - Find the natural run: `end = start + 1`, then while `end < n` and `a[end-1] ≤ a[end]`, add 1 to `end`. Its length is `end - start`. Runs are non-decreasing only; a strictly descending run is not reversed.
  - If the length is less than `MIN_RUN`, let `target = min(start + MIN_RUN, n)`. Insertion-sort `a[start .. target-1]`: for `i` from `start + 1` to `target - 1`, take `key = a[i]`, shift each earlier item that is strictly greater than `key` one place right, and put `key` in the gap. Then the run length is `target - start`.
  - Push the run onto the stack. Then repeat: let `m` be the stack size. If `m ≥ 3` and `X ≤ Y + Z` (X, Y, Z are the runs at positions `m-3`, `m-2`, `m-1`, from the bottom), then if `X < Z` merge X with Y, otherwise merge Y with Z. Else if `m ≥ 2` and `Y ≤ Z`, merge Y with Z. Otherwise stop.
  - Set `start` to `start + length`.
- After the loop, while the stack has more than one run, merge the top two.
- Merge of a left run `L` and the adjacent right run `R`: copy `L` out first. Take the two heads and write the smaller into the array. When they are equal, take the left one. When one side is used up, copy the rest of the left side. The rest of the right side is already in place. The new run has length `|L| + |R|` and starts where `L` started. Record `[|L|, |R|]` in `merges`.

**Worked example:** `arr` = 5 9 1 4 3 8 7 2 6 0. The first run is 5 9, length 2, extended to 4 by insertion sort: 1 4 5 9. The second run is 3 8, extended to 2 3 7 8. Pushing it gives two runs of 4, and `Y ≤ Z` (4 ≤ 4) merges them into one run of 8. The next run is 6 0, extended to 0 6, length 2. The stack is 8, 2. Final merge: `[8, 2]`. Result: `{ "sorted": [0, 1, 2, 3, 4, 5, 6, 7, 8, 9], "runs": [4, 4, 2], "merges": [[4, 4], [8, 2]] }`.

## introsort

**Input:**
- `arr`: a list of 0 to 12 whole numbers, each from -9 to 20. Duplicates are allowed.
- Random generator: 0 to 10 numbers from -5 to 9.

**Result:** an object `{ sorted, pivots, heapsorts }`:
- `sorted`: the numbers in ascending order, with duplicates kept.
- `pivots`: the final index `p` of the pivot of each partition, in the order the partitions happen. Indices are into the whole array.
- `heapsorts`: the number of times the heapsort fallback was called.

**Conventions:**
- `n` is the array length. `floor(log2 n)` is the number of times `2^k ≤ n` for `k` starting at 1 (0 for `n` of 0 or 1). `maxDepth = 2 × floor(log2 n)`.
- `sort(lo, hi, depth)` works on the inclusive range `[lo, hi]`. Start with `sort(0, n-1, maxDepth)` when `n ≥ 1`; with `n = 0` nothing happens.
  1. If `hi - lo + 1 ≤ 3`, insertion-sort `[lo, hi]` (the same insertion rule as timsort-lite, with strict `>`) and return. This includes empty ranges.
  2. If `depth == 0`, add 1 to `heapsorts`, heapsort `[lo, hi]` and return.
  3. Let `mid = lo + floor((hi - lo) / 2)`. Take the three positions `lo`, `mid`, `hi` as candidates with their values. Sort the candidates by value, breaking ties by their order in the list (lo, then mid, then hi). The middle candidate is the pivot. Swap it with `a[hi]`.
  4. Lomuto partition: `p = lo`. For `j` from `lo` to `hi - 1`: if `a[j] < a[hi]` (strict), swap `a[j]` and `a[p]` and add 1 to `p`. Then swap `a[p]` and `a[hi]`. Record `p` in `pivots`.
  5. Call `sort(lo, p-1, depth-1)`, then `sort(p+1, hi, depth-1)`.
- Heapsort on `[lo, hi]`, with `m = hi - lo + 1` items and heap positions `0..m-1` mapped to indices `lo + position`: build a max-heap by sifting down each position from `floor(m/2) - 1` to 0. Then for `end` from `m-1` down to 1: swap heap positions 0 and `end`, then sift down position 0 within a heap of size `end`.
- Sift down `root` in a heap of `size`: loop. Let `child = 2·root + 1`. If `child ≥ size`, stop. If `child + 1 < size` and the value at `child + 1` is greater than the value at `child`, use `child + 1`. If the value at `child` is greater than the value at `root`, swap them and continue from `child`. Otherwise stop.

**Worked example:** `arr` = 4 3 2 1. `n` = 4, `maxDepth` = 4. Range `[0, 3]`: `mid` = 1. Candidates 4 (index 0), 3 (index 1), 1 (index 3). The middle value is 3, at index 1, so swap `a[1]` and `a[3]`: 4 1 2 3. Partition around 3: `p` ends at 2, giving 1 2 3 4. Ranges `[0, 1]` and `[3, 3]` are insertion-sorted. Result: `{ "sorted": [1, 2, 3, 4], "pivots": [2], "heapsorts": 0 }`.

## inversion-count

**Input:**
- `arr`: a list of 0 to 12 whole numbers, each from 0 to 9. Duplicates are allowed.
- Random generator: 0 to 10 numbers from 0 to 9.

**Result:** an object `{ inversions, byMerge, sorted }`:
- `inversions`: the number of pairs of positions `i < j` with `arr[i] > arr[j]` (strictly greater, so equal items are not inversions).
- `byMerge`: for each merge, the number of inversions counted in that merge, in the order the merges finish.
- `sorted`: the numbers in ascending order.

**Conventions:**
- `count(lo, hi)` works on the half-open range `[lo, hi)`. Start with `count(0, n)`.
  1. If `hi - lo < 2`, return 0 and record nothing.
  2. Let `mid = lo + floor((hi - lo) / 2)`. Compute `count(lo, mid)` and then `count(mid, hi)`, adding both.
  3. Merge the two sorted halves `[lo, mid)` and `[mid, hi)` with a copy of each half. Let `cnt = 0`. Take the heads `L[i]` and `R[j]`. If `L[i] ≤ R[j]`, write `L[i]` and advance `i`. Otherwise write `R[j]`, add `(|L| - i)` to `cnt` (the left items still waiting are all bigger than `R[j]`, so each is an inversion), and advance `j`. When one side runs out, copy the rest of the other side.
  4. Record `cnt` in `byMerge`, and return the sum of this merge's count and the two halves' counts.
- The merge count `cnt` uses the index `i` before it is advanced, so `|L| - i` is the number of left items not yet written.
- `inversions` equals the sum of all values in `byMerge`.

**Worked example:** `arr` = 2 4 1 3 5, with `n` = 5 and `mid` = 2 at the top level. The merges finish in this order: `[2]` with `[4]` gives 0; `[3]` with `[5]` gives 0; `[1]` with `[3, 5]` gives 0; then `[2, 4]` with `[1, 3, 5]` gives 3. In the last merge, 1 is taken first and jumps the 2 and the 4 (2 inversions), then 3 is taken and jumps the 4 (1 inversion), so the merge count is 3. Result: `{ "inversions": 3, "byMerge": [0, 0, 0, 3], "sorted": [1, 2, 3, 4, 5] }`.

## largest-rectangle

**Input:**
- `heights`: a list of 0 to 12 whole numbers, each from 0 to 9, the heights of the bars from left to right.
- Random generator: 0 to 9 heights, each from 0 to 6.

**Result:** an object `{ area, left, right, popped }`:
- `area`: the largest rectangle area. `0` when no bar has positive height.
- `left`, `right`: the inclusive indices of the bars that span the first rectangle that reached `area`. Both are `null` when `area` is 0.
- `popped`: one entry `[height, left, right]` for each pop, in order.

**Conventions:**
- Keep a stack of bar indices, initially empty, and `best = 0`.
- For `i` from 0 to `n`, where the bar at index `n` is a sentinel of height 0: let `cur = h[i]` (or 0 for the sentinel). While the stack is not empty and `h[top] > cur` (strict):
  - Pop `t` from the stack. Its height is `h[t]`. Its left edge is `left = (the new top) + 1`, or `0` if the stack is now empty. Its right edge is `i - 1`. Its width is `i - left`.
  - Its area is `h[t] × (i - left)`. Add `[h[t], left, i - 1]` to `popped`. If this area is strictly greater than `best`, set `best` to it and remember `left` and `i - 1`.
- After the pops, if `i < n`, push `i`.
- Equal heights are not popped, so they stay on the stack. A tie between two rectangles of the same area goes to the one popped first: the first rectangle in pop order with the largest area is kept, and `left` and `right` belong to it.

**Worked example:** `heights` = 2 1 5 6 2 3. The rectangle of height 5 and 6 (bars 2 and 3) has area 2 × 5 = 10, the largest. Result: `{ "area": 10, "left": 2, "right": 3, "popped": [[2, 0, 0], [6, 3, 3], [5, 2, 3], [3, 5, 5], [2, 2, 5], [1, 0, 5]] }`.

## doubly-circular-list

**Input:**
- `kind`: `doubly` (each node has next and prev pointers, and the ends are `null`) or `circular` (the same, but the last node's next points to the head and the head's prev points to the last node).
- `ops`: text, a comma-separated list. `add n` appends `n` at the tail. `push n` puts `n` at the head. `del n` deletes the first node holding `n`, searching from the head. Matching is case-sensitive, and one or more spaces separate the word from `n`. `n` is an optional minus sign followed by digits (leading zeros are read as usual; a leading `+` is not accepted). Items are trimmed of surrounding spaces. Blank items are ignored. Any other item is skipped.
- Random generator: `kind` is `doubly` or `circular`, and 0 to 6 operations, each `add`, `push` or `del` followed by a digit 0 to 9.

**Result:** an object `{ forward, backward, deleted, visits }`:
- `forward`: the values from head to tail after all operations.
- `backward`: the same values in reverse order (from tail to head).
- `deleted`: one entry per `del` operation, in order: `true` if a node was removed, `false` if none held the value.
- `visits`: the total number of nodes examined by the `del` operations. Each examined node counts 1, including the node that matches.

**Conventions:**
- `add` and `push` do not examine any node (the head and tail are known). They add 0 to `visits`.
- `del n` examines nodes from the head in order, stops at the first match, and removes it. The removal links the neighbours to each other. If nothing matches, every node is examined and nothing is removed.
- `circular` and `doubly` give the same values: the circular link only changes what a pointer points to, not the order of the values read from head to tail. Forward reading from the head takes exactly as many steps as there are nodes.
- An empty list has `forward` and `backward` both empty.

**Worked example:** `kind` = doubly, `ops` = `add 2, add 4, push 1, del 4`. After the adds and the push the list is 1, 2, 4. `del 4` examines 1, then 2, then 4 (3 visits) and removes 4. Result: `{ "forward": [1, 2], "backward": [2, 1], "deleted": [true], "visits": 3 }`.

## manacher

**Input:**
- `text`: a string of up to 12 characters. It may be empty.
- Random generator: 0 to 9 characters, each one of `a`, `b` or `c`.

**Result:** an object `{ start, length, palindrome }`:
- `start`: the 0-based index in `text` where the longest palindrome starts.
- `length`: the length of that palindrome.
- `palindrome`: the substring `text.slice(start, start + length)`.
- When two palindromes have the same longest length, the one with the smaller `start` is returned. For empty text the result is `start` 0, `length` 0, `palindrome` `""`.

**Conventions:**
- Build `T` as `#`, then for each character `c` of `text`: `c` followed by `#`. `T` has `2n + 1` symbols and its odd-numbered entries (1, 3, 5 and so on) are the characters of `text`.
- Radius `p[i]` for each centre `i` in `T`: the number of symbols on each side of `i` that match, so `T[i-p..i+p]` is a palindrome.
- Keep the centre `C` and the right edge `R` of the rightmost palindrome seen so far, with `C = 0` and `R = 0` at the start.
- For each `i` from 0 to `|T| - 1`:
  1. If `i ≤ R`, set `p[i] = min(R - i, p[2C - i])`. Otherwise `p[i] = 0`.
  2. While `i - p[i] - 1 ≥ 0`, `i + p[i] + 1 < |T|` and `T[i - p[i] - 1] == T[i + p[i] + 1]`, add 1 to `p[i]`.
  3. If `i + p[i] > R`, set `C = i` and `R = i + p[i]`.
  4. If `p[i]` is strictly greater than the best radius so far, record `i` as the best centre. Start with best radius 0 and best centre 0.
- The result `length` is the best radius, and `start` is `(bestCentre - bestRadius) / 2`. The radius counts letters, not separators, so it equals the palindrome length.
- The text may contain any characters, including `#`. Each comparison pairs symbols with the same parity in `T`, so a separator is never compared with a text character, and a `#` in the text cannot be confused with a separator.

**Worked example:** `text` = `babad`. The centre of `bab` in `T` is index 3, with radius 3, so `start = (3 - 3) / 2 = 0`. The centre of `aba` (index 5) also has radius 3, but it is later, so `bab` is kept. Result: `{ "start": 0, "length": 3, "palindrome": "bab" }`.

## multi-source-bfs

**Input:**
- `grid`: text with rows separated by `/`. Each character is `#` (wall), `.` (open cell) or `S` (source). The empty string is a grid with no cells.
- Random generator: 1 to 5 columns and 1 to 4 rows, each cell one of `.`, `.`, `#` or `S`, joined with `/`.

**Result:** `null` when the rows do not all have the same length, when a row is empty, or when a character is not `#`, `.` or `S`. Otherwise an object `{ dist, order }`:
- `dist`: an array of rows (top row first). Each entry is the distance from that cell to its nearest source. A wall is `null`. An open cell that no source can reach is `-1`.
- `order`: the cell indices, `row × width + column`, in the order they were first put into the queue.
- For the empty grid the result is `{ "dist": [], "order": [] }`.

**Conventions:**
- All source cells are queued at distance 0 in reading order (top row first, left to right within a row). They are the first entries of `order`.
- Repeat until the queue is empty: take the front cell `u`. Its neighbours are tried in the order up, down, left, right. A neighbour that is inside the grid, is not a wall, and has distance `-1` (sources have distance 0 already) gets distance `dist[u] + 1`, and is appended to both `order` and the queue.
- A cell takes the distance of the first search that reaches it, which is always from a nearest source.

**Worked example:** `grid` = `S..#/.#../...S`. The sources are cell 0 (top-left) and cell 11 (bottom-right). The search reaches cells in the order 0, 11, 4, 1, 7, 10, 8, 2, 6, 9. Result: `{ "dist": [[0, 1, 2, null], [1, null, 2, 1], [2, 2, 1, 0]], "order": [0, 11, 4, 1, 7, 10, 8, 2, 6, 9] }`.

## dag-shortest-path

**Input:**
- `edges`: a list of directed edges `[u, v, w]`, each meaning an edge from `u` to `v` with integer weight `w`. The edge text `A-B 4` means A to B with weight 4, and an omitted weight is 1. Weights may be negative. Self-loops and repeated edges are allowed.
- `start`: a node name, text of up to 8 characters.
- Random generator: for every pair `i < j` of the letters A to E, an edge from the earlier to the later letter with probability one half, weight an integer from -2 to 6. `start` is `A`. The graph is always acyclic.

**Result:** `null` when `start` is not a node of the graph (a node is any endpoint of an edge), or when the graph has a cycle. Otherwise an object `{ order, dist }`:
- `order`: a topological order of all nodes.
- `dist`: an object with one key per node. The value is the shortest distance from `start` as a number, or `null` when the node cannot be reached from `start`.

**Conventions:**
- Nodes are the distinct endpoints in alphabetical order. `indeg[v]` counts every edge that points into `v`, repeats included.
- Kahn's method: the ready list starts with every node of in-degree 0. Repeat while the ready list is not empty: take the alphabetically smallest ready node `u`, append it to `order`, and for each out-edge `u → v` (in alphabetical order of `v`) subtract 1 from `indeg[v]`, adding `v` to the ready list when it reaches 0.
- If `order` has fewer entries than there are nodes, the graph has a cycle and the result is `null`.
- Distances: `dist[start] = 0` and every other node starts at `null` (unreached). Then go through `order`. Skip `u` when `dist[u]` is `null`. For each out-edge `u → v` of weight `w` (in alphabetical order of `v`): if `dist[v]` is `null` or `dist[u] + w` is strictly less than `dist[v]`, set `dist[v] = dist[u] + w`.
- Because the order is fixed first, negative weights are allowed.

**Worked example:** `edges` = `A-B 1, A-C 4, B-C 2, B-D 6, C-D 1`, `start` = `A`. In-degrees: B 1, C 2, D 2, A 0. Kahn: take A; then B becomes ready and is taken; then C (its in-degree drops to 0) and then D. Order A, B, C, D. Relaxing: from A, B = 1 and C = 4. From B (1), C = 3 (since 1 + 2 < 4) and D = 7. From C (3), D = 4 (since 3 + 1 < 7). Result: `{ "order": ["A", "B", "C", "D"], "dist": { "A": 0, "B": 1, "C": 3, "D": 4 } }`.

## stable-matching

**Input:**
- `proposers`: text, a comma-separated list of `name: choice choice …`. Each proposer lists every receiver, most preferred first.
- `receivers`: text in the same form, each receiver listing every proposer, most preferred first.
- The sides are separate: the same name may appear on both sides. Random generator: 1 to 4 proposers named from `A` upward and 1 to 4 receivers named from `W` upward, with random shuffled lists.

**Result:** `null` when the two sides have different numbers of names, when a name repeats within one side, or when a list is not exactly the set of names on the other side, or when a blank item (for example a trailing comma) or an item with no colon appears. Otherwise an object `{ match, proposals }`:
- `match`: an object with one key per proposer (in alphabetical order), giving the receiver that proposer ends with.
- `proposals`: each proposal as a pair `[proposer, receiver]`, in the order the proposals were made.
- Two empty texts give `{ "match": {}, "proposals": [] }`.

**Conventions:**
- The queue of free proposers starts with the proposers in the order they were listed.
- Repeat while the queue is not empty: take the front proposer `p`, and let `r` be the next receiver on `p`'s list that `p` has not yet asked (advance `p`'s pointer). Record `[p, r]` in `proposals`.
  - If `r` holds nobody, `r` now holds `p`.
  - Otherwise, if `r` ranks `p` strictly higher than its current holder `q`, `r` holds `p` and `q` is added to the back of the queue.
  - Otherwise `p` is added to the back of the queue, and `r` keeps its holder.
- Ranks are the positions in each receiver's list, with 0 as the most preferred.
- The result is proposer-optimal: each proposer gets the best receiver it can get in any stable matching.

**Worked example:** `proposers` = `A: X Y, B: X Y`, `receivers` = `X: B A, Y: A B`. The queue is A, B. A proposes to X, which holds A. B proposes to X, which prefers B to A, so A goes to the back of the queue and X holds B. A proposes to Y, which holds A. Result: `{ "match": { "A": "Y", "B": "X" }, "proposals": [["A", "X"], ["B", "X"], ["A", "Y"]] }`.

## jump-game

**Input:**
- `jumps`: a list of 0 to 12 whole numbers, each from 0 to 9. `jumps[i]` is the most steps you may move forward from index `i`.
- Random generator: 0 to 10 numbers from 0 to 4.

**Result:** an object `{ reachable, reach }`:
- `reachable`: `true` when the last index `n - 1` can be reached from index 0. For an empty list it is `false`.
- `reach`: the value of `reach` after each index that was processed, in order (see below).

**Conventions:**
- Set `reach = 0`. For `i` from 0 to `n - 1`:
  1. If `i > reach`, stop the loop. Nothing is recorded for this index.
  2. Set `reach = max(reach, i + jumps[i])`, and add `reach` to the `reach` list.
  3. If `reach ≥ n - 1`, stop the loop.
- After the loop, `reachable` is `n > 0` and `reach ≥ n - 1`.
- A list of one item is reachable: the loop records its jump and stops.

**Worked example:** `jumps` = 2 3 1 1 4. From index 0, reach becomes 2. From index 1, reach becomes max(2, 1 + 3) = 4, which is at least 4 (the last index), so the loop stops. Result: `{ "reachable": true, "reach": [2, 4] }`. For `jumps` = 3 2 1 0 4, the reach stays at 3 after index 3, and index 4 is past it, so `reachable` is `false` and `reach` is `[3, 3, 3, 3]`.

## optimal-bst

**Input:**
- `freq`: a list of 0 to 8 whole numbers, each from 1 to 20. The keys are `k1, k2, …` in their given (sorted) order, and `freq[i]` is how often key `i + 1` is searched.
- Random generator: 0 to 5 numbers from 1 to 9.

**Result:** an object `{ cost, root, rootTable }`:
- `cost`: the least total search cost, `cost(1, n)`, or `0` when there are no keys.
- `root`: the 1-based index of the root key of the best tree, or `null` when there are no keys.
- `rootTable`: an `n × n` array. Entry `[i-1][j-1]` is the 1-based index of the chosen root for the block of keys `i..j` when `i ≤ j`, and `null` otherwise.

**Conventions:**
- The search cost of a tree is the sum of `freq × depth` over all keys, where the root has depth 1.
- Let `W(i, j)` be the sum of `freq` over `i..j`. Set `cost(i, i-1) = 0` for every empty block.
- For block length `l` from 1 to `n`, and for each start `i` from 1 to `n - l + 1`, let `j = i + l - 1`. For each root `r` from `i` to `j`, in increasing order, the candidate is `cost(i, r-1) + cost(r+1, j) + W(i, j)`. Set `cost(i, j)` to the smallest candidate, and `root(i, j)` to the first root `r` that gives it. (Strictly smaller candidates replace the current best, so ties keep the smallest `r`.)
- The total cost is `cost(1, n)`, and `root` is `root(1, n)`.

**Worked example:** `freq` = 4 2 6. Single keys cost 4, 2 and 6. Block 1..2 has `W` = 6: root 1 gives 0 + 2 + 6 = 8, root 2 gives 4 + 0 + 6 = 10, so cost 8 with root 1. Block 2..3 has `W` = 8: root 3 gives 2 + 0 + 8 = 10, root 2 gives 14, so cost 10 with root 3. Block 1..3 has `W` = 12: root 3 gives 8 + 0 + 12 = 20, which is the least. Result: `{ "cost": 20, "root": 3, "rootTable": [[1, 1, 3], [null, 2, 3], [null, null, 3]] }`.

## gray-code

**Input:**
- `n`: integer from 1 to 4, the number of bits.
- Random generator: integer from 1 to 3.

**Result:** an object `{ words, flips }`:
- `words`: the `2^n` codes as strings of `0` and `1` with `n` characters each, most significant bit first. The first code is all zeros.
- `flips`: a list of `2^n - 1` numbers. `flips[k]` is the bit position that changes between `words[k]` and `words[k + 1]`, counted from the right (0 is the rightmost bit).

**Conventions:**
- The reflected Gray code is built as follows. `G(1)` is `["0", "1"]`. For `k` from 2 to `n`: `G(k)` is the list `"0" + w` for each `w` in `G(k-1)` in order, followed by `"1" + w` for each `w` in `G(k-1)` in reverse order.
- `flips[k]` is computed from the two codes by finding the first character position where they differ, and counting from the right.

**Worked example:** `n` = 2. `G(1)` = `0`, `1`. The prefixed half is `00`, `01`. The reversed half with a leading 1 is `11`, `10`. Result: `{ "words": ["00", "01", "11", "10"], "flips": [0, 1, 0] }`.

## euler-totient

**Input:**
- `n`: integer from 1 to 30.
- Random generator: integer from 1 to 12.

**Result:** an object `{ phi, updates }`:
- `phi`: a list of `n` numbers. Entry `k - 1` is `φ(k)`, Euler's totient, the count of integers from 1 to `k` that share no factor with `k`.
- `updates`: the number of times the sieve changed a value (each update below counts once).

**Conventions:**
- Set `phi[k] = k` for `k` from 1 to `n`. Index 0 is not used.
- For `k` from 2 to `n`: if `phi[k] == k`, treat `k` as prime. Then for each multiple `m` of `k` from `k` up to `n`, in steps of `k`: set `phi[m] = phi[m] - phi[m] / k` using exact integer division (the value is always divisible by `k` at that moment), and add 1 to `updates`.
- If `phi[k]` is not equal to `k`, `k` is composite and is skipped.

**Worked example:** `n` = 6, starting from φ = 1, 2, 3, 4, 5, 6. Prime 2 updates 2, 4 and 6 (3 updates): φ(2) becomes 1, φ(4) becomes 2 and φ(6) becomes 3. Prime 3 updates 3 and 6 (2 updates): φ(3) becomes 2 and φ(6) becomes 2. Prime 5 updates 5 (1 update): φ(5) becomes 4. Result: `{ "phi": [1, 1, 2, 2, 4, 2], "updates": 6 }`.

## max-subarray-dc

**Input:**
- `arr`: a list of 0 to 12 whole numbers, each from -9 to 9.
- Random generator: 0 to 8 numbers from -5 to 5.

**Result:** `null` for an empty list. Otherwise an object `{ sum, from, to, crosses }`:
- `sum`: the largest sum of a contiguous block (a subarray, which is non-empty).
- `from`: the index where the best block starts (inclusive).
- `to`: the index just after the block ends (exclusive), so the block is `arr[from .. to-1]`.
- `crosses`: the crossing sums computed, in the order they were computed.

**Conventions:**
- `best(lo, hi)` works on the half-open range `[lo, hi)`. When `hi - lo = 1`, it returns `{ sum: arr[lo], from: lo, to: lo + 1 }` and records nothing.
- Otherwise let `mid = lo + floor((hi - lo) / 2)`. Compute `left = best(lo, mid)`, then `right = best(mid, hi)`.
- Crossing block: scan `i` from `mid - 1` down to `lo`, keeping the running sum. Keep the suffix with the largest sum, and replace it only when a sum is strictly greater, so the shortest suffix wins ties. This gives `ls` and `lFrom`. Scan `j` from `mid` up to `hi - 1` the same way, keeping the prefix with the largest sum, giving `rs` and `rTo = j + 1`.
- `cross = { sum: ls + rs, from: lFrom, to: rTo }`. Add `ls + rs` to `crosses`.
- Return the first of `left`, `cross`, `right` that has the largest sum: start with `left`, replace it by `cross` only if `cross.sum` is strictly greater, then replace by `right` only if `right.sum` is strictly greater.
- `crosses` is in post-order: the crossing sums of the left half first, then the right half, then this call's crossing sum.

**Worked example:** `arr` = 1 2 3. The first crossing computed is for the range `[1, 3)`, with `[2]` on the left and `[3]` on the right, giving 5. Then the top call crosses `[1]` with `[2, 3]` (best suffix 1, best prefix 2 + 3 = 5), giving 6, which is the largest sum. Result: `{ "sum": 6, "from": 0, "to": 3, "crosses": [5, 6] }`.

## strassen

**Input:**
- `a`, `b`: text matrices. Rows are separated by `;` and entries by spaces, for example `1 2; 3 4`. Each entry is a whole number. Both matrices must be 2 × 2 or both 4 × 4.
- Random generator: size 2 or 4 (equal chance), entries from -3 to 3 for each matrix.

**Result:** `null` when either text is not a square 2 × 2 or 4 × 4 matrix of whole numbers, or when the sizes differ. Otherwise an object `{ c, m }`:
- `c`: the product `C = A × B` as an `n × n` array of rows.
- `m`: the seven products `[M1, M2, M3, M4, M5, M6, M7]`. For a 2 × 2 input each is a number. For a 4 × 4 input each is a 2 × 2 array of numbers.

**Conventions:**
- Let `n` be the size and `k = n / 2`. Split each matrix into four `k × k` blocks: `A11` (top-left), `A12` (top-right), `A21` (bottom-left), `A22` (bottom-right), and the same for `B`. For 2 × 2 the blocks are 1 × 1.
- Products of blocks are ordinary matrix products: `(X·Y)[i][j] = Σ_t X[i][t] · Y[t][j]`, summed over `t` from 0 to `k-1`. They are not recursive.
- The formulas:
  - M1 = (A11 + A22)(B11 + B22)
  - M2 = (A21 + A22) B11
  - M3 = A11 (B12 − B22)
  - M4 = A22 (B21 − B11)
  - M5 = (A11 + A12) B22
  - M6 = (A21 − A11)(B11 + B12)
  - M7 = (A12 − A22)(B21 + B22)
- The result blocks: C11 = M1 + M4 − M5 + M7; C12 = M3 + M5; C21 = M2 + M4; C22 = M1 − M2 + M3 + M6. Entries of the sums are computed left to right, and a zero is written as `0` (not `-0`).
- Entry `[i][j]` of `C` is the entry `[i mod k][j mod k]` of the block that contains it.
- For 2 × 2 input, `m` holds the single values of M1 to M7.

**Worked example:** `a` = `1 2; 3 4`, `b` = `5 6; 7 8`. M1 = (1+4)(5+8) = 65, M2 = (3+4)·5 = 35, M3 = 1·(6−8) = −2, M4 = 4·(7−5) = 8, M5 = (1+2)·8 = 24, M6 = (3−1)(5+6) = 22, M7 = (2−4)(7+8) = −30. Then C11 = 65 + 8 − 24 − 30 = 19, C12 = −2 + 24 = 22, C21 = 35 + 8 = 43, C22 = 65 − 35 − 2 + 22 = 50. Result: `{ "c": [[19, 22], [43, 50]], "m": [65, 35, -2, 8, 24, 22, -30] }`.

## fft

**Input:**
- `a`, `b`: lists of whole numbers, each from -9 to 9, with up to 4 items each. They are the coefficients of two polynomials, lowest power first: `[1, 2, 3]` means `1 + 2x + 3x²`. Lists may be empty.
- Random generator: 0 to 4 numbers from -4 to 4 for each list.

**Result:** an object `{ product, spectrum }`:
- `product`: the coefficients of the product polynomial, lowest power first, as whole numbers. It has `len(a) + len(b) - 1` entries. It is `[]` when either list is empty.
- `spectrum`: the forward transform of `a` padded to size `N` (defined below), as a list of pairs `[re, im]`, each value rounded to 4 decimal places (`Math.round(v × 10000) / 10000`). It is `[]` when either list is empty.

**Conventions:**
- Let `len = len(a) + len(b) - 1`. `N` is the smallest power of 2 with `N ≥ len`. With `len = 1`, `N = 1`.
- Pad `a` and `b` with zeros on the right to length `N`.
- The forward transform of a list `x` of size `m` with sign `s` (`s = -1` for forward, `s = +1` for inverse) is computed recursively. If `m = 1`, return `x`. Otherwise `E` is the transform of the even-indexed items and `O` the transform of the odd-indexed items, each of size `m / 2`, with the same sign. For `k` from 0 to `m/2 - 1`, let `w = e^(s · 2πi · k / m)` and `t = w · O[k]`. Then `out[k] = E[k] + t` and `out[k + m/2] = E[k] − t`.
- The spectrum is the forward transform (`s = -1`) of padded `a`.
- Multiply the two forward transforms entry by entry. Apply the inverse transform (`s = +1`) to the products. Divide each result by `N`, round its real part to the nearest whole number, and keep the first `len` values as `product`.
- Real and imaginary parts that are zero are written as `0`.

**Worked example:** `a` = `1 1`, `b` = `1 1`. `len = 3` and `N = 4`. The spectrum of `[1, 1, 0, 0]` is 2, 1 − i, 0, 1 + i. The pointwise product inverts to `[1, 2, 1, 0]`, so `product` is `[1, 2, 1]`. Result: `{ "product": [1, 2, 1], "spectrum": [[2, 0], [1, -1], [0, 0], [1, 1]] }`.

## matrix-exponentiation

**Input:**
- `n`: integer from 0 to 60.
- Random generator: integer from 0 to 30.

**Result:** an object `{ fib, power, ops }`:
- `fib`: the Fibonacci number `F(n)`, with `F(0) = 0` and `F(1) = 1`.
- `power`: the 2 × 2 matrix `M^n`, where `M = [[1, 1], [1, 0]]`. Its top-right entry is `F(n)`.
- `ops`: the list of steps, each `"M"` (a multiplication of the result by the base) or `"S"` (a squaring of the base), in the order they happen.

**Conventions:**
- Start with `result = [[1, 0], [0, 1]]` (the identity), `base = M` and `e = n`.
- While `e > 0`: if `e` is odd, set `result = result × base` and record `"M"`. Then set `e = floor(e / 2)`. If `e > 0`, set `base = base × base` and record `"S"`.
- 2 × 2 products are ordinary: `(X·Y)[i][j] = Σ_t X[i][t] · Y[t][j]`.
- `fib = result[0][1]`, and `power = result`.
- For `n = 0` the loop does not run, so `ops` is empty and `result` is the identity.

**Worked example:** `n` = 10. The bits of 10 are 1010. The steps are: `e` = 10 is even and the base is squared (`S`); `e` = 5 is odd, so the result is multiplied (`M`), and the base is squared (`S`); `e` = 2 is even and the base is squared (`S`); `e` = 1 is odd, so the result is multiplied (`M`). Result: `{ "fib": 55, "power": [[89, 55], [55, 34]], "ops": ["S", "M", "S", "S", "M"] }`.

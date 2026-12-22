# Spec: graphs-advanced

Group `graphs-advanced` covers twelve algorithms on graphs. This file is the only thing the validator reads. Every section below gives the input, the exact result shape, and every convention that changes the result.

## Common rules for every algorithm in this group

- **Graph input.** Each input is a list of edges `[u, v, w]`. A node label is one or more of `A-Z a-z 0-9 _`, case-sensitive. The nodes are exactly the end points of the edges, sorted in plain code-unit order (the usual `<` on strings, so `"B" < "a"` and `"10" < "9"`). An isolated node cannot be given.
- **Weights.** An edge written without a weight has weight `1`. Weights are numbers. Prim and Kruskal accept any finite number, including negative and fractional values. Held-Karp, Edmonds-Karp and min cut need whole numbers, 0 or more, or they return null. Algorithms that ignore weights still accept them.
- **Undirected or directed.** Each algorithm says which. Directed inputs read `A-B` as the arc `A -> B`. Undirected inputs read `A-B` as the edge between A and B.
- **Refused inputs give null.** A self-loop (`A-A`) gives result `null`. A repeated edge gives result `null`. For an undirected graph a repeat means the same unordered pair, so `A-B` and `B-A` are repeats. For a directed graph a repeat means the same ordered pair, so `A-B` and `B-A` are not repeats. Other refusals are listed per algorithm.
- **Neighbour order.** Wherever a section says "neighbours alphabetically", it means the neighbours of the current node in code-unit order. Nodes are also visited in code-unit order.
- **Rounding.** A total or weight sum that is returned is rounded with `Math.round(x * 100) / 100`. For whole-number inputs the rounding does nothing.
- **Form limit.** The input form keeps at most the first 30 edges and drops the rest. Random inputs stay within this limit, and no random input has more than 8 nodes.
- **Frames.** Frames, notes, side panels and the `also` panels are not part of the result. Only `result` is checked.
- **Validator.** The sections below say when a CHECK is acceptable in place of an exact REF. Where a section does not say, the result is fully determined and REF is required.

---

## prim

**Input:**
- `edges`: list of undirected weighted edges `[u, v, w]`, 0 to 30 items. `w` is a finite number.
- `start`: text, a node label. Must be a node of the graph; otherwise null.

**Result:** `{ "edges": [[u, v, w], ...], "total": number }`
- `edges`: the edges Prim adds, in the order they are added. Each is written `[u, v, w]` with `u` before `v` in code-unit order. `w` is the original weight.
- `total`: the sum of the weights in `edges`, rounded to 2 decimals.
- The result covers only the part of the graph that contains `start`. Nodes outside that part are not in `edges`.

**Conventions:**
1. Start with the set `in = {start}` and an empty list `chosen`.
2. Repeat: take every edge with exactly one end in `in` (a *cut edge*). Call the end inside `in` the *inside* node and the end outside it the *outside* node.
3. Pick the cut edge with the smallest weight. Ties: the smaller outside node by code-unit order. Still tied: the smaller inside node. (Two different cut edges cannot share both the outside and the inside node, because a repeated edge is refused.)
4. Append the picked edge to `chosen` and add its outside node to `in`.
5. Stop when there is no cut edge.
6. The validator may use a CHECK: `edges` is a tree that spans the part of the graph containing `start` (no cycle, all nodes of that part present), and `total` equals the minimum spanning tree weight of that part, computed independently.

**Worked example:** edges `A-B 1, B-C 2, A-C 3`, start `A`.
From `{A}` the cut edges are `A-B 1` and `A-C 3`, so `A-B` is added. From `{A, B}` the cut edges are `A-C 3` and `B-C 2`, so `B-C` is added. Result: `{ "edges": [["A","B",1],["B","C",2]], "total": 3 }`.

---

## kruskal

**Input:**
- `edges`: list of undirected weighted edges `[u, v, w]`, 0 to 30 items. `w` is a finite number.

**Result:** `{ "edges": [[u, v, w], ...], "total": number }`
- `edges`: the kept edges in the order they are kept. Each is written `[u, v, w]` with `u` before `v` in code-unit order.
- `total`: the sum of the weights in `edges`, rounded to 2 decimals.
- For a connected graph the kept edges form a minimum spanning tree. For a disconnected graph they form a minimum spanning forest, one tree for each connected part.

**Conventions:**
1. Normalise each edge to `[a, b, w]` with `a` before `b` in code-unit order.
2. Sort the edges by `w` ascending. Ties: smaller `a`, then smaller `b`.
3. Keep a union-find structure. At first every node is its own parent. `find(x)` follows parent links to the root.
4. For each edge `[a, b, w]` in sorted order: if `find(a) != find(b)`, set `parent[find(b)] = find(a)`, append the edge to the kept list and add `w` to the total. Otherwise skip the edge.
5. The validator may use a CHECK: the kept edges contain no cycle, every connected part of the input is spanned by exactly one tree, and `total` equals the minimum spanning forest weight, computed independently.

**Worked example:** edges `A-B 3, B-C 1, A-C 2`.
Normalised and sorted: `[B,C,1]`, `[A,C,2]`, `[A,B,3]`. `B-C` is kept. `A-C` is kept (A and C are in different sets). `A-B` would close a cycle and is skipped. Result: `{ "edges": [["B","C",1],["A","C",2]], "total": 3 }`.

---

## tarjan-scc

**Input:**
- `edges`: list of directed edges `[u, v, w]`, 0 to 30 items, meaning the arc `u -> v`. The weight is accepted and ignored.

**Result:** `{ "components": [[label, ...], ...] }`
- Each component is a list of its node labels sorted in code-unit order.
- The components are listed in ascending order of their first label.
- The result is canonical: each strongly connected component is a unique set of nodes, so REF may compare the sets directly.

**Conventions (these affect only the run, not the result):**
1. Keep a counter starting at 0, an empty stack, and for each node a number and a low-link.
2. For each node `v` in code-unit order, if `v` has no number, visit `v`.
3. Visiting `v`: set its number and low-link to the counter, increase the counter, push `v`. For each out-neighbour `w` of `v` in code-unit order: if `w` has no number, visit it and set `low[v] = min(low[v], low[w])`; else if `w` is on the stack, set `low[v] = min(low[v], num[w])`.
4. If `low[v] == num[v]`, pop the stack down to and including `v`. Those nodes form one component.

**Worked example:** edges `A-B, B-A, B-C`.
`A` and `B` point at each other, so they can reach each other. `C` is reached from `B` but cannot get back. Result: `{ "components": [["A","B"],["C"]] }`.

---

## kosaraju

**Input:**
- `edges`: list of directed edges `[u, v, w]`, 0 to 30 items, meaning the arc `u -> v`. The weight is accepted and ignored.

**Result:** `{ "components": [[label, ...], ...] }`, with the same canonical form as `tarjan-scc`: each component sorted in code-unit order, the components listed in ascending order of their first label.

**Conventions (these affect only the run, not the result):**
1. Pass 1 on the graph: for each node `v` in code-unit order that is not yet visited, run `first(v)`. `first(v)` marks `v` visited, calls `first(w)` for each unvisited out-neighbour `w` in code-unit order, then appends `v` to the finish order.
2. Pass 2 on the reversed edges: go through the finish order from its last item to its first. An item not yet assigned starts a new component. Collect every unassigned node that can reach it in the original graph, by searching the reversed edges (in-neighbours in code-unit order). Each search collects one component.

**Worked example:** the same input as `tarjan-scc`: `A-B, B-A, B-C`.
Pass 1 finishes `C`, then `B`, then `A`. Pass 2 starts at `A` and collects `{A, B}`, then starts at `C` and collects `{C}`. Result: `{ "components": [["A","B"],["C"]] }`.

---

## bridges-articulation

**Input:**
- `edges`: list of undirected edges `[u, v, w]`, 0 to 30 items. The weight is accepted and ignored.

**Result:** `{ "bridges": [[u, v], ...], "articulation": [label, ...] }`
- Each bridge is written `[u, v]` with `u` before `v` in code-unit order. The bridges are sorted by `u`, then by `v`.
- `articulation` is the list of articulation points, sorted in code-unit order.
- The result is canonical, so REF may compare the lists directly.

**Conventions:**
1. The counter starts at 1. For each node `v` in code-unit order that is not yet visited, run `dfs(v, no parent)`.
2. `dfs(v, p)`: set `num[v] = low[v] = counter`, then increase the counter. Keep a child count `children` for `v`. For each neighbour `w` of `v` in code-unit order:
   - if `w` is unvisited: `children++`; call `dfs(w, v)`; set `low[v] = min(low[v], low[w])`; if `low[w] > num[v]`, the edge `v-w` is a bridge; if `v` is not a root (`p` is not "no parent") and `low[w] >= num[v]`, `v` is an articulation point.
   - else if `w` is not `p`: set `low[v] = min(low[v], num[w])`.
   - Skipping the parent by its label is safe because a repeated edge is refused.
3. After the loop: if `v` is a root (no parent) and `children >= 2`, `v` is an articulation point.

**Worked example:** edges `A-B, B-C, C-A, C-D`.
The triangle `A, B, C` has no bridge. The edge `C-D` is a bridge, because the part under `D` has no other link. `C` is an articulation point, because removing it cuts off `D`. Result: `{ "bridges": [["C","D"]], "articulation": ["C"] }`.

---

## hierholzer

**Input:**
- `edges`: list of undirected edges `[u, v, w]`, 0 to 30 items. The weight is accepted and ignored.

**Result:** either `null`, or `{ "type": "circuit" | "path", "trail": [label, ...] }`.
- `trail` lists the nodes in walk order. It has one more item than there are edges. Every edge appears exactly once in the walk.
- `type` is `"circuit"` when every node has even degree, and `"path"` when exactly two nodes have odd degree. For a circuit, the first and last labels are equal.
- `null` when there is no Euler trail: the odd-degree count is neither 0 nor 2, or some edge is never reached (the edges form more than one piece).
- With no edges the result is `{ "type": "circuit", "trail": [] }`.
- The degree of a node is the number of edges at it.

**Conventions:**
1. Count odd-degree nodes. Let `odd` be the list of them in code-unit order.
2. If `odd` is empty, the start is the smallest node. If `odd` has two items, the start is `odd[0]`, the smaller of the two. Otherwise the result is null.
3. Each node keeps its incident edges sorted by the label of the other end. The stack starts as `[start]`; `written` starts empty.
4. While the stack is not empty: let `v` be the top. If `v` has an unused edge, use the one whose other end comes first in code-unit order, mark it used, and push that other end. Otherwise pop `v` and append it to `written`.
5. If every edge is used, `trail` is `written` reversed. Otherwise the result is null.

**Worked example:** edges `A-B, B-C, C-A, C-D, D-E, E-C`.
All degrees are even and the graph is connected, so the result is a circuit from `A`. Result: `{ "type": "circuit", "trail": ["A","B","C","D","E","C","A"] }`.

---

## edmonds-karp

**Input:**
- `edges`: list of directed arcs `[u, v, w]`, 0 to 30 items, meaning an arc `u -> v` with capacity `w`. `w` must be a whole number, 0 or more.
- `source`: text, a node label.
- `sink`: text, a node label.

**Result:** a single whole number, the maximum flow from `source` to `sink`.

**Null cases:** `null` when `source` or `sink` is not a node, when `source` equals `sink`, when a capacity is not a whole number 0 or more, or when the input has a self-loop or repeated arc.

**Conventions:**
1. Keep `cap(u, v)` as the capacity of the arc `u -> v`, or 0 when there is none. Start with `flow(u, v) = 0` for every pair. Keep `flow` antisymmetric: after every push, `flow(v, u) = -flow(u, v)`.
2. The spare capacity of a step is `res(u, v) = cap(u, v) - flow(u, v)`. A step `u -> v` is allowed when `res(u, v) > 0`. A backward step with `cap(u, v) = 0` cancels flow that runs `v -> u`; it is allowed because `res(u, v) = -flow(u, v) > 0`.
3. Repeat: breadth-first search from `source`. Each node is dequeued once. When dequeuing `u`, look at every node `v` in code-unit order: if `v` has not been reached and `res(u, v) > 0`, mark `v` reached with parent `u`, and enqueue it. Finish scanning the neighbours of the node being dequeued, then stop the search as soon as `sink` has been reached. (The order of the search changes only the path chosen, not the total.)
4. If `sink` was not reached, stop. Otherwise find the path back from `sink` through the parents. Let `b` be the smallest `res` along the path. Push `b` along it: `flow(u, v) += b` and `flow(v, u) -= b` for each step. Add `b` to the total.
5. The result is the total of all pushes. It is the same for any valid choice of augmenting paths, so REF may compare it exactly.

**Worked example:** arcs `S-A 3, S-B 2, A-B 1, A-T 2, B-T 3`, source `S`, sink `T`.
Push 2 along `S -> A -> T`, then 2 along `S -> B -> T`, then 1 along `S -> A -> B -> T`. The total is 5. Result: `5`.

---

## min-cut

**Input:**
- `edges`: list of directed arcs `[u, v, w]`, 0 to 30 items, meaning an arc `u -> v` with capacity `w`. The same rules as `edmonds-karp` apply.
- `source`: text, a node label.
- `sink`: text, a node label.

**Result:** `{ "value": number, "sourceSide": [label, ...], "cutEdges": [[u, v], ...] }`
- `value`: the maximum flow, computed exactly as in `edmonds-karp`.
- `sourceSide`: the nodes reachable from `source` in the residual graph of the final flow, sorted in code-unit order. It includes `source` and never includes `sink`.
- `cutEdges`: every input arc `u -> v` with `u` in `sourceSide` and `v` not in `sourceSide`, written `[u, v]` and sorted by `u`, then `v`. Arcs of capacity 0 count if they leave the source side.

**Null cases:** the same as `edmonds-karp`.

**Conventions:**
1. Run the augmenting-path procedure of `edmonds-karp` until a breadth-first search cannot reach `sink`.
2. The last breadth-first search ran to the end without reaching `sink`. Its reached set is `sourceSide`.
3. `cutEdges` are determined by `sourceSide` as above.
4. The validator may use a CHECK: `value` equals the maximum flow computed independently, and the sum of capacities in `cutEdges` equals `value`. The set `sourceSide` is canonical: the nodes reachable from `source` in the residual graph of any maximum flow are the same set. The validator may compute that set from its own maximum flow.

**Worked example:** arcs `S-A 3, S-B 2, A-B 1, A-T 2, B-T 3`, source `S`, sink `T`.
The maximum flow is 5 (see `edmonds-karp`). After it, `S -> A` and `S -> B` are saturated, so only `S` is reachable. The arcs leaving `{S}` are `S -> A` (3) and `S -> B` (2). Result: `{ "value": 5, "sourceSide": ["S"], "cutEdges": [["S","A"],["S","B"]] }`.

---

## bipartite-matching

**Input:**
- `edges`: list of undirected edges `[u, v, w]`, 0 to 30 items. The weight is accepted and ignored.
- `left`: text, a comma-separated list of left-side labels. Spaces around each label are removed, empty items are ignored, and labels that are not nodes of the graph are ignored. Every other node is on the right side.

**Result:** `{ "size": number, "pairs": [[left, right], ...] }`
- `pairs`: the matched pairs, each written `[left, right]`, sorted by the left label in code-unit order.
- `size`: the number of pairs.

**Null cases:** `null` when a repeated edge or a self-loop is present, or when an edge joins two nodes on the same side (both left, or both right).

**Conventions (Kuhn's augmenting-path method):**
1. Start with no pairs: `matchL` and `matchR` are empty.
2. For each left node `u` in code-unit order: start a fresh `seen` set (empty), then run `try(u)`.
3. `try(u)`: for each right neighbour `v` of `u` in code-unit order: if `v` is in `seen`, skip it. Otherwise add `v` to `seen`. If `v` has no partner (`matchR[v]` is absent), or `try(matchR[v])` returns true, set `matchL[u] = v` and `matchR[v] = u`, and return true. If no neighbour works, return false.
4. The pairs are the entries of `matchL` at the end.
5. The validator may use a CHECK: every pair is an edge of the graph, no node appears in two pairs, and `size` equals the maximum matching size computed independently (for example by brute force on small inputs).

**Worked example:** edges `A-X, A-Y, B-X`, left `A,B`.
`A` takes `X`. `B` wants `X`, which is taken by `A`, so `A` tries its next option `Y` and takes it; `B` then takes `X`. Result: `{ "size": 2, "pairs": [["A","Y"],["B","X"]] }`.

---

## greedy-coloring

**Input:**
- `edges`: list of undirected edges `[u, v, w]`, 0 to 30 items. The weight is accepted and ignored.

**Result:** `{ "colours": { label: colour, ... }, "count": number }`
- `colours`: every node label mapped to its colour, a positive whole number.
- `count`: the largest colour used. It is `0` when the graph has no nodes.

**Conventions:**
1. Visit the nodes in code-unit order. Each node is coloured once.
2. A node's colour is the smallest positive whole number (1, 2, 3, ...) that no already-coloured neighbour has. "Already coloured" means coloured earlier in the visiting order.
3. The result is fully determined, so REF is required.

**Worked example:** edges `A-C, B-D, C-D`.
`A` gets 1. `B` gets 1 (its only neighbour `D` is not yet coloured). `C` gets 2 (its neighbour `A` has 1). `D` has neighbours `B` (1) and `C` (2), so it gets 3. Result: `{ "colours": {"A":1,"B":1,"C":2,"D":3}, "count": 3 }`. Two colours would have been enough, so the greedy order wastes one.

---

## held-karp

**Input:**
- `edges`: list of undirected weighted edges `[u, v, w]`, 0 to 30 items. `w` must be a whole number, 0 or more. A missing weight is 1.
- `start`: text, the start and end town. Must be a node; otherwise null.

**Result:** a single whole number (the cost of the cheapest tour), or `null` when no tour exists.

**Null cases:** a repeated edge or self-loop, a `start` that is not a node, or a weight that is not a whole number 0 or more.

**Conventions:**
1. A tour starts at `start`, visits every other node exactly once, returns to `start`, and uses only edges that exist. The weight of a missing edge is infinite.
2. With two nodes the tour goes there and back, so it costs twice the edge weight.
3. Let `others` be the nodes other than `start`, in code-unit order, with `m = |others|`. Bit `j` of a subset mask stands for `others[j]`.
4. Table row order: all non-empty subsets, sorted by number of towns, then by mask value.
5. For a subset `S` and a town `j` in `S`, let `best[S][j]` be the cheapest walk that starts at `start`, visits exactly the towns of `S`, and ends at `j`. If `S = {j}`: `best = weight(start, j)`. Otherwise `best = min over i in S minus {j} of best[S minus {j}][i] + weight(i, j)`.
6. The tour cost is `min over j of best[all][j] + weight(j, start)`, where `all` is every other town. If that is infinite, the result is null.
7. The result is the cost only, which is fully determined, so REF is required.

**Worked example:** edges `A-B 1, B-C 2, A-C 3`, start `A`.
Rows: `{B}` gives `best[{B}][B] = 1`. `{C}` gives `best[{C}][C] = 3`. `{B, C}` gives `best[{B,C}][B] = 3 + 2 = 5` (from `C`) and `best[{B,C}][C] = 1 + 2 = 3` (from `B`). The tour costs `min(5 + 1, 3 + 3) = 6`. Result: `6`.

---

## hamiltonian-path

**Input:**
- `edges`: list of undirected edges `[u, v, w]`, 0 to 30 items. The weight is accepted and ignored.

**Result:** either `null`, or a list of node labels: a path that visits every node exactly once, in which each consecutive pair is joined by an edge.

**Null cases:** `null` when there are no edges (there are no nodes), when a repeated edge or self-loop is present, or when no such path exists.

**Conventions (the lab's search order):**
1. For each start node `s` in code-unit order: set `path = [s]` and run `extend(path)`.
2. `extend(path)`: if `path` contains every node, return true. Otherwise, for each neighbour `v` of the last node of `path`, in code-unit order, and not already on `path`: append `v`, call `extend(path)`, and return true if it does. If it does not, remove `v` and go on to the next neighbour. If none works, return false.
3. The result is the first full path found, or null when every start fails.
4. The validator may use a CHECK. If the result is not null, it is a Hamiltonian path of the graph. If the result is null, no Hamiltonian path exists, which the validator may check by brute force on the small inputs used here. A different valid path is acceptable, because more than one path may exist.

**Worked example:** edges `A-B, B-C, C-A, A-D, D-E`.
Starting from `A` fails: the route `A-B-C` gets stuck at `C` (its neighbours `A` and `B` are used), and the route `A-D-E` gets stuck at `E`. Starting from `B`, the first branch `B-A` dies in both directions (`B-A-C` gets stuck at `C`, and `B-A-D-E` misses `C`). The next branch `B-C-A-D-E` covers every node. Result: `["B","C","A","D","E"]`.

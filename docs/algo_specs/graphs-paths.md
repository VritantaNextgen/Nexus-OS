# Graphs and paths: spec

Group `graphs-paths`. This file is the input and result contract for the 13 algorithms in `site/algos/graphs-paths.js`. A second implementer must be able to produce the identical result from this text alone.

## Shared conventions

### Graph input (`edges` type)
- Edges are written `A-B`, `A-B 4` or `A B 4`, separated by commas or new lines. The weight is optional and defaults to 1. Weights are parsed as numbers.
- A node name is letters, digits or `_`. Names are compared as plain text in code-unit order, so `B` < `a` and `10` < `9`. "Alphabetical" in this file always means that order.
- The node set is every name that appears in an edge. A node with no edges cannot be given.
- Undirected algorithms: `A-B` joins A and B both ways. Directed algorithms: `A-B` means an arrow from A to B.
- Neighbour lists: for each node, its neighbours sorted alphabetically, one list entry per edge end. Parallel edges give one entry each. A self-loop gives two entries in an undirected list and one entry in a directed list. Traversals skip a neighbour that is already seen, so repeats cause no extra work.
- Every algorithm visits neighbours in this alphabetical order, and ties are broken the same way.

### Grid input (`text` type)
- Rows are separated by `/` (a new line is also accepted). Every row must have the same length.
- Characters: `S` is the start, `G` is the goal, `#` is a wall, `.` is an open cell. Flood fill has no `G`.
- Exactly one `S` is required. Exactly one `G` is required where the algorithm needs one. Any other character, unequal row lengths or a missing S/G gives an invalid input (see below).
- Empty rows count as rows. A trailing `/`, a double `//`, or an empty grid text gives a row of length 0 (or no rows), so it is invalid and the result is `null`.
- Cells are written (row, column), counted from 0 at the top-left. Index = row × width + column.
- Moves are four-way and each costs 1. Neighbour order is down (row + 1), left (column − 1), right (column + 1), up (row − 1).

### Numbers and rounding
- Weights in this group are whole numbers. Distances are integers, so no rounding is needed.
- Infinity in a result is written `null`.

### Invalid or missing input
- A start node that is not in the graph: the result is the "empty" value named in that algorithm.
- Weights that break the algorithm's rule (for example a negative weight for Dijkstra), or a grid that is malformed: the result is `null`, unless the algorithm section says otherwise.
- When an input is both invalid (bad weight or bad grid) and has a start node that is not in the graph, the invalid-input rule wins: the result is `null`, not the empty value. The weight or grid check runs before the start check in every algorithm of this group.

### Result JSON
Results use only JSON types. An empty answer is `[]` or `{}` as stated; "no answer" is `null`.

---

## dfs

**Input:** `edges` (undirected graph, see above) and `start` (text, a node name).

**Result:** an array of node names: the visit order (order of first visit, preorder). Only nodes reachable from `start` appear.

**Conventions:**
- Recursive depth-first search, `visit(u)`: mark u visited, append u to the order, then for each neighbour v of u in alphabetical order, call `visit(v)` if v is not yet visited.
- If `start` is not a node in the graph, the result is `[]`.
- Self-loops and repeated neighbours are skipped once visited.

**Pseudocode:**
```
visit(u):
  mark u visited and add it to the visit order
  for each neighbour v of u, in alphabetical order:
    if v is not visited: visit(v)
  u has no unvisited neighbours left: return
done: the visit order lists every node reachable from the start
```

**Worked example:** edges `A-B, A-C, B-D, C-D, C-E`, start `A`. Visit A, then B (first neighbour), then D (from B). D's neighbours are B (seen) and C, so visit C. C's neighbours are A and D (seen) and E, so visit E. Result: `["A","B","D","C","E"]`.

---

## connected-components

**Input:** `edges` (undirected graph).

**Result:** an array of components. Each component is an array of node names sorted alphabetically. Components are listed in order of their first (alphabetically smallest) node. Empty graph: `[]`.

**Conventions:**
- Scan nodes in alphabetical order. A node not yet labelled starts a new component, numbered 1, 2, 3, ... in order.
- A depth-first walk from that node labels every reachable node with the component number. Neighbours are explored in alphabetical order.
- A self-loop does not connect anything new; an isolated node with only a self-loop is its own component.

**Pseudocode:**
```
count = 0; no node has a label yet
for each node s, in alphabetical order:
  if s has no label: count = count + 1; explore(s)
explore(u): label u with count
  for each neighbour v of u, in alphabetical order:
    if v has no label: explore(v)
done: nodes with the same label form one connected component
```

**Worked example:** edges `A-B, B-C, D-E, F-G, G-H, H-F`. Components: {A,B,C}, {D,E}, {F,G,H}. Result: `[["A","B","C"],["D","E"],["F","G","H"]]`.

---

## bipartite-check

**Input:** `edges` (undirected graph).

**Result:** `{ "bipartite": boolean, "colour0": [...], "colour1": [...] }`. When the graph is bipartite, `colour0` and `colour1` are the sorted lists of nodes with colour 0 and colour 1. When it is not, both are `null`. Empty graph: `{"bipartite": true, "colour0": [], "colour1": []}`.

**Conventions:**
- Breadth-first two-colouring. Scan nodes alphabetically; an uncoloured node gets colour 0 and starts a queue (FIFO). The start of every component therefore has colour 0.
- Pop the front u; for each neighbour v in alphabetical order: if v is uncoloured, give it the opposite of u's colour and push it. If v already has u's colour (this includes a self-loop, where v = u), the graph is not bipartite: stop at once.
- A neighbour with the opposite colour is fine and changes nothing.

**Pseudocode:**
```
colour every node "none"
for each node s, in alphabetical order:
  if s is uncoloured: colour s 0; queue = [s]
  while the queue is not empty: u = pop the front
    for each neighbour v of u, in alphabetical order:
      if v is uncoloured: colour v the opposite of u; push v
      else if v has the same colour as u: conflict, stop
done: the two colour classes are the two sides
```

**Worked example:** edges `A-B, B-C, C-D, D-A`. Colour A 0; B and D become 1; C (from B) becomes 0. Result: `{"bipartite":true,"colour0":["A","C"],"colour1":["B","D"]}`.

---

## cycle-directed

**Input:** `edges` (directed graph; `A-B` is an arrow A to B).

**Result:** `{ "cyclic": boolean, "cycle": [...] or null }`. When a cycle is found, `cycle` is the closed walk of nodes from the first node of the cycle to the same node again, for example `["A","B","C","A"]`. Otherwise `cycle` is `null`. Empty graph: `{"cyclic": false, "cycle": null}`.

**Conventions:**
- Three colours: white (not seen), grey (on the current path), black (finished). Start all white.
- Scan nodes alphabetically; explore each white node. Explore u: colour u grey, then for each out-neighbour v in alphabetical order: if v is grey, a cycle is found (back edge u to v); if v is white, explore v; if v is black, skip it.
- The cycle reported is the path from v along the current path to u, then back to v. A self-loop A to A reports `["A","A"]`.
- The first back edge found is the one reported. The search stops there.

**Pseudocode:**
```
colour every node white
for each node s, in alphabetical order, if s is white: explore(s)
explore(u): colour u grey and push it on the path
  for each out-edge u to v, in alphabetical order:
    if v is grey: cycle found (back edge u to v); stop
    if v is white: explore(v)
    else skip v (it is black)
u has no more out-edges: colour u black, pop it, return
```

**Worked example:** edges `A-B, B-C, C-A`. Explore A, B, C; C's out-edge to A finds A grey. The path is A, B, C, so the cycle is A, B, C, A. Result: `{"cyclic":true,"cycle":["A","B","C","A"]}`.

---

## topo-kahn

**Input:** `edges` (directed graph; `A-B` means A must come before B).

**Result:** an array of all node names in topological order, or `null` if a cycle makes an order impossible. Empty graph: `[]`.

**Conventions:**
- indeg[v] counts every edge into v (parallel edges count separately).
- The queue starts with all nodes of in-degree 0, in alphabetical order. It is a FIFO queue.
- Pop the front u, append it to the order. For each out-neighbour v of u in alphabetical order, decrease indeg[v] by 1; if it reaches 0, push v to the back.
- If the order holds every node, it is the result. Otherwise the result is `null`.

**Pseudocode:**
```
indeg[v] = number of edges into v, for every node v
queue = all nodes with indeg 0, in alphabetical order
while the queue is not empty:
  u = pop the front; add u to the order
  for each out-neighbour v of u, in alphabetical order:
    indeg[v] = indeg[v] - 1; if it is 0: push v to the back
done: a full order is valid; if some node is missing, there is a cycle
```

**Worked example:** edges `A-B, A-C, B-D, C-D`. In-degrees: A 0, B 1, C 1, D 2. Queue [A]; pop A (B and C reach 0, pushed in that order); pop B (D drops to 1); pop C (D drops to 0); pop D. Result: `["A","B","C","D"]`.

---

## topo-dfs

**Input:** `edges` (directed graph).

**Result:** an array of all node names in topological order, or `null` if there is a cycle. Empty graph: `[]`.

**Conventions:**
- Three colours as in `cycle-directed`. A finish list starts empty.
- Scan nodes alphabetically; visit each white node. Visit u: colour u grey; for each out-neighbour v in alphabetical order: if v is grey, a cycle exists, so the result is `null` and the search stops; if v is white, visit v; if v is black, skip it. After the loop, colour u black and append u to the finish list.
- The result is the finish list reversed.

**Pseudocode:**
```
finish = empty list; every node is white
for each node s, in alphabetical order, if s is white: visit(s)
visit(u): colour u grey
  for each out-neighbour v of u, in alphabetical order:
    if v is grey: cycle found, no order exists; stop
    if v is white: visit(v)
    else skip v (it is black)
  done with u: colour u black, append u to finish
the order is finish reversed
```

**Worked example:** edges `A-B, A-C, B-D, C-D`. Visiting A finishes D, then B, then C, then A, so the finish list is D, B, C, A. Reversed: `["A","C","B","D"]`.

## dijkstra

**Input:** `edges` (undirected; weights are whole numbers of 0 or more) and `start` (text).

**Result:** an object mapping each reachable node name to its shortest distance from `start`, for example `{"A":0,"B":3}`. Unreachable nodes are left out. If `start` is not in the graph: `{}`. If any weight is negative or not a whole number: `null`.

**Conventions:**
- Distances are unique, so the answer does not depend on tie-breaking; ties are still broken alphabetically for the order of settling.
- Repeat: among unsettled nodes with a known distance, choose the smallest distance (ties: alphabetically first) and settle it. For each neighbour v in alphabetical order, if v is not settled and d[u] + w < d[v] (or d[v] is unknown), set d[v] = d[u] + w.
- Weights of 0 are allowed.

**Pseudocode:**
```
d[start] = 0; every other node has an unknown distance
repeat:
  u = the unsettled node with the smallest known d (ties: alphabetical)
  if there is no such u: stop
  settle u (its d is final)
  for each neighbour v of u, in alphabetical order:
    if v is unsettled and d[u] + w < d[v]: set d[v] = d[u] + w; prev[v] = u
done: d holds the shortest distance to every reachable node
```

**Worked example:** edges `A-B 4, A-C 2, C-B 1, B-D 5`, start `A`. Settle A (B becomes 4, C becomes 2). Settle C (B improves to 3). Settle B (D becomes 8). Settle D. Result: `{"A":0,"B":3,"C":2,"D":8}`.

---

## bellman-ford

**Input:** `edges` (directed; `A-B 4` means an arrow A to B of weight 4; negative weights allowed) and `start` (text).

**Result:** `{ "negativeCycle": boolean, "dist": {...} or null }`. If no negative cycle is reachable from `start`, `dist` maps each reachable node to its shortest distance. If one is reachable, `negativeCycle` is `true` and `dist` is `null`. If `start` is not in the graph: `{"negativeCycle": false, "dist": {}}`. If a weight is not a whole number: `null`.

**Conventions:**
- V is the number of distinct node names in the edges.
- Start: d[start] = 0; every other node is infinite (unknown).
- Repeat up to V − 1 rounds. In a round, go through the edges in the order typed. For edge u to v with weight w: if d[u] is finite and (d[v] is infinite or d[u] + w < d[v]), set d[v] = d[u] + w. Stop early if a round changes nothing.
- Check pass: go through the edges once more in the same order. If an edge with finite d[u] still improves d[v], a negative cycle is reachable from `start`; report it and stop at that edge.
- Infinite nodes are never relaxed, so a negative cycle that cannot be reached from `start` is ignored.

**Pseudocode:**
```
d[start] = 0; every other d is infinite
repeat V - 1 times (stop early if a round changes nothing):
  for each edge u to v with weight w, in the order given:
    if d[u] is finite and d[u] + w < d[v]: d[v] = d[u] + w
check: for each edge u to v with weight w:
  if d[u] is finite and d[u] + w < d[v]: negative cycle reachable
done: d holds the shortest distances, or a negative cycle was reported
```

**Worked example:** edges `A-B 4, A-C 5, B-C -2`, start `A`. Round 1: B becomes 4, C becomes 5, then B-to-C gives 2. Round 2 changes nothing, so the search stops. The check pass finds no improvement. Result: `{"negativeCycle":false,"dist":{"A":0,"B":4,"C":2}}`.

---

## floyd-warshall

**Input:** `edges` (directed; weights are whole numbers of 0 or more).

**Result:** a square matrix as an array of rows, in alphabetical node order. Entry [i][j] is the shortest distance from the i-th node to the j-th node, or `null` if unreachable. Diagonal entries are always 0, because weights are never negative. Empty graph: `[]`. A negative or non-whole weight: `null`.

**Conventions:**
- Nodes are sorted alphabetically; that order gives the rows and columns.
- d[i][i] = 0. d[i][j] = the least weight of an edge from i to j (parallel edges: keep the minimum), otherwise infinite. A self-loop does not change the diagonal.
- For k in alphabetical order (outer loop), for i in order, for j in order (inner loops): if d[i][k] and d[k][j] are both finite and d[i][k] + d[k][j] < d[i][j], set d[i][j] = d[i][k] + d[k][j]. Use strict less-than.

**Pseudocode:**
```
nodes sorted alphabetically; d[i][i] = 0; d[i][j] = least edge weight i to j, else infinity
for each k (the middle node):
  for each row i and column j:
    if d[i][k] + d[k][j] < d[i][j]: d[i][j] = d[i][k] + d[k][j]
done: d[i][j] is the shortest distance from i to j; infinity means unreachable
```

**Worked example:** edges `A-B 3, B-C 4, A-C 9`. Nodes A, B, C. Through B, A to C becomes 3 + 4 = 7, which beats 9. Result: `[[0,3,7],[null,0,4],[null,null,0]]`.

---

## astar-grid

**Input:** `grid` (text, grid format above, with exactly one S and one G).

**Result:** `{ "steps": n, "path": [[r,c], ...] }`, where `path` lists the cells from S to G inclusive, and `steps` is the number of moves (path length minus 1). If no route exists: `null`. Invalid grid: `null`.

**Conventions:**
- Heuristic h(cell) = |row − goal row| + |column − goal column| (Manhattan distance). g = steps so far. f = g + h.
- Repeat while the open list is non-empty: choose the open cell with the smallest f; ties go to the smaller h; then to the smaller index (top-left first, that is the smaller row, then the smaller column). Stop if it is G. Otherwise move it to closed.
- For each neighbour in the order down, left, right, up: skip it if it is off the grid, a wall, or closed. If it is new, or g[u] + 1 is strictly less than its current g, set g to g[u] + 1, set its parent to u, and add it to the open list.
- Closed cells are never reopened. The parent is set only on a strict improvement.
- The route is rebuilt by following parents from G back to S, then reversed.

**Pseudocode:**
```
g[S] = 0; open = [S]; closed = empty
while open is not empty:
  u = open cell with the smallest f = g + h (ties: smaller h, then top-left)
  if u is G: stop
  move u from open to closed
  for each neighbour v of u, in the order down, left, right, up:
    if v is off the grid, a wall or closed: skip; if g[u] + 1 < g[v]: set g[v] and parent[v] = u; open v
done: follow parent links back from G, or report no path
```

**Worked example:** grid `S../.#./..G`. S is (0,0), G is (2,2). The search settles (0,1), then (0,2), then (1,2), then G. Route: (0,0), (0,1), (0,2), (1,2), (2,2). Result: `{"steps":4,"path":[[0,0],[0,1],[0,2],[1,2],[2,2]]}`.

---

## grid-bfs

**Input:** `grid` (text, grid format above, with exactly one S and one G).

**Result:** `{ "steps": n, "path": [[r,c], ...] }`, as in `astar-grid`. No route or invalid grid: `null`.

**Conventions:**
- FIFO queue. Start: S is seen and enqueued at distance 0.
- Pop the front u. For each neighbour v in the order down, left, right, up: skip it if off the grid, a wall, or seen. Otherwise mark v seen, set its parent to u, and push it to the back. If v is G, stop at once.
- The route follows parents from G back to S, then is reversed. A cell's parent is the cell that first found it.

**Pseudocode:**
```
mark S seen; queue = [S]; S has no parent
while the queue is not empty:
  u = pop the front of the queue
  for each neighbour v of u, in the order down, left, right, up:
    if v is open and not seen: mark v seen; parent[v] = u; push v to the back
    if v is G: stop the search
done: follow parent links back from G, or report no route
```

**Worked example:** the same grid, `S../.#./..G`. The queue visits (1,0) before (0,1) because down comes before right. The route found is down the left side: (0,0), (1,0), (2,0), (2,1), (2,2). Result: `{"steps":4,"path":[[0,0],[1,0],[2,0],[2,1],[2,2]]}`. Both routes have 4 steps.

---

## flood-fill

**Input:** `grid` (text; characters `S`, `#` and `.` only; exactly one S; no G).

**Result:** `{ "filled": n, "rows": [...] }`. `filled` is the number of `.` cells painted `F`. `rows` are the final rows as strings, with S and # unchanged. Invalid grid: `null`.

**Conventions:**
- Stack (last in, first out) starting with S. S keeps its letter and is never painted.
- Pop the top cell c. For each neighbour n in the order down, left, right, up: if n is currently `.` (empty and not yet painted), paint it `F`, count it, and push it. Because a painted cell is no longer `.`, each cell is painted at most once.
- Cells not connected to S through empty cells are not changed.

**Pseudocode:**
```
stack = [S]; S keeps its letter
while the stack is not empty:
  c = pop the top cell
  for each neighbour n of c, in the order down, left, right, up:
    if n is "." (empty and not yet painted): paint n as F; push n
done: every empty cell connected to S is now F
```

**Worked example:** grid `S.#/..#/#..`. From S, paint (0,1) and (1,0); from them, paint (1,1), then (2,1), then (2,2). Walls stay. Filled count 5. Result: `{"filled":5,"rows":["SF#","FF#","#FF"]}`.

---

## zero-one-bfs

**Input:** `edges` (undirected; every weight must be 0 or 1) and `start` (text).

**Result:** an object mapping each reachable node name to its shortest distance from `start`, as in `dijkstra`. Unreachable nodes are left out. If `start` is not in the graph: `{}`. If any weight is not 0 or 1: `null`.

**Conventions:**
- Double-ended queue. Start: dist[start] = 0, deque = [start].
- Pop from the FRONT: u. For each neighbour v with weight w in alphabetical order: if dist[u] + w < dist[v] (or dist[v] is unknown), set dist[v] = dist[u] + w; if w = 0 push v to the FRONT; if w = 1 push v to the BACK.
- A node may be in the deque more than once; that does not change the result.

**Pseudocode:**
```
dist[start] = 0; deque = [start]
while the deque is not empty:
  u = pop from the FRONT
  for each neighbour v of u with weight w, in alphabetical order:
    if dist[u] + w < dist[v] (or v has no distance yet):
      dist[v] = dist[u] + w
      if w is 0: push v to the FRONT; if w is 1: push v to the BACK
done: dist holds the shortest distance to every reachable node
```

**Worked example:** edges `A-B 1, B-C 1, C-D 0`, start `A`. Distances: B 1, C 2, and D 2 (the 0 edge adds nothing). Result: `{"A":0,"B":1,"C":2,"D":2}`.

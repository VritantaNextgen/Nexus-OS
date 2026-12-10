# Algorithm check: graphs-paths

Independent validator audit of the 13 algorithms in group `graphs-paths`. The reference is `tools/algo_ref/graphs-paths.py`, written from `docs/algo_specs/graphs-paths.md`, `docs/algo_catalogue.json` and the shape of `tools/algo_ref/examples.py`. The JavaScript was not opened. The validator run is `python3 tools/verify_algos.py --files graphs-paths.js`.

## Result of the gate

- Node half: `PASS (node half)`, 13 algorithms, 52 tests, 6,789 frames.
- Reference comparisons: 390 random runs (13 algorithms x 30), `PASS`.
- Disagreements between the JavaScript and the reference: **0**.

No verdict was needed on the JavaScript. No file other than `tools/algo_ref/graphs-paths.py` and this audit was written.

## Algorithms and method

| id | Reference | Method (independent of the spec procedure where possible) |
|---|---|---|
| dfs | REF | Iterative DFS with explicit iterators (same preorder as the recursive rule) |
| connected-components | CHECK | Partition, connectivity by BFS inside each component, no edge crossing components, order by first node |
| bipartite-check | REF | Brute force over all 2-colourings in lexicographic order (the first valid colouring is the spec's colouring) |
| cycle-directed | CHECK | Cyclic flag against transitive closure; cycle must be a closed simple walk over real edges; exact first back edge from the spec DFS |
| topo-kahn | CHECK | Null iff a cycle exists (transitive closure); permutation; every edge respected; exact Kahn order |
| topo-dfs | CHECK | Same structure as topo-kahn, with the spec's finish-list order |
| dijkstra | REF | Bellman-Ford over both directions of each undirected edge (different algorithm from the spec) |
| bellman-ford | REF | Negative cycle: enumerate simple cycles, flag one if it is negative and touches a reachable node. Distances: least weight over simple paths from start (brute force) |
| floyd-warshall | REF | One Dijkstra per source (heap based), not Floyd-Warshall |
| astar-grid | CHECK | Path valid (S to G, adjacent, no walls), steps = len - 1, length equals an independent relaxation optimum, exact path from the spec's A* rule |
| grid-bfs | REF | Spec BFS procedure (parent on first discovery, stop at G) |
| flood-fill | REF | Fixed-point fill (repeat until no change), not the stack |
| zero-one-bfs | REF | Heap-based Dijkstra (not the deque) |

Totals: 8 REF, 5 CHECK, 13 algorithms.

## Comparisons run

1. Gate run: 390 random comparisons plus 52 tests and 6,789 frames (all pass).
2. Scratch cross-checks (`/tmp/algo-graphs-paths-validator/xcheck.py`), about 4,300 checks in total:
   - dijkstra (Bellman-Ford) against heap Dijkstra: 189 graphs;
   - zero-one-bfs (heap) against Bellman-Ford: 125;
   - floyd-warshall against classic triple-loop Floyd-Warshall: 285;
   - bellman-ford negative-cycle flag against Floyd diagonal test, and distances against Floyd: 379 and 210;
   - topo-kahn and topo-dfs null-iff-cyclic, own orders accepted, reversed order rejected: 228 and 161;
   - cycle-directed: own result accepted (300); reversed cycle rejected where it is not a palindrome;
   - connected-components: union-find result accepted (250); a merged partition rejected (60);
   - bipartite-check against a BFS 2-colouring: 400;
   - astar-grid: own A* path accepted (204); a non-adjacent path rejected;
   - flood-fill count against BFS count: 262.
3. Edge-case hand checks (`/tmp/algo-graphs-paths-validator/edge.py`), listed in the self-loop section below.

Scratch harness problems (not reference or JavaScript disagreements): the first run printed 428 "failures". On inspection every one came from the harness, not the reference:
- A* check was fed the grid-bfs path, which is a valid shortest path but not the A* tie-break path the spec fixes. The check correctly rejected it. The same check accepted the A* path (204 of 204).
- The "diagonal" rejection test built a one-step path between two cells that happened to be adjacent. Such a path is a correct route, so acceptance was correct.
- Reversed-cycle "acceptances" were 2-cycles and self-loops, where the reversed walk is identical. Length 3 and 4 entries (3- and 4-cycles) were all rejected.

## Undirected self-loop handling

The spec says an undirected self-loop gives two entries in the neighbour list, and that traversals skip seen nodes. The reference follows this. Results on hand-checked inputs:

| Input | Result | Expected by hand |
|---|---|---|
| bipartite, edge `A-A` | `bipartite: false` | Yes: the node is adjacent to itself and has the same colour |
| components, `A-A` and `B-C` | `[["A"],["B","C"]]` | Yes: an isolated node with only a self-loop is its own component |
| dfs from `A`, `A-A` and `A-B` | `["A","B"]` | Yes |
| dijkstra from `A`, `A-A 0` and `A-B 2` | `{"A":0,"B":2}` | Yes: a 0-weight self-loop changes nothing |
| floyd, directed `A-A 3`, `A-B 1` | `[[0,1],[null,0]]` | Yes: the diagonal stays 0 |
| bellman-ford, `A-A -1` reachable from `A` | `negativeCycle: true` | Yes: a negative self-loop is a negative cycle |
| bellman-ford, `C-C -1` not reachable from `A` | `{negativeCycle: false, dist: {A:0,B:1}}` | Yes: only reachable cycles count |
| cycle-directed, `A-A` | `cyclic: true, cycle ["A","A"]` | Yes, matches the spec's example |
| topo-kahn and topo-dfs, `A-A` | `null` | Yes: a self-loop is a cycle |

The two-entry convention is a choice, not an error. Many texts store an undirected self-loop once. In this group the number of entries never changes a result: traversals skip seen nodes, and the bipartite check fails on the self-loop whether it is listed once or twice. So the choice does not change any output here.

## Disagreements and verdicts

None between the JavaScript and the reference in the gate run.

Reference-side issues found during this audit: none that changed a result. The reference was not edited after the first gate run, which passed.

## Spec ambiguities

1. **Start not in graph and invalid weight at the same time** (dijkstra, bellman-ford, zero-one-bfs). The spec says a missing start gives `{}` (or `{"negativeCycle":false,"dist":{}}`), and a bad weight gives `null`. It does not say which wins. The reference returns `null` (bad weight first), because the graph is invalid for the algorithm whatever the start. Verdict: spec ambiguous. The random inputs did not hit this combination, so the gate cannot tell the two readings apart. The spec should state the order.
2. **Empty rows in grid input.** A trailing `/` or an empty line gives a row of length 0. The spec says unequal row lengths are invalid, so the reference returns `null`. That reading is consistent with the spec, but the spec does not mention empty rows. Suggest adding one sentence.
3. **Path tie-breaks in astar-grid.** The spec fixes the exact path through the A* rule. A correct shortest path with different tie-breaks is therefore rejected by the reference. This is what the spec asks for, but it is stricter than "valid and optimal". Verdict: consistent with the spec. Mentioned only so the lesson text can say the path is the one A* gives.
4. **Off-grid moves in the A* pseudocode.** The pseudocode says "skip it if it is a wall or closed" and leaves off-grid out. The conventions cover off-grid. Harmless, but the pseudocode could say "off the grid, a wall or closed".

## Spec factual review

Worked examples were re-derived by hand for all 13 algorithms. All are correct:
- dfs: `["A","B","D","C","E"]`;
- connected-components: three components;
- bipartite: colour0 `[A,C]`, colour1 `[B,D]`;
- cycle-directed: `A,B,C,A`;
- topo-kahn: `A,B,C,D`;
- topo-dfs: finish list D,B,C,A, reversed `A,C,B,D`;
- dijkstra: B 3, C 2, D 8 (the undirected edge `B-D 5` is used from B);
- bellman-ford: C 2 after the `B-C -2` relaxation;
- floyd-warshall: row A `[0,3,7]`;
- astar-grid: the settling order (0,1), (0,2), (1,2), G gives the stated route;
- grid-bfs: the queue order gives the stated left-side route;
- flood-fill: 5 cells, `["SF#","FF#","#FF"]`;
- zero-one-bfs: D at distance 2.

Other statements checked: name ordering (`B` < `a`, `10` < `9`) is plain code-unit order; the grid neighbour order is down, left, right, up; "Infinity is null". All correct.

Summary and complexity text: **not reviewed.** The spec does not contain them, and the catalogue holds only ids, names, skills and views. Reviewing them needs `site/algos/graphs-paths.js`, which this audit was not permitted to open. A reviewer with access to the JavaScript should check the `summary` and `complexity` fields against the spec.

## Counts

- Algorithms: 13 (8 REF, 5 CHECK).
- Gate: 390 random comparisons, 52 tests, 6,789 frames, 0 disagreements.
- Scratch cross-checks: about 4,300 checks. All disagreements flagged in scratch came from harness errors, listed above.
- Spec ambiguities: 4. Spec factual errors: 0.

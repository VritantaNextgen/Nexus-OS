# Algorithm check: graphs-advanced

Validator: independent Python references in `tools/algo_ref/graphs-advanced.py`, written from `docs/algo_specs/graphs-advanced.md` and `docs/algo_catalogue.json` only. The JavaScript (`site/algos/graphs-advanced.js`) was not opened or read; it was only run through `tools/verify_algos.py`.

## Result

- Algorithms checked: 12 (all catalogue entries in group `graphs-advanced`).
- Verifier run: `python3 tools/verify_algos.py --files graphs-advanced.js` printed `PASS (node half)` and `PASS`. It reported 12 algorithms, 55 tests, 360 random runs, and 452 reference comparisons.
- Disagreements: 0. No verdicts were needed, and the JavaScript was not touched.

## Reference method per algorithm

| Id | Kind | Independent method |
|---|---|---|
| prim | CHECK | Replays the spec's cut-edge order (least weight, then outside, then inside node). Checks the edge list matches exactly, that it is a spanning tree of the start's part, and that the total equals a brute-force minimum spanning tree weight. |
| kruskal | CHECK | Replays the spec's sort and union-find order and compares the kept list exactly. Checks the forest size and that the total equals a brute-force minimum spanning forest weight. |
| tarjan-scc | REF | Reachability sets from a plain search from every node. Two nodes share a component when each reaches the other. |
| kosaraju | REF | Warshall transitive closure on a boolean matrix (a different method from the search above). |
| bridges-articulation | REF | Remove each edge and count components (bridge when the count rises). Remove each vertex and count components of the rest (articulation when the count rises). |
| hierholzer | CHECK | Degree and connectivity decide whether an Euler trail exists (0 or 2 odd nodes, one piece). Where one exists, checks type, length, start and end labels, and that the trail uses every edge exactly once (multiset of pairs). |
| edmonds-karp | REF | Brute-force minimum cut over all s-t partitions (max-flow min-cut theorem). No augmenting paths. |
| min-cut | REF | Brute force over all s-t partitions. The value is the minimum cut capacity. The source side is the intersection of all minimum-cut source sides, which is the residual-reachable set of any maximum flow. Cut edges are read from the input arcs. |
| bipartite-matching | CHECK | Validates each pair (left to right, is an edge, no repeats, sorted by left). Checks size against a brute-force maximum matching (exhaustive assignment of left nodes with pruning) and checks maximality. |
| greedy-coloring | CHECK | Validates the colouring (all nodes present, positive whole colours, no adjacent clash), then replays the greedy order and compares colours and count exactly. |
| held-karp | REF | Brute force over every visiting order of the other towns. A missing edge makes that order invalid. Two-node graphs give twice the edge weight, as the spec says. |
| hamiltonian-path | CHECK | If a path is returned: checks it visits every node once along edges. If null: exhaustive search over all node orders to confirm no Hamiltonian path exists. |

## Comparisons and checks run

- Verifier: 452 reference comparisons (55 tests and 360 random runs, as reported above).
- Worked examples from the spec: all 12 examples in the spec were run through the reference or CHECK and matched, including the hand-derived results for Hierholzer, Held-Karp, Hamiltonian path, greedy colouring and bipartite matching.
- Min-cut source-side claim: the spec says the residual-reachable set is the same for every maximum flow. The claim was tested on 327 random small directed graphs, with 6 randomised augmenting-path runs each (1962 max flows in total). Every run gave the same value and the same source side as the reference. The claim also holds in theory: a residual-reachable set of any maximum flow is a minimum-cut source side, and it is contained in every other minimum-cut source side, so it is their intersection.
- Mutation tests: 9 deliberately wrong results (wrong Prim order, wrong Prim total, a cycle kept by Kruskal, a missing edge in an Euler trail, a null for an Euler trail that exists, a non-maximum matching, a colouring clash, a Hamiltonian path that misses a node, and a null where a Hamiltonian path exists) were all rejected by the CHECKs.
- Degenerate inputs: empty graphs (bridges, Tarjan, matching, Euler), two-node Held-Karp, zero-capacity arcs on the source side, source equal to sink, disconnected Euler input, self-loops, and disconnected Kruskal forests. All gave the answer the spec defines.

## Spec review (summaries, complexity, pseudocode)

The spec file (`docs/algo_specs/graphs-advanced.md`) does not contain `summary`, `complexity` or pseudocode text. Those live in the JavaScript, which this validator did not read as instructed. So no factual review of them was done, and no errors are reported for them. The spec's own worked examples were checked by hand and are correct.

Spec wording notes (not errors; the results are still fully determined):
- Edmonds-Karp convention 3 says "Finish scanning the neighbours of the node being dequeued, then stop the search". It is clear enough, and the total does not depend on this choice.

## Files

- Reference: `/home/claude/nexus-os/tools/algo_ref/graphs-advanced.py`
- Scratch and self-tests: `/tmp/algo-graphs-advanced-validator/selftest.py`
- Audit: `/home/claude/nexus-os/docs/audit/algo-check-graphs-advanced.md`

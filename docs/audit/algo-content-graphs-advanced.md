# Content review: graphs-advanced

Editor pass over everything a learner reads in `site/algos/graphs-advanced.js` (name, family, summary, complexity, pseudocode, input labels, preset labels, note strings). The spec `docs/algo_specs/graphs-advanced.md` was read in full. Its only item in `docs/audit/algo-check-graphs-advanced.md` is a wording note on Edmonds-Karp convention 3, which the audit judged clear; it is left unchanged. No logic, results, tests, `gen` functions or input keys were changed.

Gate after editing: `python3 tools/verify_algos.py --files graphs-advanced.js` prints `PASS (node half)` (12 algorithms, 55 tests, 6,609 frames, 360 random runs) and `PASS` (452 reference comparisons).

## Factual fixes (8)

| Algorithm | Before | After | Why |
|---|---|---|---|
| kruskal (summary) | union-find "answers the question ... quickly" | adds: "This lab keeps that structure simple, so it can be slower than the textbook version on large inputs." | Overclaim. The lab's union-find has no union by size and no path compression. |
| kruskal (complexity) | "O(E log E) for the sort, then almost constant work per edge" | adds the speed-ups the bound needs, and says "This lab uses neither, so a find can walk a long chain of parents" | The "almost constant" bound assumes union by size and path compression. The lab's `find` walks parents with neither. |
| tarjan-scc (summary) | low-link is "the smallest number it can reach by going down its subtree and then back up through nodes still on the stack" | "...then using one edge to a node that is still on the stack" | The definition allows one back or cross edge into the stack. "Back up through" is imprecise and suggests a walk up the tree. |
| bridges-articulation (summary) | "An articulation point is a node whose removal does the same" (splits into two pieces) | "...splits its connected part into two or more pieces" | Removing a cut vertex can leave more than two pieces. The bridge sentence (two pieces) stays as it was. |
| greedy-coloring (complexity) | "O(V + E) with sorted neighbour lists" | "O(V + E) for the colouring; the lab also sorts each neighbour list first, which adds O(E log E)" | The sort is part of the lab's code, and the bound should say so. |
| hierholzer (complexity) | "O(V + E)" | "O(V + E) with a pointer per node; this lab rescans each node's list from its start, so the worst case is O(V × E)" | `nb[v].find(...)` scans from the start of the list on every step, and repeated scans make the worst case O(V × E). |
| edmonds-karp (complexity) | "O(V × E²)" | adds: "with adjacency lists; this lab checks every node each time it dequeues one, so each search costs O(V²) and the worst case is O(V³ × E)" | The lab's BFS loops over every node for each dequeued node. The textbook bound assumes adjacency lists. |
| min-cut (complexity) | "O(V × E²) for the flow, plus O(V + E) to find the cut" | "O(V × E²) with adjacency lists for the flow (this lab is slower, see Edmonds-Karp), plus O(E log E) to list the cut" | Same BFS issue as Edmonds-Karp. The cut list is sorted, which costs O(E log E), not O(E). |

## Clarity fixes (3)

| Algorithm | Change | Why |
|---|---|---|
| prim (summary) | "Each step adds the lightest edge that keeps the tree connected" becomes "...that leaves the tree" | "Keeps the tree connected" is vague. The step adds an edge that leaves the tree. |
| tarjan-scc (first note) | Start note now says "Each node will show i (its number) and low (its low-link)." | The node labels `i=` and `low=` appear before anything defines them. |
| hamiltonian-path (summary) | "No known method solves every case quickly" becomes "Finding one is NP-complete, so no known method is fast on every graph. Keep the graph small." | Names the actual complexity class instead of a vague claim. |

## Pseudocode line index fix (1)

| Algorithm | Frame | Before | After | Why |
|---|---|---|---|---|
| tarjan-scc | "Follow v to w. w is new, so visit it." | line 3 (`for each out-neighbour w`) | line 4 (`if w is unvisited: visit(w); ...`) | The note describes the unvisited branch. |

## Checked and left unchanged

- Prim: plain-scan complexity (O(V × E)) and binary-heap complexity (O(E log V)) are both stated correctly, and the lab's plain scan is labelled.
- Kosaraju: the two-pass description, the reversed-edge second pass and the O(V + E) bound are correct.
- Bridges: the low-link definition (down the subtree, then at most one back edge) and the two cut tests (`low[w] > num[v]` for bridges, `low[w] >= num[v]` for non-root articulation points) are correct.
- Hierholzer: the odd-degree condition (0 or 2 odd nodes, connected) and the "read backwards" rule are correct.
- Edmonds-Karp: "fewest arcs" from BFS and the residual "cancels flow" step are correct.
- Min-cut: the max-flow min-cut statement and the reachable-set source side are correct.
- Kuhn's matching: the augmenting-path description and the "maximum when every left node has been tried" claim are correct.
- Greedy colouring: "never gives two neighbours the same colour" and "finding the fewest colours is hard in general" are correct.
- Held-Karp: O(V² × 2^V) time and O(V × 2^V) space are correct for the table in the lab.
- Hamiltonian path: O(V × V!) worst-case time is correct for trying every ordering.

## Counts

- Factual fixes: 8 (text), plus the complexity disclosures above.
- Clarity fixes: 3 (text).
- Pseudocode index fixes: 1.
- Spec edits: none. The one audit wording note was judged clear and left as is.
- Learner-facing text fields edited: name 0, family 0, summary 5 (kruskal, tarjan-scc, bridges-articulation, prim, hamiltonian-path), complexity 5 (kruskal, greedy-coloring, hierholzer, edmonds-karp, min-cut), pseudocode 0, notes 1 (tarjan-scc), input labels 0, preset labels 0.

## Files

- `/home/claude/nexus-os/site/algos/graphs-advanced.js` (text fields, one frame line number)
- `/home/claude/nexus-os/docs/audit/algo-content-graphs-advanced.md` (this file)

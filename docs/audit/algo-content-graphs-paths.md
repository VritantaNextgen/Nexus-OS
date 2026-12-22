# Content review: graphs-paths

Editor pass over everything a learner reads in `site/algos/graphs-paths.js` (name, family, summary, complexity, pseudocode, input labels, preset labels, note strings) and the prose of `docs/algo_specs/graphs-paths.md`. No logic, results, tests, `gen` functions or input keys were changed.

Gate after editing: `python3 tools/verify_algos.py --files graphs-paths.js` prints `PASS (node half)` (13 algorithms, 52 tests, 6,789 frames, 390 random runs) and `PASS` (481 reference comparisons).

## Factual fixes (4)

| Algorithm | Before | After | Why |
|---|---|---|---|
| dijkstra (summary) | "when all edge weights are whole numbers of 0 or more" | "It needs every edge weight to be 0 or more (this lab uses whole numbers)" | Whole numbers are a lab choice, not a property of Dijkstra. The rule is non-negative weights. |
| floyd-warshall (complexity) | "Requires: weights of 0 or more in this version" | "Lab limit: weights of 0 or more; the method itself also allows negative weights when there is no negative cycle" | Floyd-Warshall does not need non-negative weights. The lab rejects negatives, and the wording now says so. |
| astar-grid (summary) | "A good guess means fewer cells are explored than plain Dijkstra would need." | "A good guess often means fewer cells..." | Overclaim. A good heuristic reduces work in typical cases; it is not guaranteed. |
| zero-one-bfs (complexity) | "Time: O(V + E)" | "O(V + E) with a true deque; this lab uses a plain array, so each push to the front costs up to O(n)" | The lab uses `unshift`, which is O(n) on a JavaScript array. The stated bound needs a real deque, and the learner should know the gap. |

## Clarity fixes (6)

| Algorithm | Change | Why |
|---|---|---|
| dijkstra (summary) | "unsettled" is now defined ("one whose distance is not yet final") and "settled" is introduced before use. | Terms were used before they were defined. |
| dijkstra (complexity) | Label now says "the plain scan this lab uses". | Makes explicit which of the two bounds the lab's code achieves. |
| dijkstra (note) | "has the smallest unsettled distance ... so it is final" becomes "has the smallest distance among unsettled nodes ... so that distance is final". | Says why the distance is final, not just that it is. |
| bellman-ford (summary) | "try to shorten its head through its tail" becomes "for an edge from u to v, check whether going through u gives v a shorter distance, and if so keep the shorter one". | "Head" and "tail" were unexplained. |
| topo-kahn (complexity) | "Cycle: detected: fewer nodes placed than exist" becomes "Cycle: found when fewer nodes are placed than exist". | Removes the second colon, which read as a stray separator. |
| dfs (final note) | "Grey nodes cannot be reached." becomes "Unreached nodes are not connected to the start." | The note referred to a colour the legend does not name. |

## Pseudocode line index fixes (4)

Frames must light the pseudocode line the note describes. Four frames lit the wrong line. Only the integer `line` argument changed; the pseudocode text is unchanged.

| Algorithm | Frame | Before | After | Why |
|---|---|---|---|---|
| cycle-directed | "v is black (finished), so skip the edge" | line 3 (`for each out-edge`) | line 6 (`else skip v (it is black)`) | The note describes the skip branch. |
| cycle-directed | "u has no more out-edges ... colour it black and return" | line 6 | line 7 (`u has no more out-edges ... pop it, return`) | The note describes the finishing step. |
| topo-dfs | "v is black (finished), so skip the edge" | line 3 | line 6 | Same reason as cycle-directed. |
| topo-dfs | "u is finished: colour it black and add it to the finish list" | line 6 | line 7 (`colour u black, append u to finish`) | Same reason as cycle-directed. |

## Spec edits (`docs/algo_specs/graphs-paths.md`)

Resolves the four ambiguities in `docs/audit/algo-check-graphs-paths.md`:

1. **Invalid input and a missing start node (dijkstra, bellman-ford, zero-one-bfs).** Added a rule: an invalid weight or grid wins, and the result is `null`. The weight check runs before the start check. This matches the code and the reference.
2. **Empty rows in grid input.** Added a sentence: a trailing `/`, a double `//`, or an empty grid gives a row of length 0 (or no rows), so the input is invalid and the result is `null`.
3. **Off-grid moves in the A* pseudocode.** The pseudocode now reads "if v is off the grid, a wall or closed: skip", matching the convention text.
4. **Path tie-breaks in astar-grid.** Left as written. The spec already fixes the exact path through the A* rule, and the lesson text says the path is the one A* gives. No change needed.

The matching pseudocode line in `site/algos/graphs-paths.js` (astar-grid `code`) was updated to the same wording, so the learner-facing text and the spec agree.

## Left unchanged (and why)

- All other summaries and complexity lines were checked against the textbook bounds (BFS and DFS O(V+E), Dijkstra with a heap and non-negative weights, Bellman-Ford O(VE) and negative cycles, Floyd-Warshall O(V³), A* optimal under an admissible heuristic). They are correct as written.
- The lab's A* open list is scanned on every step. The complexity line already says so ("this lab scans its open list, so it is slower"), so no change.
- Bipartite-check's summary says a conflicting edge means "the graph has an odd cycle". That is correct: a conflict in a BFS two-colouring implies an odd cycle.
- The cycle-directed, topo-kahn and topo-dfs summaries match the three-colour and in-degree methods.

## Counts

- Factual fixes: 4 (text) plus 0 code-logic changes.
- Clarity fixes: 6 (text).
- Pseudocode index fixes: 4.
- Spec ambiguities resolved: 3 (item 4 needed no change).
- Learner-facing text fields edited: name 0, family 0, summary 3, complexity 4, pseudocode 1 (astar `code` line), notes 2 (dijkstra, dfs), input labels 0, preset labels 0.

## Files

- `/home/claude/nexus-os/site/algos/graphs-paths.js` (text fields, frame line numbers in 4 frames)
- `/home/claude/nexus-os/docs/algo_specs/graphs-paths.md` (invalid-input order, empty rows, A* off-grid pseudocode)
- `/home/claude/nexus-os/docs/audit/algo-content-graphs-paths.md` (this file)

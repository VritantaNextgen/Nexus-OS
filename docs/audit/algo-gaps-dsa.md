# Algorithm catalogue audit: dsa domain

Scope: the "dsa" domain rows of `/home/claude/nexus-os/docs/algo_catalogue.json`.

## Source coverage and limits

- Read in full: GeeksforGeeks DSA tutorial topic list (GfG).
- Not readable during this run (fetch permission timed out or was refused): VisuAlgo, cp-algorithms.com index, Wikipedia "List of algorithms", NeetCode roadmap. WebSearch returned link lists only, no usable content.
- Every other source tag below (CLRS, Sedgewick, Skiena, cp-algo, Eng) reflects general knowledge of those references, not a page read in this run.
- Because only one source was read, "must" is provisional. Re-check the must rows against the blocked sources before the catalogue is changed.

Source tags: GfG = GeeksforGeeks DSA list (read). CLRS = Introduction to Algorithms (memory). Sed = Sedgewick, Algorithms (memory). Skiena = Algorithm Design Manual (memory). cp-a = cp-algorithms.com (memory). Eng = standard engineering practice (memory).

## 1. Missing algorithms

### Must

| id | name | skill | view | priority | sources |
|---|---|---|---|---|---|
| graph-representation | Graph representation: adjacency list and adjacency matrix | dsa.graphs | graph | must | GfG, CLRS, Sed, Skiena |
| undirected-cycle | Cycle detection in an undirected graph (DFS parent or union-find) | dsa.graphs | graph | must | GfG, CLRS |
| queue-ops | Queue enqueue and dequeue (FIFO) | dsa.linear | array | must | GfG, CLRS, Sed |
| singly-linked-list | Singly linked list insert, delete and search | dsa.linear | graph | must | GfG, Sed, Skiena |

### Should

| id | name | skill | view | priority | sources |
|---|---|---|---|---|---|
| dynamic-array-resize | Dynamic array: doubling and amortised O(1) append | dsa.complexity | array | should | CLRS |
| comparison-sort-lower-bound | Comparison sort lower bound (decision tree, n log n) | dsa.complexity | tree | should | CLRS, Skiena |
| master-theorem | Master theorem for divide-and-conquer recurrences | dsa.complexity | table | should | CLRS |
| binary-search-on-answer | Binary search on the answer (monotone predicate) | dsa.complexity | array | should | GfG, Skiena |
| timsort | Timsort (run detection and galloping merge) | dsa.sorting | array | should | Eng |
| introsort | Introsort (quicksort, heap fallback, insertion for small runs) | dsa.sorting | array | should | Eng |
| inversion-count | Counting inversions with merge sort | dsa.sorting | array | should | GfG, CLRS |
| largest-rectangle-histogram | Largest rectangle in a histogram (monotonic stack) | dsa.linear | array | should | GfG |
| doubly-circular-list | Doubly and circular linked lists | dsa.linear | graph | should | GfG |
| universal-hashing | Universal hashing (random hash family) | dsa.hashing | array | should | CLRS |
| manacher | Manacher's algorithm (all palindromic radii in O(n)) | dsa.hashing | array | should | cp-a |
| multi-source-bfs | Multi-source BFS (rot-oranges style spread) | dsa.graphs | grid | should | GfG |
| shortest-path-dag | Shortest paths in a DAG (topological order relaxation) | dsa.graphs | graph | should | CLRS |
| stable-matching | Stable matching (Gale-Shapley) | dsa.paradigms | table | should | GfG, Skiena |
| jump-game | Jump game: greedy reachability | dsa.paradigms | array | should | GfG |
| optimal-bst | Optimal binary search tree (interval DP) | dsa.paradigms | table | should | CLRS |
| gray-code | Gray code generation (reflect-and-prefix) | dsa.paradigms | array | should | GfG |
| euler-totient | Euler's totient via sieve | dsa.paradigms | table | should | GfG, cp-a |
| max-subarray-dc | Maximum subarray by divide and conquer | dsa.paradigms | array | should | CLRS |
| strassen | Strassen matrix multiplication | dsa.paradigms | table | should | CLRS |
| fft | Fast Fourier transform (recursive Cooley-Tukey) | dsa.paradigms | array | should | CLRS |
| matrix-exponentiation | Matrix exponentiation for linear recurrences | dsa.paradigms | table | should | cp-a |

Total: 4 must, 22 should.

Notes on the should rows: timsort and introsort are the production sorts in common standard libraries, so they are worth a row even though they are not in the textbook lists. Strassen, FFT and optimal BST are in CLRS but may be dropped if the catalogue is limited to interview and course staples.

## 2. Catalogue entries to fix

Names and grouping

1. `bst-insert` is in group `examples`, but group `trees` has search and delete only. Move it into `trees` so the group is complete.
2. Group `search` mixes non-search algorithms: `two-pointer-pair-sum`, `sliding-window`, `kadane`, `prefix-sums`, `majority-vote`. Regroup them under a two-pointer, window or linear group.
3. `kadane` has skill `dsa.paradigms` and sits in `search`. It is a DP-style scan and belongs in `dp`.
4. Group `greedy-dc` holds backtracking and recursion rows: `subsets`, `permutations`, `combination-sum`, `sudoku`, `maze-backtracking`, `tower-of-hanoi`. Rename the group or move these rows into a backtracking group.
5. `held-karp` is dynamic programming but has skill `dsa.graphs`. Consider `dsa.paradigms`.
6. `hamiltonian-path` is a backtracking search. It is in `graphs-advanced`, which is acceptable, but a cross-link to `permutations` would help.

Skills that do not fit the content

7. All search algorithms, including binary search and the square-root methods, use skill `dsa.complexity`. There is no search skill in the allowed list. The mapping is workable but the label misleads.
8. `newton-sqrt` and `horner` use `dsa.complexity`. They are numerical methods. Use `dsa.paradigms`, or add a numerics skill if the list can grow.
9. All string algorithms (`naive-match`, `kmp`, `rabin-karp`, `horspool`, `z-algorithm`, `longest-palindrome`, `anagram-check`, `aho-corasick`, `suffix-array`) use `dsa.hashing`. There is no strings skill. Flag for a skill decision.
10. `suffix-array` is string indexing, not hashing, even under the skill above.

Views that do not fit

11. `sieve` uses view `grid`. The sieve is a 1-D array.
12. `karatsuba` uses view `tree`. A table or array would be clearer.
13. `closest-pair`, `convex-hull`, `segment-intersection` and `point-in-polygon` use view `graph`. They are geometry on points. Accept only if the graph view draws point sets.
14. `linked-list-reverse` and `floyd-cycle` use view `graph`. Acceptable only if the graph view draws list nodes as a chain.

Duplicates and overlaps

15. `fast-power` (dsa.paradigms) and `modexp` (sec.crypto) are the same algorithm. Cross-link them or keep one.
16. `k-way-merge` (heaps) and `external-merge` (sorting) are the same idea. Cross-link them.
17. `external-merge` (sorting) and `external-sort` (db) overlap. Cross-link them.
18. `lcs` is in `examples`, while the `dp` group has no LCS row. Add it to `dp` or make the `examples` copy a link.
19. `bfs` (examples) and `grid-bfs` overlap. Keep `bfs` as the generic graph row and `grid-bfs` as the grid variant, and say so in both names.
20. `isqrt-binary` and `newton-sqrt` both compute square roots. Keep both but cross-link.

Out of dsa scope but noticed

21. `bit-count` (Kernighan) has domain `prog`, but it sits in the dsa `math-geometry` group. Check that it is listed under the right domain.
22. `consistent-hashing` has domain `swe` and sits in the dsa `hashing` group. Fine, but it should show the domain label.

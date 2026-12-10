# Beginner test: Algorithms (dsa), 8 skills

Method (AUDIT_BRIEF, Team B): read each skill in curriculum order as a complete beginner. For each skill I read its title `t`, `aha`, the three `mis` items, the hook, every lesson caption (`t:` and `x:`) in order, and the breakout text. Quotes are exact. Scale: 5 = followed every step with no help; 1 = lost at the first caption.

Source files: `data/curriculum_graph.json` (nodes `dsa.*`), `site/lessons/dsa.js` (text extracted by running the file with a stubbed `NX.register`).

## dsa.hashing: Hashing & hash tables (3/5)

- Undefined terms: "key" (used from step 1; never defined as a key paired with a value), "bucket" (step 2 says "bucket index", step 5 "buckets", never defined), "character codes", "hash" (the thing the function returns is never named), "chain", "rehash", "O(1) on average" (the average-case idea is never said), "worst case" (in a misconception only).
- First lost: "The hash function walks the letters of the key and mixes their character codes into one number." "Mixes" is the whole algorithm and is never shown. I cannot tell whether it adds, multiplies or does something else, and "character codes" is undefined.
- Missing: a worked example (hash of "cat" into 8 buckets, with the arithmetic); a definition of key and value; a statement of what the bucket stores (keys only, or keys and values); a contrast with scanning a list; real uses (dictionaries, sets, caches); a reason for the 0.75 threshold.
- Three questions nothing answers:
  1. Does a bucket hold only keys, or keys and values?
  2. Why 0.75, and what would 0.9 cost?
  3. Do two runs of the same program always put a key in the same bucket?

## dsa.complexity: Big-O & growth rates (3/5)

- Undefined terms: "log₂ n" (the logarithm is never defined), "merge sort" (used in step 2, but merge sort is taught only in dsa.sorting, which comes later in the curriculum), "rounds", "growth term", "constant", "wall" and "square" (metaphors for the three piles), "the chart" (step 3 says "The chart plots the size of all three piles", but no chart is described in the text).
- First lost: "Merge sort halves the list until every piece holds one item, which takes log₂ n rounds, and each round touches all n items." Merge sort, the logarithm and "round" are all unexplained, and the first of them is taught several skills later. Step 1 was clear; the reader is lost at the first use of log.
- Missing: a small table of step counts for n = 8, 16, 32 and 1,000 across the three piles, so the chart is not needed to follow; a one-sentence definition of logarithm ("how many times you can halve before reaching 1"); a note that "steps" are not seconds, with an example where a constant matters; a real-world use (choosing a search for a list of a million items); a reference to the chart the caption describes.
- Three questions nothing answers:
  1. How many halvings does 1,000 take, and why is that about 10?
  2. When is a hash lookup, which is O(1), slower than scanning a short array?
  3. Is O(n log n) noticeably faster than O(n) for a real program?

## dsa.linear: Arrays, linked lists, stacks & queues (3/5)

- Undefined terms: "splice" and "splicing" (the aha uses it, the caption says "writes just two pointers" but never defines the operation), "head" (first used in step 2), "tail pointer" (step 4), "locality" (aha), "cache lines" and "fetches memory" (step 5 relies on a cache the lesson never introduces), "null" (breakout), "leaks" (breakout).
- First lost: "To reach item i you follow i next pointers from the head: O(n)." "Head" is never defined and the caption does not say where it is stored, so I cannot draw the first step of the walk. The treasure-hunt picture in the hook is clear, but the caption's vocabulary is not.
- Missing: a table of operations (index, insert at front, insert at end, search) for arrays and for linked lists, side by side; a definition of head and tail; a one-sentence description of a cache line in plain words; real uses (undo history is a stack, a print queue is a queue); a plain statement that "stack" and "queue" are rules, with the words LIFO and FIFO defined.
- Three questions nothing answers:
  1. Why does a queue need a tail pointer, but a stack does not?
  2. Which should I use for a list that is mostly added to at the end?
  3. How do I tell whether my language's built-in list is an array or a linked list?

## dsa.trees: Trees, BSTs & balancing (AVL, red-black) (2/5)

- Undefined terms: "binary tree", "subtree" (first used in step 1), "node" (first used in step 4, "one node lean"), "height" (step 2), "level", "balanced", "AVL" (named, never explained), "rotation" (described by its effect, not defined), "middle key", "red-black" (in the title, never taught in any caption), "log₂ n" (step 5).
- First lost: "everything in its left subtree is smaller and everything in its right subtree is larger." The hook's "smaller keys hang to the left" is friendly; the caption switches to "subtree" with no definition, and the reader must guess that a subtree is a node plus all of the nodes below it.
- Missing: the starting tree. Step 4 says "Two more keys, 84 and 88, make one node lean" without showing which keys were already in the tree, so I cannot see which node leans. Also missing: definitions of node, subtree and height; a worked insert of five numbers into an empty tree; a red-black lesson (the title promises it); a real use (sorted maps and sets in standard libraries).
- Three questions nothing answers:
  1. Which node leans in step 4, and what keys were in the tree before 84 and 88?
  2. How is red-black different from AVL, and when would I pick it?
  3. How is "smaller" decided for words, or for objects I wrote myself?

## dsa.heaps: Heaps & priority queues (3/5)

- Undefined terms: "priority queue" (in the title only; no caption defines it, and the hook talks about a knockout tournament), "slot" (used in step 1 for array positions), "root" (never used, so the top of the pyramid is never named as the root), "parent" and "children" (described by formula only), "partial order" (step 2), "sift up" and "sift down" (described, not defined), "log₂ n" (step 5).
- First lost: "The children of slot i are slots 2i + 1 and 2i + 2, and its parent is (i − 1) / 2 rounded down." The caption never says that the top is slot 0. The formula starts from nowhere, and "slot" is not defined. Nothing ties the numbers to the pyramid picture.
- Missing: a sentence stating that the top is slot 0; a seven-item array printed beside its tree, so the formula can be checked; a plain definition of a priority queue ("take the most important item, not the oldest"); a real use (task schedulers, and the graph search taught later); a table of insert and pop costs; a reason a sorted array is not used instead.
- Three questions nothing answers:
  1. Why is the top slot 0 and not slot 1?
  2. Can a heap give me the second-smallest value quickly?
  3. Why not keep a sorted array, which also gives the minimum at once?

## dsa.sorting: Sorting & divide-and-conquer (2/5)

- Undefined terms: "partitions" (step 3, explained only by the sides it produces), "comparison sort" (aha), "depth" (step 4), "n!" and "log₂ n!" (step 5, no factorial is defined), "one comparison can at best halve the orders still possible" (an information argument with no setup), "counting sort" (named, its method is not shown), "stable" and "stable sort" (only in a misconception; never explained anywhere), "worst case" (breakout), "divide-and-conquer" (title only).
- First lost: "When pivots land near the middle, the depth of this recursion is about log₂ n, and quicksort also does about n log n comparisons." "Depth" and "log₂ n" are both unexplained, and the sentence says quicksort is fast only when pivots land near the middle, without saying what happens otherwise. The breakout answers that later, but the caption does not set it up. Step 5 is harder still, with n! and log₂ n! and no setup.
- Missing: a four-card trace with the comparisons shown; a definition of stable with a two-card example; a plain-words statement of the n log n floor (you need roughly log₂ of the number of possible orders); a real use; an explanation of why counting sort needs a small key range.
- Three questions nothing answers:
  1. What does "stable" mean, and when does it change the result?
  2. Why is quicksort the usual choice if its worst case is n²?
  3. When can counting sort be used, and what does it need about the keys?

## dsa.graphs: Graphs: BFS, DFS, Dijkstra & A* (2/5)

- Undefined terms: "frontier" (step 1, the central word of the lesson, never defined), "settle" and "settled" (step 1 uses the verb before step 5 says "Settled means final"), "unsettled neighbours", "tentative distance", "heuristic" (step 4 describes it as "a guess of the distance left" but never names it), "never overestimates" (why this matters is never said), "admissible" (in the tester file only, not in captions), "weight" (in the breakout), "Bellman-Ford" (named in the breakout, never explained), "depth-first search" (named in brackets).
- First lost: "Every search runs the same loop: take a place off the frontier, settle it, and put its unsettled neighbours on the frontier." "Frontier" and "settle" are used as known words. The sentence after it, "Only the rule for 'take next' changes.", is clear, so the lost point is the first word.
- Also confusing: "It finds the route with the fewest roads, which is not always the shortest." The caption does not say that "shortest" means shortest by road length, so the sentence seems to contradict itself.
- Missing: a four-line pseudo-code loop; a plain definition of graph (places as nodes, roads as edges, weights as lengths); a worked example with distances in the caption; a definition of heuristic and what an overestimate would break; one sentence on Bellman-Ford; a real use (route planning, game pathfinding, network routing).
- Three questions nothing answers:
  1. What goes wrong with A* if the guess overestimates the distance?
  2. What is Bellman-Ford, and when should I use it instead?
  3. On a map with road lengths, how can the fewest-roads route differ from the shortest route?

## dsa.paradigms: Greedy, dynamic programming & backtracking (2/5)

- Undefined terms: "backtracking" (in the title and a misconception, absent from every caption), "subproblem" (aha, never defined), "recursion" (step 2 says "as plain recursion" with no definition), "cell" (the ledger's cell is never named), "optimum" (misconception), "locally best step" (breakout), "memoization" (step 4 uses the name before it is linked to the "memo" in step 3, though the link is partly there).
- First lost: "The sure way: the fewest coins for an amount is 1 plus the best answer for (amount − c), tried for every coin c." No worked numbers come before the rule, so "best answer" and "amount − c" have to be taken on trust. The phrase "the sure way" also comes right after greedy without saying why greedy is not sure.
- Missing: a worked table for amount 6 with a coin set, so the recurrence can be checked; a definition of subproblem and of overlapping subproblems; a section on backtracking (the title promises it and nothing covers it, including what pruning means); moving the breakout example (coins 1, 3 and 4) before step 1, since it is the lesson's point; a real use (making change, scheduling).
- Three questions nothing answers:
  1. Where does backtracking fit, and what does pruning mean?
  2. How do I tell whether a problem has overlapping subproblems?
  3. Which coin sets are safe for greedy, beyond the examples given?

## Most common problem in dsa

All 8 skills use at least one term before any caption defines it. The worst cases are terms in the title or aha that no caption ever defines: priority queue, red-black, backtracking, stable, subproblem, frontier. The second most common problem is captions that point at a chart, table or example the text never shows ("the chart", "the table", "the starting tree" in dsa.trees, "the ledger" with no numbers in dsa.paradigms).

## Weakest five (by score; ties broken by concrete errors)

1. dsa.graphs (2): "frontier" and "settle" carry the lesson but are never defined; "fewest roads" vs "shortest" reads as a contradiction.
2. dsa.paradigms (2): backtracking is promised and absent; the recurrence has no worked numbers.
3. dsa.sorting (2): "stable" and n! are never explained; the lower-bound step has no setup.
4. dsa.trees (2): "subtree" undefined; the tree that "leans" is never shown; red-black is promised and absent.
5. dsa.complexity (3): merge sort and log₂ are used before the lesson that teaches merge sort; this is a prerequisite-order problem.

Scores 3 (not in the weakest five): dsa.hashing, dsa.linear, dsa.heaps.

## Cross-domain order note

dsa.complexity uses merge sort before the sorting skill teaches it. dsa.sorting's worst-case discussion depends on Big-O terms taught in dsa.complexity, which is in order.

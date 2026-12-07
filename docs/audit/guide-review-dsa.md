# DSA guide review (data/guides/dsa.json)

Method: read every topic in order as a motivated beginner. Each issue quotes the guide text. Checks: term use before definition, skipped steps, example outputs traced by hand, quick-check answers, and factual claims.

## Skill: dsa.complexity

Topics read: what-is-an-algorithm, counting-steps, linear-search, big-o-growth, dropping-constants, omega-theta, best-average-worst, space-complexity, amortized-analysis, two-pointers, exponential-and-np, practice-problem-solving.

Examples traced: all 12 outputs match their code. Quick-check answers are all correct.

Issues:

- **big-o-growth** (contradiction, fix needed). The body says "Halve 1,000: 500, 250, 125, 62, 31, 15, 7, 3, 1. That is 10 halvings". The listed sequence has 9 arrows, and the example prints `1000 9`. The learner sees a count of 10 next to a sequence that gives 9 and an output of 9. Pick one count and say why (real division gives about 9.97, so "about 10" is the honest phrase).
- **big-o-growth** (minor). The mistake line says "as the constants topic shows". The reference is to dropping-constants, so name the topic id or title.
- **counting-steps**. The phrase "its cost doubles with n" is ambiguous. It means "grows in proportion to n", not "doubles". The follow-on arithmetic ("2 seconds on 1,000 items ... about 2,000 seconds, nearly 35 minutes") is right but "nearly 35" should read "about 33".
- **linear-search**. The terms "best case", "worst case" and "average case" are used in the bullet list before the topic that defines them (best-average-worst). They are defined inline, so this is minor, but the learner meets the idea twice with different wording.
- **omega-theta**. The body says "The cases from the next topic", a forward reference. It is clear, but "case" and "bound" are only separated in this topic, so the learner needs to hold two new ideas at once.
- **what-is-an-algorithm**. "Correctness ... for every valid input" uses "valid input" without saying what makes an input valid. The empty-list mistake covers part of this, but say it once in the body.
- **best-average-worst**. Quicksort is used as the example of an average case ("O(n log n) on average but O(n²) on an unlucky input") before any sorting topic. Add a half-sentence saying what quicksort is, or use an example the learner already knows.
- **space-complexity**. In-place is defined as "using only O(1) extra memory", which is stricter than most texts. Quicksort is usually called in-place but uses O(log n) stack. Check the wording against the sorting chapter (quick-sort) so the two topics agree.
- **space-complexity** (minor). The body says summing recursively "in Python, fails near 1,000 levels by default". The example only sums 5 items, so the learner cannot see that failure. This is a claim the learner cannot check from the example.
- **two-pointers**. The justification ("Moving left right is right when the sum is too small because the old left value could only pair with something at most as big as right, and that already failed") is the hardest step in the topic and is one dense sentence. Add a small table for the target-8 trace, as the target-10 case has one. The target-8 walk is only given as prose and is hard to follow.
- **exponential-and-np** (undefined term). The first sentence uses "polynomial" ("n, n², n³ ... polynomial") before any definition. The terms list defines "exponential time" but not "polynomial time". Define it at first use.
- **exponential-and-np** (check). The check is correct (index 1, "A proposed answer can be checked in polynomial time"). The "why" calls the third option "the second-to-last choice", which is right, but the phrase is clumsy: say "the option that says NP problems need exponential time".
- **practice-problem-solving**. Step 4 says "it will not finish" for n = 1,000,000 with O(n²). That is an overstatement, since 10^12 steps takes hours, not forever. Use "will take far too long".
- **practice-problem-solving** (typo). The analogy reads "the same steps every flight stop you skipping the one that matters". It is garbled. It should read something like "the same steps on every flight stop you from skipping the one that matters".
- **practice-problem-solving** (dangling reference). The summary says "the quiz at the end of each skill checks that feel". No quiz is attached to this topic in the file. Remove the sentence, or point to the check.

Per-skill score (clarity, 1-5): **4**. The chapter is well built: a clear example, traced outputs, and good mistake notes. The problems are a broken count (big-o-growth), a few undefined words, and a couple of dense passages.

Biggest improvement: fix the "10 halvings" contradiction in big-o-growth and tie the count to the example output.

## Skill: dsa.linear

Topics read: arrays-contiguous, array-operations, dynamic-arrays, two-d-arrays, strings-as-data-structure, prefix-sums, sliding-window, singly-linked-list, linked-list-memory-and-locality, linked-list-operations, linked-list-variants, reversing-a-linked-list, cycle-detection, stack-lifo, queue-fifo, stack-applications, circular-queue, deque, monotonic-stack, adts-and-library-types, choosing-a-structure.

Examples traced: all outputs match their code, with one exception noted below (dynamic-arrays). Quick-check answers are all correct.

Issues:

- **choosing-a-structure** (factual error in table). The singly linked list row says "Insert/delete at end: O(n), or O(1) with tail". A tail pointer makes insert at the end O(1), but deleting the last node still needs the node before it, so delete stays O(n) in a singly linked list. Split the cell.
- **dynamic-arrays** (example does not match the text). The body says the array "allocates a new array about twice as big". The example prints `sys.getsizeof` values that are CPython-specific, and they go 4 to 8 to 16 to 24 slots (16 to 24 at size 17 is 1.5 times, not 2). The byte counts also change with Python version and platform, so a learner cannot predict the printed output from the text. Either show a capacity trace that doubles, or say the numbers come from CPython and are not fixed.
- **two-d-arrays** (wrong cross-reference). The text says "The next-but-one topic on memory locality explains why". The locality topic is linked-list-memory-and-locality, several topics later. Point to it by name.
- **two-d-arrays** (minor). The example is in C and uses `int *flat = &m[0][0]` pointer arithmetic, which the chapter never explains. A learner who does not know C pointers cannot follow the last two lines.
- **prefix-sums** (convention clash). The first paragraph asks for "the sum of items 2 to 5". Later, the half-open rule means `range_sum(2, 5)` is items 2, 3 and 4 (sum 10). The first question uses the other convention. Use the half-open wording from the start.
- **prefix-sums** (unexplained arithmetic). "With a million queries, that is the difference between a million steps and a trillion" does not follow from the setup. Naive queries on n items cost about n × q, and prefix sums cost about n + q. Show the two numbers for the same n and q.
- **sliding-window** (ok). Trace and example are correct. Only the variable-window code is shown in the same example as the fixed window, so the learner has to read two functions to see the variable form. Consider a short label.
- **deque** (jump). The body says the sliding-window maximum "(the monotonic stack topic follows) pops from both ends". That problem uses a monotonic deque, and the next topic (monotonic-stack) only covers the single-ended stack. Name the monotonic deque, or drop the reference.
- **linked-list-memory-and-locality** (example does not show the claim). The body says the array "can be 10 times faster in seconds" and that a cache miss is "about 100 times slower". The example only checks that the two sums match, and prints `True 19999900000`. It does not time anything, so the learner cannot see the speed claim. Add a `timeit` comparison or drop the claim.
- **linked-list-variants** (dubious claim). "It is why browsers keep history this way" is not a standard fact a learner can check. Remove it or cite it.
- **linked-list-variants** (missing edge case). The body gives "node.prev.next = node.next and node.next.prev = node.prev" as O(1) delete with no search, but this crashes when the node is the head or the tail (one of the pointers is null). The mistakes list does not mention this.
- **reversing-a-linked-list** (dubious claim). "It is used in undo logic" is an unsupported claim. Remove it.
- **singly-linked-list** (small mismatch). The check's answer says "About 500 hops", while its "why" says "You must follow 499 next pointers". Use the exact number in both places.
- **stack-applications** (mismatch). The mistake says "Popping the operands in the wrong order for `-` or `/`", but the example `postfix` handles only `+`, `-` and `*`. Either add `/` to the code or drop it from the mistake.
- **queue-fifo**, **cycle-detection**, **stack-lifo**, **circular-queue**, **monotonic-stack**, **adts-and-library-types**: traces, outputs and checks are correct. No issues beyond clarity notes. In **stack-lifo** the body says "A stack is not a memory layout" and then lists array and linked-list implementations; that is consistent but worth one sentence linking the two.
- **choosing-a-structure** (ok). The timing example is deterministic enough (deque beats list at the front at n = 20000), but the sample output is hardware-dependent and only shows `True`. Fine as a demo, but say that the exact timings vary.

Per-skill score (clarity, 1-5): **4**. Clear structure, correct traces, and the cache and ADT points are well made. The weak spots are one wrong table cell, one example whose output contradicts the text, and a few cross-references.

Biggest improvement: make the dynamic-arrays example match its doubling claim (or state that the numbers come from CPython), and fix the singly-linked-list delete cell in choosing-a-structure.

## Skill: dsa.hashing

Topics read: hash-functions, buckets-and-modulo, collisions-chaining, open-addressing, tombstones, load-factor-rehashing, hash-sets, hash-maps, good-hash-properties, bloom-filter, hash-vs-sorted-maps, hashing-in-practice, palindromes-anagrams, brute-force-substring-search, kmp, rabin-karp, boyer-moore, randomised-algorithms.

Examples traced by hand or run to confirm (bloom-filter, kmp, randomised-algorithms): outputs match. Quick-check answers are correct except the premise issue in load-factor-rehashing.

Issues:

- **load-factor-rehashing** (check premise contradicts the rule). The check says "A table with 16 buckets holds 13 entries and its threshold is 0.75" and then the "why" says "13 / 16 = 0.8125 is already close". But the chapter's own rule grows the table when the load passes 0.75, and 13/16 = 0.8125 is already past it. The 13th insert should have triggered growth, so this state cannot occur. Rewrite the premise as "holds 12 entries" (12/16 = 0.75, not over) so the next insert gives 13/16 = 0.8125.
- **tombstones** (example does not match the body). The body uses buckets 2, 3 and 4, all hashed to bucket 2. The example puts A, B, C at indexes 0, 1, 2 with the comment "all hashed to bucket 0", and its `find` scans from index 0 and ignores the hash. A learner cannot connect the code to the probe path described in the text. Start the scan at the hashed bucket.
- **open-addressing** (undefined term). The table row says "Double hashing (h + i × h2)" and the text says "step size from a second hash". `h2` is never defined, and the mistake about a step size sharing a factor with the bucket count appears without explanation. Give one line on what h2 is (for example, one minus h mod a prime).
- **kmp** (wrong description). The body says, for `abab` in `ababab`, "matches at 0 and, after a failure jump of j = 2, again at 2". The jump to j = 2 happens after a full match, not a failure. The code does `j = t[j - 1]` on a match. Say "after a full match".
- **kmp** (ambiguous fix). The mistake says "Forgetting to reset j after a full match". The code does not reset j to 0. It falls back to `t[j - 1]`. Resetting to 0 would miss the overlapping match the mistake describes. Replace "reset" with "fall back to the table value".
- **boyer-moore** (example and rule differ). The body describes the bad-character rule: the shift is set by the mismatched text letter. The example `horspool` shifts by `shift.get(text[i + m - 1], m)`, which is the letter under the pattern's last position, and it leaves out the last pattern letter from the table. That is the Horspool variant, which the body names before the example but never explains. Say the example is Horspool, or change it to the rule described in the body.
- **boyer-moore** (verified). The example output `([17], 15)` and `([10], 7)` are correct, and the 7-position skip for "S" in "HERE IS" is correct.
- **rabin-karp** (ok). The digit trace and both example outputs are correct, and the check's "why" is correct. Only note: the worked digits use base 10 and the code uses base 256. The text mentions both, but the learner has to connect them.
- **randomised-algorithms** (overgeneralised). The body says "repeating the test lowers the error: if one run is wrong with chance 1/4, ten independent runs are all wrong with chance (1/4)¹⁰". That figure only applies when you accept on any "yes" (a one-sided error, like the Bloom filter). For a two-sided Monte Carlo test, repeats need a majority vote, and the (1/4)¹⁰ figure does not apply. Name the one-sided case.
- **randomised-algorithms** (unclear reason). "n^n paths cannot divide evenly into n! orderings" is the whole justification for why the naive shuffle is biased, and a beginner cannot follow it. Add the n = 3 case: 3³ = 27 outcomes cannot split evenly over 3! = 6 orders (27/6 = 4.5).
- **randomised-algorithms** (rounding hides output). The example prints `round(4 * inside / N, 1)`, which gives `3.1`. The raw estimate is 3.1348, so the one-decimal rounding throws away the value the example is meant to show. Print the raw estimate, or round to two decimals.
- **hashing-in-practice** (mismatch). The two-sum trace says "found pair 2 and 7", but the example `two_sum` returns indices `(0, 1)`. Say that the function returns indices, or print the values.
- **hashing-in-practice** (overgeneralised). "Hash maps turn many O(n²) problems into O(n)" is true of the examples given, but it reads as a rule. Say "several" or name the problem types.
- **bloom-filter** (unsupported claim). "Browsers and caches use the same trick to check against lists of known bad addresses" has no source and no example. Name the system or drop it.
- **bloom-filter** (verified). The example output `True True / False False / 9 bits set of 64` is correct (confirmed by running it). The "about 10 bits per item with 7 hash functions gives roughly 1 percent" claim is correct.
- **collisions-chaining** (verified). The bucket assignments for cat, dog, owl and yak in 4 buckets (2, 0, 0, 3) and the example output are correct.
- **buckets-and-modulo**, **hash-functions**, **hash-sets**, **hash-maps**, **hash-vs-sorted-maps**, **palindromes-anagrams**, **brute-force-substring-search**: hand traces, outputs and checks are correct. No factual issues found. Clarity note for **hash-vs-sorted-maps**: the body says "Print the keys of a hash set of {3, 1, 2} and you may get any order". That is true, but in CPython small integers usually print in sorted order, so a learner who tries it will see sorted output and may not believe the warning. Use keys whose hashes are not in order, such as strings.
- **good-hash-properties** (ok). The bucket counts (1 for length-hash, 6 for multiply-by-31) and the key1/key2 values (3288498, 3288499) are correct. The "Four properties" list repeats "deterministic" from hash-functions. Acceptable.

Per-skill score (clarity, 1-5): **4**. The core ideas (buckets, chaining, probing, tombstones, load factor) are explained step by step with correct traces. The weak spots are one contradictory check premise, two examples that do not follow the text they illustrate (tombstones, boyer-moore), and some overgeneralised claims in randomised-algorithms.

Biggest improvement: make the tombstones and boyer-moore examples follow the same steps as their text (start the scan at the hashed bucket; use the bad-character rule the body describes), and fix the load-factor-rehashing check premise.

## Skill: dsa.trees

Topics read: tree-terminology, binary-tree-shapes, preorder-postorder, inorder-traversal, level-order, bst-insert-search, bst-delete, bst-lca-height-validate, avl-trees, red-black-trees, splay-treap-scapegoat, two-three-and-llrb, b-trees, tries, segment-trees, fenwick-tree, order-statistics, interval-and-kd-trees, skip-list.

Examples traced or run: all outputs match, except the illustrative code noted below (b-trees, interval-and-kd-trees). Verified by running: splay-treap-scapegoat (height 11), skip-list (True False / True). Check answers are correct in every topic.

Issues:

- **bst-insert-search** (height convention changes). **tree-terminology** defines height as "the number of edges on the longest path from a node down to a leaf", and its example `height` gives 0 for a leaf. Here the chain "height 7" and the example's `height` count nodes (a leaf is 1). The check says "in nodes", but the body never says the convention changed. A learner who uses the earlier definition gets 6 for the same chain. State the convention at the start of the topic, or use one convention throughout.
- **level-order** (mistake is wrong). "Adding children before visiting the node's turn comes: enqueue after you remove and visit, to keep levels in order." Enqueuing the children before or after the visit gives the same level order, so this is not a real mistake. The wording is also garbled. Remove it, or replace it with a real pitfall such as using a stack.
- **level-order** (wrong concept). The "Real uses" paragraph says level-order is for "finding the shortest path (fewest edges) to a node", and the summary says the same. A tree has exactly one path between two nodes (tree-terminology says so), so "shortest path" has no meaning here. The fewest-edges idea belongs to BFS on graphs (the graphs chapter). Remove it from this topic.
- **splay-treap-scapegoat** (unsupported claim). "used where access has locality, such as caches and network routing tables". No source or example supports the routing-table part. Name a real system or cut it.
- **splay-treap-scapegoat** (overstatement). "the shape is the same as a BST built from random insertion order". A treap has the same distribution of shapes as a random-order BST, not the same shape. Say "distributed like".
- **two-three-and-llrb** (example is a special case). The example says "simplified", and it only handles a leaf root. It shows three keys and never inserts into an internal node, so it does not demonstrate the general split algorithm the body describes. Show a fourth key, or a root split that adds a level.
- **two-three-and-llrb** (unsupported claim). "Real libraries tend to use the general red-black tree because it does fewer operations on delete." No source given, and the body does not explain why. Remove it, or say it is a common design choice.
- **b-trees** (example does not show a B-tree). The example prints a formula for levels and the result of `bisect.bisect(keys, 35)`. It never builds a node or searches one. `bisect` is not explained anywhere in the chapter. The line "levels binary-like" is also unclear. Either build a tiny B-tree search, or say the example only checks the height arithmetic.
- **b-trees** (capacity example). The text says capacity is "about 100 at the root, 10,000 at level 2 ... 100,000,000 at level 4". Those numbers assume each node has 100 children, but the rule given is "up to m - 1 keys" with "one more child than keys". Say "about 100 keys" or "about 100 children" explicitly.
- **segment-trees** (convention clash). The body defines a query as "from index `l` to `r`" and works the example as "sum of indexes 1 to 2" (inclusive). The code's `query(l, r)` uses half-open ("sum of a[l:r]"), and its check `query(1, 3)` gives 6, which is the same answer as the body. The prefix-sums topic also uses half-open. Pick one convention and say it in the body.
- **segment-trees** (layout mismatch). The body says "children of node i at 2i + 1 and 2i + 2", which is the 0-based heap layout. The code uses a bottom-up layout where leaves sit at indexes n to 2n - 1 and children are at 2i and 2i + 1. A learner who checks the body's indexes against the code will get the wrong children.
- **fenwick-tree** (verified). The block table, the prefix trace for i = 7, and the example output `28 12 / 14 / 38` are correct. The check (tree[12] covers 9 to 12) is correct.
- **order-statistics** (verified). Select(5) = 60 and rank(60) = 4 match the code. The example output `[20, ..., 80]` and `4 5 0` is correct. The body's rank procedure gives the same results as the code. No issue.
- **interval-and-kd-trees** (examples are linear scans). Neither example builds an interval tree or a k-d tree. Both use a loop over all items (`overlaps` and `nearest` use `min` over `pts`). So the example does not show the maximum-end skip rule or the axis-splitting search that the text describes.
- **interval-and-kd-trees** (undecided rule). The mistake says "decide whether [9,10] and [10,12] overlap", but the body never decides. The example uses strict inequalities, so touching intervals do not overlap. Say that rule in the body.
- **skip-list** (unclear count). "Four steps instead of six." The trace has two right moves (1 to 5, then 5 to 6) and two drops (level 2 to 1, level 1 to 0). Whether that is four, and what "six" counts, is not said. Name the count (right moves, or drops plus moves).
- **skip-list** (verified). The example output `True False / True` is correct (confirmed by running it). The claim that the expected height is about log₂ n levels is standard.
- **bst-delete**, **bst-lca-height-validate**, **avl-trees**, **red-black-trees**, **tries**, **inorder-traversal**, **preorder-postorder**, **binary-tree-shapes**, **tree-terminology**: traces, outputs and checks verified by hand. Verified facts: AVL bounds (about 1.44 log₂ n), red-black bound (2 log₂(n + 1)), AVL rotation example (80/84/88 gives in-order 80, 84, 88 and height 4 for the 9-key example), and the bst-delete outputs (`[40, 60, 70, 80]` with root 60). No factual error found.

Per-skill score (clarity, 1-5): **4**. The chapter builds from simple shapes to balancing and specialised trees, and most traces and examples are correct and easy to follow. The weak spots are the height convention change, a wrong mistake in level-order, several examples that do not match their text (segment tree layout, b-trees, interval/k-d examples), and a few unsupported claims.

Biggest improvement: state the height convention once (edges, as in tree-terminology) and make the segment-tree example use the same child indexes and query convention as its body.

## Skill: dsa.heaps

Topics read: priority-queue-adt, tree-in-array, heap-property, sift-up-down, build-heap, top-k-median, merge-k-sorted-lists, decrease-key-indexed-pq.

Examples traced or run: all outputs match. Run to confirm: build-heap (swap counts 735, 1485, 2938). Quick-check answers are correct.

Issues:

- **sift-up-down** (mistake does not match the code). "Forgetting that pop on a one-item heap must not try to sift. Check the length before moving the last value." The example's `pop` works on a one-item heap without a crash, so the bug it warns about does not occur here. Either drop it, or show the case where it fails. The example also has no guard for an empty heap, which is a real failure case that goes unmentioned.
- **decrease-key-indexed-pq** (wrong term). "Fibonacci heaps make decrease-key O(1) on average". The bound for Fibonacci heaps is amortized, not average. "Average" means over random inputs, which is a different idea. Use "amortized", as the amortized-analysis topic in the complexity chapter does.
- **decrease-key-indexed-pq** (example only covers the good case). The mistake says decrease-key with a larger number "needs sift down". The example's `decrease_key` always calls `_up`, so a larger value would be left in the wrong place with no error. Add a guard, or show what goes wrong.
- **build-heap** (example output is a random estimate). The example prints 735, 1485 and 2938 swaps. These depend on `random.seed(1)` and the `random.sample` algorithm, so a learner cannot predict them from the text. The point (about 0.73n swaps) is clear, so say that the exact numbers depend on the seed.
- **build-heap** (wording). "only the single root can move log n steps" is correct for heights, but the sentence before it ("Half of the nodes do nothing, a quarter move at most one step") is easier to follow if it says "nodes at height 1 move at most one step". Minor.
- **top-k-median** (verified). The `kth_largest` result 6 and the running-median rows (5, 3.5, 5, 3.5) match the code, and the two-heap table matches the body.
- **merge-k-sorted-lists** (verified). The trace table and the example output `[0, 1, 2, 3, 4, 9]` are correct.
- **heap-property** (verified). Both `is_heap` results and the sorted check match the output. The check's answer is correct: the second-smallest must be a child of the root. The "why" is correct, but there is no "trap" sentence, unlike the other checks.
- **sift-up-down** (verified). The insert trace (`2 4 3 8 5 7 6 1` to `1 2 3 4 5 7 6 8`) and the pop example output (`1 [2, 4, 3, 8, 5, 7, 6]`) are correct.
- **tree-in-array** (verified). The parent of slot 9 is slot 4 (`(9 - 1) // 2`), and the example output matches the table. No issues.
- **priority-queue-adt** (verified). The heapq example prints the three tasks in priority order, as shown. The table of costs is correct (the sorted array's O(1) pop assumes the best item is at the end).

Per-skill score (clarity, 1-5): **4**. The heap material is the clearest chapter so far: each operation is traced step by step, the array layout is explained from first principles, and the examples match the text. The problems are two mismatched mistake notes and a term ("average" for amortized) that is easy to fix.

Biggest improvement: make the sift-up-down and decrease-key mistakes match what the example code actually does (add the missing guards, or show the failure case).

## Skill: dsa.sorting

Topics read: stable-in-place, bubble-sort, selection-sort, insertion-sort, divide-and-conquer, merge-sort, quick-sort, quickselect, heap-sort, shell-sort, comparison-lower-bound, counting-sort, radix-sort, bucket-sort, hybrid-sorts, binary-search, binary-search-variants, other-searches.

Examples traced or run: all outputs match. Verified by hand: bubble, selection, insertion, shell (gap passes), counting and radix (pass tables), bucket (bucket contents), merge (merge table), quickselect (`k = 3` case), heap-sort (build and trace), binary-search (steps 2 and 1, and the 999999 case), interpolation (73, 1). The sorting examples were checked by hand, not run. Check answers are correct.

Issues:

- **merge-sort** (mistake overstated). "Splitting the array by copying slices at every level in a way that makes the cost O(n²)." Copying slices at each level costs n per level, so the total is still O(n log n). The O(n²) case comes from something else, for example repeatedly taking `a[1:]` off the front. Name that pattern instead.
- **stable-in-place** (garbled). "Java sorts objects stably and primitives with a different, unstable-friendly method." "Unstable-friendly" has no meaning. Say that Java uses a non-stable algorithm for primitives, where equal values are indistinguishable so stability does not matter.
- **stable-in-place** (vague table cell). The "maybe unstable" column header and the output `A2, A1, B2, B1` are presented as one possible result. The learner cannot tell which result a real unstable sort gives, so say "one possible unstable result".
- **hybrid-sorts** (overstatement). "A broken one can crash or loop." Python's sort does not loop forever with an inconsistent comparator. The result is an arbitrary order (and it can raise an error in some cases). The mistake says "It can crash or give nonsense", which is closer. Use one of these, and say which.
- **bucket-sort** (example does not follow the steps). Step 1 says "Create n empty buckets". With n = 6 values, the example uses 5 buckets (`int(x * 5)`), and the text says "Example with 5 buckets". This is a deliberate change, but the learner cannot see that the step-1 count is no longer n. Say "use 5 buckets here instead of n" in the example line.
- **binary-search-variants** (example not linked to the text). The body describes capacity 5 being too small and capacity 20 being enough, but the example uses weights `1` to `10` and days `5`, and its answer is 15. The learner cannot check the "5" and "20" against the example. Give the weights in the body, or drop the numbers.
- **binary-search-variants** (verified). `bisect_left` and `bisect_right` outputs (`1 4 4`) and the answer 15 for the shipping example are correct.
- **binary-search** (verified). The trace table, the outputs `(5, 2)`, `(-1, 3)` and `(999999, 20)`, and the off-by-one notes are correct.
- **other-searches** (verified). The interpolation example gives `(73, 1)`, which is correct (one probe), and the ternary-search example gives 37. The method table is correct.
- **comparison-lower-bound** (verified). The minimum comparisons (5, 16, 45, 8530) and n log₂ n values match the code output.
- **counting-sort** (verified). Counts `[1, 2, 0, 2]`, the start positions `(0, 1, 3, 3)` and the output `[0, 1, 1, 3, 3]` are correct.
- **radix-sort** (verified). All three pass rows in the trace match the code output.
- **shell-sort** (verified). The gap-4 and gap-2 results match the example output. The claim that Knuth's gap sequence gives about O(n^1.5) is the standard figure.
- **quick-sort** (verified). The partition `4 2 5 9 7` for pivot 5 is what the last-item (Lomuto) partition gives on `[4, 7, 2, 9, 5]`.

Per-skill score (clarity, 1-5): **4**. Each algorithm is introduced with a trace table and a runnable example, and the chapter explains why the lower bound and the hybrid sorts exist. The weak spots are one overstated mistake (merge-sort), one garbled sentence (stable-in-place), and two examples that do not connect to the numbers in their text (bucket-sort, binary-search-variants).

Biggest improvement: make the merge-sort mistake name the real O(n²) trap, and state the bucket count used in the bucket-sort example.

## Skill: dsa.graphs

Topics read: graph-terminology, graph-representation, bfs, dfs, connected-components, cycle-detection, topological-sort, dijkstra, bellman-ford, a-star, floyd-warshall, mst-concept, prim, union-find, kruskal, scc, max-flow, bipartite-matching-coloring, bridges-euler-hamilton.

Examples traced or run: all outputs match. Run to confirm: a-star (`length 15 pops 26`). Other outputs were traced by hand, including the Floyd-Warshall rows, the Kruskal and Prim totals, the union-find parent array, the bridge result and the matching. Check answers are correct except the wording noted in topological-sort.

Issues:

- **a-star** (misconception numbering). The text says "That is the third misconception", but no first or second misconception is labelled in this topic. The dijkstra topic says "That is the first misconception". Remove the number, or label the others.
- **a-star** (hard-coded infinity). The example uses `best.get(q, 99)` as "infinity". It works for this 8 by 5 grid, but a learner who copies it onto a bigger or weighted grid gets wrong results silently. Use `float("inf")`.
- **dijkstra** (two different graphs). The intro says "Take A to D with a direct road of length 10 and a three-road route A-C (1), C-B (2), B-D (1)". The trace uses a different edge set (A-B 4, A-C 1, C-B 2, B-D 1, C-D 5), which has no direct A-D road of length 10. Use one graph for both.
- **union-find** (wording does not match the code). The body says path compression means "during find, point every item you walk through straight at the root". The code does path halving (`parent[x] = parent[parent[x]]`), which points each item at its grandparent, not the root. Describe path halving, or change the code to full compression.
- **floyd-warshall** (example graph differs from the text). The text gives only A→B 3, B→C 1 and A→C 7. The code's distance matrix also has B→D 5 and C→D 2, which are not mentioned. The printed rows depend on those extra edges (for example, the row for A ends `[0, 3, 4, 6]`, where 6 comes from A→B→C→D). List all edges in the text.
- **topological-sort** (check wording overstated). The "why" says "The two missing vertices each wait on something in the cycle". A vertex that never reaches in-degree 0 may wait on a cycle vertex, or on a vertex that waits on the cycle (downstream of it). Say "wait, directly or indirectly, on a cycle".
- **bridges-euler-hamilton** (example covers part of the body). The body explains the articulation-point rule (`low[v] >= disc[u]` and the root rule), but the example only prints bridges. Add the articulation check, or note that the example is partial.
- **bridges-euler-hamilton** (verified). The example outputs `[('C', 'D')]` and `['C', 'D']` are correct: C-D is the only bridge, and C and D are the two odd-degree vertices.
- **kruskal**, **prim** (verified). Totals 6 and the picked edges match the text and the code. The Kruskal table is correct at every row.
- **mst-concept** (verified). The three candidate totals (6, 8, 8) and the cut example (`('B', 'C', 2)`) are correct.
- **bipartite-matching-coloring** (verified). `True False` and the matching `3 [('J1', 'W2'), ('J2', 'W1'), ('J3', 'W3')]` are correct when traced by hand. The body's table is one valid matching, consistent with the code.
- **max-flow** (verified). The three augmenting steps (2, 2, 1) give total 5, and the min cut (3 + 2) matches.
- **scc** (verified). The Kosaraju example output `[['A', 'B', 'C'], ['D', 'E']]` is correct when traced by hand.
- **bellman-ford** (verified). Pass 1 gives `0, 2, 5, 4` as shown, and the negative-cycle check prints `False`.
- **dijkstra** (verified). The trace table and `{'A': 0, 'B': 3, 'C': 1, 'D': 4}` are correct.
- **topological-sort** (verified). Kahn's example gives `['A', 'B', 'C', 'D'] True`.
- **bfs**, **dfs**, **connected-components**, **cycle-detection**, **graph-representation**, **graph-terminology**: traces, outputs and checks correct. No factual issues found.

Per-skill score (clarity, 1-5): **4**. The graph chapter is well ordered: one loop for BFS and DFS, then Dijkstra, Bellman-Ford and A* as variations on it. Most traces are complete. The weak spots are two examples whose graph does not match the text (dijkstra intro, floyd-warshall), a wording mismatch in union-find, and a stray misconception number in a-star.

Biggest improvement: use one graph per example, and make the floyd-warshall example's edges match the text.

## dsa.paradigms

Topics reviewed: recursion, classic-recursion, master-theorem, greedy, greedy-classics, huffman-coding, dp-concept, memoization, tabulation, coin-change, knapsack-01, kadane, lcs, lis, edit-distance, other-classic-dp, backtracking, backtracking-classics, branch-and-bound, tsp, gcd-lcm, sieve, modular-exponentiation, bit-manipulation, computational-geometry.

Issues:

- **master-theorem** (output does not match the stated formula). The example prints `n^2.0` and `n^0 log n`, which are not the forms the body uses. The body's recurrence omits the `+ n` term, so the printed T(8) = 32 does not match n log n = 24 for the same recurrence. Print the case number and the final bound in the body's notation, and include the `+ n` term in the formula the example evaluates.
- **greedy-classics** (unstated rule). The activity-selection example uses `s >= last`, so a meeting that starts exactly when the last one ends is accepted. The text never says whether touching intervals count. Add one sentence stating the rule.
- **backtracking-classics** (overstated claim). The body says brute force for 8-queens means "billions" of boards. 8^8 is about 17 million, so "billions" is wrong. The 2057-node count from the backtracking example is correct and can stay. Replace "billions" with "about 17 million".
- **backtracking-classics** (confusing mistake wording). The Sudoku item in the mistakes list is hard to parse on first read. Rewrite it as one plain sentence about undoing the last placement.
- **computational-geometry** (example does not match the text). The text describes a divide-and-conquer closest-pair method. The example code uses brute force over all pairs. Either implement the described method or say the example is brute force.
- **computational-geometry** (different points). The convex-hull example uses a point set that differs from the one in the body, so a learner cannot check the printed hull against the text.
- **computational-geometry** (collinear points). The turn test uses `<= 0`, which drops collinear points from the hull, but the text leaves collinear handling open. State the choice.
- **verified, no issues found**: tsp, gcd-lcm, sieve, modular-exponentiation, branch-and-bound (`220 12`), backtracking (27 steps), greedy and knapsack traces, memoization and tabulation outputs.

Per-skill score (clarity, 1-5): **4**. Each paradigm is introduced by a plain definition and followed by a worked trace, which suits a beginner. The weak spots are the master-theorem output, the unstated touching-intervals rule, and the geometry examples that do not match their text.

Biggest improvement: make the master-theorem example print the same formula and bound as the body, including the `+ n` term.



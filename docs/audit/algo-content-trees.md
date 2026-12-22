# Algorithm content audit: group "trees"

Scope: learner-facing text only in `site/algos/trees.js` (summary, complexity, name, family, code lines, note strings, input labels, preset labels) and the prose of `docs/algo_specs/trees.md`. No logic, results, tests, `gen` or input keys were changed. No frame's pseudocode line index changed, because no code array changed length. Scratch: `/tmp/algo-content-trees-strings`.

Verifier after editing: `python3 tools/verify_algos.py --files trees.js` gives `algorithms=12 files=1 frames=6229 tests=67 random-runs=360`, `PASS (node half)`, `reference comparisons: 471`, `PASS`.

## Height conventions

The brief says this group counts height in edges. That holds for `tree-height-diameter` only. The AVL code and spec count height in nodes (empty tree 0, leaf 1). The red-black bound is the CLRS bound, which counts edges. Rather than change the logic, each entry now names the convention it uses:

- `avl-insert`: summary says heights are counted in nodes; height bound says "levels (height counted in nodes)".
- `red-black-insert`: height bound says "counted in edges (root to empty spot)".
- `tree-height-diameter`: extra-space line says "height in edges".
- `bst-search`, `bst-delete`, `tree-traversals`: complexity lines define h as the height in levels (a single node is 1), matching `avl-insert`.
- Spec `trees.md` has a new "Heights" convention bullet that states all of this.

## Factual fixes

| # | Entry | Was | Now | Why |
|---|---|---|---|---|
| F1 | red-black-insert summary | "Four rules" followed by three rules | "Three rules", with "empty spots count as black" | The list had three rules. Empty spots (NIL leaves) being black is the convention that makes the black-count rule well defined. |
| F2 | red-black-insert summary | "rotate (and recolour)" | "rotate once or twice and recolour" | Uncle-black has one rotation (straight line) or two (bent line). The complexity line already says at most 2. |
| F3 | union-find summary | "later finds are almost constant time" | Path compression shortens later finds; with union by rank the two rules give amortised almost-constant time per operation | The bound is amortised over a sequence of operations, not per find. |
| F4 | union-find complexity | "almost constant: O(α(n))" | "amortised O(α(n))", plus "at most 4 for any input that could ever be stored" | Same reason as F3. The α remark is a standard fact, phrased for a learner. |
| F5 | lca summary | "It takes time proportional to the depth, not to the size of the tree." | "Once the depths are known, the walk takes time..." | The depth pass visits every node, so the total is O(n), as the complexity line already says. The summary overstated the cost. |
| F6 | tree-height-diameter summary | "the two longest branches that meet at that node, one per child" | "the two longest branches from that node, taken from different children (a missing branch counts 0)" | A node with one child has only one branch, so "one per child" was wrong for it. The code uses 0 for the missing branch. |
| F7 | b-tree-insert summary | "With order m, a node holds at most m - 1 keys" | "With order m (the most children a node may have), ..." | Order is defined as the maximum number of children (Knuth). The definition was missing, so the m - 1 rule had no stated basis. |
| — | red-black-insert pseudocode line 2 (clarity, listed here for completeness) | "while the parent is red (a red clash):" | "(a red clash: a red node with a red parent)" | Defines the term before use. Counted under clarity below, not as a factual fix. |

Factual checks that passed without change: AVL height bound (about 1.44 log2 n), AVL rotation names (LL, LR, RR, RL), the B-tree split median index floor(order/2), the B-tree rule that a node holds at most m - 1 keys, the segment-tree O(log n) query and update, and O(n) build, the Fenwick lowest-bit steps and O(n log n) build, the traversal orders, and the union-find rank rule.

## Clarity fixes

| # | Entry | Change | Why |
|---|---|---|---|
| C1 | avl-insert notes | Rotation notes now give the reason (LL, RR, LR, RL), e.g. "the new key is on the outer side of the right subtree, so one left rotation fixes it" | Before, every note said only "rotate", which did not say why one rotation or two. |
| C2 | red-black-insert | Summary defines "uncle" as the parent's sibling | "Uncle" was used before it was defined. |
| C3 | red-black-insert case-1 note | Says the parent and uncle are "the parent's sibling", and why the clash moves up | "The clash moves up" needs the reason: the grandparent may clash with its own parent. |
| C4 | red-black-insert bend note | Says "(the inner child)" and why one more rotation is needed | "Inside of the bend" was undefined. |
| C5 | b-tree-insert descent notes | "belongs in child i, the one between the keys around it" becomes "is bigger than i of these keys, so it goes down into child i" | The old wording was vague, and "between the keys around it" does not describe child 0. The new wording states the rule the code uses. |
| C6 | union-find start note | Defines rank as "a rough upper bound on how deep the tree for a set can grow" | "Rank" was used with no definition. |
| C7 | union-find hang notes | Tie: "The tree can grow one level taller." Not tie: "The shorter tree goes underneath, so the depth does not grow." | Gives the reason for the rule, not only its action. |
| C8 | expression-tree push note | "Pop both operands, then push one node that holds + and both, with value 7." | "Push a node + with value 7" did not say the node holds its operands. |
| C9 | fenwick-tree | "value index" and "position" used consistently: the input is a 0-based position; the tree uses 1-based tree positions | The same word meant two index bases. Frame 0, build notes and the update note now name which. |

## Spec changes (`docs/algo_specs/trees.md`)

| # | Section | Change | Why |
|---|---|---|---|
| S1 | Shared conventions | New "Heights" bullet | Audit ambiguity on height conventions (see above). |
| S2 | expression-tree Input | Tokens are "one or more whitespace characters" (empty pieces ignored) | The audit's ambiguity 2: the spec said "separated by spaces", and the JavaScript already splits on any whitespace run. The spec now matches the code. |
| S3 | expression-tree Conventions | Values beyond plus or minus 2^53 are outside the contract | The audit's ambiguity 1. The lab uses JavaScript numbers, so such values are not exact. The spec now says so. |
| S4 | lca Conventions, valid tree | A repeated edge (`A-B, A-B`) gives B two parents, so it is not a valid tree | The audit's ambiguity 3. The code already returns null for this. The spec now says it. |

Audit ambiguity 4 (union-find roots) needed no change, because the tie rule already fixes the roots.

## Open items for the main session

- The expression-tree value can exceed 2^53 for inputs of up to 40 characters, and then the JavaScript result is not exact. The spec now marks it out of contract. Bounding the input would change an input key or `gen`, which this task does not allow, so that decision is left to the writer.
- The validator's reference (`tools/algo_ref/trees.py`), as the audit describes it, splits expressions on single spaces. The spec now says any whitespace run separates tokens. The validator should follow the spec. The random generator uses single spaces, so the current PASS does not show the difference.
- Counts: factual fixes F1 to F7 (7 changes; F3 and F4 are both union-find). Clarity fixes C1 to C9 (9 groups of edits), plus the red-clash definition noted above. Spec changes S1 to S4 (4).

# Algorithm specs: group "trees"

These specs are the input/result contract for `site/algos/trees.js`. A second implementer must be able to reproduce every result exactly from this file alone.

## Shared conventions

- **Integers.** Keys, values, positions and results are integers unless a section says otherwise.
- **Indices** are 0-based. Ranges are inclusive at both ends unless a section says otherwise.
- **BST build.** Keys are inserted in the order given. The first key is the root. For each later key, start at the root. At a node: if the key equals the node's key, it is a duplicate and the whole insertion is skipped. If it is smaller, go to the left child; if larger, go to the right child. If that child is empty, the key becomes a new leaf there.
- **Null-marked preorder.** For a binary tree, list a node's key, then its left subtree, then its right subtree. Each empty child is written as `null`. The empty tree is `[null]`. Example: a root 2 with left child 1 and right child 3 is `[2, 1, null, null, 3, null, null]`.
- **Rounding.** None is needed: all results are integers, strings, booleans or lists.
- **Names** (lca, union-find, tree-height-diameter) are compared as exact strings (case-sensitive). Sorting uses plain string comparison by character code.
- **Heights.** Two conventions appear, and each entry names the one it uses. `avl-insert` counts in nodes: an empty tree has height 0 and a leaf has height 1, and balance is left height minus right height. `tree-height-diameter` counts in edges: a leaf has height 0. The red-black height bound is stated in edges, from the root down to an empty spot. The search, delete and traversal entries use the node count of `avl-insert`: a single node has height 1.

## bst-search

**Input:**
- `keys`: array of integers, 0 to 12 items, each from 1 to 99. Built into a BST by the shared rule.
- `target`: integer, 0 to 99.

**Result:** `{ "found": boolean, "path": [integer, ...] }`
- `found` is true when `target` is a key of the tree.
- `path` lists the keys compared, in order, starting at the root. It includes the last key compared: the matching key if found, or the key whose empty side was reached.

**Conventions:**
- Start at the root. Repeat: append the current key to `path`. If `target` equals the key, stop with `found` true. Otherwise, if `target` is smaller, move to the left child; if larger, to the right child. If that child is empty, stop with `found` false.
- An empty tree gives `{ "found": false, "path": [] }`.

**Worked example:** `keys` = 50 30 70 20 40 60 80 10 25 35 45, `target` = 45.
Compare 45 with 50 (smaller, go left), then 30 (larger, go right), then 40 (larger, go right), then 45 (equal, found).
Result: `{ "found": true, "path": [50, 30, 40, 45] }`.

## bst-delete

**Input:**
- `keys`: array of integers, 0 to 12 items, each from 1 to 99. Built by the shared rule.
- `target`: integer, 0 to 99.

**Result:** `{ "found": boolean, "preorder": [integer or null, ...] }`
- `found` is true when `target` was in the tree and has been removed.
- `preorder` is the null-marked preorder (shared convention) of the tree after the operation.

**Conventions:**
- Find `target` by the search rule of bst-search, without recording a path. If an empty spot is reached, the tree is unchanged and `found` is false.
- When found, apply the first matching rule to the node being removed:
  1. **No left child:** replace the node by its right child. This covers a leaf, because the right child is then empty.
  2. **Left child but no right child:** replace the node by its left child.
  3. **Two children:** let `s` be the successor: go right once, then go left while a left child exists. Copy `s`'s key into the node. Then delete the node `s` from the right subtree, using rule 1 (`s` has no left child, so its right child takes its place).
- Replacing a node means changing its parent's pointer to the replacement. If the node is the root, the replacement becomes the root.
- Nothing else in the tree changes.

**Worked example:** `keys` = 50 30 70 20 40 60 80 35, `target` = 30.
The node 30 has children 20 and 40 (case 3). From 40 go left to 35; 35 has no left child, so `s` = 35. Copy 35 into the node that held 30. Delete the old 35 node: no left child, so it is replaced by its empty right side.
Result: `{ "found": true, "preorder": [50, 35, 20, null, null, 40, null, null, 70, 60, null, null, 80, null, null] }`.

## tree-traversals

**Input:**
- `keys`: array of integers, 0 to 12 items, each from 1 to 99. Built by the shared rule.

**Result:** `{ "preorder": [...], "inorder": [...], "postorder": [...], "levelorder": [...] }`
- Each list holds every key of the tree once, in the order visited. No `null` entries.

**Conventions:**
- Preorder: node, then left subtree, then right subtree.
- Inorder: left subtree, then node, then right subtree.
- Postorder: left subtree, then right subtree, then node.
- Level-order: a queue starts with the root. Repeat: remove the front node, append its key to the output, then add its left child (if any) and then its right child (if any) to the back of the queue.
- An empty tree gives four empty lists.

**Worked example:** `keys` = 50 30 70 20 40 60 80.
Result: `{ "preorder": [50, 30, 20, 40, 70, 60, 80], "inorder": [20, 30, 40, 50, 60, 70, 80], "postorder": [20, 40, 30, 60, 80, 70, 50], "levelorder": [50, 30, 70, 20, 40, 60, 80] }`.

## avl-insert

**Input:**
- `keys`: array of integers, 0 to 12 items, each from 1 to 99. Inserted in the order given.

**Result:** a null-marked preorder list in which each node is written as `[key, height]`. An empty child is `null`. The empty tree is `[null]`.

**Conventions:**
- Insertion first follows the shared BST build rule (duplicates skipped). The new key is a leaf.
- **Height:** an empty tree has height 0, a leaf has height 1, and any other node has height 1 + max(height of left, height of right).
- **Balance** of a node = height(left child) − height(right child), with an empty child counting as height 0.
- After the leaf is hung, walk from its parent up to the root. At each node `x` on this path, in that order: recompute `x`'s height from its children. If the balance is +2 or −2, rotate at `x`:
  - Balance +2 and the new key is less than the key of `x`'s left child: **LL**, one right rotation at `x`.
  - Balance +2 otherwise: **LR**, a left rotation at `x`'s left child, then a right rotation at `x`.
  - Balance −2 and the new key is greater than the key of `x`'s right child: **RR**, one left rotation at `x`.
  - Balance −2 otherwise: **RL**, a right rotation at `x`'s right child, then a left rotation at `x`.
  The top of the rotated part takes `x`'s place under its former parent, or becomes the root if `x` was the root.
- **Right rotation at y:** let x = y.left; set y.left = x.right; set x.right = y; recompute y's height, then x's height; the new top is x. **Left rotation at x** is the mirror image: let y = x.right; set x.right = y.left; set y.left = x; recompute x's height, then y's height; the new top is y.
- Walk continues to the root after a rotation. A rotation restores the balance of its own part, and the ancestors' heights are then recomputed in the same walk.
- The final tree is uniquely defined by the key order.

**Worked example:** `keys` = 10 20 30 40 50 25.
- 10, then 20 (right child of 10). Balance at 10 is −1.
- 30: balance at 10 is −2, the new key is larger than 20: RR, rotate left at 10. Root becomes 20 with children 10 and 30.
- 40: right child of 30. 50: right child of 40. At 30 the balance is −2 and 50 is larger than 40: RR at 30. 40 rises to be the right child of 20.
- 25: goes right of 20, left of 40, left of 30; hangs as the left child of 30. At 40 the balance is +1; at 20 the balance is −2 (left height 1, right height 3). 25 is less than 40, so RL: right rotation at 40, then left rotation at 20. Root becomes 30.
Result: `[[30, 3], [20, 2], [10, 1], null, null, [25, 1], null, null, [40, 2], null, [50, 1], null, null]`.

## red-black-insert

**Input:**
- `keys`: array of integers, 0 to 12 items, each from 1 to 99. Inserted in the order given.

**Result:** a null-marked preorder list in which each node is written as `[key, colour]`, where colour is the string `"red"` or `"black"`. An empty child (a NIL leaf) is `null` and is not otherwise listed. The empty tree is `[null]`.

**Conventions:**
- A new node is inserted as a **red** leaf by the shared BST build rule. A duplicate key is skipped.
- Each node keeps a parent pointer. Let `z` be the new node.
- **Fix-up:** while `z`'s parent `p` exists and is red:
  - Let `g` be `p`'s parent (it exists, because the root is black). Let `u` be `g`'s other child (the uncle; an empty uncle counts as black).
  - **Case 1 (uncle red):** colour `p` and `u` black, colour `g` red, and set `z = g`. Continue the loop from `g`.
  - **Case 2 (uncle black, `z` is the inner child):** if `p` is the left child of `g` and `z` is the right child of `p`, or the mirror image: set `z = p` and rotate at `z` so the bend becomes a straight line.
  - **Case 3 (uncle black, straight line):** let `p = z`'s parent and `g = p`'s parent. Colour `p` black and `g` red. Rotate at `g`: right if `p` was the left child of `g`, left if `p` was the right child.
- After the loop, colour the root black.
- **Left rotation at x:** let y = x.right; set x.right = y.left (updating its parent pointer); put y in x's place under x's former parent (or as the root); set y.left = x and x's parent = y. **Right rotation** is the mirror image.
- Empty uncles and NIL leaves count as black.

**Worked example:** `keys` = 10 20 30 15 25 5 1.
- 10 becomes the black root. 20 is red under 10.
- 30 is red under 20: uncle empty (black), straight line: case 3 colours 20 black and 10 red, then rotates at 10. Root 20 (black) with children 10 (red) and 30 (red).
- 15 is red under 10. Uncle 30 is red: case 1 colours 10 and 30 black and 20 red; the root is then coloured black again.
- 25 is red under 30 (no clash: 30 is black). 5 is red under 10 (no clash).
- 1 is red under 5. Uncle 15 is red: case 1 colours 5 and 15 black and 10 red; the root stays black.
Result: `[[20, "black"], [10, "red"], [5, "black"], [1, "red"], null, null, null, [15, "black"], null, null, [30, "black"], [25, "red"], null, null, null]`.

## b-tree-insert

**Input:**
- `order`: integer, 3 to 5. The maximum number of children of a node. A node holds at most `order − 1` keys.
- `keys`: array of integers, 0 to 12 items, each from 1 to 99. Inserted in the order given.

**Result:** a preorder list (root first, then children from left to right). Each node is written as `[keys, childCount]`: `keys` is the node's keys in ascending order, and `childCount` is its number of children (0 for a leaf). The empty tree is `[]`.

**Conventions:**
- **Descent.** Start at the root. At a node, if `k` equals one of its keys, the insertion is skipped (duplicate). Otherwise, if the node is a leaf, stop there. If it is internal, go to child number `i`, where `i` is the count of keys in the node that are smaller than `k`.
- **Leaf insert.** Insert `k` into the leaf's key list in ascending order.
- **Overflow.** Walk back up the path. A node that now holds `order` keys (more than `order − 1`) overflows and splits:
  - Let `mid` = floor(`order` / 2). The median is the key at position `mid` (0-based) of the overflowing node's keys.
  - The original node keeps the keys at positions `0 .. mid−1`, and its children `0 .. mid`.
  - A new right node takes the keys at positions `mid+1 .. order−1`, and the children at positions `mid+1 .. order`. A leaf stays a leaf.
  - The median moves up into the parent: insert it into the parent's keys at the position of the original node, and insert the new right node as the parent child immediately after the original node.
  - If the overflowing node is the root, create a new root holding only the median, with children [original node, new right node].
  - Then continue with the parent, which may now overflow.
- The root is the only node that can add a level. All leaves stay at the same depth.

**Worked example:** `order` = 3, `keys` = 10 20 5 6 12 30 7 17.
- 10, 20 fill the root `[10, 20]`. 5 makes `[5, 10, 20]`: median 10 (position 1) moves up. Root `[10]`, children `[5]` and `[20]`.
- 6 goes into `[5, 6]`. 12 goes into `[12, 20]`. 30 makes `[12, 20, 30]`: median 20 moves up, so the root is `[10, 20]` with children `[5, 6]`, `[12]`, `[30]`.
- 7 makes `[5, 6, 7]`: median 6 moves up. The root becomes `[6, 10, 20]` with four children and overflows: median 10 moves up into a new root.
- 17 goes into `[12, 17]`.
Result: `[[[10], 2], [[6], 2], [[5], 0], [[7], 0], [[20], 2], [[12, 17], 0], [[30], 0]]`.

## segment-tree

**Input:**
- `values`: array of integers, 1 to 8 items, each from −20 to 50. Position `i` holds `values[i]`.
- `from`, `to`: integers, 0 to 7. The inclusive range of positions to sum.
- `pos`: integer, 0 to 7. The position to set.
- `val`: integer, −20 to 50. The new value at `pos`.

**Result:** `{ "before": integer, "after": integer }`, or `null` when the numbers do not fit (`from > to`, `to ≥ n`, or `pos ≥ n`, where `n` is the number of values).
- `before` = sum of `values[from..to]` before the update.
- `after` = the same sum after `values[pos]` is set to `val`.

**Conventions:**
- **Shape.** The root covers positions [0, n−1]. A node covering [lo, hi] with lo < hi has a left child covering [lo, mid] and a right child covering [mid+1, hi], where mid = floor((lo + hi) / 2). A node covering one position is a leaf, and its sum is that value. Any other node's sum is the sum of its two children.
- **Query** for [from, to], starting at the root: if the node's range does not overlap [from, to], it contributes 0. If its range lies entirely inside [from, to], it contributes its stored sum. Otherwise, the contribution is the query of the left child plus the query of the right child (left first).
- **Point update** to `pos`: if the node is a leaf, set its sum to `val`. Otherwise update the child whose range contains `pos` (left if `pos` ≤ mid), then set the node's sum to the sum of its two children.

**Worked example:** `values` = 2 5 1 4 9 3, `from` = 1, `to` = 4, `pos` = 2, `val` = 6.
- Before: 5 + 1 + 4 + 9 = 19.
- After: positions 1..4 are 5, 6, 4, 9, so the sum is 24.
Result: `{ "before": 19, "after": 24 }`.

## fenwick-tree

**Input:**
- `values`: array of integers, 1 to 8 items, each from −20 to 50. Value index `j` is at position `j + 1` in the tree.
- `pos`: integer, 0 to 7. The value index to change (must be less than the number of values).
- `delta`: integer, −20 to 20. The amount added to `values[pos]`.
- `from`, `to`: integers, 0 to 7. The inclusive range of value indices to sum.

**Result:** `{ "before": integer, "after": integer, "tree": [integer, ...] }`, or `null` when the numbers do not fit (`from > to`, `to ≥ n`, or `pos ≥ n`).
- `tree` lists cells 1 to n in order: `tree[k − 1]` is cell `k`, after the update.

**Conventions:**
- `lowbit(i)` = the lowest set bit of `i`, as a number (`i & -i`).
- **Build.** Start with all n cells at 0. For each `j` from 0 to n−1, run `add(j + 1, values[j])`.
- **add(p, d):** `i = p`; while `i ≤ n`: cell `i` += `d`; `i` += lowbit(`i`).
- **prefix(p)**, the sum of the first `p` values (`p` from 0 to n): `s = 0`; `i = p`; while `i > 0`: `s` += cell `i`; `i` −= lowbit(`i`). Result is `s`.
- `before` = prefix(to + 1) − prefix(from), computed after the build.
- **Update:** `values[pos]` += `delta`, then `add(pos + 1, delta)`.
- `after` = prefix(to + 1) − prefix(from), computed after the update.

**Worked example:** `values` = 3 2 −1 6 5 4, `pos` = 2, `delta` = 3, `from` = 1, `to` = 4.
- Before: 2 + (−1) + 6 + 5 = 12.
- After: value index 2 becomes 2, so 2 + 2 + 6 + 5 = 15.
- The update touches cell 3 (−1 + 3 = 2) and cell 4 (10 + 3 = 13). Final cells: 3, 5, 2, 13, 5, 9.
Result: `{ "before": 12, "after": 15, "tree": [3, 5, 2, 13, 5, 9] }`.

## lca

**Input:**
- `edges`: list of `[parent, child, weight]` from text such as `"A-B, A-C"`. The weight is ignored (1 when omitted). Up to 30 edges.
- `root`: a node name, up to 8 characters.
- `a`, `b`: node names, up to 8 characters.

**Result:** the name of the lowest common ancestor as a string, or `null` when the answer does not exist.

**Conventions:**
- **Valid tree.** The node set is `root` plus every name in `edges`. The edges form a tree rooted at `root` when: `root` has no parent; every other node has exactly one parent; and following parents from any node reaches `root`. A repeated edge, such as `A-B, A-B`, gives B two parents, so the edges are not a valid tree. If the edges are not a valid tree, the result is `null`. If `a` or `b` is not a node, the result is `null`.
- **Depth.** `depth(root) = 0`; `depth(child) = depth(parent) + 1`.
- **Procedure.** While the deeper of `a` and `b` is deeper than the other, move it up one level. Then, while `a` differs from `b`, move both up one level. The node where they are equal is the answer.
- A node is its own ancestor, so if one of `a`, `b` is an ancestor of the other, the answer is that node.

**Worked example:** `edges` = A-B, A-C, B-D, B-E, C-F; `root` = A; `a` = D; `b` = E.
Depth of D is 2 and of E is 2, so no lifting. D differs from E: move both up to B and B. B equals B.
Result: `"B"`.

## tree-height-diameter

**Input:**
- `edges`: list of `[parent, child, weight]` as for lca. Up to 30 edges.
- `root`: a node name, up to 8 characters.

**Result:** `{ "height": integer, "diameter": integer }`, or `null` when the edges are not a valid tree rooted at `root` (same rule as lca).

**Conventions:**
- Distances are counted in edges.
- **Height** of the tree = the largest number of edges on a path from `root` down to a node. A leaf has height 0; a single node has height 0.
- **Diameter** = the largest number of edges on a path between any two nodes. The path need not go through `root`. A single node has diameter 0.

**Worked example:** `edges` = A-B, A-C, B-D, B-E, C-F; `root` = A.
The longest downward path is A-B-D (2 edges), so the height is 2. The longest path overall is D-B-A-C-F (4 edges), so the diameter is 4.
Result: `{ "height": 2, "diameter": 4 }`.

## union-find

**Input:**
- `pairs`: list of `[u, v, weight]` from text such as `"A-B, C-D"`. The weight is ignored. Up to 20 pairs. Each pair asks for `union(u, v)`, in order.

**Result:** `{ "merges": integer, "sets": [[root, [members...]], ...] }`
- `merges` is the number of unions that joined two different sets.
- `sets` lists each set once: `root` is the final root name, and `members` are all the names with that root, sorted. The list of sets is sorted by root name.
- With no pairs, `merges` is 0 and `sets` is empty.

**Conventions:**
- **Universe.** The names are exactly those appearing in `pairs`. Each starts as its own parent, with rank 0.
- **find(x).** Climb parent links until reaching a name that is its own parent: that is the root. Then set the parent of every name on the path from `x` (including `x`) to the root. Return the root. This is path compression.
- **union(u, v).** Compute `ru = find(u)`, then `rv = find(v)`, in that order. If `ru = rv`, do nothing: this is not a merge. Otherwise: if rank(`ru`) < rank(`rv`), swap `ru` and `rv`. Set the parent of `rv` to `ru`, and add 1 to `merges`. If the two ranks were equal, add 1 to rank(`ru`). On a tie, `ru` is the root reached from the first argument `u`.
- The final roots are whatever the procedure leaves; they are part of the result.

**Worked example:** `pairs` = A-B, C-D, B-C, E-F, A-D.
- A-B: both rank 0, tie: B hangs under A; rank(A) = 1. merges = 1.
- C-D: find(C) = C, find(D) = D, both rank 0: tie, D hangs under C; rank(C) = 1. merges = 2.
- B-C: find(B) = A, find(C) = C, both rank 1: tie, C hangs under A; rank(A) = 2. merges = 3.
- E-F: F hangs under E; rank(E) = 1. merges = 4.
- A-D: find(A) = A; find(D) climbs D → C → A and sets D's parent to A. Same root: nothing.
Result: `{ "merges": 4, "sets": [["A", ["A", "B", "C", "D"]], ["E", ["E", "F"]]] }`.

## expression-tree

**Input:**
- `postfix`: text of at most 40 characters: tokens separated by one or more whitespace characters (empty pieces are ignored). Each token is a string of digits (a non-negative integer) or one of `+`, `-`, `*`.

**Result:** `{ "value": integer, "infix": string }`, or `null` when the expression is not valid.

**Conventions:**
- Read the tokens from left to right with a stack of subtrees.
  - A number: push a leaf holding that number.
  - An operator: it needs at least two items on the stack. Pop the top as the right operand, then pop the next as the left operand. Push a node holding the operator and its two operands. Its value is `left + right`, `left − right` or `left × right`. There is no division.
  - Any other token is invalid. An operator with fewer than two items on the stack is invalid.
- The expression is valid when all tokens are accepted and exactly one item is left on the stack. Empty input is invalid.
  - If any number in the input or any intermediate or final value is beyond 2^53 - 1 (9,007,199,254,740,991) in absolute value, the result is null: JavaScript numbers cannot hold such values exactly, so the lab reports no result rather than a rounded one.
- **Value** is the value of the single remaining node.
- **infix** is written with parentheses: a leaf is its number as written; an operator node is `"(" + infix(left) + " " + op + " " + infix(right) + ")"`. The result is the infix text of the root.

**Worked example:** `postfix` = `3 4 + 2 * 5 -`.
- Push 3, push 4. `+`: node (3 + 4), value 7.
- Push 2. `*`: node ((3 + 4) * 2), value 14.
- Push 5. `-`: node (((3 + 4) * 2) - 5), value 9.
Result: `{ "value": 9, "infix": "(((3 + 4) * 2) - 5)" }`.

## Gate note

The validator should check every algorithm with the conventions above, and not against the JavaScript. The balanced-tree results (avl-insert, red-black-insert, b-tree-insert) are canonical descriptions of the final tree, so a second implementation of the textbook algorithm must give the same list.

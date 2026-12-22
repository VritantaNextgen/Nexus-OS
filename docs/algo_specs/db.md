# Database group: specification

This file is the contract for `site/algos/db.js`. A second implementer should be able to produce the same `result` for every input from this file alone. Each `## <id>` section lists the input, the result shape, the conventions and one worked example.

## Common conventions

- **Indexing:** 0-based everywhere: positions, child numbers, directory entries, runs, rows of a part.
- **Integers:** keys in the tree and hash algorithms are whole numbers. Other numbers are whole numbers too unless a rule says otherwise.
- **Sorted:** numbers sort ascending by value. Strings sort by plain code-unit order (JavaScript `<`): capital letters come before lowercase, digits before letters. A list of arrays sorts by comparing element by element; a shorter array that is a prefix of a longer one comes first.
- **Duplicates:** in B+ tree keys, a key already stored is skipped. In hashing, a key already stored is skipped. In relations (text tables), duplicate rows are dropped, keeping the first copy. Results of relational operations never contain duplicate rows.
- **Attribute names:** a letter, then letters, digits or `_`. Case-sensitive. Written with spaces or commas between them, as in `A B` or `A,B`.
- **Dependencies (FDs):** written `"LHS -> RHS"` and separated by `;`. The left side is one or more attributes; the right side is one or more attributes. The listed order is the input order. An attribute repeated within one side is kept once, in the order first written.
- **Closure:** for a set X and a list of FDs F, the closure is the set of attributes that X determines. It is found by starting with X and repeatedly adding the right side of any FD whose left side is inside the set, until nothing changes. The result is the same whatever the order.
- **Superkey:** a set whose closure holds every attribute of the relation. **Candidate key:** a superkey with no proper subset that is also a superkey (equivalently: removing any one attribute gives a non-superkey).
- **Text tables:** `"id, name; 1, Ana; 2, Ben"`. The first `;`-separated part is the header: column names separated by commas. Each further part is one row; its values are separated by commas and trimmed. Every row must have as many values as the header has names. Column names are unique. Empty parts, such as one left by a trailing `;`, are dropped. An empty text means no columns and no rows.
- **Shared columns** of two tables are the names in both headers, listed in the order they appear in the left header.
- **Null:** no algorithm in this group returns `null`. Input that breaks an input rule (see Rejected input) gives an error instead of a result. Never `undefined`.
- **Rejected input:** text that breaks a rule of its input (a malformed table, a repeated or missing column name, an unknown attribute, a condition that is not `attr = value`, an empty projection list) makes the tool show an error and give no result. Such input is outside this contract: `gen` and `tests` never produce it, so the validator does not check it.
- **Rounding:** no rounding applies; all results are strings, integers, booleans or lists of these.
- **Frames** are not part of the result; the validator checks `result` only.

---

## bplus-insert

**Input:**
- `keys`: list of integers, 1 to 99, at most 12 items, may be empty. Inserted in order.
- `maxKeys`: integer, 3 to 5. The most keys a node may hold (the B+ tree order).

**Result:** `{ "height": h, "tree": node, "leafChain": [leaf, ...] }`
- `node` is `{ "keys": [...], "children": null }` for a leaf, or `{ "keys": [...], "children": [node, ...] }` for an internal node. Keys are sorted ascending in every node.
- `height` is the number of levels: a single leaf is height 1, an empty tree is height 0.
- `leafChain` lists the keys of each leaf, from the leftmost leaf to the rightmost, by following the leaf links.
- An empty tree gives `{ "height": 0, "tree": null, "leafChain": [] }`.

**Conventions:**
- **Nodes:** a node holds at most `maxKeys` keys. An internal node with `r` keys has `r + 1` children.
- **Routing:** at an internal node with keys `k1 < ... < kr`, the child for a search key `x` is child number `i`, where `i` is the count of keys that are `<= x`. So a key equal to a separator goes to the right.
- **Insert:** descend from the root by routing to a leaf. If the key is already in that leaf, skip it. Otherwise insert it into the leaf in sorted position.
- **Leaf split:** when a leaf holds `n = maxKeys + 1` keys, the left leaf keeps the first `ceil(n / 2)` keys and the right leaf gets the rest. The separator is the first key of the right leaf, which is **copied up**: it stays in the right leaf and a copy goes to the parent.
- **Leaf linking:** the new right leaf takes over the old leaf's link to its right neighbour, and the old leaf links to the new right leaf. Leaves are therefore always linked left to right, and every key is in exactly one leaf.
- **Inserting the separator:** if the split leaf was child number `i` of its parent, the separator is inserted at key position `i` of the parent, and the new right node is inserted at child position `i + 1`.
- **Internal split:** when an internal node holds `n = maxKeys + 1` keys (and `n + 1` children), let `m = floor(n / 2)`. The key at index `m` **moves up** and is not kept in either half. The left node keeps keys `0..m-1` and children `0..m`. The right node keeps keys `m+1..n-1` and children `m+1..n`. The moved-up key is then inserted into the parent exactly as a leaf separator is. The split repeats upward while parents overflow.
- **Root split:** when the root overflows, a new root with the single key that moved up (or was copied up) is made, with the two halves as its children. The height goes up by 1.
- **Duplicates:** skipped (no change).
- **Empty input:** the result is the empty tree.

**Worked example:** `keys = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]`, `maxKeys = 3`.
- Insert 1, 2, 3: one leaf `[1 2 3]`. Insert 4: the leaf holds 4 keys, so it splits. Left `[1 2]`, right `[3 4]`, separator 3 copied up. Root `[3]`.
- Insert 5 (right leaf `[3 4 5]`), 6 (`[3 4 5 6]` splits into `[3 4]` and `[5 6]`; separator 5 goes to the root, which becomes `[3 5]`).
- Insert 7 (`[5 6 7]`), 8 (`[5 6 7 8]` splits into `[5 6]` and `[7 8]`; root `[3 5 7]`).
- Insert 9 (`[7 8 9]`), 10 (`[7 8 9 10]` splits into `[7 8]` and `[9 10]`; the root would hold `[3 5 7 9]`, four keys, so it splits. `m = 2`, the key at index 2 is 7, which moves up. Left `[3 5]` with children `[1 2] [3 4] [5 6]`. Right `[9]` with children `[7 8] [9 10]`. New root `[7]`.)
- Result: `{ "height": 3, "tree": { "keys": [7], "children": [ { "keys": [3, 5], "children": [ {"keys": [1, 2], "children": null}, {"keys": [3, 4], "children": null}, {"keys": [5, 6], "children": null} ] }, { "keys": [9], "children": [ {"keys": [7, 8], "children": null}, {"keys": [9, 10], "children": null} ] } ] }, "leafChain": [[1, 2], [3, 4], [5, 6], [7, 8], [9, 10]] }`.

---

## bplus-range

**Input:**
- `keys`: as in bplus-insert (integers 1 to 99, at most 12, may be empty), inserted in order.
- `maxKeys`: as in bplus-insert (3 to 5).
- `lo`: integer, 0 to 99. Lower bound.
- `hi`: integer, 0 to 99. Upper bound.

**Result:** `{ "keys": [...], "leavesRead": n }`
- `keys`: every stored key `k` with `lo <= k <= hi`, sorted ascending.
- `leavesRead`: the number of leaves the scan looked at, counting the first leaf.

**Conventions:**
- Build the tree exactly as bplus-insert does (same routing, splits, duplicate rule and leaf links).
- If the tree is empty, or `lo > hi`: the result is `{ "keys": [], "leavesRead": 0 }`.
- **Descent:** from the root, route by `lo` with the bplus-insert routing rule (child number = count of keys `<= lo`) until a leaf. That leaf is read first; `leavesRead` starts at 1.
- **Reading a leaf:** go through its keys in order. A key `< lo` is skipped. A key `> hi` stops the whole scan. Otherwise the key is kept.
- **Moving on:** after a leaf is read without a stop, if it has no next leaf, the scan stops. Otherwise it follows the leaf link to the next leaf and increments `leavesRead`.

**Worked example:** the tree of bplus-insert's worked example (keys 1 to 10, `maxKeys = 3`), with `lo = 4`, `hi = 7`.
- Descent: root `[7]`: 0 keys are `<= 4`, go to child 0 `[3 5]`. In `[3 5]`: one key (3) is `<= 4`, go to child 1 `[3 4]`.
- Read `[3 4]`: 3 is below 4 (skip); 4 is kept. Next leaf `[5 6]` (leavesRead 2): 5 and 6 kept. Next leaf `[7 8]` (leavesRead 3): 7 kept; 8 is above 7, the scan stops.
- Result: `{ "keys": [4, 5, 6, 7], "leavesRead": 3 }`.

---

## extendible-hashing

**Input:**
- `keys`: list of integers, 0 to 63, at most 12 items, may be empty. Inserted in order.
- `capacity`: integer, 1 to 4. The number of keys one bucket holds.

**Result:** `{ "globalDepth": d, "buckets": [ {"localDepth": ld, "keys": [...]}, ... ], "directory": [b0, b1, ...] }`
- `buckets` lists every bucket in creation order. Bucket `Bn` is the `n`-th created (`B0` is the first). Each entry's `keys` are sorted ascending. An empty bucket has `keys: []`.
- `directory` has exactly `2^d` entries. Entry `j` holds the number `n` of the bucket it points to.

**Conventions:**
- **Address:** the directory entry for key `k` is `k mod 2^d`, which is the low `d` bits of `k`. Entry `j` is the bit pattern `j` written with `d` bits (bit 0 is the least significant).
- **Start:** `d = 0`, the directory has one entry (entry 0) pointing at `B0`, which has local depth 0 and no keys.
- **Insert `k`:** if `k` is already stored in any bucket, skip it. Otherwise look up entry `i = k mod 2^d` and bucket `b`.
  - If `b` has fewer than `capacity` keys, add `k` to `b` (keys stay sorted). Done.
  - If `b` is full and `b.localDepth = d`, double the directory: the new directory has `2d` entries, where entry `j + 2^d` copies entry `j`. Then `d` increases by 1.
  - Split `b`: create a new bucket `nb`. Its local depth is `b`'s old local depth plus 1, and `b`'s local depth becomes that same value. Let `t` be the new local depth minus 1 (the bit that now separates the two buckets). Keys of `b` whose bit `t` is 1 move to `nb`; the rest stay in `b`.
  - Repoint: each directory entry `j` that pointed at `b` now points at `nb` if bit `t` of `j` is 1; otherwise it still points at `b`.
  - Then try `k` again from the address step. The retry may split again.
- Bucket numbers are assigned only when a split creates a bucket, so `B0` is the only bucket at the start.

**Worked example:** `keys = [0, 2, 4, 6]`, `capacity = 2`.
- 0, 2 go into `B0`: `B0 = [0 2]`.
- 4: entry `4 mod 1 = 0`, `B0` is full, local depth 0 = d: double to 2 entries, `d = 1`. Split `B0` with bit 0: keys 0 and 2 both have bit 0 equal to 0, so `B0 = [0 2]` and `B1 = []` (local depth 1). Entry 1 had bit 0 set, so it now points at `B1`. Directory `[B0, B1]`. Retry 4: entry `4 mod 2 = 0`, `B0` full, local depth 1 = d: double to 4 entries, `d = 2`. Split `B0` on bit 1: key 2 has bit 1 set and moves to `B2`. Then `B0 = [0]`, `B2 = [2]`. Directory `[B0, B1, B2, B1]`. Retry 4: entry 0, `B0` has room: `B0 = [0 4]`.
- 6: entry `6 mod 4 = 2`, `B2 = [2 6]`.
- Result: `{ "globalDepth": 2, "buckets": [ {"localDepth": 2, "keys": [0, 4]}, {"localDepth": 1, "keys": []}, {"localDepth": 2, "keys": [2, 6]} ], "directory": [0, 1, 2, 1] }`.

---

## nested-loop-join

**Input:**
- `left`: text table (see common conventions), at most 160 characters.
- `right`: text table, at most 160 characters.

**Result:** `{ "columns": [...], "rows": [[...], ...] }`
- `columns`: the left table's columns in order, then the right table's columns that are not shared, in their order.
- `rows`: the joined rows, canonically sorted and without duplicates.

**Conventions (shared by all four join entries in this group):**
- **Natural join:** a left row and a right row pair up when they have the same value in every shared column. If there are no shared columns, every pair matches (a cross product).
- **Joined row:** the left row's values, then the right row's values for the non-shared columns, in the order of `columns`. A shared column's value appears once.
- **Nested loop:** for each left row in input order, for each right row in input order, test the pair and emit the joined row if it matches.
- **Output:** all matching joined rows, then sorted canonically and with duplicates removed (canonical: rows compared element by element, values as strings, code-unit order).
- If either table is empty, `rows` is `[]`; `columns` still lists both tables' columns (a table with no header has none).

**Worked example:** `left = "id, name; 1, Ana; 2, Ben; 3, Cy"`, `right = "id, city; 1, Oslo; 3, Rome; 4, Lima"`.
- Shared column: `id`. Pairs that agree: `(1, Ana)` with `(1, Oslo)`; `(3, Cy)` with `(3, Rome)`.
- Result: `{ "columns": ["id", "name", "city"], "rows": [["1", "Ana", "Oslo"], ["3", "Cy", "Rome"]] }`.

---

## sort-merge-join

**Input:** `left`, `right`: as nested-loop-join.

**Result:** as nested-loop-join. The result is the same for the same inputs.

**Conventions:**
- Let the key of a row be its values in the shared columns, in shared-column order.
- Sort the left rows by key, ascending, ties kept in input order (a stable sort). Sort the right rows the same way. With no shared columns every key is empty, so both are kept in input order and all pairs match.
- Two cursors `i` (left) and `j` (right), both starting at 0. While both are inside their tables, compare the keys:
  - left key < right key: move `i` down by one (no remaining right row can match this left row).
  - left key > right key: move `j` down by one.
  - equal: let `i2` be the first left index whose key differs, and `j2` the first right index whose key differs. Emit every pair from the left run `i..i2-1` with the right run `j..j2-1` (left outer, right inner). Set `i = i2`, `j = j2`.
- Output is canonically sorted and deduplicated.

**Worked example:** the same as nested-loop-join. Sorted left by id: `1 Ana, 2 Ben, 3 Cy`. Sorted right: `1 Oslo, 3 Rome, 4 Lima`. Cursors: `1 = 1` (emit Ana Oslo); `2 < 3` (move i); `3 = 3` (emit Cy Rome); then `i` runs out. Result as above.

---

## hash-join

**Input:** `left`, `right`: as nested-loop-join.

**Result:** as nested-loop-join.

**Conventions:**
- **Build:** the right table is the build side. For each right row in input order, its key is its shared-column values joined with `,` (an empty key when there are no shared columns). Add the row to the bucket for that key. A bucket is created on the first row with that key, and buckets keep rows in input order.
- **Probe:** for each left row in input order, compute its key the same way and look up that bucket. Each right row in the bucket, in order, is a match: emit the joined row. A key with no bucket gives no output for that left row.
- Output is canonically sorted and deduplicated.

**Worked example:** the same as nested-loop-join. Build on right: bucket `1` = `[1 Oslo]`, bucket `3` = `[3 Rome]`, bucket `4` = `[4 Lima]`. Probe: left `1 Ana` finds bucket `1` (emit); `2 Ben` finds nothing; `3 Cy` finds bucket `3` (emit). Result as above.

---

## external-sort

**Input:**
- `data`: list of integers, 0 to 99, at most 12 items, may be empty.
- `buffer`: integer, 2 to 4. `B`, the number of items that fit in memory at once.
- `fanIn`: integer, 2 to 3. `k`, the number of runs merged at once.

**Result:** `{ "runs": r0, "passes": p, "sorted": [...] }`
- `runs`: the number of runs made by run formation.
- `passes`: the number of merge passes (run formation is not counted). Zero if there is at most one run.
- `sorted`: the data sorted ascending. `[]` for empty data.

**Conventions:**
- **Run formation:** read the data in order in chunks of `B` items (the last chunk may be shorter). Sort each chunk ascending. Each sorted chunk is one run. Runs are kept in the order their chunks were read. Empty data makes 0 runs.
- **Merge pass:** while there is more than one run: one pass takes the runs in list order and groups them consecutively, `k` per group (the last group may be shorter). A group of one run is copied unchanged into the next list. A group of two or more is merged by repeatedly outputting the smallest current head item. On a tie between heads, the earlier run in the group is output first. The merged output is one run in the next list. `passes` increases by 1 per pass.
- The final single run is `sorted`.
- **Memory limit:** not enforced. `fanIn` may be larger than `buffer - 1`, so the pass count can be shown with a small buffer. A real merge needs one input buffer per run plus one output buffer.

**Worked example:** `data = [9, 8, 7, 6, 5, 4, 3]`, `B = 2`, `k = 2`.
- Runs: `[8 9]`, `[6 7]`, `[4 5]`, `[3]`. `runs = 4`.
- Pass 1, groups `[R1 R2]` and `[R3 R4]`: `[6 7 8 9]`, and `[3]` merged with `[4 5]` gives `[3 4 5]`. Two runs remain.
- Pass 2: `[3 4 5]` and `[6 7 8 9]` merge to `[3 4 5 6 7 8 9]`. `passes = 2`.
- Result: `{ "runs": 4, "passes": 2, "sorted": [3, 4, 5, 6, 7, 8, 9] }`.

---

## algebra-eval

**Input:**
- `op`: one of `select`, `project`, `join`.
- `rel`: text table R, at most 160 characters.
- `rel2`: text table S, at most 160 characters. Used by `join` only.
- `arg`: text, at most 80 characters. For `select`, a condition `attr = value` or `attr = other_attr` (spaces optional around `=`). For `project`, the column names to keep, separated by commas or spaces. Ignored by `join`.

**Result:** `{ "columns": [...], "rows": [[...], ...] }`

**Conventions:**
- **select:** the condition is parsed as `attr` (a name, then optional spaces, `=`, optional spaces) and `value` (the rest of the text, trimmed). If `value` is the name of a column of R, the test is "the two columns hold equal values". Otherwise `value` is a constant and the test is "the column equals that text". `attr` must be a column of R; otherwise the input is rejected. Text that is not of the form `attr = value` is rejected too. Columns are unchanged. Rows that pass are kept, then canonically sorted and deduplicated.
- **project:** the listed columns, in the listed order, which becomes `columns`. Each row is reduced to those values; the reduced rows are deduplicated (keeping the first copy) and canonically sorted. Every listed name must be a column of R, and the list must not be empty. A name repeated in the list is kept once, at its first place.
- **join:** the natural join of R and S, following the conventions of nested-loop-join. The output is the same as nested-loop-join's result for `left = rel` and `right = rel2`.
- For `select`, output columns are R's columns. For `join`, output columns are those of the natural join (R's columns, then S's non-shared columns).

**Worked example:** `op = project`, `rel = "id, name, city; 1, Ana, Oslo; 2, Ben, Rome; 3, Cy, Oslo"`, `arg = "city"`.
- Reduced rows: `Oslo`, `Rome`, `Oslo`. The second `Oslo` is a duplicate.
- Result: `{ "columns": ["city"], "rows": [["Oslo"], ["Rome"]] }`.

---

## attribute-closure

**Input:**
- `fds`: text, at most 120 characters. Dependencies, see the common conventions. May be empty (no dependencies).
- `attrs`: text, at most 40 characters. The attribute names of X. May be empty (X is the empty set).

**Result:** a string: the closure's attribute names, sorted, separated by single spaces. The empty closure is `""`.

**Conventions:**
- Start with `closure = X`.
- Repeat until a full pass adds nothing: for each FD `L -> R` in the input order, if every attribute of `L` is in `closure`, add the attributes of `R` that are not yet in it.
- An FD with an empty left side cannot occur (left sides are non-empty).
- Attributes that appear only in `attrs` or only in the FDs are handled the same way.

**Worked example:** `fds = "A B -> C; C -> D"`, `attrs = "A B"`.
- Pass 1: `A B -> C`: `A` and `B` are in the closure, so add `C`. `C -> D`: `C` is in, so add `D`. Pass 2 adds nothing.
- Result: `"A B C D"`.

---

## candidate-keys

**Input:**
- `attrs`: text, at most 40 characters. All attributes of the relation: at least one name. Keep it small, since the search tries every subset.
- `fds`: text, at most 120 characters. Dependencies; every name used must appear in `attrs`. May be empty.

**Result:** a list of strings, one per candidate key. Each key is its attribute names sorted and separated by single spaces. The list is sorted by the number of attributes in each key, then by the string (code-unit order).

**Conventions:**
- Candidate keys are the minimal superkeys: a set `S` of attributes is a key when its closure holds every attribute of the relation, and removing any single attribute from `S` gives a set whose closure does not hold every attribute.
- For an empty `S`, the closure is empty (no dependency has an empty left side), so it is never a superkey.
- A relation always has at least one candidate key (the set of all attributes is a superkey, so some minimal superkey exists).

**Worked example:** `attrs = "A B C D"`, `fds = "A B -> C; C -> D; D -> A"`.
- Single attributes: none is a superkey (A alone closes to A; B alone closes to B; C closes to C, D, A; D closes to D, A).
- Pairs: `A B` closes to `A B C D` and is minimal. `B C` closes to all and is minimal. `B D` closes to `A B D`, then `A B -> C` adds C: all, minimal. `A C`, `A D`, `C D` do not close to all.
- Any larger superkey contains one of these pairs, so it is not minimal.
- Result: `["A B", "B C", "B D"]`.

---

## minimal-cover

**Input:** `fds`: text, at most 120 characters. May be empty.

**Result:** a list of strings `"LHS -> A"` with a single right-side attribute each. The left side is sorted and joined by spaces. The list is sorted by code-unit order, with duplicates removed.

**Conventions (the order of steps is fixed):**
- **Step 1:** make the working list: for each FD in input order, for each right-side attribute in written order, add `(left side copied, A)`. The list keeps this order.
- **Step 2:** for each working entry, in list order: if its left side has one attribute, nothing can be dropped. Otherwise, for each left attribute `a` in its written order: let `rest` be the current left side without `a`. If `A` is in the closure of `rest` under the **current working list** (including this entry, with its current left side), drop `a` from the left side. Otherwise keep it. Once the left side has one attribute, stop checking that entry.
- **Step 3:** process the list in order, starting at position 0. For the entry at the current position, let the others be the rest of the working list. If its right-side attribute is in the closure of its left side under the others, drop the entry and do not advance (the next entry moves into this position). Otherwise keep it and advance.
- The result is the working list after step 3, each entry written `"LHS -> A"` with its left side sorted, then sorted by code-unit order with duplicates removed.

**Worked example:** `fds = "A -> B C; A B -> C; B -> C"`.
- Step 1: `A->B`, `A->C`, `AB->C`, `B->C`.
- Step 2: `AB->C`: removing `A` leaves `B`, and `B -> C` is in the list, so `A` is dropped; the entry is `B->C`. Its left side now has one attribute.
- Step 3: `A->B` is kept (closure of A under the others is `A C`). `A->C` is implied by `A->B` and `B->C` (closure of A is `A B C`), so it is dropped. The first `B->C` is implied by the second `B->C`, so it is dropped. The second `B->C` is kept.
- Result: `["A -> B", "B -> C"]`.

---

## bcnf-decompose

**Input:**
- `attrs`: text, at most 40 characters. All attributes, 2 or more.
- `fds`: text, at most 120 characters. May be empty.

**Result:** a list of attribute sets. Each set is a sorted list of names. The outer list is sorted with the list comparison (element by element, a prefix first). Identical relations are both kept as separate entries; the code never removes one.

**Conventions:**
- **Relations and FDs:** a relation is a set of attributes `R`. Its dependencies are the input FDs, projected onto `R`: a set `X` inside `R` determines `(closure(X) ∩ R) − X`.
- **Violation in `R`:** a set `X` with `X ⊂ R` (non-empty, not all of `R`), `Y = (closure(X) ∩ R) − X` non-empty, and `closure(X)` not containing all of `R`. `X` is then not a superkey of `R` but determines `Y`.
- **Choosing a violation:** first, go through the input FDs in input order. For FD `f`, skip it unless its left side is inside `R`. Skip it if its left side is a superkey of `R`. Otherwise compute `Y = (closure(f.left) ∩ R) − f.left`. If `Y` is empty, skip it. The first FD that gives a non-empty `Y` is the chosen violation, `X = f.left` (sorted) and that `Y` (sorted). The FD's own right side is not used.
- **Fallback:** if no input FD gives a violation, try every proper non-empty subset `X` of `R`, by size (1, then 2, and so on), and within a size in the order of the combinations of `R`'s sorted names (lexicographic). The first `X` that is not a superkey and gives a non-empty `Y` is chosen.
- **Split:** `R` is replaced by two relations: `X ∪ Y` and `R − Y`. The left one (`X ∪ Y`) is processed first and fully, then the right one (`R − Y`).
- **Leaves:** a relation with no violation is in BCNF and is kept. The result is the list of kept relations, each sorted, the list sorted with the list comparison.

**Worked example:** `attrs = "A B C"`, `fds = "A -> B; B -> C"`.
- `R = A B C`. `A -> B`: `A` is a superkey, skip. `B -> C`: `B` is inside, not a superkey, `closure(B) = B C`, so `Y = C`. Violation `B -> C`.
- Split into `B C` and `A B` (`R − C`).
- `B C`: `B -> C` has `B` as a superkey of `B C`; no violation. Kept.
- `A B`: `A -> B` has `A` as a superkey; no violation. Kept.
- Result: `[["A", "B"], ["B", "C"]]`.

---

## lossless-chase

**Input:**
- `attrs`: text, at most 40 characters. All attributes.
- `fds`: text, at most 120 characters. May be empty.
- `parts`: text, at most 120 characters. The parts of the decomposition, each an attribute list, separated by `;`. Parts may leave out attributes of `attrs`; the rule below covers that case.

**Result:** `true` if the decomposition is lossless, otherwise `false`.

**Conventions:**
- **Tableau:** one row per part, in the order of `parts`. One column per attribute, in the order of `attrs`. Cell (row `r`, attribute `A`) holds the distinguished symbol `a` followed by the name `A` (for example `aA`) if part `r` has `A`. Otherwise it holds the symbol `b` followed by the row number (1-based) and `A` (for example `b2A`). Symbols are unique to their column.
- **Chase:** repeat until a full pass changes nothing. In each pass, for each FD `X -> Y` in input order, for each pair of rows `r < s` (row order) that have equal symbols in every column of `X`: for each attribute `B` of `Y` in written order, if the symbols in rows `r` and `s` at column `B` differ, make them equal:
  - if the symbol in row `s` is the distinguished symbol of `B`, the symbol to keep is `s`'s; otherwise the symbol to keep is the one in row `r`.
  - Every cell of column `B` holding the other symbol is replaced by the kept symbol. This is a change.
- **Verdict:** lossless if some row has the distinguished symbol in every column after the chase; otherwise lossy.
- Empty parts are dropped. A part that names an attribute not in `attrs` is rejected. An attribute missing from every part can never be distinguished in any row, so the verdict is `false`.

**Worked example:** `attrs = "A B C"`, `fds = "B -> C"`, `parts = "A B; B C"`.
- Tableau: row 1 `aA aB b1C`; row 2 `b2A aB aC`.
- `B -> C`: rows 1 and 2 agree on `B` (both `aB`). On `C`: row 1 has `b1C`, row 2 has `aC`. Row 2's symbol is distinguished, so `b1C` becomes `aC`. Row 1 is now `aA aB aC`.
- Row 1 is all distinguished: lossless. Result `true`.

---

## synthesis-3nf

**Input:**
- `attrs`: text, at most 40 characters. All attributes.
- `fds`: text, at most 120 characters. May be empty.

**Result:** a list of attribute sets (sorted names), the list sorted with the list comparison.

**Conventions:**
- **Step 1, cover:** the minimal cover `G`: the working list of `minimal-cover` after its step 3, in its working-list order (not sorted). Each entry is `X -> A` with `X` as a list of names.
- **Step 2, schemes:** start with an empty list of schemes. For each entry `X -> A` of `G` in order, let `S = X ∪ {A}` (sorted). If some scheme already in the list contains every attribute of `S`, do nothing. Otherwise append `S` as a new scheme.
- **Step 3, key:** let `K` be the first candidate key in the order of candidate-keys (smallest size, then string). If no scheme contains every attribute of `K`, append `K`.
- **Step 4, removal:** go through the schemes in list order. Let `Si` be the scheme at the current position. It is removed when some other scheme still in the list, `Sj`, contains all of `Si`, and either `Si` is a proper subset of `Sj`, or the two are equal and `j` is an earlier position. A removed scheme is not examined again; the next scheme moves into its position.
- The result is the remaining schemes, each sorted, the list sorted with the list comparison.

**Worked example:** `attrs = "A B C D"`, `fds = "A -> B; C -> D"`.
- `G = [A->B, C->D]`. Schemes: `A B`, then `C D` (no scheme holds `C D`).
- The only candidate key is `A C` (closure of `A C` is all). No scheme holds `A C`, so `A C` is added.
- No scheme is inside another.
- Result: `[["A", "B"], ["A", "C"], ["C", "D"]]`.

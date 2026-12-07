# Algorithm Lab audit: group "trees"

Validator: independent reference at `tools/algo_ref/trees.py`, written from `docs/algo_specs/trees.md` and `docs/algo_catalogue.json` only. `site/algos/trees.js` was not opened by the validator. The verifier was run as `python3 tools/verify_algos.py --files trees.js`.

## Result

| Item | Count |
|---|---|
| Algorithms in the group | 12 |
| Algorithms with a REF | 12 (no CHECK needed: each result is unique under the spec) |
| Verifier output | `algorithms=12 files=1 frames=6229 tests=67 random-runs=360`, `PASS (node half)`, `reference comparisons: 471`, `PASS` |
| Disagreements between JavaScript and reference | 0 |
| Reference corrections needed | 0 |

## Disagreements

None. The verifier reported no mismatch for any of the 12 algorithms.

## Checks beyond the verifier (scratch, `/tmp/algo-trees-validator`)

- **Spec worked examples.** All 12 worked examples in `docs/algo_specs/trees.md` reproduce exactly from `REF`. The red-black and B-tree examples were also checked by hand (see below).
- **Invariant assertions.** The AVL, red-black and B-tree references assert their invariants on every call. About 16,000 random runs across AVL, B-tree (orders 3 to 5), BST delete and traversals passed. About 3,000 random red-black runs passed.
- **Expression trees.** 2,000 random valid postfix expressions matched a direct Python evaluation of the built infix text. Six invalid strings returned `null`.
- **Fenwick tree.** 1,000 random cases matched the spec's `add`/`prefix` procedure for both the sums and the final cell array.
- **Union-find.** 1,000 random pair lists matched a plain set-merging model for merge count and membership.

## Method note: a cross-check that was dropped

I first tried a functional (Okasaki-style) red-black insert as a second method. It disagreed with the CLRS-style reference on both colours and shape. This is because Okasaki's recolouring differs from the CLRS fix-up rules that the spec states. The spec's worked example (black 20 with red 10 and red 30) confirms the CLRS colours. So the Okasaki version is a different algorithm here, and the reference was not changed. The Okasaki check was removed and is not counted above.

## Balanced-tree conventions: textbook status

- **AVL (`avl-insert`).** Heights with an empty tree at 0 and a leaf at 1, balance = left height minus right height, rotations LL, LR, RR, RL chosen by the new key against the child's key. This is the Adelson-Velsky and Landis scheme as stated in standard textbooks. Recognised variant: yes.
- **Red-black (`red-black-insert`).** New node red, fix-up with uncle-red recolouring and the two uncle-black rotation cases, root forced black. This is the CLRS `RB-Insert` / `RB-Insert-Fixup` variant. It is not the only red-black insert in use (Okasaki's functional version colours differently, as noted above), so the spec's choice of CLRS must be stated, and it is. Recognised variant: yes.
- **B-tree (`b-tree-insert`).** "Order" means maximum children (Knuth's m). Split at the median index floor(order/2) of an overflowing node with `order` keys. Minimum keys for non-root nodes works out to ceil(order/2) − 1, and the reference asserts it. Recognised variant: yes, Knuth's order-m B-tree with median-up splits. CLRS uses minimum degree t instead of order, so the two parameterisations differ by the mapping order = 2t.

## Spec ambiguities (not disagreements; my reading and the reason)

1. **Expression tree value range (`expression-tree`).** The spec says the value is an integer and gives no bound. A 40-character input such as `99999999999 99999999999 *` gives a value above 2^53, which JavaScript cannot hold exactly. The reference uses Python arbitrary-precision integers. The verifier did not hit this, because the generator is small. Suggest the spec either bounds the value or states that large results are out of scope.
2. **Expression tree tokens.** The spec says tokens are separated by spaces. I read this strictly: `split(" ")`, so a double space creates an empty token, which is invalid. A reader who splits on runs of whitespace would accept the same input. Suggest the spec says which.
3. **Duplicate parent edges (`lca`, `tree-height-diameter`).** The spec says every non-root node has exactly one parent. I count parent edges, so a repeated identical edge `A-B, A-B` makes B's parent count 2, which is invalid. A reader who counts distinct parent names would accept it. Suggest the spec says which.
4. **Union-find roots (`union-find`).** The spec's tie rule (the root of the first argument stays the root) fixes the roots exactly, so no ambiguity remains once the rank rule is applied as written.

## Review of summary, complexity and pseudocode

`docs/algo_specs/trees.md` does not contain summaries, complexity lines or pseudocode, so there was nothing in the allowed files to check for factual error. The 12 algorithm names in the catalogue were read and none looked factually wrong. The summaries, complexity and pseudocode live in `site/algos/trees.js`, which this validator was not permitted to open. They are not reviewed here and need a separate pass.

## Verdicts

- JS wrong: 0 cases.
- Reference fixed: 0 cases.
- Spec ambiguous: 3 cases recorded above (expression tree value range, expression tree token splitting, duplicate parent edges). None produced a disagreement.

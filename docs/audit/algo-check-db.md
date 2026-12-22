# Algorithm validation: db group

Validator: independent reference `tools/algo_ref/db.py`, written from `docs/algo_specs/db.md` and `docs/algo_catalogue.json` (group `db`, 14 algorithms). The JavaScript (`site/algos/db.js`) was not opened, and no file under `site/algos` was read.

## Result

- Algorithms checked: 14 of 14 (`bplus-insert`, `bplus-range`, `extendible-hashing`, `nested-loop-join`, `sort-merge-join`, `hash-join`, `external-sort`, `algebra-eval`, `attribute-closure`, `candidate-keys`, `minimal-cover`, `bcnf-decompose`, `lossless-chase`, `synthesis-3nf`).
- `python3 tools/verify_algos.py --files db.js`: `algorithms=14 files=1 frames=4726 tests=66 random-runs=420`, `PASS (node half)`, then `reference comparisons: 529`, `PASS`.
- Disagreements between JavaScript and reference: **none**. No verdicts were needed, and the JavaScript was not changed.

## Reference checks (scratch, not in the repo)

Scratch script: `/tmp/algo-db-validator/selftest.py`, run with `python3 -I`. It contains 14 worked examples from the spec and about 28,000 random assertions. Failures: 0.

| Algorithm | Independent check used |
|---|---|
| bplus-insert | Spec worked example. Random inputs (400): node sort order, node size at most `maxKeys`, child count = keys + 1, separator bounds, equal leaf depth, height, leaf chain equals in-order leaves, leaf keys equal the unique input keys. |
| bplus-range | Keys equal a filter over the sorted unique keys. `leavesRead` checked by simulating the scan over the leaf chain from a tree descent. |
| extendible-hashing | Spec worked example. Random inputs (400): directory size 2^d, each bucket has 2^(d-ld) directory entries with a common low-bit pattern, capacity respected, every key routed to its bucket. |
| nested-loop-join, sort-merge-join, hash-join | Each compared with a separate set-based join (500 random table pairs). The three methods are therefore also compared with one another. |
| external-sort | Output equals `sorted()`. Run count = ceil(n/B). Pass count = smallest p with k^p >= runs (400 random inputs). |
| algebra-eval | select and project compared with set comprehensions; join compared with the set-based join (400 random inputs each). |
| attribute-closure | Compared with a second fixed-point loop; order independence checked by reversing the FD list (400). |
| candidate-keys | Brute force over all subsets: minimal superkeys = superkeys with no proper subset that is a superkey, sorted by (size, string) (300). |
| minimal-cover | Equivalence both ways, every entry non-redundant, no extraneous left attribute, left sides sorted, sorted and de-duplicated output (400). |
| bcnf-decompose | Every output relation in BCNF by brute force; attributes covered; losslessness by a separate union-find chase (300). |
| synthesis-3nf | Every relation in 3NF by brute force over subsets and prime attributes; losslessness by the union-find chase; dependency preservation by the standard Z-loop (300). |
| lossless-chase | Compared with the union-find chase (500). For two-part covering decompositions, compared with the closure formula (R1 ∩ R2 -> R1 − R2 or R2 − R1 in F+). |

## Spec gaps (no JavaScript verdict needed; the reference makes the choice noted)

1. **Failing relational operations.** `algebra-eval` says the select "fails" when the attribute is not a column, and `project` requires listed names to be columns. The spec gives no result shape for failure. The reference returns `null`, following the spec's "Null" convention. Spec should state this explicitly.
2. **Malformed text tables.** A row with the wrong number of values, or an empty part, is not covered. The reference returns `null`.
3. **`project` with an empty or repeated column list.** Not covered. The reference keeps names as written (repeats allowed) and would return one empty row for an empty list. Spec should say whether repeats are rejected.
4. **Duplicates in the BCNF output.** The spec does not say whether identical relations can both be kept. The reference keeps them, as the list definition implies.

None of these produced a disagreement in the verifier run.

## Summary, complexity and pseudocode review

Not done. `docs/algo_specs/db.md` contains only input/result/conventions/worked-example sections. It has no `summary`, `complexity` or `code` fields, so there is nothing in the spec to check for factual errors. Those fields live in `site/algos/db.js`, which this validator is not permitted to open. The spec would need these fields, or a separate review, for that check.

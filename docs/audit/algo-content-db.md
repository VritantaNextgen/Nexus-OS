# Content review: db group

Reviewer: content editor, learner-facing text only. Files edited: `site/algos/db.js` (text, plus one frame line index), `docs/algo_specs/db.md` (prose). Logic, results, tests, `gen` and input keys were not changed. Scratch: `/tmp/algo-content-db`.

Verifier after edits: `python3 tools/verify_algos.py --files db.js` gives `PASS (node half)` and `reference comparisons: 529 PASS`. Frame count unchanged (4726), tests unchanged (66).

## Counts

- Factual fixes: 12 (in `db.js`).
- Clarity and disclosure fixes: 10 in `db.js`, plus 1 frame line index (C10), plus 7 spec-gap resolutions in `db.md`.
- Frame line index changed: 1 (`minimal-cover`, see item C10).

## Factual fixes (db.js)

| # | Algorithm | Change | Why |
|---|---|---|---|
| F1 | bplus-insert, summary | "A full leaf splits" becomes "A leaf that ends up with one key too many splits". | A node holding exactly `maxKeys` keys is full but does not split. It splits only when a key is added past `maxKeys`. |
| F2 | bplus-insert, complexity | `O(log n)` becomes `O(log_f n)`, f = fan-out. | Height is the log base the fan-out, as the brief states. |
| F3 | bplus-range, complexity | Descent `O(log n)` becomes `O(log_f n)`. | Same reason as F2. |
| F4 | extendible-hashing, summary | "only the directory is touched when a split needs more bits" removed. The rule now says a split moves only the bucket's keys and repoints entries, and the directory doubles only when the full bucket's local depth equals the global depth. | The old sentence misstated the split. Only the bucket is split; the directory doubles only when needed. |
| F5 | extendible-hashing, complexity | "O(1) with a bounded number of retries" becomes "O(1) expected, plus O(2^d) copies when the directory doubles". | Doubling copies all 2^d entries, which the old line hid. |
| F6 | sort-merge-join, summary | Adds "It joins on equality only." "Wins for large inputs" becomes "beats the nested loop on large inputs". | Brief: sort-merge is equality only. "Wins" overstated its standing against hash join. |
| F7 | hash-join, summary | "usually the fastest join for big tables with equal-looking keys" becomes "usually the fastest equality join when the build side fits in memory". Adds "equality only". "which is why the smaller table is the one built" replaced by "this lab always builds on the right table". | The lab always builds on the right table (spec, `hash-join` conventions). The old sentence said the opposite. |
| F8 | external-sort, preset label | "Fan-in 3 finishes sooner" becomes "Fan-in 3 on four runs: still two passes". | With 4 runs, fan-in 2 and fan-in 3 both need 2 passes (checked with `probe`). The label claimed a benefit that does not occur. Preset values are unchanged. See the note in the report. |
| F9 | algebra-eval, complexity | Project `O(n log n) with sorting for duplicates` now also says this tool checks each row against the output, `O(n²)`. | The code scans the output for each row. The textbook bound does not describe this code. |
| F10 | algebra-eval, summary | Adds that this lab uses set semantics, so it never keeps duplicate rows, and that SQL uses bags (a SELECT keeps duplicates unless DISTINCT). "because a table is a set" removed. | Brief requires this disclosure. |
| F11 | candidate-keys, summary | "a smallest set of attributes" becomes "a minimal superkey" with the note that keys can differ in size. | Candidate keys are minimal (no proper subset is a key), not necessarily minimum size. |
| F12 | candidate-keys, summary | "a set of the right size that is not minimal can be skipped" replaced by "a superkey that contains a smaller key is marked not minimal". | The tool does not skip sets. It tests every subset and marks the non-minimal superkeys (status "superkey, not minimal"). |

Reviewed and found correct (no change): B+ tree split rules and the leaf chain; range scan leaf count; extendible hashing doubling and split rule (default run traced by hand); nested-loop and hash-join algorithm text; external-sort pass count `ceil(log base fanIn of runs)` and run count `ceil(n/B)`; attribute closure; minimal cover order; BCNF split and tree; chase default run (`b1C` becomes `aC`); 3NF synthesis steps; the claim that greedy search finds one key in polynomial time.

## Clarity and disclosure fixes (db.js)

| # | Algorithm | Change | Why |
|---|---|---|---|
| C1 | bplus-insert, summary | Defines "separator" (a key a parent uses to choose a child). | Term used before it is defined. |
| C2 | extendible-hashing, summary | Defines global depth and local depth. Discloses that this lab uses the low bits of the key itself and a real index hashes first. | Terms used in notes before definition. Undisclosed simplification. |
| C3 | external-sort, summary | Defines the head of a run. Discloses that fan-in is a free choice here: a real merge needs fan-in at most B - 1, and this lab allows fan-in 3 with B = 2. | Term used in notes. Undisclosed memory simplification. |
| C4 | external-sort, complexity | "log base k" becomes "log base fanIn ... not counting run formation". | The symbol `k` is not an input name; the pass count excludes run formation. |
| C5 | attribute-closure, summary | "superkey" now "superkey of the relation ... every attribute of the relation". | Superkey is defined relative to the relation's attributes. |
| C6 | candidate-keys, summary | Rewritten so that "superkey" is defined first, then "candidate key", then the search. | Definitions were out of order. Combined with F11 and F12. |
| C7 | minimal-cover, summary | "extraneous" defined: a left-side attribute the dependency does not need. | Term used in notes before definition. |
| C8 | bcnf-decompose, summary | Defines a violation: a dependency whose left side is not a superkey. | Term used before definition. |
| C9 | lossless-chase, summary | Defines the distinguished symbol before it is used. | Used in the summary before it was defined. |
| C10 | minimal-cover, frame line index (code, `coverSteps`) | The note "Without a, ... so a is extraneous" now lights pseudocode line 2 ("if it does, a is extraneous: drop it") instead of line 1. The "keep a" notes still light line 1 (the test). Only the one default-run note changes. | Per the brief: the note states the drop decision, which is line 2. The code change is a single index in the `say(...)` call. |
| C11 | 3NF synthesis, summary | Defines a scheme: a set of attributes that becomes one table. | Term used before definition. |

## Spec gaps resolved (docs/algo_specs/db.md)

| # | Section | Change | What the code does |
|---|---|---|---|
| S1 | Common conventions, Null and Rejected input | Null: no algorithm in this group returns null; rejected input gives an error. New bullet: text that breaks an input rule (malformed table, repeated or missing column, unknown attribute, condition not `attr = value`, empty projection list) is rejected with an error and gives no result, and is outside the contract. | `run` throws `Error` for each case (checked by probe: "no column named city", "needs 2 values", "name the columns to keep"). |
| S2 | Common conventions, text tables | Empty parts (for example from a trailing `;`) are dropped. | `parseTable` filters empty parts. |
| S3 | algebra-eval, select | Non-matching `attr = value` text is rejected; a missing attribute is rejected (was "the operation fails"). | Throws. |
| S4 | algebra-eval, project | List must not be empty; a repeated name is kept once at its first place. | `attrList` removes duplicates keeping the first; empty list throws. Probe: `"id id"` gives columns `["id"]`. |
| S5 | lossless-chase | Empty parts are dropped; a part naming an attribute not in `attrs` is rejected. | Probe: `"A B; "` is accepted as one part; `"A B; B X"` throws. |
| S6 | bcnf-decompose, result | Identical relations are both kept; the code never removes one. | Leaves are pushed without de-duplication. A scan of 91 small inputs found no duplicate leaves. |
| S7 | external-sort, conventions | Memory limit not enforced: fanIn may exceed buffer - 1. | `run` has no check on fanIn against buffer. Probe: B = 2, fanIn = 3 runs. |

The Python reference (`tools/algo_ref/db.py`, not edited) returns `null` for the rejected inputs in S1, S3 and S5. The validator's `gen` and tests never produce them, so there is no disagreement, and the spec now says those inputs are outside the contract.

# Algorithm check: linear group

Validator audit for `site/algos/linear.js` against `tools/algo_ref/linear.py`.
Inputs to the validator: `docs/algo_catalogue.json`, `docs/algo_specs/linear.md`, `tools/algo_ref/examples.py` (shape only). The validator did not open `site/algos/linear.js` or any other file under `site/algos/`.

## Result

- Algorithms in the group: 12 (`stack-ops`, `circular-queue`, `deque-ops`, `balanced-brackets`, `shunting-yard`, `postfix-eval`, `linked-list-reverse`, `floyd-cycle`, `merge-sorted-lists`, `next-greater`, `lru-cache`, `sparse-matrix`).
- Verifier run: `python3 tools/verify_algos.py --files linear.js`
  - `algorithms=12 files=1 frames=4236 tests=58 random-runs=360`
  - `PASS (node half)`
  - `reference comparisons: 360` (12 algorithms x 30 random inputs), `PASS`
- Disagreements between the JavaScript and the reference: **0**.
- Reference fixed during the check: **0**.
- JavaScript changed: **none**.

## Reference self-check

Before the verifier run, the reference was checked against the spec's own worked examples and some edge cases (60 cases, scratch file `/tmp/algo-linear-validator/spec_examples.py`). This checks the reference, not the JavaScript. Coverage includes:

- every worked example in the spec (stack, circular queue, deque, three bracket cases, three shunting-yard cases, postfix, reversal, three Floyd cases, merge, next-greater, LRU, sparse matrix);
- postfix truncation toward zero (`7 2 /` gives 3, `1 2 - 2 /` gives 0), division by zero, the safe-integer limit, and too few operands;
- shunting-yard rejections (`3 4`, `()`, `(1 + 2`, `-3`) and `12 + 007` keeping leading zeros;
- empty texts, refused pops and enqueues, capacity 1, sparse duplicate positions with value 0, and single-matrix cancellation.

One of these 60 cases was my own mistake in the test expression (`0 1 2 - 2 /` leaves two values on the stack). I corrected the test case. The reference was not changed.

## Methods used by the reference

Each reference uses a method other than the spec's pseudocode where practical:

- stack and queue ops: `collections.deque`; LRU: `collections.OrderedDict`;
- postfix: generated Python expression evaluated with `eval`, with truncating division by `fractions.Fraction` and a per-operation range check;
- shunting yard: recursive precedence-climbing parse, then postfix output from the tree;
- balanced brackets: bracket-pair reduction to a fixed point, with the failure index taken from the reduced prefix;
- linked-list reverse: recursive pointer reversal on real node objects;
- Floyd: visited-set walk from node 0 (the first node reached twice is the cycle start);
- merge: `heapq.merge` after the sorted check;
- next-greater: brute-force scan to the right;
- sparse matrix: dictionary sum by position, zeros dropped, sorted output.

Every reference returns a unique answer, so no `CHECK` entries were needed.

## Disagreements

None. All 360 comparisons (12 algorithms x 30 random inputs) agreed.

## Factual and ambiguity findings in `docs/algo_specs/linear.md`

The spec has no `summary` or `complexity` fields. Its pseudocode appears in the **Conventions** lines, which I checked for factual accuracy. All the worked examples and conventions I checked are correct against the textbook definitions. I found no factual errors. The following points are ambiguous or unstated:

1. **Whitespace-only pieces in operation text.** The shared rule says empty pieces are ignored and lists only pieces before the first comma, after the last comma, or between two commas. It does not say whether a piece containing only spaces or tabs counts as empty. The reference ignores it. The spec should state this.
2. **Input length limits are not enforced by the grammar.** Limits such as "at most 60 characters" are stated for each input, but the spec does not say what happens to longer text. The reference does not reject it. This is only reachable if the engine passes longer text, and the engine bounds the inputs.
3. **Out-of-range `capacity` and `rows`/`cols` values.** The spec gives ranges (1 to 6, 1 to 5), but does not say what to return for a value outside the range. The reference returns `null`. The engine input types should make this unreachable.
4. **Shunting yard, validity of a whitespace-only or empty string.** The spec says an empty text, or text of spaces only, gives `""`. The reference does the same.
5. **Floyd, `next` entries.** The spec says entries below -1 or at or above the node count give `null`. The reference does the same, and checks this before the empty-list rule. Both give the same result for the empty list, since there are no entries.

No changes to the spec are required for the validator's verdicts. Items 1 to 3 are worth a line in the spec so that a second implementer does not have to guess.

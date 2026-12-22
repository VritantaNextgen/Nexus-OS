# Algorithm content review: linear group

Reviewer: content editor. Scope: learner-facing text only in `site/algos/linear.js` (summary, complexity, name, family, pseudocode, input labels, preset labels, note strings) and the prose of `docs/algo_specs/linear.md`. No logic, results, tests, generators or input keys were changed. No pseudocode line was added or removed, so every frame's line index still points at the same line.

## Checks made

- Every summary and complexity line checked against the textbook definition. Stack and queue operations are O(1). The ring buffer is O(1) with wrap-around. Balanced brackets are O(n). Shunting-yard, postfix, reversal, Floyd, merge, next-greater and LRU are O(n) or O(1) per operation as stated. Sparse matrix add is linear in the number of stored entries after sorting.
- Every default run's notes were rechecked by hand against the state each step describes. The stack, ring, deque, bracket, shunting-yard, postfix, reversal, Floyd, merge, next-greater, LRU and sparse-matrix traces were all checked. Their results match the spec's worked examples.
- Every frame's pseudocode index was checked against its step.
- Names checked against standard usage: "Circular queue (ring buffer)", "Double-ended queue (deque)", "Floyd cycle detection (tortoise and hare)", "Next greater element (monotonic stack)", "LRU cache", "Shunting yard". All are standard.

## Factual fixes (7)

1. **deque summary, "A real deque is a ring buffer, so every end operation is O(1)."** Overclaim. A ring buffer is one common implementation of a deque. A doubly linked list is another, and both give O(1) at each end. Changed to "A deque is often built as a ring buffer or a doubly linked list, and either way every end operation is O(1)."
2. **deque complexity, "O(1) with a ring buffer (the lab picture shifts)".** Incomplete to match fix 1. Changed to "O(1) with a ring buffer or linked list (the lab picture shifts)".
3. **shunting-yard summary, "An operator waits on the stack until an operator that binds less tightly arrives, which pops it."** Imprecise. An operator of equal precedence also pops a left-associative operator, and a closing bracket pops everything down to its opener. Changed to "until a new operator that binds no more tightly arrives (or a closing bracket does), and that pops it."
4. **postfix-eval complexity, "(at most about n/2 in practice)".** Vague. The bound follows from the rules: each operator needs two numbers to pop and leaves one, so a valid expression has about one operator for each extra number, and the stack holds at most about n/2 values. Changed to "(at most about n/2, because a valid expression has about one operator for each extra number)".
5. **merge-sorted-lists, default-run final note, "List B is used up, so copy the rest of it: 8 9."** Wrong. In the default input the last value taken was 7 from list A, so list A is used up. The 8 and 9 come from list B. The note's list name was taken from the wrong variable, and the same bug applies to every case in which the rest is copied. Changed to "List ${fromA ? 'B' : 'A'} is used up, so copy the rest of List ${fromA ? 'A' : 'B'}", which names the used-up list and the list copied from.
6. **LRU summary, "Real caches pair a hash map ... with a doubly linked list".** Overclaim. Many real caches do this, not all. Changed to "Many real caches pair ...".
7. **sparse-matrix complexity, "O(p + q) after sorting".** Incomplete. The stated time leaves out the sort. Changed to "O(p + q) for the merge, for p and q stored entries (the sort first costs O(p log p + q log q))".

## Clarity fixes (7 edits, plus 2 spec edits)

8. **stack-ops summary, "The last value in is the first out, which is why people call it last in, first out."** Circular. Changed to state the rule first and then name it: "Values come off in the reverse of the order they went on. Computer science calls this last in, first out (LIFO)."
9. **balanced-brackets summary, "if it does not, the text is wrong."** Vague. Changed to "the text is not balanced."
10. **shunting-yard frames, "Nothing on the stack binds as tightly as ..., so push it."** Misleading. A pop happens when the stack top binds as tightly (for a left-associative operator), so "as tightly" describes the case that pops. Changed to "Nothing on the stack binds more tightly than ..., so push it." (default-run frames for "+", "*" and "-").
11. **floyd-cycle summary, "reset one pointer to the head and move both one step at a time".** Ambiguous about which pointer stays. Changed to "reset one pointer to the head, keep the other at the meeting point, and move both one step at a time".
12. **merge-sorted-lists frames, "1 <= 2, so take 1 from A. Ties go to A, which keeps equal values in order."** Misleading. The tie rule was attached to comparisons that were not ties. Changed to "... so take 1 from A (on a tie, A goes first)." The same change applies to the two other comparisons with this template.
13. **sparse-matrix summary, "Both lists are kept sorted row by row".** Inconsistent with the pseudocode, which sorts the lists in step 0. Changed to "Both lists are first sorted row by row".
14. **sparse-matrix frames, "comes first in row-major order."** Term used without definition. Changed to "comes first in row-major order (row first, then column)." in both comparison notes.

## Spec edits (docs/algo_specs/linear.md, from the check audit)

15. **Whitespace-only pieces.** The audit found no rule for a piece holding only spaces or tabs. Added: "A piece that holds only spaces or tabs is empty too."
16. **Input limits and ranges.** The audit found no rule for text longer than its limit, or a value outside its range. Added to the shared rules: the lab rejects such input with an error, and it has no result. This matches the engine, which throws for text longer than the stated maximum.

## Items checked and left unchanged

- All summaries not listed above, including the circular queue, bracket pairing, shunting-yard precedence and associativity, postfix truncation toward zero, Floyd's two phases, merge tie rule, next-greater stack rule, and the sparse-matrix duplicate rule.
- The spec's worked examples for all twelve entries.
- The audit's items 4 and 5 (empty or spaces-only shunting-yard input, and Floyd's `next` range check). The spec already states both rules, so no change was needed.

## Verifier

`python3 tools/verify_algos.py --files linear.js`: `algorithms=12 files=1 frames=4236 tests=58 random-runs=360`, `PASS (node half)`, `reference comparisons: 462`, `PASS`. The comparison count is higher than the 360 in the earlier check audit, which counted only the random runs. The verifier was not changed.

## Totals

- Factual fixes: 7 (fixes 1 to 7).
- Clarity fixes: 7 JavaScript edits (fixes 8 to 14, with fix 12 applying to three comparisons and fix 14 to two notes), plus 2 spec edits (fixes 15 and 16).
- Logic, results, tests, generators and input keys changed: none.

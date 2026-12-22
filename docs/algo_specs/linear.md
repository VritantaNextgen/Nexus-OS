# Algorithm Lab spec: linear group

This file is the contract for `site/algos/linear.js`. A second implementer must be able to produce the same result from this text alone.

## Shared rules

### Whole numbers and number lists
- A **whole number** is an optional leading `-` followed by one or more digits (`0`, `7`, `-3`, `007` are all whole numbers; `-0` is read as `0`). A leading `+` is not allowed.
- A **number list** (input type `numbers`) is written with spaces or commas between the numbers. An empty text is an empty list. Every number must be a whole number inside the bounds stated for that input.

### Operation text (for stack, queues, deque, LRU)
- Operations are separated by commas. Empty pieces (before the first comma, after the last comma, or between two commas) are ignored, so an empty text is zero operations. A piece that holds only spaces or tabs is empty too.
- An operation is a **verb** followed by whole numbers, separated by one or more spaces (tabs count as spaces). Verbs are case-insensitive (`PUSH 3` is the same as `push 3`).
- Each verb takes a fixed count of numbers, listed in its algorithm section. Every number must be a whole number from **-99 to 99** inclusive.
- **Invalid text**: any piece that has an unknown verb, the wrong count of numbers, or a number outside the grammar above. An invalid text gives **result `null`** for the whole run.
- Operations are numbered 1, 2, 3, ... in the order they are written. "Operation n" in a result always means the n-th operation of the text, counting only operations (empty pieces are not counted).
- A **refused** operation is one that cannot be done (for example popping an empty stack). A refused operation changes nothing, is recorded by its operation number, and the run carries on with the next operation. A refused operation is not an invalid text.

- **Input limits**: the lab rejects text longer than its stated maximum length, and any number or count outside its stated range. Such input is rejected with an error and has no result.

### Results
- Results are JSON. Use `null` for "no answer". Never use undefined.
- Lists in results keep the order described in each section.

---

## stack-ops

**Input:**
- `ops`: text, at most 60 characters, operation grammar above. Verbs: `push N` (one number, -99 to 99) and `pop` (no numbers).

**Result:** an object `{ "popped": [...], "final": [...], "refused": [...] }`
- `popped`: the values taken off by `pop` operations, in the order they were popped.
- `final`: the values left in the stack, **bottom first** (the first pushed value that is still there is first; the top is last).
- `refused`: the operation numbers of `pop` operations that were refused, in order.

**Conventions:**
- The stack starts empty. `push N` puts N on top.
- `pop` on an empty stack is refused.
- The top is the last element of `final`.

**Worked example:** `ops` = `push 3, push 5, pop, push 7, pop`
- Operation 1 pushes 3: stack is [3].
- Operation 2 pushes 5: stack is [3, 5].
- Operation 3 pops 5: popped [5], stack is [3].
- Operation 4 pushes 7: stack is [3, 7].
- Operation 5 pops 7: popped [5, 7], stack is [3].
- Result: `{"popped": [5, 7], "final": [3], "refused": []}`

---

## circular-queue

**Input:**
- `ops`: text, at most 120 characters, operation grammar above. Verbs: `enqueue N` (one number, -99 to 99) and `dequeue` (no numbers).
- `capacity`: whole number from 1 to 6, the number of slots in the ring.

**Result:** an object `{ "dequeued": [...], "final": [...], "refused": [...] }`
- `dequeued`: the values taken out by `dequeue`, in order.
- `final`: the values still queued, **front first**.
- `refused`: the operation numbers of refused operations, in order.

**Conventions:**
- Slots are numbered 0 to capacity-1. At the start `head = 0`, `tail = 0`, `count = 0`, and every slot is empty.
- `enqueue x`: if `count == capacity`, refuse it (the queue is full, even when head and tail point at the same slot). Otherwise `slots[tail] = x`, then `tail = (tail + 1) mod capacity`, then `count = count + 1`.
- `dequeue`: if `count == 0`, refuse it. Otherwise take `x = slots[head]`, add x to `dequeued`, then `head = (head + 1) mod capacity` and `count = count - 1`.
- `final` lists the values in slots `head`, `head+1`, ... (mod capacity), for `count` values.

**Worked example:** capacity 4, `ops` = `enqueue 3, enqueue 5, dequeue, enqueue 7, enqueue 9, enqueue 1, enqueue 2, dequeue`
- Ops 1 and 2 write 3 and 5 into slots 0 and 1; tail is 2, count 2.
- Op 3 takes 3 from slot 0; head is 1, count 1. dequeued [3].
- Ops 4 and 5 write 7 and 9 into slots 2 and 3; tail wraps to 0, count 3.
- Op 6 writes 1 into slot 0; tail is 1, count 4 (full).
- Op 7 (enqueue 2) is refused because the queue is full. refused [7].
- Op 8 takes 5 from slot 1; head is 2, count 3. dequeued [3, 5].
- `final` starts at slot 2: 7, 9, 1.
- Result: `{"dequeued": [3, 5], "final": [7, 9, 1], "refused": [7]}`

---

## deque-ops

**Input:**
- `ops`: text, at most 80 characters, operation grammar above. Verbs: `push_front N` (one number), `push_back N` (one number), `pop_front` (no numbers), `pop_back` (no numbers). The numbers are -99 to 99.

**Result:** an object `{ "popped": [...], "final": [...], "refused": [...] }`
- `popped`: the values taken out by `pop_front` and `pop_back`, in the order taken out (whichever end they came from).
- `final`: the values left, **front first** (the first element of the sequence is the front).
- `refused`: the operation numbers of refused pops, in order.

**Conventions:**
- The deque starts empty. The sequence is read from front to back.
- `push_front x` puts x at the front. `push_back x` puts x at the back.
- `pop_front` takes the front value; `pop_back` takes the back value. Either one on an empty deque is refused.

**Worked example:** `ops` = `push_back 1, push_back 2, push_front 0, pop_back`
- Op 1: [1]. Op 2: [1, 2]. Op 3 puts 0 at the front: [0, 1, 2].
- Op 4 takes the back value 2: popped [2]; deque is [0, 1].
- Result: `{"popped": [2], "final": [0, 1], "refused": []}`

---

## balanced-brackets

**Input:**
- `brackets`: text, at most 30 characters. Only the characters `(`, `)`, `[`, `]`, `{` and `}` are allowed. **Any other character, including a space**, makes the text invalid, and the result is `null`. An empty text is allowed.

**Result:** an object `{ "balanced": true or false, "at": index or null }`
- `balanced`: true when the brackets are balanced.
- `at`: null when balanced. Otherwise the 0-based index in the text of the character where the problem was found (see conventions).

**Conventions:**
- Each character is one position; indexes count from 0 at the first character.
- Use a stack of (character, index) pairs. Go through the text from left to right.
- An opener `(`, `[` or `{` is pushed.
- A closer `)`, `]` or `}` must match the top of the stack. If the stack is empty, or its top is not the matching opener, the text fails at this closer: `balanced` is false and `at` is this closer's index. Stop reading.
- Otherwise the top is popped.
- After the last character: if the stack is empty, the text is balanced (`at` null). If it is not empty, the text is not balanced and `at` is the index of the **bottom** element of the stack, that is the leftmost opener that is never closed.

**Worked examples:**
- `brackets` = `{[()]}` gives `{"balanced": true, "at": null}`.
- `brackets` = `{[(])}`: index 3 is `]` but the top is `(`, so the result is `{"balanced": false, "at": 3}`.
- `brackets` = `(()`: index 2 pops the opener at index 1; index 0 is never closed, so the result is `{"balanced": false, "at": 0}`.

---

## shunting-yard

**Input:**
- `expr`: text, at most 40 characters, an infix expression. Allowed characters: digits `0`-`9`, the operators `+ - * / ^`, the brackets `( )`, and the space character. A **number** is a maximal run of digits (so `12` is one number and `1 2` is two numbers). Spaces only separate tokens. Any other character, including a tab, makes the result `null`.

**Validity (result `null` when any rule fails):** go through the tokens from left to right, keeping a flag `expectOperand` that starts as true and a counter `depth` that starts at 0.
- A number: it is only allowed when `expectOperand` is true; then set `expectOperand` to false.
- `(`: only allowed when `expectOperand` is true; add 1 to `depth`. `expectOperand` stays true.
- `)`: only allowed when `expectOperand` is false, and `depth` must be above 0; subtract 1 from `depth`. `expectOperand` stays false.
- An operator: only allowed when `expectOperand` is false; then set `expectOperand` to true.
- After the last token, if there are any tokens: `expectOperand` must be false and `depth` must be 0.
- An empty text (or text of spaces only) is valid and gives the empty string.
- This means `3 4` (two numbers together), `+ 3` (no left operand), `3 +` (ends too early), `(1 + 2` (not closed) and `()` (empty group) all give `null`. Unary minus is not supported, so `-3` gives `null`.

**Result:** a string. For a valid expression it is the postfix form, tokens separated by single spaces. Number tokens are copied exactly as typed (leading zeros kept). Empty text gives `""`.

**Conventions (for a valid expression):**
- Precedence: `^` is 3; `*` and `/` are 2; `+` and `-` are 1.
- `^` is right-associative; `+`, `-`, `*` and `/` are left-associative.
- Output starts empty; the operator stack starts empty.
- A number goes straight to the output.
- `(` is pushed onto the operator stack.
- `)` pops operators to the output until a `(` is at the top; that `(` is popped and discarded.
- An operator `o`: while the stack top is an operator (not `(`) and either its precedence is greater than the precedence of `o`, or its precedence equals that of `o` and `o` is not `^`, pop the top to the output. Then push `o`.
- At the end, pop every remaining operator to the output.

**Worked examples:**
- `expr` = `3 + 4 * 2 / (1 - 5)` gives `"3 4 2 * 1 5 - / +"`.
  - `*` is pushed above `+`; `/` pops `*` (equal precedence, left-associative) and then waits above `+`; inside the brackets `-` waits above `(`; `)` pops `-`; the end pops `/` then `+`.
- `expr` = `2 ^ 3 ^ 2` gives `"2 3 2 ^ ^"` (the second `^` is not popped by the first, because `^` is right-associative).
- `expr` = `8 - 3 - 2` gives `"8 3 - 2 -"`.
- `expr` = `3 + * 4` gives `null` (an operator with no left operand).

---

## postfix-eval

**Input:**
- `expr`: text, at most 40 characters. Tokens are separated by one or more whitespace characters (spaces or tabs). Each token is either a **non-negative whole number** (digits only, no sign) or exactly one of `+`, `-`, `*`, `/`. Any other token makes the result `null`.

**Result:** a whole number (the value) or `null`.

**Conventions:**
- Use one operand stack, starting empty.
- A number token is pushed.
- An operator token needs at least two values on the stack. If there are fewer than two, the result is `null`. Pop `b` (the top), then pop `a`, and push `a op b`.
- `+`, `-` and `*` are ordinary integer arithmetic (a result can be negative).
- `/` is integer division that **truncates toward zero** (`Math.trunc(a / b)`): `7 / 2` is 3, and `-1 / 2` is 0. If `b` is 0, the result is `null`.
- A result of negative zero is written as `0`.
- At the end the stack must hold exactly one value; that value is the result. Otherwise the result is `null`.
- Empty text gives `null`.
- Exactness limit: a number token, or the result of any operation, outside the safe integer range -9007199254740991 to 9007199254740991 makes the whole result `null`. (Check each result as it is made; a result that is too large makes the run `null` at that point.)

**Worked example:** `expr` = `3 4 2 * + 1 -`
- Push 3, 4, 2. `*` pops 2 and 4, pushes 8. `+` pops 8 and 3, pushes 11. Push 1. `-` pops 1 and 11, pushes 10.
- Result: `10`.

---

## linked-list-reverse

**Input:**
- `values`: number list, at most 8 numbers, each a whole number from -99 to 99. The values are the nodes in list order; the first value is the head.

**Result:** the values of the reversed list, **head first**, as a JSON array. An empty input gives `[]`.

**Conventions:**
- Duplicates are kept.
- Standard iterative reversal with three pointers, `prev` (starts as null), `cur` (starts at the head) and `next`. While `cur` is not null: `next = cur.next`; `cur.next = prev`; `prev = cur`; `cur = next`.
- At the end `prev` is the new head. The result is read by following the `next` pointers from `prev` until null.

**Worked example:** `values` = `1 2 3 4`
- After reversal the chain is 4 -> 3 -> 2 -> 1 -> null.
- Result: `[4, 3, 2, 1]`.

---

## floyd-cycle

**Input:**
- `next`: number list, at most 10 numbers, each a whole number from -1 to 9. Number i (counting from 0) says where node i points: `next[i]` is the index of the next node, and `-1` means null. Node 0 is the head.

**Result:** an object `{ "cycle": true or false, "start": index or null }`
- `cycle`: true when following the pointers from node 0 goes round forever.
- `start`: the index of the first node of the cycle (the node the cycle returns to), or `null` when there is no cycle.

**Conventions:**
- If any entry is less than -1 or at least the number of nodes, the result is `null`. Example: `next` = `5` with one node.
- An empty list (`next` empty) gives `{"cycle": false, "start": null}`.
- Phase 1: `slow = 0`, `fast = 0`. Repeat: if `fast == -1` or `next[fast] == -1`, there is no cycle; stop. Otherwise `slow = next[slow]` and `fast = next[next[fast]]` (`fast` may become -1 here). If `slow == fast`, a cycle exists; go to phase 2.
- Phase 2: `p = 0`; while `p != slow`: `p = next[p]` and `slow = next[slow]`. The result `start` is `p`.
- A self-loop (`next` = `0`) gives `{"cycle": true, "start": 0}`.

**Worked examples:**
- `next` = `1 2 3 1` gives `{"cycle": true, "start": 1}`.
- `next` = `1 2 3 4 2` (a tail 0 -> 1 -> 2, then the cycle 2 -> 3 -> 4 -> 2) gives `{"cycle": true, "start": 2}`.
- `next` = `1 2 -1` gives `{"cycle": false, "start": null}`.

---

## merge-sorted-lists

**Input:**
- `a`: number list, at most 8 numbers, whole numbers from -99 to 99.
- `b`: number list, at most 8 numbers, whole numbers from -99 to 99.

**Result:** the merged list as a JSON array of all values from `a` and `b`, sorted from smallest to largest. If `a` or `b` is not sorted (non-decreasing: some value is bigger than the value after it), the result is `null`.

**Conventions:**
- Check `a` first, then `b`; either check failing gives `null`.
- Pointers `i = 0` (into `a`) and `j = 0` (into `b`). While both have items: if `a[i] <= b[j]`, append `a[i]` and advance `i`; otherwise append `b[j]` and advance `j`.
- Ties go to `a`, so equal values keep their original order.
- When one list is used up, append the rest of the other list in order.
- Two empty lists give `[]`.

**Worked example:** `a` = `1 4 7`, `b` = `2 3 8 9`
- Take 1 (a), 2 (b), 3 (b), 4 (a), 7 (a). `a` is used up, so append 8 and 9.
- Result: `[1, 2, 3, 4, 7, 8, 9]`.

---

## next-greater

**Input:**
- `values`: number list, at most 10 numbers, whole numbers from -99 to 99.

**Result:** a JSON array with one entry per value, in the same order. Entry i is the first value to the right of position i that is **strictly greater** than `values[i]`, or `null` when there is no such value. Equal values do not count as greater.

**Conventions:**
- Stack algorithm, positions counted from 0. For i from 0 to n-1: while the stack is not empty and `values[top] < values[i]`, set `answer[top] = values[i]` and pop. Then push i.
- Positions still on the stack at the end keep `null`.
- An empty input gives `[]`.

**Worked example:** `values` = `2 1 2 4 3`
- Position 1 (value 1) is answered by 2 at position 2. Position 0 (value 2) is answered by 4 at position 3. Position 2 (value 2) is answered by 4. Positions 3 and 4 (values 4 and 3) have no greater value to their right.
- Result: `[4, 2, 4, null, null]`.

---

## lru-cache

**Input:**
- `ops`: text, at most 120 characters, operation grammar above. Verbs: `put K V` (two numbers: key K and value V) and `get K` (one number: key K). Keys and values are whole numbers from -99 to 99.
- `capacity`: whole number from 1 to 5, the number of keys the cache can hold.

**Result:** an object `{ "gets": [...], "order": [...] }`
- `gets`: one entry for each `get` operation, in order: the value found, or `null` for a miss.
- `order`: the keys in the cache, **least recently used first** (the first key is the next one to be evicted).

**Conventions:**
- The cache starts empty. Keys are unique.
- `get K`: if K is cached, its value is the answer and K becomes the most recently used key. If not, the answer is `null` and nothing changes. A `get` counts as a use.
- `put K V` when K is cached: its value becomes V and K becomes the most recently used key. No eviction happens.
- `put K V` when K is not cached: if the cache holds `capacity` keys, the least recently used key (the first in `order`) is evicted first. Then K is inserted with value V as the most recently used key.
- A `put` never produces an entry in `gets`. No operation is refused.

**Worked example:** `ops` = `put 1 10, put 2 20, get 1, put 3 30, get 2`, `capacity` = 2
- Put 1 and put 2: order [1, 2]. Get 1 returns 10 and makes 1 most recent: order [2, 1].
- Put 3 finds the cache full, so 2 (least recent) is evicted: order [1, 3].
- Get 2 is a miss.
- Result: `{"gets": [10, null], "order": [1, 3]}`

---

## sparse-matrix

**Input:**
- `a`: text, at most 200 characters: triplets separated by commas. Each triplet is three whole numbers `row column value`, separated by one or more spaces or tabs. Empty pieces are ignored, so an empty text means no entries. Each value must be a whole number from -1000000000 to 1000000000; a value outside that range makes the result `null`.
- `b`: same format as `a`.
- `rows`: whole number from 1 to 6, the number of rows in both matrices.
- `cols`: whole number from 1 to 6, the number of columns in both matrices.

**Result:** a JSON array of triplets `[row, column, value]` for the sum, sorted by row, then by column. Entries whose sum is 0 are not included. Empty result is `[]`. Result is `null` if any of these holds (checked for `a` first, then `b`):
- a triplet is not three whole numbers, or a value is outside -1000000000 to 1000000000;
- a row is below 0 or at least `rows`, or a column is below 0 or at least `cols`;
- the same position (row, column) appears twice in one matrix. This counts even when the value is 0.

**Conventions:**
- Within each matrix, a triplet with value 0 is not stored (it contributes nothing), but its position still counts for the duplicate rule.
- Both stored lists are sorted by (row, column) first. Pointers `i` and `j` start at 0.
- While both lists have entries, compare `A[i]` and `B[j]` by (row, column):
  - same position: the values add; if the sum is 0, nothing is output, otherwise `[row, column, sum]` is output; advance both pointers;
  - otherwise the entry with the smaller position is output and its pointer advances.
- When one list is used up, the rest of the other list is output in order.
- Output positions are strictly increasing, so the output is already sorted.

**Worked example:** `a` = `0 0 5, 1 2 3, 2 2 7`, `b` = `0 0 -5, 1 0 4, 2 1 4, 2 2 1`, `rows` = 3, `cols` = 3
- (0,0): 5 + (-5) = 0, dropped.
- (1,2) against (1,0): (1,0) is smaller, so output [1, 0, 4].
- (1,2) against (2,1): (1,2) is smaller, so output [1, 2, 3].
- (2,2) against (2,1): (2,1) is smaller, so output [2, 1, 4].
- (2,2) with (2,2): 7 + 1 = 8, output [2, 2, 8].
- Result: `[[1, 0, 4], [1, 2, 3], [2, 1, 4], [2, 2, 8]]`

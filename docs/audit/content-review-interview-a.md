# Content review A: interview concept entries (prog., dsa., db., os.)

Scope: the 192 `concept` entries in `data/interview.json` whose `skill` starts with `prog.`, `dsa.`, `db.` or `os.`.
Each question and model answer was checked as a strict interviewer would: factual accuracy, precision, and whether a strong candidate would say it.

Result: 192 reviewed, 10 changed (9 answers, 1 question with its answer), 182 left as written.

Only `q` and `a` text changed. Skills, order, keys and the 1-space JSON format are unchanged. Edits were applied by load-modify-save with exact-match checks, so other reviewers' entries were not touched.

## Changes

| # | Skill | Question (short) | Change: before → after | Why |
|---|---|---|---|---|
| 1 | prog.control | Exceptions vs error codes | "cannot be silently ignored" → exceptions propagate to a handler, but an empty catch block can still swallow one | Factually wrong. Exceptions can be silently discarded. |
| 2 | prog.pointers | Dangling pointer vs leak | "Smart pointers and ownership rules prevent both" → "largely prevent both; sanitisers catch what remains" | Overclaim. Smart pointers do not stop dangling references or raw-pointer misuse. |
| 3 | prog.poly | Diamond problem | "Java and C# avoid it by allowing only single class inheritance plus interfaces" → classes cannot form the diamond, but conflicting interface default methods must be overridden | Misleading. Java default methods can produce the same clash. |
| 4 | prog.paradigms | Closure | Loop-capture bug stated generally → stated for languages that capture the variable (Python, JavaScript with `var`) | Imprecise. Languages that capture values do not show the bug. |
| 5 | db.algebra | Relational division | SQL HAVING COUNT(DISTINCT course) = number of courses → restrict rows to courses in S, then count against the courses in S | Wrong SQL. Without the restriction, enrolments in courses outside S can satisfy the count. |
| 6 | db.algebra | Selection pushdown | "often reducing work by orders of magnitude" → "the saving can be large when the predicate is selective" | Unsupported magnitude claim. |
| 7 | db.index | When an index does not help | Function wrapping the column → adds "and no index on that expression exists" | Imprecise. Expression and functional indexes do serve `LOWER(email) = ...`. |
| 8 | db.isolation | MVCC | "readers never block writers and writers never block readers" → plain reads and writers do not wait for each other; locking reads and write-write conflicts still block | Overclaim. `SELECT ... FOR UPDATE` and write-write conflicts block. |
| 9 | os.replace | Effective access time | Question gave no numbers; answer silently assumed 100 ns and 8 ms → question states 100 ns, 8 ms and p = 0.001; answer restates the arithmetic (8,099.9 ns, about 8,100 ns) | Ambiguous question. The answer depended on values the candidate was never given. |
| 10 | os.fs_admin | RAID levels | "RAID 1 mirrors: survives a disk failure at 50% capacity" → "mirrors each disk: survives one failure, but only half the raw capacity is usable" | Misleading wording. The 50% figure is usable capacity, not survivability. |

## Checked and left as written

Arithmetic and worked examples were recomputed and are correct: the struct padding sizes (12 vs 8 bytes), the heapify bound, the Belady FIFO faults (9 with 3 frames, 10 with 4), the greedy coin-change counterexample (1, 3, 4 for amount 6), the RAID 5 capacity, `lsof +L1`, and the file permission examples.

Complexity, pointer, heap, graph, DP, transaction, locking and OS scheduling claims were checked against standard definitions and left as written.

## Verification

`python3 tools/verify_interview.py` reports PASS (concept: 384 questions over 64 skills). Nothing was committed.

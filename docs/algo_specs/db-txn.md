# db-txn group: specification

This file is the contract for `site/algos/db-txn.js`. A second implementer should be able to produce the same `result` for every input from this file alone. Every rule that changes an outcome is written here.

## Common conventions

- **Transactions** are numbered 1 to 9. A smaller number is an older transaction (its timestamp is its number).
- **Items** are one capital letter, A to Z.
- **Schedule text** is operations separated by one or more spaces, in the order they arrive:
  - `R<t>(<x>)` transaction t reads item x; `W<t>(<x>)` transaction t writes x; `C<t>` transaction t commits.
  - Any other token is an error. A transaction may not have an operation after its own `C`. At most 40 operations.
  - Empty text is an empty schedule.
- **Log text** is records separated by commas. Each record starts with its **LSN**, which must be 1, 2, 3, ... in order:
  - `<lsn> T<t> UPDATE <x> <old> <new>`: transaction t changes item x from old to new. Values are whole numbers 0 to 99.
  - `<lsn> T<t> COMMIT`: t commits. It may not update after its COMMIT.
  - `<lsn> T<t> END` (ARIES only): t is finished. It must follow t's COMMIT.
  - **Strict locking rule (both recovery entries):** an UPDATE to item x by t is an error if some other transaction has an earlier UPDATE to x and has not committed yet. Inputs that break this are rejected, because the undo rules depend on it.
- **Disk text:** `A=5 B=4` (undo/redo: value) or `A=9@1 B=3@0` (ARIES: value, then pageLSN). An item not listed is value 0 with pageLSN 0.
- **Empty input:** empty text is a valid empty input; results keep their full shape (empty lists, `null` where stated).
- **Errors:** invalid text makes `run` throw an Error with a message. Tests and random inputs never do this.
- **Lists** of transactions or LSNs are sorted ascending, unless a rule says "in order of ...".
- **Numbers** are integers. No rounding applies.
- **Lock modes:** a read needs **S** (shared), a write needs **X** (exclusive). S conflicts with X; X conflicts with everything. Two S locks on one item are compatible.
- **Frame lines:** each entry's `code` array is numbered from 0. The line numbers below refer to those arrays.

---

## precedence-graph

**Input:**
- `schedule`: schedule text, at most 90 characters. Default `R1(A) W2(A) R2(B) W3(B) W1(C) R3(C) R2(C) R1(B) C2 C1 C3`.

**Result:** `{ "edges": [[u, v], ...], "serializable": bool, "order": [t, ...] or null }`
- `edges`: one pair per arrow, each as `[from, to]` with numbers, sorted ascending by `from`, then `to`. No duplicates.
- `serializable`: true when the arrows have no cycle.
- `order`: the equivalent serial order when serializable, otherwise `null`.

**Conventions:**
- A **conflict** is a pair of operations `p` (earlier) and `q` (later) with: different transactions, the same item, and at least one of them a write. Read-read pairs are not conflicts. Commits never conflict.
- Every conflict adds an arrow `T(p) -> T(q)`. A repeated arrow is added once.
- Pairs are scanned with the earlier operation first, then the later one.
- Serial order: repeatedly take the **lowest-numbered** transaction that has no arrow coming in from the transactions not yet taken, and remove it. This is the tie-break rule: among available transactions, the lowest number goes first.
- If at some point no transaction is available while some remain, the graph has a cycle: `serializable` is false and `order` is `null`.
- Transactions are all the transactions that appear in the schedule, including ones with only a commit.

**Worked example:** `schedule = "R1(A) W2(A) R2(B) C1 C2"`.
- R1(A) then W2(A): both touch A, one is a write: arrow 1 -> 2.
- R2(B) conflicts with nothing. Edges `[[1, 2]]`, no cycle, serial order `[1, 2]`.
- Result: `{"edges": [[1, 2]], "serializable": true, "order": [1, 2]}`.

**Cycle example:** `"R1(A) R2(A) W1(A) W2(A) C1 C2"` gives arrows 1 -> 2 (R1 before W2) and 2 -> 1 (R2 before W1). Result `{"edges": [[1, 2], [2, 1]], "serializable": false, "order": null}`.

---

## two-phase-locking

Strict two-phase locking: every lock is held until the transaction commits. Each lock is taken before use, so the lock point of each transaction comes before its first release.

**Input:**
- `schedule`: schedule text (R, W, C only), at most 90 characters. Default `R1(A) W2(B) R2(A) R2(B) W1(B) C2 C1`.

**Result:** `{ "executed": [op, ...], "waited": [op, ...], "aborted": [], "stuck": [t, ...] }`
- `executed`: the operations in the order they actually ran, as text (`"R1(A)"`, `"C1"`). A commit is listed when it runs, before its locks are released. A waiting operation is listed at the moment it is granted.
- `waited`: the operations that had to wait, in the order they were listed. A request that conflicts when it arrives is listed then. A queued operation (convention 1) is listed when it is started, and only if it then finds a conflict; a queued operation that finds none runs without being listed in `waited`.
- `aborted`: always `[]` in this entry.
- `stuck`: transactions still waiting when the input ends, sorted.

**Conventions (in the order the simulator applies them):**
1. Operations are read in the order given. An operation of a transaction that is currently waiting is queued behind that transaction's earlier operations and does not run.
2. A read by t on x asks for S; a write asks for X.
3. If t already holds a lock on x that covers the request (it holds X, or it asks for S and holds S), the operation runs at once. It is listed in `executed`.
4. **Conflict:** another transaction holds a mode on x that is incompatible with the request.
5. If there is no conflict, the lock is granted and the operation runs. An S holder that asks for X is upgraded to X when no other transaction holds x (that is an upgrade, not a wait).
6. A request with a conflict makes t wait. It joins the **queue** for x and t is blocked. Its operation is listed in `waited`.
7. **No queue-jumping check:** a new request is granted when no holder conflicts, even if another transaction is already queued for x. Only the queue order decides among queued requests.
8. A commit runs (listed in `executed`) and releases every lock of the transaction.
9. After any release, items are checked in alphabetical order. The first queue whose head request has no conflict grants that head (listed in `executed`); the granted transaction is unblocked and its queued operations run next. Then the check starts again from the first item. The queue is strictly first in, first out per item.
10. When the input is over, a transaction still blocked is `stuck`. A cycle of waits is a deadlock; this entry does not detect cycles, it reports the stuck list.

**Worked example:** `schedule = "R1(A) W2(A) C1 C2"`.
- R1(A): S on A granted, executed. W2(A) conflicts with T1's S: T2 waits, `waited = ["W2(A)"]`.
- C1 runs and releases A. Queue head W2(A) has no conflict: granted, executed. C2 runs.
- Result: `executed = ["R1(A)", "C1", "W2(A)", "C2"]`, `waited = ["W2(A)"]`, `aborted = []`, `stuck = []`.

**Deadlock example:** `"R1(A) W2(B) W1(B) W2(A) C1 C2"`. W1(B) waits for T2's X on B, W2(A) waits for T1's S on A. Both are blocked, the input ends, so `stuck = [1, 2]`. Result `executed = ["R1(A)", "W2(B)"]`, `waited = ["W1(B)", "W2(A)"]`.

---

## timestamp-ordering

Basic timestamp ordering with the Thomas write rule. The timestamp of transaction t is t.

**Input:**
- `schedule`: schedule text (R, W, C only), at most 90 characters. Default `R1(A) W2(A) R2(B) W1(B) W3(A) C1 C2 C3`.
- `thomas`: choice `yes` (ignore obsolete writes) or `no` (abort them). Default `yes`.

**Result:** `{ "verdicts": ["<op>: <verdict>", ...], "aborted": [t, ...] }`
- One verdict per operation, in input order, using the operation text (`"W2(A)"`, `"C1"`).
- Verdicts: `ok` (read or write took effect), `ignored` (Thomas rule), `abort` (this operation aborted its transaction), `skipped` (its transaction was already aborted), `commit` (a commit of a live transaction).
- `aborted`: sorted transactions that were aborted.

**Conventions:**
- Each item x has RTS(x) (largest timestamp that read x) and WTS(x) (timestamp of the latest accepted write). Both start at 0, which is below every timestamp.
- **Read** of x by t: if t < WTS(x), the transaction aborts (verdict `abort`). Otherwise RTS(x) becomes the larger of RTS(x) and t, and the verdict is `ok`.
- **Write** of x by t: if t < RTS(x), abort. Otherwise, if t < WTS(x): with `thomas = yes` the verdict is `ignored` and nothing changes; with `thomas = no` the transaction aborts. Otherwise WTS(x) becomes t and the verdict is `ok`.
- Checks use the rules in this order: abort on too-late read or write, then the obsolete-write case.
- **Abort:** the transaction is marked aborted; its later operations (including its commit) get the verdict `skipped`.
- **Earlier effects are not undone.** A write that was accepted before the abort stays in RTS/WTS. The simulator reports decisions, not a database state.
- A commit gives `commit`. The commit does not change RTS or WTS.

**Worked example:** `schedule = "W2(A) R1(A) C1 C2"`, `thomas = yes`.
- W2(A): t = 2, WTS(A) is 0, accepted: WTS(A) = 2, `ok`.
- R1(A): t = 1 < WTS(A) = 2, so the read is too late: `abort`, T1 aborted.
- C1: `skipped`. C2: `commit`.
- Result: `verdicts = ["W2(A): ok", "R1(A): abort", "C1: skipped", "C2: commit"]`, `aborted = [1]`.

---

## wait-die-wound-wait

Deadlock prevention on the same strict locking as two-phase-locking, using timestamps (smaller number means older).

**Input:**
- `schedule`: schedule text (R, W, C only), at most 90 characters. Default `R1(A) W2(B) W1(B) R3(A) W3(A) C2 C1 C3`.
- `policy`: choice `wait-die` or `wound-wait`. Default `wait-die`.

**Result:** `{ "executed": [op, ...], "waited": [op, ...], "aborted": [t, ...], "stuck": [t, ...] }`. The fields mean what they mean in two-phase-locking; `aborted` is the sorted list of aborted transactions.

**Conventions:** the same lock rules as two-phase-locking (conventions 1 to 9 there), with these changes:
- **Conflict holders** are the other transactions holding a conflicting mode on the item.
- A request **with no conflict** is granted, whatever the policy.
- **wait-die:** if some conflicting holder is older than the requester (holder number < requester number), the requester **dies**: it aborts, its locks are released, its queued requests are removed and its later operations are skipped. Otherwise (all conflicting holders are younger) the requester **waits**.
- **wound-wait:** the requester first **wounds** every conflicting holder that is younger than it (holder number > requester number), in ascending order of holder number. A wounded transaction aborts exactly as a dying one does. Then the conflicts are checked again: if none remain the request is granted; if an older holder still conflicts, the requester waits.
- A transaction that aborts is never restarted in this simulation, so its later operations are listed as skipped and it appears in `aborted`.
- After every input operation, the queues are checked as in two-phase-locking, so a released lock can grant a waiting request.

**Worked example (wait-die):** `schedule = "W1(A) W2(A) C1 C2"`.
- W1(A) gets X on A. W2(A) conflicts with T1, which is older, so T2 dies. `aborted = [2]`.
- C1 runs. C2 is skipped.
- Result: `executed = ["W1(A)", "C1"]`, `waited = []`, `aborted = [2]`, `stuck = []`.

**Worked example (wound-wait):** `schedule = "W2(A) W1(A) C1 C2"`, `policy = wound-wait`.
- W2(A) gets X. W1(A) conflicts with T2, which is younger, so T1 wounds T2 (T2 aborts). No conflict remains, so W1(A) is granted.
- C1 runs; C2 is skipped. Result: `executed = ["W2(A)", "W1(A)", "C1"]`, `aborted = [2]`.

---

## lock-compatibility

**Input:**
- `request`: choice `IS`, `IX`, `S`, `SIX` or `X`. Default `S`.
- `holds`: modes held by other transactions on the same object, separated by spaces or commas, at most 30 characters. Each must be one of the five modes. Empty means nothing is held. Default `IS IX S IS`.

**Result:** `{ "granted": bool, "conflicts": [mode, ...] }`
- `conflicts`: the held modes that are incompatible with the request, in the order they were written in `holds`.
- `granted`: true exactly when `conflicts` is empty.

**Compatibility matrix** (row = requested, column = held; yes means both can be held together):

| Requested \ held | IS | IX | S | SIX | X |
|---|---|---|---|---|---|
| IS | yes | yes | yes | yes | no |
| IX | yes | yes | no | no | no |
| S | yes | no | yes | no | no |
| SIX | yes | no | no | no | no |
| X | no | no | no | no | no |

**Conventions:**
- A request is granted only if every held mode is compatible with it. Each held mode is checked, even when an earlier one already conflicts.
- Intention locks are used on a larger object before locking a smaller one inside it. This entry only checks one object's matrix.

**Worked example:** `request = "S"`, `holds = "IS IX S IS"`.
- IS with S: yes. IX with S: no, so conflict IX. S with S: yes. IS with S: yes.
- Result: `{"granted": false, "conflicts": ["IX"]}`.

---

## isolation-anomalies

**Input:**
- `schedule`: schedule text (R, W, C only), at most 90 characters. Default `R1(A) W2(A) C2 R1(A) C1`.
- `level`: choice `ru` (read uncommitted), `rc` (read committed), `rr` (repeatable read) or `ser` (serializable). Default `ru`.

**Result:** `{ "shown": [...], "allowed": [...], "possible": [...], "prevented": [...] }`
- Anomaly names are `"dirty read"`, `"non-repeatable read"` and `"phantom read"`. Lists are in that fixed order.
- `shown`: anomalies found in the schedule by the rules below (only dirty and non-repeatable reads can be found; phantoms need predicates).
- `allowed`: anomalies the level allows, from the table below.
- `possible`: shown and allowed. `prevented`: shown and not allowed.

**Allowed anomalies (standard table for SQL isolation levels):**

| Level | Dirty read | Non-repeatable read | Phantom read |
|---|---|---|---|
| ru | allowed | allowed | allowed |
| rc | prevented | allowed | allowed |
| rr | prevented | prevented | allowed |
| ser | prevented | prevented | prevented |

**Detection rules:**
- **Dirty read:** a read R_i(x) at position i is dirty when the latest write to x before i is W_j(x) by a different transaction j, and no C_j comes before position i. If the latest write is by i itself, or there is no earlier write, the read is not dirty.
- **Non-repeatable read:** a pair of reads R_i(x) at positions p < q (same transaction i, same item x) forms a non-repeatable read when (a) no write to x by i comes between p and q, and (b) some write W_j(x) with j different from i comes between p and q, and C_j comes between that write and q.
- For the dirty-read check, only the latest earlier write to the same item decides, whichever transaction made it. For non-repeatable reads, every qualifying pair counts. The result lists only anomaly names, so a schedule with many instances shows the same list.

**Worked example:** `schedule = "W1(A) R2(A) C2 C1"`, `level = "rc"`.
- R2(A) at position 2: the latest write is W1(A) by T1, and C1 does not come before it. Dirty.
- No two reads by one transaction. `shown = ["dirty read"]`. The level rc prevents dirty reads, so `prevented = ["dirty read"]`, `possible = []`.
- Result `{"shown": ["dirty read"], "allowed": ["non-repeatable read", "phantom read"], "possible": [], "prevented": ["dirty read"]}`.

---

## mvcc-visibility

**Input:**
- `versions`: committed versions of one item, as `T<w>:<c>` separated by spaces: writer w (1 to 9) committed the version at time c (1 to 20). At most 60 characters. Writers and commit times must each be unique. Empty means no versions. Default `T1:2 T2:5 T3:9 T4:12 T5:15`.
- `snapshot`: integer 0 to 20, the reader's snapshot time. Default `10`.

**Result:** `{ "visible": w or null, "verdicts": [...] }`
- `verdicts`: one per version, in ascending commit time. Each is `"too new"`, `"older"` or `"visible"`.
- `visible`: the writer of the visible version, or `null`.

**Conventions:**
- The versions are sorted by commit time (ascending). A version is a **candidate** when its commit time is at or before the snapshot (`c <= snapshot`; equal counts as visible).
- Versions with `c > snapshot` are `"too new"`.
- The newest candidate (largest commit time at or before the snapshot) is `"visible"`. Every earlier candidate is `"older"`.
- If there is no candidate, `visible` is `null` and every verdict is `"too new"`.
- Readers never block. No versions are created here.

**Worked example:** `versions = "T1:2 T2:5 T3:9"`, `snapshot = 5`.
- T1 at 2 is a candidate, T2 at 5 is a candidate (5 <= 5), T3 at 9 is too new.
- The newest candidate is T2. T1 is older.
- Result `{"visible": 2, "verdicts": ["older", "visible", "too new"]}`.

---

## undo-redo-recovery

A simple recovery: a classification scan, then two passes: redo the winners forward, undo the losers backward. Strict locking makes this correct (see the log rule).

**Input:**
- `log`: log text (UPDATE and COMMIT records only), at most 90 characters. Default `1 T1 UPDATE A 5 9, 2 T2 UPDATE B 3 4, 3 T1 COMMIT`.
- `disk`: disk text (`A=5`), at most 40 characters. Default `A=5 B=4`. It is the state on disk at the crash; it may already contain updates of losers, and it may lack updates of winners.

**Result:** `{ "state": {item: value, ...}, "winners": [t, ...], "losers": [t, ...], "writes": [[kind, lsn, item, value], ...] }`
- `state`: the recovered value of every item that appears in the log or on disk, sorted by item name. Items on disk only keep their disk value unless the log changes them.
- `winners`: transactions with a COMMIT record, sorted.
- `losers`: transactions with at least one UPDATE and no COMMIT, sorted.
- `writes`: every write performed, in order. `kind` is `"redo"` or `"undo"`; `lsn` is the record's LSN; `value` is the value written.

**Conventions:**
1. Pass 1: classify transactions. (Records are read in LSN order; this pass does not change the state.)
2. Pass 2 (redo), **forward** in LSN order: for every UPDATE of a winner, write its new value. Redo is unconditional: it does not look at the disk value.
3. Pass 3 (undo), **backward** in LSN order from the last record to the first: for every UPDATE of a loser, write its old value.
4. Items not listed on disk start at 0.
5. Losers are not redone. Their updates are only undone.

**Worked example:** `log = "1 T1 UPDATE A 5 9, 2 T2 UPDATE B 3 4, 3 T1 COMMIT"`, `disk = "A=5 B=4"`.
- Winners: T1 (COMMIT at LSN 3). Losers: T2.
- Redo LSN 1: A = 9. Undo LSN 2: B = 3 (its old value).
- Result `{"state": {"A": 9, "B": 3}, "winners": [1], "losers": [2], "writes": [["redo", 1, "A", 9], ["undo", 2, "B", 3]]}`.

---

## aries

ARIES recovery with analysis, redo and undo. The log is analysed from its first record: there is no checkpoint record in this input format.

**Input:**
- `log`: log text (UPDATE, COMMIT and END records), at most 90 characters. Default `1 T1 UPDATE A 5 9, 2 T2 UPDATE B 3 4, 3 T1 COMMIT, 4 T1 END, 5 T2 UPDATE A 9 7`.
- `disk`: disk text (`A=9@1`: value @ pageLSN), at most 40 characters. Default `A=9@1 B=3@0`. Pages not listed have value 0 and pageLSN 0.

**Result:** `{ "state", "winners", "losers", "dpt", "redoStart", "redo", "skipped", "undo", "clrs", "ends" }`
- `state`: the recovered value of each page, sorted by name.
- `winners`: transactions with a COMMIT record in the original log, sorted. (A winner may or may not have an END.)
- `losers`: transactions still in the transaction table after analysis with status undo, sorted.
- `dpt`: the dirty page table, page -> recLSN, sorted by page name, as built by analysis.
- `redoStart`: the smallest recLSN in `dpt`, or `null` when `dpt` is empty.
- `redo`: LSNs of updates that were redone, in redo order.
- `skipped`: LSNs of update records at or after `redoStart` that were not redone, in order.
- `undo`: LSNs of updates that were undone, in the order undone.
- `clrs`: LSNs of the compensation log records written, in the order written.
- `ends`: LSNs of the END records written by recovery, in the order written.

**Conventions:**

*Analysis* (forward over the log, from LSN 1):
- The **transaction table (ATT)** holds, for each transaction, `lastLSN` (its latest record) and `status`. An UPDATE sets the transaction's status to **undo** (a loser until it commits) and sets its lastLSN. A COMMIT sets status **commit** (a winner). An END removes the transaction from ATT.
- The **dirty page table (DPT)**: an UPDATE of page x adds x with recLSN = this LSN if x is not already in DPT. A page already in DPT keeps its recLSN.
- After the scan, each winner still in ATT (status commit) gets an END record: its LSN is the next free LSN (last LSN + 1, then +1 for each later record), and the winner is removed from ATT. Winners are processed in ascending order of their COMMIT LSN.
- What is left in ATT (status undo) is the loser set.

*Redo* (forward, from LSN `redoStart`, the smallest recLSN):
- Repeat history: every UPDATE record, of winners and losers alike, is examined in LSN order.
- Redo the update of page x only if **all three** hold: x is in DPT; the update's LSN is at least recLSN(x); the page's pageLSN is less than the update's LSN. Otherwise skip it (it goes into `skipped`).
- A redone update sets the page value to the new value and sets pageLSN to the update's LSN.
- Records that are not updates are not redone.

*Undo* (backward, all losers together):
- Keep a set of LSNs, initially the lastLSN of every loser.
- Repeatedly take the **largest** LSN in the set and undo that update: set the page to the update's old value; append a CLR with the next free LSN, which records the transaction, the page, the old value (its redo information), and undoNextLSN = the undone record's prevLSN. The page's pageLSN becomes the CLR's LSN.
- If the undone record's prevLSN is non-zero, add that LSN to the set. If it is 0, the transaction is fully undone: append an END record with the next free LSN.
- prevLSN of a record is the LSN of the previous record of the same transaction, 0 for the first one.

**Worked example (default):** the log above, disk `A=9@1 B=3@0`.
- Analysis: T1 is a winner at LSN 3 and has its END at LSN 4, so it leaves ATT. T2 is a loser with lastLSN 5. DPT: A has recLSN 1 (first update), B has recLSN 2.
- Redo starts at 1. LSN 1 (A): pageLSN 1 is not less than 1, so skipped. LSN 2 (B): pageLSN 0 < 2, so B = 4, pageLSN 2. LSN 5 (A): pageLSN 1 < 5, so A = 7, pageLSN 5. Redo `[2, 5]`, skipped `[1]`.
- Undo: set {5}. LSN 5 is largest: A = 9, CLR 6 (undoNextLSN 2). Add 2. LSN 2: B = 3, CLR 7 (undoNextLSN 0). prevLSN 0, so END 8.
- Result: `{"state": {"A": 9, "B": 3}, "winners": [1], "losers": [2], "dpt": {"A": 1, "B": 2}, "redoStart": 1, "redo": [2, 5], "skipped": [1], "undo": [5, 2], "clrs": [6, 7], "ends": [8]}`.

---

## two-phase-commit

Atomic commit across participants. Participant P1 is the first one.

**Input:**
- `votes`: one of `Y` (yes) or `N` (no) per participant, separated by spaces. 1 to 6 participants; at most 20 characters. Default `Y N Y`.
- `crash`: choice `none` or `after votes` (the coordinator crashes after collecting the votes and before deciding). Default `none`.

**Result:** `{ "decision": "commit" | "abort" | null, "outcomes": [...], "messages": n }`
- `outcomes`: one per participant, in order: `commit`, `abort` or `blocked`.
- `decision`: the decision the coordinator made, or `null` when it crashed before deciding.
- `messages`: the count of messages sent.

**Conventions:**
- Phase 1: the coordinator sends PREPARE to every participant (n messages). Each votes (n messages).
- A YES voter has saved a prepared record and holds its locks. A NO voter aborts at once and releases its locks; its outcome is `abort`.
- No crash: the decision is `commit` if every vote is Y, otherwise `abort`. The coordinator sends the decision only to the YES voters (one message each). Each YES voter applies it and acknowledges (one message each). NO voters are not sent the decision.
- Messages with no crash: `n + n + 2 * (number of Y)`.
- With `crash = after votes`: the decision is `null`. Each YES voter is `blocked` (it cannot decide alone and keeps its locks). Each NO voter is `abort`. No decision or acknowledgement messages are sent. Messages: `2 * n`.

**Worked example:** `votes = "Y N Y"`, `crash = none`.
- PREPARE to P1, P2, P3 (3). Votes: Y, N, Y (3). One NO, so the decision is abort, sent to P1 and P3 (2). They acknowledge (2).
- Result `{"decision": "abort", "outcomes": ["abort", "abort", "abort"], "messages": 10}`.

**Blocking example:** `votes = "Y N"`, `crash = after votes`. P1 is `blocked`, P2 is `abort`, `decision` null, `messages` 4.

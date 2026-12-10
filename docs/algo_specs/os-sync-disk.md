# Algorithm Lab spec: os-sync-disk

This spec is the contract for `site/algos/os-sync-disk.js`. The validator writes its references from this file alone.

## Shared conventions

- Processes are named `P0`, `P1`, ... (0-based). Resources are named `A`, `B`, `C`, `D` in order. Thread numbers are 0 and 1.
- A matrix input is flat and row-major: row 0 first, one row per process, one number per resource. With `R` resources and `P` processes, a matrix has `P × R` numbers. `R` is the number of values in `avail`.
- **Need** = `Max - Allocation`, cell by cell.
- **Invalid input** (shape mismatch, `Allocation` above `Max`, a request of the wrong length, a process number out of range, a disk cylinder above `top`, or lists of different lengths) gives `result: null`. Gen never produces invalid input.
- Lists are returned in the stated order. JSON types only. "No answer" is `null`.
- Rounding: none needed. All results are integers, booleans, strings, or lists.

---

## bankers-safety

**Input:**
- `avail`: numbers, 1 to 4 values, each 0 to 20. Free units of each resource.
- `alloc`: numbers, 0 to 20 values, each 0 to 20. Allocation matrix, flat, length `P × R`.
- `max`: numbers, 0 to 20 values, each 0 to 20. Max matrix, flat, same length as `alloc`.
- `P` may be 0 (empty `alloc` and `max`).

**Result:** `{ "safe": boolean, "sequence": [string] | null }`
- `safe` is true when every process can finish.
- `sequence` is the safe order, when `safe` is true, for example `["P1","P3","P0","P2","P4"]`. When `safe` is false, `sequence` is `null`.

**Conventions:**
1. `Work` starts as a copy of `avail`. Every process starts unfinished.
2. Repeat: scan `P0, P1, ...` in order. Pick the **lowest-numbered** unfinished process `i` whose `Need[i]` is less than or equal to `Work` in every resource. Then set `Work += Allocation[i]` (cell by cell), mark `i` finished, and append `Pi` to the sequence. Start the scan again from `P0` after each pick.
3. If no unfinished process fits, stop. The state is unsafe.
4. If all processes finish, the state is safe. With zero processes it is safe with an empty sequence.

**Worked example:** `avail [3,3,2]`, `alloc [0,1,0, 2,0,0, 3,0,2, 2,1,1, 0,0,2]`, `max [7,5,3, 3,2,2, 9,0,2, 2,2,2, 4,3,3]`. Need is `[7,4,3, 1,2,2, 6,0,0, 0,1,1, 4,3,1]`. Work `[3,3,2]`: P0 does not fit, P1 fits, so Work becomes `[5,3,2]`. P3 fits, Work `[7,4,3]`. P0 fits, Work `[7,5,3]`. P2 fits, Work `[10,5,5]`. P4 fits. Result: `{"safe": true, "sequence": ["P1","P3","P0","P2","P4"]}`.

---

## bankers-request

**Input:**
- `avail`, `alloc`, `max`: as in bankers-safety.
- `who`: integer, 0 to 9. The requesting process number. Must be less than `P`.
- `req`: numbers, 1 to 4 values, each 0 to 20. The request, one number per resource. Its length must equal `R`.

**Result:** `{ "outcome": "error" | "wait" | "unsafe" | "grant", "sequence": [string] | null }`

**Conventions (checked in this order):**
1. If `req[j] > Need[who][j]` for any `j`: outcome `"error"` (the process asked for more than it declared). Sequence `null`. Nothing changes.
2. Else if `req[j] > avail[j]` for any `j`: outcome `"wait"` (not enough free). Sequence `null`. Nothing changes.
3. Else pretend to grant: `avail -= req`; `Allocation[who] += req`; `Need[who] -= req`.
4. Run the safety check from bankers-safety on the pretend state, with the same rule (lowest-numbered process first).
5. If safe: outcome `"grant"`, sequence = the safe order found on the pretend state. The grant is kept.
6. If unsafe: outcome `"unsafe"`, sequence `null`. The pretend change is rolled back, so the process waits.

**Worked example:** the state of bankers-safety, `who 1`, `req [1,0,2]`. Need of P1 is `[1,2,2]`, so the request fits (step 1). Available `[3,3,2]` covers it (step 2). Pretend: Available `[2,3,0]`, P1 holds `[3,0,2]`, P1 Need `[0,2,0]`. The safety check on the pretend state gives the order P1, P3, P0, P2, P4. Result: `{"outcome": "grant", "sequence": ["P1","P3","P0","P2","P4"]}`.

---

## deadlock-detection

**Input:**
- `avail`: numbers, 1 to 4 values, each 0 to 20.
- `alloc`: numbers, 0 to 20 values, each 0 to 20. Flat `P × R`.
- `req`: numbers, 0 to 20 values, each 0 to 20. Flat `P × R`, same length as `alloc`. Current requests, not future needs.

**Result:** `{ "deadlocked": [string] }`. The list is in process order, for example `["P1","P2","P3","P4"]`. Empty when there is no deadlock.

**Conventions:**
1. `Work` starts as a copy of `avail`.
2. `Finish[i]` is true when `alloc` row `i` is all zero, and false otherwise. A process holding nothing is never deadlocked.
3. Repeat: pick the lowest-numbered unfinished `i` whose `req[i]` is less than or equal to `Work` in every resource. Then `Work += alloc[i]`, and mark `i` finished. Repeat until no unfinished process fits.
4. Unfinished processes at the end are deadlocked.

**Worked example:** `avail [0,0,0]`, the default `alloc` of bankers-safety, and `req [0,0,0, 2,0,2, 0,0,0, 1,0,0, 0,0,2]`. Finish starts `[F,F,F,F,F]`. P0 requests `[0,0,0]`, fits, Work becomes `[0,1,0]`. P2 requests `[0,0,0]`, fits, Work `[3,1,2]`. P1 fits, Work `[5,1,2]`. P3 fits, Work `[7,2,3]`. P4 fits. Nothing is deadlocked: `{"deadlocked": []}`.

---

## wait-for-graph

**Input:**
- `edges`: edge list, up to 30 edges. Each edge is `A-B`, meaning `A` waits for `B`. Node names are letters, digits, or underscores. The weight is ignored. Self-waits (`A-A`) are allowed.
- Form: the text form `T1-T2, T2-T3` (edges separated by commas) is parsed to triples `[A, B, 1]`, one per edge, in input order. `gen` and `tests` produce triples in that form, e.g. `[["T1","T2",1]]`. The validator must accept the text form and the triple form, and treat both as the same graph.

**Result:** `{ "deadlock": boolean, "members": [string] }`
- `members` is the sorted list (string order) of nodes that lie on at least one cycle.
- `deadlock` is true exactly when `members` is non-empty.

**Conventions:**
1. Nodes are every name that appears in an edge, sorted by plain string comparison (so `"T10"` sorts before `"T2"`).
2. Neighbours of a node are visited in the same string order.
3. The search is depth-first with three colours: white (unvisited), grey (on the current path), black (finished). A grey neighbour means a cycle. The search stops at the first cycle found. That cycle is shown in the frames only.
4. `members` is computed separately: node `v` is a member when a path of at least one edge leads from `v` back to `v`.

**Worked example:** edges `T1-T2, T2-T3, T3-T1, T4-T2`. The cycle T1 to T2 to T3 to T1 is found. T4 only waits for T2, so it is not on a cycle. Result: `{"deadlock": true, "members": ["T1","T2","T3"]}`.

---

## peterson

**Input:**
- `schedule`: numbers, 0 to 40 values, each 0 or 1. Step `k` is taken by thread `schedule[k]`.

**Result:** `{ "entries": [integer, integer], "order": [integer], "violated": boolean }`
- `entries[i]` is how many times thread `i` entered the critical section.
- `order` lists the thread number of each entry, in order.
- `violated` is true if both threads were ever inside the critical section at the same time.

**Conventions:**
1. Shared state starts as `flag = [false, false]`, `turn = 0`. Each thread starts at line 0.
2. A step of thread `i` (with `j = 1 - i`) runs the thread's next line:
   - line 0: `flag[i] = true`.
   - line 1: `turn = j`.
   - line 2: if `flag[j]` is true and `turn == j`, the thread stays at line 2 (spins). Otherwise it enters: it counts as one entry, appends `i` to `order`, and is now inside.
   - inside: the next step of that thread leaves: `flag[i] = false`, and the thread returns to line 0.
3. A step is always taken, even when the thread spins. There are no skipped or blocked steps.
4. The schedule ends when its list runs out. Threads left inside stay inside.
5. This is the correct algorithm, so `violated` is `false` for every schedule. A `violated: true` result would mean a bug in the lab, not a property the learner can trigger.

**Worked example:** schedule `0 0 0 1 1 1 0 1 1 0 0 0`. T0 sets its flag and turn, then enters (entry 1). T1 sets its flag and turn to 0, then spins because `flag[0]` and `turn == 0`. T0 leaves. T1 enters (entry 1), then leaves. T0 runs its entry again (entry 2). Result: `{"entries": [2,1], "order": [0,1,0], "violated": false}`.

---

## producer-consumer

**Input:**
- `size`: integer, 1 to 6. Slots in the buffer.
- `ops`: text, up to 60 characters. Steps separated by spaces or commas. Each step is `P` (produce) or `C` (consume). Letters are case-insensitive. Tokens are split on spaces and commas only, so a run such as `PPC` is one token: it is not a step, and it is skipped and shown in a frame. Any other token is skipped the same way.

**Result:** `{ "consumed": [integer], "buffer": [integer], "blocked": integer }`
- `consumed`: the item numbers taken by consumers, in order.
- `buffer`: the item numbers still in the buffer, oldest first.
- `blocked`: the number of steps that would have blocked and were skipped.

**Conventions:**
1. Items are numbered from 1 in the order produced.
2. Semaphores: `empty = size`, `full = 0`, `mutex = 1` at start. `in = out = 0`.
3. A `P` step: if `empty = 0`, it is blocked (counted, nothing changes). Otherwise `empty -= 1`, the item goes into slot `in`, `in = (in + 1) mod size`, `full += 1`, then `full` is reported. `mutex` is taken and released inside the same step, so it is never contended.
4. A `C` step: if `full = 0`, it is blocked. Otherwise `full -= 1`, the item in slot `out` is taken, `out = (out + 1) mod size`, `empty += 1`.
5. Every non-blocked step is one unit of work. Blocked steps change nothing.

**Worked example:** `size 3`, `ops "P P P P C P C C C"`. Three produces fill the buffer (items 1, 2, 3). The fourth `P` is blocked (`empty = 0`), so `blocked = 1`. Then `C` takes item 1, `P` writes item 4 into slot 0, and `C C C` take items 2, 3, 4. Result: `{"consumed": [1,2,3,4], "buffer": [], "blocked": 1}`.

---

## dining-philosophers

**Input:**
- `n`: integer, 2 to 5. Philosophers. There are `n` chopsticks.
- `policy`: `"naive"` or `"ordered"`.
- `steps`: numbers, 0 to 40 values, each 0 to 4. Step `k` is taken by philosopher `steps[k]`. A number `>= n` is skipped (shown in a frame).

**Result:** `{ "deadlocked": boolean, "meals": [integer] }`
- `meals[p]` is how many times philosopher `p` finished eating.
- `deadlocked` is true if the run reached a deadlock.

**Conventions:**
1. Philosopher `i` sits between chopsticks `i` and `(i + 1) mod n`.
2. Policy `naive`: first chopstick is `i`, second is `(i + 1) mod n`.
   Policy `ordered`: the first is the lower-numbered of the two, the second is the higher.
3. Each philosopher starts `need1` (wants its first chopstick). The step rules:
   - `need1`: if the first chopstick is free, take it and become `need2`. Otherwise the step is a wait.
   - `need2`: if the second chopstick is free, take it and become `eat`. Otherwise the step is a wait, and the philosopher keeps its first chopstick.
   - `eat`: put both chopsticks down, add one meal, become `need1` again.
4. A philosopher is **blocked** when `need1` and its first chopstick is held, or `need2` and its second is held. An `eat` philosopher is never blocked.
5. After each step that changes state, if every philosopher is blocked, the run stops with `deadlocked = true`. Remaining steps are not run.

**Worked example:** `n 5`, `naive`, `steps 0 1 2 3 4`. Each philosopher takes its left chopstick. Each then wants the right one, which its neighbour holds. After step 5 all five are blocked, so `{"deadlocked": true, "meals": [0,0,0,0,0]}`. With `ordered` the same steps do not deadlock, because philosopher 4 waits on chopstick 0 while philosopher 3 can still take chopstick 4.

---

## readers-writers

**Input:**
- `kinds`: text, up to 30 characters. The letters `R` (reader) and `W` (writer) in order, in either case (`r` is a reader, `w` is a writer). Any other character is ignored.
- `arrive`: numbers, 0 to 12 values, each 0 to 30, integers. Arrival time of each request, in the same order as `kinds`.
- `dur`: numbers, 0 to 12 values, each 1 to 10, integers. Duration of each request.
- All three lists after filtering must have the same length. Otherwise `result` is `null`.

**Result:** `{ "starts": [integer] }` gives the start time of each request, in input order.

**Conventions (readers preference):**
1. Time is in whole units, starting at 0. A request holds the lock during `[start, start + dur)`. It is released at the start of the time unit `start + dur`.
2. At each time `t`, in this order:
   1. Release every request whose end is `t`.
   2. If no writer holds the lock and at least one arrived reader is waiting, admit **all** waiting arrived readers, starting at `t`.
   3. Otherwise, if no request holds the lock and at least one writer is waiting, admit the earliest-arrived writer (ties by input order).
3. Readers that arrive while other readers hold the lock join at once, even when a writer is waiting (readers preference). Writers wait until nobody holds the lock.
4. A request that never starts would make `start` null. The loop always finishes in the default and presets.

**Worked example:** `kinds "R W R R W R"`, `arrive 0 1 2 3 4 5`, `dur 4 2 3 2 2 1`. R0 starts at 0 (until 4). W1 arrives at 1 and waits. R2 starts at 2 and R3 at 3, both joining the readers. At 4 R0 finishes. At 5 R2 and R3 finish, and R5 (a reader) starts before the waiting writers. At 6 R5 finishes, and W1 (the earliest writer) starts. At 8 W4 starts. Result: `{"starts": [0, 6, 2, 3, 8, 5]}`.

---

## disk-fcfs

**Input:**
- `head`: integer, 0 to 199. Start cylinder.
- `top`: integer, 1 to 199. The top cylinder; the cylinder range is 0 to `top`.
- `reqs`: numbers, 0 to 12 values, each 0 to 199, integers. The request queue in arrival order. Duplicates are allowed.
- `head` must be at most `top`, and every request must be at most `top`. Otherwise `result` is `null`.

**Result:** `{ "order": [integer], "total": integer }`
- `order` is the service order (the requests in queue order).
- `total` is the head movement: the sum of distances, starting from `head`.

**Conventions:** Requests are served in the order given. A request equal to the current position costs 0.

**Worked example:** `head 53`, `top 199`, `reqs 98 183 37 122 14 124 65 67`. Distances: 45, 85, 146, 85, 108, 110, 59, 2. Total 640. Result: `{"order": [98,183,37,122,14,124,65,67], "total": 640}`.

---

## disk-sstf

**Input:** same as disk-fcfs.

**Result:** `{ "order": [integer], "total": integer }`

**Conventions:**
1. At each step, from the current head position, serve the pending request with the smallest distance. Ties go to the **lower cylinder number**.
2. Duplicate requests each count as one pending request. A duplicate at the head costs 0.
3. Total is the sum of the distances, starting from `head`.

**Worked example:** `head 53`, default queue. Nearest is 65 (12), then 67 (2), then 37 (30), 14 (23), 98 (84), 122 (24), 124 (2), 183 (59). Total 236. Result: `{"order": [65,67,37,14,98,122,124,183], "total": 236}`.

Tie example: `head 50`, `reqs [50,52,48]`. Serve 50 (cost 0). Then 48 and 52 are both 2 away; the lower, 48, wins. Then 52 (cost 4). Result: `{"order": [50,48,52], "total": 6}`.

---

## disk-scan

**Input:** same as disk-fcfs, plus `dir`: `"up"` or `"down"`. The head moves first in direction `dir`.

**Result:** `{ "order": [integer], "total": integer }`

**Conventions (textbook SCAN):**
1. With no requests, the head does not move: `{"order": [], "total": 0}`.
2. For `dir "up"`: serve requests at or above `head`, lowest first, and keep going to `top` (the disk end) even when no request is there. Then turn and serve the requests below `head`, highest first, stopping at the last (lowest) one. The head does not travel on to cylinder 0. (LOOK is the variant that turns at the last request instead of the disk end.)
3. For `dir "down"`: mirror the layout. Each cylinder `c` becomes `top - c`, the algorithm runs as above, and each result cylinder is mapped back as `top - c`.
4. Total is the sum of every move, including the trip to the far end: `(top - head) + (top - lowest request below head)` when moving up, or `top - head` if nothing lies below. When moving down (the mirror): `head + (highest request above head)`, or `head` if nothing lies above.
5. A request at the head is served first, at cost 0.

**Worked example (classic textbook queue):** head 53, top 199, requests 98 183 37 122 14 124 65 67.
- `dir "down"`: path 53, 37, 14, 0, 65, 67, 98, 122, 124, 183. Total = 53 + 183 = 236. Result: `{"order": [37,14,65,67,98,122,124,183], "total": 236}`.
- `dir "up"`: path 53, 65, ..., 183, 199, 37, 14. Total = 146 + 185 = 331.

Small down example: `head 50`, `top 99`, `reqs [10,60,70]`, `dir "down"`. Path 50 to 10 to 0 to 60 to 70. Total 40 + 10 + 60 + 10 = 120.

---

## disk-cscan

**Input:** same as disk-scan (`dir` included).

**Result:** `{ "order": [integer], "total": integer }`

**Conventions (one-way sweep, return seek counted):**
1. For `dir "up"`: serve requests at or above `head`, lowest first. Then the head moves to `top` (a turn, nothing served).
2. If there is at least one request below `head`: a **return seek** from `top` to cylinder 0 is made and counted in the total. Then the requests below `head` are served lowest first, and the sweep stops at the highest of them. It does not travel further.
3. If there is no request below `head`, no return seek is made. The head stops at `top`.
4. The top trip in step 1 always happens, even with no requests above `head`.
5. `dir "down"`: mirror as in disk-scan.

**Worked example:** the default queue, `dir "up"`. Serve 65 to 183 (to 183), move to top 199 (16), return seek 199 to 0 (199), then serve 14 and 37. Total 146 + 199 + 37 = 382. Result: `{"order": [65,67,98,122,124,183,14,37], "total": 382}`.

Edge: `head 53`, `top 199`, `reqs [53]`, `dir "up"`. Serve 53 (cost 0), move to 199 (146). No request below, so no return. Result: `{"order": [53], "total": 146}`.

---

## disk-look

**Input:** same as disk-scan, plus `variant`: `"look"` or `"c-look"`.

**Result:** `{ "order": [integer], "total": integer }`

**Conventions (no trips to the disk ends):**
1. Serve requests at or above `head`, lowest first.
2. `look`: the head reverses at the highest of them (no move to `top`). Then serve the requests below `head`, highest first. The head stops at the lowest one; it does not go to cylinder 0.
3. `c-look`: after the upper requests, the head jumps (return seek) to the lowest request below `head`, counted in the total, then serves the remaining requests below `head` lowest first. It stops at the highest of them.
4. If there are no requests above `head`, the look variant reverses at `head` (0 cost). The c-look variant jumps from `head`.
5. A reversal or jump to the same position costs 0.
6. `dir "down"`: mirror as in disk-scan.

**Worked example:** the default queue, `variant "look"`, `dir "up"`. Serve 65, 67, 98, 122, 124, 183 going up (total 130 from 53 to 183). Reverse at 183 and serve 37, then 14 going down (183 to 14 is 169). Total = (183 - 53) + (183 - 14) = 299. Result: `{"order": [65,67,98,122,124,183,37,14], "total": 299}`.
With `variant "c-look"`: up to 183 (130), return seek 183 to 14 (169, counted), then serve 14 and 37 (23). Total 322, order `[65,67,98,122,124,183,14,37]`.

---

## inode-blocks

**Input:**
- `direct`: integer, 1 to 12. Number of direct pointers, D.
- `ppb`: integer, 2 to 8. Pointers per indirect block, P.
- `block`: integer, 0 to 600. The logical block number, counted from 0.

**Result:** `{ "level": "direct" | "single" | "double" | "triple" | "too-large", "indices": [integer] }`
- `indices` lists the entry used at each level, top down. For `direct` it is `[block]`.

**Conventions (ranges, with `c2 = D + P`, `c3 = c2 + P²`, `c4 = c3 + P³`):**
1. `block < D`: direct; `indices = [block]`.
2. `block < c2`: single; `indices = [block - D]`.
3. `block < c3`: double; `k = block - c2`; `indices = [k div P, k mod P]`.
4. `block < c4`: triple; `k = block - c3`; `indices = [k div P², (k mod P²) div P, k mod P]`.
5. Otherwise: `too-large`, `indices = []`.

**Worked example:** `D 3`, `P 4`, `block 9`. `c2 = 7`, so `k = 2`, `indices = [0, 2]`. Result: `{"level": "double", "indices": [0, 2]}`.

---

## fork-tree

**Input:** `forks`: integer, 0 to 4. The number of `fork()` calls in a row.

**Result:** `{ "count": integer, "parents": [integer | null] }`
- `count` is the total number of processes, `2^forks`.
- `parents[id]` is the parent of process `id`. `parents[0]` is `null` (P0 is the root).

**Conventions:**
1. Process ids are numbered in creation order from 0.
2. For each fork call in order: every process that exists at the start of that call (in id order) creates one child, and the child gets the next free id. Children made during the same call do not fork again in that call.

**Worked example:** `forks 2`. Call 1: P0 creates P1. Call 2: P0 creates P2, then P1 creates P3. Result: `{"count": 4, "parents": [null, 0, 0, 1]}`.

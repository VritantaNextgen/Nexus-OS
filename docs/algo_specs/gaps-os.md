# gaps-os: operating-system algorithm specification

This spec is the contract for `site/algos/gaps-os.js`. The validator reads only this file. Every rule a second implementer needs is written here.

## Shared conventions

- **Integers.** Every result is a JSON number that is a whole number unless stated. "Round half up" means: for a non-negative integer numerator `a` and denominator `b > 0`, `round(a / b) = floor((2a + b) / (2b))`, computed with integers only.
- **Text inputs** (type `text`): the string exactly as typed. Words are separated by spaces or commas unless the entry says otherwise. A word that is not valid for the entry is handled as stated in that entry.
- **Numbers inputs** (type `numbers`): an array of whole numbers in the order typed.
- **Choice inputs** (type `choice`): the option value as a string, for example `"7200"`.
- **Empty input**: every entry below gives its result for empty text or an empty list.
- **Names**: where processes or clients are named, they are `P1`, `P2`, ... in input order.
- **Null**: "no answer" is `null`, never `undefined`.

---

## eat-page-fault

Effective access time with page faults.

**Input:**
- `memNs`: whole number, 1 to 100000. Memory access time in ns.
- `faultNs`: whole number, 1 to 100000000. Page-fault service time in ns.
- `per1000`: whole number, 0 to 1000. Page faults out of every 1000 accesses.

**Result:** `{ "eatNs": n }`

**Conventions:**
- `hits = 1000 − per1000`.
- `sum = hits × memNs + per1000 × faultNs` (this is the total in thousandths of a ns).
- `eatNs = round half up of sum / 1000`, that is `floor((sum + 500) / 1000)`.

**Worked example:** `memNs` = 200, `faultNs` = 8000000, `per1000` = 1.
hits = 999. sum = 999 × 200 + 1 × 8000000 = 8199800. eatNs = floor(8200300 / 1000) = 8200.
Result: `{ "eatNs": 8200 }`.

---

## test-and-set-lock

Spinlock with test-and-set, run on an explicit turn order.

**Input:**
- `schedule`: text, up to 40 characters. Only the capital letters `A` and `B` count; every other character is ignored. Each counted letter is one turn: the named thread takes exactly one step.

**Result:** `{ "enterOrder": [names], "spins": n, "maxInCS": n, "lock": 0 or 1 }`

**Conventions:**
- Lock starts at 0 (free). Each thread starts in state `try`.
- The steps of one thread, in order:
  1. `try`: test-and-set. `old` = the lock value; the lock is set to 1 in the same step. If `old` = 0, the thread enters: its name is appended to `enterOrder`, and it moves to `work`. If `old` = 1, `spins` increases by 1 and the thread stays in `try`.
  2. `work`: one turn of shared work. Moves to `release`.
  3. `release`: the lock is set to 0. Moves to `done`.
- A turn given to a thread in `done` does nothing.
- `maxInCS` is the largest number of threads in state `work` or `release` after any turn. It starts at 0.
- `lock` is the lock value after the last turn.
- Names are `A` and `B`, in `enterOrder` in the order they entered.

**Worked example:** `schedule` = `"ABABAB"`.
Turn 1, A: reads 0, sets 1, enters (A is in `work`). Turn 2, B: reads 1, spins (spins = 1). Turn 3, A: `work` to `release`. Turn 4, B: reads 1, spins (spins = 2). Turn 5, A: sets 0, `done`. Turn 6, B: reads 0, sets 1, enters.
Result: `{ "enterOrder": ["A", "B"], "spins": 2, "maxInCS": 1, "lock": 1 }`.

---

## disk-access-time

Disk access time: seek, rotation and transfer. Times in microseconds.

**Input:**
- `seekMs`: whole number, 0 to 30. Average seek time in ms.
- `rpm`: choice, one of `"5400"`, `"7200"`, `"10000"`, `"15000"`.
- `kb`: whole number, 1 to 4096. KB to read.
- `trackKb`: whole number, 1 to 4096. KB stored on one track. One turn of the disk moves one track past the head.

**Result:** `{ "rotationUs": n, "seekUs": n, "latencyUs": n, "transferUs": n, "totalUs": n }`

**Conventions:**
- `R = round half up of 60000000 / rpm`, computed as `floor((120000000 + rpm) / (2 × rpm))`. This is `rotationUs`.
- `seekUs = seekMs × 1000`.
- `latencyUs = floor((R + 1) / 2)`: half a rotation, rounded up.
- `transferUs = round half up of kb × R / trackKb`, computed as `floor((2 × kb × R + trackKb) / (2 × trackKb))`.
- `totalUs = seekUs + latencyUs + transferUs`.

**Worked example:** `seekMs` = 5, `rpm` = `"7200"`, `kb` = 4, `trackKb` = 512.
R = floor((120000000 + 7200) / 14400) = 8333. seekUs = 5000. latencyUs = floor(8334 / 2) = 4167. transferUs = floor((66664 + 512) / 1024) = 65. totalUs = 5000 + 4167 + 65 = 9232.
Result: `{ "rotationUs": 8333, "seekUs": 5000, "latencyUs": 4167, "transferUs": 65, "totalUs": 9232 }`.

---

## process-states

Process state transitions, driven by an event list.

**Input:**
- `events`: text, up to 80 characters. Words are separated by spaces or commas.

**Result:** `{ "states": [ids], "final": id, "illegal": n }`

**Conventions:**
- States, with ids: `new`, `ready`, `running`, `waiting`, `terminated`. The process starts in `new`.
- Legal moves (event: from → to):
  - `admit`: `new` → `ready`
  - `dispatch`: `ready` → `running`
  - `timeout`: `running` → `ready`
  - `io_req`: `running` → `waiting`
  - `io_done`: `waiting` → `ready`
  - `exit`: `running` → `terminated`
- Any other word, or a legal word used from a state where it is not legal, is illegal. An illegal word leaves the state unchanged and adds 1 to `illegal`. Matching is exact and case-sensitive.
- `states` lists the start state and then the state after each legal move, in order. Illegal words are not listed.
- `final` is the state after the last word. Empty input gives `states` = `["new"]`, `final` = `"new"`, `illegal` = 0.

**Worked example:** `events` = `"admit dispatch io_req io_done dispatch timeout dispatch exit"`.
new →admit→ ready →dispatch→ running →io_req→ waiting →io_done→ ready →dispatch→ running →timeout→ ready →dispatch→ running →exit→ terminated.
Result: `{ "states": ["new", "ready", "running", "waiting", "ready", "running", "ready", "running", "terminated"], "final": "terminated", "illegal": 0 }`.

---

## stride-scheduling

Stride scheduling, one unit at a time.

**Input:**
- `tickets`: array of 1 to 6 whole numbers, each 1 to 100. Tickets of client `P1`, `P2`, ... in order.
- `units`: whole number, 1 to 60. Number of units of CPU time to simulate.

**Result:** `{ "picks": [names], "counts": [n, ...] }`

**Conventions:**
- The stride constant is `10000`. Each client's stride is `floor(10000 / tickets)`.
- Each client's pass starts at 0.
- For each unit, in order: pick the client with the smallest pass. Ties go to the lower client number. The picked client runs for that unit. Then its pass increases by its stride.
- `picks` has one name per unit, in order (length `units`). `counts[i]` is how many units client `i` got, in input order.

**Worked example:** `tickets` = `[3, 1]`, `units` = 8. Strides: P1 = 3333, P2 = 10000.
Passes start at (0, 0). Unit 0: tie, P1 runs, pass (3333, 0). Unit 1: P2 runs, pass (3333, 10000). Unit 2: P1, pass (6666, 10000). Unit 3: P1, pass (9999, 10000). Unit 4: P1, pass (13332, 10000). Unit 5: P2, pass (13332, 20000). Unit 6: P1, pass (16665, 20000). Unit 7: P1, pass (19998, 20000).
Result: `{ "picks": ["P1", "P2", "P1", "P1", "P1", "P2", "P1", "P1"], "counts": [6, 2] }`.

---

## cfs-vruntime

Completely Fair Scheduler: virtual runtime order.

**Input:**
- `nice`: array of 1 to 4 whole numbers. Each must be one of `-5`, `-1`, `0`, `1`, `5`, `10`. Any other value is an error: the lab shows a message and runs nothing.
- `slices`: whole number, 1 to 30. Number of slices to simulate.

**Result:** `{ "picks": [names], "vruntime": [n, ...] }`

**Conventions:**
- Weight table (the subset used here): nice `-5` = 3121, `-1` = 1277, `0` = 1024, `1` = 820, `5` = 335, `10` = 110.
- Slice length: every slice lasts exactly 10 units. This fixed slice is a simplification of this model; real kernels measure time.
- Each task's vruntime starts at 0.
- Step per slice for a task of weight `w`: `floor(10 × 1024 / w)`.
- For each slice, in order: pick the task with the smallest vruntime. Ties go to the earlier task in the list. Add its step to its vruntime.
- `picks` has one name per slice. `vruntime` is the final vruntime of each task, in input order.

**Worked example:** `nice` = `[0, 5, 10]`, `slices` = 9. Steps: P1 = 10, P2 = 30, P3 = 93.
Start (0, 0, 0). Slice 0: P1 (tie) → (10, 0, 0). Slice 1: P2 (tie with P3, earlier) → (10, 30, 0). Slice 2: P3 → (10, 30, 93). Slice 3: P1 → (20, 30, 93). Slice 4: P1 → (30, 30, 93). Slice 5: P1 (tie with P2) → (40, 30, 93). Slice 6: P2 → (40, 60, 93). Slice 7: P1 → (50, 60, 93). Slice 8: P1 → (60, 60, 93).
Result: `{ "picks": ["P1", "P2", "P3", "P1", "P1", "P1", "P2", "P1", "P1"], "vruntime": [60, 60, 93] }`.

---

## enhanced-clock

Enhanced clock with reference and dirty bits.

**Input:**
- `refs`: text. Each reference is a page number (whole number), with the letter `w` directly after it for a write, for example `3` or `3w`. References are separated by spaces or commas. Any other token is an error: the lab shows a message and runs nothing.
- `slots`: whole number, 1 to 6. Number of memory slots.

**Result:** `{ "faults": n, "evicted": [pages], "writebacks": n }`

**Conventions:**
- Slots start empty. The hand starts at slot 0.
- For each reference `p` (with write flag `w`):
  1. **Hit**: if page `p` is in some slot, set that slot's R = 1. If `w`, set its M = 1. No fault.
  2. **Fault**: `faults` increases by 1.
     - If some slot is empty, load `p` into the lowest-numbered empty slot with R = 1 and M = 1 if `w`, else 0. The hand does not move.
     - Otherwise choose a victim, as below, evict it, and load `p` into the victim's slot with R = 1 and M = 1 if `w`, else 0. The hand moves to the slot after the victim (wrapping to 0 after slot k − 1).
- **Victim choice** (all slots full), starting with the hand:
  - **Pass A**: scan the slots once, from the hand, wrapping. The first slot with R = 0 and M = 0 is the victim. No bit is changed.
  - **Pass B** (only if pass A finds nothing): scan the slots once, from the hand, wrapping. For each slot in turn: if R = 0 and M = 1, it is the victim and the scan stops. Otherwise, if R = 1, set R = 0 for that slot and continue. A slot with R = 0 and M = 0 cannot occur here.
  - If pass B finds nothing, go back to pass A. This always ends, because pass B leaves every R bit at 0.
- On eviction, `evicted` gets the victim's page. If the victim has M = 1, `writebacks` increases by 1.

**Worked example:** `refs` = `"1w 2 3w 4"`, `slots` = 3.
1w: empty slot 0, (1, R1, M1). 2: empty slot 1, (2, R1, M0). 3w: empty slot 2, (3, R1, M1). Hand at 0.
4: no hit, full. Pass A finds nothing (all R = 1). Pass B from 0: slot 0 R → 0, slot 1 R → 0, slot 2 R → 0; nothing with M = 1 and R = 0. Pass A again from 0: slot 0 has R = 0, M = 1 (not clean); slot 1 has R = 0, M = 0. Victim: slot 1, page 2, clean, so no write-back. Load 4 at slot 1 with R = 1, M = 0. Hand moves to 2.
Result: `{ "faults": 4, "evicted": [2], "writebacks": 0 }`.

---

## inverted-page-table

Inverted page table lookup with a hash anchor table and chains.

**Input:**
- `entries`: text. One token per physical frame, in frame order: `pid:page` (two whole numbers) for an occupied frame, or `-` for an empty frame. Tokens are separated by spaces or commas. Any other token is an error. The number of tokens is N, the number of frames. Empty text means N = 0.
- `lookups`: text. Tokens `pid:page`, in order. Empty text means no lookups.

**Result:** `{ "found": [n, ...], "probes": [n, ...] }`

**Conventions:**
- Hash: `hash(pid, page) = (pid + page) mod N`. Anchor table: one slot per hash value 0 to N − 1, each holding a frame number or −1 (empty).
- Build: for each frame `i` in order 0 to N − 1 that holds a `pid:page`: `next[i] = anchor[h]`, then `anchor[h] = i`, where `h` is the frame's hash. So a chain runs from the most recently added frame to the earliest one. `next[i]` is −1 at the end of a chain.
- Lookup of `(pid, page)`: `h = hash(pid, page)`. Start at `j = anchor[h]`. `probes` starts at 0. While `j` ≠ −1: add 1 to `probes`; if frame `j` holds `(pid, page)`, the answer is `j` and the search stops; otherwise `j = next[j]`. If the loop ends without a match, the answer is −1 (a page fault).
- `found` lists the answer of each lookup in order. `probes` lists the `probes` count of each lookup in order.
- If N = 0, every lookup gives −1 with probes 0, and no hash is computed.

**Worked example:** `entries` = `"1:0 2:7 1:3 2:0"`, `lookups` = `"1:0 2:7 1:9 2:0 3:0"`. N = 4.
Hashes: frame 0 (1:0) → 1; frame 1 (2:7) → 9 mod 4 = 1; frame 2 (1:3) → 0; frame 3 (2:0) → 2.
Build: anchor[1] = 1 with next[1] = 0; anchor[0] = 2; anchor[2] = 3; anchor[3] = −1.
Lookup 1:0: hash 1, probe frame 1 (no), probe frame 0 (yes). Found 0, probes 2.
Lookup 2:7: hash 1, probe frame 1 (yes). Found 1, probes 1.
Lookup 1:9: hash 2, probe frame 3 (no). Not found, probes 1.
Lookup 2:0: hash 2, probe frame 3 (yes). Found 3, probes 1.
Lookup 3:0: hash 3, anchor empty. Not found, probes 0.
Result: `{ "found": [0, 1, -1, 3, -1], "probes": [2, 1, 1, 1, 0] }`.

---

## raid-parity

RAID 4 and RAID 5 parity and the small-write update.

**Input:**
- `data`: array of 2 to 6 whole numbers, each 0 to 255. The data blocks of one stripe, left to right.
- `level`: choice, `"4"` or `"5"`.
- `stripe`: whole number, 0 to 99. The stripe number, used only by RAID 5.
- `disk`: whole number, 0 to 5. Index into `data` of the block to rewrite. It must be less than the length of `data`; otherwise it is an error.
- `newValue`: whole number, 0 to 255. The new value of that block.

**Result:** `{ "parityDisk": n, "parity": n, "newParity": n, "smallWriteIO": 4, "fullStripeIO": n }`

**Conventions:**
- Disks: `N = length(data) + 1`, numbered 0 to N − 1 from left to right.
- Parity disk: RAID 4 → `N − 1`. RAID 5 → `N − 1 − (stripe mod N)`.
- Data blocks fill the non-parity disks in increasing disk number. Data block `k` is on the `k`-th non-parity disk.
- `parity` = XOR of all values in `data`, applied left to right. Here XOR means the bitwise exclusive-or of the integer values.
- Small write: `newParity = parity XOR data[disk] XOR newValue`.
- `smallWriteIO` is always 4 (two reads, two writes). `fullStripeIO` = `length(data) + 1` (read the other data blocks, then write the new data block and the new parity).

**Worked example:** `data` = `[3, 5, 6, 9]`, `level` = `"5"`, `stripe` = 0, `disk` = 1, `newValue` = 12.
N = 5. Parity disk = 5 − 1 − (0 mod 5) = 4. Parity: 3 XOR 5 = 6, 6 XOR 6 = 0, 0 XOR 9 = 9, so `parity` = 9. Small write: 9 XOR 5 XOR 12 = 0, so `newParity` = 0.
Result: `{ "parityDisk": 4, "parity": 9, "newParity": 0, "smallWriteIO": 4, "fullStripeIO": 5 }`.

---

## free-space-bitmap

Free-space management: first fit on a bitmap, with a list of free runs.

**Input:**
- `bitmap`: array of 1 to 20 whole numbers, each 0 or 1. Block 0 is first. 1 means used, 0 means free.
- `need`: whole number, 1 to 8. Number of consecutive free blocks wanted.

**Result:** `{ "start": n, "examined": n, "runs": [[start, length], ...] }`

**Conventions:**
- Scan blocks in order from 0. `run` counts free blocks in a row. A used block sets `run` to 0. A free block adds 1 to `run`. The first block where `run` equals `need` ends the scan: `start` is `i − need + 1`, where `i` is that block.
- `examined` is the number of blocks read. If the scan stops at block `i`, `examined = i + 1`. If no run is found, `examined = length(bitmap)`.
- If no run is found, `start` = −1.
- `runs` lists every maximal run of free blocks, in increasing order of start, as `[start, length]`. Empty if there are no free blocks.
- `need` greater than the bitmap length gives `start` = −1, and `runs` is still listed.

**Worked example:** `bitmap` = `[1, 1, 0, 0, 1, 0, 0, 0, 1, 0]`, `need` = 3.
Blocks 2 and 3 form a run of 2, which is too short. Block 4 is used and resets the count. Blocks 5, 6, 7 form a run of 3. The scan stops at block 7, so `start` = 7 − 3 + 1 = 5 and `examined` = 8.
Runs: `[2, 2]`, `[5, 3]`, `[9, 1]`.
Result: `{ "start": 5, "examined": 8, "runs": [[2, 2], [5, 3], [9, 1]] }`.

---

## fat-chain

FAT block chain traversal.

**Input:**
- `fat`: array of 1 to 12 whole numbers, each −1 to 15. Entry `b` is the FAT entry of block `b`. `0` means block `b` is free. `−1` means block `b` ends its file. Any other value is the number of the next block.
- `start`: whole number, 0 to 11. The first block of the file.

**Result:** `{ "blocks": [n, ...], "status": "eof" | "loop" | "free" | "bad" }`

**Conventions:**
- `blocks` = []. `cur` = `start`.
- Repeat:
  1. If `cur` is not a block number (less than 0, or at least the length of `fat`): status = `"bad"`; stop.
  2. If `fat[cur]` = 0: status = `"free"`; stop. The chain reached a free block.
  3. If `cur` is already in `blocks`: status = `"loop"`; stop.
  4. Append `cur` to `blocks`. If `fat[cur]` = −1: status = `"eof"`; stop.
  5. `cur` = `fat[cur]`.
- Any other negative value (below −1) in `fat` leads to `"bad"` at step 1 on the next round.
- Empty `blocks` is possible: a start block that is free or out of range.

**Worked example:** `fat` = `[4, 0, 0, 0, 5, -1, 0, 0]`, `start` = 0.
Block 0 points to 4, block 4 points to 5, block 5 is the end of the file. Blocks 1, 2, 3, 6, 7 are free and are not visited.
Result: `{ "blocks": [0, 4, 5], "status": "eof" }`.

---

## rag-cycle

Resource allocation graph (single instance) cycle check.

**Input:**
- `edges`: text, parsed into a list of edges, such as `"P1-R1, R1-P2"`. Pieces are separated by commas (empty pieces are skipped). Each piece is `A-B`, with an optional weight after the names, such as `P1-R1 4`. Pieces separated by spaces only, or any other form, are an error: the lab shows a message and runs nothing. Empty text means no edges. An edge `A-B` is a directed edge from `A` to `B`. A process-to-resource edge is a request; a resource-to-process edge is a hold. Any weight written after the names is ignored. Node names are text.

**Result:** `{ "deadlock": true | false, "cycle": [names] | null }`

**Conventions:**
- Nodes: every name that appears in an edge, sorted in ascending code-point order (plain string comparison).
- Neighbours of a node: its out-neighbours (targets of edges leaving it), sorted in ascending order. Duplicate edges are harmless.
- Depth-first search with three colours: white (not visited), grey (on the current path), black (finished). All nodes start white.
- Visit the nodes in sorted order. Visiting node `u`: mark it grey and push it on the path. For each neighbour `v` in sorted order: if `v` is grey, a cycle is found and the search stops; if `v` is white, visit `v`. When all neighbours are done, mark `u` black and pop it from the path.
- The cycle is the portion of the path from `v` to the current node, inclusive, in path order. `cycle` is that list. `deadlock` is true exactly when a cycle is found.
- No edges: `deadlock` = false, `cycle` = null.
- Self-loop `A-A`: the cycle is `["A"]`.

**Worked example:** `edges` = `P1-R1, R1-P2, P2-R2, R2-P1`. Sorted nodes: P1, P2, R1, R2. Visit P1 (path P1). Its neighbour R1 is white: visit (path P1, R1). R1's neighbour P2: visit (path P1, R1, P2). P2's neighbour R2: visit (path P1, R1, P2, R2). R2's neighbour P1 is grey, so the cycle is the path from P1: `["P1", "R1", "P2", "R2"]`.
Result: `{ "deadlock": true, "cycle": ["P1", "R1", "P2", "R2"] }`.

---

## condvar-buffer

Bounded buffer with condition variables, run on an explicit turn order.

**Input:**
- `capacity`: whole number, 1 to 3. Buffer slots.
- `items`: whole number, 1 to 4. Items each thread moves. The producer puts `items` items and the consumer takes `items` items.
- `schedule`: text, up to 60 characters. Only the capital letters `P` (producer) and `C` (consumer) count; other characters are ignored. Each counted letter is one turn for that thread.

**Result:** `{ "events": [strings], "count": n, "produced": n, "consumed": n }`

**Conventions:**
- Shared state: `count` = 0; `owner` = none (the mutex is free); `produced` = 0; `consumed` = 0.
- The producer starts in state `lock`; the consumer starts in state `lock`.
- Each turn advances exactly one step of that thread. A turn given to a thread in state `sleep` or `done` does nothing but records an event.
- Producer states and steps:
  - `lock`: if the mutex is free, the producer takes it, moves to `check`, and the event is `P locks`. Otherwise the event is `P finds lock held` and nothing changes.
  - `check`: if `count = capacity`, the producer releases the mutex and sleeps (`sleep`), with event `P waits (full)`. Otherwise it moves to `put` with event `P sees room`.
  - `put`: `count` += 1; `produced` += 1; the state becomes `unlock`. If the consumer is `sleep`, it is woken: its state becomes `lock`, and the event is `P puts n and wakes C` (n = `produced`). Otherwise the event is `P puts n`.
  - `unlock`: the mutex is released. If `produced = items`, the state is `done`; otherwise `lock`. Event `P unlocks`.
- Consumer states and steps mirror the producer:
  - `lock`: same as the producer, event `C locks` or `C finds lock held`.
  - `check`: if `count = 0`, the consumer releases the mutex and sleeps, event `C waits (empty)`. Otherwise it moves to `take` with event `C sees item`.
  - `take`: `count` −= 1; `consumed` += 1; the state becomes `unlock`. If the producer is `sleep`, it is woken (state `lock`) and the event is `C takes n and wakes P` (n = `consumed`). Otherwise `C takes n`.
  - `unlock`: the mutex is released. If `consumed = items`, the state is `done`; otherwise `lock`. Event `C unlocks`.
- Events for a turn of a thread in `sleep` are `P asleep` or `C asleep`. For a thread in `done` they are `P finished` or `C finished`.
- A woken thread must take the mutex again and re-check the condition (the `while` rule). This is what makes the algorithm correct.

**Worked example:** `capacity` = 1, `items` = 2, `schedule` = `"CCPPPPCCCCCC"`.
C locks. C waits (empty): it sleeps and releases the mutex. P locks. P sees room. P puts 1 and wakes C. P unlocks. C locks. C sees item. C takes 1. C unlocks. C locks. C waits (empty).
Result: `{ "events": ["C locks", "C waits (empty)", "P locks", "P sees room", "P puts 1 and wakes C", "P unlocks", "C locks", "C sees item", "C takes 1", "C unlocks", "C locks", "C waits (empty)"], "count": 0, "produced": 1, "consumed": 1 }`.

---

## bakery

Lamport's bakery algorithm for two threads, run on an explicit turn order.

**Input:**
- `schedule`: text, up to 60 characters. Only the capital letters `A` and `B` count; other characters are ignored. Each counted letter is one turn for that thread. Thread `A` has id 0 and thread `B` has id 1.

**Result:** `{ "order": [names], "tickets": [n, n], "maxInCS": n, "waits": n }`

**Conventions:**
- Shared state: `number[A]` = `number[B]` = 0; `choosing[A]` = `choosing[B]` = false.
- Each thread starts in state `start`. Each turn advances one step.
- Steps:
  - `start`: `choosing[i]` = true; event `i starts choosing`; state `ticket`.
  - `ticket`: `number[i]` = 1 + max(`number[A]`, `number[B]`); the taken ticket for `i` is recorded; state `unchoose`. Event `i takes ticket n`.
  - `unchoose`: `choosing[i]` = false; state `waitChoose`. Event `i stops choosing`.
  - `waitChoose` (for the other thread `j`): if `choosing[j]`, the event is `i waits: j is choosing` and `waits` increases by 1; the state does not change. Otherwise the state becomes `waitNumber` with event `i sees j is not choosing`.
  - `waitNumber`: `j` is ahead of `i` when `number[j] ≠ 0` and (`number[j]` < `number[i]`, or `number[j]` = `number[i]` and id(j) < id(i)). If `j` is ahead, the event is `i waits: j has ticket n and goes first` and `waits` increases by 1. Otherwise the thread enters: state `cs`, the name is appended to `order`, event `i enters the critical section`.
  - `cs`: state `exit`; event `i works in the critical section`.
  - `exit`: `number[i]` = 0; state `done`; event `i leaves: ticket reset to 0`.
  - `done`: event `i finished`; nothing else.
- `tickets` gives the last ticket value each thread took, in order A, B. A thread that never took a ticket has 0.
- `maxInCS` is the largest number of threads in state `cs` or `exit` after any turn. It starts at 0.
- `waits` counts the waiting events above.
- Ties on ticket value cannot occur in this model, but the id rule is still applied in `waitNumber`.

**Worked example:** `schedule` = `"AAAAABBBBBAABBB"`.
Turns 1 to 5, A: starts choosing, takes ticket 1, stops choosing, sees B is not choosing, then enters (B has no ticket). Turns 6 to 10, B: starts choosing, takes ticket 2 (the largest seen is 1), stops choosing, sees A is not choosing, then waits because A has ticket 1 and goes first (waits = 1). Turns 11 and 12, A: works, then leaves (ticket reset to 0). Turns 13 to 15, B: enters (A has no ticket now), works, and leaves.
Result: `{ "order": ["A", "B"], "tickets": [1, 2], "maxInCS": 1, "waits": 1 }`.

---

## journal-replay

Write-ahead journaling and crash replay (redo log).

**Input:**
- `log`: text, up to 240 characters. Records are separated by `;` or new lines. Empty pieces (a doubled or trailing `;`) are skipped. Each record is one of:
  - `BEGIN t`: transaction `t` (whole number) starts; it must not have begun before.
  - `SET t X v`: transaction `t` sets block `X` (one capital letter A to Z) to value `v` (whole number). Requires `t` to be open.
  - `COMMIT t`: transaction `t` commits. Requires `t` to be open.
  - `APPLY t`: the values of `t` are written into the blocks on disk. Requires `t` to be committed.
  - `CRASH`: the crash point. Records after it are never read.
- Any other record is an error: the lab shows a message and runs nothing. A record that breaks the rules above (for example `APPLY` before `COMMIT`) is an error. If there is no `CRASH`, the crash happens after the last record.

**Result:** `{ "before": {block: value}, "after": {block: value}, "redone": ["t X=v", ...], "discarded": [t, ...] }`

**Conventions:**
- The blocks are every letter used in a `SET` before the crash, sorted alphabetically. Every block starts at 0 on disk.
- Phase 1 (before the crash): process records in order. `APPLY t` writes every `SET` of `t` (in log order) into the disk. Nothing else changes the disk.
- `before` = the disk at the crash, after phase 1.
- Phase 2 (recovery, redo): consider every `SET` record before the crash, in log order, whose transaction committed (has a `COMMIT` before the crash). For each, write its value into the block and add the text `"t X=v"` to `redone`.
- `discarded` = transactions that began but did not commit before the crash, in the order they began.
- `after` = the disk after phase 2.
- Empty `log`: `before` = `{}`, `after` = `{}`, `redone` = [], `discarded` = [].

**Worked example:** `log` = `"BEGIN 1; SET 1 A 5; COMMIT 1; APPLY 1; BEGIN 2; SET 2 B 7; COMMIT 2; BEGIN 3; SET 3 A 8; CRASH"`.
Blocks A and B. Phase 1: transaction 1 is applied, so A = 5 on disk. Transaction 2 commits but is not applied. Transaction 3 never commits. `before` = {A: 5, B: 0}.
Phase 2: committed SETs in log order are `1 A=5` and `2 B=7`. Transaction 3 is discarded.
Result: `{ "before": { "A": 5, "B": 0 }, "after": { "A": 5, "B": 7 }, "redone": ["1 A=5", "2 B=7"], "discarded": [3] }`.

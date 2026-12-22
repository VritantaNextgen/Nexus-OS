# Algorithm check: gaps-os

Validator: independent reference `tools/algo_ref/gaps-os.py`, written from
`docs/algo_catalogue.json`, `docs/algo_specs/gaps-os.md` and the layout of
`tools/algo_ref/examples.py`. The JavaScript and its tests were not opened.

## Result

- Algorithms checked: 15 (all catalogue entries with group `gaps-os`, all with a REF; no CHECK needed because every spec result is unique).
- Verifier run: `python3 tools/verify_algos.py --files gaps-os.js`
  - algorithms=15, files=1, frames=4610, tests=76, random-runs=450
  - PASS (node half)
  - reference comparisons: 574, PASS
- Disagreements between the JavaScript and the reference: 0.
- Reference fixes made after the verifier run: 0.
- Spec worked examples: all 15 reproduced exactly by the reference (checked in a scratch script, `/tmp/algo-gaps-os-validator/check_examples.py`).
- Summary, complexity and pseudocode review: not possible for this group. `docs/algo_specs/gaps-os.md` has no `summary`, `complexity` or pseudocode sections. It holds only input, result, conventions and one worked example per algorithm. The catalogue names were read and show no factual error.

## Invariants asserted inside the reference

These run on every input the reference sees. None fired during the verifier run.

| Algorithm | Assertion |
|---|---|
| test-and-set-lock | at most one thread in `work` or `release` after every turn (mutual exclusion) |
| bakery | at most one thread in `cs` or `exit` after every turn (mutual exclusion) |
| condvar-buffer | `0 <= count <= capacity`; a thread in `check`, `put`, `take` or `unlock` always owns the mutex |
| raid-parity | every single lost data block is rebuilt as parity XOR the survivors; the small-write parity equals a full XOR recompute of the rewritten stripe |
| rag-cycle | the DFS finds a cycle exactly when a transitive-closure check finds a node reaching itself; a reported cycle uses only real edges and closes |

The RAID check covers loss of a data block. A lost parity block is recomputed from the data, so it needs no separate test.

## Method per algorithm (and how it differs from the obvious implementation)

| Algorithm | Reference method |
|---|---|
| eat-page-fault | exact `Fraction` arithmetic, then floor(x + 1/2) |
| test-and-set-lock | explicit step machine per thread, lock as one shared cell |
| disk-access-time | `Fraction` for rotation and transfer; `ceil(R/2)` for latency (equal to `floor((R+1)/2)` on integers) |
| process-states | one (state, event) lookup table |
| stride-scheduling | explicit tick loop with a linear `min` over (pass, index) |
| cfs-vruntime | explicit slice loop with a linear `min` over (vruntime, index); step = `(10 * 1024) // weight` |
| enhanced-clock | literal two-pass victim search that clears R bits as it passes them |
| inverted-page-table | per-hash lists, searched newest first (no anchor and next arrays) |
| raid-parity | `functools.reduce` XOR; rebuild and small-write identities |
| free-space-bitmap | `itertools.groupby` for maximal free runs; first run of length >= need |
| fat-chain | visited set for the loop test |
| rag-cycle | DFS in spec order, plus transitive-closure existence check |
| condvar-buffer | step table per thread, mutex owner tracked separately |
| bakery | step table per thread, mutex-free ticket logic as stated in the spec |
| journal-replay | records parsed to a list; phase 1 and phase 2 as in the spec |

## Textbook variant check

| Algorithm | Convention in the spec | Recognised variant? |
|---|---|---|
| eat-page-fault | EAT = (1 − p) × memory + p × fault; rounding half up | Yes, the standard EAT formula. Rounding is a stated convention. |
| test-and-set-lock | spin on an atomic test-and-set that sets 1 and returns the old value | Yes, the basic spinlock. It has no fairness, and the spec's spin counting is a teaching choice. |
| disk-access-time | latency = half a revolution; transfer = bytes / track size × revolution time | Yes, the usual average-case model. |
| process-states | new, ready, running, waiting, terminated; admit, dispatch, timeout, io_req, io_done, exit | Yes, the standard five-state model. "Waiting" is the blocked state. Waiting to running directly is not allowed, as in the standard model. |
| stride-scheduling | stride = constant / tickets, pass starts at 0, lowest pass runs, ties to the lower index | Yes, the Waldspurger and Weihl stride algorithm with constant 10000. |
| cfs-vruntime | fixed 10-unit slices, step = floor(10 × 1024 / weight), ties to the earlier task | Simplified. Real CFS uses a time-based delta scaled by nice-0 weight over weight, and a red-black tree. The weights match the Linux nice-to-weight table entries (see below). Treat as a teaching model, not kernel behaviour. |
| enhanced-clock | pass A looks for (R=0, M=0) without changing bits; pass B looks for (R=0, M=1) and clears R bits as it passes | Yes, the two-pass enhanced second-chance clock. |
| inverted-page-table | hash = (pid + page) mod N; anchor table; chain with the newest entry first | Yes, the hashed inverted page table. Newest-first is one of two common insertion orders (head or tail). The spec fixes head. |
| raid-parity | parity = XOR of data; RAID 4 parity on the last disk; RAID 5 parity disk = N − 1 − (stripe mod N); small write = 4 I/O | Yes. RAID 5 rotation is one of the standard layouts. Only the parity-disk index depends on it. |
| free-space-bitmap | first fit on a bit vector; 1 = used | Yes. |
| fat-chain | FAT entries: 0 free, −1 end of file, other = next block | Yes, the FAT file-system scheme. |
| rag-cycle | single-instance resource allocation graph; cycle = deadlock; three-colour DFS | Yes. A single-instance cycle is a deadlock. The DFS path is one valid choice of cycle and the spec fixes which one. |
| condvar-buffer | signal wakes the other thread to `lock`, which must re-take the mutex and re-check (`while` rule) | Mesa semantics. In Hoare semantics the woken thread would run at once with the condition guaranteed, so no re-check would be needed. The spec's rule is Mesa, and the re-check is what keeps it correct. |
| bakery | choosing flag, ticket = 1 + max, lexicographic (ticket, id) order | Yes, Lamport's bakery algorithm as published. |
| journal-replay | redo log: committed SETs are replayed after the crash; phase 1 applies committed transactions | Yes, redo-only write-ahead logging. Redoing a SET that was already applied gives the same value, so it is safe. |

### CFS weights against the Linux table

The spec's weights are nice −5 = 3121, −1 = 1277, 0 = 1024, 1 = 820, 5 = 335, 10 = 110.
These match the `sched_prio_to_weight` entries in the Linux kernel as I recall them (for example, nice 0 = 1024 and nice 5 = 335).
I ran a web search for this, but did not open the sources it returned, so the match rests on memory and not on a checked source.

## Disagreements

None. The verifier reported no disagreement for any of the 15 algorithms. No reference was changed.

## Spec ambiguities noticed (no effect on the result)

- `rag-cycle`: the spec says `edges` is parsed from text, but the input type is not named. The reference accepts both the text form (`"P1-R1, R1-P2"`) and parsed `[u, v, w]` lists.
- `journal-replay`: the spec does not say what an empty record (for example a trailing `;`) means. The reference skips it. The generator never produces one.
- `cfs-vruntime`: the spec does not say what an invalid nice value does. The reference raises. Valid inputs are the only ones that reach the comparison.
- `enhanced-clock`: the spec does not say what an invalid reference token does. The reference raises.
- `journal-replay`: the spec does not name the error result. Invalid logs raise in the reference.

No spec rule disagreed with the textbook definition for any algorithm in this group.

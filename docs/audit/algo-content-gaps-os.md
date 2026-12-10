# Algorithm content review: gaps-os

Scope: learner-facing text of `site/algos/gaps-os.js` (name, family, summary, complexity, pseudocode, input labels, preset labels, step notes) and the prose of `docs/algo_specs/gaps-os.md`. No logic, results, tests, generators or input keys were changed. Scratch work: `/tmp/algo-content-gapsosprog`.

## Checks run

- Read the text of all 15 algorithms (`node tools/algo_text.js gaps-os.js`).
- Probed the ambiguous behaviour the check audit listed by running each entry on the input in question (`/tmp/algo-content-gapsosprog/probe.js`). Results are in the spec changes below.
- Re-read every frame line index against its note. No index was changed: each note lights the pseudocode line it describes. One judgement call was left alone: in `buffer-overflow-bounds` the frames for the unbounded writes light line 2 (the comment that nothing compares `i` with the size). That line is the reason the writes overrun, so it stays.
- `python3 tools/verify_algos.py --files gaps-os.js`: PASS (node half), reference comparisons 574, PASS.
- Brand check: no university, exam board, certification or tutorial site named.

## Changes to `site/algos/gaps-os.js`

Factual means a claim or number was wrong, overstated or unsupported. Clarity means a term, a simplification or a reason was added or made plain.

| # | Algorithm | Where | Change | Why | Type |
|---|---|---|---|---|---|
| 1 | eat-page-fault | summary | "thousands of times longer" → "far longer: about 40,000 times longer with the default numbers" | 8 000 000 ns / 200 ns = 40 000 with the default inputs; "thousands" understated it | Factual |
| 2 | eat-page-fault | summary | "keeping the fault rate tiny is the whole game" → "the fault rate has to stay very small" | "whole game" overstated what the formula shows | Factual |
| 3 | test-and-set-lock | summary | added: the lab runs one turn at a time, so each test-and-set is one whole step | states the simplification that makes the atomic step true in the lab | Clarity |
| 4 | disk-access-time | summary | "Seek time dominates random reads" → "Seek time is usually the largest cost of a small random read ... much faster" | seek does not dominate large sequential reads; claim narrowed to what the model shows | Factual |
| 5 | process-states | summary | removed "The scheduler in every later entry works on this model." | a claim about other entries that could not be checked in this group | Factual |
| 6 | stride-scheduling | summary | "over time the shares are exact" → "settle close to the ticket ratio" | stride gives shares that are close to the ratio over a run, with a bounded error; "exact" overstated it | Factual |
| 7 | stride-scheduling | complexity | "CPU shares are exact over long runs" → "each share is close to its ticket ratio" | same as 6 | Factual |
| 8 | cfs-vruntime | summary | defines nice (Linux uses -20 to 19; a lower nice means a higher weight and a bigger share); says the lab offers six levels | "nice" was used before it was defined | Clarity |
| 9 | cfs-vruntime | summary | added: this is a teaching model; every slice is a fixed 10 units and the next task is found by a scan | states the simplifications the audit noted (real CFS is not a fixed slice and uses a red-black tree) | Clarity |
| 10 | cfs-vruntime | complexity | label kept as "Granularity", value "every slice lasts 10 units: the minimum granularity" → "fixed at 10 units in this model" | "minimum granularity" is a CFS term with a different meaning; a fixed slice is not that | Factual |
| 11 | cfs-vruntime | pseudocode line 3 | "(the minimum granularity)" → "(a fixed slice in this model)" | same as 10 | Factual |
| 12 | enhanced-clock | notes, three Pass A frames | "(unused and clean)" → "(not recently used and clean)" | R = 0 means not recently used, not unused; the page may have been used before the last sweep | Factual |
| 13 | inverted-page-table | summary | added: the lab's hash (pid + page) mod N is a simple teaching hash; real systems use stronger hashes | makes plain that the hash is a toy | Clarity |
| 14 | raid-parity | summary | "RAID 4 keeps parity on one disk, which becomes a hot spot" → "keeps all parity on one disk, so every small write touches that disk" | says what the hot spot is, from the small-write rule | Clarity |
| 15 | raid-parity | complexity | "Full-stripe recompute: d + 1 I/Os" → "(d − 1) reads and 2 writes: d + 1 I/Os" | shows where d + 1 comes from, matching spec `fullStripeIO` | Clarity |
| 16 | raid-parity | note, frame 8 | "A full recompute would need 5." → "Recomputing from the other blocks would take 5: read the 3 other data blocks, then write the new data and the new parity." | the learner could not see how 5 was counted | Clarity |
| 17 | fat-chain | notes, frames 2 and 3 | "Block N points to block M. Follow the pointer." → "Block N is in the file. Its entry points to block M, so follow the pointer." | the frame lights the step that follows the add; the note now says the block is already in the file | Clarity |
| 18 | condvar-buffer | summary | defines a condition variable as a wait queue; the sleep releases the mutex in the same step | "condition variable" was used before it was defined | Clarity |
| 19 | condvar-buffer | summary | "Each thread re-checks the count after waking, which is why a wakeup can never be lost." → "A woken thread must take the mutex and check the count again, because the other thread may have used up the item or slot first." | re-checking does not prevent lost wakeups; the mutex released in the same step as the sleep does. The re-check handles a stolen or spurious wakeup | Factual |
| 20 | bakery | summary | added: this lab runs two threads, A and B | the summary says any number of threads; the lab shows two | Clarity |
| 21 | bakery | pseudocode line 1 | "number[i] = 1 + max(number[0], number[1])" → "1 + the largest number[j] over all threads j" | the rule is for any number of threads; the two-thread form read as a limit of the algorithm | Factual |
| 22 | bakery | complexity | "only reads and writes of plain memory" → "only ordinary reads and writes, no atomic instruction" | states the actual requirement plainly | Factual |
| 23 | bakery | complexity | added row: Ticket size, can grow without limit in this simple form | unbounded ticket numbers are a known drawback of the textbook form and were not mentioned | Factual |
| 24 | bakery | note, frame 5 | "B has a final ticket, so A can compare tickets." → when B has no ticket yet: "B is not choosing and holds no ticket yet, so A does not wait for it." (the old text is kept for the case where B has a ticket) | at that step B had taken no ticket (number[B] = 0), so the old note was false | Factual |
| 25 | bakery | note, frame 11 | "A holds a smaller (ticket, id) pair, so it goes first." → "B waits, because A holds a smaller (ticket, id) pair, so A goes first." | said who was waiting and why | Clarity |
| 26 | journal-replay | summary | added: this lab keeps a redo-only log of new values, so recovery never has to undo anything | states the model used | Clarity |
| 27 | journal-replay | complexity | "a block is written only after its COMMIT is logged" → "in this redo-only model, a block is written only after its COMMIT is logged" | the general rule of write-ahead logging is broader (undo logging can write uncommitted data); the sentence was limited to this model | Factual |
| 28 | journal-replay | note, frame 1 | "Recovery starts by reading the log ... Nothing is applied yet." → "Recovery reads the log ... The records describe what happened before the crash, so each one is shown as it is read." | the frames replay history, and the disk already holds committed values from earlier records, so "nothing is applied" was misleading | Factual |
| 29 | journal-replay | notes, frames 2, 6, 9 | "Nothing is on disk yet." → "Nothing from transaction N is on disk yet." | the sentence is about that transaction only | Clarity |
| 30 | journal-replay | note, discard frame | grammar for one discarded transaction: "Transaction 3 never committed, so its change is ignored." (plural form kept for more than one) | "Transactions 3 never committed" was ungrammatical | Clarity |

Counts for `gaps-os.js`: 30 changes, of which 16 factual and 14 clarity. Each change is one row above. Some rows cover more than one occurrence (row 12 covers three frames, rows 29 covers three frames).

## Changes to `docs/algo_specs/gaps-os.md` (resolve audit ambiguities)

Each was checked by running the algorithm on the input named (`probe.js`), so the prose describes what the code does.

| # | Section | Change | Audit ambiguity resolved | Verified by |
|---|---|---|---|---|
| S1 | cfs-vruntime, input `nice` | "Any other value is an error" now says the lab shows a message and runs nothing | invalid nice value behaviour was not stated | `nice = 3` gives "nice must be one of -5, -1, 0, 1, 5, 10" |
| S2 | cfs-vruntime, convention | "Minimum granularity" → "Slice length", with the fixed-slice simplification | matches the learner text (change 10) | n/a (prose) |
| S3 | enhanced-clock, input `refs` | "Any other token is an error" now says the lab shows a message and runs nothing | invalid reference token behaviour was not stated | `refs = "1x 2"` gives `"1x" is not a reference` |
| S4 | rag-cycle, input `edges` | the input is text, parsed into edges. Pieces are comma-separated, each `A-B` with an optional weight. Space-only separation and other forms are errors. Empty text means no edges | input type was not named; the parse rule was not stated | `"P1-R1 4, R1-P1"` is a cycle; `"P1-R1 R1-P1"` is an error; `""` gives no deadlock |
| S5 | journal-replay, input `log` | empty pieces (a doubled or trailing `;`) are skipped | empty record meaning was not stated | `"BEGIN 1; ; COMMIT 1"` and `"...APPLY 1;"` run normally |
| S6 | journal-replay, input `log` | any other record is an error: the lab shows a message and runs nothing | the error result was not named | `"APPLY 1"` gives "APPLY 1 before COMMIT breaks write-ahead logging" |

## Points left as they were

- Frame line indices: none changed. Every note lights the line it describes (checked frame by frame in the default run of each entry).
- `free-space-bitmap` summary says a bitmap scan finds the "same information" as a free list of extents. This is accurate for the runs listed and was left.
- The spec has no summary or complexity section; the learner text in the JS was reviewed directly.

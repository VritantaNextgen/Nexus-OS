# Algorithm content review: os-memory (paging, working set, allocation, translation, TLB, segmentation)

Editorial pass under docs/ALGO_BRIEF.md and the content task. Files changed: `site/algos/os-memory.js` (text and frame line indices only) and `docs/algo_specs/os-memory.md` (prose only). No logic, results, tests, gen or input keys were changed. Verifier after edits: `python3 tools/verify_algos.py --files os-memory.js` prints PASS (node half) and PASS (reference comparisons: 442).

## Counts

- Factual fixes: 8 text fixes in the JavaScript (no spec factual fix).
- Frame line-index fixes: 2 (one shared fix covering four policies, and seven Clock frame lines).
- Clarity fixes: 4 (2 in the JavaScript, 2 in the spec).

## Frame line-index fixes (JavaScript)

LI-1. **Empty-frame load, shared paging driver (`pagingRun`).** A fault that loads into an empty frame lit pseudocode line 4 ("replace the victim with p"), which describes a replacement, not a load into a free frame. It now lights line 2 ("else fault: if a frame is empty, load p into the lowest empty frame"). This applies to FIFO, LRU, Optimal and LFU, since they share the driver. Why: the note and the line disagreed.

LI-2. **Clock frames (`clockRun`).** The code array has eight lines (0 "for each", 1 hit, 2 empty-frame fault, 3 look under hand, 4 sweep, 5 victim, 6 replace, 7 done). Every Clock frame was lit one line too high. Corrected: hit 0→1, empty load 1→2, look under hand 2→3, sweep 3→4, victim 4→5, replace 5→6, done 6→7. Why: the line for "for each page reference" was lit on every hit.

## Factual fixes (JavaScript)

1. **page-lru, complexity.** "O(1) per step with a list" is now "O(1) per step with a hash map and a linked list". Why: reordering a plain list costs O(k); O(1) needs the map and the linked list.
2. **mem-fit, summary.** "First fit ... it is the fastest" is now "it is usually the fastest, because it stops at the first hole that fits". Why: "the fastest" is an overclaim; the reason is the early stop.
3. **mem-fit, summary: worst fit.** Was "takes the largest hole". Now "takes the largest hole, which splits up the big holes". Why: says what the strategy does to the free space, which is the point of the trade-off.
4. **mem-fit, complexity trade-off.** Was "worst fit leaves few large ones". Now "worst fit splits the big holes and often wastes more memory than first or best fit". Why: the old claim was not a textbook result; the usual finding (Knuth's simulations) is that worst fit does worse than first and best fit.
5. **address-translation, summary.** Was "causes a trap (a page fault)". Now "causes a trap, which the operating system handles as a page fault". Why: the trap is the hardware event; the page fault is how the OS handles it.
6. **multilevel-paging, complexity "Cost".** "one extra memory access per translation unless the TLB hits" now says "compared with a flat table". Why: a two-level walk makes two table reads plus the data read; "one extra" is only true relative to a flat table.
7. **segmentation, complexity "Weakness".** "gaps in memory" is now "external fragmentation (free memory split into unusable gaps)". Why: the textbook term.
8. **tlb-lookup, summary.** Adds that the TLB lookup is charged on every reference and a miss adds one page-table read. Why: this is the convention behind the EAT figures (hit = t_TLB + t_mem; miss = t_TLB + 2·t_mem), so the worked figure of 200 ns can be reproduced from the summary.

## Clarity fixes (JavaScript)

9. **page-clock, intro.** Defines the reference bit ("1 means it was used since the hand last passed it"). Why: the term is used in every later frame.
10. **page-clock, hit note.** Adds why ("so the page gets a second chance later"). Why: the note should explain, not only report.
## Clarity fixes (spec)

11. **Shared bookkeeping rule** (audit item 1). The parenthetical now reads "LRU, LFU and Clock do". Why: the Clock section sets the reference bit on a hit, so the shared rule must name it.
12. **multilevel-paging, `hasInner` rule.** The sentence "Mapped pages with no inner table are impossible to reach" is replaced with a statement that every mapped page has an inner table for its outer index. Why: the old sentence was confusing; the case cannot arise, and the new sentence says what `hasInner` means.

## Checks made without changes

- All spec worked examples recomputed by hand: page-fifo, page-lru, page-optimal, page-clock, page-lfu, belady-anomaly, working-set, mem-fit, address-translation, tlb-lookup (EAT 200), multilevel-paging, segmentation. All match.
- Clock: the spec's step-by-step sweep for `[1,2,3,4,2]` with 3 frames gives 4 faults and 1 hit, as stated.
- Belady: the string `1 2 3 4 1 2 5 1 2 3 4 5` gives 9 faults with 3 frames and 10 with 4; the hits with 4 frames are at steps 4 and 5 (0-based), as stated.
- The page-replacement notes already state the tie rules (lowest slot for Optimal; least recently used for LFU).

## Audit findings resolved here

- The validator audit (`docs/audit/algo-check-os-memory.md`) listed the Clock hit bookkeeping inconsistency; resolved by item 12.
- The validator audit noted that no summary, complexity or pseudocode was in the spec. This review covered those fields in the JavaScript; no spec change was needed for them.

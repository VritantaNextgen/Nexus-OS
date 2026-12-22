# Algorithm check: os-memory

Validator: independent reference at `tools/algo_ref/os-memory.py`, written from `docs/algo_specs/os-memory.md` and the textbook definitions. The reference was written without reading `site/algos/os-memory.js`.

## Result

- Algorithms in the group: 12 (page-fifo, page-lru, page-optimal, page-clock, page-lfu, belady-anomaly, working-set, mem-fit, address-translation, tlb-lookup, multilevel-paging, segmentation).
- Run: `python3 tools/verify_algos.py --files os-memory.js`
  - algorithms=12, files=1, frames=4429, tests=45, random-runs=360
  - PASS (node half)
  - reference comparisons: 360 (12 algorithms x 30 random inputs), PASS
- Disagreements between the JavaScript and the reference: **0**. No verdicts were needed, and the JavaScript was not changed.

## Cross-checks on the reference (hand-verified values)

Textbook values, 20-reference string `7 0 1 2 0 3 0 4 2 3 0 3 2 1 2 0 1 7 0 1` with 3 frames:

| Policy | Expected | Reference |
|---|---|---|
| FIFO | 15 | 15 |
| LRU | 12 | 12 |
| Optimal | 9 | 9 |

Belady's string `1 2 3 4 1 2 5 1 2 3 4 5`: FIFO 9 faults with 3 frames, 10 with 4, so `anomaly = true`. Reference: faults3=9, faults4=10, anomaly=true.

Worked examples in the spec, each reproduced exactly by the reference:
- page-fifo (9 faults, 3 hits, full `frames` table)
- page-lru (`[1,2,3,1,4]`, frames 3)
- page-optimal (full `frames` table, 7 faults, 5 hits)
- page-clock (`[1,2,3,4,2]`, frames 3)
- page-lfu (`[1,1,2,3,4]`, frames 2)
- working-set (`[1,2,1,3,4]`, window 3)
- mem-fit first fit (`[100,500,200,300,600]`, `[212,417,112,426]`)
- address-translation (table `[5,6,1,2]`, size 4)
- tlb-lookup (`[1,2,1,3,2]`, 2 entries, 20/100 ns: hits 1, misses 4, eat 200)
- multilevel-paging (outer 1, inner 1, offset 2)
- segmentation (bases `[1000,6300]`, limits `[600,400]`)

Edge cases checked by hand: empty `refs` for FIFO and working-set gives empty results; empty TLB reference list gives `eat = 0`; best, worst and next fit on `[300,100,200]` with requests `[50,150,100]` give placements `[1,2,0]`, `[0,0,2]` and `[0,0,0]` as derived by hand from the spec.

Note on the checks: the 20-reference Clock (14) and LFU (11) counts are not textbook values given in the brief, so they are not claimed as verified.

## Spec findings

1. **Inconsistency in the shared rules.** The shared section says a hit may update bookkeeping and that "LRU and LFU do". The Clock section also sets the reference bit on a hit (`bit[j] = 1`). The parenthetical should name Clock too. The reference follows the Clock section.
2. **Review of summary, complexity and pseudocode not possible.** `docs/algo_specs/os-memory.md` contains no `summary`, `complexity` or pseudocode fields, and `docs/algo_catalogue.json` holds only id, name, skill, domain, view and group. No factual errors in those fields could be found, because they are not in the spec. The brief's request for this review should be satisfied by the writer's files or a later spec revision.

No other ambiguities found. The spec's conventions (0-based indexing, fill lowest empty slot first, lowest-index ties, halves-up rounding, `null` for no answer) were enough to implement every algorithm without guessing.

## Notes on the reference

- All 12 algorithms use REF (unique answers). No CHECK was needed, because every spec defines a single deterministic result.
- Methods chosen to differ from the obvious implementation: FIFO uses a queue of slots, LRU a recency list, Optimal a forward scan of future references, TLB an `OrderedDict`, and Clock an explicit sweep with its own hand. Rounding uses exact fractions, not `round()`.
- Scratch checks ran from `/tmp/algo-os-memory-validator/check_spec.py`.

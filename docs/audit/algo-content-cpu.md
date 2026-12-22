# Algorithm content review: cpu

Scope: learner-facing text only (summary, complexity, pseudocode, notes, input and preset labels) in `site/algos/cpu.js`, and the prose of `docs/algo_specs/cpu.md`. No logic, results, tests, gen or input keys were changed. Frame line indices changed only where a note lit a clearly wrong line.

Verification after editing: `python3 tools/verify_algos.py --files cpu.js` prints `PASS (node half)` and `PASS` (380 reference comparisons).

## Counts

| Kind | JS | Spec |
|---|---|---|
| Factual fixes | 7 | 4 |
| Clarity fixes | 5 | 1 |
| Frame line index fixes | 2 (one expression covers several frames) | 0 |
| Audit ambiguities settled in the spec | 0 | 4 |

## JavaScript changes (`site/algos/cpu.js`)

| Algorithm | Change | Why |
|---|---|---|
| booth (complexity, Space) | Says A has n + 1 bits, because the multiplicand −2^(n−1) overflows an n-bit A (for example −8 with 4 bits). | Factual: the spec's Booth claim, which the audit confirmed. |
| restoring-division (complexity, Space) | A has n + 1 bits (the partial remainder needs one extra bit). | Factual: the spec says A is n + 1 bits. |
| cache-set-assoc (summary) | "This avoids most of the conflict misses" -> "This reduces conflict misses ... but it does not remove them: a set with more blocks than ways still evicts." | Overclaim. |
| branch-predictor (summary) | "Each wrong guess ... costs a flush" now defines the flush (the instructions fetched after the branch are thrown away). | Clarity: the term was used without a definition. |
| branch-predictor (summary) | "strong prediction" now says "(a counter at 0 or 3)". | Clarity: defined before use. |
| branch-predictor (taken and not-taken notes) | "count up to 2 (the largest is 3)" -> "the counter goes up to 2. It never goes above 3." Same for the downward case. | Clarity: the limit is stated as a rule. |
| pipeline-hazards (frame index, stall notes) | Notes about a stall or a data dependency light line 6 (with forwarding) or line 7 (without). They lit lines 4 and 5, which are MEM and WB. | Frame index: the notes describe the stall rules. |
| pipeline-hazards (frame index, Done note) | Lights line 8 (done), not line 6 (the stall rule). | Frame index. |
| kmap (summary) | Groups of "1, 2, 4, 8 or 16 squares" (4 variables can give a 16-square group). | Factual. |
| kmap (summary) | Prime implicants are "groups that cannot grow any larger", not "the largest possible groups". | Factual: a prime is maximal, not necessarily the largest. |
| kmap (cover note) | "It adds N new 1s" -> "It covers N 1s that no earlier pick covered." | Clarity: says what is counted. |
| fetch-execute (summary) | "Every CPU runs the same loop" -> "Most CPUs repeat the same basic loop". | Overclaim. |
| fetch-execute (summary) | States that the only jump is unconditional, and that a fetch from a cell holding a number stops the run with an error. | Simplifications made visible. |
| amdahl (first note) | Says that numbers are shown to four decimals, so a sum can look one unit off in the last digit (e.g. 0.1 + 0.0563 is shown as 0.1562). | Clarity: the shown sum did not add up. |

Checked and left unchanged: the ripple-carry sums and carries (0101 + 0011 = 1000), Booth's pair rules and product (−6), the restoring-division trace (13 ÷ 4 = 3 r 1), the direct-mapped hit/miss trace (2 hits, 6 misses), the set-associative LRU trace (1 hit, 5 misses, 3 evictions), the branch predictor counts, the five-stage pipeline cycle and stall counts (8 cycles, 1 stall with forwarding; 2 stalls for load-use without forwarding; n + 4 ideal cycles), the K-map result (B'D' + BD), the fetch-execute trace, and the Amdahl values (1.82, 3.08, 4.71, 6.4; limit 10).

## Spec changes (`docs/algo_specs/cpu.md`)

| Section | Change | Why |
|---|---|---|
| Shared conventions, rounding | Rounding is float rounding: `Math.round(x * 100) / 100` on the double value, not exact half-up. Frame times use `Math.round(x * 10000) / 10000`. | Audit ambiguity (Amdahl rounding). The brief says to keep the JS and document float rounding if the JS uses it. The JS uses float rounding, so it was kept. |
| amdahl, conventions | The double-precision steps are written out (`p`, `s`, `t`, `S`), and the limit is rounded the same way. The example parallel 22 with 51 cores is exactly 1.275 (51/40) but the double is just below it, so the result is 1.27, not 1.28. The limit for parallel 22 is 1.28. | Audit ambiguity: the spec asked for both float and exact half-up. Checked: the JS gives 1.27 for this input, and it matches the float formula on all 6,464 (parallel, cores) pairs with 0 differences. |
| pipeline-hazards, input | A register name is compared as its text after lower-casing, so `r01` and `r1` are different registers. The digits are not read as a number. | Audit ambiguity. Checked against the JS: `add r01 ...; add r4 r1 ...` gives no stall, so they are different. **See the note below: the Python reference treats them as the same.** |
| pipeline-hazards, input | Empty pieces between semicolons (for example `;;`) are skipped. | Audit ambiguity. Checked: `add r1 r2 r3;; add r4 r5 r6` gives the same result as without the gap. |
| fetch-execute, conventions | The fetched cell must hold an instruction text. If it holds a number (a JMP into a data cell or an unused cell), the run is an error. PC cannot reach 16, because fetching cell 15 is already an error. | Audit ambiguity. Checked: `JMP 9` with data `5` gives the error "address 9 holds a number, not an instruction". |

## Items for the main session

- **Python reference mismatch (not changed here).** The spec now says `r01` and `r1` are different registers, because that is what `site/algos/cpu.js` does. `tools/algo_ref/cpu.py` treats them as the same register (the audit recorded this). The verifier passes only because its random inputs never use leading zeros. The validator owner should align `tools/algo_ref/cpu.py` with the spec. I did not touch the tool.
- The audit's "not checked" items are now settled in the spec: empty segments, the fetch of a number cell, and the register name rule.

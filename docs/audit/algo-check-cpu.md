# Algorithm check: group `cpu`

Validator reference: `tools/algo_ref/cpu.py`. Inputs read: `docs/algo_catalogue.json` (the 10 `cpu` entries), `docs/algo_specs/cpu.md`, `tools/algo_ref/examples.py`. The JavaScript was run through `tools/verify_algos.py` but was not opened.

## Result

- Algorithms checked: 10 (all catalogue entries with `group: "cpu"`).
- Run: `python3 tools/verify_algos.py --files cpu.js`
  - `algorithms=10 files=1 frames=4035 tests=43 random-runs=300`
  - `PASS (node half)`
  - `reference comparisons: 380`
  - `PASS`
- Disagreements between the JavaScript and the reference: **none**.
- Spec ambiguity found: one (Amdahl rounding, below). No JavaScript was changed.

## Reference method per algorithm

| id | Method | Kind |
|---|---|---|
| ripple-carry-adder | Python integer addition, masked to n bits; carry = total >> n | REF |
| booth | Signed integer multiplication m × q | REF |
| restoring-division | `divmod` | REF |
| cache-direct | Block number, then `% lines` for the line and `// lines` for the tag | REF |
| cache-set-assoc | Per-set way list of (tag, last-used); lowest free way; evict min last-used | REF |
| pipeline-hazards | Spec timing rules applied to parsed instructions | REF |
| branch-predictor | Explicit 2-bit transition table, then a direct run | REF |
| kmap | Brute-force primes over all 3^n cubes, brute-force minimal cover, spec tie-break | CHECK |
| fetch-execute | Direct interpreter over the 16-cell memory | REF |
| amdahl | 1 / ((1 − p) + p / n) in float, rounded half up | REF |

## Spec claims checked

1. **Booth, (n+1)-bit A register.** Simulated Booth for every n from 2 to 6 and every valid m and q.
   - With an (n+1)-bit A: 0 mismatches against m × q.
   - With an n-bit A: 119 mismatches. All have m = −2^(n−1), as the spec says.
   - Spec example n = 4, m = −8, q = −8: n-bit A gives −64, (n+1)-bit A gives 64. Claim confirmed.

2. **Pipeline stall counts against the textbook 5-stage figures** (split-cycle register file, no forwarding; forwarding on).
   - Dependent ALU pair, no forwarding: 2 stalls. Matches the textbook figure of 2.
   - Load-use, forwarding on: 1 stall. Matches the textbook figure of 1.
   - Load-use, no forwarding: 2 stalls.
   - ALU dependency at distance 2, no forwarding: 1 stall.
   - Independent ALU pair: 0 stalls.

3. **Worked examples in the spec.** All 10 pass through the reference: ripple-carry (0101 + 0011), Booth (3 × −2 = −6), restoring division (13 ÷ 4 = 3 r 1), both cache examples, both pipeline examples (cycles 11 / stalls 4 without forwarding; cycles 7 / stalls 0 with), branch predictor (NNTNTT, correct 1), fetch-execute (memory image and acc 12), Amdahl (speed-ups 1, 1.82, 3.08, 4.71, 6.4; limit 10).

4. **K-map worked example.** `-0-0`, `-1-1` is valid, minimal and the tie-break answer.

## Disagreements

None reported by `verify_algos.py`. Nothing needed a verdict.

## Spec ambiguity: Amdahl rounding (not a JS failure, not a reference error)

The spec asks for two things that conflict on exact ties:
- "Use the exact float arithmetic `s = 1 - p`" (float arithmetic), and
- "round half up" on the exact value.

For 9 (parallel, cores) pairs the float result and the exact half-up result differ. Examples:

| parallel | cores | exact value | float then half-up | exact then half-up |
|---|---|---|---|---|
| 22 | 51 | 1.275 (= 51/40) | 1.27 | 1.28 |
| 70 | 35 | 3.125 | 3.12 | 3.13 |
| 94 | 11 | 6.875 | 6.87 | 6.88 |
| 95 | 13 | 8.125 | 8.12 | 8.13 |
| 96 | 40 | 15.625 | 15.62 | 15.63 |

The reference follows the float instruction, so it gives 1.27 at (22, 51). The verifier did not report a disagreement, so the JavaScript agrees with the float reading on the inputs it tested. Whether it matches on all 9 cases was not checked, because the JavaScript was not read.

**Verdict: spec ambiguous.** Suggest the spec pick one rule. Exact half-up (1.28) is the more defensible textbook answer, and the float rule should then be dropped. The `limit` values have no such ties.

## Spec items not verified (possible ambiguities for the writer)

- Register names: the spec says "r followed by digits". The reference treats `r01` and `r1` as the same register. The spec does not say.
- Pipeline program: an empty segment between semicolons is skipped. The spec does not say.
- Fetch-execute: fetching a memory cell that holds a number (for example, an unused cell after a JMP) is an error in the reference. The spec does not say what happens. PC moving to 16 would also be an index error in the reference. The spec does not say.

## Summary, complexity and pseudocode review

Not done. `docs/algo_specs/cpu.md` contains only input, result and conventions for each algorithm. It has no summary, complexity or pseudocode text, and those fields live only in the JavaScript, which this validator was not allowed to read. Count reviewed: 0 of 10. The writer should provide these in the spec if a factual review is wanted.

## Counts

- Algorithms checked: 10
- Verifier comparisons: 380 (run by `verify_algos.py`)
- Spec claims checked: 4 (Booth register width, pipeline stalls, worked examples, K-map example), plus an Amdahl rounding sweep over all 101 parallel values and 64 core counts (6,464 (parallel, cores) pairs, 9 of which differ between float and exact rounding)
- Disagreements: 0
- Spec ambiguities: 1 (Amdahl rounding); 3 further items noted above

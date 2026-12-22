# Content review: logic (net.cpu and net.transport)

Scope: data/guides/net.json, topics canonical-forms, karnaugh-maps, encoders-decoders-comparators, flip-flop-types, sequential-circuit-design, counters-shift-registers, booth-algorithm-steps, floating-point-arithmetic, instruction-address-formats, cache-fields-amat, twos-complement, pipeline-hazards (net.cpu); congestion-control (net.transport).

Verifier: `python3 tools/verify_guides.py net` returns PASS (151 examples run, coverage 161/161).

## Changes

| Topic | Field | Before → after | Why |
|---|---|---|---|
| canonical-forms | check.why | "...`AB'C' + A'BC` primes the 1s, which is the maxterm rule used by mistake." → "...`AB'C' + A'BC` are the minterms of rows 4 and 3, so picking them means reading the row numbers wrongly." | Check fix. The old text was wrong: both terms prime the 0s (they are minterms), so "primes the 1s" is false. |
| flip-flop-types | body | "Those X entries become free don't-cares in the K-map step of the next topic, which is why JK designs often need fewer gates than D designs." → "...when a JK design's input functions are simplified with K-maps, which is one reason JK designs can need fewer gates than D designs." | Factual. The next topic (sequential-circuit-design) uses D flip-flops, so it does not contain a JK K-map step. "often ... than" is also hedged to "can ... one reason". |
| twos-complement | body | "**Sign rule**: adding two numbers of the same sign gives a result of the other sign. Adding numbers of different signs can never overflow." → "**Sign rule**: overflow happens only when two numbers of the same sign are added and the result has the other sign. Numbers of different signs can never overflow." | Factual. As written, the rule says every same-sign addition flips sign (1 + 1 = 2 does not). It is the overflow condition only. |
| twos-complement | body | "Every modern CPU uses it." → "Virtually every modern CPU uses it." | Factual precision. Absolute claim about hardware not verifiable from the text. |
| pipeline-hazards | check.options[1] | "A register copy followed by a conditional branch" → "A register copy followed by an unrelated ALU instruction" | Check fix. A conditional branch still has a control hazard after forwarding, so this was an arguably-correct distractor for "which hazard remains even with forwarding?". The answer (load-use) is now the only remaining hazard. |
| congestion-control | body | "NewReno, today's usual Reno, also recovers from several losses in one window." → "NewReno, a common refinement of Reno, also recovers from several losses in one window." | Factual. NewReno is a variant of Reno, not "Reno" itself. |

Counts: factual fixes 4 (flip-flop-types cross-reference; twos-complement sign rule; twos-complement "Every"; congestion-control NewReno). Check fixes 2 (canonical-forms why; pipeline-hazards option 1). Clarity fixes 0.

## Verified without change

- canonical-forms: minterms, maxterms, SOP/POS rows, F = A'C + AB (checked against all 8 rows), code output.
- karnaugh-maps: Gray order, groups BD + B'D' with X at m15, the non-don't-care alternative, code output, check answer A'B.
- encoders-decoders-comparators: decoder, priority encoder (D2 wins over D1), comparator example 9 vs 5, code output, check answer.
- flip-flop-types: characteristic equations, excitation table (all four rows of each column), JK trace 1,1,0,1,0, check answer (J=X, K=1).
- sequential-circuit-design: state table, D1 = X(Q1+Q0), D0 = XQ1'Q0', Z = Q1 with 11 as don't-care, Moore/Mealy claims, code trace, check answer.
- counters-shift-registers: synchronous 3-bit toggles, Johnson sequence (8 states), shift-register outputs, code output, check answer.
- booth-algorithm-steps: 7 x (-3) step by step (every A, Q, Q-1 value after each shift matches the code), product 11101011 = -21, code output, check answer.
- floating-point-arithmetic: -6.75 encoding (0xC0D80000), 1.5 + 0.75 = 2.25 with 4 fraction bits, special values, smallest normal and subnormal values, check answer (8).
- instruction-address-formats: instruction counts (3, 6, 7, 8), stack and accumulator code output (X = 25), effective addresses, check answer.
- cache-fields-amat: 512 lines, 128 sets, offset 6, index 7, tag 19, address split (byte 13, set 47, tag 0x91A5), AMAT 6 and 2.5 cycles, global L2 miss 1 percent, 16 KiB example (tag 18), code output.
- twos-complement: 5 = 00000101 and -5 = 11111011, 20 - 30 = -10, overflow rules, C/V examples (-5 + 7), code output.
- pipeline-hazards: data-hazard tick numbers, load-use CPI 1 + 0.25 x 0.4 = 1.1, check answer.
- congestion-control: Reno trace (ssthresh 16, 20 to 13 on three duplicate ACKs, 13 to 10 deflation, timeout at 13 gives ssthresh 6 and cwnd 1), matches RFC 5681 halving and inflation rules; code output; check answer (13, ssthresh 10).
- Algorithm Lab names quoted in these topics exist in the repo catalogue. Cross-references "Types, variables & memory layout" exists in the prog guide.
- Brand and exam names: none found in these topics (scanned for company, product, university, exam and board names).
- Quick checks: each has one correct option; the distractors fail on re-derivation (beyond the one fixed above).

## Debatable points left unchanged

1. flip-flop-types: "Real chips today are built almost entirely from D flip-flops ... design tools convert any design to D" is a broad generalisation. Accurate for standard-cell design but not checkable from the text.
2. pipeline-hazards example: `stalls()` returns the stated numbers from a lookup, so the code confirms the table but does not derive the stalls from pipeline stages. Output is correct. A stage-based version would demonstrate the mechanism better.
3. congestion-control body: "Downloads, video and web pages all share links this way." QUIC-based video and modern transports use their own congestion controllers, though AIMD-like. Broadly fair but overstated.
4. congestion-control body: "every sender finds a fair speed without being told one." AIMD tends toward fairness; it is not a guarantee.
5. congestion-control body: "Real systems start at 10 segments ... now the default in common operating systems." Correct as a general statement (RFC 6928 initial window of 10); not checked against each OS.
6. congestion-control trace: fast-recovery inflation is shown as one row per round trip (cwnd 13 at RTT 10, deflated at RTT 11). This is labelled as a simplification in the body and the Lab note, so it is not an error.
7. encoders-decoders-comparators: "parts catalogues often sell one chip as both" (decoder and demux) is plausible but not verifiable here.
8. sequential-circuit-design mistakes: "one-hot encoding" is used before being defined in the topic, though the parenthesis explains it.

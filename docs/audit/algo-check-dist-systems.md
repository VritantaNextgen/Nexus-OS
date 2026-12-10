# Algorithm check: dist-systems group

Validator: independent reference `tools/algo_ref/dist-systems.py`, written from `docs/algo_specs/dist-systems.md` and the catalogue entries only. `site/algos/dist-systems.js` was not opened.

## Command output

```
$ python3 tools/verify_algos.py --files dist-systems.js
algorithms=25 files=1 frames=8457 tests=131 random-runs=750
PASS (node half)
reference comparisons: 979
FAIL (3 reference problems)
 - hinted-handoff (dist-systems.js): random input 12 {"down": "B C D", "mode": "strict", "n": 4, "nodes": "A B C D", "recover": "B C", "w": 2, "writes": "k1=8 k2=9 k3=9"}: expected null got {...}
 - hinted-handoff (dist-systems.js): random input 20 {"down": "A B D", "mode": "strict", "n": 4, "nodes": "A B C D", "recover": "B D", "w": 3, "writes": "k1=8 k2=6 k3=4"}: expected null got {...}
 - hinted-handoff: 5 random inputs disagree with the reference in total
```

Recount from the verifier's own run data (`node tools/verify_algos.js --out ...`), using the verifier's `canon()`: 979 comparisons, 5 mismatches, all `hinted-handoff`, all with `n` = 4.

## Comparison count

- 25 algorithms, all with a `REF` (no `CHECK` needed, because every answer is unique under the spec).
- 979 comparisons in total, as the verifier reports. The node half reports 131 tests and 750 random runs; the verifier does not break the 979 down further.
- 974 of 979 agree. The 5 disagreements are below.

## Disagreements and verdicts

| # | Algorithm | Failing input (summary) | Reference | JS | Verdict |
|---|---|---|---|---|---|
| 1 | hinted-handoff | `n` = 4, nodes A B C D, strict, down B C D, recover B C, writes k1=8 k2=9 k3=9 | null | returns acks, copies, hints | **JS wrong** |
| 2 | hinted-handoff | `n` = 4, nodes A B C D, strict, down A B D, recover B D, writes k1=8 k2=6 k3=4 | null | returns a result | **JS wrong** |
| 3 | hinted-handoff | `n` = 4, nodes A B C D, strict, down C D, recover blank, writes k1=2 | null | returns a result | **JS wrong** |
| 4 | hinted-handoff | `n` = 4, nodes A B C D, strict, down blank, recover blank, writes k1=8 k2=4 k3=5 | null | returns a result | **JS wrong** |
| 5 | hinted-handoff | `n` = 4, nodes A B C D, sloppy, down A D, recover A D, writes k1=8 k2=5 k3=8 | null | returns a result | **JS wrong** |

**Reasoning.** The spec sets `n` to a whole number from 1 to 3 (Input section). The shared rules say any out-of-range value makes the whole result `null`. The hinted-handoff Conventions repeat this: "out-of-range `n` or `w` ... `null`". The reference returns `null` for `n` = 4 for that reason. The JavaScript accepts `n` = 4 when there are four nodes, which breaks the spec's range. The JavaScript is wrong. The JavaScript has not been edited.

No reference was changed. The reference was checked for the same range rule, and `w` (1 to 3) was checked the same way. No disagreement involved `w`.

## Independent checks run before trusting the reference

Scratch scripts in `/tmp/algo-dist-validator` (run with `python3 -I`):

- **Spec worked examples:** all 25 worked examples in the spec match the reference exactly (0 mismatches).
- **Hash:** `hash32("a")` = 444641715 and `hash32("k")` = 2144823071, both as the spec states. The spec's other hash values also match: `A|k1` = 2127439260, `B|k1` = 98297991, `A#0` = 2353899868, `B#0` = 1276126386, `k1` = 3726440946, `k3` = 1465967509.
- **Geohash:** a separately written bit-interleaving implementation agrees on 300 random points at precisions 1 to 8. The known coordinates (57.64911, 10.40744) give `u4pruydqqvj` and (42.6, -5.6) give `ezs42`, both as expected.
- **Vector clocks:** on 400 random event sequences, the concurrent pairs match a brute-force causal closure built from the event graph, and happened-before matches vector comparison.
- **CRDT (g-counter):** the state merge is commutative, associative and idempotent over 300 random triples.
- **Consistent hashing:** every key that moves when a node is added lands on the new node. Averaged over 10 trials, with `vnodes` = 4, movement is close to K/(N+1) (768 vs 750 for 3 to 4 nodes, 402 vs 500 for 5 to 6, 323 vs 333 for 8 to 9). A single-trial, 25% tolerance check failed, which was a test-design problem, not a reference problem. With `vnodes` = 1 the variance is large, as expected.
- **Rendezvous hashing:** movement is within 25% of K/(N+1) for 3, 5 and 8 nodes.
- **Rate limiters:** the sliding log and sliding counter (computed with exact fractions from accepted counts) agree with the reference on 400 random cases. The fixed-window max burst agrees with brute force.
- **LSM:** 300 random op sequences. Reads match a plain dictionary model (last write wins, delete returns null).
- **WAL:** 300 random sequences with torn writes, crashes and recoveries. After the final recovery, memory matches the acknowledged dictionary state.
- **Raft:** 400 random scripts. No term has two winning elections.
- **HyperLogLog:** the spec's `alpha` prose is slightly off (see below). The reference uses the formula as written.

## Spec ambiguities

These are places where the spec is silent or unclear. The JavaScript agreed with the reference on the inputs the verifier generated, but a second implementer could differ.

1. **lamport-clock, vector-clock:** the spec names processes A to D, but does not say a letter outside A to D is an error. The reference returns `null`.
2. **raft-election:** `Sk~` with an empty list, a trailing comma, or a duplicate name in the list is not addressed. The reference returns `null` for the empty and malformed cases and treats a duplicate as harmless. The spec does not say how a tie in highest leader term is broken (the reference picks the lower index). Two winners in the same term cannot occur (checked on 400 scripts).
3. **write-ahead-log:** the spec does not say what `!` does while already down, what `R` does while up, or whether `K=V~` is allowed while down. The reference treats `!` and `R` as allowed in either state and rejects writes and reads while down.
4. **read-repair:** `-A` on a replica already down, and `+A` on one already up, are not addressed. The reference treats both as no-ops.
5. **lsm-compaction:** the spec gives key range A to H for puts and deletes, but not explicitly for reads (`?K`). The reference applies A to H to reads too.
6. **g-counter-crdt:** `X+0` is not addressed, though the spec says `n` ≥ 1. The reference returns `null`.
7. **hinted-handoff:** three points are open.
   - Duplicate names in `down` or `recover` are not addressed. The reference treats them as a set.
   - The sloppy fallback says "while pending is not empty ... the first eligible c". The reference gives each eligible candidate at most one pending owner per key. This is the only reading that fits the single `hints[c][k]` slot.
   - "Holders are processed in node order" has no effect on the result, since each key is handed off independently.
8. **Name ordering:** "alphabetically" is not defined for mixed-case names. The reference uses ASCII (code point) order, which puts uppercase before lowercase. This affects rendezvous and consistent-hash tie-breaks, gossip neighbour order, and the hinted-handoff key order. The spec says names are case-sensitive, so ASCII order is the natural reading, but the spec should say so.
9. **gossip-spread:** the edge text form (`A-B, B-C`, with optional weights) is not used by the reference, which takes parsed `[u, v, w]` triples. The spec should say which form the input carries.
10. **circuit-breaker:** the spec does not say what `final` is for an empty call list. The reference returns `closed`.
11. **rendezvous-hashing, consistent-hash-vnodes:** the spec does not say what happens if `remove` names a node when the pool is empty after removal. The shared rules cover this (removal needs at least two nodes), and the reference returns `null`.

## Factual errors in the spec prose

1. **HyperLogLog worked example:** the spec gives `alpha` as ≈ 0.5683. The correct value for m = 4 is 0.7213 / (1 + 1.079/4) = 0.568065, so it should read ≈ 0.5681. The estimate given (≈ 2.80, then 1.15) still rounds correctly with the right alpha.
2. **Summaries, complexity and pseudocode:** the spec file does not contain these fields. They belong to the catalogue or the JavaScript. The catalogue entries have only `id`, `name`, `skill`, `view` and `group`. I did not open the JavaScript, so I did not review its summaries, complexity or pseudocode. This check needs to be run by someone allowed to read the JavaScript, or against the spec once summary and complexity text are added to it.

All other worked examples and the hash, ring, geohash and Raft statements in the spec are correct.

## Counts

- Algorithms: 25.
- Comparisons: 979 (974 agree, 5 disagree).
- Disagreements: 5, all `hinted-handoff` with `n` = 4. All 5 are JavaScript errors (no reference changes).
- Spec ambiguities listed: 11.
- Spec prose factual errors: 1 (HyperLogLog `alpha`). The spec does not contain summary, complexity or pseudocode, so those were not reviewed.
- Reference changes made: 0 (the reference was checked against the spec and the independent checks above).

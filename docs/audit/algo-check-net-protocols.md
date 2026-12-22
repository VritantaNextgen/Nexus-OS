# Algorithm check: net-protocols

Validator: independent reference `tools/algo_ref/net-protocols.py`, written from `docs/algo_specs/net-protocols.md` and textbook rules only. The site JavaScript and `verify_algos.py` source were not opened; the verifier was run as the gate.

Date: 2026-12-07

## Result

| Item | Count |
|---|---|
| Algorithms in group | 15 |
| Algorithms with a REF | 15 (no CHECK needed: the spec fixes every answer, including tie rules) |
| Verifier reference comparisons | 556, all agree |
| Disagreements between JS and REF | **0** |
| Reference fixes made after the first verifier run | 0 |
| Spec items with factual errors (summary, complexity, pseudocode) | 0 checked, 0 found (see "Spec review" below) |

Verifier output, `python3 tools/verify_algos.py --files net-protocols.js`:

```
algorithms=15 files=1 frames=5104 tests=61 random-runs=450
PASS (node half)
reference comparisons: 556
PASS
```

## Checks run beyond the verifier

All of these run against the reference alone, in `/tmp/algo-net-protocols-validator`.

1. **Spec worked examples**: all 15 examples in the spec reproduced exactly (`selftest.py`, 0 failures). Includes the stop-and-wait, go-back-n and selective-repeat examples, the TCP example, the three handshake traces, the CSMA/CD two-station and one-station examples, the distance-vector, link-state (including the tie example), spanning-tree (including the equal-cost example), MAC learning (including the filter example), ARP (including the expiry boundary), NAT, DNS (including NXDOMAIN), token bucket and leaky bucket (including the edge case).
2. **Distance-vector vs Floyd-Warshall**: 1,369 random non-empty graphs, 16,696 routed cells checked. Costs equal all-pairs shortest paths; unreachable cells are `[null, null]`; each next hop lies on a shortest path. Rounds never exceed n-1, the bound implied by synchronous updates with positive costs.
3. **Link-state vs Floyd-Warshall**: 1,382 random graphs, 3,732 cells. Costs equal shortest distances; each first hop lies on a shortest path.
4. **Spanning tree invariants**: 1,268 connected graphs. Root is the lowest name; there are exactly n-1 root ports; root links form a spanning tree (union-find); the number of blocked links is (all links) minus (n-1); no blocked entry is a root link.
5. **ARQ equivalences and invariants**: 3,000 random cases. Stop-and-wait, go-back-n with W=1 and selective-repeat with W=1 give identical results. Loss-free stop-and-wait finishes at 2N. With no loss there are zero retransmissions and the first-transmission count is N for go-back-n and selective-repeat.
6. **TCP vs textbook Reno**: 3,000 random cases compared with an RFC 5681-style model. Of 1,573 differing cases, 1,476 are explained by the slow-start cap alone, 41 by the in-recovery rule alone, and 56 need both. For ssthresh values 2, 4, 8, 16 and 32 with a single dup event at rounds 1, 5, 9, 13, 17 and 21 (30 cases), the spec matches textbook in every case.
7. **CSMA/CD invariants**: 1,500 random cases. The success list and the failed list partition the stations; the channel is busy for at least the total frame time of successful frames; a single station never collides.

Not cross-checked beyond the spec examples and hand derivation: `mac-learning`, `arp`, `nat-pat`, `dns-resolution`, `token-bucket`, `leaky-bucket`. These are direct rule-following with no alternative method available, so they rest on the examples and the verifier.

## Disagreements

None. Every verifier comparison agrees with the reference, so no verdicts were needed and the reference was not changed in response to the verifier.

## Departures from textbook (spec conventions implemented as written)

These are not disagreements. The spec states each one, and the reference follows the spec. They are listed so the spec owner can decide whether to keep them.

1. **TCP slow start is capped at ssthresh** (`cwnd = min(2 x cwnd, ssthresh)`). RFC 5681 lets cwnd double past ssthresh and then switch to congestion avoidance. Example: ssthresh 5 gives windows 1, 2, 4, 5, 6 here, against 1, 2, 4, 8, 9 in the textbook model. This is the largest source of divergence from textbook behaviour (1,476 of 1,573 differing cases in check 6).
2. **TCP: a second dup event during recovery deflates instead of inflating.** Rule 3 sets `cwnd = ssthresh` in any round that follows a dup while recovering, including a round with a dup. Textbook fast recovery adds one segment for each further dup ACK. Affects 41 cases alone and 56 together with item 1.
3. **TCP recovery lasts exactly one round.** Textbook recovery ends on the first new ACK. In the round model that is the next round boundary, so this matches in practice, but it is a modelling choice.
4. **CSMA/CD backoff matches textbook Ethernet.** K is drawn from 0 to 2^min(n,10)-1 and the frame is abandoned on the 16th attempt, both as in the textbook. The departures are simplifications: no inter-frame gap, a one-slot jam, and every waiting station transmits in the first idle slot (1-persistent behaviour). Only the naming is loose; the model is 1-persistent CSMA/CD.
5. **Spanning tree is simplified.** Bridge ID is the node name. Root-port ties go to the neighbour with the lowest name, not the lowest port ID. Each non-root link is blocked at its higher (cost, name) end. There is no per-segment designated-bridge election, no BPDUs and no timers. Real IEEE 802.1D differs in these details.
6. **NAT is endpoint-independent.** A private endpoint keeps one public port for every destination, and inbound packets are not filtered by the remote address. Many real NAPT devices key the mapping on the destination too. The spec states this explicitly.
7. **MAC learning never ages out entries.** Real bridges age entries. The spec does not mention ageing.
8. **DNS has no caching or TTL and no recursion.** It is iterative only, which the spec states.
9. **Leaky bucket backlog includes the unsent remainder of the packet in service**, as the spec states. Standard descriptions of queue occupancy can differ on this point.

## Ambiguities in the spec (reference behaviour noted)

1. **tcp-congestion, rule 3.** The text says a second dup during recovery is "ignored", but rule 3 applies `cwnd = ssthresh` and ends recovery in that round. The reference follows the rule, which is the only behaviour the rules define. Suggest rewording the comment.
2. **distance-vector, self-loop-only input** (for example `A-A`). "Routers are the nodes of `edges`" makes A a router with an empty table, so the reference returns `{A: {}}`. The spec does not say so explicitly. The verifier did not generate this case.
3. **token-bucket, empty `arrivals`.** The spec does not state the result. The reference returns `tokens = burst`, which follows from "tokens = burst at the start".
4. **spanning-tree, disconnected graph.** The spec says "the run is an error" without saying how errors are reported. The reference raises `ValueError`. The verifier did not hit this case.

## Spec review: summary, complexity and pseudocode

`docs/algo_specs/net-protocols.md` contains only input, result, conventions and worked examples for each algorithm. It has no summary, complexity or pseudocode sections, so there was nothing to check in this pass: 0 items reviewed and 0 factual errors found. Those fields are in the JavaScript and were not opened, as the brief requires. They need a separate review by someone who reads `site/algos/net-protocols.js`.

## Notes on the catalogue read

`docs/algo_catalogue.json` was read in part (the first 2,071 of 3,413 lines). The 15 `net-protocols` entries are at lines 1772 to 1891 and were all read. The `net-protocols` entries are contiguous, so no entries were missed.

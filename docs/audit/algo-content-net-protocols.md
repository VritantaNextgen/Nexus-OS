# Algorithm content review: net-protocols

Scope: learner-facing text only (summary, complexity, pseudocode, notes, input and preset labels) in `site/algos/net-protocols.js`, and the prose of `docs/algo_specs/net-protocols.md`. No logic, results, tests, gen or input keys were changed. Frame line indices changed only where a note lit a clearly wrong line. The one code expression changed is a frame `line` expression (handshake), see below.

Verification after editing: `python3 tools/verify_algos.py --files net-protocols.js` prints `PASS (node half)` and `PASS` (556 reference comparisons).

## Counts

| Kind | JS | Spec |
|---|---|---|
| Factual fixes (wrong, overclaimed, or a simplification that was not visible) | 22 | 0 |
| Clarity fixes (wording, reason added, term defined) | 6 | 0 |
| Frame line index fixes | 9 | 0 |
| Audit ambiguities settled in the spec | 0 | 4 |

One factual bug fixed in the text itself: the token-bucket note said the packet size was the number of tokens available (for example "3 tokens are available" for a 3-token packet when 4 were available). The number now comes from the tokens after refill.

## JavaScript changes (`site/algos/net-protocols.js`)

### distance-vector
- Summary: says the lab runs synchronous rounds and does not model a failed link. (Simplification made visible.)
- Complexity, rounds: "at most about V" -> "at most V - 1 rounds with changes". A shortest path has at most V - 1 links, and the checked reference never exceeds n - 1 rounds.
- Complexity, weakness: says the lab does not show count to infinity. (Limitation stated.)

### link-state
- Summary: costs must not be negative, which the method needs. (Precondition stated.)
- Settle notes: "Every distance still unsettled is at least this large, so this value is final." -> "Costs are never negative, so no unexplored path can beat this distance. It is final." (Gives the reason.)

### stop-and-wait (shared code with go-back-n, window 1)
- Summary: "wastes most of the link" -> "wastes much of the link when the round trip is long". The waste depends on the ratio of round-trip time to frame time; "most" overclaimed.
- Timeout note: "resends everything from there" -> for window 1, "resends only that frame, the one still unACKed". Go-back-n (window > 1) keeps "everything from there".

### tcp-congestion
- Summary: states the lab's simplifications against RFC 5681: slow start never passes ssthresh; a second loss signal during recovery ends recovery early rather than inflating the window; fast recovery lasts exactly one round.
- Complexity: "one round trip (RTT) per row" -> "each row of the result is one round trip (RTT)". Wording.
- Halving note: states that the halving rounds down (9 / 2 gives 4), and explains the 3 extra segments in ssthresh + 3 (they caused the duplicate ACKs, so they have left the network).
- Recovery-end note: says that in this lab recovery lasts exactly one round, and that RFC 5681 keeps it going until the data sent before the loss is acknowledged.
- Slow-start note: says that the lab caps the window at ssthresh and that real TCP can overshoot a little.
- Label for a second loss signal: "second loss signal ignored; recovery ends" -> "second loss signal not counted; recovery ends early". The rule ends recovery, so "ignored" was wrong.
- Frame index: congestion-avoidance rounds light line 6 (they were on line 5, which is slow start).
- Frame index: the final "Done" note lights line 7 (done), not line 6.

### tcp-handshake
- Summary: "honest way" -> "clearest way". Wording.
- Complexity, TIME_WAIT: adds the second reason for TIME_WAIT: it lets a lost last ACK be sent again.
- Frame index: steps with no segment light line 2 (the table gives the new state); the TIME_WAIT timer lights line 4 (the TIME_WAIT rule). The code expression for the line changed for these frames only.

### csma-cd-backoff
- Summary: says this is a 1-persistent model, with abstract slots, a one-slot jam and no propagation delay or inter-frame gap. (Simplification made visible; audit item 4.)

### spanning-tree
- Summary: "a frame on a loop floods forever" -> "a broadcast frame on a loop circles forever, flooding the network". Precision.
- Summary: names as bridge IDs; no BPDUs, timers or port IDs; shows the idea of IEEE 802.1D rather than the whole protocol. (Audit item 5.)

### mac-learning
- Summary: this lab never ages entries out, though real switches do. (Audit item 7.)

### arp
- Summary: an entry is valid only before its expiry time, so a lookup at that exact time is a miss. The default run depends on this (lookup at 10, expiry 10).

### nat-pat
- Summary: this lab keeps one mapping per private address and port, whatever the remote host (endpoint-independent mapping). (Audit item 6.)
- Port note: the lab counts up from 40000; real routers vary the ports they pick.
- Frame index: the "Done" note lit line 5 (the drop line); it now lights no line.

### dns-resolution
- Complexity, queries: "one per level of the name (here 2 to 3)" -> "one per server asked (three in the default run ...)". The old rule was not exact: the count follows the referral chain.
- Referral note: "Nothing is cached yet, so every name starts at the root." -> "This lab has no cache, so every lookup starts at the root." Clearer reason.

### token-bucket
- Summary: adds that a shaper would delay packets instead, and this lab only polices. (Policing vs shaping made explicit.)
- Accept note: FACTUAL BUG FIXED. It printed the packet size as the tokens available. It now prints the tokens after refill, the packet's need, and the tokens left.
- Drop note: "tokens are left" -> "tokens are available" (the refill count, before the decision). Same number as before.
- Frame index: accept lights line 3 (the decision), not line 2 (refill).
- Frame index: drop lights line 4 (else: drop), not line 3.
- Frame index: the "Done" note lights line 5 (done), not line 4.

### leaky-bucket
- Summary: a packet is dropped when it does not fit beside the unsent work in the bucket, not only when a queue is full. The lab counts all unsent units, including the rest of the packet being sent. (Factual; audit item 9.)
- Frame index: the overflow note lights line 3 (the drop decision), not line 2.
- Frame index: the fit note lights line 4 (start and finish times), not line 3.

## Spec changes (`docs/algo_specs/net-protocols.md`)

| Section | Change | Why |
|---|---|---|
| tcp-congestion, rule 3 | "(this covers a second dup event during recovery, which is ignored)" -> the lab does not add to the window for it, and recovery ends in this round. | Audit ambiguity 1: "ignored" contradicted rule 3, which sets cwnd = ssthresh and ends recovery. |
| distance-vector, conventions | A self-loop is never used; a router whose only link is a self-loop has an empty table `{}`. | Audit ambiguity 2. |
| spanning-tree, conventions | A disconnected graph throws an error, as for any invalid input, and gives no result. | Audit ambiguity 4: how the error is reported. |
| token-bucket, conventions | With empty `arrivals`, `accepted` and `dropped` are empty and `tokens` = `burst`. | Audit ambiguity 3. |

## Items for the main session

- The verifier passes, and the JS was not changed. The remaining simplifications from the audit (TCP model, 1-persistent CSMA/CD, spanning tree, NAT, MAC ageing, DNS caching, leaky-bucket backlog) are now stated in the learner text and the spec.
- The `tcp-congestion` "dup" rule text and its frame label are now consistent with rule 3 of the spec.

# System Design Studio: topics review

Reviewer: independent pass over `data/design/topics.json` (61 topics, 10 modules). I read every topic's summary, body, analogy, worked example, estimates, diagram and flows, trade-offs, mistakes, interview prompts and drills, checking technical correctness, teaching quality and brand neutrality.
Scope: `data/design/topics.json` only. `cases.json` was not touched.
Gate: `python3 tools/verify_design.py` passes after the edits (topics: 61 topics, 247 estimates, 241 drills, answer positions [60, 61, 60, 60], longest-correct 51 of 241).

Overall the chapters are accurate and well pitched. The core definitions the brief singles out are precise and current: CAP as linearizability-or-availability during a partition, PACELC, the consistency ladder, at-most-once, at-least-once and effectively-once with honest exactly-once caveats, Raft (current-term commit rule, the up-to-date vote check, read index and leases), R + W > N with its failure cases, 2PC blocking, sagas without isolation, the outbox, LSM versus B-tree, L4 versus L7, TCP versus QUIC head-of-line blocking, the cache patterns, the rate-limiting algorithms, RPO and RTO, and serial and parallel availability. Most estimates are correct. The fixes below are mostly arithmetic slips in worked examples, a few overclaims and diagram flows that contradicted their own text.

## Counts

| Kind | Count |
|---|---|
| Factual fixes (wrong numbers, wrong or outdated facts, overclaims) | 10 |
| Drill fixes (stems, answers or distractors) | 4 |
| Clarity fixes (caveats, diagram/flow consistency, estimate wording, brand) | 16 |
| **Total edits** | **30** (38 field changes) |

## Factual fixes

| Topic | Field | Before → after | Why |
|---|---|---|---|
| latency-numbers | body ("What the ratios teach") | "Memory is about 100x faster than a datacenter round trip" → "about 1,000x" | The table puts RAM at about 100 ns and an in-datacenter round trip at 0.1 to 0.5 ms, which is a factor of 1,000 to 5,000. The topic's own drill 0 says "about a thousand times". |
| http-connections | body (HTTP/2 list) | "stream **priorities** and flow control" → "per-stream **flow control** (its original stream-priority scheme proved hard to use and is deprecated in the current specification)" | The RFC 7540 priority tree is deprecated in RFC 9113. Teaching it as a current feature is outdated. |
| scaling-up-out | body (vertical ceiling) | "a few hundred cores and a few terabytes of RAM" → "a few to a few tens of terabytes of RAM" | The largest rentable machines today reach tens of TB of memory, so "a few TB" understates the ceiling. |
| scaling-up-out | example (Amdahl table) | 16 machines "6.4x" → "7.3x"; 64 machines "10.3x" → "10.6x"; "only 1.6x more speed" → "about 1.5x" | 1/(0.08 + 0.92/16) = 7.27 and 1/(0.08 + 0.92/64) = 10.60. The table disagreed with the formula in its own header and with the topic's own estimates (7.27 and 10.596). |
| replication | example (semi-sync) | "zero lost acknowledged writes on failover" → "no lost … provided failover promotes the follower that confirmed them and the leader does not quietly fall back to asynchronous mode when that follower is slow (some implementations do after a timeout)" | Overclaim. Semi-sync protects acknowledged writes only under those two conditions. |
| eviction-ttl | body (jitter) | "600 s ± 10%, to spread expiry over a minute" → "over two minutes (540 to 660 s)" | ±10% of 600 s is a 120 s window. |
| redundancy-failover | example (zone sizing) | "8 × 1.3 ÷ (2/3) ≈ **16** servers" → "≈ 15.6 servers, but … 16 spread 6/5/5 leaves only 10 … so use **17** (6/6/5) or an even **18**"; estimate unit → "servers (before per-zone rounding)" | 16 servers cannot be spread evenly over 3 zones. Losing the 6-server zone leaves 10, below the 10.4 needed for 30% headroom. Per-zone rounding is exactly what an interviewer probes. |
| consensus | example (fault tolerance) | "a third failure halts writes, but no committed data is lost" → "…committed data is still safe as long as the failed nodes' disks survive, because the 2 survivors may not hold every committed entry" | An entry committed on 3 of 5 nodes may sit only on the 3 that failed. Safety relies on durable logs, not on the survivors. |
| membership-gossip | example (bandwidth) | "≈ 131 Mbit/s … about 66 kbit/s per node" → "≈ 128 Mbit/s … about 64 kbit/s per node" | 4,000 × 4 KB × 8 = 128 Mbit/s, which is the topic's own estimate. The text had used 4,096-byte KB. |
| deployment-strategies | example (rolling row) + new estimate | "grows from 10% to 30% over 5 min … about **180,000** (averaging 20% exposure)" → "10% for 2 min, 20% for 2 min, 30% for 1 min … 10,000 × 0.18 × 0.2 × 300 ≈ **108,000** (18% average exposure)"; added an estimate `10000*0.18*0.2*300 = 108000` | 180,000 matches neither 20% exposure (120,000) nor the stated schedule (18% average, 108,000). |

## Drill fixes

| Topic | Drill | Before → after | Why |
|---|---|---|---|
| requirements | 1 (q, why) | "A service **averages 40 ms** per request, but 2% … take 3 seconds" → "Most requests take about 40 ms, but 2% take 3 seconds … expose this tail?"; why now notes the median stays near 40 ms and the mean is about 100 ms | The stem contradicted itself: with 2% at 3 s, the mean cannot be 40 ms. The old explanation also said the mean "stays low", which is false. |
| data-modeling | 2 (option 0) | "The disk writes each byte twice for durability, once to the log and once to the data file" → "Each write is sent twice in case the first copy is lost" | The old distractor is a correct description of storage-engine write amplification, so it was arguably right. The new one is plainly wrong. |
| consistency-models | 1 (q) | "Which pair of guarantees is easy to confuse but different?" → "Which statement about consistency guarantees is correct?" | The options are true-or-false claims, not pairs, so the stem did not match them. |
| clocks-ordering | 3 (answer option, why) | "Nothing about causality on its own: b cannot have happened before a, but they may be concurrent" → "b did not happen before a, but the two may be concurrent"; why adds "so L(a) < L(b) rules out b → a but not concurrency" | The old answer contradicted itself: ruling out b → a *is* a causal statement. |

## Clarity fixes

| Topic | Field | Before → after | Why |
|---|---|---|---|
| latency-numbers | body | "costs about the same as an SSD read" → "costs within a few times of a random SSD read" | The table's ranges (0.1 to 0.5 ms versus 20 to 100 µs) differ by up to 25x. "About the same" was too loose. |
| availability-nines | body (fine print) | Added a bullet: the parallel formula assumes instant failover and survivors that can carry the whole load (two servers at 70% cannot absorb each other) | Interviewers expect this caveat next to 1 − (1 − A)^n. |
| autoscaling | example | Added: the 18 extra workers also take 90 s to warm up, so request them as soon as lag appears or keep warm spares | The example ignored warm-up for the catch-up capacity, which is the topic's own point. |
| containers-orchestration | estimate 0 unit | "replicas" → "replicas (round down: 10)" | The result is 10.67 but the text uses floor = 10. Expression and unit now agree with the prose. |
| indexing-at-scale | body (B-tree) | Added: B-trees have write amplification too (a 100-byte change can rewrite a 16 KB page) plus the WAL record | Without it, the LSM-versus-B-tree comparison implied that only LSM trees amplify writes. |
| cap-pacelc | example | Added the assumption that the writing region coordinates its own write; a single leader elsewhere adds that round trip | The "70 ms from A, 90 ms from C" figures hold only for leaderless or local-leader quorums. Under single-leader consensus, C pays more. |
| multi-region | example | Same caveat on "about 70 ms per write" for the globally consistent store | Consistency with cap-pacelc and consensus. |
| consistent-hashing | diagram | Edge `c → db` ("miss → load") → `client → db`; the flow step now says the client loads moved keys and fills D | The flow said keys "miss once on D" but drew node C loading from the database. In cache-aside, the client reloads. |
| sharding | diagram edge label | "order 8812" → "customer 8812" | The flow routes "customer 8812". |
| object-storage | diagram flow | Added a step `worker → blob` (write renditions); the `worker → db` step now only marks the row ready | The flow described storing renditions on the database edge. |
| quorums | diagram flow | "C is slow; it applies v8 a moment later." → "C's copy of the write is lost on the way (a dropped message), so C stays at v7 for now." | A later step has C answering v7 and being read-repaired, which contradicted "applies v8 a moment later". |
| job-scheduling | body + drill 2 why | The daylight-saving sentence now says which zones skip 02:30 and which repeat it (falling back 03:00 → 02:00); the drill's why says "times inside the repeated hour happen twice; which hour depends on the zone's rule" | Body ("02:30 twice in autumn") and drill ("01:30-style") disagreed, because each is true for a different zone's rules. |
| rate-limiting | estimate 3 q | "Sustained allowed rate over 60 s…" → "Most requests allowed in the first 60 s for b=10, r=2, starting full" | The expression gives a count (130 requests), not a rate. |
| distributed-locks | example + estimate 1 q | "≈ 29 expiries a day across a fleet that runs one such lock per minute" → "≈ 29 risky expiries a day for a single lock holder; across a fleet …"; q adds "for one lock holder" | 20 renewals/min × 1,440 min × 0.1% is per holder. The old wording did not match the arithmetic. |
| http-connections | drill 3 q | "A gRPC client" → "An RPC client" | Brand neutrality: a named framework. The point is about HTTP/2 and L4. |
| load-balancing | mistakes[2] | "HTTP/2 or gRPC connections" → "HTTP/2 or RPC connections" | Same. |

## Debatable points left as they are

- **GraphQL** is named once in api-design-scale ("a query language (such as GraphQL)"). I kept it as an open specification under a neutral foundation, in line with the brief's "open standards are fine". If the owner treats it as a product name, change it to "a client-specified query language".
- **"Hopping (sliding)"** in batch-vs-stream. Some engines use "sliding" for hopping windows and others for per-event windows. The definition given is clear, so I left it.
- **HyperLogLog "about 1 to 2% error"** in analytics-storage. Typical configurations get about 0.8% standard error from about 12 to 16 KB. "1 to 2%" is a conservative round figure.
- **api-design-scale drill 1** has an "error saying the payment already exists" distractor. A few real APIs do respond this way, but the idempotency-key contract asked about (return the stored response) is unambiguous, so it stays.
- **connection-pool sizing by p99 × rate** (http-connections) is a heuristic upper bound, not Little's law proper. It is labelled "to survive slow periods", which is fair.
- **Gossip rounds**: the estimate "log2 doubling = 11 rounds for 2,000 nodes" is a fan-out-1 lower bound shown next to a fan-out-2 simulation range of 11 to 14. They do not contradict each other, but a pedant could ask for log3.
- **Merkle-tree "about 1,000 hashes"** (quorums) is an upper bound, since paths share prefixes. That is fine for an estimate.
- **Causal consistency** is called "the strongest model compatible with availability in many settings". This is hedged correctly; the formal result is for real-time causal consistency under sticky availability.
- **distributed-cache** uses 16,384 hash slots in its diagram. This mirrors one product's design but names nothing, so it is kept.
- **The CDN cost example** charges origin egress at the internet rate for CDN misses. Real CDN-to-origin pricing varies, and the prices are labelled illustrative.

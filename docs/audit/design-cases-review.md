# System Design Studio: independent review of the 18 case studies

Reviewer stance: a skeptical staff engineer who runs system design interviews. Read `docs/DESIGN_BRIEF.md`,
then every field of every case in `data/design/cases.json`: requirements, estimates (expression against
question and units), API, data model, diagram and flows, walkthrough, deep dives, bottlenecks, trade-offs,
mistakes and drills. Only `data/design/cases.json` was edited (ids, schema and order unchanged; every
estimate still matches its `expr` within 1%). `python3 tools/verify_design.py --cases-only` passes after
the edits (97 drills, answer positions 25/24/24/24, correct answer longest in 20 drills).

## Summary

| Kind | Issues fixed | Field edits |
|---|---|---|
| Factual (wrong fact, number, or a design that breaks its own requirement) | 13 | 25 |
| Drill (wrong or ambiguous stem, answer or explanation) | 3 | 4 |
| Clarity (contradictions between sections, missing standard consideration, diagram flow that disagrees with the text) | 20 | 22 |
| **Total** | **36** | **51** |

No brand names were found (the check covered common databases, queues, clouds, CDNs, messengers and
payment processors). One brand-evoking phrase ("two blue ticks") was neutralised. The cases are strong
overall: numbers are mostly right, every case has the standard idempotency and failure material, and
most drills are clean. The fixes below are the places where an interviewer would push back.

## Changes, case by case

### url-shortener
1. **deep_dives[Code generation].body, walkthrough step 3** (factual). Before: scramble by "multiply by a constant coprime to 62^7, or a small Feistel network"; table said "Guessable: no". After: a **keyed** Feistel permutation (cycle-walking below 62^7); a note that plain multiplication is recoverable from two consecutive codes; table says "no (with a secret key)". Why: a linear scramble does not meet the requirement "codes are not guessable in sequence".
2. **walkthrough step 3** (clarity). Added: the Idempotency-Key is stored with the minted code for 24 h. Why: the API promises idempotent creates but nothing said where the key lives.
3. **walkthrough step 6** (clarity). "about 12 KB per link per day" → "at most 12 KB, a few hundred bytes in sparse encoding". Why: 12 KB for every clicked link every day would be terabytes a day.

### pastebin
4. **deep_dives[Inline or object storage].body** (clarity). Added the consequences of inlining pastes under 4 KB: the CDN's origin for `/raw` must be the API, not the bucket, and inline pastes get database durability, not eleven nines. Why: the hybrid silently contradicted the diagram (CDN origin = bucket) and the durability requirement.

### rate-limiter-service
5. **walkthrough step 3 and deep_dives[Atomic, fast …].body** (factual). Before: one script checks all rules of a request because everything is sharded by client key. After: only rules keyed by the same client share a shard; an IP-keyed or endpoint-wide rule lives elsewhere and is checked in a parallel call, with refund-or-accept for partial increments. Why: the functional requirements combine per-user, per-IP and per-endpoint rules, which cannot share one hash tag.
6. **drills[5] option 3 and why** (drill). "So all rules for one request live on one shard" → "So all rules keyed by the same client live on one shard". Why: the keyed answer was false under the case's own rule mix.

### key-value-store
7. **api[PUT].returns** (factual). "204 {context}" → "200 {context}". Why: 204 No Content cannot carry a body.
8. **walkthrough step 6, deep_dives[Merkle-tree …].body** (factual). Gossip reaches 150 nodes "in about log2(150), or 8 rounds" → "roughly a dozen rounds" (log2 n doubling plus a tail of about ln n). Why: log2 n is only the doubling phase.
9. **walkthrough step 4** (clarity). Sloppy quorum "W acks from any N healthy nodes" → "from the first N healthy nodes on the ring, not necessarily the home replicas".

### distributed-cache-design
10. **drills[1].q** (drill). "Reads drop from a 95% to a 99% hit ratio" → "The hit ratio rises from 95% to 99%". Why: the stem contradicted itself.
11. **diagram** (clarity). Flow "Primary fails" had the dead primary `c1 -> r1` "promote" its replica; the walkthrough says the cluster manager does it. Added a dashed edge `cm -> r1` ("promote") and the step now runs `cm -> r1`.
12. **walkthrough step 6** (clarity). Hot keys replicated as `key#0 … key#7`: added "an invalidation must then delete all eight copies". Why: otherwise delete-on-write leaves seven stale copies.

### id-generator
13. **deep_dives[Clocks].body, walkthrough step 4** (factual). Before: the lease stores `last_timestamp_ms` "updated on renewal", and a new holder waits past it. After: the lease stores a **high-water mark** (`last_ms + renewal interval + borrow limit`, 11 s here) that the holder never issues past before renewing; a fast same-host restart may wait about 11 s. Why: a value written every 10 s can lag the last issued ID by 10 s, so a backwards clock step during a restart could still reissue IDs, breaking "uniqueness is absolute".

### web-crawler
14. **estimates[10].q and deep_dives[Freshness].body** (clarity). "40% of recrawls answer 304" → "40% of all fetches are recrawls answered 304". Why: the expression applies 40% to every fetch.

### notification-system
15. **diagram flow "Campaign with throttling" step 1** (clarity). "drop … those in quiet hours" → "defer those in quiet hours to the end of their window", as the walkthrough and deep dive say.

### chat-system
16. **requirements.nonfunctional[1], flow "Send to an online friend" step 5** (factual). "durably stored on 3 replicas" / "written to 3 replicas" → "a quorum (2 of 3 replicas)". Why: the walkthrough, trade-offs and drill Q3 all ack after a quorum write.
17. **flow "Send …" step 4** (clarity). Seq came from the relational conversations store on every send; now "membership check (cached); the owner's in-memory last_seq gives 1,043", matching the ordering deep dive.
18. **flow "Read receipt" step 7** (clarity). "two blue ticks" → "the read ticks" (brand-evoking phrase).
19. **deep_dives[Receipts …].body and data_model[device_cursors]** (clarity). Cursors were "two numbers per device" while the same deep dive says the read cursor is per user. Now: `delivered_seq` per device, one shared `read_seq` per user and conversation.
20. **walkthrough step 8** (clarity). Added the store-then-publish crash window (recipients recover by sync or gap detection; publishing from the store's change stream or an outbox closes it). Why: an interviewer will ask what happens if the service dies between the durable write and the publish.

### news-feed
21. **estimates[6].q** (clarity). Timeline estimate counts 8-byte post ids, while the data model stores (post_id, author_id) pairs; the question now says author ids double it and inactive users shrink it.
22. **data_model** (clarity). Added `author_recent_posts` (cache: author id → newest 100 post ids). Why: fan-out on read for celebrities needs a per-author recent-posts list; the model only had posts by id.

### typeahead
23. **walkthrough step 3, diagram flows, deep_dives[Client behaviour].body** (factual). Before: the suggest server blended the user's history into the same response the CDN caches publicly (flow step `sugg -> pers` inside the cacheable call). After: the client merges personal matches from a separate private call; the personal step moved to a new flow "Personal matches (private call)", and the latency text says the 5 ms history lookup is on that endpoint. Why: the original leaked one user's history into a shared cache, contradicting the API and section 5.

### video-streaming
24. **flow "Upload and transcode" step 8** (factual). "split into 40 chunks x 5 renditions" → "split the 33-minute original into 200 chunks x 5 renditions". Why: 2 GB at 8 Mbps is about 33 minutes, so about 200 ten-second chunks.
25. **drills[4].q** (drill). "98% CDN hit ratio" → "98% of bytes served from CDN caches (edges and shields together)". Why: with a shield tier the edge-only ratio would give a smaller origin figure, making the answer ambiguous.
26. **deep_dives[Transcoding DAG].body** (clarity). 10 s chunks and 4 s segments do not line up: added that encoders force a keyframe on every segment boundary, and that chunk lengths that are multiples of the segment length are simplest.

### ride-hailing
27. **estimates[7] and walkthrough step 1** (factual). Trip tracks used 15 points a minute although drivers on a trip report every 2 s. Now 30 points a minute: 300 GB a day (was 150 GB).
28. **deep_dives[Geospatial indexes].body** (factual). The deep dive wants drivers within about 2 km, but the pickup cell plus 8 neighbours at precision 6 only guarantees about 0.6 km. Added: use precision-5 cells or more rings for 2 km, then filter by distance.
29. **flow "Request a ride and match"** (clarity). The accept went `gw -> driver` "driver taps accept" and never reached the trip service. Now: `gw -> driver` offer shown, `driver -> gw` taps accept, `gw -> trip` forwarded, then the conditional update.

### file-sync
30. **walkthrough step 6** (factual). GC exempted only fresh uploads, but dedup lets a client skip uploading a block that `check` reported as present; GC could delete it before the commit. Added: a positive `check` refreshes the block's last-referenced time, and GC re-checks the refcount just before deleting.
31. **deep_dives[Commit protocol].body** (clarity). "ids allocated inside the transaction, so gap-free" → allocated from a locked per-namespace counter row, so commits serialize per namespace; a database sequence would let a later id commit first and a cursor skip it.

### payment-system
32. **estimates[2], estimates[3], walkthrough step 1, flow "Pay for an order" step 14** (factual). Ledger entries were "4 per payment", but the worked example posts 3 at capture and 3 at settlement. Now 6 per payment: 60 million a day, about 22 TB in five years (was 40 million, 15 TB); the flow posts "the sale's 3 entries".
33. **diagram node `idem` note** (clarity). The idempotency key and payment row are claimed to be inserted in one transaction, but the diagram showed two separate databases. Note now reads "same DB as payments: one transaction".

### leaderboard
34. **estimates[5]** (clarity). The skip-list height estimate was the bare literal `26.6`, computing nothing. Now a check: `2**26.6` ≈ 100 million entries, so about 27 levels.
35. **walkthrough step 3** (factual). Composite score `points x 2^32 + …`: added that many in-memory sorted sets store doubles (exact to 2^53), so points must stay below 2^21, or use fewer time bits or a separate tie-break.

### metrics-monitoring
36. **estimates[5].q** (clarity). "4 aggregates, about 8 bytes per point" reads as 4 x 8 = 32 bytes. Now "4 aggregates at about 2 compressed bytes each: 8 bytes per point".

### ticket-booking
No changes. The hold, extend, sell sequence and the lazy expiry are correct and well taught.

## Judged fine but debatable (left as written)

- **rate-limiter-service**: the requirement says a client may exceed its limit by "a few percent" fleet-wide, but token leasing allows up to 50 tokens x 200 gateways of slack, and multi-region shares allow one exchange interval of excess. Both are disclosed in the deep dives; for small limits the slack is far more than a few percent.
- **url-shortener**: the 100 GB cache estimate counts 20% of a day's *redirects*, not 20% of distinct links; it is labelled as an upper bound, which is fair.
- **key-value-store**: 256 vnodes per node give a load spread of about 6% standard deviation, described as "a few percent". The anti-entropy flow has a separate `ae` worker driving comparisons, whereas replicas usually compare among themselves; fine as a drawing.
- **id-generator**: "halve index size compared with 128-bit IDs" holds for the key column only, not for whole index entries.
- **web-crawler**: the fetcher stores the body before the near-duplicate check, so duplicates are stored. Acceptable (the record is marked duplicate) but costs some storage.
- **notification-system**: "long codes send about one message per second" is the classic figure; modern registered long-code programmes allow more. Retry queues can reorder a user's messages despite per-user partitioning; nothing in the case needs strict order.
- **chat-system**: one owner per conversation is described as handling "thousands of messages per second"; true for a single in-memory owner but bounded by the store partition's write rate.
- **news-feed**: unfollow is handled by filtering at hydration, which needs a follow check per hydrated post (cheap with a cached following set, but unstated).
- **video-streaming**: "10 CPU-hours per video hour" for a five-rung ladder is a reasonable but loose assumption; originals (about 66 PB over five years) are not in the storage total, which only counts renditions.
- **ride-hailing**: the ingest estimate assumes every driver reports every 4 s; drivers on trips report every 2 s, so peak ingest is somewhat higher than 250,000 updates/s.
- **file-sync**: rename-versus-edit relies on a stable file id, while the data model keys files by path; a file id column would make this concrete.
- **payment-system**: captures in one call ("authorize and capture"); marketplaces often authorize first and capture on fulfilment. The case supports both via `capture: manual`.
- **ticket-booking**: checkout charges before marking seats sold and refunds on the rare failure; authorize, mark sold, then capture would avoid refunds. The per-customer ticket limit, checked by counting active holds, can be raced by two concurrent holds from one user unless the count is taken under a per-user lock or constraint.
- **leaderboard**: the walkthrough writes the score table, then emits the event directly; the deep dive says "through an outbox". Consistent in spirit; the diagram shows the direct edge.
- **metrics-monitoring**: the requirement says alerting keeps working when dashboards do not, but evaluators query the same query service as dashboards (only the result cache is bypassed). A dedicated query path for rules would honour the requirement more strictly.

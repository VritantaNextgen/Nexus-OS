# System Design Studio: shared brief

The owner asked for system design "end to end, miss nothing", with illustrations, worked examples and games.
This brief is the contract every agent works from. Read it whole before you start. When it and your task
prompt disagree, your task prompt wins for your own files and this brief wins for everything shared.

## What we are building

A new place in the app, the **System Design Studio** (route `#design`), with:

1. **Chapters**: 61 fundamentals topics in 10 modules (`data/design/topics.json`).
2. **Case studies**: 18 full designs from requirements to deep dives (`data/design/cases.json`).
3. **Drills**: 3 or more checked multiple-choice questions per topic and per case.
4. **Diagrams**: every case, and every topic marked `diagram: yes` below, carries an architecture diagram
   as data, drawn by the Studio in the paper style, with request flows the learner can play.
5. **Games**: 8 playable games following `docs/SIM_CONTRACT.md` (`site/sims/<id>.js`).
6. **Illustrations**: OpenArt pictures for every topic, case, game and the Studio hero.
7. **Algorithm Lab additions**: a `dist-systems` group (Raft, clocks, gossip …) via the usual Lab pipeline.

Brand neutrality applies everywhere: never name a university, exam board, certification, tutorial site
or company product. Write "a video streaming service", not a brand, and "an in-memory cache" or "a log-based
stream", not a product name. Open standards, protocols and published algorithms (HTTP/2, TLS, OAuth 2.0,
Raft, Paxos, consistent hashing) are fine to name.

## Fixed IDs (do not rename; others depend on them)

### Topics, by module (`id`: title; D = has a diagram)

**m1 Foundations**
- `what-is-system-design`: What system design is and how to think about it
- `requirements`: Functional and non-functional requirements
- `back-of-envelope`: Back-of-envelope estimation (D)
- `latency-numbers`: Latency numbers every engineer should know
- `sla-slo-sli`: SLA, SLO, SLI and error budgets
- `availability-nines`: Availability, the nines and serial versus parallel components (D)

**m2 Network edge**
- `dns-in-design`: DNS, TTLs and geo routing (D)
- `http-connections`: HTTP/1.1, HTTP/2, HTTP/3, keep-alive and connection pooling
- `load-balancing`: Load balancers: L4 versus L7, algorithms, health checks (D)
- `reverse-proxy-gateway`: Reverse proxy and API gateway (D)
- `cdn`: CDNs, edge caching and origin shielding (D)
- `realtime-transport`: Polling, long polling, server-sent events and WebSockets (D)

**m3 Compute**
- `scaling-up-out`: Vertical versus horizontal scaling
- `stateless-services`: Stateless services and where state goes (D)
- `autoscaling`: Autoscaling: signals, cooldowns and warm-up
- `containers-orchestration`: Containers and orchestration
- `serverless`: Serverless and functions: when they fit

**m4 Data**
- `sql-vs-nosql`: SQL versus NoSQL: choosing by access pattern
- `data-modeling`: Data modelling for access patterns and denormalisation
- `indexing-at-scale`: Indexes at scale: B-trees, LSM trees and secondary indexes (D)
- `replication`: Replication: leader-follower, multi-leader, leaderless and lag (D)
- `sharding`: Sharding: range, hash, directory; hot keys and rebalancing (D)
- `consistent-hashing`: Consistent hashing and virtual nodes (D)
- `cap-pacelc`: CAP and PACELC
- `consistency-models`: Consistency models: strong, causal, read-your-writes, eventual
- `distributed-transactions`: Distributed transactions: two-phase commit, sagas, outbox (D)
- `object-storage`: Object and blob storage, presigned URLs, chunked upload (D)
- `search-indexes`: Search: inverted indexes, ranking, typeahead (D)
- `analytics-storage`: Time-series, columnar and OLAP storage

**m5 Caching**
- `caching-patterns`: Cache-aside, read-through, write-through, write-back (D)
- `eviction-ttl`: Eviction policies and TTLs
- `cache-invalidation`: Invalidation, stampedes and hot keys (D)
- `distributed-cache`: Distributed caches: partitioning and replication (D)

**m6 Asynchronous work**
- `message-queues`: Message queues, workers and dead-letter queues (D)
- `pub-sub-streams`: Pub/sub and log-based streams: partitions, offsets, consumer groups (D)
- `delivery-semantics`: At-most-once, at-least-once, effectively-once and idempotency
- `batch-vs-stream`: Batch versus stream processing and windows (D)
- `job-scheduling`: Scheduled jobs, workflows and distributed cron

**m7 Reliability**
- `redundancy-failover`: Redundancy, failover and health checks (D)
- `timeouts-retries`: Timeouts, retries, backoff and jitter
- `circuit-breakers`: Circuit breakers and bulkheads (D)
- `rate-limiting`: Rate limiting: token bucket, leaky bucket, windows (D)
- `backpressure`: Backpressure and load shedding
- `disaster-recovery`: Backups, RPO, RTO and disaster recovery
- `multi-region`: Multi-region: active-passive, active-active and data residency (D)

**m8 Distributed systems core**
- `clocks-ordering`: Clocks and ordering: wall clocks, Lamport and vector clocks
- `consensus`: Consensus and leader election (Raft in plain words) (D)
- `quorums`: Quorums: N, R, W and sloppy quorums (D)
- `distributed-locks`: Distributed locks, leases and fencing tokens (D)
- `membership-gossip`: Membership, heartbeats and gossip
- `unique-ids`: Unique ID generation: UUIDs, ticket servers, time-ordered IDs (D)

**m9 Architecture**
- `monolith-microservices`: Monolith, modular monolith and microservices (D)
- `service-discovery`: Service discovery and service mesh (D)
- `event-driven`: Event-driven design, CQRS and event sourcing (D)
- `api-design-scale`: API design at scale: pagination, versioning, idempotency keys
- `security-design`: Security in design: authN, authZ, OAuth 2.0, secrets, encryption (D)
- `observability`: Observability: logs, metrics, traces and alerts (D)
- `deployment-strategies`: Blue-green, canary, rolling and feature flags
- `cost-design`: Designing for cost

**m10 The interview**
- `interview-framework`: A four-step method for a design interview
- `tradeoff-thinking`: Trade-off thinking and how to defend a decision

### Case studies (`id`: title)

`url-shortener`: URL shortener · `pastebin`: Paste sharing service · `rate-limiter-service`: Distributed rate limiter ·
`key-value-store`: Distributed key-value store · `distributed-cache-design`: Distributed cache ·
`id-generator`: Unique ID generator · `web-crawler`: Web crawler · `notification-system`: Notification system ·
`chat-system`: Chat and messaging · `news-feed`: Social news feed · `typeahead`: Search autocomplete ·
`video-streaming`: Video streaming platform · `ride-hailing`: Ride hailing with live locations ·
`file-sync`: Cloud file storage and sync · `payment-system`: Payment system · `ticket-booking`: Ticket and seat booking ·
`leaderboard`: Real-time leaderboard · `metrics-monitoring`: Metrics and monitoring system

### Games (`site/sims/<id>.js`, domain `swe`)

| id | name | idea |
|---|---|---|
| `scale-quest` | Scale Quest | grow from 100 to 10 million users by adding load balancers, replicas, caches, CDN, shards and queues; p95, errors and cost |
| `cache-clash` | Cache Clash | hit ratio, TTL, eviction, stampede and invalidation |
| `shard-shuffle` | Shard Shuffle | partition keys, find hot shards, rebalance on a consistent-hash ring, replica lag |
| `partition-panic` | Partition Panic | a network partition: pick N, R, W, CP or AP; stale reads and lost writes |
| `queue-quay` | Queue Quay | producers, consumers, backpressure, retries, dead-letter queue, idempotency |
| `outage-drill` | Outage Drill | incidents: retry storms, circuit breakers, failover, rate limits, load shedding |
| `estimate-it` | Estimate It | back-of-envelope rounds: QPS, storage, bandwidth, servers, within a tolerance |
| `blueprint-board` | Blueprint Board | build a case study's architecture from parts; graded against its requirements |

### Art ids (OpenArt, recorded in `data/art.json` like all art)

- `dz-<topic-id>` (4:3) for every topic, `dzc-<case-id>` (16:9) for every case
- `dzg-<game-id>` and `dzg-<game-id>-night` (16:9) for every game
- `dz-hero` (16:9) Studio hero, `dz-map` (16:9) the Studio's map of modules, `dz-mod-m1` … `dz-mod-m10` (1:1) module badges

The app shows a picture only when `data/art-index.json` has it, and otherwise draws its own fallback,
so content and code never wait for art.

## Data contracts

### `data/design/topics.json`

```json
{"modules":[{"id":"m1","title":"Foundations","blurb":"…"}],
 "topics":[{
  "id":"back-of-envelope","module":"m1","title":"…","level":"core|deeper|expert",
  "summary":"one or two sentences",
  "body":"markdown: 350-900 words, short paragraphs, **bold** key terms, lists and small tables allowed",
  "analogy":"one paragraph picture-it analogy",
  "example":{"title":"…","body":"markdown worked example with real numbers"},
  "estimates":[{"q":"Daily writes","expr":"100e6*0.1","unit":"writes/day","result":1e7}],
  "diagram": null | DIAGRAM,
  "tradeoffs":[{"choice":"…","pro":"…","con":"…"}],
  "mistakes":["…"],
  "interview":["a question an interviewer may ask"],
  "drills":[{"q":"…","options":["…","…","…","…"],"answer":0,"why":"…"}],
  "related":{"skills":["swe.design"],"algos":["consistent-hashing"],"games":["shard-shuffle"],"topics":["sharding"]}
 }]}
```

Topics appear in the order listed above. `estimates[].expr` is a Python arithmetic expression (numbers,
+ - * / ** and parentheses only) and `result` must equal it within 1%: the gate evaluates every one.

### `data/design/cases.json`

```json
{"cases":[{
  "id":"url-shortener","title":"…","difficulty":"starter|core|advanced","summary":"…",
  "requirements":{"functional":["…"],"nonfunctional":["…"],"out_of_scope":["…"]},
  "estimates":[{"q":"…","expr":"…","unit":"…","result":0}],
  "api":[{"method":"POST","path":"/urls","body":"…","returns":"…","note":"…"}],
  "data_model":[{"name":"urls","store":"key-value|relational|wide-column|document|blob|search|cache|stream|time-series|graph","fields":["code: string, key","…"],"why":"…"}],
  "diagram": DIAGRAM,
  "walkthrough":"markdown: the high-level design explained step by step",
  "deep_dives":[{"title":"…","body":"markdown","diagram":null|DIAGRAM}],
  "bottlenecks":["…"], "tradeoffs":[{"choice":"…","pro":"…","con":"…"}],
  "extensions":["…"], "mistakes":["…"],
  "drills":[…same shape as topics, 4 or more…],
  "related":{"topics":["…"],"games":["…"],"algos":["…"]}
 }]}
```

### DIAGRAM (shared by topics, cases and the Blueprint Board game)

```json
{"w":12,"h":8,
 "nodes":[{"id":"lb","kind":"lb","label":"Load balancer","x":3,"y":4,"note":"optional one line","count":1}],
 "edges":[{"from":"client","to":"lb","label":"HTTPS","style":"sync|async|replicate|dashed"}],
 "flows":[{"name":"Read a short link","steps":[{"from":"client","to":"lb","say":"…"}]}]}
```

- Grid units: `x` from 0 to `w`, `y` from 0 to `h`, node centres. Keep nodes at least 2 apart in x or 1.5 in y.
- `kind` is one of: `client, mobile, dns, cdn, lb, gateway, service, worker, cache, db, replica, shard, queue,
  stream, blob, search, analytics, monitor, external, lock, scheduler, auth`. The Studio draws a paper icon for each.
- Every edge and flow step names existing nodes; every flow step follows an existing edge (either direction).
- `count` (optional, ≥ 2) draws a stack for replicas or shards.

## Gates

- `tools/verify_design.py` (owned by the topics author): schema, ids and order exactly as above, word
  counts, estimates evaluated, diagrams valid (ids, edges, flows follow edges, spacing, kinds), drills
  (4 options, answer index, distinct options, the right answer is the longest option in at most 35% of
  drills and no answer position above 40%), related ids exist (skills in the curriculum graph, algos in
  `data/algos.json` or the catalogue, games and topics in this brief), brand neutrality. Wired into
  `make verify` and CI next to `verify_guides`.
- Games: `python3 tools/check_sims.py <id>` clean, plus the node sim tests (`node tools/test_sims.mjs`).
- Studio UI: e2e checks in a marked block of `tools/e2e.py`.

## Ownership (one writer per file; append at anchors in shared files)

| Agent | Owns |
|---|---|
| Topics author | `data/design/topics.json`, `tools/verify_design.py` |
| Cases author | `data/design/cases.json` |
| Studio + games 1–4 | `site/app/47-design.js`, `site/sims/scale-quest.js`, `cache-clash.js`, `shard-shuffle.js`, `partition-panic.js`; Studio CSS block and `v-design` section in `site/index.html`; routes in `25-shell.js`; palette entries; build copy of `data/design`; the Studio e2e block |
| Games 5–8 | `site/sims/queue-quay.js`, `outage-drill.js`, `estimate-it.js`, `blueprint-board.js` |
| Art director | `data/art.json`, `docs/openart_batch_manifest.json`, `docs/art_plan.json`, `tools/verify_art.py`, `tools/fetch_art.py` |
| Lab pipeline (Haiku) | `site/algos/dist-systems.js`, its spec, reference and audits |

Games 5–8 do not touch the Studio files: the Studio lists all 8 games by id and shows a "coming soon"
card for any id not yet registered. `blueprint-board` cannot read `data/design/cases.json` (a sim makes no network or file reads), so it
embeds its own compact part lists and requirement rubrics for the cases it uses.

Do not commit. The main session integrates, builds, tests and commits.

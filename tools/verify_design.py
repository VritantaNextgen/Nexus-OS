#!/usr/bin/env python3
"""Gate for the System Design Studio data (docs/DESIGN_BRIEF.md).

Checks data/design/topics.json and data/design/cases.json:
- schema: every field the brief names, with the right types and minimum sizes;
- ids and order exactly as the brief lists them (10 modules, 61 topics, 18 cases), titles included for topics;
- word counts: topic bodies 350-900 words, analogies, examples, case walkthroughs and deep dives;
- estimates: every `expr` is parsed with an AST whitelist (numbers, + - * / ** and parentheses only),
  evaluated safely, and must match `result` within 1%;
- diagrams: node kinds, unique ids, coordinates inside the grid, spacing (2 apart in x or 1.5 in y),
  no orphan nodes, edges name existing nodes with a known style, flows step only along existing edges;
  every topic marked (D) in the brief and every case has one with at least one playable flow;
- drills: 4 distinct options, answer index 0-3, a reason; per file the right answer is the longest option
  in at most 35% of drills and no answer position holds more than 40%;
- related ids resolve: skills in data/curriculum_graph.json, algos in data/algos.json or
  docs/algo_catalogue.json, games, topics and cases in the brief;
- brand neutrality: no companies, products, tutorial sites, universities or certification bodies.

Usage: python3 tools/verify_design.py [--topics-only] [--cases-only]
       python3 tools/verify_design.py --render [390,320]   # measure every diagram in dist/ in a browser at phone widths
Without flags both files must exist; a missing cases.json fails unless --topics-only is given.
"""
import argparse
import ast
import json
import math
import operator
import os
import re
import sys

ROOT = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
sys.dont_write_bytecode = True

# ---------------------------------------------------------------- fixed ids (docs/DESIGN_BRIEF.md)
MODULES = [
    ("m1", "Foundations"), ("m2", "Network edge"), ("m3", "Compute"), ("m4", "Data"), ("m5", "Caching"),
    ("m6", "Asynchronous work"), ("m7", "Reliability"), ("m8", "Distributed systems core"),
    ("m9", "Architecture"), ("m10", "The interview"),
]
# (id, module, title, has_diagram)
TOPICS = [
    ("what-is-system-design", "m1", "What system design is and how to think about it", False),
    ("requirements", "m1", "Functional and non-functional requirements", False),
    ("back-of-envelope", "m1", "Back-of-envelope estimation", True),
    ("latency-numbers", "m1", "Latency numbers every engineer should know", False),
    ("sla-slo-sli", "m1", "SLA, SLO, SLI and error budgets", False),
    ("availability-nines", "m1", "Availability, the nines and serial versus parallel components", True),
    ("dns-in-design", "m2", "DNS, TTLs and geo routing", True),
    ("http-connections", "m2", "HTTP/1.1, HTTP/2, HTTP/3, keep-alive and connection pooling", False),
    ("load-balancing", "m2", "Load balancers: L4 versus L7, algorithms, health checks", True),
    ("reverse-proxy-gateway", "m2", "Reverse proxy and API gateway", True),
    ("cdn", "m2", "CDNs, edge caching and origin shielding", True),
    ("realtime-transport", "m2", "Polling, long polling, server-sent events and WebSockets", True),
    ("scaling-up-out", "m3", "Vertical versus horizontal scaling", False),
    ("stateless-services", "m3", "Stateless services and where state goes", True),
    ("autoscaling", "m3", "Autoscaling: signals, cooldowns and warm-up", False),
    ("containers-orchestration", "m3", "Containers and orchestration", False),
    ("serverless", "m3", "Serverless and functions: when they fit", False),
    ("sql-vs-nosql", "m4", "SQL versus NoSQL: choosing by access pattern", False),
    ("data-modeling", "m4", "Data modelling for access patterns and denormalisation", False),
    ("indexing-at-scale", "m4", "Indexes at scale: B-trees, LSM trees and secondary indexes", True),
    ("replication", "m4", "Replication: leader-follower, multi-leader, leaderless and lag", True),
    ("sharding", "m4", "Sharding: range, hash, directory; hot keys and rebalancing", True),
    ("consistent-hashing", "m4", "Consistent hashing and virtual nodes", True),
    ("cap-pacelc", "m4", "CAP and PACELC", False),
    ("consistency-models", "m4", "Consistency models: strong, causal, read-your-writes, eventual", False),
    ("distributed-transactions", "m4", "Distributed transactions: two-phase commit, sagas, outbox", True),
    ("object-storage", "m4", "Object and blob storage, presigned URLs, chunked upload", True),
    ("search-indexes", "m4", "Search: inverted indexes, ranking, typeahead", True),
    ("analytics-storage", "m4", "Time-series, columnar and OLAP storage", False),
    ("caching-patterns", "m5", "Cache-aside, read-through, write-through, write-back", True),
    ("eviction-ttl", "m5", "Eviction policies and TTLs", False),
    ("cache-invalidation", "m5", "Invalidation, stampedes and hot keys", True),
    ("distributed-cache", "m5", "Distributed caches: partitioning and replication", True),
    ("message-queues", "m6", "Message queues, workers and dead-letter queues", True),
    ("pub-sub-streams", "m6", "Pub/sub and log-based streams: partitions, offsets, consumer groups", True),
    ("delivery-semantics", "m6", "At-most-once, at-least-once, effectively-once and idempotency", False),
    ("batch-vs-stream", "m6", "Batch versus stream processing and windows", True),
    ("job-scheduling", "m6", "Scheduled jobs, workflows and distributed cron", False),
    ("redundancy-failover", "m7", "Redundancy, failover and health checks", True),
    ("timeouts-retries", "m7", "Timeouts, retries, backoff and jitter", False),
    ("circuit-breakers", "m7", "Circuit breakers and bulkheads", True),
    ("rate-limiting", "m7", "Rate limiting: token bucket, leaky bucket, windows", True),
    ("backpressure", "m7", "Backpressure and load shedding", False),
    ("disaster-recovery", "m7", "Backups, RPO, RTO and disaster recovery", False),
    ("multi-region", "m7", "Multi-region: active-passive, active-active and data residency", True),
    ("clocks-ordering", "m8", "Clocks and ordering: wall clocks, Lamport and vector clocks", False),
    ("consensus", "m8", "Consensus and leader election (Raft in plain words)", True),
    ("quorums", "m8", "Quorums: N, R, W and sloppy quorums", True),
    ("distributed-locks", "m8", "Distributed locks, leases and fencing tokens", True),
    ("membership-gossip", "m8", "Membership, heartbeats and gossip", False),
    ("unique-ids", "m8", "Unique ID generation: UUIDs, ticket servers, time-ordered IDs", True),
    ("monolith-microservices", "m9", "Monolith, modular monolith and microservices", True),
    ("service-discovery", "m9", "Service discovery and service mesh", True),
    ("event-driven", "m9", "Event-driven design, CQRS and event sourcing", True),
    ("api-design-scale", "m9", "API design at scale: pagination, versioning, idempotency keys", False),
    ("security-design", "m9", "Security in design: authN, authZ, OAuth 2.0, secrets, encryption", True),
    ("observability", "m9", "Observability: logs, metrics, traces and alerts", True),
    ("deployment-strategies", "m9", "Blue-green, canary, rolling and feature flags", False),
    ("cost-design", "m9", "Designing for cost", False),
    ("interview-framework", "m10", "A four-step method for a design interview", False),
    ("tradeoff-thinking", "m10", "Trade-off thinking and how to defend a decision", False),
]
CASES = ["url-shortener", "pastebin", "rate-limiter-service", "key-value-store", "distributed-cache-design",
         "id-generator", "web-crawler", "notification-system", "chat-system", "news-feed", "typeahead",
         "video-streaming", "ride-hailing", "file-sync", "payment-system", "ticket-booking", "leaderboard",
         "metrics-monitoring"]
GAMES = ["scale-quest", "cache-clash", "shard-shuffle", "partition-panic", "queue-quay", "outage-drill",
         "estimate-it", "blueprint-board"]

KINDS = {"client", "mobile", "dns", "cdn", "lb", "gateway", "service", "worker", "cache", "db", "replica", "shard",
         "queue", "stream", "blob", "search", "analytics", "monitor", "external", "lock", "scheduler", "auth"}
EDGE_STYLES = {"sync", "async", "replicate", "dashed"}
LEVELS = {"core", "deeper", "expert"}
DIFFICULTIES = {"starter", "core", "advanced"}
STORES = {"key-value", "relational", "wide-column", "document", "blob", "search", "cache", "stream",
          "time-series", "graph"}
SLUG = re.compile(r"[a-z0-9]+(-[a-z0-9]+)*")

# Minimum sizes. Topics follow the brief; case minimums are deliberately modest.
TOPIC_BODY_WORDS = (350, 900)
TOPIC_DRILLS = (3, 5)
TOPIC_ANSWER_WORDS = (40, 180)  # interview_answers: one model answer per interview question
CASE_MIN = {"functional": 3, "nonfunctional": 3, "out_of_scope": 1, "estimates": 3, "api": 2, "data_model": 1,
            "walkthrough_words": 250, "deep_dives": 2, "deep_dive_words": 80, "bottlenecks": 2, "tradeoffs": 3,
            "extensions": 2, "mistakes": 3, "drills": 4}

# ---------------------------------------------------------------- brand neutrality
# Words that are never ordinary English: matched case-insensitively.
_UNIQUE = r"""Google|Gmail|YouTube|Alphabet\s+Inc|AWS|Amazon\s+Web|DynamoDB|Dynamo|Aurora\s+DB|CloudFront|Route\s?53|
Kinesis|SQS|Azure|Microsoft|Cosmos\s?DB|Facebook|Instagram|WhatsApp|Meta\s+Platforms|Netflix|Twitter|TikTok|ByteDance|
Spotify|Airbnb|LinkedIn|PayPal|Dropbox|Pinterest|Reddit|Snapchat|Alibaba|Tencent|Salesforce|Shopify|GitHub|GitLab|Heroku|
DigitalOcean|Vercel|Netlify|Cloudflare|Akamai|Fastly|Twilio|SendGrid|Redis|Valkey|KeyDB|Memcached?|Hazelcast|Kafka|
RabbitMQ|ActiveMQ|ZeroMQ|Celery|Sidekiq|Airflow|Postgres(?:QL)?|MySQL|MariaDB|SQLite|MongoDB|CouchDB|Couchbase|Neo4j|
Cassandra|ScyllaDB|Riak|HBase|Bigtable|TrueTime|CockroachDB|TiDB|Vitess|FoundationDB|RocksDB|LevelDB|Elasticsearch|
OpenSearch|Lucene|Solr|Algolia|Hadoop|HDFS|Databricks|BigQuery|Redshift|ClickHouse|InfluxDB|TimescaleDB|Grafana|Datadog|
Amazon|Uber|Lyft|Snowflake|Prometheus|Jaeger|Trino|Flink|S3|EC2|IBM|NATS|SNS|ELB|
Splunk|PagerDuty|New\s+Relic|Zipkin|Nginx|HAProxy|Traefik|Istio|Linkerd|etcd|ZooKeeper|Kubernetes|K8s|Docker|Terraform|
Ansible|Jenkins|Hystrix|Resilience4j|HashiCorp|Okta|Auth0|Keycloak|Firebase|Firestore|Supabase|DocumentDB|Bigquery|
LeetCode|HackerRank|Educative|ByteByteGo|Grokking|InterviewBit|Coursera|Udemy|W3Schools|GeeksforGeeks|Tutorialspoint|
freeCodeCamp|Khan\s+Academy|CompTIA|CISSP|CCNA|NPTEL|ChatGPT|OpenAI"""
# Product or company names that are also ordinary English words: matched only with their capital letter,
# so that prose such as "slack in the schedule" or "a spark of load" is not flagged.
_CASED = r"""Apple|Oracle|Slack|Stripe|Discord|Telegram|Spanner|Chubby|Consul|Envoy|Pulsar|Presto|Druid|Pinot|Spark|
Eureka|Storm|Lambda\s+function|Cloud\s+Run|App\s+Engine"""
BRAND = re.compile(r"\b(?:" + re.sub(r"\s*\n\s*", "", _UNIQUE) + r")\b", re.I)
BRAND_CASED = re.compile(r"\b(?:" + re.sub(r"\s*\n\s*", "", _CASED) + r")\b")
try:  # reuse the guide gate's list of universities, exam boards and certifications
    import verify_guides  # noqa: E402
    GUIDE_BRAND = verify_guides.BRAND
except Exception:  # pragma: no cover - the gate still runs with its own list
    GUIDE_BRAND = None


def brand_hits(text):
    hits = []
    for rx in (BRAND, BRAND_CASED, GUIDE_BRAND):
        if rx is None:
            continue
        hits += [m.group(0) for m in rx.finditer(text)]
    return sorted(set(hits))


# ---------------------------------------------------------------- helpers
def words(s):
    return len(re.findall(r"[A-Za-z0-9']+", s or ""))


_OPS = {ast.Add: operator.add, ast.Sub: operator.sub, ast.Mult: operator.mul, ast.Div: operator.truediv,
        ast.Pow: operator.pow}
_UOPS = {ast.UAdd: operator.pos, ast.USub: operator.neg}


def safe_eval(expr):
    """Evaluate arithmetic with numbers, + - * / ** and parentheses only. Raises ValueError otherwise."""
    if not isinstance(expr, str) or not expr.strip() or len(expr) > 300:
        raise ValueError("expr must be a short non-empty string")
    tree = ast.parse(expr, mode="eval")

    def ev(n):
        if isinstance(n, ast.Expression):
            return ev(n.body)
        if isinstance(n, ast.Constant) and type(n.value) in (int, float):
            return float(n.value)
        if isinstance(n, ast.BinOp) and type(n.op) in _OPS:
            a, b = ev(n.left), ev(n.right)
            if isinstance(n.op, ast.Pow) and (abs(b) > 1000 or (abs(a) > 1 and abs(b) * math.log10(abs(a)) > 300)):
                raise ValueError("power too large")
            if isinstance(n.op, ast.Div) and b == 0:
                raise ValueError("division by zero")
            return _OPS[type(n.op)](a, b)
        if isinstance(n, ast.UnaryOp) and type(n.op) in _UOPS:
            return _UOPS[type(n.op)](ev(n.operand))
        raise ValueError(f"not allowed in an estimate: {type(n).__name__}")

    v = ev(tree)
    if isinstance(v, complex) or v != v or abs(v) == float("inf"):
        raise ValueError("not a finite real number")
    return v


def is_num(x):
    return isinstance(x, (int, float)) and not isinstance(x, bool)


class Gate:
    def __init__(self):
        self.errors = []
        self.stats = {}

    def err(self, where, msg):
        self.errors.append(f"{where}: {msg}")

    # -------------------------------------------------------------- shared parts
    def text(self, where, val, min_words=1, field="text"):
        if not isinstance(val, str) or not val.strip():
            self.err(where, f"{field} missing")
            return 0
        n = words(val)
        if n < min_words:
            self.err(where, f"{field} has {n} words, need at least {min_words}")
        if re.search(r"<[a-zA-Z/!][^>]*>", val):
            self.err(where, f"{field} contains HTML; use markdown")
        return n

    def str_list(self, where, val, minimum, field):
        if not isinstance(val, list) or len(val) < minimum or not all(isinstance(x, str) and words(x) >= 3 for x in val):
            self.err(where, f"{field} needs at least {minimum} non-trivial strings")
            return 0
        if len({x.strip().lower() for x in val}) != len(val):
            self.err(where, f"{field} has duplicates")
        return len(val)

    def estimates(self, where, ests, minimum):
        if not isinstance(ests, list) or len(ests) < minimum:
            self.err(where, f"estimates needs at least {minimum} entries")
            return 0
        n = 0
        for i, e in enumerate(ests):
            w = f"{where} estimate {i + 1}"
            if not isinstance(e, dict) or not all(e.get(k) for k in ("q", "expr", "unit")) or "result" not in e:
                self.err(w, "needs q, expr, unit and result")
                continue
            if not is_num(e["result"]):
                self.err(w, "result must be a number")
                continue
            try:
                v = safe_eval(e["expr"])
            except (ValueError, SyntaxError) as ex:
                self.err(w, f"expr {e['expr']!r} rejected: {ex}")
                continue
            r = float(e["result"])
            ok = (r == 0) if v == 0 else abs(v - r) <= 0.01 * abs(v)
            if not ok:
                self.err(w, f"{e['expr']} = {v:.6g}, but result says {r:.6g}")
            n += 1
        return n

    def tradeoffs(self, where, val, minimum=3):
        if not isinstance(val, list) or len(val) < minimum:
            self.err(where, f"tradeoffs needs at least {minimum}")
            return
        for i, t in enumerate(val):
            if not isinstance(t, dict) or not all(isinstance(t.get(k), str) and words(t.get(k)) >= 2
                                                  for k in ("choice", "pro", "con")):
                self.err(where, f"tradeoff {i + 1} needs choice, pro and con")

    def diagram(self, where, d, required):
        if d is None:
            if required:
                self.err(where, "diagram required (the brief marks it D)")
            return 0
        if not isinstance(d, dict):
            self.err(where, "diagram must be an object or null")
            return 0
        w, h = d.get("w"), d.get("h")
        if not (is_num(w) and is_num(h) and 4 <= w <= 40 and 3 <= h <= 30):
            self.err(where, "diagram w and h must be numbers (w 4-40, h 3-30)")
            return 0
        nodes = d.get("nodes") or []
        if not isinstance(nodes, list) or len(nodes) < 2:
            self.err(where, "diagram needs at least 2 nodes")
            return 0
        ids = {}
        for n in nodes:
            nid = n.get("id") if isinstance(n, dict) else None
            nw = f"{where} node {nid!r}"
            if not isinstance(nid, str) or not re.fullmatch(r"[a-z0-9][a-z0-9_-]*", nid):
                self.err(nw, "id must be a lowercase identifier")
                continue
            if nid in ids:
                self.err(nw, "duplicate node id")
                continue
            ids[nid] = n
            if n.get("kind") not in KINDS:
                self.err(nw, f"kind {n.get('kind')!r} is not one of the brief's kinds")
            if not isinstance(n.get("label"), str) or not n["label"].strip():
                self.err(nw, "label missing")
            elif len(n["label"]) > 28:
                self.err(nw, f"label longer than 28 characters ({n['label']!r})")
            x, y = n.get("x"), n.get("y")
            if not (is_num(x) and is_num(y) and 0 <= x <= w and 0 <= y <= h):
                self.err(nw, f"coordinates ({x}, {y}) outside the {w}x{h} grid")
            if "count" in n and not (isinstance(n["count"], int) and not isinstance(n["count"], bool) and n["count"] >= 2):
                self.err(nw, "count, when given, must be an integer >= 2")
            if "note" in n and (not isinstance(n["note"], str) or len(n["note"]) > 90):
                self.err(nw, "note must be one short line (90 characters max)")
        placed = [(k, v) for k, v in ids.items() if is_num(v.get("x")) and is_num(v.get("y"))]
        for i in range(len(placed)):
            for j in range(i + 1, len(placed)):
                (a, na), (b, nb) = placed[i], placed[j]
                if abs(na["x"] - nb["x"]) < 2 and abs(na["y"] - nb["y"]) < 1.5:
                    self.err(where, f"nodes {a!r} and {b!r} overlap (need 2 apart in x or 1.5 in y)")
        edges = d.get("edges") or []
        if not isinstance(edges, list) or not edges:
            self.err(where, "diagram needs edges")
            edges = []
        pairs, touched = set(), set()
        for e in edges:
            if not isinstance(e, dict):
                self.err(where, "edge must be an object")
                continue
            a, b = e.get("from"), e.get("to")
            if a not in ids or b not in ids:
                self.err(where, f"edge {a}->{b} names a missing node")
                continue
            if a == b:
                self.err(where, f"edge {a}->{b} is a self loop")
            if e.get("style") not in EDGE_STYLES:
                self.err(where, f"edge {a}->{b} style {e.get('style')!r} not in {sorted(EDGE_STYLES)}")
            if "label" in e and (not isinstance(e["label"], str) or len(e["label"]) > 32):
                self.err(where, f"edge {a}->{b} label must be short text (32 characters max)")
            if (a, b) in pairs:
                self.err(where, f"duplicate edge {a}->{b}")
            pairs.add((a, b))
            touched.update((a, b))
        for nid in ids:
            if nid not in touched:
                self.err(where, f"node {nid!r} has no edges")
        flows = d.get("flows") or []
        if not isinstance(flows, list) or not flows:
            self.err(where, "diagram needs at least one playable flow")
            return 1
        playable = 0
        for f in flows:
            fname = f.get("name") if isinstance(f, dict) else None
            fw = f"{where} flow {fname!r}"
            if not isinstance(fname, str) or not fname.strip():
                self.err(fw, "flow needs a name")
            steps = f.get("steps") if isinstance(f, dict) else None
            if not isinstance(steps, list) or not steps:
                self.err(fw, "flow needs steps")
                continue
            ok = True
            for k, s in enumerate(steps):
                a, b = (s.get("from"), s.get("to")) if isinstance(s, dict) else (None, None)
                if a not in ids or b not in ids:
                    self.err(fw, f"step {k + 1} {a}->{b} names a missing node")
                    ok = False
                elif (a, b) not in pairs and (b, a) not in pairs:
                    self.err(fw, f"step {k + 1} {a}->{b} does not follow an edge")
                    ok = False
                if not isinstance(s, dict) or not isinstance(s.get("say"), str) or words(s.get("say")) < 3:
                    self.err(fw, f"step {k + 1} needs a 'say' sentence")
                    ok = False
            if ok and len(steps) >= 2:
                playable += 1
        if not playable:
            self.err(where, "diagram needs at least one valid flow with 2 or more steps")
        return 1

    def drills(self, where, drills, lo, hi, acc):
        if not isinstance(drills, list) or not lo <= len(drills) <= (hi or 10 ** 6):
            self.err(where, f"drills: need {lo}{'-' + str(hi) if hi else ' or more'}, found "
                            f"{len(drills) if isinstance(drills, list) else 0}")
            return
        for i, q in enumerate(drills):
            w = f"{where} drill {i + 1}"
            opts = q.get("options") if isinstance(q, dict) else None
            if not isinstance(q, dict) or not isinstance(q.get("q"), str) or words(q.get("q")) < 4:
                self.err(w, "needs a question")
                continue
            if not isinstance(opts, list) or len(opts) != 4 or not all(isinstance(o, str) and o.strip() for o in opts):
                self.err(w, "needs exactly 4 non-empty options")
                continue
            if len({o.strip().lower() for o in opts}) != 4:
                self.err(w, "options must be distinct")
            ans = q.get("answer")
            if not isinstance(ans, int) or isinstance(ans, bool) or not 0 <= ans < 4:
                self.err(w, "answer must be an index 0-3")
                continue
            if not isinstance(q.get("why"), str) or words(q.get("why")) < 6:
                self.err(w, "needs a 'why' explaining the answer")
            acc["n"] += 1
            acc["pos"][ans] += 1
            L = [len(o) for o in opts]
            if L[ans] == max(L) and L.count(max(L)) == 1:
                acc["longest"].append(w)

    def drill_bias(self, label, acc):
        n = acc["n"]
        if n >= 8 and len(acc["longest"]) > 0.35 * n:
            self.err(label, f"the right answer is the longest option in {len(acc['longest'])}/{n} drills (limit 35%); "
                            f"e.g. {', '.join(acc['longest'][:5])}")
        if n >= 8 and max(acc["pos"]) > 0.40 * n:
            self.err(label, f"right answers bunch at one position {acc['pos']} (limit 40% at any one)")

    def related(self, where, rel, refs, need):
        if not isinstance(rel, dict):
            self.err(where, "related must be an object")
            return
        for key, val in rel.items():
            if key not in refs:
                self.err(where, f"related.{key} is not a known kind ({sorted(refs)})")
                continue
            if not isinstance(val, list) or not all(isinstance(x, str) for x in val):
                self.err(where, f"related.{key} must be a list of ids")
                continue
            for x in val:
                if x not in refs[key]:
                    self.err(where, f"related.{key} id {x!r} does not exist")
            if len(set(val)) != len(val):
                self.err(where, f"related.{key} has duplicates")
        for key in need:
            if not rel.get(key):
                self.err(where, f"related.{key} must name at least one id")

    def brand(self, where, obj):
        blob = json.dumps({k: v for k, v in obj.items() if k != "related"}, ensure_ascii=False)
        hits = brand_hits(blob)
        if hits:
            self.err(where, f"names {', '.join(map(repr, hits))} (brand neutrality: describe it generically)")

    # -------------------------------------------------------------- files
    def topics(self, data, refs):
        acc = {"n": 0, "pos": [0, 0, 0, 0], "longest": []}
        mods = data.get("modules")
        if not isinstance(mods, list) or [m.get("id") for m in mods if isinstance(m, dict)] != [m for m, _ in MODULES]:
            self.err("topics.json", f"modules must be exactly {[m for m, _ in MODULES]} in order")
        else:
            for m, (mid, title) in zip(mods, MODULES):
                if m.get("title") != title:
                    self.err(f"module {mid}", f"title must be {title!r}")
                self.text(f"module {mid}", m.get("blurb"), 8, "blurb")
                self.brand(f"module {mid}", m)
        topics = data.get("topics")
        if not isinstance(topics, list):
            self.err("topics.json", "topics must be a list")
            return
        got = [t.get("id") for t in topics if isinstance(t, dict)]
        want = [t[0] for t in TOPICS]
        if got != want:
            missing = [x for x in want if x not in got]
            extra = [x for x in got if x not in want]
            self.err("topics.json", f"topic ids/order differ from the brief; missing {missing}, unknown {extra}"
                     + ("" if missing or extra else "; order differs"))
        spec = {t[0]: t for t in TOPICS}
        nwords = ndiag = nest = 0
        levels = {}
        for t in topics:
            if not isinstance(t, dict):
                continue
            tid = t.get("id")
            where = f"topic {tid}"
            s = spec.get(tid)
            if not s:
                continue
            if t.get("module") != s[1]:
                self.err(where, f"module must be {s[1]}")
            if t.get("title") != s[2]:
                self.err(where, f"title must be {s[2]!r}")
            if t.get("level") not in LEVELS:
                self.err(where, f"level must be one of {sorted(LEVELS)}")
            levels[t.get("level")] = levels.get(t.get("level"), 0) + 1
            sw = self.text(where, t.get("summary"), 10, "summary")
            if sw > 60:
                self.err(where, f"summary has {sw} words; keep it to one or two sentences (60 max)")
            bw = self.text(where, t.get("body"), TOPIC_BODY_WORDS[0], "body")
            if bw > TOPIC_BODY_WORDS[1]:
                self.err(where, f"body has {bw} words, limit {TOPIC_BODY_WORDS[1]}")
            nwords += bw
            self.text(where, t.get("analogy"), 20, "analogy")
            ex = t.get("example")
            if not isinstance(ex, dict) or not isinstance(ex.get("title"), str) or not ex.get("title").strip():
                self.err(where, "example needs a title and body")
            else:
                self.text(where, ex.get("body"), 60, "example body")
                if not re.search(r"\d", ex.get("body") or ""):
                    self.err(where, "example body must work with real numbers")
            nest += self.estimates(where, t.get("estimates"), 1)
            ndiag += self.diagram(where, t.get("diagram"), s[3])
            self.tradeoffs(where, t.get("tradeoffs"))
            self.str_list(where, t.get("mistakes"), 3, "mistakes")
            self.str_list(where, t.get("interview"), 3, "interview")
            ia = t.get("interview_answers")  # optional: a short model answer per interview question, same order
            if ia is not None:
                if not isinstance(ia, list) or len(ia) != len(t.get("interview") or []):
                    self.err(where, "interview_answers, when given, must be a list as long as interview, in the same order")
                else:
                    for k, ans in enumerate(ia):
                        if not isinstance(ans, str) or not 8 <= words(ans) <= 220:
                            self.err(where, f"interview_answers[{k}] must be a short model answer (8-220 words)")
            # model answers: one per interview question, same order, 40-180 words each, markdown (no HTML);
            # brand neutrality is covered by self.brand(where, t) below, which scans every field but `related`
            qs, ans = t.get("interview"), t.get("interview_answers")
            if not isinstance(ans, list) or not isinstance(qs, list) or len(ans) != len(qs):
                self.err(where, f"interview_answers must be a list with one answer per interview question "
                                f"({len(qs) if isinstance(qs, list) else 0})")
            else:
                for i, a in enumerate(ans):
                    n = self.text(f"{where} interview answer {i + 1}", a, TOPIC_ANSWER_WORDS[0], "answer")
                    if n > TOPIC_ANSWER_WORDS[1]:
                        self.err(f"{where} interview answer {i + 1}",
                                 f"answer has {n} words, limit {TOPIC_ANSWER_WORDS[1]}")
            self.drills(where, t.get("drills"), TOPIC_DRILLS[0], TOPIC_DRILLS[1], acc)
            self.related(where, t.get("related"), refs, ("skills", "topics"))
            if tid in (t.get("related") or {}).get("topics", []):
                self.err(where, "related.topics lists the topic itself")
            self.brand(where, t)
        self.drill_bias("topics.json", acc)
        self.stats["topics"] = (f"topics={len(topics)} words={nwords} diagrams={ndiag} estimates={nest} "
                                f"drills={acc['n']} positions={acc['pos']} longest-correct={len(acc['longest'])} "
                                f"levels={dict(sorted((str(k), v) for k, v in levels.items()))}")

    def cases(self, data, refs):
        acc = {"n": 0, "pos": [0, 0, 0, 0], "longest": []}
        cases = data.get("cases")
        if not isinstance(cases, list):
            self.err("cases.json", "cases must be a list")
            return
        got = [c.get("id") for c in cases if isinstance(c, dict)]
        if got != CASES:
            missing = [x for x in CASES if x not in got]
            extra = [x for x in got if x not in CASES]
            self.err("cases.json", f"case ids/order differ from the brief; missing {missing}, unknown {extra}"
                     + ("" if missing or extra else "; order differs"))
        nwords = ndiag = nest = 0
        for c in cases:
            if not isinstance(c, dict) or c.get("id") not in CASES:
                continue
            where = f"case {c['id']}"
            self.text(where, c.get("title"), 1, "title")
            if c.get("difficulty") not in DIFFICULTIES:
                self.err(where, f"difficulty must be one of {sorted(DIFFICULTIES)}")
            self.text(where, c.get("summary"), 10, "summary")
            req = c.get("requirements")
            if not isinstance(req, dict):
                self.err(where, "requirements must be an object")
            else:
                for k in ("functional", "nonfunctional", "out_of_scope"):
                    self.str_list(where, req.get(k), CASE_MIN[k], f"requirements.{k}")
            nest += self.estimates(where, c.get("estimates"), CASE_MIN["estimates"])
            api = c.get("api")
            if not isinstance(api, list) or len(api) < CASE_MIN["api"]:
                self.err(where, f"api needs at least {CASE_MIN['api']} endpoints")
            else:
                for i, a in enumerate(api):
                    if not isinstance(a, dict) or not a.get("method") or not str(a.get("path", "")).startswith("/") \
                            or not a.get("returns"):
                        self.err(where, f"api {i + 1} needs method, a path starting with / and returns")
            dm = c.get("data_model")
            if not isinstance(dm, list) or len(dm) < CASE_MIN["data_model"]:
                self.err(where, f"data_model needs at least {CASE_MIN['data_model']} entity")
            else:
                for i, m in enumerate(dm):
                    if not isinstance(m, dict) or not m.get("name") or m.get("store") not in STORES \
                            or not isinstance(m.get("fields"), list) or len(m["fields"]) < 2 or not m.get("why"):
                        self.err(where, f"data_model {i + 1} needs name, store (one of {sorted(STORES)}), "
                                        f"2+ fields and why")
            ndiag += self.diagram(where, c.get("diagram"), True)
            nwords += self.text(where, c.get("walkthrough"), CASE_MIN["walkthrough_words"], "walkthrough")
            dd = c.get("deep_dives")
            if not isinstance(dd, list) or len(dd) < CASE_MIN["deep_dives"]:
                self.err(where, f"deep_dives needs at least {CASE_MIN['deep_dives']}")
            else:
                for i, x in enumerate(dd):
                    dw = f"{where} deep dive {i + 1}"
                    if not isinstance(x, dict) or not x.get("title"):
                        self.err(dw, "needs a title and body")
                        continue
                    nwords += self.text(dw, x.get("body"), CASE_MIN["deep_dive_words"], "body")
                    ndiag += self.diagram(dw, x.get("diagram"), False)
            self.str_list(where, c.get("bottlenecks"), CASE_MIN["bottlenecks"], "bottlenecks")
            self.tradeoffs(where, c.get("tradeoffs"), CASE_MIN["tradeoffs"])
            self.str_list(where, c.get("extensions"), CASE_MIN["extensions"], "extensions")
            self.str_list(where, c.get("mistakes"), CASE_MIN["mistakes"], "mistakes")
            self.drills(where, c.get("drills"), CASE_MIN["drills"], None, acc)
            self.related(where, c.get("related"), refs, ("topics",))
            self.brand(where, c)
        self.drill_bias("cases.json", acc)
        self.stats["cases"] = (f"cases={len(cases)} words={nwords} diagrams={ndiag} estimates={nest} "
                               f"drills={acc['n']} positions={acc['pos']} longest-correct={len(acc['longest'])}")


def load_refs():
    curr = json.load(open(os.path.join(ROOT, "data", "curriculum_graph.json"), encoding="utf-8"))
    algos = set()
    cat = os.path.join(ROOT, "docs", "algo_catalogue.json")
    if os.path.exists(cat):
        algos |= {a["id"] for a in json.load(open(cat, encoding="utf-8"))["algorithms"]}
    built = os.path.join(ROOT, "data", "algos.json")
    if os.path.exists(built):
        b = json.load(open(built, encoding="utf-8"))
        algos |= {a["id"] for a in (b if isinstance(b, list) else b.get("algorithms", []))}
    return {"skills": {n["id"] for n in curr["nodes"]}, "algos": algos, "games": set(GAMES),
            "topics": {t[0] for t in TOPICS}, "cases": set(CASES)}


# ---------------------------------------------------------------- rendering (owned by the Studio): --render
RENDER_JS = r"""
() => {
  const out = [], figs = [...document.querySelectorAll('#dzView .dz-fig')];
  const R = e => { const r = e.getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom]; };
  const hit = (a, b, m) => a[0] < b[2] - m && a[2] > b[0] + m && a[1] < b[3] - m && a[3] > b[1] + m;
  const inside = (a, b, m) => a[0] >= b[0] - m && a[1] >= b[1] - m && a[2] <= b[2] + m && a[3] <= b[3] + m;
  const v = document.querySelector('#v-design');
  if (document.documentElement.scrollWidth > innerWidth + 1 || v.scrollWidth > v.clientWidth + 1) out.push('the page scrolls sideways');
  let minFs = 99;
  figs.forEach((f, fi) => {
    const tag = `figure ${fi + 1}`, svg = f.querySelector('svg.dz-svg'), pan = f.querySelector('.dz-pan');
    if (!svg) { out.push(`${tag}: no drawing`); return; }
    if (!svg.classList.contains('dz-ph')) out.push(`${tag}: not the phone layout`);
    if (pan.scrollWidth > pan.clientWidth + 1) out.push(`${tag}: pans sideways (${pan.scrollWidth} > ${pan.clientWidth})`);
    const S = R(svg), k = (S[2] - S[0]) / svg.viewBox.baseVal.width;
    const nodes = [...svg.querySelectorAll('.dz-n')].map(n => ({ id: n.dataset.n, box: R(n.querySelector('.dz-box')), text: n.querySelector('.dz-nl') ? R(n.querySelector('.dz-nl')) : null, cnt: n.querySelector('.dz-cnt rect') ? R(n.querySelector('.dz-cnt rect')) : null }));
    const labs = [...svg.querySelectorAll('.dz-el')].map(g => ({ box: R(g.querySelector('rect')), t: g.textContent }));
    svg.querySelectorAll('text').forEach(t => {
      const fs = parseFloat(getComputedStyle(t).fontSize) * k; minFs = Math.min(minFs, fs);
      if (fs < 11) out.push(`${tag}: text "${t.textContent.slice(0, 24)}" renders at ${fs.toFixed(1)} px`);
      if (!inside(R(t), S, 1)) out.push(`${tag}: text "${t.textContent.slice(0, 24)}" spills out of the drawing`);
    });
    nodes.forEach((a, i) => {
      if (a.text && !inside(a.text, a.box, 2)) out.push(`${tag}: label of ${a.id} spills out of its box`);
      nodes.slice(i + 1).forEach(b => { if (hit(a.box, b.box, -2)) out.push(`${tag}: nodes ${a.id} and ${b.id} overlap`); });
      nodes.forEach(b => { if (b !== a && a.cnt && hit(a.cnt, b.box, 0)) out.push(`${tag}: the count of ${a.id} covers ${b.id}`); });
    });
    labs.forEach((l, i) => {
      nodes.forEach(n => { if (hit(l.box, n.box, 0)) out.push(`${tag}: edge label "${l.t}" covers node ${n.id}`); if (n.cnt && hit(l.box, n.cnt, 0)) out.push(`${tag}: edge label "${l.t}" covers the count of ${n.id}`); });
      labs.slice(i + 1).forEach(m => { if (hit(l.box, m.box, 0)) out.push(`${tag}: edge labels "${l.t}" and "${m.t}" overlap`); });
    });
    /* every edge stays clear of the nodes it does not join */
    svg.querySelectorAll('.dz-e[data-e]').forEach(p => {
      const [a, b] = p.dataset.e.split('|'), L = p.getTotalLength(), M = p.getScreenCTM();
      for (let d = 0; d <= L; d += 3) {
        const q = p.getPointAtLength(d), x = M.a * q.x + M.c * q.y + M.e, y = M.b * q.x + M.d * q.y + M.f;
        const n = nodes.find(n => n.id !== a && n.id !== b && x > n.box[0] + 3 && x < n.box[2] - 3 && y > n.box[1] + 3 && y < n.box[3] - 3);
        if (n) { out.push(`${tag}: edge ${a} to ${b} runs through node ${n.id}`); break; }
      }
    });
  });
  return { figs: figs.length, problems: out, minFs: figs.length ? minFs : null };
}
"""


def render_check(widths, dist=None):
    """Open every chapter and case with a diagram in a browser at phone widths and measure each drawing:
    phone layout in use, no sideways panning, every SVG text renders at 11 px or more and stays inside
    the drawing and its node, no nodes, edge labels or count badges overlap, and no edge runs through a node."""
    import functools, http.server, socketserver, threading
    from playwright.sync_api import sync_playwright
    dist = os.path.abspath(dist or os.path.join(ROOT, "dist"))
    tp = json.load(open(os.path.join(dist, "data", "design", "topics.json"), encoding="utf-8"))
    cs = json.load(open(os.path.join(dist, "data", "design", "cases.json"), encoding="utf-8"))
    pages = [("#design-" + t["id"], 1) for t in tp["topics"] if t.get("diagram")]
    pages += [("#design-case-" + c["id"], (1 if c.get("diagram") else 0) + sum(1 for d in c.get("deep_dives", []) if d.get("diagram"))) for c in cs["cases"]]
    pages = [p for p in pages if p[1]]
    class Q(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *x): pass
    srv = socketserver.TCPServer(("127.0.0.1", 0), functools.partial(Q, directory=dist))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    url = f"http://127.0.0.1:{srv.server_address[1]}/index.html"
    bad, total, minfs = 0, 0, {}
    with sync_playwright() as p:
        b = p.chromium.launch(args=["--no-sandbox"])
        for w in widths:
            ctx = b.new_context(viewport={"width": w, "height": 844}, has_touch=True, is_mobile=True)
            ctx.route("**/fonts.googleapis.com/**", lambda r: r.abort())
            pg = ctx.new_page(); errs = []
            pg.on("pageerror", lambda e: errs.append(str(e)[:200]))
            pg.goto(url, wait_until="networkidle")
            for route, n in pages:
                pg.evaluate("h=>location.hash=h", route)
                try:
                    pg.wait_for_function("n=>document.querySelectorAll('#dzView .dz-fig svg.dz-svg').length>=n", arg=n, timeout=8000)
                except Exception:
                    pass  # counted below as a missing drawing
                pg.wait_for_timeout(120)
                r = pg.evaluate(RENDER_JS)
                total += r["figs"]
                if r["minFs"] is not None:
                    minfs[w] = min(minfs.get(w, 99), r["minFs"])
                if r["figs"] != n:
                    r["problems"].append(f"{r['figs']} drawings, expected {n}")
                for msg in r["problems"]:
                    bad += 1
                    print(f" - [{w}] {route}: {msg}")
            for e in errs:
                bad += 1
                print(f" - [{w}] page error: {e}")
            ctx.close()
        b.close()
    srv.shutdown()
    print(f"  render {total} drawings measured at {', '.join(map(str, widths))} px; smallest text "
          + ", ".join(f"{minfs[w]:.1f} px at {w}" for w in widths if w in minfs))
    print("PASS" if not bad else f"FAIL ({bad} problems)")
    return bad == 0


def main():
    ap = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    ap.add_argument("--topics-only", action="store_true", help="skip cases.json (while it is being written)")
    ap.add_argument("--cases-only", action="store_true", help="skip topics.json")
    ap.add_argument("--render", nargs="?", const="390,320", metavar="WIDTHS",
                    help="instead of the data checks, measure every diagram in the built app (dist/) at these phone widths (default 390,320)")
    ap.add_argument("--dist", help="built app folder for --render (default dist/)")
    a = ap.parse_args()
    if a.render:
        sys.exit(0 if render_check([int(x) for x in a.render.split(",")], a.dist) else 1)
    g = Gate()
    refs = load_refs()
    for name, skip, fn in (("topics", a.cases_only, g.topics), ("cases", a.topics_only, g.cases)):
        if skip:
            continue
        path = os.path.join(ROOT, "data", "design", f"{name}.json")
        if not os.path.exists(path):
            g.err(f"{name}.json", f"data/design/{name}.json is missing"
                  + (" (run with --topics-only while it is being written)" if name == "cases" else ""))
            continue
        try:
            data = json.load(open(path, encoding="utf-8"))
        except json.JSONDecodeError as ex:
            g.err(f"{name}.json", f"not valid JSON: {ex}")
            continue
        fn(data, refs)
    for k, v in g.stats.items():
        print(f"  {k:6} {v}")
    if g.errors:
        print(f"FAIL ({len(g.errors)} problems)")
        for e in g.errors[:150]:
            print(" -", e)
        if len(g.errors) > 150:
            print(f" ... and {len(g.errors) - 150} more")
        sys.exit(1)
    print("PASS")


if __name__ == "__main__":
    main()

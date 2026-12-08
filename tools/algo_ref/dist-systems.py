"""Independent references for site/algos/dist-systems.js.

Written from docs/algo_specs/dist-systems.md alone. Every algorithm is REF (unique answer).
"""
import math
import re
from collections import deque

_NAME = re.compile(r"[A-Za-z0-9]+")
_M32 = 1 << 32


def hash32(s):
    h = 2166136261
    for ch in s:
        h ^= ord(ch)
        h = (h * 16777619) % _M32
    h ^= h >> 16
    h = (h * 0x85EBCA6B) % _M32
    h ^= h >> 13
    h = (h * 0xC2B2AE35) % _M32
    h ^= h >> 16
    return h


def _names(text):
    toks = text.split()
    if not all(_NAME.fullmatch(t) for t in toks):
        return None
    return toks


# ---------- logical-clock event language ----------

_LOCAL = re.compile(r"([A-D])")
_SEND = re.compile(r"([A-D])>([A-D])")
_RECV = re.compile(r"([A-D])<")


def _events(text):
    out = []
    for t in text.split():
        m = _LOCAL.fullmatch(t)
        if m:
            out.append(("L", m[1], None))
            continue
        m = _SEND.fullmatch(t)
        if m:
            if m[1] == m[2]:
                return None
            out.append(("S", m[1], m[2]))
            continue
        m = _RECV.fullmatch(t)
        if m:
            out.append(("R", m[1], None))
            continue
        return None
    return out


def _procs(ev):
    s = set()
    for _kind, p, q in ev:
        s.add(p)
        if q is not None:
            s.add(q)
    return sorted(s)


def _ancestors(ev):
    """anc[j] = indices of events that happen before event j, from the event graph
    (program order plus send-to-receive edges). Does not use vector clocks."""
    last = {}
    sends = {}
    preds = []
    for j, (kind, p, q) in enumerate(ev):
        ps = [last[p]] if p in last else []
        if kind == "R":
            ps.append(sends[p].popleft())
        if kind == "S":
            sends.setdefault(q, deque()).append(j)
        last[p] = j
        preds.append(ps)
    anc = []
    for j in range(len(ev)):
        s = set()
        for i in preds[j]:
            s |= anc[i]
            s.add(i)
        anc.append(s)
    return anc


# ---------- lamport-clock ----------

def lamport_clock(inp):
    ev = _events(inp["events"])
    if ev is None:
        return None
    procs = _procs(ev)
    clock = {p: 0 for p in procs}
    inbox = {p: deque() for p in procs}
    stamps = []
    for kind, p, q in ev:
        if kind == "L":
            clock[p] += 1
        elif kind == "S":
            clock[p] += 1
            inbox[q].append(clock[p])
        else:
            if not inbox[p]:
                return None
            clock[p] = max(clock[p], inbox[p].popleft()) + 1
        stamps.append(clock[p])
    return {"stamps": stamps, "final": {p: clock[p] for p in procs}}


# ---------- vector-clock ----------

def vector_clock(inp):
    ev = _events(inp["events"])
    if ev is None:
        return None
    procs = _procs(ev)
    n = len(procs)
    ix = {p: i for i, p in enumerate(procs)}
    vec = {p: [0] * n for p in procs}
    inbox = {p: deque() for p in procs}
    stamps = []
    for kind, p, q in ev:
        i = ix[p]
        if kind == "L":
            vec[p][i] += 1
        elif kind == "S":
            vec[p][i] += 1
            inbox[q].append(list(vec[p]))
        else:
            if not inbox[p]:
                return None
            m = inbox[p].popleft()
            vec[p] = [max(a, b) for a, b in zip(vec[p], m)]
            vec[p][i] += 1
        stamps.append(list(vec[p]))
    anc = _ancestors(ev)
    concurrent = []
    for i in range(len(ev)):
        for j in range(i + 1, len(ev)):
            if i not in anc[j] and j not in anc[i]:
                concurrent.append([i, j])
    return {"vectors": stamps,
            "final": {p: list(vec[p]) for p in procs},
            "concurrent": concurrent}


# ---------- raft-election ----------

_SERVER = re.compile(r"S([1-9][0-9]*)")


def raft_election(inp):
    n = inp["servers"]
    if not isinstance(n, int) or not 2 <= n <= 5:
        return None

    def sid(tok):
        m = _SERVER.fullmatch(tok)
        if not m:
            return None
        k = int(m[1])
        return k if k <= n else None

    term = [0] * (n + 1)
    role = ["follower"] * (n + 1)
    vote = [None] * (n + 1)
    elections = []
    majority = n // 2 + 1
    for tok in inp["script"].split():
        if "~" in tok:
            head, _, tail = tok.partition("~")
            c = sid(head)
            if c is None:
                return None
            unreach = set()
            for nm in tail.split(","):
                k = sid(nm)
                if k is None or k == c:
                    return None
                unreach.add(k)
        else:
            c = sid(tok)
            if c is None:
                return None
            unreach = set()
        term[c] += 1
        role[c] = "candidate"
        vote[c] = c
        votes = 1
        for i in range(1, n + 1):
            if i == c or i in unreach:
                continue
            if term[c] > term[i]:
                term[i] = term[c]
                role[i] = "follower"
                vote[i] = None
            if term[c] < term[i]:
                continue
            if vote[i] is None or vote[i] == c:
                vote[i] = c
                votes += 1
        won = votes >= majority
        if won:
            role[c] = "leader"
        elections.append({"candidate": f"S{c}", "term": term[c], "votes": votes, "won": won})
    leader, best = None, -1
    for k in range(1, n + 1):
        if role[k] == "leader" and term[k] > best:
            best, leader = term[k], f"S{k}"
    return {
        "leader": leader,
        "terms": {f"S{k}": term[k] for k in range(1, n + 1)},
        "voted": {f"S{k}": (f"S{vote[k]}" if vote[k] is not None else None) for k in range(1, n + 1)},
        "elections": elections,
    }


# ---------- raft-log-replication ----------

def raft_log_replication(inp):
    leader = []
    logs = {"S2": [], "S3": []}
    match = {"S1": 0, "S2": 0, "S3": 0}
    commit = 0
    for t in inp["ops"].split():
        if t == "+":
            leader.append(len(leader) + 1)
            match["S1"] = len(leader)
        elif t in ("S2", "S3"):
            if len(logs[t]) < len(leader):
                logs[t] = list(leader)
            match[t] = len(leader)
            second = sorted(match.values(), reverse=True)[1]
            if second > commit:
                commit = second
        else:
            return None
    return {"commit": commit, "logs": {"S1": leader, "S2": logs["S2"], "S3": logs["S3"]}}


# ---------- gossip-spread ----------

def gossip_spread(inp):
    nbrs = {}
    for u, v, _w in inp["edges"]:
        nbrs.setdefault(u, set()).add(v)
        nbrs.setdefault(v, set()).add(u)
    start, fanout = inp["start"], inp["fanout"]
    if start not in nbrs:
        return None
    adj = {u: sorted(vs) for u, vs in nbrs.items()}
    reach = {start}
    stack = [start]
    while stack:
        u = stack.pop()
        for v in adj[u]:
            if v not in reach:
                reach.add(v)
                stack.append(v)
    informed = {start: 0}
    ptr = {u: 0 for u in adj}
    rounds = 0
    while not all(u in informed for u in reach):
        rounds += 1
        senders = sorted(u for u, r in informed.items() if r < rounds)
        for u in senders:
            d = len(adj[u])
            k = min(fanout, d)
            for j in range(k):
                v = adj[u][(ptr[u] + j) % d]
                if v not in informed:
                    informed[v] = rounds
            ptr[u] = (ptr[u] + k) % d
    return {
        "rounds": rounds,
        "informed_round": {u: informed[u] for u in sorted(informed)},
        "unreached": sorted(u for u in adj if u not in reach),
    }


# ---------- heartbeat-failure-detector ----------

def heartbeat_failure_detector(inp):
    interval, timeout, ticks = inp["interval"], inp["timeout"], inp["ticks"]
    crash = {}
    for tok in inp["crash"].split():
        m = re.fullmatch(r"([ABC])@([0-9]+)", tok)
        if not m or m[1] in crash:
            return None
        crash[m[1]] = int(m[2])
    last = {x: 0 for x in "ABC"}
    first = {}
    final = {}
    for t in range(ticks + 1):
        for x in "ABC":
            if t % interval == 0 and (x not in crash or t < crash[x]):
                last[x] = t
        final = {}
        for x in "ABC":
            if t - last[x] > timeout:
                final[x] = "suspected"
                first.setdefault(x, t)
            else:
                final[x] = "trusted"
    return {"first_suspect": first, "final": final}


# ---------- time-ordered-id ----------

def time_ordered_id(inp):
    last = {m: -1 for m in range(4)}
    seq = {m: 0 for m in range(4)}
    ids = []
    for tok in inp["requests"].split():
        m = re.fullmatch(r"([0-9]+):([0-9]+)", tok)
        if not m:
            return None
        t, mc = int(m[1]), int(m[2])
        if t > 9999 or mc > 3:
            return None
        if t < last[mc]:
            return None
        if t > last[mc]:
            seq[mc] = 0
            last[mc] = t
            used = t
        elif seq[mc] + 1 <= 3:
            seq[mc] += 1
            used = t
        else:
            used = last[mc] + 1
            seq[mc] = 0
            last[mc] = used
        ids.append(used * 16 + mc * 4 + seq[mc])
    return {"ids": ids}


# ---------- rendezvous-hashing ----------

def _owner_rdv(key, pool):
    best = None
    for n in pool:
        s = hash32(n + "|" + key)
        if best is None or s > best[0] or (s == best[0] and n < best[1]):
            best = (s, n)
    return best[1]


def rendezvous_hashing(inp):
    nodes = _names(inp["nodes"])
    keys = _names(inp["keys"])
    if nodes is None or keys is None or not nodes:
        return None
    if len(set(nodes)) != len(nodes) or len(set(keys)) != len(keys):
        return None
    remove = inp["remove"].split()
    if len(remove) > 1:
        return None
    if remove:
        if remove[0] not in nodes or len(nodes) < 2:
            return None
    owners = {k: _owner_rdv(k, nodes) for k in keys}
    if not remove:
        return {"owners": owners, "after": None, "moved": []}
    rest = [n for n in nodes if n != remove[0]]
    after = {k: _owner_rdv(k, rest) for k in keys}
    moved = [k for k in keys if owners[k] != after[k]]
    return {"owners": owners, "after": after, "moved": moved}


# ---------- consistent-hash-vnodes ----------

def _ring(pool, vnodes):
    pts = []
    for n in pool:
        for i in range(vnodes):
            label = f"{n}#{i}"
            pts.append((hash32(label), n, label))
    pts.sort()
    return pts


def _owner_ring(key, pts):
    pos = hash32(key)
    for p, n, _label in pts:
        if p >= pos:
            return n
    return pts[0][1]


def consistent_hash_vnodes(inp):
    nodes = _names(inp["nodes"])
    keys = _names(inp["keys"])
    vnodes = inp["vnodes"]
    if nodes is None or keys is None or not nodes or not 1 <= vnodes <= 4:
        return None
    if len(set(nodes)) != len(nodes) or len(set(keys)) != len(keys):
        return None
    remove = inp["remove"].split()
    if len(remove) > 1:
        return None
    if remove:
        if remove[0] not in nodes or len(nodes) < 2:
            return None
    ring = _ring(nodes, vnodes)
    owners = {k: _owner_ring(k, ring) for k in keys}
    if not remove:
        return {"owners": owners, "after": None, "moved": []}
    rest = [n for n in nodes if n != remove[0]]
    ring2 = _ring(rest, vnodes)
    after = {k: _owner_ring(k, ring2) for k in keys}
    moved = [k for k in keys if owners[k] != after[k]]
    return {"owners": owners, "after": after, "moved": moved}


# ---------- sliding-window-limiter ----------

def sliding_window_limiter(inp):
    times = inp["times"]
    if any(b < a for a, b in zip(times, times[1:])):
        return None
    limit, window = inp["limit"], inp["window"]
    out = []
    if inp["method"] == "log":
        kept = []
        for t in times:
            ok = sum(1 for x in kept if t - x < window) < limit
            if ok:
                kept.append(t)
            out.append(ok)
    elif inp["method"] == "counter":
        # naive form: count accepted requests in the current and previous window directly
        acc = []
        for t in times:
            w, r = divmod(t, window)
            cur = sum(1 for x in acc if x // window == w)
            prev = sum(1 for x in acc if x // window == w - 1)
            ok = cur * window + prev * (window - r) < limit * window
            if ok:
                acc.append(t)
            out.append(ok)
    else:
        return None
    return out


# ---------- fixed-window-limiter ----------

def fixed_window_limiter(inp):
    times = inp["times"]
    if any(b < a for a, b in zip(times, times[1:])):
        return None
    limit, window = inp["limit"], inp["window"]
    counts = {}
    allowed = []
    for t in times:
        w = t // window
        c = counts.get(w, 0)
        ok = c < limit
        if ok:
            counts[w] = c + 1
        allowed.append(ok)
    acc = [t for t, a in zip(times, allowed) if a]
    burst = 0
    for s in acc:
        burst = max(burst, sum(1 for x in acc if s <= x < s + window))
    return {"allowed": allowed, "max_burst": burst}


# ---------- circuit-breaker ----------

def circuit_breaker(inp):
    threshold, cooldown = inp["threshold"], inp["cooldown"]
    parsed = []
    for tok in inp["calls"].split():
        m = re.fullmatch(r"([0-9]+):(ok|fail)", tok)
        if not m:
            return None
        parsed.append((int(m[1]), m[2]))
    if any(b[0] < a[0] for a, b in zip(parsed, parsed[1:])):
        return None
    state, count, opened = "closed", 0, None
    outcomes = []
    for t, o in parsed:
        if state == "open" and t - opened >= cooldown:
            state = "half-open"
        if state == "open":
            outcomes.append("rejected")
            continue
        outcomes.append(o)
        if o == "ok":
            state, count = "closed", 0
        elif state == "half-open":
            state, opened = "open", t
        else:
            count += 1
            if count >= threshold:
                state, opened = "open", t
    return {"outcomes": outcomes, "final": "open" if state == "open" else "closed"}


# ---------- least-connections-lb ----------

def least_connections_lb(inp):
    S, mode = inp["servers"], inp["mode"]
    if mode not in ("least", "two") or not 2 <= S <= 5:
        return None
    rng = {"s": 1}

    def draw():
        rng["s"] = (rng["s"] * 1103515245 + 12345) % (2 ** 31)
        return rng["s"] // 65536

    loads = [0] * S
    open_q = deque()
    assigned = []
    for e in inp["events"].split():
        if e == "+":
            if mode == "least":
                pick = min(range(S), key=lambda i: (loads[i], i))
            else:
                a = draw() % S
                x = draw() % (S - 1)
                b = x if x < a else x + 1
                if loads[a] < loads[b]:
                    pick = a
                elif loads[b] < loads[a]:
                    pick = b
                else:
                    pick = min(a, b)
            loads[pick] += 1
            open_q.append(pick)
            assigned.append(pick + 1)
        elif e == "-":
            if open_q:
                loads[open_q.popleft()] -= 1
        else:
            return None
    return {"assigned": assigned, "loads": loads}


# ---------- lsm-compaction ----------

def lsm_compaction(inp):
    M, T = inp["memtable"], inp["trigger"]
    mem = {}
    tables = []          # newest first, each a sorted list of (k, v)
    events = []
    reads = []

    def lookup(k):
        if k in mem:
            v = mem[k]
            return None if v == "-" else v
        for tb in tables:
            for kk, v in tb:
                if kk == k:
                    return None if v == "-" else v
        return None

    for tok in inp["ops"].split():
        put = re.fullmatch(r"([A-H])=([0-9])", tok)
        dele = re.fullmatch(r"([A-H])-", tok)
        read = re.fullmatch(r"\?([A-H])", tok)
        if put:
            mem[put[1]] = put[2]
        elif dele:
            mem[dele[1]] = "-"
        elif read:
            reads.append(lookup(read[1]))
            continue
        else:
            return None
        if len(mem) >= M:
            tables.insert(0, sorted(mem.items()))
            mem = {}
            events.append("flush")
            if len(tables) >= T:
                merged = {}
                for tb in tables:
                    for k, v in tb:
                        if k not in merged:
                            merged[k] = v
                kept = sorted((k, v) for k, v in merged.items() if v != "-")
                tables = [kept] if kept else []
                events.append("compact")
    return {
        "memtable": [[k, v] for k, v in sorted(mem.items())],
        "tables": [[[k, v] for k, v in tb] for tb in tables],
        "reads": reads,
        "events": events,
    }


# ---------- write-ahead-log ----------

def write_ahead_log(inp):
    log = []             # ("put", k, v) | ("del", k) | ("torn", k, v)
    mem = {}
    up = True
    discarded = 0
    reads = []
    for tok in inp["ops"].split():
        torn = re.fullmatch(r"([A-E])=([0-9])~", tok)
        put = re.fullmatch(r"([A-E])=([0-9])", tok)
        dele = re.fullmatch(r"([A-E])-", tok)
        read = re.fullmatch(r"\?([A-E])", tok)
        if torn:
            if not up:
                return None
            log.append(("torn", torn[1], torn[2]))
            up = False
        elif put:
            if not up:
                return None
            log.append(("put", put[1], put[2]))
            mem[put[1]] = put[2]
        elif dele:
            if not up:
                return None
            log.append(("del", dele[1]))
            mem.pop(dele[1], None)
        elif read:
            if not up:
                return None
            reads.append(mem.get(read[1]))
        elif tok == "!":
            up = False
            mem = {}
        elif tok == "R":
            discarded += sum(1 for e in log if e[0] == "torn")
            log = [e for e in log if e[0] != "torn"]
            mem = {}
            for e in log:
                if e[0] == "put":
                    mem[e[1]] = e[2]
                else:
                    mem.pop(e[1], None)
            up = True
        else:
            return None
    if not up:
        return None
    return {
        "memory": [[k, v] for k, v in sorted(mem.items())],
        "records": len(log),
        "discarded": discarded,
        "reads": reads,
    }


# ---------- hinted-handoff ----------

def hinted_handoff(inp):
    nodes = _names(inp["nodes"])
    if nodes is None or not nodes or len(nodes) > 8 or len(set(nodes)) != len(nodes):
        return None
    m = len(nodes)
    n, w, mode = inp["n"], inp["w"], inp["mode"]
    if not 1 <= n <= 3 or n > m or not 1 <= w <= 3 or w > n or mode not in ("strict", "sloppy"):
        return None
    down = set(inp["down"].split())
    rec = set(inp["recover"].split())
    if not (down | rec) <= set(nodes):
        return None
    writes = []
    for tok in inp["writes"].split():
        mm = re.fullmatch(r"([A-Za-z0-9]+)=([A-Za-z0-9]+)", tok)
        if not mm:
            return None
        writes.append((mm[1], mm[2]))
    if len({k for k, _ in writes}) != len(writes):
        return None

    ok, acks = {}, {}
    copies = {x: {} for x in nodes}
    hints = {x: {} for x in nodes}
    for k, v in writes:
        p = hash32(k) % m
        owners = [nodes[(p + i) % m] for i in range(n)]
        a = 0
        pending = []
        for o in owners:
            if o not in down:
                copies[o][k] = v
                a += 1
            elif mode == "sloppy":
                pending.append(o)
        if mode == "sloppy":
            for i in range(m):
                c = nodes[(p + n + i) % m]
                if c in owners or c in down:
                    continue
                if not pending:
                    break
                o = pending.pop(0)
                copies[c][k] = v
                hints[c][k] = o
                a += 1
        acks[k] = a
        ok[k] = a >= w

    def up_after(x):
        return x not in down or x in rec

    for holder in nodes:
        if not up_after(holder):
            continue
        for k in sorted(hints[holder]):
            o = hints[holder][k]
            if up_after(o):
                copies[o][k] = copies[holder][k]
                del copies[holder][k]
                del hints[holder][k]
    return {"ok": ok, "acks": acks, "copies": copies, "hints": hints}


# ---------- read-repair ----------

def read_repair(inp):
    names = ["A", "B", "C"]
    ver = {r: 0 for r in names}
    val = {r: "" for r in names}
    up = {r: True for r in names}
    reads = []
    repairs = 0
    for t in inp["ops"].split():
        if re.fullmatch(r"=[A-Za-z0-9]", t):
            upl = [r for r in names if up[r]]
            if not upl:
                return None
            v = max(ver[r] for r in upl) + 1
            for r in upl:
                ver[r] = v
                val[r] = t[1]
        elif re.fullmatch(r"-[ABC]", t):
            up[t[1]] = False
        elif re.fullmatch(r"\+[ABC]", t):
            up[t[1]] = True
        elif t in ("?", "*"):
            upl = [r for r in names if up[r]]
            if not upl:
                return None
            best = upl[0]
            for r in upl[1:]:
                if ver[r] > ver[best]:
                    best = r
            if t == "?":
                reads.append(val[best])
            for r in upl:
                if ver[r] < ver[best]:
                    ver[r] = ver[best]
                    val[r] = val[best]
                    repairs += 1
        else:
            return None
    return {"replicas": {r: [ver[r], val[r]] for r in names}, "reads": reads, "repairs": repairs}


# ---------- saga-compensation ----------

def saga_compensation(inp):
    steps = _names(inp["steps"])
    fail = inp["fail"].split()
    if steps is None or len(set(steps)) != len(steps):
        return None
    if len(fail) > 1 or (fail and fail[0] not in steps):
        return None
    done = []
    failed = False
    for s in steps:
        if fail and s == fail[0]:
            failed = True
            break
        done.append(s)
    if not failed:
        return {"status": "committed", "done": done, "compensated": []}
    return {"status": "compensated", "done": done, "compensated": list(reversed(done))}


# ---------- outbox-pattern ----------

def outbox_pattern(inp):
    records = []
    box = []             # dicts: id, payload, sent
    broker = []
    for t in inp["ops"].split():
        if re.fullmatch(r"\+[a-z]", t):
            records.append(t[1])
            box.append({"id": f"m{len(box) + 1}", "payload": t[1], "sent": False})
        elif re.fullmatch(r"![a-z]", t):
            pass
        elif t == ">":
            for msg in box:
                if not msg["sent"]:
                    broker.append(msg["id"])
                    msg["sent"] = True
        elif t == "/":
            for msg in box:
                if not msg["sent"]:
                    broker.append(msg["id"])
                    break
        else:
            return None
    payload_of = {msg["id"]: msg["payload"] for msg in box}
    seen, applied = set(), []
    for bid in broker:
        if bid not in seen:
            seen.add(bid)
            applied.append(payload_of[bid])
    return {"records": records, "broker": broker, "applied": applied,
            "unsent": [msg["id"] for msg in box if not msg["sent"]]}


# ---------- fencing-token ----------

def fencing_token(inp):
    reqs = []
    for tok in inp["requests"].split():
        m = re.fullmatch(r"([ABC])@([0-9]+)\+([0-9]+)(?:~([0-9]+))?", tok)
        if not m:
            return None
        c, t, d = m[1], int(m[2]), int(m[3])
        o = int(m[4]) if m[4] is not None else 0
        if d < 1:
            return None
        reqs.append((c, t, d, o))
    if any(b[1] < a[1] for a, b in zip(reqs, reqs[1:])):
        return None
    lock_end = 0
    grants, pending = [], []
    for i, (c, t, d, o) in enumerate(reqs, start=1):
        start = max(t, lock_end)
        end = start + d
        lock_end = end
        grants.append([c, i, start, end])
        pending.append((start + o, i, c, i))
    pending.sort(key=lambda x: (x[0], x[1]))
    highest = 0
    writes = []
    for wt, _ri, c, tok in pending:
        if tok < highest:
            verdict = "rejected"
        else:
            verdict = "accepted"
            highest = tok
        writes.append([c, tok, wt, verdict])
    return {"grants": grants, "writes": writes}


# ---------- geohash ----------

_BASE32 = "0123456789bcdefghjkmnpqrstuvwxyz"


def geohash(inp):
    lat, lon = inp["point"]
    prec = inp["precision"]
    if not -90 <= lat <= 90 or not -180 <= lon <= 180:
        return None
    rng_lon = [-180.0, 180.0]
    rng_lat = [-90.0, 90.0]
    bits = []
    for i in range(5 * prec):
        rng, val = (rng_lon, lon) if i % 2 == 0 else (rng_lat, lat)
        mid = (rng[0] + rng[1]) / 2
        if val >= mid:
            bits.append("1")
            rng[0] = mid
        else:
            bits.append("0")
            rng[1] = mid
    bitstr = "".join(bits)
    h = "".join(_BASE32[int(bitstr[i:i + 5], 2)] for i in range(0, len(bitstr), 5))
    return {"hash": h, "bits": bitstr, "lat": list(rng_lat), "lon": list(rng_lon)}


# ---------- quadtree-split ----------

def quadtree_split(inp):
    cap, depth = inp["capacity"], inp["depth"]
    pts = []
    for tok in inp["points"].split():
        m = re.fullmatch(r"([0-9]+),([0-9]+)", tok)
        if not m:
            return None
        x, y = int(m[1]), int(m[2])
        if x > 15 or y > 15:
            return None
        pts.append((x, y))

    def quadrant(px, py, x0, y0, half):
        if px < x0 + half:
            return 0 if py < y0 + half else 2
        return 1 if py < y0 + half else 3

    # Equivalent to incremental insertion: a node splits iff the points routed to it, in
    # insertion order, exceed capacity while it is above the depth limit.
    def build(x0, y0, side, d, plist):
        if len(plist) > cap and d < depth:
            half = side // 2
            groups = [[], [], [], []]
            for p in plist:
                groups[quadrant(p[0], p[1], x0, y0, half)].append(p)
            corners = [(x0, y0), (x0 + half, y0), (x0, y0 + half), (x0 + half, y0 + half)]
            out = []
            for q in range(4):
                if groups[q]:
                    out += build(corners[q][0], corners[q][1], half, d + 1, groups[q])
            return out
        return [(x0, y0, side, d, plist)]

    leaves = build(0, 0, 16, 0, pts)
    return {
        "leaves": [[x0, y0, s, [[px, py] for px, py in pl]] for x0, y0, s, _d, pl in leaves],
        "max_depth": max(d for _x, _y, _s, d, _pl in leaves),
    }


# ---------- g-counter-crdt ----------

def g_counter_crdt(inp):
    parsed = []
    for tok in inp["ops"].split():
        m = re.fullmatch(r"([ABC])\+([0-9]+)", tok)
        if m:
            n = int(m[2])
            if n < 1:
                return None
            parsed.append(("add", m[1], n))
            continue
        m = re.fullmatch(r"([ABC])<([ABC])", tok)
        if m:
            if m[1] == m[2]:
                return None
            parsed.append(("merge", m[1], m[2]))
            continue
        return None
    reps = sorted({r for op in parsed for r in op[1:] if isinstance(r, str)})
    st = {r: {s: 0 for s in reps} for r in reps}
    for op in parsed:
        if op[0] == "add":
            st[op[1]][op[1]] += op[2]
        else:
            x, y = op[1], op[2]
            for r in reps:
                st[x][r] = max(st[x][r], st[y][r])
    return {"states": st, "values": {r: sum(st[r].values()) for r in reps}}


# ---------- hyperloglog-lite ----------

def hyperloglog_lite(inp):
    p = inp["p"]
    m = 1 << p
    w = 32 - p
    regs = [0] * m
    for it in inp["items"].split():
        if not _NAME.fullmatch(it):
            return None
        h = hash32(it)
        idx = h >> w
        rest = h & ((1 << w) - 1)
        rho = w - rest.bit_length() + 1
        if rho > regs[idx]:
            regs[idx] = rho
    alpha = 0.7213 / (1 + 1.079 / m)
    z = sum(2.0 ** (-r) for r in regs)
    e = alpha * m * m / z
    zeros = regs.count(0)
    if e <= 2.5 * m and zeros > 0:
        e = m * math.log(m / zeros)
    return {"registers": regs, "estimate": math.floor(e * 100 + 0.5) / 100}


# ---------- backpressure-queue ----------

def backpressure_queue(inp):
    cap, policy, service = inp["capacity"], inp["policy"], inp["service"]
    if policy not in ("shed", "block"):
        return None
    queue = deque()
    waiting = deque()
    nid = 0
    consumed, dropped, qa = [], [], []
    for a in inp["arrivals"]:
        new = []
        for _ in range(a):
            nid += 1
            new.append(nid)
        if policy == "shed":
            for i in new:
                if len(queue) < cap:
                    queue.append(i)
                else:
                    dropped.append(i)
        else:
            waiting.extend(new)
            while waiting and len(queue) < cap:
                queue.append(waiting.popleft())
        for _ in range(service):
            if queue:
                consumed.append(queue.popleft())
        qa.append(len(queue))
    return {"consumed": consumed, "dropped": dropped, "waiting": len(waiting), "queue_after": qa}


REF = {
    "lamport-clock": lamport_clock,
    "vector-clock": vector_clock,
    "raft-election": raft_election,
    "raft-log-replication": raft_log_replication,
    "gossip-spread": gossip_spread,
    "heartbeat-failure-detector": heartbeat_failure_detector,
    "time-ordered-id": time_ordered_id,
    "rendezvous-hashing": rendezvous_hashing,
    "consistent-hash-vnodes": consistent_hash_vnodes,
    "sliding-window-limiter": sliding_window_limiter,
    "fixed-window-limiter": fixed_window_limiter,
    "circuit-breaker": circuit_breaker,
    "least-connections-lb": least_connections_lb,
    "lsm-compaction": lsm_compaction,
    "write-ahead-log": write_ahead_log,
    "hinted-handoff": hinted_handoff,
    "read-repair": read_repair,
    "saga-compensation": saga_compensation,
    "outbox-pattern": outbox_pattern,
    "fencing-token": fencing_token,
    "geohash": geohash,
    "quadtree-split": quadtree_split,
    "g-counter-crdt": g_counter_crdt,
    "hyperloglog-lite": hyperloglog_lite,
    "backpressure-queue": backpressure_queue,
}

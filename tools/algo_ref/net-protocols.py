"""Independent references for site/algos/net-protocols.js.

Written from docs/algo_specs/net-protocols.md only. Each REF[id] takes the parsed input dict
(keys as named in the spec's Input line) and returns the expected JSON result. Conventions are
implemented as the spec states them. Departures from textbook behaviour are recorded in
docs/audit/algo-check-net-protocols.md.
"""
import heapq

LIMIT = 100000  # tick cap for the ARQ simulations; the loss rules guarantee finish long before this
PUB = "203.0.113.1"


def _split(text):
    return [p.strip() for p in text.split(",") if p.strip()]


def _take(msgs, now):
    """Remove and return the messages arriving at tick `now`, in the order they were sent."""
    due = sorted((m for m in msgs if m[0] == now), key=lambda m: m[1])
    msgs[:] = [m for m in msgs if m[0] != now]
    return due


def _graph(edges):
    """Node names (code point order) and the undirected cost map after the spec's rules.

    Self-loops are ignored (their endpoints still count as nodes). For a repeated pair the
    lower cost is kept. Costs below 1 are an error.
    """
    names = set()
    best = {}
    for u, v, w in edges:
        if w < 1:
            raise ValueError("link cost must be at least 1")
        names.add(u)
        names.add(v)
        if u == v:
            continue
        key = (min(u, v), max(u, v))
        if key not in best or w < best[key]:
            best[key] = w
    adj = {n: {} for n in names}
    for (u, v), w in best.items():
        adj[u][v] = w
        adj[v][u] = w
    return sorted(names), adj


# ---------------------------------------------------------------- routing

def distance_vector(inp):
    nodes, adj = _graph(inp["edges"])
    if not nodes:
        return {"rounds": 0, "tables": {}}
    # T0: own entry (0, x); neighbours (cost, v); everything else (null, null)
    prev = {}
    for x in nodes:
        row = {d: (None, None) for d in nodes}
        row[x] = (0, x)
        for v, c in adj[x].items():
            row[v] = (c, v)
        prev[x] = row
    rounds = 0
    r = 0
    while True:
        r += 1
        cur = {}
        for x in nodes:
            row = {d: (None, None) for d in nodes}
            row[x] = (0, x)
            for d in nodes:
                if d == x:
                    continue
                best = None
                hop = None
                for v in sorted(adj[x]):          # neighbours in node order
                    c = prev[v][d][0]
                    if c is None:
                        continue
                    cand = adj[x][v] + c
                    if best is None or cand < best:  # strictly smaller: first neighbour wins ties
                        best, hop = cand, v
                if best is not None:
                    row[d] = (best, hop)
            cur[x] = row
        if cur == prev:
            break
        rounds = r
        prev = cur
    tables = {x: {d: [c, h] for d, (c, h) in prev[x].items() if d != x} for x in nodes}
    return {"rounds": rounds, "tables": tables}


def link_state(inp):
    nodes, adj = _graph(inp["edges"])
    root = inp["root"]
    if root not in adj:
        return {}
    dist = {root: 0}
    first = {root: None}
    settled = set()
    heap = [(0, root)]
    while heap:
        d, u = heapq.heappop(heap)           # ties on distance pop the smaller name first
        if u in settled or d != dist[u]:
            continue
        settled.add(u)
        for v in sorted(adj[u]):
            if v in settled:
                continue
            nd = d + adj[u][v]
            if v not in dist or nd < dist[v]:  # strictly better only
                dist[v] = nd
                first[v] = v if u == root else first[u]
                heapq.heappush(heap, (nd, v))
    return {v: [dist[v], first[v]] for v in dist if v != root}


def spanning_tree(inp):
    nodes, adj = _graph(inp["edges"])
    if not nodes:
        return {"root": None, "rootPorts": {}, "blocked": []}
    root = nodes[0]
    INF = float("inf")
    # cost from the root by Bellman-Ford (relax both ends of every link until nothing changes)
    cost = {n: INF for n in nodes}
    cost[root] = 0
    links = [(u, v, w) for u in nodes for v, w in adj[u].items() if u < v]
    changed = True
    while changed:
        changed = False
        for u, v, w in links:
            if cost[u] + w < cost[v]:
                cost[v] = cost[u] + w
                changed = True
            if cost[v] + w < cost[u]:
                cost[u] = cost[v] + w
                changed = True
    if any(cost[n] == INF for n in nodes):
        raise ValueError("graph must be connected")
    root_port = {}
    for b in nodes:
        if b == root:
            continue
        for p in sorted(adj[b]):                    # first neighbour in node order
            if cost[p] + adj[b][p] == cost[b]:
                root_port[b] = p
                break
    root_links = {tuple(sorted((b, p))) for b, p in root_port.items()}
    blocked = [[u, v] for u, v, _ in links if (u, v) not in root_links]
    blocked.sort()
    return {"root": root, "rootPorts": root_port, "blocked": blocked}


# ---------------------------------------------------------------- ARQ (tick loops)

def _arq_finish_or_raise(now):
    raise RuntimeError("simulation did not finish by tick %d" % now)


def stop_and_wait(inp):
    N, TO = inp["frames"], inp["timeout"]
    lose_d, lose_a = set(inp["loseData"]), set(inp["loseAck"])
    if N == 0:
        return {"finish": 0, "transmissions": 0, "retransmissions": 0}
    base = 0
    out = False            # frame `base` is in flight and unACKed
    timer = None           # tick at which the timer is due, or None
    expected = 0
    reached, sent = set(), set()
    data, acks = [], []    # (arrival tick, send sequence, value)
    seq = 0
    tx = rtx = 0

    def transmit(n, now):
        nonlocal seq, tx, rtx, timer
        tx += 1
        if n in sent:
            rtx += 1
        first = n not in sent
        sent.add(n)
        timer = now + TO
        if first and n in lose_d:
            return
        seq += 1
        data.append((now + 1, seq, n))

    for now in range(LIMIT):
        # (A) ACKs
        for _, _, k in _take(acks, now):
            if k > base:
                base = k
                out = False
                timer = None
                if base == N:
                    return {"finish": now, "transmissions": tx, "retransmissions": rtx}
        # (B) data frames
        for _, _, n in _take(data, now):
            first = n not in reached
            reached.add(n)
            if n == expected:
                expected += 1
            if first and n in lose_a:
                continue
            seq += 1
            acks.append((now + 1, seq, expected))
        # (C) timeout: resend the same frame
        if timer is not None and timer == now:
            transmit(base, now)
            out = True
        # (D) new frame
        if not out and base < N:
            transmit(base, now)
            out = True
    _arq_finish_or_raise(LIMIT)


def go_back_n(inp):
    N, W, TO = inp["frames"], inp["window"], inp["timeout"]
    lose_d, lose_a = set(inp["loseData"]), set(inp["loseAck"])
    if N == 0:
        return {"finish": 0, "transmissions": 0, "retransmissions": 0}
    base = 0
    nxt = 0
    expected = 0
    timer = None
    reached, sent = set(), set()
    data, acks = [], []
    seq = 0
    tx = rtx = 0
    for now in range(LIMIT):
        # (A) cumulative ACKs
        for _, _, k in _take(acks, now):
            if k > base:
                base = k
                timer = None if base == nxt else now + TO
                if base == N:
                    return {"finish": now, "transmissions": tx, "retransmissions": rtx}
        # (B) data frames: deliver in order, discard the rest, ACK `expected`
        for _, _, n in _take(data, now):
            first = n not in reached
            reached.add(n)
            if n == expected:
                expected += 1
            if first and n in lose_a:
                continue
            seq += 1
            acks.append((now + 1, seq, expected))
        # (C) timeout: go back to base
        if timer is not None and timer == now:
            nxt = base
            timer = now + TO
        # (D) send while the window allows
        while nxt < base + W and nxt < N:
            n = nxt
            if n in sent:
                rtx += 1
            first = n not in sent
            tx += 1
            sent.add(n)
            if timer is None:
                timer = now + TO
            nxt += 1
            if first and n in lose_d:
                continue
            seq += 1
            data.append((now + 1, seq, n))
    _arq_finish_or_raise(LIMIT)


def selective_repeat(inp):
    N, W, TO = inp["frames"], inp["window"], inp["timeout"]
    lose_d, lose_a = set(inp["loseData"]), set(inp["loseAck"])
    if N == 0:
        return {"finish": 0, "transmissions": 0, "retransmissions": 0}
    sbase = 0
    snext = 0
    acked = [False] * N
    timer = [None] * N
    rbase = 0
    got = [False] * N
    reached, sent = set(), set()
    data, acks = [], []
    seq = 0
    tx = rtx = 0

    def transmit(n, now):
        nonlocal seq, tx, rtx
        tx += 1
        if n in sent:
            rtx += 1
        first = n not in sent
        sent.add(n)
        timer[n] = now + TO
        if first and n in lose_d:
            return
        seq += 1
        data.append((now + 1, seq, n))

    for now in range(LIMIT):
        # (A) per-frame ACKs
        for _, _, k in _take(acks, now):
            if sbase <= k < snext and not acked[k]:
                acked[k] = True
                timer[k] = None
                while sbase < N and acked[sbase]:
                    sbase += 1
            if sbase == N:
                return {"finish": now, "transmissions": tx, "retransmissions": rtx}
        # (B) receiver: buffer in-window frames, deliver in order, ACK each one it accepts
        for _, _, n in _take(data, now):
            first = n not in reached
            reached.add(n)
            send_ack = False
            if rbase <= n < rbase + W:
                got[n] = True
                while rbase < N and got[rbase]:
                    rbase += 1
                send_ack = True
            elif rbase - W <= n < rbase:
                send_ack = True
            if send_ack:
                if first and n in lose_a:
                    continue
                seq += 1
                acks.append((now + 1, seq, n))
        # (C) per-frame timeouts, ascending frame number
        for n in range(sbase, snext):
            if not acked[n] and timer[n] == now:
                transmit(n, now)
        # (D) new frames
        while snext < sbase + W and snext < N:
            transmit(snext, now)
            snext += 1
    _arq_finish_or_raise(LIMIT)


# ---------------------------------------------------------------- TCP

def tcp_congestion(inp):
    rounds, ssth = inp["rounds"], inp["ssthresh"]
    timeouts, dups = set(), set()
    for item in _split(inp["events"]):
        parts = item.split()
        if len(parts) != 2:
            raise ValueError("bad event " + item)
        r = int(parts[0])
        if parts[1] == "timeout":
            timeouts.add(r)
        elif parts[1] == "dup":
            dups.add(r)
        else:
            raise ValueError("bad event " + item)
    cwnd = 1
    recovering = False
    windows, thresholds = [], []
    for r in range(1, rounds + 1):
        windows.append(cwnd)
        thresholds.append(ssth)
        if r in timeouts:                                    # timeout beats dup
            ssth = max(cwnd // 2, 2)
            cwnd = 1
            recovering = False
        elif r in dups and not recovering:
            ssth = max(cwnd // 2, 2)
            cwnd = ssth + 3
            recovering = True
        elif recovering:                                     # end of recovery (any other round)
            cwnd = ssth
            recovering = False
        elif cwnd < ssth:
            cwnd = min(2 * cwnd, ssth)                       # slow start, capped at ssthresh
        else:
            cwnd += 1                                        # congestion avoidance
    return {"windows": windows, "ssthresh": thresholds}


_CLIENT = {
    ("CLOSED", "active_open"): "SYN_SENT",
    ("SYN_SENT", "recv_SYN_ACK"): "ESTABLISHED",
    ("ESTABLISHED", "app_close"): "FIN_WAIT_1",
    ("ESTABLISHED", "recv_FIN"): "CLOSE_WAIT",
    ("FIN_WAIT_1", "recv_ACK"): "FIN_WAIT_2",
    ("FIN_WAIT_1", "recv_FIN"): "CLOSING",
    ("FIN_WAIT_2", "recv_FIN"): "TIME_WAIT",
    ("CLOSING", "recv_ACK"): "TIME_WAIT",
    ("CLOSE_WAIT", "app_close"): "LAST_ACK",
    ("LAST_ACK", "recv_ACK"): "CLOSED",
    ("TIME_WAIT", "timeout"): "CLOSED",
}
_SERVER = {
    ("LISTEN", "recv_SYN"): "SYN_RCVD",
    ("SYN_RCVD", "recv_ACK"): "ESTABLISHED",
    ("ESTABLISHED", "app_close"): "FIN_WAIT_1",
    ("ESTABLISHED", "recv_FIN"): "CLOSE_WAIT",
    ("FIN_WAIT_1", "recv_ACK"): "FIN_WAIT_2",
    ("FIN_WAIT_1", "recv_FIN"): "CLOSING",
    ("FIN_WAIT_2", "recv_FIN"): "TIME_WAIT",
    ("CLOSING", "recv_ACK"): "TIME_WAIT",
    ("CLOSE_WAIT", "app_close"): "LAST_ACK",
    ("LAST_ACK", "recv_ACK"): "CLOSED",
    ("TIME_WAIT", "timeout"): "CLOSED",
}
_OPEN = [("C", "active_open"), ("S", "recv_SYN"), ("C", "recv_SYN_ACK"), ("S", "recv_ACK")]
_SCENARIOS = {
    "normal": _OPEN + [("C", "app_close"), ("S", "recv_FIN"), ("C", "recv_ACK"),
                       ("S", "app_close"), ("C", "recv_FIN"), ("S", "recv_ACK"), ("C", "timeout")],
    "simultaneous": _OPEN + [("C", "app_close"), ("S", "app_close"), ("C", "recv_FIN"),
                             ("S", "recv_FIN"), ("C", "recv_ACK"), ("S", "recv_ACK"),
                             ("C", "timeout"), ("S", "timeout")],
    "server-first": _OPEN + [("S", "app_close"), ("C", "recv_FIN"), ("S", "recv_ACK"),
                             ("C", "app_close"), ("S", "recv_FIN"), ("C", "recv_ACK"),
                             ("S", "timeout")],
}


def tcp_handshake(inp):
    steps = _SCENARIOS[inp["scenario"]]
    c, s = "CLOSED", "LISTEN"
    trace = [[c, s]]
    for side, ev in steps:
        if side == "C":
            c = _CLIENT[(c, ev)]
        else:
            s = _SERVER[(s, ev)]
        trace.append([c, s])
    return {"trace": trace}


# ---------------------------------------------------------------- CSMA/CD

def _xorshift(s):
    s = (s ^ (s << 13)) % 2 ** 32
    s = s ^ (s >> 17)
    s = (s ^ (s << 5)) % 2 ** 32
    return s


def csma_cd_backoff(inp):
    n_st, L, state = inp["stations"], inp["frame"], inp["seed"]
    nxt = [0] * n_st
    attempts = [0] * n_st
    done = [False] * n_st
    busy = 0
    order, failed = [], []
    collisions = 0
    while not all(done):
        waiting = [i for i in range(n_st) if not done[i]]
        ready = {i: max(nxt[i], busy) for i in waiting}
        t = min(ready.values())
        cont = [i for i in waiting if ready[i] == t]    # ascending station number
        if len(cont) == 1:
            i = cont[0]
            order.append(i + 1)
            done[i] = True
            busy = t + L
        else:
            collisions += 1
            busy = t + 1
            for i in cont:
                attempts[i] += 1
                if attempts[i] == 16:
                    done[i] = True
                    failed.append(i + 1)
                else:
                    state = _xorshift(state)
                    # K = floor(u * 2^min(attempts,10)) with u = state / 2^32, in exact integers
                    k = (state * 2 ** min(attempts[i], 10)) // 2 ** 32
                    nxt[i] = t + 1 + k
    return {"order": order, "collisions": collisions, "failed": sorted(failed), "end": busy}


# ---------------------------------------------------------------- switching and addressing

def mac_learning(inp):
    port_of = {}
    for item in _split(inp["hosts"]):
        name, _, port = item.rpartition(":")
        if not name or not port.isdigit() or int(port) < 1:
            raise ValueError("bad host entry " + item)
        port_of[name.strip()] = int(port)
    flood = sorted(set(port_of.values()))
    table = {}
    out = []
    for item in _split(inp["traffic"]):
        s, sep, d = item.partition(">")
        if not sep:
            raise ValueError("bad frame " + item)
        s, d = s.strip(), d.strip()
        if s not in port_of or d not in port_of:
            raise ValueError("unknown host in frame " + item)
        p = port_of[s]
        table[s] = p                                       # learn the source
        if d in table:
            q = table[d]
            out.append([] if q == p else [q])
        else:
            out.append([x for x in flood if x != p])
    return {"out": out, "table": dict(sorted(table.items()))}


def _arrivals(text):
    arr = []
    for item in _split(text):
        t, sep, size = item.partition(":")
        if not sep:
            raise ValueError("bad arrival " + item)
        arr.append((int(t), int(size)))
    return arr


def arp(inp):
    lookups = []
    for item in _split(inp["lookups"]):
        parts = item.split()
        if len(parts) != 2:
            raise ValueError("bad lookup " + item)
        lookups.append((int(parts[0]), parts[1]))
    silent = set(_split(inp["silent"]))
    ttl = inp["ttl"]
    cache = {}
    outcomes = []
    broadcasts = 0
    last = None
    for t, h in lookups:
        if last is not None and t < last:
            raise ValueError("times must not go backwards")
        last = t
        if h in cache and t < cache[h]:
            outcomes.append("hit")
            continue
        cache.pop(h, None)
        broadcasts += 1
        if h in silent:
            outcomes.append("no-reply")
        else:
            cache[h] = t + ttl
            outcomes.append("request")
    return {"outcomes": outcomes, "broadcasts": broadcasts}


def _endpoint(s):
    ip, _, port = s.rpartition(":")
    if not ip or not port.isdigit():
        raise ValueError("malformed endpoint " + s)
    return ip, int(port)


def nat_pat(inp):
    out = []
    mapping = {}        # private endpoint -> public port
    back = {}           # public port -> private endpoint
    next_port = 40000
    for item in _split(inp["packets"]):
        parts = item.split()
        if len(parts) != 3 or parts[0] not in ("out", "in"):
            raise ValueError("malformed packet " + item)
        kind, a, b = parts
        if kind == "out":
            _endpoint(a)
            _endpoint(b)
            if a not in mapping:
                mapping[a] = next_port
                back[next_port] = a
                next_port += 1
            out.append("%s:%d -> %s" % (PUB, mapping[a], b))
        else:
            _endpoint(a)
            ip, port = _endpoint(b)
            if ip == PUB and port in back:
                out.append("%s -> %s" % (a, back[port]))
            else:
                out.append("drop")
    return {"out": out, "mappings": mapping}


_ROOT_DELEG = {"com": "tld-com", "org": "tld-org"}
_SERVERS = {
    "root": {"deleg": _ROOT_DELEG, "zone": None, "records": {}},
    "tld-com": {"deleg": {"example.com": "ns1.example.com"}, "zone": None, "records": {}},
    "tld-org": {"deleg": {"example.org": "ns1.example.org"}, "zone": None, "records": {}},
    "ns1.example.com": {"deleg": {}, "zone": "example.com",
                        "records": {"www.example.com": "192.0.2.10", "mail.example.com": "192.0.2.25"}},
    "ns1.example.org": {"deleg": {}, "zone": "example.org",
                        "records": {"www.example.org": "192.0.2.80"}},
}


def dns_resolution(inp):
    name = inp["name"].strip().lower()
    if name.endswith("."):
        name = name[:-1]
    if name == "":
        raise ValueError("empty name")
    server = "root"
    asked = []
    while True:
        asked.append(server)
        info = _SERVERS[server]
        if info["zone"] is not None:
            if name in info["records"]:
                return {"status": "NOERROR", "address": info["records"][name], "asked": asked}
            return {"status": "NXDOMAIN", "address": None, "asked": asked}
        keys = [k for k in info["deleg"] if name == k or name.endswith("." + k)]
        if not keys:
            return {"status": "NXDOMAIN", "address": None, "asked": asked}
        server = info["deleg"][max(keys, key=len)]


# ---------------------------------------------------------------- rate control

def token_bucket(inp):
    burst, rate = inp["burst"], inp["rate"]
    tokens = burst
    last = 0
    prev = None
    accepted, dropped = [], []
    for i, (t, size) in enumerate(_arrivals(inp["arrivals"])):
        if prev is not None and t < prev:
            raise ValueError("times must not go backwards")
        prev = t
        tokens = min(burst, tokens + rate * (t - last))
        last = t
        if size <= tokens:
            tokens -= size
            accepted.append(i)
        else:
            dropped.append(i)
    return {"accepted": accepted, "dropped": dropped, "tokens": tokens}


def leaky_bucket(inp):
    cap = inp["capacity"]
    busy = 0
    prev = None
    sent, dropped = [], []
    for i, (t, size) in enumerate(_arrivals(inp["arrivals"])):
        if prev is not None and t < prev:
            raise ValueError("times must not go backwards")
        prev = t
        backlog = max(0, busy - t)
        if backlog + size > cap:
            dropped.append(i)
            continue
        start = max(t, busy)
        finish = start + size
        busy = finish
        sent.append([i, start, finish])
    return {"sent": sent, "dropped": dropped}


REF = {
    "distance-vector": distance_vector,
    "link-state": link_state,
    "stop-and-wait": stop_and_wait,
    "go-back-n": go_back_n,
    "selective-repeat": selective_repeat,
    "tcp-congestion": tcp_congestion,
    "tcp-handshake": tcp_handshake,
    "csma-cd-backoff": csma_cd_backoff,
    "spanning-tree": spanning_tree,
    "mac-learning": mac_learning,
    "arp": arp,
    "nat-pat": nat_pat,
    "dns-resolution": dns_resolution,
    "token-bucket": token_bucket,
    "leaky-bucket": leaky_bucket,
}

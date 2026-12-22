"""Independent references for the hashing group, written from docs/algo_specs/hashing.md.

Conventions follow the spec: 0-based indices, first-occurrence wins for duplicate keys,
chains kept oldest first, null for empty slots and missing answers.
"""
from bisect import bisect_left
from collections import Counter

TOMB = "T"


def _unique_in_order(keys):
    # Keep the first occurrence of each key, in input order.
    return list(dict.fromkeys(keys))


def hash_chaining(inp):
    m = inp["m"]
    uniq = _unique_in_order(inp["keys"])
    # Method: filter the de-duplicated insertion order once per bucket,
    # instead of appending key by key.
    buckets = [[x for x in uniq if x % m == s] for s in range(m)]
    stored = set(uniq)
    found = [k in stored for k in inp["look"]]
    return {"buckets": buckets, "found": found}


def _lp_insert(slots, k, rejected):
    m = len(slots)
    h = k % m
    first_tomb = None
    for i in range(m):
        s = (h + i) % m
        v = slots[s]
        if v is None:
            # Empty slot ends the search; reuse an earlier tombstone if one was seen.
            slots[first_tomb if first_tomb is not None else s] = k
            return
        if v == TOMB:
            if first_tomb is None:
                first_tomb = s
        elif v == k:
            return  # already stored, skip
    # No empty slot and k not found: fall back to the first tombstone.
    if first_tomb is not None:
        slots[first_tomb] = k
    else:
        rejected.append(k)


def _lp_delete(slots, k):
    m = len(slots)
    h = k % m
    for i in range(m):
        s = (h + i) % m
        if slots[s] is None:
            return  # not in the table
        if slots[s] == k:
            slots[s] = TOMB
            return


def linear_probing(inp):
    m = inp["m"]
    slots = [None] * m
    rejected = []
    for k in inp["keys"]:
        _lp_insert(slots, k, rejected)
    for k in inp["remove"]:
        _lp_delete(slots, k)
    for k in inp["later"]:
        _lp_insert(slots, k, rejected)
    return {"slots": slots, "rejected": rejected}


def _open_insert_by_sequence(slots, k, probe_slots, rejected):
    # probe_slots: the exact probe sequence (length m) for key k.
    for s in probe_slots:
        if slots[s] == k:
            return
        if slots[s] is None:
            slots[s] = k
            return
    rejected.append(k)


def quadratic_probing(inp):
    m = inp["m"]
    slots = [None] * m
    rejected = []
    for k in inp["keys"]:
        h = k % m
        seq = [(h + i * i) % m for i in range(m)]
        _open_insert_by_sequence(slots, k, seq, rejected)
    return {"slots": slots, "rejected": rejected}


def double_hashing(inp):
    m = inp["m"]
    slots = [None] * m
    rejected = []
    for k in inp["keys"]:
        h1 = k % m
        h2 = 1 + (k % (m - 1))
        seq = [(h1 + i * h2) % m for i in range(m)]
        _open_insert_by_sequence(slots, k, seq, rejected)
    return {"slots": slots, "rejected": rejected}


def rehashing(inp):
    size = inp["m"]
    chains = [[] for _ in range(size)]
    stored = set()
    n = 0
    rehashes = 0
    for k in inp["keys"]:
        if k in stored:
            continue
        stored.add(k)
        chains[k % size].append(k)
        n += 1
        if n * 4 > 3 * size:
            # Double once: walk old chains by slot index, front to back.
            old = chains
            size *= 2
            chains = [[] for _ in range(size)]
            for chain in old:
                for x in chain:
                    chains[x % size].append(x)
            rehashes += 1
    return {"size": size, "rehashes": rehashes, "buckets": chains}


def cuckoo(inp):
    m = inp["m"]
    limit = 2 * m
    tables = [[None] * m, [None] * m]
    failed = []

    def home(t, k):
        return k % m if t == 0 else (k // m) % m

    for k in inp["keys"]:
        if tables[0][home(0, k)] == k or tables[1][home(1, k)] == k:
            continue
        # Method: work on a copy of both tables, and commit only on success.
        # This replaces the spec's undo log with the same observable result.
        work = [list(tables[0]), list(tables[1])]
        x, t, evictions = k, 0, 0
        placed = False
        while True:
            s = home(t, x)
            if work[t][s] is None:
                work[t][s] = x
                placed = True
                break
            y = work[t][s]
            work[t][s] = x
            evictions += 1
            if evictions >= limit:
                break
            x, t = y, 1 - t
        if placed:
            tables = work
        else:
            failed.append(k)
    return {"t1": tables[0], "t2": tables[1], "failed": failed}


def bloom(inp):
    m, k = inp["m"], inp["k"]

    def positions(x):
        h1 = x % m
        h2 = 1 + (x % (m - 1))
        return [(h1 + i * h2) % m for i in range(k)]

    on = set()
    for x in inp["insert"]:
        on.update(positions(x))
    bits = [1 if p in on else 0 for p in range(m)]
    maybe = [all(p in on for p in positions(x)) for x in inp["check"]]
    return {"bits": bits, "maybe": maybe}


def consistent(inp):
    R = inp["ring"]
    servers = list(dict.fromkeys(inp["servers"]))
    removed = set(inp["remove"])

    def build_ring(ids):
        # Sorted (position, id) pairs; bisect on them finds the first position >= p.
        return sorted((s % R, s) for s in ids)

    def owner(x, ring):
        if not ring:
            return None
        i = bisect_left(ring, (x % R,))
        if i == len(ring):
            i = 0  # wrap around
        return ring[i][1]

    before_ring = build_ring(servers)
    after_ring = build_ring([s for s in servers if s not in removed])
    owners = []
    moved = 0
    for x in inp["keys"]:
        ob = owner(x, before_ring)
        oa = owner(x, after_ring)
        owners.append(oa)
        if ob != oa:
            moved += 1
    return {"owners": owners, "moved": moved}


def count_min(inp):
    w, d = inp["width"], inp["depth"]

    def col(i, x):
        return ((2 * i + 1) * x + 3 * i) % w

    # Method: count per row with Counter, then read the counters out by column.
    table = []
    for i in range(d):
        c = Counter(col(i, x) for x in inp["add"])
        table.append([c[j] for j in range(w)])
    estimates = []
    for x in inp["query"]:
        estimates.append(min(table[i][col(i, x)] for i in range(d)))
    return {"table": table, "estimates": estimates}


REF = {
    "hash-chaining": hash_chaining,
    "linear-probing": linear_probing,
    "quadratic-probing": quadratic_probing,
    "double-hashing": double_hashing,
    "rehashing": rehashing,
    "cuckoo-hashing": cuckoo,
    "bloom-filter": bloom,
    "consistent-hashing": consistent,
    "count-min-sketch": count_min,
}

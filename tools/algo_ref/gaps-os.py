"""Independent references for the gaps-os group (operating-system algorithms).

Written from docs/algo_specs/gaps-os.md and docs/algo_catalogue.json only.
Each REF[id] takes the parsed input dict (keys as named in the spec) and
returns the expected result. Where a spec rule is an invariant (mutual
exclusion, XOR rebuild, cycle existence) the reference asserts it as well.
"""
import math
import re
from collections import defaultdict
from fractions import Fraction
from functools import reduce
from itertools import groupby
from operator import xor


def _round_half_up(x):
    """floor(x + 1/2) computed on an exact Fraction."""
    return math.floor(Fraction(x) + Fraction(1, 2))


def _words(text, sep=r"[ ,]+"):
    return [w for w in re.split(sep, text.strip()) if w]


def _int(tok):
    if not re.fullmatch(r"-?\d+", tok):
        raise ValueError(f"not a whole number: {tok!r}")
    return int(tok)


# ---------------------------------------------------------------------------
# eat-page-fault
# ---------------------------------------------------------------------------
def eat_page_fault(inp):
    mem, fault, per = inp["memNs"], inp["faultNs"], inp["per1000"]
    rate = Fraction(per, 1000)                 # faults per access
    eat = (1 - rate) * mem + rate * fault      # exact, in ns
    return {"eatNs": _round_half_up(eat)}


# ---------------------------------------------------------------------------
# test-and-set-lock: explicit turn order, lock is a single shared cell
# ---------------------------------------------------------------------------
def test_and_set_lock(inp):
    turns = [c for c in inp["schedule"] if c in "AB"]
    lock = 0
    where = {"A": "try", "B": "try"}
    enter_order = []
    spins = 0
    max_in_cs = 0
    for who in turns:
        step = where[who]
        if step == "try":
            old = lock           # test-and-set is one indivisible step
            lock = 1
            if old == 0:
                enter_order.append(who)
                where[who] = "work"
            else:
                spins += 1
        elif step == "work":
            where[who] = "release"
        elif step == "release":
            lock = 0
            where[who] = "done"
        inside = sum(1 for s in where.values() if s in ("work", "release"))
        assert inside <= 1, "mutual exclusion violated in test-and-set"
        max_in_cs = max(max_in_cs, inside)
    return {"enterOrder": enter_order, "spins": spins,
            "maxInCS": max_in_cs, "lock": lock}


# ---------------------------------------------------------------------------
# disk-access-time
# ---------------------------------------------------------------------------
def disk_access_time(inp):
    seek_ms = inp["seekMs"]
    rpm = int(inp["rpm"])
    kb = inp["kb"]
    track_kb = inp["trackKb"]
    rotation = _round_half_up(Fraction(60_000_000, rpm))   # us per revolution
    seek = seek_ms * 1000
    latency = math.ceil(Fraction(rotation, 2))             # half a turn, up
    transfer = _round_half_up(Fraction(kb * rotation, track_kb))
    total = seek + latency + transfer
    return {"rotationUs": rotation, "seekUs": seek, "latencyUs": latency,
            "transferUs": transfer, "totalUs": total}


# ---------------------------------------------------------------------------
# process-states: standard 5-state model as a (state, event) -> state table
# ---------------------------------------------------------------------------
_FIVE_STATE = {
    ("new", "admit"): "ready",
    ("ready", "dispatch"): "running",
    ("running", "timeout"): "ready",
    ("running", "io_req"): "waiting",
    ("waiting", "io_done"): "ready",
    ("running", "exit"): "terminated",
}


def process_states(inp):
    words = _words(inp["events"], sep=r"[\s,]+")
    state = "new"
    states = ["new"]
    illegal = 0
    for w in words:
        nxt = _FIVE_STATE.get((state, w))   # exact, case-sensitive match
        if nxt is None:
            illegal += 1
        else:
            state = nxt
            states.append(nxt)
    return {"states": states, "final": state, "illegal": illegal}


# ---------------------------------------------------------------------------
# stride-scheduling: explicit tick loop, linear scan for the smallest pass
# ---------------------------------------------------------------------------
def stride_scheduling(inp):
    tickets = inp["tickets"]
    units = inp["units"]
    n = len(tickets)
    stride = [10000 // t for t in tickets]     # floor(10000 / tickets)
    pass_value = [0] * n
    counts = [0] * n
    picks = []
    for _ in range(units):
        best = min(range(n), key=lambda i: (pass_value[i], i))  # tie: lower index
        picks.append(f"P{best + 1}")
        counts[best] += 1
        pass_value[best] += stride[best]
    return {"picks": picks, "counts": counts}


# ---------------------------------------------------------------------------
# cfs-vruntime: explicit slice loop, smallest vruntime runs
# ---------------------------------------------------------------------------
# Nice-to-weight entries used by the spec, as in the Linux sched_prio_to_weight table.
_NICE_WEIGHT = {-5: 3121, -1: 1277, 0: 1024, 1: 820, 5: 335, 10: 110}


def cfs_vruntime(inp):
    nice = inp["nice"]
    slices = inp["slices"]
    for n in nice:
        if n not in _NICE_WEIGHT:
            raise ValueError(f"nice value {n} is not in the spec's subset")
    step = [(10 * 1024) // _NICE_WEIGHT[n] for n in nice]
    vr = [0] * len(nice)
    picks = []
    for _ in range(slices):
        best = min(range(len(nice)), key=lambda i: (vr[i], i))  # tie: earlier task
        picks.append(f"P{best + 1}")
        vr[best] += step[best]
    return {"picks": picks, "vruntime": vr}


# ---------------------------------------------------------------------------
# enhanced-clock: two-pass victim search, as the spec defines it
# ---------------------------------------------------------------------------
def _parse_refs(text):
    out = []
    for tok in _words(text):
        m = re.fullmatch(r"(\d+)(w?)", tok)
        if not m:
            raise ValueError(f"bad reference token {tok!r}")
        out.append((int(m.group(1)), m.group(2) == "w"))
    return out


def _enhanced_victim(R, M, hand):
    """Pass A finds (R0,M0) without changing bits. Pass B finds the first (R0,M1)
    from the hand, clearing R=1 bits it passes. Repeat until a victim is found."""
    k = len(R)
    order = [(hand + d) % k for d in range(k)]
    for _ in range(4):                          # spec proves two rounds suffice
        for i in order:                         # pass A
            if R[i] == 0 and M[i] == 0:
                return i
        for i in order:                         # pass B
            if R[i] == 0 and M[i] == 1:
                return i
            if R[i] == 1:
                R[i] = 0
    raise RuntimeError("enhanced clock found no victim")


def enhanced_clock(inp):
    refs = _parse_refs(inp["refs"])
    k = inp["slots"]
    page = [None] * k
    R = [0] * k
    M = [0] * k
    hand = 0
    faults = 0
    evicted = []
    writebacks = 0
    for p, write in refs:
        if p in page:                           # hit
            i = page.index(p)
            R[i] = 1
            if write:
                M[i] = 1
            continue
        faults += 1
        if None in page:                        # lowest empty slot, hand stays
            i = page.index(None)
            page[i], R[i], M[i] = p, 1, int(write)
            continue
        victim = _enhanced_victim(R, M, hand)
        evicted.append(page[victim])
        if M[victim]:
            writebacks += 1
        page[victim], R[victim], M[victim] = p, 1, int(write)
        hand = (victim + 1) % k
    return {"faults": faults, "evicted": evicted, "writebacks": writebacks}


# ---------------------------------------------------------------------------
# inverted-page-table: chains as per-hash lists, searched newest first
# ---------------------------------------------------------------------------
def _pair(tok):
    m = re.fullmatch(r"(\d+):(\d+)", tok)
    if not m:
        raise ValueError(f"bad pid:page token {tok!r}")
    return (int(m.group(1)), int(m.group(2)))


def inverted_page_table(inp):
    tokens = _words(inp["entries"])
    n = len(tokens)
    frames = [None if t == "-" else _pair(t) for t in tokens]
    chains = defaultdict(list)                  # hash -> occupied frames, ascending
    if n:
        for idx, f in enumerate(frames):
            if f is not None:
                chains[(f[0] + f[1]) % n].append(idx)
    found, probes = [], []
    for tok in _words(inp["lookups"]):
        key = _pair(tok)
        chain = list(reversed(chains[(key[0] + key[1]) % n])) if n else []
        count, answer = 0, -1
        for j in chain:
            count += 1
            if frames[j] == key:
                answer = j
                break
        found.append(answer)
        probes.append(count)
    return {"found": found, "probes": probes}


# ---------------------------------------------------------------------------
# raid-parity: XOR parity, rebuild check, small-write identity
# ---------------------------------------------------------------------------
def raid_parity(inp):
    data = list(inp["data"])
    level = str(inp["level"])
    stripe = inp["stripe"]
    disk = inp["disk"]
    new_value = inp["newValue"]
    if not 0 <= disk < len(data):
        raise ValueError("disk index outside data")
    n = len(data) + 1
    parity_disk = n - 1 if level == "4" else n - 1 - (stripe % n)
    parity = reduce(xor, data, 0)
    # Any single lost data block: XOR of parity and the survivors gives it back.
    for lost in range(len(data)):
        survivors = [d for k, d in enumerate(data) if k != lost]
        assert reduce(xor, survivors, parity) == data[lost], "rebuild failed"
    # Small write (read-modify-write) identity, checked against a full recompute.
    new_parity = parity ^ data[disk] ^ new_value
    rewritten = data[:disk] + [new_value] + data[disk + 1:]
    assert new_parity == reduce(xor, rewritten, 0), "small-write parity wrong"
    return {"parityDisk": parity_disk, "parity": parity, "newParity": new_parity,
            "smallWriteIO": 4, "fullStripeIO": n}


# ---------------------------------------------------------------------------
# free-space-bitmap: free runs from groupby, first run long enough
# ---------------------------------------------------------------------------
def free_space_bitmap(inp):
    bitmap = inp["bitmap"]
    need = inp["need"]
    runs = []
    for value, group in groupby(enumerate(bitmap), key=lambda t: t[1]):
        block_list = list(group)
        if value == 0:
            runs.append([block_list[0][0], len(block_list)])
    # The scan stops at the first block where the free run reaches `need`,
    # which is inside the first run of length >= need.
    hit = next((r for r in runs if r[1] >= need), None)
    if hit is None:
        start, examined = -1, len(bitmap)
    else:
        start = hit[0]
        examined = start + need                 # blocks read up to the stop block
    return {"start": start, "examined": examined, "runs": runs}


# ---------------------------------------------------------------------------
# fat-chain
# ---------------------------------------------------------------------------
def fat_chain(inp):
    fat = inp["fat"]
    cur = inp["start"]
    blocks = []
    seen = set()
    while True:
        if cur < 0 or cur >= len(fat):
            status = "bad"
            break
        if fat[cur] == 0:
            status = "free"
            break
        if cur in seen:
            status = "loop"
            break
        seen.add(cur)
        blocks.append(cur)
        if fat[cur] == -1:
            status = "eof"
            break
        cur = fat[cur]
    return {"blocks": blocks, "status": status}


# ---------------------------------------------------------------------------
# rag-cycle: DFS path as the spec defines it; existence cross-checked by
# transitive closure (a node lies on a cycle iff it reaches itself)
# ---------------------------------------------------------------------------
def _rag_edges(raw):
    if isinstance(raw, str):
        pairs = []
        for item in _words(raw):
            name = item.split()[0]
            a, b = name.split("-", 1)
            pairs.append((a, b))
        return pairs
    return [(e[0], e[1]) for e in raw]


def rag_cycle(inp):
    edges = _rag_edges(inp["edges"])
    if not edges:
        return {"deadlock": False, "cycle": None}
    nodes = sorted({x for e in edges for x in e})
    out = {n: sorted({b for a, b in edges if a == n}) for n in nodes}

    # Existence by transitive closure over paths of length >= 1.
    reach = {(a, b) for a, b in edges}
    changed = True
    while changed:
        changed = False
        for (a, b) in list(reach):
            for c in out.get(b, []):
                if (a, c) not in reach:
                    reach.add((a, c))
                    changed = True
    exists = any((n, n) in reach for n in nodes)

    colour = {n: "white" for n in nodes}
    path = []
    cycle = []

    def visit(u):
        colour[u] = "grey"
        path.append(u)
        for v in out[u]:
            if colour[v] == "grey":
                cycle.extend(path[path.index(v):])
                return True
            if colour[v] == "white" and visit(v):
                return True
        colour[u] = "black"
        path.pop()
        return False

    found = False
    for n in nodes:
        if colour[n] == "white" and visit(n):
            found = True
            break
    assert found == exists, "DFS and closure disagree on a cycle"
    if found:
        for i, node in enumerate(cycle):
            nxt = cycle[(i + 1) % len(cycle)]
            assert (node, nxt) in set(edges), "reported cycle is not a cycle"
        return {"deadlock": True, "cycle": list(cycle)}
    return {"deadlock": False, "cycle": None}


# ---------------------------------------------------------------------------
# condvar-buffer: Mesa-style bounded buffer on an explicit turn order
# ---------------------------------------------------------------------------
def condvar_buffer(inp):
    cap = inp["capacity"]
    items = inp["items"]
    turns = [c for c in inp["schedule"] if c in "PC"]
    count = 0
    owner = None
    produced = 0
    consumed = 0
    state = {"P": "lock", "C": "lock"}
    events = []
    for t in turns:
        s = state[t]
        other = "C" if t == "P" else "P"
        if s == "done":
            events.append(f"{t} finished")
        elif s == "sleep":
            events.append(f"{t} asleep")
        elif s == "lock":
            if owner is None:
                owner = t
                state[t] = "check"
                events.append(f"{t} locks")
            else:
                events.append(f"{t} finds lock held")
        elif s == "check":
            if t == "P":
                if count == cap:
                    owner = None
                    state[t] = "sleep"
                    events.append("P waits (full)")
                else:
                    state[t] = "put"
                    events.append("P sees room")
            else:
                if count == 0:
                    owner = None
                    state[t] = "sleep"
                    events.append("C waits (empty)")
                else:
                    state[t] = "take"
                    events.append("C sees item")
        elif s == "put":
            count += 1
            produced += 1
            state[t] = "unlock"
            if state[other] == "sleep":
                state[other] = "lock"
                events.append(f"P puts {produced} and wakes C")
            else:
                events.append(f"P puts {produced}")
        elif s == "take":
            count -= 1
            consumed += 1
            state[t] = "unlock"
            if state[other] == "sleep":
                state[other] = "lock"
                events.append(f"C takes {consumed} and wakes P")
            else:
                events.append(f"C takes {consumed}")
        elif s == "unlock":
            owner = None
            done_n = produced if t == "P" else consumed
            state[t] = "done" if done_n == items else "lock"
            events.append(f"{t} unlocks")
        assert 0 <= count <= cap, "buffer bounds violated"
        for u in "PC":
            if state[u] in ("check", "put", "take", "unlock"):
                assert owner == u, "a thread works on the buffer without the mutex"
    return {"events": events, "count": count, "produced": produced, "consumed": consumed}


# ---------------------------------------------------------------------------
# bakery: Lamport's algorithm for two threads, A has id 0 and B has id 1
# ---------------------------------------------------------------------------
def bakery(inp):
    turns = [c for c in inp["schedule"] if c in "AB"]
    ids = {"A": 0, "B": 1}
    other = {"A": "B", "B": "A"}
    number = {"A": 0, "B": 0}
    choosing = {"A": False, "B": False}
    where = {"A": "start", "B": "start"}
    order = []
    last_ticket = {"A": 0, "B": 0}
    waits = 0
    max_in_cs = 0
    for i in turns:
        j = other[i]
        s = where[i]
        if s == "start":
            choosing[i] = True
            where[i] = "ticket"
        elif s == "ticket":
            number[i] = 1 + max(number["A"], number["B"])
            last_ticket[i] = number[i]
            where[i] = "unchoose"
        elif s == "unchoose":
            choosing[i] = False
            where[i] = "waitChoose"
        elif s == "waitChoose":
            if choosing[j]:
                waits += 1
            else:
                where[i] = "waitNumber"
        elif s == "waitNumber":
            nj, ni = number[j], number[i]
            j_ahead = nj != 0 and (nj < ni or (nj == ni and ids[j] < ids[i]))
            if j_ahead:
                waits += 1
            else:
                where[i] = "cs"
                order.append(i)
        elif s == "cs":
            where[i] = "exit"
        elif s == "exit":
            number[i] = 0
            where[i] = "done"
        inside = sum(1 for t in "AB" if where[t] in ("cs", "exit"))
        assert inside <= 1, "mutual exclusion violated in bakery"
        max_in_cs = max(max_in_cs, inside)
    return {"order": order, "tickets": [last_ticket["A"], last_ticket["B"]],
            "maxInCS": max_in_cs, "waits": waits}


# ---------------------------------------------------------------------------
# journal-replay: redo log; phase 1 applies committed-and-applied transactions,
# phase 2 redoes every committed SET before the crash
# ---------------------------------------------------------------------------
def journal_replay(inp):
    records = [r.strip() for r in re.split(r"[;\n]", inp["log"])]
    records = [r for r in records if r]
    status = {}                       # txn -> "open" | "committed" | "applied"
    began = []
    txn_writes = defaultdict(list)    # txn -> [(block, value)] in log order
    all_sets = []                     # (txn, block, value) in log order
    disk = {}
    for rec in records:
        parts = rec.split()
        op = parts[0]
        if op == "CRASH":
            break
        if op == "BEGIN" and len(parts) == 2:
            t = _int(parts[1])
            if t in status:
                raise ValueError("BEGIN twice")
            status[t] = "open"
            began.append(t)
        elif op == "SET" and len(parts) == 4:
            t, x, v = _int(parts[1]), parts[2], _int(parts[3])
            if status.get(t) != "open" or not re.fullmatch(r"[A-Z]", x):
                raise ValueError("SET on a transaction that is not open")
            txn_writes[t].append((x, v))
            all_sets.append((t, x, v))
        elif op == "COMMIT" and len(parts) == 2:
            t = _int(parts[1])
            if status.get(t) != "open":
                raise ValueError("COMMIT of a transaction that is not open")
            status[t] = "committed"
        elif op == "APPLY" and len(parts) == 2:
            t = _int(parts[1])
            if status.get(t) != "committed":
                raise ValueError("APPLY before COMMIT")
            status[t] = "applied"
            for x, v in txn_writes[t]:
                disk[x] = v
        else:
            raise ValueError(f"bad record {rec!r}")

    blocks = sorted({x for _, x, _ in all_sets})
    before = {b: disk.get(b, 0) for b in blocks}
    after = dict(before)
    committed = {t for t, s in status.items() if s in ("committed", "applied")}
    redone = []
    for t, x, v in all_sets:
        if t in committed:
            after[x] = v
            redone.append(f"{t} {x}={v}")
    discarded = [t for t in began if status[t] == "open"]
    return {"before": before, "after": after, "redone": redone, "discarded": discarded}


REF = {
    "eat-page-fault": eat_page_fault,
    "test-and-set-lock": test_and_set_lock,
    "disk-access-time": disk_access_time,
    "process-states": process_states,
    "stride-scheduling": stride_scheduling,
    "cfs-vruntime": cfs_vruntime,
    "enhanced-clock": enhanced_clock,
    "inverted-page-table": inverted_page_table,
    "raid-parity": raid_parity,
    "free-space-bitmap": free_space_bitmap,
    "fat-chain": fat_chain,
    "rag-cycle": rag_cycle,
    "condvar-buffer": condvar_buffer,
    "bakery": bakery,
    "journal-replay": journal_replay,
}

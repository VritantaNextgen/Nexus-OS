"""Independent references for site/algos/os-sync-disk (written from docs/algo_specs/os-sync-disk.md only).

Each entry is REF[id] = fn(input) -> expected result, or None for invalid input.
Where a method differs from the spec's own wording, the result is still the spec's result.
"""
from collections import deque


# ---------------------------------------------------------------- bankers

def _bank_state(avail, alloc, mx):
    """Return (R, P, alloc rows, need rows) or None when the input is invalid."""
    R = len(avail)
    if R < 1 or len(alloc) != len(mx) or len(alloc) % R:
        return None
    P = len(alloc) // R
    al = [alloc[i * R:(i + 1) * R] for i in range(P)]
    mxr = [mx[i * R:(i + 1) * R] for i in range(P)]
    need = []
    for i in range(P):
        row = []
        for j in range(R):
            d = mxr[i][j] - al[i][j]
            if d < 0:  # Allocation above Max
                return None
            row.append(d)
        need.append(row)
    return R, P, al, need


def _safe_order(avail, al, need, P, R):
    """Lowest-numbered-first safety search, restarting the scan after every pick."""
    work = list(avail)
    done = [False] * P
    seq = []
    while True:
        pick = -1
        for i in range(P):
            if done[i]:
                continue
            if all(need[i][j] <= work[j] for j in range(R)):
                pick = i
                break
        if pick < 0:
            break
        for j in range(R):
            work[j] += al[pick][j]
        done[pick] = True
        seq.append(f"P{pick}")
    if all(done):
        return True, seq
    return False, None


def bankers_safety(inp):
    st = _bank_state(inp["avail"], inp["alloc"], inp["max"])
    if st is None:
        return None
    R, P, al, need = st
    safe, seq = _safe_order(inp["avail"], al, need, P, R)
    return {"safe": safe, "sequence": seq}


def bankers_request(inp):
    avail = list(inp["avail"])
    st = _bank_state(avail, inp["alloc"], inp["max"])
    if st is None:
        return None
    R, P, al, need = st
    who, req = inp["who"], inp["req"]
    if not (0 <= who < P) or len(req) != R:
        return None
    if any(req[j] > need[who][j] for j in range(R)):
        return {"outcome": "error", "sequence": None}
    if any(req[j] > avail[j] for j in range(R)):
        return {"outcome": "wait", "sequence": None}
    # pretend the grant on copies, then test safety
    avail2 = [avail[j] - req[j] for j in range(R)]
    al2 = [row[:] for row in al]
    need2 = [row[:] for row in need]
    for j in range(R):
        al2[who][j] += req[j]
        need2[who][j] -= req[j]
    safe, seq = _safe_order(avail2, al2, need2, P, R)
    if safe:
        return {"outcome": "grant", "sequence": seq}
    return {"outcome": "unsafe", "sequence": None}


# ---------------------------------------------------------- deadlock detection

def deadlock_detection(inp):
    avail = list(inp["avail"])
    R = len(avail)
    alloc, req = inp["alloc"], inp["req"]
    if R < 1 or len(alloc) != len(req) or len(alloc) % R:
        return None
    P = len(alloc) // R
    al = [alloc[i * R:(i + 1) * R] for i in range(P)]
    rq = [req[i * R:(i + 1) * R] for i in range(P)]
    # Different method from the spec's loop: repeat sweeps until nothing changes.
    # The set of processes that can finish is the same whatever order they are taken in.
    finished = [all(v == 0 for v in al[i]) for i in range(P)]
    work = avail[:]
    changed = True
    while changed:
        changed = False
        for i in range(P):
            if not finished[i] and all(rq[i][j] <= work[j] for j in range(R)):
                for j in range(R):
                    work[j] += al[i][j]
                finished[i] = True
                changed = True
    return {"deadlocked": [f"P{i}" for i in range(P) if not finished[i]]}


# ---------------------------------------------------------- wait-for graph

def _edge_pair(e):
    if isinstance(e, str):
        a, b = e.split("-", 1)
        return a.strip(), b.strip()
    return str(e[0]), str(e[1])


def wait_for_graph(inp):
    adj = {}
    for e in inp["edges"]:
        u, v = _edge_pair(e)
        adj.setdefault(u, set()).add(v)
        adj.setdefault(v, set())
    # v is a member when a path of at least one edge leads from v back to v.
    # Checked by a search from each node's successors (not the spec's colour DFS).
    members = []
    for v in adj:
        seen = set()
        stack = list(adj[v])
        found = False
        while stack:
            x = stack.pop()
            if x == v:
                found = True
                break
            if x in seen:
                continue
            seen.add(x)
            stack.extend(adj.get(x, ()))
        if found:
            members.append(v)
    members.sort()
    return {"deadlock": bool(members), "members": members}


# ---------------------------------------------------------- Peterson

def peterson(inp):
    sched = inp["schedule"]
    if any(s not in (0, 1) for s in sched):
        return None
    flag = [False, False]
    turn = 0
    pc = [0, 0]          # 0: set flag, 1: set turn, 2: wait/enter
    inside = [False, False]
    entries = [0, 0]
    order = []
    violated = False
    for i in sched:
        j = 1 - i
        if inside[i]:            # leave the critical section
            flag[i] = False
            inside[i] = False
            pc[i] = 0
        elif pc[i] == 0:
            flag[i] = True
            pc[i] = 1
        elif pc[i] == 1:
            turn = j
            pc[i] = 2
        else:
            if flag[j] and turn == j:
                continue         # spins; the step is still used
            entries[i] += 1
            order.append(i)
            inside[i] = True
            if inside[j]:
                violated = True
    return {"entries": entries, "order": order, "violated": violated}


# ---------------------------------------------------------- producer-consumer

def producer_consumer(inp):
    import re
    size = inp["size"]
    toks = [t for t in re.split(r"[ ,]+", inp["ops"].strip()) if t]
    buf = deque()          # FIFO of item numbers; its length is size - empty
    consumed = []
    blocked = 0
    next_item = 1
    for tok in toks:
        t = tok.upper()
        if t == "P":
            if len(buf) == size:      # empty == 0
                blocked += 1
            else:
                buf.append(next_item)
                next_item += 1
        elif t == "C":
            if not buf:               # full == 0
                blocked += 1
            else:
                consumed.append(buf.popleft())
        # any other token is skipped
    return {"consumed": consumed, "buffer": list(buf), "blocked": blocked}


# ---------------------------------------------------------- dining philosophers

def dining_philosophers(inp):
    n, policy, steps = inp["n"], inp["policy"], inp["steps"]
    if policy not in ("naive", "ordered") or not (2 <= n <= 5):
        return None

    def first(i):
        if policy == "naive":
            return i
        return min(i, (i + 1) % n)

    def second(i):
        if policy == "naive":
            return (i + 1) % n
        return max(i, (i + 1) % n)

    owner = [None] * n
    state = ["need1"] * n
    meals = [0] * n

    def blocked(p):
        if state[p] == "need1":
            return owner[first(p)] is not None
        if state[p] == "need2":
            return owner[second(p)] is not None
        return False

    deadlocked = False
    for p in steps:
        if p >= n:
            continue
        changed = False
        if state[p] == "need1":
            if owner[first(p)] is None:
                owner[first(p)] = p
                state[p] = "need2"
                changed = True
        elif state[p] == "need2":
            if owner[second(p)] is None:
                owner[second(p)] = p
                state[p] = "eat"
                changed = True
        else:
            owner[first(p)] = None
            owner[second(p)] = None
            meals[p] += 1
            state[p] = "need1"
            changed = True
        if changed and all(blocked(q) for q in range(n)):
            deadlocked = True
            break
    return {"deadlocked": deadlocked, "meals": meals}


# ---------------------------------------------------------- readers-writers

def readers_writers(inp):
    kinds = [c for c in inp["kinds"].upper() if c in "RW"]
    arr, dur = inp["arrive"], inp["dur"]
    n = len(kinds)
    if not (len(arr) == n == len(dur)):
        return None
    start = [None] * n
    end = [None] * n
    limit = (max(arr) if arr else 0) + sum(dur) + 2
    t = 0
    while any(s is None for s in start):
        if t > limit:
            return None
        # a request holds the lock while start <= t < end (releases at time end)
        holding = [k for k in range(n) if start[k] is not None and end[k] > t]
        waiting = [k for k in range(n) if start[k] is None and arr[k] <= t]
        writer_holds = any(kinds[k] == "W" for k in holding)
        wait_r = [k for k in waiting if kinds[k] == "R"]
        wait_w = [k for k in waiting if kinds[k] == "W"]
        if not writer_holds and wait_r:
            for k in wait_r:
                start[k] = t
                end[k] = t + dur[k]
        elif not holding and wait_w:
            k = min(wait_w, key=lambda x: (arr[x], x))
            start[k] = t
            end[k] = t + dur[k]
        t += 1
    return {"starts": start}


# ---------------------------------------------------------- disk scheduling

def _disk_ok(head, top, reqs):
    return 0 <= head <= top and 1 <= top <= 199 and all(0 <= r <= top for r in reqs)


def _path_total(path):
    return sum(abs(path[k + 1] - path[k]) for k in range(len(path) - 1))


def _mirror_order(order, top):
    return [top - c for c in order]


def disk_fcfs(inp):
    head, top, reqs = inp["head"], inp["top"], list(inp["reqs"])
    if not _disk_ok(head, top, reqs):
        return None
    return {"order": reqs, "total": _path_total([head] + reqs)}


def disk_sstf(inp):
    head, top, reqs = inp["head"], inp["top"], list(inp["reqs"])
    if not _disk_ok(head, top, reqs):
        return None
    pending = reqs[:]
    pos = head
    path = [head]
    order = []
    while pending:
        # smallest distance, ties to the lower cylinder
        best = min(pending, key=lambda c: (abs(c - pos), c))
        pending.remove(best)
        order.append(best)
        path.append(best)
        pos = best
    return {"order": order, "total": _path_total(path)}


def _scan_up(head, top, reqs):
    above = sorted(c for c in reqs if c >= head)
    below = sorted((c for c in reqs if c < head), reverse=True)
    if not reqs:
        return [], 0
    path = [head, top] + ([below[-1]] if below else [])   # textbook SCAN: far end, then back only to the last request
    return above + below, _path_total(path)


def disk_scan(inp):
    head, top, reqs, d = inp["head"], inp["top"], list(inp["reqs"]), inp["dir"]
    if not _disk_ok(head, top, reqs) or d not in ("up", "down"):
        return None
    if d == "up":
        order, total = _scan_up(head, top, reqs)
    else:
        m_order, total = _scan_up(top - head, top, [top - c for c in reqs])
        order = _mirror_order(m_order, top)
    return {"order": order, "total": total}


def _cscan_up(head, top, reqs):
    above = sorted(c for c in reqs if c >= head)
    below = sorted(c for c in reqs if c < head)
    path = [head, top]
    if below:
        path += [0, below[-1]]   # return seek top -> 0, then sweep up to the highest below
    return above + below, _path_total(path)


def disk_cscan(inp):
    head, top, reqs, d = inp["head"], inp["top"], list(inp["reqs"]), inp["dir"]
    if not _disk_ok(head, top, reqs) or d not in ("up", "down"):
        return None
    if d == "up":
        order, total = _cscan_up(head, top, reqs)
    else:
        m_order, total = _cscan_up(top - head, top, [top - c for c in reqs])
        order = _mirror_order(m_order, top)
    return {"order": order, "total": total}


def _look_up(head, reqs, c_look):
    above = sorted(c for c in reqs if c >= head)
    below = sorted((c for c in reqs if c < head))
    pos = head
    path = [head]
    if above:
        path.append(above[-1])
        pos = above[-1]
    if below:
        if c_look:
            path += [below[0], below[-1]]          # jump, then sweep up
            order = above + below
        else:
            path.append(below[0])                  # reverse at the lowest below
            order = above + sorted(below, reverse=True)
        return order, _path_total(path)
    if c_look:
        return above, _path_total(path)
    return above, _path_total(path)


def disk_look(inp):
    head, top, reqs, d, v = inp["head"], inp["top"], list(inp["reqs"]), inp["dir"], inp["variant"]
    if not _disk_ok(head, top, reqs) or d not in ("up", "down") or v not in ("look", "c-look"):
        return None
    c_look = v == "c-look"
    if d == "up":
        order, total = _look_up(head, reqs, c_look)
    else:
        m_order, total = _look_up(top - head, [top - c for c in reqs], c_look)
        order = _mirror_order(m_order, top)
    return {"order": order, "total": total}


# ---------------------------------------------------------- inode blocks

def inode_blocks(inp):
    D, P, b = inp["direct"], inp["ppb"], inp["block"]
    c2 = D + P
    c3 = c2 + P * P
    c4 = c3 + P ** 3
    if b < D:
        return {"level": "direct", "indices": [b]}
    if b < c2:
        return {"level": "single", "indices": [b - D]}
    if b < c3:
        k = b - c2
        return {"level": "double", "indices": [k // P, k % P]}
    if b < c4:
        k = b - c3
        return {"level": "triple", "indices": [k // (P * P), (k % (P * P)) // P, k % P]}
    return {"level": "too-large", "indices": []}


# ---------------------------------------------------------- fork tree

def fork_tree(inp):
    forks = inp["forks"]
    parents = [None]
    for _ in range(forks):
        existing = len(parents)        # only processes alive at the start of this call fork
        for pid in range(existing):
            parents.append(pid)
    return {"count": len(parents), "parents": parents}


REF = {
    "bankers-safety": bankers_safety,
    "bankers-request": bankers_request,
    "deadlock-detection": deadlock_detection,
    "wait-for-graph": wait_for_graph,
    "peterson": peterson,
    "producer-consumer": producer_consumer,
    "dining-philosophers": dining_philosophers,
    "readers-writers": readers_writers,
    "disk-fcfs": disk_fcfs,
    "disk-sstf": disk_sstf,
    "disk-scan": disk_scan,
    "disk-cscan": disk_cscan,
    "disk-look": disk_look,
    "inode-blocks": inode_blocks,
    "fork-tree": fork_tree,
}

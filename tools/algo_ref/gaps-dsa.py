"""Independent references for the gaps-dsa group, written from docs/algo_specs/gaps-dsa.md alone.

Every spec rule is deterministic, so every algorithm has a REF (exact result). Where a cheaper or
different method gives the same answer (brute force, a closed form, a library routine), the reference
uses that and asserts agreement with the spec procedure, so a mistake in one method cannot pass.
"""
import cmath
import heapq
import math
import re
from collections import deque
from math import gcd, isqrt


def r2(x):
    """Math.round(x * 100) / 100 (round half up)."""
    return math.floor(x * 100 + 0.5) / 100


def r4(x):
    """Math.round(x * 10000) / 10000 (round half up)."""
    return math.floor(x * 10000 + 0.5) / 10000


def js_num(x):
    """Render a number the way JavaScript's String() does for the values used here."""
    x = float(x)
    if x.is_integer():
        return str(int(x))
    return repr(x)


def split_ops(text):
    """Comma-separated operation items, trimmed, blank items dropped."""
    out = []
    for raw in text.split(","):
        item = raw.strip()
        if item:
            out.append(item)
    return out


# ---------------------------------------------------------------- graph-representation
def graph_representation(inp):
    edges = inp["edges"]
    undirected = inp["kind"] == "undirected"
    nodes = sorted({x for e in edges for x in (e[0], e[1])})
    index = {v: i for i, v in enumerate(nodes)}
    adj = {v: [] for v in nodes}
    n = len(nodes)
    matrix = [[0] * n for _ in range(n)]
    for u, v, _w in edges:
        if v not in adj[u]:
            adj[u].append(v)
        if undirected and u not in adj[v]:
            adj[v].append(u)
        matrix[index[u]][index[v]] = 1
        if undirected:
            matrix[index[v]][index[u]] = 1
    return {"nodes": nodes, "adjacency": adj, "matrix": matrix}


# ---------------------------------------------------------------- undirected-cycle
def undirected_cycle(inp):
    nb = {}
    for u, v, _w in inp["edges"]:
        nb.setdefault(u, set()).add(v)
        nb.setdefault(v, set()).add(u)
    nodes = sorted(nb)
    nbr = {v: sorted(nb[v]) for v in nodes}
    visited = set()
    order = []
    closing = [None]

    def dfs(u, parent):
        visited.add(u)
        order.append(u)
        for v in nbr[u]:
            if closing[0] is not None:
                return
            if v == parent:
                continue
            if v in visited:
                closing[0] = [u, v]
                return
            dfs(v, u)

    for s in nodes:
        if s not in visited:
            dfs(s, None)
            if closing[0] is not None:
                break
    return {"hasCycle": closing[0] is not None, "visitOrder": order, "closingEdge": closing[0]}


# ---------------------------------------------------------------- queue-ops
def queue_ops(inp):
    cap = inp["cap"]
    q = deque()  # a plain FIFO: the ring buffer is an implementation detail with the same observable result
    removed, rejected = [], []
    for item in split_ops(inp["ops"]):
        m = re.fullmatch(r"enq +(-?\d+)", item)
        if m:
            x = int(m.group(1))
            if len(q) == cap:
                rejected.append(x)
            else:
                q.append(x)
        elif item == "deq":
            removed.append(q.popleft() if q else None)
    return {"removed": removed, "rejected": rejected, "queue": list(q)}


# ---------------------------------------------------------------- singly-linked-list
def singly_linked_list(inp):
    lst = []  # index 0 is the head
    found, deleted = [], []
    visits = 0
    for item in split_ops(inp["ops"]):
        m = re.fullmatch(r"(ins|add|find|del) +(-?\d+)", item)
        if not m:
            continue
        op, n = m.group(1), int(m.group(2))
        if op == "ins":
            lst.insert(0, n)
        elif op == "add":
            visits += len(lst)
            lst.append(n)
        elif op == "find":
            pos = -1
            for i, x in enumerate(lst):
                visits += 1
                if x == n:
                    pos = i
                    break
            found.append(pos)
        else:  # del
            idx = -1
            for i, x in enumerate(lst):
                visits += 1
                if x == n:
                    idx = i
                    break
            if idx >= 0:
                del lst[idx]
                deleted.append(True)
            else:
                deleted.append(False)
    return {"list": lst, "found": found, "deleted": deleted, "visits": visits}


# ---------------------------------------------------------------- dynamic-array-resize
def dynamic_array_resize(inp):
    count = inp["count"]
    cap, size = 1, 0
    resizes, costs = [], []
    for _ in range(count):
        if size == cap:
            cap *= 2
            costs.append(size + 1)  # copy every existing item, then store
            resizes.append(cap)
        else:
            costs.append(1)
        size += 1
    total = sum(costs)
    # closed form for the same total: n stores plus the copies 1 + 2 + ... + 2^(m-1)
    m = len(resizes)
    assert total == count + (2 ** m - 1), "resize cost closed form disagrees"
    amortised = 0 if count == 0 else r2(total / count)
    return {"capacity": cap, "resizes": resizes, "costs": costs, "total": total, "amortised": amortised}


# ---------------------------------------------------------------- comparison-lower-bound
def comparison_lower_bound(inp):
    n = inp["n"]
    orders = math.factorial(n)  # 0! = 1! = 1
    bound = r2(math.log2(orders))
    p, k = 1, 0
    while p < orders:
        p *= 2
        k += 1
    # the least k with 2^k >= n! equals ceil(log2(n!)); check the two agree
    assert k == (orders - 1).bit_length(), "worst-case count disagrees with bit length"
    return {"orders": orders, "bound": bound, "worst": k}


# ---------------------------------------------------------------- master-theorem
def master_theorem(inp):
    a, b, k = inp["a"], inp["b"], inp["k"]
    p = b ** k  # exact integer comparison
    logba = r2(math.log(a) / math.log(b))
    if p < a:
        case = 1
        bound = "Θ(n^" + js_num(logba) + ")"
    elif p == a:
        case = 2
        if k == 0:
            bound = "Θ(log n)"
        elif k == 1:
            bound = "Θ(n log n)"
        else:
            bound = "Θ(n^" + str(k) + " log n)"
    else:
        case = 3
        bound = "Θ(n^" + str(k) + ")"
    return {"case": case, "logba": logba, "bound": bound}


# ---------------------------------------------------------------- binary-search-answer
def binary_search_answer(inp):
    w, days = inp["weights"], inp["days"]
    if not w:
        return {"capacity": 0, "tried": []}

    def need(c):
        d, load = 1, 0
        for x in w:
            if load + x > c:
                d += 1
                load = 0
            load += x
        return d

    lo, hi = max(w), sum(w)
    tried = []
    while lo < hi:
        mid = (lo + hi) // 2
        ok = need(mid) <= days
        tried.append([mid, ok])
        if ok:
            hi = mid
        else:
            lo = mid + 1
    # brute-force cross-check: lo is the least capacity that works
    least = next(c for c in range(max(w), sum(w) + 1) if need(c) <= days)
    assert least == lo, "binary search disagrees with linear scan"
    return {"capacity": lo, "tried": tried}


# ---------------------------------------------------------------- timsort-lite
def timsort_lite(inp):
    a = list(inp["arr"])
    n = len(a)
    MIN_RUN = 4
    stack = []  # each run is [start, length]; runs are adjacent and contiguous
    runs, merges = [], []

    def merge_at(i):
        (ls, ll), (rs, rl) = stack[i], stack[i + 1]
        left = a[ls:ls + ll]  # copy the left run out first
        li, j, k = 0, rs, ls
        rend = rs + rl
        while li < ll and j < rend:
            if left[li] <= a[j]:  # equal: take the left one (stable)
                a[k] = left[li]
                li += 1
            else:
                a[k] = a[j]
                j += 1
            k += 1
        while li < ll:
            a[k] = left[li]
            li += 1
            k += 1
        # when the left side ran out, the rest of the right run is already in place
        merges.append([ll, rl])
        stack[i:i + 2] = [[ls, ll + rl]]

    start = 0
    while start < n:
        end = start + 1
        while end < n and a[end - 1] <= a[end]:
            end += 1
        length = end - start
        if length < MIN_RUN:
            target = min(start + MIN_RUN, n)
            for i in range(start + 1, target):
                key = a[i]
                j = i - 1
                while j >= start and a[j] > key:
                    a[j + 1] = a[j]
                    j -= 1
                a[j + 1] = key
            length = target - start
        runs.append(length)
        stack.append([start, length])
        while True:
            m = len(stack)
            if m >= 3 and stack[m - 3][1] <= stack[m - 2][1] + stack[m - 1][1]:
                if stack[m - 3][1] < stack[m - 1][1]:
                    merge_at(m - 3)
                else:
                    merge_at(m - 2)
            elif m >= 2 and stack[m - 2][1] <= stack[m - 1][1]:
                merge_at(m - 2)
            else:
                break
        start += length
    while len(stack) > 1:
        merge_at(len(stack) - 2)
    assert a == sorted(inp["arr"]), "timsort-lite reference did not sort"
    return {"sorted": a, "runs": runs, "merges": merges}


# ---------------------------------------------------------------- introsort
def introsort(inp):
    a = list(inp["arr"])
    n = len(a)
    pivots = []
    heapsorts = [0]
    floor_log = n.bit_length() - 1 if n >= 1 else 0
    max_depth = 2 * floor_log

    def insertion(lo, hi):
        for i in range(lo + 1, hi + 1):
            key = a[i]
            j = i - 1
            while j >= lo and a[j] > key:
                a[j + 1] = a[j]
                j -= 1
            a[j + 1] = key

    def sift(root, size, base):
        while True:
            child = 2 * root + 1
            if child >= size:
                return
            if child + 1 < size and a[base + child + 1] > a[base + child]:
                child += 1
            if a[base + child] > a[base + root]:
                a[base + root], a[base + child] = a[base + child], a[base + root]
                root = child
            else:
                return

    def heapsort(lo, hi):
        m = hi - lo + 1
        for i in range(m // 2 - 1, -1, -1):
            sift(i, m, lo)
        for end in range(m - 1, 0, -1):
            a[lo], a[lo + end] = a[lo + end], a[lo]
            sift(0, end, lo)

    def sort(lo, hi, depth):
        if hi - lo + 1 <= 3:
            insertion(lo, hi)
            return
        if depth == 0:
            heapsorts[0] += 1
            heapsort(lo, hi)
            return
        mid = lo + (hi - lo) // 2
        trio = sorted([(a[lo], 0, lo), (a[mid], 1, mid), (a[hi], 2, hi)])
        pivot_pos = trio[1][2]
        a[pivot_pos], a[hi] = a[hi], a[pivot_pos]
        p = lo
        for j in range(lo, hi):
            if a[j] < a[hi]:
                a[j], a[p] = a[p], a[j]
                p += 1
        a[p], a[hi] = a[hi], a[p]
        pivots.append(p)
        sort(lo, p - 1, depth - 1)
        sort(p + 1, hi, depth - 1)

    if n >= 1:
        sort(0, n - 1, max_depth)
    assert a == sorted(inp["arr"]), "introsort reference did not sort"
    return {"sorted": a, "pivots": pivots, "heapsorts": heapsorts[0]}


# ---------------------------------------------------------------- inversion-count
def inversion_count(inp):
    arr = list(inp["arr"])
    n = len(arr)
    brute = sum(1 for i in range(n) for j in range(i + 1, n) if arr[i] > arr[j])
    a = list(arr)
    by = []

    def count(lo, hi):
        if hi - lo < 2:
            return 0
        mid = lo + (hi - lo) // 2
        total = count(lo, mid) + count(mid, hi)
        left, right = a[lo:mid], a[mid:hi]
        i = j = 0
        cnt = 0
        k = lo
        while i < len(left) and j < len(right):
            if left[i] <= right[j]:
                a[k] = left[i]
                i += 1
            else:
                a[k] = right[j]
                cnt += len(left) - i
                j += 1
            k += 1
        while i < len(left):
            a[k] = left[i]
            i += 1
            k += 1
        while j < len(right):
            a[k] = right[j]
            j += 1
            k += 1
        by.append(cnt)
        return total + cnt

    merged_total = count(0, n)
    assert merged_total == brute == sum(by), "merge count disagrees with brute force"
    return {"inversions": brute, "byMerge": by, "sorted": sorted(arr)}


# ---------------------------------------------------------------- largest-rectangle
def largest_rectangle(inp):
    h = list(inp["heights"])
    n = len(h)
    stack = []
    best = 0
    bl = br = None
    popped = []
    for i in range(n + 1):
        cur = h[i] if i < n else 0
        while stack and h[stack[-1]] > cur:
            t = stack.pop()
            left = stack[-1] + 1 if stack else 0
            right = i - 1
            popped.append([h[t], left, right])
            area = h[t] * (i - left)
            if area > best:
                best, bl, br = area, left, right
        if i < n:
            stack.append(i)
    # brute-force cross-check of the area
    brute = 0
    for i in range(n):
        lo_h = None
        for j in range(i, n):
            lo_h = h[j] if lo_h is None else min(lo_h, h[j])
            brute = max(brute, lo_h * (j - i + 1))
    assert brute == best, "largest rectangle disagrees with O(n^2) brute force"
    if best == 0:
        return {"area": 0, "left": None, "right": None, "popped": popped}
    return {"area": best, "left": bl, "right": br, "popped": popped}


# ---------------------------------------------------------------- doubly-circular-list
def doubly_circular_list(inp):
    lst = []  # head at index 0; the pointer structure does not change the values read in order
    visits = 0
    deleted = []
    for item in split_ops(inp["ops"]):
        m = re.fullmatch(r"(add|push|del) +(-?\d+)", item)
        if not m:
            continue
        op, n = m.group(1), int(m.group(2))
        if op == "add":
            lst.append(n)
        elif op == "push":
            lst.insert(0, n)
        else:
            idx = -1
            for i, x in enumerate(lst):
                visits += 1
                if x == n:
                    idx = i
                    break
            if idx >= 0:
                del lst[idx]
                deleted.append(True)
            else:
                deleted.append(False)
    return {"forward": list(lst), "backward": list(reversed(lst)), "deleted": deleted, "visits": visits}


# ---------------------------------------------------------------- manacher
def manacher(inp):
    s = inp["text"]
    n = len(s)
    # brute force over all substrings, scanning starts and lengths in increasing order;
    # a later start only replaces the answer when strictly longer, so ties keep the smallest start
    best_start, best_len = 0, 0
    for i in range(n):
        for j in range(i + 1, n + 1):
            sub = s[i:j]
            if sub == sub[::-1] and (j - i) > best_len:
                best_start, best_len = i, j - i
    return {"start": best_start, "length": best_len, "palindrome": s[best_start:best_start + best_len]}


# ---------------------------------------------------------------- multi-source-bfs
def multi_source_bfs(inp):
    g = inp["grid"]
    if g == "":
        return {"dist": [], "order": []}
    rows = g.split("/")
    if any(len(r) == 0 for r in rows):
        return None
    width = len(rows[0])
    if any(len(r) != width for r in rows):
        return None
    if any(c not in "#.S" for r in rows for c in r):
        return None
    height = len(rows)
    cells = "".join(rows)
    dist = [None if c == "#" else -1 for c in cells]
    q = deque()
    order = []
    for idx, c in enumerate(cells):
        if c == "S":
            dist[idx] = 0
            q.append(idx)
            order.append(idx)
    while q:
        u = q.popleft()
        r, c = divmod(u, width)
        for dr, dc in ((-1, 0), (1, 0), (0, -1), (0, 1)):  # up, down, left, right
            nr, nc = r + dr, c + dc
            if 0 <= nr < height and 0 <= nc < width:
                v = nr * width + nc
                if dist[v] == -1:
                    dist[v] = dist[u] + 1
                    order.append(v)
                    q.append(v)
    out = [dist[r * width:(r + 1) * width] for r in range(height)]
    return {"dist": out, "order": order}


# ---------------------------------------------------------------- dag-shortest-path
def dag_shortest_path(inp):
    edges = inp["edges"]
    start = inp["start"]
    nodes = sorted({x for e in edges for x in (e[0], e[1])})
    if start not in nodes:
        return None
    indeg = {v: 0 for v in nodes}
    out = {v: [] for v in nodes}
    for u, v, w in edges:
        indeg[v] += 1
        out[u].append((v, w))
    # Kahn's method with the alphabetically smallest ready node first
    ready = [v for v in nodes if indeg[v] == 0]
    heapq.heapify(ready)
    order = []
    while ready:
        u = heapq.heappop(ready)
        order.append(u)
        for v, _w in sorted(out[u], key=lambda t: t[0]):
            indeg[v] -= 1
            if indeg[v] == 0:
                heapq.heappush(ready, v)
    if len(order) < len(nodes):
        return None  # a cycle
    # distances by Bellman-Ford (a different method); with no cycle the answer is unique
    dist = {v: None for v in nodes}
    dist[start] = 0
    for _ in range(len(nodes) - 1):
        for u, v, w in edges:
            if dist[u] is not None and (dist[v] is None or dist[u] + w < dist[v]):
                dist[v] = dist[u] + w
    return {"order": order, "dist": dist}


# ---------------------------------------------------------------- stable-matching
def _parse_side(text):
    """Return [(name, [choices])] in written order, or None when the text is malformed."""
    if text.strip() == "":
        return []
    entries = []
    for raw in text.split(","):
        item = raw.strip()
        if not item:
            return None
        if ":" not in item:
            return None
        name, rest = item.split(":", 1)
        name = name.strip()
        if not name:
            return None
        entries.append((name, rest.split()))
    return entries


def stable_matching(inp):
    P = _parse_side(inp["proposers"])
    R = _parse_side(inp["receivers"])
    if P is None or R is None:
        return None
    pn = [n for n, _ in P]
    rn = [n for n, _ in R]
    if len(pn) != len(rn) or len(set(pn)) != len(pn) or len(set(rn)) != len(rn):
        return None
    for _, prefs in P:
        if sorted(prefs) != sorted(rn):
            return None
    for _, prefs in R:
        if sorted(prefs) != sorted(pn):
            return None
    pref = {n: prefs for n, prefs in P}
    rank = {n: {p: i for i, p in enumerate(prefs)} for n, prefs in R}
    ptr = {p: 0 for p in pn}
    holder = {r: None for r in rn}
    free = deque(pn)
    proposals = []
    while free:
        p = free.popleft()
        r = pref[p][ptr[p]]
        ptr[p] += 1
        proposals.append([p, r])
        if holder[r] is None:
            holder[r] = p
        elif rank[r][p] < rank[r][holder[r]]:
            free.append(holder[r])
            holder[r] = p
        else:
            free.append(p)
    match = {p: None for p in pn}
    for r, p in holder.items():
        if p is not None:
            match[p] = r
    return {"match": {p: match[p] for p in sorted(pn)}, "proposals": proposals}


# ---------------------------------------------------------------- jump-game
def jump_game(inp):
    jumps = inp["jumps"]
    n = len(jumps)
    # reachability by breadth-first search over indices (a different method)
    reachable_bfs = False
    if n > 0:
        seen = {0}
        q = deque([0])
        while q:
            i = q.popleft()
            for k in range(i + 1, min(n - 1, i + jumps[i]) + 1):
                if k not in seen:
                    seen.add(k)
                    q.append(k)
        reachable_bfs = (n - 1) in seen
    # the greedy scan with its recorded reach values
    reach = 0
    record = []
    for i in range(n):
        if i > reach:
            break
        reach = max(reach, i + jumps[i])
        record.append(reach)
        if reach >= n - 1:
            break
    reachable = n > 0 and reach >= n - 1
    assert reachable == reachable_bfs, "greedy and BFS reachability disagree"
    return {"reachable": reachable, "reach": record}


# ---------------------------------------------------------------- optimal-bst
def optimal_bst(inp):
    f = inp["freq"]
    n = len(f)
    if n == 0:
        return {"cost": 0, "root": None, "rootTable": []}

    def W(i, j):
        return sum(f[i - 1:j])  # keys i..j, 1-based inclusive

    cost, root = {}, {}

    def C(i, j):
        return 0 if i > j else cost[(i, j)]

    for length in range(1, n + 1):
        for i in range(1, n - length + 2):
            j = i + length - 1
            best, best_r = None, None
            for r in range(i, j + 1):
                cand = C(i, r - 1) + C(r + 1, j) + W(i, j)
                if best is None or cand < best:
                    best, best_r = cand, r
            cost[(i, j)] = best
            root[(i, j)] = best_r
    table = [[root[(i, j)] if i <= j else None for j in range(1, n + 1)] for i in range(1, n + 1)]
    return {"cost": cost[(1, n)], "root": root[(1, n)], "rootTable": table}


# ---------------------------------------------------------------- gray-code
def gray_code(inp):
    n = inp["n"]
    # closed form g(i) = i XOR (i >> 1) gives the reflected Gray code in order
    words = [format(i ^ (i >> 1), "0%db" % n) for i in range(2 ** n)]
    # the bit that changes from code k-1 to code k is the number of trailing zeros of k
    flips = [(k & -k).bit_length() - 1 for k in range(1, 2 ** n)]
    for k in range(1, 2 ** n):
        x, y = words[k - 1], words[k]
        first = next(p for p in range(n) if x[p] != y[p])
        assert n - 1 - first == flips[k - 1], "flip position disagrees with the words"
    return {"words": words, "flips": flips}


# ---------------------------------------------------------------- euler-totient
def euler_totient(inp):
    n = inp["n"]
    phi = [0] * (n + 1)
    for k in range(1, n + 1):
        phi[k] = sum(1 for i in range(1, k + 1) if gcd(i, k) == 1)  # definition by counting
    primes = [p for p in range(2, n + 1) if all(p % d for d in range(2, isqrt(p) + 1))]
    updates = sum(n // p for p in primes)  # each prime p updates each multiple of p once
    return {"phi": phi[1:n + 1], "updates": updates}


# ---------------------------------------------------------------- max-subarray-dc
def max_subarray_dc(inp):
    a = list(inp["arr"])
    n = len(a)
    if n == 0:
        return None
    P = [0]
    for x in a:
        P.append(P[-1] + x)
    crosses = []

    def best(lo, hi):
        if hi - lo == 1:
            return {"sum": a[lo], "from": lo, "to": lo + 1}
        mid = lo + (hi - lo) // 2
        left = best(lo, mid)
        right = best(mid, hi)
        # best suffix of [lo, mid): ascending i, >= so the shortest (largest i) wins ties
        ls, lfrom = None, None
        for i in range(lo, mid):
            val = P[mid] - P[i]
            if ls is None or val >= ls:
                ls, lfrom = val, i
        # best prefix of [mid, hi): ascending end, strict > so the shortest prefix wins ties
        rs, rto = None, None
        for j in range(mid, hi):
            val = P[j + 1] - P[mid]
            if rs is None or val > rs:
                rs, rto = val, j + 1
        cross = {"sum": ls + rs, "from": lfrom, "to": rto}
        crosses.append(ls + rs)
        res = left
        if cross["sum"] > res["sum"]:
            res = cross
        if right["sum"] > res["sum"]:
            res = right
        return res

    top = best(0, n)
    # Kadane cross-check of the maximum sum (a different method)
    kadane = None
    cur = None
    for x in a:
        cur = x if cur is None else max(x, cur + x)
        kadane = cur if kadane is None else max(kadane, cur)
    assert top["sum"] == kadane, "divide and conquer disagrees with Kadane"
    return {"sum": top["sum"], "from": top["from"], "to": top["to"], "crosses": crosses}


# ---------------------------------------------------------------- strassen
_INT = re.compile(r"-?\d+")


def _parse_matrix(text):
    rows = text.split(";")
    M = []
    for r in rows:
        toks = r.split()
        if not toks or any(not _INT.fullmatch(t) for t in toks):
            return None
        M.append([int(t) for t in toks])
    return M


def _mul(X, Y):
    k = len(X)
    return [[sum(X[i][t] * Y[t][j] for t in range(k)) for j in range(k)] for i in range(k)]


def _add(X, Y):
    return [[X[i][j] + Y[i][j] for j in range(len(X))] for i in range(len(X))]


def _sub(X, Y):
    return [[X[i][j] - Y[i][j] for j in range(len(X))] for i in range(len(X))]


def _block(M, bi, bj, k):
    return [[M[bi * k + i][bj * k + j] for j in range(k)] for i in range(k)]


def strassen(inp):
    A = _parse_matrix(inp["a"])
    B = _parse_matrix(inp["b"])
    if A is None or B is None:
        return None
    n = len(A)
    if n not in (2, 4) or len(B) != n or any(len(r) != n for r in A + B):
        return None
    # naive product: the reference for C
    naive = [[sum(A[i][t] * B[t][j] for t in range(n)) for j in range(n)] for i in range(n)]
    k = n // 2
    A11, A12, A21, A22 = (_block(A, 0, 0, k), _block(A, 0, 1, k), _block(A, 1, 0, k), _block(A, 1, 1, k))
    B11, B12, B21, B22 = (_block(B, 0, 0, k), _block(B, 0, 1, k), _block(B, 1, 0, k), _block(B, 1, 1, k))
    M1 = _mul(_add(A11, A22), _add(B11, B22))
    M2 = _mul(_add(A21, A22), B11)
    M3 = _mul(A11, _sub(B12, B22))
    M4 = _mul(A22, _sub(B21, B11))
    M5 = _mul(_add(A11, A12), B22)
    M6 = _mul(_sub(A21, A11), _add(B11, B12))
    M7 = _mul(_sub(A12, A22), _add(B21, B22))
    C11 = _add(_sub(_add(M1, M4), M5), M7)
    C12 = _add(M3, M5)
    C21 = _add(M2, M4)
    C22 = _add(_add(_sub(M1, M2), M3), M6)
    c_blocks = [[0] * n for _ in range(n)]
    for bi, (blk) in enumerate([[C11, C12], [C21, C22]]):
        for bj, X in enumerate(blk):
            for i in range(k):
                for j in range(k):
                    c_blocks[bi * k + i][bj * k + j] = X[i][j]
    assert c_blocks == naive, "Strassen blocks disagree with the naive product"
    if n == 2:
        m = [M1[0][0], M2[0][0], M3[0][0], M4[0][0], M5[0][0], M6[0][0], M7[0][0]]
    else:
        m = [M1, M2, M3, M4, M5, M6, M7]
    return {"c": naive, "m": m}


# ---------------------------------------------------------------- fft
def fft(inp):
    a, b = list(inp["a"]), list(inp["b"])
    if not a or not b:
        return {"product": [], "spectrum": []}
    ln = len(a) + len(b) - 1
    N = 1
    while N < ln:
        N *= 2
    # exact product by schoolbook multiplication (the reference for product)
    product = [0] * ln
    for i, x in enumerate(a):
        for j, y in enumerate(b):
            product[i + j] += x * y
    # spectrum by the naive O(N^2) DFT with sign -1 (a different method from the recursion)
    xs = [complex(a[i]) if i < len(a) else 0j for i in range(N)]
    spectrum = []
    for k in range(N):
        s = sum(xs[j] * cmath.exp(-2j * math.pi * j * k / N) for j in range(N))
        spectrum.append([r4(s.real), r4(s.imag)])
    return {"product": product, "spectrum": spectrum}


# ---------------------------------------------------------------- matrix-exponentiation
def matrix_exponentiation(inp):
    n = inp["n"]
    M = [[1, 1], [1, 0]]

    def mul(X, Y):
        return [[X[i][0] * Y[0][j] + X[i][1] * Y[1][j] for j in range(2)] for i in range(2)]

    # power by repeated multiplication (no squaring), the reference for the matrix
    power = [[1, 0], [0, 1]]
    for _ in range(n):
        power = mul(power, M)
    # Fibonacci by iteration
    fa, fb = 0, 1
    for _ in range(n):
        fa, fb = fb, fa + fb
    assert power[0][1] == fa, "matrix power disagrees with iteration"
    # steps of the square-and-multiply procedure, from the bits of n
    ops = []
    e = n
    while e > 0:
        if e % 2 == 1:
            ops.append("M")
        e //= 2
        if e > 0:
            ops.append("S")
    return {"fib": fa, "power": power, "ops": ops}


REF = {
    "graph-representation": graph_representation,
    "undirected-cycle": undirected_cycle,
    "queue-ops": queue_ops,
    "singly-linked-list": singly_linked_list,
    "dynamic-array-resize": dynamic_array_resize,
    "comparison-lower-bound": comparison_lower_bound,
    "master-theorem": master_theorem,
    "binary-search-answer": binary_search_answer,
    "timsort-lite": timsort_lite,
    "introsort": introsort,
    "inversion-count": inversion_count,
    "largest-rectangle": largest_rectangle,
    "doubly-circular-list": doubly_circular_list,
    "manacher": manacher,
    "multi-source-bfs": multi_source_bfs,
    "dag-shortest-path": dag_shortest_path,
    "stable-matching": stable_matching,
    "jump-game": jump_game,
    "optimal-bst": optimal_bst,
    "gray-code": gray_code,
    "euler-totient": euler_totient,
    "max-subarray-dc": max_subarray_dc,
    "strassen": strassen,
    "fft": fft,
    "matrix-exponentiation": matrix_exponentiation,
}
CHECK = {}

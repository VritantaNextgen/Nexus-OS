"""Independent references for site/algos/examples.js (written separately from the JavaScript)."""
from collections import deque


def bubble(inp):
    return sorted(inp["arr"])


def bfs(inp):
    adj = {}
    for u, v, _ in inp["edges"]:
        adj.setdefault(u, set()).add(v)
        adj.setdefault(v, set()).add(u)
    s = inp["start"]
    if s not in adj:
        return {}
    dist = {s: 0}
    q = deque([s])
    while q:
        u = q.popleft()
        for v in adj[u]:
            if v not in dist:
                dist[v] = dist[u] + 1
                q.append(v)
    return dist


def queens(inp):
    n = inp["n"]
    # first solution in lexicographic column order, found by plain search over permutations
    from itertools import permutations
    for p in permutations(range(n)):
        if all(abs(p[i] - p[j]) != j - i for i in range(n) for j in range(i + 1, n)):
            return list(p)
    return None


def lcs(inp):
    a, b = inp["a"], inp["b"]
    prev = [0] * (len(b) + 1)
    for x in a:
        cur = [0]
        for j, y in enumerate(b):
            cur.append(prev[j] + 1 if x == y else max(prev[j + 1], cur[j]))
        prev = cur
    return prev[-1]


def bst(inp):
    seen = []
    tree = {}
    height = 0
    root = None
    for k in inp["keys"]:
        if k in seen:
            continue
        seen.append(k)
        if root is None:
            root, depth = k, 1
        else:
            node, depth = root, 1
            while True:
                depth += 1
                side = "l" if k < node else "r"
                nxt = tree.get((node, side))
                if nxt is None:
                    tree[(node, side)] = k
                    break
                node = nxt
        height = max(height, depth)
    return {"inorder": sorted(seen), "height": height}


def fcfs(inp):
    procs = sorted([(a, i) for i, a in enumerate(inp["arrival"])])
    t, waiting = 0, [0] * len(procs)
    order = []
    for a, i in procs:
        t = max(t, a)
        waiting[i] = t - a
        t += inp["burst"][i]
        order.append(f"P{i + 1}")
    avg = round(sum(waiting) / len(waiting), 2) if waiting else 0
    return {"order": order, "waiting": waiting, "avgWaiting": avg}


REF = {"bubble-sort": bubble, "bfs": bfs, "n-queens": queens, "lcs": lcs, "bst-insert": bst, "fcfs": fcfs}

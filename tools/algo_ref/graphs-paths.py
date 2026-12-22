"""Independent references for site/algos/graphs-paths.js, written from docs/algo_specs/graphs-paths.md alone.

Conventions taken from the spec: node names are the strings that appear in edges; neighbour lists are sorted in
plain string order; an undirected self-loop gives two list entries, a directed one gives one.

REF is used where the answer is unique. CHECK is used where the spec fixes an exact procedure but the answer
can also be verified independently: the CHECK re-derives validity (partition, order, closed walk, reachability)
by a different method and then also compares with the spec's exact result.
"""
import heapq
import itertools
import math
import re
from collections import deque

INF = math.inf
DIRS = [(1, 0), (0, -1), (0, 1), (-1, 0)]  # down, left, right, up


# ---------- shared helpers ----------

def _nodes(edges):
    s = set()
    for u, v, _ in edges:
        s.add(u)
        s.add(v)
    return sorted(s)


def _whole(w):
    return (isinstance(w, (int, float)) and not isinstance(w, bool)
            and math.isfinite(w) and float(w).is_integer())


def _und_adj(edges, nodes):
    # undirected: a self-loop appears twice in its node's list
    adj = {n: [] for n in nodes}
    for u, v, _ in edges:
        adj[u].append(v)
        adj[v].append(u)
    for n in nodes:
        adj[n].sort()
    return adj


def _und_adj_w(edges, nodes):
    adj = {n: [] for n in nodes}
    for u, v, w in edges:
        adj[u].append((v, w))
        adj[v].append((u, w))
    return adj


def _dir_out(edges, nodes):
    # directed: a self-loop appears once
    out = {n: [] for n in nodes}
    for u, v, _ in edges:
        out[u].append(v)
    for n in nodes:
        out[n].sort()
    return out


def _min_arcs(edges):
    W = {}
    for u, v, w in edges:
        if (u, v) not in W or w < W[(u, v)]:
            W[(u, v)] = w
    return W


def _closure(nodes, out):
    # R[u] = nodes reachable from u by a path of at least one edge (fixed-point iteration)
    R = {u: set(out[u]) for u in nodes}
    changed = True
    while changed:
        changed = False
        for u in nodes:
            new = set()
            for v in R[u]:
                new |= R[v]
            if not new <= R[u]:
                R[u] |= new
                changed = True
    return R


def _dijkstra_heap(adj, s):
    # adj[u] = list of (v, w) with w >= 0
    dist = {}
    heap = [(0, s)]
    while heap:
        d, u = heapq.heappop(heap)
        if u in dist:
            continue
        dist[u] = d
        for v, w in adj[u]:
            if v not in dist:
                heapq.heappush(heap, (d + w, v))
    return dist


def _parse_grid(text):
    # rows separated by "/" or new lines; None if malformed
    if not isinstance(text, str):
        return None
    rows = re.split(r"[/\n]", text)
    if rows[0] == "" or any(len(r) != len(rows[0]) for r in rows):
        return None
    return rows


def _grid_info(text, allowed, need_goal):
    rows = _parse_grid(text)
    if rows is None:
        return None
    S = G = None
    nS = nG = 0
    for r, row in enumerate(rows):
        for c, ch in enumerate(row):
            if ch not in allowed:
                return None
            if ch == "S":
                nS += 1
                S = (r, c)
            elif ch == "G":
                nG += 1
                G = (r, c)
    if nS != 1 or (need_goal and nG != 1):
        return None
    return rows, len(rows), len(rows[0]), S, G


def _grid_dist(rows, S, G):
    # independent: Bellman-Ford style relaxation on unit costs (no queue)
    H, W = len(rows), len(rows[0])
    dist = {S: 0}
    changed = True
    while changed:
        changed = False
        for (r, c), d in list(dist.items()):
            for dr, dc in DIRS:
                nr, nc = r + dr, c + dc
                if 0 <= nr < H and 0 <= nc < W and rows[nr][nc] != "#":
                    if d + 1 < dist.get((nr, nc), INF):
                        dist[(nr, nc)] = d + 1
                        changed = True
    return dist.get(G)


def _route(parent, G):
    path = []
    c = G
    while c is not None:
        path.append(c)
        c = parent[c]
    path.reverse()
    return {"steps": len(path) - 1, "path": [[r, c] for r, c in path]}


# ---------- dfs ----------

def dfs_ref(inp):
    # iterative DFS with explicit iterators; gives the same preorder as the recursive rule
    edges, start = inp["edges"], inp["start"]
    nodes = _nodes(edges)
    if start not in nodes:
        return []
    adj = _und_adj(edges, nodes)
    seen = {start}
    order = [start]
    stack = [(start, iter(adj[start]))]
    while stack:
        u, it = stack[-1]
        for v in it:
            if v not in seen:
                seen.add(v)
                order.append(v)
                stack.append((v, iter(adj[v])))
                break
        else:
            stack.pop()
    return order


# ---------- connected components ----------

def cc_check(inp, result):
    edges = inp["edges"]
    nodes = _nodes(edges)
    if not isinstance(result, list):
        return "result is not a list"
    if any(not isinstance(c, list) for c in result):
        return "a component is not a list"
    flat = [x for comp in result for x in comp]
    if sorted(flat) != nodes:
        return "components do not partition the node set exactly once each"
    adj = _und_adj(edges, nodes)
    comp_of = {}
    for i, comp in enumerate(result):
        if not comp:
            return "empty component"
        if comp != sorted(comp):
            return f"component {i} not sorted"
        cs = set(comp)
        seen = {comp[0]}
        q = deque([comp[0]])
        while q:
            u = q.popleft()
            for v in adj[u]:
                if v in cs and v not in seen:
                    seen.add(v)
                    q.append(v)
        if seen != cs:
            return f"component {comp} is not connected"
        for x in comp:
            comp_of[x] = i
    for u, v, _ in edges:
        if comp_of[u] != comp_of[v]:
            return f"edge {u}-{v} joins two components"
    firsts = [c[0] for c in result]
    if firsts != sorted(firsts):
        return "components not in order of their first node"
    return True


# ---------- bipartite check ----------

def bipartite_ref(inp):
    # brute force over all 2-colourings; itertools.product yields colourings in lexicographic
    # order, so the first valid one gives the smallest node of each component colour 0 (as the spec fixes)
    nodes = _nodes(inp["edges"])
    idx = {x: i for i, x in enumerate(nodes)}
    E = [(idx[u], idx[v]) for u, v, _ in inp["edges"]]
    for bits in itertools.product((0, 1), repeat=len(nodes)):
        if all(bits[a] != bits[b] for a, b in E):
            return {"bipartite": True,
                    "colour0": [x for x, b in zip(nodes, bits) if b == 0],
                    "colour1": [x for x, b in zip(nodes, bits) if b == 1]}
    return {"bipartite": False, "colour0": None, "colour1": None}


# ---------- cycle detection (directed, three colours) ----------

def _cycle_dfs(nodes, out):
    colour = {n: 0 for n in nodes}  # 0 white, 1 grey, 2 black
    path = []

    def explore(u):
        colour[u] = 1
        path.append(u)
        for v in out[u]:
            if colour[v] == 1:
                i = path.index(v)
                return path[i:] + [v]
            if colour[v] == 0:
                found = explore(v)
                if found is not None:
                    return found
        colour[u] = 2
        path.pop()
        return None

    for s in nodes:
        if colour[s] == 0:
            found = explore(s)
            if found is not None:
                return found
    return None


def cycle_check(inp, result):
    nodes = _nodes(inp["edges"])
    out = _dir_out(inp["edges"], nodes)
    if not isinstance(result, dict) or set(result) != {"cyclic", "cycle"}:
        return "wrong result shape"
    R = _closure(nodes, out)
    has = any(x in R[x] for x in nodes)  # independent: a node that reaches itself
    if result["cyclic"] is not has:
        return f"cyclic={result['cyclic']} but reachability says {has}"
    if not has:
        return True if result["cycle"] is None else "cycle reported for an acyclic graph"
    cyc = result["cycle"]
    if not isinstance(cyc, list) or len(cyc) < 2 or cyc[0] != cyc[-1]:
        return "cycle is not a closed walk"
    arcs = {(u, v) for u, v, _ in inp["edges"]}
    for a, b in zip(cyc, cyc[1:]):
        if (a, b) not in arcs:
            return f"{a}->{b} is not an edge"
    if len(set(cyc[:-1])) != len(cyc) - 1:
        return "cycle repeats a node before closing"
    exp = _cycle_dfs(nodes, out)
    if cyc != exp:
        return f"a valid cycle but not the first back edge the spec finds: expected {exp}"
    return True


# ---------- topological sorts ----------

def _kahn(nodes, edges, out):
    indeg = {n: 0 for n in nodes}
    for _, v, _ in edges:
        indeg[v] += 1
    q = deque(n for n in nodes if indeg[n] == 0)
    order = []
    while q:
        u = q.popleft()
        order.append(u)
        for v in out[u]:
            indeg[v] -= 1
            if indeg[v] == 0:
                q.append(v)
    return order if len(order) == len(nodes) else None


def _topo_dfs(nodes, out):
    colour = {n: 0 for n in nodes}
    finish = []

    def visit(u):
        colour[u] = 1
        for v in out[u]:
            if colour[v] == 1:
                return False
            if colour[v] == 0 and not visit(v):
                return False
        colour[u] = 2
        finish.append(u)
        return True

    for s in nodes:
        if colour[s] == 0 and not visit(s):
            return None
    return finish[::-1]


def _topo_check(inp, result, proc):
    nodes = _nodes(inp["edges"])
    out = _dir_out(inp["edges"], nodes)
    R = _closure(nodes, out)
    cyclic = any(x in R[x] for x in nodes)
    if result is None:
        return True if cyclic else "null returned but the graph is acyclic"
    if cyclic:
        return "an order was returned but the graph has a cycle"
    if not isinstance(result, list) or sorted(result) != nodes:
        return "not a permutation of the node set"
    pos = {x: i for i, x in enumerate(result)}
    for u, v, _ in inp["edges"]:
        if pos[u] >= pos[v]:
            return f"edge {u}->{v} is not respected"
    exp = proc(nodes, inp["edges"], out)
    if result != exp:
        return f"valid order but not the one the spec fixes: expected {exp}"
    return True


def topo_kahn_check(inp, result):
    return _topo_check(inp, result, lambda n, e, o: _kahn(n, e, o))


def topo_dfs_check(inp, result):
    return _topo_check(inp, result, lambda n, e, o: _topo_dfs(n, o))


# ---------- shortest paths ----------

def _bf_und(edges, start, nodes):
    # Bellman-Ford over both directions of every undirected edge (independent of heap-based Dijkstra)
    arcs = []
    for u, v, w in edges:
        arcs.append((u, v, w))
        arcs.append((v, u, w))
    d = {start: 0}
    for _ in range(max(len(nodes) - 1, 0)):
        changed = False
        for u, v, w in arcs:
            if u in d and (v not in d or d[u] + w < d[v]):
                d[v] = d[u] + w
                changed = True
        if not changed:
            break
    return d


def dijkstra_ref(inp):
    edges = inp["edges"]
    if any(not _whole(w) or w < 0 for _, _, w in edges):
        return None
    nodes = _nodes(edges)
    if inp["start"] not in nodes:
        return {}
    d = _bf_und(edges, inp["start"], nodes)
    return {k: d[k] for k in sorted(d)}


def bellman_ref(inp):
    edges, start = inp["edges"], inp["start"]
    if any(not _whole(w) for _, _, w in edges):
        return None
    nodes = _nodes(edges)
    if start not in nodes:
        return {"negativeCycle": False, "dist": {}}
    W = _min_arcs(edges)  # parallel edges: keep the least weight; a self-loop is W[(u,u)]
    outs = {n: sorted({v for (u, v) in W if u == n}) for n in nodes}
    idx = {n: i for i, n in enumerate(nodes)}

    # reachable from start
    reach = {start}
    q = deque([start])
    while q:
        u = q.popleft()
        for v in outs[u]:
            if v not in reach:
                reach.add(v)
                q.append(v)

    # a negative simple cycle that touches a reachable node is a reachable negative cycle
    def has_negative_reachable_cycle():
        for r in nodes:
            def rec(u, path, total):
                for v in outs[u]:
                    wt = total + W[(u, v)]
                    if v == r:
                        if wt < 0 and any(x in reach for x in path):
                            return True
                    elif idx[v] > idx[r] and v not in path:
                        if rec(v, path + [v], wt):
                            return True
                return False
            if rec(r, [r], 0):
                return True
        return False

    if has_negative_reachable_cycle():
        return {"negativeCycle": True, "dist": None}

    # no reachable negative cycle: the least weight of a simple path is the shortest distance
    best = {}

    def walk(u, path, total):
        if u not in best or total < best[u]:
            best[u] = total
        for v in outs[u]:
            if v not in path:
                walk(v, path + [v], total + W[(u, v)])

    walk(start, [start], 0)
    return {"negativeCycle": False, "dist": {k: best[k] for k in sorted(best)}}


def floyd_ref(inp):
    edges = inp["edges"]
    if any(not _whole(w) or w < 0 for _, _, w in edges):
        return None
    nodes = _nodes(edges)
    if not nodes:
        return []
    adj = {n: [] for n in nodes}
    for u, v, w in edges:
        adj[u].append((v, w))
    rows = []
    for s in nodes:  # independent of Floyd-Warshall: one Dijkstra per source
        d = _dijkstra_heap(adj, s)
        rows.append([d.get(t) for t in nodes])
    return rows


def zero_one_ref(inp):
    # independent of the deque method: heap-based Dijkstra on the undirected graph
    edges = inp["edges"]
    if any(not (_whole(w) and w in (0, 1)) for _, _, w in edges):
        return None
    nodes = _nodes(edges)
    if inp["start"] not in nodes:
        return {}
    d = _dijkstra_heap(_und_adj_w(edges, nodes), inp["start"])
    return {k: d[k] for k in sorted(d)}


# ---------- grids ----------

def grid_bfs_ref(inp):
    info = _grid_info(inp["grid"], {"S", "G", "#", "."}, True)
    if info is None:
        return None
    rows, H, W, S, G = info
    parent = {S: None}
    q = deque([S])
    while q:
        u = q.popleft()
        for dr, dc in DIRS:
            v = (u[0] + dr, u[1] + dc)
            if 0 <= v[0] < H and 0 <= v[1] < W and rows[v[0]][v[1]] != "#" and v not in parent:
                parent[v] = u
                q.append(v)
                if v == G:
                    return _route(parent, G)
    return None


def _astar_route(rows, H, W, S, G):
    def h(c):
        return abs(c[0] - G[0]) + abs(c[1] - G[1])

    g = {S: 0}
    parent = {S: None}
    open_ = {S}
    closed = set()
    while open_:
        u = min(open_, key=lambda c: (g[c] + h(c), h(c), c[0] * W + c[1]))
        if u == G:
            return _route(parent, G)
        open_.remove(u)
        closed.add(u)
        for dr, dc in DIRS:
            v = (u[0] + dr, u[1] + dc)
            if not (0 <= v[0] < H and 0 <= v[1] < W) or rows[v[0]][v[1]] == "#" or v in closed:
                continue
            if v not in g or g[u] + 1 < g[v]:
                g[v] = g[u] + 1
                parent[v] = u
                open_.add(v)
    return None


def astar_check(inp, result):
    info = _grid_info(inp["grid"], {"S", "G", "#", "."}, True)
    if info is None:
        return True if result is None else "invalid grid must give null"
    rows, H, W, S, G = info
    opt = _grid_dist(rows, S, G)
    if opt is None:
        return True if result is None else "a route was reported but none exists"
    if result is None:
        return "no route reported but one exists"
    if not isinstance(result, dict) or set(result) != {"steps", "path"}:
        return "wrong result shape"
    path = [tuple(c) for c in result["path"]]
    if not path or path[0] != S or path[-1] != G:
        return "path must run from S to G"
    for a, b in zip(path, path[1:]):
        if abs(a[0] - b[0]) + abs(a[1] - b[1]) != 1:
            return "consecutive cells are not neighbours"
    for r, c in path:
        if rows[r][c] == "#":
            return "path crosses a wall"
    if result["steps"] != len(path) - 1:
        return "steps does not equal path length minus 1"
    if len(path) - 1 != opt:
        return f"not shortest: {len(path) - 1} steps, optimum is {opt}"
    exp = _astar_route(rows, H, W, S, G)
    if result != exp:
        return f"optimal but not the path the spec's A* rule gives: expected {exp}"
    return True


def flood_ref(inp):
    info = _grid_info(inp["grid"], {"S", "#", "."}, False)
    if info is None:
        return None
    rows, H, W, S, G = info
    reach = {S}
    changed = True
    while changed:  # fixed point: paint any empty cell next to a reached cell
        changed = False
        for r in range(H):
            for c in range(W):
                if rows[r][c] != "." or (r, c) in reach:
                    continue
                if any((r + dr, c + dc) in reach for dr, dc in DIRS):
                    reach.add((r, c))
                    changed = True
    n = 0
    out = []
    for r in range(H):
        line = ""
        for c in range(W):
            if rows[r][c] == "." and (r, c) in reach:
                line += "F"
                n += 1
            else:
                line += rows[r][c]
        out.append(line)
    return {"filled": n, "rows": out}


REF = {
    "dfs": dfs_ref,
    "bipartite-check": bipartite_ref,
    "dijkstra": dijkstra_ref,
    "bellman-ford": bellman_ref,
    "floyd-warshall": floyd_ref,
    "zero-one-bfs": zero_one_ref,
    "grid-bfs": grid_bfs_ref,
    "flood-fill": flood_ref,
}

CHECK = {
    "connected-components": cc_check,
    "cycle-directed": cycle_check,
    "topo-kahn": topo_kahn_check,
    "topo-dfs": topo_dfs_check,
    "astar-grid": astar_check,
}

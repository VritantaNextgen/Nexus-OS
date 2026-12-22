"""Independent references for the graphs-advanced group (written from docs/algo_specs/graphs-advanced.md alone).

REF[id](input) gives the exact expected result.
CHECK[id](input, result) returns True, or a reason string, for results where several answers are valid.
Refused inputs (self-loop, repeated edge, other refusals listed in the spec) must give None.
"""
import itertools
import math
from collections import Counter

TOL = 0.005 + 1e-9  # half a cent: accepts any rounding of a total to 2 decimals


# ---------------------------------------------------------------- helpers

def _is_num(x):
    return isinstance(x, (int, float)) and not isinstance(x, bool) and math.isfinite(x)


def _whole_nonneg(x):
    return _is_num(x) and float(x).is_integer() and x >= 0


def _edges(inp):
    return [(e[0], e[1], e[2]) for e in inp["edges"]]


def _refused(edges, directed):
    seen = set()
    for u, v, _ in edges:
        if u == v:
            return True
        key = (u, v) if directed else frozenset((u, v))
        if key in seen:
            return True
        seen.add(key)
    return False


def _nodes(edges):
    s = set()
    for u, v, _ in edges:
        s.add(u)
        s.add(v)
    return sorted(s)


def _components(nodes, edges):
    """Undirected connected components by plain graph search."""
    adj = {n: set() for n in nodes}
    for u, v, _ in edges:
        adj[u].add(v)
        adj[v].add(u)
    seen, comps = set(), []
    for n in nodes:
        if n in seen:
            continue
        comp, stack = {n}, [n]
        seen.add(n)
        while stack:
            x = stack.pop()
            for y in adj[x]:
                if y not in seen:
                    seen.add(y)
                    comp.add(y)
                    stack.append(y)
        comps.append(comp)
    return comps


def _msf_brute(nodes, edges):
    """Minimum total weight of a spanning forest, by enumerating every acyclic edge subset
    of the forest size (n - number of components). No sorting, no greedy rule."""
    need = len(nodes) - len(_components(nodes, edges))
    if need == 0:
        return 0
    idx = {n: i for i, n in enumerate(nodes)}
    E = [(idx[u], idx[v], w) for u, v, w in edges]
    best = [None]

    def find(p, x):
        while p[x] != x:
            x = p[x]
        return x

    def rec(i, p, chosen, total):
        if chosen == need:
            if best[0] is None or total < best[0]:
                best[0] = total
            return
        if len(E) - i < need - chosen:
            return
        u, v, w = E[i]
        ru, rv = find(p, u), find(p, v)
        if ru != rv:
            q = list(p)
            q[ru] = rv
            rec(i + 1, q, chosen + 1, total + w)
        rec(i + 1, p, chosen, total)

    rec(0, list(range(len(nodes))), 0, 0)
    return best[0]


def _scc_from_reach(nodes, reach):
    """Strongly connected components from reach sets: u and v share a component
    exactly when each can reach the other."""
    comps, done = [], set()
    for v in nodes:
        if v in done:
            continue
        c = sorted(u for u in nodes if u in reach[v] and v in reach[u])
        done.update(c)
        comps.append(c)
    comps.sort(key=lambda c: c[0])
    return comps


# ---------------------------------------------------------------- prim (CHECK)

def _prim_expected(edges, start):
    """Replay of the spec's Prim order: cut edge with least weight, ties by outside then inside node."""
    if start not in _nodes(edges):
        return None
    inside, out = {start}, []
    while True:
        cands = []
        for u, v, w in edges:
            if (u in inside) != (v in inside):
                i = u if u in inside else v
                o = v if u in inside else u
                cands.append((o, i, w))
        if not cands:
            break
        o, i, w = min(cands, key=lambda c: (c[2], c[0], c[1]))
        out.append([min(i, o), max(i, o), w])
        inside.add(o)
    return out


def prim_check(inp, res):
    edges = _edges(inp)
    if _refused(edges, False):
        return True if res is None else "refused input must give null"
    start = inp["start"]
    exp = _prim_expected(edges, start)
    if exp is None:
        return True if res is None else "start is not a node, so the result must be null"
    if not isinstance(res, dict) or "edges" not in res or "total" not in res:
        return "result is not an object with edges and total"
    if res["edges"] != exp:
        return f"edge list differs from the spec's Prim order: expected {exp}, got {res['edges']}"
    comp = next(c for c in _components(_nodes(edges), edges) if start in c)
    sub_nodes = sorted(comp)
    sub_edges = [e for e in edges if e[0] in comp]
    # the kept edges must form one spanning tree of that part
    if len(exp) != len(comp) - 1 or len(_components(sub_nodes, [(a, b, w) for a, b, w in exp])) != 1:
        return "kept edges are not a spanning tree of the start's part"
    brute = _msf_brute(sub_nodes, sub_edges)
    if not _is_num(res["total"]) or abs(res["total"] - brute) > TOL:
        return f"total {res['total']} differs from brute-force MST weight {brute}"
    if abs(res["total"] - sum(w for _, _, w in exp)) > TOL:
        return "total does not equal the sum of the kept weights"
    return True


# ---------------------------------------------------------------- kruskal (CHECK)

def _kruskal_expected(edges):
    norm = [(min(u, v), max(u, v), w) for u, v, w in edges]
    norm.sort(key=lambda e: (e[2], e[0], e[1]))
    parent = {n: n for n in _nodes(edges)}

    def find(x):
        while parent[x] != x:
            x = parent[x]
        return x

    out = []
    for a, b, w in norm:
        ra, rb = find(a), find(b)
        if ra != rb:
            parent[rb] = ra
            out.append([a, b, w])
    return out


def kruskal_check(inp, res):
    edges = _edges(inp)
    if _refused(edges, False):
        return True if res is None else "refused input must give null"
    if not isinstance(res, dict) or "edges" not in res or "total" not in res:
        return "result is not an object with edges and total"
    nodes = _nodes(edges)
    exp = _kruskal_expected(edges)
    if res["edges"] != exp:
        return f"kept edges differ from the spec's Kruskal order: expected {exp}, got {res['edges']}"
    # validity: no cycle, and one tree per connected part
    if len(exp) != len(nodes) - len(_components(nodes, edges)):
        return "kept edges are not a spanning forest"
    brute = _msf_brute(nodes, edges)
    if not _is_num(res["total"]) or abs(res["total"] - brute) > TOL:
        return f"total {res['total']} differs from brute-force MSF weight {brute}"
    return True


# ---------------------------------------------------------------- tarjan-scc (REF)

def tarjan_ref(inp):
    edges = _edges(inp)
    if _refused(edges, True):
        return None
    nodes = _nodes(edges)
    adj = {n: set() for n in nodes}
    for u, v, _ in edges:
        adj[u].add(v)
    reach = {}
    for s in nodes:  # plain search from every node
        seen, stack = {s}, [s]
        while stack:
            x = stack.pop()
            for y in adj[x]:
                if y not in seen:
                    seen.add(y)
                    stack.append(y)
        reach[s] = seen
    return {"components": _scc_from_reach(nodes, reach)}


# ---------------------------------------------------------------- kosaraju (REF)

def kosaraju_ref(inp):
    edges = _edges(inp)
    if _refused(edges, True):
        return None
    nodes = _nodes(edges)
    n = len(nodes)
    pos = {x: i for i, x in enumerate(nodes)}
    M = [[i == j for j in range(n)] for i in range(n)]  # reflexive closure to start
    for u, v, _ in edges:
        M[pos[u]][pos[v]] = True
    for k in range(n):  # Warshall transitive closure
        for i in range(n):
            if M[i][k]:
                for j in range(n):
                    if M[k][j]:
                        M[i][j] = True
    reach = {nodes[i]: {nodes[j] for j in range(n) if M[i][j]} for i in range(n)}
    return {"components": _scc_from_reach(nodes, reach)}


# ---------------------------------------------------------------- bridges-articulation (REF)

def bridges_ref(inp):
    edges = _edges(inp)
    if _refused(edges, False):
        return None
    nodes = _nodes(edges)
    base = len(_components(nodes, edges))
    bridges = []
    for i, (u, v, _) in enumerate(edges):
        rest = edges[:i] + edges[i + 1:]
        if len(_components(nodes, rest)) > base:
            bridges.append([min(u, v), max(u, v)])
    bridges.sort()
    art = []
    for x in nodes:
        rest = [e for e in edges if x not in (e[0], e[1])]
        rnodes = [n for n in nodes if n != x]
        if len(_components(rnodes, rest)) > base:
            art.append(x)
    return {"bridges": bridges, "articulation": sorted(art)}


# ---------------------------------------------------------------- hierholzer (CHECK)

def hier_check(inp, res):
    edges = _edges(inp)
    if _refused(edges, False):
        return True if res is None else "refused input must give null"
    if not edges:
        exp = {"type": "circuit", "trail": []}
        return True if res == exp else f"no edges: expected {exp}, got {res}"
    nodes = _nodes(edges)
    deg = Counter()
    for u, v, _ in edges:
        deg[u] += 1
        deg[v] += 1
    odd = [n for n in nodes if deg[n] % 2]
    connected = len(_components(nodes, edges)) == 1
    if len(odd) not in (0, 2) or not connected:
        if res is None:
            return True
        return f"no Euler trail exists (odd nodes {odd}, connected {connected}), but got {res}"
    if res is None:
        return "null, but an Euler trail exists"
    if not isinstance(res, dict):
        return "result is not an object"
    kind = "circuit" if not odd else "path"
    if res.get("type") != kind:
        return f"type should be {kind}, got {res.get('type')}"
    trail = res.get("trail")
    if not isinstance(trail, list) or len(trail) != len(edges) + 1:
        return "trail must have one more label than there are edges"
    start = nodes[0] if not odd else odd[0]
    if trail[0] != start:
        return f"trail should start at {start}, got {trail[0]}"
    if kind == "circuit" and trail[-1] != start:
        return "circuit must end where it starts"
    if kind == "path" and trail[-1] != odd[1]:
        return f"path must end at {odd[1]}, got {trail[-1]}"
    want = Counter(frozenset((u, v)) for u, v, _ in edges)
    got = Counter(frozenset((a, b)) for a, b in zip(trail, trail[1:]))
    if got != want:
        return "trail does not use every edge exactly once"
    return True


# ---------------------------------------------------------------- edmonds-karp / min-cut (REF)

def _flow_setup(inp):
    arcs = _edges(inp)
    if _refused(arcs, True):
        return None
    nodes = _nodes(arcs)
    s, t = inp["source"], inp["sink"]
    if s not in nodes or t not in nodes or s == t:
        return None
    if not all(_whole_nonneg(c) for _, _, c in arcs):
        return None
    return arcs, nodes, s, t


def _min_cut_sides(nodes, arcs, s, t):
    """Every s-t partition (source side contains s, not t): return the minimum cut value
    and all source sides that reach it."""
    others = [n for n in nodes if n != s and n != t]
    best, sides = None, []
    for mask in range(1 << len(others)):
        S = {s} | {others[i] for i in range(len(others)) if (mask >> i) & 1}
        cap = sum(c for u, v, c in arcs if u in S and v not in S)
        if best is None or cap < best:
            best, sides = cap, [S]
        elif cap == best:
            sides.append(S)
    return best, sides


def ek_ref(inp):
    setup = _flow_setup(inp)
    if setup is None:
        return None
    arcs, nodes, s, t = setup
    value, _ = _min_cut_sides(nodes, arcs, s, t)
    return int(value)


def mincut_ref(inp):
    setup = _flow_setup(inp)
    if setup is None:
        return None
    arcs, nodes, s, t = setup
    value, sides = _min_cut_sides(nodes, arcs, s, t)
    # The residual-reachable set of any maximum flow is the smallest min-cut source side:
    # it is contained in every min-cut source side, so it is their intersection.
    R = set(sides[0])
    for S in sides[1:]:
        R &= S
    cut = sorted([u, v] for u, v, _ in arcs if u in R and v not in R)
    return {"value": int(value), "sourceSide": sorted(R), "cutEdges": cut}


# ---------------------------------------------------------------- bipartite-matching (CHECK)

def _max_matching(L, edges):
    Ls = sorted(L)
    nbr = {l: sorted({v if u == l else u for u, v, _ in edges if l in (u, v)}) for l in Ls}
    best = [0]

    def rec(i, used, count):
        if count + (len(Ls) - i) <= best[0]:
            return
        if i == len(Ls):
            best[0] = count
            return
        for r in nbr[Ls[i]]:
            if r not in used:
                rec(i + 1, used | {r}, count + 1)
        rec(i + 1, used, count)

    rec(0, frozenset(), 0)
    return best[0]


def bm_check(inp, res):
    edges = _edges(inp)
    if _refused(edges, False):
        return True if res is None else "refused input must give null"
    nodes = _nodes(edges)
    L = {x.strip() for x in inp["left"].split(",")} - {""}
    L &= set(nodes)
    for u, v, _ in edges:
        if (u in L) == (v in L):
            return True if res is None else "an edge within one side must give null"
    if res is None:
        return "null for a valid bipartite input"
    if not isinstance(res, dict):
        return "result is not an object"
    pairs = res.get("pairs")
    if not isinstance(pairs, list):
        return "pairs is not a list"
    adj = {frozenset((u, v)) for u, v, _ in edges}
    lefts, rights = [], []
    for p in pairs:
        if not (isinstance(p, list) and len(p) == 2):
            return f"bad pair {p}"
        l, r = p
        if l not in L or r not in (set(nodes) - L):
            return f"pair {p} is not [left, right]"
        if frozenset((l, r)) not in adj:
            return f"pair {p} is not an edge"
        lefts.append(l)
        rights.append(r)
    if len(set(lefts)) != len(lefts) or len(set(rights)) != len(rights):
        return "a node appears in two pairs"
    if lefts != sorted(lefts):
        return "pairs are not sorted by left label"
    if res.get("size") != len(pairs):
        return "size differs from the number of pairs"
    best = _max_matching(L, edges)
    if len(pairs) != best:
        return f"matching has {len(pairs)} pairs, maximum is {best}"
    matched = set(lefts) | set(rights)
    for u, v, _ in edges:
        if u not in matched and v not in matched:
            return f"not maximal: edge {u}-{v} has both ends free"
    return True


# ---------------------------------------------------------------- greedy-coloring (CHECK)

def gc_check(inp, res):
    edges = _edges(inp)
    if _refused(edges, False):
        return True if res is None else "refused input must give null"
    nodes = _nodes(edges)
    if not isinstance(res, dict) or not isinstance(res.get("colours"), dict):
        return "result is not an object with colours"
    colours = res["colours"]
    if set(colours) != set(nodes):
        return "colours must map exactly the nodes"
    for c in colours.values():
        if not (_is_num(c) and float(c).is_integer() and c >= 1):
            return f"colour {c} is not a positive whole number"
    for u, v, _ in edges:
        if colours[u] == colours[v]:
            return f"adjacent nodes {u} and {v} share colour {colours[u]}"
    # replay the spec's greedy order
    adj = {n: set() for n in nodes}
    for u, v, _ in edges:
        adj[u].add(v)
        adj[v].add(u)
    col = {}
    for n in nodes:
        taken = {col[m] for m in adj[n] if m in col}
        c = 1
        while c in taken:
            c += 1
        col[n] = c
    count = max(col.values()) if col else 0
    if colours != col:
        return f"colours differ from the greedy order: expected {col}, got {colours}"
    if res.get("count") != count:
        return f"count should be {count}, got {res.get('count')}"
    return True


# ---------------------------------------------------------------- held-karp (REF)

def hk_ref(inp):
    edges = _edges(inp)
    if _refused(edges, False):
        return None
    nodes = _nodes(edges)
    s = inp["start"]
    if s not in nodes or not all(_whole_nonneg(w) for _, _, w in edges):
        return None
    W = {}
    for u, v, w in edges:
        W[(u, v)] = w
        W[(v, u)] = w
    others = [n for n in nodes if n != s]
    best = None
    for perm in itertools.permutations(others):  # every visiting order
        tour = [s] + list(perm) + [s]
        cost, ok = 0, True
        for a, b in zip(tour, tour[1:]):
            if (a, b) not in W:
                ok = False
                break
            cost += W[(a, b)]
        if ok and (best is None or cost < best):
            best = cost
    return None if best is None else int(best)


# ---------------------------------------------------------------- hamiltonian-path (CHECK)

def ham_check(inp, res):
    edges = _edges(inp)
    if not edges or _refused(edges, False):
        return True if res is None else "no nodes or refused input must give null"
    nodes = _nodes(edges)
    E = {frozenset((u, v)) for u, v, _ in edges}
    if res is not None:
        if not isinstance(res, list):
            return "result is not a list"
        if len(res) != len(nodes) or set(res) != set(nodes):
            return "path does not visit every node exactly once"
        for a, b in zip(res, res[1:]):
            if frozenset((a, b)) not in E:
                return f"{a} and {b} are not joined by an edge"
        return True
    for perm in itertools.permutations(nodes):  # exhaustive proof that no path exists
        if all(frozenset((a, b)) in E for a, b in zip(perm, perm[1:])):
            return f"null, but {list(perm)} is a Hamiltonian path"
    return True


# ---------------------------------------------------------------- registry

REF = {
    "tarjan-scc": tarjan_ref,
    "kosaraju": kosaraju_ref,
    "bridges-articulation": bridges_ref,
    "edmonds-karp": ek_ref,
    "min-cut": mincut_ref,
    "held-karp": hk_ref,
}

CHECK = {
    "prim": prim_check,
    "kruskal": kruskal_check,
    "hierholzer": hier_check,
    "bipartite-matching": bm_check,
    "greedy-coloring": gc_check,
    "hamiltonian-path": ham_check,
}

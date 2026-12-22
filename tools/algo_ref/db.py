"""Independent references for site/algos/db.js, written from docs/algo_specs/db.md only.

Each REF[id] takes the parsed input dict and returns the expected result (JSON types).
Where the spec fixes the answer exactly, the reference follows the spec's steps.
"""
import re
from itertools import combinations

_NAME = r"[A-Za-z][A-Za-z0-9_]*"


# ---------------------------------------------------------------- shared helpers

def _names(text):
    """Attribute names separated by spaces or commas."""
    return [t for t in re.split(r"[ ,\t]+", text.strip()) if t]


def _uniq(seq):
    out = []
    for x in seq:
        if x not in out:
            out.append(x)
    return out


def _parse_fds(text):
    """List of (lhs, rhs) with each side de-duplicated in written order."""
    fds = []
    for part in text.split(";"):
        part = part.strip()
        if not part:
            continue
        left, right = part.split("->")
        fds.append((_uniq(_names(left)), _uniq(_names(right))))
    return fds


def closure(X, fds):
    """Attribute closure by fixed point: add the right side of any FD whose left side is inside."""
    cl = set(X)
    changed = True
    while changed:
        changed = False
        for lhs, rhs in fds:
            if all(a in cl for a in lhs):
                for b in rhs:
                    if b not in cl:
                        cl.add(b)
                        changed = True
    return cl


def _table(text):
    """Text table -> (header, rows), duplicate rows dropped (first copy kept). None if malformed."""
    if text.strip() == "":
        return [], []
    parts = [p.strip() for p in text.split(";")]
    header = [h.strip() for h in parts[0].split(",")]
    rows, seen = [], set()
    for p in parts[1:]:
        vals = tuple(v.strip() for v in p.split(","))
        if len(vals) != len(header):
            return None
        if vals in seen:
            continue
        seen.add(vals)
        rows.append(list(vals))
    return header, rows


def _canon(rows):
    """Canonical order: element-by-element, code-unit order, duplicates removed."""
    return [list(r) for r in sorted(set(tuple(r) for r in rows))]


# ---------------------------------------------------------------- joins

def _join_layout(lh, rh):
    shared = [c for c in lh if c in rh]
    li = [lh.index(c) for c in shared]
    ri = [rh.index(c) for c in shared]
    extra = [j for j, c in enumerate(rh) if c not in lh]
    return li, ri, extra


def _nested_loop(lh, lrows, rh, rrows):
    li, ri, extra = _join_layout(lh, rh)
    out = []
    for l in lrows:
        for r in rrows:
            if all(l[a] == r[b] for a, b in zip(li, ri)):
                out.append(l + [r[j] for j in extra])
    return out


def _sort_merge(lh, lrows, rh, rrows):
    li, ri, extra = _join_layout(lh, rh)

    def key_l(row):
        return tuple(row[a] for a in li)

    def key_r(row):
        return tuple(row[b] for b in ri)

    L = sorted(lrows, key=key_l)  # Python's sort is stable: ties keep input order
    R = sorted(rrows, key=key_r)
    out = []
    i = j = 0
    while i < len(L) and j < len(R):
        kl, kr = key_l(L[i]), key_r(R[j])
        if kl < kr:
            i += 1
        elif kl > kr:
            j += 1
        else:
            i2 = i
            while i2 < len(L) and key_l(L[i2]) == kl:
                i2 += 1
            j2 = j
            while j2 < len(R) and key_r(R[j2]) == kr:
                j2 += 1
            for l in L[i:i2]:
                for r in R[j:j2]:
                    out.append(l + [r[k] for k in extra])
            i, j = i2, j2
    return out


def _hash_join(lh, lrows, rh, rrows):
    li, ri, extra = _join_layout(lh, rh)
    buckets = {}
    for r in rrows:  # build on the right side, rows kept in input order
        key = ",".join(r[b] for b in ri)
        buckets.setdefault(key, []).append(r)
    out = []
    for l in lrows:  # probe with the left side in input order
        key = ",".join(l[a] for a in li)
        for r in buckets.get(key, []):
            out.append(l + [r[j] for j in extra])
    return out


def _joined(inp, method):
    left = _table(inp["left"])
    right = _table(inp["right"])
    if left is None or right is None:
        return None
    lh, lrows = left
    rh, rrows = right
    cols = lh + [c for c in rh if c not in lh]
    return {"columns": cols, "rows": _canon(method(lh, lrows, rh, rrows))}


def nested_loop_join(inp):
    return _joined(inp, _nested_loop)


def sort_merge_join(inp):
    return _joined(inp, _sort_merge)


def hash_join(inp):
    return _joined(inp, _hash_join)


# ---------------------------------------------------------------- B+ tree

class _Leaf:
    def __init__(self):
        self.keys = []
        self.next = None


class _Inner:
    def __init__(self):
        self.keys = []
        self.children = []


def _bp_insert(node, k, M):
    """Insert k below node. Returns None, or (separator, new right node) when node splits."""
    if isinstance(node, _Leaf):
        if k in node.keys:
            return None
        node.keys = sorted(node.keys + [k])
        if len(node.keys) <= M:
            return None
        n = len(node.keys)
        half = (n + 1) // 2  # ceil(n / 2) keys stay left
        right = _Leaf()
        right.keys = node.keys[half:]
        node.keys = node.keys[:half]
        right.next = node.next  # new leaf takes over the old right link
        node.next = right
        return right.keys[0], right  # separator copied up
    i = sum(1 for s in node.keys if s <= k)  # child number = count of keys <= k
    up = _bp_insert(node.children[i], k, M)
    if up is None:
        return None
    sep, rnode = up
    node.keys.insert(i, sep)
    node.children.insert(i + 1, rnode)
    if len(node.keys) <= M:
        return None
    n = len(node.keys)
    m = n // 2
    moved = node.keys[m]  # moves up, kept in neither half
    right = _Inner()
    right.keys = node.keys[m + 1:]
    right.children = node.children[m + 1:]
    node.keys = node.keys[:m]
    node.children = node.children[:m + 1]
    return moved, right


def _bp_build(keys, M):
    root = None
    for k in keys:
        if root is None:
            root = _Leaf()
            root.keys = [k]
            continue
        up = _bp_insert(root, k, M)
        if up is not None:
            sep, right = up
            new_root = _Inner()
            new_root.keys = [sep]
            new_root.children = [root, right]
            root = new_root
    return root


def _bp_leaves(node):
    if isinstance(node, _Leaf):
        return [node]
    out = []
    for c in node.children:
        out.extend(_bp_leaves(c))
    return out


def _bp_json(node):
    if isinstance(node, _Leaf):
        return {"keys": list(node.keys), "children": None}
    return {"keys": list(node.keys), "children": [_bp_json(c) for c in node.children]}


def _bp_height(root):
    h, node = 0, root
    while node is not None:
        h += 1
        node = None if isinstance(node, _Leaf) else node.children[0]
    return h


def bplus_insert(inp):
    root = _bp_build(inp["keys"], inp["maxKeys"])
    if root is None:
        return {"height": 0, "tree": None, "leafChain": []}
    chain = []
    leaf = _bp_leaves(root)[0]
    while leaf is not None:
        chain.append(list(leaf.keys))
        leaf = leaf.next
    return {"height": _bp_height(root), "tree": _bp_json(root), "leafChain": chain}


def bplus_range(inp):
    lo, hi = inp["lo"], inp["hi"]
    root = _bp_build(inp["keys"], inp["maxKeys"])
    if root is None or lo > hi:
        return {"keys": [], "leavesRead": 0}
    leaves = _bp_leaves(root)  # leaves in order, found by tree walk (not by links)
    node = root
    while isinstance(node, _Inner):
        node = node.children[sum(1 for s in node.keys if s <= lo)]
    start = next(i for i, lf in enumerate(leaves) if lf is node)
    stop = len(leaves) - 1  # scan ends at the first leaf holding a key above hi, or the last leaf
    for i in range(start, len(leaves)):
        if max(leaves[i].keys) > hi:
            stop = i
            break
    found = sorted({k for k in inp["keys"] if lo <= k <= hi})
    return {"keys": found, "leavesRead": stop - start + 1}


# ---------------------------------------------------------------- extendible hashing

class _Bucket:
    def __init__(self, ld, number):
        self.ld = ld
        self.number = number
        self.keys = []


def extendible_hashing(inp):
    cap = inp["capacity"]
    buckets = [_Bucket(0, 0)]
    d = 0
    directory = [buckets[0]]
    for k in inp["keys"]:
        if any(k in b.keys for b in buckets):
            continue
        while True:
            b = directory[k % (1 << d)]
            if len(b.keys) < cap:
                b.keys = sorted(b.keys + [k])
                break
            if b.ld == d:
                directory = directory + directory  # entry j + 2^d copies entry j
                d += 1
            nb = _Bucket(b.ld + 1, len(buckets))
            buckets.append(nb)
            b.ld = nb.ld
            t = nb.ld - 1
            nb.keys = [x for x in b.keys if ((x >> t) & 1)]
            b.keys = [x for x in b.keys if not ((x >> t) & 1)]
            for j in range(len(directory)):
                if directory[j] is b and ((j >> t) & 1):
                    directory[j] = nb
    return {
        "globalDepth": d,
        "buckets": [{"localDepth": b.ld, "keys": list(b.keys)} for b in buckets],
        "directory": [b.number for b in directory],
    }


# ---------------------------------------------------------------- external sort

def _merge_runs(group):
    pos = [0] * len(group)
    out = []
    while True:
        best = None
        for idx, run in enumerate(group):
            if pos[idx] < len(run):
                if best is None or run[pos[idx]] < group[best][pos[best]]:
                    best = idx  # strict <: on a tie the earlier run keeps the output
        if best is None:
            break
        out.append(group[best][pos[best]])
        pos[best] += 1
    return out


def external_sort(inp):
    data = list(inp["data"])
    B = inp["buffer"]
    k = inp["fanIn"]
    runs = [sorted(data[i:i + B]) for i in range(0, len(data), B)]
    r0 = len(runs)
    passes = 0
    while len(runs) > 1:
        nxt = []
        for g in range(0, len(runs), k):
            group = runs[g:g + k]
            nxt.append(group[0] if len(group) == 1 else _merge_runs(group))
        runs = nxt
        passes += 1
    return {"runs": r0, "passes": passes, "sorted": runs[0] if runs else []}


# ---------------------------------------------------------------- relational algebra

def algebra_eval(inp):
    op = inp["op"]
    tab = _table(inp["rel"])
    if tab is None:
        return None
    h, rows = tab
    if op == "select":
        m = re.fullmatch(r"\s*(" + _NAME + r")\s*=\s*(.*?)\s*", inp["arg"])
        if m is None or m.group(1) not in h:
            return None
        ai = h.index(m.group(1))
        val = m.group(2)
        if val in h:
            bi = h.index(val)
            keep = [r for r in rows if r[ai] == r[bi]]
        else:
            keep = [r for r in rows if r[ai] == val]
        return {"columns": list(h), "rows": _canon(keep)}
    if op == "project":
        names = [t for t in re.split(r"[,\s]+", inp["arg"].strip()) if t]
        if any(x not in h for x in names):
            return None
        idx = [h.index(x) for x in names]
        return {"columns": names, "rows": _canon([[r[i] for i in idx] for r in rows])}
    if op == "join":
        return _joined({"left": inp["rel"], "right": inp["rel2"]}, _nested_loop)
    return None


# ---------------------------------------------------------------- functional dependencies

def attribute_closure(inp):
    cl = closure(_names(inp["attrs"]), _parse_fds(inp["fds"]))
    return " ".join(sorted(cl))


def _candidate_keys(attrs, fds):
    """Minimal superkeys by brute force over attribute subsets, sorted by (size, string)."""
    full = set(attrs)

    def superkey(S):
        return full <= closure(S, fds)

    found = []
    for size in range(1, len(attrs) + 1):
        for S in combinations(attrs, size):
            if superkey(S) and all(not superkey([x for x in S if x != a]) for a in S):
                found.append(" ".join(sorted(S)))
    return sorted(found, key=lambda s: (len(s.split()), s))


def candidate_keys(inp):
    attrs = _uniq(_names(inp["attrs"]))
    return _candidate_keys(attrs, _parse_fds(inp["fds"]))


def _min_cover_work(fds):
    """Working list [[lhs, A], ...] after the spec's steps 1 to 3 (working-list order)."""
    W = []
    for lhs, rhs in fds:  # step 1
        for a in rhs:
            W.append([list(lhs), a])
    for e in W:  # step 2: drop extraneous left attributes
        for a in list(e[0]):
            if len(e[0]) == 1:
                break
            rest = [x for x in e[0] if x != a]
            if e[1] in closure(rest, [(w[0], [w[1]]) for w in W]):
                e[0] = rest
    i = 0  # step 3: drop redundant entries
    while i < len(W):
        others = [(w[0], [w[1]]) for j, w in enumerate(W) if j != i]
        if W[i][1] in closure(W[i][0], others):
            del W[i]
        else:
            i += 1
    return W


def minimal_cover(inp):
    W = _min_cover_work(_parse_fds(inp["fds"]))
    return sorted({" ".join(sorted(lhs)) + " -> " + a for lhs, a in W})


def _is_superkey(S, R, fds):
    return R <= closure(S, fds)


def _bcnf_violation(R, fds):
    """Return (X, Y) for the chosen violation in relation R (a set), or None."""
    for lhs, _rhs in fds:
        if not set(lhs) <= R:
            continue
        if _is_superkey(lhs, R, fds):
            continue
        Y = (closure(lhs, fds) & R) - set(lhs)
        if Y:
            return sorted(set(lhs)), sorted(Y)
    Rs = sorted(R)
    for size in range(1, len(Rs)):
        for X in combinations(Rs, size):
            if _is_superkey(X, R, fds):
                continue
            Y = (closure(X, fds) & R) - set(X)
            if Y:
                return list(X), sorted(Y)
    return None


def bcnf_decompose(inp):
    attrs = _uniq(_names(inp["attrs"]))
    fds = _parse_fds(inp["fds"])
    out = []

    def split(R):
        v = _bcnf_violation(R, fds)
        if v is None:
            out.append(sorted(R))
            return
        X, Y = v
        split(set(X) | set(Y))  # left relation first, fully
        split(R - set(Y))

    split(set(attrs))
    return sorted(out)


def synthesis_3nf(inp):
    attrs = _uniq(_names(inp["attrs"]))
    fds = _parse_fds(inp["fds"])
    G = _min_cover_work(fds)  # step 1
    schemes = []
    for lhs, a in G:  # step 2
        S = sorted(set(lhs) | {a})
        if any(set(S) <= set(T) for T in schemes):
            continue
        schemes.append(S)
    K = _candidate_keys(attrs, fds)[0].split()  # step 3
    if not any(set(K) <= set(T) for T in schemes):
        schemes.append(K)
    i = 0  # step 4
    while i < len(schemes):
        Si = set(schemes[i])
        dominated = any(
            j != i and Si <= set(Sj) and (Si < set(Sj) or (Si == set(Sj) and j < i))
            for j, Sj in enumerate(schemes)
        )
        if dominated:
            del schemes[i]
        else:
            i += 1
    return sorted(sorted(S) for S in schemes)


def lossless_chase(inp):
    attrs = _uniq(_names(inp["attrs"]))
    fds = _parse_fds(inp["fds"])
    ptext = inp["parts"].strip()
    parts = [] if ptext == "" else [set(_names(p)) for p in ptext.split(";")]
    n = len(parts)
    T = [[("a" + A) if A in parts[r] else ("b" + str(r + 1) + A) for A in attrs]
         for r in range(n)]
    changed = True
    while changed:
        changed = False
        for lhs, rhs in fds:
            cl = [attrs.index(x) for x in lhs]
            for r in range(n):
                for s in range(r + 1, n):
                    if not all(T[r][c] == T[s][c] for c in cl):
                        continue
                    for B in rhs:
                        c = attrs.index(B)
                        if T[r][c] == T[s][c]:
                            continue
                        if T[s][c] == "a" + B:
                            keep, drop = T[s][c], T[r][c]
                        else:
                            keep, drop = T[r][c], T[s][c]
                        for rr in range(n):
                            if T[rr][c] == drop:
                                T[rr][c] = keep
                        changed = True
    return any(all(T[r][c] == "a" + A for c, A in enumerate(attrs)) for r in range(n))


REF = {
    "bplus-insert": bplus_insert,
    "bplus-range": bplus_range,
    "extendible-hashing": extendible_hashing,
    "nested-loop-join": nested_loop_join,
    "sort-merge-join": sort_merge_join,
    "hash-join": hash_join,
    "external-sort": external_sort,
    "algebra-eval": algebra_eval,
    "attribute-closure": attribute_closure,
    "candidate-keys": candidate_keys,
    "minimal-cover": minimal_cover,
    "bcnf-decompose": bcnf_decompose,
    "lossless-chase": lossless_chase,
    "synthesis-3nf": synthesis_3nf,
}

CHECK = {}

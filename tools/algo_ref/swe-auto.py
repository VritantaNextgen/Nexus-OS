"""Independent references for the swe-auto group (site/algos/swe-auto.js).

Written from docs/algo_specs/swe-auto.md alone. Results are unique under the spec's tie rules,
so each algorithm is a REF (exact match). Where a second method is cheap, it is used as an
assertion inside the reference (for example the LCS length in line-diff).
"""
import heapq
import math
import re


def round4(x):
    # the spec's rounding, written exactly as it says for Python
    return math.floor(x * 1e4 + 0.5) / 1e4


def lines_of(text):
    return [] if text == "" else text.split("|")


def words_of(text):
    return text.strip().split()


# ---------------------------------------------------------------- line-diff

def _lcs_table(a, b):
    n, m = len(a), len(b)
    L = [[0] * (m + 1) for _ in range(n + 1)]
    for i in range(n - 1, -1, -1):
        for j in range(m - 1, -1, -1):
            if a[i] == b[j]:
                L[i][j] = L[i + 1][j + 1] + 1
            else:
                L[i][j] = max(L[i + 1][j], L[i][j + 1])
    return L


def _lcs_length_forward(a, b):
    # independent second method: forward rolling row over prefixes
    prev = [0] * (len(b) + 1)
    for x in a:
        cur = [0]
        for j, y in enumerate(b):
            cur.append(prev[j] + 1 if x == y else max(prev[j + 1], cur[j]))
        prev = cur
    return prev[-1]


def line_diff(inp):
    a, b = lines_of(inp["oldText"]), lines_of(inp["newText"])
    n, m = len(a), len(b)
    L = _lcs_table(a, b)
    script = []
    i = j = 0
    while i < n or j < m:
        if i < n and j < m and a[i] == b[j]:
            script.append(["keep", a[i]])
            i += 1
            j += 1
        elif i < n and (j == m or L[i + 1][j] >= L[i][j + 1]):
            script.append(["del", a[i]])
            i += 1
        else:
            script.append(["add", b[j]])
            j += 1
    # the script must rebuild both texts and keep a shortest (LCS-length) common part
    kept = [t for op, t in script if op == "keep"]
    old_back = [t for op, t in script if op in ("keep", "del")]
    new_back = [t for op, t in script if op in ("keep", "add")]
    assert old_back == a and new_back == b, "script does not rebuild the inputs"
    assert len(kept) == _lcs_length_forward(a, b) == L[0][0], "script is not a shortest LCS script"
    removed = sum(1 for op, _ in script if op == "del")
    added = sum(1 for op, _ in script if op == "add")
    return {"script": script, "removed": removed, "added": added}


# ---------------------------------------------------------------- three-way-merge

def _match(base, side):
    """map[i] = index in side of base line i if kept by the LCS walk (same tie rule), else -1."""
    n, m = len(base), len(side)
    L = _lcs_table(base, side)
    out = [-1] * n
    i = j = 0
    while i < n or j < m:
        if i < n and j < m and base[i] == side[j]:
            out[i] = j
            i += 1
            j += 1
        elif i < n and (j == m or L[i + 1][j] >= L[i][j + 1]):
            i += 1
        else:
            j += 1
    return out


def three_way_merge(inp):
    base = lines_of(inp["base"])
    ours = lines_of(inp["ours"])
    theirs = lines_of(inp["theirs"])
    mo = _match(base, ours)
    mt = _match(base, theirs)
    anchors = [i for i in range(len(base)) if mo[i] >= 0 and mt[i] >= 0]
    out = []
    conflicts = 0

    def resolve(Bg, Og, Tg):
        nonlocal conflicts
        if Og == Tg:
            out.extend(Og)
        elif Og == Bg:
            out.extend(Tg)
        elif Tg == Bg:
            out.extend(Og)
        else:
            conflicts += 1
            out.append("<<<<<<< ours")
            out.extend(Og)
            out.append("||||||| base")
            out.extend(Bg)
            out.append("=======")
            out.extend(Tg)
            out.append(">>>>>>> theirs")

    pb, po, pt = -1, -1, -1
    for a in anchors:
        resolve(base[pb + 1:a], ours[po + 1:mo[a]], theirs[pt + 1:mt[a]])
        out.append(base[a])
        pb, po, pt = a, mo[a], mt[a]
    resolve(base[pb + 1:], ours[po + 1:], theirs[pt + 1:])
    return {"lines": out, "conflicts": conflicts}


# ---------------------------------------------------------------- semver-sort

_SEMVER_SPLIT = re.compile(r"[\s,]+")


def _parse_semver(v):
    main, _, _build = v.partition("+")  # build metadata is ignored for precedence
    core, dash, pre = main.partition("-")
    parts = core.split(".")
    nums = [int(p) for p in parts]
    return nums, (pre.split(".") if dash else None)


def _is_digits(s):
    return re.fullmatch(r"[0-9]+", s) is not None


def _cmp_pre(pa, pb):
    for x, y in zip(pa, pb):
        dx, dy = _is_digits(x), _is_digits(y)
        if dx and dy:
            if int(x) != int(y):
                return -1 if int(x) < int(y) else 1
        elif dx != dy:
            return -1 if dx else 1  # numeric identifier is lower
        else:
            if x != y:
                return -1 if x < y else 1
    if len(pa) != len(pb):
        return -1 if len(pa) < len(pb) else 1
    return 0


def semver_cmp(a, b):
    na, pa = _parse_semver(a)
    nb, pb = _parse_semver(b)
    if na != nb:
        return -1 if na < nb else 1
    if pa is None and pb is None:
        return 0
    if pa is None:
        return 1
    if pb is None:
        return -1
    return _cmp_pre(pa, pb)


def semver_sort(inp):
    items = [s for s in _SEMVER_SPLIT.split(inp["versions"].strip()) if s != ""]
    a = list(items)
    for i in range(1, len(a)):
        key = a[i]
        j = i - 1
        while j >= 0 and semver_cmp(a[j], key) > 0:
            a[j + 1] = a[j]
            j -= 1
        a[j + 1] = key
    return {"sorted": a, "latest": a[-1] if a else None}


# ---------------------------------------------------------------- dependency-resolution

def dependency_resolution(inp):
    arrows = set()
    for u, v, _w in inp["edges"]:
        arrows.add((u, v))
    names = sorted({x for e in arrows for x in e})
    indeg = {x: 0 for x in names}
    out_of = {x: [] for x in names}
    for u, v in arrows:
        indeg[v] += 1
        out_of[u].append(v)
    # Kahn with a heap (always the smallest ready name)
    heap = [x for x in names if indeg[x] == 0]
    heapq.heapify(heap)
    order = []
    while heap:
        u = heapq.heappop(heap)
        order.append(u)
        for v in out_of[u]:
            indeg[v] -= 1
            if indeg[v] == 0:
                heapq.heappush(heap, v)
    stuck = sorted(x for x in names if x not in set(order))
    return {"order": order if not stuck else None, "stuck": stuck}


# ---------------------------------------------------------------- round-robin-lb

def round_robin_lb(inp):
    method = inp["method"]
    servers = words_of(inp["servers"])
    weights = inp["weights"]
    requests = inp["requests"]
    hold = inp["hold"]
    n = len(servers)
    if requests > 0 and n == 0:
        raise ValueError("no servers")
    if len(weights) != n:
        raise ValueError("weights must match servers")
    total = sum(weights)
    counts = [0] * n
    assigned = []
    cur = [0] * n
    open_ = [0] * n
    closings = {}  # step -> servers whose connection closes at that step
    for k in range(requests):
        if method == "rr":
            chosen = k % n
        elif method == "wrr":
            for s in range(n):
                cur[s] += weights[s]
            chosen = 0
            for s in range(1, n):
                if cur[s] > cur[chosen]:
                    chosen = s
            cur[chosen] -= total
        elif method == "least":
            for s in closings.pop(k, []):
                open_[s] -= 1
            chosen = 0
            for s in range(1, n):
                if open_[s] < open_[chosen]:
                    chosen = s
            open_[chosen] += 1
            closings.setdefault(k + hold, []).append(chosen)
        else:
            raise ValueError("unknown method")
        counts[chosen] += 1
        assigned.append(servers[chosen])
    return {"assigned": assigned, "counts": counts}


# ---------------------------------------------------------------- cache-aside

def cache_aside(inp):
    ops = inp["ops"]
    ttl = inp["ttl"]
    now = 0
    db = {}
    cache = {}  # key -> (value, expires)
    reads, trace = [], []
    hits = misses = 0
    text = ops.strip()
    items = [] if text == "" else [o.strip() for o in ops.split(",")]
    for op in items:
        tok = op.split()
        if len(tok) == 2 and tok[0] == "r":
            k = tok[1]
            if k in cache and now < cache[k][1]:
                v = cache[k][0]
                trace.append("hit")
                hits += 1
            else:
                trace.append("miss")
                misses += 1
                v = db.get(k)
                if v is not None:
                    cache[k] = (v, now + ttl)
            reads.append(v)
        elif len(tok) == 3 and tok[0] == "w" and _is_digits(tok[2]):
            db[tok[1]] = int(tok[2])
            cache.pop(tok[1], None)
        elif len(tok) == 2 and tok[0] == "t" and _is_digits(tok[1]):
            now += int(tok[1])
        else:
            raise ValueError("bad operation")
    return {"reads": reads, "trace": trace, "hits": hits, "misses": misses}


# ---------------------------------------------------------------- retry-backoff

def retry_backoff(inp):
    seed, attempts, base, cap = inp["seed"], inp["attempts"], inp["base"], inp["cap"]
    s = seed if seed != 0 else 1
    waits = []
    total = 0
    for k in range(attempts):
        s = (s ^ (s << 13)) & 0xFFFFFFFF
        s = s ^ (s >> 17)
        s = (s ^ (s << 5)) & 0xFFFFFFFF
        u = s / 2 ** 32
        delay = min(cap, base * 2 ** k)
        wait = math.floor(delay * (0.5 + 0.5 * u))
        waits.append(wait)
        total += wait
    return {"waits": waits, "total": total}


# ---------------------------------------------------------------- kmeans

def kmeans(inp):
    flat = inp["pts"]
    pts = [(flat[i], flat[i + 1]) for i in range(0, len(flat), 2)]
    k, iters = inp["k"], inp["iters"]
    n = len(pts)
    if k > n:
        return None
    cent = [(float(pts[i][0]), float(pts[i][1])) for i in range(k)]

    def nearest(p):
        best, bi = None, 0
        for ci, c in enumerate(cent):
            dx = p[0] - c[0]
            dy = p[1] - c[1]
            d = dx * dx + dy * dy
            if best is None or d < best:
                best, bi = d, ci
        return bi

    for _ in range(iters):
        labels = [nearest(p) for p in pts]
        for ci in range(k):
            members = [pts[i] for i in range(n) if labels[i] == ci]
            if members:
                sx = 0.0
                sy = 0.0
                for mx, my in members:
                    sx += mx
                    sy += my
                cnt = len(members)
                cent[ci] = (sx / cnt, sy / cnt)
    labels = [nearest(p) for p in pts]
    return {"centres": [[round4(x), round4(y)] for x, y in cent], "labels": labels}


# ---------------------------------------------------------------- linear-regression-gd

def linear_regression_gd(inp):
    xs, ys = inp["xs"], inp["ys"]
    n = len(xs)
    if n == 0:
        return None
    lr = inp["rate"] / 100
    w = 0.0
    b = 0.0
    for _ in range(inp["iters"]):
        gw = 0.0
        gb = 0.0
        for i in range(n):
            e = (w * xs[i] + b) - ys[i]
            gw += e * xs[i]
            gb += e
        dw = (2 / n) * gw
        db = (2 / n) * gb
        w = w - lr * dw
        b = b - lr * db
    s = 0.0
    for i in range(n):
        e = (w * xs[i] + b) - ys[i]
        s += e * e
    m = s / n
    return {"w": round4(w), "b": round4(b), "mse": round4(m)}


# ---------------------------------------------------------------- knn

def knn(inp):
    flat = inp["pts"]
    n = len(flat) // 2
    labs = words_of(inp["labs"])
    if len(labs) != n:
        raise ValueError("label count mismatch")
    qx, qy = inp["query"]
    k = inp["k"]
    if n == 0:
        return {"label": None, "neighbours": []}
    d = []
    for i in range(n):
        dx = flat[2 * i] - qx
        dy = flat[2 * i + 1] - qy
        d.append(dx * dx + dy * dy)
    order = sorted(range(n), key=lambda i: (d[i], i))
    nb = order[:min(k, n)]
    counts = {}
    for i in nb:
        counts[labs[i]] = counts.get(labs[i], 0) + 1
    winner = labs[nb[0]]
    for i in nb:
        if counts[labs[i]] > counts[winner]:
            winner = labs[i]
    return {"label": winner, "neighbours": nb}


# ---------------------------------------------------------------- perceptron

def perceptron(inp):
    flat = inp["pts"]
    n = len(flat) // 2
    ys = inp["ys"]
    if len(ys) != n:
        raise ValueError("label count mismatch")
    w0 = w1 = 0
    b = 0
    updates = 0
    converged = False
    for _ in range(inp["epochs"]):
        mistakes = 0
        for i in range(n):
            x, y = flat[2 * i], flat[2 * i + 1]
            t = 1 if ys[i] == 1 else -1
            score = w0 * x + w1 * y + b
            pred = 1 if score >= 0 else -1
            if pred != t:
                w0 = w0 + t * x
                w1 = w1 + t * y
                b = b + t
                updates += 1
                mistakes += 1
        converged = mistakes == 0
        if converged:
            break
    return {"w": [w0, w1], "b": b, "updates": updates, "converged": converged}


# ---------------------------------------------------------------- decision-tree-gini

def decision_tree_gini(inp):
    flat = inp["feat"]
    ys = inp["ys"]
    n = len(flat) // 2
    if len(ys) != n:
        raise ValueError("label count mismatch")
    feats = [(flat[2 * i], flat[2 * i + 1]) for i in range(n)]

    def majority(idx):
        ones = sum(1 for i in idx if ys[i] == 1)
        zeros = len(idx) - ones
        return 1 if ones > zeros else 0

    def build(idx, depth):
        if not idx:
            return {"leaf": None}
        labels = {ys[i] for i in idx}
        if len(labels) == 1:
            return {"leaf": labels.pop()}
        if depth == 0:
            return {"leaf": majority(idx)}
        best = None  # (N, D, f, t, left, right)
        for f in (0, 1):
            vals = sorted({feats[i][f] for i in idx})
            for a, b in zip(vals, vals[1:]):
                t = (a + b) / 2
                left = [i for i in idx if feats[i][f] <= t]
                right = [i for i in idx if feats[i][f] > t]
                if not left or not right:
                    continue

                def pq(group):
                    z = sum(1 for i in group if ys[i] == 0)
                    o = len(group) - z
                    return z * z + o * o

                L, R = len(left), len(right)
                N = pq(left) * R + pq(right) * L
                D = L * R
                if best is None or N * best[1] > best[0] * D:
                    best = (N, D, f, t, left, right)
        if best is None:
            return {"leaf": majority(idx)}
        _, _, f, t, left, right = best
        return {
            "feature": f,
            "threshold": t,
            "left": build(left, depth - 1),
            "right": build(right, depth - 1),
        }

    return build(list(range(n)), inp["depth"])


# ---------------------------------------------------------------- naive-bayes

def naive_bayes(inp):
    docs = [] if inp["train"].strip() == "" else inp["train"].split("|")
    doc_words = [words_of(d) for d in docs]
    labs = words_of(inp["labs"])
    N = len(docs)
    if len(labs) != N:
        raise ValueError("label count mismatch")
    if N == 0:
        return {"label": None, "scores": []}
    vocab = {w for ws in doc_words for w in ws}
    V = len(vocab)
    classes = sorted(set(labs))
    query = words_of(inp["query"])
    scores = []
    for c in classes:
        members = [doc_words[i] for i in range(N) if labs[i] == c]
        prior = len(members) / N
        total = sum(len(ws) for ws in members)
        counts = {}
        for ws in members:
            for w in ws:
                counts[w] = counts.get(w, 0) + 1
        s = math.log(prior)
        for w in query:
            if w not in vocab:
                continue
            s = s + math.log((counts.get(w, 0) + 1) / (total + V))
        scores.append([c, round4(s)])
    best = None
    label = None
    for c, sc in scores:
        if best is None or sc > best:
            best, label = sc, c
    return {"label": label, "scores": scores}


# ---------------------------------------------------------------- confusion-matrix

def confusion_matrix(inp):
    truth = words_of(inp["truth"])
    pred = words_of(inp["pred"])
    if len(truth) != len(pred):
        raise ValueError("length mismatch")
    pw = words_of(inp["pos"])
    pos = pw[0] if pw else None
    labels = sorted(set(truth) | set(pred))
    idx = {lab: i for i, lab in enumerate(labels)}
    matrix = [[0] * len(labels) for _ in labels]
    tp = fp = fn = tn = 0
    for t, p in zip(truth, pred):
        matrix[idx[t]][idx[p]] += 1
        if t == pos and p == pos:
            tp += 1
        elif t != pos and p == pos:
            fp += 1
        elif t == pos and p != pos:
            fn += 1
        else:
            tn += 1
    precision = round4(tp / (tp + fp)) if tp + fp > 0 else None
    recall = round4(tp / (tp + fn)) if tp + fn > 0 else None
    f1 = round4((2 * tp) / (2 * tp + fp + fn)) if 2 * tp + fp + fn > 0 else None
    return {
        "labels": labels,
        "matrix": matrix,
        "tp": tp,
        "fp": fp,
        "fn": fn,
        "tn": tn,
        "precision": precision,
        "recall": recall,
        "f1": f1,
    }


REF = {
    "line-diff": line_diff,
    "three-way-merge": three_way_merge,
    "semver-sort": semver_sort,
    "dependency-resolution": dependency_resolution,
    "round-robin-lb": round_robin_lb,
    "cache-aside": cache_aside,
    "retry-backoff": retry_backoff,
    "kmeans": kmeans,
    "linear-regression-gd": linear_regression_gd,
    "knn": knn,
    "perceptron": perceptron,
    "decision-tree-gini": decision_tree_gini,
    "naive-bayes": naive_bayes,
    "confusion-matrix": confusion_matrix,
}

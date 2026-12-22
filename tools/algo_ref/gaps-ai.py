"""Independent references for the gaps-ai group, written from docs/algo_specs/gaps-ai.md only.

Every sum is an explicit loop (Python's built-in sum() is compensated in recent versions,
which would differ from the spec's plain accumulation). Rounding is R4 at the end only.
Malformed input raises ValueError.
"""
import math


def R4(x):
    v = x * 10000
    f = math.floor(v)
    return (f + 1 if v - f >= 0.5 else f) / 10000


def _sigma(z):
    try:
        return 1 / (1 + math.exp(-z))
    except OverflowError:
        # exp(-z) overflows only when z is very negative, where sigma(z) is 0 in IEEE arithmetic
        return 0.0


def _pieces(text):
    out = []
    for piece in text.split(";"):
        piece = piece.strip()
        if piece:
            out.append(piece)
    return out


def _rows_of_numbers(text):
    return [[float(tok) for tok in piece.split()] for piece in _pieces(text)]


def _sum(values):
    acc = 0.0
    for v in values:
        acc += v
    return acc


# ---------------------------------------------------------------- logistic-regression

def logistic_regression(inp):
    samples = []
    for row in _rows_of_numbers(inp["data"]):
        if len(row) != 2:
            raise ValueError("logistic sample needs x y")
        x, y = row
        if y != 0.0 and y != 1.0:
            raise ValueError("label must be 0 or 1")
        samples.append((x, y))
    w = float(inp["init"][0])
    b = float(inp["init"][1])
    rate = float(inp["lr"][0])
    epochs = int(inp["epochs"])
    n = len(samples)
    if n == 0:
        return {"w": R4(float(inp["init"][0])), "b": R4(float(inp["init"][1])), "losses": []}
    losses = []
    for _ in range(epochs):
        loss_sum = 0.0
        gw_sum = 0.0
        gb_sum = 0.0
        for x, y in samples:
            z = w * x + b
            p = _sigma(z)
            pc = min(1 - 1e-12, max(1e-12, p))
            loss_sum += -(y * math.log(pc) + (1 - y) * math.log(1 - pc))
            gw_sum += (p - y) * x
            gb_sum += (p - y)
        losses.append(loss_sum / n)
        gw = gw_sum / n
        gb = gb_sum / n
        w, b = w - rate * gw, b - rate * gb
    return {"w": R4(w), "b": R4(b), "losses": [R4(L) for L in losses]}


# ---------------------------------------------------------------- one-hot-encoding

def one_hot_encoding(inp):
    items = [piece.strip() for piece in inp["values"].split(",")]
    items = [it for it in items if it]
    categories = []
    for it in items:
        if it not in categories:
            categories.append(it)
    rows = [[1 if cat == it else 0 for cat in categories] for it in items]
    return {"categories": categories, "rows": rows}


# ---------------------------------------------------------------- k-fold-split

def k_fold_split(inp):
    n = int(inp["n"])
    k = int(inp["k"])
    test_size = int(inp["testSize"])
    m = n - test_size
    if m < k:
        raise ValueError("pool smaller than k")
    base = m // k
    extra = m % k
    folds = []
    start = 0
    for f in range(k):
        size = base + 1 if f < extra else base
        folds.append(list(range(start, start + size)))
        start += size
    test = list(range(m, n))
    return {"test": test, "folds": folds}


# ---------------------------------------------------------------- backprop

def backprop(inp):
    samples = []
    for row in _rows_of_numbers(inp["data"]):
        if len(row) != 3:
            raise ValueError("backprop sample needs x1 x2 t")
        x1, x2, t = row
        if not (0.0 <= t <= 1.0):
            raise ValueError("target must be between 0 and 1")
        samples.append((x1, x2, t))
    w = [float(v) for v in inp["w0"]]
    if len(w) != 6:
        raise ValueError("w0 needs 6 numbers")
    rate = float(inp["lr"][0])
    epochs = int(inp["epochs"])
    if not samples or epochs == 0:
        return {"weights": [R4(v) for v in w], "losses": []}
    losses = []
    for _ in range(epochs):
        for x1, x2, t in samples:
            w11, w12, w21, w22, v1, v2 = w
            z1 = w11 * x1 + w12 * x2
            h1 = _sigma(z1)
            z2 = w21 * x1 + w22 * x2
            h2 = _sigma(z2)
            zo = v1 * h1 + v2 * h2
            o = _sigma(zo)
            losses.append(0.5 * ((o - t) * (o - t)))
            d_out = (o - t) * o * (1 - o)
            d1 = d_out * v1 * h1 * (1 - h1)
            d2 = d_out * v2 * h2 * (1 - h2)
            g = [d1 * x1, d1 * x2, d2 * x1, d2 * x2, d_out * h1, d_out * h2]
            w = [w[i] - rate * g[i] for i in range(6)]
    return {"weights": [R4(v) for v in w], "losses": [R4(L) for L in losses]}


# ---------------------------------------------------------------- roc-auc

def roc_auc(inp):
    items = []
    for piece in _pieces(inp["items"]):
        toks = piece.split()
        if len(toks) != 2:
            raise ValueError("item needs score label")
        score = float(toks[0])
        label = float(toks[1])
        if label != 0.0 and label != 1.0:
            raise ValueError("label must be 0 or 1")
        items.append((score, int(label)))
    P = sum(1 for _, lab in items if lab == 1)
    N = sum(1 for _, lab in items if lab == 0)
    if P == 0 or N == 0:
        return {"auc": None, "points": []}
    pos_at = {}
    neg_at = {}
    for score, lab in items:
        bucket = pos_at if lab == 1 else neg_at
        bucket[score] = bucket.get(score, 0) + 1
    distinct = sorted(set(score for score, _ in items), reverse=True)
    TP = 0
    FP = 0
    points = [(0.0, 0.0)]
    for score in distinct:
        TP += pos_at.get(score, 0)
        FP += neg_at.get(score, 0)
        points.append((FP / N, TP / P))
    auc = 0.0
    for i in range(1, len(points)):
        x0, y0 = points[i - 1]
        x1, y1 = points[i]
        auc += (x1 - x0) * (y1 + y0) / 2
    return {"auc": R4(auc), "points": [[R4(x), R4(y)] for x, y in points]}


# ---------------------------------------------------------------- softmax-cross-entropy

def softmax_cross_entropy(inp):
    logits = [float(v) for v in inp["logits"]]
    if not (1 <= len(logits) <= 6):
        raise ValueError("1 to 6 logits")
    target = int(inp["target"])
    if not (0 <= target < len(logits)):
        raise ValueError("target out of range")
    m = max(logits)
    shifted = [v - m for v in logits]
    e = [math.exp(s) for s in shifted]
    S = _sum(e)
    probs = [v / S for v in e]
    loss = math.log(S) - shifted[target]
    grad = [probs[i] - (1.0 if i == target else 0.0) for i in range(len(logits))]
    return {
        "shifted": [R4(v) for v in shifted],
        "probs": [R4(v) for v in probs],
        "loss": R4(loss),
        "grad": [R4(v) for v in grad],
    }


# ---------------------------------------------------------------- cosine-similarity

def cosine_similarity(inp):
    a = [float(v) for v in inp["a"]]
    b = [float(v) for v in inp["b"]]
    if len(a) != len(b):
        raise ValueError("length mismatch")
    dot = 0.0
    sa = 0.0
    sb = 0.0
    for i in range(len(a)):
        dot += a[i] * b[i]
        sa += a[i] * a[i]
        sb += b[i] * b[i]
    norm_a = math.sqrt(sa)
    norm_b = math.sqrt(sb)
    cos = None if (norm_a == 0 or norm_b == 0) else dot / (norm_a * norm_b)
    return {
        "dot": R4(dot),
        "normA": R4(norm_a),
        "normB": R4(norm_b),
        "cosine": None if cos is None else R4(cos),
    }


# ---------------------------------------------------------------- bpe-tokenize

def bpe_tokenize(inp):
    text = inp["text"]
    max_merges = int(inp["merges"])
    for ch in text:
        if ch != " " and not ("a" <= ch <= "z"):
            raise ValueError("only a-z and spaces are allowed")
    words = [w for w in text.split(" ") if w]
    order = []
    counts = {}
    for w in words:
        if w not in counts:
            counts[w] = 0
            order.append(w)
        counts[w] += 1
    syms = {w: list(w) + ["</w>"] for w in order}
    merges = []
    for _ in range(max_merges):
        pairs = {}
        for w in order:
            s = syms[w]
            for i in range(len(s) - 1):
                key = (s[i], s[i + 1])
                pairs[key] = pairs.get(key, 0) + counts[w]
        if not pairs:
            break
        best = None
        for key, c in pairs.items():
            if best is None or c > pairs[best] or (c == pairs[best] and key < best):
                best = key
        a, b = best
        merges.append([a, b])
        for w in order:
            s = syms[w]
            out = []
            i = 0
            while i < len(s):
                if i + 1 < len(s) and s[i] == a and s[i + 1] == b:
                    out.append(a + b)
                    i += 2
                else:
                    out.append(s[i])
                    i += 1
            syms[w] = out
    return {"merges": merges, "tokens": [[w, syms[w]] for w in order]}


# ---------------------------------------------------------------- self-attention

def _matrix(text):
    rows = _rows_of_numbers(text)
    if rows:
        width = len(rows[0])
        for row in rows:
            if len(row) != width:
                raise ValueError("ragged matrix")
    return rows


def self_attention(inp):
    Q = _matrix(inp["q"])
    K = _matrix(inp["k"])
    V = _matrix(inp["v"])
    n = len(Q)
    if len(K) != n or len(V) != n:
        raise ValueError("row count mismatch")
    if n == 0:
        return {"scores": [], "weights": [], "output": []}
    d = len(Q[0])
    if len(K[0]) != d:
        raise ValueError("width mismatch")
    dv = len(V[0])
    root_d = math.sqrt(d)
    scores = []
    for i in range(n):
        row = []
        for j in range(n):
            s = 0.0
            for t in range(d):
                s += Q[i][t] * K[j][t]
            row.append(s / root_d)
        scores.append(row)
    weights = []
    for i in range(n):
        m = max(scores[i])
        e = [math.exp(scores[i][j] - m) for j in range(n)]
        S = _sum(e)
        weights.append([v / S for v in e])
    output = []
    for i in range(n):
        row = []
        for c in range(dv):
            s = 0.0
            for j in range(n):
                s += weights[i][j] * V[j][c]
            row.append(s)
        output.append(row)
    return {
        "scores": [[R4(v) for v in row] for row in scores],
        "weights": [[R4(v) for v in row] for row in weights],
        "output": [[R4(v) for v in row] for row in output],
    }


# ---------------------------------------------------------------- feature-scaling

def feature_scaling(inp):
    x = [float(v) for v in inp["values"]]
    n = len(x)
    if n == 0:
        return {"minmax": [], "zscore": [], "mean": None, "sd": None}
    mn = min(x)
    mx = max(x)
    minmax = [0.0 if mx == mn else (v - mn) / (mx - mn) for v in x]
    mean = _sum(x) / n
    sq = 0.0
    for v in x:
        sq += (v - mean) * (v - mean)
    sd = math.sqrt(sq / n)
    zscore = [0.0 if sd == 0 else (v - mean) / sd for v in x]
    return {
        "minmax": [R4(v) for v in minmax],
        "zscore": [R4(v) for v in zscore],
        "mean": R4(mean),
        "sd": R4(sd),
    }


# ---------------------------------------------------------------- l2-regularization

def l2_regularization(inp):
    samples = []
    for row in _rows_of_numbers(inp["data"]):
        if len(row) != 2:
            raise ValueError("sample needs x y")
        samples.append((row[0], row[1]))
    w = float(inp["init"][0])
    b = float(inp["init"][1])
    lam = float(inp["lam"][0])
    rate = float(inp["lr"][0])
    epochs = int(inp["epochs"])
    n = len(samples)
    if n == 0:
        return {"w": R4(float(inp["init"][0])), "b": R4(float(inp["init"][1])), "losses": []}
    losses = []
    for _ in range(epochs):
        sq_sum = 0.0
        xerr_sum = 0.0
        err_sum = 0.0
        for x, y in samples:
            pred = w * x + b
            err = pred - y
            sq_sum += err * err
            xerr_sum += err * x
            err_sum += err
        data_term = sq_sum / (2 * n)
        penalty = (lam / 2) * w * w
        losses.append(data_term + penalty)
        gw = xerr_sum / n + lam * w
        gb = err_sum / n
        w, b = w - rate * gw, b - rate * gb
    return {"w": R4(w), "b": R4(b), "losses": [R4(L) for L in losses]}


REF = {
    "logistic-regression": logistic_regression,
    "one-hot-encoding": one_hot_encoding,
    "k-fold-split": k_fold_split,
    "backprop": backprop,
    "roc-auc": roc_auc,
    "softmax-cross-entropy": softmax_cross_entropy,
    "cosine-similarity": cosine_similarity,
    "bpe-tokenize": bpe_tokenize,
    "self-attention": self_attention,
    "feature-scaling": feature_scaling,
    "l2-regularization": l2_regularization,
}

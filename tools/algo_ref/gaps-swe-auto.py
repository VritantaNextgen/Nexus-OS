"""Independent references for the gaps-swe-auto Algorithm Lab group.

Written from docs/algo_specs/gaps-swe-auto.md only. Every algorithm is a REF
(the answer is unique under the spec's conventions).
"""
import re

_WHOLE = re.compile(r"-?[0-9]+")


def _whole(tok):
    """A whole number: optional '-' then digits. Returns int or None."""
    if not isinstance(tok, str) or _WHOLE.fullmatch(tok) is None:
        return None
    return int(tok)


def _pct(num, den):
    """100 * num / den rounded half up to 2 decimals (spec: round(x * 100) / 100).

    Exact integer arithmetic: floor(10000*num/den + 1/2) / 100.
    """
    return ((20000 * num + den) // (2 * den)) / 100


# ---------------------------------------------------------------------------
# boundary-value-analysis
# ---------------------------------------------------------------------------
def bva(inp):
    used = [1, 2] if str(inp["ranges"]) == "2" else [1]
    bounds = {1: (inp["min1"], inp["max1"]), 2: (inp["min2"], inp["max2"])}
    for r in used:
        lo, hi = bounds[r]
        if lo > hi:
            return None
    out = []
    for r in used:
        lo, hi = bounds[r]
        nominal = (lo + hi) // 2  # Python // floors toward minus infinity
        points = [
            ("min-1", lo - 1),
            ("min", lo),
            ("min+1", lo + 1),
            ("nominal", nominal),
            ("max-1", hi - 1),
            ("max", hi),
            ("max+1", hi + 1),
        ]
        for label, v in points:
            out.append({"range": r, "label": label, "value": v, "expected": lo <= v <= hi})
    return out


# ---------------------------------------------------------------------------
# equivalence-partitioning
# ---------------------------------------------------------------------------
def _samples(values):
    if isinstance(values, str):
        toks = [t for t in re.split(r"[,\s]+", values) if t != ""]
        return [_whole(t) for t in toks]
    return list(values)


def ep(inp):
    lo, hi = inp["lo"], inp["hi"]
    if lo > hi:
        return None
    assigned = []
    for v in _samples(inp.get("values", [])):
        if v < lo:
            assigned.append("below")
        elif v > hi:
            assigned.append("above")
        else:
            assigned.append("valid")
    return {
        "representatives": {"below": lo - 1, "valid": (lo + hi) // 2, "above": hi + 1},
        "assigned": assigned,
    }


# ---------------------------------------------------------------------------
# branch-coverage
# ---------------------------------------------------------------------------
def _arrows(edges):
    """Return the list of (u, v) arrows, or None if malformed."""
    arrows = []
    if isinstance(edges, str):
        for piece in edges.split(","):
            toks = piece.split()
            if not toks:
                continue
            parts = toks[0].split("-")
            if len(parts) != 2 or parts[0] == "" or parts[1] == "":
                return None
            arrows.append((parts[0], parts[1]))  # toks[1:] are weights, ignored
    else:
        for e in edges:
            arrows.append((str(e[0]), str(e[1])))
    return arrows


def branch(inp):
    arrows = set(_arrows(inp["edges"]) or [])
    out_targets = {}
    for u, v in arrows:
        out_targets.setdefault(u, set()).add(v)
    branch_set = {(u, v) for (u, v) in arrows if len(out_targets[u]) >= 2}

    walked = []
    steps = 0
    for piece in inp["paths"].split(";"):
        if piece.strip() == "":
            continue
        nodes = piece.split()
        if len(nodes) < 2:
            return None
        for a, b in zip(nodes, nodes[1:]):
            if (a, b) not in arrows:
                return None
            walked.append((a, b))
        steps += len(nodes) - 1

    covered = {(u, v) for (u, v) in walked if (u, v) in branch_set}
    names = lambda pairs: sorted(f"{u}>{v}" for (u, v) in pairs)
    branches = names(branch_set)
    covered_s = names(covered)
    uncovered = sorted(set(branches) - set(covered_s))
    percent = _pct(len(covered_s), len(branches)) if branches else 100
    return {
        "branches": branches,
        "covered": covered_s,
        "uncovered": uncovered,
        "percent": percent,
        "steps": steps,
    }


# ---------------------------------------------------------------------------
# mutation-testing
# ---------------------------------------------------------------------------
def _cmp(a, b):
    if a < b:
        return -1
    if a == b:
        return 0
    return 1


# M1..M6 exactly as the spec describes: each changes one line of _cmp.
MUTANTS = [
    lambda a, b: -1 if a <= b else (0 if a == b else 1),  # M1: a < b -> a <= b
    lambda a, b: -1 if a < b else (0 if a != b else 1),   # M2: a == b -> a != b
    lambda a, b: 1 if a < b else (0 if a == b else 1),    # M3: first return -1 -> 1
    lambda a, b: -1 if a < b else (1 if a == b else 1),   # M4: second return 0 -> 1
    lambda a, b: -1 if a > b else (0 if a == b else 1),   # M5: a < b -> a > b
    lambda a, b: -1 if a < b else (0 if a == b else 0),   # M6: last return 1 -> 0
]


def mutation(inp):
    text = inp["tests"]
    pairs = []
    for piece in text.split(";"):
        if piece.strip() == "":
            continue
        toks = piece.split()
        if len(toks) != 2:
            return None
        a, b = _whole(toks[0]), _whole(toks[1])
        if a is None or b is None or not (-99 <= a <= 99) or not (-99 <= b <= 99):
            return None
        pairs.append((a, b))

    killed_by = []
    for mutant in MUTANTS:
        kb = None
        for j, (a, b) in enumerate(pairs, 1):
            if mutant(a, b) != _cmp(a, b):
                kb = j
                break
        killed_by.append(kb)
    killed = sum(1 for k in killed_by if k is not None)
    return {"killedBy": killed_by, "killed": killed, "rate": _pct(killed, 6)}


# ---------------------------------------------------------------------------
# critical-path
# ---------------------------------------------------------------------------
def _acts(text):
    if not isinstance(text, str) or text.strip() == "":
        return None
    acts = []
    for piece in text.split(","):
        toks = piece.split()
        if not toks:
            continue
        name = toks[0]
        if len(name) != 1 or not ("A" <= name <= "Z"):
            return None
        if len(toks) < 2:
            return None
        d = _whole(toks[1])
        if d is None or not (1 <= d <= 20):
            return None
        deps = toks[2:]
        for dep in deps:
            if len(dep) != 1 or not ("A" <= dep <= "Z"):
                return None
        acts.append((name, d, deps))
    if not acts:
        return None
    names = [a[0] for a in acts]
    if len(set(names)) != len(names):
        return None
    nameset = set(names)
    for name, _d, deps in acts:
        for dep in deps:
            if dep not in nameset or dep == name:
                return None
    return acts


def critical(inp):
    acts = _acts(inp["acts"])
    if acts is None:
        return None
    names = [a[0] for a in acts]
    dur = {a[0]: a[1] for a in acts}
    deps = {a[0]: set(a[2]) for a in acts}

    # Order: repeatedly take the alphabetically first activity whose deps are done.
    order = []
    done = set()
    remaining = set(names)
    while remaining:
        ready = sorted(x for x in remaining if deps[x] <= done)
        if not ready:
            return None  # dependency loop
        x = ready[0]
        order.append(x)
        done.add(x)
        remaining.remove(x)

    # Forward pass.
    ES, EF = {}, {}
    for x in order:
        ES[x] = max((EF[d] for d in deps[x]), default=0)
        EF[x] = ES[x] + dur[x]
    D = max(EF.values())

    # Backward pass, reverse order.
    succ = {x: [y for y in names if x in deps[y]] for x in names}
    LS, LF = {}, {}
    for x in reversed(order):
        LF[x] = min((LS[s] for s in succ[x]), default=D)
        LS[x] = LF[x] - dur[x]

    slack = {x: LS[x] - ES[x] for x in names}
    schedule = [
        {
            "name": x,
            "duration": dur[x],
            "ES": ES[x],
            "EF": EF[x],
            "LS": LS[x],
            "LF": LF[x],
            "slack": slack[x],
        }
        for x in names
    ]
    crit = sorted(x for x in names if slack[x] == 0)
    crit_set = set(crit)

    path = []
    starts = [x for x in crit if ES[x] == 0]
    if starts:
        cur = starts[0]
        path = [cur]
        while True:
            nxt = sorted(y for y in crit_set if cur in deps[y] and ES[y] == EF[cur])
            if not nxt:
                break
            cur = nxt[0]
            path.append(cur)

    return {
        "order": order,
        "schedule": schedule,
        "duration": D,
        "critical": crit,
        "path": path,
    }


# ---------------------------------------------------------------------------
# quorum-rw
# ---------------------------------------------------------------------------
def _replicas(tokens, N):
    reps = set()
    for t in tokens:
        v = _whole(t)
        if v is None or not (1 <= v <= N):
            return None
        reps.add(v)
    return reps if reps else None


def quorum(inp):
    N, R, W = inp["N"], inp["R"], inp["W"]
    if not (1 <= N <= 5) or not (1 <= R <= N) or not (1 <= W <= N):
        return None

    ops = []  # parsed: (kind, V or None, replica set)
    for piece in inp["script"].split(","):
        if piece.strip() == "":
            continue
        toks = piece.lower().split()
        if not toks:
            continue
        if toks[0] == "write":
            if len(toks) < 4 or toks[2] != "at":
                return None
            V = _whole(toks[1])
            if V is None or not (-99 <= V <= 99):
                return None
            reps = _replicas(toks[3:], N)
            if reps is None:
                return None
            ops.append(("write", V, reps))
        elif toks[0] == "read":
            if len(toks) < 3 or toks[1] != "at":
                return None
            reps = _replicas(toks[2:], N)
            if reps is None:
                return None
            ops.append(("read", None, reps))
        else:
            return None

    version = {i: 0 for i in range(1, N + 1)}
    value = {i: 0 for i in range(1, N + 1)}
    committed = 0
    result_ops = []
    stale = []
    for k, (kind, V, reps) in enumerate(ops, 1):
        if kind == "write":
            if len(reps) < W:
                result_ops.append({"op": k, "kind": "write", "ok": False, "value": V, "version": None})
                continue
            committed += 1
            for r in reps:
                version[r] = committed
                value[r] = V
            result_ops.append({"op": k, "kind": "write", "ok": True, "value": V, "version": committed})
        else:
            if len(reps) < R:
                result_ops.append({"op": k, "kind": "read", "ok": False, "value": None, "version": None})
                continue
            best = max(reps, key=lambda r: version[r])
            v_read, ver = value[best], version[best]
            result_ops.append({"op": k, "kind": "read", "ok": True, "value": v_read, "version": ver})
            if ver < committed:
                stale.append(k)
    return {"ops": result_ops, "stale": stale, "committed": committed}


# ---------------------------------------------------------------------------
# lz77
# ---------------------------------------------------------------------------
def lz77(inp):
    text = inp["text"]
    window = inp["window"]
    lookahead = inp["lookahead"]
    n = len(text)
    p = 0
    out = []
    while p < n:
        max_len = min(lookahead, n - p - 1)
        best, best_off = 0, 0
        s = p - 1
        lowest = max(0, p - window)
        while s >= lowest:  # nearest start first
            L = 0
            while L < max_len and text[s + L] == text[p + L]:
                L += 1
            if L > best:  # strictly greater: ties keep the nearer start
                best, best_off = L, p - s
            s -= 1
        out.append([best_off, best, text[p + best]])
        p = p + best + 1
    return out


# ---------------------------------------------------------------------------
# json-parse
# ---------------------------------------------------------------------------
class _Bad(Exception):
    pass


def _json_canon(text):
    if not isinstance(text, str):
        raise _Bad()
    s = text
    n = len(s)

    def ws(i):
        while i < n and s[i] in " \t":
            i += 1
        return i

    def string(i):
        # s[i] == '"'
        j = i + 1
        out = []
        while True:
            if j >= n:
                raise _Bad()
            c = s[j]
            if c == '"':
                return "".join(out), j + 1
            if c == "\\":
                if j + 1 >= n or s[j + 1] not in ('"', "\\"):
                    raise _Bad()
                out.append(s[j + 1])
                j += 2
            else:
                out.append(c)
                j += 1

    def number(i):
        j = i
        if s[j] == "-":
            j += 1
        if j >= n:
            raise _Bad()
        if s[j] == "0":
            j += 1
        elif "1" <= s[j] <= "9":
            while j < n and "0" <= s[j] <= "9":
                j += 1
        else:
            raise _Bad()
        return {"type": "number", "value": int(s[i:j])}, j

    def value(i):
        i = ws(i)
        if i >= n:
            raise _Bad()
        c = s[i]
        if c == "{":
            return obj(i + 1)
        if c == "[":
            return arr(i + 1)
        if c == '"':
            val, j = string(i)
            return {"type": "string", "value": val}, j
        if c == "-" or "0" <= c <= "9":
            return number(i)
        j = i
        while j < n and "a" <= s[j] <= "z":
            j += 1
        word = s[i:j]
        if word == "true":
            return {"type": "bool", "value": True}, j
        if word == "false":
            return {"type": "bool", "value": False}, j
        if word == "null":
            return {"type": "null"}, j
        raise _Bad()

    def obj(i):
        i = ws(i)
        if i < n and s[i] == "}":
            return {"type": "object", "members": []}, i + 1
        members = []
        seen = set()
        while True:
            i = ws(i)
            if i >= n or s[i] != '"':
                raise _Bad()
            key, i = string(i)
            if key in seen:
                raise _Bad()  # duplicate key in one object
            seen.add(key)
            i = ws(i)
            if i >= n or s[i] != ":":
                raise _Bad()
            val, i = value(i + 1)
            members.append({"key": key, "value": val})
            i = ws(i)
            if i >= n:
                raise _Bad()
            if s[i] == ",":
                i += 1
                continue
            if s[i] == "}":
                members.sort(key=lambda m: m["key"])
                return {"type": "object", "members": members}, i + 1
            raise _Bad()

    def arr(i):
        i = ws(i)
        if i < n and s[i] == "]":
            return {"type": "array", "items": []}, i + 1
        items = []
        while True:
            val, i = value(i)
            items.append(val)
            i = ws(i)
            if i >= n:
                raise _Bad()
            if s[i] == ",":
                i += 1
                continue
            if s[i] == "]":
                return {"type": "array", "items": items}, i + 1
            raise _Bad()

    val, i = value(0)
    i = ws(i)
    if i != n:
        raise _Bad()
    return val


def json_parse(inp):
    try:
        return _json_canon(inp["text"])
    except (_Bad, IndexError):
        return None


# ---------------------------------------------------------------------------
# delta-debugging (ddmin, Zeller and Hildebrandt, as the spec states)
# ---------------------------------------------------------------------------
def _fails(s):
    """True when some 'x' comes before some 'y'."""
    seen_x = False
    for ch in s:
        if ch == "x":
            seen_x = True
        elif ch == "y" and seen_x:
            return True
    return False


def delta(inp):
    text = inp["text"]
    if isinstance(text, list):
        text = "".join(text)
    if not _fails(text):  # the whole-input check is not counted
        return None
    c = list(text)
    n = 2
    tests = 0
    while len(c) >= 2:
        L = len(c)
        bounds = [(i * L // n, (i + 1) * L // n) for i in range(n)]
        # Step 2: subset test.
        moved = False
        for a, b in bounds:
            tests += 1
            if _fails(c[a:b]):
                c = c[a:b]
                n = 2
                moved = True
                break
        if moved:
            continue
        # Step 3: complement test.
        for a, b in bounds:
            tests += 1
            comp = c[:a] + c[b:]
            if _fails(comp):
                c = comp
                n = min(max(n - 1, 2), len(c))
                moved = True
                break
        if moved:
            continue
        # Step 4: refine or stop.
        if n == L:
            break
        n = min(2 * n, L)
    return {"minimal": "".join(c), "tests": tests}


REF = {
    "boundary-value-analysis": bva,
    "equivalence-partitioning": ep,
    "branch-coverage": branch,
    "mutation-testing": mutation,
    "critical-path": critical,
    "quorum-rw": quorum,
    "lz77": lz77,
    "json-parse": json_parse,
    "delta-debugging": delta,
}

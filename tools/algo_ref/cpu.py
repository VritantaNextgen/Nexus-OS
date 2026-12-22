"""Independent references for the cpu group, written from docs/algo_specs/cpu.md alone."""
import math
from itertools import combinations, product


def _round2(x):
    # Math.round(x * 100) / 100: halves round up (floor(x + 0.5) for these positive values)
    return math.floor(x * 100 + 0.5) / 100


# ---- ripple-carry-adder: integer addition instead of a bit-by-bit loop ----
def _ripple(inp):
    a, b, cin = inp["a"], inp["b"], inp["cin"]
    n = len(a)
    if not (1 <= n <= 8) or len(b) != n or (set(a + b) - set("01")) or cin not in (0, 1):
        raise ValueError("invalid ripple-carry input")
    total = int(a, 2) + int(b, 2) + cin
    return {"sum": format(total & ((1 << n) - 1), "0%db" % n), "carryOut": total >> n}


# ---- booth: the product of two signed integers, computed directly ----
def _booth(inp):
    n, m, q = inp["bits"], inp["m"], inp["q"]
    lo, hi = -(1 << (n - 1)), (1 << (n - 1)) - 1
    if not (2 <= n <= 6 and lo <= m <= hi and lo <= q <= hi):
        raise ValueError("booth input out of range")
    return {"product": m * q}


# ---- restoring-division: divmod ----
def _restoring(inp):
    n, x, d = inp["bits"], inp["dividend"], inp["divisor"]
    if not (1 <= n <= 8 and 0 <= x < (1 << n) and 1 <= d < (1 << n)):
        raise ValueError("restoring-division input out of range")
    q, r = divmod(x, d)
    return {"quotient": q, "remainder": r}


# ---- cache-direct: block number, then modulo for the line and integer division for the tag ----
def _cache_direct(inp):
    b, s, addrs = inp["offset"], inp["index"], inp["addresses"]
    nlines = 1 << s
    lines = [None] * nlines  # None = invalid, otherwise the stored tag
    outcomes = []
    for a in addrs:
        block = a >> b
        line = block % nlines
        tag = block // nlines
        if lines[line] == tag:
            outcomes.append("hit")
        else:
            outcomes.append("miss")
            lines[line] = tag
    hits = outcomes.count("hit")
    return {"outcomes": outcomes, "hits": hits, "misses": len(outcomes) - hits}


# ---- cache-set-assoc: each way holds (tag, last_used) or None ----
def _cache_set(inp):
    b, s, w, addrs = inp["offset"], inp["index"], inp["ways"], inp["addresses"]
    nsets = 1 << s
    sets = [[None] * w for _ in range(nsets)]
    outcomes = []
    evictions = 0
    for t, a in enumerate(addrs, start=1):
        block = a >> b
        ways = sets[block % nsets]
        tag = block // nsets
        hit_way = None
        for k in range(w):
            if ways[k] is not None and ways[k][0] == tag:
                hit_way = k
                break
        if hit_way is not None:
            ways[hit_way] = (tag, t)
            outcomes.append("hit")
            continue
        outcomes.append("miss")
        free = [k for k in range(w) if ways[k] is None]
        if free:
            ways[free[0]] = (tag, t)
        else:
            victim = min(range(w), key=lambda k: ways[k][1])
            ways[victim] = (tag, t)
            evictions += 1
    hits = outcomes.count("hit")
    return {"outcomes": outcomes, "hits": hits, "misses": len(outcomes) - hits, "evictions": evictions}


# ---- pipeline-hazards: the spec's timing rules, applied to parsed instructions ----
def _parse_pipeline(text):
    instrs = []
    for part in text.split(";"):
        words = part.split()
        if not words:
            continue
        op = words[0].lower()

        def reg(w):
            w = w.lower()
            if not (w[:1] == "r" and w[1:].isdigit()):
                raise ValueError("bad register " + w)
            return w

        if op == "add" and len(words) == 4:
            instrs.append({"kind": "alu", "dest": reg(words[1]), "srcs": [reg(words[2]), reg(words[3])]})
        elif op == "lw" and len(words) == 3:
            instrs.append({"kind": "load", "dest": reg(words[1]), "srcs": [reg(words[2])]})
        else:
            raise ValueError("bad instruction " + part.strip())
    return instrs


def _pipeline(inp):
    instrs = _parse_pipeline(inp["program"])
    n = len(instrs)
    if n == 0:
        return {"cycles": 0, "stalls": 0}
    fwd = inp["forwarding"] == "on"
    IF = [0] * n
    FID = [0] * n
    E = [0] * n
    IF[0], FID[0], E[0] = 1, 2, 3
    for i in range(1, n):
        IF[i] = max(IF[i - 1] + 1, FID[i - 1])
        FID[i] = max(IF[i] + 1, E[i - 1])
        e = max(FID[i] + 1, E[i - 1] + 1)
        for src in instrs[i]["srcs"]:
            p = None
            for j in range(i - 1, -1, -1):  # closest earlier writer of src
                if instrs[j]["dest"] == src:
                    p = j
                    break
            if p is None:
                continue
            if fwd:
                need = E[p] + (1 if instrs[p]["kind"] == "alu" else 2)
            else:
                need = E[p] + 3
            e = max(e, need)
        E[i] = e
    return {"cycles": E[n - 1] + 2, "stalls": E[n - 1] - E[0] - (n - 1)}


# ---- branch-predictor: explicit transition table, then a direct run ----
_NEXT = {
    (0, "T"): 1, (1, "T"): 2, (2, "T"): 3, (3, "T"): 3,
    (0, "N"): 0, (1, "N"): 0, (2, "N"): 1, (3, "N"): 2,
}


def _branch(inp):
    c = int(inp["start"])
    preds = []
    correct = 0
    for o in inp["outcomes"]:
        pred = "T" if c in (2, 3) else "N"
        preds.append(pred)
        if pred == o:
            correct += 1
        c = _NEXT[(c, o)]
    total = len(inp["outcomes"])
    return {"predictions": "".join(preds), "correct": correct, "wrong": total - correct}


# ---- kmap: brute-force primes and brute-force minimal cover (CHECK, not REF) ----
def _cube_squares(cube, n):
    out = set()
    for m in range(1 << n):
        if all(c == "-" or int(c) == (m >> (n - 1 - k)) & 1 for k, c in enumerate(cube)):
            out.add(m)
    return out


def _kmap_canonical(inp):
    n = inp["vars"]
    on = set(inp["minterms"])
    allowed = on | set(inp["dontcares"])
    if not on:
        return []
    # every cube (3^n of them) whose squares are all 1 or don't-care
    implicants = {}
    for cube in ("".join(p) for p in product("01-", repeat=n)):
        sq = _cube_squares(cube, n)
        if sq <= allowed:
            implicants[cube] = sq
    # prime: no single-literal expansion is still an implicant
    primes = []
    for cube, sq in implicants.items():
        if not (sq & on):
            continue
        prime = True
        for k, c in enumerate(cube):
            if c != "-" and cube[:k] + "-" + cube[k + 1:] in implicants:
                prime = False
                break
        if prime:
            primes.append((cube, sq))
    # fewest terms, then fewest literals, then smallest joined string
    for k in range(1, len(primes) + 1):
        best = None
        for combo in combinations(primes, k):
            if not on <= set().union(*(sq for _, sq in combo)):
                continue
            terms = sorted(c for c, _ in combo)
            lits = sum(1 for t in terms for ch in t if ch != "-")
            key = (lits, ",".join(terms))
            if best is None or key < best[0]:
                best = (key, terms)
        if best is not None:
            return best[1]
    return None


def _check_kmap(inp, result):
    n = inp["vars"]
    if not isinstance(result, list) or any(
        not isinstance(t, str) or len(t) != n or (set(t) - set("01-")) for t in result
    ):
        return "result is not a list of %d-character terms over 0, 1, -" % n
    if result != sorted(result):
        return "terms are not in ascending order"
    on = set(inp["minterms"])
    allowed = on | set(inp["dontcares"])
    for t in result:
        if not _cube_squares(t, n) <= allowed:
            return "term %s covers a square that is 0" % t
    covered = set()
    for t in result:
        covered |= _cube_squares(t, n)
    if not on <= covered:
        return "minterms not covered: %s" % sorted(on - covered)
    canonical = _kmap_canonical(inp)
    if result == canonical:
        return True
    return "valid cover but not the minimal tie-broken answer: got %s, expected %s" % (result, canonical)


# ---- fetch-execute: a direct interpreter over the 16-cell memory ----
def _fetch_execute(inp):
    mem = [0] * 16
    for i, part in enumerate(inp["program"].split(";")):
        words = part.split()
        if words:
            mem[i] = " ".join(w.upper() for w in words)
    for k, v in enumerate(inp["data"]):
        mem[8 + k] = v

    def read(a):
        v = mem[a]
        if isinstance(v, str):
            raise ValueError("operand cell %d holds an instruction" % a)
        return v

    pc = acc = steps = 0
    halted = False
    while not halted and steps < 30:
        ir = mem[pc]
        if not isinstance(ir, str):
            raise ValueError("fetched a number from cell %d" % pc)
        pc += 1
        steps += 1
        words = ir.split()
        op = words[0]
        a = int(words[1]) if len(words) > 1 else None
        if op == "LDA":
            acc = read(a)
        elif op == "ADD":
            acc = acc + read(a)
        elif op == "SUB":
            acc = acc - read(a)
        elif op == "STA":
            mem[a] = acc
        elif op == "JMP":
            pc = a
        elif op == "HLT":
            halted = True
        else:
            raise ValueError("unknown opcode " + op)
    return {"acc": acc, "halted": halted, "steps": steps, "memory": mem}


# ---- amdahl: 1 / ((1 - p) + p / n), float arithmetic as the spec says ----
def _amdahl(inp):
    pct = inp["parallel"]
    p = pct / 100
    s = 1 - p
    speedups = [_round2(1 / (s + p / n)) for n in inp["cores"]]
    limit = None if pct == 100 else _round2(1 / (1 - p))
    return {"speedups": speedups, "limit": limit}


REF = {
    "ripple-carry-adder": _ripple,
    "booth": _booth,
    "restoring-division": _restoring,
    "cache-direct": _cache_direct,
    "cache-set-assoc": _cache_set,
    "pipeline-hazards": _pipeline,
    "branch-predictor": _branch,
    "fetch-execute": _fetch_execute,
    "amdahl": _amdahl,
}

CHECK = {
    "kmap": _check_kmap,
}

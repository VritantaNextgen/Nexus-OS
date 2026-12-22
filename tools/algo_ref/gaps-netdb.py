"""Independent references for the gaps-netdb algorithm group.

Written from docs/algo_specs/gaps-netdb.md only (plus the catalogue and the
shape of examples.py). Exact arithmetic uses fractions. Decimal results are
rounded with floor(x * 100 + 1/2) / 100, as the spec states, and integral
results are written as JSON integers.
"""
import math
import re
from bisect import bisect_right
from fractions import Fraction


def _num(q):
    """Exact rational to a JSON number; 2.0 is written as 2."""
    q = Fraction(q)
    if q.denominator == 1:
        return int(q)
    return float(q)


def _r2(x):
    """Round to 2 decimals, round-half-up on x * 100, exactly."""
    x = Fraction(x)
    return _num(Fraction(math.floor(x * 100 + Fraction(1, 2)), 100))


def _letters(text):
    t = re.sub(r"\s", "", text)
    if not re.fullmatch(r"[A-Z]*", t):
        raise ValueError("letters expected: " + text)
    return set(t)


def _s(letters):
    return "".join(sorted(letters))


def _parse_fds(text):
    """Dependencies in input order, as (left set, right set)."""
    fds = []
    for part in text.split(","):
        p = re.sub(r"\s", "", part)
        if p == "":
            continue
        if p.count("->") != 1:
            raise ValueError("bad dependency: " + part)
        left, right = p.split("->")
        fds.append((_letters(left), _letters(right)))
    return fds


def _parse_schemas(text):
    return [_letters(p) for p in (x.strip() for x in text.split(",")) if p != ""]


def _closure(start, fds):
    c = set(start)
    changed = True
    while changed:
        changed = False
        for left, right in fds:
            if left <= c and not right <= c:
                c |= right
                changed = True
    return c


# ---------------------------------------------------------------- amat-multilevel
def amat_multilevel(inp):
    hit, miss, mem = inp["hit"], inp["miss"], inp["mem"]
    n = len(hit)
    if len(miss) != n or n < 1:
        raise ValueError("level lists must have equal, non-zero length")
    T = [None] * (n + 1)
    T[n] = Fraction(mem)
    for k in range(n - 1, -1, -1):
        T[k] = Fraction(hit[k]) + Fraction(miss[k]) * T[k + 1] / 100
    return {"amat": _r2(T[0]), "levelTimes": [_r2(T[k]) for k in range(n)]}


# ---------------------------------------------------------------- carry-lookahead
def carry_lookahead(inp):
    a, b, cin = inp["a"], inp["b"], inp["cin"]
    generate = [((a >> i) & 1) & ((b >> i) & 1) for i in range(4)]
    propagate = [((a >> i) & 1) ^ ((b >> i) & 1) for i in range(4)]
    # carry into bit i (i = 1..4) is the carry out of the low i bits of the addition
    carries = []
    for i in range(1, 5):
        mask = (1 << i) - 1
        carries.append(((a & mask) + (b & mask) + cin) >> i)
    total = a + b + cin
    return {"sum": total % 16, "carries": carries,
            "generate": generate, "propagate": propagate}


# ---------------------------------------------------------------- nonrestoring-division
def nonrestoring_division(inp):
    n, d = inp["n"], inp["d"]
    A, Q, M = 0, n, d
    steps = ""
    for _ in range(4):
        top = (Q >> 3) & 1
        Q = (Q << 1) & 0xF          # the old top bit of Q leaves the register
        A = 2 * A + top             # and enters A
        if A >= 0:
            A -= M
            steps += "-"
        else:
            A += M
            steps += "+"
        if A >= 0:
            Q |= 1
    if A < 0:
        A += M
        steps += "c"
    return {"quotient": Q, "remainder": A, "steps": steps}


# ---------------------------------------------------------------- float-add
def _rdiv(x, k):
    """Round-half-up of x / 10^k for an integer x >= 0."""
    p = 10 ** k
    q, r = divmod(x, p)
    return q + 1 if 2 * r >= p else q


def float_add(inp):
    a, b, ea, eb = inp["a"], inp["b"], inp["ea"], inp["eb"]
    if ea >= eb:
        big_m, big_e, small_m, small_e = a, ea, b, eb
    else:
        big_m, big_e, small_m, small_e = b, eb, a, ea
    d = big_e - small_e
    s = big_m + _rdiv(small_m, d)
    e = big_e
    norm = 0
    while s >= 1000:
        s = _rdiv(s, 1)
        e += 1
        norm += 1
    return {"mantissa": s, "exponent": e, "alignShift": d, "normShift": norm}


# ---------------------------------------------------------------- ipv4-fragmentation
def ipv4_fragmentation(inp):
    total, mtu = inp["total"], inp["mtu"]
    payload = total - 20
    per = ((mtu - 20) // 8) * 8
    if per <= 0:
        raise ValueError("mtu too small")
    frags = []
    sent = 0
    while sent < payload:
        data = min(per, payload - sent)
        more = 1 if payload - sent - data > 0 else 0
        frags.append({"offset": sent // 8, "data": data, "mf": more})
        sent += data
    return {"count": len(frags), "fragments": frags}


# ---------------------------------------------------------------- tcp-rto
def tcp_rto(inp):
    samples = inp["rtt"]
    if not samples:
        return {"srtt": None, "rttvar": None, "rto": 1000, "history": []}
    srtt = rttvar = None
    rto = None
    history = []
    for sample in samples:
        R = Fraction(sample)
        if srtt is None:
            srtt = R
            rttvar = R / 2
        else:
            rttvar = Fraction(3, 4) * rttvar + Fraction(1, 4) * abs(srtt - R)
            srtt = Fraction(7, 8) * srtt + Fraction(1, 8) * R
        rto = srtt + 4 * rttvar
        if rto < 1000:
            rto = Fraction(1000)
        history.append(_r2(rto))
    return {"srtt": _r2(srtt), "rttvar": _r2(rttvar), "rto": _r2(rto), "history": history}


# ---------------------------------------------------------------- dhcp-dora
def dhcp_dora(inp):
    servers, pick = inp["servers"], inp["pick"]
    if not (1 <= pick <= servers):
        raise ValueError("pick must be between 1 and servers")
    sequence = (["DISCOVER"]
                + [f"OFFER S{k}" for k in range(1, servers + 1)]
                + [f"REQUEST S{pick}", f"ACK S{pick}"])
    withdrawn = [f"S{k}" for k in range(1, servers + 1) if k != pick]
    return {"sequence": sequence, "withdrawn": withdrawn, "ack": f"S{pick}"}


# ---------------------------------------------------------------- bgp-best-path
def bgp_best_path(inp):
    lp, path, origin = inp["lp"], inp["path"], inp["origin"]
    med, ebgp, rid = inp["med"], inp["ebgp"], inp["rid"]
    n = len(lp)
    if any(len(x) != n for x in (path, origin, med, ebgp, rid)):
        raise ValueError("list length mismatch")
    if n == 0:
        return {"best": None, "steps": []}
    rules = [
        lambda i: -lp[i],      # highest LOCAL_PREF
        lambda i: path[i],     # shortest AS_PATH
        lambda i: origin[i],   # lowest ORIGIN
        lambda i: med[i],      # lowest MED
        lambda i: -ebgp[i],    # eBGP (1) before iBGP (0)
        lambda i: rid[i],      # lowest router ID
    ]
    alive = list(range(n))
    steps = []
    for key in rules:
        if len(alive) <= 1:
            break
        top = min(key(i) for i in alive)
        alive = [i for i in alive if key(i) == top]
        steps.append([f"R{i + 1}" for i in alive])
    return {"best": f"R{alive[0] + 1}", "steps": steps}


# ---------------------------------------------------------------- split-horizon
def split_horizon(inp):
    mode, rounds = inp["mode"], inp["rounds"]
    if mode not in ("none", "split", "poison"):
        raise ValueError("unknown mode")
    neighbours = {"A": ["B"], "B": ["A", "C"], "C": ["B"]}
    cost = {"A": 16, "B": 2, "C": 3}
    nh = {"A": None, "B": "A", "C": "B"}
    history = [[cost["A"], cost["B"], cost["C"]]]
    for _ in range(rounds):
        new_cost, new_nh = {}, {}
        for x in ("A", "B", "C"):
            best, best_nh = 16, None
            for y in neighbours[x]:
                if mode == "none":
                    adv = cost[y]
                else:
                    adv = 16 if nh[y] == x else cost[y]
                cand = min(16, adv + 1)
                if cand < best:
                    best, best_nh = cand, y
            new_cost[x], new_nh[x] = best, best_nh
        cost, nh = new_cost, new_nh
        history.append([cost["A"], cost["B"], cost["C"]])
    return {"history": history}


# ---------------------------------------------------------------- shannon-nyquist
def shannon_nyquist(inp):
    bw, ratio, levels = inp["bw"], inp["ratio"], inp["levels"]
    capacity = bw * math.log2(1 + ratio)
    nyquist = 2 * bw * math.log2(levels)
    L = 1
    while (L + 1) * (L + 1) <= 1 + ratio:
        L += 1
    return {"shannon": _r2(Fraction(capacity)),
            "nyquist": _r2(Fraction(nyquist)),
            "maxLevels": L}


# ---------------------------------------------------------------- csma-ca
def csma_ca(inp):
    seed, outcome = inp["seed"], inp["outcome"]
    M32 = 0xFFFFFFFF
    x = (seed % (1 << 32)) or 1
    CWMIN, CWMAX = 3, 15
    cw = CWMIN
    backoffs, windows = [], []
    delivered = None
    for attempt, o in enumerate(outcome, start=1):
        x ^= (x << 13) & M32
        x ^= x >> 17
        x ^= (x << 5) & M32
        slots = (x * (cw + 1)) >> 32        # floor(u * (CW + 1)), u = x / 2^32
        backoffs.append(slots)
        windows.append(cw)
        if o == 0:
            delivered = attempt
            break
        cw = min(2 * (cw + 1) - 1, CWMAX)
    return {"backoffs": backoffs, "windows": windows, "delivered": delivered}


# ---------------------------------------------------------------- sql-eval-order
EMP = [("Ada", "Eng", 90), ("Ben", "Eng", 70), ("Cy", "Ops", 60),
       ("Dee", "Ops", 40), ("Eli", "Eng", 80), ("Fay", "Sales", 50)]


def sql_eval_order(inp):
    min_salary, min_count = inp["minSalary"], inp["minCount"]
    frm = list(EMP)                                              # FROM
    where = [row for row in frm if row[2] >= min_salary]         # WHERE
    groups = {}                                                  # GROUP BY
    for _, dept, _ in where:
        groups[dept] = groups.get(dept, 0) + 1
    group_rows = [(dept, groups[dept]) for dept in sorted(groups)]
    having = [(dept, n) for dept, n in group_rows if n >= min_count]   # HAVING
    select = [[dept, n] for dept, n in having]                   # SELECT
    ordered = sorted(select, key=lambda r: (-r[1], r[0]))        # ORDER BY n DESC, dept
    limited = ordered[:2]                                        # LIMIT 2
    counts = [len(frm), len(where), len(group_rows), len(having),
              len(select), len(ordered), len(limited)]
    return {"counts": counts, "rows": limited}


# ---------------------------------------------------------------- er-to-relational
_ENT = re.compile(r"entity\s+(\w+)\s*\((.*)\)", re.S)
_LINK = re.compile(r"link\s+(\w+)\s+(\w+)\s+(1:1|1:N|M:N)\s+(\w+)\s*(?:\((.*)\))?", re.S)


def _er_parts(text):
    out = []
    for part in text.split(","):
        q = part.strip()
        if q == "":
            raise ValueError("empty item in list")
        out.append(q)
    return out


def _er_word(q):
    if not re.fullmatch(r"\w+", q):
        raise ValueError("name expected: " + q)
    return q


def er_to_relational(inp):
    text = inp["er"]
    ents = {}      # name -> (attrs, key)
    order = []
    links = []     # (name, A, card, B, link attrs)
    for raw in text.split(";"):
        s = raw.strip()
        if s == "":
            continue
        m = _ENT.fullmatch(s)
        if m:
            name = m.group(1)
            if name in ents:
                raise ValueError("entity used twice: " + name)
            attrs, key = [], []
            for part in _er_parts(m.group(2)):
                is_key = part.startswith("*")
                a = _er_word(part[1:].strip() if is_key else part)
                attrs.append(a)
                if is_key:
                    key.append(a)
            if not key:
                raise ValueError("entity without a key: " + name)
            ents[name] = (attrs, key)
            order.append(name)
            continue
        m = _LINK.fullmatch(s)
        if m:
            lname, a_name, card, b_name, lat = m.groups()
            lattrs = [] if lat is None else [_er_word(p) for p in _er_parts(lat)]
            links.append((lname, a_name, card, b_name, lattrs))
            continue
        raise ValueError("statement not recognised: " + s)

    for lname, a_name, card, b_name, _ in links:
        if a_name not in ents or b_name not in ents:
            raise ValueError("unknown entity in link " + lname)
        if a_name == b_name:
            raise ValueError("link from an entity to itself: " + lname)

    tables = {}
    for name in order:
        attrs, key = ents[name]
        tables[name] = {"name": name, "columns": list(attrs), "primaryKey": list(key),
                        "foreignKeys": [], "unique": []}

    def fk_cols(ref):
        """Foreign key columns that point at the key of entity ref."""
        return [(ref.lower() + "_" + k, ref, k) for k in ents[ref][1]]

    mn_tables = []
    for lname, a_name, card, b_name, lattrs in links:
        if card == "1:N":
            t = tables[b_name]                      # B is the many side
            for col, ref, k in fk_cols(a_name):
                t["columns"].append(col)
                t["foreignKeys"].append([col, ref, k])
            t["columns"].extend(lattrs)
        elif card == "1:1":
            t = tables[a_name]                      # first entity holds the key
            for col, ref, k in fk_cols(b_name):
                t["columns"].append(col)
                t["foreignKeys"].append([col, ref, k])
                t["unique"].append(col)
            t["columns"].extend(lattrs)
        else:                                       # M:N
            cols = fk_cols(a_name) + fk_cols(b_name)
            mn_tables.append({
                "name": lname,
                "columns": [c for c, _, _ in cols] + lattrs,
                "primaryKey": [c for c, _, _ in cols],
                "foreignKeys": [[c, r, k] for c, r, k in cols],
                "unique": [],
            })
    return {"tables": [tables[n] for n in order] + mn_tables}


# ---------------------------------------------------------------- bplus-delete
class _BNode:
    __slots__ = ("leaf", "keys", "children")

    def __init__(self, leaf, keys=None, children=None):
        self.leaf = leaf
        self.keys = keys if keys is not None else []
        self.children = children if children is not None else []


def _bp_insert(root, k):
    path = []
    node = root
    while not node.leaf:
        i = bisect_right(node.keys, k)
        path.append((node, i))
        node = node.children[i]
    node.keys.insert(bisect_right(node.keys, k), k)
    child = node
    while len(child.keys) > 3:                      # order 3: at most 3 keys
        if child.leaf:
            right = _BNode(True, keys=child.keys[2:])
            child.keys = child.keys[:2]
            sep = right.keys[0]                     # copied up
        else:
            sep = child.keys[2]                     # moved up
            right = _BNode(False, keys=child.keys[3:], children=child.children[3:])
            child.keys = child.keys[:2]
            child.children = child.children[:3]
        if not path:
            return _BNode(False, keys=[sep], children=[child, right])
        parent, i = path.pop()
        parent.keys.insert(i, sep)
        parent.children.insert(i + 1, right)
        child = parent
    return root


def _bp_fix(P, i):
    """Underflow at P.children[i]: borrow from left, then right, else merge."""
    cur = P.children[i]
    left = P.children[i - 1] if i > 0 else None
    right = P.children[i + 1] if i + 1 < len(P.children) else None
    if left is not None and len(left.keys) > 1:
        if cur.leaf:
            cur.keys.insert(0, left.keys.pop())
            P.keys[i - 1] = cur.keys[0]
        else:
            cur.keys.insert(0, P.keys[i - 1])
            P.keys[i - 1] = left.keys.pop()
            cur.children.insert(0, left.children.pop())
    elif right is not None and len(right.keys) > 1:
        if cur.leaf:
            cur.keys.append(right.keys.pop(0))
            P.keys[i] = right.keys[0]
        else:
            cur.keys.append(P.keys[i])
            P.keys[i] = right.keys.pop(0)
            cur.children.append(right.children.pop(0))
    elif left is not None:
        if cur.leaf:
            left.keys.extend(cur.keys)
        else:
            left.keys.append(P.keys[i - 1])
            left.keys.extend(cur.keys)
            left.children.extend(cur.children)
        del P.keys[i - 1]
        del P.children[i]
    else:
        if cur.leaf:
            cur.keys.extend(right.keys)
        else:
            cur.keys.append(P.keys[i])
            cur.keys.extend(right.keys)
            cur.children.extend(right.children)
        del P.keys[i]
        del P.children[i + 1]


def _bp_delete(root, k):
    path = []
    node = root
    while not node.leaf:
        i = bisect_right(node.keys, k)
        path.append((node, i))
        node = node.children[i]
    if k not in node.keys:
        return root
    node.keys.remove(k)
    cur = node
    while path and len(cur.keys) < 1:
        parent, i = path.pop()
        _bp_fix(parent, i)
        cur = parent
    while not root.leaf and not root.keys:
        root = root.children[0]
    return root


def bplus_delete(inp):
    root = _BNode(True)
    seen = set()
    for k in inp["keys"]:
        if k in seen:
            continue
        seen.add(k)
        root = _bp_insert(root, k)
    for k in inp["del"]:
        root = _bp_delete(root, k)
    leaves = []

    def walk(node):
        if node.leaf:
            leaves.append(list(node.keys))
            return
        for c in node.children:
            walk(c)

    walk(root)
    height, node = 1, root
    while not node.leaf:
        node = node.children[0]
        height += 1
    return {"leaves": leaves, "rootKeys": list(root.keys), "height": height}


# ---------------------------------------------------------------- fd-closure-set
def fd_closure_set(inp):
    fds = _parse_fds(inp["fds"])
    closure = _letters(inp["start"])
    fired = []
    changed = True
    while changed:
        changed = False
        for pos, (left, right) in enumerate(fds, start=1):
            if left <= closure and not right <= closure:
                closure |= right
                fired.append(pos)
                changed = True
    return {"closure": _s(closure), "fired": fired}


# ---------------------------------------------------------------- dependency-preserving
def dependency_preserving(inp):
    fds = _parse_fds(inp["fds"])
    schemas = _parse_schemas(inp["schemas"])
    preserved = True
    lost, z_sets = [], []
    for left, right in fds:
        z = set(left)
        grew = True
        while grew:
            grew = False
            for ri in schemas:
                inter = z & ri
                add = _closure(inter, fds) & ri
                if not add <= z:
                    z |= add
                    grew = True
        z_sets.append(_s(z))
        if not right <= z:
            preserved = False
            lost.append(_s(left) + "->" + _s(right))
    return {"preserved": preserved, "lost": lost, "zSets": z_sets}


# ---------------------------------------------------------------- decompose-4nf
def _parse_mvds(text):
    out = []
    for part in text.split(","):
        p = re.sub(r"\s", "", part)
        if p == "":
            continue
        if p.count("->->") != 1:
            raise ValueError("bad MVD: " + part)
        x, y = p.split("->->")
        out.append((_letters(x), _letters(y)))
    return out


def decompose_4nf(inp):
    attrs = _letters(inp["attrs"])
    mvds = _parse_mvds(inp["mvds"])
    splits = []
    leaves = []

    def rec(s):
        for x, y in mvds:
            if x <= s and x != s:
                yp = y & s
                if not yp <= x and (x | yp) != s:
                    splits.append(f"{_s(s)}: {_s(x)}->->{_s(yp)}")
                    rec(x | yp)                       # S1 first
                    rec(x | (s - x - yp))             # then S2
                    return
        leaves.append(s)

    rec(attrs)
    return {"schemas": [_s(s) for s in leaves], "splits": splits}


# ---------------------------------------------------------------- linear-hashing
def linear_hashing(inp):
    N0 = 2
    buckets = [[], []]
    level, p = 0, 0
    splits = []

    def h(k, lvl):
        return k % (N0 * (2 ** lvl))

    count = 0
    for k in inp["keys"]:
        b = h(k, level)
        if b < p:
            b = h(k, level + 1)
        buckets[b].append(k)
        count += 1
        if count > 2 * len(buckets):
            nb = len(buckets)
            buckets.append([])
            old = buckets[p]
            buckets[p] = []
            for key in old:
                if h(key, level + 1) == nb:
                    buckets[nb].append(key)
                else:
                    buckets[p].append(key)
            splits.append(p)
            p += 1
            if p == N0 * (2 ** level):
                level += 1
                p = 0
    return {"buckets": buckets, "splits": splits, "level": level, "pointer": p}


# ---------------------------------------------------------------- join-order-dp
def join_order_dp(inp):
    sizes, sel = inp["sizes"], inp["sel"]
    n = len(sizes)
    pairs = [(i, j) for i in range(n) for j in range(i + 1, n)]
    if len(sel) != len(pairs):
        raise ValueError("selectivity count mismatch")
    sel_of = dict(zip(pairs, sel))

    def size(mask):
        x = Fraction(1)
        for i in range(n):
            if mask >> i & 1:
                x *= sizes[i]
        for i, j in pairs:
            if mask >> i & 1 and mask >> j & 1:
                x = x * sel_of[(i, j)] / 100
        return x

    best, choice = {}, {}
    for mask in range(1, 1 << n):
        members = [i for i in range(n) if mask >> i & 1]
        if len(members) == 1:
            best[mask] = Fraction(0)
            continue
        s = size(mask)
        best_cost, best_r = None, None
        for r in members:                       # ascending index, first strictly lower wins
            c = best[mask ^ (1 << r)] + s
            if best_cost is None or c < best_cost:
                best_cost, best_r = c, r
        best[mask] = best_cost
        choice[mask] = best_r
    full = (1 << n) - 1
    record = []
    mask = full
    while bin(mask).count("1") > 1:
        r = choice[mask]
        record.append(r)
        mask ^= 1 << r
    record.append(mask.bit_length() - 1)        # the relation left alone is joined first
    order = [f"R{i + 1}" for i in reversed(record)]
    return {"cost": _r2(best[full]), "order": order}


# ---------------------------------------------------------------- db-checkpoint
def db_checkpoint(inp):
    toks = inp["log"].split()
    active = {}                  # transaction -> index of its B record
    ck = None                    # (checkpoint index, active list, truncateBefore)
    for i, t in enumerate(toks):
        m = re.fullmatch(r"([BUCK])(\d*)", t)
        if not m:
            raise ValueError("bad record: " + t)
        kind, digits = m.group(1), m.group(2)
        if kind == "K":
            if digits:
                raise ValueError("checkpoint takes no number")
            trunc = min(active.values()) if active else i
            ck = (i, sorted(active), trunc)
            continue
        if digits == "":
            raise ValueError("transaction number expected: " + t)
        n = int(digits)
        if kind == "B":
            if n in active:
                raise ValueError("transaction already active: " + t)
            active[n] = i
        elif kind == "U":
            if n not in active:
                raise ValueError("update outside a transaction: " + t)
        else:
            if n not in active:
                raise ValueError("commit outside a transaction: " + t)
            del active[n]
    total = len(toks)
    if ck is None:
        return {"truncateBefore": 0, "kept": total, "activeAtCheckpoint": None}
    trunc = ck[2]
    return {"truncateBefore": trunc, "kept": total - trunc, "activeAtCheckpoint": ck[1]}


# ---------------------------------------------------------------- shadow-paging
def shadow_paging(inp):
    ops = inp["ops"].split()
    master = {1: 1, 2: 2, 3: 3}
    current = dict(master)
    next_phys = 4
    allocated, freed = [], []
    pending = []
    private = {}
    first_written = []
    for op in ops:
        if op == "C":
            freed.extend(pending)
            master = dict(current)
            pending, private, first_written = [], {}, []
        elif op == "X":
            freed.extend(private[p] for p in first_written)
            current = dict(master)
            pending, private, first_written = [], {}, []
        else:
            m = re.fullmatch(r"W([123])", op)
            if not m:
                raise ValueError("unknown operation: " + op)
            p = int(m.group(1))
            if p in private:
                continue                        # already private: update in place
            phys = next_phys
            next_phys += 1
            allocated.append(phys)
            pending.append(current[p])
            current[p] = phys
            private[p] = phys
            first_written.append(p)
    return {"table": [[p, master[p]] for p in sorted(master)],
            "allocated": allocated, "freed": freed}


REF = {
    "amat-multilevel": amat_multilevel,
    "carry-lookahead": carry_lookahead,
    "nonrestoring-division": nonrestoring_division,
    "float-add": float_add,
    "ipv4-fragmentation": ipv4_fragmentation,
    "tcp-rto": tcp_rto,
    "dhcp-dora": dhcp_dora,
    "bgp-best-path": bgp_best_path,
    "split-horizon": split_horizon,
    "shannon-nyquist": shannon_nyquist,
    "csma-ca": csma_ca,
    "sql-eval-order": sql_eval_order,
    "er-to-relational": er_to_relational,
    "bplus-delete": bplus_delete,
    "fd-closure-set": fd_closure_set,
    "dependency-preserving": dependency_preserving,
    "decompose-4nf": decompose_4nf,
    "linear-hashing": linear_hashing,
    "join-order-dp": join_order_dp,
    "db-checkpoint": db_checkpoint,
    "shadow-paging": shadow_paging,
}

CHECK = {}

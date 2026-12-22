"""Independent references for the "compilers" Algorithm Lab group.

Written from docs/algo_specs/compilers.md only. Every algorithm in this group has one
exact answer, so every entry is a REF. Returns None where the spec says null.
"""
import math
import re
from collections import defaultdict


def _is_nt(sym):
    return len(sym) == 1 and "A" <= sym <= "Z"


def _is_var(tok):
    return len(tok) == 1 and "a" <= tok <= "z"


def _is_int(tok):
    return re.fullmatch(r"[0-9]+", tok) is not None


# ---------------------------------------------------------------- maximal-munch-lexer

_IDENT = re.compile(r"[A-Za-z_][A-Za-z0-9_]*")
_INTEGER = re.compile(r"[0-9]+")
_RULES = (
    [(w, w, "lit") for w in ("if", "while", "return")]
    + [("id", _IDENT, "re"), ("int", _INTEGER, "re")]
    + [(op, op, "lit") for op in ("==", "<=", ">=", "!=", "=", "<", ">", "+", "-", "*", "/", "(", ")")]
)


def _rule_len(src, p, matcher, kind):
    if kind == "lit":
        return len(matcher) if src.startswith(matcher, p) else 0
    m = matcher.match(src, p)
    return m.end() - p if m else 0


def maximal_munch(inp):
    src = inp["src"]
    tokens = []
    p = 0
    while p < len(src):
        if src[p] == " ":
            p += 1
            continue
        best, win = 0, None
        for typ, matcher, kind in _RULES:
            m = _rule_len(src, p, matcher, kind)
            if m > best:  # strictly greater: the earlier rule keeps a tie
                best, win = m, typ
        if best == 0:
            return {"tokens": tokens, "error": {"at": p, "char": src[p]}}
        tokens.append([win, src[p:p + best], p])
        p += best
    return {"tokens": tokens, "error": None}


# ---------------------------------------------------------------- nfa-to-dfa

class _Bad(Exception):
    pass


def _parse_pattern(s):
    if not s or any(c not in "ab|*()" for c in s):
        return None
    pos = [0]

    def peek():
        return s[pos[0]] if pos[0] < len(s) else None

    def expr():
        alts = [term()]
        while peek() == "|":
            pos[0] += 1
            alts.append(term())
        return alts[0] if len(alts) == 1 else ("alt", alts)

    def term():
        facs = [factor()]
        while peek() in ("a", "b", "("):
            facs.append(factor())
        return facs[0] if len(facs) == 1 else ("cat", facs)

    def factor():
        node = atom()
        while peek() == "*":
            pos[0] += 1
            node = ("star", node)
        return node

    def atom():
        c = peek()
        if c in ("a", "b"):
            pos[0] += 1
            return ("lit", c)
        if c == "(":
            pos[0] += 1
            node = expr()
            if peek() != ")":
                raise _Bad()
            pos[0] += 1
            return node
        raise _Bad()

    try:
        tree = expr()
    except _Bad:
        return None
    return tree if pos[0] == len(s) else None


def _thompson(tree):
    edges = []
    made = [0]

    def new():
        made[0] += 1
        return made[0] - 1

    def build(nd):
        kind = nd[0]
        if kind == "lit":
            s, t = new(), new()
            edges.append((s, nd[1], t))
            return s, t
        if kind == "cat":
            frags = [build(c) for c in nd[1]]
            for (_, b1), (a2, _) in zip(frags, frags[1:]):
                edges.append((b1, "eps", a2))
            return frags[0][0], frags[-1][1]
        if kind == "alt":
            frags = [build(c) for c in nd[1]]
            s, t = new(), new()
            for fs, ft in frags:
                edges.append((s, "eps", fs))
                edges.append((ft, "eps", t))
            return s, t
        fs, ft = build(nd[1])  # star
        s, t = new(), new()
        edges.extend([(s, "eps", fs), (s, "eps", t), (ft, "eps", fs), (ft, "eps", t)])
        return s, t

    start, accept = build(tree)
    return start, accept, made[0], edges


def nfa_to_dfa(inp):
    tree = _parse_pattern(inp["regex"])
    if tree is None:
        return None
    start, accept, n_states, edges = _thompson(tree)
    eps = defaultdict(list)
    move_tab = {"a": defaultdict(set), "b": defaultdict(set)}
    for s, lab, t in edges:
        if lab == "eps":
            eps[s].append(t)
        else:
            move_tab[lab][s].add(t)

    def closure(states):
        seen = set(states)
        stack = list(states)
        while stack:
            u = stack.pop()
            for v in eps[u]:
                if v not in seen:
                    seen.add(v)
                    stack.append(v)
        return tuple(sorted(seen))

    def move(states, c):
        out = set()
        for s in states:
            out |= move_tab[c].get(s, set())
        return out

    def name(st):
        return "{" + ",".join(str(x) for x in st) + "}"

    s0 = closure([start])
    order = [s0]
    index = {s0: 0}
    rows = []
    i = 0
    while i < len(order):
        cur = order[i]
        row = {}
        for c in ("a", "b"):
            m = move(cur, c)
            if not m:
                row[c] = None
            else:
                y = closure(m)
                if y not in index:
                    index[y] = len(order)
                    order.append(y)
                row[c] = y
        rows.append(row)
        i += 1
    dfa = []
    for st, row in zip(order, rows):
        dfa.append({
            "name": name(st),
            "accept": accept in st,
            "a": name(row["a"]) if row["a"] is not None else None,
            "b": name(row["b"]) if row["b"] is not None else None,
        })
    return {"nfaStates": n_states, "dfa": dfa}


# ---------------------------------------------------------------- dfa-minimization

def dfa_minimization(inp):
    delta = {}
    text = inp["trans"]
    if text.strip():
        for piece in text.split(","):
            toks = piece.split()
            if len(toks) != 3:
                return None
            frm, let, to = toks
            if let not in ("a", "b") or (frm, let) in delta:
                return None
            delta[(frm, let)] = to
    st = inp["start"].split()
    if len(st) != 1:
        return None
    start = st[0]
    acc_names = inp["accept"].split()
    states = {start, *acc_names}
    for (f, _), t in delta.items():
        states.add(f)
        states.add(t)
    for s in states:
        if (s, "a") not in delta or (s, "b") not in delta:
            return None

    reach = {start}
    stack = [start]
    while stack:
        u = stack.pop()
        for c in ("a", "b"):
            v = delta[(u, c)]
            if v not in reach:
                reach.add(v)
                stack.append(v)
    R = sorted(reach)
    acc = {s for s in acc_names if s in reach}

    def canon(keys):
        num, out = {}, {}
        for s in R:  # scan in sorted order: classes numbered by smallest member
            k = keys[s]
            if k not in num:
                num[k] = len(num)
            out[s] = num[k]
        return out, len(num)

    part, cnt = canon({s: (s in acc) for s in R})
    rounds = 0
    while True:
        rounds += 1
        keys = {s: (part[s], part[delta[(s, "a")]], part[delta[(s, "b")]]) for s in R}
        newpart, newcnt = canon(keys)
        if newcnt == cnt:
            part = newpart
            break
        part, cnt = newpart, newcnt
    groups = defaultdict(list)
    for s in R:
        groups[part[s]].append(s)
    classes = sorted((sorted(g) for g in groups.values()), key=lambda c: c[0])
    return {"count": cnt, "classes": classes, "rounds": rounds}


# ---------------------------------------------------------------- recursive-descent

class _Null(Exception):
    pass


def _round2(x):
    y = x * 100
    r = math.floor(y)
    if y - r >= 0.5:  # halves toward plus infinity, as Math.round
        r += 1
    return r / 100


def recursive_descent(inp):
    s = inp["expr"]
    toks = []
    i = 0
    while i < len(s):
        ch = s[i]
        if ch == " ":
            i += 1
        elif "0" <= ch <= "9":
            j = i
            while j < len(s) and "0" <= s[j] <= "9":
                j += 1
            toks.append(("num", s[i:j]))
            i = j
        elif ch in "+-*/()":
            toks.append(("op", ch))
            i += 1
        else:
            return None
    pos = [0]

    def peek_op():
        if pos[0] < len(toks) and toks[pos[0]][0] == "op":
            return toks[pos[0]][1]
        return None

    def expr():
        node = term()
        while peek_op() in ("+", "-"):
            op = peek_op()
            pos[0] += 1
            node = (op, node, term())
        return node

    def term():
        node = factor()
        while peek_op() in ("*", "/"):
            op = peek_op()
            pos[0] += 1
            node = (op, node, factor())
        return node

    def factor():
        if pos[0] >= len(toks):
            raise _Bad()
        kind, val = toks[pos[0]]
        if kind == "num":
            pos[0] += 1
            return ("leaf", val)
        if val == "(":
            pos[0] += 1
            node = expr()
            if peek_op() != ")":
                raise _Bad()
            pos[0] += 1
            return node
        raise _Bad()

    def value(nd):
        if nd[0] == "leaf":
            return float(nd[1])
        a, b = value(nd[1]), value(nd[2])
        op = nd[0]
        if op == "+":
            return a + b
        if op == "-":
            return a - b
        if op == "*":
            return a * b
        if b == 0.0:
            raise _Null()
        return a / b

    def prefix(nd):
        if nd[0] == "leaf":
            return str(int(nd[1]))
        return f"{nd[0]} {prefix(nd[1])} {prefix(nd[2])}"

    try:
        tree = expr()
        if pos[0] != len(toks):
            return None
        val = value(tree)
    except (_Bad, _Null):
        return None
    return {"prefix": prefix(tree), "value": _round2(val)}


# ---------------------------------------------------------------- grammar helpers

def _parse_grammar(text):
    if not isinstance(text, str) or not text.strip():
        return None
    rules = []
    for piece in re.split(r"[;\n]", text):
        piece = piece.strip()
        if not piece:
            continue
        if "->" not in piece:
            return None
        lhs, rhs = piece.split("->", 1)
        lhs = lhs.strip()
        if not _is_nt(lhs):
            return None
        alts = []
        for alt in rhs.split("|"):
            toks = alt.split()
            if not toks:
                return None
            if toks == ["eps"]:
                alts.append([])
                continue
            if "eps" in toks or "$" in toks:
                return None
            alts.append(toks)
        rules.append((lhs, alts))
    if not rules:
        return None
    nts, prods = [], []
    for lhs, alts in rules:
        if lhs not in nts:
            nts.append(lhs)
        for alt in alts:
            prods.append((lhs, alt))
    known = set(nts)
    for _, rhs in prods:
        for sym in rhs:
            if _is_nt(sym) and sym not in known:
                return None
    return {"start": rules[0][0], "prods": prods, "nts": nts}


def _first_seq(seq, first):
    out = set()
    for x in seq:
        if _is_nt(x):
            out |= first[x] - {"eps"}
            if "eps" not in first[x]:
                return out
        else:
            out.add(x)
            return out
    out.add("eps")
    return out


def _first_follow(g):
    nts, prods = g["nts"], g["prods"]
    first = {A: set() for A in nts}
    changed = True
    while changed:
        changed = False
        for A, alpha in prods:
            new = _first_seq(alpha, first)
            if not new <= first[A]:
                first[A] |= new
                changed = True
    follow = {A: set() for A in nts}
    follow[g["start"]].add("$")
    changed = True
    while changed:
        changed = False
        for A, alpha in prods:
            for i, B in enumerate(alpha):
                if not _is_nt(B):
                    continue
                f = _first_seq(alpha[i + 1:], first)
                add = (f - {"eps"}) | (follow[A] if "eps" in f else set())
                if not add <= follow[B]:
                    follow[B] |= add
                    changed = True
    return first, follow


# ---------------------------------------------------------------- ll1-first-follow

def ll1_first_follow(inp):
    g = _parse_grammar(inp["grammar"])
    if g is None:
        return None
    first, follow = _first_follow(g)
    prods, nts = g["prods"], g["nts"]
    cells = defaultdict(set)
    for i, (A, alpha) in enumerate(prods):
        f = _first_seq(alpha, first)
        for t in f - {"eps"}:
            cells[(A, t)].add(i)
        if "eps" in f:
            for t in follow[A]:
                cells[(A, t)].add(i)
    table = []
    for A in nts:
        for t in sorted(t for (B, t) in cells if B == A):
            table.append([A, t, sorted(cells[(A, t)])])
    return {
        "first": {A: sorted(first[A]) for A in nts},
        "follow": {A: sorted(follow[A]) for A in nts},
        "table": table,
        "conflicts": [e for e in table if len(e[2]) >= 2],
    }


# ---------------------------------------------------------------- lr0-items

def lr0_items(inp):
    g = _parse_grammar(inp["grammar"])
    if g is None:
        return None
    S = g["start"]
    prods = [(S + "'", [S])] + g["prods"]
    by_lhs = defaultdict(list)
    for idx, (A, _) in enumerate(prods):
        by_lhs[A].append(idx)

    def text_of(p, d):
        lhs, rhs = prods[p]
        parts = [lhs, "->"] + rhs[:d] + ["."] + rhs[d:]
        return " ".join(parts)

    def closure(items):
        lst = list(items)
        seen = set(lst)
        i = 0
        while i < len(lst):
            p, d = lst[i]
            rhs = prods[p][1]
            if d < len(rhs) and _is_nt(rhs[d]):
                for q in by_lhs[rhs[d]]:
                    if (q, 0) not in seen:
                        seen.add((q, 0))
                        lst.append((q, 0))
            i += 1
        return lst

    def goto_kernel(I, X):
        kern = []
        for p, d in I:
            rhs = prods[p][1]
            if d < len(rhs) and rhs[d] == X and (p, d + 1) not in kern:
                kern.append((p, d + 1))
        return kern

    states = [closure([(0, 0)])]
    kernel_id = {frozenset([(0, 0)]): 0}
    transitions = []
    si = 0
    while si < len(states):
        I = states[si]
        syms = []
        for p, d in I:
            rhs = prods[p][1]
            if d < len(rhs) and rhs[d] not in syms:
                syms.append(rhs[d])
        for X in syms:
            kern = goto_kernel(I, X)
            key = frozenset(kern)
            if key not in kernel_id:
                kernel_id[key] = len(states)
                states.append(closure(kern))
            transitions.append([si, X, kernel_id[key]])
        si += 1

    conflicts = []
    for si, I in enumerate(states):
        reduce_items = [(p, d) for p, d in I if p != 0 and d == len(prods[p][1])]
        shift_items = [(p, d) for p, d in I if d < len(prods[p][1]) and not _is_nt(prods[p][1][d])]
        texts = [text_of(p, d) for p, d in reduce_items]
        if len(reduce_items) >= 2:
            conflicts.append([si, "reduce-reduce", texts])
        if reduce_items and shift_items:
            conflicts.append([si, "shift-reduce", texts])
    return {
        "states": [[text_of(p, d) for p, d in I] for I in states],
        "transitions": transitions,
        "conflicts": conflicts,
    }


# ---------------------------------------------------------------- three-address-code

def _tac_tokens(s):
    toks = []
    i = 0
    while i < len(s):
        ch = s[i]
        if ch == " ":
            i += 1
        elif "a" <= ch <= "z":
            toks.append(("leaf", ch))
            i += 1
        elif "0" <= ch <= "9":
            j = i
            while j < len(s) and "0" <= s[j] <= "9":
                j += 1
            toks.append(("leaf", s[i:j]))
            i = j
        elif ch in "+-*/()":
            toks.append(("op", ch))
            i += 1
        else:
            return None
    return toks


def three_address_code(inp):
    toks = _tac_tokens(inp["expr"])
    if toks is None:
        return None
    pos = [0]

    def peek_op():
        if pos[0] < len(toks) and toks[pos[0]][0] == "op":
            return toks[pos[0]][1]
        return None

    def expr():
        node = term()
        while peek_op() in ("+", "-"):
            op = peek_op()
            pos[0] += 1
            node = (op, node, term())
        return node

    def term():
        node = factor()
        while peek_op() in ("*", "/"):
            op = peek_op()
            pos[0] += 1
            node = (op, node, factor())
        return node

    def factor():
        if pos[0] >= len(toks):
            raise _Bad()
        kind, val = toks[pos[0]]
        if kind == "leaf":
            pos[0] += 1
            return ("leaf", val)
        if val == "(":
            pos[0] += 1
            node = expr()
            if peek_op() != ")":
                raise _Bad()
            pos[0] += 1
            return node
        raise _Bad()

    try:
        tree = expr()
    except _Bad:
        return None
    if pos[0] != len(toks):
        return None

    code = []

    def gen(nd):
        if nd[0] == "leaf":
            return nd[1]
        left = gen(nd[1])
        right = gen(nd[2])
        temp = f"t{len(code) + 1}"
        code.append(f"{temp} = {left} {nd[0]} {right}")
        return temp

    result = gen(tree)
    return {"code": code, "result": result}


# ---------------------------------------------------------------- liveness-analysis

def liveness(inp):
    prog = inp["prog"]
    if not prog.strip():
        return None
    stmts = []
    for piece in prog.split(";"):
        s = piece.strip()
        if not s:
            return None
        toks = s.split(" ")
        if any(t == "" for t in toks):
            return None
        stmts.append(toks)
    n = len(stmts)
    use = [set() for _ in range(n)]
    defn = [None] * n
    succ = [[] for _ in range(n)]
    for i, toks in enumerate(stmts):
        nxt = [i + 1] if i + 1 < n else []
        if len(toks) == 3 and _is_var(toks[0]) and toks[1] == ":=" and (_is_var(toks[2]) or _is_int(toks[2])):
            defn[i] = toks[0]
            use[i] = {toks[2]} if _is_var(toks[2]) else set()
            succ[i] = nxt
        elif (len(toks) == 5 and _is_var(toks[0]) and toks[1] == ":="
              and (_is_var(toks[2]) or _is_int(toks[2])) and toks[3] in ("+", "-", "*", "/")
              and (_is_var(toks[4]) or _is_int(toks[4]))):
            defn[i] = toks[0]
            use[i] = {x for x in (toks[2], toks[4]) if _is_var(x)}
            succ[i] = nxt
        elif len(toks) == 4 and toks[0] == "if" and _is_var(toks[1]) and toks[2] == "goto" and _is_int(toks[3]):
            k = int(toks[3])
            if not 0 <= k < n:
                return None
            use[i] = {toks[1]}
            succ[i] = [k] + [j for j in nxt if j != k]
        elif len(toks) == 2 and toks[0] == "goto" and _is_int(toks[1]):
            k = int(toks[1])
            if not 0 <= k < n:
                return None
            succ[i] = [k]
        elif len(toks) == 2 and toks[0] == "ret" and _is_var(toks[1]):
            use[i] = {toks[1]}
        else:
            return None

    ins = [set() for _ in range(n)]
    outs = [set() for _ in range(n)]
    passes = 0
    while True:
        passes += 1
        changed = False
        for i in range(n - 1, -1, -1):
            new_out = set()
            for s in succ[i]:
                new_out |= ins[s]
            new_in = use[i] | (new_out - ({defn[i]} if defn[i] is not None else set()))
            if new_out != outs[i]:
                outs[i] = new_out
                changed = True
            if new_in != ins[i]:
                ins[i] = new_in
                changed = True
        if not changed:
            break
    return {
        "liveIn": [sorted(x) for x in ins],
        "liveOut": [sorted(x) for x in outs],
        "passes": passes,
    }


# ---------------------------------------------------------------- regex-backtracking-blowup

def regex_blowup(inp):
    n = inp["n"]
    subject = "a" * n
    steps = [0]

    def ch(i, c):
        steps[0] += 1
        return i < n and subject[i] == c

    def group(i):
        if not ch(i, "a"):
            return False
        return more(i + 1)

    def more(i):
        if ch(i, "a") and more(i + 1):
            return True
        return outer(i)

    def outer(i):
        if group(i):
            return True
        return ch(i, "b")

    matched = False
    for p in range(n + 1):
        if group(p):
            matched = True
            break
    return {"matched": matched, "steps": steps[0]}


REF = {
    "maximal-munch-lexer": maximal_munch,
    "nfa-to-dfa": nfa_to_dfa,
    "dfa-minimization": dfa_minimization,
    "recursive-descent": recursive_descent,
    "ll1-first-follow": ll1_first_follow,
    "lr0-items": lr0_items,
    "three-address-code": three_address_code,
    "liveness-analysis": liveness,
    "regex-backtracking-blowup": regex_blowup,
}

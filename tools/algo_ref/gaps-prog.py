"""Independent references for the gaps-prog group, written from docs/algo_specs/gaps-prog.md only.

REF[id](input) -> expected JSON result. Every entry in the group's catalogue is covered.
"""
import functools
import itertools
import re
from collections import deque

NAME_RE = r"[A-Za-z_][A-Za-z0-9_]*"


# ---------------------------------------------------------------------------
# pointer-arithmetic
# ---------------------------------------------------------------------------
def pointer_arithmetic(inp):
    base = inp["base"]
    size = int(inp["size"])
    vals = inp["vals"]
    index = inp["index"]

    # Byte-level memory: each value reduced mod 256**size, stored little-endian.
    modulus = 256 ** size
    mem = bytearray()
    for v in vals:
        mem += (v % modulus).to_bytes(size, "little")

    last = min(index, len(vals) - 1)

    # The pointer p starts at base and advances by one element per loop pass.
    walk = []
    p = base
    for _ in range(last + 1):
        walk.append(p)
        p += size

    address = base + index * size
    if index < len(vals):
        off = index * size
        value = int.from_bytes(bytes(mem[off:off + size]), "little")
    else:
        value = None
    return {"walk": walk, "address": address, "value": value}


# ---------------------------------------------------------------------------
# use-after-free
# ---------------------------------------------------------------------------
def use_after_free(inp):
    pieces = [p.strip() for p in inp["ops"].split(",")]
    pieces = [p for p in pieces if p]

    freed = []          # freed[b - 1] is True when block b has been freed
    ptr = {}            # pointer name -> block number
    errors = []
    free_order = []

    def is_name(s):
        return re.fullmatch(r"[a-z][a-z0-9]*", s) is not None

    for step, piece in enumerate(pieces, start=1):
        toks = piece.split()
        op = None
        if len(toks) == 2 and toks[0] in ("malloc", "free", "read", "write") and is_name(toks[1]):
            op, p = toks[0], toks[1]
        elif len(toks) == 3 and toks[0] == "copy" and is_name(toks[1]) and is_name(toks[2]):
            op, p, q = "copy", toks[1], toks[2]

        if op is None:
            errors.append({"step": step, "kind": "bad-operation"})
            continue

        if op == "malloc":
            freed.append(False)
            ptr[p] = len(freed)
        elif op == "copy":
            if q not in ptr:
                errors.append({"step": step, "kind": "unknown-pointer"})
            else:
                ptr[p] = ptr[q]
        elif op == "free":
            if p not in ptr:
                errors.append({"step": step, "kind": "unknown-pointer"})
            else:
                b = ptr[p]
                if freed[b - 1]:
                    errors.append({"step": step, "kind": "double-free"})
                else:
                    freed[b - 1] = True
                    free_order.append(b)
        else:  # read or write
            if p not in ptr:
                errors.append({"step": step, "kind": "unknown-pointer"})
            elif freed[ptr[p] - 1]:
                errors.append({"step": step, "kind": "use-after-free"})

    leaked = [b for b, f in enumerate(freed, start=1) if not f]
    return {"errors": errors, "freeOrder": free_order, "leaked": leaked}


# ---------------------------------------------------------------------------
# buffer-overflow-bounds
# ---------------------------------------------------------------------------
def buffer_overflow(inp):
    size = inp["size"]
    data = inp["data"]
    L = len(data)
    ret_lo, ret_hi = size + 4, size + 7

    # Unbounded copy: simulate the stores into a frame of cells, one store per index.
    frame_cells = size + 8 + L + 1
    frame = [None] * frame_cells
    unb_writes = []
    for i in range(L + 1):
        src = data[i] if i < L else "\0"
        frame[i] = src
        unb_writes.append(i)
    unb_overflow = [w for w in unb_writes if w >= size]
    unb_ret = any(ret_lo <= w <= ret_hi for w in unb_writes)

    # Bounded copy: a store happens only while there is room in the buffer.
    bnd_writes = []
    for i in range(L + 1):
        if i < size:
            bnd_writes.append(i)
        else:
            break
    bnd_overflow = [w for w in bnd_writes if w >= size]
    bnd_ret = any(ret_lo <= w <= ret_hi for w in bnd_writes)

    return {
        "unbounded": {"writes": unb_writes, "overflow": unb_overflow, "returnAddressHit": unb_ret},
        "bounded": {"writes": bnd_writes, "overflow": bnd_overflow, "returnAddressHit": bnd_ret},
    }


# ---------------------------------------------------------------------------
# copying-gc-cheney
# ---------------------------------------------------------------------------
def copying_gc(inp):
    succ = {}
    names = set()
    for u, v, _w in inp["edges"]:
        succ.setdefault(u, set()).add(v)
        names.add(u)
        names.add(v)
    roots = [r for r in re.split(r"[ ,]+", inp["roots"]) if r]
    names.update(roots)

    to_space = []
    copied = set()
    pending = deque()

    def forward(o):
        if o not in copied:
            copied.add(o)
            to_space.append(o)
            pending.append(o)

    for r in roots:
        forward(r)
    # Breadth-first: a neighbour is copied when first met, in ascending string order.
    while pending:
        x = pending.popleft()
        for c in sorted(succ.get(x, ())):
            forward(c)

    garbage = sorted(n for n in names if n not in copied)
    return {"order": list(to_space), "garbage": garbage}


# ---------------------------------------------------------------------------
# short-circuit-eval
# ---------------------------------------------------------------------------
class _ParseError(Exception):
    pass


def _tokenize(expr):
    toks = []
    i = 0
    n = len(expr)
    while i < n:
        ch = expr[i]
        if ch in " \t\r\n":
            i += 1
        elif expr.startswith("&&", i):
            toks.append(("AND", None))
            i += 2
        elif expr.startswith("||", i):
            toks.append(("OR", None))
            i += 2
        elif ch == "!":
            toks.append(("NOT", None))
            i += 1
        elif ch == "(":
            toks.append(("LP", None))
            i += 1
        elif ch == ")":
            toks.append(("RP", None))
            i += 1
        elif ch == "*":
            toks.append(("STAR", None))
            i += 1
        elif re.match(r"[A-Za-z_]", ch):
            m = re.compile(NAME_RE).match(expr, i)
            toks.append(("NAME", m.group()))
            i = m.end()
        else:
            raise _ParseError("character not allowed")
    return toks


def _parse(toks):
    pos = [0]

    def peek():
        return toks[pos[0]][0] if pos[0] < len(toks) else None

    def take():
        t = toks[pos[0]]
        pos[0] += 1
        return t

    def p_or():
        node = p_and()
        while peek() == "OR":
            take()
            node = ("or", node, p_and())
        return node

    def p_and():
        node = p_not()
        while peek() == "AND":
            take()
            node = ("and", node, p_not())
        return node

    def p_not():
        if peek() == "NOT":
            take()
            return ("not", p_not())
        return p_atom()

    def p_atom():
        k = peek()
        if k == "LP":
            take()
            node = p_or()
            if peek() != "RP":
                raise _ParseError("missing )")
            take()
            return node
        if k == "NAME":
            _, name = take()
            starred = False
            if peek() == "STAR":
                take()
                starred = True
            return ("name", name, starred)
        raise _ParseError("expected operand")

    if not toks:
        raise _ParseError("empty")
    node = p_or()
    if pos[0] != len(toks):
        raise _ParseError("text after expression")
    return node


def _leaves(node, out):
    # In-order walk gives source order for this grammar.
    if node[0] == "name":
        out.append(node[1] + ("*" if node[2] else ""))
    elif node[0] == "not":
        _leaves(node[1], out)
    else:
        _leaves(node[1], out)
        _leaves(node[2], out)
    return out


def short_circuit(inp):
    try:
        toks = _tokenize(inp["expr"])
        ast = _parse(toks)

        values = {}
        for piece in [p for p in re.split(r"[ ,]+", inp["vals"]) if p]:
            m = re.fullmatch(r"(" + NAME_RE + r")=(true|false)", piece)
            if not m:
                raise _ParseError("bad vals piece")
            values[m.group(1)] = m.group(2) == "true"

        for kind, name in toks:
            if kind == "NAME" and name not in values:
                raise _ParseError("no value for name")
    except _ParseError:
        return None

    evaluated = []
    skipped = []

    def ev(node):
        if node[0] == "name":
            evaluated.append(node[1] + ("*" if node[2] else ""))
            return values[node[1]]
        if node[0] == "not":
            return not ev(node[1])
        if node[0] == "and":
            if not ev(node[1]):
                skipped.extend(_leaves(node[2], []))
                return False
            return ev(node[2])
        # "or"
        if ev(node[1]):
            skipped.extend(_leaves(node[2], []))
            return True
        return ev(node[2])

    value = ev(ast)
    return {"value": bool(value), "evaluated": evaluated, "skipped": skipped}


# ---------------------------------------------------------------------------
# exception-unwind
# ---------------------------------------------------------------------------
def _parse_script(script):
    stmts = []
    for raw in script.split(";"):
        s = raw.strip()
        if s:
            stmts.append(s)

    parsed = []
    for s in stmts:
        parts = s.split(None, 1)
        kw = parts[0]
        rest = parts[1].strip() if len(parts) > 1 else ""
        if kw in ("end", "try", "finally", "endtry"):
            if rest:
                return None
            parsed.append((kw, None))
        elif kw in ("call", "throw"):
            if not re.fullmatch(NAME_RE, rest):
                return None
            parsed.append((kw, rest))
        elif kw == "print":
            parsed.append((kw, rest))
        else:
            return None
    return parsed


def _static_check(parsed):
    """Return {try_index: (finally_index, endtry_index)} or None when the script is invalid."""
    stack = []
    match = {}
    for idx, (kw, _arg) in enumerate(parsed):
        if kw == "call":
            stack.append(["call", idx, None])
        elif kw == "end":
            if not stack or stack[-1][0] != "call":
                return None
            stack.pop()
        elif kw == "try":
            stack.append(["try", idx, None])
        elif kw == "finally":
            if not stack or stack[-1][0] != "try" or stack[-1][2] is not None:
                return None
            stack[-1][2] = idx
        elif kw == "endtry":
            if not stack or stack[-1][0] != "try" or stack[-1][2] is None:
                return None
            top = stack.pop()
            match[top[1]] = (top[2], idx)
    if stack:
        return None
    return match


def exception_unwind(inp):
    parsed = _parse_script(inp["script"])
    if parsed is None:
        return None
    match = _static_check(parsed)
    if match is None:
        return None

    n = len(parsed)
    trace = []
    output = []
    stack = []      # frames: {"k": "call"} or {"k": "try", "phase": ..., "pending": ..., "idx": ...}
    pc = 0
    inflight = None
    uncaught = None

    while True:
        if inflight is None:
            if pc >= n:
                break
            kw, arg = parsed[pc]
            trace.append(pc)
            if kw == "call":
                stack.append({"k": "call"})
                pc += 1
            elif kw == "end":
                stack.pop()
                pc += 1
            elif kw == "try":
                stack.append({"k": "try", "phase": "body", "pending": None, "idx": pc})
                pc += 1
            elif kw == "finally":
                stack[-1]["phase"] = "finally"
                pc += 1
            elif kw == "print":
                output.append(arg)
                pc += 1
            elif kw == "throw":
                inflight = arg
                pc += 1
            elif kw == "endtry":
                fr = stack.pop()
                pc += 1
                if fr["pending"] is not None:
                    inflight = fr["pending"]
        else:
            # Unwinding: pc is the next statement that the flow would run.
            resumed = False
            while True:
                if not stack:
                    uncaught = inflight
                    break
                top = stack[-1]
                if top["k"] == "call":
                    stack.pop()
                    continue
                if top["phase"] == "finally":
                    stack.pop()          # the new exception replaces the older pending one
                    continue
                # Body phase: skip everything up to this try's finally, then run that finally.
                fin = match[top["idx"]][0]
                top["pending"] = inflight
                top["phase"] = "finally"
                inflight = None
                trace.append(fin)
                pc = fin + 1
                resumed = True
                break
            if not resumed:
                break

    return {"trace": trace, "output": output, "uncaught": uncaught}


# ---------------------------------------------------------------------------
# utf8-encoding
# ---------------------------------------------------------------------------
def _utf8_decode(bs):
    out = []
    i = 0
    n = len(bs)
    while i < n:
        b = bs[i]
        if b < 0x80:
            out.append(b)
            i += 1
            continue
        if 0xC2 <= b <= 0xDF:
            length, cp, lo = 2, b & 0x1F, 0x80
        elif 0xE0 <= b <= 0xEF:
            length, cp, lo = 3, b & 0x0F, 0x800
        elif 0xF0 <= b <= 0xF4:
            length, cp, lo = 4, b & 0x07, 0x10000
        else:
            out.append(0xFFFD)
            i += 1
            continue
        ok = i + length <= n
        if ok:
            for k in range(1, length):
                cb = bs[i + k]
                if (cb & 0xC0) != 0x80:
                    ok = False
                    break
                cp = (cp << 6) | (cb & 0x3F)
        if ok:
            ok = lo <= cp <= 0x10FFFF and not (0xD800 <= cp <= 0xDFFF)
        if ok:
            out.append(cp)
            i += length
        else:
            out.append(0xFFFD)
            i += 1
    return out


def utf8(inp):
    if inp["mode"] == "encode":
        raw = bytearray()
        for ch in inp["text"]:
            c = ord(ch)
            if 0xD800 <= c <= 0xDFFF:
                c = 0xFFFD
            raw += chr(c).encode("utf-8")
        return {
            "bytes": ["%02X" % b for b in raw],
            "roundTrip": "".join(chr(c) for c in _utf8_decode(raw)),
        }

    pieces = inp["bytes"].split()
    if not all(re.fullmatch(r"[0-9A-Fa-f]{2}", p) for p in pieces):
        return None
    raw = [int(p, 16) for p in pieces]
    cps = _utf8_decode(raw)
    return {"codePoints": cps, "text": "".join(chr(c) for c in cps)}


# ---------------------------------------------------------------------------
# map-filter-reduce
# ---------------------------------------------------------------------------
_FN = {
    "square": lambda x: x * x,
    "double": lambda x: x + x,
    "negate": lambda x: 0 - x,
}


def map_filter_reduce(inp):
    f = _FN[inp["fn"]]
    above = inp["above"]
    mapped = list(map(f, inp["arr"]))
    kept = list(filter(lambda y: y > above, mapped))
    total = functools.reduce(lambda acc, y: acc + y, kept, 0)
    running = list(itertools.accumulate(kept))
    return {"mapped": mapped, "kept": kept, "total": total, "running": running}


# ---------------------------------------------------------------------------
# closure-capture
# ---------------------------------------------------------------------------
def closure_capture(inp):
    count = inp["count"]
    shared = {"i": 0}            # the one shared variable i
    closures = []                # each entry: (copy taken now, link to the shared variable)
    while shared["i"] < count:
        k = len(closures)
        copy = shared["i"]
        closures.append((copy, shared))
        shared["i"] = shared["i"] + 1
    # Loop has ended; the test failed after the last increment, so i == count.
    by_value = []
    late = []
    for copy, link in closures:
        by_value.append(copy)
        late.append(link["i"])
    return {"byValue": by_value, "late": late}


REF = {
    "pointer-arithmetic": pointer_arithmetic,
    "use-after-free": use_after_free,
    "buffer-overflow-bounds": buffer_overflow,
    "copying-gc-cheney": copying_gc,
    "short-circuit-eval": short_circuit,
    "exception-unwind": exception_unwind,
    "utf8-encoding": utf8,
    "map-filter-reduce": map_filter_reduce,
    "closure-capture": closure_capture,
}

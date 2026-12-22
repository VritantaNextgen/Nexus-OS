"""Independent references for site/algos/prog-memory.js.

Written from docs/algo_specs/prog-memory.md and docs/algo_catalogue.json only.
Each reference uses a different method from the obvious one where that is easy:
greedy place values, integer masking, struct packing, cell-level simulation,
explicit tree nodes, reachability fixed points, Python's own type() and __mro__,
and an event heap. Inputs are dicts keyed as the spec names them.
"""
import heapq
import math
import re
import struct
from collections import deque


def _names(text):
    return [t for t in re.split(r"[,\s]+", text.strip()) if t]


def _tokens(text):
    return text.split()


# ---------------------------------------------------------------- base-conversion
_DIGITS = "0123456789ABCDEF"


def base_conversion(inp):
    n, base = inp["n"], inp["base"]
    if n == 0:
        return "0"
    # Greedy place values: largest power of base <= n, then peel off digits.
    # Different from repeated division, so the two cannot share a mistake.
    p = 1
    while p * base <= n:
        p *= base
    out = []
    while p >= 1:
        d = n // p
        out.append(_DIGITS[d])
        n -= d * p
        p //= base
    return "".join(out)


# ---------------------------------------------------------------- twos-complement
def twos_complement(inp):
    value, add = inp["value"], inp["add"]
    u = value & 0xFF                  # Python's & gives the 8-bit two's complement pattern
    s = (value + add) & 0xFF          # wrap the true sum modulo 256
    signed = s - 256 if s >= 128 else s
    true_sum = value + add
    return {
        "pattern": format(u, "08b"),
        "unsigned": u,
        "sum": signed,
        "overflow": not (-128 <= true_sum <= 127),
    }


# ---------------------------------------------------------------- float-ieee754
def float_ieee754(inp):
    x = inp["x"][0]
    sign = 1 if x < 0 else 0          # -0 gets sign 0, as the spec says
    # struct rounds the double to binary32 (round to nearest, ties to even)
    bits = int.from_bytes(struct.pack(">f", abs(x)), "big")
    exponent = (bits >> 23) & 0xFF
    fraction = format(bits & 0x7FFFFF, "023b")
    full = (sign << 31) | bits
    return {
        "sign": sign,
        "exponent": exponent,
        "fraction": fraction,
        "hex": format(full, "08X"),
    }


# ---------------------------------------------------------------- first-fit-alloc
def first_fit_alloc(inp):
    size = inp["size"]
    cells = ["."] * size              # one cell per unit; blocks are the runs of cells
    failed = []
    live = set()
    for tok in _tokens(inp["ops"]):
        m = re.fullmatch(r"([A-Z]):([0-9]+)", tok)
        if m:
            name, n = m.group(1), int(m.group(2))
            if n < 1 or name in live:
                continue
            # First window of n consecutive free cells = first free block with size >= n
            start, run = None, 0
            for i in range(size):
                if cells[i] == ".":
                    run += 1
                    if run == n:
                        start = i - n + 1
                        break
                else:
                    run = 0
            if start is None:
                failed.append(name)
            else:
                for i in range(start, start + n):
                    cells[i] = name
                live.add(name)
            continue
        m = re.fullmatch(r"-([A-Z])", tok)
        if m:
            name = m.group(1)
            if name in live:
                live.discard(name)
                for i in range(size):
                    if cells[i] == name:
                        cells[i] = "."
    free = []
    i = 0
    while i < size:
        if cells[i] == ".":
            j = i
            while j < size and cells[j] == ".":
                j += 1
            free.append([i, j - i])
            i = j
        else:
            i += 1
    return {"cells": cells, "failed": failed, "free": free}


# ---------------------------------------------------------------- buddy-allocator
class _Node:
    def __init__(self, start, size, parent=None):
        self.start = start
        self.size = size
        self.parent = parent
        self.kids = None              # None means leaf
        self.taken = False
        self.owner = None


def _leaves(node):
    if node.kids is None:
        yield node
    else:
        for c in node.kids:
            yield from _leaves(c)


def buddy_allocator(inp):
    N = 2 ** inp["k"]
    root = _Node(0, N)
    live = set()
    failed = []
    for tok in _tokens(inp["ops"]):
        m = re.fullmatch(r"([A-Z]):([0-9]+)", tok)
        if m:
            name, n = m.group(1), int(m.group(2))
            if n < 1 or name in live:
                continue
            need = 1
            while need < n:
                need *= 2
            cands = [lf for lf in _leaves(root) if not lf.taken and lf.size >= need]
            if not cands:
                failed.append(name)
                continue
            node = min(cands, key=lambda lf: (lf.size, lf.start))
            while node.size > need:
                half = node.size // 2
                left = _Node(node.start, half, node)
                right = _Node(node.start + half, half, node)
                node.kids = [left, right]
                node = left               # the right buddy stays a free leaf
            node.taken = True
            node.owner = name
            live.add(name)
            continue
        m = re.fullmatch(r"-([A-Z])", tok)
        if m:
            name = m.group(1)
            if name not in live:
                continue
            leaf = next(lf for lf in _leaves(root) if lf.taken and lf.owner == name)
            leaf.taken = False
            leaf.owner = None
            live.discard(name)
            cur = leaf
            while cur.parent is not None:
                p = cur.parent
                buddy = p.kids[1] if p.kids[0] is cur else p.kids[0]
                if buddy.kids is None and not buddy.taken:
                    p.kids = None         # parent becomes a free leaf
                    cur = p
                else:
                    break
    blocks = [[lf.owner, lf.start, lf.size] for lf in _leaves(root) if lf.taken]
    free = [[lf.start, lf.size] for lf in _leaves(root) if not lf.taken]
    return {"blocks": blocks, "failed": failed, "free": free}


# ---------------------------------------------------------------- mark-sweep
def mark_sweep(inp):
    edges = [(e[0], e[1]) for e in inp["edges"]]
    roots = _names(inp["roots"])
    objects = sorted({u for u, _ in edges} | {v for _, v in edges} | set(roots))
    # Fixed point: keep following references until nothing new is marked.
    marked = set(roots)
    changed = True
    while changed:
        changed = False
        for u, v in edges:
            if u in marked and v not in marked:
                marked.add(v)
                changed = True
    return {
        "marked": sorted(marked),
        "freed": [o for o in objects if o not in marked],
    }


# ---------------------------------------------------------------- ref-counting
def ref_counting(inp):
    pairs, seen = [], set()
    for e in inp["edges"]:
        p = (e[0], e[1])
        if p not in seen:
            seen.add(p)
            pairs.append(p)
    roots = _names(inp["roots"])
    drops = _names(inp["drop"])
    objects = sorted({x for p in pairs for x in p} | set(roots) | set(drops))
    out = {x: sorted({v for (u, v) in pairs if u == x}) for x in objects}
    count = {x: 0 for x in objects}
    hold = {x: 0 for x in objects}
    for _, v in pairs:
        count[v] += 1
    for r in roots:
        hold[r] += 1
        count[r] += 1

    freed = []
    queue = deque()

    def drain():
        while queue:
            x = queue.popleft()
            freed.append(x)
            for y in out[x]:
                count[y] -= 1
                if count[y] == 0:
                    queue.append(y)

    queue.extend(x for x in objects if count[x] == 0)
    drain()
    for d in drops:
        if hold[d] == 0:
            continue
        hold[d] -= 1
        count[d] -= 1
        if count[d] == 0:
            queue.append(d)
            drain()

    freed_set = set(freed)
    alive_sim = sorted(x for x in objects if x not in freed_set)

    # Cross-check by a different characterisation: an object survives exactly when
    # it is reachable from a root still held, or from an object on a cycle.
    reach = {x: set(out[x]) for x in objects}
    changed = True
    while changed:
        changed = False
        for x in objects:
            new = set()
            for y in reach[x]:
                new |= reach[y]
            if not new <= reach[x]:
                reach[x] |= new
                changed = True
    seeds = {x for x in objects if hold[x] > 0} | {x for x in objects if x in reach[x]}
    alive_char = set(seeds)
    for s in seeds:
        alive_char |= reach[s]
    assert sorted(alive_char) == alive_sim, "ref-counting cross-check failed"
    return {"freed": freed, "alive": alive_sim}


# ---------------------------------------------------------------- call-stack-recursion
def call_stack_recursion(inp):
    n = inp["n"]
    value = math.factorial(n)         # the value, from the standard library
    # Depth: simulate the calls with an explicit stack of frames
    stack = [n]
    max_depth = len(stack)
    while stack[-1] > 1:
        stack.append(stack[-1] - 1)
        max_depth = max(max_depth, len(stack))
    # Unwind: the base frame returns 1, then each frame multiplies its own k
    unwound = 1
    for k in reversed(stack[:-1]):
        unwound = k * unwound
    assert unwound == value, "call-stack unwind disagrees with math.factorial"
    return {"value": value, "maxDepth": max_depth}


# ---------------------------------------------------------------- vtable-dispatch
def _noop(self):
    return None


_SLOTS = {"speak": 0, "move": 1, "eat": 2}


def vtable_dispatch(inp):
    # Classes built with type(); the lookup uses Python's own __mro__ search
    animal = type("Animal", (), {"speak": _noop, "move": _noop, "eat": _noop})
    dog = type("Dog", (animal,), {"speak": _noop, "move": _noop})
    puppy = type("Puppy", (dog,), {"speak": _noop})
    cls = {"Animal": animal, "Dog": dog, "Puppy": puppy}[inp["type"]]
    method = inp["method"]
    owner = next(k for k in cls.__mro__ if method in k.__dict__)
    return {"implementation": f"{owner.__name__}.{method}", "slot": _SLOTS[method]}


# ---------------------------------------------------------------- c3-linearization
def c3_linearization(inp):
    target = inp["target"].strip()
    if target == "":
        return None
    decl = {}
    for entry in inp["classes"].split(";"):
        if entry.strip() == "":
            continue
        if ":" in entry:
            name, rest = entry.split(":", 1)
        else:
            name, rest = entry, ""
        decl[name.strip()] = [b.strip() for b in rest.split(",") if b.strip() != ""]

    made = {}        # name -> built class, or None when there is no order
    visiting = set()

    def build(name):
        if name in made:
            return made[name]
        if name in visiting:          # a class that depends on itself
            return None
        visiting.add(name)
        base_classes = []
        for b in decl.get(name, []):  # undeclared bases are classes with no bases
            bc = build(b)
            if bc is None:
                visiting.discard(name)
                made[name] = None
                return None
            base_classes.append(bc)
        visiting.discard(name)
        try:
            cls = type(name, tuple(base_classes), {})
        except TypeError:             # Python rejects inconsistent hierarchies
            cls = None
        made[name] = cls
        return cls

    cls = build(target)
    if cls is None:
        return None
    return [k.__name__ for k in cls.__mro__ if k is not object]


# ---------------------------------------------------------------- race-interleaving
def race_interleaving(inp):
    toks = inp["schedule"].split()
    if len(toks) != 6 or any(t not in ("A", "B") for t in toks) or toks.count("A") != 3:
        return None
    x = 0
    reg = {"A": None, "B": None}
    step = {"A": 0, "B": 0}
    for t in toks:
        k = step[t]
        if k == 0:
            reg[t] = x                # read
        elif k == 1:
            reg[t] = reg[t] + 1       # add
        else:
            x = reg[t]                # write
        step[t] += 1
    return {"counter": x, "outcome": "correct" if x == 2 else "lost update"}


# ---------------------------------------------------------------- mutex-schedule
def mutex_schedule(inp):
    arrival, hold = inp["arrival"], inp["hold"]
    if len(arrival) != len(hold):
        return None
    n = len(arrival)
    # Events are (time, kind, thread): kind 0 = release, 1 = arrival, so releases come first
    events = [(arrival[i], 1, i) for i in range(n)]
    heapq.heapify(events)
    holder = None
    queue = deque()
    order = []
    taken_at = [None] * n
    while events:
        t, kind, i = heapq.heappop(events)
        if kind == 0:
            holder = None
            if queue:
                j = queue.popleft()
                holder = j
                order.append(f"T{j + 1}")
                taken_at[j] = t
                heapq.heappush(events, (t + hold[j], 0, j))
        else:
            if holder is None:
                holder = i
                order.append(f"T{i + 1}")
                taken_at[i] = t
                heapq.heappush(events, (t + hold[i], 0, i))
            else:
                queue.append(i)
    waits = [taken_at[i] - arrival[i] for i in range(n)]
    if n == 0:
        avg = 0
    else:
        avg = math.floor(sum(waits) / n * 100 + 0.5) / 100
    return {"order": order, "waits": waits, "avgWait": avg}


REF = {
    "base-conversion": base_conversion,
    "twos-complement": twos_complement,
    "float-ieee754": float_ieee754,
    "first-fit-alloc": first_fit_alloc,
    "buddy-allocator": buddy_allocator,
    "mark-sweep": mark_sweep,
    "ref-counting": ref_counting,
    "call-stack-recursion": call_stack_recursion,
    "vtable-dispatch": vtable_dispatch,
    "c3-linearization": c3_linearization,
    "race-interleaving": race_interleaving,
    "mutex-schedule": mutex_schedule,
}

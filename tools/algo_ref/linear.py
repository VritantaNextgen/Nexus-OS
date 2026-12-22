"""Independent references for site/algos/linear.js, written from docs/algo_specs/linear.md only.

Where practical each reference uses a different method from the spec's pseudocode:
deque, OrderedDict, heapq.merge, sorted(), brute force, a visited-set walk,
Fraction for truncating division, Python's own eval for postfix, a recursive
pointer reversal, precedence climbing for infix-to-postfix, and bracket
reduction for balance. A spec "null" is returned as None.
"""
import re
from collections import OrderedDict, deque
from fractions import Fraction
import heapq

SAFE = 9007199254740991
DIGITS = "0123456789"
WHOLE = re.compile(r"-?[0-9]+")


def whole(tok, lo=None, hi=None):
    """A whole number token (optional leading '-', digits only), or None."""
    if not WHOLE.fullmatch(tok):
        return None
    v = int(tok)
    if (lo is not None and v < lo) or (hi is not None and v > hi):
        return None
    return v


def parse_ops(text, arity):
    """Operation text from the spec. arity maps verb -> count of numbers.

    Returns a list of (verb, [numbers]) or None when the text is invalid.
    Whitespace-only pieces are treated as empty pieces and ignored.
    """
    ops = []
    for piece in text.split(","):
        parts = piece.split()
        if not parts:
            continue
        verb = parts[0].lower()
        if verb not in arity:
            return None
        nums = []
        for t in parts[1:]:
            v = whole(t, -99, 99)
            if v is None:
                return None
            nums.append(v)
        if len(nums) != arity[verb]:
            return None
        ops.append((verb, nums))
    return ops


# ---------------------------------------------------------------- stack-ops
def stack_ops(inp):
    ops = parse_ops(inp["ops"], {"push": 1, "pop": 0})
    if ops is None:
        return None
    stack = deque()  # used as a stack: append on top, pop from the same end
    popped, refused = [], []
    for n, (verb, nums) in enumerate(ops, 1):
        if verb == "push":
            stack.append(nums[0])
        elif stack:
            popped.append(stack.pop())
        else:
            refused.append(n)
    return {"popped": popped, "final": list(stack), "refused": refused}


# ------------------------------------------------------------ circular-queue
def circular_queue(inp):
    cap = inp["capacity"]
    if not isinstance(cap, int) or cap < 1 or cap > 6:
        return None
    ops = parse_ops(inp["ops"], {"enqueue": 1, "dequeue": 0})
    if ops is None:
        return None
    q = deque()
    dequeued, refused = [], []
    for n, (verb, nums) in enumerate(ops, 1):
        if verb == "enqueue":
            if len(q) == cap:
                refused.append(n)
            else:
                q.append(nums[0])
        else:
            if q:
                dequeued.append(q.popleft())
            else:
                refused.append(n)
    return {"dequeued": dequeued, "final": list(q), "refused": refused}


# ------------------------------------------------------------------ deque-ops
def deque_ops(inp):
    ops = parse_ops(inp["ops"], {"push_front": 1, "push_back": 1,
                                 "pop_front": 0, "pop_back": 0})
    if ops is None:
        return None
    d = deque()
    popped, refused = [], []
    for n, (verb, nums) in enumerate(ops, 1):
        if verb == "push_front":
            d.appendleft(nums[0])
        elif verb == "push_back":
            d.append(nums[0])
        elif verb == "pop_front":
            if d:
                popped.append(d.popleft())
            else:
                refused.append(n)
        else:  # pop_back
            if d:
                popped.append(d.pop())
            else:
                refused.append(n)
    return {"popped": popped, "final": list(d), "refused": refused}


# ------------------------------------------------------------ balanced-brackets
OPENERS = {"(": ")", "[": "]", "{": "}"}
CLOSER_TO_OPENER = {")": "(", "]": "[", "}": "{"}


def _reduce_pairs(items):
    """Delete adjacent matching opener-closer pairs until none are left.

    items is a list of (char, index). For a prefix with no earlier failure the
    normal form holds only openers, and its last element is the stack top.
    """
    items = list(items)
    found = True
    while found:
        found = False
        for k in range(len(items) - 1):
            a, b = items[k][0], items[k + 1][0]
            if a in OPENERS and OPENERS[a] == b:
                del items[k:k + 2]
                found = True
                break
    return items


def balanced_brackets(inp):
    s = inp["brackets"]
    if any(c not in "()[]{}" for c in s):
        return None
    # The first closer that cannot match is the failure point.
    for i, c in enumerate(s):
        if c in CLOSER_TO_OPENER:
            top = _reduce_pairs([(s[j], j) for j in range(i)])
            if not top or CLOSER_TO_OPENER[c] != top[-1][0]:
                return {"balanced": False, "at": i}
    rest = _reduce_pairs([(c, i) for i, c in enumerate(s)])
    if not rest:
        return {"balanced": True, "at": None}
    return {"balanced": False, "at": rest[0][1]}  # leftmost unclosed opener


# ---------------------------------------------------------------- shunting-yard
TOKEN = re.compile(r"[0-9]+|[-+*/^()]")
PREC = {"^": 3, "*": 2, "/": 2, "+": 1, "-": 1}


def shunting_yard(inp):
    s = inp["expr"]
    if any(c not in DIGITS + "+-*/^() " for c in s):
        return None
    toks = TOKEN.findall(s)  # a number is a maximal digit run; spaces only separate
    if not toks:
        return ""
    pos = [0]

    def peek():
        return toks[pos[0]] if pos[0] < len(toks) else None

    def primary():
        t = peek()
        if t is None:
            raise ValueError("operand expected")
        if t[0] in DIGITS:
            pos[0] += 1
            return ("num", t)
        if t == "(":
            pos[0] += 1
            node = expr(1)
            if peek() != ")":
                raise ValueError("unclosed bracket")
            pos[0] += 1
            return node
        raise ValueError("operand expected")

    def expr(min_prec):
        # precedence climbing: left-associative operators bind their right side
        # at prec+1, right-associative ^ at prec.
        left = primary()
        while True:
            t = peek()
            if t not in PREC or PREC[t] < min_prec:
                break
            pos[0] += 1
            right = expr(PREC[t] if t == "^" else PREC[t] + 1)
            left = (t, left, right)
        return left

    try:
        root = expr(1)
    except ValueError:
        return None
    if pos[0] != len(toks):
        return None  # a ')' with no '(' or two operands together

    out = []

    def post(node):
        if node[0] == "num":
            out.append(node[1])
        else:
            post(node[1])
            post(node[2])
            out.append(node[0])

    post(root)
    return " ".join(out)


# ------------------------------------------------------------------ postfix-eval
def _chk(v):
    if abs(v) > SAFE:
        raise ArithmeticError("outside the safe integer range")
    return v


def _add(a, b):
    return _chk(a + b)


def _sub(a, b):
    return _chk(a - b)


def _mul(a, b):
    return _chk(a * b)


def _div(a, b):
    if b == 0:
        raise ArithmeticError("division by zero")
    return _chk(int(Fraction(a, b)))  # int() of a Fraction truncates toward zero


POSTFIX_HELPERS = {"__builtins__": {}, "chk": _chk, "add": _add,
                   "sub": _sub, "mul": _mul, "div": _div}
POSTFIX_NAME = {"+": "add", "-": "sub", "*": "mul", "/": "div"}


def postfix_eval(inp):
    toks = inp["expr"].split()
    if not toks:
        return None
    # Shape check: enough operands for every operator, exactly one value at the end.
    depth = 0
    for t in toks:
        if t in POSTFIX_NAME:
            if depth < 2:
                return None
            depth -= 1
        elif re.fullmatch(r"[0-9]+", t):
            depth += 1
        else:
            return None
    if depth != 1:
        return None
    # Build a Python expression from the postfix tokens and let eval run it.
    stack = []
    for t in toks:
        if t in POSTFIX_NAME:
            b = stack.pop()
            a = stack.pop()
            stack.append(f"{POSTFIX_NAME[t]}({a},{b})")
        else:
            stack.append(f"chk({int(t)})")
    try:
        return eval(stack[0], dict(POSTFIX_HELPERS), {})  # noqa: S307 (generated from digits and operators only)
    except (ArithmeticError, OverflowError):
        return None


# ------------------------------------------------------------ linked-list-reverse
class _Node:
    __slots__ = ("val", "next")

    def __init__(self, val, nxt):
        self.val = val
        self.next = nxt


def linked_list_reverse(inp):
    head = None
    for v in reversed(inp["values"]):
        head = _Node(v, head)

    def rev(node, prev):
        # recursive pointer reversal: returns the new head
        if node is None:
            return prev
        nxt = node.next
        node.next = prev
        return rev(nxt, node)

    new_head = rev(head, None)
    out = []
    cur = new_head
    while cur is not None:
        out.append(cur.val)
        cur = cur.next
    return out


# ------------------------------------------------------------------- floyd-cycle
def floyd_cycle(inp):
    nxt = inp["next"]
    n = len(nxt)
    if any(v < -1 or v >= n for v in nxt):
        return None
    if n == 0:
        return {"cycle": False, "start": None}
    # Visited-set walk from node 0: the first node reached twice is where the cycle starts.
    seen = set()
    cur = 0
    while cur != -1:
        if cur in seen:
            return {"cycle": True, "start": cur}
        seen.add(cur)
        cur = nxt[cur]
    return {"cycle": False, "start": None}


# ------------------------------------------------------------ merge-sorted-lists
def merge_sorted_lists(inp):
    a, b = inp["a"], inp["b"]
    for lst in (a, b):
        if any(lst[k] > lst[k + 1] for k in range(len(lst) - 1)):
            return None
    return list(heapq.merge(a, b))


# ------------------------------------------------------------------ next-greater
def next_greater(inp):
    v = inp["values"]
    out = []
    for i in range(len(v)):  # brute force: scan right for the first strictly greater value
        ans = None
        for j in range(i + 1, len(v)):
            if v[j] > v[i]:
                ans = v[j]
                break
        out.append(ans)
    return out


# ----------------------------------------------------------------------- lru-cache
def lru_cache(inp):
    cap = inp["capacity"]
    if not isinstance(cap, int) or cap < 1 or cap > 5:
        return None
    ops = parse_ops(inp["ops"], {"put": 2, "get": 1})
    if ops is None:
        return None
    cache = OrderedDict()  # first key = least recently used
    gets = []
    for verb, nums in ops:
        if verb == "get":
            k = nums[0]
            if k in cache:
                cache.move_to_end(k)
                gets.append(cache[k])
            else:
                gets.append(None)
        else:
            k, v = nums
            if k in cache:
                cache[k] = v
                cache.move_to_end(k)
            else:
                if len(cache) == cap:
                    cache.popitem(last=False)
                cache[k] = v
    return {"gets": gets, "order": list(cache.keys())}


# ------------------------------------------------------------------ sparse-matrix
def _parse_triplets(text, rows, cols):
    """Returns {(row, col): value} for nonzero values, or None if invalid."""
    entries = {}
    seen = set()
    for piece in text.split(","):
        parts = piece.split()
        if not parts:
            continue
        if len(parts) != 3:
            return None
        r = whole(parts[0])
        c = whole(parts[1])
        v = whole(parts[2], -1000000000, 1000000000)
        if r is None or c is None or v is None:
            return None
        if not (0 <= r < rows and 0 <= c < cols):
            return None
        if (r, c) in seen:
            return None  # a repeated position is invalid even when a value is 0
        seen.add((r, c))
        if v != 0:
            entries[(r, c)] = v
    return entries


def sparse_matrix(inp):
    rows, cols = inp["rows"], inp["cols"]
    if not (1 <= rows <= 6 and 1 <= cols <= 6):
        return None
    a = _parse_triplets(inp["a"], rows, cols)
    if a is None:
        return None
    b = _parse_triplets(inp["b"], rows, cols)
    if b is None:
        return None
    total = dict(a)
    for pos, v in b.items():
        total[pos] = total.get(pos, 0) + v
    return [[r, c, v] for (r, c), v in sorted(total.items()) if v != 0]


REF = {
    "stack-ops": stack_ops,
    "circular-queue": circular_queue,
    "deque-ops": deque_ops,
    "balanced-brackets": balanced_brackets,
    "shunting-yard": shunting_yard,
    "postfix-eval": postfix_eval,
    "linked-list-reverse": linked_list_reverse,
    "floyd-cycle": floyd_cycle,
    "merge-sorted-lists": merge_sorted_lists,
    "next-greater": next_greater,
    "lru-cache": lru_cache,
    "sparse-matrix": sparse_matrix,
}

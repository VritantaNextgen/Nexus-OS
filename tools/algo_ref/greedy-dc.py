"""Independent references for site/algos/greedy-dc.js (written from docs/algo_specs/greedy-dc.md only).

Every entry is a CHECK: it recomputes the answer the spec defines exactly, and it also tests the
answer with a method that does not share the spec's procedure (brute force over subsets, exact
Fraction arithmetic, Kraft's inequality, exhaustive enumeration, legality simulation, BFS).
"""
from fractions import Fraction
from itertools import combinations_with_replacement, permutations, product
from math import isqrt


# ---------- shared helpers ----------

def _subsets(n):
    for mask in range(1 << n):
        yield [i for i in range(n) if mask >> i & 1]


# ---------- activity-selection ----------

def _act_greedy(s, f):
    order = sorted(range(len(s)), key=lambda i: (f[i], s[i], i))
    last, chosen = None, []
    for i in order:
        if last is None or s[i] >= last:
            chosen.append(i + 1)
            last = f[i]
    return chosen


def act_check(inp, res):
    s, f = inp["starts"], inp["finishes"]
    n = len(s)
    if any(f[i] <= s[i] for i in range(n)):
        return "generator should never produce finish <= start"
    expect = _act_greedy(s, f)
    if res != {"chosen": expect, "count": len(expect)}:
        return f"expected {{'chosen': {expect}, 'count': {len(expect)}}}"
    # brute force: largest set of pairwise compatible activities (touching allowed)
    def compat(i, j):
        return f[i] <= s[j] or f[j] <= s[i]
    best = 0
    for sub in _subsets(n):
        if len(sub) > best and all(compat(a, b) for k, a in enumerate(sub) for b in sub[k + 1:]):
            best = len(sub)
    if len(expect) != best:
        return f"greedy picked {len(expect)} but brute force finds {best}"
    return True


# ---------- fractional-knapsack ----------

def _fk_greedy(v, w, C):
    n = len(v)
    order = sorted(range(n), key=lambda i: (-Fraction(v[i], w[i]), i))
    room, taken = C, [0] * n
    for i in order:
        if w[i] <= room:
            taken[i] = w[i]
            room -= w[i]
        elif room > 0:
            taken[i] = room
            room = 0
    exact = sum((Fraction(v[i] * taken[i], w[i]) for i in range(n)), Fraction(0))
    return taken, exact


def _fk_optimum(v, w, C):
    """Vertex argument: an optimal vertex of {0<=x<=1, w.x<=C} has at most one fractional item.
    Enumerate every set S of fully taken items, then the best single fractional item outside S."""
    n = len(v)
    best = Fraction(0)
    for S in _subsets(n):
        ws = sum(w[i] for i in S)
        if ws > C:
            continue
        room = C - ws
        base = sum(v[i] for i in S)
        frac = Fraction(0)
        for j in range(n):
            if j in S:
                continue
            x = min(Fraction(1), Fraction(room, w[j]))
            frac = max(frac, v[j] * x)
        best = max(best, base + frac)
    return best


def fk_check(inp, res):
    v, w, C = inp["values"], inp["weights"], inp["capacity"]
    taken, exact = _fk_greedy(v, w, C)
    if not isinstance(res, dict) or res.get("taken") != taken:
        return f"taken expected {taken}, got {res.get('taken') if isinstance(res, dict) else res}"
    # round exactly half-up to 2 decimals (Math.round(x*100)/100 semantics for x >= 0)
    k = (exact * 100 + Fraction(1, 2)).__floor__()
    want = k / 100
    if abs(float(res["value"]) - want) > 1e-9:
        return f"value expected {want}, got {res['value']}"
    if exact != _fk_optimum(v, w, C):
        return f"greedy value {exact} is not the brute-force optimum {_fk_optimum(v, w, C)}"
    return True


# ---------- job-sequencing ----------

def _job_greedy(d, p):
    n = len(d)
    D = max(d) if n else 0
    slots = [None] * D
    for i in sorted(range(n), key=lambda i: (-p[i], i)):
        for t in range(d[i], 0, -1):
            if slots[t - 1] is None:
                slots[t - 1] = f"J{i + 1}"
                break
    placed = [int(x[1:]) - 1 for x in slots if x is not None]
    return {"schedule": slots, "profit": sum(p[i] for i in placed)}


def _job_feasible(d, subset):
    ds = sorted(d[i] for i in subset)
    return all(ds[k] >= k + 1 for k in range(len(ds)))


def job_check(inp, res):
    d, p = inp["deadlines"], inp["profits"]
    expect = _job_greedy(d, p)
    if res != expect:
        return f"expected {expect}, got {res}"
    best = max(sum(p[i] for i in S) for S in _subsets(len(d)) if _job_feasible(d, S))
    if expect["profit"] != best:
        return f"profit {expect['profit']} but brute force best feasible profit is {best}"
    return True


# ---------- merge-intervals ----------

def merge_ref(inp):
    s, e = inp["starts"], inp["ends"]
    n = len(s)
    parent = list(range(n))

    def find(x):
        while parent[x] != x:
            parent[x] = parent[parent[x]]
            x = parent[x]
        return x

    # closed intervals share a point exactly when s_i <= e_j and s_j <= e_i
    for i in range(n):
        for j in range(i + 1, n):
            if s[i] <= e[j] and s[j] <= e[i]:
                parent[find(i)] = find(j)
    groups = {}
    for i in range(n):
        groups.setdefault(find(i), []).append(i)
    blocks = [[min(s[i] for i in g), max(e[i] for i in g)] for g in groups.values()]
    return sorted(blocks)


# ---------- min-platforms ----------

def minplat_ref(inp):
    s, e = inp["starts"], inp["ends"]
    if not s:
        return 0
    # meeting occupies the half-open time [s, e); the number of rooms is the peak overlap
    return max(sum(1 for a, b in zip(s, e) if a <= t < b) for t in range(min(s), max(e)))


# ---------- huffman ----------

def _huff_expected(text):
    if text == "":
        return {"bits": 0, "codes": {}}, []
    order, cnt = [], {}
    for ch in text:
        if ch not in cnt:
            cnt[ch] = 0
            order.append(ch)
        cnt[ch] += 1
    if len(order) == 1:
        return {"bits": cnt[order[0]], "codes": {order[0]: "0"}}, []
    queue = [(cnt[ch], i, ("leaf", ch)) for i, ch in enumerate(order)]
    nxt, merged = len(order), []
    while len(queue) > 1:
        queue.sort(key=lambda t: (t[0], t[1]))
        a, b = queue.pop(0), queue.pop(0)
        w = a[0] + b[0]
        merged.append(w)
        queue.append((w, nxt, ("node", a[2], b[2])))
        nxt += 1
    codes = {}

    def walk(t, prefix):
        if t[0] == "leaf":
            codes[t[1]] = prefix
        else:
            walk(t[1], prefix + "0")
            walk(t[2], prefix + "1")

    walk(queue[0][2], "")
    bits = sum(len(codes[ch]) for ch in text)
    return {"bits": bits, "codes": codes}, merged


def _kraft_optimum(weights):
    """Minimum sum(w_i * l_i) over integer lengths 1..k-1 satisfying Kraft's inequality.
    Every prefix code obeys Kraft, and every Kraft-valid length vector is realised by a prefix code,
    so this is the optimal prefix-code cost."""
    k = len(weights)
    best = None
    for lens in product(range(1, k), repeat=k):
        if sum(Fraction(1, 2 ** l) for l in lens) <= 1:
            cost = sum(wi * li for wi, li in zip(weights, lens))
            if best is None or cost < best:
                best = cost
    return best


def huff_check(inp, res):
    text = inp["text"]
    expect, merged = _huff_expected(text)
    if res != expect:
        return f"expected {expect}, got {res}"
    if text == "" or len(set(text)) == 1:
        return True
    if sum(merged) != res["bits"]:
        return f"sum of merged weights {sum(merged)} differs from bits {res['bits']}"
    weights = [text.count(ch) for ch in dict.fromkeys(text)]
    if len(weights) <= 6:
        opt = _kraft_optimum(weights)
        if opt != res["bits"]:
            return f"bits {res['bits']} but Kraft brute force optimum is {opt}"
    codes = list(res["codes"].values())
    for a in codes:
        for b in codes:
            if a != b and b.startswith(a):
                return f"codes {a} and {b} are not prefix-free"
    return True


# ---------- sudoku ----------

_LIMIT = 50000


def _sudoku_replay(board, N, bw, bh):
    """The spec's search, replayed: first empty cell in reading order, digits 1..N, try counter."""
    tries = [0]

    class Limit(Exception):
        pass

    def allowed(b, pos, d):
        r, c = divmod(pos, N)
        for k in range(N):
            if b[r * N + k] == d or b[k * N + c] == d:
                return False
        br, bc = (r // bh) * bh, (c // bw) * bw
        for dr in range(bh):
            for dc in range(bw):
                if b[(br + dr) * N + bc + dc] == d:
                    return False
        return True

    def rec(b):
        if 0 not in b:
            return True
        pos = b.index(0)
        for d in range(1, N + 1):
            tries[0] += 1
            if tries[0] > _LIMIT:
                raise Limit()
            if allowed(b, pos, d):
                b[pos] = d
                if rec(b):
                    return True
                b[pos] = 0
        return False

    try:
        ok = rec(board)
    except Limit:
        return "node limit reached", None
    if ok:
        return "solved", [board[r * N:(r + 1) * N] for r in range(N)]
    return "no solution", None


def _is_full_valid(grid, N, bw, bh):
    want = set(range(1, N + 1))
    if any(set(row) != want for row in grid):
        return False
    if any({grid[r][c] for r in range(N)} != want for c in range(N)):
        return False
    for br in range(0, N, bh):
        for bc in range(0, N, bw):
            if {grid[br + dr][bc + dc] for dr in range(bh) for dc in range(bw)} != want:
                return False
    return True


_GRIDS4 = None


def _all_4x4_grids():
    """All 288 valid 4 x 4 boards, enumerated by brute force over row permutations."""
    global _GRIDS4
    if _GRIDS4 is None:
        out = []
        perms = list(permutations(range(1, 5)))
        for rows in product(perms, repeat=4):
            if _is_full_valid([list(r) for r in rows], 4, 2, 2):
                out.append([list(r) for r in rows])
        _GRIDS4 = out
    return _GRIDS4


def sudoku_check(inp, res):
    text = inp["puzzle"].replace(" ", "")
    n_cells = len(text)
    if n_cells == 16:
        N, bw, bh = 4, 2, 2
    elif n_cells == 81:
        N, bw, bh = 9, 3, 3
    else:
        return "generator should only produce 16 or 81 cells"
    digits = "123456789"[:N]
    board = []
    for ch in text:
        if ch in ".0":
            board.append(0)
        elif ch in digits:
            board.append(int(ch))
        else:
            return f"bad character {ch!r}"
    givens = [i for i, v in enumerate(board) if v]
    # givens conflict check (row, column, box), each given against every other given
    conflict = False
    for p in givens:
        pr, pc = divmod(p, N)
        for q in givens:
            if q == p:
                continue
            qr, qc = divmod(q, N)
            same_box = (pr // bh, pc // bw) == (qr // bh, qc // bw)
            if (pr == qr or pc == qc or same_box) and board[p] == board[q]:
                conflict = True
    if conflict:
        expect = ("no solution", None)
    else:
        expect = _sudoku_replay(list(board), N, bw, bh)
    if res.get("status") != expect[0] or res.get("grid") != expect[1]:
        return f"expected status {expect[0]!r}, got {res.get('status')!r}"
    if expect[0] == "solved":
        g = res["grid"]
        if not _is_full_valid(g, N, bw, bh):
            return "solved grid is not a valid board"
        for p in givens:
            if g[p // N][p % N] != board[p]:
                return f"solved grid changes given at cell {p}"
        if N == 4 and g not in _all_4x4_grids():
            return "solved grid is not among the 288 valid 4x4 boards"
    if expect[0] == "no solution" and N == 4 and not conflict:
        for g in _all_4x4_grids():
            if all(g[p // N][p % N] == board[p] for p in givens):
                return "reported no solution but a valid completion exists"
    return True


# ---------- subsets ----------

def subsets_ref(inp):
    items = inp["items"]
    n = len(items)
    return [[items[i] for i in range(n) if mask >> (n - 1 - i) & 1] for mask in range(1 << n)]


# ---------- permutations ----------

def permutations_ref(inp):
    items = inp["items"]
    return [[items[i] for i in p] for p in permutations(range(len(items)))]


# ---------- combination-sum ----------

def combsum_ref(inp):
    cand = sorted(inp["candidates"])
    target = inp["target"]
    if not cand:
        return [[]] if target == 0 else []
    out = []
    for r in range(0, target // cand[0] + 1):
        for combo in combinations_with_replacement(cand, r):
            if sum(combo) == target:
                out.append(list(combo))
    return sorted(out)


# ---------- tower-of-hanoi ----------

def _hanoi(n, a, c, via, out):
    if n == 0:
        return
    _hanoi(n - 1, a, via, c, out)
    out.append([n, a, c])
    _hanoi(n - 1, via, c, a, out)


def hanoi_check(inp, res):
    n = inp["disks"]
    expect = []
    _hanoi(n, "A", "C", "B", expect)
    if res != expect:
        return "move list differs from the recursive definition"
    # legality: simulate the pegs; each move takes the top disk and never puts a larger disk on a smaller one
    pegs = {"A": list(range(n, 0, -1)), "B": [], "C": []}
    for disk, src, dst in res:
        if not pegs[src] or pegs[src][-1] != disk:
            return f"disk {disk} is not on top of {src}"
        if pegs[dst] and pegs[dst][-1] < disk:
            return f"disk {disk} placed on smaller disk on {dst}"
        pegs[src].pop()
        pegs[dst].append(disk)
    if pegs["C"] != list(range(n, 0, -1)):
        return "final state is not all disks on C"
    if len(res) != 2 ** n - 1:
        return "move count is not 2^n - 1"
    return True


# ---------- closest-pair ----------

def closest_ref(inp):
    xs, ys = inp["xs"], inp["ys"]
    n = len(xs)
    if n < 2:
        return None
    best = min((xs[i] - xs[j]) ** 2 + (ys[i] - ys[j]) ** 2 for i in range(n) for j in range(i + 1, n))
    # round sqrt(best) half-up to 2 decimals using integers: k = floor(100*sqrt(best) + 1/2)
    k = (isqrt(40000 * best) + 1) // 2
    return {"distance": k / 100}


# ---------- karatsuba ----------

def karatsuba_ref(inp):
    return inp["x"] * inp["y"]


# ---------- fast-power ----------

def fastpow_ref(inp):
    return inp["base"] ** inp["exp"]


# ---------- maze-backtracking ----------

_DIRS = [(-1, 0), (0, 1), (1, 0), (0, -1)]  # up, right, down, left


def _parse_maze(text):
    grid = text.split("/")
    cells = [(r, c) for r, row in enumerate(grid) for c in range(len(row))]
    S = [(r, c) for r, c in cells if grid[r][c] == "S"][0]
    G = [(r, c) for r, c in cells if grid[r][c] == "G"][0]
    return grid, S, G


def _maze_open(grid, r, c):
    return 0 <= r < len(grid) and 0 <= c < len(grid[r]) and grid[r][c] != "#"


def _maze_dfs(grid, S, G):
    path = [S]
    on_path = {S}

    def go(cell):
        if cell == G:
            return True
        r, c = cell
        for dr, dc in _DIRS:
            nxt = (r + dr, c + dc)
            if _maze_open(grid, *nxt) and nxt not in on_path:
                path.append(nxt)
                on_path.add(nxt)
                if go(nxt):
                    return True
                on_path.discard(nxt)
                path.pop()
        return False

    return [list(p) for p in path] if go(S) else None


def _maze_reachable(grid, S, G):
    seen, frontier = {S}, [S]
    while frontier:
        nxt_frontier = []
        for r, c in frontier:
            for dr, dc in _DIRS:
                nb = (r + dr, c + dc)
                if nb not in seen and _maze_open(grid, *nb):
                    seen.add(nb)
                    nxt_frontier.append(nb)
        frontier = nxt_frontier
    return G in seen


def maze_check(inp, res):
    grid, S, G = _parse_maze(inp["maze"])
    expect = _maze_dfs(grid, S, G)
    if res != expect:
        return f"expected {expect}, got {res}"
    reachable = _maze_reachable(grid, S, G)
    if (res is None) == reachable:
        return "null/path disagrees with BFS reachability"
    if res is not None:
        cells = [tuple(p) for p in res]
        if cells[0] != S or cells[-1] != G or len(set(cells)) != len(cells):
            return "path does not run from S to G without repeats"
        for (a, b), (c, d) in zip(cells, cells[1:]):
            if abs(a - c) + abs(b - d) != 1 or not _maze_open(grid, c, d):
                return "path steps are not open orthogonal neighbours"
    return True


REF = {}
CHECK = {
    "activity-selection": act_check,
    "fractional-knapsack": fk_check,
    "job-sequencing": job_check,
    "merge-intervals": lambda inp, res: res == merge_ref(inp) or f"expected {merge_ref(inp)}",
    "min-platforms": lambda inp, res: res == minplat_ref(inp) or f"expected {minplat_ref(inp)}",
    "huffman": huff_check,
    "sudoku": sudoku_check,
    "subsets": lambda inp, res: res == subsets_ref(inp) or "subset list differs from the mask order",
    "permutations": lambda inp, res: res == permutations_ref(inp) or "permutation list differs",
    "combination-sum": lambda inp, res: res == combsum_ref(inp) or f"expected {combsum_ref(inp)}",
    "tower-of-hanoi": hanoi_check,
    "closest-pair": lambda inp, res: res == closest_ref(inp) or f"expected {closest_ref(inp)}",
    "karatsuba": lambda inp, res: res == karatsuba_ref(inp) or f"expected {karatsuba_ref(inp)}",
    "fast-power": lambda inp, res: res == fastpow_ref(inp) or f"expected {fastpow_ref(inp)}",
    "maze-backtracking": maze_check,
}

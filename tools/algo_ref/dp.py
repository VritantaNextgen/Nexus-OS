"""Independent references for site/algos/dp.js.

Written by the validator from docs/algo_specs/dp.md and docs/algo_catalogue.json only.
Methods differ from the spec's bottom-up tables: memoised recursion, brute force over
subsets / compositions / bracketings / segmentations, breadth-first or Dijkstra search,
and closed forms. Where the spec fixes a traceback, that traceback is reproduced exactly.
Assertions cross-check the independent methods against each other.
"""
from bisect import bisect_left
from collections import deque
from functools import lru_cache
from heapq import heappop, heappush
from math import comb


def fibonacci_dp(inp):
    @lru_cache(maxsize=None)
    def f(k):
        return k if k < 2 else f(k - 1) + f(k - 2)

    return f(inp["n"])


def coin_change_min(inp):
    coins = list(inp["coins"])
    amount = inp["amount"]

    # Breadth-first search over sums: each coin is an edge, so the first arrival is the minimum.
    dist = {0: 0}
    queue = deque([0])
    while queue:
        s = queue.popleft()
        for c in coins:
            t = s + c
            if t <= amount and t not in dist:
                dist[t] = dist[s] + 1
                queue.append(t)

    @lru_cache(maxsize=None)
    def best(x):
        if x == 0:
            return 0
        cands = [best(x - c) + 1 for c in coins if c <= x and best(x - c) is not None]
        return min(cands) if cands else None

    @lru_cache(maxsize=None)
    def pick(x):
        # first coin in the given order whose sub-amount reaches the minimum
        for c in coins:
            if c <= x and best(x - c) is not None and best(x - c) + 1 == best(x):
                return c
        return None

    count = best(amount)
    if count is None:
        assert amount not in dist
        return None
    assert dist[amount] == count
    seq, x = [], amount
    while x > 0:
        c = pick(x)
        seq.append(c)
        x -= c
    return {"count": count, "coins": seq}


def coin_change_ways(inp):
    coins = list(dict.fromkeys(inp["coins"]))   # a repeated value is the same denomination
    amount = inp["amount"]

    # Each list entry is one coin type, as the spec's outer loop over the list does.
    # Recursion: use entry i some k >= 0 times, then continue with entries after i.
    @lru_cache(maxsize=None)
    def f(i, rem):
        if rem == 0:
            return 1
        if i == len(coins):
            return 0
        total, r = 0, rem
        while r >= 0:
            total += f(i + 1, r)
            r -= coins[i]
        return total

    return f(0, amount)


def knapsack_01(inp):
    W, V, cap = list(inp["weights"]), list(inp["values"]), inp["cap"]
    n = len(W)

    # Brute force over every subset of items.
    best = 0
    for mask in range(1 << n):
        tw = sum(W[i] for i in range(n) if mask >> i & 1)
        tv = sum(V[i] for i in range(n) if mask >> i & 1)
        if tw <= cap and tv > best:
            best = tv

    # Recursion: f(i, w) = best value using items 1..i with capacity w.
    @lru_cache(maxsize=None)
    def f(i, w):
        if i == 0 or w == 0:
            return 0
        skip = f(i - 1, w)
        if W[i - 1] <= w:
            return max(skip, f(i - 1, w - W[i - 1]) + V[i - 1])
        return skip

    assert f(n, cap) == best
    # Traceback rule from the spec: item i is taken exactly when f(i, w) differs from f(i-1, w).
    items, w = [], cap
    for i in range(n, 0, -1):
        if f(i, w) != f(i - 1, w):
            items.append(i)
            w -= W[i - 1]
    items.sort()
    return {"best": best, "items": items}


def knapsack_unbounded(inp):
    W, V, cap = list(inp["weights"]), list(inp["values"]), inp["cap"]
    n = len(W)

    # Brute force: enumerate every count vector whose total weight fits in cap.
    brute = [0]

    def enum(i, room, val):
        if i == n:
            brute[0] = max(brute[0], val)
            return
        k, r = 0, room
        while r >= 0:
            enum(i + 1, r, val + k * V[i])
            k += 1
            r -= W[i]

    enum(0, cap, 0)

    # best(w) = largest value with total weight at most w (0 when nothing fits).
    @lru_cache(maxsize=None)
    def best(w):
        out = 0
        for i in range(n):
            if W[i] <= w:
                out = max(out, best(w - W[i]) + V[i])
        return out

    assert best(cap) == brute[0]

    def choice(w):
        # spec: the first item, in given order, that attains best(w); none when best(w) is 0
        if best(w) == 0:
            return None
        for i in range(n):
            if W[i] <= w and best(w - W[i]) + V[i] == best(w):
                return i
        return None

    items, w = [], cap
    while w > 0:
        i = choice(w)
        if i is None:
            break
        items.append(i + 1)
        w -= W[i]
    return {"best": best(cap), "items": items}


def lis(inp):
    arr = list(inp["arr"])
    n = len(arr)

    # Brute force: the longest subset of positions whose values strictly increase.
    brute = 0
    for mask in range(1 << n):
        seq = [arr[i] for i in range(n) if mask >> i & 1]
        if all(seq[k] < seq[k + 1] for k in range(len(seq) - 1)):
            brute = max(brute, len(seq))

    # Spec procedure: tails and tail positions, lower bound by binary search, parent before update.
    tails, tail_idx, parent = [], [], [None] * n
    for i, x in enumerate(arr):
        pos = bisect_left(tails, x)
        parent[i] = tail_idx[pos - 1] if pos > 0 else None
        if pos == len(tails):
            tails.append(x)
            tail_idx.append(i)
        else:
            tails[pos] = x
            tail_idx[pos] = i

    assert len(tails) == brute
    if not tails:
        return {"length": 0, "sequence": []}
    out, k = [], tail_idx[-1]
    while k is not None:
        out.append(arr[k])
        k = parent[k]
    out.reverse()
    assert all(out[t] < out[t + 1] for t in range(len(out) - 1))
    return {"length": len(tails), "sequence": out}


def edit_distance(inp):
    a, b = inp["a"], inp["b"]
    m, n = len(a), len(b)

    # Dijkstra over the edit graph: (i, j) is "a[:i] turned into b[:j]".
    dist = {(0, 0): 0}
    heap = [(0, 0, 0)]
    while heap:
        d, i, j = heappop(heap)
        if d > dist.get((i, j), 10 ** 9):
            continue
        moves = []
        if i < m:
            moves.append((i + 1, j, 1))
        if j < n:
            moves.append((i, j + 1, 1))
        if i < m and j < n:
            moves.append((i + 1, j + 1, 0 if a[i] == b[j] else 1))
        for ni, nj, w in moves:
            nd = d + w
            if nd < dist.get((ni, nj), 10 ** 9):
                dist[(ni, nj)] = nd
                heappush(heap, (nd, ni, nj))
    shortest = dist[(m, n)]

    # Memoised recursion for the table values the traceback reads.
    @lru_cache(maxsize=None)
    def D(i, j):
        if i == 0:
            return j
        if j == 0:
            return i
        cost = 0 if a[i - 1] == b[j - 1] else 1
        return min(D(i - 1, j) + 1, D(i, j - 1) + 1, D(i - 1, j - 1) + cost)

    assert D(m, n) == shortest
    ops, i, j = [], m, n
    while i > 0 or j > 0:
        if i > 0 and j > 0 and a[i - 1] == b[j - 1] and D(i, j) == D(i - 1, j - 1):
            ops.append("match")
            i, j = i - 1, j - 1
        elif i > 0 and j > 0 and D(i, j) == D(i - 1, j - 1) + 1:
            ops.append("substitute")
            i, j = i - 1, j - 1
        elif i > 0 and D(i, j) == D(i - 1, j) + 1:
            ops.append("delete")
            i -= 1
        else:
            assert j > 0
            ops.append("insert")
            j -= 1
    ops.reverse()
    assert sum(1 for o in ops if o != "match") == shortest
    return {"distance": shortest, "operations": ops}


def matrix_chain(inp):
    p = list(inp["dims"])
    if len(p) < 2:
        return {"cost": 0, "parens": ""}
    n = len(p) - 1

    # Every bracketing of matrices i..j, listed by its total cost (brute force, no table).
    @lru_cache(maxsize=None)
    def costs(i, j):
        if i == j:
            return (0,)
        out = []
        for k in range(i, j):
            for cl in costs(i, k):
                for cr in costs(k + 1, j):
                    out.append(cl + cr + p[i - 1] * p[k] * p[j])
        return tuple(out)

    @lru_cache(maxsize=None)
    def split(i, j):
        # spec: smallest k whose bracketings reach the overall minimum
        best_all = min(costs(i, j))
        for k in range(i, j):
            cands = [cl + cr + p[i - 1] * p[k] * p[j] for cl in costs(i, k) for cr in costs(k + 1, j)]
            if min(cands) == best_all:
                return k
        return None

    def paren(i, j):
        if i == j:
            return f"A{i}"
        k = split(i, j)
        return "(" + paren(i, k) + " " + paren(k + 1, j) + ")"

    return {"cost": min(costs(1, n)), "parens": paren(1, n)}


def rod_cutting(inp):
    prices = list(inp["prices"])
    n = len(prices)

    def compositions(j):
        # every ordered way to write j as a sum of whole piece lengths
        if j == 0:
            yield []
            return
        for first in range(1, j + 1):
            for rest in compositions(j - first):
                yield [first] + rest

    def value(comp):
        return sum(prices[piece - 1] for piece in comp)

    rev = {j: max(value(c) for c in compositions(j)) for j in range(n + 1)}

    def first(j):
        # spec: smallest first piece that reaches the best revenue for length j
        for i in range(1, j + 1):
            if prices[i - 1] + rev[j - i] == rev[j]:
                return i
        raise AssertionError("no first piece")

    cuts, j = [], n
    while j > 0:
        f = first(j)
        cuts.append(f)
        j -= f
    assert sum(cuts) == n
    return {"revenue": rev[n], "cuts": cuts}


def subset_sum(inp):
    nums, target = list(inp["nums"]), inp["target"]
    n = len(nums)

    # Brute force over every subset.
    exists = any(
        sum(nums[i] for i in range(n) if mask >> i & 1) == target for mask in range(1 << n)
    )

    # can(i, s): some subset of the first i numbers sums to s.
    @lru_cache(maxsize=None)
    def can(i, s):
        if s == 0:
            return True
        if i == 0:
            return False
        return can(i - 1, s) or (nums[i - 1] <= s and can(i - 1, s - nums[i - 1]))

    if not can(n, target):
        assert not exists
        return None
    assert exists
    taken, s = [], target
    for i in range(n, 0, -1):
        if can(i - 1, s):
            continue  # spec: skip whenever the rest can still make s
        taken.append(nums[i - 1])
        s -= nums[i - 1]
    assert s == 0
    taken.reverse()
    return taken


def longest_palindromic_subsequence(inp):
    s = inp["s"]
    n = len(s)
    if n == 0:
        return {"length": 0, "text": ""}

    @lru_cache(maxsize=None)
    def f(i, j):
        if i > j:
            return 0
        if i == j:
            return 1
        if s[i] == s[j]:
            return f(i + 1, j - 1) + 2
        return max(f(i + 1, j), f(i, j - 1))

    # Brute force over every subsequence.
    brute = 0
    for mask in range(1 << n):
        sub = "".join(s[k] for k in range(n) if mask >> k & 1)
        if sub == sub[::-1]:
            brute = max(brute, len(sub))
    assert f(0, n - 1) == brute

    left, middle, i, j = [], "", 0, n - 1
    while i <= j:
        if i == j:
            middle = s[i]
            break
        if s[i] == s[j]:
            left.append(s[i])
            i, j = i + 1, j - 1
        elif f(i + 1, j) >= f(i, j - 1):
            i += 1
        else:
            j -= 1
    text = "".join(left) + middle + "".join(reversed(left))
    assert len(text) == brute and text == text[::-1]
    return {"length": brute, "text": text}


def word_break(inp):
    text = inp["text"]
    words = set(w.strip() for w in inp["words"].split(",") if w.strip())
    n = len(text)

    # Brute force: every way to cut the text into pieces (2^(n-1) cut sets).
    exists = n == 0
    if n > 0:
        for mask in range(1 << (n - 1)):
            cuts = [0] + [k for k in range(1, n) if mask >> (k - 1) & 1] + [n]
            if all(text[a:b] in words for a, b in zip(cuts, cuts[1:])):
                exists = True
                break

    @lru_cache(maxsize=None)
    def ok(i):
        if i == 0:
            return True
        return any(ok(j) and text[j:i] in words for j in range(i))

    def prev(i):
        # spec: the smallest start j with ok[j] and text[j:i] a word
        for j in range(i):
            if ok(j) and text[j:i] in words:
                return j
        return None

    if not ok(n):
        assert not exists
        return None
    assert exists
    parts, i = [], n
    while i > 0:
        j = prev(i)
        parts.append(text[j:i])
        i = j
    parts.reverse()
    return parts


def catalan(inp):
    @lru_cache(maxsize=None)
    def cat(m):
        if m == 0:
            return 1
        return sum(cat(i) * cat(m - 1 - i) for i in range(m))

    n = inp["n"]
    assert cat(n) == comb(2 * n, n) // (n + 1)
    return cat(n)


def grid_paths(inp):
    rows = [r.strip() for r in inp["rows"].split("/")]
    H, W = len(rows), len(rows[0])
    assert all(len(r) == W for r in rows) and W > 0

    def open_cell(r, c):
        return rows[r][c] != "#"

    # Recursion from the bottom-right corner back to the top-left.
    @lru_cache(maxsize=None)
    def paths(r, c):
        if r >= H or c >= W or not open_cell(r, c):
            return 0
        if r == H - 1 and c == W - 1:
            return 1
        return paths(r + 1, c) + paths(r, c + 1)

    result = paths(0, 0)

    # Brute force: enumerate every right/down route on small grids.
    if H + W <= 14:
        count = 0

        def walk(r, c):
            nonlocal count
            if r >= H or c >= W or not open_cell(r, c):
                return
            if r == H - 1 and c == W - 1:
                count += 1
                return
            walk(r + 1, c)
            walk(r, c + 1)

        walk(0, 0)
        assert count == result
    return result


def egg_drop(inp):
    K, F = inp["eggs"], inp["floors"]

    # Recursion on the spec's recurrence: one trial from floor x, worst case of the two outcomes.
    @lru_cache(maxsize=None)
    def d(e, f):
        if f == 0:
            return 0
        if e == 1:
            return f
        return min(1 + max(d(e - 1, x - 1), d(e, f - x)) for x in range(1, f + 1))

    # Closed form: the fewest drops m with sum of C(m, i) for i = 1..K at least F.
    m = 0
    while sum(comb(m, i) for i in range(1, K + 1)) < F:
        m += 1
    assert d(K, F) == m
    return m


REF = {
    "fibonacci-dp": fibonacci_dp,
    "coin-change-min": coin_change_min,
    "coin-change-ways": coin_change_ways,
    "knapsack-01": knapsack_01,
    "knapsack-unbounded": knapsack_unbounded,
    "lis": lis,
    "edit-distance": edit_distance,
    "matrix-chain": matrix_chain,
    "rod-cutting": rod_cutting,
    "subset-sum": subset_sum,
    "longest-palindromic-subsequence": longest_palindromic_subsequence,
    "word-break": word_break,
    "catalan": catalan,
    "grid-paths": grid_paths,
    "egg-drop": egg_drop,
}

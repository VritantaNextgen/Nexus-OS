"""Independent references for the Algorithm Lab group `search`.

Written from docs/algo_specs/search.md and the textbook definitions, never from the JavaScript.
Where the spec fixes an exact procedure, the procedure is implemented as written and the answer
is also checked by brute force inside the reference (an AssertionError here means the reference
or the spec is wrong, not the JavaScript by default).
"""
import bisect
import math
from collections import Counter
from itertools import accumulate


def linear_search(inp):
    a, t = inp["arr"], inp["target"]
    return next((i for i, x in enumerate(a) if x == t), None)


def binary_search(inp):
    a, t = inp["arr"], inp["target"]
    lo, hi = 0, len(a) - 1
    res = None
    while lo <= hi:
        mid = (lo + hi) // 2
        if a[mid] == t:
            res = mid
            break
        if a[mid] < t:
            lo = mid + 1
        else:
            hi = mid - 1
    # brute force: found exactly when the value is present, and the index holds it
    assert (res is None) == (t not in a), "binary-search missed or invented a match"
    assert res is None or a[res] == t
    return res


def lower_upper_bound(inp):
    # standard library bisect; cross-checked by counting (for a sorted row,
    # the first index with a[i] >= t is the number of items strictly below t)
    a, t = inp["arr"], inp["target"]
    lo = bisect.bisect_left(a, t)
    up = bisect.bisect_right(a, t)
    assert lo == sum(1 for x in a if x < t)
    assert up == sum(1 for x in a if x <= t)
    return {"lower": lo, "upper": up}


def jump_search(inp):
    a, t = inp["arr"], inp["target"]
    n = len(a)
    if n == 0:
        return None
    step = max(1, math.isqrt(n))
    prev, k = 0, step
    while True:
        end = min(k, n) - 1
        if a[end] < t:
            prev = k
            k = k + step
            if prev >= n:
                return None
        else:
            break
    last = min(k, n) - 1
    res = None
    for i in range(prev, last + 1):
        if a[i] == t:
            res = i
            break
    # brute force: result is the first occurrence of t in the whole row, or None
    first = next((i for i, x in enumerate(a) if x == t), None)
    assert res == first, f"jump-search returned {res}, first occurrence is {first}"
    return res


def interpolation_search(inp):
    a, t = inp["arr"], inp["target"]
    lo, hi = 0, len(a) - 1
    res = None
    while True:
        if lo > hi:
            break
        if not (a[lo] <= t <= a[hi]):
            break
        if a[hi] == a[lo]:
            res = lo
            break
        pos = lo + ((t - a[lo]) * (hi - lo)) // (a[hi] - a[lo])
        if a[pos] == t:
            res = pos
            break
        if a[pos] < t:
            lo = pos + 1
        else:
            hi = pos - 1
    # brute force: the procedure must find some copy of t exactly when one exists
    assert (res is None) == (t not in a), "interpolation-search missed or invented a match"
    assert res is None or a[res] == t
    return res


def exponential_search(inp):
    a, t = inp["arr"], inp["target"]
    n = len(a)
    if n == 0:
        return None
    i = 1
    while i < n and a[i] <= t:
        i = 2 * i
    lo, hi = i // 2, min(i, n - 1)
    res = None
    while lo <= hi:
        mid = (lo + hi) // 2
        if a[mid] == t:
            res = mid
            break
        if a[mid] < t:
            lo = mid + 1
        else:
            hi = mid - 1
    assert (res is None) == (t not in a), "exponential-search missed or invented a match"
    assert res is None or a[res] == t
    return res


def ternary_search(inp):
    # the peak is the unique maximum of a strictly rising-then-falling row,
    # so the textbook answer is simply the position of the maximum
    a = inp["arr"]
    if not a:
        return None
    best = max(a)
    positions = [i for i, x in enumerate(a) if x == best]
    assert len(positions) == 1, "a unimodal row has one peak"
    return positions[0]


def two_pointer_pair_sum(inp):
    a, t = inp["arr"], inp["target"]
    i, j = 0, len(a) - 1
    res = None
    while i < j:
        s = a[i] + a[j]
        if s == t:
            res = [i, j]
            break
        if s < t:
            i += 1
        else:
            j -= 1
    # brute force: a pair exists exactly when some i < j sums to t, and the answer is valid
    pairs = [(x, y) for x in range(len(a)) for y in range(x + 1, len(a)) if a[x] + a[y] == t]
    assert (res is None) == (not pairs), "two-pointer missed or invented a pair"
    if res is not None:
        x, y = res
        assert x < y and a[x] + a[y] == t
    return res


def sliding_window(inp):
    a, k = inp["arr"], inp["k"]
    n = len(a)
    if k > n:
        return None
    # brute force over every window; ties keep the earliest start
    sums = [sum(a[s:s + k]) for s in range(n - k + 1)]
    start = max(range(len(sums)), key=lambda s: sums[s])
    return {"sum": sums[start], "start": start}


def kadane(inp):
    a = inp["arr"]
    n = len(a)
    if n == 0:
        return None
    cur = best = a[0]
    cs = bs = be = 0
    for i in range(1, n):
        if cur < 0:
            cur = a[i]
            cs = i
        else:
            cur = cur + a[i]
        if cur > best:
            best = cur
            bs = cs
            be = i
    # brute force: best is the true maximum over all non-empty runs, and [bs..be] sums to it
    true_max = max(sum(a[s:e + 1]) for s in range(n) for e in range(s, n))
    assert best == true_max, "kadane did not reach the maximum run sum"
    assert bs <= be and sum(a[bs:be + 1]) == best
    return {"sum": best, "start": bs, "end": be}


def prefix_sums(inp):
    a, q = inp["arr"], inp["q"]
    assert len(q) % 2 == 0
    P = [0] + list(accumulate(a))
    out = []
    for l, r in zip(q[0::2], q[1::2]):
        ans = P[r + 1] - P[l]
        assert ans == sum(a[l:r + 1]), "prefix-sum identity failed"
        out.append(ans)
    return out


def majority_vote(inp):
    a = inp["arr"]
    n = len(a)
    if n == 0:
        return None
    value, tally = Counter(a).most_common(1)[0]
    return value if tally * 2 > n else None


def isqrt_binary(inp):
    n = inp["n"]
    m = math.isqrt(n)
    assert m * m <= n < (m + 1) * (m + 1)
    return m


REF = {
    "linear-search": linear_search,
    "binary-search": binary_search,
    "lower-upper-bound": lower_upper_bound,
    "jump-search": jump_search,
    "interpolation-search": interpolation_search,
    "exponential-search": exponential_search,
    "ternary-search": ternary_search,
    "two-pointer-pair-sum": two_pointer_pair_sum,
    "sliding-window": sliding_window,
    "kadane": kadane,
    "prefix-sums": prefix_sums,
    "majority-vote": majority_vote,
    "isqrt-binary": isqrt_binary,
}

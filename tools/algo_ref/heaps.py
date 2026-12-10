"""Independent references for the heaps group (site/algos/heaps.js), written from docs/algo_specs/heaps.md only.

Where the spec fixes an exact array, the array is produced by the spec's sift rules (strict
comparisons, left child wins ties). heapq is used for heap-insert, where its push uses the
same strict rule and so gives the identical array; heapq's pop and heapify use different
sifting, so they are not used for the exact arrays of extract, build or d-ary results.
"""
import heapq
from fractions import Fraction


def _sift_up(h, i, d=2):
    # Spec: while i > 0, swap with the parent only when the parent is strictly greater.
    while i > 0:
        p = (i - 1) // d
        if h[p] > h[i]:
            h[p], h[i] = h[i], h[p]
            i = p
        else:
            return


def _sift_down(h, i, d=2):
    # Spec: pick the smallest child; a later child replaces the pick only if strictly smaller
    # (so the leftmost of equal children wins). Swap only if that child is strictly smaller.
    n = len(h)
    while True:
        first = d * i + 1
        if first >= n:
            return
        pick = first
        for c in range(first + 1, min(d * i + d, n - 1) + 1):
            if h[c] < h[pick]:
                pick = c
        if h[pick] < h[i]:
            h[i], h[pick] = h[pick], h[i]
            i = pick
        else:
            return


def _ints_from_text(text):
    out = []
    for part in text.split("|"):
        nums = part.split()
        if nums:
            out.append([int(x) for x in nums])
    return out


def heap_insert(inp):
    # heapq.heappush sifts up with the same strict "parent > item" rule, so its array is exact.
    h = []
    for k in inp["keys"]:
        heapq.heappush(h, k)
    return h


def _heap_then_remove_top(keys, d=2):
    h = []
    for k in keys:
        h.append(k)
        _sift_up(h, len(h) - 1, d)
    if not h:
        return None, []
    m = h[0]
    last = h.pop()
    if h:
        h[0] = last
        _sift_down(h, 0, d)
    return m, h


def heap_extract(inp):
    m, h = _heap_then_remove_top(inp["keys"])
    if m is not None:
        assert m == min(inp["keys"])  # independent cross-check of the removed value
    return {"min": m, "heap": h}


def build_heap(inp):
    h = list(inp["keys"])
    n = len(h)
    # Floyd: sift down every internal node, from the last one back to the root.
    for i in range(n // 2 - 1, -1, -1):
        _sift_down(h, i)
    return h


def k_way_merge(inp):
    # The output is the sorted multiset of all numbers, so a plain sort is an independent method.
    lists = _ints_from_text(inp["lists"])
    return sorted(x for lst in lists for x in lst)


def top_k(inp):
    # heapq.nlargest is an independent method; it returns largest first with duplicates kept.
    return heapq.nlargest(inp["k"], inp["values"])


def running_median(inp):
    # Independent method: keep a sorted list (bisect) and read the middle of the prefix.
    import bisect

    out = []
    srt = []
    for x in inp["values"]:
        bisect.insort(srt, x)
        c = len(srt)
        if c % 2 == 1:
            med = Fraction(srt[c // 2])
        else:
            med = Fraction(srt[c // 2 - 1] + srt[c // 2], 2)
        out.append(round(float(med) * 100) / 100)
    return out


def heap_decrease_key(inp):
    keys = inp["keys"]
    pos = inp["pos"]
    value = inp["value"]
    vals = {}      # item number -> current value
    slots = []     # slot index -> item number
    for item, k in enumerate(keys, start=1):
        vals[item] = k
        slots.append(item)
        at = len(slots) - 1
        while at > 0:
            p = (at - 1) // 2
            if vals[slots[p]] > vals[slots[at]]:
                slots[p], slots[at] = slots[at], slots[p]
                at = p
            else:
                break
    at = slots.index(pos)
    vals[pos] = value
    while at > 0:
        p = (at - 1) // 2
        if vals[slots[p]] > vals[slots[at]]:
            slots[p], slots[at] = slots[at], slots[p]
            at = p
        else:
            break
    heap = [vals[item] for item in slots]
    slot_of = {str(item): idx for idx, item in enumerate(slots)}
    return {"heap": heap, "slotOf": slot_of}


def dary_heap(inp):
    d = inp["d"]
    m, h = _heap_then_remove_top(inp["keys"], d)
    return {"min": m, "heap": h}


REF = {
    "heap-insert": heap_insert,
    "heap-extract": heap_extract,
    "build-heap": build_heap,
    "k-way-merge": k_way_merge,
    "top-k": top_k,
    "running-median": running_median,
    "heap-decrease-key": heap_decrease_key,
    "dary-heap": dary_heap,
}

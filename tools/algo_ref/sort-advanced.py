"""Independent references for the sort-advanced group, written from docs/algo_specs/sort-advanced.md.

Each reference uses a different method from the textbook procedure where practical:
sorted() for comparison sorts, heapq for heap sort and the k-way merge, a count
expansion for counting sort, and a plain sorted-list lookup for quickselect.
Results are values only, so stability and tie order do not affect the comparison.
"""
import heapq
import re
from collections import Counter


def _sorted_list(inp):
    return sorted(inp["arr"])


def heap_sort(inp):
    # heapq builds a min-heap; popping gives ascending order.
    h = list(inp["arr"])
    heapq.heapify(h)
    return [heapq.heappop(h) for _ in range(len(h))]


def counting(inp):
    # Expand a frequency table over the spec range 0..20.
    counts = Counter(inp["arr"])
    out = []
    for v in range(21):
        out.extend([v] * counts.get(v, 0))
    return out


def quickselect(inp):
    arr, k = inp["arr"], inp["k"]
    if k > len(arr):
        return None
    return sorted(arr)[k - 1]


_TOKEN = re.compile(r"-?[0-9]+")


def external_merge(inp):
    # The spec names one key, "runs". The harness may hand over the bare text, so accept both forms.
    text = inp if isinstance(inp, str) else inp["runs"]
    segments = [s.strip() for s in text.split("|")]
    segments = [s for s in segments if s]
    runs = []
    for seg in segments:
        tokens = [t for t in re.split(r"[\s,]+", seg) if t]
        run = []
        for t in tokens:
            if not _TOKEN.fullmatch(t):
                return None
            run.append(int(t))
        for a, b in zip(run, run[1:]):
            if b < a:
                return None
        runs.append(run)
    if not runs:
        return []
    # Concatenate and sort: an independent route to the same sorted list the k-way merge produces.
    return sorted(v for run in runs for v in run)


REF = {
    "merge-sort": _sorted_list,
    "merge-sort-bottom-up": _sorted_list,
    "quicksort-lomuto": _sorted_list,
    "quicksort-hoare": _sorted_list,
    "quicksort-3way": _sorted_list,
    "heap-sort": heap_sort,
    "counting-sort": counting,
    "radix-sort-lsd": _sorted_list,
    "bucket-sort": _sorted_list,
    "quickselect": quickselect,
    "external-merge": external_merge,
}

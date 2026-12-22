"""Independent references for the sort-basic group (written from docs/algo_specs/sort-basic.md).

Every algorithm in this group has the same result: the input numbers in ascending order,
duplicates kept. The reference uses counting sort over the value range the spec fixes
(-20 to 40 inclusive). That method does not use Python's sorted() and shares no code with
any of the nine sorting procedures.
"""

LO, HI = -20, 40


def _counting_sort(arr):
    counts = [0] * (HI - LO + 1)
    for x in arr:
        if not (LO <= x <= HI):
            raise ValueError(f"value outside the spec range {LO}..{HI}: {x}")
        counts[x - LO] += 1
    out = []
    for offset, c in enumerate(counts):
        out.extend([offset + LO] * c)
    return out


def sorted_result(inp):
    return _counting_sort(inp["arr"])


SORT_IDS = [
    "selection-sort",
    "insertion-sort",
    "shell-sort",
    "cocktail-sort",
    "comb-sort",
    "odd-even-sort",
    "gnome-sort",
    "cycle-sort",
    "binary-insertion-sort",
]

REF = {algo_id: sorted_result for algo_id in SORT_IDS}
CHECK = {}

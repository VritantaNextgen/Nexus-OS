"""Independent references for the os-memory group, written from docs/algo_specs/os-memory.md alone.

Each reference uses a method that differs from the obvious one where that is easy:
FIFO keeps a queue of slots, LRU keeps a recency list, LFU and Clock keep their own
per-slot state, Optimal scans the future references, TLB uses an OrderedDict.
Rounding uses exact fractions with halves going up (floor(x * 100 + 0.5) / 100).
"""
import math
from collections import OrderedDict, deque
from fractions import Fraction

INF = float("inf")


# ---------------------------------------------------------------- page replacement

def _simulate(refs, k, policy):
    """Spec rules: hit, fill the lowest empty slot, else ask the policy for a victim."""
    slots = [None] * k
    frames = []
    faults = hits = 0
    for t, p in enumerate(refs):
        if p in slots:
            hits += 1
            policy.on_hit(t, slots.index(p))
        else:
            faults += 1
            if None in slots:
                e = slots.index(None)
                policy.on_empty_load(t, e)
            else:
                e = policy.victim(t, slots, refs)
                policy.on_replace(t, e)
            slots[e] = p
        frames.append(list(slots))
    return {"faults": faults, "hits": hits, "frames": frames}


class _Fifo:
    def __init__(self, k):
        self.queue = deque()  # slot numbers, oldest load first

    def on_hit(self, t, s):
        pass

    def on_empty_load(self, t, s):
        self.queue.append(s)

    def victim(self, t, slots, refs):
        return self.queue[0]

    def on_replace(self, t, s):
        self.queue.popleft()
        self.queue.append(s)


class _Lru:
    def __init__(self, k):
        self.order = []  # slot numbers, least recently used first

    def on_hit(self, t, s):
        self.order.remove(s)
        self.order.append(s)

    def on_empty_load(self, t, s):
        self.order.append(s)

    def victim(self, t, slots, refs):
        return self.order[0]

    def on_replace(self, t, s):
        self.order.remove(s)
        self.order.append(s)


class _Optimal:
    def __init__(self, k):
        pass

    def on_hit(self, t, s):
        pass

    def on_empty_load(self, t, s):
        pass

    def victim(self, t, slots, refs):
        best_slot, best_next = None, None
        for s in range(len(slots)):
            q = slots[s]
            nxt = INF
            for u in range(t + 1, len(refs)):
                if refs[u] == q:
                    nxt = u
                    break
            # strict '>' keeps the lowest slot index among equal maxima
            if best_slot is None or nxt > best_next:
                best_slot, best_next = s, nxt
        return best_slot

    def on_replace(self, t, s):
        pass


class _Lfu:
    def __init__(self, k):
        self.count = [0] * k
        self.last = [0] * k

    def on_hit(self, t, s):
        self.count[s] += 1
        self.last[s] = t

    def on_empty_load(self, t, s):
        self.count[s] = 1
        self.last[s] = t

    def victim(self, t, slots, refs):
        return min(range(len(slots)), key=lambda s: (self.count[s], self.last[s]))

    def on_replace(self, t, s):
        self.count[s] = 1
        self.last[s] = t


class _Clock:
    def __init__(self, k):
        self.k = k
        self.bit = [0] * k
        self.h = 0

    def on_hit(self, t, s):
        self.bit[s] = 1

    def on_empty_load(self, t, s):
        # the hand does not move on an empty-slot load
        self.bit[s] = 1

    def victim(self, t, slots, refs):
        # sweep: clear set bits until a slot with bit 0 is found; that slot is the victim
        while self.bit[self.h] == 1:
            self.bit[self.h] = 0
            self.h = (self.h + 1) % self.k
        return self.h

    def on_replace(self, t, s):
        self.bit[s] = 1
        self.h = (s + 1) % self.k


def _run(policy_cls, refs, k):
    return _simulate(refs, k, policy_cls(k))


def ref_page_fifo(inp):
    return _run(_Fifo, inp["refs"], inp["frames"])


def ref_page_lru(inp):
    return _run(_Lru, inp["refs"], inp["frames"])


def ref_page_optimal(inp):
    return _run(_Optimal, inp["refs"], inp["frames"])


def ref_page_clock(inp):
    return _run(_Clock, inp["refs"], inp["frames"])


def ref_page_lfu(inp):
    return _run(_Lfu, inp["refs"], inp["frames"])


def ref_belady(inp):
    refs = inp["refs"]
    f3 = _run(_Fifo, refs, 3)["faults"]
    f4 = _run(_Fifo, refs, 4)["faults"]
    return {"faults3": f3, "faults4": f4, "anomaly": f4 > f3}


def ref_working_set(inp):
    refs, d = inp["refs"], inp["window"]
    sets = []
    for t in range(len(refs)):
        lo = max(0, t - d + 1)
        sets.append(sorted(set(refs[lo:t + 1])))
    return {"sets": sets, "sizes": [len(s) for s in sets]}


# ---------------------------------------------------------------- contiguous allocation

def ref_mem_fit(inp):
    strategy = inp["strategy"]
    holes = list(inp["holes"])
    m = len(holes)
    ptr = 0
    placed = []
    for s in inp["requests"]:
        fits = [i for i in range(m) if holes[i] >= s]
        choice = None
        if fits:
            if strategy == "first":
                choice = fits[0]
            elif strategy == "best":
                choice = min(fits, key=lambda i: (holes[i], i))
            elif strategy == "worst":
                choice = min(fits, key=lambda i: (-holes[i], i))
            elif strategy == "next":
                order = list(range(ptr, m)) + list(range(0, ptr))
                choice = next(i for i in order if holes[i] >= s)
            else:
                raise ValueError(strategy)
        if choice is None:
            placed.append(None)
        else:
            holes[choice] -= s
            placed.append(choice)
            if strategy == "next":
                ptr = choice
    return {"placed": placed, "holes": holes}


# ---------------------------------------------------------------- paging and segmentation

def ref_address_translation(inp):
    table, size = inp["table"], inp["size"]
    out = []
    for a in inp["addrs"]:
        page = a // size
        off = a - page * size
        if page >= len(table) or table[page] == -1:
            phys = None
        else:
            phys = table[page] * size + off
        out.append({"page": page, "offset": off, "physical": phys})
    return out


def ref_tlb_lookup(inp):
    entries, tlb, mem = inp["entries"], inp["tlbTime"], inp["memTime"]
    refs = inp["refs"]
    cache = OrderedDict()  # keys ordered least recently used first
    hits = misses = 0
    total = 0
    for p in refs:
        if p in cache:
            hits += 1
            total += tlb + mem
            cache.move_to_end(p)
        else:
            misses += 1
            total += tlb + 2 * mem
            if len(cache) == entries:
                cache.popitem(last=False)
            cache[p] = True
    n = len(refs)
    if n == 0:
        eat = 0
    else:
        eat = float(math.floor(Fraction(total, n) * 100 + Fraction(1, 2)) / 100)
    return {"hits": hits, "misses": misses, "eat": eat}


def ref_multilevel_paging(inp):
    ob, ib, ofb = inp["outer"], inp["inner"], inp["offset"]
    p_per_inner = 2 ** ib
    ds = 2 ** ofb
    total = 2 ** (ob + ib + ofb)
    mp = {}
    for p, f in zip(inp["pageNos"], inp["frameNos"]):
        mp[p] = f  # a repeated page number: the later frame wins
    has_inner = {p // p_per_inner for p in mp}
    out = []
    for a in inp["addrs"]:
        if a >= total:
            out.append({"outer": None, "inner": None, "offset": None,
                        "fault": "range", "physical": None})
            continue
        off = a % ds
        p = a // ds
        o = p // p_per_inner
        i = p % p_per_inner
        if o not in has_inner:
            out.append({"outer": o, "inner": i, "offset": off,
                        "fault": "outer", "physical": None})
        elif p not in mp:
            out.append({"outer": o, "inner": i, "offset": off,
                        "fault": "inner", "physical": None})
        else:
            out.append({"outer": o, "inner": i, "offset": off,
                        "fault": None, "physical": mp[p] * ds + off})
    return out


def ref_segmentation(inp):
    bases, limits = inp["bases"], inp["limits"]
    m = len(bases)
    out = []
    for s, d in zip(inp["segments"], inp["offsets"]):
        if s >= m:
            out.append({"segment": s, "offset": d, "physical": None, "trap": "segment"})
        elif d >= limits[s]:
            out.append({"segment": s, "offset": d, "physical": None, "trap": "offset"})
        else:
            out.append({"segment": s, "offset": d, "physical": bases[s] + d, "trap": None})
    return out


REF = {
    "page-fifo": ref_page_fifo,
    "page-lru": ref_page_lru,
    "page-optimal": ref_page_optimal,
    "page-clock": ref_page_clock,
    "page-lfu": ref_page_lfu,
    "belady-anomaly": ref_belady,
    "working-set": ref_working_set,
    "mem-fit": ref_mem_fit,
    "address-translation": ref_address_translation,
    "tlb-lookup": ref_tlb_lookup,
    "multilevel-paging": ref_multilevel_paging,
    "segmentation": ref_segmentation,
}

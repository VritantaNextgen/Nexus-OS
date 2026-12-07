"""Independent references for the os-sched group (CPU and periodic scheduling).

Written from docs/algo_specs/os-sched.md only. Every policy is a unit-time tick
simulation: the clock advances one unit per loop pass, and each pass applies the
spec's steps for that unit. Structure differs from an event-driven build on purpose.
"""
import math
from collections import deque
from fractions import Fraction
from functools import reduce

MLFQ_QUANTUM = (2, 4, 8)   # level 0, 1, 2 (quantum and allotment; level 2 uses slice == 8)
MLFQ_BOOST = 20


def _round2(x):
    # Math.round(x * 100) / 100: halves round toward +infinity (inputs here are >= 0).
    y = x * 100
    r = math.floor(y)
    if y - r >= 0.5:
        r += 1
    return r / 100


def _cpu_result(arrival, burst, finish):
    n = len(arrival)
    waiting = [finish[i] - arrival[i] - burst[i] for i in range(n)]
    order = [f"P{i + 1}" for i in sorted(range(n), key=lambda i: finish[i])]
    avg = _round2(sum(waiting) / n) if n else 0
    return {"order": order, "waiting": waiting, "avgWaiting": avg}


def _tick_nonpreemptive(arrival, burst, choose):
    n = len(arrival)
    left = list(burst)
    finish = [None] * n
    running = None
    t = 0
    done = 0
    while done < n:
        if running is None:
            ready = [i for i in range(n) if finish[i] is None and arrival[i] <= t]
            if ready:
                running = choose(ready, t)
        if running is None:
            t += 1          # idle unit
            continue
        left[running] -= 1
        t += 1
        if left[running] == 0:
            finish[running] = t
            done += 1
            running = None
    return finish


def _tick_preemptive(arrival, burst, key):
    # key(i, left) gives the rank; the lowest key runs. The running process keeps
    # the CPU unless a ready process has a strictly lower key (spec wording).
    n = len(arrival)
    left = list(burst)
    finish = [None] * n
    running = None
    t = 0
    done = 0
    while done < n:
        ready = [i for i in range(n) if finish[i] is None and arrival[i] <= t]
        if ready:
            best = min(ready, key=lambda i: key(i, left))
            if running is None or key(best, left) < key(running, left):
                running = best
        if running is None:
            t += 1
            continue
        left[running] -= 1
        t += 1
        if left[running] == 0:
            finish[running] = t
            done += 1
            running = None
    return finish


def _tick_round_robin(arrival, burst, quantum):
    n = len(arrival)
    left = list(burst)
    finish = [None] * n
    queue = deque()
    running = None
    used = 0
    t = 0
    done = 0
    while done < n:
        for i in range(n):                      # step 1: arrivals at t, number order
            if arrival[i] == t:
                queue.append(i)
        if running is not None and used == quantum:   # step 2
            if queue:
                queue.append(running)           # new arrivals already sit ahead of it
                running = None
            else:
                used = 0                        # keeps the CPU, turn restarts
        if running is None and queue:           # step 3
            running = queue.popleft()
            used = 0
        if running is None:
            t += 1                              # idle unit
            continue
        left[running] -= 1                      # step 4
        used += 1
        t += 1
        if left[running] == 0:
            finish[running] = t
            done += 1
            running = None
    return finish


def _tick_mlfq(arrival, burst):
    n = len(arrival)
    left = list(burst)
    finish = [None] * n
    level = [0] * n
    spent = [0] * n
    queues = [deque(), deque(), deque()]
    running = None
    slice_used = 0
    t = 0
    done = 0
    while done < n:
        for i in range(n):                      # step 1: arrivals join back of queue 0
            if arrival[i] == t:
                queues[0].append(i)
        if t > 0 and t % MLFQ_BOOST == 0:       # step 2: boost
            queues = [deque(), deque(), deque()]
            running = None
            for i in range(n):
                if finish[i] is None and arrival[i] <= t:
                    level[i] = 0
                    spent[i] = 0
                    queues[0].append(i)
        if running is not None and any(queues[k] for k in range(level[running])):   # step 3
            queues[level[running]].append(running)
            running = None
        if running is None:                     # step 4: highest non-empty queue
            for lv in range(3):
                if queues[lv]:
                    running = queues[lv].popleft()
                    slice_used = 0
                    break
        if running is None:
            t += 1                              # idle unit
            continue
        r = running                             # step 5
        left[r] -= 1
        spent[r] += 1
        slice_used += 1
        t += 1
        if left[r] == 0:
            finish[r] = t
            done += 1
            running = None
        elif level[r] < 2 and spent[r] == MLFQ_QUANTUM[level[r]]:
            level[r] += 1
            spent[r] = 0
            queues[level[r]].append(r)
            running = None
        elif level[r] == 2 and slice_used == MLFQ_QUANTUM[2]:
            queues[2].append(r)
            running = None
    return finish


def _tick_lottery(arrival, burst, tickets, quantum, seed):
    n = len(arrival)
    left = list(burst)
    finish = [None] * n
    state = seed
    running = None
    remaining_slice = 0
    t = 0
    done = 0
    while done < n:
        if running is None:                     # CPU free: decide if anyone is ready
            ready = [i for i in range(n) if finish[i] is None and arrival[i] <= t]
            if ready:
                state = (16807 * state) % 2147483647
                total = sum(tickets[i] for i in ready)
                ticket = state % total
                start = 0
                for i in ready:                 # blocks of tickets in number order
                    if ticket < start + tickets[i]:
                        running = i
                        break
                    start += tickets[i]
                remaining_slice = min(quantum, left[running])
        if running is None:
            t += 1                              # idle unit, no draw
            continue
        left[running] -= 1
        remaining_slice -= 1
        t += 1
        if left[running] == 0:
            finish[running] = t
            done += 1
            running = None
        elif remaining_slice == 0:
            running = None
    return finish


def _periodic(burst, period, prio_key):
    n = len(burst)
    if n == 0:
        return {"hyperperiod": 0, "missed": []}
    L = reduce(lambda a, b: a * b // math.gcd(a, b), period, 1)
    jobs = []
    for i in range(n):
        k = 1
        while (k - 1) * period[i] < L:          # released strictly before L
            jobs.append({"task": i, "k": k, "name": f"P{i + 1}.{k}",
                         "rel": (k - 1) * period[i], "dl": k * period[i],
                         "left": burst[i], "done": False, "missed": False})
            k += 1
    for t in range(L):                          # one unit per pass
        for j in jobs:                          # step 1: unfinished at its deadline
            if not j["done"] and j["dl"] == t:
                j["missed"] = True
        ready = [j for j in jobs if not j["done"] and j["rel"] <= t]
        if not ready:
            continue                            # idle unit
        cur = min(ready, key=prio_key)          # step 3
        cur["left"] -= 1                        # step 5
        if cur["left"] == 0:
            cur["done"] = True                  # finishes at t + 1
    missed = [j for j in jobs if j["missed"] or not j["done"]]   # unfinished at L too
    missed.sort(key=lambda j: (j["dl"], j["task"]))
    return {"hyperperiod": L, "missed": [j["name"] for j in missed]}


def sjf(inp):
    a, b = inp["arrival"], inp["burst"]
    finish = _tick_nonpreemptive(a, b, lambda ready, t: min(ready, key=lambda i: (b[i], a[i], i)))
    return _cpu_result(a, b, finish)


def priority_np(inp):
    a, b, p = inp["arrival"], inp["burst"], inp["priority"]
    finish = _tick_nonpreemptive(a, b, lambda ready, t: min(ready, key=lambda i: (p[i], a[i], i)))
    return _cpu_result(a, b, finish)


def hrrn(inp):
    a, b = inp["arrival"], inp["burst"]

    def choose(ready, t):
        # exact ratio (t - arrival + burst) / burst; highest first, then earlier arrival, lower number
        return min(ready, key=lambda i: (-Fraction(t - a[i] + b[i], b[i]), a[i], i))

    finish = _tick_nonpreemptive(a, b, choose)
    return _cpu_result(a, b, finish)


def srtf(inp):
    a, b = inp["arrival"], inp["burst"]
    finish = _tick_preemptive(a, b, lambda i, left: (left[i], a[i], i))
    return _cpu_result(a, b, finish)


def priority_p(inp):
    a, b, p = inp["arrival"], inp["burst"], inp["priority"]
    finish = _tick_preemptive(a, b, lambda i, left: (p[i], a[i], i))
    return _cpu_result(a, b, finish)


def round_robin(inp):
    a, b = inp["arrival"], inp["burst"]
    finish = _tick_round_robin(a, b, inp["quantum"])
    return _cpu_result(a, b, finish)


def mlfq(inp):
    a, b = inp["arrival"], inp["burst"]
    finish = _tick_mlfq(a, b)
    return _cpu_result(a, b, finish)


def lottery(inp):
    a, b = inp["arrival"], inp["burst"]
    finish = _tick_lottery(a, b, inp["tickets"], inp["quantum"], inp["seed"])
    return _cpu_result(a, b, finish)


def edf(inp):
    return _periodic(inp["burst"], inp["period"], lambda j: (j["dl"], j["task"]))


def rate_monotonic(inp):
    period = inp["period"]
    return _periodic(inp["burst"], period,
                     lambda j: (period[j["task"]], j["task"], j["k"]))


REF = {
    "sjf": sjf,
    "srtf": srtf,
    "priority-np": priority_np,
    "priority-p": priority_p,
    "round-robin": round_robin,
    "mlfq": mlfq,
    "hrrn": hrrn,
    "edf": edf,
    "rate-monotonic": rate_monotonic,
    "lottery": lottery,
}

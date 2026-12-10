"""Independent references for the db-txn group, written from docs/algo_specs/db-txn.md alone.

Every entry is deterministic, so every entry is a REF. Shared helpers parse the
schedule, log and disk text exactly as the spec describes.
"""
import re
from collections import deque

S, X = "S", "X"
TXN_OP = re.compile(r"^([RW])([1-9])\(([A-Z])\)$")
TXN_COMMIT = re.compile(r"^C([1-9])$")


def parse_schedule(text):
    if len(text) > 90:
        raise ValueError("schedule longer than 90 characters")
    toks = text.split()
    if len(toks) > 40:
        raise ValueError("more than 40 operations")
    ops, done = [], set()
    for tok in toks:
        m = TXN_OP.match(tok)
        if m:
            kind, t, x = m.group(1), int(m.group(2)), m.group(3)
        else:
            m = TXN_COMMIT.match(tok)
            if not m:
                raise ValueError(f"bad token {tok!r}")
            kind, t, x = "C", int(m.group(1)), None
        if t in done:
            raise ValueError(f"T{t} has an operation after its commit")
        if kind == "C":
            done.add(t)
        ops.append({"kind": kind, "t": t, "x": x, "text": tok})
    return ops


def _conflict_modes(a, b):
    """Two lock modes conflict when a held or requested access pair clashes.

    Accesses: wr = whole-object read, ww = whole-object write,
    fr = finer-grained read, fw = finer-grained write (intention).
    Clashes: anything against ww, and fw against wr. Reads never clash
    with reads, and fine writes never clash with fine reads or fine writes.
    """
    access = {"IS": {"fr"}, "IX": {"fr", "fw"}, "S": {"wr"},
              "SIX": {"wr", "fw"}, "X": {"wr", "ww"}}

    def clash(p, q):
        if "ww" in (p, q):
            return True
        return {p, q} == {"fw", "wr"}

    return any(clash(p, q) for p in access[a] for q in access[b])


def precedence_graph(inp):
    ops = parse_schedule(inp["schedule"])
    txns = sorted({o["t"] for o in ops})
    arcs = set()
    for i, p in enumerate(ops):
        if p["kind"] == "C":
            continue
        for q in ops[i + 1:]:
            if q["kind"] == "C" or p["t"] == q["t"] or p["x"] != q["x"]:
                continue
            if "W" in (p["kind"], q["kind"]):
                arcs.add((p["t"], q["t"]))
    edges = sorted(arcs)
    remaining, order = set(txns), []
    while remaining:
        avail = [t for t in sorted(remaining)
                 if not any((u, t) in arcs for u in remaining if u != t)]
        if not avail:
            return {"edges": [list(e) for e in edges], "serializable": False, "order": None}
        t = avail[0]
        order.append(t)
        remaining.remove(t)
    return {"edges": [list(e) for e in edges], "serializable": True, "order": order}


def _locking(ops, policy=None):
    """Strict 2PL lock manager; policy is None, 'wait-die' or 'wound-wait'."""
    holders = {}     # item -> {txn: mode}
    queue = {}       # item -> deque of (txn, op, mode), FIFO
    backlog = {}     # txn -> deque of operations not yet started
    blocked, aborted = set(), set()
    executed, waited = [], []

    def conflicting(x, t, mode):
        return [h for h, m in holders.get(x, {}).items()
                if h != t and (mode == X or m == X)]

    def release_all(t):
        for x in list(holders):
            holders[x].pop(t, None)
            if not holders[x]:
                del holders[x]
        for x in list(queue):
            queue[x] = deque(r for r in queue[x] if r[0] != t)
        blocked.discard(t)

    def abort(t):
        aborted.add(t)
        release_all(t)
        backlog.pop(t, None)

    def grant(t, x, mode):
        cur = holders.setdefault(x, {})
        cur[t] = X if (mode == X or cur.get(t) == X) else S

    def run(op):
        t = op["t"]
        if t in aborted:
            return
        if op["kind"] == "C":
            executed.append(op["text"])
            release_all(t)
            return
        x = op["x"]
        mode = S if op["kind"] == "R" else X
        held = holders.get(x, {}).get(t)
        if held == X or (held == S and mode == S):
            executed.append(op["text"])
            return
        conf = conflicting(x, t, mode)
        if conf and policy == "wound-wait":
            for h in sorted(h for h in conf if h > t):
                if h not in aborted:
                    abort(h)
            conf = conflicting(x, t, mode)
        if conf and policy == "wait-die" and any(h < t for h in conf):
            abort(t)
            return
        if not conf:
            grant(t, x, mode)
            executed.append(op["text"])
            return
        queue.setdefault(x, deque()).append((t, op, mode))
        blocked.add(t)
        waited.append(op["text"])

    def settle():
        while True:
            for x in sorted(queue):
                q = queue[x]
                if not q:
                    continue
                t, op, mode = q[0]
                if conflicting(x, t, mode):
                    continue
                q.popleft()
                grant(t, x, mode)
                executed.append(op["text"])
                blocked.discard(t)
                bl = backlog.get(t)
                while bl and t not in blocked and t not in aborted:
                    run(bl.popleft())
                break
            else:
                return

    for op in ops:
        t = op["t"]
        if t in aborted:
            continue
        if t in blocked:
            backlog.setdefault(t, deque()).append(op)
            continue
        run(op)
        settle()

    return {"executed": executed, "waited": waited,
            "aborted": sorted(aborted), "stuck": sorted(blocked)}


def two_phase_locking(inp):
    return _locking(parse_schedule(inp["schedule"]), None)


def wait_die_wound_wait(inp):
    if inp["policy"] not in ("wait-die", "wound-wait"):
        raise ValueError("policy")
    return _locking(parse_schedule(inp["schedule"]), inp["policy"])


def timestamp_ordering(inp):
    ops = parse_schedule(inp["schedule"])
    thomas = inp["thomas"] == "yes"
    rts, wts, aborted, verdicts = {}, {}, set(), []
    for op in ops:
        t, x, label = op["t"], op["x"], op["text"]
        if t in aborted:
            v = "skipped"
        elif op["kind"] == "C":
            v = "commit"
        elif op["kind"] == "R":
            if t < wts.get(x, 0):
                aborted.add(t)
                v = "abort"
            else:
                rts[x] = max(rts.get(x, 0), t)
                v = "ok"
        else:
            if t < rts.get(x, 0):
                aborted.add(t)
                v = "abort"
            elif t < wts.get(x, 0):
                if thomas:
                    v = "ignored"
                else:
                    aborted.add(t)
                    v = "abort"
            else:
                wts[x] = t
                v = "ok"
        verdicts.append(f"{label}: {v}")
    return {"verdicts": verdicts, "aborted": sorted(aborted)}


def lock_compatibility(inp):
    req = inp["request"]
    if req not in ("IS", "IX", "S", "SIX", "X"):
        raise ValueError("bad request mode")
    held = [h for h in re.split(r"[ ,]+", inp["holds"].strip()) if h]
    for h in held:
        if h not in ("IS", "IX", "S", "SIX", "X"):
            raise ValueError(f"bad held mode {h!r}")
    conflicts = [h for h in held if _conflict_modes(req, h)]
    return {"granted": not conflicts, "conflicts": conflicts}


def isolation_anomalies(inp):
    ops = parse_schedule(inp["schedule"])
    level = inp["level"]
    if level not in ("ru", "rc", "rr", "ser"):
        raise ValueError("bad level")
    shown = set()
    for i, r in enumerate(ops):
        if r["kind"] != "R":
            continue
        latest = None
        for j in range(i - 1, -1, -1):
            p = ops[j]
            if p["kind"] == "W" and p["x"] == r["x"]:
                latest = p
                break
        if latest is None or latest["t"] == r["t"]:
            continue
        committed = any(ops[k]["kind"] == "C" and ops[k]["t"] == latest["t"] for k in range(i))
        if not committed:
            shown.add("dirty read")
    for p_i, p in enumerate(ops):
        if p["kind"] != "R":
            continue
        for q_i in range(p_i + 1, len(ops)):
            q = ops[q_i]
            if q["kind"] != "R" or q["t"] != p["t"] or q["x"] != p["x"]:
                continue
            i, x = p["t"], p["x"]
            own_write = any(o["kind"] == "W" and o["x"] == x and o["t"] == i
                            for o in ops[p_i + 1:q_i])
            if own_write:
                continue
            for w_i in range(p_i + 1, q_i):
                w = ops[w_i]
                if w["kind"] == "W" and w["x"] == x and w["t"] != i:
                    j = w["t"]
                    if any(ops[c]["kind"] == "C" and ops[c]["t"] == j
                           for c in range(w_i + 1, q_i)):
                        shown.add("non-repeatable read")
    allowed = {"ru": {"dirty read", "non-repeatable read", "phantom read"},
               "rc": {"non-repeatable read", "phantom read"},
               "rr": {"phantom read"},
               "ser": set()}[level]
    names = ["dirty read", "non-repeatable read", "phantom read"]
    return {
        "shown": [n for n in names if n in shown],
        "allowed": [n for n in names if n in allowed],
        "possible": [n for n in names if n in shown and n in allowed],
        "prevented": [n for n in names if n in shown and n not in allowed],
    }


def mvcc_visibility(inp):
    snap = inp["snapshot"]
    versions = []
    for tok in inp["versions"].split():
        m = re.fullmatch(r"T([1-9]):(\d+)", tok)
        if not m:
            raise ValueError(f"bad version {tok!r}")
        versions.append((int(m.group(2)), int(m.group(1))))
    versions.sort()
    candidates = [v for v in versions if v[0] <= snap]
    newest = candidates[-1] if candidates else None
    verdicts = []
    for v in versions:
        if v[0] > snap:
            verdicts.append("too new")
        elif v == newest:
            verdicts.append("visible")
        else:
            verdicts.append("older")
    return {"visible": newest[1] if newest else None, "verdicts": verdicts}


def _parse_log(text, aries=False):
    recs = []
    parts = [p.strip() for p in text.split(",")] if text.strip() else []
    for n, part in enumerate(parts, 1):
        f = part.split()
        lsn = int(f[0])
        if lsn != n:
            raise ValueError("LSNs must be 1, 2, 3, ... in order")
        t = int(f[1][1:])
        kind = f[2]
        rec = {"lsn": lsn, "t": t, "kind": kind}
        if kind == "UPDATE":
            rec.update(x=f[3], old=int(f[4]), new=int(f[5]))
        elif kind == "COMMIT" or (kind == "END" and aries):
            pass
        else:
            raise ValueError(f"bad record {part!r}")
        recs.append(rec)
    # strict locking rule, no update after own COMMIT, END after COMMIT
    committed, updaters = set(), {}
    for r in recs:
        if r["kind"] == "UPDATE":
            if r["t"] in committed:
                raise ValueError("update after COMMIT")
            for u in updaters.get(r["x"], set()):
                if u != r["t"] and u not in committed:
                    raise ValueError("strict locking rule broken")
            updaters.setdefault(r["x"], set()).add(r["t"])
        elif r["kind"] == "COMMIT":
            committed.add(r["t"])
        elif r["kind"] == "END" and r["t"] not in committed:
            raise ValueError("END before COMMIT")
    return recs


def _parse_disk(text):
    disk = {}
    for tok in text.split():
        m = re.fullmatch(r"([A-Z])=(\d+)(?:@(\d+))?", tok)
        if not m:
            raise ValueError(f"bad disk entry {tok!r}")
        disk[m.group(1)] = (int(m.group(2)), int(m.group(3) or 0))
    return disk


def undo_redo_recovery(inp):
    recs = _parse_log(inp["log"])
    disk = _parse_disk(inp["disk"])
    committed = {r["t"] for r in recs if r["kind"] == "COMMIT"}
    updated = {r["t"] for r in recs if r["kind"] == "UPDATE"}
    winners = sorted(committed)
    losers = sorted(updated - committed)
    items = set(disk) | {r["x"] for r in recs if r["kind"] == "UPDATE"}
    state = {x: disk.get(x, (0, 0))[0] for x in items}
    writes = []
    for r in recs:
        if r["kind"] == "UPDATE" and r["t"] in committed:
            state[r["x"]] = r["new"]
            writes.append(["redo", r["lsn"], r["x"], r["new"]])
    for r in reversed(recs):
        if r["kind"] == "UPDATE" and r["t"] not in committed:
            state[r["x"]] = r["old"]
            writes.append(["undo", r["lsn"], r["x"], r["old"]])
    return {"state": {x: state[x] for x in sorted(state)}, "winners": winners,
            "losers": losers, "writes": writes}


def aries(inp):
    recs = _parse_log(inp["log"], aries=True)
    disk = _parse_disk(inp["disk"])
    by_lsn = {r["lsn"]: r for r in recs}
    prev, last_of = {}, {}
    for r in recs:
        prev[r["lsn"]] = last_of.get(r["t"], 0)
        last_of[r["t"]] = r["lsn"]

    # analysis
    att, dpt, commit_lsn = {}, {}, {}
    for r in recs:
        if r["kind"] == "UPDATE":
            att[r["t"]] = {"last": r["lsn"], "status": "undo"}
            dpt.setdefault(r["x"], r["lsn"])
        elif r["kind"] == "COMMIT":
            att[r["t"]] = {"last": r["lsn"], "status": "commit"}
            commit_lsn[r["t"]] = r["lsn"]
        elif r["kind"] == "END":
            att.pop(r["t"], None)
    nxt = (recs[-1]["lsn"] if recs else 0) + 1
    ends = []
    winners_open = sorted((t for t in att if att[t]["status"] == "commit"),
                          key=lambda t: commit_lsn[t])
    for t in winners_open:
        ends.append(nxt)
        nxt += 1
        del att[t]
    losers = sorted(att)

    # redo: repeat history from the smallest recLSN
    page = {x: list(disk.get(x, (0, 0))) for x in
            set(disk) | {r["x"] for r in recs if r["kind"] == "UPDATE"}}
    redo_start = min(dpt.values()) if dpt else None
    redo, skipped = [], []
    if redo_start is not None:
        for r in recs:
            if r["kind"] != "UPDATE" or r["lsn"] < redo_start:
                continue
            x = r["x"]
            if x in dpt and r["lsn"] >= dpt[x] and page[x][1] < r["lsn"]:
                page[x] = [r["new"], r["lsn"]]
                redo.append(r["lsn"])
            else:
                skipped.append(r["lsn"])

    # undo: losers, largest LSN first, with CLRs and ENDs
    todo = {att[t]["last"] for t in losers}
    undo, clrs = [], []
    while todo:
        lsn = max(todo)
        todo.remove(lsn)
        r = by_lsn[lsn]
        clr = nxt
        nxt += 1
        page[r["x"]] = [r["old"], clr]
        clrs.append(clr)
        undo.append(lsn)
        if prev[lsn] != 0:
            todo.add(prev[lsn])
        else:
            ends.append(nxt)
            nxt += 1

    return {
        "state": {x: page[x][0] for x in sorted(page)},
        "winners": sorted(commit_lsn),
        "losers": losers,
        "dpt": {x: dpt[x] for x in sorted(dpt)},
        "redoStart": redo_start,
        "redo": redo,
        "skipped": skipped,
        "undo": undo,
        "clrs": clrs,
        "ends": ends,
    }


def two_phase_commit(inp):
    votes = inp["votes"].split()
    n = len(votes)
    if not 1 <= n <= 6 or any(v not in ("Y", "N") for v in votes):
        raise ValueError("votes")
    yes = [v == "Y" for v in votes]
    if inp["crash"] == "none":
        decision = "commit" if all(yes) else "abort"
        outcomes = [decision if y else "abort" for y in yes]
        messages = n + n + 2 * sum(yes)
    else:
        decision = None
        outcomes = ["blocked" if y else "abort" for y in yes]
        messages = 2 * n
    return {"decision": decision, "outcomes": outcomes, "messages": messages}


REF = {
    "precedence-graph": precedence_graph,
    "two-phase-locking": two_phase_locking,
    "timestamp-ordering": timestamp_ordering,
    "wait-die-wound-wait": wait_die_wound_wait,
    "mvcc-visibility": mvcc_visibility,
    "undo-redo-recovery": undo_redo_recovery,
    "aries": aries,
    "isolation-anomalies": isolation_anomalies,
    "lock-compatibility": lock_compatibility,
    "two-phase-commit": two_phase_commit,
}

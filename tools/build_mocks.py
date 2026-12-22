#!/usr/bin/env python3
"""Assemble the 7 full-length mock exams from the question bank, then check them.

Each exam has 112 questions and 120 minutes, and no question appears in two exams. Questions in a mock
exam are held out of skill practice in the app, so every exam is unseen the first time it is sat.

Per exam, questions per domain follow a senior-engineer weighting: DSA and programming carry the most
and automation the least. Within each domain the Bloom mix follows the bank's 20/30/30/20 split, and
subtopics are dealt round-robin so every exam spreads across the domain's skills. The choice is
deterministic: questions are ordered by a hash of their id, so edits to a question's text never
reshuffle the exams.

Usage:
  python3 tools/build_mocks.py          # write data/mocks.json and check it
  python3 tools/build_mocks.py --check  # only check the existing data/mocks.json against the bank
"""
import argparse
import glob
import hashlib
import json
import os
import sys
from collections import Counter, defaultdict

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
EXAMS, MINUTES = 7, 120
WEIGHT = {"prog": 16, "dsa": 18, "db": 14, "os": 14, "net": 12, "sec": 14, "swe": 14, "auto": 10}
BLOOM = [("recall", 0.20), ("application", 0.30), ("debugging", 0.30), ("architecture", 0.20)]
OUT = os.path.join(ROOT, "data", "mocks.json")


def quotas(n):
    raw = [(b, n * s) for b, s in BLOOM]
    q = {b: int(v) for b, v in raw}
    left = n - sum(q.values())
    for b, v in sorted(raw, key=lambda x: (-(x[1] - int(x[1])), [k for k, _ in BLOOM].index(x[0])))[:left]:
        q[b] += 1
    return q


def key(qid):
    return hashlib.sha1(("nexus-mock|" + qid).encode()).hexdigest()


def load():
    bank = [q for f in sorted(glob.glob(os.path.join(ROOT, "data", "qbank", "*.json")))
            for q in json.load(open(f, encoding="utf-8"))]
    curr = json.load(open(os.path.join(ROOT, "data", "curriculum_graph.json"), encoding="utf-8"))
    doms = [d["id"] for d in curr["domains"]]
    return bank, doms


def build(bank, doms):
    exams = [[] for _ in range(EXAMS)]
    for d in doms:
        qs = [q for q in bank if q["domain"] == d]
        used = [Counter() for _ in range(EXAMS)]  # per exam: how often each skill of this domain is used
        for r, (b, need) in enumerate(quotas(WEIGHT[d]).items()):
            pool = sorted((q for q in qs if q["bloom_level"] == b), key=lambda q: key(q["id"]))
            if len(pool) < need * EXAMS:
                sys.exit(f"{d}/{b}: need {need * EXAMS} questions for {EXAMS} exams, the bank has {len(pool)}")
            # deal one question per exam per round; each exam takes the earliest question whose skill
            # it has used least, and the exam that picks first rotates so no exam is always favoured
            for k in range(need):
                for e0 in range(EXAMS):
                    e = (e0 + k + r) % EXAMS
                    best = min(range(len(pool)), key=lambda i: (used[e][pool[i]["subtopic"]], i))
                    q = pool.pop(best)
                    used[e][q["subtopic"]] += 1
                    exams[e].append(q)
    rank = {b: i for i, (b, _) in enumerate(BLOOM)}
    di = {d: i for i, d in enumerate(doms)}
    out = []
    for e, items in enumerate(exams):
        items.sort(key=lambda q: (di[q["domain"]], rank[q["bloom_level"]], key(q["id"])))
        out.append({"id": f"mock-{e + 1}", "minutes": MINUTES, "qids": [q["id"] for q in items]})
    return {"version": 1, "minutes": MINUTES, "weights": WEIGHT, "exams": out}


def check(m, bank, doms):
    errors = []
    by_id = {q["id"]: q for q in bank}
    seen = Counter()
    total = sum(WEIGHT.values())
    if len(m.get("exams", [])) != EXAMS:
        errors.append(f"{len(m.get('exams', []))} exams, expected {EXAMS}")
    for ex in m.get("exams", []):
        ids = ex["qids"]
        seen.update(ids)
        missing = [i for i in ids if i not in by_id]
        if missing:
            errors.append(f"{ex['id']}: {len(missing)} ids not in the bank, e.g. {missing[:3]}")
            continue
        if not 100 <= len(ids) <= 120 or len(ids) != total:
            errors.append(f"{ex['id']}: {len(ids)} questions, expected {total}")
        qs = [by_id[i] for i in ids]
        dc = Counter(q["domain"] for q in qs)
        for d in doms:
            if dc[d] != WEIGHT[d]:
                errors.append(f"{ex['id']}: {dc[d]} {d} questions, expected {WEIGHT[d]}")
            dq = [q for q in qs if q["domain"] == d]
            bl = Counter(q["bloom_level"] for q in dq)
            for b, n in quotas(WEIGHT[d]).items():
                if bl[b] != n:
                    errors.append(f"{ex['id']}: {d} has {bl[b]} {b}, expected {n}")
            subs = len({q["subtopic"] for q in dq})
            if subs < min(6, WEIGHT[d]):
                errors.append(f"{ex['id']}: {d} covers only {subs} skills")
        # sections must be contiguous so section navigation works
        order = [q["domain"] for q in qs]
        blocks = [d for i, d in enumerate(order) if i == 0 or order[i - 1] != d]
        if len(blocks) != len(set(blocks)):
            errors.append(f"{ex['id']}: domain sections are not contiguous")
        code = sum(1 for q in qs if q.get("code_snippet"))
        if code < 15:
            errors.append(f"{ex['id']}: only {code} code questions")
    dup = [i for i, c in seen.items() if c > 1]
    if dup:
        errors.append(f"{len(dup)} questions appear in more than one exam, e.g. {dup[:3]}")
    return errors


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--check", action="store_true")
    a = ap.parse_args()
    bank, doms = load()
    if a.check:
        m = json.load(open(OUT, encoding="utf-8"))
    else:
        m = build(bank, doms)
        with open(OUT, "w", encoding="utf-8") as fh:
            json.dump(m, fh, indent=1)
            fh.write("\n")
    errors = check(m, bank, doms)
    by_id = {q["id"]: q for q in bank}
    held = sum(len(e["qids"]) for e in m["exams"])
    print(f"{len(m['exams'])} exams x {sum(WEIGHT.values())} questions, {m['minutes']} minutes; "
          f"{held} held out of practice, {len(bank) - held} left for practice")
    for e in m["exams"]:
        qs = [by_id[i] for i in e["qids"] if i in by_id]
        print(f"  {e['id']}: code={sum(1 for q in qs if q.get('code_snippet'))} "
              f"types={dict(Counter(q['type'] for q in qs))}")
    if errors:
        print(f"FAIL ({len(errors)} problems)")
        for x in errors[:60]:
            print(" -", x)
        sys.exit(1)
    print("PASS")


if __name__ == "__main__":
    main()

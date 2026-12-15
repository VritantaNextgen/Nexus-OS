#!/usr/bin/env python3
"""Check data/tests.json (written by tools/make_tests.py) against docs/TESTS_BRIEF.md section 5.

  python3 tools/verify_tests.py              # every rule; gaps in the source data fail
  python3 tools/verify_tests.py --partial    # content still being written: gaps are listed, not failed
  python3 tools/verify_tests.py --root DIR   # check DIR/data (fixtures)

Rules: the file is what make_tests builds from today's data (rerun it after any content change); no item sits in
two papers; nothing from a boss mock (data/mocks.json) is used; qbank2 questions appear only in sectional and
placement papers; skill tests come from the skill's practice pool; section sizes and timers as the brief says;
every skill of an island is covered by its three sectional papers, which hold 90 of its 100 qbank2 questions,
and the other 10 sit in placement CS sections; aptitude items keep their section and their passage groups whole;
coding problems have the stated difficulty, a signature, a compare rule and at least 10 hidden tests.
"""
import argparse
import json
import os
import sys
from collections import Counter, defaultdict

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import make_tests as M  # noqa: E402

ap = argparse.ArgumentParser()
ap.add_argument("--partial", action="store_true")
ap.add_argument("--root", default=M.ROOT)
a = ap.parse_args()
root = os.path.abspath(a.root)
errors, notes = [], []
err = errors.append

path = os.path.join(root, "data", "tests.json")
if not os.path.exists(path):
    print("FAIL data/tests.json is missing: run python3 tools/make_tests.py")
    sys.exit(1)
T = json.load(open(path, encoding="utf-8"))
src = M.load_sources(root)
fresh = M.build(src)
for k in ("placement", "sectional", "skill", "coding"):
    if T.get(k) != fresh.get(k):
        err(f"data/tests.json is out of date ({k} differs from what make_tests builds now): run python3 tools/make_tests.py")
        break

bank = {q["id"]: q for q in src["bank"]}
q2 = {q["id"]: q for q in src["q2"]}
apt = {x["id"]: x for x in src["apt"]}
code = {p["id"]: p for p in src["coding"]}
held = src["held"]
doms, skills = src["doms"], src["skills"]
practice = {i for i in bank if i not in held}
where = defaultdict(list)


def note_paper(pid, items):
    for i in items:
        where[i].append(pid)


# ---- skill tests ----
pool = Counter(q["subtopic"] for q in src["bank"] if q["id"] not in held)
sk = {t.get("skill"): t for t in T.get("skill", [])}
if set(sk) != {s for d in doms for s in skills[d]}:
    err(f"skill tests: {len(sk)} skills covered, expected {sum(len(v) for v in skills.values())}")
for s, t in sk.items():
    note_paper(t["id"], t["items"])
    want = min(M.SKILL_SIZE, pool[s])
    if len(t["items"]) != want:
        err(f"{t['id']}: {len(t['items'])} questions, expected {want}")
    if pool[s] < M.SKILL_SIZE:
        notes.append(f"{t['id']}: the practice pool of {s} holds {pool[s]}, so its test has {pool[s]} questions")
    bad = [i for i in t["items"] if i not in practice or bank[i]["subtopic"] != s]
    if bad:
        err(f"{t['id']}: {len(bad)} items not from the practice pool of {s}, e.g. {bad[:3]}")
    if t.get("minutes") != M.SKILL_MINUTES:
        err(f"{t['id']}: {t.get('minutes')} minutes, expected {M.SKILL_MINUTES}")

# ---- sectional mocks ----
sec_by = defaultdict(list)
for t in T.get("sectional", []):
    note_paper(t["id"], t["items"])
    sec_by[t.get("domain")].append(t)
    if t.get("minutes") != M.SECTIONAL_MINUTES:
        err(f"{t['id']}: {t.get('minutes')} minutes, expected {M.SECTIONAL_MINUTES}")
    if len(t["items"]) != M.SECTIONAL_SIZE:
        (notes if a.partial else errors).append(f"{t['id']}: {len(t['items'])} questions, expected {M.SECTIONAL_SIZE}")
    bad = [i for i in t["items"] if i not in q2 or q2[i].get("domain") != t.get("domain")]
    if bad:
        err(f"{t['id']}: {len(bad)} items not in data/qbank2/{t.get('domain')}.json, e.g. {bad[:3]}")
for d in doms:
    ps = sec_by.get(d, [])
    if len(ps) != M.SECTIONAL_PER_ISLAND:
        (notes if a.partial else errors).append(f"sectional {d}: {len(ps)} papers, expected {M.SECTIONAL_PER_ISLAND}")
    got = {q2[i].get("subtopic") for p in ps for i in p["items"] if i in q2}
    miss = [s for s in skills[d] if s not in got]
    if ps and miss:
        err(f"sectional {d}: the three papers miss skills {miss}")
    n = sum(len(p["items"]) for p in ps)
    have = sum(1 for q in src["q2"] if q.get("domain") == d)
    if have >= M.Q2_PER_ISLAND and n != M.SECTIONAL_PER_ISLAND * M.SECTIONAL_SIZE:
        err(f"sectional {d}: {n} questions across the papers, expected {M.SECTIONAL_PER_ISLAND * M.SECTIONAL_SIZE}")

# ---- placement ----
P = T.get("placement", [])
if len(P) != M.PLACEMENT_PAPERS:
    err(f"{len(P)} placement papers, expected {M.PLACEMENT_PAPERS}")
want_secs = [(k, n, mins) for k, _, n, mins in M.PLACEMENT_SECTIONS]
cs_q2 = Counter()
for p in P:
    keys = [(s["key"], s["minutes"]) for s in p["sections"]]
    if keys != [(k, mins) for k, _, mins in want_secs]:
        err(f"{p['id']}: sections {keys}, expected {[(k, m) for k, _, m in want_secs]}")
    if p.get("minutes") != M.PLACEMENT_MINUTES or sum(s["minutes"] for s in p["sections"]) != M.PLACEMENT_MINUTES:
        err(f"{p['id']}: timers do not add up to {M.PLACEMENT_MINUTES} minutes")
    for s, (k, n, _) in zip(p["sections"], want_secs):
        note_paper(p["id"], s["items"])
        if len(s["items"]) != n:
            (notes if a.partial else errors).append(f"{p['id']} {k}: {len(s['items'])} items, expected {n}")
        if k in ("quant", "logical", "verbal"):
            bad = [i for i in s["items"] if i not in apt or apt[i]["section"] != k]
            if bad:
                err(f"{p['id']} {k}: {len(bad)} items not {k} aptitude items, e.g. {bad[:3]}")
        if k == "cs":
            bad = [i for i in s["items"] if i not in q2 and i not in practice]
            if bad:
                err(f"{p['id']} cs: {len(bad)} items neither qbank2 nor practice pool, e.g. {bad[:3]}")
            for i in s["items"]:
                if i in q2:
                    cs_q2[q2[i].get("domain")] += 1
            if len({(q2.get(i) or bank.get(i) or {}).get("domain") for i in s["items"]}) < min(8, len(s["items"])):
                notes.append(f"{p['id']} cs: covers fewer than 8 islands")
        if k == "coding":
            for j, i in enumerate(s["items"]):
                pr = code.get(i)
                if not pr:
                    err(f"{p['id']} coding: unknown problem {i}")
                    continue
                ok = ("easy", "medium") if j == 0 else ("medium", "hard")
                if pr.get("difficulty") not in ok:
                    err(f"{p['id']} coding: problem {j + 1} ({i}) is {pr.get('difficulty')}, expected {' or '.join(ok)}")
# every placement aptitude passage group is whole and in one paper
for pid in {x.get("passage_id") for x in src["apt"] if x.get("passage_id")}:
    members = {x["id"] for x in src["apt"] if x.get("passage_id") == pid}
    places = {w for i in members for w in where.get(i, [])}
    used_n = sum(1 for i in members if where.get(i))
    if used_n and (used_n != len(members) or len(places) != 1):
        err(f"passage {pid}: its {len(members)} items are split ({used_n} used, papers {sorted(places)})")
for d in doms:
    have = sum(1 for q in src["q2"] if q.get("domain") == d)
    if have >= M.Q2_PER_ISLAND and cs_q2[d] != M.Q2_RESERVE:
        err(f"placement CS: {cs_q2[d]} {d} qbank2 questions, expected the {M.Q2_RESERVE} that sectional papers leave")

# ---- coding rounds ----
R = T.get("coding", [])
if len(R) < M.CODING_ROUNDS:
    (notes if a.partial else errors).append(f"{len(R)} coding rounds, expected {M.CODING_ROUNDS}")
for r in R:
    note_paper(r["id"], r["items"])
    if r.get("minutes") != M.CODING_MINUTES:
        err(f"{r['id']}: {r.get('minutes')} minutes, expected {M.CODING_MINUTES}")
    diffs = [code.get(i, {}).get("difficulty") for i in r["items"]]
    if diffs != ["easy", "medium", "hard"]:
        err(f"{r['id']}: difficulties {diffs}, expected easy, medium, hard")
for p in P:
    for s in p["sections"]:
        if s["key"] == "coding":
            for i in s["items"]:
                R.append({"id": p["id"], "items": [i]})
for r in R:
    for i in r["items"]:
        pr = code.get(i)
        if not pr:
            err(f"{r['id']}: unknown coding problem {i}")
            continue
        if not M.judgeable(pr):
            err(f"{r['id']}: {i} cannot be judged (signature, compare or tests missing)")
        elif len(pr["tests"]) < 10:
            err(f"{r['id']}: {i} has {len(pr['tests'])} hidden tests, expected at least 10")

# ---- global ----
dup = {i: w for i, w in where.items() if len(w) > 1}
if dup:
    err(f"{len(dup)} items appear in more than one paper, e.g. {list(dup.items())[:3]}")
mock = [i for i in where if i in held]
if mock:
    err(f"{len(mock)} boss-mock questions used in test papers, e.g. {mock[:3]}")
q2_bad = [i for t in T.get("skill", []) for i in t["items"] if i in q2]
if q2_bad:
    err(f"qbank2 questions in skill tests: {q2_bad[:3]}")
gaps = [g for g in T.get("gaps", []) if not g.startswith("note:")]
if gaps:
    (notes if a.partial else errors).extend(f"gap: {g}" for g in gaps)

n_items = len(where)
print(f"{len(P)} placement, {len(T.get('sectional', []))} sectional, {len(T.get('skill', []))} skill tests, "
      f"{len(T.get('coding', []))} coding rounds; {n_items} distinct items; sources {fresh['counts']}")
for x in notes[:50]:
    print("  note:", x)
if errors:
    print(f"FAIL ({len(errors)} problems)")
    for x in errors[:80]:
        print(" -", x)
    sys.exit(1)
print("PASS" + (" (partial data)" if a.partial and gaps else ""))

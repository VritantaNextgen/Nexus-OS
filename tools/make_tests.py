#!/usr/bin/env python3
"""Assemble every test paper of the #tests hub into data/tests.json, deterministically.

Sources (docs/TESTS_BRIEF.md):
  data/qbank2/<island>.json      100 held-out questions per island (sectional mocks, placement CS section)
  data/aptitude/*.json           quant / logical / verbal items, plus the 120 aptitude items in data/interview.json
  data/coding/*.json             coding problems with hidden tests, plus the coding problems in data/interview.json
  data/qbank/*.json + data/mocks.json   the existing bank; its practice pool (not in a boss mock) feeds skill tests

Papers:
  placement  6 papers: Quantitative 20, Logical 15, Verbal 15, CS fundamentals 20, Coding 2; 120 minutes with
             per-section time limits. CS takes the 10 qbank2 questions per island that sectional mocks leave
             over (80), topped up to 15 per island from the bank's practice pool (items no skill test uses).
  sectional  3 per island x 30 questions x 40 minutes, 90 of the island's 100 qbank2 questions, every skill covered.
  skill      one per skill: 15 from the skill's practice pool (the whole pool when it is smaller), 20 minutes.
  coding     coding rounds of 3 problems (easy, medium, hard), 90 minutes.
No item appears in two papers. Choices are ordered by a hash of the item id, so editing an item's text never
reshuffles the papers. With partial data the script builds what it can and lists the gaps (also stored in the
file); tools/verify_tests.py fails on gaps unless --partial.

  python3 tools/make_tests.py                 # write data/tests.json
  python3 tools/make_tests.py --root DIR      # read DIR/data/... and write DIR/data/tests.json (fixtures)
  python3 tools/make_tests.py --stdout        # print instead of writing
The module is also imported by tools/build.py (bundles) and tools/verify_tests.py (rules).
"""
import argparse
import glob
import hashlib
import json
import os
import sys
from collections import Counter, defaultdict

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
PLACEMENT_PAPERS = 6
PLACEMENT_SECTIONS = [  # key, name, size, minutes  (120 minutes in all)
    ("quant", "Quantitative aptitude", 20, 25),
    ("logical", "Logical reasoning", 15, 20),
    ("verbal", "Verbal ability", 15, 20),
    ("cs", "CS fundamentals", 20, 20),
    ("coding", "Coding", 2, 35),
]
PLACEMENT_MINUTES = sum(s[3] for s in PLACEMENT_SECTIONS)
SECTIONAL_PER_ISLAND, SECTIONAL_SIZE, SECTIONAL_MINUTES = 3, 30, 40
Q2_PER_ISLAND, Q2_RESERVE = 100, 10          # 90 go to sectional papers, 10 to the placement CS section
CS_PER_ISLAND = 15                            # 6 papers x 20 = 120 = 8 islands x 15
SKILL_SIZE, SKILL_MINUTES = 15, 20
CODING_ROUNDS, CODING_MINUTES = 10, 90
APT_WANT = {"quant": 200 + 81, "logical": 90 + 39, "verbal": 90}  # new items + interview.json's (by topic)
CODING_WANT = 250
BLOOM = ["recall", "application", "debugging", "architecture"]
BLOOM_SHARE = [0.20, 0.30, 0.30, 0.20]
# interview.json's aptitude items carry no section: these topics are reasoning, the rest quantitative
LOGICAL_TOPICS = {"series", "arrangements", "puzzles", "coding-decoding", "syllogisms", "blood-relations", "directions",
                  "seating", "ranking", "calendars", "clocks", "logic", "statements"}
COMPARE = {"exact", "unordered", "float", "set-of-lists"}


def key(kind, i):
    return hashlib.sha1(f"nexus-tests|{kind}|{i}".encode()).hexdigest()


def _load(path):
    with open(path, encoding="utf-8") as fh:
        return json.load(fh)


def _items(obj, *keys):
    if isinstance(obj, list):
        return obj
    if isinstance(obj, dict):
        for k in keys:
            if isinstance(obj.get(k), list):
                return obj[k]
    return []


def apt_section(a):
    s = a.get("section")
    if s in ("quant", "logical", "verbal"):
        return s
    return "logical" if str(a.get("topic", "")).lower() in LOGICAL_TOPICS else "quant"


def judgeable(p):
    """a coding problem the browser judge can run: a signature, a compare rule and at least one test"""
    sig = p.get("signature") or {}
    return (isinstance(sig.get("name"), str) and isinstance(sig.get("params"), list) and p.get("compare") in COMPARE
            and isinstance(p.get("tests"), list) and len(p["tests"]) > 0
            and all(isinstance(t, dict) and isinstance(t.get("args"), list) and "expected" in t for t in p["tests"]))


def load_sources(root=ROOT):
    """everything make_tests and the build need, tolerant of missing or half-written files"""
    D = os.path.join(root, "data")
    warn = []
    curr = _load(os.path.join(D, "curriculum_graph.json"))
    doms = [d["id"] for d in curr["domains"]]
    skills = {d: [n["id"] for n in curr["nodes"] if n["d"] == d] for d in doms}
    bank = [q for f in sorted(glob.glob(os.path.join(D, "qbank", "*.json"))) for q in _load(f)]
    mocks = _load(os.path.join(D, "mocks.json")) if os.path.exists(os.path.join(D, "mocks.json")) else {"exams": []}
    held = {i for e in mocks.get("exams", []) for i in e.get("qids", [])}
    q2 = []
    for d in doms:
        f = os.path.join(D, "qbank2", d + ".json")
        if not os.path.exists(f):
            continue
        try:
            q2 += [q for q in _items(_load(f), "questions", "items") if isinstance(q, dict) and q.get("id")]
        except ValueError as e:
            warn.append(f"data/qbank2/{d}.json does not parse ({e})")
    iv = {}
    try:
        iv = _load(os.path.join(D, "interview.json"))
    except (OSError, ValueError) as e:
        warn.append(f"data/interview.json: {e}")
    apt = [dict(a, section=apt_section(a), src="interview") for a in iv.get("aptitude", []) if isinstance(a, dict) and a.get("id")]
    for f in sorted(glob.glob(os.path.join(D, "aptitude", "*.json"))):
        try:
            apt += [dict(a, section=apt_section(a), src=os.path.basename(f)) for a in _items(_load(f), "items") if isinstance(a, dict) and a.get("id")]
        except ValueError as e:
            warn.append(f"{os.path.relpath(f, root)} does not parse ({e})")
    coding = [dict(p, src="interview") for p in iv.get("coding", []) if isinstance(p, dict) and p.get("id")]
    for f in sorted(glob.glob(os.path.join(D, "coding", "*.json"))):
        try:
            coding += [dict(p, src=os.path.basename(f)) for p in _items(_load(f), "problems") if isinstance(p, dict) and p.get("id")]
        except ValueError as e:
            warn.append(f"{os.path.relpath(f, root)} does not parse ({e})")
    # first definition of an id wins (ids are meant to be unique across sources; verify_coding enforces it)
    def dedupe(xs, what):
        seen, out = set(), []
        for x in xs:
            if x["id"] in seen:
                warn.append(f"{what} id {x['id']} appears twice; the first is used")
                continue
            seen.add(x["id"])
            out.append(x)
        return out
    return {"root": root, "curr": curr, "doms": doms, "skills": skills, "bank": bank, "held": held,
            "q2": dedupe(q2, "qbank2"), "apt": dedupe(apt, "aptitude"), "coding": dedupe(coding, "coding"), "warn": warn}


def bloom_quota(n):
    raw = [n * s for s in BLOOM_SHARE]
    q = [int(v) for v in raw]
    for i in sorted(range(4), key=lambda i: (-(raw[i] - q[i]), i))[: n - sum(q)]:
        q[i] += 1
    return dict(zip(BLOOM, q))


def stratify(items, group, kind):
    """order items so every prefix spreads across groups in proportion to their sizes"""
    by = defaultdict(list)
    for x in items:
        by[group(x)].append(x)
    pos = []
    for g, xs in by.items():
        xs.sort(key=lambda x: key(kind, x["id"]))
        for r, x in enumerate(xs):
            pos.append(((r + 0.5) / len(xs), key(kind + "|g", g), x))
    return [x for _, _, x in sorted(pos, key=lambda t: (t[0], t[1]))]


def build(src):
    doms, skills = src["doms"], src["skills"]
    gaps = list(src["warn"])
    used = set()
    out = {"version": 1, "placement": [], "sectional": [], "skill": [], "coding": []}

    # ---- skill tests: the practice pool of the existing bank ----
    pool = defaultdict(list)
    for q in src["bank"]:
        if q["id"] not in src["held"]:
            pool[q["subtopic"]].append(q)
    spare = defaultdict(list)  # practice items no skill test takes, by island
    for d in doms:
        for s in skills[d]:
            qs = sorted(pool[s], key=lambda q: key("skill", q["id"]))
            want = bloom_quota(min(SKILL_SIZE, len(qs)))
            take, rest = [], []
            for q in qs:
                b = q.get("bloom_level")
                if want.get(b, 0) > 0:
                    want[b] -= 1
                    take.append(q)
                else:
                    rest.append(q)
            while len(take) < SKILL_SIZE and rest:  # a bloom level ran short: fill from the others
                take.append(rest.pop(0))
            if len(take) < SKILL_SIZE:
                gaps.append(f"note: skill test {s} has {len(take)} questions (its practice pool holds {len(qs)})")
            bi = {b: i for i, b in enumerate(BLOOM)}
            take.sort(key=lambda q: (bi.get(q.get("bloom_level"), 9), key("skill", q["id"])))
            out["skill"].append({"id": "sk-" + s.replace(".", "-").replace("_", "-"), "skill": s, "domain": d,
                                 "minutes": SKILL_MINUTES, "items": [q["id"] for q in take]})
            used.update(q["id"] for q in take)
            spare[d] += rest

    # ---- sectional mocks: qbank2 per island; the stratified order keeps every paper spread over the skills ----
    reserve = {}
    for d in doms:
        qs = [q for q in src["q2"] if q.get("domain") == d]
        if len(qs) < Q2_PER_ISLAND:
            gaps.append(f"qbank2/{d}: {len(qs)} of {Q2_PER_ISLAND} questions")
        order = stratify(qs, lambda q: q.get("subtopic"), "q2-" + d)
        res, sect = [], []
        for p, q in enumerate(order):
            (res if p % 10 == 9 and len(res) < Q2_RESERVE else sect).append(q)
        # never reserve a skill's only question: the sectional set must cover every skill
        have = Counter(q.get("subtopic") for q in sect)
        for q in list(res):
            if not have[q.get("subtopic")]:
                res.remove(q)
                sect.append(q)
                have[q.get("subtopic")] += 1
        sect = sect[: SECTIONAL_PER_ISLAND * SECTIONAL_SIZE]
        reserve[d] = res
        papers = [[] for _ in range(SECTIONAL_PER_ISLAND)]
        for p, q in enumerate(sect):
            papers[p % SECTIONAL_PER_ISLAND].append(q)
        si = {s: i for i, s in enumerate(skills[d])}
        for k, items in enumerate(papers):
            if not items:
                continue
            if len(items) < SECTIONAL_SIZE:
                gaps.append(f"sectional {d}-{k + 1}: {len(items)} of {SECTIONAL_SIZE} questions")
            items.sort(key=lambda q: (si.get(q.get("subtopic"), 99), key("q2-" + d, q["id"])))
            out["sectional"].append({"id": f"sec-{d}-{k + 1}", "domain": d, "n": k + 1, "minutes": SECTIONAL_MINUTES,
                                     "items": [q["id"] for q in items]})
            used.update(q["id"] for q in items)
        missing = [s for s in skills[d] if not any(q.get("subtopic") == s for q in sect)]
        if qs and missing:
            gaps.append(f"sectional {d}: no question for {', '.join(missing)}")

    # ---- placement: aptitude sections (passage groups stay together) ----
    apt_by = defaultdict(list)
    for a in src["apt"]:
        apt_by[a["section"]].append(a)
    place = [{"id": f"pl-{k + 1}", "n": k + 1, "minutes": PLACEMENT_MINUTES, "sections": []} for k in range(PLACEMENT_PAPERS)]
    for skey, sname, size, mins in PLACEMENT_SECTIONS[:3]:
        items = apt_by[skey]
        if len(items) < APT_WANT[skey]:
            gaps.append(f"aptitude {skey}: {len(items)} of {APT_WANT[skey]} items")
        units = defaultdict(list)
        for a in items:
            units[a.get("passage_id") or a["id"]].append(a)
        for u in units.values():
            u.sort(key=lambda a: a["id"])
        groups = sorted((u for u in units.values() if len(u) > 1), key=lambda u: (-len(u), key("apt", u[0]["id"])))
        singles = stratify([u[0] for u in units.values() if len(u) == 1],
                           lambda a: (a.get("topic"), a.get("difficulty")), "apt-" + skey)
        # with partial data take only the share the full set would use, so practice keeps its share too
        cap = min(size * PLACEMENT_PAPERS, round(len(items) * size * PLACEMENT_PAPERS / APT_WANT[skey]))
        bins = [[] for _ in range(PLACEMENT_PAPERS)]
        for u in groups:  # largest passage groups first, each into the emptiest paper it fits
            room = [(size - len(b), -k) for k, b in enumerate(bins) if size - len(b) >= len(u)]
            if room and sum(map(len, bins)) + len(u) <= cap:
                bins[-max(room)[1]].extend(u)
        for a in singles:
            room = [(size - len(b), -k) for k, b in enumerate(bins) if len(b) < size]
            if not room or sum(map(len, bins)) >= cap:
                break
            bins[-max(room)[1]].append(a)
        for k, b in enumerate(bins):
            if len(b) < size:
                gaps.append(f"placement pl-{k + 1} {skey}: {len(b)} of {size} items")
            place[k]["sections"].append({"key": skey, "name": sname, "minutes": mins, "items": [a["id"] for a in b]})
            used.update(a["id"] for a in b)

    # ---- placement: CS fundamentals, 15 per island (10 reserved qbank2 + practice-pool spares), dealt 2-3 per paper ----
    cs = [[] for _ in range(PLACEMENT_PAPERS)]
    for di, d in enumerate(doms):
        r = sorted(reserve.get(d, []), key=lambda q: key("cs", q["id"]))
        sp = stratify([q for q in spare[d] if q["id"] not in used], lambda q: q["subtopic"], "cs-" + d)
        nb = CS_PER_ISLAND - len(r)
        if len(r) < Q2_RESERVE:
            gaps.append(f"placement CS {d}: {len(r)} of {Q2_RESERVE} qbank2 questions (topped up from the practice pool)")
        bank_part = sp[:nb]
        if len(r) + len(bank_part) < CS_PER_ISLAND:
            gaps.append(f"placement CS {d}: only {len(r) + len(bank_part)} of {CS_PER_ISLAND} questions available")
        mix, bi = [], 0  # interleave: two qbank2, one bank, ...
        rr = list(r)
        while rr or bi < len(bank_part):
            for _ in range(2):
                if rr:
                    mix.append(rr.pop(0))
            if bi < len(bank_part):
                mix.append(bank_part[bi])
                bi += 1
        start = (di * 3) % PLACEMENT_PAPERS
        for p, q in enumerate(mix):
            cs[(start + p) % PLACEMENT_PAPERS].append(q)
            used.add(q["id"])
    # an island short of questions: top up the short papers from the other islands' spare practice items
    left = stratify([q for d in doms for q in spare[d] if q["id"] not in used], lambda q: q["domain"], "cs-top")
    for k in range(PLACEMENT_PAPERS):
        while len(cs[k]) < PLACEMENT_SECTIONS[3][2] and left:
            q = left.pop(0)
            cs[k].append(q)
            used.add(q["id"])
    di = {d: i for i, d in enumerate(doms)}
    for k in range(PLACEMENT_PAPERS):
        items = sorted(cs[k], key=lambda q: (di.get(q.get("domain"), 9), key("cs", q["id"])))
        if len(items) != PLACEMENT_SECTIONS[3][2]:
            gaps.append(f"placement pl-{k + 1} cs: {len(items)} of {PLACEMENT_SECTIONS[3][2]} questions")
        place[k]["sections"].append({"key": "cs", "name": PLACEMENT_SECTIONS[3][1], "minutes": PLACEMENT_SECTIONS[3][3],
                                     "items": [q["id"] for q in items]})

    # ---- coding: placement pairs first, then rounds; patterns spread, nothing repeats ----
    probs = [p for p in src["coding"] if judgeable(p)]
    if len(src["coding"]) < CODING_WANT:
        gaps.append(f"coding: {len(src['coding'])} of {CODING_WANT} problems")
    if len(probs) < len(src["coding"]):
        gaps.append(f"coding: {len(src['coding']) - len(probs)} problems have no hidden tests or signature yet (not used in papers)")
    by_diff = {k: sorted((p for p in probs if p.get("difficulty") == k), key=lambda p: key("code", p["id"])) for k in ("easy", "medium", "hard")}
    pat_used = Counter()

    def pick(diffs, avoid=()):
        best = None
        for d in diffs:
            for p in by_diff[d]:
                if p["id"] in used or p.get("pattern") in avoid:
                    continue
                score = (pat_used[p.get("pattern")], diffs.index(d))
                if best is None or score < best[0]:
                    best = (score, p)
        if best:
            used.add(best[1]["id"])
            pat_used[best[1].get("pattern")] += 1
            return best[1]
        return None

    for k in range(PLACEMENT_PAPERS):
        a = pick(["easy", "medium"] if k < 3 else ["medium", "easy"])
        b = pick(["medium", "hard"] if k < 3 else ["hard", "medium"], avoid=(a.get("pattern"),) if a else ())
        got = [p for p in (a, b) if p]
        if len(got) < 2:
            gaps.append(f"placement pl-{k + 1} coding: {len(got)} of 2 problems")
        place[k]["sections"].append({"key": "coding", "name": PLACEMENT_SECTIONS[4][1], "minutes": PLACEMENT_SECTIONS[4][3],
                                     "items": [p["id"] for p in got]})
    out["placement"] = place
    for r in range(CODING_ROUNDS):
        got, pats = [], []
        for d in ("easy", "medium", "hard"):
            p = pick([d], avoid=tuple(pats))
            if p:
                got.append(p)
                pats.append(p.get("pattern"))
        if len(got) < 3:
            gaps.append(f"coding round cr-{r + 1}: {len(got)} of 3 problems")
            for p in got:  # give back a half round so a later rebuild with full data can use them
                used.discard(p["id"])
                pat_used[p.get("pattern")] -= 1
            continue
        out["coding"].append({"id": f"cr-{r + 1}", "n": r + 1, "minutes": CODING_MINUTES, "items": [p["id"] for p in got]})
    out["gaps"] = gaps
    out["counts"] = {"q2": len(src["q2"]), "aptitude": len(src["apt"]), "coding": len(src["coding"]), "judgeable": len(probs)}
    return out


def held_apt(tests):
    """aptitude ids that sit in a placement paper: hidden from the interview shelf's practice until that paper is sat"""
    return {i for p in tests.get("placement", []) for s in p["sections"] if s["key"] in ("quant", "logical", "verbal") for i in s["items"]}


# ---------- bundles for the app (tools/build.py) ----------
Q_KEEP = ["id", "domain", "subtopic", "bloom_level", "type", "stem", "code_snippet", "code_lang", "options", "correct_index", "explanation", "remediation_sim_id"]
APT_KEEP = ["id", "section", "topic", "difficulty", "q", "options", "answer", "why", "passage_id"]
CODE_DROP = {"tests", "src", "check"}
BIG_TEST = 20000  # characters of JSON: a larger test is fetched on its own


def bundles(tests, src):
    """-> (data/tests.json for the app, aptitude list + passages for the shelf, coding list for the shelf, hidden tests,
    the large hidden tests by problem: data/judge/<id>.json on the website, left out of the artifact bundle)"""
    passages = {}
    for a in src["apt"]:
        pid, txt = a.get("passage_id"), a.get("passage")
        if pid and isinstance(txt, str) and txt.strip() and pid not in passages:
            passages[pid] = txt
        if not pid and isinstance(txt, str) and txt.strip():  # a passage with no id belongs to its one item
            passages["p:" + a["id"]] = txt
    apt = []
    for a in src["apt"]:
        x = {k: a[k] for k in APT_KEEP if k in a}
        if not a.get("passage_id") and a.get("passage"):
            x["passage_id"] = "p:" + a["id"]
        apt.append(x)
    coding, hidden, heavy = [], {}, {}
    for p in src["coding"]:
        x = {k: v for k, v in p.items() if k not in CODE_DROP}
        if judgeable(p):
            x["ntests"] = len(p["tests"])
            # worst-case inputs can be megabytes: those tests live in a file of their own, fetched only on Submit
            big = [i for i, t in enumerate(p["tests"]) if len(json.dumps(t, separators=(",", ":"))) > BIG_TEST]
            hidden[p["id"]] = {"tests": [None if i in big else t for i, t in enumerate(p["tests"])], "compare": p["compare"], "signature": p["signature"]}
            if big:
                hidden[p["id"]]["big"] = big
                heavy[p["id"]] = {str(i): p["tests"][i] for i in big}
        coding.append(x)
    q2 = [{k: q.get(k) for k in Q_KEEP} for q in src["q2"]]
    app = {k: tests.get(k, []) for k in ("placement", "sectional", "skill", "coding")}
    app["version"] = tests.get("version", 1)
    app["q2"] = q2
    app["held"] = sorted(held_apt(tests))
    return app, apt, passages, coding, hidden, heavy


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--root", default=ROOT)
    ap.add_argument("--stdout", action="store_true")
    a = ap.parse_args()
    src = load_sources(os.path.abspath(a.root))
    t = build(src)
    txt = json.dumps(t, indent=1, ensure_ascii=False) + "\n"
    if a.stdout:
        sys.stdout.write(txt)
        return
    path = os.path.join(src["root"], "data", "tests.json")
    with open(path, "w", encoding="utf-8") as fh:
        fh.write(txt)
    n = lambda k: len(t[k])
    print(f"wrote {os.path.relpath(path, src['root'])}: {n('placement')} placement, {n('sectional')} sectional, "
          f"{n('skill')} skill tests, {n('coding')} coding rounds; sources {t['counts']}")
    real = [g for g in t["gaps"] if not g.startswith("note:")]
    if real:
        print(f"{len(real)} gaps (partial data):")
        for g in real[:40]:
            print("  -", g)


if __name__ == "__main__":
    main()

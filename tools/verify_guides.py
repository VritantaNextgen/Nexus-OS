#!/usr/bin/env python3
"""Gate for the written guides (data/guides/<domain>.json).

Checks, per domain file:
- every skill of the domain has a guide with an intro and at least 6 topics;
- every topic is complete: id (slug, unique within the skill), title, level, body of at least 150 words,
  an analogy, an example (lang, code, output; JavaScript, Python, SQL, C, C++, Java and Bash examples are
  compiled and run, and must print exactly the recorded output), at least 2 mistakes, at least 2 key terms,
  a quick check with 4 distinct options, a valid answer and a reason, a summary, and a `covers` list (empty only for topics beyond the audited syllabus);
- coverage: every topic in docs/audit/coverage-<domain>.json (core, important and advanced) is named, word for
  word, in the `covers` list of some guide topic of that domain, so no topic of the reference syllabus is skipped;
- brand neutrality: no universities, exam boards or certification names.

Usage: python3 tools/verify_guides.py [domain ...] [--no-run]
"""
import argparse
import json
import os
import re
import sys
from concurrent.futures import ThreadPoolExecutor

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
sys.dont_write_bytecode = True
import verify_runs  # noqa: E402

RUNNABLE = {"javascript": "javascript", "js": "javascript", "python": "python", "py": "python", "sql": "sql",
            "c": "c", "cpp": "cpp", "java": "java", "bash": "bash"}
LEVELS = {"core", "important", "advanced"}
BRAND = re.compile(r"\b(MIT|Stanford|Harvard(?=\s+(?:University|College|Extension|CS\d*|course)|'s\s+(?:CS|course|class))|Berkeley|Princeton|Coursera|Udemy|GATE|UGC|NET exam|CompTIA|CISSP|CCNA|"
                   r"CEH|AWS Certified|Microsoft Certified|IIT|NPTEL|W3Schools|GeeksforGeeks)\b")


def words(s):
    return len(re.findall(r"[A-Za-z0-9']+", s or ""))


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("domains", nargs="*")
    ap.add_argument("--no-run", action="store_true")
    ap.add_argument("--file", help="check this part file instead of data/guides/<domain>.json")
    ap.add_argument("--skills", help="comma-separated skill ids: check only these, and only the audit topics filed under them")
    a = ap.parse_args()
    curr = json.load(open(os.path.join(ROOT, "data", "curriculum_graph.json"), encoding="utf-8"))
    doms = a.domains or [d["id"] for d in curr["domains"]]
    errors, runs, stats = [], [], {}
    for d in doms:
        path = a.file or os.path.join(ROOT, "data", "guides", f"{d}.json")
        if not os.path.exists(path):
            errors.append(f"{d}: data/guides/{d}.json is missing")
            continue
        g = json.load(open(path, encoding="utf-8"))
        skills = [n["id"] for n in curr["nodes"] if n["d"] == d]
        if a.skills:
            only = set(a.skills.split(","))
            skills = [x for x in skills if x in only]
        covered, ntopics, nwords = set(), 0, 0
        nchecks, longest, positions = 0, [], [0, 0, 0, 0]
        for sid in skills:
            sk = g.get(sid)
            if not isinstance(sk, dict):
                errors.append(f"{sid}: no guide")
                continue
            if words(sk.get("intro")) < 30:
                errors.append(f"{sid}: intro shorter than 30 words")
            topics = sk.get("topics") or []
            if len(topics) < 6:
                errors.append(f"{sid}: {len(topics)} topics, need at least 6")
            seen = set()
            for t in topics:
                tid = t.get("id", "")
                where = f"{sid}/{tid or '?'}"
                ntopics += 1
                nwords += words(t.get("body"))
                if not re.fullmatch(r"[a-z0-9]+(-[a-z0-9]+)*", tid) or tid in seen:
                    errors.append(f"{where}: id must be a unique lowercase slug")
                seen.add(tid)
                if not t.get("title"):
                    errors.append(f"{where}: no title")
                if t.get("level") not in LEVELS:
                    errors.append(f"{where}: level must be core, important or advanced")
                if words(t.get("body")) < 150:
                    errors.append(f"{where}: body has {words(t.get('body'))} words, need 150")
                if words(t.get("analogy")) < 12:
                    errors.append(f"{where}: analogy missing or too short")
                ex = t.get("example")
                if not isinstance(ex, dict) or not ex.get("code") or not ex.get("lang"):
                    errors.append(f"{where}: example needs lang and code")
                elif RUNNABLE.get(ex["lang"]):
                    if not isinstance(ex.get("output"), str):
                        errors.append(f"{where}: runnable example needs its output")
                    else:
                        runs.append((where, RUNNABLE[ex["lang"]], ex["code"], ex["output"]))
                if len(t.get("mistakes") or []) < 2:
                    errors.append(f"{where}: need at least 2 mistakes")
                terms = t.get("terms") or []
                if len(terms) < 2 or not all(isinstance(x, dict) and x.get("term") and x.get("def") for x in terms):
                    errors.append(f"{where}: need at least 2 key terms with definitions")
                ck = t.get("check") or {}
                opts = ck.get("options") or []
                if not ck.get("q") or len(opts) != 4 or len({o.strip().lower() for o in opts}) != 4 \
                        or not isinstance(ck.get("answer"), int) or not 0 <= ck["answer"] < 4 or not ck.get("why"):
                    errors.append(f"{where}: quick check needs q, 4 distinct options, answer 0-3 and why")
                else:
                    L = [len(o) for o in opts]
                    nchecks += 1
                    positions[ck["answer"]] += 1
                    if L[ck["answer"]] == max(L) and L.count(max(L)) == 1:
                        longest.append(where)
                if words(t.get("summary")) < 12:
                    errors.append(f"{where}: summary missing or too short")
                cov = t.get("covers")
                if not isinstance(cov, list) or not all(isinstance(x, str) and x for x in cov):
                    # an empty list is allowed: a topic beyond the audited syllabus (content gaps wave)
                    errors.append(f"{where}: covers must be a list of the audit topics it teaches (may be empty)")
                else:
                    covered.update(cov)
                blob = json.dumps(t, ensure_ascii=False)
                m = BRAND.search(blob)
                if m:
                    errors.append(f"{where}: names {m.group(0)!r} (brand neutrality)")
        # answer-length bias: if the right option is usually the longest, a learner can guess without knowing
        if nchecks >= 40 and len(longest) < 0.12 * nchecks:
            errors.append(f"{d}: the right answer is the longest option in only {len(longest)}/{nchecks} quick checks "
                          f"(below 12%): 'never pick the longest' would beat chance; aim for about one in four")
        if nchecks >= 8 and len(longest) > 0.35 * nchecks:
            errors.append(f"{d}: the right answer is the longest option in {len(longest)}/{nchecks} quick checks "
                          f"(limit 35%); make distractors as specific as the answer, e.g. {', '.join(longest[:6])}")
        if nchecks >= 8 and max(positions) > 0.40 * nchecks:
            errors.append(f"{d}: right answers bunch at one position {positions} (limit 40% at any one); spread them out")
        extra = set(g) - set(skills) if not a.skills else set(g) - {n["id"] for n in curr["nodes"] if n["d"] == d}
        if extra:
            errors.append(f"{d}: guides for unknown skills {sorted(extra)}")
        audit_path = os.path.join(ROOT, "docs", "audit", f"coverage-{d}.json")
        if os.path.exists(audit_path):
            audit = json.load(open(audit_path, encoding="utf-8"))["topics"]
            if a.skills:
                audit = [x for x in audit if x.get("skill") in skills]
            missing = [x["topic"] for x in audit if x["topic"] not in covered]
            for m in missing:
                errors.append(f"{d}: audit topic not covered by any guide: {m!r}")
            stats[d] = (ntopics, nwords, len(audit) - len(missing), len(audit))
        else:
            stats[d] = (ntopics, nwords, 0, 0)
    if runs and not a.no_run:
        with ThreadPoolExecutor(max_workers=os.cpu_count() or 4) as ex:
            res = list(ex.map(lambda r: verify_runs.run(r[1], r[2]), runs))
        for (where, lang, code, want), (out, err) in zip(runs, res):
            if err:
                errors.append(f"{where}: example does not run: {err}")
            elif verify_runs.norm(out) != verify_runs.norm(want):
                errors.append(f"{where}: example prints {verify_runs.norm(out)[:100]!r}, the guide says {verify_runs.norm(want)[:100]!r}")
    for d, (n, w, c, t) in stats.items():
        print(f"  {d:5} topics={n:4} words={w:6} audit coverage={c}/{t}")
    print(f"ran {0 if a.no_run else len(runs)} examples")
    if errors:
        print(f"FAIL ({len(errors)} problems)")
        for e in errors[:120]:
            print(" -", e)
        sys.exit(1)
    print("PASS")


if __name__ == "__main__":
    main()

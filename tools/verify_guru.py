#!/usr/bin/env python3
"""Gate for the Guru's path layer (data/guru/<skill-id>.json), as fixed in docs/GURU_BRIEF.md.

Checks, per file:
- the file parses, its "skill" equals the file name and is a skill of data/curriculum_graph.json;
- its topic ids equal that skill's topic ids in data/guides/<domain>.json (missing and extra are reported;
  with --partial, missing topics are allowed so authors can run the gate mid-work);
- every topic has exactly the brief's fields, counts and word ranges:
  first_principles 80-160 words, intuition 60-140, steps 4-8 (each 30-110), examples 2-3 (at least one basic and
  one exam or tricky; title, level, problem, solution; optional code {lang, src, output}), exam_angle 60-160,
  practice 3-4 (q, one-line hint, solution), interview 3-5 (level basic|intermediate|senior, at least one beyond
  basic; q; a 50-140 words), remember 3-5 one-liners;
- every code example is run with tools/verify_runs.py (in parallel) and must print exactly its `output`;
- markdown sanity: balanced ``` fences and ** pairs (outside code), no HTML tags;
- brand neutrality: the list in tools/verify_guides.py plus interview sites, tutorial sites and companies
  (tools/verify_interview.py's list and a few more);
- interview questions are not duplicated across topics (normalised text, compared over every guru file).

Usage: python3 tools/verify_guru.py [skill-id ...] [--partial] [--no-run] [--dir FOLDER]
       (default: every file in data/guru/)
"""
import argparse
import glob
import json
import os
import re
import sys
from concurrent.futures import ThreadPoolExecutor

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
sys.dont_write_bytecode = True
import verify_runs  # noqa: E402
from verify_guides import BRAND, words  # noqa: E402

try:
    from verify_interview import EXTRA_BRAND  # noqa: E402
except Exception:  # pragma: no cover - local copy of the same list
    EXTRA_BRAND = re.compile(r"\b(LeetCode|Leetcode|HackerRank|HackerEarth|Codeforces|CodeChef|InterviewBit|AlgoExpert|"
                             r"Glassdoor|FAANG|MAANG|Google|Amazon|Facebook|Meta|Netflix|Apple|Uber|Infosys|Wipro|TCS|"
                             r"Accenture|Cognizant|Capgemini)\b")
MORE_BRAND = re.compile(r"\b(Twitter|LinkedIn|Flipkart|Adobe|Salesforce|Udacity|edX|Educative|Programiz|Codility|"
                        r"CoderPad|Pramp|NeetCode|Tutorialspoint|TutorialsPoint|Javatpoint|JavaTpoint|Interview ?Cake|"
                        r"Topcoder|TopCoder|Grokking|freeCodeCamp|Khan Academy|Scaler|Unacademy|GfG)\b")
BRANDS = (BRAND, EXTRA_BRAND, MORE_BRAND)

LANGS = {"python", "c", "cpp", "java", "javascript", "bash", "sql"}
EX_LEVELS = {"basic", "exam", "tricky"}
IV_LEVELS = {"basic", "intermediate", "senior"}
FIELDS = {"first_principles", "intuition", "steps", "examples", "exam_angle", "practice", "interview", "remember"}
HTML = re.compile(r"<!--|</?(?:a|b|i|u|p|br|hr|div|span|img|table|thead|tbody|tr|td|th|ul|ol|li|h[1-6]|code|pre|em|"
                  r"strong|sup|sub|details|summary|script|style|iframe|small|mark|kbd|blockquote|section|font|center|"
                  r"figure|svg|input|button|label|form)(?:\s[^<>]*)?/?>", re.I)


def strip_code(md):
    """Markdown with fenced blocks and inline code spans removed (for ** and HTML checks)."""
    md = re.sub(r"```.*?(```|$)", " ", md or "", flags=re.S)
    return re.sub(r"`[^`\n]*`", " ", md)


def md_problems(md):
    out = []
    if not isinstance(md, str):
        return out
    if len(re.findall(r"^\s*```", md, flags=re.M)) % 2:
        out.append("unbalanced ``` fence")
    prose = strip_code(md)
    if prose.count("**") % 2:
        out.append("unpaired ** (bold)")
    m = HTML.search(prose)
    if m:
        out.append(f"HTML tag {m.group(0)[:30]!r} (plain markdown only)")
    return out


def qnorm(s):
    return re.sub(r"\s+", " ", re.sub(r"[^a-z0-9]+", " ", (s or "").lower())).strip()


def is_str(x):
    return isinstance(x, str) and x.strip() != ""


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("skills", nargs="*", help="skill ids (or data/guru/<id>.json paths); default: every file")
    ap.add_argument("--partial", action="store_true", help="allow topics still missing (work in progress)")
    ap.add_argument("--no-run", action="store_true", help="skip running code examples")
    ap.add_argument("--dir", help="read guru files from this folder instead of data/guru/ (for testing)")
    a = ap.parse_args()

    curr = json.load(open(os.path.join(ROOT, "data", "curriculum_graph.json"), encoding="utf-8"))
    node = {n["id"]: n for n in curr["nodes"]}
    gdir = a.dir or os.path.join(ROOT, "data", "guru")
    present = {os.path.basename(p)[:-5]: p for p in sorted(glob.glob(os.path.join(gdir, "*.json")))}
    targets = [os.path.basename(s)[:-5] if s.endswith(".json") else s for s in a.skills] or list(present)
    if not targets:
        print("no files in data/guru/ yet: nothing to check")
        print("PASS")
        return

    guides = {}

    def guide_topics(sid):
        d = node[sid]["d"]
        if d not in guides:
            p = os.path.join(ROOT, "data", "guides", f"{d}.json")
            guides[d] = json.load(open(p, encoding="utf-8")) if os.path.exists(p) else {}
        return [t.get("id") for t in (guides[d].get(sid) or {}).get("topics") or []]

    errors, runs, stats = [], [], {}
    loaded = {}
    for sid, p in present.items():          # every file, for the cross-topic duplicate check
        try:
            loaded[sid] = json.load(open(p, encoding="utf-8"))
        except Exception as e:  # noqa: BLE001
            loaded[sid] = e

    for sid in targets:
        st = stats[sid] = {"topics": 0, "want": 0, "words": 0, "examples": 0, "runs": 0, "iv": 0, "err": 0}
        n_before = len(errors)

        def err(msg):
            errors.append(msg)

        if sid not in present:
            err(f"{sid}: data/guru/{sid}.json does not exist")
            st["err"] = 1
            continue
        g = loaded[sid]
        if isinstance(g, Exception):
            err(f"{sid}: file does not parse: {g}"[:240])
            st["err"] = 1
            continue
        if not isinstance(g, dict) or not isinstance(g.get("topics"), dict):
            err(f"{sid}: top level must be {{\"skill\": ..., \"topics\": {{...}}}}")
            st["err"] = 1
            continue
        if g.get("skill") != sid:
            err(f"{sid}: \"skill\" is {g.get('skill')!r}, must equal the file name {sid!r}")
        extra_keys = set(g) - {"skill", "topics"}
        if extra_keys:
            err(f"{sid}: unknown top-level keys {sorted(extra_keys)}")
        if sid not in node:
            err(f"{sid}: not a skill in data/curriculum_graph.json")
            st["err"] = 1
            continue
        want = guide_topics(sid)
        st["want"] = len(want)
        have = list(g["topics"])
        missing = [t for t in want if t not in g["topics"]]
        extra = [t for t in have if t not in want]
        if missing and not a.partial:
            err(f"{sid}: {len(missing)} topic(s) missing: {', '.join(missing)}")
        if extra:
            err(f"{sid}: topic id(s) not in data/guides/{node[sid]['d']}.json: {', '.join(extra)}")

        for tid, t in g["topics"].items():
            w = f"{sid}/{tid}"
            st["topics"] += 1
            if not isinstance(t, dict):
                err(f"{w}: topic must be an object")
                continue
            unknown = set(t) - FIELDS
            if unknown:
                err(f"{w}: unknown field(s) {sorted(unknown)}")
            for f in sorted(FIELDS - set(t)):
                err(f"{w}: missing {f}")
            mds = []  # (where, markdown) for sanity checks

            def ranged(field, val, lo, hi, where=None):
                where = where or f"{w}: {field}"
                if not is_str(val):
                    err(f"{where} must be non-empty markdown")
                    return
                n = words(val)
                st["words"] += n
                if not lo <= n <= hi:
                    err(f"{where} has {n} words, need {lo}-{hi}")
                mds.append((where, val))

            if "first_principles" in t:
                ranged("first_principles", t["first_principles"], 80, 160)
            if "intuition" in t:
                ranged("intuition", t["intuition"], 60, 140)
            if "exam_angle" in t:
                ranged("exam_angle", t["exam_angle"], 60, 160)

            steps = t.get("steps")
            if "steps" in t:
                if not isinstance(steps, list) or not 4 <= len(steps) <= 8:
                    err(f"{w}: steps must be a list of 4-8, has {len(steps) if isinstance(steps, list) else type(steps).__name__}")
                for i, s in enumerate(steps if isinstance(steps, list) else []):
                    ranged("steps", s, 30, 110, f"{w}: step {i + 1}")

            exs = t.get("examples")
            if "examples" in t:
                if not isinstance(exs, list) or not 2 <= len(exs) <= 3:
                    err(f"{w}: examples must be a list of 2-3")
                    exs = exs if isinstance(exs, list) else []
                lv = [e.get("level") for e in exs if isinstance(e, dict)]
                if "basic" not in lv or not ({"exam", "tricky"} & set(lv)):
                    err(f"{w}: examples need at least one basic and one exam or tricky (have {lv})")
                for i, e in enumerate(exs):
                    ew = f"{w}: example {i + 1}"
                    if not isinstance(e, dict):
                        err(f"{ew} must be an object")
                        continue
                    st["examples"] += 1
                    unknown = set(e) - {"title", "level", "problem", "solution", "code"}
                    if unknown:
                        err(f"{ew}: unknown field(s) {sorted(unknown)}")
                    if not is_str(e.get("title")):
                        err(f"{ew}: no title")
                    if e.get("level") not in EX_LEVELS:
                        err(f"{ew}: level must be basic, exam or tricky")
                    for f in ("problem", "solution"):
                        if not is_str(e.get(f)):
                            err(f"{ew}: no {f}")
                        else:
                            st["words"] += words(e[f])
                            mds.append((f"{ew} {f}", e[f]))
                    c = e.get("code")
                    if c is not None:
                        if not isinstance(c, dict) or set(c) != {"lang", "src", "output"}:
                            err(f"{ew}: code must be {{lang, src, output}}")
                        elif c["lang"] not in LANGS:
                            err(f"{ew}: code lang {c['lang']!r} not one of {sorted(LANGS)}")
                        elif not is_str(c["src"]) or not isinstance(c["output"], str):
                            err(f"{ew}: code needs src and output strings")
                        else:
                            runs.append((ew, sid, c["lang"], c["src"], c["output"]))

            pr = t.get("practice")
            if "practice" in t:
                if not isinstance(pr, list) or not 3 <= len(pr) <= 4:
                    err(f"{w}: practice must be a list of 3-4")
                    pr = pr if isinstance(pr, list) else []
                for i, p in enumerate(pr):
                    pw = f"{w}: practice {i + 1}"
                    if not isinstance(p, dict) or set(p) != {"q", "hint", "solution"}:
                        err(f"{pw} must be exactly {{q, hint, solution}}")
                        continue
                    for f in ("q", "solution"):
                        if not is_str(p[f]):
                            err(f"{pw}: no {f}")
                        else:
                            st["words"] += words(p[f])
                            mds.append((f"{pw} {f}", p[f]))
                    if not is_str(p["hint"]) or "\n" in p["hint"].strip() or words(p["hint"]) > 40:
                        err(f"{pw}: hint must be one line (at most 40 words)")
                    else:
                        mds.append((f"{pw} hint", p["hint"]))

            iv = t.get("interview")
            if "interview" in t:
                if not isinstance(iv, list) or not 3 <= len(iv) <= 5:
                    err(f"{w}: interview must be a list of 3-5")
                    iv = iv if isinstance(iv, list) else []
                if not any(isinstance(q, dict) and q.get("level") in ("intermediate", "senior") for q in iv):
                    err(f"{w}: interview needs at least one intermediate or senior question")
                for i, q in enumerate(iv):
                    qw = f"{w}: interview {i + 1}"
                    if not isinstance(q, dict) or set(q) != {"level", "q", "a"}:
                        err(f"{qw} must be exactly {{level, q, a}}")
                        continue
                    st["iv"] += 1
                    if q["level"] not in IV_LEVELS:
                        err(f"{qw}: level must be basic, intermediate or senior")
                    if not is_str(q["q"]):
                        err(f"{qw}: no question")
                    else:
                        mds.append((f"{qw} q", q["q"]))
                    ranged("a", q["a"], 50, 140, f"{qw}: answer")

            rem = t.get("remember")
            if "remember" in t:
                if not isinstance(rem, list) or not 3 <= len(rem) <= 5:
                    err(f"{w}: remember must be a list of 3-5")
                    rem = rem if isinstance(rem, list) else []
                for i, r in enumerate(rem):
                    if not is_str(r) or "\n" in r.strip() or words(r) > 40:
                        err(f"{w}: remember {i + 1} must be one line (at most 40 words)")
                    else:
                        mds.append((f"{w}: remember {i + 1}", r))

            for where, md in mds:
                for pbl in md_problems(md):
                    err(f"{where}: {pbl}")
            blob = json.dumps(t, ensure_ascii=False)
            for rx in BRANDS:
                m = rx.search(blob)
                if m:
                    err(f"{w}: names {m.group(0)!r} (brand neutrality)")
        st["err"] = len(errors) - n_before

    # interview questions must not repeat across topics (over every guru file present)
    seen = {}
    for sid, g in loaded.items():
        if isinstance(g, Exception) or not isinstance(g, dict) or not isinstance(g.get("topics"), dict):
            continue
        for tid, t in g["topics"].items():
            for q in (t.get("interview") if isinstance(t, dict) and isinstance(t.get("interview"), list) else []):
                if isinstance(q, dict) and is_str(q.get("q")):
                    seen.setdefault(qnorm(q["q"]), []).append(f"{sid}/{tid}")
    tset = set(targets)
    for k, where in seen.items():
        if len(where) > 1 and any(x.split("/")[0] in tset for x in where):
            msg = f"interview question repeated in {', '.join(where)}: {k[:80]!r}"
            errors.append(msg)
            for x in {x.split("/")[0] for x in where} & tset:
                stats[x]["err"] += 1

    if runs and not a.no_run:
        with ThreadPoolExecutor(max_workers=os.cpu_count() or 4) as ex:
            res = list(ex.map(lambda r: verify_runs.run(r[2], r[3]), runs))
        for (where, sid, lang, src, want), (out, e) in zip(runs, res):
            stats[sid]["runs"] += 1
            if e:
                errors.append(f"{where}: code does not run: {e}")
                stats[sid]["err"] += 1
            elif verify_runs.norm(out) != verify_runs.norm(want):
                errors.append(f"{where}: code prints {verify_runs.norm(out)[:100]!r}, output says {verify_runs.norm(want)[:100]!r}")
                stats[sid]["err"] += 1

    for sid, s in stats.items():
        print(f"  {sid:22} topics={s['topics']:3}/{s['want']:<3} words={s['words']:6} examples={s['examples']:3} "
              f"ran={s['runs']:3} interview={s['iv']:3}  {'PASS' if not s['err'] else 'FAIL'}")
    print(f"ran {0 if a.no_run else len(runs)} code examples{' (partial: missing topics allowed)' if a.partial else ''}")
    if errors:
        print(f"FAIL ({len(errors)} problems)")
        for e in errors[:150]:
            print(" -", e)
        if len(errors) > 150:
            print(f" ... and {len(errors) - 150} more")
        sys.exit(1)
    print("PASS")


if __name__ == "__main__":
    main()

#!/usr/bin/env python3
"""Gate for the Interview Prep and Projects data.

Checks data/interview.json and data/projects.json:

interview.json
- coding: schema (id, title, skill, difficulty, pattern, prompt, examples[{in,out}], hints, approach, code{lang,src},
  complexity, followups, lab); ids unique; skills exist in data/curriculum_graph.json; lab ids exist in
  docs/algo_catalogue.json (or null); every solution defines solve(...) and is EXECUTED (python3 -I, fresh
  temp dir, timeout) and its stdout must equal the examples' `out` values, one per line, in order;
  difficulty mix about 30 easy / 35 medium / 15 hard; every required pattern family covered.
- concept: exactly 6 per curriculum skill (64 x 6), non-empty q and a, no duplicate questions.
- aptitude: id, topic, q, 4 distinct options, answer 0-3, why; no answer position holds more than 35%;
  the right answer is the strictly longest option in at most 35%; every item that carries a `check`
  (a Python expression over `ans`, the text of the keyed option, and `num(ans)`, its number) must evaluate
  True for the key and not True for any distractor; every quantitative item must carry one.
- behavioural: q + how (markdown); at least 20 behavioural questions and guidance entries for resume,
  "tell me about yourself" and "walk me through a project".

projects.json
- 24 projects: one starter, one core, one capstone for each of the 8 domains; ids unique; skills exist and at
  least one belongs to the project's domain; 4-6 milestones each with tasks and a `check`; stretch and rubric.

Both files: brand neutrality (the list in tools/verify_guides.py plus interview sites and hiring companies).

Usage: python3 tools/verify_interview.py [--no-run] [--only coding|concept|aptitude|behavioural|projects]
"""
import argparse
import ast
import itertools
import json
import math
import os
import re
import subprocess
import sys
import tempfile
from collections import Counter
from concurrent.futures import ThreadPoolExecutor
from fractions import Fraction

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
sys.dont_write_bytecode = True

try:
    from verify_guides import BRAND  # noqa: E402
except Exception:  # pragma: no cover - fall back to a local copy of the same list
    BRAND = re.compile(r"\b(MIT|Stanford|Berkeley|Princeton|Coursera|Udemy|GATE|UGC|NET exam|CompTIA|CISSP|CCNA|"
                       r"CEH|AWS Certified|Microsoft Certified|IIT|NPTEL|W3Schools|GeeksforGeeks)\b")
EXTRA_BRAND = re.compile(r"\b(LeetCode|Leetcode|HackerRank|HackerEarth|Codeforces|CodeChef|InterviewBit|AlgoExpert|"
                         r"Glassdoor|FAANG|MAANG|Google|Amazon|Facebook|Meta|Netflix|Apple|Uber|Infosys|Wipro|TCS|"
                         r"Accenture|Cognizant|Capgemini)\b")

DIFF = {"easy", "medium", "hard"}
DIFF_TARGET = {"easy": 30, "medium": 35, "hard": 15}
PATTERNS = {"arrays", "two-pointers", "sliding-window", "strings", "hashing", "stack-queue", "linked-list",
            "binary-search", "trees", "heaps", "graphs", "backtracking", "dp", "greedy", "intervals", "bits", "design"}
APT_TOPICS = {"quant": {"percentages", "ratios", "time-speed-distance", "time-work", "probability",
                        "permutations", "averages", "profit-loss", "interest", "numbers"},
              "logic": {"series", "arrangements", "syllogisms", "puzzles", "coding-decoding", "blood-relations",
                        "directions", "data-interpretation"}}
LEVELS = ["starter", "core", "capstone"]

errors = []


def err(msg):
    errors.append(msg)


def brand(where, blob):
    for rx in (BRAND, EXTRA_BRAND):
        m = rx.search(blob)
        if m:
            err(f"{where}: names {m.group(0)!r} (brand neutrality)")


def nonempty_str(x):
    return isinstance(x, str) and x.strip() != ""


def str_list(x, min_len=1):
    return isinstance(x, list) and len(x) >= min_len and all(nonempty_str(s) for s in x)


def norm(s):
    lines = [l.rstrip() for l in (s or "").replace("\r\n", "\n").split("\n")]
    while lines and not lines[-1]:
        lines.pop()
    return "\n".join(lines)


def run_python(src, timeout):
    with tempfile.TemporaryDirectory() as tmp:
        p = os.path.join(tmp, "solution.py")
        with open(p, "w", encoding="utf-8") as f:
            f.write(src)
        env = {"PATH": os.environ.get("PATH", "/usr/bin:/bin"), "PYTHONIOENCODING": "utf-8", "LC_ALL": "C.UTF-8",
               "PYTHONHASHSEED": "0", "HOME": tmp}
        try:
            r = subprocess.run([sys.executable, "-I", p], capture_output=True, text=True, encoding="utf-8",
                               errors="replace", timeout=timeout, cwd=tmp, env=env)
        except subprocess.TimeoutExpired:
            return None, f"timed out after {timeout}s"
        if r.returncode != 0:
            return r.stdout, (r.stderr.strip().splitlines() or ["exit %d" % r.returncode])[-1]
        return r.stdout, None


# ---------- safe evaluation of aptitude `check` expressions ----------
NUM_RX = re.compile(r"-?\d[\d,]*(?:\.\d+)?(?:\s*/\s*\d+)?")


def num(s):
    """The first number in an option's text: '1,250' -> 1250, '3/8' -> Fraction(3, 8), '12.5%' -> 12.5."""
    m = NUM_RX.search(str(s))
    if not m:
        raise ValueError(f"no number in {s!r}")
    t = m.group(0).replace(",", "").replace(" ", "")
    if "/" in t:
        a, b = t.split("/")
        return Fraction(int(a), int(b))
    return Fraction(t) if "." in t else int(t)


SAFE_FUNCS = {"abs": abs, "min": min, "max": max, "sum": sum, "len": len, "range": range, "round": round,
              "int": int, "float": float, "str": str, "sorted": sorted, "set": set, "list": list, "tuple": tuple,
              "all": all, "any": any, "zip": zip, "enumerate": enumerate, "Fraction": Fraction, "num": num,
              "comb": math.comb, "perm": math.perm, "factorial": math.factorial, "gcd": math.gcd, "lcm": math.lcm,
              "sqrt": math.sqrt, "isclose": math.isclose, "floor": math.floor, "ceil": math.ceil,
              "permutations": itertools.permutations, "combinations": itertools.combinations,
              "product": itertools.product, "chr": chr, "ord": ord, "divmod": divmod, "pow": pow}
SAFE_NODES = (ast.Expression, ast.BoolOp, ast.BinOp, ast.UnaryOp, ast.Compare, ast.Call, ast.Constant, ast.Name,
              ast.Load, ast.Store, ast.Tuple, ast.List, ast.Set, ast.Dict, ast.Subscript, ast.Slice, ast.IfExp,
              ast.GeneratorExp, ast.ListComp, ast.SetComp, ast.comprehension, ast.keyword,
              ast.And, ast.Or, ast.Not, ast.USub, ast.UAdd, ast.Add, ast.Sub, ast.Mult, ast.Div, ast.FloorDiv,
              ast.Mod, ast.Pow, ast.Eq, ast.NotEq, ast.Lt, ast.LtE, ast.Gt, ast.GtE, ast.In, ast.NotIn, ast.Is,
              ast.IsNot, ast.BitAnd, ast.BitOr, ast.BitXor, ast.Invert, ast.LShift, ast.RShift)


def check_expr(expr, ans):
    tree = ast.parse(expr, mode="eval")
    for node in ast.walk(tree):
        if not isinstance(node, SAFE_NODES):
            raise ValueError(f"disallowed syntax {type(node).__name__}")
        if isinstance(node, ast.Name) and node.id.startswith("_"):
            raise ValueError("disallowed name")
    if not any(isinstance(n, ast.Name) and n.id == "ans" for n in ast.walk(tree)):
        raise ValueError("a check must test the keyed option `ans`")
    env = dict(SAFE_FUNCS)
    env["ans"] = ans
    env["__builtins__"] = {}
    # names go in globals so that comprehensions (their own scope) can see them
    return eval(compile(tree, "<check>", "eval"), env)  # noqa: S307 - AST-whitelisted, no builtins


# ---------- sections ----------
def load_ids():
    curr = json.load(open(os.path.join(ROOT, "data", "curriculum_graph.json"), encoding="utf-8"))
    skills = {n["id"]: n["d"] for n in curr["nodes"]}
    cat = json.load(open(os.path.join(ROOT, "docs", "algo_catalogue.json"), encoding="utf-8"))
    labs = {a["id"] for a in cat["algorithms"]}
    return curr, skills, labs


def check_coding(items, skills, labs, run, timeout, stats):
    if not isinstance(items, list):
        return err("coding: must be a list")
    ids, titles = Counter(), Counter()
    diffs, pats = Counter(), Counter()
    jobs = []
    for i, c in enumerate(items):
        where = f"coding[{i}] {c.get('id', '?')}"
        for k in ("id", "title", "skill", "difficulty", "pattern", "prompt", "approach", "complexity"):
            if not nonempty_str(c.get(k)):
                err(f"{where}: `{k}` must be a non-empty string")
        ids[c.get("id")] += 1
        titles[(c.get("title") or "").lower()] += 1
        if c.get("skill") not in skills:
            err(f"{where}: unknown skill {c.get('skill')!r}")
        if c.get("difficulty") not in DIFF:
            err(f"{where}: difficulty {c.get('difficulty')!r} not in {sorted(DIFF)}")
        diffs[c.get("difficulty")] += 1
        if c.get("pattern") not in PATTERNS:
            err(f"{where}: pattern {c.get('pattern')!r} not in {sorted(PATTERNS)}")
        pats[c.get("pattern")] += 1
        lab = c.get("lab", "missing")
        if lab == "missing":
            err(f"{where}: `lab` is required (an algorithm id or null)")
        elif lab is not None and lab not in labs:
            err(f"{where}: lab {lab!r} is not in docs/algo_catalogue.json")
        ex = c.get("examples")
        if not (isinstance(ex, list) and ex and all(isinstance(e, dict) and nonempty_str(e.get("in"))
                                                     and isinstance(e.get("out"), str) and e.get("out") != ""
                                                     and "\n" not in e.get("out") for e in ex)):
            err(f"{where}: examples must be a non-empty list of {{in, out}} with single-line string outs")
            ex = []
        if not str_list(c.get("hints"), 2):
            err(f"{where}: at least 2 hints")
        if not str_list(c.get("followups"), 1):
            err(f"{where}: at least 1 followup")
        ap = c.get("approach") or ""
        if len(re.findall(r"\w+", ap)) < 60:
            err(f"{where}: approach is too short to walk from brute force to optimal")
        if not re.search(r"brute", ap, re.I):
            err(f"{where}: approach must start from the brute-force idea")
        if not re.search(r"\bO\(", c.get("complexity") or ""):
            err(f"{where}: complexity must state O(...) bounds")
        code = c.get("code") or {}
        src = code.get("src") or ""
        if code.get("lang") != "python":
            err(f"{where}: code.lang must be 'python'")
        if not re.search(r"^def solve\(", src, re.M):
            err(f"{where}: code must define solve(...) at top level")
        if "__main__" not in src:
            err(f"{where}: code needs a __main__ block that prints the examples")
        brand(where, json.dumps(c, ensure_ascii=False))
        if src and ex:
            jobs.append((where, src, "\n".join(e["out"] for e in ex)))
    for k, n in ids.items():
        if n > 1:
            err(f"coding: duplicate id {k!r}")
    for k, n in titles.items():
        if n > 1:
            err(f"coding: duplicate title {k!r}")
    if len(items) != 80:
        err(f"coding: {len(items)} problems (need 80)")
    for d, want in DIFF_TARGET.items():
        if abs(diffs[d] - want) > 3:
            err(f"coding: {diffs[d]} {d} problems (target about {want}, +/-3)")
    for p in sorted(PATTERNS - set(pats)):
        err(f"coding: no problem covers the {p!r} pattern")
    stats["coding"] = f"{len(items)} problems {dict(diffs)}; patterns {dict(sorted(pats.items()))}"
    if run and jobs:
        with ThreadPoolExecutor(max_workers=max(2, os.cpu_count() or 2)) as ex:
            res = list(ex.map(lambda j: run_python(j[1], timeout), jobs))
        ok = 0
        for (where, _, want), (out, e) in zip(jobs, res):
            if e:
                err(f"{where}: solution failed: {e}")
            elif norm(out) != norm(want):
                err(f"{where}: printed {norm(out)!r}, examples say {want!r}")
            else:
                ok += 1
        stats["coding"] += f"; executed {ok}/{len(jobs)} solutions, outputs match"


def check_concept(items, curr, stats):
    if not isinstance(items, list):
        return err("concept: must be a list")
    per, seen = Counter(), Counter()
    skills = {n["id"] for n in curr["nodes"]}
    for i, c in enumerate(items):
        where = f"concept[{i}] {c.get('skill')}"
        if c.get("skill") not in skills:
            err(f"{where}: unknown skill")
        if not nonempty_str(c.get("q")) or not nonempty_str(c.get("a")):
            err(f"{where}: q and a must be non-empty")
            continue
        if len(re.findall(r"\w+", c["a"])) < 25:
            err(f"{where}: model answer under 25 words: {c['q']!r}")
        per[c.get("skill")] += 1
        seen[re.sub(r"\W+", " ", c["q"].lower()).strip()] += 1
        brand(where, c["q"] + " " + c["a"])
    for s in skills:
        if per[s] != 6:
            err(f"concept: skill {s} has {per[s]} questions (need 6)")
    for q, n in seen.items():
        if n > 1:
            err(f"concept: duplicate question {q!r}")
    stats["concept"] = f"{len(items)} questions over {len(per)} skills"


def check_aptitude(items, stats):
    if not isinstance(items, list):
        return err("aptitude: must be a list")
    ids, pos, longest, checked, topics = Counter(), [0, 0, 0, 0], 0, 0, Counter()
    all_topics = APT_TOPICS["quant"] | APT_TOPICS["logic"]
    for i, a in enumerate(items):
        where = f"aptitude[{i}] {a.get('id', '?')}"
        for k in ("id", "topic", "q", "why"):
            if not nonempty_str(a.get(k)):
                err(f"{where}: `{k}` must be a non-empty string")
        ids[a.get("id")] += 1
        topics[a.get("topic")] += 1
        if a.get("topic") not in all_topics:
            err(f"{where}: topic {a.get('topic')!r} not in {sorted(all_topics)}")
        opts = a.get("options")
        if not (isinstance(opts, list) and len(opts) == 4 and all(nonempty_str(o) for o in opts)):
            err(f"{where}: options must be 4 non-empty strings")
            continue
        if len({o.strip().lower() for o in opts}) != 4:
            err(f"{where}: options must be distinct")
        ans = a.get("answer")
        if not (isinstance(ans, int) and not isinstance(ans, bool) and 0 <= ans <= 3):
            err(f"{where}: answer must be 0-3")
            continue
        pos[ans] += 1
        if all(len(opts[ans]) > len(o) for j, o in enumerate(opts) if j != ans):
            longest += 1
        if "check" in a:
            try:
                if check_expr(a["check"], opts[ans]) is not True:
                    err(f"{where}: check {a['check']!r} is not True for the keyed option {opts[ans]!r}")
                else:
                    checked += 1
                for j, o in enumerate(opts):
                    if j != ans:
                        try:
                            hit = check_expr(a["check"], o) is True
                        except Exception:  # noqa: BLE001 - a distractor that breaks the check does not satisfy it
                            hit = False
                        if hit:
                            err(f"{where}: check is also True for distractor {o!r}; it must single out the key")
            except Exception as e:  # noqa: BLE001
                err(f"{where}: check {a.get('check')!r} failed: {e}")
        elif a.get("topic") in APT_TOPICS["quant"]:
            err(f"{where}: quantitative items must carry a `check` expression")
        brand(where, json.dumps(a, ensure_ascii=False))
    for k, n in ids.items():
        if n > 1:
            err(f"aptitude: duplicate id {k!r}")
    n = len(items)
    if n != 120:
        err(f"aptitude: {n} questions (need 120)")
    if n and max(pos) > 0.35 * n:
        err(f"aptitude: answer positions {pos} put more than 35% at one position")
    if n and longest > 0.35 * n:
        err(f"aptitude: the right answer is the longest option in {longest}/{n} (limit 35%)")
    quant = sum(v for k, v in topics.items() if k in APT_TOPICS["quant"])
    logic = sum(v for k, v in topics.items() if k in APT_TOPICS["logic"])
    if n and (quant < 0.4 * n or logic < 0.3 * n):
        err(f"aptitude: mix is {quant} quantitative / {logic} logical; need at least 40% / 30%")
    stats["aptitude"] = (f"{n} questions ({quant} quantitative, {logic} logical/DI); positions {pos}; "
                         f"longest-is-right {longest}/{n}; checks passed {checked}")


def check_behavioural(items, stats):
    if not isinstance(items, list):
        return err("behavioural: must be a list")
    kinds, seen = Counter(), Counter()
    for i, b in enumerate(items):
        where = f"behavioural[{i}]"
        if not nonempty_str(b.get("q")) or not nonempty_str(b.get("how")):
            err(f"{where}: q and how must be non-empty")
            continue
        kind = b.get("kind", "behavioural")
        if kind not in ("behavioural", "guidance"):
            err(f"{where}: kind must be behavioural or guidance")
        kinds[kind] += 1
        seen[b["q"].strip().lower()] += 1
        if len(re.findall(r"\w+", b["how"])) < 80:
            err(f"{where}: `how` is under 80 words")
        if kind == "behavioural" and not re.search(r"sample", b["how"], re.I):
            err(f"{where}: `how` needs a short sample answer")
        brand(where, b["q"] + " " + b["how"])
    for q, n in seen.items():
        if n > 1:
            err(f"behavioural: duplicate question {q!r}")
    if kinds["behavioural"] < 20:
        err(f"behavioural: {kinds['behavioural']} behavioural questions (need 20)")
    blob = " ".join(b.get("q", "") for b in items if b.get("kind") == "guidance").lower()
    for need in ("resume", "yourself", "project"):
        if need not in blob:
            err(f"behavioural: no guidance entry about {need!r}")
    stats["behavioural"] = f"{kinds['behavioural']} behavioural questions + {kinds['guidance']} guidance entries"


def check_projects(doc, curr, skills, stats):
    items = doc.get("projects") if isinstance(doc, dict) else None
    if not isinstance(items, list):
        return err("projects.json: needs a `projects` list")
    doms = [d["id"] for d in curr["domains"]]
    ids, slots = Counter(), Counter()
    nms = 0
    for i, p in enumerate(items):
        where = f"projects[{i}] {p.get('id', '?')}"
        for k in ("id", "domain", "title", "level", "summary"):
            if not nonempty_str(p.get(k)):
                err(f"{where}: `{k}` must be a non-empty string")
        ids[p.get("id")] += 1
        if p.get("domain") not in doms:
            err(f"{where}: unknown domain {p.get('domain')!r}")
        if p.get("level") not in LEVELS:
            err(f"{where}: level must be one of {LEVELS}")
        slots[(p.get("domain"), p.get("level"))] += 1
        sk = p.get("skills")
        if not str_list(sk, 1):
            err(f"{where}: skills must be a non-empty list")
        else:
            bad = [s for s in sk if s not in skills]
            if bad:
                err(f"{where}: unknown skills {bad}")
            if not any(skills.get(s) == p.get("domain") for s in sk):
                err(f"{where}: no listed skill belongs to domain {p.get('domain')}")
        ms = p.get("milestones")
        if not (isinstance(ms, list) and 4 <= len(ms) <= 6):
            err(f"{where}: needs 4-6 milestones")
            ms = ms if isinstance(ms, list) else []
        for j, m in enumerate(ms):
            if not (isinstance(m, dict) and nonempty_str(m.get("title")) and str_list(m.get("tasks"), 1)
                    and nonempty_str(m.get("check"))):
                err(f"{where}: milestone {j} needs title, tasks and check")
        nms += len(ms)
        if not str_list(p.get("stretch"), 1):
            err(f"{where}: stretch must be a non-empty list")
        if not str_list(p.get("rubric"), 3):
            err(f"{where}: rubric needs at least 3 criteria")
        brand(where, json.dumps(p, ensure_ascii=False))
    for k, n in ids.items():
        if n > 1:
            err(f"projects: duplicate id {k!r}")
    for d in doms:
        for lv in LEVELS:
            if slots[(d, lv)] != 1:
                err(f"projects: domain {d} has {slots[(d, lv)]} {lv} projects (need exactly 1)")
    if len(items) != 24:
        err(f"projects: {len(items)} projects (need 24)")
    stats["projects"] = f"{len(items)} projects, {nms} milestones"


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--no-run", action="store_true", help="skip executing coding solutions")
    ap.add_argument("--only", choices=["coding", "concept", "aptitude", "behavioural", "projects"])
    ap.add_argument("--timeout", type=float, default=15)
    a = ap.parse_args()
    curr, skills, labs = load_ids()
    stats = {}
    want = lambda s: a.only in (None, s)  # noqa: E731
    if a.only != "projects":
        p = os.path.join(ROOT, "data", "interview.json")
        if not os.path.exists(p):
            err("data/interview.json is missing")
        else:
            doc = json.load(open(p, encoding="utf-8"))
            extra = set(doc) - {"coding", "concept", "aptitude", "behavioural"}
            if extra:
                err(f"interview.json: unknown sections {sorted(extra)}")
            if want("coding"):
                check_coding(doc.get("coding"), skills, labs, not a.no_run, a.timeout, stats)
            if want("concept"):
                check_concept(doc.get("concept"), curr, stats)
            if want("aptitude"):
                check_aptitude(doc.get("aptitude"), stats)
            if want("behavioural"):
                check_behavioural(doc.get("behavioural"), stats)
    if want("projects"):
        p = os.path.join(ROOT, "data", "projects.json")
        if not os.path.exists(p):
            err("data/projects.json is missing")
        else:
            check_projects(json.load(open(p, encoding="utf-8")), curr, skills, stats)
    for k, v in stats.items():
        print(f"{k}: {v}")
    if errors:
        for e in errors[:200]:
            print("FAIL", e)
        if len(errors) > 200:
            print(f"... and {len(errors) - 200} more")
        print(f"{len(errors)} error(s)")
        sys.exit(1)
    print("PASS")


if __name__ == "__main__":
    main()

#!/usr/bin/env python3
"""Gate for the aptitude bank data/aptitude/<part>.json (docs/TESTS_BRIEF.md section 2).

Usage:
  python3 tools/verify_aptitude.py                    # every data/aptitude/<part>.json present, full counts
  python3 tools/verify_aptitude.py quant              # only quant.json (the others still feed ids/near-duplicates)
  python3 tools/verify_aptitude.py logical --partial  # a part still being written (fewer than its target)
  python3 tools/verify_aptitude.py /tmp/x/quant.json  # a file elsewhere; the part is the file's base name
Options: --dir DIR (where <part>.json files live), --require-all (a missing part is an error),
         --timeout SECONDS (per `check` expression, default 3).

Each file is {"items": [...]} with exactly 200 (quant) / 90 (logical) / 90 (verbal) items (--partial: 1..target),
and every check below must pass:
- Schema, exactly the brief's keys: id, section, topic, difficulty, q, options, answer, why, check (required; a
  string or null), plus optional passage and passage_id. No other keys.
- id: a lowercase slug, unique across every data/aptitude file and the 120 aptitude items of data/interview.json.
- section equals the file's part (quant.json -> "quant"); topic a lowercase slug; difficulty easy|medium|hard.
- options: 4 distinct non-empty strings; answer an int 0-3; `why` a fully worked explanation (at least 15 words;
  in quant it shows the working with numbers and an `=` or arithmetic sign).
- check: every quant item carries one. A check is a Python expression evaluated in a restricted namespace (an AST
  whitelist, no builtins beyond a safe list, only the math, fractions and itertools modules plus a few str and
  Fraction methods such as split, index, numerator; a timeout per
  expression in a separate python3 -I process). Two forms, as in tools/verify_interview.py:
    * a predicate over `ans` (the keyed option's text; `num(ans)` is its first number): it must be True for the
      key and not True for any distractor (`nums(ans)` lists every number in it, e.g. '7 : 3' -> [7, 3]);
    * a value with no `ans`: it independently computes the answer, which must equal the keyed option's value
      (`num(option)` for numbers, Fraction-exact or isclose for floats; text equality for strings) and must not
      equal any distractor's.
  A quant check must compute something (an arithmetic operation, a function call other than num/str, or a
  comprehension), not merely restate the key.
- Balance per file (when it has at least 20 items): no answer position holds more than 35%; the right answer is
  the strictly longest option in at most 35%; difficulty mix 30 / 45 / 25 easy / medium / hard within 7 points.
- Passages: a passage_id is used by at least 2 items, at least one of them carries the `passage` text, every item
  that carries text for that id carries the same text, and the id lives in one file only; a `passage` without a
  passage_id belongs to its one item.
- Near-duplicates: difflib ratio < 0.85 between any two new items and between every new item and the 120 existing
  ones, on the question text (plus the options when the question is shorter than 60 characters, plus the passage
  when the two items read different passages).
- Brand neutrality: the lists of tools/verify_guides.py and tools/verify_interview.py plus exam bodies and
  test-prep sites and books.
Prints a summary per file and PASS or FAIL.
"""
import argparse
import ast
import difflib
import json
import os
import re
import select
import subprocess
import sys
import time
from collections import Counter, defaultdict

ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
sys.dont_write_bytecode = True

from verify_interview import BRAND, EXTRA_BRAND  # noqa: E402  (the shared banned-name lists)

PREP_BRAND = re.compile(r"\b(IndiaBix|Indiabix|PrepInsta|Prepinsta|Testbook|Unacademy|BYJU'?S|Byju'?s|Gradeup|"
                        r"Freshersworld|Hitbullseye|Career Launcher|AMCAT|eLitmus|CoCubes|Mettl|SHL|NQT|UPSC|SSC|"
                        r"IBPS|CAT exam|GMAT|GRE|SAT exam|TOEFL|IELTS|Aggarwal|Arun Sharma|Magoosh|Kaplan|"
                        r"Princeton Review|Manhattan Prep|Khan Academy)\b")

PARTS = {"quant": 200, "logical": 90, "verbal": 90}
DIFF_TARGET = {"easy": 30, "medium": 45, "hard": 25}
DIFF_TOL = 7
MAX_SHARE = 0.35
MIN_BALANCE_N = 20
SIM = 0.85
SHORT_Q = 60
MIN_WHY_WORDS = 15
REQUIRED = ("id", "section", "topic", "difficulty", "q", "options", "answer", "why", "check")
OPTIONAL = ("passage", "passage_id")
SLUG = re.compile(r"^[a-z0-9]+(?:-[a-z0-9]+)*$")

# ---------- the restricted evaluator (runs in a child process: python3 -I tools/verify_aptitude.py --worker) ----------
SAFE_NODES = (ast.Expression, ast.BoolOp, ast.BinOp, ast.UnaryOp, ast.Compare, ast.Call, ast.Constant, ast.Name,
              ast.Load, ast.Store, ast.Tuple, ast.List, ast.Set, ast.Dict, ast.Subscript, ast.Slice, ast.IfExp,
              ast.GeneratorExp, ast.ListComp, ast.SetComp, ast.DictComp, ast.comprehension, ast.keyword,
              ast.Attribute, ast.And, ast.Or, ast.Not, ast.USub, ast.UAdd, ast.Add, ast.Sub, ast.Mult, ast.Div,
              ast.FloorDiv, ast.Mod, ast.Pow, ast.Eq, ast.NotEq, ast.Lt, ast.LtE, ast.Gt, ast.GtE, ast.In, ast.NotIn,
              ast.Is, ast.IsNot, ast.BitAnd, ast.BitOr, ast.BitXor, ast.Invert, ast.LShift, ast.RShift)
MODULES = ("math", "itertools", "fractions")
VALUE_ATTRS = {"split", "strip", "lower", "upper", "replace", "startswith", "endswith", "count", "index", "find",
               "isdigit", "join", "numerator", "denominator", "limit_denominator"}
TRIVIAL_CALLS = {"num", "str"}


def parse_check(expr):
    """-> (tree, uses_ans, computes) or raises ValueError for anything outside the whitelist"""
    tree = ast.parse(expr, mode="eval")
    for node in ast.walk(tree):
        if not isinstance(node, SAFE_NODES):
            raise ValueError(f"disallowed syntax {type(node).__name__}")
        if isinstance(node, ast.Name) and node.id.startswith("_"):
            raise ValueError(f"disallowed name {node.id}")
        if isinstance(node, ast.Attribute):
            recv = node.value.id if isinstance(node.value, ast.Name) else None
            ok = (recv in ("math", "itertools") or (recv == "fractions" and node.attr == "Fraction")
                  or (recv not in MODULES and node.attr in VALUE_ATTRS))
            if node.attr.startswith("_") or not ok:
                raise ValueError(f"attribute .{node.attr} is not allowed (math.x, itertools.x, fractions.Fraction "
                                 f"or a value method: {', '.join(sorted(VALUE_ATTRS))})")
    names = {n.id for n in ast.walk(tree) if isinstance(n, ast.Name)}
    computes = any(isinstance(n, (ast.BinOp, ast.GeneratorExp, ast.ListComp, ast.SetComp, ast.DictComp))
                   or (isinstance(n, ast.Call) and not (isinstance(n.func, ast.Name) and n.func.id in TRIVIAL_CALLS))
                   for n in ast.walk(tree))
    return tree, "ans" in names, computes


def _worker():
    """Evaluate one job per stdin line: {"k": key, "expr": str, "opts": [4 str]} -> one JSON line per job."""
    import itertools
    import math
    import fractions
    import signal
    from fractions import Fraction
    from verify_interview import num

    def nums(s):
        """every number in a text, in order: '7 : 3' -> [7, 3]"""
        out = []
        for m in re.finditer(r"-?\d[\d,]*(?:\.\d+)?(?:\s*/\s*\d+)?", str(s)):
            out.append(num(m.group(0)))
        return out

    def on_alarm(*_):
        raise TimeoutError("timed out")
    signal.signal(signal.SIGALRM, on_alarm)
    per = float(os.environ.get("APT_TIMEOUT", "3"))
    safe = {"abs": abs, "min": min, "max": max, "sum": sum, "len": len, "range": range, "round": round, "int": int,
            "float": float, "str": str, "sorted": sorted, "set": set, "list": list, "tuple": tuple, "dict": dict,
            "all": all, "any": any, "zip": zip, "enumerate": enumerate, "reversed": reversed, "map": map,
            "filter": filter, "divmod": divmod, "pow": pow, "chr": chr, "ord": ord, "bool": bool, "True": True,
            "False": False, "None": None, "Fraction": Fraction, "num": num, "nums": nums, "math": math, "itertools": itertools,
            "fractions": fractions, "comb": math.comb, "perm": math.perm, "factorial": math.factorial,
            "gcd": math.gcd, "lcm": math.lcm, "sqrt": math.sqrt, "isqrt": math.isqrt, "isclose": math.isclose,
            "floor": math.floor, "ceil": math.ceil, "pi": math.pi, "log": math.log,
            "permutations": itertools.permutations, "combinations": itertools.combinations,
            "product": itertools.product}

    def ev(code, ans):
        env = dict(safe)
        env["__builtins__"] = {}
        if ans is not None:
            env["ans"] = ans
        signal.setitimer(signal.ITIMER_REAL, per)
        try:
            return eval(code, env)  # noqa: S307 - AST-whitelisted, no builtins, own process, timeout
        finally:
            signal.setitimer(signal.ITIMER_REAL, 0)

    def same(v, opt):
        if isinstance(v, bool):
            return False
        if isinstance(v, str):
            return v.strip().lower() == opt.strip().lower()
        try:
            n = num(opt)
        except ValueError:
            return False
        if isinstance(v, float) or isinstance(n, float):
            return math.isclose(float(v), float(n), rel_tol=1e-9, abs_tol=1e-9)
        return Fraction(v) == Fraction(n)

    for line in sys.stdin:
        job = json.loads(line)
        out = {"k": job["k"], "res": None, "err": None, "value": None}
        try:
            tree, uses_ans, _ = parse_check(job["expr"])
            code = compile(tree, "<check>", "eval")
            if uses_ans:
                res = []
                for o in job["opts"]:
                    try:
                        res.append(ev(code, o) is True)
                    except TimeoutError:
                        raise
                    except Exception as e:  # noqa: BLE001 - a distractor that breaks the check does not satisfy it
                        res.append("error: %s" % e)
                out["res"] = res
            else:
                v = ev(code, None)
                if not isinstance(v, (int, float, Fraction, str)) or isinstance(v, bool):
                    raise ValueError(f"a value check must give a number or a string, got {type(v).__name__}")
                out["value"] = str(v)
                out["res"] = [same(v, o) for o in job["opts"]]
        except Exception as e:  # noqa: BLE001
            out["err"] = f"{type(e).__name__}: {e}"
        sys.stdout.write(json.dumps(out) + "\n")
        sys.stdout.flush()


def run_checks(jobs, timeout):
    """Run every check in a child python3 -I; a job that hangs past its deadline is reported and the child restarted."""
    results, todo = {}, list(jobs)
    env = {"PATH": os.environ.get("PATH", "/usr/bin:/bin"), "APT_TIMEOUT": str(timeout), "PYTHONHASHSEED": "0",
           "LC_ALL": "C.UTF-8", "PYTHONIOENCODING": "utf-8"}
    while todo:
        p = subprocess.Popen([sys.executable, "-I", os.path.abspath(__file__), "--worker"], stdin=subprocess.PIPE,
                             stdout=subprocess.PIPE, stderr=subprocess.DEVNULL, text=True, env=env,
                             cwd=os.path.dirname(os.path.abspath(__file__)))
        # -I drops the script dir from sys.path; the worker re-adds it below before importing verify_interview
        pending = list(todo)
        for j in pending:
            p.stdin.write(json.dumps(j) + "\n")
        p.stdin.close()
        done_here = 0
        buf = ""
        deadline = time.monotonic() + timeout * 4 + 5
        while done_here < len(pending):
            left = deadline - time.monotonic()
            r, _, _ = select.select([p.stdout], [], [], max(0.0, left))
            if not r:
                break
            line = p.stdout.readline()
            if not line:
                break
            buf = line
            out = json.loads(buf)
            results[out["k"]] = out
            done_here += 1
            deadline = time.monotonic() + timeout * 4 + 5
        if done_here < len(pending):
            stuck = pending[done_here]
            results[stuck["k"]] = {"k": stuck["k"], "res": None, "value": None,
                                   "err": f"did not finish within {timeout}s (killed)"}
            p.kill()
            todo = pending[done_here + 1:]
        else:
            todo = []
        p.wait()
    return results


# ---------- helpers ----------
def nonempty_str(x):
    return isinstance(x, str) and x.strip() != ""


def words(s):
    return len(re.findall(r"[A-Za-z0-9']+", s or ""))


def normtxt(s):
    return re.sub(r"\s+", " ", (s or "").lower()).strip()


def items_of(doc):
    if isinstance(doc, dict) and isinstance(doc.get("items"), list):
        return doc["items"]
    return None


def fingerprint(a, with_passage):
    q = normtxt(a.get("q"))
    parts = []
    if with_passage and nonempty_str(a.get("passage")):
        parts.append(normtxt(a["passage"]))
    parts.append(q)
    if len(q) < SHORT_Q and isinstance(a.get("options"), list):
        parts.append(" | ".join(normtxt(str(o)) for o in a["options"]))
    return " || ".join(parts)


def ratio(sm, a, b):
    la, lb = len(a), len(b)
    if la + lb == 0 or 2 * min(la, lb) / (la + lb) < SIM:
        return 0.0
    sm.set_seqs(a, b)
    if sm.real_quick_ratio() < SIM or sm.quick_ratio() < SIM:
        return 0.0
    return sm.ratio()


def main():
    ap = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    ap.add_argument("parts", nargs="*", help="quant | logical | verbal, or paths to <part>.json (default: all present)")
    ap.add_argument("--dir", default=os.path.join(ROOT, "data", "aptitude"))
    ap.add_argument("--partial", action="store_true", help="allow fewer items than the target count")
    ap.add_argument("--require-all", action="store_true", help="a missing part file is an error")
    ap.add_argument("--timeout", type=float, default=3.0, help="seconds per check expression")
    a = ap.parse_args()

    errors = []
    err = errors.append

    # which files: selected (fully checked) and every present one (ids, passages, near-duplicates)
    present = {p: os.path.join(a.dir, p + ".json") for p in PARTS if os.path.exists(os.path.join(a.dir, p + ".json"))}
    if os.path.isdir(a.dir):
        for f in sorted(os.listdir(a.dir)):
            if f.endswith(".json") and f[:-5] not in PARTS:
                err(f"{os.path.join(a.dir, f)}: unknown part (expected {', '.join(p + '.json' for p in PARTS)})")
    selected = {}
    for s in a.parts or list(PARTS):
        if s.endswith(".json") or os.sep in s:
            part = os.path.basename(s)[:-5] if s.endswith(".json") else os.path.basename(s)
            if part not in PARTS:
                err(f"{s}: the file name must be one of {', '.join(p + '.json' for p in PARTS)}")
                continue
            if not os.path.exists(s):
                err(f"{s}: no such file")
                continue
            selected[part] = s
            present[part] = s
        elif s in PARTS:
            if s in present:
                selected[s] = present[s]
            elif a.parts or a.require_all:
                err(f"data/aptitude/{s}.json is missing")
            else:
                print(f"{s}: data/aptitude/{s}.json not present yet (skipped; --require-all makes this an error)")
        else:
            err(f"unknown part {s!r} (expected {', '.join(PARTS)} or a path)")

    loaded = {}
    for part, path in present.items():
        try:
            doc = json.load(open(path, encoding="utf-8"))
        except ValueError as e:
            err(f"{path}: does not parse ({e})")
            continue
        its = items_of(doc)
        if its is None:
            err(f"{path}: must be an object {{\"items\": [...]}}")
            continue
        if isinstance(doc, dict) and set(doc) != {"items"}:
            err(f"{path}: unknown top-level keys {sorted(set(doc) - {'items'})}")
        loaded[part] = [x for x in its if isinstance(x, dict)]
        if len(loaded[part]) != len(its):
            err(f"{path}: every item must be an object")

    try:
        existing = json.load(open(os.path.join(ROOT, "data", "interview.json"), encoding="utf-8")).get("aptitude", [])
    except (OSError, ValueError) as e:
        err(f"data/interview.json: {e}")
        existing = []

    # ids across every source
    owner = Counter()
    for x in existing:
        owner[x.get("id")] += 1
    for part, its in loaded.items():
        for x in its:
            owner[x.get("id")] += 1
    for part in selected:
        for x in loaded.get(part, []):
            if owner[x.get("id")] > 1:
                err(f"{part}: id {x.get('id')!r} is used {owner[x.get('id')]} times across data/aptitude and "
                    f"data/interview.json")

    # passages across every present file
    pid_files = defaultdict(set)
    for part, its in loaded.items():
        for x in its:
            if nonempty_str(x.get("passage_id")):
                pid_files[x["passage_id"]].add(part)

    summaries = {}
    jobs, job_meta = [], {}
    for part in selected:
        its = loaded.get(part)
        if its is None:
            continue
        n = len(its)
        target = PARTS[part]
        if a.partial:
            if not 1 <= n <= target:
                err(f"{part}: {n} items (partial allows 1..{target})")
        elif n != target:
            err(f"{part}: {n} items (need exactly {target}; --partial while writing)")
        pos, longest, diffs, topics = [0, 0, 0, 0], 0, Counter(), Counter()
        pids = defaultdict(list)
        for i, x in enumerate(its):
            where = f"{part}[{i}] {x.get('id', '?')}"
            keys = set(x)
            missing = [k for k in REQUIRED if k not in keys]
            extra = sorted(keys - set(REQUIRED) - set(OPTIONAL))
            if missing:
                err(f"{where}: missing keys {missing}")
            if extra:
                err(f"{where}: unknown keys {extra}")
            if not (nonempty_str(x.get("id")) and SLUG.match(x["id"])):
                err(f"{where}: id must be a lowercase slug")
            if x.get("section") != part:
                err(f"{where}: section {x.get('section')!r} does not match the file ({part!r})")
            if not (nonempty_str(x.get("topic")) and SLUG.match(x["topic"])):
                err(f"{where}: topic must be a lowercase slug")
            topics[x.get("topic")] += 1
            if x.get("difficulty") not in DIFF_TARGET:
                err(f"{where}: difficulty {x.get('difficulty')!r} not in easy|medium|hard")
            diffs[x.get("difficulty")] += 1
            if not nonempty_str(x.get("q")):
                err(f"{where}: q must be a non-empty string")
            why = x.get("why")
            if not nonempty_str(why) or words(why) < MIN_WHY_WORDS:
                err(f"{where}: why must be a fully worked explanation (at least {MIN_WHY_WORDS} words)")
            elif part == "quant" and not (re.search(r"\d", why) and re.search(r"=|×|\*|/|\+|\^|\s[x-]\s", why)):
                err(f"{where}: a quant why must show the working (numbers and arithmetic)")
            # passages
            if "passage" in x and not nonempty_str(x.get("passage")):
                err(f"{where}: passage, when present, must be non-empty text")
            if "passage_id" in x:
                if not (nonempty_str(x.get("passage_id")) and SLUG.match(x["passage_id"])):
                    err(f"{where}: passage_id must be a lowercase slug")
                else:
                    pids[x["passage_id"]].append(x)
            brand_blob = json.dumps(x, ensure_ascii=False)
            for rx in (BRAND, EXTRA_BRAND, PREP_BRAND):
                m = rx.search(brand_blob)
                if m:
                    err(f"{where}: names {m.group(0)!r} (brand neutrality)")
            opts = x.get("options")
            if not (isinstance(opts, list) and len(opts) == 4 and all(nonempty_str(o) for o in opts)):
                err(f"{where}: options must be 4 non-empty strings")
                continue
            if len({normtxt(o) for o in opts}) != 4:
                err(f"{where}: options must be distinct")
            ans = x.get("answer")
            if not (isinstance(ans, int) and not isinstance(ans, bool) and 0 <= ans <= 3):
                err(f"{where}: answer must be an integer 0-3")
                continue
            pos[ans] += 1
            if all(len(opts[ans]) > len(o) for j, o in enumerate(opts) if j != ans):
                longest += 1
            chk = x.get("check")
            if chk is None:
                if part == "quant":
                    err(f"{where}: every quant item must carry a `check` expression")
            elif not nonempty_str(chk):
                err(f"{where}: check must be a Python expression string or null")
            else:
                try:
                    _, _, computes = parse_check(chk)
                except (SyntaxError, ValueError) as e:
                    err(f"{where}: check {chk!r} rejected: {e}")
                    continue
                if part == "quant" and not computes:
                    err(f"{where}: check {chk!r} must compute the answer, not only restate the key")
                k = f"{part}:{i}"
                jobs.append({"k": k, "expr": chk, "opts": opts})
                job_meta[k] = (where, ans, opts, chk)
        for pid, members in pids.items():
            texts = {m["passage"] for m in members if nonempty_str(m.get("passage"))}
            if len(members) < 2:
                err(f"{part}: passage_id {pid!r} is used by one item only (drop the id or share the passage)")
            if not texts:
                err(f"{part}: passage_id {pid!r} has no passage text on any of its items")
            elif len(texts) > 1:
                err(f"{part}: passage_id {pid!r} carries {len(texts)} different passage texts")
            if len(pid_files[pid]) > 1:
                err(f"{part}: passage_id {pid!r} is also used in {sorted(pid_files[pid] - {part})}")
        if n >= MIN_BALANCE_N:
            if max(pos) > MAX_SHARE * n:
                err(f"{part}: answer positions {pos} put more than 35% at one position")
            if longest > MAX_SHARE * n:
                err(f"{part}: the right answer is the strictly longest option in {longest}/{n} (limit 35%)")
            for d, want in DIFF_TARGET.items():
                share = 100.0 * diffs[d] / n
                if abs(share - want) > DIFF_TOL:
                    err(f"{part}: {diffs[d]} {d} items = {share:.0f}% (target {want}% +/- {DIFF_TOL})")
        summaries[part] = {"n": n, "pos": pos, "longest": longest, "diffs": diffs, "topics": topics,
                           "passages": len(pids), "checks": 0, "maxsim": (0.0, None),
                           "balance": n >= MIN_BALANCE_N}

    # run the checks
    if jobs:
        res = run_checks(jobs, a.timeout)
        for k, (where, ans, opts, chk) in job_meta.items():
            r = res.get(k) or {"err": "no result"}
            if r.get("err"):
                err(f"{where}: check {chk!r} failed: {r['err']}")
                continue
            hits = r["res"]
            if hits[ans] is not True:
                extra = f" (it computes {r['value']})" if r.get("value") is not None else ""
                why = f" ({hits[ans]})" if isinstance(hits[ans], str) else ""
                err(f"{where}: check {chk!r} does not single out the keyed option {opts[ans]!r}{extra}{why}")
                continue
            bad = [opts[j] for j, h in enumerate(hits) if j != ans and h is True]
            if bad:
                err(f"{where}: check {chk!r} also matches distractor(s) {bad}")
                continue
            summaries[k.split(":")[0]]["checks"] += 1

    # near-duplicates: selected items against every new item after them and the 120 existing ones
    sm = difflib.SequenceMatcher(None, autojunk=False)
    new = [(part, x) for part in loaded for x in loaded[part]]
    order = {id(x): i for i, (_, x) in enumerate(new)}
    old = [(None, x) for x in existing if isinstance(x, dict)]
    for part in selected:
        for x in loaded.get(part, []):
            i = order[id(x)]
            best = summaries[part]["maxsim"]
            cands = [c for c in new if order[id(c[1])] != i and (c[0] not in selected or order[id(c[1])] > i)] + old
            for _, y in cands:
                same_passage = (nonempty_str(x.get("passage_id")) and x.get("passage_id") == y.get("passage_id"))
                r = ratio(sm, fingerprint(x, not same_passage), fingerprint(y, not same_passage))
                if r > best[0]:
                    best = (r, y.get("id"))
                if r >= SIM:
                    err(f"{part}: {x.get('id')} is a near-duplicate of {y.get('id')} (similarity {r:.2f})")
            summaries[part]["maxsim"] = best

    for part, s in summaries.items():
        n = s["n"]
        d = s["diffs"]
        mix = " / ".join(f"{d[k]} {k} ({100.0 * d[k] / n:.0f}%)" for k in DIFF_TARGET) if n else "-"
        print(f"{part}: {n}/{PARTS[part]} items; difficulty {mix}; positions {s['pos']}; "
              f"longest-is-right {s['longest']}/{n}; checks passed {s['checks']}; passages {s['passages']}"
              + ("" if s["balance"] else " (balance rules skipped under 20 items)"))
        print(f"    topics ({len(s['topics'])}): " + ", ".join(f"{k}={v}" for k, v in sorted(s["topics"].items(),
                                                                                         key=lambda kv: str(kv[0]))))
        r, oid = s["maxsim"]
        print(f"    closest pair similarity {r:.2f}" + (f" (with {oid})" if oid else ""))
    if errors:
        for e in errors[:200]:
            print("FAIL", e)
        if len(errors) > 200:
            print(f"... and {len(errors) - 200} more")
        print(f"FAIL: {len(errors)} error(s)")
        sys.exit(1)
    if not summaries:
        print("PASS (no aptitude files present yet)")
    else:
        print("PASS")


if __name__ == "__main__":
    if len(sys.argv) > 1 and sys.argv[1] == "--worker":
        _worker()
    else:
        main()

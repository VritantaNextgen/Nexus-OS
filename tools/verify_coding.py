#!/usr/bin/env python3
"""Gate for the coding problems and their hidden tests (docs/TESTS_BRIEF.md section 3).

Sources: the `coding` list of data/interview.json and the `problems` list of every data/coding/*.json batch.

Every problem
- schema as in tools/verify_interview.py: id, title, skill (a real skill id), difficulty, pattern, prompt,
  examples [{in, out}], 2+ hints, approach (60+ words, starts from brute force), code {lang: python, src defining a
  top-level solve and a __main__ block}, complexity with O(...), 1+ followups, lab (algorithm id or null);
- ids and titles unique across ALL sources;
- brand neutrality (the lists of tools/verify_interview.py);
- the reference solution is EXECUTED (python3 -I, fresh temp dir, timeout) and must print the examples' `out`
  values, one per line, in order.

Judge fields (required in data/coding batches; in interview.json only when present, or for every problem with
--require-tests)
- signature {name: "solve", params: [...]} matching the parameters of the reference `solve`;
- starter {python: "..."} that parses and defines solve with the same parameters;
- compare: exact | unordered | float | set-of-lists;
- tests: at least 10 [{args: [...one per param], expected}], args/expected strictly JSON-serialisable (no NaN or
  infinity) and with every integer inside +/-(2^53 - 1) so the browser judge reads them exactly; no two tests with
  the same args; the first tests are the examples, in order (str(expected) equals the example's `out`);
- the reference solve is imported (its __main__ block does not run) in a fresh python3 -I process and must pass
  every test under its compare rule within the per-test time budget:
    exact        canonical JSON of the result equals the expected value (1 and 1.0, True and 1 differ);
    unordered    both are lists and are equal after sorting;
    float        numbers within 1e-6 * max(1, |expected|), recursively through lists;
    set-of-lists both are lists of lists and are equal after sorting each inner list and then the outer list.

Reported: problems per source, difficulty mix (batches target about 35/45/20 easy/medium/hard), pattern coverage
across all sources (families under 10 problems are listed), test counts and the slowest test.

Usage: python3 tools/verify_coding.py [--require-tests] [--no-run] [--timeout S] [--test-budget S] [--jobs N]
"""
import argparse
import ast
import glob
import json
import os
import re
import subprocess
import sys
import tempfile
from collections import Counter
from concurrent.futures import ThreadPoolExecutor

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.join(HERE, "..")
sys.path.insert(0, HERE)
sys.dont_write_bytecode = True

import verify_interview as vi  # noqa: E402  (brand lists, schema helpers, the sandboxed runner)

COMPARES = {"exact", "unordered", "float", "set-of-lists"}
PATTERNS = set(vi.PATTERNS) | {"math", "matrix"}
DIFF = ("easy", "medium", "hard")
BATCH_TARGET = {"easy": 35, "medium": 45, "hard": 20}
MIN_TESTS = 10
FAMILY_MIN = 10
JS_SAFE = 2 ** 53 - 1
JUDGE_FIELDS = ("signature", "starter", "compare", "tests")

errors = []


def err(msg):
    errors.append(msg)


# ---------- the judge that runs inside the sandboxed process ----------
JUDGE = r'''
import copy, importlib.util, json, math, sys, time, traceback

try:
    import resource
    resource.setrlimit(resource.RLIMIT_AS, (2 * 1024 ** 3, 2 * 1024 ** 3))
except Exception:
    pass
sys.setrecursionlimit(10000)

sol_path, tests_path, out_path, compare = sys.argv[1:5]


def key(v):
    return json.dumps(v, sort_keys=True)


def floats_equal(g, e):
    if isinstance(e, bool) or isinstance(g, bool):
        return g is e
    if isinstance(e, (int, float)) and isinstance(g, (int, float)):
        return abs(g - e) <= 1e-6 * max(1.0, abs(e))
    if isinstance(e, list) and isinstance(g, list):
        return len(g) == len(e) and all(floats_equal(a, b) for a, b in zip(g, e))
    return key(g) == key(e)


def same(got, expected):
    if compare == "exact":
        return key(got) == key(expected)
    if compare == "float":
        return floats_equal(got, expected)
    if not (isinstance(got, list) and isinstance(expected, list)):
        return False
    if compare == "unordered":
        return sorted(map(key, got)) == sorted(map(key, expected))
    if compare == "set-of-lists":
        if not all(isinstance(x, list) for x in got + expected):
            return False
        inner = lambda v: sorted(key(sorted(x, key=key)) for x in v)  # noqa: E731
        return inner(got) == inner(expected)
    return False


results = []
try:
    spec = importlib.util.spec_from_file_location("solution", sol_path)
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    solve = mod.solve
except Exception:
    results = {"load": traceback.format_exc().strip().splitlines()[-1]}
else:
    tests = json.load(open(tests_path, encoding="utf-8"))
    for i, t in enumerate(tests):
        args = copy.deepcopy(t["args"])
        start = time.perf_counter()
        try:
            got = solve(*args)
            secs = time.perf_counter() - start
            try:
                got = json.loads(json.dumps(got, allow_nan=False))
            except (TypeError, ValueError) as e:
                results.append({"i": i, "ok": False, "secs": secs, "why": "result is not JSON-serialisable: %s" % e})
                continue
            ok = same(got, t["expected"])
            r = {"i": i, "ok": ok, "secs": secs}
            if not ok:
                r["why"] = "got %s" % json.dumps(got)[:200]
            results.append(r)
        except Exception:
            results.append({"i": i, "ok": False, "secs": time.perf_counter() - start,
                            "why": traceback.format_exc().strip().splitlines()[-1]})
with open(out_path, "w", encoding="utf-8") as f:
    json.dump(results, f)
'''


def run_tests(src, tests, compare, timeout):
    """Import the reference solution in a fresh isolated process and judge it. Returns (results, error)."""
    with tempfile.TemporaryDirectory() as tmp:
        paths = {n: os.path.join(tmp, n) for n in ("solution.py", "judge.py", "tests.json", "results.json")}
        with open(paths["solution.py"], "w", encoding="utf-8") as f:
            f.write(src)
        with open(paths["judge.py"], "w", encoding="utf-8") as f:
            f.write(JUDGE)
        with open(paths["tests.json"], "w", encoding="utf-8") as f:
            json.dump(tests, f)
        env = {"PATH": os.environ.get("PATH", "/usr/bin:/bin"), "PYTHONIOENCODING": "utf-8", "LC_ALL": "C.UTF-8",
               "PYTHONHASHSEED": "0", "HOME": tmp}
        try:
            r = subprocess.run([sys.executable, "-I", paths["judge.py"], paths["solution.py"], paths["tests.json"],
                                paths["results.json"], compare], capture_output=True, text=True, encoding="utf-8",
                               errors="replace", timeout=timeout, cwd=tmp, env=env)
        except subprocess.TimeoutExpired:
            return None, f"tests timed out after {timeout}s in total"
        if r.returncode != 0 or not os.path.exists(paths["results.json"]):
            return None, (r.stderr.strip().splitlines() or ["exit %d" % r.returncode])[-1]
        res = json.load(open(paths["results.json"], encoding="utf-8"))
        if isinstance(res, dict):
            return None, f"importing the solution failed: {res.get('load')}"
        return res, None


# ---------- static checks ----------
def solve_params(src, where, what):
    try:
        tree = ast.parse(src)
    except SyntaxError as e:
        err(f"{where}: {what} does not parse: {e.msg} (line {e.lineno})")
        return None
    for node in tree.body:
        if isinstance(node, ast.FunctionDef) and node.name == "solve":
            a = node.args
            if a.vararg or a.kwarg or a.kwonlyargs or a.posonlyargs:
                err(f"{where}: {what} solve must take plain positional parameters")
            return [x.arg for x in a.args], ast.dump(node)
    err(f"{where}: {what} has no top-level def solve(...)")
    return None


def json_problem(v, path="value"):
    """Why v cannot travel to the browser judge exactly, or None."""
    if isinstance(v, bool) or v is None or isinstance(v, str):
        return None
    if isinstance(v, int):
        return None if abs(v) <= JS_SAFE else f"{path} = {v} is outside +/-(2^53 - 1)"
    if isinstance(v, float):
        return None if v == v and v not in (float("inf"), float("-inf")) else f"{path} is not finite"
    if isinstance(v, list):
        for i, x in enumerate(v):
            p = json_problem(x, f"{path}[{i}]")
            if p:
                return p
        return None
    if isinstance(v, dict):
        for k, x in v.items():
            if not isinstance(k, str):
                return f"{path} has a non-string key"
            p = json_problem(x, f"{path}.{k}")
            if p:
                return p
        return None
    return f"{path} has type {type(v).__name__}"


def example_matches(expected, out, compare):
    if str(expected) == out or json.dumps(expected) == out:
        return True
    if compare == "exact":
        return False
    try:
        lit = ast.literal_eval(out)
    except (ValueError, SyntaxError):
        return False
    lit = json.loads(json.dumps(lit))
    k = lambda v: json.dumps(v, sort_keys=True)  # noqa: E731
    if compare == "float":
        return isinstance(lit, (int, float)) and isinstance(expected, (int, float)) and \
            abs(lit - expected) <= 1e-6 * max(1, abs(expected))
    if not (isinstance(lit, list) and isinstance(expected, list)):
        return False
    if compare == "unordered":
        return sorted(map(k, lit)) == sorted(map(k, expected))
    try:
        return sorted(k(sorted(x, key=k)) for x in lit) == sorted(k(sorted(x, key=k)) for x in expected)
    except TypeError:
        return False


def check_problem(c, where, skills, labs, need_judge):
    for k in ("id", "title", "skill", "difficulty", "pattern", "prompt", "approach", "complexity"):
        if not vi.nonempty_str(c.get(k)):
            err(f"{where}: `{k}` must be a non-empty string")
    if c.get("skill") not in skills:
        err(f"{where}: unknown skill {c.get('skill')!r}")
    if c.get("difficulty") not in DIFF:
        err(f"{where}: difficulty {c.get('difficulty')!r} not in {list(DIFF)}")
    if c.get("pattern") not in PATTERNS:
        err(f"{where}: pattern {c.get('pattern')!r} not in {sorted(PATTERNS)}")
    lab = c.get("lab", "missing")
    if lab == "missing":
        err(f"{where}: `lab` is required (an algorithm id or null)")
    elif lab is not None and lab not in labs:
        err(f"{where}: lab {lab!r} is not in docs/algo_catalogue.json")
    ex = c.get("examples")
    if not (isinstance(ex, list) and ex and all(isinstance(e, dict) and vi.nonempty_str(e.get("in"))
                                                 and isinstance(e.get("out"), str) and e.get("out") != ""
                                                 and "\n" not in e.get("out") for e in ex)):
        err(f"{where}: examples must be a non-empty list of {{in, out}} with single-line string outs")
        ex = []
    if not vi.str_list(c.get("hints"), 2):
        err(f"{where}: at least 2 hints")
    if not vi.str_list(c.get("followups"), 1):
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
    if "__main__" not in src:
        err(f"{where}: code needs a __main__ block that prints the examples")
    ref = solve_params(src, where, "code.src") if src else None
    vi.brand(where, json.dumps({k: v for k, v in c.items() if k != "tests"}, ensure_ascii=False))
    errors.extend(vi.errors)          # verify_interview's brand() reports into its own list
    vi.errors.clear()

    has = [k for k in JUDGE_FIELDS if k in c]
    tests_ok = False
    if need_judge or has:
        missing = [k for k in JUDGE_FIELDS if k not in c]
        if missing:
            err(f"{where}: missing judge field(s) {missing}")
        sig = c.get("signature")
        params = None
        if not (isinstance(sig, dict) and sig.get("name") == "solve" and isinstance(sig.get("params"), list)
                and all(isinstance(p, str) and p.isidentifier() for p in sig["params"])
                and len(set(sig["params"])) == len(sig["params"])):
            err(f"{where}: signature must be {{name: 'solve', params: [distinct identifiers]}}")
        else:
            params = sig["params"]
            if ref and ref[0] != params:
                err(f"{where}: signature params {params} differ from the reference solve{tuple(ref[0])}")
        st = c.get("starter")
        if not (isinstance(st, dict) and vi.nonempty_str(st.get("python"))):
            err(f"{where}: starter.python must be a non-empty string")
        else:
            got = solve_params(st["python"], where, "starter.python")
            if got and params is not None and got[0] != params:
                err(f"{where}: starter solve{tuple(got[0])} differs from the signature {params}")
            if got and ref and got[1] == ref[1]:
                err(f"{where}: the starter's solve is the reference solution")
        cmp_ = c.get("compare")
        if cmp_ not in COMPARES:
            err(f"{where}: compare {cmp_!r} not in {sorted(COMPARES)}")
        tests = c.get("tests")
        if not isinstance(tests, list):
            err(f"{where}: tests must be a list")
        else:
            if len(tests) < MIN_TESTS:
                err(f"{where}: {len(tests)} tests (need at least {MIN_TESTS})")
            seen = Counter()
            shape_ok = True
            arity = 0
            for i, t in enumerate(tests):
                tw = f"{where} test {i}"
                if not (isinstance(t, dict) and set(t) == {"args", "expected"} and isinstance(t["args"], list)):
                    err(f"{tw}: must be {{args: [...], expected}} and nothing else")
                    shape_ok = False
                    continue
                if params is not None and len(t["args"]) != len(params):
                    arity += 1
                    shape_ok = False
                why = json_problem(t["args"], "args") or json_problem(t["expected"], "expected")
                if why:
                    err(f"{tw}: {why} (the browser judge needs plain, exact JSON)")
                    shape_ok = False
                if cmp_ in ("unordered", "set-of-lists") and not isinstance(t["expected"], list):
                    err(f"{tw}: compare {cmp_} needs a list as expected")
                if cmp_ == "set-of-lists" and isinstance(t["expected"], list) and \
                        not all(isinstance(x, list) for x in t["expected"]):
                    err(f"{tw}: compare set-of-lists needs a list of lists as expected")
                seen[json.dumps(t["args"], sort_keys=True)] += 1
            if arity:
                err(f"{where}: {arity} test(s) do not pass exactly one arg per param {params}")
            dup = sum(n - 1 for n in seen.values() if n > 1)
            if dup:
                err(f"{where}: {dup} test(s) repeat the args of another test")
            for i, e in enumerate(ex):
                if i >= len(tests) or not isinstance(tests[i], dict) or "expected" not in tests[i]:
                    err(f"{where}: tests must begin with the {len(ex)} examples")
                    break
                if not example_matches(tests[i]["expected"], e["out"], cmp_):
                    err(f"{where}: test {i} should be example {i + 1} (expected {str(tests[i]['expected'])[:80]!r}, "
                        f"example says {e['out'][:80]!r})")
            tests_ok = shape_ok and cmp_ in COMPARES and bool(tests)
    job = None
    if src and (ex or tests_ok):
        job = {"where": where, "src": src, "want": "\n".join(e["out"] for e in ex) if ex else None,
               "tests": c["tests"] if tests_ok else None, "compare": c.get("compare")}
    return job


def run_job(job, timeout, budget):
    out = {"where": job["where"], "errs": [], "max": 0.0, "max_i": None, "passed": 0}
    if job["want"] is not None:
        printed, e = vi.run_python(job["src"], timeout)
        if e:
            out["errs"].append(f"running the solution failed: {e}")
        elif vi.norm(printed) != vi.norm(job["want"]):
            out["errs"].append(f"printed {vi.norm(printed)[:300]!r}, examples say {job['want'][:300]!r}")
    if job["tests"] is not None:
        res, e = run_tests(job["src"], job["tests"], job["compare"], timeout)
        if e:
            out["errs"].append(e)
        else:
            for r in res:
                if r["secs"] > out["max"]:
                    out["max"], out["max_i"] = r["secs"], r["i"]
                if not r["ok"]:
                    out["errs"].append(f"test {r['i']} failed: {r.get('why', '')} (expected "
                                       f"{json.dumps(job['tests'][r['i']]['expected'])[:200]})")
                elif r["secs"] > budget:
                    out["errs"].append(f"test {r['i']} took {r['secs']:.2f}s (budget {budget}s)")
                else:
                    out["passed"] += 1
    return out


def load_sources():
    srcs = []
    p = os.path.join(ROOT, "data", "interview.json")
    if not os.path.exists(p):
        err("data/interview.json is missing")
    else:
        items = json.load(open(p, encoding="utf-8")).get("coding")
        if not isinstance(items, list):
            err("interview.json: `coding` must be a list")
        else:
            srcs.append(("interview.json", items, False))
    for p in sorted(glob.glob(os.path.join(ROOT, "data", "coding", "*.json"))):
        name = "coding/" + os.path.basename(p)
        try:
            doc = json.load(open(p, encoding="utf-8"))
        except ValueError as e:
            err(f"{name}: not valid JSON: {e}")
            continue
        if not (isinstance(doc, dict) and set(doc) == {"problems"} and isinstance(doc["problems"], list)):
            err(f"{name}: must be {{\"problems\": [...]}}")
            continue
        srcs.append((name, doc["problems"], True))
    return srcs


def pct(c, n):
    return " / ".join(f"{d} {c[d]} ({100 * c[d] / n:.0f}%)" for d in DIFF) if n else "none"


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--require-tests", action="store_true",
                    help="every problem, including interview.json's, must carry signature/starter/compare/tests")
    ap.add_argument("--no-run", action="store_true", help="skip executing solutions")
    ap.add_argument("--timeout", type=float, default=90, help="seconds per solution process")
    ap.add_argument("--test-budget", type=float, default=2.0, help="seconds allowed for one test")
    ap.add_argument("--jobs", type=int, default=min(4, os.cpu_count() or 2))
    a = ap.parse_args()
    _, skills, labs = vi.load_ids()
    srcs = load_sources()

    ids, titles = Counter(), Counter()
    pats, diffs_all = Counter(), Counter()
    jobs, report = [], []
    n_tests, judged, without = 0, 0, 0
    for name, items, is_batch in srcs:
        diffs = Counter()
        for i, c in enumerate(items):
            if not isinstance(c, dict):
                err(f"{name}[{i}]: must be an object")
                continue
            where = f"{name}[{i}] {c.get('id', '?')}"
            job = check_problem(c, where, skills, labs, is_batch or a.require_tests)
            if job:
                jobs.append(job)
            ids[c.get("id")] += 1
            titles[(c.get("title") or "").strip().lower()] += 1
            pats[c.get("pattern")] += 1
            diffs[c.get("difficulty")] += 1
            diffs_all[c.get("difficulty")] += 1
            if isinstance(c.get("tests"), list):
                judged += 1
                n_tests += len(c["tests"])
            else:
                without += 1
        report.append(f"{name}: {len(items)} problems; {pct(diffs, len(items))}")
        if is_batch and items:
            off = {d: round(100 * diffs[d] / len(items)) - t for d, t in BATCH_TARGET.items()}
            if any(abs(v) > 5 for v in off.values()):
                report.append(f"  note: {name} is more than 5 points off the 35/45/20 difficulty target")
    for k, n in ids.items():
        if n > 1:
            err(f"coding: id {k!r} is used {n} times across the sources")
    for k, n in titles.items():
        if n > 1:
            err(f"coding: title {k!r} is used {n} times across the sources")
    total = sum(len(items) for _, items, _ in srcs)
    report.append(f"all sources: {total} problems; {pct(diffs_all, total)}")
    report.append("patterns: " + ", ".join(f"{p} {n}" for p, n in sorted(pats.items(), key=lambda kv: (-kv[1], str(kv[0])))))
    thin = sorted(p for p in PATTERNS if pats[p] < FAMILY_MIN)
    report.append(f"pattern families under {FAMILY_MIN}: " + (", ".join(f"{p} ({pats[p]})" for p in thin) or "none"))
    report.append(f"judge: {judged} problems with tests ({n_tests} tests), {without} without"
                  + ("" if a.require_tests else " (allowed until --require-tests)"))

    if not a.no_run and jobs:
        with ThreadPoolExecutor(max_workers=max(1, a.jobs)) as ex:
            results = list(ex.map(lambda j: run_job(j, a.timeout, a.test_budget), jobs))
        passed, slow = 0, (0.0, "")
        ran = sum(1 for j in jobs if j["tests"] is not None)
        printed = sum(1 for j in jobs if j["want"] is not None)
        for r in results:
            for e in r["errs"]:
                err(f"{r['where']}: {e}")
            passed += r["passed"]
            if r["max"] > slow[0]:
                slow = (r["max"], f"{r['where']} test {r['max_i']}")
        report.append(f"executed: {printed} solutions run against their examples, {ran} judged on hidden tests; "
                      f"{passed} tests passed; slowest test {slow[0]:.2f}s ({slow[1]})")

    for line in report:
        print(line)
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

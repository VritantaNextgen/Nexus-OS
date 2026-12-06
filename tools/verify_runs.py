#!/usr/bin/env python3
"""Run every question that carries a "run" record and check the program really prints what it claims.

A code-trace question whose snippet is a complete program records what it prints:
    "run": {"stdout": "3\n5"}
This gate compiles and runs the snippet (C, C++, Java, Python, JavaScript, Bash or SQL) and compares
its standard output with run.stdout, ignoring trailing spaces on each line and trailing blank lines.
SQL runs in SQLite; every row of every statement that returns rows prints as its values joined by
"|", with NULL as an empty string (the sqlite3 shell's default list mode).

Usage: python3 tools/verify_runs.py data/qbank/*.json [--min-share 0.6]
--min-share: the smallest share of code_trace questions (per file set) that must carry a run record.
"""
import argparse
import json
import os
import re
import sqlite3
import subprocess
import sys
import tempfile
from concurrent.futures import ThreadPoolExecutor


def norm(s):
    lines = [l.rstrip() for l in (s or "").replace("\r\n", "\n").split("\n")]
    while lines and not lines[-1]:
        lines.pop()
    return "\n".join(lines)


def run_sql(code):
    con = sqlite3.connect(":memory:", isolation_level=None)  # autocommit: the script's own BEGIN/COMMIT work
    out, buf = [], ""
    for line in code.splitlines(keepends=True):
        buf += line
        if sqlite3.complete_statement(buf):
            cur = con.execute(buf)
            buf = ""
            if cur.description is not None:
                for row in cur.fetchall():
                    out.append("|".join("" if v is None else str(v) for v in row))
    con.close()
    return "\n".join(out)


def run(lang, code):
    """Return (stdout, error)."""
    with tempfile.TemporaryDirectory() as tmp:
        def go(cmd, **kw):
            env = dict(os.environ, PYTHONIOENCODING="utf-8", LC_ALL="C.UTF-8")
            r = subprocess.run(cmd, capture_output=True, text=True, encoding="utf-8", errors="replace", timeout=20, cwd=tmp, env=env, **kw)
            return r
        try:
            if lang == "sql":
                return run_sql(code), None
            if lang == "python":
                p = os.path.join(tmp, "main.py"); open(p, "w").write(code)
                r = go([sys.executable, "-I", p])
            elif lang == "javascript":
                p = os.path.join(tmp, "main.js"); open(p, "w").write(code)
                r = go(["node", p])
            elif lang == "bash":
                p = os.path.join(tmp, "main.sh"); open(p, "w").write(code)
                r = go(["bash", p])
            elif lang in ("c", "cpp"):
                ext, cc = (".c", ["gcc", "-std=c11"]) if lang == "c" else (".cpp", ["g++", "-std=c++17"])
                p = os.path.join(tmp, "main" + ext); open(p, "w").write(code)
                c = go(cc + ["-O0", "-w", "-o", "main", p, "-lm", "-lpthread"])
                if c.returncode:
                    return None, "compile: " + (c.stderr.strip().splitlines() or ["?"])[0][:200]
                r = go(["./main"])
            elif lang == "java":
                m = re.search(r"public\s+(?:final\s+|abstract\s+)?class\s+(\w+)", code)
                name = m.group(1) if m else "Main"
                p = os.path.join(tmp, name + ".java"); open(p, "w").write(code)
                c = go(["javac", "-d", tmp, p])
                if c.returncode:
                    return None, "compile: " + (c.stderr.strip().splitlines() or ["?"])[0][:200]
                r = go(["java", "-cp", tmp, name])
            else:
                return None, f"cannot run language {lang!r}"
            return r.stdout, None
        except subprocess.TimeoutExpired:
            return None, "timed out after 20 s"
        except Exception as e:  # noqa: BLE001
            return None, f"{type(e).__name__}: {e}"[:200]


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("files", nargs="+")
    ap.add_argument("--min-share", type=float, default=0.0)
    a = ap.parse_args()
    qs = [q for f in a.files for q in json.load(open(f, encoding="utf-8"))]
    todo = [q for q in qs if isinstance(q.get("run"), dict)]
    errors = []
    for q in todo:
        if not q.get("code_snippet"):
            errors.append(f"{q['id']}: run record without code")
        if not isinstance(q["run"].get("stdout"), str):
            errors.append(f"{q['id']}: run.stdout must be a string")
    with ThreadPoolExecutor(max_workers=os.cpu_count() or 4) as ex:
        results = list(ex.map(lambda q: run(q.get("code_lang"), q.get("code_snippet") or ""), todo))
    for q, (out, err) in zip(todo, results):
        if err:
            errors.append(f"{q['id']}: {err}")
        elif norm(out) != norm(q["run"].get("stdout")):
            errors.append(f"{q['id']}: prints {norm(out)[:120]!r}, the question claims {norm(q['run'].get('stdout'))[:120]!r}")
    traces = [q for q in qs if q.get("type") == "code_trace"]
    with_run = sum(1 for q in traces if isinstance(q.get("run"), dict))
    share = with_run / len(traces) if traces else 1
    if share < a.min_share:
        errors.append(f"only {with_run}/{len(traces)} code_trace questions carry a run record (need {a.min_share:.0%})")
    print(f"ran {len(todo)} programs; {with_run}/{len(traces)} code_trace questions are checked by running")
    if errors:
        print(f"FAIL ({len(errors)} problems)")
        for e in errors[:100]:
            print(" -", e)
        sys.exit(1)
    print("PASS")


if __name__ == "__main__":
    main()

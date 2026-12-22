"""Unit tests for the Python side of the coding judge (site/app/49-judge.js): the harness that the browser runs in
Pyodide is run here in CPython, in a subprocess, with the same calls the worker makes. Then the JavaScript side
(tools/test_judge.mjs) runs in Node.

  python3 tools/test_judge.py
"""
import json
import os
import re
import subprocess
import sys
import tempfile

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
js = open(os.path.join(ROOT, "site", "app", "49-judge.js"), encoding="utf-8").read()
m = re.search(r"const PYH=`(.*?)`;\n", js, re.S)
assert m and "\\" not in m.group(1) and "${" not in m.group(1), "the Python harness must be a plain template literal"
HARNESS = m.group(1)
DRIVER = HARNESS + r'''
import json as _j, sys as _s
for line in _s.stdin:
    msg = _j.loads(line)
    if msg["op"] == "prep":
        r = __nx_prep(msg["src"], msg["name"])
    else:
        r = __nx_call(_j.dumps(msg["args"]))
    _s.__stdout__.write(r + "\n")
    _s.__stdout__.flush()
'''
fails = []


def check(name, ok, detail=""):
    print(("PASS " if ok else "FAIL ") + name + (f"  ({detail})" if detail else ""))
    if not ok:
        fails.append(name)


def session(msgs):
    with tempfile.TemporaryDirectory() as d:
        f = os.path.join(d, "driver.py")
        open(f, "w", encoding="utf-8").write(DRIVER)
        r = subprocess.run([sys.executable, "-I", f], input="".join(json.dumps(x) + "\n" for x in msgs),
                           capture_output=True, text=True, timeout=30, cwd=d)
        if r.returncode:
            print(r.stderr)
        return [json.loads(x) for x in r.stdout.splitlines()]


r = session([
    {"op": "prep", "src": "def solve(nums, target):\n    seen = {}\n    for i, x in enumerate(nums):\n        if target - x in seen:\n            return (seen[target - x], i)\n        seen[x] = i\n\nif __name__ == '__main__':\n    print('main block ran')\n", "name": "solve"},
    {"op": "test", "args": [[2, 7, 11, 15], 9]},
    {"op": "test", "args": [[3, 3], 6]},
])
check("prep accepts a solution and skips its __main__ block", r[0] == {"ok": True})
check("a tuple comes back as a list", r[1]["ok"] and r[1]["got"] == [0, 1] and "out" not in r[1], str(r[1]))
check("each call is timed", isinstance(r[2].get("ms"), (int, float)))
r = session([
    {"op": "prep", "src": "def solve(a):\n    print('debug', a)\n    return {a, a + 1}, {'k': 1.5}, None\n", "name": "solve"},
    {"op": "test", "args": [1]},
])
check("sets become sorted lists, prints are captured", r[1]["got"] == [[1, 2], {"k": 1.5}, None] and r[1]["out"] == "debug 1\n", str(r[1]))
r = session([{"op": "prep", "src": "def solve(a):\n  return a +\n", "name": "solve"}])
check("a syntax error fails prep with its line", not r[0]["ok"] and r[0]["err"].startswith("SyntaxError") and r[0]["line"] == 2, str(r[0]))
r = session([{"op": "prep", "src": "def other():\n    pass\n", "name": "solve"}])
check("a missing solve says so", not r[0]["ok"] and "No function called solve" in r[0]["err"])
r = session([{"op": "prep", "src": "x = 1 / 0\n", "name": "solve"}])
check("an error at the top level fails prep", not r[0]["ok"] and "ZeroDivisionError" in r[0]["err"] and r[0]["line"] == 1, str(r[0]))
r = session([
    {"op": "prep", "src": "def solve(xs):\n    return xs[10]\n", "name": "solve"},
    {"op": "test", "args": [[1, 2]]},
])
check("a runtime error names the exception and the line", not r[1]["ok"] and r[1]["err"].startswith("IndexError") and r[1]["line"] == 2, str(r[1]))
r = session([
    {"op": "prep", "src": "def solve(n):\n    return solve(n + 1)\n", "name": "solve"},
    {"op": "test", "args": [0]},
])
check("runaway recursion is reported plainly", not r[1]["ok"] and r[1]["err"].startswith("RecursionError"), str(r[1]))
r = session([
    {"op": "prep", "src": "def solve(xs):\n    xs.append(99)\n    return float('inf'), object\n", "name": "solve"},
    {"op": "test", "args": [[1]]},
    {"op": "test", "args": [[1]]},
])
check("args are fresh per test; inf and objects become strings", r[1]["got"][0] == "inf" and isinstance(r[1]["got"][1], str) and r[2]["ok"], str(r[1]))
r = session([
    {"op": "prep", "src": "import sys\ndef solve():\n    sys.exit(3)\n", "name": "solve"},
    {"op": "test", "args": []},
])
check("sys.exit inside solve is an error, not the end of the worker", not r[1]["ok"] and "SystemExit" in r[1]["err"], str(r[1]))
print(f"{len(fails)} failed (Python harness)")
rc = subprocess.run(["node", os.path.join(ROOT, "tools", "test_judge.mjs")]).returncode
sys.exit(1 if fails or rc else 0)

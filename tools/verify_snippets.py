#!/usr/bin/env python3
"""Verify data/snippets.json: structure, and that every program prints its recorded `expect`.

Run:  python3 tools/verify_snippets.py [skill.id ...]
Checks per skill: fields and language, js under node with Node-only globals removed (async-function
wrapper, console.log captured), sql statement by statement in sqlite3, py with python3 (run under two
hash seeds), line length <= 100, 15-45 lines, determinism lint, no institution / exam-board names.
`expect` is compared after stripping trailing newlines (it is stored without a final newline).
"""
import json, os, re, sqlite3, subprocess, sys, tempfile, time

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
GRAPH = os.path.join(ROOT, "data", "curriculum_graph.json")
SNIPS = os.path.join(ROOT, "data", "snippets.json")
PY_PREFIXES = ("prog.", "dsa.", "auto.")
TIME_LIMIT = 1.0  # seconds of program run time

JS_RUNNER = r"""
const fs = require('fs');
const code = fs.readFileSync(process.argv[2], 'utf8');
const writeOut = process.stdout.write.bind(process.stdout);
const writeErr = process.stderr.write.bind(process.stderr);
const exit = process.exit.bind(process);
const now = () => performance.now();
const AsyncFunction = Object.getPrototypeOf(async function () {}).constructor;
const lines = [];
let finished = false;
const PLAIN = ['string', 'number', 'boolean', 'bigint'];
const emit = (...args) => {
  for (const arg of args) {            // the browser runner only promises these types
    if (!PLAIN.includes(typeof arg)) throw new Error('console.log got a ' + typeof arg + ': format it as text');
  }
  if (!finished) lines.push(args.map(String).join(' '));
};
// Same formatting as the browser runner: String(x) per argument, joined by one space.
const fakeConsole = { log: emit, error: emit, warn: emit, info: emit };
// Remove Node-only globals (require/module/__dirname are module-scope, so the Function
// constructor never sees them; process/Buffer/etc. are real globals and are deleted here).
for (const name of ['process', 'Buffer', 'global', 'setImmediate', 'clearImmediate', 'require',
                    'module', 'exports', '__dirname', '__filename']) {
  try { delete globalThis[name]; } catch (e) {}
}
const start = now();
(async () => {
  const body = new AsyncFunction('console',
    'if (typeof require !== "undefined" || typeof process !== "undefined" || ' +
    'typeof Buffer !== "undefined" || typeof module !== "undefined" || ' +
    'typeof __dirname !== "undefined") throw new Error("node globals leaked");\n' + code);
  await body(fakeConsole);
  finished = true;
  const secs = (now() - start) / 1000;
  writeOut(JSON.stringify({ ok: true, out: lines.join('\n'), secs }));
  exit(0);
})().catch(err => {
  writeOut(JSON.stringify({ ok: false, error: String(err && err.stack || err) }));
  exit(0);
});
"""

BANNED_JS = [r"\brequire\s*\(", r"\bprocess\s*\.", r"\bBuffer\b", r"\bsetImmediate\b", r"^\s*import\b",
             r"\bimport\s*\(", r"\bdocument\b", r"\bwindow\s*\.", r"\bfetch\s*\(", r"Math\.random",
             r"\bDate\b", r"performance\.now", r"\bmodule\.(exports|id|filename)\b", r"\b__dirname\b", r"XMLHttpRequest"]
BANNED_PY = [r"\bimport\s+(os|sys|time|datetime|socket|subprocess|urllib|http|shutil|pathlib)\b",
             r"\bfrom\s+(os|sys|time|datetime|socket|subprocess|urllib|http|shutil|pathlib)\b",
             r"\bopen\s*\(", r"\binput\s*\(", r"\bhash\s*\(", r"\beval\s*\(", r"\bexec\s*\("]
BANNED_SQL = [r"\bOVER\s*\(", r"\bRECURSIVE\b", r"\bPRAGMA\b", r"\bRETURNING\b", r"\bFULL\s+(OUTER\s+)?JOIN\b",
              r"\bRIGHT\s+(OUTER\s+)?JOIN\b", r"^\s*WITH\b", r"\bUPSERT\b", r"\bON\s+CONFLICT\b",
              r"\bRANDOM\s*\(", r"'now'", r"\bCURRENT_(TIME|DATE|TIMESTAMP)\b"]
BANNED_NAMES = re.compile(
    r"universit|college|institute|\bIIT\b|\bNIT\b|\bGATE\b|NPTEL|CBSE|ICSE|UPSC|\bJEE\b|CompTIA|"
    r"\bCCNA\b|Cambridge|Oxford|\bMIT\b|Stanford|Harvard|Berkeley|\bSSC\b|\bUGC\b", re.I)
BANNED_NAMES_CASE = re.compile(r"\bGATE\b|\bIIT\b|\bNIT\b|\bMIT\b|\bSSC\b|\bJEE\b|\bUGC\b|\bCCNA\b")
BANNED_NAMES_ANY = re.compile(r"universit|college|institute|NPTEL|CBSE|ICSE|UPSC|CompTIA|Cambridge|"
                              r"Oxford|Stanford|Harvard|Berkeley", re.I)


def fmt_cell(v):
    if v is None:
        return "NULL"
    if isinstance(v, bool):
        return str(int(v))
    if isinstance(v, int):
        return str(v)
    if isinstance(v, float):
        s = "%.15g" % v
        if not any(c in s for c in ".en") and "inf" not in s:
            s += ".0"
        return s
    return str(v)


def split_statements(script):
    stmts, buf = [], ""
    for line in script.splitlines(keepends=True):
        buf += line
        if sqlite3.complete_statement(buf):
            stmts.append(buf)
            buf = ""
    if buf.strip() and not all(l.strip().startswith("--") or not l.strip() for l in buf.splitlines()):
        raise ValueError("incomplete trailing SQL statement: " + buf.strip()[:60])
    return stmts


def run_sql(script):
    conn = sqlite3.connect(":memory:", isolation_level=None)
    blocks = []
    t0 = time.time()
    for stmt in split_statements(script):
        cur = conn.execute(stmt)
        if cur.description is not None:
            header = " | ".join(d[0] for d in cur.description)
            rows = cur.fetchall()
            if rows:
                body = "\n".join(" | ".join(fmt_cell(c) for c in r) for r in rows)
            else:
                body = "(no rows)"
            blocks.append(header + "\n" + body)
    conn.close()
    return "\n\n".join(blocks), time.time() - t0


def run_js(code):
    with tempfile.TemporaryDirectory() as d:
        runner, prog = os.path.join(d, "runner.js"), os.path.join(d, "prog.js")
        open(runner, "w").write(JS_RUNNER)
        open(prog, "w").write(code)
        p = subprocess.run(["node", runner, prog], capture_output=True, text=True, timeout=10)
    if p.returncode != 0 or not p.stdout:
        raise RuntimeError("node failed: " + p.stderr[-400:])
    res = json.loads(p.stdout)
    if not res["ok"]:
        raise RuntimeError(res["error"][:500])
    return res["out"], res["secs"]


def run_py(code):
    outs, secs = [], 0
    with tempfile.TemporaryDirectory() as d:
        prog = os.path.join(d, "prog.py")
        open(prog, "w").write(code)
        for seed in ("1", "2"):
            env = {"PATH": os.environ.get("PATH", ""), "PYTHONHASHSEED": seed}
            t0 = time.time()
            p = subprocess.run([sys.executable, "-I", prog], capture_output=True, text=True,
                               timeout=10, env=env)
            secs = max(secs, time.time() - t0)
            if p.returncode != 0:
                raise RuntimeError("python failed: " + p.stderr[-400:])
            outs.append(p.stdout)
    if outs[0] != outs[1]:
        raise RuntimeError("output differs between hash seeds (nondeterministic)")
    return outs[0], secs


def lint(code, lang, label, errs):
    lines = code.split("\n")
    if lines and lines[-1] == "":
        lines = lines[:-1]
    if not 15 <= len(lines) <= 45:
        errs.append(f"{label}: {len(lines)} lines (want 15-45)")
    for i, l in enumerate(lines, 1):
        if len(l) > 100:
            errs.append(f"{label}: line {i} is {len(l)} chars")
        if "\t" in l:
            errs.append(f"{label}: line {i} has a tab")
    if BANNED_NAMES_ANY.search(code) or BANNED_NAMES_CASE.search(code):
        errs.append(f"{label}: contains an institution or exam-board name")
    pats = {"js": BANNED_JS, "py": BANNED_PY, "sql": BANNED_SQL}[lang]
    if lang == "sql":
        scan = re.sub(r"--[^\n]*", "", code)                             # ignore SQL comments
    elif lang == "js":
        scan = re.sub(r"/\*.*?\*/|//[^\n]*", "", code, flags=re.S)     # ignore JS comments
    else:
        scan = re.sub(r"#[^\n]*", "", code)                            # ignore Python comments
    for pat in pats:
        if re.search(pat, scan, re.M | (re.I if lang == "sql" else 0)):
            errs.append(f"{label}: banned construct /{pat}/")
    if lang == "py" and re.search(r"\brandom\b", code) and not re.search(r"seed\(|Random\(", code):
        errs.append(f"{label}: random without a fixed seed")


def norm(s):
    return s.rstrip("\n")


def check_program(label, lang, code, expect, errs):
    lint(code, lang, label, errs)
    try:
        if lang == "js":
            out, secs = run_js(code)
        elif lang == "sql":
            out, secs = run_sql(code)
        else:
            out, secs = run_py(code)
    except Exception as e:  # noqa
        errs.append(f"{label}: run failed: {e}")
        return
    if secs > TIME_LIMIT:
        errs.append(f"{label}: took {secs:.2f}s (limit {TIME_LIMIT}s)")
    if not norm(expect):
        errs.append(f"{label}: expect is empty")
    if norm(out) != norm(expect):
        exp_l, got_l = norm(expect).split("\n"), norm(out).split("\n")
        for i in range(max(len(exp_l), len(got_l))):
            e = exp_l[i] if i < len(exp_l) else "<missing>"
            g = got_l[i] if i < len(got_l) else "<missing>"
            if e != g:
                errs.append(f"{label}: output differs at line {i+1}: expected {e!r}, got {g!r}")
                break


def main():
    graph = json.load(open(GRAPH))
    ids = [n["id"] for n in graph["nodes"]]
    snips = json.load(open(SNIPS))
    only = sys.argv[1:]
    failed, passed, nprog = [], 0, {"js": 0, "sql": 0, "py": 0}
    extra = set(snips) - set(ids)
    if extra:
        print("FAIL unknown skill ids in snippets.json:", sorted(extra))
        failed.append("extra")
    for sid in ids:
        if only and sid not in only:
            continue
        errs = []
        s = snips.get(sid)
        if s is None:
            errs.append(f"{sid}: missing entry")
        else:
            want = "sql" if sid.startswith("db.") else "js"
            for f in ("title", "lang", "code", "expect", "task"):
                if not isinstance(s.get(f), str) or not s[f].strip():
                    errs.append(f"{sid}: field {f} missing or empty")
            if s.get("lang") != want:
                errs.append(f"{sid}: lang {s.get('lang')!r}, want {want!r}")
            allowed = {"title", "lang", "code", "expect", "task"} | ({"py"} if sid.startswith(PY_PREFIXES) else set())
            if set(s) - allowed:
                errs.append(f"{sid}: unexpected fields {sorted(set(s) - allowed)}")
            if sid.startswith(PY_PREFIXES):
                py = s.get("py")
                if not isinstance(py, dict) or not py.get("code") or not py.get("expect"):
                    errs.append(f"{sid}: missing py alternative")
            if not errs:
                check_program(f"{sid} [{s['lang']}]", s["lang"], s["code"], s["expect"], errs)
                nprog[s["lang"]] += 1
                if sid.startswith(PY_PREFIXES) and isinstance(s.get("py"), dict):
                    check_program(f"{sid} [py]", "py", s["py"]["code"], s["py"]["expect"], errs)
                    nprog["py"] += 1
        if errs:
            failed.append(sid)
            print(f"FAIL {sid}")
            for e in errs:
                print("   ", e)
        else:
            passed += 1
            print(f"PASS {sid}")
    total = len([i for i in ids if not only or i in only])
    if failed:
        print(f"\nFAILED: {passed}/{total} skills pass; failing: {', '.join(failed)}")
        sys.exit(1)
    print(f"\nPASS for all {passed} skills ({nprog['js']} js, {nprog['sql']} sql, {nprog['py']} py programs)")


if __name__ == "__main__":
    main()

"""Swarm 4 verification gate for the NEXUS-CS question bank.

Usage:
  python3 tools/verify_qbank.py data/qbank/os.json --per-domain 50   # one domain batch
  python3 tools/verify_qbank.py data/qbank/*.json --expect 400        # whole bank so far
Exit code 0 only when every check passes.
"""
import argparse
import ast
import difflib
import json
import os
import re
import subprocess
import sqlite3
import sys
import tempfile
from collections import Counter, defaultdict

HERE = os.path.dirname(os.path.abspath(__file__))
CURR = json.load(open(os.path.join(HERE, "..", "data", "curriculum_graph.json"), encoding="utf-8"))
NODES = {n["id"]: n for n in CURR["nodes"]}
SIM_OF = {d["id"]: d["sim"] for d in CURR["domains"]}
BLOOM = {"recall": 0.20, "application": 0.30, "debugging": 0.30, "architecture": 0.20}
TYPES = {"mcq", "code_trace", "scenario_debug"}
LANGS = {"c", "cpp", "java", "python", "sql", "bash", "javascript"}
REQ = ["id", "domain", "subtopic", "bloom_level", "type", "stem", "code_snippet", "code_lang",
       "options", "correct_index", "explanation", "remediation_sim_id"]
BANNED_PHRASES = re.compile(r"\b(all|none) of the above\b", re.I)
BRANDS = re.compile(r"\b(university|universities|GATE exam|UPSC|SSC|IBPS|ISRO|DRDO|NIELIT|CompTIA|CCNA|exam board)\b", re.I)


def check_code(lang, code):
    """Return None if the snippet is syntactically valid, else an error string."""
    with tempfile.TemporaryDirectory() as tmp:
        try:
            if lang == "python":
                ast.parse(code)
                return None
            if lang == "sql":
                con = sqlite3.connect(":memory:")
                con.executescript(code)
                con.close()
                return None
            if lang in ("c", "cpp"):
                ext, cc = (".c", ["gcc", "-std=c11", "-Werror=implicit-function-declaration", "-Werror=int-conversion", "-Werror=incompatible-pointer-types"]) if lang == "c" else (".cpp", ["g++", "-std=c++17"])
                src = os.path.join(tmp, "snippet" + ext)
                open(src, "w").write(code)
                r = subprocess.run(cc + ["-fsyntax-only"] + ([] if lang == "c" else ["-w"]) + [src], capture_output=True, text=True, timeout=60)
                return None if r.returncode == 0 else r.stderr.strip().splitlines()[0][:200]
            if lang == "java":
                m = re.search(r"public\s+(?:final\s+|abstract\s+)?(?:class|interface|enum|record)\s+(\w+)", code)
                name = m.group(1) if m else "Main"
                src = os.path.join(tmp, name + ".java")
                open(src, "w").write(code)
                r = subprocess.run(["javac", "-d", tmp, src], capture_output=True, text=True, timeout=120)
                return None if r.returncode == 0 else r.stderr.strip().splitlines()[0][:200]
            if lang == "bash":
                r = subprocess.run(["bash", "-n"], input=code, capture_output=True, text=True, timeout=30)
                return None if r.returncode == 0 else r.stderr.strip()[:200]
            if lang == "javascript":
                src = os.path.join(tmp, "snippet.js")
                open(src, "w").write(code)
                r = subprocess.run(["node", "--check", src], capture_output=True, text=True, timeout=30)
                return None if r.returncode == 0 else r.stderr.strip().splitlines()[0][:200]
        except Exception as e:  # noqa: BLE001
            return f"{type(e).__name__}: {e}"[:200]
    return f"unknown language {lang}"


def norm(s):
    return re.sub(r"\s+", " ", re.sub(r"[^a-z0-9 ]", " ", (s or "").lower())).strip()


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("files", nargs="+")
    ap.add_argument("--expect", type=int, help="exact total question count")
    ap.add_argument("--per-domain", type=int, help="exact count required in each domain present")
    ap.add_argument("--skip-code", action="store_true")
    a = ap.parse_args()

    qs, errors, warns = [], [], []
    for f in a.files:
        data = json.load(open(f, encoding="utf-8"))
        if not isinstance(data, list):
            errors.append(f"{f}: top level must be a JSON array")
            continue
        qs.extend(data)

    ids = Counter(q.get("id") for q in qs)
    for i, c in ids.items():
        if c > 1:
            errors.append(f"duplicate id {i}")

    by_dom = defaultdict(list)
    for q in qs:
        qid = q.get("id", "?")
        missing = [k for k in REQ if k not in q]
        if missing:
            errors.append(f"{qid}: missing keys {missing}")
            continue
        d = q["domain"]
        by_dom[d].append(q)
        if d not in SIM_OF:
            errors.append(f"{qid}: unknown domain {d}")
        if q["subtopic"] not in NODES or NODES[q["subtopic"]]["d"] != d:
            errors.append(f"{qid}: subtopic {q['subtopic']} is not a {d} skill node")
        if q["bloom_level"] not in BLOOM:
            errors.append(f"{qid}: bad bloom_level")
        if q["type"] not in TYPES:
            errors.append(f"{qid}: bad type")
        if q["remediation_sim_id"] != SIM_OF.get(d):
            errors.append(f"{qid}: remediation_sim_id should be {SIM_OF.get(d)}")
        opts = q["options"]
        if not (isinstance(opts, list) and len(opts) == 4 and all(isinstance(o, str) and o.strip() for o in opts)):
            errors.append(f"{qid}: options must be 4 non-empty strings")
            continue
        if len({norm(o) for o in opts}) != 4:
            errors.append(f"{qid}: options are not distinct")
        if not (isinstance(q["correct_index"], int) and 0 <= q["correct_index"] <= 3):
            errors.append(f"{qid}: correct_index out of range")
        if len((q["explanation"] or "").strip()) < 40:
            errors.append(f"{qid}: explanation too short")
        if len((q["stem"] or "").strip()) < 15:
            errors.append(f"{qid}: stem too short")
        text = " ".join([q["stem"], q["explanation"]] + opts + [q["code_snippet"] or ""])
        if BANNED_PHRASES.search(" ".join(opts)):
            errors.append(f"{qid}: uses all/none of the above")
        if BRANDS.search(text):
            errors.append(f"{qid}: brand-neutrality violation ({BRANDS.search(text).group(0)})")
        code, lang = q["code_snippet"], q["code_lang"]
        if code:
            if lang not in LANGS:
                errors.append(f"{qid}: code_lang {lang!r} not supported")
            elif not a.skip_code:
                err = check_code(lang, code)
                if err:
                    errors.append(f"{qid}: {lang} snippet invalid: {err}")
        elif lang:
            errors.append(f"{qid}: code_lang set without code_snippet")
        if q["type"] == "code_trace" and not code:
            errors.append(f"{qid}: code_trace question without code")

    # Distribution checks per domain
    for d, items in sorted(by_dom.items()):
        n = len(items)
        if a.per_domain and n != a.per_domain:
            errors.append(f"{d}: {n} questions, expected {a.per_domain}")
        bl = Counter(q["bloom_level"] for q in items)
        for level, share in BLOOM.items():
            want = round(n * share)
            if bl[level] != want:
                errors.append(f"{d}: {bl[level]} {level} questions, expected {want}")
        ci = Counter(q["correct_index"] for q in items)
        lo, hi = int(n * 0.16), int(n * 0.34) + 1
        for k in range(4):
            if not lo <= ci[k] <= hi:
                errors.append(f"{d}: correct_index {k} used {ci[k]}x (allowed {lo}-{hi})")
        longest = sum(1 for q in items
                      if len(q["options"][q["correct_index"]]) == max(len(o) for o in q["options"])
                      and sum(len(o) == max(len(x) for x in q["options"]) for o in q["options"]) == 1)
        if n and longest / n > 0.40:
            errors.append(f"{d}: correct answer is the unique longest option in {longest}/{n} (> 40%)")
        shortest = sum(1 for q in items
                       if len(q["options"][q["correct_index"]]) == min(len(o) for o in q["options"])
                       and sum(len(o) == min(len(x) for x in q["options"]) for o in q["options"]) == 1)
        if n and shortest / n > 0.40:
            errors.append(f"{d}: correct answer is the unique shortest option in {shortest}/{n} (> 40%)")
        cov = Counter(q["subtopic"] for q in items)
        dom_nodes = [k for k, v in NODES.items() if v["d"] == d]
        thin = [k for k in dom_nodes if cov[k] < max(1, n // 12)]
        if thin:
            errors.append(f"{d}: thin coverage of {thin}")

    if a.expect is not None and len(qs) != a.expect:
        errors.append(f"total {len(qs)} questions, expected {a.expect}")

    # Near-duplicate detection across the whole set
    keyed = [(q.get("id"), norm(q.get("stem", "")) + " " + norm(q.get("code_snippet") or "")) for q in qs]
    for i in range(len(keyed)):
        for j in range(i + 1, len(keyed)):
            s1, s2 = keyed[i][1], keyed[j][1]
            sm = difflib.SequenceMatcher(None, s1, s2)
            if sm.real_quick_ratio() >= 0.85 and sm.quick_ratio() >= 0.85 and sm.ratio() >= 0.85:
                errors.append(f"near-duplicate: {keyed[i][0]} ~ {keyed[j][0]} ({sm.ratio():.2f})")

    print(f"questions={len(qs)} domains={len(by_dom)}")
    for d, items in sorted(by_dom.items()):
        bl = Counter(q["bloom_level"] for q in items)
        ci = Counter(q["correct_index"] for q in items)
        code_n = sum(1 for q in items if q["code_snippet"])
        print(f"  {d:5} n={len(items):3} bloom={dict(bl)} idx={dict(sorted(ci.items()))} code={code_n}")
    for w in warns:
        print("WARN", w)
    if errors:
        print(f"FAIL ({len(errors)} problems)")
        for e in errors[:200]:
            print(" -", e)
        sys.exit(1)
    print("PASS")


if __name__ == "__main__":
    main()

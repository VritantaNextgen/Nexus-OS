#!/usr/bin/env python3
"""Algorithm Lab gate: run the node half, then compare every random run with an independent
Python reference, and check the catalogue is complete.

Each file tools/algo_ref/<name>.py defines
    REF   = {algo_id: fn(input) -> expected result}           (exact match after JSON canonicalisation)
    CHECK = {algo_id: fn(input, result) -> True or a message}  (for answers that are not unique)
Every algorithm in site/algos/ must have exactly one of the two, written separately from the
JavaScript so that a wrong algorithm cannot also be its own judge.

Usage: python3 tools/verify_algos.py [--only id,id] [--files a.js,b.js] [--seeds N] [--catalogue]
  --catalogue  also require every id in docs/algo_catalogue.json to exist (the full gate)
"""
import importlib.util
import glob
import json
import math
import os
import subprocess
import sys
import tempfile

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
REFDIR = os.path.join(ROOT, "tools", "algo_ref")


def canon(x):
    def fix(v):
        if isinstance(v, float):
            if math.isfinite(v) and v == int(v):
                return int(v)
            return round(v, 6)
        if isinstance(v, dict):
            return {str(k): fix(w) for k, w in sorted(v.items())}
        if isinstance(v, (list, tuple)):
            return [fix(w) for w in v]
        return v
    return json.dumps(fix(x), sort_keys=True, ensure_ascii=False)


def load_refs():
    REF, CHECK, where = {}, {}, {}
    for p in sorted(glob.glob(os.path.join(REFDIR, "*.py"))):
        if os.path.basename(p).startswith("_"):
            continue
        spec = importlib.util.spec_from_file_location("algo_ref_" + os.path.basename(p)[:-3], p)
        m = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(m)
        for table, out in ((getattr(m, "REF", {}), REF), (getattr(m, "CHECK", {}), CHECK)):
            for k, fn in table.items():
                if k in REF or k in CHECK:
                    sys.exit(f"reference for {k} defined twice ({where[k]} and {os.path.basename(p)})")
                out[k] = fn
                where[k] = os.path.basename(p)
    return REF, CHECK


def main():
    args = sys.argv[1:]
    passthru = []
    for k in ("--only", "--files", "--seeds"):
        if k in args:
            i = args.index(k)
            passthru += [k, args[i + 1]]
    with tempfile.TemporaryDirectory() as td:
        out = os.path.join(td, "runs.json")
        p = subprocess.run(["node", os.path.join(ROOT, "tools", "verify_algos.js"), "--out", out] + passthru, capture_output=True, text=True)
        print(p.stdout.rstrip())
        if p.stderr.strip():
            print(p.stderr.rstrip()[-3000:])
        node_ok = p.returncode == 0
        if not os.path.exists(out):
            sys.exit(1)
        data = json.load(open(out, encoding="utf-8"))
    REF, CHECK = load_refs()
    errors = []
    compared = 0
    for a in data["algos"]:
        aid = a["id"]
        if aid not in REF and aid not in CHECK:
            errors.append(f"{aid} ({a['file']}): no independent reference in tools/algo_ref/ (REF or CHECK)")
            continue
        bad = 0
        for k, run in enumerate(data["runs"].get(aid, [])):
            inp, got = run["input"], run["result"]
            try:
                if aid in REF:
                    want = REF[aid](json.loads(json.dumps(inp)))
                    ok = canon(want) == canon(got)
                    msg = "" if ok else f"expected {canon(want)[:300]} got {canon(got)[:300]}"
                else:
                    res = CHECK[aid](json.loads(json.dumps(inp)), got)
                    ok = res is True
                    msg = "" if ok else str(res)[:400]
            except Exception as e:  # the reference itself failed on this input
                ok, msg = False, f"reference raised {type(e).__name__}: {e}"
            compared += 1
            if not ok:
                bad += 1
                if bad <= 2:
                    errors.append(f"{aid} ({a['file']}): random input {k + 1} {canon(inp)[:300]}: {msg}")
        if bad > 2:
            errors.append(f"{aid}: {bad} random inputs disagree with the reference in total")
    # catalogue
    catp = os.path.join(ROOT, "docs", "algo_catalogue.json")
    have = {a["id"] for a in data["algos"]}
    if "--catalogue" in args and os.path.exists(catp):
        cat = json.load(open(catp, encoding="utf-8"))
        missing = [c["id"] for c in cat["algorithms"] if c["id"] not in have]
        if missing:
            errors.append(f"catalogue: {len(missing)} algorithms not built yet: {', '.join(missing[:40])}{' ...' if len(missing) > 40 else ''}")
        print(f"catalogue: {len(cat['algorithms']) - len(missing)}/{len(cat['algorithms'])} built")
    print(f"reference comparisons: {compared}")
    if errors or not node_ok:
        print(f"FAIL ({len(errors)} reference problems{'' if node_ok else ' + node half failed'})")
        for e in errors[:80]:
            print(" - " + e)
        sys.exit(1)
    print("PASS")


if __name__ == "__main__":
    main()

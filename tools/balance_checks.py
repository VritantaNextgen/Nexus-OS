#!/usr/bin/env python3
"""Spread quick-check answers evenly over positions 0-3 in data/guides/<domain>.json.

Each check is rotated so its right answer lands on a target position. Targets are assigned
round-robin in a fixed, seeded order, so the result is deterministic. A check is left alone when
its options depend on their order, or its question or explanation names a position ("the first option"): "all/none/both/neither of the above", options that refer to
other options ("A and B"), or options that are all numbers (kept ascending).

Usage: python3 tools/balance_checks.py [domain ...] [--dry]
"""
import hashlib
import json
import os
import re
import sys

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
FIXED = re.compile(r"\b(all|none|both|neither) of (the )?(above|these|them)\b|\b(options?|answers?) [A-D]\b|^\s*[A-D] and [A-D]\b",
                   re.I)
POSREF = re.compile(r"\b(option|answer|choice)\s*[A-D1-4]\b|\b(first|second|third|fourth|last|second-to-last)[- ](option|answer|choice)\b", re.I)
NUM = re.compile(r"^\s*[-+]?[\d.,]+\s*%?\s*[A-Za-z/]{0,6}\s*$")


def order_bound(c):
    opts = c["options"]
    if POSREF.search(c["q"]) or POSREF.search(c["why"]):
        return True
    if any(FIXED.search(o) for o in opts):
        return True
    return all(NUM.match(o) for o in opts)


def balance(d, dry):
    path = os.path.join(ROOT, "data", "guides", f"{d}.json")
    g = json.load(open(path, encoding="utf-8"))
    checks = [(sid, t) for sid, s in g.items() for t in s["topics"]]
    checks.sort(key=lambda x: hashlib.sha1(f"{x[0]}/{x[1]['id']}".encode()).hexdigest())
    counts, moved, fixed = [0, 0, 0, 0], 0, 0
    for _, t in checks:
        c = t["check"]
        if order_bound(c):
            counts[c["answer"]] += 1
            fixed += 1
    for _, t in checks:
        c = t["check"]
        if order_bound(c):
            continue
        target = min(range(4), key=lambda i: (counts[i], i))
        k = (target - c["answer"]) % 4
        if k:
            c["options"] = c["options"][-k:] + c["options"][:-k]
            c["answer"] = target
            moved += 1
        counts[target] += 1
    if not dry:
        with open(path, "w", encoding="utf-8") as f:
            json.dump(g, f, ensure_ascii=False, indent=1)
            f.write("\n")
    print(f"{d}: positions {counts}, rotated {moved}, left in place (order-bound) {fixed}")


if __name__ == "__main__":
    if any(a in ("-h", "--help") for a in sys.argv[1:]):
        print(__doc__)
        sys.exit(0)
    bad = [a for a in sys.argv[1:] if a.startswith("-") and a != "--dry"]
    if bad:
        sys.exit(f"unknown option {bad[0]}; see --help")
    doms = [a for a in sys.argv[1:] if not a.startswith("--")] or "prog dsa db os net sec swe auto".split()
    for d in doms:
        balance(d, "--dry" in sys.argv)

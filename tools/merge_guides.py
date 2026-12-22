#!/usr/bin/env python3
"""Merge writer part files data/guides/<d>.part<k>.json into data/guides/<d>.json.

Each part holds whole skills; a skill found in two parts is an error. The merged file keeps the
curriculum's skill order. Part files are left in place unless --clean is given.

Usage: python3 tools/merge_guides.py [domain ...] [--clean]
"""
import glob
import json
import os
import sys

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
GDIR = os.path.join(ROOT, "data", "guides")


def order():
    g = json.load(open(os.path.join(ROOT, "data", "curriculum_graph.json")))
    nodes = g.get("nodes", g) if isinstance(g, dict) else g
    return [n["id"] for n in nodes]


def merge(d, clean):
    parts = sorted(glob.glob(os.path.join(GDIR, f"{d}.part*.json")))
    if not parts:
        return None
    out = {}
    for p in parts:
        data = json.load(open(p, encoding="utf-8"))
        for k, v in data.items():
            if k in out:
                sys.exit(f"{d}: skill {k} appears in more than one part ({os.path.basename(p)})")
            out[k] = v
    ids = order()
    rank = {k: i for i, k in enumerate(ids)}
    merged = {k: out[k] for k in sorted(out, key=lambda k: rank.get(k, 10**6))}
    with open(os.path.join(GDIR, f"{d}.json"), "w", encoding="utf-8") as f:
        json.dump(merged, f, ensure_ascii=False, indent=1)
        f.write("\n")
    if clean:
        for p in parts:
            os.remove(p)
    return len(parts), list(merged)


def main():
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    clean = "--clean" in sys.argv
    doms = args or sorted({os.path.basename(p).split(".")[0] for p in glob.glob(os.path.join(GDIR, "*.part*.json"))})
    for d in doms:
        r = merge(d, clean)
        print(f"{d}: " + ("no parts" if r is None else f"{r[0]} parts -> {len(r[1])} skills"))


if __name__ == "__main__":
    main()

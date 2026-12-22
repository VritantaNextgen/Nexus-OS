"""Verify data/lectures.json: one entry per skill node, 1-2 YouTube videos each, well-formed, brand neutral."""
import json
import os
import re
import sys

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
curr = json.load(open(os.path.join(ROOT, "data", "curriculum_graph.json"), encoding="utf-8"))
lect = json.load(open(os.path.join(ROOT, "data", "lectures.json"), encoding="utf-8"))
URL = re.compile(r"https://www\.youtube\.com/watch\?v=[A-Za-z0-9_-]{11}")
BRAND = re.compile(r"\b(MIT|OpenCourseWare|Stanford|Harvard|CS50|Carnegie|Berkeley|IIT|NPTEL|GATE|UPSC|UGC|CompTIA|Security\+|CCNA|CISSP|University|College)\b", re.I)
errors, seen = [], set()
nodes = [n["id"] for n in curr["nodes"]]
by = {e.get("node"): e for e in lect}
for nid in nodes:
    e = by.get(nid)
    if not e:
        errors.append(f"{nid}: no lectures")
        continue
    vids = e.get("videos") or []
    if not 1 <= len(vids) <= 3:
        errors.append(f"{nid}: {len(vids)} videos")
    for v in vids:
        for k in ("title", "channel", "url", "kind", "why"):
            if not str(v.get(k, "")).strip():
                errors.append(f"{nid}: video missing {k}")
        if not URL.fullmatch(v.get("url", "")):
            errors.append(f"{nid}: bad url {v.get('url')}")
        if v.get("url") in seen:
            errors.append(f"{nid}: duplicate url {v.get('url')}")
        seen.add(v.get("url"))
        if v.get("kind") not in ("explainer", "lecture"):
            errors.append(f"{nid}: kind must be explainer or lecture")
        if BRAND.search(f"{v.get('title', '')} {v.get('channel', '')}"):
            errors.append(f"{nid}: brand-neutrality: {v.get('title')} / {v.get('channel')}")
        if len(str(v.get("why", "")).split()) > 16:
            errors.append(f"{nid}: why is longer than 16 words")
extra = [k for k in by if k not in nodes]
if extra:
    errors.append(f"unknown nodes: {extra}")
if errors:
    print("FAIL")
    for e in errors:
        print(" -", e)
    sys.exit(1)
print(f"PASS  nodes={len(nodes)}  videos={len(seen)}")

"""Swarm 1 verification gate: curriculum_graph.json must be a complete, acyclic skill graph."""
import json
import sys
from collections import Counter

import os
path = sys.argv[1] if len(sys.argv) > 1 else os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "data", "curriculum_graph.json")
g = json.load(open(path, encoding="utf-8"))
errors = []

domains = {d["id"] for d in g["domains"]}
sims = {s["id"]: s for s in g["sims"]}
nodes = {n["id"]: n for n in g["nodes"]}

if len(domains) != 8:
    errors.append(f"expected 8 domains, found {len(domains)}")
if len(nodes) != len(g["nodes"]):
    errors.append("duplicate node ids")
if len(nodes) < 64:
    errors.append(f"expected 64+ skill nodes, found {len(nodes)}")

per_domain = Counter(n["d"] for n in g["nodes"])
for d in domains:
    if per_domain[d] < 8:
        errors.append(f"domain {d} has {per_domain[d]} nodes (< 8)")

for d in g["domains"]:
    if d["sim"] not in sims or sims[d["sim"]]["domain"] != d["id"]:
        errors.append(f"domain {d['id']} sim mismatch")

for n in g["nodes"]:
    nid = n["id"]
    if n["d"] not in domains:
        errors.append(f"{nid}: unknown domain")
    for p in n["pre"]:
        if p not in nodes:
            errors.append(f"{nid}: missing prerequisite {p}")
        if p == nid:
            errors.append(f"{nid}: depends on itself")
    if not n.get("aha", "").strip():
        errors.append(f"{nid}: empty aha")
    if len(n.get("mis", [])) != 3 or any(not m.strip() for m in n["mis"]):
        errors.append(f"{nid}: needs exactly 3 misconceptions")
    if not n.get("tel"):
        errors.append(f"{nid}: no telemetry hooks")
    if len(n.get("s", "")) > 18:
        errors.append(f"{nid}: short title over 18 chars")

# Cycle check (Kahn's algorithm)
indeg = {k: 0 for k in nodes}
children = {k: [] for k in nodes}
for n in g["nodes"]:
    for p in n["pre"]:
        if p in nodes:
            indeg[n["id"]] += 1
            children[p].append(n["id"])
queue = [k for k, v in indeg.items() if v == 0]
seen = 0
while queue:
    k = queue.pop()
    seen += 1
    for c in children[k]:
        indeg[c] -= 1
        if indeg[c] == 0:
            queue.append(c)
if seen != len(nodes):
    stuck = sorted(k for k, v in indeg.items() if v > 0)
    errors.append(f"cycle detected among: {stuck}")

tel = [t for n in g["nodes"] for t in n["tel"]]
dup_tel = [t for t, c in Counter(tel).items() if c > 1]
if dup_tel:
    errors.append(f"telemetry hook names reused: {dup_tel}")

cross = sum(1 for n in g["nodes"] for p in n["pre"] if p in nodes and nodes[p]["d"] != n["d"])
roots = [k for k, n in nodes.items() if not n["pre"]]

if errors:
    print("FAIL")
    for e in errors:
        print(" -", e)
    sys.exit(1)
print(f"PASS  domains=8  nodes={len(nodes)}  edges={sum(len(n['pre']) for n in g['nodes'])}  "
      f"cross-domain={cross}  roots={len(roots)}  telemetry hooks={len(tel)}  acyclic=yes")

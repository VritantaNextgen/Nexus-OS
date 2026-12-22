#!/usr/bin/env python3
"""Gate for the sketchbook: data/notes/<domain>.json and data/flows/<domain>.json (rendered by site/app/43-notes.js).

Notes, for every one of the 64 skills in data/curriculum_graph.json:
- shape: title, a known doodle, big idea, 3-5 key ideas (each with an optional margin note), a mini diagram of a
  known type with the fields that type needs, remember, common trap (wrong and right), explain it to a friend,
  exactly 3 "Imagine..." prompts and exactly 2 "What would break if...?" prompts with model answers;
- the mind map's branches start at real guide topics (data/guides/<domain>.json), in guide order, the first at
  the guide's first topic, so every topic of the chapter lands on the map;
- text marks are balanced (==highlight==, **bold**, `code`).
Flowcharts, per island:
- at least 4 flowcharts, unique ids, every skill of the island used by at least one;
- graph validity: one start node, no dangling edges, every node reachable from the start, every decision has two
  or more labelled exits with distinct labels, steps and the start have exactly one exit, end nodes have none,
  and an end can be reached from every node.
Brand neutrality everywhere: no universities, exam boards, certifications or tutorial sites.
"""
import json
import os
import re
import sys

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
BRAND = re.compile(r"\b(MIT|Stanford|Harvard|Berkeley|Princeton|Oxford|Cambridge|Coursera|Udemy|edX|Khan Academy|GATE|UGC|NET exam|CompTIA|CISSP|CCNA|"
                   r"CEH|AWS Certified|Microsoft Certified|IIT|NPTEL|W3Schools|GeeksforGeeks|TutorialsPoint|Javatpoint|Programiz|LeetCode|HackerRank|"
                   r"CBSE|ICSE|AQA|Edexcel|College Board|Cisco Networking Academy)\b")
DIAGRAMS = {"chain": ["items"], "stack": ["items"], "tree": ["root"], "cycle": ["items"], "vs": ["a", "b"], "grid": ["rows"], "cells": ["items"]}
NODE_TYPES = {"start", "step", "decision", "end"}


def doodles():
    src = open(os.path.join(ROOT, "site", "app", "43-notes.js"), encoding="utf-8").read()
    block = src[src.index("const SKDOOD={"):src.index("};", src.index("const SKDOOD={"))]
    return set(re.findall(r"^\s*([a-z]+):\[", block, re.M))


def strings(o):
    if isinstance(o, str):
        yield o
    elif isinstance(o, dict):
        for v in o.values():
            yield from strings(v)
    elif isinstance(o, list):
        for v in o:
            yield from strings(v)


def words(s):
    return len(re.findall(r"[A-Za-z0-9']+", s or ""))


def main():
    errors = []
    err = errors.append
    curr = json.load(open(os.path.join(ROOT, "data", "curriculum_graph.json"), encoding="utf-8"))
    DOOD = doodles()
    n_notes = n_flows = n_nodes = n_branches = n_prompts = 0
    flow_ids = set()
    for dom in curr["domains"]:
        d = dom["id"]
        skills = [n["id"] for n in curr["nodes"] if n["d"] == d]
        guide = json.load(open(os.path.join(ROOT, "data", "guides", d + ".json"), encoding="utf-8"))
        # ---------- notes ----------
        p = os.path.join(ROOT, "data", "notes", d + ".json")
        if not os.path.exists(p):
            err(f"{d}: data/notes/{d}.json is missing")
            continue
        notes = json.load(open(p, encoding="utf-8"))
        for extra in sorted(set(notes) - set(skills)):
            err(f"notes/{d}: {extra} is not a skill of this island")
        for sid in skills:
            o = notes.get(sid)
            w = f"notes/{sid}"
            if not isinstance(o, dict):
                err(f"{w}: missing")
                continue
            n_notes += 1
            for k in ("title", "big", "remember", "friend"):
                if not isinstance(o.get(k), str) or not o[k].strip():
                    err(f"{w}: {k} must be non-empty text")
            if len(o.get("title", "")) > 60:
                err(f"{w}: title longer than 60 characters")
            if o.get("doodle") not in DOOD:
                err(f"{w}: doodle {o.get('doodle')!r} is not one of the drawn icons")
            ks = o.get("keys")
            if not isinstance(ks, list) or not 3 <= len(ks) <= 5 or not all(isinstance(k, dict) and isinstance(k.get("t"), str) and k["t"].strip() and isinstance(k.get("m", ""), str) for k in ks):
                err(f"{w}: keys must be 3-5 items of {{t, m}}")
            dg = o.get("diagram")
            if not isinstance(dg, dict) or dg.get("type") not in DIAGRAMS:
                err(f"{w}: diagram needs a type from {sorted(DIAGRAMS)}")
            else:
                for f in DIAGRAMS[dg["type"]]:
                    if not dg.get(f):
                        err(f"{w}: {dg['type']} diagram needs {f}")
                if dg["type"] in ("chain", "cycle", "stack", "cells") and not 2 <= len(dg.get("items", [])) <= 10:
                    err(f"{w}: {dg['type']} diagram needs 2-10 items")
                if dg["type"] == "cycle" and len(dg.get("items", [])) > 6:
                    err(f"{w}: a cycle reads best with at most 6 items")
                if dg["type"] in ("stack", "cells") and dg.get("side" if dg["type"] == "stack" else "labels") is not None and len(dg.get("side" if dg["type"] == "stack" else "labels")) != len(dg["items"]):
                    err(f"{w}: side notes or labels must match the items one to one")
                if dg["type"] == "vs" and not all(isinstance(dg.get(s), dict) and dg[s].get("t") and dg[s].get("items") for s in ("a", "b")):
                    err(f"{w}: vs diagram needs a and b, each with t and items")
                if dg["type"] == "grid" and dg.get("head") and any(len(r) != len(dg["head"]) for r in dg.get("rows", [])):
                    err(f"{w}: every grid row needs as many cells as the head")
                if dg["type"] == "cells" and dg.get("ptr") and not 0 <= dg["ptr"].get("at", -1) < len(dg["items"]):
                    err(f"{w}: cells pointer points outside the cells")
                if not dg.get("caption"):
                    err(f"{w}: diagram needs a caption")
            tr = o.get("trap")
            if not isinstance(tr, dict) or not tr.get("wrong") or not tr.get("right"):
                err(f"{w}: trap needs wrong and right")
            if words(o.get("friend")) < 30:
                err(f"{w}: explain-it-to-a-friend is under 30 words")
            im = o.get("imagine")
            if not isinstance(im, list) or len(im) != 3 or not all(isinstance(x, str) and x.startswith("Imagine") and words(x) >= 10 for x in im):
                err(f"{w}: needs exactly 3 'Imagine...' prompts of 10+ words")
            br = o.get("breaks")
            if not isinstance(br, list) or len(br) != 2 or not all(isinstance(b, dict) and str(b.get("q", "")).startswith("What would break if") and str(b.get("q", "")).endswith("?") and words(b.get("a")) >= 20 for b in br):
                err(f"{w}: needs exactly 2 'What would break if...?' prompts, each with a model answer of 20+ words")
            n_prompts += len(im or []) + len(br or [])
            topics = [t["id"] for t in guide.get(sid, {}).get("topics", [])]
            mp = o.get("map")
            if not isinstance(mp, list) or len(mp) < 2:
                err(f"{w}: mind map needs at least 2 branches")
            else:
                n_branches += len(mp)
                ix = [topics.index(b.get("from")) if b.get("from") in topics else -1 for b in mp]
                if -1 in ix:
                    err(f"{w}: mind map branch starts at unknown guide topic {mp[ix.index(-1)].get('from')!r}")
                elif ix[0] != 0 or ix != sorted(set(ix)):
                    err(f"{w}: mind map branches must start at the first topic and follow guide order")
                if not all(isinstance(b.get("label"), str) and b["label"].strip() for b in mp):
                    err(f"{w}: every branch needs a label")
            for s in strings(o):
                plain = re.sub(r"`[^`]*`", "", s)
                if plain.count("==") % 2 or plain.count("**") % 2 or s.count("`") % 2:
                    err(f"{w}: unbalanced text marks in {s[:50]!r}")
                m = BRAND.search(s)
                if m:
                    err(f"{w}: names {m.group(0)!r} (brand neutrality)")
        # ---------- flowcharts ----------
        p = os.path.join(ROOT, "data", "flows", d + ".json")
        if not os.path.exists(p):
            err(f"{d}: data/flows/{d}.json is missing")
            continue
        flows = json.load(open(p, encoding="utf-8")).get("flows", [])
        if len(flows) < 4:
            err(f"flows/{d}: {len(flows)} flowcharts, need at least 4")
        used = set()
        for f in flows:
            fid = f.get("id")
            w = f"flows/{d}/{fid}"
            n_flows += 1
            if not fid or fid in flow_ids:
                err(f"{w}: id missing or not unique")
            flow_ids.add(fid)
            if not f.get("title") or f.get("kind") not in ("decision", "process"):
                err(f"{w}: needs a title and a kind of decision or process")
            for s in f.get("skills", []):
                if s not in skills:
                    err(f"{w}: skill {s} is not on this island")
                used.add(s)
            if not f.get("skills"):
                err(f"{w}: lists no skills")
            nodes = f.get("nodes", [])
            n_nodes += len(nodes)
            ids = [x.get("id") for x in nodes]
            by = {x.get("id"): x for x in nodes}
            if len(ids) != len(set(ids)):
                err(f"{w}: node ids are not unique")
            for x in nodes:
                if x.get("type") not in NODE_TYPES or not str(x.get("text", "")).strip():
                    err(f"{w}/{x.get('id')}: needs a type from {sorted(NODE_TYPES)} and text")
                if len(str(x.get("text", ""))) > 95:
                    err(f"{w}/{x.get('id')}: text longer than 95 characters (keep nodes phone-sized)")
            starts = [x for x in nodes if x.get("type") == "start"]
            if len(starts) != 1 or f.get("start") != starts[0].get("id"):
                err(f"{w}: needs exactly one start node, named by 'start'")
            out = {i: [] for i in ids}
            for e in f.get("edges", []):
                if e.get("from") not in by or e.get("to") not in by:
                    err(f"{w}: dangling edge {e.get('from')} -> {e.get('to')}")
                    continue
                out[e["from"]].append(e)
            seen, stack = set(), [f.get("start")]
            while stack:
                i = stack.pop()
                if i in seen or i not in out:
                    continue
                seen.add(i)
                stack.extend(e["to"] for e in out[i])
            for i in ids:
                if i not in seen:
                    err(f"{w}: node {i} cannot be reached from the start")
            for x in nodes:
                ex, t = out.get(x.get("id"), []), x.get("type")
                if t == "decision":
                    labels = [e.get("label") for e in ex]
                    if len(ex) < 2 or not all(labels) or len(set(labels)) != len(labels):
                        err(f"{w}/{x['id']}: a decision needs 2+ exits with distinct labels")
                elif t in ("step", "start") and len(ex) != 1:
                    err(f"{w}/{x['id']}: a {t} needs exactly one exit ({len(ex)})")
                elif t == "end" and ex:
                    err(f"{w}/{x['id']}: an end node has no exits")
            ends = {x["id"] for x in nodes if x.get("type") == "end"}
            if not ends:
                err(f"{w}: has no end node")
            rev = {i: [] for i in ids}
            for i in ids:
                for e in out[i]:
                    rev[e["to"]].append(i)
            ok, stack = set(), list(ends)
            while stack:
                i = stack.pop()
                if i in ok:
                    continue
                ok.add(i)
                stack.extend(rev[i])
            for i in ids:
                if i not in ok:
                    err(f"{w}: from node {i} no end can be reached")
            for s in strings(f):
                if s.count("`") % 2 or s.count("**") % 2:
                    err(f"{w}: unbalanced text marks in {s[:50]!r}")
                m = BRAND.search(s)
                if m:
                    err(f"{w}: names {m.group(0)!r} (brand neutrality)")
        for s in skills:
            if s not in used:
                err(f"flows/{d}: no flowchart for {s}")
    for e in errors:
        print("FAIL", e)
    print(f"sketchbook: {n_notes}/64 skills with notes, {n_prompts} thinking prompts, {n_branches} mind-map branches, "
          f"{n_flows} flowcharts with {n_nodes} nodes; {len(errors)} problems")
    return 1 if errors or n_notes != len(curr["nodes"]) else 0


if __name__ == "__main__":
    sys.exit(main())

"""Gate for data/reading.json: chapter-level free reading and practice for every skill,
plus the open-books, GitHub and Git shelves.

  python3 tools/verify_reading.py [--min-read 1] [--min-practise 1]

Checks: every skill in the curriculum has at least one chapter to read and one place to practise;
every link is https and unique within its skill; access is "open" or "free"; required text is
present; no university, college or exam-board names in visible text (brand neutrality);
shelves are well formed. Link liveness is checked at research time (WebFetch), recorded in
"checked", and re-checked by tools/check_links.py where the network allows.
"""
import json
import os
import re
import sys

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
BRAND = re.compile(r"\b(MIT|OpenCourseWare|Stanford|Harvard|CS50|Carnegie|Berkeley|IIT|NPTEL|GATE|UPSC|UGC|CompTIA|"
                   r"CCNA|CISSP|Universit(y|ies)|College|exam board)\b", re.I)
ND = re.compile(r"\bND\b|NoDerivs|No ?Deriv", re.I)
URL = re.compile(r"^https://[^\s\"'<>]+$")
args = sys.argv[1:]
MIN_READ = int(args[args.index("--min-read") + 1]) if "--min-read" in args else 1
MIN_PRAC = int(args[args.index("--min-practise") + 1]) if "--min-practise" in args else 1

curr = json.load(open(os.path.join(ROOT, "data", "curriculum_graph.json"), encoding="utf-8"))
domains = {d["id"] for d in curr["domains"]} | {"all"}
ids = [n["id"] for n in curr["nodes"]]
data = json.load(open(os.path.join(ROOT, "data", "reading.json"), encoding="utf-8"))
errs = []


def text_ok(where, *vals):
    for v in vals:
        if isinstance(v, str) and BRAND.search(v):
            errs.append(f"{where}: brand name in visible text: {v!r}")


def link_ok(where, u):
    if not isinstance(u, str) or not URL.match(u):
        errs.append(f"{where}: url must be https: {u!r}")


skills = data.get("skills", {})
for extra in set(skills) - set(ids):
    errs.append(f"unknown skill id {extra}")
nread = nprac = nopen = 0
for sid in ids:
    s = skills.get(sid)
    if not s:
        errs.append(f"{sid}: missing")
        continue
    read, prac = s.get("read", []), s.get("practise", [])
    if len(read) < MIN_READ:
        errs.append(f"{sid}: {len(read)} chapters to read, need {MIN_READ}")
    if len(prac) < MIN_PRAC:
        errs.append(f"{sid}: {len(prac)} practice places, need {MIN_PRAC}")
    seen = set()
    for k, r in enumerate(read):
        w = f"{sid}.read[{k}]"
        link_ok(w, r.get("url"))
        if not r.get("title") or not r.get("part"):
            errs.append(f"{w}: needs title and part")
        if r.get("access") not in ("open", "free"):
            errs.append(f"{w}: access must be open or free")
        if r.get("access") == "open" and not r.get("licence"):
            errs.append(f"{w}: an open book needs its licence")
        if r.get("access") == "open" and ND.search(r.get("licence", "")):
            errs.append(f"{w}: a no-derivatives licence is free to read, not open")
        text_ok(w, r.get("title"), r.get("part"), r.get("by"))
        if r.get("url") in seen:
            errs.append(f"{w}: duplicate url")
        seen.add(r.get("url"))
        nopen += r.get("access") == "open"
    for k, r in enumerate(prac):
        w = f"{sid}.practise[{k}]"
        link_ok(w, r.get("url"))
        if not r.get("title") or not r.get("what"):
            errs.append(f"{w}: needs title and what")
        text_ok(w, r.get("title"), r.get("what"))
        if r.get("url") in seen:
            errs.append(f"{w}: duplicate url")
        seen.add(r.get("url"))
    nread += len(read)
    nprac += len(prac)

for shelf, need in (("books", ("title", "by", "url", "access", "why")), ("github", ("repo", "url", "d", "why")), ("git", ("title", "url", "why"))):
    items = data.get(shelf, [])
    if not items:
        errs.append(f"{shelf}: empty shelf")
    urls = set()
    for k, r in enumerate(items):
        w = f"{shelf}[{k}]"
        for f in need:
            if not r.get(f):
                errs.append(f"{w}: missing {f}")
        link_ok(w, r.get("url"))
        if r.get("url") in urls:
            errs.append(f"{w}: duplicate url")
        urls.add(r.get("url"))
        if "d" in r and not (isinstance(r["d"], list) and set(r["d"]) <= domains):
            errs.append(f"{w}: d must list island ids")
        if shelf == "github" and not str(r.get("url", "")).startswith("https://github.com/"):
            errs.append(f"{w}: GitHub shelf links must be github.com")
        text_ok(w, r.get("title"), r.get("by"), r.get("why"))
        if r.get("access") == "open" and ND.search(r.get("licence", "")):
            errs.append(f"{w}: a no-derivatives licence is free to read, not open")

for e in errs[:40]:
    print("ERROR", e)
print(("FAIL" if errs else "PASS") + f"  skills={len(ids)}  chapters={nread} (open licence {nopen})  practice={nprac}  "
      f"books={len(data.get('books', []))}  github={len(data.get('github', []))}  git={len(data.get('git', []))}  errors={len(errs)}")
sys.exit(1 if errs else 0)

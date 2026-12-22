"""Build NEXUS-CS.

  python3 tools/build.py                 # website -> dist/ (SEO pages, sitemap, tutor endpoint config)
  python3 tools/build.py --target artifact   # Claude artifact bundle -> dist-artifact/

Settings come from site.config.json, overridable by env: SITE_URL, BASE_PATH, TUTOR_ENDPOINT, PROVIDER.
"""
import argparse
import glob
import html
import json
import os
import shutil

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
ap = argparse.ArgumentParser()
ap.add_argument("--target", choices=["site", "artifact"], default="site")
ap.add_argument("--out", help="build into this directory instead of dist/ or dist-artifact/ (a private copy for testing)")
a = ap.parse_args()

cfg = json.load(open(os.path.join(ROOT, "site.config.json"), encoding="utf-8"))
for k, env in (("site_url", "SITE_URL"), ("base_path", "BASE_PATH"), ("tutor_endpoint", "TUTOR_ENDPOINT"), ("provider", "PROVIDER")):
    if os.environ.get(env) is not None:
        cfg[k] = os.environ[env]
SITE = cfg.get("site_url", "").rstrip("/")
BASE = "/" + cfg.get("base_path", "/").strip("/") + "/" if cfg.get("base_path", "/").strip("/") else "/"
OUT = os.path.abspath(a.out) if a.out else os.path.join(ROOT, "dist" if a.target == "site" else "dist-artifact")
shutil.rmtree(OUT, ignore_errors=True)
os.makedirs(os.path.join(OUT, "data"))
os.makedirs(os.path.join(OUT, "lessons"))

E = lambda s: html.escape(str(s), quote=True)
J = lambda o: json.dumps(o, ensure_ascii=False, separators=(",", ":")).replace("<", "\\u003c")
curr = json.load(open(os.path.join(ROOT, "data", "curriculum_graph.json"), encoding="utf-8"))
DOM = {d["id"]: d for d in curr["domains"]}
NODE = {n["id"]: n for n in curr["nodes"]}
SIM = {s["id"]: s for s in curr["sims"]}
slug = lambda nid: nid.replace(".", "-")
abs_url = lambda path: (SITE + path) if SITE else path

# ---------- data ----------
bank = []
for f in sorted(glob.glob(os.path.join(ROOT, "data", "qbank", "*.json"))):
    bank.extend(json.load(open(f, encoding="utf-8")))
keep = ["id", "domain", "subtopic", "bloom_level", "type", "stem", "code_snippet", "code_lang", "options", "correct_index", "explanation", "remediation_sim_id"]
bank = [{k: q[k] for k in keep} for q in bank]
with open(os.path.join(OUT, "data", "qbank.json"), "w", encoding="utf-8") as fh:
    fh.write("[\n" + ",\n".join(json.dumps(q, ensure_ascii=False, separators=(",", ":")) for q in bank) + "\n]\n")
for name in ("library.json", "papers.json", "lectures.json", "reading.json", "mocks.json"):
    if not os.path.exists(os.path.join(ROOT, "data", name)):
        continue
    shutil.copy(os.path.join(ROOT, "data", name), os.path.join(OUT, "data", name))
# ---------- guides: one file per island, plus a small index of topic titles for search ----------
guide_index = []
guide_by_dom = {}
gdir = os.path.join(ROOT, "data", "guides")
if os.path.isdir(gdir):
    os.makedirs(os.path.join(OUT, "data", "guides"), exist_ok=True)
    for f in sorted(os.listdir(gdir)):
        if f.endswith(".json") and ".part" not in f and f != "index.json":
            g = json.load(open(os.path.join(gdir, f), encoding="utf-8"))
            with open(os.path.join(OUT, "data", "guides", f), "w", encoding="utf-8") as fh:
                json.dump(g, fh, ensure_ascii=False, separators=(",", ":"))
            for sid, sk in g.items():
                for t in sk.get("topics", []):
                    guide_index.append([sid, t["id"], t["title"]])
            guide_by_dom[f[:-5]] = g
# ---------- Guru's path (site/app/42-guide.js, 46-interview.js): data/guru/<skill>.json, the deeper layer of each chapter
# topic, bundled into ONE minified file per island (data/guru/<d>.json: {skill: {topic: {...}}}), plus one small file of
# every topic's interview questions for the mock interview (data/guru/interview.json). Files that do not parse yet
# (authors write in parallel) are skipped with a warning; islands without any guru file get no file (the app shows nothing).
GURU_SK, _guru_iv, GURU_FILES = {}, {}, 0
_udir = os.path.join(ROOT, "data", "guru")
for _f in (sorted(os.listdir(_udir)) if os.path.isdir(_udir) else []):
    _sid = _f[:-5]
    if not _f.endswith(".json") or _sid not in NODE:
        continue
    try:
        _gj = json.load(open(os.path.join(_udir, _f), encoding="utf-8"))
    except ValueError as e:
        print(f"warning: data/guru/{_f} does not parse ({e}); its Guru's path is left out of this build")
        continue
    _tp = _gj.get("topics") if isinstance(_gj, dict) else None
    _tp = {k: v for k, v in (_tp.items() if isinstance(_tp, dict) else []) if isinstance(v, dict)}
    if not _tp:
        continue
    GURU_SK[_sid] = _tp
    for _tid, _t in _tp.items():
        _qs = [[q.get("level") or "basic", q["q"], q["a"]] for q in (_t.get("interview") if isinstance(_t.get("interview"), list) else [])
               if isinstance(q, dict) and isinstance(q.get("q"), str) and isinstance(q.get("a"), str)]
        if _qs:
            _guru_iv.setdefault(_sid, {})[_tid] = _qs
if GURU_SK:
    os.makedirs(os.path.join(OUT, "data", "guru"), exist_ok=True)
    _gdoms = sorted({NODE[s_]["d"] for s_ in GURU_SK})
    for _d in _gdoms:
        with open(os.path.join(OUT, "data", "guru", _d + ".json"), "w", encoding="utf-8") as fh:
            json.dump({s_: t_ for s_, t_ in GURU_SK.items() if NODE[s_]["d"] == _d}, fh, ensure_ascii=False, separators=(",", ":"))
    with open(os.path.join(OUT, "data", "guru", "interview.json"), "w", encoding="utf-8") as fh:
        json.dump({"skills": _guru_iv}, fh, ensure_ascii=False, separators=(",", ":"))
    GURU_FILES = len(_gdoms) + 1
# ---------- study path, revision sheets, interview shelf and projects (site/app/48-path.js) ----------
# One deterministic order of all skills: longest-prerequisite-chain depth first (foundations first), then island
# order, then the skill's place on its island. Every prerequisite comes earlier. The page gets it inside CURR.
_depth = {}
def _dep(i, seen=()):
    assert i not in seen, f"prerequisite cycle at {i}"
    if i not in _depth:
        _depth[i] = 1 + max((_dep(p, seen + (i,)) for p in NODE[i]["pre"]), default=-1)
    return _depth[i]
_dord = {d["id"]: k for k, d in enumerate(curr["domains"])}
_nix = {n["id"]: k for k, n in enumerate(curr["nodes"])}
PATH = sorted(NODE, key=lambda i: (_dep(i), _dord[NODE[i]["d"]], _nix[i]))
_pos = {i: k for k, i in enumerate(PATH)}
assert len(PATH) == len(NODE) and all(_pos[p] < _pos[i] for i in PATH for p in NODE[i]["pre"]), "study path breaks a prerequisite"
PATH_LV = ["Foundations", "Core", "Advanced"]
_plv = {i: 0 if _depth[i] <= 2 else 1 if _depth[i] <= 4 else 2 for i in PATH}
_ntop = {}
for sid, _, _ in guide_index:
    _ntop[sid] = _ntop.get(sid, 0) + 1
_studio = []
try:  # the Studio's modules, with chapter counts and their first chapter, so the path can place them
    _dz = json.load(open(os.path.join(ROOT, "data", "design", "topics.json"), encoding="utf-8"))
    for m in _dz.get("modules", []):
        ts = [t for t in _dz.get("topics", []) if t.get("module") == m["id"]]
        if ts:
            _studio.append([m["id"], m["title"], [t["id"] for t in ts]])
except (OSError, ValueError, KeyError, TypeError):
    _studio = []
curr["path"] = {"order": PATH, "level": [_plv[i] for i in PATH], "topics": {i: _ntop.get(i, 0) for i in PATH}, "studio": _studio}
if os.path.isdir(gdir):
    # the guide index: topic titles for search, plus each skill's prerequisites and next step on the path ("You need / Next")
    _skills = {i: {"step": k + 1, "level": PATH_LV[_plv[i]], "pre": [[p, NODE[p]["t"]] for p in NODE[i]["pre"]],
                   "next": [PATH[k + 1], NODE[PATH[k + 1]]["t"]] if k + 1 < len(PATH) else None} for k, i in enumerate(PATH)}
    with open(os.path.join(OUT, "data", "guides", "index.json"), "w", encoding="utf-8") as fh:
        json.dump({"topics": guide_index, "skills": _skills}, fh, ensure_ascii=False, separators=(",", ":"))
# revision sheets: every topic's summary and key terms per island, plus the hand-written formula sheets, in ONE file
_sheets = {"formulas": {}, "islands": {}}
if os.path.exists(os.path.join(ROOT, "data", "sheets.json")):
    _sheets["formulas"] = json.load(open(os.path.join(ROOT, "data", "sheets.json"), encoding="utf-8")).get("islands", {})
for d in [x["id"] for x in curr["domains"]]:
    g = guide_by_dom.get(d, {})
    _sheets["islands"][d] = [{"id": n["id"], "t": [[t.get("title", ""), t.get("summary", ""), [[x.get("term", ""), x.get("def", "")] for x in t.get("terms", []) or []]]
                                                    for t in g.get(n["id"], {}).get("topics", [])]} for n in curr["nodes"] if n["d"] == d]
with open(os.path.join(OUT, "data", "sheets.json"), "w", encoding="utf-8") as fh:
    json.dump(_sheets, fh, ensure_ascii=False, separators=(",", ":"))
# the interview shelf and the projects, written by the content authors; either may be missing (the views say so)
_shelf = {}
for k in ("interview", "projects"):
    f = os.path.join(ROOT, "data", k + ".json")
    try:
        _shelf[k] = json.load(open(f, encoding="utf-8")) if os.path.exists(f) else None
    except ValueError as e:
        print(f"warning: data/{k}.json does not parse ({e}); the {k} view will say it is missing")
        _shelf[k] = None
# ---------- tests hub (site/app/49-tests.js, tools/make_tests.py): the papers with the held-out qbank2 questions in
# data/tests.json; every aptitude item (with its section; passages once each) and every coding problem (without its
# hidden tests) in the shelf, so the interview shelf shows all of them; the hidden tests in data/coding.json, fetched
# only to judge. Two files in all, whatever the number of source files.
import sys as _sys
_sys.path.insert(0, os.path.join(ROOT, "tools"))
import make_tests as _MT
_tsrc = _MT.load_sources(ROOT)
for _w in _tsrc["warn"]:
    print("warning (tests):", _w)
_tpath = os.path.join(ROOT, "data", "tests.json")
_tests = json.load(open(_tpath, encoding="utf-8")) if os.path.exists(_tpath) else None
_tapp, _apt, _pass, _coding, _hidden, _heavy = _MT.bundles(_tests or {}, _tsrc)
if _shelf.get("interview") is None and (_apt or _coding):
    _shelf["interview"] = {"coding": [], "concept": [], "aptitude": [], "behavioural": []}
if isinstance(_shelf.get("interview"), dict):
    _shelf["interview"].update({"aptitude": _apt, "coding": _coding, "passages": _pass})
if _tests is not None:
    with open(os.path.join(OUT, "data", "tests.json"), "w", encoding="utf-8") as fh:
        json.dump(_tapp, fh, ensure_ascii=False, separators=(",", ":"))
with open(os.path.join(OUT, "data", "coding.json"), "w", encoding="utf-8") as fh:
    json.dump(_hidden, fh, ensure_ascii=False, separators=(",", ":"))
# worst-case tests (tens of MB in all): one file per problem on the website, fetched on Submit and never precached;
# the artifact bundle (512 files at most) leaves them out and its judge says the large tests run on the website
if a.target == "site" and _heavy:
    os.makedirs(os.path.join(OUT, "data", "judge"), exist_ok=True)
    for _pid, _t in _heavy.items():
        with open(os.path.join(OUT, "data", "judge", _pid + ".json"), "w", encoding="utf-8") as fh:
            json.dump(_t, fh, ensure_ascii=False, separators=(",", ":"))
with open(os.path.join(OUT, "data", "shelf.json"), "w", encoding="utf-8") as fh:
    json.dump(_shelf, fh, ensure_ascii=False, separators=(",", ":"))
# ---------- sketchbook: hand-drawn notes per island and flowcharts per island (site/app/43-notes.js), minified ----------
for sub in ("notes", "flows"):
    sdir = os.path.join(ROOT, "data", sub)
    if os.path.isdir(sdir):
        os.makedirs(os.path.join(OUT, "data", sub), exist_ok=True)
        for f in sorted(os.listdir(sdir)):
            if f.endswith(".json"):
                with open(os.path.join(OUT, "data", sub, f), "w", encoding="utf-8") as fh:
                    json.dump(json.load(open(os.path.join(sdir, f), encoding="utf-8")), fh, ensure_ascii=False, separators=(",", ":"))
# ---------- storybooks: one file per island, plus a small index for the shelf (Agent B) ----------
STORY_IX = []
sdir = os.path.join(ROOT, "data", "stories")
if os.path.isdir(sdir):
    os.makedirs(os.path.join(OUT, "data", "stories"), exist_ok=True)
    for d in [x["id"] for x in curr["domains"]]:
        f = os.path.join(sdir, d + ".json")
        if os.path.exists(f):
            st = json.load(open(f, encoding="utf-8"))
            with open(os.path.join(OUT, "data", "stories", d + ".json"), "w", encoding="utf-8") as fh:
                json.dump(st, fh, ensure_ascii=False, separators=(",", ":"))
            STORY_IX.append({"d": d, "title": st["title"], "tagline": st.get("tagline", ""), "pages": len(st["pages"])})
    with open(os.path.join(OUT, "data", "stories", "index.json"), "w", encoding="utf-8") as fh:
        json.dump(STORY_IX, fh, ensure_ascii=False, separators=(",", ":"))
lectures = {e["node"]: e["videos"] for e in json.load(open(os.path.join(ROOT, "data", "lectures.json"), encoding="utf-8"))}
reading = json.load(open(os.path.join(ROOT, "data", "reading.json"), encoding="utf-8")).get("skills", {})

# ---------- lessons ----------
shutil.copy(os.path.join(ROOT, "site", "lessons", "kit.js"), os.path.join(OUT, "lessons", "kit.js"))
# ---------- code playground: the runner, the SQL engine and a starter program per skill ----------
os.makedirs(os.path.join(OUT, "play"), exist_ok=True)
for f in ("play.js", "papersql.js"):
    if os.path.exists(os.path.join(ROOT, "site", "play", f)):
        shutil.copy(os.path.join(ROOT, "site", "play", f), os.path.join(OUT, "play", f))
if os.path.exists(os.path.join(ROOT, "data", "snippets.json")):
    shutil.copy(os.path.join(ROOT, "data", "snippets.json"), os.path.join(OUT, "data", "snippets.json"))
# ---------- simulations: every site/sims/<id>.js named in the curriculum ships and is marked playable ----------
os.makedirs(os.path.join(OUT, "sims"), exist_ok=True)
shutil.copy(os.path.join(ROOT, "site", "sims", "simkit.js"), os.path.join(OUT, "sims", "simkit.js"))
for sim in curr["sims"]:
    f = os.path.join(ROOT, "site", "sims", sim["id"] + ".js")
    if os.path.exists(f):
        shutil.copy(f, os.path.join(OUT, "sims", sim["id"] + ".js"))
        sim["status"] = "playable"
for d in DOM:
    shutil.copy(os.path.join(ROOT, "site", "lessons", d + ".js"), os.path.join(OUT, "lessons", d + ".js"))
# ---------- System Design Studio (site/app/47-design.js): chapters and case studies minified, its games, and which games shipped ----------
DESIGN_GAMES = ["scale-quest", "cache-clash", "shard-shuffle", "partition-panic", "queue-quay", "outage-drill", "estimate-it", "blueprint-board"]
os.makedirs(os.path.join(OUT, "data", "design"), exist_ok=True)
ddir = os.path.join(ROOT, "data", "design")
for f in (sorted(os.listdir(ddir)) if os.path.isdir(ddir) else []):
    if f in ("topics.json", "cases.json"):
        with open(os.path.join(OUT, "data", "design", f), "w", encoding="utf-8") as fh:
            json.dump(json.load(open(os.path.join(ddir, f), encoding="utf-8")), fh, ensure_ascii=False, separators=(",", ":"))
shipped = [g for g in DESIGN_GAMES if os.path.exists(os.path.join(ROOT, "site", "sims", g + ".js"))]
for g in shipped:
    shutil.copy(os.path.join(ROOT, "site", "sims", g + ".js"), os.path.join(OUT, "sims", g + ".js"))
with open(os.path.join(OUT, "data", "design", "games.json"), "w", encoding="utf-8") as fh:
    json.dump(shipped, fh)

# ---------- Algorithm Lab: engine + modules, and an index the app lists without loading every module ----------
import subprocess
os.makedirs(os.path.join(OUT, "algos"), exist_ok=True)
for f in sorted(glob.glob(os.path.join(ROOT, "site", "algos", "*.js"))):
    shutil.copy(f, os.path.join(OUT, "algos", os.path.basename(f)))
ALGOS = json.loads(subprocess.run(["node", os.path.join(ROOT, "tools", "algo_index.js")], capture_output=True, text=True, check=True).stdout)
os.makedirs(os.path.join(OUT, "data"), exist_ok=True)
with open(os.path.join(OUT, "data", "algos.json"), "w", encoding="utf-8") as fh:
    json.dump(ALGOS, fh, ensure_ascii=False, separators=(",", ":"))

# ---------- the app page ----------
page = open(os.path.join(ROOT, "site", "index.html"), encoding="utf-8").read()
sched = open(os.path.join(ROOT, "site", "sched.js"), encoding="utf-8").read()
# the app is a set of ordered modules in site/app/, joined into one block-scoped script
mods = sorted(glob.glob(os.path.join(ROOT, "site", "app", "*.js")))
app = "\n".join(f"// ---- {os.path.basename(m)} ----\n" + open(m, encoding="utf-8").read() for m in mods)
for marker in ("/*@CURRICULUM@*/null", "/*@SCHED@*/", "/*@APP@*/", "<!--@HEAD@-->", "<!--@CONFIG@-->", "<!--@NOSCRIPT@-->"):
    assert page.count(marker) == 1, marker
page = page.replace("/*@CURRICULUM@*/null", J(curr)).replace("/*@SCHED@*/", sched).replace("/*@APP@*/", app)
DESC = (f"Learn computer science by playing with it: 64 illustrated lessons you can step through and break, eight island games, "
        f"{len(bank):,} practice and exam questions, seven timed mock exams, a code playground, lectures and a live research shelf.")
# ---------- OpenArt images (optional: the page draws SVG for any that are missing) ----------
art_index = {}
art_src = os.path.join(ROOT, "site", "assets", "art")
art_alt = {}
for x in json.load(open(os.path.join(ROOT, "docs", "openart_batch_manifest.json"), encoding="utf-8"))["assets"]:
    if x["kind"] == "concept_illustration":  # describe the scene; every other image is decoration
        scene = x["prompt"].split("illustration of an idea: ", 1)[-1].split(", #", 1)[0]
        art_alt[x["id"]] = "Paper illustration: " + scene
if os.path.isdir(art_src):
    os.makedirs(os.path.join(OUT, "assets", "art"), exist_ok=True)
    webps = sorted(f for f in os.listdir(art_src) if f.endswith(".webp"))
    if a.target == "artifact":
        # an artifact holds at most 512 files, so its bundle takes pictures by teaching value until a fixed
        # budget is used: the app's own art, game backdrops, badges and cast, storybooks, sketchbook scenes,
        # the System Design Studio, then topic illustrations. Lab family covers and the welcome page's art
        # (the welcome page is site-only) are left out. Every place without a picture draws its fallback.
        ART_CAP = 392 - GURU_FILES  # the Guru's path files (one per island plus the interview index) take their place
        rank = [("bg-", "banner-", "icon-", "boss-", "sim-", "concept-"), ("env-", "achv-", "char-"), ("story-",),
                ("scene-",), ("dz-hero", "dz-map", "dz-mod-", "dzg-", "dzc-"), ("dz-",), ("topic-",)]
        def tier(f):
            return next((i for i, ps in enumerate(rank) if f.startswith(ps)), None)
        seen = {}
        def order(f):  # topic illustrations take turns across islands
            if not f.startswith("topic-"):
                return (tier(f), 0, f)
            d = f.split("-")[1]
            seen[d] = seen.get(d, -1) + 1
            return (tier(f), seen[d], f)
        keep = [f for _, f in sorted((order(f), f) for f in webps if tier(f) is not None)][:ART_CAP]
        webps = sorted(keep)
    for f in webps:
        shutil.copy(os.path.join(art_src, f), os.path.join(OUT, "assets", "art", f))
        art_index[f[:-5]] = {"s": "assets/art/" + f, "a": art_alt.get(f[:-5], "")}
with open(os.path.join(OUT, "data", "art-index.json"), "w", encoding="utf-8") as fh:
    json.dump(art_index, fh, separators=(",", ":"))
if a.target == "artifact":
    shutil.copy(os.path.join(ROOT, "site", "assets", "og.png"), os.path.join(OUT, "thumb.png"))
    page = (page.replace("<!--@HEAD@-->", '<link rel="artifact-thumbnail" href="thumb.png">')
            .replace("<!--@CONFIG@-->", "").replace("<!--@NOSCRIPT@-->", ""))
else:
    os.makedirs(os.path.join(OUT, "assets"), exist_ok=True)
    for f in ("og.png", "icon.svg", "icon-192.png", "icon-512.png", "icon-maskable.png", "apple-touch-icon.png"):
        shutil.copy(os.path.join(ROOT, "site", "assets", f), os.path.join(OUT, "assets", f))
    ld = {"@context": "https://schema.org", "@type": "Course", "name": "NEXUS-CS Paper World", "description": DESC,
          "isAccessibleForFree": True, "inLanguage": "en", "provider": {"@type": "Organization", "name": cfg["provider"]},
          "teaches": [d["full"] for d in curr["domains"]],
          "hasPart": [{"@type": "LearningResource", "name": n["t"], "url": abs_url(f"{BASE}skills/{slug(n['id'])}/")} for n in curr["nodes"]]}
    head = (f'<meta name="description" content="{E(DESC)}">\n'
            + (f'<link rel="canonical" href="{E(SITE + BASE)}">\n' if SITE else "")
            + f'<meta property="og:type" content="website">\n<meta property="og:title" content="NEXUS-CS Paper World">\n'
            f'<meta property="og:description" content="{E(DESC)}">\n<meta property="og:image" content="{E(abs_url(BASE + "assets/og.png"))}">\n'
            '<meta name="twitter:card" content="summary_large_image">\n<meta name="theme-color" content="#7cc3df">\n'
            '<link rel="manifest" href="manifest.webmanifest">\n<link rel="icon" href="assets/icon.svg" type="image/svg+xml">\n'
            '<link rel="apple-touch-icon" href="assets/apple-touch-icon.png">\n<meta name="apple-mobile-web-app-capable" content="yes">\n'
            f'<script type="application/ld+json">{J(ld)}</script>')
    conf = {"site": True, "tutorEndpoint": cfg.get("tutor_endpoint", "")}
    page = page.replace("<!--@HEAD@-->", head).replace("<!--@CONFIG@-->", f"<script>window.NEXUS_CONFIG={J(conf)}</script>")
    # a crawlable list of every skill, for readers and crawlers without JavaScript
    noscript = ("<noscript><div class=\"nos\"><h1>Nexus: the paper world of CS</h1><p>The world needs JavaScript. Every skill also has its own page:</p>" + "".join(
        f"<h2>{E(d['name'])}</h2><ul>" + "".join(f'<li><a href="{BASE}skills/{slug(n["id"])}/">{E(n["t"])}</a></li>' for n in curr["nodes"] if n["d"] == d["id"]) + "</ul>"
        for d in curr["domains"]) + "</div></noscript>")
    page = page.replace("<!--@NOSCRIPT@-->", noscript)
open(os.path.join(OUT, "index.html"), "w", encoding="utf-8").write(page)

# ---------- static SEO pages (website only) ----------
CSS = """:root{color-scheme:light dark;--bg:light-dark(#e4d3b2,#1d1b19);--sheet:light-dark(#fffdf8,#2a2d3a);--ink:light-dark(#2b2420,#f2ede4);--mute:light-dark(#6d6056,#bdb5a8);--line:light-dark(#ddd0b8,#4a4e5f);--shade:light-dark(#c4ad84,#0b0b10);--tint:light-dark(#f4ecdd,#353949);--red:light-dark(#c8202f,#ff6b78)}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--ink);font:17px/1.6 "Nunito",system-ui,sans-serif}
a{color:inherit}header{background:#7cc3df;padding:10px max(5vw,16px);display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:6px 16px}header a{font:600 20px "Fredoka",system-ui;text-decoration:none;color:#2b2420}header nav{display:flex;flex-wrap:wrap;gap:4px 14px}header nav a{font:800 15px "Nunito",system-ui;padding:8px 0}header nav a:hover{text-decoration:underline}
main{max-width:860px;margin:28px auto;padding:0 16px}.sheet{background:var(--sheet);border-radius:8px;box-shadow:0 1px 0 var(--line),5px 6px 0 var(--shade);padding:clamp(18px,4vw,34px);border-top:7px solid var(--dc)}
h1,h2,h3{font-family:"Fredoka",system-ui,sans-serif;font-weight:600;line-height:1.1}h1{font-size:clamp(30px,5vw,44px);margin:6px 0 12px}h2{font-size:22px;margin:28px 0 10px}
.crumb{font-weight:800;font-size:14px;color:var(--mute)}.aha{font:600 26px/1.2 "Caveat",cursive;background:color-mix(in srgb,var(--dc) 16%,var(--sheet));padding:12px 16px;border-radius:6px}
.btn{display:inline-block;margin:10px 0;padding:12px 18px;border-radius:10px;background:var(--ink);color:var(--sheet);font-weight:800;text-decoration:none}
ul{padding-left:22px}li{margin:4px 0}.mis li::marker{color:var(--red)}.vid{display:block;padding:10px 12px;margin:8px 0;border:1.5px solid var(--line);border-radius:8px;background:var(--tint);text-decoration:none}.vid b{display:block}.vid small{color:var(--mute);font-weight:700}
pre{background:#1f2430;color:#f3efe6;padding:12px;border-radius:6px;overflow-x:auto;font-size:14px}details{margin-top:8px;padding:10px 12px;border-radius:6px;background:var(--tint)}
.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,240px),1fr));gap:14px}.card{padding:14px;border-radius:8px;background:var(--sheet);border-left:6px solid var(--dc);text-decoration:none;display:block}
footer{max-width:860px;margin:30px auto 40px;padding:0 16px;color:var(--mute);font-size:14px}
section{border-top:1.5px dashed var(--line);margin-top:22px;padding-top:6px}h3{font-size:20px;margin:16px 0 8px}h4{margin:14px 0 6px}code{font-size:.92em}
.tw{overflow-x:auto}table{border-collapse:collapse;margin:8px 0}th,td{border:1px solid var(--line);padding:5px 9px;text-align:left;vertical-align:top}
.pic{background:var(--tint);padding:10px 12px;border-radius:6px}.sum{border-left:4px solid var(--dc);padding-left:10px}.toc{columns:2 240px}dt{font-weight:800}dd{margin:0 0 6px 14px}"""
CSS += ".guru{margin-top:16px;padding:4px 14px 10px;border:2px dashed var(--line);border-radius:8px}.guru .gh{font-size:18px}.guru h5{font-size:14px;text-transform:uppercase;letter-spacing:.04em;color:var(--mute);margin:16px 0 4px}.gx{border-left:4px solid var(--dc);padding-left:10px;margin:10px 0}"  # Guru's path (static skill pages)
FONTS = '<link rel="preconnect" href="https://fonts.googleapis.com"><link href="https://fonts.googleapis.com/css2?family=Caveat:wght@600&family=Fredoka:wght@600&family=Nunito:wght@400;700;800&display=swap" rel="stylesheet">'



# ---- the written guide, rendered into each static skill page (same safe markdown subset as site/app/42-guide.js) ----
import re as _re


def md_inline(s):
    s = E(s)
    s = _re.sub(r"`([^`]+)`", r"<code>\1</code>", s)
    s = _re.sub(r"\*\*([^*]+)\*\*", r"<b>\1</b>", s)
    return _re.sub(r"(^|[\s(])_([^_]+)_(?=[\s).,;:!?]|$)", r"\1<i>\2</i>", s)


def md_cells(r):
    r = r.strip()
    r = r[1:] if r.startswith("|") else r
    r = r[:-1] if r.endswith("|") and not r.endswith("\\|") else r
    out, c, tick, j = [], "", False, 0
    while j < len(r):
        ch = r[j]
        if ch == "\\" and r[j + 1:j + 2] == "|":
            c += "|"; j += 2; continue
        if ch == "`":
            tick = not tick
        if ch == "|" and not tick:
            out.append(c.strip()); c = ""; j += 1; continue
        c += ch; j += 1
    out.append(c.strip())
    return out


def md_block(t):
    L, out, i = str(t or "").replace("\r", "").split("\n"), [], 0
    blockstart = _re.compile(r"^(```|\||\s*[-*] |\s*\d+[.)] |#{1,4} )")
    while i < len(L):
        l = L[i]
        if l.startswith("```"):
            buf = []; i += 1
            while i < len(L) and not L[i].startswith("```"):
                buf.append(L[i]); i += 1
            i += 1
            out.append(f"<pre><code>{E(chr(10).join(buf))}</code></pre>"); continue
        if l.startswith("|"):
            rows = []
            while i < len(L) and L[i].startswith("|"):
                rows.append(L[i]); i += 1
            body = [r for r in rows if not _re.match(r"^\|[\s:|-]+\|?$", r)]
            if body:
                out.append('<div class="tw"><table><thead><tr>' + "".join(f"<th>{md_inline(c)}</th>" for c in md_cells(body[0])) + "</tr></thead><tbody>"
                           + "".join("<tr>" + "".join(f"<td>{md_inline(c)}</td>" for c in md_cells(r)) + "</tr>" for r in body[1:]) + "</tbody></table></div>")
            continue
        m = _re.match(r"^\s*([-*]|\d+[.)]) ", l)
        if m:
            tag = "ul" if m.group(1) in "-*" else "ol"; it = []
            pat = r"^\s*[-*] " if tag == "ul" else r"^\s*\d+[.)] "
            while i < len(L) and _re.match(pat, L[i]):
                it.append(_re.sub(pat, "", L[i])); i += 1
            out.append(f"<{tag}>" + "".join(f"<li>{md_inline(x)}</li>" for x in it) + f"</{tag}>"); continue
        if _re.match(r"^#{1,4} ", l):
            out.append(f"<h4>{md_inline(_re.sub(r'^#+ ', '', l))}</h4>"); i += 1; continue
        if not l.strip():
            i += 1; continue
        p_ = []
        while i < len(L) and L[i].strip() and not blockstart.match(L[i]):
            p_.append(L[i]); i += 1
        out.append(f"<p>{md_inline(' '.join(p_))}</p>")
    return "".join(out)


GUIDE_DATA = {}
for _d in [x["id"] for x in curr["domains"]]:
    _p = os.path.join(ROOT, "data", "guides", f"{_d}.json")
    if os.path.exists(_p):
        GUIDE_DATA.update(json.load(open(_p, encoding="utf-8")))


GURU_LV = {"basic": "Basic", "exam": "Exam style", "tricky": "Tricky", "intermediate": "Intermediate", "senior": "Senior"}


def guru_html(nid, tid):
    """The topic's Guru's path (data/guru/<skill>.json) for the static page: every part shown, reveals as <details>."""
    t = GURU_SK.get(nid, {}).get(tid)
    if not t:
        return ""
    L = lambda k: t.get(k) if isinstance(t.get(k), list) else []
    h = '<div class="guru"><h4 class="gh">Guru\'s path</h4>'
    if t.get("first_principles"):
        h += "<h5>First principles</h5>" + md_block(t["first_principles"])
    if t.get("intuition"):
        h += "<h5>The picture</h5>" + md_block(t["intuition"])
    if L("steps"):
        h += "<h5>Step by step</h5><ol>" + "".join(f"<li>{md_block(x)}</li>" for x in L("steps") if isinstance(x, str)) + "</ol>"
    ex = [e for e in L("examples") if isinstance(e, dict)]
    if ex:
        h += "<h5>Worked examples</h5>"
        for e in ex:
            c = e.get("code") if isinstance(e.get("code"), dict) else None
            h += (f'<div class="gx"><p><b>{E(e.get("title", ""))}</b> <small>({E(GURU_LV.get(e.get("level"), e.get("level", "")))})</small></p>'
                  + md_block(e.get("problem", "")) + md_block(e.get("solution", ""))
                  + (f"<pre><code>{E(c.get('src', ''))}</code></pre>" + (f"<p><small>Output</small></p><pre><code>{E(c['output'])}</code></pre>" if c.get("output") else "") if c else "")
                  + "</div>")
    if t.get("exam_angle"):
        h += "<h5>How it is examined</h5>" + md_block(t["exam_angle"])
    pr = [x for x in L("practice") if isinstance(x, dict)]
    if pr:
        h += "<h5>Practise</h5><ol>" + "".join(f'<li>{md_block(x.get("q", ""))}<details><summary>Hint</summary><p>{md_inline(x.get("hint", ""))}</p></details>'
                                               f'<details><summary>Solution</summary>{md_block(x.get("solution", ""))}</details></li>' for x in pr) + "</ol>"
    iv = [x for x in L("interview") if isinstance(x, dict)]
    if iv:
        h += "<h5>Interview questions</h5><ol>" + "".join(f'<li><p><b>{md_inline(x.get("q", ""))}</b> <small>({E(GURU_LV.get(x.get("level"), x.get("level", "")))})</small></p>'
                                                         f'<details><summary>Model answer</summary>{md_block(x.get("a", ""))}</details></li>' for x in iv) + "</ol>"
    if L("remember"):
        h += '<div class="sum"><b>Remember</b><ul>' + "".join(f"<li>{md_inline(x)}</li>" for x in L("remember") if isinstance(x, str)) + "</ul></div>"
    return h + "</div>"


def guide_html(nid):
    g = GUIDE_DATA.get(nid)
    if not g:
        return ""
    ts = g["topics"]
    h = '<h2 id="chapter">The chapter</h2>' + (f"<p>{md_inline(g['intro'])}</p>" if g.get("intro") else "")
    h += '<ol class="toc">' + "".join(f'<li><a href="#{E(t["id"])}">{E(t["title"])}</a></li>' for t in ts) + "</ol>"
    for k, t in enumerate(ts, 1):
        ex, ck = t.get("example"), t.get("check")
        h += f'<section id="{E(t["id"])}"><h3>{k}. {E(t["title"])}</h3>' + md_block(t["body"])
        if t.get("analogy"):
            h += f'<p class="pic"><b>Picture it.</b> {md_inline(t["analogy"])}</p>'
        if ex and ex.get("code"):
            h += f"<h4>Example</h4><pre><code>{E(ex['code'])}</code></pre>" + (f"<p><small>Output</small></p><pre><code>{E(ex['output'])}</code></pre>" if ex.get("output") else "")
        if t.get("mistakes"):
            h += "<h4>Common mistakes</h4><ul class=\"mis\">" + "".join(f"<li>{md_inline(m)}</li>" for m in t["mistakes"]) + "</ul>"
        if t.get("terms"):
            h += "<h4>Key terms</h4><dl>" + "".join(f"<dt>{E(x['term'])}</dt><dd>{md_inline(x['def'])}</dd>" for x in t["terms"]) + "</dl>"
        if ck:
            h += (f"<h4>Quick check</h4><p>{md_inline(ck['q'])}</p><ol type=\"A\">" + "".join(f"<li>{md_inline(o)}</li>" for o in ck["options"]) + "</ol>"
                  f'<details><summary>Show the answer</summary><p><b>{"ABCD"[ck["answer"]]}.</b> {md_inline(ck["why"])}</p></details>')
        if t.get("summary"):
            h += f'<p class="sum"><b>In short:</b> {md_inline(t["summary"])}</p>'
        h += guru_html(nid, t["id"])
        h += "</section>"
    return h

def shell(path, title, desc, body, color, ld):
    canon = f'<link rel="canonical" href="{E(abs_url(path))}">' if SITE else ""
    return (f'<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'
            f'<title>{E(title)}</title><meta name="description" content="{E(desc)}">{canon}'
            f'<meta property="og:title" content="{E(title)}"><meta property="og:description" content="{E(desc)}"><meta property="og:image" content="{E(abs_url(BASE + "assets/og.png"))}">'
            f'{FONTS}<style>{CSS}</style><script type="application/ld+json">{J(ld)}</script></head>'
            f'<body style="--dc:{color}"><header><a href="{BASE}">NEXUS-CS Paper World</a><nav><a href="{BASE}welcome/">About Nexus</a><a href="{BASE}skills/">All skills</a><a href="{BASE}#atlas">Open the app</a></nav></header><main>{body}</main>'
            f'<footer>Part of NEXUS-CS Paper World, a free, illustrated atlas of computer science. Lecture links point to independent creators on YouTube.</footer></body></html>')


def write(path, text):
    full = os.path.join(OUT, path.strip("/"), "index.html")
    os.makedirs(os.path.dirname(full), exist_ok=True)
    open(full, "w", encoding="utf-8").write(text)


urls = [BASE]
if a.target == "site":
    first_q = {}
    for q in bank:
        first_q.setdefault(q["subtopic"], q)
    kids = {}
    for n in curr["nodes"]:
        for p in n["pre"]:
            kids.setdefault(p, []).append(n["id"])
    link = lambda nid: f'<a href="{BASE}skills/{slug(nid)}/">{E(NODE[nid]["t"])}</a>'
    for n in curr["nodes"]:
        d = DOM[n["d"]]
        path = f"{BASE}skills/{slug(n['id'])}/"
        q = first_q.get(n["id"])
        vids = lectures.get(n["id"], [])
        body = (f'<div class="sheet"><div class="crumb"><a href="{BASE}domains/{d["id"]}/">{E(d["name"])}</a></div><h1>{E(n["t"])}</h1>'
                f'<p class="aha">{E(n["aha"])}</p><a class="btn" href="{BASE}#skill-{slug(n["id"])}">Open the interactive lesson</a>'
                f'<h2>Three common misreadings</h2><ul class="mis">' + "".join(f"<li>{E(m)}</li>" for m in n["mis"]) + "</ul>"
                + guide_html(n["id"])
                + (f'<h2>Watch</h2>' + "".join(f'<a class="vid" href="{E(v["url"])}" rel="noopener"><b>{E(v["title"])}</b><small>{E(v["channel"])}, {"deep dive" if v["kind"] == "lecture" else "quick explainer"}</small><br>{E(v["why"])}</a>' for v in vids) if vids else "")
                + (f'<h2>Read next</h2><ul>' + "".join(f'<li><a href="{E(r["url"])}" rel="noopener">{E(r.get("part") or r["title"])}</a>, {E(r["title"])}{", " + E(r["by"]) if r.get("by") else ""}{" (" + E(r["licence"]) + ")" if r.get("licence") else ""}</li>' for r in reading.get(n["id"], {}).get("read", [])) + "</ul>" if reading.get(n["id"], {}).get("read") else "")
                + (f'<h2>Practise</h2><ul>' + "".join(f'<li><a href="{E(r["url"])}" rel="noopener">{E(r["title"])}</a>: {E(r.get("what", ""))}</li>' for r in reading.get(n["id"], {}).get("practise", [])) + "</ul>" if reading.get(n["id"], {}).get("practise") else "")
                + (f'<h2>Needs first</h2><ul>' + "".join(f"<li>{link(p)}</li>" for p in n["pre"]) + "</ul>" if n["pre"] else "")
                + (f'<h2>Opens up</h2><ul>' + "".join(f"<li>{link(c)}</li>" for c in kids.get(n["id"], [])) + "</ul>" if kids.get(n["id"]) else "")
                + (f'<h2>Try a question</h2><p><b>{E(q["stem"])}</b></p>' + (f'<pre><code>{E(q["code_snippet"])}</code></pre>' if q.get("code_snippet") else "")
                   + "<ol type=\"A\">" + "".join(f"<li>{E(o)}</li>" for o in q["options"]) + "</ol>"
                   + f'<details><summary>Show the answer</summary><p><b>{"ABCD"[q["correct_index"]]}.</b> {E(q["explanation"])}</p></details>' if q else "")
                + f'<h2>Play it</h2><p><a href="{BASE}#sim-{E(d["sim"])}">{E(SIM[d["sim"]]["name"])}</a>: {E(SIM[d["sim"]]["pitch"])}</p></div>')
        ld = {"@context": "https://schema.org", "@type": "LearningResource", "name": n["t"], "description": n["aha"], "teaches": n["t"],
              "learningResourceType": "Interactive lesson", "isAccessibleForFree": True, "inLanguage": "en", "url": abs_url(path),
              "isPartOf": {"@type": "Course", "name": "NEXUS-CS Paper World"}}
        write(path, shell(path, f"{n['t']}: how it works | NEXUS-CS", n["aha"], body, d["color"], ld))
        urls.append(path)
    for d in curr["domains"]:
        path = f"{BASE}domains/{d['id']}/"
        ns = [n for n in curr["nodes"] if n["d"] == d["id"]]
        body = (f'<div class="sheet"><div class="crumb"><a href="{BASE}skills/">All skills</a></div><h1>{E(d["full"])}</h1><p>{E(d["topics"])}.</p>'
                f'<a class="btn" href="{BASE}#atlas">Visit the {E(d["name"])} island</a><h2>Skills</h2><div class="grid">'
                + "".join(f'<a class="card" href="{BASE}skills/{slug(n["id"])}/"><b>{E(n["t"])}</b><br>{E(n["aha"])}</a>' for n in ns) + "</div></div>")
        ld = {"@context": "https://schema.org", "@type": "Course", "name": d["full"], "description": d["topics"], "isAccessibleForFree": True,
              "provider": {"@type": "Organization", "name": cfg["provider"]}}
        write(path, shell(path, f"{d['full']} | NEXUS-CS", f"{d['full']}: {d['topics']}.", body, d["color"], ld))
        urls.append(path)
    path = f"{BASE}skills/"
    body = '<div class="sheet"><h1>All 64 skills</h1>' + "".join(
        f'<h2><a href="{BASE}domains/{d["id"]}/">{E(d["full"])}</a></h2><ul>' + "".join(f"<li>{link(n['id'])}</li>" for n in curr["nodes"] if n["d"] == d["id"]) + "</ul>" for d in curr["domains"]) + "</div>"
    write(path, shell(path, "All skills | NEXUS-CS", "Every skill in the NEXUS-CS atlas of computer science, grouped by domain.", body, "#5a7ec8",
                      {"@context": "https://schema.org", "@type": "CollectionPage", "name": "All skills"}))
    urls.append(path)
    # ---------- the welcome page: dist/welcome/index.html from site/landing/ (Agent B) ----------
    land = open(os.path.join(ROOT, "site", "landing", "index.html"), encoding="utf-8").read()
    LART = json.loads(subprocess.run(["node", os.path.join(ROOT, "site", "landing", "art.js")], capture_output=True, text=True, check=True).stdout)
    plan_alt = {}
    if os.path.exists(os.path.join(ROOT, "docs", "art_plan.json")):
        plan_alt = {x["id"]: x.get("alt", "") for x in json.load(open(os.path.join(ROOT, "docs", "art_plan.json"), encoding="utf-8"))["assets"] if x["id"].startswith("landing-")}
    has_art = lambda i: os.path.exists(os.path.join(ROOT, "site", "assets", "art", i + ".webp"))
    def lart(i, fallback, eager=False):
        if has_art(i):
            return f'<img src="{BASE}assets/art/{i}.webp" alt="{E(plan_alt.get(i, ""))}" width="1600" height="900" decoding="async"{" fetchpriority=\"high\"" if eager else " loading=\"lazy\""}>'
        return fallback
    def panel(kind):  # drawn 16:9 fallbacks in the paper style for the feature rows
        sky = '<defs><linearGradient id="pg{0}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" class="sa"/><stop offset="1" class="sb"/></linearGradient></defs><rect width="640" height="360" fill="url(#pg{0})"/>'.format(kind)
        desk = '<rect y="250" width="640" height="110" class="kr"/><rect y="250" width="640" height="10" class="krd"/>'
        cols = [d["color"] for d in curr["domains"]]
        if kind == "games":
            o = sky + desk
            for i, d in enumerate(curr["domains"][:4]):
                x = 40 + i * 150
                o += f'<rect x="{x}" y="150" width="130" height="110" rx="6" fill="{d["color"]}"/><rect x="{x+65}" y="150" width="65" height="110" rx="6" fill="#000" opacity=".15"/><svg x="{x+5}" y="120" width="120" height="120" viewBox="-125 -142 250 250">' + LART["islands"][d["id"]].split(">", 1)[1].rsplit("</svg>", 1)[0] + "</svg>"
            return f'<svg class="panel" viewBox="0 0 640 360" role="img" aria-label="Four island games set out like dioramas on a workshop table">{o}</svg>'
        if kind == "lab":
            hs = [60, 120, 90, 170, 40, 140, 110, 200, 75]
            o = sky + desk + "".join(f'<rect x="{60+i*34}" y="{250-h}" width="26" height="{h}" rx="3" fill="{cols[1] if i != 3 else "#c8202f"}"/><rect x="{73+i*34}" y="{250-h}" width="13" height="{h}" fill="#000" opacity=".14"/>' for i, h in enumerate(hs))
            P = [(430, 90), (520, 60), (590, 130), (480, 170), (560, 210)]
            o += '<path d="M430,90 L520,60 L590,130 L560,210 L480,170 Z M520,60 L480,170" fill="none" stroke="#3b2f2a" stroke-width="3"/><path d="M430,90 L520,60 L590,130" fill="none" stroke="#c8202f" stroke-width="6" stroke-linecap="round"/>'
            o += "".join(f'<circle cx="{x}" cy="{y}" r="15" fill="{cols[4]}" stroke="#fff" stroke-opacity=".6" stroke-width="2"/>' for x, y in P)
            return f'<svg class="panel" viewBox="0 0 640 360" role="img" aria-label="Sorting bars and a small graph with its shortest path lit up">{o}</svg>'
        if kind == "chapters":
            o = '<rect width="640" height="360" class="kr"/>'
            o += '<g transform="rotate(-4 170 170)"><rect x="60" y="60" width="200" height="250" rx="4" fill="#fffdf8"/>' + "".join(f'<rect x="84" y="{100+k*22}" width="{150 - (k % 3) * 30}" height="8" rx="4" fill="#cfc3ad"/>' for k in range(8)) + '<rect x="120" y="48" width="80" height="22" fill="#f5e3a0" opacity=".85"/></g>'
            o += '<path d="M300,120 C360,96 420,96 470,116 C520,96 580,96 620,120 V320 C580,298 520,298 470,318 C420,298 360,298 300,320 Z" fill="#fffdf8"/><path d="M470,116 V318" stroke="#ddd0b8" stroke-width="3"/>'
            o += "".join(f'<rect x="{322 if k < 6 else 490}" y="{140+(k%6)*22}" width="120" height="7" rx="3" fill="#cfc3ad"/>' for k in range(12))
            o += f'<path d="M300,120 C360,96 420,96 470,116 V318 C420,298 360,298 300,320 Z" fill="{cols[0]}" opacity=".12"/>'
            return f'<svg class="panel" viewBox="0 0 640 360" role="img" aria-label="An open storybook and a taped study sheet on a kraft desk">{o}</svg>'
        if kind == "exams":
            import math
            o = sky + '<path d="M0,360 L120,230 L220,280 L330,170 L440,240 L560,120 L640,170 V360 Z" class="krd"/><path d="M-10,330 C120,300 160,250 260,250 S420,200 500,160 S600,110 650,100" fill="none" stroke="#fffdf8" stroke-width="5" stroke-dasharray="2 10" stroke-linecap="round"/>'
            for k in range(7):
                x, y = 40 + k * 92, 300 - k * 30
                pts = " ".join(f"{x + (24 if j % 2 else 30) * math.cos(j * math.pi / 8):.1f},{y + (24 if j % 2 else 30) * math.sin(j * math.pi / 8):.1f}" for j in range(16))
                o += f'<polygon points="{pts}" fill="{cols[k]}"/><circle cx="{x}" cy="{y}" r="17" fill="#fffdf8"/><text x="{x}" y="{y+6}" text-anchor="middle" font-family="Fredoka,system-ui" font-weight="600" font-size="16" fill="#2b2420">{"I II III IV V VI VII".split()[k]}</text>'
            return f'<svg class="panel" viewBox="0 0 640 360" role="img" aria-label="Seven scalloped stamp badges, numbered one to seven, climbing a mountain path">{o}</svg>'
    fams = {}
    for r in ALGOS:
        fams[r[4]] = fams.get(r[4], 0) + 1
    top_f = sorted(fams.items(), key=lambda kv: -kv[1])[:14]
    n_topics = len(guide_index)
    first = [n for n in curr["nodes"] if n["d"] == curr["domains"][0]["id"]][0]
    lnd_desc = (f"Learn computer science in a free paper world you can play: {len(curr['nodes'])} skills on eight islands, each with an interactive lesson, "
                f"a game, a written chapter and practice questions, plus {len(ALGOS)} step-through algorithms and seven timed mock exams.")
    og_img = abs_url(BASE + ("assets/art/landing-hero.webp" if has_art("landing-hero") else "assets/og.png"))
    lhead = (f'<meta name="description" content="{E(lnd_desc)}">' + (f'<link rel="canonical" href="{E(SITE + BASE)}welcome/">' if SITE else "")
             + '<meta property="og:type" content="website"><meta property="og:site_name" content="Nexus">'
             + '<meta property="og:title" content="Nexus: learn computer science in a paper world you can play">'
             + f'<meta property="og:description" content="{E(lnd_desc)}"><meta property="og:image" content="{E(og_img)}">'
             + (f'<meta property="og:url" content="{E(SITE + BASE)}welcome/">' if SITE else "")
             + '<meta name="twitter:card" content="summary_large_image"><meta name="theme-color" content="#7cc3df">'
             + f'<link rel="icon" href="{BASE}assets/icon.svg" type="image/svg+xml"><link rel="apple-touch-icon" href="{BASE}assets/apple-touch-icon.png">'
             + '<script type="application/ld+json">' + J({"@context": "https://schema.org", "@type": "WebSite", "name": "Nexus", "description": lnd_desc,
                                                          "url": abs_url(BASE)}) + "</script>")
    isles = "".join(
        f'<a class="isle sheet" href="{BASE}domains/{d["id"]}/" style="--dc:{d["color"]}"><span class="art">{LART["islands"][d["id"]]}</span><small>{E(d["name"])}</small>'
        f'<h3>{E(d["full"])}</h3><p>{E(d["topics"])}.</p><span class="g">Game: {E(SIM[d["sim"]]["name"])}</span></a>' for d in curr["domains"])
    games = "".join(f'<div class="game" style="--dc:{DOM[s_["domain"]]["color"]}"><b>{E(s_["name"])}</b><span>{E(s_["pitch"])}</span></div>' for s_ in curr["sims"])
    fill = {"{{HEAD}}": lhead, "{{BASE}}": BASE, "{{N_SKILLS}}": str(len(curr["nodes"])), "{{N_GAMES}}": str(len(curr["sims"])), "{{N_ALGOS}}": f"{len(ALGOS):,}",
            "{{N_TOPICS}}": f"{n_topics:,}", "{{N_Q}}": f"{len(bank):,}", "{{N_MOCKS}}": "7", "{{N_STORIES}}": str(len(STORY_IX) or 8),
            "{{FIRST}}": slug(first["id"]), "{{FIRST_NAME}}": E(first["s"].lower()), "{{FIRST_D}}": curr["domains"][0]["id"],
            "{{ISLANDS}}": isles, "{{GAMES}}": games, "{{FAMS}}": "".join(f'<span class="chip">{E(k)} <b>{v}</b></span>' for k, v in top_f) + f'<span class="chip">and {max(0, len(fams) - len(top_f))} more families</span>',
            "{{ART_HERO}}": lart("landing-hero", LART["hero"], True), "{{ART_NIGHT}}": lart("landing-night", LART["night"]),
            "{{ART_GAMES}}": lart("landing-games", panel("games")), "{{ART_LAB}}": lart("landing-lab", panel("lab")),
            "{{ART_CHAPTERS}}": lart("landing-chapters", panel("chapters")), "{{ART_EXAMS}}": lart("landing-exams", panel("exams"))}
    for k, v in fill.items():
        land = land.replace(k, v)
    assert "{{" not in land, "landing placeholder left"
    os.makedirs(os.path.join(OUT, "welcome"), exist_ok=True)
    open(os.path.join(OUT, "welcome", "index.html"), "w", encoding="utf-8").write(land)
    urls.append(BASE + "welcome/")
    robots = "User-agent: *\nAllow: /\n" + (f"Sitemap: {SITE}{BASE}sitemap.xml\n" if SITE else "")
    open(os.path.join(OUT, "robots.txt"), "w").write(robots)
    if SITE:
        sm = '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' + "".join(f"  <url><loc>{E(SITE + u)}</loc></url>\n" for u in urls) + "</urlset>\n"
        open(os.path.join(OUT, "sitemap.xml"), "w").write(sm)
    else:
        print("note: site_url is empty, so no sitemap.xml or canonical URLs were written (set SITE_URL)")

if a.target == "site":
    man = {"name": "Nexus: the paper world of CS", "short_name": "Nexus", "description": DESC, "start_url": BASE + "#atlas", "scope": BASE,
           "display": "standalone", "display_override": ["window-controls-overlay", "standalone"], "orientation": "any",
           "background_color": "#9fd6ec", "theme_color": "#7cc3df", "categories": ["education"],
           "icons": [{"src": "assets/icon-192.png", "sizes": "192x192", "type": "image/png"},
                     {"src": "assets/icon-512.png", "sizes": "512x512", "type": "image/png"},
                     {"src": "assets/icon-maskable.png", "sizes": "512x512", "type": "image/png", "purpose": "maskable"}],
           "shortcuts": [{"name": "Review due cards", "url": BASE + "#review"}, {"name": "Journal", "url": BASE + "#journal"},
                         {"name": "Workshop", "url": BASE + "#workshop"}, {"name": "Research shelf", "url": BASE + "#research"}]}
    open(os.path.join(OUT, "manifest.webmanifest"), "w", encoding="utf-8").write(json.dumps(man, indent=1, ensure_ascii=False))
    pre = ["./"] + sorted(os.path.relpath(os.path.join(dp, f), OUT).replace(os.sep, "/") for dp, _, fs in os.walk(OUT) for f in fs
                          if not dp.startswith(os.path.join(OUT, "skills")) and not dp.startswith(os.path.join(OUT, "domains"))
                          and not dp.startswith(os.path.join(OUT, "assets", "art"))
                          and not dp.startswith(os.path.join(OUT, "data", "judge"))
                          and f not in ("index.html", "robots.txt", "sitemap.xml", "og.png"))
    import hashlib
    ver = hashlib.sha1(b"".join(open(os.path.join(OUT, p), "rb").read() for p in pre[1:] + ["index.html"])).hexdigest()[:10]
    sw = open(os.path.join(ROOT, "site", "sw.js"), encoding="utf-8").read()
    assert sw.count("/*@PRECACHE@*/[]") == 1 and sw.count("@VERSION@") == 1
    open(os.path.join(OUT, "sw.js"), "w", encoding="utf-8").write(sw.replace("/*@PRECACHE@*/[]", J(pre)).replace("@VERSION@", ver))

if a.target == "artifact":
    nfiles = sum(len(fs) for _, _, fs in os.walk(OUT))
    assert nfiles <= 512, f"the artifact bundle has {nfiles} files; an artifact holds at most 512 (lower ART_CAP)"
size = sum(os.path.getsize(os.path.join(dp, f)) for dp, _, fs in os.walk(OUT) for f in fs)
print(f"built {a.target} -> {os.path.relpath(OUT, ROOT)}: {len(bank)} questions, {len(curr['nodes'])} skills, {len(urls)} pages, {size // 1024} KB total")

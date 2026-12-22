"""Static checks on a built bundle: the joined app script and the service worker parse,
the manifest is valid and its icons exist. Run after tools/build.py.

  python3 tools/check_app.py [dist-dir]
"""
import json
import os
import re
import subprocess
import sys
import tempfile

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
DIST = os.path.join(ROOT, sys.argv[1] if len(sys.argv) > 1 else "dist")
fails = []


def check(name, ok, detail=""):
    print(("PASS " if ok else "FAIL ") + name + (f"  ({detail})" if detail else ""))
    if not ok:
        fails.append(name)


def parses(js):
    with tempfile.NamedTemporaryFile("w", suffix=".js", delete=False, encoding="utf-8") as fh:
        fh.write(js)
    r = subprocess.run(["node", "--check", fh.name], capture_output=True, text=True)
    os.unlink(fh.name)
    return r.returncode == 0, r.stderr.strip().splitlines()[-1] if r.stderr.strip() else ""


page = open(os.path.join(DIST, "index.html"), encoding="utf-8").read()
app = max(re.findall(r"<script>(.*?)</script>", page, re.S), key=len)
ok, err = parses(app)
check("app script parses", ok, err)
mods = sorted(f for f in os.listdir(os.path.join(ROOT, "site", "app")) if f.endswith(".js"))
check("every app module is in the page", all(f"// ---- {m} ----" in app for m in mods), f"{len(mods)} modules")
check("no build markers left", not re.search(r"@(CURRICULUM|SCHED|APP|HEAD|CONFIG|NOSCRIPT|PRECACHE|VERSION)@", page))
for ids in ("map", "hud", "dock", "today", "ipanel", "v-skill", "v-journal", "v-workshop", "v-research", "v-library", "palette", "toasts", "exam"):
    if f'id="{ids}"' not in page:
        check(f"shell has #{ids}", False)
man_path = os.path.join(DIST, "manifest.webmanifest")
if os.path.exists(man_path):
    man = json.load(open(man_path, encoding="utf-8"))
    check("manifest has name, start_url and icons", bool(man.get("name") and man.get("start_url") and man.get("icons")))
    check("manifest icons exist", all(os.path.exists(os.path.join(DIST, i["src"])) for i in man["icons"]))
    check("manifest has a maskable icon", any(i.get("purpose") == "maskable" for i in man["icons"]))
    sw = open(os.path.join(DIST, "sw.js"), encoding="utf-8").read()
    ok, err = parses(sw)
    check("service worker parses", ok, err)
    pre = json.loads(re.search(r"const PRECACHE = (\[.*?\]);", sw, re.S).group(1))
    missing = [p for p in pre if p != "./" and not os.path.exists(os.path.join(DIST, p))]
    check("every precached file exists", not missing, ", ".join(missing[:5]))
    check("precache covers lessons and data", any(p.startswith("lessons/") for p in pre) and any(p.startswith("data/") for p in pre))
print(f"{len(fails)} failed")
sys.exit(1 if fails else 0)

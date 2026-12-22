"""Every state a learner can land in, checked in a real browser on a built bundle.

  python3 tools/states.py [dist-dir] [--shots DIR]

States: first run, mid-journey with reviews due, everything mastered, a locked skill, a corrupted or
old saved state, data files failing to load, the tutor offline, no search results, dark theme,
keyboard only, a 320 px phone, a phone held sideways, and offline after a first visit (website build).
Each state must render with no uncaught error and no page scroll. Exit 1 on any failure.
"""
import functools
import http.server
import json
import os
import socketserver
import sys
import threading

from playwright.sync_api import sync_playwright

http.server.SimpleHTTPRequestHandler.log_message = lambda *a, **k: None
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
args = [x for x in sys.argv[1:] if not x.startswith("--")]
DIST = os.path.join(ROOT, args[0] if args else "dist")
SHOTS = sys.argv[sys.argv.index("--shots") + 1] if "--shots" in sys.argv else None
SITE = os.path.exists(os.path.join(DIST, "sw.js"))
handler = functools.partial(http.server.SimpleHTTPRequestHandler, directory=DIST)
socketserver.TCPServer.allow_reuse_address = True
srv = socketserver.ThreadingTCPServer(("127.0.0.1", 0), handler)
port = srv.server_address[1]
threading.Thread(target=srv.serve_forever, daemon=True).start()
BASE = f"http://localhost:{port}/"
KEY = "nexus-paper-world-v1"
CURR = json.load(open(os.path.join(ROOT, "data", "curriculum_graph.json"), encoding="utf-8"))
IDS = [n["id"] for n in CURR["nodes"]]
fails = []


def check(name, ok, detail=""):
    print(("PASS " if ok else "FAIL ") + name + (f"  ({detail})" if detail else ""))
    if not ok:
        fails.append(name)


def page_for(b, w, h, *, seed=None, raw=None, dark=False, block=None, mobile=None, reduced=True):
    mobile = w < 600 if mobile is None else mobile
    ctx = b.new_context(viewport={"width": w, "height": h}, is_mobile=mobile, has_touch=mobile,
                        color_scheme="dark" if dark else "light", reduced_motion="reduce" if reduced else "no-preference",
                        service_workers="block")
    if seed is not None or raw is not None:
        val = raw if raw is not None else json.dumps(seed)
        ctx.add_init_script(f"try{{localStorage.setItem({json.dumps(KEY)},{json.dumps(val)})}}catch(e){{}}")
    if block:
        ctx.route(block, lambda r: r.abort())
    pg = ctx.new_page()
    pg.errs = []
    pg.on("pageerror", lambda e: pg.errs.append(str(e)))
    return ctx, pg


def settle(pg, route=""):
    pg.goto(BASE + "index.html" + route, wait_until="load")
    pg.wait_for_timeout(700)


def sane(pg, label):
    check(f"{label}: no uncaught errors", not pg.errs, "; ".join(pg.errs[:2]))
    check(f"{label}: page does not scroll sideways or down",
          pg.evaluate("document.documentElement.scrollWidth<=innerWidth+1 && document.documentElement.scrollHeight<=innerHeight+1"))


def shot(pg, name):
    if SHOTS:
        os.makedirs(SHOTS, exist_ok=True)
        pg.screenshot(path=os.path.join(SHOTS, name + ".png"))


with sync_playwright() as p:
    b = p.chromium.launch(**({"executable_path": os.environ["CHROME_PATH"]} if os.environ.get("CHROME_PATH") else {}), args=["--no-sandbox"])

    # 1. first run
    ctx, pg = page_for(b, 1280, 800)
    settle(pg)
    st = pg.evaluate(f"JSON.parse(localStorage.getItem('{KEY}'))")
    check("first run: starts at zero", st["xp"] == 0 and not any(st["pts"].values()))
    check("first run: no reviews-due chip", pg.locator("#hudStats .due").count() == 0 or pg.locator("#hudStats .due").is_hidden())
    check("first run: today's path offers a first skill", "Continue" in pg.locator("#today").inner_text())
    pg.evaluate("location.hash='#journal'"); pg.wait_for_timeout(300)
    check("first run: empty review queue says so", "Nothing due" in pg.locator("#review").inner_text())
    shot(pg, "first-run-journal")
    sane(pg, "first run")
    ctx.close()

    # 2. mid-journey with reviews due (the app seeds the real question ids)
    ctx, pg = page_for(b, 1280, 800)
    settle(pg)
    pg.evaluate(f"""(()=>{{const s=JSON.parse(localStorage.getItem('{KEY}'));
      {json.dumps(IDS[:10])}.forEach((id,i)=>s.pts[id]=i%3===0?8:4);
      localStorage.setItem('{KEY}',JSON.stringify(s))}})()""")
    pg.reload(); pg.wait_for_timeout(800)
    qid = pg.evaluate("fetch('data/qbank.json').then(r=>r.json()).then(a=>a.slice(0,3).map(q=>q.id))")
    pg.evaluate(f"""(()=>{{const s=JSON.parse(localStorage.getItem('{KEY}'));
      {json.dumps(qid)}.forEach(id=>{{s.due[id]='2000-01-01';s.box[id]=1}});localStorage.setItem('{KEY}',JSON.stringify(s))}})()""")
    pg.reload(); pg.wait_for_timeout(900)
    check("mid-journey: due chip shows 3", "3" in (pg.locator("#hudStats").inner_text()))
    check("mid-journey: dock badge shows due count", pg.locator("#dock .badge").count() == 1)
    pg.evaluate("location.hash='#review'"); pg.wait_for_timeout(500)
    check("mid-journey: review opens a due card", pg.locator("#rvHost .opt").count() == 4)
    shot(pg, "mid-review")
    sane(pg, "mid-journey")
    ctx.close()

    # 3. everything mastered
    ctx, pg = page_for(b, 1440, 900)
    settle(pg)
    pg.evaluate(f"""(()=>{{const s=JSON.parse(localStorage.getItem('{KEY}'));{json.dumps(IDS)}.forEach(id=>s.pts[id]=8);s.xp=99999;
      localStorage.setItem('{KEY}',JSON.stringify(s))}})()""")
    pg.reload(); pg.wait_for_timeout(900)
    check("all mastered: atlas still draws 8 islands", pg.locator("#map .isl").count() == 8)
    check("all mastered: Continue has a sensible next step", pg.locator("#hudCont").inner_text().strip() != "")
    pg.evaluate("location.hash='#journal'"); pg.wait_for_timeout(300)
    check("all mastered: journal shows 100%", "100%" in pg.locator("#player").inner_text())
    check("all mastered: every boss gate is open", pg.locator("#gates [data-exam]").count() == 7)
    shot(pg, "all-mastered-journal")
    pg.evaluate("location.hash='#atlas'"); pg.wait_for_timeout(400)
    shot(pg, "all-mastered-atlas")
    sane(pg, "all mastered")
    # a broken paper-in-progress is dropped, not crashed on
    pg.evaluate(f"""(()=>{{const s=JSON.parse(localStorage.getItem('{KEY}'));s.exlive={{k:9,ids:'x',ans:[5]}};localStorage.setItem('{KEY}',JSON.stringify(s))}})()""")
    pg.reload(); pg.wait_for_timeout(900)
    st = pg.evaluate(f"JSON.parse(localStorage.getItem('{KEY}'))")
    pg.evaluate("location.hash='#journal'"); pg.wait_for_timeout(300)
    check("broken exam in progress: the save is repaired and every gate can start", st.get("exlive") is None and pg.locator("#gates [data-exam]:not([disabled])").count() == 7)
    # a paper whose time ran out while the app was closed is marked when it is reopened
    pg.click("#gates [data-exam='2']"); pg.wait_for_selector("#exam .exq")
    pg.click("#exam [data-pick='1']"); pg.click("#exam [data-e=quit]"); pg.wait_for_timeout(200)
    pg.evaluate(f"""(()=>{{const s=JSON.parse(localStorage.getItem('{KEY}'));s.exlive.end=Date.now()-60000;localStorage.setItem('{KEY}',JSON.stringify(s))}})()""")
    pg.reload(); pg.wait_for_timeout(900)
    pg.evaluate("location.hash='#journal'"); pg.wait_for_timeout(300)
    pg.click("#gates [data-exam='2']")
    pg.wait_for_selector("#exam .radar", timeout=5000)
    st = pg.evaluate(f"JSON.parse(localStorage.getItem('{KEY}'))")
    check("exam time ran out while away: reopening marks the paper and clears it", st.get("exlive") is None and str(st["exams"].get("2", {}).get("total", "")) != "")
    pg.click("#exam [data-e=close]")
    sane(pg, "exam edge cases")
    ctx.close()

    # 4. a locked skill (prerequisites not met)
    locked = next(n for n in CURR["nodes"] if n["pre"])
    ctx, pg = page_for(b, 1280, 800)
    settle(pg, "#skill-" + locked["id"].replace(".", "-").replace("_", "-"))
    pg.wait_for_selector("#lesson .nx-stage svg > *", state="attached", timeout=8000)
    txt = pg.locator("#detail").inner_text()
    check("locked skill: lesson still opens to explore", pg.locator("#lesson .nx-head h3").count() == 1)
    check("locked skill: says what to practise first", "first" in txt.lower() or "locked" in txt.lower(), txt[:80])
    sane(pg, "locked skill")
    ctx.close()

    # 5. corrupted and old saved state
    # (tests) a save from before the Tests hub, and one with broken test results and a broken paper in progress (49-tests.js)
    broken_tests = json.dumps({"v": 1, "pts": {IDS[0]: 2}, "tests": {"bad": {"score": "x"}, "pl-1": {"score": 30, "total": 90, "last": {"ids": [1]}}},
                               "tlive": {"id": "pl-1", "ids": ["x"], "ans": [99], "flag": []}})
    for label, raw in (("corrupted save", "{not json"), ("old save missing new keys", json.dumps({"v": 1, "pts": {IDS[0]: 4}, "xp": 120})), ("broken test saves", broken_tests)):
        ctx, pg = page_for(b, 1280, 800, raw=raw)
        settle(pg)
        st = pg.evaluate(f"JSON.parse(localStorage.getItem('{KEY}'))")
        check(f"{label}: app starts and repairs the save", isinstance(st, dict) and "notes" in st and "ach" in st and "day" in st)
        check(f"{label}: test results and the paper in progress are repaired", isinstance(st.get("tests"), dict) and st.get("tlive") is None
              and (label != "broken test saves" or (list(st["tests"]) == ["pl-1"] and "last" not in st["tests"]["pl-1"])))
        if label == "broken test saves":
            pg.evaluate("location.hash='#tests'")
            pg.wait_for_timeout(600)
            check(f"{label}: the Tests hub opens", pg.locator("#v-tests.open").count() == 1 and pg.locator("#tsBody").inner_text().strip() != "")
        sane(pg, label)
        ctx.close()

    # ---- READER: a broken saved reading place (41-reader.js) ----
    broken_reader = json.dumps({"v": 1, "pts": {}, "reader": {"pos": {"os.sched": {"s": "os.sched", "t": "no-such-topic", "k": "topic", "b": 99999, "f": 7},
                                                              "nope": 5, "dsa.complexity": {"s": "dsa.complexity", "t": "gone", "k": "topic", "b": 3, "f": 0.5}}, "last": "os.sched"}})
    for label, raw in (("broken reading place", broken_reader), ("reader save of the wrong type", json.dumps({"v": 1, "pts": {}, "reader": "x"}))):
        ctx, pg = page_for(b, 390, 844, raw=raw)
        settle(pg, "#read-os-sched")
        pg.wait_for_selector("#reader .rd-cover h2", timeout=8000)
        check(f"{label}: the book opens on its cover", pg.locator("#reader .rd-cover h2").count() == 1)
        pg.evaluate("location.hash='#read-dsa-complexity'")
        pg.wait_for_function("(document.querySelector('#reader .rd-title')||{}).textContent && document.querySelector('#reader .rd-cover h2') && !document.querySelector('#reader .rd-cover h2').textContent.includes('CPU')", timeout=8000)
        check(f"{label}: a saved topic that no longer exists falls back to the cover", pg.locator("#reader .rd-where").inner_text() == "Cover")
        r = pg.evaluate(f"JSON.parse(localStorage.getItem('{KEY}')).reader")
        check(f"{label}: the save is repaired", isinstance(r, dict) and "os.sched" not in r["pos"] and "nope" not in r["pos"], str(r))
        sane(pg, label)
        ctx.close()

    # 6. data files fail to load
    ctx, pg = page_for(b, 1280, 800, block="**/data/*.json")
    settle(pg, "#skill-dsa-complexity")
    pg.wait_for_selector("#lesson .nx-stage svg > *", state="attached", timeout=8000)
    pg.click("#detail [data-tab=practice]")
    body = pg.locator("#dBody").inner_text()
    check("data offline: practice explains questions could not load", "load" in body.lower() or "offline" in body.lower() or "could not" in body.lower(), body[:100])
    pg.evaluate("location.hash='#research'"); pg.wait_for_timeout(400)
    check("data offline: research shelf shows a message, not a blank", pg.locator("#papers").inner_text().strip() != "")
    pg.evaluate("location.hash='#library'"); pg.wait_for_timeout(300)
    check("data offline: library shows a message, not a blank", pg.locator("#lib").inner_text().strip() != "")
    shot(pg, "data-offline-library")
    sane(pg, "data offline")
    ctx.close()

    # 7. tutor offline (website build has no tutor running here)
    ctx, pg = page_for(b, 1280, 800)
    settle(pg, "#skill-os-sched")
    pg.wait_for_selector("#lesson .nx-head h3")
    pg.click("#detail [data-tab=tutor]")
    pg.wait_for_timeout(300)
    t = pg.locator("#dBody").inner_text()
    check("tutor offline: says so plainly and hides the ask box", pg.locator("#dBody .tutoff").is_visible() and pg.locator("#askF").is_hidden(), t[:90])
    sane(pg, "tutor offline")
    ctx.close()

    # 8. no search results
    ctx, pg = page_for(b, 1280, 800)
    settle(pg)
    pg.keyboard.press("Control+k")
    pg.fill("#palQ", "zzqqxx nothing")
    pg.wait_for_timeout(150)
    check("palette: empty result says nothing matches", "Nothing matches" in pg.locator("#palList").inner_text())
    sane(pg, "no results")
    ctx.close()

    # 9. dark theme, both through the system setting and the viewer's data-theme
    for how in ("system", "attribute"):
        ctx, pg = page_for(b, 1280, 800, dark=(how == "system"))
        settle(pg)
        if how == "attribute":
            pg.evaluate("document.documentElement.dataset.theme='dark'")
            pg.wait_for_timeout(200)
        bg, ink = pg.evaluate("[getComputedStyle(document.querySelector('#dock')).backgroundColor, getComputedStyle(document.querySelector('#dock button:not([aria-current])')).color]")
        check(f"dark ({how}): dock is dark with light text", bg != ink and bg.startswith("rgb(") and sum(map(int, bg[4:-1].split(",")[:3])) < 300, f"{bg} / {ink}")
        if how == "system":
            shot(pg, "dark-atlas")
            pg.evaluate("location.hash='#skill-net-layers'")
            pg.wait_for_selector("#lesson .nx-head h3")
            pg.wait_for_timeout(500)
            shot(pg, "dark-room")
        sane(pg, f"dark ({how})")
        ctx.close()

    # 10. keyboard only
    ctx, pg = page_for(b, 1280, 800)
    settle(pg)
    pg.keyboard.press("Tab")
    first = pg.evaluate("document.activeElement && document.activeElement.closest('#hud') ? 'hud' : (document.activeElement && document.activeElement.tagName)")
    check("keyboard: first Tab lands in the top bar", first == "hud", str(first))
    pg.focus("#map .isl[data-d=db]")
    pg.keyboard.press("Enter")
    pg.wait_for_timeout(300)
    check("keyboard: Enter on an island opens it", pg.evaluate("location.hash") == "#island-db")
    pg.keyboard.press("Escape")
    pg.wait_for_timeout(300)
    check("keyboard: Esc goes back to the atlas", pg.evaluate("location.hash") in ("#atlas", ""))
    pg.keyboard.press("/")
    check("keyboard: / opens search", pg.locator("#palette").is_visible())
    pg.keyboard.press("Escape")
    outline = pg.evaluate("(()=>{const b=document.querySelector('#dock button');b.focus();const s=getComputedStyle(b,':focus-visible');return getComputedStyle(b).outlineStyle})()")
    check("keyboard: focused controls show a focus ring", outline != "none", outline)
    sane(pg, "keyboard")
    ctx.close()

    # 11. tiny phone and phone sideways
    for label, w, h in (("320 px phone", 320, 640), ("phone sideways", 844, 390)):
        ctx, pg = page_for(b, w, h, mobile=True)
        settle(pg)
        hud = pg.evaluate("(()=>{const r=document.querySelector('#hud').getBoundingClientRect();return [r.right,r.height]})()")
        check(f"{label}: HUD fits", hud[0] <= w + 1 and hud[1] < 80, str(hud))
        dock = pg.evaluate("(()=>{const r=document.querySelector('#dock').getBoundingClientRect();return [r.left,r.right]})()")
        check(f"{label}: dock fits", dock[0] >= 0 and dock[1] <= w + 1, str(dock))
        shot(pg, label.replace(" ", "-") + "-atlas")
        pg.click("#map .isl[data-d=sec]")
        pg.wait_for_timeout(400)
        ip = pg.evaluate("(()=>{const r=document.querySelector('#ipanel').getBoundingClientRect();return [r.top,r.bottom,innerHeight]})()")
        check(f"{label}: island sheet sits on screen", ip[0] >= 0 and ip[1] <= ip[2] + 1, str(ip))
        shot(pg, label.replace(" ", "-") + "-island")
        pg.evaluate("location.hash='#skill-sec-crypto'")
        pg.wait_for_selector("#lesson .nx-stage svg > *", state="attached", timeout=8000)
        check(f"{label}: lesson fits the width", pg.evaluate(f"document.querySelector('#lesson').getBoundingClientRect().right <= {w}+1"))
        shot(pg, label.replace(" ", "-") + "-room")
        sane(pg, label)
        ctx.close()

    # 12. offline after a first visit (website build only: the artifact viewer runs no service worker)
    if SITE:
        ctx = b.new_context(viewport={"width": 1280, "height": 800})
        pg = ctx.new_page()
        pg.errs = []
        pg.on("pageerror", lambda e: pg.errs.append(str(e)))
        pg.goto(BASE + "index.html", wait_until="load")
        pg.wait_for_function("navigator.serviceWorker && navigator.serviceWorker.controller !== undefined", timeout=5000)
        ok = pg.evaluate("navigator.serviceWorker.ready.then(()=>true)")
        pg.reload(); pg.wait_for_timeout(1500)
        cached = pg.evaluate("caches.keys().then(k=>k.length)")
        check("offline: service worker installed and cached the world", ok and cached >= 1, f"caches={cached}")
        ctx.set_offline(True)
        pg.reload(wait_until="load")
        pg.wait_for_timeout(800)
        check("offline: the world still opens", pg.locator("#map .isl").count() == 8)
        pg.evaluate("location.hash='#skill-os-sched'")
        try:
            pg.wait_for_selector("#lesson .nx-stage svg > *", timeout=6000)
            check("offline: lessons still open", True)
        except Exception:
            check("offline: lessons still open", False)
        check("offline: no uncaught errors", not pg.errs, "; ".join(pg.errs[:2]))
        ctx.close()

    b.close()
srv.shutdown()
print(f"{len(fails)} failed")
sys.exit(1 if fails else 0)

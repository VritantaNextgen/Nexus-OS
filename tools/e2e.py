"""End-to-end check of a built bundle (dist/ or dist-artifact/), run as a learner would use it:
atlas -> pan and zoom -> island -> skill room (lesson, tabs, notes, practice) -> review -> mock exam -> remediation
-> workshop simulation -> palette search -> achievements -> shelves. Runs at laptop and phone sizes.
Prints PASS/FAIL per check and any console errors. Exit 1 on failure.

  python3 tools/e2e.py [dist-dir] [--quick]   # --quick renders one island's lessons instead of all eight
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
QUICK = "--quick" in sys.argv
DIST = os.path.join(ROOT, args[0] if args else "dist")
handler = functools.partial(http.server.SimpleHTTPRequestHandler, directory=DIST)
srv = socketserver.TCPServer(("127.0.0.1", 0), handler)
port = srv.server_address[1]
threading.Thread(target=srv.serve_forever, daemon=True).start()
fails, errs = [], []
KEY = "nexus-paper-world-v1"
DOMS = ["prog", "dsa", "db", "os", "net", "sec", "swe", "auto"]
with open(os.path.join(ROOT, "site", "app", "25-shell.js"), encoding="utf-8") as _f:
    _sh = _f.read()
N_ACH = _sh[_sh.index("const ACH=["):].split("\n];")[0].count("\n  ['")

CURR = json.load(open(os.path.join(ROOT, "data", "curriculum_graph.json"), encoding="utf-8"))
ALGS = json.load(open(os.path.join(DIST, "data", "algos.json"), encoding="utf-8"))
BANK = {q["stem"]: q for q in json.load(open(os.path.join(DIST, "data", "qbank.json"), encoding="utf-8"))}
slug = lambda nid: nid.replace(".", "-").replace("_", "-")


def check(name, ok, detail=""):
    print(("PASS " if ok else "FAIL ") + name + (f"  ({detail})" if detail else ""))
    if not ok:
        fails.append(name)


def state(pg):
    return pg.evaluate(f"JSON.parse(localStorage.getItem('{KEY}'))")


def route(pg, r):
    pg.evaluate(f"location.hash='{r}'")
    pg.wait_for_timeout(250)


def view_open(pg, vid):
    return pg.evaluate(f"document.querySelector('#{vid}').classList.contains('open') && !document.querySelector('#{vid}').inert")


with sync_playwright() as p:
    b = p.chromium.launch(**({"executable_path": os.environ["CHROME_PATH"]} if os.environ.get("CHROME_PATH") else {}), args=["--no-sandbox"])
    for w, h in ((1280, 820), (390, 844)):
        phone = w < 600
        ctx = b.new_context(viewport={"width": w, "height": h}, reduced_motion="reduce", has_touch=phone, is_mobile=phone)
        pg = ctx.new_page()
        tag = f"[{w}]"
        pg.on("pageerror", lambda e, t=tag: errs.append(f"{t} pageerror {e}"))
        pg.on("console", lambda m, t=tag: errs.append(f"{t} {m.text}") if m.type == "error" and "Failed to load resource" not in m.text and "fonts.g" not in m.text else None)
        pg.goto(f"http://127.0.0.1:{port}/index.html", wait_until="networkidle")
        pg.wait_for_timeout(600)

        # ---- the world ----
        check(f"{tag} page itself never scrolls", pg.evaluate("document.documentElement.scrollWidth<=innerWidth && document.documentElement.scrollHeight<=innerHeight"))
        check(f"{tag} atlas draws 8 islands", pg.locator("#map .isl").count() == 8)
        check(f"{tag} HUD, dock and today's path are up", pg.locator("#hud").is_visible() and pg.locator("#dock button").count() >= 5 and pg.locator("#today").is_visible())
        check(f"{tag} a new learner starts at zero", state(pg)["xp"] == 0 and state(pg)["streak"] == 0)
        vb0 = pg.get_attribute("#map", "viewBox")
        box = pg.locator("#map").bounding_box()
        cx, cy = box["x"] + box["width"] / 2, box["y"] + box["height"] * 0.42
        pg.mouse.move(cx, cy)
        pg.mouse.down()
        pg.mouse.move(cx - 140, cy - 40, steps=6)
        pg.mouse.up()
        vb1 = pg.get_attribute("#map", "viewBox")
        check(f"{tag} dragging pans the world", vb1 != vb0, f"{vb0} -> {vb1}")
        check(f"{tag} a drag does not open an island", pg.evaluate("location.hash") in ("", "#atlas"))
        if not phone:
            pg.mouse.wheel(0, -400)
            pg.wait_for_timeout(200)
            w1 = float(pg.get_attribute("#map", "viewBox").split()[2])
            check(f"{tag} scrolling zooms in", w1 < float(vb1.split()[2]))
            pg.click("#zoom [data-z=home]")
            pg.wait_for_timeout(200)
            check(f"{tag} home button frames the atlas again", abs(float(pg.get_attribute("#map", "viewBox").split()[2]) - float(vb0.split()[2])) < 2)

        # ---- an island ----
        pg.click("#dock [data-dock=atlas]")
        pg.wait_for_timeout(200)
        check(f"{tag} Atlas in the dock flies home", pg.get_attribute("#map", "viewBox") == vb0, pg.get_attribute("#map", "viewBox"))
        pg.click("#map .isl[data-d=net]")
        pg.wait_for_timeout(300)
        check(f"{tag} selecting an island opens its panel", pg.evaluate("location.hash") == "#island-net" and pg.evaluate("document.querySelector('#ipanel').classList.contains('open')"))
        check(f"{tag} island panel lists its 8 skills", pg.locator("#tree .node").count() == 8)
        pg.click("#ipanel [data-next]")
        pg.wait_for_selector("#lesson .nx-head h3", timeout=8000)
        check(f"{tag} Start opens a skill room", pg.evaluate("location.hash").startswith("#skill-") and view_open(pg, "v-skill"))

        # ---- every lesson renders ----
        for d in (["os"] if QUICK else DOMS):
            ids = [n["id"] for n in CURR["nodes"] if n["d"] == d]
            ok = 0
            for i in ids:
                route(pg, "#skill-" + slug(i))
                try:
                    pg.wait_for_function(f"document.querySelector('#roomBar h1') && document.querySelector('#lesson .nx-head h3') && document.querySelector('#lesson .nx-stage svg > *')", timeout=8000)
                    ok += 1
                except Exception:
                    pass
            check(f"{tag} {d}: all lessons render in the room", ok == len(ids) == 8, f"{ok}/{len(ids)}")

        # ---- the skill room ----
        route(pg, "#skill-dsa-complexity")
        pg.wait_for_selector("#lesson .nx-head h3")
        check(f"{tag} room shows breadcrumb and neighbours", pg.locator("#roomBar h1").inner_text().strip() != "" and pg.locator("#roomBar a").count() >= 3)
        xp0 = state(pg)["xp"]
        for _ in range(pg.locator("#lesson .nx-dots button").count()):
            pg.click("#lesson [data-nav='1']")
        pg.wait_for_timeout(200)
        st = state(pg)
        check(f"{tag} finishing a lesson awards XP", st["xp"] == xp0 + 60, f"{xp0} -> {st['xp']}")
        check(f"{tag} first lesson unlocks the First fold achievement", "first-lesson" in st["ach"] and pg.locator(".toast.ach").count() >= 1)
        check(f"{tag} today's path ticks the lesson goal", st["day"]["lessons"] >= 1)
        pg.click("#lesson .nx-sw")
        check(f"{tag} Break it marks the stage broken", pg.locator("#lesson .nx-stage.broken").count() == 1)
        check(f"{tag} the break is recorded", len(state(pg)["broke"]) >= 1)
        tabs = pg.evaluate("[...document.querySelectorAll('#detail [data-tab]')].map(t=>t.dataset.tab)")
        check(f"{tag} room has learn, resources, practise, tutor and notes tabs", tabs == ["learn", "res", "practice", "tutor", "notes"], str(tabs))
        pg.click("#detail [data-tab=res]")
        check(f"{tag} resources tab lists lectures", pg.locator("#dBody .vid").count() >= 1)
        check(f"{tag} resources tab links a chapter to read and a place to practise", pg.locator("#dBody .rd .rk:not(.pr)").count() >= 1 and pg.locator("#dBody .rd .rk.pr").count() >= 1)
        check(f"{tag} every resource link is https and opens outside", pg.evaluate("[...document.querySelectorAll('#dBody .rd a')].every(a=>a.href.startsWith('https://')&&a.target==='_blank')"))
        pg.click("#detail [data-tab=notes]")
        pg.fill("#noteTA", "Big-O hides constants")
        pg.wait_for_timeout(700)
        check(f"{tag} notes save with the skill", state(pg)["notes"].get("dsa.complexity", "").startswith("Big-O"))
        pg.click("#detail [data-tab=practice]")
        pg.click("#detail [data-a=practice]")
        pg.wait_for_selector("#qa .opt")
        q = BANK.get(pg.locator("#qa .stem").inner_text().strip())
        check(f"{tag} quiz shows a bank question", q is not None)
        pg.locator(f"#qa .opt[data-k='{q['correct_index']}']").click()
        check(f"{tag} quiz marks the correct option", pg.locator("#qa .opt.right").count() == 1)
        st = state(pg)
        check(f"{tag} answers count toward today's path", st["day"]["answers"] >= 1 and st["cnt"]["answers"] >= 1)
        pg.click("#qa [data-x=next]")
        pg.wait_for_selector("#qa .opt:not([disabled])")
        q = BANK.get(pg.locator("#qa .stem").inner_text().strip())
        pg.locator(f"#qa .opt:not([data-k='{q['correct_index']}'])").first.click()
        check(f"{tag} a wrong answer lands in the review queue", q["id"] in state(pg)["due"])
        pg.click("#roomBar a[href='#atlas']")
        pg.wait_for_timeout(250)
        check(f"{tag} closing the room returns to the world", not view_open(pg, "v-skill") and pg.evaluate("location.hash") == "#atlas")

        # ---- dock and journal ----
        pg.click("#dock [data-dock=journal]")
        pg.wait_for_timeout(250)
        check(f"{tag} dock opens the journal", view_open(pg, "v-journal") and pg.locator("#player").inner_text().strip() != "")
        check(f"{tag} journal shows every achievement, at least one earned", pg.locator("#achs .ach").count() == N_ACH >= 15 and pg.locator("#achs .ach.got").count() >= 1)
        check(f"{tag} mastery heat map has 64 squares", pg.locator("#heat [data-cell]").count() == 64)
        # mock exam -> finish -> remediation
        pg.click("#gates [data-exam='0']")
        pg.wait_for_selector("#exam .exq")
        pg.click("#exam [data-pick='0']")
        pg.click("#exam [data-e=flag]")
        check(f"{tag} exam flags a question", pg.locator("#exam .qnav button.flag").count() == 1)
        n_q = int(pg.evaluate("(document.querySelector('#exam .qtop span:last-child')||{}).textContent||''").split(" of ")[-1] or 0)
        want = 112 if os.path.exists(os.path.join(DIST, "data", "mocks.json")) else 24
        check(f"{tag} mock paper has {want} questions", n_q == want, n_q)
        check(f"{tag} exam nav shows one section, not every question", 0 < pg.locator("#exam .qnav button").count() < n_q)
        pg.click("#exam [data-e=quit]")
        pg.wait_for_timeout(200)
        check(f"{tag} leaving keeps the paper: the gate offers Resume", pg.locator("#gates .gate.live [data-exam='0']").inner_text().strip() == "Resume"
              and pg.locator("#gates [data-exam='1']").count() in (0, 1) and (pg.locator("#gates [data-exam='1']").count() == 0 or pg.locator("#gates [data-exam='1']").is_disabled()))
        pg.reload()
        pg.wait_for_function("document.querySelector('#gates .gate.live')!==null", timeout=8000)
        pg.click("#gates [data-exam='0']")
        pg.wait_for_selector("#exam .exq")
        check(f"{tag} resume after a reload keeps the answer and the flag",
              pg.locator("#exam .opt.pick").count() == 1 and pg.locator("#exam .qnav button.flag").count() == 1)
        pg.click("#exam [data-e=finish]")
        pg.wait_for_selector("#exam .radar")
        check(f"{tag} exam result shows radar and remediation", pg.locator("#exam [data-e=visit]").count() == 2)
        pg.locator("#exam [data-e=visit]").first.click()
        pg.wait_for_timeout(300)
        check(f"{tag} remediation flies to an island", pg.locator("#exam").is_hidden() and pg.evaluate("location.hash").startswith("#island-"))

        # ---- review ----
        route(pg, "#review")
        pg.wait_for_timeout(300)
        check(f"{tag} review route opens the journal queue", view_open(pg, "v-journal"))

        # ---- workshop ----
        route(pg, "#workshop")
        check(f"{tag} workshop lists 8 simulations", pg.locator("#sims .sim").count() == 8)
        pg.click("#sims [data-kplay]")
        pg.click("#kernel [data-mode=challenge]")
        pg.click("#kernel [data-con='2']")
        pg.click("#kernel [data-alg=FCFS]")
        pg.click("#kernel [data-k=submit]")
        check(f"{tag} kernel challenge can be lost", pg.locator("#kernel .stamp.bad").count() == 1)
        pg.click("#kernel [data-alg=SRTF]")
        pg.click("#kernel [data-k=submit]")
        check(f"{tag} kernel challenge can be won", pg.locator("#kernel .stamp:not(.bad)").count() == 1)
        check(f"{tag} a kernel win earns Contract signed", "contract" in state(pg)["ach"])
        pg.click("#kernel [data-k=reset]")
        check(f"{tag} kernel challenge resets", pg.locator("#kernel .stamp").count() == 0)

        # ---- every playable game: open its room, play its demo win through the real host, check credit ----
        sims = [x["id"] for x in CURR["sims"] if x["id"] != "kernel-command" and os.path.exists(os.path.join(DIST, "sims", x["id"] + ".js"))]
        check(f"{tag} workshop offers a Play link for every built game", pg.locator("#sims a[href^='#sim-']").count() == len(sims), f"{len(sims)} built")
        for sid in sims:
            route(pg, "#sim-" + sid)
            try:
                pg.wait_for_selector("#simHost .nxs svg > *", state="attached", timeout=8000)
            except Exception:
                check(f"{tag} {sid}: room opens", False)
                continue
            xp0, w0 = state(pg)["xp"], len(state(pg).get("sims", {}).get(sid, {}).get("won", {}))
            ph = pg.evaluate("(()=>{const r=document.querySelector('#simHost').__nxsim.playDemo('win');return r&&r.phase})()")
            pg.wait_for_timeout(250)
            st = state(pg)
            check(f"{tag} {sid}: demo win clears a level and pays 150 XP", ph == "won" and st["xp"] == xp0 + (150 if w0 == 0 else 0) and len(st["sims"][sid]["won"]) >= 1, f"{ph}, xp {xp0}->{st['xp']}")
            check(f"{tag} {sid}: the stamp shows the win", pg.locator("#simHost .nxs-stamp.win").is_visible())
            ph = pg.evaluate("(()=>{const r=document.querySelector('#simHost').__nxsim.playDemo('loss');return r&&r.phase})()")
            check(f"{tag} {sid}: demo loss shows a reason", ph == "lost" and "Try again" in pg.locator("#simHost .nxs-stamp").inner_text())
            check(f"{tag} {sid}: the side panel lists challenges and trained skills", pg.locator("#simSide .lvbtn").count() >= 3 and pg.locator("#simSide .chip").count() >= 1)
        if sims:
            check(f"{tag} clearing a game earns Builder", "builder" in state(pg)["ach"])
            route(pg, "#workshop")
            check(f"{tag} leaving a game closes it", pg.locator("#simHost .nxs").count() == 0)

        # ---- system design studio ----
        DZD = os.path.join(DIST, "data", "design")
        dz_t = json.load(open(os.path.join(DZD, "topics.json"), encoding="utf-8")) if os.path.exists(os.path.join(DZD, "topics.json")) else None
        dz_c = json.load(open(os.path.join(DZD, "cases.json"), encoding="utf-8")) if os.path.exists(os.path.join(DZD, "cases.json")) else None
        dz_g = json.load(open(os.path.join(DZD, "games.json"), encoding="utf-8")) if os.path.exists(os.path.join(DZD, "games.json")) else []
        pg.click("#dock [data-dock=design]")
        pg.wait_for_selector("#dzView .dz-home", timeout=8000)
        pg.wait_for_timeout(300)
        check(f"{tag} studio: the dock opens the Studio home", view_open(pg, "v-design") and pg.evaluate("location.hash") == "#design" and "System Design Studio" in pg.locator("#dzH").inner_text())
        check(f"{tag} studio: home lists all 8 games, a Play link for each shipped one", pg.locator("#dzView .dz-game").count() == 8 and pg.locator("#dzView .dz-game a[href^='#design-game-']").count() == len(dz_g), f"{len(dz_g)} shipped")
        if dz_t:
            n_mods, n_top = len(dz_t["modules"]), len(dz_t["topics"])
            check(f"{tag} studio: the path shows every module and chapter", pg.locator("#dzView .dz-mod").count() == n_mods and pg.locator("#dzView .dz-tl a").count() == n_top and pg.locator("#dzView .dz-stop").count() == n_mods)
            pg.fill("#dzQ", dz_t["topics"][-1]["title"].split(":")[0])
            pg.wait_for_timeout(150)
            check(f"{tag} studio: search finds a chapter", pg.locator(f"#dzRes a[href='#design-{dz_t['topics'][-1]['id']}']").count() == 1)
            pg.fill("#dzQ", "")
            t = next((x for x in dz_t["topics"] if x.get("diagram") and x["diagram"].get("flows")), dz_t["topics"][0])
            route(pg, "#design-" + t["id"])
            pg.wait_for_selector("#dzView .dz-page h1", timeout=6000)
            check(f"{tag} studio: a chapter opens and is marked read", pg.locator("#dzH").inner_text().strip() == t["title"] and (state(pg).get("design") or {}).get("read", {}).get(t["id"]) == 1)
            check(f"{tag} studio: drills render, one block per drill", pg.locator("#dzView .dz-drill").count() == len(t.get("drills") or []))
            if t.get("diagram"):
                D = t["diagram"]
                check(f"{tag} studio: the diagram draws every node and a text list of nodes and edges", pg.locator("#dzView .dz-fig .dz-n").first.locator("xpath=..").locator(".dz-n").count() == len(D["nodes"])
                      and pg.locator("#dzView .dz-fig .dz-alt ol").first.locator("li").count() == len(D["nodes"]) and pg.locator("#dzView .dz-fig .dz-alt ol").nth(1).locator("li").count() == len(D["edges"]))
                if D.get("flows"):
                    fig = pg.locator("#dzView .dz-fig").first
                    fig.locator("[data-fa=next]").click()
                    pg.wait_for_timeout(100)
                    check(f"{tag} studio: Next plays the first step of the request", fig.locator(".dz-say").inner_text().startswith("Step 1 of") and fig.locator(".dz-n.on").count() >= 1 and fig.locator(".dz-hot").count() == 1)
                    fig.locator(".dz-pan").focus()
                    pg.keyboard.press("ArrowRight")
                    pg.wait_for_timeout(100)
                    check(f"{tag} studio: the right arrow key steps the request", fig.locator(".dz-say").inner_text().startswith("Step 2 of") or len(D["flows"][0]["steps"]) < 2)
                    fig.locator("[data-fa=reset]").click()
                    check(f"{tag} studio: Restart clears the flow", fig.locator(".dz-hot").count() == 0)
            if t.get("drills"):
                d0 = t["drills"][0]
                box = pg.locator("#dzView .dz-drill").first
                box.locator(f"[data-da='{d0['answer']}']").click()
                pg.wait_for_timeout(100)
                check(f"{tag} studio: a drill gives instant feedback and is recorded", box.locator(".opt.right").count() == 1 and box.locator(".gwhy").is_visible() and (state(pg).get("design") or {}).get("drill", {}).get(f"t:{t['id']}:0") == 1)
            check(f"{tag} studio: a chapter page does not scroll sideways", pg.evaluate("document.documentElement.scrollWidth<=innerWidth && document.querySelector('#v-design').scrollWidth<=document.querySelector('#v-design').clientWidth+1"))
            pg.keyboard.press("Escape")
            pg.wait_for_timeout(250)
            check(f"{tag} studio: Esc steps back to the Studio home", pg.evaluate("location.hash") == "#design")
        else:
            check(f"{tag} studio: without chapter data the home says so and still offers the games", pg.locator("#dzView .empty").count() >= 1 and pg.locator("#dzView .dz-game").count() == 8)
        if dz_c:
            c0 = dz_c["cases"][0]
            route(pg, "#design-case-" + c0["id"])
            pg.wait_for_selector("#dzView .dz-casep h1", timeout=6000)
            check(f"{tag} studio: a case study shows requirements, API, data model and its diagram", pg.locator("#dzs-req .dz-rq").count() >= 2 and pg.locator("#dzs-api tbody tr").count() == len(c0.get("api") or [])
                  and pg.locator("#dzs-data .dz-tbl").count() == len(c0.get("data_model") or []) and pg.locator("#dzs-arch .dz-svg").count() == (1 if c0.get("diagram") else 0))
            check(f"{tag} studio: deep dives with diagrams draw them too", pg.locator("#dzs-deep .dz-fig").count() == sum(1 for d in c0.get("deep_dives", []) if d.get("diagram")))
            check(f"{tag} studio: opening a case records it", (state(pg).get("design") or {}).get("cases", {}).get(c0["id"]) == 1)
        if "scale-quest" in dz_g:
            route(pg, "#design-game-scale-quest")
            pg.wait_for_selector("#dzSimHost .nxs svg > *", state="attached", timeout=8000)
            check(f"{tag} studio: a game opens with its challenges listed", pg.locator("#dzSimSide .lvbtn").count() >= 4)
            xp0 = state(pg)["xp"]
            ph = pg.evaluate("(()=>{const r=document.querySelector('#dzSimHost').__nxsim.playDemo('win');return r&&r.phase})()")
            pg.wait_for_timeout(250)
            st = state(pg)
            check(f"{tag} studio: winning a game level pays XP and records it", ph == "won" and st["xp"] >= xp0 + 150 and len(st["sims"].get("scale-quest", {}).get("won", {})) >= 1 and pg.locator("#dzSimHost .nxs-stamp.win").is_visible())
            route(pg, "#design")
            check(f"{tag} studio: leaving a game closes it", pg.locator("#dzSimHost").count() == 0)
        pg.keyboard.press("Control+k")
        pg.fill("#palQ", "Scale Quest")
        pg.wait_for_timeout(200)
        check(f"{tag} studio: the palette finds Studio games", "Scale Quest" in pg.locator("#palList").inner_text())
        pg.keyboard.press("Escape")
        route(pg, "#atlas")
        # ---- end system design studio ----

        # ---- code playground: a starter program per skill, run for real ----
        snips = json.load(open(os.path.join(DIST, "data", "snippets.json"), encoding="utf-8")) if os.path.exists(os.path.join(DIST, "data", "snippets.json")) else {}
        for sk in [k for k in ("dsa-hashing", "os-sched", "db-sql") if k.replace("-", ".", 1) in snips]:
            nid = sk.replace("-", ".", 1)
            if snips[nid]["lang"] == "sql" and not os.path.exists(os.path.join(DIST, "play", "papersql.js")):
                continue
            route(pg, "#skill-" + sk)
            pg.wait_for_selector("#lesson .nx-head h3")
            pg.click("#detail [data-tab=practice]")
            pg.click("#detail [data-pm=code]")
            pg.wait_for_selector("#playHost textarea", timeout=8000)
            pg.click("#playHost [data-x=run]")
            pg.wait_for_function("(()=>{const s=document.querySelector('#playHost .st');return s&&/^(Ran|Stopped)/.test(s.textContent)})()", timeout=8000)
            got = pg.inner_text("#playHost .nxp-out").strip()
            if snips[nid]["lang"] == "sql":
                check(f"{tag} {nid}: SQL starter runs and shows result tables", pg.locator("#playHost .nxp-out table").count() >= 1 and pg.inner_text("#playHost .st").startswith("Ran"))
            else:
                check(f"{tag} {nid}: starter program prints what it was verified to print", got == snips[nid]["expect"].strip(), got[:80])
        if snips:
            pg.click("#detail [data-pm=q]")

        # ---- shelves ----
        route(pg, "#research")
        check(f"{tag} research shelf shows papers", pg.locator("#papers .paper").count() >= 8)
        route(pg, "#library")
        check(f"{tag} library shows resources and APIs", pg.locator("#lib .res").count() >= 6 and pg.locator("#apis .api").count() >= 10)
        pg.click("#lFilters [data-lt=all]")
        check(f"{tag} library has open books, GitHub and Git shelves", pg.locator("#books .res").count() >= 8 and pg.locator("#ghub .res").count() >= 15 and pg.locator("#gitl .res").count() >= 4,
              f"{pg.locator('#books .res').count()}/{pg.locator('#ghub .res').count()}/{pg.locator('#gitl .res').count()}")

        # ---- palette ----
        route(pg, "#atlas")
        if phone:
            pg.click("#hud [data-h=search]")
        else:
            pg.keyboard.press("Control+k")
        pg.wait_for_selector("#palette:not([hidden])")
        pg.fill("#palQ", "lecture")
        pg.wait_for_timeout(150)
        ext = pg.locator("#palList a.pl")
        check(f"{tag} outside results are real links, not window.open", ext.count() >= 1 and (ext.first.get_attribute("href") or "").startswith("https://"))
        pg.fill("#palQ", "subnet")
        pg.wait_for_timeout(150)
        check(f"{tag} palette finds Subnetting", "Subnetting" in pg.locator("#palList").inner_text())
        pg.keyboard.press("Enter")
        pg.wait_for_timeout(300)
        sub = next(n["id"] for n in CURR["nodes"] if n["s"] == "Subnetting")
        check(f"{tag} Enter opens the result", pg.evaluate("location.hash") == "#skill-" + slug(sub) and pg.locator("#palette").is_hidden(), pg.evaluate("location.hash"))
        pg.keyboard.press("Escape")
        pg.wait_for_timeout(250)
        check(f"{tag} Esc steps back out of the room", not view_open(pg, "v-skill"))

        # ---- written guide: every skill's chapter renders, quick check grades, Try it opens the workbench ----
        GD = {d: json.load(open(os.path.join(DIST, "data", "guides", d + ".json"), encoding="utf-8")) for d in DOMS}
        gskills = [n["id"] for n in CURR["nodes"]] if (w > 500 and not QUICK) else ["dsa.hashing"]
        bad = []
        for nid in gskills:
            route(pg, "#skill-" + slug(nid))
            pg.evaluate("document.querySelector('#tab-learn')&&document.querySelector('#tab-learn').click()")
            try:
                pg.wait_for_selector("#guideBox .gtopic", timeout=5000)
            except Exception:
                bad.append(nid + ":none")
                continue
            want = len(GD[nid.split(".")[0]][nid]["topics"])
            got = pg.locator("#guideBox .gtopic").count()
            if got != want:
                bad.append(f"{nid}:{got}/{want}")
        check(f"{tag} guide chapters render every topic ({len(gskills)} skills)", not bad, ", ".join(bad[:5]))
        route(pg, "#skill-dsa-hashing")
        pg.evaluate("document.querySelector('#tab-learn').click()")
        pg.wait_for_selector("#guideBox .gtopic")
        t0 = GD["dsa"]["dsa.hashing"]["topics"][0]
        box = pg.locator(f"#guideBox .gcheck[data-gq='{t0['id']}']")
        box.locator(f"[data-ga='{t0['check']['answer']}']").click()
        pg.wait_for_timeout(150)
        check(f"{tag} guide quick check marks the right answer", box.locator(".right").count() == 1 and box.locator(".wrong").count() == 0)
        check(f"{tag} opening a topic records it as read", t0["id"] in (state(pg).get("guide") or {}).get("dsa.hashing", []))
        tr = pg.locator("#guideBox [data-try]").first
        if tr.count():
            tr.click()
            pg.wait_for_timeout(500)
            check(f"{tag} Try it opens the example in the workbench", pg.locator("#playHost").count() == 1 and pg.evaluate("document.querySelector('#tab-practice').getAttribute('aria-selected')") == "true")
        pg.keyboard.press("Control+k")
        pg.fill("#palQ", "Bloom filter")
        pg.wait_for_timeout(200)
        check(f"{tag} palette finds guide topics", "Bloom" in pg.locator("#palList").inner_text())
        pg.keyboard.press("Escape")
        pg.wait_for_timeout(150)

        # ---- algorithm lab ----
        route(pg, "#lab")
        pg.wait_for_selector("#labList .lab-card", timeout=8000)
        check(f"{tag} lab lists every algorithm", pg.locator("#labList .lab-card").count() == len(ALGS), f"{pg.locator('#labList .lab-card').count()}/{len(ALGS)}")
        pg.fill("#labQ", "dijkstra")
        pg.wait_for_timeout(200)
        check(f"{tag} lab search filters", 0 < pg.locator("#labList .lab-card").count() < 10)
        pg.fill("#labQ", "")
        views = {}
        for a in ALGS:
            views.setdefault(a[5], a[0])
        bad = []
        targets = [a[0] for a in ALGS] if not phone else list(views.values())
        for aid in targets:
            route(pg, "#lab-" + aid)
            try:
                pg.wait_for_function("document.querySelector('#labPos') && /\\d+ \\/ \\d+/.test(document.querySelector('#labPos').textContent)", timeout=6000)
            except Exception:
                bad.append(aid + ":no-player")
                continue
            if not pg.evaluate("document.querySelector('#labStage').children.length>0") or pg.locator("#labErr").inner_text().strip():
                bad.append(aid)
        check(f"{tag} every lab player opens with frames ({len(targets)} algorithms, views {sorted(views)})", not bad, ", ".join(bad[:6]))
        aid = views.get("graph") or ALGS[0][0]
        route(pg, "#lab-" + aid)
        pg.wait_for_selector("#labPlay")
        pg.click("[data-lc=next]")
        pg.wait_for_timeout(100)
        check(f"{tag} lab next steps forward", pg.locator("#labPos").inner_text().strip().startswith("2"))
        pg.click("[data-lc=last]")
        pg.wait_for_timeout(200)
        check(f"{tag} watching to the end records the algorithm", (state(pg).get("lab") or {}).get(aid) == 1)
        pre = pg.locator("[data-lp]").first
        if pre.count():
            pre.click()
            pg.wait_for_timeout(250)
            check(f"{tag} lab preset reruns", pg.locator("#labPos").inner_text().strip().startswith("1") and not pg.locator("#labErr").inner_text().strip())
        pg.keyboard.press("Control+k")
        pg.fill("#palQ", "Dijkstra")
        pg.wait_for_timeout(200)
        check(f"{tag} palette finds algorithms", "Dijkstra" in pg.locator("#palList").inner_text())
        pg.keyboard.press("Escape")
        pg.wait_for_timeout(150)
        sk = next(a[3] for a in ALGS if a[0] == aid)
        route(pg, "#skill-" + slug(sk))
        pg.evaluate("document.querySelector('#tab-learn').click()")
        try:
            pg.wait_for_selector("#skillAlgos a", timeout=5000)
            ok = True
        except Exception:
            ok = False
        check(f"{tag} skill room links its algorithms", ok)

        # ======== Agent B: storybooks, slides, welcome note and landing page ========
        import re as _re
        if w > 500:  # data checks once
            sbad = []
            for d in DOMS:
                stp = os.path.join(DIST, "data", "stories", d + ".json")
                if not os.path.exists(stp):
                    sbad.append(d + ":missing"); continue
                st = json.load(open(stp, encoding="utf-8"))
                if len(st.get("pages", [])) != 8: sbad.append(f"{d}:{len(st.get('pages', []))} pages")
                for i, pgx in enumerate(st.get("pages", []), 1):
                    wc = len(_re.findall(r"[A-Za-z0-9'’*.²]+", pgx["text"]))
                    sk = next((n for n in CURR["nodes"] if n["id"] == pgx.get("skill")), None)
                    if not 60 <= wc <= 120: sbad.append(f"{d}-{i}:{wc} words")
                    if not sk or sk["d"] != d: sbad.append(f"{d}-{i}:skill")
                    if pgx.get("art") != f"story-{d}-{i}": sbad.append(f"{d}-{i}:art")
                    if not (pgx.get("think", {}).get("q") and pgx["think"].get("a") and pgx.get("idea")): sbad.append(f"{d}-{i}:think")
                    if _re.search(r"\b(University|Universities|Exam Board|Coursera|Udemy|GeeksforGeeks|W3Schools|Khan Academy|Unacademy)\b", json.dumps(pgx)): sbad.append(f"{d}-{i}:brand")
            check(f"{tag} storybooks: 8 islands x 8 pages, 60-120 words, a Think, a skill and an art id on every page", not sbad, ", ".join(sbad[:5]))
        route(pg, "#island-net")
        pg.wait_for_timeout(300)
        rs = pg.locator("#isle a[href='#story-net']")
        check(f"{tag} island panel offers Read the story", rs.count() == 1 and "story" in rs.inner_text().lower())
        rs.click()
        pg.wait_for_selector("#v-story .book .st-title", timeout=6000)
        check(f"{tag} the book opens at its cover", view_open(pg, "v-story") and pg.locator("#v-story .book.cover").count() == 1 and pg.locator("#v-story .st-cast").count() >= 2)
        check(f"{tag} every picture has an SVG or image with alt text", pg.evaluate("[...document.querySelectorAll('#v-story .bk-pic svg[role=img],#v-story .bk-pic img')].every(e=>(e.getAttribute('aria-label')||e.getAttribute('alt')||'').length>8)"))
        pg.keyboard.press("ArrowRight")
        pg.wait_for_timeout(150)
        st_ = state(pg).get("story", {}).get("net", {})
        check(f"{tag} the right arrow turns to page 1 and saves it", "page 1 of 8" in pg.locator("#v-story .bk-r").inner_text().lower() and st_.get("p") == 1, str(st_))
        pg.locator("#v-story .st-think summary").click()
        check(f"{tag} the Think answer stays hidden until asked", pg.locator("#v-story .st-think details p").is_visible())
        lnk = pg.locator("#v-story a.st-skill").get_attribute("href") or ""
        check(f"{tag} the page links to the skill it teaches", lnk.startswith("#skill-net-"), lnk)
        for _ in range(9):
            pg.keyboard.press("ArrowRight")
        pg.wait_for_timeout(150)
        check(f"{tag} the last page recaps the eight ideas and marks the book read", pg.locator("#v-story .st-recap li").count() == 8 and state(pg)["story"]["net"].get("done") == 1)
        if phone:
            pg.keyboard.press("Home")
            bx = pg.locator("#v-story .book").bounding_box()
            pg.mouse.move(bx["x"] + bx["width"] * .8, bx["y"] + 60)
            pg.mouse.down(); pg.mouse.move(bx["x"] + bx["width"] * .2, bx["y"] + 66, steps=5); pg.mouse.up()
            pg.wait_for_timeout(150)
            check(f"{tag} a swipe turns the page", "page 1 of 8" in pg.locator("#v-story .bk-r").inner_text().lower())
        check(f"{tag} the book fits the width", pg.evaluate("document.querySelector('#v-story .book').getBoundingClientRect().right<=innerWidth+1"))
        pg.keyboard.press("Escape")
        pg.wait_for_timeout(250)
        check(f"{tag} Esc closes the book back to its island", pg.evaluate("location.hash") == "#island-net")
        route(pg, "#stories")
        pg.wait_for_timeout(400)
        check(f"{tag} the Storybooks shelf lists 8 books", pg.locator("#v-story .st-bookcard").count() == 8)
        # slides
        GDs = json.load(open(os.path.join(DIST, "data", "guides", "os.json"), encoding="utf-8"))["os.sched"]["topics"]
        want = 1 + len(GDs) + min(3, sum(1 for t in GDs if t.get("check"))) + 1
        route(pg, "#skill-os-sched")
        pg.wait_for_timeout(300)
        pr = pg.locator("#roomBar a[href='#present-os-sched']")
        check(f"{tag} the skill room offers Present", pr.count() == 1)
        pr.click()
        pg.wait_for_selector("#v-present .slide.on .pr-in", timeout=6000)
        pg.wait_for_function("document.querySelectorAll('#v-present .slide').length>2", timeout=6000)
        check(f"{tag} slides: title, one per topic, quiz and a closing slide", pg.locator("#v-present .slide").count() == want, f"{pg.locator('#v-present .slide').count()} vs {want}")
        pg.keyboard.press("ArrowRight"); pg.keyboard.press("ArrowRight")
        check(f"{tag} arrow keys move through the slides", pg.locator("#v-present .pr-pos").inner_text().startswith("3 /") and pg.locator("#v-present .slide.on.k-topic").count() == 1)
        pg.keyboard.press("End"); pg.keyboard.press("ArrowLeft")
        pg.keyboard.press("r")
        check(f"{tag} a quiz slide reveals its answer", pg.locator("#v-present .slide.on .pr-opt.right").count() == 1 and pg.locator("#v-present .slide.on .pr-why").is_visible())
        pg.keyboard.press("n")
        check(f"{tag} N shows speaker notes", pg.locator("#v-present .pr-notes").is_visible())
        pg.keyboard.press("n")
        pg.emulate_media(media="print")
        shown = pg.evaluate("[...document.querySelectorAll('#v-present .slide')].filter(s=>getComputedStyle(s).display!=='none').length")
        hid = pg.evaluate("getComputedStyle(document.querySelector('#dock')).display")
        pg.emulate_media(media="screen")
        check(f"{tag} print gives every slide its own page and hides the app", shown == want and hid == "none", f"{shown}/{want}, dock {hid}")
        pg.keyboard.press("Escape")
        pg.wait_for_timeout(250)
        check(f"{tag} Esc leaves the slides for the skill room", pg.evaluate("location.hash") == "#skill-os-sched" and view_open(pg, "v-skill"))
        # first-run welcome note, in a fresh world
        wctx = b.new_context(viewport={"width": w, "height": h}, reduced_motion="reduce", has_touch=phone, is_mobile=phone)
        pw = wctx.new_page()
        pw.on("pageerror", lambda e, t=tag: errs.append(f"{t} pageerror {e}"))
        pw.goto(f"http://127.0.0.1:{port}/index.html", wait_until="networkidle")
        pw.wait_for_timeout(600)
        check(f"{tag} first run shows the welcome note", pw.locator("#welcome").is_visible() and "Start" in pw.locator("#welcome").inner_text())
        if True:
            blocked = pw.evaluate("[...document.querySelectorAll('#map .isl')].filter(g=>{const r=g.getBoundingClientRect(),e=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2);return !(e&&e.closest('#map'))}).map(g=>g.dataset.d)")
            check(f"{tag} the welcome note covers no island", not blocked, str(blocked))
        pw.click("#welcome [data-wl=close]")
        pw.wait_for_timeout(150)
        check(f"{tag} closing the welcome note keeps it closed", pw.locator("#welcome").is_hidden() and state(pw).get("hi") == 1)
        pw.click("[data-h=menu]")
        check(f"{tag} the menu links the welcome page and the storybooks", pw.locator("#menu [data-m=about]").count() == 1 and pw.locator("#menu [data-m=stories]").count() == 1)
        wctx.close()
        if w > 500 and os.path.exists(os.path.join(DIST, "sw.js")):
            lp = ctx.new_page()
            lp.goto(f"http://127.0.0.1:{port}/welcome/index.html", wait_until="networkidle")
            html_ = lp.content()
            check(f"{tag} landing page: title, description and Open Graph tags", bool(lp.title()) and lp.locator("meta[name=description]").count() == 1 and lp.locator("meta[property='og:title']").count() == 1 and lp.locator("meta[property='og:image']").count() == 1)
            check(f"{tag} landing page: no scripts beyond JSON-LD, every image has alt text", lp.locator("script:not([type='application/ld+json'])").count() == 0 and lp.evaluate("[...document.images].every(i=>i.alt)"))
            check(f"{tag} landing page: 8 islands and calls to action into the app", lp.locator(".isle").count() == 8 and lp.locator("a.btn[href*='#']").count() >= 5 and "{{" not in html_)
            check(f"{tag} landing page: Lab count read from the build", str(len(json.load(open(os.path.join(DIST, "data", "algos.json"))))) in lp.locator("body").inner_text().replace(",", ""))
            lp.goto(f"http://127.0.0.1:{port}/skills/index.html")
            check(f"{tag} static skill pages link the welcome page", lp.locator("header a[href$='welcome/']").count() == 1)
            lp.close()
        # ======== end Agent B ========

        # ---- SKETCHBOOK (site/app/43-notes.js): notes, flowcharts, mind map, thinking prompts. Owned by the sketchbook work. ----
        NT = {d: json.load(open(os.path.join(DIST, "data", "notes", d + ".json"), encoding="utf-8")) for d in DOMS}
        FL = {d: json.load(open(os.path.join(DIST, "data", "flows", d + ".json"), encoding="utf-8"))["flows"] for d in DOMS}
        sk_ids = [n["id"] for n in CURR["nodes"]] if (w > 500 and not QUICK) else ["os.sched", "dsa.heaps", "swe.api"]
        bad = []
        for nid in sk_ids:
            route(pg, "#skill-" + slug(nid))
            pg.evaluate("document.querySelector('#tab-learn')&&document.querySelector('#tab-learn').click()")
            pg.evaluate("document.querySelector('[data-sktab=notes]')&&document.querySelector('[data-sktab=notes]').click()")
            try:
                pg.wait_for_selector("#sketchBox .skpage .skd", timeout=5000)
            except Exception:
                bad.append(nid + ":none")
                continue
            o = NT[nid.split(".")[0]][nid]
            if pg.locator("#sketchBox .skp-keys li").count() != len(o["keys"]) or pg.locator("#sketchBox .skp-rem, #sketchBox .skp-trap, #sketchBox .skp-sticky").count() != 3:
                bad.append(nid + ":shape")
        check(f"{tag} sketchnotes render for {len(sk_ids)} skills (keys, diagram, remember, trap, friend)", not bad, ", ".join(bad[:5]))
        route(pg, "#skill-os-sched")
        pg.evaluate("document.querySelector('#tab-learn').click()")
        pg.click("[data-sktab=flows]")
        pg.wait_for_selector("#sketchBox .skflow .skfn")
        want = [f for f in FL["os"] if "os.sched" in f["skills"]]
        check(f"{tag} Flowcharts tab shows the skill's flowcharts", pg.locator("#sketchBox .skflow").count() == len(want) >= 1)
        f0 = want[0]
        card = pg.locator(f"#sketchBox .skflow[data-flow='{f0['id']}']")
        check(f"{tag} flowchart draws every node and a text list of every node", card.locator(".skfn").count() == len(f0["nodes"]) and card.locator(".skf-list li").count() == len(f0["nodes"]))
        card.locator("[data-fwalk]").click()
        first = card.locator(".skfn.on").get_attribute("data-fn")
        card.locator(".skf-walk [data-fgo]").first.click()
        check(f"{tag} Walk through it steps from node to node", first == f0["start"] and card.locator(".skfn.on").get_attribute("data-fn") != first and card.locator(".skf-walk").is_visible())
        card.locator("[data-ffit]").click()
        check(f"{tag} Fit to width toggles", "fit" in (card.get_attribute("class") or "") and card.locator("[data-ffit]").get_attribute("aria-pressed") == "true")
        pg.click("[data-sktab=map]")
        pg.wait_for_selector("#sketchBox .skmm-t")
        ntop = len(GD["os"]["os.sched"]["topics"])
        check(f"{tag} mind map links every guide topic", pg.locator("#sketchBox .skmm-t").count() == ntop and pg.locator("#sketchBox .skmm-ln path").count() == 1)
        tid = pg.locator("#sketchBox .skmm-t").nth(3).get_attribute("data-mmt")
        pg.locator("#sketchBox .skmm-t").nth(3).click()
        pg.wait_for_timeout(300)
        check(f"{tag} a mind-map topic opens in the guide", pg.evaluate(f"!!document.getElementById('gt-{tid}')&&document.getElementById('gt-{tid}').open"))
        pg.click("[data-sktab=think]")
        pg.wait_for_selector("#sketchBox .skthink")
        check(f"{tag} Think shows 3 Imagine prompts and 2 What-would-break prompts beside the scene", pg.locator("#sketchBox .skimag li").count() == 3 and pg.locator("#sketchBox .skbreak").count() == 2 and pg.locator("#sketchBox .skscene img, #sketchBox .skscene svg").count() >= 1)
        pg.locator("#sketchBox .skbreak summary").first.click()
        check(f"{tag} a model answer opens on request", pg.locator("#sketchBox .skbreak details[open] p").first.is_visible())
        route(pg, "#notes-os-sched")
        pg.wait_for_selector("#notesView .skflow .skfn", timeout=5000)
        check(f"{tag} full-page sketchbook shows notes, think, mind map and flowcharts", view_open(pg, "v-notes") and pg.locator("#notesView .skpage").count() == 1 and pg.locator("#notesView .skthink").count() == 1 and pg.locator("#notesView .skmm").count() == 1)
        check(f"{tag} sketchbook page does not scroll sideways", pg.evaluate("document.documentElement.scrollWidth<=innerWidth && document.querySelector('#v-notes').scrollWidth<=document.querySelector('#v-notes').clientWidth+1"))
        pg.keyboard.press("Escape")
        pg.wait_for_timeout(300)
        check(f"{tag} Esc in the sketchbook steps back to the skill room", pg.evaluate("location.hash") == "#skill-os-sched")
        route(pg, "#island-os")
        check(f"{tag} island panel links its flowcharts", pg.locator("#isle a[href='#flows-os']").count() == 1)
        route(pg, "#flows-os")
        pg.wait_for_selector("#notesView .skflow .skfn", timeout=5000)
        check(f"{tag} island flowcharts page lists all {len(FL['os'])} charts", pg.locator("#notesView .skflow").count() == len(FL["os"]) >= 4 and pg.locator("#notesView .skf-toc a").count() == len(FL["os"]))
        route(pg, "#atlas")
        # ---- end SKETCHBOOK ----

        # ---- reload keeps everything ----
        pg.reload(wait_until="networkidle")
        pg.wait_for_timeout(400)
        st = state(pg)
        check(f"{tag} progress survives a reload", st["xp"] >= 60 and st["notes"].get("dsa.complexity"))
        check(f"{tag} no page scroll after all that", pg.evaluate("document.documentElement.scrollWidth<=innerWidth"))
        ctx.close()
    b.close()
srv.shutdown()
for e in errs:
    print("CONSOLE", e)
print(f"{len(fails)} failed, {len(errs)} console errors")
sys.exit(1 if fails or errs else 0)

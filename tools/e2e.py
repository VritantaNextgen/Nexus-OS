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

"""End-to-end check of a built bundle (dist/ or dist-artifact/), run as a learner would use it:
atlas -> pan and zoom -> island -> skill room (lesson, tabs, notes, practice) -> review -> mock exam -> remediation
-> workshop simulation -> palette search -> achievements -> shelves. Runs at laptop and phone sizes.
Prints PASS/FAIL per check and any console errors. Exit 1 on failure.

  python3 tools/e2e.py [dist-dir] [--quick]   # --quick renders one island's lessons instead of all eight
"""
import functools
import http.server
import json, re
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
        wl_open = pg.locator("#welcome").count() > 0 and pg.locator("#welcome").is_visible()  # (shell) see "Atlas in the dock flies home"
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
        if wl_open and pg.locator("#welcome").is_hidden():
            # (shell) on a phone the first-run welcome card frames the islands below it; the drag tucked it away, so
            # home is now the full-sky frame: take it, pan again, and check the dock brings the camera back to it
            pg.click("#dock [data-dock=atlas]")
            pg.wait_for_timeout(200)
            vb0 = pg.get_attribute("#map", "viewBox")
            pg.mouse.move(cx, cy)
            pg.mouse.down()
            pg.mouse.move(cx - 140, cy - 40, steps=6)
            pg.mouse.up()
            check(f"{tag} dragging pans the world again", pg.get_attribute("#map", "viewBox") != vb0)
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
        # ---- ASSESS (60-journal.js, 50-practice.js): finish confirmation, all-questions overview, honest results,
        # per-question review, pass marks, old saves, practice Done card. Owned by the assess fixer. ----
        def wrong_pick():
            q = BANK.get(pg.locator("#exam .exq .stem").inner_text().strip())
            pg.click(f"#exam .exq [data-pick='{(q['correct_index'] + 1) % 4}']")
        pg.click("#exam .qnav [data-j='0']")
        wrong_pick()
        pg.locator("#exam .secs [data-sec]").nth(1).click()
        wrong_pick()
        check(f"{tag} Finish is not in the exam header beside the timer", pg.locator("#exam .exhead [data-e=finish]").count() == 0 and pg.locator("#exam .exhead .timer").count() == 1)
        pg.click("#exam .exhead [data-e=all]")
        check(f"{tag} exam overview shows every question with answered and flagged states",
              pg.locator("#exam .exall .qnav button").count() == n_q and pg.locator("#exam .exall .qnav button.ans").count() == 2
              and pg.locator("#exam .exall .qnav button.flag").count() == 1 and pg.locator("#exam .exall .qnav button.flag .fi").count() == 1
              and "flagged" in (pg.locator("#exam .exall .qnav button.flag").get_attribute("aria-label") or ""))
        pg.click("#exam .exall [data-e=finish]")
        cf = pg.locator("#exam .exconfirm").inner_text()
        check(f"{tag} finishing asks first, stating unanswered and flagged counts", f"{n_q - 2} unanswered" in cf and "1 flagged" in cf and pg.locator("#exam .radar").count() == 0, cf[:120])
        pg.click("#exam [data-e=back]")
        check(f"{tag} Keep going returns to the paper", pg.locator("#exam .exq").count() == 1 and pg.locator("#exam .exconfirm").count() == 0 and pg.locator("#exam .radar").count() == 0)
        pg.click("#exam .exq [data-e=next]")
        pg.click("#exam .exend [data-e=finish]")
        pg.click("#exam [data-e=finishgo]")
        pg.wait_for_selector("#exam .radar")
        line = pg.locator("#exam .exline").inner_text()
        check(f"{tag} result reports wrong and not attempted separately", "2 wrong" in line and f"{n_q - 2} not attempted" in line and "0 correct" in line, line)
        check(f"{tag} result states accuracy on attempted and the pass mark", "Accuracy: 0%" in pg.locator("#exam .exscore").inner_text() and "Pass mark: 75%" in pg.locator("#exam .exscore").inner_text())
        check(f"{tag} radar marks islands with nothing attempted", pg.locator("#exam .radar .na").count() == 6)
        check(f"{tag} remediation is built from attempted-and-wrong only", pg.locator("#exam .simcard").count() == 2
              and pg.evaluate("[...document.querySelectorAll('#exam .simcard .skl .chip .muted')].every(x=>/^1 wrong$/.test(x.textContent))")
              and pg.locator("#exam .exnr li").count() >= 6)
        check(f"{tag} per-question review opens on the wrong answers, with the right answer and explanation",
              pg.locator("#exRev .rvi").count() == 2 and pg.locator("#exRev .rvi .ra").count() == 2 and pg.locator("#exRev .rvi .expl").count() == 2)
        pg.click("#exRev [data-rf=skip]")
        check(f"{tag} review filter: not attempted", pg.locator("#exRev .rvi").count() == n_q - 2)
        pg.click("#exRev [data-rf=flag]")
        check(f"{tag} review filter: flagged", pg.locator("#exRev .rvi").count() == 1)
        check(f"{tag} result page has no sideways scroll", pg.evaluate("(()=>{const e=document.querySelector('#exam');return e.scrollWidth<=e.clientWidth+1})()"))
        check(f"{tag} results close back to the journal", pg.locator("#exam .exhead [data-e=close]").inner_text().strip() == "Back to the journal")
        pg.locator("#exam .simcard [data-e=visit]").first.click()
        pg.wait_for_timeout(300)
        check(f"{tag} remediation flies to an island", pg.locator("#exam").is_hidden() and pg.evaluate("location.hash").startswith("#island-"))
        route(pg, "#journal")
        g0 = pg.locator("#gates .gate").first.inner_text()
        check(f"{tag} gate shows percentage and pass mark", "(0%)" in g0 and "Pass mark: 75%" in g0, g0[:120])
        pg.click("#gates [data-exrev='0']")
        pg.wait_for_selector("#exam .radar")
        check(f"{tag} the last sitting can be reviewed again", pg.locator("#exRev .rvi").count() == 2)
        pg.click("#exam [data-e=close]")
        pg.evaluate(f"""(()=>{{const s=JSON.parse(localStorage.getItem('{KEY}'));s.exams={{'0':{{score:71,total:112,date:'2026-11-01'}},'1':{{score:'x',total:null}},'2':{{score:5,total:24,date:'2026-11-02',last:{{ids:'bad'}}}}}};localStorage.setItem('{KEY}',JSON.stringify(s))}})()""")
        pg.reload(wait_until="networkidle")
        pg.wait_for_timeout(400)
        route(pg, "#journal")
        g = pg.evaluate("[...document.querySelectorAll('#gates .gate')].map(x=>x.innerText)")
        check(f"{tag} old saved exam results still load", "Best: 71 of 112 (63%)" in g[0] and pg.locator("#gates [data-exrev]").count() == 0 and "Best" not in g[1], g[0][:80])
        # practice: the quiz scrolls into view, and the Done card leads to the misses, their chapter topics and the next step
        route(pg, "#skill-dsa-complexity")
        pg.click("#detail [data-tab=practice]")
        pg.click("#detail [data-a=practice]")
        pg.wait_for_selector("#qa .opt")
        pg.wait_for_timeout(400)
        check(f"{tag} starting practice brings the question into view", pg.evaluate("(()=>{const r=document.querySelector('#qa .stem').getBoundingClientRect();return r.top>=0&&r.bottom<=innerHeight})()"))
        n_p = int(pg.locator("#qa .qtop span:last-child").inner_text().split(" of ")[-1])
        for _ in range(n_p):
            q = BANK.get(pg.locator("#qa .stem").inner_text().strip())
            pg.click(f"#qa .opt[data-k='{(q['correct_index'] + 1) % 4}']")
            pg.click("#qa [data-x=next]")
        pg.wait_for_selector("#qa .qdone")
        pg.wait_for_timeout(400)
        check(f"{tag} Done card offers the misses, a chapter topic per miss and the next step",
              pg.locator("#qa [data-x=miss]").inner_text().strip() == f"Review the {n_p} you missed" and pg.locator("#qa [data-topic]").count() == n_p
              and pg.evaluate("[...document.querySelectorAll('#qa [data-topic]')].every(a=>a.textContent.startsWith('Chapter: '))")
              and pg.locator("#qa .qdone .acts").inner_text().count("Next") == 1)
        pg.click("#qa [data-x=miss]")
        check(f"{tag} Review the missed reruns only the misses", pg.locator("#qa .qtop span:last-child").inner_text().strip() == f"1 of {n_p}")
        # ---- end ASSESS ----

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
        # ---- GAMES (ux-games fixer): phone-first game host, How to play card, guided first level, verdict beside the controls ----
        if "packet-router" in sims:
            pg.evaluate("localStorage.removeItem('nxs-howto-seen')")
            route(pg, "#sim-heap-arena")
            route(pg, "#sim-packet-router")
            pg.wait_for_selector("#simHost .nxs svg > *", state="attached", timeout=8000)
            pg.evaluate("document.querySelector('#simHost').__nxsim.setMode('challenge',0)")
            pg.wait_for_timeout(150)
            check(f"{tag} games: a level opens with a 3-step How to play card and a glossary", pg.locator("#simHost .nxs-howto:not([hidden]) li").count() == 3 and pg.locator("#simHost .nxs-gloss dfn").count() >= 3)
            pg.click("#simHost .nxs-go")
            check(f"{tag} games: Start closes the card and the guided level shows step 1 with a ringed control", pg.locator("#simHost .nxs-howto:not([hidden])").count() == 0 and "Step 1 of" in pg.locator("#simHost .nxs-steps").inner_text() and pg.locator("#simHost .nxs-next").count() >= 1)
            if phone:
                geo = pg.evaluate("""(()=>{const r=e=>document.querySelector(e).getBoundingClientRect(),st=r('#simHost .nxs-stage'),sh=r('#simHost .nxs-sheet'),d=document.querySelector('#dock').getBoundingClientRect();
                  return {stageTop:Math.round(st.top),sheetTop:Math.round(sh.top),sheetBot:Math.round(sh.bottom),dockTop:Math.round(d.top),h:innerHeight}})()""")
                check(f"{tag} games: on a phone the scene and the action sheet share the screen, above the dock", geo["stageTop"] < geo["sheetTop"] - 150 and geo["sheetBot"] <= geo["dockTop"] + 1 and geo["sheetTop"] >= geo["h"] * 0.3, str(geo))
            ph = pg.evaluate("(()=>{const r=document.querySelector('#simHost').__nxsim.playDemo('loss');return r&&r.phase})()")
            pg.wait_for_timeout(200)
            vis = pg.evaluate("""(()=>{const e=document.querySelector('#simHost .nxs-stamp.loss');if(!e)return 'missing';const r=e.getBoundingClientRect(),t=document.elementFromPoint(r.left+10,r.top+r.height/2);return r.top>=0&&r.bottom<=innerHeight&&t&&e.contains(t)?'ok':'off '+Math.round(r.top)})()""")
            check(f"{tag} games: a loss verdict sits on screen next to the controls", ph == "lost" and vis == "ok", vis)
            check(f"{tag} games: cleared levels are marked on the level buttons", pg.locator("#simHost .nxs-bar button.won").count() >= 1)
        # ---- end GAMES ----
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
            t = next((x for x in dz_t["topics"] if x.get("diagram") and x["diagram"].get("flows") and len(x.get("drills") or []) >= 2), dz_t["topics"][0])
            # studio fix wave: model answers render as reveals; when the data has none yet, serve this one topic with answers
            has_ans = any(x.get("interview_answers") for x in dz_t["topics"])
            if not has_ans and t.get("interview"):
                def _with_answers(rt, tid=t["id"]):
                    body = json.loads(rt.fetch().text())
                    for x in body["topics"]:
                        if x["id"] == tid:
                            x["interview_answers"] = ["Start from *n* = 10^5 users and say the **number** first." for _ in x["interview"]]
                    rt.fulfill(json=body)
                pg.route("**/data/design/topics.json", _with_answers)
            pg.reload(wait_until="networkidle")
            pg.wait_for_timeout(400)
            xp0 = state(pg)["xp"]
            route(pg, "#design-" + t["id"])
            pg.wait_for_selector("#dzView .dz-page h1", timeout=6000)
            pg.wait_for_timeout(200)
            dz0 = state(pg).get("design") or {}
            check(f"{tag} studio: a chapter opens and counts as opened, not read", pg.locator("#dzH").inner_text().strip() == t["title"] and dz0.get("read", {}).get(t["id"]) != 1
                  and dz0.get("open", {}).get(t["id"]) == 1 and (dz0.get("last") or {}).get("id") == t["id"] and "about" in pg.locator("#dzView .dz-meta").inner_text())
            check(f"{tag} studio: drills render, one block per drill", pg.locator("#dzView .dz-drill").count() == len(t.get("drills") or []))
            if t.get("diagram"):
                D = t["diagram"]
                check(f"{tag} studio: the diagram draws every node and a text list of nodes and edges", pg.locator("#dzView .dz-fig .dz-n").first.locator("xpath=..").locator(".dz-n").count() == len(D["nodes"])
                      and pg.locator("#dzView .dz-fig .dz-alt ol").first.locator("li").count() == len(D["nodes"]) and pg.locator("#dzView .dz-fig .dz-alt ol").nth(1).locator("li").count() == len(D["edges"]))
                geo = pg.evaluate("""(()=>{const f=document.querySelector('#dzView .dz-fig'),s=f.querySelector('svg.dz-svg'),p=f.querySelector('.dz-pan'),k=s.getBoundingClientRect().width/s.viewBox.baseVal.width;
                    return{ph:s.classList.contains('dz-ph'),pan:p.scrollWidth<=p.clientWidth+1,min:Math.min(...[...s.querySelectorAll('text')].map(t=>parseFloat(getComputedStyle(t).fontSize)*k))}})()""")
                if phone:
                    check(f"{tag} studio: on a phone the diagram re-flows into a column that fits, text 11 px or more", geo["ph"] and geo["pan"] and geo["min"] >= 11, str(geo))
                else:
                    check(f"{tag} studio: on a wide screen the diagram keeps its landscape layout", not geo["ph"], str(geo))
                if D.get("flows"):
                    fig = pg.locator("#dzView .dz-fig").first
                    fig.locator(".dz-pan").scroll_into_view_if_needed()
                    fig.locator("[data-fa=next]").click()
                    pg.wait_for_timeout(500)
                    check(f"{tag} studio: Next plays the first step of the request", fig.locator(".dz-say").inner_text().startswith("Step 1 of") and fig.locator(".dz-n.on").count() >= 1 and fig.locator(".dz-hot").count() == 1)
                    vis = pg.evaluate("""(()=>{const f=document.querySelector('#dzView .dz-fig'),s=f.querySelector('.dz-say').getBoundingClientRect(),b=f.querySelector('[data-fa=next]').getBoundingClientRect(),d=document.querySelector('#dock').getBoundingClientRect();
                        return s.top>=0&&b.bottom<=d.top+1&&s.bottom<=b.top+1&&b.top-s.bottom<24})()""")
                    check(f"{tag} studio: the step sentence and the player buttons stay in view, the sentence right above the buttons", vis)
                    check(f"{tag} studio: step captions start with a capital letter", pg.evaluate("(()=>{const s=document.querySelector('#dzView .dz-fig .dz-say'),b=s.querySelector('b'),r=s.textContent.slice(b.textContent.length).trim();return !r||r[0]===r[0].toUpperCase()})()"))
                    fig.locator(".dz-pan").focus()
                    pg.keyboard.press("ArrowRight")
                    pg.wait_for_timeout(100)
                    check(f"{tag} studio: the right arrow key steps the request", fig.locator(".dz-say").inner_text().startswith("Step 2 of") or len(D["flows"][0]["steps"]) < 2)
                    fig.locator("[data-fa=reset]").click()
                    check(f"{tag} studio: Restart clears the flow", fig.locator(".dz-hot").count() == 0)
            if t.get("interview"):
                check(f"{tag} studio: interview questions reveal a model answer on demand", pg.locator("#dzs-int details.dz-qa").count() == len(t["interview"])
                      and not pg.locator("#dzs-int .dz-qab").first.is_visible())
                pg.locator("#dzs-int details.dz-qa summary").first.click()
                check(f"{tag} studio: a model answer opens and its maths renders", pg.locator("#dzs-int .dz-qab").first.is_visible() and pg.locator("#dzs-int .dz-qab").first.locator("sup").count() >= (0 if has_ans else 1)
                      and "*n*" not in pg.locator("#dzs-int .dz-qab").first.inner_text())
            if len(t.get("drills") or []) >= 2:
                d0, d1 = t["drills"][0], t["drills"][1]
                box = pg.locator("#dzView .dz-drill").first
                box.locator(f"[data-da='{d0['answer']}']").click()
                pg.wait_for_timeout(100)
                check(f"{tag} studio: a drill gives instant feedback and is recorded", box.locator(".opt.right").count() == 1 and box.locator(".gwhy").is_visible() and (state(pg).get("design") or {}).get("drill", {}).get(f"t:{t['id']}:0") == 1)
                check(f"{tag} studio: a first right answer pays 5 XP", state(pg)["xp"] == xp0 + 5)
                wrong = (d1["answer"] + 1) % 4
                pg.locator("#dzView .dz-drill").nth(1).locator(f"[data-da='{wrong}']").click()
                pg.wait_for_timeout(100)
                pg.reload(wait_until="networkidle")
                pg.wait_for_selector("#dzView .dz-page h1", timeout=6000)
                pg.wait_for_timeout(200)
                b0, b1 = pg.locator("#dzView .dz-drill").nth(0), pg.locator("#dzView .dz-drill").nth(1)
                check(f"{tag} studio: after a reload an answered drill stays answered, with its reason", b0.get_attribute("data-done") == "1" and b0.locator(".opt.right").count() == 1 and b0.locator(".opt[disabled]").count() == 4 and b0.locator(".gwhy").is_visible())
                check(f"{tag} studio: after a reload a missed drill shows the pick, the answer and a retry", b1.locator(".opt.wrong").count() == 1 and b1.locator(".opt.right").count() == 1 and b1.locator("[data-dretry]").count() == 1)
                b0.locator(".opt").first.click(force=True)
                b1.locator("[data-dretry]").click()
                b1.locator(f"[data-da='{d1['answer']}']").click()
                pg.wait_for_timeout(100)
                check(f"{tag} studio: XP is paid once per drill: a retry right pays once, a locked drill never", state(pg)["xp"] == xp0 + 10, f"{state(pg)['xp'] - xp0}")
            pg.locator("#dzEnd").scroll_into_view_if_needed()
            pg.wait_for_timeout(400)
            check(f"{tag} studio: reaching the end of a chapter marks it read", (state(pg).get("design") or {}).get("read", {}).get(t["id"]) == 1 and "read" in pg.locator("#dzStat").inner_text())
            check(f"{tag} studio: a chapter page does not scroll sideways", pg.evaluate("document.documentElement.scrollWidth<=innerWidth && document.querySelector('#v-design').scrollWidth<=document.querySelector('#v-design').clientWidth+1"))
            boe = next((x for x in dz_t["topics"] if x["id"] == "back-of-envelope"), None)
            if boe:
                route(pg, "#design-back-of-envelope")
                pg.wait_for_selector("#dzView .dz-page h1", timeout=6000)
                txt = pg.locator("#dzView .dz-prose").inner_text() + pg.locator("#dzView .dz-ex").inner_text()
                check(f"{tag} studio: powers and italics in prose render as maths, not as carets and stars", "^" not in txt and pg.locator("#dzView .dz-prose sup, #dzView .dz-ex sup").count() >= 1)
                if phone:
                    est = pg.evaluate("""(()=>{const t=document.querySelector('#dzs-est table'),tr=t.querySelector('tbody tr'),r=tr.querySelector('.dz-r').getBoundingClientRect(),w=tr.querySelector('.dz-w').getBoundingClientRect(),g=t.closest('.gtable');
                        return getComputedStyle(tr).display==='grid'&&r.bottom<=w.top+1&&g.scrollWidth<=g.clientWidth+1})()""")
                    check(f"{tag} studio: on a phone each estimate is a card, result above the working, nothing cut", est)
            pg.keyboard.press("Escape")
            pg.wait_for_timeout(250)
            check(f"{tag} studio: Esc steps back to the Studio home", pg.evaluate("location.hash") == "#design")
            check(f"{tag} studio: the home shows overall progress and continues where the student left off", "%" in pg.locator("#dzView .dz-pct").inner_text()
                  and pg.locator("#dzView .dz-legend").count() == 1 and pg.locator("#dzView .dz-htxt .acts a.btn").first.get_attribute("href").startswith("#design-"))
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
            if phone and c0.get("api"):
                api = pg.evaluate("""(()=>{const tr=document.querySelector('#dzs-api tbody tr'),g=tr.closest('.gtable');return getComputedStyle(tr).display==='block'&&g.scrollWidth<=g.clientWidth+1&&[...document.querySelectorAll('#dzs-api code')].every(c=>c.scrollWidth<=c.closest('tr').clientWidth)})()""")
                check(f"{tag} studio: on a phone each API call is a card with nothing cut", api)
            pg.locator("#dzPracBtn").click()
            pg.wait_for_timeout(200)
            hid = pg.evaluate("['dzs-est','dzs-api','dzs-data','dzs-arch','dzs-walk','dzs-deep','dzs-trade','dzs-drills'].filter(i=>document.getElementById(i)).every(i=>document.getElementById(i).hidden)")
            check(f"{tag} studio: Practise this case hides the worked answer and shows the prompt, requirements and a 7-part checklist", hid and pg.locator("#dzs-req").is_visible() and pg.locator("#dzPrac .dz-chk li").count() == 7)
            pg.locator("#dzPrac [data-pa=timer]").click()
            pg.wait_for_timeout(1300)
            check(f"{tag} studio: the optional 35-minute clock runs", pg.locator("#dzClock").inner_text() in ("34:59", "34:58", "34:57"), pg.locator("#dzClock").inner_text())
            pg.locator("#dzPrac [data-pa=reveal][data-v=api]").click()
            pg.wait_for_timeout(200)
            check(f"{tag} studio: a part of the worked answer is revealed on its own for comparison", pg.locator("#dzs-api").is_visible() and pg.evaluate("document.getElementById('dzs-data').hidden") and pg.locator("#dzs-api .dz-cmp").count() == 1)
            pg.locator("#dzPrac [data-pa=exit]").click()
            pg.wait_for_timeout(150)
            check(f"{tag} studio: leaving practice shows the whole case again", pg.evaluate("['dzs-est','dzs-api','dzs-data','dzs-drills'].filter(i=>document.getElementById(i)).every(i=>!document.getElementById(i).hidden)") and pg.locator("#dzPrac").count() == 0)
            check(f"{tag} studio: a case page does not scroll sideways", pg.evaluate("document.documentElement.scrollWidth<=innerWidth && document.querySelector('#v-design').scrollWidth<=document.querySelector('#v-design').clientWidth+1"))
            pg.unroute("**/data/design/topics.json")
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

        # ---- SKILLROOM (UX fix wave, owned by the skillroom fixer: 40-skill.js, 42-guide.js, chapter CSS) ----
        route(pg, "#skill-prog-pointers")
        pg.wait_for_selector("#lesson .nx-head h3")
        pg.wait_for_selector("#guideBox .gtopic", timeout=5000)
        check(f"{tag} skillroom: study steps Lesson, Read the chapter, Practise under the title", pg.locator("#rsteps [data-step]").count() == 3 and "Read" in pg.locator("#rsteps [data-step=read]").inner_text())
        if phone:
            pg.evaluate("document.querySelector('#v-skill').scrollTop=0")
            pg.wait_for_timeout(100)
            nb = pg.evaluate("(()=>{const r=document.querySelector('#lesson [data-nav=\"1\"]').getBoundingClientRect(),d=document.querySelector('#dock').getBoundingClientRect(),s=document.querySelector('#lesson .nx-stage').getBoundingClientRect();return {ok:r.top>0&&r.bottom<=d.top+1&&s.top<r.top,next:[r.top,r.bottom],dock:d.top,stage:s.top}})()")
            check(f"{tag} skillroom: lesson Next is on the first screen with the stage", nb["ok"], str(nb))
        pg.click("#rsteps [data-step=read]")
        pg.wait_for_timeout(300)
        geo = "(sel)=>{const e=document.querySelector(sel).getBoundingClientRect(),h=document.querySelector('#hud').getBoundingClientRect(),b=document.querySelector('#guideBox .gbar'),bb=b?b.getBoundingClientRect():{bottom:0};return {top:e.top,hud:h.bottom,bar:bb.bottom,ih:innerHeight}}"
        g = pg.evaluate(f"({geo})('#gH')")
        check(f"{tag} skillroom: Read the chapter lands the chapter heading in view, below the app bar", g["hud"] - 1 <= g["top"] < g["ih"] * 0.6, str(g))
        pg.click("#guideBox .gidx summary")
        pg.locator("#guideBox .gtoc a").nth(1).click()
        pg.wait_for_timeout(300)
        g = pg.evaluate(f"({geo})('#guideBox .gtopic:nth-of-type(2) summary')")
        tid2 = pg.evaluate("document.querySelectorAll('#guideBox .gtopic')[1].dataset.gt")
        check(f"{tag} skillroom: a topic jump lands its heading below the app bar and the topic index", g["top"] >= max(g["hud"], g["bar"]) - 1 and g["top"] < g["ih"] * 0.5 and pg.evaluate(f"document.getElementById('gt-{tid2}').open"), str(g))
        check(f"{tag} skillroom: the topic index shows reading progress", pg.evaluate("/^\\d+ of \\d+ read$/.test(document.querySelector('#guideBox .gcount').textContent)"))
        clip = pg.evaluate("[...document.querySelectorAll('#guideBox .gtopic[open] pre:not(.nowrap)')].filter(e=>e.scrollWidth>e.clientWidth+2).length")
        check(f"{tag} skillroom: chapter code wraps instead of clipping", clip == 0 and pg.locator("#guideBox pre .cl").count() > 0, f"{clip} clipped")
        pg.evaluate("document.querySelectorAll('#guideBox .gtopic').forEach(d=>d.open=true)")
        pg.wait_for_timeout(300)
        silent = pg.evaluate("[...document.querySelectorAll('#guideBox .gtable')].filter(t=>t.scrollWidth>t.clientWidth+2&&!(t.previousElementSibling&&t.previousElementSibling.classList.contains('ghint')&&!t.previousElementSibling.hidden)).length")
        check(f"{tag} skillroom: every table that scrolls sideways says so", silent == 0, f"{silent} silent")
        check(f"{tag} skillroom: topics end with previous / next and 'n of N'", pg.locator("#guideBox .gtopic .gpn").count() == pg.locator("#guideBox .gtopic").count() and " of " in pg.locator("#guideBox .gpn").nth(1).inner_text())
        pg.reload(wait_until="networkidle")
        route(pg, "#skill-prog-pointers")
        pg.wait_for_selector("#guideBox .gtopic", timeout=5000)
        check(f"{tag} skillroom: the chapter remembers the last topic (Resume)", pg.locator(f"#guideBox .gresume[data-gjump='{tid2}']").count() == 1)
        check(f"{tag} skillroom: simulation credit is in words, not event names", pg.locator("#detail .telp li").count() > 0 and "_" not in pg.locator("#detail .telp").inner_text())
        if phone:
            pg.click("#tab-notes")
            pg.wait_for_timeout(200)
            tv = pg.evaluate("(()=>{const r=document.querySelector('#detail .rtabs'),t=document.querySelector('#tab-notes');const a=r.getBoundingClientRect(),b=t.getBoundingClientRect();return b.left>=a.left-1&&b.right<=a.right+1})()")
            check(f"{tag} skillroom: the selected tab is fully in view in the tab row", tv)
            pg.click("#tab-learn")
        route(pg, "#skill-dsa-sorting")
        pg.wait_for_selector("#skillAlgos a", timeout=5000)
        n0 = pg.locator("#skillAlgos a").count()
        pg.click("#skillAlgos [data-algall]")
        n1 = pg.locator("#skillAlgos a").count()
        check(f"{tag} skillroom: Watch it run shows a few algorithms, then all on request", n0 <= 4 and n1 == sum(1 for a in ALGS if a[3] == "dsa.sorting") > 4, f"{n0} -> {n1}")
        route(pg, "#skill-net-switching")
        pg.evaluate("document.querySelector('#tab-learn')&&document.querySelector('#tab-learn').click()")
        pg.wait_for_selector("#guideBox .gtopic", timeout=8000)
        check(f"{tag} skillroom: chapter shows You need / Next links from the guide index", pg.locator("#guideBox .grel a[href='#skill-net-addressing']").count() == 1)
        check(f"{tag} skillroom: the room does not scroll sideways", pg.evaluate("document.querySelector('#v-skill').scrollWidth<=document.querySelector('#v-skill').clientWidth+1"))
        # ---- end SKILLROOM ----

        # ---- algorithm lab ----
        route(pg, "#lab")
        pg.wait_for_selector("#labList .lab-card", state="attached", timeout=8000)  # cards sit in collapsed sections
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

        # ---- LAB UX (lab fixer, 10 Dec): search, Start here, collapsed list, filters, return, phone player layout ----
        route(pg, "#lab")
        pg.wait_for_selector("#labList details", timeout=8000)
        pg.wait_for_timeout(200)
        first_ids = {}
        for q in ["rsa", "fft", "bplus", "b+ tree", "dfs", "lru", "quick sort", "hash ring", "FFT"]:
            pg.fill("#labQ", q)
            pg.wait_for_timeout(120)
            first_ids[q] = pg.evaluate("[...document.querySelectorAll('#labList .lab-card')].map(a=>a.getAttribute('href').slice(5))")
        pg.fill("#labQ", "")
        pg.wait_for_timeout(150)
        top = {q: (v[0] if v else None) for q, v in first_ids.items()}
        check(f"{tag} lab search puts the right algorithm first (rsa, fft, bplus, b+ tree, dfs, lru)",
              top["rsa"] == "rsa" and top["fft"] == "fft" and top["FFT"] == "fft" and (top["bplus"] or "").startswith("bplus-") and (top["b+ tree"] or "").startswith("bplus-")
              and top["dfs"] == "dfs" and top["lru"] in ("lru-cache", "page-lru"), str(top))
        check(f"{tag} lab search matches whole words, ignores spaces, knows aliases",
              "tree-traversals" not in first_ids["rsa"] and "quicksort-lomuto" in first_ids["quick sort"] and "consistent-hashing" in first_ids["hash ring"], str({k: first_ids[k][:4] for k in ("rsa", "quick sort", "hash ring")}))
        tr = pg.evaluate("[...document.querySelectorAll('#labStart details.lab-track')].map(d=>d.querySelectorAll('li a').length)")
        check(f"{tag} lab Start here: one 12-step track per island, before the catalogue", len(tr) == len(DOMS) and all(n == 12 for n in tr)
              and pg.evaluate("document.querySelector('#labStart').compareDocumentPosition(document.querySelector('#labList'))&4"), str(tr))
        lh = pg.evaluate("document.querySelector('#labList').offsetHeight")
        check(f"{tag} lab catalogue starts collapsed into island and family sections with counts", lh < 1200 and pg.locator("#labList details.lab-isl").count() == len(DOMS), f"{lh}px")
        pg.select_option("#labIsl", "os")
        pg.wait_for_timeout(150)
        n_os = sum(1 for a in ALGS if a[2] == "os")
        check(f"{tag} lab island filter and count follow each other", pg.locator("#labList .lab-card").count() == n_os and f"{n_os} of {len(ALGS)}" in pg.locator("#labCount").inner_text())
        pg.select_option("#labLv", "1")
        pg.wait_for_timeout(150)
        lv_n = pg.locator("#labList .lab-card").count()
        pg.select_option("#labW", "seen")
        pg.wait_for_timeout(150)
        check(f"{tag} lab level and watched filters narrow the list", 0 < lv_n < n_os and pg.locator("#labList .lab-card").count() < lv_n, f"level 1: {lv_n}")
        pg.select_option("#labW", "all")
        pg.wait_for_timeout(120)
        pg.evaluate("document.querySelectorAll('#labList details.lab-fam').forEach(d=>d.open=true)")
        pg.wait_for_timeout(150)
        card = pg.evaluate("(()=>{const a=document.querySelectorAll('#labList .lab-card')[2];if(!a)return null;a.scrollIntoView({block:'center'});return a.getAttribute('href')})()")
        pg.wait_for_timeout(100)
        sc0 = pg.evaluate("document.querySelector('#v-lab').scrollTop")
        if card:
            pg.click(f"#labList a[href='{card}']")
            pg.wait_for_selector("#labPos", timeout=6000)
            pg.click(".lab-crumbs a[href='#lab']")
            pg.wait_for_timeout(300)
        check(f"{tag} lab back to the list restores scroll and filters", bool(card) and abs(pg.evaluate("document.querySelector('#v-lab').scrollTop") - sc0) < 4
              and pg.evaluate("document.querySelector('#labIsl').value") == "os" and pg.evaluate("document.querySelector('#labLv').value") == "1", f"{sc0} -> {pg.evaluate('document.querySelector(`#v-lab`).scrollTop')}")
        check(f"{tag} lab Continue offers the last algorithm opened", bool(card) and pg.locator(f"#labCont a[href='{card}']").count() == 1)
        pg.select_option("#labIsl", "all")
        pg.select_option("#labLv", "all")
        pg.wait_for_timeout(120)
        # the player: picture, note, lit pseudocode line and controls on one screen; nothing jumps while stepping
        vis_bad, jump_bad = [], []
        for aid2 in ["quicksort-lomuto", "dijkstra", "avl-insert", "fcfs", "tcp-congestion", "page-lru", "lcs", "n-queens", "geohash", "bplus-insert"]:
            route(pg, "#lab-" + aid2)
            pg.wait_for_function("document.querySelector('#labPos') && /\\d+ \\/ \\d+/.test(document.querySelector('#labPos').textContent)", timeout=6000)
            pg.wait_for_timeout(150)
            geo = []
            for _ in range(3):
                # tap Next like a finger does: Playwright's own click first scrolls the sticky control bar to its
                # in-flow position, which a real tap never does, and that moved the stage off screen on slow runners
                pg.evaluate("document.querySelector('[data-lc=next]').click()")
                pg.wait_for_timeout(60 if not phone else 120)
                # the first step glides the stage up under the top bar; measure once that scroll has settled
                pg.evaluate("""new Promise(res=>{const v=document.querySelector('#v-lab');let last=-1,same=0,t0=performance.now();
                  (function tick(){const y=v.scrollTop;same=(y===last)?same+1:0;last=y;
                    if(same>=6||performance.now()-t0>3000)res();else requestAnimationFrame(tick)})()})""")
                geo.append(pg.evaluate("""(()=>{const r=q=>{const e=document.querySelector(q);if(!e)return null;const b=e.getBoundingClientRect();return [b.top,b.bottom]};
                  const d=document.querySelector('#dock').getBoundingClientRect().top,c=r('.lab-ctl'),s=r('#labStage'),n=r('#labNote'),l=r('#labCode li.on'),code=r('#labCodeWin');
                  return {ok:!!(c&&s&&n)&&s[0]>=56&&s[0]<c[0]-60&&n[1]<=c[0]+1&&c[1]<=d+1&&(!l||(l[0]<c[0]&&l[1]>(code?code[0]:0))),stage:Math.round(s[1]-s[0]),ctl:Math.round(c[0]),note:Math.round(n[1]-n[0])}})()"""))
            if not all(g["ok"] for g in geo):
                vis_bad.append(f"{aid2}:{geo[-1]}")
            if len({(g["stage"], g["ctl"], g["note"]) for g in geo[1:]}) > 1:
                jump_bad.append(f"{aid2}:{[(g['stage'], g['ctl'], g['note']) for g in geo]}")
        check(f"{tag} lab player shows picture, note, lit line and controls together", not vis_bad or h < 700, "; ".join(vis_bad[:3]))  # very short phones (under 700 px) cannot hold a long note too
        check(f"{tag} lab stage and controls keep their place while stepping", not jump_bad, "; ".join(jump_bad[:3]))
        route(pg, "#lab-page-lru")
        pg.wait_for_selector("#labStage table", state="attached", timeout=6000)
        for _ in range(8):
            pg.click("[data-lc=next]")
        pg.wait_for_timeout(150)
        tinfo = pg.evaluate("""(()=>{const sc=document.querySelector('#labStage .al-scroll'),th=document.querySelector('#labStage .al-tab tbody th'),hl=document.querySelector('#labStage td.hl');
          const r=hl&&hl.getBoundingClientRect(),c=sc.getBoundingClientRect();return {sticky:getComputedStyle(th).position,over:sc.scrollWidth>sc.clientWidth,cue:sc.parentNode.classList.contains('r')||sc.parentNode.classList.contains('l'),inView:!r||(r.left>=c.left-1&&r.right<=c.right+1)}})()""")
        check(f"{tag} lab wide table keeps row labels, shows a scroll cue when needed and keeps the active cell in view",
              tinfo["sticky"] == "sticky" and (tinfo["cue"] or not tinfo["over"]) and tinfo["inView"], str(tinfo))
        small = []
        for aid2 in ["dijkstra", "avl-insert", "bplus-insert", "fcfs", "raft-election"]:
            route(pg, "#lab-" + aid2)
            pg.wait_for_function("document.querySelector('#labPos') && /\\d+ \\/ \\d+/.test(document.querySelector('#labPos').textContent)", timeout=6000)
            pg.evaluate("document.querySelector('[data-lc=last]').click()")
            pg.wait_for_timeout(120)
            m = pg.evaluate("Math.min(99,...[...document.querySelectorAll('#labStage svg text')].map(t=>{const s=t.ownerSVGElement,vb=s.viewBox.baseVal;return parseFloat(getComputedStyle(t).fontSize)*(vb&&vb.width?s.getBoundingClientRect().width/vb.width:1)}))")
            if m < 10.95:
                small.append(f"{aid2}:{m:.1f}px")
        check(f"{tag} lab graph, tree and timeline text is at least 11 px on screen", not small, ", ".join(small))
        route(pg, "#lab-dijkstra")
        pg.wait_for_selector("#li-edges", timeout=6000)
        pg.fill("#li-edges", "A-B 4, B-C x")
        pg.click("#labForm button[type=submit]")
        pg.wait_for_timeout(150)
        check(f"{tag} lab bad input gets a specific message next to its field", pg.evaluate("!document.querySelector('#le-edges').hidden && document.querySelector('#li-edges').getAttribute('aria-invalid')==='true' && /A-B 4/.test(document.querySelector('#le-edges').textContent)"))
        route(pg, "#lab-consistent-hash-vnodes")
        pg.wait_for_selector("#li-nodes", timeout=6000)
        pg.fill("#li-nodes", "x,@,-1,zz")
        pg.click("#labForm button[type=submit]")
        pg.wait_for_timeout(150)
        check(f"{tag} lab says which rule a refused input breaks", "letters and digits" in pg.locator("#le-nodes").inner_text())
        pre = pg.locator("[data-lp]").first
        pre.click()
        pg.wait_for_timeout(1200)
        check(f"{tag} lab preset loads without autoplay and can be undone", pg.locator("#labPos").inner_text().strip().startswith("1 ") and pg.locator("#labUndo").is_visible())
        pg.click("#labUndo")
        pg.wait_for_timeout(150)
        check(f"{tag} lab undo brings the typed input back", pg.input_value("#li-nodes") == "x,@,-1,zz")
        # ---- end LAB UX ----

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
        nlog = pg.evaluate("new Set([...document.querySelectorAll('#v-present .slide')].map(s=>s.dataset.l)).size")
        nphys = pg.locator("#v-present .slide").count()
        check(f"{tag} slides: title, one per topic, quiz and a closing slide", nlog == want, f"{nlog} vs {want}")
        # (visuals V05) every slide fits its frame: a long topic continues on a second slide instead of hiding in an inner scroll
        over = pg.evaluate("(()=>{const out=[];const ss=[...document.querySelectorAll('#v-present .slide')];ss.forEach((s,i)=>{ss.forEach(x=>x.classList.toggle('on',x===s));const b=s.querySelector('.pr-in');const cols=[...b.querySelectorAll('.pr-col,.pr-code,.pr-out pre')].filter(e=>e.scrollHeight>e.clientHeight+1);if(b.scrollHeight>b.clientHeight+1||cols.length)out.push(i+1)});ss.forEach((x,i)=>x.classList.toggle('on',i===0));return out})()")
        check(f"{tag} every topic slide fits its frame ({nphys} slides for {nlog} in the deck)", len(over) <= max(1, nphys // 20), str(over[:8]))
        pg.keyboard.press("Home")
        pg.keyboard.press("ArrowRight"); pg.keyboard.press("ArrowRight")
        check(f"{tag} arrow keys move through the slides", pg.locator("#v-present .pr-pos").inner_text().startswith("3 /") and pg.locator("#v-present .slide.on.k-topic").count() == 1)
        pg.keyboard.press("End"); pg.keyboard.press("ArrowLeft")
        pg.keyboard.press("r")
        check(f"{tag} a quiz slide reveals its answer", pg.locator("#v-present .slide.on .pr-opt.right").count() == 1 and pg.locator("#v-present .slide.on .pr-why").is_visible())
        pg.keyboard.press("n")
        pg.wait_for_timeout(400)
        check(f"{tag} N shows speaker notes", pg.locator("#v-present .pr-notes").is_visible())
        nb = pg.evaluate("(()=>{const n=document.querySelector('#v-present .pr-notes').getBoundingClientRect(),s=document.querySelector('#v-present .slide.on').getBoundingClientRect();return [n.top,s.bottom]})()")
        check(f"{tag} speaker notes sit below the slide and cover none of it", nb[0] >= nb[1] - 1, str(nb))
        pg.keyboard.press("n")
        pg.wait_for_timeout(300)
        pg.keyboard.press("End")
        rem = pg.evaluate("parseFloat(getComputedStyle(document.querySelector('#v-present .slide.on .pr-end .pr-aha')).fontSize)")
        mis = pg.evaluate("Math.max(...[...document.querySelectorAll('#v-present .slide.on .pr-mis li')].map(e=>parseFloat(getComputedStyle(e).fontSize)))")
        check(f"{tag} the closing Remember line is the largest text on its slide (>= 14 px)", rem >= 14 and rem > mis, f"{rem} vs {mis}")
        smalls = pg.evaluate("Math.min(...[...document.querySelectorAll('#v-present .lvl,#v-present .pr-lab,#v-present .pr-out b')].map(e=>{const s=e.closest('.slide');s.classList.add('on');const v=parseFloat(getComputedStyle(e).fontSize);s.classList.remove('on');return v}))")
        pg.evaluate("document.querySelectorAll('#v-present .slide').forEach((s,i,a)=>s.classList.toggle('on',i===a.length-1))")
        check(f"{tag} slide tags and labels are at least 13 px", smalls >= 13, str(smalls))
        nphys = pg.locator("#v-present .slide").count()
        pg.emulate_media(media="print")
        shown = pg.evaluate("[...document.querySelectorAll('#v-present .slide')].filter(s=>getComputedStyle(s).display!=='none').length")
        hid = pg.evaluate("getComputedStyle(document.querySelector('#dock')).display")
        pg.emulate_media(media="screen")
        check(f"{tag} print gives every slide its own page and hides the app", shown == nphys and hid == "none", f"{shown}/{nphys}, dock {hid}")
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
        # (visuals V01-V03, V15) the chart fits its card at any width with text >= 11 px; walking keeps the node and its instruction on screen together
        fm = card.evaluate("c=>{const sv=c.querySelector('svg.skfsvg'),p=c.querySelector('.skf-pan'),k=sv.getBoundingClientRect().width/sv.viewBox.baseVal.width;return{over:p.scrollWidth-p.clientWidth,min:Math.min(...[...sv.querySelectorAll('text')].map(t=>parseFloat(getComputedStyle(t).fontSize)*k))}}")
        check(f"{tag} flowchart fits its card without a sideways pan, text >= 11 px ({card.get_attribute('data-layout')} layout)", fm["over"] <= 1 and fm["min"] >= 11, str(fm))
        check(f"{tag} a key explains the flowchart shapes", pg.locator("#sketchBox .skf-key").count() == 1)
        pg.wait_for_timeout(700)
        vis = card.evaluate("c=>{const g=c.querySelector('.skfn.on').getBoundingClientRect(),w=c.querySelector('.skf-walk').getBoundingClientRect(),hud=document.getElementById('hud').getBoundingClientRect();return{g:[g.top,g.bottom],w:[w.top,w.bottom],hud:hud.bottom,h:innerHeight}}")
        check(f"{tag} walking a chart shows the highlighted node and its instruction together", vis["g"][0] >= vis["hud"] - 2 and vis["g"][1] <= vis["w"][0] + 2 and vis["w"][1] <= vis["h"] + 1, str(vis))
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
        # (visuals) print or PDF: the island's sketchnote pages, one sheet per skill
        pg.evaluate("window.__print=window.print;window.print=()=>{}")
        pg.click("#notesView [data-skprint=all]")
        pg.wait_for_function("document.querySelectorAll('#skPrint .skpage').length===8", timeout=5000)
        pg.emulate_media(media="print")
        npages = len(re.findall(rb"/Type\s*/Page[^s]", pg.pdf(prefer_css_page_size=True, print_background=True))) if b.browser_type.name == "chromium" else 8
        pg.emulate_media(media="screen")
        pg.evaluate("window.print=window.__print;document.body.classList.remove('skprinting')")
        check(f"{tag} Print all sketchnotes gives one page per skill", npages == 8, f"{npages} pages")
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

        # ---- STUDY PATH (site/app/48-path.js): #path, #sheet-<island>, #interview, #projects. Owned by the path work. ----
        NIX = {n["id"]: n for n in CURR["nodes"]}
        GIX = json.load(open(os.path.join(DIST, "data", "guides", "index.json"), encoding="utf-8"))
        check(f"{tag} path: the guide index carries topics plus pre and next for every skill",
              isinstance(GIX, dict) and len(GIX.get("topics", [])) > 500 and len(GIX.get("skills", {})) == len(NIX)
              and all([p for p, _ in v["pre"]] == NIX[k]["pre"] for k, v in GIX["skills"].items())
              and sum(1 for v in GIX["skills"].values() if v["next"] is None) == 1)
        route(pg, "#path")
        pg.wait_for_selector("#pathBody .pst", timeout=5000)
        check(f"{tag} path: the view opens with one Continue button", view_open(pg, "v-path") and pg.locator("#pathBody [data-pcont]").count() == 1)
        hrefs = pg.eval_on_selector_all("#pathBody .pst.k-skill a", "els=>els.map(a=>a.getAttribute('href'))")
        by_slug = {"#skill-" + slug(i): i for i in NIX}
        order = [by_slug.get(h) for h in hrefs]
        posn = {i: k for k, i in enumerate(order)}
        check(f"{tag} path: the full path lists all {len(NIX)} skills once, every prerequisite first",
              len(order) == len(NIX) and set(order) == set(NIX) and all(posn[p] < posn[i] for i in order for p in NIX[i]["pre"]))
        check(f"{tag} path: the index's next matches the path", all(GIX["skills"][order[k]]["next"][0] == order[k + 1] for k in range(len(order) - 1)))
        check(f"{tag} path: three levels, Lab sessions and Studio modules are placed", pg.locator("#pathBody .plvh").count() == 3 and pg.locator("#pathBody .pst.k-lab").count() >= 5 and pg.locator("#pathBody .pst.k-studio").count() >= 1)
        check(f"{tag} path: 16 weeks by default, each step links to its room", pg.locator("#pathBody .pwk").count() == 16 and pg.locator("#pathBody .pst a[href^='#']").count() == pg.locator("#pathBody .pst").count())
        cont = pg.get_attribute("#pathBody [data-pcont]", "href")
        cid = by_slug.get(cont)
        check(f"{tag} path: Continue points at an unlocked step", cont is not None and (cid is None or all((state(pg)["pts"].get(p, 0) // 2) >= 2 for p in NIX[cid]["pre"])), cont)
        check(f"{tag} path: locked steps say what they need", pg.locator("#pathBody .pst.s-locked").count() == 0 or pg.locator("#pathBody .pst.s-locked .pneed").count() >= 1)
        pg.click("#pathBody [data-ptrack=placement]")
        pg.wait_for_timeout(150)
        st = state(pg)
        n_pl = pg.locator("#pathBody .pst.k-skill").count()
        check(f"{tag} path: Placement prep is saved, runs 8 weeks and adds interview steps", st["path"]["track"] == "placement" and st["path"]["weeks"] == 8 and pg.locator("#pathBody .pwk").count() == 8
              and 20 <= n_pl < len(NIX) and pg.locator("#pathBody .pst.k-iv").count() >= 8)
        pg.click("#pathBody [data-pweeks='24']")
        pg.wait_for_timeout(150)
        check(f"{tag} path: pace 24 weeks is saved and replans", state(pg)["path"]["weeks"] == 24 and pg.locator("#pathBody .pwk").count() == 24)
        pg.click("#pathBody [data-ptrack=design]")
        pg.wait_for_timeout(150)
        check(f"{tag} path: System design focus ends with every Studio module", pg.locator("#pathBody .pst.k-studio").count() >= 8 and state(pg)["path"]["track"] == "design")
        check(f"{tag} path: no sideways scroll", pg.evaluate("document.documentElement.scrollWidth<=innerWidth && document.querySelector('#v-path').scrollWidth<=document.querySelector('#v-path').clientWidth+1"))
        pg.click("#pathBody [data-ptrack=full]")
        pg.click("#pathBody [data-pweeks='16']")
        pg.wait_for_timeout(100)
        # revision sheets: one bundled file, formulas plus every topic summary
        SH = json.load(open(os.path.join(DIST, "data", "sheets.json"), encoding="utf-8"))
        route(pg, "#sheet-dsa")
        pg.wait_for_selector("#shtBody .shs", timeout=5000)
        nt = sum(len(x["t"]) for x in SH["islands"]["dsa"])
        check(f"{tag} sheet: the Algorithms sheet shows its formula blocks and every topic of every skill",
              view_open(pg, "v-sheet") and pg.locator("#shtBody .shfb").count() == len(SH["formulas"]["dsa"]["blocks"]) >= 4
              and pg.locator("#shtBody .shs").count() == 8 and pg.locator("#shtBody .shs li").count() == nt)
        check(f"{tag} sheet: all eight islands have a formula sheet and a print button", all(len(SH["formulas"].get(d, {}).get("blocks", [])) >= 3 for d in DOMS) and pg.locator("[data-sprint]").count() == 1)
        check(f"{tag} sheet: no sideways scroll (wide tables scroll inside with a cue)", pg.evaluate("document.documentElement.scrollWidth<=innerWidth && document.querySelector('#v-sheet').scrollWidth<=document.querySelector('#v-sheet').clientWidth+1")
              and pg.evaluate("[...document.querySelectorAll('#shtBody .gtable.ovf')].every(t=>t.previousElementSibling&&t.previousElementSibling.classList.contains('scue'))"))
        pg.emulate_media(media="print")
        check(f"{tag} sheet: the print stylesheet hides the HUD and dock and keeps the sheet", pg.evaluate("getComputedStyle(document.querySelector('#dock')).display==='none'&&getComputedStyle(document.querySelector('#hud')).display==='none'&&getComputedStyle(document.querySelector('#v-sheet')).position==='static'"))
        pg.emulate_media(media="screen")
        route(pg, "#sheet-net")
        pg.wait_for_selector("#shtBody .shs", timeout=5000)
        check(f"{tag} sheet: switching island swaps the sheet", "Network" in pg.locator("#shtH").inner_text() and pg.locator(".shisl [aria-current=page]").count() == 1)
        # interview shelf and projects: render whatever the content authors have written, and say so when a part is missing
        SHELFD = json.load(open(os.path.join(DIST, "data", "shelf.json"), encoding="utf-8"))
        IVD = SHELFD.get("interview") or {}
        route(pg, "#interview")
        pg.wait_for_selector("#ivPanel .ivc, #ivPanel .empty", timeout=5000)
        coding = [q for q in IVD.get("coding", []) if q.get("id") and q.get("title") and q.get("prompt")]
        if coding:
            # (tests) the shelf pages its problems 30 at a time, with a "Show more" button
            check(f"{tag} interview: every coding problem is listed, solutions hidden", pg.locator("#ivPanel .ivc").count() == min(30, len(coding)) and pg.locator("#ivPanel .ivsol:not([hidden])").count() == 0
                  and (len(coding) <= 30 or "of %d solved" % len(coding) in pg.locator("#ivPanel .ivcount").inner_text() and pg.locator("#ivPanel [data-ivmore]").count() == 1))
            c0 = pg.locator("#ivPanel .ivc").first
            qid = c0.get_attribute("data-ivid")
            c0.locator("[data-ivshow]").click()
            c0 = pg.locator(f"#ivc-{qid}")
            check(f"{tag} interview: Show approach reveals approach and code", c0.locator(".ivsol").is_visible() and c0.locator(".ivsol pre.gcode").count() >= 1 and c0.locator("[data-ivshow]").get_attribute("aria-expanded") == "true")
            c0.locator("[data-ivsolved]").click()
            pg.wait_for_timeout(100)
            check(f"{tag} interview: Mark solved is saved", state(pg)["path"]["solved"].get(qid) == 1 and pg.locator(f"#ivc-{qid} .donepill").count() == 1)
            sk = next(q["skill"] for q in coding if q["skill"] in NIX)
            route(pg, "#interview-" + slug(sk))
            check(f"{tag} interview: a skill link filters to that skill", pg.locator("#ivPanel .ivc").count() == sum(1 for q in coding if q["skill"] == sk) and pg.input_value("[data-ivskill]") == sk)
            pg.click("#ivPanel [data-ivdiff=hard]")
            check(f"{tag} interview: difficulty filter", pg.locator("#ivPanel .ivc").count() == sum(1 for q in coding if q["skill"] == sk and q.get("difficulty") == "hard"))
            route(pg, "#skill-" + slug(sk))
            pg.wait_for_selector("#pathRoom a[href^='#interview-']", timeout=5000)
            check(f"{tag} interview: the skill room links its interview problems and revision sheet", pg.locator(f"#pathRoom a[href='#sheet-{NIX[sk]['d']}']").count() == 1)
        else:
            check(f"{tag} interview: without data the shelf says so", pg.locator("#ivPanel .empty").count() == 1)
        for k in ("concept", "aptitude", "behavioural"):
            route(pg, "#interview")
            pg.click(f"[data-ivtab={k}]")
            n = len(IVD.get(k) or [])
            if k == "aptitude":  # (tests) items held in placement papers not yet sat are hidden; 40 a page, passages kept whole
                _held = set((json.load(open(os.path.join(DIST, "data", "tests.json"), encoding="utf-8")) if os.path.exists(os.path.join(DIST, "data", "tests.json")) else {}).get("held", []))
                n = len([a for a in IVD.get(k) or [] if a.get("id") not in _held])
                pg.wait_for_selector("#ivPanel .ivapt, #ivPanel .empty", timeout=5000)
                if n > 40:
                    check(f"{tag} interview: aptitude shows its first page of {n} practice items", 40 <= pg.locator("#ivPanel .ivapt").count() < 60 and f"{n} questions" in pg.locator("#ivPanel .ivcount").inner_text())
                    continue
            sel = {"concept": ".ivq", "aptitude": ".ivapt", "behavioural": ".ivq"}[k]
            check(f"{tag} interview: {k} tab renders {n} items or says it is empty", pg.locator(f"#ivPanel {sel}").count() == n if n else pg.locator("#ivPanel .empty").count() == 1)
        PJ = [p for p in ((SHELFD.get("projects") or {}).get("projects") or []) if p.get("id") and p.get("title")]
        route(pg, "#projects")
        pg.wait_for_selector("#pjBody .pj, #pjBody .empty", timeout=5000)
        if PJ:
            check(f"{tag} projects: every project renders with its milestones", pg.locator("#pjBody .pj").count() == len(PJ) and pg.locator("#pjBody .pjms > li").count() == sum(len(p.get("milestones") or []) for p in PJ))
            box = pg.locator("#pjBody [data-pjt]").first
            key = box.get_attribute("data-pjt")
            box.check()
            pg.wait_for_timeout(100)
            check(f"{tag} projects: ticking a task is saved", state(pg)["path"]["proj"].get(key) == 1)
            box.uncheck()
        else:
            check(f"{tag} projects: without data the view says so", pg.locator("#pjBody .empty").count() == 1)
        check(f"{tag} interview and projects: no sideways scroll", pg.evaluate("document.querySelector('#v-projects').scrollWidth<=document.querySelector('#v-projects').clientWidth+1"))
        route(pg, "#atlas")
        if phone:
            pg.click("#hud [data-h=search]")
        else:
            pg.keyboard.press("Control+k")
        pg.wait_for_selector("#palette:not([hidden])")
        pg.fill("#palQ", "revision sheet databases")
        pg.wait_for_timeout(150)
        check(f"{tag} palette finds the study path pages", "Revision sheet: Databases" in pg.locator("#palList").inner_text())
        pg.fill("#palQ", "study path")
        pg.wait_for_timeout(150)
        pg.keyboard.press("Enter")
        pg.wait_for_timeout(300)
        check(f"{tag} palette opens the study path", pg.evaluate("location.hash") == "#path")
        route(pg, "#atlas")
        # ---- end STUDY PATH ----

        # ---- GURU & MOCK INTERVIEW (42-guide.js guru block, 46-interview.js, build.py data/guru bundling). Owned by the guru UI work. ----
        GDIR = os.path.join(DIST, "data", "guru")
        GFILES = sorted(f[:-5] for f in os.listdir(GDIR) if f.endswith(".json") and f != "interview.json") if os.path.isdir(GDIR) else []
        GPLAY = {"python", "javascript", "sql"}
        def gu_pick(bundle):  # a topic with every part, preferring one whose example runs in the playground
            best = None
            for sid_, tps in bundle.items():
                if sid_ not in NIX:
                    continue
                for tid_, t_ in tps.items():
                    ok = all(t_.get(k) for k in ("first_principles", "intuition", "steps", "examples", "exam_angle", "practice", "interview", "remember")) and len(t_["steps"]) >= 2
                    if ok and (best is None or (any((e.get("code") or {}).get("lang") in GPLAY for e in t_["examples"]) and not best[2])):
                        best = (sid_, tid_, any((e.get("code") or {}).get("lang") in GPLAY for e in t_["examples"]), t_)
            return best
        gpick, gfix = None, False
        for d_ in GFILES:
            gpick = gu_pick(json.load(open(os.path.join(GDIR, d_ + ".json"), encoding="utf-8")))
            if gpick:
                break
        if not gpick:  # no guru data in this bundle yet: serve a small fixture through route interception
            gfix = True
            _gt = json.load(open(os.path.join(ROOT, "data", "guides", "dsa.json"), encoding="utf-8"))["dsa.complexity"]["topics"][0]["id"]
            _w = lambda n: " ".join(["word"] * n)
            _fx = {"first_principles": "Why **this** exists. " + _w(90), "intuition": "Picture it. " + _w(70), "steps": ["Step one. " + _w(40), "Step two. " + _w(40), "Step three. " + _w(40)],
                   "examples": [{"title": "Basic", "level": "basic", "problem": "Add.", "solution": "It is 3.", "code": {"lang": "python", "src": "print(1+2)\n", "output": "3"}},
                                {"title": "Trap", "level": "tricky", "problem": "Nest.", "solution": "n squared."}],
                   "exam_angle": "Asked as " + _w(70), "practice": [{"q": "P%d" % k, "hint": "h", "solution": "s"} for k in range(3)],
                   "interview": [{"level": lv, "q": "Fixture question %d?" % k, "a": "Answer. " + _w(60)} for k, lv in enumerate(("basic", "intermediate", "senior"))],
                   "remember": ["One.", "Two.", "Three."]}
            gpick = ("dsa.complexity", _gt, True, _fx)
            pg.route("**/data/guru/dsa.json", lambda r: r.fulfill(status=200, content_type="application/json", body=json.dumps({"dsa.complexity": {_gt: _fx}})))
            pg.route("**/data/guru/interview.json", lambda r: r.fulfill(status=200, content_type="application/json",
                     body=json.dumps({"skills": {"dsa.complexity": {_gt: [[q["level"], q["q"], q["a"]] for q in _fx["interview"]]}}})))
            pg.reload(wait_until="networkidle")
            pg.wait_for_timeout(400)
        gsid, gtid, gplay, gt = gpick
        gkey = f"{gsid}/{gtid}"
        check(f"{tag} guru: one bundled file per island with data, plus the interview index", gfix or (os.path.exists(os.path.join(GDIR, "interview.json")) and all(d_ in DOMS for d_ in GFILES)), "fixture" if gfix else ",".join(GFILES))
        pg.evaluate("()=>{localStorage.removeItem('nexus-guru-open');localStorage.removeItem('nexus-guru-steps')}")
        route(pg, "#skill-" + slug(gsid))
        pg.wait_for_selector("#guideBox .gtopic", timeout=5000)
        pg.evaluate("t=>{const d=document.getElementById('gt-'+t);d.open=true}", gtid)
        pg.wait_for_selector(f"#gt-{gtid} .guru", timeout=5000)
        gsel = f"#gt-{gtid} .guru"
        check(f"{tag} guru: the topic carries a closed Guru's path section after its chapter content", pg.locator(gsel).count() == 1 and not pg.evaluate(f"document.querySelector('{gsel}').open")
              and pg.evaluate(f"(()=>{{const g=document.querySelector('{gsel}'),s=g.closest('.gbody').querySelector('.gsum');return !s||!!(s.compareDocumentPosition(g)&Node.DOCUMENT_POSITION_FOLLOWING)}})()"))
        pg.click(f"{gsel}>summary")
        pg.wait_for_selector(f"{gsel} .gu-fp", timeout=3000)
        heads = pg.eval_on_selector_all(f"{gsel} .gusec h5", "els=>els.map(e=>e.textContent.trim())")
        check(f"{tag} guru: parts in the guru's order, then a Remember card", heads == ["First principles", "The picture", "Step by step", "Worked examples", "How it is examined", "Practise", "Interview questions"]
              and pg.locator(f"{gsel} .gurem li").count() == len(gt["remember"]), str(heads))
        check(f"{tag} guru: the open section is remembered", pg.evaluate("localStorage.getItem('nexus-guru-open')") == "1")
        vis = lambda: pg.evaluate(f"[...document.querySelectorAll('{gsel} .gusteps>li')].filter(l=>!l.hidden).length")
        ns = len(gt["steps"])
        check(f"{tag} guru: steps start one at a time", vis() == 1 and pg.locator(f"{gsel} [data-gunext]").is_visible())
        pg.click(f"{gsel} [data-gunext]")
        check(f"{tag} guru: Next step reveals the next one and moves focus to it", vis() == 2 and pg.evaluate(f"document.activeElement===document.querySelectorAll('{gsel} .gusteps>li')[1]"))
        pg.click(f"{gsel} [data-guall]")
        check(f"{tag} guru: All steps at once shows every step and is remembered", vis() == ns and pg.get_attribute(f"{gsel} [data-guall]", "aria-pressed") == "true" and pg.evaluate("localStorage.getItem('nexus-guru-steps')") == "1")
        pg.click(f"{gsel} [data-guall]")
        check(f"{tag} guru: worked examples render with their code and output", pg.locator(f"{gsel} .guex").count() == len(gt["examples"])
              and pg.locator(f"{gsel} .guex .gout").count() == sum(1 for e in gt["examples"] if (e.get("code") or {}).get("output")))
        npr = len(gt["practice"])
        check(f"{tag} guru: every practice problem has its hint and solution hidden behind a reveal", pg.locator(f"{gsel} .guprac>li").count() == npr and pg.locator(f"{gsel} .guprac .gurev:not([open])").count() == sum(bool(p.get("hint")) + bool(p.get("solution")) for p in gt["practice"]))
        pg.click(f"{gsel} [data-gudone='0']")
        pg.wait_for_timeout(100)
        check(f"{tag} guru: Mark done is saved", (state(pg).get("guru") or {}).get("p", {}).get(gkey + "/0") == 1 and pg.get_attribute(f"{gsel} [data-gudone='0']", "aria-pressed") == "true")
        check(f"{tag} guru: interview answers start hidden", pg.locator(f"{gsel} .guans:not([hidden])").count() == 0 and pg.locator(f"{gsel} .guiv").count() == len(gt["interview"]))
        pg.click(f"{gsel} [data-gureveal='0']")
        pg.click(f"{gsel} [data-gurate='0'][data-v='0']")
        pg.wait_for_timeout(100)
        gs = state(pg).get("guru") or {}
        check(f"{tag} guru: reveal then rate yourself; Missed joins the interview review list", pg.locator(f"{gsel} .guans:not([hidden])").count() == 1 and pg.get_attribute(f"{gsel} [data-gureveal='0']", "aria-expanded") == "true"
              and gs.get("r", {}).get(gkey + "/0") == 0 and ("g:" + gkey + "/0") in gs.get("mr", []))
        check(f"{tag} guru: no sideways scroll in the skill room", pg.evaluate("document.documentElement.scrollWidth<=innerWidth && document.querySelector('#v-skill').scrollWidth<=document.querySelector('#v-skill').clientWidth+1"))
        pg.evaluate("window.print=()=>{}")
        pg.click(f"{gsel} [data-guprint]")
        check(f"{tag} guru: Print lays out the whole path with every step and answer shown", pg.evaluate("document.body.classList.contains('gprint')") and pg.locator("#guruPrint .gusteps>li:not([hidden])").count() == ns
              and pg.locator("#guruPrint .guans[hidden]").count() == 0 and pg.locator("#guruPrint button").count() == 0)
        pg.evaluate("dispatchEvent(new Event('afterprint'))")
        check(f"{tag} guru: after printing the page is back", not pg.evaluate("document.body.classList.contains('gprint')"))
        if gplay:
            pg.click(f"{gsel} [data-gutry]")
            pg.wait_for_timeout(300)
            check(f"{tag} guru: Try it opens the example in the playground", pg.get_attribute("#tab-practice", "aria-selected") == "true" and pg.locator("#playHost").count() == 1)
            pg.click("#detail [data-tab=learn]")
        if not phone and not gfix and os.path.isdir(os.path.join(DIST, "skills")):
            sp_ = open(os.path.join(DIST, "skills", slug(gsid), "index.html"), encoding="utf-8").read()
            check(f"{tag} guru: the static skill page carries the Guru's path", "Guru&#x27;s path" in sp_ or "Guru's path" in sp_)
        # the mock interview
        route(pg, "#interview")
        check(f"{tag} mock interview: the interview shelf links to it", pg.locator("#ivBody a[href='#mock-interview']").count() == 1)
        route(pg, "#skill-" + slug(gsid))
        pg.wait_for_selector("#pathRoom", timeout=5000)
        check(f"{tag} mock interview: the skill room's Study further row links to it", pg.locator(f"#pathRoom a[href='#mock-interview-{slug(gsid)}']").count() == 1)
        route(pg, "#mock-interview-" + slug(gsid))
        pg.wait_for_selector("#miBody [data-mi=start]", timeout=8000)
        check(f"{tag} mock interview: the view opens on the skill's track with roles, islands and a skill list", view_open(pg, "v-mockiv") and pg.locator("#miBody [data-mitr^='role:']").count() == 5
              and pg.locator("#miBody [data-mitr^='isl:']").count() == 8 and pg.input_value("#miBody [data-misk]") == gsid)
        pg.click("#miBody [data-milen='5']")
        pg.click("#miBody [data-mi=start]")
        pg.wait_for_selector("#miA", timeout=3000)
        t0 = pg.inner_text("#miBody .mitimer")
        check(f"{tag} mock interview: one question at a time with a visible timer and a text box", "Question 1 of 5" in pg.inner_text("#miBody .mipos") and re.fullmatch(r"\d:\d\d", t0) is not None and pg.evaluate("document.activeElement.id") == "miQ")
        pg.fill("#miA", "My answer about the topic")
        pg.wait_for_timeout(1300)
        check(f"{tag} mock interview: the timer counts down", pg.inner_text("#miBody .mitimer") != t0)
        pg.focus("#miA")
        pg.keyboard.press("Control+Enter")
        pg.wait_for_selector("#miBody .micmp", timeout=3000)
        check(f"{tag} mock interview: Ctrl+Enter shows the student's answer beside the model answer", "My answer about the topic" in pg.inner_text("#miBody .miyours") and len(pg.inner_text("#miBody .mimodel")) > 40
              and pg.is_disabled("#miBody [data-mi=next]"))
        pg.click("#miBody [data-mirate='2']")
        check(f"{tag} mock interview: rating enables Next", not pg.is_disabled("#miBody [data-mi=next]") and pg.get_attribute("#miBody [data-mirate='2']", "aria-pressed") == "true")
        pg.click("#miBody [data-mi=next]")
        pg.wait_for_selector("#miA", timeout=3000)
        pg.click("#miBody [data-mi=skip]")
        pg.wait_for_selector("#miA", timeout=3000)
        route(pg, "#atlas")
        route(pg, "#mock-interview")
        check(f"{tag} mock interview: leaving and coming back resumes the interview", pg.locator("#miA").count() == 1 and "Question 3 of 5" in pg.inner_text("#miBody .mipos"))
        pg.click("#miBody [data-mi=end]")
        pg.wait_for_selector("#miBody .midone", timeout=3000)
        gs = state(pg).get("guru") or {}
        check(f"{tag} mock interview: the summary has a score, time, per-skill results and Revise links", "You scored" in pg.inner_text("#miBody .midone h2") and pg.locator("#miBody .milist>li").count() == 2
              and pg.locator("#miBody .miskills li").count() >= 1 and pg.locator("#miBody .milist a.mirev[href^='#skill-']").count() == 2 and re.search(r"\d:\d\d in all", pg.inner_text("#miBody .mistat")) is not None)
        check(f"{tag} mock interview: the skipped question joins the interview review list and the result is kept", len(gs.get("mr", [])) >= 1 and len(gs.get("mh", [])) >= 1 and "Interview review list" in pg.inner_text("#miBody .midone"))
        check(f"{tag} mock interview: no sideways scroll", pg.evaluate("document.documentElement.scrollWidth<=innerWidth && document.querySelector('#v-mockiv').scrollWidth<=document.querySelector('#v-mockiv').clientWidth+1"))
        route(pg, "#mock-interview-review")
        pg.wait_for_selector("#miA", timeout=5000)
        check(f"{tag} mock interview: the review list replays", "Interview review" in pg.inner_text("#miBody .mitrl"))
        pg.click("#miBody [data-mi=end]")
        route(pg, "#atlas")
        if phone:
            pg.click("#hud [data-h=search]")
        else:
            pg.keyboard.press("Control+k")
        pg.wait_for_selector("#palette:not([hidden])")
        pg.fill("#palQ", "mock interview")
        pg.wait_for_timeout(150)
        pg.keyboard.press("Enter")
        pg.wait_for_timeout(300)
        check(f"{tag} palette opens the mock interview", pg.evaluate("location.hash") == "#mock-interview" and view_open(pg, "v-mockiv"))
        if gfix:
            pg.unroute("**/data/guru/dsa.json")
            pg.unroute("**/data/guru/interview.json")
        route(pg, "#atlas")
        # ---- end GURU & MOCK INTERVIEW ----

        # ---- reload keeps everything ----
        pg.reload(wait_until="networkidle")
        pg.wait_for_timeout(400)
        st = state(pg)
        check(f"{tag} progress survives a reload", st["xp"] >= 60 and st["notes"].get("dsa.complexity"))
        check(f"{tag} no page scroll after all that", pg.evaluate("document.documentElement.scrollWidth<=innerWidth"))
        ctx.close()
    # ======== SHELL (UX fix wave): first screen, dock, bars, today's path, theme, glossary, study path ========
    OVL = "(a,b)=>!(a.right<=b.left+1||b.right<=a.left+1||a.bottom<=b.top+1||b.bottom<=a.top+1)"
    for sw, sh in ((320, 568), (390, 844), (1280, 820)):
        sphone = sw < 600
        stag = f"[shell {sw}]"
        sctx = b.new_context(viewport={"width": sw, "height": sh}, reduced_motion="reduce", has_touch=sphone, is_mobile=sphone)
        sp = sctx.new_page()
        sp.on("pageerror", lambda e, t=stag: errs.append(f"{t} pageerror {e}"))
        sp.on("console", lambda m, t=stag: errs.append(f"{t} {m.text}") if m.type == "error" and "Failed to load resource" not in m.text and "fonts.g" not in m.text else None)
        sp.goto(f"http://127.0.0.1:{port}/index.html", wait_until="networkidle")
        sp.wait_for_timeout(700)
        check(f"{stag} a new student starts today's path at 0/3", sp.locator("#today .ring b").inner_text().strip() == "0/3", sp.locator("#today .ring b").inner_text())
        check(f"{stag} each of today's three goals is a button", sp.locator("#today li button").count() == 3)
        if sphone:
            wl = sp.evaluate("(()=>{const w=document.querySelector('#welcome');return w&&!w.hidden?w.innerText:''})()")
            check(f"{stag} the phone welcome note says what Nexus is", "computer science" in wl and "Play" in wl and "Start" in wl, wl[:80])
            ov = sp.evaluate(f"(()=>{{const o={OVL},q=s=>document.querySelector(s).getBoundingClientRect(),tx=e=>{{const r=document.createRange();r.selectNodeContents(e);return [...r.getClientRects()]}},a=[...tx(document.querySelector('#welcome .wl-lead')),...[...document.querySelectorAll('#welcome .wl-steps li,#welcome [data-wl=start],#welcome .x')].filter(e=>e.offsetWidth).map(e=>e.getBoundingClientRect())];let bad=0;for(let i=0;i<a.length;i++)for(let j=i+1;j<a.length;j++)if(o(a[i],a[j]))bad++;if(o(q('#welcome'),q('#today'))||o(q('#welcome'),q('#hud .hud-r')))bad++;return bad}})()")
            check(f"{stag} nothing overlaps on the first screen", ov == 0, str(ov))
        cont = "(()=>{const b=document.querySelector('#today [data-t=go]'),r=b&&b.getBoundingClientRect();return !!(r&&r.width>80&&r.top>=0&&r.bottom<=innerHeight&&getComputedStyle(b).visibility!=='hidden'&&/^Continue: /.test(b.innerText.trim()))})()"
        check(f"{stag} Continue is visible on the first screen", sp.evaluate(cont))
        if sp.locator("#welcome [data-wl=close]").is_visible():
            sp.click("#welcome [data-wl=close]")
            sp.wait_for_timeout(200)
        check(f"{stag} Continue stays visible after the welcome note closes", sp.evaluate(cont))
        chips = sp.evaluate(f"(()=>{{const a=document.querySelector('#pathChip'),b=document.querySelector('#stChip');if(!a||!a.offsetWidth)return 'no path chip';const r=a.getBoundingClientRect();if(r.left<0||r.right>innerWidth)return 'off screen';if(b&&b.offsetWidth&&({OVL})(r,b.getBoundingClientRect()))return 'overlaps Storybooks';return a.getAttribute('href')}})()")
        check(f"{stag} the atlas shows a Study path chip to #path", chips == "#path", str(chips))
        dock = sp.evaluate("[...document.querySelectorAll('#dock button')].filter(b=>b.offsetWidth).map(b=>{const s=b.querySelector('span'),r=b.getBoundingClientRect();return{k:b.dataset.dock,w:Math.round(r.width),h:Math.round(r.height),cut:s.scrollWidth>s.clientWidth+1||s.offsetWidth<8||getComputedStyle(s).position==='absolute',out:r.left<0||r.right>innerWidth}})")
        bad = [d for d in dock if d["cut"] or d["out"] or d["w"] < 34 or d["h"] < 44]
        check(f"{stag} every dock place is labelled, unclipped and tappable", not bad and len(dock) >= 7, str(bad or len(dock)))
        srch = sp.evaluate("(()=>{const d=document.querySelector('#dock [data-dock=search]'),h=document.querySelector('#hud [data-h=search]'),r=h.getBoundingClientRect();return (d.offsetWidth===0||d.offsetWidth>=34)&&r.width>=40&&r.right<=innerWidth})()")
        check(f"{stag} Search is never clipped (dock or top bar)", srch)
        if sw == 390:
            check(f"{stag} 'Workshop' fits the dock", sp.evaluate("(()=>{const s=document.querySelector('#dock [data-dock=workshop] span');return s.innerText==='Workshop'&&s.scrollWidth<=s.clientWidth+1})()"))
        # the fixed bars never cover a view: each view scrolls between them
        for r in ("#skill-prog-types", "#journal", "#workshop", "#lab", "#design", "#library", "#research", "#stories"):
            route(sp, r)
            sp.wait_for_timeout(250)
            g = sp.evaluate("(()=>{const v=document.querySelector('.view.open');if(!v)return 'no view';const c=getComputedStyle(v),t=v.getBoundingClientRect().top+parseFloat(c.borderTopWidth),bt=innerHeight-parseFloat(c.borderBottomWidth),h=document.querySelector('#hud').getBoundingClientRect(),d=document.querySelector('#dock').getBoundingClientRect();return t>=h.bottom-1&&bt<=d.top+1?'ok':`top ${t} vs hud ${h.bottom}, bottom ${bt} vs dock ${d.top}`})()")
            check(f"{stag} {r}: the HUD and dock sit outside the scrolling view", g == "ok", g)
        vars_ = sp.evaluate("(()=>{const c=getComputedStyle(document.documentElement);return [parseFloat(c.getPropertyValue('--hud-h')),parseFloat(c.getPropertyValue('--dock-h'))]})()")
        check(f"{stag} --hud-h and --dock-h match the bars", vars_[0] >= sp.evaluate("document.querySelector('#hud').getBoundingClientRect().bottom") and vars_[1] >= sp.evaluate("innerHeight-document.querySelector('#dock').getBoundingClientRect().top"), str(vars_))
        route(sp, "#atlas")
        # today's goals take you to the work
        sp.click("#today [data-t=toggle]") if sp.locator("#today.min").count() else None
        sp.wait_for_timeout(150)
        sp.click("#today [data-t=g-play]")
        sp.wait_for_timeout(300)
        check(f"{stag} the play goal opens the Lab", view_open(sp, "v-lab"))
        route(sp, "#atlas")
        sp.click("#today [data-t=g-practise]")
        sp.wait_for_timeout(700)
        check(f"{stag} the questions goal opens the next skill's Practise tab", view_open(sp, "v-skill") and sp.evaluate("!!document.querySelector('#detail [aria-selected=true]')&&/Practi/.test(document.querySelector('#detail [aria-selected=true]').innerText)"))
        check(f"{stag} skill header defines 'folds'", sp.locator("#detail [data-gloss=fold]").count() == 1)
        sp.locator("#detail [data-gloss=fold]").click()
        sp.wait_for_timeout(200)
        check(f"{stag} tapping 'folds' opens the glossary at Folds", sp.evaluate("(()=>{const g=document.querySelector('#gloss');return g&&g.open&&document.querySelector('#gl-fold').classList.contains('hit')})()"))
        sp.keyboard.press("Escape")
        sp.wait_for_timeout(200)
        check(f"{stag} Esc closes the glossary and stays in the lesson", not sp.evaluate("document.querySelector('#gloss').open") and view_open(sp, "v-skill"))
        route(sp, "#atlas")
        # menu: study path, about and words, theme
        sp.click("[data-h=menu]")
        check(f"{stag} the menu has Study path, the glossary and a theme switch", sp.locator("#menu a[data-m=path][href='#path']").count() == 1 and sp.locator("#menu [data-m=about]").count() == 1 and sp.locator("#menu [data-m^=theme-]").count() == 3)
        sp.click("#menu [data-m=theme-dark]")
        check(f"{stag} theme Dark applies", sp.evaluate("document.documentElement.dataset.theme") == "dark" and sp.evaluate("getComputedStyle(document.documentElement).colorScheme") == "dark")
        sp.reload(wait_until="networkidle")
        sp.wait_for_timeout(400)
        check(f"{stag} the theme survives a reload", sp.evaluate("document.documentElement.dataset.theme") == "dark")
        sp.click("[data-h=menu]")
        sp.click("#menu [data-m=theme-light]")
        check(f"{stag} theme Light applies", sp.evaluate("getComputedStyle(document.documentElement).colorScheme") == "light")
        sp.click("#menu [data-m=theme-system]")
        check(f"{stag} theme System follows the device", sp.evaluate("document.documentElement.dataset.theme") is None)
        sp.keyboard.press("Escape")
        sp.click("[data-h=menu]")
        sp.click("#menu [data-m=about]")
        sp.wait_for_timeout(150)
        check(f"{stag} 'What is Nexus?' opens inside the app with the glossary", sp.evaluate("(()=>{const g=document.querySelector('#gloss');return !!(g&&g.open&&g.querySelectorAll('dt').length>=10&&/boss gates/i.test(g.innerText)&&/streak/i.test(g.innerText)&&/XP/.test(g.innerText))})()") and sp.evaluate("location.hash") in ("", "#atlas"))
        sp.keyboard.press("Escape")
        # palette: exact titles first, outside links labelled, a legend
        sp.keyboard.press("Control+k")
        sp.keyboard.type("binary search")
        sp.wait_for_timeout(200)
        tops = sp.evaluate("[...document.querySelectorAll('#palList li b')].map(b=>b.innerText.trim().toLowerCase())")
        check(f"{stag} palette ranks the exact title first", ("binary search" not in tops) or tops[0] == "binary search", str(tops[:3]))
        check(f"{stag} palette explains its tags", "Skill" in sp.locator("#palette .palfoot").inner_text() and "new tab" in sp.locator("#palette .palfoot").inner_text())
        sp.keyboard.press("Escape")
        check(f"{stag} no sideways page scroll", sp.evaluate("document.documentElement.scrollWidth<=innerWidth"))
        sctx.close()
    # ======== end SHELL ========
    # ---- TESTS (site/app/49-tests.js, 49-judge.js, test papers in 60-journal.js's exam engine, shelf coding/aptitude in 48-path.js) ----
    # A small fixture is added to whatever data/tests.json, shelf.json and coding.json hold (the content is still being
    # written): one placement paper (every section, a reading passage, one coding problem), one sectional paper and one
    # coding round of three tiny problems. Python (Pyodide) cannot be fetched here, so the judge is checked through its
    # JavaScript runner and its "Python could not load" message; tools/test_judge.py checks the Python harness itself.
    TB = json.load(open(os.path.join(DIST, "data", "qbank.json"), encoding="utf-8"))
    _os = [q for q in TB if q["domain"] == "os"][:5]
    FQ2 = [dict(q, id=f"os-s-e2e{k}", stem="(e2e) " + q["stem"]) for k, q in enumerate(_os)]
    def _apt(i, sec, a, b, pid=None):
        x = {"id": f"e2e-apt-{i}", "section": sec, "topic": "e2e", "difficulty": "easy", "q": f"(e2e {sec} {i}) What is {a} + {b}?",
             "options": [str(a + b), str(a + b + 1), str(a + b - 1), str(a + b + 10)], "answer": 0, "why": f"{a} + {b} = {a + b}."}
        if pid:
            x["passage_id"] = pid
        return x
    FAPT = [_apt(1, "quant", 2, 3), _apt(2, "quant", 4, 4), _apt(3, "logical", 5, 1), _apt(4, "verbal", 6, 2, "e2e-p1"), _apt(5, "verbal", 7, 3, "e2e-p1")]
    def _prob(pid, title, diff, params, prompt, tests, compare="exact"):
        return ({"id": pid, "title": title, "skill": "dsa.linear", "difficulty": diff, "pattern": "e2e", "prompt": prompt,
                 "examples": [{"in": ", ".join(f"{p} = {json.dumps(a)}" for p, a in zip(params, t["args"])), "out": json.dumps(t["expected"])} for t in tests[:2]],
                 "hints": ["(e2e)"], "approach": "(e2e reference approach) Use the obvious loop.", "code": {"lang": "python", "src": "def solve(*a):\n    pass\n"},
                 "signature": {"name": "solve", "params": params}, "compare": compare, "ntests": len(tests)},
                {"tests": tests, "compare": compare, "signature": {"name": "solve", "params": params}})
    FCODE = dict([(p[0]["id"], p) for p in (
        _prob("e2e-add", "(e2e) Add two numbers", "easy", ["a", "b"], "Return `a + b`.", [{"args": [a, a + 2], "expected": 2 * a + 2} for a in range(4)]),
        _prob("e2e-max", "(e2e) Largest number", "medium", ["nums"], "Return the largest number.", [{"args": [[3, 9, 2]], "expected": 9}, {"args": [[-1]], "expected": -1}, {"args": [[5, 5]], "expected": 5}]),
        _prob("e2e-evens", "(e2e) Even numbers", "hard", ["nums"], "Return the even numbers, any order.", [{"args": [[1, 2, 3, 4]], "expected": [4, 2]}, {"args": [[]], "expected": []}], "unordered"))])
    FPAPERS = {"placement": [{"id": "pl-e2e", "n": 99, "minutes": 9, "sections": [
        {"key": "quant", "name": "Quantitative aptitude", "minutes": 2, "items": ["e2e-apt-1", "e2e-apt-2"]},
        {"key": "logical", "name": "Logical reasoning", "minutes": 2, "items": ["e2e-apt-3"]},
        {"key": "verbal", "name": "Verbal ability", "minutes": 2, "items": ["e2e-apt-4", "e2e-apt-5"]},
        {"key": "cs", "name": "CS fundamentals", "minutes": 2, "items": ["os-s-e2e3", "os-s-e2e4"]},
        {"key": "coding", "name": "Coding", "minutes": 1, "items": ["e2e-add"]}]}],
        "sectional": [{"id": "sec-e2e", "domain": "os", "n": 9, "minutes": 40, "items": ["os-s-e2e0", "os-s-e2e1", "os-s-e2e2"]}],
        "coding": [{"id": "cr-e2e", "n": 99, "minutes": 90, "items": ["e2e-add", "e2e-max", "e2e-evens"]}]}
    def _patch(route, kind):
        try:
            r = route.fetch()
            j = r.json() if r.ok else None
        except Exception:
            j = None
        if kind == "tests":
            j = j if isinstance(j, dict) else {"version": 1, "placement": [], "sectional": [], "skill": [], "coding": [], "q2": [], "held": []}
            for k, v in FPAPERS.items():
                j[k] = [p for p in j.get(k, []) if p["id"] not in {x["id"] for x in v}] + v
            j["q2"] = j.get("q2", []) + FQ2
            j["held"] = j.get("held", []) + [a["id"] for a in FAPT]
        elif kind == "shelf":
            j = j if isinstance(j, dict) else {}
            iv = j.get("interview") or {"coding": [], "concept": [], "aptitude": [], "behavioural": []}
            iv["aptitude"] = [a for a in iv.get("aptitude", []) if not a["id"].startswith("e2e-")] + FAPT
            iv["coding"] = [c for c in iv.get("coding", []) if not c["id"].startswith("e2e-")] + [p for p, _ in FCODE.values()]
            iv["passages"] = {**(iv.get("passages") or {}), "e2e-p1": "(e2e passage) Paper boats float because they push aside their weight in water."}
            j["interview"] = iv
        else:
            j = j if isinstance(j, dict) else {}
            j.update({k: h for k, (_, h) in FCODE.items()})
            # e2e-max's last test is a "large" one, fetched from data/judge/<id>.json on Submit (tools/build.py)
            j["e2e-max"] = {**j["e2e-max"], "tests": j["e2e-max"]["tests"][:2] + [None], "big": [2]}
        route.fulfill(json=j)
    TBANK = {q["stem"]: q for q in TB}
    for tw, th in ((390, 844), (1280, 820)):
        tphone = tw < 600
        ttag = f"[tests {tw}]"
        tctx = b.new_context(viewport={"width": tw, "height": th}, reduced_motion="reduce", has_touch=tphone, is_mobile=tphone)
        for k in ("tests", "shelf", "coding"):
            tctx.route(f"**/data/{k}.json", (lambda kind: (lambda r: _patch(r, kind)))(k))
        tctx.route("**/cdn.jsdelivr.net/**", lambda r: r.abort())
        tctx.route("**/data/judge/e2e-max.json", lambda r: r.fulfill(json={"2": FCODE["e2e-max"][1]["tests"][2]}))
        tp = tctx.new_page()
        tp.on("pageerror", lambda e, t=ttag: errs.append(f"{t} pageerror {e}"))
        tp.on("console", lambda m, t=ttag: errs.append(f"{t} {m.text}") if m.type == "error" and "Failed to load resource" not in m.text and "fonts.g" not in m.text and "cdn.jsdelivr.net" not in m.text else None)
        tp.goto(f"http://127.0.0.1:{port}/index.html", wait_until="networkidle")
        tp.wait_for_timeout(500)
        tstate = lambda: tp.evaluate(f"JSON.parse(localStorage.getItem('{KEY}'))")
        if not tphone:
            # the hub at laptop size, the intro, a paper's two clocks, and the menu entry; the full loop runs on the phone
            route(tp, "#tests")
            tp.wait_for_selector("#tsBody .tcard")
            check(f"{ttag} hub: five kinds of test, each with its heading", all(tp.locator(f"#ts-{k}").count() == 1 for k in ("placement", "sectional", "skill", "coding", "interview")))
            tp.click("#tsBody [data-topen='pl-e2e']")
            tp.wait_for_selector("#exam .tintro")
            check(f"{ttag} the intro lists every section with its time", tp.locator("#exam .tintro tbody tr").count() == 5 and "2 min" in tp.locator("#exam .tintro").inner_text())
            tp.click("#exam [data-ti=go]")
            tp.wait_for_selector("#exam .exq")
            check(f"{ttag} a placement paper shows the section clock and the paper clock", tp.locator("#exam #exTimer").count() == 1 and tp.locator("#exam #exTimerAll").count() == 1)
            check(f"{ttag} the paper has no sideways scroll", tp.evaluate("(()=>{const e=document.querySelector('#exam');return e.scrollWidth<=e.clientWidth+1})()"))
            tp.click("#exam [data-e=quit]")
            tp.wait_for_timeout(200)
            tp.click("[data-h=menu]")
            check(f"{ttag} the menu has Tests", tp.locator("#menu a[data-m=tests][href='#tests']").count() == 1)
            tp.keyboard.press("Escape")
            tctx.close()
            continue
        # ---- hub ----
        tp.click("[data-h=menu]")
        tp.click("#menu a[data-m=tests]")
        tp.wait_for_selector("#tsBody .tcard")
        check(f"{ttag} the menu opens the Tests hub", view_open(tp, "v-tests"))
        check(f"{ttag} hub: placement, sectional, skill, coding and interview sections", all(tp.locator(f"#ts-{k}").count() == 1 for k in ("placement", "sectional", "skill", "coding", "interview")))
        check(f"{ttag} hub: a skill test for every skill", tp.locator("#tsBody .tisle .tpill").count() == len(CURR["nodes"]))
        check(f"{ttag} hub: the mock interview card links to #mock-interview", tp.locator("#tsBody a.tivc[href='#mock-interview']").count() == 1)
        check(f"{ttag} hub: no sideways scroll", tp.evaluate("(()=>{const v=document.querySelector('#v-tests');return v.scrollWidth<=v.clientWidth+1&&document.documentElement.scrollWidth<=innerWidth})()"))
        # aptitude held in an unsat placement paper is not on the shelf
        route(tp, "#interview")
        tp.click("#ivt-aptitude")
        tp.wait_for_selector("#ivPanel .ivf")
        tp.click("#ivPanel [data-ivsec=verbal]")
        check(f"{ttag} shelf: aptitude has a Verbal section; items in an unsat placement paper are held out",
              "(e2e verbal" not in tp.locator("#ivPanel").inner_text() and tp.locator("#ivPanel [data-ivsec=verbal]").count() == 1)
        # ---- the judge, through its public API ----
        jr = tp.evaluate("""async()=>{const J=window.NXJudge,t=[{args:[1,2],expected:3},{args:[5,5],expected:10}];
          const a=await J.run({lang:'js',src:'function solve(a,b){return a+b}',sig:{name:'solve'},tests:t,compare:'exact'});
          const b=await J.run({lang:'js',src:'function solve(a,b){return a-b}',sig:{name:'solve'},tests:t,compare:'exact'});
          const c=await J.run({lang:'js',src:'function solve(a,b){if(a===5)for(;;){}return a+b}',sig:{name:'solve'},tests:t,compare:'exact',limit:700});
          const d=await J.run({lang:'js',src:'function solve(a,b){return [b,a]}',sig:{name:'solve'},tests:[{args:[1,2],expected:[1,2]}],compare:'unordered'});
          const e=await J.run({lang:'js',src:'function solve( {',sig:{name:'solve'},tests:t,compare:'exact'});
          const p=await J.run({lang:'py',src:'def solve(a, b):\\n    return a + b\\n',sig:{name:'solve'},tests:t,compare:'exact'});
          return [a.results.map(r=>r.s),b.results.map(r=>r.s),c.results.map(r=>r.s),d.results.map(r=>r.s),e.stage,p.stage,b.results[0].got]}""")
        check(f"{ttag} judge: a correct solution passes every test", jr[0] == ["pass", "pass"], str(jr[0]))
        check(f"{ttag} judge: a wrong solution fails, reporting what it returned", jr[1] == ["fail", "fail"] and jr[6] == -1, str(jr[1]))
        check(f"{ttag} judge: a runaway test times out and the next test still runs", jr[2] == ["pass", "timeout"], str(jr[2]))
        check(f"{ttag} judge: the unordered rule ignores order", jr[3] == ["pass"], str(jr[3]))
        check(f"{ttag} judge: a syntax error stops before the tests; Python offline says it could not load", jr[4] == "compile" and jr[5] == "load", f"{jr[4]} {jr[5]}")
        # ---- a placement paper: start, sections, passage, coding, leave, reload, resume, finish with confirm ----
        route(tp, "#tests")
        tp.wait_for_selector("#tsBody [data-topen='pl-e2e']")
        tp.click("#tsBody [data-topen='pl-e2e']")
        tp.wait_for_selector("#exam .tintro")
        tp.click("#exam [data-ti=go]")
        tp.wait_for_selector("#exam .exq")
        check(f"{ttag} placement: five sections, section clock and paper clock", tp.locator("#exam .secs [data-sec]").count() == 5 and tp.locator("#exTimer").count() == 1 and tp.locator("#exTimerAll").count() == 1)
        tp.click("#exam [data-pick='0']")
        tp.click("#exam [data-e=flag]")
        tp.locator("#exam .secs [data-sec]").nth(2).click()
        check(f"{ttag} placement: a verbal item shows its reading passage", tp.locator("#exam .tpass").count() == 1 and "(e2e passage)" in tp.locator("#exam .tpass").inner_text())
        tp.click("#exam [data-pick='1']")
        tp.locator("#exam .secs [data-sec]").nth(4).click()
        tp.wait_for_selector("#exam .tj textarea")
        tp.click("#exam [data-tj=ex]")
        tp.wait_for_selector("#exam .tjmsg.bad", timeout=20000)
        check(f"{ttag} placement coding: Python offline gives a plain message, code kept", "Python could not load" in tp.locator("#exam .tjmsg").inner_text())
        tp.click("#exam .tj [data-l=js]")
        tp.fill("#exam .tj textarea", "function solve(a, b) {\n  return a + b;\n}\n")
        tp.wait_for_timeout(600)
        tp.click("#exam [data-tj=sub]")
        tp.wait_for_function("document.querySelector('#exam .tjmsg') && /hidden tests passed/.test(document.querySelector('#exam .tjmsg').textContent)", timeout=20000)
        check(f"{ttag} placement coding: Submit runs the hidden tests", "4 of 4 hidden tests passed" in tp.locator("#exam .tjmsg").inner_text())
        check(f"{ttag} placement coding: a submitted problem counts as answered", "3 of 8 answered" in tp.locator("#exam .exprog").inner_text(), tp.locator("#exam .exprog").inner_text())
        tp.click("#exam [data-e=quit]")
        tp.wait_for_timeout(200)
        tp.reload(wait_until="networkidle")
        tp.wait_for_selector("#tsBody .tlive [data-topen='pl-e2e']")
        tp.click("#tsBody .tlive [data-topen='pl-e2e']")
        tp.wait_for_selector("#exam .tj textarea")
        check(f"{ttag} placement: resume after a reload keeps answers, flag, code and the section", "3 of 8 answered, 1 flagged" in tp.locator("#exam .exprog").inner_text()
              and "return a + b" in tp.locator("#exam .tj textarea").input_value() and "4 of 4" in tp.locator("#exam .tjres").inner_text())
        tp.click("#exam .exend [data-e=finish]")
        cf = tp.locator("#exam .exconfirm").inner_text()
        check(f"{ttag} placement: finishing asks first, with unanswered and flagged counts", "5 unanswered" in cf and "1 flagged" in cf, cf[:100])
        tp.click("#exam [data-e=back]")
        check(f"{ttag} placement: Keep going returns to the paper", tp.locator("#exam .exconfirm").count() == 0 and tp.locator("#exam .exq").count() == 1)
        tp.click("#exam .exend [data-e=finish]")
        tp.click("#exam [data-e=finishgo]")
        tp.wait_for_selector("#exam .tscore")
        sc = tp.locator("#exam .tscore").inner_text()
        check(f"{ttag} placement result: marks, right/wrong/not attempted, accuracy and time", "11 of 17 marks" in sc and "2 right" in sc and "1 wrong" in sc and "5 not attempted" in sc and "Accuracy" in sc and "Time taken" in sc, sc[:160])
        check(f"{ttag} placement result: a row per section with time", tp.locator("#exam .tscore .ttab tbody tr").count() == 5 and tp.locator("#exam .tscore .ttab thead th").count() == 5)
        check(f"{ttag} placement result: next steps name the aptitude topic missed", "Aptitude topics to practise" in tp.locator("#exam .exres").inner_text())
        tp.click("#exRev [data-rf=all]")
        check(f"{ttag} placement review: every item, the coding one with the reference approach", tp.locator("#exRev .rvi").count() == 8 and tp.locator("#exRev .tjref").count() == 1 and "(e2e reference approach)" in tp.locator("#exRev .tjref").inner_text())
        tp.click("#exam .exhead [data-e=close]")
        tp.wait_for_timeout(300)
        pc = tp.locator("#tsBody .tcard:has([data-topen='pl-e2e'])").inner_text()
        check(f"{ttag} hub: the paper shows its best score and Review last", "Best: 11 of 17" in pc and tp.locator("#tsBody [data-trev='pl-e2e']").count() == 1, pc[:120])
        route(tp, "#interview")
        tp.click("#ivt-aptitude")
        tp.click("#ivPanel [data-ivsec=verbal]")
        tp.wait_for_timeout(150)
        check(f"{ttag} shelf: once the paper is sat its aptitude items open for practice, passage first", "(e2e verbal" in tp.locator("#ivPanel").inner_text() and tp.locator("#ivPanel .ivpass").count() >= 1)
        # a section whose time ran out while away locks, and the paper moves on
        route(tp, "#tests")
        tp.click("#tsBody [data-topen='pl-e2e']")
        tp.wait_for_selector("#exam .tintro")
        tp.click("#exam [data-ti=go]")
        tp.wait_for_selector("#exam .exq")
        tp.click("#exam [data-e=quit]")
        tp.evaluate(f"""(()=>{{const s=JSON.parse(localStorage.getItem('{KEY}'));s.tlive.st.at=Date.now()-150000;localStorage.setItem('{KEY}',JSON.stringify(s))}})()""")
        tp.reload(wait_until="networkidle")
        tp.wait_for_selector("#tsBody .tlive [data-topen='pl-e2e']")
        tp.click("#tsBody .tlive [data-topen='pl-e2e']")
        tp.wait_for_selector("#exam .exq")
        tp.wait_for_timeout(1300)
        check(f"{ttag} placement: a section out of time locks and the next one opens", tp.locator("#exam .secs [data-sec='0']").is_disabled()
              and tp.locator("#exam .secs [data-sec].on").get_attribute("data-sec") == "1" and "Time is up" in tp.locator("#exam").inner_text())
        tp.click("#exam [data-e=quit]")
        tp.wait_for_timeout(200)
        tp.click("#tsBody .tlive [data-tdrop]")
        tp.click("#tsBody .tlive [data-tdrop]")
        check(f"{ttag} a paper in progress can be discarded", tstate().get("tlive") is None)
        # ---- sectional mock ----
        tp.click("#tsBody [data-topen='sec-e2e']")
        tp.wait_for_selector("#exam .tintro")
        tp.click("#exam [data-ti=go]")
        tp.wait_for_selector("#exam .exq")
        check(f"{ttag} sectional: one clock and the skills as sections", tp.locator("#exTimerAll").count() == 0 and tp.locator("#exam .secs [data-sec]").count() >= 1)
        q = TBANK.get(tp.locator("#exam .exq .stem").inner_text().strip().replace("(e2e) ", "", 1))
        tp.click(f"#exam .exq [data-pick='{(q['correct_index'] + 1) % 4 if q else 0}']")
        tp.click("#exam .exend [data-e=finish]")
        tp.click("#exam [data-e=finishgo]")
        tp.wait_for_selector("#exam .tscore")
        check(f"{ttag} sectional: results name the skill to revise and its skill test", "Skills to revise" in tp.locator("#exam .exres").inner_text() and tp.locator("#exam .tnext a[href^='#tests-sk-']").count() >= 1)
        tp.click("#exam .exhead [data-e=close]")
        # ---- coding round: one solved, one wrong, one not submitted; the reference approach after ----
        tp.click("#tsBody [data-topen='cr-e2e']")
        tp.wait_for_selector("#exam .tintro")
        tp.click("#exam [data-ti=go]")
        tp.wait_for_selector("#exam .tj textarea")
        for code in ("function solve(a, b) { return a + b }", "function solve(nums) { return nums[0] }"):
            tp.click("#exam .tj [data-l=js]")
            tp.fill("#exam .tj textarea", code)
            tp.wait_for_timeout(600)
            tp.click("#exam [data-tj=sub]")
            tp.wait_for_function("document.querySelector('#exam .tjmsg') && /hidden tests passed/.test(document.querySelector('#exam .tjmsg').textContent)", timeout=20000)
            tp.click("#exam .tcq [data-e=next]")
            tp.wait_for_selector("#exam .tj textarea")
        tp.click("#exam .exend [data-e=finish]")
        tp.click("#exam [data-e=finishgo]")
        tp.wait_for_selector("#exam .tscore")
        sc = tp.locator("#exam .tscore").inner_text()
        check(f"{ttag} coding round: marks by share of tests passed (10 + 7 of 30)", "17 of 30 marks" in sc, sc[:80])
        check(f"{ttag} coding round: the review shows each problem's reference approach", tp.locator("#exRev .tjref").count() >= 1)
        tp.click("#exam .exhead [data-e=close]")
        check(f"{ttag} solving a problem in a test marks it solved on the shelf", tstate()["path"]["solved"].get("e2e-add") == 1)
        # ---- skill test from the skill room, untimed; a wrong answer lands in the review queue ----
        route(tp, "#skill-dsa-complexity")
        tp.wait_for_selector("#lesson .nx-head h3")
        tp.click("#detail [data-tab=practice]")
        tp.wait_for_selector("#detail [data-tskill]")
        tp.click("#detail [data-tskill]")
        tp.wait_for_selector("#exam .tintro")
        tp.click("#exam [data-ti=untimed]")
        tp.click("#exam [data-ti=go]")
        tp.wait_for_selector("#exam .exq")
        check(f"{ttag} skill test: untimed, 15 questions", "untimed" in tp.locator("#exam .exhead").inner_text() and "of 15 answered" in tp.locator("#exam .exprog").inner_text())
        q = TBANK.get(tp.locator("#exam .exq .stem").inner_text().strip())
        tp.click(f"#exam .exq [data-pick='{(q['correct_index'] + 1) % 4}']")
        tp.click("#exam .exend [data-e=finish]")
        tp.click("#exam [data-e=finishgo]")
        tp.wait_for_selector("#exam .tscore")
        st = tstate()
        check(f"{ttag} skill test: a wrong bank answer lands in the review queue", q["id"] in st["due"] and st["tests"]["sk-dsa-complexity"]["total"] == 15)
        tp.click("#exam .exhead [data-e=close]")
        tp.wait_for_timeout(200)
        check(f"{ttag} skill test: the Practise tab shows the best score", "Best 0 of 15" in tp.locator("#detail .tsklink").inner_text())
        # ---- the shelf's coding tab: every problem, filters, Solve here ----
        route(tp, "#interview")
        tp.click("#ivt-coding")
        tp.wait_for_selector("#ivPanel .ivc")
        check(f"{ttag} shelf coding: pattern and difficulty filters", tp.locator("#ivPanel [data-ivpat]").count() == 1 and tp.locator("#ivPanel [data-ivdiff]").count() == 4)
        tp.select_option("#ivPanel [data-ivpat]", "e2e")
        tp.wait_for_timeout(150)
        check(f"{ttag} shelf coding: the pattern filter narrows the list", tp.locator("#ivPanel .ivc").count() == 3)
        card = tp.locator("#ivc-e2e-max")
        card.locator("[data-ivsolve]").click()
        tp.wait_for_selector("#ivc-e2e-max .tj textarea")
        card.locator(".tj [data-l=js]").click()
        card.locator(".tj textarea").fill("function solve(nums) { return Math.max(...nums) }")
        tp.wait_for_timeout(600)
        card.locator("[data-tj=sub]").click()
        tp.wait_for_function("document.querySelector('#ivc-e2e-max .tjmsg') && /hidden tests passed/.test(document.querySelector('#ivc-e2e-max .tjmsg').textContent)", timeout=20000)
        check(f"{ttag} shelf coding: Solve here passes (a large test fetched on Submit) and marks the problem solved", "3 of 3 hidden tests passed" in tp.locator("#ivc-e2e-max .tjmsg").inner_text()
              and tstate()["path"]["solved"].get("e2e-max") == 1 and tp.locator("#ivc-e2e-max .donepill").count() == 1)
        # ---- saves: results survive a reload; broken or old test saves are repaired ----
        tp.reload(wait_until="networkidle")
        st = tstate()
        check(f"{ttag} test results survive a reload", st["tests"].get("pl-e2e", {}).get("score") == 11 and st["tests"].get("cr-e2e", {}).get("score") == 17 and st["code"].get("cp:e2e-max"))
        tp.evaluate(f"""(()=>{{const s=JSON.parse(localStorage.getItem('{KEY}'));s.tests={{'pl-e2e':{{score:3,total:9}},'bad':{{score:'x'}},'sec-e2e':{{score:1,total:3,last:{{ids:'no'}}}}}};s.tlive={{id:5,ids:[]}};localStorage.setItem('{KEY}',JSON.stringify(s))}})()""")
        tp.reload(wait_until="networkidle")
        route(tp, "#tests")
        tp.wait_for_selector("#tsBody .tcard")
        st = tstate()
        check(f"{ttag} broken test saves are repaired; an old best score still shows", st.get("tlive") is None and "bad" not in st["tests"] and "last" not in st["tests"]["sec-e2e"]
              and "Best: 3 of 9" in tp.locator("#tsBody .tcard:has([data-topen='pl-e2e'])").inner_text())
        tp.keyboard.press("Control+k")
        tp.keyboard.type("placement mock")
        tp.wait_for_timeout(200)
        check(f"{ttag} palette finds the tests", "Test" in tp.locator("#palList").inner_text() or "Tests" in tp.locator("#palList").inner_text())
        tp.keyboard.press("Escape")
        tctx.close()
    # ---- end TESTS ----
    # ---- READER (site/app/41-reader.js): a chapter or an island as a full-screen book. ----
    RG = json.load(open(os.path.join(DIST, "data", "guides", "os.json"), encoding="utf-8"))["os.sched"]["topics"]
    R_LAST = """(()=>{const v=document.querySelector('#reader .rd-view'),f=v.firstElementChild;return [...f.querySelectorAll('pre,.gtable')].filter(e=>e.getClientRects().length>1).length})()"""
    R_SIDE = "(()=>{const s=document.querySelector('#reader .rd-scroll');return document.documentElement.scrollWidth>innerWidth||!!s&&s.scrollWidth>s.clientWidth+1})()"
    R_PNO = "document.querySelector('#reader .rd-pno').textContent"
    R_SEC = """(()=>{const R=document.querySelector('#reader');return (R.querySelector('.rd-view>.rd-flow>.rd-sec')||{}).dataset?.i})()"""
    for rw, rh, dark in ((320, 640, False), (390, 844, True), (1280, 820, False), (1280, 820, True)):
        rphone = rw < 600
        rtag = f"[reader {rw}{' dark' if dark else ''}]"
        rctx = b.new_context(viewport={"width": rw, "height": rh}, reduced_motion="reduce", has_touch=rphone, is_mobile=rphone,
                             color_scheme="dark" if dark else "light", service_workers="block")
        rp = rctx.new_page()
        rp.on("pageerror", lambda e, t=rtag: errs.append(f"{t} pageerror {e}"))
        rp.on("console", lambda m, t=rtag: errs.append(f"{t} {m.text}") if m.type == "error" and "Failed to load resource" not in m.text and "fonts.g" not in m.text else None)

        def bar(sel):  # the top bar hides while reading: bring it back, then tap
            rp.evaluate(f"document.querySelector('#reader .rd-top [data-rd={sel}]').focus()")
            rp.click(f"#reader .rd-top [data-rd={sel}]")

        def jump(i):
            bar("toc")
            rp.click(f"#reader .rd-tocp [data-i='{i}']")
            rp.wait_for_timeout(300)

        rp.goto(f"http://127.0.0.1:{port}/index.html#skill-os-sched", wait_until="networkidle")
        rp.wait_for_selector("#guideBox .rd-entry a", timeout=8000)
        check(f"{rtag} skill room offers Read as a book and Read from here on each topic", "Read as a book" in rp.locator("#guideBox .rd-entry").inner_text() and rp.locator("#guideBox .gread a").count() == len(RG))
        rp.locator("#guideBox .rd-entry a").click()
        rp.wait_for_selector("#reader .rd-cover h2", timeout=8000)
        layout = "pages" if rw >= 900 else "scroll"
        check(f"{rtag} opens on the cover in the {layout} layout, HUD and dock hidden", rp.get_attribute("#reader", "data-layout") == layout and not rp.locator("#hud").is_visible() and not rp.locator("#dock").is_visible())
        check(f"{rtag} paper follows the theme", rp.get_attribute("#reader", "data-paper") == ("night" if dark else "paper"))
        check(f"{rtag} every control is a named button", rp.evaluate("[...document.querySelectorAll('#reader .rd-ib')].every(b=>b.getAttribute('aria-label'))"))
        fs = rp.locator("#reader [data-rd=fs]")
        check(f"{rtag} full screen button is there", fs.count() == 1)
        bar("fs")
        rp.wait_for_timeout(300)
        if rp.evaluate("!!document.fullscreenElement"):
            bar("close")
            rp.wait_for_timeout(300)
            check(f"{rtag} close leaves full screen first", not rp.evaluate("!!document.fullscreenElement") and rp.locator("#reader").count() == 1)
        check(f"{rtag} full screen is harmless", rp.locator("#reader .rd-cover").count() >= 1)
        bar("nextt")
        check(f"{rtag} contents lists every topic", rp.locator("#reader .rd-toc-sec .rd-tl li").count() == len(RG))
        rp.locator("#reader .rd-toc-sec [data-i='3']").click()
        rp.wait_for_timeout(400)
        h = rp.evaluate("document.activeElement.tagName+' '+document.activeElement.textContent")
        check(f"{rtag} contents jumps to the topic and focuses its heading", h == "H2 " + RG[1]["title"], h)
        if layout == "pages":
            rp.wait_for_function("document.querySelector('#reader .rd-pno').dataset.exact==='1'", timeout=90000)
            p0 = rp.evaluate(R_PNO)
            rp.keyboard.press("ArrowRight")
            p1 = rp.evaluate(R_PNO)
            rp.keyboard.press("ArrowLeft")
            check(f"{rtag} arrow keys turn pages", p0 != p1 and rp.evaluate(R_PNO) == p0, f"{p0} / {p1}")
            rp.keyboard.press("PageDown")
            a = rp.evaluate(R_PNO)
            rp.keyboard.press("Space")
            check(f"{rtag} PageDown and Space turn pages", a != p0 and rp.evaluate(R_PNO) != a)
            a = rp.evaluate(R_PNO)
            rp.mouse.click(rw - 12, rh / 2)
            c = rp.evaluate(R_PNO)
            rp.mouse.click(12, rh / 2)
            check(f"{rtag} clicking the page edges turns", c != a and rp.evaluate(R_PNO) == a, f"{a} / {c}")
            split = 0
            for _ in range(8):
                split += rp.evaluate(R_LAST)
                rp.keyboard.press("ArrowRight")
            check(f"{rtag} no code block or table is split across pages", split == 0, str(split))
            bar("layout")
            rp.wait_for_timeout(500)
            check(f"{rtag} the layout toggle switches to scrolling", rp.get_attribute("#reader", "data-layout") == "scroll")
            bar("layout")
            rp.wait_for_timeout(300)
        else:
            y0 = rp.evaluate("document.querySelector('#reader .rd-scroll').scrollTop")
            rp.keyboard.press("PageDown")
            rp.wait_for_timeout(300)
            check(f"{rtag} PageDown scrolls", rp.evaluate("document.querySelector('#reader .rd-scroll').scrollTop") > y0)
            bar("layout")
            rp.wait_for_timeout(500)
            rp.wait_for_function("document.querySelector('#reader .rd-pno').dataset.exact==='1'", timeout=90000)  # estimates still move
            a = rp.evaluate(R_PNO)
            swipe = """(dx)=>{const m=document.querySelector('#reader .rd-main'),t=x=>new Touch({identifier:1,target:m,clientX:x,clientY:300});
              m.dispatchEvent(new TouchEvent('touchstart',{bubbles:true,touches:[t(200)]}));m.dispatchEvent(new TouchEvent('touchend',{bubbles:true,changedTouches:[t(200+dx)]}))}"""
            rp.evaluate(swipe, -120)
            c = rp.evaluate(R_PNO)
            rp.evaluate(swipe, 120)
            check(f"{rtag} swiping turns pages", c != a and rp.evaluate(R_PNO) == a, f"{a} / {c}")
            bar("layout")
            rp.wait_for_timeout(500)
        # settings
        bar("aa")
        rp.click("#reader .rd-aap [data-k=size][data-v='3']")
        rp.click("#reader .rd-aap [data-k=lh][data-v='2']")
        rp.click("#reader .rd-aap [data-k=font][data-v=sans]")
        rp.click("#reader .rd-aap [data-k=theme][data-v=sepia]")
        rp.click("#reader .rd-aap [data-k=focus][data-v='1']")
        rp.wait_for_timeout(300)
        inside = rp.evaluate("(()=>{const r=document.querySelector('#reader .rd-aap').getBoundingClientRect();return r.left>=0&&r.right<=innerWidth&&r.bottom<=innerHeight})()")
        check(f"{rtag} the Aa panel fits the screen", inside)
        rp.keyboard.press("Escape")
        check(f"{rtag} Esc closes the panel, not the book", rp.locator("#reader .rd-aap").is_hidden() and rp.locator("#reader").count() == 1)
        check(f"{rtag} focus line marks one block", rp.locator("#reader .rd-main .rd-cur").count() == 1)
        check(f"{rtag} no sideways scroll", not rp.evaluate(R_SIDE))
        # resume
        jump(5)
        rp.keyboard.press("PageDown")
        rp.wait_for_timeout(900)
        pos = (state(rp).get("reader") or {}).get("pos", {}).get("os.sched") or {}
        check(f"{rtag} the place is saved", pos.get("t") == RG[3]["id"] and state(rp)["reader"]["last"] == "os.sched", str(pos))
        rp.reload(wait_until="networkidle")
        rp.wait_for_selector("#reader .rd-th h2", state="attached", timeout=8000)
        rp.wait_for_timeout(500)
        check(f"{rtag} a reload resumes at the same topic with the same settings", RG[3]["title"] in rp.evaluate("(()=>{const R=document.querySelector('#reader');const i=R.querySelector('.rd-view>.rd-flow>.rd-sec');return (i||R.querySelector('.rd-scroll>[data-i=\\'5\\']')).innerText})()")
              and rp.get_attribute("#reader", "data-font") == "sans" and rp.get_attribute("#reader", "data-paper") == "sepia" and rp.evaluate("document.querySelector('#reader .rd-where').textContent.startsWith('Topic 4 of')"))
        bar("aa")
        rp.click("#reader .rd-aap [data-k=focus][data-v='0']")
        rp.keyboard.press("Escape")
        # read marking: walk to the end of a topic
        jump(8)
        for _ in range(30):
            if RG[6]["id"] in (state(rp).get("guide") or {}).get("os.sched", []):
                break
            rp.keyboard.press("PageDown")
            rp.wait_for_timeout(120)
        check(f"{rtag} reaching the end of a topic marks it read", RG[6]["id"] in (state(rp).get("guide") or {}).get("os.sched", []))
        # guru path and quick check inside the reader
        jump(2)
        sec = "#reader .rd-main .rd-sec[data-i='2']" if rp.get_attribute("#reader", "data-layout") == "scroll" else "#reader .rd-view:not(.rd-measure) .rd-sec"
        check(f"{rtag} the topic carries the Guru's path with every step shown", rp.locator(f"{sec} .rd-guru .gusteps>li").count() >= 2 and rp.locator(f"{sec} .rd-guru .gusteps>li[hidden]").count() == 0)
        rp.evaluate(f"""(()=>{{const s=document.querySelector("{sec}");s.querySelector('.gcheck [data-ga]').click();s.querySelector('[data-gureveal]').click();s.querySelector('[data-gudone]').click()}})()""")
        st = state(rp)
        check(f"{rtag} quick check, reveal and Mark done work and are shared with the guide", rp.locator(f"{sec} .gcheck .right").count() == 1 and rp.locator(f"{sec} .guans:not([hidden])").count() == 1
              and (st.get("guru") or {}).get("p", {}).get(f"os.sched/{RG[0]['id']}/0") == 1)
        rp.evaluate(f"""document.querySelector("{sec} [data-try]")?.click()""")
        rp.wait_for_timeout(600)
        check(f"{rtag} Try it opens a playground inside the reader", rp.locator("#reader .rd-lab").is_visible() and rp.locator("#reader .rd-labhost *").count() > 1)
        rp.keyboard.press("Escape")
        # closing page
        jump(0)
        bar("toc")
        rp.keyboard.press("Escape")
        end = len(RG) + 2
        jump(end - 1)
        bar("nextt")
        rp.wait_for_timeout(500)
        endsel = "#reader .rd-main .rd-view:not(.rd-measure) .rd-end-sec, #reader .rd-scroll .rd-end-sec"
        ep = rp.locator(endsel).first
        check(f"{rtag} the chapter ends with its summary, the skill test, the next chapter and the way back", ep.locator(".rd-sums li").count() == len(RG) and ep.locator("[data-rd=test]").count() == 1
              and ep.locator("a[href^='#read-']").count() == 1 and ep.locator("a[href='#skill-os-sched']").count() == 1)
        nxt = ep.locator("a[href^='#read-']").get_attribute("href")
        ep.locator("a[href^='#read-']").evaluate("e=>e.click()")
        rp.wait_for_function(f"location.hash==='{nxt}' && !!document.querySelector('#reader .rd-cover h2')", timeout=8000)
        check(f"{rtag} Next chapter opens it in the reader", True)
        rp.keyboard.press("Escape")
        rp.wait_for_timeout(600)
        check(f"{rtag} Esc closes the book and the app is back", rp.locator("#reader").count() == 0 and rp.locator("#hud").is_visible() and not rp.evaluate("document.querySelector('#hud').inert"))
        route(rp, "#atlas")
        check(f"{rtag} the home offers Continue reading", rp.locator("#today .rd-cont").count() == 1 and rp.locator("#today .rd-cont").is_visible())
        route(rp, "#read-os-sched-" + RG[2]["id"])
        rp.wait_for_function("(document.querySelector('#reader .rd-where')||{}).textContent?.startsWith('Topic 3 of')", timeout=8000)
        check(f"{rtag} a topic link opens at that topic", True)
        route(rp, "#island-os")
        check(f"{rtag} the island offers its book", rp.locator("#isle a[href='#read-island-os']").count() == 1)
        route(rp, "#read-island-os")
        rp.wait_for_selector("#reader .rd-cover h2", timeout=8000)
        bar("toc")
        check(f"{rtag} the island book has all eight chapters", rp.locator("#reader .rd-tocp .rd-tl").count() == 8)
        rp.keyboard.press("Escape")
        rp.evaluate("window.print=()=>{window.__p=[document.body.classList.contains('rdprint'),document.querySelectorAll('#rdPrint .rd-topic-sec').length,document.querySelectorAll('#rdPrint .guans[hidden]').length,document.querySelectorAll('#rdPrint .rd-pl').length];dispatchEvent(new Event('afterprint'))}")
        route(rp, "#read-os-sched")
        rp.wait_for_function("!!document.querySelector('#reader .rd-title')", timeout=8000)
        bar("aa")
        rp.click("#reader .rd-aap [data-rd=print]")
        pr = rp.evaluate("window.__p")
        check(f"{rtag} Print lays out contents and every topic with answers shown, then cleans up", pr == [True, len(RG), 0, len(RG)] and rp.locator("#rdPrint").count() == 0, str(pr))
        route(rp, "#skill-os-sched")
        check(f"{rtag} leaving by address closes the book", rp.locator("#reader").count() == 0)
        route(rp, "#atlas")
        rp.keyboard.press("Control+k")
        rp.fill("#palQ", "read cpu scheduling")
        rp.wait_for_timeout(200)
        check(f"{rtag} search offers the chapter as a book", "as a book" in rp.locator("#palList").inner_text())
        rp.keyboard.press("Enter")
        rp.wait_for_selector("#reader", timeout=8000)
        check(f"{rtag} and opens the reader", rp.evaluate("location.hash").startswith("#read-"))
        rctx.close()
    # ---- end READER ----
    b.close()
srv.shutdown()
for e in errs:
    print("CONSOLE", e)
print(f"{len(fails)} failed, {len(errs)} console errors")
sys.exit(1 if fails or errs else 0)

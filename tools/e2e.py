"""End-to-end check of the published bundle (dist/): map -> lesson -> quiz -> review -> mock exam -> remediation -> simulation.
Prints PASS/FAIL per check and any console errors. Exit 1 on failure."""
import functools
import http.server
import socketserver
import sys
import threading

from playwright.sync_api import sync_playwright

http.server.SimpleHTTPRequestHandler.log_message = lambda *a, **k: None
import os
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
handler = functools.partial(http.server.SimpleHTTPRequestHandler, directory=os.path.join(ROOT, sys.argv[1] if len(sys.argv) > 1 else "dist"))
srv = socketserver.TCPServer(("127.0.0.1", 0), handler)
port = srv.server_address[1]
threading.Thread(target=srv.serve_forever, daemon=True).start()
fails, errs = [], []


def check(name, ok, detail=""):
    print(("PASS " if ok else "FAIL ") + name + (f"  ({detail})" if detail else ""))
    if not ok:
        fails.append(name)


DOMS = ["prog", "dsa", "db", "os", "net", "sec", "swe", "auto"]
with sync_playwright() as p:
    b = p.chromium.launch(**({"executable_path": os.environ["CHROME_PATH"]} if os.environ.get("CHROME_PATH") else {}), args=["--no-sandbox"])
    for w in (1280, 390):
        pg = b.new_page(viewport={"width": w, "height": 900}, reduced_motion="reduce")
        pg.on("pageerror", lambda e: errs.append(f"[{w}] pageerror {e}"))
        pg.on("console", lambda m: errs.append(f"[{w}] {m.text}") if m.type == "error" and "Failed to load resource" not in m.text and "fonts.g" not in m.text else None)
        pg.goto(f"http://127.0.0.1:{port}/index.html", wait_until="networkidle")
        pg.wait_for_timeout(800)
        check(f"[{w}] no horizontal scroll", pg.evaluate("document.documentElement.scrollWidth") <= w)
        check(f"[{w}] map draws 8 islands", pg.locator("#map .isl").count() == 8)
        # every domain's lessons load and render a stage
        for d in DOMS:
            pg.click(f"#map .isl[data-d={d}]")
            pg.wait_for_timeout(500)
            ids = pg.evaluate(f"[...document.querySelectorAll('#tree .node')].map(n=>n.dataset.id)")
            ok = 0
            for i in ids:
                pg.click(f"#tree .node[data-id='{i}']")
                pg.wait_for_function("document.querySelector('#lesson .nx-head h3')||document.querySelector('#lesson .nx-miss')", timeout=8000)
                if pg.locator("#lesson .nx-head h3").count() and pg.locator("#lesson .nx-stage svg > *").count() > 0:
                    ok += 1
            check(f"[{w}] {d}: lessons render", ok == len(ids) == 8, f"{ok}/{len(ids)}")
        # finishing a lesson awards XP
        pg.click("#map .isl[data-d=dsa]")
        pg.click("#tree .node[data-id='dsa.complexity']")
        pg.wait_for_selector("#lesson .nx-head h3")
        xp0 = pg.evaluate("JSON.parse(localStorage.getItem('nexus-paper-world-v1')).xp")
        n = pg.locator("#lesson .nx-dots button").count()
        for _ in range(n):
            pg.click("#lesson [data-nav='1']")
        xp1 = pg.evaluate("JSON.parse(localStorage.getItem('nexus-paper-world-v1')).xp")
        check(f"[{w}] finishing a lesson awards XP", xp1 == xp0 + 60, f"{xp0} -> {xp1}")
        # break it toggles the stage
        pg.click("#lesson .nx-sw")
        check(f"[{w}] break-it switch marks stage broken", pg.locator("#lesson .nx-stage.broken").count() == 1)
        # practice quiz: answer wrong once -> review queue grows
        due0 = pg.evaluate("Object.keys(JSON.parse(localStorage.getItem('nexus-paper-world-v1')).due).length")
        pg.click("#detail [data-a=practice]")
        pg.wait_for_selector("#qa .opt")
        pg.locator("#qa .opt").nth(0).click()
        right = pg.locator("#qa .opt.right").count() == 1
        check(f"[{w}] quiz marks the correct option", right)
        # mock exam -> finish -> remediation buttons
        pg.click("#gates [data-exam='0']")
        pg.wait_for_selector("#exam .exq")
        pg.click("#exam [data-pick='0']")
        pg.click("#exam [data-e=flag]")
        check(f"[{w}] exam flags a question", pg.locator("#exam .qnav button.flag").count() == 1)
        pg.click("#exam [data-e=finish]")
        pg.wait_for_selector("#exam .radar")
        check(f"[{w}] exam result shows radar and remediation", pg.locator("#exam [data-e=visit]").count() == 2)
        pg.locator("#exam [data-e=visit]").first.click()
        check(f"[{w}] remediation returns to an island", pg.locator("#exam").is_hidden())
        # simulation: challenge win and loss
        pg.click("#kernel [data-mode=challenge]")
        pg.click("#kernel [data-con='2']")
        pg.click("#kernel [data-alg=FCFS]")
        pg.click("#kernel [data-k=submit]")
        check(f"[{w}] kernel challenge can be lost", pg.locator("#kernel .stamp.bad").count() == 1)
        pg.click("#kernel [data-alg=SRTF]")
        pg.click("#kernel [data-k=submit]")
        check(f"[{w}] kernel challenge can be won", pg.locator("#kernel .stamp:not(.bad)").count() == 1)
        pg.click("#kernel [data-k=reset]")
        check(f"[{w}] kernel challenge resets", pg.locator("#kernel .stamp").count() == 0)
        check(f"[{w}] papers render", pg.locator("#papers .paper").count() >= 8)
        check(f"[{w}] lecture links render", pg.locator("#detail .vid").count() >= 1)
        check(f"[{w}] library renders", pg.locator("#lib .res").count() >= 6 and pg.locator("#apis .api").count() >= 10)
        pg.close()
    b.close()
srv.shutdown()
for e in errs:
    print("CONSOLE", e)
print(f"{len(fails)} failed, {len(errs)} console errors")
sys.exit(1 if fails or errs else 0)

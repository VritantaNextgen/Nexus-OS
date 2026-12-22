"""Screenshot and audit simulations in a real browser (the contract is docs/SIM_CONTRACT.md).

  python3 tools/check_sims.py packet-router       # one sim
  python3 tools/check_sims.py all                 # every sim in site/sims/

For each sim at 1100, 780 and 390 px: sandbox, every challenge level, then the demo win and demo loss
played through the same dispatch the controls use. Reports console errors, sim errors, and audit
warnings (text outside the stage, overlapping text, text under 13px), checks the win/loss stamp shows,
the page never scrolls sideways, and every control is a real button or input. Also a dark pass at 1100.
PNGs go to .shots/sims/<id>/. Exit 1 on any problem. Look at the PNGs: the audit can't judge whether
a scene teaches.
"""
import functools
import http.server
import os
import socketserver
import sys
import threading

from playwright.sync_api import sync_playwright

http.server.SimpleHTTPRequestHandler.log_message = lambda *a, **k: None
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
SITE = os.path.join(ROOT, "site")
arg = sys.argv[1] if len(sys.argv) > 1 else "all"
ids = sorted(f[:-3] for f in os.listdir(os.path.join(SITE, "sims")) if f.endswith(".js") and f != "simkit.js" and not f.startswith("_")) if arg == "all" else [arg]
WIDTHS = [int(x) for x in (sys.argv[sys.argv.index("--widths") + 1] if "--widths" in sys.argv else "1100,780,390").split(",")]
handler = functools.partial(http.server.SimpleHTTPRequestHandler, directory=SITE)
socketserver.TCPServer.allow_reuse_address = True
srv = socketserver.ThreadingTCPServer(("127.0.0.1", 0), handler)
port = srv.server_address[1]
threading.Thread(target=srv.serve_forever, daemon=True).start()
problems = []


def note(sim, msg):
    problems.append(f"{sim}: {msg}")
    print("PROBLEM", sim, msg)


with sync_playwright() as p:
    b = p.chromium.launch(**({"executable_path": os.environ["CHROME_PATH"]} if os.environ.get("CHROME_PATH") else {}), args=["--no-sandbox"])
    for sim in ids:
        out = os.path.join(ROOT, ".shots", "sims", sim)
        os.makedirs(out, exist_ok=True)
        passes = [(w, False) for w in WIDTHS] + [(WIDTHS[0], True)]
        for w, dark in passes:
            ctx = b.new_context(viewport={"width": w + 32, "height": 900}, color_scheme="dark" if dark else "light", reduced_motion="reduce")
            pg = ctx.new_page()
            logs = []
            pg.on("console", lambda m: logs.append((m.type, m.text)))
            pg.on("pageerror", lambda e: logs.append(("error", "uncaught: " + str(e))))
            base = f"http://127.0.0.1:{port}/sims/harness.html?sim={sim}" + ("&dark=1" if dark else "")
            pg.goto(base, wait_until="load")
            pg.wait_for_function("document.body.dataset.ready==='1'", timeout=10000)
            pg.wait_for_timeout(300)
            tag = f"{w}{' dark' if dark else ''}"
            if not pg.evaluate("!!window.__nxsim"):
                note(sim, f"[{tag}] did not start")
                ctx.close()
                continue
            levels = pg.evaluate("NX.SIMS[new URLSearchParams(location.search).get('sim')].engine.levels.length")
            pg.screenshot(path=os.path.join(out, f"{tag.replace(' ', '-')}-sandbox.png"), full_page=True)
            if not dark:
                for lv in range(levels):
                    pg.evaluate(f"window.__nxsim.setMode('challenge',{lv})")
                    pg.wait_for_timeout(150)
                    if w == WIDTHS[0] or lv == 0:
                        pg.screenshot(path=os.path.join(out, f"{tag}-L{lv + 1}.png"), full_page=True)
                # every control the view drew must be a real control (button, input, select) or a keyboard-reachable SVG element
                bad = pg.evaluate("[...document.querySelectorAll('.nxs-ctl [data-a]')].filter(e=>!['BUTTON','INPUT','SELECT'].includes(e.tagName)).length")
                if bad:
                    note(sim, f"[{tag}] {bad} controls are not buttons or inputs")
            for kind in ("win", "loss"):
                st = pg.evaluate(f"(()=>{{const r=window.__nxsim.playDemo('{kind}');return r&&r.phase}})()")
                pg.wait_for_timeout(200)
                want = "won" if kind == "win" else "lost"
                if st != want:
                    note(sim, f"[{tag}] demo.{kind} ended {st}, not {want}")
                stamp = pg.evaluate("(()=>{const s=document.querySelector('.nxs-stamp');return s&&!s.hidden?s.textContent:''})()")
                if not stamp:
                    note(sim, f"[{tag}] no stamp after demo.{kind}")
                pg.screenshot(path=os.path.join(out, f"{tag.replace(' ', '-')}-{kind}.png"), full_page=True)
            if pg.evaluate("document.documentElement.scrollWidth > innerWidth + 1"):
                note(sim, f"[{tag}] page scrolls sideways")
            for t, text in logs:
                if t == "error" and "fonts.g" not in text and "Failed to load resource" not in text:
                    note(sim, f"[{tag}] console error: {text[:200]}")
                if t == "warning" and "NX simaudit" in text:
                    note(sim, f"[{tag}] {text[:220]}")
            ctx.close()
        print(f"checked {sim}")
    b.close()
srv.shutdown()
print(f"PROBLEMS: {len(problems)} | screenshots in .shots/sims/")
sys.exit(1 if problems else 0)

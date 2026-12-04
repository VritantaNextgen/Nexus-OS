"""Screenshot and audit lessons.

  python3 tools/check_lessons.py dsa                 # every lesson in site/lessons/dsa.js, every step, 1100px + 390px, plus Break it
  python3 tools/check_lessons.py dsa --only dsa.heaps
  python3 tools/check_lessons.py dsa --dark          # also a dark-theme pass at 1100px
  python3 tools/check_lessons.py all                 # every domain

Writes PNGs to .shots/lessons/<file>/ and prints: console errors, lesson errors, audit warnings
(text outside the stage, overlapping text, text under 13px). Exit code 1 if any error or warning.
Look at the PNGs with your image-reading tool: the audit can't judge whether a picture teaches.
"""
import argparse
import functools
import http.server
import os
import socketserver
import sys
import threading

from playwright.sync_api import sync_playwright

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
HERE = os.path.join(ROOT, "site", "lessons")
ap = argparse.ArgumentParser()
ap.add_argument("file")
ap.add_argument("--only")
ap.add_argument("--dark", action="store_true")
ap.add_argument("--widths", default="1100,1012,780,560,390")  # 1012 is just past NX.WIDE; 780 is the skill room beside its side panel on a laptop
a = ap.parse_args()
if a.file == "all":
    import subprocess
    rc = 0
    for d in ["prog", "dsa", "db", "os", "net", "sec", "swe", "auto"]:
        rc |= subprocess.call([sys.executable, __file__, d, "--widths", a.widths] + (["--dark"] if a.dark else []))
    sys.exit(rc)

handler = functools.partial(http.server.SimpleHTTPRequestHandler, directory=HERE)
http.server.SimpleHTTPRequestHandler.log_message = lambda *x, **k: None
srv = socketserver.TCPServer(("127.0.0.1", 0), handler)
port = srv.server_address[1]
threading.Thread(target=srv.serve_forever, daemon=True).start()
out_dir = os.path.join(ROOT, ".shots", "lessons", a.file)
os.makedirs(out_dir, exist_ok=True)
problems = 0


def run(page, url):
    page.goto(url, wait_until="load")
    page.wait_for_function("document.body.dataset.ready==='1'", timeout=15000)
    page.wait_for_timeout(250)


with sync_playwright() as p:
    b = p.chromium.launch(**({"executable_path": os.environ["CHROME_PATH"]} if os.environ.get("CHROME_PATH") else {}), args=["--no-sandbox"])
    widths = [int(w) for w in a.widths.split(",")]
    passes = [(w, "light") for w in widths] + ([(1100, "dark")] if a.dark else [])
    for w, scheme in passes:
        ctx = b.new_context(viewport={"width": w, "height": 900}, color_scheme=scheme, reduced_motion="reduce")
        page = ctx.new_page()
        msgs = []
        page.on("console", lambda m: msgs.append(f"{m.type}: {m.text}") if m.type in ("error", "warning") and "Failed to load resource" not in m.text else None)
        page.on("pageerror", lambda e: msgs.append(f"pageerror: {e}"))
        base = f"http://127.0.0.1:{port}/harness.html?f={a.file}"
        run(page, base + (f"&only={a.only}" if a.only else ""))
        ids = [i for i in (page.evaluate("document.body.dataset.ids") or "").split(",") if i]
        if not ids:
            print(f"[{w}] no lessons registered from {a.file}.js")
            problems += 1
        for lid in ids:
            nsteps = page.evaluate(f"(NX.LESSONS['{lid}'].steps||[]).length")
            has_brk = page.evaluate(f"!!NX.LESSONS['{lid}'].brk")
            for k in range(nsteps):
                for brk in ([0, 1] if has_brk and k == nsteps - 1 else [0]):
                    msgs.clear()
                    run(page, f"{base}&only={lid}&step={k}&broken={brk}")
                    tag = f"{lid}_{w}{'_dark' if scheme == 'dark' else ''}_s{k + 1}{'_break' if brk else ''}"
                    page.locator(f'[id="slot-{lid}"]').screenshot(path=os.path.join(out_dir, tag + ".png"))
                    for m in msgs:
                        print(f"[{tag}] {m}")
                        problems += 1
        print(f"[{w}{' dark' if scheme == 'dark' else ''}] checked {len(ids)} lesson(s)")
        ctx.close()
    b.close()
srv.shutdown()
print("PROBLEMS:", problems, "| screenshots in", out_dir)
sys.exit(1 if problems else 0)

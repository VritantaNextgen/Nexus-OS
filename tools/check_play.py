"""Run every starter program in data/snippets.json through the real browser runner (site/play/play.js):
JavaScript in its Web Worker, SQL in PaperSQL. Output must match the "expect" each program was verified
to print in Node, SQLite or Python (tools/verify_snippets.py). Python needs the Pyodide CDN, which tests
can't reach, so for Python this checks the offline fallback instead: the verified output is shown.

  python3 tools/check_play.py            # exit 1 on any mismatch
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
SITE = os.path.join(ROOT, "site")
snips = json.load(open(os.path.join(ROOT, "data", "snippets.json"), encoding="utf-8"))
handler = functools.partial(http.server.SimpleHTTPRequestHandler, directory=SITE)
socketserver.TCPServer.allow_reuse_address = True
srv = socketserver.ThreadingTCPServer(("127.0.0.1", 0), handler)
port = srv.server_address[1]
threading.Thread(target=srv.serve_forever, daemon=True).start()
fails = []
with sync_playwright() as p:
    b = p.chromium.launch(**({"executable_path": os.environ["CHROME_PATH"]} if os.environ.get("CHROME_PATH") else {}), args=["--no-sandbox"])
    pg = b.new_page()
    pg.goto(f"http://localhost:{port}/play/harness.html")   # localhost is a secure context, as the live site is
    pg.wait_for_function("document.body.dataset.ready==='1'")
    has_sql = pg.evaluate("!!window.PaperSQL")
    for sid, s in snips.items():
        if s["lang"] == "sql" and not has_sql:
            print(f"SKIP {sid}: PaperSQL not built yet")
            continue
        r = pg.evaluate("([l,c])=>NXPlay.run(l,c)", [s["lang"], s["code"]])
        got = ("\n\n".join(r.get("out") or []) if s["lang"] == "sql" else "\n".join(r.get("out") or [])).rstrip("\n")
        ok = r.get("ok") and got == s["expect"].rstrip("\n")
        if not ok:
            fails.append(sid)
            print(f"FAIL {sid} [{s['lang']}]: {r.get('err') or ''}\n  expected: {s['expect'][:160]!r}\n  got:      {got[:160]!r}")
    # Python offline: an unchanged starter program must show its verified output
    if any("py" in s for s in snips.values()):
        sid = next(k for k, s in snips.items() if "py" in s)
        pg.evaluate("""([s])=>{window.__m=NXPlay.mount(document.getElementById('host'),{snippet:s})}""", [snips[sid]])
        pg.click("#host [data-l=py]")
        pg.click("#host [data-x=run]")
        pg.wait_for_function("/^(Ran|Stopped)/.test(document.querySelector('#host .st').textContent)", timeout=70000)
        out = pg.inner_text("#host .nxp-out")
        if snips[sid]["py"]["expect"].strip().splitlines()[0] not in out:
            fails.append(sid + " py fallback")
            print(f"FAIL {sid} python fallback did not show the verified output: {out[:200]!r}")
    b.close()
srv.shutdown()
n = sum(1 for s in snips.values() if s["lang"] != "sql" or has_sql)
print(("PASS" if not fails else "FAIL") + f"  {n - len(fails)}/{n} programs match in the browser runner; python offline fallback checked")
sys.exit(1 if fails else 0)

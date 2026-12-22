"""Screenshot helper for looking at the built app.
usage: python3 tools/shot.py OUTDIR WIDTH[xHEIGHT] [--dark] [--full] STEP...
STEP: '#route' (go + screenshot) | 'js:CODE' | 'click:SELECTOR' | 'key:Name' | 'type:TEXT' | 'wait:MS' |
      'shot:NAME' | 'scroll:PIXELS'. Phones (width < 600) get touch. Prints console errors."""
import sys, re, os, threading, http.server, socketserver, functools
from playwright.sync_api import sync_playwright
a = sys.argv[1:]; out = a.pop(0); wh = a.pop(0)
w, h = (wh.split('x') + ['0'])[:2] if 'x' in wh else (wh, '0'); w = int(w); h = int(h) or (844 if w < 600 else 900)
dark = '--dark' in a; full = '--full' in a; a = [x for x in a if not x.startswith('--')]
os.makedirs(out, exist_ok=True)
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *x): pass
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'dist')
srv = socketserver.TCPServer(('127.0.0.1', 0), functools.partial(Q, directory=ROOT)); port = srv.server_address[1]
threading.Thread(target=srv.serve_forever, daemon=True).start()
n = 0
with sync_playwright() as p:
    b = p.chromium.launch(args=['--no-sandbox'])
    ctx = b.new_context(viewport={'width': w, 'height': h}, color_scheme='dark' if dark else 'light', has_touch=w < 600, is_mobile=w < 600)
    pg = ctx.new_page(); errs = []
    pg.on('console', lambda m: m.type == 'error' and 'TUNNEL' not in m.text and 'api/tutor' not in (m.location.get('url') or '') and errs.append(m.text[:200]))
    pg.on('pageerror', lambda e: errs.append('uncaught: ' + str(e)[:200]))
    pg.goto(f'http://127.0.0.1:{port}/index.html', wait_until='networkidle'); pg.wait_for_timeout(700)
    def shot(name):
        global n; n += 1
        f = f"{out}/{n:02d}-{re.sub(r'[^a-z0-9]+', '-', name.lower()).strip('-') or 'home'}-{w}{'-dark' if dark else ''}.png"
        pg.screenshot(path=f, full_page=full); print('SHOT', f)
    for s in a:
        try:
            if s.startswith('#'): pg.evaluate("h=>location.hash=h", s); pg.wait_for_timeout(1400); shot(s[1:])
            elif s.startswith('js:'): pg.evaluate(s[3:]); pg.wait_for_timeout(600)
            elif s.startswith('click:'): pg.locator(s[6:]).first.click(timeout=4000); pg.wait_for_timeout(700)
            elif s.startswith('key:'): pg.keyboard.press(s[4:]); pg.wait_for_timeout(400)
            elif s.startswith('type:'): pg.keyboard.type(s[5:]); pg.wait_for_timeout(400)
            elif s.startswith('wait:'): pg.wait_for_timeout(int(s[5:]))
            elif s.startswith('shot:'): shot(s[5:])
            elif s.startswith('scroll:'): pg.mouse.wheel(0, int(s[7:])); pg.wait_for_timeout(500)
        except Exception as e: print('STEP FAILED', s, '->', str(e)[:200])
    print('CONSOLE ERRORS:', errs or 'none')

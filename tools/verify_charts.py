#!/usr/bin/env python3
"""Rendering gate for the sketchbook's drawings (site/app/43-notes.js), measured in a real browser on the built app.

usage: python3 tools/verify_charts.py [DIST] [--widths 390,320] [--shots DIR]

For every flowchart of every island (#flows-<domain>), at each width (phones by default):
- no sideways scroll: the chart fits its card and the page does not scroll sideways;
- every piece of text (node text and edge labels) renders at >= 11 px;
- node text stays inside its node; no two nodes overlap; no edge label touches a node or another label;
- every node of the data is drawn, and the shape key is on the page.
For every skill's sketchnote page (#notes-<skill>): mini-diagram text renders at >= 11 px and the diagram either fits
or scrolls with a visible cue. --shots saves one picture per chart for a look by eye.
Exit code 1 on any failure."""
import sys, os, json, threading, http.server, socketserver, functools
from playwright.sync_api import sync_playwright

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
args = sys.argv[1:]
DIST = os.path.abspath(args.pop(0)) if args and not args[0].startswith("--") else os.path.join(ROOT, "dist")
WIDTHS = [390, 320]; SHOTS = None
if "--widths" in args: WIDTHS = [int(x) for x in args[args.index("--widths") + 1].split(",")]
if "--shots" in args: SHOTS = args[args.index("--shots") + 1]; os.makedirs(SHOTS, exist_ok=True)
DOMS = ["prog", "dsa", "db", "os", "net", "sec", "swe", "auto"]
MIN_PX = 11

class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass

MEASURE = r"""(min)=>{
  const R=e=>{const r=e.getBoundingClientRect();return{x:r.left,y:r.top,w:r.width,h:r.height}};
  const ov=(a,b,m=0)=>Math.min(a.x+a.w,b.x+b.w)-Math.max(a.x,b.x)>m&&Math.min(a.y+a.h,b.y+b.h)-Math.max(a.y,b.y)>m;
  const inside=(a,b,m=1.5)=>a.x>=b.x-m&&a.y>=b.y-m&&a.x+a.w<=b.x+b.w+m&&a.y+a.h<=b.y+b.h+m;
  const out=[];
  document.querySelectorAll('.skflow').forEach(card=>{const id=card.dataset.flow,sv=card.querySelector('svg.skfsvg'),pan=card.querySelector('.skf-pan'),bad=[];
    if(!sv){out.push({id,bad:['no chart drawn']});return}
    const k=sv.getBoundingClientRect().width/sv.viewBox.baseVal.width;let minpx=99;
    sv.querySelectorAll('text').forEach(t=>{const px=parseFloat(getComputedStyle(t).fontSize)*k;minpx=Math.min(minpx,px)});
    if(minpx<min)bad.push('text '+minpx.toFixed(1)+'px');
    if(pan.scrollWidth>pan.clientWidth+1)bad.push('scrolls sideways by '+(pan.scrollWidth-pan.clientWidth));
    if(card.scrollWidth>card.clientWidth+1)bad.push('card overflows');
    const nodes=[...sv.querySelectorAll('.skfn')].map(g=>({id:g.dataset.fn,box:R(g.querySelector('path:not(.skf)')),txt:R(g.querySelector('text'))}));
    nodes.forEach(n=>{if(!inside(n.txt,n.box,2))bad.push('text outside node '+n.id)});
    for(let i=0;i<nodes.length;i++)for(let j=i+1;j<nodes.length;j++)if(ov(nodes[i].box,nodes[j].box,1))bad.push('nodes overlap '+nodes[i].id+'/'+nodes[j].id);
    const labs=[...sv.querySelectorAll('.skfl')].map(g=>({t:g.textContent,box:R(g.querySelector('rect')),txt:R(g.querySelector('text'))}));
    labs.forEach(l=>{if(!inside(l.txt,l.box,1.5))bad.push('label text outside its pill "'+l.t+'"');nodes.forEach(n=>{if(ov(l.box,n.box,.5))bad.push('label "'+l.t+'" on node '+n.id)})});
    for(let i=0;i<labs.length;i++)for(let j=i+1;j<labs.length;j++)if(ov(labs[i].box,labs[j].box,.5))bad.push('labels overlap "'+labs[i].t+'"/"'+labs[j].t+'"');
    out.push({id,layout:card.dataset.layout,minpx:+minpx.toFixed(1),nodes:nodes.length,labels:labs.length,bad})});
  return{cards:out,docOver:document.documentElement.scrollWidth-innerWidth,viewOver:(()=>{const v=document.querySelector('#v-notes');return v.scrollWidth-v.clientWidth})(),key:!!document.querySelector('#notesView .skf-key')}}"""

FIGS = r"""(min)=>[...document.querySelectorAll('#notesView .skp-fig')].map(f=>{const sv=[...f.querySelectorAll('svg.skd')].find(s=>s.getClientRects().length);if(!sv)return{bad:['no diagram shown']};
  const k=sv.getBoundingClientRect().width/sv.viewBox.baseVal.width;let minpx=99;sv.querySelectorAll('text').forEach(t=>{minpx=Math.min(minpx,parseFloat(getComputedStyle(t).fontSize)*k)});
  const scrolls=f.scrollWidth>f.clientWidth+1,bad=[];if(minpx<min)bad.push('diagram text '+minpx.toFixed(1)+'px');if(scrolls&&!f.classList.contains('scrolls'))bad.push('scrolls without a cue');
  return{minpx:+minpx.toFixed(1),scrolls,bad}})"""

def main():
    srv = socketserver.ThreadingTCPServer(("127.0.0.1", 0), functools.partial(Q, directory=DIST)); port = srv.server_address[1]
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    flows = {d: json.load(open(os.path.join(DIST, "data", "flows", d + ".json"), encoding="utf-8"))["flows"] for d in DOMS}
    notes = {d: json.load(open(os.path.join(DIST, "data", "notes", d + ".json"), encoding="utf-8")) for d in DOMS}
    fails = 0; total = 0; worst = 99; errs = []
    with sync_playwright() as p:
        b = p.chromium.launch(args=["--no-sandbox"])
        for w in WIDTHS:
            ctx = b.new_context(viewport={"width": w, "height": 3200 if SHOTS else 844}, has_touch=w < 600, is_mobile=w < 600, reduced_motion="reduce")
            pg = ctx.new_page()
            pg.on("pageerror", lambda e: errs.append(str(e)[:200]))
            pg.goto(f"http://127.0.0.1:{port}/index.html", wait_until="networkidle"); pg.wait_for_timeout(400)
            if SHOTS: pg.add_style_tag(content="#hud,#dock,#today{visibility:hidden!important}")
            for d in DOMS:
                pg.evaluate("h=>location.hash=h", "#flows-" + d)
                try: pg.wait_for_selector("#notesView .skflow .skfn", timeout=8000, state="attached")
                except Exception: print(f"FAIL {w} {d}: flowcharts did not draw", errs[-3:]); fails += 1; continue
                pg.wait_for_timeout(500)
                m = pg.evaluate(MEASURE, MIN_PX)
                ids = {c["id"] for c in m["cards"]}
                want = {f["id"]: len(f["nodes"]) for f in flows[d]}
                if ids != set(want): print(f"FAIL {w} {d}: charts drawn {sorted(ids)} vs data {sorted(want)}"); fails += 1
                if m["docOver"] > 0 or m["viewOver"] > 1: print(f"FAIL {w} {d}: page scrolls sideways ({m['docOver']}, {m['viewOver']})"); fails += 1
                if not m["key"]: print(f"FAIL {w} {d}: no shape key"); fails += 1
                for c in m["cards"]:
                    total += 1; worst = min(worst, c.get("minpx", 0))
                    if c.get("nodes") != want.get(c["id"]): c["bad"].append(f"drew {c.get('nodes')} of {want.get(c['id'])} nodes")
                    if c["bad"]: fails += 1; print(f"FAIL {w} {c['id']} ({c.get('layout')}): " + "; ".join(sorted(set(c["bad"]))[:6]))
                    if SHOTS:
                        pg.locator(f"#fl-{c['id']} .skf-pan").screenshot(path=os.path.join(SHOTS, f"{c['id']}-{w}.png"))
            nf = 0
            for d in DOMS:
                for sid in notes[d]:
                    pg.evaluate("h=>location.hash=h", "#notes-" + sid.replace(".", "-").replace("_", "-"))
                    try: pg.wait_for_selector("#notesView .skp-fig svg", timeout=10000, state="attached")
                    except Exception: print(f"FAIL {w} {sid}: notes page did not open"); fails += 1; continue
                    pg.wait_for_timeout(120)
                    for f in pg.evaluate(FIGS, MIN_PX):
                        nf += 1; worst = min(worst, f.get("minpx", 0))
                        if f["bad"]: fails += 1; print(f"FAIL {w} {sid} diagram: " + "; ".join(f["bad"]))
                    if SHOTS and w == WIDTHS[0]:
                        pg.locator("#notesView .skp-fig").first.screenshot(path=os.path.join(SHOTS, f"fig-{sid}-{w}.png"))
            print(f"{w}px: {len(want) if False else sum(len(v) for v in flows.values())} flowcharts and {nf} sketchnote diagrams measured")
            ctx.close()
        b.close()
    if errs: print("PAGE ERRORS:", errs[:5]); fails += 1
    print(f"charts measured: {total}; smallest rendered text: {worst:.1f}px; failures: {fails}")
    sys.exit(1 if fails else 0)

if __name__ == "__main__":
    main()

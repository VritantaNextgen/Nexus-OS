/* NEXUS sim kit: the host every domain simulation runs in, plus isometric paper-craft drawing.
   Load after lessons/kit.js. Contract: docs/SIM_CONTRACT.md. Each sim file calls NX.registerSim(def).

   A sim is two halves:
     engine  pure, deterministic, JSON state, no DOM (tested headless by tools/test_sims.mjs)
     view    turns (ctx, state) into SVG + HTML controls (checked in a browser by tools/check_sims.py)
   The host owns the frame: modes, levels, reset, play/pause/step, the win/loss stamp, telemetry,
   keyboard access and the debug audit. */
(function () {
  'use strict';
  const NX = (window.NX = window.NX || {});
  const SIMS = (NX.SIMS = NX.SIMS || {});
  const esc = NX.esc || ((s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])));
  const f1 = (v) => (Math.round(v * 10) / 10).toString();
  NX.registerSim = (def) => { SIMS[def.id] = def; };

  /* ---------- colour helpers ---------- */
  const hx = (h) => { const m = String(h).replace('#', ''); const v = m.length === 3 ? m.split('').map((c) => c + c).join('') : m; return [0, 2, 4].map((i) => parseInt(v.slice(i, i + 2), 16)); };
  const toHex = (a) => '#' + a.map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');
  NX.shade = (h, k) => { if (!/^#/.test(h)) return h; const c = hx(h); return toHex(k >= 0 ? c.map((v) => v + (255 - v) * k) : c.map((v) => v * (1 + k))); };

  /* ---------- isometric paper-craft (2:1). Grid x runs down-right, y down-left, z up.
     NX.iso(ox, oy, s) returns helpers that draw at origin (ox, oy) with s px per grid unit. ---------- */
  NX.iso = (ox, oy, s) => {
    const P = (x, y, z = 0) => [ox + (x - y) * s, oy + (x + y) * s / 2 - z * s];
    const poly = (pts, fill, o = {}) => `<polygon points="${pts.map((p) => f1(p[0]) + ',' + f1(p[1])).join(' ')}" fill="${fill}"${o.stroke ? ` stroke="${o.stroke}" stroke-width="${o.sw || 1.5}"` : ''}${o.dash ? ` stroke-dasharray="${o.dash}"` : ''}${o.op != null ? ` opacity="${o.op}"` : ''}/>`;
    const I = { P, s };
    /** Flat tile on the ground (or at height z). */
    I.tile = (x, y, w, d, fill, o = {}) => { const z = o.z || 0; return poly([P(x, y, z), P(x + w, y, z), P(x + w, y + d, z), P(x, y + d, z)], fill, o); };
    /** Paper block: light top, mid left face, dark right face, white cut edge on top. o.label sits on the top face. */
    I.block = (x, y, z, w, d, h, fill, o = {}) => {
      const top = [P(x, y, z + h), P(x + w, y, z + h), P(x + w, y + d, z + h), P(x, y + d, z + h)];
      const left = [P(x, y + d, z), P(x + w, y + d, z), P(x + w, y + d, z + h), P(x, y + d, z + h)];
      const right = [P(x + w, y, z), P(x + w, y + d, z), P(x + w, y + d, z + h), P(x + w, y, z + h)];
      const hl = o.highlight ? ` stroke="${o.highlight}" stroke-width="3"` : '';
      let g = `<g${o.attrs ? ' ' + o.attrs : ''}${o.op != null ? ` opacity="${o.op}"` : ''}>`;
      g += poly(left, NX.shade(fill, -0.12)) + poly(right, NX.shade(fill, -0.28)) + poly(top, NX.shade(fill, 0.12));
      g += `<polyline points="${top.concat([top[0]]).map((p) => f1(p[0]) + ',' + f1(p[1])).join(' ')}" fill="none" stroke="#fff" stroke-opacity=".55" stroke-width="1.2"${hl}/>`;
      if (o.label) { const c = P(x + w / 2, y + d / 2, z + h); g += NX.label(c[0], c[1] + 5, o.label, { size: o.size || 13, fill: o.textFill || NX.onCol(NX.shade(fill, 0.12)), halo: false, weight: 800 }); }
      return g + '</g>';
    };
    /** Cable or road between two grid points at height z. */
    I.link = (a, b, o = {}) => { const p = P(a[0], a[1], a[2] || 0), q = P(b[0], b[1], b[2] || 0); return `<line x1="${f1(p[0])}" y1="${f1(p[1])}" x2="${f1(q[0])}" y2="${f1(q[1])}" stroke="${o.color || 'var(--thread)'}" stroke-width="${o.width || 3}" stroke-linecap="round"${o.dash ? ` stroke-dasharray="${o.dash}"` : ''}${o.op != null ? ` opacity="${o.op}"` : ''}/>`; };
    /** Token (packet, request, bug) with a ground shadow. */
    I.token = (x, y, z, fill, o = {}) => { const p = P(x, y, z), g = P(x, y, 0), r = o.r || s * 0.28; return `<g${o.attrs ? ' ' + o.attrs : ''}><ellipse cx="${f1(g[0])}" cy="${f1(g[1])}" rx="${f1(r)}" ry="${f1(r / 2)}" fill="var(--shade)" opacity=".5"/><circle cx="${f1(p[0])}" cy="${f1(p[1])}" r="${f1(r)}" fill="${fill}" stroke="#fff" stroke-width="1.5"/>${o.label ? NX.label(p[0], p[1] + 4.5, o.label, { size: 13, fill: NX.onCol(fill), halo: false, weight: 800 }) : ''}</g>`; };
    /** Painter's order key: draw smaller keys first. */
    I.depth = (x, y, z = 0) => x + y + z * 0.01;
    return I;
  };
  /** Fit an iso grid of gw x gd cells (and up to gh height) into a w x h box; returns NX.iso helpers plus its height. */
  NX.isoFit = (w, gw, gd, gh = 2, pad = 16, maxS = 64) => {
    const s = Math.min(maxS, (w - 2 * pad) / (gw + gd));
    const h = Math.ceil((gw + gd) * s / 2 + gh * s + 2 * pad);
    const I = NX.iso(pad + gd * s, pad + gh * s, s);
    I.h = h; return I;
  };

  /* ---------- the host ---------- */
  /* Layout. Wide screens: goal and level bar on top, the stage, then the action sheet (verdict, teaching line,
     controls) beside the stats. Phones and tablets (< 900 px, class "compact"): the action sheet is sticky above
     the app's bottom dock, so the scene, the verdict, the "say" line and the controls are on screen together;
     the controls fold away, the scene shrinks a little to fit (never below 85%, so text stays readable) and
     "Fit scene" shows all of it at once. A "How to play" card (def.howto) opens before the first run of each
     level, and an optional view.guide(state, ctx) draws a step checklist and rings the next thing to tap. */
  const css = `
.nxs{--dc:#5a7ec8;background:var(--sheet);border-radius:10px;box-shadow:0 1px 0 var(--line),4px 5px 0 var(--shade);border-top:7px solid var(--dc);overflow:clip;scroll-margin-top:8px}
.nxs-top{display:flex;flex-wrap:wrap;gap:10px 18px;justify-content:space-between;align-items:flex-start;padding:16px 18px 10px}
.nxs-goal{max-width:62ch}.nxs-goal h3{font:600 21px/1.15 var(--fd);margin:0 0 4px}.nxs-goal p{margin:0;color:var(--mute);font-size:15px}
.nxs-bar,.nxs-acts{display:flex;flex-wrap:wrap;gap:6px;align-items:center}
.nxs-bar button,.nxs-acts button,.nxs-ctl button,.nxs-ctl select,.nxs-howto button{min-height:44px;padding:0 13px;border-radius:999px;border:2px solid var(--ink);background:var(--sheet);color:var(--ink);font:800 14px var(--ft);cursor:pointer}
.nxs-bar button[data-host=level]{min-width:44px}
.nxs-ctl button{padding:5px 13px;line-height:1.25;max-width:100%}
.nxs-bar button[aria-pressed=true],.nxs-acts button[aria-pressed=true],.nxs-ctl button[aria-pressed=true]{background:var(--ink);color:var(--sheet)}
.nxs-bar button.won{border-color:var(--good);color:var(--good)}.nxs-bar button.won[aria-pressed=true]{background:var(--good);color:#fff}
.nxs-bar button:disabled,.nxs-acts button:disabled,.nxs-ctl button:disabled{opacity:.45;cursor:not-allowed}
.nxs-bar .sep{width:1px;height:28px;background:var(--line);margin:0 4px}
.nxs-acts .nxs-gap{flex:1 1 0}.nxs-acts .nxs-lite{border-color:var(--line)}.nxs-acts .nxs-fold{min-width:44px;padding:0;font-size:18px}
.nxs-howto{margin:0 18px 14px;padding:14px 16px;border-radius:10px;background:color-mix(in srgb,var(--dc) 10%,var(--sheet));border:2px solid color-mix(in srgb,var(--dc) 55%,var(--line));scroll-margin-top:8px}
.nxs-howto h4{margin:0 0 8px;font:600 19px/1.2 var(--fd)}
.nxs-howto ol{margin:0;padding:0;list-style:none;display:grid;gap:8px;counter-reset:hw}
.nxs-howto li{display:grid;grid-template-columns:30px minmax(0,1fr);gap:8px;align-items:start;font-size:15px;line-height:1.45;counter-increment:hw}
.nxs-howto li::before{content:counter(hw);display:grid;place-items:center;width:28px;height:28px;border-radius:50%;background:var(--dc);color:#fff;font:800 14px var(--ft);margin-top:-2px}
.nxs-howto li b{display:block;font-size:13px;text-transform:uppercase;letter-spacing:.04em;color:var(--mute)}
.nxs-gloss{margin:10px 0 0;font-size:14.5px;line-height:1.5}.nxs-gloss dfn{font-style:normal;font-weight:800}
.nxs-howto .nxs-go{margin-top:12px;background:var(--ink);color:var(--sheet)}
.nxs-stage{position:relative;background:color-mix(in srgb,var(--dc) 8%,var(--tint));border-block:1.5px dashed var(--line);scroll-margin-top:8px}
.nxs-stage svg{display:block;width:100%;height:auto;margin:0 auto;touch-action:manipulation;user-select:none;-webkit-user-select:none}
.nxs-stage [data-a],.nxs-stage [data-ui]{cursor:pointer}.nxs-stage [data-a]:focus-visible,.nxs-stage [data-ui]:focus-visible{outline:3px solid var(--dc);outline-offset:2px}
.nxs-ring{fill:none;stroke:var(--dc);stroke-width:3.5;stroke-dasharray:7 5;pointer-events:none;animation:nxs-ring 1.1s linear infinite}
@keyframes nxs-ring{to{stroke-dashoffset:-24}}
.nxs-sheet{padding:14px 18px 12px;background:var(--sheet)}
.nxs-strip{display:grid;gap:6px;justify-items:start}
.nxs-stamp{padding:7px 14px;border-radius:8px;font:800 15px/1.35 var(--ft);transform:rotate(-1.2deg);box-shadow:3px 4px 0 var(--shade);max-width:100%}
.nxs-stamp.win{background:var(--good);color:#fff}.nxs-stamp.loss{background:var(--red);color:#fff}
.nxs-note{margin:0;font:800 14px/1.4 var(--ft);color:var(--good)}
.nxs-g1{display:none;margin:0;padding:0;border:0;background:none;color:var(--mute);font:600 14px/1.4 var(--ft);text-align:left;cursor:pointer;min-height:40px}
.nxs-g1 b{color:var(--ink)}
.nxs-say{margin:0;font-size:15px;line-height:1.45;min-height:1.45em}
.nxs-steps{display:flex;flex-wrap:wrap;gap:4px 10px;align-items:center;margin:0;padding:6px 10px;border-radius:8px;background:color-mix(in srgb,var(--dc) 12%,var(--tint));font:700 14.5px/1.4 var(--ft);width:100%;box-sizing:border-box}
.nxs-steps .dots{display:inline-flex;gap:4px}.nxs-steps .dots i{width:10px;height:10px;border-radius:50%;border:2px solid var(--dc)}.nxs-steps .dots i.ok{background:var(--dc)}
.nxs-acts{margin:10px 0 2px}
.nxs-ctl{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin-top:8px}.nxs-ctl h4{width:100%;margin:6px 0 0;font:800 13px var(--ft);color:var(--mute)}
.nxs-ctl details{width:100%;border-top:1.5px dashed var(--line);padding-top:4px}.nxs-ctl summary{min-height:44px;display:flex;align-items:center;gap:8px;font:800 14.5px var(--ft);cursor:pointer}.nxs-ctl summary small{font-weight:600;color:var(--mute)}
.nxs-ctl .nxs-in{display:flex;flex-wrap:wrap;gap:8px;align-items:center;padding-bottom:6px}
.nxs-ctl input[type=range]{accent-color:var(--dc);min-width:140px;min-height:40px}
.nxs-ctl .nxs-next,.nxs-acts .nxs-next{outline:3px dashed var(--dc);outline-offset:3px;animation:nxs-pulse 1.2s ease-in-out infinite}
@keyframes nxs-pulse{50%{outline-offset:6px}}
.nxs-low{display:grid;grid-template-columns:minmax(0,1fr);gap:10px;padding:4px 18px 18px}
.nxs-stats{display:grid;grid-template-columns:repeat(auto-fill,minmax(110px,1fr));gap:8px;align-content:start}
.nxs-stats div{background:var(--tint);border-radius:8px;padding:8px 10px}.nxs-stats b{display:block;font:600 22px/1 var(--fd)}.nxs-stats span{font-size:13px;color:var(--mute)}
.nxs-tel{font:12.5px var(--fm);color:var(--mute);margin:0;white-space:pre-wrap}
.nxs:not(.compact){display:grid;grid-template-columns:minmax(0,1.4fr) minmax(0,1fr);grid-template-areas:"top top" "how how" "stage stage" "sheet low"}
.nxs:not(.compact)>.nxs-top{grid-area:top}.nxs:not(.compact)>.nxs-howto{grid-area:how}.nxs:not(.compact)>.nxs-stage{grid-area:stage}.nxs:not(.compact)>.nxs-sheet{grid-area:sheet}.nxs:not(.compact)>.nxs-low{grid-area:low;padding-top:14px}
.nxs.compact .nxs-top{padding:12px 12px 8px}.nxs.compact .nxs-howto{margin:0 10px 12px}
.nxs.compact .nxs-sheet{position:sticky;bottom:var(--nxs-bot,0px);z-index:4;padding:8px 12px 10px;border-top:3px solid var(--dc);border-radius:14px 14px 0 0;box-shadow:0 -8px 18px -6px rgba(0,0,0,.28)}
.nxs.compact .nxs-g1{display:block;display:-webkit-box;-webkit-line-clamp:1;-webkit-box-orient:vertical;overflow:hidden;min-height:40px;line-height:40px}
.nxs.compact .nxs-g1[aria-expanded=true]{display:block}.nxs.compact.topin .nxs-g1,.nxs.compact .nxs-strip.steps .nxs-g1{display:none}
.nxs.compact.howing .nxs-sheet{position:static;box-shadow:none}
.nxs.compact .nxs-say{max-height:4.35em;overflow:auto;overscroll-behavior:contain}
.nxs.compact .nxs-acts{margin:6px 0 0}.nxs.compact .nxs-strip{gap:4px;max-height:var(--nxs-stripmax,40vh);overflow:auto;overscroll-behavior:contain}
@media(max-width:380px){.nxs.compact .nxs-acts button{padding:0 9px;font-size:13.5px}.nxs.compact .nxs-acts .nxs-lite{min-width:40px}.nxs.compact .nxs-acts{gap:4px}}
@media(max-height:700px){.nxs.compact .nxs-g1{display:none!important}.nxs.compact .nxs-say{max-height:2.9em}}
.nxs.compact .nxs-ctl{max-height:var(--nxs-ctlmax,30vh);overflow:auto;overscroll-behavior:contain;padding:2px 2px 6px}
.nxs.compact .nxs-ctl.more{-webkit-mask-image:linear-gradient(#000 calc(100% - 26px),transparent);mask-image:linear-gradient(#000 calc(100% - 26px),transparent)}
.nxs.compact.folded .nxs-ctl{display:none}
.nxs.compact .nxs-low{padding:12px 12px 14px}
@media (prefers-reduced-motion:reduce){.nxs-ring,.nxs-ctl .nxs-next,.nxs-acts .nxs-next{animation:none}}`;
  const addCss = () => { if (document.getElementById('nxs-css')) return; const st = document.createElement('style'); st.id = 'nxs-css'; st.textContent = css; document.head.appendChild(st); };
  /* the app's fixed top bar and bottom dock: the shell's --hud-h / --dock-h if set, else measured, else nothing (bare harness) */
  const cssPx = (n) => { const v = parseFloat(getComputedStyle(document.documentElement).getPropertyValue(n)); return isFinite(v) ? v : 0; };
  const chrome = () => {
    const hud = document.getElementById('hud'), dock = document.getElementById('dock');
    const hr = hud && hud.getClientRects().length ? hud.getBoundingClientRect() : null, dr = dock && dock.getClientRects().length ? dock.getBoundingClientRect() : null;
    const top = Math.max(cssPx('--hud-h'), hr && hr.height ? hr.bottom : 0);
    const bot = Math.max(cssPx('--dock-h'), dr && dr.height && dr.top > innerHeight / 2 ? innerHeight - dr.top : 0);
    return { top: Math.round(top), bot: Math.round(bot ? bot + 6 : 0) };
  };
  const scroller = (el) => { for (let p = el.parentElement; p; p = p.parentElement) { const o = getComputedStyle(p).overflowY; if ((o === 'auto' || o === 'scroll') && p.scrollHeight > p.clientHeight) return p; } return null; };
  /** Scroll el so its top sits just under the fixed top bar. */
  const revealTop = (el, smooth) => {
    if (!el || !el.getClientRects().length) return;
    const c = chrome(), d = el.getBoundingClientRect().top - (c.top + 8), sc = scroller(el), behavior = smooth ? 'smooth' : 'auto';
    if (Math.abs(d) < 2) return;
    if (sc) sc.scrollBy({ top: d, behavior }); else window.scrollBy({ top: d, behavior });
  };
  const seenKey = 'nxs-howto-seen';
  const seen = { get(k) { try { return (JSON.parse(localStorage.getItem(seenKey) || '{}'))[k] === 1; } catch (e) { return false; } },
    set(k) { try { const o = JSON.parse(localStorage.getItem(seenKey) || '{}'); o[k] = 1; localStorage.setItem(seenKey, JSON.stringify(o)); } catch (e) { /* private mode */ } } };

  /** Play a registered sim in host. opts: {mode:'sandbox'|'challenge', level, color, reduced, howto (default true: show the
      How to play card before a level's first run), won(level) → true if cleared (marks the level pills), onEvent(name),
      onWin(info), onLoss(info)}. Returns {destroy, reset, state(), dispatch(action), setMode(m, l), reveal(), note(text), playDemo(kind)}. */
  NX.playSim = (host, id, opts = {}) => {
    addCss();
    const def = SIMS[id];
    if (!def) { host.innerHTML = `<p class="empty">Simulation “${esc(id)}” is not loaded.</p>`; return null; }
    const E = def.engine, V = def.view, HT = def.howto || {};
    const levels = E.levels || [];
    let mode = opts.mode === 'challenge' && levels.length ? 'challenge' : 'sandbox';
    let level = Math.max(0, Math.min(levels.length - 1, opts.level || 0));
    let state = null, ui = {}, timer = null, ended = null, runEvents = new Set(), tel = [], note = '', howOpen = false, folded = false, whole = false, fitK = 1, lastW = 0, goalOpen = false;
    const reduced = opts.reduced ?? (typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches);
    host.innerHTML = `<div class="nxs" style="--dc:${esc(opts.color || '#5a7ec8')}">
      <div class="nxs-top"><div class="nxs-goal"></div><div class="nxs-bar" role="group" aria-label="Mode and level"></div></div>
      <section class="nxs-howto" hidden aria-label="How to play"></section>
      <div class="nxs-stage"><svg xmlns="http://www.w3.org/2000/svg" role="group" aria-label="${esc(def.title || id)}"></svg></div>
      <div class="nxs-sheet"><div class="nxs-strip"><div class="nxs-stamp" role="status" hidden></div><p class="nxs-note" hidden></p><button type="button" class="nxs-g1" data-host="goal" aria-expanded="false"></button><div class="nxs-guide"></div><p class="nxs-say" aria-live="polite"></p></div>
        <div class="nxs-acts" role="group" aria-label="Simulation controls"></div><div class="nxs-ctl"></div></div>
      <div class="nxs-low"><div class="nxs-stats"></div><p class="nxs-tel" aria-label="Telemetry"></p></div></div>`;
    const root = host.firstElementChild, $ = (s) => root.querySelector(s);
    const svg = $('svg'), stage = $('.nxs-stage'), sheet = $('.nxs-sheet'), ctl = $('.nxs-ctl'), how = $('.nxs-howto');
    const compact = () => (typeof innerWidth === 'number' ? innerWidth : 1200) < 900;
    const key = () => `${id}|${mode}|${mode === 'challenge' ? level : '-'}`;
    const fresh = () => { state = E.create({ mode, level, seed: (opts.seed ?? 7) + level }); ui = {}; ended = null; runEvents = new Set(); tel = []; note = ''; stop(); $('.nxs-stamp').hidden = true; howOpen = opts.howto !== false && !seen.get(key()); whole = false; };
    const emit = (names, action) => {
      (names || []).forEach((n) => { runEvents.add(n); tel.unshift(n); try { opts.onEvent && opts.onEvent(n, action); } catch (e) { /* host hook */ } });
      tel = tel.slice(0, 4);
    };
    const check = () => {
      if (ended) return;
      const st = E.status(state) || { phase: 'playing' };
      if (st.phase === 'won' || st.phase === 'lost') {
        ended = st; stop();
        const s = $('.nxs-stamp'); s.hidden = false; $('.nxs-strip').scrollTop = 0; s.className = 'nxs-stamp ' + (st.phase === 'won' ? 'win' : 'loss');
        s.textContent = st.phase === 'won' ? (mode === 'challenge' ? 'Level cleared' : 'Solved') + (st.score != null ? ` · ${st.score}` : '') : 'Try again: ' + (st.reason || 'that broke it');
        const info = { id, mode, level, score: st.score, reason: st.reason, events: [...runEvents] };
        try { (st.phase === 'won' ? opts.onWin : opts.onLoss) && (st.phase === 'won' ? opts.onWin : opts.onLoss)(info); } catch (e) { /* host hook */ }
        // the verdict lives in the action sheet; make sure it is on screen
        requestAnimationFrame(() => { const r = s.getBoundingClientRect(), c = chrome(); if (r.height && (r.top < c.top || r.bottom > innerHeight - c.bot)) s.scrollIntoView({ block: 'nearest', behavior: 'auto' }); });
      }
    };
    const closeHow = () => { if (howOpen) { howOpen = false; seen.set(key()); how.hidden = true; } };
    const dispatch = (action) => {
      if (!action || !action.type) return;
      if (ended && action.type !== 'reset') return;
      if (action.type === 'reset') { fresh(); render(); return; }
      closeHow();
      const prev = state;
      let next;
      try { next = E.apply(prev, action); } catch (e) { console.error(`NX sim ${id}: apply(${action.type}) threw`, e); return; }
      if (!next || next === prev && action.type !== 'tick') { render(); return; }
      state = next;
      try { emit(E.telemetry ? E.telemetry(prev, next, action) : [], action); } catch (e) { console.error(`NX sim ${id}: telemetry threw`, e); }
      check(); render();
    };
    function stop() { if (timer) { clearInterval(timer); timer = null; } }
    const run = () => { if (timer || ended) return; closeHow(); timer = setInterval(() => dispatch({ type: 'tick' }), reduced ? 700 : (V.tickMs || 420)); renderBar(); };
    const renderBar = () => {
      const won = (i) => { try { return !!(opts.won && opts.won(i)); } catch (e) { return false; } };
      const lv = mode === 'challenge' ? levels.map((L, i) => `<button type="button" data-host="level" data-v="${i}" aria-pressed="${i === level}" class="${won(i) ? 'won' : ''}" title="${esc(L.title)}" aria-label="Level ${i + 1}: ${esc(L.title)}${won(i) ? ', cleared' : ''}">${i + 1}${won(i) ? '✓' : ''}</button>`).join('') : '';
      $('.nxs-bar').innerHTML = (levels.length ? `<button type="button" data-host="mode" data-v="sandbox" aria-pressed="${mode === 'sandbox'}">Sandbox</button><button type="button" data-host="mode" data-v="challenge" aria-pressed="${mode === 'challenge'}">Challenge</button>${lv ? '<span class="sep"></span>' + lv : ''}` : '')
        + `<button type="button" data-host="howto" aria-pressed="${howOpen}" aria-label="How to play">?</button>`;
      const cp = compact(), tall = cp && lastH * fitK > band() + 4;
      $('.nxs-acts').innerHTML = (E.realtime ? `<button type="button" data-host="run" aria-pressed="${!!timer}" ${ended ? 'disabled' : ''}>${timer ? 'Pause' : 'Run'}</button><button type="button" data-host="step" ${timer || ended ? 'disabled' : ''}>Step</button>` : '')
        + `<button type="button" data-host="reset">${ended ? 'Try again' : 'Reset'}</button><span class="nxs-gap"></span>`
        + (cp && (tall || whole) ? `<button type="button" class="nxs-lite" data-host="whole" aria-pressed="${whole}" aria-label="${whole ? 'Show the scene at actual size' : 'Fit the whole scene on screen'}">${whole ? '1:1' : 'Fit'}</button>` : '')
        + (cp && ctl.innerHTML.trim() ? `<button type="button" class="nxs-lite nxs-fold" data-host="fold" aria-expanded="${!folded}" aria-label="${folded ? 'Show the controls' : 'Hide the controls'}">${folded ? '▴' : '▾'}</button>` : '');
    };
    let lastH = 0;
    /* the height the scene may use on a phone: the screen between the top bar and the action sheet */
    const band = () => { const c = chrome(); return Math.max(220, innerHeight - c.top - c.bot - (sheet.offsetHeight || 0) - 10); };
    const fit = () => {
      const cp = compact();
      if (!cp || !lastH) fitK = 1; else if (whole) fitK = Math.min(1, band() / lastH); else fitK = lastH > band() ? Math.max(0.85, band() / lastH) : 1;
      svg.style.width = fitK < 0.999 ? Math.round(lastW * fitK) + 'px' : '';
    };
    const layout = () => {
      const cp = compact(), c = chrome();
      root.classList.toggle('compact', cp); root.classList.toggle('folded', cp && folded);
      /* sticky bottom counts from the scroller's padding edge, which may already sit above the dock (a transparent
         border, a padding): land the sheet just above the dock whatever the shell does; the offset may be negative */
      let sc = root.parentElement; while (sc && !/auto|scroll/.test(getComputedStyle(sc).overflowY)) sc = sc.parentElement;
      let off = 0;
      if (sc) { const cs = getComputedStyle(sc), box = cs.position === 'fixed' ? sc.offsetTop + sc.offsetHeight : sc.getBoundingClientRect().bottom, edge = box - (parseFloat(cs.borderBottomWidth) || 0) - (parseFloat(cs.paddingBottom) || 0); off = Math.round(edge - (innerHeight - c.bot)); }
      root.style.setProperty('--nxs-top', c.top + 'px'); root.style.setProperty('--nxs-bot', off + 'px');
      root.style.setProperty('--nxs-stripmax', Math.max(120, Math.round((innerHeight - c.top - c.bot) * 0.34)) + 'px');
      root.style.setProperty('--nxs-ctlmax', Math.max(120, Math.round((innerHeight - c.top - c.bot) * 0.26)) + 'px');
      fit(); renderBar(); moreCue();
    };
    /* on a phone the action sheet takes at most about half the screen between the bars; the controls scroll inside it */
    const sizeSheet = () => {
      const c = chrome(), usable = innerHeight - c.top - c.bot;
      if (!compact() || folded) { ctl.style.maxHeight = ''; return; }
      const rest = sheet.offsetHeight - ctl.offsetHeight;
      ctl.style.maxHeight = Math.max(88, Math.round(usable * 0.5 - rest)) + 'px';
    };
    const moreCue = () => { ctl.classList.toggle('more', compact() && ctl.scrollHeight - ctl.scrollTop - ctl.clientHeight > 6); };
    const howHtml = () => {
      const L = levels[level], LH = (mode === 'challenge' && HT.levels && HT.levels[level]) || (mode === 'sandbox' && HT.sandbox) || {};
      const goal = mode === 'challenge' && L ? L.goal : def.sandbox || def.intro || '';
      const tap = LH.tap || HT.tap || 'Tap the buttons in the panel under the scene. Parts of the scene that can be tapped show a hand pointer and a focus ring.';
      const win = LH.win || (mode === 'sandbox' ? HT.sandboxWin || 'There is no score in the sandbox: break things on purpose and read why. Switch to Challenge when you want a goal.' : HT.win || 'Meet the goal above. The verdict appears above the controls.');
      const terms = (HT.terms || []).concat(LH.terms || []);
      return `<h4>How to play${mode === 'challenge' && L ? `: level ${level + 1}, ${esc(L.title)}` : ': sandbox'}</h4><ol><li><span><b>Goal</b>${esc(goal)}</span></li><li><span><b>What to tap</b>${esc(tap)}</span></li><li><span><b>How you win</b>${esc(win)}</span></li></ol>`
        + (terms.length ? `<p class="nxs-gloss"><b>Words:</b> ${terms.map(([t, d]) => `<span><dfn>${esc(t)}</dfn>: ${esc(d)}</span>`).join(' · ')}</p>` : '')
        + `<button type="button" class="nxs-go" data-host="howto-ok">${mode === 'challenge' ? 'Start the level' : 'Start playing'}</button>`;
    };
    const ring = (sel) => {
      root.querySelectorAll('.nxs-next').forEach((e) => e.classList.remove('nxs-next'));
      const old = svg.querySelector('.nxs-ring'); if (old) old.remove();
      if (!sel || ended) return;
      let els = []; try { els = [...root.querySelectorAll(sel)]; } catch (e) { return; }
      let rings = '';
      els.slice(0, 3).forEach((el) => {
        if (svg.contains(el) && el.getBBox) {
          try {
            const b = el.getBBox(), m = svg.getScreenCTM().inverse().multiply(el.getScreenCTM()), pt = (x, y) => [m.a * x + m.c * y + m.e, m.b * x + m.d * y + m.f];
            const ps = [pt(b.x, b.y), pt(b.x + b.width, b.y), pt(b.x, b.y + b.height), pt(b.x + b.width, b.y + b.height)];
            const x0 = Math.min(...ps.map((p) => p[0])) - 5, y0 = Math.min(...ps.map((p) => p[1])) - 5, x1 = Math.max(...ps.map((p) => p[0])) + 5, y1 = Math.max(...ps.map((p) => p[1])) + 5;
            rings += `<rect x="${f1(x0)}" y="${f1(y0)}" width="${f1(x1 - x0)}" height="${f1(y1 - y0)}" rx="8"/>`;
          } catch (e) { /* not laid out */ }
        } else el.classList.add('nxs-next');
      });
      if (rings) svg.insertAdjacentHTML('beforeend', `<g class="nxs-ring" aria-hidden="true" data-noaudit="1">${rings}</g>`);
      const first = els.find((e) => ctl.contains(e));
      if (first && compact()) { const r = first.getBoundingClientRect(), cr = ctl.getBoundingClientRect(); if (r.top < cr.top || r.bottom > cr.bottom) ctl.scrollTop += r.top - cr.top - 8; }
    };
    function render() {
      const w = Math.max(300, Math.round(stage.clientWidth || host.clientWidth || 800));
      lastW = w;
      const ctx = { w, narrow: w < 600, ui, mode, level, levelDef: levels[level] || null, color: opts.color || '#5a7ec8', reduced, setUI: (p) => { ui = { ...ui, ...p }; render(); }, ended };
      let out;
      try { out = V.render(ctx, state) || {}; } catch (e) { console.error(`NX sim ${id}: render threw`, e); out = { svg: '', h: 120 }; }
      const h = Math.max(120, Math.round(out.h || 360));
      lastH = h;
      svg.setAttribute('viewBox', `0 0 ${w} ${h}`); svg.setAttribute('width', w); svg.setAttribute('height', h);
      svg.innerHTML = out.svg || '';
      svg.querySelectorAll('[data-a],[data-ui]').forEach((el) => { if (!el.hasAttribute('tabindex')) el.setAttribute('tabindex', '0'); if (!el.hasAttribute('role')) el.setAttribute('role', 'button'); });
      const st0 = ctl.scrollTop, op = {}; ctl.querySelectorAll('details[data-k]').forEach((d) => { op[d.dataset.k] = d.open; });
      ctl.innerHTML = out.controls || '';
      ctl.querySelectorAll('details[data-k]').forEach((d) => { if (op[d.dataset.k] != null) d.open = op[d.dataset.k]; });
      ctl.scrollTop = st0;
      $('.nxs-say').textContent = out.say || '';
      $('.nxs-stats').innerHTML = (out.stats || []).map((s) => `<div><b>${esc(s.value)}</b><span>${esc(s.label)}</span></div>`).join('');
      $('.nxs-tel').textContent = tel.length ? 'events: ' + tel.join(' · ') : '';
      root.classList.toggle('howing', howOpen && compact());
      const nt = $('.nxs-note'); nt.hidden = !note; nt.textContent = note;
      const L = levels[level], goal = mode === 'challenge' && L ? L.goal : def.sandbox || def.intro || '';
      $('.nxs-goal').innerHTML = `<h3>${esc(def.title || id)}${mode === 'challenge' && L ? `: ${esc(L.title)}` : ''}</h3><p>${esc(goal)}</p>`;
      const g1 = $('.nxs-g1'); g1.innerHTML = `<b>${mode === 'challenge' && L ? `Goal, level ${level + 1}:` : 'Sandbox:'}</b> ${esc(goal)}`; g1.setAttribute('aria-expanded', String(goalOpen));
      how.hidden = !howOpen; if (howOpen) how.innerHTML = howHtml();
      let G = null;
      if (V.guide && !ended) { try { G = V.guide(state, ctx); } catch (e) { console.error(`NX sim ${id}: guide threw`, e); } }
      const gd = $('.nxs-guide'), steps = G && G.steps && G.steps.length ? G.steps : null;
      if (steps) {
        const k = steps.findIndex((s) => !s.done), n = steps.length;
        gd.innerHTML = `<p class="nxs-steps"><span class="dots" aria-hidden="true">${steps.map((s) => `<i class="${s.done ? 'ok' : ''}"></i>`).join('')}</span><span>${k < 0 ? 'All steps done.' : `Step ${k + 1} of ${n}: ${esc(steps[k].t)}`}</span></p>`;
      } else gd.innerHTML = '';
      $('.nxs-strip').classList.toggle('steps', !!steps);
      sizeSheet(); fit(); renderBar(); moreCue();
      ring(G && G.next);
      if (NX.debug) audit(w, h);
    }
    function audit(w, h) {
      requestAnimationFrame(() => {
        const sr = svg.getBoundingClientRect(), k = sr.width / w || 1;
        const boxes = [...svg.querySelectorAll('text')].filter((t) => !t.closest('[data-noaudit]') && t.textContent.trim()).map((t) => { const r = t.getBoundingClientRect(); return { t, x: (r.left - sr.left) / k, y: (r.top - sr.top) / k, w: r.width / k, h: r.height / k }; }).filter((b) => b.w > 0);
        boxes.forEach((b) => { if (b.x < -1 || b.y < -1 || b.x + b.w > w + 1 || b.y + b.h > h + 1) console.warn(`NX simaudit ${id} ${mode}${mode === 'challenge' ? ' L' + (level + 1) : ''} w=${w}: text outside stage: "${b.t.textContent.slice(0, 40)}"`); });
        for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) { const a = boxes[i], b = boxes[j]; const ox = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x), oy = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y); if (ox > 2 && oy > 2 && ox * oy > 0.2 * Math.min(a.w * a.h, b.w * b.h)) console.warn(`NX simaudit ${id} ${mode}${mode === 'challenge' ? ' L' + (level + 1) : ''} w=${w}: text overlaps: "${a.t.textContent.slice(0, 30)}" / "${b.t.textContent.slice(0, 30)}"`); }
        svg.querySelectorAll('text').forEach((t) => { const fs = parseFloat(t.getAttribute('font-size') || '16'); if (fs < 13) console.warn(`NX simaudit ${id} w=${w}: text under 13px: "${t.textContent.slice(0, 30)}"`); });
      });
    }
    const act = (el, ev) => {
      if (el.dataset.ui != null) { try { ui = { ...ui, ...JSON.parse(el.dataset.ui) }; } catch (e) { /* bad ui patch */ } closeHow(); render(); return; }
      let p = {}; try { p = el.dataset.p ? JSON.parse(el.dataset.p) : {}; } catch (e) { /* bad payload */ }
      const action = { type: el.dataset.a, ...p };
      if (ev && (el.tagName === 'INPUT' || el.tagName === 'SELECT')) { const v = el.type === 'checkbox' ? el.checked : el.value; action.value = el.type === 'range' || el.type === 'number' ? +v : v; }
      dispatch(action);
    };
    /** Bring the scene to the top of the screen (under the app's top bar); with the How to play card open, the card. */
    const reveal = (smooth) => requestAnimationFrame(() => (layout(), revealTop(howOpen ? how : compact() ? stage : root, smooth && !reduced)));
    const onClick = (e) => {
      const hb = e.target.closest('[data-host]');
      if (hb && root.contains(hb)) {
        const k = hb.dataset.host;
        if (k === 'mode') { mode = hb.dataset.v; fresh(); render(); }
        else if (k === 'level') { level = +hb.dataset.v; fresh(); render(); }
        else if (k === 'reset') { fresh(); render(); }
        else if (k === 'run') { timer ? (stop(), renderBar()) : run(); }
        else if (k === 'step') dispatch({ type: 'tick' });
        else if (k === 'howto') { howOpen ? closeHow() : (howOpen = true); render(); if (howOpen) reveal(true); }
        else if (k === 'howto-ok') { closeHow(); render(); reveal(true); }
        else if (k === 'fold') { folded = !folded; layout(); sizeSheet(); }
        else if (k === 'whole') { whole = !whole; fit(); renderBar(); if (whole) reveal(true); }
        else if (k === 'goal') { goalOpen = !goalOpen; hb.setAttribute('aria-expanded', String(goalOpen)); }
        return;
      }
      const el = e.target.closest('[data-a],[data-ui]');
      if (el && root.contains(el) && !(el.tagName === 'INPUT' || el.tagName === 'SELECT')) act(el, null);
    };
    const onChange = (e) => { const el = e.target.closest('[data-a]'); if (el && root.contains(el) && (el.tagName === 'INPUT' || el.tagName === 'SELECT')) act(el, e); };
    const onKey = (e) => { if ((e.key === 'Enter' || e.key === ' ') && e.target.closest && e.target.closest('svg [data-a], svg [data-ui]')) { e.preventDefault(); act(e.target.closest('[data-a],[data-ui]'), null); } };
    root.addEventListener('click', onClick); root.addEventListener('change', onChange); root.addEventListener('keydown', onKey);
    ctl.addEventListener('scroll', moreCue, { passive: true });
    const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(() => { const w = Math.round(stage.clientWidth); if (w && w !== lastW) render(); }) : null;
    ro && ro.observe(stage);
    const onResize = () => layout();
    addEventListener('resize', onResize);
    const io = typeof IntersectionObserver === 'function' ? new IntersectionObserver((es) => es.forEach((x) => root.classList.toggle('topin', x.isIntersecting)), { threshold: 0.5, rootMargin: '-70px 0px 0px 0px' }) : null;
    io && io.observe($('.nxs-goal'));
    fresh(); layout(); render();
    const late = setTimeout(() => { if (root.isConnected) layout(); }, 600); // the app's view may still be sliding in
    const inst = {
      id, destroy() { stop(); clearTimeout(late); ro && ro.disconnect(); io && io.disconnect(); removeEventListener('resize', onResize); host.innerHTML = ''; },
      reset() { fresh(); render(); }, state: () => state, status: () => E.status(state), dispatch,
      setMode(m, l = 0) { mode = m; level = l; fresh(); render(); },
      reveal, note(t) { note = t || ''; render(); }, refresh() { renderBar(); },
      /** Replays the engine's demo script through the same dispatch the UI uses (tests and the "show me" button). */
      playDemo(kind = 'win') { const d = E.demo && E.demo[kind]; if (!d) return false; mode = d.opts?.mode || 'challenge'; level = d.opts?.level || 0; fresh(); render(); d.actions.forEach((a) => dispatch(a)); return E.status(state); },
    };
    host.__nxsim = inst; window.__nxsim = inst;
    return inst;
  };
})();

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
  const css = `
.nxs{--dc:#5a7ec8;background:var(--sheet);border-radius:10px;box-shadow:0 1px 0 var(--line),4px 5px 0 var(--shade);border-top:7px solid var(--dc);overflow:hidden}
.nxs-top{display:flex;flex-wrap:wrap;gap:10px 18px;justify-content:space-between;align-items:flex-start;padding:16px 18px 10px}
.nxs-goal{max-width:62ch}.nxs-goal h3{font:600 21px/1.15 var(--fd);margin:0 0 4px}.nxs-goal p{margin:0;color:var(--mute);font-size:15px}
.nxs-bar{display:flex;flex-wrap:wrap;gap:6px;align-items:center}
.nxs-bar button,.nxs-ctl button,.nxs-ctl select{min-height:40px;padding:0 12px;border-radius:999px;border:2px solid var(--ink);background:var(--sheet);color:var(--ink);font:800 14px var(--ft);cursor:pointer}
.nxs-bar button[aria-pressed=true],.nxs-ctl button[aria-pressed=true]{background:var(--ink);color:var(--sheet)}
.nxs-bar button:disabled,.nxs-ctl button:disabled{opacity:.45;cursor:not-allowed}
.nxs-bar .sep{width:1px;height:28px;background:var(--line);margin:0 4px}
.nxs-stage{position:relative;background:color-mix(in srgb,var(--dc) 8%,var(--tint));border-block:1.5px dashed var(--line)}
.nxs-stage svg{display:block;width:100%;height:auto;touch-action:manipulation;user-select:none;-webkit-user-select:none}
.nxs-stage [data-a]{cursor:pointer}.nxs-stage [data-a]:focus-visible{outline:3px solid var(--dc);outline-offset:2px}
.nxs-stamp{position:absolute;top:12px;right:12px;padding:8px 14px;border-radius:8px;font:800 15px var(--ft);transform:rotate(-3deg);box-shadow:3px 4px 0 var(--shade)}
.nxs-stamp.win{background:var(--good);color:#fff}.nxs-stamp.loss{background:var(--red);color:#fff}
.nxs-low{display:grid;grid-template-columns:minmax(0,1.4fr) minmax(0,1fr);gap:14px 20px;padding:14px 18px 18px}
@media(max-width:700px){.nxs-low{grid-template-columns:minmax(0,1fr)}}
.nxs-ctl{display:flex;flex-wrap:wrap;gap:8px;align-items:center}.nxs-ctl h4{width:100%;margin:6px 0 0;font:800 13px var(--ft);color:var(--mute)}
.nxs-ctl input[type=range]{accent-color:var(--dc);min-width:140px}
.nxs-say{margin:0;font-size:15px;min-height:1.5em}
.nxs-stats{display:grid;grid-template-columns:repeat(auto-fill,minmax(110px,1fr));gap:8px;align-content:start}
.nxs-stats div{background:var(--tint);border-radius:8px;padding:8px 10px}.nxs-stats b{display:block;font:600 22px/1 var(--fd)}.nxs-stats span{font-size:13px;color:var(--mute)}
.nxs-tel{font:12.5px var(--fm);color:var(--mute);margin:8px 0 0;white-space:pre-wrap}`;
  const addCss = () => { if (document.getElementById('nxs-css')) return; const st = document.createElement('style'); st.id = 'nxs-css'; st.textContent = css; document.head.appendChild(st); };

  /** Play a registered sim in host. opts: {mode:'sandbox'|'challenge', level, color, reduced, onEvent(name), onWin(info), onLoss(info)}.
      Returns {destroy, reset, state(), dispatch(action), playDemo(kind)}. */
  NX.playSim = (host, id, opts = {}) => {
    addCss();
    const def = SIMS[id];
    if (!def) { host.innerHTML = `<p class="empty">Simulation “${esc(id)}” is not loaded.</p>`; return null; }
    const E = def.engine, V = def.view;
    const levels = E.levels || [];
    let mode = opts.mode === 'challenge' && levels.length ? 'challenge' : 'sandbox';
    let level = Math.max(0, Math.min(levels.length - 1, opts.level || 0));
    let state = null, ui = {}, timer = null, ended = null, runEvents = new Set(), tel = [];
    const reduced = opts.reduced ?? (typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches);
    host.innerHTML = `<div class="nxs" style="--dc:${esc(opts.color || '#5a7ec8')}">
      <div class="nxs-top"><div class="nxs-goal"></div><div class="nxs-bar" role="group" aria-label="Simulation controls"></div></div>
      <div class="nxs-stage"><svg xmlns="http://www.w3.org/2000/svg" role="group" aria-label="${esc(def.title || id)}"></svg><div class="nxs-stamp" hidden></div></div>
      <div class="nxs-low"><div><div class="nxs-ctl"></div><p class="nxs-say" aria-live="polite"></p><p class="nxs-tel" aria-label="Telemetry"></p></div><div class="nxs-stats"></div></div></div>`;
    const root = host.firstElementChild, $ = (s) => root.querySelector(s);
    const svg = $('svg'), stage = $('.nxs-stage');
    const fresh = () => { state = E.create({ mode, level, seed: (opts.seed ?? 7) + level }); ui = {}; ended = null; runEvents = new Set(); tel = []; stop(); $('.nxs-stamp').hidden = true; };
    const emit = (names, action) => {
      (names || []).forEach((n) => { runEvents.add(n); tel.unshift(n); try { opts.onEvent && opts.onEvent(n, action); } catch (e) { /* host hook */ } });
      tel = tel.slice(0, 4);
    };
    const check = () => {
      if (ended) return;
      const st = E.status(state) || { phase: 'playing' };
      if (st.phase === 'won' || st.phase === 'lost') {
        ended = st; stop();
        const s = $('.nxs-stamp'); s.hidden = false; s.className = 'nxs-stamp ' + (st.phase === 'won' ? 'win' : 'loss');
        s.textContent = st.phase === 'won' ? (mode === 'challenge' ? 'Level cleared' : 'Solved') + (st.score != null ? ` · ${st.score}` : '') : 'Try again: ' + (st.reason || 'that broke it');
        const info = { id, mode, level, score: st.score, reason: st.reason, events: [...runEvents] };
        try { (st.phase === 'won' ? opts.onWin : opts.onLoss) && (st.phase === 'won' ? opts.onWin : opts.onLoss)(info); } catch (e) { /* host hook */ }
      }
    };
    const dispatch = (action) => {
      if (!action || !action.type) return;
      if (ended && action.type !== 'reset') return;
      if (action.type === 'reset') { fresh(); render(); return; }
      const prev = state;
      let next;
      try { next = E.apply(prev, action); } catch (e) { console.error(`NX sim ${id}: apply(${action.type}) threw`, e); return; }
      if (!next || next === prev && action.type !== 'tick') { render(); return; }
      state = next;
      try { emit(E.telemetry ? E.telemetry(prev, next, action) : [], action); } catch (e) { console.error(`NX sim ${id}: telemetry threw`, e); }
      check(); render();
    };
    function stop() { if (timer) { clearInterval(timer); timer = null; } }
    const run = () => { if (timer || ended) return; timer = setInterval(() => dispatch({ type: 'tick' }), reduced ? 700 : (V.tickMs || 420)); renderBar(); };
    const renderBar = () => {
      const lv = mode === 'challenge' ? levels.map((L, i) => `<button type="button" data-host="level" data-v="${i}" aria-pressed="${i === level}" title="${esc(L.title)}">${i + 1}</button>`).join('') : '';
      $('.nxs-bar').innerHTML = (levels.length ? `<button type="button" data-host="mode" data-v="sandbox" aria-pressed="${mode === 'sandbox'}">Sandbox</button><button type="button" data-host="mode" data-v="challenge" aria-pressed="${mode === 'challenge'}">Challenge</button>${lv ? '<span class="sep"></span>' + lv : ''}<span class="sep"></span>` : '')
        + (E.realtime ? `<button type="button" data-host="run" aria-pressed="${!!timer}" ${ended ? 'disabled' : ''}>${timer ? 'Pause' : 'Run'}</button><button type="button" data-host="step" ${timer || ended ? 'disabled' : ''}>Step</button>` : '')
        + `<button type="button" data-host="reset">Reset</button>`;
    };
    function render() {
      const w = Math.max(300, Math.round(stage.clientWidth || host.clientWidth || 800));
      const ctx = { w, narrow: w < 600, ui, mode, level, levelDef: levels[level] || null, color: opts.color || '#5a7ec8', reduced, setUI: (p) => { ui = { ...ui, ...p }; render(); }, ended };
      let out;
      try { out = V.render(ctx, state) || {}; } catch (e) { console.error(`NX sim ${id}: render threw`, e); out = { svg: '', h: 120 }; }
      const h = Math.max(120, Math.round(out.h || 360));
      svg.setAttribute('viewBox', `0 0 ${w} ${h}`); svg.setAttribute('width', w); svg.setAttribute('height', h);
      svg.innerHTML = out.svg || '';
      svg.querySelectorAll('[data-a],[data-ui]').forEach((el) => { if (!el.hasAttribute('tabindex')) el.setAttribute('tabindex', '0'); if (!el.hasAttribute('role')) el.setAttribute('role', 'button'); });
      $('.nxs-ctl').innerHTML = out.controls || '';
      $('.nxs-say').textContent = out.say || '';
      $('.nxs-stats').innerHTML = (out.stats || []).map((s) => `<div><b>${esc(s.value)}</b><span>${esc(s.label)}</span></div>`).join('');
      $('.nxs-tel').textContent = tel.length ? 'events: ' + tel.join(' · ') : '';
      const L = levels[level];
      $('.nxs-goal').innerHTML = `<h3>${esc(def.title || id)}${mode === 'challenge' && L ? `: ${esc(L.title)}` : ''}</h3><p>${esc(mode === 'challenge' && L ? L.goal : def.sandbox || def.intro || '')}</p>`;
      renderBar();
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
      if (el.dataset.ui != null) { try { ui = { ...ui, ...JSON.parse(el.dataset.ui) }; } catch (e) { /* bad ui patch */ } render(); return; }
      let p = {}; try { p = el.dataset.p ? JSON.parse(el.dataset.p) : {}; } catch (e) { /* bad payload */ }
      const action = { type: el.dataset.a, ...p };
      if (ev && (el.tagName === 'INPUT' || el.tagName === 'SELECT')) { const v = el.type === 'checkbox' ? el.checked : el.value; action.value = el.type === 'range' || el.type === 'number' ? +v : v; }
      dispatch(action);
    };
    const onClick = (e) => {
      const hb = e.target.closest('[data-host]');
      if (hb && root.contains(hb)) {
        const k = hb.dataset.host;
        if (k === 'mode') { mode = hb.dataset.v; fresh(); render(); }
        else if (k === 'level') { level = +hb.dataset.v; fresh(); render(); }
        else if (k === 'reset') { fresh(); render(); }
        else if (k === 'run') { timer ? (stop(), renderBar()) : run(); }
        else if (k === 'step') dispatch({ type: 'tick' });
        return;
      }
      const el = e.target.closest('[data-a],[data-ui]');
      if (el && root.contains(el) && !(el.tagName === 'INPUT' || el.tagName === 'SELECT')) act(el, null);
    };
    const onChange = (e) => { const el = e.target.closest('[data-a]'); if (el && root.contains(el) && (el.tagName === 'INPUT' || el.tagName === 'SELECT')) act(el, e); };
    const onKey = (e) => { if ((e.key === 'Enter' || e.key === ' ') && e.target.closest && e.target.closest('svg [data-a], svg [data-ui]')) { e.preventDefault(); act(e.target.closest('[data-a],[data-ui]'), null); } };
    root.addEventListener('click', onClick); root.addEventListener('change', onChange); root.addEventListener('keydown', onKey);
    const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(() => render()) : null;
    ro && ro.observe(stage);
    fresh(); render();
    const inst = {
      id, destroy() { stop(); ro && ro.disconnect(); host.innerHTML = ''; },
      reset() { fresh(); render(); }, state: () => state, status: () => E.status(state), dispatch,
      setMode(m, l = 0) { mode = m; level = l; fresh(); render(); },
      /** Replays the engine's demo script through the same dispatch the UI uses (tests and the "show me" button). */
      playDemo(kind = 'win') { const d = E.demo && E.demo[kind]; if (!d) return false; mode = d.opts?.mode || 'challenge'; level = d.opts?.level || 0; fresh(); render(); d.actions.forEach((a) => dispatch(a)); return E.status(state); },
    };
    host.__nxsim = inst; window.__nxsim = inst;
    return inst;
  };
})();

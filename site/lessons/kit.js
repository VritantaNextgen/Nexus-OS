/* NEXUS-CS lesson kit: paper drawing helpers + the "How it works" lesson player.
   Lessons call NX.register({...}); pages call NX.play(host, id, opts). See lessons/README.md. */
(function () {
  'use strict';
  const NX = (window.NX = window.NX || {});
  /* Lessons switch to their side-by-side layout at this stage width. Below it they stack, which reads
     better in the skill room beside its side panel on a laptop. Checked by tools/check_lessons.py. */
  NX.WIDE = 980;
  const LESSONS = (NX.LESSONS = NX.LESSONS || {});
  NX.register = (L) => {
    if (!L || !L.id) { console.error('NX: lesson without id'); return; }
    LESSONS[L.id] = L;
  };

  /* ---------- small utilities ---------- */
  NX.esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const hx = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  NX.mix = (a, b, t) => { const x = hx(a), y = hx(b); return '#' + x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, '0')).join(''); };
  NX.lum = (h) => { const c = hx(h).map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
  NX.onCol = (h) => (NX.lum(h) > 0.22 ? '#2b2420' : '#ffffff');
  NX.rng = (seed) => { let s = seed % 2147483647 || 1; return () => (s = (s * 16807) % 2147483647) / 2147483647; };
  NX.clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  NX.lerp = (a, b, t) => a + (b - a) * t;
  NX.ease = (t) => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2);
  /** Split text into lines of at most n characters (word boundaries). */
  NX.wrap = (text, n) => { const out = []; let line = ''; String(text).split(/\s+/).forEach((w) => { if ((line + ' ' + w).trim().length > n && line) { out.push(line); line = w; } else line = (line + ' ' + w).trim(); }); if (line) out.push(line); return out; };
  NX.PALETTE = ['#e07a5f', '#5a7ec8', '#f0b43c', '#3a9e98', '#c94b5f', '#8e6cc2', '#e88cb0', '#a8794c'];

  /* ---------- paper drawing (all return SVG markup strings) ---------- */
  const f1 = (v) => (Math.round(v * 10) / 10).toString();
  /** A paper sheet: hard offset shadow, flat fill, thin white cut edge. */
  NX.sheet = (x, y, w, h, o = {}) => {
    const r = o.r ?? 6, fill = o.fill || 'var(--sheet)', sh = o.shadow === false ? '' : `<rect x="${f1(x + 4)}" y="${f1(y + 5)}" width="${f1(w)}" height="${f1(h)}" rx="${r}" fill="var(--shade)"/>`;
    const st = o.stroke ? ` stroke="${o.stroke}" stroke-width="${o.sw || 2}"${o.dash ? ` stroke-dasharray="${o.dash}"` : ''}` : '';
    return `<g${o.cls ? ` class="${o.cls}"` : ''}${o.op != null ? ` opacity="${o.op}"` : ''}>${sh}<rect x="${f1(x)}" y="${f1(y)}" width="${f1(w)}" height="${f1(h)}" rx="${r}" fill="${fill}"${st}/><rect x="${f1(x + 1.5)}" y="${f1(y + 1.5)}" width="${f1(Math.max(0, w - 3))}" height="${f1(Math.max(0, h - 3))}" rx="${Math.max(0, r - 1)}" fill="none" stroke="#fff" stroke-opacity=".45" stroke-width="1.2"/></g>`;
  };
  /** Text with a halo so it stays legible over shapes. o.size (px, >=13), o.weight, o.anchor, o.fill, o.font ('d' display or 't' text), o.halo (colour or false). */
  NX.label = (x, y, text, o = {}) => {
    const size = Math.max(13, o.size || 15), font = o.font === 'd' ? 'var(--fd)' : o.font === 'm' ? 'var(--fm)' : 'var(--ft)';
    const halo = o.halo === false ? '' : ` paint-order="stroke" stroke="${o.halo || 'var(--sheet)'}" stroke-width="${o.hw || 4}" stroke-linejoin="round"`;
    return `<text x="${f1(x)}" y="${f1(y)}" text-anchor="${o.anchor || 'middle'}" font-family="${font}" font-size="${size}" font-weight="${o.weight || 700}" fill="${o.fill || 'var(--ink)'}"${halo}${o.cls ? ` class="${o.cls}"` : ''}>${NX.esc(text)}</text>`;
  };
  /** Several lines of text, wrapped at n characters, first baseline at y. */
  NX.para = (x, y, text, n, o = {}) => { const lh = o.lh || Math.round((o.size || 15) * 1.3); return NX.wrap(text, n).map((ln, i) => NX.label(x, y + i * lh, ln, o)).join(''); };
  /** Box = sheet + centred label (label wraps to two lines if long). */
  NX.box = (x, y, w, h, text, o = {}) => {
    const fill = o.fill || 'var(--sheet)', tf = o.textFill || (fill.startsWith('#') ? NX.onCol(fill) : 'var(--ink)');
    const lines = NX.wrap(text, o.chars || Math.max(4, Math.floor(w / ((o.size || 15) * 0.58))));
    const lh = (o.size || 15) * 1.2, y0 = y + h / 2 - ((lines.length - 1) * lh) / 2 + (o.size || 15) * 0.35;
    return NX.sheet(x, y, w, h, o) + lines.map((ln, i) => NX.label(x + w / 2, y0 + i * lh, ln, { size: o.size, weight: o.weight, fill: tf, halo: false, font: o.font })).join('');
  };
  /** Arrow from (x1,y1) to (x2,y2). o.curve bends it (px, + is left of travel). */
  NX.arrow = (x1, y1, x2, y2, o = {}) => {
    const c = o.color || 'var(--ink)', w = o.width || 2.5, bend = o.curve || 0;
    const mx = (x1 + x2) / 2, my = (y1 + y2) / 2, dx = x2 - x1, dy = y2 - y1, L = Math.hypot(dx, dy) || 1;
    const cx = mx - (dy / L) * bend, cy = my + (dx / L) * bend;
    const ang = Math.atan2(y2 - cy, x2 - cx), hl = o.head ?? 11;
    const hp = `${f1(x2)},${f1(y2)} ${f1(x2 - hl * Math.cos(ang - 0.42))},${f1(y2 - hl * Math.sin(ang - 0.42))} ${f1(x2 - hl * Math.cos(ang + 0.42))},${f1(y2 - hl * Math.sin(ang + 0.42))}`;
    const ex = x2 - (hl * 0.7) * Math.cos(ang), ey = y2 - (hl * 0.7) * Math.sin(ang);
    return `<g${o.op != null ? ` opacity="${o.op}"` : ''}><path d="M${f1(x1)},${f1(y1)} Q${f1(cx)},${f1(cy)} ${f1(ex)},${f1(ey)}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round"${o.dash ? ` stroke-dasharray="${o.dash}"` : ''}/>${o.head === 0 ? '' : `<polygon points="${hp}" fill="${c}"/>`}</g>`;
  };
  /** Round paper token with a label inside (e.g. a packet, a key, a process). */
  NX.token = (x, y, label, o = {}) => {
    const r = o.r || 18, fill = o.fill || NX.PALETTE[0];
    return `<g${o.op != null ? ` opacity="${o.op}"` : ''}><circle cx="${f1(x + 2.5)}" cy="${f1(y + 3)}" r="${r}" fill="var(--shade)"/><circle cx="${f1(x)}" cy="${f1(y)}" r="${r}" fill="${fill}" stroke="#fff" stroke-opacity=".55" stroke-width="1.4"/>${label !== '' && label != null ? NX.label(x, y + (o.size || 14) * 0.36, label, { size: o.size || 14, fill: NX.onCol(fill), halo: false }) : ''}</g>`;
  };
  /** Speech bubble pointing down-left at (px,py) from a bubble whose top-left is (x,y). */
  NX.bubble = (x, y, w, text, o = {}) => {
    const lines = NX.wrap(text, Math.max(8, Math.floor((w - 20) / 8.2))), lh = 19, h = lines.length * lh + 18;
    const px = o.px ?? x + 24, py = o.py ?? y + h + 16;
    return `<g>${NX.sheet(x, y, w, h, { fill: o.fill || 'var(--sheet)', stroke: o.stroke || 'var(--line)', r: 12 })}<path d="M${f1(x + 18)},${f1(y + h - 1)} L${f1(px)},${f1(py)} L${f1(x + 38)},${f1(y + h - 1)} Z" fill="${o.fill || 'var(--sheet)'}" stroke="${o.stroke || 'var(--line)'}" stroke-width="2"/><rect x="${f1(x + 19)}" y="${f1(y + h - 4)}" width="18" height="5" fill="${o.fill || 'var(--sheet)'}"/>${lines.map((ln, i) => NX.label(x + 12, y + 24 + i * lh, ln, { anchor: 'start', size: 15, weight: 700, halo: false })).join('')}</g>`;
  };
  /** The guide: a small origami crane, the platform's mascot. Faces right; flip with o.flip. */
  NX.crane = (x, y, o = {}) => {
    const k = o.scale || 1, s = o.flip ? -k : k;
    return `<g transform="translate(${f1(x)},${f1(y)}) scale(${s},${k})"><path d="M-22,6 L4,-2 L-4,10 Z" fill="#c8202f"/><path d="M-10,4 L2,-26 L6,2 Z" fill="#e0505c"/><path d="M2,-26 L6,2 L12,-3 Z" fill="#9e1824"/><path d="M6,0 L24,-12 L18,4 Z" fill="#c8202f"/><path d="M18,4 L24,-12 L27,-8 Z" fill="#9e1824"/></g>`;
  };
  /** A puffy paper cloud. */
  NX.cloud = (x, y, k = 1) => { const P = [[0, 0, 26], [24, -12, 30], [52, -2, 24], [30, 8, 24], [-20, 6, 18]]; const c = (cls) => P.map(([a, b, r]) => `<circle cx="${a}" cy="${b}" r="${r}"/>`).join(''); return `<g transform="translate(${f1(x)},${f1(y)}) scale(${k})"><g fill="var(--cloud-s,#b6d9e5)" transform="translate(6,7)">${c()}</g><g fill="var(--cloud,#fff)">${c()}</g></g>`; };
  /** Dashed group outline with a tab label, for zones (a layer, a machine, a process). */
  NX.zone = (x, y, w, h, label, o = {}) => `<g><rect x="${f1(x)}" y="${f1(y)}" width="${f1(w)}" height="${f1(h)}" rx="10" fill="${o.fill || 'none'}" stroke="${o.color || 'var(--line)'}" stroke-width="2" stroke-dasharray="7 6"/>${label ? NX.label(x + 12, y - 8, label, { anchor: 'start', size: o.size || 14, fill: o.textFill || 'var(--mute)' }) : ''}</g>`;
  /** A red "broken" mark (torn X) centred at x,y. */
  NX.crack = (x, y, s = 1) => `<g transform="translate(${f1(x)},${f1(y)}) scale(${s})"><path d="M-14,-14 L14,14 M14,-14 L-14,14" stroke="var(--red)" stroke-width="6" stroke-linecap="round"/></g>`;
  /** A green tick centred at x,y. */
  NX.tick = (x, y, s = 1) => `<g transform="translate(${f1(x)},${f1(y)}) scale(${s})"><path d="M-12,0 L-3,9 L13,-10" fill="none" stroke="var(--good)" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/></g>`;

  /* ---------- styles for the player ---------- */
  const CSS = `
.nx{--dc:#5a7ec8;background:var(--sheet);border-radius:8px;box-shadow:0 1px 0 var(--line),5px 6px 0 var(--shade);overflow:hidden;border-top:7px solid var(--dc);color:var(--ink);font:16px/1.55 var(--ft)}
.nx *{box-sizing:border-box;min-width:0}
.nx-head{display:flex;flex-wrap:wrap;gap:10px 20px;justify-content:space-between;align-items:flex-start;padding:18px 20px 12px}
.nx-head h3{margin:0;font:600 clamp(22px,2.6vw,30px)/1.1 var(--fd);letter-spacing:-.01em;text-wrap:balance}
.nx-hook{margin:8px 0 0;font:600 22px/1.2 var(--fh);color:var(--ink);max-width:60ch}
.nx-sw{display:inline-flex;align-items:center;gap:10px;min-height:44px;padding:6px 14px 6px 8px;border-radius:999px;border:2px solid var(--line);background:var(--sheet);cursor:pointer;font:800 14px var(--ft);color:var(--ink);user-select:none}
.nx-sw input{position:absolute;opacity:0;width:1px;height:1px}
.nx-sw i{position:relative;width:42px;height:24px;border-radius:12px;background:var(--line);transition:background .2s;flex:none}
.nx-sw i::after{content:"";position:absolute;top:3px;left:3px;width:18px;height:18px;border-radius:50%;background:var(--sheet);transition:transform .2s;box-shadow:0 1px 0 rgba(0,0,0,.2)}
.nx-sw input:checked+i{background:var(--red)}
.nx-sw input:checked+i::after{transform:translateX(18px)}
.nx-sw input:focus-visible+i{outline:3px solid var(--ink);outline-offset:2px}
.nx-sw.on{border-color:var(--red)}
.nx-stage{position:relative;background:color-mix(in srgb,var(--dc) 9%,var(--sheet));border-top:1.5px dashed var(--line);border-bottom:1.5px dashed var(--line)}
.nx-stage.broken{background:color-mix(in srgb,var(--red) 7%,var(--sheet))}
.nx-stage svg{display:block;width:100%}
.nx-cap{padding:9px 20px;min-height:42px;font:700 15px/1.4 var(--ft);background:var(--tint);border-bottom:1.5px dashed var(--line);overflow-wrap:anywhere}
.nx-cap:empty{display:none}
.nx-ctl{display:flex;flex-wrap:wrap;align-items:center;gap:8px 10px;padding:12px 20px 0}
.nx-ctl:empty{display:none}
.nx-ctl label{font:800 14px var(--ft);display:inline-flex;align-items:center;gap:8px}
.nx-ctl input[type=range]{width:min(220px,48vw);height:44px;accent-color:var(--dc)}
.nx-ctl input[type=text]{font:16px var(--ft);min-height:44px;padding:6px 10px;border-radius:10px;border:2px solid var(--line);background:var(--sheet);color:var(--ink);width:min(200px,50vw)}
.nx-btn{font:800 14px/1 var(--ft);min-height:44px;padding:0 16px;border-radius:10px;border:2px solid var(--ink);background:var(--sheet);color:var(--ink);cursor:pointer;box-shadow:0 3px 0 var(--shade);white-space:nowrap}
.nx-btn.pri{background:var(--ink);color:var(--sheet)}
.nx-btn:active{transform:translateY(2px);box-shadow:0 1px 0 var(--shade)}
.nx-btn:disabled{opacity:.4;cursor:not-allowed;transform:none}
.nx-btn[aria-pressed=true]{background:var(--dc);border-color:var(--dc);color:var(--sheet)}
.nx-nar{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:12px 20px;padding:14px 20px 18px;align-items:end}
.nx-dots{display:flex;flex-wrap:wrap;gap:6px;margin-bottom:10px}
.nx-dots button{min-width:44px;min-height:40px;border-radius:8px;border:2px solid var(--line);background:var(--sheet);color:var(--ink);font:800 14px var(--ft);cursor:pointer}
.nx-dots button[aria-current=step]{background:var(--dc);border-color:var(--dc);color:var(--sheet)}
.nx-dots button.seen{border-color:var(--dc)}
.nx-txt{margin:0;max-width:70ch}
.nx-txt b{display:block;font:600 20px/1.2 var(--fd);margin-bottom:4px}
.nx-bx{margin:10px 0 0;padding:10px 12px;border-left:4px solid var(--red);background:color-mix(in srgb,var(--red) 9%,var(--sheet));border-radius:0 6px 6px 0;max-width:70ch}
.nx-bx b{color:var(--red)}
.nx-nav{display:flex;gap:8px}
.nx-done{color:var(--good);font-weight:800}
.nx-miss{padding:28px 20px;color:var(--mute)}
@media(max-width:600px){.nx-nar{grid-template-columns:minmax(0,1fr)}.nx-head,.nx-nar,.nx-cap,.nx-ctl{padding-left:14px;padding-right:14px}}
@media(prefers-reduced-motion:reduce){.nx-sw i,.nx-sw i::after{transition:none}}`;
  function injectCSS() { if (document.getElementById('nx-css')) return; const s = document.createElement('style'); s.id = 'nx-css'; s.textContent = CSS; document.head.appendChild(s); }

  /* ---------- the player ---------- */
  /** Render lesson `id` into `host`. opts: {color, onStep(i,n), onDone(id), step, broken}. Returns {destroy()}. */
  NX.play = (host, id, opts = {}) => {
    injectCSS();
    const L = LESSONS[id];
    host.innerHTML = '';
    if (!L) { host.innerHTML = `<div class="nx"><p class="nx-miss">This lesson is still being folded.</p></div>`; return { destroy() {} }; }
    const root = document.createElement('div');
    root.className = 'nx';
    if (opts.color) root.style.setProperty('--dc', opts.color);
    const steps = L.steps || [];
    root.innerHTML = `<div class="nx-head"><div><h3>${NX.esc(L.title)}</h3><p class="nx-hook">${NX.esc(L.hook || '')}</p></div>${L.brk ? `<label class="nx-sw"><input type="checkbox" role="switch"><i></i><span>Break it: ${NX.esc(L.brk.label)}</span></label>` : ''}</div>
<div class="nx-stage"><svg xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${NX.esc(L.title)}"></svg></div><div class="nx-cap" aria-live="polite"></div><div class="nx-ctl"></div>
<div class="nx-nar"><div><div class="nx-dots" role="group" aria-label="Steps">${steps.map((s, i) => `<button type="button" data-i="${i}" aria-label="Step ${i + 1}: ${NX.esc(s.t)}">${i + 1}</button>`).join('')}</div><p class="nx-txt" aria-live="polite"></p><p class="nx-bx" hidden></p></div>
<div class="nx-nav"><button type="button" class="nx-btn" data-nav="-1">Back</button><button type="button" class="nx-btn pri" data-nav="1">Next</button></div></div>`;
    host.appendChild(root);
    const $ = (s) => root.querySelector(s);
    const stage = $('.nx-stage'), svg = $('.nx-stage svg'), cap = $('.nx-cap'), ctl = $('.nx-ctl'), txt = $('.nx-txt'), bx = $('.nx-bx');
    const reduced = !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
    const tweens = new Set();
    let alive = true, raf = 0, seen = new Set(), doneSent = false;
    const ctx = {
      id, svg, stage, controls: ctl, color: opts.color || '#5a7ec8', reduced,
      step: NX.clamp(opts.step || 0, 0, Math.max(0, steps.length - 1)), broken: !!opts.broken, w: 0, h: 360,
      setH(h) { ctx.h = Math.round(h); svg.setAttribute('height', ctx.h); svg.setAttribute('viewBox', `0 0 ${ctx.w} ${ctx.h}`); },
      draw(markup) { svg.innerHTML = markup; if (NX.debug) audit(); },
      say(t) { cap.textContent = t || ''; },
      go(i) { setStep(i); },
      next() { setStep(ctx.step + 1); },
      redraw() { schedule(); },
      button(label, fn, o = {}) { const b = document.createElement('button'); b.type = 'button'; b.className = 'nx-btn' + (o.primary ? ' pri' : ''); b.textContent = label; if (o.pressed != null) b.setAttribute('aria-pressed', String(!!o.pressed)); b.addEventListener('click', (e) => { try { fn(e, b); } catch (err) { fail(err); } }); ctl.appendChild(b); return b; },
      slider(label, min, max, value, fn, o = {}) { const w = document.createElement('label'); const sid = 'nx-' + id.replace(/\W/g, '-') + '-' + ctl.children.length; w.innerHTML = `<span>${NX.esc(label)}</span><input type="range" id="${sid}" min="${min}" max="${max}" step="${o.step || 1}" value="${value}"><output for="${sid}">${NX.esc(o.fmt ? o.fmt(value) : value)}</output>`; const inp = w.querySelector('input'), out = w.querySelector('output'); inp.addEventListener('input', () => { const v = +inp.value; out.textContent = o.fmt ? o.fmt(v) : v; try { fn(v); } catch (err) { fail(err); } }); ctl.appendChild(w); return inp; },
      input(label, placeholder, fn, o = {}) { const f = document.createElement('form'); f.style.display = 'inline-flex'; f.style.gap = '8px'; const sid = 'nx-' + id.replace(/\W/g, '-') + '-in' + ctl.children.length; f.innerHTML = `<label for="${sid}" style="position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)">${NX.esc(label)}</label><input type="text" id="${sid}" placeholder="${NX.esc(placeholder)}" maxlength="${o.max || 24}" autocomplete="off"><button class="nx-btn" type="submit">${NX.esc(o.button || label)}</button>`; f.addEventListener('submit', (e) => { e.preventDefault(); const v = f.querySelector('input').value.trim(); if (v) { try { fn(v); } catch (err) { fail(err); } f.querySelector('input').value = ''; } }); ctl.appendChild(f); return f.querySelector('input'); },
      /** Animate t from 0 to 1 over ms, calling fn(t). Resolves when done. Instant under reduced motion. Cancelled on destroy. */
      tween(ms, fn) { return new Promise((res) => { if (reduced || !alive) { try { fn(1); } catch (e) { fail(e); } res(); return; } const t0 = performance.now(); const tw = { stop: false }; tweens.add(tw); const tick = (now) => { if (tw.stop || !alive) { tweens.delete(tw); res(); return; } const t = Math.min(1, (now - t0) / ms); try { fn(t); } catch (e) { fail(e); tw.stop = true; } if (t < 1) requestAnimationFrame(tick); else { tweens.delete(tw); res(); } }; requestAnimationFrame(tick); }); },
      stopTweens() { tweens.forEach((t) => (t.stop = true)); tweens.clear(); },
      wait(ms) { return new Promise((r) => setTimeout(r, reduced ? 0 : ms)); },
    };
    function fail(err) { console.error('NX lesson ' + id + ':', err); cap.textContent = 'This part of the lesson hit a snag. Try Back or Next.'; }
    let inst = null;
    try { inst = L.mount(ctx) || {}; } catch (err) { fail(err); inst = {}; }
    function render() { raf = 0; if (!alive) return; const w = Math.round(stage.clientWidth || 600); if (w !== ctx.w) { ctx.w = w; ctx.setH(ctx.h); } try { inst.render && inst.render(); } catch (err) { fail(err); } }
    function schedule() { if (!raf) raf = requestAnimationFrame(render); }
    function setStep(i) {
      i = NX.clamp(i, 0, steps.length - 1); ctx.stopTweens(); ctx.step = i; seen.add(i);
      root.querySelectorAll('.nx-dots button').forEach((b, k) => { b.toggleAttribute('aria-current', false); if (k === i) b.setAttribute('aria-current', 'step'); b.classList.toggle('seen', seen.has(k)); });
      const s = steps[i] || { t: '', x: '' };
      txt.innerHTML = `<b>${NX.esc(s.t)}</b>${NX.esc(s.x)}`;
      $('[data-nav="-1"]').disabled = i === 0;
      const nx = $('[data-nav="1"]'); nx.textContent = i === steps.length - 1 ? (doneSent ? 'Lesson complete' : 'Finish lesson') : 'Next';
      try { inst.onStep && inst.onStep(i); } catch (err) { fail(err); }
      opts.onStep && opts.onStep(i, steps.length);
      render();
    }
    function setBroken(b) {
      ctx.broken = b; ctx.stopTweens(); stage.classList.toggle('broken', b); const sw = $('.nx-sw'); if (sw) sw.classList.toggle('on', b);
      bx.hidden = !b; if (b && L.brk) bx.innerHTML = `<b>What breaks: </b>${NX.esc(L.brk.x)}`;
      try { inst.onBreak && inst.onBreak(b); } catch (err) { fail(err); }
      try { opts.onBreak && opts.onBreak(id, b); } catch (err) { /* host hook */ }
      render();
    }
    root.addEventListener('click', (e) => {
      const d = e.target.closest('[data-i]'); if (d) { setStep(+d.dataset.i); return; }
      const n = e.target.closest('[data-nav]'); if (!n) return; const dir = +n.dataset.nav;
      if (dir > 0 && ctx.step === steps.length - 1) { if (!doneSent) { doneSent = true; opts.onDone && opts.onDone(id); n.textContent = 'Lesson complete'; } return; }
      setStep(ctx.step + dir);
    });
    const sw = $('.nx-sw input'); if (sw) { sw.checked = ctx.broken; sw.addEventListener('change', () => setBroken(sw.checked)); }
    root.addEventListener('keydown', (e) => { if (e.target.closest('input,textarea')) return; if (e.key === 'ArrowRight') { setStep(ctx.step + 1); } if (e.key === 'ArrowLeft') { setStep(ctx.step - 1); } });
    const ro = new ResizeObserver(() => { if (Math.round(stage.clientWidth) !== ctx.w) schedule(); });
    ro.observe(stage);
    ctx.w = Math.round(stage.clientWidth || 600); ctx.setH(ctx.h);
    if (ctx.broken) setBroken(true);
    setStep(ctx.step);

    /* debug audit: text leaving the stage, or text overlapping text */
    function audit() {
      requestAnimationFrame(() => {
        if (!alive) return;
        const texts = [...svg.querySelectorAll('text')].filter((t) => t.textContent.trim());
        const sb = svg.getBoundingClientRect();
        const boxes = texts.map((t) => { try { const r = t.getBoundingClientRect(); return { t, x: r.left - sb.left, y: r.top - sb.top, w: r.width, h: r.height }; } catch (e) { return null; } }).filter((b) => b && b.w > 0);
        boxes.forEach((b) => { if (b.x < -1 || b.y < -1 || b.x + b.w > ctx.w + 1 || b.y + b.h > ctx.h + 1) console.warn(`NX audit ${id} step ${ctx.step + 1}${ctx.broken ? ' broken' : ''} w=${ctx.w}: text outside stage: "${b.t.textContent.slice(0, 40)}"`); });
        for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) { const a = boxes[i], b = boxes[j]; const ox = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x), oy = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y); if (ox > 2 && oy > 2 && ox * oy > 0.2 * Math.min(a.w * a.h, b.w * b.h)) console.warn(`NX audit ${id} step ${ctx.step + 1}${ctx.broken ? ' broken' : ''} w=${ctx.w}: text overlaps: "${a.t.textContent.slice(0, 30)}" / "${b.t.textContent.slice(0, 30)}"`); }
        const small = texts.filter((t) => parseFloat(t.getAttribute('font-size') || '16') * ((t.getCTM() || { a: 1 }).a) < 12.5);
        if (small.length) console.warn(`NX audit ${id} step ${ctx.step + 1} w=${ctx.w}: ${small.length} text(s) render below 13px`);
      });
    }
    return { destroy() { alive = false; ctx.stopTweens(); ro.disconnect(); try { inst.destroy && inst.destroy(); } catch (e) { /* ignore */ } host.innerHTML = ''; }, ctx };
  };
})();

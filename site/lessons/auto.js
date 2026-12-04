/* NEXUS-CS "How it works" lessons: Enterprise Productivity & Automation (auto.*).
   One NX.register per skill node. Shared helpers live inside this closure, so nothing leaks to window. */
(() => {
  'use strict';
  const L = NX.label, RED = '#c8202f', GRN = '#1f7a4a', AMB = '#f0b43c', MU = 'var(--mute)', LN = 'var(--line)', SH = 'var(--sheet)', CELL = { r: 0, stroke: 'var(--line)', sw: 1 }, N13 = { size: 13, halo: false }, NOTE = { anchor: 'start', size: 13, fill: MU, halo: false };
  const r1 = (v) => Math.round(v * 10) / 10;
  const tint = (c, p) => `color-mix(in srgb, ${c} ${p}%, var(--sheet))`;
  /* SVG collapses leading spaces, so indentation is turned into an x offset. */
  const ind = (t, s) => (String(t).length - String(t).trimStart().length) * s * 0.602;
  const mono = (x, y, t, o = {}) => L(x + (o.anchor && o.anchor !== 'start' ? 0 : ind(t, o.size || 14)), y, String(t).trimStart(), Object.assign({ font: 'm', anchor: 'start', size: 14, weight: 600, halo: false }, o));
  const mw = (t, s = 14) => String(t).length * s * 0.61;
  const sw = (t, s = 14) => String(t).length * s * 0.6;
  const rect = (x, y, w, h, fill, o = {}) => `<rect x="${r1(x)}" y="${r1(y)}" width="${r1(Math.max(0, w))}" height="${r1(Math.max(0, h))}" rx="${o.r ?? 4}" fill="${fill}"${o.stroke ? ` stroke="${o.stroke}" stroke-width="${o.sw || 1.5}"${o.dash ? ` stroke-dasharray="${o.dash}"` : ''}` : ''}${o.op != null ? ` opacity="${o.op}"` : ''}/>`;
  const seg = (x1, y1, x2, y2, c = LN, w = 2, dash) => `<line x1="${r1(x1)}" y1="${r1(y1)}" x2="${r1(x2)}" y2="${r1(y2)}" stroke="${c}" stroke-width="${w}" stroke-linecap="round"${dash ? ` stroke-dasharray="${dash}"` : ''}/>`;
  const pw = (t, o = {}) => Math.round((o.font === 'm' ? mw(t, o.size || 14) : sw(t, o.size || 14)) + 18);
  /** Paper chip with a label. x is the left edge (o.mid: centre, o.end: right edge). */
  const pill = (x, y, t, o = {}) => {
    const s = o.size || 14, w = o.w || pw(t, o), h = o.h || 28, x0 = o.mid ? x - w / 2 : o.end ? x - w : x;
    const ink = o.ink || (o.fill && o.fill[0] === '#' ? NX.onCol(o.fill) : 'var(--ink)');
    return NX.sheet(x0, y, w, h, { fill: o.fill || SH, stroke: o.stroke || LN, r: o.r ?? 8, dash: o.dash, shadow: o.shadow, op: o.op }) + L(x0 + w / 2, y + h / 2 + s * 0.36, t, { size: s, font: o.font, halo: false, fill: ink, weight: o.weight });
  };
  /** Monospace line with coloured parts: strings or {t, c}. */
  const rich = (x, y, parts, o = {}) => `<text x="${r1(x + (typeof parts[0] === 'string' ? ind(parts[0], o.size || 14) : 0))}" y="${r1(y)}" text-anchor="${o.anchor || 'start'}" font-family="var(--fm)" font-size="${o.size || 14}" font-weight="600" fill="var(--ink)">${parts.map((p, i) => (typeof p === 'string' ? NX.esc(i ? p : p.trimStart()) : `<tspan fill="${p.c}" font-weight="800">${NX.esc(p.t)}</tspan>`)).join('')}</text>`;
  const flag = (x, y, c) => NX.token(x, y, String(c), { r: 11, fill: c ? RED : GRN, size: 13 });
  const fmt = (v) => (Number.isInteger(v) ? String(v) : v.toFixed(2));
  const num = (v) => v.toLocaleString('en-US');
  /** A small paper robot standing on (x, y), holding a green or red flag for the last exit code. */
  const robot = (x, y, col, code) => `<g transform="translate(${r1(x)},${r1(y)})">${code == null ? '' : `<line x1="15" y1="-20" x2="15" y2="-62" stroke="var(--ink)" stroke-width="2.5"/><path d="M15,-62 L38,-55 L15,-47 Z" fill="${code ? RED : GRN}"/>`}<rect x="-15" y="-58" width="30" height="22" rx="6" fill="${col}" stroke="var(--ink)" stroke-width="2"/><circle cx="-6" cy="-47" r="3" fill="var(--ink)"/><circle cx="6" cy="-47" r="3" fill="var(--ink)"/><line x1="0" y1="-58" x2="0" y2="-66" stroke="var(--ink)" stroke-width="2"/><circle cx="0" cy="-68" r="3.5" fill="var(--sun)"/><rect x="-12" y="-33" width="24" height="22" rx="5" fill="var(--sheet)" stroke="var(--ink)" stroke-width="2"/><line x1="12" y1="-26" x2="15" y2="-26" stroke="var(--ink)" stroke-width="3"/><path d="M-6,-11 v10 M6,-11 v10" stroke="var(--ink)" stroke-width="3.5" stroke-linecap="round"/></g>`;

  /* ======================= auto.scripting ======================= */
  NX.register({
    id: 'auto.scripting',
    title: 'How a script runs your commands over every file',
    hook: 'A recipe card and a small paper robot: the robot reads one line at a time, does exactly what it says, and raises a green or red flag after every command.',
    steps: [
      { t: 'Start with the commands you would type', x: 'A script is the same commands you would type at a prompt, saved in a file and run top to bottom. Three typed rm lines clear three files and not one more.' },
      { t: 'Variables hold what changes', x: 'dir=scratch stores a value once and "$dir" pastes it in wherever it is used. Change the folder in one place and every line follows; the quotes keep a name with spaces in one piece.' },
      { t: 'A loop covers every file', x: 'for f in * expands to every name in the folder and runs the body once per name, with $f set to it. The same three lines now handle 3 files or 1,000.' },
      { t: 'Every command returns an exit code', x: 'Each command ends with a number: 0 means it worked, anything else means it failed, and $? holds the latest one. In cd "$dir" || exit 1, the part after || runs only if cd fails.' },
      { t: 'Fail early and loudly', x: 'Here scratch/ is missing, so cd returns 1 and the script stops on line 2 with exit code 1. Nothing is deleted, and whatever launched the script, a scheduler or a pipeline, sees the failure.' },
    ],
    brk: { label: 'drop the error check', x: 'Without || exit 1 a failed cd is ignored and the script carries on in the folder it started in. The loop deletes your own files instead of scratch/, every rm reports 0, and the script exits 0 as if all went well.' },
    mount(ctx) {
      const HOME = ['notes.txt', 'photo.jpg', 'keys.pem', 'cv.pdf'], NS = [3, 4, 5, 6, 8, 10, 25, 100, 250, 1000];
      let n = 6, missing = false, prog = 1;
      ctx.slider('Files in scratch/', 0, NS.length - 1, 3, (v) => { n = NS[v]; prog = 1; ctx.redraw(); }, { fmt: (v) => NS[v] });
      const mb = ctx.button('Folder missing', () => { missing = !missing; play(); }, { pressed: false });
      ctx.button('Run script', () => play(), { primary: true });
      const play = () => { prog = 0; ctx.tween(2400, (t) => { prog = t; paint(); }); };

      function sim() {
        const br = ctx.broken, form = br ? 4 : ctx.step, miss = br || missing, guard = form >= 3 && !br;
        const lines = form === 0 ? ['cd scratch', 'rm t1.tmp', 'rm t2.tmp', 'rm t3.tmp']
          : form === 1 ? ['dir=scratch', 'cd "$dir"', 'rm t1.tmp', 'rm t2.tmp', 'rm t3.tmp']
            : ['dir=scratch', guard ? 'cd "$dir" || exit 1' : 'cd "$dir"', 'for f in *; do', '  rm -- "$f"', 'done'];
        const fs = { '~': HOME.slice(), scratch: Array.from({ length: n }, (_, i) => `t${i + 1}.tmp`) };
        let cwd = '~', code = 0, stop = -1; const ev = [];
        for (let i = 0; i < lines.length && stop < 0; i++) {
          const ln = lines[i].trim();
          if (ln.startsWith('dir=')) ev.push({ i, code: (code = 0) });
          else if (ln.startsWith('cd')) { code = miss ? 1 : 0; if (!code) cwd = 'scratch'; ev.push({ i, code, cd: !code }); if (code && guard) { stop = i; ev.push({ i, exit: 1 }); } }
          else if (ln.startsWith('rm ')) { const f = ln.slice(3), k = fs[cwd].indexOf(f); code = k < 0 ? 1 : 0; if (k >= 0) fs[cwd].splice(k, 1); ev.push({ i, code, del: k < 0 ? null : f, from: cwd }); }
          else if (ln.startsWith('for')) { const items = fs[cwd].slice(); ev.push({ i }); items.forEach((f) => ev.push({ i: i + 1, code: (code = 0), del: f, from: cwd, f })); fs[cwd] = []; ev.push({ i: i + 2 }); i += 2; }
        }
        return { lines, ev, exit: stop >= 0 ? 1 : code, stop, miss, form };
      }

      function paint() {
        const W = ctx.w, wide = W >= NX.WIDE, pad = wide ? 24 : 14, R = sim();
        mb.setAttribute('aria-pressed', String(R.miss));
        const k = prog >= 1 ? R.ev.length : Math.floor(prog * R.ev.length);
        const at = {}, gone = []; let fv = '', last = null, cur = -1, iters = 0, stopped = false, cwd = '~';
        R.ev.slice(0, k).forEach((e) => { cur = e.i; if (e.code != null) { at[e.i] = e.code; last = e.code; } if (e.cd) cwd = 'scratch'; if (e.del) gone.push(e); if (e.f) { fv = e.f; iters++; } if (e.exit) stopped = true; });
        const isGone = new Set(gone.map((e) => e.from + '/' + e.del));
        const cw = wide ? 400 : W - 2 * pad, lh = wide ? 30 : 26, fz = wide ? 15 : 14, ch = 52 + R.lines.length * lh;
        let o = NX.sheet(pad, 14, cw, ch, { r: 10 }) + mono(pad + 14, 38, 'clean.sh', { fill: MU });
        R.lines.forEach((t, i) => {
          const y = 50 + i * lh, mid = y + lh / 2, ex = pad + 36 + mw(t, fz) + 10;
          if (i === cur) o += rect(pad + 6, y + 1, cw - 12, lh - 2, tint(ctx.color, 30), { r: 6 });
          o += mono(pad + 12, mid + 5, String(i + 1), { fill: MU, size: 13 }) + mono(pad + 36, mid + 5, t, { size: fz });
          if (t.startsWith('for') && iters) o += L(ex, mid + 5, `ran ${iters}×`, NOTE);
          if (stopped && i === R.stop) o += pill(ex, mid - 12, 'exit 1', { fill: RED, size: 13, h: 24 });
          if (i in at) o += flag(pad + cw - 22, mid, at[i]);
        });
        /* variables shelf */
        const vy = 14 + ch + 14, vars = [];
        if (R.form >= 1 && 0 in at) vars.push('dir=scratch');
        if (fv) vars.push('f=' + fv);
        if (last != null) vars.push('$?=' + last);
        let vx = pad;
        vars.forEach((v) => { o += pill(vx, vy, v, { font: 'm', size: 13, h: 26, fill: v[0] === '$' ? (last ? RED : GRN) : undefined }); vx += pw(v, { font: 'm', size: 13 }) + 8; });
        /* the workshop: trays of files and the bin */
        const tray = (x, y, w, h, title, here, miss) => (miss ? rect(x, y, w, h, 'none', { r: 10, stroke: 'var(--red)', sw: 2, dash: '7 6' }) : NX.sheet(x, y, w, h, { fill: 'var(--tint)', r: 10 })) + L(x + 12, y + 24, title, { anchor: 'start', size: 14, halo: false, fill: miss ? 'var(--red)' : 'var(--ink)' }) + (here ? pill(x + w - 8, y + 8, 'cwd', { end: 1, size: 13, h: 22, fill: ctx.color }) : '');
        const tag = (x, y, w, name, o2 = {}) => (o2.ghost ? rect(x, y, w, 26, 'none', { r: 5, stroke: 'var(--red)', dash: '4 4' }) : NX.sheet(x, y, w, 26, { fill: o2.fill || SH, stroke: LN, r: 5 })) + mono(x + 9, y + 18, name, { size: 13, fill: o2.ink || (o2.ghost ? 'var(--red)' : 'var(--ink)') }) + (o2.ghost ? seg(x + 6, y + 13, x + Math.min(w - 6, 18 + mw(name, 13)), y + 13, 'var(--red)', 1.5) : '');
        const scr = Array.from({ length: n }, (_, i) => `t${i + 1}.tmp`).filter((f) => !isGone.has('scratch/' + f));
        const files = (x, y, w, list, cap, cols = 1, o2 = {}) => {
          let s = ''; const tw = (w - 20 - (cols - 1) * 8) / cols;
          list.slice(0, cap).forEach((f, i) => { s += tag(x + 10 + (i % cols) * (tw + 8), y + 36 + Math.floor(i / cols) * 32, tw, typeof f === 'string' ? f : f.n, typeof f === 'string' ? o2 : f.o); });
          if (list.length > cap) s += L(x + 12, y + 36 + Math.ceil(cap / cols) * 32 + 14, `+${num(list.length - cap)} more`, NOTE);
          return s;
        };
        const homeList = HOME.map((f) => (isGone.has('~/' + f) ? { n: f, o: { ghost: 1 } } : { n: f, o: {} }));
        const binList = gone.map((e) => (e.from === '~' ? { n: e.del, o: { fill: tint(RED, 22), ink: 'var(--red)' } } : { n: e.del, o: {} }));
        const lastCode = last, hurt = gone.some((e) => e.from === '~');
        if (wide) {
          const x0 = pad + cw + 84, tw = (W - pad - x0 - 24) / 3, cap = 6, th = 44 + Math.max(4, Math.min(cap, n)) * 32 + (n > cap ? 24 : 4), ry = 50 + Math.max(0, cur) * lh + lh / 2 + 36, bx = x0 + 2 * (tw + 12);
          o += tray(x0, 14, tw, th, '~ home', cwd === '~') + files(x0, 14, tw, homeList, cap);
          o += tray(x0 + tw + 12, 14, tw, th, R.miss ? 'scratch/ missing' : 'scratch/', cwd === 'scratch', R.miss) + (R.miss ? '' : files(x0 + tw + 12, 14, tw, scr, cap));
          o += tray(bx, 14, tw, th, 'deleted') + files(bx, 14, tw, binList, cap) + (hurt ? NX.crack(bx + tw - 22, 34, 0.7) : '');
          o += robot(pad + cw + 38, ry, ctx.color, lastCode);
          ctx.setH(Math.max(vy + 44, 14 + th + 18));
        } else {
          const ty = vy + 42, tw = (W - 2 * pad - 12) / 2, cap = 4, th = 44 + cap * 32 + (n > cap ? 22 : 4);
          o += tray(pad, ty, tw, th, '~ home', cwd === '~') + files(pad, ty, tw, homeList, cap);
          o += tray(pad + tw + 12, ty, tw, th, R.miss ? 'scratch/ gone' : 'scratch/', cwd === 'scratch', R.miss) + (R.miss ? '' : files(pad + tw + 12, ty, tw, scr, cap));
          const by = ty + th + 14, bx = pad + 64, bw = W - pad - bx, bh = 44 + 2 * 32 + 22;
          o += tray(bx, by, bw, bh, 'deleted') + files(bx, by, bw, binList, 4, 2) + (hurt ? NX.crack(bx + bw - 22, by + 20, 0.6) : '');
          o += robot(pad + 26, by + bh - 8, ctx.color, lastCode);
          ctx.setH(by + bh + 14);
        }
        ctx.draw(o);
        const homeGone = gone.filter((e) => e.from === '~').length;
        if (k < R.ev.length) ctx.say(`Running line ${cur + 1}: ${R.lines[Math.max(0, cur)].trim()}`);
        else if (homeGone) ctx.say(`cd failed with exit code 1, but the script ran on in ~: rm deleted ${homeGone} of your own files, and the script still exits ${R.exit}.`);
        else if (stopped) ctx.say('cd returned 1, so || exit 1 stopped the script on line 2. Nothing was deleted, and the caller sees exit code 1.');
        else if (R.miss) ctx.say(`cd failed with exit code 1 and the script ran on in ~, where rm found nothing to delete. Exit code ${R.exit}.`);
        else if (R.form <= 1) ctx.say(`${gone.length} typed rm commands removed ${gone.length} of ${n} files; ${n - gone.length} still sit in scratch/.`);
        else if (R.form === 2) ctx.say(`The loop ran rm ${num(iters)} times, once per file: scratch/ is empty and the script exits ${R.exit}.`);
        else ctx.say(`Every command returned 0, so $? is 0 and the script exits 0 after removing ${num(iters)} files.`);
      }
      return {
        render: paint,
        onStep(i) { missing = i === 4; play(); },
        onBreak() { play(); },
      };
    },
  });

  /* ======================= auto.regex ======================= */
  NX.register({
    id: 'auto.regex',
    title: 'How a regex walks text, greedy or lazy',
    hook: 'A regex is a tiny paper machine on rails. It rolls along the sentence one letter at a time, and each arrow lets it move on only if the next letter fits.',
    steps: [
      { t: 'A pattern becomes a machine', x: 'c[ao]t compiles to four states joined by arrows. Each arrow accepts one kind of character: c, then a or o, then t. Reaching the double circle means a match.' },
      { t: 'It tries every starting point', x: 'The machine starts at the first letter. When an arrow refuses, it abandons that start and slides one place right. Each dot under the text is one attempt: green found a match, red gave up.' },
      { t: 'Loops let a piece repeat', x: '\\d+ means one or more digits: an arrow that loops back to its own state. The machine keeps going round while digits keep coming and stops at the first non-digit.' },
      { t: 'Greedy: eat everything, then give back', x: 'In ".*" the dot loop is greedy. It runs to the end of the line, finds no closing quote there, then gives characters back one at a time until a quote fits. The brown bar is what it ate, red is what it handed back.' },
      { t: 'Lazy: take the least, then grow', x: 'Add ? and the loop turns lazy: after each character it checks whether the closing quote fits yet, and stops at the first one. Two quoted words now give two separate matches.' },
    ],
    brk: { label: 'use greedy .* between quotes', x: 'Greedy ".*" runs to the end of the line and only gives back as far as the last quote. Everything between the first and the last quote becomes one match, the classic bug when pulling quoted values out of logs or CSV lines.' },
    mount(ctx) {
      const lit = (c) => ({ l: c, m: (x) => x === c });
      const PAT = {
        cat: { src: 'c[ao]t', toks: [lit('c'), { l: '[ao]', m: (x) => x === 'a' || x === 'o' }, lit('t')] },
        num: { src: '\\d+', toks: [{ l: '\\d', m: (x) => x >= '0' && x <= '9', q: '+' }] },
        greedy: { src: '".*"', toks: [lit('"'), { l: '.', m: () => true, q: '*' }, lit('"')] },
        lazy: { src: '".*?"', toks: [lit('"'), { l: '.', m: () => true, q: '*', lazy: 1 }, lit('"')] },
      };
      const KEYS = Object.keys(PAT), DEF = ['cat', 'cat', 'num', 'greedy', 'lazy'];
      const texts = ['the cat sat on the cot', 'the cat sat on the cot', 'order 66 ships in 3 to 15 days', 'she said "hi" twice', 'say "hi" and "bye" now'];
      let over = null, prog = 1;
      ctx.input('Edit the text', 'type your own text', (v) => { texts[ctx.broken ? 4 : ctx.step] = v.slice(0, 32); play(); }, { button: 'Use text', max: 32 });
      const btns = KEYS.map((k) => ctx.button(PAT[k].src, () => { over = k; play(); }, { pressed: false }));
      const play = () => { prog = 0; ctx.tween(NX.clamp(cur().ev.length * 45, 1200, 5000), (t) => { prog = t; paint(); }); };

      /* A tiny backtracking matcher that logs every comparison, so the picture can replay it. */
      function attempt(toks, text, st) {
        const log = [];
        const rec = (ti, p) => {
          if (ti === toks.length) return p;
          const t = toks[ti];
          if (!t.q) { const ok = p < text.length && t.m(text[p]); log.push({ s: ti, p, ok }); return ok ? rec(ti + 1, p + 1) : -1; }
          const min = t.q === '+' ? 1 : 0;
          if (t.lazy) {
            for (let j = 0; ; j++) {
              if (j >= min) { const r = rec(ti + 1, p + j); if (r >= 0) return r; }
              const ok = p + j < text.length && t.m(text[p + j]); log.push({ s: ti, p: p + j, ok, eat: ok });
              if (!ok) return -1;
            }
          }
          let k = 0;
          while (p + k < text.length && t.m(text[p + k])) { log.push({ s: ti, p: p + k, ok: true, eat: 1 }); k++; }
          if (p + k < text.length) log.push({ s: ti, p: p + k, ok: false });
          for (let j = k; j >= min; j--) { if (j < k) log.push({ s: ti, p: p + j, back: 1 }); const r = rec(ti + 1, p + j); if (r >= 0) return r; }
          return -1;
        };
        return { st, end: rec(0, st), log };
      }
      function cur() {
        const key = ctx.broken ? 'greedy' : over || DEF[ctx.step], P = PAT[key], text = texts[ctx.broken ? 4 : ctx.step];
        const at = [], ms = []; let p = 0;
        while (p < text.length) { const a = attempt(P.toks, text, p); at.push(a); if (a.end > p) { ms.push(a); p = a.end; } else p++; }
        const ev = []; at.forEach((a) => { a.first = ev.length; a.log.forEach((e) => ev.push(Object.assign({ a }, e))); if (a.end > a.st) ev.push({ a, m: 1 }); });
        return { key, P, text, at, ms, ev };
      }

      function paint() {
        const W = ctx.w, wide = W >= NX.WIDE, pad = wide ? 24 : 14, s = ctx.step, br = ctx.broken, R = cur(), { P, text } = R, n = text.length;
        btns.forEach((b, i) => b.setAttribute('aria-pressed', String(KEYS[i] === R.key)));
        const k = prog >= 1 ? R.ev.length : Math.floor(prog * R.ev.length), e = k > 0 && k < R.ev.length ? R.ev[k - 1] : null;
        const shownM = prog >= 1 ? R.ms.length : R.ev.slice(0, k).filter((x) => x.m).length;
        const from = []; let c = 0; P.toks.forEach((t, ti) => { from[ti] = c; if (t.q !== '*') c++; }); const ns = c + 1;
        const act = e && e.s != null ? e.s : -1, actS = act >= 0 ? from[act] : -1;
        const lp = P.toks.some((t) => t.q), my = (wide ? 58 : 96) + (lp ? (wide ? 34 : 36) : 0), r = wide ? 20 : 17, x0 = wide ? pad + 250 : pad + 44, x1 = wide ? Math.min(W - pad - 70, x0 + (ns - 1) * 200) : W - pad - 26;
        const sx = (i) => (ns === 1 ? x0 : x0 + ((x1 - x0) * i) / (ns - 1));
        let o = pill(pad, wide ? my - 23 : 14, `/${P.src}/g`, { font: 'm', size: wide ? 20 : 17, h: wide ? 46 : 38, fill: SH });
        if (!wide) o += L(pad + pw(`/${P.src}/g`, { font: 'm', size: 17 }) + 10, 38, 'compiles to this machine', NOTE);
        o += NX.arrow(x0 - r - (wide ? 40 : 28), my, x0 - r - 3, my, { color: MU, width: 2, head: 9 });
        const loop = (x, y, hot, dash) => `<path d="M${r1(x - 9)},${r1(y + 2)} C${r1(x - 32)},${r1(y - 46)} ${r1(x + 32)},${r1(y - 46)} ${r1(x + 9)},${r1(y + 2)}" fill="none" stroke="${hot ? ctx.color : 'var(--ink)'}" stroke-width="${hot ? 3.5 : 2.5}"${dash ? ' stroke-dasharray="6 5"' : ''}/><polygon points="${r1(x + 9)},${r1(y + 3)} ${r1(x + 17)},${r1(y - 8)} ${r1(x + 5)},${r1(y - 8)}" fill="${hot ? ctx.color : 'var(--ink)'}"/>`;
        P.toks.forEach((t, ti) => {
          const hot = ti === act, col = hot ? ctx.color : 'var(--ink)';
          if (t.q !== '*') { const a = sx(from[ti]), b = sx(from[ti] + 1); o += NX.arrow(a + r + 3, my, b - r - 4, my, { color: col, width: hot ? 3.5 : 2.5 }) + mono((a + b) / 2, my - 12, t.l, { anchor: 'middle', size: 16, fill: col, weight: 800 }); }
          if (t.q) { const x = sx(t.q === '*' ? from[ti] : from[ti] + 1); o += loop(x, my - r, hot, t.lazy) + mono(x, my - r - 40, t.l + (t.q === '*' ? (t.lazy ? ' lazy' : ' greedy') : ' again'), { anchor: 'middle', size: 14, fill: col, weight: 800 }); }
        });
        const won = shownM > 0 && !e;
        for (let i = 0; i < ns; i++) {
          const x = sx(i), hot = i === actS, acc = i === ns - 1, fill = hot ? ctx.color : acc && won ? tint(ctx.color, 45) : SH;
          o += `<circle cx="${r1(x + 2.5)}" cy="${my + 3}" r="${r}" fill="var(--shade)"/><circle cx="${r1(x)}" cy="${my}" r="${r}" fill="${fill}" stroke="var(--ink)" stroke-width="2.5"/>` + (acc ? `<circle cx="${r1(x)}" cy="${my}" r="${r - 5}" fill="none" stroke="var(--ink)" stroke-width="2"/>` : '') + L(x, my + 5, String(i), { size: 14, halo: false, fill: hot ? NX.onCol(ctx.color) : 'var(--ink)' });
        }
        /* the text as letter tiles */
        const tz = wide ? NX.clamp(Math.floor((W - 2 * pad) / n), 22, 36) : 22, per = Math.max(1, Math.floor((W - 2 * pad) / tz)), rh = tz + (s >= 1 || br ? 30 : 12);
        const ty = my + (wide ? 66 : 50), rows = Math.ceil(n / per), tx0 = pad + (W - 2 * pad - Math.min(n, per) * tz) / 2;
        const pos = (i) => ({ x: tx0 + (i % per) * tz, y: ty + Math.floor(i / per) * rh });
        const mi = new Array(n + 1).fill(-1); R.ms.slice(0, shownM).forEach((a, j) => { for (let p = a.st; p < a.end; p++) mi[p] = j; });
        const fz = Math.min(18, Math.round(tz * 0.62)), trace = (s >= 3 || br) && P.toks.some((t) => t.q === '*');
        for (let i = 0; i < n; i++) {
          const { x, y } = pos(i), m = mi[i], ch = text[i], fill = m >= 0 ? (m % 2 ? NX.mix(ctx.color, '#000000', 0.28) : ctx.color) : null;
          o += fill ? NX.sheet(x + 1, y, tz - 2, tz, { fill, r: 4, shadow: false }) : rect(x + 1, y, tz - 2, tz, SH, { r: 4, stroke: LN, sw: 1.2 });
          o += L(x + tz / 2, y + tz / 2 + fz * 0.36, ch === ' ' ? '·' : ch, { size: fz, font: 'm', halo: false, fill: fill ? NX.onCol(fill) : ch === ' ' ? MU : 'var(--ink)' });
        }
        if (s >= 1 || br) R.at.forEach((a) => { if (a.first >= k && prog < 1) return; const { x, y } = pos(a.st); o += `<circle cx="${r1(x + tz / 2)}" cy="${r1(y + tz + 8)}" r="3.5" fill="${a.end > a.st ? GRN : 'var(--red)'}"${a.end > a.st ? '' : ' opacity=".6"'}/>`; });
        let ate = 0, gave = 0, grew = 0;
        if (trace) R.ms.slice(0, shownM).forEach((a, j) => {
          a.log.forEach((x) => { if (x.eat && x.p < n) { const q = pos(x.p); o += rect(q.x + 1, q.y + tz + 15, tz - 2, 7, 'var(--kraft)', { r: 2 }); } });
          a.log.forEach((x) => { if (x.back && x.p < n) { const q = pos(x.p); o += rect(q.x + 1, q.y + tz + 15, tz - 2, 7, RED, { r: 2 }); } });
          if (!j) { ate = a.log.filter((x) => x.eat).length; gave = a.log.filter((x) => x.back).length; grew = ate; }
        });
        if (e && e.p != null) { const q = pos(Math.min(e.p, n)), cx = q.x + tz / 2, col = e.back ? AMB : e.ok ? GRN : RED; o += rect(q.x, q.y - 2, tz, tz + 4, 'none', { r: 5, stroke: col, sw: 3 }) + `<polygon points="${r1(cx)},${r1(q.y + tz + 4)} ${r1(cx - 7)},${r1(q.y + tz + 16)} ${r1(cx + 7)},${r1(q.y + tz + 16)}" fill="${col}"/>`; }
        /* stats chips */
        const cmp = R.ev.filter((x) => x.ok != null).length, greedy = P.toks.some((t) => t.q === '*' && !t.lazy), lazy = P.toks.some((t) => t.lazy);
        const stats = [`${R.ms.length} match${R.ms.length === 1 ? '' : 'es'}`];
        if (s >= 1 || br) stats.push(`${R.at.length} start points`, `${cmp} comparisons`);
        if (trace && R.ms.length) stats.push(greedy ? `ate ${ate}, gave back ${gave}` : `grew ${grew} times`);
        let cx = pad, cy = ty + rows * rh + 6;
        stats.forEach((t, i) => { const w = pw(t, { size: 13 }); if (cx + w > W - pad) { cx = pad; cy += 34; } o += pill(cx, cy, t, { size: 13, h: 26, fill: i === 0 && R.ms.length ? ctx.color : undefined }); cx += w + 8; });
        ctx.setH(cy + 40);
        ctx.draw(o);
        const list = R.ms.slice(0, 4).map((a) => `[${text.slice(a.st, a.end)}]`).join(', ') + (R.ms.length > 4 ? ', …' : '');
        if (e) ctx.say(`Attempt from position ${e.a.st}: ${e.back ? 'giving back' : 'checking'} "${text[e.p] ?? 'end of text'}"${e.back ? '' : e.ok ? ' fits' : ' does not fit'}.`);
        else if (!R.ms.length) ctx.say(`${P.src} found no match in ${R.at.length} attempts.`);
        else if (br) ctx.say(`Greedy ".*" made ${R.ms.length} match, ${R.ms[0].end - R.ms[0].st} characters long: ${list}. It ate ${ate} characters and gave back only ${gave}, to the last quote.`);
        else if (s === 1) ctx.say(`${R.at.length} starting points tried with ${cmp} character comparisons: ${R.ms.length} match${R.ms.length === 1 ? '' : 'es'}, ${list}.`);
        else if (trace && greedy) ctx.say(`Greedy .* ate ${ate} characters to the end of the line, gave back ${gave}, and matched ${list}.`);
        else if (trace && lazy) ctx.say(`Lazy .*? stopped at the first closing quote each time: ${R.ms.length} match${R.ms.length === 1 ? '' : 'es'}, ${list}.`);
        else ctx.say(`${P.src} found ${R.ms.length} match${R.ms.length === 1 ? '' : 'es'}: ${list}.`);
      }
      return { render: paint, onStep() { over = null; play(); }, onBreak() { play(); } };
    },
  });

  /* ======================= auto.data ======================= */
  NX.register({
    id: 'auto.data',
    title: 'How an ETL pipeline turns messy CSV into clean rows',
    hook: 'A paper conveyor belt: rows come off the delivery truck crumpled, pass small stations that each fix exactly one thing, and land on a tidy shelf.',
    steps: [
      { t: 'Extract: split the file into fields', x: 'The parser reads orders.csv line by line and splits on commas. A field in double quotes may contain a comma, so "Chen, Li" stays one name. Five lines become five rows of four fields.' },
      { t: 'Trim: strip stray spaces', x: 'The dots are spaces that crept in around values. Trimming removes them, so " 85" and "85" become the same text. Each station does one small job, which means each can be tested on its own.' },
      { t: 'Types: check every value fits the schema', x: 'Ids must be whole numbers and amounts must be numbers; an empty city becomes null. Dara\'s amount is "n/a", so her row goes to quarantine with a reason instead of crashing the run.' },
      { t: 'Dedupe: drop repeated rows', x: 'Once trimmed, the two Ben rows are identical, so the second copy is dropped. Run dedupe before trim and the stray space hides the duplicate: the order of the stations matters.' },
      { t: 'Load: write only the clean rows', x: 'Only rows that passed every station reach the table. The counts must balance: rows in equals rows loaded plus rows set aside, so nothing disappears without a reason.' },
    ],
    brk: { label: 'write a comma without quotes', x: 'The file now says Chen, Li without quotes, so the parser sees five fields. Every value after that comma slides one column right: the city becomes "Li" and the amount "Oslo". A real 200 order fails the type check and the loaded total is wrong.' },
    mount(ctx) {
      const BASE = ['1, Asha ,Pune,120', '2,Ben,Leeds, 85', '3,"Chen, Li",Oslo,200', '2,Ben,Leeds,85', '4,Dara,,n/a'], STN = ['Extract', 'Trim', 'Types', 'Dedupe', 'Load'];
      let extra = [];
      ctx.input('Add a CSV row', 'e.g. 5, Eve ,Rome,42', (v) => { extra = extra.concat(v.slice(0, 30)).slice(-2); ctx.redraw(); }, { button: 'Add row', max: 30 });
      ctx.button('Reset rows', () => { extra = []; ctx.redraw(); });
      const parse = (line) => { const out = []; let cur = '', q = false; for (let i = 0; i < line.length; i++) { const c = line[i]; if (q) { if (c === '"') { if (line[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += c; } else if (c === '"') q = true; else if (c === ',') { out.push(cur); cur = ''; } else cur += c; } out.push(cur); return out; };
      const vis = (v) => String(v).replace(/^ +| +$/g, (m) => '·'.repeat(m.length));
      function run(br) {
        const lines = BASE.map((l, i) => (br && i === 2 ? '3,Chen, Li,Oslo,200' : l)).concat(extra);
        const rows = lines.map((src) => {
          const f = parse(src), t = f.slice(0, 4).map((v) => v.trim()); while (t.length < 4) t.push('');
          const id = /^\d+$/.test(t[0]) ? +t[0] : NaN, amt = /^-?\d+(\.\d+)?$/.test(t[3]) ? +t[3] : NaN;
          return { src, f, t, v: [id, t[1], t[2] || null, amt], out: isNaN(id) ? [2, 'bad id'] : isNaN(amt) ? [2, 'bad amount'] : null };
        });
        const seen = new Set(); rows.forEach((r) => { if (r.out) return; const key = JSON.stringify(r.v); if (seen.has(key)) r.out = [3, 'duplicate']; else seen.add(key); });
        const live = (s) => rows.filter((r) => !r.out || r.out[0] > s), loaded = live(4);
        return { lines, rows, live, loaded, total: loaded.reduce((a, r) => a + r.v[3], 0) };
      }
      function paint() {
        const W = ctx.w, wide = W >= NX.WIDE, pad = wide ? 24 : 14, s = ctx.step, br = ctx.broken, R = run(br), G = run(false);
        let o = '';
        /* the conveyor of stations */
        const bw = (W - 2 * pad) / 5, bxw = bw - (wide ? 26 : 6);
        o += rect(pad, 44, W - 2 * pad, 10, 'var(--kraft)', { r: 5 });
        STN.forEach((nm, i) => {
          const x = pad + i * bw + (bw - bxw) / 2, inN = i ? R.live(i - 1).length : R.rows.length, outN = R.live(i).length;
          o += NX.box(x, 18, bxw, 40, nm, { fill: i === s ? ctx.color : i < s ? tint(ctx.color, 28) : SH, size: wide ? 15 : 13, stroke: LN, op: i > s ? 0.6 : 1 });
          o += L(x + bxw / 2, 80, `${inN} → ${outN}`, { size: 13, fill: outN < inN && i <= s ? 'var(--red)' : MU, halo: false });
          if (wide && i < 4) o += NX.arrow(x + bxw + 4, 38, x + bw - 4, 38, { width: 2, head: 8 });
        });
        /* raw file */
        const top = 98, rh = wide ? 32 : 26, lines = ['id,name,city,amount'].concat(R.lines);
        const rawW = wide ? 300 : W - 2 * pad, rlh = wide ? rh : 19, rawH = 40 + lines.length * rlh + 6;
        o += NX.sheet(pad, top, rawW, rawH, { r: 8 }) + mono(pad + 12, top + 24, 'orders.csv', { fill: MU, size: 13 });
        lines.forEach((ln, i) => {
          const y = top + 38 + i * rlh + rlh / 2 + 4;
          if (br && i === 3) { const k2 = ln.indexOf(',', ln.indexOf(',') + 1); o += rect(pad + 12 + k2 * 13 * 0.602 - 3, y - 14, 14, 19, tint(RED, 35), { r: 4, stroke: RED, sw: 1.5 }) + rich(pad + 12, y, [ln.slice(0, k2), { t: ',', c: RED }, ln.slice(k2 + 1)], { size: 13 }) + pill(pad + 22 + mw(ln, 13), y - 15, '5 fields', { size: 13, h: 22, fill: RED }); }
          else o += mono(pad + 12, y, ln, { size: 13, fill: i ? 'var(--ink)' : MU });
        });
        /* the table after the current station */
        const side = W >= 960; /* the table sits beside the file only when its status column still fits */
        const tx = side ? pad + 330 : pad, ty = side ? top : top + rawH + 34, cols = wide ? [56, 150, 130, 110] : [26, 78, 60, 62];
        const cx = [tx]; cols.forEach((w, i) => cx.push(cx[i] + w)); const stX = cx[4] + 8, stW = W - pad - stX;
        o += L(tx, ty + (side ? 24 : -10), s === 4 ? 'customers table' : `rows after ${STN[s]}`, { anchor: 'start', size: 14, fill: MU, halo: false });
        const hy = ty + (side ? 38 : 0);
        ['id', 'name', 'city', 'amount'].forEach((h, i) => { o += rect(cx[i], hy, cols[i], rh, 'var(--tint)', CELL) + L(cx[i] + 8, hy + rh / 2 + 5, h, { ...N13, anchor: 'start', fill: MU }); });
        R.rows.forEach((r, j) => {
          const y = hy + (j + 1) * rh, gone = r.out && r.out[0] <= s, now = r.out && r.out[0] === s;
          const vals = s === 0 ? r.f.slice(0, 4) : s === 1 ? r.t : r.v.map((v, i) => (v === null ? 'null' : typeof v === 'number' && isNaN(v) ? r.t[i] : String(v)));
          while (vals.length < 4) vals.push('');
          let g = '';
          vals.forEach((v, i) => {
            const changed = (s === 1 && r.f[i] !== r.t[i]) || (s === 2 && (r.v[i] === null || (typeof r.v[i] === 'number' && isNaN(r.v[i]))));
            const bad = s >= 2 && typeof r.v[i] === 'number' && isNaN(r.v[i]);
            g += rect(cx[i], y, cols[i], rh, now ? tint(RED, 14) : changed ? tint(ctx.color, 32) : SH, CELL);
            const isNum = s >= 2 && (i === 0 || i === 3) && !bad, t = vis(v), max = Math.floor((cols[i] - 10) / 7.9), shown = t.length > max ? t.slice(0, max - 1) + '…' : t;
            g += mono(isNum ? cx[i] + cols[i] - 8 : cx[i] + 7, y + rh / 2 + 5, shown, { size: 13, anchor: isNum ? 'end' : 'start', fill: bad ? 'var(--red)' : v === 'null' && s >= 2 ? MU : 'var(--ink)' });
          });
          o += `<g${gone && !now ? ' opacity=".42"' : ''}>${g}</g>`;
          if (gone) o += seg(cx[0] + 4, y + rh / 2, cx[4] - 4, y + rh / 2, now ? 'var(--red)' : MU, 1.5);
          if (s === 0 && r.f.length > 4) { r.f.slice(4).forEach((v, q) => { const w = Math.min(64, stW - 30); o += rect(stX + q * (w + 4), y + 3, w, rh - 6, tint(RED, 16), { r: 4, stroke: RED, dash: '4 3' }) + mono(stX + q * (w + 4) + 6, y + rh / 2 + 5, vis(v), { size: 13, fill: 'var(--red)' }); }); o += NX.crack(W - pad - 14, y + rh / 2, 0.55); }
          else if (gone) { const victim = br && r.f.length > 4; o += pill(stX, y + 3, r.out[1], { size: 13, h: rh - 6, w: Math.min(stW, wide ? 130 : 104), fill: now || victim ? RED : undefined, op: now || victim ? 1 : 0.6 }); if (victim && wide) o += NX.crack(stX + 150, y + rh / 2, 0.5); }
          else if (s === 4) o += pill(stX, y + 3, 'loaded', { size: 13, h: rh - 6, w: Math.min(stW, wide ? 130 : 104), fill: GRN });
        });
        let fy = hy + (R.rows.length + 1) * rh + 26;
        const q = R.rows.filter((r) => r.out && r.out[0] === 2), d = R.rows.filter((r) => r.out && r.out[0] === 3), n = R.rows.length;
        if (s === 4) {
          const t1 = `${R.loaded.length} rows loaded · total amount ${fmt(R.total)}`, t2 = `${n} in = ${R.loaded.length} loaded + ${q.length} quarantined + ${d.length} duplicate`;
          o += L(tx, fy, t1, { anchor: 'start', size: 14, halo: false, fill: br ? 'var(--red)' : 'var(--ink)' });
          o += NX.para(tx, fy + 22, t2, wide ? 80 : 44, { ...NOTE, lh: 18 });
          fy += wide ? 30 : 48;
        }
        ctx.setH(Math.max(fy + 8, top + rawH + 18));
        ctx.draw(o);
        const split = R.rows.find((r) => r.f.length > 4), who = (r) => r.t[1] || `id ${r.t[0]}`;
        if (s === 0) ctx.say(split ? `"${split.f.slice(1, 3).join(',')}" lost its quotes and split into ${split.f.length} fields: city became "${split.f[2].trim()}" and amount "${split.f[3]}".` : `Parsed ${n} lines into ${n} rows of 4 fields. "Chen, Li" stayed whole because it is quoted.`);
        else if (s === 1) ctx.say(`Trimmed ${R.rows.reduce((a, r) => a + r.f.slice(0, 4).filter((v, i) => v !== r.t[i]).length, 0)} values that had stray spaces. Nothing was removed.`);
        else if (s === 2) ctx.say(`${n - q.length} rows fit the schema; ${q.length} went to quarantine: ${q.map((r) => `${who(r)} (amount "${r.t[3]}")`).join(', ') || 'none'}.`);
        else if (s === 3) ctx.say(d.length ? `Dropped ${d.length} duplicate${d.length > 1 ? 's' : ''} (${d.map(who).join(', ')}) once trimmed values matched. ${R.live(3).length} rows left.` : 'No duplicates found.');
        else ctx.say(`Loaded ${R.loaded.length} rows, total ${fmt(R.total)}.${br ? ` The correctly quoted file loads ${G.loaded.length} rows totalling ${fmt(G.total)}.` : ` Check: ${n} in = ${R.loaded.length} + ${q.length} + ${d.length}.`}`);
      }
      return { render: paint };
    },
  });

  /* ======================= auto.spreadsheet ======================= */
  NX.register({
    id: 'auto.spreadsheet',
    title: 'How a spreadsheet recalculates and copies formulas',
    hook: 'Every cell is a paper card, and every formula ties threads to the cards it reads. Tug one input card and the change runs down the threads to the totals.',
    steps: [
      { t: 'Cells hold values or formulas', x: 'B2 holds a plain number. D2 holds the recipe =B2*C2*(1+$F$2): price times quantity plus tax. The grid shows the result, the formula bar shows the recipe, and each cell it reads is outlined in a matching colour.' },
      { t: 'Formulas form a dependency graph', x: 'Each reference is an arrow from the cell being read to the formula reading it. Inputs sit on the left, line totals in the middle, the grand total on the right, and no arrow ever loops back.' },
      { t: 'Change one input, recalc what depends on it', x: 'Move a slider and the engine follows arrows forward from that one cell, recalculating each formula after its inputs. Cells off the path are not touched at all.' },
      { t: 'Copying moves relative references', x: 'Copy D2 down and every plain reference shifts by the same number of rows: B2 becomes B3, then B4. That is right for price and quantity, which sit on the same row as the total.' },
      { t: 'A $ pins a reference in place', x: 'The dollar signs in $F$2 lock its column and row, so it does not move when copied. All three totals keep pointing at the one tax rate.' },
    ],
    brk: { label: 'copy without the $ signs', x: 'Without dollars, F2 drifts to F3 and F4 as the formula is copied down. Those cells are empty, and an empty cell counts as 0, so Ink and Paper are totalled with no tax. No error appears: the sheet is quietly wrong.' },
    mount(ctx) {
      let price = 2, rate = 20, hot = 'B2', glow = 1, fresh = false;
      ctx.slider('Pens price (B2)', 1, 9, 2, (v) => { price = v; fresh = true; ripple('B2'); });
      ctx.slider('Tax rate (F2)', 0, 30, 20, (v) => { rate = v; fresh = true; ripple('F2'); }, { step: 5, fmt: (v) => v + '%' });
      const ripple = (c) => { hot = c; glow = 0; ctx.tween(1400, (t) => { glow = t; paint(); }); };
      const RC = { B: NX.PALETTE[1], C: NX.PALETTE[3], F: NX.PALETTE[4] };
      function model(br) {
        const V = { B2: price, C2: 10, B3: 5, C3: 4, B4: 3, C4: 6, F2: rate / 100 }, F = {};
        [2, 3, 4].forEach((r) => { const tr = br ? 'F' + r : 'F2'; F['D' + r] = [`B${r}`, `C${r}`, tr]; V['D' + r] = V[`B${r}`] * V[`C${r}`] * (1 + (V[tr] || 0)); });
        F.D5 = ['D2', 'D3', 'D4']; V.D5 = V.D2 + V.D3 + V.D4;
        return { V, F };
      }
      const deps = (F, c) => { const out = []; let fr = [c]; while (fr.length) { const nx = Object.keys(F).filter((d) => !out.includes(d) && F[d].some((x) => fr.includes(x))); out.push(...nx); fr = nx; } return out; };
      const parts = (r, br) => ['=', { t: `B${r}`, c: RC.B }, '*', { t: `C${r}`, c: RC.C }, '*(1+', { t: br ? `F${r}` : '$F$2', c: RC.F }, ')'];
      function paint() {
        const W = ctx.w, wide = W >= NX.WIDE, pad = wide ? 24 : 14, s = ctx.step, br = ctx.broken, M = model(br), G = model(false), V = M.V;
        const sel = s >= 3 || br ? 3 : 2, order = deps(M.F, hot), showR = s === 2 || fresh;
        const litAt = (id) => showR && order.includes(id) && glow >= (order.indexOf(id) + 1) / (order.length + 1);
        const base = [30, 90, 70, 60, 92, 26, 70], gw = wide ? 438 : W - 2 * pad, cw = base.map((v) => (v * gw) / 438), cx = [pad];
        cw.forEach((w, i) => cx.push(cx[i] + w));
        let o = NX.sheet(pad, 14, gw, 36, { r: 8, shadow: false, stroke: LN }) + L(pad + 16, 37, 'fx', { size: 15, fill: MU, font: 'd', halo: false }) + mono(pad + 36, 37, `D${sel}`, { size: 14, fill: MU }) + rich(pad + 70, 37, parts(sel, br), { size: wide ? 15 : 14 });
        /* the grid */
        const gy = 62, hh = 24, rh = wide ? 34 : 30, COLS = ['', 'A', 'B', 'C', 'D', 'E', 'F'];
        const TXT = { A1: 'Item', B1: 'Price', C1: 'Qty', D1: 'Total', F1: 'Tax', A2: 'Pens', A3: 'Ink', A4: 'Paper', A5: 'Sum' };
        const cellXY = (id) => { const c = COLS.indexOf(id[0]), r = +id.slice(1); return { x: cx[c], y: gy + hh + (r - 1) * rh, w: cw[c] }; };
        COLS.forEach((c, i) => { o += rect(cx[i], gy, cw[i], hh, 'var(--tint)', CELL) + (c ? L(cx[i] + cw[i] / 2, gy + 17, c, { ...NOTE, anchor: 'middle' }) : ''); });
        for (let r = 1; r <= 5; r++) {
          const y = gy + hh + (r - 1) * rh;
          o += rect(cx[0], y, cw[0], rh, 'var(--tint)', CELL) + L(cx[0] + cw[0] / 2, y + rh / 2 + 5, String(r), { ...NOTE, anchor: 'middle' });
          for (let c = 1; c <= 6; c++) {
            const id = COLS[c] + r, isF = !!M.F[id], lit = litAt(id) || (showR && id === hot);
            const txt = TXT[id] || (id === 'F2' ? rate + '%' : V[id] == null || id[0] === 'F' ? '' : id[0] === 'D' ? V[id].toFixed(2) : String(V[id]));
            const wrong = br && (id === 'D3' || id === 'D4' || id === 'D5') && Math.abs(V[id] - G.V[id]) > 1e-9;
            o += rect(cx[c], y, cw[c], rh, lit ? tint(AMB, id === hot ? 70 : 45) : isF ? tint(ctx.color, 14) : SH, CELL);
            if (txt) o += L(typeof V[id] === 'number' || id === 'F2' ? cx[c] + cw[c] - 7 : cx[c] + 7, y + rh / 2 + 5, txt, { anchor: typeof V[id] === 'number' || id === 'F2' ? 'end' : 'start', ...N13, weight: r === 1 || r === 5 ? 800 : 600, fill: wrong ? 'var(--red)' : r === 1 ? MU : 'var(--ink)' });
          }
        }
        M.F[`D${sel}`].forEach((id) => { const q = cellXY(id), empty = V[id] == null; o += rect(q.x + 2, q.y + 2, q.w - 4, rh - 4, 'none', { r: 3, stroke: RC[id[0]], sw: 2.5, dash: empty ? '5 4' : null }); if (empty) o += L(q.x + q.w / 2, q.y + rh / 2 + 5, '0', { size: 13, fill: 'var(--red)', halo: false }); });
        { const q = cellXY(`D${sel}`); o += rect(q.x + 1, q.y + 1, q.w - 2, rh - 2, 'none', { r: 2, stroke: 'var(--ink)', sw: 3 }); }
        if (s >= 3 || br) {
          const q = cellXY('D2'); o += NX.arrow(q.x + q.w + 4, q.y + rh / 2, q.x + q.w + 4, q.y + rh * 2.5, { color: MU, curve: -14, width: 2, head: 8 });
        }
        let ly = gy + hh + 5 * rh + 16;
        if (s >= 3 || br) {
          o += L(pad, ly + 12, 'D2 copied down to D3 and D4:', NOTE);
          [2, 3, 4].forEach((r, i) => {
            const y = ly + 38 + i * 26, fz = wide ? 15 : 14;
            o += mono(pad, y, `D${r}`, { size: 13, fill: MU }) + rich(pad + 32, y, parts(r, br), { size: fz });
            if (wide) o += L(pad + 32 + mw('=B2*C2*(1+$F$2)', fz) + 14, y, r === 2 ? 'the original' : br ? `F${r} is empty, so tax = 0` : s >= 4 ? `rows +${r - 2}, $F$2 stays pinned` : `B and C moved down ${r - 2}`, { ...N13, anchor: 'start', fill: br && r > 2 ? 'var(--red)' : MU });
          });
          ly += 38 + 3 * 26;
        }
        /* the dependency graph */
        let H = ly + 6;
        if (s >= 1 || br) {
          const ins = ['B2', 'C2', 'B3', 'C3', 'B4', 'C4', 'F2'].concat(br ? ['F3', 'F4'] : []), mids = ['D2', 'D3', 'D4'], P = {};
          const val = (id) => (V[id] == null ? (wide ? 'empty' : '–') : id === 'F2' ? rate + '%' : id[0] === 'D' ? V[id].toFixed(2) : String(V[id]));
          if (wide) {
            const gx = pad + gw + 64, nw = 96, colX = [gx, gx + (W - pad - gx - nw) / 2, W - pad - nw], y0 = 44;
            ins.forEach((id, i) => (P[id] = { x: colX[0], y: y0 + i * 36, w: nw, h: 28 }));
            mids.forEach((id, i) => (P[id] = { x: colX[1], y: y0 + 36 * (2 * i + 0.5), w: nw, h: 28 }));
            P.D5 = { x: colX[2], y: y0 + 36 * 2.5, w: nw, h: 28 };
            ['inputs', 'line totals', 'grand total'].forEach((t, i) => { o += L(colX[i] + nw / 2, 30, t, { ...NOTE, anchor: 'middle' }); });
            H = Math.max(H, y0 + ins.length * 36 + 6);
          } else {
            const gy0 = ly + 26, k = ins.length, nw = Math.min(48, (W - 2 * pad - (k - 1) * 4) / k);
            ins.forEach((id, i) => (P[id] = { x: pad + i * (nw + 4), y: gy0, w: nw, h: 42, two: 1 }));
            mids.forEach((id, i) => (P[id] = { x: pad + ((W - 2 * pad) * (i + 0.5)) / 3 - 42, y: gy0 + 84, w: 84, h: 28 }));
            P.D5 = { x: W / 2 - 50, y: gy0 + 148, w: 100, h: 28 };
            o += L(pad, gy0 - 10, 'dependency graph', NOTE);
            H = gy0 + 190;
          }
          Object.keys(M.F).forEach((d) => M.F[d].forEach((x) => {
            const a = P[x], b = P[d], on = showR && (x === hot || order.includes(x)) && litAt(d), empty = V[x] == null;
            const [x1, y1, x2, y2] = wide ? [a.x + a.w, a.y + a.h / 2, b.x - 3, b.y + b.h / 2] : [a.x + a.w / 2, a.y + a.h, b.x + b.w / 2, b.y - 3];
            o += NX.arrow(x1, y1, x2, y2, { color: empty ? RED : on ? ctx.color : LN, width: on ? 3 : 2, head: 8, dash: empty ? '5 4' : null });
          }));
          Object.keys(P).forEach((id) => {
            const p = P[id], empty = V[id] == null, isF = !!M.F[id], lit = showR && (litAt(id) || id === hot), wrong = br && /D[345]/.test(id) && Math.abs(V[id] - G.V[id]) > 1e-9;
            o += empty ? rect(p.x, p.y, p.w, p.h, tint(RED, 10), { r: 7, stroke: RED, dash: '5 4', sw: 2 }) : NX.sheet(p.x, p.y, p.w, p.h, { fill: lit ? tint(AMB, id === hot ? 75 : 50) : isF ? tint(ctx.color, 24) : SH, stroke: LN, r: 7 });
            const ink = empty || wrong ? 'var(--red)' : 'var(--ink)';
            if (p.two) o += L(p.x + p.w / 2, p.y + 17, id, { ...N13, fill: ink }) + L(p.x + p.w / 2, p.y + 35, val(id), { ...N13, weight: 600, fill: ink });
            else o += mono(p.x + 8, p.y + 19, id, { size: 13, weight: 800, fill: ink }) + mono(p.x + p.w - 8, p.y + 19, val(id), { size: 13, anchor: 'end', fill: ink });
          });
        }
        ctx.setH(H + 10);
        ctx.draw(o);
        const f2 = (v) => v.toFixed(2);
        if (br) ctx.say(`D3 reads F3 and D4 reads F4. Both are empty, so they add no tax: grand total ${f2(V.D5)} instead of ${f2(G.V.D5)}${rate ? '' : ' (equal only because the rate is 0%)'}, with no error shown.`);
        else if (s === 0) ctx.say(`D2 = ${price} × 10 × (1 + ${rate}%) = ${f2(V.D2)}. Move a slider and every total that depends on it updates.`);
        else if (s === 1) ctx.say(`${Object.values(M.F).reduce((a, r) => a + r.length, 0)} arrows: 3 into each line total and 3 into D5. Grand total ${f2(V.D5)}.`);
        else if (s === 2) ctx.say(`${hot} changed, so ${order.join(' then ')} recalculated: ${order.length} of 4 formulas. Grand total ${f2(V.D5)}.`);
        else if (s === 3) ctx.say(`Copied down, D3 reads B3 and C3: 5 × 4 × (1 + ${rate}%) = ${f2(V.D3)}.`);
        else ctx.say(`All three totals read $F$2 = ${rate}%. Grand total ${f2(V.D5)}.`);
      }
      return { render: paint, onStep(i) { fresh = false; if (i === 2) ripple(hot); else glow = 1; }, onBreak() { fresh = false; } };
    },
  });

  /* ======================= auto.office ======================= */
  NX.register({
    id: 'auto.office',
    title: 'How a macro drives the office object model',
    hook: 'The application is a filing cabinet: drawers are workbooks, folders are sheets, pages are ranges of cells. A macro is a note saying which drawer, folder and page to open, then what to write there.',
    steps: [
      { t: 'Everything you click is an object', x: 'The app holds workbooks, a workbook holds sheets, a sheet holds ranges of cells. Each object has properties you can read or set, such as Value or Fill: the same things the menus change.' },
      { t: 'Dots walk down the tree', x: 'app.Workbooks("sales") opens one drawer and .Sheets("Jan") one folder inside it. Each dot steps one level down, and the lit path shows where the macro is standing.' },
      { t: 'A loop visits every cell in a range', x: 'for c in sheet.Range("A2:A10") hands the loop one cell object at a time. Reading c.Value and setting c.Fill flags every order over 100, exactly as if you clicked each cell.' },
      { t: 'The recorder writes what you clicked', x: 'A recorded macro saves your exact clicks, including the exact range A2:A10. It works today. It knows nothing about next week, when the sheet has more rows.' },
      { t: 'Find the edge at run time', x: 'Range("A1").End(DOWN) is the object-model version of pressing Ctrl and Down: it finds the last filled row while the macro runs. The range now grows with the data.' },
    ],
    brk: { label: 'keep the recorded range A2:A10', x: 'Four new orders land in rows 11 to 14. The recorded range still stops at row 10, so the loop never visits them: big orders go unflagged and nothing reports an error.' },
    mount(ctx) {
      const A = [80, 140, 95, 210, 60, 130, 75, 115, 90], NEW = [150, 70, 180, 105];
      const WHO = ['Avo', 'Brin', 'Cato', 'Dune', 'Elm', 'Fyr', 'Gale', 'Hask', 'Iver', 'Juno', 'Kite', 'Lark', 'Moss'];
      let added = false, prog = 1;
      const ab = ctx.button('Add 4 new orders', () => { added = !added; play(); }, { pressed: false });
      ctx.button('Run macro', () => play(), { primary: true });
      const play = () => { prog = 0; ctx.tween(2600, (t) => { prog = t; paint(); }); };
      function sim() {
        const s = ctx.step, br = ctx.broken, dyn = s >= 4 && !br, data = added ? A.concat(NEW) : A.slice(), last = data.length + 1;
        const code = ['book = app.Workbooks("sales")', 'sheet = book.Sheets("Jan")'].concat(dyn ? ['last = sheet.Range("A1").End(DOWN).Row', 'for c in sheet.Range(f"A2:A{last}"):'] : ['for c in sheet.Range("A2:A10"):'], ['    if c.Value > 100:', '        c.Fill = YELLOW']);
        const end = dyn ? last : 10, li = code.length - 3, ev = [];
        if (s >= 1 || br) ev.push({ ln: 0, d: 1 }, { ln: 1, d: 2 });
        if (s >= 2 || br) {
          if (dyn) ev.push({ ln: 2, d: 3 });
          ev.push({ ln: li, d: 3 });
          for (let r = 2; r <= end; r++) { const v = data[r - 2]; if (v == null) continue; ev.push({ ln: li + 1, d: 4, r }); if (v > 100) ev.push({ ln: li + 2, d: 4, r, flag: 1 }); }
        }
        return { code, data, end, ev, dyn, li, last };
      }
      function paint() {
        const W = ctx.w, wide = W >= NX.WIDE, pad = wide ? 24 : 14, s = ctx.step, br = ctx.broken, R = sim();
        ab.setAttribute('aria-pressed', String(added)); ab.textContent = added ? 'Remove new orders' : 'Add 4 new orders';
        const k = prog >= 1 ? R.ev.length : Math.floor(prog * R.ev.length), done = R.ev.slice(0, k), e = done[done.length - 1];
        const flagged = new Set(done.filter((x) => x.flag).map((x) => x.r)), visited = new Set(done.filter((x) => x.r).map((x) => x.r));
        const depth = e ? e.d : s === 0 ? 4 : 0, curR = e && e.r ? e.r : 3, curLn = e ? e.ln : -1;
        let o = '';
        /* code card */
        const lh = wide ? 27 : 23, fz = wide ? 14 : 13, cX = wide ? pad + 262 : pad, cW = wide ? W - pad - 264 - 74 - cX : W - 2 * pad, cH = 40 + R.code.length * lh + 8;
        o += NX.sheet(cX, 14, cW, cH, { r: 10 }) + mono(cX + 12, 36, R.dyn ? 'flag_big_orders (refactored)' : s >= 2 || br ? 'flag_big_orders (recorded)' : 'flag_big_orders', { size: 13, fill: MU });
        R.code.forEach((t, i) => {
          const y = 48 + i * lh, on = s >= 2 || br || (s === 1 && i < 2);
          if (i === curLn) o += rect(cX + 6, y, cW - 12, lh - 1, tint(ctx.color, 30), { r: 5 });
          const hard = !R.dyn && t.includes('"A2:A10"') && (br || added);
          o += hard ? rich(cX + 12, y + lh / 2 + 5, [t.slice(0, t.indexOf('"A2')), { t: '"A2:A10"', c: RED }, t.slice(t.indexOf('"A2') + 8)], { size: fz }) : mono(cX + 12, y + lh / 2 + 5, t, { size: fz, fill: on ? 'var(--ink)' : MU });
        });
        /* object tree */
        const tTop = wide ? 18 : 14 + cH + 18, step = wide ? 62 : 52, nh = wide ? 36 : 32, tW = wide ? 230 : Math.min(150, W - 2 * pad - 176);
        const labels = ['Application', 'Workbook "sales"', 'Sheet "Jan"', `Range "A2:A${R.end}"`, `Cell A${curR}`];
        labels.forEach((lb, d) => {
          const x = pad + (wide ? d * 8 : 0), w = tW - (wide ? d * 8 : 0), y = tTop + d * step, on = d <= depth;
          if (d) o += seg(x + 12, y - step + nh, x + 12, y, on ? ctx.color : LN, 3);
          if (d === 1 || d === 2) o += NX.sheet(x + 8, y - 6, w, nh, { fill: 'var(--tint)', stroke: LN, op: 0.7 });
          o += NX.box(x, y, w, nh, lb, { fill: on ? (d === depth ? ctx.color : tint(ctx.color, 28)) : SH, size: wide ? 14 : 13, stroke: LN });
        });
        const v = R.data[curR - 2], py = tTop + 4 * step + nh + 10;
        if (depth >= 4 && v != null) {
          o += pill(pad + (wide ? 32 : 0), py, `.Value = ${v}`, { font: 'm', size: 13, h: 26 });
          o += pill(pad + (wide ? 32 : 0), py + 32, `.Fill = ${flagged.has(curR) ? 'YELLOW' : 'none'}`, { font: 'm', size: 13, h: 26, fill: flagged.has(curR) ? '#ffcd57' : undefined });
        }
        /* the sheet */
        const cols = wide ? [34, 100, 110] : [24, 64, 72], gX = W - pad - cols.reduce((a, b) => a + b, 0), gY = wide ? 16 : tTop, rh = 22, rows = R.data.length + 1;
        const gx = [gX, gX + cols[0], gX + cols[0] + cols[1]];
        ['', 'A', 'B'].forEach((c, i) => { o += rect(gx[i], gY, cols[i], rh, 'var(--tint)', CELL) + (c ? L(gx[i] + cols[i] / 2, gY + 16, c, { ...NOTE, anchor: 'middle' }) : ''); });
        for (let r = 1; r <= rows; r++) {
          const y = gY + r * rh, val = R.data[r - 2], fl = flagged.has(r), missed = r > R.end && val != null;
          o += rect(gx[0], y, cols[0], rh, 'var(--tint)', CELL) + L(gx[0] + cols[0] / 2, y + 16, String(r), { ...NOTE, anchor: 'middle' });
          o += rect(gx[1], y, cols[1], rh, fl ? '#ffcd57' : visited.has(r) ? tint(ctx.color, 16) : SH, CELL) + rect(gx[2], y, cols[2], rh, SH, CELL);
          o += L(r === 1 ? gx[1] + 7 : gx[1] + cols[1] - 7, y + 16, r === 1 ? 'Amount' : String(val), { anchor: r === 1 ? 'start' : 'end', ...N13, weight: r === 1 || fl ? 800 : 600, fill: fl ? '#2b2420' : r === 1 ? MU : missed && val > 100 ? 'var(--red)' : 'var(--ink)' });
          o += L(gx[2] + 7, y + 16, r === 1 ? 'Client' : WHO[r - 2], { ...N13, anchor: 'start', fill: r === 1 ? MU : 'var(--ink)' });
          if (missed && val > 100) o += rect(gx[1] + 2, y + 2, cols[1] - 4, rh - 4, 'none', { r: 3, stroke: RED, sw: 2, dash: '4 3' });
          if (r === curR && ((e && e.r) || (s === 0 && !br))) o += rect(gx[1] + 1, y + 1, cols[1] - 2, rh - 2, 'none', { r: 2, stroke: 'var(--ink)', sw: 3 });
        }
        if (s >= 2 || br) {
          const y1 = gY + 2 * rh, y2 = gY + (Math.min(R.end, rows) + 1) * rh;
          o += rect(gx[1] - 3, y1 - 3, cols[1] + 6, y2 - y1 + 6, 'none', { r: 5, stroke: ctx.color, sw: 3.5 });
          if (wide) o += mono(gX - 10, (y1 + y2) / 2 + 5, `A2:A${R.end}`, { size: 13, anchor: 'end', fill: ctx.color, weight: 800 });
          const miss = R.data.slice(R.end - 1).length;
          if (miss > 0 && R.end < rows) o += NX.crack(gx[2] + cols[2] - 16, gY + (R.end + 1) * rh + (miss * rh) / 2, 0.6);
        }
        ctx.setH(Math.max(14 + cH + 16, gY + (rows + 1) * rh + 16, depth >= 4 ? py + 72 : tTop + 4 * step + nh + 16));
        ctx.draw(o);
        const missBig = R.data.map((x, i) => [x, i + 2]).filter(([x, r]) => r > R.end && x > 100);
        if (e && k < R.ev.length) ctx.say(`Line ${e.ln + 1}: ${R.code[e.ln].trim()}${e.r ? `  (cell A${e.r} = ${R.data[e.r - 2]})` : ''}`);
        else if (s === 0 && !br) ctx.say(`Cell A3 is an object: Value = ${R.data[1]}, Fill = none. Its parent is Sheet "Jan" in Workbook "sales".`);
        else if (s === 1 && !br) ctx.say('Walked app → Workbook "sales" → Sheet "Jan". No cell has been touched yet.');
        else if (missBig.length || (!R.dyn && added)) ctx.say(`The range stops at row 10, so rows 11 to ${rows} were never visited: ${missBig.length} order${missBig.length === 1 ? '' : 's'} over 100 (${missBig.map((m) => m[0]).join(', ')}) went unflagged, and no error appeared.`);
        else if (R.dyn) ctx.say(`End(DOWN) found row ${R.last}, so the loop visited ${visited.size} cells and flagged ${flagged.size} orders over 100.`);
        else ctx.say(`Visited ${visited.size} cells in A2:A${R.end} and flagged ${flagged.size} orders over 100.`);
      }
      return { render: paint, onStep(i) { if (i === 4) added = true; play(); }, onBreak(b) { if (b) added = true; play(); } };
    },
  });

  /* ======================= auto.reports ======================= */
  NX.register({
    id: 'auto.reports',
    title: 'How a pivot table groups, totals and averages',
    hook: 'A sorting desk with labelled trays: drop a field on the Rows tray and every order slides onto the pile for its value; the Values tray tells the clerk what to work out for each pile.',
    steps: [
      { t: 'Start from flat rows', x: 'The source is a plain list, one row per order, with a region, a product and an amount. The pivot only reads it; it never edits these rows.' },
      { t: 'Rows: one pile per value', x: 'Drop region on Rows and every order joins the pile for its region. The pivot shows one line per pile, which is exactly what GROUP BY region does in SQL.' },
      { t: 'Values: what to work out per pile', x: 'Drop amount on Values with Sum and each pile is added up. Count, Sum and Average are aggregate functions, the same ones you would write in a SELECT list.' },
      { t: 'Columns: split each pile again', x: 'Drop product on Columns and each region pile splits into Tea and Coffee. Two fields in the GROUP BY give a grid; the Total row and column are the one-field groupings.' },
      { t: 'Averages: every order gets one vote', x: 'The true overall average is the total divided by the number of orders, so each order counts once. On the beam each pile weighs as many orders as it holds, and it balances at the real mean.' },
    ],
    brk: { label: 'average the region averages', x: 'Averaging the three region averages gives each region one equal vote, so South\'s 2 big orders count as much as North\'s 6 small ones. The number looks plausible and is wrong: an average of averages hiding in a summary report.' },
    mount(ctx) {
      const D = [['North', 'Tea', 20], ['South', 'Coffee', 120], ['North', 'Tea', 30], ['East', 'Tea', 60], ['North', 'Coffee', 40], ['East', 'Coffee', 40], ['North', 'Tea', 10], ['South', 'Tea', 90], ['North', 'Coffee', 20], ['East', 'Coffee', 50], ['North', 'Tea', 30]];
      const FIELDS = ['region', 'product'], VALS = [['North', 'South', 'East'], ['Tea', 'Coffee']], AGN = ['Count', 'Sum', 'Average'], SQLA = ['COUNT(*)', 'SUM(amount)', 'AVG(amount)'];
      const GC = { North: NX.PALETTE[1], South: NX.PALETTE[0], East: NX.PALETTE[3], Tea: NX.PALETTE[2], Coffee: NX.PALETTE[5] };
      const AG = [(xs) => xs.length, (xs) => xs.reduce((a, b) => a + b, 0), (xs) => xs.reduce((a, b) => a + b, 0) / xs.length];
      let rf = 0, agg = -1;
      const rb = ctx.button('Rows: region', () => { rf = 1 - rf; ctx.redraw(); });
      const abs = AGN.map((a, i) => ctx.button(a, () => { agg = i; ctx.redraw(); }, { pressed: false }));
      function paint() {
        const W = ctx.w, wide = W >= NX.WIDE, pad = wide ? 24 : 14, s = ctx.step, br = ctx.broken, ag = br ? 2 : agg >= 0 ? agg : [1, 0, 1, 1, 2][s];
        rb.textContent = `Rows: ${FIELDS[rf]}`; abs.forEach((b, i) => b.setAttribute('aria-pressed', String(i === ag && (s >= 1 || br))));
        const grouped = s >= 1 || br, cf = s >= 3 || br ? 1 - rf : -1, rows = grouped ? VALS[rf] : [], cols = cf >= 0 ? VALS[cf] : [];
        const pick = (r, c) => D.filter((d) => (r == null || d[rf] === r) && (c == null || d[cf] === c)).map((d) => d[2]);
        const val = (r, c) => { const xs = pick(r, c); return xs.length ? AG[ag](xs) : null; };
        const avgOf = (xs) => xs.reduce((a, b) => a + b, 0) / xs.length;
        const totRow = (c) => (br ? avgOf(rows.map((r) => val(r, c)).filter((v) => v != null)) : val(null, c));
        let o = '';
        /* source rows */
        let srcB;
        o += L(pad, 26, 'orders: source data, read-only', NOTE);
        if (wide) {
          const cw = [34, 90, 92, 74], x = [pad]; cw.forEach((w, i) => x.push(x[i] + w)); const rh = 25, y0 = 38;
          ['#', 'region', 'product', 'amount'].forEach((h, i) => { o += rect(x[i], y0, cw[i], rh, 'var(--tint)', CELL) + L(x[i] + 8, y0 + 17, h, { ...N13, anchor: 'start', fill: MU }); });
          D.forEach((d, j) => {
            const y = y0 + (j + 1) * rh;
            [String(j + 1), d[0], d[1], String(d[2])].forEach((t, i) => { o += rect(x[i], y, cw[i], rh, SH, CELL) + L(i === 3 ? x[i] + cw[i] - 8 : x[i] + 8, y + 17, t, { anchor: i === 3 ? 'end' : 'start', ...N13, weight: 600, fill: i ? 'var(--ink)' : MU }); });
            if (grouped) o += rect(x[0] - 7, y + 3, 5, rh - 6, GC[d[rf]], { r: 2 });
          });
          srcB = y0 + 12 * rh;
        } else {
          const cw = (W - 2 * pad - 8) / 2, rh = 25;
          D.forEach((d, j) => { const x = pad + (j % 2) * (cw + 8), y = 36 + Math.floor(j / 2) * rh; o += NX.sheet(x, y, cw, rh - 4, { fill: grouped ? tint(GC[d[rf]], 26) : SH, stroke: LN, r: 5, shadow: false }) + L(x + 8, y + 15, `${d[0]} ${d[1]}`, { ...N13, anchor: 'start', weight: 600 }) + L(x + cw - 8, y + 15, String(d[2]), { anchor: 'end', ...N13 }); });
          srcB = 36 + 6 * rh;
        }
        /* trays */
        const px = wide ? pad + 330 : pad, pRight = W - pad, ty = wide ? 40 : srcB + 26, trW = (pRight - px - 2 * (wide ? 14 : 8)) / 3;
        [['Rows', grouped ? FIELDS[rf] : ''], ['Columns', cf >= 0 ? FIELDS[cf] : ''], ['Values', grouped ? (wide ? `${AGN[ag]} of amount` : AGN[ag]) : '']].forEach(([t, v], i) => {
          const x = px + i * (trW + (wide ? 14 : 8));
          o += NX.zone(x, ty, trW, 36, t, { size: 13 });
          if (v) o += pill(x + trW / 2, ty + 5, v, { mid: 1, size: 13, h: 26, fill: i === 2 ? ctx.color : SH });
        });
        /* pivot table */
        const pY = ty + 52, prh = wide ? 30 : 26, lc = wide ? 100 : 82, dc = wide ? 92 : (pRight - px - lc) / (cols.length ? cols.length + 1 : 1.6);
        const head = [grouped ? FIELDS[rf] : ''].concat(cols.length ? cols.concat('Total') : grouped ? [AGN[ag]] : []);
        const body = rows.map((r) => [r].concat(cols.length ? cols.map((c) => val(r, c)).concat(val(r, null)) : [val(r, null)]));
        if (grouped) body.push(['Total'].concat(cols.length ? cols.map((c) => totRow(c)).concat(totRow(null)) : [totRow(null)]));
        const cellW = (i) => (i ? dc : lc);
        if (grouped) {
          [head].concat(body).forEach((row, j) => {
            let x = px; const y = pY + j * prh, isTot = j === body.length;
            row.forEach((t, i) => {
              const bad = br && isTot && i > 0, w = cellW(i);
              o += rect(x, y, w, prh, j === 0 || i === 0 ? 'var(--tint)' : bad ? tint(RED, 16) : isTot ? tint(ctx.color, 20) : SH, CELL);
              const txt = t == null ? '–' : typeof t === 'number' ? fmt(t) : t;
              o += L(i && j ? x + w - 8 : x + 8, y + prh / 2 + 5, txt, { anchor: i && j ? 'end' : 'start', ...N13, weight: isTot || j === 0 ? 800 : 600, fill: bad ? 'var(--red)' : j === 0 ? MU : 'var(--ink)' });
              if (i === 0 && j > 0 && !isTot) o += rect(x + 2, y + 4, 4, prh - 8, GC[t], { r: 2 });
              x += w;
            });
          });
        } else {
          o += NX.para(px + 4, pY + 24, 'Drop a field on Rows to start grouping. Until then the pivot is empty and the source is just a list.', wide ? 60 : 44, { anchor: 'start', size: 14, fill: MU, halo: false, lh: 20 });
        }
        const pBottom = pY + (grouped ? body.length + 1 : 3) * prh;
        /* SQL */
        const rfN = FIELDS[rf], cfN = cf >= 0 ? FIELDS[cf] : null;
        const sql = !grouped ? ['SELECT *', 'FROM orders;'] : [`SELECT ${rfN},${cfN ? ` ${cfN},` : ''}`, `       ${SQLA[ag]}`, 'FROM orders', `GROUP BY ${rfN}${cfN ? `, ${cfN}` : ''};`];
        const sqlSide = wide && W >= 1040; /* the SQL card sits beside the pivot only when its lines fit */
        const sX = sqlSide ? px + lc + 3 * 92 + 28 : px, sY = sqlSide ? pY : pBottom + 14, sW = pRight - sX, slh = wide ? 24 : 19;
        o += NX.sheet(sX, sY, sW, 22 + sql.length * slh + 6, { r: 8, fill: 'var(--tint)' }) + L(sX + 10, sY + 18, 'same thing in SQL', NOTE);
        sql.forEach((l, i) => { o += mono(sX + 10, sY + 22 + (i + 1) * slh - 4, l, { size: wide ? 14 : 13 }); });
        let H = Math.max(wide ? srcB + 14 : 0, pBottom + 14, sY + 30 + sql.length * slh + 10);
        /* the balance beam for averages */
        if (s >= 4 || br) {
          const groups = rows.map((r) => ({ r, xs: pick(r, null) })).filter((g) => g.xs.length), avgs = groups.map((g) => avgOf(g.xs));
          const mean = avgOf(D.map((d) => d[2])), wrong = avgOf(avgs), piv = br ? wrong : mean;
          const bx = wide ? px : pad, bW = (wide ? pRight : W - pad) - bx, by = (wide ? Math.max(pBottom, sY + 30 + sql.length * slh + 6) : sY + 30 + sql.length * slh + 6) + 94, maxV = 130, X = (v) => bx + 12 + (v / maxV) * (bW - 24);
          const tq = groups.reduce((a, g, i) => a + g.xs.length * (avgs[i] - piv), 0), ang = NX.clamp(tq / 30, -7, 7);
          let g = rect(X(0) - 6, by - 4, X(maxV) - X(0) + 12, 7, 'var(--kraft)', { r: 3 });
          const placed = [];
          groups.map((gr, i) => ({ gr, i, x: X(avgs[i]) })).sort((a, b) => a.x - b.x).forEach(({ gr, i, x }) => {
            gr.xs.forEach((_, q) => { g += rect(x - 6, by - 6 - (q + 1) * 10, 12, 9, GC[gr.r], { r: 2 }); });
            const t = `${gr.r} ${fmt(avgs[i])}`, w = sw(t, 13);
            let yy = by - 14 - gr.xs.length * 10;
            while (placed.some((p) => x - w / 2 < p.r + 6 && x + w / 2 > p.l - 6 && Math.abs(p.y - yy) < 17)) yy -= 18;
            placed.push({ l: x - w / 2, r: x + w / 2, y: yy });
            g += L(x, yy, t, { size: 13, fill: 'var(--ink)' });
          });
          o += `<g transform="rotate(${r1(ang)} ${r1(X(piv))} ${by})">${g}</g>`;
          o += seg(bx, by + 24, bx + bW, by + 24, LN, 2);
          for (let v = 0; v <= 120; v += 20) o += seg(X(v), by + 24, X(v), by + 29, MU, 1.5) + L(X(v), by + 43, String(v), { ...NOTE, anchor: 'middle', weight: 600 });
          const tri = (x, col, dash) => `<polygon points="${r1(x)},${by + 3} ${r1(x - 12)},${by + 24} ${r1(x + 12)},${by + 24}" fill="${dash ? 'none' : col}" stroke="${col}" stroke-width="2"${dash ? ' stroke-dasharray="4 3"' : ''}/>`;
          o += tri(X(mean), GRN, br);
          if (br) o += tri(X(wrong), RED) + NX.crack(X(wrong) + 26, by - 30, 0.6);
          const lab = (x, t, col, left) => L(left ? x - 4 : x + 4, by + 64, t, { anchor: left ? 'end' : 'start', size: 13, fill: col });
          const mL = mean <= wrong;
          o += lab(X(mean), `true mean ${fmt(mean)}`, 'var(--good)', mL);
          if (br) o += lab(X(wrong), `average of averages ${fmt(wrong)}`, 'var(--red)', !mL);
          H = by + 76;
        }
        ctx.setH(H);
        ctx.draw(o);
        const list = (c) => rows.map((r) => `${r} ${fmt(val(r, c))}`).join(', ');
        const mean = avgOf(D.map((d) => d[2])), sum = AG[1](D.map((d) => d[2]));
        if (br) { const av = rows.map((r) => avgOf(pick(r, null))); ctx.say(`Average of the ${rows.length} ${rfN} averages (${av.map(fmt).join(', ')}) = ${fmt(avgOf(av))}, but the ${D.length} orders average ${fmt(mean)}: ${rows.map((r) => `${pick(r, null).length}`).join(', ')} orders all got one equal vote.`); }
        else if (s === 0) ctx.say(`${D.length} orders, ${sum} in total. Nothing is grouped yet.`);
        else if (s === 1 || s === 2) ctx.say(`GROUP BY ${rfN} with ${SQLA[ag]}: ${list(null)}. Total ${fmt(totRow(null))}.`);
        else if (s === 3) ctx.say(`GROUP BY ${rfN}, ${cfN} gives ${rows.length} × ${cols.length} = ${rows.length * cols.length} cells, from the same ${D.length} untouched source rows.`);
        else ctx.say(`Overall ${AGN[ag].toLowerCase()}: ${ag === 2 ? `${sum} / ${D.length} = ${fmt(mean)}` : fmt(totRow(null))}. ${rows.map((r) => `${r} ${fmt(avgOf(pick(r, null)))} (${pick(r, null).length} orders)`).join(', ')}.`);
      }
      return { render: paint, onStep() { agg = -1; } };
    },
  });

  /* ======================= auto.debug ======================= */
  NX.register({
    id: 'auto.debug',
    title: 'How to corner a bug: one change, then bisect',
    hook: 'A detective\'s corkboard: every clue is pinned in a notebook, one suspect is tested at a time, and the history of commits is a row of doors you halve until the culprit has nowhere left to hide.',
    steps: [
      { t: 'Reproduce it on demand', x: 'Before touching code, make the bug happen on purpose. The checkout test for a guest cart returns 108 instead of 120, three runs out of three. A bug you can trigger is a bug you can study.' },
      { t: 'One hypothesis, one change', x: 'Guess a cause, change exactly one thing, rerun the same test. Rounding was not it: still 108. Forcing the guest flag off gave 120. Each result points at one cause because only one thing moved.' },
      { t: 'When did it start? Line up the commits', x: 'The last release passed and today\'s code fails, so every commit in between is a suspect. Testing them one by one could take as many runs as there are commits.' },
      { t: 'Test the middle, discard half', x: 'git bisect checks out the middle suspect and you run the test. Good means the bug arrived later; bad means it is here or earlier. Either way, half the suspects are cleared.' },
      { t: 'Cornered in log2(n) tests', x: 'Halving 16 suspects takes 4 tests, and 1,024 take only 10. The last bad commit standing is the culprit; revert just that commit and rerun the test to confirm the cause.' },
    ],
    brk: { label: 'change two things at once', x: 'This time rounding and the guest flag were changed together, and the test passed. Which change fixed it? The notebook cannot say, so you may keep the useless change, drop the real fix, and meet the bug again.' },
    mount(ctx) {
      const rnd = NX.rng(4242);
      let ex = 4, cul = 11, prog = 1;
      ctx.slider('Commits since the good release', 3, 10, 4, (v) => { ex = v; cul = Math.max(1, Math.round(2 ** v * 0.69)); play(); }, { fmt: (v) => num(2 ** v) });
      ctx.button('Plant a new bug', () => { cul = 1 + Math.floor(rnd() * 2 ** ex); play(); });
      ctx.button('Run bisect', () => play(), { primary: true });
      const play = () => { prog = 0; ctx.tween(2200, (t) => { prog = t; paint(); }); };
      const bis = (n, c) => { let lo = 0, hi = n; const t = []; while (hi - lo > 1) { const mid = Math.floor((lo + hi) / 2), bad = mid >= c; t.push({ lo, hi, mid, bad }); if (bad) hi = mid; else lo = mid; } return { t, found: hi }; };
      function paint() {
        const W = ctx.w, wide = W >= NX.WIDE, pad = wide ? 24 : 14, s = ctx.step, br = ctx.broken, n = 2 ** ex, B = bis(n, cul);
        let o = '';
        /* the method loop */
        const LOOP = ['Reproduce', 'Hypothesise', br ? 'Change two things' : 'Change one thing', 'Observe'], lit = [[0], [1, 2, 3], [1], [2, 3], [2, 3]][s];
        const chipAt = wide ? [[pad + 225, 30], [pad + 375, 86], [pad + 225, 142], [pad + 75, 86]] : [[pad + (W - 2 * pad) * 0.25, 14], [pad + (W - 2 * pad) * 0.75, 14], [pad + (W - 2 * pad) * 0.75, 64], [pad + (W - 2 * pad) * 0.25, 64]];
        const cwid = wide ? 150 : (W - 2 * pad) / 2 - 14;
        chipAt.forEach(([x, y], i) => {
          const [nx, ny] = chipAt[(i + 1) % 4];
          if (wide) o += NX.arrow(x + (nx > x ? 40 : nx < x ? -40 : 0), y + (ny > y ? 14 : -0) + (ny < y ? -2 : 0) + 14, nx + (nx > x ? -20 : nx < x ? 20 : 0) + (nx === x ? 0 : 0), ny + 14 + (ny > y ? -16 : ny < y ? 16 : 0), { color: MU, width: 2, head: 8, curve: -18 });
          else if (i === 0) o += NX.arrow(x + cwid / 2 + 2, y + 15, nx - cwid / 2 - 4, ny + 15, { color: MU, width: 2, head: 8 });
          else if (i === 1) o += NX.arrow(x, y + 31, nx, ny - 3, { color: MU, width: 2, head: 8 });
          else if (i === 2) o += NX.arrow(x - cwid / 2 - 2, y + 15, nx + cwid / 2 + 4, ny + 15, { color: MU, width: 2, head: 8 });
          else o += NX.arrow(x, y - 1, nx, ny + 33, { color: MU, width: 2, head: 8 });
        });
        chipAt.forEach(([x, y], i) => { const bad = br && i === 2; o += pill(x, y, LOOP[i], { mid: 1, w: cwid, h: 30, size: wide ? 14 : 13, fill: bad ? RED : lit.includes(i) ? ctx.color : undefined }); });
        /* the lab notebook */
        const nbX = pad, nbW = wide ? 440 : W - 2 * pad, nbY = wide ? 196 : 112, eh = 50;
        const NB = [['Reproduce', 'run the test 3 times → 108, 108, 108', 'fails 3/3', 0]];
        if (s >= 1) NB.push(...(br ? [['Rounding or guest flag?', 'round at end + is_member=False → 120', 'which one?', 2]] : [['H1: a rounding error?', 'round at the end → 108', 'not it', 1], ['H2: guests get the discount?', 'set is_member=False → 120', 'cause', 3]]));
        if (s >= 4) NB.push(br ? ['Confirm', `revert #${B.found} + bump a library → 120`, 'which one?', 2] : ['Confirm', `revert #${B.found} alone → 120`, 'confirmed', 3]);
        o += L(nbX, nbY - 8, 'lab notebook', NOTE);
        NB.forEach(([h, c, v, kind], i) => {
          const y = nbY + i * (eh + 6), vc = [undefined, undefined, RED, GRN][kind], vw = pw(v, { size: 13 });
          o += NX.sheet(nbX, y, nbW, eh, { r: 6, fill: kind === 2 ? tint(RED, 10) : SH, stroke: LN });
          o += L(nbX + 12, y + 20, h, { anchor: 'start', size: 14, halo: false });
          o += L(nbX + 12, y + 40, c, { ...N13, anchor: 'start', weight: 600, fill: MU });
          o += pill(nbX + nbW - 8, y + 6, v, { end: 1, size: 13, h: 24, w: vw, fill: vc, op: kind === 1 ? 0.75 : 1 });
          if (kind === 2) o += NX.crack(nbX + nbW - vw - 26, y + 18, 0.5);
        });
        let H = nbY + NB.length * (eh + 6) + 8;
        /* the bisect line */
        if (s >= 2) {
          const bx = wide ? pad + 570 : pad + 78, bR = W - pad - 4, bW = bR - bx, by = wide ? 46 : H + 30, X = (i) => bx + (i / n) * bW;
          const kT = s >= 3 ? (prog >= 1 ? B.t.length : Math.floor(prog * (B.t.length + 1))) : 0, cur = { lo: 0, hi: n }, found = s >= 3 && kT === B.t.length;
          B.t.slice(0, kT).forEach((t) => { if (t.bad) cur.hi = t.mid; else cur.lo = t.mid; });
          o += L(bx, by - 12, 'v1.0 good', { anchor: 'start', size: 13, fill: 'var(--good)' }) + L(bR, by - 12, `HEAD #${n} bad`, { anchor: 'end', size: 13, fill: 'var(--red)' });
          if (n <= 64) for (let i = 1; i <= n; i++) { const inR = i > cur.lo && i <= cur.hi; o += rect(X(i - 1) + 0.5, by, Math.max(1, X(i) - X(i - 1) - 1), 18, found && i === B.found ? RED : inR ? tint(ctx.color, 45) : 'var(--tint)', { r: 2 }); }
          else o += rect(bx, by, bW, 18, 'var(--tint)', { r: 3 }) + rect(X(cur.lo), by, Math.max(2, X(cur.hi) - X(cur.lo)), 18, found ? RED : tint(ctx.color, 55), { r: 3 });
          o += `<circle cx="${r1(bx - 9)}" cy="${by + 9}" r="7" fill="${GRN}"/>`;
          let fy = by + 30;
          if (s >= 3) {
            const rowH = wide ? 26 : 19;
            B.t.slice(0, kT).forEach((t, i) => {
              const y = fy + i * rowH, mx = (X(t.mid - 1) + X(t.mid)) / 2, nl = t.bad ? t.lo : t.mid, nh = t.bad ? t.mid : t.hi;
              o += seg(X(t.lo), y, X(t.hi), y, LN, 2) + seg(X(nl), y, X(nh), y, ctx.color, 5);
              o += `<circle cx="${r1(mx)}" cy="${y}" r="6.5" fill="${t.bad ? RED : GRN}" stroke="var(--sheet)" stroke-width="1.5"/>`;
              o += L(bx - 12, y + 5, `${wide ? `${i + 1}.  ` : ''}#${t.mid} ${t.bad ? 'bad' : 'good'}`, { anchor: 'end', ...N13, fill: t.bad ? 'var(--red)' : 'var(--good)' });
            });
            fy += B.t.length * rowH + 4;
          }
          if (s >= 4) {
            const cw = wide ? Math.min(bW, 360) : W - 2 * pad, cx = wide ? bx : pad, lines = wide ? ['- is_member = False', '+ is_member = True'] : [];
            o += NX.sheet(cx, fy + 6, cw, 34 + lines.length * 20, { r: 8, stroke: RED, fill: tint(RED, 8) }) + L(cx + 12, fy + 28, `First bad commit: #${B.found} "default flags"`, { anchor: 'start', size: 14, halo: false });
            lines.forEach((l, i) => { o += mono(cx + 12, fy + 50 + i * 20, l, { size: 13, fill: i ? 'var(--good)' : 'var(--red)' }); });
            fy += 46 + lines.length * 20;
          }
          H = Math.max(H, fy + 10);
        }
        ctx.setH(Math.max(H, wide ? 220 : 0));
        ctx.draw(o);
        const steps = B.t.map((t) => `#${t.mid} ${t.bad ? 'bad' : 'good'}`);
        if (br) ctx.say('Two changes went in together and the test passed. The notebook cannot tell which one mattered, so the real cause is still unknown.');
        else if (s === 0) ctx.say('Three runs, three failures: total() returns 108 where 120 is expected. The bug is reproducible.');
        else if (s === 1) ctx.say('H1 changed only rounding: still 108, so rounding is cleared. H2 changed only the guest flag: 120, so the flag is the lead.');
        else if (s === 2) ctx.say(`${num(n)} commits since the good release. Checking them one at a time could take up to ${num(n)} test runs.`);
        else ctx.say(`${num(n)} suspects, ${B.t.length} tests (log2 ${num(n)} = ${Math.log2(n)}): ${steps.length <= 5 ? steps.join(' → ') : `${steps.slice(0, 3).join(' → ')} → … → ${steps[steps.length - 1]}`}. First bad commit: #${B.found}.`);
      }
      return { render: paint, onStep(i) { if (i >= 3) play(); else prog = 1; } };
    },
  });

  /* ======================= auto.workflow ======================= */
  NX.register({
    id: 'auto.workflow',
    title: 'How scheduled jobs run as a DAG with retries',
    hook: 'A paper railway timetable: each job is a station that opens only when the trains it waits for have arrived, and a station master rings a bell the moment a train is stuck for good.',
    steps: [
      { t: 'Jobs and their dependencies form a DAG', x: 'Six small jobs, each doing one thing. An arrow means "wait for me": load waits for both the cleaned sales and the exchange rates. No arrow loops back, so there is always an order that works.' },
      { t: 'The scheduler starts whatever is ready', x: 'At 02:00 the schedule fires. Both fetch jobs have no inputs, so they run side by side; every other job starts the moment its last input finishes. The bars are the night on a clock.' },
      { t: 'Failures retry with backoff', x: 'A load that times out is not the end. The scheduler waits 1 minute, then 2, then 4, and tries again; the growing gaps give a struggling database room to recover.' },
      { t: 'Out of retries: ring the bell', x: 'After the third retry fails, load is marked failed, everything downstream is skipped, and an alert goes out. A bare cron line does none of this: it runs once and fails silently until tomorrow.' },
      { t: 'Retries must be safe to repeat', x: 'A timeout does not mean nothing happened: the first attempt wrote its rows before the connection dropped. An upsert keyed on order_id writes the same rows again, so the retry changes nothing.' },
    ],
    brk: { label: 'append instead of upsert', x: 'The load now appends today\'s rows. The first attempt wrote them and then timed out, and the retry wrote them again: the table holds every order twice and the report doubles the day\'s sales. Nothing failed, so no alarm rang.' },
    mount(ctx) {
      const J = [{ id: 'get_sales', d: 5, dep: [] }, { id: 'get_rates', d: 2, dep: [] }, { id: 'clean', d: 4, dep: [0] }, { id: 'load', d: 6, dep: [2, 1] }, { id: 'report', d: 3, dep: [3] }, { id: 'email', d: 1, dep: [4] }];
      const MAXR = 3, ROWS = 1000, DEF = [0, 0, 2, 4, 1];
      let fails = 0, prog = 1;
      const sl = ctx.slider('Times load times out', 0, 4, 0, (v) => { fails = v; play(); });
      ctx.button('Run tonight', () => play(), { primary: true });
      const setF = (v) => { fails = v; sl.value = v; if (sl.nextElementSibling) sl.nextElementSibling.textContent = v; };
      const play = () => { prog = 0; ctx.tween(3000, (t) => { prog = t; paint(); }); };
      const hm = (m) => `02:${String(Math.floor(m)).padStart(2, '0')}`;
      function sim() {
        const end = [], runs = J.map(() => []), st = J.map(() => 'wait');
        J.forEach((j, i) => {
          if (j.dep.some((k) => st[k] !== 'done')) { st[i] = 'skip'; return; }
          let t = Math.max(0, ...j.dep.map((k) => end[k])); const nf = i === 3 ? fails : 0;
          for (let a = 0; a <= MAXR; a++) {
            const bad = a < nf; runs[i].push({ a: t, b: t + j.d, bad, wait: bad && a < MAXR ? 2 ** a : 0 });
            t += j.d; if (!bad) { st[i] = 'done'; break; } if (a === MAXR) { st[i] = 'fail'; break; } t += 2 ** a;
          }
          end[i] = t;
        });
        return { end, runs, st, T: Math.max(...end.filter((v) => v != null)), failAt: st[3] === 'fail' ? end[3] : null };
      }
      function paint() {
        const W = ctx.w, wide = W >= NX.WIDE, pad = wide ? 24 : 14, s = ctx.step, br = ctx.broken, R = sim(), now = prog >= 1 ? R.T : prog * R.T;
        const stAt = (i) => {
          const rs = R.runs[i];
          if (!rs.length) return R.failAt != null && now >= R.failAt ? ['skip', 'skipped'] : ['wait', 'waiting'];
          if (now < rs[0].a) return ['wait', 'waiting'];
          for (let q = 0; q < rs.length; q++) {
            const r = rs[q];
            if (now < r.b || (prog < 1 && now === r.b)) return ['run', `running, try ${q + 1}`];
            if (r.bad && q < rs.length - 1 && now < rs[q + 1].a) return ['retry', `retry in ${Math.ceil(rs[q + 1].a - now)} min`];
          }
          return R.st[i] === 'fail' ? ['fail', `failed, ${rs.length} tries`] : ['done', `done ${hm(R.end[i])}`];
        };
        const SC = { wait: SH, run: tint(ctx.color, 40), retry: tint(AMB, 55), done: tint(GRN, 22), fail: tint(RED, 26), skip: SH };
        let o = '';
        /* the DAG */
        const attempts = R.runs[3].filter((r) => now > r.a).length, rows = attempts ? (br ? attempts * ROWS : ROWS) : 0, P = [];
        if (wide) { const nw = 168, gap = (W - 2 * pad - nw) / 4, col = [0, 0, 1, 2, 3, 4], row = [0, 1, 0, 0.5, 0.5, 0.5]; J.forEach((j, i) => (P[i] = { x: pad + col[i] * gap, y: 18 + row[i] * 62, w: nw, h: 48 })); }
        else { const nw = Math.min(150, (W - 2 * pad - 16) / 2); [[0, 0], [1, 0.9], [0, 1], [0, 2], [0, 3], [0, 4]].forEach(([c, r], i) => (P[i] = { x: c ? W - pad - nw : pad, y: 14 + r * 60, w: nw, h: 44 })); }
        J.forEach((j, i) => j.dep.forEach((k) => {
          const a = P[k], b = P[i], m = { width: 2, head: 8, color: MU };
          o += wide ? NX.arrow(a.x + a.w + 2, a.y + a.h / 2, b.x - 4, b.y + b.h / 2, m) : a.x === b.x ? NX.arrow(a.x + 30, a.y + a.h + 1, b.x + 30, b.y - 3, m) : NX.arrow(a.x + a.w / 2, a.y + a.h + 2, b.x + b.w + 4, b.y + b.h / 2, Object.assign({ curve: -24 }, m));
        }));
        J.forEach((j, i) => {
          const p = P[i], dbl = br && i === 4 && rows > ROWS;
          let [k, txt] = s >= 1 || br ? stAt(i) : ['wait', `${j.d} min`];
          if (dbl && k === 'done') txt = `${num(rows)} orders`;
          o += k === 'skip' ? rect(p.x, p.y, p.w, p.h, 'none', { r: 8, stroke: MU, dash: '6 5', sw: 2 }) : NX.sheet(p.x, p.y, p.w, p.h, { fill: SC[k], stroke: k === 'fail' || dbl ? RED : LN, r: 8 });
          o += mono(p.x + 12, p.y + 20, j.id, { size: 14, weight: 800, fill: k === 'skip' ? MU : 'var(--ink)' }) + L(p.x + 12, p.y + p.h - 9, txt, { ...N13, anchor: 'start', weight: dbl ? 800 : 600, fill: k === 'fail' || dbl ? 'var(--red)' : MU });
          if (k === 'done') o += NX.tick(p.x + p.w - 18, p.y + 16, 0.55); else if (k === 'fail') o += NX.crack(p.x + p.w - 18, p.y + 16, 0.45);
        });
        const dagB = Math.max(...P.map((p) => p.y + p.h)), cy = dagB + 14;
        o += pill(pad, cy, 'cron: 0 2 * * *', { font: 'm', size: 13, h: 26, fill: 'var(--tint)' }) + L(pad + pw('cron: 0 2 * * *', { font: 'm', size: 13 }) + 10, cy + 18, 'fires once a day at 02:00', NOTE);
        /* the timeline */
        let H = cy + 38;
        const T = Math.max(20, R.T), lc = wide ? 112 : 84, gx0 = pad + lc, gx1 = W - pad - 10, gy = cy + 52, rh = wide ? 26 : 22, X = (m) => gx0 + (m / T) * (gx1 - gx0);
        if (s >= 1 || br) {
          J.forEach((j, i) => {
            const y = gy + i * rh;
            o += mono(pad, y + rh / 2 + 5, j.id, { size: 13, fill: R.st[i] === 'skip' && now >= (R.failAt ?? 1e9) ? MU : 'var(--ink)' }) + seg(gx0, y + rh, gx1, y + rh, LN, 1);
            R.runs[i].forEach((r) => {
              if (now <= r.a) return;
              const b = Math.min(r.b, now), w = X(b) - X(r.a);
              o += rect(X(r.a), y + 4, w, rh - 8, r.bad && now >= r.b ? RED : r.bad ? tint(RED, 45) : GRN, { r: 3, op: 0.9 });
              if (r.bad && now >= r.b && w > 58 && wide) o += L(X(r.a) + w / 2, y + rh / 2 + 5, 'timeout', { size: 13, fill: '#ffffff', halo: false });
              if (r.wait && now > r.b) { const wb = Math.min(r.b + r.wait, now); o += seg(X(r.b) + 2, y + rh / 2, X(wb) - 2, y + rh / 2, AMB, 3, '3 4'); if (wide && X(r.b + r.wait) - X(r.b) > 22) o += L((X(r.b) + X(r.b + r.wait)) / 2, y - 1, `+${r.wait}m`, { size: 13, fill: MU, halo: SH }); }
            });
          });
          const step = wide ? 5 : 10, ay = gy + 6 * rh;
          for (let m = 0; m <= T; m += step) o += seg(X(m), ay, X(m), ay + 5, MU, 1.5) + L(X(m), ay + 20, hm(m), { ...NOTE, anchor: 'middle', weight: 600 });
          o += seg(X(now), gy - 8, X(now), ay, 'var(--ink)', 2, '4 3') + `<circle cx="${r1(X(now))}" cy="${gy - 9}" r="4" fill="var(--ink)"/>`;
          H = ay + 30;
        }
        /* alert bell and the warehouse table */
        const bell = (x, y, ring) => `<g transform="translate(${r1(x)},${r1(y)})"><path d="M-14,10 C-14,-6 -10,-14 0,-14 C10,-14 14,-6 14,10 L18,14 L-18,14 Z" fill="${ring ? AMB : 'var(--tint)'}" stroke="var(--ink)" stroke-width="2"/><circle cx="0" cy="18" r="4" fill="var(--ink)"/>${ring ? '<path d="M-24,-10 l-7,-5 M24,-10 l7,-5 M-26,4 h-8 M26,4 h8" stroke="var(--red)" stroke-width="3" stroke-linecap="round"/>' : ''}</g>`;
        const failedNow = R.failAt != null && now >= R.failAt, y0 = H + 6;
        if (s >= 3 || br) {
          const bx = wide ? pad : W - pad - P[1].w, by = wide ? y0 : P[1].y + P[1].h + 30;
          o += bell(bx + 34, by + 28, failedNow);
          const msg = failedNow ? `ALERT: load failed after ${R.runs[3].length} tries at ${hm(R.failAt)}; report and email skipped` : 'Bell quiet: no job has run out of retries';
          o += NX.para(wide ? bx + 78 : bx, wide ? by + 22 : by + 66, msg, wide ? 44 : 19, { anchor: 'start', size: 13, fill: failedNow ? 'var(--red)' : MU, halo: false, lh: 18 });
          if (wide) H = Math.max(H, by + 66);
        }
        if (s >= 4 || br) {
          const wx = wide ? pad + 460 : pad, wy = wide ? y0 : H + 6, ww = W - pad - wx, sql = br ? 'INSERT INTO sales_daily …' : 'INSERT … ON CONFLICT (order_id) DO UPDATE';
          o += NX.sheet(wx, wy, ww, 96, { r: 8, fill: 'var(--tint)' }) + mono(wx + 12, wy + 22, 'sales_daily', { size: 14, weight: 800 }) + mono(wx + 12, wy + 44, sql, { size: 13, fill: br ? 'var(--red)' : MU });
          const bw2 = Math.min(124, (ww - 130 - (attempts - 1) * 8) / Math.max(1, attempts));
          for (let q = 0; q < attempts; q++) {
            const x = wx + 12 + q * (bw2 + 8), ghost = !br && q < attempts - 1;
            o += (ghost ? rect(x, wy + 56, bw2, 28, 'none', { r: 4, stroke: MU, dash: '4 4' }) : NX.sheet(x, wy + 56, bw2, 28, { fill: br && q ? tint(RED, 30) : tint(ctx.color, 35), stroke: LN, r: 4 })) + L(x + bw2 / 2, wy + 75, bw2 >= 112 ? (ghost ? `try ${q + 1} replaced` : `${num(ROWS)} · try ${q + 1}`) : `try ${q + 1}`, { ...N13, fill: ghost ? MU : 'var(--ink)' });
          }
          o += L(wx + ww - 12, wy + 75, `${num(rows)} rows`, { anchor: 'end', size: 15, fill: rows > ROWS ? 'var(--red)' : 'var(--ink)' });
          if (rows > ROWS) o += NX.crack(wx + ww - 24, wy + 26, 0.6);
          H = Math.max(H, wy + 106);
        }
        ctx.setH(H);
        ctx.draw(o);
        const L3 = R.runs[3], waits = L3.filter((r) => r.wait).map((r) => r.wait);
        if (prog < 1) ctx.say(`${hm(now)}: ${J.map((j, i) => [j.id, stAt(i)[0]]).filter((x) => x[1] === 'run' || x[1] === 'retry').map((x) => `${x[0]} ${x[1] === 'run' ? 'running' : 'waiting to retry'}`).join(', ') || 'between jobs'}.`);
        else if (s === 0 && !br) ctx.say(`${J.length} jobs, ${J.reduce((a, j) => a + j.dep.length, 0)} arrows. One valid order: ${J.map((j) => j.id).join(', ')}.`);
        else if (br) ctx.say(attempts > 1 ? `Load ran ${attempts} times and appended each time: ${num(rows)} rows in sales_daily instead of ${num(ROWS)}, so the report counts every order ${attempts === 2 ? 'twice' : `${attempts} times`}. No alert fired.` : 'No timeout tonight, so append ran once. Drag the slider up to see a retry double the rows.');
        else if (failedNow) ctx.say(`load timed out ${L3.length} times (waits of ${waits.join(', ')} min between tries). report and email were skipped and the bell rang at ${hm(R.failAt)}.`);
        else if (s === 4) ctx.say(attempts > 1 ? `Try 1 wrote ${num(ROWS)} rows and then timed out; try ${attempts} upserted the same order_ids. sales_daily still holds ${num(ROWS)} rows.` : `One clean attempt wrote ${num(ROWS)} rows. Drag the slider to make load time out and retry.`);
        else if (fails) ctx.say(`load timed out ${fails} time${fails > 1 ? 's' : ''}, waited ${waits.join(' then ')} min, and succeeded on try ${L3.length}. Everything finished at ${hm(R.T)}.`);
        else ctx.say(`get_sales and get_rates start together at 02:00; load starts at ${hm(L3[0].a)} when clean finishes; all done by ${hm(R.T)}.`);
      }
      return { render: paint, onStep(i) { setF(DEF[i]); if (ctx.broken && !fails) setF(1); play(); }, onBreak(b) { if (b && !fails) setF(1); play(); } };
    },
  });
})();

/* NEXUS code playground: write and run small programs inside the app.
   JavaScript runs in a throwaway Web Worker (blob URL) with a time limit. SQL runs in PaperSQL
   (play/papersql.js), a small engine checked against SQLite. Python runs in Pyodide, fetched from the
   jsDelivr CDN on first use; when that can't load (offline, or a host that blocks it), a starter
   program shows the output it was verified to print, clearly labelled.
   API: NXPlay.mount(host, {snippet, saved, onSave(lang, code), onRun(lang, ok)}) -> {destroy()} */
(function () {
  'use strict';
  const NXP = (window.NXPlay = window.NXPlay || {});
  const PYODIDE = 'https://cdn.jsdelivr.net/pyodide/v0.27.7/full/';
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const LANGS = { js: 'JavaScript', sql: 'SQL', py: 'Python' };

  /* ---------- JavaScript: a fresh worker per run, so a runaway loop can always be stopped ---------- */
  // sloppy mode on purpose: the same rules as an ordinary browser script or the Node REPL
  const JS_PRE = `const __out=[];let __done=false,__sent=false;const __live=new Set();
const __fmt=v=>String(v);
const __log=(...a)=>{__out.push(a.map(__fmt).join(' '))};
console.log=__log;console.info=__log;console.warn=__log;console.error=__log;
const __st=self.setTimeout.bind(self),__ct=self.clearTimeout.bind(self);
self.setTimeout=(f,ms,...r)=>{const id=__st(()=>{__live.delete(id);try{f(...r)}catch(e){__fail(e)}__check()},ms);__live.add(id);return id};
self.clearTimeout=id=>{__live.delete(id);__ct(id);__check()};
self.setInterval=()=>{throw new Error('setInterval is switched off in the playground: use setTimeout')};
function __fail(e){if(__sent)return;__sent=true;postMessage({ok:false,out:__out,err:(e&&e.name?e.name+': ':'')+((e&&e.message)||String(e)),line:__line(e)})}
function __line(e){const m=/blob:[^\\s)]*:(\\d+):(\\d+)/.exec((e&&e.stack)||'');return m?(+m[1])-__OFF:null}
function __check(){if(__done&&!__live.size&&!__sent){__sent=true;postMessage({ok:true,out:__out})}}
self.onerror=(m,s,l)=>{__fail({name:'Error',message:String(m),stack:':'+l+':0'});return true};
(async()=>{
`;
  const JS_OFF = JS_PRE.split('\n').length - 1;
  const JS_POST = `
})().then(()=>{__done=true;__check()},__fail);`;
  function runJS(code, limit = 3000) {
    return new Promise((resolve) => {
      let url, w, t;
      const done = (r) => { clearTimeout(t); try { w && w.terminate(); } catch (e) { /* already gone */ } url && URL.revokeObjectURL(url); resolve(r); };
      try {
        url = URL.createObjectURL(new Blob([JS_PRE.replace('__OFF', String(JS_OFF)) + code + JS_POST], { type: 'text/javascript' }));
        w = new Worker(url);
      } catch (e) { done({ ok: false, out: [], err: 'This browser view can’t start a code worker.' }); return; }
      w.onmessage = (e) => done(e.data);
      w.onerror = (e) => { e.preventDefault(); const m = (e.message || 'the code could not be parsed').replace(/^Uncaught /, ''); done({ ok: false, out: [], err: /^[A-Z]\w*Error\b/.test(m) ? m : 'SyntaxError: ' + m, line: e.lineno ? e.lineno - JS_OFF : null }); };
      t = setTimeout(() => done({ ok: false, out: [], err: `Stopped after ${limit / 1000} s. Is there a loop that never ends?` }), limit);
    });
  }

  /* ---------- SQL: PaperSQL in the page (it has no loops to run away) ---------- */
  function runSQL(code) {
    const P = window.PaperSQL;
    if (!P) return Promise.resolve({ ok: false, out: [], err: 'The SQL engine didn’t load.' });
    try {
      const db = P.open(), res = db.exec(code), tables = res.filter((r) => r && r.columns);
      return Promise.resolve({ ok: true, tables, out: tables.map((r) => P.format(r)), changes: res.filter((r) => r && r.changes != null).reduce((a, r) => a + r.changes, 0) });
    } catch (e) {
      const pos = e && e.pos != null ? e.pos : null, line = pos != null ? code.slice(0, pos).split('\n').length : null;
      return Promise.resolve({ ok: false, out: [], err: (e && e.message) || String(e), line });
    }
  }

  /* ---------- Python: Pyodide in a long-lived worker (loading takes a while; runs are quick) ---------- */
  let pyW = null, pyReady = null, pyQueue = null;
  const PY_SRC = `importScripts(${JSON.stringify(PYODIDE + 'pyodide.js')});
let py=null;
self.onmessage=async e=>{const out=[];
  try{ if(!py){ py=await loadPyodide({indexURL:${JSON.stringify(PYODIDE)}}); }
       if(e.data.ping){postMessage({ok:true,ready:true});return}
       py.setStdout({batched:s=>out.push(s)}); py.setStderr({batched:s=>out.push(s)});
       await py.runPythonAsync(e.data.code); postMessage({ok:true,out});
  }catch(err){ postMessage({ok:false,out,err:String(err&&err.message||err),stage:py?'run':'load'}) } };`;
  function pyWorker() {
    if (pyW) return pyW;
    const url = URL.createObjectURL(new Blob([PY_SRC], { type: 'text/javascript' }));
    pyW = new Worker(url);
    return pyW;
  }
  function runPY(code, limit = 6000) {
    return new Promise((resolve) => {
      let w;
      try { w = pyWorker(); } catch (e) { resolve({ ok: false, out: [], err: 'Python can’t start in this view.', stage: 'load' }); return; }
      const first = !pyReady;
      const t = setTimeout(() => { try { w.terminate(); } catch (e) { /* gone */ } pyW = null; pyReady = null; resolve({ ok: false, out: [], err: first ? 'Python took too long to load. It needs an internet connection the first time.' : `Stopped after ${limit / 1000} s. Is there a loop that never ends?`, stage: first ? 'load' : 'run' }); }, first ? 60000 : limit);
      w.onmessage = (e) => { clearTimeout(t); if (e.data.ok) pyReady = true; if (!e.data.ok && e.data.stage === 'load') { try { w.terminate(); } catch (x) { /* gone */ } pyW = null; } resolve(e.data); };
      w.onerror = (e) => { e.preventDefault(); clearTimeout(t); try { w.terminate(); } catch (x) { /* gone */ } pyW = null; pyReady = null; resolve({ ok: false, out: [], err: 'Python couldn’t load here.', stage: 'load' }); };
      w.postMessage({ code });
    });
  }
  NXP.run = (lang, code) => (lang === 'sql' ? runSQL(code) : lang === 'py' ? runPY(code) : runJS(code));

  /* ---------- the editor ---------- */
  const css = `
.nxp{background:var(--sheet);border-radius:10px;box-shadow:0 1px 0 var(--line),3px 4px 0 var(--shade);overflow:hidden}
.nxp-top{display:flex;flex-wrap:wrap;justify-content:space-between;gap:8px;align-items:center;padding:12px 14px 6px}
.nxp-top b{font:600 18px var(--fd)}
.nxp-langs{display:flex;gap:4px}.nxp-langs button{min-height:36px;padding:0 12px;border-radius:999px;border:2px solid var(--ink);background:var(--sheet);color:var(--ink);font:800 13px var(--ft);cursor:pointer}
.nxp-langs button[aria-pressed=true]{background:var(--ink);color:var(--sheet)}
.nxp-task{margin:0;padding:0 14px 10px;color:var(--mute);font-size:14.5px}
.nxp-ed{position:relative;border-block:1.5px solid var(--line);background:var(--tint)}
.nxp-ed textarea{display:block;width:100%;min-height:180px;border:0;resize:vertical;padding:12px 14px;background:transparent;color:var(--ink);font:14px/1.55 var(--fm);tab-size:2;white-space:pre;overflow:auto;outline:none}
.nxp-ed textarea:focus-visible{box-shadow:inset 0 0 0 3px color-mix(in srgb,var(--dc,#5a7ec8) 60%,transparent)}
.nxp-acts{display:flex;flex-wrap:wrap;gap:8px;align-items:center;padding:10px 14px}
.nxp-acts .st{font-size:13px;color:var(--mute)}
.nxp-out{padding:0 14px 14px}
.nxp-out pre{margin:0;padding:10px 12px;border-radius:8px;background:var(--ink);color:var(--sheet);font:13.5px/1.5 var(--fm);white-space:pre-wrap;word-break:break-word;max-height:340px;overflow:auto}
.nxp-out pre.err{background:color-mix(in srgb,var(--red) 16%,var(--sheet));color:var(--ink);border:2px solid var(--red)}
.nxp-out .note{font-size:13px;color:var(--mute);margin:6px 0 0}
.nxp-out table{border-collapse:collapse;font:13.5px var(--fm);margin:6px 0 10px;min-width:40%}
.nxp-out th,.nxp-out td{border:1px solid var(--line);padding:4px 10px;text-align:left}.nxp-out th{background:var(--tint)}
.nxp-out td.n{text-align:right}.nxp-out td.null{color:var(--mute);font-style:italic}
.nxp-tw{overflow-x:auto}`;
  const addCss = () => { if (document.getElementById('nxp-css')) return; const s = document.createElement('style'); s.id = 'nxp-css'; s.textContent = css; document.head.appendChild(s); };
  // a cell as SQLite prints it: reals keep a decimal point (3.0), 15 significant digits
  const cell = (v, t) => { if (window.PaperSQL && PaperSQL.cell) return PaperSQL.cell(v, t); if (t === 'real' && typeof v === 'number') { let x = String(Number(v.toPrecision(15))); if (!/[.eEn]/.test(x)) x += '.0'; return x; } return String(v); };
  const table = (r) => `<div class="nxp-tw"><table><thead><tr>${r.columns.map((c) => `<th scope="col">${esc(c)}</th>`).join('')}</tr></thead><tbody>${r.rows.length ? r.rows.map((row, i) => `<tr>${row.map((v, j) => { const t = r.types && r.types[i] ? r.types[i][j] : typeof v; return t === 'null' || v === null ? '<td class="null">NULL</td>' : `<td class="${t === 'integer' || t === 'real' || typeof v === 'number' ? 'n' : ''}">${esc(cell(v, t))}</td>`; }).join('')}</tr>`).join('') : `<tr><td colspan="${r.columns.length}" class="null">no rows</td></tr>`}</tbody></table></div>`;

  NXP.mount = (host, o = {}) => {
    addCss();
    const sn = o.snippet || { lang: 'js', code: '', task: '' };
    const langs = [sn.lang || 'js'].concat(sn.py && sn.lang !== 'py' ? ['py'] : []);
    let lang = o.lang && langs.includes(o.lang) ? o.lang : langs[0];
    const starter = (l) => (l === 'py' && sn.lang !== 'py' ? sn.py.code : sn.code) || '';
    const expectFor = (l) => (l === 'py' && sn.lang !== 'py' ? sn.py && sn.py.expect : sn.expect);
    const saved = o.saved || {};
    host.innerHTML = `<div class="nxp">
      <div class="nxp-top"><b>${esc(sn.title || 'Playground')}</b><div class="nxp-langs" role="group" aria-label="Language"></div></div>
      ${sn.task ? `<p class="nxp-task"><b style="color:var(--ink)">Try this:</b> ${esc(sn.task)}</p>` : ''}
      <div class="nxp-ed"><textarea spellcheck="false" autocapitalize="off" autocomplete="off" autocorrect="off" aria-label="Code editor"></textarea></div>
      <div class="nxp-acts"><button type="button" class="btn" data-x="run">Run</button><button type="button" class="btn ghost" data-x="reset">Reset</button><span class="st" aria-live="polite"></span></div>
      <div class="nxp-out" aria-live="polite"></div></div>`;
    const $ = (s) => host.querySelector(s), ta = $('textarea');
    const fit = () => { ta.style.height = 'auto'; ta.style.height = Math.min(560, Math.max(180, ta.scrollHeight + 4)) + 'px'; };
    const setLang = (l) => {
      lang = l;
      $('.nxp-langs').innerHTML = langs.length > 1 ? langs.map((k) => `<button type="button" data-l="${k}" aria-pressed="${k === lang}">${LANGS[k]}</button>`).join('') : `<span class="st">${LANGS[lang]}</span>`;
      ta.value = saved[lang] != null ? saved[lang] : starter(lang); fit();
      $('.nxp-out').innerHTML = lang === 'py' ? '<p class="note">Python runs in your browser. The first run downloads it (about 10 MB), so it needs an internet connection.</p>' : '';
      $('.st').textContent = '';
    };
    const show = (r, ms) => {
      const out = $('.nxp-out');
      let h = '';
      if (r.tables && r.tables.length) h += r.tables.map(table).join('');
      else if (r.tables) h += `<pre>${esc(r.changes ? `${r.changes} row${r.changes === 1 ? '' : 's'} changed.` : 'Done. No query returned rows.')}</pre>`;
      if (!r.tables) h += `<pre>${esc((r.out || []).join('\n')) || '(no output)'}</pre>`;
      if (!r.ok) {
        const unchanged = ta.value === starter(lang), ex = expectFor(lang);
        if (lang === 'py' && r.stage === 'load' && unchanged && ex != null) h = `<pre class="err">${esc(r.err)}</pre><p class="note">This program was checked to print:</p><pre>${esc(ex)}</pre>`;
        else h += `<pre class="err">${esc(r.err)}${r.line ? `\n(line ${r.line})` : ''}</pre>`;
      }
      out.innerHTML = h;
      $('.st').textContent = r.ok ? `Ran in ${ms} ms` : 'Stopped with an error';
    };
    let busy = false;
    const run = async () => {
      if (busy) return; busy = true;
      const b = $('[data-x=run]'); b.disabled = true; b.textContent = lang === 'py' && !pyReady ? 'Loading Python…' : 'Running…';
      const t0 = performance.now(), r = await NXP.run(lang, ta.value);
      show(r, Math.round(performance.now() - t0));
      b.disabled = false; b.textContent = 'Run'; busy = false;
      try { o.onRun && o.onRun(lang, !!r.ok); } catch (e) { /* host hook */ }
    };
    host.addEventListener('click', (e) => {
      const l = e.target.closest('[data-l]'); if (l) { setLang(l.dataset.l); return; }
      const x = e.target.closest('[data-x]'); if (!x) return;
      if (x.dataset.x === 'run') run();
      if (x.dataset.x === 'reset') { ta.value = starter(lang); delete saved[lang]; fit(); $('.nxp-out').innerHTML = ''; $('.st').textContent = 'Back to the starter program'; try { o.onSave && o.onSave(lang, null); } catch (e2) { /* host hook */ } }
    });
    let saveT = null;
    ta.addEventListener('input', () => { fit(); clearTimeout(saveT); saveT = setTimeout(() => { const v = ta.value === starter(lang) ? null : ta.value.slice(0, 8000); if (v == null) delete saved[lang]; else saved[lang] = v; try { o.onSave && o.onSave(lang, v); } catch (e) { /* host hook */ } }, 500); });
    ta.addEventListener('keydown', (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') { e.preventDefault(); run(); return; }
      if (e.key === 'Tab' && !e.shiftKey && !e.altKey && !e.ctrlKey && !e.metaKey) {
        // Tab indents; Escape then Tab leaves the editor (keyboard users are never trapped)
        if (ta.dataset.esc === '1') { ta.dataset.esc = ''; return; }
        e.preventDefault(); const s = ta.selectionStart, en = ta.selectionEnd; ta.setRangeText('  ', s, en, 'end'); ta.dispatchEvent(new Event('input'));
      }
      if (e.key === 'Escape') ta.dataset.esc = '1';
    });
    setLang(lang);
    return { destroy() { host.innerHTML = ''; }, run, lang: () => lang, value: () => ta.value };
  };
})();

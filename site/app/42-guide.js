/* ---------- Guide: a written chapter per skill, one page per topic (data/guides/<domain>.json) ----------
   Each topic: plain-language explanation, a picture-it analogy, a worked example with its real output
   (and "Try it" in the playground for JavaScript, SQL and Python), common mistakes, key terms, a one-question
   check and a summary. Guides load per island, only when a skill room of that island opens.
   Reading aids (UX wave): a sticky topic index with "n of N read", a remembered last topic ("Resume"),
   previous/next at the end of each topic, "You need / Next" chapter links when the guide index has them,
   code lines that wrap with a hanging indent on phones, and tables that scroll with a visible cue. */
let GUIDES={},GWAIT={},GINDEX=null,GOPEN=null,TRY=null,GJUMP=null;
const GOPENED={};/* skill id -> Set of open topic ids, so a re-render (data arriving) keeps what the reader opened */
const loadGuide=d=>GUIDES[d]?Promise.resolve(GUIDES[d]):GWAIT[d]||(GWAIT[d]=fetch('data/guides/'+d+'.json').then(r=>{if(!r.ok)throw new Error('guide');return r.json()}).then(j=>GUIDES[d]=j).catch(e=>{GWAIT[d]=null;throw e}));
const GLV={core:'Core',important:'Important',advanced:'Advanced'};
const PLAYLANG={javascript:'js',js:'js',sql:'sql',python:'py',py:'py'};
const CODELANG={js:'JavaScript',javascript:'JavaScript',py:'Python',python:'Python',sql:'SQL',c:'C',cpp:'C++',java:'Java',csharp:'C#',bash:'Bash',html:'HTML',css:'CSS',text:'Text',json:'JSON',yaml:'YAML',powershell:'PowerShell'};
/* a small, safe markdown: everything is escaped first; only these marks become tags */
function mdInline(s){return esc(s).replace(/`([^`]+)`/g,'<code>$1</code>').replace(/\*\*([^*]+)\*\*/g,'<b>$1</b>').replace(/(^|[\s(])_([^_]+)_(?=[\s).,;:!?]|$)/g,'$1<i>$2</i>')}
/* code as one block per line, so a wrapped line continues with a hanging indent under its own indentation
   (CSS: pre .cl). Box-drawing diagrams never wrap: they scroll sideways with a cue instead. */
const GDIAG=/[─│┌┐└┘├┤┬┴┼═║╔╗╚╝]|\+-{3,}|-{3,}\+/;
function codeLines(src){return String(src??'').replace(/\t/g,'    ').split('\n').map(l=>{const i=Math.min(12,(l.match(/^ */)||[''])[0].length);return`<span class="cl" style="--i:${i}">${l?esc(l):' '}</span>`}).join('')}
const codeCls=src=>'gcode'+(GDIAG.test(String(src||''))?' nowrap':'');
function md(t){
  const L=String(t||'').replace(/\r/g,'').split('\n'),out=[];let i=0;
  while(i<L.length){const l=L[i];
    if(/^```/.test(l)){const lang=l.slice(3).trim();const buf=[];i++;while(i<L.length&&!/^```/.test(L[i]))buf.push(L[i++]);i++;const src=buf.join('\n');
      out.push(`<pre class="${codeCls(src)}"${lang?` data-lang="${esc(CODELANG[lang]||lang)}"`:''}><code>${codeLines(src)}</code></pre>`);continue}
    if(/^\|/.test(l)){const rows=[];while(i<L.length&&/^\|/.test(L[i]))rows.push(L[i++]);
      const cells=r=>{r=r.trim().replace(/^\|/,'').replace(/(?<!\\)\|$/,'');const o=[];let c='',tick=false;for(let j=0;j<r.length;j++){const ch=r[j];if(ch==='\\'&&r[j+1]==='|'){c+='|';j++;continue}if(ch==='`')tick=!tick;if(ch==='|'&&!tick){o.push(c.trim());c='';continue}c+=ch}o.push(c.trim());return o};const body=rows.filter(r=>!/^\|[\s:|-]+\|?$/.test(r));
      const td=c=>`<td${/^[\s\d.,:%$+\-−×/x]+$/.test(c)&&/\d/.test(c)?' class="n"':''}>${mdInline(c)}</td>`;
      out.push(`<div class="gtable" tabindex="0" role="region" aria-label="Table, scrolls sideways if wider than the page"><table><thead><tr>${cells(body[0]).map(c=>`<th>${mdInline(c)}</th>`).join('')}</tr></thead><tbody>${body.slice(1).map(r=>`<tr>${cells(r).map(td).join('')}</tr>`).join('')}</tbody></table></div>`);continue}
    if(/^\s*[-*] /.test(l)){const it=[];while(i<L.length&&/^\s*[-*] /.test(L[i]))it.push(L[i++].replace(/^\s*[-*] /,''));out.push(`<ul>${it.map(x=>`<li>${mdInline(x)}</li>`).join('')}</ul>`);continue}
    if(/^\s*\d+[.)] /.test(l)){const it=[];while(i<L.length&&/^\s*\d+[.)] /.test(L[i]))it.push(L[i++].replace(/^\s*\d+[.)] /,''));out.push(`<ol>${it.map(x=>`<li>${mdInline(x)}</li>`).join('')}</ol>`);continue}
    if(/^#{1,4} /.test(l)){out.push(`<h5>${mdInline(l.replace(/^#+ /,''))}</h5>`);i++;continue}
    if(!l.trim()){i++;continue}
    const p=[];while(i<L.length&&L[i].trim()&&!/^(```|\||\s*[-*] |\s*\d+[.)] |#{1,4} )/.test(L[i]))p.push(L[i++]);out.push(`<p>${mdInline(p.join(' '))}</p>`)}
  return out.join('')}
const gRead=id=>Array.isArray(S.guide[id])?S.guide[id]:[];
/* the last topic a reader opened, per skill: kept on this device only */
const GLKEY='nexus-guide-last';
const gLast=id=>{try{const m=JSON.parse(localStorage.getItem(GLKEY)||'{}');return m&&typeof m[id]==='string'?m[id]:null}catch(e){return null}};
function gSetLast(id,tid){try{const m=JSON.parse(localStorage.getItem(GLKEY)||'{}')||{};m[id]=tid;localStorage.setItem(GLKEY,JSON.stringify(m))}catch(e){}}
/* a topic's chapter content, shared by the skill room and the book reader (41-reader.js); tid prefixes the ids */
function gTopicParts(n,t,tid){const ex=t.example,pl=ex&&PLAYLANG[ex.lang],ck=t.check;
  return`${md(t.body)}
${t.analogy?`<div class="ganalogy">${ARTIX['topic-'+n.d+'-'+t.id]?artImg('topic-'+n.d+'-'+t.id,'gpic'):''}<b>Picture it</b><p>${mdInline(t.analogy)}</p></div>`:''}
${ex?`<div class="gex" id="gt-${tid}-ex"><div class="gexh"><b>Example</b><span>${esc(CODELANG[ex.lang]||ex.lang||'')}</span>${pl?`<button type="button" class="btn sm" data-try="${esc(t.id)}">Try it yourself</button>`:''}</div>${ex.note?`<p class="small muted">${mdInline(ex.note)}</p>`:''}<pre class="${codeCls(ex.code)}"><code>${codeLines(ex.code)}</code></pre>${ex.output!=null&&ex.output!==''?`<div class="gout"><b>Output</b><pre class="${GDIAG.test(String(ex.output))?'nowrap':''}"><code>${codeLines(ex.output)}</code></pre></div>`:''}</div>`:''}
${t.mistakes&&t.mistakes.length?`<h5 id="gt-${tid}-mis">Common mistakes</h5><ul class="gmis">${t.mistakes.map(m=>`<li>${mdInline(m)}</li>`).join('')}</ul>`:''}
${t.terms&&t.terms.length?`<h5>Key terms</h5><dl class="gterms">${t.terms.map(x=>`<dt>${esc(x.term)}</dt><dd>${mdInline(x.def)}</dd>`).join('')}</dl>`:''}
${ck?`<div class="gcheck" id="gt-${tid}-check" data-gq="${esc(t.id)}"><h5>Quick check</h5><p>${mdInline(ck.q)}</p><div class="gopts">${ck.options.map((o,j)=>`<button type="button" class="opt" data-ga="${j}">${mdInline(o)}</button>`).join('')}</div><p class="gwhy" hidden></p></div>`:''}
${t.summary?`<div class="gsum" id="gt-${tid}-sum"><b>In short</b><p>${mdInline(t.summary)}</p></div>`:''}`}
function guideTopicHtml(n,t,k,all){
  const ex=t.example,rd=gRead(n.id).includes(t.id),ck=t.check,tid=esc(t.id),N=all.length,pv=all[k-1],nx=all[k+1];
  const open=(GOPENED[n.id]?GOPENED[n.id].has(t.id):k===0)||GOPEN===t.id;
  const long=String(t.body||'').split(/\s+/).length>220,jmp=[ex&&['ex','Example'],t.mistakes&&t.mistakes.length&&['mis','Mistakes'],ck&&['check','Quick check'],t.summary&&['sum','In short']].filter(Boolean);
  return`<details class="gtopic" id="gt-${tid}" data-gt="${tid}"${open?' open':''}>
<summary><span class="gnum">${k+1}</span><span class="gtitle">${esc(t.title)}<span class="lvl lv-${esc(t.level||'core')}">${GLV[t.level]||'Core'}</span></span>${rd?'<span class="gdone" aria-label="read">✓</span>':''}</summary>
<div class="gbody">${long&&jmp.length>1?`<p class="gjmp"><span class="muted">On this page:</span> ${jmp.map(([s,l])=>`<a href="#gt-${tid}-${s}" data-gsec="gt-${tid}-${s}">${l}</a>`).join('')}</p>`:''}${gTopicParts(n,t,tid)}
<p class="gread"><a class="btn sm ghost" href="#read-${slugOf(n.id)}-${tid}" aria-label="Read from here: ${esc(t.title)}, in the book reader">Read from here</a></p>
${typeof guruSlot==='function'?guruSlot(n,t):''}
<nav class="gpn" aria-label="Topic ${k+1} of ${N}">${pv?`<button type="button" class="btn sm ghost" data-gjump="${esc(pv.id)}" data-gfrom="${tid}" aria-label="Previous topic: ${esc(pv.title)}">← Previous</button>`:'<span></span>'}<span class="muted small">${k+1} of ${N}</span>${nx?`<button type="button" class="btn sm" data-gjump="${esc(nx.id)}" data-gfrom="${tid}" aria-label="Next topic: ${esc(nx.title)}">Next topic →</button>`:'<span class="muted small">End of chapter</span>'}</nav></div></details>`}
/* "You need: … · Next: …" for a chapter, only when the build's guide index (or the guide itself) carries
   pre/next for this skill. Accepts skill ids, [skill, topic] pairs or {skill, topic, title} objects. */
function guideRel(sid,G){
  let rec=null;const ix=GINDEX;let pix=null;try{pix=PATHIX}catch(e){pix=null}/* PATHIX: 48-path.js, from index.json "skills" */
  let pi=null;try{pi=typeof pathInfo==='function'?pathInfo(sid):null}catch(e){pi=null}/* 48-path.js: {step, level, pre:[[id,title]], next:[id,title]|null} */
  if(G&&(G.pre||G.next))rec=G;
  else if(pi&&(pi.pre||pi.next))rec=pi;
  else if(pix&&typeof pix==='object'&&pix[sid])rec=pix[sid];
  else if(ix&&!Array.isArray(ix)&&typeof ix==='object')rec=(ix.skills&&ix.skills[sid])||ix[sid]||null;
  else if(Array.isArray(ix))rec=ix.find(e=>e&&!Array.isArray(e)&&typeof e==='object'&&(e.skill===sid||e.sid===sid||e.id===sid)&&(e.pre||e.next))||null;
  if(!rec||typeof rec!=='object')return null;
  const tix=Array.isArray(ix)?ix:ix&&Array.isArray(ix.topics)?ix.topics:[];
  const topicTitle=(s,t)=>{const g=GUIDES[(NODE[s]||{}).d],x=g&&g[s]&&Array.isArray(g[s].topics)&&g[s].topics.find(y=>y.id===t);if(x)return x.title;const r=tix.find(e=>Array.isArray(e)&&e[0]===s&&e[1]===t);return r?r[2]:null};
  /* an entry: "skill.id", "skill.id#topic", [skill, title], [skill, topic(, title)] or {skill, topic, title} */
  const one=v=>{let s=null,t=null,ti=null;
    if(typeof v==='string'){if(NODE[v])s=v;else if(v.includes('#'))[s,t]=v.split('#');else if(NODE[v.replace(/-/g,'.')])s=v.replace(/-/g,'.');else{s=sid;t=v}}
    else if(Array.isArray(v)){s=v[0];if(typeof v[1]==='string'&&topicTitle(s,v[1])){t=v[1];ti=v[2]||null}else ti=typeof v[1]==='string'?v[1]:null}
    else if(v&&typeof v==='object'){s=v.skill||v.sid||v.id||null;t=v.topic||v.tid||null;ti=v.title||null}
    if(!s||!NODE[s])return null;if(t&&!topicTitle(s,t)&&!ti)t=null;
    return{s,t,title:t?(ti||topicTitle(s,t))+(s!==sid?` (${NODE[s].s})`:''):(ti||NODE[s].t||NODE[s].s)}};
  const isEntry=v=>Array.isArray(v)&&v.length>=2&&v.length<=3&&typeof v[0]==='string'&&NODE[v[0]]&&typeof v[1]==='string'&&!NODE[v[1]];
  const list=v=>(isEntry(v)?[v]:Array.isArray(v)?v:v?[v]:[]).map(one).filter(Boolean).slice(0,4);
  const pre=list(rec.pre),next=list(rec.next);
  return pre.length||next.length?{pre,next}:null}
function relLink(r){return r.t&&r.s===S.node?`<a href="#gt-${esc(r.t)}" data-gjump="${esc(r.t)}">${esc(r.title)}</a>`:`<a href="#skill-${slugOf(r.s)}"${r.t?` data-gopen="${esc(r.t)}"`:''}>${esc(r.title)}</a>`}
function renderGuide(n){
  const box=$('#guideBox');if(!box)return;
  loadGuide(n.d).then(g=>{const G=g&&g[n.id];if(!box.isConnected||S.node!==n.id)return;
    if(!G||!Array.isArray(G.topics)||!G.topics.length){box.innerHTML='';return}
    const T=G.topics,mins=Math.max(1,Math.round(T.reduce((a,t)=>a+String(t.body||'').split(/\s+/).length+80,0)/200));
    const last=gLast(n.id),lk=T.findIndex(t=>t.id===last),rel=guideRel(n.id,G);
    box.innerHTML=`<section class="guide" id="chapter" aria-labelledby="gH"><div class="ghead"><h4 id="gH" tabindex="-1">Read the chapter</h4><span class="muted small">${T.length} topics · about ${mins} min</span></div>
${typeof readerButton==='function'?readerButton(n):''}
${rel?`<p class="grel">${rel.pre.length?`<span><b>You need:</b> ${rel.pre.map(relLink).join(', ')}</span>`:''}${rel.pre.length&&rel.next.length?'<span class="sep" aria-hidden="true"> · </span>':''}${rel.next.length?`<span><b>Next:</b> ${rel.next.map(relLink).join(', ')}</span>`:''}</p>`:''}
${G.intro?`<div class="gintro">${md(G.intro)}</div>`:''}
<div class="gbar"><details class="gidx"><summary><span class="gidxl">Topics</span><span class="gcur"></span><span class="gprog" aria-hidden="true"><i></i></span><b class="gcount"></b></summary>
<ol class="gtoc" aria-label="Topics">${T.map((t,k)=>`<li><a href="#gt-${esc(t.id)}" data-gjump="${esc(t.id)}"><span class="gn">${k+1}</span><span class="gtt">${esc(t.title)}</span><span class="lvdot lv-${esc(t.level||'core')}" title="${GLV[t.level]||'Core'}"></span></a></li>`).join('')}</ol></details>
${lk>0?`<button type="button" class="btn sm gresume" data-gjump="${esc(last)}" aria-label="Resume at topic ${lk+1}: ${esc(T[lk].title)}">Resume at ${lk+1}</button>`:''}</div>
${T.map((t,k)=>guideTopicHtml(n,t,k,T)).join('')}</section>`;
    gProgress(n.id);gFit(box);typeof guruFill==='function'&&guruFill(n);
    if(GOPEN){const el=document.getElementById('gt-'+GOPEN);GOPEN=null;if(el){el.open=true;markRead(n.id,el.dataset.gt);gSetLast(n.id,el.dataset.gt);gScroll(el)}}
    else{markRead(n.id,T[0].id,true);gProgress(n.id);if(GJUMP){const j=GJUMP;GJUMP=null;gScroll(j==='resume'&&lk>0?(document.getElementById('gt-'+last).open=true,document.getElementById('gt-'+last)):box.querySelector('.guide'))}}
  }).catch(()=>{if(box.isConnected)box.innerHTML='<p class="empty">The guide didn’t load. Check your connection, then reload.</p>'})}
/* topics read of total, the current (last opened) topic, and the read ticks in the index */
function gProgress(id){
  const box=$('#guideBox');if(!box||!box.querySelector('.gidx'))return;const n=NODE[id],G=GUIDES[n.d]&&GUIDES[n.d][id];if(!G)return;
  const T=G.topics,rd=gRead(id),r=T.filter(t=>rd.includes(t.id)).length,last=gLast(id),k=Math.max(0,T.findIndex(t=>t.id===last));
  box.querySelector('.gcount').textContent=`${r} of ${T.length} read`;box.querySelector('.gprog i').style.width=Math.round(100*r/T.length)+'%';
  box.querySelector('.gcur').textContent=last&&T[k]?`${k+1}. ${T[k].title}`:'';
  box.querySelectorAll('.gtoc a').forEach(a=>{a.classList.toggle('done',rd.includes(a.dataset.gjump));a.classList.toggle('cur',a.dataset.gjump===last);a.toggleAttribute('aria-current',a.dataset.gjump===last)});
  typeof renderSteps==='function'&&renderSteps()}
/* wide code and tables: mark the ones that scroll sideways so CSS can show the edge fade and "scroll" hint */
function gFit(root){(root||document).querySelectorAll('.gtable, pre.gcode, .gout pre').forEach(el=>{if(!el.offsetParent)return;const o=el.scrollWidth>el.clientWidth+2;el.classList.toggle('ovf',o);
  let h=el.previousElementSibling;if(!(h&&h.classList.contains('ghint'))){if(!o)return;el.insertAdjacentHTML('beforebegin','<p class="ghint" aria-hidden="true">Scroll sideways →</p>');h=el.previousElementSibling}h.hidden=!o})}
addEventListener('resize',()=>{clearTimeout(gFit.t);gFit.t=setTimeout(()=>ROUTE==='skill'&&gFit($('#guideBox')),200)});
/* scroll a chapter element so it lands below the app bar and the sticky topic index */
function gScroll(el){if(!el)return;const d=$('#detail'),inDetail=d&&d.contains(el)&&d.scrollHeight>d.clientHeight+4&&getComputedStyle(d).overflowY!=='visible';
  const sc=inDetail?d:el.closest('.view')||document.scrollingElement,bar=$('#guideBox .gbar'),barH=bar&&bar.offsetHeight||0;
  const sTop=sc===document.scrollingElement?0:sc.getBoundingClientRect().top+sc.clientTop,hud=$('#hud'),under=inDetail||!hud?0:Math.max(0,hud.getBoundingClientRect().bottom-sTop);
  const y=el.getBoundingClientRect().top-sTop+sc.scrollTop-under-barH-10;
  sc.scrollTo({top:Math.max(0,y),behavior:REDUCED?'auto':'smooth'});const s=el.matches('details')?el.querySelector('summary'):el.querySelector('h4,h5,summary');s&&s.focus&&s.focus({preventScroll:true})}
function markRead(id,tid,quiet){const a=gRead(id);if(a.includes(tid))return;S.guide[id]=a.concat(tid);S.cnt.guide=(S.cnt.guide||0)+1;save();if(!quiet){const el=document.querySelector(`#gt-${CSS.escape(tid)} summary`);if(el&&!el.querySelector('.gdone'))el.insertAdjacentHTML('beforeend','<span class="gdone" aria-label="read">✓</span>');gProgress(id)}}
document.addEventListener('toggle',e=>{const d=e.target;if(!d||!d.classList||ROUTE!=='skill')return;
  if(d.classList.contains('gtopic')){const o=GOPENED[S.node]||(GOPENED[S.node]=new Set(document.querySelector('#guideBox .gtopic')?[...document.querySelectorAll('#guideBox .gtopic[open]')].map(x=>x.dataset.gt):[]));
    if(d.open){o.add(d.dataset.gt);markRead(S.node,d.dataset.gt);gFit(d)}else o.delete(d.dataset.gt)}},true);
document.addEventListener('click',e=>{
  if(e.target.closest('#reader'))return;/* the book reader handles its own taps */
  const sm=e.target.closest('#guideBox .gtopic>summary');if(sm&&!sm.parentElement.open){gSetLast(S.node,sm.parentElement.dataset.gt);setTimeout(()=>gProgress(S.node),0)}
  const j=e.target.closest('[data-gjump]');if(j){e.preventDefault();const d=document.getElementById('gt-'+j.dataset.gjump);
    if(d){const ix=j.closest('.gidx');if(ix)ix.open=false;if(j.dataset.gfrom){const f=document.getElementById('gt-'+j.dataset.gfrom);if(f&&f!==d)f.open=false}d.open=true;gSetLast(S.node,d.dataset.gt);gProgress(S.node);gScroll(d)}return}
  const sec=e.target.closest('[data-gsec]');if(sec){e.preventDefault();gScroll(document.getElementById(sec.dataset.gsec));return}
  const go2=e.target.closest('a[data-gopen]');if(go2){GOPEN=go2.dataset.gopen;RTAB='learn'}
  const tb=e.target.closest('[data-try]');if(tb){const n=NODE[S.node],G=GUIDES[n.d]&&GUIDES[n.d][n.id],t=G&&G.topics.find(x=>x.id===tb.dataset.try);if(!t||!t.example)return;
    TRY={id:n.id,snippet:{title:t.title,lang:PLAYLANG[t.example.lang],code:t.example.code,expect:t.example.output||'',task:'Change the example, predict the output, then run it.'}};
    RTAB='practice';PMODE='code';renderDetail();const h=$('#playHost');if(h)h.scrollIntoView({block:'start',behavior:REDUCED?'auto':'smooth'});return}
  const ga=e.target.closest('.gcheck [data-ga]');if(ga)gCheck(NODE[S.node],ga)
});
/* grade a quick check (skill room and reader) */
function gCheck(n,ga){const box=ga.closest('.gcheck'),G=GUIDES[n.d]&&GUIDES[n.d][n.id],t=G&&G.topics.find(x=>x.id===box.dataset.gq);if(!t||box.dataset.done)return;
    const k=+ga.dataset.ga,ok=k===t.check.answer;box.dataset.done='1';box.querySelectorAll('[data-ga]').forEach(b=>{const j=+b.dataset.ga;b.disabled=true;if(j===t.check.answer)b.classList.add('right');else if(j===k)b.classList.add('wrong')});
    const w=box.querySelector('.gwhy');w.hidden=false;w.innerHTML=`<b>${ok?'Right.':'Not quite.'}</b> ${mdInline(t.check.why||'')}`;if(ok){S.cnt.gchecks=(S.cnt.gchecks||0)+1;save()}}
/* palette: every guide topic is searchable (data/guides/index.json is small and loads at start) */
function guideIndex(){return GINDEX||[]}

/* ---------- Guru's path: the deeper layer under each chapter topic (data/guru/<island>.json, built from data/guru/<skill>.json) ----------
   First principles → The picture → Step by step (one step at a time with "Next step", or all at once) → Worked examples
   (code with its output and "Try it") → How it is examined → Practise (hint, solution, mark done) → Interview questions
   (think first, reveal the model answer, rate yourself) → Remember. Loads per island, only when a chapter opens; a topic
   without data shows nothing. The section is collapsible and remembers whether the reader keeps it open (this device).
   Progress lives in S.guru: p = practice done, r = interview self-ratings (2 nailed, 1 partly, 0 missed),
   mr = the mock interview's review list (46-interview.js), keyed 'g:<skill>/<topic>/<k>'. */
let GURU={},GURUWAIT={};const GUSTEP={};
const loadGuru=d=>GURU[d]!==undefined?Promise.resolve(GURU[d]):GURUWAIT[d]||(GURUWAIT[d]=fetch('data/guru/'+d+'.json').then(r=>r.ok?r.json():null)
  .then(j=>GURU[d]=j&&typeof j==='object'&&!Array.isArray(j)?j:false).catch(()=>{GURUWAIT[d]=null;return false}));
const GULV={basic:'Basic',exam:'Exam style',tricky:'Tricky',intermediate:'Intermediate',senior:'Senior'};
const GURATE=[[2,'Nailed it'],[1,'Partly'],[0,'Missed']];
function guS(){let g=S.guru;if(!g||typeof g!=='object'||Array.isArray(g))g=S.guru={};
  ['p','r'].forEach(k=>{if(!g[k]||typeof g[k]!=='object'||Array.isArray(g[k]))g[k]={}});
  if(!Array.isArray(g.mr))g.mr=[];g.mr=g.mr.filter(x=>typeof x==='string');return g}
function guMark(qk,v){const g=guS(),k='g:'+qk;if(v===0){if(!g.mr.includes(k))g.mr.push(k)}else if(v===2)g.mr=g.mr.filter(x=>x!==k)}
const guPref=(k,v)=>{try{if(v===undefined)return localStorage.getItem('nexus-guru-'+k)==='1';localStorage.setItem('nexus-guru-'+k,v?'1':'0')}catch(e){}return false};
function guruOf(sid,tid){const n=NODE[sid],g=n&&GURU[n.d],t=g&&g[sid]&&g[sid][tid];return t&&typeof t==='object'&&!Array.isArray(t)?t:null}
const guL=(t,k)=>Array.isArray(t[k])?t[k]:[];
/* authors write *italic* and wrap long list items: the interview shelf's reader (48-path.js ivmd) handles both */
const guMd=x=>typeof ivmd==='function'?ivmd(x):md(x);
const guInline=x=>mdInline(String(x??'').replace(/(^|[\s(])\*([^*\s][^*\n]*?)\*(?=[\s).,;:!?]|$)/g,'$1_$2_'));
const guWords=t=>JSON.stringify(t).split(/\s+/).length;
function guruSlot(n,t){return`<div class="guslot" data-guslot="${esc(t.id)}">${GURU[n.d]!==undefined?guruShell(n,t.id):''}</div>`}
function guruShell(n,tid){const t=guruOf(n.id,tid);if(!t)return'';const open=guPref('open'),st=guL(t,'steps').length,ex=guL(t,'examples').length,iv=guL(t,'interview').length;
  const bits=[st&&`${st} steps`,ex&&`${ex} worked example${ex>1?'s':''}`,iv&&`${iv} interview question${iv>1?'s':''}`].filter(Boolean).join(' · ');
  return`<details class="guru" data-guru="${esc(tid)}"${open?' open':''}><summary><span class="guh"><span class="guk">Go deeper</span><b class="gut">Guru’s path</b><small>${bits}${bits?' · ':''}about ${Math.max(5,Math.round(guWords(t)/180))} min</small></span></summary><div class="gurub"></div></details>`}
/* pr: the print copy shows every step, hint, solution and answer */
function guruBody(n,tid,t,pr,o={}){const md=guMd;
  const L=k=>guL(t,k),key=n.id+'/'+tid,g=guS(),id='gu-'+tid+(pr?'-p':'')+(o.suf||''),steps=L('steps').filter(x=>typeof x==='string');
  const all=pr||o.all||guPref('steps'),shown=all?steps.length:Math.min(steps.length,Math.max(1,GUSTEP[key]||1));
  const sec=(k,h,body)=>body?`<section class="gusec gu-${k}" aria-labelledby="${id}-${k}"><h5 id="${id}-${k}">${h}</h5>${body}</section>`:'';
  const rev=(l,body)=>`<details class="gurev"${pr?' open':''}><summary>${l}</summary><div>${body}</div></details>`;
  const ex=L('examples').filter(e=>e&&typeof e==='object'),prc=L('practice').filter(p=>p&&typeof p==='object'),iv=L('interview').filter(q=>q&&typeof q==='object'&&q.q);
  return sec('fp','First principles',t.first_principles?md(t.first_principles):'')
  +sec('pic','The picture',t.intuition?`<div class="gupic">${md(t.intuition)}</div>`:'')
  +sec('steps','Step by step',steps.length?`<ol class="gusteps" data-gukey="${esc(key)}">${steps.map((s,i)=>`<li tabindex="-1"${i>=shown?' hidden':''}>${md(s)}</li>`).join('')}</ol>${pr||o.all||steps.length<2?'':`<div class="gustepc"><button type="button" class="btn sm" data-gunext${shown>=steps.length?' hidden':''}>Next step <span class="gusn">(${Math.min(shown+1,steps.length)} of ${steps.length})</span></button><button type="button" class="btn sm ghost" data-guall aria-pressed="${all}">All steps at once</button></div>`}`:'')
  +sec('ex','Worked examples',ex.map((e,k)=>{const c=e.code&&typeof e.code==='object'&&typeof e.code.src==='string'?e.code:null,pl=c&&PLAYLANG[c.lang];
    return`<article class="guex lv-${esc(e.level||'basic')}"><header><span class="gulv">${esc(GULV[e.level]||'Example')}</span><h6>${guInline(e.title||'Example '+(k+1))}</h6></header>
<div class="guprob">${md(e.problem)}</div><div class="guwork"><p class="gul">Worked solution</p>${md(e.solution)}</div>
${c?`<div class="gex"><div class="gexh"><b>Code</b><span>${esc(CODELANG[c.lang]||c.lang||'')}</span>${pl&&!pr?`<button type="button" class="btn sm" data-gutry="${k}">Try it</button>`:''}</div><pre class="${codeCls(c.src)}"><code>${codeLines(c.src)}</code></pre>${c.output!=null&&c.output!==''?`<div class="gout"><b>Output</b><pre class="${GDIAG.test(String(c.output))?'nowrap':''}"><code>${codeLines(c.output)}</code></pre></div>`:''}</div>`:''}</article>`}).join(''))
  +sec('exam','How it is examined',t.exam_angle?md(t.exam_angle):'')
  +sec('prac','Practise',prc.length?`<ol class="guprac">${prc.map((p,k)=>{const dn=g.p[key+'/'+k]===1;return`<li class="${dn?'done':''}"><div class="guq">${md(p.q)}</div>${p.hint?rev('Hint',md(p.hint)):''}${p.solution?rev('Solution',md(p.solution)):''}${pr?'':`<button type="button" class="btn sm ghost gudone" data-gudone="${k}" aria-pressed="${dn}">${dn?'✓ Done':'Mark done'}</button>`}</li>`}).join('')}</ol>`:'')
  +sec('iv','Interview questions',iv.length?`<ol class="guivs">${iv.map((q,k)=>{const r=g.r[key+'/'+k],last=GURATE.find(x=>x[0]===r);
    return`<li class="guiv"><p class="guivq"><span class="gulv">${esc(GULV[q.level]||'Question')}</span>${last&&!pr?`<span class="gulast r${r}">Last time: ${last[1]}</span>`:''}<b>${guInline(q.q)}</b></p>
${pr?'':`<p class="guthink">Think first: say your answer out loud or jot it down, then compare.</p><button type="button" class="btn sm" data-gureveal="${k}" aria-expanded="false" aria-controls="${id}-a${k}">Reveal the model answer</button>`}
<div class="guans" id="${id}-a${k}"${pr?'':' hidden'}>${md(q.a)}${pr?'':`<div class="gurate" role="group" aria-label="How did you do?"><span>How did you do?</span>${GURATE.map(([v,l])=>`<button type="button" class="pill" data-gurate="${k}" data-v="${v}" aria-pressed="${r===v}">${l}</button>`).join('')}</div>`}</div></li>`}).join('')}</ol>`:'')
  +(L('remember').length?`<div class="gurem"><b>Remember</b><ul>${L('remember').map(x=>`<li>${guInline(x)}</li>`).join('')}</ul></div>`:'')
  +(pr?'':`<p class="guft"><a href="#mock-interview">Mock interview</a><button type="button" class="btn sm ghost" data-guprint>Print this path</button></p>`)}
function guFillBody(det){if(!det||!det.open)return;const b=det.querySelector('.gurub'),n=NODE[S.node];if(!b||b.childElementCount||!n)return;
  const t=guruOf(n.id,det.dataset.guru);if(!t)return;b.innerHTML=guruBody(n,det.dataset.guru,t);gFit(b)}
function guruFill(n){loadGuru(n.d).then(()=>{if(S.node!==n.id||ROUTE!=='skill')return;
  document.querySelectorAll('#guideBox [data-guslot]').forEach(sl=>{if(!sl.firstElementChild)sl.innerHTML=guruShell(n,sl.dataset.guslot)});
  document.querySelectorAll('#guideBox .gtopic[open] .guru[open]').forEach(guFillBody)})}
document.addEventListener('toggle',e=>{const d=e.target;if(!d||!d.classList)return;
  if(d.classList.contains('guru')){guPref('open',d.open);guFillBody(d)}
  else if(d.classList.contains('gtopic')&&d.open)guFillBody(d.querySelector('.guru[open]'))},true);
document.addEventListener('click',e=>{const box=e.target.closest('.guru .gurub');if(box)guAct(e,box,NODE[S.node],box.closest('.guru').dataset.guru)});
/* the buttons inside a Guru's path (skill room and reader); tryIt replaces the skill room's playground */
function guAct(e,box,n,tid,tryIt){const t=n&&guruOf(n.id,tid);if(!t)return;
  const key=n.id+'/'+tid,g=guS();let b;
  if((b=e.target.closest('[data-gunext]'))){const li=[...box.querySelectorAll('.gusteps>li')],k=li.findIndex(x=>x.hidden);if(k<0)return;li[k].hidden=false;GUSTEP[key]=k+1;
    if(k+1>=li.length)b.hidden=true;else b.querySelector('.gusn').textContent=`(${k+2} of ${li.length})`;li[k].focus({preventScroll:true});li[k].scrollIntoView({block:'nearest',behavior:REDUCED?'auto':'smooth'});return}
  if((b=e.target.closest('[data-guall]'))){const on=b.getAttribute('aria-pressed')!=='true';guPref('steps',on);b.setAttribute('aria-pressed',String(on));const li=[...box.querySelectorAll('.gusteps>li')],nx=box.querySelector('[data-gunext]');
    if(on){li.forEach(x=>x.hidden=false);GUSTEP[key]=li.length;if(nx)nx.hidden=true}return}
  if((b=e.target.closest('[data-gureveal]'))){const a=document.getElementById(b.getAttribute('aria-controls')),o=a.hidden;a.hidden=!o;b.setAttribute('aria-expanded',String(o));b.textContent=o?'Hide the model answer':'Reveal the model answer';if(o)gFit(a);return}
  if((b=e.target.closest('[data-gurate]'))){const k=+b.dataset.gurate,v=+b.dataset.v,qk=key+'/'+k;g.r[qk]=v;guMark(qk,v);save();b.parentElement.querySelectorAll('[data-gurate]').forEach(x=>x.setAttribute('aria-pressed',String(x===b)));return}
  if((b=e.target.closest('[data-gudone]'))){const pk=key+'/'+b.dataset.gudone,on=g.p[pk]!==1;if(on)g.p[pk]=1;else delete g.p[pk];save();b.setAttribute('aria-pressed',String(on));b.textContent=on?'✓ Done':'Mark done';b.closest('li').classList.toggle('done',on);return}
  if((b=e.target.closest('[data-gutry]'))){const ex=guL(t,'examples')[+b.dataset.gutry],c=ex&&ex.code;if(!c||!PLAYLANG[c.lang])return;
    const snip={title:ex.title||'Worked example',lang:PLAYLANG[c.lang],code:c.src,expect:c.output||'',task:'Change the example, predict the output, then run it.'};if(tryIt){tryIt(snip);return}
    TRY={id:n.id,snippet:snip};
    RTAB='practice';PMODE='code';renderDetail();const h=$('#playHost');if(h)h.scrollIntoView({block:'start',behavior:REDUCED?'auto':'smooth'});return}
  if(e.target.closest('[data-guprint]')){const G=GUIDES[n.d]&&GUIDES[n.d][n.id],tt=G&&G.topics.find(x=>x.id===tid);let p=$('#guruPrint');if(!p){p=document.createElement('div');p.id='guruPrint';document.body.appendChild(p)}
    p.innerHTML=`<p class="pkick">${esc(DOM[n.d].name)} · ${esc(n.s)}</p><h1>${esc(tt?tt.title:tid)}: the Guru’s path</h1>${guruBody(n,tid,t,true)}`;document.body.classList.add('gprint');
    const done=()=>{document.body.classList.remove('gprint');removeEventListener('afterprint',done)};addEventListener('afterprint',done);try{window.print()}catch(err){done()}}}

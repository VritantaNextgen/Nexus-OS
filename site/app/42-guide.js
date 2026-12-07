/* ---------- Guide: a written chapter per skill, one page per topic (data/guides/<domain>.json) ----------
   Each topic: plain-language explanation, a picture-it analogy, a worked example with its real output
   (and "Try it" in the playground for JavaScript, SQL and Python), common mistakes, key terms, a one-question
   check and a summary. Guides load per island, only when a skill room of that island opens. */
let GUIDES={},GWAIT={},GINDEX=null,GOPEN=null,TRY=null;
const loadGuide=d=>GUIDES[d]?Promise.resolve(GUIDES[d]):GWAIT[d]||(GWAIT[d]=fetch('data/guides/'+d+'.json').then(r=>{if(!r.ok)throw new Error('guide');return r.json()}).then(j=>GUIDES[d]=j).catch(e=>{GWAIT[d]=null;throw e}));
const GLV={core:'Core',important:'Important',advanced:'Advanced'};
const PLAYLANG={javascript:'js',js:'js',sql:'sql',python:'py',py:'py'};
const CODELANG={js:'JavaScript',javascript:'JavaScript',py:'Python',python:'Python',sql:'SQL',c:'C',cpp:'C++',java:'Java',csharp:'C#',bash:'Bash',html:'HTML',css:'CSS',text:'Text',json:'JSON',yaml:'YAML',powershell:'PowerShell'};
/* a small, safe markdown: everything is escaped first; only these marks become tags */
function mdInline(s){return esc(s).replace(/`([^`]+)`/g,'<code>$1</code>').replace(/\*\*([^*]+)\*\*/g,'<b>$1</b>').replace(/(^|[\s(])_([^_]+)_(?=[\s).,;:!?]|$)/g,'$1<i>$2</i>')}
function md(t){
  const L=String(t||'').replace(/\r/g,'').split('\n'),out=[];let i=0;
  while(i<L.length){const l=L[i];
    if(/^```/.test(l)){const lang=l.slice(3).trim();const buf=[];i++;while(i<L.length&&!/^```/.test(L[i]))buf.push(L[i++]);i++;
      out.push(`<pre class="gcode"${lang?` data-lang="${esc(CODELANG[lang]||lang)}"`:''}><code>${esc(buf.join('\n'))}</code></pre>`);continue}
    if(/^\|/.test(l)){const rows=[];while(i<L.length&&/^\|/.test(L[i]))rows.push(L[i++]);
      const cells=r=>{r=r.trim().replace(/^\|/,'').replace(/(?<!\\)\|$/,'');const o=[];let c='',tick=false;for(let j=0;j<r.length;j++){const ch=r[j];if(ch==='\\'&&r[j+1]==='|'){c+='|';j++;continue}if(ch==='`')tick=!tick;if(ch==='|'&&!tick){o.push(c.trim());c='';continue}c+=ch}o.push(c.trim());return o};const body=rows.filter(r=>!/^\|[\s:|-]+\|?$/.test(r));
      out.push(`<div class="gtable"><table><thead><tr>${cells(body[0]).map(c=>`<th>${mdInline(c)}</th>`).join('')}</tr></thead><tbody>${body.slice(1).map(r=>`<tr>${cells(r).map(c=>`<td>${mdInline(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`);continue}
    if(/^\s*[-*] /.test(l)){const it=[];while(i<L.length&&/^\s*[-*] /.test(L[i]))it.push(L[i++].replace(/^\s*[-*] /,''));out.push(`<ul>${it.map(x=>`<li>${mdInline(x)}</li>`).join('')}</ul>`);continue}
    if(/^\s*\d+[.)] /.test(l)){const it=[];while(i<L.length&&/^\s*\d+[.)] /.test(L[i]))it.push(L[i++].replace(/^\s*\d+[.)] /,''));out.push(`<ol>${it.map(x=>`<li>${mdInline(x)}</li>`).join('')}</ol>`);continue}
    if(/^#{1,4} /.test(l)){out.push(`<h5>${mdInline(l.replace(/^#+ /,''))}</h5>`);i++;continue}
    if(!l.trim()){i++;continue}
    const p=[];while(i<L.length&&L[i].trim()&&!/^(```|\||\s*[-*] |\s*\d+[.)] |#{1,4} )/.test(L[i]))p.push(L[i++]);out.push(`<p>${mdInline(p.join(' '))}</p>`)}
  return out.join('')}
const gRead=id=>Array.isArray(S.guide[id])?S.guide[id]:[];
function guideTopicHtml(n,t,k){
  const ex=t.example,pl=ex&&PLAYLANG[ex.lang],rd=gRead(n.id).includes(t.id),ck=t.check;
  return`<details class="gtopic" id="gt-${esc(t.id)}" data-gt="${esc(t.id)}"${k===0||GOPEN===t.id?' open':''}>
<summary><span class="gnum">${k+1}</span><span class="gtitle">${esc(t.title)}</span><span class="lvl lv-${esc(t.level||'core')}">${GLV[t.level]||'Core'}</span>${rd?'<span class="gdone" aria-label="read">✓</span>':''}</summary>
<div class="gbody">${md(t.body)}
${t.analogy?`<div class="ganalogy">${ARTIX['topic-'+n.d+'-'+t.id]?artImg('topic-'+n.d+'-'+t.id,'gpic'):''}<b>Picture it</b><p>${mdInline(t.analogy)}</p></div>`:''}
${ex?`<div class="gex"><div class="gexh"><b>Example</b><span>${esc(CODELANG[ex.lang]||ex.lang||'')}</span>${pl?`<button type="button" class="btn sm" data-try="${esc(t.id)}">Try it yourself</button>`:''}</div>${ex.note?`<p class="small muted">${mdInline(ex.note)}</p>`:''}<pre class="gcode"><code>${esc(ex.code)}</code></pre>${ex.output!=null&&ex.output!==''?`<div class="gout"><b>Output</b><pre><code>${esc(ex.output)}</code></pre></div>`:''}</div>`:''}
${t.mistakes&&t.mistakes.length?`<h5>Common mistakes</h5><ul class="gmis">${t.mistakes.map(m=>`<li>${mdInline(m)}</li>`).join('')}</ul>`:''}
${t.terms&&t.terms.length?`<h5>Key terms</h5><dl class="gterms">${t.terms.map(x=>`<dt>${esc(x.term)}</dt><dd>${mdInline(x.def)}</dd>`).join('')}</dl>`:''}
${ck?`<div class="gcheck" data-gq="${esc(t.id)}"><h5>Quick check</h5><p>${mdInline(ck.q)}</p><div class="gopts">${ck.options.map((o,j)=>`<button type="button" class="opt" data-ga="${j}">${mdInline(o)}</button>`).join('')}</div><p class="gwhy" hidden></p></div>`:''}
${t.summary?`<div class="gsum"><b>In short</b><p>${mdInline(t.summary)}</p></div>`:''}</div></details>`}
function renderGuide(n){
  const box=$('#guideBox');if(!box)return;
  loadGuide(n.d).then(g=>{const G=g&&g[n.id];if(!box.isConnected||S.node!==n.id)return;
    if(!G||!Array.isArray(G.topics)||!G.topics.length){box.innerHTML='';return}
    const rd=gRead(n.id).filter(x=>G.topics.some(t=>t.id===x)).length,mins=Math.max(1,Math.round(G.topics.reduce((a,t)=>a+String(t.body||'').split(/\s+/).length+80,0)/200));
    box.innerHTML=`<section class="guide" aria-label="Guide"><div class="ghead"><h4>Guide</h4><span class="muted small">${G.topics.length} topics · about ${mins} min · ${rd} read</span></div>
${G.intro?`<div class="gintro">${md(G.intro)}</div>`:''}
<nav class="gtoc" aria-label="Topics">${G.topics.map((t,k)=>`<a href="#gt-${esc(t.id)}" data-gjump="${esc(t.id)}" class="chip${gRead(n.id).includes(t.id)?' done':''}"><span class="lvdot lv-${esc(t.level||'core')}"></span>${k+1}. ${esc(t.title)}</a>`).join('')}</nav>
${G.topics.map((t,k)=>guideTopicHtml(n,t,k)).join('')}</section>`;
    if(GOPEN){const el=document.getElementById('gt-'+GOPEN);GOPEN=null;if(el){el.open=true;markRead(n.id,el.dataset.gt);el.scrollIntoView({block:'start',behavior:'smooth'})}}
    else markRead(n.id,G.topics[0].id,true);
  }).catch(()=>{if(box.isConnected)box.innerHTML='<p class="empty">The guide didn’t load. Check your connection, then reload.</p>'})}
function markRead(id,tid,quiet){const a=gRead(id);if(a.includes(tid))return;S.guide[id]=a.concat(tid);S.cnt.guide=(S.cnt.guide||0)+1;save();if(!quiet){const el=document.querySelector(`#gt-${CSS.escape(tid)} summary`);if(el&&!el.querySelector('.gdone'))el.insertAdjacentHTML('beforeend','<span class="gdone" aria-label="read">✓</span>');const c=document.querySelector(`[data-gjump="${CSS.escape(tid)}"]`);if(c)c.classList.add('done')}}
document.addEventListener('toggle',e=>{const d=e.target;if(d&&d.classList&&d.classList.contains('gtopic')&&d.open&&ROUTE==='skill')markRead(S.node,d.dataset.gt)},true);
document.addEventListener('click',e=>{
  const j=e.target.closest('[data-gjump]');if(j){e.preventDefault();const d=document.getElementById('gt-'+j.dataset.gjump);if(d){d.open=true;d.scrollIntoView({block:'start',behavior:'smooth'})}return}
  const tb=e.target.closest('[data-try]');if(tb){const n=NODE[S.node],G=GUIDES[n.d]&&GUIDES[n.d][n.id],t=G&&G.topics.find(x=>x.id===tb.dataset.try);if(!t||!t.example)return;
    TRY={id:n.id,snippet:{title:t.title,lang:PLAYLANG[t.example.lang],code:t.example.code,expect:t.example.output||'',task:'Change the example, predict the output, then run it.'}};
    RTAB='practice';PMODE='code';renderDetail();const h=$('#playHost');if(h)h.scrollIntoView({block:'start',behavior:'smooth'});return}
  const ga=e.target.closest('.gcheck [data-ga]');if(ga){const box=ga.closest('.gcheck'),n=NODE[S.node],G=GUIDES[n.d]&&GUIDES[n.d][n.id],t=G&&G.topics.find(x=>x.id===box.dataset.gq);if(!t||box.dataset.done)return;
    const k=+ga.dataset.ga,ok=k===t.check.answer;box.dataset.done='1';box.querySelectorAll('[data-ga]').forEach(b=>{const j=+b.dataset.ga;b.disabled=true;if(j===t.check.answer)b.classList.add('right');else if(j===k)b.classList.add('wrong')});
    const w=box.querySelector('.gwhy');w.hidden=false;w.innerHTML=`<b>${ok?'Right.':'Not quite.'}</b> ${mdInline(t.check.why||'')}`;if(ok){S.cnt.gchecks=(S.cnt.gchecks||0)+1;save()}}
});
/* palette: every guide topic is searchable (data/guides/index.json is small and loads at start) */
function guideIndex(){return GINDEX||[]}

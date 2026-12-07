/* ---------- Present: any skill as a slide deck, built at runtime from its guide topics ----------
   Route #present-<skill-slug>. Slides: a title, one per topic (key idea, picture it, example with output, in short),
   up to three quiz slides from the topics' quick checks, and a closing "remember / watch out" slide.
   Arrow keys, Space, Home/End, N for speaker notes, F for full screen, P to print; @media print gives one slide per page. */
let PRES=null;
const PR_MAXW=60;
function prKey(t){ // the first plain paragraph of the topic, cut at a sentence near PR_MAXW words
  const paras=String(t.body||'').replace(/\r/g,'').split(/\n\s*\n/).map(x=>x.trim()).filter(x=>x&&!/^(```|\||\s*[-*] |\s*\d+[.)] |#)/.test(x));
  const p=(paras[0]||t.summary||'').replace(/\n/g,' ');const ss=p.match(/[^.!?]+[.!?]+(\s|$)|[^.!?]+$/g)||[p];let out='';
  for(const s of ss){if(out&&(out+s).split(/\s+/).length>PR_MAXW)break;out+=s}
  return out.trim()}
const prCode=(ex)=>{const lines=String(ex.code||'').split('\n');return lines.length>18?lines.slice(0,18).join('\n')+'\n…':ex.code};
function prSlides(n,G){
  const d=DOM[n.d],ts=G?G.topics:[],sl=[],k=byDom(n.d).findIndex(x=>x.id===n.id)+1;
  sl.push({kind:'title',h:`<div class="pr-title"><div><p class="pr-kick">${esc(d.name)} island · skill ${k} of 8</p><h2>${esc(n.t)}</h2><p class="pr-aha">${esc(n.aha)}</p><p class="pr-meta">${ts.length} topic${ts.length===1?'':'s'} · ${Math.min(3,ts.filter(t=>t.check).length)} quick questions</p></div><div class="pr-fig">${artOr('scene-'+slugOf(n.id),artOr('concept-'+slugOf(n.id),miniArt(n.d),'pr-art'),'pr-art')}</div></div>`,notes:G&&G.intro?md(G.intro):esc(n.aha)});
  ts.forEach((t,i)=>{const ex=t.example,code=ex&&ex.code;
    const left=`<div class="pr-col"><h3 class="pr-lab">Key idea</h3><p class="pr-key">${mdInline(prKey(t))}</p>${t.analogy?`<div class="pr-pic"><h3 class="pr-lab">Picture it</h3><p>${mdInline(t.analogy)}</p></div>`:''}</div>`;
    const right=code?`<div class="pr-col pr-ex"><h3 class="pr-lab">Example <span>${esc(CODELANG[ex.lang]||ex.lang||'')}</span></h3><pre class="pr-code"><code>${esc(prCode(ex))}</code></pre>${ex.output!=null&&ex.output!==''?`<div class="pr-out"><b>Output</b><pre><code>${esc(String(ex.output).split('\n').slice(0,8).join('\n'))}</code></pre></div>`:''}</div>`
      :t.terms&&t.terms.length?`<div class="pr-col"><h3 class="pr-lab">Key terms</h3><dl class="pr-terms">${t.terms.slice(0,5).map(x=>`<dt>${esc(x.term)}</dt><dd>${mdInline(x.def)}</dd>`).join('')}</dl></div>`:'';
    sl.push({kind:'topic',h:`<header class="pr-head"><span class="pr-num">${i+1}</span><h2>${esc(t.title)}</h2><span class="lvl lv-${esc(t.level||'core')}">${GLV[t.level]||'Core'}</span></header><div class="pr-grid${right?'':' one'}">${left}${right}</div>${t.summary?`<footer class="pr-sum"><b>In short</b> ${mdInline(t.summary)}</footer>`:''}`,
      notes:md(t.body)+(t.mistakes&&t.mistakes.length?`<h5>Common mistakes</h5><ul>${t.mistakes.map(m=>`<li>${mdInline(m)}</li>`).join('')}</ul>`:'')})});
  const cks=ts.filter(t=>t.check&&Array.isArray(t.check.options)&&t.check.options.length>1),pick=[];
  if(cks.length){const m=Math.min(3,cks.length);for(let j=0;j<m;j++)pick.push(cks[Math.floor((j+.5)*cks.length/m)])}
  pick.forEach((t,j)=>{const c=t.check;sl.push({kind:'quiz',ans:c.answer,h:`<header class="pr-head"><span class="pr-num q">?</span><h2>Quick question ${j+1} of ${pick.length}</h2><span class="pr-from">from “${esc(t.title)}”</span></header><p class="pr-q">${mdInline(c.q)}</p><div class="pr-opts">${c.options.map((o,x)=>`<button type="button" class="pr-opt" data-pq="${x}"><b>${'ABCD'[x]||x+1}</b><span>${mdInline(o)}</span></button>`).join('')}</div><p class="pr-why" hidden><b>Answer: ${'ABCD'[c.answer]}.</b> ${mdInline(c.why||'')}</p><p class="pr-hint">Ask the room first. Select an option or press R to reveal.</p>`,notes:`<p><b>Answer: ${'ABCD'[c.answer]}.</b> ${mdInline(c.why||'')}</p>`})});
  sl.push({kind:'end',h:`<div class="pr-end"><div><h3 class="pr-lab">Remember</h3><p class="pr-aha">${esc(n.aha)}</p></div><div><h3 class="pr-lab">Watch out for</h3><ul class="pr-mis">${n.mis.map(m=>`<li>${esc(m)}</li>`).join('')}</ul></div><p class="pr-next">Next: practise ${esc(n.s)} in Nexus, then try ${esc(SIM[d.sim].name)}.</p></div>`,notes:'<p>Close by asking each person to say the key idea in one sentence of their own.</p>'});
  return sl}
function openPresent(id){
  const n=NODE[id],v=$('#v-present');v.style.setProperty('--dc',DOM[n.d].color);
  if(PRES&&PRES.id===id&&PRES.sl){prRender();return}
  PRES={id,i:0,sl:null,notes:false};
  v.innerHTML=`<div class="pr-shell"><div class="pr-stage"><section class="slide on"><p class="pr-kick">Preparing the slides…</p></section></div></div>`;
  loadGuide(n.d).then(g=>{if(!PRES||PRES.id!==id)return;PRES.sl=prSlides(n,g&&g[n.id]);prBuild()})
  .catch(()=>{if(!PRES||PRES.id!==id)return;PRES.sl=prSlides(n,null);prBuild();toast('The written guide didn’t load, so this deck has only the title and summary.')});
}
function closePresent(){if(!PRES)return;PRES=null;try{if(document.fullscreenElement)document.exitFullscreen()}catch(e){}const v=$('#v-present');if(v)v.innerHTML=''}
function prBuild(){
  const n=NODE[PRES.id],d=DOM[n.d],v=$('#v-present'),T=PRES.sl.length;
  v.innerHTML=`<div class="pr-shell"><div class="pr-bar" aria-hidden="true"><i></i></div>
<h1 class="sr" tabindex="-1">${esc(n.t)}: slides</h1>
<div class="pr-stage" aria-live="polite">${PRES.sl.map((s,i)=>`<section class="slide k-${s.kind}" data-i="${i}" aria-label="Slide ${i+1} of ${T}"><div class="pr-in">${s.h}</div><span class="pr-foot"><span class="dot" style="--dc:${d.color}"></span>${esc(n.s)} · ${i+1} / ${T}</span></section>`).join('')}</div>
<aside class="pr-notes" hidden aria-label="Speaker notes"></aside>
<div class="pr-ctl" role="toolbar" aria-label="Slide controls"><a class="btn sm ghost" href="#skill-${slugOf(n.id)}" data-pr="exit" aria-label="Leave the slides">${ic('close',18)}</a><button type="button" class="btn sm ghost" data-pr="prev" aria-label="Previous slide">←</button><span class="pr-pos"></span><button type="button" class="btn sm" data-pr="next" aria-label="Next slide">→</button><button type="button" class="btn sm ghost" data-pr="notes" aria-pressed="false">Notes</button><button type="button" class="btn sm ghost pr-fs" data-pr="fs">Full screen</button><button type="button" class="btn sm ghost" data-pr="print">Print or PDF</button></div></div>`;
  prRender();v.querySelector('h1').focus({preventScroll:true});
}
function prRender(){
  if(!PRES||!PRES.sl)return;const v=$('#v-present'),T=PRES.sl.length,i=PRES.i;
  v.querySelectorAll('.slide').forEach(s=>s.classList.toggle('on',+s.dataset.i===i));
  const bar=v.querySelector('.pr-bar i');if(bar)bar.style.width=((i+1)/T*100)+'%';
  const pos=v.querySelector('.pr-pos');if(pos)pos.textContent=`${i+1} / ${T}`;
  v.querySelector('[data-pr=prev]').disabled=i===0;v.querySelector('[data-pr=next]').disabled=i===T-1;
  const nt=v.querySelector('.pr-notes');nt.hidden=!PRES.notes;v.querySelector('[data-pr=notes]').setAttribute('aria-pressed',String(PRES.notes));
  if(PRES.notes)nt.innerHTML=`<h2>Notes for slide ${i+1}</h2>${PRES.sl[i].notes||''}`;
  const on=v.querySelector('.slide.on .pr-in');if(on)on.scrollTop=0;
}
function prGo(k){if(!PRES||!PRES.sl)return;const i=Math.max(0,Math.min(PRES.sl.length-1,PRES.i+k));if(i!==PRES.i){PRES.i=i;prRender()}}
function prReveal(pick){const s=$('#v-present .slide.on.k-quiz');if(!s)return;const a=PRES.sl[PRES.i].ans;
  s.querySelectorAll('[data-pq]').forEach(b=>{const x=+b.dataset.pq;b.classList.toggle('right',x===a);b.classList.toggle('wrong',pick!=null&&x===pick&&x!==a);b.disabled=true});
  s.querySelector('.pr-why').hidden=false;s.querySelector('.pr-hint').hidden=true}
function prFull(){const v=$('#v-present');try{if(document.fullscreenElement)document.exitFullscreen();else v.requestFullscreen&&v.requestFullscreen().catch(()=>toast('Full screen is not available here.'))}catch(e){toast('Full screen is not available here.')}}
$('#v-present').addEventListener('click',e=>{
  const q=e.target.closest('[data-pq]');if(q){prReveal(+q.dataset.pq);return}
  const b=e.target.closest('[data-pr]');if(!b)return;const k=b.dataset.pr;
  if(k==='next')prGo(1);if(k==='prev')prGo(-1);if(k==='notes'){PRES.notes=!PRES.notes;prRender()}if(k==='fs')prFull();if(k==='print')window.print()});
{let sx=null,sy=0;const v=$('#v-present');
  v.addEventListener('pointerdown',e=>{if(e.pointerType==='mouse'||e.target.closest('button,a,pre'))return;sx=e.clientX;sy=e.clientY});
  v.addEventListener('pointerup',e=>{if(sx==null)return;const dx=e.clientX-sx,dy=e.clientY-sy;sx=null;if(Math.abs(dx)>50&&Math.abs(dx)>1.5*Math.abs(dy))prGo(dx<0?1:-1)})}
document.addEventListener('keydown',e=>{
  if(ROUTE!=='present'||!PRES||!$('#palette').hidden||e.ctrlKey||e.metaKey||e.altKey||(e.target.closest&&e.target.closest('input,textarea,select')))return;
  const k=e.key;
  if(k==='Escape'){e.preventDefault();e.stopImmediatePropagation();go('skill-'+slugOf(PRES.id));return}
  if(k==='ArrowRight'||k==='PageDown'||(k===' '&&!e.target.closest('button,a'))){e.preventDefault();prGo(1)}
  else if(k==='ArrowLeft'||k==='PageUp'){e.preventDefault();prGo(-1)}
  else if(k==='Home'){e.preventDefault();prGo(-999)}else if(k==='End'){e.preventDefault();prGo(999)}
  else if(k==='n'||k==='N'){PRES.notes=!PRES.notes;prRender()}else if(k==='f'||k==='F')prFull();else if(k==='r'||k==='R')prReveal(null);else if(k==='p'||k==='P'){e.preventDefault();window.print()}
});
document.addEventListener('fullscreenchange',()=>{const b=$('#v-present .pr-fs');if(b)b.textContent=document.fullscreenElement?'Exit full screen':'Full screen'});

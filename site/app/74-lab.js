// ---------- Algorithm Lab: every algorithm stepped through with its pseudocode (site/algos/; contract in docs/ALGO_BRIEF.md) ----------
let ALGIX=null,ALGWAIT=null,LABF='all',LABQ='';
const LAB={id:null,a:null,frames:[],i:0,timer:0,speed:1,raw:{},err:''};
const LABDOM=()=>[...new Set((ALGIX||[]).map(r=>r[2]))];
function loadAlgIndex(){if(ALGIX)return Promise.resolve(ALGIX);if(ALGWAIT)return ALGWAIT;return ALGWAIT=fetch('data/algos.json').then(r=>{if(!r.ok)throw new Error(r.status);return r.json()}).then(j=>{ALGIX=Array.isArray(j)?j:[];return ALGIX}).catch(e=>{ALGWAIT=null;throw e})}
const ALGFILE={};
function loadAlg(id){
  const row=(ALGIX||[]).find(r=>r[0]===id);if(!row)return Promise.reject(new Error('unknown algorithm'));
  const eng=window.NXALGO?Promise.resolve():loadScript('algos/engine.js');
  return eng.then(()=>NXALGO.get(id)?0:(ALGFILE[row[6]]||(ALGFILE[row[6]]=loadScript('algos/'+row[6]).catch(e=>{delete ALGFILE[row[6]];throw e})))).then(()=>{const a=NXALGO.get(id);if(!a)throw new Error(id);return a});
}
const algsFor=skill=>(ALGIX||[]).filter(r=>r[3]===skill);
const labSlug=id=>'lab-'+id;
const famArt=f=>'fam-'+String(f).toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');

function renderLabList(){
  const host=$('#labList');if(!host)return;
  if(!ALGIX){host.innerHTML='<p class="empty">Loading the algorithms…</p>';loadAlgIndex().then(renderLabList).catch(()=>{host.innerHTML='<p class="empty">The algorithm list could not load. Check your connection and reopen the Lab.</p>'});return}
  const doms=LABDOM(),q=LABQ.trim().toLowerCase();
  const rows=ALGIX.filter(r=>(LABF==='all'||r[2]===LABF)&&(!q||(r[1]+' '+r[4]+' '+(NODE[r[3]]?NODE[r[3]].s:'')).toLowerCase().includes(q)));
  const seen=Object.keys(S.lab).filter(k=>ALGIX.some(r=>r[0]===k)).length;
  $('#labCount').textContent=`${ALGIX.length} algorithms you can step through · ${seen} watched to the end`;
  $('#labDoms').innerHTML=[['all','All']].concat(doms.map(d=>[d,DOM[d]?DOM[d].name:d])).map(([k,l])=>`<button type="button" class="pill${LABF===k?' on':''}" data-labf="${k}" aria-pressed="${LABF===k}">${esc(l)}</button>`).join('');
  const fam={};rows.forEach(r=>{const k=r[2]+'|'+r[4];(fam[k]=fam[k]||[]).push(r)});
  host.innerHTML=rows.length?Object.entries(fam).map(([k,rs])=>{const [d,f]=k.split('|');return `<section class="lab-fam" style="--dc:${DOM[d]?DOM[d].color:'#888'}"><h3>${artImg(famArt(f),'famthumb','')}${esc(f)} <small>${esc(DOM[d]?DOM[d].name:d)}</small></h3><div class="lab-cards">${rs.map(r=>`<a class="lab-card${S.lab[r[0]]?' seen':''}" href="#${labSlug(r[0])}"><b>${esc(r[1])}</b><span>${esc(NODE[r[3]]?NODE[r[3]].s:'')}</span>${S.lab[r[0]]?'<i aria-label="watched">✓</i>':''}</a>`).join('')}</div></section>`}).join(''):'<p class="empty">No algorithm matches that search.</p>';
}
$('#v-lab').addEventListener('click',e=>{
  const f=e.target.closest('[data-labf]');if(f){LABF=f.dataset.labf;renderLabList();return}
  const c=e.target.closest('[data-lc]');if(c)labCtl(c.dataset.lc);
  const p=e.target.closest('[data-lp]');if(p&&LAB.a){const pr=LAB.a.presets[+p.dataset.lp];if(pr){LAB.raw=Object.assign(NXALGO.defaults(LAB.a),pr.values);labRun(true)}}
});
$('#v-lab').addEventListener('input',e=>{
  if(e.target.id==='labQ'){LABQ=e.target.value;renderLabList()}
  if(e.target.id==='labScrub'){labStop();LAB.i=+e.target.value;labDraw()}
  if(e.target.id==='labSpeed'){LAB.speed=+e.target.value;if(LAB.timer){labStop();labPlay()}}
});
$('#v-lab').addEventListener('submit',e=>{if(e.target.id!=='labForm')return;e.preventDefault();const fd=new FormData(e.target);LAB.raw={};for(const [k,v] of fd.entries())LAB.raw[k]=v;labRun(true)});
$('#v-lab').addEventListener('keydown',e=>{
  if(!LAB.a||e.target.closest('input,select,textarea,button'))return;
  if(e.key==='ArrowRight'){e.preventDefault();labCtl('next')}else if(e.key==='ArrowLeft'){e.preventDefault();labCtl('prev')}else if(e.key===' '){e.preventDefault();labCtl('play')}else if(e.key==='Home'){labCtl('first')}else if(e.key==='End'){labCtl('last')}
});

function openLab(id){
  labStop();
  if(!id){$('#labPlayer').hidden=true;$('#labHome').hidden=false;renderLabList();return}
  $('#labHome').hidden=true;$('#labPlayer').hidden=false;
  $('#labPlayer').innerHTML='<p class="empty">Loading…</p>';
  loadAlgIndex().then(()=>loadAlg(id)).then(a=>{if(ROUTE!=='lab')return;LAB.id=id;LAB.a=a;LAB.raw=NXALGO.defaults(a);LAB.err='';labShell();labRun(false)})
    .catch(()=>{$('#labPlayer').innerHTML=`<p class="empty">That algorithm could not load. <a href="#lab">Back to the Lab</a></p>`});
}
function labShell(){
  const a=LAB.a,d=DOM[a.domain],n=NODE[a.skill];
  const inputs=(a.inputs||[]).map(sp=>{const v=LAB.raw[sp.key];const id='li-'+sp.key;
    return `<label for="${id}">${esc(sp.label)}</label>`+(sp.type==='choice'?`<select id="${id}" name="${sp.key}">${sp.options.map(o=>`<option value="${esc(o[0])}" ${String(v)===o[0]?'selected':''}>${esc(o[1])}</option>`).join('')}</select>`:sp.type==='edges'?`<textarea id="${id}" name="${sp.key}" rows="2" spellcheck="false">${esc(v)}</textarea>`:`<input id="${id}" name="${sp.key}" value="${esc(v)}" spellcheck="false" autocomplete="off" ${sp.type==='int'?'inputmode="numeric"':''}>`)}).join('');
  $('#labPlayer').innerHTML=`<div class="lab-head" style="--dc:${d?d.color:'#888'}"><a href="#lab" class="btn ghost sm">← All algorithms</a><div><p class="kicker">${esc(a.family)} · ${esc(d?d.name:a.domain)}</p><h2 id="labTitle" tabindex="-1">${esc(a.name)}</h2></div>${n?`<a class="btn ghost sm" href="#skill-${slugOf(a.skill)}">Read the chapter: ${esc(n.s)}</a>`:''}</div>
<div class="lab-grid">
  <div class="lab-main sheet">
    <div class="lab-stage" id="labStage" tabindex="0" aria-label="Algorithm state. Left and right arrow keys step; space plays."></div>
    <p class="lab-note" id="labNote" aria-live="polite"></p>
    <div class="lab-ctl" role="group" aria-label="Playback">
      <button type="button" class="ib" data-lc="first" aria-label="First step">⏮</button><button type="button" class="ib" data-lc="prev" aria-label="Previous step">◀</button><button type="button" class="btn sm" data-lc="play" id="labPlay">▶ Play</button><button type="button" class="ib" data-lc="next" aria-label="Next step">▶</button><button type="button" class="ib" data-lc="last" aria-label="Last step">⏭</button>
      <input type="range" id="labScrub" min="0" max="0" value="0" aria-label="Step">
      <span id="labPos" class="lab-pos"></span>
      <select id="labSpeed" aria-label="Speed"><option value="0.5">0.5×</option><option value="1" selected>1×</option><option value="2">2×</option><option value="4">4×</option></select>
    </div>
  </div>
  <aside class="lab-side">
    <div class="sheet"><h3>Pseudocode</h3><ol class="lab-code" id="labCode">${a.code.map(l=>`<li><code>${esc(l)}</code></li>`).join('')}</ol></div>
    <div class="sheet"><h3>Try your own input</h3><form id="labForm" class="lab-form">${inputs}<p class="lab-err" id="labErr" role="alert"></p><button class="btn sm" type="submit">Run it</button></form>
      <div class="lab-pre">${(a.presets||[]).map((p,i)=>`<button type="button" class="pill" data-lp="${i}">${esc(p.label)}</button>`).join('')}</div></div>
    <div class="sheet">${artImg(famArt(a.family),'famcover')}<h3>How it works</h3><p>${esc(a.summary)}</p><dl class="lab-cx">${a.complexity.map(([k,v])=>`<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join('')}</dl></div>
  </aside>
</div>`;
  setTimeout(()=>{const h=$('#labTitle');h&&h.focus({preventScroll:true})},30);
}
function labRun(fromUser){
  const a=LAB.a;labStop();
  try{const inp=NXALGO.parseInput(a,LAB.raw);const r=NXALGO.run(a,inp);LAB.frames=r.frames;LAB.i=0;LAB.err=''}
  catch(e){LAB.err=String(e.message||e);if(!LAB.frames.length){LAB.frames=[{line:-1,note:'Fix the input to run the algorithm.',rows:[{cells:[]}]}]}}
  const er=$('#labErr');if(er)er.textContent=LAB.err;
  (a.inputs||[]).forEach(sp=>{const el=$('#li-'+sp.key);if(el)el.value=LAB.raw[sp.key]});
  const sc=$('#labScrub');if(sc){sc.max=String(Math.max(0,LAB.frames.length-1))}
  labDraw();if(fromUser&&!LAB.err)labPlay();
}
function labDraw(){
  const a=LAB.a,fr=LAB.frames[LAB.i];if(!a||!fr)return;
  const st=$('#labStage');const w=st?Math.max(260,st.clientWidth-24):700;
  try{st.innerHTML=NXALGO.renderFrame(a,fr,w)}catch(e){st.innerHTML='<p class="empty">This step could not be drawn.</p>'}
  $('#labNote').textContent=fr.note;
  document.querySelectorAll('#labCode li').forEach((li,k)=>{li.classList.toggle('on',k===fr.line);if(k===fr.line)li.setAttribute('aria-current','step');else li.removeAttribute('aria-current')});
  $('#labScrub').value=String(LAB.i);$('#labPos').textContent=`${LAB.i+1} / ${LAB.frames.length}`;
  $('#labPlay').textContent=LAB.timer?'⏸ Pause':LAB.i>=LAB.frames.length-1?'↺ Replay':'▶ Play';
  if(LAB.i>=LAB.frames.length-1&&LAB.frames.length>2&&!LAB.err&&!S.lab[LAB.id]){S.lab[LAB.id]=1;S.xp+=10;save();renderHud&&renderHud()}
}
function labStop(){if(LAB.timer){clearInterval(LAB.timer);LAB.timer=0}}
function labPlay(){
  labStop();if(LAB.i>=LAB.frames.length-1)LAB.i=0;
  LAB.timer=setInterval(()=>{if(LAB.i>=LAB.frames.length-1){labStop();labDraw();return}LAB.i++;labDraw()},Math.round((REDUCED?1400:900)/LAB.speed));labDraw();
}
function labCtl(k){
  if(!LAB.a)return;
  if(k==='play'){if(LAB.timer){labStop();labDraw()}else labPlay();return}
  labStop();
  if(k==='next')LAB.i=Math.min(LAB.frames.length-1,LAB.i+1);
  if(k==='prev')LAB.i=Math.max(0,LAB.i-1);
  if(k==='first')LAB.i=0;
  if(k==='last')LAB.i=LAB.frames.length-1;
  labDraw();
}
addEventListener('resize',()=>{if(ROUTE==='lab'&&LAB.a&&!$('#labPlayer').hidden)labDraw()});

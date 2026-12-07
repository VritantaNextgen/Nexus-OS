/* ---------- skill room: the lesson stage with learn / watch / practice / tutor / notes ---------- */
const LOADED={},LWAIT={};let curLesson=null,lessonInst=null,RTAB='learn';
function loadDomain(d){if(LOADED[d])return Promise.resolve();if(LWAIT[d])return LWAIT[d];return LWAIT[d]=new Promise(res=>{const s=document.createElement('script');s.src='lessons/'+d+'.js';s.onload=()=>{LOADED[d]=1;res()};s.onerror=()=>{LOADED[d]=1;res()};document.head.appendChild(s)})}
function renderLesson(force){
  const id=S.node,host=$('#lesson');if(!host||!window.NX)return;
  if(!force&&curLesson===id&&lessonInst)return;curLesson=id;
  lessonInst&&lessonInst.destroy();lessonInst=null;
  host.innerHTML='<div class="sheet" style="padding:22px"><p class="muted">Unfolding the lesson…</p></div>';
  loadDomain(NODE[id].d).then(()=>{if(curLesson!==id||ROUTE!=='skill')return;lessonInst=NX.play(host,id,{color:DOM[NODE[id].d].color,onDone:lessonDone,onBreak:(lid,b)=>{if(b&&!S.broke[lid]){S.broke[lid]=1;save()}}})});
}
function lessonDone(id){
  if(S.lessons[id])return;S.lessons[id]=1;S.xp+=60;dayLog().lessons++;
  if(!locked(id))S.pts[id]=Math.min(8,(S.pts[id]||0)+2);
  touchStreak();save();refreshProgress();toast(`Lesson finished: +60 XP${locked(id)?'':' and 2 folds'}`);
}
function renderRoom(){
  const n=NODE[S.node],d=DOM[n.d],ns=byDom(n.d),i=ns.findIndex(x=>x.id===n.id),prev=ns[i-1],next=ns[i+1];
  $('#v-skill').style.setProperty('--dc',d.color);
  $('#roomBar').innerHTML=`<nav class="crumb" aria-label="Breadcrumb"><a href="#atlas">Atlas</a><span aria-hidden="true">/</span><a href="#island-${d.id}">${esc(d.name)}</a><span aria-hidden="true">/</span><h1 tabindex="-1">${esc(n.s)}</h1></nav>
<div class="rnav"><a class="btn sm ghost" href="#present-${slugOf(n.id)}" title="Present this skill as slides">Present</a>${prev?`<a class="btn sm ghost" href="#skill-${slugOf(prev.id)}" aria-label="Previous skill: ${esc(prev.s)}">← ${esc(prev.s)}</a>`:''}${next?`<a class="btn sm ghost" href="#skill-${slugOf(next.id)}" aria-label="Next skill: ${esc(next.s)}">${esc(next.s)} →</a>`:''}<a class="btn sm ghost icon" href="#island-${d.id}" aria-label="Back to the island">${ic('close',18)}</a></div>`;
  renderLesson();renderDetail(true);
}
const TABS=[['learn','Learn'],['res','Resources'],['practice','Practise'],['tutor','Tutor'],['notes','Notes']];
let PMODE='q';
const readFor=id=>READ&&READ.skills&&READ.skills[id]||{read:[],practise:[]};
function chipFor(id){const n=NODE[id],d=DOM[n.d];return`<a class="chip" href="#skill-${slugOf(id)}"><span class="dot" style="--dc:${d.color}"></span>${esc(n.s)}<span class="muted">${n.d!==S.sel?esc(d.name):esc(locked(id)?'locked':LV[level(id)])}</span></a>`}
function detailHead(){const n=NODE[S.node],lv=level(n.id),lk=locked(n.id),need=n.pre.filter(p=>level(p)<2);
  return`<div class="dtag"><span class="dot" style="--dc:${DOM[n.d].color}"></span>${esc(DOM[n.d].name)}${S.lessons[n.id]?'<span class="donepill">Lesson finished</span>':''}</div><h2>${esc(n.t)}</h2><p style="margin:8px 0 0;font-weight:800">${lk?`Locked: practise ${esc(need.map(p=>NODE[p].s).join(' and '))} first`:esc(LV[lv])}<span class="muted" style="font-weight:600"> (${S.pts[n.id]||0} of 8 folds)</span></p><div class="folds" style="--dc:${DOM[n.d].color}">${[1,2,3,4].map(k=>`<i class="${k<=lv?'f':''}" style="width:30px;height:8px"></i>`).join('')}</div>`}
function renderDetail(full){
  if(ROUTE!=='skill')return;
  const n=NODE[S.node],el=$('#detail');el.style.setProperty('--dc',DOM[n.d].color);
  const cnt=k=>k==='res'?(LECT[n.id]||[]).length+(readFor(n.id).read||[]).length+(readFor(n.id).practise||[]).length:k==='practice'?qPractice(n.id).length:k==='notes'&&S.notes[n.id]&&S.notes[n.id].trim()?1:0;
  const tabs=`<div class="rtabs" role="tablist" aria-label="Skill tools">${TABS.map(([k,l])=>`<button type="button" role="tab" id="tab-${k}" aria-controls="dBody" aria-selected="${k===RTAB}" data-tab="${k}">${l}${cnt(k)?`<span class="cnt">${k==='notes'?'•':cnt(k)}</span>`:''}</button>`).join('')}</div>`;
  if(full||!$('#dBody')){el.innerHTML=`<div id="dHead">${detailHead()}</div>${tabs}<div id="dBody" role="tabpanel"></div><div id="qa"></div>`}
  else{$('#dHead').innerHTML=detailHead();el.querySelector('.rtabs').outerHTML=tabs}
  renderTab();
}
function renderTab(){
  const n=NODE[S.node],b=$('#dBody');if(!b)return;
  b.setAttribute('aria-labelledby','tab-'+RTAB);
  document.querySelectorAll('#detail [data-tab]').forEach(x=>x.setAttribute('aria-selected',String(x.dataset.tab===RTAB)));
  $('#qa').hidden=!(RTAB==='practice'||RTAB==='tutor');
  const qs=qPractice(n.id),left=qs.filter(q=>!S.seen[q.id]).length,lk=locked(n.id);
  if(RTAB==='learn')b.innerHTML=`<p class="aha">${esc(n.aha)}</p>${ARTIX['concept-'+slugOf(n.id)]?`<figure class="cfig">${artImg('concept-'+slugOf(n.id),'concept')}</figure>`:''}
<h4>Three common misreadings</h4><ul class="mis">${n.mis.map(m=>`<li>${esc(m)}</li>`).join('')}</ul>
<div id="sketchBox"></div><div id="skillAlgos"></div><div id="guideBox"></div>
${n.pre.length?`<h4>Needs first</h4><div class="skl">${n.pre.map(chipFor).join('')}</div>`:''}
${(KIDS[n.id]||[]).length?`<h4>Opens up</h4><div class="skl">${KIDS[n.id].map(chipFor).join('')}</div>`:''}
<h4>What the ${esc(SIM[DOM[n.d].sim].name)} simulation records</h4><div class="tel">${n.tel.map(t=>`<code>${esc(t)}</code>`).join('')}</div>`;
  if(RTAB==='learn'){renderGuide(n);renderSkillAlgos(n);renderSketch(n)}
  if(RTAB==='res'){const vids=(()=>{const vs=LECT[n.id]||[];return vs.length?`<p class="muted small" style="margin-top:12px">Hand-picked lectures from independent creators. They open on YouTube.</p><div class="vids">${vs.map(v=>{const u=safeUrl(v.url),id=(String(v.url).match(/[?&]v=([\w-]{11})/)||[])[1];return u?`<a class="vid" href="${esc(u)}" target="_blank" rel="noopener" data-vid="1"><span class="th">${id?`<img src="https://i.ytimg.com/vi/${id}/mqdefault.jpg" alt="" loading="lazy" onerror="this.remove()">`:''}</span><span><b>${esc(v.title)}</b><small>${esc(v.channel)}, ${v.kind==='lecture'?'deep dive':'quick explainer'}</small><span class="w">${esc(v.why)}</span></span></a>`:''}).join('')}</div>`:`<p class="empty" style="margin-top:12px">${Object.keys(LECT).length?'No lectures for this skill yet.':'Loading lectures…'}</p>`})();
    const rd=readFor(n.id),lnk=(u,t)=>{const x=safeUrl(u);return x?`<a href="${esc(x)}" target="_blank" rel="noopener">${esc(t)}</a>`:esc(t)};
    const reads=(rd.read||[]).map(r=>`<li class="rd"><span class="rk ${r.access==='open'?'open':''}">${r.access==='open'?'Open book':'Free book'}</span><b>${lnk(r.url,r.part||r.title)}</b><small>${esc(r.title)}${r.by?`, ${esc(r.by)}`:''}${r.licence?` · ${esc(r.licence)}`:''}${r.level==='deeper'?' · go deeper':''}</small></li>`).join('');
    const prs=(rd.practise||[]).map(r=>`<li class="rd"><span class="rk pr">Practise</span><b>${lnk(r.url,r.title)}</b><small>${esc(r.what||'')}</small></li>`).join('');
    b.innerHTML=`<h4>Watch</h4>${vids}<h4>Read</h4>${reads?`<ul class="rdl">${reads}</ul>`:`<p class="empty">${READ===null?'Loading the reading list…':READ===false?'The reading list didn’t load.':'No chapter picked for this skill yet.'}</p>`}${prs?`<h4>Practise elsewhere</h4><ul class="rdl">${prs}</ul>`:''}<p class="muted small" style="margin-top:10px">Everything here is free to read. “Open book” means an open licence: you may share and adapt it (some only for non-commercial use).</p>`}
  const pm=`<div class="pills" role="group" aria-label="Practise with" style="margin-top:12px"><button type="button" class="pill" data-pm="q" aria-pressed="${PMODE==='q'}">Questions</button><button type="button" class="pill" data-pm="code" aria-pressed="${PMODE==='code'}">Run code</button></div>`;
  if(RTAB==='practice'&&PMODE==='code'){b.innerHTML=pm+'<div id="playHost" style="margin-top:12px"><p class="empty">Loading the playground…</p></div>';$('#qa').hidden=true;mountPlay(n.id,$('#playHost'))}
  else if(RTAB==='practice')b.innerHTML=pm+`<div class="acts"><button class="btn" data-a="practice" ${qs.length?'':'disabled'}>${QSTATE==='loading'?'Loading questions':QSTATE==='failed'?'Questions didn’t load':qs.length?`Practise ${qs.length} questions${left&&left<qs.length?` (${left} new)`:''}`:'No bank questions yet'}</button><button class="btn ghost tut" data-a="fresh">Fresh question from Claude</button></div>${QSTATE==='failed'?'<p class="muted">The question bank couldn’t be fetched. Check your connection, then reload. The lesson, lectures and notes still work.</p>':''}
${lk?'<p class="small muted" style="margin-top:8px">This skill is locked: practice still counts for XP, and folds start once its prerequisites are practised.</p>':''}`;
  if(RTAB==='tutor')b.innerHTML=`<p class="muted small tut" style="margin-top:12px">Ask anything about ${esc(n.s.toLowerCase())}. The tutor knows the lesson's mental model and the usual misreadings.</p><div class="acts"><button class="btn ghost tut" data-a="explain">Explain it another way</button></div>
<form class="ask tut" id="askF"><input id="askQ" type="text" placeholder="Ask the tutor" aria-label="Ask the tutor about ${esc(n.s)}" autocomplete="off"><button class="btn">Ask</button></form><p class="muted tutoff" style="margin-top:12px" hidden>The tutor isn’t switched on for this site yet. The lesson, practice, lectures and notes all work without it.</p>`;
  if(RTAB==='notes')b.innerHTML=`<label class="muted small" for="noteTA" style="display:block;margin:12px 0 6px">Your notes on ${esc(n.s)}. They stay on this device${SYNC==='db'?' and in your account':''}.</label><textarea id="noteTA" rows="9" placeholder="What clicked? What still feels shaky? A one-line summary in your own words is the best memory aid.">${esc(S.notes[n.id]||'')}</textarea><p class="small muted" id="noteSaved" aria-live="polite"></p>`;
  tutorUI();
}
let noteT=0;
$('#detail').addEventListener('input',e=>{if(e.target.id!=='noteTA')return;const id=S.node,v=e.target.value.slice(0,5000);clearTimeout(noteT);noteT=setTimeout(()=>{S.notes[id]=v;save();const s=$('#noteSaved');s&&(s.textContent='Saved.')},500)});
$('#detail').addEventListener('click',e=>{
  const t=e.target.closest('[data-tab]');if(t){RTAB=t.dataset.tab;renderTab();return}
  const pmb=e.target.closest('[data-pm]');if(pmb){PMODE=pmb.dataset.pm;renderTab();return}
  if(e.target.closest('[data-vid]')){S.cnt.videos++;save()}
  const a=e.target.closest('[data-a]');if(!a)return;const n=NODE[S.node];
  if(a.dataset.a==='practice'){const qs=qPractice(n.id).slice().sort((x,y)=>(S.seen[x.id]?1:0)-(S.seen[y.id]?1:0));runQuiz($('#qa'),qs,{title:n.s})}
  if(a.dataset.a==='explain')tutorExplain(n);
  if(a.dataset.a==='fresh')tutorQuestion(n)});
$('#detail').addEventListener('submit',e=>{e.preventDefault();const v=$('#askQ').value.trim();if(v)tutorAsk(NODE[S.node],v)});
$('#detail').addEventListener('keydown',e=>{const t=e.target.closest('[role=tab]');if(!t)return;const i=TABS.findIndex(x=>x[0]===RTAB);if(e.key==='ArrowRight'||e.key==='ArrowLeft'){e.preventDefault();RTAB=TABS[(i+(e.key==='ArrowRight'?1:TABS.length-1))%TABS.length][0];renderTab();$('#tab-'+RTAB)?.focus()}});

// ---------- code playground in the skill room (site/play/play.js; starter programs in data/snippets.json) ----------
let SNIPS=null,SNIPWAIT=null;
const loadSnips=()=>SNIPS?Promise.resolve(SNIPS):SNIPWAIT||(SNIPWAIT=fetch('data/snippets.json').then(r=>{if(!r.ok)throw new Error('snippets');return r.json()}).then(j=>SNIPS=j).catch(e=>{SNIPWAIT=null;throw e}));
const loadPlay=lang=>Promise.all([window.NXPlay&&NXPlay.mount?0:loadScript('play/play.js'),lang==='sql'&&!window.PaperSQL?loadScript('play/papersql.js'):0]);
function playOpts(id,s){return{snippet:s,saved:{...(S.code[id]||{})},
  onSave:(l,v)=>{const c=S.code[id]||(S.code[id]={});if(v==null)delete c[l];else c[l]=v;if(!Object.keys(c).length)delete S.code[id];save()},
  onRun:(l,ok)=>{if(ok){S.cnt.runs++;save()}}}}
function mountPlay(id,host){
  if(TRY&&TRY.id===id){const t=TRY;TRY=null;loadPlay(t.snippet.lang).then(()=>{if(S.node!==id||!host.isConnected)return;
    host.insertAdjacentHTML('beforebegin',`<p class="small muted" id="tryNote">Example from the guide: <b>${esc(t.snippet.title)}</b>. Your own saved program is untouched; <a href="#" data-pm="code">open it</a>.</p>`);
    NXPlay.mount(host,{snippet:t.snippet,saved:{},onSave:()=>{},onRun:(l,ok)=>{if(ok){S.cnt.runs++;save()}}})}).catch(()=>{if(host.isConnected)host.innerHTML='<p class="empty">The playground didn’t load.</p>'});return}
  loadSnips().then(sn=>{const s=sn&&sn[id];if(!s){host.innerHTML='<p class="empty">No starter program for this skill yet.</p>';return}
    return loadPlay(s.lang).then(()=>{if(S.node!==id||!host.isConnected)return;NXPlay.mount(host,playOpts(id,s))})})
  .catch(()=>{if(host.isConnected)host.innerHTML='<p class="empty">The playground didn’t load. Check your connection, then reload.</p>'});
}

function renderSkillAlgos(n){
  const host=$('#skillAlgos');if(!host)return;
  const draw=()=>{if(!$('#skillAlgos')||S.node!==n.id)return;const rs=algsFor(n.id);
    $('#skillAlgos').innerHTML=rs.length?`<div class="sheet" style="padding:14px 16px;margin:14px 0"><h3 style="margin:0">Watch it run</h3><p class="lead" style="margin:4px 0 0">Step through ${rs.length===1?'this algorithm':`these ${rs.length} algorithms`} line by line in the Algorithm Lab.</p><div class="skill-algos">${rs.map(r=>`<a class="pill" href="#lab-${r[0]}">${S.lab[r[0]]?'✓ ':''}${esc(r[1])}</a>`).join('')}</div></div>`:''};
  if(ALGIX)draw();else loadAlgIndex().then(draw).catch(()=>{});
}

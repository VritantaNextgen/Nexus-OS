/* ---------- Study path, revision sheets, interview shelf and projects ----------
   #path         every skill in one order that respects every prerequisite (tools/build.py puts it in CURR.path:
                 longest-prerequisite-chain depth first, then island order), three levels, a week-by-week plan at
                 8, 16 or 24 weeks, three goal tracks, and one Continue button
   #sheet-<d>    a one-page, printable revision sheet per island: the hand-written formula sheet (data/sheets.json)
                 and every guide topic's summary and key terms, bundled at build time into data/sheets.json
   #interview    data/interview.json (coding, concepts, aptitude, behavioural), bundled into data/shelf.json
   #projects     data/projects.json, with a persisted checklist per milestone (also #projects-<island>)
   The chosen track and pace, solved problems and ticked tasks live in S.path (00-core.js). */
let PATHIX=null,SHEETS=null,SHEETWAIT=null,SHELF=null,SHELFWAIT=null;
const IV={tab:'coding',skill:'',diff:'',pat:'',sec:'',n:30,an:40,focus:null,open:new Set(),apt:{},play:null,playId:null,judge:null};let PJD='';
const PLV=['Foundations','Core','Advanced'];
const PLVS=['How programs, data and machines work underneath.','The subjects every engineer is examined on.','Where the pieces combine into secure, large systems.'];
const PTRACK={
  full:{t:'Full engineer path',s:'All 64 skills, foundations first, with Algorithm Lab sessions and the System Design Studio where they fit.',w:16},
  placement:{t:'Placement prep in 8 weeks',s:'Data structures and algorithms, OOP, operating systems, databases and networks, with interview practice after each algorithms skill.',w:8},
  design:{t:'System design focus',s:'The networks, databases, concurrency, APIs and delivery that design rests on, then all ten Studio modules.',w:16}};
const PTARGET={
  placement:['prog.oop','prog.poly','prog.heap','prog.concurrency','dsa.complexity','dsa.linear','dsa.hashing','dsa.trees','dsa.heaps','dsa.sorting','dsa.graphs','dsa.paradigms','db.sql','db.normal','db.index','db.txn','db.isolation','os.sched','os.sync','os.deadlock','os.memory','os.replace','net.addressing','net.transport','net.app'],
  design:['swe.design','swe.cloud_ai','db.locking','db.isolation','net.app','os.deadlock','sec.pki','sec.network']};
/* Algorithm Lab sessions, each placed right after the skill it belongs to; the first ones are the Lab's "start here" */
const PLAB=[
  ['dsa.linear','Algorithm Lab, start here: arrays, stacks and lists',['two-pointer-pair-sum','sliding-window','stack-ops','queue-ops','singly-linked-list']],
  ['dsa.hashing','Algorithm Lab: hashing and string search',['hash-chaining','linear-probing','kmp']],
  ['dsa.trees','Algorithm Lab: trees',['bst-insert','tree-traversals','avl-insert']],
  ['dsa.sorting','Algorithm Lab: sorting',['bubble-sort','insertion-sort','merge-sort','quicksort-lomuto','counting-sort']],
  ['dsa.heaps','Algorithm Lab: heaps',['heap-insert','heap-extract','build-heap','heap-sort']],
  ['dsa.graphs','Algorithm Lab: graphs',['bfs','dfs','dijkstra','topo-kahn','kruskal']],
  ['dsa.paradigms','Algorithm Lab: dynamic programming and greedy',['fibonacci-dp','coin-change-min','knapsack-01','lcs','activity-selection']],
  ['os.sched','Algorithm Lab: CPU scheduling',['fcfs','sjf','round-robin','priority-p']],
  ['os.replace','Algorithm Lab: page replacement',['page-fifo','page-lru','page-optimal']],
  ['os.deadlock','Algorithm Lab: deadlock',['bankers-safety','deadlock-detection']],
  ['db.index','Algorithm Lab: B+ trees',['bplus-insert','bplus-range']],
  ['net.routing','Algorithm Lab: routing',['longest-prefix','distance-vector','link-state']],
  ['sec.crypto','Algorithm Lab: cryptography',['caesar','rsa','diffie-hellman','sha256']]];
const parr=x=>Array.isArray(x)?x:[];
const PATHORD=(()=>{const p=CURR.path;let order=p&&Array.isArray(p.order)&&p.order.length===N.length&&p.order.every(i=>NODE[i])?p.order:null;const lv={};
  if(order)order.forEach((i,k)=>{const l=p.level&&p.level[k];lv[i]=l===1||l===2?l:0});
  else{const dep={},f=i=>dep[i]!=null?dep[i]:(dep[i]=1+Math.max(-1,...NODE[i].pre.map(f)));N.forEach(n=>f(n.id));
    const di=Object.fromEntries(D.map((d,k)=>[d.id,k])),ni=Object.fromEntries(N.map((n,k)=>[n.id,k]));
    order=N.map(n=>n.id).sort((a,b)=>dep[a]-dep[b]||di[NODE[a].d]-di[NODE[b].d]||ni[a]-ni[b]);order.forEach(i=>lv[i]=dep[i]<=2?0:dep[i]<=4?1:2)}
  return{order,lv,pos:Object.fromEntries(order.map((i,k)=>[i,k]))}})();
const PSTUDIO=parr(CURR.path&&CURR.path.studio).filter(m=>Array.isArray(m)&&typeof m[1]==='string'&&Array.isArray(m[2])&&m[2].length);
const pclosure=ts=>{const out=new Set(),st=[...ts];while(st.length){const i=st.pop();if(!NODE[i]||out.has(i))continue;out.add(i);st.push(...NODE[i].pre)}return out};
const ptopics=id=>{const t=CURR.path&&CURR.path.topics&&CURR.path.topics[id];return t>0?t:GINDEX?GINDEX.filter(r=>r[0]===id).length||12:12};
const phrs=m=>{const h=m/60;return h<1?'under 1\u00a0h':h<10?(Math.round(h*2)/2).toString().replace('.5','½')+'\u00a0h':Math.round(h)+'\u00a0h'};
/* For other views: where a skill sits on the path, what it needs and what comes next ("You need / Next") */
function pathInfo(id){if(!NODE[id])return null;const k=PATHORD.pos[id],ix=PATHIX&&PATHIX[id],nx=PATHORD.order[k+1];
  return ix&&typeof ix==='object'?{step:ix.step,level:ix.level,pre:parr(ix.pre),next:ix.next||null}:{step:k+1,level:PLV[PATHORD.lv[id]],pre:NODE[id].pre.map(p=>[p,NODE[p].t]),next:nx?[nx,NODE[nx].t]:null}}

/* ---------- data: one bundled file for the sheets, one for the interview shelf and projects ---------- */
const pget=u=>fetch(u).then(r=>{if(!r.ok)throw new Error(u);return r.json()});
function loadSheets(){if(SHEETS)return Promise.resolve(SHEETS);return SHEETWAIT||(SHEETWAIT=pget('data/sheets.json').then(j=>{SHEETS=j&&typeof j==='object'&&j.islands?j:false;return SHEETS}).catch(e=>{SHEETWAIT=null;SHEETS=false;throw e}))}
function loadShelf(){if(SHELF)return Promise.resolve(SHELF);return SHELFWAIT||(SHELFWAIT=pget('data/shelf.json').then(j=>{SHELF=j&&typeof j==='object'?j:{};return SHELF}).catch(e=>{SHELFWAIT=null;SHELF=false;throw e}))}
const ivData=()=>SHELF&&SHELF.interview&&typeof SHELF.interview==='object'?SHELF.interview:null;
const ivCoding=()=>parr(ivData()&&ivData().coding).filter(q=>q&&typeof q.id==='string'&&typeof q.title==='string'&&q.prompt);
const ivFor=id=>ivCoding().filter(q=>q.skill===id);
const pjAll=()=>parr(SHELF&&SHELF.projects&&SHELF.projects.projects).filter(p=>p&&typeof p.id==='string'&&typeof p.title==='string');

/* ---------- the path ---------- */
function pathSteps(track){
  const set=track==='full'?null:pclosure(PTARGET[track]||[]),steps=[],labOk=id=>!ALGIX||ALGIX.some(r=>r[0]===id);
  const studio=(m,lv,anchor)=>steps.push({k:'studio',id:'dz:'+m[0],lv,anchor,title:'System Design Studio: '+m[1],d:'swe',ids:m[2].filter(x=>typeof x==='string'),min:20*m[2].length});
  PATHORD.order.forEach(id=>{if(set&&!set.has(id))return;const n=NODE[id],lv=PATHORD.lv[id];
    steps.push({k:'skill',id,lv,anchor:id,title:n.t,d:n.d,min:75+12*ptopics(id)});
    PLAB.filter(x=>x[0]===id).forEach(x=>{const al=x[2].filter(labOk);if(al.length)steps.push({k:'lab',id:'lab:'+id,lv,anchor:id,title:x[1],d:n.d,algos:al,min:10*al.length})});
    if(track==='placement'&&n.d==='dsa')steps.push({k:'iv',id:'iv:'+id,lv,anchor:id,title:'Interview practice: '+n.s,d:'dsa',qs:ivFor(id),skill:id,min:Math.max(90,30*ivFor(id).length)});
    if(track!=='placement'&&id==='swe.api')PSTUDIO.slice(0,2).forEach(m=>studio(m,lv,id));
    if(track!=='placement'&&id==='swe.design')PSTUDIO.slice(2).forEach(m=>studio(m,lv,id))});
  if(track==='placement'){
    steps.push({k:'iv',id:'iv:all',lv:2,anchor:null,title:'Interview shelf: concepts, aptitude and behavioural',d:'swe',qs:[],min:360});
    steps.push({k:'exam',id:'exam',lv:2,anchor:null,title:'Tests: sit a placement mock test',d:'swe',min:150})}
  steps.forEach(s=>{s.href=s.k==='skill'?'#skill-'+slugOf(s.id):s.k==='lab'?'#lab-'+(s.algos.find(a=>!S.lab[a])||s.algos[0]):s.k==='studio'?'#design-'+(s.ids.find(i=>S.design.read[i]!==1)||s.ids[0]):s.k==='iv'?(s.skill?'#interview-'+slugOf(s.skill):'#interview'):'#tests-placement'});
  return steps}
function stepProg(s){
  if(s.k==='lab')return[s.algos.filter(a=>S.lab[a]).length,s.algos.length];
  if(s.k==='studio')return[s.ids.filter(i=>S.design.read[i]===1).length,s.ids.length];
  if(s.k==='iv')return[s.qs.filter(q=>S.path.solved[q.id]).length,s.qs.length];
  if(s.k==='exam')return[Object.values(S.exams).some(x=>x&&x.total)||Object.keys(S.tests||{}).some(k=>/^pl-/.test(k))?1:0,1];
  return[level(s.id),4]}
function stepState(s){
  if(s.k==='skill'){const lv=level(s.id);if(lv>=4)return'mastered';if(locked(s.id))return'locked';if(lv>=2&&S.lessons[s.id])return'done';return lv>0||S.lessons[s.id]||(S.guide[s.id]||[]).length?'progress':'ready'}
  const[h,n]=stepProg(s);if(n&&h>=n)return'done';if(s.anchor&&locked(s.anchor))return'locked';return h?'progress':'ready'}
const PSTL={locked:'Locked',ready:'Ready',progress:'In progress',done:'Done',mastered:'Mastered'};
const stepLabel=(s,st)=>s.k==='skill'&&st==='done'?'Practised':PSTL[st];
function pathPlan(){const P=S.path,steps=pathSteps(P.track),W=P.weeks,tot=steps.reduce((a,s)=>a+s.min,0),per=tot/W;let cum=0;
  steps.forEach(s=>{s.wk=Math.min(W-1,Math.floor((cum+s.min/2)/per));cum+=s.min;s.st=stepState(s)});
  const next=steps.find(s=>s.st==='ready'||s.st==='progress')||steps.find(s=>s.st==='done')||null;return{steps,W,tot,next}}
function pathContinue(){const{next}=pathPlan();return next?next.href:'#path'}
const PKIND={skill:'Skill',lab:'Lab',studio:'Studio',iv:'Interview',exam:'Exam'};
function stepHtml(s,i,nx){
  const st=s.st,d=DOM[s.d]||DOM.swe,need=s.k==='skill'&&st==='locked'?NODE[s.id].pre.filter(p=>level(p)<2):s.anchor&&st==='locked'?[s.anchor]:[];
  const[h,n]=stepProg(s),prog=s.k==='skill'?(st==='locked'||st==='ready'?'':` · ${S.pts[s.id]||0} of 8 folds`):n?` · ${h} of ${n}`:'';
  const mark=st==='done'||st==='mastered'?'✓':st==='locked'?'<svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true"><rect x="5" y="11" width="14" height="10" rx="2" fill="currentColor"/><path d="M8 11V8a4 4 0 0 1 8 0v3" fill="none" stroke="currentColor" stroke-width="2.4"/></svg>':i+1;
  return`<li class="pst s-${st}${s===nx?' next':''} k-${s.k}" style="--dc:${d.color}" id="ps-${i+1}"><a href="${esc(s.href)}"><span class="pn" aria-hidden="true">${mark}</span><span class="pt"><span class="pk">${PKIND[s.k]}${s.k==='skill'?' · '+esc(d.name):''}</span><b>${esc(s.title)}</b><small><span class="pstate">${stepLabel(s,st)}</span>${prog} · about ${phrs(s.min)}</small>${need.length?`<small class="pneed">Needs ${esc(need.map(p=>NODE[p].s).join(' and '))} practised first</small>`:''}${s===nx?'<small class="pnow">Your next step</small>':''}</span><span class="vh">, step ${i+1}${s===nx?', your next step':''}</span></a></li>`}
function renderPath(){
  const host=$('#pathBody');if(!host)return;if(!ALGIX)loadAlgIndex().then(()=>{if(ROUTE==='path')renderPath()}).catch(()=>{});
  if(S.path.track==='placement'&&!SHELF&&SHELF!==false)loadShelf().then(()=>{if(ROUTE==='path')renderPath()}).catch(()=>{});
  const P=S.path,{steps,W,tot,next}=pathPlan(),ni=next?steps.indexOf(next):-1,done=steps.filter(s=>s.st==='done'||s.st==='mastered').length;
  const lvFirst=[0,1,2].map(l=>steps.findIndex(s=>s.lv===l)),wkMin=Array.from({length:W},(_,w)=>steps.filter(s=>s.wk===w).reduce((a,s)=>a+s.min,0));
  const wkNow=next?next.wk:-1;
  let weeks='';for(let w=0;w<W;w++){const ws=steps.map((s,i)=>[s,i]).filter(([s])=>s.wk===w);
    weeks+=`<li class="pwk${w===wkNow?' now':''}" id="pw-${w+1}"><h3>Week ${w+1}<small>${ws.length?`${ws.length} step${ws.length>1?'s':''} · about ${phrs(wkMin[w])}`:'catch up and review'}</small>${w===wkNow?'<span class="phere">You are here</span>':''}</h3>${ws.length?`<ol class="psteps" start="${ws[0][1]+1}">${ws.map(([s,i])=>(lvFirst.includes(i)?`<li class="plvh" id="pl-${s.lv}"><b>Level ${s.lv+1}: ${PLV[s.lv]}</b><span>${PLVS[s.lv]}</span></li>`:'')+stepHtml(s,i,next)).join('')}</ol>`:''}</li>`}
  host.innerHTML=`<div class="ptop">
<div class="sheet pgo">${next?`<p class="pkick">Step ${ni+1} of ${steps.length} · week ${next.wk+1} of ${W}</p><a class="btn pcont" href="${esc(next.href)}" data-pcont><span>Continue</span><b>${esc(next.title)}</b></a>`:`<p class="pkick">Every step is done</p><p class="pdone">You have finished this track. Pick another goal, or sit a mock exam in the Journal.</p>`}
<div class="pmeter" role="img" aria-label="${done} of ${steps.length} steps done"><i style="width:${(done/Math.max(1,steps.length)*100).toFixed(1)}%"></i></div>
<p class="pstat"><b>${done}</b> of ${steps.length} steps done · about <b>${Math.round(tot/60)}&nbsp;h</b> of study, <b>${phrs(tot/W)}</b> a week over ${W} weeks</p>
<p class="small muted">Hours are estimates: a lesson and practice for each skill, plus about 12 minutes for each topic of its chapter.</p></div>
<div class="sheet pcfg"><h2 class="ph2">Your goal</h2><div class="ptracks" role="group" aria-label="Goal">${Object.entries(PTRACK).map(([k,t])=>`<button type="button" class="ptrack" data-ptrack="${k}" aria-pressed="${P.track===k}"><b>${esc(t.t)}</b><span>${esc(t.s)}</span></button>`).join('')}</div>
<h2 class="ph2">Your pace</h2><div class="pills ppace" role="group" aria-label="Pace">${[8,16,24].map(w=>`<button type="button" class="pill" data-pweeks="${w}" aria-pressed="${W===w}">${w} weeks<small>${phrs(tot/w)}/wk</small></button>`).join('')}</div></div></div>
<nav class="plvls" aria-label="Levels">${[0,1,2].map(l=>lvFirst[l]<0?'':`<a class="plv" href="#pl-${l}" data-pjump="pl-${l}"><b>Level ${l+1}: ${PLV[l]}</b><span>${steps.filter(s=>s.lv===l).length} steps · ${steps.filter(s=>s.lv===l&&(s.st==='done'||s.st==='mastered')).length} done</span></a>`).join('')}${wkNow>=0?`<a class="plv" href="#pw-${wkNow+1}" data-pjump="pw-${wkNow+1}"><b>This week</b><span>Week ${wkNow+1}</span></a>`:''}</nav>
<div class="pshelf"><a class="sheet pshelfc" href="#sheet-${esc(next?next.d:'prog')}"><b>Revision sheets</b><span>One printable page per island: formulas, every topic's summary and key terms.</span></a><a class="sheet pshelfc" href="#interview"><b>Interview shelf</b><span>Coding problems with hints and worked approaches, concept questions, aptitude and behavioural.</span></a><a class="sheet pshelfc" href="#tests"><b>Tests</b><span>Placement mocks, a sectional mock per island, a test per skill and timed coding rounds.</span></a><a class="sheet pshelfc" href="#projects"><b>Projects</b><span>Build something real on each island, milestone by milestone, with a checklist.</span></a></div>
<h2 class="ph2 pwh">The plan, week by week</h2><ol class="pweeks">${weeks}</ol>`;
}
$('#pathBody')?.addEventListener('click',e=>{
  const t=e.target.closest('[data-ptrack]');if(t){const k=t.dataset.ptrack;if(S.path.track!==k){S.path.track=k;S.path.weeks=PTRACK[k].w;save();renderPath();$(`[data-ptrack="${k}"]`)?.focus()}return}
  const w=e.target.closest('[data-pweeks]');if(w){S.path.weeks=+w.dataset.pweeks;save();renderPath();$(`[data-pweeks="${w.dataset.pweeks}"]`)?.focus();return}
  const j=e.target.closest('[data-pjump]');if(j){e.preventDefault();const el=document.getElementById(j.dataset.pjump);if(el){el.scrollIntoView({behavior:REDUCED?'auto':'smooth',block:'start'});const a=el.querySelector('a')||el;a.focus&&a.focus({preventScroll:true})}}});

/* ---------- revision sheets ---------- */
function sheetBody(d){
  if(SHEETS===false)return'<p class="empty">The revision sheet didn’t load. Check your connection, then reload.</p>';
  if(!SHEETS)return'<p class="empty">Unfolding the sheet…</p>';
  const F=SHEETS.formulas&&SHEETS.formulas[d],I=parr(SHEETS.islands&&SHEETS.islands[d]);
  const f=F&&parr(F.blocks).length?`<section class="shf" aria-labelledby="shf-h"><h2 id="shf-h">${esc(F.title||'Formula sheet')}</h2><div class="shf-cols">${parr(F.blocks).map(b=>`<div class="shfb"><h3>${esc(b.h)}</h3>${md(b.md)}</div>`).join('')}</div></section>`:'';
  const nt=I.reduce((a,x)=>a+parr(x.t).length,0);
  const s=I.filter(x=>NODE[x.id]).map(x=>`<section class="shs" aria-labelledby="shs-${slugOf(x.id)}"><h3 id="shs-${slugOf(x.id)}"><a href="#skill-${slugOf(x.id)}">${esc(NODE[x.id].t)}</a></h3>${parr(x.t).length?`<ul>${parr(x.t).map(([t,sum,terms])=>`<li><b>${esc(t)}.</b> ${mdInline(sum||'')}${parr(terms).length?`<span class="sht-terms">${parr(terms).map(([a,b])=>`<dfn>${esc(a)}</dfn>: ${mdInline(b)}`).join('; ')}</span>`:''}</li>`).join('')}</ul>`:'<p class="muted small">The chapter for this skill is still being written.</p>'}</section>`).join('');
  return f+`<section class="shsum" aria-labelledby="shsum-h"><h2 id="shsum-h">Every topic in a line <small>${nt} topics</small></h2><p class="muted small noprint">Each line is the topic's own summary, then its key terms. Select a skill to open its room.</p><div class="shs-cols">${s}</div></section>`}
function markScroll(host){host.querySelectorAll('.gtable').forEach(t=>{const o=t.scrollWidth>t.clientWidth+2;t.classList.toggle('ovf',o);const p=t.previousElementSibling,has=p&&p.classList.contains('scue');if(o&&!has)t.insertAdjacentHTML('beforebegin','<p class="scue noprint" aria-hidden="true">scroll →</p>');if(!o&&has)p.remove()})}
function renderSheet(d){
  const host=$('#sheetBody'),dm=DOM[d];if(!host||!dm)return;
  host.innerHTML=`<div class="shbar noprint"><nav class="crumb" aria-label="Breadcrumb"><a href="#path">Study path</a><span aria-hidden="true">/</span><span>Revision sheets</span></nav><div class="acts" style="margin:0"><button type="button" class="btn sm" data-sprint>Print or save as PDF</button><a class="btn sm ghost" href="#island-${d}">Open the island</a></div></div>
<div class="shisl noprint" role="group" aria-label="Choose an island">${D.map(x=>`<a class="chip" href="#sheet-${x.id}" style="--dc:${x.color}"${x.id===d?' aria-current="page"':''}><span class="dot"></span>${esc(x.name)}</a>`).join('')}</div>
<article class="sheet sht" style="--dc:${dm.color}"><header class="shh"><p class="pkick">Revision sheet</p><h1 id="shtH" tabindex="-1">${esc(dm.full)}</h1><p class="muted">${esc(dm.topics)}.</p></header><div id="shtBody">${sheetBody(d)}</div></article>`;
  markScroll(host);
  if(!SHEETS&&SHEETS!==false)loadSheets().catch(()=>{}).then(()=>{if(ROUTE==='sheet'&&$('#shtBody')&&$('#shtH').textContent===dm.full){$('#shtBody').innerHTML=sheetBody(d);markScroll(host)}})}
$('#sheetBody')?.addEventListener('click',e=>{if(e.target.closest('[data-sprint]'))window.print()});
addEventListener('resize',()=>{if(ROUTE==='sheet'&&$('#sheetBody'))markScroll($('#sheetBody'))});

/* ---------- interview shelf ---------- */
const IVLANG={python:'py',py:'py',javascript:'js',js:'js',sql:'sql'};
const IVDIFF=['easy','medium','hard'];
/* authors wrap long list items over several lines and use *italic*: join the continuation lines onto their item and
   turn *x* into _x_, so the guide's small markdown (42-guide.js) renders them as written */
function ivmd(t){const L=String(t||'').replace(/\r/g,'').split('\n'),out=[];let inItem=false,inCode=false;
  for(const l of L){if(/^```/.test(l)){inCode=!inCode;inItem=false;out.push(l);continue}
    if(inCode){out.push(l);continue}
    if(/^\s*([-*]|\d+[.)]) /.test(l)){inItem=true;out.push(l);continue}
    if(inItem&&l.trim()&&!/^(\||#{1,4} )/.test(l)){out[out.length-1]+=' '+l.trim();continue}
    inItem=false;out.push(l)}
  return md(out.join('\n').replace(/(^|[\s(])\*([^*\s][^*\n]*?)\*(?=[\s).,;:!?]|$)/gm,'$1_$2_'))}
function ivCard(q){
  const n=NODE[q.skill],d=n?DOM[n.d]:null,open=IV.open.has(q.id),solved=S.path.solved[q.id]===1,diff=IVDIFF.includes(q.difficulty)?q.difficulty:'';
  const code=q.code&&typeof q.code.src==='string'?q.code:null,lang=code?IVLANG[String(code.lang||'').toLowerCase()]:null,lab=typeof q.lab==='string'&&q.lab?q.lab:null;
  return`<article class="sheet ivc${solved?' solved':''}" id="ivc-${esc(q.id)}" data-ivid="${esc(q.id)}" style="--dc:${d?d.color:'var(--line)'}">
<header class="ivh"><h3>${esc(q.title)}</h3><div class="ivm">${diff?`<span class="ivd d-${diff}">${diff}</span>`:''}${n?`<a class="chip" href="#skill-${slugOf(q.skill)}"><span class="dot"></span>${esc(n.s)}</a>`:''}${solved?'<span class="donepill">Solved</span>':''}</div></header>
<div class="ivp">${ivmd(q.prompt)}</div>
${parr(q.examples).length?`<div class="ivx">${parr(q.examples).map((x,i)=>`<div><p class="ivl">Example ${i+1}</p><pre class="gcode"><code>Input:  ${esc(x&&x.in)}\nOutput: ${esc(x&&x.out)}</code></pre></div>`).join('')}</div>`:''}
${parr(q.hints).map((h,i)=>`<details class="ivhint"><summary>Hint ${i+1}</summary>${ivmd(h)}</details>`).join('')}
<div class="acts"><button type="button" class="btn sm${open?' ghost':''}" data-ivshow aria-expanded="${open}" aria-controls="ivs-${esc(q.id)}">${open?'Hide the approach':'Show approach'}</button><button type="button" class="btn sm ghost" data-ivsolved aria-pressed="${solved}">${solved?'✓ Solved':'Mark solved'}</button>${q.ntests>0?`<button type="button" class="btn sm ghost" data-ivsolve aria-expanded="${!!(IV.judge&&IV.judge.id===q.id)}">Solve here</button>`:''}</div>
<div class="ivjudge"></div>
<div class="ivsol" id="ivs-${esc(q.id)}"${open?'':' hidden'}>${open?`<h4>Approach</h4>${ivmd(q.approach||'')}
${code?`<h4>Solution</h4><pre class="gcode" data-lang="${esc(CODELANG[String(code.lang||'').toLowerCase()]||code.lang||'')}"><code>${esc(code.src)}</code></pre>`:''}
${q.complexity?`<p class="ivcx"><b>Complexity:</b> ${mdInline(q.complexity)}</p>`:''}
${parr(q.followups).length?`<h4>Follow-ups an interviewer may ask</h4><ul>${parr(q.followups).map(f=>`<li>${mdInline(f)}</li>`).join('')}</ul>`:''}
<div class="acts">${code&&lang?`<button type="button" class="btn sm" data-ivrun>Run it in the playground</button>`:''}${lab?`<a class="btn sm ghost" href="#lab-${esc(lab)}">Watch it in the Algorithm Lab</a>`:''}</div><div class="ivplay"></div>`:''}</div></article>`}
function ivPanel(){
  const v=ivData();if(SHELF===false)return'<p class="empty">The interview shelf didn’t load. Check your connection, then reload.</p>';
  if(!SHELF)return'<p class="empty">Unfolding the shelf…</p>';if(!v)return'<p class="empty">The interview shelf is still being written. The study path, revision sheets and every skill room work without it.</p>';
  const skillSel=list=>{const ids=[...new Set(list.map(q=>q.skill).filter(id=>NODE[id]))].sort((a,b)=>PATHORD.pos[a]-PATHORD.pos[b]);
    return`<label class="ivsel"><span>Skill</span><select data-ivskill><option value="">All skills (${list.length})</option>${ids.map(id=>`<option value="${id}"${IV.skill===id?' selected':''}>${esc(NODE[id].s)} (${list.filter(q=>q.skill===id).length})</option>`).join('')}</select></label>`};
  if(IV.tab==='coding'){const all=ivCoding(),qs=all.filter(q=>(!IV.skill||q.skill===IV.skill)&&(!IV.diff||q.difficulty===IV.diff)&&(!IV.pat||q.pattern===IV.pat)),sv=qs.filter(q=>S.path.solved[q.id]===1).length;
    const pats=[...new Set(all.map(q=>q.pattern).filter(x=>typeof x==='string'&&x))].sort();
    if(IV.focus){const k=qs.findIndex(q=>q.id===IV.focus);if(k>=IV.n)IV.n=k+1}
    const more=qs.length-IV.n;
    return`<div class="ivf">${skillSel(all)}${pats.length?`<label class="ivsel"><span>Pattern</span><select data-ivpat><option value="">All patterns (${all.length})</option>${pats.map(x=>`<option value="${esc(x)}"${IV.pat===x?' selected':''}>${esc(x.replace(/-/g,' '))} (${all.filter(q=>q.pattern===x).length})</option>`).join('')}</select></label>`:''}<div class="pills" role="group" aria-label="Difficulty">${[['','All'],['easy','Easy'],['medium','Medium'],['hard','Hard']].map(([k,l])=>`<button type="button" class="pill" data-ivdiff="${k}" aria-pressed="${IV.diff===k}">${l}</button>`).join('')}</div></div>
<p class="ivcount" aria-live="polite"><b>${sv}</b> of ${qs.length} solved${IV.skill||IV.diff||IV.pat?' in this filter':''}. Try each one on paper first; open a hint only when you are stuck. <i>Solve here</i> runs your code against hidden tests.</p>${qs.length?qs.slice(0,IV.n).map(ivCard).join(''):'<p class="empty">No coding problems match this filter.</p>'}${more>0?`<div class="acts ivmore"><button type="button" class="btn ghost" data-ivmore="n">Show ${Math.min(30,more)} more (${more} left)</button></div>`:''}`}
  if(IV.tab==='concept'){const all=parr(v.concept).filter(c=>c&&c.q&&c.a),qs=all.filter(c=>!IV.skill||c.skill===IV.skill);
    return`<div class="ivf">${skillSel(all)}</div>${qs.length?`<div class="ivlist">${qs.map(c=>{const n=NODE[c.skill];return`<details class="sheet ivq" style="--dc:${n?DOM[n.d].color:'var(--line)'}"><summary><span>${mdInline(c.q)}</span>${n?`<small>${esc(n.s)}</small>`:''}</summary><div class="iva">${ivmd(c.a)}</div></details>`}).join('')}</div>`:'<p class="empty">No concept questions for this skill yet.</p>'}`}
  if(IV.tab==='aptitude'){
    if(typeof testsLoad==='function'&&!TS&&!TSFAIL){testsLoad().catch(()=>{}).then(()=>{if(ROUTE==='interview'&&IV.tab==='aptitude')ivPanelOnly()});return'<p class="empty">Unfolding the aptitude questions…</p>'}
    const all=ivApt(),vis=all.filter(a=>!aptHeld(a.id)),hid=all.filter(a=>(!IV.sec||a.section===IV.sec)&&aptHeld(a.id)).length,P=(v.passages&&typeof v.passages==='object'&&v.passages)||{};
    const qs=vis.filter(a=>!IV.sec||a.section===IV.sec),groups=[],gi={};
    qs.forEach(a=>{const pid=a.passage_id&&P[a.passage_id]?a.passage_id:null;if(pid){if(gi[pid]==null){gi[pid]=groups.length;groups.push({pid,items:[]})}groups[gi[pid]].items.push(a)}else groups.push({items:[a]})});
    let shown=0;const page=[];for(const g of groups){if(shown>=IV.an)break;page.push(g);shown+=g.items.length}
    const card=a=>{const pick=IV.apt[a.id];return`<div class="sheet ivapt"><p class="ivl">${esc(String(a.topic||'Aptitude').replace(/-/g,' '))}${a.difficulty?` · ${esc(a.difficulty)}`:''}</p><div class="ivp">${ivmd(a.q)}</div><div class="ivopts" role="group" aria-label="Answers">${parr(a.options).map((o,i)=>`<button type="button" class="ivo${pick!=null?(i===a.answer?' right':i===pick?' wrong':''):''}" data-ivapt="${esc(a.id)}" data-i="${i}"${pick!=null?' disabled':''}><b>${'ABCDEF'[i]}</b> ${mdInline(o)}</button>`).join('')}</div>${pick!=null?`<div class="ivwhy" role="status"><b>${pick===a.answer?'Right.':'Not quite.'}</b> ${ivmd(a.why||'')}</div>`:''}</div>`};
    const secN=k=>vis.filter(a=>!k||a.section===k).length;
    return`<div class="ivf"><div class="pills" role="group" aria-label="Section">${[['','All'],['quant','Quantitative'],['logical','Logical'],['verbal','Verbal']].map(([k,l])=>`<button type="button" class="pill" data-ivsec="${k}" aria-pressed="${IV.sec===k}">${l} <small>${secN(k)}</small></button>`).join('')}</div></div>
<p class="ivcount">${qs.length} question${qs.length===1?'':'s'}. Choose an answer to see the working.${hid?` ${hid} more sit in placement mock papers you have not sat yet: each opens here once you sit its paper in <a href="#tests-placement">Tests</a>.`:''}</p>
${page.length?`<div class="ivlist">${page.map(g=>g.pid?`<section class="sheet ivpass" aria-label="Reading passage"><details open><summary>Passage <small>${g.items.length} question${g.items.length===1?'':'s'}</small></summary><div class="ivp">${ivmd(P[g.pid])}</div></details>${g.items.map(card).join('')}</section>`:card(g.items[0])).join('')}</div>`:`<p class="empty">${IV.sec==='verbal'&&hid?'Every verbal question is in a placement mock paper right now: sit one in Tests and its questions open here.':'No aptitude questions here yet.'}</p>`}${qs.length>shown?`<div class="acts ivmore"><button type="button" class="btn ghost" data-ivmore="an">Show more (${qs.length-shown} left)</button></div>`:''}`}
  const qs=parr(v.behavioural).filter(b=>b&&b.q);
  return qs.length?`<p class="ivcount">Write your own answer first, from a real project or team, then compare it with the outline.</p><div class="ivlist">${qs.map(b=>`<details class="sheet ivq"><summary><span>${mdInline(b.q)}</span></summary><div class="iva">${ivmd(b.how||'')}</div></details>`).join('')}</div>`:'<p class="empty">No behavioural questions yet.</p>'}
function renderInterview(){
  const host=$('#ivBody');if(!host)return;if(IV.play){IV.play.destroy();IV.play=null;IV.playId=null}ivJudgeOff();
  const v=ivData(),cnt={coding:ivCoding().length,concept:parr(v&&v.concept).length,aptitude:ivApt().filter(a=>!(typeof aptHeld==='function'&&aptHeld(a.id))).length,behavioural:parr(v&&v.behavioural).length};
  host.innerHTML=`${typeof miShelfLink==='function'?miShelfLink():''}<div class="rtabs ivtabs" role="tablist" aria-label="Kind of question">${[['coding','Coding'],['concept','Concepts'],['aptitude','Aptitude'],['behavioural','Behavioural']].map(([k,l])=>`<button type="button" role="tab" id="ivt-${k}" aria-controls="ivPanel" aria-selected="${IV.tab===k}" tabindex="${IV.tab===k?0:-1}" data-ivtab="${k}">${l}${cnt[k]?`<span class="cnt">${cnt[k]}</span>`:''}</button>`).join('')}</div><div id="ivPanel" role="tabpanel" aria-labelledby="ivt-${IV.tab}">${ivPanel()}</div>`;
  if(!SHELF&&SHELF!==false)loadShelf().catch(()=>{}).then(()=>{if(ROUTE==='interview')renderInterview()});ivFocus()}
function ivPanelOnly(){const p=$('#ivPanel');if(!p)return;if(IV.play){IV.play.destroy();IV.play=null;IV.playId=null}ivJudgeOff();p.innerHTML=ivPanel();ivFocus()}
/* aptitude: interview.json's items plus data/aptitude/*.json, each with its section (bundled by tools/build.py) */
const ivApt=()=>parr(ivData()&&ivData().aptitude).filter(a=>a&&a.id&&a.q&&parr(a.options).length>=2).map(a=>a.section?a:{...a,section:'quant'});
function ivJudgeOff(){if(IV.judge){IV.judge.panel.destroy();IV.judge=null}}
function ivFocus(){if(!IV.focus||IV.tab!=='coding')return;const el=document.getElementById('ivc-'+IV.focus);if(!el)return;IV.focus=null;setTimeout(()=>{el.scrollIntoView({behavior:REDUCED?'auto':'smooth',block:'start'});el.querySelector('h3')?.setAttribute('tabindex','-1');el.querySelector('h3')?.focus({preventScroll:true})},80)}
function ivSolve(id,card){const q=ivCoding().find(x=>x.id===id);if(!q)return;const on=IV.judge&&IV.judge.id===id;ivJudgeOff();
  card.querySelectorAll('[data-ivsolve]').forEach(b=>b.setAttribute('aria-expanded',String(!on)));if(on)return;
  const host=card.querySelector('.ivjudge'),key='cp:'+id,saved=S.code[key]||(S.code[key]={});
  IV.judge={id,panel:judgePanel(host,q,{saved,lang:saved.js&&!saved.py?'js':'py',onSave:()=>{if(!Object.keys(saved).length)delete S.code[key];else S.code[key]=saved;save()},
    onRes:(kind,res)=>{if(kind!=='sub'||res.stage!=='ok'||!res.results.length||!res.results.every(r=>r&&r.s==='pass'))return;S.cnt.runs++;if(S.path.solved[id]!==1){S.path.solved[id]=1;toast(`Solved: ${q.title}. Every hidden test passes.`)}save();
      const c=document.getElementById('ivc-'+id);if(c){c.classList.add('solved');const b=c.querySelector('[data-ivsolved]');if(b){b.textContent='✓ Solved';b.setAttribute('aria-pressed','true')}if(!c.querySelector('.donepill'))c.querySelector('.ivm')?.insertAdjacentHTML('beforeend','<span class="donepill">Solved</span>')}}})};
  host.scrollIntoView({block:'nearest',behavior:REDUCED?'auto':'smooth'})}
function ivRedrawCard(id,focusSel){const el=document.getElementById('ivc-'+id),q=ivCoding().find(x=>x.id===id);if(!el||!q)return;if(IV.playId===id&&IV.play){IV.play.destroy();IV.play=null;IV.playId=null}if(IV.judge&&IV.judge.id===id)ivJudgeOff();el.outerHTML=ivCard(q);if(focusSel)document.getElementById('ivc-'+id)?.querySelector(focusSel)?.focus()}
$('#ivBody')?.addEventListener('click',e=>{
  const t=e.target.closest('[data-ivtab]');if(t){IV.tab=t.dataset.ivtab;renderInterview();$('#ivt-'+IV.tab)?.focus();return}
  const df=e.target.closest('[data-ivdiff]');if(df){IV.diff=df.dataset.ivdiff;IV.n=30;ivPanelOnly();$(`[data-ivdiff="${IV.diff}"]`)?.focus();return}
  const ap=e.target.closest('[data-ivapt]');if(ap){IV.apt[ap.dataset.ivapt]=+ap.dataset.i;ivPanelOnly();return}
  const sp=e.target.closest('[data-ivsec]');if(sp){IV.sec=sp.dataset.ivsec;IV.an=40;ivPanelOnly();$(`[data-ivsec="${IV.sec}"]`)?.focus();return}
  const mo=e.target.closest('[data-ivmore]');if(mo){const k=mo.dataset.ivmore;IV[k]+=k==='n'?30:40;ivPanelOnly();return}
  if(e.target.closest('[data-ivsolve]')){const card=e.target.closest('[data-ivid]');if(card)ivSolve(card.dataset.ivid,card);return}
  const card=e.target.closest('[data-ivid]');if(!card)return;const id=card.dataset.ivid;
  if(e.target.closest('[data-ivshow]')){IV.open.has(id)?IV.open.delete(id):IV.open.add(id);ivRedrawCard(id,'[data-ivshow]');return}
  if(e.target.closest('[data-ivsolved]')){if(S.path.solved[id])delete S.path.solved[id];else S.path.solved[id]=1;save();ivRedrawCard(id,'[data-ivsolved]');const c=$('.ivcount b');if(c){const all=[...document.querySelectorAll('#ivPanel .ivc')];c.textContent=all.filter(x=>S.path.solved[x.dataset.ivid]===1).length}return}
  if(e.target.closest('[data-ivrun]')){const q=ivCoding().find(x=>x.id===id);if(!q||!q.code)return;const lang=IVLANG[String(q.code.lang||'').toLowerCase()],host=card.querySelector('.ivplay');
    if(IV.play){IV.play.destroy();IV.play=null}IV.playId=id;host.innerHTML='<p class="empty">Loading the playground…</p>';
    loadPlay(lang).then(()=>{if(!host.isConnected)return;IV.play=NXPlay.mount(host,{snippet:{title:'Solution: '+q.title,lang,code:q.code.src},saved:{},onSave:()=>{},onRun:(l,ok)=>{if(ok){S.cnt.runs++;save()}}});host.scrollIntoView({block:'nearest',behavior:REDUCED?'auto':'smooth'})}).catch(()=>{if(host.isConnected)host.innerHTML='<p class="empty">The playground didn’t load. Check your connection, then reload.</p>'});return}});
$('#ivBody')?.addEventListener('change',e=>{const s=e.target.closest('[data-ivskill]');if(s){IV.skill=NODE[s.value]?s.value:'';IV.n=30;ivPanelOnly();$('[data-ivskill]')?.focus()}
  const pt=e.target.closest('[data-ivpat]');if(pt){IV.pat=pt.value;IV.n=30;ivPanelOnly();$('[data-ivpat]')?.focus()}});
$('#ivBody')?.addEventListener('keydown',e=>{const t=e.target.closest('[data-ivtab]');if(!t||(e.key!=='ArrowRight'&&e.key!=='ArrowLeft'))return;e.preventDefault();const ks=['coding','concept','aptitude','behavioural'],i=ks.indexOf(IV.tab);IV.tab=ks[(i+(e.key==='ArrowRight'?1:3))%4];renderInterview();$('#ivt-'+IV.tab)?.focus()});

/* ---------- projects ---------- */
const pjKey=(p,m,t)=>`${p}/${m}/${t}`;
function pjCount(p){let n=0,h=0;parr(p.milestones).forEach((m,mi)=>parr(m&&m.tasks).forEach((_,ti)=>{n++;if(S.path.proj[pjKey(p.id,mi,ti)]===1)h++}));return[h,n]}
function pjCard(p){const d=DOM[p.domain],[h,n]=pjCount(p);
  return`<article class="sheet pj" id="pj-${esc(p.id)}" data-pj="${esc(p.id)}" style="--dc:${d?d.color:'var(--line)'}"><header class="pjh"><p class="dtag"><span class="dot"></span>${d?esc(d.name):'Project'}${p.level?` · ${esc(p.level)}`:''}</p><h3>${esc(p.title)}</h3></header>
<div class="pjs">${ivmd(p.summary||'')}</div>${parr(p.skills).length?`<div class="skl">${parr(p.skills).map(s=>NODE[s]?`<a class="chip" href="#skill-${slugOf(s)}">${esc(NODE[s].s)}</a>`:`<span class="chip">${esc(s)}</span>`).join('')}</div>`:''}
<div class="pjprog"><div class="pmeter"><i style="width:${n?(h/n*100).toFixed(1):0}%"></i></div><span class="pjc" aria-live="polite">${h} of ${n} tasks done</span></div>
<ol class="pjms">${parr(p.milestones).filter(m=>m&&m.title).map((m,mi)=>`<li><h4>${esc(m.title)}</h4><ul class="pjt">${parr(m.tasks).map((t,ti)=>`<li><label><input type="checkbox" data-pjt="${esc(pjKey(p.id,mi,ti))}"${S.path.proj[pjKey(p.id,mi,ti)]===1?' checked':''}><span>${mdInline(t)}</span></label></li>`).join('')}</ul>${m.check?`<p class="pjok"><b>How you know it works:</b> ${mdInline(m.check)}</p>`:''}</li>`).join('')}</ol>
${parr(p.stretch).length?`<details class="pjd"><summary>Stretch goals</summary><ul>${parr(p.stretch).map(x=>`<li>${mdInline(x)}</li>`).join('')}</ul></details>`:''}${parr(p.rubric).length?`<details class="pjd"><summary>Rubric: what good looks like</summary><ul>${parr(p.rubric).map(x=>`<li>${mdInline(x)}</li>`).join('')}</ul></details>`:''}</article>`}
function renderProjects(){
  const host=$('#pjBody');if(!host)return;
  if(!SHELF&&SHELF!==false){host.innerHTML='<p class="empty">Unfolding the projects…</p>';loadShelf().catch(()=>{}).then(()=>{if(ROUTE==='projects')renderProjects()});return}
  if(SHELF===false){host.innerHTML='<p class="empty">The projects didn’t load. Check your connection, then reload.</p>';return}
  const all=pjAll();if(!all.length){host.innerHTML='<p class="empty">The projects are still being written. The study path, revision sheets and every skill room work without them.</p>';return}
  const doms=D.filter(d=>all.some(p=>p.domain===d.id)),ps=all.filter(p=>!PJD||p.domain===PJD),tot=all.reduce((a,p)=>{const[h,n]=pjCount(p);return[a[0]+h,a[1]+n]},[0,0]);
  host.innerHTML=`<div class="ivf"><div class="pills" role="group" aria-label="Island"><button type="button" class="pill" data-pjd="" aria-pressed="${!PJD}">All (${all.length})</button>${doms.map(d=>`<button type="button" class="pill" data-pjd="${d.id}" aria-pressed="${PJD===d.id}">${esc(d.name)} (${all.filter(p=>p.domain===d.id).length})</button>`).join('')}</div></div>
<p class="ivcount">${tot[0]} of ${tot[1]} tasks done across every project. Tick a task when it works, not when it is written.</p><div class="pjgrid">${ps.map(pjCard).join('')}</div>`}
$('#pjBody')?.addEventListener('click',e=>{const b=e.target.closest('[data-pjd]');if(b){PJD=DOM[b.dataset.pjd]?b.dataset.pjd:'';renderProjects();$(`[data-pjd="${PJD}"]`)?.focus()}});
$('#pjBody')?.addEventListener('change',e=>{const c=e.target.closest('[data-pjt]');if(!c)return;const k=c.dataset.pjt;if(c.checked)S.path.proj[k]=1;else delete S.path.proj[k];save();
  const card=c.closest('[data-pj]'),p=pjAll().find(x=>x.id===card.dataset.pj);if(p){const[h,n]=pjCount(p);card.querySelector('.pjc').textContent=`${h} of ${n} tasks done`;card.querySelector('.pmeter i').style.width=(n?h/n*100:0).toFixed(1)+'%'}});

/* ---------- routes, palette and the skill-room link ---------- */
function pathParse(h){let m;
  if(h==='path')return{v:'path'};if(h==='interview')return{v:'interview',id:''};if(h==='projects')return{v:'projects',d:''};
  if((m=/^interview-(.+)$/.exec(h))&&SLUG2[m[1]])return{v:'interview',id:SLUG2[m[1]]};
  if((m=/^projects-([a-z]+)$/.exec(h))&&DOM[m[1]])return{v:'projects',d:m[1]};
  if((m=/^sheet-([a-z]+)$/.exec(h))&&DOM[m[1]])return{v:'sheet',d:m[1]};
  return null}
function pathRoute(r){
  if(r.v!=='interview'&&IV.play){IV.play.destroy();IV.play=null;IV.playId=null}if(r.v!=='interview')ivJudgeOff();
  if(r.v==='path')renderPath();
  if(r.v==='sheet')renderSheet(r.d);
  if(r.v==='interview'){IV.skill=r.id||'';if(r.id)IV.tab='coding';renderInterview()}
  if(r.v==='projects'){PJD=r.d||'';renderProjects()}}
function pathPalItems(items){
  items.push({k:'Go to',t:'Study path',s:'Every skill in order, week by week, with one Continue button',r:'path',x:'plan roadmap order schedule weeks'},
    {k:'Go to',t:'Interview shelf',s:'Coding problems, concept questions, aptitude and behavioural',r:'interview',x:'placement prep jobs'},
    {k:'Go to',t:'Projects',s:'Build something real on each island, milestone by milestone',r:'projects',x:'portfolio build'});
  D.forEach(d=>items.push({k:'Sheet',t:'Revision sheet: '+d.name,s:'Formulas, every topic’s summary and key terms for '+d.full,r:'sheet-'+d.id,c:d.color,x:'cheat sheet formula revise print'}));
  if(!SHELF&&SHELF!==false){loadShelf().catch(()=>{});return}
  ivCoding().forEach(q=>{const n=NODE[q.skill];items.push({k:'Interview',t:q.title,s:`${q.difficulty||'coding'} problem${n?' · '+n.s:''}`,r:n?'interview-'+slugOf(q.skill):'interview',c:n?DOM[n.d].color:undefined})});
  pjAll().forEach(p=>{const d=DOM[p.domain];items.push({k:'Project',t:p.title,s:String(p.summary||'').replace(/[*_`]/g,''),r:d?'projects-'+d.id:'projects',c:d?d.color:undefined})})}
function pathRoomInner(id){const n=NODE[id],d=DOM[n.d],k=PATHORD.pos[id],iv=ivFor(id),pj=pjAll().filter(p=>parr(p.skills).includes(id)||p.domain===n.d);
  return`<h4>Study further</h4><div class="skl"><a class="chip" href="#path"><span class="pk">Path</span>Step ${k+1} of ${N.length} · ${PLV[PATHORD.lv[id]]}</a><a class="chip" href="#sheet-${n.d}"><span class="pk">Sheet</span>Revision sheet: ${esc(d.name)}</a>${typeof miRoomChip==='function'?miRoomChip(id):''}${iv.length?`<a class="chip" href="#interview-${slugOf(id)}"><span class="pk">Interview</span>${iv.length} interview problem${iv.length>1?'s':''}</a>`:''}${pj.length?`<a class="chip" href="#projects-${n.d}"><span class="pk">Build</span>${pj.length} project${pj.length>1?'s':''}</a>`:''}</div>`}
function pathSkillLinks(id){if(!NODE[id])return'';
  if(!SHELF&&SHELF!==false)loadShelf().catch(()=>{}).then(()=>{const el=$('#pathRoom');if(el&&el.dataset.id===id)el.innerHTML=pathRoomInner(id)});
  return`<div class="proom" id="pathRoom" data-id="${id}">${pathRoomInner(id)}</div>`}

/* ---------- Tests hub (#tests): placement mocks, sectional mocks, skill tests, coding rounds, mock interview ----------
   Papers come from data/tests.json (tools/make_tests.py, bundled by tools/build.py with the held-out qbank2 questions);
   aptitude items and coding problems from the interview shelf's bundle (data/shelf.json), hidden coding tests from
   data/coding.json (loaded only to judge). A paper runs in the exam engine of 60-journal.js (EX.T is the paper's spec):
   sections, flags, the all-questions grid, confirm-before-finish and the per-question review are the boss mocks' own.
   Placement papers time each section (a section locks when its time is up); the others have one clock, and skill tests
   may be sat untimed. Saves: S.tests[paperId] = best sitting {score,total,att,date,secs,sk,last}; S.tlive = the paper in
   progress (one at a time), so a closed tab loses nothing. testsMigrate() repairs both (called by migrate in 00-core). */
let TS=null,TSWAIT=null,TSFAIL=false,TSHID=null,TSHIDWAIT=null,TSINTRO=null;
const TSEC={quant:{name:'Quantitative aptitude',short:'Quant',color:'#5a7ec8'},logical:{name:'Logical reasoning',short:'Logical',color:'#d68a1e'},
  verbal:{name:'Verbal ability',short:'Verbal',color:'#9b6bc8'},cs:{name:'CS fundamentals',short:'CS',color:'#2f9a7e'},coding:{name:'Coding',short:'Coding',color:'#d9604f'}};
const TKIND={placement:'Placement mock',sectional:'Sectional mock',skill:'Skill test',coding:'Coding round'};
const TCODE_MARKS=10;
/* ---------- saves ---------- */
function testsMigrate(){ // runs inside migrate(): only S and plain values here
  if(!S.tests||typeof S.tests!=='object'||Array.isArray(S.tests))S.tests={};
  const okIds=a=>Array.isArray(a)&&a.length>0&&a.length<=400&&a.every(i=>typeof i==='string');
  const okAns=(a,n)=>Array.isArray(a)&&a.length===n&&a.every(x=>Number.isInteger(x)&&x>=-1&&x<=10000);
  const okCode=c=>{if(!c||typeof c!=='object'||Array.isArray(c))return{};const o={};for(const k in c){const x=c[k];if(!x||typeof x!=='object')continue;
    const src={};if(x.src&&typeof x.src==='object')for(const l of['py','js'])if(typeof x.src[l]==='string')src[l]=x.src[l].slice(0,8000);
    o[k]={lang:x.lang==='js'?'js':'py',src,p:Number.isInteger(x.p)&&x.p>=0?x.p:0,n:Number.isInteger(x.n)&&x.n>=0?x.n:0}}return o};
  for(const k in S.tests){const r=S.tests[k];
    if(!r||typeof r!=='object'||!(+r.total>0)||!(+r.score>=0)){delete S.tests[k];continue}
    r.total=+r.total;r.score=Math.min(+r.score,r.total);if(typeof r.date!=='string')r.date='';if(!Number.isFinite(+r.att))r.att=null;
    if(!Array.isArray(r.secs))r.secs=[];r.secs=r.secs.filter(x=>Array.isArray(x)&&x.length>=2&&x.every(Number.isFinite));
    if(!r.sk||typeof r.sk!=='object'||Array.isArray(r.sk))r.sk={};for(const s in r.sk){const v=r.sk[s];if(!Array.isArray(v)||v.length!==2||!v.every(x=>Number.isInteger(x)&&x>=0))delete r.sk[s]}
    const l=r.last;if(l&&!(okIds(l.ids)&&okAns(l.ans,l.ids.length)))delete r.last;else if(l){l.flag=l.ids.map((_,j)=>!!(Array.isArray(l.flag)&&l.flag[j]));l.code=okCode(l.code);if(typeof l.date!=='string')l.date=''}}
  const x=S.tlive;
  if(x!=null){const n=x&&okIds(x.ids)?x.ids.length:0;
    if(!n||typeof x.id!=='string'||!okAns(x.ans,n)||!Array.isArray(x.flag)||x.flag.length!==n||(x.end!=null&&!Number.isFinite(x.end)))S.tlive=null;
    else{x.flag=x.flag.map(Boolean);x.i=Number.isInteger(x.i)&&x.i>=0&&x.i<n?x.i:0;x.code=okCode(x.code);x.untimed=!!x.untimed;
      const t=x.st;if(t!=null){const m=Array.isArray(t.lim)?t.lim.length:0;
        if(!m||![t.lim,t.used].every(a=>Array.isArray(a)&&a.length===m&&a.every(v=>Number.isFinite(v)&&v>=0))||!Number.isInteger(t.cur)||t.cur<0||t.cur>=m||!Number.isFinite(t.at)||!Array.isArray(t.lock)||t.lock.length!==m)S.tlive=null;
        else t.lock=t.lock.map(Boolean)}}}}
const tsRec=id=>{const r=S.tests&&S.tests[id];return r&&typeof r==='object'&&r.total>0?r:null};
const tsPct=r=>r?Math.round(r.score/r.total*100):0;
/* ---------- data ---------- */
function testsLoad(){if(TS)return Promise.resolve(TS);
  return TSWAIT||(TSWAIT=Promise.all([pget('data/tests.json'),loadShelf().catch(()=>null)]).then(([t])=>{
    if(!t||typeof t!=='object')throw new Error('tests');
    const iv=ivData()||{},P={},L={placement:[],sectional:[],skill:[],coding:[]};
    for(const k of Object.keys(L))parr(t[k]).forEach(p=>{if(p&&typeof p.id==='string'&&Array.isArray(p.items||p.sections)){const x={...p,kind:k};P[p.id]=x;L[k].push(x)}});
    TS={P,L,q2:Object.fromEntries(parr(t.q2).filter(q=>q&&q.id&&Array.isArray(q.options)&&q.options.length===4).map(q=>[q.id,q])),held:new Set(parr(t.held)),
      apt:Object.fromEntries(parr(iv.aptitude).filter(a=>a&&a.id&&parr(a.options).length>=2).map(a=>[a.id,a])),pass:iv.passages&&typeof iv.passages==='object'?iv.passages:{},
      code:Object.fromEntries(ivCoding().map(p=>[p.id,p]))};
    TS.inPl={};L.placement.forEach(p=>parr(p.sections).forEach(s=>parr(s.items).forEach(i=>TS.inPl[i]=p.id)));
    TSFAIL=false;return TS}).catch(e=>{TSWAIT=null;TSFAIL=true;throw e}))}
function testsHidden(){if(TSHID)return Promise.resolve(TSHID);return TSHIDWAIT||(TSHIDWAIT=pget('data/coding.json').then(j=>{TSHID=j&&typeof j==='object'?j:{};return TSHID}).catch(e=>{TSHIDWAIT=null;throw e}))}
/* aptitude held out of the shelf's practice: in a placement paper the student has not sat yet */
function aptHeld(id){return!!(TS&&TS.held.has(id)&&!tsRec(TS.inPl[id]))}
const tsItemsOf=p=>p.kind==='placement'?parr(p.sections).flatMap(s=>parr(s.items)):parr(p.items);
function tsTitle(p){if(!p)return'Test';const n=p.n||'';
  if(p.kind==='placement')return`Placement mock ${n}`;if(p.kind==='sectional')return`${DOM[p.domain]?DOM[p.domain].name:''} sectional mock ${n}`;
  if(p.kind==='skill')return`Skill test: ${NODE[p.skill]?NODE[p.skill].s:p.skill}`;return`Coding round ${n}`}
function tsItem(id,sec){
  if(TS.q2[id])return{...TS.q2[id],kind:'mcq',sec,q2:1};
  if(QIX[id])return{...QIX[id],kind:'mcq',sec};
  const a=TS.apt[id];if(a)return{id,kind:'mcq',apt:1,sec,stem:String(a.q||''),options:parr(a.options).slice(0,4),correct_index:a.answer,explanation:String(a.why||''),topic:a.topic||'',section:a.section,passage_id:a.passage_id||null};
  const c=TS.code[id];if(c)return{id,kind:'code',sec,prob:c};return null}
/* the paper's spec for the exam engine: sections with names, colours and (placement) their own time limits */
function tsSpec(p,untimed){
  const T={id:p.id,kind:p.kind,title:tsTitle(p),pass:null,timing:untimed?'none':p.kind==='placement'?'section':'paper',minutes:p.minutes||30,secs:[]},items=[];
  if(p.kind==='placement')parr(p.sections).forEach(s=>{const si=T.secs.length,m=TSEC[s.key]||{name:s.name,short:s.name,color:'#5a7ec8'};
    const its=parr(s.items).map(i=>tsItem(i,si)).filter(Boolean);if(!its.length)return;T.secs.push({key:s.key,name:s.name||m.name,short:m.short,color:m.color,min:s.minutes||10});items.push(...its)});
  else if(p.kind==='sectional'){const d=DOM[p.domain];byDom(p.domain).forEach(n=>{const its=parr(p.items).filter(i=>(TS.q2[i]||QIX[i]||{}).subtopic===n.id);if(!its.length)return;const si=T.secs.length;T.secs.push({key:n.id,name:n.t,short:n.s,color:d.color});items.push(...its.map(i=>tsItem(i,si)).filter(Boolean))})}
  else if(p.kind==='skill'){const n=NODE[p.skill];T.secs.push({key:p.skill,name:n?n.t:p.skill,short:n?n.s:'Skill',color:n?DOM[n.d].color:'#5a7ec8'});items.push(...parr(p.items).map(i=>tsItem(i,0)).filter(Boolean))}
  else{T.secs.push({key:'coding',name:'Coding',short:'Coding',color:TSEC.coding.color});items.push(...parr(p.items).map(i=>tsItem(i,0)).filter(Boolean))}
  if(p.kind==='placement')T.minutes=T.secs.reduce((a,s)=>a+s.min,0);
  return{T,items}}
const tsCodeN=p=>parr(p&&p.examples).length;
/* ---------- marks: one per multiple-choice question; a coding problem is worth 10, in proportion to hidden tests passed ---------- */
function tsMark(q,a,code){if(q.kind==='code'){const c=code&&code[q.id];if(!(a>=0)||!c||!c.n)return{s:'skip',mk:0,mt:TCODE_MARKS};return{s:c.p>=c.n?'right':'wrong',mk:Math.round(TCODE_MARKS*c.p/c.n),mt:TCODE_MARKS}}
  if(!(a>=0))return{s:'skip',mk:0,mt:1};return a===q.correct_index?{s:'right',mk:1,mt:1}:{s:'wrong',mk:0,mt:1}}
function tsTally(T,qs,ans,code){const secs=T.secs.map(()=>({c:0,w:0,u:0,t:0,mk:0,mt:0})),sk={};let mk=0,mt=0,c=0,w=0,u=0;
  qs.forEach((q,j)=>{const m=tsMark(q,ans[j],code),b=secs[q.sec];b.t++;b.mk+=m.mk;b.mt+=m.mt;mk+=m.mk;mt+=m.mt;
    if(m.s==='right'){b.c++;c++}else if(m.s==='wrong'){b.w++;w++}else{b.u++;u++}
    if(q.subtopic&&NODE[q.subtopic]&&m.s!=='skip'){const x=sk[q.subtopic]||(sk[q.subtopic]=[0,0]);x[m.s==='right'?0:1]++}});
  return{secs,sk,mk,mt,c,w,u,a:c+w,t:qs.length}}
/* the skills tests found weakest: wrong answers in each paper's latest sitting */
function testsWeak(){const w={};for(const id in S.tests||{}){const r=tsRec(id);if(r&&r.sk)for(const s in r.sk)if(NODE[s]&&r.sk[s][1])w[s]=(w[s]||0)+r.sk[s][1]}return w}
/* ---------- starting, resuming, timing ---------- */
function testsOpen(pid){
  if(EX)return;testsLoad().then(()=>{const p=TS.P[pid];if(!p){toast('That test is not ready yet.');return}
    if(S.tlive&&S.tlive.id===pid)return testsStart(pid,{resume:true});
    TSINTRO={pid,untimed:false};testsIntro()}).catch(()=>toast('The tests didn’t load. Check your connection, then reload.'))}
function testsIntro(){const p=TS.P[TSINTRO.pid],{T,items}=tsSpec(p,TSINTRO.untimed),el=$('#exam'),busy=S.tlive&&S.tlive.id!==p.id?TS.P[S.tlive.id]:null,need=QSTATE!=='ready'&&tsItemsOf(p).some(i=>!TS.q2[i]&&!TS.apt[i]&&!TS.code[i]);
  const nCode=items.filter(q=>q.kind==='code').length,want=tsItemsOf(p).length;
  const rows=T.secs.map((s,si)=>{const n=items.filter(q=>q.sec===si).length,c=items.some(q=>q.sec===si&&q.kind==='code');return`<tr style="--dc:${s.color}"><th scope="row"><span class="dot"></span>${esc(s.name)}</th><td>${n} ${c?(n===1?'problem':'problems'):(n===1?'question':'questions')}</td>${T.timing==='section'?`<td>${s.min} min</td>`:''}</tr>`}).join('');
  TSINTRO.open=true;exBack=exBack||document.activeElement;el.hidden=false;document.body.style.overflow='hidden';
  el.innerHTML=`<div class="exhead"><div class="exttl"><h3 id="exTitle" tabindex="-1">${esc(T.title)}</h3><span class="muted small exprog">${TKIND[p.kind]}</span></div><button type="button" class="btn sm ghost" data-ti="cancel">Not now</button></div>
<div class="sheet tintro" style="--dc:${T.secs[0]?T.secs[0].color:'#5a7ec8'}"><h3>What is in this paper</h3>
<div class="tscroll"><table class="ttab"><thead><tr><th scope="col">Section</th><th scope="col">Items</th>${T.timing==='section'?'<th scope="col">Time</th>':''}</tr></thead><tbody>${rows}</tbody></table></div>
<ul class="trules">${T.timing==='section'?`<li><b>${T.minutes} minutes in all, and each section has its own clock.</b> A section’s clock runs while you are in it; when it reaches zero the section locks with your answers kept, and you move on.</li>`:T.timing==='paper'?`<li><b>${T.minutes} minutes.</b> The clock keeps running if you leave, as in a real test.</li>`:'<li><b>Untimed.</b> Take as long as you like; the result shows the time you took.</li>'}
<li>Flag a question to come back to it. Unanswered questions score zero and are reported as not attempted.</li>
${nCode?`<li><b>Coding:</b> write <code>solve</code> in Python or JavaScript. <i>Run examples</i> checks the examples; <i>Submit</i> runs the hidden tests, and each problem scores up to ${TCODE_MARKS} marks by the share of tests passed. Python runs in your browser: the first time it downloads about 10 MB, then it works offline.</li>`:''}
<li>Answers are saved as you go, so a closed tab or a flat battery loses nothing.</li></ul>
${items.length<want?`<p class="exnote" role="status">${want-items.length} of the ${want} items are still being written, so this paper is shorter than it will be.</p>`:''}
${p.kind==='skill'?`<div class="pills" role="group" aria-label="Clock"><button type="button" class="pill" data-ti="timed" aria-pressed="${!TSINTRO.untimed}">Timed: ${p.minutes||20} minutes</button><button type="button" class="pill" data-ti="untimed" aria-pressed="${TSINTRO.untimed}">Untimed</button></div>`:''}
${busy?`<p class="exnote">You have ${esc(tsTitle(busy))} in progress. Finish or discard it first (in Tests).</p>`:''}
<div class="acts"><button type="button" class="btn" data-ti="go" ${items.length&&!busy&&!need?'':'disabled'}>${need?'Loading the questions…':'Start the paper'}</button><button type="button" class="btn ghost" data-ti="cancel">Not now</button></div></div>`;
  $('#exTitle').focus({preventScroll:true})}
function testsIntroClose(){TSINTRO=null;const el=$('#exam');el.hidden=true;el.innerHTML='';document.body.style.overflow='';if(exBack&&exBack.isConnected)exBack.focus({preventScroll:true});exBack=null}
$('#exam').addEventListener('click',e=>{if(!TSINTRO||EX)return;const b=e.target.closest('[data-ti]');if(!b)return;const k=b.dataset.ti;
  if(k==='cancel')testsIntroClose();if(k==='timed'||k==='untimed'){TSINTRO.untimed=k==='untimed';testsIntro()}
  if(k==='go'){const{pid,untimed}=TSINTRO;TSINTRO=null;testsStart(pid,{untimed})}});
function testsStart(pid,{resume,untimed}={}){
  const p=TS.P[pid];if(!p||EX)return;const live=resume&&S.tlive&&S.tlive.id===pid?S.tlive:null;
  const{T,items}=tsSpec(p,live?live.untimed:untimed);let qs=items,ans,flag,i=0,end=null,st=null,code={};
  if(live){const ix=Object.fromEntries(items.map(q=>[q.id,q]));qs=live.ids.map(id=>ix[id]);
    if(qs.some(q=>!q)){S.tlive=null;save();toast('That paper changed since you started it, so it was discarded.');renderTests();return}
    ans=live.ans.slice();flag=live.flag.slice();i=live.i;end=live.end;st=live.st?JSON.parse(JSON.stringify(live.st)):null;code=JSON.parse(JSON.stringify(live.code||{}))}
  else{if(S.tlive||!qs.length)return;ans=qs.map(()=>-1);flag=qs.map(()=>false);const now=Date.now();
    if(T.timing==='paper')end=now+T.minutes*60000;
    if(T.timing==='section')st={lim:T.secs.map(s=>s.min*60000),used:T.secs.map(()=>0),cur:0,at:now,lock:T.secs.map(()=>false)}}
  if(T.timing==='section'&&!st)T.timing='paper';
  T.untimed=T.timing==='none';T.t0=live&&live.t0||Date.now();
  EX={k:-1,T,qs,ans,flag,i,end,st,code,cres:{},done:false,view:'q',back:!!live,t0:T.t0};
  if(st){const s0=qs[EX.i].sec;if(st.lock[s0]||s0!==st.cur){const f=qs.findIndex(q=>q.sec===st.cur);if(f>=0)EX.i=f}}
  if(qs.some(q=>q.kind==='code'))JUDGE.warm('py').catch(()=>{});
  exBack=exBack||document.activeElement;exOpen();exEl.scrollTop=0;drawExam();clearInterval(EX.t);EX.t=setInterval(tick,1000);tick();if(EX&&!EX.done)exFocus()}
function testsKeep(){if(!EX||EX.done||!EX.T)return;testsSync();
  S.tlive={id:EX.T.id,ids:EX.qs.map(q=>q.id),ans:EX.ans.slice(),flag:EX.flag.slice(),i:EX.i,end:EX.end,st:EX.st?JSON.parse(JSON.stringify(EX.st)):null,code:JSON.parse(JSON.stringify(EX.code)),untimed:!!EX.T.untimed,t0:EX.t0};save()}
/* section clocks: the active section is charged for the time since `at`; a section that runs out locks and the next one opens */
function tsSecLeft(si,now){const st=EX.st;if(!st)return 0;return st.lim[si]-st.used[si]-(si===st.cur?now-st.at:0)}
function tsLocked(j){return!!(EX&&EX.T&&EX.st&&EX.st.lock[EX.qs[j].sec])}
function tsAdvance(now){const st=EX.st;let moved=null;
  while(!st.lock[st.cur]&&tsSecLeft(st.cur,now)<=0){const over=-tsSecLeft(st.cur,now);st.used[st.cur]=st.lim[st.cur];st.lock[st.cur]=true;
    const nx=[...st.lim.keys()].map(k=>(st.cur+1+k)%st.lim.length).find(k=>!st.lock[k]);if(nx==null)return'end';
    moved=[st.cur,nx];st.cur=nx;st.at=now-over}
  return moved}
/* called before every redraw: keep the editor's text, and move the clock to the section the student is in */
function testsSync(){if(!EX||!EX.T)return;if(TSJ&&TSJ.pid&&EX.code[TSJ.pid]&&TSJ.panel){const v=TSJ.panel.value();if(v!=null){const c=EX.code[TSJ.pid];c.lang=TSJ.panel.lang();c.src[c.lang]=v}}
  const st=EX.st;if(!st||EX.done)return;const si=EX.qs[EX.i].sec;
  if(st.lock[si]){const f=EX.qs.findIndex(q=>q.sec===st.cur);if(f>=0)EX.i=f;return}
  if(si!==st.cur){const now=Date.now();st.used[st.cur]=Math.min(st.lim[st.cur],st.used[st.cur]+(now-st.at));st.cur=si;st.at=now}}
const fmtClock=ms=>{const s=Math.max(0,Math.round(ms/1000)),h=Math.floor(s/3600),m=Math.floor(s%3600/60);return(h?h+':'+pad(m):m)+':'+pad(s%60)};
function testsTick(){if(!EX||EX.done)return;const now=Date.now(),T=EX.T;
  if(T.timing==='paper'){const t=$('#exTimer'),ms=EX.end-now;if(t){t.textContent=fmtClock(ms);t.classList.toggle('low',ms<300000)}if(ms<=0)finishExam();return}
  if(T.timing==='section'){const mv=tsAdvance(now);if(mv==='end'){finishExam();return}
    if(mv){const f=EX.qs.findIndex(q=>q.sec===EX.st.cur);if(f>=0)EX.i=f;EX.view='q';EX.note=`Time is up for ${T.secs[mv[0]].name}: its answers are kept and locked. Now: ${T.secs[mv[1]].name}.`;drawExam();exEl.scrollTop=0}
    const t=$('#exTimer'),o=$('#exTimerAll'),ms=tsSecLeft(EX.st.cur,now),all=T.secs.reduce((a,_,k)=>a+(EX.st.lock[k]?0:tsSecLeft(k,now)),0);
    if(t){t.textContent=fmtClock(ms);t.classList.toggle('low',ms<120000)}if(o)o.textContent=fmtClock(all);return}
  const o=$('#exTimer');if(o)o.textContent=fmtClock(now-EX.t0)}
function testsLeftMs(){if(!EX||!EX.T)return null;const now=Date.now();if(EX.T.timing==='paper')return EX.end-now;if(EX.T.timing==='section')return EX.T.secs.reduce((a,_,k)=>a+(EX.st.lock[k]?0:Math.max(0,tsSecLeft(k,now))),0);return null}
/* ---------- coding inside a paper ---------- */
let TSJ=null; // the judge panel on screen: {pid, panel}
function testsCodeHtml(q,j){const p=q.prob,d=['easy','medium','hard'].includes(p.difficulty)?p.difficulty:'',lk=tsLocked(j),n=EX.qs.filter(x=>x.kind==='code'),k=n.indexOf(q);
  return`<div class="sheet exq tcq" style="border-top:6px solid ${EX.T.secs[q.sec].color}"><div class="qtop"><span>Coding${d?' · '+d:''}${p.pattern?' · '+esc(p.pattern):''}</span><span>Problem ${k+1} of ${n.length}</span></div>
<h3 class="tcqh">${esc(p.title)}</h3><div class="ivp">${ivmd(p.prompt||'')}</div>
${parr(p.examples).length?`<div class="ivx">${parr(p.examples).map((x,i)=>`<div><p class="ivl">Example ${i+1}</p><pre class="gcode"><code>Input:  ${esc(x&&x.in)}\nOutput: ${esc(x&&x.out)}</code></pre></div>`).join('')}</div>`:''}
${lk?'<p class="exnote">This section’s time is up: your last submission stands.</p>':`<div class="tjhost" data-tjq="${j}"></div>`}
<div class="acts"><button class="btn ghost sm" data-e="prev" ${EX.i?'':'disabled'}>Previous</button><button class="btn ghost sm" data-e="flag" aria-pressed="${EX.flag[EX.i]}">${EX.flag[EX.i]?'Unflag':'Flag for later'}</button><button class="btn sm" data-e="next">${EX.i<EX.qs.length-1?'Next':'Review answers'}</button></div></div>`}
function testsCodeMount(){const h=exEl.querySelector('[data-tjq]');if(TSJ&&TSJ.panel)TSJ.panel.destroy();TSJ=null;if(!h)return;
  const j=+h.dataset.tjq,q=EX.qs[j],c=EX.code[q.id]||(EX.code[q.id]={lang:'py',src:{},p:0,n:0});
  TSJ={pid:q.id,panel:judgePanel(h,q.prob,{saved:c.src,lang:c.lang,res:EX.cres[q.id]||(c.n?{kind:'sub',res:{stage:'last',p:c.p,n:c.n}}:null),
    onRes:(kind,res,lang)=>{if(!EX||EX.done||EX.qs[j]!==q)return;EX.cres[q.id]={kind,res};if(kind==='sub'&&res.stage==='ok'){const p=res.results.filter(r=>r.s==='pass').length;c.p=p;c.n=res.results.length;c.lang=lang;EX.ans[j]=p;if(EX.i===j&&EX.view==='q'){const y=exEl.scrollTop;drawExam();exEl.scrollTop=y}else testsKeep()}}})}}
function testsCodeStatus(j){const q=EX.qs[j],c=EX.code&&EX.code[q.id];return EX.ans[j]<0||!c||!c.n?'skip':c.p>=c.n?'right':'wrong'}
/* ---------- the judge panel (papers and the interview shelf): the playground editor, Run examples, Submit ---------- */
const tsStarter=(p,l)=>{const sig=p.signature||{name:'solve',params:[]},ps=parr(sig.params).join(', ');
  if(l==='py')return p.starter&&typeof p.starter.python==='string'?p.starter.python:`def ${sig.name||'solve'}(${ps}):\n    ...\n`;
  return p.starter&&typeof p.starter.javascript==='string'?p.starter.javascript:`function ${sig.name||'solve'}(${ps}) {\n  \n}\n`};
function tsArgs(p,args){const ps=parr(p.signature&&p.signature.params);return parr(args).map((a,k)=>(ps[k]?ps[k]+' = ':'')+JUDGE.show(a)).join(', ')}
function tsResHtml(p,kind,res){
  if(!res)return'';if(res.stage==='load')return`<div class="tjmsg bad" role="status"><b>Python could not load here.</b> It runs in your browser and downloads about 10 MB from a public CDN the first time; after that it works offline. Check your connection and try again, or switch to JavaScript. Your code is kept. <small>(${esc(res.err||'')})</small></div>`;
  if(res.stage==='compile')return`<div class="tjmsg bad" role="status"><b>Your code did not run.</b><pre class="tjerr">${esc(res.err||'')}${res.line?`\n(line ${res.line})`:''}</pre></div>`;
  if(res.stage==='nodata')return`<div class="tjmsg bad" role="status">${esc(res.err)}</div>`;
  if(res.stage==='last')return`<div class="tjmsg ${res.p>=res.n?'ok':'bad'}" role="status"><b>Your last submission: ${res.p} of ${res.n} hidden tests passed.</b> Submit again to rerun them.</div>`;
  const R=parr(res.results),pass=R.filter(r=>r&&r.s==='pass').length,ex=kind==='ex',N=R.length,done=R.filter(Boolean).length;
  const L={pass:'passed',fail:'failed',error:'error',timeout:'timed out',skip:'not run'};
  return`${done<N?`<div class="tjmsg run" role="status"><b>Running ${ex?'the examples':'the hidden tests'}: ${done} of ${N} done.</b></div>`:`<div class="tjmsg ${pass===N?'ok':'bad'}" role="status"><b>${ex?`Examples: ${pass} of ${N} passed.`:`${pass} of ${N} hidden tests passed.`}</b> ${pass===N?(ex?'Now Submit to run the hidden tests.':'Every test passes.'):R.some(r=>r&&r.s==='timeout')?'A test ran out of time: look for a loop that never ends, or a slower approach than the inputs allow.':''}</div>`}
${res.miss&&done===N?`<p class="small muted">${res.miss} large performance test${res.miss===1?'':'s'} could not be fetched here, so ${res.miss===1?'it was':'they were'} not run; the result counts the ${N} that ran. They run on the website when you are online.</p>`:''}${!ex&&done===N&&pass===N?'':`<ol class="tjlist">${R.map((r,i)=>{if(!r)return`<li class="run"><span class="tjn">${ex?'Example':'Test'} ${i+1}: <b>${i===done?'running…':'waiting'}</b></span></li>`;const t=res.tests&&res.tests[i],show=ex||r.s!=='pass';
    return`<li class="${r.s}"><span class="tjn">${ex?'Example':'Test'} ${i+1}: <b>${L[r.s]}</b>${r.ms!=null&&r.s==='pass'?` <small>${r.ms} ms</small>`:''}</span>${show&&t?`<span class="tjio"><span><i>Input</i> <code>${esc(tsArgs(p,t.args))}</code></span>${r.s!=='skip'&&r.s!=='timeout'?`<span><i>Expected</i> <code>${esc(JUDGE.show(t.expected))}</code></span>`:''}${r.s==='pass'||r.s==='fail'?`<span><i>Got</i> <code>${esc(JUDGE.show(r.got))}</code></span>`:''}${r.s==='error'?`<span class="tjerr">${esc(r.err||'')}${r.line?` (line ${r.line})`:''}</span>`:''}${r.s==='timeout'?`<span>Stopped after ${Math.round((r.ms||0)/1000)} s.</span>`:''}${r.out?`<details><summary>Printed output</summary><pre>${esc(r.out)}</pre></details>`:''}</span>`:''}</li>`}).join('')}</ol>`}`}
function judgePanel(host,p,o={}){
  host.innerHTML=`<div class="tj"><div class="tjed"><p class="empty">Loading the editor…</p></div><div class="acts tjacts"><button type="button" class="btn sm ghost" data-tj="ex">Run examples</button><button type="button" class="btn sm" data-tj="sub">Submit</button><span class="tjst small muted" aria-live="polite"></span></div><div class="tjres">${o.res?tsResHtml(p,o.res.kind,o.res.res):''}</div></div>`;
  let inst=null,busy=false,dead=false;const saved=o.saved||{},st=host.querySelector('.tjst'),out=host.querySelector('.tjres');
  loadPlay('py').then(()=>{if(dead||!host.isConnected)return;inst=NXPlay.mount(host.querySelector('.tjed'),{snippet:{title:'Your solution',lang:'js',code:tsStarter(p,'js'),py:{code:tsStarter(p,'py')}},lang:o.lang==='js'?'js':'py',saved,onSave:(l,v)=>{o.onSave&&o.onSave(l,v)},onRun:()=>{}})})
    .catch(()=>{if(!dead&&host.isConnected)host.querySelector('.tjed').innerHTML='<p class="empty">The code editor didn’t load. Check your connection, then reload.</p>'});
  const run=async kind=>{if(busy||!inst)return;busy=true;host.querySelectorAll('[data-tj]').forEach(b=>b.disabled=true);
    const lang=inst.lang(),src=inst.value();saved[lang]=src;
    let H=null;st.textContent='Fetching the tests…';try{H=await testsHidden()}catch(e){}
    const h=H&&H[p.id];let res;
    if(!h||!parr(h.tests).length)res={stage:'nodata',err:H?'This problem has no tests yet.':'The tests didn’t load. Check your connection, then try again.'};
    else{if(kind==='sub'&&parr(h.big).some(i=>!h.tests[i])){st.textContent='Fetching the large tests…'; // worst-case inputs: one file per problem (tools/build.py)
        try{const B=await pget('data/judge/'+encodeURIComponent(p.id)+'.json');parr(h.big).forEach(i=>{if(B&&B[i]&&Array.isArray(B[i].args))h.tests[i]=B[i]})}catch(e){}}
      const all=kind==='ex'?h.tests.slice(0,Math.max(1,Math.min(tsCodeN(p)||2,h.tests.length))):h.tests,tests=all.filter(Boolean),miss=all.length-tests.length;
      res={stage:'ok',results:tests.map(()=>null),tests,miss};
      out.innerHTML=tsResHtml(p,kind,res);
      const r=await JUDGE.run({lang,src,sig:h.signature,tests,compare:h.compare,onStage:s=>{if(!dead)st.textContent=s==='loading'?'Loading Python (about 10 MB the first time)…':s==='running'?'Running…':''},
        onTest:(i,x)=>{res.results[i]=x;if(!dead&&host.isConnected)out.innerHTML=tsResHtml(p,kind,res)}});
      res=r.stage==='ok'?{stage:'ok',results:r.results,tests,miss}:{...r,tests}}
    busy=false;if(dead)return o.onRes&&o.onRes(kind,res,lang,src);host.querySelectorAll('[data-tj]').forEach(b=>b.disabled=false);st.textContent='';out.innerHTML=tsResHtml(p,kind,res);
    o.onRes&&o.onRes(kind,res,lang,src)};
  host.addEventListener('click',e=>{const b=e.target.closest('[data-tj]');if(b)run(b.dataset.tj)});
  return{value:()=>inst?inst.value():null,lang:()=>inst?inst.lang():(o.lang||'py'),destroy(){dead=true;inst&&inst.destroy&&inst.destroy();inst=null}}}
/* ---------- finishing and results ---------- */
function testsFinish(){
  testsSync();EX.done=true;clearInterval(EX.t);S.tlive=null;if(TSJ&&TSJ.panel)TSJ.panel.destroy();TSJ=null;
  const T=EX.T,now=Date.now();if(EX.st&&!EX.st.lock[EX.st.cur])EX.st.used[EX.st.cur]=Math.min(EX.st.lim[EX.st.cur],EX.st.used[EX.st.cur]+(now-EX.st.at));
  EX.timeout=T.timing==='paper'?EX.end<=now+500:T.timing==='section'?EX.st.lock.every(Boolean):false;
  const t=tsTally(T,EX.qs,EX.ans,EX.code);let xp=0,att=0;
  EX.qs.forEach((q,j)=>{const a=EX.ans[j];if(q.kind==='code'){const c=EX.code[q.id];if(a>=0&&c&&c.n&&c.p>=c.n&&S.path.solved[q.id]!==1){S.path.solved[q.id]=1;xp+=20}return}
    if(!(a>=0))return;att++;const ok=a===q.correct_index;
    if(ok&&!S.seen[q.id]){S.seen[q.id]=1;if(q.subtopic&&NODE[q.subtopic]&&!locked(q.subtopic))S.pts[q.subtopic]=Math.min(8,(S.pts[q.subtopic]||0)+1);xp+=10}
    if(!ok&&QIX[q.id]){S.box[q.id]=1;S.due[q.id]=today()}});
  const ms=EX.st?EX.st.used.slice():[now-EX.t0];
  const last={ids:EX.qs.map(q=>q.id),ans:EX.ans.slice(),flag:EX.flag.slice(),date:today(),code:JSON.parse(JSON.stringify(EX.code)),ms};
  const prev=tsRec(T.id),best=!prev||t.mk>prev.score,secs=t.secs.map((b,k)=>[b.mk,b.mt,b.c,b.w,b.u,Math.round(ms[k]||0)]);
  S.tests[T.id]=best?{score:t.mk,total:t.mt,att:t.a,date:today(),secs,sk:t.sk,last}:{...prev,sk:t.sk,last};
  S.cnt.answers+=att;dayLog().answers+=att;S.xp+=xp;touchStreak();save();refreshProgress();
  EX.xp=xp;EX.best=best;EX.tally=t;EX.ms=ms;testsResult()}
function testsReview(id){const r=tsRec(id);if(!r||!r.last||EX)return;testsLoad().then(()=>{const p=TS.P[id];if(!p)return;
  const{T,items}=tsSpec(p,false),ix=Object.fromEntries(items.map(q=>[q.id,q])),qs=r.last.ids.map(i=>ix[i]);
  if(qs.some(q=>!q)){toast('That paper has changed since you sat it, so it cannot be reviewed.');return}
  EX={k:-1,T,qs,ans:r.last.ans.slice(),flag:r.last.flag.slice(),i:0,code:r.last.code||{},cres:{},done:true,old:r.last.date,ms:r.last.ms||[]};EX.tally=tsTally(T,qs,EX.ans,EX.code);
  exBack=document.activeElement;exOpen();testsResult();exFocus()}).catch(()=>toast('The tests didn’t load. Check your connection, then reload.'))}
function testsResult(){
  const T=EX.T,t=EX.tally,el=exEl,acc=pctOf(t.c,t.a),sm=innerWidth<600,tm=EX.ms||[],totMs=tm.reduce((a,b)=>a+(b||0),0);
  const misses={},topics={};EX.qs.forEach((q,j)=>{const s=q.kind==='code'?testsCodeStatus(j):EX.ans[j]<0?'skip':EX.ans[j]===q.correct_index?'right':'wrong';if(s!=='wrong')return;
    if(q.subtopic&&NODE[q.subtopic])misses[q.subtopic]=(misses[q.subtopic]||0)+1;else if(q.apt)topics[q.topic||q.section]=(topics[q.topic||q.section]||0)+1});
  const ms=Object.keys(misses).sort((a,b)=>misses[b]-misses[a]).slice(0,4),tp=Object.keys(topics).sort((a,b)=>topics[b]-topics[a]).slice(0,4);
  const unsolved=EX.qs.map((q,j)=>[q,j]).filter(([q,j])=>q.kind==='code'&&testsCodeStatus(j)!=='right');
  const secRow=(s,k)=>{const b=t.secs[k];return`<tr style="--dc:${s.color}"><th scope="row"><span class="dot"></span>${esc(sm?s.short:s.name)}</th><td>${b.mk} / ${b.mt}</td><td>${b.c+b.w} of ${b.t}</td><td>${b.c+b.w?pctOf(b.c,b.c+b.w)+'%':'–'}</td>${tm.length===T.secs.length?`<td>${fmtClock(tm[k]||0)}${T.timing==='section'?` <small class="muted">of ${s.min}:00</small>`:''}</td>`:''}</tr>`};
  const nxt=[];
  if(ms.length)nxt.push(`<div class="tnext"><h4>Skills to revise</h4><p class="muted small">From the questions you attempted and got wrong.</p><div class="skl">${ms.map(s=>{const n=NODE[s];return`<a class="chip" href="#skill-${slugOf(s)}" data-e="close"><span class="dot" style="--dc:${DOM[n.d].color}"></span>${esc(n.s)}<span class="muted">${misses[s]} wrong</span></a>`}).join('')}</div>${T.kind!=='skill'?`<p class="small" style="margin-top:8px">Then sit the skill test: ${ms.slice(0,2).map(s=>`<a href="#tests-sk-${slugOf(s)}" data-e="close">${esc(NODE[s].s)}</a>`).join(' or ')}.</p>`:''}</div>`);
  if(tp.length)nxt.push(`<div class="tnext"><h4>Aptitude topics to practise</h4><div class="skl">${tp.map(x=>`<span class="chip">${esc(String(x).replace(/-/g,' '))}<span class="muted">${topics[x]} wrong</span></span>`).join('')}</div><p class="small" style="margin-top:8px"><a href="#interview" data-tsapt="1" data-e="close">Practise aptitude on the interview shelf</a>: every question there shows the working.</p></div>`);
  if(unsolved.length)nxt.push(`<div class="tnext"><h4>Coding to finish</h4><ul class="tnl">${unsolved.map(([q])=>`<li><a href="#interview-${q.prob.skill&&SLUG2[slugOf(q.prob.skill)]?slugOf(q.prob.skill):''}" data-tsprob="${esc(q.id)}" data-e="close">${esc(q.prob.title)}</a>: read the reference approach below, then solve it on the interview shelf.</li>`).join('')}</ul></div>`);
  if(t.u)nxt.push(`<div class="tnext"><h4>You did not reach ${t.u} item${t.u===1?'':'s'}</h4><p class="muted small">They score zero but say nothing about what you know, so they are not in the advice above.${T.timing==='section'?' Watch each section’s clock: it is the pace, not the knowledge, that cost these.':''}</p></div>`);
  if(!nxt.length)nxt.push(`<p>${t.a?`No wrong answers among the ${t.a} you attempted. Try a harder paper next.`:'Nothing attempted, so there is nothing to diagnose yet.'}</p>`);
  el.innerHTML=`<div class="exhead"><h3 id="exTitle" tabindex="-1">${esc(T.title)}: results${EX.old?` <small class="muted">(sat ${esc(nice(EX.old))})</small>`:''}</h3><button class="btn sm ghost" data-e="close">Back to tests</button></div>
${EX.timeout&&!EX.old?'<p class="exnote" role="status">Time ran out, so the paper was marked as it stood.</p>':''}
<div class="exres"><div class="sheet exscore tscore"><div class="big">${t.mk}<small> of ${t.mt} marks</small></div>
<p class="exline"><span class="k ok">${t.c} right</span><span class="k bad">${t.w} wrong</span><span class="k na">${t.u} not attempted</span></p>
<p><b>${pctOf(t.mk,t.mt)}% of the paper.</b> ${t.a?`<b>Accuracy: ${acc}%</b> on the ${t.a} you attempted.`:'You did not attempt anything, so there is no accuracy to report.'}</p>
${totMs?`<p>Time taken: <b>${fmtClock(totMs)}</b>${T.minutes&&T.timing!=='none'?` of ${T.minutes} minutes`:''}.</p>`:''}
${EX.old?'':`<p class="muted small">+${EX.xp} XP.${t.w&&EX.qs.some((q,j)=>QIX[q.id]&&EX.ans[j]>=0&&EX.ans[j]!==q.correct_index)?' Wrong answers from the practice bank are now in your review queue.':''}${EX.best?'':' Your best score on this paper stays as it was.'}</p>`}
<div class="tscroll"><table class="extab ttab"><caption class="sr">Results by section</caption><thead><tr><th scope="col">Section</th><th scope="col">Marks</th><th scope="col">Attempted</th><th scope="col">Accuracy</th>${tm.length===T.secs.length?'<th scope="col">Time</th>':''}</tr></thead><tbody>${T.secs.map(secRow).join('')}</tbody></table></div>
<div class="acts"><a class="btn sm" href="#exRev" data-e="jump">See every question</a></div></div>
<div class="sheet"><h3>Next steps</h3>${nxt.join('')}</div>
<div class="sheet exrev" id="exRev"></div></div>`;
  el.querySelectorAll('.tscroll').forEach(w=>{const f=()=>w.classList.toggle('more',w.scrollWidth>w.clientWidth+2&&w.scrollLeft+w.clientWidth<w.scrollWidth-2);f();w.addEventListener('scroll',f,{passive:true})});
  EX.filter=t.w?'wrong':t.u?'skip':'all';drawReview();el.scrollTop=0;exFocus()}
/* the review row of a coding problem: tests passed, the student's code and the reference approach */
function testsCodeReview(q,j){const c=EX.code[q.id],p=q.prob,code=p.code&&typeof p.code.src==='string'?p.code:null,src=c&&c.src&&c.src[c.lang];
  return`<p class="ya ${testsCodeStatus(j)}"><b>Your result:</b> ${c&&c.n?`${c.p} of ${c.n} hidden tests passed (${c.lang==='js'?'JavaScript':'Python'}), ${Math.round(TCODE_MARKS*c.p/c.n)} of ${TCODE_MARKS} marks`:'not submitted'}</p>
${src?`<details class="tjyours"><summary>Your code</summary><pre class="gcode"><code>${esc(src)}</code></pre></details>`:''}
<details class="tjref"${EX.old?'':' open'}><summary>Reference approach</summary><div class="expl">${ivmd(p.approach||'')}</div>${code?`<pre class="gcode"><code>${esc(code.src)}</code></pre>`:''}${p.complexity?`<p class="ivcx"><b>Complexity:</b> ${mdInline(p.complexity)}</p>`:''}</details>`}
/* ---------- the hub ---------- */
function tsCard(p){const r=tsRec(p.id),live=S.tlive&&S.tlive.id===p.id,busy=S.tlive&&!live,n=tsItemsOf(p),ready=n.filter(i=>TS.q2[i]||TS.apt[i]||TS.code[i]||QIX[i]).length;
  const btn=live?`<button type="button" class="btn sm" data-topen="${p.id}">Resume</button><button type="button" class="btn sm ghost" data-tdrop="${p.id}">Discard</button>`:`<button type="button" class="btn sm" data-topen="${p.id}" ${busy||!ready?'disabled':''}>${r?'Sit again':'Start'}</button>${r&&r.last?`<button type="button" class="btn sm ghost" data-trev="${p.id}">Review last</button>`:''}`;
  return{r,live,btn,ready,n:n.length}}
function tsBest(r){return r?`<p class="tbest"><b>Best: ${r.score} of ${r.total}</b> (${tsPct(r)}%)${r.date?` · ${esc(nice(r.date))}`:''}</p>`:''}
function renderTests(anchor){
  const host=$('#tsBody');if(!host)return;
  if(!TS){host.innerHTML=TSFAIL?'<p class="empty">The test papers didn’t load. Check your connection, then reload.</p>':'<p class="empty">Unfolding the test papers…</p>';
    if(!TSWAIT||!TSFAIL)testsLoad().then(()=>{if(ROUTE==='tests')renderTests(anchor)}).catch(()=>{if(ROUTE==='tests')renderTests()});return}
  if(QSTATE==='loading'&&!renderTests.wait){renderTests.wait=1;const w=()=>{if(QSTATE==='loading')return setTimeout(w,400);renderTests.wait=0;if(ROUTE==='tests')renderTests()};setTimeout(w,400)} // skill tests need the bank
  const L=TS.L,live=S.tlive&&TS.P[S.tlive.id],sat=Object.keys(S.tests||{}).filter(id=>TS.P[id]&&tsRec(id)),pl=L.placement.map(p=>tsRec(p.id)).filter(Boolean);
  const solved=Object.values(S.tests||{}).reduce((a,r)=>a+(r&&r.last&&r.last.code?Object.values(r.last.code).filter(c=>c&&c.n&&c.p>=c.n).length:0),0);
  const wk=testsWeak(),wks=Object.keys(wk).sort((a,b)=>wk[b]-wk[a]).slice(0,4);
  let ivs='';try{const g=typeof miState==='function'?miState():null,h=g&&Array.isArray(g.mh)?g.mh.filter(x=>x&&Number.isFinite(x.sc)):[];
    if(h.length){const l=h[h.length-1];ivs=`${h.length} interview${h.length===1?'':'s'} done, best ${Math.max(...h.map(x=>x.sc))}%. Last: ${l.k||'interview'}, ${l.sc}%${l.d?`, ${nice(l.d)}`:''}.`}}catch(e){ivs=''} // 46-interview.js keeps the history
  const secH=(id,t,s)=>`<h2 class="tsh" id="ts-${id}" tabindex="-1">${t}</h2><p class="muted tsdesc">${s}</p>`;
  const skDone=L.skill.filter(p=>tsRec(p.id)).length,secDone=L.sectional.filter(p=>tsRec(p.id)).length,crDone=L.coding.filter(p=>tsRec(p.id)).length;
  host.innerHTML=`<div class="sheet tsum">${live?`<div class="tlive"><p><b>In progress: ${esc(tsTitle(live))}.</b> ${S.tlive.ans.filter(a=>a>=0).length} of ${S.tlive.ids.length} answered.${S.tlive.end?` ${fmtLeft(S.tlive.end-Date.now())} left; the clock keeps running while you are away.`:S.tlive.st?' Each section’s clock runs while you are in it.':''}</p><div class="acts"><button type="button" class="btn sm" data-topen="${live.id}">Resume</button><button type="button" class="btn sm ghost" data-tdrop="${live.id}">Discard</button></div></div>`:''}
<div class="pstats tstats"><div><b>${sat.length}</b><span>paper${sat.length===1?'':'s'} sat</span></div><div><b>${pl.length?Math.max(...pl.map(tsPct))+'%':'–'}</b><span>best placement mock</span></div><div><b>${solved}</b><span>coding problem${solved===1?'':'s'} solved in tests</span></div></div>
${wks.length?`<p class="small" style="margin-top:12px"><b>Weakest skills in your tests:</b></p><div class="skl">${wks.map(s=>`<a class="chip" href="#tests-sk-${slugOf(s)}"><span class="dot" style="--dc:${DOM[NODE[s].d].color}"></span>${esc(NODE[s].s)}<span class="muted">${wk[s]} wrong · skill test</span></a>`).join('')}</div>`:'<p class="small muted" style="margin-top:10px">Results from every paper feed your weakest skills here and in the Journal.</p>'}</div>
<nav class="tjump" aria-label="Kinds of test">${[['placement','Placement mocks'],['sectional','Sectional mocks'],['skill','Skill tests'],['coding','Coding rounds'],['interview','Mock interview']].map(([k,l])=>`<a class="chip" href="#tests-${k}" data-tsjump="${k}">${l}</a>`).join('')}</nav>
${secH('placement','Placement mocks',`Six papers in the style of a campus placement test: quantitative aptitude, logical reasoning, verbal ability, CS fundamentals and two coding problems, 120 minutes with a clock per section. ${pl.length} of ${L.placement.length} sat.`)}
<div class="tgrid">${L.placement.map(p=>{const c=tsCard(p),secs=parr(p.sections);return`<article class="sheet tcard" style="--dc:${TSEC.quant.color}"><h3>${esc(tsTitle(p))}</h3><p class="tmeta">${secs.map(s=>`${(TSEC[s.key]||{short:s.name}).short} ${parr(s.items).length}`).join(' · ')}</p><p class="tmeta">${p.minutes||120} minutes, each section timed</p>${c.ready<c.n?`<p class="tmeta muted">${c.ready} of ${c.n} items ready; the rest are being written.</p>`:''}${tsBest(c.r)}<div class="acts">${c.btn}</div></article>`}).join('')||'<p class="empty">The placement papers are being written.</p>'}</div>
${secH('sectional','Sectional mocks',`Three papers per island, 30 fresh questions each in 40 minutes, never seen in practice. ${secDone} of ${L.sectional.length} sat.`)}
<div class="trows">${D.map(d=>{const ps=L.sectional.filter(p=>p.domain===d.id);if(!ps.length)return'';return`<div class="sheet tsrow" style="--dc:${d.color}"><h3><span class="dot"></span>${esc(d.name)}</h3><div class="tpills">${ps.map(p=>{const r=tsRec(p.id),lv=S.tlive&&S.tlive.id===p.id;return`<button type="button" class="tpill${r?' done':''}${lv?' live':''}" data-topen="${p.id}" ${S.tlive&&!lv?'disabled':''} aria-label="${esc(tsTitle(p))}: ${lv?'in progress':r?`best ${r.score} of ${r.total}`:'not sat'}"><b>Paper ${p.n}</b><small>${lv?'In progress':r?`Best ${tsPct(r)}%`:`${parr(p.items).length} Qs · ${p.minutes} min`}</small></button>`}).join('')}</div></div>`}).join('')||'<p class="empty">The sectional papers are being written.</p>'}</div>
${secH('skill','Skill tests',`Fifteen questions from one skill’s practice set in 20 minutes, or untimed. A quick check before you move on. ${skDone} of ${L.skill.length} taken.`)}
<div class="trows">${D.map(d=>{const ps=L.skill.filter(p=>NODE[p.skill]&&NODE[p.skill].d===d.id);if(!ps.length)return'';const dn=ps.filter(p=>tsRec(p.id)).length;return`<details class="sheet tsrow tisle" style="--dc:${d.color}"${anchor==='sk-'+d.id?' open':''}><summary><span class="dot"></span><b>${esc(d.name)}</b><small>${dn} of ${ps.length} taken</small></summary><div class="tpills">${ps.map(p=>{const r=tsRec(p.id),lv=S.tlive&&S.tlive.id===p.id;return`<button type="button" class="tpill${r?' done':''}${lv?' live':''}" data-topen="${p.id}" ${(S.tlive&&!lv)||QSTATE!=='ready'?'disabled':''}><b>${esc(NODE[p.skill].s)}</b><small>${lv?'In progress':r?`Best ${r.score}/${r.total}`:`${parr(p.items).length} Qs`}</small></button>`}).join('')}</div></details>`}).join('')}</div>
${secH('coding','Coding rounds',`Three problems (easy, medium, hard) in 90 minutes, judged in your browser against hidden tests, with the reference approach after you finish. ${crDone} of ${L.coding.length} done.`)}
<div class="tgrid">${L.coding.map(p=>{const c=tsCard(p);return`<article class="sheet tcard" style="--dc:${TSEC.coding.color}"><h3>${esc(tsTitle(p))}</h3><ul class="tprobs">${parr(p.items).map(i=>{const x=TS.code[i];return x?`<li><span class="ivd d-${esc(x.difficulty)}">${esc(x.difficulty)}</span>${c.r?esc(x.title):`<span class="muted">${esc(x.pattern||'problem')}</span>`}</li>`:''}).join('')}</ul><p class="tmeta">${p.minutes} minutes · Python or JavaScript</p>${tsBest(c.r)}<div class="acts">${c.btn}</div></article>`}).join('')||'<p class="empty">The coding rounds are being written.</p>'}</div>
${secH('interview','Mock interview','Pick a track, then answer one question at a time against the clock, compare with a model answer and rate yourself.')}
<a class="sheet tcard tivc" href="#mock-interview" style="--dc:#5a7ec8"><h3>Start a mock interview</h3><p>Tracks by island, by skill, or by role: software engineer, backend, systems. Type or dictate your answers; the summary lists what to revise.</p>${ivs?`<p class="tbest">${esc(ivs)}</p>`:''}<span class="btn sm">Open the mock interview</span></a>`;
  if(anchor){const el=document.getElementById('ts-'+anchor.replace(/^sk-[a-z]+$/,'skill'));if(el)setTimeout(()=>{el.scrollIntoView({behavior:REDUCED?'auto':'smooth',block:'start'});el.focus({preventScroll:true})},60)}}
$('#tsBody')?.addEventListener('click',e=>{
  const o=e.target.closest('[data-topen]');if(o){testsOpen(o.dataset.topen);return}
  const r=e.target.closest('[data-trev]');if(r){testsReview(r.dataset.trev);return}
  const j=e.target.closest('[data-tsjump]');if(j){e.preventDefault();const el=document.getElementById('ts-'+j.dataset.tsjump);if(el){el.scrollIntoView({behavior:REDUCED?'auto':'smooth',block:'start'});el.focus({preventScroll:true})}return}
  const d=e.target.closest('[data-tdrop]');if(d){if(!d.dataset.sure){d.dataset.sure='1';d.textContent='Tap again to discard';return}S.tlive=null;save();renderTests();toast('Paper discarded.')}});
/* links from results: open the shelf on aptitude or on a problem */
document.addEventListener('click',e=>{const a=e.target.closest('[data-tsapt],[data-tsprob]');if(!a)return;if(a.dataset.tsapt){IV.tab='aptitude'}else{IV.tab='coding';IV.focus=a.dataset.tsprob}},true);
/* ---------- routes, palette, the skill room's link ---------- */
function testsParse(h){let m;if(h==='tests')return{v:'tests'};if((m=/^tests-([a-z0-9-]+)$/.exec(h)))return{v:'tests',p:m[1]};return null}
function testsRoute(r){if(r.v!=='tests')return;const p=r.p||'';
  if(/^(placement|sectional|skill|coding|interview)$/.test(p)||!p){renderTests(p||null);return}
  renderTests();testsLoad().then(()=>{if(TS.P[p]&&!EX&&!TSINTRO)testsOpen(p);else if(!TS.P[p])renderTests()}).catch(()=>{})}
function testsPalItems(items){
  items.push({k:'Go to',t:'Tests',s:'Placement mocks, sectional mocks, skill tests, coding rounds and the mock interview',r:'tests',x:'exam mock placement aptitude quiz test coding round'});
  if(!TS){if(!TSFAIL)testsLoad().catch(()=>{});return}
  TS.L.placement.forEach(p=>items.push({k:'Test',t:tsTitle(p),s:'Aptitude, verbal, CS fundamentals and coding, 120 minutes',r:'tests-'+p.id,x:'placement'}));
  TS.L.sectional.forEach(p=>items.push({k:'Test',t:tsTitle(p),s:`${parr(p.items).length} questions, ${p.minutes} minutes`,r:'tests-'+p.id,c:DOM[p.domain]&&DOM[p.domain].color}));
  TS.L.coding.forEach(p=>items.push({k:'Test',t:tsTitle(p),s:'Three problems, 90 minutes, judged in your browser',r:'tests-'+p.id,x:'coding'}));
  TS.L.skill.forEach(p=>{const n=NODE[p.skill];if(n)items.push({k:'Test',t:tsTitle(p),s:`${parr(p.items).length} questions from ${n.t}`,r:'tests-'+p.id,c:DOM[n.d].color})})}
function testsSkillLink(id){const r=tsRec('sk-'+slugOf(id)),n=Math.min(15,qPractice(id).length);if(!n)return'';
  return`<p class="tsklink"><button type="button" class="btn sm ghost" data-tskill="${slugOf(id)}">Skill test: ${n} questions, 20 minutes</button>${r?`<span class="small muted">Best ${r.score} of ${r.total}${r.date?`, ${esc(nice(r.date))}`:''}</span>`:'<span class="small muted">A timed check, or untimed if you prefer.</span>'}</p>`}
document.addEventListener('click',e=>{const b=e.target.closest('[data-tskill]');if(b)testsOpen('sk-'+b.dataset.tskill)});

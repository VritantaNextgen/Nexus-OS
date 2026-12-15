/* ---------- player + island ---------- */
const badge=(n,col)=>{const p=[];for(let i=0;i<24;i++){const a=i*Math.PI/12,r=i%2?34:39;p.push((40+r*Math.cos(a)).toFixed(1)+','+(40+r*Math.sin(a)).toFixed(1))}return`<svg class="lv" viewBox="0 0 80 80" aria-hidden="true"><polygon points="${p.join(' ')}" fill="${col}"/><circle cx="40" cy="40" r="27" fill="none" stroke="#fff" stroke-width="2" stroke-dasharray="3 4"/><text x="40" y="50" text-anchor="middle" style="font:600 28px var(--fd);fill:#2b2420">${n}</text></svg>`};
function renderStats(){
  const lvn=Math.floor(S.xp/500)+1,into=S.xp%500,due=dueIds().length;
  $('#player').innerHTML=`${badge(lvn,'#f0b43c')}<div><h3>Level ${lvn}</h3><div class="xpbar" role="progressbar" aria-valuemin="0" aria-valuemax="500" aria-valuenow="${into}"><i style="width:${into/5}%"></i></div><span class="small muted">${fmt(S.xp)} XP, ${fmt(500-into)} to level ${lvn+1}</span></div>
<div class="pstats"><div><b>${streakNow()}</b><span>day streak</span></div><div><b>${Math.round(allPct()*100)}%</b><span>of the atlas mastered</span></div><div><b>${due}</b><span>review${due===1?'':'s'} due</span></div></div>
<div class="acts"><button class="btn sm" data-go="review" ${due?'':'disabled'}>${due?`Review ${Math.min(10,due)} now`:'No reviews due'}</button></div>
<p class="note">${S.sample?'Sample progress is loaded so the atlas opens mid-journey. ':''}${SYNC==='db'?'Progress saves to your account.':'Progress saves in this browser.'}</p>
<details class="pmore"><summary>${S.sample?'Start fresh':'Reset progress'}</summary><p class="small">${S.sample?'Clears the sample progress so you start from zero.':'Wipes your level, streak, answers, reviews and exam results on this device. This cannot be undone.'}</p><button class="btn sm ghost danger" data-go="reset">${S.sample?'Clear the sample and start fresh':'Wipe my progress'}</button></details>`;
  renderNext();
}
let resetArmed=0;
$('#player').addEventListener('click',e=>{const b=e.target.closest('[data-go]');if(!b)return;
  if(b.dataset.go==='review')startReview();
  if(b.dataset.go==='reset'){if(Date.now()-resetArmed>4000){resetArmed=Date.now();b.textContent='Tap again to wipe progress';return}const keep=S.sel;S=fresh(false);S.sel=keep;S.node=byDom(keep)[0].id;S.seeded=true;S.ach={};save();curLesson=null;renderAll();toast('Progress wiped. A fresh start.')}});
/* ---------- what to study next (journal) ---------- */
function weakList(){const open={},tw=typeof testsWeak==='function'?testsWeak():{};for(const id in S.box){const q=QIX[id];if(q&&NODE[q.subtopic])open[q.subtopic]=(open[q.subtopic]||0)+1}
  const w=id=>(open[id]||0)+(tw[id]||0); // reviews due plus wrong answers in the latest sitting of each test (49-tests.js)
  return N.filter(n=>w(n.id)||(level(n.id)>0&&level(n.id)<4)).sort((a,b)=>w(b.id)-w(a.id)||level(a.id)-level(b.id)).slice(0,3).map(n=>[n,open[n.id]||0,tw[n.id]||0])}
function renderNext(){const el=$('#jNext');if(!el)return;
  const due=dueIds().length,nx=NODE[nextSkill()],nd=DOM[nx.d],newbie=!S.cnt.answers&&!Object.keys(S.lessons||{}).length&&!allPct();
  const nxBtn=`<a class="btn" href="#skill-${slugOf(nx.id)}">${newbie?'Start':'Next lesson'}: ${esc(nx.s)}</a>`;
  if(newbie){el.innerHTML=`<h3>Your journal is empty, for now</h3><p style="margin-top:6px">It fills in as you study. Here is how a day goes:</p><ol class="jsteps"><li><b>Play a lesson.</b> Each skill opens with a short interactive lesson and a written chapter.</li><li><b>Practise.</b> Answer the skill's questions. Every answer shows the reasoning.</li><li><b>Review.</b> Questions you miss come back here, today and then after 2, 4, 8 and 16 days.</li><li><b>Sit a mock exam.</b> The boss gates below open as your mastery grows. Mock exam I is open now.</li></ol><div class="acts">${nxBtn}</div><p class="muted small" style="margin-top:8px">${esc(nd.name)} island, about ten minutes.</p>`;return}
  const w=weakList(),last=[0,1,2,3,4,5,6].map(exRes).filter(r=>r&&r.last).sort((a,b)=>String(b.last.date).localeCompare(String(a.last.date)))[0];
  let ex='';if(last){const t=exTally(last.last.ids.map(id=>QIX[id]||null),last.last.ans);if(t){const wk=D.filter(d=>t.by[d.id]&&t.by[d.id].w).sort((a,b)=>t.by[a.id].c/(t.by[a.id].c+t.by[a.id].w)-t.by[b.id].c/(t.by[b.id].c+t.by[b.id].w))[0];if(wk)ex=`<li><b>From your last mock exam:</b> ${esc(wk.name)} had the most misses (${t.by[wk.id].w} wrong of ${t.by[wk.id].c+t.by[wk.id].w} attempted). <a href="#island-${wk.id}">Visit ${esc(wk.name)}</a></li>`}}
  el.innerHTML=`<h3>What to study next</h3><ul class="jnext">
${due?`<li><b>${due} review${due===1?'':'s'} due today.</b> Clear these first: it takes a few minutes and keeps what you learned. <button class="btn sm" data-go="review">Review ${Math.min(10,due)} now</button></li>`:`<li><b>No reviews due.</b> Missed questions land in the review queue and come back here.</li>`}
${w.length?`<li><b>Weakest skills:</b> <span class="skl">${w.map(([n,o,tw])=>`<a class="chip" href="#skill-${slugOf(n.id)}"><span class="dot" style="--dc:${DOM[n.d].color}"></span>${esc(n.s)}<span class="muted">${o?`${o} to review`:tw?`${tw} wrong in tests`:LV[level(n.id)].toLowerCase()}</span></a>`).join('')}</span></li>`:''}
${ex}<li><b>New ground:</b> ${esc(nx.s)} on ${esc(nd.name)}. ${nxBtn}</li></ul>`}
$('#jNext')&&$('#jNext').addEventListener('click',e=>{const b=e.target.closest('[data-go=review]');if(b)startReview()});

/* ---------- heatmap + gates + exams ---------- */
function renderHeat(){
  const ranked=D.map(d=>[d,domPct(d.id)]).sort((a,b)=>b[1]-a[1]),top=ranked[0],low=ranked[ranked.length-1];
  $('#heatTitle').textContent=top[1]>0?`${top[0].name} leads at ${Math.round(top[1]*100)}%; ${low[0].name} trails at ${Math.round(low[1]*100)}%`:'Every island is waiting for its first fold';
  $('#heat').innerHTML=D.map(d=>`<div class="hrow" style="--dc:${d.color}"><b title="${esc(d.full)}">${esc(innerWidth<600?SHORT[d.id]:d.name)}</b>${byDom(d.id).map(n=>{const lv=level(n.id),lk=locked(n.id)&&!lv;return`<button class="cell${lk?' lock':''}${lv>2?' hi':''}" style="--p:${[0,14,28,44,64][lv]}%" data-cell="${n.id}" aria-label="${esc(n.t)}: ${lk?'locked':LV[lv]}" title="${esc(n.s)}: ${lk?'locked':LV[lv]}">${lv?lv:''}</button>`}).join('')}<span class="v">${Math.round(domPct(d.id)*100)}%</span></div>`).join('');
}
$('#heat').addEventListener('click',e=>{const c=e.target.closest('[data-cell]');if(c)go('skill-'+slugOf(c.dataset.cell))});
const GATE=[0,15,25,40,55,70,85],ROMAN=['I','II','III','IV','V','VI','VII'],PER=3,PASS=.75;
const passN=t=>Math.ceil(t*PASS),pctOf=(a,b)=>b?Math.round(a/b*100):0;
/* Full-length papers come from data/mocks.json (tools/build_mocks.py): 7 papers that share no question. Without it, a short paper is drawn from the bank. */
const exMin=k=>MOCKS?(MOCKS.exams[k].minutes||MOCKS.minutes||120):30;
const exCount=k=>MOCKS?MOCKS.exams[k].qids.filter(id=>QIX[id]).length:PER*8;
const fmtLeft=ms=>{const m=Math.max(0,Math.ceil(ms/60000));return m>=60?`${Math.floor(m/60)} h ${m%60} min`:`${m} min`};
function mockSet(k){if(MOCKS)return MOCKS.exams[k].qids.map(id=>QIX[id]).filter(Boolean);const out=[];D.forEach(d=>{const R=rng(97+DOM[d.id]?.name.length*13),qs=QB.filter(q=>q.domain===d.id).sort((a,b)=>a.id<b.id?-1:1);for(let i=qs.length-1;i>0;i--){const j=Math.floor(R()*(i+1));[qs[i],qs[j]]=[qs[j],qs[i]]}out.push(...qs.slice(k*PER,k*PER+PER))});return out}
/* A saved result is {score,total,date} (best sitting) plus, since Dec 2026, att (questions attempted in that
   sitting) and last (the latest sitting: ids, answers, flags, date). Older saves have neither: every read goes
   through exRes, which repairs what it can and drops what it cannot, so an old or hand-edited save still loads. */
function exSheet(x){if(!x||typeof x!=='object'||!Array.isArray(x.ids)||!Array.isArray(x.ans)||!x.ids.length||x.ids.length!==x.ans.length||!x.ids.every(i=>typeof i==='string'))return null;
  return{ids:x.ids.slice(),ans:x.ans.map(a=>Number.isInteger(a)&&a>=-1&&a<=3?a:-1),flag:x.ids.map((_,j)=>!!(Array.isArray(x.flag)&&x.flag[j])),date:typeof x.date==='string'?x.date:'',xp:0}}
function exRes(k){const r=S.exams&&S.exams[k];if(!r||typeof r!=='object')return null;const total=Math.round(+r.total),score=Math.round(+r.score);if(!(total>0)||!(score>=0))return null;
  const o={score:Math.min(score,total),total,date:typeof r.date==='string'?r.date:''},att=Math.round(+r.att);o.att=Number.isFinite(att)&&att>=o.score&&att<=total?att:null;o.last=exSheet(r.last);return o}
function exTally(qs,ans){if(!qs.length||qs.some(q=>!q))return null;const by={};let c=0,w=0,u=0;
  qs.forEach((q,j)=>{const b=by[q.domain]||(by[q.domain]={c:0,w:0,u:0,t:0});b.t++;if(!(ans[j]>=0)){b.u++;u++}else if(ans[j]===q.correct_index){b.c++;c++}else{b.w++;w++}});return{by,c,w,u,t:qs.length,a:c+w}}
function stampSvg(k,open){const p=[];for(let i=0;i<32;i++){const a=i*Math.PI/16,r=i%2?40:46;p.push((50+r*Math.cos(a)).toFixed(1)+','+(50+r*Math.sin(a)).toFixed(1))}const col=open?D[k].color:'var(--line)';return`<svg viewBox="0 0 100 100" aria-hidden="true"><polygon points="${p.join(' ')}" fill="${col}"/><circle cx="50" cy="50" r="33" fill="var(--sheet)"/><circle cx="50" cy="50" r="29" fill="none" stroke="${col}" stroke-width="2" stroke-dasharray="3 3"/><text x="50" y="60" text-anchor="middle" style="font:600 28px var(--fd);fill:var(--ink)">${ROMAN[k]}</text></svg>`}
function renderGates(){
  const pct=allPct()*100,live=S.exlive;
  $('#gates').innerHTML=GATE.map((g,k)=>{const open=pct>=g,res=exRes(k),mine=live&&live.k===k,busy=live&&!mine,n=res?res.total:exCount(k);
    const info=mine?`In progress: ${live.ans.filter(a=>a>=0).length} of ${live.ids.length} answered, ${fmtLeft(live.end-Date.now())} left. The clock keeps running while you are away.`:(res?`Best: ${res.score} of ${res.total} (${pctOf(res.score,res.total)}%). ${res.score>=passN(res.total)?'<b class="pass">Passed.</b>':`Pass mark: ${Math.round(PASS*100)}% (${passN(res.total)} of ${res.total}).`}`:`${n} questions, ${exMin(k)} minutes. Pass mark: ${Math.round(PASS*100)}% (${passN(n)} of ${n}).`)+(busy?` Finish mock exam ${ROMAN[live.k]} first.`:'');
    const rv=res&&res.last&&!mine?`<button class="btn sm ghost" data-exrev="${k}">Review last sitting</button>`:'';
    const btn=!open?'':mine?`<div class="row"><button class="btn sm" data-exam="${k}">Resume</button><button class="btn sm ghost" data-exdrop="${k}">Discard</button></div>`:`<div class="row"><button class="btn sm" data-exam="${k}" ${QSTATE==='ready'&&!busy?'':'disabled'}>${res?'Sit again':'Start'}</button>${rv}</div>`;
    return`<div class="gate sheet${open?'':' locked'}${mine?' live':''}">${open&&ARTIX['boss-'+(k+1)]?`<div class="badgewrap">${artImg('boss-'+(k+1),'badge')}<b aria-hidden="true">${ROMAN[k]}</b></div>`:stampSvg(k,open)}<h3>Mock exam ${ROMAN[k]}</h3><p>${open?info:`Opens at ${g}% mastery`}</p>${btn}</div>`}).join('');
}
$('#gates').addEventListener('click',e=>{const b=e.target.closest('[data-exam]');if(b)return startExam(+b.dataset.exam);
  const r=e.target.closest('[data-exrev]');if(r)return reviewSitting(+r.dataset.exrev);
  const d=e.target.closest('[data-exdrop]');if(!d)return;if(!d.dataset.sure){d.dataset.sure='1';d.textContent='Tap again to discard';return}S.exlive=null;save();renderGates()});
let EX=null,exBack=null;const exEl=$('#exam');
function exOpen(){exBack=document.activeElement;exEl.hidden=false;document.body.style.overflow='hidden'}
function exClose(){const wasT=EX&&EX.T;if(EX)clearInterval(EX.t);if(TSJ&&TSJ.panel){TSJ.panel.destroy();TSJ=null}EX=null;exEl.hidden=true;exEl.innerHTML='';document.body.style.overflow='';renderGates();
  if(wasT){if(ROUTE==='tests')renderTests();if(ROUTE==='skill'&&RTAB==='practice'&&typeof renderTab==='function')renderTab()}
  exBack&&exBack.isConnected&&exBack.focus({preventScroll:true});exBack=null}
function startExam(k){
  const live=S.exlive&&S.exlive.k===k?S.exlive:null;let qs,ans,flag,i=0,end;
  if(live){qs=live.ids.map(id=>QIX[id]).filter(Boolean);if(qs.length!==live.ids.length){S.exlive=null;return startExam(k)}ans=live.ans.slice();flag=live.flag.slice();i=live.i||0;end=live.end}
  else{if(S.exlive)return;qs=mockSet(k);if(!qs.length)return;ans=qs.map(()=>-1);flag=qs.map(()=>false);end=Date.now()+exMin(k)*60000}
  EX={k,qs,ans,flag,i,end,done:false,view:'q',back:!!live,away:!!live&&end<=Date.now()};exOpen();drawExam();clearInterval(EX.t);EX.t=setInterval(tick,1000);tick();if(!EX.done)exFocus()}
function exFocus(){const h=$('#exTitle');h&&h.focus({preventScroll:true})}
function tick(){if(!EX||EX.done)return;if(EX.T){testsTick();return}const s=Math.max(0,Math.round((EX.end-Date.now())/1000)),t=$('#exTimer');if(t){t.textContent=pad(Math.floor(s/60))+':'+pad(s%60);t.classList.toggle('low',s<300)}if(s<=0)finishExam()}
/* the paper in progress is saved after every change, so a closed tab or a dead battery loses nothing; the clock keeps running, as in a real exam */
function keepExam(){if(!EX||EX.done)return;if(EX.T){testsKeep();return}S.exlive={k:EX.k,ids:EX.qs.map(q=>q.id),ans:EX.ans.slice(),flag:EX.flag.slice(),i:EX.i,end:EX.end};save()}
/* code lines wrap with a hanging indent, so the line that decides the output is never cut off on a phone */
function codeHtml(s){return`<pre class="qcode"><code>${String(s).replace(/\t/g,'    ').split('\n').map(l=>{const n=Math.min(24,l.length-l.trimStart().length)+2;return`<span style="padding-left:${n}ch;text-indent:-${n}ch">${esc(l)||' '}</span>`}).join('')}</code></pre>`}
const FLAGI='<svg viewBox="0 0 16 16" width="13" height="13" aria-hidden="true" class="fi"><path d="M3 15V2h9l-2 3.5L12 9H4.5" fill="currentColor" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/></svg>';
/* the paper's sections: a boss mock's are its islands; a test paper's come from its spec EX.T (49-tests.js) */
const exKey=q=>EX.T?String(q.sec):q.domain;
function exSecs(){return EX.T?EX.T.secs.map((s,si)=>({id:String(si),name:s.name,short:s.short,color:s.color,lock:!!(EX.st&&EX.st.lock[si]),idx:EX.qs.map((q,j)=>q.sec===si?j:-1).filter(j=>j>=0)})).filter(s=>s.idx.length)
  :D.map(x=>({id:x.id,name:x.name,short:SHORT[x.id],color:x.color,lock:false,idx:EX.qs.map((y,j)=>y.domain===x.id?j:-1).filter(j=>j>=0)}))}
const exColor=j=>EX.T?EX.T.secs[EX.qs[j].sec].color:DOM[EX.qs[j].domain].color;
const exLeft=()=>EX.T?testsLeftMs():EX.end-Date.now();
const exLk=j=>!!(EX.T&&tsLocked(j));
function qBtn(j,cur){const a=EX.ans[j]>=0,f=EX.flag[j],lk=exLk(j);return`<button class="${a?'ans':''}${f?' flag':''}${cur?' cur':''}" style="--dc:${exColor(j)}" data-j="${j}" aria-label="Question ${j+1}, ${a?'answered':'not answered'}${f?', flagged':''}${lk?', time up':''}"${cur?' aria-current="true"':''}${lk?' disabled':''}>${j+1}${f?FLAGI:''}</button>`}
function drawExam(){if(EX.T)testsSync();keepExam();
  const q=EX.qs[EX.i],secs=exSecs(),d=secs.find(x=>x.id===exKey(q))||secs[0],answeredN=EX.ans.filter(a=>a>=0).length,flagN=EX.flag.filter(Boolean).length,T=EX.qs.length,left=exLeft(),word=EX.T?'test':'exam';
  const clock=!EX.T||EX.T.timing==='paper'?'<span class="timer" id="exTimer" aria-live="off"></span>':EX.T.timing==='section'?'<span class="tclocks"><span class="timer" id="exTimer" aria-live="off" title="Time left in this section"></span><small>this section · paper <b id="exTimerAll"></b></small></span>':'<span class="tclocks"><span class="timer up" id="exTimer" aria-live="off" title="Time taken"></span><small>untimed</small></span>';
  const head=`<div class="exhead"><div class="exttl"><h3 id="exTitle" tabindex="-1">${EX.T?esc(EX.T.title):`Mock exam ${ROMAN[EX.k]}`}</h3><span class="muted small exprog">${answeredN} of ${T} answered${flagN?`, ${flagN} flagged`:''}</span></div>${clock}<button class="btn sm ghost" data-e="all" aria-pressed="${EX.view!=='q'}">All ${T}</button><button class="btn sm ghost" data-e="quit">Leave for now</button></div>${EX.back?`<p class="exnote" role="status">Welcome back. Your answers were kept${left!=null?`, and the clock kept running while you were away: ${fmtLeft(left)} left`:''}.</p>`:''}${EX.note?`<p class="exnote" role="status">${esc(EX.note)}</p>`:''}`;
  EX.back=false;EX.note='';
  if(EX.view==='confirm'){const u=T-answeredN,fu=EX.ans.findIndex((a,j)=>a<0&&!exLk(j));
    exEl.innerHTML=head+`<div class="exconfirm sheet" role="alertdialog" aria-modal="true" aria-labelledby="exCfH" aria-describedby="exCfP"><h3 id="exCfH">Finish the ${word} now?</h3><p id="exCfP">You have <b>${u} unanswered</b> and <b>${flagN} flagged</b> question${flagN===1?'':'s'}${left!=null?`, with ${fmtLeft(left)} left on the clock`:''}. ${u?'Unanswered questions score zero; they are reported as not attempted. ':''}Once you finish, the answers are final.</p><div class="acts"><button class="btn" data-e="back" id="exKeep">Keep going</button><button class="btn ghost" data-e="finishgo">Finish and see results</button></div>${fu>=0?`<p style="margin-top:12px"><button class="btn sm ghost" data-j="${fu}">Go to the first unanswered (question ${fu+1})</button></p>`:''}</div>`;
    tick();$('#exKeep').focus();return}
  if(EX.view==='all'){
    exEl.innerHTML=head+`<div class="exall sheet"><h3>All ${T} questions</h3><p class="muted" style="margin:6px 0 10px">${answeredN} answered, ${T-answeredN} unanswered, ${flagN} flagged. Select a number to go to that question.</p>
<p class="exlegend"><span><i class="lg ans"></i>Answered</span><span><i class="lg"></i>Unanswered</span><span><i class="lg">${FLAGI}</i>Flagged</span></p>
${secs.map(x=>{const idx=x.idx;if(!idx.length)return'';const a=idx.filter(j=>EX.ans[j]>=0).length;return`<h4 class="exsec" style="--dc:${x.color}"><span class="dot"></span>${esc(x.name)} <small>${a} of ${idx.length} answered${x.lock?' · time up':''}</small></h4><div class="qnav">${idx.map(j=>qBtn(j,j===EX.i)).join('')}</div>`}).join('')}
<div class="acts exend"><button class="btn ghost" data-e="back">Back to question ${EX.i+1}</button><button class="btn" data-e="finish">Finish ${word}…</button></div></div>`;
    tick();return}
  const lk=exLk(EX.i),card=q.kind==='code'?testsCodeHtml(q,EX.i):`<div class="sheet exq" style="border-top:6px solid ${d.color}"><div class="qtop"><span>${esc(d.name)}${q.apt&&q.topic?` · ${esc(String(q.topic).replace(/-/g,' '))}`:''}</span><span>Question ${EX.i+1} of ${T}</span></div>${q.passage_id&&TS&&TS.pass[q.passage_id]?`<details class="tpass" open><summary>Passage</summary><div class="tpbody">${ivmd(TS.pass[q.passage_id])}</div></details>`:''}${q.apt?`<div class="stem">${ivmd(q.stem)}</div>`:`<p class="stem">${esc(q.stem)}</p>`}${q.code_snippet?codeHtml(q.code_snippet):''}
${q.options.map((o,k)=>`<button class="opt${EX.ans[EX.i]===k?' pick':''}" data-pick="${k}" aria-pressed="${EX.ans[EX.i]===k}"${lk?' disabled':''}><b>${'ABCD'[k]}</b><span>${q.apt?mdInline(o):esc(o)}</span></button>`).join('')}
<div class="acts"><button class="btn ghost sm" data-e="prev" ${EX.i?'':'disabled'}>Previous</button><button class="btn ghost sm" data-e="flag" aria-pressed="${EX.flag[EX.i]}">${EX.flag[EX.i]?'Unflag':'Flag for later'}</button><button class="btn sm" data-e="next">${EX.i<T-1?'Next':'Review answers'}</button></div></div>`;
  exEl.innerHTML=head+`<div class="exbody${q.kind==='code'?' tcbody':''}"><div class="exside"><div class="secs" role="group" aria-label="Sections">${secs.map(x=>{if(!x.idx.length)return'';const a=x.idx.filter(j=>EX.ans[j]>=0).length,on=x.id===d.id;return`<button class="chip${on?' on':''}" data-sec="${x.id}" style="--dc:${x.color}" aria-pressed="${on}"${x.lock?' disabled':''}><span class="dot"></span>${esc(x.short)} <small>${x.lock?'time up':`${a}/${x.idx.length}`}</small></button>`}).join('')}</div>
<div class="qnav" role="group" aria-label="${esc(d.name)} questions">${EX.qs.map((x,j)=>exKey(x)!==exKey(q)?'':qBtn(j,j===EX.i)).join('')}</div>${flagN?`<p class="muted small" style="margin-top:10px">${flagN} flagged in all sections</p>`:''}
<div class="exend"><button class="btn ghost sm" data-e="all">See all ${T} questions</button><button class="btn sm ghost" data-e="finish">Finish ${word}…</button></div></div>
${card}</div>`;
  if(EX.T){if(q.kind==='code')testsCodeMount();else if(TSJ&&TSJ.panel){TSJ.panel.destroy();TSJ=null}}
  tick();
}
/* moving through a paper skips any section whose time is up (placement papers) */
function exStep(dir){let i=EX.i+dir;while(i>=0&&i<EX.qs.length&&exLk(i))i+=dir;return i}
exEl.addEventListener('click',e=>{if(!EX)return;const t=e.target;
  const fl=t.closest('[data-rf]');if(fl&&EX.done){EX.filter=fl.dataset.rf;drawReview();return}
  const pk=t.closest('[data-pick]');if(pk&&!EX.done){if(exLk(EX.i))return;EX.ans[EX.i]=+pk.dataset.pick;drawExam();return}
  const j=t.closest('[data-j]');if(j&&!EX.done){if(exLk(+j.dataset.j))return;EX.i=+j.dataset.j;EX.view='q';drawExam();exEl.scrollTop=0;return}
  const sc=t.closest('[data-sec]');if(sc&&!EX.done){const i=EX.qs.findIndex(q=>exKey(q)===sc.dataset.sec);if(i>=0&&!exLk(i)){EX.i=i;drawExam();exEl.scrollTop=0}return}
  const a=t.closest('[data-e]');if(!a)return;const v=a.dataset.e;
  if(v==='prev'&&EX.i>0){const i=exStep(-1);if(i>=0){EX.i=i;drawExam()}}
  if(v==='next'){const i=exStep(1);if(i<EX.qs.length){EX.i=i;drawExam()}else{EX.view='all';drawExam();exEl.scrollTop=0}}
  if(v==='all'){EX.view=EX.view==='all'?'q':'all';drawExam();exEl.scrollTop=0}
  if(v==='back'){EX.view='q';drawExam()}
  if(v==='flag'){EX.flag[EX.i]=!EX.flag[EX.i];drawExam()}
  if(v==='finish'){EX.view='confirm';drawExam();exEl.scrollTop=0}
  if(v==='finishgo')finishExam();
  if(v==='quit'){const l=exLeft();exClose();toast(l!=null?`Paper saved. The clock keeps running: ${fmtLeft(l)} left.`:'Paper saved. Pick it up again whenever you like.')}
  if(v==='close')exClose();
  if(v==='review'){exClose();startReview()}
  if(v==='visit'){const d=a.dataset.d;exClose();go('island-'+d)}});
exEl.addEventListener('keydown',e=>{if(e.key==='Escape'&&EX&&!EX.done&&EX.view!=='q'){e.preventDefault();EX.view='q';drawExam();exFocus()}});
/* the radar plots accuracy on the questions attempted; an island with none attempted gets a hollow dot and "not attempted" */
function radar(by){const cx=240,cy=200,R=108,pts=D.map((d,i)=>{const a=-Math.PI/2+i*Math.PI/4,b=by[d.id],n=b?b.c+b.w:0;return{a,v:n?b.c/n:0,n,d}});
  const P=(a,r)=>[cx+r*Math.cos(a),cy+r*Math.sin(a)],F=p=>p.map(v=>v.toFixed(1)).join(',');
  let o=`<svg class="radar" viewBox="0 0 480 400" role="img" aria-label="Accuracy by island on attempted questions: ${D.map((d,i)=>`${SHORT[d.id]} ${pts[i].n?Math.round(pts[i].v*100)+'%':'not attempted'}`).join(', ')}">`;
  [.25,.5,.75,1].forEach(f=>o+=`<polygon points="${pts.map(p=>F(P(p.a,R*f))).join(' ')}" fill="none" stroke="var(--line)" stroke-width="1.5"/>`);
  pts.forEach(p=>{const [x,y]=P(p.a,R);o+=`<line x1="${cx}" y1="${cy}" x2="${x.toFixed(1)}" y2="${y.toFixed(1)}" stroke="var(--line)"${p.n?'':' stroke-dasharray="4 4"'}/>`});
  o+=`<polygon points="${pts.map(p=>F(P(p.a,R*p.v))).join(' ')}" fill="color-mix(in srgb,#5a7ec8 35%,transparent)" stroke="#5a7ec8" stroke-width="3"/>`;
  pts.forEach(p=>{const [x,y]=P(p.a,R+16),c=Math.cos(p.a),anc=Math.abs(c)<.2?'middle':c>0?'start':'end',dy=Math.sin(p.a)<-.5?-24:Math.sin(p.a)>.5?18:-4,[px,py]=P(p.a,R*p.v);
    o+=p.n?`<circle cx="${px.toFixed(1)}" cy="${py.toFixed(1)}" r="6" fill="${p.d.color}"/>`:'';
    o+=`<text x="${x.toFixed(1)}" y="${(y+dy).toFixed(1)}" text-anchor="${anc}"><tspan x="${x.toFixed(1)}">${esc(SHORT[p.d.id])}</tspan><tspan x="${x.toFixed(1)}" dy="20" class="${p.n?'v':'na'}">${p.n?Math.round(p.v*100)+'%':'not attempted'}</tspan></text>`});
  return o+'</svg>'}
function finishExam(){
  if(!EX||EX.done)return;if(EX.T){testsFinish();return}EX.done=true;clearInterval(EX.t);S.exlive=null;if(!S.exams||typeof S.exams!=='object')S.exams={};
  const timeout=EX.end<=Date.now()+500;let xp=0;
  EX.qs.forEach((q,j)=>{const ok=EX.ans[j]===q.correct_index;
    if(ok&&!S.seen[q.id]){S.seen[q.id]=1;if(!locked(q.subtopic)){S.pts[q.subtopic]=Math.min(8,(S.pts[q.subtopic]||0)+1)}xp+=10}if(!ok&&EX.ans[j]>=0){S.box[q.id]=1;S.due[q.id]=today()}});
  const t=exTally(EX.qs,EX.ans),prev=exRes(EX.k),last={ids:EX.qs.map(q=>q.id),ans:EX.ans.slice(),flag:EX.flag.slice(),date:today()};
  S.exams[EX.k]=!prev||t.c>prev.score?{score:t.c,total:t.t,att:t.a,date:today(),last}:{score:prev.score,total:prev.total,...(prev.att!=null?{att:prev.att}:{}),date:prev.date,last};
  S.cnt.answers+=t.a;dayLog().answers+=t.a;S.xp+=xp;touchStreak();save();refreshProgress();
  EX.xp=xp;EX.timeout=timeout;EX.best=!prev||t.c>prev.score;drawResult();
}
function reviewSitting(k){const r=exRes(k);if(!r||!r.last||EX)return;const qs=r.last.ids.map(id=>QIX[id]);if(qs.some(q=>!q)){toast('That paper has changed since you sat it, so it cannot be reviewed.');return}
  EX={k,qs,ans:r.last.ans,flag:r.last.flag,i:0,done:true,old:r.last.date};exOpen();drawResult();exFocus()}
function drawResult(){
  const t=exTally(EX.qs,EX.ans),T=t.t,pass=passN(T),acc=pctOf(t.c,t.a);
  const tried=D.filter(d=>t.by[d.id]&&t.by[d.id].c+t.by[d.id].w>0),weak=tried.filter(d=>t.by[d.id].w).sort((a,b)=>t.by[a.id].c/(t.by[a.id].c+t.by[a.id].w)-t.by[b.id].c/(t.by[b.id].c+t.by[b.id].w)||t.by[b.id].w-t.by[a.id].w).slice(0,2);
  const miss={},skip={};EX.qs.forEach((q,j)=>{if(EX.ans[j]<0)skip[q.subtopic]=(skip[q.subtopic]||0)+1;else if(EX.ans[j]!==q.correct_index)miss[q.subtopic]=(miss[q.subtopic]||0)+1});
  const missOf=d=>byDom(d.id).filter(n=>miss[n.id]).sort((a,b)=>miss[b.id]-miss[a.id]).slice(0,3),notReached=D.filter(d=>t.by[d.id]&&t.by[d.id].u);
  const sm=innerWidth<600;
  exEl.innerHTML=`<div class="exhead"><h3 id="exTitle" tabindex="-1">Mock exam ${ROMAN[EX.k]}: results${EX.old?` <small class="muted">(sat ${esc(nice(EX.old))})</small>`:''}</h3><button class="btn sm ghost" data-e="close">Back to the journal</button></div>
${EX.timeout?'<p class="exnote" role="status">Time ran out, so the paper was marked as it stood.</p>':''}
<div class="exres"><div class="sheet exscore"><div class="big">${t.c}<small> of ${T}</small></div>
<p class="exline"><span class="k ok">${t.c} correct</span><span class="k bad">${t.w} wrong</span><span class="k na">${t.u} not attempted</span></p>
<p><b>${pctOf(t.c,T)}% of the paper.</b> Pass mark: ${Math.round(PASS*100)}% (${pass} of ${T}). ${t.c>=pass?'<b class="pass">Passed.</b>':`${pass-t.c} more correct to pass.`}</p>
<p>${t.a?`<b>Accuracy: ${acc}%</b> on the ${t.a} question${t.a===1?'':'s'} you attempted.`:'You did not attempt any question, so there is no accuracy to report.'}</p>
${EX.old?'':`<p class="muted small">+${EX.xp} XP.${t.w?' Wrong answers are now in your review queue.':''}${EX.best?'':' Your best score on this gate stays as it was.'}</p>`}
${radar(t.by)}<p class="muted small" style="text-align:center">Accuracy by island, counting only the questions you attempted.</p>
<div class="acts"><a class="btn sm" href="#exRev" data-e="jump">See every question</a>${t.w&&!EX.old?`<button class="btn sm ghost" data-e="review">Review the ${t.w} wrong now</button>`:''}</div></div>
<div class="sheet"><h3>Where to go next</h3>${weak.length?`<p class="muted" style="margin-top:6px">Built only from questions you attempted and got wrong.</p>${weak.map(d=>{const b=t.by[d.id],ms=missOf(d);return`<div class="simcard" style="--dc:${d.color};margin-top:12px"><h3>${esc(d.name)}: ${b.c} of ${b.c+b.w} attempted right (${pctOf(b.c,b.c+b.w)}%)</h3>${ms.length?`<p class="small" style="margin:6px 0 4px">Missed most often:</p><div class="skl">${ms.map(n=>`<a class="chip" href="#skill-${slugOf(n.id)}" data-e="close"><span class="dot" style="--dc:${d.color}"></span>${esc(n.s)}<span class="muted">${miss[n.id]} wrong</span></a>`).join('')}</div>`:''}<p style="margin-top:8px">Rebuild the mental model in <b>${esc(SIM[d.sim].name)}</b>, then retry these skills.</p><div class="acts"><a class="btn sm" href="#sim-${esc(d.sim)}" data-e="close">Play ${esc(SIM[d.sim].name)}</a><button class="btn sm ghost" data-e="visit" data-d="${d.id}">Visit ${esc(d.name)}</button></div></div>`}).join('')}`:`<p style="margin-top:6px">${t.a?`No wrong answers among the ${t.a} you attempted.`:'Nothing attempted, so there is nothing to diagnose yet.'}</p>`}
${notReached.length?`<h4 style="margin-top:16px">You did not reach</h4><p class="muted small" style="margin:4px 0 8px">${t.u} question${t.u===1?'':'s'} left unanswered. They score zero but say nothing about what you know, so they are not in the advice above.</p><ul class="exnr">${notReached.map(d=>`<li style="--dc:${d.color}"><span class="dot"></span><span>${esc(d.name)}</span><b>${t.by[d.id].u} of ${t.by[d.id].t}</b><button class="btn sm ghost" data-e="visit" data-d="${d.id}" aria-label="Visit ${esc(d.name)}">Visit</button></li>`).join('')}</ul>`:''}
<div class="tscroll"><table class="extab"><caption class="sr">Results by island</caption><thead><tr><th scope="col">Island</th>${sm?'<th scope="col">Right/ tried</th>':'<th scope="col">Right</th><th scope="col">Wrong</th>'}<th scope="col">Not tried</th><th scope="col">Accuracy</th></tr></thead><tbody>${D.map(d=>{const b=t.by[d.id];if(!b)return'';return`<tr><th scope="row">${esc(sm?SHORT[d.id]:d.name)}</th>${sm?`<td>${b.c}/${b.c+b.w}</td>`:`<td>${b.c}</td><td>${b.w}</td>`}<td>${b.u}</td><td>${b.c+b.w?pctOf(b.c,b.c+b.w)+'%':'–'}</td></tr>`}).join('')}</tbody></table></div><p class="tshint" aria-hidden="true">scroll →</p></div>
<div class="sheet exrev" id="exRev"></div></div>`;
  exEl.querySelectorAll('.tscroll').forEach(w=>{const f=()=>w.classList.toggle('more',w.scrollWidth>w.clientWidth+2&&w.scrollLeft+w.clientWidth<w.scrollWidth-2);f();w.addEventListener('scroll',f,{passive:true})});
  EX.filter=t.w?'wrong':t.u?'skip':'all';drawReview();exEl.scrollTop=0;exFocus();
}
function drawReview(){const el=$('#exRev');if(!el)return;const st=j=>EX.qs[j].kind==='code'?testsCodeStatus(j):EX.ans[j]<0?'skip':EX.ans[j]===EX.qs[j].correct_index?'right':'wrong';
  const F=[['all','All'],['wrong','Wrong'],['skip','Not attempted'],['flag','Flagged'],['right','Right']],has=f=>EX.qs.map((_,j)=>j).filter(j=>f==='all'||(f==='flag'?EX.flag[j]:st(j)===f));
  const list=has(EX.filter),L={right:'Right',wrong:'Wrong',skip:'Not attempted'},LC={right:'All tests passed',wrong:'Some tests failed',skip:'Not submitted'};
  el.innerHTML=`<h3>Question by question</h3><div class="filters" role="group" aria-label="Show">${F.map(([k,l])=>`<button class="chip" data-rf="${k}" aria-pressed="${EX.filter===k}">${l} <small>${has(k).length}</small></button>`).join('')}</div>
${list.length?`<ol class="rvlist">${list.map(j=>{const q=EX.qs[j],s=st(j),n=NODE[q.subtopic],a=EX.ans[j],ap=!!q.apt;
  const where=EX.T?`${esc(EX.T.secs[q.sec].short)}${n?' · '+esc(n.s):q.topic?' · '+esc(String(q.topic).replace(/-/g,' ')):''}`:`${esc(SHORT[q.domain])} · ${esc(n?n.s:'')}`;
  const head=`<div class="qtop"><span>Question ${j+1} · ${where}</span><span class="tag ${s}">${(q.kind==='code'?LC:L)[s]}${EX.flag[j]?` · ${FLAGI} flagged`:''}</span></div>`;
  if(q.kind==='code')return`<li class="rvi ${s}" style="--dc:${exColor(j)}">${head}<p class="stem"><b>${esc(q.prob.title)}</b></p>${testsCodeReview(q,j)}</li>`;
  const o=k=>ap?mdInline(q.options[k]):esc(q.options[k]);
  return`<li class="rvi ${s}" style="--dc:${exColor(j)}">${head}${q.passage_id&&TS&&TS.pass[q.passage_id]?`<details class="tpass"><summary>Passage</summary><div class="tpbody">${ivmd(TS.pass[q.passage_id])}</div></details>`:''}${ap?`<div class="stem">${ivmd(q.stem)}</div>`:`<p class="stem">${esc(q.stem)}</p>`}${q.code_snippet?codeHtml(q.code_snippet):''}
<p class="ya ${s}"><b>Your answer:</b> ${a<0?'not attempted':`${'ABCD'[a]}. ${o(a)}`}</p>${s==='right'?'':`<p class="ra"><b>Right answer:</b> ${'ABCD'[q.correct_index]}. ${o(q.correct_index)}</p>`}<div class="expl">${ap?ivmd(q.explanation):esc(q.explanation)}</div>${n?`<p style="margin-top:8px"><a href="#skill-${slugOf(n.id)}" data-e="close">Open ${esc(n.s)}</a></p>`:''}</li>`}).join('')}</ol>`:`<p class="empty">No questions in this group.</p>`}`}
exEl.addEventListener('click',e=>{const j=e.target.closest('[data-e=jump]');if(j){e.preventDefault();const r=$('#exRev');r&&r.scrollIntoView({behavior:REDUCED?'auto':'smooth',block:'start'})}},true);

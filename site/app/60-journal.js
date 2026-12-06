/* ---------- player + island ---------- */
const badge=(n,col)=>{const p=[];for(let i=0;i<24;i++){const a=i*Math.PI/12,r=i%2?34:39;p.push((40+r*Math.cos(a)).toFixed(1)+','+(40+r*Math.sin(a)).toFixed(1))}return`<svg class="lv" viewBox="0 0 80 80" aria-hidden="true"><polygon points="${p.join(' ')}" fill="${col}"/><circle cx="40" cy="40" r="27" fill="none" stroke="#fff" stroke-width="2" stroke-dasharray="3 4"/><text x="40" y="50" text-anchor="middle" style="font:600 28px var(--fd);fill:#2b2420">${n}</text></svg>`};
function renderStats(){
  const lvn=Math.floor(S.xp/500)+1,into=S.xp%500,due=dueIds().length;
  $('#player').innerHTML=`${badge(lvn,'#f0b43c')}<div><h3>Level ${lvn}</h3><div class="xpbar" role="progressbar" aria-valuemin="0" aria-valuemax="500" aria-valuenow="${into}"><i style="width:${into/5}%"></i></div><span class="small muted">${fmt(S.xp)} XP, ${fmt(500-into)} to level ${lvn+1}</span></div>
<div class="pstats"><div><b>${streakNow()}</b><span>day streak</span></div><div><b>${Math.round(allPct()*100)}%</b><span>of the atlas mastered</span></div><div><b>${due}</b><span>review${due===1?'':'s'} due</span></div></div>
<div class="acts"><button class="btn sm" data-go="review" ${due?'':'disabled'}>Review now</button><button class="btn sm ghost" data-go="reset">${S.sample?'Start fresh':'Reset progress'}</button></div>
<p class="note">${S.sample?'Sample progress is loaded so the atlas opens mid-journey. ':''}${SYNC==='db'?'Progress saves to your account.':'Progress saves in this browser.'}</p>`;
}
let resetArmed=0;
$('#player').addEventListener('click',e=>{const b=e.target.closest('[data-go]');if(!b)return;
  if(b.dataset.go==='review')startReview();
  if(b.dataset.go==='reset'){if(Date.now()-resetArmed>4000){resetArmed=Date.now();b.textContent='Tap again to wipe progress';return}const keep=S.sel;S=fresh(false);S.sel=keep;S.node=byDom(keep)[0].id;S.seeded=true;S.ach={};save();curLesson=null;renderAll();toast('Progress wiped. A fresh start.')}});
/* ---------- heatmap + gates + exams ---------- */
function renderHeat(){
  const ranked=D.map(d=>[d,domPct(d.id)]).sort((a,b)=>b[1]-a[1]),top=ranked[0],low=ranked[ranked.length-1];
  $('#heatTitle').textContent=top[1]>0?`${top[0].name} leads at ${Math.round(top[1]*100)}%; ${low[0].name} trails at ${Math.round(low[1]*100)}%`:'Every island is waiting for its first fold';
  $('#heat').innerHTML=D.map(d=>`<div class="hrow" style="--dc:${d.color}"><b title="${esc(d.full)}">${esc(innerWidth<600?SHORT[d.id]:d.name)}</b>${byDom(d.id).map(n=>{const lv=level(n.id),lk=locked(n.id)&&!lv;return`<button class="cell${lk?' lock':''}" style="--p:${[0,12,24,36,52][lv]}%" data-cell="${n.id}" aria-label="${esc(n.t)}: ${lk?'locked':LV[lv]}" title="${esc(n.s)}"></button>`}).join('')}<span class="v">${Math.round(domPct(d.id)*100)}%</span></div>`).join('');
}
$('#heat').addEventListener('click',e=>{const c=e.target.closest('[data-cell]');if(c)go('skill-'+slugOf(c.dataset.cell))});
const GATE=[0,15,25,40,55,70,85],ROMAN=['I','II','III','IV','V','VI','VII'],PER=3;
/* Full-length papers come from data/mocks.json (tools/build_mocks.py): 7 papers that share no question. Without it, a short paper is drawn from the bank. */
const exMin=k=>MOCKS?(MOCKS.exams[k].minutes||MOCKS.minutes||120):30;
const exCount=k=>MOCKS?MOCKS.exams[k].qids.filter(id=>QIX[id]).length:PER*8;
const fmtLeft=ms=>{const m=Math.max(0,Math.ceil(ms/60000));return m>=60?`${Math.floor(m/60)} h ${m%60} min`:`${m} min`};
function mockSet(k){if(MOCKS)return MOCKS.exams[k].qids.map(id=>QIX[id]).filter(Boolean);const out=[];D.forEach(d=>{const R=rng(97+DOM[d.id]?.name.length*13),qs=QB.filter(q=>q.domain===d.id).sort((a,b)=>a.id<b.id?-1:1);for(let i=qs.length-1;i>0;i--){const j=Math.floor(R()*(i+1));[qs[i],qs[j]]=[qs[j],qs[i]]}out.push(...qs.slice(k*PER,k*PER+PER))});return out}
function stampSvg(k,open){const p=[];for(let i=0;i<32;i++){const a=i*Math.PI/16,r=i%2?40:46;p.push((50+r*Math.cos(a)).toFixed(1)+','+(50+r*Math.sin(a)).toFixed(1))}const col=open?D[k].color:'var(--line)';return`<svg viewBox="0 0 100 100" aria-hidden="true"><polygon points="${p.join(' ')}" fill="${col}"/><circle cx="50" cy="50" r="33" fill="var(--sheet)"/><circle cx="50" cy="50" r="29" fill="none" stroke="${col}" stroke-width="2" stroke-dasharray="3 3"/><text x="50" y="60" text-anchor="middle" style="font:600 28px var(--fd);fill:var(--ink)">${ROMAN[k]}</text></svg>`}
function renderGates(){
  const pct=allPct()*100,live=S.exlive;
  $('#gates').innerHTML=GATE.map((g,k)=>{const open=pct>=g,res=S.exams[k],mine=live&&live.k===k,busy=live&&!mine;
    const info=mine?`In progress: ${live.ans.filter(a=>a>=0).length} of ${live.ids.length} answered, ${fmtLeft(live.end-Date.now())} left on the clock`:(res?`Best: ${res.score} of ${res.total}`:`${exCount(k)} questions, ${exMin(k)} minutes`)+(busy?`. Finish mock exam ${ROMAN[live.k]} first.`:'');
    const btn=!open?'':mine?`<div class="row"><button class="btn sm" data-exam="${k}">Resume</button><button class="btn sm ghost" data-exdrop="${k}">Discard</button></div>`:`<button class="btn sm" data-exam="${k}" ${QSTATE==='ready'&&!busy?'':'disabled'}>${res?'Sit again':'Start'}</button>`;
    return`<div class="gate sheet${open?'':' locked'}${mine?' live':''}">${open&&ARTIX['boss-'+(k+1)]?`<div class="badgewrap">${artImg('boss-'+(k+1),'badge')}<b aria-hidden="true">${ROMAN[k]}</b></div>`:stampSvg(k,open)}<h3>Mock exam ${ROMAN[k]}</h3><p>${open?info:`Opens at ${g}% mastery`}</p>${btn}</div>`}).join('');
}
$('#gates').addEventListener('click',e=>{const b=e.target.closest('[data-exam]');if(b)return startExam(+b.dataset.exam);
  const d=e.target.closest('[data-exdrop]');if(!d)return;if(!d.dataset.sure){d.dataset.sure='1';d.textContent='Tap again to discard';return}S.exlive=null;save();renderGates()});
let EX=null;const exEl=$('#exam');
function startExam(k){
  const live=S.exlive&&S.exlive.k===k?S.exlive:null;let qs,ans,flag,i=0,end;
  if(live){qs=live.ids.map(id=>QIX[id]).filter(Boolean);if(qs.length!==live.ids.length){S.exlive=null;return startExam(k)}ans=live.ans.slice();flag=live.flag.slice();i=live.i||0;end=live.end}
  else{if(S.exlive)return;qs=mockSet(k);if(!qs.length)return;ans=qs.map(()=>-1);flag=qs.map(()=>false);end=Date.now()+exMin(k)*60000}
  EX={k,qs,ans,flag,i,end,done:false};exEl.hidden=false;document.body.style.overflow='hidden';drawExam();clearInterval(EX.t);EX.t=setInterval(tick,1000);tick()}
function tick(){if(!EX||EX.done)return;const s=Math.max(0,Math.round((EX.end-Date.now())/1000)),t=$('#exTimer');if(t){t.textContent=pad(Math.floor(s/60))+':'+pad(s%60);t.classList.toggle('low',s<300)}if(s<=0)finishExam()}
/* the paper in progress is saved after every change, so a closed tab or a dead battery loses nothing; the clock keeps running, as in a real exam */
function keepExam(){if(!EX||EX.done)return;S.exlive={k:EX.k,ids:EX.qs.map(q=>q.id),ans:EX.ans.slice(),flag:EX.flag.slice(),i:EX.i,end:EX.end};save()}
function drawExam(){keepExam();
  const q=EX.qs[EX.i],d=DOM[q.domain],answeredN=EX.ans.filter(a=>a>=0).length;
  exEl.innerHTML=`<div class="exhead"><h3 id="exTitle">Mock exam ${ROMAN[EX.k]}</h3><span class="muted small">${answeredN} of ${EX.qs.length} answered</span><span class="timer" id="exTimer" aria-live="off"></span><button class="btn sm" data-e="finish">Finish exam</button><button class="btn sm ghost" data-e="quit" title="Your answers are kept and the clock keeps running">Leave for now</button></div>
<div class="exbody"><div><div class="secs" role="group" aria-label="Sections">${D.map(x=>{const idx=EX.qs.map((y,j)=>y.domain===x.id?j:-1).filter(j=>j>=0);if(!idx.length)return'';const a=idx.filter(j=>EX.ans[j]>=0).length,on=x.id===q.domain;return`<button class="chip${on?' on':''}" data-sec="${x.id}" style="--dc:${x.color}" aria-pressed="${on}"><span class="dot"></span>${esc(SHORT[x.id])} <small>${a}/${idx.length}</small></button>`}).join('')}</div>
<div class="qnav" aria-label="${esc(d.name)} questions">${EX.qs.map((x,j)=>x.domain!==q.domain?'':`<button class="${EX.ans[j]>=0?'ans':''}${EX.flag[j]?' flag':''}${j===EX.i?' cur':''}" style="--dc:${DOM[x.domain].color}" data-j="${j}" aria-label="Question ${j+1}${EX.ans[j]>=0?', answered':''}${EX.flag[j]?', flagged':''}">${j+1}</button>`).join('')}</div>${EX.flag.some(Boolean)?`<p class="muted small" style="margin-top:10px">${EX.flag.filter(Boolean).length} flagged in all sections</p>`:''}</div>
<div class="sheet exq" style="border-top:6px solid ${d.color}"><div class="qtop"><span>${esc(d.name)}</span><span>Question ${EX.i+1} of ${EX.qs.length}</span></div><p class="stem">${esc(q.stem)}</p>${q.code_snippet?`<pre><code>${esc(q.code_snippet)}</code></pre>`:''}
${q.options.map((o,k)=>`<button class="opt${EX.ans[EX.i]===k?' pick':''}" data-pick="${k}"><b>${'ABCD'[k]}</b><span>${esc(o)}</span></button>`).join('')}
<div class="acts"><button class="btn ghost sm" data-e="prev" ${EX.i?'':'disabled'}>Previous</button><button class="btn ghost sm" data-e="flag">${EX.flag[EX.i]?'Unflag':'Flag for later'}</button><button class="btn sm" data-e="next">${EX.i<EX.qs.length-1?'Next':'Review answers'}</button></div></div></div>`;
  tick();
}
exEl.addEventListener('click',e=>{if(!EX)return;const t=e.target;
  const pk=t.closest('[data-pick]');if(pk&&!EX.done){EX.ans[EX.i]=+pk.dataset.pick;drawExam();return}
  const j=t.closest('[data-j]');if(j){EX.i=+j.dataset.j;drawExam();return}
  const sc=t.closest('[data-sec]');if(sc){const i=EX.qs.findIndex(q=>q.domain===sc.dataset.sec);if(i>=0){EX.i=i;drawExam()}return}
  const a=t.closest('[data-e]');if(!a)return;const v=a.dataset.e;
  if(v==='prev'&&EX.i>0){EX.i--;drawExam()}
  if(v==='next'){if(EX.i<EX.qs.length-1){EX.i++;drawExam()}else{const f=EX.flag.indexOf(true),u=EX.ans.indexOf(-1);EX.i=f>=0?f:u>=0?u:EX.i;drawExam()}}
  if(v==='flag'){EX.flag[EX.i]=!EX.flag[EX.i];drawExam()}
  if(v==='finish')finishExam();
  if(v==='quit'||v==='close'){clearInterval(EX.t);EX=null;exEl.hidden=true;document.body.style.overflow='';renderGates()}
  if(v==='visit'){const d=a.dataset.d;clearInterval(EX.t);EX=null;exEl.hidden=true;document.body.style.overflow='';go('island-'+d)}});
function radar(by){const cx=220,cy=180,R=125,pts=D.map((d,i)=>{const a=-Math.PI/2+i*Math.PI/4,[r,t]=by[d.id]||[0,0],v=t?r/t:0;return{a,v,d}});
  const P=(a,r)=>(cx+r*Math.cos(a)).toFixed(1)+','+(cy+r*Math.sin(a)).toFixed(1);
  let o=`<svg class="radar" viewBox="0 0 440 360" role="img" aria-label="Score by domain">`;
  [.25,.5,.75,1].forEach(f=>o+=`<polygon points="${pts.map(p=>P(p.a,R*f)).join(' ')}" fill="none" stroke="var(--line)" stroke-width="1.5"/>`);
  pts.forEach(p=>o+=`<line x1="${cx}" y1="${cy}" x2="${P(p.a,R).split(',')[0]}" y2="${P(p.a,R).split(',')[1]}" stroke="var(--line)"/>`);
  o+=`<polygon points="${pts.map(p=>P(p.a,R*p.v)).join(' ')}" fill="color-mix(in srgb,#5a7ec8 35%,transparent)" stroke="#5a7ec8" stroke-width="3"/>`;
  pts.forEach(p=>{const [x,y]=P(p.a,R+22).split(',').map(Number),anc=Math.abs(Math.cos(p.a))<.2?'middle':Math.cos(p.a)>0?'start':'end';o+=`<circle cx="${P(p.a,R*p.v).split(',')[0]}" cy="${P(p.a,R*p.v).split(',')[1]}" r="5" fill="${p.d.color}"/><text x="${x}" y="${y+5}" text-anchor="${anc}">${esc(SHORT[p.d.id])}</text>`});
  return o+'</svg>'}
function finishExam(){
  if(!EX||EX.done)return;EX.done=true;clearInterval(EX.t);S.exlive=null;
  const by={};let right=0,xp=0;EX.qs.forEach((q,j)=>{const ok=EX.ans[j]===q.correct_index;by[q.domain]=by[q.domain]||[0,0];by[q.domain][1]++;if(ok){by[q.domain][0]++;right++}
    if(ok&&!S.seen[q.id]){S.seen[q.id]=1;if(!locked(q.subtopic)){S.pts[q.subtopic]=Math.min(8,(S.pts[q.subtopic]||0)+1)}xp+=10}if(!ok&&EX.ans[j]>=0){S.box[q.id]=1;S.due[q.id]=today()}});
  const prev=S.exams[EX.k];if(!prev||right>prev.score)S.exams[EX.k]={score:right,total:EX.qs.length,date:today()};
  S.cnt.answers+=EX.ans.filter(x=>x>=0).length;dayLog().answers+=EX.ans.filter(x=>x>=0).length;S.xp+=xp;touchStreak();save();refreshProgress();
  const weak=D.map(d=>[d,by[d.id]?by[d.id][0]/by[d.id][1]:1]).sort((a,b)=>a[1]-b[1]).slice(0,2);
  const miss={};EX.qs.forEach((q,j)=>{if(EX.ans[j]!==q.correct_index){miss[q.subtopic]=(miss[q.subtopic]||0)+1}});
  const weakSkills=d=>byDom(d.id).filter(n=>miss[n.id]).sort((a,b)=>miss[b.id]-miss[a.id]).slice(0,3);
  exEl.innerHTML=`<div class="exhead"><h3 id="exTitle">Mock exam ${ROMAN[EX.k]}: results</h3><button class="btn sm" data-e="close">Back to the atlas</button></div>
<div class="exbody" style="grid-template-columns:minmax(0,1fr) minmax(0,1fr)"><div class="sheet"><div class="big">${right}<small> of ${EX.qs.length}</small></div><p class="muted">${Math.round(right/EX.qs.length*100)}% correct, +${xp} XP. Wrong answers are now in your review queue.</p>${radar(by)}</div>
<div class="sheet"><h3>Where to go next</h3><p class="muted" style="margin-top:6px">Your two weakest islands, with their simulations for remediation.</p>${weak.map(([d,v])=>`<div class="simcard" style="--dc:${d.color};margin-top:12px"><h3>${esc(d.name)}: ${Math.round(v*100)}%</h3>${weakSkills(d).length?`<p class="small" style="margin:6px 0 4px">Missed most often:</p><div class="skl">${weakSkills(d).map(n=>`<a class="chip" href="#skill-${slugOf(n.id)}" data-e="close"><span class="dot" style="--dc:${d.color}"></span>${esc(n.s)}<span class="muted">${miss[n.id]} missed</span></a>`).join('')}</div>`:''}<p style="margin-top:8px">Rebuild the mental model in <b>${esc(SIM[d.sim].name)}</b>, then retry these skills.</p><div class="acts"><a class="btn sm" href="#sim-${esc(d.sim)}" data-e="close">Play ${esc(SIM[d.sim].name)}</a><button class="btn sm ghost" data-e="visit" data-d="${d.id}">Visit ${esc(d.name)}</button></div></div>`).join('')}
<table style="margin-top:16px"><thead><tr><th>Domain</th><th>Right</th><th>Score</th></tr></thead><tbody>${D.map(d=>{const b=by[d.id]||[0,0];return`<tr><td>${esc(d.name)}</td><td>${b[0]} of ${b[1]}</td><td>${b[1]?Math.round(b[0]/b[1]*100):0}%</td></tr>`}).join('')}</tbody></table></div></div>`;
  exEl.scrollTop=0;
}


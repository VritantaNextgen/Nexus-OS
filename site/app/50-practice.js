/* ---------- quiz + spaced review ---------- */
function answered(q,ok){
  let g=0;const id=q.subtopic;
  if(ok&&!S.seen[q.id]){S.seen[q.id]=1;if(NODE[id]&&!locked(id)){S.pts[id]=Math.min(8,(S.pts[id]||0)+1);g=20}else g=10}
  if(!q.fresh){if(!ok){S.box[q.id]=1;S.due[q.id]=today()}else if(S.box[q.id]){const b=S.box[q.id]+1;if(b>5){delete S.box[q.id];delete S.due[q.id]}else{S.box[q.id]=b;S.due[q.id]=addDays(today(),[1,2,4,8,16][b-1])}}}
  S.cnt.answers++;dayLog().answers++;
  S.xp+=g;touchStreak();save();refreshProgress();return g;
}
function refreshProgress(){renderStats();renderHud();renderToday();redrawWorld();if(ROUTE==='island'){renderIsland();renderTree()}renderHeat();renderReview();renderGates();const h=$('#dHead');if(h)h.innerHTML=detailHead()}
function qCard(q,i,n,title){return`<div class="q"><div class="qtop"><span>${esc(title)}</span><span>${i+1} of ${n}</span></div><p class="stem">${esc(q.stem)}</p>${q.code_snippet?`<pre><code>${esc(q.code_snippet)}</code></pre>`:''}<div class="opts">${q.options.map((o,k)=>`<button class="opt" data-k="${k}"><b>${'ABCD'[k]}</b><span>${esc(o)}</span></button>`).join('')}</div><div class="after"></div></div>`}
function runQuiz(host,items,{title='Practice',done}={}){
  let i=0,right=0,xp=0;
  const show=()=>{
    if(i>=items.length){host.innerHTML=`<div class="q"><div class="qtop"><span>${esc(title)}</span><span>Done</span></div><h3>${right} of ${items.length} right${xp?`, +${xp} XP`:''}</h3><p class="muted">${right<items.length?'Missed questions are in your review queue for today.':'Clean sweep.'}</p><div class="acts"><button class="btn ghost" data-x="again">Go again</button></div></div>`;host.querySelector('[data-x=again]').onclick=()=>{i=0;right=0;xp=0;show()};if(right===items.length&&items.length>=3){S.cnt.sweeps++;save()}done&&done(right);return}
    const q=items[i];host.innerHTML=qCard(q,i,items.length,title);
    host.querySelectorAll('.opt').forEach(b=>b.onclick=()=>{const k=+b.dataset.k,ok=k===q.correct_index;host.querySelectorAll('.opt').forEach((x,j)=>{x.disabled=true;if(j===q.correct_index)x.classList.add('right');else if(j===k)x.classList.add('wrong')});
      if(ok)right++;xp+=answered(q,ok);
      host.querySelector('.after').innerHTML=`<div class="expl"><b>${ok?'Right.':'Not quite.'}</b> ${esc(q.explanation)}</div><div class="acts"><button class="btn" data-x="next">${i+1<items.length?'Next question':'See result'}</button></div>`;
      const nx=host.querySelector('[data-x=next]');nx.onclick=()=>{i++;show();host.scrollIntoView({behavior:'smooth',block:'nearest'})};nx.focus({preventScroll:true})})};
  show();
}
function startReview(){const ids=dueIds();if(!ids.length)return;if(ROUTE!=='journal')go('journal');setTimeout(()=>{const h=$('#rvHost');if(!h)return;h.scrollIntoView({behavior:REDUCED?'auto':'smooth',block:'center'});runQuiz(h,ids.slice(0,10).map(id=>QIX[id]),{title:'Review',done:r=>{dayLog().reviews+=ids.slice(0,10).length;save();renderToday()}})},ROUTE==='journal'?0:80)}
function renderReview(){
  const ids=dueIds(),boxes=[1,2,3,4,5].map(b=>Object.keys(S.box).filter(id=>S.box[id]===b&&QIX[id]).length);
  $('#rvInfo').innerHTML=`<h3>Review queue</h3><p class="muted small" style="margin-top:6px">Missed questions come back after 1, 2, 4, 8 and 16 days. Answer one right five times and it graduates.</p>
<div class="bars" style="margin:10px 0">${boxes.map((c,k)=>`<div class="r"><span>Box ${k+1}</span><div><div class="bar" style="width:${Math.min(100,c*12)}%;min-width:${c?'6px':'0'}"></div></div><span class="v">${c} card${c===1?'':'s'}</span></div>`).join('')}</div>
${ids.length?`<p style="font-weight:800">${ids.length} due today</p><div class="acts"><button class="btn" id="rvGo">Review ${Math.min(10,ids.length)} now</button></div>`:`<p class="empty">${QSTATE==='ready'?'Nothing due. Missed questions land here.':QSTATE==='failed'?'The question bank didn’t load. Check your connection, then reload.':'The question bank is loading.'}</p>`}`;
  const g=$('#rvGo');g&&(g.onclick=startReview);
}

/* ---------- Claude tutor ---------- */
function tutorUI(){document.querySelectorAll('.tut').forEach(el=>el.hidden=!SMP);const off=document.querySelector('.tutoff');off&&(off.hidden=!!SMP||FEEDSTATE==='connecting')}
let tutorCtl=null;
function tutorFail(e,el){const c=e&&e.code;el.textContent=c==='rate_limited'?'The tutor is busy right now. Try again in a minute.':c==='not_granted'?'The tutor isn’t available in this view.':'The tutor couldn’t answer just now.';if(c==='not_granted'){SMP=null;tutorUI()}}
async function tutorStream(prompt,host,label){
  if(!SMP)return;tutorCtl&&tutorCtl.abort();tutorCtl=new AbortController();
  host.innerHTML=`<div class="q"><div class="qtop"><span>${esc(label)}</span><span>Claude tutor</span></div><p class="tt">Thinking…</p></div>`;const p=host.querySelector('.tt');
  S.cnt.tutor++;save();
  try{const r=await SMP(prompt,{modelTier:'default',cache:false,signal:tutorCtl.signal,onText:({text})=>{p.textContent=text}});p.textContent=r.text}catch(e){if(e&&e.name==='AbortError')return;tutorFail(e,p)}
}
const ctx=n=>`Skill: "${n.t}" in the domain ${DOM[n.d].full}. The app's one-line mental model: "${n.aha}". Common misreadings: ${n.mis.join('; ')}.`;
function tutorExplain(n){tutorStream(`You are a warm, precise tutor inside a computer-science study app for working engineers. ${ctx(n)}\nExplain this skill a different way from the mental model above: open with one everyday analogy, then the exact idea, then one tiny worked example (a few lines of code or numbers). Under 170 words. Plain text with short paragraphs; no markdown symbols, no headings.`,$('#qa'),'Explained another way')}
function tutorAsk(n,qs){tutorStream(`You are a warm, precise tutor inside a computer-science study app for working engineers. ${ctx(n)}\nThe learner asks: """${qs.slice(0,600)}"""\nAnswer accurately in under 180 words. If the question is off-topic for computing, answer briefly and steer back to the skill. Plain text, short paragraphs, no markdown symbols.`,$('#qa'),'Your question')}
async function tutorQuestion(n){
  if(!SMP)return;S.cnt.tutor++;save();const host=$('#qa');host.innerHTML=`<div class="q"><p class="tt">Writing a fresh question…</p></div>`;
  try{const v=await SMP.json(`Write one new multiple-choice question that tests real understanding of this skill for a working engineer. ${ctx(n)}\nUse one of the misreadings as a tempting wrong option. Options must be similar in length. Return JSON only: {"stem":string,"code_snippet":string or null (at most 14 lines, only if it helps),"options":[4 strings],"correct_index":0-3,"explanation":"2-3 sentences"}`,{modelTier:'default',cache:false});
    if(!v||typeof v.stem!=='string'||!Array.isArray(v.options)||v.options.length!==4||!v.options.every(o=>typeof o==='string')||!Number.isInteger(v.correct_index)||v.correct_index<0||v.correct_index>3)throw{code:'shape'};
    runQuiz(host,[{id:'ai-'+Date.now(),subtopic:n.id,fresh:true,stem:v.stem,code_snippet:typeof v.code_snippet==='string'&&v.code_snippet.trim()?v.code_snippet:null,options:v.options,correct_index:v.correct_index,explanation:String(v.explanation||'')}],{title:'Fresh question'})}
  catch(e){tutorFail(e,host.querySelector('.tt'))}
}


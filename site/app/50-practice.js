/* ---------- quiz + spaced review ---------- */
function answered(q,ok){
  let g=0;const id=q.subtopic;
  if(ok&&!S.seen[q.id]){S.seen[q.id]=1;if(NODE[id]&&!locked(id)){S.pts[id]=Math.min(8,(S.pts[id]||0)+1);g=20}else g=10}
  if(!q.fresh){if(!ok){S.box[q.id]=1;S.due[q.id]=today()}else if(S.box[q.id]){const b=S.box[q.id]+1;if(b>5){delete S.box[q.id];delete S.due[q.id]}else{S.box[q.id]=b;S.due[q.id]=addDays(today(),[1,2,4,8,16][b-1])}}}
  S.cnt.answers++;dayLog().answers++;
  S.xp+=g;touchStreak();save();refreshProgress();return g;
}
function refreshProgress(){renderStats();renderHud();renderToday();redrawWorld();if(ROUTE==='island'){renderIsland();renderTree()}renderHeat();renderReview();renderGates();const h=$('#dHead');if(h)h.innerHTML=detailHead()}
function qCard(q,i,n,title){return`<div class="q"><div class="qtop"><span>${esc(title)}</span><span>${i+1} of ${n}</span></div><p class="stem">${esc(q.stem)}</p>${q.code_snippet?codeHtml(q.code_snippet):''}<div class="opts">${q.options.map((o,k)=>`<button class="opt" data-k="${k}"><b>${'ABCD'[k]}</b><span>${esc(o)}</span></button>`).join('')}</div><div class="after"></div></div>`}
/* which chapter topic of a skill's guide a question is about: the topic whose title, coverage and terms share
   the most words with the question, its right answer and its explanation */
const QSTOP=new Set('this that with from what which when where their there these those your into then than does each other only more most also have will would could should about after before over under while being been were they them what'.split(' '));
const qWords=t=>new Set(String(t).toLowerCase().match(/[a-z][a-z0-9+#]{3,}/g)?.filter(w=>!QSTOP.has(w))||[]);
const flat=v=>v==null?'':typeof v==='string'?v:Array.isArray(v)?v.map(flat).join(' '):typeof v==='object'?Object.values(v).map(flat).join(' '):String(v);
function topicFor(q,G){if(!G||!Array.isArray(G.topics)||!G.topics.length)return null;const w=qWords(q.stem+' '+q.options[q.correct_index]+' '+q.explanation);let best=null,bs=0;
  G.topics.forEach(t=>{const tw=qWords(t.title+' '+t.title+' '+flat(t.covers)+' '+flat(t.terms));let sc=0;tw.forEach(x=>{if(w.has(x))sc++});if(sc>bs){bs=sc;best=t}});return best||G.topics[0]}
function openTopic(sid,tid){if(!NODE[sid])return;if(ROUTE==='skill'&&S.node===sid&&tid&&typeof skOpenTopic==='function'){skOpenTopic(tid);return}GOPEN=tid||null;RTAB='learn';if(ROUTE==='skill'&&S.node===sid)renderDetail();else go('skill-'+slugOf(sid))}
function quizInView(host){const r=host.getBoundingClientRect();if(r.top<64||r.top>innerHeight*.45)host.scrollIntoView({behavior:REDUCED?'auto':'smooth',block:'start'})}
function runQuiz(host,items,{title='Practice',done}={}){
  let i=0,right=0,xp=0,missed=[];
  const doneCard=()=>{const m=missed.length,inQ=missed.filter(q=>!q.fresh).length,sid=items[0]&&items[0].subtopic,nx=NODE[nextSkill(NODE[sid]?NODE[sid].d:undefined)],here=ROUTE==='skill'&&NODE[sid]&&S.node===sid;
    const step=here&&nx.id===sid&&!S.lessons[sid]?`<button class="btn ghost" data-x="lesson">Next: finish the lesson</button>`:`<a class="btn ghost" href="#skill-${slugOf(nx.id)}">Next: ${esc(nx.s)}</a>`;
    host.innerHTML=`<div class="q qdone"><div class="qtop"><span>${esc(title)}</span><span>Done</span></div><h3>${right} of ${items.length} right${xp?`, +${xp} XP`:''}</h3><p class="muted">${m?(inQ?`The ${inQ===m?m:inQ} you missed ${inQ===1?'is':'are'} in your review queue for today.`:'Fresh questions are not added to the review queue.'):'Clean sweep.'}</p>
<div class="acts">${m?`<button class="btn" data-x="miss">Review the ${m} you missed</button>`:''}${step}<button class="btn ghost" data-x="again">Go again</button></div>
${m?`<h4 style="margin-top:14px">Read up on what you missed</h4><ul class="qmiss">${missed.map((q,k)=>{const n=NODE[q.subtopic];return`<li><span>${esc(q.stem.length>110?q.stem.slice(0,108).trimEnd()+'…':q.stem)}</span><a href="#skill-${n?slugOf(n.id):''}" data-topic="${k}">${n?`Read ${esc(n.s)}`:'Read the chapter'}</a></li>`}).join('')}</ul>`:''}</div>`;
    const tops=missed.map(()=>null);
    [...new Set(missed.map(q=>NODE[q.subtopic]&&NODE[q.subtopic].d).filter(Boolean))].forEach(d=>loadGuide(d).then(G=>{missed.forEach((q,k)=>{const n=NODE[q.subtopic];if(!n||n.d!==d)return;const t=topicFor(q,G[n.id]);if(!t)return;tops[k]=t.id;const a=host.querySelector(`[data-topic="${k}"]`);if(a)a.textContent=`Chapter: ${t.title}`})}).catch(()=>{}));
    host.querySelector('[data-x=again]').onclick=()=>{i=0;right=0;xp=0;missed=[];show();quizInView(host)};
    const mb=host.querySelector('[data-x=miss]');mb&&(mb.onclick=()=>runQuiz(host,missed.slice(),{title:'Your misses',done}));
    const lb=host.querySelector('[data-x=lesson]');lb&&(lb.onclick=()=>{RTAB='learn';renderDetail();const l=$('#lesson');l&&l.scrollIntoView({behavior:REDUCED?'auto':'smooth',block:'start'})});
    host.querySelectorAll('[data-topic]').forEach(a=>a.onclick=e=>{e.preventDefault();const q=missed[+a.dataset.topic];openTopic(q.subtopic,tops[+a.dataset.topic])});
    if(right===items.length&&items.length>=3){S.cnt.sweeps++;save()}done&&done(right)};
  const show=()=>{
    if(i>=items.length)return doneCard();
    const q=items[i];host.innerHTML=qCard(q,i,items.length,title);
    host.querySelectorAll('.opt').forEach(b=>b.onclick=()=>{const k=+b.dataset.k,ok=k===q.correct_index;host.querySelectorAll('.opt').forEach((x,j)=>{x.disabled=true;if(j===q.correct_index)x.classList.add('right');else if(j===k)x.classList.add('wrong')});
      if(ok)right++;else missed.push(q);xp+=answered(q,ok);
      host.querySelector('.after').innerHTML=`<div class="expl"><b>${ok?'Right.':'Not quite.'}</b> ${esc(q.explanation)}</div><div class="acts"><button class="btn" data-x="next">${i+1<items.length?'Next question':'See result'}</button></div>`;
      const nx=host.querySelector('[data-x=next]');nx.onclick=()=>{i++;show();host.scrollIntoView({behavior:'smooth',block:'nearest'})};nx.focus({preventScroll:true})})};
  show();requestAnimationFrame(()=>quizInView(host));
}
function startReview(){const ids=dueIds();if(!ids.length)return;if(ROUTE!=='journal')go('journal');setTimeout(()=>{const h=$('#rvHost');if(!h)return;runQuiz(h,ids.slice(0,10).map(id=>QIX[id]),{title:'Review',done:r=>{dayLog().reviews+=ids.slice(0,10).length;save();renderToday()}})},ROUTE==='journal'?0:80)}
function renderReview(){
  const ids=dueIds(),nextDue=Object.keys(S.due).filter(id=>QIX[id]&&S.due[id]>today()).map(id=>S.due[id]).sort()[0],boxes=[1,2,3,4,5].map(b=>Object.keys(S.box).filter(id=>S.box[id]===b&&QIX[id]).length);
  $('#rvInfo').innerHTML=`<h3>Review queue</h3><p class="muted small" style="margin-top:6px">A question you miss is due again today. Each right answer moves it up a box and pushes it further out: 2, 4, 8, then 16 days. Answer it right five times and it graduates.</p>
<div class="bars" style="margin:10px 0">${boxes.map((c,k)=>`<div class="r"><span>Box ${k+1}</span><div><div class="bar" style="width:${Math.min(100,c*12)}%;min-width:${c?'6px':'0'}"></div></div><span class="v">${c} card${c===1?'':'s'}</span></div>`).join('')}</div>
${ids.length?`<p style="font-weight:800">${ids.length} due today</p><div class="acts"><button class="btn" id="rvGo">Review ${Math.min(10,ids.length)} now</button></div>`:`<p class="empty">${QSTATE==='ready'?(nextDue?`Nothing due today. The next review is on ${nice(nextDue)}.`:'Nothing due. Missed questions land here.'):QSTATE==='failed'?'The question bank didn’t load. Check your connection, then reload.':'The question bank is loading.'}</p>`}`;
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


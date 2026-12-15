/* ---------- Mock interview (#mock-interview, #mock-interview-<skill>, #mock-interview-<island>, #mock-interview-review) ----------
   Choose a track (a role, an island or one skill), a length (5, 10 or 15) and a difficulty mix. Questions come from every
   topic's `interview` list of the Guru's path (data/guru/interview.json, built from data/guru/<skill>.json) and the
   concept questions of data/interview.json (data/shelf.json, 48-path.js) for the track's skills. One question at a time
   with a visible timer (2 minutes by default), a text box (phone dictation works), Skip, then the student's answer
   beside the model answer and a self-rating (Nailed it / Partly / Missed). The summary gives the score, the time,
   per-skill results and "Revise" links to each topic. Missed and skipped questions join the persisted "Interview review"
   list (S.guru.mr, shared with the chapter's interview questions in 42-guide.js), which can be replayed.
   Choices and the last results live in S.guru (ms, mh). The view is created here, so index.html needs no markup. */
let GIV=null,GIVWAIT=null,MI=null,MITIMER=0,MIVIEW='setup';
const loadGIV=()=>GIV?Promise.resolve(GIV):GIVWAIT||(GIVWAIT=fetch('data/guru/interview.json').then(r=>r.ok?r.json():{skills:{}})
  .then(j=>GIV=j&&j.skills&&typeof j.skills==='object'&&!Array.isArray(j.skills)?j:{skills:{}}).catch(()=>{GIVWAIT=null;return{skills:{}}}));
const MILV=['basic','intermediate','senior'];
const MIROLES=[['swe','Software engineer',['prog','dsa','db','os','swe']],['backend','Backend',['db','swe.api','swe.design','os','net']],
  ['systems','Systems',['os','net','prog.concurrency','sec']],['data','Data & automation',['auto','db']],['security','Security',['sec','net']]];
const MIMIX={mixed:['Mixed','Basics first, then deeper',{basic:.4,intermediate:.4,senior:.2}],warm:['Warm-up','Mostly basic questions',{basic:.7,intermediate:.3,senior:0}],
  deep:['Deep end','Intermediate and senior',{basic:0,intermediate:.5,senior:.5}]};
const MISECS=[[60,'1 min'],[120,'2 min'],[180,'3 min'],[0,'No timer']];
const MIRATE=[[2,'Nailed it'],[1,'Partly'],[0,'Missed']];
const miClock=s=>{s=Math.max(0,Math.round(s));return Math.floor(s/60)+':'+pad(s%60)};
function miSkills(tr){const[k,v]=String(tr||'').split(':');
  if(k==='role'){const r=MIROLES.find(x=>x[0]===v);return r?[...new Set(r[2].flatMap(x=>DOM[x]?byDom(x).map(n=>n.id):NODE[x]?[x]:[]))]:[]}
  if(k==='isl')return DOM[v]?byDom(v).map(n=>n.id):[];if(k==='sk')return NODE[v]?[v]:[];return[]}
function miLabel(tr){const[k,v]=String(tr||'').split(':');if(k==='role'){const r=MIROLES.find(x=>x[0]===v);return r?r[1]:'Interview'}
  if(k==='isl'&&DOM[v])return DOM[v].name;if(k==='sk'&&NODE[v])return NODE[v].s;if(k==='review')return'Interview review';return'Interview'}
function miConcept(){let v=null;try{v=typeof ivData==='function'?ivData():null}catch(e){v=null}const by={};
  (Array.isArray(v&&v.concept)?v.concept:[]).forEach(c=>{if(c&&NODE[c.skill]&&typeof c.q==='string'&&typeof c.a==='string')(by[c.skill]=by[c.skill]||[]).push(c)});return by}
function miPool(skills){const out=[],G=GIV&&GIV.skills||{},C=miConcept();
  skills.forEach(sid=>{const T=G[sid];if(T&&typeof T==='object')Object.entries(T).forEach(([tid,qs])=>Array.isArray(qs)&&qs.forEach((x,k)=>{
    if(Array.isArray(x)&&typeof x[1]==='string'&&typeof x[2]==='string')out.push({key:`g:${sid}/${tid}/${k}`,sid,tid,lv:MILV.includes(x[0])?x[0]:'basic',q:x[1],a:x[2]})}));
    (C[sid]||[]).forEach((c,k)=>out.push({key:`c:${sid}/${k}`,sid,tid:null,lv:'intermediate',q:c.q,a:c.a}))});
  return out}
function miFind(key){const m=/^([gc]):([^/]+)\/(.+)$/.exec(String(key||''));if(!m||!NODE[m[2]])return null;const sid=m[2];
  if(m[1]==='g'){const p=m[3].split('/'),tid=p[0],k=+p[1],x=GIV&&GIV.skills&&GIV.skills[sid]&&GIV.skills[sid][tid]&&GIV.skills[sid][tid][k];
    return Array.isArray(x)&&typeof x[1]==='string'?{key,sid,tid,lv:MILV.includes(x[0])?x[0]:'basic',q:x[1],a:x[2]}:null}
  const c=(miConcept()[sid]||[])[+m[3]];return c?{key,sid,tid:null,lv:'intermediate',q:c.q,a:c.a}:null}
const miShuffle=a=>{a=a.slice();for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a};
/* n questions in the mix's proportions, spread over as many skills as possible, basics first */
function miDraw(pool,n,mix){const w=(MIMIX[mix]||MIMIX.mixed)[2],by={basic:[],intermediate:[],senior:[]},used={},out=[];
  miShuffle(pool).forEach(q=>by[q.lv].push(q));n=Math.min(n,pool.length);
  const want={basic:Math.round(n*w.basic),senior:Math.round(n*w.senior)};want.intermediate=Math.max(0,n-want.basic-want.senior);
  const pick=(list,c)=>{for(let j=0;j<c&&list.length;j++){let b=0;list.forEach((q,i)=>{if((used[q.sid]||0)<(used[list[b].sid]||0))b=i});const q=list.splice(b,1)[0];used[q.sid]=(used[q.sid]||0)+1;out.push(q)}};
  MILV.forEach(l=>pick(by[l],want[l]));if(out.length<n)pick([...by.basic,...by.intermediate,...by.senior],n-out.length);
  return out.sort((a,b)=>MILV.indexOf(a.lv)-MILV.indexOf(b.lv))}
function miState(){const g=typeof guS==='function'?guS():(S.guru=S.guru||{});
  if(!g.ms||typeof g.ms!=='object'||Array.isArray(g.ms))g.ms={};const m=g.ms;
  if(typeof m.tr!=='string'||!miSkills(m.tr).length)m.tr='role:swe';if(![5,10,15].includes(m.len))m.len=10;if(!MIMIX[m.mix])m.mix='mixed';if(!MISECS.some(x=>x[0]===m.sec))m.sec=120;
  if(!Array.isArray(g.mh))g.mh=[];if(!Array.isArray(g.mr))g.mr=[];return g}

/* ---------- the view ---------- */
{const v=document.createElement('section');v.className='view';v.id='v-mockiv';v.setAttribute('aria-labelledby','miH');v.inert=true;v.setAttribute('aria-hidden','true');
  v.innerHTML='<div class="vin"><div class="vhead"><div><h1 id="miH" tabindex="-1">Mock interview</h1><p>One question at a time against the clock. Answer as you would out loud, then compare with a model answer and rate yourself honestly.</p></div></div><div id="miBody"></div></div>';
  const after=$('#v-projects')||[...document.querySelectorAll('.view')].pop();if(after)after.after(v);else document.body.appendChild(v)}
let MIREADY=false;
function miLoad(){return Promise.all([loadGIV(),typeof loadShelf==='function'?loadShelf().catch(()=>null):null]).then(()=>{MIREADY=true})}
function miRender(focus){const host=$('#miBody');if(!host)return;
  if(!MIREADY){host.innerHTML='<p class="empty">Gathering questions…</p>';miLoad().then(()=>{if(ROUTE==='mockiv')miRender(focus)});return}
  const ses=MI&&MIVIEW==='session';if(!ses)miPause();
  $('#v-mockiv').classList.toggle('mises',!!ses);
  host.innerHTML=!ses?miSetupHtml():MI.phase==='done'?miDoneHtml():miQHtml();
  miTimer();if(typeof gFit==='function')gFit(host);
  if(focus){const f=focus===true?(ses?$('#miQ'):null):host.querySelector(focus);if(f){f.focus({preventScroll:true});if(focus===true)$('#v-mockiv').scrollTop=0}}}
function miSetupHtml(){const g=miState(),m=g.ms,pool=miPool(miSkills(m.tr)),lv=l=>pool.filter(q=>q.lv===l).length,nq=Math.min(m.len,pool.length);
  const tb=(tr,t,s)=>`<button type="button" class="mitrk" data-mitr="${esc(tr)}" aria-pressed="${m.tr===tr}"><b>${esc(t)}</b>${s?`<span>${esc(s)}</span>`:''}</button>`;
  const pills=(k,list,cur)=>`<div class="pills" role="group" aria-labelledby="mil-${k}">${list.map(([v,l,s])=>`<button type="button" class="pill" data-mi${k}="${v}" aria-pressed="${cur===v}"${s?` title="${esc(s)}"`:''}>${esc(l)}</button>`).join('')}</div>`;
  const live=MI&&MI.phase!=='done';
  const rv=g.mr.map(miFind).filter(Boolean);
  const sk=m.tr.startsWith('sk:')?m.tr.slice(3):'';
  return`${live?`<div class="sheet miresume"><p><b>An interview is in progress:</b> ${esc(miLabel(MI.tr))}, question ${MI.i+1} of ${MI.qs.length}.</p><div class="acts"><button type="button" class="btn" data-mi="resume">Resume it</button><button type="button" class="btn ghost" data-mi="discard">Discard it</button></div></div>`:''}
${rv.length?`<div class="sheet mirv"><h2 class="ph2">Interview review <small>${rv.length} question${rv.length>1?'s':''}</small></h2><p class="muted">Questions you missed or skipped, here and in the chapters. Nail one and it leaves the list.</p><div class="acts"><button type="button" class="btn" data-mi="replay">Replay ${Math.min(15,rv.length)} of them</button></div>
<details class="mirvl"><summary>Show the list</summary><ul>${rv.map(q=>`<li><span>${guInline(q.q)} <small class="muted">${esc(NODE[q.sid].s)}</small></span><button type="button" class="btn sm ghost" data-mirm="${esc(q.key)}" aria-label="Remove from the review list: ${esc(q.q)}">Remove</button></li>`).join('')}</ul></details></div>`:''}
<div class="sheet miset"><h2 class="ph2" id="mil-tr">Choose a track</h2>
<p class="mil">By role</p><div class="mitrks" role="group" aria-label="By role">${MIROLES.map(r=>tb('role:'+r[0],r[1],r[2].map(x=>DOM[x]?DOM[x].name:NODE[x]?NODE[x].s:x).join(', '))).join('')}</div>
<p class="mil">By island</p><div class="pills" role="group" aria-label="By island">${D.map(d=>`<button type="button" class="pill" data-mitr="isl:${d.id}" aria-pressed="${m.tr==='isl:'+d.id}">${esc(d.name)}</button>`).join('')}</div>
<label class="ivsel misk"><span>One skill</span><select data-misk><option value="">Choose a skill…</option>${D.map(d=>`<optgroup label="${esc(d.name)}">${byDom(d.id).map(n=>`<option value="${n.id}"${sk===n.id?' selected':''}>${esc(n.s)}</option>`).join('')}</optgroup>`).join('')}</select></label>
<div class="mirow"><div><p class="mil" id="mil-len">Questions</p>${pills('len',[[5,'5'],[10,'10'],[15,'15']],m.len)}</div>
<div><p class="mil" id="mil-mix">Difficulty</p>${pills('mix',Object.entries(MIMIX).map(([k,x])=>[k,x[0],x[1]]),m.mix)}<p class="small muted">${esc(MIMIX[m.mix][1])}.</p></div>
<div><p class="mil" id="mil-sec">Time per question</p>${pills('sec',MISECS,m.sec)}</div></div>
<p class="mipool" aria-live="polite"><b>${esc(miLabel(m.tr))}</b>: ${pool.length?`${pool.length} questions to draw from (${lv('basic')} basic, ${lv('intermediate')} intermediate, ${lv('senior')} senior).`:'no questions for this track yet.'}</p>
<button type="button" class="btn mistart" data-mi="start"${pool.length?'':' disabled'}>Start: ${nq} question${nq===1?'':'s'}${m.sec?` · about ${Math.round(nq*m.sec/60)} min`:''}</button></div>
${g.mh.length?`<div class="sheet mihist"><h2 class="ph2">Your last interviews</h2><ul>${g.mh.slice(-5).reverse().map(h=>`<li><b>${esc(h.k)}</b> <span>${esc(nice(h.d))} · ${h.n} questions · ${h.sc}%</span></li>`).join('')}</ul></div>`:''}`}
function miTop(){const q=MI.qs[MI.i],n=MI.qs.length,el=miElapsed(),left=MI.sec-el;
  return`<div class="mitop"><span class="mipos">Question ${MI.i+1} of ${n}</span><span class="mitrl">${esc(miLabel(MI.tr))}</span>${MI.phase==='ask'&&MI.sec?`<span class="mitimer${left<0?' over':''}" role="timer" aria-label="Time left">${left<0?'+'+miClock(-left)+' over':miClock(left)}</span>`:`<span class="mitimer done"><small>${MI.phase==='ask'?'':'took '}</small>${miClock(MI.phase==='ask'?el:MI.t[MI.i]||0)}</span>`}</div>
<div class="pmeter mibar" aria-hidden="true"><i style="width:${(MI.i/n*100).toFixed(1)}%"></i></div><p class="pkick">${esc(NODE[q.sid].s)} · ${esc(GULV[q.lv]||q.lv)}${q.tid?'':' · concept'}</p>`}
function miQHtml(){const q=MI.qs[MI.i],d=DOM[NODE[q.sid].d],last=MI.i===MI.qs.length-1;
  if(MI.phase==='ask')return`<article class="sheet miq" style="--dc:${d.color}">${miTop()}<h2 id="miQ" tabindex="-1" class="miqt">${guInline(q.q)}</h2>
<label class="mil" for="miA">Your answer</label><textarea id="miA" rows="7" placeholder="Answer as you would out loud: the direct answer first, then why, then an example, then the trade-off.">${esc(MI.ans[MI.i]||'')}</textarea>
<p class="small muted mitip">On a phone you can speak instead of typing: tap the microphone on your keyboard. Ctrl + Enter shows the model answer.</p>
<div class="acts"><button type="button" class="btn" data-mi="reveal">Show the model answer</button><button type="button" class="btn ghost" data-mi="skip">Skip</button><button type="button" class="btn ghost sm" data-mi="end">End the interview</button></div><p class="sr-only" id="miLive" aria-live="polite"></p></article>`;
  const r=MI.rate[MI.i],a=MI.ans[MI.i]||'';
  return`<article class="sheet miq" style="--dc:${d.color}">${miTop()}<h2 id="miQ" tabindex="-1" class="miqt">${guInline(q.q)}</h2>
<div class="micmp"><section aria-labelledby="miYH"><h3 id="miYH">Your answer</h3><div class="miyours">${a.trim()?`<p>${esc(a.trim()).replace(/\n/g,'<br>')}</p>`:'<p class="muted">You did not write an answer. Say it in your head, then compare.</p>'}</div></section>
<section aria-labelledby="miMH"><h3 id="miMH">Model answer</h3><div class="mimodel">${guMd(q.a)}</div></section></div>
<div class="gurate mirate" role="group" aria-labelledby="miRL"><span id="miRL">How did you do?</span>${MIRATE.map(([v,l])=>`<button type="button" class="pill" data-mirate="${v}" aria-pressed="${r===v}">${l}</button>`).join('')}</div>
<div class="acts"><button type="button" class="btn" data-mi="next"${r==null?' disabled':''}>${last?'See your results':'Next question →'}</button>${miRevise(q)}</div></article>`}
const miTopicTitle=(sid,tid)=>{const r=(GINDEX||[]).find(x=>x[0]===sid&&x[1]===tid);return r?r[2]:null};
function miRevise(q,short){const t=q.tid&&miTopicTitle(q.sid,q.tid);
  return`<a class="btn sm ghost mirev" href="#skill-${slugOf(q.sid)}"${t?` data-gopen="${esc(q.tid)}"`:''}>Revise${short?'':': '+esc(t||NODE[q.sid].s)}</a>`}
function miDoneHtml(){const n=MI.qs.length,R=MI.rate,c=v=>R.filter(x=>x===v).length,sc=Math.round(100*(c(2)+.5*c(1))/Math.max(1,n)),tot=MI.t.reduce((a,b)=>a+(b||0),0);
  const per={};MI.qs.forEach((q,i)=>{const p=per[q.sid]||(per[q.sid]={n:0,s:0});p.n++;p.s+=R[i]===2?1:R[i]===1?.5:0});
  const rl=v=>v===2?'Nailed it':v===1?'Partly':v===0?'Missed':'Skipped';
  return`<div class="sheet midone"><p class="pkick">${esc(miLabel(MI.tr))} · interview finished</p><h2 id="miQ" tabindex="-1">You scored ${sc}%</h2>
<div class="pmeter" role="img" aria-label="Score ${sc} percent"><i style="width:${sc}%"></i></div>
<p class="mistat"><b>${c(2)}</b> nailed · <b>${c(1)}</b> partly · <b>${c(0)}</b> missed · <b>${c(-1)}</b> skipped · <b>${miClock(tot)}</b> in all, about ${miClock(tot/Math.max(1,n))} a question</p>
<h3>By skill</h3><ul class="miskills">${Object.entries(per).map(([sid,p])=>`<li style="--dc:${DOM[NODE[sid].d].color}"><span><b>${esc(NODE[sid].s)}</b><small>${p.n} question${p.n>1?'s':''} · ${Math.round(100*p.s/p.n)}%</small></span><a class="btn sm ghost" href="#skill-${slugOf(sid)}">Revise</a></li>`).join('')}</ul>
<h3>Question by question</h3><ol class="milist">${MI.qs.map((q,i)=>`<li><span class="mirc r${R[i]}">${rl(R[i])}</span><span class="miqq">${guInline(q.q)}</span>${miRevise(q,true)}</li>`).join('')}</ol>
<p class="small muted">${c(0)+c(-1)?'Missed and skipped questions are now in your Interview review list.':'Nothing to add to your review list this time.'}</p>
<div class="acts"><button type="button" class="btn" data-mi="again">New interview</button>${miState().mr.length?`<button type="button" class="btn ghost" data-mi="replay">Replay the interview review (${miState().mr.length})</button>`:''}</div></div>`}

/* ---------- timing: the clock runs only while a question is on screen in this view ---------- */
function miElapsed(){if(!MI)return 0;return MI.acc+(MI.t0?(Date.now()-MI.t0)/1000:0)}
function miPause(){if(MI&&MI.t0){MI.acc+=(Date.now()-MI.t0)/1000;MI.t0=0}clearInterval(MITIMER);MITIMER=0}
function miTimer(){clearInterval(MITIMER);MITIMER=0;if(!MI||MI.phase!=='ask'||MIVIEW!=='session'||ROUTE!=='mockiv')return;if(!MI.t0)MI.t0=Date.now();
  MITIMER=setInterval(()=>{if(ROUTE!=='mockiv'||!MI||MI.phase!=='ask'||MIVIEW!=='session'){miPause();return}const el=$('#miBody .mitimer');if(!el)return;const s=miElapsed(),left=MI.sec-s;
    if(MI.sec){el.textContent=left<0?'+'+miClock(-left)+' over':miClock(left);el.classList.toggle('over',left<0);
      const lv=$('#miLive');if(lv){if(left<=30&&!MI.ann30){MI.ann30=1;lv.textContent='30 seconds left.'}if(left<=0&&!MI.ann0){MI.ann0=1;lv.textContent='Time is up. Finish your thought, then show the model answer.'}}}
    else el.textContent=miClock(s)},1000)}
function miStop(){miPause();MI.t[MI.i]=Math.round(MI.acc);MI.acc=0;MI.ann30=MI.ann0=0}
function miStart(qs,tr){MI={tr,qs,i:0,phase:'ask',ans:[],rate:[],t:[],acc:0,t0:0,sec:miState().ms.sec};MIVIEW='session';miRender(true)}
function miAdvance(){if(MI.i<MI.qs.length-1){MI.i++;MI.phase='ask';miRender(true)}else miFinish()}
function miFinish(){const n=MI.rate.length;if(!n){MI=null;MIVIEW='setup';miRender('[data-mi=start]');return}
  MI.qs=MI.qs.slice(0,n);MI.ans=MI.ans.slice(0,n);MI.t=MI.t.slice(0,n);
  const g=miState();MI.qs.forEach((q,i)=>{const r=MI.rate[i];if(r===2)g.mr=g.mr.filter(x=>x!==q.key);else if((r===0||r===-1)&&!g.mr.includes(q.key))g.mr.push(q.key)});
  const R=MI.rate,sc=Math.round(100*(R.filter(x=>x===2).length+.5*R.filter(x=>x===1).length)/n);
  g.mh.push({d:today(),k:miLabel(MI.tr),n,sc});g.mh=g.mh.slice(-20);S.cnt.interviews=(S.cnt.interviews||0)+1;save();MI.phase='done';miRender(true)}

/* ---------- events ---------- */
$('#miBody').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;const g=miState(),m=g.ms;
  if(b.dataset.mitr){m.tr=b.dataset.mitr;save();miRender(`[data-mitr="${b.dataset.mitr}"]`);return}
  if(b.dataset.milen){m.len=+b.dataset.milen;save();miRender(`[data-milen="${m.len}"]`);return}
  if(b.dataset.mimix){m.mix=b.dataset.mimix;save();miRender(`[data-mimix="${m.mix}"]`);return}
  if(b.dataset.misec){m.sec=+b.dataset.misec;save();miRender(`[data-misec="${m.sec}"]`);return}
  if(b.dataset.mirm){g.mr=g.mr.filter(x=>x!==b.dataset.mirm);save();const d=$('#miBody .mirvl'),o=d&&d.open;miRender();const d2=$('#miBody .mirvl');if(d2&&o){d2.open=true;d2.querySelector('summary').focus()}else $('#miBody [data-mi=start]')?.focus();return}
  if(b.dataset.mirate!=null&&MI&&MI.phase==='show'){MI.rate[MI.i]=+b.dataset.mirate;b.parentElement.querySelectorAll('[data-mirate]').forEach(x=>x.setAttribute('aria-pressed',String(x===b)));const nx=$('#miBody [data-mi=next]');if(nx){nx.disabled=false;nx.focus()}return}
  const k=b.dataset.mi;if(!k)return;
  if(k==='start'){const qs=miDraw(miPool(miSkills(m.tr)),m.len,m.mix);if(qs.length)miStart(qs,m.tr);return}
  if(k==='replay'){const qs=g.mr.map(miFind).filter(Boolean).slice(0,15);if(qs.length)miStart(qs,'review');return}
  if(k==='resume'){MIVIEW='session';miRender(true);return}
  if(k==='discard'||k==='again'){miPause();MI=null;MIVIEW='setup';miRender('[data-mi=start]');return}
  if(!MI)return;
  if(k==='reveal'){const ta=$('#miA');if(ta)MI.ans[MI.i]=ta.value.slice(0,5000);miStop();MI.phase='show';miRender(true);return}
  if(k==='skip'){const ta=$('#miA');if(ta)MI.ans[MI.i]=ta.value.slice(0,5000);miStop();MI.rate[MI.i]=-1;miAdvance();return}
  if(k==='next'&&MI.rate[MI.i]!=null){miAdvance();return}
  if(k==='end'){const ta=$('#miA');if(ta&&ta.value.trim()){MI.ans[MI.i]=ta.value.slice(0,5000)}miPause();MI.acc=0;miFinish();return}});
$('#miBody').addEventListener('change',e=>{const s=e.target.closest('[data-misk]');if(!s||!NODE[s.value])return;miState().ms.tr='sk:'+s.value;save();miRender('[data-misk]')});
$('#miBody').addEventListener('input',e=>{if(e.target.id==='miA'&&MI&&MI.phase==='ask')MI.ans[MI.i]=e.target.value.slice(0,5000)});
$('#miBody').addEventListener('keydown',e=>{if(e.target.id==='miA'&&e.key==='Enter'&&(e.ctrlKey||e.metaKey)){e.preventDefault();$('#miBody [data-mi=reveal]')?.click()}});

/* ---------- routes, palette and links from other views ---------- */
function mockParse(h){if(h==='mock-interview')return{v:'mockiv',pre:''};let m;
  if(h==='mock-interview-review')return{v:'mockiv',pre:'review'};
  if((m=/^mock-interview-(.+)$/.exec(h))){if(DOM[m[1]])return{v:'mockiv',pre:'isl:'+m[1]};if(SLUG2[m[1]])return{v:'mockiv',pre:'sk:'+SLUG2[m[1]]}}
  return null}
function mockRoute(r){if(r.v!=='mockiv'){miPause();return}
  if(r.pre==='review'&&(!MI||MI.phase==='done')){const go=()=>{if(ROUTE!=='mockiv')return;const qs=miState().mr.map(miFind).filter(Boolean).slice(0,15);if(qs.length)miStart(qs,'review');else{MI=null;MIVIEW='setup';miRender()}};
    if(MIREADY)go();else{$('#miBody').innerHTML='<p class="empty">Gathering questions…</p>';miLoad().then(go)}return}
  if(r.pre&&r.pre!=='review'){miState().ms.tr=r.pre;miState();MIVIEW='setup'}/* a skill or island link: its track, chosen; an interview in progress is offered as Resume */
  else if(!r.pre)MIVIEW=MI&&MI.phase!=='done'?'session':MIVIEW==='session'&&MI?'session':'setup';
  else MIVIEW='setup';
  miRender(MIVIEW==='session')}
function mockPalItems(items){items.push({k:'Go to',t:'Mock interview',s:'Questions one at a time with a timer, then the model answer and your own rating',r:'mock-interview',x:'interview practice timer speak dictation role backend systems security'})}
function miShelfLink(){return`<a class="sheet milink" href="#mock-interview"><b>Mock interview</b><span>Pick a role, an island or a skill. Answer one question at a time against the clock, then compare with a model answer.</span></a>`}
function miRoomChip(id){return NODE[id]?`<a class="chip" href="#mock-interview-${slugOf(id)}"><span class="pk">Interview</span>Mock interview</a>`:''}

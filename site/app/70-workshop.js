/* ---------- workshop + Kernel Command ---------- */
function renderWorkshop(){$('#sims').innerHTML=CURR.sims.map(s=>{const d=DOM[s.domain];return`<article class="sim sheet" style="--dc:${d.color}">${artOr('sim-'+s.id,miniArt(d.id),'simart')}<span class="dtag"><span class="dot"></span>${esc(d.name)}</span><h3>${esc(s.name)}</h3><p>${esc(s.pitch)}</p><p class="status" style="color:${s.status==='playable'?'var(--good)':'var(--mute)'}">${s.status==='playable'?'Playable now':'Being built'}</p>${s.status!=='playable'?'':s.id==='kernel-command'?'<button class="btn sm" data-kplay="1">Play</button>':`<a class="btn sm" href="#sim-${esc(s.id)}">Play</a>${simCleared(s.id)}`}</article>`}).join('')}
const simCleared=id=>{const r=S.sims[id];const n=r?Object.keys(r.won).length:0;return n?`<span class="donepill">${n} level${n>1?'s':''} cleared</span>`:''};
const ALG=[['FCFS','First come'],['SJF','Shortest job'],['SRTF','Shortest remaining'],['RR','Round robin'],['Priority','Priority']];
const ALGN=Object.fromEntries(ALG);
const PCOL=['#e07a5f','#5a7ec8','#f0b43c','#3a9e98','#c94b5f','#8e6cc2','#e88cb0','#a8794c'];
const PRESET={sample:W0,convoy:[{id:'P1',arr:0,burst:20,pri:3},{id:'P2',arr:1,burst:2,pri:1},{id:'P3',arr:2,burst:2,pri:2},{id:'P4',arr:3,burst:3,pri:4}],starve:[{id:'P1',arr:0,burst:6,pri:5},{id:'P2',arr:1,burst:4,pri:1},{id:'P3',arr:3,burst:4,pri:1},{id:'P4',arr:6,burst:4,pri:2},{id:'P5',arr:9,burst:4,pri:1},{id:'P6',arr:12,burst:3,pri:1}]};
const maxResp=r=>Math.max(0,...r.rows.map(x=>x.resp));
const CON=[{name:'Rush hour',brief:'Commuters are waiting. Bring the average wait down.',test:r=>[[r.avgWait<=9,'Average wait at most 9 ms']]},{name:'Fair start',brief:'Every job must get the CPU quickly, without thrashing.',test:r=>[[maxResp(r)<=6,'Every process starts within 6 ms of arriving'],[r.switches<=15,'At most 15 context switches']]},{name:'Lean kernel',brief:'Lowest waits with almost no switching overhead.',test:r=>[[r.avgWait<=7,'Average wait at most 7 ms'],[r.switches<=5,'At most 5 context switches']]}];
const TEL=[];let kStamp=null;
const K=()=>S.k;
const pcol=id=>PCOL[Math.max(0,K().procs.findIndex(p=>p.id===id))%8];
const tlog=ev=>{const d=new Date();TEL.unshift(`${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}  ${ev}`);TEL.length=Math.min(TEL.length,7)};
const f1=v=>(Math.round(v*10)/10).toFixed(1);
/* the How to play card: open until the learner first runs the clock in that mode */
const KHOW={sandbox:['Pick a scheduling policy, change the workload if you like, then press Run the clock.','There is no score in the sandbox: compare the average wait of each policy in the bars, and try the Convoy and Starvation presets.'],
  challenge:['Pick a contract, choose a scheduling policy (the workload is fixed), press Run the clock, then Sign the contract.','The contract is met when every clause under it turns green; the verdict appears next to the buttons.']};
const kSeen=m=>{try{return JSON.parse(localStorage.getItem('nxs-howto-seen')||'{}')['kernel-command|'+m]===1}catch(e){return false}};
const kMark=m=>{try{const o=JSON.parse(localStorage.getItem('nxs-howto-seen')||'{}');o['kernel-command|'+m]=1;localStorage.setItem('nxs-howto-seen',JSON.stringify(o))}catch(e){/* private mode */}};
function kHow(ch){const m=ch?'challenge':'sandbox',[tap,win]=KHOW[m];
  return`<details class="khow" ${kSeen(m)?'':'open'}><summary>How to play</summary><ol><li><b>Goal</b>${ch?esc(CON[K().c].brief):'See how the order the CPU runs processes in changes how long each one waits.'}</li><li><b>What to tap</b>${esc(tap)}</li><li><b>How you win</b>${esc(win)}</li></ol>
<p class="small"><b>Words:</b> <b>burst</b>: how long a process needs the CPU · <b>wait</b>: time spent ready but not running · <b>turnaround</b>: finish time minus arrival · <b>context switch</b>: the CPU swapping one process for another · <b>quantum</b>: round robin's time slice</p></details>`}
function renderKernel(anim){
  const k=K(),r=schedule(k.procs,k.algo,k.q),ch=k.mode==='challenge';
  document.querySelectorAll('#kernel [data-mode]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.mode===k.mode)));
  const all=ALG.map(([a,l])=>({a,l:a==='RR'?`RR, q=${k.q}`:l,r:schedule(k.procs,a,k.q)})),best=all.reduce((m,x)=>x.r.avgWait<m.r.avgWait-1e-9?x:m,all[0]),mx=Math.max(...all.map(x=>x.r.avgWait),1);
  const worst=r.rows.reduce((m,x)=>x.wait>m.wait?x:m,r.rows[0]||{wait:0,id:'-'});
  $('#kFinding').textContent=`${best.a==='RR'?'Round robin':ALGN[best.a]} waits least on this workload: ${f1(best.r.avgWait)} ms on average.${best.a===k.algo?' You’re running it.':''} Under ${k.algo==='RR'?'round robin':ALGN[k.algo].toLowerCase()}, ${worst.id} waits longest at ${worst.wait} ms.`;
  drawGantt(r,anim);
  $('#kF').innerHTML=[[f1(r.avgWait)+' ms','average wait'],[f1(r.avgTat)+' ms','average turnaround'],[f1(r.avgResp)+' ms','average response'],[r.switches,'context switches']].map(([v,l])=>`<div><b>${v}</b><span>${l}</span></div>`).join('');
  $('#kCtl').innerHTML=`${kHow(ch)}${ch?`<h3>Contract</h3><div class="pills" style="margin:10px 0" role="group" aria-label="Contracts">${CON.map((c,i)=>`<button class="pill" data-con="${i}" aria-pressed="${i===k.c}">${esc(c.name)}${S.won[i]?' ✓':''}</button>`).join('')}</div><p class="muted">${esc(CON[k.c].brief)} The workload is fixed; choose the policy.</p>`:''}
<h3 style="margin-top:${ch?18:0}px">Scheduling policy</h3><div class="pills" style="margin-top:10px" role="group" aria-label="Policy">${ALG.map(([a,l])=>`<button class="pill" data-alg="${a}" aria-pressed="${a===k.algo}">${l}</button>`).join('')}</div>
${k.algo==='RR'?`<div class="range"><label for="kq" style="font-weight:800">Time quantum</label><input type="range" id="kq" min="1" max="8" value="${k.q}"><output for="kq">${k.q} ms</output></div>`:''}
<div class="acts"><button class="btn" data-k="run">Run the clock</button>${ch?`<button class="btn" data-k="submit" style="background:#5a7ec8;border-color:#5a7ec8">Sign the contract</button><button class="btn ghost" data-k="reset">Reset</button>`:`<button class="btn ghost" data-k="add" ${k.procs.length>=8?'disabled':''}>Add process</button>`}</div>${kStamp?`<p class="kverdict" role="status"><span class="stamp${kStamp.ok?'':' bad'}">${esc(kStamp.text)}</span></p>`:''}
<h3 style="margin-top:20px">Workload</h3><div class="scroll"><table style="margin-top:8px"><thead><tr><th>Process</th><th>Arrives</th><th>Burst</th><th>Priority</th><th><span class="muted">${ch?'':'Remove'}</span></th></tr></thead><tbody>${k.procs.map((p,i)=>`<tr><td><span class="pid"><i style="background:${PCOL[i%8]}"></i>${esc(p.id)}</span></td>${['arr','burst','pri'].map(f=>`<td><input class="num" type="number" inputmode="numeric" id="k-${f}-${i}" data-i="${i}" data-f="${f}" value="${p[f]}" min="${f==='burst'||f==='pri'?1:0}" max="${f==='arr'?50:f==='burst'?20:9}" ${ch?'disabled':''} aria-label="${esc(p.id)} ${f==='arr'?'arrival time':f==='burst'?'burst time':'priority'}"></td>`).join('')}<td>${ch||k.procs.length<2?'':`<button class="x" data-del="${i}" aria-label="Remove ${esc(p.id)}"><svg viewBox="0 0 20 20" width="18" height="18"><path d="M5 5 L15 15 M15 5 L5 15" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg></button>`}</td></tr>`).join('')}</tbody></table></div>
<p class="small muted">Times in ms. Lower priority number runs first.</p>
${ch?'':`<div class="pills" style="margin-top:12px" role="group" aria-label="Preset workloads"><button class="pill" data-pre="sample">Sample batch</button><button class="pill" data-pre="convoy">Convoy effect</button><button class="pill" data-pre="starve">Starvation</button></div>`}`;
  const cl=ch?CON[k.c].test(r):[];
  $('#kRes').innerHTML=`<h3>Average wait by policy</h3><div class="bars" style="margin:10px 0 16px">${all.map(x=>`<div class="r${x.a===k.algo?' me':''}"><span>${esc(x.l)}</span><div><div class="bar" style="width:${x.r.avgWait/mx*100}%"></div></div><span class="v">${f1(x.r.avgWait)} ms</span></div>`).join('')}</div>
${ch?`<div class="sheet" style="padding:14px 16px;margin-bottom:16px"><h3>${esc(CON[k.c].name)}</h3><ul class="clauses">${cl.map(([ok,t])=>`<li class="${ok?'ok':'no'}">${esc(t)}</li>`).join('')}</ul></div>`:''}
<div class="scroll"><table><thead><tr><th>Process</th><th>Finish</th><th>Turnaround</th><th>Wait</th><th>Response</th></tr></thead><tbody>${r.rows.map(x=>`<tr><td><span class="pid"><i style="background:${pcol(x.id)}"></i>${esc(x.id)}</span></td><td>${x.fin}</td><td>${x.tat}</td><td>${x.wait}</td><td>${x.resp}</td></tr>`).join('')}<tr><td><b>Average</b></td><td></td><td><b>${f1(r.avgTat)}</b></td><td><b>${f1(r.avgWait)}</b></td><td><b>${f1(r.avgResp)}</b></td></tr></tbody></table></div>
<div class="receipt" aria-label="Telemetry log"><b>Telemetry</b>${TEL.length?TEL.map(t=>`<div>${esc(t)}</div>`).join(''):'<div class="muted">Run the clock to record events.</div>'}</div>`;
}
let lastR=null;
function drawGantt(r,anim){
  lastR=r;const g=$('#kG'),W=g.clientWidth||600,tot=r.end||1,DUR=2600,still=matchMedia('(prefers-reduced-motion: reduce)').matches;
  const go=anim&&!still;
  g.innerHTML=r.segs.map(s=>{const w=(s.e-s.s)/tot*100,px=w*W/100,c=s.id?pcol(s.id):null;return`<div class="seg${s.id?'':' idle'}${go?' grow':''}" style="flex:0 0 ${w}%;${c?`background:${c};color:${onCol(c)};`:''}${go?`animation-duration:${Math.max(1,(s.e-s.s)/tot*DUR)}ms;animation-delay:${s.s/tot*DUR}ms`:''}" title="${s.id?esc(s.id):'Idle'}: ${s.s} to ${s.e} ms">${px>=26&&s.id?esc(s.id):''}</div>`}).join('');
  const ts=[...new Set([0,...r.segs.map(s=>s.e)])];let last=-99,html='';
  ts.forEach((t,i)=>{const x=t/tot*W;const isEnd=i===ts.length-1;if(!isEnd&&x-last<24)return;if(isEnd&&x-last<24){html=html.replace(/<span[^>]*>[^<]*<\/span>$/,'')}html+=`<span style="left:${x}px;${t===0?'transform:none':isEnd?'transform:translateX(-100%)':''}">${t}</span>`;last=x});
  $('#kT').innerHTML=html;
  const ph=$('#kPh');ph.style.transition='none';ph.style.left='0';ph.classList.toggle('go',go);
  if(go){void ph.offsetWidth;ph.style.transition=`left ${DUR}ms linear`;ph.style.left='100%';setTimeout(()=>ph.classList.remove('go'),DUR+400)}
}
const gRO=new ResizeObserver(()=>{if(lastR)drawGantt(lastR,false)});gRO.observe($('#kG'));
$('#kernel').addEventListener('click',e=>{const t=e.target,k=K();
  const m=t.closest('[data-mode]');if(m){k.mode=m.dataset.mode;kStamp=null;if(k.mode==='challenge'){k.procs=W0.map(p=>({...p}))}save();renderKernel();return}
  const a=t.closest('[data-alg]');if(a){k.algo=a.dataset.alg;kStamp=null;save();renderKernel();return}
  const c=t.closest('[data-con]');if(c){k.c=+c.dataset.con;kStamp=null;save();renderKernel();return}
  const p=t.closest('[data-pre]');if(p){k.procs=PRESET[p.dataset.pre].map(x=>({...x}));save();renderKernel(true);return}
  const d=t.closest('[data-del]');if(d){k.procs.splice(+d.dataset.del,1);save();renderKernel();return}
  const b=t.closest('[data-k]');if(!b)return;const v=b.dataset.k;
  if(v==='run'||v==='submit')kMark(k.mode);
  if(v==='run'){const r=schedule(k.procs,k.algo,k.q);tlog('gantt_built');const best=Math.min(...ALG.map(([x])=>schedule(k.procs,x,k.q).avgWait));if(r.avgWait<=best+1e-9)tlog('avg_wait_minimised');if(r.maxWait>=10&&r.maxWait>=2*r.avgWait)tlog('starvation_detected');renderKernel(true)}
  if(v==='add'&&k.procs.length<8){const nx=Math.max(0,...k.procs.map(p=>+p.id.slice(1)||0))+1,last=Math.max(0,...k.procs.map(p=>p.arr));k.procs.push({id:'P'+nx,arr:last+1,burst:3,pri:3});save();renderKernel()}
  if(v==='reset'){k.algo='FCFS';k.q=3;k.procs=W0.map(p=>({...p}));kStamp=null;tlog('challenge_reset');save();renderKernel()}
  if(v==='submit'){const r=schedule(k.procs,k.algo,k.q),cl=CON[k.c].test(r),fail=cl.filter(x=>!x[0]);
    if(!fail.length){kStamp={ok:true,text:'Contract met'};tlog('challenge_won');if(!S.won[k.c]){S.won[k.c]=1;S.xp+=150;if(!locked('os.sched'))S.pts['os.sched']=Math.min(8,(S.pts['os.sched']||0)+2);touchStreak()}save();refreshProgress()}
    else{kStamp={ok:false,text:'Breached: '+fail[0][1].toLowerCase()};tlog('challenge_lost')}
    renderKernel(true);
    // the verdict sits beside the buttons; on a phone make sure it is on screen (below the sticky Gantt, above the dock)
    const kv=$('#kernel .kverdict');if(kv){const r=kv.getBoundingClientRect(),g=$('#kernel .gwrap').getBoundingClientRect(),top=getComputedStyle($('#kernel .gwrap')).position==='sticky'?g.bottom:70;if(r.top<top||r.bottom>innerHeight-96){const ac=kv.previousElementSibling||kv;$('#v-workshop').scrollBy({top:ac.getBoundingClientRect().top-top-10,behavior:REDUCED?'auto':'smooth'})}}}});
$('#kernel').addEventListener('input',e=>{if(e.target.id==='kq'){K().q=+e.target.value;kStamp=null;save();renderKernel()}});
$('#kernel').addEventListener('change',e=>{const t=e.target;if(!t.dataset.f)return;const k=K(),p=k.procs[+t.dataset.i];if(!p)return;const lim={arr:[0,50],burst:[1,20],pri:[1,9]}[t.dataset.f];let v=Math.round(+t.value);if(!Number.isFinite(v))v=lim[0];p[t.dataset.f]=Math.min(lim[1],Math.max(lim[0],v));save();renderKernel()});

$('#sims').addEventListener('click',e=>{if(e.target.closest('[data-kplay]'))$('#kernel').scrollIntoView({behavior:REDUCED?'auto':'smooth',block:'start'})});

// ---------- workshop scratchpad: a free playground in any of the three languages ----------
let WSLANG='js',wsInst=null;
const WSTPL={
  js:{title:'Scratchpad',lang:'js',task:'',code:'// JavaScript runs in a sandboxed worker in your browser.\nconst squares = [1, 2, 3, 4, 5].map((n) => n * n);\nconsole.log(`squares: ${squares.join(\', \')}`);\n\n// Promises run before timers: watch the order.\nsetTimeout(() => console.log(\'timer\'), 0);\nPromise.resolve().then(() => console.log(\'promise\'));\nconsole.log(\'sync\');\n'},
  sql:{title:'Scratchpad',lang:'sql',task:'',code:"CREATE TABLE city (name TEXT PRIMARY KEY, country TEXT, people INTEGER);\nINSERT INTO city VALUES ('Pune', 'IN', 7400000), ('Lyon', 'FR', 520000), ('Kochi', 'IN', 2100000), ('Nice', 'FR', NULL);\n\n-- COUNT(people) skips NULL; COUNT(*) does not.\nSELECT country, COUNT(*) AS cities, COUNT(people) AS known, SUM(people) AS total\nFROM city GROUP BY country ORDER BY country;\n"},
  py:{title:'Scratchpad',lang:'py',task:'',code:"# Python runs in your browser (the first run downloads it).\nfrom collections import Counter\n\nwords = 'the cat and the hat and the bat'.split()\nfor word, n in Counter(words).most_common(3):\n    print(f'{word}: {n}')\n"},
};
function renderWsPlay(){
  $('#wsLang').innerHTML=[['js','JavaScript'],['sql','SQL'],['py','Python']].map(([k,l])=>`<button type="button" class="pill" data-wsl="${k}" aria-pressed="${k===WSLANG}">${l}</button>`).join('');
  const host=$('#wsPlay');
  loadPlay(WSLANG).then(()=>{if(ROUTE!=='workshop')return;wsInst&&wsInst.destroy();wsInst=NXPlay.mount(host,playOpts('_ws_'+WSLANG,WSTPL[WSLANG]))}).catch(()=>{host.innerHTML='<p class="empty">The playground didn’t load. Check your connection, then reload.</p>'});
}
$('#wsLang').addEventListener('click',e=>{const b=e.target.closest('[data-wsl]');if(b){WSLANG=b.dataset.wsl;renderWsPlay()}});
$('#kernel').addEventListener('toggle',e=>{if(e.target.classList&&e.target.classList.contains('khow')&&!e.target.open)kMark(K().mode)},true);

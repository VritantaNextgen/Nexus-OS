// ---------- sim rooms: each island's game in a room of its own (site/sims/<id>.js; contract in docs/SIM_CONTRACT.md) ----------
let simInst=null,simCur=null;
const SIMWAIT={};
const loadScript=src=>new Promise((ok,no)=>{const s=document.createElement('script');s.src=src;s.onload=ok;s.onerror=()=>{s.remove();no(new Error(src))};document.head.appendChild(s)});
function loadSim(id){
  if(window.NX&&NX.SIMS&&NX.SIMS[id])return Promise.resolve();
  if(SIMWAIT[id])return SIMWAIT[id];
  const kit=window.NX&&NX.playSim?Promise.resolve():loadScript('sims/simkit.js');
  return SIMWAIT[id]=kit.then(()=>loadScript('sims/'+id+'.js')).then(()=>{if(!NX.SIMS[id])throw new Error(id)}).catch(e=>{delete SIMWAIT[id];throw e});
}
const playableSims=()=>CURR.sims.filter(s=>s.status==='playable');
// the skills a game trains: run its demo scripts headless (engines are pure) and map the hooks they prove to skills
const SIMSKILLS={};
function simSkills(id){
  if(SIMSKILLS[id])return SIMSKILLS[id];
  const E=NX.SIMS[id]&&NX.SIMS[id].engine,ev=new Set();
  try{['win','loss'].forEach(k=>{const d=E.demo[k];let s=E.create({mode:'challenge',level:0,seed:7,...d.opts});d.actions.forEach(a=>{const n=E.apply(s,a);(E.telemetry(s,n,a)||[]).forEach(x=>ev.add(x));s=n})})}catch(e){/* demo is optional for this list */}
  return SIMSKILLS[id]=N.filter(n=>n.d===SIMDEF[id].domain&&n.tel.some(t=>ev.has(t)));
}
function renderSimBar(id){
  const s=SIMDEF[id],P=playableSims().filter(x=>x.id!=='kernel-command'),i=P.findIndex(x=>x.id===id),prev=P[(i-1+P.length)%P.length],next=P[(i+1)%P.length];
  $('#simBar').innerHTML=`<div class="crumb"><a href="#workshop">Workshop</a><span aria-hidden="true">/</span><a href="#island-${esc(s.domain)}">${esc(DOM[s.domain].name)}</a><span aria-hidden="true">/</span><h1 tabindex="-1">${esc(s.name)}</h1></div>
    <div class="rnav">${P.length>1?`<a class="btn sm ghost" href="#sim-${esc(prev.id)}">&larr; ${esc(prev.name)}</a><a class="btn sm ghost" href="#sim-${esc(next.id)}">${esc(next.name)} &rarr;</a>`:''}<a class="btn sm ghost icon" href="#workshop" aria-label="Close the game">${ic('close',18)}</a></div>`;
}
function renderSimSide(id){
  const s=SIMDEF[id],d=DOM[s.domain],def=window.NX&&NX.SIMS&&NX.SIMS[id],rec=S.sims[id]||{won:{},best:{}};
  const lv=def?def.engine.levels.map((L,i)=>`<li><button type="button" class="lvbtn" data-simlv="${i}"><b>${i+1}. ${esc(L.title)}</b>${rec.won[i]?`<span class="donepill">cleared${rec.best[i]!=null?` · ${esc(rec.best[i])}`:''}</span>`:''}<small>${esc(L.goal)}</small></button></li>`).join(''):'';
  const sk=def?simSkills(id):[];
  $('#simSide').innerHTML=`${ARTIX['env-'+id]?`<figure class="simenv">${artImg('env-'+id,'day')}${artImg('env-'+id+'-night','night','')}</figure>`:''}${artImg('sim-'+id,'simico')}<h2 style="font-size:24px">How to play</h2><p class="muted">${esc(s.pitch)} Start in the sandbox to experiment freely, then take on the challenges.</p>
    ${lv?`<h3 style="margin-top:18px">Challenges</h3><ol class="lvl">${lv}</ol>`:''}
    ${sk.length?`<h3 style="margin-top:18px">Skills it trains</h3><div class="skl">${sk.map(n=>`<a class="chip" href="#skill-${slugOf(n.id)}" style="--dc:${d.color}">${esc(n.s)}</a>`).join('')}</div><p class="muted small">Clearing a challenge for the first time gives 150 XP and a fold of practice on each skill the run proved.</p>`:''}`;
}
function renderSimRoom(id){
  renderSimBar(id);renderSimSide(id);
  if(simCur===id&&simInst)return;
  closeSim();
  const host=$('#simHost'),d=DOM[SIMDEF[id].domain];
  host.innerHTML='<p class="empty">Building the scene…</p>';simCur=id;
  loadSim(id).then(()=>{
    if(ROUTE!=='sim'||simCur!==id)return;
    simInst=NX.playSim(host,id,{color:d.color,...simStart(id),reduced:REDUCED,won:i=>!!(S.sims[id]&&S.sims[id].won[i]),onWin:simWin,onLoss:simLoss});
    renderSimSide(id);
  }).catch(()=>{if(simCur===id)host.innerHTML='<p class="empty">This game didn’t load. Check your connection, then reload.</p>'});
}
/* where a game opens: a newcomer starts on the first level not yet cleared (with its How to play card); once every level is cleared, the sandbox */
function simStart(id){const L=(NX.SIMS[id]&&NX.SIMS[id].engine.levels)||[],w=(S.sims[id]&&S.sims[id].won)||{},k=L.findIndex((_,i)=>!w[i]);return k<0?{mode:'sandbox',level:0}:{mode:'challenge',level:k}}
function closeSim(){if(simInst){simInst.destroy();simInst=null}simCur=null}
function simWin(info){
  const note=t=>{if(simInst&&simInst.id===info.id)simInst.note(t);else toast(t)};
  if(info.mode!=='challenge'){note('Solved in the sandbox. Try a challenge next.');return}
  const rec=S.sims[info.id]||(S.sims[info.id]={won:{},best:{}}),first=!rec.won[info.level];
  rec.won[info.level]=1;if(info.score!=null)rec.best[info.level]=Math.max(rec.best[info.level]||0,info.score);
  const hit=N.filter(n=>n.d===SIMDEF[info.id].domain&&n.tel.some(t=>info.events.includes(t)));
  if(first){S.xp+=150;S.cnt.simwins++;hit.forEach(n=>{if(!locked(n.id))S.pts[n.id]=Math.min(8,(S.pts[n.id]||0)+1)});touchStreak();
    note(`+150 XP${hit.length?`. Practice credit: ${hit.map(n=>n.s).join(', ')}`:''}`)}
  else note('Cleared again: no new XP.');
  save();refreshProgress();renderSimSide(info.id);
}
function simLoss(info){if(info.mode==='challenge')dayLog()}
$('#simSide').addEventListener('click',e=>{const b=e.target.closest('[data-simlv]');if(b&&simInst){simInst.setMode('challenge',+b.dataset.simlv);simInst.reveal(true)}});

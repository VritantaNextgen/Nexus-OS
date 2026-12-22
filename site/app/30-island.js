function renderIsland(){
  const d=DOM[S.sel],ns=byDom(d.id),pr=ns.filter(n=>level(n.id)>=2).length,sim=SIM[d.sim];
  const from=[...new Set(PAIRS.filter(p=>p[1]===d.id).map(p=>DOM[p[0]].name))],to=[...new Set(PAIRS.filter(p=>p[0]===d.id).map(p=>DOM[p[1]].name))];
  const list=a=>a.length<2?a.join(''):a.slice(0,-1).join(', ')+' and '+a[a.length-1];
  const el=$('#isle');el.style.setProperty('--dc',d.color);
  el.innerHTML=`${artImg('banner-'+d.id,'banner')}<div class="ihead">${artOr('icon-'+d.id,miniArt(d.id),'ico')}<div><h2>${esc(d.name)}</h2><p class="sub">${esc(d.full)}</p><p class="muted">${esc(d.topics)}.</p></div></div>
<div><div class="big">${pr}<small> of 8</small></div><span class="muted">skills practised, ${Math.round(domPct(d.id)*100)}% mastered, ${ns.filter(n=>S.lessons&&S.lessons[n.id]).length} of 8 lessons finished</span><div class="meter"><i style="width:${domPct(d.id)*100}%"></i></div>
<div class="skl">${ns.map(n=>`<button class="chip" data-node="${n.id}" title="${esc(LV[level(n.id)])}"><span class="dot" style="--dc:${locked(n.id)?'var(--line)':d.color};opacity:${locked(n.id)?1:.35+level(n.id)*.16}"></span>${esc(n.s)}</button>`).join('')}</div>
<p class="small muted" style="margin-top:12px">${from.length?`Builds on ${esc(list(from))}. `:'A starting island with no prerequisites. '}${to.length?`Opens the way to ${esc(list(to))}.`:''}</p></div>
<div class="acts"><button class="btn" data-next="1">${esc(nextLabel(d.id))}</button><a class="btn ghost" href="#story-${d.id}">${S.story[d.id]&&S.story[d.id].done?'Read the story again':S.story[d.id]&&S.story[d.id].p?'Continue the story':'Read the story'}</a><a class="btn ghost" href="#flows-${d.id}">Flowcharts</a><a class="btn ghost" href="#read-island-${d.id}">Read this island as a book</a></div>`;
  $('#isim').innerHTML=`<div class="simcard" style="--dc:${d.color}">${artImg('sim-'+sim.id,'simico')}<h3>${esc(sim.name)}</h3><p>${esc(sim.pitch)}</p><p class="status">${sim.status==='playable'?'Playable now':'Being built in the workshop'}</p>${sim.status!=='playable'?'':sim.id==='kernel-command'?'<div class="acts"><button class="btn" data-kplay="1">Play it</button></div>':`<div class="acts"><a class="btn" href="#sim-${esc(sim.id)}">Play it</a></div>`}</div>`;
}
$('#ipanel').addEventListener('click',e=>{const b=e.target.closest('[data-node]');if(b){go('skill-'+slugOf(b.dataset.node));return}if(e.target.closest('[data-next]')){go('skill-'+slugOf(nextSkill(S.sel)));return}if(e.target.closest('[data-kplay]')){openKernel();return}if(e.target.closest('[data-close]'))go('atlas')});

function depths(dom){const dep={},f=id=>{if(dep[id]!=null)return dep[id];const ps=NODE[id].pre.filter(p=>NODE[p].d===dom);return dep[id]=ps.length?1+Math.max(...ps.map(f)):0};byDom(dom).forEach(n=>f(n.id));return dep}
const treeEl=$('#tree');
function renderTree(){
  const d=DOM[S.sel],dep=depths(d.id),rows=[];byDom(d.id).forEach(n=>(rows[dep[n.id]]=rows[dep[n.id]]||[]).push(n));
  treeEl.style.setProperty('--dc',d.color);
  treeEl.innerHTML='<svg aria-hidden="true"></svg>'+rows.map(r=>`<div class="trow">${r.map(n=>{const lv=level(n.id),lk=locked(n.id),xd=n.pre.filter(p=>NODE[p].d!==d.id);
    return`<button class="node l${lv}${lk?' lock':''}${n.id===S.node?' on':''}" data-id="${n.id}" style="--dc:${d.color}" aria-label="${esc(n.t)}: ${lk?'locked':LV[lv]}">${esc(n.s)}<div class="folds">${[1,2,3,4].map(k=>`<i class="${k<=lv?'f':''}"></i>`).join('')}</div>${xd.length?`<span class="xd" aria-hidden="true">${xd.map(p=>`<i style="background:${DOM[NODE[p].d].color}"></i>`).join('')}</span>`:''}</button>`}).join('')}</div>`).join('');
  requestAnimationFrame(drawThreads);
}
function drawThreads(){
  const svg=treeEl.querySelector('svg');if(!svg)return;const b=treeEl.getBoundingClientRect(),pos={};
  treeEl.querySelectorAll('.node').forEach(el=>{const r=el.getBoundingClientRect();pos[el.dataset.id]={x:r.left-b.left+r.width/2,t:r.top-b.top,b:r.bottom-b.top}});
  let o='';byDom(S.sel).forEach(n=>n.pre.forEach(p=>{const a=pos[p],c=pos[n.id];if(!a||!c)return;const hot=n.id===S.node||p===S.node,dy=Math.max(18,(c.t-a.b)/2);
    o+=`<path d="M${a.x},${a.b} C${a.x},${a.b+dy} ${c.x},${c.t-dy} ${c.x},${c.t}" fill="none" stroke="${hot?DOM[S.sel].color:'var(--thread)'}" stroke-width="${hot?3.2:1.8}" stroke-dasharray="${hot?'none':'5 5'}" opacity="${hot?1:.6}"/>`}));
  svg.innerHTML=o;
}
const treeRO=new ResizeObserver(()=>drawThreads());treeRO.observe(treeEl);
treeEl.addEventListener('click',e=>{const b=e.target.closest('.node');if(b)go('skill-'+slugOf(b.dataset.id))});


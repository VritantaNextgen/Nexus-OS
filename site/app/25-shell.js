/* ---------- shell: router, HUD, dock, today's path, toasts, achievements, install ---------- */
let ROUTE='atlas';
const VIEWS=['journal','workshop','lab','research','library'];
const ICON={
  atlas:'<path d="M3 15c3-2 6 2 9 0s6-2 9 0" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><path d="M6 12c0-2 3-3 6-3s6 1 6 3c0 3-4 5-6 8-2-3-6-5-6-8z" fill="currentColor" opacity=".9"/><path d="M12 4v5" stroke="currentColor" stroke-width="2"/><path d="M12 4l4 1.5-4 1.5z" fill="currentColor"/>',
  journal:'<path d="M5 4h11a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3z" fill="none" stroke="currentColor" stroke-width="2"/><path d="M5 17a3 3 0 0 1 3-3h11" fill="none" stroke="currentColor" stroke-width="2"/><path d="M9 8h6" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>',
  workshop:'<circle cx="12" cy="12" r="3.2" fill="none" stroke="currentColor" stroke-width="2"/><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M5.3 18.7l2.1-2.1M16.6 7.4l2.1-2.1" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>',
  research:'<path d="M7 3h7l5 5v13H7z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><path d="M14 3v5h5M10 13h6M10 17h6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>',
  lab:'<path d="M4 18h4V9H4zM10 18h4V5h-4zM16 18h4v-6h-4z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><path d="M3 21h18" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>',
  library:'<path d="M4 4h4v16H4zM10 4h4v16h-4z" fill="none" stroke="currentColor" stroke-width="2"/><path d="M16 5.5l3.5-1 3 15-3.5 1z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/>',
  search:'<circle cx="10.5" cy="10.5" r="6" fill="none" stroke="currentColor" stroke-width="2.2"/><path d="M15 15l5.5 5.5" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/>',
  menu:'<circle cx="5" cy="12" r="2" fill="currentColor"/><circle cx="12" cy="12" r="2" fill="currentColor"/><circle cx="19" cy="12" r="2" fill="currentColor"/>',
  close:'<path d="M6 6l12 12M18 6L6 18" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/>',
  flame:'<path d="M12 3c1 4 6 6 6 11a6 6 0 0 1-12 0c0-3 2-4 2-7 2 1 3 3 3 5 1-3 1-6 1-9z" fill="currentColor"/>',
};
const ic=(k,s=22)=>`<svg viewBox="0 0 24 24" width="${s}" height="${s}" aria-hidden="true">${ICON[k]}</svg>`;

function nextSkill(pref){
  const order=[...byDom(pref||S.sel),...N.filter(n=>n.d!==(pref||S.sel))];
  return (order.find(n=>!locked(n.id)&&!S.lessons[n.id])||order.find(n=>!locked(n.id)&&level(n.id)<4)||order[0]).id;
}
const nextLabel=d=>{const id=nextSkill(d);return NODE[id].d===d?`Start: ${NODE[id].s}`:`Next stop: ${NODE[id].s}`};

function go(r){if(location.hash.slice(1)!==r)location.hash=r;else applyRoute()}
function parseRoute(){
  const h=location.hash.replace(/^#/,'');let m;
  if((m=/^island-([a-z]+)$/.exec(h))&&DOM[m[1]])return{v:'island',d:m[1]};
  if((m=/^skill-(.+)$/.exec(h))&&SLUG2[m[1]])return{v:'skill',id:SLUG2[m[1]]};
  if((m=/^sim-([a-z0-9-]+)$/.exec(h))&&SIMDEF[m[1]])return SIMDEF[m[1]].id==='kernel-command'?{v:'workshop',kernel:true}:SIMDEF[m[1]].status==='playable'?{v:'sim',id:m[1]}:{v:'workshop'};
  if((m=/^lab-([a-z0-9-]+)$/.exec(h)))return{v:'lab',id:m[1]};
  if((m=/^notes-(.+)$/.exec(h))&&SLUG2[m[1]])return{v:'notes',id:SLUG2[m[1]]};if((m=/^flows-([a-z]+)$/.exec(h))&&DOM[m[1]])return{v:'notes',d:m[1]};
  if(h==='stories')return{v:'story',d:null};if((m=/^story-([a-z]+)(?:-(\d+))?$/.exec(h))&&DOM[m[1]])return{v:'story',d:m[1],p:m[2]!=null?+m[2]:null};if((m=/^present-(.+)$/.exec(h))&&SLUG2[m[1]])return{v:'present',id:SLUG2[m[1]]};
  if(h==='review')return{v:'journal',review:true};
  if(h==='design')return{v:'design'};if((m=/^design-(case|game)-([a-z0-9-]+)$/.exec(h)))return{v:'design',k:m[1],id:m[2]};if((m=/^design-([a-z0-9-]+)$/.exec(h)))return{v:'design',k:'topic',id:m[1]};
  if(VIEWS.includes(h))return{v:h};
  return{v:'atlas'};
}
function applyRoute(){
  const r=parseRoute(),prev=ROUTE;ROUTE=r.v;document.body.dataset.view=r.v;
  document.querySelectorAll('.view').forEach(v=>{const on=v.id==='v-'+r.v;v.classList.toggle('open',on);v.inert=!on;v.setAttribute('aria-hidden',String(!on))});
  const ip=$('#ipanel');ip.classList.toggle('open',r.v==='island');ip.inert=r.v!=='island';
  if(r.v==='island'){S.sel=r.d;renderIsland();renderTree();ip.scrollTop=0}
  if(r.v==='skill'){S.sel=NODE[r.id].d;if(S.node!==r.id){S.node=r.id;RTAB='learn'}renderRoom()}
  if(r.v==='journal'){renderStats();renderHeat();renderReview();renderGates();renderAchievements();if(r.review)setTimeout(startReview,60)}
  if(r.v==='workshop'){renderWorkshop();renderKernel();renderWsPlay();if(r.kernel)setTimeout(()=>$('#kernel').scrollIntoView({behavior:REDUCED?'auto':'smooth',block:'start'}),80)}
  if(r.v==='sim')renderSimRoom(r.id);
  if(r.v!=='sim')closeSim();
  if(r.v==='lab')openLab(r.id||null);else if(typeof labStop==='function')labStop();
  if(r.v==='notes')renderNotesView(r);
  if(r.v==='story')openStory(r.d,r.p);if(r.v==='present')openPresent(r.id);else closePresent();
  if(r.v==='design')openDesign(r);else if(typeof dzLeave==='function')dzLeave();
  if(r.v==='research')renderPapers();
  if(r.v==='library'){LT=S.sel;renderLibrary()}
  if(r.v!=='skill'&&lessonInst){lessonInst.destroy();lessonInst=null;curLesson=null}
  drawWorld();
  if(r.v==='atlas'||r.v==='island'||(r.v==='skill'&&prev!=='skill'))flyTo(camForRoute(),prev===r.v?400:850);
  renderDock();renderToday();save();
  const v=$('#v-'+r.v);if(v&&prev!==r.v){v.scrollTop=0;const h=v.querySelector('h1,h2');h&&h.focus({preventScroll:true})}
  if(r.v==='island'&&prev!=='island'){const h=$('#isle h2');h&&h.focus({preventScroll:true})}
}
addEventListener('hashchange',applyRoute);

function renderDock(){
  const due=dueIds().length,on=ROUTE==='island'||ROUTE==='skill'?'atlas':ROUTE==='sim'?'workshop':ROUTE;
  $('#dock').innerHTML=[['atlas','Atlas'],['journal','Journal'],['workshop','Workshop'],['lab','Lab'],['design','Studio'],['research','Research'],['library','Library'],['search','Search']].map(([k,l])=>`<button type="button" data-dock="${k}" ${k===on?'aria-current="page"':''}>${ic(k)}<span>${l}</span>${k==='journal'&&due?`<b class="badge" aria-label="${due} reviews due">${due}</b>`:''}</button>`).join('');
}
$('#dock').addEventListener('click',e=>{const b=e.target.closest('[data-dock]');if(!b)return;const k=b.dataset.dock;if(k==='search')openPalette();else if(k==='atlas'&&ROUTE==='atlas')flyTo(camHome());else go(k)});
$('#hud .brand').addEventListener('click',e=>{if(ROUTE==='atlas'){e.preventDefault();flyTo(camHome())}});

function renderHud(){
  const lvn=Math.floor(S.xp/500)+1,into=S.xp%500,due=dueIds().length,st=streakNow();
  $('#hudStats').innerHTML=`<button type="button" class="hchip due" data-h="review" ${due?'':'hidden'}>${due} to review</button><span class="hchip streak" title="Day streak">${ic('flame',18)}${st}</span><button type="button" class="hlvl" data-h="journal" aria-label="Level ${lvn}, ${S.xp} XP"><b>${lvn}</b><span class="hxp"><i style="width:${into/5}%"></i></span></button>`;
}
$('#hud').addEventListener('click',e=>{const b=e.target.closest('[data-h]');if(!b)return;const h=b.dataset.h;
  if(h==='review')go('review');if(h==='journal')go('journal');if(h==='search')openPalette();if(h==='menu')toggleMenu();if(h==='continue')go('skill-'+slugOf(nextSkill()))});

{let m=null;try{m=localStorage.getItem('nexus-today-min')}catch(err){}if(m==='1'||(m===null&&(innerWidth<700||innerHeight<560)))$('#today').classList.add('min')}
function renderToday(){
  const d=dayLog(),due=dueIds().length,next=NODE[nextSkill()];
  const goals=[[d.lessons>=1,'Finish one lesson',`${Math.min(d.lessons,1)}/1`],[d.answers>=5,'Answer five questions',`${Math.min(d.answers,5)}/5`],[due===0,due?`Clear your reviews (${due} due)`:'Review queue is clear','']];
  const done=goals.filter(g=>g[0]).length;
  $('#today').innerHTML=`<button type="button" class="tday-h" data-t="toggle" aria-expanded="${!$('#today').classList.contains('min')}"><span class="ring" style="--p:${done/3*100}%"><b>${done}/3</b></span><span><b>Today's path</b><small>${done===3?'All done. See you tomorrow.':'Three small steps keep the streak alive.'}</small></span></button>
<ul>${goals.map(g=>`<li class="${g[0]?'ok':''}">${esc(g[1])}${g[2]?`<span>${g[2]}</span>`:''}</li>`).join('')}</ul>
<button type="button" class="btn" data-t="go" style="width:100%">Continue: ${esc(next.s)}</button>`;
  $('#hudCont').textContent=`Continue: ${next.s}`;
}
$('#today').addEventListener('click',e=>{const b=e.target.closest('[data-t]');if(!b)return;if(b.dataset.t==='toggle'){const m=$('#today').classList.toggle('min');try{localStorage.setItem('nexus-today-min',m?'1':'0')}catch(err){}renderToday();if(ROUTE==='atlas')flyTo(camHome())}else go('skill-'+slugOf(nextSkill()))});

let toastT=0;
function toast(text,kind){const box=$('#toasts'),el=document.createElement('div');el.className='toast'+(kind?' '+kind:'');el.textContent=text;box.appendChild(el);setTimeout(()=>{el.classList.add('out');setTimeout(()=>el.remove(),400)},3200)}

const ACH=[
  ['first-lesson','First fold','Finish your first lesson',()=>Object.keys(S.lessons).length>=1],
  ['paper-trail','Paper trail','Finish five lessons',()=>Object.keys(S.lessons).length>=5],
  ['hopper','Island hopper','Finish lessons on four different islands',()=>new Set(Object.keys(S.lessons).filter(id=>NODE[id]).map(id=>NODE[id].d)).size>=4],
  ['keeper','Island keeper','Finish all eight lessons on one island',()=>D.some(d=>byDom(d.id).every(n=>S.lessons[n.id]))],
  ['breaker','Breaker','Flip Break it on ten different lessons',()=>Object.keys(S.broke).length>=10],
  ['sweep','Clean sweep','Get every question right in a practice round',()=>S.cnt.sweeps>0],
  ['century','Century','Answer 100 questions',()=>S.cnt.answers>=100],
  ['seven','Seven suns','Keep a seven-day streak',()=>streakNow()>=7],
  ['contract','Contract signed','Win a Kernel Command contract',()=>Object.keys(S.won).length>0],
  ['builder','Builder','Clear a challenge level in any island’s game',()=>Object.values(S.sims).some(r=>Object.keys(r.won).length)],
  ['architect','World architect','Clear a level in every island’s game',()=>CURR.sims.every(x=>x.id==='kernel-command'?Object.keys(S.won).length:S.sims[x.id]&&Object.keys(S.sims[x.id].won).length)],
  ['boss','Boss slayer','Score 75% or more on a mock exam',()=>Object.values(S.exams).some(x=>x&&x.total&&x.score/x.total>=.75)],
  ['margins','Margin notes','Write notes on five skills',()=>Object.values(S.notes).filter(x=>x&&String(x).trim()).length>=5],
  ['scholar','Scholar','Ask the tutor ten times',()=>S.cnt.tutor>=10],
  ['coder','Hello, world','Run ten programs in the playground',()=>S.cnt.runs>=10],
  ['lab','Lab explorer','Watch ten algorithms run to the end',()=>Object.keys(S.lab||{}).length>=10],
  ['story','Storyteller','Finish a storybook',()=>Object.values(S.story||{}).some(x=>x&&x.done)],
  ['thirty','Thirty suns','Keep a thirty-day streak',()=>streakNow()>=30],
  ['realm','Realm keeper','Finish every lesson on every island',()=>N.every(n=>S.lessons[n.id])],
  ['bosses','All seven bosses','Score 75% or more on all seven mock exams',()=>Object.values(S.exams).filter(x=>x&&x.total&&x.score/x.total>=.75).length>=7],
];
const ACHART={'first-lesson':'first-fold',keeper:'island-mastered',breaker:'bug-hunter',sweep:'perfect-score',century:'review-master',seven:'streak-7',builder:'first-game',architect:'architect',boss:'boss-slayer',scholar:'scholar',lab:'lab-explorer',story:'storyteller',thirty:'streak-30',realm:'all-islands',bosses:'all-bosses','paper-trail':'early-bird',contract:'speed-run',coder:'night-owl'};
let achReady=false;
function checkAch(){if(!S||!S.ach)return;ACH.forEach(([k,t,,test])=>{if(!S.ach[k]){let ok=false;try{ok=test()}catch(e){}if(ok){S.ach[k]=today();if(achReady)toast(`Achievement: ${t}`,'ach')}}})}
function renderAchievements(){
  const el=$('#achs');if(!el)return;const got=ACH.filter(a=>S.ach[a[0]]).length;
  el.innerHTML=`<h3>Achievements <span class="muted">${got} of ${ACH.length}</span></h3><div class="achs">${ACH.map(([k,t,x])=>`<div class="ach${S.ach[k]?' got':''}">${ARTIX['achv-'+ACHART[k]]?artImg('achv-'+ACHART[k],'achimg',''):`<svg viewBox="0 0 40 40" aria-hidden="true"><polygon points="${Array.from({length:16},(_,i)=>{const a=i*Math.PI/8,r=i%2?15:19;return(20+r*Math.cos(a)).toFixed(1)+','+(20+r*Math.sin(a)).toFixed(1)}).join(' ')}"/><circle cx="20" cy="20" r="10"/></svg>`}<b>${esc(t)}</b><span>${esc(x)}</span></div>`).join('')}</div>`;
}

let INSTALL=null,DESK=null;
addEventListener('beforeinstallprompt',e=>{e.preventDefault();INSTALL=e});
function toggleMenu(force){
  const m=$('#menu'),open=force!=null?force:m.hidden;m.hidden=!open;if(!open)return;
  m.innerHTML=`${INSTALL?'<button type="button" data-m="install">Install Nexus as an app</button>':''}${DESK?`<button type="button" data-m="desk">${DESK.state==='installed'?'Open the desktop app':'Install as a desktop app'}</button>`:''}
<button type="button" data-m="about">${CFG.site?'About Nexus (welcome page)':'Show the welcome note'}</button><button type="button" data-m="stories">Storybooks</button><button type="button" data-m="design">System Design Studio</button><button type="button" data-m="journal">Journal and progress</button><button type="button" data-m="shortcuts">Keyboard shortcuts</button><button type="button" data-m="reset">${S.sample?'Start fresh (clear sample progress)':'Reset progress'}</button>`;
  m.querySelector('button')?.focus();
}
$('#menu').addEventListener('click',async e=>{const b=e.target.closest('[data-m]');if(!b)return;const k=b.dataset.m;toggleMenu(false);
  if(k==='install'&&INSTALL){INSTALL.prompt();INSTALL=null}
  if(k==='desk'&&DESK){try{DESK.state==='installed'?await DESK.api.install.open?.():await DESK.api.install.request()}catch(err){toast('The desktop install did not go through.')}}
  if(k==='journal')go('journal');
  if(k==='design')go('design');
  if(k==='shortcuts')toast('Ctrl K or / to search. Esc to step back. Arrow keys move through a lesson. + and - zoom the map.');
  if(k==='reset'){go('journal');setTimeout(()=>$('#player [data-go=reset]')?.click(),120)}});
document.addEventListener('click',e=>{if(!$('#menu').hidden&&!e.target.closest('#menu,[data-h=menu]'))toggleMenu(false)});
async function openKernel(){go('workshop');setTimeout(()=>$('#kernel')?.scrollIntoView({behavior:REDUCED?'auto':'smooth',block:'start'}),120)}

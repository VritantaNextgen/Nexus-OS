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
  path:'<circle cx="5" cy="18" r="2.4" fill="currentColor"/><circle cx="19" cy="6" r="2.4" fill="currentColor"/><path d="M7.4 18H14a3 3 0 0 0 0-6h-4a3 3 0 0 1 0-6h6.6" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-dasharray="1 4"/>',
  out:'<path d="M14 4h6v6M20 4l-9 9M18 14v6H4V6h6" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>',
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
  {const rd=typeof readerParse==='function'?readerParse(h):null;if(rd)return rd} // #read-… (41-reader.js)
  if(h==='stories')return{v:'story',d:null};if((m=/^story-([a-z]+)(?:-(\d+))?$/.exec(h))&&DOM[m[1]])return{v:'story',d:m[1],p:m[2]!=null?+m[2]:null};if((m=/^present-(.+)$/.exec(h))&&SLUG2[m[1]])return{v:'present',id:SLUG2[m[1]]};
  if(h==='review')return{v:'journal',review:true};
  if(h==='design')return{v:'design'};if((m=/^design-(case|game)-([a-z0-9-]+)$/.exec(h)))return{v:'design',k:m[1],id:m[2]};if((m=/^design-([a-z0-9-]+)$/.exec(h)))return{v:'design',k:'topic',id:m[1]};
  {const pr=typeof pathParse==='function'?pathParse(h):null;if(pr)return pr} // #path, #interview, #projects, #sheet-<island> (48-path.js)
  {const tr=typeof testsParse==='function'?testsParse(h):null;if(tr)return tr} // #tests, #tests-<paper or kind> (49-tests.js)
  {const mi=typeof mockParse==='function'?mockParse(h):null;if(mi)return mi} // #mock-interview (46-interview.js)
  if(VIEWS.includes(h))return{v:h};
  return{v:'atlas'};
}
function applyRoute(){
  const r=parseRoute(),prev=ROUTE;
  if(typeof readerRoute==='function'&&readerRoute(r))return; // the reader lies over whatever view was open
  ROUTE=r.v;document.body.dataset.view=r.v;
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
  if(typeof pathRoute==='function')pathRoute(r); // 48-path.js
  if(typeof testsRoute==='function')testsRoute(r); // 49-tests.js
  if(typeof mockRoute==='function')mockRoute(r); // 46-interview.js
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

/* the dock's places; the title says what each one is (the glossary in the menu says it too) */
const DOCK=[['atlas','Atlas','Atlas: the map of all eight islands'],['journal','Journal','Journal: your progress, reviews and mock exams'],['workshop','Workshop','Workshop: the eight island games'],['lab','Lab','Algorithm Lab: watch algorithms run step by step'],['design','Studio','System Design Studio: designing large systems'],['research','Research','Research: new papers for each island'],['library','Library','Library: free books, docs and courses'],['search','Search','Search everything (Ctrl K)']];
function renderDock(){
  const due=dueIds().length,on=ROUTE==='island'||ROUTE==='skill'?'atlas':ROUTE==='sim'?'workshop':ROUTE;
  $('#dock').innerHTML=DOCK.map(([k,l,t])=>`<button type="button" data-dock="${k}" title="${esc(t)}" ${k===on?'aria-current="page"':''}>${ic(k)}<span>${l}</span>${k==='journal'&&due?`<b class="badge" aria-label="${due} reviews due">${due}</b>`:''}</button>`).join('');
}
$('#dock').addEventListener('click',e=>{const b=e.target.closest('[data-dock]');if(!b)return;const k=b.dataset.dock;if(k==='search')openPalette();else if(k==='atlas'&&ROUTE==='atlas')flyTo(camHome());else go(k)});
$('#hud .brand').addEventListener('click',e=>{if(ROUTE==='atlas'){e.preventDefault();flyTo(camHome())}});

function renderHud(){
  const lvn=Math.floor(S.xp/500)+1,into=S.xp%500,due=dueIds().length,st=streakNow();
  $('#hudStats').innerHTML=`<button type="button" class="hchip due" data-h="review" aria-label="${due} ${due===1?'question':'questions'} to review" ${due?'':'hidden'}>${due}<span class="hdl"> to review</span><span class="hds"> due</span></button><button type="button" class="hchip streak" data-gloss="streak" title="Streak: days in a row you have studied" aria-label="Streak: ${st} ${st===1?'day':'days'} in a row. What is a streak?">${ic('flame',18)}${st}</button><button type="button" class="hlvl" data-h="journal" title="Level ${lvn}: every 500 XP (experience points) is a new level" aria-label="Level ${lvn}, ${S.xp} XP. Open the journal"><b>${lvn}</b><span class="hxp"><i style="width:${into/5}%"></i></span></button>`;
}
$('#hud').addEventListener('click',e=>{const b=e.target.closest('[data-h]');if(!b)return;const h=b.dataset.h;
  if(h==='review')go('review');if(h==='journal')go('journal');if(h==='search')openPalette();if(h==='menu')toggleMenu();if(h==='continue')go('skill-'+slugOf(nextSkill()))});

{let m=null;try{m=localStorage.getItem('nexus-today-min')}catch(err){}if(m==='1'||(m===null&&(innerWidth<700||innerHeight<560)))$('#today').classList.add('min')}
/* today's path: three small goals, each a button that takes you to do it. Nothing counts as done before you act:
   the third goal is clearing reviews when any were due today, otherwise watching one algorithm run (or clearing a game level) */
function todayGoals(){
  const d=dayLog(),due=dueIds().length;if(due&&!d.rv)d.rv=1;
  const play=Math.max(0,playCount()-d.play0);
  return[{k:'lesson',ok:d.lessons>=1,t:'Finish one lesson',n:`${Math.min(d.lessons,1)}/1`},
    {k:'practise',ok:d.answers>=5,t:'Answer five questions',n:`${Math.min(d.answers,5)}/5`},
    d.rv?{k:'review',ok:!due,t:due?`Clear your reviews (${due} due)`:'Reviews cleared',n:due?`${due} left`:'done'}
      :{k:'play',ok:play>0,t:'Watch one algorithm run in the Lab',n:`${Math.min(play,1)}/1`}];
}
function renderToday(){
  const el=$('#today'),g=todayGoals(),next=NODE[nextSkill()],done=g.filter(x=>x.ok).length,min=el.classList.contains('min');
  el.innerHTML=`<button type="button" class="tday-h" data-t="toggle" aria-expanded="${!min}" aria-label="Today's path: ${done} of 3 done. ${min?'Show':'Hide'} the steps"><span class="ring" style="--p:${done/3*100}%"><b>${done}/3</b></span><span class="tday-t"><b>Today's path</b><small>${done===3?'All done. See you tomorrow.':'Three small steps a day keep your streak (days in a row) going.'}</small></span><svg class="tday-c" viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M6 15l6-6 6 6" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg></button>
<ul>${g.map(x=>`<li class="${x.ok?'ok':''}"><button type="button" data-t="g-${x.k}"><span class="tg">${esc(x.t)}${x.ok?'<span class="sr"> (done)</span>':''}</span><span class="tn">${esc(x.n)}</span></button></li>`).join('')}</ul>
${typeof readerChip==='function'?readerChip():''}<button type="button" class="btn tday-go" data-t="go" title="Continue: ${esc(next.t)}"><span>Continue: ${esc(next.s)}</span></button>`;
  $('#hudCont').textContent=`Continue: ${next.s}`;
}
function goNext(tab){const id=nextSkill();if(tab){S.node=id;RTAB=tab}go('skill-'+slugOf(id));if(tab)setTimeout(()=>{const d=$('#detail');d&&d.scrollIntoView({block:'start',behavior:REDUCED?'auto':'smooth'})},REDUCED?60:520)}
$('#today').addEventListener('click',e=>{const b=e.target.closest('[data-t]');if(!b)return;const t=b.dataset.t;
  if(t==='toggle'){const m=$('#today').classList.toggle('min');try{localStorage.setItem('nexus-today-min',m?'1':'0')}catch(err){}renderToday();if(ROUTE==='atlas')flyTo(camHome());$('#today [data-t=toggle]')?.focus();return}
  if(t==='g-practise')goNext('practice');else if(t==='g-review')go('review');else if(t==='g-play')go('lab');else goNext()});

/* ---------- the atlas's Study path chip (the #path view itself lives in 48-path.js) ---------- */
{const a=document.createElement('a');a.id='pathChip';a.className='glass';a.href='#path';a.innerHTML=`${ic('path',20)}<span>Study path</span>`;document.body.appendChild(a)}

/* ---------- bar heights for every module: --hud-h is the top bar's bottom edge (with its shadow), --dock-h the space the dock takes at the bottom ---------- */
function barVars(){const r=document.documentElement.style,h=$('#hud').getBoundingClientRect(),k=$('#dock').getBoundingClientRect();
  if(h.height)r.setProperty('--hud-h',Math.ceil(h.bottom+2)+'px');if(k.height)r.setProperty('--dock-h',Math.ceil(innerHeight-k.top+6)+'px')}
{const ro=new ResizeObserver(barVars);ro.observe($('#hud'));ro.observe($('#dock'));addEventListener('resize',barVars)}

/* ---------- glossary and "what is Nexus": a panel inside the app. Any element with data-gloss="<term>" opens it at that term ---------- */
const GLOSS=[
  ['atlas','Atlas','The map you start on. Eight floating paper islands, one for each part of computer science.'],
  ['island','Island','One area of computer science, such as Networks or Databases. Each island holds eight skills, a storybook and a game.'],
  ['skill','Skill','One topic, such as pointers or CPU scheduling. Each skill has a short lesson, a written chapter, practice questions and notes.'],
  ['fold','Folds','How deeply you know a skill, counted 0 to 8. Finishing the lesson and answering its questions add folds. Every two folds is the next level: Seen, Practised, Proficient, Mastered. A skill unlocks when the skills before it reach Practised.'],
  ['break','Break it','A switch in many lessons that makes the idea go wrong on purpose, so you can see what the rule protects you from.'],
  ['xp','XP','Experience points. Lessons, answers, games and the Lab give XP. Every 500 XP is a new level.'],
  ['streak','Streak','How many days in a row you have studied. Do any lesson or answer any question today to keep it going. Miss a day and it starts again from one.'],
  ['today','Today’s path','Three small goals for today: one lesson, five answers, and either your reviews or one algorithm in the Lab.'],
  ['review','Review queue','Questions you missed come back after a few days, then after longer gaps once you get them right. The Journal shows what is due.'],
  ['boss','Boss gates','The seven full-length mock exams in the Journal. Each is timed, opens as your overall mastery grows, and ends with a report that sends you to the islands to work on.'],
  ['path','Study path','A suggested order through all eight islands, from your first skill to interview practice.'],
  ['workshop','Workshop','The eight island games, each with a free sandbox and challenge levels, plus a code playground.'],
  ['lab','Lab','The Algorithm Lab: watch an algorithm run one step at a time, with its pseudocode lit up line by line.'],
  ['studio','Studio','The System Design Studio: chapters, case studies and diagrams on designing large systems.'],
  ['flow','Flowcharts','Each island’s ideas drawn as hand-made flowcharts and mind maps, linked from the island and each skill.'],
  ['story','Storybooks','A short illustrated story for each island that explains its big ideas in plain words.'],
];
function openGloss(term){
  let g=$('#gloss');
  if(!g){g=document.createElement('dialog');g.id='gloss';g.className='sheet';g.setAttribute('aria-labelledby','glH');document.body.appendChild(g);
    g.addEventListener('click',e=>{if(e.target===g||e.target.closest('[data-gx]'))g.close();const w=e.target.closest('[data-gw]');if(w){g.close();WLFORCE=true;go('atlas');setTimeout(()=>typeof renderWelcome==='function'&&renderWelcome(),80)}})}
  g.innerHTML=`<button type="button" class="btn sm ghost icon x" data-gx="1" aria-label="Close">${ic('close',18)}</button>
<h2 id="glH">What is Nexus?</h2><p>Nexus is a free place to learn computer science by doing. The subject is drawn as eight paper islands, and every island teaches the same way:</p>
<ol class="wl-steps"><li><b>Play</b><span>a lesson or a game</span></li><li><b>Read</b><span>the chapter and the story</span></li><li><b>Test</b><span>practice and mock exams</span></li></ol>
<p class="gl-next">New to computing? Start on the Programming island, or follow the <a href="#path" data-gx="1">study path</a>.</p>
<h3>Words Nexus uses</h3><dl class="gl-list">${GLOSS.map(([k,t,x])=>`<div id="gl-${k}"><dt>${esc(t)}</dt><dd>${esc(x)}</dd></div>`).join('')}</dl>
<div class="acts">${CFG.site?'<a class="btn ghost" href="welcome/">The full welcome page</a>':''}<button type="button" class="btn ghost" data-gw="1">Show the welcome note again</button><button type="button" class="btn" data-gx="1">Back to studying</button></div>`;
  if(!g.open)g.showModal();
  const t=term&&g.querySelector('#gl-'+term);
  g.querySelector('[data-gx]').focus({preventScroll:true});if(t){t.classList.add('hit');t.scrollIntoView({block:'center'})}else g.scrollTop=0
}
document.addEventListener('click',e=>{const b=e.target.closest('[data-gloss]');if(b){e.preventDefault();openGloss(b.dataset.gloss)}});
/* the welcome note's "What is Nexus?" opens the panel here instead of leaving the app (the note stays open behind it) */
document.addEventListener('click',e=>{const b=e.target.closest('[data-wl=tour]');if(b&&!e.ctrlKey&&!e.metaKey&&!e.shiftKey){e.preventDefault();e.stopPropagation();openGloss()}},true);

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
  const th=themeNow();
  m.innerHTML=`<a href="#path" data-m="path" class="mi-path">${ic('path',20)}Study path: what to learn, in order</a>
<button type="button" data-m="about">What is Nexus? (about and words)</button>${INSTALL?'<button type="button" data-m="install">Install Nexus as an app</button>':''}${DESK?`<button type="button" data-m="desk">${DESK.state==='installed'?'Open the desktop app':'Install as a desktop app'}</button>`:''}
<div class="mtheme" role="group" aria-label="Theme"><span>Theme</span>${THEMES.map(t=>`<button type="button" data-m="theme-${t}" aria-pressed="${t===th}">${t[0].toUpperCase()+t.slice(1)}</button>`).join('')}</div>
<a href="#tests" data-m="tests">Tests: placement mocks, skill tests, coding rounds</a><button type="button" data-m="stories">Storybooks</button><button type="button" data-m="design">System Design Studio</button><button type="button" data-m="journal">Journal and progress</button><button type="button" data-m="shortcuts">Keyboard shortcuts</button><button type="button" data-m="reset">${S.sample?'Start fresh (clear sample progress)':'Reset progress'}</button>`;
  m.querySelector('button')?.focus();
}
$('#menu').addEventListener('click',async e=>{const b=e.target.closest('[data-m]');if(!b)return;const k=b.dataset.m;
  if(k.startsWith('theme-')){const t=k.slice(6);try{localStorage.setItem('nexus-theme',t)}catch(err){}applyTheme(t);$('#menu').querySelectorAll('[data-m^=theme-]').forEach(x=>x.setAttribute('aria-pressed',String(x===b)));toast(t==='system'?'Theme follows your device.':`Theme: ${t}.`);return}
  toggleMenu(false);
  if(k==='about'){e.stopImmediatePropagation();openGloss();return}
  if(k==='install'&&INSTALL){INSTALL.prompt();INSTALL=null}
  if(k==='desk'&&DESK){try{DESK.state==='installed'?await DESK.api.install.open?.():await DESK.api.install.request()}catch(err){toast('The desktop install did not go through.')}}
  if(k==='journal')go('journal');
  if(k==='design')go('design');
  if(k==='shortcuts')toast('Ctrl K or / to search. Esc to step back. Arrow keys move through a lesson. + and - zoom the map.');
  if(k==='reset'){go('journal');setTimeout(()=>$('#player [data-go=reset]')?.click(),120)}});
document.addEventListener('click',e=>{if(!$('#menu').hidden&&!e.target.closest('#menu,[data-h=menu]'))toggleMenu(false)});
async function openKernel(){go('workshop');setTimeout(()=>$('#kernel')?.scrollIntoView({behavior:REDUCED?'auto':'smooth',block:'start'}),120)}

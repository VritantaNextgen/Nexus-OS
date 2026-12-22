/* ---------- boot ---------- */
function renderAll(){renderHud();renderToday();renderDock();renderStats();renderWorkshop();renderKernel();renderPapers();renderLibrary();renderHeat();renderReview();renderGates();renderAchievements();applyRoute()}
function seedReviews(){if(S.seeded||!QB.length)return;['os.threads','sec.crypto','auto.data'].forEach(id=>{const q=qPractice(id)[0];if(q){S.box[q.id]=1;S.due[q.id]=today()}});S.seeded=true;saveLocal()}
async function loadFiles(){
  const get=async u=>{const r=await fetch(u);if(!r.ok)throw new Error(u);return r.json()};
  Promise.all([get('data/qbank.json'),get('data/mocks.json').catch(()=>null)]).then(([a,m])=>{
    MOCKS=m&&Array.isArray(m.exams)&&m.exams.length===7&&m.exams.every(e=>e&&Array.isArray(e.qids))?m:null;HOLD=new Set(MOCKS?MOCKS.exams.flatMap(e=>e.qids):[]);QB=Array.isArray(a)?a.filter(q=>q&&NODE[q.subtopic]&&Array.isArray(q.options)&&q.options.length===4):[];QIX=Object.fromEntries(QB.map(q=>[q.id,q]));QSTATE='ready';seedReviews();typeof readerData==='function'&&readerData();
    renderStats();renderHud();renderToday();renderDock();renderDetail();renderReview();renderGates()}).catch(()=>{QSTATE='failed';renderDetail();renderReview();renderGates()});
  get('data/art-index.json').then(v=>{if(!v||typeof v!=='object'||Array.isArray(v)||!Object.keys(v).length)return;ARTIX=v;applyArtBg();typeof readerData==='function'&&readerData();renderWorkshop();renderGates();if(ROUTE==='skill')renderDetail();if($('#isle')&&$('#isle').innerHTML)renderIsland();if(ROUTE==='sim'&&simCur)renderSimSide(simCur);if(ROUTE==='design'&&typeof dzArtSwap==='function')dzArtSwap();if(ROUTE==='lab'&&typeof renderLabList==='function'&&!$('#labHome').hidden)renderLabList()}).catch(()=>{});
  get('data/guides/index.json').then(v=>{if(Array.isArray(v))GINDEX=v;else if(v&&Array.isArray(v.topics)){GINDEX=v.topics;if(v.skills&&typeof v.skills==='object')PATHIX=v.skills}}).catch(()=>{});
  loadAlgIndex().then(()=>{if(ROUTE==='skill')renderRoom()}).catch(()=>{});
  get('data/library.json').then(v=>{LIB=v;renderLibrary()}).catch(()=>{LIB=false;renderLibrary()});
  get('data/lectures.json').then(v=>{if(Array.isArray(v))v.forEach(e=>{if(e&&NODE[e.node]&&Array.isArray(e.videos))LECT[e.node]=e.videos.filter(x=>x&&safeUrl(x.url))});renderDetail()}).catch(()=>{});
  get('data/reading.json').then(v=>{READ=v&&typeof v==='object'&&v.skills?v:false;renderLibrary();renderDetail()}).catch(()=>{READ=false;renderLibrary();renderDetail()});
  get('data/papers.json').then(v=>{FILEPAPERS=Array.isArray(v)?v:v&&Array.isArray(v.papers)?v.papers:null;FILEDATE=v&&v.updated||'';renderPapers()}).catch(()=>{});
}
const CFG=window.NEXUS_CONFIG||{};
function httpSampler(url){
  const call=async(input,opts,mode)=>{const r=await fetch(url,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({input:String(input).slice(0,6000),mode}),signal:opts&&opts.signal});if(r.status===429)throw{code:'rate_limited'};if(!r.ok)throw{code:'unavailable'};return r.json()};
  const f=async(input,opts={})=>{const j=await call(input,opts,'text');const text=String(j.text||'');opts.onText&&opts.onText({text,delta:text});return{text,truncated:!!j.truncated}};
  f.json=async(input,opts={})=>{const j=await call(input,opts,'json');return j.json};
  return f;
}
async function connect(){
  const use=window.claude&&window.claude.use;
  if(!use){FEEDSTATE=CFG.site?'site':'none';renderPapers();tutorUI();if(CFG.tutorEndpoint)fetch(CFG.tutorEndpoint).then(r=>r.ok?r.json():null).then(j=>{if(j&&j.ready){SMP=httpSampler(CFG.tutorEndpoint);tutorUI()}}).catch(()=>{});return}
  const get=n=>window.claude.use(n).catch(()=>null);
  const [db,user,smp,desk]=await Promise.all([get('db'),get('user'),get('sample'),get('desktop')]);
  SMP=smp||null;tutorUI();
  if(desk&&desk.install){try{const st=await desk.install.state();if(st==='available'||st==='installed')DESK={api:desk,state:st}}catch(e){}}
  if(!db){FEEDSTATE='none';renderPapers();return}
  let heard=false;const tm=setTimeout(()=>{if(!heard){FEEDSTATE='none';renderPapers()}},10000);
  try{db.doc('feed/latest').onSnapshot(s=>{if(!s.metadata.fromCache){heard=true;clearTimeout(tm);FEEDSTATE='ready'}if(s.exists){FEED=s.data()||null}renderPapers()},()=>{heard=true;clearTimeout(tm);FEEDSTATE='none';renderPapers()})}catch(e){FEEDSTATE='none';renderPapers()}
  const uid=user?await user.id().catch(()=>null):null;if(!uid)return;
  try{const ref=db.doc('data/users/'+uid+'/progress'),snap=await ref.get();
    if(snap.exists){let r=null;try{r=JSON.parse(String(snap.data().state||'null'))}catch(e){}if(r&&r.v===1&&r.upd>S.upd){S=r;migrate();saveLocal();curLesson=null;renderAll()}}
    dbRef=ref;SYNC='db';renderStats();if(!snap.exists&&S.upd)flush()}catch(e){}
}
function start(data){
  if(data&&data.v===1)S=data;migrate();checkAch();achReady=true;
  window.claude?.hot?.snapshot?.(()=>S);
  lastLyt=layoutFor();drawWorld();renderToday();setCam(camHome());worldRO.observe(svgMap);
  renderAll();loadFiles();connect();
  // the first-run welcome note appears a tick after boot: frame the islands around it, and again once it closes
  setTimeout(()=>{if(ROUTE==='atlas')flyTo(camHome(),600)},40);
  document.addEventListener('click',e=>{if(e.target.closest('[data-wl=close]'))setTimeout(()=>{if(ROUTE==='atlas')flyTo(camHome(),500)},0)});
  if(CFG.site&&'serviceWorker' in navigator&&(location.protocol==='https:'||location.hostname==='localhost'))navigator.serviceWorker.register('sw.js').catch(()=>{});
}
window.claude?.hot?.ready?window.claude.hot.ready(start):start(window.claude?.hot?.data??null);

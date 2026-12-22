// CURR and the scheduling engine are inlined just above this module by the build
const D=CURR.domains,N=CURR.nodes,SIM=Object.fromEntries(CURR.sims.map(s=>[s.id,s]));
const DOM=Object.fromEntries(D.map(d=>[d.id,d])),NODE=Object.fromEntries(N.map(n=>[n.id,n]));
const byDom=d=>N.filter(n=>n.d===d);
const KIDS={};N.forEach(n=>n.pre.forEach(p=>(KIDS[p]=KIDS[p]||[]).push(n.id)));
const $=s=>document.querySelector(s);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const safeUrl=u=>/^https:\/\//.test(String(u||''))?String(u):null;
const hx=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16));
const mix=(a,b,t)=>{const x=hx(a),y=hx(b);return'#'+x.map((v,i)=>Math.round(v+(y[i]-v)*t).toString(16).padStart(2,'0')).join('')};
const lum=h=>{const c=hx(h).map(v=>{v/=255;return v<=.03928?v/12.92:((v+.055)/1.055)**2.4});return .2126*c[0]+.7152*c[1]+.0722*c[2]};
const onCol=h=>lum(h)>.22?'#2b2420':'#ffffff';
const pad=n=>String(n).padStart(2,'0');
const ymd=d=>d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());
const today=()=>ymd(new Date());
const addDays=(s,k)=>{const p=s.split('-').map(Number);return ymd(new Date(p[0],p[1]-1,p[2]+k))};
const nice=s=>{const p=String(s||'').split('-').map(Number);if(p.length<3||!p[0])return String(s||'');return new Date(p[0],p[1]-1,p[2]).toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric'})};
const fmt=n=>Math.round(n).toLocaleString('en-US');
const rng=seed=>{let s=seed%2147483647||1;return()=>(s=s*16807%2147483647)/2147483647};
const LV=['Not started','Seen','Practised','Proficient','Mastered'];
const SHORT={prog:'Programming',dsa:'Algorithms',db:'Databases',os:'OS',net:'Networks',sec:'Security',swe:'Software',auto:'Automation'};

/* ---------- state ---------- */
const SAMPLE_LV={'prog.types':4,'prog.control':4,'prog.pointers':3,'prog.heap':2,'prog.oop':3,'dsa.complexity':3,'dsa.linear':2,'db.model':4,'db.algebra':2,'os.process':3,'os.sched':2,'os.threads':1,'net.layers':3,'net.addressing':2,'net.cpu':2,'sec.principles':3,'sec.crypto':1,'swe.sdlc':3,'swe.web':2,'auto.scripting':3,'auto.data':1};
const W0=[{id:'P1',arr:0,burst:8,pri:3},{id:'P2',arr:1,burst:4,pri:1},{id:'P3',arr:2,burst:9,pri:4},{id:'P4',arr:3,burst:5,pri:2},{id:'P5',arr:4,burst:2,pri:5}];
function fresh(sample){const pts={};N.forEach(n=>pts[n.id]=sample?(SAMPLE_LV[n.id]||0)*2:0);return{v:1,sample,pts,xp:sample?2120:0,streak:sample?6:0,last:sample?addDays(today(),-1):'',seen:{},box:{},due:{},won:{},exams:{},exlive:null,guide:{},lab:{},design:{read:{},drill:{},cases:{}},story:{},hi:0,lessons:{},notes:{},cnt:{answers:0,tutor:0,sweeps:0,videos:0,simwins:0,runs:0},sims:{},code:{},day:{date:'',lessons:0,answers:0,reviews:0,play0:-1,rv:0},ach:{},broke:{},seeded:!sample,sel:'os',node:'os.sched',k:{algo:'SRTF',q:3,mode:'sandbox',c:0,procs:W0.map(p=>({...p}))},path:{track:'full',weeks:16,solved:{},proj:{}},tests:{},tlive:null,reader:{pos:{},last:''},upd:0}}
const KEY='nexus-paper-world-v1';
let S=null;try{S=JSON.parse(localStorage.getItem(KEY)||'null')}catch(e){S=null}
if(!S||S.v!==1)S=fresh(false); // a new learner starts with a clean world
migrate();
// repairs any saved state (old, partial, hand-edited or synced from an older version) to the shape fresh() makes
function migrate(){const f=fresh(false);if(!S||typeof S!=='object'||Array.isArray(S))S=f;
  for(const k in f){const a=S[k],b=f[k];if(a===undefined||a===null||typeof a!==typeof b||Array.isArray(a)!==Array.isArray(b))S[k]=b}
  N.forEach(n=>{const v=+S.pts[n.id];S.pts[n.id]=isFinite(v)?Math.max(0,Math.min(8,Math.round(v))):0});
  ['xp','streak','upd'].forEach(k=>{if(!isFinite(S[k])||S[k]<0)S[k]=0});
  ['answers','tutor','sweeps','videos','simwins','runs'].forEach(k=>{if(typeof S.cnt[k]!=='number'||!isFinite(S.cnt[k]))S.cnt[k]=0});
  for(const id in S.code){const c=S.code[id];if(!c||typeof c!=='object')delete S.code[id];else for(const l in c)if(typeof c[l]!=='string')delete c[l]}
  for(const id in S.sims){const r=S.sims[id];if(!r||typeof r!=='object'||typeof r.won!=='object'||typeof r.best!=='object'||!r.won||!r.best)delete S.sims[id]}
  ['date','lessons','answers','reviews','play0','rv'].forEach(k=>{if(typeof S.day[k]!==typeof f.day[k])S.day[k]=f.day[k]});
  {const x=S.exlive;if(x&&!(typeof x==='object'&&Number.isInteger(x.k)&&x.k>=0&&x.k<7&&Array.isArray(x.ids)&&Array.isArray(x.ans)&&Array.isArray(x.flag)&&x.ids.length&&x.ids.length===x.ans.length&&x.ids.length===x.flag.length&&x.ids.every(i=>typeof i==='string')&&x.ans.every(a=>Number.isInteger(a)&&a>=-1&&a<=3)&&isFinite(x.end)))S.exlive=null;else if(x){x.flag=x.flag.map(Boolean);x.i=Number.isInteger(x.i)&&x.i>=0&&x.i<x.ids.length?x.i:0}}
  for(const k in S.lab){if(S.lab[k]!==1)delete S.lab[k]}
  {const z=S.design;['read','drill','cases'].forEach(k=>{if(!z[k]||typeof z[k]!=='object'||Array.isArray(z[k]))z[k]={};for(const i in z[k])if(z[k][i]!==1&&!(k==='drill'&&z[k][i]===0))delete z[k][i]})}
  for(const k in S.story){const r=S.story[k];if(!DOM[k]||!r||typeof r!=='object'||Array.isArray(r)||!Number.isInteger(r.p)||r.p<0||r.p>40)delete S.story[k];else r.done=r.done?1:0}S.hi=S.hi?1:0;
  for(const k in S.guide){if(!NODE[k]||!Array.isArray(S.guide[k]))delete S.guide[k];else S.guide[k]=[...new Set(S.guide[k].filter(x=>typeof x==='string'))]}
  if(!DOM[S.sel])S.sel=f.sel;if(!NODE[S.node])S.node=f.node;
  const k=S.k,okP=p=>p&&typeof p.id==='string'&&[p.arr,p.burst,p.pri].every(x=>Number.isInteger(x)&&x>=0&&x<100)&&p.burst>0;
  if(!Array.isArray(k.procs)||!k.procs.length||k.procs.length>8||!k.procs.every(okP))k.procs=f.k.procs;
  if(!['FCFS','SJF','SRTF','RR','Priority'].includes(k.algo))k.algo=f.k.algo;
  if(!Number.isInteger(k.q)||k.q<1||k.q>20)k.q=f.k.q;if(!['sandbox','challenge'].includes(k.mode))k.mode=f.k.mode;if(!Number.isInteger(k.c)||k.c<0)k.c=0;
  {const p=S.path;if(!['full','placement','design'].includes(p.track))p.track='full';if(![8,16,24].includes(p.weeks))p.weeks=16;['solved','proj'].forEach(k=>{if(!p[k]||typeof p[k]!=='object'||Array.isArray(p[k]))p[k]={};for(const i in p[k])if(p[k][i]!==1)delete p[k][i]})} // study path (48-path.js)
  if(typeof readerMigrate==='function')readerMigrate(); // the book reader's saved places (41-reader.js)
  if(typeof testsMigrate==='function')testsMigrate(); // test papers' results and the paper in progress (49-tests.js)
  for(const id in S.due)if(typeof S.due[id]!=='string')delete S.due[id];
  for(const id in S.box)if(!Number.isInteger(S.box[id])||S.box[id]<1||S.box[id]>5)delete S.box[id]}
/* today's path: play0 is the play count when the day began (-1 = not taken yet), rv = reviews were due at some point today */
const playCount=()=>Object.keys(S.lab||{}).length+(S.cnt.simwins||0)+Object.keys(S.won||{}).length;
function dayLog(){const t=today();if(S.day.date!==t)S.day={date:t,lessons:0,answers:0,reviews:0,play0:-1,rv:0};if(!(S.day.play0>=0))S.day.play0=playCount();return S.day}
const level=id=>Math.min(4,Math.floor((S.pts[id]||0)/2));
const locked=id=>NODE[id].pre.some(p=>level(p)<2);
const domPct=d=>byDom(d).reduce((s,n)=>s+level(n.id),0)/32;
const allPct=()=>N.reduce((s,n)=>s+level(n.id),0)/(N.length*4);
const streakNow=()=>S.last===today()||S.last===addDays(today(),-1)?S.streak:0;
const dueIds=()=>Object.keys(S.due).filter(id=>S.due[id]<=today()&&QIX[id]);
let dbRef=null,writing=false,again=false,wT=0,SYNC='local';
function saveLocal(){try{localStorage.setItem(KEY,JSON.stringify(S))}catch(e){}}
function save(){S.upd=Date.now();checkAch();saveLocal();if(dbRef){clearTimeout(wT);wT=setTimeout(flush,1200)}}
async function flush(){if(!dbRef)return;if(writing){again=true;return}writing=true;try{await dbRef.set({state:JSON.stringify(S)})}catch(e){if(e&&e.code==='invalid_argument'){dbRef=null;SYNC='local';renderStats()}}writing=false;if(again){again=false;flush()}}
function touchStreak(){const t=today();if(S.last===t)return;S.streak=S.last===addDays(t,-1)?S.streak+1:1;S.last=t}

/* ---------- data files ---------- */
let READ=null,FILEDATE='',LECT={},QB=[],QIX={},QSTATE='loading',LIB=null,FILEPAPERS=null,FEED=null,FEEDSTATE='connecting',SMP=null;
let MOCKS=null,HOLD=new Set(),ARTIX={};
/* OpenArt images (data/art-index.json, built from site/assets/art/). Every place that shows one keeps its SVG when the image is missing. */
const artImg=(id,cls='',alt)=>{const a=ARTIX[id];return a&&a.s?`<img class="art ${cls}" draggable="false" src="${esc(a.s)}" alt="${esc(alt??a.a??'')}" loading="lazy" decoding="async">`:''};
const artOr=(id,fb,cls,alt)=>ARTIX[id]?artImg(id,cls,alt):fb;
function applyArtBg(){const r=document.documentElement.style,m=$('#map'),u=id=>ARTIX[id]&&ARTIX[id].s?`url("${ARTIX[id].s}")`:'';
  if(u('bg-sky'))r.setProperty('--art-sky-l',u('bg-sky'));if(u('bg-night'))r.setProperty('--art-sky-d',u('bg-night'));
  if(m)m.classList.toggle('art-bg',!!(u('bg-sky')&&u('bg-night')))}
document.addEventListener('error',e=>{const t=e.target;if(t&&t.classList&&t.classList.contains('art'))t.hidden=true},true);
const qFor=id=>QB.filter(q=>q.subtopic===id);
/* questions in a mock exam are held out of practice, so every exam is unseen the first time */
const qPractice=id=>qFor(id).filter(q=>!HOLD.has(q.id));

const slugOf=id=>id.replace(/[._]/g,'-');
const SIMDEF=Object.fromEntries((CURR.sims||[]).map(s=>[s.id,s]));
const SLUG2=Object.fromEntries(N.map(n=>[slugOf(n.id),n.id]));
/* theme: 'system' follows the device, 'light' and 'dark' pin it (set from the menu, kept on this device) */
const THEMES=['system','light','dark'];
const themeNow=()=>{let t='system';try{t=localStorage.getItem('nexus-theme')||'system'}catch(e){}return THEMES.includes(t)?t:'system'};
function applyTheme(t){const r=document.documentElement;if(t==='light'||t==='dark')r.dataset.theme=t;else delete r.dataset.theme}
applyTheme(themeNow());
const REDUCED=matchMedia('(prefers-reduced-motion: reduce)').matches;

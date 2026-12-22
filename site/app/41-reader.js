/* ---------- Book reader: a chapter (or a whole island) as a full-screen book ----------
   Routes #read-<skill slug>, #read-<skill slug>-<topic id>, #read-island-<d>. The reader lies over whatever view was
   open. Content comes from the guide renderers (42-guide.js: gTopicParts, guruBody, md); no content of its own.
   Two layouts: "pages" (CSS columns, one section at a time, other sections measured in the background for page
   numbers) and "scroll" (one column, sections filled lazily). Saved place: S.reader = {pos:{book:{s,t,k,b,f}},last}
   where book is a skill id or "island:<d>", b the index of the first block in view and f how far into it.
   Settings (size, spacing, font, paper, focus line, layout) stay on this device. */
let RD=null,RDBACK=null;
const RDKEY='nexus-reader';
const RDSIZE=[15,16.5,18,20,23],RDLH=[1.45,1.65,1.9];
const RDICON={
  book:'<path d="M3 5c3-1.5 6-1.5 9 1 3-2.5 6-2.5 9-1v13c-3-1.5-6-1.5-9 1-3-2.5-6-2.5-9-1zM12 6v13" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/>',
  close:'<path d="M6 6l12 12M18 6L6 18" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/>',
  list:'<path d="M9 6h11M9 12h11M9 18h11M4 6h.5M4 12h.5M4 18h.5" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/>',
  prevt:'<path d="M17 6l-7 6 7 6M7 6v12" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>',
  nextt:'<path d="M7 6l7 6-7 6M17 6v12" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>',
  prev:'<path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>',
  next:'<path d="M9 5l7 7-7 7" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>',
  pages:'<path d="M3 5h8v14H3zM13 5h8v14h-8z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/>',
  scroll:'<path d="M5 3h14v18H5zM9 8h6M9 12h6M9 16h6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>',
  full:'<path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>',
  aa:'<path d="M2 18L7 6l5 12M4 14h6M14 18l4-9 4 9M15.5 15h5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>'};
const rdIc=k=>`<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">${RDICON[k]}</svg>`;

/* ---------- saved places and settings ---------- */
function readerMigrate(){ // called from 00-core's migrate(): use nothing declared in this file
  let r=S.reader;if(!r||typeof r!=='object'||Array.isArray(r))r=S.reader={};
  if(!r.pos||typeof r.pos!=='object'||Array.isArray(r.pos))r.pos={};
  const okKey=k=>!!NODE[k]||(k.startsWith('island:')&&!!DOM[k.slice(7)]);
  for(const k in r.pos){const p=r.pos[k];
    if(!okKey(k)||!p||typeof p!=='object'||!NODE[p.s]||!['cover','toc','topic','end'].includes(p.k)||!(p.t===null||typeof p.t==='string')||!Number.isInteger(p.b)||p.b<0||p.b>20000||!(p.f>=0&&p.f<=1))delete r.pos[k]}
  if(typeof r.last!=='string'||!Object.prototype.hasOwnProperty.call(r.pos,r.last))r.last=''}
const rdSaved=key=>(S.reader&&S.reader.pos&&S.reader.pos[key])||null;
function rdPrefs(){let p={};try{p=JSON.parse(localStorage.getItem(RDKEY)||'{}')||{}}catch(e){}
  return{size:[0,1,2,3,4].includes(p.size)?p.size:1,lh:[0,1,2].includes(p.lh)?p.lh:1,font:p.font==='sans'?'sans':'serif',
    theme:['paper','sepia','night'].includes(p.theme)?p.theme:null,focus:p.focus===1?1:0,layout:['pages','scroll'].includes(p.layout)?p.layout:null}}
function rdSetPref(k,v){const p=rdPrefs();p[k]=v;try{localStorage.setItem(RDKEY,JSON.stringify(p))}catch(e){}if(RD)RD.p=p}
const rdDark=()=>{const t=document.documentElement.dataset.theme;return t?t==='dark':matchMedia('(prefers-color-scheme: dark)').matches};
const rdTheme=()=>RD.p.theme||(rdDark()?'night':'paper');/* Paper follows the paper world, which is dark at night */
const rdLayout=()=>RD.p.layout||(innerWidth>=900?'pages':'scroll');

/* ---------- entry points ---------- */
function readerButton(n){const sv=rdSaved(n.id);
  return`<p class="rd-entry"><a class="btn" href="#read-${slugOf(n.id)}">${rdIc('book')}${sv?'Continue reading':'Read as a book'}</a><span class="muted small">Full screen, one topic after another.</span></p>`}
function readerChip(){const k=S.reader&&S.reader.last;if(!k||!rdSaved(k))return'';
  const isl=k.startsWith('island:'),name=isl?DOM[k.slice(7)].name+' island':NODE[k].s;
  return`<a class="btn ghost rd-cont" href="#read-${isl?'island-'+k.slice(7):slugOf(k)}" aria-label="Continue reading: ${esc(name)}">${rdIc('book')}<span>Continue reading: ${esc(name)}</span></a>`}
function readerPalItems(items){N.forEach(n=>items.push({k:'Book',t:`Read ${n.s} as a book`,s:`${DOM[n.d].name}: the whole chapter, full screen`,r:'read-'+slugOf(n.id),c:DOM[n.d].color,x:n.t}))}

/* ---------- routing ---------- */
function readerParse(h){
  if(!h.startsWith('read-'))return null;const x=h.slice(5);let m;
  if((m=/^island-([a-z]+)$/.exec(x))&&DOM[m[1]])return{v:'read',d:m[1],key:'island:'+m[1]};
  if(SLUG2[x])return{v:'read',id:SLUG2[x],key:SLUG2[x]};
  const sl=Object.keys(SLUG2).filter(s=>x.startsWith(s+'-')).sort((a,b)=>b.length-a.length)[0];
  return sl?{v:'read',id:SLUG2[sl],key:SLUG2[sl],tid:x.slice(sl.length+1)}:null}
/* called first by applyRoute; true = the reader took this route */
function readerRoute(r){
  if(r.v!=='read'){RDBACK=location.hash;if(RD)rdClose();return false}
  rdOpen(r);return true}
function rdOpen(r){
  if(RD&&RD.key===r.key&&RD.ready){if(r.tid){const i=rdFind(r.id,r.tid);if(i>=0)rdGo(i,{focus:true});rdCleanHash()}return}
  const first=!RD;
  if(first){const root=document.createElement('div');root.id='reader';root.tabIndex=-1;root.setAttribute('role','dialog');root.setAttribute('aria-modal','true');root.setAttribute('aria-label','Book reader');
    const opener=document.activeElement;document.body.appendChild(root);document.body.classList.add('reading');
    const inerted=[...document.body.children].filter(e=>e!==root&&!e.inert&&!/^(SCRIPT|DIALOG)$/.test(e.tagName)&&e.id!=='toasts'&&e.id!=='rdPrint');inerted.forEach(e=>e.inert=true);
    RD={root,opener,inerted};rdBind(root)}
  else{rdSaveNow();clearTimeout(RD.tm);clearTimeout(RD.fillT)}
  const me=RD;Object.assign(RD,{key:r.key,id:r.id||null,d:r.d||NODE[r.id].d,ready:false,secs:[],i:0,spread:0,counts:[],p:rdPrefs(),want:r.tid||null});
  me.root.innerHTML=`<div class="rd-wait"><p role="status">Opening the book…</p><button type="button" class="btn ghost" data-rd="close">Close</button></div>`;
  rdPaint();me.root.focus({preventScroll:true});
  const key=r.key;
  Promise.all([loadGuide(me.d),loadGuru(me.d).catch(()=>false)]).then(([g])=>{if(RD!==me||me.key!==key)return;rdBuild(g)})
  .catch(()=>{if(RD===me&&me.key===key)me.root.innerHTML=`<div class="rd-wait"><p>The book didn’t load. Check your connection, then try again.</p><button type="button" class="btn ghost" data-rd="close">Close</button></div>`})}
function rdClose(){
  if(!RD)return;rdSaveNow();clearTimeout(RD.tm);clearTimeout(RD.fillT);clearTimeout(RD.barT);
  if(rdFsEl())rdExitFs();
  RD.root.remove();document.body.classList.remove('reading');RD.inerted.forEach(e=>e.inert=false);
  const o=RD.opener;RD=null;renderToday();
  if(o&&o.isConnected&&o!==document.body)setTimeout(()=>o.focus&&o.focus({preventScroll:true}),0)}
function rdLeave(){ // the close button and Esc: full screen first, then the reader
  if(rdFsEl()){rdExitFs();return}
  const back=RDBACK&&RDBACK!=='#'&&!RDBACK.startsWith('#read-')?RDBACK.slice(1):RD.id?'skill-'+slugOf(RD.id):'island-'+RD.d;go(back)}
function rdCleanHash(){const h='#read-'+(RD.id?slugOf(RD.id):'island-'+RD.d);if(location.hash!==h&&location.hash.startsWith('#read-'))history.replaceState(history.state,'',h)}

/* ---------- the book: a list of sections ---------- */
function rdBuild(g){
  const sids=RD.id?[RD.id]:CURR.path.order.filter(id=>NODE[id].d===RD.d);
  const secs=[{kind:'cover',sid:sids[0]},{kind:'toc',sid:sids[0]}];
  sids.forEach(sid=>{const T=g&&g[sid]&&Array.isArray(g[sid].topics)?g[sid].topics:[];if(!T.length)return;
    T.forEach((t,k)=>secs.push({kind:'topic',sid,t,k,N:T.length}));secs.push({kind:'end',sid})});
  if(secs.length<3){RD.root.innerHTML=`<div class="rd-wait"><p>This chapter has not been written yet.</p><button type="button" class="btn ghost" data-rd="close">Close</button></div>`;return}
  RD.secs=secs;RD.sids=sids.filter(s=>secs.some(x=>x.sid===s&&x.kind==='topic'));RD.counts=[];RD.ready=true;
  rdShell();
  const sv=rdSaved(RD.key);let pos=null;
  if(RD.want){const i=rdFind(RD.id,RD.want);if(i>=0)pos={i,b:0,f:0}}
  if(!pos&&sv){const i=secs.findIndex(s=>s.sid===sv.s&&s.kind===sv.k&&(sv.k!=='topic'||s.t.id===sv.t));if(i>=0)pos={i,b:sv.b,f:sv.f}}
  RD.want=null;rdCleanHash();
  rdLayoutNow(pos||{i:0,b:0,f:0},true)}
const rdFind=(sid,tid)=>RD.secs.findIndex(s=>s.kind==='topic'&&s.sid===sid&&s.t.id===tid);
/* words read for a topic: its text plus its Guru's path without the code, so the time shown is the time it takes */
const rdWords=(t,sid)=>{const g=guruOf(sid,t.id);return String(t.body||'').split(/\s+/).length+80+(g?JSON.stringify(g,(k,v)=>k==='code'?undefined:v).split(/\s+/).length:0)};
const rdDur=m=>m<100?m+' min':(m/60).toFixed(1).replace('.0','')+' hours';
function rdMins(sid){return Math.max(1,Math.round(RD.secs.filter(s=>s.kind==='topic'&&s.sid===sid).reduce((a,s)=>a+rdWords(s.t,s.sid),0)/200))}
function rdLevel(sid){const p=typeof pathInfo==='function'?pathInfo(sid):null;return p&&p.level||''}
function rdArt(){const s=RD.secs[0].sid;const id=RD.id?['concept-'+slugOf(s),'story-'+RD.d+'-1','banner-'+RD.d]:['story-'+RD.d+'-1','banner-'+RD.d];
  const a=id.find(x=>ARTIX[x]);return a?artImg(a,'rd-art').replace('loading="lazy"','loading="eager"'):''}
function rdTocList(){
  return RD.sids.map(sid=>{const rd=gRead(sid),items=RD.secs.map((s,i)=>[s,i]).filter(([s])=>s.sid===sid&&s.kind==='topic');
    return`${RD.id?'':`<h3>${esc(NODE[sid].t)}</h3>`}<ol class="rd-tl">${items.map(([s,i])=>`<li><button type="button" data-rd="jump" data-i="${i}"${i===RD.i?' aria-current="true"':''}><span class="gn">${s.k+1}</span><span class="rd-tt">${esc(s.t.title)}</span><span class="rd-tick">${rd.includes(s.t.id)?'<span aria-label="read">✓</span>':''}</span></button></li>`).join('')}</ol>`}).join('')}
function rdSecHtml(i,pr){
  const s=RD.secs[i],n=NODE[s.sid],d=DOM[n.d],suf='-r'+i;
  if(s.kind==='cover'){const isl=!RD.id,topics=RD.secs.filter(x=>x.kind==='topic'),mins=RD.sids.reduce((a,x)=>a+rdMins(x),0);
    return`<div class="rd-cover"><p class="rd-kick">${isl?'The whole island':esc(d.name)+' island'}</p><h2 tabindex="-1">${esc(isl?d.name:n.t)}</h2>${rdArt()}
<p class="rd-facts">${isl?`${RD.sids.length} chapters`:`Level: ${esc(rdLevel(n.id)||'Core')}`} · ${topics.length} topics · about ${rdDur(mins)} of reading</p>${pr?'':'<p><button type="button" class="btn" data-rd="nextt">Start reading</button></p>'}</div>`}
  if(s.kind==='toc')return`<div class="rd-toc"><h2 tabindex="-1">Contents</h2>${rdTocList()}</div>`;
  if(s.kind==='end'){const T=RD.secs.filter(x=>x.sid===s.sid&&x.kind==='topic'),o=CURR.path.order;
    const next=RD.id?o[o.indexOf(s.sid)+1]:RD.sids[RD.sids.indexOf(s.sid)+1],hasQ=qPractice(s.sid).length>0&&typeof testsOpen==='function';
    return`<div class="rd-endpage"><p class="rd-kick">End of the chapter</p><h2 tabindex="-1">${esc(n.t)}: in short</h2><ul class="rd-sums">${T.map(x=>`<li><b>${esc(x.t.title)}.</b> ${mdInline(x.t.summary||'')}</li>`).join('')}</ul>
${pr?'':`<div class="acts">${hasQ?`<button type="button" class="btn" data-rd="test" data-sid="${s.sid}">Take the skill test</button>`:''}${next?RD.id?`<a class="btn ghost" href="#read-${slugOf(next)}">Next chapter: ${esc(NODE[next].s)}</a>`:`<button type="button" class="btn ghost" data-rd="jump" data-i="${RD.secs.findIndex(x=>x.sid===next&&x.kind==='topic')}">Next chapter: ${esc(NODE[next].s)}</button>`:''}<a class="btn ghost" href="#skill-${slugOf(s.sid)}">Back to the skill room</a></div>`}</div>`}
  const t=s.t,gu=guruOf(s.sid,t.id);
  return`<header class="rd-th"><p class="rd-kick">${RD.id?'':esc(n.s)+' · '}Topic ${s.k+1} of ${s.N} · ${GLV[t.level]||'Core'}</p><h2 tabindex="-1">${esc(t.title)}</h2></header>
<div class="gbody rd-body">${gTopicParts(n,t,'rd'+i)}</div><div class="rd-end" aria-hidden="true"></div>${gu?`<section class="rd-guru gurub" data-i="${i}" aria-label="Guru’s path: ${esc(t.title)}"><p class="rd-kick">Go deeper</p><h3>Guru’s path</h3>${guruBody(n,t.id,gu,pr,{all:true,suf:pr?suf+'p':suf})}</section>`:''}`}
const rdSecEl=(i,pr)=>`<section class="rd-sec rd-${RD.secs[i].kind}-sec" data-i="${i}" style="--dc:${DOM[NODE[RD.secs[i].sid].d].color}">${rdSecHtml(i,pr)}</section>`;

/* ---------- the frame ---------- */
const rdBtn=(k,label,icon,extra='')=>`<button type="button" class="rd-ib" data-rd="${k}" aria-label="${label}" title="${label}"${extra}>${rdIc(icon)}</button>`;
function rdShell(){
  const fs=!!(RD.root.requestFullscreen||RD.root.webkitRequestFullscreen);
  RD.root.innerHTML=`<div class="rd-top" role="toolbar" aria-label="Reader">${rdBtn('close','Close the book','close')}${rdBtn('toc','Contents','list',' aria-expanded="false"')}${rdBtn('prevt','Previous topic','prevt')}${rdBtn('nextt','Next topic','nextt')}<span class="rd-title"></span>${rdBtn('layout','Switch layout','pages')}${rdBtn('aa','Reading settings (Aa)','aa',' aria-expanded="false"')}${fs?rdBtn('fs','Full screen','full',' aria-pressed="false"'):''}</div>
<div class="rd-main"></div>
<div class="rd-bot">${rdBtn('prev','Previous page','prev')}<div class="rd-stat"><span class="rd-where"></span><span class="rd-pno"></span></div>${rdBtn('next','Next page','next')}<div class="rd-bar" aria-hidden="true"><i></i></div></div>
<div class="rd-panel rd-tocp" role="group" aria-label="Contents" hidden></div>
<div class="rd-panel rd-aap" role="group" aria-label="Reading settings" hidden></div>
<div class="rd-lab" role="group" aria-label="Try it yourself" hidden></div>
<p class="sr-only" aria-live="polite" id="rdSay"></p>`}
function rdPaint(){ // apply the settings to the root
  const r=RD.root,p=RD.p;r.dataset.paper=rdTheme();r.dataset.font=p.font;r.dataset.focus=p.focus?'on':'off';r.dataset.layout=rdLayout();
  r.style.setProperty('--rd-size',RDSIZE[p.size]+'px');r.style.setProperty('--rd-lh',RDLH[p.lh])}
function rdAaHtml(){const p=RD.p,th=rdTheme(),ly=rdLayout();
  const seg=(label,k,opts,cur)=>`<div class="rd-row" role="group" aria-label="${label}"><span>${label}</span>${opts.map(([v,l,al])=>`<button type="button" class="pill" data-rd="set" data-k="${k}" data-v="${v}" aria-pressed="${String(v)===String(cur)}"${al?` aria-label="${al}"`:''}>${l}</button>`).join('')}</div>`;
  return seg('Size','size',[0,1,2,3,4].map(i=>[i,`<span style="font-size:${12+i*2}px">A</span>`,`Text size ${i+1} of 5`]),p.size)
  +seg('Spacing','lh',[[0,'Tight'],[1,'Normal'],[2,'Open']],p.lh)+seg('Font','font',[['serif','Serif'],['sans','Sans']],p.font)
  +seg('Paper','theme',[['paper','Paper'],['sepia','Sepia'],['night','Night']],th)+seg('Layout','layout',[['pages','Pages'],['scroll','Scroll']],ly)
  +seg('Focus line','focus',[[0,'Off'],[1,'On']],p.focus)
  +`<div class="rd-row"><button type="button" class="btn sm ghost" data-rd="print">Print this chapter</button></div>`}
function rdPanel(k){ // 'tocp' | 'aap' | null
  ['tocp','aap'].forEach(x=>{const el=RD.root.querySelector('.rd-'+x),b=RD.root.querySelector(`.rd-top [data-rd=${x==='aap'?'aa':'toc'}]`),on=x===k&&el.hidden;
    const was=!el.hidden;el.hidden=!on;b.setAttribute('aria-expanded',String(on));
    if(on){el.innerHTML=x==='aap'?rdAaHtml():`<h2>Contents</h2>${rdTocList()}<p><button type="button" class="btn sm ghost" data-rd="jump" data-i="0">Cover</button> <button type="button" class="btn sm ghost" data-rd="print">Print this chapter</button></p>`;
      (el.querySelector('[aria-current],[aria-pressed=true]')||el.querySelector('button')).focus()}
    else if(was&&k===x)b.focus()});rdBar(true)}
const rdPanelOpen=()=>RD&&RD.ready&&[...RD.root.querySelectorAll('.rd-panel,.rd-lab')].find(e=>!e.hidden);
function rdBar(show){ // the top bar hides while reading
  if(!RD||!RD.ready)return;clearTimeout(RD.barT);RD.root.classList.toggle('rd-bare',!show);
  if(show)RD.barT=setTimeout(()=>{if(!RD)return;const t=RD.root.querySelector('.rd-top');if(!t||rdPanelOpen()||t.matches(':hover')||t.contains(document.activeElement))return rdBar(true);RD.root.classList.add('rd-bare')},3500)}

/* ---------- layout ---------- */
function rdLayoutNow(pos,focus){
  clearTimeout(RD.tm);clearTimeout(RD.fillT);rdPaint();const main=RD.root.querySelector('.rd-main'),ly=rdLayout();RD.ly=ly;RD.counts=[];
  const lb=RD.root.querySelector('[data-rd=layout]');lb.innerHTML=rdIc(ly==='pages'?'scroll':'pages');const ll=ly==='pages'?'Switch to scrolling':'Switch to pages';lb.setAttribute('aria-label',ll);lb.title=ll;
  RD.root.querySelectorAll('.rd-bot .rd-ib').forEach(b=>{const l=(b.dataset.rd==='prev'?'Previous ':'Next ')+(ly==='pages'?'page':'topic');b.setAttribute('aria-label',l);b.title=l});
  RD.w=innerWidth;RD.h=RD.root.clientHeight;RD.lineTop=64;RD.shown=null;RD.lastY=null;
  if(ly==='pages'){main.innerHTML='<div class="rd-view"><div class="rd-flow"></div></div>';rdShowPage(pos.i,pos,focus)}
  else{main.innerHTML=`<div class="rd-scroll" tabindex="-1">${RD.secs.map((s,i)=>`<section class="rd-sec rd-${s.kind}-sec" data-i="${i}" style="--dc:${DOM[NODE[s.sid].d].color}"></section>`).join('')}</div>`;
    const sc=main.firstChild;sc.addEventListener('scroll',rdOnScroll,{passive:true});RD.i=pos.i;
    [pos.i-1,pos.i,pos.i+1].forEach(rdFill);rdScrollTo(pos,focus);rdFillRest()}
  rdBar(true)}
function rdFill(i){const el=RD.root.querySelector(`.rd-scroll>[data-i="${i}"]`);if(!el||el.childElementCount)return false;
  el.innerHTML=rdSecHtml(i);gFit(el);rdBlocks(el);return true}
/* the other sections arrive in idle slices; the text in view must not move */
function rdFillRest(){const me=RD;RD.fillT=setTimeout(()=>{if(RD!==me||me.ly!=='scroll')return;
  const sc=me.root.querySelector('.rd-scroll'),left=[...sc.children].filter(e=>!e.childElementCount).map(e=>+e.dataset.i).sort((a,b)=>Math.abs(a-me.i)-Math.abs(b-me.i));
  if(!left.length){rdStatus();return}
  const cur=sc.children[me.i],t0=cur.offsetTop;left.slice(0,3).forEach(rdFill);sc.scrollTop+=cur.offsetTop-t0;rdFillRest()},40)}
/* blocks: the units of position and of the focus line */
function rdBlocks(sec){const all=[...sec.querySelectorAll('h2,h3,h5,h6,p,li,pre,dt,dd,table,summary,button.opt,img')];
  const leaf=all.filter(e=>!all.some(o=>o!==e&&e.contains(o)));leaf.forEach(e=>e.classList.add('rd-b'));return leaf}
const rdBlockList=sec=>[...sec.querySelectorAll('.rd-b')];
function rdGeom(i=RD.i){
  const v=RD.root.querySelector('.rd-view'),main=RD.root.querySelector('.rd-main'),mw=main.clientWidth,mh=main.clientHeight;
  const pad=mw<600?16:32,top=mw<600?62:66,two=mw>=880&&mw>mh&&!(RD.secs[i]&&RD.secs[i].kind==='cover'),G=two?64:48,n=two?2:1;
  const col=Math.floor((Math.min(mw-2*pad,two?1120:680)-G*(n-1))/n),W=col*n+G*(n-1),H=Math.max(120,mh-top-10);
  Object.assign(v.style,{width:W+'px',height:H+'px',marginTop:top+'px'});
  RD.g={n,G,col,W,H};rdStyleFlow(v.firstChild)}
function rdStyleFlow(f){const g=RD.g;Object.assign(f.style,{width:g.W+'px',height:g.H+'px',columnCount:g.n,columnGap:g.G+'px'});f.style.setProperty('--ph',g.H+'px')}
const rdColOf=(el,flow)=>{const r=el.getClientRects()[0]||el.getBoundingClientRect();return Math.max(0,Math.floor((r.left-flow.getBoundingClientRect().left+2)/(RD.g.col+RD.g.G)))};
function rdCount(flow){const last=flow.lastElementChild;if(!last||!last.classList.contains('rd-mk'))flow.insertAdjacentHTML('beforeend','<div class="rd-mk" aria-hidden="true"></div>');
  return rdColOf(flow.lastElementChild,flow)+1}
const rdFlow=()=>RD.root.querySelector('.rd-view>.rd-flow');
/* show one section; at = {b} block, {col} column, or {last:true} */
function rdShowPage(i,at,focus){
  const flow=rdFlow();if(!flow)return;const changed=RD.shown!==i||!flow.firstElementChild;
  RD.i=i;RD.shown=i;rdGeom();flow.style.transition='none';
  if(changed){flow.innerHTML=rdSecEl(i);gFit(flow);rdBlocks(flow.firstElementChild);flow.querySelectorAll('img').forEach(im=>im.complete||im.addEventListener('load',()=>rdRecount(),{once:true}))}
  RD.counts[i]=rdCount(flow);
  const bl=rdBlockList(flow);let col=0;
  if(at&&at.last)col=RD.counts[i]-1;else if(at&&at.col!=null)col=at.col;else if(at&&at.b&&bl.length)col=rdColOf(bl[Math.min(at.b,bl.length-1)],flow);
  rdTurnTo(Math.floor(Math.min(col,RD.counts[i]-1)/RD.g.n),false);
  if(focus)rdFocusHead();rdMeasure()}
function rdFocusHead(){const h=RD.root.querySelector(RD.ly==='pages'?'.rd-flow h2':`.rd-scroll>[data-i="${RD.i}"] h2`);h&&h.focus({preventScroll:true})}
function rdTurnTo(sp,anim){
  const flow=rdFlow(),g=RD.g,n=RD.counts[RD.i]||1;RD.spread=Math.max(0,Math.min(sp,Math.ceil(n/g.n)-1));
  flow.style.transition=anim&&!REDUCED?'transform .22s ease':'none';
  flow.style.transform=`translateX(${-RD.spread*g.n*(g.col+g.G)}px)`;
  const first=RD.spread*g.n,bl=rdBlockList(flow),vis=bl.filter(b=>{const c=rdColOf(b,flow);return c>=first&&c<first+g.n});
  let b=vis.length?bl.indexOf(vis[0]):bl.reduce((a,x,k)=>rdColOf(x,flow)<first?k:a,0);RD.at={b,f:0};
  if(RD.p.focus&&!vis.includes(flow.querySelector('.rd-cur')))rdCur(vis.find(x=>x.matches('p:not(.rd-kick),li,pre,table,dd'))||vis[0]||bl[b]);
  const end=flow.querySelector('.rd-end');if(end&&rdColOf(end,flow)<first+g.n)rdMark(RD.i);
  rdStatus();rdSave()}
function rdRecount(keep){if(!RD||!RD.ready||RD.ly!=='pages')return;const flow=rdFlow();if(!flow)return;const bl=rdBlockList(flow);
  RD.counts[RD.i]=rdCount(flow);const col=keep&&keep.isConnected?rdColOf(keep,flow):bl[RD.at.b]?rdColOf(bl[RD.at.b],flow):0;rdTurnTo(Math.floor(col/RD.g.n),false)}
/* page numbers: count the columns of every section, one per slice, in a hidden copy of the page */
function rdMeasure(){clearTimeout(RD.tm);const me=RD,i=RD.secs.findIndex((s,k)=>!RD.counts[k]);if(i<0){rdStatus();return}
  RD.tm=setTimeout(()=>{if(RD!==me||me.ly!=='pages')return;let m=me.root.querySelector('.rd-measure');
    if(!m){const v=me.root.querySelector('.rd-view');m=document.createElement('div');m.className='rd-view rd-measure';m.setAttribute('aria-hidden','true');m.inert=true;m.innerHTML='<div class="rd-flow"></div>';v.parentNode.appendChild(m)}
    m.style.width=me.g.W+'px';m.style.height=me.g.H+'px';const f=m.firstChild;rdStyleFlow(f);
    f.innerHTML=rdSecEl(i);f.querySelectorAll('[id]').forEach(e=>e.removeAttribute('id'));gFit(f);me.counts[i]=rdCount(f);f.innerHTML='';rdStatus();rdMeasure()},30)}
function rdPages(){const c=RD.secs.map((s,i)=>RD.counts[i]),known=c.filter(Boolean),avg=known.reduce((a,b)=>a+b,0)/(known.length||1)||1;
  let before=0,total=0;RD.secs.forEach((s,i)=>{const v=RD.counts[i]||Math.round(avg)||1;if(i<RD.i)before+=v;total+=v});
  return{p:before+RD.spread*RD.g.n+1,total,exact:known.length===RD.secs.length}}

/* ---------- moving ---------- */
function rdGo(i,o={}){ // to a section
  i=Math.max(0,Math.min(RD.secs.length-1,i));
  if(RD.ly==='pages')rdShowPage(i,o.last?{last:true}:{col:0},o.focus);
  else{[i-1,i,i+1].forEach(rdFill);rdScrollTo({i,b:0,f:0},o.focus)}
  rdSay()}
function rdTurn(d){ // one page (pages) or one screenful (scroll)
  if(RD.ly!=='pages'){const sc=RD.root.querySelector('.rd-scroll');sc.scrollBy({top:d*(sc.clientHeight-70),behavior:REDUCED?'auto':'smooth'});return}
  const g=RD.g,last=Math.ceil((RD.counts[RD.i]||1)/g.n)-1;rdBar(false);
  if(d>0&&RD.spread>=last){if(RD.i<RD.secs.length-1)rdGo(RD.i+1,{focus:true});return}
  if(d<0&&RD.spread<=0){if(RD.i>0)rdGo(RD.i-1,{focus:true,last:true});return}
  if(rdFlow().contains(document.activeElement))RD.root.focus({preventScroll:true});
  rdTurnTo(RD.spread+d,true);rdSay()}
function rdSay(){const el=RD.root.querySelector('#rdSay'),s=RD.secs[RD.i],name=s.kind==='topic'?s.t.title:s.kind==='cover'?'Cover':s.kind==='toc'?'Contents':'End of chapter';
  el.textContent=RD.ly==='pages'?`Page ${rdPages().p}. ${name}`:name}
function rdScrollTo(pos,focus){
  const sc=RD.root.querySelector('.rd-scroll'),sec=sc.children[pos.i];RD.i=pos.i;
  RD.lineTop=64;const bl=rdBlockList(sec),b=pos.b||pos.f?bl[Math.min(pos.b,bl.length-1)]:null;
  const top=b?b.getBoundingClientRect().top-sc.getBoundingClientRect().top+sc.scrollTop+pos.f*b.offsetHeight-RD.lineTop:sec.offsetTop-56;/* clear of the top bar */
  RD.quiet=true;sc.scrollTop=Math.max(0,top);RD.quiet=false;
  if(focus)rdFocusHead();else sc.focus({preventScroll:true});
  rdRead()}
function rdOnScroll(){if(!RD||RD.quiet)return;if(RD.raf)return;RD.raf=requestAnimationFrame(()=>{if(!RD){return}RD.raf=0;if(RD.ly!=='scroll')return;
  const sc=RD.root.querySelector('.rd-scroll'),y=sc.scrollTop;if(RD.lastY!=null&&Math.abs(y-RD.lastY)>6)rdBar(y<RD.lastY||y<40);RD.lastY=y;rdRead()})}
/* where the reader is in the scroll layout, and what has been reached */
function rdRead(){
  const sc=RD.root.querySelector('.rd-scroll'),box=sc.getBoundingClientRect(),line=box.top+RD.lineTop,kids=sc.children;
  let i=0;for(let k=0;k<kids.length;k++){if(kids[k].getBoundingClientRect().top<=box.top+box.height*.4)i=k;else break}
  if(sc.scrollTop+sc.clientHeight>=sc.scrollHeight-4)i=Math.max(i,[...kids].reduce((a,k,j)=>k.getBoundingClientRect().top<box.bottom-80?j:a,0));
  RD.i=i;rdFill(i);rdFill(i+1);
  /* position: the first block still showing below the reading line */
  let a=i;while(a>0&&kids[a].getBoundingClientRect().top>line)a--;
  const bl=rdBlockList(kids[a]);let b=bl.findIndex(x=>x.getBoundingClientRect().bottom>line+1);if(b<0)b=Math.max(0,bl.length-1);
  const r=bl[b]&&bl[b].getBoundingClientRect();RD.at={i:a,b,f:r&&r.height?Math.max(0,Math.min(1,(line-r.top)/r.height)):0};
  if(RD.p.focus){const all=[...kids].slice(Math.max(0,i-1),i+2).flatMap(rdBlockList),mid=box.top+box.height*.38;rdCur(all.find(x=>x.getBoundingClientRect().bottom>mid)||all[all.length-1])}
  [i-1,i].forEach(k=>{const e=kids[k]&&kids[k].querySelector('.rd-end');if(e){const t=e.getBoundingClientRect().top;if(t>box.top&&t<=box.bottom)rdMark(k)}});
  rdStatus();rdSave()}
function rdCur(el){RD.root.querySelectorAll('.rd-cur').forEach(x=>x.classList.remove('rd-cur'));el&&el.classList.add('rd-cur')}
function rdMoveCur(d){const scope=RD.ly==='pages'?rdFlow():RD.root.querySelector('.rd-scroll'),all=rdBlockList(scope);if(!all.length)return;
  const k=all.indexOf(scope.querySelector('.rd-cur')),x=all[Math.max(0,Math.min(all.length-1,k+d))];rdCur(x);
  if(RD.ly==='pages'){const sp=Math.floor(rdColOf(x,scope)/RD.g.n);if(sp!==RD.spread){rdTurnTo(sp,true);rdCur(x)}}
  else{const sc=scope,r=x.getBoundingClientRect(),b=sc.getBoundingClientRect();RD.quiet=true;sc.scrollTop+=r.top-b.top-b.height*.38;RD.quiet=false}}
function rdMark(i){const s=RD.secs[i];if(!s||s.kind!=='topic')return;gSetLast(s.sid,s.t.id);if(gRead(s.sid).includes(s.t.id))return;
  markRead(s.sid,s.t.id,true);
  RD.root.querySelectorAll(`[data-rd=jump][data-i="${i}"] .rd-tick`).forEach(e=>e.innerHTML='<span aria-label="read">✓</span>')}
function rdStatus(){
  if(!RD||!RD.ready)return;const s=RD.secs[RD.i],q=c=>RD.root.querySelector(c),n=NODE[s.sid];
  let where;
  if(s.kind==='topic'){const rest=RD.secs.slice(RD.i).filter(x=>x.sid===s.sid&&x.kind==='topic').reduce((a,x)=>a+rdWords(x.t,x.sid),0);where=`Topic ${s.k+1} of ${s.N} · ${rdDur(Math.max(1,Math.round(rest/200)))} left<span class="rd-long"> in chapter</span>`}
  else where=s.kind==='cover'?'Cover':s.kind==='toc'?'Contents':'End of chapter';
  q('.rd-where').innerHTML=where;/* fixed words and numbers only */q('.rd-title').textContent=RD.id?n.t:DOM[RD.d].name+' island';
  let frac;
  if(RD.ly==='pages'){const pg=rdPages();q('.rd-pno').textContent=`p. ${pg.p} of ${pg.exact?'':'about '}${pg.total}`;q('.rd-pno').dataset.exact=pg.exact?'1':'';frac=pg.total>1?Math.min(1,(pg.p-1+(RD.g.n-1))/(pg.total-1)):1}
  else{const sc=q('.rd-scroll'),m=sc.scrollHeight-sc.clientHeight;frac=m>0?sc.scrollTop/m:0;q('.rd-pno').textContent=`${Math.round(frac*100)}%`}
  q('.rd-bar i').style.width=Math.round(100*frac)+'%';
  const atStart=RD.i===0,atEnd=RD.i===RD.secs.length-1;q('[data-rd=prevt]').disabled=atStart;q('[data-rd=nextt]').disabled=atEnd;
  q('.rd-bot [data-rd=prev]').disabled=atStart&&(RD.ly!=='pages'||RD.spread===0);
  q('.rd-bot [data-rd=next]').disabled=atEnd&&(RD.ly!=='pages'||RD.spread>=Math.ceil((RD.counts[RD.i]||1)/RD.g.n)-1)}
/* ---------- saving the place ---------- */
function rdSave(){if(!RD)return;RD.dirty=true;clearTimeout(RD.saveT);RD.saveT=setTimeout(rdSaveNow,500)}
function rdSaveNow(){
  if(!RD||!RD.ready||!RD.dirty||!RD.at)return;RD.dirty=false;clearTimeout(RD.saveT);
  const i=RD.ly==='scroll'?RD.at.i??RD.i:RD.i,s=RD.secs[i];
  if(i===0){delete S.reader.pos[RD.key];if(S.reader.last===RD.key)S.reader.last=''}
  else{S.reader.pos[RD.key]={s:s.sid,t:s.kind==='topic'?s.t.id:null,k:s.kind,b:RD.at.b||0,f:Math.round((RD.at.f||0)*1000)/1000};S.reader.last=RD.key}
  save()}
addEventListener('pagehide',rdSaveNow);

/* ---------- full screen ---------- */
const rdFsEl=()=>document.fullscreenElement||document.webkitFullscreenElement||null;
function rdExitFs(){try{const p=(document.exitFullscreen||document.webkitExitFullscreen).call(document);p&&p.catch&&p.catch(()=>{})}catch(e){}}
function rdFullscreen(){if(rdFsEl()){rdExitFs();return}
  try{const r=RD.root,p=(r.requestFullscreen||r.webkitRequestFullscreen).call(r);p&&p.catch&&p.catch(()=>{})}catch(e){}}
['fullscreenchange','webkitfullscreenchange'].forEach(ev=>document.addEventListener(ev,()=>{const b=RD&&RD.root.querySelector('[data-rd=fs]');if(b){const on=!!rdFsEl();b.setAttribute('aria-pressed',String(on));b.setAttribute('aria-label',on?'Leave full screen':'Full screen')}}));

/* ---------- resize, data arriving ---------- */
function rdRelayout(){if(!RD||!RD.ready||!RD.at)return;const i=RD.ly==='scroll'?RD.at.i??RD.i:RD.i,pos={i,b:RD.at.b,f:RD.at.f};RD.shown=null;rdLayoutNow(pos,false)}
addEventListener('resize',()=>{if(!RD||!RD.ready)return;clearTimeout(RD.rsT);RD.rsT=setTimeout(()=>{if(RD&&RD.ready&&(innerWidth!==RD.w||Math.abs(RD.root.clientHeight-RD.h)>(RD.ly==='pages'?2:160))&&!RD.root.querySelector('.rd-lab:not([hidden])'))rdRelayout()},180)});
/* art or the question bank arrived: redraw the cover and the end pages in place */
function readerData(){if(!RD||!RD.ready)return;RD.secs.forEach((s,i)=>{if(s.kind!=='cover'&&s.kind!=='end')return;
  const el=RD.root.querySelector(`.rd-sec[data-i="${i}"]:not(.rd-measure *)`);if(el&&el.childElementCount&&!el.contains(document.activeElement)){el.innerHTML=rdSecHtml(i);rdBlocks(el);if(RD.ly==='pages')rdRecount()}})}

/* ---------- Try it, print ---------- */
function rdLab(snip){
  const box=RD.root.querySelector('.rd-lab');RD.labFrom=document.activeElement;box.hidden=false;
  box.innerHTML=`<div class="rd-labh"><h2 tabindex="-1">Try it: ${esc(snip.title)}</h2><button type="button" class="btn sm ghost" data-rd="labx">Close</button></div><div class="rd-labhost"><p class="empty">Loading the playground…</p></div>`;
  box.querySelector('h2').focus();const host=box.querySelector('.rd-labhost');
  loadPlay(snip.lang).then(()=>{if(!host.isConnected)return;host.innerHTML='';NXPlay.mount(host,{snippet:snip,saved:{},onSave:()=>{},onRun:(l,ok)=>{if(ok){S.cnt.runs++;save()}}})}).catch(()=>{if(host.isConnected)host.innerHTML='<p class="empty">The playground didn’t load.</p>'})}
function rdLabClose(){const box=RD.root.querySelector('.rd-lab');box.hidden=true;box.innerHTML='';const f=RD.labFrom;(f&&f.isConnected?f:RD.root).focus({preventScroll:true})}
function rdPrintBuild(){
  if(!RD||!RD.ready)return false;const s=RD.secs[RD.i],sid=RD.id||s.sid;
  let p=$('#rdPrint');if(!p){p=document.createElement('div');p.id='rdPrint';document.body.appendChild(p)}
  /* one chapter: its own cover and contents, every topic with the Guru's path opened */
  const keep={id:RD.id,sids:RD.sids,secs:RD.secs};
  RD.id=sid;RD.sids=[sid];RD.secs=[{kind:'cover',sid},{kind:'toc',sid},...keep.secs.filter(x=>x.sid===sid&&(x.kind==='topic'||x.kind==='end'))];
  p.innerHTML=RD.secs.map((x,i)=>rdSecEl(i,true)).join('');Object.assign(RD,keep);
  p.querySelectorAll('.rd-tl button').forEach(b=>{const d=document.createElement('div');d.className='rd-pl';d.innerHTML=b.innerHTML;b.replaceWith(d)});p.querySelectorAll('button:not(.opt)').forEach(b=>b.remove());p.querySelectorAll('details').forEach(d=>d.open=true);p.querySelectorAll('img').forEach(i=>i.loading='eager');
  document.body.classList.add('rdprint');return true}
const rdPrintDone=()=>{document.body.classList.remove('rdprint');const p=$('#rdPrint');if(p)p.remove()};
function rdPrint(){if(!rdPrintBuild())return;try{window.print()}catch(e){rdPrintDone()}}
addEventListener('beforeprint',()=>{if(RD&&!document.body.classList.contains('rdprint')&&!document.body.classList.contains('gprint'))rdPrintBuild()});
addEventListener('afterprint',rdPrintDone);

/* ---------- input ---------- */
function rdAct(b){const k=b.dataset.rd;
  if(k==='close')return rdLeave();if(!RD.ready)return;
  if(k==='toc')return rdPanel('tocp');if(k==='aa')return rdPanel('aap');if(k==='fs')return rdFullscreen();
  if(k==='prevt')return rdGo(RD.i-1,{focus:true});if(k==='nextt')return rdGo(RD.i+1,{focus:true});
  if(k==='prev')return RD.ly==='pages'?rdTurn(-1):rdGo(RD.i-1,{focus:true});if(k==='next')return RD.ly==='pages'?rdTurn(1):rdGo(RD.i+1,{focus:true});
  if(k==='layout'){rdSetPref('layout',RD.ly==='pages'?'scroll':'pages');return rdRelayout()}
  if(k==='jump'){const p=b.closest('.rd-panel');if(p){p.hidden=true;RD.root.querySelector('[data-rd=toc]').setAttribute('aria-expanded','false')}return rdGo(+b.dataset.i,{focus:true})}
  if(k==='set'){const key=b.dataset.k,v=b.dataset.v;rdSetPref(key,['size','lh','focus'].includes(key)?+v:v);
    if(key==='theme'){rdPaint()}else rdRelayout();
    const a=RD.root.querySelector('.rd-aap');a.innerHTML=rdAaHtml();a.querySelector(`[data-k="${key}"][data-v="${v}"]`).focus();return}
  if(k==='print')return rdPrint();if(k==='labx')return rdLabClose();
  if(k==='test'){const sl=slugOf(b.dataset.sid);go('skill-'+sl);setTimeout(()=>testsOpen('sk-'+sl),150)}}
function rdBind(root){
  root.addEventListener('click',e=>{
    const b=e.target.closest('[data-rd]');if(b){rdAct(b);return}
    if(!RD||!RD.ready)return;
    const a=e.target.closest('a[href^="#skill-"]');if(a&&a.closest('.rd-body,.rd-guru')){e.preventDefault();go('read-'+a.getAttribute('href').slice(7));return}
    if(e.target.closest('.rd-lab'))return;
    const sec=e.target.closest('.rd-sec'),i=sec?+sec.dataset.i:-1,n=i>=0&&NODE[RD.secs[i].sid];
    const ga=e.target.closest('.gcheck [data-ga]');if(ga){gCheck(n,ga);rdRecount(ga);return}
    const tr=e.target.closest('[data-try]');if(tr){const ex=RD.secs[i].t.example;rdLab({title:RD.secs[i].t.title,lang:PLAYLANG[ex.lang],code:ex.code,expect:ex.output||'',task:'Change the example, predict the output, then run it.'});return}
    const gu=e.target.closest('.rd-guru');if(gu){const btn=e.target.closest('button');if(btn){guAct(e,gu,n,RD.secs[i].t.id,rdLab);rdRecount(btn);return}}
    if(e.target.closest('summary')){const s=e.target.closest('summary');setTimeout(()=>rdRecount(s),0);return}
    if(e.target.closest('a,button,input,textarea,select,label,.gtable,pre,.rd-panel,.rd-top,.rd-bot')||String(getSelection()))return;
    if(rdPanelOpen()){rdPanel(null);return}
    if(RD.p.focus){const x=e.target.closest('.rd-b');if(x){rdCur(x);return}}
    const m=root.querySelector('.rd-main').getBoundingClientRect(),x=(e.clientX-m.left)/m.width;
    if(e.clientY-m.top<72){rdBar(true);return}
    if(RD.ly==='pages'&&(x<.18||x>.82)){rdTurn(x<.5?-1:1);return}
    rdBar(root.classList.contains('rd-bare'))});
  root.addEventListener('pointermove',e=>{if(e.pointerType==='mouse'&&(!RD.mx||Math.abs(e.clientX-RD.mx)+Math.abs(e.clientY-RD.my)>4)){RD.mx=e.clientX;RD.my=e.clientY;rdBar(true)}},{passive:true});
  root.addEventListener('focusin',e=>{if(!RD||!RD.ready)return;if(e.target.closest('.rd-top'))rdBar(true);
    /* Tab into something on another page: turn there */
    const f=rdFlow();if(RD.ly==='pages'&&f&&f.contains(e.target)&&e.target.tagName!=='H2'){const sp=Math.floor(rdColOf(e.target,f)/RD.g.n);if(sp!==RD.spread)rdTurnTo(sp,false)}});
  let t=null;
  root.addEventListener('touchstart',e=>{const p=e.touches[0];t=e.touches.length===1&&!e.target.closest('.gtable,pre.nowrap,.rd-panel,.rd-lab')?[p.clientX,p.clientY]:null},{passive:true});
  root.addEventListener('touchend',e=>{if(!t||!RD||!RD.ready||RD.ly!=='pages')return;const p=e.changedTouches[0],dx=p.clientX-t[0],dy=p.clientY-t[1];t=null;
    if(Math.abs(dx)>50&&Math.abs(dx)>Math.abs(dy)*1.5)rdTurn(dx<0?1:-1)},{passive:true})}
/* keys: ahead of the app's own shortcuts, which must not act on the views underneath */
addEventListener('keydown',e=>{
  if(!RD)return;const tg=e.target,out=tg===document.body||tg===document.documentElement;
  if(!out&&!RD.root.contains(tg))return; // the glossary dialog handles itself
  if(document.querySelector('#gloss[open]'))return;
  const k=e.key,typing=tg.closest&&tg.closest('input,textarea,select,[contenteditable]');
  if(k==='Escape'){e.preventDefault();e.stopPropagation();if(rdFsEl()){rdExitFs();return}
    if(!RD.ready){rdLeave();return}
    if(!RD.root.querySelector('.rd-lab').hidden){rdLabClose();return}
    if(rdPanelOpen()){rdPanel(RD.root.querySelector('.rd-tocp').hidden?'aap':'tocp');return}
    rdLeave();return}
  if(typing)return;
  if((e.ctrlKey||e.metaKey)&&k.toLowerCase()==='k'){e.preventDefault();e.stopPropagation();return}
  if(e.ctrlKey||e.metaKey||e.altKey)return;
  if(k==='Tab'){if(out){e.preventDefault();RD.root.focus()}return}
  e.stopPropagation();
  if(!RD.ready||rdPanelOpen())return;
  if((k===' '||k==='Enter')&&tg.closest&&tg.closest('button,a,summary'))return;
  if(RD.p.focus&&(k==='ArrowDown'||k==='ArrowUp')){e.preventDefault();rdMoveCur(k==='ArrowDown'?1:-1);return}
  const fwd=k==='ArrowRight'||k==='PageDown'||(k===' '&&!e.shiftKey),back=k==='ArrowLeft'||k==='PageUp'||(k===' '&&e.shiftKey);
  if(!fwd&&!back)return;
  if(RD.ly==='pages'){if(tg.closest&&tg.closest('.gtable,pre.nowrap')&&k.startsWith('Arrow'))return;e.preventDefault();rdTurn(fwd?1:-1)}
  else if(k===' '||out||tg===RD.root){if(!k.startsWith('Arrow')){e.preventDefault();rdTurn(fwd?1:-1)}}
},true);

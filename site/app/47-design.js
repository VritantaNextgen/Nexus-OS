/* ---------- System Design Studio (#design): chapters, case studies, paper architecture diagrams with playable request flows, and games ----------
   Data (contracts in docs/DESIGN_BRIEF.md) loads on the first visit: data/design/topics.json, cases.json, and games.json (written by the
   build: which game files shipped). Routes: #design, #design-<topic>, #design-case-<case>, #design-game-<game>.
   Progress lives in S.design: read{topic:1}, cases{case:1}, drill{"t:<topic>:<i>" or "c:<case>:<i>": 1 right | 0 wrong}. */
ICON.design='<path d="M12 6.5 6.5 20M12 6.5 17.5 20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><circle cx="12" cy="5" r="2.4" fill="none" stroke="currentColor" stroke-width="2"/><path d="M7.6 15.5c2.8 1.4 6 1.4 8.8 0" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>';
const DZMOD=[['m1','Foundations','bulb'],['m2','Network edge','globe'],['m3','Compute','gear'],['m4','Data','db'],['m5','Caching','bolt'],['m6','Asynchronous work','mail'],['m7','Reliability','shield'],['m8','Distributed systems core','graph'],['m9','Architecture','box'],['m10','The interview','chat']];
const DZMCOL=['#5a7ec8','#8e6cc2','#e88cb0','#3a9e98','#f0b43c','#e07a5f','#c94b5f','#a8794c','#5f9d5f','#c8202f'];
const DZGAMES=[['scale-quest','Scale Quest','Grow from a thousand to fifteen million users by adding balancers, caches, replicas, a CDN, shards and a queue, while watching p95 latency, errors and the bill.'],
  ['cache-clash','Cache Clash','Tune a cache: size, TTL and eviction. Survive a scan, keep prices fresh and stop a stampede when a hot key expires.'],
  ['shard-shuffle','Shard Shuffle','Pick a partition key, find the hot shard, grow a consistent-hash ring with virtual nodes and split a celebrity key.'],
  ['partition-panic','Partition Panic','A network partition splits your replicas. Choose N, R and W, then CP or AP, and see stale reads and lost writes.'],
  ['queue-quay','Queue Quay','Producers, consumers, backpressure, retries, a dead-letter queue and idempotency.'],
  ['outage-drill','Outage Drill','Incidents: retry storms, circuit breakers, failover, rate limits and load shedding.'],
  ['estimate-it','Estimate It','Back-of-envelope rounds: QPS, storage, bandwidth and servers, within a tolerance.'],
  ['blueprint-board','Blueprint Board','Build a case study’s architecture from parts, graded against its requirements.']];
const DZGIX=Object.fromEntries(DZGAMES.map(g=>[g[0],g]));
const DZLV={core:'Core',deeper:'Deeper',expert:'Expert'},DZDIFF={starter:'Starter',core:'Core',advanced:'Advanced'};
const DZKIND={client:['client','#e07a5f','laptop'],mobile:['mobile app','#e07a5f','phone'],dns:['DNS','#8e6cc2','globe'],cdn:['CDN edge','#8e6cc2','cloud'],lb:['load balancer','#8e6cc2','fork'],gateway:['API gateway','#8e6cc2','gate'],
  service:['service','#e88cb0','server'],worker:['worker','#e88cb0','gear'],cache:['cache','#f0b43c','bolt'],db:['database','#3a9e98','db'],replica:['replica','#3a9e98','dbs'],shard:['shard','#3a9e98','pie'],
  queue:['queue','#5a7ec8','queue'],stream:['log stream','#5a7ec8','wave'],blob:['blob store','#3a9e98','bucket'],search:['search index','#3a9e98','search'],analytics:['analytics store','#3a9e98','bars'],
  monitor:['monitoring','#a8794c','pulse'],external:['external service','#8a94a8','ext'],lock:['lock service','#a8794c','lock'],scheduler:['scheduler','#e88cb0','clock'],auth:['auth service','#c94b5f','shield']};
const DZESTYLE={sync:'request',async:'asynchronous message',replicate:'replication',dashed:'optional or control path'};
/* icons for the 22 node kinds, 40 x 40, drawn with the sketch pen (l line, e ellipse, r rect, p polygon, s smooth curve) */
const DZICO={
  laptop:[['r',8,8,24,16],['p',[[3,30],[37,30],[34,26],[6,26]]],['l',17,28,23,28]],
  phone:[['r',12,4,16,32],['l',17,8,23,8],['e',20,31,1.4,1.4]],
  fork:[['l',4,20,16,20],['l',16,20,34,8],['l',16,20,34,20],['l',16,20,34,32],['l',34,8,29,7],['l',34,8,31,12],['l',34,20,30,16],['l',34,20,30,24],['l',34,32,31,28],['l',34,32,29,33]],
  gate:[['s',[[6,36],[6,16],[12,7],[20,5],[28,7],[34,16],[34,36]]],['l',13,36,13,20],['l',27,36,27,20],['s',[[13,20],[16,15],[20,14],[24,15],[27,20]]],['l',2,36,38,36]],
  server:[['r',7,5,26,9],['r',7,16,26,9],['r',7,27,26,9],['e',12,9.5,1.4,1.4],['e',12,20.5,1.4,1.4],['e',12,31.5,1.4,1.4],['l',18,9.5,28,9.5],['l',18,20.5,28,20.5],['l',18,31.5,28,31.5]],
  dbs:[['e',15,10,10,4],['l',5,10,5,28],['l',25,10,25,28],['s',[[5,28],[10,32],[15,33],[20,32],[25,28]]],['s',[[27,8],[33,9],[35,12]]],['l',35,12,35,30],['s',[[35,30],[31,34],[26,34.5]]]],
  pie:[['e',20,20,15,15],['l',20,20,20,5],['l',20,20,33,27],['l',20,20,7,27]],
  queue:[['r',3,13,8,14],['r',13,13,8,14],['r',23,13,8,14],['l',33,20,38,20],['l',38,20,35,17],['l',38,20,35,23]],
  bucket:[['e',20,9,14,4],['l',6,9,10,34],['l',34,9,30,34],['s',[[10,34],[15,36],[25,36],[30,34]]]],
  bars:[['l',4,36,36,36],['r',7,22,6,14],['r',17,12,6,24],['r',27,4,6,32]],
  pulse:[['r',4,6,32,24],['p',[[8,19],[14,19],[17,12],[21,25],[24,17],[32,17]],false],['l',14,34,26,34],['l',20,30,20,34]],
  ext:[['s',[[8,30],[3,24],[7,17],[13,16],[16,9],[24,7],[30,12],[32,17],[37,21],[36,29],[30,31],[8,30]]],['l',16,24,26,18],['l',26,18,21,18],['l',26,18,25,23]],
};
let DZ=null,DZWAIT=null,DZROUTE=null,DZQ='',DZJUMP=null,dzInst=null,dzInstId=null;
const DZFIG={};let dzFigN=0;
const dzArr=x=>Array.isArray(x)?x:[];
const dzStr=x=>typeof x==='string'?x:'';
/* S.design also keeps (repaired here, not in the core): pick{drill key: option picked}, open{topic|"c:"+case: 1} for pages opened but
   not finished, last{k:'topic'|'case',id,pos} for "Continue where you left off". A chapter counts as read only once the student reaches
   its end or answers all its drills. */
const dzSt=()=>{const z=S.design;
  if(!z.pick||typeof z.pick!=='object'||Array.isArray(z.pick))z.pick={};
  if(!z.open||typeof z.open!=='object'||Array.isArray(z.open))z.open={};
  if(z.last&&!(typeof z.last==='object'&&(z.last.k==='topic'||z.last.k==='case')&&typeof z.last.id==='string'))z.last=null;
  return z};
/* the Studio's markdown: the shared renderer, plus maths written in plain text: *n* italics, 10^5 and 2^(k+1) powers, A_total subscripts,
   and "> " lines set as a display line. Code spans and blocks are left alone. */
function dzMath(h){return h.split(/(<pre[\s\S]*?<\/pre>|<code>[\s\S]*?<\/code>|<[^>]+>)/).map((s,i)=>i%2?(s.startsWith('<code>')?s.replace(/([,{(=\/|])(?=[^<\s])/g,'$1<wbr>'):s):s
  .replace(/(^|[^\w*])\*(?![\s*])([^*<>]{1,60}?)(?<![\s*])\*(?![\w*])/g,'$1<i>$2</i>')
  .replace(/([\w.)\]])\^\(([^()<>\s]{1,14})\)/g,'$1<sup>$2</sup>').replace(/([\w.)\]])\^(-?[\w.]*\w)/g,'$1<sup>$2</sup>')
  .replace(/\b([A-Z])_([A-Za-z0-9]{1,6})\b/g,'$1<sub>$2</sub>')).join('')}
const dzMdi=s=>dzMath(mdInline(s));
const dzMd=t=>dzMath(md(t)).replace(/<p>&gt; ([\s\S]*?)<\/p>/g,'<p class="dz-disp">$1</p>');
/* code that may wrap only at token boundaries (after / , { [ ( & ? = and spaces), never mid-word */
const dzCode=s=>String(s==null?'':s).split(/(?<=[\/,{\[(&?=:])(?=\S)/).map(esc).join('<wbr>');
function dzOkDiag(D){
  if(!D||typeof D!=='object'||!Array.isArray(D.nodes)||!D.nodes.length)return null;
  const nodes=D.nodes.filter(n=>n&&typeof n.id==='string'&&isFinite(n.x)&&isFinite(n.y)).map(n=>({...n,kind:DZKIND[n.kind]?n.kind:'service',label:dzStr(n.label)||n.id}));
  const ids=new Set(nodes.map(n=>n.id));if(!nodes.length)return null;
  const edges=dzArr(D.edges).filter(e=>e&&ids.has(e.from)&&ids.has(e.to));
  const has=(a,b)=>edges.some(e=>(e.from===a&&e.to===b)||(e.from===b&&e.to===a));
  const flows=dzArr(D.flows).filter(f=>f&&Array.isArray(f.steps)).map(f=>({name:dzStr(f.name)||'Request',steps:f.steps.filter(s=>s&&has(s.from,s.to))})).filter(f=>f.steps.length);
  const w=Math.max(isFinite(D.w)?+D.w:0,...nodes.map(n=>n.x)),h=Math.max(isFinite(D.h)?+D.h:0,...nodes.map(n=>n.y));
  return{w,h,nodes,edges,flows}}
function dzLoad(){
  if(DZ)return Promise.resolve(DZ);if(DZWAIT)return DZWAIT;
  const get=u=>fetch(u).then(r=>{if(!r.ok)throw new Error(u);return r.json()}).catch(()=>null);
  return DZWAIT=Promise.all([get('data/design/topics.json'),get('data/design/cases.json'),get('data/design/games.json')]).then(([t,c,g])=>{
    const mods=(t&&Array.isArray(t.modules)&&t.modules.length?t.modules:DZMOD.map(([id,title])=>({id,title,blurb:''}))).filter(m=>m&&typeof m.id==='string').map((m,i)=>({...m,title:dzStr(m.title)||m.id,blurb:dzStr(m.blurb),icon:(DZMOD.find(x=>x[0]===m.id)||DZMOD[i%10])[2],color:DZMCOL[Math.max(0,DZMOD.findIndex(x=>x[0]===m.id))%10]}));
    const topics=dzArr(t&&t.topics).filter(x=>x&&typeof x.id==='string'&&typeof x.title==='string').map(x=>({...x,diagram:dzOkDiag(x.diagram)}));
    const cases=dzArr(c&&c.cases).filter(x=>x&&typeof x.id==='string'&&typeof x.title==='string').map(x=>({...x,diagram:dzOkDiag(x.diagram),deep_dives:dzArr(x.deep_dives).filter(d=>d&&d.title).map(d=>({...d,diagram:dzOkDiag(d.diagram)}))}));
    const d={mods,topics,cases,tix:Object.fromEntries(topics.map(x=>[x.id,x])),cix:Object.fromEntries(cases.map(x=>[x.id,x])),games:Array.isArray(g)?g:null,missing:{topics:!t,cases:!c}};
    if(!t&&!c){DZWAIT=null;return d}  // nothing arrived (offline?): try again next visit
    return DZ=d});
}
const dzMod=id=>(DZ&&DZ.mods.find(m=>m.id===id))||{id,title:(DZMOD.find(x=>x[0]===id)||[0,id])[1],blurb:'',icon:'box',color:'#5a7ec8'};
const dzGameShipped=id=>!!(DZ&&DZ.games?DZ.games.includes(id):window.NX&&NX.SIMS&&NX.SIMS[id]);
const dzRead=id=>dzSt().read[id]===1;
const dzRight=k=>dzSt().drill[k]===1;

/* ---------- numbers: estimates shown as a small calculation table ---------- */
const DZSUP={'0':'⁰','1':'¹','2':'²','3':'³','4':'⁴','5':'⁵','6':'⁶','7':'⁷','8':'⁸','9':'⁹','-':'⁻'};
function dzExpr(e){return String(e||'').replace(/\*\*\s*(\d+)/g,(m,p)=>'^'+p).replace(/(\d+(?:\.\d+)?)e([+-]?\d+)/gi,(m,a,b)=>`${a}×10${String(+b).split('').map(c=>DZSUP[c]||c).join('')}`)
  .replace(/\^(\d+)/g,(m,p)=>p.split('').map(c=>DZSUP[c]).join('')).replace(/\*/g,' × ').replace(/\//g,' ÷ ').replace(/([0-9)])\s*([+-])\s*(?=[0-9(])/g,'$1 $2 ').replace(/\s+/g,' ').trim()}
function dzNum(v){v=+v;if(!isFinite(v))return'–';const a=Math.abs(v),r=(x,d)=>String(+x.toFixed(d));
  if(a>=1e15){const[m,e]=v.toExponential(2).split('e');return`${+m} × 10${String(+e).split('').map(c=>DZSUP[c]||c).join('')}`}if(a>=1e12)return r(v/1e12,a>=1e14?0:1)+' trillion';if(a>=1e9)return r(v/1e9,a>=1e11?0:1)+' billion';if(a>=1e6)return r(v/1e6,a>=1e8?0:1)+' million';
  if(a>=1000)return Math.round(v).toLocaleString('en-US');if(a>=10)return r(v,1);if(a===0)return'0';return String(+v.toPrecision(3))}
function dzEstimates(es){es=dzArr(es).filter(e=>e&&e.q);if(!es.length)return'';
  /* a table on wide screens; under 560 px each row becomes a card: the quantity, the result in large type, then the working wrapped beneath */
  return`<div class="gtable dz-est"><table><thead><tr><th scope="col">Quantity</th><th scope="col">Working</th><th scope="col">Result</th></tr></thead><tbody>${es.map(e=>`<tr><th scope="row">${dzMdi(e.q)}</th><td class="dz-w" data-l="Working"><code>${esc(dzExpr(e.expr))}</code></td><td class="dz-r" data-l="Result"><b>${esc(dzNum(e.result))}</b> <span class="muted">${esc(e.unit||'')}</span></td></tr>`).join('')}</tbody></table></div>`}

/* ---------- the diagram: hand-drawn paper architecture, icons per kind, labelled edges, stacks, and flows you can play ---------- */
function dzDood(name,seed,px,cls){const P=skPen(seed),ops=DZICO[name]||SKDOOD[name]||SKDOOD.box;let d='';
  for(const o of ops){if(o[0]==='l')d+=P.line(o[1],o[2],o[3],o[4],.5);else if(o[0]==='e')d+=P.ell(o[1],o[2],o[3],o[4],o[3]<3?.15:.6);else if(o[0]==='r')d+=P.rect(o[1],o[2],o[3],o[4],.5);else if(o[0]==='p')d+=P.poly(o[1],o[2]!==false,.5);else if(o[0]==='s')d+=P.smooth(o[1],false)}
  return`<svg class="skdoo ${cls||''}" viewBox="-2 -2 44 44" width="${px}" height="${px}" aria-hidden="true"><path d="${d}"/></svg>`}
const DZG={cx:92,cy:66,nw:134,nh:70,px:80,py:54};
let dzCtx=null;const dzTW=(t,px)=>{if(!dzCtx){const c=document.createElement('canvas');dzCtx=c.getContext&&c.getContext('2d')}if(!dzCtx)return String(t).length*px*.6;dzCtx.font=`700 ${px}px Nunito, system-ui, sans-serif`;return dzCtx.measureText(t).width};
function dzWrap(t,w,px){const out=[];let cur='';for(const word of String(t).split(/\s+/).filter(Boolean)){const nx=cur?cur+' '+word:word;if(!cur||dzTW(nx,px)<=w)cur=nx;else{out.push(cur);cur=word}}if(cur)out.push(cur);return out}
function dzGeo(D){const pos={};D.nodes.forEach(n=>pos[n.id]=[DZG.px+n.x*DZG.cx,DZG.py+n.y*DZG.cy]);return{mode:'wide',W:Math.round(D.w*DZG.cx+2*DZG.px),H:Math.round(D.h*DZG.cy+2*DZG.py),pos,nw:DZG.nw,nh:DZG.nh}}
function dzClip(a,b,m=5){const dx=b[0]-a[0],dy=b[1]-a[1],hw=DZG.nw/2+m,hh=DZG.nh/2+m,t=Math.min(dx?hw/Math.abs(dx):1e9,dy?hh/Math.abs(dy):1e9,1);return[a[0]+dx*t,a[1]+dy*t]}
function dzEnds(G,a,b){const p=G.pos[a],q=G.pos[b];return[dzClip(p,q),dzClip(q,p,9)]}
/* the points a hop follows from node a to node b: a straight line in the wide layout, the routed path in the phone layout */
function dzPts(G,a,b){if(G.mode!=='phone')return dzEnds(G,a,b);const r=G.route[a+'>'+b];if(r)return r;const q=G.route[b+'>'+a];return q?[...q].reverse():[G.pos[a],G.pos[b]]}
/* small geometry: boxes are [x0,y0,x1,y1] */
const dzHit=(a,b)=>a[0]<b[2]&&a[2]>b[0]&&a[1]<b[3]&&a[3]>b[1];
const dzInfl=(b,m)=>[b[0]-m,b[1]-m,b[2]+m,b[3]+m];
function dzSegBox(p,q,b){let t0=0,t1=1;const dx=q[0]-p[0],dy=q[1]-p[1];
  for(const[pp,qq]of[[-dx,p[0]-b[0]],[dx,b[2]-p[0]],[-dy,p[1]-b[1]],[dy,b[3]-p[1]]]){if(pp===0){if(qq<0)return false}else{const r=qq/pp;if(pp<0){if(r>t1)return false;if(r>t0)t0=r}else{if(r<t0)return false;if(r<t1)t1=r}}}return true}
/* ---------- the phone layout (under 700 px), computed from the same DIAGRAM data ----------
   Nodes are ranked along the main flow (the x axis of the wide drawing), and each rank becomes one or more rows, top to bottom, of at
   most three nodes kept in their cross-axis order. The drawing is exactly as wide as its column, so text renders at its own size
   (labels 11.5 px or more). Edges leave from ports along the bottom and arrive at ports along the top; an edge that would cross a
   node runs in a lane of the gap between rows and down a side gutter instead. Edge labels sit on their own edge where they clear every
   node, label and arrowhead; a label that cannot fit becomes a numbered badge with a key under the drawing. */
const DZP={hg:26,vg:50,top:26,bot:16,lane:7,glane:6,ico:18};
function dzPhoneGeo(D,cw){
  cw=Math.max(240,Math.floor(cw));
  const ns=[...D.nodes].sort((a,b)=>a.x-b.x||a.y-b.y),ranks=[];let x0=null;
  for(const n of ns){if(x0===null||n.x-x0>=1){ranks.push([]);x0=n.x}ranks[ranks.length-1].push(n)}
  ranks.forEach(r=>r.sort((a,b)=>a.y-b.y||a.x-b.x));
  const maxR=Math.max(...ranks.map(r=>r.length)),SAFE=1.07;
  const fit=g=>{for(let cols=Math.min(3,maxR);cols>=1;cols--){const nw=Math.floor((cw-2*g-(cols-1)*DZP.hg)/cols),aw=nw-12;if(cols>1&&nw<76)continue;
      for(const fs of[13,12.5,12,11.5]){const L={};let ok=true;for(const n of D.nodes){const ls=dzWrap(n.label,aw/SAFE,fs);if(ls.length>3||ls.some(l=>dzTW(l,fs)*SAFE>aw)){ok=false;break}L[n.id]=ls}if(ok)return{cols,nw,fs,L}}}
    const nw=cw-2*g;return{cols:1,nw,fs:11.5,L:Object.fromEntries(D.nodes.map(n=>[n.id,dzWrap(n.label,(nw-12)/SAFE,11.5)]))}};
  let gl=0,gapL={},force=new Set(),out=null;
  for(let it=0;it<8;it++){
    const g=Math.max(10,DZP.glane*gl+6),{cols,nw,fs,L}=fit(g),lh=Math.round(fs*1.2),ml=Math.max(1,...Object.values(L).map(l=>l.length)),nh=10+DZP.ico+4+ml*lh+8;
    const rows=[];ranks.forEach(r=>{const k=Math.ceil(r.length/cols);let i=0;for(let j=0;j<k;j++){const m=Math.ceil((r.length-i)/(k-j));rows.push(r.slice(i,i+m));i+=m}});
    const R=rows.length,gapH=k=>(k===0?DZP.top:k===R?DZP.bot:DZP.vg)+(gapL[k]||0)*DZP.lane;
    const pos={},row={},col={},rowY=[];let y=gapH(0);
    rows.forEach((rw,ri)=>{const m=rw.length,tot=m*nw+(m-1)*DZP.hg,xs=g+(cw-2*g-tot)/2;rowY.push(y);rw.forEach((n,i)=>{pos[n.id]=[xs+i*(nw+DZP.hg)+nw/2,y+nh/2];row[n.id]=ri;col[n.id]=i});y+=nh+gapH(ri+1)});
    const H=Math.ceil(y),box=id=>[pos[id][0]-nw/2,pos[id][1]-nh/2,pos[id][0]+nw/2,pos[id][1]+nh/2];
    const blocked=(p,q,a,b)=>D.nodes.some(n=>n.id!==a&&n.id!==b&&dzSegBox(p,q,dzInfl(box(n.id),5)));
    const E=D.edges.map((e,ei)=>{const a=e.from,b=e.to;
      if(row[a]===row[b])return{e,ei,k:Math.abs(col[a]-col[b])===1?'side':'under',u:a,l:b};
      const[u,l]=row[a]<row[b]?[a,b]:[b,a];let k='straight';
      if(force.has(ei)||(row[l]-row[u]>1&&blocked([pos[u][0],pos[u][1]+nh/2],[pos[l][0],pos[l][1]-nh/2],u,l)))k='gutter';
      return{e,ei,k,u,l}});
    /* ports: spread the edges that leave a side along it, in the order of where they go */
    const ports={},addP=(id,s,key,x,end)=>(ports[id+'|'+s]=ports[id+'|'+s]||[]).push({key,x,end});
    E.forEach(x=>{if(x.k==='side')return;
      if(x.k==='under'){addP(x.u,'b',pos[x.l][0],x,'pu');addP(x.l,'b',pos[x.u][0],x,'pl');return}
      if(x.k==='gutter'){x.side=pos[x.u][0]+pos[x.l][0]<cw?-1:1;
        /* an end node at the outer edge of its row joins the gutter from its side; others drop into a lane between rows */
        const outer=id=>{const rw=rows[row[id]];return rw[x.side<0?0:rw.length-1].id===id};x.su=outer(x.u);x.sl=outer(x.l);
        if(x.su)addP(x.u,x.side<0?'l':'r',pos[x.l][1],x,'pu');else addP(x.u,'b',x.side*1e4,x,'pu');
        if(x.sl)addP(x.l,x.side<0?'l':'r',pos[x.u][1],x,'pl');else addP(x.l,'t',x.side*1e4,x,'pl');return}
      addP(x.u,'b',pos[x.l][0],x,'pu');addP(x.l,'t',pos[x.u][0],x,'pl')});
    for(const k in ports){const ps=ports[k].sort((a,b)=>a.key-b.key||a.x.ei-b.x.ei),n=ps.length,id=k.slice(0,k.lastIndexOf('|')),vert=/\|[lr]$/.test(k),sp=n>1?Math.min(vert?10:18,((vert?nh:nw)-28)/(n-1)):0;ps.forEach((p,i)=>p.x[p.end]=pos[id][vert?1:0]+(i-(n-1)/2)*sp)}
    const used={},gut={'-1':0,'1':0},lane=k=>{used[k]=(used[k]||0)+1;return used[k]-1},laneY=(k,i)=>k===0?rowY[0]-10-i*DZP.lane:rowY[k-1]+nh+10+i*DZP.lane;
    const route={};let again=false;
    E.forEach(x=>{const[ux,uy]=pos[x.u],[lx,ly]=pos[x.l];let pts;
      if(x.k==='side'){const dir=lx>ux?1:-1,dup=E.some(o=>o!==x&&o.k==='side'&&o.u===x.l&&o.l===x.u),off=dup?(x.u<x.l?-8:8):0;pts=[[ux+dir*(nw/2+2),uy+off],[lx-dir*(nw/2+3),ly+off]]}
      else if(x.k==='under'){const k=row[x.u]+1,yy=laneY(k,lane(k));pts=[[x.pu,uy+nh/2+2],[x.pu,yy],[x.pl,yy],[x.pl,ly+nh/2+3]]}
      else if(x.k==='straight'){pts=[[x.pu,uy+nh/2+2],[x.pl,ly-nh/2-3]];if(row[x.l]-row[x.u]>1&&blocked(pts[0],pts[1],x.u,x.l)){force.add(x.ei);again=true}}
      else{const s=x.side,i=gut[s]++,gx=s<0?g-6-i*DZP.glane:cw-g+6+i*DZP.glane,ex=c=>c+s*(nw/2+2);
        if(x.su)pts=[[ex(ux),x.pu],[gx,x.pu]];else{const k1=row[x.u]+1,y1=laneY(k1,lane(k1));pts=[[x.pu,uy+nh/2+2],[x.pu,y1],[gx,y1]]}
        if(x.sl)pts.push([gx,x.pl],[lx+s*(nw/2+3),x.pl]);else{const k2=row[x.l],y2=laneY(k2,lane(k2));pts.push([gx,y2],[x.pl,y2],[x.pl,ly-nh/2-3])}}
      if(x.e.from!==x.u)pts.reverse();
      x.pts=pts;route[x.e.from+'>'+x.e.to]=pts});
    const ngl=Math.max(gut['-1'],gut['1']),same=ngl===gl&&Object.keys(used).every(k=>used[k]===(gapL[k]||0))&&Object.keys(gapL).every(k=>(used[k]||0)===gapL[k]);
    out={mode:'phone',W:cw,H,pos,nw,nh,fs,lh,L,route,E,cols};
    if(same&&!again)break;gl=ngl;gapL=used}
  /* edge labels: on the edge where they clear everything, else a numbered badge */
  const{W,H,E}=out,box=id=>[out.pos[id][0]-out.nw/2,out.pos[id][1]-out.nh/2,out.pos[id][0]+out.nw/2,out.pos[id][1]+out.nh/2];
  const nodeObs=D.nodes.map(n=>{const b=box(n.id),k=Math.min(2,Math.max(0,(Math.round(n.count)||1)-1));return[b[0],b[1]-(n.count>=2?17:k*4),b[2]+k*4,b[3]]});
  const tips=E.map(x=>{const b=x.pts[x.pts.length-1];return[b[0]-7,b[1]-7,b[0]+7,b[1]+7]});
  const segs=E.flatMap(x=>x.pts.slice(1).map((q,i)=>[x.pts[i],q,x.ei])),placed=[],lab=[];let bn=0;
  const seek=(x,w,h,m)=>{const P=x.pts,lens=P.slice(1).map((q,i)=>Math.hypot(q[0]-P[i][0],q[1]-P[i][1])),T=lens.reduce((a,b)=>a+b,0);let best=null;
    for(let d=0;d<=T;d+=3){let r=d,i=0;while(i<lens.length-1&&r>lens[i]){r-=lens[i];i++}const t=lens[i]?r/lens[i]:0,cx=P[i][0]+(P[i+1][0]-P[i][0])*t,cy=P[i][1]+(P[i+1][1]-P[i][1])*t,bx=[cx-w/2,cy-h/2,cx+w/2,cy+h/2];
      if(bx[0]<1||bx[2]>W-1||bx[1]<1||bx[3]>H-1)continue;
      if(nodeObs.some(o=>dzHit(bx,dzInfl(o,m)))||placed.some(o=>dzHit(bx,dzInfl(o,2)))||tips.some((o,j)=>j!==x.ei&&dzHit(bx,o)))continue;
      const sc=segs.filter(s=>s[2]!==x.ei&&dzSegBox(s[0],s[1],bx)).length*1000+Math.abs(d-T/2);if(!best||sc<best.sc)best={sc,bx,cx,cy}}
    return best};
  const near=(x,w,h)=>{const P=x.pts,mi=Math.floor((P.length-1)/2),cx0=(P[mi][0]+P[mi+1][0])/2,cy0=(P[mi][1]+P[mi+1][1])/2;
    for(let r=10;r<=120;r+=5)for(let a=0;a<24;a++){const cx=cx0+Math.cos(a/24*6.283)*r,cy=cy0+Math.sin(a/24*6.283)*r,bx=[cx-w/2,cy-h/2,cx+w/2,cy+h/2];
      if(bx[0]<1||bx[2]>W-1||bx[1]<1||bx[3]>H-1)continue;if(nodeObs.some(o=>dzHit(bx,dzInfl(o,3)))||placed.some(o=>dzHit(bx,dzInfl(o,2))))continue;return{bx,cx,cy}}
    return{bx:[cx0-w/2,cy0-h/2,cx0+w/2,cy0+h/2],cx:cx0,cy:cy0}};
  E.forEach(x=>{const t=dzStr(x.e.label);if(!t)return;const tw=Math.ceil(dzTW(t,12)*1.08)+12;
    let b=seek(x,tw,19,3),badge=false;if(!b){badge=true;b=seek(x,18,18,3)||near(x,18,18)}
    placed.push(b.bx);lab.push({ei:x.ei,text:t,cx:b.cx,cy:b.cy,w:b.bx[2]-b.bx[0],h:b.bx[3]-b.bx[1],badge,n:badge?++bn:0})});
  out.lab=lab;return out}
function dzPoly(P,pts){let d='';for(let i=1;i<pts.length;i++)d+=P.line(pts[i-1][0],pts[i-1][1],pts[i][0],pts[i][1],.35);return d}
function dzOffset(pts,o){return pts.map((p,i)=>{const a=pts[Math.max(0,i-1)],b=pts[Math.min(pts.length-1,i+1)],dx=b[0]-a[0],dy=b[1]-a[1],L=Math.hypot(dx,dy)||1;return[p[0]-dy/L*o,p[1]+dx/L*o]})}
function dzNodeG(n,seed,P,x,y,nw,nh,inner){const K=DZKIND[n.kind],k=Math.min(2,Math.max(0,(Math.round(n.count)||1)-1)),st=nw>DZG.nw-1?6:4;let g='';
  for(let j=k;j>=1;j--)g+=`<g class="dz-ghost">${skP(P.fillRect(x+j*st,y-j*st,nw,nh),'skf')}${skP(P.rect(x+j*st,y-j*st,nw,nh,.6))}</g>`;
  g+=skP(P.fillRect(x,y,nw,nh),'skf dz-box')+skP(P.rect(x,y,nw,nh,.8))+inner;
  return`<g class="dz-n" data-n="${esc(n.id)}" style="--nc:${K[1]}"><title>${esc(n.label+' ('+K[0]+')'+(n.note?': '+n.note:''))}</title>${g}</g>`}
function dzCount(n,x,y,nw,px,lift){if(!(n.count>=2))return'';const ct='×'+Math.round(n.count),cw=Math.max(24,dzTW(ct,px)+12),f=v=>Math.round(v*10)/10,h=px+8;
  return`<g class="dz-cnt"><rect x="${f(x+nw+6-cw)}" y="${f(y-lift)}" width="${f(cw)}" height="${h}" rx="${h/2}"/><text x="${f(x+nw+6-cw/2)}" y="${f(y-lift+h/2+px*.36)}" text-anchor="middle" font-size="${px}">${ct}</text></g>`}
function dzSvg(D,seed,G){
  G=G||dzGeo(D);const P=skPen(seed),f=v=>Math.round(v*10)/10,by=Object.fromEntries(D.nodes.map(n=>[n.id,n]));let edges='',labels='',nodes='',key='';
  const aria=esc(`Architecture diagram with ${D.nodes.length} parts and ${D.edges.length} connections. A numbered text version follows.`);
  if(G.mode==='phone'){
    G.E.forEach(x=>{const st=DZESTYLE[x.e.style]?x.e.style:'sync',pts=x.pts,a=pts[pts.length-2],b=pts[pts.length-1];
      const d=(st==='replicate'?dzPoly(P,dzOffset(pts,-2.3))+dzPoly(P,dzOffset(pts,2.3)):dzPoly(P,pts))+P.head(b[0],b[1],Math.atan2(b[1]-a[1],b[0]-a[0]),8);
      edges+=`<path class="ska dz-e st-${st}" data-e="${esc(x.e.from+'|'+x.e.to)}" d="${d}"/>`});
    G.lab.forEach(l=>{labels+=l.badge?`<g class="dz-el dz-eb"><rect x="${f(l.cx-9)}" y="${f(l.cy-9)}" width="18" height="18" rx="9"/><text x="${f(l.cx)}" y="${f(l.cy+4.2)}" text-anchor="middle">${l.n}</text></g>`
      :`<g class="dz-el"><rect x="${f(l.cx-l.w/2)}" y="${f(l.cy-l.h/2)}" width="${f(l.w)}" height="${f(l.h)}" rx="5"/><text x="${f(l.cx)}" y="${f(l.cy+4.3)}" text-anchor="middle">${esc(l.text)}</text></g>`});
    D.nodes.forEach(n=>{const[cx,cy]=G.pos[n.id],x=cx-G.nw/2,y=cy-G.nh/2,L=G.L[n.id],top=y+10+DZP.ico+4,ty=top+((G.nh-10-DZP.ico-4-8)-L.length*G.lh)/2+G.fs*.86;
      nodes+=dzNodeG(n,seed+n.id,P,x,y,G.nw,G.nh,`<g transform="translate(${f(cx-DZP.ico/2)},${f(y+8)})">${dzDood(DZKIND[n.kind][2],seed+n.id,DZP.ico,'dz-ico')}</g><text class="dz-nl" x="${f(cx)}" y="${f(ty)}" font-size="${G.fs}" text-anchor="middle">${L.map((l,i)=>`<tspan x="${f(cx)}" dy="${i?G.lh:0}">${esc(l)}</tspan>`).join('')}</text>`+dzCount(n,x,y,G.nw,12,16))});
    const bs=G.lab.filter(l=>l.badge);
    if(bs.length)key=`<p class="small muted">Numbered links on the drawing:</p><ol class="dz-ekey">${bs.map(l=>{const e=D.edges[l.ei];return`<li><span class="dz-kn" aria-hidden="true">${l.n}</span><span><b>${esc(l.text)}</b>: ${esc(by[e.from].label)} to ${esc(by[e.to].label)}</span></li>`}).join('')}</ol>`;
    return{G,key,svg:`<svg class="dz-svg dz-ph" viewBox="0 0 ${G.W} ${G.H}" width="${G.W}" height="${G.H}" role="img" aria-label="${aria}">${edges}${nodes}<g class="dz-ov"></g>${labels}</svg>`}}
  D.edges.forEach(e=>{const[p,q]=dzEnds(G,e.from,e.to),st=DZESTYLE[e.style]?e.style:'sync';
    if(Math.hypot(q[0]-p[0],q[1]-p[1])<8)return;
    if(st==='replicate'){const dx=q[0]-p[0],dy=q[1]-p[1],L=Math.hypot(dx,dy),ox=-dy/L*2.6,oy=dx/L*2.6;edges+=skP(P.line(p[0]+ox,p[1]+oy,q[0]+ox,q[1]+oy,.5)+P.line(p[0]-ox,p[1]-oy,q[0]-ox,q[1]-oy,.5)+P.head(q[0],q[1],Math.atan2(dy,dx)),'ska dz-e st-replicate')}
    else edges+=skP(P.arrow(p[0],p[1],q[0],q[1],.6),'ska dz-e st-'+st);
    if(e.label){const tw=dzTW(e.label,13)+12,mx=(p[0]+q[0])/2,my=(p[1]+q[1])/2-(Math.hypot(q[0]-p[0],q[1]-p[1])<tw+16?(Math.abs(q[1]-p[1])<Math.abs(q[0]-p[0])?DZG.nh/2+14:0):0);labels+=`<g class="dz-el"><rect x="${f(mx-tw/2)}" y="${f(my-11)}" width="${f(tw)}" height="21" rx="5"/><text x="${f(mx)}" y="${f(my+4.5)}" text-anchor="middle">${esc(e.label)}</text></g>`}});
  D.nodes.forEach(n=>{const[cx,cy]=G.pos[n.id],x=cx-DZG.nw/2,y=cy-DZG.nh/2,K=DZKIND[n.kind];
    const aw=DZG.nw-44;let fs=15,L=dzWrap(n.label,aw,fs);if(L.length>3||L.some(l=>dzTW(l,fs)>aw)){fs=13;L=dzWrap(n.label,aw,fs).slice(0,4)}const lh=Math.round(fs*1.12);
    nodes+=dzNodeG(n,seed+n.id,P,x,y,DZG.nw,DZG.nh,`<g transform="translate(${f(x+5)},${f(cy-14)})">${dzDood(K[2],seed+n.id,28,'dz-ico')}</g><text class="dz-nl" x="${f(x+38)}" y="${f(cy-(L.length-1)*lh/2+fs*.36)}" font-size="${fs}">${L.map((l,i)=>`<tspan x="${f(x+38)}" dy="${i?lh:0}">${esc(l)}</tspan>`).join('')}</text>`+dzCount(n,x,y,DZG.nw,13,17))});
  return{G,key,svg:`<svg class="dz-svg" viewBox="0 0 ${G.W} ${G.H}" width="${G.W}" height="${G.H}" style="max-width:${Math.max(G.W,700)}px;--mw:${Math.round(G.W*.85)}px" role="img" aria-label="${aria}">${edges}${nodes}<g class="dz-ov"></g>${labels}</svg>`}}
function dzAlt(D){const by=Object.fromEntries(D.nodes.map(n=>[n.id,n]));
  return`<details class="dz-alt"><summary>Read the diagram as a list</summary><h5>Parts</h5><ol>${D.nodes.map(n=>`<li><b>${esc(n.label)}</b>, ${esc(DZKIND[n.kind][0])}${n.count>=2?`, ${Math.round(n.count)} of them`:''}${n.note?`: ${esc(n.note)}`:''}</li>`).join('')}</ol>
<h5>Connections</h5><ol>${D.edges.map(e=>`<li>${esc(by[e.from].label)} to ${esc(by[e.to].label)}${e.label?`: ${esc(e.label)}`:''} <span class="muted">(${esc(DZESTYLE[e.style]||'request')})</span></li>`).join('')}</ol>
${D.flows.map(fl=>`<h5>Flow: ${esc(fl.name)}</h5><ol>${fl.steps.map(s=>`<li>${esc(by[s.from].label)} to ${esc(by[s.to].label)}${s.say?`: ${esc(dzCap(s.say))}`:''}</li>`).join('')}</ol>`).join('')}</details>`}
const dzCap=s=>{s=dzStr(s).trim();return s?s[0].toUpperCase()+s.slice(1):s};
const dzWideQ=()=>!window.matchMedia||matchMedia('(min-width:700px)').matches;
/* a figure is drawn after it is in the page, at the width it really has; it is redrawn when the width changes */
function dzFigure(D,seed,cap){
  if(!D)return'';const id='dzf'+(++dzFigN);DZFIG[id]={D,G:null,cw:0,flow:0,step:-1,timer:0,seed};
  const fl=D.flows,pl=REDUCED?'':`<button type="button" class="btn sm dz-pb" data-fa="play" aria-label="Play the request"><span>▶ Play<span class="dz-lg"> the request</span></span></button>`;
  return`<figure class="dz-fig" id="${id}">${cap?`<figcaption class="dz-cap">${esc(cap)}</figcaption>`:''}
${fl.length>1?`<p class="dz-fsel"><label for="${id}q">Request to play</label><select id="${id}q" data-fsel>${fl.map((f,i)=>`<option value="${i}">${esc(f.name)}</option>`).join('')}</select></p>`:fl.length?`<p class="dz-fname"><b>Request:</b> ${esc(fl[0].name)}</p>`:''}
<div class="dz-panw"><div class="dz-pan" tabindex="0" role="group" aria-label="Architecture diagram.${fl.length?' Left and right arrow keys step through the request.':''}"></div><span class="dz-scue" aria-hidden="true">scroll →</span></div>
${fl.length?`<div class="dz-play" data-dzf="${id}"><p class="dz-say" aria-live="polite"></p><div class="dz-ctl" role="group" aria-label="Play the request">${pl}<button type="button" class="btn sm ghost dz-ib" data-fa="prev" aria-label="Previous step" title="Previous step"><span>◀<span class="dz-lg"> Back</span></span></button><button type="button" class="btn sm${REDUCED?'':' ghost'} dz-ib" data-fa="next" aria-label="Next step" title="Next step">${REDUCED?'Next step ▶':'<span><span class="dz-lg">Next </span>▶</span>'}</button><button type="button" class="btn sm ghost dz-ib" data-fa="reset" aria-label="Restart" title="Restart">↺</button><button type="button" class="btn sm ghost dz-fitb" data-fa="fit" aria-pressed="false">Fit to width</button></div></div>`:`<div class="dz-ctl dz-ctl0"><button type="button" class="btn sm ghost dz-fitb" data-fa="fit" aria-pressed="false">Fit to width</button></div>`}
<div class="dz-ekey"></div>
<div class="dz-leg" aria-hidden="true"><span><i class="l-sync"></i>request</span><span><i class="l-async"></i>async message</span><span><i class="l-rep"></i>replication</span><span><i class="l-dash"></i>optional path</span></div>
${dzAlt(D)}</figure>`}
function dzFigLayout(id,force){const F=DZFIG[id],el=document.getElementById(id);if(!F||!el)return;const pan=el.querySelector('.dz-pan');
  const wide=dzWideQ(),cw=pan.clientWidth||Math.max(240,innerWidth-56);
  if(!force&&F.G&&(wide?F.G.mode==='wide':F.G.mode==='phone'&&Math.abs(F.cw-cw)<4))return;
  const{svg,G,key}=dzSvg(F.D,F.seed,wide?null:dzPhoneGeo(F.D,cw));F.G=G;F.cw=cw;pan.innerHTML=svg;el.querySelector('.dz-ekey').innerHTML=key;
  el.classList.toggle('phone',!wide);if(!wide)el.classList.remove('fit');dzFigOvf(el);dzFlowDraw(id,false)}
function dzFigOvf(el){const pan=el.querySelector('.dz-pan');const o=pan.scrollWidth>pan.clientWidth+2;el.classList.toggle('ovf',o);el.classList.toggle('atend',o&&pan.scrollLeft+pan.clientWidth>=pan.scrollWidth-4)}
let dzRsz=0;addEventListener('resize',()=>{clearTimeout(dzRsz);dzRsz=setTimeout(()=>Object.keys(DZFIG).forEach(id=>dzFigLayout(id)),140)});
if(document.fonts&&document.fonts.ready)document.fonts.ready.then(()=>{dzCtx=null;Object.keys(DZFIG).forEach(id=>dzFigLayout(id,true))});
function dzFlowDraw(id,animate){
  const F=DZFIG[id],el=document.getElementById(id);if(!F||!el||!F.G)return;
  const fl=F.D.flows[F.flow],ov=el.querySelector('.dz-ov'),say=el.querySelector('.dz-say'),by=Object.fromEntries(F.D.nodes.map(n=>[n.id,n]));if(!fl||!ov)return;
  const P=skPen(F.seed+'ov'+F.step),f=v=>Math.round(v*10)/10,ph=F.G.mode==='phone',M=pts=>'M'+pts.map(p=>`${f(p[0])},${f(p[1])}`).join('L');let g='';
  for(let i=0;i<F.step&&i<fl.steps.length;i++){const s=fl.steps[i];g+=`<path class="dz-done" d="${M(dzPts(F.G,s.from,s.to))}"/>`}
  el.querySelectorAll('.dz-n').forEach(n=>n.classList.remove('on'));
  if(F.step>=0){const s=fl.steps[F.step],pts=dzPts(F.G,s.from,s.to),a=pts[pts.length-2],b=pts[pts.length-1];
    g+=`<path class="dz-hot" d="${ph?dzPoly(P,pts)+P.head(b[0],b[1],Math.atan2(b[1]-a[1],b[0]-a[0]),9):P.arrow(a[0],a[1],b[0],b[1],.4)}"/>`;
    g+=animate&&!REDUCED?`<circle class="dz-tok" r="${ph?7:9}"><animateMotion begin="indefinite" dur="0.9s" fill="freeze" calcMode="spline" keyTimes="0;1" keySplines=".4 0 .2 1" path="${M(pts)}"/></circle>`:`<circle class="dz-tok" r="${ph?7:9}" cx="${f(b[0])}" cy="${f(b[1])}"/>`;
    [s.from,s.to].forEach(k=>el.querySelector(`.dz-n[data-n="${CSS.escape(k)}"]`)?.classList.add('on'))}
  ov.innerHTML=g;const am=ov.querySelector('animateMotion');if(am&&am.beginElement)try{am.beginElement()}catch(e){/* no SMIL */}
  if(say)say.innerHTML=F.step<0?`${fl.steps.length} steps. ${REDUCED?'Use Next step':'Press Play the request'} to follow it hop by hop.`:`<b>Step ${F.step+1} of ${fl.steps.length}: ${esc(by[fl.steps[F.step].from].label)} → ${esc(by[fl.steps[F.step].to].label)}.</b> ${esc(dzCap(fl.steps[F.step].say))}`;
  const pb=el.querySelector('[data-fa=play]');if(pb){pb.innerHTML='<span>'+(F.timer?'❚❚ Pause':F.step>=fl.steps.length-1?'↺ Play<span class="dz-lg"> again</span>':'▶ Play<span class="dz-lg"> the request</span>')+'</span>';pb.setAttribute('aria-label',F.timer?'Pause':F.step>=fl.steps.length-1?'Play again':'Play the request')}
  if(F.step<0||!animate&&!F.user)return;F.user=false;
  const pan=el.querySelector('.dz-pan');
  if(!ph&&pan.scrollWidth>pan.clientWidth+2){const sv=pan.querySelector('svg'),sc=sv.getBoundingClientRect().width/F.G.W,s=fl.steps[F.step],cx=(F.G.pos[s.from][0]+F.G.pos[s.to][0])/2*sc;pan.scrollTo({left:Math.max(0,cx-pan.clientWidth/2),behavior:REDUCED?'auto':'smooth'})}
  /* keep the moving hop on screen, above the sticky caption and buttons */
  const hot=ov.querySelector('.dz-hot'),v=document.getElementById('v-design'),bar=el.querySelector('.dz-play'),s=fl.steps[F.step];if(!hot||!v)return;
  const nb=k=>{const n=el.querySelector(`.dz-n[data-n="${CSS.escape(k)}"] .dz-box`);return n?n.getBoundingClientRect():null},rs=[hot.getBoundingClientRect(),nb(s.from),nb(s.to)].filter(Boolean),dst=nb(s.to)||rs[0];
  const top=Math.min(80,innerHeight*.12),bot=(bar?Math.min(innerHeight,bar.getBoundingClientRect().top):innerHeight-100)-8,r={top:Math.min(...rs.map(x=>x.top)),bottom:Math.max(...rs.map(x=>x.bottom))};
  /* the whole hop if it fits between the top bar and the player, else the node it arrives at */
  let dy=0;if(r.bottom-r.top<=bot-top){if(r.top<top)dy=r.top-top-12;else if(r.bottom>bot)dy=r.bottom-bot+12}else if(dst.bottom>bot||dst.top<top)dy=dst.bottom-bot+16;
  if(dy)v.scrollBy({top:dy,behavior:REDUCED?'auto':'smooth'})}
function dzFlowStop(id){const F=DZFIG[id];if(F&&F.timer){clearInterval(F.timer);F.timer=0}}
function dzFlowAct(id,a,v){const F=DZFIG[id];if(!F)return;const fl=F.D.flows[F.flow],n=fl?fl.steps.length:0;
  if(a==='fit'){const el=document.getElementById(id),on=el.classList.toggle('fit');el.querySelectorAll('[data-fa=fit]').forEach(b=>b.setAttribute('aria-pressed',String(on)));dzFigOvf(el);return}
  if(a==='play'){if(F.timer){dzFlowStop(id);dzFlowDraw(id,false);return}if(F.step>=n-1)F.step=-1;F.step++;F.timer=setInterval(()=>{if(F.step>=n-1||!document.getElementById(id)){dzFlowStop(id);dzFlowDraw(id,false);return}F.step++;dzFlowDraw(id,true)},2300);dzFlowDraw(id,true);return}
  dzFlowStop(id);
  if(a==='flow'){F.flow=Math.max(0,Math.min(F.D.flows.length-1,+v||0));F.step=-1;const s=document.getElementById(id).querySelector('[data-fsel]');if(s)s.value=String(F.flow)}
  if(a==='next')F.step=Math.min(n-1,F.step+1);if(a==='prev')F.step=Math.max(-1,F.step-1);if(a==='reset')F.step=-1;
  F.user=a==='next'||a==='prev';dzFlowDraw(id,a==='next')}
function dzFlowsStopAll(){Object.keys(DZFIG).forEach(dzFlowStop)}

/* ---------- drawn fallbacks for art that has not arrived ---------- */
function dzMini(D,cls,label){if(!D)return'';const G=dzGeo(D),f=v=>Math.round(v);
  return`<svg class="dz-mini ${cls||''}" viewBox="0 0 ${G.W} ${G.H}" preserveAspectRatio="xMidYMid meet" ${label?`role="img" aria-label="${esc(label)}"`:'aria-hidden="true"'}><rect width="${G.W}" height="${G.H}" class="dz-bp"/>${D.edges.map(e=>{const[p,q]=dzEnds(G,e.from,e.to);return`<line x1="${f(p[0])}" y1="${f(p[1])}" x2="${f(q[0])}" y2="${f(q[1])}" class="dz-ml${e.style==='async'||e.style==='dashed'?' d':''}"/>`}).join('')}${D.nodes.map(n=>{const[x,y]=G.pos[n.id];return`<rect x="${f(x-DZG.nw/2)}" y="${f(y-DZG.nh/2)}" width="${DZG.nw}" height="${DZG.nh}" rx="8" fill="${DZKIND[n.kind][1]}" class="dz-mn"/><rect x="${f(x+DZG.nw/2-46)}" y="${f(y-DZG.nh/2)}" width="46" height="${DZG.nh}" rx="8" fill="#000" opacity=".14"/>`}).join('')}</svg>`}
function dzBadge(m,i,px){const c=m.color,pts=Array.from({length:24},(_,k)=>{const a=k*Math.PI/12,r=k%2?40:46;return(50+r*Math.cos(a)).toFixed(1)+','+(50+r*Math.sin(a)).toFixed(1)}).join(' ');
  return artOr('dz-mod-'+m.id,`<svg class="dz-badge" viewBox="0 0 100 100" width="${px}" height="${px}" aria-hidden="true" data-dzart="dz-mod-${esc(m.id)}"><polygon points="${pts}" fill="${c}"/><polygon points="${pts}" fill="#000" opacity=".12" transform="translate(3 4)" style="mix-blend-mode:multiply"/><circle cx="50" cy="50" r="31" fill="var(--sheet)"/><g transform="translate(30 19)" style="color:${c}">${dzDood(m.icon,'mod'+m.id,40,'dz-bico')}</g><text x="50" y="75" text-anchor="middle" class="dz-bnum">${i+1}</text></svg>`,'dz-badge','')}
function dzHeroArt(){const blk=(x,y,w,h,d,c)=>`<polygon points="${x},${y} ${x+w},${y-w/2} ${x+w+d},${y-w/2+d/2} ${x+d},${y+d/2}" fill="${mix(c,'#ffffff',.25)}"/><polygon points="${x},${y} ${x+d},${y+d/2} ${x+d},${y+d/2+h} ${x},${y+h}" fill="${mix(c,'#000000',.12)}"/><polygon points="${x+d},${y+d/2} ${x+w+d},${y-w/2+d/2} ${x+w+d},${y-w/2+d/2+h} ${x+d},${y+d/2+h}" fill="${mix(c,'#000000',.3)}"/>`;
  return`<svg class="dz-heroart" viewBox="0 0 640 360" role="img" aria-label="Paper illustration: a blueprint sheet on a kraft desk with paper servers, a database and arrows between them" data-dzart="dz-hero"><rect width="640" height="360" fill="var(--kraft)"/><g transform="rotate(-3 320 180)"><rect x="70" y="40" width="500" height="290" rx="6" fill="#2f5d9a"/><path d="${Array.from({length:12},(_,i)=>`M${70+i*42},40V330`).join('')}${Array.from({length:7},(_,i)=>`M70,${40+i*42}H570`).join('')}" stroke="#ffffff" stroke-opacity=".14"/>
<path d="M150,250 C210,170 260,250 320,190 S430,150 480,120" fill="none" stroke="#fffdf8" stroke-width="3" stroke-dasharray="3 9" stroke-linecap="round"/></g>
${blk(120,232,70,46,40,'#e07a5f')}${blk(250,210,64,70,36,'#e88cb0')}${blk(262,170,64,30,36,'#e88cb0')}${blk(380,196,70,40,40,'#f0b43c')}
<g transform="translate(470 112)"><ellipse cx="44" cy="0" rx="44" ry="16" fill="#5fbab4"/><rect x="0" y="0" width="88" height="78" fill="#3a9e98"/><rect x="44" y="0" width="44" height="78" fill="#000" opacity=".18"/><ellipse cx="44" cy="78" rx="44" ry="16" fill="#3a9e98"/><ellipse cx="44" cy="0" rx="44" ry="16" fill="#7fd0c9"/></g>
<path d="M548,300 L612,236 L622,246 L558,310 Z" fill="#f0b43c"/><path d="M548,300 L540,318 L558,310 Z" fill="#2b2420"/><rect x="250" y="20" width="110" height="26" fill="var(--tape)" transform="rotate(-4 300 30)"/></svg>`}
function dzGameArt(id){const c=['#e88cb0','#f0b43c','#3a9e98','#5a7ec8','#8e6cc2','#c94b5f','#a8794c','#e07a5f'][Math.max(0,DZGAMES.findIndex(g=>g[0]===id))%8],P=skPen('g'+id);
  const b=(x,y,w,h,col)=>`<polygon points="${x},${y} ${x+w},${y-w*.5} ${x+w*2},${y} ${x+w},${y+w*.5}" fill="${mix(col,'#ffffff',.3)}"/><polygon points="${x},${y} ${x+w},${y+w*.5} ${x+w},${y+w*.5+h} ${x},${y+h}" fill="${mix(col,'#000000',.08)}"/><polygon points="${x+w},${y+w*.5} ${x+w*2},${y} ${x+w*2},${y+h} ${x+w},${y+w*.5+h}" fill="${mix(col,'#000000',.28)}"/>`;
  const r=rng(skSeed(id));let g=`<rect width="320" height="180" class="dz-gsky"/><polygon points="20,120 160,50 300,120 160,190" fill="${mix(c,'#ffffff',.55)}" opacity=".7"/>`;
  for(let i=0;i<5;i++){const x=60+i*40+(r()*8|0),y=120-(i%2)*22-(r()*6|0);g+=b(x,y-30,18,20+(r()*30|0),i%2?c:mix(c,'#5a7ec8',.4))}
  return`<svg class="dz-gart" viewBox="0 0 320 180" aria-hidden="true" data-dzart="dzg-${esc(id)}">${g}<path d="${P.curveArrow([[40,40],[120,20],[200,36],[270,24]])}" class="dz-garr"/></svg>`}
function dzTopicArt(t,m){return artOr('dz-'+t.id,t.diagram?`<div data-dzart="dz-${esc(t.id)}" class="dz-tart">${dzMini(t.diagram,'','')}</div>`:`<div class="dz-tart plain" data-dzart="dz-${esc(t.id)}" style="--mc:${m.color}">${dzDood(m.icon,'ta'+t.id,96,'dz-tico')}</div>`,'dz-tpic','')}
/* art that arrives after the page drew its fallback replaces it in place */
function dzArtSwap(){document.querySelectorAll('#v-design [data-dzart]').forEach(el=>{const id=el.dataset.dzart;if(!ARTIX[id])return;const cls=el.classList.contains('dz-badge')?'dz-badge':el.classList.contains('dz-heroart')?'dz-heroimg':el.classList.contains('dz-gart')?'dz-gimg':el.classList.contains('dz-tart')?'dz-tpic':el.closest('.dz-case')?'dz-cimg':'';el.outerHTML=artImg(id,cls,el.getAttribute('aria-label')?undefined:'')})}

/* ---------- pieces shared by topic and case pages ---------- */
/* a drill is answered once: a right answer locks it and pays 5 XP the first time only; a wrong one shows the pick, the right option and
   the reason, and offers a deliberate retry. Both survive a reload (S.design.drill and S.design.pick). */
function dzDrillHtml(d,k,i){const st=dzSt(),prev=st.drill[k],pick=Number.isInteger(st.pick[k])?st.pick[k]:prev===1?+d.answer:-1,done=prev===1||prev===0,ans=+d.answer;
  return`<div class="gcheck dz-drill" data-dq="${esc(k)}" data-ans="${ans}"${done?' data-done="1"':''}><p><b>${i+1}.</b> ${dzMdi(d.q)}${done?` <span class="donepill${prev?'':' no'}">${prev?'answered right':'missed'}</span>`:''}</p><div class="gopts">${d.options.map((o,j)=>`<button type="button" class="opt${done&&j===ans?' right':''}${done&&j===pick&&j!==ans?' wrong':''}" data-da="${j}"${done?' disabled':''}>${dzMdi(o)}</button>`).join('')}</div><p class="gwhy"${done?'':' hidden'}>${done?`<b>${prev?'Right.':'Not quite.'}</b> `:''}${dzMdi(d.why||'')}</p>${prev===0?`<p class="dz-retry"><button type="button" class="btn sm ghost" data-dretry="${esc(k)}">Try this one again</button></p>`:''}</div>`}
function dzDrills(ds,key){ds=dzArr(ds).filter(d=>d&&d.q&&Array.isArray(d.options));if(!ds.length)return'';
  const got=ds.filter((_,i)=>dzRight(key+':'+i)).length;
  return`<section class="dz-sec" id="dzs-drills" aria-labelledby="dzh-drills"><h3 id="dzh-drills">Drills <span class="muted small">${got} of ${ds.length} right so far</span></h3>${ds.map((d,i)=>dzDrillHtml(d,key+':'+i,i)).join('')}</section>`}
function dzTradeoffs(ts){ts=dzArr(ts).filter(t=>t&&t.choice);if(!ts.length)return'';
  return`<section class="dz-sec" id="dzs-trade" aria-labelledby="dzh-trade"><h3 id="dzh-trade">Trade-offs</h3><div class="gtable"><table class="dz-tt"><thead><tr><th scope="col">Choice</th><th scope="col">Gains</th><th scope="col">Costs</th></tr></thead><tbody>${ts.map(t=>`<tr><th scope="row">${dzMdi(t.choice)}</th><td>${dzMdi(t.pro||'')}</td><td>${dzMdi(t.con||'')}</td></tr>`).join('')}</tbody></table></div></section>`}
const dzList=(id,title,xs,cls)=>{xs=dzArr(xs).filter(x=>typeof x==='string'&&x);return xs.length?`<section class="dz-sec" id="dzs-${id}" aria-labelledby="dzh-${id}"><h3 id="dzh-${id}">${title}</h3><ul class="${cls||''}">${xs.map(x=>`<li>${dzMdi(x)}</li>`).join('')}</ul></section>`:''};
/* interview questions: a reveal per question when the topic carries interview_answers (same order), else a plain list */
function dzInterview(x){const qs=dzArr(x.interview).filter(q=>typeof q==='string'&&q);if(!qs.length)return'';const as=dzArr(x.interview_answers),A=i=>typeof as[i]==='string'&&as[i].trim()?as[i]:'',any=qs.some((_,i)=>A(i));
  return`<section class="dz-sec" id="dzs-int" aria-labelledby="dzh-int"><h3 id="dzh-int">Interview questions</h3><p class="small muted">${any?'Answer each one out loud first. Then open the model answer and compare it with yours.':'Answer out loud first, then check against the chapter.'}</p><ol class="dz-int">${qs.map((q,i)=>`<li><p class="dz-q">${dzMdi(q)}</p>${A(i)?`<details class="dz-qa"><summary>Think first, then show a model answer</summary><div class="dz-qab">${dzMd(A(i))}</div></details>`:''}</li>`).join('')}</ol></section>`}
function dzRelated(r,self){r=r&&typeof r==='object'?r:{};const out=[];
  dzArr(r.topics).forEach(id=>{const t=DZ&&DZ.tix[id];if(t&&id!==self)out.push(`<a class="chip" href="#design-${esc(id)}"><span class="pk">Topic</span>${esc(t.title)}</a>`)});
  dzArr(r.cases).forEach(id=>{const c=DZ&&DZ.cix[id];if(c)out.push(`<a class="chip" href="#design-case-${esc(id)}"><span class="pk">Case</span>${esc(c.title)}</a>`)});
  dzArr(r.games).forEach(id=>{const g=DZGIX[id];if(g)out.push(`<a class="chip" href="#design-game-${esc(id)}"><span class="pk">Game</span>${esc(g[1])}</a>`)});
  dzArr(r.algos).forEach(id=>{const a=(ALGIX||[]).find(x=>x[0]===id);if(a||!ALGIX)out.push(`<a class="chip" href="#lab-${esc(id)}"><span class="pk">Lab</span>${esc(a?a[1]:id.replace(/-/g,' '))}</a>`)});
  dzArr(r.skills).forEach(id=>{const n=NODE[id];if(n)out.push(`<a class="chip" href="#skill-${slugOf(id)}" style="--dc:${DOM[n.d].color}"><span class="pk">Skill</span>${esc(n.s)}</a>`)});
  return out.length?`<section class="dz-sec" id="dzs-rel" aria-labelledby="dzh-rel"><h3 id="dzh-rel">Related</h3><div class="dz-rel">${out.join('')}</div></section>`:''}
const dzTop=(trail,title,right)=>`<div class="dz-top"><nav class="crumb" aria-label="Breadcrumb"><a href="#design">System Design Studio</a>${trail.map(([h,l])=>`<span aria-hidden="true">/</span><a href="${h}"${h==='#design'?` data-dzjump2="${esc(l)}"`:''}>${esc(l)}</a>`).join('')}<span aria-hidden="true">/</span><span class="dz-here">${esc(title)}</span></nav><div class="rnav">${right||''}<a class="btn sm ghost icon" href="#design" aria-label="Back to the Studio">${ic('close',18)}</a></div></div>`;
/* reading time: prose at about 200 words a minute, plus the numbers, the diagram and the drills */
function dzMinutes(x,extra){const w=s=>dzStr(s).split(/\s+/).filter(Boolean).length,ls=a=>dzArr(a).reduce((n,s)=>n+(typeof s==='string'?w(s):0),0);
  let n=w(x.body)+w(x.analogy)+w(x.walkthrough)+w(x.summary)+(x.example?w(x.example.body):0)+ls(x.mistakes)+ls(x.interview)+ls(x.bottlenecks)+ls(x.extensions)
    +dzArr(x.deep_dives).reduce((a,d)=>a+w(d&&d.body),0)+dzArr(x.tradeoffs).reduce((a,t)=>a+w(t&&t.choice)+w(t&&t.pro)+w(t&&t.con),0);
  const figs=(x.diagram?1:0)+dzArr(x.deep_dives).filter(d=>d&&d.diagram).length;
  return Math.max(3,Math.round(n/200+figs*2+dzArr(x.drills).length*.6+dzArr(x.estimates).length*.3+(extra||0)))}
/* "Continue where you left off": the page opened last, and where the reader was on it */
function dzRemember(k,id){const z=dzSt();z.last={k,id,pos:z.last&&z.last.k===k&&z.last.id===id?+z.last.pos||0:0};if(k==='topic'&&!dzRead(id))z.open[id]=1}
function dzMarkRead(id){const z=dzSt();if(ROUTE!=='design'||!DZROUTE||DZROUTE.k!=='topic'||DZROUTE.id!==id||z.read[id]===1)return;z.read[id]=1;delete z.open[id];save();
  const s=$('#dzStat');if(s)s.innerHTML='<b class="dz-rd">✓ read</b>';const T=DZ.topics,n=T.filter(t=>dzRead(t.id)).length;toast(`Chapter read: ${n} of ${T.length} in the Studio`)}
let dzIO=null,DZRESUME=false,dzPosT=0;
function dzWatchEnd(id){if(dzIO){dzIO.disconnect();dzIO=null}const end=$('#dzEnd');if(!end||dzRead(id)||!window.IntersectionObserver)return;
  dzIO=new IntersectionObserver(es=>{if(es.some(e=>e.isIntersecting)){dzMarkRead(id);if(dzIO){dzIO.disconnect();dzIO=null}}},{root:$('#v-design'),threshold:.5});dzIO.observe(end)}

/* ---------- pages ---------- */
let DZCF='all';
function dzHome(){
  const host=$('#dzView');const T=DZ?DZ.topics:[],C=DZ?DZ.cases:[],st=dzSt();
  const readN=T.filter(t=>dzRead(t.id)).length,pct=T.length?Math.round(readN/T.length*100):0,dr=Object.values(st.drill).filter(v=>v===1).length;
  const mods=(DZ?DZ.mods:DZMOD.map(([id,title,icon],i)=>({id,title,blurb:'',icon,color:DZMCOL[i]})));
  /* where to carry on: the page opened last (unless it is finished), else the next unread chapter after it */
  let cont='';const L=st.last,first=T.find(t=>!dzRead(t.id));
  if(L&&L.k==='case'&&DZ&&DZ.cix[L.id])cont=`<a class="btn" href="#design-case-${esc(L.id)}" data-dzresume>Continue where you left off: ${esc(DZ.cix[L.id].title)}</a>`;
  else if(L&&L.k==='topic'&&DZ&&DZ.tix[L.id]){const i=T.findIndex(t=>t.id===L.id),nx=dzRead(L.id)?T.slice(i+1).find(t=>!dzRead(t.id))||first:T[i];
    if(nx)cont=nx.id===L.id?`<a class="btn" href="#design-${esc(nx.id)}" data-dzresume>Continue where you left off: ${esc(nx.title)}</a>`:`<a class="btn" href="#design-${esc(nx.id)}">Up next: ${esc(nx.title)}</a>`}
  if(!cont&&first)cont=`<a class="btn" href="#design-${esc(first.id)}">${readN?'Up next':'Start'}: ${esc(first.title)}</a>`;
  const dm=m=>{const ts=T.filter(t=>t.module===m.id),rd=ts.filter(t=>dzRead(t.id)).length,dk=ts.reduce((a,t)=>a+dzArr(t.drills).length,0),dg=ts.reduce((a,t)=>a+dzArr(t.drills).filter((_,i)=>dzRight(`t:${t.id}:${i}`)).length,0);return{ts,rd,dk,dg}};
  const cases=C.filter(c=>DZCF==='all'||(c.difficulty||'core')===DZCF);
  host.innerHTML=`<div class="dz-home">
<section class="dz-hero sheet">${artOr('dz-hero',dzHeroArt(),'dz-heroimg','Paper illustration: the System Design Studio')}<div class="dz-htxt"><p class="kicker">Studio</p><h1 id="dzH" tabindex="-1">System Design Studio</h1>
<p class="lead">How large systems are built, end to end: estimates, the network edge, data, caching, queues, reliability and the distributed-systems core, with ${C.length||18} worked case studies and games where the numbers behave like real systems.</p>
${T.length?`<div class="dz-over"><div class="dz-prog dz-progall" role="img" aria-label="${pct}% of the chapters read"><i style="width:${pct}%"></i></div><p class="dz-pct"><b>${pct}%</b> of the path read · ${readN} of ${T.length} chapters · ${dr} drill${dr===1?'':'s'} right · ${Object.keys(st.cases).length} of ${C.length} cases opened</p></div>`:''}
<div class="dz-stats"><span><b>${T.length||61}</b> chapters</span><span><b>${C.length||18}</b> case studies</span><span><b>${DZGAMES.length}</b> games</span></div>
<div class="acts">${cont}<a class="btn ghost" href="#design-game-scale-quest">Play Scale Quest</a></div></div></section>
${DZ&&(DZ.missing.topics||DZ.missing.cases)?`<p class="empty">${DZ.missing.topics&&DZ.missing.cases?'The chapters and case studies':DZ.missing.topics?'The chapters':'The case studies'} are still being written. The games below are ready to play.</p>`:!DZ?`<p class="empty" id="dzWait">Unfolding the Studio…</p>`:''}
${T.length||C.length?`<div class="dz-search"><label class="vh" for="dzQ">Search the Studio</label><input id="dzQ" type="search" placeholder="Search chapters and case studies, e.g. quorum, cache, feed" autocomplete="off" value="${esc(DZQ)}"><div id="dzRes" aria-live="polite"></div></div>`:''}
${T.length?`<h2 class="dz-h2" id="dzPathH">The path: ${mods.length} modules</h2>${ARTIX['dz-map']?`<figure class="dz-map">${artImg('dz-map','dz-mapimg','')}</figure>`:''}
<ol class="dz-trail" aria-label="Jump to a module">${mods.map((m,i)=>{const{ts,rd}=dm(m);return`<li><button type="button" class="dz-stop" data-dzjump="dzm-${esc(m.id)}" style="--mc:${m.color}"><span class="dz-ring" style="--p:${ts.length?Math.round(rd/ts.length*100):0}">${dzBadge(m,i,62)}</span><span>${esc(m.title)}</span><small>${rd}/${ts.length}<span class="vh"> read</span></small></button></li>`}).join('')}</ol>
<p class="dz-legend small muted"><span><span class="dz-dg">◇</span> has a diagram to play</span><span><i class="dz-dot on"></i> read</span><span><i class="dz-dot op"></i> opened, not finished</span><span><i class="dz-dot"></i> not started</span></p>
<ol class="dz-path">${mods.map((m,i)=>{const{ts,rd,dk,dg}=dm(m),p=ts.length?Math.round(rd/ts.length*100):0;return`<li class="dz-mod" id="dzm-${esc(m.id)}" style="--mc:${m.color}">${dzBadge(m,i,72)}<div class="dz-mbody"><p class="dz-mk">Module ${i+1}</p><h3>${esc(m.title)}</h3>${m.blurb?`<p class="muted">${esc(m.blurb)}</p>`:''}
<div class="dz-prog" role="img" aria-label="${rd} of ${ts.length} chapters read"><i style="width:${p}%"></i></div><p class="small dz-mstat"><b>${p}%</b> · ${rd} of ${ts.length} read${dk?` · ${dg} of ${dk} drills right`:''}</p>
<ul class="dz-tl">${ts.map(t=>{const r=dzRead(t.id),o=!r&&st.open[t.id];return`<li><a href="#design-${esc(t.id)}" class="${r?'done':o?'opened':''}">${esc(t.title)}${t.diagram?'<span class="dz-dg" title="has a diagram to play" aria-label=", has a diagram to play">◇</span>':''}${r?'<span class="vh"> (read)</span>':o?'<span class="vh"> (opened)</span>':''}</a></li>`}).join('')}</ul></div></li>`}).join('')}</ol>`:''}
${C.length?`<h2 class="dz-h2" id="dzCasesH">Case studies</h2><p class="muted">Each one runs from requirements and estimates to the API, data model, architecture, deep dives and trade-offs. Open one and press <b>Practise this case</b> to try it under interview conditions first.</p>
<div class="pills dz-cf" role="group" aria-label="Show case studies by difficulty">${[['all','All'],['starter','Starter'],['core','Core'],['advanced','Advanced']].map(([k,l])=>`<button type="button" class="pill" data-dzcf="${k}" aria-pressed="${DZCF===k}">${l} <span class="muted">${k==='all'?C.length:C.filter(c=>(c.difficulty||'core')===k).length}</span></button>`).join('')}</div>
<div class="dz-cases">${cases.map(c=>`<a class="dz-case sheet" href="#design-case-${esc(c.id)}">${artOr('dzc-'+c.id,c.diagram?`<div class="dz-cfb" data-dzart="dzc-${esc(c.id)}">${dzMini(c.diagram)}</div>`:'','dz-cimg','')}<span class="dz-ctx"><span class="dz-diff d-${esc(c.difficulty||'core')}">${esc(DZDIFF[c.difficulty]||'Core')}</span><b>${esc(c.title)}</b><span class="small muted">${esc(c.summary||'')}</span></span>${st.cases[c.id]?'<i class="dz-ok" aria-label="opened">✓</i>':''}</a>`).join('')}</div>`:''}
<h2 class="dz-h2" id="dzGamesH">Games</h2><p class="muted">Each game has a sandbox and challenge levels; every level adds one idea.</p>
<div class="dz-games">${DZGAMES.map(([id,name,idea])=>{const ok=dzGameShipped(id),r=S.sims[id],n=r?Object.keys(r.won).length:0;return`<article class="dz-game sheet${ok?'':' soon'}">${artOr('dzg-'+id,dzGameArt(id),'dz-gimg','')}<h3>${esc(name)}</h3><p class="small">${esc(idea)}</p>${ok?`<a class="btn sm" href="#design-game-${esc(id)}">Play</a>${n?`<span class="donepill">${n} level${n>1?'s':''} cleared</span>`:''}`:'<span class="dz-soon">Coming soon</span>'}</article>`}).join('')}</div></div>`;
  dzSearch();
  if(DZJUMP){const el=document.getElementById(DZJUMP);DZJUMP=null;if(el)setTimeout(()=>el.scrollIntoView({block:'start',behavior:REDUCED?'auto':'smooth'}),60)}
}
function dzSearch(){const box=$('#dzRes');if(!box||!DZ)return;const q=DZQ.trim().toLowerCase();if(!q){box.innerHTML='';return}
  const toks=q.split(/\s+/),hit=x=>toks.every(t=>x.toLowerCase().includes(t));
  const ts=DZ.topics.filter(t=>hit(t.title+' '+(t.summary||'')+' '+(t.id))),cs=DZ.cases.filter(c=>hit(c.title+' '+(c.summary||'')));
  box.innerHTML=ts.length+cs.length?`<ul class="dz-hits">${cs.map(c=>`<li><a href="#design-case-${esc(c.id)}"><span class="pk">Case</span><b>${esc(c.title)}</b><small>${esc(c.summary||'')}</small></a></li>`).join('')}${ts.map(t=>`<li><a href="#design-${esc(t.id)}"><span class="pk">${esc(dzMod(t.module).title)}</span><b>${esc(t.title)}</b><small>${esc(t.summary||'')}</small></a></li>`).join('')}</ul>`:`<p class="muted">Nothing matches “${esc(DZQ)}”.</p>`}
function dzTopic(id){
  const host=$('#dzView'),T=DZ.topics,i=T.findIndex(t=>t.id===id);
  if(i<0){host.innerHTML=dzTop([],'Not found')+`<p class="empty">That chapter is not here yet. <a href="#design">Back to the Studio</a></p>`;return}
  const t=T[i],m=dzMod(t.module),mi=Math.max(0,DZ.mods.findIndex(x=>x.id===m.id)),prev=T[i-1],next=T[i+1],ex=t.example&&typeof t.example==='object'?t.example:null;
  const was=dzRead(id);dzRemember('topic',id);save();
  host.innerHTML=dzTop([['#design',`Module ${mi+1}: ${m.title}`]],t.title,`${prev?`<a class="btn sm ghost" href="#design-${esc(prev.id)}" aria-label="Previous chapter: ${esc(prev.title)}">&larr; Previous</a>`:''}${next?`<a class="btn sm ghost" href="#design-${esc(next.id)}" aria-label="Next chapter: ${esc(next.title)}">Next &rarr;</a>`:''}`)+`
<article class="dz-page" style="--dc:${m.color};--mc:${m.color}">
<header class="dz-th sheet">${dzTopicArt(t,m)}<div><p class="kicker">Module ${mi+1} · ${esc(m.title)} · <span class="dz-lv lv-${esc(t.level||'core')}">${esc(DZLV[t.level]||'Core')}</span></p><h1 id="dzH" tabindex="-1">${esc(t.title)}</h1>${t.summary?`<p class="lead">${dzMdi(t.summary)}</p>`:''}
<p class="small muted dz-meta">Chapter ${i+1} of ${T.length} · about ${dzMinutes(t)} min${t.diagram?' · a diagram to play':''}${dzArr(t.drills).length?` · ${dzArr(t.drills).length} drills`:''} · <span id="dzStat">${was?'<b class="dz-rd">✓ read</b>':'opened: reach the end or answer the drills to mark it read'}</span></p></div></header>
<div class="dz-col">
${t.body?`<section class="dz-sec dz-prose sheet">${dzMd(t.body)}</section>`:''}
${t.analogy?`<div class="ganalogy dz-pic"><b>Picture it</b><p>${dzMdi(t.analogy)}</p></div>`:''}
${ex?`<section class="dz-sec gex dz-ex" aria-labelledby="dzh-ex"><h3 id="dzh-ex">Worked example${ex.title?`: ${dzMdi(ex.title)}`:''}</h3>${dzMd(ex.body||'')}</section>`:''}
${dzArr(t.estimates).length?`<section class="dz-sec" id="dzs-est" aria-labelledby="dzh-est"><h3 id="dzh-est">The numbers</h3>${dzEstimates(t.estimates)}</section>`:''}</div>
${t.diagram?`<section class="dz-sec dz-wide" id="dzs-arch" aria-labelledby="dzh-dia"><h3 id="dzh-dia">The picture</h3>${dzFigure(t.diagram,'t'+t.id)}</section>`:''}
<div class="dz-col">${dzTradeoffs(t.tradeoffs)}${dzList('mis','Common mistakes',t.mistakes,'gmis')}
${dzInterview(t)}
${dzDrills(t.drills,'t:'+t.id)}${dzRelated(t.related,t.id)}
<nav class="dz-pn" id="dzEnd" aria-label="Chapters">${prev?`<a class="sheet" href="#design-${esc(prev.id)}"><small>&larr; Previous</small><b>${esc(prev.title)}</b></a>`:'<span></span>'}${next?`<a class="sheet nx" href="#design-${esc(next.id)}"><small>Next &rarr;</small><b>${esc(next.title)}</b></a>`:`<a class="sheet nx" href="#design"><small>Done with the path</small><b>Back to the Studio</b></a>`}</nav></div></article>`;
  dzAfterFigs();dzWatchEnd(id);
}
/* ---------- practise a case: the worked answer hidden, a 35-minute clock, a checklist, then the answer revealed part by part ---------- */
const DZPH=[['req','Requirements',4,'Restate the problem, confirm the core features and the scale, and say what is out of scope.',['dzs-req']],
  ['est','Estimates',4,'Work out requests per second, storage and bandwidth, and say which number drives the design.',['dzs-est']],
  ['api','API',4,'Name the few calls the clients make and what each one sends and returns.',['dzs-api']],
  ['data','Data model',4,'List the records, their keys and which kind of store holds each, from the access patterns.',['dzs-data']],
  ['arch','Diagram',8,'Sketch the boxes and arrows, then walk one request through them end to end.',['dzs-arch','dzs-walk']],
  ['deep','Deep dives',8,'Pick the two hardest parts and go deep: the algorithm, the failure modes, the numbers.',['dzs-deep']],
  ['trade','Trade-offs',3,'Name the bottlenecks, what you chose, what it costs, and what you would do next.',['dzs-bott','dzs-trade']]];
const DZSOL=['dzs-est','dzs-api','dzs-data','dzs-arch','dzs-walk','dzs-deep','dzs-bott','dzs-trade','dzs-ext','dzs-mis','dzs-drills','dzs-rel'];
let DZPRAC=null;const dzLc=l=>l===l.toUpperCase()?l:l.toLowerCase();
function dzPracHtml(){const P=DZPRAC;return`<section class="dz-prac sheet" id="dzPrac" aria-labelledby="dzh-prac"><h3 id="dzh-prac">Practise this case</h3>
<p>Design it yourself first, on paper or out loud, as you would in an interview (the method is in <a href="#design-interview-framework">A four-step method for a design interview</a>). The worked answer below is hidden. Tick each part as you cover it, then reveal the worked answer one part at a time and compare it with yours.</p>
<div class="dz-timer"><span class="dz-clock" id="dzClock" role="timer" aria-label="Time left">${dzClock(P)}</span><button type="button" class="btn sm" data-pa="timer">${P.timer?'Pause the clock':P.left<35*60&&P.left>0?'Resume the clock':'Start the 35-minute clock'}</button><button type="button" class="btn sm ghost" data-pa="treset">Reset</button><span class="small muted">The clock is optional.</span></div>
<ol class="dz-chk">${DZPH.map(([k,l,mn,tip])=>`<li class="${P.rev.has(k)?'rev':''}"><label><input type="checkbox" data-pa="tick" value="${k}"${P.ticks.has(k)?' checked':''}> <b>${l}</b> <span class="muted small">about ${mn} min</span></label><p class="small">${tip}</p>${k==='req'?`<button type="button" class="btn sm ghost" data-pa="jump" data-v="dzs-req">See the requirements</button>`:`<button type="button" class="btn sm ghost" data-pa="reveal" data-v="${k}">${P.rev.has(k)?`Go to the worked ${dzLc(l)}`:`Show the worked ${dzLc(l)}`}</button>`}</li>`).join('')}</ol>
<div class="acts"><button type="button" class="btn" data-pa="next">Reveal the next part</button><button type="button" class="btn ghost" data-pa="exit">Show everything and leave practice</button></div></section>`}
const dzClock=P=>{const s=Math.max(0,Math.ceil(P.left));return s?`${String(Math.floor(s/60)).padStart(2,'0')}:${String(s%60).padStart(2,'0')}`:'Time'};
function dzPracApply(){const on=!!(DZPRAC&&DZROUTE&&DZROUTE.k==='case'&&DZPRAC.id===DZROUTE.id),art=$('#dzView .dz-casep');if(!art)return;art.classList.toggle('prac',on);
  const box=$('#dzPracBox');if(box)box.innerHTML=on?dzPracHtml():'';
  const shown=new Set(on?DZPH.filter(p=>DZPRAC.rev.has(p[0])).flatMap(p=>p[4]):DZSOL);if(on&&DZPRAC.all)DZSOL.forEach(x=>shown.add(x));
  DZSOL.forEach(sid=>{const el=document.getElementById(sid);if(el)el.hidden=!shown.has(sid)});
  document.querySelectorAll('#dzView .dz-cmp').forEach(x=>x.remove());
  if(on)DZPH.forEach(([k,l],i)=>{if(!DZPRAC.rev.has(k)||k==='req')return;const el=document.getElementById(DZPH[i][4].find(s=>document.getElementById(s))||'');if(!el)return;const nx=DZPH.slice(i+1).find(p=>!DZPRAC.rev.has(p[0]));
    const h=el.querySelector('h3');(h||el).insertAdjacentHTML(h?'afterend':'afterbegin',`<div class="dz-cmp"><b>Worked ${esc(dzLc(l))}:</b> compare it with yours.<span class="acts">${nx?`<button type="button" class="btn sm" data-pa="reveal" data-v="${nx[0]}">Next: show the ${esc(dzLc(nx[1]))}</button>`:`<button type="button" class="btn sm" data-pa="exit">Show the rest</button>`}<button type="button" class="btn sm ghost" data-pa="jump" data-v="dzPrac">Back to the checklist</button></span></div>`)});
  const pb=$('#dzPracBtn');if(pb){pb.textContent=on?'Leave practice':'Practise this case';pb.setAttribute('aria-pressed',String(on))}
  const toc=$('#dzView .dz-toc');if(toc)toc.hidden=on;if(on)Object.keys(DZFIG).forEach(id=>{const el=document.getElementById(id);if(el&&el.offsetParent)dzFigLayout(id)})}
function dzPracStop(){if(DZPRAC&&DZPRAC.timer){clearInterval(DZPRAC.timer);DZPRAC.timer=0}}
function dzPracAct(a,v,el){const P=DZPRAC;const go=sid=>{const x=document.getElementById(sid);if(x)x.scrollIntoView({block:'start',behavior:REDUCED?'auto':'smooth'})};
  if(a==='start'){dzPracStop();DZPRAC={id:DZROUTE.id,rev:new Set(['req']),ticks:new Set(),left:35*60,timer:0,all:false};dzPracApply();go('dzPrac');return}
  if(!P)return;
  if(a==='exit'){dzPracStop();DZPRAC=null;dzPracApply();return}
  if(a==='tick'){el.checked?P.ticks.add(v):P.ticks.delete(v);return}
  if(a==='jump'){go(v);return}
  if(a==='timer'){if(P.timer){dzPracStop()}else{if(P.left<=0)P.left=35*60;let t0=Date.now(),l0=P.left;P.timer=setInterval(()=>{const c=$('#dzClock');if(!c||!DZPRAC||DZPRAC!==P){clearInterval(P.timer);P.timer=0;return}P.left=l0-(Date.now()-t0)/1000;c.textContent=dzClock(P);
      if(P.left<=0){dzPracStop();c.textContent='Time';toast('35 minutes are up. Wrap up, then compare with the worked answer.');const b=$('#dzPrac [data-pa=timer]');if(b)b.textContent='Start the 35-minute clock'}},1000)}
    const b=$('#dzPrac [data-pa=timer]');if(b)b.textContent=P.timer?'Pause the clock':'Resume the clock';return}
  if(a==='treset'){dzPracStop();P.left=35*60;const c=$('#dzClock');if(c)c.textContent=dzClock(P);const b=$('#dzPrac [data-pa=timer]');if(b)b.textContent='Start the 35-minute clock';return}
  if(a==='next'){const nx=DZPH.find(p=>!P.rev.has(p[0]));if(!nx){dzPracAct('exit');return}v=nx[0]}
  if(a==='reveal'||a==='next'){const ph=DZPH.find(p=>p[0]===v);if(!ph)return;P.rev.add(v);dzPracApply();const sid=ph[4].find(s=>document.getElementById(s));if(sid)go(sid)}}
function dzCase(id){
  const host=$('#dzView'),C=DZ.cases,i=C.findIndex(c=>c.id===id);
  if(i<0){host.innerHTML=dzTop([],'Not found')+`<p class="empty">That case study is not here yet. <a href="#design">Back to the Studio</a></p>`;return}
  const c=C[i],rq=c.requirements&&typeof c.requirements==='object'?c.requirements:{},prev=C[i-1],next=C[i+1];
  if(DZPRAC&&DZPRAC.id!==id){dzPracStop();DZPRAC=null}
  if(!dzSt().cases[id])dzSt().cases[id]=1;dzRemember('case',id);save();
  const secs=[['req','Requirements'],['est','Estimates'],['api','API'],['data','Data model'],['arch','Architecture'],['walk','Walkthrough'],['deep','Deep dives'],['bott','Bottlenecks'],['trade','Trade-offs'],['ext','Extensions'],['mis','Mistakes'],['int','Interview'],['drills','Drills']].filter(([k])=>k!=='int'||dzArr(c.interview).length);
  const rl=(t,xs,cls)=>dzArr(xs).length?`<div class="dz-rq ${cls}"><h4>${t}</h4><ul>${dzArr(xs).map(x=>`<li>${dzMdi(x)}</li>`).join('')}</ul></div>`:'';
  host.innerHTML=dzTop([['#design','Case studies']],c.title,`${prev?`<a class="btn sm ghost" href="#design-case-${esc(prev.id)}" aria-label="Previous case: ${esc(prev.title)}">&larr; Previous</a>`:''}${next?`<a class="btn sm ghost" href="#design-case-${esc(next.id)}" aria-label="Next case: ${esc(next.title)}">Next &rarr;</a>`:''}`)+`
<article class="dz-page dz-casep" style="--dc:#e88cb0;--mc:#e88cb0">
<header class="dz-ch sheet">${artOr('dzc-'+c.id,'','dz-cban','')}<div><p class="kicker">Case study ${i+1} of ${C.length} · <span class="dz-diff d-${esc(c.difficulty||'core')}">${esc(DZDIFF[c.difficulty]||'Core')}</span></p><h1 id="dzH" tabindex="-1">${esc(c.title)}</h1>${c.summary?`<p class="lead">${dzMdi(c.summary)}</p>`:''}
<p class="small muted dz-meta">About ${dzMinutes(c)} min to read · in an interview, about 35 min: requirements and estimates (8), API and data (8), diagram (8), deep dives (8), trade-offs (3). <a href="#design-interview-framework">The four-step method</a></p>
<p class="acts"><button type="button" class="btn" id="dzPracBtn" data-pa="toggle" aria-pressed="false">Practise this case</button></p></div></header>
<div id="dzPracBox" class="dz-col"></div>
<nav class="dz-toc" aria-label="Sections">${secs.map(([k,l])=>`<button type="button" class="chip" data-dzjump="dzs-${k}">${l}</button>`).join('')}</nav>
<div class="dz-col">
<section class="dz-sec" id="dzs-req" aria-labelledby="dzh-req"><h3 id="dzh-req">Requirements</h3><div class="dz-rqs">${rl('Functional',rq.functional,'f')}${rl('Non-functional',rq.nonfunctional,'n')}${rl('Out of scope',rq.out_of_scope,'o')}</div></section>
${dzArr(c.estimates).length?`<section class="dz-sec" id="dzs-est" aria-labelledby="dzh-est"><h3 id="dzh-est">Estimates</h3>${dzEstimates(c.estimates)}</section>`:''}
${dzArr(c.api).length?`<section class="dz-sec" id="dzs-api" aria-labelledby="dzh-api"><h3 id="dzh-api">API</h3><div class="gtable dz-apiw"><table class="dz-api"><thead><tr><th scope="col">Call</th><th scope="col">Sends</th><th scope="col">Returns</th><th scope="col">Note</th></tr></thead><tbody>${dzArr(c.api).map(a=>`<tr><th scope="row"><span class="dz-m m-${esc(String(a.method||'').toLowerCase())}">${esc(a.method||'')}</span> <code>${dzCode(a.path||'')}</code></th><td data-l="Sends">${a.body?`<code>${dzCode(a.body)}</code>`:'<span class="muted">nothing</span>'}</td><td data-l="Returns"><code>${dzCode(a.returns||'')}</code></td><td data-l="Note">${dzMdi(a.note||'')}</td></tr>`).join('')}</tbody></table></div></section>`:''}
${dzArr(c.data_model).length?`<section class="dz-sec" id="dzs-data" aria-labelledby="dzh-data"><h3 id="dzh-data">Data model</h3><div class="dz-dm">${dzArr(c.data_model).map(d=>`<div class="dz-tbl"><h4><code>${dzCode(d.name||'')}</code><span class="dz-store">${esc(d.store||'')}</span></h4><ul>${dzArr(d.fields).map(f=>`<li><code>${dzCode(f)}</code></li>`).join('')}</ul>${d.why?`<p class="small">${dzMdi(d.why)}</p>`:''}</div>`).join('')}</div></section>`:''}</div>
${c.diagram?`<section class="dz-sec dz-wide" id="dzs-arch" aria-labelledby="dzh-arch"><h3 id="dzh-arch">Architecture</h3>${dzFigure(c.diagram,'c'+c.id)}</section>`:''}
<div class="dz-col">${c.walkthrough?`<section class="dz-sec dz-prose sheet" id="dzs-walk" aria-labelledby="dzh-walk"><h3 id="dzh-walk">Walkthrough</h3>${dzMd(c.walkthrough)}</section>`:''}</div>
${c.deep_dives.length?`<section class="dz-sec" id="dzs-deep" aria-labelledby="dzh-deep"><h3 id="dzh-deep" class="dz-col">Deep dives</h3>${c.deep_dives.map((d,k)=>`<div class="dz-dive"><div class="dz-col"><h4>${k+1}. ${dzMdi(d.title)}</h4>${dzMd(d.body||'')}</div>${d.diagram?dzFigure(d.diagram,'c'+c.id+'d'+k,d.title):''}</div>`).join('')}</section>`:''}
<div class="dz-col">${dzList('bott','Bottlenecks',c.bottlenecks)}${dzTradeoffs(c.tradeoffs)}${dzList('ext','Extensions',c.extensions)}${dzList('mis','Common mistakes',c.mistakes,'gmis')}
${dzInterview(c)}
${dzDrills(c.drills,'c:'+c.id)}${dzRelated(c.related)}
<nav class="dz-pn" aria-label="Case studies">${prev?`<a class="sheet" href="#design-case-${esc(prev.id)}"><small>&larr; Previous case</small><b>${esc(prev.title)}</b></a>`:'<span></span>'}${next?`<a class="sheet nx" href="#design-case-${esc(next.id)}"><small>Next case &rarr;</small><b>${esc(next.title)}</b></a>`:`<a class="sheet nx" href="#design"><small>All done</small><b>Back to the Studio</b></a>`}</nav></div></article>`;
  dzAfterFigs();dzPracApply();
}
function dzAfterFigs(){Object.keys(DZFIG).forEach(id=>{if(document.getElementById(id))dzFigLayout(id,true)})}
/* ---------- games: hosted like the sim room, with the game's backdrop by day and by night ---------- */
function dzGame(id){
  const host=$('#dzView'),g=DZGIX[id];
  if(!g){host.innerHTML=dzTop([['#design','Games']],'Not found')+`<p class="empty">There is no game called that. <a href="#design">Back to the Studio</a></p>`;return}
  if(dzInstId===id&&dzInst&&document.getElementById('dzSimHost')){dzGameSide(id);return}
  dzSimClose();
  const i=DZGAMES.indexOf(g),prev=DZGAMES[(i+7)%8],next=DZGAMES[(i+1)%8];
  host.innerHTML=dzTop([['#design','Games']],g[1],`<a class="btn sm ghost" href="#design-game-${prev[0]}">&larr; ${esc(prev[1])}</a><a class="btn sm ghost" href="#design-game-${next[0]}">${esc(next[1])} &rarr;</a>`)+`<h1 class="vh" id="dzH" tabindex="-1">${esc(g[1])}</h1>
<div class="simroom dz-groom"><div id="dzSimHost"><p class="empty">Building the scene…</p></div><aside class="side sheet" id="dzSimSide"></aside></div>`;
  dzGameSide(id);
  if(DZ&&DZ.games&&!DZ.games.includes(id)){$('#dzSimHost').innerHTML=`<div class="empty dz-soonbox">${dzGameArt(id)}<p><b>${esc(g[1])} is coming soon.</b> ${esc(g[2])}</p><p><a href="#design">Back to the Studio</a></p></div>`;return}
  dzInstId=id;
  loadSim(id).then(()=>{if(ROUTE!=='design'||dzInstId!==id||!document.getElementById('dzSimHost'))return;
    dzInst=NX.playSim($('#dzSimHost'),id,{color:DOM.swe.color,...simStart(id),reduced:REDUCED,won:i=>!!(S.sims[id]&&S.sims[id].won[i]),onWin:dzSimWin,onLoss:()=>dayLog()});dzGameSide(id)})
   .catch(()=>{if(dzInstId===id&&document.getElementById('dzSimHost'))$('#dzSimHost').innerHTML=`<div class="empty dz-soonbox">${dzGameArt(id)}<p><b>${esc(g[1])} is coming soon.</b> ${esc(g[2])}</p></div>`;dzInstId=null});
}
function dzGameSide(id){const box=$('#dzSimSide');if(!box)return;const g=DZGIX[id],def=window.NX&&NX.SIMS&&NX.SIMS[id],rec=S.sims[id]||{won:{},best:{}};
  const rel=DZ?DZ.topics.filter(t=>dzArr(t.related&&t.related.games).includes(id)).slice(0,6):[];
  box.innerHTML=`<figure class="simenv dz-env">${ARTIX['dzg-'+id]?artImg('dzg-'+id,'day',`Backdrop for ${g[1]}`)+artImg(ARTIX['dzg-'+id+'-night']?'dzg-'+id+'-night':'dzg-'+id,'night',''):dzGameArt(id)}</figure><h2 style="font-size:24px">How to play</h2><p class="muted">${esc(g[2])} Start in the sandbox to experiment, then take on the challenges.</p>
${def?`<h3 style="margin-top:18px">Challenges</h3><ol class="lvl">${def.engine.levels.map((L,k)=>`<li><button type="button" class="lvbtn" data-dzlv="${k}"><b>${k+1}. ${esc(L.title)}</b>${rec.won[k]?`<span class="donepill">cleared${rec.best[k]!=null?` · ${esc(rec.best[k])}`:''}</span>`:''}<small>${esc(L.goal)}</small></button></li>`).join('')}</ol>`:''}
${rel.length?`<h3 style="margin-top:18px">Read first</h3><div class="skl">${rel.map(t=>`<a class="chip" href="#design-${esc(t.id)}">${esc(t.title)}</a>`).join('')}</div>`:''}
<p class="muted small" style="margin-top:14px">Clearing a challenge for the first time gives 150 XP and a fold of practice on System design.</p>`}
function dzSimWin(info){
  const note=t=>{if(dzInst&&dzInst.id===info.id)dzInst.note(t);else toast(t)};
  if(info.mode!=='challenge'){note('Solved in the sandbox. Try a challenge next.');return}
  const rec=S.sims[info.id]||(S.sims[info.id]={won:{},best:{}}),first=!rec.won[info.level];
  rec.won[info.level]=1;if(info.score!=null)rec.best[info.level]=Math.max(rec.best[info.level]||0,info.score);
  const hit=N.filter(n=>n.d==='swe'&&n.tel.some(t=>info.events.includes(t)));
  if(first){S.xp+=150;S.cnt.simwins++;hit.forEach(n=>{if(!locked(n.id))S.pts[n.id]=Math.min(8,(S.pts[n.id]||0)+1)});touchStreak();note(`+150 XP${hit.length?`. Practice credit: ${hit.map(n=>n.s).join(', ')}`:''}`)}
  else note('Cleared again: no new XP.');
  save();refreshProgress();dzGameSide(info.id)}
function dzSimClose(){if(dzInst){try{dzInst.destroy()}catch(e){/* already gone */}dzInst=null}dzInstId=null}

/* ---------- routing ---------- */
function dzRender(){const r=DZROUTE||{v:'design'};dzFlowsStopAll();for(const k in DZFIG)delete DZFIG[k];if(dzIO){dzIO.disconnect();dzIO=null}if(!(r.k==='case'&&DZPRAC&&DZPRAC.id===r.id)){dzPracStop();DZPRAC=null}
  try{if(r.k==='game')dzGame(r.id);else{dzSimClose();if(!DZ||(r.k!=='topic'&&r.k!=='case'))dzHome();else if(r.k==='topic')dzTopic(r.id);else dzCase(r.id)}}
  catch(e){console.warn('studio',e);$('#dzView').innerHTML=dzTop([],'Studio')+'<p class="empty">This page could not be drawn. <a href="#design">Back to the Studio</a></p>'}}
function openDesign(r){
  const same=DZROUTE&&DZROUTE.k===r.k&&DZROUTE.id===r.id&&$('#dzView').innerHTML;DZROUTE=r;
  if(same&&r.k==='game'){dzGameSide(r.id);return}
  const first=!DZ;
  if(DZ||r.k==='game'||!r.k)dzRender();
  else $('#dzView').innerHTML=`<p class="empty">Unfolding the Studio…</p>`;
  const focus=()=>{const v=$('#v-design'),L=dzSt().last,res=DZRESUME&&L&&L.k===r.k&&L.id===r.id&&L.pos>0;DZRESUME=false;v.scrollTop=0;const h=$('#dzH');h&&h.focus({preventScroll:true});
    if(res)requestAnimationFrame(()=>{v.scrollTop=Math.max(0,L.pos*v.scrollHeight-80)})};
  if(ROUTE==='design'&&(DZ||!r.k))focus();
  if(first)dzLoad().then(()=>{if(ROUTE!=='design'||DZROUTE!==r)return;if(r.k!=='game')dzRender();else dzGameSide(r.id);if(r.k)focus()}).catch(()=>{});
}
function dzLeave(){dzFlowsStopAll();dzSimClose();dzPracStop();if(dzIO){dzIO.disconnect();dzIO=null}if(DZROUTE&&DZROUTE.k==='game'){DZROUTE=null;$('#dzView').innerHTML=''}}
/* search palette items (topics, cases and games), once the Studio data has loaded */
function dzPalItems(items){
  DZGAMES.forEach(([id,name,idea])=>{if(dzGameShipped(id))items.push({k:'Game',t:name,s:`System Design Studio: ${idea}`,r:'design-game-'+id,c:'#e88cb0'})});
  if(!DZ){dzLoad().then(()=>{if(DZ&&!$('#palette').hidden){palIndex();palRender()}}).catch(()=>{});return}
  DZ.cases.forEach(c=>items.push({k:'Case study',t:c.title,s:c.summary||'System design case study',r:'design-case-'+c.id,c:'#e88cb0'}));
  DZ.topics.forEach(t=>items.push({k:'Design',t:t.title,s:`${dzMod(t.module).title}: ${t.summary||''}`,r:'design-'+t.id,c:dzMod(t.module).color}));
}
function dzDrillAnswer(o){const box=o.closest('.dz-drill');if(box.dataset.done)return;const k=box.dataset.dq,ans=+box.dataset.ans,pick=+o.dataset.da,ok=pick===ans,z=dzSt(),paid=z.drill[k]===1;box.dataset.done='1';
  box.querySelectorAll('[data-da]').forEach(b=>{const j=+b.dataset.da;b.disabled=true;if(j===ans)b.classList.add('right');else if(j===pick)b.classList.add('wrong')});
  const w=box.querySelector('.gwhy');w.hidden=false;w.insertAdjacentHTML('afterbegin',`<b>${ok?'Right.':'Not quite.'}</b> `);
  const pill=box.querySelector('p .donepill');if(pill)pill.remove();box.querySelector('p').insertAdjacentHTML('beforeend',` <span class="donepill${ok?'':' no'}">${ok?'answered right':'missed'}</span>`);
  if(!ok&&!box.querySelector('.dz-retry'))box.insertAdjacentHTML('beforeend',`<p class="dz-retry"><button type="button" class="btn sm ghost" data-dretry="${esc(k)}">Try this one again</button></p>`);
  z.drill[k]=ok?1:0;z.pick[k]=pick;if(ok&&!paid){S.xp+=5;renderHud();toast('+5 XP')}save();
  const sec=box.closest('section'),ks=[...sec.querySelectorAll('.dz-drill')].map(x=>x.dataset.dq),h=sec.querySelector('h3 .muted');if(h)h.textContent=`${ks.filter(dzRight).length} of ${ks.length} right so far`;
  /* answering every drill of a chapter also counts as finishing it */
  if(DZROUTE&&DZROUTE.k==='topic'&&ks.every(x=>z.drill[x]===1||z.drill[x]===0))dzMarkRead(DZROUTE.id)}
function dzDrillRetry(k){const box=[...document.querySelectorAll('#dzView .dz-drill')].find(b=>b.dataset.dq===k);if(!box)return;delete box.dataset.done;
  box.querySelectorAll('[data-da]').forEach(b=>{b.disabled=false;b.classList.remove('right','wrong')});const w=box.querySelector('.gwhy');w.hidden=true;const b0=w.querySelector('b');if(b0&&/^(Right|Not quite)/.test(b0.textContent)){b0.nextSibling&&b0.nextSibling.nodeType===3&&(b0.nextSibling.textContent=b0.nextSibling.textContent.replace(/^ /,''));b0.remove()}
  const r=box.querySelector('.dz-retry');if(r)r.remove();const pill=box.querySelector('p .donepill');if(pill)pill.textContent='second try';box.querySelector('[data-da]').focus()}
$('#v-design').addEventListener('click',e=>{
  const a=e.target.closest('[data-fa]');if(a){const f=a.closest('.dz-fig');if(f)dzFlowAct(f.id,a.dataset.fa,a.dataset.v);return}
  const pa=e.target.closest('[data-pa]');if(pa){const k=pa.dataset.pa;if(k==='tick'){dzPracAct('tick',pa.value,pa);return}e.preventDefault();if(k==='toggle')dzPracAct(DZPRAC?'exit':'start');else dzPracAct(k,pa.dataset.v,pa);return}
  const j=e.target.closest('[data-dzjump]');if(j){const el=document.getElementById(j.dataset.dzjump);if(el)el.scrollIntoView({block:'start',behavior:REDUCED?'auto':'smooth'});return}
  const m=e.target.closest('[data-dzjump2]');if(m){const mm=DZ&&DZ.mods.find(x=>m.dataset.dzjump2.endsWith(': '+x.title));DZJUMP=mm?'dzm-'+mm.id:m.dataset.dzjump2==='Case studies'?'dzCasesH':m.dataset.dzjump2==='Games'?'dzGamesH':null;if(location.hash==='#design'){e.preventDefault();dzHome()}return}
  const cf=e.target.closest('[data-dzcf]');if(cf){DZCF=cf.dataset.dzcf;const y=$('#v-design').scrollTop;dzHome();$('#v-design').scrollTop=y;const b=$(`#dzView [data-dzcf="${DZCF}"]`);b&&b.focus();return}
  if(e.target.closest('[data-dzresume]')){DZRESUME=true;return}
  const lv=e.target.closest('[data-dzlv]');if(lv&&dzInst){dzInst.setMode('challenge',+lv.dataset.dzlv);dzInst.reveal(true);return}
  const rt=e.target.closest('[data-dretry]');if(rt){dzDrillRetry(rt.dataset.dretry);return}
  const o=e.target.closest('.dz-drill [data-da]');if(o)dzDrillAnswer(o)});
$('#v-design').addEventListener('change',e=>{const s=e.target.closest&&e.target.closest('[data-fsel]');if(s){const f=s.closest('.dz-fig');if(f)dzFlowAct(f.id,'flow',s.value)}});
$('#v-design').addEventListener('input',e=>{if(e.target.id==='dzQ'){DZQ=e.target.value;dzSearch()}});
$('#v-design').addEventListener('keydown',e=>{const p=e.target.closest&&e.target.closest('.dz-pan');if(!p)return;const f=p.closest('.dz-fig');if(!f||!DZFIG[f.id]||!DZFIG[f.id].D.flows.length)return;
  if(e.key==='ArrowRight'){e.preventDefault();dzFlowAct(f.id,'next')}else if(e.key==='ArrowLeft'){e.preventDefault();dzFlowAct(f.id,'prev')}else if(e.key==='Home'){e.preventDefault();dzFlowAct(f.id,'reset')}});
/* where the reader is on a chapter or case, for "Continue where you left off"; the overflow cue of a wide diagram */
$('#v-design').addEventListener('scroll',()=>{if(dzPosT||!DZROUTE||(DZROUTE.k!=='topic'&&DZROUTE.k!=='case'))return;dzPosT=setTimeout(()=>{dzPosT=0;const v=$('#v-design'),L=dzSt().last;if(L&&DZROUTE&&L.k===DZROUTE.k&&L.id===DZROUTE.id&&v.scrollHeight>0){L.pos=Math.round(v.scrollTop/v.scrollHeight*1000)/1000;saveLocal()}},900)},{passive:true});
$('#v-design').addEventListener('scroll',e=>{const p=e.target;if(p&&p.classList&&p.classList.contains('dz-pan'))dzFigOvf(p.closest('.dz-fig'))},{passive:true,capture:true});

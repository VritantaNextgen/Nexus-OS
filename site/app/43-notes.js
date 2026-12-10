/* ---------- Sketchbook: hand-drawn notes, flowcharts, mind maps and thinking prompts ----------
   data/notes/<domain>.json  {skill id: {title, doodle, big, keys:[{t,m}], diagram, remember, trap:{wrong,right}, friend,
                              imagine:[3], breaks:[{q,a}] x2, map:[{label,from}]}}
   data/flows/<domain>.json  {flows:[{id, title, kind, skills:[], intro, start, nodes:[{id,type,text}], edges:[{from,to,label}]}]}
   Everything is drawn here as SVG by a seeded rough-stroke pen, so a page looks hand-made and is the same on every visit.
   Text marks: ==highlighter==, **bold**, `code`, _underline_. Data loads per island, only when a skill room opens. */
let SKN={},SKNW={},SKF={},SKFW={},SKTAB='notes';
const skLoad=(c,w,dir)=>d=>c[d]?Promise.resolve(c[d]):w[d]||(w[d]=fetch(`data/${dir}/${d}.json`).then(r=>{if(!r.ok)throw new Error(dir);return r.json()}).then(j=>c[d]=j).catch(e=>{w[d]=null;throw e}));
const skNotes=skLoad(SKN,SKNW,'notes'),skFlows=skLoad(SKF,SKFW,'flows');
const skSeed=s=>{let h=2166136261;for(const c of String(s))h=Math.imul(h^c.charCodeAt(0),16777619);return(h>>>0)%2147483646+1};
const skInline=s=>String(s??'').split(/(`[^`]+`)/).map((p,i)=>i%2?`<code>${esc(p.slice(1,-1))}</code>`:esc(p).replace(/==([^=]+)==/g,'<mark class="skhl">$1</mark>').replace(/\*\*([^*]+)\*\*/g,'<b>$1</b>').replace(/(^|[\s(])_([^_]+)_(?=[\s).,;:!?]|$)/g,'$1<u>$2</u>')).join('');
const skPlain=s=>String(s??'').replace(/==|\*\*|`/g,'').replace(/(^|[\s(])_([^_]+)_/g,'$1$2');
const SKFONT='"Caveat","Segoe Print","Bradley Hand","Chalkboard SE","Noteworthy",system-ui,sans-serif';
let skCtx=null;
const skTW=(t,px)=>{if(!skCtx){const c=document.createElement('canvas');skCtx=c.getContext&&c.getContext('2d')}if(!skCtx)return String(t).length*px*.58;skCtx.font=`600 ${px}px ${SKFONT}`;return skCtx.measureText(t).width};
/* a word too long for the line is split after a hyphen or slash, or cut with a hyphen, so text never leaves its box */
function skSplitWord(word,w,px,m){if(m(word,px)<=w)return[word];const parts=[];let cur='';
  for(const piece of word.split(/(?<=[-/])/)){if(m(piece,px)>w){for(const ch of piece){if(cur&&m(cur+ch+'-',px)>w){parts.push(cur+(/[-/]$/.test(cur)?'':'-'));cur=''}cur+=ch}}else if(cur&&m(cur+piece,px)>w){parts.push(cur);cur=piece}else cur+=piece}
  if(cur)parts.push(cur);return parts}
function skWrap(t,w,px,m=skTW){const out=[];let cur='';for(const word of String(t).split(/\s+/).filter(Boolean).flatMap(x=>skSplitWord(x,w,px,m))){const nx=cur?cur+' '+word:word;if(!cur||m(nx,px)<=w)cur=nx;else{out.push(cur);cur=word}}if(cur)out.push(cur);return out.length?out:['']}
const skTxt=(x,y,lines,px,o={})=>`<text class="skt${o.cls?' '+o.cls:''}" x="${x}" y="${y}" font-size="${px}" text-anchor="${o.anchor||'middle'}">${lines.map((l,i)=>`<tspan x="${x}" dy="${i?Math.round(px*1.12):0}">${esc(l)}</tspan>`).join('')}</text>`;

/* ---- the pen: wobbly lines, boxes, ellipses and arrows, deterministic from a seed ---- */
function skPen(seed){
  const r=rng(skSeed(seed)),J=a=>(r()-.5)*2*a,f=v=>Math.round(v*10)/10;
  const one=(x1,y1,x2,y2,a=1)=>{const dx=x2-x1,dy=y2-y1,L=Math.hypot(dx,dy)||1,b=J(Math.min(L*.02,2.4)),mx=(x1+x2)/2-dy/L*b,my=(y1+y2)/2+dx/L*b;
    return`M${f(x1+J(a))},${f(y1+J(a))}Q${f(mx+J(a*.6))},${f(my+J(a*.6))} ${f(x2+J(a))},${f(y2+J(a))}`};
  const line=(x1,y1,x2,y2,a=1)=>one(x1,y1,x2,y2,a)+one(x1,y1,x2,y2,a*.7);
  const poly=(pts,closed=true,a=1)=>{let d='';const n=pts.length;for(let i=0;i<(closed?n:n-1);i++){const p=pts[i],q=pts[(i+1)%n],ex=(q[0]-p[0])*.03,ey=(q[1]-p[1])*.03;d+=line(p[0]-ex,p[1]-ey,q[0]+ex,q[1]+ey,a)}return d};
  const smooth=(pts,closed)=>{const n=pts.length,P=i=>pts[closed?(i+n)%n:Math.max(0,Math.min(n-1,i))];let d=`M${f(P(0)[0])},${f(P(0)[1])}`;
    for(let i=0;i<(closed?n:n-1);i++){const p0=P(i-1),p1=P(i),p2=P(i+1),p3=P(i+2);d+=`C${f(p1[0]+(p2[0]-p0[0])/6)},${f(p1[1]+(p2[1]-p0[1])/6)} ${f(p2[0]-(p3[0]-p1[0])/6)},${f(p2[1]-(p3[1]-p1[1])/6)} ${f(p2[0])},${f(p2[1])}`}return d+(closed?'Z':'')};
  const ell=(cx,cy,rx,ry,a=1.4)=>{const k=14,o=r()*6.28,pts=[];for(let i=0;i<=k+1;i++){const t=o+i/k*6.28*1.03;pts.push([cx+Math.cos(t)*(rx+J(a)),cy+Math.sin(t)*(ry+J(a))])}return smooth(pts,false)};
  const stadium=(x,y,w,h,a=1)=>{const rr=Math.min(h/2,16),pts=[],c=(cx,cy,t0)=>{for(let k=0;k<=2;k++){const t=t0+k*Math.PI/4;pts.push([cx+Math.cos(t)*rr+J(a),cy+Math.sin(t)*rr+J(a)])}};
    c(x+w-rr,y+rr,-Math.PI/2);c(x+w-rr,y+h-rr,0);c(x+rr,y+h-rr,Math.PI/2);c(x+rr,y+rr,Math.PI);return smooth(pts,true)};
  const head=(x2,y2,ang,s=9)=>{const a1=ang+2.65,a2=ang-2.65;return one(x2,y2,x2+Math.cos(a1)*s,y2+Math.sin(a1)*s,.6)+one(x2,y2,x2+Math.cos(a2)*s,y2+Math.sin(a2)*s,.6)};
  const arrow=(x1,y1,x2,y2,a=.8)=>line(x1,y1,x2,y2,a)+head(x2,y2,Math.atan2(y2-y1,x2-x1));
  const curveArrow=(pts,noHead)=>{const d=smooth(pts,false),n=pts.length,p=pts[n-2],q=pts[n-1];return d+(noHead?'':head(q[0],q[1],Math.atan2(q[1]-p[1],q[0]-p[0])))};
  const rect=(x,y,w,h,a=1)=>poly([[x,y],[x+w,y],[x+w,y+h],[x,y+h]],true,a);
  const fillRect=(x,y,w,h)=>`M${f(x+2+J(1.5))},${f(y+3+J(1.5))}L${f(x+w+J(1.5))},${f(y+1+J(1.5))}L${f(x+w-1+J(1.5))},${f(y+h+1+J(1.5))}L${f(x+3+J(1.5))},${f(y+h-1+J(1.5))}Z`;
  const fillPoly=pts=>'M'+pts.map(p=>`${f(p[0]+2+J(1.4))},${f(p[1]+2+J(1.4))}`).join('L')+'Z';
  return{r,J,one,line,poly,smooth,ell,stadium,arrow,curveArrow,rect,fillRect,fillPoly,head}
}
const skP=(d,cls)=>`<path class="${cls||'sks'}" d="${d}"/>`;
/* a box drawn to fit any HTML block: stretched, with strokes that keep their width */
const skBox=(seed,cls)=>{const P=skPen(seed),o=(x1,y1,x2,y2)=>P.one(x1,y1,x2,y2,.35);return`<svg class="skb ${cls||''}" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path vector-effect="non-scaling-stroke" d="${o(1,2,99.4,1.5)+o(98.6,.8,99,98.6)+o(99.5,98,1.2,98.8)+o(1.6,99.2,1,1.2)+o(.5,2.6,98,2.2)}"/></svg>`};
const skUnder=(seed,cls)=>{const P=skPen(seed);return`<svg class="sku ${cls||''}" viewBox="0 0 100 10" preserveAspectRatio="none" aria-hidden="true"><path vector-effect="non-scaling-stroke" d="${P.one(1,6,99,4.5,1.4)}${P.one(4,8,94,6.5,1.2)}"/></svg>`};

/* ---- doodle icons, 40 x 40, drawn with the pen ---- */
const SKDOOD={
  bulb:[['e',20,15,10,10],['l',15,24,15,31],['l',25,24,25,31],['l',14,31,26,31],['l',16,35,24,35],['l',20,0,20,2],['l',5,6,7,8],['l',35,6,33,8],['l',2,16,5,16],['l',38,16,35,16]],
  warn:[['p',[[20,4],[37,35],[3,35]]],['l',20,14,20,25],['e',20,30,1.3,1.3]],
  chat:[['p',[[4,6],[36,6],[36,26],[18,26],[10,34],[11,26],[4,26]]],['l',10,13,30,13],['l',10,19,24,19]],
  star:[['p',[[20,3],[24.5,14.5],[37,15],[27,23],[31,35],[20,28],[9,35],[13,23],[3,15],[15.5,14.5]]]],
  pin:[['e',20,12,8,8],['l',20,20,20,37],['l',14,20,26,20]],
  key:[['e',11,20,7,7],['l',18,20,37,20],['l',31,20,31,27],['l',35,20,35,25]],
  lock:[['r',8,18,24,18],['s',[[13,18],[13,9],[20,4],[27,9],[27,18]]],['e',20,26,2,2],['l',20,28,20,32]],
  clock:[['e',20,20,16,16],['l',20,20,20,9],['l',20,20,28,24],['l',20,5,20,7],['l',35,20,33,20],['l',20,35,20,33],['l',5,20,7,20]],
  gear:[['e',20,20,9,9],['e',20,20,3.5,3.5],['l',20,3,20,11],['l',20,29,20,37],['l',3,20,11,20],['l',29,20,37,20],['l',8,8,13.5,13.5],['l',26.5,26.5,32,32],['l',32,8,26.5,13.5],['l',8,32,13.5,26.5]],
  box:[['p',[[20,4],[36,12],[20,20],[4,12]]],['l',4,12,4,29],['l',36,12,36,29],['l',20,20,20,37],['l',4,29,20,37],['l',36,29,20,37]],
  db:[['e',20,9,14,5],['l',6,9,6,31],['l',34,9,34,31],['s',[[6,31],[12,35.5],[20,36.5],[28,35.5],[34,31]]],['s',[[6,20],[12,24.5],[20,25.5],[28,24.5],[34,20]]]],
  chip:[['r',10,10,20,20],['r',15,15,10,10],['l',14,4,14,10],['l',20,4,20,10],['l',26,4,26,10],['l',14,30,14,36],['l',20,30,20,36],['l',26,30,26,36],['l',4,14,10,14],['l',4,26,10,26],['l',30,14,36,14],['l',30,26,36,26]],
  shield:[['s',[[20,3],[30,7],[35,9],[34,22],[28,31],[20,37],[12,31],[6,22],[5,9],[10,7],[20,3]]],['l',14,20,19,25],['l',19,25,27,14]],
  globe:[['e',20,20,16,16],['e',20,20,7,16],['l',4,20,36,20],['s',[[7,11],[20,13],[33,11]]],['s',[[7,29],[20,27],[33,29]]]],
  tree:[['e',20,7,4,4],['e',10,22,4,4],['e',30,22,4,4],['e',5,35,3,3],['e',16,35,3,3],['l',18,10,12,19],['l',22,10,28,19],['l',8,25,6,32],['l',12,25,15,32]],
  stack:[['r',6,5,28,8],['r',6,16,28,8],['r',6,27,28,8]],
  loop:[['s',[[33,15],[28,7],[19,5],[9,9],[5,18],[8,28],[16,34],[26,33],[33,26]]],['l',33,26,33,19],['l',33,26,26,27]],
  bug:[['e',20,22,9,12],['e',20,9,5,4],['l',11,17,3,13],['l',11,24,3,24],['l',12,30,4,35],['l',29,17,37,13],['l',29,24,37,24],['l',28,30,36,35],['l',20,13,20,34]],
  cloud:[['s',[[8,30],[3,24],[7,17],[13,16],[16,9],[24,7],[30,12],[32,17],[37,21],[36,29],[30,31],[8,30]]]],
  book:[['s',[[20,9],[13,6],[4,7],[4,32],[13,31],[20,34]]],['s',[[20,9],[27,6],[36,7],[36,32],[27,31],[20,34]]],['l',20,9,20,34]],
  flag:[['l',8,4,8,37],['p',[[8,5],[33,8],[26,14],[33,20],[8,20]]]],
  graph:[['e',8,9,4,4],['e',32,8,4,4],['e',20,22,4,4],['e',7,33,4,4],['e',33,33,4,4],['l',11,11,17,19],['l',29,11,23,19],['l',12,9,28,8],['l',18,25,10,31],['l',23,25,30,31]],
  branch:[['e',10,8,4,4],['e',10,32,4,4],['e',30,16,4,4],['l',10,12,10,28],['s',[[30,20],[29,25],[20,26],[12,29]]]],
  table:[['r',4,7,32,26],['l',4,15,36,15],['l',4,24,36,24],['l',15,7,15,33],['l',26,7,26,33]],
  search:[['e',16,16,11,11],['l',24,24,36,36]],
  mail:[['r',4,9,32,22],['p',[[4,9],[20,22],[36,9]],false]],
  plug:[['r',11,12,18,13],['l',15,4,15,12],['l',25,4,25,12],['s',[[20,25],[20,31],[26,35],[33,33]]]],
  wave:[['s',[[3,20],[8,11],[13,20],[18,29],[23,20],[28,11],[33,20],[37,25]]]],
  bolt:[['p',[[23,3],[8,22],[18,22],[14,37],[32,15],[21,15]]]],
  sheet:[['p',[[8,4],[26,4],[33,11],[33,36],[8,36]]],['l',13,15,28,15],['l',13,21,28,21],['l',13,27,23,27]],
  people:[['e',13,12,5,5],['e',28,13,4.5,4.5],['s',[[4,34],[6,23],[13,20],[20,23],[22,34]]],['s',[[21,24],[28,21],[35,25],[36,34]]]],
  thought:[['s',[[10,26],[4,20],[8,12],[15,11],[19,5],[28,6],[32,12],[37,17],[35,25],[27,27],[10,26]]],['e',10,32,2.5,2.5],['e',5,37,1.6,1.6]],
};
function skDoodle(k,seed,px=34,cls){const P=skPen(seed),ops=SKDOOD[k]||SKDOOD.star;let d='';
  for(const o of ops){if(o[0]==='l')d+=P.line(o[1],o[2],o[3],o[4],.6);else if(o[0]==='e')d+=P.ell(o[1],o[2],o[3],o[4],o[3]<3?.15:.7);else if(o[0]==='r')d+=P.rect(o[1],o[2],o[3],o[4],.6);else if(o[0]==='p')d+=P.poly(o[1],o[2]!==false,.6);else if(o[0]==='s')d+=P.smooth(o[1].map(p=>[p[0]+P.J(.5),p[1]+P.J(.5)]),false)}
  return`<svg class="skdoo ${cls||''}" viewBox="-2 -2 44 44" width="${px}" height="${px}" aria-hidden="true"><path d="${d}"/></svg>`}
const skNum=(k,seed)=>{const P=skPen(seed);return`<svg class="sknum" viewBox="0 0 34 34" width="30" height="30" aria-hidden="true"><path d="${P.ell(17,17,13,12,1.2)}"/><text x="17" y="23" text-anchor="middle">${k}</text></svg>`};
const skCurl=seed=>{const P=skPen(seed);return`<svg class="skcurl" viewBox="0 0 40 24" width="34" height="20" aria-hidden="true"><path d="${P.curveArrow([[36,3],[26,6],[16,16],[4,18]])}"/></svg>`};

/* ---- mini diagrams: chain, stack, tree, cycle, vs, grid, cells ----
   Each is drawn twice: the wide drawing, and a narrow one for phones (chains and cycles in one column, stacks with their
   side notes underneath, trees as an indented outline, a "vs" pair one above the other). skFigFit shows the one whose
   text stays >= 12 px in the width the page has; a table or a row of cells that still cannot fit scrolls with a cue. */
function skDiagram(D,seed,nar){
  if(!D||!D.type)return'';
  const P=skPen(seed),fs=17,lh=Math.round(fs*1.12);let g='',W=0,H=0,alt='';
  const hl=new Set((D.hl||[]).map(String));
  const col1=(items,loop)=>{const n=items.length,bw=220,gx=loop&&n>1?30:0,L=items.map(t=>skWrap(t,bw-16,fs)),pos=[];let y=12;
    items.forEach((t,i)=>{const h=L[i].length*lh+20;pos.push({x:12+gx,y,h});box(12+gx,y,bw,h,L[i],{hot:hl.has(String(i)),round:D.type==='cycle'});y+=h+30});
    for(let i=0;i<n-1;i++){const a=pos[i],b=pos[i+1];g+=skP(P.arrow(a.x+bw/2,a.y+a.h+4,b.x+bw/2,b.y-5),'ska')}
    if(gx){const a=pos[n-1],b=pos[0];g+=skP(P.curveArrow([[a.x-4,a.y+a.h/2],[16,a.y+a.h/2-8],[9,(a.y+b.y+b.h)/2],[16,b.y+b.h/2+8],[b.x-5,b.y+b.h/2]]),'ska')}
    W=24+gx+bw;H=y-30+12};
  const box=(x,y,w,h,lines,o={})=>{g+=`<g class="${o.cls||'skn'}">${o.noFill?'':skP(P.fillRect(x,y,w,h),'skf'+(o.hot?' hot':''))}${skP(o.round?P.stadium(x,y,w,h):P.rect(x,y,w,h,.9))}${skTxt(x+w/2,y+(h-(lines.length-1)*lh)/2+fs*.36,lines,fs)}</g>`};
  if(nar&&(D.type==='chain'||D.type==='cycle')){col1(D.items,D.type==='cycle'||D.loop);if(D.type==='cycle'&&D.center){g+=skTxt(W/2+15,H+18,skWrap(D.center,W-30,15),15,{cls:'sknote'});H+=18+skWrap(D.center,W-30,15).length*17}
    alt=D.type==='cycle'?'Cycle: '+D.items.join(' then ')+', then round again':D.items.join(', then ')+(D.loop?', and back to the start':'')}
  else if(nar&&D.type==='stack'){const it=D.items,bw=220,side=D.side||[],L=it.map(t=>skWrap(t,bw-18,fs));let y=(D.top?30:12);
    if(D.top)g+=skTxt(12,20,skWrap(D.top,bw,15),15,{anchor:'start',cls:'sknote'}),y+=(skWrap(D.top,bw,15).length-1)*17;
    it.forEach((t,i)=>{const h=L[i].length*lh+18;box(12,y,bw,h,L[i],{hot:hl.has(String(i))});y+=h;
      if(side[i]){const sl=skWrap(side[i],bw-26,15);g+=skP(P.curveArrow([[22,y+14],[20,y+8],[22,y+3]]),'ska thin')+skTxt(32,y+17,sl,15,{anchor:'start',cls:'sknote'});y+=sl.length*17+8}y+=(D.gap||6)});
    if(D.bottom){const bl=skWrap(D.bottom,bw,15);g+=skTxt(12,y+14,bl,15,{anchor:'start',cls:'sknote'});y+=bl.length*17+4}
    W=24+bw;H=y+8;alt=(D.top?D.top+': ':'')+it.map((t,i)=>t+(side[i]?' ('+side[i]+')':'')).join('; ')}
  else if(nar&&D.type==='tree'){const rows=[];const walk=(t,dep,par)=>{const me={t:t.t,dep,par,kids:[]};rows.push(me);(t.c||[]).forEach(c=>me.kids.push(walk(c,dep+1,me)));return me};walk(D.root,0,null);
    let y=12;rows.forEach(n=>{n.x=12+n.dep*22;n.w=Math.max(120,214-n.dep*22);n.L=skWrap(n.t,n.w-14,fs);n.h=n.L.length*lh+14;n.y=y;y+=n.h+12});
    rows.forEach(n=>{if(!n.kids.length)return;const last=n.kids[n.kids.length-1],x=n.x+12;let d=P.line(x,n.y+n.h+1,x,last.y+last.h/2,.5);n.kids.forEach(k=>{d+=P.line(x,k.y+k.h/2,k.x-3,k.y+k.h/2,.4)});g+=skP(d,'ska')});
    rows.forEach(n=>box(n.x,n.y,n.w,n.h,n.L,{round:true,hot:hl.has(n.t)}));W=24+214;H=y;
    const say=n=>n.t+(n.kids.length?' (children: '+n.kids.map(say).join(', ')+')':'');alt='Tree: '+say(rows[0])}
  else if(nar&&D.type==='vs'){const cw=230,side=(c,y)=>{const tl=skWrap(c.t,cw-8,19);g+=skTxt(12+cw/2,y+16,tl,19,{cls:'skth'});y+=tl.length*21+4;g+=skP(P.one(26,y,cw-2,y-1,1),'ska hl');y+=16;
      c.items.forEach(t=>{const l=skWrap(t,cw-22,16);g+=skP(P.ell(19,y+1,2.4,2.4,.3),'skdot')+skTxt(28,y+6,l,16,{anchor:'start'});y+=l.length*18+8});return y};
    const y1=side(D.a,14);g+=skP(P.line(12,y1+18,12+cw/2-26,y1+18,1),'ska thin')+skP(P.ell(12+cw/2,y1+18,17,14,1),'ska')+skTxt(12+cw/2,y1+24,['vs'],17,{cls:'skth'})+skP(P.line(12+cw/2+26,y1+18,12+cw,y1+18,1),'ska thin');
    H=side(D.b,y1+42)+8;W=24+cw;alt=`${D.a.t}: ${D.a.items.join('; ')}. Versus ${D.b.t}: ${D.b.items.join('; ')}`}
  else if(D.type==='chain'){const it=D.items,n=it.length,cols=n<=3?n:n===4?2:3,bw=n<=2?150:122,gx=40,gy=40,L=it.map(t=>skWrap(t,bw-16,fs)),rows=Math.ceil(n/cols);
    const rh=[];for(let r=0;r<rows;r++)rh[r]=Math.max(...L.slice(r*cols,r*cols+cols).map(l=>l.length*lh+20));
    const pos=it.map((_,i)=>{const r=Math.floor(i/cols),c=r%2?cols-1-i%cols:i%cols;return{x:12+c*(bw+gx),y:12+rh.slice(0,r).reduce((a,b)=>a+b+gy,0),h:rh[r],r}});
    W=24+cols*bw+(cols-1)*gx;H=24+rh.reduce((a,b)=>a+b,0)+(rows-1)*gy+(D.loop?34:0);
    pos.forEach((p,i)=>box(p.x,p.y,bw,p.h,L[i],{hot:hl.has(String(i))}));
    for(let i=0;i<n-1;i++){const a=pos[i],b=pos[i+1];if(a.r===b.r){const dir=b.x>a.x?1:-1,y=a.y+a.h/2;g+=skP(P.arrow(dir>0?a.x+bw+4:a.x-4,y,dir>0?b.x-5:b.x+bw+5,y),'ska')}else g+=skP(P.arrow(a.x+bw/2,a.y+a.h+4,b.x+bw/2,b.y-5),'ska')}
    if(D.loop&&n>1){const a=pos[n-1],b=pos[0],yb=H-14;g+=skP(P.curveArrow([[a.x+bw/2,a.y+a.h+4],[a.x+bw/2,yb],[ (a.x+b.x+bw)/2,yb+4],[b.x+bw/2-30,yb],[12-2,b.y+b.h/2+10],[b.x-4,b.y+b.h/2]]),'ska')}
    alt=it.join(', then ')+(D.loop?', and back to the start':'')}
  else if(D.type==='stack'){const it=D.items,bw=196,side=D.side||[],sw=side.some(Boolean)?150:0,L=it.map(t=>skWrap(t,bw-18,fs));let y=(D.top?30:12);
    if(D.top)g+=skTxt(12,20,[D.top],15,{anchor:'start',cls:'sknote'});
    it.forEach((t,i)=>{const h=L[i].length*lh+18;box(12,y,bw,h,L[i],{hot:hl.has(String(i))});if(side[i]){const sl=skWrap(side[i],sw-34,15);g+=skP(P.arrow(12+bw+40,y+h/2,12+bw+6,y+h/2),'ska thin')+skTxt(12+bw+46,y+h/2-(sl.length-1)*8+5,sl,15,{anchor:'start',cls:'sknote'})}y+=h+(D.gap||6)});
    if(D.bottom){g+=skTxt(12,y+14,[D.bottom],15,{anchor:'start',cls:'sknote'});y+=20}
    W=24+bw+sw;H=y+8;alt=(D.top?D.top+': ':'')+it.map((t,i)=>t+(side[i]?' ('+side[i]+')':'')).join('; ')}
  else if(D.type==='tree'){const nw=96,lv=74;let leaf=0;const nodes=[];
    const walk=(t,dep,par)=>{const me={t:t.t,dep,par,kids:[]};nodes.push(me);if(t.c&&t.c.length){t.c.forEach(c=>me.kids.push(walk(c,dep+1,me)));me.x=(me.kids[0].x+me.kids[me.kids.length-1].x)/2}else me.x=leaf++*(nw+14);return me};
    walk(D.root,0,null);const maxd=Math.max(...nodes.map(n=>n.dep));
    nodes.forEach(n=>{n.L=skWrap(n.t,nw-12,fs);n.h=n.L.length*lh+14;n.y=14+n.dep*lv});
    nodes.forEach(n=>n.kids.forEach(k=>{g+=skP(P.line(n.x+12+nw/2,n.y+n.h,k.x+12+nw/2,k.y,.7),'ska')}));
    nodes.forEach(n=>box(n.x+12,n.y,nw,n.h,n.L,{round:true,hot:hl.has(n.t)}));
    W=24+leaf*(nw+14)-14;H=28+maxd*lv+Math.max(...nodes.filter(n=>n.dep===maxd).map(n=>n.h));
    const say=n=>n.t+(n.kids.length?' (children: '+n.kids.map(say).join(', ')+')':'');alt='Tree: '+say(nodes[0])}
  else if(D.type==='cycle'){const it=D.items,n=it.length,bw=118,L=it.map(t=>skWrap(t,bw-14,fs)),hs=L.map(l=>l.length*lh+16),rx=n<=3?118:140,ry=n<=3?78:92,cx=12+bw/2+rx,cy=14+Math.max(...hs)/2+ry;
    const pos=it.map((_,i)=>{const a=-Math.PI/2+i*2*Math.PI/n;return{x:cx+Math.cos(a)*rx,y:cy+Math.sin(a)*ry,a}});
    pos.forEach((p,i)=>{const q=pos[(i+1)%n],a1=p.a+.42,a2=q.a-.42+(i===n-1?2*Math.PI:0),m=(a1+a2)/2;
      g+=skP(P.curveArrow([[cx+Math.cos(a1)*rx*.98,cy+Math.sin(a1)*ry*.98],[cx+Math.cos(m)*rx*1.08,cy+Math.sin(m)*ry*1.1],[cx+Math.cos(a2)*rx*.98,cy+Math.sin(a2)*ry*.98]]),'ska')});
    pos.forEach((p,i)=>box(p.x-bw/2,p.y-hs[i]/2,bw,hs[i],L[i],{round:true,hot:hl.has(String(i))}));
    if(D.center)g+=skTxt(cx,cy+5,skWrap(D.center,rx,16),16,{cls:'sknote'});
    W=cx*2;H=cy+ry+Math.max(...hs)/2+14;alt='Cycle: '+it.join(' then ')+', then round again'}
  else if(D.type==='vs'){const cw=176,gx=46,side=(c,x)=>{let y=14;const tl=skWrap(c.t,cw-8,19);g+=skTxt(x+cw/2,y+16,tl,19,{cls:'skth'});y+=tl.length*21+4;g+=skP(P.one(x+14,y,x+cw-14,y-1,1),'ska hl');y+=16;
      c.items.forEach(t=>{const l=skWrap(t,cw-22,16);g+=skP(P.ell(x+7,y+1,2.4,2.4,.3),'skdot')+skTxt(x+16,y+6,l,16,{anchor:'start'});y+=l.length*18+8});return y};
    const h1=side(D.a,12),h2=side(D.b,12+cw+gx);W=24+2*cw+gx;H=Math.max(h1,h2)+8;
    g+=skP(P.ell(W/2,42,17,14,1),'ska')+skTxt(W/2,48,['vs'],17,{cls:'skth'})+skP(P.line(W/2,64,W/2,H-12,1.2),'ska thin');
    alt=`${D.a.t}: ${D.a.items.join('; ')}. Versus ${D.b.t}: ${D.b.items.join('; ')}`}
  else if(D.type==='grid'){const rows=[D.head||[]].concat(D.rows||[]),nc=Math.max(...rows.map(r=>r.length)),cw=[];
    for(let c=0;c<nc;c++)cw[c]=Math.min(150,Math.max(46,...rows.map(r=>skTW(String(r[c]??''),16)+20)));
    const Ls=rows.map(r=>r.map((t,c)=>skWrap(String(t??''),cw[c]-12,16))),rh=Ls.map(r=>Math.max(...r.map(l=>l.length))*18+14);
    let y=12;const X=c=>12+cw.slice(0,c).reduce((a,b)=>a+b,0);W=24+cw.reduce((a,b)=>a+b,0);
    rows.forEach((r,i)=>{for(let c=0;c<nc;c++){if((i===0&&D.head)||hl.has(`${i-(D.head?1:0)},${c}`))g+=skP(P.fillRect(X(c),y,cw[c],rh[i]),'skf'+(i===0&&D.head?'':' hot'));g+=skTxt(X(c)+cw[c]/2,y+rh[i]/2-(Ls[i][c].length-1)*9+6,Ls[i][c],16,{cls:i===0&&D.head?'skth':''})}y+=rh[i]});
    H=y+12;let d=P.rect(12,12,W-24,y-12,.8);let yy=12;rh.slice(0,-1).forEach(h=>{yy+=h;d+=P.one(12,yy,W-12,yy,.8)});for(let c=1;c<nc;c++)d+=P.one(X(c),12,X(c),y,.8);g=skP(d,'skgrid')+g;
    alt='Table. '+rows.map(r=>r.join(' | ')).join('. ')}
  else if(D.type==='cells'){const it=D.items,cw=Math.max(50,...it.map(t=>skTW(String(t),fs)+18)),top=D.ptr?54:D.title?34:14;
    if(D.title)g+=skTxt(12,D.ptr?16:20,[D.title],15,{anchor:'start',cls:'sknote'});
    it.forEach((t,i)=>{const x=12+i*cw;if(hl.has(String(i)))g+=skP(P.fillRect(x,top,cw,42),'skf hot');g+=skTxt(x+cw/2,top+27,[String(t)],fs);if(D.labels&&D.labels[i]!=null)g+=skTxt(x+cw/2,top+62,[String(D.labels[i])],14,{cls:'sknote'})});
    let d=P.rect(12,top,cw*it.length,42,.8);for(let i=1;i<it.length;i++)d+=P.one(12+i*cw,top,12+i*cw,top+42,.7);g=skP(d)+g;
    if(D.ptr){const x=12+D.ptr.at*cw+cw/2;g+=skP(P.arrow(x+40,12,x+4,top-5),'ska')+skTxt(x+46,22,[D.ptr.text],15,{anchor:'start',cls:'sknote'})}
    W=Math.max(24+cw*it.length,D.ptr?12+D.ptr.at*cw+cw/2+60+skTW(D.ptr.text,15):0);H=top+(D.labels?74:56);
    alt=(D.title?D.title+': ':'')+it.map((t,i)=>D.labels&&D.labels[i]!=null?`${D.labels[i]} = ${t}`:t).join(', ')+(D.ptr?`. ${D.ptr.text} points at ${it[D.ptr.at]}`:'')}
  W=Math.ceil(W);H=Math.ceil(H);const fmin=D.type==='vs'||D.type==='grid'?16:D.type==='cells'?(D.labels||D.title||D.ptr?14:17):D.type==='stack'&&(D.top||D.bottom||(D.side||[]).some(Boolean))?15:D.type==='cycle'&&D.center?16:17;
  return`<svg class="skd ${nar?'nr':'wd'}" data-fs="${fmin}" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="${esc('Diagram. '+skPlain(alt))}">${g}</svg>`}

/* show the drawing whose text stays >= 12 px here; if even the narrow one cannot, let it scroll with a cue */
function skFigFit(fig){const wd=fig.querySelector('.skd.wd'),nr=fig.querySelector('.skd.nr');if(!wd||!nr)return;const cs=getComputedStyle(fig),cw=fig.clientWidth-parseFloat(cs.paddingLeft)-parseFloat(cs.paddingRight);if(cw<=0)return;
  const vb=s=>s.viewBox.baseVal.width,px=s=>Math.min(1,cw/vb(s))*(+s.dataset.fs||17),useW=px(wd)>=12,on=useW?wd:nr,off=useW?nr:wd;
  off.style.display='none';on.style.display='block';if(fig.firstElementChild!==on)fig.prepend(on);on.style.maxWidth=on===nr?Math.round(vb(nr)*1.12)+'px':'';on.style.minWidth=px(on)<12?Math.ceil(vb(on)*12/(+on.dataset.fs||17))+'px':'';
  const sc=fig.scrollWidth>fig.clientWidth+1;fig.classList.toggle('scrolls',sc);fig.tabIndex=sc?0:-1;if(sc)fig.setAttribute('aria-label','Diagram: scroll sideways to see all of it');else fig.removeAttribute('aria-label');fig.classList.toggle('end',sc&&fig.scrollLeft+fig.clientWidth>=fig.scrollWidth-2)}
const skFigRO=typeof ResizeObserver==='function'?new ResizeObserver(es=>es.forEach(e=>e.target.isConnected&&skFigFit(e.target))):null;
function skFigMount(host){host.querySelectorAll('.skp-fig').forEach(f=>{skFigFit(f);skFigRO&&skFigRO.observe(f);f.addEventListener('scroll',()=>f.classList.toggle('end',f.scrollLeft+f.clientWidth>=f.scrollWidth-2),{passive:true})})}

/* ---- the notes page ---- */
function skPage(n,o,big){
  const d=DOM[n.d],s=n.id;
  return`<article class="skpage${big?' big':''}" style="--dc:${d.color}" aria-label="Sketchnotes: ${esc(n.s)}">
<header class="skp-head">${skDoodle(o.doodle,s+'d',big?62:52,'skp-doo')}<div><p class="skp-kick">${esc(d.name)} · ${esc(n.s)}</p><h3 class="skp-title"><span>${esc(o.title)}${skUnder(s+'u')}</span></h3></div></header>
<p class="skp-big">${skInline(o.big)}</p>
<h4 class="skp-h">Key ideas</h4>
<ol class="skp-keys">${o.keys.map((k,i)=>`<li>${skNum(i+1,s+'n'+i)}<div class="skp-k">${skInline(k.t)}</div>${k.m?`<p class="skp-m">${skCurl(s+'c'+i)}<span><span class="vh">Margin note: </span>${skInline(k.m)}</span></p>`:''}</li>`).join('')}</ol>
${o.diagram?`<figure class="skp-fig">${skDiagram(o.diagram,s+'g')}${skDiagram(o.diagram,s+'g',true)}<span class="skfig-cue" aria-hidden="true">scroll →</span>${o.diagram.caption?`<figcaption>${skInline(o.diagram.caption)}</figcaption>`:''}</figure>`:''}
<div class="skp-pair"><div class="skp-rem">${skBox(s+'r')}<b class="skp-lbl">${skDoodle('star',s+'s',26)}Remember this</b><p>${skInline(o.remember)}</p></div>
<div class="skp-trap">${skBox(s+'t')}<b class="skp-lbl">${skDoodle('warn',s+'w',26)}Common trap</b><p class="skp-no"><span class="tag">Not this:</span> <s>${skInline(o.trap.wrong)}</s></p><p class="skp-yes"><span class="tag">But this:</span> ${skInline(o.trap.right)}</p></div></div>
<div class="skp-sticky"><b class="skp-lbl">${skDoodle('chat',s+'f',26)}Explain it to a friend</b><p>${skInline(o.friend)}</p></div>
</article>`}

/* ---- flowcharts: two layouts drawn from the same graph, hand-drawn, walkable and readable as a list.
   Wide: layered ranks spread sideways (desktop columns). Tall: top-to-bottom rows at most two nodes wide, for phones
   and narrow columns; long charts grow downwards, never sideways. A card measures its width and takes the wide
   layout only when its text stays >= 14 px, so no chart needs a sideways pan. Edge labels are placed by
   skLabels, which tries spots along the edge and takes the first that touches no node and no other label. ---- */
function skFlowGraph(f){const out={},byId={};f.nodes.forEach(x=>{byId[x.id]=x;out[x.id]=[]});f.edges.forEach(e=>out[e.from]&&out[e.from].push(e));
  const st={},back=new Set(),post=[];const dfs=id=>{st[id]=1;for(const e of out[id]){if(st[e.to]===1)back.add(e);else if(!st[e.to]&&byId[e.to])dfs(e.to)}st[id]=2;post.push(id)};dfs(f.start);
  const topo=post.reverse(),rank={[f.start]:0};topo.forEach(id=>{rank[id]=rank[id]||0;out[id].forEach(e=>{if(!back.has(e))rank[e.to]=Math.max(rank[e.to]||0,rank[id]+1)})});
  return{out,byId,back,topo,rank,reach:new Set(topo)}}
const SKLPX=14;let SKLF='';
const skLW=(t,px)=>{if(!SKLF)SKLF=(getComputedStyle(document.documentElement).getPropertyValue('--ft')||'').trim()||'system-ui,sans-serif';skTW('',px);if(!skCtx)return String(t).length*px*.62;skCtx.font=`800 ${px}px ${SKLF}`;return skCtx.measureText(t).width};
/* items: [{t, c:[[x,y,anchor 'c'|'l'|'r'],...]}]; boxes: node rectangles. Returns the label SVG and the space it used. */
function skLabels(items,boxes){
  const ov=(a,b)=>Math.max(0,Math.min(a.x+a.w,b.x+b.w)-Math.max(a.x,b.x))*Math.max(0,Math.min(a.y+a.h,b.y+b.h)-Math.max(a.y,b.y));
  const busy=boxes.map(r=>({x:r.x-3,y:r.y-3,w:r.w+6,h:r.h+6}));let svg='',maxX=0,maxY=0;const lh=Math.round(SKLPX*1.15);
  items.forEach(it=>{if(!it.t)return;const lines=skWrap(it.t,it.max||132,SKLPX,skLW),w=Math.ceil(Math.max(...lines.map(l=>skLW(l,SKLPX))))+12,h=lines.length*lh+7;
    const c0=it.c[0]||[0,0,'c'],ring=[];for(const r of[14,24,36,50,66])for(const[dx,dy]of[[0,-1],[0,1],[1,0],[-1,0],[1,-1],[-1,-1],[1,1],[-1,1]])ring.push([c0[0]+dx*(r+w/2),c0[1]+dy*r,c0[2]]);
    let best=null,bo=Infinity;for(const[cx,cy,an]of it.c.concat(ring)){const x=an==='l'?cx:an==='r'?cx-w:cx-w/2,r={x,y:cy-h/2,w,h};const o=busy.reduce((a,b)=>a+ov(r,b),0)+(x<2||r.y<2?1e6:0);if(o<bo){bo=o;best=r;if(!o)break}}
    if(!best)return;busy.push({x:best.x-2,y:best.y-2,w:best.w+4,h:best.h+4});maxX=Math.max(maxX,best.x+w);maxY=Math.max(maxY,best.y+h);
    svg+=`<g class="skfl"><rect x="${Math.round(best.x)}" y="${Math.round(best.y)}" width="${w}" height="${h}" rx="5"/>${skTxt(Math.round(best.x+w/2),Math.round(best.y+4+SKLPX*.8),lines,SKLPX)}</g>`});
  return{svg,maxX,maxY}}
function skFlowLayout(f){
  const G=skFlowGraph(f),{out,byId,back,topo}=G,rank={...G.rank},NW=176,GX=40,GY=54,fs=17,lh=19;
  const indeg={};f.edges.forEach(e=>indeg[e.to]=(indeg[e.to]||0)+1);const side=new Set();
  topo.forEach(id=>{if(byId[id].type!=='decision')return;const fw=out[id].filter(e=>!back.has(e)),main=fw.filter(e=>byId[e.to].type!=='end'),ends=fw.filter(e=>byId[e.to].type==='end'&&indeg[e.to]===1&&!out[e.to].length);
    if(main.length===1&&ends.length&&ends.length<=2)ends.forEach(e=>{rank[e.to]=rank[id];side.add(e.to)})});
  const L={};f.nodes.forEach(x=>{const w=x.type==='decision'?NW-40:NW-22;L[x.id]=skWrap(x.text,w,fs)});
  const hOf=id=>L[id].length*lh+(byId[id].type==='decision'?26:20);
  const par={};topo.forEach(id=>{const fw=out[id].filter(e=>!back.has(e)),adj=fw.filter(e=>rank[e.to]===rank[id]+1&&!side.has(e.to)),main=adj.filter(e=>byId[e.to].type!=='end'),ends=adj.filter(e=>byId[e.to].type==='end');
    const sd=fw.filter(e=>side.has(e.to)),offs=fw.filter(e=>!adj.includes(e)&&!side.has(e.to)).map(e=>[e.to,0]);sd.forEach((e,k)=>offs.push([e.to,k?-1:1]));
    if(main.length===1){offs.push([main[0].to,0]);ends.forEach((e,k)=>offs.push([e.to,(k%2===0?1:-1)*(Math.floor(k/2)+1)]))}
    else adj.forEach((e,k)=>offs.push([e.to,k-(adj.length-1)/2]));
    offs.forEach(([to,o])=>(par[to]=par[to]||[]).push([id,o]))});
  const x={},ranks=[];topo.forEach(id=>(ranks[rank[id]]=ranks[rank[id]]||[]).push(id));
  ranks.forEach((ids,r)=>{if(!ids)return;ids.forEach(id=>{const ps=(par[id]||[]).filter(p=>x[p[0]]!=null);x[id]=ps.length?ps.reduce((a,p)=>a+x[p[0]]+p[1]*(NW+GX),0)/ps.length:0});
    ids.sort((a,b)=>x[a]-x[b]);for(let i=1;i<ids.length;i++)if(x[ids[i]]<x[ids[i-1]]+NW+GX)x[ids[i]]=x[ids[i-1]]+NW+GX;
    const shift=ids.reduce((a,id)=>a+x[id],0)/ids.length-ids.reduce((a,id)=>a+(par[id]&&par[id].length?par[id].reduce((s,p)=>s+x[p[0]]+p[1]*(NW+GX),0)/par[id].length:x[id]),0)/ids.length;
    if(r>0&&Math.abs(shift)>1)ids.forEach(id=>x[id]-=shift/2)});
  const minx=Math.min(...topo.map(id=>x[id]));let y=16;const pos={};
  ranks.forEach(ids=>{if(!ids)return;const h=Math.max(...ids.map(hOf));ids.forEach(id=>pos[id]={x:x[id]-minx+16,y:y+(h-hOf(id))/2,w:NW,h:hOf(id)});y+=h+GY});
  const nb=back.size,W=Math.max(...topo.map(id=>pos[id].x+NW))+16+(nb?30+nb*16:0),H=y-GY+18;
  return{kind:'wide',pos,L,back,out,W,H,fs,lh,byId,topo,reach:G.reach}}
/* the wide layout's edges and label spots */
function skFlowWideEdges(f,Lo,P){const{pos,back}=Lo;let edges='',bi=0;const items=[];const xr=Math.max(...Object.values(pos).map(p=>p.x+p.w));
  f.edges.forEach(e=>{const a=pos[e.from],b=pos[e.to];if(!a||!b)return;const dec=Lo.byId[e.from].type==='decision',it={t:e.label,c:[]};items.push(it);
    if(back.has(e)){const X=xr+18+bi++*16,y1=a.y+a.h/2,y2=b.y+b.h/2;edges+=skP(P.curveArrow([[a.x+a.w+2,y1],[X-4,y1+2],[X,(y1+y2)/2],[X-4,y2-2],[b.x+b.w+5,y2]]),'ska');
      it.c=[[X+4,(y1+y2)/2,'l'],[X+4,y1+14,'l'],[X+4,y2-14,'l'],[X-4,(y1+y2)/2,'r']];return}
    const ax=a.x+a.w/2,bx=b.x+b.w/2;
    if(Math.abs((a.y+a.h/2)-(b.y+b.h/2))<3){const s=bx>ax?1:-1,sx=ax+s*a.w/2,sy=a.y+a.h/2,ex=s>0?b.x-5:b.x+b.w+5;edges+=skP(P.arrow(sx+s*2,sy,ex,sy),'ska');
      const m=(sx+ex)/2;it.c=[[m,sy-12,'c'],[m,sy+12,'c'],[m,sy,'c'],[sx+s*4,sy-12,s>0?'l':'r']];return}
    if(Math.abs(ax-bx)<4){edges+=skP(P.arrow(ax,a.y+a.h+2,bx,b.y-5),'ska');const m=(a.y+a.h+b.y)/2;it.c=[[ax+6,m,'l'],[ax-6,m,'r'],[ax,m,'c'],[ax+6,a.y+a.h+12,'l'],[ax+6,b.y-14,'l']]}
    else if(dec&&b.y>a.y&&Math.abs(bx-ax)>a.w*.6){const s=bx>ax?1:-1,sx=ax+s*a.w/2,sy=a.y+a.h/2;edges+=skP(P.curveArrow([[sx+s*2,sy],[bx-s*12,sy+3],[bx,sy+20],[bx,b.y-5]]),'ska');
      const an=s>0?'l':'r';it.c=[[sx+s*6,sy-12,an],[sx+s*6,sy+14,an],[bx+6,(sy+20+b.y)/2,'l'],[bx-6,(sy+20+b.y)/2,'r'],[bx,(sy+20+b.y)/2,'c']]}
    else{const y1=a.y+a.h,my=(y1+b.y)/2;edges+=skP(P.curveArrow([[ax,y1+2],[ax+(bx-ax)*.15,my-4],[bx-(bx-ax)*.15,my+4],[bx,b.y-5]]),'ska');
      const at=t=>[ax+(bx-ax)*t,y1+(b.y-y1)*t];it.c=[];[.35,.5,.2,.65,.8,.12,.9].forEach(t=>{const[x,y]=at(t);it.c.push([x,y,'c'],[x+6,y,'l'],[x-6,y,'r'])})}});
  return{edges,items}}
/* the tall layout: rows of at most two nodes, siblings side by side, skipped rows and loops run in side gutters */
function skFlowTall(f,PW){
  const G=skFlowGraph(f),{out,byId,back,topo,rank}=G,fs=15,lh=17,GAP=14;
  /* a decision's one-off result (an end reached only from it) sits beside the decision, so the main line runs straight on */
  const indeg={},side={},pair={};f.edges.forEach(e=>indeg[e.to]=(indeg[e.to]||0)+1);
  topo.forEach(id=>{if(byId[id].type!=='decision')return;const fw=out[id].filter(e=>!back.has(e)),main=fw.filter(e=>byId[e.to].type!=='end'),ends=fw.filter(e=>byId[e.to].type==='end'&&indeg[e.to]===1&&!out[e.to].length);
    const lw=t=>Math.max(...String(t).split(/\s+/).map(x=>skTW(x,fs))),e=ends.find(e=>lw(byId[e.to].text)+26<=(PW-60)*.6);
    if(main.length&&e){side[e.to]=id;pair[id]=e.to;rank[e.to]=rank[id]}});
  const ranks=[];topo.forEach(id=>(ranks[rank[id]]=ranks[rank[id]]||[]).push(id));
  const inE={};f.edges.forEach(e=>{if(!back.has(e))(inE[e.to]=inE[e.to]||[]).push(e)});
  const ord={},rows=[];let k=0;
  ranks.forEach(ids=>{if(!ids)return;
    const key=id=>{const ps=(inE[id]||[]).filter(e=>ord[e.from]!=null);if(!ps.length)return[1e9,0,id];const e=ps.reduce((a,b)=>ord[a.from]<=ord[b.from]?a:b);return[ord[e.from],out[e.from].indexOf(e),e.from]};
    ids=ids.filter(id=>!side[id]);const ks=Object.fromEntries(ids.map(id=>[id,key(id)])),srt=[...ids].sort((a,b)=>ks[a][0]-ks[b][0]||ks[a][1]-ks[b][1]);
    const groups=[];srt.forEach(id=>{const g=groups[groups.length-1];if(g&&ks[g[0]][2]===ks[id][2])g.push(id);else groups.push([id])});
    let cur=[];const flush=()=>{if(cur.length){cur.forEach(id=>ord[id]=k++);rows.push(cur);cur=[]}};
    groups.forEach(g=>{if(g.length===2&&cur.length===1)flush();g.forEach(id=>{if(pair[id]){flush();cur=[id,pair[id]];flush();rows[rows.length-1].side=1;return}cur.push(id);if(cur.length===2)flush()})});flush()});
  const rowOf={},col={};rows.forEach((r,i)=>r.forEach((id,j)=>{rowOf[id]=i;col[id]=r.length===1?'c':j?'r':'l'}));
  /* which edges run in a gutter, on which side, in which lane */
  const gut=[],lanes={L:[],R:[]};
  f.edges.forEach(e=>{if(!byId[e.from]||!byId[e.to]||rowOf[e.from]==null||rowOf[e.to]==null)return;const a=rowOf[e.from],b=rowOf[e.to];if(!back.has(e)&&(b===a+1||(b===a&&side[e.to]===e.from)))return;
    const cf=col[e.from],ct=col[e.to],s=cf==='l'?'L':cf==='r'?'R':ct==='l'?'L':ct==='r'?'R':back.has(e)?'R':'L',lo=Math.min(a,b),hi=Math.max(a,b);
    let j=lanes[s].findIndex(ls=>ls.every(([p,q])=>hi<p||lo>q));if(j<0){j=lanes[s].length;lanes[s].push([])}lanes[s][j].push([lo,hi]);gut.push({e,s,j,a,b})});
  const GL=lanes.L.length?6+lanes.L.length*9:4,GR=lanes.R.length?6+lanes.R.length*9:4,A=PW-GL-GR,SG=50;
  const pad=id=>byId[id].type==='decision'?34:22,L={},pos={},sw=id=>Math.max((A-SG)*.38,Math.min((A-SG)*.5,Math.max(...byId[id].text.split(/\s+/).map(x=>skTW(x,fs)))+30));
  rows.forEach(r=>r.forEach((id,j)=>{const t=byId[id].text,w=r.length===1?Math.min(A,Math.max(A*.62,skTW(t,fs)+pad(id))):r.side?(j?sw(r[1]):A-SG-sw(r[1])):(A-GAP)/2;L[id]=skWrap(t,w-pad(id),fs);pos[id]={w,h:L[id].length*lh+(byId[id].type==='decision'?24:18)}}));
  /* gaps between rows: room for labels and for gutter edges crossing over */
  const dlab=new Array(rows.length+1).fill(0),cross=new Array(rows.length+1).fill(0);
  f.edges.forEach(e=>{if(e.label&&!back.has(e)&&rowOf[e.to]===rowOf[e.from]+1)dlab[rowOf[e.from]+1]=1});
  const ex={},en={};gut.forEach(g=>{const ge=g.a+1,gi=g.b;g.ge=ge;g.gi=gi;g.ke=ex[ge]=(ex[ge]||0)+1;g.ki=en[gi]=(en[gi]||0)+1;if(g.e.label)dlab[ge]=1});
  for(let i=0;i<=rows.length;i++)cross[i]=(ex[i]||0)+(en[i]||0);
  const gapH=i=>i===0?(cross[0]?14+cross[0]*9:10):i===rows.length?(cross[i]?18+cross[i]*9+(dlab[i]?22:0):12):30+(dlab[i]?22:0)+cross[i]*9;
  const gapTop=[];let y=0;rows.forEach((r,i)=>{gapTop[i]=y;y+=gapH(i);const h=Math.max(...r.map(id=>pos[id].h));
    r.forEach((id,j)=>{const p=pos[id];p.x=r.length===1?GL+(A-p.w)/2:j?GL+A-p.w:GL;p.y=y+(h-p.h)/2});y+=h});
  gapTop[rows.length]=y;y+=gapH(rows.length);
  return{kind:'tall',pos,L,back,out,W:PW,H:Math.ceil(y),fs,lh,byId,topo,reach:G.reach,rows,rowOf,gut,GL,GR,gapTop,gapH,side}}
function skFlowTallEdges(f,Lo,P){const{pos,back,rowOf,gut,GL,GR,W,gapTop,gapH}=Lo;let edges='';const items=[];
  const cl=(v,a,b)=>Math.max(a,Math.min(b,v)),gmid=i=>gapTop[i]+gapH(i)/2;
  f.edges.forEach(e=>{const a=pos[e.from],b=pos[e.to];if(!a||!b||back.has(e))return;
    if(Lo.side[e.to]===e.from){const y=Math.min(a.y+a.h/2,b.y+b.h/2),x1=a.x+a.w+2,x2=b.x-5;edges+=skP(P.arrow(x1,y,x2,y),'ska');const mx=(x1+x2)/2;
      items.push({t:e.label,max:Math.max(70,Lo.W/2-24),c:[[mx,y,'c'],[mx,y-14,'c'],[mx,y+14,'c'],[x1+4,a.y-12,'l'],[x1+4,a.y+a.h+12,'l']]});return}
    if(rowOf[e.to]!==rowOf[e.from]+1)return;
    const sx=cl(b.x+b.w/2,a.x+16,a.x+a.w-16),tx=cl(sx,b.x+16,b.x+b.w-16),y1=a.y+a.h+2,y2=b.y-5;
    edges+=skP(Math.abs(sx-tx)<2?P.arrow(sx,y1,tx,y2):P.curveArrow([[sx,y1],[sx,y1+(y2-y1)*.38],[tx,y2-(y2-y1)*.38],[tx,y2]]),'ska');
    const mx=(sx+tx)/2,my=(y1+y2)/2;items.push({t:e.label,max:Math.max(70,Lo.W/2-24),c:[[mx,my,'c'],[mx+7,my,'l'],[mx-7,my,'r'],[mx,y1+11,'c'],[mx,y2-11,'c'],[sx+7,y1+11,'l'],[sx-7,y1+11,'r']]})});
  gut.forEach(g=>{const{e,s,j}=g,a=pos[e.from],b=pos[e.to];const X=s==='L'?GL-7-j*11:W-GR+7+j*11;
    const sx=s==='L'?a.x+12:a.x+a.w-12,tx=s==='L'?b.x+12:b.x+b.w-12,ye=gapTop[g.ge]+7+(g.ke-1)*9,yi=gapTop[g.gi]+gapH(g.gi)-7-(g.ki-1)*9;
    const pts=[[sx,a.y+a.h+2],[sx,ye],[X,ye],[X,yi],[tx,yi],[tx,b.y-5]];edges+=skP(P.poly(pts,false,.5)+P.head(tx,b.y-5,Math.PI/2),'ska');
    const inA=s==='L'?'l':'r',outA=s==='L'?'r':'l',c=[[sx+(s==='L'?6:-6),ye,inA],[sx+(s==='L'?-6:6),ye,outA],[tx+(s==='L'?6:-6),yi,inA]];
    const lo=Math.min(g.ge,g.gi),hi=Math.max(g.ge,g.gi);for(let i=lo;i<=hi;i++)c.push([X+(s==='L'?6:-6),gmid(i),inA]);
    items.push({t:e.label,max:Math.max(70,Lo.W/2-24),c})});
  return{edges,items}}
function skFlowSvg(f,mode,PW){
  const Lo=mode==='tall'?skFlowTall(f,PW):skFlowLayout(f),P=skPen(f.id),{pos,L,fs,lh}=Lo;let nodes='';
  const{edges,items}=mode==='tall'?skFlowTallEdges(f,Lo,P):skFlowWideEdges(f,Lo,P);
  const lb=skLabels(items,Object.values(pos)),W=Math.ceil(Math.max(Lo.W,lb.maxX+6)),H=Math.ceil(Math.max(Lo.H,lb.maxY+6));
  f.nodes.forEach(nd=>{const p=pos[nd.id];if(!p)return;const{x,y,w,h}=p,t=nd.type;let sh,fl;
    if(t==='decision'){const pts=[[x+14,y],[x+w-14,y],[x+w,y+h/2],[x+w-14,y+h],[x+14,y+h],[x,y+h/2]];sh=P.poly(pts,true,.8);fl=P.fillPoly(pts)}
    else if(t==='start'||t==='end'){sh=P.stadium(x,y,w,h,.9);fl=P.fillRect(x+6,y,w-12,h)}else{sh=P.rect(x,y,w,h,.8);fl=P.fillRect(x,y,w,h)}
    nodes+=`<g class="skfn t-${t}" data-fn="${esc(nd.id)}">${skP(fl,'skf')}${skP(sh)}${skTxt(x+w/2,y+(h-(L[nd.id].length-1)*lh)/2+fs*.36,L[nd.id],fs)}</g>`});
  return{svg:`<svg class="skfsvg ${Lo.kind}" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="${esc('Flowchart: '+f.title+'. A step-by-step text version follows.')}">${edges}${nodes}${lb.svg}</svg>`,Lo}}
function skFlowList(f,Lo){const order=[f.start,...Lo.topo.filter(id=>id!==f.start)],num=Object.fromEntries(order.map((id,i)=>[id,i+1]));
  return`<ol class="skf-list">${order.map(id=>{const nd=Lo.byId[id],ex=Lo.out[id];return`<li value="${num[id]}"><b>${nd.type==='decision'?'Ask: ':nd.type==='end'?'Result: ':nd.type==='start'?'Start: ':''}</b>${esc(nd.text)}${ex.length?` <span class="muted">${ex.map(e=>`${e.label?esc(e.label[0].toUpperCase()+e.label.slice(1))+': go':'Then go'} to step ${num[e.to]}`).join('. ')}.</span>`:' <span class="muted">(end)</span>'}</li>`}).join('')}</ol>`}
/* a one-line key to the shapes, shown once above a list of charts */
function skFlowKey(){const P=skPen('key'),i=(d,cls)=>`<svg class="skk ${cls}" viewBox="0 0 40 22" width="34" height="19" aria-hidden="true"><path class="skf" d="${d[1]}"/><path class="sks" d="${d[0]}"/></svg>`;
  const hex=[[7,2],[33,2],[38,11],[33,20],[7,20],[2,11]];
  return`<p class="skf-key"><span>${i([P.stadium(2,3,36,16,.4),P.fillRect(5,3,30,16)],'t-start')}Rounded: start or result</span><span>${i([P.poly(hex,true,.4),P.fillPoly(hex)],'t-decision')}Hexagon: a question; follow the arrow that matches your answer</span><span>${i([P.rect(3,3,34,16,.4),P.fillRect(3,3,34,16)],'t-step')}Box: a step to do</span><span>Arrows show the order. Walk through a chart to follow it one step at a time.</span></p>`}
function skFlowCard(f,o={}){const d=DOM[o.d||'prog'],G=skFlowGraph(f);
  const sk=(f.skills||[]).filter(id=>NODE[id]);
  return`<section class="skflow" id="fl-${esc(f.id)}" data-flow="${esc(f.id)}" style="--dc:${d.color}">
<div class="skf-h"><h4>${esc(f.title)}</h4><span class="skf-kind">${f.kind==='process'?'Process':'Decision'}</span></div>${f.intro?`<p class="skf-intro">${skInline(f.intro)}</p>`:''}
<div class="skf-pan" role="region" aria-label="${esc(f.title)}: flowchart"></div>
<div class="skf-tools"><button type="button" class="btn sm" data-fwalk="${esc(f.id)}">Walk through it</button>${o.skills&&sk.length?`<span class="skf-used">Used in ${sk.map(id=>`<a href="#skill-${slugOf(id)}">${esc(NODE[id].s)}</a>`).join(', ')}</span>`:''}</div>
<div class="skf-walk" hidden aria-live="polite"></div>
<details class="skf-text"><summary>Read it as a numbered list</summary>${skFlowList(f,G)}</details></section>`}
/* draw each card's chart for the width it has, and again when that width changes */
function skFlowDraw(card){const pan=card.querySelector('.skf-pan'),[f]=skFlowFind(card.dataset.flow);if(!pan||!f)return;
  const cs=getComputedStyle(pan),cw=Math.floor(pan.clientWidth-parseFloat(cs.paddingLeft)-parseFloat(cs.paddingRight))||Math.min(innerWidth-48,900);
  if(!card._wide){const Lo=skFlowLayout(f),P=Lo.pos,crosses=f.edges.some(e=>{const a=P[e.from],b=P[e.to];if(!a||!b||Lo.back.has(e))return false;const x1=a.x+a.w/2,y1=a.y+a.h,x2=b.x+b.w/2,y2=b.y;
      return Object.entries(P).some(([id,r])=>{if(id===e.from||id===e.to)return false;for(let t=.1;t<.95;t+=.05){const x=x1+(x2-x1)*t,y=y1+(y2-y1)*t;if(x>r.x+4&&x<r.x+r.w-4&&y>r.y+4&&y<r.y+r.h-4)return true}return false})});
    card._wide=crosses?Infinity:Lo.W} // a wide drawing whose arrows would cut through boxes is never used: the tall one routes around them
  const wide=card._wide,mode=cw>=wide*.82?'wide':'tall',PW=Math.max(260,Math.min(560,cw)),key=mode+(mode==='tall'?PW:'');
  if(card._key===key)return;card._key=key;pan.innerHTML=skFlowSvg(f,mode,PW).svg;card.dataset.layout=mode;
  const w=card.querySelector('.skf-walk');if(w&&!w.hidden&&w.dataset.cur)card.querySelectorAll('.skfn').forEach(g=>g.classList.toggle('on',g.dataset.fn===w.dataset.cur))}
const skFlowRO=typeof ResizeObserver==='function'?new ResizeObserver(es=>es.forEach(e=>{const c=e.target.closest('.skflow');if(c&&c.isConnected)skFlowDraw(c)})):null;
function skPanStart(host){host.querySelectorAll('.skflow').forEach(card=>{skFlowDraw(card);const pan=card.querySelector('.skf-pan');if(skFlowRO&&pan)skFlowRO.observe(pan)})}
if(document.fonts&&document.fonts.ready)document.fonts.ready.then(()=>{skCtx=null;document.querySelectorAll('.skflow').forEach(c=>{c._key=null;c._wide=null;skFlowDraw(c)})});
function skFlowFind(id){for(const d in SKF){const f=(SKF[d].flows||[]).find(x=>x.id===id);if(f)return[f,d]}return[]}
/* the scroller a node lives in: the view, or the page */
const skScroller=el=>{for(let p=el.parentElement;p;p=p.parentElement){const s=getComputedStyle(p);if(/(auto|scroll)/.test(s.overflowY)&&p.scrollHeight>p.clientHeight+2)return p}return document.scrollingElement};
/* keep the highlighted node and its instruction on screen together: the instruction pins above the dock,
   and the chart scrolls (both ways) so the node sits in the space left between the top bar and the instruction */
function skWalkReveal(card,id){const g=card.querySelector(`.skfn[data-fn="${CSS.escape(id)}"]`),w=card.querySelector('.skf-walk'),pan=card.querySelector('.skf-pan');if(!g||!w)return;
  const dock=document.getElementById('dock'),dr=dock&&dock.getClientRects().length?dock.getBoundingClientRect():null,db=dr&&dr.top<innerHeight&&getComputedStyle(dock).visibility!=='hidden'?innerHeight-dr.top:0;
  card.style.setProperty('--skw-b',Math.round(db+8)+'px');const sm=REDUCED?'auto':'smooth';
  if(pan&&pan.scrollWidth>pan.clientWidth+1){const b=g.getBoundingClientRect(),pr=pan.getBoundingClientRect();pan.scrollTo({left:Math.max(0,pan.scrollLeft+b.left+b.width/2-pr.left-pan.clientWidth/2),behavior:sm})}
  const sc=skScroller(card),root=sc===document.scrollingElement,sr=root?{top:0}:sc.getBoundingClientRect(),hud=document.getElementById('hud');
  const top=Math.max(root?0:sr.top,hud&&hud.getClientRects().length?hud.getBoundingClientRect().bottom:0,root?0:sr.top+Math.min(parseFloat(getComputedStyle(sc).paddingTop)||0,90))+8;
  const bottom=innerHeight-db-8-w.offsetHeight-12,b=g.getBoundingClientRect(),want=top+Math.max(0,(bottom-top-b.height)/2),dy=b.top-want;
  if(Math.abs(dy)>4)(root?window:sc).scrollBy({top:dy,behavior:sm})}
function skWalk(card,f,id){const w=card.querySelector('.skf-walk'),nd=f.nodes.find(x=>x.id===id);if(!nd||!w)return;const ex=f.edges.filter(e=>e.from===id);
  card.querySelectorAll('.skfn').forEach(g=>g.classList.toggle('on',g.dataset.fn===id));
  w.hidden=false;w.dataset.cur=id;card.classList.add('walking');
  w.innerHTML=`<p class="skw-k">${nd.type==='decision'?'Ask yourself':nd.type==='end'?'Where you land':nd.type==='start'?'Start here':'Do this'}</p><p class="skw-t">${esc(nd.text)}</p><div class="acts">${ex.length?ex.map(e=>`<button type="button" class="btn sm${ex.length>1?' ghost':''}" data-fgo="${esc(e.to)}">${esc(e.label||'Next')}</button>`).join(''):''}<button type="button" class="btn sm ghost" data-fgo="${esc(f.start)}">${ex.length?'Start again':'Walk it again'}</button><button type="button" class="btn sm ghost" data-fstop>Close</button></div>`;
  requestAnimationFrame(()=>skWalkReveal(card,id))}

/* ---- mind map: the skill in the middle, guide topics grouped into branches; a topic opens in the guide ---- */
function skBranches(o,G){const ts=G.topics,ix=Object.fromEntries(ts.map((t,i)=>[t.id,i]));
  const m=(o&&Array.isArray(o.map)?o.map:[]).filter(b=>b&&ix[b.from]!=null).sort((a,b)=>ix[a.from]-ix[b.from]);
  if(m.length>=2&&ix[m[0].from]===0)return m.map((b,i)=>({label:b.label,topics:ts.slice(ix[b.from],i+1<m.length?ix[m[i+1].from]:ts.length)}));
  return[['core','The core'],['important','Important next'],['advanced','Going further']].map(([k,l])=>({label:l,topics:ts.filter(t=>(t.level||'core')===k)})).filter(b=>b.topics.length)}
function skMindMap(n,o,G){const d=DOM[n.d],br=skBranches(o,G),rd=gRead(n.id),P=skPen(n.id+'mm');
  return`<div class="skmm-wrap" style="--dc:${d.color}"><div class="skmm" style="--rows:${Math.ceil(br.length/2)}"><svg class="skmm-ln" aria-hidden="true"></svg>
<div class="skmm-c"><svg viewBox="0 0 200 110" preserveAspectRatio="none" aria-hidden="true"><path class="skf" d="${P.ell(102,57,88,45,1)}"/><path vector-effect="non-scaling-stroke" class="sks" d="${P.ell(100,55,92,48,2)}"/></svg><b>${esc(n.s)}</b><small>${G.topics.length} topics · ${rd.filter(x=>G.topics.some(t=>t.id===x)).length} read</small></div>
${br.map((b,i)=>`<div class="skmm-br ${i%2?'r':'l'}" style="--r:${Math.floor(i/2)+1}"><h5><span>${esc(b.label)}${skUnder(n.id+'b'+i)}</span></h5><ul>${b.topics.map(t=>`<li><button type="button" class="skmm-t${rd.includes(t.id)?' done':''}" data-mmt="${esc(t.id)}"><span class="lvdot lv-${esc(t.level||'core')}" aria-hidden="true"></span>${esc(t.title)}${rd.includes(t.id)?'<span class="vh"> (read)</span>':''}</button></li>`).join('')}</ul></div>`).join('')}
</div><p class="small muted skmm-key"><span class="lvdot lv-core"></span>core <span class="lvdot lv-important"></span>important <span class="lvdot lv-advanced"></span>advanced. Select a topic to open it in the guide.</p></div>`}
function skMMDraw(el){const svg=el.querySelector('.skmm-ln'),c=el.querySelector('.skmm-c');if(!svg||!c||!el.isConnected)return;const B=el.getBoundingClientRect(),C=c.getBoundingClientRect();if(!B.width)return;
  const P=skPen(el.dataset.seed||'mm');let d='';const nar=[];const cx=C.left-B.left+C.width/2,cy=C.top-B.top+C.height/2;
  el.querySelectorAll('.skmm-br h5 span').forEach(h=>{const r=h.getBoundingClientRect(),hx=r.left-B.left,hy=r.top-B.top+r.height/2;
    if(r.right-B.left<C.left-B.left){const x2=r.right-B.left+6;d+=P.smooth([[C.left-B.left+8,cy],[(C.left-B.left+x2)/2,(cy+hy)/2+P.J(6)],[x2,hy]],false)}
    else if(r.left-B.left>C.right-B.left){const x1=C.right-B.left-8;d+=P.smooth([[x1,cy],[(x1+hx-6)/2,(cy+hy)/2+P.J(6)],[hx-6,hy]],false)}
    else{nar.push([hx,hy])}});
  if(nar.length){const y1=C.bottom-B.top-6,last=nar[nar.length-1][1];d+=P.smooth([[cx,y1],[cx-20,y1+12],[18,y1+16],[7,y1+34]],false)+P.line(7,y1+34,7,last,.8);nar.forEach(([hx,hy])=>{d+=P.smooth([[7,hy-14],[9,hy-3],[16,hy],[hx-6,hy]],false)})}
  svg.setAttribute('viewBox',`0 0 ${Math.round(B.width)} ${Math.round(B.height)}`);svg.innerHTML=`<path d="${d}"/>`}
const skMMRO=typeof ResizeObserver==='function'?new ResizeObserver(es=>es.forEach(e=>skMMDraw(e.target))):null;
function skMMMount(host){host.querySelectorAll('.skmm').forEach(el=>{el.dataset.seed=S.node+'mm';requestAnimationFrame(()=>skMMDraw(el));skMMRO&&skMMRO.observe(el)})}

/* ---- thinking prompts beside the skill's scene art ---- */
function skSceneFallback(n,o){const d=DOM[n.d],P=skPen(n.id+'sc'),c=d.color,lt=mix(c,'#ffffff',.55),dk=mix(c,'#000000',.22);
  return`<svg class="skscene-fb" viewBox="0 0 300 300" role="img" aria-label="${esc('Paper sketch: a thought cloud over the '+d.name+' island')}"><rect width="300" height="300" style="fill:var(--skp-sky)"/>
<path d="M18 70 q10-12 24-4 q10-10 22 0 q12 0 10 10 h-62 q-4-6 6-6z" fill="#fff" opacity=".8"/><path d="M226 228 q8-10 20-4 q9-8 18 0 q10 0 8 8 h-52 q-3-5 6-4z" fill="#fff" opacity=".7"/>
<path d="M52 222 Q150 248 248 222 L206 262 Q186 268 176 284 Q150 294 128 280 Q112 266 94 262Z" fill="${dk}"/><path d="M150 236 L176 284 Q150 294 128 280Z" fill="#000" opacity=".18"/>
<path d="M52 222 Q90 204 150 206 Q212 204 248 222 Q150 248 52 222Z" fill="${lt}" stroke="#fff" stroke-opacity=".5" stroke-width="1.4"/>
<path d="M118 214 l8-16 l8 16z M164 216 l7-14 l7 14z" fill="${c}"/>
<path class="sks" d="${P.smooth([[60,150],[40,120],[62,92],[96,90],[112,60],[160,52],[196,70],[232,78],[256,112],[244,146],[208,160],[150,166],[60,150]],false)}" style="fill:var(--skp-paper)"/>
<circle class="skbub" cx="92" cy="174" r="8"/><circle class="skbub" cx="106" cy="192" r="4.5"/>
<g transform="translate(118 74) scale(1.6)">${skDoodle(o.doodle,n.id+'sd',40).replace(/^<svg[^>]*>|<\/svg>$/g,'')}</g>
<path class="skmark" d="${P.one(120,150,200,148,1.5)}"/></svg>`}
function skThink(n,o){const sid='scene-'+slugOf(n.id);
  return`<div class="skthink" style="--dc:${DOM[n.d].color}"><figure class="skscene">${artOr(sid,skSceneFallback(n,o),'scene',o.sceneAlt||`Thinking scene for ${n.t}`)}</figure>
<div class="skth-cards"><h4 class="skp-h">${skDoodle('thought',n.id+'th',28)}Imagine…</h4>
<ol class="skimag">${o.imagine.map((t,i)=>`<li>${skBox(n.id+'im'+i,'thin')}<span class="skth-n">${i+1}</span><p>${skInline(t)}</p></li>`).join('')}</ol>
<h4 class="skp-h">${skDoodle('bolt',n.id+'br',28)}What would break if…?</h4>
<p class="small muted">Say your answer out loud or jot it down first. Then compare it with the model answer.</p>
${o.breaks.map((b,i)=>`<div class="skbreak">${skBox(n.id+'bk'+i,'thin')}<p class="skbq">${skInline(b.q)}</p><details><summary>Show a model answer</summary><p>${skInline(b.a)}</p></details></div>`).join('')}</div></div>`}

/* ---- the Learn tab section and the full-page views ---- */
const SKTABS=[['notes','Notes'],['flows','Flowcharts'],['map','Mind map'],['think','Think']];
function renderSketch(n){
  const host=$('#sketchBox');if(!host)return;
  host.innerHTML=`<section class="sketch" aria-label="Sketchbook" style="--dc:${DOM[n.d].color}"><div class="skhead"><h4>Sketchbook</h4><a class="btn sm ghost" href="#notes-${slugOf(n.id)}">Open full page</a></div>
<div class="pills" role="group" aria-label="Sketchbook pages">${SKTABS.map(([k,l])=>`<button type="button" class="pill" data-sktab="${k}" aria-pressed="${k===SKTAB}">${l}</button>`).join('')}</div><div id="skBody" class="skbody"><p class="muted">Opening the sketchbook…</p></div></section>`;
  skFill($('#skBody'),n,SKTAB,false)}
function skFill(box,n,tab,full){
  const need=[skNotes(n.d),tab==='flows'||full?skFlows(n.d):null,tab==='map'||full?loadGuide(n.d):null];
  Promise.all(need).then(([nt,fl,gd])=>{if(!box.isConnected||S.node!==n.id)return;const o=nt&&nt[n.id];
    if(!o){box.innerHTML='<p class="empty">No sketchnotes for this skill yet.</p>';return}
    const flowsFor=()=>((fl||SKF[n.d]||{}).flows||[]).filter(f=>(f.skills||[]).includes(n.id)),G=gd&&gd[n.id];
    const mm=()=>G&&Array.isArray(G.topics)&&G.topics.length?skMindMap(n,o,G):'<p class="empty">The guide for this skill has no topics to map yet.</p>';
    const fls=()=>{const fs=flowsFor(),all=((fl||SKF[n.d]||{}).flows||[]).length;return(fs.length?skFlowKey()+fs.map(f=>skFlowCard(f,{d:n.d})).join(''):'<p class="empty">No flowchart for this skill yet.</p>')+`<p class="small" style="margin-top:12px"><a href="#flows-${n.d}">See all ${all} ${esc(DOM[n.d].name)} flowcharts</a></p>`};
    if(full){box.innerHTML=`<div class="sknv-grid"><div>${skPage(n,o,true)}</div><div>${skThink(n,o)}</div></div><h2 class="sknv-h">Mind map</h2>${mm()}<h2 class="sknv-h">Flowcharts</h2><div class="skflows">${fls()}</div>`;skMMMount(box);skPanStart(box);skFigMount(box);return}
    box.innerHTML=tab==='notes'?skPage(n,o):tab==='think'?skThink(n,o):tab==='map'?mm():fls();
    if(tab==='map')skMMMount(box);if(tab==='flows')skPanStart(box);if(tab==='notes')skFigMount(box);
  }).catch(()=>{if(box.isConnected)box.innerHTML='<p class="empty">The sketchbook didn’t load. Check your connection, then reload.</p>'})}
function renderNotesView(r){document.body.classList.remove('skprinting');
  const host=$('#notesView');if(!host)return;
  if(r.id){const n=NODE[r.id],d=DOM[n.d];S.sel=n.d;if(S.node!==n.id){S.node=n.id;RTAB='learn'}
    host.style.setProperty('--dc',d.color);
    host.innerHTML=`<nav class="crumb" aria-label="Breadcrumb"><a href="#atlas">Atlas</a><span aria-hidden="true">/</span><a href="#island-${d.id}">${esc(d.name)}</a><span aria-hidden="true">/</span><a href="#skill-${slugOf(n.id)}">${esc(n.s)}</a><span aria-hidden="true">/</span><h1 tabindex="-1" id="ntH">Sketchbook</h1></nav>
<div class="acts" style="margin:0 0 16px"><a class="btn sm" href="#skill-${slugOf(n.id)}">Back to the lesson</a><a class="btn sm ghost" href="#flows-${d.id}">All ${esc(d.name)} flowcharts</a><button type="button" class="btn sm ghost" data-skprint="one">Print this page</button><button type="button" class="btn sm ghost" data-skprint="all">Print all ${byDom(d.id).length} ${esc(d.name)} pages</button></div><div id="nvBody"><p class="muted">Opening the sketchbook…</p></div>`;
    skFill($('#nvBody'),n,'all',true);return}
  const d=DOM[r.d];S.sel=d.id;host.style.setProperty('--dc',d.color);
  host.innerHTML=`<nav class="crumb" aria-label="Breadcrumb"><a href="#atlas">Atlas</a><span aria-hidden="true">/</span><a href="#island-${d.id}">${esc(d.name)}</a><span aria-hidden="true">/</span><h1 tabindex="-1" id="ntH">Flowcharts</h1></nav><p class="lead">Decisions and processes from ${esc(d.full)}. Walk through any chart step by step, or read it as a list.</p><div id="nvBody"><p class="muted">Unrolling the charts…</p></div>`;
  skFlows(d.id).then(j=>{const b=$('#nvBody');if(!b||ROUTE!=='notes')return;const fs=(j&&j.flows)||[];
    b.innerHTML=fs.length?`<nav class="skf-toc" aria-label="Flowcharts on this island">${fs.map(f=>`<a class="chip" href="#fl-${esc(f.id)}" data-fjump="${esc(f.id)}">${esc(f.title)}</a>`).join('')}</nav>${skFlowKey()}<div class="skflows wide">${fs.map(f=>skFlowCard(f,{d:d.id,skills:true})).join('')}</div>`:'<p class="empty">No flowcharts for this island yet.</p>';skPanStart(b)})
  .catch(()=>{const b=$('#nvBody');if(b)b.innerHTML='<p class="empty">The flowcharts didn’t load. Check your connection, then reload.</p>'})}
/* print or save as PDF: the sketchnote page of one skill, or of every skill on the island, one sheet of paper each.
   The pages are laid out off screen at the printed width first, and each is scaled down just enough to fit its sheet. */
const SKPRINT_H=930; // A4 minus 12 mm margins is about 1035 CSS px tall at 186 mm (703 px) wide; the rest is headroom for print font metrics
function skPrint(which){const n=NODE[S.node];if(!n)return;const v=$('#v-notes');let box=$('#skPrint');if(!box){box=document.createElement('div');box.id='skPrint';box.setAttribute('aria-hidden','true');v.appendChild(box)}
  skNotes(n.d).then(nt=>{const ids=which==='all'?byDom(n.d).map(x=>x.id).filter(id=>nt[id]):[n.id];
    box.innerHTML=ids.map(id=>`<div class="skprint-sheet">${skPage(NODE[id],nt[id],false)}</div>`).join('');
    box.querySelectorAll('.skprint-sheet').forEach(sh=>{const pg=sh.firstElementChild;pg.style.zoom='';const h=pg.getBoundingClientRect().height;if(h>SKPRINT_H)pg.style.zoom=String(Math.floor(SKPRINT_H/h*100)/100)});
    document.body.classList.add('skprinting');const done=()=>{document.body.classList.remove('skprinting');removeEventListener('afterprint',done)};addEventListener('afterprint',done);
    window.print()})
  .catch(()=>toast('The sketchnotes didn’t load, so there is nothing to print yet.'))}
function skOpenTopic(tid){const n=NODE[S.node],el=document.getElementById('gt-'+tid);
  if(ROUTE==='skill'&&RTAB==='learn'&&el){el.open=true;markRead(n.id,tid);el.scrollIntoView({block:'start',behavior:REDUCED?'auto':'smooth'});const s=el.querySelector('summary');s&&s.focus({preventScroll:true});return}
  GOPEN=tid;RTAB='learn';if(ROUTE==='skill')renderDetail();else go('skill-'+slugOf(n.id))}
document.addEventListener('click',e=>{
  const t=e.target.closest('[data-sktab]');if(t){SKTAB=t.dataset.sktab;const n=NODE[S.node];document.querySelectorAll('[data-sktab]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.sktab===SKTAB)));const b=$('#skBody');if(b){b.innerHTML='<p class="muted">Turning the page…</p>';skFill(b,n,SKTAB,false)}return}
  const mt=e.target.closest('[data-mmt]');if(mt){skOpenTopic(mt.dataset.mmt);return}
  const pr=e.target.closest('[data-skprint]');if(pr){skPrint(pr.dataset.skprint);return}
  const fw=e.target.closest('[data-fwalk]');if(fw){const card=fw.closest('.skflow'),[f]=skFlowFind(fw.dataset.fwalk);if(f&&card){skWalk(card,f,f.start);card.querySelector('.skf-walk button')?.focus()}return}
  const fg=e.target.closest('[data-fgo]');if(fg){const card=fg.closest('.skflow'),[f]=skFlowFind(card&&card.dataset.flow);if(f){skWalk(card,f,fg.dataset.fgo);card.querySelector('.skf-walk button')?.focus()}return}
  const fs=e.target.closest('[data-fstop]');if(fs){const card=fs.closest('.skflow');card.querySelector('.skf-walk').hidden=true;card.classList.remove('walking');card.querySelectorAll('.skfn.on').forEach(g=>g.classList.remove('on'));card.querySelector('[data-fwalk]')?.focus();return}
  const fj=e.target.closest('[data-fjump]');if(fj){e.preventDefault();const el=document.getElementById('fl-'+fj.dataset.fjump);if(el){el.scrollIntoView({block:'start',behavior:REDUCED?'auto':'smooth'});el.querySelector('h4')?.setAttribute('tabindex','-1');el.querySelector('h4')?.focus({preventScroll:true})}}});
/* Esc in the sketchbook steps back to the skill room (or the island), not all the way to the atlas */
addEventListener('keydown',e=>{if(e.key!=='Escape'||ROUTE!=='notes')return;const tg=e.target,typing=tg&&(tg.tagName==='INPUT'||tg.tagName==='TEXTAREA'||tg.isContentEditable);
  if(typing||!$('#palette').hidden||!$('#menu').hidden)return;e.preventDefault();e.stopImmediatePropagation();const r=parseRoute();go(r.id?'skill-'+slugOf(r.id):'island-'+(r.d||S.sel))},true);

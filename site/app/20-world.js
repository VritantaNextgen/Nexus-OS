/* ---------- world: the pannable, zoomable paper sky ---------- */
const svgMap=$('#map');
let LYT=null,cam=null,camTw=0,VISWL=false;
const PANEL_W=440;
const layoutFor=()=>innerWidth/innerHeight<0.95?LAY.n:LAY.w;
function drawWorld(){
  LYT=layoutFor();const L=LYT,R=rng(11);UID=0;
  const X0=-L.W,X1=L.W*2;
  let o='';
  for(let i=0;i<120;i++)o+=`<circle class="star" cx="${(X0+R()*(X1-X0)).toFixed(0)}" cy="${(-L.H*.6+R()*L.H*1.3).toFixed(0)}" r="${(1+R()*1.6).toFixed(1)}"/>`;
  const [sx,sy,sr]=L.sun;o+=`<g class="wsun"><circle cx="${sx}" cy="${sy}" r="${sr*1.55}" style="fill:var(--sun)" opacity=".22"/><circle cx="${sx}" cy="${sy}" r="${sr}" style="fill:var(--sun)"/><circle cx="${sx+sr*.42}" cy="${sy-sr*.22}" r="${sr*.86}" style="fill:var(--bite)"/></g>`;
  for(let i=0;i<16;i++){const x=X0+R()*(X1-X0),y=L.H*(-.2+R()*.95),k=.14+R()*.14;o+=`<g transform="translate(${x.toFixed(0)},${y.toFixed(0)}) scale(${k.toFixed(2)})"><path class="far" d="${UNDER}"/><ellipse class="far" cx="0" cy="-2" rx="108" ry="22"/></g>`}
  for(let i=0;i<12;i++)o+=`<g opacity=".7">${cloud(X0+R()*(X1-X0),L.H*(-.3+R()*.9),.5+R()*.5)}</g>`;
  for(let x=X0;x<X1;x+=62)o+=`<circle class="cls" cx="${x}" cy="${(L.H-14+R()*10).toFixed(0)}" r="${(40+R()*18).toFixed(0)}"/>`;
  for(let x=X0+30;x<X1;x+=58)o+=`<circle class="cl" cx="${x}" cy="${(L.H+18+R()*8).toFixed(0)}" r="${(38+R()*16).toFixed(0)}"/>`;
  o+=`<rect class="cl" x="${X0}" y="${L.H+30}" width="${X1-X0}" height="${L.H}"/>`;
  const P=i=>L.pos[i],ID=D.map(d=>d.id),sel=ROUTE==='atlas'?null:S.sel;
  PAIRS.forEach(([a,b])=>{const [x1,y1]=P(ID.indexOf(a)),[x2,y2]=P(ID.indexOf(b)),hot=a===sel||b===sel;const mx=(x1+x2)/2,my=Math.min(y1,y2)-70*L.s;o+=`<path class="thr${hot?' hot':''}" ${hot?`style="stroke:${DOM[sel].color}"`:''} d="M${x1},${y1+40*L.s} Q${mx},${my} ${x2},${y2+40*L.s}"/>`});
  D.forEach((d,i)=>{o+=island(i,P(i)[0],P(i)[1],L.s,d.id===sel)});
  const top=L===LAY.w?[[30,.7,95,0],[60,.55,130,-50],[-60,.6,120,-20],[18,.45,110,-90]]:[[24,.5,80,-10],[40,.4,100,-60],[-40,.45,90,-30]];
  top.forEach(([y,k,dur,del])=>o+=`<g class="drift" style="animation-duration:${dur}s;animation-delay:${del}s">${cloud(0,y,k)}</g>`);
  o+=`<g class="drift" style="animation-duration:70s;animation-delay:-30s">${crane(0,L===LAY.w?92:70,1.1)}${crane(46,L===LAY.w?76:56,.8)}</g>`;
  svgMap.innerHTML=o;
  if(cam)setCam(cam);
}
function redrawWorld(){drawWorld()}
function vis(){
  const W=svgMap.clientWidth||innerWidth,H=svgMap.clientHeight||innerHeight,top=$('#hud').offsetHeight+8,bot=$('#dock').offsetHeight+10;
  const r={x:0,y:top,w:W,h:Math.max(120,H-top-bot)};
  // side layout: laptops, and phones held sideways (short and wide), keep panels beside the world, not under it
  const side=W>=900||(W>H&&H<=520);
  if(ROUTE==='island'){if(side){const p=$('#ipanel');r.w=Math.max(160,(p.offsetWidth?p.offsetLeft:W-PANEL_W-16)-8) /* offsetLeft ignores the slide-in transform */}else r.h=Math.max(140,H*0.42-top)}
  else if(ROUTE==='atlas'){
    // on phones the welcome note (first run) and the chips sit under the top bar: frame the islands below them
    const w=VISWL?$('#welcome'):null,wb=w&&!w.hidden&&!w.classList.contains('side')?w.getBoundingClientRect():null;
    if(wb&&wb.height&&!side){r.y=wb.bottom+6;r.h=Math.max(120,r.h-(r.y-top))}
    else if(VISWL&&!side){const pc=$('#pathChip'),cb=pc&&pc.offsetHeight?pc.getBoundingClientRect().bottom+6:0;if(cb>r.y){r.h=Math.max(120,r.h-(cb-r.y));r.y=cb}}
    const t=$('#today'),b=t&&t.offsetHeight?t.getBoundingClientRect():null;
    // Today's path opened on a phone lies over the bottom of the map rather than shrinking it below a readable size
    if(b&&b.width){if(side){r.x=b.right+12;r.w=W-r.x}else r.h=Math.max(W<600&&!t.classList.contains('min')?Math.min(r.h,H*.5):120,b.top-8-r.y)}}
  return{W,H,r};
}
function camFor(cx,cy,ww,wh,fill=.92){const{W,H,r}=vis(),k=Math.max(ww/(r.w*fill),wh/(r.h*fill)),sx=r.x+r.w/2,sy=r.y+r.h/2;return{x:cx-sx*k,y:cy-sy*k,w:W*k,h:H*k}}
// when the screen is taller than the islands need, the spare room goes to the sky above them, not to an empty cloud floor below
const camHome0=()=>{const c=camFor(LYT.W/2,LYT.H/2+18*LYT.s,LYT.W,LYT.H+40,1),{W,r}=vis(),k=c.w/W,floor=LYT.H+60*LYT.s,bot=c.y+(r.y+r.h)*k;if(bot>floor)c.y-=bot-floor;return c};
// the phone welcome note (or the chips under the top bar) only move the frame when the islands would otherwise sit under them
function islTop(){const r=svgMap.getBoundingClientRect(),g=[...svgMap.querySelectorAll('.isl')];if(!cam||!r.width||!g.length)return null;const k=cam.w/r.width;return Math.min(...g.map(e=>cam.y+(e.getBoundingClientRect().top-r.top)*k))}
const camHome=()=>{const c=camHome0();if(ROUTE!=='atlas')return c;
  const w=$('#welcome'),pc=$('#pathChip'),ob=w&&!w.hidden&&w.offsetHeight&&!w.classList.contains('side')?w:pc&&pc.offsetHeight?pc:null;if(!ob)return c;
  const t=islTop(),wb=ob.getBoundingClientRect().bottom;if(t!=null&&(t-c.y)/(c.w/(svgMap.clientWidth||innerWidth))>=wb+4)return c;
  // on a short phone there is not enough sky left below the note: keep the islands readable and let the note sit over the top ones
  VISWL=true;try{const v=vis();return v.r.h<v.H*.4?c:camHome0()}finally{VISWL=false}};
const camIsland=d=>{const i=D.findIndex(x=>x.id===d),[x,y]=LYT.pos[i],s=LYT.s;return camFor(x,y+20*s,720*s,600*s)};
function setCam(c){cam=c;svgMap.setAttribute('viewBox',`${c.x.toFixed(1)} ${c.y.toFixed(1)} ${c.w.toFixed(1)} ${c.h.toFixed(1)}`)}
function flyTo(c,ms=800){
  cancelAnimationFrame(camTw);
  if(!cam||REDUCED){setCam(c);return}
  const a={...cam},t0=performance.now();
  const step=now=>{const t=Math.min(1,(now-t0)/ms),e=t<.5?4*t*t*t:1-(-2*t+2)**3/2;setCam({x:a.x+(c.x-a.x)*e,y:a.y+(c.y-a.y)*e,w:a.w+(c.w-a.w)*e,h:a.h+(c.h-a.h)*e});if(t<1)camTw=requestAnimationFrame(step)};
  camTw=requestAnimationFrame(step);
}
function camForRoute(){return ROUTE==='island'||ROUTE==='skill'?camIsland(S.sel):camHome()}
function clampCam(c){
  const home=camHome(),minW=home.w*.22,maxW=home.w*1.5;
  if(c.w<minW||c.w>maxW){const nw=NX.clamp(c.w,minW,maxW),k=nw/c.w,cx=c.x+c.w/2,cy=c.y+c.h/2;c={x:cx-c.w*k/2,y:cy-c.h*k/2,w:c.w*k,h:c.h*k}}
  const cx=NX.clamp(c.x+c.w/2,-LYT.W*.2,LYT.W*1.2),cy=NX.clamp(c.y+c.h/2,-LYT.H*.3,LYT.H*1.15);
  return{x:cx-c.w/2,y:cy-c.h/2,w:c.w,h:c.h};
}
function zoomAt(px,py,f){
  const r=svgMap.getBoundingClientRect(),k=cam.w/r.width,wx=cam.x+(px-r.left)*k,wy=cam.y+(py-r.top)*k;
  let c={x:0,y:0,w:cam.w*f,h:cam.h*f};const nk=c.w/r.width;c.x=wx-(px-r.left)*nk;c.y=wy-(py-r.top)*nk;setCam(clampCam(c));
}
const ptrs=new Map();let drag=null;
svgMap.addEventListener('pointerdown',e=>{
  if(e.button>0)return;cancelAnimationFrame(camTw);
  ptrs.set(e.pointerId,{x:e.clientX,y:e.clientY});try{svgMap.setPointerCapture(e.pointerId)}catch(_){}
  if(ptrs.size===1)drag={moved:0,isl:e.target.closest('.isl'),pd:0};
  else if(drag&&ptrs.size===2){const [a,c]=[...ptrs.values()];drag.moved=99;drag.pd=Math.hypot(a.x-c.x,a.y-c.y)}
});
svgMap.addEventListener('pointermove',e=>{
  if(!ptrs.has(e.pointerId)||!drag)return;
  const prev=ptrs.get(e.pointerId);ptrs.set(e.pointerId,{x:e.clientX,y:e.clientY});
  if(ptrs.size===1){const dx=e.clientX-prev.x,dy=e.clientY-prev.y;drag.moved+=Math.abs(dx)+Math.abs(dy);if(drag.moved<6)return;const k=cam.w/svgMap.getBoundingClientRect().width;setCam(clampCam({...cam,x:cam.x-dx*k,y:cam.y-dy*k}));svgMap.classList.add('panning')}
  else if(ptrs.size===2){const [a,c]=[...ptrs.values()],d1=Math.hypot(a.x-c.x,a.y-c.y);if(drag.pd>0&&d1>0)zoomAt((a.x+c.x)/2,(a.y+c.y)/2,drag.pd/d1);drag.pd=d1}
});
const endPtr=e=>{
  if(!ptrs.has(e.pointerId))return;ptrs.delete(e.pointerId);svgMap.classList.remove('panning');
  if(ptrs.size===0&&drag){if(drag.moved<6&&drag.isl)go('island-'+drag.isl.dataset.d);drag=null}
};
svgMap.addEventListener('pointerup',endPtr);svgMap.addEventListener('pointercancel',endPtr);
svgMap.addEventListener('wheel',e=>{e.preventDefault();cancelAnimationFrame(camTw);zoomAt(e.clientX,e.clientY,Math.exp(NX.clamp(e.deltaY,-120,120)*0.0016))},{passive:false});
svgMap.addEventListener('keydown',e=>{const g=e.target.closest('.isl');if(g&&(e.key==='Enter'||e.key===' ')){e.preventDefault();go('island-'+g.dataset.d)}});
$('#zoom').addEventListener('click',e=>{const b=e.target.closest('[data-z]');if(!b)return;const r=svgMap.getBoundingClientRect(),z=b.dataset.z;
  if(z==='home'){go('atlas');flyTo(camHome());return}cancelAnimationFrame(camTw);zoomAt(r.left+r.width/2,r.top+r.height/2,z==='in'?0.75:1.33)});
let lastLyt=null;
const worldRO=new ResizeObserver(()=>{const L=layoutFor();if(L!==lastLyt){lastLyt=L;drawWorld()}setCam(camForRoute())});

// Draws the landing page's fallback pictures with the app's own paper drawing code (site/app/10-draw.js),
// so the page matches the world before any OpenArt image arrives. Prints JSON {islands:{<d>:svg}, hero:svg, night:svg, method:[svg×3]}.
// Run by tools/build.py: node site/landing/art.js
const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.join(__dirname, '..', '..');
const CURR = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'curriculum_graph.json'), 'utf8'));
const core = `const D=CURR.domains,N=CURR.nodes;const DOM=Object.fromEntries(D.map(d=>[d.id,d])),NODE=Object.fromEntries(N.map(n=>[n.id,n]));
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const hx=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16));
const mix=(a,b,t)=>{const x=hx(a),y=hx(b);return'#'+x.map((v,i)=>Math.round(v+(y[i]-v)*t).toString(16).padStart(2,'0')).join('')};
const rng=seed=>{let s=seed%2147483647||1;return()=>(s=s*16807%2147483647)/2147483647};
const byDom=d=>N.filter(n=>n.d===d);const level=()=>0;`;
const draw = fs.readFileSync(path.join(ROOT, 'site', 'app', '10-draw.js'), 'utf8');
const out = `
const isl=(id,x,y,k,trees)=>{const d=DOM[id],c=d.color,cl=mix(c,'#ffffff',.3),cd=mix(c,'#000000',.22);
  return '<g transform="translate('+x+','+y+') scale('+k+')"><path class="kr" d="'+UNDER+'"/><path class="krd" d="'+UNDER2+'"/><ellipse cx="0" cy="2" rx="112" ry="26" fill="'+cd+'"/><ellipse cx="0" cy="-4" rx="108" ry="22" fill="'+cl+'" stroke="#fff" stroke-opacity=".55" stroke-width="1.5"/>'+SPOTS.slice(0,trees).map(p=>tree(p,trees>4)).join('')+landmark(id,c,cl,cd)+'</g>'};
const sky=(id,W,H,night)=>'<defs><linearGradient id="'+id+'" x1="0" y1="0" x2="0" y2="1"><stop offset="0" class="sa'+(night?' n':'')+'"/><stop offset="1" class="sb'+(night?' n':'')+'"/></linearGradient></defs><rect width="'+W+'" height="'+H+'" fill="url(#'+id+')"/>';
const R=rng(7);
let hero=sky('hs',1200,620);hero+='<circle cx="1080" cy="96" r="70" class="sun" opacity=".22"/><circle cx="1080" cy="96" r="46" class="sun"/>';
for(let i=0;i<7;i++)hero+='<g opacity=".85">'+cloud(R()*1150,40+R()*300,.45+R()*.4)+'</g>';
for(let x=-40;x<1260;x+=60)hero+='<circle class="cls" cx="'+x+'" cy="'+(600+R()*14).toFixed(0)+'" r="'+(50+R()*16).toFixed(0)+'"/>';
for(let x=-10;x<1260;x+=54)hero+='<circle class="cl" cx="'+x+'" cy="'+(640+R()*10).toFixed(0)+'" r="'+(48+R()*14).toFixed(0)+'"/>';
const P=[[150,250],[430,200],[730,235],[1010,205],[250,470],[540,430],[830,465],[1080,420]];
D.forEach((d,i)=>{hero+=isl(d.id,P[i][0],P[i][1],[.82,.92,.86,.9,.95,1,.92,.88][i],4)});
hero+=crane(560,80,1.6)+crane(620,60,1.1);
UID=0;
let night=sky('ns',1200,420,true);for(let i=0;i<90;i++)night+='<circle class="star" cx="'+(R()*1200).toFixed(0)+'" cy="'+(R()*300).toFixed(0)+'" r="'+(0.8+R()*1.6).toFixed(1)+'"/>';
night+='<circle cx="150" cy="80" r="36" class="moon"/>';
D.forEach((d,i)=>{night+=isl(d.id,110+i*140,250+(i%2)*60,.55,3)});
for(let x=-40;x<1260;x+=60)night+='<circle class="cls" cx="'+x+'" cy="'+(410+R()*14).toFixed(0)+'" r="'+(40+R()*16).toFixed(0)+'"/>';
const islands=Object.fromEntries(D.map(d=>{UID=0;return[d.id,'<svg viewBox="-125 -142 250 250" aria-hidden="true">'+isl(d.id,0,0,1,3).replace(/<g transform="translate\\(0,0\\) scale\\(1\\)">/,'<g>')+'</svg>']}));
JSON.stringify({islands,hero:'<svg viewBox="0 0 1200 620" role="img" aria-label="Eight paper islands floating above the clouds, each topped with its landmark, with paper cranes overhead" preserveAspectRatio="xMidYMid slice">'+hero+'</svg>',
  night:'<svg viewBox="0 0 1200 420" role="img" aria-label="The eight paper islands under a starry night sky" preserveAspectRatio="xMidYMid slice">'+night+'</svg>'});`;
const ctx = { CURR };
vm.createContext(ctx);
process.stdout.write(vm.runInContext(`${core}\n${draw}\n${out}`, ctx));

/* ---------- Storybooks: one illustrated eight-page story per island (data/stories/<domain>.json) ----------
   A paper book: cover, eight pages and an ending. Each page has an OpenArt picture story-<d>-<n> with a drawn
   SVG scene as fallback, 60-120 words of narration, a Think question with a hidden answer and the skill it teaches.
   Routes: #stories (the shelf), #story-<d> (resume), #story-<d>-<n> (page n). Progress lives in S.story[d] = {p, done}.
   Also here: the first-run welcome note on the atlas and the Storybooks chip. */
let STIX=null,STIXW=null,STORIES={},STW={},STCUR=null,STTURN=0;
const loadStIx=()=>STIX?Promise.resolve(STIX):STIXW||(STIXW=fetch('data/stories/index.json').then(r=>{if(!r.ok)throw new Error('stories');return r.json()}).then(j=>STIX=Array.isArray(j)?j:[]).catch(e=>{STIXW=null;throw e}));
const loadStory=d=>STORIES[d]?Promise.resolve(STORIES[d]):STW[d]||(STW[d]=fetch('data/stories/'+d+'.json').then(r=>{if(!r.ok)throw new Error('story');return r.json()}).then(j=>STORIES[d]=j).catch(e=>{STW[d]=null;throw e}));
const stLast=st=>st.pages.length+1; // 0 cover, 1..n pages, n+1 the end
/* a drawn island scene keeps its own clip ids, so it never borrows one from the map */
let STU=0;const stIds=s=>{const p='s'+(STU++)+'_';return s.replace(/(id="|url\(#)k(\d+)/g,(m,a,n)=>a+p+'k'+n)};
const stHash=s=>{let h=7;for(const c of String(s))h=(h*31+c.charCodeAt(0))%2147483647;return h};

/* ---------- paper props: one per page, drawn as cut sheets (about 120 units wide, standing on y=0) ---------- */
const sp=(d,f,cx)=>solid(d,f,cx);
const ST_MOTIF={
  boxes:(c,cl,cd)=>[0,1,2,3].map(i=>sp(`M${-62+i*31},-8 V-48 H${-35+i*31} V-8 Z`,i===1?c:cl,-48+i*31)+`<text x="${-48+i*31}" y="-22" text-anchor="middle" font-size="13" font-weight="800" fill="${DK}">${[7,42,0,3][i]}</text><text x="${-48+i*31}" y="6" text-anchor="middle" font-size="8" fill="${DK}" opacity=".7">${'0x'+(10+i*4).toString(16)}</text>`).join(''),
  stack:(c,cl,cd)=>[0,1,2,3].map(i=>sp(`M-46,${-8-i*20} V${-24-i*20} H46 V${-8-i*20} Z`,i===3?c:i%2?cl:cd,0)).join('')+`<path d="M58,-90 V-14 M50,-82 L58,-92 L66,-82" fill="none" stroke="${DK}" stroke-width="3" stroke-linecap="round"/>`,
  arrow:(c,cl,cd)=>sp('M-64,-8 V-44 H-28 V-8 Z',cl,-46)+sp('M24,-8 V-44 H60 V-8 Z',c,42)+`<path d="M-40,-30 C-20,-70 10,-70 34,-38" fill="none" stroke="${RED}" stroke-width="4" stroke-linecap="round"/><path d="M28,-46 L38,-34 L22,-34 Z" fill="${RED}"/><circle cx="-46" cy="-26" r="5" fill="${DK}"/>`,
  heap:(c,cl,cd)=>[[-50,0,c],[-18,0,cl],[14,0,cd],[-34,-26,cl],[-2,-26,c],[-18,-52,cd]].map(([x,y,f])=>sp(`M${x},${y-8} V${y-32} H${x+30} V${y-8} Z`,f,x+15)).join('')+sp('M34,-8 V-28 H58 V-8 Z',PAP,46)+`<path d="M36,-10 L56,-26 M36,-26 L56,-10" stroke="${RED}" stroke-width="2.4"/>`,
  blueprint:(c,cl,cd)=>sp('M-66,-8 V-80 H-6 V-8 Z','#5a7ec8',-36)+`<path d="M-56,-30 V-52 L-36,-68 L-16,-52 V-30 Z" fill="none" stroke="#fff" stroke-width="2" stroke-dasharray="4 3"/>`+sp('M8,-8 V-40 L30,-58 L52,-40 V-8 Z',c,30)+`<rect x="24" y="-26" width="12" height="18" fill="${DK}"/>`,
  shapes:(c,cl,cd)=>sp('M-64,-8 V-44 H-30 V-8 Z',c,-47)+`<circle cx="0" cy="-30" r="20" fill="${cl}" stroke="#fff" stroke-opacity=".5"/>`+sp('M30,-8 L48,-48 L66,-8 Z',cd,48)+`<path d="M-47,-60 V-76 H48 V-60 M0,-76 V-56" fill="none" stroke="${DK}" stroke-width="2.4"/>`,
  threads:(c,cl,cd)=>sp('M-58,-8 V-50 H-30 V-8 Z',c,-44)+sp('M30,-8 V-50 H58 V-8 Z',cl,44)+`<path d="M-30,-40 C-6,-70 6,-10 30,-40 M-30,-20 C-6,10 6,-60 30,-20" fill="none" stroke="${RED}" stroke-width="3"/><circle cx="0" cy="-30" r="6" fill="${DK}"/>`,
  machine:(c,cl,cd)=>sp('M-30,-8 V-60 H30 V-8 Z',c,0)+`<circle cx="0" cy="-34" r="11" fill="${cl}"/><path d="M-62,-30 H-34 M34,-30 H62" stroke="${DK}" stroke-width="3"/><path d="M-40,-36 L-32,-30 L-40,-24 M56,-36 L64,-30 L56,-24" fill="none" stroke="${DK}" stroke-width="3"/><rect x="-70" y="-38" width="12" height="16" rx="2" fill="${cl}"/><circle cx="68" cy="-30" r="7" fill="${cd}"/>`,
  chart:(c,cl,cd)=>`<path d="M-64,-8 H64 M-64,-8 V-92" stroke="${DK}" stroke-width="3"/>`+[[-54,10],[-30,20],[-6,34],[18,52],[42,80]].map(([x,h],i)=>sp(`M${x},-9 V${-9-h} H${x+16} V-9 Z`,i>2?c:cl,x+8)).join('')+`<path d="M-58,-14 Q10,-20 56,-96" fill="none" stroke="${RED}" stroke-width="3" stroke-dasharray="5 4"/>`,
  queue:(c,cl,cd)=>[0,1,2,3].map(i=>sp(`M${-66+i*34},-8 V-40 H${-38+i*34} V-8 Z`,i===0?c:cl,-52+i*34)).join('')+`<path d="M-62,-52 H58 M50,-58 L60,-52 L50,-46" fill="none" stroke="${DK}" stroke-width="2.6" stroke-linecap="round"/>`,
  buckets:(c,cl,cd)=>[0,1,2,3].map(i=>sp(`M${-64+i*33},-40 L${-60+i*33},-8 H${-38+i*33} L${-34+i*33},-40 Z`,i===2?c:cl,-49+i*33)).join('')+`<circle cx="-15" cy="-52" r="6" fill="${RED}"/><circle cx="-15" cy="-66" r="6" fill="${cd}"/><path d="M-15,-90 V-74" stroke="${DK}" stroke-width="2.4"/>`,
  tree:(c,cl,cd)=>`<path d="M0,-86 L-36,-52 M0,-86 L36,-52 M-36,-52 L-54,-20 M-36,-52 L-18,-20 M36,-52 L54,-20" stroke="${DK}" stroke-width="2.6"/>`+[[0,-86,c],[-36,-52,cl],[36,-52,cl],[-54,-20,cd],[-18,-20,cd],[54,-20,cd]].map(([x,y,f])=>`<circle cx="${x}" cy="${y}" r="13" fill="${f}" stroke="#fff" stroke-opacity=".6" stroke-width="1.4"/>`).join(''),
  pyramid:(c,cl,cd)=>sp('M-14,-70 V-94 H14 V-70 Z',RED,0)+sp('M-46,-38 V-62 H-18 V-38 Z',c,-32)+sp('M18,-38 V-62 H46 V-38 Z',c,32)+[-62,-30,2,34].map(x=>sp(`M${x},-8 V-30 H${x+26} V-8 Z`,cl,x+13)).join(''),
  bars:(c,cl,cd)=>[22,58,34,80,46,66].map((h,i)=>sp(`M${-64+i*22},-8 V${-8-h} H${-48+i*22} V-8 Z`,i===3?c:i%2?cl:cd,-56+i*22)).join(''),
  graph:(c,cl,cd)=>{const P=[[-56,-22],[-20,-70],[18,-30],[54,-78],[48,-14]];return`<path d="M-56,-22 L-20,-70 L18,-30 L54,-78 M18,-30 L48,-14 M-56,-22 L18,-30 M-20,-70 L54,-78" stroke="${DK}" stroke-width="2.6" fill="none"/><path d="M-56,-22 L18,-30 L54,-78" stroke="${RED}" stroke-width="4.5" fill="none" stroke-linecap="round"/>`+P.map(([x,y],i)=>`<circle cx="${x}" cy="${y}" r="10" fill="${i===0||i===3?c:cl}" stroke="#fff" stroke-opacity=".6"/>`).join('')},
  table:(c,cl,cd)=>sp('M-64,-8 V-84 H64 V-8 Z',PAP,0)+`<rect x="-64" y="-84" width="128" height="18" fill="${c}"/>`+[-47,-28,-9].map(y=>`<path d="M-64,${y} H64" stroke="${cl}" stroke-width="2"/>`).join('')+`<path d="M-22,-84 V-8 M22,-84 V-8" stroke="${cl}" stroke-width="2"/><rect x="-64" y="-47" width="128" height="19" fill="${RED}" opacity=".18"/>`,
  key:(c,cl,cd)=>`<circle cx="-34" cy="-40" r="22" fill="${c}" stroke="#fff" stroke-opacity=".6"/><circle cx="-34" cy="-40" r="9" fill="var(--sheet)"/>`+sp('M-14,-46 H56 V-34 H48 V-22 H38 V-34 H30 V-26 H20 V-34 H-14 Z',c,20),
  funnel:(c,cl,cd)=>sp('M-60,-90 H60 L12,-40 V-8 H-12 V-40 Z',c,0)+[-40,-18,8,34].map((x,i)=>`<circle cx="${x}" cy="-102" r="6" fill="${i%2?RED:cl}"/>`).join('')+`<circle cx="0" cy="2" r="5" fill="${RED}"/>`,
  scroll:(c,cl,cd)=>sp('M-50,-8 V-88 H44 V-8 Z',PAP,0)+`<rect x="-58" y="-96" width="108" height="12" rx="6" fill="${c}"/><rect x="-58" y="-14" width="108" height="12" rx="6" fill="${c}"/>`+[-70,-58,-46,-34].map((y,i)=>`<path d="M-38,${y} H${i===3?0:30}" stroke="${DK}" stroke-width="3" opacity=".6"/><circle cx="-44" cy="${y}" r="2.5" fill="${i<3?'var(--good)':RED}"/>`).join(''),
  lock:(c,cl,cd)=>`<path d="M-24,-56 V-74 A24,24 0 0 1 24,-74 V-56" fill="none" stroke="${cd}" stroke-width="9"/>`+sp('M-38,-8 V-58 H38 V-8 Z',c,0)+`<circle cx="0" cy="-38" r="7" fill="${DK}"/><path d="M-3,-34 H3 L4,-20 H-4 Z" fill="${DK}"/>`,
  clock:(c,cl,cd)=>`<circle cx="0" cy="-52" r="44" fill="${c}" stroke="#fff" stroke-opacity=".6" stroke-width="1.5"/><circle cx="0" cy="-52" r="35" fill="${PAP}"/>`+Array.from({length:12},(_,i)=>{const a=i*Math.PI/6;return`<circle cx="${(30*Math.sin(a)).toFixed(1)}" cy="${(-52-30*Math.cos(a)).toFixed(1)}" r="2" fill="${DK}"/>`}).join('')+`<path d="M0,-52 V-76 M0,-52 L16,-44" stroke="${DK}" stroke-width="3.5" stroke-linecap="round"/><path d="M0,-52 L0,-87 A35,35 0 0 1 30,-70 Z" fill="${RED}" opacity=".25"/>`,
  gears:(c,cl,cd)=>sp(gear(-22,-44,34,25,10),c,-22)+`<circle cx="-22" cy="-44" r="9" fill="${DK}" opacity=".75"/>`+sp(gear(34,-76,22,16,8),cl,34)+`<circle cx="34" cy="-76" r="6" fill="${DK}" opacity=".75"/>`,
  pages:(c,cl,cd)=>sp('M-66,-8 V-80 H-14 V-8 Z',cl,-40)+[-70,-52,-34].map((y,i)=>`<rect x="-60" y="${y}" width="40" height="12" fill="${i===1?c:PAP}"/>`).join('')+`<path d="M-12,-58 C6,-70 16,-40 30,-50" fill="none" stroke="${RED}" stroke-width="3"/>`+sp('M22,-8 V-80 H66 V-8 Z',cd,44)+[0,1,2,3].map(i=>`<rect x="28" y="${-74+i*16}" width="32" height="12" fill="${i===2?c:PAP}" opacity="${i===2?1:.8}"/>`).join(''),
  folder:(c,cl,cd)=>sp('M-60,-8 V-70 H-20 L-12,-60 H60 V-8 Z',c,0)+sp('M-50,-60 V-86 H40 V-60 Z',PAP,0)+`<path d="M-40,-76 H24 M-40,-68 H10" stroke="${DK}" stroke-width="2.4" opacity=".6"/>`,
  envelope:(c,cl,cd)=>sp('M-64,-8 V-70 H64 V-8 Z',cd,0)+`<path d="M-64,-70 L0,-34 L64,-70" fill="none" stroke="#fff" stroke-opacity=".6" stroke-width="1.5"/>`+sp('M-44,-14 V-58 H44 V-14 Z',c,0)+`<path d="M-44,-58 L0,-34 L44,-58" fill="none" stroke="#fff" stroke-opacity=".6"/>`+sp('M-24,-20 V-46 H24 V-20 Z',cl,0)+`<circle cx="0" cy="-33" r="4" fill="${RED}"/>`,
  signal:(c,cl,cd)=>sp('M-6,-8 L-2,-82 H2 L6,-8 Z',cd,0)+[16,30,44].map(r=>`<path d="M${(r*.8).toFixed(1)},${(-82-r*.6).toFixed(1)} A${r},${r} 0 0 1 ${(r*.8).toFixed(1)},${(-82+r*.6).toFixed(1)} M${(-r*.8).toFixed(1)},${(-82-r*.6).toFixed(1)} A${r},${r} 0 0 0 ${(-r*.8).toFixed(1)},${(-82+r*.6).toFixed(1)}" fill="none" stroke="${c}" stroke-width="4" stroke-linecap="round"/>`).join('')+`<circle cx="0" cy="-82" r="6" fill="${RED}"/>`,
  fibre:(c,cl,cd)=>`<path d="M-66,-30 C-30,-70 10,10 66,-40" fill="none" stroke="${cd}" stroke-width="18" stroke-linecap="round"/><path d="M-66,-30 C-30,-70 10,10 66,-40" fill="none" stroke="${cl}" stroke-width="8" stroke-linecap="round"/><path d="M-56,-38 L-40,-48 L-24,-34 L-8,-26 L8,-24 L24,-30 L40,-38 L58,-42" fill="none" stroke="#ffcd57" stroke-width="2.4"/>`,
  map:(c,cl,cd)=>sp('M-64,-8 L-60,-80 L-20,-72 L20,-84 L60,-76 L64,-8 L20,-16 L-20,-4 Z',PAP,0)+`<path d="M-50,-24 C-30,-60 0,-20 14,-50 S44,-66 50,-60" fill="none" stroke="${RED}" stroke-width="3" stroke-dasharray="6 4"/><circle cx="-50" cy="-24" r="5" fill="${c}"/><path d="M50,-72 V-56 M50,-72 l10,3 l-10,3" stroke="${DK}" stroke-width="2" fill="${RED}"/>`,
  shield:(c,cl,cd)=>sp('M0,-96 L44,-80 V-48 C44,-26 22,-12 0,-4 C-22,-12 -44,-26 -44,-48 V-80 Z',c,0)+`<path d="M-16,-50 L-4,-36 L20,-66" fill="none" stroke="${PAP}" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>`,
  certificate:(c,cl,cd)=>sp('M-62,-20 V-88 H52 V-20 Z',PAP,0)+`<path d="M-48,-72 H36 M-48,-60 H20 M-48,-48 H28" stroke="${DK}" stroke-width="2.6" opacity=".55"/><path d="M30,-24 L24,0 L34,-8 L40,4 L44,-22" fill="${RED}"/><circle cx="36" cy="-30" r="14" fill="${c}" stroke="#fff" stroke-opacity=".6"/><circle cx="36" cy="-30" r="7" fill="${cl}"/>`,
  magnifier:(c,cl,cd)=>`<path d="M22,-34 L56,-6" stroke="${cd}" stroke-width="12" stroke-linecap="round"/><circle cx="-6" cy="-58" r="34" fill="${cl}" fill-opacity=".45" stroke="${c}" stroke-width="9"/><path d="M-22,-70 A18,18 0 0 1 -2,-80" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity=".8"/>`,
  scales:(c,cl,cd)=>sp('M-6,-8 V-86 H6 V-8 Z',cd,0)+`<path d="M-56,-78 L56,-90" stroke="${DK}" stroke-width="4"/><path d="M-56,-78 L-70,-46 H-42 Z M56,-90 L42,-58 H70 Z" fill="none" stroke="${DK}" stroke-width="1.6"/>`+sp('M-74,-46 H-38 A18,8 0 0 1 -74,-46 Z',c,-56)+sp('M38,-58 H74 A18,8 0 0 1 38,-58 Z',cl,56)+sp('M-30,-8 H30 L20,-18 H-20 Z',cd,0),
  pipes:(c,cl,cd)=>`<path d="M-66,-24 H-20 V-70 H30 V-36 H66" fill="none" stroke="${cd}" stroke-width="16" stroke-linejoin="round"/><path d="M-66,-24 H-20 V-70 H30 V-36 H66" fill="none" stroke="${c}" stroke-width="9" stroke-linejoin="round"/>`+[[-44,-24],[5,-70],[48,-36]].map(([x,y])=>`<rect x="${x-7}" y="${y-13}" width="14" height="26" rx="3" fill="${cl}" stroke="#fff" stroke-opacity=".6"/>`).join(''),
  checklist:(c,cl,cd)=>sp('M-52,-8 V-92 H52 V-8 Z',PAP,0)+`<rect x="-30" y="-100" width="60" height="14" rx="4" fill="${c}"/>`+[-70,-50,-30].map((y,i)=>`<rect x="-40" y="${y-7}" width="14" height="14" rx="2" fill="none" stroke="${DK}" stroke-width="2"/>${i<2?`<path d="M-38,${y} l4,4 l8,-10" fill="none" stroke="var(--good)" stroke-width="3"/>`:`<path d="M-38,${y-5} l10,10 M-28,${y-5} l-10,10" stroke="${RED}" stroke-width="3"/>`}<path d="M-18,${y} H36" stroke="${DK}" stroke-width="2.6" opacity=".5"/>`).join(''),
  branches:(c,cl,cd)=>`<path d="M-62,-30 H62 M-24,-30 C-10,-30 -6,-70 14,-70 H46" fill="none" stroke="${DK}" stroke-width="3"/>`+[[-56,-30,cl],[-24,-30,cl],[10,-30,cl],[46,-30,c],[14,-70,cd],[46,-70,cd]].map(([x,y,f])=>`<circle cx="${x}" cy="${y}" r="10" fill="${f}" stroke="#fff" stroke-opacity=".6"/>`).join('')+`<path d="M46,-30 V-14" stroke="${RED}" stroke-width="2.4"/><path d="M46,-14 l12,4 l-12,4 z" fill="${RED}"/>`,
  cloud:(c,cl,cd)=>`<g transform="translate(-36,-56) scale(1.05)"><g fill="${cd}" transform="translate(5,6)">${PUFF.map(([a,b,r])=>`<circle cx="${a}" cy="${b}" r="${r}"/>`).join('')}</g><g fill="${cl}">${PUFF.map(([a,b,r])=>`<circle cx="${a}" cy="${b}" r="${r}"/>`).join('')}</g></g>`+[-30,0,30].map(x=>sp(`M${x-9},-8 V-26 H${x+9} V-8 Z`,c,x)).join(''),
  bulb:(c,cl,cd)=>`<circle cx="0" cy="-62" r="30" fill="#ffcd57" opacity=".3"/><path d="M-22,-62 A22,22 0 1 1 22,-62 C22,-48 12,-42 10,-30 H-10 C-12,-42 -22,-48 -22,-62 Z" fill="#ffe08a" stroke="#fff" stroke-opacity=".7" stroke-width="1.5"/>`+sp('M-11,-28 H11 V-12 H-11 Z',cd,0)+`<path d="M-6,-50 L0,-40 L6,-50" fill="none" stroke="${c}" stroke-width="2.4"/>`,
  chip:(c,cl,cd)=>[-30,-14,2,18].map(x=>`<path d="M${x+6},-14 V-4 M${x+6},-86 V-96" stroke="${DK}" stroke-width="3"/>`).join('')+[-70,-54,-38].map(y=>`<path d="M-48,${y+12} H-58 M48,${y+12} H58" stroke="${DK}" stroke-width="3"/>`).join('')+sp('M-48,-14 V-86 H48 V-14 Z',cd,0)+sp('M-28,-32 V-68 H28 V-32 Z',c,0)+`<text x="0" y="-45" text-anchor="middle" font-size="13" font-weight="800" fill="${PAP}">ALU</text>`,
  grid:(c,cl,cd)=>sp('M-64,-8 V-86 H64 V-8 Z',PAP,0)+[-66,-46,-27].map(y=>`<path d="M-64,${y} H64" stroke="${cl}" stroke-width="2"/>`).join('')+[-32,0,32].map(x=>`<path d="M${x},-86 V-8" stroke="${cl}" stroke-width="2"/>`).join('')+`<rect x="0" y="-27" width="32" height="19" fill="${c}" opacity=".55"/><path d="M-16,-56 C0,-40 4,-36 14,-18" fill="none" stroke="${RED}" stroke-width="2.6"/><text x="-48" y="-72" font-size="11" font-weight="800" fill="${DK}">fx</text>`,
  bug:(c,cl,cd)=>`<path d="M-26,-52 L-46,-64 M-26,-36 L-50,-36 M-26,-22 L-44,-8 M26,-52 L46,-64 M26,-36 L50,-36 M26,-22 L44,-8 M-8,-66 L-16,-84 M8,-66 L16,-84" stroke="${DK}" stroke-width="3" stroke-linecap="round"/><ellipse cx="0" cy="-36" rx="26" ry="32" fill="${c}" stroke="#fff" stroke-opacity=".6"/><path d="M0,-68 V-4" stroke="${cd}" stroke-width="2"/><circle cx="-10" cy="-40" r="5" fill="${cd}"/><circle cx="10" cy="-26" r="5" fill="${cd}"/>`+`<circle cx="0" cy="-36" r="44" fill="none" stroke="${RED}" stroke-width="3" stroke-dasharray="6 5"/>`,
  calendar:(c,cl,cd)=>sp('M-56,-8 V-82 H56 V-8 Z',PAP,0)+`<rect x="-56" y="-82" width="112" height="18" fill="${c}"/>`+Array.from({length:12},(_,i)=>`<rect x="${-46+(i%4)*24}" y="${-58+Math.floor(i/4)*16}" width="16" height="11" rx="2" fill="${i===6?RED:cl}" opacity="${i===6?1:.7}"/>`).join(''),
  door:(c,cl,cd)=>sp('M-34,-8 V-92 H34 V-8 Z',cd,0)+sp('M-24,-8 V-82 H24 V-8 Z',c,0)+`<circle cx="14" cy="-44" r="4" fill="#ffcd57"/><rect x="-42" y="-100" width="84" height="10" rx="3" fill="${cl}"/>`
};
/* the cast: small paper figures standing on y=0, about 50 units tall. A story names each one's fold in castInfo. */
const ST_FOLD=['person','owl','beetle','robot','bird','turtle','hedgehog','mole','badger','beaver','firefly','whale'];
function stFoldOf(name){const n=String(name||'').toLowerCase();return ST_FOLD.find(k=>n.includes(k))||(/crane|heron|wren/.test(n)?'bird':/bot/.test(n)?'robot':ST_FOLD[stHash(n)%ST_FOLD.length])}
function stFigure(kind,col){const dk=mix(col,'#000000',.28),lt=mix(col,'#ffffff',.35),E=(x,y,r=1.8)=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${DK}"/>`;
  const F={
    person:`<path d="M-11,-2 L-8,-26 H8 L11,-2 Z" fill="${col}"/><path d="M0,-26 H8 L11,-2 H2 Z" fill="${dk}" opacity=".45"/><path d="M-9,-26 C-12,-24 -16,-16 -14,-10 M9,-26 C12,-24 16,-18 18,-22" fill="none" stroke="${col}" stroke-width="4" stroke-linecap="round"/><path d="M-10,-27 H10 L8,-21 H-8 Z" fill="#e07a5f"/><circle cx="0" cy="-36" r="10" fill="#f3d2b3"/><path d="M-10,-38 C-10,-50 10,-50 10,-38 C6,-44 -4,-44 -10,-38 Z" fill="#3b2f2a"/><circle cx="-4" cy="-44" r="3.2" fill="none" stroke="${DK}" stroke-width="1.4"/><circle cx="4" cy="-44" r="3.2" fill="none" stroke="${DK}" stroke-width="1.4"/>${E(-3.5,-35,1.5)}${E(3.5,-35,1.5)}<circle cx="-6" cy="-32" r="1.6" fill="#f6a5a5"/><circle cx="6" cy="-32" r="1.6" fill="#f6a5a5"/><rect x="6" y="-20" width="9" height="8" rx="2" fill="#a8794c"/>`,
    owl:`<path d="M-16,-2 C-20,-24 -16,-44 0,-46 C16,-44 20,-24 16,-2 Z" fill="${col}"/><path d="M0,-46 C16,-44 20,-24 16,-2 H4 Z" fill="${dk}" opacity=".5"/><path d="M-14,-44 L-10,-54 L-4,-45 M14,-44 L10,-54 L4,-45" fill="${col}"/><circle cx="-6" cy="-34" r="6" fill="${PAP}"/><circle cx="6" cy="-34" r="6" fill="${PAP}"/>${E(-6,-34,2.4)}${E(6,-34,2.4)}<path d="M-12,-34 H12" stroke="${DK}" stroke-width="1" opacity=".6"/><path d="M-2,-28 L0,-24 L2,-28 Z" fill="#f0b43c"/><rect x="8" y="-22" width="12" height="16" rx="1" fill="#c8202f"/><rect x="9" y="-28" width="10" height="6" rx="1" fill="#5a7ec8"/>`,
    beetle:`<path d="M-14,-12 L-24,-4 M-14,-18 L-26,-18 M-12,-24 L-22,-32 M14,-12 L24,-4 M14,-18 L26,-18 M12,-24 L22,-32" stroke="${DK}" stroke-width="2" stroke-linecap="round"/><ellipse cx="0" cy="-18" rx="15" ry="17" fill="${col}"/><path d="M0,-35 V-2" stroke="${dk}" stroke-width="2"/><circle cx="0" cy="-37" r="7" fill="${DK}"/><path d="M-3,-43 C-8,-52 -14,-46 -10,-44 M3,-43 C6,-54 14,-52 12,-48" fill="none" stroke="${DK}" stroke-width="1.6"/><circle cx="-2.5" cy="-38" r="1.4" fill="#fff"/><circle cx="2.5" cy="-38" r="1.4" fill="#fff"/><circle cx="-6" cy="-20" r="3" fill="${lt}"/><circle cx="6" cy="-12" r="3" fill="${lt}"/>`,
    robot:`<rect x="-14" y="-28" width="28" height="22" rx="10" fill="${col}"/><rect x="0" y="-28" width="14" height="22" rx="8" fill="${dk}" opacity=".4"/><circle cx="0" cy="-3" r="5" fill="${DK}"/><rect x="-11" y="-50" width="22" height="20" rx="4" fill="${lt}"/><rect x="-6" y="-46" width="12" height="11" rx="2" fill="#ffcd57"/>${E(-3,-41,1.4)}${E(3,-41,1.4)}<path d="M-8,-50 L0,-56 L8,-50" fill="${col}"/><path d="M-14,-20 l-5,4 l5,4 l-5,4 M14,-20 l5,4 l-5,4 l5,4" fill="none" stroke="${dk}" stroke-width="2.4"/>`,
    bird:`<path d="M-22,-10 L4,-34 L10,-10 Z" fill="${col}"/><path d="M4,-34 L10,-10 L20,-18 Z" fill="${dk}"/><path d="M-22,-10 L-34,-26 L-14,-14 Z" fill="${lt}"/><path d="M10,-30 L22,-46 L18,-30 Z" fill="${col}"/><path d="M22,-46 L30,-42 L22,-41 Z" fill="#f0b43c"/>${E(20,-42,1.5)}<rect x="-6" y="-12" width="11" height="8" rx="1.5" fill="#f4ecdd" stroke="${DK}" stroke-width=".8"/>`,
    turtle:`<path d="M-24,-4 C-22,-30 22,-30 24,-4 Z" fill="${col}"/><circle cx="0" cy="-14" r="8" fill="${PAP}" opacity=".85"/><path d="M0,-14 V-20 M0,-14 L4,-12" stroke="${DK}" stroke-width="1.6"/><path d="M-20,-6 L-14,-16 M20,-6 L14,-16" stroke="${lt}" stroke-width="2"/><circle cx="30" cy="-14" r="7" fill="${dk}"/>${E(32,-16,1.5)}<rect x="-18" y="-6" width="8" height="6" rx="2" fill="${dk}"/><rect x="10" y="-6" width="8" height="6" rx="2" fill="${dk}"/>`,
    hedgehog:`<path d="M-20,-4 L-22,-14 L-26,-18 L-18,-22 L-20,-30 L-10,-30 L-8,-38 L0,-32 L6,-40 L10,-30 L18,-32 L16,-22 L22,-16 L16,-4 Z" fill="${dk}"/><path d="M-14,-4 C-14,-22 10,-24 14,-4 Z" fill="${col}"/><path d="M12,-18 C20,-18 26,-12 26,-8 C22,-6 16,-6 12,-6 Z" fill="#f3d2b3"/><circle cx="26" cy="-9" r="1.8" fill="${DK}"/>${E(17,-14,1.5)}<circle cx="-14" cy="-14" r="8" fill="${lt}" stroke="${DK}" stroke-width="1.4"/><circle cx="-14" cy="-14" r="2.5" fill="#c8202f"/>`,
    mole:`<path d="M-16,-2 C-18,-26 -8,-36 2,-36 C12,-36 18,-24 16,-2 Z" fill="${col}"/><path d="M2,-36 C12,-36 18,-24 16,-2 H6 Z" fill="${dk}" opacity=".45"/><circle cx="-4" cy="-26" r="3.6" fill="none" stroke="${DK}" stroke-width="1.3"/><circle cx="6" cy="-26" r="3.6" fill="none" stroke="${DK}" stroke-width="1.3"/>${E(-4,-26,1.2)}${E(6,-26,1.2)}<ellipse cx="1" cy="-19" rx="3.4" ry="2.4" fill="#f6a5c0"/><circle cx="-10" cy="-8" r="5" fill="none" stroke="#f0b43c" stroke-width="1.8"/><path d="M-10,-3 v6" stroke="#f0b43c" stroke-width="1.8"/>`,
    badger:`<path d="M-18,-2 C-20,-22 -10,-30 0,-30 C10,-30 20,-22 18,-2 Z" fill="${col}"/><path d="M-10,-30 C-12,-40 -6,-48 0,-48 C6,-48 12,-40 10,-30 Z" fill="#f4ecdd"/><path d="M-5,-47 V-30 M5,-47 V-30" stroke="${DK}" stroke-width="3"/>${E(-3,-38,1.5)}${E(3,-38,1.5)}<path d="M-10,-26 H10 V-4 H-10 Z" fill="#a6814c"/><path d="M16,-24 L26,-34" stroke="${DK}" stroke-width="2.4"/><rect x="22" y="-40" width="10" height="6" rx="1" fill="${DK}" transform="rotate(-45 27 -37)"/>`,
    beaver:`<ellipse cx="-16" cy="-6" rx="10" ry="4" fill="${dk}"/><path d="M-14,-2 C-16,-24 -6,-34 2,-34 C12,-34 18,-24 14,-2 Z" fill="${col}"/>${E(-2,-26,1.6)}${E(7,-26,1.6)}<rect x="0" y="-21" width="5" height="5" rx="1" fill="#fffdf8" stroke="${DK}" stroke-width=".6"/><path d="M-12,-12 H14" stroke="${DK}" stroke-width="3"/><path d="M18,-24 v-8 a4,4 0 1 1 6,0 v8" fill="none" stroke="#5a7ec8" stroke-width="2.4"/><circle cx="-6" cy="-12" r="3" fill="#f0b43c"/>`,
    firefly:`<circle cx="0" cy="-22" r="18" fill="#ffcd57" opacity=".25"/><ellipse cx="-8" cy="-30" rx="9" ry="5" fill="#fff" opacity=".7" transform="rotate(-30 -8 -30)"/><ellipse cx="8" cy="-30" rx="9" ry="5" fill="#fff" opacity=".7" transform="rotate(30 8 -30)"/><ellipse cx="0" cy="-16" rx="6" ry="9" fill="#ffe08a"/><circle cx="0" cy="-30" r="6" fill="${col}"/>${E(-2,-31,1.2)}${E(2,-31,1.2)}<path d="M-2,-35 L-5,-42 M2,-35 L5,-42" stroke="${DK}" stroke-width="1.2"/>`,
    whale:`<path d="M-60,-10 C-60,-34 -20,-44 20,-38 C44,-34 58,-22 60,-12 C40,-4 -30,0 -60,-10 Z" fill="${col}"/><path d="M-60,-10 C-30,0 40,-4 60,-12 C50,4 -40,8 -60,-10 Z" fill="${lt}"/><path d="M60,-14 L78,-30 L74,-14 L82,-2 Z" fill="${dk}"/>${E(-40,-20,2.2)}<path d="M-46,-12 Q-40,-8 -34,-12" fill="none" stroke="${DK}" stroke-width="1.4"/><path d="M-10,-40 C-12,-52 -4,-56 -2,-50 M-2,-50 C0,-58 8,-56 6,-48" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round"/>`};
  return F[kind]||F.person}
const ST_CASTCOL=['#e07a5f','#5a7ec8','#f0b43c','#3a9e98','#8e6cc2','#c94b5f','#e88cb0','#a8794c'];
function stCastInfo(st,id){const c=(st.castInfo||{})[id]||{};const name=c.name||String(id).replace(/^char-/,'').replace(/-/g,' ').replace(/\b\w/g,x=>x.toUpperCase());
  return{id,name,fold:c.fold||stFoldOf(c.kind||name),col:c.color||ST_CASTCOL[stHash(id)%ST_CASTCOL.length],role:c.role||''}}
/* one picture per page: sky, the island with its landmark, the page's prop and the cast who appear */
function stSky(g,night,R,W,top,bot){let o=`<defs><linearGradient id="${g}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style="stop-color:${top||(night?'#111a33':'var(--sky-a)')}"/><stop offset=".9" style="stop-color:${bot||(night?'#2c3866':'var(--sky-b)')}"/></linearGradient></defs><rect width="${W}" height="360" fill="url(#${g})"/>`;
  if(night)for(let k=0;k<34;k++)o+=`<circle cx="${(R()*W).toFixed(0)}" cy="${(R()*220).toFixed(0)}" r="${(0.8+R()*1.4).toFixed(1)}" fill="#fff3c4"/>`;return o}
const stIsland=(d,x,y,k,inner,trees)=>{const c=DOM[d].color,cl=mix(c,'#ffffff',.3),cd=mix(c,'#000000',.22);return`<g transform="translate(${x},${y}) scale(${k})"><path class="kr" d="${UNDER}"/><path class="krd" d="${UNDER2}"/><ellipse cx="0" cy="2" rx="112" ry="26" fill="${cd}"/><ellipse cx="0" cy="-4" rx="108" ry="22" fill="${cl}" stroke="#fff" stroke-opacity=".55" stroke-width="1.5"/>${trees}${inner}</g>`};
/* one 16:9 picture per page: sky, the island with its landmark, the page's prop and the cast who appear */
function stScene(d,pg,i,st){
  const dm=DOM[d],c=dm.color,cl=mix(c,'#ffffff',.3),cd=mix(c,'#000000',.22),R=rng(stHash(d)+i*131),g='sg'+(STU++);
  const night=!!pg.night,mo=ST_MOTIF[pg.motif]||ST_MOTIF.bulb,all=(pg.cast||[]).map(x=>stCastInfo(st,x)),whale=all.find(p=>p.fold==='whale'),cast=all.filter(p=>p.fold!=='whale').slice(0,3);
  const flip=i%2===0,ix=flip?400:236,mx=flip?128:516;
  let o=stSky(g,night,R,640);
  const sx=flip?70:574;o+=`<circle cx="${sx}" cy="56" r="42" style="fill:${night?'#f2e9cc':'var(--sun)'}" opacity=".22"/><circle cx="${sx}" cy="56" r="27" style="fill:${night?'#f2e9cc':'var(--sun)'}"/>`;
  for(let k=0;k<4;k++)o+=`<g opacity=".85">${cloud(20+R()*560,36+R()*120,.3+R()*.25)}</g>`;
  if(whale)o+=`<g transform="translate(${flip?190:440},${92+R()*20}) scale(${flip?-1.5:1.5},1.5)">${stFigure('whale',whale.col)}</g>`;
  else o+=`<g transform="translate(${(120+R()*400).toFixed(0)},${(34+R()*40).toFixed(0)}) scale(.8)">${crane(0,0,1)}</g>`;
  o+=`<g transform="translate(${flip?44:596},292) scale(.3)"><path class="far" d="${UNDER}"/><ellipse class="far" cx="0" cy="-2" rx="108" ry="22"/></g>`;
  for(let x=-20;x<680;x+=48)o+=`<circle class="cls" cx="${x}" cy="${(370+R()*8).toFixed(0)}" r="${(34+R()*10).toFixed(0)}"/>`;
  for(let x=4;x<680;x+=44)o+=`<circle class="cl" cx="${x}" cy="${(390+R()*8).toFixed(0)}" r="${(30+R()*10).toFixed(0)}"/>`;
  let fig='';cast.forEach((p,k)=>{const x=(flip?-70:70)+(flip?1:-1)*k*38,y=8+k*4;fig+=`<g transform="translate(${x},${y}) scale(${flip?-1.4:1.4},1.4)">${stFigure(p.fold,p.col)}</g>`});
  o+=stIsland(d,ix,238,1.12,`<g transform="translate(${flip?34:-34},0) scale(.82)">${landmark(d,c,cl,cd)}</g>${fig}`,SPOTS.slice(0,4).map(p=>tree(p,i>=6)).join(''));
  o+=`<g transform="translate(${mx},314) scale(1.1)"><ellipse cx="0" cy="-2" rx="78" ry="13" fill="#000" opacity=".12"/>${mo(c,cl,cd)}</g>`;
  return stIds(`<svg class="st-svg" viewBox="0 0 640 360" role="img" aria-label="${esc(pg.alt||'A paper island scene')}" preserveAspectRatio="xMidYMid slice">${o}</svg>`);
}
function stCover(d,st){
  const dm=DOM[d],c=dm.color,cl=mix(c,'#ffffff',.3),cd=mix(c,'#000000',.22),all=(st.cast||[]).map(x=>stCastInfo(st,x)),whale=all.find(p=>p.fold==='whale'),cast=all.filter(p=>p.fold!=='whale').slice(0,4),g='sg'+(STU++),R=rng(stHash(d));
  let o=stSky(g,false,R,640,mix(c,'#ffffff',.15),cd)+`<rect x="16" y="16" width="608" height="328" rx="8" fill="none" stroke="#fff" stroke-opacity=".55" stroke-width="2" stroke-dasharray="2 6"/>`;
  o+=`<g opacity=".9">${cloud(60,70,.42)}${cloud(470,60,.5)}${cloud(250,40,.3)}</g>`;
  o+=whale?`<g transform="translate(470,120) scale(1.6)">${stFigure('whale',whale.col)}</g>`:crane(480,110,1.3);
  let fig='';cast.forEach((p,k)=>{fig+=`<g transform="translate(${[-80,80,-46,46][k]},${[6,6,14,14][k]}) scale(${k%2?-1.3:1.3},1.3)">${stFigure(p.fold,p.col)}</g>`});
  o+=stIsland(d,300,236,1.08,landmark(d,c,cl,cd)+fig,SPOTS.slice(0,3).map(p=>tree(p,true)).join(''));
  return stIds(`<svg class="st-svg" viewBox="0 0 640 360" role="img" aria-label="${esc('Cover of '+st.title)}" preserveAspectRatio="xMidYMid slice">${o}</svg>`);
}
const stCastChip=(st,id)=>{const p=stCastInfo(st,id);return`<li class="st-cast">${artOr(id,`<svg viewBox="-36 -64 72 72" aria-hidden="true">${stFigure(p.fold,p.col)}</svg>`,'st-face',p.name)}<span><b>${esc(p.name)}</b>${p.role?`<small>${esc(p.role)}</small>`:''}</span></li>`};

/* ---------- the shelf and the book ---------- */
function stProg(d){const r=S.story[d];return r||{p:0,done:0}}
function renderShelf(){
  const v=$('#v-story');STCUR=null;
  const card=(d,x)=>{const dm=DOM[d],r=stProg(d),pg=x&&x.pages||8;
    return`<a class="st-bookcard" href="#story-${d}" style="--dc:${dm.color}"><span class="st-spine"></span><span class="st-cv">${artOr('story-'+d+'-1',miniArt(d),'st-cvart',x?x.title:dm.name)}</span><span class="st-meta"><small>${esc(dm.name)}</small><b>${esc(x?x.title:dm.name)}</b>${x&&x.tagline?`<span>${esc(x.tagline)}</span>`:''}<em>${r.done?'Read ✓':r.p>0?`Page ${Math.min(r.p,pg)} of ${pg}`:'Not opened yet'}</em></span></a>`};
  v.innerHTML=`<div class="vin"><div class="vhead"><div><h1 id="stH" tabindex="-1">Storybooks</h1><p>Eight short illustrated stories, one per island. Each one walks through the island's big ideas as a plot, with a question to think about on every page.</p></div></div>
<div class="st-shelf">${D.map(d=>card(d.id,(STIX||[]).find(x=>x.d===d.id))).join('')}</div></div>`;
  if(!STIX)loadStIx().then(()=>{if(ROUTE==='story'&&!STCUR)renderShelf()}).catch(()=>{});
}
function openStory(d,p){
  if(!d){renderShelf();return}
  const v=$('#v-story'),r=stProg(d);
  STCUR={d,p:p!=null?p:(r.done&&r.p>=9?0:r.p)};
  if(!STORIES[d])v.innerHTML=`<div class="vin"><p class="empty">Opening the book…</p></div>`;
  loadStory(d).then(st=>{if(ROUTE!=='story'||!STCUR||STCUR.d!==d)return;STCUR.p=Math.max(0,Math.min(stLast(st),STCUR.p|0));stRender(0)})
  .catch(()=>{if(STCUR&&STCUR.d===d)v.innerHTML=`<div class="vin"><p class="empty">This story didn’t load. Check your connection, then reload. <a href="#island-${d}">Back to the island</a></p></div>`});
}
function stTurn(k){if(!STCUR)return;const st=STORIES[STCUR.d];if(!st)return;const p=Math.max(0,Math.min(stLast(st),STCUR.p+k));if(p===STCUR.p)return;STCUR.p=p;stRender(k)}
/* finishing a book: the reward and any achievement it unlocks are stamped on the end page itself, not shown as toasts,
   so nothing floats over the recap the student came to read */
function stSave(st){const d=STCUR.d,r=S.story[d]||{p:0,done:0};r.p=STCUR.p;S.story[d]=r;
  if(STCUR.p===stLast(st)&&!r.done){r.done=1;S.xp+=40;const had=new Set(Object.keys(S.ach||{})),was=achReady;achReady=false;try{save()}finally{achReady=was}
    const got=ACH.filter(a=>S.ach&&S.ach[a[0]]&&!had.has(a[0])).map(a=>a[1]),bk=$('#v-story .bk-r .st-kicker');
    if(bk)bk.insertAdjacentHTML('afterend',`<p class="st-stamp" role="status"><b>Story finished: +40 XP</b>${got.map(t=>`<span>Achievement: ${esc(t)}</span>`).join('')}</p>`);if(typeof refreshProgress==='function')refreshProgress();return}
  save()}
function stPageHtml(st,d,p){
  const dm=DOM[d],n=st.pages.length,L=stLast(st);
  if(p===0)return{pic:artOr('story-'+d+'-1',stCover(d,st),'st-art',`Cover of ${st.title}`),
    side:(st.cast||[]).length?`<h3 class="st-h">Starring</h3><ul class="st-castl">${st.cast.map(x=>stCastChip(st,x)).join('')}</ul>`:'',
    txt:`<p class="st-kicker">${esc(dm.name)} island · a story in ${n} pages</p><h2 class="st-title">${esc(st.title)}</h2>${st.tagline?`<p class="st-tag">${esc(st.tagline)}</p>`:''}${st.blurb?`<div class="st-text"><p>${esc(st.blurb)}</p></div>`:''}<div class="acts"><button type="button" class="btn" data-bk="next">Begin reading</button></div>`};
  if(p===L){const sim=SIM[dm.sim];return{pic:`<div class="st-endart">${miniArt(d)}</div>`,side:st.moral?`<p class="st-moral">${esc(st.moral)}</p>`:'',
    txt:`<p class="st-kicker">The end</p><h2 class="st-title">What the story taught</h2>
<ol class="st-recap">${st.pages.map(x=>`<li><a href="#skill-${slugOf(x.skill)}"><b>${esc(NODE[x.skill]?NODE[x.skill].s:'')}</b></a>: ${esc(x.idea||'')}</li>`).join('')}</ol>
<div class="acts"><a class="btn" href="#skill-${slugOf(byDom(d)[0].id)}">Start the first lesson</a>${sim&&sim.status==='playable'?`<a class="btn ghost" href="${sim.id==='kernel-command'?'#workshop':'#sim-'+esc(sim.id)}">Play ${esc(sim.name)}</a>`:''}<button type="button" class="btn ghost" data-bk="restart">Read it again</button></div>`}}
  const pg=st.pages[p-1],sk=NODE[pg.skill];
  return{pic:artOr(pg.art||`story-${d}-${p}`,stScene(d,pg,p,st),'st-art',pg.alt),
    side:`<div class="st-think"><b>Think</b><p>${esc(pg.think.q)}</p><details><summary>Show one answer</summary><p>${esc(pg.think.a)}</p></details></div>`,
    txt:`<p class="st-kicker">Page ${p} of ${n}</p><h2 class="st-title">${esc(pg.title)}</h2><a class="st-tothink" href="#" data-bk="think">Think question below <span aria-hidden="true">↓</span></a><div class="st-text">${String(pg.text||'').split(/\n\n+/).map(x=>`<p>${esc(x)}</p>`).join('')}</div>
${sk?`<a class="chip st-skill" href="#skill-${slugOf(sk.id)}"><span class="dot" style="--dc:${dm.color}"></span>This page teaches: ${esc(sk.s)} <span aria-hidden="true">→</span></a>`:''}`};
}
function stRender(dir){
  const d=STCUR.d,st=STORIES[d],p=STCUR.p,L=stLast(st),dm=DOM[d],v=$('#v-story'),had=document.activeElement&&document.activeElement.closest&&document.activeElement.closest('[data-bk]');
  const fk=had?had.dataset.bk:null,pg=stPageHtml(st,d,p),fresh=!v.querySelector('.book')||v.querySelector('.book').dataset.d!==d;
  if(fresh){v.style.setProperty('--dc',dm.color);
    v.innerHTML=`<div class="st-wrap"><div class="st-bar"><nav class="crumb" aria-label="Breadcrumb"><a href="#atlas">Atlas</a><span aria-hidden="true">/</span><a href="#stories">Storybooks</a><span aria-hidden="true">/</span><h1 tabindex="-1">${esc(st.title)}</h1></nav><a class="btn sm ghost icon" href="#island-${d}" aria-label="Close the book">${ic('close',18)}</a></div>
<div class="book" data-d="${d}"><div class="bk-pic"></div><div class="bk-side"></div><div class="bk-gut" aria-hidden="true"></div><div class="bk-r"></div></div>
<div class="bk-nav"><button type="button" class="btn ghost" data-bk="prev">← <span>Back</span></button><div class="bk-mid"><div class="bk-prog" aria-hidden="true"><i></i></div><span class="bk-pos" aria-live="polite"></span></div><button type="button" class="btn" data-bk="next"><span>Turn the page</span> →</button></div>
<p class="bk-hint muted small">Arrow keys or a swipe turn the pages.</p></div>`}
  const b=v.querySelector('.book');b.querySelector('.bk-pic').innerHTML=pg.pic;b.querySelector('.bk-side').innerHTML=pg.side;b.querySelector('.bk-r').innerHTML=pg.txt;
  b.classList.toggle('cover',p===0);b.classList.toggle('end',p===L);
  v.querySelector('[data-bk=prev]').disabled=p===0;const nx=v.querySelector('.bk-nav [data-bk=next]');nx.disabled=p===L;nx.querySelector('span').textContent=p===0?'Open the book':p===L-1?'The end':'Turn the page';
  v.querySelector('.bk-prog i').style.width=(p/L*100)+'%';
  v.querySelector('.bk-pos').textContent=p===0?'Cover':p===L?'The end':`Page ${p} of ${st.pages.length}`;
  if(dir&&!REDUCED){b.classList.remove('turn-next','turn-prev');void b.offsetWidth;b.classList.add(dir>0?'turn-next':'turn-prev');clearTimeout(STTURN);STTURN=setTimeout(()=>b.classList.remove('turn-next','turn-prev'),700)}
  if(fk){const f=v.querySelector(`.bk-nav [data-bk=${fk}]`);(f&&!f.disabled?f:v.querySelector('.bk-nav [data-bk]:not(:disabled)'))?.focus({preventScroll:true})}
  else if(fresh)v.querySelector('h1')?.focus({preventScroll:true});
  if(dir&&v.scrollTop>4)v.scrollTo({top:0,behavior:REDUCED?'auto':'smooth'}); // back to the top: breadcrumb, title and the new page start clear of the top bar
  stSave(st);
}
$('#v-story').addEventListener('click',e=>{const b=e.target.closest('[data-bk]');if(!b||!STCUR)return;const k=b.dataset.bk;if(k==='think'){e.preventDefault();const t=$('#v-story .st-think');if(t){t.scrollIntoView({block:'center',behavior:REDUCED?'auto':'smooth'});t.querySelector('summary')?.focus({preventScroll:true})}return}if(k==='next')stTurn(1);if(k==='prev')stTurn(-1);if(k==='restart'){STCUR.p=0;stRender(-1)}});
{let sx=null,sy=0;const v=$('#v-story');
  v.addEventListener('pointerdown',e=>{if(!e.target.closest('.book')||e.target.closest('a,button,summary,details p'))return;sx=e.clientX;sy=e.clientY});
  v.addEventListener('pointerup',e=>{if(sx==null)return;const dx=e.clientX-sx,dy=e.clientY-sy;sx=null;if(Math.abs(dx)>50&&Math.abs(dx)>1.5*Math.abs(dy))stTurn(dx<0?1:-1)});
  v.addEventListener('pointercancel',()=>{sx=null})}
document.addEventListener('keydown',e=>{
  if(ROUTE!=='story'||!$('#palette').hidden||(e.target.closest&&e.target.closest('input,textarea,select')))return;
  if(e.key==='Escape'&&STCUR){e.preventDefault();e.stopImmediatePropagation();go('island-'+STCUR.d);return}
  if(!STCUR||e.ctrlKey||e.metaKey||e.altKey)return;
  if(e.key==='ArrowRight'||e.key==='PageDown'){e.preventDefault();stTurn(1)}
  if(e.key==='ArrowLeft'||e.key==='PageUp'){e.preventDefault();stTurn(-1)}
  if(e.key==='Home'){e.preventDefault();stTurn(-99)}
  if(e.key==='End'){e.preventDefault();stTurn(99)}
});

/* ---------- the atlas: a Storybooks chip and the first-run welcome note ---------- */
{const a=document.createElement('a');a.id='stChip';a.className='glass';a.href='#stories';a.innerHTML=`<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M3 5.5C6 4 9 4 12 6c3-2 6-2 9-.5V19c-3-1.5-6-1.5-9 .5-3-2-6-2-9-.5z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><path d="M12 6v13.5" stroke="currentColor" stroke-width="2"/></svg><span>Storybooks</span>`;document.body.appendChild(a)}
let WLFORCE=false;
function renderWelcome(){
  let w=$('#welcome');const show=ROUTE==='atlas'&&(WLFORCE||!S.hi&&!Object.keys(S.lessons).length&&!Object.keys(S.story).length&&!S.sample);
  if(!show){if(w)w.hidden=true;return}
  if(!w){w=document.createElement('section');w.id='welcome';w.className='sheet tape';w.setAttribute('aria-labelledby','welH');document.body.appendChild(w)}
  const first=NODE[nextSkill()];w.hidden=false;
  w.innerHTML=`<button type="button" class="x" data-wl="close" aria-label="Close the welcome note">${ic('close',18)}</button>
<p class="wl-short"><b>New here?</b> <span>Play, read, then test.</span></p><h2 id="welH">Welcome to the paper world</h2><p class="wl-lead">Eight paper islands, one for each part of computer science. Every island teaches the same way:</p>
<ol class="wl-steps"><li><b>Play</b><span>a lesson or a game</span></li><li><b>Read</b><span>the chapter and the story</span></li><li><b>Test</b><span>practice and mock exams</span></li></ol>
<div class="acts"><button type="button" class="btn" data-wl="start"><span class="wl-l">Start with </span><span class="wl-p">Start: </span>${esc(first.s)}</button><a class="btn ghost" href="#story-${first.d}" data-wl="story">Read a story</a>${CFG.site?'<a class="btn ghost wl-more" href="welcome/" data-wl="tour">What is Nexus?</a>':''}</div>`;
  placeWelcome();
}
/* on a laptop the note sits in the left column above Today's path, clear of the islands; if there is no room it sits at the top */
/* anywhere smaller it shrinks to a one-line pill under the top bar, so it never sits on an island */
function placeWelcome(){const w=$('#welcome');if(!w||w.hidden)return;w.classList.remove('side','pill');w.style.bottom='';
  if(innerWidth>=1000&&innerHeight>=600){const t=$('#today').getBoundingClientRect();w.classList.add('side');if(w.offsetHeight<=t.top-84){w.style.bottom=(innerHeight-t.top+14)+'px';return}w.classList.remove('side')}
  w.classList.add('pill')}
addEventListener('resize',placeWelcome);
document.addEventListener('click',e=>{const b=e.target.closest('[data-wl]');if(!b)return;const k=b.dataset.wl;S.hi=1;WLFORCE=false;save();renderWelcome();if(k==='start')go('skill-'+slugOf(nextSkill()))});
/* a first drag of the map tucks the note away for this visit; it stays gone once a lesson or story starts */
$('#map').addEventListener('pointerdown',()=>{const w=$('#welcome');if(w&&!w.hidden)w.hidden=true},{passive:true});
addEventListener('hashchange',()=>{renderWelcome();const c=$('#stChip');if(c)c.hidden=ROUTE!=='atlas'});
setTimeout(()=>{renderWelcome();const c=$('#stChip');if(c)c.hidden=ROUTE!=='atlas'},0);
$('#menu').addEventListener('click',e=>{const b=e.target.closest('[data-m=about],[data-m=stories]');if(!b)return;if(b.dataset.m==='stories'){go('stories');return}if(CFG.site)location.href='welcome/';else{WLFORCE=true;go('atlas');setTimeout(renderWelcome,60)}});

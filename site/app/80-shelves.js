/* ---------- research + library ---------- */
let PT='all',LT=null;
const filt=(sel,cur,attr)=>`<button class="chip" ${attr}="all" aria-pressed="${cur==='all'}">All islands</button>`+D.map(d=>`<button class="chip" ${attr}="${d.id}" aria-pressed="${cur===d.id}" style="--dc:${d.color}"><span class="dot"></span>${esc(d.name)}</button>`).join('');
/* the snapshot's true age: "refreshed daily" only while it is fresh */
function shelfAge(d){const p=String(d||'').slice(0,10).split('-').map(Number);if(p.length<3||!p[0])return'Snapshot of recent arXiv papers';const days=Math.round((new Date(new Date().toDateString())-new Date(p[0],p[1]-1,p[2]))/864e5);
  return days<=1?`Refreshed daily from arXiv, last update ${nice(d)}`:`Last updated ${nice(d)}, ${days} days ago; the daily refresh has not run since`}
function renderPapers(){
  const fromDb=FEED&&Array.isArray(FEED.papers),src=fromDb?FEED.papers:Array.isArray(FILEPAPERS)?FILEPAPERS:[];
  const st=$('#feedState');st.classList.toggle('off',!fromDb);
  st.classList.toggle('off',!fromDb&&!(FEEDSTATE==='site'&&src.length));st.classList.toggle('stale',!fromDb&&FEEDSTATE==='site'&&!!src.length&&!/^Refreshed/.test(shelfAge(FILEDATE)));
  st.lastChild.textContent=fromDb?`Live feed, refreshed ${nice(String(FEED.updated||'').slice(0,10))}`:FEEDSTATE==='site'&&src.length?shelfAge(FILEDATE):FEEDSTATE==='connecting'?'Connecting to the live feed':src.length?'Snapshot; live feed unavailable here':'Feed unavailable';
  $('#pFilters').innerHTML=filt('p',PT,'data-pt');
  const list=src.filter(p=>p&&DOM[p.d]&&(PT==='all'||p.d===PT)).sort((a,b)=>String(b.date).localeCompare(String(a.date))).slice(0,PT==='all'?12:12);
  $('#papers').innerHTML=list.length?list.map((p,i)=>{const d=DOM[p.d],u=safeUrl(p.url);return`<article class="paper sheet" style="--dc:${d.color}"><div class="pmeta"><span class="dot"></span>${esc(d.name)}<span>${esc(nice(p.date))}</span>${p.cat?`<span>${esc(p.cat)}</span>`:''}</div><h3>${u?`<a href="${esc(u)}" target="_blank" rel="noopener">${esc(p.title)}</a>`:esc(p.title)}</h3><p class="au">${esc(p.authors)}</p><p class="g">${esc(p.gist)}</p><div class="acts tut"><button class="btn sm ghost" data-pex="${i}">How does this connect to my skills?</button></div><div class="pt"></div></article>`}).join(''):`<p class="empty">${FEEDSTATE==='connecting'?'Fetching the newest papers…':'No papers on the shelf yet. The daily refresh fills it.'}</p>`;
  $('#papers').dataset.list=JSON.stringify(list.map(p=>({t:p.title,g:p.gist,d:p.d})));tutorUI();
}
$('#pFilters').addEventListener('click',e=>{const b=e.target.closest('[data-pt]');if(b){PT=b.dataset.pt;renderPapers()}});
$('#papers').addEventListener('click',e=>{const b=e.target.closest('[data-pex]');if(!b||!SMP)return;const L=JSON.parse($('#papers').dataset.list||'[]'),p=L[+b.dataset.pex];if(!p)return;const host=b.closest('.paper').querySelector('.pt');const nodes=byDom(p.d).map(n=>n.s).join(', ');
  tutorStream(`You are a tutor in a computer-science study app. A learner is looking at this recent paper.\nTitle: "${String(p.t).slice(0,300)}"\nOne-line summary: "${String(p.g).slice(0,300)}"\nThe ${DOM[p.d].name} island has these skills: ${nodes}.\nIn under 120 words: say which one or two of those skills the paper builds on and why, and one question the learner could ask themselves while reading it. Use only the title and summary; do not invent results or numbers. Plain text, no markdown.`,host,'Connecting the paper')});
function renderShelves(){
  const inD=x=>LT==='all'||!Array.isArray(x.d)||x.d.includes('all')||x.d.includes(LT),a=(u,t)=>{const x=safeUrl(u);return x?`<a href="${esc(x)}" target="_blank" rel="noopener">${esc(t)}</a>`:esc(t)};
  const none=READ===null?'Loading…':READ===false?'The reading list didn’t load.':'Nothing for this island yet.';
  const books=READ?(READ.books||[]).filter(inD):[],repos=READ?(READ.github||[]).filter(inD):[],git=READ?(READ.git||[]):[];
  $('#books').innerHTML=books.map(r=>`<article class="res sheet"><span class="kind">${r.access==='open'?'open book':'free book'}</span><h3>${a(r.url,r.title)}</h3><span class="by">${esc(r.by||'')}${r.licence?` · ${esc(r.licence)}`:''}</span><p>${esc(r.why||'')}</p></article>`).join('')||`<p class="empty">${none}</p>`;
  $('#ghub').innerHTML=repos.map(r=>`<article class="res sheet"><span class="kind">${esc(r.kind||'repo')}</span><h3>${a(r.url,r.repo)}</h3><span class="by">${r.stars?`★ ${esc(r.stars)}`:''}${r.stars&&r.licence?' · ':''}${esc(r.licence||'')}</span><p>${esc(r.why||'')}</p></article>`).join('')||`<p class="empty">${none}</p>`;
  $('#gitl').innerHTML=git.map(r=>`<article class="res sheet"><span class="kind">git</span><h3>${a(r.url,r.title)}</h3><span class="by">${esc(r.by||'')}${r.licence?` · ${esc(r.licence)}`:''}</span><p>${esc(r.why||'')}</p></article>`).join('')||`<p class="empty">${READ===null?'Loading…':'The reading list didn’t load.'}</p>`;
}
function renderLibrary(){
  if(LT===null)LT=S.sel;
  $('#lFilters').innerHTML=filt('l',LT,'data-lt');
  if(!LIB){$('#lib').innerHTML=`<p class="empty">${LIB===false?'The library file didn’t load. Check your connection, then reload.':'Loading the library…'}</p>`;$('#apis').innerHTML='';renderShelves();return}
  const rs=(LIB.resources||[]).filter(r=>r&&DOM[r.d]&&(LT==='all'||r.d===LT));
  $('#lib').innerHTML=rs.map(r=>{const d=DOM[r.d],u=safeUrl(r.url);return`<article class="res sheet" style="--dc:${d.color};border-left:6px solid ${d.color}"><span class="kind">${esc(r.kind)}</span><h3>${u?`<a href="${esc(u)}" target="_blank" rel="noopener">${esc(r.title)}</a>`:esc(r.title)}</h3><span class="by">${esc(r.by)}${LT==='all'?` · ${esc(d.name)}`:''}</span><p>${esc(r.why)}</p></article>`}).join('')||'<p class="empty">Nothing here yet.</p>';
  renderShelves();
  $('#apis').innerHTML=(LIB.open_data||[]).map(a=>{const u=safeUrl(a.url);return`<article class="api sheet"><h3>${u?`<a href="${esc(u)}" target="_blank" rel="noopener">${esc(a.name)}</a>`:esc(a.name)}</h3><p>${esc(a.offers)}</p><div class="meta"><span>${a.auth==='none'?'No key':'Free key'}</span><span>Good for ${esc(a.good_for)}</span></div></article>`}).join('');
}
$('#lFilters').addEventListener('click',e=>{const b=e.target.closest('[data-lt]');if(b){LT=b.dataset.lt;renderLibrary()}});


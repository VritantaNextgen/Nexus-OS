/* ---------- command palette: jump anywhere ---------- */
let PAL=[],palSel=0,palLast=null;
function palIndex(){
  const items=[];
  [['atlas','Atlas','See the whole world'],['journal','Journal','Progress, reviews, achievements and mock exams'],['review','Review queue','Answer the questions that are due'],['workshop','Workshop','Simulations, including Kernel Command'],['lab','Algorithm Lab','Step through every algorithm with its pseudocode'],['design','System Design Studio','Chapters, case studies, diagrams and games for designing large systems'],['research','Research shelf','The newest papers for each island'],['library','Free library','Docs, books, standards and open data']].forEach(([r,t,s])=>items.push({k:'Go to',t,s,r}));
  CURR.sims.filter(x=>x.status==='playable').forEach(x=>items.push({k:'Game',t:x.name,s:`${DOM[x.domain].name}: ${x.pitch}`,r:'sim-'+x.id,c:DOM[x.domain].color}));
  if(typeof readerPalItems==='function')readerPalItems(items); // 41-reader.js
  if(typeof dzPalItems==='function')dzPalItems(items);
  if(typeof pathPalItems==='function')pathPalItems(items); // 48-path.js
  if(typeof testsPalItems==='function')testsPalItems(items); // 49-tests.js
  if(typeof mockPalItems==='function')mockPalItems(items); // 46-interview.js
  (ALGIX||[]).forEach(r=>{const n=NODE[r[3]];if(n)items.push({k:'Algorithm',t:r[1],s:`${r[4]} · ${DOM[n.d].name}`,r:'lab-'+r[0],c:DOM[n.d].color,x:n.s})});
  (GINDEX||[]).forEach(([sid,tid,title])=>{const n=NODE[sid];if(n)items.push({k:'Topic',t:title,s:`${DOM[n.d].name} · ${n.s}`,r:'skill-'+slugOf(sid),g:tid,c:DOM[n.d].color})});
  D.forEach(d=>items.push({k:'Island',t:d.name,s:d.full,r:'island-'+d.id,c:d.color,x:d.topics}));
  N.forEach(n=>items.push({k:'Skill',t:n.t,n:n.s,s:`${DOM[n.d].name}: ${n.aha}`,r:'skill-'+slugOf(n.id),c:DOM[n.d].color,x:n.s+' '+n.mis.join(' ')}));
  Object.entries(LECT).forEach(([id,vs])=>vs.forEach(v=>items.push({k:'Lecture',t:v.title,s:`${v.channel}, for ${NODE[id].s}`,u:v.url,c:DOM[NODE[id].d].color})));
  if(READ&&READ.skills)Object.entries(READ.skills).forEach(([id,r])=>NODE[id]&&(r.read||[]).forEach(x=>items.push({k:'Chapter',t:x.part||x.title,s:`${x.title}, for ${NODE[id].s}`,u:x.url,c:DOM[NODE[id].d].color})));
  if(READ)[...(READ.github||[]).map(x=>({k:'GitHub',t:x.repo,s:x.why,u:x.url})),...(READ.git||[]).map(x=>({k:'Git',t:x.title,s:x.why,u:x.url}))].forEach(i=>items.push({...i,c:'var(--line)'}));
  (FEED&&Array.isArray(FEED.papers)?FEED.papers:FILEPAPERS||[]).forEach(p=>{if(p&&DOM[p.d])items.push({k:'Paper',t:p.title,s:p.gist||p.authors,u:p.url,c:DOM[p.d].color})});
  PAL=items.map(i=>({...i,h:(i.t+' '+i.s+' '+(i.x||'')+' '+i.k).toLowerCase()}));
}
function palSearch(q){
  const toks=q.toLowerCase().split(/\s+/).filter(Boolean);
  if(!toks.length)return PAL.filter(i=>i.k==='Go to'||i.k==='Island').slice(0,14);
  const rank={Skill:0,Book:3,Algorithm:1,Topic:1,Design:1,'Case study':1,Island:2,Game:3,'Go to':4,Lecture:5,Chapter:5,GitHub:6,Git:7,Paper:8};
  // an exact title wins, then a title that starts with the whole query (shorter first), then the first word; the kind breaks ties
  const ql=toks.join(' ');
  return PAL.map(i=>{if(!toks.every(t=>i.h.includes(t)))return null;const tl=i.t.toLowerCase(),nl=(i.n||'').toLowerCase();
    const m=tl===ql||nl===ql?0:tl.startsWith(ql)||nl.startsWith(ql)?1:tl.startsWith(toks[0])||nl.startsWith(toks[0])?2:tl.includes(toks[0])?3:4;
    return{i,s:m*100+(rank[i.k]??9)*4+Math.min(3,tl.length/40)}}).filter(Boolean).sort((a,b)=>a.s-b.s).slice(0,30).map(x=>x.i);
}
function palRender(){
  const q=$('#palQ').value,res=palSearch(q);palSel=Math.min(palSel,Math.max(0,res.length-1));
  $('#palList').innerHTML=res.length?res.map((i,j)=>`<li role="option" id="pal-${j}" aria-selected="${j===palSel}" data-j="${j}"><span class="pk" style="--dc:${i.c||'var(--line)'}">${esc(i.k)}</span><span class="pt"><b>${esc(i.t)}</b><small>${i.u?'<span class="pext">Outside link · </span>':''}${esc(String(i.s).slice(0,120))}</small></span>${i.u&&safeUrl(i.u)?`<a class="pe pl" href="${esc(safeUrl(i.u))}" target="_blank" rel="noopener" tabindex="-1" aria-label="${esc(i.t)}: opens another site in a new tab">${ic('out',16)}<span>new tab</span></a>`:''}</li>`).join(''):`<li class="pnone">Nothing matches “${esc(q)}”.</li>`;
  $('#palQ').setAttribute('aria-activedescendant',res.length?'pal-'+palSel:'');
  $('#palList').dataset.n=res.length;$('#palList')._res=res;
  $('#pal-'+palSel)?.scrollIntoView({block:'nearest'});
}
const PALKEY='<b>Skill</b> a lesson · <b>Topic</b> part of a chapter · <b>Algorithm</b> runs in the Lab · <b>Design</b> Studio chapter · <b>Game</b> an island game · links marked “new tab” leave Nexus';
function openPalette(){palIndex();const f=$('#palette .palfoot');if(f&&!f.dataset.k){f.dataset.k=1;f.innerHTML=`<span class="pkeys">Arrow keys to move, Enter to open, Esc to close.</span> <span class="plegend">${PALKEY}</span>`};palLast=document.activeElement;const p=$('#palette');p.hidden=false;$('#palQ').value='';palSel=0;palRender();$('#palQ').focus()}
function closePalette(){$('#palette').hidden=true;palLast&&palLast.focus&&palLast.focus()}
// outside links go through a real <a href>: the artifact viewer opens those, while window.open is refused there
function palGo(i,j){if(!i)return;if(i.u){const a=document.querySelector(`#pal-${j} a.pl`);a&&a.click();closePalette()}else{closePalette();if(i.g){GOPEN=i.g;RTAB='learn'}go(i.r)}}
$('#palQ').addEventListener('input',()=>{palSel=0;palRender()});
$('#palQ').addEventListener('keydown',e=>{const res=$('#palList')._res||[];
  if(e.key==='ArrowDown'){e.preventDefault();palSel=Math.min(res.length-1,palSel+1);palRender()}
  if(e.key==='ArrowUp'){e.preventDefault();palSel=Math.max(0,palSel-1);palRender()}
  if(e.key==='Enter'){e.preventDefault();palGo(res[palSel],palSel)}
  if(e.key==='Escape'){e.preventDefault();closePalette()}});
$('#palList').addEventListener('click',e=>{if(e.target.closest('a.pl')){closePalette();return}const li=e.target.closest('[data-j]');if(li)palGo(($('#palList')._res||[])[+li.dataset.j],+li.dataset.j)});
$('#palette').addEventListener('click',e=>{if(e.target.id==='palette')closePalette()});
document.addEventListener('keydown',e=>{
  if($('#gloss')?.open)return; // the glossary is a modal dialog: it handles Esc itself
  const typing=e.target.closest&&e.target.closest('input,textarea,select,[contenteditable]');
  if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'){e.preventDefault();$('#palette').hidden?openPalette():closePalette();return}
  if(typing||!$('#exam').hidden)return;
  if(e.key==='/'){e.preventDefault();openPalette();return}
  if(e.key==='Escape'){if(!$('#palette').hidden){closePalette();return}if(!$('#menu').hidden){toggleMenu(false);return}
    if(ROUTE==='skill')go('island-'+S.sel);else if(ROUTE==='design'&&location.hash!=='#design')go('design');else if(ROUTE!=='atlas')go('atlas');return}
  if(ROUTE==='atlas'||ROUTE==='island'){if(e.key==='+'||e.key==='='){const r=svgMap.getBoundingClientRect();zoomAt(r.left+r.width/2,r.top+r.height/2,.8)}if(e.key==='-'){const r=svgMap.getBoundingClientRect();zoomAt(r.left+r.width/2,r.top+r.height/2,1.25)}}
});

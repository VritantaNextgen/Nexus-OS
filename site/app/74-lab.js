// ---------- Algorithm Lab: every algorithm stepped through with its pseudocode (site/algos/; contract in docs/ALGO_BRIEF.md) ----------
let ALGIX=null,ALGWAIT=null,LABF='all',LABQ='',LABLV='all',LABW='all';
const LAB={id:null,a:null,frames:[],i:0,timer:0,speed:1,raw:{},err:'',result:undefined,undo:null,why:'',codeAll:false};
// list state that survives a trip into a player and back: scroll, open sections, filters (filters and the last player also survive a reload)
const LABUI={scroll:null,open:new Set(),from:null,fam:null};
{let u=null;try{u=JSON.parse(localStorage.getItem('nexus-lab-ui')||'null')}catch(e){}if(u&&typeof u==='object'){if(typeof u.f==='string')LABF=u.f;if(['all','1','2','3'].includes(u.lv))LABLV=u.lv;if(['all','new','seen'].includes(u.w))LABW=u.w;if(typeof u.last==='string')LABUI.last=u.last}}
const labSaveUI=()=>{try{localStorage.setItem('nexus-lab-ui',JSON.stringify({f:LABF,lv:LABLV,w:LABW,last:LABUI.last||''}))}catch(e){}};
const LABDOM=()=>D.map(d=>d.id).filter(d=>(ALGIX||[]).some(r=>r[2]===d));
const LABDN=d=>d==='dsa'?'Data structures & algorithms':DOM[d]?DOM[d].name:d;
function loadAlgIndex(){if(ALGIX)return Promise.resolve(ALGIX);if(ALGWAIT)return ALGWAIT;return ALGWAIT=fetch('data/algos.json').then(r=>{if(!r.ok)throw new Error(r.status);return r.json()}).then(j=>{ALGIX=Array.isArray(j)?j:[];LABSX=null;return ALGIX}).catch(e=>{ALGWAIT=null;throw e})}
const ALGFILE={};
function loadAlg(id){
  const row=(ALGIX||[]).find(r=>r[0]===id);if(!row)return Promise.reject(new Error('unknown algorithm'));
  const eng=window.NXALGO?Promise.resolve():loadScript('algos/engine.js');
  return eng.then(()=>NXALGO.get(id)?0:(ALGFILE[row[6]]||(ALGFILE[row[6]]=loadScript('algos/'+row[6]).catch(e=>{delete ALGFILE[row[6]];throw e})))).then(()=>{const a=NXALGO.get(id);if(!a)throw new Error(id);return a});
}
const algsFor=skill=>(ALGIX||[]).filter(r=>r[3]===skill);
const labSlug=id=>'lab-'+id;
const famArt=f=>'fam-'+String(f).toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');

/* ---------- "Start here": twelve essential algorithms per island, easiest first ---------- */
const LABSTART={
  prog:['base-conversion','twos-complement','bit-count','short-circuit-eval','call-stack-recursion','pointer-arithmetic','map-filter-reduce','closure-capture','vtable-dispatch','mark-sweep','race-interleaving','recursive-descent'],
  dsa:['linear-search','binary-search','insertion-sort','merge-sort','quicksort-lomuto','stack-ops','hash-chaining','bst-insert','heap-extract','bfs','dijkstra','knapsack-01'],
  db:['algebra-eval','sql-eval-order','er-to-relational','attribute-closure','candidate-keys','bcnf-decompose','bplus-insert','hash-join','lock-compatibility','two-phase-locking','precedence-graph','undo-redo-recovery'],
  os:['process-states','fcfs','sjf','round-robin','priority-p','page-fifo','page-lru','address-translation','tlb-lookup','peterson','bankers-safety','disk-scan'],
  net:['subnet-calc','parity','ipv4-checksum','crc','mac-learning','arp','longest-prefix','distance-vector','link-state','tcp-handshake','go-back-n','tcp-congestion'],
  sec:['caesar','vigenere','xor-otp','password-entropy','password-hashing','sha256','hmac','modexp','diffie-hellman','rsa','tls-handshake','firewall-rules'],
  swe:['line-diff','semver-sort','boundary-value-analysis','round-robin-lb','cache-aside','retry-backoff','consistent-hashing','sliding-window-limiter','lamport-clock','raft-election','kmeans','linear-regression-gd'],
  auto:['csv-parse','base64','rle','glob-match','vlookup','group-by-aggregate','cron-next','git-bisect','regex-nfa','lzw','json-parse','nfa-to-dfa'],
};
const LVNAME={1:'Beginner',2:'Intermediate',3:'Advanced'};
// levels: a track item takes its place in the track; everything else follows how deep its chapter sits in the curriculum, with a few known outliers
const LABLVFIX={1:'bubble-sort selection-sort queue-ops singly-linked-list fibonacci-dp gcd-euclid page-fifo caesar parity base64 rle csv-parse base-conversion tower-of-hanoi',3:'fft strassen held-karp aries aho-corasick suffix-array manacher edmonds-karp min-cut red-black-insert b-tree-insert tarjan-scc kosaraju miller-rabin backprop self-attention raft-log-replication lr0-items ll1-first-follow liveness-analysis dfa-minimization optimal-bst matrix-chain introsort timsort-lite bplus-delete decompose-4nf join-order-dp mvcc-visibility aes-round bgp-best-path carry-lookahead nonrestoring-division booth hyperloglog-lite'};
let LABLVL=null;
function labLevels(){
  if(LABLVL)return LABLVL;LABLVL={};
  const dep={},depth=id=>{if(dep[id]!=null)return dep[id];dep[id]=0;const n=NODE[id];return dep[id]=n&&n.pre&&n.pre.length?1+Math.max(...n.pre.map(depth)):0};
  // within each island: order by how deep the chapter sits in the prerequisite graph, then split into thirds
  const sko={};N.forEach((n,i)=>{sko[n.id]=i});
  LABDOM().forEach(d=>{const rs=(ALGIX||[]).map((r,i)=>[r,i]).filter(([r])=>r[2]===d).sort((x,y)=>(NODE[x[0][3]]?depth(x[0][3]):9)-(NODE[y[0][3]]?depth(y[0][3]):9)||(sko[x[0][3]]??1e9)-(sko[y[0][3]]??1e9)||x[1]-y[1]);
    rs.forEach(([r],k)=>{LABLVL[r[0]]=1+Math.min(2,Math.floor(3*k/rs.length))})});
  Object.entries(LABLVFIX).forEach(([l,ids])=>ids.split(' ').forEach(id=>{if(id in LABLVL)LABLVL[id]=+l}));
  Object.values(LABSTART).forEach(t=>t.forEach((id,i)=>{if(id in LABLVL)LABLVL[id]=1+Math.min(2,Math.floor(i/4))}));
  return LABLVL;
}

/* ---------- search: whole words and prefixes over name, id, family, chapter and common abbreviations ---------- */
const LABALIAS={
  'bfs':'breadth first','dfs':'depth first','multi-source-bfs':'bfs','zero-one-bfs':'0 1 bfs|bfs','grid-bfs':'bfs','dijkstra':'sssp|shortest path','bellman-ford':'sssp|negative weights','floyd-warshall':'apsp|all pairs','astar-grid':'a star|astar|heuristic search','prim':'mst|minimum spanning tree','kruskal':'mst|minimum spanning tree','tarjan-scc':'scc','kosaraju':'scc','union-find':'dsu|disjoint set|uf','fenwick-tree':'bit|binary indexed tree','segment-tree':'segtree|range query','held-karp':'tsp|travelling salesman|traveling salesman','edmonds-karp':'max flow|ford fulkerson','min-cut':'max flow min cut','hierholzer':'euler','topo-kahn':'topological sort|toposort','topo-dfs':'topological sort|toposort','lca':'lowest common ancestor','lcs':'longest common subsequence','lis':'longest increasing subsequence','edit-distance':'levenshtein','knapsack-01':'0 1 knapsack|01 knapsack','gcd-euclid':'gcd|hcf','extended-euclid':'ext gcd|modular inverse','sieve':'primes|eratosthenes','fast-power':'binary exponentiation|pow','modexp':'modular exponentiation|pow mod','kmp':'knuth morris pratt','rabin-karp':'rolling hash','horspool':'boyer moore','bst-insert':'bst|binary search tree','bst-search':'bst','bst-delete':'bst','avl-insert':'avl|balanced bst','red-black-insert':'rb tree|rbt|red black','b-tree-insert':'btree','bplus-insert':'b+ tree|bplus tree|b+tree|bptree','bplus-range':'b+ tree|bplus tree','bplus-delete':'b+ tree|bplus tree','heap-insert':'pq|priority queue','heap-extract':'pq|priority queue|extract min','build-heap':'heapify','lru-cache':'lru','huffman':'compression|prefix code','fft':'fourier|dft','convex-hull':'graham scan|monotone chain','kadane':'max subarray|maximum subarray','fisher-yates':'shuffle','miller-rabin':'primality','stack-ops':'lifo|push pop','queue-ops':'fifo|enqueue','circular-queue':'ring buffer',
  'round-robin':'rr|time quantum','fcfs':'fifo scheduling|first come first served','sjf':'shortest job first','srtf':'shortest remaining time','priority-np':'priority scheduling','priority-p':'priority scheduling|preemptive','mlfq':'multilevel feedback queue','hrrn':'highest response ratio','edf':'earliest deadline first','rate-monotonic':'rms|rm','cfs-vruntime':'cfs|completely fair|linux scheduler','page-fifo':'fifo|page replacement','page-lru':'lru|page replacement','page-optimal':'opt|optimal|belady|min','page-lfu':'lfu','page-clock':'second chance|clock','enhanced-clock':'nru|second chance','tlb-lookup':'tlb|translation lookaside buffer','address-translation':'paging|virtual address','multilevel-paging':'page table','bankers-safety':'banker|bankers|deadlock avoidance','bankers-request':'banker|bankers','rag-cycle':'rag|resource allocation graph','wait-for-graph':'wfg','test-and-set-lock':'tas|spinlock|cas','peterson':'mutual exclusion|critical section','disk-scan':'elevator','disk-cscan':'c scan|circular scan','disk-look':'look','disk-sstf':'sstf','raid-parity':'raid|raid 5','fat-chain':'fat|file allocation table','inode-blocks':'inode','mem-fit':'first fit|best fit|worst fit','journal-replay':'journaling',
  'subnet-calc':'subnet|cidr|subnetting|netmask','vlsm':'subnetting|cidr','supernet':'route summarization|cidr','longest-prefix':'lpm|longest prefix match|routing table','distance-vector':'dv|rip|bellman ford routing','link-state':'ospf|ls routing','split-horizon':'rip|count to infinity','spanning-tree':'stp','mac-learning':'switch|cam table','nat-pat':'nat|pat','dhcp-dora':'dhcp|dora','dns-resolution':'dns','bgp-best-path':'bgp','tcp-handshake':'3 way handshake|three way handshake|syn ack','tcp-congestion':'aimd|slow start|cwnd|reno','tcp-rto':'rto|rtt|retransmission timeout','go-back-n':'gbn|arq|sliding window','selective-repeat':'sr|arq|sliding window','stop-and-wait':'arq','crc':'cyclic redundancy check|checksum','csma-cd-backoff':'csma cd|ethernet|binary exponential backoff','csma-ca':'csma ca|wifi|wi fi','hamming-code':'ecc|error correcting','ipv4-checksum':'checksum','ipv6-compress':'ipv6','amat-multilevel':'amat|average memory access time','cache-direct':'direct mapped cache','cache-set-assoc':'set associative cache','kmap':'karnaugh map|k map|boolean minimisation','booth':'multiplication','token-bucket':'rate limiting|traffic shaping','leaky-bucket':'rate limiting|traffic shaping','shannon-nyquist':'channel capacity|bandwidth',
  'rsa':'public key|asymmetric','diffie-hellman':'dh|dhke|key exchange','sha256':'sha|sha2|sha 2|hash function','hmac':'mac|message authentication code','aes-round':'aes|rijndael','feistel':'des|block cipher','xor-otp':'otp|one time pad|xor cipher','totp':'2fa|mfa|authenticator','cert-chain':'pki|x509|certificate','tls-handshake':'tls|ssl|https','sql-injection-parse':'sqli|sql injection|prepared statement','xss-output-encoding':'xss|cross site scripting','csrf-token-check':'csrf|xsrf','idor-ownership-check':'idor|broken access control','jwt-verify':'jwt|token','rbac-check':'rbac|role based access','bell-lapadula':'blp|mac|mandatory access control','block-cipher-modes':'ecb|cbc|ctr|gcm','password-hashing':'bcrypt|salt|pbkdf2|kdf','merkle-tree':'hash tree','stride-threat-model':'stride|threat model','firewall-rules':'acl|packet filter','caesar':'shift cipher','frequency-analysis':'cryptanalysis',
  'consistent-hashing':'hash ring|consistent hash','consistent-hash-vnodes':'hash ring|vnodes|virtual nodes|consistent hash','rendezvous-hashing':'hrw|highest random weight','round-robin-lb':'lb|load balancer','least-connections-lb':'lb|load balancer','g-counter-crdt':'crdt','hyperloglog-lite':'hll|cardinality','lsm-compaction':'lsm|sstable|memtable','write-ahead-log':'wal','raft-election':'raft|leader election|consensus','raft-log-replication':'raft|consensus','lamport-clock':'logical clock','vector-clock':'logical clock|causality','quorum-rw':'quorum|r w n','circuit-breaker':'resilience','retry-backoff':'exponential backoff|jitter','sliding-window-limiter':'rate limiter|rate limiting','fixed-window-limiter':'rate limiter|rate limiting','time-ordered-id':'snowflake|uuid','geohash':'geo hash|location','quadtree-split':'quad tree','kmeans':'k means|clustering','knn':'k nearest neighbours|k nearest neighbors','linear-regression-gd':'gd|gradient descent|regression','logistic-regression':'sigmoid|classification','backprop':'backpropagation|neural network|nn','self-attention':'transformer|attention','bpe-tokenize':'bpe|tokenizer|tokeniser','roc-auc':'roc|auc','decision-tree-gini':'gini|decision tree','naive-bayes':'bayes','softmax-cross-entropy':'softmax|cross entropy','cosine-similarity':'embeddings|cosine','line-diff':'diff|lcs diff','three-way-merge':'merge conflict|git merge','semver-sort':'semver|semantic versioning','critical-path':'cpm|pert','mutation-testing':'mutants','branch-coverage':'code coverage','saga-compensation':'saga','outbox-pattern':'outbox',
  'float-ieee754':'ieee 754|floating point|float','twos-complement':'2s complement|two s complement','utf8-encoding':'utf 8|utf8|unicode','vtable-dispatch':'vtable|virtual function|polymorphism','c3-linearization':'mro|method resolution order','mark-sweep':'gc|garbage collection','ref-counting':'gc|reference counting','copying-gc-cheney':'gc|cheney','recursive-descent':'parser|ast','maximal-munch-lexer':'lexer|tokenizer|scanner','three-address-code':'tac|3ac|ir','ll1-first-follow':'ll 1|first follow','lr0-items':'lr 0|lr parser','liveness-analysis':'register allocation','buffer-overflow-bounds':'buffer overflow','use-after-free':'dangling pointer','race-interleaving':'race condition|data race',
  'two-phase-locking':'2pl','two-phase-commit':'2pc|atomic commit','mvcc-visibility':'mvcc|snapshot isolation','timestamp-ordering':'to|tso','attribute-closure':'fd|functional dependency','fd-closure-set':'fd|f plus','bcnf-decompose':'bcnf','synthesis-3nf':'3nf|third normal form','decompose-4nf':'4nf|mvd','er-to-relational':'er|entity relationship','algebra-eval':'relational algebra|ra','nested-loop-join':'nlj|join','sort-merge-join':'smj|merge join|join','hash-join':'join','undo-redo-recovery':'recovery|undo redo','extendible-hashing':'dynamic hashing','db-checkpoint':'checkpoint',
  'regex-nfa':'regex|regular expression|thompson','regex-backtracking-blowup':'regex|redos|catastrophic backtracking','nfa-to-dfa':'subset construction|powerset','dfa-minimization':'hopcroft|minimise dfa','vlookup':'xlookup|lookup|spreadsheet','csv-parse':'csv','json-parse':'json','cron-next':'cron|crontab','git-bisect':'bisect|binary search bug','delta-debugging':'ddmin','group-by-aggregate':'group by|pivot','lz77':'lz|deflate','lzw':'lz|gif compression','rle':'run length encoding','base64':'b64|encoding',
};
const labNorm=s=>String(s).toLowerCase().replace(/\+/g,'plus').replace(/\*/g,'star').replace(/[’']/g,'').replace(/[^a-z0-9]+/g,' ').trim();
let LABSX=null;
function labIndex(){
  if(LABSX)return LABSX;const lv=labLevels(),st=new Set(Object.values(LABSTART).flat());
  return LABSX=ALGIX.map((r,ix)=>{const al=(LABALIAS[r[0]]||'').split('|').map(labNorm).filter(Boolean),n=NODE[r[3]];
    return{r,ix,lv:lv[r[0]]||2,st:st.has(r[0]),nmF:labNorm(r[1]),nm:labNorm(r[1]).split(' '),idt:labNorm(r[0]).split(' '),al,alt:al.join(' ').split(' '),fam:labNorm(r[4]).split(' '),oth:labNorm((n?n.s+' '+n.t:'')+' '+LABDN(r[2])).split(' '),cmp:[labNorm(r[1]).replace(/ /g,''),r[0].replace(/-/g,'')].concat(al.map(x=>x.replace(/ /g,'')))}});
}
function labScore(x,q){
  const toks=q.split(' ').filter(Boolean);if(!toks.length)return 0;
  // returns [score, strong]: strong means every word hit the name, id, family or an alias (not just the chapter)
  let s=0,ok=true,strong=true;
  if(x.al.includes(q))s+=120;
  if(x.r[0]===q.replace(/ /g,'-')||x.nmF===q)s+=100;
  for(const t of toks){
    let best=0;const look=(arr,ex,pre)=>{for(const w of arr){if(w===t)best=Math.max(best,ex);else if(t.length>=2&&w.startsWith(t))best=Math.max(best,pre)}};
    look(x.alt,30,14);look(x.nm,24,12);look(x.idt,20,10);look(x.fam,10,5);
    if(!best){look(x.oth,6,3);strong=false}
    if(!best){ok=false;break}s+=best;
  }
  const qc=q.replace(/ /g,''),glued=toks.length>1&&qc.length>=3&&x.cmp.some(c=>c.startsWith(qc)); // spaces ignored: "quick sort" finds "quicksort"
  if(glued&&(!ok||!strong))return [Math.max(40,s+20),true];
  if(!ok)return [qc.length>=3&&x.cmp.some(c=>c.startsWith(qc))?40:0,true];
  return [s,strong];
}
function labSearch(q){
  const nq=labNorm(q);if(!nq)return null;
  let hits=labIndex().map(x=>{const [sc,st]=labScore(x,nq);return [sc,x,st]}).filter(p=>p[0]>0);
  if(hits.some(p=>p[2]))hits=hits.filter(p=>p[2]); // chapter-only matches count only when nothing matches by name
  return hits.sort((a,b)=>b[0]-a[0]||(b[1].st-a[1].st)||a[1].lv-b[1].lv||a[1].r[1].length-b[1].r[1].length).map(p=>p[1]);
}

/* ---------- the list ---------- */
const labCard=(r,lv)=>`<a class="lab-card${S.lab[r[0]]?' seen':''}" href="#${labSlug(r[0])}" style="--dc:${DOM[r[2]]?DOM[r[2]].color:'#888'}"><b>${esc(r[1])}</b><span>${esc(NODE[r[3]]?NODE[r[3]].s:'')} · ${LVNAME[lv]}</span>${S.lab[r[0]]?'<i aria-label="watched">✓</i>':''}</a>`;
const labPass=x=>(LABF==='all'||x.r[2]===LABF)&&(LABLV==='all'||String(x.lv)===LABLV)&&(LABW==='all'||(LABW==='seen')===!!S.lab[x.r[0]]);
function renderLabList(){
  const host=$('#labList');if(!host)return;
  if(!ALGIX){host.innerHTML='<p class="empty">Loading the algorithms…</p>';loadAlgIndex().then(renderLabList).catch(()=>{host.innerHTML='<p class="empty">The algorithm list could not load. Check your connection and reopen the Lab.</p>'});return}
  const doms=LABDOM();if(LABF!=='all'&&!doms.includes(LABF))LABF='all';
  const X=labIndex(),total=ALGIX.length,seen=Object.keys(S.lab).filter(k=>ALGIX.some(r=>r[0]===k)).length;
  const hits=labSearch(LABQ),rows=(hits||X).filter(labPass),filtered=!!hits||LABF!=='all'||LABLV!=='all'||LABW!=='all';
  $('#labCount').textContent=filtered?`Showing ${rows.length} of ${total} algorithms · ${seen} watched to the end`:`${total} algorithms you can step through · ${seen} watched to the end`;
  const sel=(id,val,opts)=>{const el=$(id);if(el){el.innerHTML=opts.map(([k,l])=>`<option value="${k}"${val===k?' selected':''}>${esc(l)}</option>`).join('');el.value=val}};
  sel('#labIsl',LABF,[['all','All islands']].concat(doms.map(d=>[d,LABDN(d)])));
  sel('#labLv',LABLV,[['all','Any level'],['1','Beginner'],['2','Intermediate'],['3','Advanced']]);
  sel('#labW',LABW,[['all','All'],['new','Not watched yet'],['seen','Watched']]);
  // Continue: the last player opened
  const last=LABUI.last&&ALGIX.find(r=>r[0]===LABUI.last);
  $('#labCont').innerHTML=last?`<a class="lab-cont sheet" href="#${labSlug(last[0])}" style="--dc:${DOM[last[2]]?DOM[last[2]].color:'#888'}"><span class="kicker">${S.lab[last[0]]?'Watch again':'Continue'}</span><b>${esc(last[1])}</b><small>${esc(last[4])} · ${esc(LABDN(last[2]))}</small><em aria-hidden="true">→</em></a>`:'';
  // Start here: a short ordered track per island, before the full catalogue (hidden while searching)
  const tracks=(LABF==='all'?doms:[LABF]).map(d=>[d,(LABSTART[d]||[]).map(id=>ALGIX.find(r=>r[0]===id)).filter(Boolean)]).filter(t=>t[1].length);
  const trackHtml=([d,rs])=>{const got=rs.filter(r=>S.lab[r[0]]).length,nxt=rs.find(r=>!S.lab[r[0]]),k='start|'+d,open=LABF!=='all'||LABUI.open.has(k);
    return `<details class="lab-track" data-k="${k}" style="--dc:${DOM[d]?DOM[d].color:'#888'}"${open?' open':''}><summary><span class="lab-st"><b>${esc(LABDN(d))}</b><span class="lab-n">${got} of ${rs.length} done${nxt?` · next: ${esc(nxt[1])}`:' · all done'}</span></span></summary><ol>${rs.map((r,i)=>`<li${S.lab[r[0]]?' class="seen"':''}><a href="#${labSlug(r[0])}"><b>${esc(r[1])}</b><span>${LVNAME[1+Math.min(2,Math.floor(i/4))]} · ${esc(r[4])}</span>${S.lab[r[0]]?'<i aria-label="watched">✓</i>':''}</a></li>`).join('')}</ol></details>`};
  $('#labStart').innerHTML=hits?'':`<h2 class="lab-h2">Start here</h2><p class="lab-sub">Twelve essential algorithms per island, easiest first. Each one builds on the one before.</p>${tracks.map(trackHtml).join('')}`;
  $('#labAllH').textContent=hits?(rows.length?`${rows.length} match${rows.length===1?'':'es'}, best first`:'No matches'):'All algorithms';
  if(hits){host.innerHTML=rows.length?`<div class="lab-cards">${rows.map(x=>labCard(x.r,x.lv)).join('')}</div>`:`<p class="empty">No algorithm matches “${esc(LABQ.trim())}”. Try a shorter word or an abbreviation such as LRU, RSA or BFS${filtered&&(LABF!=='all'||LABLV!=='all'||LABW!=='all')?', or clear the filters':''}.</p>`;return}
  // the catalogue: island → family sections, closed by default, ordered by the curriculum
  const sko={};N.forEach((n,i)=>{sko[n.id]=i});
  const fam={};rows.forEach(x=>{const k=x.r[2]+'|'+x.r[4];(fam[k]=fam[k]||[]).push(x)});
  const fams=Object.entries(fam).map(([k,xs])=>[k,xs.sort((a,b)=>a.lv-b.lv||a.ix-b.ix)]).sort((a,b)=>doms.indexOf(a[0].split('|')[0])-doms.indexOf(b[0].split('|')[0])||Math.min(...a[1].map(x=>sko[x.r[3]]??1e9))-Math.min(...b[1].map(x=>sko[x.r[3]]??1e9))||a[0].localeCompare(b[0]));
  const few=rows.length<=24;
  const famHtml=([k,xs])=>{const [,f]=k.split('|'),all=X.filter(x=>x.r[2]+'|'+x.r[4]===k),got=all.filter(x=>S.lab[x.r[0]]).length,open=few||LABUI.open.has(k);
    return `<details class="lab-fam" data-k="${esc(k)}"${open?' open':''}><summary>${artImg(famArt(f),'famthumb','')}<span class="lab-st"><b>${esc(f)}</b><span class="lab-n">${xs.length<all.length?`${xs.length} of ${all.length} shown`:`${all.length} algorithm${all.length===1?'':'s'}`}${got?` · ${got} watched`:''}</span></span></summary><div class="lab-cards">${xs.map(x=>labCard(x.r,x.lv)).join('')}</div></details>`};
  if(!rows.length){host.innerHTML='<p class="empty">Nothing matches these filters. Set Island, Level and Show back to “All” to see every algorithm.</p>';return}
  if(LABF!=='all'){host.innerHTML=fams.map(famHtml).join('');return}
  host.innerHTML=doms.map(d=>{const fs=fams.filter(f=>f[0].split('|')[0]===d);if(!fs.length)return '';const n=fs.reduce((s,f)=>s+f[1].length,0),k='isl|'+d,open=few||LABUI.open.has(k);
    return `<details class="lab-isl" data-k="${k}" style="--dc:${DOM[d]?DOM[d].color:'#888'}"${open?' open':''}><summary><span class="lab-st"><b>${esc(LABDN(d))}</b><span class="lab-n">${n} algorithms in ${fs.length} families</span></span></summary>${fs.map(famHtml).join('')}</details>`}).join('');
}
function labBackToList(){
  // restore where the learner was: scroll position, or the family they came from
  const v=$('#v-lab');if(!v)return;
  if(LABUI.fam){const k=LABUI.fam;LABUI.fam=null;const el=[...document.querySelectorAll('#labList details')].find(x=>x.dataset.k===k);if(el){el.open=true;el.scrollIntoView({block:'start'})}return}
  if(LABUI.scroll!=null){v.scrollTop=LABUI.scroll;LABUI.scroll=null}
  if(LABUI.from){const a=document.querySelector(`#labHome a[href="#${LABUI.from}"]`);LABUI.from=null;a&&a.focus({preventScroll:true})}
}
$('#v-lab').addEventListener('click',e=>{
  const card=e.target.closest('#labHome a[href^="#lab-"]');if(card){LABUI.scroll=$('#v-lab').scrollTop;LABUI.from=card.getAttribute('href').slice(1)}
  const c=e.target.closest('[data-lc]');if(c)labCtl(c.dataset.lc);
  const p=e.target.closest('[data-lp]');if(p&&LAB.a){const pr=LAB.a.presets[+p.dataset.lp];if(pr){LAB.undo={raw:Object.assign({},LAB.raw),label:pr.label};LAB.raw=Object.assign(NXALGO.defaults(LAB.a),pr.values);labRun(false,'Loaded “'+pr.label+'”. Press Play to watch it, or Undo to get your input back.')}}
  const fm=e.target.closest('[data-labfam]');if(fm){const [d]=fm.dataset.labfam.split('|');LABQ='';const q=$('#labQ');if(q)q.value='';LABF=d;LABLV='all';LABW='all';labSaveUI();LABUI.open.add(fm.dataset.labfam);LABUI.fam=fm.dataset.labfam;LABUI.scroll=null;location.hash='#lab'}
});
$('#v-lab').addEventListener('toggle',e=>{const d=e.target;if(!d.matches||!d.matches('details[data-k]'))return;if(d.open)LABUI.open.add(d.dataset.k);else LABUI.open.delete(d.dataset.k)},true);
$('#v-lab').addEventListener('change',e=>{
  const t=e.target;if(t.id==='labIsl')LABF=t.value;else if(t.id==='labLv')LABLV=t.value;else if(t.id==='labW')LABW=t.value;else return;labSaveUI();renderLabList();
});
$('#v-lab').addEventListener('input',e=>{
  if(e.target.id==='labQ'){LABQ=e.target.value;renderLabList()}
  if(e.target.id==='labScrub'){labStop();LAB.i=+e.target.value;labDraw()}
  if(e.target.id==='labSpeed'){LAB.speed=+e.target.value;if(LAB.timer){labStop();labPlay()}}
  if(e.target.closest&&e.target.closest('#labForm')){const k=e.target.name;if(k)labFieldErr(k,'')}
});
$('#v-lab').addEventListener('scroll',e=>{if(e.target.classList&&e.target.classList.contains('al-scroll'))labCue(e.target)},true);
$('#v-lab').addEventListener('submit',e=>{if(e.target.id!=='labForm')return;e.preventDefault();const fd=new FormData(e.target);LAB.raw={};for(const [k,v] of fd.entries())LAB.raw[k]=v;LAB.undo=null;labRun(true)});
$('#v-lab').addEventListener('keydown',e=>{
  if(!LAB.a||$('#labPlayer').hidden||e.target.closest('input,select,textarea,button,summary,a'))return;
  if(e.key==='ArrowRight'){e.preventDefault();labCtl('next')}else if(e.key==='ArrowLeft'){e.preventDefault();labCtl('prev')}else if(e.key===' '){e.preventDefault();labCtl('play')}else if(e.key==='Home'){labCtl('first')}else if(e.key==='End'){labCtl('last')}
});

function openLab(id){
  labStop();
  if(!id){LAB.a=null;LAB.id=null;$('#labPlayer').hidden=true;$('#labPlayer').innerHTML='';$('#labHome').hidden=false;const q=$('#labQ');if(q&&q.value!==LABQ)q.value=LABQ;renderLabList();labBackToList();return}
  $('#labHome').hidden=true;$('#labPlayer').hidden=false;$('#v-lab').scrollTop=0;
  $('#labPlayer').innerHTML='<p class="empty">Loading…</p>';
  loadAlgIndex().then(()=>loadAlg(id)).then(a=>{if(ROUTE!=='lab'||location.hash!=='#'+labSlug(id))return;LAB.id=id;LAB.a=a;LAB.raw=NXALGO.defaults(a);LAB.err='';LAB.undo=null;LAB.codeAll=false;LAB.frames=[];LABUI.last=id;labSaveUI();labShell();labRun(false)})
    .catch(()=>{$('#labPlayer').innerHTML=`<p class="empty">That algorithm could not load. <a href="#lab">Back to the Lab</a></p>`});
}
// the field hint under each input says the format with an example
function labHint(sp){
  const t=sp.type||'text',rng=(sp.lo!=null&&sp.hi!=null)?` from ${sp.lo} to ${sp.hi}`:sp.lo!=null?` of at least ${sp.lo}`:sp.hi!=null?` of at most ${sp.hi}`:'';
  if(t==='numbers')return `${sp.int?'Whole numbers':'Numbers'} separated by spaces or commas${sp.max!=null?`, up to ${sp.max}`:''}${rng?`, each${rng}`:''}.`;
  if(t==='int')return `A whole number${rng}.`;
  if(t==='edges')return 'Edges separated by commas, each as “A-B 4” (from, to, weight; the weight is optional and defaults to 1). Example: A-B 4, B-C 2';
  if(t==='text'&&sp.max)return `Up to ${sp.max} characters.`;
  return '';
}
function labFriendly(sp,e){
  let m=String(e&&e.message||e),lab=String(sp.label||'');if(m.startsWith(lab+': '))m=m.slice(lab.length+2);
  const ex=sp.default!=null&&String(sp.default).trim()?` For example: ${sp.default}`:'';
  if(/numbers only/.test(m))return 'Type numbers separated by spaces or commas; letters and symbols are not allowed.'+ex;
  if(/^whole numbers only/.test(m))return 'Use whole numbers only, without decimals.'+ex;
  if(/^a whole number/.test(m))return `Type one whole number${sp.lo!=null&&sp.hi!=null?` from ${sp.lo} to ${sp.hi}`:''}.`+ex;
  if(/^at (most|least) \d+ numbers/.test(m))return 'Use '+m+'.';
  if(/^at (most|least) \d+ characters/.test(m))return 'Keep it to '+m+'.';
  if(/^at (most|least) -?\d/.test(m))return 'Use a number '+m+'.';
  if(/^every number/.test(m))return m.charAt(0).toUpperCase()+m.slice(1)+'.';
  if(/^pick one/.test(m))return 'Pick one of the options in the list.';
  if(/^write each edge/.test(m))return 'Write each edge as “A-B 4” and separate edges with commas; the weight is optional.';
  return m.charAt(0).toUpperCase()+m.slice(1)+(/[.!?]$/.test(m)?'':'.');
}
// extra per-field checks for text inputs whose rules the parser cannot know (same rules the algorithm applies; results are untouched)
const LABNAMES={nodes:'names',keys:'names',remove:'member'};
const LABRULE={'consistent-hash-vnodes':LABNAMES,'rendezvous-hashing':LABNAMES};
function labRuleErr(id,raw){
  const R=LABRULE[id],out={};if(!R)return out;
  const tk=v=>String(v==null?'':v).trim().split(/\s+/).filter(Boolean);
  Object.entries(R).forEach(([k,rule])=>{const t=tk(raw[k]);
    if(rule==='names'){const bad=t.find(x=>!/^[A-Za-z0-9]+$/.test(x)),dup=t.find((x,i)=>t.indexOf(x)!==i);
      if(!t.length)out[k]='Type at least one name, separated by spaces, for example: A B C.';
      else if(bad)out[k]=`“${bad}” is not a valid name: use letters and digits only, separated by spaces (not commas), for example: A B C.`;
      else if(dup)out[k]=`“${dup}” appears twice; each name must be unique.`}
    if(rule==='member'&&t.length){const nodes=tk(raw.nodes);
      if(t.length>1)out[k]='Name one node to remove, or leave this blank.';
      else if(nodes.length&&!nodes.includes(t[0]))out[k]=`“${t[0]}” is not in the node list (${nodes.join(' ')}).`;
      else if(nodes.length===1)out[k]='Removing the only node leaves no node to own the keys. Add another node or leave this blank.'}});
  return out;
}
function labFieldErr(key,msg){
  const el=$('#li-'+key),er=$('#le-'+key);if(!el||!er)return;
  er.textContent=msg;er.hidden=!msg;if(msg)el.setAttribute('aria-invalid','true');else el.removeAttribute('aria-invalid');
}
function labShell(){
  const a=LAB.a,d=DOM[a.domain],n=NODE[a.skill],cx=a.complexity||[];
  const fk=a.domain+'|'+a.family,sib=(ALGIX||[]).filter(r=>r[2]+'|'+r[4]===fk);
  const inputs=(a.inputs||[]).map(sp=>{const v=LAB.raw[sp.key];const id='li-'+sp.key,h=labHint(sp),desc=`${h?'lh-'+sp.key+' ':''}le-${sp.key}`;
    const ph=(sp.type==='edges'||sp.type==='numbers')&&sp.default?` placeholder="${esc('e.g. '+sp.default)}"`:'';
    return `<div class="lab-field"><label for="${id}">${esc(sp.label)}</label>`+(sp.type==='choice'?`<select id="${id}" name="${sp.key}" aria-describedby="${desc}">${sp.options.map(o=>`<option value="${esc(o[0])}" ${String(v)===o[0]?'selected':''}>${esc(o[1])}</option>`).join('')}</select>`:sp.type==='edges'?`<textarea id="${id}" name="${sp.key}" rows="2" spellcheck="false" aria-describedby="${desc}"${ph}>${esc(v)}</textarea>`:`<input id="${id}" name="${sp.key}" value="${esc(v)}" spellcheck="false" autocomplete="off" aria-describedby="${desc}"${ph} ${sp.type==='int'?'inputmode="numeric"':''}>`)+(h?`<small class="lab-hint" id="lh-${sp.key}">${esc(h)}</small>`:'')+`<span class="lab-ferr" id="le-${sp.key}" hidden></span></div>`}).join('');
  $('#labPlayer').innerHTML=`<div class="lab-head" style="--dc:${d?d.color:'#888'}">
  <div class="lab-crumbs"><a href="#lab" class="btn ghost sm">← All algorithms</a>${n?`<a class="btn ghost sm" href="#skill-${slugOf(a.skill)}">Chapter: ${esc(n.s)}</a>`:''}</div>
  <p class="kicker"><button type="button" class="lab-famlink" data-labfam="${esc(fk)}" title="Show this family in the list">${esc(a.family)}</button> · ${esc(d?LABDN(a.domain):a.domain)} · ${LVNAME[labLevels()[a.id]||2]}</p>
  <h2 id="labTitle" tabindex="-1">${esc(a.name)}</h2>
  <div class="lab-facts">${cx.filter(([k,v])=>String(k).length+String(v).length<=30).slice(0,2).map(([k,v])=>`<span><b>${esc(k)}</b> ${esc(v)}</span>`).join('')}<button type="button" class="lab-jump" data-lc="how">Complexity ↓</button><button type="button" class="lab-jump" data-lc="input">Your input ↓</button></div>
</div>
<div class="lab-grid">
  <div class="lab-main sheet">
    <div class="lab-stage" id="labStage" tabindex="0" aria-label="Algorithm state. Left and right arrow keys step; space plays."></div>
    <p class="lab-note" id="labNote" aria-live="polite"></p>
    <div class="lab-codewin${LAB.codeAll?' all':''}" id="labCodeWin"><div class="lab-codehd"><h3 id="labCodeH">Pseudocode</h3><button type="button" class="lab-jump" id="labCodeAll" data-lc="code" aria-expanded="${LAB.codeAll}" aria-controls="labCode">${LAB.codeAll?'Show less':`Show all ${a.code.length} lines`}</button></div><ol class="lab-code" id="labCode" aria-labelledby="labCodeH" tabindex="-1">${a.code.map(l=>{const m=/^\s*/.exec(l)[0].length;return `<li style="--ind:${m}ch"><code>${esc(l.trim())}</code></li>`}).join('')}</ol></div>
    <div class="lab-ctl" role="group" aria-label="Playback">
      <div class="lab-btns"><button type="button" class="ib" data-lc="first" aria-label="First step">⏮</button><button type="button" class="ib" data-lc="prev" aria-label="Previous step">◀</button><button type="button" class="btn sm lab-play" data-lc="play" id="labPlay">▶ Play</button><button type="button" class="ib" data-lc="next" aria-label="Next step">▶</button><button type="button" class="ib" data-lc="last" aria-label="Last step">⏭</button>
      <select id="labSpeed" aria-label="Speed">${[0.5,1,2,4].map(s=>`<option value="${s}"${LAB.speed===s?' selected':''}>${s}×</option>`).join('')}</select></div>
      <div class="lab-scrubrow"><input type="range" id="labScrub" min="0" max="0" value="0" aria-label="Step"><span id="labPos" class="lab-pos"></span></div>
    </div>
    <p class="lab-next" id="labNext" hidden></p>
  </div>
  <div class="lab-side">
    <div class="sheet" id="labInput"><h3>Try your own input</h3><form id="labForm" class="lab-form" novalidate>${inputs}<p class="lab-err" id="labErr" role="alert"></p><p class="lab-why" id="labWhy" role="status"></p><div class="lab-acts"><button class="btn sm" type="submit">Run it</button><button class="btn ghost sm" type="button" data-lc="default">Default input</button><button class="btn ghost sm" type="button" data-lc="undo" id="labUndo" hidden>Undo preset</button></div></form>
      ${(a.presets||[]).length?`<p class="lab-sub">Or load an interesting case:</p><div class="lab-pre">${a.presets.map((p,i)=>`<button type="button" class="pill" data-lp="${i}">${esc(p.label)}</button>`).join('')}</div>`:''}</div>
    <div class="sheet" id="labHow">${artImg(famArt(a.family),'famcover')}<h3>How it works &amp; complexity</h3><p>${esc(a.summary)}</p><dl class="lab-cx">${cx.map(([k,v])=>`<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join('')}</dl></div>
    ${sib.length>1?`<div class="sheet"><h3>More in ${esc(a.family)}</h3><ol class="lab-sibs">${sib.map(r=>`<li>${r[0]===a.id?`<b aria-current="page">${esc(r[1])}</b>`:`<a href="#${labSlug(r[0])}">${esc(r[1])}</a>`}${S.lab[r[0]]?' <i aria-label="watched">✓</i>':''}</li>`).join('')}</ol></div>`:''}
  </div>
</div>`;
  setTimeout(()=>{const h=$('#labTitle');h&&h.focus({preventScroll:true})},30);
}
// what to study after this one: the next step of its Start-here track, else the next in its family
function labUpNext(){
  const a=LAB.a;if(!a)return null;
  const t=LABSTART[a.domain]||[],i=t.indexOf(a.id);
  if(i>=0&&i<t.length-1)return [ALGIX.find(r=>r[0]===t[i+1]),'Next in the '+LABDN(a.domain)+' track'];
  const sib=ALGIX.filter(r=>r[2]===a.domain&&r[4]===a.family),j=sib.findIndex(r=>r[0]===a.id);
  if(j>=0&&j<sib.length-1)return [sib[j+1],'Next in '+a.family];
  return null;
}
function labRun(fromUser,msg){
  const a=LAB.a;labStop();
  const errs={},inp={};
  (a.inputs||[]).forEach(sp=>{try{inp[sp.key]=NXALGO.parseValue(sp,LAB.raw[sp.key]!=null?LAB.raw[sp.key]:sp.default)}catch(e){errs[sp.key]=labFriendly(sp,e)}});
  if(!msg)Object.entries(labRuleErr(a.id,LAB.raw)).forEach(([k,m])=>{if(!errs[k])errs[k]=m}); // presets may show a refused input on purpose
  (a.inputs||[]).forEach(sp=>{const el=$('#li-'+sp.key);if(el)el.value=LAB.raw[sp.key]??'';labFieldErr(sp.key,errs[sp.key]||'')});
  const bad=Object.keys(errs);LAB.why='';
  if(bad.length){LAB.err=`Check ${bad.length===1?'this field':'these fields'}: ${bad.map(k=>(a.inputs.find(s=>s.key===k)||{}).label).join(', ')}. The picture still shows your last good input.`}
  else{try{const r=NXALGO.run(a,inp);LAB.frames=r.frames;LAB.result=r.result;LAB.i=0;LAB.err='';
      // a run that stops at once with no answer is the algorithm refusing the input: say why, next to the form
      if(r.result===null&&r.frames.length<=3)LAB.why='This input has no answer. '+(r.frames[0]&&r.frames[0].note||'');
    }catch(e){LAB.err='This input could not run: '+String(e.message||e)}}
  if(!LAB.frames.length)LAB.frames=[{line:-1,note:'Fix the input to run the algorithm.',rows:[{cells:[]}]}];
  const er=$('#labErr');if(er)er.textContent=LAB.err;
  const wy=$('#labWhy');if(wy)wy.textContent=LAB.why||(LAB.err?'':msg||'');
  const un=$('#labUndo');if(un)un.hidden=!LAB.undo;
  if(bad.length){const f=$('#li-'+bad[0]);f&&f.focus()}
  const sc=$('#labScrub');if(sc){sc.max=String(Math.max(0,LAB.frames.length-1))}
  LAB.sh=1e9;const st=$('#labStage');if(st)st.scrollTop=0;
  labMeasure();labDraw();if(fromUser&&!LAB.err&&!LAB.why)labPlay();
}
// reserve the tallest picture and the longest note once per run, so the controls never jump while stepping
const labW=st=>Math.max(240,st.clientWidth-28);
function labMeasure(){
  const st=$('#labStage'),note=$('#labNote');if(!st||!LAB.a)return;
  const fr=LAB.frames,w=labW(st),htm=fr.map(f=>{try{return NXALGO.renderFrame(LAB.a,f,w)}catch(e){return ''}});
  let pick=fr.map((_,i)=>i);
  if(pick.length>90){const big=pick.slice().sort((x,y)=>htm[y].length-htm[x].length).slice(0,50),step=(fr.length-1)/39;pick=[...new Set(big.concat(Array.from({length:40},(_,k)=>Math.round(k*step))))]}
  const box=document.createElement('div');box.className='lab-stage lab-measure';box.setAttribute('aria-hidden','true');box.style.width=st.clientWidth+'px';
  box.innerHTML=pick.map(i=>`<div class="lab-mf">${htm[i]}</div>`).join('');st.parentNode.appendChild(box);
  let mx=0;for(const c of box.children)mx=Math.max(mx,c.offsetHeight);
  const notes=[...new Set(fr.map(f=>f.note))].sort((x,y)=>y.length-x.length).slice(0,6);
  box.className='lab-measure';box.style.width=(note?note.offsetWidth:st.clientWidth)+'px';box.innerHTML=notes.map(n=>`<p class="lab-note">${esc(n)}</p>`).join('');
  let nh=0;for(const c of box.children)nh=Math.max(nh,c.offsetHeight);
  box.remove();
  const short=innerHeight<720;nh=Math.min(nh,short?92:170); // a rare longer note may still grow the box
  st.style.setProperty('--stage-h',Math.ceil(mx+20)+'px');if(note&&nh)note.style.minHeight=Math.ceil(nh)+'px';
  // cap the picture so picture, note, lit line and controls share one screen; a taller picture scrolls inside and follows the action
  const wide=matchMedia('(min-width:1000px)').matches,cw=$('#labCodeWin'),ctl=document.querySelector('.lab-ctl');
  const rest=wide?72+(ctl?ctl.offsetHeight:60)+92+30:72+(nh||60)+(ctl?ctl.offsetHeight:100)+92+40+(cw?Math.min(cw.offsetHeight,130):0);
  st.style.setProperty('--stage-cap',Math.max(wide?260:short?150:180,innerHeight-rest)+'px');
  LAB.mw=st.clientWidth;
}
// keep wide pictures honest: edge fade and "scroll →" when more is off to the side
function labCue(sc){const sw=sc.parentNode;if(!sw)return;const more=sc.scrollWidth-sc.clientWidth>2;sw.classList.toggle('r',more&&sc.scrollLeft+sc.clientWidth<sc.scrollWidth-2);sw.classList.toggle('l',more&&sc.scrollLeft>2)}
const LABPRI=['current','active','write','swap','compare','pivot','frontier','found','hit','miss'];
function labActive(root){const hs=[...root.querySelectorAll('.hl')];if(!hs.length)return null;for(const k of LABPRI){const h=hs.filter(x=>x.dataset&&x.dataset.k===k);if(h.length)return h[h.length-1]}return hs[hs.length-1]}
function labDraw(){
  const a=LAB.a,fr=LAB.frames[LAB.i];if(!a||!fr)return;
  const st=$('#labStage');if(!st)return;
  if(LAB.mw!==st.clientWidth)labMeasure();
  const keep=[...st.querySelectorAll('.al-scroll')].map(x=>x.scrollLeft);
  try{st.innerHTML=NXALGO.renderFrame(a,fr,labW(st))}catch(e){st.innerHTML='<p class="empty">This step could not be drawn.</p>'}
  const sr=st.getBoundingClientRect();
  st.querySelectorAll('.al-scroll').forEach((sc,k)=>{
    sc.scrollLeft=keep[k]||0;
    const h=labActive(sc);
    if(h&&sc.scrollWidth>sc.clientWidth+2){const cr=sc.getBoundingClientRect(),r=h.getBoundingClientRect(),stick=sc.querySelector('.al-tab tbody tr>:first-child,.al-rl'),sw=stick&&stick!==h?stick.getBoundingClientRect().width:0;
      if(r.left<cr.left+sw||r.right>cr.right){const x=r.left-cr.left+sc.scrollLeft;sc.scrollLeft=Math.max(0,x-sw-Math.max(0,(cr.width-sw-r.width)/2))}}
    labCue(sc);
  });
  if(st.scrollHeight>st.clientHeight+2){const h=labActive(st);
    if(h){const r=h.getBoundingClientRect();if(r.top<sr.top||r.bottom>sr.bottom)st.scrollTop+=r.top-sr.top-(sr.height-r.height)/2}
    else if(st.scrollHeight>(LAB.sh||0)+2)st.scrollTop=st.scrollHeight; // nothing lit and the picture grew (a new table row): show the newest part
  }
  LAB.sh=st.scrollHeight;
  $('#labNote').textContent=fr.note;
  const lis=document.querySelectorAll('#labCode li');lis.forEach((li,k)=>{li.classList.toggle('on',k===fr.line);if(k===fr.line)li.setAttribute('aria-current','step');else li.removeAttribute('aria-current')});
  // the 3-line pseudocode window follows the lit line
  const ol=$('#labCode'),on=lis[fr.line];if(ol&&on&&ol.scrollHeight>ol.clientHeight+2)ol.scrollTop=Math.max(0,on.offsetHeight>=ol.clientHeight?on.offsetTop-2:on.offsetTop-(ol.clientHeight-on.offsetHeight)/2);
  $('#labScrub').value=String(LAB.i);$('#labPos').textContent=`${LAB.i+1} / ${LAB.frames.length}`;
  $('#labPlay').textContent=LAB.timer?'⏸ Pause':LAB.i>=LAB.frames.length-1?'↺ Replay':'▶ Play';
  const end=LAB.i>=LAB.frames.length-1&&LAB.frames.length>2&&!LAB.err;
  if(end&&!S.lab[LAB.id]){S.lab[LAB.id]=1;S.xp+=10;save();renderHud&&renderHud()}
  const nx=$('#labNext');if(nx){const up=end&&!LAB.timer?labUpNext():null;nx.hidden=!end||!!LAB.timer;
    if(!nx.hidden)nx.innerHTML=`<b>Done.</b> ${up&&up[0]?`${esc(up[1])}: <a href="#${labSlug(up[0][0])}">${esc(up[0][1])} →</a>`:`<a href="#lab">Pick another algorithm →</a>`}`}
}
// on the first step or play (not on open, so the title is read first), bring the stage up under the top bar
function labFit(){
  const v=$('#v-lab'),st=$('#labStage'),ctl=document.querySelector('.lab-ctl');if(!v||!st||!ctl)return;
  const top=st.getBoundingClientRect().top,need=Math.max(...['#labStage','#labNote','#labCodeWin'].map(q=>{const e=$(q);return e?e.getBoundingClientRect().bottom:0})),lim=ctl.getBoundingClientRect().top;
  if(top>76&&need>lim-4)v.scrollTo({top:v.scrollTop+top-70,behavior:REDUCED?'auto':'smooth'});
}
function labStop(){if(LAB.timer){clearInterval(LAB.timer);LAB.timer=0}}
function labPlay(){
  labStop();if(LAB.i>=LAB.frames.length-1)LAB.i=0;
  LAB.timer=setInterval(()=>{if(LAB.i>=LAB.frames.length-1){labStop();labDraw();return}LAB.i++;labDraw()},Math.round((REDUCED?1400:900)/LAB.speed));labDraw();
}
function labCtl(k){
  if(!LAB.a)return;
  if(k==='play'){labFit();if(LAB.timer){labStop();labDraw()}else labPlay();return}
  if(k==='how'||k==='input'){const el=$(k==='how'?'#labHow':'#labInput');if(el){el.scrollIntoView({behavior:REDUCED?'auto':'smooth',block:'start'});const f=k==='input'?el.querySelector('input,textarea,select'):null;f&&setTimeout(()=>f.focus({preventScroll:true}),REDUCED?0:400)}return}
  if(k==='code'){LAB.codeAll=!LAB.codeAll;const w=$('#labCodeWin'),b=$('#labCodeAll');w.classList.toggle('all',LAB.codeAll);b.setAttribute('aria-expanded',String(LAB.codeAll));b.textContent=LAB.codeAll?'Show less':`Show all ${LAB.a.code.length} lines`;labDraw();return}
  if(k==='default'){LAB.undo=null;LAB.raw=NXALGO.defaults(LAB.a);labRun(false,'Back to the default input.');return}
  if(k==='undo'){if(LAB.undo){LAB.raw=LAB.undo.raw;LAB.undo=null;labRun(false,'Your input is back.')}return}
  labStop();labFit();
  if(k==='next')LAB.i=Math.min(LAB.frames.length-1,LAB.i+1);
  if(k==='prev')LAB.i=Math.max(0,LAB.i-1);
  if(k==='first')LAB.i=0;
  if(k==='last')LAB.i=LAB.frames.length-1;
  labDraw();
}
{let rt=0;addEventListener('resize',()=>{clearTimeout(rt);rt=setTimeout(()=>{if(ROUTE==='lab'&&LAB.a&&!$('#labPlayer').hidden)labDraw()},120)})}

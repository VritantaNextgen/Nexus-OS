/* Blueprint Board (island swe, System Design Studio). The learner builds a case study's architecture on a
   paper board: place parts (load balancer, service, cache, database, queue, stream, blob store, CDN …),
   link them caller -> callee, set instances and options (database type, idempotency keys). A rubric of the
   case's requirements is checked live with specific feedback. "Run traffic" routes the case's request
   flows through the design (shortest path along the links; a cache beside a service absorbs read hits; a
   CDN absorbs most media reads; replicas share database reads), compares each part's load with its
   capacity and lights up weak spots. Three load tests per case. The cases embed compact rubrics because a
   sim reads no data files; case ids match the Studio's case studies. Engine: pure, plain JSON. */
(function (root) {
  'use strict';
  const ID = 'blueprint-board';
  const clone = (s) => JSON.parse(JSON.stringify(s));
  const COLS = 6, ROWS = 4, RUNS = 3;
  /* part kinds: label, cost per instance, capacity per instance (requests/s), latency (ms) */
  const K = {
    client: { n: 'Users', c: 0, cap: 1e9, ms: 0 }, mobile: { n: 'Drivers', c: 0, cap: 1e9, ms: 0 }, external: { n: 'External', c: 0, cap: 1e5, ms: 150 },
    dns: { n: 'DNS', c: 0, cap: 1e7, ms: 1 }, cdn: { n: 'CDN', c: 2, cap: 1e7, ms: 20 }, lb: { n: 'Load bal.', c: 1, cap: 2e5, ms: 1 },
    gateway: { n: 'Gateway', c: 1, cap: 1e5, ms: 2 }, service: { n: 'Service', c: 2, cap: 5e4, ms: 10 }, worker: { n: 'Worker', c: 2, cap: 2e4, ms: 50 },
    cache: { n: 'Cache', c: 2, cap: 1.5e5, ms: 1 }, db: { n: 'Database', c: 3, cap: 1e4, ms: 10 }, replica: { n: 'Replica', c: 2, cap: 1e4, ms: 10 },
    shard: { n: 'Shard', c: 3, cap: 1e4, ms: 10 }, queue: { n: 'Queue', c: 1, cap: 2e5, ms: 5 }, stream: { n: 'Stream', c: 2, cap: 1e6, ms: 5 },
    blob: { n: 'Blob store', c: 1, cap: 5e4, ms: 40 }, search: { n: 'Search', c: 2, cap: 1e4, ms: 30 }, monitor: { n: 'Monitor', c: 1, cap: 1e7, ms: 0 },
  };
  const FIXED = ['client', 'mobile', 'external'];
  const DBT = ['relational', 'key-value', 'wide-column', 'document'];
  /* Rubric checks: via (every path from A to B passes one of V), edge, noedge, path (A -> … -> B through kinds
     in order), aside (a service links both a cache and a database), count (instances), opt (a node's option),
     repl (a database feeds a replica), pubsub (a stream fed by and feeding gateways or services). */
  const CASES = [
    { id: 'url-shortener', title: 'URL shortener', budget: 14, fixed: [['client', 0, 1]],
      kinds: ['dns', 'lb', 'gateway', 'service', 'cache', 'db', 'replica', 'queue', 'cdn', 'monitor'],
      brief: 'Turn long links into short codes and redirect 30,000 times a second; creating links is rare (300 a second).',
      flows: [{ name: 'Redirect', from: 'client', to: 'db', rps: 30000, hit: 0.9 }, { name: 'Create a link', from: 'client', to: 'db', rps: 300 }],
      rubric: [
        { t: 'via', a: 'client', b: 'service', v: ['lb', 'gateway'], text: 'Users reach the app servers through a load balancer', hint: 'Put a load balancer between Users and the service so several servers can sit behind one address.' },
        { t: 'count', k: 'service', min: 2, text: 'At least two app server instances, so one can fail', hint: 'Select the service and give it 2 instances.' },
        { t: 'path', p: ['client', 'db'], text: 'Short codes are stored in a database', hint: 'Link the service to a database so links survive restarts.' },
        { t: 'aside', text: 'Reads must not hit the database on a cache hit', hint: 'Link the service to a cache as well as the database (cache-aside): read the cache first, the database only on a miss.' },
        { t: 'noedge', a: 'client', b: 'db', text: 'Users never talk to the database directly', hint: 'Remove the link from Users to the database; only services may query it.' },
      ] },
    { id: 'chat-system', title: 'Chat and messaging', budget: 22, ext: 'Push service', fixed: [['client', 0, 1], ['external', 5, 3]],
      kinds: ['lb', 'gateway', 'service', 'stream', 'queue', 'worker', 'db', 'cache', 'blob'],
      brief: 'One-to-one and group chat for 50 million users: 20,000 messages a second, delivered live, stored, and pushed to phones that are offline.',
      flows: [{ name: 'Send a message', from: 'client', to: 'db', rps: 20000 }, { name: 'Live delivery', from: 'service', to: 'stream', rps: 20000 }, { name: 'Offline push', from: 'service', to: 'external', rps: 2000 }],
      rubric: [
        { t: 'edge', a: 'client', b: 'gateway', text: 'Clients keep a WebSocket open to a chat gateway', hint: 'Link Users straight to a gateway: it holds the long-lived connections.' },
        { t: 'count', k: 'gateway', min: 2, text: 'Two or more gateway instances share the connections', hint: 'Select the gateway and give it 2 instances.' },
        { t: 'pubsub', text: 'Messages cross gateways through a pub/sub stream', hint: 'Users of one chat sit on different gateways: link the chat service to a stream, and the stream back to the gateway.' },
        { t: 'path', p: ['client', 'db'], text: 'Every message is stored before it is acknowledged', hint: 'Link the chat service to a database.' },
        { t: 'opt', k: 'db', key: 't', val: 'wide-column', text: 'History sits in a wide-column store, partitioned by conversation and sorted by time', hint: 'Select the database and choose wide-column: huge append-heavy history, read newest first.' },
        { t: 'path', p: ['service', 'queue', 'worker', 'external'], text: 'Offline users get a push via a queue and a worker', hint: 'Chain service → queue → worker → External (the push service), so a slow push never blocks a chat.' },
      ] },
    { id: 'news-feed', title: 'Social news feed', budget: 22, fixed: [['client', 0, 1]],
      kinds: ['lb', 'service', 'cache', 'db', 'replica', 'queue', 'worker', 'blob', 'cdn', 'search'],
      brief: 'Users post 2,000 times a second and read their feed 50,000 times a second. Each post must reach about 50 followers\' feeds.',
      flows: [{ name: 'Read feed', from: 'client', to: 'cache', rps: 50000 }, { name: 'Post', from: 'client', to: 'db', rps: 2000 }, { name: 'Fan-out to feeds', from: 'worker', to: 'cache', rps: 100000 }, { name: 'Photos', from: 'client', to: 'blob', rps: 40000, cdn: 0.95, via: 'cdn' }],
      rubric: [
        { t: 'via', a: 'client', b: 'service', v: ['lb', 'gateway'], text: 'Users reach the services through a load balancer', hint: 'Add a load balancer in front of the services.' },
        { t: 'path', p: ['client', 'db'], text: 'Posts are saved in a database', hint: 'Link the service to a database.' },
        { t: 'path', p: ['service', 'queue', 'worker', 'cache'], text: 'Fan-out happens asynchronously', hint: 'The post request should only enqueue the work: chain service → queue → worker → feed cache.' },
        { t: 'path', p: ['service', 'cache'], text: 'Feed reads come from a precomputed feed cache', hint: 'Link the service to a cache that holds each user\'s ready-made feed.' },
        { t: 'path', p: ['client', 'cdn', 'blob'], text: 'Photos are served by a CDN in front of blob storage', hint: 'Link Users → CDN → blob store; images should not flow through app servers.' },
      ] },
    { id: 'video-streaming', title: 'Video streaming platform', budget: 22, fixed: [['client', 0, 1]],
      kinds: ['dns', 'cdn', 'lb', 'service', 'worker', 'queue', 'db', 'cache', 'blob', 'search'],
      brief: 'Viewers fetch 200,000 video segments a second; creators upload 500 videos a minute, each transcoded into several sizes; titles are searchable.',
      flows: [{ name: 'Watch', from: 'client', to: 'blob', rps: 200000, cdn: 0.95, via: 'cdn' }, { name: 'Upload', from: 'client', to: 'blob', rps: 500, direct: 1 }, { name: 'Transcode', from: 'worker', to: 'blob', rps: 500 }, { name: 'Browse and search', from: 'client', to: 'search', rps: 5000 }],
      rubric: [
        { t: 'edge', a: 'client', b: 'blob', text: 'Uploads go to blob storage, not through app servers', hint: 'Link Users straight to the blob store: the service hands out a presigned upload URL.' },
        { t: 'path', p: ['client', 'cdn', 'blob'], text: 'Video is served from a CDN in front of blob storage', hint: 'Link Users → CDN → blob store so 95% of segments never reach the origin.' },
        { t: 'path', p: ['queue', 'worker', 'blob'], text: 'Transcoding runs on workers fed by a queue', hint: 'Chain service → queue → worker → blob store.' },
        { t: 'path', p: ['client', 'service', 'db'], text: 'Titles and metadata live in a database', hint: 'Link the service to a database.' },
        { t: 'path', p: ['service', 'search'], text: 'Title search uses a search index', hint: 'Link the service to a search index; a database LIKE query will not scale.' },
      ] },
    { id: 'ride-hailing', title: 'Ride hailing with live locations', budget: 24, fixed: [['client', 0, 0], ['mobile', 0, 3]],
      kinds: ['lb', 'gateway', 'service', 'cache', 'db', 'replica', 'stream', 'queue', 'worker', 'search'],
      brief: '400,000 drivers send their location every 4 seconds (100,000 updates a second). Riders ask for nearby drivers; trips are recorded.',
      flows: [{ name: 'Driver locations', from: 'mobile', to: 'cache', rps: 100000 }, { name: 'Find nearby drivers', from: 'client', to: 'cache', rps: 3000 }, { name: 'Book a trip', from: 'client', to: 'db', rps: 1000 }],
      rubric: [
        { t: 'edge', a: 'mobile', b: 'gateway', text: 'Drivers stream locations over a persistent connection to a gateway', hint: 'Link Drivers to a gateway that holds their connections.' },
        { t: 'path', p: ['mobile', 'service', 'cache'], text: 'Live locations live in an in-memory geo index, not the database', hint: 'Route locations to a cache (an in-memory geo index); 100,000 writes a second would bury a database.' },
        { t: 'path', p: ['mobile', 'stream'], text: 'Locations also flow onto a stream for trip tracking', hint: 'Link the location service to a stream so tracking and analytics read them later.' },
        { t: 'opt', k: 'db', key: 't', val: 'relational', text: 'Trips go in a relational database (one driver, one trip, enforced)', hint: 'Select the database and choose relational: matching needs transactions.' },
        { t: 'count', k: 'service', min: 2, text: 'Two or more service instances', hint: 'Select the service and give it 2 instances.' },
      ] },
    { id: 'payment-system', title: 'Payment system', budget: 26, ext: 'Card network', fixed: [['client', 0, 1], ['external', 5, 3]],
      kinds: ['lb', 'gateway', 'service', 'worker', 'queue', 'db', 'replica', 'cache', 'monitor'],
      brief: 'Accept 1,000 payments a second, charge cards through an external card network, and never charge anyone twice.',
      flows: [{ name: 'Pay', from: 'client', to: 'db', rps: 1000 }, { name: 'Charge the card', from: 'service', to: 'external', rps: 1000 }],
      rubric: [
        { t: 'via', a: 'client', b: 'service', v: ['lb', 'gateway'], text: 'Requests enter through a load balancer or gateway', hint: 'Add a load balancer or gateway in front of the payment service.' },
        { t: 'opt', k: 'service', key: 'idem', val: 1, text: 'Payments are idempotent', hint: 'Select the payment service and turn on idempotency keys: a retried request returns the first result instead of charging again.' },
        { t: 'opt', k: 'db', key: 't', val: 'relational', text: 'The ledger is a relational database with ACID transactions', hint: 'Select the database and choose relational.' },
        { t: 'repl', text: 'The ledger has a replica for failover', hint: 'Add a replica and link the database to it.' },
        { t: 'path', p: ['service', 'queue', 'worker', 'external'], text: 'Card network calls go through a queue and workers that retry safely', hint: 'Chain service → queue → worker → External (the card network).' },
        { t: 'edge', a: 'monitor', b: 'service', text: 'A monitor watches the payment service', hint: 'Place a monitor and link it to the service: failed charges must page someone.' },
        { t: 'count', k: 'service', min: 2, text: 'Two or more payment service instances', hint: 'Select the service and give it 2 instances.' },
      ] },
  ];
  const LEVELS = CASES.map((C, i) => ({ title: C.title, case: C.id, goal: `${C.brief} Meet every requirement, then pass a load test (${RUNS} tries, budget ${C.budget}).` }));

  /* ---------- graph helpers ---------- */
  const caseOf = (s) => CASES[s.ci];
  const node = (s, id) => s.nodes.find((x) => x.id === id);
  const ofKind = (s, k) => s.nodes.filter((x) => x.k === k);
  const out = (s, id) => s.edges.filter((e) => e.a === id).map((e) => e.b);
  const hasEdge = (s, a, b) => s.edges.some((e) => e.a === a && e.b === b);
  const cost = (s) => s.nodes.reduce((a, x) => a + K[x.k].c * x.n, 0);
  /** Shortest path (node ids) from any node of kind `fromK` (or the id) to the nearest node of kind `toK`. */
  function bfs(s, starts, toK, avoid) {
    const prev = {}, q = starts.slice(); starts.forEach((x) => { prev[x] = null; });
    while (q.length) {
      const u = q.shift(); const nu = node(s, u);
      if (nu.k === toK && !starts.includes(u)) { const p = []; for (let v = u; v != null; v = prev[v]) p.unshift(v); return p; }
      out(s, u).forEach((v) => { if (!(v in prev) && !(avoid && avoid(node(s, v)))) { prev[v] = u; q.push(v); } });
    }
    return null;
  }
  const pathKinds = (s, kinds) => { // a path through kinds in order
    let cur = ofKind(s, kinds[0]).map((x) => x.id); if (!cur.length) return null;
    let full = [];
    for (let i = 1; i < kinds.length; i++) {
      let best = null;
      cur.forEach((st) => { const p = bfs(s, [st], kinds[i]); if (p && (!best || p.length < best.length)) best = p; });
      if (!best) return null;
      full = full.length ? full.concat(best.slice(1)) : best; cur = [best[best.length - 1]];
    }
    return full;
  };
  function check(s, r) {
    switch (r.t) {
      case 'edge': return s.edges.some((e) => node(s, e.a).k === r.a && node(s, e.b).k === r.b);
      case 'noedge': return !s.edges.some((e) => node(s, e.a).k === r.a && node(s, e.b).k === r.b);
      case 'path': return !!pathKinds(s, r.p);
      case 'via': {
        const st = ofKind(s, r.a).map((x) => x.id);
        if (!st.length || !bfs(s, st, r.b)) return false;
        return !bfs(s, st, r.b, (x) => r.v.includes(x.k)); // no path that avoids every via kind
      }
      case 'aside': return ofKind(s, 'service').some((x) => out(s, x.id).some((b) => node(s, b).k === 'cache') && out(s, x.id).some((b) => node(s, b).k === 'db'));
      case 'count': return ofKind(s, r.k).reduce((a, x) => a + x.n, 0) >= r.min;
      case 'opt': return ofKind(s, r.k).some((x) => x.o[r.key] === r.val && reachable(s, x.id));
      case 'repl': return ofKind(s, 'db').some((x) => out(s, x.id).some((b) => node(s, b).k === 'replica'));
      case 'pubsub': return ofKind(s, 'stream').some((st) => s.edges.some((e) => e.b === st.id && ['gateway', 'service'].includes(node(s, e.a).k)) && out(s, st.id).some((b) => ['gateway', 'service'].includes(node(s, b).k)));
      default: return false;
    }
  }
  function reachable(s, id) { const st = s.nodes.filter((x) => FIXED.includes(x.k) && x.k !== 'external').map((x) => x.id), seen = new Set(st), q = st.slice(); while (q.length) { const u = q.shift(); if (u === id) return true; out(s, u).forEach((v) => { if (!seen.has(v)) { seen.add(v); q.push(v); } }); } return seen.has(id); }
  const rubric = (s) => caseOf(s).rubric.map((r) => check(s, r));

  /** Route every flow; returns loads per node, flow results and weak spots. */
  function traffic(s) {
    const C = caseOf(s), load = {}, flows = [];
    const add = (id, v) => { load[id] = (load[id] || 0) + v; };
    C.flows.forEach((f) => {
      const st = ofKind(s, f.from).map((x) => x.id);
      let p = null;
      if (st.length && f.via) { const a = bfs(s, st, f.via), b = a && bfs(s, [a[a.length - 1]], f.to); p = a && b ? a.concat(b.slice(1)) : null; }
      if (!p && st.length) p = bfs(s, st, f.to, f.direct ? (x) => x.k !== f.to : null);
      if (!p) { flows.push({ name: f.name, ok: 0, why: `no route from ${nm(s, f.from)} to the ${nm(s, f.to).toLowerCase()}` }); return; }
      let amt = f.rps, ms = 0, avail = 1;
      p.forEach((id, i) => {
        const x = node(s, id), k = x.k;
        if (i === 0) return; // the flow starts here; its own work is not the bottleneck being tested
        if (i === p.length - 1 && k === 'db' && f.hit) {
          const prevSvc = node(s, p[i - 1]), cache = prevSvc && out(s, prevSvc.id).map((b) => node(s, b)).find((y) => y.k === 'cache');
          if (cache) { add(cache.id, amt); ms += K.cache.ms; avail *= cache.n > 1 ? 0.99999 : 0.999; amt *= 1 - f.hit; ms += (1 - f.hit) * K.db.ms; }
          else ms += K.db.ms;
        } else ms += K[k].ms;
        if (k === 'db' && f.hit != null) { const reps = out(s, id).map((b) => node(s, b)).filter((y) => y.k === 'replica'); const share = amt / (1 + reps.length); reps.forEach((r) => add(r.id, share)); add(id, share); }
        else add(id, amt);
        avail *= x.n > 1 || (k === 'db' && out(s, id).some((b) => node(s, b).k === 'replica')) || ['cdn', 'dns', 'queue', 'stream', 'blob'].includes(k) ? 0.99999 : 0.999;
        if (k === 'cdn' && f.cdn) amt *= 1 - f.cdn;
      });
      flows.push({ name: f.name, ok: 1, path: p, ms: Math.round(ms), avail });
    });
    const weak = [];
    s.nodes.forEach((x) => { const l = load[x.id] || 0, cap = K[x.k].cap * x.n; if (l > cap) weak.push({ id: x.id, why: `${K[x.k].n} overloaded: ${fmt(l)} a second against ${fmt(cap)}`, x: Math.round((l / cap) * 10) / 10 }); });
    flows.forEach((f) => { if (f.ok) { const over = f.path.filter((id) => weak.some((w) => w.id === id)); if (over.length) { f.ms += 2000; f.slow = 1; } } });
    return { load, flows, weak };
  }
  const nm = (s, k) => (k === 'external' && caseOf(s).ext) || K[k].n;
  const fmt = (v) => (v >= 1e6 ? `${Math.round(v / 1e5) / 10}M` : v >= 1e3 ? `${Math.round(v / 100) / 10}K` : String(Math.round(v)));

  /* ---------- engine ---------- */
  function create({ mode = 'sandbox', level = 0, seed = 7 } = {}) {
    const sb = mode !== 'challenge', li = sb ? 0 : Math.max(0, Math.min(CASES.length - 1, level | 0));
    const s = { mode: sb ? 'sandbox' : 'challenge', level: li, seed, ci: li, nodes: [], edges: [], seq: 0, runs: 0, last: null, won: 0, msg: '' };
    CASES[li].fixed.forEach(([k, x, y]) => s.nodes.push({ id: k, k, x, y, n: 1, o: {}, f: 1 }));
    return s;
  }
  const cellFree = (s, x, y) => x >= 0 && x < COLS && y >= 0 && y < ROWS && !s.nodes.some((q) => q.x === x && q.y === y);
  const done = (s) => s.mode === 'challenge' && (s.won || s.runs >= RUNS);
  function apply(s, a) {
    if (!a || done(s)) return s;
    const C = caseOf(s);
    switch (a.type) {
      case 'place': {
        if (!C.kinds.includes(a.k) || !cellFree(s, a.x, a.y) || cost(s) + K[a.k].c > C.budget || s.nodes.length >= 16) return s;
        const n = clone(s), id = `${a.k}${++n.seq}`;
        n.nodes.push({ id, k: a.k, x: a.x, y: a.y, n: 1, o: a.k === 'db' ? { t: 'relational' } : a.k === 'service' ? { idem: 0 } : {} });
        n.msg = `${K[a.k].n} placed (cost ${K[a.k].c}). Link it with the Link tool: tap the caller, then what it calls.`;
        return n;
      }
      case 'remove': { const x = node(s, a.id); if (!x || x.f) return s; const n = clone(s); n.nodes = n.nodes.filter((q) => q.id !== a.id); n.edges = n.edges.filter((e) => e.a !== a.id && e.b !== a.id); n.msg = `${K[x.k].n} removed with its links.`; return n; }
      case 'link': {
        const A = node(s, a.a), B = node(s, a.b);
        if (!A || !B || A.id === B.id || B.k === 'client' || B.k === 'mobile' || A.k === 'external') return s;
        const n = clone(s);
        if (hasEdge(s, A.id, B.id)) { n.edges = n.edges.filter((e) => !(e.a === A.id && e.b === B.id)); n.msg = `Unlinked ${K[A.k].n} → ${K[B.k].n}.`; return n; }
        if (s.edges.length >= 30) return s;
        n.edges.push({ a: A.id, b: B.id }); n.msg = `${K[A.k].n} now calls ${K[B.k].n}.`; return n;
      }
      case 'inst': { const x = node(s, a.id), v = +a.value; if (!x || x.f || ![1, 2, 3].includes(v) || v === x.n || cost(s) + K[x.k].c * (v - x.n) > C.budget) return s; const n = clone(s); node(n, a.id).n = v; n.msg = `${K[x.k].n}: ${v} instance${v > 1 ? 's' : ''} (cost ${K[x.k].c * v}).`; return n; }
      case 'dbt': { const x = node(s, a.id); if (!x || x.k !== 'db' || !DBT.includes(a.value) || x.o.t === a.value) return s; const n = clone(s); node(n, a.id).o.t = a.value; n.msg = `The database is now ${a.value}.`; return n; }
      case 'idem': { const x = node(s, a.id); if (!x || x.k !== 'service') return s; const n = clone(s), y = node(n, a.id); y.o.idem = y.o.idem ? 0 : 1; n.msg = y.o.idem ? 'Idempotency keys on: the service stores each request key with its result and replays it for a repeat.' : 'Idempotency keys off.'; return n; }
      case 'run': {
        const n = clone(s), R = rubric(n), T = traffic(n), fails = R.filter((x) => !x).length, bad = T.flows.filter((f) => !f.ok).length;
        n.runs++;
        const ok = !fails && !bad && !T.weak.length;
        n.last = { ok: ok ? 1 : 0, fails, weak: T.weak, flows: T.flows.map((f) => ({ name: f.name, ok: f.ok, ms: f.ms || 0, avail: f.avail || 0, slow: f.slow || 0, why: f.why || '' })) };
        if (ok && n.mode === 'challenge') n.won = 1;
        n.msg = ok ? 'Load test passed: every requirement holds and no part is overloaded.' : `Load test ${n.runs}: ${fails ? `${fails} requirement${fails > 1 ? 's' : ''} unmet` : 'requirements met'}${bad ? `, ${bad} flow${bad > 1 ? 's' : ''} with no route` : ''}${T.weak.length ? `, ${T.weak.length} part${T.weak.length > 1 ? 's' : ''} overloaded` : ''}.`;
        return n;
      }
      case 'case': { if (s.mode !== 'sandbox') return s; const i = CASES.findIndex((c) => c.id === a.value); if (i < 0 || i === s.ci) return s; const n = create({ mode: 'sandbox', seed: s.seed }); n.nodes = []; n.ci = i; CASES[i].fixed.forEach(([k, x, y]) => n.nodes.push({ id: k, k, x, y, n: 1, o: {}, f: 1 })); n.msg = `Case: ${CASES[i].title}. ${CASES[i].brief}`; return n; }
      default: return s;
    }
  }
  function actions(s) {
    if (done(s)) return [];
    const C = caseOf(s), A = [{ type: 'run' }];
    const free = []; for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) if (cellFree(s, x, y)) free.push([x, y]);
    C.kinds.forEach((k, i) => { const c = free[i % Math.max(1, free.length)]; if (c && cost(s) + K[k].c <= C.budget && s.nodes.length < 16) A.push({ type: 'place', k, x: c[0], y: c[1] }); });
    s.nodes.forEach((x) => { if (!x.f) { A.push({ type: 'remove', id: x.id }); [1, 2, 3].forEach((v) => { if (v !== x.n && cost(s) + K[x.k].c * (v - x.n) <= C.budget) A.push({ type: 'inst', id: x.id, value: v }); }); } if (x.k === 'db') A.push({ type: 'dbt', id: x.id, value: x.o.t === 'relational' ? 'wide-column' : 'relational' }); if (x.k === 'service') A.push({ type: 'idem', id: x.id }); });
    let links = 0;
    for (const a of s.nodes) for (const b of s.nodes) { if (links >= 24) break; if (a.id !== b.id && b.k !== 'client' && b.k !== 'mobile' && a.k !== 'external') { A.push({ type: 'link', a: a.id, b: b.id }); links++; } }
    if (s.mode === 'sandbox') CASES.forEach((c, i) => { if (i !== s.ci) A.push({ type: 'case', value: c.id }); });
    return A.slice(0, 60);
  }
  function status(s) {
    if (s.mode !== 'challenge') return { phase: 'playing' };
    if (s.won) return { phase: 'won', score: Math.max(20, Math.min(100, 100 - 20 * (s.runs - 1) - Math.max(0, cost(s) - Math.round(caseOf(s).budget * 0.8)) * 3)) };
    if (s.runs >= RUNS) {
      const R = rubric(s), C = caseOf(s), i = R.findIndex((x) => !x), L = s.last || {};
      if (i >= 0) return { phase: 'lost', reason: `“${C.rubric[i].text}” was still unmet after ${RUNS} load tests. ${C.rubric[i].hint}` };
      const nf = (L.flows || []).find((f) => !f.ok);
      if (nf) return { phase: 'lost', reason: `“${nf.name}” had ${nf.why}. Link the parts it needs` };
      const w = (L.weak || [])[0];
      return { phase: 'lost', reason: `${w ? w.why : 'a part was overloaded'}. Add instances, a cache, a CDN or replicas where the load lands` };
    }
    return { phase: 'playing' };
  }
  function invariants(s) {
    const e = [], C = caseOf(s);
    const cells = new Set(); s.nodes.forEach((x) => { const k = x.x + ',' + x.y; if (cells.has(k)) e.push('two parts on one cell'); cells.add(k); if (x.x < 0 || x.x >= COLS || x.y < 0 || x.y >= ROWS) e.push('part off the board'); if (!K[x.k]) e.push('unknown part'); if (!(x.n >= 1 && x.n <= 3)) e.push('bad instance count'); });
    if (new Set(s.nodes.map((x) => x.id)).size !== s.nodes.length) e.push('duplicate part id');
    s.edges.forEach((ed) => { if (!node(s, ed.a) || !node(s, ed.b)) e.push('link to a missing part'); });
    if (new Set(s.edges.map((ed) => ed.a + '>' + ed.b)).size !== s.edges.length) e.push('duplicate link');
    if (cost(s) > C.budget) e.push('over budget');
    C.fixed.forEach(([k]) => { if (!node(s, k)) e.push('a fixed part is missing'); });
    if (s.runs > RUNS && s.mode === 'challenge') e.push('too many load tests');
    return e;
  }
  function telemetry(prev, next, a) {
    const ev = [];
    if (a.type !== 'run' && a.type !== 'case') { const P = rubric(prev), N = rubric(next); if (N.some((x, i) => x && !P[i])) ev.push('requirement_traced'); }
    if (a.type === 'idem' && node(next, a.id) && node(next, a.id).o.idem) ev.push('idempotency_checked');
    if (a.type === 'run' && next.last) {
      if (prev.last && prev.last.weak.length && next.last.weak.length < prev.last.weak.length) ev.push('bottleneck_identified');
      if (next.last.ok) ev.push('endpoint_designed');
    }
    if (a.type !== 'run' && prev.last && prev.last.weak.length) { const before = traffic(prev).weak.length, after = traffic(next).weak.length; if (after < before) ev.push('bottleneck_identified'); }
    return [...new Set(ev)];
  }
  const P = (k, x, y) => ({ type: 'place', k, x, y }), Lk = (a, b) => ({ type: 'link', a, b });
  const engine = {
    id: ID, domain: 'swe', realtime: false, levels: LEVELS, create, actions, apply, status, invariants, telemetry,
    demo: {
      win: { opts: { mode: 'challenge', level: 0 }, actions: [P('lb', 1, 1), P('service', 2, 1), { type: 'inst', id: 'service2', value: 2 }, P('cache', 3, 0), P('db', 3, 2), Lk('client', 'lb1'), Lk('lb1', 'service2'), Lk('service2', 'cache3'), Lk('service2', 'db4'), { type: 'run' }] },
      loss: { opts: { mode: 'challenge', level: 0 }, actions: [P('service', 2, 1), Lk('client', 'service1'), { type: 'run' }, { type: 'run' }, { type: 'run' }] },
    },
  };
  engine._ = { rubric, traffic, cost, CASES, K };
  if (typeof module !== 'undefined' && module.exports) { module.exports = engine; return; }

  /* ================= view ================= */
  const NX = root.NX;
  const f1 = (v) => (Math.round(v * 10) / 10).toString();
  const L = (x, y, t, o = {}) => NX.label(x, y, t, { size: 13, ...o });
  const COL = { client: '#efe2c8', mobile: '#efe2c8', external: '#9a8f84', dns: '#a8794c', cdn: '#3a9e98', lb: '#8e6cc2', gateway: '#8e6cc2', service: '#e88cb0', worker: '#e07a5f', cache: '#f0b43c', db: '#5a7ec8', replica: '#7f9bd6', shard: '#4867a8', queue: '#c9a46c', stream: '#b98a3e', blob: '#6d9e8f', search: '#c94b5f', monitor: '#6d6056' };
  const SHORT = { client: 'Users', mobile: 'Drivers', external: 'External', dns: 'DNS', cdn: 'CDN', lb: 'LB', gateway: 'Gateway', service: 'Service', worker: 'Worker', cache: 'Cache', db: 'DB', replica: 'Replica', shard: 'Shard', queue: 'Queue', stream: 'Stream', blob: 'Blob', search: 'Search', monitor: 'Monitor' };
  const btn = (a, label, o = {}) => `<button type="button" data-a="${a}"${o.p ? ` data-p='${JSON.stringify(o.p)}'` : ''}${o.pressed != null ? ` aria-pressed="${!!o.pressed}"` : ''}${o.off ? ' disabled' : ''}>${NX.esc(label)}</button>`;
  const ubtn = (patch, label, pressed) => `<button type="button" data-ui='${JSON.stringify(patch)}' aria-pressed="${!!pressed}">${NX.esc(label)}</button>`;
  const move = (svg, x, y) => `<g transform="translate(${f1(x)},${f1(y)})">${svg}</g>`;
  const tool = (ctx) => ctx.ui.tool || 'select';
  /** What tapping a node or a cell does, given the current tool. */
  function nodeAttrs(ctx, s, x) {
    const t = tool(ctx), lab = nm(s, x.k);
    if (done(s)) return '';
    if (t === 'link') {
      if (ctx.ui.from && ctx.ui.from !== x.id && node(s, ctx.ui.from)) return `data-a="link" data-p='{"a":"${ctx.ui.from}","b":"${x.id}"}' aria-label="Link ${NX.esc(K[node(s, ctx.ui.from).k].n)} to ${NX.esc(lab)}"`;
      return `data-ui='{"from":${ctx.ui.from === x.id ? 'null' : `"${x.id}"`}}' aria-label="${ctx.ui.from === x.id ? 'Stop linking from' : 'Link from'} ${NX.esc(lab)}"`;
    }
    return `data-ui='{"sel":"${x.id}"}' aria-label="Select ${NX.esc(lab)}"`;
  }
  const cellAttrs = (ctx, s, x, y) => { const t = tool(ctx), C = caseOf(s); return !done(s) && C.kinds.includes(t) && cost(s) + K[t].c <= C.budget && s.nodes.length < 16 ? `data-a="place" data-p='{"k":"${t}","x":${x},"y":${y}}' aria-label="Place ${NX.esc(K[t].n)} here"` : ''; };

  function rubricPanel(s, w) {
    const C = caseOf(s), R = rubric(s), chars = Math.max(24, Math.floor((w - 50) / 7.4));
    const rows = C.rubric.map((r, i) => ({ ok: R[i], lines: NX.wrap(r.text, chars), hint: !R[i] ? NX.wrap(r.hint, chars) : [] }));
    const firstBad = rows.findIndex((r) => !r.ok);
    let h = 46; rows.forEach((r, i) => { h += r.lines.length * 19 + (i === firstBad ? r.hint.length * 18 + 4 : 0) + 8; });
    let g = NX.sheet(0, 0, w, h + 6) + L(14, 27, `Requirements: ${R.filter(Boolean).length} of ${R.length}`, { anchor: 'start', size: 15, weight: 800, halo: false });
    let y = 52;
    rows.forEach((r, i) => {
      g += r.ok ? NX.tick(24, y - 5, 0.55) : NX.crack(24, y - 5, 0.4);
      r.lines.forEach((ln, j) => { g += L(42, y + j * 19, ln, { anchor: 'start', halo: false, weight: 700, fill: r.ok ? 'var(--ink)' : 'var(--ink)' }); });
      y += r.lines.length * 19;
      if (i === firstBad) { r.hint.forEach((ln, j) => { g += L(42, y + j * 18, ln, { anchor: 'start', halo: false, weight: 600, fill: '#a86d00' }); }); y += r.hint.length * 18 + 4; }
      y += 8;
    });
    return { g, h: h + 6 };
  }
  function runPanel(s, w) {
    const C = caseOf(s), Ls = s.last, rows = C.flows.length;
    const h = 56 + rows * 44 + 54;
    let g = NX.sheet(0, 0, w, h) + L(14, 27, Ls ? `Load test ${s.runs} of ${s.mode === 'challenge' ? RUNS : '∞'}` : `Load test: ${s.mode === 'challenge' ? RUNS - s.runs : 'unlimited'} tr${s.mode === 'challenge' && RUNS - s.runs === 1 ? 'y' : 'ies'} left`, { anchor: 'start', size: 15, weight: 800, halo: false });
    C.flows.forEach((f, i) => {
      const r = Ls && Ls.flows[i], y = 58 + i * 44;
      g += L(14, y, `${f.name}: ${fmt(f.rps)}/s`, { anchor: 'start', halo: false, weight: 800 });
      const txt = !r ? 'not run yet' : !r.ok ? r.why : `${r.slow ? 'slow, ' : ''}≈${r.ms} ms · ${(r.avail * 100).toFixed(r.avail > 0.9999 ? 3 : 2)}% up`;
      const lines = NX.wrap(txt, Math.max(24, Math.floor((w - 28) / 7.2))).slice(0, 1);
      g += L(14, y + 19, lines[0], { anchor: 'start', halo: false, weight: 600, fill: !r ? 'var(--mute)' : !r.ok || r.slow ? 'var(--red)' : 'var(--good)' });
    });
    const yb = 58 + rows * 44, wk = Ls ? Ls.weak : [];
    g += L(14, yb + 4, `Budget: ${cost(s)} of ${C.budget}`, { anchor: 'start', halo: false, weight: 800, fill: cost(s) > C.budget * 0.9 ? '#a86d00' : 'var(--ink)' });
    const wtxt = wk.length ? NX.wrap(`Weak spot: ${wk[0].why}`, Math.max(24, Math.floor((w - 28) / 7.2)))[0] : Ls ? (Ls.ok ? 'No weak spots.' : 'No part overloaded.') : 'Run traffic to find weak spots.';
    g += L(14, yb + 26, wtxt, { anchor: 'start', halo: false, weight: 700, fill: wk.length ? 'var(--red)' : 'var(--mute)' });
    return { g, h };
  }
  function edgesSvg(s, pos, r) {
    let g = '';
    s.edges.forEach((e) => {
      const a = pos(node(s, e.a)), b = pos(node(s, e.b)), dx = b[0] - a[0], dy = b[1] - a[1], d = Math.hypot(dx, dy) || 1;
      const two = hasEdge(s, e.b, e.a), off = two ? 6 : 0, nx = (-dy / d) * off, ny = (dx / d) * off;
      g += NX.arrow(a[0] + (dx / d) * r + nx, a[1] + (dy / d) * r + ny, b[0] - (dx / d) * (r * 1.35 + 4) + nx, b[1] - (dy / d) * (r * 1.35 + 4) + ny, { color: 'var(--thread)', width: 2.5, head: 10 });
    });
    return g;
  }
  function wide(ctx, s) {
    const W = ctx.w, pad = 16, CW = 2, GX = COLS * CW, GY = ROWS * CW;
    const sc = Math.min(44, (W - 2 * pad) / (GX + GY)), I = NX.iso(pad + GY * sc, pad + 1.2 * sc, sc), Pp = I.P;
    const weak = new Set(s.last ? s.last.weak.map((x) => x.id) : []);
    let g = I.tile(0, 0, GX, GY, ctx.color, { op: 0.16 });
    for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) { const at = cellAttrs(ctx, s, x, y); g += `<g${at ? ' ' + at : ''}>${I.tile(x * CW + 0.15, y * CW + 0.15, CW - 0.3, CW - 0.3, at ? 'var(--sheet)' : 'var(--tint)', { op: at ? 0.95 : 0.6, stroke: 'var(--line)', sw: 1 })}</g>`; }
    const pos = (x) => Pp(x.x * CW + 1, x.y * CW + 1, 0.35);
    g += edgesSvg(s, pos, sc * 0.75);
    const items = s.nodes.map((x) => {
      const bx = x.x * CW + 0.4, by = x.y * CW + 0.4, sel = ctx.ui.sel === x.id || ctx.ui.from === x.id;
      let blk = '';
      if (weak.has(x.id)) { const c = Pp(x.x * CW + 1, x.y * CW + 1, 0); blk += `<ellipse cx="${f1(c[0])}" cy="${f1(c[1])}" rx="${f1(sc * 1.25)}" ry="${f1(sc * 0.62)}" fill="#c94b5f" opacity=".35"/>`; }
      for (let k = x.n - 1; k >= 1; k--) blk += I.block(bx + k * 0.16, by - k * 0.16, 0, 1.2, 1.2, 0.55, NX.shade(COL[x.k], -0.1));
      blk += I.block(bx, by, 0, 1.2, 1.2, 0.55, COL[x.k], { label: (x.k === 'external' ? nm(s, 'external').split(' ')[0] : SHORT[x.k]) + (x.n > 1 ? ` ×${x.n}` : ''), highlight: sel ? 'var(--ink)' : '' });
      return { d: bx + by, g: `<g ${nodeAttrs(ctx, s, x)}>${blk}</g>` };
    });
    items.sort((a, b) => a.d - b.d).forEach((it) => { g += it.g; });
    const boardH = Math.ceil(pad + 1.2 * sc + ((GX + GY) * sc) / 2 + 16);
    const two = W >= 860, pw = two ? Math.floor((W - 2 * pad - 18) / 2) : W - 2 * pad;
    const A = rubricPanel(s, pw), B = runPanel(s, pw);
    let y = boardH;
    if (two) { g += move(A.g, pad, y) + move(B.g, pad + pw + 18, y); y += Math.max(A.h, B.h); } else { g += move(A.g, pad, y); y += A.h + 14; g += move(B.g, pad, y); y += B.h; }
    return { svg: g, h: y + pad + 6 };
  }
  function narrow(ctx, s) {
    const W = ctx.w, pad = 12, fw = W - 2 * pad, cols = ROWS, rows = COLS, gap = 6, cw = (fw - (cols - 1) * gap) / cols, ch = 58;
    const weak = new Set(s.last ? s.last.weak.map((x) => x.id) : []);
    let g = '';
    const cell = (x, y) => [pad + y * (cw + gap), pad + x * (ch + gap)]; // transposed: board x runs down the phone
    for (let x = 0; x < COLS; x++) for (let y = 0; y < ROWS; y++) { const [cx, cy] = cell(x, y), at = cellAttrs(ctx, s, x, y); g += `<g${at ? ' ' + at : ''}>${NX.sheet(cx, cy, cw, ch, { fill: at ? 'var(--sheet)' : 'var(--tint)', stroke: 'var(--line)', sw: 1, shadow: false, dash: '4 4' })}</g>`; }
    const pos = (x) => { const [cx, cy] = cell(x.x, x.y); return [cx + cw / 2, cy + ch / 2]; };
    s.nodes.forEach((x) => {
      const [cx, cy] = cell(x.x, x.y), sel = ctx.ui.sel === x.id || ctx.ui.from === x.id, fill = COL[x.k], tf = NX.onCol(fill);
      g += `<g ${nodeAttrs(ctx, s, x)}>` + NX.sheet(cx + 3, cy + 6, cw - 6, ch - 12, { fill, stroke: weak.has(x.id) ? '#c8202f' : sel ? 'var(--ink)' : '', sw: 3 }) + L(cx + cw / 2, cy + ch / 2 + 5, (x.k === 'external' ? nm(s, 'external').split(' ')[0] : SHORT[x.k]) + (x.n > 1 ? ` ×${x.n}` : ''), { halo: false, weight: 800, fill: tf }) + '</g>';
    });
    g += edgesSvg(s, pos, 18);
    let y = pad + COLS * (ch + gap) + 8;
    [rubricPanel(s, fw), runPanel(s, fw)].forEach((P2) => { g += move(P2.g, pad, y); y += P2.h + 14; });
    return { svg: g, h: Math.ceil(y + pad - 14) };
  }
  function controls(ctx, s) {
    const C = caseOf(s), t = tool(ctx), sel = ctx.ui.sel && node(s, ctx.ui.sel);
    let c = '';
    if (s.mode === 'sandbox') c += `<h4>Case</h4><select data-a="case" aria-label="Case study">${CASES.map((x) => `<option value="${x.id}"${x === C ? ' selected' : ''}>${NX.esc(x.title)}</option>`).join('')}</select>`;
    c += '<h4>Tool (then tap the board)</h4>' + ubtn({ tool: 'select', from: null }, 'Select', t === 'select') + ubtn({ tool: 'link', from: null }, 'Link: caller, then callee', t === 'link');
    c += '<h4>Place a part (cost)</h4>' + C.kinds.map((k) => ubtn({ tool: k, from: null }, `${K[k].n} (${K[k].c})`, t === k)).join('');
    if (t === 'link') c += `<h4>${ctx.ui.from && node(s, ctx.ui.from) ? `Linking from ${NX.esc(K[node(s, ctx.ui.from).k].n)}: tap what it calls (tap a link's target again to remove it)` : 'Tap the part that makes the call'}</h4>`;
    if (sel && t === 'select') {
      c += `<h4>${NX.esc(K[sel.k].n)}${sel.f ? ' (fixed)' : ''}</h4>`;
      if (!sel.f) c += [1, 2, 3].map((v) => btn('inst', `×${v}`, { p: { id: sel.id, value: v }, pressed: sel.n === v, off: v !== sel.n && cost(s) + K[sel.k].c * (v - sel.n) > C.budget })).join('') + btn('remove', 'Remove', { p: { id: sel.id } });
      if (sel.k === 'db') c += `<select data-a="dbt" data-p='{"id":"${sel.id}"}' aria-label="Database type">${DBT.map((d) => `<option${sel.o.t === d ? ' selected' : ''}>${d}</option>`).join('')}</select>`;
      if (sel.k === 'service') c += btn('idem', 'Idempotency keys', { p: { id: sel.id }, pressed: !!sel.o.idem });
      const outs = s.edges.filter((e) => e.a === sel.id || e.b === sel.id);
      if (outs.length) c += '<h4>Links (tap to remove)</h4>' + outs.map((e) => btn('link', `${K[node(s, e.a).k].n} → ${K[node(s, e.b).k].n}`, { p: { a: e.a, b: e.b } })).join('');
    }
    return '<h4>Test it</h4>' + btn('run', 'Run traffic', { off: done(s) }) + c;
  }
  /* The requirements checklist as steps: the next unmet one shows its hint, and the kit rings the part to pick. */
  function guide(s, ctx) {
    const C = caseOf(s), R = rubric(s), steps = C.rubric.map((r, i) => ({ t: R[i] ? r.text : r.hint, done: !!R[i] }));
    steps.push({ t: done(s) ? 'No load tests left: press Reset to try again.' : 'Every requirement is met: tap "Run traffic" to load-test it.', done: false });
    const k = R.findIndex((x) => !x), r = k >= 0 ? C.rubric[k] : null, t = tool(ctx);
    let next = null;
    if (!r) next = '.nxs-ctl [data-a="run"]';
    else { const want = r.t === 'via' ? r.v[0] : r.t === 'path' ? r.p[r.p.length - 1] : r.t === 'aside' ? 'cache' : r.t === 'repl' ? 'replica' : r.t === 'count' ? null : null;
      if (want && C.kinds.includes(want) && !s.nodes.some((x) => x.k === want) && t !== want) next = `.nxs-ctl [data-ui*='"tool":"${want}"']`; }
    return { steps, next };
  }
  NX.registerSim({
    id: ID, title: 'Blueprint Board', engine,
    howto: {
      tap: 'Pick a part in the panel and tap a cell on the board to place it. Then pick Link: tap the part that makes a call, then the part it calls. Select a part to give it more instances.',
      win: 'Meet every requirement in the checklist (the steps above the controls show the next one), then pass the load test with Run traffic before the tries run out.',
      sandboxWin: 'No score here: pick a case, build it and run traffic as often as you like.',
      terms: [['load balancer', 'spreads calls over several copies of a service'], ['cache-aside', 'the service reads the cache first and the database only on a miss'], ['instance', 'one running copy of a part'], ['replica', 'a read-only copy of a database']],
    },
    sandbox: 'Free play: pick any case, build its architecture, and run traffic as often as you like.',
    view: {
      guide,
      render(ctx, s) {
        const out = ctx.narrow ? narrow(ctx, s) : wide(ctx, s), R = rubric(s), C = caseOf(s);
        const say = s.msg || `${C.brief} Pick a part, tap a cell to place it, then use Link to connect the caller to what it calls.`;
        return { svg: out.svg, h: out.h, controls: controls(ctx, s), say, stats: [
          { label: 'requirements met', value: `${R.filter(Boolean).length} / ${R.length}` },
          { label: 'budget used', value: `${cost(s)} / ${C.budget}` },
          { label: 'load tests used', value: s.mode === 'challenge' ? `${s.runs} / ${RUNS}` : s.runs },
          { label: 'weak spots last test', value: s.last ? s.last.weak.length : '–' },
        ] };
      },
    },
  });
})(typeof window !== 'undefined' ? window : globalThis);

/* Packet Router Tycoon: the networks & hardware island's sim (contract: docs/SIM_CONTRACT.md).
   A paper floor of desks (hosts), switches and routers joined by copper, fibre or Wi-Fi. Each tick every frame moves
   one hop. Switches learn which port each MAC address sits behind and flood what they don't know (only inside the
   port's VLAN); ARP turns a next-hop IP into a MAC; routers match the destination against their connected subnets,
   lower the TTL and wrap the packet in a fresh Ethernet header while the IP header rides through unchanged; every
   link sends a fixed number of frames per tick and tail-drops when its queue is full. Loops between switches are
   blocked the way spanning tree would; a second cable between the same two switches is bundled (link aggregation).
   Engine: pure, plain-JSON state, deterministic (a seeded LCG decides Wi-Fi losses). */
(function (root) {
  'use strict';
  const ID = 'packet-router';
  const W = 9, D = 6, QMAX = 8, ARP_TO = 8, TTL0 = 64, BC = 'ff:ff:ff';
  const MEDIA = {
    copper: { name: 'copper', cap: 1, lat: 1, loss: 0, reach: 10, cost: 5 },
    fibre: { name: 'fibre', cap: 4, lat: 1, loss: 0, reach: 99, cost: 25 },
    wifi: { name: 'Wi-Fi', cap: 1, lat: 2, loss: 0.15, reach: 4, cost: 2, half: true },
  };
  const COST = { switch: 15, router: 30, host: 10 }, PORTS = { host: 1, switch: 8, router: 4 };
  const VLANS = [1, 10, 20], MASKS = [8, 16, 24, 25, 26];

  /* ---- IPv4 arithmetic on plain numbers (no 32-bit sign traps) ---- */
  const ipOk = (v) => /^\d{1,3}(\.\d{1,3}){3}$/.test(v) && v.split('.').every((q) => +q <= 255);
  const ipN = (v) => v.split('.').reduce((a, q) => a * 256 + +q, 0);
  const nIp = (n) => [16777216, 65536, 256, 1].map((k) => Math.floor(n / k) % 256).join('.');
  const size = (p) => 2 ** (32 - p);
  const netOf = (ip, p) => nIp(ipN(ip) - (ipN(ip) % size(p)));
  const bcOf = (ip, p) => nIp(ipN(ip) - (ipN(ip) % size(p)) + size(p) - 1);
  const same = (a, b, p) => Math.floor(ipN(a) / size(p)) === Math.floor(ipN(b) / size(p));
  const edgeIp = (ip, p) => ip === netOf(ip, p) || ip === bcOf(ip, p); // network or broadcast address: never a host
  const cidr = (v) => { const m = /^([\d.]+)\/(\d+)$/.exec(String(v || '')); return m && ipOk(m[1]) && +m[2] >= 8 && +m[2] <= 30 ? { ip: m[1], p: +m[2] } : null; };
  const hex2 = (v) => v.toString(16).padStart(2, '0');

  /* ---- levels ---- */
  const H = (id, x, y, ip, p, gw, team) => ({ id, k: 'host', x, y, ip, p, gw: gw || '', team: team || '' });
  const S = (id, x, y) => ({ id, k: 'switch', x, y }), R = (id, x, y) => ({ id, k: 'router', x, y });
  const F = { fixed: 1 };
  const BURST = [];
  for (let k = 1; k <= 8; k++) for (let i = 1; i <= 3; i++) BURST.push({ at: k, from: 'A' + i, to: 'B' + i });
  const CHATTER = [{ at: 1, from: 'Ana' }, { at: 2, from: 'Ana', to: 'Dev' }, { at: 3, from: 'Eve' }, { at: 4, from: 'Ben' }, { at: 5, from: 'Fin', to: 'Cai' }, { at: 6, from: 'Cai' }, { at: 7, from: 'Dev' }];
  const LEVELS = [
    { title: 'One switch, one LAN', goal: 'Place a switch, cable A, B and C to it, and deliver 2 packets between A and B (3 drops and you lose).', budget: 40, quiz: 'flood', win: 'lan', sends: [['A', 'B'], ['B', 'A']],
      hint: 'Pick Switch and click a tile, then use Copper to cable A, B and C to it. Send a packet, then press Run or Step.',
      dev: [H('A', 0, 3, '10.0.1.10', 24), H('B', 7, 0, '10.0.1.20', 24), H('C', 6, 5, '10.0.1.30', 24)], links: [] },
    { title: 'Two subnets, one router', goal: 'Join 10.0.1.0/24 and 10.0.2.0/24 with a router, fix the mask and gateways, and get a packet across each way.', budget: 40, quiz: 'layer', win: 'route', sends: [['A', 'B'], ['B', 'A']],
      hint: 'A believes it lives in a /16 and nobody has a gateway. Add a router between the switches, give its ports addresses, then fix A\'s mask and both gateways.',
      dev: [H('A', 0, 4, '10.0.1.10', 16), S('SW1', 2, 3), S('SW2', 6, 1), H('B', 8, 0, '10.0.2.20', 24)], links: [['A', 'SW1', 'copper', F], ['B', 'SW2', 'copper', F]] },
    { title: 'Backup burst', goal: 'Three desks stream 24 frames across the uplink at once: deliver at least 22 (90 %) and stay within budget.', budget: 20, quiz: 'wrap', win: 'burst', need: 22, script: BURST, warm: true, pr: 'UDP',
      hint: 'The SW1–SW2 uplink is a single copper cable that sends 1 frame per tick. Pick it to inspect it, then start the burst, or fix it first.',
      dev: [H('A1', 0, 1, '10.0.1.11', 24), H('A2', 0, 3, '10.0.1.12', 24), H('A3', 1, 5, '10.0.1.13', 24), S('SW1', 2, 3), S('SW2', 6, 2), H('B1', 8, 0, '10.0.1.21', 24), H('B2', 8, 2, '10.0.1.22', 24), H('B3', 7, 4, '10.0.1.23', 24)],
      links: [['A1', 'SW1', 'copper', F], ['A2', 'SW1', 'copper', F], ['A3', 'SW1', 'copper', F], ['SW1', 'SW2', 'copper'], ['B1', 'SW2', 'copper', F], ['B2', 'SW2', 'copper', F], ['B3', 'SW2', 'copper', F]] },
    { title: 'Broadcast storm', goal: 'Start the office chatter: no broadcast may cross between Sales and Lab, yet both cross-team messages must arrive.', budget: 40, quiz: 'count', win: 'split', script: CHATTER,
      hint: 'All six desks share one broadcast domain, so every broadcast reaches everyone. Split it (VLANs, or a second switch) so each team keeps its own, then start the chatter.',
      dev: [H('Ana', 0, 1, '10.0.1.11', 24, '10.0.1.1', 'Sales'), H('Ben', 0, 3, '10.0.1.12', 24, '10.0.1.1', 'Sales'), H('Cai', 1, 5, '10.0.1.13', 24, '10.0.1.1', 'Sales'), S('SW1', 4, 3), R('R1', 4, 0),
        H('Dev', 8, 1, '10.0.2.21', 24, '10.0.2.1', 'Lab'), H('Eve', 8, 3, '10.0.2.22', 24, '10.0.2.1', 'Lab'), H('Fin', 7, 5, '10.0.2.23', 24, '10.0.2.1', 'Lab')],
      links: [['Ana', 'SW1', 'copper'], ['Ben', 'SW1', 'copper'], ['Cai', 'SW1', 'copper'], ['Dev', 'SW1', 'copper'], ['Eve', 'SW1', 'copper'], ['Fin', 'SW1', 'copper'], ['R1', 'SW1', 'copper', { ifa: '10.0.1.1/24' }], ['R1', 'SW1', 'copper', { ifa: '10.0.2.1/24' }]] },
  ];
  const SANDBOX = { quiz: 'layer', hint: 'Build anything: place devices, cable them, give them addresses, then pick a host and send. Try a router between the two LANs.',
    dev: [H('A', 0, 2, '10.0.1.10', 24, '10.0.1.1'), H('B', 1, 5, '10.0.1.20', 24, '10.0.1.1'), S('SW1', 2, 3), S('SW2', 6, 2), H('C', 8, 0, '10.0.2.30', 24, '10.0.2.1'), H('D', 8, 4, '10.0.2.40', 24, '10.0.2.1')],
    links: [['A', 'SW1', 'copper'], ['B', 'SW1', 'copper'], ['C', 'SW2', 'copper'], ['D', 'SW2', 'copper']] };
  const QUIZ = {
    flood: { q: 'The switch\'s MAC table starts empty, and A\'s first frame is an ARP broadcast. Where does the switch send it?', opts: ['Only to B', 'Out of every port except the one it came in on', 'Nowhere until it has learned where B is'], ans: 1, hook: 'broadcast_identified',
      why: 'a broadcast, like any destination the switch has not learned, is flooded out of every other port in the VLAN; the switch only learns which port the sender is on.' },
    layer: { q: 'When a packet passes through a router, which addresses does the router rewrite?', opts: ['The MAC addresses (Ethernet header)', 'The IP addresses (IP header)', 'Both'], ans: 0, hook: 'layer_identified',
      why: 'IP addresses name the two ends and ride through unchanged. MAC addresses only name the next hop on one cable, so every router writes new ones and lowers the TTL.' },
    wrap: { q: 'On the wire, in what order are the headers, from the outside in?', opts: ['Ethernet, IP, UDP, data', 'IP, Ethernet, UDP, data', 'UDP, IP, Ethernet, data'], ans: 0, hook: 'encapsulation_ordered',
      why: 'each layer wraps the one above it: the data sits in a UDP segment, that in an IP packet, that in an Ethernet frame. A switch reads only the outer frame.' },
    count: { q: 'If Ana sent one broadcast right now, how many of the other five desks would hear it?', opts: ['0', '1', '2', '3', '4', '5'], ans: -1, hook: 'broadcast_identified', why: '' },
  };

  /* ---- small state helpers ---- */
  const clone = (s) => JSON.parse(JSON.stringify(s));
  const lv = (s) => (s.mode === 'challenge' ? LEVELS[s.level] : SANDBOX);
  const Dv = (s, id) => s.dev.find((d) => d.id === id);
  const Lk = (s, id) => s.links.find((l) => l.id === id);
  const linksOf = (s, id) => s.links.filter((l) => l.a === id || l.b === id);
  const other = (l, id) => (l.a === id ? l.b : l.a);
  const kindOf = (s, id) => (Dv(s, id) || {}).k;
  const trunk = (s, l) => kindOf(s, l.a) === 'switch' && kindOf(s, l.b) === 'switch';
  const carries = (s, l, v) => trunk(s, l) || (l.vlan || 1) === v;
  const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const portIf = (l, r) => (l.a === r ? l.ifa : l.ifb) || '';
  const portMac = (l, r) => (l.a === r ? l.ma : l.mb) || '';
  const pairLink = (s, a, b) => s.links.find((l) => (l.a === a && l.b === b) || (l.a === b && l.b === a));
  const devAt = (s, x, y) => s.dev.find((d) => d.x === x && d.y === y);
  const lcost = (l) => Math.max(0, MEDIA[l.m].cost * l.n - (l.paid || 0));
  const spent = (s) => s.dev.reduce((a, d) => a + (d.fixed ? 0 : COST[d.k]), 0) + s.links.reduce((a, l) => a + lcost(l), 0);
  const dcost = (l, m, k) => Math.max(0, MEDIA[m].cost * k - (l.paid || 0)) - lcost(l);
  const afford = (s, d) => (s.budget != null && spent(s) + d > s.budget ? `needs ${d} credits, ${s.budget - spent(s)} left` : '');
  const ipUsed = (s, ip) => s.dev.some((d) => d.k === 'host' && d.ip === ip) || s.links.some((l) => [l.ifa, l.ifb].some((c) => c && cidr(c).ip === ip));
  const rnd = (n) => { n.rng = (n.rng * 48271) % 2147483647; return n.rng / 2147483647; };
  const say = (n, pri, text) => { if (pri >= n.np) { n.np = pri; n.note = text; } };
  const fx = (n, k, at) => { if (n.fx.length < 24) n.fx.push({ k, ...at }); };
  const flying = (s) => Object.values(s.pk).filter((p) => p.st === 'fly').length;
  const freeIp = (s) => { for (let i = 10; i < 250; i += 10) { const ip = '10.0.1.' + i; if (!ipUsed(s, ip)) return ip; } return ''; };

  function addDev(n, d, fixed) {
    const x = { ...d, fixed: !!fixed };
    if (x.k === 'host') Object.assign(x, { mac: 'a0:00:' + hex2(++n.hm), arp: {}, pend: [], arpq: {} });
    if (x.k === 'router') Object.assign(x, { arp: {}, pend: [], arpq: {} });
    if (x.k === 'switch') x.mac = {};
    n.dev.push(x);
    return x;
  }
  function addLink(n, a, b, m, o = {}) {
    const l = { id: 'L' + ++n.lid, a, b, m, n: 1, vlan: 1, fixed: !!o.fixed, paid: o.paid || 0, q: { ab: [], ba: [] }, fly: [], blk: false };
    if (kindOf(n, a) === 'router') { l.ma = 'c0:00:' + hex2(++n.rm); l.ifa = o.ifa || ''; }
    if (kindOf(n, b) === 'router') { l.mb = 'c0:00:' + hex2(++n.rm); l.ifb = o.ifb || ''; }
    n.links.push(l);
    return l;
  }
  function newDev(n, k, x, y) {
    if (k === 'host') { const id = 'ABCDEFGHIJKMNPQRTUVWXYZ'.split('').find((c) => !Dv(n, c)); return H(id, x, y, freeIp(n), 24); }
    const pre = k === 'switch' ? 'SW' : 'R';
    let i = 1; while (Dv(n, pre + i)) i++;
    return k === 'switch' ? S(pre + i, x, y) : R(pre + i, x, y);
  }
  /** Spanning tree, simplified: walk switch-to-switch cables in the order they were laid; one that would close a loop is blocked. */
  function stpSet(s) {
    const par = {}, out = {}, f = (x) => { while (par[x] && par[x] !== x) x = par[x]; return x; };
    s.links.forEach((l) => { if (!trunk(s, l)) return; const a = f(l.a), b = f(l.b); if (a === b) out[l.id] = 1; else par[a] = b; });
    return out;
  }
  const stp = (n) => { const b = stpSet(n); n.links.forEach((l) => { l.blk = !!b[l.id]; }); };
  /** Where a broadcast sent over `lid` from `from` would land: host ids and router ports ("R1/L7"), respecting VLANs. */
  function reach(s, from, lid) {
    const hit = [], seen = {}, st = [[from, lid, 0]];
    while (st.length) {
      const [src, id, v0] = st.pop(), l = Lk(s, id);
      if (!l || l.blk) continue;
      const to = other(l, src), d = Dv(s, to);
      if (d.k === 'host') { if (!hit.includes(to)) hit.push(to); continue; }
      if (d.k === 'router') { if (!hit.includes(to + '/' + id)) hit.push(to + '/' + id); continue; }
      const v = trunk(s, l) ? v0 || 1 : l.vlan || 1;
      if (seen[to + '|' + v]) continue;
      seen[to + '|' + v] = 1;
      linksOf(s, to).forEach((o) => { if (o.id !== id && !o.blk && carries(s, o, v)) st.push([to, o.id, v]); });
    }
    return hit.filter((k) => k !== from);
  }
  /** Broadcast domains among cabled hosts: {of: {hostId: index}, count}. */
  function domains(s) {
    const of = {}; let count = 0;
    s.dev.forEach((d) => {
      if (d.k !== 'host' || of[d.id] != null) return;
      const l = linksOf(s, d.id)[0];
      if (!l) return;
      const i = count++;
      of[d.id] = i;
      reach(s, d.id, l.id).forEach((k) => { if (kindOf(s, k) === 'host') of[k] = i; });
    });
    return { of, count };
  }
  function ownerOf(s, ip) {
    for (const d of s.dev) if (d.k === 'host' && d.ip === ip) return { key: d.id, name: d.id, linked: linksOf(s, d.id).length > 0, p: d.p };
    for (const l of s.links) for (const r of [l.a, l.b]) { const c = cidr(portIf(l, r)); if (c && c.ip === ip) return { key: r + '/' + l.id, name: `${r}'s port to ${other(l, r)}`, linked: true, p: c.p }; }
    return null;
  }
  function warm(n) { // a running office: switches know every host, hosts know their neighbours' MACs
    n.dev.forEach((sw) => { if (sw.k === 'switch') linksOf(n, sw.id).forEach((l) => reach(n, sw.id, l.id).forEach((k) => { const h = Dv(n, k); if (h && h.k === 'host') sw.mac['1|' + h.mac] = l.id; })); });
    n.dev.forEach((h) => { const l = h.k === 'host' && linksOf(n, h.id)[0]; if (l) reach(n, h.id, l.id).forEach((k) => { const o = Dv(n, k); if (o && o.k === 'host' && same(h.ip, o.ip, h.p)) h.arp[o.ip] = o.mac; }); });
  }
  const hostOk = (s, h) => !!h.gw && same(h.ip, h.gw, h.p) && s.links.some((l) => [l.a, l.b].some((r) => { const c = cidr(portIf(l, r)); return c && c.ip === h.gw && c.p === h.p; }));
  function portOk(s, l, r) {
    const c = cidr(portIf(l, r));
    if (!c) return false;
    const hs = reach(s, r, l.id).map((k) => Dv(s, k)).filter((d) => d && d.k === 'host');
    return hs.length > 0 && hs.every((h) => h.p === c.p && same(h.ip, c.ip, c.p));
  }
  const forget = (n, mac) => n.dev.forEach((d) => { if (d.arp) Object.keys(d.arp).forEach((ip) => { if (d.arp[ip] === mac) delete d.arp[ip]; }); });
  const unlearn = (n, lid) => n.dev.forEach((d) => { if (d.k === 'switch') Object.keys(d.mac).forEach((k) => { if (d.mac[k] === lid) delete d.mac[k]; }); });

  /* ---- frames ---- */
  /** A copy of a frame stops existing. For data the packet is lost once its last copy is gone. */
  function gone(n, f, why, at) {
    if (why && at) fx(n, 'x', at);
    if (f.k !== 'data') return;
    const p = n.pk[f.pk];
    if (!p) return;
    p.copies--;
    if (p.copies === 0 && p.st === 'fly') {
      p.st = 'drop'; p.why = why || `no device accepted the packet for ${p.di}`; p.tt = n.t;
      n.dropped++; n.why = p.why;
      if (!why && at) fx(n, 'x', at);
      say(n, 9, `Dropped: ${p.why}.`);
    }
  }
  function put(n, from, lid, f) {
    const l = Lk(n, lid);
    if (!l) return gone(n, f, `${from}'s cable was unplugged`, { d: from });
    if (l.blk) return gone(n, f, '');
    const dir = l.a === from ? 'ab' : 'ba', q = l.q[dir], M = MEDIA[l.m];
    if (q.length >= QMAX) return gone(n, f, `the ${M.name} link ${l.a}–${l.b} was full: it sends ${M.cap * l.n} frame${M.cap * l.n > 1 ? 's' : ''} per tick and queues ${QMAX}, so the overflow was dropped. Fibre or a second cable adds capacity`, { l: lid, from });
    f.id = ++n.fid;
    q.push(f);
    if (f.k === 'data' && kindOf(n, from) !== 'switch') { const p = n.pk[f.pk]; if (p && p.trail.length < 6) p.trail.push({ by: from, sm: f.sm, dm: f.dm, ttl: f.ttl }); }
  }
  /** Layer 3 hand-off: wrap pkt in an Ethernet frame to next hop nh, or hold it and ARP first. */
  function out3(n, d, lid, pkt, nh) {
    const l = Lk(n, lid);
    if (!l) return gone(n, pkt, `${d.id}'s cable was unplugged`, { d: d.id });
    const src = d.k === 'host' ? d.mac : portMac(l, d.id), mac = d.arp[nh];
    if (mac) return put(n, d.id, lid, { ...pkt, sm: src, dm: mac });
    d.pend.push({ nh, l: lid, f: pkt });
    if (d.arpq[nh] == null) {
      d.arpq[nh] = n.t;
      put(n, d.id, lid, { k: 'arp', sm: src, dm: BC, si: d.k === 'host' ? d.ip : cidr(portIf(l, d.id)).ip, ti: nh, o: d.k === 'host' ? d.id : '' });
      say(n, 3, `${d.id} doesn't know the MAC address for ${nh} yet, so it holds the packet and broadcasts an ARP request: who has ${nh}?`);
    }
  }
  function flush(n, d, ip) {
    const go = d.pend.filter((p) => p.nh === ip);
    delete d.arpq[ip];
    if (!go.length) return;
    d.pend = d.pend.filter((p) => p.nh !== ip);
    go.forEach((p) => out3(n, d, p.l, p.f, ip));
  }
  function arpWhy(n, d, ip, lid) {
    if (!Lk(n, lid)) return `${d.id}'s cable was unplugged`;
    const o = ownerOf(n, ip), isGw = d.k === 'host' && ip === d.gw;
    if (!o) return isGw ? `${d.id}'s gateway ${ip} doesn't exist: no router port has that address` : `nothing on the network has the address ${ip}`;
    if (!o.linked) return `${o.name} (${ip}) has no cable plugged in, so nobody answered ${d.id}'s ARP`;
    if (!reach(n, d.id, lid).includes(o.key)) {
      if (d.k === 'host' && !isGw && d.p < o.p) return `${d.id}'s mask /${d.p} makes ${ip} look local, so ${d.id} ARPed for it directly, but ${o.name} sits behind a router. With /${o.p}, ${d.id} would hand it to its gateway`;
      if (isGw) return `${d.id}'s gateway ${ip} is in a different broadcast domain (another VLAN or LAN), so its ARP never reached the router`;
      return `${d.id} ARPed for ${ip}, but ${o.name} is in a different broadcast domain (another VLAN or LAN), so the broadcast never reached it`;
    }
    return `${d.id}'s ARP for ${ip} got no answer in time: the request or the reply was lost on a full or noisy link`;
  }
  function originate(n, from, to, pr) {
    const h = Dv(n, from), dst = Dv(n, to);
    if (!h || !dst) return;
    const id = ++n.pid;
    n.pk[id] = { id, from, to, si: h.ip, di: dst.ip, pr: pr || 'TCP', st: 'fly', copies: 1, trail: [], t: n.t };
    n.sent++;
    const f = { k: 'data', si: h.ip, di: dst.ip, pk: id, ttl: TTL0, pr: pr || 'TCP', o: from }, l = linksOf(n, from)[0];
    if (!l) return gone(n, f, `${from} has no cable plugged in`, { d: from });
    let nh = dst.ip;
    if (!same(h.ip, dst.ip, h.p)) {
      const net = `${netOf(h.ip, h.p)}/${h.p}`;
      if (!h.gw) return gone(n, f, `${from} has no default gateway, so it can't send to ${dst.ip}, which is outside its subnet ${net}`, { d: from });
      if (!same(h.ip, h.gw, h.p)) return gone(n, f, `${from}'s gateway ${h.gw} is outside its own subnet ${net}, so ${from} can't reach it`, { d: from });
      nh = h.gw;
    }
    out3(n, h, l.id, f, nh);
  }
  function shout(n, from) {
    const h = Dv(n, from), l = h && linksOf(n, from)[0];
    if (!l) return;
    put(n, from, l.id, { k: 'bc', sm: h.mac, dm: BC, si: h.ip, di: bcOf(h.ip, h.p), o: from });
    say(n, 2, `${from} broadcasts to ${bcOf(h.ip, h.p)} (MAC ${BC}): every device in its broadcast domain must read it.`);
  }
  function heard(n, d, f) {
    fx(n, 'hear', { d: d.id });
    const o = Dv(n, f.o);
    if (o && o.team && d.team && o.team !== d.team) {
      n.leaks++;
      n.leakWhy = `${f.o}'s broadcast reached ${d.id} in ${d.team}: both teams share one broadcast domain. Split it with VLANs or a separate switch so broadcasts stay local`;
      fx(n, 'leak', { d: d.id });
      say(n, 8, `Leak: ${n.leakWhy}.`);
    }
  }
  function recv(n, id, lid, f) {
    const d = Dv(n, id), l = Lk(n, lid);
    if (d.k === 'switch') {
      const v = trunk(n, l) ? f.v || 1 : l.vlan || 1, from = other(l, id);
      d.mac[v + '|' + f.sm] = lid;
      const known = f.dm !== BC && d.mac[v + '|' + f.dm], kl = known && Lk(n, known);
      if (kl) {
        if (known === lid) return gone(n, f, '');
        n.once.mac = 1;
        if (!n.warm) n.ev.push('mac_table_learned');
        say(n, 3, `${id} already knows ${f.dm} is behind its port to ${other(kl, id)}, so it sends the frame out of that one port only.`);
        return put(n, id, known, { ...f, v });
      }
      const outs = linksOf(n, id).filter((o) => o.id !== lid && !o.blk && carries(n, o, v));
      say(n, 2, `${id} learned that ${f.sm} is behind its port to ${from}. ${f.dm === BC ? 'It is a broadcast' : `It has no entry for ${f.dm}`}, so it floods the frame out of every other port${v !== 1 ? ` in VLAN ${v}` : ''}.`);
      if (!outs.length) return gone(n, f, '');
      if (f.k === 'data') n.pk[f.pk].copies += outs.length - 1;
      outs.forEach((o) => put(n, id, o.id, { ...f, v }));
      return;
    }
    if (d.k === 'router') {
      const c = cidr(portIf(l, id)), mac = portMac(l, id);
      if (f.k === 'arp') {
        if (c && f.ti === c.ip) {
          d.arp[f.si] = f.sm;
          say(n, 4, `${id} owns ${c.ip} on its port to ${other(l, id)}, so it answers the ARP with that port's MAC, ${mac}.`);
          put(n, id, lid, { k: 'rep', sm: mac, dm: f.sm, si: c.ip });
          flush(n, d, f.si);
        }
        return;
      }
      if (f.k === 'rep') { if (f.dm === mac) { d.arp[f.si] = f.sm; say(n, 4, `${id} learned that ${f.si} is at ${f.sm}, so it sends the packet it was holding with that as the new destination MAC.`); flush(n, d, f.si); } return; }
      if (f.k !== 'data' || f.dm !== mac) return gone(n, f, '');
      let best = null;
      linksOf(n, id).forEach((o) => { const k = cidr(portIf(o, id)); if (k && same(k.ip, f.di, k.p) && (!best || k.p > best.p)) best = { l: o, p: k.p, net: netOf(k.ip, k.p) }; });
      if (!best) return gone(n, f, `${id} has no route to ${f.di}: none of its ports has an address in that subnet`, { d: id });
      if (f.ttl <= 1) return gone(n, f, `the TTL ran out at ${id}`, { d: id });
      n.ev.push('route_lookup_correct');
      say(n, 5, `${id} matched ${f.di} to ${best.net}/${best.p} on its port to ${other(best.l, id)}, lowered the TTL to ${f.ttl - 1} and wraps the packet in a new Ethernet frame from ${portMac(best.l, id)}.`);
      return out3(n, d, best.l.id, { k: 'data', si: f.si, di: f.di, pk: f.pk, ttl: f.ttl - 1, pr: f.pr, o: f.o }, f.di);
    }
    if (f.dm !== BC && f.dm !== d.mac) return gone(n, f, ''); // the network card ignores frames for other MACs
    if (f.dm === BC && f.o !== id) heard(n, d, f);
    if (f.k === 'arp') {
      if (f.ti !== d.ip) return;
      d.arp[f.si] = f.sm;
      say(n, 4, `${id} recognised its own address ${d.ip} in the ARP request and replies straight to ${f.sm}, no broadcast needed.`);
      put(n, id, lid, { k: 'rep', sm: d.mac, dm: f.sm, si: d.ip });
      return flush(n, d, f.si);
    }
    if (f.k === 'rep') { d.arp[f.si] = f.sm; say(n, 4, `${id} learned that ${f.si} is at ${f.sm} and sends the packet it was holding.`); return flush(n, d, f.si); }
    if (f.k !== 'data') return;
    if (f.di !== d.ip) return gone(n, f, '');
    const p = n.pk[f.pk];
    p.copies--;
    if (p.st !== 'fly') return;
    p.st = 'ok'; p.tt = n.t; n.ok++;
    n.okBy[p.from + '>' + p.to] = (n.okBy[p.from + '>' + p.to] || 0) + 1;
    fx(n, 'ok', { d: id });
    n.ev.push('packet_delivered');
    say(n, 6, `${id} received packet #${p.id} from ${p.from}. Its IP addresses (${p.si} → ${p.di}) never changed; ${p.trail.length > 1 ? 'the MAC addresses were rewritten at every router' : 'it never left one LAN, so its MACs stayed the same too'}.`);
  }
  function tick(n, L) {
    n.t++;
    n.links.forEach((l) => { // 1. frames finish crossing their cable
      const due = l.fly.filter((x) => x.at <= n.t);
      if (!due.length) return;
      l.fly = l.fly.filter((x) => x.at > n.t);
      due.forEach((x) => recv(n, x.d === 'ab' ? l.b : l.a, l.id, x.f));
    });
    n.dev.forEach((d) => { // 2. unanswered ARP requests give up
      if (!d.arpq) return;
      Object.keys(d.arpq).forEach((ip) => {
        if (n.t - d.arpq[ip] < ARP_TO) return;
        delete d.arpq[ip];
        const lost = d.pend.filter((p) => p.nh === ip);
        if (!lost.length) return;
        d.pend = d.pend.filter((p) => p.nh !== ip);
        const why = arpWhy(n, d, ip, lost[0].l);
        lost.forEach((p) => gone(n, p.f, why, { d: d.id }));
      });
    });
    if (L.script && n.t0 >= 0) L.script.forEach((e) => { if (n.t0 + e.at === n.t) { if (e.to) originate(n, e.from, e.to, L.pr); else shout(n, e.from); } }); // 3. scripted traffic
    n.links.forEach((l) => { // 4. every cable sends what its capacity allows; the rest waits in the queue
      if (l.blk) return;
      const M = MEDIA[l.m];
      const send = (dir) => {
        const f = l.q[dir].shift();
        if (M.loss && rnd(n) < M.loss) return gone(n, f, `Wi-Fi interference lost a frame between ${l.a} and ${l.b}: radio links drop some frames`, { l: l.id, from: dir === 'ab' ? l.a : l.b });
        l.fly.push({ f, d: dir, s: n.t, at: n.t + M.lat });
      };
      if (M.half) { for (let k = M.cap * l.n; k > 0 && (l.q.ab.length || l.q.ba.length); k--) send(l.q.ab.length >= l.q.ba.length ? 'ab' : 'ba'); return; }
      ['ab', 'ba'].forEach((dir) => { for (let k = M.cap * l.n; k > 0 && l.q[dir].length; k--) send(dir); });
    });
    n.links.forEach((l) => { n.qpeak = Math.max(n.qpeak, l.q.ab.length, l.q.ba.length); });
    if (L.win === 'burst' && n.ok >= L.need && !n.once.burst && spent(n) <= n.budget) { n.once.burst = 1; n.ev.push('congestion_survived', 'link_budget_met'); }
  }
  function prune(n) {
    const ids = Object.keys(n.pk).map(Number).sort((a, b) => a - b);
    let extra = ids.length - 14;
    for (const i of ids) { if (extra <= 0) break; const p = n.pk[i]; if (p.st !== 'fly' && p.copies === 0) { delete n.pk[i]; extra--; } }
  }
  const quizOf = (s) => {
    const q = QUIZ[s.quiz.k];
    if (s.quiz.k !== 'count') return q;
    const l = Dv(s, 'Ana') && linksOf(s, 'Ana')[0], c = l ? reach(s, 'Ana', l.id).filter((k) => kindOf(s, k) === 'host').length : 0;
    return { ...q, ans: c, why: `right now ${c} other desk${c === 1 ? '' : 's'} share${c === 1 ? 's' : ''} Ana's broadcast domain, and a broadcast reaches every one of them (routers stop it; switches never do).` };
  };

  /* ---- legality (cheap, no cloning: actions() and the view use it too) ---- */
  function cfgErr(s, a) {
    const v = String(a.value == null ? '' : a.value);
    if (a.f === 'if') {
      const l = Lk(s, a.id), r = Dv(s, a.r);
      if (!l || !r || r.k !== 'router' || (l.a !== a.r && l.b !== a.r)) return 'bad';
      if (v === portIf(l, a.r)) return 'same';
      if (!v) return '';
      const c = cidr(v), cur = cidr(portIf(l, a.r));
      if (!c || edgeIp(c.ip, c.p) || (ipUsed(s, c.ip) && !(cur && cur.ip === c.ip))) return 'bad';
      return linksOf(s, a.r).some((o) => { const k = o !== l && cidr(portIf(o, a.r)); return k && same(k.ip, c.ip, Math.min(k.p, c.p)); }) ? 'overlaps another port' : '';
    }
    const h = Dv(s, a.id);
    if (!h || h.k !== 'host') return 'bad';
    if (a.f === 'p') { const p = +v; return Number.isInteger(p) && p >= 8 && p <= 30 && p !== h.p && !edgeIp(h.ip, p) ? '' : 'bad'; }
    if (a.f === 'ip') return ipOk(v) && v !== h.ip && !edgeIp(v, h.p) && !ipUsed(s, v) ? '' : 'bad';
    if (a.f === 'gw') return v !== h.gw && (!v || (ipOk(v) && v !== h.ip)) ? '' : 'bad';
    return 'bad';
  }
  function check(s, a) {
    const L = lv(s);
    switch (a.type) {
      case 'tick': return '';
      case 'place':
        if (!COST[a.k] || (a.k === 'host' && s.mode !== 'sandbox')) return 'bad';
        if (!Number.isInteger(a.x) || !Number.isInteger(a.y) || a.x < 0 || a.y < 0 || a.x >= W || a.y >= D) return 'off the floor';
        if (devAt(s, a.x, a.y)) return 'tile taken';
        if (s.dev.length >= 16 || (a.k === 'host' && !freeIp(s))) return 'floor full';
        return afford(s, COST[a.k]);
      case 'link': {
        const A = Dv(s, a.a), B = Dv(s, a.b), M = MEDIA[a.m];
        if (!A || !B || A === B || !M) return 'bad';
        if (dist(A, B) > M.reach) return `${M.name} reaches only ${M.reach * 10} m`;
        const ex = pairLink(s, a.a, a.b), sw2 = A.k === 'switch' && B.k === 'switch';
        if (ex && (sw2 || A.k === 'host' || B.k === 'host')) {
          if (ex.m === a.m) return !sw2 || M.half || ex.n >= 3 ? 'already cabled' : afford(s, dcost(ex, a.m, ex.n + 1));
          return afford(s, dcost(ex, a.m, M.half ? 1 : ex.n));
        }
        let refund = 0;
        for (const d of [A, B]) {
          const ls = linksOf(s, d.id);
          if (d.k === 'host' && ls.length) { if (ls[0].fixed) return `${d.id}'s cable is part of the level`; refund += lcost(ls[0]); } else if (ls.length >= PORTS[d.k]) return `${d.id} has no free port`;
        }
        return s.links.length >= 24 ? 'too many cables' : afford(s, M.cost - refund);
      }
      case 'del': { const l = Lk(s, a.id), d = Dv(s, a.id); return (l && !l.fixed) || (d && !d.fixed) ? '' : 'fixed'; }
      case 'cfg': return cfgErr(s, a);
      case 'vlan': { const l = Lk(s, a.id); return l && !trunk(s, l) && (kindOf(s, l.a) === 'switch' || kindOf(s, l.b) === 'switch') && VLANS.includes(+a.v) && +a.v !== (l.vlan || 1) ? '' : 'bad'; }
      case 'media': {
        const l = Lk(s, a.id), M = MEDIA[a.value];
        if (!l || !M || a.value === l.m) return 'bad';
        return dist(Dv(s, l.a), Dv(s, l.b)) > M.reach ? `${M.name} reaches only ${M.reach * 10} m` : afford(s, dcost(l, a.value, M.half ? 1 : l.n));
      }
      case 'bundle': {
        const l = Lk(s, a.id);
        if (!l || !trunk(s, l)) return 'bad';
        if (a.d === 1) return MEDIA[l.m].half || l.n >= 3 ? 'bad' : afford(s, dcost(l, l.m, l.n + 1));
        return a.d === -1 && l.n > 1 ? '' : 'bad';
      }
      case 'send': {
        const f = Dv(s, a.from);
        if (!f || f.k !== 'host' || flying(s) >= 12) return 'bad';
        if (s.mode === 'challenge') return !a.n && (L.sends || []).some(([x, y]) => x === a.from && y === a.to) ? '' : 'bad';
        if (a.n != null && !(Number.isInteger(a.n) && a.n >= 1 && a.n <= 6)) return 'bad';
        if (a.to === 'bc') return a.n ? 'bad' : '';
        const t = Dv(s, a.to);
        return t && t.k === 'host' && t !== f ? '' : 'bad';
      }
      case 'start': return L.script && s.t0 < 0 ? '' : 'bad';
      case 'answer': return s.quiz && s.quiz.pick < 0 && Number.isInteger(a.i) && a.i >= 0 && a.i < QUIZ[s.quiz.k].opts.length ? '' : 'bad';
    }
    return 'bad';
  }
  /** Choices offered for a host or router port (also what the view's selects list). */
  function choices(s, id, f, r) {
    if (f === 'if') { const l = Lk(s, id), cur = portIf(l, r); return [''].concat([1, 2, 3].map((o) => `10.0.${o}.1/24`)).filter((v) => v === cur || !cfgErr(s, { id, f, r, value: v })); }
    const h = Dv(s, id), last = h.ip.split('.')[3];
    if (f === 'ip') return [1, 2, 3].map((o) => `10.0.${o}.${last}`).filter((v) => v === h.ip || !cfgErr(s, { id, f, value: v }));
    if (f === 'p') return MASKS.filter((p) => p === h.p || !cfgErr(s, { id, f, value: p }));
    const gws = [];
    s.links.forEach((l) => [l.a, l.b].forEach((x) => { const c = cidr(portIf(l, x)); if (c && !gws.includes(c.ip)) gws.push(c.ip); }));
    if (h.gw && !gws.includes(h.gw)) gws.push(h.gw);
    return [''].concat(gws.sort());
  }
  const BUILD = { place: 1, link: 1, del: 1, cfg: 1, vlan: 1, media: 1, bundle: 1 };

  const engine = {
    id: ID, domain: 'net', realtime: true, levels: LEVELS,
    create({ mode = 'sandbox', level = 0, seed = 7 } = {}) {
      const ch = mode === 'challenge', lvn = ch ? Math.max(0, Math.min(LEVELS.length - 1, level | 0)) : 0, L = ch ? LEVELS[lvn] : SANDBOX;
      const n = { mode: ch ? 'challenge' : 'sandbox', level: lvn, seed, rng: (Math.abs(seed | 0) * 7919 + 17) % 2147483647 || 1, t: 0, t0: -1, nb: 0, budget: ch ? L.budget : null,
        hm: 0, rm: 0, lid: 0, fid: 0, pid: 0, dev: [], links: [], pk: {}, sent: 0, ok: 0, dropped: 0, okBy: {}, why: '', leaks: 0, leakWhy: '', qpeak: 0,
        quiz: L.quiz ? { k: L.quiz, pick: -1, ok: false } : null, once: {}, warm: !!L.warm, ev: [], fx: [], note: '', np: 0, v: 0 };
      L.dev.forEach((d) => addDev(n, d, ch));
      L.links.forEach(([a, b, m, o = {}]) => addLink(n, a, b, m, { ...o, paid: MEDIA[m].cost }));
      stp(n);
      if (L.warm) warm(n);
      return n;
    },
    actions(s) {
      const L = lv(s), T = [{ type: 'tick' }, { type: 'tick' }, { type: 'tick' }], C = [];
      const hosts = s.dev.filter((d) => d.k === 'host');
      if (s.mode === 'sandbox') hosts.slice(0, 3).forEach((h, i) => { const o = hosts[(i + 1) % hosts.length]; if (o && o !== h) T.push({ type: 'send', from: h.id, to: o.id }); if (!i && o) T.push({ type: 'send', from: h.id, to: 'bc' }, { type: 'send', from: h.id, to: o.id, n: 6 }); });
      else (L.sends || []).forEach(([a, b]) => T.push({ type: 'send', from: a, to: b }));
      T.push({ type: 'start' });
      if (s.quiz) QUIZ[s.quiz.k].opts.forEach((_, i) => T.push({ type: 'answer', i }));
      const kinds = s.mode === 'sandbox' ? ['switch', 'router', 'host'] : ['switch', 'router'];
      for (let k = 0, e = 0; k < W * D && e < 2; k++) { const c = (k * 7 + s.nb * 5) % (W * D), x = c % W, y = Math.floor(c / W); if (!devAt(s, x, y)) { kinds.forEach((kd) => C.push({ type: 'place', k: kd, x, y })); e++; } }
      const ms = ['copper', 'fibre', 'wifi'];
      s.dev.forEach((d, i) => s.dev.forEach((e, j) => { if (j > i) C.push({ type: 'link', a: d.id, b: e.id, m: ms[(i + j + s.nb) % 3] }); }));
      s.dev.forEach((d) => { if (!d.fixed) C.push({ type: 'del', id: d.id }); });
      s.links.forEach((l, i) => {
        if (!l.fixed) C.push({ type: 'del', id: l.id });
        C.push({ type: 'media', id: l.id, value: ms[(i + s.nb) % 3] }, { type: 'bundle', id: l.id, d: 1 }, { type: 'bundle', id: l.id, d: -1 }, { type: 'vlan', id: l.id, v: VLANS[(i + s.nb) % 3] });
        [l.a, l.b].forEach((r) => { if (kindOf(s, r) === 'router') choices(s, l.id, 'if', r).forEach((v) => C.push({ type: 'cfg', id: l.id, f: 'if', r, value: v })); });
      });
      hosts.forEach((h) => ['p', 'gw', 'ip'].forEach((f) => choices(s, h.id, f).forEach((v) => C.push({ type: 'cfg', id: h.id, f, value: v }))));
      const ok = C.filter((a) => !check(s, a)), cap = 56 - T.length, k = Math.max(1, Math.ceil(ok.length / cap));
      return T.filter((a) => !check(s, a)).concat(ok.filter((_, i) => i % k === s.nb % k).slice(0, cap));
    },
    apply(s, a) {
      if (!a || typeof a.type !== 'string' || check(s, a)) return s;
      const n = clone(s), L = lv(n), dom0 = BUILD[a.type] ? domains(n).count : 0;
      n.ev = []; n.fx = []; n.np = 0; n.v++;
      switch (a.type) {
        case 'tick': tick(n, L); break;
        case 'place': { const d = addDev(n, newDev(n, a.k, a.x, a.y), false); say(n, 1, d.k === 'host' ? `Placed host ${d.id} at ${d.ip}/24. Cable it to a switch to join that LAN.` : d.k === 'switch' ? `Placed switch ${d.id}. Its MAC table is empty, so at first it floods every frame.` : `Placed router ${d.id}. Cable it to a LAN and give each port an address in that LAN's subnet.`); break; }
        case 'link': {
          const A = Dv(n, a.a), B = Dv(n, a.b), ex = pairLink(n, a.a, a.b), sw2 = A.k === 'switch' && B.k === 'switch', M = MEDIA[a.m];
          if (ex && (sw2 || A.k === 'host' || B.k === 'host')) {
            if (ex.m === a.m) { ex.n++; say(n, 1, `Bundled cable number ${ex.n} into ${ex.a}–${ex.b}. Link aggregation treats them as one link, so it adds capacity without making a loop.`); }
            else { const old = ex.m; ex.m = a.m; if (M.half) ex.n = 1; say(n, 1, `Re-cabled ${ex.a}–${ex.b} from ${MEDIA[old].name} to ${M.name}: now ${M.cap * ex.n} frame${M.cap * ex.n > 1 ? 's' : ''} per tick.`); }
            n.ev.push('media_chosen');
            break;
          }
          [A, B].forEach((d) => { if (d.k === 'host') linksOf(n, d.id).forEach((l) => cut(n, l)); });
          const l = addLink(n, a.a, a.b, a.m);
          stp(n);
          if (a.m !== 'copper') n.ev.push('media_chosen');
          if (a.m === 'fibre' && dist(A, B) > MEDIA.copper.reach) n.ev.push('link_budget_met');
          say(n, 1, l.blk ? `Cabled ${a.a} to ${a.b}, but it would close a loop between switches, so spanning tree blocks it. Frames would circle forever otherwise.` : `Cabled ${a.a} to ${a.b} with ${M.name}: ${Math.round(dist(A, B) * 10)} m, ${M.cap} frame${M.cap > 1 ? 's' : ''} per tick.`);
          break;
        }
        case 'del': {
          const l = Lk(n, a.id);
          if (l) { cut(n, l); say(n, 1, `Unplugged ${l.a}–${l.b}.`); break; }
          const d = Dv(n, a.id);
          linksOf(n, d.id).forEach((x) => cut(n, x));
          (d.pend || []).forEach((p) => gone(n, p.f, `${d.id} was removed while holding the packet`, { d: d.id }));
          n.dev = n.dev.filter((x) => x !== d);
          say(n, 1, `Removed ${d.id} and its cables.`);
          break;
        }
        case 'cfg': {
          const v = String(a.value == null ? '' : a.value);
          if (a.f === 'if') {
            const l = Lk(n, a.id), r = a.r, c = cidr(v);
            if (l.a === r) l.ifa = v; else l.ifb = v;
            forget(n, portMac(l, r));
            Dv(n, r).arp = {};
            say(n, 1, c ? `${r}'s port to ${other(l, r)} is now ${c.ip}/${c.p}, so ${r} has a connected route to ${netOf(c.ip, c.p)}/${c.p}.` : `${r}'s port to ${other(l, r)} has no address now.`);
            if (c && portOk(n, l, r)) n.ev.push('subnet_calculated');
            break;
          }
          const h = Dv(n, a.id), was = hostOk(n, h);
          if (a.f === 'p') h.p = +v;
          else if (a.f === 'ip') { forget(n, h.mac); h.arp = {}; h.ip = v; } else h.gw = v;
          const net = netOf(h.ip, h.p);
          say(n, 1, `${h.id} is ${h.ip}/${h.p}: its subnet runs from ${net} to ${bcOf(h.ip, h.p)}. ${!h.gw ? 'With no gateway it can only reach that subnet.' : same(h.ip, h.gw, h.p) ? `Anything outside it goes to the gateway ${h.gw}.` : `Its gateway ${h.gw} is outside that subnet, so it can't be used.`}`);
          if (!was && hostOk(n, h)) n.ev.push('subnet_calculated');
          break;
        }
        case 'vlan': {
          const l = Lk(n, a.id), sw = kindOf(n, l.a) === 'switch' ? l.a : l.b;
          l.vlan = +a.v;
          unlearn(n, l.id);
          say(n, 1, `${sw}'s port to ${other(l, sw)} is now in VLAN ${l.vlan}. The switch floods broadcasts only to ports in the same VLAN (and along trunks).`);
          break;
        }
        case 'media': { const l = Lk(n, a.id), old = l.m, M = MEDIA[a.value]; l.m = a.value; if (M.half) l.n = 1; n.ev.push('media_chosen'); say(n, 1, `${l.a}–${l.b} is now ${M.name} instead of ${MEDIA[old].name}: ${M.cap * l.n} frame${M.cap * l.n > 1 ? 's' : ''} per tick, reach ${M.reach * 10} m${M.loss ? ', and some frames lost to interference' : ''}.`); break; }
        case 'bundle': { const l = Lk(n, a.id); l.n += a.d; if (a.d > 0) n.ev.push('media_chosen'); say(n, 1, `${l.a}–${l.b} now bundles ${l.n} ${MEDIA[l.m].name} cable${l.n > 1 ? 's' : ''}: ${MEDIA[l.m].cap * l.n} frames per tick.`); break; }
        case 'send':
          if (a.to === 'bc') shout(n, a.from);
          else { for (let i = 0; i < (a.n || 1); i++) originate(n, a.from, a.to, L.pr); if (n.np < 3) say(n, 1, `${a.from} queued ${a.n > 1 ? a.n + ' packets' : 'a packet'} for ${a.to}. Press Run or Step to move ${a.n > 1 ? 'them' : 'it'} hop by hop.`); }
          break;
        case 'start': n.t0 = n.t; say(n, 1, L.win === 'burst' ? 'The backup starts on the next tick: A1, A2 and A3 each send one frame per tick for 8 ticks.' : 'The chatter starts on the next tick: desks broadcast, and Ana and Fin each message the other team.'); break;
        case 'answer': {
          const q = quizOf(n), right = a.i === q.ans;
          n.quiz.pick = a.i; n.quiz.ok = right;
          if (right) n.ev.push(q.hook);
          say(n, 1, (right ? 'Right: ' : 'Not quite: ') + q.why);
          break;
        }
      }
      if (BUILD[a.type]) {
        n.nb++;
        stp(n);
        if (a.type !== 'del' && domains(n).count > dom0 && dom0 > 0) { n.ev.push('broadcast_domain_split'); say(n, 2, `That split a broadcast domain: there are now ${domains(n).count} separate ones, and broadcasts stay inside each.`); }
      }
      prune(n);
      return n;
    },
    status(s) {
      if (s.mode !== 'challenge') return { phase: 'playing' };
      const L = LEVELS[s.level], lost = (r) => ({ phase: 'lost', reason: r || 'packets were lost' });
      const score = () => Math.max(10, 100 - 12 * s.dropped - Math.floor(spent(s) / 2));
      if (L.win === 'lan') {
        if (s.dropped >= 3) return lost(s.why);
        if (s.ok >= 2 && s.once.mac && s.dev.every((d) => d.k !== 'host' || linksOf(s, d.id).length)) return { phase: 'won', score: score() };
      } else if (L.win === 'route') {
        if (s.dropped >= 3) return lost(s.why);
        if (s.okBy['A>B'] && s.okBy['B>A']) return { phase: 'won', score: score() };
      } else if (L.win === 'burst') {
        if (s.dropped > L.script.length - L.need) return lost(s.why);
        if (s.ok >= L.need) return { phase: 'won', score: Math.max(10, 100 - 15 * s.dropped - spent(s)) };
      } else {
        if (s.leaks) return lost(s.leakWhy);
        if (s.dropped) return lost(s.why);
        if (s.t0 >= 0 && s.t >= s.t0 + 9 && s.ok >= 2) return { phase: 'won', score: score() };
      }
      return { phase: 'playing' };
    },
    invariants(s) {
      const e = [], ids = {}, tiles = {}, cnt = {};
      s.dev.forEach((d) => {
        if (ids[d.id]) e.push('duplicate device ' + d.id);
        ids[d.id] = 1;
        if (tiles[d.x + ',' + d.y]) e.push('two devices on one tile');
        tiles[d.x + ',' + d.y] = 1;
        if (d.x < 0 || d.y < 0 || d.x >= W || d.y >= D) e.push(d.id + ' is off the floor');
        if (linksOf(s, d.id).length > PORTS[d.k]) e.push(d.id + ' has more cables than ports');
      });
      const blk = stpSet(s);
      s.links.forEach((l) => {
        if (!ids[l.a] || !ids[l.b]) e.push(l.id + ' dangles');
        if (l.q.ab.length > QMAX || l.q.ba.length > QMAX) e.push(l.id + ' queue over its limit');
        if (l.n < 1 || l.n > 3) e.push(l.id + ' has a bad cable count');
        if (!!blk[l.id] !== l.blk) e.push(l.id + ' spanning tree state is stale');
        l.q.ab.concat(l.q.ba, l.fly.map((x) => x.f)).forEach((f) => { if (f.k === 'data') cnt[f.pk] = (cnt[f.pk] || 0) + 1; });
      });
      s.dev.forEach((d) => {
        (d.pend || []).forEach((p) => { cnt[p.f.pk] = (cnt[p.f.pk] || 0) + 1; });
        if (d.k === 'switch') Object.values(d.mac).forEach((lid) => { const l = Lk(s, lid); if (!l || (l.a !== d.id && l.b !== d.id)) e.push(d.id + ' MAC table points at a port it does not have'); });
      });
      if (s.budget != null && spent(s) > s.budget) e.push('over budget');
      let fly = 0;
      Object.values(s.pk).forEach((p) => {
        if ((cnt[p.id] || 0) !== p.copies) e.push(`packet ${p.id} copies ${p.copies} but ${cnt[p.id] || 0} frames exist`);
        if (p.st === 'fly') { fly++; if (p.copies < 1) e.push(`packet ${p.id} in flight with no frame`); }
        if (p.st === 'drop' && p.copies) e.push(`dropped packet ${p.id} still has frames`);
      });
      Object.keys(cnt).forEach((k) => { if (!s.pk[k]) e.push('frame for unknown packet ' + k); });
      if (s.sent !== s.ok + s.dropped + fly) e.push('packets do not add up: sent ≠ delivered + dropped + in flight');
      return e;
    },
    telemetry(prev, next) { return next === prev ? [] : [...new Set(next.ev || [])]; },
    demo: {
      win: { opts: { mode: 'challenge', level: 0 }, actions: [
        { type: 'answer', i: 1 }, { type: 'place', k: 'switch', x: 3, y: 2 },
        { type: 'link', a: 'A', b: 'SW1', m: 'copper' }, { type: 'link', a: 'B', b: 'SW1', m: 'copper' }, { type: 'link', a: 'C', b: 'SW1', m: 'copper' },
        { type: 'send', from: 'A', to: 'B' }, ...Array(7).fill({ type: 'tick' }), { type: 'send', from: 'B', to: 'A' }, ...Array(3).fill({ type: 'tick' })] },
      loss: { opts: { mode: 'challenge', level: 1 }, actions: [{ type: 'send', from: 'B', to: 'A' }, { type: 'send', from: 'B', to: 'A' }, { type: 'send', from: 'B', to: 'A' }] },
    },
    // helpers the view uses (pure, read-only)
    _: { check, choices, domains, reach, spent, quizOf, lv, Dv, Lk, linksOf, other, trunk, portIf, portMac, cidr, netOf, bcOf, same, dist, MEDIA, COST, QUIZ, QMAX, W, D, BC },
  };
  function cut(n, l) {
    const why = `the cable ${l.a}–${l.b} was unplugged with the packet on it`;
    l.q.ab.concat(l.q.ba, l.fly.map((x) => x.f)).forEach((f) => gone(n, f, why, { d: l.a }));
    unlearn(n, l.id);
    n.links = n.links.filter((x) => x.id !== l.id);
  }
  if (typeof module !== 'undefined' && module.exports) { module.exports = engine; return; }

  /* ================= view ================= */
  const NX = root.NX, esc = NX.esc, X = engine._;
  const FC = { data: '#e07a5f', arp: '#f0b43c', rep: '#3a9e98', bc: '#e88cb0' };
  const MC = { copper: '#b8734a', fibre: '#f0b43c', wifi: '#3a9e98' };
  const DOMC = ['#5a7ec8', '#e88cb0', '#3a9e98', '#f0b43c', '#a8794c', '#e07a5f'];
  const TEAM = { Sales: '#5a7ec8', Lab: '#e88cb0' }, VC = { 10: '#f0b43c', 20: '#e88cb0' };
  const ja = (o) => esc(JSON.stringify(o));
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const btn = (label, attrs, o = {}) => `<button type="button" ${attrs}${o.on != null ? ` aria-pressed="${o.on}"` : ''}${o.off ? ' disabled' : ''}>${esc(label)}</button>`;
  const pick = (label, a, p, opts, cur) => `<label style="display:inline-flex;align-items:center;gap:6px;font:800 14px var(--ft)">${esc(label)} <select data-a="${a}" data-p="${ja(p)}">${opts.map(([v, t]) => `<option value="${esc(v)}"${String(v) === String(cur) ? ' selected' : ''}>${esc(t)}</option>`).join('')}</select></label>`;
  const fit = (t, n) => (t.length > n ? t.slice(0, Math.max(1, n - 1)) + '…' : t);
  const focus = (s) => {
    const L = X.lv(s), first = (k) => (s.dev.find((d) => d.k === k) || {}).id;
    if (L.win === 'burst') { const u = s.links.find((l) => X.trunk(s, l)); return u ? u.id : 'SW1'; }
    if (L.win === 'route') return first('router') || 'A';
    return first('switch') || (s.dev[0] || {}).id;
  };
  const TOOLS = { pick: 'Pick', switch: 'Switch', router: 'Router', host: 'Host', copper: 'Copper', fibre: 'Fibre', wifi: 'Wi-Fi', v1: 'VLAN 1', v10: 'VLAN 10', v20: 'VLAN 20', del: 'Remove' };

  function render(ctx, s) {
    const w = ctx.w, nar = ctx.narrow, wide = w >= 940, ui = ctx.ui || {}, L = X.lv(s), col = ctx.color || '#8e6cc2';
    const tool = TOOLS[ui.tool] ? ui.tool : 'pick', M = X.MEDIA[tool];
    const from = M && ui.from && ui.fromNb === s.nb && X.Dv(s, ui.from) ? ui.from : null;
    const sel = ui.sel && (X.Dv(s, ui.sel) || X.Lk(s, ui.sel)) ? ui.sel : focus(s);
    const mw = wide ? Math.round(w * 0.62) : w, I = NX.isoFit(mw, X.W, X.D, 1.35, 18, wide ? 62 : nar ? 44 : 44), sc = I.s;
    const dm = X.domains(s), P = I.P;
    const boxes = [];
    let labels = '';
    const lab = (x, y, t, o = {}) => { // labels never overlap: a label that would collide is left out
      const sz = o.size || 13, tw = String(t).length * sz * (o.font === 'm' ? 0.64 : 0.6) + 8, an = o.anchor || 'middle';
      const b = { x: an === 'start' ? x - 3 : an === 'end' ? x - tw + 3 : x - tw / 2, y: y - sz - 2, w: tw, h: sz + 6 };
      if (b.x < 3 || b.x + b.w > Math.min(mw, Math.ceil(15 * sc + 36)) - 3 || b.y < 3) return false;
      if (boxes.some((c) => b.x < c.x + c.w && c.x < b.x + b.w && b.y < c.y + c.h && c.y < b.y + b.h)) return false;
      boxes.push(b); labels += NX.label(x, y, t, { size: sz, ...o }); return true;
    };
    /* ---- floor ---- */
    let g = I.block(0, 0, -0.16, X.W, X.D, 0.16, '#a8794c') + I.tile(0, 0, X.W, X.D, 'var(--kraft)');
    for (let x = 1; x < X.W; x++) g += I.link([x, 0], [x, X.D], { color: 'var(--kraft-d)', width: 1, op: 0.4 });
    for (let y = 1; y < X.D; y++) g += I.link([0, y], [X.W, y], { color: 'var(--kraft-d)', width: 1, op: 0.4 });
    s.dev.forEach((d) => { if (d.k === 'host' && dm.of[d.id] != null) g += I.tile(d.x + 0.06, d.y + 0.06, 0.88, 0.88, DOMC[dm.of[d.id] % 6], { op: 0.55 }); });
    if (X.COST[tool]) for (let y = 0; y < X.D; y++) for (let x = 0; x < X.W; x++) {
      const a = { type: 'place', k: tool, x, y };
      if (!X.check(s, a)) g += `<g data-a="place" data-p="${ja({ k: tool, x, y })}" aria-label="Place a ${tool} on tile ${x}, ${y}">${I.tile(x + 0.1, y + 0.1, 0.8, 0.8, 'var(--sheet)', { op: 0.55, stroke: 'var(--kraft-d)', dash: '4 3' })}</g>`;
    }
    /* ---- cables ---- */
    const cen = (d) => [d.x + 0.5, d.y + 0.5], grp = {}, geo = {};
    s.links.forEach((l) => { const k = [l.a, l.b].sort().join('|'); (grp[k] = grp[k] || []).push(l.id); });
    s.links.forEach((l) => {
      const A = X.Dv(s, l.a), B = X.Dv(s, l.b), gl = grp[[l.a, l.b].sort().join('|')], off = (gl.indexOf(l.id) - (gl.length - 1) / 2) * 0.3;
      const [ax, ay] = cen(A), [bx, by] = cen(B), len = Math.hypot(bx - ax, by - ay) || 1, nx = -(by - ay) / len, ny = (bx - ax) / len;
      geo[l.id] = { a: [ax + nx * off, ay + ny * off], b: [bx + nx * off, by + ny * off], nx, ny };
    });
    const along = (l, f, t) => { const G = geo[l.id], [p, q] = l.a === f ? [G.a, G.b] : [G.b, G.a]; return [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]; };
    s.links.forEach((l) => {
      const G = geo[l.id], swEnd = X.Dv(s, l.a).k === 'switch' ? l.a : X.Dv(s, l.b).k === 'switch' ? l.b : null, access = swEnd && !X.trunk(s, l);
      let c = sel === l.id ? I.link([...G.a, 0.03], [...G.b, 0.03], { color: col, width: 12, op: 0.35 }) : '';
      for (let i = 0; i < l.n; i++) {
        const o = (i - (l.n - 1) / 2) * 0.09, a = [G.a[0] + G.nx * o, G.a[1] + G.ny * o, 0.03], b = [G.b[0] + G.nx * o, G.b[1] + G.ny * o, 0.03];
        c += l.m === 'fibre' ? I.link(a, b, { color: MC.fibre, width: 5 }) + I.link(a, b, { color: '#fff7dc', width: 1.4 }) : l.m === 'wifi' ? I.link(a, b, { color: MC.wifi, width: 3.5, dash: '1 8' }) : I.link(a, b, { color: MC.copper, width: 3.5 });
      }
      if (l.blk) c = `<g opacity=".35">${c}</g>`;
      if (access && (l.vlan || 1) !== 1) { const [vx, vy] = along(l, swEnd, 0.3); c += I.token(vx, vy, 0.05, VC[l.vlan], { r: Math.max(5, sc * 0.13) }); }
      let attrs = '';
      if (tool === 'pick') attrs = `data-ui="${ja({ sel: l.id })}"`;
      else if (tool === 'del' && !X.check(s, { type: 'del', id: l.id })) attrs = `data-a="del" data-p="${ja({ id: l.id })}"`;
      else if (tool[0] === 'v' && !X.check(s, { type: 'vlan', id: l.id, v: +tool.slice(1) })) attrs = `data-a="vlan" data-p="${ja({ id: l.id, v: +tool.slice(1) })}"`;
      g += attrs ? `<g ${attrs} aria-label="Cable ${l.a} to ${l.b}, ${X.MEDIA[l.m].name}">${I.link(G.a, G.b, { color: 'rgba(0,0,0,0)', width: nar ? 22 : 16 })}${c}</g>` : c;
    });
    /* ---- devices, queues and frames, back to front ---- */
    const items = [], r = Math.max(4.5, sc * 0.15);
    const linkable = (id) => from && id !== from && !X.check(s, { type: 'link', a: from, b: id, m: tool });
    s.dev.forEach((d) => {
      const x = d.x, y = d.y, hl = sel === d.id && tool === 'pick' ? 'var(--ink)' : from === d.id ? col : null;
      let b;
      if (d.k === 'host') { const scr = d.team ? TEAM[d.team] : dm.of[d.id] != null ? DOMC[dm.of[d.id] % 6] : '#8f877c'; b = I.block(x + 0.12, y + 0.12, 0, 0.76, 0.76, 0.28, '#e3d3b2', { highlight: hl }) + I.block(x + 0.42, y + 0.22, 0.28, 0.2, 0.36, 0.03, '#c9b48e') + I.block(x + 0.22, y + 0.6, 0.28, 0.56, 0.1, 0.44, scr); }
      else if (d.k === 'switch') b = I.block(x + 0.04, y + 0.18, 0, 0.92, 0.64, 0.26, '#5a7ec8', { highlight: hl }) + [0.14, 0.3, 0.46, 0.62].map((t) => I.tile(x + 0.04 + t, y + 0.28, 0.1, 0.44, '#dfe8fb', { z: 0.261 })).join('');
      else b = I.block(x + 0.24, y + 0.3, 0.46, 0.05, 0.05, 0.34, '#4a3d63') + I.block(x + 0.68, y + 0.24, 0.46, 0.05, 0.05, 0.34, '#4a3d63') + I.block(x + 0.1, y + 0.1, 0, 0.8, 0.8, 0.46, col, { highlight: hl }) + I.block(x + 0.3, y + 0.3, 0.46, 0.4, 0.4, 0.08, NX.shade(col, 0.3));
      const [cx, cy] = P(x + 0.5, y + 0.5, 0.25), hit = `<circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="${(sc * (nar ? 0.75 : 0.6)).toFixed(1)}" fill="rgba(0,0,0,0)"/>`;
      let attrs = '', op = '';
      const desc = d.k === 'host' ? `host ${d.id}, ${d.ip}/${d.p}` : `${d.k} ${d.id}`;
      if (M) { if (!from) attrs = `data-ui="${ja({ from: d.id, fromNb: s.nb })}"`; else if (from === d.id) attrs = `data-ui="${ja({ from: null })}"`; else if (linkable(d.id)) attrs = `data-a="link" data-p="${ja({ a: from, b: d.id, m: tool })}"`; else op = ' opacity=".4"'; }
      else if (tool === 'del') { if (!X.check(s, { type: 'del', id: d.id })) attrs = `data-a="del" data-p="${ja({ id: d.id })}"`; }
      else attrs = `data-ui="${ja({ sel: d.id })}"`;
      items.push({ dp: x + y + 1, g: `<g${attrs ? ` ${attrs} aria-label="${esc(desc)}"` : ''}${op}>${hit}${b}</g>` });
      (d.pend || []).slice(0, 3).forEach((p, i) => { const tx = x + 0.88 + i * 0.05, ty = y + 0.12 + i * 0.12; items.push({ dp: x + y + 1.05, g: I.token(tx, ty, 0.62, FC.data, { r: r * 0.9 }) }); });
    });
    const ids = Object.keys(s.pk).map(Number), wpk = ui.pk && s.pk[ui.pk] ? ui.pk : ids.length ? Math.max(...ids) : 0;
    s.links.forEach((l) => {
      ['ab', 'ba'].forEach((dir) => {
        const q = l.q[dir];
        if (!q.length) return;
        const [gx, gy] = along(l, dir === 'ab' ? l.a : l.b, 0.3), full = q.length >= X.QMAX;
        let t = '';
        q.forEach((f, i) => { t += I.block(gx - 0.12, gy - 0.12, i * 0.1, 0.24, 0.24, 0.085, full && i === q.length - 1 ? '#c8202f' : FC[f.k]); });
        items.push({ dp: gx + gy + 0.1, g: t });
      });
      l.fly.forEach((it) => {
        const t = clamp((s.t - it.s + 0.5) / X.MEDIA[l.m].lat, 0.12, 0.88), [gx, gy] = along(l, it.d === 'ab' ? l.a : l.b, t), f = it.f;
        const ring = f.k === 'data' && f.pk === wpk ? (() => { const [px, py] = P(gx, gy, 0.32); return `<circle cx="${px.toFixed(1)}" cy="${py.toFixed(1)}" r="${(r + 4).toFixed(1)}" fill="none" stroke="var(--ink)" stroke-width="2"/>`; })() : '';
        const tok = I.token(gx, gy, 0.32, FC[f.k], { r }) + ring;
        items.push({ dp: gx + gy + 0.2, g: f.k === 'data' ? `<g data-ui="${ja({ pk: f.pk })}" aria-label="Watch packet ${f.pk}">${tok}</g>` : tok });
      });
    });
    items.sort((a, b) => a.dp - b.dp).forEach((it) => { g += it.g; });
    s.fx.forEach((f) => {
      const d = f.d && X.Dv(s, f.d), l = f.l && X.Lk(s, f.l);
      if (f.k === 'x') { const p = d ? P(d.x + 1.05, d.y + 0.25, 0.5) : l ? P(...along(l, f.from, 0.3), 0.6) : null; if (p) g += NX.crack(p[0], p[1], nar ? 0.45 : 0.6); }
      if (!d) return;
      const [px, py] = P(d.x + 0.5, d.y + 0.5, 0);
      if (f.k === 'ok') { const [tx, ty] = P(d.x + 1.05, d.y + 0.25, 0.45); g += NX.tick(tx, ty, nar ? 0.55 : 0.75); }
      if (f.k === 'hear' || f.k === 'leak') g += `<ellipse cx="${px.toFixed(1)}" cy="${py.toFixed(1)}" rx="${(sc * 0.62).toFixed(1)}" ry="${(sc * 0.31).toFixed(1)}" fill="none" stroke="${f.k === 'leak' ? 'var(--red)' : FC.bc}" stroke-width="${f.k === 'leak' ? 4 : 2.5}"/>`;
    });
    /* ---- labels: names first, then addresses, then cable notes ---- */
    const top = { host: 0.74, switch: 0.26, router: 0.8 };
    s.dev.forEach((d) => { const [x, y] = P(d.x + 0.5, d.y + 0.5, top[d.k]); lab(x, y - 9, d.id, { size: nar ? 13 : 15, weight: 800 }); });
    if (!nar) {
      s.dev.forEach((d) => { if (d.k !== 'host') return; const [x, y] = P(d.x + 0.5, d.y + 0.5, 0); lab(x, y + sc * 0.5 + 13, `${d.ip}/${d.p}`, { size: 13, weight: 700, fill: 'var(--ink)' }); });
      s.links.forEach((l) => [l.a, l.b].forEach((rt) => { const c = X.portIf(l, rt); if (!c) return; const gl = grp[[l.a, l.b].sort().join('|')], [x, y] = P(...along(l, rt, 0.36 + 0.26 * gl.indexOf(l.id)), 0); lab(x, y + 5, c, { size: 13, weight: 700, fill: col }); }));
      s.links.forEach((l) => { if (!l.blk && l.n < 2) return; const [x, y] = P(...along(l, l.a, 0.5), 0); lab(x, y - 6, l.blk ? 'blocked: loop' : `${l.n} cables`, { size: 13, fill: 'var(--mute)' }); });
    }
    g += labels;
    /* ---- side sheets ---- */
    const nb = (t) => String(t).replace(/ /g, ' '); // SVG collapses runs of spaces; columns need them kept
    const wrapN = (pw) => Math.floor((pw - 28) / 7.8), monoN = (pw) => Math.floor((pw - 28) / 8.2);
    const inspector = (x, y, pw, cols) => {
      const rows = [], d = X.Dv(s, sel), l = !d && X.Lk(s, sel), mono = (t, c) => rows.push({ t, m: 1, c }), txt = (t, c) => rows.push({ t, c });
      let title = '';
      if (d && d.k === 'switch') {
        title = `${d.id}: MAC table`;
        const ents = Object.keys(d.mac).map((k) => { const [v, mac] = k.split('|'), lk = X.Lk(s, d.mac[k]); return [v, mac, lk ? X.other(lk, d.id) : '?']; });
        if (!ents.length) { txt('Empty. Until it learns where', 'var(--mute)'); txt('each MAC lives, it floods every', 'var(--mute)'); txt('frame out of every other port.', 'var(--mute)'); }
        else { mono('VLAN  MAC       port to', 'var(--mute)'); ents.slice(0, 6).forEach(([v, mac, to]) => mono(`${v.padEnd(6)}${mac}  ${to}`)); if (ents.length > 6) txt(`…and ${ents.length - 6} more`, 'var(--mute)'); }
        txt(`${X.linksOf(s, d.id).length} of 8 ports cabled`, 'var(--mute)');
      } else if (d && d.k === 'host') {
        title = `${d.id}: ${d.ip}/${d.p}`;
        mono(`network   ${X.netOf(d.ip, d.p)}`); mono(`broadcast ${X.bcOf(d.ip, d.p)}`);
        if (!d.gw) mono('gateway   none', 'var(--mute)');
        else if (!X.same(d.ip, d.gw, d.p)) txt(`Gateway ${d.gw} is off-subnet!`, 'var(--red)');
        else mono(`gateway   ${d.gw}`);
        mono(`MAC       ${d.mac}`);
        const arp = Object.keys(d.arp);
        txt(arp.length ? 'ARP cache (IP → MAC):' : 'ARP cache: empty', 'var(--mute)');
        arp.slice(0, 3).forEach((ip) => mono(`${ip} → ${d.arp[ip]}`));
        if (d.pend.length) txt(`Holding ${d.pend.length} packet${d.pend.length > 1 ? 's' : ''} for ARP`, FC.data);
      } else if (d && d.k === 'router') {
        title = `${d.id}: routing table`;
        const ports = X.linksOf(s, d.id);
        if (!ports.length) txt('No cables yet, so no routes.', 'var(--mute)');
        ports.forEach((o) => { const c = X.cidr(X.portIf(o, d.id)); mono(c ? `${X.netOf(c.ip, c.p)}/${c.p} → ${X.other(o, d.id)}` : `no address → ${X.other(o, d.id)}`, c ? null : 'var(--red)'); });
        if (ports.length) txt('Ports: address and MAC', 'var(--mute)');
        ports.slice(0, 3).forEach((o) => mono(`${X.portIf(o, d.id).split('/')[0] || '—'}  ${X.portMac(o, d.id)}`));
      } else if (l) {
        const Mm = X.MEDIA[l.m], cap = Mm.cap * l.n, len = Math.round(X.dist(X.Dv(s, l.a), X.Dv(s, l.b)) * 10);
        title = `${l.a}–${l.b}: ${Mm.name}${l.n > 1 ? ' ×' + l.n : ''}`;
        txt(`Sends ${cap} frame${cap > 1 ? 's' : ''} per tick${Mm.half ? ', shared' : ' each way'}.`);
        txt(`Queue holds ${X.QMAX}; extra frames drop.`);
        txt(`${len} m long; reach ${Mm.reach * 10} m.`);
        txt(`Delay ${Mm.lat} tick${Mm.lat > 1 ? 's' : ''}${Mm.loss ? '; loses some frames' : ''}.`);
        mono(`waiting →${l.q.ab.length}  ←${l.q.ba.length}`);
        if (l.blk) txt('Blocked: it would close a loop.', 'var(--red)');
        else if (X.trunk(s, l)) txt('Trunk: carries every VLAN.', 'var(--mute)');
        else if (X.Dv(s, l.a).k === 'switch' || X.Dv(s, l.b).k === 'switch') txt(`Access port in VLAN ${l.vlan || 1}.`, 'var(--mute)');
      } else { title = 'Pick something'; txt('Click a device or cable.', 'var(--mute)'); }
      const per = Math.ceil(9 / cols), cw = (pw - 14) / cols, h = 44 + per * 20 + 8;
      let o = NX.sheet(x, y, pw, h) + NX.label(x + 14, y + 27, fit(title, Math.floor((pw - 28) / 9.4)), { anchor: 'start', size: 16, font: 'd', weight: 600, halo: false });
      rows.slice(0, per * cols).forEach((rw, i) => { const c = Math.floor(i / per); o += NX.label(x + 14 + c * cw, y + 52 + (i % per) * 20, fit(rw.m ? nb(rw.t) : rw.t, rw.m ? monoN(cw + 14) : wrapN(cw + 14)), { anchor: 'start', size: 13, font: rw.m ? 'm' : 't', weight: rw.m ? 600 : 700, fill: rw.c || 'var(--ink)', halo: false }); });
      return { g: o, h };
    };
    const LEG = [['data', FC.data], ['ARP request', FC.arp], ['ARP reply', FC.rep], ['broadcast', FC.bc]];
    const legRows = (pw) => { let lx = 14, n = 1; LEG.forEach(([t]) => { const iw = t.length * 7.8 + 30; if (lx + iw > pw - 10) { lx = 14; n++; } lx += iw; }); return n; };
    const pkNeed = (pw) => 41 + 4 * 25 + 4 * 6 + 22 + 6 * 19 + 6 + 4 * 20 + 112 + legRows(pw) * 22 + 8;
    const packet = (x, y, pw, h) => {
      const p = s.pk[wpk], cw = monoN(pw);
      let o = '', yy = y + 27;
      const line = (t, opt = {}) => { o += NX.label(x + 14, yy, t, { anchor: 'start', size: 13, halo: false, weight: 700, ...opt }); yy += 20; };
      if (!p) {
        o += NX.label(x + 14, yy, 'Packet headers', { anchor: 'start', size: 16, font: 'd', weight: 600, halo: false }); yy += 25;
        NX.wrap('Send a packet to open it up. Its outer Ethernet frame is rewritten at every router; the IP packet inside never changes.', wrapN(pw)).forEach((t) => line(t, { fill: 'var(--mute)' }));
        yy += 8;
        const RH = 25, rowsE = [['Ethernet', 'MAC → MAC', '#5a7ec8'], ['IP', 'IP → IP, TTL', col], ['TCP/UDP', 'ports', '#3a9e98'], ['data', '', '#f0b43c']], tot = 4 * RH + 4 * 6, bw = pw - 28;
        rowsE.forEach(([k, v, c], i) => { const rx = x + 14 + i * 10, ry = yy + i * RH; o += `<rect x="${rx}" y="${ry}" width="${bw - 20 * i}" height="${tot - i * (RH + 6)}" rx="5" fill="var(--sheet)"/><rect x="${rx}" y="${ry}" width="${bw - 20 * i}" height="${tot - i * (RH + 6)}" rx="5" fill="${c}" fill-opacity=".18" stroke="${c}" stroke-width="1.6" stroke-dasharray="5 4"/>` + NX.label(rx + 9, ry + 18, nb(`${k.padEnd(9)}${v}`), { anchor: 'start', size: 13, font: 'm', weight: 600, fill: 'var(--mute)', halo: false }); });
      } else {
        const last = p.trail[p.trail.length - 1], stc = p.st === 'ok' ? 'var(--good)' : p.st === 'drop' ? 'var(--red)' : 'var(--mute)';
        o += NX.label(x + 14, yy, `Packet #${p.id}: ${p.from} → ${p.to}`, { anchor: 'start', size: 16, font: 'd', weight: 600, halo: false });
        o += NX.label(x + pw - 14, yy, p.st === 'ok' ? 'delivered' : p.st === 'drop' ? 'dropped' : 'in flight', { anchor: 'end', size: 13, weight: 800, fill: stc, halo: false });
        yy += 14;
        const RH = 25, PAD = 6, rowsT = [
          ['Ethernet', last ? `${last.sm} → ${last.dm}` : 'not framed yet', '#5a7ec8'],
          ['IP', `${p.si} → ${p.di} TTL ${last ? last.ttl : 64}`, col],
          [p.pr, p.pr === 'UDP' ? 'port 5004 → 5004' : `port ${49152 + (p.id % 97)} → 80`, '#3a9e98'],
          ['data', p.pr === 'UDP' ? '"backup chunk"' : '"hello"', '#f0b43c']];
        const tot = 4 * RH + 4 * PAD, bw = pw - 28;
        rowsT.forEach(([k, v, c], i) => {
          const rx = x + 14 + i * 10, ry = yy + i * RH, rw = bw - 20 * i, rh = tot - i * (RH + PAD);
          o += `<rect x="${rx}" y="${ry}" width="${rw}" height="${rh}" rx="5" fill="var(--sheet)"/><rect x="${rx}" y="${ry}" width="${rw}" height="${rh}" rx="5" fill="${c}" fill-opacity=".2" stroke="${c}" stroke-width="1.8"/>`;
          o += NX.label(rx + 9, ry + 18, fit(nb(`${k.padEnd(cw >= 36 ? 9 : k.length + 1)}${v}`), Math.floor((rw - 18) / 8.2)), { anchor: 'start', size: 13, font: 'm', weight: 700, halo: false });
        });
        yy += tot + 22;
        const y0 = yy, cx = (c) => x + 14 + c * 8.1;
        if (p.trail.length) {
          const cell = (c, t, e = {}) => { o += NX.label(cx(c), yy, t, { anchor: 'start', size: 13, font: 'm', weight: 600, halo: false, ...e }); };
          const full = cw >= 36;
          [[0, 'hop'], [4, 'sent by'], [13, 'src MAC'], [23, 'dst MAC'], [33, 'TTL']].forEach(([c, t]) => { if (c < 13 || full) cell(c, t, { fill: 'var(--mute)' }); });
          yy += 19;
          const tr = p.trail.slice(-4), base = p.trail.length - tr.length;
          tr.forEach((hp, i) => {
            const prev = i ? tr[i - 1] : base ? p.trail[base - 1] : null, chg = (k) => (prev && prev[k] !== hp[k] ? { fill: col, weight: 800 } : {});
            cell(0, String(base + i + 1)); cell(4, hp.by);
            if (full) { cell(13, hp.sm, chg('sm')); cell(23, hp.dm, chg('dm')); cell(33, String(hp.ttl), chg('ttl')); } else cell(9, `${hp.sm} → ${hp.dm}`, chg('dm'));
            yy += 19;
          });
          if (p.trail.length > 1) line(fit(nb(`IP ${p.si} → ${p.di} every hop`), cw), { font: 'm', weight: 700, fill: 'var(--good)' });
        } else line('Not on the wire yet.', { fill: 'var(--mute)' });
        yy = Math.max(yy, y0 + 19) + 6;
        const dl = NX.wrap(`Dropped: ${p.why}.`, wrapN(pw));
        if (p.st === 'drop') dl.slice(0, 4).forEach((t, i) => line(i === 3 && dl.length > 4 ? fit(t + ' …', wrapN(pw)) : t, { fill: 'var(--red)' }));
      }
      { // how far each kind of device opens the frame: the layer model in one picture
        const yb = y + h - 24 - (legRows(pw) - 1) * 22 - 104, lw = 64, cwid = (pw - 28 - lw) / 4, LC = ['#5a7ec8', col, '#3a9e98', '#f0b43c'];
        const nm = cwid >= 76 ? ['Ethernet', 'IP', 'TCP/UDP', 'data'] : ['Eth', 'IP', 'port', 'data'];
        o += NX.label(x + 14, yb + 14, 'How far each device opens it', { anchor: 'start', size: 13, weight: 800, fill: 'var(--mute)', halo: false });
        [['Switch', 1], ['Router', 2], ['Host', 4]].forEach(([who, k], r) => {
          const ry = yb + 24 + r * 26;
          o += NX.label(x + 14, ry + 15, who, { anchor: 'start', size: 13, weight: 700, halo: false });
          nm.forEach((t, i) => { const cx0 = x + 14 + lw + i * cwid, on = i < k; o += `<rect x="${cx0.toFixed(1)}" y="${ry}" width="${(cwid - 5).toFixed(1)}" height="21" rx="4" fill="${on ? LC[i] : 'none'}" fill-opacity=".3" stroke="${LC[i]}" stroke-width="1.5"${on ? '' : ' stroke-dasharray="3 3"'}/>` + NX.label(cx0 + (cwid - 5) / 2, ry + 15, t, { size: 13, weight: on ? 800 : 600, fill: on ? 'var(--ink)' : 'var(--mute)', halo: false }); });
        });
      }
      yy = y + h - 16 - (legRows(pw) - 1) * 22;
      let lx = x + 14;
      LEG.forEach(([t, c]) => {
        const iw = t.length * 7.8 + 30;
        if (lx + iw > x + pw - 10) { lx = x + 14; yy += 22; }
        o += `<circle cx="${lx + 7}" cy="${yy - 5}" r="6.5" fill="${c}" stroke="#fff" stroke-width="1.4"/>` + NX.label(lx + 18, yy, t, { anchor: 'start', size: 13, weight: 700, halo: false, fill: 'var(--mute)' });
        lx += iw;
      });
      return NX.sheet(x, y, pw, h) + o;
    };
    const mapW = Math.min(mw, Math.ceil(15 * sc + 36)), dx = Math.floor((mw - mapW) / 2);
    g = `<g transform="translate(${dx},0)">${g}</g>`;
    let H;
    if (wide) {
      const iw = mw - 30, a = inspector(16, I.h + 2, iw, iw >= 600 ? 2 : 1), px = mw + 4, pw = w - px - 18, lb = I.h + 2 + a.h;
      const ph = Math.max(pkNeed(pw), lb - 64);
      g += a.g + packet(px, 64, pw, ph); H = Math.max(lb, 64 + ph) + 22;
    } else if (w >= 600) {
      const pw = Math.floor((w - 16 * 2 - 16) / 2), a = inspector(16, I.h + 2, pw, 1), ph = Math.max(pkNeed(pw), a.h);
      g += a.g + packet(16 + pw + 16, I.h + 2, pw, ph); H = I.h + 2 + ph + 22;
    } else {
      const pw = w - 30, a = inspector(14, I.h + 2, pw, 1), ph = pkNeed(pw);
      g += a.g + packet(14, I.h + 2 + a.h + 16, pw, ph); H = I.h + 2 + a.h + 16 + ph + 20;
    }
    /* ---- controls ---- */
    const cost = (k) => (s.budget != null ? ` ${k}` : '');
    const tb = (id, label) => btn(label, `data-ui="${ja({ tool: id, from: null, hv: s.v })}"`, { on: tool === id });
    let c = '<h4>Build</h4>' + tb('pick', 'Pick') + tb('switch', 'Switch' + cost(X.COST.switch)) + tb('router', 'Router' + cost(X.COST.router)) + (s.mode === 'sandbox' ? tb('host', 'Host') : '')
      + tb('copper', 'Copper' + cost(X.MEDIA.copper.cost)) + tb('fibre', 'Fibre' + cost(X.MEDIA.fibre.cost)) + tb('wifi', 'Wi-Fi' + cost(X.MEDIA.wifi.cost))
      + (s.mode === 'sandbox' || L.win === 'split' ? tb('v1', 'VLAN 1') + tb('v10', 'VLAN 10') + tb('v20', 'VLAN 20') : '') + tb('del', 'Remove');
    c += '<h4>Traffic</h4>';
    const sb = (a, label) => btn(label, `data-a="send" data-p="${ja(a)}"`, { off: !!X.check(s, { type: 'send', ...a }) });
    if (s.mode === 'challenge' && L.sends) c += L.sends.map(([a, b]) => sb({ from: a, to: b }, `Send ${a} → ${b}`)).join('');
    if (L.script) c += btn(L.win === 'burst' ? 'Start the backup burst' : 'Start the office chatter', 'data-a="start"', { off: s.t0 >= 0 });
    if (s.mode === 'sandbox') {
      const hs = s.dev.filter((d) => d.k === 'host'), src = X.Dv(s, sel) && X.Dv(s, sel).k === 'host' ? X.Dv(s, sel) : hs[0];
      if (src) { const others = hs.filter((d) => d !== src).slice(0, 4); c += others.map((o) => sb({ from: src.id, to: o.id }, `${src.id} → ${o.id}`)).join('') + sb({ from: src.id, to: 'bc' }, `${src.id} broadcasts`) + (others[0] ? sb({ from: src.id, to: others[0].id, n: 6 }, `Burst ${src.id} → ${others[0].id} ×6`) : ''); }
    }
    const sd = X.Dv(s, sel), sl = !sd && X.Lk(s, sel);
    if (sd && sd.k === 'host') {
      c += `<h4>Configure ${esc(sd.id)}</h4>` + pick('IP', 'cfg', { id: sd.id, f: 'ip' }, X.choices(s, sd.id, 'ip').map((v) => [v, v]), sd.ip)
        + pick('Mask', 'cfg', { id: sd.id, f: 'p' }, X.choices(s, sd.id, 'p').map((v) => [v, '/' + v]), sd.p)
        + pick('Gateway', 'cfg', { id: sd.id, f: 'gw' }, X.choices(s, sd.id, 'gw').map((v) => [v, v || 'none']), sd.gw);
    } else if (sd && sd.k === 'router' && X.linksOf(s, sd.id).length) {
      c += `<h4>Configure ${esc(sd.id)}'s ports</h4>` + X.linksOf(s, sd.id).map((o) => pick(`to ${X.other(o, sd.id)}`, 'cfg', { id: o.id, f: 'if', r: sd.id }, X.choices(s, o.id, 'if', sd.id).map((v) => [v, v || 'no address']), X.portIf(o, sd.id))).join('');
    } else if (sl) {
      c += `<h4>Cable ${esc(sl.a)}–${esc(sl.b)}</h4>` + pick('Media', 'media', { id: sl.id }, Object.keys(X.MEDIA).filter((m) => m === sl.m || !X.check(s, { type: 'media', id: sl.id, value: m })).map((m) => [m, X.MEDIA[m].name]), sl.m);
      if (X.trunk(s, sl)) c += btn('Bundle another cable', `data-a="bundle" data-p="${ja({ id: sl.id, d: 1 })}"`, { off: !!X.check(s, { type: 'bundle', id: sl.id, d: 1 }) }) + (sl.n > 1 ? btn('Remove one cable', `data-a="bundle" data-p="${ja({ id: sl.id, d: -1 })}"`) : '');
      else if (X.Dv(s, sl.a).k === 'switch' || X.Dv(s, sl.b).k === 'switch') c += pick('VLAN', 'vlan', { id: sl.id }, [1, 10, 20].map((v) => [v, 'VLAN ' + v]), sl.vlan || 1).replace('data-a="vlan" data-p="' + ja({ id: sl.id }) + '"', `data-a="vlan" data-p="${ja({ id: sl.id })}" name="v"`);
    }
    if (s.quiz) {
      const q = X.quizOf(s);
      c += `<h4>Predict</h4><p style="width:100%;margin:0;font:700 15px/1.4 var(--ft)">${esc(q.q)}</p>` + q.opts.map((t, i) => btn(t, `data-a="answer" data-p="${ja({ i })}"`, { on: s.quiz.pick === i, off: s.quiz.pick >= 0 })).join('')
        + (s.quiz.pick >= 0 ? `<p style="width:100%;margin:0;font:700 14px var(--ft);color:${s.quiz.ok ? 'var(--good)' : 'var(--red)'}">${s.quiz.ok ? 'Correct.' : `The answer: ${esc(q.opts[q.ans] || '')}.`}</p>` : '');
    }
    /* ---- the teaching voice ---- */
    let say;
    if (from) say = `${X.MEDIA[tool].name} from ${from}: now click the device to cable it to. Faded ones are out of reach (${X.MEDIA[tool].reach * 10} m), out of ports or over budget.`;
    else if (tool !== 'pick' && ui.hv === s.v) say = { switch: 'Click an empty tile to place a switch: it joins cables into one LAN and learns which MAC is behind each port.', router: 'Click an empty tile to place a router: each of its ports is a separate subnet, and broadcasts stop at it.', host: 'Click an empty tile to place a desk.', copper: 'Copper: click the first device to cable. 1 frame per tick, reaches 100 m, cheap.', fibre: 'Fibre: click the first device to cable. 4 frames per tick, reaches kilometres, costs the most.', wifi: 'Wi-Fi: click the first device. Cheap and cable-free, but 1 shared frame per tick, slower, reaches 40 m and loses some frames.', v1: 'Click a cable on a switch to put that port back in VLAN 1.', v10: 'Click a cable on a switch to put that port in VLAN 10.', v20: 'Click a cable on a switch to put that port in VLAN 20.', del: 'Click a device or cable to remove it. Pieces that belong to the level stay.' }[tool];
    else say = s.note || L.hint;
    const sp = X.spent(s), st = [];
    if (s.mode === 'challenge') {
      if (L.win === 'burst') st.push({ label: 'frames delivered', value: `${s.ok} / ${L.need}` }, { label: 'dropped (2 allowed)', value: s.dropped });
      else if (L.win === 'split') st.push({ label: 'delivered', value: `${s.ok} / 2` }, { label: 'broadcast leaks', value: s.leaks });
      else st.push({ label: 'delivered', value: `${s.ok} / 2` }, { label: 'dropped (3 lose)', value: s.dropped });
      st.push({ label: 'credits spent', value: `${sp} / ${s.budget}` });
    } else st.push({ label: 'delivered', value: s.ok }, { label: 'dropped', value: s.dropped }, { label: 'broadcast domains', value: dm.count });
    st.push({ label: 'tick', value: s.t });
    return { svg: g, h: Math.ceil(H), controls: c, say, stats: st };
  }

  /* A guided first level: numbered steps and a ring on the next thing to tap (the kit draws both). */
  function guide(s, ctx) {
    const ui = ctx.ui || {}, tool = TOOLS[ui.tool] ? ui.tool : 'pick', q = (v) => `'${JSON.stringify(v).replace(/'/g, "\\'")}'`;
    const sentBy = (a, b) => s.okBy[a + '>' + b] || Object.values(s.pk).some((p) => p.from === a && p.to === b);
    if (s.mode === 'sandbox') {
      const A = X.Dv(s, 'A'), B = X.Dv(s, 'B'), C = X.Dv(s, 'C');
      if (!A || !B || !C) return null;
      const steps = [{ t: 'Tap "A → B" under Traffic: two desks on the same switch.', done: sentBy('A', 'B') },
        { t: 'Press Run and watch ARP ask for B, then the packet cross the switch.', done: !!s.okBy['A>B'] },
        { t: 'Now tap "A → C": C sits in another subnet behind SW2. Run it and read why it fails.', done: sentBy('A', 'C') }];
      const k = steps.findIndex((x) => !x.done);
      const next = k === 0 ? `.nxs-ctl [data-a="send"][data-p=${q({ from: 'A', to: 'B' })}]` : k === 1 ? '.nxs-acts [data-host="run"]' : k === 2 ? `.nxs-ctl [data-a="send"][data-p=${q({ from: 'A', to: 'C' })}]` : null;
      return { steps, next };
    }
    if (s.level !== 0) return null;
    const sw = s.dev.find((d) => d.k === 'switch'), linked = (id) => !!sw && X.linksOf(s, id).some((l) => X.other(l, id) === sw.id);
    const from = X.MEDIA[tool] && ui.from && ui.fromNb === s.nb ? ui.from : null;
    const steps = [
      { t: 'Tap "Switch" under Build, then tap an empty floor tile to place it.', done: !!sw },
      { t: 'Tap "Copper", then tap desk A and then the switch.', done: linked('A') },
      { t: 'Cable desk B the same way: tap B, then the switch.', done: linked('B') },
      { t: 'Cable desk C too, so every desk is on the LAN.', done: linked('C') },
      { t: 'Predict where the switch sends A\'s first frame (under Predict).', done: !!s.quiz && s.quiz.pick >= 0 },
      { t: 'Tap "Send A → B", then press Run and watch it arrive.', done: !!s.okBy['A>B'] },
      { t: 'Tap "Send B → A" and press Run again.', done: !!s.okBy['B>A'] },
    ];
    const k = steps.findIndex((x) => !x.done);
    let next = null;
    if (k === 0) next = tool === 'switch' ? '.nxs-stage [data-a="place"]' : `.nxs-ctl [data-ui*='"tool":"switch"']`;
    else if (k >= 1 && k <= 3) {
      const id = 'ABC'[k - 1];
      next = tool !== 'copper' ? `.nxs-ctl [data-ui*='"tool":"copper"']` : !from ? `.nxs-stage [data-ui*='"from":"${id}"']` : from === id ? `.nxs-stage [data-a="link"][data-p*='"b":"${sw.id}"']` : `.nxs-stage [data-ui*='"from":null']`;
    } else if (k === 4) next = '.nxs-ctl [data-a="answer"]';
    else if (k === 5 || k === 6) { const [a, b] = k === 5 ? ['A', 'B'] : ['B', 'A']; next = sentBy(a, b) ? '.nxs-acts [data-host="run"]' : `.nxs-ctl [data-a="send"][data-p=${q({ from: a, to: b })}]`; }
    return { steps, next };
  }

  NX.registerSim({
    id: ID, title: 'Packet Router Tycoon', engine,
    howto: {
      tap: 'Pick a tool under Build (Switch, Router, a cable type), then tap the floor or a device. With Pick, tap a device or cable to configure it. Send queues a packet; Run or Step moves it hop by hop.',
      win: 'Deliver the packets the goal asks for. Three dropped packets lose the level, and the verdict names why each one died.',
      sandboxWin: 'No score here. Try: send A → B, then A → C across the two subnets and read why it fails until a router joins them.',
      levels: [{ tap: 'Follow the numbered steps above the controls: place a switch, cable A, B and C to it, then send and press Run.' }, {}, {}, {}],
      terms: [['switch', 'joins cables into one LAN and learns which MAC address sits behind each port'], ['router', 'joins different subnets; every port is its own subnet'], ['MAC table', "the switch's list of which address is on which port"], ['ARP', 'a broadcast asking "who has this IP?" so a host can learn its MAC'], ['subnet /24', 'addresses that share their first three numbers']],
    },
    sandbox: 'Lay switches, routers and cables, address the desks, and send. Watch MAC tables fill, ARP ask, and routers rewrite the Ethernet header while IP rides through.',
    view: { tickMs: 560, render, guide },
  });
})(typeof window !== 'undefined' ? window : globalThis);

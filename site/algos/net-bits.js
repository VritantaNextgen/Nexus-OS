/* Algorithm Lab, group "net-bits": addresses, routing, error detection and correction,
   framing and line coding. Contract: docs/ALGO_BRIEF.md. Conventions: docs/algo_specs/net-bits.md. */
(function () {
  'use strict';
  const A = (typeof window !== 'undefined' ? window : globalThis).NXALGO;
  const { H } = A;

  /* ---------- shared helpers. An IPv4 address is a plain integer from 0 to 2^32 - 1. ---------- */
  const TWO32 = 4294967296;
  function parseIp(s) {
    const p = String(s).trim().split('.');
    if (p.length !== 4 || p.some((x) => !/^\d{1,3}$/.test(x) || Number(x) > 255)) {
      throw new Error(`"${s}" is not a dotted address such as 192.168.1.1`);
    }
    return p.reduce((acc, x) => acc * 256 + Number(x), 0);
  }
  function octets(n) {
    return [Math.floor(n / 16777216) % 256, Math.floor(n / 65536) % 256, Math.floor(n / 256) % 256, n % 256];
  }
  function ipStr(n) { return octets(n).join('.'); }
  function bin8(x) { return x.toString(2).padStart(8, '0'); }
  function hex(n, w) { return n.toString(16).padStart(w, '0'); }
  function sizeOf(p) { return Math.pow(2, 32 - p); }
  function parseCidr(s, lo, hi) {
    const m = /^\s*(\d{1,3}(?:\.\d{1,3}){3})\/(\d{1,2})\s*$/.exec(String(s));
    if (!m) throw new Error(`"${s}" must look like 10.0.0.0/8`);
    const p = Number(m[2]);
    if (p < lo || p > hi) throw new Error(`the prefix in "${s}" must be from ${lo} to ${hi}`);
    const size = sizeOf(p), net = Math.floor(parseIp(m[1]) / size) * size;
    return { text: ipStr(net) + '/' + p, net, p, size };
  }

  /* ---------- 1. subnet calculator ---------- */
  A.add({
    id: 'subnet-calc', name: 'Subnet calculator (network, broadcast, hosts)', domain: 'net', skill: 'net.addressing', view: 'array', family: 'Addressing',
    summary: 'Given an address and a prefix length such as 192.168.1.130/26, work out the block that address belongs to: the network address (the first address of the block), the broadcast address (the last one), the range of usable host addresses and the number of hosts. The key idea is bitwise. The mask keeps the network bits, so network = address AND mask, and the remaining bits name the hosts. This lab accepts prefixes from /8 to /30. A /31 (a point-to-point link, RFC 3021) and a /32 (one host) follow other rules, so they are left out. Use it whenever you plan or check a subnet.',
    complexity: [['Time', 'O(1): a fixed 32-bit calculation'], ['Space', 'O(1)']],
    code: [
      'mask = prefix ones followed by zeros (32 bits in all)',
      'network = address AND mask, octet by octet',
      'wildcard = NOT mask (these are the host bits)',
      'broadcast = network OR wildcard',
      'first host = network + 1; last host = broadcast - 1',
      'hosts = 2^(32 - prefix) - 2',
    ],
    inputs: [{ key: 'addr', label: 'Address and prefix (a.b.c.d/p)', type: 'text', default: '192.168.1.130/26', max: 18 }],
    presets: [
      { label: 'Class C style block', values: { addr: '192.168.1.130/26' } },
      { label: 'Point-to-point link (/30)', values: { addr: '10.0.0.5/30' } },
      { label: 'Large block (/8)', values: { addr: '10.20.30.40/8' } },
    ],
    run({ addr }) {
      const m = /^\s*(\d{1,3}(?:\.\d{1,3}){3})\/(\d{1,2})\s*$/.exec(String(addr));
      if (!m) throw new Error('Write an address and a prefix such as 192.168.1.130/26');
      const p = Number(m[2]);
      if (p < 8 || p > 30) throw new Error('The prefix must be from 8 to 30');
      const a = parseIp(m[1]), size = sizeOf(p), net = Math.floor(a / size) * size;
      const bc = net + size - 1, mask = TWO32 - size, wild = size - 1, hostBits = 32 - p, hosts = size - 2;
      const o = octets(a), mo = octets(mask), no = octets(net);
      const frames = [], rows = [];
      const addRow = (label, n, hl) => rows.push({ label, cells: octets(n), hl: hl || {}, idx: false });
      const snap = (line, note) => frames.push({ line, note, rows: rows.slice() });
      addRow('address', a);
      snap(-1, `Address ${ipStr(a)} with prefix /${p}. The first ${p} bits name the network, and the last ${hostBits} bits name the hosts.`);
      addRow('mask', mask);
      snap(0, `The mask is ${p} ones followed by ${hostBits} zeros. In dotted form it is ${ipStr(mask)}.`);
      addRow('network', net, { 0: 'write', 1: 'write', 2: 'write', 3: 'write' });
      snap(1, `Network = address AND mask, one octet at a time. The last octet is ${o[3]} AND ${mo[3]} = ${no[3]}, because ${bin8(o[3])} AND ${bin8(mo[3])} = ${bin8(no[3])}.`);
      addRow('wildcard', wild);
      snap(2, `Flip every mask bit. These are the host bits: ${ipStr(wild)}.`);
      addRow('broadcast', bc);
      snap(3, `Broadcast = network OR host bits, so every host bit is 1: ${ipStr(bc)}.`);
      addRow('first host', net + 1);
      addRow('last host', bc - 1);
      snap(4, `First host = network + 1 = ${ipStr(net + 1)}. Last host = broadcast − 1 = ${ipStr(bc - 1)}.`);
      snap(5, `Hosts = 2^${hostBits} − 2 = ${size} − 2 = ${hosts}. The network and broadcast addresses are never given to a host.`);
      snap(-1, `Result: block ${ipStr(net)}/${p} with ${hosts} usable hosts.`);
      return {
        frames,
        result: { network: `${ipStr(net)}/${p}`, mask: ipStr(mask), broadcast: ipStr(bc), first: ipStr(net + 1), last: ipStr(bc - 1), hosts },
      };
    },
    gen(r) { return { addr: H.ints(r, 4, 0, 255).join('.') + '/' + (8 + Math.floor(r() * 23)) }; },
    tests: [
      { input: { addr: '192.168.1.130/26' }, expect: { network: '192.168.1.128/26', mask: '255.255.255.192', broadcast: '192.168.1.191', first: '192.168.1.129', last: '192.168.1.190', hosts: 62 } },
      { input: { addr: '10.0.0.5/30' }, expect: { network: '10.0.0.4/30', mask: '255.255.255.252', broadcast: '10.0.0.7', first: '10.0.0.5', last: '10.0.0.6', hosts: 2 } },
      { input: { addr: '172.16.0.0/16' }, expect: { network: '172.16.0.0/16', mask: '255.255.0.0', broadcast: '172.16.255.255', first: '172.16.0.1', last: '172.16.255.254', hosts: 65534 } },
      { input: { addr: '10.20.30.40/8' }, expect: { network: '10.0.0.0/8', mask: '255.0.0.0', broadcast: '10.255.255.255', first: '10.0.0.1', last: '10.255.255.254', hosts: 16777214 } },
    ],
  });

  /* ---------- 2. VLSM allocation ---------- */
  A.add({
    id: 'vlsm', name: 'VLSM allocation', domain: 'net', skill: 'net.addressing', view: 'table', family: 'Addressing',
    summary: 'Split one block into subnets of different sizes, so that each subnet wastes little space. Sort the requests from largest to smallest. Round each need up to a power of two that leaves room for the network and broadcast addresses, then hand out the blocks one after another from the start of the base block. Largest first keeps every block lined up on its own boundary. If the blocks do not add up to the space available, there is no answer.',
    complexity: [['Time', 'O(k log k) to sort k needs'], ['Space', 'O(k)']],
    code: [
      'sort the needs from largest to smallest (ties keep their order)',
      'next = first address of the base block',
      'for each need n: block = smallest power of 2 that is at least n + 2',
      '  if next + block is past the end of the base block: stop, no answer',
      '  give next .. next + block - 1 to this subnet; next = next + block',
      'done: the subnets, in the order they were given out',
    ],
    inputs: [
      { key: 'base', label: 'Base block (a.b.c.d/p)', type: 'text', default: '192.168.1.0/24', max: 18 },
      { key: 'needs', label: 'Hosts needed per subnet', type: 'numbers', default: '50 25 10 2', max: 8, min: 0, lo: 1, hi: 500, int: true },
    ],
    presets: [
      { label: 'Four subnets, one base', values: { base: '192.168.1.0/24', needs: '50 25 10 2' } },
      { label: 'Exact fit', values: { base: '10.0.0.0/25', needs: '60 60' } },
      { label: 'Does not fit', values: { base: '10.0.0.0/26', needs: '30 30 2' } },
    ],
    run({ base, needs }) {
      const b = parseCidr(base, 8, 30), cap = sizeOf(b.p), cols = ['Hosts needed', 'Block size', 'Prefix', 'Subnet'];
      const blockOf = (n) => { let k = 2; while (Math.pow(2, k) < n + 2) k++; return { size: Math.pow(2, k), prefix: 32 - k }; };
      const order = needs.map((_, i) => i).sort((x, y) => needs[y] - needs[x] || x - y);
      const frames = [], rows = [], out = [];
      const hlRow = (r, kind) => { const h = {}; for (let c = 0; c < 4; c++) h[r + ',' + c] = kind; return h; };
      const snap = (line, note, hl, vars) => frames.push({ line, note, cols, rows: rows.slice(), hl: hl || {}, vars: vars || {} });
      let next = b.net, ok = true;
      snap(-1, `Base block ${b.text} has ${cap} addresses. Each subnet gets its own block, with no overlaps.`, {}, { next: ipStr(next) });
      snap(0, needs.length ? `Sort the needs from largest to smallest: ${order.map((i) => needs[i]).join(', ')}. Ties keep their input order.` : 'There are no needs, so there is nothing to allocate.', {}, { next: ipStr(next) });
      for (const i of order) {
        const n = needs[i], blk = blockOf(n);
        rows.push([n, blk.size, '/' + blk.prefix, '…']);
        const r = rows.length - 1;
        snap(2, `Need ${n}: ${n} hosts plus the network and broadcast addresses is ${n + 2}. The smallest power of two that holds that is ${blk.size}, so the prefix is /${blk.prefix}.`, hlRow(r, 'compare'), { next: ipStr(next) });
        if (next + blk.size > b.net + cap) {
          rows[r] = [n, blk.size, '/' + blk.prefix, 'no room'];
          snap(3, `Only ${b.net + cap - next} addresses are left, and this block needs ${blk.size}. The needs do not all fit, so there is no answer.`, hlRow(r, 'miss'), { next: ipStr(next) });
          ok = false;
          break;
        }
        const subnet = ipStr(next) + '/' + blk.prefix;
        rows[r] = [n, blk.size, '/' + blk.prefix, subnet];
        out.push(subnet);
        next += blk.size;
        snap(4, `${subnet} covers ${ipStr(next - blk.size)} to ${ipStr(next - 1)}. The next free address is ${ipStr(next)}.`, hlRow(r, 'done'), { next: ipStr(next) });
      }
      snap(5, ok ? `All ${needs.length} subnets fit. Allocation order: ${out.join(', ') || 'none'}.` : 'No answer: the needs are larger than the base block.', {}, { next: ipStr(next) });
      return { frames, result: ok ? out : null };
    },
    gen(r) {
      return {
        base: `10.${H.ints(r, 1, 0, 255)[0]}.0.0/${16 + Math.floor(r() * 9)}`,
        needs: H.ints(r, 1 + Math.floor(r() * 5), 1, 120),
      };
    },
    tests: [
      { input: { base: '192.168.1.0/24', needs: [50, 25, 10, 2] }, expect: ['192.168.1.0/26', '192.168.1.64/27', '192.168.1.96/28', '192.168.1.112/30'] },
      { input: { base: '10.0.0.0/28', needs: [2, 2, 2] }, expect: ['10.0.0.0/30', '10.0.0.4/30', '10.0.0.8/30'] },
      { input: { base: '10.0.0.0/30', needs: [2, 2] }, expect: null },
      { input: { base: '10.0.0.0/24', needs: [] }, expect: [] },
    ],
  });

  /* ---------- 3. route summarisation (supernetting) ---------- */
  A.add({
    id: 'supernet', name: 'Route summarisation (supernetting)', domain: 'net', skill: 'net.addressing', view: 'array', family: 'Addressing',
    summary: 'Replace several neighbouring routes with one shorter route, so that a router keeps a smaller table. Find the longest prefix that all the routes share: start at the shortest prefix in the list and shorten it until every network agrees on those leading bits. The summary can also cover addresses that no listed route covers, so check the gaps before you rely on it.',
    complexity: [['Time', 'O(32 × n): at most 32 prefix lengths are tried, each checked against n routes'], ['Space', 'O(n)']],
    code: [
      'L = shortest prefix length in the list',
      'while not every network has the same first L bits:',
      '  L = L - 1',
      'summary = the shared first L bits, followed by zeros, with prefix L',
      'done: the summary route, and any gap it covers',
    ],
    inputs: [{ key: 'routes', label: 'Routes (a.b.c.d/p, comma separated)', type: 'text', default: '10.0.0.0/24, 10.0.1.0/24, 10.0.2.0/24, 10.0.3.0/24', max: 120 }],
    presets: [
      { label: 'Two halves of one block', values: { routes: '10.0.0.0/25, 10.0.0.128/25' } },
      { label: 'Not contiguous (a gap)', values: { routes: '192.168.1.0/24, 192.168.2.0/24' } },
    ],
    run({ routes }) {
      const list = String(routes).split(',').map((x) => x.trim()).filter(Boolean).map((x) => parseCidr(x, 8, 30));
      if (!list.length) {
        return { frames: [{ line: -1, note: 'No routes were given, so there is nothing to summarise.', rows: [] }, { line: 3, note: 'No answer.', rows: [] }], result: null };
      }
      const frames = [];
      const rowsFor = (extra) => list.map((e, i) => ({ label: 'route ' + (i + 1) + ' /' + e.p, cells: octets(e.net), hl: {}, idx: false })).concat(extra || []);
      const keyOf = (e, len) => Math.floor(e.net / Math.pow(2, 32 - len));
      let L = Math.min(...list.map((e) => e.p));
      frames.push({ line: -1, note: `${list.length} route${list.length > 1 ? 's' : ''}. A summary must start with bits that every network shares, so start from the shortest prefix in the list (/${L}) and test it.`, rows: rowsFor(), vars: { 'prefix length': L } });
      while (!list.every((e) => keyOf(e, L) === keyOf(list[0], L))) {
        frames.push({ line: 1, note: `Not every network has the same first ${L} bits. Make the summary one bit shorter: /${L - 1}.`, rows: rowsFor(), vars: { 'prefix length': L } });
        L--;
      }
      const size = sizeOf(L), sumNet = Math.floor(list[0].net / size) * size, summary = ipStr(sumNet) + '/' + L;
      const iv = list.map((e) => [e.net, e.net + e.size - 1]).sort((x, y) => x[0] - y[0]);
      let covered = 0, cur = null;
      for (const [s, t] of iv) {
        if (cur && s <= cur[1] + 1) cur[1] = Math.max(cur[1], t);
        else { if (cur) covered += cur[1] - cur[0] + 1; cur = [s, t]; }
      }
      if (cur) covered += cur[1] - cur[0] + 1;
      const gap = covered === size
        ? 'The listed routes cover the whole summary, so it is exact.'
        : `The summary covers ${size} addresses, but the listed routes cover only ${covered}. The other ${size - covered} would also be sent to this router, so check that they are unused.`;
      frames.push({
        line: 3,
        note: `All networks share the first ${L} bits. Summary: ${summary}. ${gap}`,
        rows: rowsFor([{ label: 'summary', cells: octets(sumNet), hl: { 0: 'done', 1: 'done', 2: 'done', 3: 'done' }, idx: false }]),
        vars: { 'prefix length': L },
      });
      return { frames, result: summary };
    },
    gen(r) {
      const k = 1 + Math.floor(r() * 4), parts = [];
      for (let i = 0; i < k; i++) {
        const third = Math.floor(r() * 8), p = r() < 0.5 ? 24 : 25;
        const fourth = p === 25 && r() < 0.5 ? 128 : 0;
        parts.push(`10.0.${third}.${fourth}/${p}`);
      }
      return { routes: parts.join(', ') };
    },
    tests: [
      { input: { routes: '10.0.0.0/24, 10.0.1.0/24, 10.0.2.0/24, 10.0.3.0/24' }, expect: '10.0.0.0/22' },
      { input: { routes: '192.168.1.0/24, 192.168.2.0/24' }, expect: '192.168.0.0/22' },
      { input: { routes: '10.1.2.0/24' }, expect: '10.1.2.0/24' },
      { input: { routes: '10.0.0.0/25, 10.0.0.128/25' }, expect: '10.0.0.0/24' },
      { input: { routes: '' }, expect: null },
    ],
  });

  /* ---------- 4. longest prefix match ---------- */
  A.add({
    id: 'longest-prefix', name: 'Longest prefix match', domain: 'net', skill: 'net.routing', view: 'table', family: 'Routing',
    summary: 'Choose where to send a packet when several routing entries match its destination. An entry matches when the destination AND the entry mask equals the entry network address. Among all matches, the longest prefix has the most fixed bits, so it is the most specific and wins. A default route 0.0.0.0/0 matches every address and serves as the fallback. If two matching routes have the same length, this lab keeps the one listed first. Routers make this choice for every packet they forward.',
    complexity: [['Time', 'O(n) for n entries (a linear scan)'], ['Space', 'O(1) beyond the table']],
    code: [
      'best = none',
      'for each route in the table:',
      '  if the destination is not inside the route, skip it',
      '  if best is none or this prefix is longer than best: best = this route',
      'done: forward to best (or report no route if none matched)',
    ],
    inputs: [
      { key: 'table', label: 'Routing table (a.b.c.d/p HOP, comma separated)', type: 'text', default: '10.0.0.0/8 A, 10.1.0.0/16 B, 10.1.2.0/24 C, 0.0.0.0/0 D', max: 160 },
      { key: 'addr', label: 'Destination address', type: 'text', default: '10.1.2.9', max: 15 },
    ],
    presets: [
      { label: 'Middle match', values: { addr: '10.1.9.9' } },
      { label: 'No default route, no match', values: { table: '10.0.0.0/8 A, 10.1.0.0/16 B', addr: '192.0.2.1' } },
    ],
    run({ table, addr }) {
      const entries = String(table).split(',').map((x) => x.trim()).filter(Boolean).map((x) => {
        const t = x.split(/\s+/);
        if (t.length !== 2) throw new Error(`"${x}": write each route as 10.0.0.0/8 A (the route, then the next hop)`);
        const c = parseCidr(t[0], 0, 32);
        return { text: c.text, net: c.net, p: c.p, size: c.size, hop: t[1] };
      });
      const dest = parseIp(addr);
      const cols = ['Route', 'Next hop', 'Contains address?', 'Prefix length'];
      const frames = [], rows = [];
      const rowHl = (i, kind) => ({ [i + ',0']: kind, [i + ',1']: kind, [i + ',2']: kind, [i + ',3']: kind });
      let best = -1;
      frames.push({ line: 0, note: `Start with no best route. Check every route in the table against ${ipStr(dest)}.`, cols, rows: [], hl: {} });
      entries.forEach((e, i) => {
        const hit = Math.floor(dest / e.size) * e.size === e.net;
        rows.push([e.text, e.hop, hit ? 'yes' : 'no', e.p]);
        let note;
        if (!hit) note = `${ipStr(dest)} is not inside ${e.text}, so skip it.`;
        else if (best < 0 || e.p > entries[best].p) { best = i; note = `${ipStr(dest)} is inside ${e.text}, and /${e.p} is longer than any match so far. It is now the best route.`; }
        else note = `${ipStr(dest)} is inside ${e.text}, but /${e.p} is not longer than the best /${entries[best].p}, so the best route stays.`;
        frames.push({ line: hit ? 3 : 2, note, cols, rows: rows.slice(), hl: rowHl(i, hit ? 'compare' : 'miss') });
      });
      if (best >= 0) {
        frames.push({ line: 4, note: `Forward to ${entries[best].hop} using route ${entries[best].text}, the longest match.`, cols, rows: rows.slice(), hl: rowHl(best, 'final') });
      } else {
        frames.push({ line: 4, note: 'No route matched, so there is no answer. A router would drop the packet or send it to a default route.', cols, rows: rows.slice(), hl: {} });
      }
      return { frames, result: best >= 0 ? { route: entries[best].text, hop: entries[best].hop } : null };
    },
    gen(r) {
      const k = 1 + Math.floor(r() * 4), parts = [];
      for (let i = 0; i < k; i++) {
        const p = [0, 8, 16, 24][Math.floor(r() * 4)];
        const a = `10.${Math.floor(r() * 4)}.${Math.floor(r() * 4)}.${Math.floor(r() * 256)}`;
        parts.push(`${a}/${p} ${'ABCD'[i]}`);
      }
      return { table: parts.join(', '), addr: `10.${Math.floor(r() * 4)}.${Math.floor(r() * 4)}.${Math.floor(r() * 256)}` };
    },
    tests: [
      { input: { table: '10.0.0.0/8 A, 10.1.0.0/16 B, 10.1.2.0/24 C, 0.0.0.0/0 D', addr: '10.1.2.9' }, expect: { route: '10.1.2.0/24', hop: 'C' } },
      { input: { table: '10.0.0.0/8 A, 10.1.0.0/16 B, 10.1.2.0/24 C, 0.0.0.0/0 D', addr: '10.1.9.9' }, expect: { route: '10.1.0.0/16', hop: 'B' } },
      { input: { table: '10.0.0.0/8 A, 10.1.0.0/16 B, 10.1.2.0/24 C, 0.0.0.0/0 D', addr: '192.0.2.1' }, expect: { route: '0.0.0.0/0', hop: 'D' } },
      { input: { table: '10.0.0.0/8 A', addr: '192.0.2.1' }, expect: null },
      { input: { table: '10.0.0.0/8 A, 10.0.0.0/8 B', addr: '10.5.5.5' }, expect: { route: '10.0.0.0/8', hop: 'A' } },
      { input: { table: '', addr: '10.1.2.9' }, expect: null },
    ],
  });

  /* ---------- 5. internet checksum ---------- */
  A.add({
    id: 'ipv4-checksum', name: 'Internet checksum (one\'s complement)', domain: 'net', skill: 'net.layers', view: 'array', family: 'Error detection',
    summary: 'Detect corrupted headers with a 16-bit check value. The sender adds all the 16-bit words using one\'s complement addition, where any carry out of bit 15 is added back in at bit 0, and then stores the bitwise NOT of that sum. The receiver adds every word, checksum included, and expects FFFF. The method is cheap to compute but weak. It catches every single-bit error, yet it misses some changes that cancel out, and it cannot notice reordered words, because addition does not depend on order.',
    complexity: [['Time', 'O(n) for n words'], ['Space', 'O(1)'], ['Detects', 'every single-bit error; misses reordered words and some changes that cancel out']],
    code: [
      'sum = 0 (a 16-bit register)',
      'for each 16-bit word w:',
      '  sum = sum + w',
      '  if sum > FFFF: sum = sum - 10000 + 1 (wrap the carry to bit 0)',
      'checksum = NOT sum (flip all 16 bits)',
      'done: the receiver adds the checksum and expects FFFF',
    ],
    inputs: [{ key: 'words', label: '16-bit words in hex (space separated)', type: 'text', default: '4500 0073 0000 4000 4011 0000 c0a8 0001 c0a8 00c7', max: 80 }],
    presets: [
      { label: 'Checksum field already filled in', values: { words: '4500 0073 0000 4000 4011 b861 c0a8 0001 c0a8 00c7' } },
      { label: 'Carry wraps around', values: { words: 'ffff ffff' } },
    ],
    run({ words }) {
      const s = String(words).trim(), ws = s ? s.split(/\s+/) : [];
      ws.forEach((w) => { if (!/^[0-9a-fA-F]{4}$/.test(w)) throw new Error(`"${w}" is not a 16-bit word: write 4 hex digits`); });
      const vals = ws.map((w) => parseInt(w, 16)), low = ws.map((w) => w.toLowerCase());
      const frames = [];
      const wRow = (hl) => ({ label: 'words', cells: low.slice(), hl: hl || {}, idx: false });
      const sRow = (v, label, hl) => ({ label: label || 'sum', cells: [hex(v, 4)], hl: hl || {}, idx: false });
      frames.push({ line: -1, note: `${vals.length} word${vals.length === 1 ? '' : 's'} of 16 bits. Add them in one's complement: if a sum passes FFFF, the carry out of bit 15 goes back in at bit 0.`, rows: [wRow(), sRow(0)] });
      let sum = 0;
      frames.push({ line: 0, note: 'Start with sum = 0.', rows: [wRow(), sRow(0)] });
      vals.forEach((v, i) => {
        const raw = sum + v;
        frames.push({ line: 2, note: `Add word ${i + 1}: ${hex(sum, 4)} + ${hex(v, 4)} = ${hex(raw, 4)}.`, rows: [wRow({ [i]: 'active' }), sRow(raw)] });
        if (raw > 65535) {
          sum = raw - 65535;
          frames.push({ line: 3, note: `The total is past FFFF, so take off the carry (1 0000 in hex) and add 1 at the bottom: ${hex(sum, 4)}.`, rows: [wRow({ [i]: 'swap' }), sRow(sum)] });
        } else {
          sum = raw;
        }
      });
      const cs = 65535 - sum;
      frames.push({ line: 4, note: `Flip every bit of the sum: FFFF − ${hex(sum, 4)} = ${hex(cs, 4)}. That is the checksum.`, rows: [wRow(), sRow(sum), sRow(cs, 'checksum', { 0: 'final' })] });
      frames.push({ line: 5, note: `Receiver check: the words plus the checksum add up to ${hex(sum, 4)} + ${hex(cs, 4)} = FFFF, so the check passes and the receiver accepts the packet.`, rows: [wRow(), sRow(sum), sRow(cs, 'checksum')] });
      return { frames, result: hex(cs, 4) };
    },
    gen(r) {
      const k = Math.floor(r() * 7), parts = [];
      for (let i = 0; i < k; i++) parts.push(hex(Math.floor(r() * 65536), 4));
      return { words: parts.join(' ') };
    },
    tests: [
      { input: { words: '4500 0073 0000 4000 4011 0000 c0a8 0001 c0a8 00c7' }, expect: 'b861' },
      { input: { words: 'ffff ffff' }, expect: '0000' },
      { input: { words: '0000' }, expect: 'ffff' },
      { input: { words: '' }, expect: 'ffff' },
    ],
  });

  /* ---------- 6. CRC by polynomial long division ---------- */
  A.add({
    id: 'crc', name: 'CRC by polynomial long division', domain: 'net', skill: 'net.layers', view: 'table', family: 'Error detection',
    summary: 'Detect errors in a frame with a checksum built by polynomial division. Both ends agree on a generator G. The sender appends r zeros to the data, where r is one less than the length of G, divides by G using XOR instead of subtraction, and sends the data with the remainder attached. The receiver divides the whole frame by G. A remainder of zero means the check passed. It does not prove the frame is error-free: an error pattern that is itself a multiple of G passes unnoticed. A burst error is a run of wrong bits, from the first wrong bit to the last. The method catches every burst error no longer than r, where r is the degree of G (the length of G minus one).',
    complexity: [['Time', 'O(N) for N bits of data plus r zeros'], ['Space', 'O(r) for the window']],
    code: [
      'r = length(G) - 1; dividend = data followed by r zeros',
      'window = first r+1 bits of the dividend',
      'if window starts with 1: window = window XOR G',
      'if no dividend bits are left: stop',
      'drop the leading 0; bring down the next dividend bit; go to line 2',
      'remainder = last r bits of the window',
      'codeword = data followed by remainder',
    ],
    inputs: [
      { key: 'data', label: 'Data bits', type: 'text', default: '1101011011', max: 24 },
      { key: 'gen', label: 'Generator G (bits, leading 1)', type: 'text', default: '10011', max: 9 },
    ],
    presets: [
      { label: 'Parity as a CRC (G = 11)', values: { data: '1011', gen: '11' } },
      { label: 'Empty data', values: { data: '' } },
    ],
    run({ data, gen }) {
      const d = String(data), g = String(gen);
      if (!/^[01]*$/.test(d)) throw new Error('Data must be bits: only 0 and 1');
      if (!/^1[01]+$/.test(g)) throw new Error('The generator must start with 1 and have at least two bits');
      const r = g.length - 1, D = d + '0'.repeat(r), N = D.length;
      const xor = (a) => a.split('').map((c, i) => (c === g[i] ? '0' : '1')).join('');
      const table = [], frames = [];
      const snap = (line, note, hl, vars) => frames.push({ line, note, cols: ['Window', 'After XOR', 'Action'], rows: table.slice(), rowLabels: table.map((_, i) => String(i + 1)), corner: 'step', hl: hl || {}, vars: vars || {} });
      snap(0, `Append ${r} zero bit${r === 1 ? '' : 's'} to the data, so the dividend is ${D}. Divide it by G = ${g} one window of ${r + 1} bits at a time.`);
      let remainder;
      if (!d.length) {
        remainder = '0'.repeat(r);
      } else {
        let reg = D.slice(0, r + 1), pos = r + 1;
        for (;;) {
          const before = reg, flipped = before[0] === '1', after = flipped ? xor(before) : before;
          table.push([before, after, flipped ? 'XOR with G' : 'no XOR']);
          const left = N - pos;
          const note = flipped
            ? `Window ${before} starts with 1, so XOR it with G = ${g}. The result is ${after}, which starts with 0.`
            : `Window ${before} starts with 0, so there is nothing to subtract.`;
          snap(2, note + (left ? ` Drop the leading 0 and bring down the next bit (${left} left).` : ' No dividend bits are left, so this is the last window.'), { [table.length - 1 + ',0']: 'active' }, { 'bits left': left });
          reg = after;
          if (pos >= N) break;
          reg = after.slice(1) + D[pos];
          pos++;
        }
        remainder = reg.slice(1);
      }
      const codeword = d + remainder;
      snap(6, d.length
        ? `Remainder = the last ${r} bits of the final window: ${remainder}. Codeword = data ${d} followed by ${remainder}, which is ${codeword}.`
        : `The data is empty, so the dividend is all zeros and the remainder is ${remainder}.`, {}, { remainder });
      return { frames, result: { remainder, codeword } };
    },
    gen(r) {
      const bits = (k) => { let s = ''; for (let i = 0; i < k; i++) s += r() < 0.5 ? '1' : '0'; return s; };
      return { data: bits(Math.floor(r() * 11)), gen: '1' + bits(1 + Math.floor(r() * 4)) };
    },
    tests: [
      { input: { data: '1101011011', gen: '10011' }, expect: { remainder: '1110', codeword: '11010110111110' } },
      { input: { data: '1011', gen: '11' }, expect: { remainder: '1', codeword: '10111' } },
      { input: { data: '', gen: '10011' }, expect: { remainder: '0000', codeword: '0000' } },
    ],
  });

  /* ---------- 7. Hamming(7,4) ---------- */
  A.add({
    id: 'hamming-code', name: 'Hamming(7,4) encode and correct', domain: 'net', skill: 'net.layers', view: 'array', family: 'Error correction',
    summary: 'Correct a single flipped bit without asking for a resend. Hamming(7,4) sends 4 data bits and 3 check bits. The check bits sit at positions 1, 2 and 4, which are the powers of two, and each check bit covers the positions whose binary number has that bit set. After receiving, the receiver recomputes the checks. The failed checks spell out, in binary, the position of the wrong bit, so the receiver flips that bit back. Two flipped bits can look like one different flip, so the code may "fix" the wrong bit. An extra overall parity bit (Hamming(8,4)) lets the receiver detect two errors, but it still cannot correct them.',
    complexity: [['Time', 'O(1) for 7 bits'], ['Corrects', 'any single-bit error'], ['Two errors in one word', 'not reliably detected; the code may correct the wrong bit']],
    code: [
      'put data bits d1..d4 at positions 3, 5, 6 and 7',
      'p1 = XOR of positions 3, 5, 7 (even parity)',
      'p2 = XOR of positions 3, 6, 7',
      'p4 = XOR of positions 5, 6, 7',
      'send the 7-bit codeword',
      'noise may flip one bit (flip = its position)',
      's1 = XOR of received positions 1, 3, 5, 7',
      's2 = XOR of received positions 2, 3, 6, 7',
      's4 = XOR of received positions 4, 5, 6, 7',
      'syndrome = 4 × s4 + 2 × s2 + s1',
      'if syndrome is not 0: flip the bit at that position',
      'data = bits at positions 3, 5, 6, 7',
    ],
    inputs: [
      { key: 'data', label: 'Data bits (exactly 4)', type: 'text', default: '1011', max: 4 },
      { key: 'flip', label: 'Noise flips position (0 = none, 1 to 7)', type: 'int', default: '5', lo: 0, hi: 7 },
    ],
    presets: [
      { label: 'No error', values: { flip: '0' } },
      { label: 'Parity bit hit (position 2)', values: { flip: '2' } },
      { label: 'Data bit hit (position 3)', values: { flip: '3' } },
    ],
    run({ data, flip }) {
      const d = String(data);
      if (!/^[01]{4}$/.test(d)) throw new Error('Data must be exactly 4 bits, such as 1011');
      const f = Number(flip), b = d.split('').map(Number);
      const P = [0, 0, 0, b[0], 0, b[1], b[2], b[3]];
      P[1] = P[3] ^ P[5] ^ P[7];
      P[2] = P[3] ^ P[6] ^ P[7];
      P[4] = P[5] ^ P[6] ^ P[7];
      const sent = P.slice(1).join('');
      const R = P.slice();
      if (f > 0) R[f] ^= 1;
      const recv = R.slice(1).join('');
      const s1 = R[1] ^ R[3] ^ R[5] ^ R[7], s2 = R[2] ^ R[3] ^ R[6] ^ R[7], s4 = R[4] ^ R[5] ^ R[6] ^ R[7];
      const syn = 4 * s4 + 2 * s2 + s1;
      const C = R.slice();
      if (syn > 0) C[syn] ^= 1;
      const corrected = C.slice(1).join(''), dataOut = [C[3], C[5], C[6], C[7]].join('');
      const frames = [];
      // one array row per state: index 0 is position 1
      const stateOf = (keys) => { const a = []; for (let p = 1; p <= 7; p++) a.push(keys.includes(p) ? P[p] : null); return a; };
      const posRow = () => ({ label: 'position', cells: [1, 2, 3, 4, 5, 6, 7], hl: {}, idx: false });
      const hlAt = (positions, kind) => { const h = {}; positions.forEach((p) => { h[p - 1] = kind; }); return h; };
      const bitRow = (label, cells, hl) => ({ label, cells, hl: hl || {}, idx: false });
      frames.push({ line: 0, note: `Data ${d} goes in positions 3, 5, 6 and 7. Positions 1, 2 and 4 are check bits, still blank.`, rows: [posRow(), bitRow('bits', stateOf([3, 5, 6, 7]), hlAt([3, 5, 6, 7], 'write'))] });
      frames.push({ line: 1, note: `p1 covers positions 1, 3, 5 and 7. Even parity: p1 = ${P[3]} XOR ${P[5]} XOR ${P[7]} = ${P[1]}, so those four bits hold an even number of 1s.`, rows: [posRow(), bitRow('bits', stateOf([1, 3, 5, 6, 7]), Object.assign({ 0: 'write' }, hlAt([3, 5, 7], 'compare')))] });
      frames.push({ line: 2, note: `p2 covers positions 2, 3, 6 and 7: p2 = ${P[3]} XOR ${P[6]} XOR ${P[7]} = ${P[2]}.`, rows: [posRow(), bitRow('bits', stateOf([1, 2, 3, 5, 6, 7]), Object.assign({ 1: 'write' }, hlAt([3, 6, 7], 'compare')))] });
      frames.push({ line: 3, note: `p4 covers positions 4, 5, 6 and 7: p4 = ${P[5]} XOR ${P[6]} XOR ${P[7]} = ${P[4]}. The codeword is complete.`, rows: [posRow(), bitRow('bits', stateOf([1, 2, 3, 4, 5, 6, 7]), Object.assign({ 3: 'write' }, hlAt([5, 6, 7], 'compare')))] });
      frames.push({ line: 4, note: `Send the codeword ${sent}.`, rows: [posRow(), bitRow('sent', stateOf([1, 2, 3, 4, 5, 6, 7]))] });
      frames.push({ line: 5, note: f > 0 ? `Noise flips position ${f}. The receiver sees ${recv}.` : `No noise in this run. The receiver sees ${recv}, the same as sent.`, rows: [posRow(), bitRow('sent', stateOf([1, 2, 3, 4, 5, 6, 7])), bitRow('received', R.slice(1), f > 0 ? hlAt([f], 'miss') : {})] });
      const checks = (vals) => ({ label: 'checks (s1, s2, s4)', cells: vals, hl: {}, idx: false });
      frames.push({ line: 6, note: `s1 checks positions 1, 3, 5 and 7: ${R[1]} XOR ${R[3]} XOR ${R[5]} XOR ${R[7]} = ${s1}.`, rows: [posRow(), checks([s1, null, null])] });
      frames.push({ line: 7, note: `s2 checks positions 2, 3, 6 and 7: ${R[2]} XOR ${R[3]} XOR ${R[6]} XOR ${R[7]} = ${s2}.`, rows: [posRow(), checks([s1, s2, null])] });
      frames.push({ line: 8, note: `s4 checks positions 4, 5, 6 and 7: ${R[4]} XOR ${R[5]} XOR ${R[6]} XOR ${R[7]} = ${s4}.`, rows: [posRow(), checks([s1, s2, s4])] });
      frames.push({ line: 9, note: `Syndrome = 4 × ${s4} + 2 × ${s2} + ${s1} = ${syn}. ${syn === 0 ? 'Every check passes, so there is no error.' : 'The syndrome names the wrong position.'}`, rows: [posRow(), checks([s1, s2, s4])], vars: { syndrome: syn } });
      frames.push({ line: 10, note: syn > 0 ? `Flip position ${syn} back: the codeword is ${corrected}.` : 'The syndrome is 0, so nothing needs fixing.', rows: [posRow(), bitRow('corrected', C.slice(1), syn > 0 ? hlAt([syn], 'found') : {})] });
      frames.push({ line: 11, note: `Data bits sit at positions 3, 5, 6 and 7: ${dataOut}. It ${dataOut === d ? 'matches' : 'does not match'} the data sent.`, rows: [posRow(), bitRow('corrected', C.slice(1))], vars: { data: dataOut } });
      return { frames, result: { sent, received: recv, syndrome: syn, corrected, data: dataOut } };
    },
    gen(r) {
      let d = '';
      for (let i = 0; i < 4; i++) d += r() < 0.5 ? '1' : '0';
      return { data: d, flip: Math.floor(r() * 8) };
    },
    tests: [
      { input: { data: '1011', flip: 0 }, expect: { sent: '0110011', received: '0110011', syndrome: 0, corrected: '0110011', data: '1011' } },
      { input: { data: '1011', flip: 5 }, expect: { sent: '0110011', received: '0110111', syndrome: 5, corrected: '0110011', data: '1011' } },
      { input: { data: '1011', flip: 3 }, expect: { sent: '0110011', received: '0100011', syndrome: 3, corrected: '0110011', data: '1011' } },
      { input: { data: '0000', flip: 1 }, expect: { sent: '0000000', received: '1000000', syndrome: 1, corrected: '0000000', data: '0000' } },
      { input: { data: '1111', flip: 7 }, expect: { sent: '1111111', received: '1111110', syndrome: 7, corrected: '1111111', data: '1111' } },
    ],
  });

  /* ---------- 8. parity bits ---------- */
  A.add({
    id: 'parity', name: 'Parity bits (even, odd, two-dimensional)', domain: 'net', skill: 'net.layers', view: 'table', family: 'Error detection',
    summary: 'Detect flipped bits by adding one check bit to each word. Even parity makes the number of 1s even, and odd parity makes it odd. One parity bit per word catches any odd number of flipped bits but misses an even number. A two-dimensional scheme gives every row and every column its own parity bit. A single flipped bit then breaks one row check and one column check, which shows where it sits.',
    complexity: [['Time', 'O(rows × columns)'], ['Detects', 'any odd number of flips in one word (1-D)']],
    code: [
      'for each data row: row bit = parity of the row bits',
      '  (even: XOR of the bits; odd: NOT of that XOR)',
      'for each column: column bit = parity of the column bits',
      'done: send the data with its row bits and column bits',
    ],
    inputs: [
      { key: 'grid', label: 'Data rows (bits, space separated, same length)', type: 'text', default: '1011 0110 1110', max: 60 },
      { key: 'scheme', label: 'Parity scheme', type: 'choice', default: 'even', options: [['even', 'Even'], ['odd', 'Odd']] },
    ],
    presets: [
      { label: 'Odd parity, one row', values: { grid: '10110010', scheme: 'odd' } },
      { label: 'Single row, even', values: { grid: '1011001' } },
    ],
    run({ grid, scheme }) {
      const s = String(grid).trim(), rowsB = s ? s.split(/\s+/) : [];
      rowsB.forEach((x) => { if (!/^[01]+$/.test(x)) throw new Error(`"${x}" is not a row of bits`); });
      const w = rowsB.length ? rowsB[0].length : 0;
      if (rowsB.some((x) => x.length !== w)) throw new Error('Every row must have the same number of bits');
      const odd = scheme === 'odd';
      const parityOf = (bits) => { const x = bits.split('').filter((c) => c === '1').length % 2; return odd ? 1 - x : x; };
      const rowBit = rowsB.map(parityOf);
      const colBit = [];
      for (let j = 0; j < w; j++) colBit.push(parityOf(rowsB.map((x) => x[j]).join('')));
      const cols = [];
      for (let j = 0; j < w; j++) cols.push('bit ' + (j + 1));
      cols.push('row bit');
      const state = (k, colDone) => {
        const rs = rowsB.map((x, i) => x.split('').map(Number).concat([i < k ? rowBit[i] : null]));
        const labels = rowsB.map((_, i) => 'row ' + (i + 1));
        if (colDone) { rs.push(colBit.concat([null])); labels.push('column bit'); }
        return { rows: rs, rowLabels: labels };
      };
      const frames = [];
      frames.push(Object.assign({ line: -1, note: `Data block: ${rowsB.length} row${rowsB.length === 1 ? '' : 's'} of ${w} bit${w === 1 ? '' : 's'}. Each row and each column gets one ${scheme} parity bit.`, cols, corner: 'row', hl: {} }, state(0, false)));
      rowsB.forEach((x, i) => {
        const ones = x.split('').filter((c) => c === '1').length;
        frames.push(Object.assign({
          line: 0,
          note: `Row ${i + 1} has ${ones} one${ones === 1 ? '' : 's'}. The ${scheme} row bit is ${rowBit[i]}, so the row with its bit has an ${odd ? 'odd' : 'even'} number of 1s.`,
          cols, corner: 'row', hl: { [i + ',' + w]: 'write' },
        }, state(i + 1, false)));
      });
      frames.push(Object.assign({ line: 2, note: `Column bits: ${colBit.join('') || 'none'}. Each column, with its column bit, has the same kind of parity as the rows.`, cols, corner: 'row', hl: {} }, state(rowsB.length, true)));
      frames.push(Object.assign({ line: 3, note: `Send the data with row bits ${rowBit.join('') || 'none'} and column bits ${colBit.join('') || 'none'}.`, cols, corner: 'row', hl: {} }, state(rowsB.length, true)));
      return { frames, result: { rowBits: rowBit.join(''), colBits: colBit.join('') } };
    },
    gen(r) {
      const nRows = 1 + Math.floor(r() * 4), w = 1 + Math.floor(r() * 6), parts = [];
      for (let i = 0; i < nRows; i++) { let s = ''; for (let j = 0; j < w; j++) s += r() < 0.5 ? '1' : '0'; parts.push(s); }
      return { grid: parts.join(' '), scheme: r() < 0.5 ? 'even' : 'odd' };
    },
    tests: [
      { input: { grid: '1011 0110 1110', scheme: 'even' }, expect: { rowBits: '101', colBits: '0011' } },
      { input: { grid: '10110010', scheme: 'odd' }, expect: { rowBits: '1', colBits: '01001101' } },
      { input: { grid: '11 00', scheme: 'even' }, expect: { rowBits: '00', colBits: '11' } },
      { input: { grid: '', scheme: 'even' }, expect: { rowBits: '', colBits: '' } },
    ],
  });

  /* ---------- 9. bit stuffing (HDLC) ---------- */
  A.add({
    id: 'bit-stuffing', name: 'Bit stuffing (HDLC)', domain: 'net', skill: 'net.layers', view: 'array', family: 'Framing',
    summary: 'Stop data from looking like the frame delimiter. HDLC marks frame ends with the flag 01111110, which contains six 1s in a row. The sender counts the 1s it writes and, after every run of five 1s, inserts a 0. The receiver removes the 0 that follows five 1s. The stuffed stream therefore never holds six 1s in a row, so a flag always stands out. Stuffing adds at most one bit for every five data bits.',
    complexity: [['Time', 'O(n) for n data bits'], ['Worst-case growth', 'about 20% more bits (one extra bit per five 1s)']],
    code: [
      'ones = 0; output = empty',
      'for each data bit b:',
      '  write b to the output',
      '  ones = ones + 1 if b is 1, else ones = 0',
      '  if ones = 5: write a 0 into the output; ones = 0',
      'done: the output is the stuffed bit string',
    ],
    inputs: [{ key: 'bits', label: 'Data bits', type: 'text', default: '01111110', max: 40 }],
    presets: [
      { label: 'Long run of ones', values: { bits: '11111111' } },
      { label: 'No stuffing needed', values: { bits: '10101' } },
    ],
    run({ bits }) {
      const s = String(bits);
      if (!/^[01]*$/.test(s)) throw new Error('Use only 0 and 1');
      const frames = [], out = [], hot = {};
      let ones = 0, inserted = 0;
      const inRow = (hl) => ({ label: 'input', cells: s.split(''), hl: hl || {}, idx: false });
      const outRow = () => ({ label: 'output', cells: out.slice(), hl: Object.assign({}, hot), idx: false });
      frames.push({ line: -1, note: `Send ${s.length} data bit${s.length === 1 ? '' : 's'}. Count the 1s in a row. After five 1s, the sender inserts a 0.`, rows: [inRow(), outRow()], vars: { 'ones in a row': 0 } });
      for (let i = 0; i < s.length; i++) {
        const b = s[i];
        out.push(b);
        ones = b === '1' ? ones + 1 : 0;
        frames.push({ line: 2, note: b === '1' ? `Write 1. Ones in a row: ${ones}.` : 'Write 0. A 0 breaks the run, so the count restarts at 0.', rows: [inRow({ [i]: 'active' }), outRow()], vars: { 'ones in a row': ones } });
        if (ones === 5) {
          out.push('0');
          hot[out.length - 1] = 'write';
          inserted++;
          ones = 0;
          frames.push({ line: 4, note: 'Five 1s in a row, so insert a 0. Now the data cannot hold the six 1s of a flag.', rows: [inRow({ [i]: 'active' }), outRow()], vars: { 'ones in a row': 0 } });
        }
      }
      frames.push({ line: 5, note: `Stuffed output: ${out.join('') || 'nothing'}, with ${inserted} inserted 0 bit${inserted === 1 ? '' : 's'}.`, rows: [inRow(), outRow()], vars: { inserted } });
      return { frames, result: { stuffed: out.join(''), inserted } };
    },
    gen(r) {
      let s = '';
      const k = Math.floor(r() * 15);
      for (let i = 0; i < k; i++) s += r() < 0.75 ? '1' : '0';
      return { bits: s };
    },
    tests: [
      { input: { bits: '11111111' }, expect: { stuffed: '111110111', inserted: 1 } },
      { input: { bits: '' }, expect: { stuffed: '', inserted: 0 } },
      { input: { bits: '0111111' }, expect: { stuffed: '01111101', inserted: 1 } },
      { input: { bits: '111110' }, expect: { stuffed: '1111100', inserted: 1 } },
      { input: { bits: '10101' }, expect: { stuffed: '10101', inserted: 0 } },
    ],
  });

  /* ---------- 10. byte stuffing (escape bytes) ---------- */
  A.add({
    id: 'byte-stuffing', name: 'Byte stuffing (escape bytes)', domain: 'net', skill: 'net.layers', view: 'array', family: 'Framing',
    summary: 'Frame a byte stream by marking frame ends with a flag byte, 7E. The payload must not contain a bare flag, so the sender puts an escape byte 7D in front of every 7E or 7D in the data and sends the original byte with bit 5 flipped (XOR 20). The receiver drops each escape and flips the next byte back. This is the escape scheme that PPP uses for its flag. Real PPP also escapes some control bytes, which this lab leaves out. It makes the payload longer when the payload holds many flag or escape bytes.',
    complexity: [['Time', 'O(n) for n payload bytes'], ['Worst-case growth', 'double the payload (every byte is a flag or escape)']],
    code: [
      'out = empty list',
      'for each payload byte b:',
      '  if b is 7E (flag) or 7D (escape):',
      '    send 7D, then b XOR 20',
      '  else: send b unchanged',
      'done: the stuffed payload (the framer adds 7E at each end)',
    ],
    inputs: [{ key: 'bytes', label: 'Payload bytes (hex, space separated)', type: 'text', default: '41 7E 42 7D 43', max: 60 }],
    presets: [
      { label: 'Flag inside the data', values: { bytes: '7E 7E' } },
      { label: 'Ordinary bytes only', values: { bytes: '00 FF' } },
    ],
    run({ bytes }) {
      const s = String(bytes).trim(), toks = s ? s.split(/\s+/) : [];
      toks.forEach((t) => { if (!/^[0-9a-fA-F]{2}$/.test(t)) throw new Error(`"${t}" is not a byte: write 2 hex digits`); });
      const vals = toks.map((t) => parseInt(t, 16));
      const hx = (v) => hex(v, 2).toUpperCase();
      const out = [], hot = {}, frames = [];
      const pay = (hl) => ({ label: 'payload', cells: vals.map(hx), hl: hl || {}, idx: false });
      const sent = () => ({ label: 'sent', cells: out.slice(), hl: Object.assign({}, hot), idx: false });
      frames.push({ line: -1, note: 'Only the flag 7E and the escape 7D need care. They are the bytes that would end the frame or confuse the receiver.', rows: [pay(), sent()] });
      vals.forEach((v, i) => {
        if (v === 0x7e || v === 0x7d) {
          out.push('7D', hx(v ^ 0x20));
          hot[out.length - 2] = 'write';
          hot[out.length - 1] = 'write';
          frames.push({ line: 3, note: `${hx(v)} is ${v === 0x7e ? 'the flag' : 'the escape byte'}. Send 7D, then ${hx(v)} XOR 20 = ${hx(v ^ 0x20)}.`, rows: [pay({ [i]: 'active' }), sent()] });
        } else {
          out.push(hx(v));
          frames.push({ line: 4, note: `${hx(v)} is an ordinary byte, so send it unchanged.`, rows: [pay({ [i]: 'active' }), sent()] });
        }
      });
      frames.push({ line: 5, note: `Sent payload: ${out.join(' ') || 'nothing'}. The receiver drops each 7D and XORs the byte after it with 20.`, rows: [pay(), sent()] });
      return { frames, result: out.join(' ') };
    },
    gen(r) {
      const k = Math.floor(r() * 6), parts = [];
      for (let i = 0; i < k; i++) {
        const pick = r();
        const v = pick < 0.25 ? 0x7e : pick < 0.4 ? 0x7d : Math.floor(r() * 256);
        parts.push(hex(v, 2).toUpperCase());
      }
      return { bytes: parts.join(' ') };
    },
    tests: [
      { input: { bytes: '41 7E 42 7D 43' }, expect: '41 7D 5E 42 7D 5D 43' },
      { input: { bytes: '' }, expect: '' },
      { input: { bytes: '7E' }, expect: '7D 5E' },
      { input: { bytes: '7D 7D' }, expect: '7D 5D 7D 5D' },
      { input: { bytes: '00 FF' }, expect: '00 FF' },
    ],
  });

  /* ---------- 11. line coding ---------- */
  A.add({
    id: 'line-coding', name: 'Line coding: NRZ, Manchester, differential Manchester', domain: 'net', skill: 'net.physical', view: 'table', family: 'Line coding',
    summary: 'Turn bits into voltage levels on a wire. NRZ holds one level for each whole bit, which is simple, but a long run of equal bits gives the receiver no edges to keep its clock in step. Manchester puts a change in the middle of every bit, so the clock is carried in the signal. Differential Manchester keeps the mid-bit change and uses the start of each bit to carry the data, so it still works when the wires are swapped.',
    complexity: [['Time', 'O(n) for n bits'], ['Signal rate', 'NRZ: one level per bit; Manchester schemes: two halves per bit']],
    code: [
      'NRZ: one level for the whole bit (1 = high, 0 = low)',
      'Manchester (IEEE 802.3): 1 = low then high; 0 = high then low',
      'differential: a 0 changes level at the start; every bit changes level in the middle',
      'the line starts high before the first bit',
      'done: write the levels of each signal',
    ],
    inputs: [{ key: 'bits', label: 'Bits to send', type: 'text', default: '1011', max: 16 }],
    presets: [
      { label: 'Long run of ones', values: { bits: '111111' } },
      { label: 'Alternating bits', values: { bits: '101010' } },
    ],
    run({ bits }) {
      const s = String(bits);
      if (!/^[01]*$/.test(s)) throw new Error('Use only 0 and 1');
      const cols = ['Bit', 'NRZ', 'Manchester', 'Diff. Manchester'];
      const rowsT = [], frames = [], nrz = [], man = [], dif = [];
      const flipL = (x) => (x === 'H' ? 'L' : 'H');
      let level = 'H';
      frames.push({ line: 3, note: 'The lab assumes the line starts high. Each bit becomes one row. NRZ uses one level per bit; the two Manchester schemes use two halves per bit.', cols, rows: [], hl: {} });
      s.split('').forEach((b, i) => {
        const n = b === '1' ? 'H' : 'L';
        const m = b === '1' ? 'LH' : 'HL';
        let first, second;
        if (b === '0') {
          level = flipL(level); first = level;
          level = flipL(level); second = level;
        } else {
          first = level;
          level = flipL(level); second = level;
        }
        const d = first + second;
        nrz.push(n); man.push(m); dif.push(d);
        rowsT.push([b, n, m, d]);
        const note = `Bit ${b}. NRZ: ${n === 'H' ? 'high' : 'low'} for the whole bit. Manchester: ${b === '1' ? 'low, then high (a rising edge)' : 'high, then low (a falling edge)'}. Differential: ${b === '0' ? 'a change at the start of the bit, then a change in the middle' : 'no change at the start, only the change in the middle'}, so the halves are ${d}.`;
        frames.push({ line: 2, note, cols, rows: rowsT.slice(), hl: { [i + ',1']: 'active', [i + ',2']: 'active', [i + ',3']: 'active' } });
      });
      frames.push({ line: 4, note: `Done. NRZ: ${nrz.join('') || 'none'}. Manchester: ${man.join('') || 'none'}. Differential: ${dif.join('') || 'none'}.`, cols, rows: rowsT.slice(), hl: {} });
      return { frames, result: { nrz: nrz.join(''), manchester: man.join(''), differential: dif.join('') } };
    },
    gen(r) {
      let s = '';
      const k = Math.floor(r() * 9);
      for (let i = 0; i < k; i++) s += r() < 0.5 ? '1' : '0';
      return { bits: s };
    },
    tests: [
      { input: { bits: '1011' }, expect: { nrz: 'HLHH', manchester: 'LHHLLHLH', differential: 'HLHLLHHL' } },
      { input: { bits: '' }, expect: { nrz: '', manchester: '', differential: '' } },
      { input: { bits: '0' }, expect: { nrz: 'L', manchester: 'HL', differential: 'LH' } },
      { input: { bits: '00' }, expect: { nrz: 'LL', manchester: 'HLHL', differential: 'LHLH' } },
    ],
  });

  /* ---------- 12. IPv6 address compression ---------- */
  A.add({
    id: 'ipv6-compress', name: 'IPv6 address compression', domain: 'net', skill: 'net.addressing', view: 'array', family: 'Addressing',
    summary: 'Write a 128-bit IPv6 address in its shortest legal form. First expand the address to eight 16-bit groups, which turns "::" into the zero groups it stands for. Then drop leading zeros in each group and replace the longest run of two or more zero groups with "::". If two runs tie, the first one is shortened. A single zero group is never replaced, because "::" must not shorten just one group. This follows the RFC 5952 recommendation.',
    complexity: [['Time', 'O(1) for eight groups'], ['Space', 'O(1)']],
    code: [
      'split the text at "::"; fill in zero groups so there are eight',
      'find every run of zero groups',
      'pick the longest run of two or more (the first one if tied)',
      'drop leading zeros; join the groups with colons',
      'replace the chosen run with "::"',
    ],
    inputs: [{ key: 'addr', label: 'IPv6 address', type: 'text', default: '2001:0db8:0000:0000:0000:ff00:0042:8329', max: 39 }],
    presets: [
      { label: 'Loopback', values: { addr: '0:0:0:0:0:0:0:1' } },
      { label: 'Single zero group (not shortened)', values: { addr: '2001:db8:0:1:1:1:1:1' } },
      { label: 'Tie between two runs', values: { addr: '1:0:0:2:0:0:3:4' } },
    ],
    run({ addr }) {
      const s = String(addr).trim().toLowerCase();
      const pieces = s.split('::');
      if (pieces.length > 2) throw new Error('Use "::" at most once');
      const toGroups = (t) => (t ? t.split(':') : []);
      let groups, missing = 0;
      if (pieces.length === 2) {
        const L = toGroups(pieces[0]), R = toGroups(pieces[1]);
        missing = 8 - L.length - R.length;
        if (missing < 1) throw new Error('"::" must stand for at least one zero group');
        groups = L.concat(Array(missing).fill('0'), R);
      } else {
        groups = s.split(':');
      }
      if (groups.length !== 8) throw new Error('An IPv6 address has eight groups of 16 bits');
      groups.forEach((g) => { if (!/^[0-9a-f]{1,4}$/.test(g)) throw new Error(`"${g}" is not a group of 1 to 4 hex digits`); });
      const vals = groups.map((g) => parseInt(g, 16));
      const strip = (v) => v.toString(16);
      const rowOf = (hl, label) => ({ label: label || 'groups', cells: vals.map((v) => hex(v, 4)), hl: hl || {}, idx: false });
      const frames = [];
      frames.push({ line: 0, note: missing ? `The "::" stands for ${missing} zero groups. Now there are eight groups of 16 bits, each written as 4 hex digits.` : 'Eight groups of 16 bits, each written as 4 hex digits.', rows: [rowOf()] });
      const runs = [];
      for (let i = 0; i < 8;) {
        if (vals[i] === 0) {
          let j = i;
          while (j < 8 && vals[j] === 0) j++;
          runs.push({ start: i, len: j - i });
          i = j;
        } else {
          i++;
        }
      }
      runs.forEach((rn) => {
        const hl = {};
        for (let k = rn.start; k < rn.start + rn.len; k++) hl[k] = 'compare';
        frames.push({ line: 1, note: `Zero groups ${rn.start + 1} to ${rn.start + rn.len} (${rn.len} in a row). ${rn.len >= 2 ? 'Two or more, so it can be shortened.' : 'Only one, so it stays.'}`, rows: [rowOf(hl)] });
      });
      let best = null;
      runs.forEach((rn) => { if (rn.len >= 2 && (!best || rn.len > best.len)) best = rn; });
      const bestHl = {};
      if (best) for (let k = best.start; k < best.start + best.len; k++) bestHl[k] = 'final';
      frames.push({ line: 2, note: best ? `Longest run: groups ${best.start + 1} to ${best.start + best.len}. Replace them with "::".` : 'No run of two or more zero groups, so nothing is shortened.', rows: [rowOf(bestHl)] });
      let compressed, printed;
      if (best) {
        const left = vals.slice(0, best.start).map(strip), right = vals.slice(best.start + best.len).map(strip);
        compressed = left.join(':') + '::' + right.join(':');
        printed = left.concat(['::'], right);
      } else {
        compressed = vals.map(strip).join(':');
        printed = vals.map(strip);
      }
      const full = vals.map((v) => hex(v, 4)).join(':');
      frames.push({ line: 3, note: `Drop the leading zeros in each group and join the pieces: ${printed.join(' ')}.`, rows: [{ label: 'printed', cells: printed, hl: {}, idx: false }] });
      frames.push({ line: 4, note: `Full form: ${full}. Compressed form: ${compressed}.`, rows: [{ label: 'printed', cells: printed, hl: {}, idx: false }] });
      return { frames, result: { full, compressed } };
    },
    gen(r) {
      const g = [];
      for (let i = 0; i < 8; i++) g.push(r() < 0.35 ? 0 : Math.floor(r() * 65536));
      return { addr: g.map((v) => v.toString(16)).join(':') };
    },
    tests: [
      { input: { addr: '2001:0db8:0000:0000:0000:ff00:0042:8329' }, expect: { full: '2001:0db8:0000:0000:0000:ff00:0042:8329', compressed: '2001:db8::ff00:42:8329' } },
      { input: { addr: '::' }, expect: { full: '0000:0000:0000:0000:0000:0000:0000:0000', compressed: '::' } },
      { input: { addr: '::1' }, expect: { full: '0000:0000:0000:0000:0000:0000:0000:0001', compressed: '::1' } },
      { input: { addr: '2001:db8:0:1:1:1:1:1' }, expect: { full: '2001:0db8:0000:0001:0001:0001:0001:0001', compressed: '2001:db8:0:1:1:1:1:1' } },
      { input: { addr: '1:0:0:2:0:0:3:4' }, expect: { full: '0001:0000:0000:0002:0000:0000:0003:0004', compressed: '1::2:0:0:3:4' } },
      { input: { addr: '2001:0:0:1:0:0:0:1' }, expect: { full: '2001:0000:0000:0001:0000:0000:0000:0001', compressed: '2001:0:0:1::1' } },
    ],
  });
})();

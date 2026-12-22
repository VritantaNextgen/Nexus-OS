/* Estimate It (island swe, System Design Studio): back-of-envelope rounds. Each round asks for one number
   (requests a second, servers, storage, bandwidth, a power of two, a latency ratio). The learner builds the
   estimate as a chain of blocks; every block is a value with units ("÷ 86,400 seconds in a day" is
   1/86,400 day per second), so the chain carries its units along and cancels them like fractions. Submit
   when the chain's units match the question. The engine shows the reference chain, the ratio and the
   order-of-magnitude error; a miss names the step that went wrong. Scenarios come from a seeded generator
   kept inside the state; arithmetic is exact (plain products of the stated numbers). Not realtime. */
(function (root) {
  'use strict';
  const ID = 'estimate-it';
  const clone = (s) => JSON.parse(JSON.stringify(s));
  const nextR = (s) => { s.rng = (s.rng * 16807) % 2147483647; return s.rng / 2147483647; };
  const pick = (s, arr) => arr[Math.floor(nextR(s) * arr.length) % arr.length];

  /* ---------- number and unit words ---------- */
  const sig = (v, n = 3) => { if (v === 0) return '0'; const p = Math.floor(Math.log10(Math.abs(v))), k = 10 ** (p - n + 1); const r = Math.round(v / k) * k; return p >= n - 1 ? Math.round(r).toLocaleString('en-US') : String(+r.toFixed(Math.max(0, n - 1 - p))); };
  const big = (v) => { const a = Math.abs(v); for (const [k, w] of [[1e15, 'quadrillion'], [1e12, 'trillion'], [1e9, 'billion'], [1e6, 'million'], [1e3, 'thousand']]) if (a >= k * (k === 1e3 ? 10 : 1)) return `${sig(v / k)} ${w}`; return sig(v); };
  const si = (v, unit, steps) => { const a = Math.abs(v); for (const [k, p] of steps) if (a >= k) return `${sig(v / k)} ${p}${unit}`; return `${sig(v)} ${unit}`; };
  const BYTES = [[1e15, 'P'], [1e12, 'T'], [1e9, 'G'], [1e6, 'M'], [1e3, 'K']];
  const TIME = (v) => (v >= 1 ? `${sig(v)} s` : v >= 1e-3 ? `${sig(v * 1e3)} ms` : v >= 1e-6 ? `${sig(v * 1e6)} µs` : `${sig(v * 1e9)} ns`);
  const NAMES = { user: ['user', 'users'], req: ['request', 'requests'], msg: ['message', 'messages'], srch: ['search', 'searches'], s: ['second', 'seconds'], day: ['day', 'days'], hr: ['hour', 'hours'], min: ['minute', 'minutes'], mo: ['month', 'months'], yr: ['year', 'years'], B: ['byte', 'bytes'], bit: ['bit', 'bits'], srv: ['server', 'servers'], photo: ['photo', 'photos'], link: ['link', 'links'], file: ['file', 'files'], page: ['page', 'pages'], read: ['memory read', 'memory reads'], ssd: ['SSD read', 'SSD reads'], l1: ['cache hit', 'cache hits'], rec: ['record', 'records'], call: ['call', 'calls'], code: ['code', 'codes'], id: ['value', 'values'] };
  const dimKey = (d) => Object.keys(d).filter((k) => d[k]).sort().map((k) => `${k}${d[k]}`).join(' ');
  const mul = (a, b) => { const o = { ...a }; Object.keys(b).forEach((k) => { o[k] = (o[k] || 0) + b[k]; if (!o[k]) delete o[k]; }); return o; };
  function unitName(d) {
    const k = dimKey(d);
    if (!k) return 'a plain number';
    const up = Object.keys(d).filter((x) => d[x] > 0), dn = Object.keys(d).filter((x) => d[x] < 0);
    const w = (x, pl) => { const n = (NAMES[x] || [x, x])[pl ? 1 : 0], e = Math.abs(d[x]); return e > 1 ? `${n}${e === 2 ? '²' : e === 3 ? '³' : '^' + e}` : n; };
    return (up.length ? up.map((x) => w(x, true)).join(' × ') : '1') + (dn.length ? ' per ' + dn.map((x) => w(x, false)).join(' per ') : '');
  }
  /** A value with its units, in the most readable words. */
  function say(v, d) {
    const k = dimKey(d);
    if (k === 'B1') return si(v, 'B', BYTES);
    if (k === 'B1 s-1') return si(v, 'B/s', BYTES);
    if (k === 'B1 day-1') return si(v, 'B a day', BYTES);
    if (k === 'bit1 s-1') return si(v, 'bit/s', [[1e12, 'T'], [1e9, 'G'], [1e6, 'M'], [1e3, 'K']]);
    if (k === 's1') return TIME(v);
    const u = unitName(d);
    return `${big(v)}${u === 'a plain number' ? '' : ' ' + u}`;
  }

  /* ---------- the block library ---------- */
  const B = (id, top, sub, v, d, o = {}) => ({ id, top, sub, v, d, g: o.g || id, why: o.why || '', rep: o.rep ? 1 : 0 });
  const PERDAY = (why) => B('sday', '÷ 86,400', 'seconds in a day', 1 / 86400, { day: 1, s: -1 }, { g: 'day', why: why || 'never turned "per day" into "per second": divide by the 86,400 seconds in a day' });
  const ROUNDDAY = () => B('rday', '÷ 100,000', 'a day in seconds, rounded (10⁵)', 1e-5, { day: 1, s: -1 }, { g: 'day', why: 'never turned "per day" into "per second"' });
  const HOUR = () => B('shr', '÷ 3,600', 'seconds in an hour', 1 / 3600, { hr: 1, s: -1 }, { why: 'used seconds in an hour, but the rate was per day' });
  const PERHR = () => B('hday', '÷ 24', 'hours in a day', 1 / 24, { day: 1, hr: -1 }, { g: 'hday', why: '' });
  const MONTH = () => B('mon', '× 30', 'days in a month', 30, { day: 1, mo: -1 }, { why: 'multiplied by 30 days, but the question is about one second, not a month' });
  const MINS = () => B('mday', '÷ 1,440', 'minutes in a day', 1 / 1440, { day: 1, min: -1 }, { why: 'used minutes in a day; the question asks per second' });

  /* Templates: each returns {q, ask, tol, blocks, ref (block groups in the reference chain)}. */
  const TPL = {
    qps(s) {
      const app = pick(s, ['photo-sharing app', 'news app', 'music app', 'weather app']), dau = pick(s, [10e6, 20e6, 50e6, 100e6, 200e6]), k = pick(s, [3, 5, 8, 10, 20]);
      return { q: `A ${app} has ${big(dau)} daily active users. Each opens it ${k} times a day, and each open is one request. How many requests a second, on average?`, ask: { req: 1, s: -1 }, tol: 0.3,
        blocks: [B('dau', big(dau), 'daily active users', dau, { user: 1 }, { why: 'left out the number of users' }), B('k', `× ${k}`, 'requests per user per day', k, { req: 1, user: -1, day: -1 }, { why: `left out the ${k} requests each user makes a day` }), PERDAY(), ROUNDDAY(), HOUR(), MONTH(), MINS()],
        ref: ['dau', 'k', 'day'] };
    },
    msgs(s) {
      const dau = pick(s, [50e6, 100e6, 300e6, 500e6]), k = pick(s, [20, 40, 50, 100]);
      return { q: `A chat service has ${big(dau)} daily users, each sending about ${k} messages a day. How many messages a second, on average?`, ask: { msg: 1, s: -1 }, tol: 0.3,
        blocks: [B('dau', big(dau), 'daily users', dau, { user: 1 }, { why: 'left out the number of users' }), B('k', `× ${k}`, 'messages per user per day', k, { msg: 1, user: -1, day: -1 }, { why: 'left out how many messages each user sends' }), B('two', '× 2', 'deliveries per message (sender and reader)', 2, {}, { why: 'doubled for delivery, but the question counts messages sent' }), PERDAY(), ROUNDDAY(), PERHR(), HOUR(), MONTH()],
        ref: ['dau', 'k', 'day'] };
    },
    search(s) {
      const mau = pick(s, [100e6, 200e6, 400e6, 1e9]), share = pick(s, [0.2, 0.25, 0.5]), k = pick(s, [2, 4, 6]);
      return { q: `A shopping site has ${big(mau)} monthly users; on a given day ${share * 100}% of them visit. Each visitor searches ${k} times. Searches a second, on average?`, ask: { srch: 1, s: -1 }, tol: 0.3,
        blocks: [B('mau', big(mau), 'monthly users', mau, { user: 1 }, { why: 'left out the monthly users' }), B('share', `× ${share}`, `${share * 100}% of them visit on a given day`, share, {}, { why: 'counted every monthly user as a daily visitor' }), B('k', `× ${k}`, 'searches per visitor per day', k, { srch: 1, user: -1, day: -1 }, { why: 'left out the searches per visitor' }), B('m30', '÷ 30', 'days in a month', 1 / 30, { mo: 1, day: -1 }, { why: 'divided monthly users by 30, but the daily share already turns monthly users into daily ones' }), PERDAY(), ROUNDDAY(), HOUR()],
        ref: ['mau', 'share', 'k', 'day'] };
    },
    peak(s) {
      const dau = pick(s, [20e6, 50e6, 100e6]), k = pick(s, [10, 20, 30]), pk = pick(s, [2, 3, 5]), other = pk === 2 ? 3 : 2;
      return { q: `${big(dau)} daily users make ${k} requests each a day. Traffic at the evening peak is ${pk}× the daily average. How many requests a second at the peak?`, ask: { req: 1, s: -1 }, tol: 0.3,
        blocks: [B('dau', big(dau), 'daily users', dau, { user: 1 }), B('k', `× ${k}`, 'requests per user per day', k, { req: 1, user: -1, day: -1 }), PERDAY(), B('pk', `× ${pk}`, 'peak over average', pk, {}, { why: `planned for the average, but the peak is ${pk}× higher` }), B('rep', `× ${other}`, 'copies of each record (replication)', other, {}, { why: 'multiplied by the replica count, which changes storage, not request rate' }), ROUNDDAY(), MONTH()],
        ref: ['dau', 'k', 'day', 'pk'] };
    },
    servers(s) {
      const dau = pick(s, [50e6, 100e6, 200e6]), k = pick(s, [10, 20]), pk = pick(s, [2, 3]), cap = pick(s, [500, 1000, 2000]);
      return { q: `${big(dau)} daily users, ${k} requests each a day, peak ${pk}× the average. One app server handles ${cap.toLocaleString('en-US')} requests a second. How many servers for the peak?`, ask: { srv: 1 }, tol: 0.3, hook: 'servers',
        blocks: [B('dau', big(dau), 'daily users', dau, { user: 1 }), B('k', `× ${k}`, 'requests per user per day', k, { req: 1, user: -1, day: -1 }), PERDAY(), B('pk', `× ${pk}`, 'peak over average', pk, {}, { why: 'sized for the average; the peak decides how many servers you need' }), B('cap', `÷ ${cap.toLocaleString('en-US')}`, 'requests a second per server', 1 / cap, { srv: 1, req: -1, s: 1 }, { why: 'never divided by what one server can handle' }), B('capx', `× ${cap.toLocaleString('en-US')}`, 'requests a second per server', cap, { req: 1, s: -1, srv: -1 }, { why: 'multiplied by server capacity; divide by it instead' }), ROUNDDAY()],
        ref: ['dau', 'k', 'day', 'pk', 'cap'] };
    },
    headroom(s) {
      const peak = pick(s, [40e3, 60e3, 120e3]), cap = pick(s, [800, 1000, 1500]);
      return { q: `Peak traffic is ${peak.toLocaleString('en-US')} requests a second. A server handles ${cap.toLocaleString('en-US')} a second, but you run servers at most 70% busy so latency stays low. How many servers?`, ask: { srv: 1 }, tol: 0.25, hook: 'servers',
        blocks: [B('peak', peak.toLocaleString('en-US'), 'requests a second at peak', peak, { req: 1, s: -1 }), B('cap', `÷ ${cap.toLocaleString('en-US')}`, 'requests a second per server', 1 / cap, { srv: 1, req: -1, s: 1 }, { why: 'never divided by what one server can handle' }), B('hd', '÷ 0.7', 'run each server at most 70% busy', 1 / 0.7, {}, { why: 'ran servers at 100%: divide by 0.7 to keep 30% headroom' }), B('hx', '× 0.7', 'run each server at most 70% busy', 0.7, {}, { why: 'multiplied by 0.7, which plans for fewer servers, not more' }), B('pk', '× 3', 'peak over average', 3, {}, { why: 'the number given is already the peak' })],
        ref: ['peak', 'cap', 'hd'] };
    },
    storeDay(s) {
      const dau = pick(s, [50e6, 100e6, 300e6]), p = pick(s, [0.1, 0.2, 0.5]), kb = pick(s, [200, 500, 2000]);
      return { q: `${big(dau)} daily users; on average each posts ${p} photos a day. A photo is about ${kb >= 1000 ? kb / 1000 + ' MB' : kb + ' KB'} after compression. How much new storage a day (one copy)?`, ask: { B: 1, day: -1 }, tol: 0.3,
        blocks: [B('dau', big(dau), 'daily users', dau, { user: 1 }), B('p', `× ${p}`, 'photos per user per day', p, { photo: 1, user: -1, day: -1 }, { why: 'left out how many photos each user posts' }), B('kb', `× ${kb >= 1000 ? kb / 1000 + ' MB' : kb + ' KB'}`, `${(kb * 1000).toLocaleString('en-US')} bytes per photo`, kb * 1000, { B: 1, photo: -1 }, { why: 'left out the size of a photo' }), B('rep', '× 3', 'copies (replication)', 3, {}, { why: 'counted replicas, but the question asks for one copy' }), B('bit', '× 8', 'bits per byte', 8, { bit: 1, B: -1 }, { why: 'turned bytes into bits; storage is counted in bytes' }), PERDAY()],
        ref: ['dau', 'p', 'kb'] };
    },
    storeTotal(s) {
      const dau = pick(s, [10e6, 50e6, 100e6]), p = pick(s, [0.1, 0.5, 1]), kb = pick(s, [100, 300, 1000]), yrs = pick(s, [5, 10]);
      return { q: `${big(dau)} daily users each post ${p} item${p === 1 ? '' : 's'} a day of about ${kb} KB. You keep everything ${yrs} years and store 3 copies. Total storage?`, ask: { B: 1 }, tol: 0.3,
        blocks: [B('dau', big(dau), 'daily users', dau, { user: 1 }), B('p', `× ${p}`, 'items per user per day', p, { file: 1, user: -1, day: -1 }), B('kb', `× ${kb} KB`, `${(kb * 1000).toLocaleString('en-US')} bytes per item`, kb * 1000, { B: 1, file: -1 }), B('yd', '× 365', 'days in a year', 365, { day: 1, yr: -1 }, { why: 'never turned "per day" into a year' }), B('y', `× ${yrs}`, 'years kept', yrs, { yr: 1 }, { why: `stored only one year, not ${yrs}` }), B('rep', '× 3', 'copies (replication)', 3, {}, { why: 'stored one copy; replication keeps 3' }), B('mo', '× 12', 'months in a year', 12, { mo: 1, yr: -1 }, { why: 'multiplied by months, but the rate was per day' }), PERDAY()],
        ref: ['dau', 'p', 'kb', 'yd', 'y', 'rep'] };
    },
    links(s) {
      const n = pick(s, [100e6, 200e6, 500e6]), yrs = pick(s, [5, 10]), b = pick(s, [500, 1000]);
      return { q: `A link shortener creates ${big(n)} new links a month. Each record (code, long URL, owner, dates) is about ${b} bytes. How much storage for ${yrs} years, one copy?`, ask: { B: 1 }, tol: 0.3,
        blocks: [B('n', big(n), 'new links a month', n, { link: 1, mo: -1 }), B('m', '× 12', 'months in a year', 12, { mo: 1, yr: -1 }, { why: 'never turned "per month" into a year' }), B('y', `× ${yrs}`, 'years kept', yrs, { yr: 1 }, { why: `stored only one year, not ${yrs}` }), B('b', `× ${b}`, 'bytes per link record', b, { B: 1, link: -1 }, { why: 'left out the size of a record' }), B('d', '× 365', 'days in a year', 365, { day: 1, yr: -1 }, { why: 'multiplied by days, but the rate was per month' }), B('rep', '× 3', 'copies (replication)', 3, {}, { why: 'counted replicas, but the question asks for one copy' })],
        ref: ['n', 'm', 'y', 'b'] };
    },
    video(s) {
      const v = pick(s, [10e6, 50e6, 100e6]), m = pick(s, [30, 60, 90]), mb = pick(s, [2, 3, 5]);
      return { q: `${big(v)} viewers each watch ${m} minutes of video a day, streamed at ${mb} Mbit/s. Average outgoing bandwidth?`, ask: { bit: 1, s: -1 }, tol: 0.3, hook: 'bw',
        blocks: [B('v', big(v), 'daily viewers', v, { user: 1 }), B('m', `× ${m}`, 'minutes watched per viewer per day', m, { min: 1, user: -1, day: -1 }), B('sm', '× 60', 'seconds in a minute', 60, { s: 1, min: -1 }, { why: 'left minutes as minutes: × 60 turns them into seconds of video' }), B('br', `× ${mb} Mbit/s`, `${(mb * 1e6).toLocaleString('en-US')} bits per second of video`, mb * 1e6, { bit: 1, s: -1 }, { why: 'left out the bitrate' }), PERDAY('never averaged over the day: divide by its 86,400 seconds'), B('b8', '× 8', 'bits per byte', 8, { bit: 1, B: -1 }, { why: 'the bitrate is already in bits' }), MINS()],
        ref: ['v', 'm', 'sm', 'br', 'day'] };
    },
    reads(s) {
      const q = pick(s, [20e3, 50e3, 100e3]), kb = pick(s, [10, 50, 200]);
      return { q: `At peak the API serves ${q.toLocaleString('en-US')} reads a second, each response about ${kb} KB. Outgoing bandwidth in bits a second?`, ask: { bit: 1, s: -1 }, tol: 0.3, hook: 'bw',
        blocks: [B('q', q.toLocaleString('en-US'), 'reads a second', q, { req: 1, s: -1 }), B('kb', `× ${kb} KB`, `${(kb * 1000).toLocaleString('en-US')} bytes per response`, kb * 1000, { B: 1, req: -1 }, { why: 'left out the size of a response' }), B('b8', '× 8', 'bits per byte', 8, { bit: 1, B: -1 }, { why: 'stopped at bytes: network links are sold in bits, so × 8' }), B('d8', '÷ 8', 'bytes per bit', 1 / 8, { B: 1, bit: -1 }, { why: 'divided by 8; going from bytes to bits multiplies' }), B('pk', '× 3', 'peak over average', 3, {}, { why: 'the rate given is already the peak' })],
        ref: ['q', 'kb', 'b8'] };
    },
    upload(s) {
      const dau = pick(s, [20e6, 50e6, 100e6]), p = pick(s, [0.02, 0.05, 0.1]), mb = pick(s, [5, 20, 50]);
      return { q: `${big(dau)} daily users; on average each uploads ${p} videos a day of about ${mb} MB. Average incoming bandwidth, in bytes a second?`, ask: { B: 1, s: -1 }, tol: 0.3, hook: 'bw',
        blocks: [B('dau', big(dau), 'daily users', dau, { user: 1 }), B('p', `× ${p}`, 'uploads per user per day', p, { file: 1, user: -1, day: -1 }, { why: 'left out how often each user uploads' }), B('mb', `× ${mb} MB`, `${(mb * 1e6).toLocaleString('en-US')} bytes per video`, mb * 1e6, { B: 1, file: -1 }, { why: 'left out the size of a video' }), PERDAY('never spread the day\'s uploads over its 86,400 seconds'), B('b8', '× 8', 'bits per byte', 8, { bit: 1, B: -1 }, { why: 'turned bytes into bits; the question asks for bytes' }), B('rep', '× 3', 'copies (replication)', 3, {}, { why: 'replication happens inside the data centre; it is not incoming traffic' }), HOUR()],
        ref: ['dau', 'p', 'mb', 'day'] };
    },
    bits(s) {
      const n = pick(s, [32, 40]);
      return { q: `How many distinct values can a ${n}-bit ID take? Use 2¹⁰ = 1,024 ≈ a thousand.`, ask: {}, tol: 0.1,
        blocks: [B('p10', '× 2¹⁰', '1,024 (≈ 10³); use it more than once', 1024, {}, { rep: 1, why: `${n} bits are ${Math.floor(n / 10)} groups of 10 bits${n % 10 ? ' plus ' + (n % 10) : ''}` }), B('x4', '× 4', '2² (two more bits)', 4, {}, { why: '32 bits are three groups of 10 plus 2 more bits (× 4)' }), B('x2', '× 2', '2¹ (one more bit)', 2, {}), B('x10', '× 10', 'ten', 10, {}, { why: 'each bit doubles the count; it does not multiply by ten' }), B('one', '1', 'start from one value', 1, {})],
        ref: n === 32 ? ['p10', 'p10', 'p10', 'x4'] : ['p10', 'p10', 'p10', 'p10'] };
    },
    codes(s) {
      const n = pick(s, [6, 7, 8]);
      return { q: `Short codes are ${n} characters, each a–z, A–Z or 0–9. How many different codes are there?`, ask: { code: 1 }, tol: 0.1,
        blocks: [B('c62', '× 62', 'choices for one character (26 + 26 + 10)', 62, {}, { rep: 1, why: `each of the ${n} characters multiplies the count by 62` }), B('c36', '× 36', 'lowercase letters and digits only', 36, {}, { rep: 1, why: 'used 36 choices, but upper case counts too: 62' }), B('code', '1 code', 'start from one code', 1, { code: 1 }, { why: 'start the chain with "1 code" so the answer counts codes' }), B('c10', `× ${n}`, 'characters', n, {}, { why: `the ${n} characters multiply (62 × 62 × …), they do not add` })],
        ref: ['code', ...Array(n).fill('c62')] };
    },
    pages(s) {
      const tb = pick(s, [1, 2, 4]);
      return { q: `A ${tb} TB disk is split into 4 KB pages (4,096 bytes). About how many pages? (1 TB ≈ 10¹² bytes.)`, ask: { page: 1 }, tol: 0.15,
        blocks: [B('tb', `${tb} TB`, `≈ ${tb} × 10¹² bytes`, tb * 1e12, { B: 1 }), B('pg', '÷ 4,096', 'bytes per page', 1 / 4096, { page: 1, B: -1 }, { why: 'never divided by the page size' }), B('pgx', '× 4,096', 'bytes per page', 4096, { B: 1, page: -1 }, { why: 'multiplied by the page size; divide to count pages' }), B('k', '÷ 1,000', 'KB to bytes', 1e-3, {}, { why: 'the page size is already in bytes' }), B('b8', '× 8', 'bits per byte', 8, { bit: 1, B: -1 }, { why: 'pages are counted in bytes, not bits' })],
        ref: ['tb', 'pg'] };
    },
    ocean(s) {
      const ms = pick(s, [100, 150]);
      return { q: `About how many main-memory reads fit in one network round trip across an ocean (about ${ms} ms)?`, ask: { read: 1 }, tol: 2, hook: 'lat',
        blocks: [B('ocean', `${ms} ms`, 'round trip across an ocean', ms / 1000, { s: 1 }), B('mem', '÷ 100 ns', 'per main-memory read', 1e7, { read: 1, s: -1 }, { why: 'divide the long wait by how long one memory read takes (about 100 ns)' }), B('l1', '÷ 1 ns', 'per CPU cache hit', 1e9, { l1: 1, s: -1 }, { why: 'used a cache hit (1 ns), not a main-memory read (100 ns)' }), B('ssd', '÷ 100 µs', 'per SSD random read', 1e4, { ssd: 1, s: -1 }, { why: 'used an SSD read (100 µs), a thousand times slower than memory' }), B('k', '× 1,000', 'thousand', 1000, {}, { why: 'an extra factor of 1,000 slipped in' })],
        ref: ['ocean', 'mem'] };
    },
    seeks(s) {
      const n = pick(s, [200, 1000, 5000]);
      return { q: `A report reads ${n.toLocaleString('en-US')} random records from a spinning disk, one seek each. Seeks dominate. Roughly how long?`, ask: { s: 1 }, tol: 2, hook: 'lat',
        blocks: [B('n', n.toLocaleString('en-US'), 'records', n, { rec: 1 }), B('seek', '× 10 ms', 'per disk seek', 0.01, { s: 1, rec: -1 }, { why: 'a seek on a spinning disk takes about 10 ms' }), B('ssd', '× 100 µs', 'per SSD random read', 1e-4, { s: 1, rec: -1 }, { why: 'used SSD timing (100 µs); a spinning disk seeks in about 10 ms, 100× slower' }), B('mem', '× 100 ns', 'per main-memory read', 1e-7, { s: 1, rec: -1 }, { why: 'used memory timing; the records are on disk' }), B('dc', '× 0.5 ms', 'per round trip in a data centre', 5e-4, { s: 1, rec: -1 }, { why: 'used a network round trip; the cost here is the disk seek' })],
        ref: ['n', 'seek'] };
    },
    chatty(s) {
      const n = pick(s, [20, 50, 100]);
      return { q: `Rendering one page makes ${n} calls, one after another, to services in the same data centre (about 0.5 ms per round trip). Time spent on the network?`, ask: { s: 1 }, tol: 2, hook: 'lat',
        blocks: [B('n', String(n), 'sequential calls', n, { call: 1 }), B('dc', '× 0.5 ms', 'per round trip in a data centre', 5e-4, { s: 1, call: -1 }, { why: 'a round trip inside one data centre takes about 0.5 ms' }), B('oc', '× 150 ms', 'per round trip across an ocean', 0.15, { s: 1, call: -1 }, { why: 'used an ocean crossing; these services are in the same data centre' }), B('seek', '× 10 ms', 'per disk seek', 0.01, { s: 1, call: -1 }, { why: 'used a disk seek; the cost here is the network round trip' }), B('par', `÷ ${n}`, 'calls made in parallel', 1 / n, {}, { why: 'divided as if the calls ran in parallel; they run one after another' })],
        ref: ['n', 'dc'] };
    },
  };
  const LEVELS = [
    { title: 'Requests a second', goal: 'Three rounds: turn daily activity into an average rate per second, each within 30%.', tpl: ['qps', 'msgs', 'search'] },
    { title: 'Peaks and servers', goal: 'Three rounds: size for the peak, not the average, and turn a rate into a number of servers (within 30%).', tpl: ['peak', 'servers', 'headroom'] },
    { title: 'Storage', goal: 'Three rounds: bytes per item × items × time × copies, each within 30%.', tpl: ['storeDay', 'storeTotal', 'links'] },
    { title: 'Bandwidth', goal: 'Three rounds: streams and responses in bits a second, each within 30%.', tpl: ['video', 'reads', 'upload'] },
    { title: 'Powers of two', goal: 'Three rounds with 2¹⁰ ≈ 10³: ID spaces, short codes and disk pages, each within 10–15%.', tpl: ['bits', 'codes', 'pages'] },
    { title: 'Latency numbers', goal: 'Three rounds on how long things take: land within a factor of 3 (the right order of magnitude).', tpl: ['ocean', 'seeks', 'chatty'] },
  ];
  const TOPICS = LEVELS.map((L) => L.title);
  const MAXCHAIN = 12;

  function gen(s, tplId) {
    const r = TPL[tplId](s);
    // shuffle the tray so the reference order is not the tray order (deterministic)
    const bl = r.blocks.slice();
    for (let i = bl.length - 1; i > 0; i--) { const j = Math.floor(nextR(s) * (i + 1)); [bl[i], bl[j]] = [bl[j], bl[i]]; }
    return { tpl: tplId, q: r.q, ask: r.ask, tol: r.tol, hook: r.hook || '', blocks: bl, ref: r.ref, chain: [], sub: null, max: Math.min(MAXCHAIN, r.ref.length + 3) };
  }
  const blk = (R, id) => R.blocks.find((b) => b.id === id);
  /** Value and units of a list of block ids. */
  const evalChain = (R, ids) => ids.reduce((acc, id) => { const b = blk(R, id); return { v: acc.v * b.v, d: mul(acc.d, b.d) }; }, { v: 1, d: {} });
  /** The reference chain: one block per reference group (the first block of that group in the round's library order). */
  function refIds(R) {
    const lib = TPL_ORDER(R);
    return R.ref.map((g) => (lib.find((b) => b.g === g) || lib.find((b) => b.id === g)).id);
  }
  const TPL_ORDER = (R) => R.blocks.slice().sort((a, b) => (a.id === 'rday' ? 1 : 0) - (b.id === 'rday' ? 1 : 0));
  const within = (R, ratio) => (R.tol >= 1 ? ratio <= 1 + R.tol && ratio >= 1 / (1 + R.tol) : Math.abs(ratio - 1) <= R.tol);
  const tolText = (R) => (R.tol >= 1 ? `within ×${1 + R.tol}` : `within ${Math.round(R.tol * 100)}%`);

  function judge(R) {
    const mine = evalChain(R, R.chain), ref = evalChain(R, refIds(R));
    const unitsOk = dimKey(mine.d) === dimKey(R.ask), ratio = mine.v / ref.v, ok = unitsOk && within(R, ratio);
    // what went wrong: groups in the reference that are missing; blocks used that are not in it
    const need = {}; R.ref.forEach((g) => { need[g] = (need[g] || 0) + 1; });
    const have = {}; R.chain.forEach((id) => { const g = blk(R, id).g; have[g] = (have[g] || 0) + 1; });
    const missing = Object.keys(need).filter((g) => (have[g] || 0) < need[g]), extra = Object.keys(have).filter((g) => (have[g] || 0) > (need[g] || 0));
    const why = (g) => R.blocks.filter((x) => x.g === g).map((x) => x.why).sort((a, b) => b.length - a.length)[0] || '';
    let hint = '';
    if (!ok) { const w = extra.map(why).find(Boolean) || missing.map(why).find(Boolean) || ''; hint = w; }
    return { v: mine.v, d: mine.d, ref: ref.v, unitsOk, ratio, ok, oom: Math.round(Math.log10(Math.max(ratio, 1 / ratio)) * 10) / 10, hint };
  }

  function create({ mode = 'sandbox', level = 0, seed = 7 } = {}) {
    const sb = mode !== 'challenge', li = sb ? 0 : Math.max(0, Math.min(LEVELS.length - 1, level | 0));
    const s = { mode: sb ? 'sandbox' : 'challenge', level: li, seed, rng: (Math.abs(seed | 0) % 2147483646) + 1, topic: li, round: 0, rounds: [], miss: null, msg: '' };
    for (let k = 0; k < 3; k++) nextR(s);
    if (sb) s.rounds = [gen(s, LEVELS[0].tpl[0])];
    else s.rounds = LEVELS[li].tpl.map((t) => gen(s, t));
    return s;
  }
  const cur = (s) => s.rounds[s.round];
    function apply(s, a) {
    if (!a || engine.status(s).phase !== 'playing') return s;
    const R = cur(s);
    if (a.type === 'add') {
      if (!R || R.sub) return s;
      const b = blk(R, a.b); if (!b || R.chain.length >= R.max || (!b.rep && R.chain.includes(b.id))) return s;
      const n = clone(s), C = cur(n); C.chain.push(b.id);
      const e = evalChain(C, C.chain);
      n.msg = `${b.top} ${b.sub}: the chain now reads ${say(e.v, e.d)}.${dimKey(e.d) === dimKey(C.ask) ? ' The units match the question.' : ''}`;
      return n;
    }
    if (a.type === 'undo') { if (!R || R.sub || !R.chain.length) return s; const n = clone(s); cur(n).chain.pop(); n.msg = 'Took the last block off.'; return n; }
    if (a.type === 'clear') { if (!R || R.sub || !R.chain.length) return s; const n = clone(s); cur(n).chain = []; n.msg = 'Chain cleared.'; return n; }
    if (a.type === 'submit') {
      if (!R || R.sub || !R.chain.length) return s;
      const n = clone(s), C = cur(n), J = judge(C);
      C.sub = { v: J.v, ok: J.ok ? 1 : 0, unitsOk: J.unitsOk ? 1 : 0, ratio: J.ratio, oom: J.oom, hint: J.hint };
      if (J.ok) n.msg = `Within the tolerance: you said ${say(J.v, J.d)}, the reference is ${say(J.ref, C.ask)} (×${sig(Math.max(J.ratio, 1 / J.ratio), 2)} off).`;
      else if (!J.unitsOk) n.msg = `Your chain is in ${unitName(J.d)}, but the question asks for ${unitName(C.ask)}.`;
      else n.msg = `You said ${say(J.v, J.d)}; the reference is ${say(J.ref, C.ask)}: ${J.ratio > 1 ? '' : '1/'}${sig(Math.max(J.ratio, 1 / J.ratio), 2)}× (${J.oom} orders of magnitude) off.`;
      if (!J.ok && n.mode === 'challenge') n.miss = { r: n.round, why: J.unitsOk ? `you were ${sig(Math.max(J.ratio, 1 / J.ratio), 2)}× too ${J.ratio > 1 ? 'high' : 'low'} (${J.oom} orders of magnitude)${J.hint ? ': you ' + J.hint : ''}` : `your answer was in ${unitName(J.d)}, not ${unitName(C.ask)}${J.hint ? ': you ' + J.hint : ''}` };
      return n;
    }
    if (a.type === 'next') {
      if (!R || !R.sub || !R.sub.ok) return s;
      if (s.mode === 'challenge') { if (s.round >= s.rounds.length - 1) return s; const n = clone(s); n.round++; n.msg = `Round ${n.round + 1} of 3.`; return n; }
      const n = clone(s); n.rounds = [gen(n, pick(n, LEVELS[n.topic].tpl))]; n.round = 0; n.msg = 'A new problem with new numbers.'; return n;
    }
    if (a.type === 'new' && s.mode === 'sandbox') { const n = clone(s); n.rounds = [gen(n, pick(n, LEVELS[n.topic].tpl))]; n.round = 0; n.msg = 'A new problem with new numbers.'; return n; }
    if (a.type === 'topic' && s.mode === 'sandbox') {
      const t = TOPICS.indexOf(a.value); if (t < 0 || t === s.topic) return s;
      const n = clone(s); n.topic = t; n.rounds = [gen(n, pick(n, LEVELS[t].tpl))]; n.round = 0; n.msg = `Topic: ${a.value}.`; return n;
    }
    return s;
  }
  function actions(s) {
    const R = cur(s), A = [];
    if (!R) return A;
    if (!R.sub) {
      R.blocks.forEach((b) => { if (R.chain.length < R.max && (b.rep || !R.chain.includes(b.id))) A.push({ type: 'add', b: b.id }); });
      if (R.chain.length) A.push({ type: 'undo' }, { type: 'clear' }, { type: 'submit' });
    } else if (R.sub.ok && (s.mode === 'sandbox' || s.round < s.rounds.length - 1)) A.push({ type: 'next' });
    if (s.mode === 'sandbox') { A.push({ type: 'new' }); TOPICS.forEach((t, i) => { if (i !== s.topic) A.push({ type: 'topic', value: t }); }); }
    return A;
  }
  function status(s) {
    if (s.mode !== 'challenge') return { phase: 'playing' };
    if (s.miss) return { phase: 'lost', reason: `round ${s.miss.r + 1}: ${s.miss.why}` };
    if (s.rounds.every((R) => R.sub && R.sub.ok)) {
      const err = s.rounds.reduce((a, R) => a + Math.abs(Math.log10(R.sub.ratio)), 0) / s.rounds.length;
      return { phase: 'won', score: Math.max(30, Math.min(100, Math.round(100 - 400 * err))) };
    }
    return { phase: 'playing' };
  }
  function invariants(s) {
    const e = [];
    if (!(s.round >= 0 && s.round < s.rounds.length)) e.push('round out of range');
    s.rounds.forEach((R, i) => {
      if (R.chain.length > R.max) e.push(`round ${i + 1}: chain too long`);
      R.chain.forEach((id) => { const b = blk(R, id); if (!b) e.push(`round ${i + 1}: unknown block ${id}`); });
      const ids = R.chain.filter((id) => !blk(R, id) || !blk(R, id).rep); if (new Set(ids).size !== ids.length) e.push(`round ${i + 1}: a single-use block used twice`);
      const ref = evalChain(R, refIds(R)); if (dimKey(ref.d) !== dimKey(R.ask) || !(ref.v > 0) || !isFinite(ref.v)) e.push(`round ${i + 1}: reference chain does not answer the question`);
      if (i > s.round && R.sub) e.push('a future round was answered');
    });
    return e;
  }
  function telemetry(prev, next, a) {
    const ev = [];
    if (a.type === 'submit') {
      const R = next.rounds[next.round];
      if (R.sub && R.sub.ok) {
        ev.push('requirement_traced');
        if (R.hook === 'servers') ev.push('traffic_spike_survived');
        if (R.hook === 'bw' || R.hook === 'lat') ev.push('bottleneck_identified');
      }
    }
    return ev;
  }
  /* demo scripts: solve level 2 exactly with the reference chains; lose level 1 by forgetting seconds-per-day */
  function solveScript(level, seed) {
    let s = create({ mode: 'challenge', level, seed }); const out = [];
    for (let r = 0; r < 3; r++) { refIds(cur(s)).forEach((id) => { out.push({ type: 'add', b: id }); s = apply(s, { type: 'add', b: id }); }); out.push({ type: 'submit' }); s = apply(s, { type: 'submit' }); if (r < 2) { out.push({ type: 'next' }); s = apply(s, { type: 'next' }); } }
    return out;
  }
  const engine = { id: ID, domain: 'swe', realtime: false, levels: LEVELS, create, actions, apply, status, invariants, telemetry, demo: {} };
  engine.demo.win = { opts: { mode: 'challenge', level: 1 }, actions: solveScript(1, 8) };
  { const s = create({ mode: 'challenge', level: 0, seed: 7 }), R = cur(s); engine.demo.loss = { opts: { mode: 'challenge', level: 0 }, actions: [{ type: 'add', b: refIds(R)[0] }, { type: 'add', b: refIds(R)[1] }, { type: 'submit' }] }; }
  engine._ = { judge, evalChain, refIds, say, unitName, dimKey, TPL, gen };
  if (typeof module !== 'undefined' && module.exports) { module.exports = engine; return; }

  /* ================= view ================= */
  const NX = root.NX;
  const f1 = (v) => (Math.round(v * 10) / 10).toString();
  const L = (x, y, t, o = {}) => NX.label(x, y, t, { size: 13, ...o });
  /** characters that fit in w px at this font size, sized for wide fallback fonts (about 0.6 em a character) */
  const fitN = (w, size) => Math.max(8, Math.floor(w / (size * 0.6)));
  const GOLD = '#f0b43c', OK = '#3a9e98', BAD = '#c94b5f', BLUE = '#5a7ec8';
  const rect = (x, y, w, h, fill, o = {}) => `<rect x="${f1(x)}" y="${f1(y)}" width="${f1(Math.max(0, w))}" height="${f1(Math.max(0, h))}" rx="${o.rx ?? 3}" fill="${fill}"${o.extra || ''}/>`;
  const btn = (a, label, o = {}) => `<button type="button" data-a="${a}"${o.p ? ` data-p='${JSON.stringify(o.p)}'` : ''}${o.pressed != null ? ` aria-pressed="${!!o.pressed}"` : ''}${o.off ? ' disabled' : ''}>${NX.esc(label)}</button>`;
  const tape = (x, y, w) => `<rect x="${f1(x + w / 2 - 28)}" y="${f1(y - 7)}" width="56" height="14" rx="2" fill="var(--tape)" transform="rotate(-2 ${f1(x + w / 2)} ${f1(y)})"/>`;
  const opCol = (b) => (b.top[0] === '÷' ? BLUE : b.top[0] === '×' ? GOLD : '#a8794c');

  const qH = (R, w) => 58 + NX.wrap(R.q, fitN(w - 28, 15)).length * 21 + 24;
  function question(s, x, y, w, H) {
    const R = cur(s), chars = fitN(w - 28, 15), lines = NX.wrap(R.q, chars), h = H || qH(R, w);
    let g = NX.sheet(x, y, w, h) + tape(x, y, w);
    const head = s.mode === 'challenge' ? `Round ${s.round + 1} of 3` : LEVELS[s.topic].title;
    g += L(x + 14, y + 28, head, { anchor: 'start', size: 15, weight: 800, halo: false });
    if (s.mode === 'challenge') s.rounds.forEach((Rr, i) => { const cx = x + w - 20 - (2 - i) * 22; g += `<circle cx="${cx}" cy="${y + 23}" r="7" fill="${Rr.sub ? (Rr.sub.ok ? OK : BAD) : i === s.round ? GOLD : 'var(--tint)'}" stroke="var(--line)" stroke-width="1.5"/>`; });
    lines.forEach((ln, i) => { g += L(x + 14, y + 54 + i * 21, ln, { anchor: 'start', size: 15, weight: 600, halo: false }); });
    const ans = `Answer in ${unitName(R.ask)}, ${tolText(R)}.`;
    g += L(x + 14, y + 54 + lines.length * 21 + 6, ans.length > fitN(w - 28, 13) ? `Answer ${tolText(R)}.` : ans, { anchor: 'start', halo: false, fill: 'var(--mute)', weight: 700 });
    return { g, h };
  }
  function tray(s, x, y, w, narrow, R = cur(s)) {
    const cols = narrow ? (w >= 380 ? 2 : 1) : w >= 900 ? 4 : w >= 640 ? 3 : 2, gap = 10, cw = (w - (cols - 1) * gap) / cols;
    const subChars = fitN(cw - 28, 13);
    const cards = R.blocks.map((b) => ({ b, lines: NX.wrap(b.sub, subChars).slice(0, 2) }));
    const rowH = Math.max(...cards.map((c) => 40 + c.lines.length * 17)) + 4;
    let g = L(x, y + 14, R.sub ? 'The blocks' : 'Blocks: tap one to add it to your chain', { anchor: 'start', weight: 800, halo: false, fill: 'var(--mute)' });
    const top = y + 26;
    cards.forEach(({ b, lines }, i) => {
      const cx = x + (i % cols) * (cw + gap), cy = top + Math.floor(i / cols) * (rowH + gap), used = R.chain.filter((id) => id === b.id).length, can = !R.sub && (b.rep || !used) && R.chain.length < R.max;
      const attrs = can ? ` data-a="add" data-p='{"b":"${b.id}"}' aria-label="Add ${NX.esc(b.top + ' ' + b.sub)}"` : '';
      g += `<g${attrs}${can ? '' : ' opacity=".5"'}>` + NX.sheet(cx, cy, cw, rowH, { fill: 'var(--sheet)', stroke: used ? 'var(--ink)' : 'var(--line)', sw: used ? 2.5 : 1.5 }) + rect(cx, cy, 8, rowH, opCol(b), { rx: 3 });
      g += L(cx + 18, cy + 24, b.top, { anchor: 'start', size: 17, weight: 800, halo: false });
      if (used) g += L(cx + cw - 10, cy + 22, b.rep ? `used ×${used}` : 'in chain', { anchor: 'end', halo: false, fill: 'var(--mute)', weight: 700 });
      lines.forEach((ln, j) => { g += L(cx + 18, cy + 44 + j * 17, ln, { anchor: 'start', halo: false, fill: 'var(--mute)', weight: 600 }); });
      g += '</g>';
    });
    const rows = Math.ceil(cards.length / cols);
    return { g, h: 26 + rows * (rowH + gap) - gap };
  }
  const chainH = (rows, narrow) => 56 + rows * (narrow ? 44 : 30) + 40;
  function chainPanel(s, x, y, w, narrow, rows) {
    const R = cur(s), ids = R.chain, rh = narrow ? 44 : 30, h = chainH(rows, narrow);
    let g = NX.sheet(x, y, w, h) + L(x + 14, y + 27, 'Your chain', { anchor: 'start', size: 15, weight: 800, halo: false });
    if (!ids.length) g += NX.para(x + 14, y + 60, 'Empty: start with the thing you are counting.', fitN(w - 28, 13), { anchor: 'start', size: 13, lh: 18, halo: false, fill: 'var(--mute)' });
    let acc = { v: 1, d: {} };
    ids.forEach((id, i) => {
      const b = blk(R, id); acc = { v: acc.v * b.v, d: mul(acc.d, b.d) };
      const yy = y + 58 + i * rh;
      g += rect(x + 14, yy - 13, 6, 18, opCol(b), { rx: 2 });
      const left = `${b.top} ${b.sub}`, right = `= ${say(acc.v, acc.d)}`;
      if (narrow) { const maxN = fitN(w - 42, 13); g += L(x + 28, yy, left.length > maxN ? left.slice(0, maxN - 1) + '…' : left, { anchor: 'start', halo: false, weight: 700 }) + L(x + 28, yy + 18, right, { anchor: 'start', halo: false, fill: 'var(--mute)', weight: 700 }); }
      else { const maxL = Math.max(8, fitN(w - 54, 13) - right.length); g += L(x + 28, yy, left.length > maxL ? left.slice(0, maxL - 1) + '…' : left, { anchor: 'start', halo: false, weight: 700 }) + L(x + w - 14, yy, right, { anchor: 'end', halo: false, weight: 800 }); }
    });
    const match = ids.length && dimKey(acc.d) === dimKey(R.ask);
    g += L(x + 14, y + h - 16, ids.length ? (match ? `Units match: ${unitName(R.ask)}` : `Units now: ${unitName(acc.d)}`) : `Goal units: ${unitName(R.ask)}`, { anchor: 'start', halo: false, weight: 800, fill: ids.length ? (match ? 'var(--good)' : '#a86d00') : 'var(--mute)' });
    return { g, h };
  }
  /** The ruler: a log scale of powers of ten, your value, and after submitting the reference with its tolerance band. */
  function ruler(s, x, y, w) {
    const R = cur(s), mine = evalChain(R, R.chain), ref = R.sub ? evalChain(R, refIds(R)).v : null, h = 112;
    const vals = [mine.v > 0 && R.chain.length ? mine.v : null, ref].filter((v) => v);
    const c = vals.length ? vals.reduce((a, v) => a + Math.log10(v), 0) / vals.length : 3, lo = Math.floor(Math.min(c - 3, ...vals.map((v) => Math.log10(v) - 1))), hi = Math.ceil(Math.max(c + 3, ...vals.map((v) => Math.log10(v) + 1)));
    const ax0 = x + 20, ax1 = x + w - 20, X = (lv) => ax0 + ((lv - lo) / (hi - lo)) * (ax1 - ax0), ay = y + 70;
    let g = NX.sheet(x, y, w, h) + L(x + 14, y + 27, 'Order of magnitude', { anchor: 'start', size: 15, weight: 800, halo: false });
    g += `<line x1="${f1(ax0)}" y1="${ay}" x2="${f1(ax1)}" y2="${ay}" stroke="var(--line)" stroke-width="3"/>`;
    const step = Math.max(1, Math.ceil((hi - lo) / Math.max(3, Math.floor((ax1 - ax0) / 54))));
    for (let p = lo; p <= hi; p++) { const xx = X(p); g += `<line x1="${f1(xx)}" y1="${ay - 6}" x2="${f1(xx)}" y2="${ay + 6}" stroke="var(--mute)" stroke-width="2"/>`; if ((p - lo) % step === 0) g += L(xx, ay + 26, `10${sup(p)}`, { halo: false, fill: 'var(--mute)', weight: 700 }); }
    if (ref) {
      const lr = Math.log10(ref), t = R.tol >= 1 ? Math.log10(1 + R.tol) : Math.log10(1 + R.tol);
      g += rect(X(lr - t), ay - 9, Math.max(4, X(lr + t) - X(lr - t)), 18, OK, { rx: 4, extra: ' opacity=".35"' });
      g += `<line x1="${f1(X(lr))}" y1="${ay - 16}" x2="${f1(X(lr))}" y2="${ay + 10}" stroke="var(--good)" stroke-width="3"/>` + L(X(lr), ay - 22, 'reference', { fill: 'var(--good)', weight: 800 });
    }
    if (R.chain.length && mine.v > 0) { const lm = Math.log10(mine.v), col = R.sub ? (R.sub.ok ? OK : BAD) : GOLD; g += `<circle cx="${f1(X(lm))}" cy="${ay}" r="8" fill="${col}" stroke="#fff" stroke-width="2"/>`; if (!ref || Math.abs(X(lm) - X(Math.log10(ref))) > 80) g += L(X(lm), ay - 22, 'you', { weight: 800, fill: col === GOLD ? 'var(--ink)' : col === OK ? 'var(--good)' : 'var(--red)' }); }
    return { g, h };
  }
  const SUP = { '-': '⁻', 0: '⁰', 1: '¹', 2: '²', 3: '³', 4: '⁴', 5: '⁵', 6: '⁶', 7: '⁷', 8: '⁸', 9: '⁹' };
  const sup = (p) => String(p).split('').map((ch) => SUP[ch]).join('');
  const refLines = (R, w) => NX.wrap('Reference chain: ' + refIds(R).map((id) => { const b = blk(R, id); return `${b.top} ${b.sub}`; }).join(', then '), fitN(w - 28, 13));
  const verdictH = (R, w) => { const n = fitN(w - 28, 13); return 46 + ((n < 48 ? 2 : 1) + (n < 76 ? 2 : 1) + (n < 40 ? 1 : 0) + refLines(R, w).length + 3) * 20 + 14; };
  function verdict(s, x, y, w, H) {
    const R = cur(s);
    if (!R.sub) { const h = H || 80; return { g: NX.sheet(x, y, w, h, { fill: 'none', stroke: 'var(--line)', dash: '6 5', shadow: false }) + L(x + 14, y + 28, 'The reference appears here', { anchor: 'start', size: 15, weight: 800, halo: false, fill: 'var(--mute)' }) + NX.wrap('when you submit: its chain, the ratio and the order of magnitude.', fitN(w - 28, 13)).map((ln, i) => L(x + 14, y + 52 + i * 20, ln, { anchor: 'start', halo: false, fill: 'var(--mute)', weight: 600 })).join(''), h }; }
    const J = judge(R), refs = refIds(R), chars = fitN(w - 28, 13);
    const head = R.sub.ok ? 'Within tolerance' : R.sub.unitsOk ? `Off by ${sig(Math.max(J.ratio, 1 / J.ratio), 2)}×` : 'Wrong units';
    const lines = [...NX.wrap(`You: ${say(J.v, J.d)}`, chars), ...NX.wrap(`Reference: ${say(J.ref, R.ask)} (exact for these numbers)`, chars)];
    const chain = NX.wrap('Reference chain: ' + refs.map((id) => { const b = blk(R, id); return `${b.top} ${b.sub}`; }).join(', then '), chars);
    const hint = !R.sub.ok && J.hint ? NX.wrap('You ' + J.hint + '.', chars).slice(0, 3) : [];
    const h = H || 46 + (lines.length + chain.length + hint.length) * 20 + 14;
    let g = NX.sheet(x, y, w, h, { stroke: R.sub.ok ? OK : BAD, sw: 2.5 }) + L(x + 14, y + 28, head, { anchor: 'start', size: 15, weight: 800, halo: false, fill: R.sub.ok ? 'var(--good)' : 'var(--red)' });
    let yy = y + 54;
    lines.forEach((ln) => { g += L(x + 14, yy, ln, { anchor: 'start', halo: false, weight: 700 }); yy += 20; });
    chain.forEach((ln) => { g += L(x + 14, yy, ln, { anchor: 'start', halo: false, fill: 'var(--mute)', weight: 600 }); yy += 20; });
    hint.forEach((ln) => { g += L(x + 14, yy, ln, { anchor: 'start', halo: false, fill: 'var(--red)', weight: 700 }); yy += 20; });
    return { g, h };
  }
  /** Slot heights are the largest any round of this level needs, so the stage never jumps while you play. */
  function render(ctx, s) {
    const W = ctx.w, pad = ctx.narrow ? 12 : 16, fw = W - 2 * pad, RS = s.rounds, stack = ctx.narrow || W < 860;
    const rows = Math.max(...RS.map((R) => R.max)), lw = stack ? fw : Math.round(fw * 0.56), rw = stack ? fw : fw - lw - 18, tall = ctx.narrow || rw < 640;
    const Hq = Math.max(...RS.map((R) => qH(R, lw))), Hv = Math.max(...RS.map((R) => verdictH(R, rw))), Ht = Math.max(...RS.map((R) => tray(s, 0, 0, lw, ctx.narrow, R).h));
    let y = pad, g = '';
    if (stack) {
      // phone order: the question, then the blocks you tap, then the chain they build, then the verdict
      g += question(s, pad, y, fw, Hq).g; y += Hq + 14;
      g += tray(s, pad, y, fw, ctx.narrow).g; y += Ht + 14;
      g += chainPanel(s, pad, y, fw, tall, rows).g; y += chainH(rows, tall) + 14;
      g += verdict(s, pad, y, fw, Hv).g; y += Hv + 14;
      const Ru = ruler(s, pad, y, fw); g += Ru.g; y += Ru.h + 14;
    } else {
      const rx = pad + lw + 18;
      g += question(s, pad, y, lw, Hq).g;
      let ry = y; g += chainPanel(s, rx, ry, rw, tall, rows).g; ry += chainH(rows, tall) + 14;
      g += verdict(s, rx, ry, rw, Hv).g; ry += Hv + 14;
      const Ru = ruler(s, rx, ry, rw); g += Ru.g; ry += Ru.h + 14;
      g += tray(s, pad, y + Hq + 18, lw, false).g;
      y = Math.max(ry - 14, y + Hq + 18 + Ht) + 14;
    }
    return { svg: g, h: Math.ceil(y + pad - 14) };
  }
  function controls(s) {
    const R = cur(s);
    let c = '<h4>Your chain</h4>' + btn('undo', 'Undo', { off: !R.chain.length || !!R.sub }) + btn('clear', 'Clear', { off: !R.chain.length || !!R.sub }) + btn('submit', 'Submit estimate', { off: !R.chain.length || !!R.sub });
    if (R.sub && R.sub.ok && (s.mode === 'sandbox' || s.round < 2)) c += btn('next', s.mode === 'sandbox' ? 'Another one' : 'Next round');
    if (s.mode === 'sandbox') c += `<h4>Practise a topic</h4><select data-a="topic" aria-label="Topic">${TOPICS.map((t, i) => `<option${i === s.topic ? ' selected' : ''}>${NX.esc(t)}</option>`).join('')}</select>` + btn('new', 'New numbers');
    return c;
  }
  NX.registerSim({
    id: ID, title: 'Estimate It', engine,
    howto: {
      tap: 'Read the question, then tap blocks to build a chain: start with what you count, then multiply or divide by rates and time. Undo or Clear to change it. Submit when the chain says "Units match".',
      win: 'Each of the three rounds must land within the tolerance in the goal; one miss ends the level and shows the reference chain.',
      sandboxWin: 'No score here: pick a topic, build a chain, submit and compare with the reference, then try "Another one".',
      terms: [['chain', 'numbers multiplied left to right; their units cancel like fractions'], ['QPS', 'queries (requests) a second'], ['order of magnitude', 'the power of ten: 3,000 and 9,000 are both "thousands"']],
    },
    sandbox: 'Practise any kind of estimate with fresh numbers: build the chain from blocks, watch the units cancel, then submit.',
    view: {
      /* first-run steps for every round: build, match the units, submit, move on */
      guide(s) {
        const R = cur(s), mine = evalChain(R, R.chain), match = R.chain.length > 0 && dimKey(mine.d) === dimKey(R.ask), more = R.sub && R.sub.ok && (s.mode === 'sandbox' || s.round < 2);
        const steps = [
          { t: 'Read the question, then tap the block for the thing you are counting.', done: R.chain.length > 0 },
          { t: `Tap blocks that multiply or divide by rates and time until the units read “${unitName(R.ask)}”.`, done: match || !!R.sub },
          { t: 'Units match: tap "Submit estimate".', done: !!R.sub },
        ];
        if (more) steps.push({ t: s.mode === 'sandbox' ? 'Tap "Another one" for fresh numbers.' : 'Tap "Next round".', done: false });
        const k = steps.findIndex((x) => !x.done);
        return { steps, next: k === 2 ? '.nxs-ctl [data-a="submit"]' : k === 3 ? '.nxs-ctl [data-a="next"]' : null };
      },
      render(ctx, s) {
        const out = render(ctx, s), R = cur(s), mine = evalChain(R, R.chain);
        const done = s.rounds.filter((x) => x.sub && x.sub.ok).length;
        return {
          svg: out.svg, h: out.h, controls: controls(s),
          say: (s.msg || 'Read the question, then tap blocks to build the estimate. Each block carries its units, so the chain tells you when the units match.') + (R.chain.length && !R.sub ? ` Chain so far: ${say(mine.v, mine.d)}.` : ''),
          stats: [
            { label: 'your chain so far', value: R.chain.length ? say(mine.v, mine.d).split(' ').slice(0, 2).join(' ') : '–' },
            { label: 'blocks in the chain', value: R.chain.length },
            { label: s.mode === 'challenge' ? 'rounds solved (of 3)' : 'solved this session', value: done },
          ],
        };
      },
    },
  });
})(typeof window !== 'undefined' ? window : globalThis);

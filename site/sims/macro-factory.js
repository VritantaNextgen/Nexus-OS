/* Macro Factory (island: auto). Messy records ride a conveyor as paper slips. The learner places machines
   on the belt (trim, case, regex, date, dedupe, fill, schema, lookup, pivot, chart), sets each one and puts
   them in order; the tray is compared cell by cell with a target report. Level 4 runs the same job every
   night as a scheduled DAG against a flaky source, with retries and exit-code checks.
   Engine: pure, deterministic, JSON state. View: isometric belt seen corner-on plus flat inspection sheets. */
(function (root) {
  'use strict';
  const ID = 'macro-factory';
  const clone = (s) => JSON.parse(JSON.stringify(s));
  const MAXM = 6;

  /* ---------- machines ---------- */
  const TOOLS = {
    trim: { n: 'Trim', opts: [], what: 'cuts spaces off both ends of every cell (not the ones inside)' },
    case: { n: 'Case', opts: ['upper', 'lower', 'title'], what: 'rewrites the letter case of the text column' },
    regex: { n: 'Regex', opts: null, what: 'matches a pattern, then replaces it or keeps the captured group' },
    date: { n: 'Date', opts: ['mdy', 'dmy'], what: 'reads slash dates in the order you pick and writes YYYY-MM-DD' },
    dedupe: { n: 'Dedupe', opts: ['key', 'row'], what: 'drops a slip whose key already went past' },
    fill: { n: 'Fill', opts: ['zero', 'drop'], what: 'deals with blank cells from the source' },
    schema: { n: 'Schema', opts: [], what: 'checks types and required fields; failures drop into the reject bin' },
    lookup: { n: 'Lookup', opts: ['approx', 'exact'], what: 'finds each customer code in the customer table and copies its region' },
    pivot: { n: 'Pivot', opts: ['region', 'month', 'rm'], what: 'groups the slips and sums their amounts' },
    chart: { n: 'Chart', opts: ['bar', 'line', 'pie'], what: 'draws the pivot table as a chart' },
  };
  const KINDS = Object.keys(TOOLS);
  const OPTL = { upper: 'UPPER', lower: 'lower', title: 'Title', mdy: 'MM/DD', dmy: 'DD/MM', key: 'key', row: 'whole row', zero: 'blank → 0', drop: 'drop row', approx: 'approx', exact: 'exact', region: 'region', month: 'month', rm: 'region×month', bar: 'bar', line: 'line', pie: 'pie' };
  const RX = {
    sp0: { col: 'name', show: '\\s → ""', re: /\s/g, to: '' },
    sp: { col: 'name', show: '\\s+ → " "', re: /\s+/g, to: ' ' },
    tagG: { col: 'cust', show: '<(.*)>', re: /<(.*)>/, ext: true },
    tagL: { col: 'cust', show: '<(.*?)>', re: /<(.*?)>/, ext: true },
    n9: { col: 'amt', show: '[^0-9] → ""', re: /[^0-9]/g, to: '' },
    nD: { col: 'amt', show: '[^0-9.] → ""', re: /[^0-9.]/g, to: '' },
  };
  const COLN = { name: 'name', date: 'date', amt: 'amount', cust: 'customer', region: 'region' };
  const REF = [['C01', 'North'], ['C02', 'South'], ['C03', 'East'], ['C05', 'West']];
  const FILES = [
    { name: 'Guest list', cols: ['name', 'date'], add: [], show: ['name', 'date'], text: 'name', rx: ['sp0', 'sp'], day: '15/04/2026',
      rows: [['  asha rao', '03/04/2026'], ['VIKRAM SINGH ', '2026-04-05'], ['meera   iyer', '15/04/2026'], ['Asha Rao', '03/04/2026'], ['ravi kumar', '2026-04-09'], ['asha rao', '2026-04-12']],
      schema: [['name', 'req'], ['date', 'iso']],
      sol: [['trim'], ['regex', 'sp'], ['case', 'title'], ['date', 'dmy'], ['dedupe', 'row']],
      order: [['trim', 'dedupe'], ['case', 'dedupe']] },
    { name: 'Payments', cols: ['cust', 'amt'], add: ['region'], show: ['cust', 'region', 'amt'], text: 'cust', rx: ['tagG', 'tagL'], ref: REF,
      rows: [['<C01> paid by <card>', '1200.5'], ['<C02> paid by <upi>', '850'], ['<C03> paid by <cash>', ''], ['<C04> paid by <upi>', '300'], ['<C05> paid by <card>', 'n/a'], ['<C01> paid by <upi>', '410'], ['<C02> paid by <card>', '95.25']],
      schema: [['cust', 'code'], ['region', 'req'], ['amt', 'num']],
      sol: [['regex', 'tagL'], ['lookup', 'exact'], ['schema']],
      order: [['regex', 'lookup'], ['lookup', 'schema']] },
    { name: 'Monthly sales', cols: ['cust', 'date', 'amt'], add: ['region'], show: ['cust', 'date', 'region', 'amt'], text: 'cust', rx: ['n9', 'nD'], ref: REF, day: '14/03/2026', chart: 'line',
      rows: [['C01', '03/02/2026', '₹1,200.50'], ['C02', '2026-02-14', '850'], ['C01', '14/03/2026', '₹2,000'], ['C03', '2026-03-20', '₹450.25'], ['C02', '04/03/2026', '1,100'], ['C01', '2026-04-02', '₹2,600'], ['C03', '09/04/2026', '700.75'], ['C02', '2026-04-18', '₹1,300.50']],
      schema: [['cust', 'code'], ['date', 'iso'], ['region', 'req'], ['amt', 'num']],
      sol: [['regex', 'nD'], ['date', 'dmy'], ['lookup', 'exact'], ['pivot', 'rm'], ['chart', 'line']],
      order: [['regex', 'pivot'], ['date', 'pivot'], ['lookup', 'pivot'], ['pivot', 'chart']] },
  ];
  const optsOf = (k, F) => (k === 'regex' ? F.rx : TOOLS[k].opts);

  /* ---------- cell helpers ---------- */
  const isNum = (v) => /^-?\d+(\.\d+)?$/.test(v);
  const fmt = (x) => String(Math.round(x * 100) / 100);
  const DIM = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  const okDate = (y, m, d) => m >= 1 && m <= 12 && d >= 1 && d <= (m === 2 && y % 4 === 0 && (y % 100 !== 0 || y % 400 === 0) ? 29 : DIM[m - 1]);
  const isISO = (v) => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(v); return !!m && okDate(+m[1], +m[2], +m[3]); };
  const p2 = (n) => String(n).padStart(2, '0');
  function readDate(v, f) {
    if (isISO(v)) return [v, 'already YYYY-MM-DD'];
    const m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(v);
    if (!m) return ['#BAD DATE', 'not a date it can read'];
    const d = f === 'dmy' ? +m[1] : +m[2], mo = f === 'dmy' ? +m[2] : +m[1];
    if (!okDate(+m[3], mo, d)) return ['#BAD DATE', mo > 12 ? `there is no month ${mo}` : 'no such day'];
    return [`${m[3]}-${p2(mo)}-${p2(d)}`, f === 'dmy' ? 'read day first' : 'read month first'];
  }
  const RULE = {
    req: (v, k) => (v === '' ? `${COLN[k]} is blank` : v === '#N/A' ? `${COLN[k]} is #N/A` : ''),
    num: (v, k) => (v === '' ? `${COLN[k]} is blank` : isNum(v) ? '' : `${COLN[k]} "${v}" is not a number`),
    iso: (v, k) => (isISO(v) ? '' : `${COLN[k]} "${v}" is not YYYY-MM-DD`),
    code: (v, k) => (/^C\d\d$/.test(v) ? '' : `${COLN[k]} is not a code like C01`),
  };

  /** One machine over the slips. Returns new rows, notes (what changed, for the inspector) and idle (why it did nothing). */
  function machine(m, rows, F, st) {
    const notes = [];
    const idle = (why) => ({ rows, notes, idle: why });
    if (st.piv && m.k !== 'chart' && m.k !== 'pivot') return idle('the Pivot already summed the slips into one table; this machine only works on row slips');
    const set = (r, col, v, why) => { if (r.c[col] === v) return r; notes.push({ id: r.id, col, from: r.c[col], to: v, why: why || '' }); return { id: r.id, c: { ...r.c, [col]: v } }; };
    const drop = (r, bin, why) => { notes.push({ id: r.id, bin, why }); return null; };
    const live = (a) => a.filter(Boolean);
    switch (m.k) {
      case 'trim': return { rows: rows.map((r) => Object.keys(r.c).reduce((x, k) => set(x, k, x.c[k].trim()), r)), notes };
      case 'case': {
        const f = m.o === 'upper' ? (v) => v.toUpperCase() : m.o === 'lower' ? (v) => v.toLowerCase() : (v) => v.replace(/\S+/g, (w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase());
        return { rows: rows.map((r) => set(r, F.text, f(r.c[F.text]))), notes };
      }
      case 'regex': {
        const R = RX[m.o];
        if (!F.cols.includes(R.col)) return idle(`this file has no ${COLN[R.col]} column`);
        return { rows: rows.map((r) => { const v = r.c[R.col]; if (!R.ext) return set(r, R.col, v.replace(R.re, R.to)); const mm = R.re.exec(v); return mm ? set(r, R.col, mm[1]) : r; }), notes };
      }
      case 'date':
        if (!F.cols.includes('date')) return idle('this file has no date column');
        return { rows: rows.map((r) => { const [v, why] = readDate(r.c.date, m.o); return set(r, 'date', v, why); }), notes };
      case 'dedupe': {
        const seen = new Map(), key = (r) => (m.o === 'row' ? F.show.map((k) => r.c[k]).join('\u0001') : r.c[F.text]);
        return { rows: live(rows.map((r) => { const k = key(r); if (seen.has(k)) return drop(r, 'dup', `same ${m.o === 'row' ? 'row' : COLN[F.text]} as #${seen.get(k)}`); seen.set(k, r.id); return r; })), notes };
      }
      case 'fill':
        return { rows: live(rows.map((r) => { const gaps = F.cols.filter((k) => r.c[k] === ''); if (!gaps.length) return r; if (m.o === 'drop') return drop(r, 'gap', `${COLN[gaps[0]]} is blank`); return gaps.reduce((x, k) => set(x, k, '0', 'blank became 0'), r); })), notes };
      case 'schema':
        return { rows: live(rows.map((r) => { const bad = F.schema.map(([k, rule]) => RULE[rule](r.c[k] ?? '', k)).find(Boolean); return bad ? drop(r, 'rej', bad) : r; })), notes };
      case 'lookup': {
        if (!F.ref) return idle('this file has no customer table to look in');
        return { rows: rows.map((r) => {
          const key = r.c.cust, hit = m.o === 'exact' ? F.ref.find(([c]) => c === key) : F.ref.filter(([c]) => c <= key).pop();
          const why = !hit ? `no ${key} in the table` : hit[0] === key ? `found ${key}` : `no ${key}; took the nearest code below, ${hit[0]}`;
          return set(r, 'region', hit ? hit[1] : '#N/A', why);
        }), notes };
      }
      case 'pivot': {
        if (!F.cols.includes('amt')) return idle('this file has no amount column to sum');
        const rl = (r) => (m.o === 'month' ? 'all' : r.c.region || '(blank)');
        const cl = (r) => (m.o === 'region' ? 'total' : isISO(r.c.date || '') ? r.c.date.slice(0, 7) : '(bad date)');
        const rk = [...new Set(rows.map(rl))].sort(), ck = [...new Set(rows.map(cl))].sort();
        const sum = rk.map(() => ck.map(() => null)), cnt = rk.map(() => ck.map(() => 0));
        rows.forEach((r) => { const i = rk.indexOf(rl(r)), j = ck.indexOf(cl(r)); cnt[i][j]++; if (sum[i][j] === '#VALUE!') return; sum[i][j] = isNum(r.c.amt) ? (sum[i][j] || 0) + parseFloat(r.c.amt) : '#VALUE!'; });
        const v = sum.map((row) => row.map((x) => (x === null ? '–' : typeof x === 'number' ? fmt(x) : x)));
        st.piv = { rk, ck, v };
        rk.forEach((a, i) => ck.forEach((b, j) => { if (cnt[i][j]) notes.push({ grp: [a, b], n: cnt[i][j], to: v[i][j] }); }));
        return { rows, notes };
      }
      case 'chart':
        if (!st.piv) return idle('a chart needs a summary table: put a Pivot before it');
        st.chart = m.o; notes.push({ info: `drew a ${m.o} chart of the pivot` });
        return { rows, notes };
      default: return idle('unknown machine');
    }
  }
  /** Send every raw slip through the belt. steps[i] describes machine i. */
  function run(F, pipe) {
    let rows = F.rows.map((r, i) => { const c = {}; F.cols.forEach((k, j) => { c[k] = r[j]; }); F.add.forEach((k) => { c[k] = ''; }); return { id: i + 1, c }; });
    const st = { piv: null, chart: null }, steps = [], gone = [];
    pipe.forEach((m) => { const res = machine(m, rows, F, st); rows = res.rows; res.notes.forEach((n) => { if (n.bin) gone.push(n); }); steps.push({ notes: res.notes, idle: res.idle || '', n: rows.length, piv: !!st.piv }); });
    return { steps, rows, gone, piv: st.piv, chart: st.chart };
  }
  const solPipe = (F) => F.sol.map(([k, o]) => (o ? { k, o } : { k }));
  const TGT = {};
  const target = (f) => TGT[f] || (TGT[f] = run(FILES[f], solPipe(FILES[f])));
  /** Cell-by-cell comparison of the tray with the target report. */
  function compare(f, tr) {
    const F = FILES[f], T = target(f), res = { bad: 0, cells: {}, missing: [], extra: [], pivBad: 0, chartBad: false, shape: false };
    if (T.piv) {
      const o = tr.piv || { rk: [], ck: [], v: [] }, get = (P, a, b) => { const i = P.rk.indexOf(a), j = P.ck.indexOf(b); return i < 0 || j < 0 ? undefined : P.v[i][j]; };
      const rk = [...new Set(T.piv.rk.concat(o.rk))], ck = [...new Set(T.piv.ck.concat(o.ck))];
      rk.forEach((a) => ck.forEach((b) => { const g = get(o, a, b), w = get(T.piv, a, b); if ((g ?? '–') !== (w ?? '–')) { res.pivBad++; res.cells[a + '|' + b] = w ?? '–'; } }));
      if (!tr.piv) res.pivBad = Math.max(res.pivBad, 1);
      res.bad += res.pivBad;
      if (F.chart && tr.chart !== F.chart) { res.chartBad = true; res.bad++; }
      return res;
    }
    if (tr.piv) { res.shape = true; res.bad++; }
    const want = new Map(T.rows.map((r) => [r.id, r])), have = new Set(tr.rows.map((r) => r.id));
    tr.rows.forEach((r) => { const w = want.get(r.id); if (!w) { res.extra.push(r.id); res.bad += F.show.length; return; } F.show.forEach((k) => { if (r.c[k] !== w.c[k]) { res.cells[r.id + '|' + k] = w.c[k]; res.bad++; } }); });
    T.rows.forEach((r) => { if (!have.has(r.id)) { res.missing.push(r.id); res.bad += F.show.length; } });
    return res;
  }

  /* ---------- why a shipped report was wrong (names the misconception, hints the fix) ---------- */
  function explain(code, F) {
    const nm = F.text === 'name';
    const W = {
      'miss:trim': 'stray spaces were never trimmed, so "··asha rao" can never equal "Asha Rao": add a Trim machine',
      'miss:regex:name': 'Trim only cuts the ends, so "meera···iyer" kept its inner run of spaces: a Regex that squeezes \\s+ into one space fixes it',
      'miss:case': 'names arrived in UPPER, lower and mixed case: a Case machine set to Title makes them match',
      'miss:date': 'dates arrived in two formats: a Date machine must turn every one into YYYY-MM-DD',
      'miss:dedupe': 'the same visit came through twice: add a Dedupe machine after the names are tidy',
      'miss:regex:cust': 'the customer code is buried in the note: extract it with a Regex before the Lookup',
      'miss:lookup': 'no region was filled in: a Lookup must find each customer code in the customer table',
      'miss:schema': 'bad slips (a blank amount, "n/a", an unknown customer) went into the report: a Schema machine sends them to the reject bin',
      'miss:regex:amt': 'amounts like "₹1,200.50" are text, not numbers, so the Pivot could not add them: strip the symbol and commas with a Regex',
      'miss:pivot': 'the report wants totals by region and month: add a Pivot',
      'miss:chart': 'the report needs a chart: add a Chart after the Pivot',
      'opt:date:mdy': `the Date machine read the dates month-first, but this source writes the day first (${F.day} has no month ${String(F.day || '').slice(0, 2)}): set it to DD/MM`,
      'opt:case:upper': nm ? 'the target wants names in Title Case, not UPPER CASE' : 'changing the case of the codes broke the exact match in the Lookup',
      'opt:case:lower': nm ? 'the target wants names in Title Case, not lower case' : 'lower-casing the codes broke the exact match in the Lookup',
      'opt:case:title': 'Title Case changed the notes, so the codes no longer matched',
      'opt:dedupe:key': `Dedupe on the ${COLN[F.text]} alone threw away a real second visit; only a copy of the whole row is a duplicate`,
      'opt:dedupe:row': 'Dedupe dropped slips the target keeps',
      'opt:regex:sp0': '\\s → "" deleted every space and glued first and last names together ("AshaRao"): squeeze runs with \\s+ → " " instead',
      'opt:regex:tagG': '<(.*)> is greedy: .* ran on to the LAST ">" and grabbed "C01> paid by <card"; the lazy <(.*?)> stops at the first ">"',
      'opt:regex:n9': '[^0-9] also deleted the decimal point, so "₹1,200.50" became 120050: keep the dot with [^0-9.]',
      'opt:lookup:approx': 'approximate match quietly returned the nearest code below a missing one (C04 became East): use exact match so an unknown customer shows #N/A',
      'opt:pivot:region': 'a Pivot by region alone lumped every month together: group by region × month',
      'opt:pivot:month': 'a Pivot by month alone lumped every region together: group by region × month',
      'opt:chart:bar': 'the question is which way each region is heading: bars compare categories, but a line shows a trend over time',
      'opt:chart:pie': 'a pie shows parts of one whole and cannot show change from month to month: use a line chart',
      'opt:fill:zero': 'filling a blank amount with 0 invented a sale that never happened: reject that slip instead',
      'opt:fill:drop': 'Fill dropped slips the target keeps',
      'ord:trim>dedupe': 'Dedupe ran before Trim, so "··asha rao" and "Asha Rao" still looked different and the copy slipped through: move Dedupe after the cleaning machines',
      'ord:case>dedupe': 'Dedupe ran before Case, so "asha rao" and "Asha Rao" still looked different and the copy slipped through: move Dedupe after Case',
      'ord:regex>lookup': 'the Lookup ran before the Regex pulled out the code, so it searched for the whole note: put the Regex first',
      'ord:lookup>schema': 'Schema checked the slips before the Lookup added a region, so they failed "region is required": put Schema after Lookup',
      'ord:regex>pivot': 'the Pivot summed the amounts before the Regex cleaned them: every row machine must come before the Pivot',
      'ord:date>pivot': 'the Pivot grouped by month before the Date machine fixed the dates: every row machine must come before the Pivot',
      'ord:lookup>pivot': 'the Pivot grouped by region before the Lookup filled it in: every row machine must come before the Pivot',
      'ord:pivot>chart': 'the Chart ran before the Pivot: a chart needs the summary table, so put it after the Pivot',
    };
    return W[code] || '';
  }
  function diagnose(f, pipe) {
    const F = FILES[f], bad = (p) => compare(f, run(F, p)).bad, base = bad(pipe), used = new Set(), at = {};
    for (const [k, o] of F.sol) {
      let i = pipe.findIndex((m, x) => !used.has(x) && m.k === k && (o == null || m.o === o));
      if (i < 0) {
        const j = pipe.findIndex((m, x) => !used.has(x) && m.k === k && (k !== 'regex' || RX[m.o].col === RX[o].col));
        if (j < 0) return explain('miss:' + k + (k === 'regex' ? ':' + RX[o].col : ''), F) || `the report needed a ${TOOLS[k].n} machine`;
        const fix = clone(pipe); fix[j].o = o;
        if (bad(fix) < base) return explain(`opt:${k}:${pipe[j].o}`, F) || `the ${TOOLS[k].n} machine has the wrong setting`;
        i = j;
      }
      used.add(i); at[k] = i;
    }
    for (let i = 0; i < pipe.length; i++) {
      if (used.has(i)) continue;
      if (bad(pipe.filter((_, x) => x !== i)) < base) return explain(`opt:${pipe[i].k}:${pipe[i].o}`, F) || `the extra ${TOOLS[pipe[i].k].n} machine changed slips the target wanted left alone`;
    }
    for (const [a, b] of F.order) {
      if (at[a] == null || at[b] == null || at[a] < at[b]) continue;
      const fix = clone(pipe), [mv] = fix.splice(at[b], 1); fix.splice(at[a], 0, mv);
      if (bad(fix) < base) return explain(`ord:${a}>${b}`, F);
    }
    const c = compare(f, run(F, pipe)), k = Object.keys(c.cells)[0];
    if (k) { const [id, col] = k.split('|'); return `slip #${id} ${COLN[col] || col} does not match the target, which wants "${c.cells[k]}"`; }
    return 'the tray does not match the target report';
  }

  /* ---------- level 4: the nightly job as a DAG ---------- */
  const STEPS = ['fs', 'fc', 'cl', 'lk', 'pv', 'pb'];
  const SN = { fs: 'Fetch sales', fc: 'Fetch customers', cl: 'Clean', lk: 'Lookup', pv: 'Pivot', pb: 'Publish' };
  const DEPS = { fs: [], fc: [], cl: ['fs'], lk: ['cl', 'fc'], pv: ['lk'], pb: ['pv'] };
  const IO = { fs: ['the sales source', 'sales.csv'], fc: ['the customer system', 'customers.csv'], cl: ['sales.csv', 'clean.csv'], lk: ['clean.csv + customers.csv', 'joined.csv'], pv: ['joined.csv', 'pivot.csv'], pb: ['pivot.csv', 'the report'] };
  const NIGHTS = 4, DOWN = 99, START_EDGES = [['fs', 'cl'], ['lk', 'pv'], ['pv', 'pb']];
  const reach = (E, a) => { const out = new Set([a]), st = [a]; while (st.length) { const x = st.pop(); E.forEach(([p, q]) => { if (p === x && !out.has(q)) { out.add(q); st.push(q); } }); } return out; };
  const hasEdge = (E, a, b) => E.some(([p, q]) => p === a && q === b);
  const cyclic = (E, a, b) => a === b || reach(E, b).has(a);
  /** Failures per night: 0, 1 and 2 transient failures and one night the source is down, in a seeded order. */
  function nightPlan(seed) {
    let r = (Math.abs(seed | 0) * 48271) % 2147483647 || 1; const a = [0, 1, 2, DOWN];
    for (let i = a.length - 1; i > 0; i--) { r = (r * 16807) % 2147483647; const j = r % (i + 1); const t = a[i]; a[i] = a[j]; a[j] = t; }
    return a;
  }
  /** Any order your edges allow is fair game for the scheduler. If an input is not guaranteed, it picks an order that exposes it. */
  function schedule(E) {
    let race = null;
    STEPS.forEach((b) => DEPS[b].forEach((a) => { if (!race && !reach(E, a).has(b)) race = [a, b]; }));
    const avoid = race ? reach(E, race[0]) : new Set(), indeg = {}, order = [];
    STEPS.forEach((x) => { indeg[x] = 0; }); E.forEach(([, q]) => { indeg[q]++; });
    while (order.length < STEPS.length) {
      const ready = STEPS.filter((x) => !order.includes(x) && indeg[x] === 0);
      const pick = ready.find((x) => !avoid.has(x)) || ready[0];
      order.push(pick); E.forEach(([p, q]) => { if (p === pick) indeg[q]--; });
    }
    return { order, race };
  }
  function runNight(s) {
    const fails = s.plan[s.nights.length], { order, race } = schedule(s.edges), steps = [], done = new Set(), bad = new Set();
    let out = '';
    for (const x of order) {
      const e = { st: x, code: 0, tries: 1, stale: false };
      if (x === 'fs') {
        if (fails === DOWN && s.retries < 0) { e.tries = -1; e.code = -1; steps.push(e); out = 'hung'; break; }
        const max = s.retries < 0 ? Infinity : 1 + s.retries;
        if (fails + 1 <= max) e.tries = fails + 1; else { e.tries = max; e.code = 1; }
      }
      const early = DEPS[x].find((d) => !done.has(d));
      if (early) e.early = early;
      if (early || DEPS[x].some((d) => bad.has(d))) e.stale = true;
      steps.push(e);
      if (e.code !== 0 && s.check) { out = 'stopped'; break; }
      done.add(x); if (e.code !== 0 || e.stale) bad.add(x);
    }
    return { fails, steps, out: out || (bad.has('pb') ? 'wrong' : 'ok'), race };
  }
  function nightReason(N, i) {
    if (N.out === 'hung') return `retrying forever: on night ${i + 1} the source was down all night, so Fetch sales never gave up and no alert went out; cap the retries`;
    if (N.race) return `${SN[N.race[1]]} started before ${SN[N.race[0]]} had finished, because no edge made it wait: it read yesterday's file and a wrong report went out (draw ${SN[N.race[0]]} → ${SN[N.race[1]]})`;
    return `Fetch sales failed (exit 1) on night ${i + 1} but nothing checked its exit code, so the job published a report built from a half-downloaded file; turn on the exit check`;
  }

  /* ---------- levels ---------- */
  const LEVELS = [
    { title: 'Tidy names and dates', goal: 'Make every slip in the tray match the target: neat Title Case names, dates as YYYY-MM-DD, and no duplicate visit.', file: 0, tools: ['trim', 'case', 'regex', 'date', 'dedupe'] },
    { title: 'Look up the region', goal: 'Pull each customer code out of its note, look up the region, and send every slip that breaks the schema to the reject bin so the tray matches the target.', file: 1, tools: ['trim', 'regex', 'lookup', 'fill', 'schema', 'dedupe'] },
    { title: 'Monthly pivot', goal: 'Sum the sales by region and month so the pivot matches the target, and chart it to show which way each region is heading.', file: 2, tools: ['trim', 'regex', 'date', 'lookup', 'dedupe', 'pivot', 'chart'] },
    { title: 'The night shift', goal: 'Run the job for 4 nights so each night publishes a correct report or stops cleanly; the sales source can fail twice in a row and will be down for one whole night.', dag: true },
  ];
  const toolsOf = (s) => (s.mode === 'challenge' ? LEVELS[s.level].tools : KINDS);
  const ordinal = (n) => n + (n === 1 ? 'st' : n === 2 ? 'nd' : n === 3 ? 'rd' : 'th');

  /** Hooks a belt state proves: evidence the learner put the idea to work, not just clicked. */
  function proven(s) {
    const F = FILES[s.file], tr = run(F, s.pipe), c = compare(s.file, tr), T = target(s.file), P = new Set();
    s.pipe.forEach((m, i) => {
      const st = tr.steps[i], changed = st.notes.some((n) => n.col);
      if (m.k === 'regex' && changed && F.sol.some(([k, o]) => k === 'regex' && o === m.o)) P.add('pattern_matched');
      if (m.k === 'regex' && m.o === 'tagL' && changed) P.add('greedy_vs_lazy_correct');
      if (m.k === 'lookup' && m.o === 'exact' && st.notes.some((n) => n.col === 'region' && n.to !== '#N/A')) P.add('lookup_built');
      if (m.k === 'schema' && !T.piv) { const rej = st.notes.filter((n) => n.bin); if (rej.length && st.n > 0 && rej.every((n) => !T.rows.some((r) => r.id === n.id))) P.add('schema_validated'); }
    });
    if (T.piv && tr.piv && !c.pivBad) P.add('pivot_built');
    if (F.chart && tr.chart === F.chart && P.has('pivot_built')) P.add('chart_type_matched');
    if (F.order.length && s.pipe.length && c.bad === 0) P.add('pipeline_step_ordered');
    return P;
  }

  const engine = {
    id: ID, domain: 'auto', realtime: false, levels: LEVELS,
    create({ mode = 'sandbox', level = 0, seed = 7 } = {}) {
      const L = LEVELS[level] || LEVELS[0];
      if (mode === 'challenge' && L.dag) return { mode, level, seed, kind: 'dag', edges: clone(START_EDGES), pick: null, retries: 0, check: false, plan: nightPlan(seed), nights: [], last: '' };
      return { mode, level, seed, kind: 'belt', file: mode === 'challenge' ? L.file : 2, pipe: [], sel: -1, shipped: false, why: '', last: '' };
    },
    actions(s) {
      const A = [];
      if (s.kind === 'dag') {
        STEPS.forEach((a) => STEPS.forEach((b) => { if (a !== b && (hasEdge(s.edges, a, b) || !cyclic(s.edges, a, b))) A.push({ type: 'edge', a, b }); }));
        STEPS.forEach((x) => { if (x !== s.pick) A.push({ type: 'pick', st: x }); });
        if (s.pick) A.push({ type: 'pick', st: null });
        [-1, 0, 1, 2, 3].forEach((n) => { if (n !== s.retries) A.push({ type: 'retries', n }); });
        A.push({ type: 'check' });
        if (s.nights.length < NIGHTS) A.push({ type: 'run' });
        return A;
      }
      if (s.shipped) return A;
      const F = FILES[s.file];
      if (s.pipe.length < MAXM) toolsOf(s).forEach((k) => A.push({ type: 'add', k }));
      s.pipe.forEach((m, i) => {
        if (i > 0) A.push({ type: 'move', i, d: -1 });
        if (i < s.pipe.length - 1) A.push({ type: 'move', i, d: 1 });
        A.push({ type: 'remove', i });
        optsOf(m.k, F).forEach((o) => { if (o !== m.o) A.push({ type: 'set', i, o }); });
        if (i !== s.sel) A.push({ type: 'select', i });
      });
      if (s.sel !== -1) A.push({ type: 'select', i: -1 });
      if (s.mode === 'sandbox') [0, 1, 2].forEach((f) => { if (f !== s.file) A.push({ type: 'file', f }); });
      else if (s.pipe.length) A.push({ type: 'ship' });
      return A;
    },
    apply(s, a) {
      if (!a || !a.type) return s;
      if (s.kind === 'dag') {
        const n = clone(s);
        switch (a.type) {
          case 'pick': { const x = a.st ?? null; if ((x !== null && !STEPS.includes(x)) || x === s.pick) return s; n.pick = x; n.last = x ? `Picked ${SN[x]}: now pick the step that must wait for it.` : 'Pick cleared.'; return n; }
          case 'edge': {
            if (!STEPS.includes(a.a) || !STEPS.includes(a.b) || a.a === a.b) return s;
            if (hasEdge(s.edges, a.a, a.b)) { n.edges = n.edges.filter(([p, q]) => !(p === a.a && q === a.b)); n.last = `Removed the edge ${SN[a.a]} → ${SN[a.b]}.`; }
            else { if (cyclic(s.edges, a.a, a.b)) return s; n.edges.push([a.a, a.b]); n.last = `${SN[a.b]} now waits for ${SN[a.a]}.`; }
            n.pick = null; return n;
          }
          case 'retries': { const r = +(a.n ?? a.value); if (![-1, 0, 1, 2, 3].includes(r) || r === s.retries) return s; n.retries = r; n.last = r < 0 ? 'Fetch sales will retry forever.' : `Fetch sales will retry up to ${r} time${r === 1 ? '' : 's'}.`; return n; }
          case 'check': n.check = !s.check; n.last = n.check ? 'The job now stops when a step exits non-zero.' : 'The job now ignores exit codes and carries on.'; return n;
          case 'run': { if (s.nights.length >= NIGHTS || engine.status(s).phase !== 'playing') return s; n.nights.push(runNight(s)); n.pick = null; n.last = ''; return n; }
          default: return s;
        }
      }
      if (s.shipped) return s;
      const F = FILES[s.file], n = clone(s), len = s.pipe.length, ok = (i) => Number.isInteger(i) && i >= 0 && i < len;
      switch (a.type) {
        case 'add': {
          if (!toolsOf(s).includes(a.k) || len >= MAXM) return s;
          const o = (optsOf(a.k, F) || [])[0];
          n.pipe.push(o == null ? { k: a.k } : { k: a.k, o }); n.sel = len;
          n.last = `Added ${TOOLS[a.k].n} to the end of the belt.`; return n;
        }
        case 'remove': if (!ok(a.i)) return s; n.pipe.splice(a.i, 1); n.sel = Math.min(a.i, n.pipe.length - 1); n.last = `Removed ${TOOLS[s.pipe[a.i].k].n}.`; return n;
        case 'move': {
          const j = a.i + a.d; if (!ok(a.i) || !ok(j) || Math.abs(a.d) !== 1) return s;
          [n.pipe[a.i], n.pipe[j]] = [n.pipe[j], n.pipe[a.i]]; n.sel = j;
          n.last = `${TOOLS[s.pipe[a.i].k].n} now runs ${ordinal(j + 1)}.`; return n;
        }
        case 'set': {
          const o = a.o ?? a.value; if (!ok(a.i)) return s;
          const m = n.pipe[a.i]; if (!(optsOf(m.k, F) || []).includes(o) || m.o === o) return s;
          m.o = o; n.sel = a.i; n.last = `${TOOLS[m.k].n} is now set to ${m.k === 'regex' ? RX[o].show : OPTL[o]}.`; return n;
        }
        case 'select': if (!(a.i === -1 || ok(a.i)) || a.i === s.sel) return s; n.sel = a.i; return n;
        case 'file': {
          if (s.mode !== 'sandbox' || ![0, 1, 2].includes(a.f) || a.f === s.file) return s;
          n.file = a.f; n.pipe.forEach((m) => { if (m.k === 'regex') m.o = FILES[a.f].rx[0]; });
          n.last = `Loaded the ${FILES[a.f].name.toLowerCase()} file.`; return n;
        }
        case 'ship': {
          if (s.mode !== 'challenge' || !len) return s;
          n.shipped = true; n.why = compare(s.file, run(F, s.pipe)).bad ? diagnose(s.file, s.pipe) : '';
          n.last = n.why ? 'Shipped a report that does not match.' : 'Shipped: every cell matches the target.'; return n;
        }
        default: return s;
      }
    },
    status(s) {
      if (s.mode !== 'challenge') return { phase: 'playing' };
      if (s.kind === 'dag') {
        const i = s.nights.findIndex((N) => N.out === 'wrong' || N.out === 'hung');
        if (i >= 0) return { phase: 'lost', reason: nightReason(s.nights[i], i) };
        const missed = s.nights.filter((N) => N.out === 'stopped').length;
        if (missed >= 2) return { phase: 'lost', reason: `no report on ${missed} nights: the source usually comes back within a couple of tries, so Fetch sales needs more retries (it has ${s.retries})` };
        if (s.nights.length >= NIGHTS) return { phase: 'won', score: Math.max(60, 100 - 5 * Math.max(0, s.edges.length - 5) - (s.retries > 2 ? 10 : 0)) };
        return { phase: 'playing' };
      }
      if (!s.shipped) return { phase: 'playing' };
      if (s.why) return { phase: 'lost', reason: s.why };
      return { phase: 'won', score: Math.max(50, 100 - 10 * Math.max(0, s.pipe.length - FILES[s.file].sol.length)) };
    },
    invariants(s) {
      const e = [];
      if (s.kind === 'dag') {
        if (s.edges.some(([a, b]) => !STEPS.includes(a) || !STEPS.includes(b) || a === b)) e.push('edge to an unknown step');
        if (new Set(s.edges.map((x) => x.join('>'))).size !== s.edges.length) e.push('duplicate edge');
        if (s.edges.some(([a, b]) => cyclic(s.edges.filter(([p, q]) => !(p === a && q === b)), a, b))) e.push('the schedule has a cycle');
        if (s.nights.length > NIGHTS) e.push('more nights than planned');
        if (![-1, 0, 1, 2, 3].includes(s.retries)) e.push('bad retry count');
        if (s.pick !== null && !STEPS.includes(s.pick)) e.push('picked an unknown step');
        s.nights.forEach((N) => { if (new Set(N.steps.map((x) => x.st)).size !== N.steps.length) e.push('a step ran twice in one night'); if (N.out === 'ok' && N.steps.length !== STEPS.length) e.push('published without running every step'); });
        return e;
      }
      const F = FILES[s.file];
      if (!F) return ['unknown file'];
      if (s.pipe.length > MAXM) e.push('too many machines');
      s.pipe.forEach((m) => { if (!toolsOf(s).includes(m.k)) e.push(`machine ${m.k} not allowed here`); const o = optsOf(m.k, F); if (o.length ? !o.includes(m.o) : m.o != null) e.push(`bad setting on ${m.k}`); });
      if (s.sel < -1 || s.sel >= s.pipe.length) e.push('selection off the belt');
      const tr = run(F, s.pipe), ids = tr.rows.map((r) => r.id).concat(tr.gone.map((g) => g.id));
      if (ids.length !== F.rows.length || new Set(ids).size !== ids.length) e.push('slips were lost or duplicated on the belt');
      return e;
    },
    telemetry(prev, next, a) {
      if (next.kind === 'dag') {
        if (a.type !== 'run' || next.nights.length === prev.nights.length) return [];
        const N = next.nights[next.nights.length - 1], fs = N.steps.find((x) => x.st === 'fs'), ev = [];
        if (!N.race && N.out !== 'hung') ev.push('dag_scheduled');
        if (fs && fs.code === 0 && fs.tries > 1) ev.push('retry_policy_set');
        if (N.out === 'stopped') ev.push('exit_code_checked');
        return ev;
      }
      if (!['add', 'remove', 'move', 'set', 'file'].includes(a.type) || prev === next) return [];
      const was = prev.file === next.file ? proven(prev) : new Set();
      return [...proven(next)].filter((h) => !was.has(h));
    },
    demo: {
      win: { opts: { mode: 'challenge', level: 2 }, actions: [
        { type: 'add', k: 'regex' }, { type: 'set', i: 0, o: 'nD' }, { type: 'add', k: 'date' }, { type: 'set', i: 1, o: 'dmy' },
        { type: 'add', k: 'lookup' }, { type: 'set', i: 2, o: 'exact' }, { type: 'add', k: 'pivot' }, { type: 'set', i: 3, o: 'rm' },
        { type: 'add', k: 'chart' }, { type: 'set', i: 4, o: 'line' }, { type: 'ship' }] },
      loss: { opts: { mode: 'challenge', level: 0 }, actions: [
        { type: 'add', k: 'dedupe' }, { type: 'set', i: 0, o: 'row' }, { type: 'add', k: 'trim' }, { type: 'add', k: 'regex' }, { type: 'set', i: 2, o: 'sp' },
        { type: 'add', k: 'case' }, { type: 'set', i: 3, o: 'title' }, { type: 'add', k: 'date' }, { type: 'set', i: 4, o: 'dmy' }, { type: 'ship' }] },
    },
  };
  if (typeof module !== 'undefined' && module.exports) { module.exports = engine; return; }

  /* ======================= view ======================= */
  const NX = root.NX, esc = NX.esc, PAL = NX.PALETTE;
  const KC = { trim: PAL[0], case: PAL[1], regex: PAL[5], date: PAL[3], dedupe: PAL[2], fill: PAL[6], schema: PAL[4], lookup: NX.shade(PAL[1], -0.3), pivot: PAL[7], chart: NX.shade(PAL[2], -0.22) };
  const OPTLONG = {
    upper: 'UPPER CASE', lower: 'lower case', title: 'Title Case', mdy: 'MM/DD/YYYY (month first)', dmy: 'DD/MM/YYYY (day first)', row: 'key: the whole row', zero: 'blank → 0', drop: 'drop the slip',
    approx: 'approximate match (nearest code below)', exact: 'exact match', region: 'by region', month: 'by month', rm: 'by region × month', bar: 'bar chart', line: 'line chart', pie: 'pie chart',
    sp0: '\\s → ""   (each space becomes nothing)', sp: '\\s+ → " "   (each run of spaces becomes one)', tagG: '<(.*)>   (keep what is inside < >, as much as possible)', tagL: '<(.*?)>   (keep what is inside < >, as little as possible)',
    n9: '[^0-9] → ""   (delete all but digits)', nD: '[^0-9.] → ""   (delete all but digits and dots)',
  };
  const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const monL = (k) => (/^\d{4}-\d{2}$/.test(k) ? MON[+k.slice(5) - 1] : k === '(bad date)' ? 'bad date' : k);
  const CW = 7.9, SW = 8; // px per char: monospace and bold sans at 13px
  const T = (x, y, t, o = {}) => NX.label(x, y, t, { size: 13, halo: false, ...o });
  const Mo = (x, y, t, o = {}) => T(x, y, t, { font: 'm', anchor: 'start', weight: 700, ...o });
  const cut = (t, n) => { t = String(t); return t.length > n ? t.slice(0, Math.max(1, n - 1)) + '…' : t; };
  const vis = (v) => (v === '' ? '(blank)' : String(v).replace(/^ +| +$/g, (m) => '·'.repeat(m.length)).replace(/ {2,}/g, (m) => '·'.repeat(m.length)));
  const optShort = (m, F) => (m.k === 'regex' ? RX[m.o].show : m.k === 'dedupe' && m.o === 'key' ? `key: ${COLN[F.text]}` : m.o != null ? OPTL[m.o] : m.k === 'trim' ? 'both ends' : 'rules');
  const RULET = { req: 'is filled in', num: 'is a number', iso: 'is YYYY-MM-DD', code: 'is a code like C01' };
  const schemaText = (F) => 'Rules: ' + F.schema.map(([k, r]) => `${COLN[k]} ${RULET[r]}`).join('; ') + '.';
  const refText = (F) => 'Customer table: ' + F.ref.map(([c, r]) => `${c} ${r}`).join(' · ') + '.';
  const optLong = (k, o, F) => (k === 'dedupe' && o === 'key' ? `key: ${COLN[F.text]} only` : OPTLONG[o] || o);
  const tint = (x, y, w, h, col, o = {}) => `<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${w.toFixed(1)}" height="${h.toFixed(1)}" rx="5" fill="${col}" fill-opacity="${o.op ?? 0.13}"${o.stroke ? ` stroke="${o.stroke}" stroke-width="1.6"${o.dash ? ` stroke-dasharray="${o.dash}"` : ''}` : ''}/>`;
  /** Small label chip above a machine. */
  const chip = (x, y, t, o = {}) => {
    const w = t.length * (o.mono ? CW : SW) + 16;
    return `<g>${tint(x - w / 2, y - 11, w, 22, o.fill || 'var(--sheet)', { op: 1, stroke: o.stroke || 'var(--line)', dash: o.dash })}${T(x, y + 4.5, t, { font: o.mono ? 'm' : 't', fill: o.ink || 'var(--ink)', weight: 800 })}</g>`;
  };

  /** A flat grid of cells. cols [{label, w}], rows [{cells:[{t, want, bad, note, dim}]}]. Bad cells glow red with the wanted
      value under them. o.tall gives every row room for that second line, so rows never jump as cells turn right or wrong. */
  function grid(x, y, cols, rows, o = {}) {
    let g = '', yy = y, xx = x;
    cols.forEach((c) => { g += T(xx + 6, yy + 15, cut(c.label, Math.floor((c.w - 8) / SW)), { anchor: 'start', fill: 'var(--mute)', weight: 800 }); xx += c.w; });
    yy += 22; g += `<line x1="${x}" y1="${yy}" x2="${xx}" y2="${yy}" stroke="var(--line)" stroke-width="1.5"/>`; yy += 3;
    rows.forEach((r) => {
      const rh = o.tall || r.cells.some((c) => (c.bad && c.want != null) || c.note) ? 39 : 23;
      xx = x;
      r.cells.forEach((c, j) => {
        const cw = cols[j].w, n = Math.max(2, Math.floor((cw - 10) / CW));
        if (c.bad) g += tint(xx + 1, yy, cw - 3, rh - 2, 'var(--red)', { stroke: 'var(--red)' });
        g += Mo(xx + 6, yy + 15.5, cut(c.t, n), { fill: c.bad ? 'var(--red)' : c.dim ? 'var(--mute)' : 'var(--ink)' });
        if (c.bad && c.want != null) g += Mo(xx + 6, yy + 32, cut('want ' + c.want, n), { fill: 'var(--mute)', weight: 600 });
        else if (c.note) g += Mo(xx + 6, yy + 32, cut(c.note, n), { fill: c.bad ? 'var(--red)' : 'var(--mute)', weight: 600 });
        xx += cw;
      });
      yy += rh + 1;
    });
    return { g, h: yy - y };
  }
  const gridH = (n, tall) => 25 + n * (tall ? 40 : 24);
  /** Column widths that fit the panel: content width, then squeezed in proportion. */
  const fitCols = (specs, avail) => {
    const ws = specs.map((c) => Math.min(c.max || 22, Math.max(c.min || 3, c.chars, Math.ceil(c.label.length * SW / CW))) * CW + 14), tot = ws.reduce((a, b) => a + b, 0), k = Math.min(1, avail / tot);
    return specs.map((c, i) => ({ label: c.label, w: Math.floor(ws[i] * k) }));
  };
  const wrapN = (w) => Math.max(20, Math.floor((w - 28) / 7.6));
  const subH = (sub, w) => (sub ? NX.wrap(sub, wrapN(w)).length * 17 : 0);
  const panel = (x, y, w, h, title, sub, body, o = {}) => NX.sheet(x, y, w, h, { fill: 'var(--sheet)', stroke: o.stroke || 'var(--line)', sw: o.stroke ? 2.5 : 1.5 })
    + T(x + 14, y + 25, title, { anchor: 'start', size: 15, weight: 800, font: 'd' }) + (sub ? NX.para(x + 14, y + 45, sub, wrapN(w), { anchor: 'start', size: 13, weight: 600, fill: 'var(--mute)', halo: false, lh: 17 }) : '') + body;

  /* ---------- the belt, seen corner-on: 8 stations (source, 6 machine slots, tray), one row or two ---------- */
  function beltScene(ctx, s, F, tr, cmp) {
    const w = ctx.w, pad = 16, st = [{ t: 'in' }];
    for (let i = 0; i < MAXM; i++) st.push(s.pipe[i] ? { t: 'm', i, m: s.pipe[i] } : { t: 'gap', first: i === s.pipe.length });
    st.push({ t: 'out' });
    const nRows = Math.floor((w - 2 * pad) / 86) >= st.length ? 1 : 2, per = Math.ceil(st.length / nRows);
    const cell = Math.min((w - 2 * pad) / per, 118), S = Math.min(42, cell / 2.55), rowH = 2.45 * S + 62, top = 10, x0 = (w - per * cell) / 2;
    let g = '';
    for (let r = 0; r < nRows; r++) {
      const items = st.slice(r * per, (r + 1) * per), rt = top + r * rowH, cy = rt + 1.3 * S + 30, first = r === 0, last = r === nRows - 1;
      const xa = first ? x0 + 0.5 * cell : x0 + 2, xb = last ? x0 + (items.length - 0.5) * cell : x0 + items.length * cell - 2;
      const fa = first ? x0 + 0.5 * cell - 1.2 * S : x0 - 6, fb = last ? x0 + (items.length - 0.5) * cell + 1.2 * S : x0 + items.length * cell + 6;
      // kraft board, then the rubber belt with its front edge and direction chevrons
      g += `<rect x="${(fa + 4).toFixed(1)}" y="${(cy - 0.8 * S + 5).toFixed(1)}" width="${(fb - fa).toFixed(1)}" height="${(2.3 * S).toFixed(1)}" rx="6" fill="var(--shade)" opacity=".6"/><rect x="${fa.toFixed(1)}" y="${(cy - 0.8 * S).toFixed(1)}" width="${(fb - fa).toFixed(1)}" height="${(2.1 * S).toFixed(1)}" rx="6" fill="var(--kraft)" opacity=".55"/><rect x="${fa.toFixed(1)}" y="${(cy + 1.3 * S - 6).toFixed(1)}" width="${(fb - fa).toFixed(1)}" height="${(0.2 * S + 6).toFixed(1)}" rx="4" fill="var(--kraft-d)" opacity=".7"/>`;
      g += `<rect x="${xa.toFixed(1)}" y="${(cy - 0.42 * S).toFixed(1)}" width="${(xb - xa).toFixed(1)}" height="${(0.84 * S).toFixed(1)}" fill="#5d5048"/><rect x="${xa.toFixed(1)}" y="${(cy + 0.42 * S).toFixed(1)}" width="${(xb - xa).toFixed(1)}" height="${(0.24 * S).toFixed(1)}" fill="#3e352f"/>`;
      for (let x = xa + 10; x < xb - 6; x += 22) g += `<path d="M${x.toFixed(1)},${(cy - 0.2 * S).toFixed(1)} l6,${(0.2 * S).toFixed(1)} l-6,${(0.2 * S).toFixed(1)}" fill="none" stroke="#8a7b70" stroke-width="2"/>`;
      if (!last) { // the belt carries on in the next row
        const y2 = top + (r + 1) * rowH + 1.3 * S + 30, ym = rt + rowH - 14, xr = Math.min(w - 8, fb + 10), xl = Math.max(8, x0 - 12);
        g += `<path d="M${xb.toFixed(1)},${cy.toFixed(1)} H${xr.toFixed(1)} V${ym.toFixed(1)} H${xl.toFixed(1)} V${y2.toFixed(1)} H${(xl + 2).toFixed(1)}" fill="none" stroke="var(--mute)" stroke-width="2" stroke-dasharray="5 5"/>` + NX.arrow(xl, y2, x0 + 4, y2, { color: 'var(--mute)', width: 2, head: 8 });
      }
      items.forEach((it, k) => {
        const cx = x0 + (k + 0.5) * cell, I = NX.iso(cx, cy, S), cyChip = cy - 1.3 * S - 13, bx = x0 + (k + 1) * cell;
        if (it.t === 'in') {
          const on = s.sel === -1;
          g += I.block(-0.45, -0.45, 0, 0.9, 0.9, 0.5, NX.shade(PAL[7], 0.25), { attrs: `data-a="select" data-p='{"i":-1}' aria-label="Inspect the raw slips"`, highlight: on ? 'var(--ink)' : '' });
          for (let j = 0; j < Math.min(6, F.rows.length); j++) g += I.tile(-0.26, -0.3, 0.52, 0.6, '#fffdf8', { z: 0.5 + j * 0.07, stroke: '#cbbda3', sw: 1 });
          g += chip(cx, cyChip, `source · ${F.rows.length}`, on ? { fill: 'var(--ink)', ink: 'var(--sheet)', stroke: 'var(--ink)' } : {});
        } else if (it.t === 'm') {
          const { m, i } = it, step = tr.steps[i], on = s.sel === i;
          g += I.block(-0.45, -0.45, 0, 0.9, 0.9, 0.85, KC[m.k], { label: TOOLS[m.k].n, attrs: `data-a="select" data-p='{"i":${i}}' aria-label="Inspect machine ${i + 1}, ${TOOLS[m.k].n}"`, highlight: on ? 'var(--ink)' : '', op: step.idle ? 0.45 : null });
          g += chip(cx, cyChip, optShort(m, F), on ? { fill: 'var(--ink)', ink: 'var(--sheet)', stroke: 'var(--ink)', mono: m.k === 'regex' } : { mono: m.k === 'regex', stroke: step.idle ? 'var(--red)' : '' });
          const bins = step.notes.filter((n) => n.bin);
          if (bins.length) g += I.block(0.62, 0.62, 0, 0.5, 0.5, 0.42, bins[0].bin === 'dup' ? NX.shade(PAL[7], 0.1) : PAL[4], { label: String(bins.length) });
        } else if (it.t === 'gap') {
          g += I.tile(-0.42, -0.42, 0.84, 0.84, 'none', { stroke: '#a3958a', dash: '5 4' });
          if (it.first) g += T(cx, cyChip + 4.5, 'next', { fill: 'var(--mute)' });
        } else {
          const okT = cmp.bad === 0;
          g += I.block(-0.47, -0.47, 0, 0.94, 0.94, 0.3, NX.shade(PAL[7], -0.25));
          if (tr.piv) g += I.tile(-0.36, -0.36, 0.72, 0.72, '#fffdf8', { z: 0.32, stroke: okT ? PAL[3] : PAL[4], sw: 2 });
          else for (let j = 0; j < Math.min(6, tr.rows.length); j++) g += I.tile(-0.26, -0.3, 0.52, 0.6, '#fffdf8', { z: 0.32 + j * 0.07, stroke: okT ? PAL[3] : '#cbbda3', sw: okT ? 1.6 : 1 });
          const tc = okT ? PAL[3] : PAL[4];
          g += chip(cx, cyChip, okT ? (cell < 100 ? '✓ match' : 'tray ✓ matches') : cell < 100 ? `${cmp.bad} wrong` : `tray · ${cmp.bad} wrong`, { fill: tc, ink: NX.onCol(tc), stroke: tc });
        }
        // the slips riding on to the next station
        if (it.t === 'in' || it.t === 'm') {
          const n = it.t === 'in' ? F.rows.length : tr.steps[it.i].n, piv = it.t === 'm' && tr.steps[it.i].piv, J = NX.iso(bx, cy, S);
          if (piv) g += J.tile(-0.22, -0.22, 0.44, 0.44, '#fffdf8', { z: 0.03, stroke: PAL[7], sw: 1.5 });
          else for (let j = 0; j < Math.min(5, n); j++) g += J.tile(-0.16, -0.2, 0.32, 0.4, '#fffdf8', { z: 0.03 + j * 0.06, stroke: '#cbbda3', sw: 1 });
          g += T(bx, cy + 0.66 * S + 17, piv ? 'table' : String(n), { fill: 'var(--mute)' });
        }
      });
    }
    return { g, h: Math.ceil(top + nRows * rowH - 8) };
  }

  /* ---------- inspector: what the selected machine (or the source) holds ---------- */
  const cap1 = (t) => t.charAt(0).toUpperCase() + t.slice(1);
  const kindSub = (k, F) => (k === 'schema' ? schemaText(F) + ' Failures drop into the reject bin.' : k === 'lookup' && F.ref ? refText(F) : cap1(TOOLS[k].what) + '.');
  const SRC_SUB = 'Straight from the source. Dots mark stray spaces.';
  const TIP = {
    src: 'Real exports are messy: stray spaces, two date styles, the same row twice, blanks, and currency signs inside numbers. Each machine fixes one kind of mess.',
    trim: 'Trim only touches the ends of a cell. Spaces inside, like the run in "meera···iyer", stay put.',
    case: 'Title Case capitalises the first letter of each word and lowers the rest. Codes such as C01 are best left alone.',
    date: 'Is 03/04/2026 the 3rd of April or the 4th of March? Only the habit of the source can say, and a day above 12 settles it.',
    dedupe: 'A duplicate is the same record twice. One person visiting on two dates is two records, not a duplicate.',
    fill: 'Filling a blank amount with 0 makes up a fact. Dropping or rejecting the slip keeps the report honest.',
    schema: 'A schema is a contract: which fields must be there and what type each one has. Slips that break it are set aside, never guessed at.',
    lookup: 'Exact match says #N/A when a key is missing. Approximate match on sorted keys takes the nearest key below: right for price bands, wrong for IDs.',
    pivot: 'A pivot groups slips by one or two keys and sums each group, like a spreadsheet pivot table. It cannot clean rows, so clean them first.',
    chart: 'A bar chart compares categories. A line chart shows change along an ordered axis such as months. A pie splits one whole into parts.',
  };
  const RXTIP = {
    name: '\\s matches a space, tab or newline, and + means "one or more", so \\s+ matches a whole run of spaces at once.',
    cust: 'In <(.*)> the .* is greedy: it grabs as much as it can, up to the LAST >. A ? after it makes it lazy, so it stops at the first > instead.',
    amt: '[^0-9] means "any character that is not a digit". Put a dot inside the brackets, [^0-9.], and dots are spared too.',
  };
  const tipOf = (s, F) => { const m = s.sel >= 0 ? s.pipe[s.sel] : null; return !m ? TIP.src : m.k === 'regex' ? RXTIP[RX[m.o].col] : TIP[m.k]; };
  const tipH = (t, w) => 30 + NX.wrap(t, wrapN(w)).length * 17;
  function inspSub(s, F, tr) {
    if (s.sel < 0) return SRC_SUB + (F.ref ? ' ' + refText(F) : '');
    const m = s.pipe[s.sel], step = tr.steps[s.sel], inN = s.sel ? tr.steps[s.sel - 1].n : F.rows.length;
    const ch = new Set(step.notes.filter((n) => n.col).map((n) => n.id)).size, out = step.notes.filter((n) => n.bin).length;
    const tail = step.idle || m.k === 'chart' ? '' : m.k === 'pivot' ? `${inN} slips became one table.` : [ch ? `${ch} of ${inN} slips changed` : '', out ? `${out} of ${inN} left the belt` : ''].filter(Boolean).join('; ') + '.';
    return kindSub(m.k, F) + (tail === '.' ? ' No slip changed.' : tail ? ' ' + tail : '');
  }
  const inspBudget = (s, F, w) => {
    const subs = [SRC_SUB + (F.ref ? ' ' + refText(F) : '')].concat(toolsOf(s).map((k) => kindSub(k, F) + ' 8 of 8 slips changed; 8 of 8 left the belt.'));
    const tips = [TIP.src].concat(toolsOf(s).flatMap((k) => (k === 'regex' ? F.rx.map((o) => RXTIP[RX[o].col]) : [TIP[k]])));
    return 52 + Math.max(...subs.map((t) => subH(t, w))) + Math.max(gridH(F.rows.length, false), (w < 420 ? 8 : 10) * 22 + 4) + Math.max(...tips.map((t) => tipH(t, w))) + 8;
  };
  function inspector(x, y, w, hMin, s, F, tr) {
    const m = s.sel >= 0 ? s.pipe[s.sel] : null, step = m ? tr.steps[s.sel] : null, sub = inspSub(s, F, tr);
    const title = m ? `${s.sel + 1}. ${TOOLS[m.k].n}${m.o != null ? ' · ' + optShort(m, F) : ''}` : `Source · ${F.rows.length} raw slips`;
    let body = '', yy = y + 52 + subH(sub, w);
    if (!m) {
      const cols = fitCols([{ label: '#', chars: 2 }].concat(F.cols.map((k) => ({ label: COLN[k], chars: Math.max(...F.rows.map((r) => vis(r[F.cols.indexOf(k)]).length)), max: 20 }))), w - 24);
      const G = grid(x + 12, yy, cols, F.rows.map((r, i) => ({ cells: [{ t: '#' + (i + 1), dim: true }].concat(r.map((v) => ({ t: vis(v) }))) })));
      body = G.g; yy += G.h;
    } else if (step.idle) {
      const n = Math.floor((w - 28) / 7.8), t = 'Idle: ' + step.idle + '.';
      body += NX.para(x + 14, yy + 14, t, n, { anchor: 'start', size: 14, weight: 700, fill: 'var(--red)', halo: false, lh: 19 }); yy += NX.wrap(t, n).length * 19 + 6;
    } else if (!step.notes.length) { body += T(x + 14, yy + 14, 'Every slip passed through unchanged.', { anchor: 'start', fill: 'var(--mute)' }); yy += 24; }
    else {
      const lines = step.notes.slice(0, w < 420 ? 7 : 9), idW = 38, colW = F.show.length > 1 && w > 420 ? 74 : 0, vw = Math.floor((w - 28 - idW - colW - 24) / 2 / CW), arrow = m.k === 'dedupe' ? 'var(--ink)' : KC[m.k];
      lines.forEach((n) => {
        const by = yy + 15;
        if (n.col) {
          const fx = x + 14 + idW + colW;
          body += Mo(x + 14, by, '#' + n.id, { fill: 'var(--mute)' }) + (colW ? T(x + 14 + idW, by, COLN[n.col], { anchor: 'start', fill: 'var(--mute)' }) : '');
          body += Mo(fx, by, cut(vis(n.from), vw), { fill: 'var(--mute)', weight: 600 }) + T(fx + vw * CW + 11, by, '→', { fill: arrow }) + Mo(fx + vw * CW + 24, by, cut(vis(n.to), vw), { fill: n.to === '#BAD DATE' || n.to === '#N/A' ? 'var(--red)' : 'var(--ink)' });
        } else if (n.bin) {
          const where = n.bin === 'rej' ? 'reject bin' : n.bin === 'dup' ? 'shredded' : 'dropped';
          body += Mo(x + 14, by, '#' + n.id, { fill: 'var(--mute)' }) + T(x + 14 + idW, by, cut(`→ ${where}: ${n.why}`, Math.floor((w - 40 - idW) / SW)), { anchor: 'start', fill: n.bin === 'dup' ? 'var(--ink)' : 'var(--red)' });
        } else if (n.grp) {
          body += T(x + 14, by, `${n.grp[0]} · ${monL(n.grp[1])}`, { anchor: 'start' }) + T(x + 14 + Math.min(150, w * 0.42), by, `${n.n} slip${n.n === 1 ? '' : 's'}`, { anchor: 'start', fill: 'var(--mute)' }) + Mo(x + w - 14 - 11 * CW, by, cut('= ' + n.to, 11));
        } else body += T(x + 14, by, n.info, { anchor: 'start' });
        yy += 22;
      });
      if (step.notes.length > lines.length) { body += T(x + 14, yy + 15, `+ ${step.notes.length - lines.length} more`, { anchor: 'start', fill: 'var(--mute)' }); yy += 22; }
    }
    const tip = tipOf(s, F), th = tipH(tip, w), h = Math.max(hMin, yy - y + 12 + th), ty = y + h - th;
    body += `<line x1="${x + 14}" y1="${ty + 4}" x2="${x + w - 14}" y2="${ty + 4}" stroke="var(--line)" stroke-width="1.5" stroke-dasharray="5 5"/>` + T(x + 14, ty + 24, 'How it works', { anchor: 'start', weight: 800, fill: 'var(--mute)' })
      + NX.para(x + 14, ty + 42, tip, wrapN(w), { anchor: 'start', size: 13, weight: 600, halo: false, lh: 17 });
    return { g: panel(x, y, w, h, title, sub, body), h };
  }

  /* ---------- the tray compared with the target report ---------- */
  function miniChart(x, y, w, h, piv, type) {
    let g = '';
    const val = (t) => (isNum(String(t)) ? parseFloat(t) : null), rk = piv.rk, ck = piv.ck, col = (i) => PAL[[1, 0, 3, 5, 2, 6][i % 6]];
    let lx = x;
    rk.slice(0, 5).forEach((r, i) => { const t = cut(r, 7); if (lx + 26 + t.length * SW > x + w) return; g += `<rect x="${lx.toFixed(1)}" y="${(y + 3).toFixed(1)}" width="11" height="11" rx="2" fill="${col(i)}"/>` + T(lx + 15, y + 13, t, { anchor: 'start' }); lx += 26 + t.length * SW; });
    const py = y + 26, ph = h - 26 - 22, max = Math.max(1, ...rk.flatMap((_, i) => ck.map((_, j) => val(piv.v[i][j]) || 0)));
    if (type === 'pie') {
      const tot = rk.map((_, i) => ck.reduce((a, _, j) => a + (val(piv.v[i][j]) || 0), 0)), all = tot.reduce((a, b) => a + b, 0) || 1, R = Math.min(ph + 18, w) / 2 - 4, cx = x + w / 2, cy = py + (ph + 18) / 2;
      let a0 = -Math.PI / 2;
      tot.forEach((t, i) => { const a1 = a0 + (t / all) * Math.PI * 2; if (t > 0) g += `<path d="M${cx.toFixed(1)},${cy.toFixed(1)} L${(cx + R * Math.cos(a0)).toFixed(1)},${(cy + R * Math.sin(a0)).toFixed(1)} A${R.toFixed(1)},${R.toFixed(1)} 0 ${a1 - a0 > Math.PI ? 1 : 0} 1 ${(cx + R * Math.cos(a1)).toFixed(1)},${(cy + R * Math.sin(a1)).toFixed(1)} Z" fill="${col(i)}" stroke="var(--sheet)" stroke-width="2"/>`; a0 = a1; });
      return g;
    }
    const gx = x + 4, gw = w - 8, step = gw / Math.max(1, ck.length), base = py + ph;
    g += `<line x1="${gx}" y1="${base}" x2="${gx + gw}" y2="${base}" stroke="var(--line)" stroke-width="2"/>`;
    ck.forEach((c, j) => { g += T(gx + (j + 0.5) * step, base + 17, cut(monL(c), Math.max(2, Math.floor(step / SW))), { fill: 'var(--mute)' }); });
    if (type === 'bar') rk.forEach((_, i) => ck.forEach((_, j) => { const v = val(piv.v[i][j]); if (v == null) return; const bw = (step * 0.7) / rk.length, bh = (v / max) * ph; g += `<rect x="${(gx + j * step + step * 0.15 + i * bw).toFixed(1)}" y="${(base - bh).toFixed(1)}" width="${(bw - 1).toFixed(1)}" height="${bh.toFixed(1)}" fill="${col(i)}"/>`; }));
    else rk.forEach((_, i) => { const pts = ck.map((_, j) => [gx + (j + 0.5) * step, val(piv.v[i][j])]).filter((p) => p[1] != null).map((p) => [p[0], base - (p[1] / max) * ph]); if (pts.length > 1) g += `<polyline points="${pts.map((p) => p.map((v) => v.toFixed(1)).join(',')).join(' ')}" fill="none" stroke="${col(i)}" stroke-width="3" stroke-linejoin="round"/>`; pts.forEach((p) => { g += `<circle cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="4" fill="${col(i)}" stroke="var(--sheet)" stroke-width="1.5"/>`; }); });
    return g;
  }
  const CH_H = 176, PIV_ROWS = 5;
  const ROWS_SUB = 'Every slip, in order, against the target report. Red cells are wrong.';
  const PIV_SUB = 'Totals by region and month against the target. Red cells are wrong.';
  const traySub = (F, tr) => (!F.chart ? ROWS_SUB : tr.piv ? PIV_SUB : `No pivot yet: ${tr.rows.length} loose slips sit in the tray. Grey ? cells are waiting.`);
  const trayBudget = (F, w) => {
    const sh = Math.max(subH(ROWS_SUB, w), subH(PIV_SUB, w), subH(traySub(F, { rows: F.rows }), w));
    return 52 + sh + (F.chart ? (w >= 560 ? Math.max(gridH(PIV_ROWS, true), CH_H) : gridH(PIV_ROWS, true) + 12 + CH_H) : gridH(F.rows.length, true) + 26) + 14;
  };
  function trayPanel(x, y, w, hMin, s, F, tr, cmp) {
    const T0 = target(s.file), title = cmp.bad ? `Tray vs target · ${cmp.bad} wrong` : 'Tray vs target · all match', sub = traySub(F, tr);
    let body = '', yy = y + 52 + subH(sub, w);
    if (T0.piv) {
      const o = tr.piv || { rk: [], ck: [], v: [] }, rk = [...new Set(T0.piv.rk.concat(o.rk))], ck = [...new Set(T0.piv.ck.concat(o.ck))];
      const get = (P, a, b) => { const i = P.rk.indexOf(a), j = P.ck.indexOf(b); return i < 0 || j < 0 ? undefined : P.v[i][j]; };
      const beside = w >= 560, chartW = beside ? Math.min(240, w * 0.36) : 0, avail = w - 24 - (beside ? chartW + 16 : 0);
      const cols = fitCols([{ label: 'region', chars: Math.max(4, ...rk.map((a) => a.length)) }].concat(ck.map((c) => ({ label: monL(c), chars: 11, min: 4 }))), avail);
      const G = grid(x + 12, yy, cols, rk.map((a) => ({ cells: [{ t: a, dim: !T0.piv.rk.includes(a) }].concat(ck.map((b) => {
        const gv = get(o, a, b), wv = get(T0.piv, a, b), bad = (gv ?? '–') !== (wv ?? '–');
        return { t: gv ?? (tr.piv ? '–' : '?'), want: bad ? wv ?? '–' : null, bad, dim: !tr.piv };
      })) })), { tall: true });
      body += G.g;
      const chX = beside ? x + 12 + avail + 16 : x + 12, chY = beside ? yy : yy + G.h + 12, cw = beside ? chartW : w - 24, cBad = cmp.chartBad;
      body += tint(chX, chY, cw, CH_H, cBad ? 'var(--red)' : PAL[3], { op: 0.07, stroke: cBad ? 'var(--red)' : PAL[3], dash: tr.chart ? '' : '5 4' });
      if (tr.chart && tr.piv) body += T(chX + 10, chY + 20, `${tr.chart} chart ${cBad ? '✗' : '✓'}`, { anchor: 'start', weight: 800, fill: cBad ? 'var(--red)' : 'var(--good)' }) + miniChart(chX + 10, chY + 30, cw - 20, CH_H - 38, tr.piv, tr.chart);
      else body += NX.para(chX + cw / 2, chY + CH_H / 2 - 4, tr.chart ? 'The chart has no pivot to draw.' : 'No chart yet.', Math.floor((cw - 20) / SW), { size: 13, fill: tr.chart ? 'var(--red)' : 'var(--mute)', halo: false, lh: 17 });
      yy = beside ? yy + Math.max(G.h, CH_H) : chY + CH_H;
    } else {
      const want = new Map(T0.rows.map((r) => [r.id, r])), have = new Map(tr.rows.map((r) => [r.id, r]));
      const ids = [...new Set(tr.rows.map((r) => r.id).concat(T0.rows.map((r) => r.id)))].sort((a, b) => a - b);
      const chars = (k) => Math.max(...ids.map((id) => { const g0 = have.get(id), w0 = want.get(id); return Math.max(g0 ? vis(g0.c[k]).length : 9, w0 && (!g0 || cmp.cells[id + '|' + k] != null) ? 5 + vis(w0.c[k]).length : 0); }));
      const cols = fitCols([{ label: '#', chars: 2 }].concat(F.show.map((k) => ({ label: COLN[k], chars: chars(k), max: 18 }))), w - 24);
      const G = grid(x + 12, yy, cols, ids.map((id) => {
        const g0 = have.get(id), w0 = want.get(id), head = { t: '#' + id, dim: true };
        if (!g0) return { cells: [head].concat(F.show.map((k) => ({ t: '(missing)', want: vis(w0.c[k]), bad: true }))) };
        if (!w0) return { cells: [head].concat(F.show.map((k, j) => ({ t: vis(g0.c[k]), bad: true, want: null, note: j ? '' : 'extra' }))) };
        return { cells: [head].concat(F.show.map((k) => { const wv = cmp.cells[id + '|' + k]; return { t: vis(g0.c[k]), bad: wv != null, want: wv != null ? vis(wv) : null }; })) };
      }), { tall: true });
      body += G.g; yy += G.h;
      const bin = tr.gone.filter((n) => n.bin === 'rej').map((n) => '#' + n.id), shred = tr.gone.filter((n) => n.bin !== 'rej').map((n) => '#' + n.id);
      const line = [bin.length ? `Reject bin: ${bin.join(' ')}` : '', shred.length ? `Dropped: ${shred.join(' ')}` : ''].filter(Boolean).join(' · ');
      if (line) body += T(x + 14, yy + 18, cut(line, Math.floor((w - 28) / SW)), { anchor: 'start', fill: 'var(--mute)' });
      yy += 26;
    }
    const h = Math.max(hMin, yy - y + 14);
    return { g: panel(x, y, w, h, title, sub, body, { stroke: cmp.bad ? '' : PAL[3] }), h };
  }

  function renderBelt(ctx, s) {
    const F = FILES[s.file], tr = run(F, s.pipe), cmp = compare(s.file, tr), w = ctx.w, dis = ctx.ended || s.shipped ? ' disabled' : '';
    const sc = beltScene(ctx, s, F, tr, cmp), wide = w >= 860, y = sc.h + 6;
    const wa = wide ? Math.floor((w - 48) * 0.42) : w - 32, wb = wide ? w - 48 - wa : w - 32;
    const ha = inspBudget(s, F, wa), hb = trayBudget(F, wb), hh = wide ? Math.max(ha, hb) : 0;
    const A = inspector(16, y, wa, wide ? hh : ha, s, F, tr), B = trayPanel(wide ? 32 + wa : 16, wide ? y : y + A.h + 18, wb, wide ? Math.max(hh, A.h) : hb, s, F, tr, cmp);
    const h = (wide ? y + Math.max(A.h, B.h) : y + A.h + 18 + B.h) + 18;
    // controls
    let c = '';
    if (s.mode === 'sandbox') c += '<h4>Source file</h4>' + FILES.map((f, i) => `<button type="button" data-a="file" data-p='{"f":${i}}' aria-pressed="${i === s.file}"${dis}>${esc(f.name)}</button>`).join('');
    c += `<h4>Add a machine to the end of the belt (${s.pipe.length} of ${MAXM} used)</h4>` + toolsOf(s).map((k) => `<button type="button" data-a="add" data-p='{"k":"${k}"}'${s.pipe.length >= MAXM ? ' disabled' : dis}>+ ${TOOLS[k].n}</button>`).join('');
    if (s.sel >= 0) {
      const i = s.sel, m = s.pipe[i], o = optsOf(m.k, F);
      c += `<h4>Machine ${i + 1}: ${TOOLS[m.k].n}</h4>`;
      if (o.length) c += `<select data-a="set" data-p='{"i":${i}}' aria-label="${TOOLS[m.k].n} setting"${dis}>${o.map((v) => `<option value="${v}"${v === m.o ? ' selected' : ''}>${esc(optLong(m.k, v, F))}</option>`).join('')}</select>`;
      c += `<button type="button" data-a="move" data-p='{"i":${i},"d":-1}'${i === 0 ? ' disabled' : dis}>◀ Earlier</button><button type="button" data-a="move" data-p='{"i":${i},"d":1}'${i === s.pipe.length - 1 ? ' disabled' : dis}>Later ▶</button><button type="button" data-a="remove" data-p='{"i":${i}}'${dis}>Remove</button><button type="button" data-a="select" data-p='{"i":-1}'>Show raw slips</button>`;
    } else if (s.pipe.length) c += '<h4>Inspect</h4><button type="button" data-a="select" data-p=\'{"i":0}\'>Inspect machine 1</button>';
    if (s.mode === 'challenge') c += `<h4>Report</h4><button type="button" data-a="ship"${!s.pipe.length ? ' disabled' : dis}>Ship the report</button>`;
    // teaching voice
    let say = '';
    if (s.shipped) say = s.why ? `The report went out wrong: ${s.why}.` : 'The report went out and every cell matched the target. That is a pipeline you can schedule.';
    else {
      const m = s.sel >= 0 ? s.pipe[s.sel] : null, step = m && tr.steps[s.sel];
      let a = s.last;
      if (!a && !m) a = 'Raw slips wait at the source. Add machines: each one changes every slip that rides past it.';
      if (m && step.idle) a += ` ${TOOLS[m.k].n} is idle: ${step.idle}.`;
      const first = Object.keys(cmp.cells)[0];
      let b;
      if (!cmp.bad) b = s.mode === 'challenge' ? 'The tray matches the target: ship it.' : 'The tray matches the target report.';
      else if (cmp.chartBad && !cmp.pivBad) b = tr.chart ? 'The pivot is right. Is that the chart that shows which way each region is heading?' : 'The pivot is right; now add a Chart.';
      else if (first && !F.chart) { const [id, k] = first.split('|'), got = (tr.rows.find((r) => r.id === +id) || { c: {} }).c[k]; b = `${cmp.bad} cell${cmp.bad === 1 ? '' : 's'} differ: slip #${id} ${COLN[k]} is "${vis(got)}", the target wants "${vis(cmp.cells[first])}".`; }
      else if (cmp.extra.length) b = `Slip #${cmp.extra[0]} is in the tray but the target does not have it.`;
      else if (cmp.missing.length) b = `Slip #${cmp.missing[0]} never reached the tray, but the target has it.`;
      else b = `${cmp.bad} cell${cmp.bad === 1 ? '' : 's'} of the report still differ from the target.`;
      say = (a ? a + ' ' : '') + b;
    }
    const rej = tr.gone.filter((n) => n.bin === 'rej').length;
    return { svg: sc.g + A.g + B.g, h, controls: c, say, stats: [{ label: 'machines', value: `${s.pipe.length} / ${MAXM}` }, { label: 'cells wrong', value: cmp.bad }, { label: 'slips in tray', value: tr.piv ? 'table' : tr.rows.length }, { label: 'rejected', value: rej }] };
  }

  /* ---------- level 4: the job as a DAG, run night after night ---------- */
  const SHORT = { fs: 'sales', fc: 'customers', cl: 'clean', lk: 'lookup', pv: 'pivot', pb: 'publish' };
  const stCol = (e) => (!e ? null : e.code !== 0 ? PAL[4] : e.stale ? PAL[2] : PAL[3]);
  function renderDag(ctx, s) {
    const w = ctx.w, nar = w < 600, pad = 16, dis = ctx.ended ? ' disabled' : '', lastN = s.nights[s.nights.length - 1];
    const POS = nar ? { fs: [0, 0], cl: [1, 0], fc: [0, 1], lk: [2, 0.5], pv: [1, 1.6], pb: [2, 1.6] } : { fs: [0, 0], fc: [0, 1], cl: [1, 0], lk: [2, 0.5], pv: [3, 0.5], pb: [4, 0.5] };
    const ncol = nar ? 3 : 5, cell = (w - 2 * pad) / ncol, S = Math.min(nar ? 32 : 38, cell / 2.7), vg = 1.8 * S + 36, top = 1.3 * S + 30;
    const at = (x) => [pad + (POS[x][0] + 0.5) * cell, top + POS[x][1] * vg];
    let g = '';
    const blocks = STEPS.map((x) => ({ x, d: POS[x][0] + POS[x][1] })).sort((a, b) => a.d - b.d);
    blocks.forEach(({ x }) => {
      const [cx, cy] = at(x), I = NX.iso(cx, cy, S), e = lastN && lastN.steps.find((q) => q.st === x), picked = s.pick === x;
      const fill = e ? stCol(e) : lastN ? '#9a9087' : ctx.color, can = !s.pick || picked || hasEdge(s.edges, s.pick, x) || !cyclic(s.edges, s.pick, x);
      const act = !s.pick ? `data-a="pick" data-p='{"st":"${x}"}' aria-label="Pick ${SN[x]}"` : picked ? `data-a="pick" data-p='{"st":null}' aria-label="Cancel the pick"` : can ? `data-a="edge" data-p='{"a":"${s.pick}","b":"${x}"}' aria-label="${SN[x]} waits for ${SN[s.pick]}"` : '';
      g += I.block(-0.45, -0.45, 0, 0.9, 0.9, 0.8, fill, { attrs: ctx.ended ? '' : act, highlight: picked ? 'var(--ink)' : '', op: s.pick && !can ? 0.4 : null });
      g += T(cx, cy + 0.45 * S + 19, nar ? SHORT[x] : SN[x], { weight: 800 });
      if (e) g += NX.token(cx + 0.95 * S, cy - 1.15 * S, e.code < 0 ? '∞' : String(e.code), { r: 12, fill: e.code ? PAL[4] : e.stale ? PAL[2] : PAL[3], size: 13 });
      if (picked) g += chip(cx, cy - 1.25 * S - 14, 'then pick who waits', { fill: 'var(--ink)', ink: 'var(--sheet)', stroke: 'var(--ink)' });
    });
    const rad = (ux, uy) => 1 / (Math.abs(ux) / (0.9 * S) + Math.abs(uy) / (0.45 * S)) + 7;
    const arrowBetween = (a, b, o) => {
      const [x1, y1] = at(a), [x2, y2] = at(b), L = Math.hypot(x2 - x1, y2 - y1) || 1, ux = (x2 - x1) / L, uy = (y2 - y1) / L, r1 = rad(ux, uy);
      const p = [x1 + ux * r1, y1 + uy * r1], q = [x2 - ux * r1, y2 - uy * r1];
      return `<g${o.attrs ? ' ' + o.attrs : ''}><line x1="${p[0].toFixed(1)}" y1="${p[1].toFixed(1)}" x2="${q[0].toFixed(1)}" y2="${q[1].toFixed(1)}" stroke="transparent" stroke-width="16"/>${NX.arrow(p[0], p[1], q[0], q[1], { color: o.color, width: 3, dash: o.dash, head: 10 })}</g>`;
    };
    s.edges.forEach(([a, b]) => { g += arrowBetween(a, b, { color: 'var(--ink)', attrs: ctx.ended ? '' : `data-a="edge" data-p='{"a":"${a}","b":"${b}"}' aria-label="Remove the edge ${SN[a]} to ${SN[b]}"` }); });
    if (lastN && lastN.race) g += arrowBetween(lastN.race[0], lastN.race[1], { color: 'var(--red)', dash: '6 5' });
    const y = Math.ceil(top + (nar ? 1.6 : 1) * vg + 0.45 * S + 34);
    // night log
    const lw = w - 32, chipW = nar ? (lw - 28 - 8) / 3 : Math.min(98, (lw - 28 - 82 - 170) / 6), lineH = 30;
    const logSub = nar ? '' : 'Each chip is a step, in the order it ran: green exit 0, red failed, amber read a bad or missing file.';
    let log = '', ly = y + 40 + subH(logSub, lw);
    for (let i = 0; i < NIGHTS; i++) {
      const N = s.nights[i];
      const outT = !N ? 'not run yet' : N.out === 'ok' ? 'correct report ✓' : N.out === 'stopped' ? 'stopped · alert sent' : N.out === 'hung' ? 'never finished ✗' : 'wrong report ✗';
      const outC = !N ? 'var(--mute)' : N.out === 'ok' ? 'var(--good)' : N.out === 'stopped' ? 'var(--ink)' : 'var(--red)';
      const fsE = N && N.steps.find((e) => e.st === 'fs'), tries = fsE ? (fsE.tries < 0 ? 'retrying…' : `${fsE.tries} ${fsE.tries === 1 ? 'try' : 'tries'}`) : '';
      const chips = (N ? N.steps : []).map((e) => { const t = SHORT[e.st] + (e.st === 'fs' && e.tries !== 1 ? (e.tries < 0 ? ' ∞' : ' ×' + e.tries) : ''); return { t, c: stCol(e), dash: '' }; });
      const drawChips = (x0, y0, list, per) => list.map((q, k) => { const cx = x0 + (k % per) * (chipW + 4), cy = y0 + Math.floor(k / per) * 26; return tint(cx, cy, chipW, 22, q.c, { op: 0.9 }) + T(cx + chipW / 2, cy + 16, cut(q.t, Math.floor((chipW - 6) / SW)), { fill: NX.onCol(q.c), weight: 800 }); }).join('');
      if (nar) {
        log += T(16 + 14, ly + 16, `Night ${i + 1}${tries ? ' · ' + tries : ''}`, { anchor: 'start', weight: 800 }) + T(16 + lw - 14, ly + 16, outT, { anchor: 'end', fill: outC, weight: 800 });
        ly += 24;
        if (N) log += drawChips(16 + 14, ly, chips, 3);
        else log += tint(16 + 14, ly, lw - 28, 48, 'var(--mute)', { op: 0.05, stroke: 'var(--line)', dash: '4 4' });
        ly += 60;
      } else {
        log += T(16 + 14, ly + 16, `Night ${i + 1}`, { anchor: 'start', weight: 800 });
        if (N) log += drawChips(16 + 14 + 76, ly, chips, 6); else log += tint(16 + 14 + 76, ly, 6 * (chipW + 4) - 4, 22, 'var(--mute)', { op: 0.05, stroke: 'var(--line)', dash: '4 4' });
        log += T(16 + lw - 14, ly + 16, outT, { anchor: 'end', fill: outC, weight: 800 });
        ly += lineH;
      }
    }
    const legend = STEPS.map((x) => `${SN[x]} ${x === 'fs' ? 'downloads sales.csv (flaky)' : x === 'fc' ? 'downloads customers.csv' : `reads ${IO[x][0]}, writes ${IO[x][1]}`}`);
    const nChars = Math.floor((nar ? lw - 28 : (lw - 40) / 2) / 7.4);
    let lg = T(16 + 14, ly + 26, 'What each step reads', { anchor: 'start', weight: 800, fill: 'var(--mute)' }), gy = ly + 48;
    if (nar) legend.forEach((t) => { lg += NX.para(30, gy, t, nChars, { anchor: 'start', size: 13, weight: 600, halo: false, lh: 17 }); gy += NX.wrap(t, nChars).length * 17 + 4; });
    else { const half = Math.ceil(legend.length / 2); legend.forEach((t, k) => { lg += T(30 + (k >= half ? (lw - 28) / 2 : 0), gy + (k % half) * 20, cut(t, nChars), { anchor: 'start', weight: 600 }); }); gy += half * 20; }
    const ph = gy - y + 6;
    g += panel(16, y, lw, ph, 'Night log', logSub, log + lg);
    const h = y + ph + 16;
    // controls
    let c = '<h4>Edges: pick the step that must finish first, then the step that waits for it</h4>';
    c += STEPS.map((x) => { const picked = s.pick === x, can = !s.pick || picked || hasEdge(s.edges, s.pick, x) || !cyclic(s.edges, s.pick, x); const a = !s.pick ? `data-a="pick" data-p='{"st":"${x}"}'` : picked ? `data-a="pick" data-p='{"st":null}'` : `data-a="edge" data-p='{"a":"${s.pick}","b":"${x}"}'`; return `<button type="button" ${a} aria-pressed="${picked}"${can ? dis : ' disabled'}>${s.pick && !picked ? '→ ' : ''}${SN[x]}</button>`; }).join('');
    if (s.edges.length) c += '<h4>Remove an edge</h4>' + s.edges.map(([a, b]) => `<button type="button" data-a="edge" data-p='{"a":"${a}","b":"${b}"}'${dis}>${SN[a]} → ${SN[b]} ✕</button>`).join('');
    c += '<h4>Retries for Fetch sales</h4>' + [0, 1, 2, 3, -1].map((n) => `<button type="button" data-a="retries" data-p='{"n":${n}}' aria-pressed="${s.retries === n}"${dis}>${n < 0 ? 'forever' : n}</button>`).join('');
    c += `<h4>Exit codes</h4><button type="button" data-a="check" aria-pressed="${s.check}"${dis}>Stop the run if a step exits non-zero: ${s.check ? 'on' : 'off'}</button>`;
    c += `<h4>Schedule</h4><button type="button" data-a="run"${s.nights.length >= NIGHTS ? ' disabled' : dis}>Run night ${Math.min(NIGHTS, s.nights.length + 1)} of ${NIGHTS}</button>`;
    // teaching voice
    let say = s.last;
    if (lastN && !s.last) {
      const i = s.nights.length - 1, fsE = lastN.steps.find((e) => e.st === 'fs'), src = lastN.fails === DOWN ? 'the sales source was down all night' : lastN.fails ? `the sales source failed ${lastN.fails === 1 ? 'once' : 'twice'}` : 'the sales source answered first time';
      if (lastN.out === 'hung') say = `Night ${i + 1}: ${src}, and Fetch sales is still retrying at dawn. Nobody was told.`;
      else if (lastN.out === 'stopped') say = `Night ${i + 1}: ${src}; Fetch sales gave up after ${fsE.tries} ${fsE.tries === 1 ? 'try' : 'tries'} with exit code 1, so the run stopped there and an alert went out instead of a wrong report.`;
      else if (lastN.race) say = `Night ${i + 1}: ${SN[lastN.race[1]]} ran before ${SN[lastN.race[0]]} had finished, because no edge said it must wait. Every exit code was 0, yet the report was wrong.`;
      else if (lastN.out === 'wrong') say = `Night ${i + 1}: ${src}; Fetch sales exited 1, but nothing checked it, so Clean, Lookup and Pivot worked on a half file and Publish sent it out.`;
      else say = `Night ${i + 1}: ${src}${fsE.tries > 1 ? `; retry ${fsE.tries - 1} got the file` : ''}. Every step ran after its inputs and a correct report went out.`;
    }
    if (!say) say = 'Each night the scheduler may run the steps in any order your edges allow. Make sure every step waits for the files it reads, then decide how the job copes with a flaky source.';
    const okN = s.nights.filter((N) => N.out === 'ok').length, stopN = s.nights.filter((N) => N.out === 'stopped').length;
    return { svg: g, h, controls: c, say, stats: [{ label: 'nights run', value: `${s.nights.length} / ${NIGHTS}` }, { label: 'correct reports', value: okN }, { label: 'stopped cleanly', value: stopN }, { label: 'retries', value: s.retries < 0 ? '∞' : s.retries }] };
  }

  /* Level 1 is guided: one numbered step per machine, each saying what it fixes, and a ring on the button to tap. */
  const WHY1 = { trim: 'it cuts the spaces off both ends of every name', regex: 'it squeezes the run of spaces in "meera   iyer" into one', case: 'it makes every name Title Case',
    date: 'it reads 03/04/2026 day first (the 3rd of April) and writes 2026-04-03', dedupe: 'it drops the second Asha Rao visit, which is now an exact copy' };
  function guide(s) {
    if (s.kind === 'dag' || s.mode !== 'challenge' || s.level !== 0 || s.shipped) return null;
    const F = FILES[s.file], sol = F.sol;
    let good = 0; while (good < sol.length && s.pipe[good] && s.pipe[good].k === sol[good][0] && (sol[good][1] == null || s.pipe[good].o === sol[good][1])) good++;
    const steps = sol.map(([k, o], i) => ({ t: `Add ${TOOLS[k].n}${o ? ` and set it to “${optLong(k, o, F)}”` : ''}: ${WHY1[k] || TOOLS[k].what}.`, done: i < good }));
    steps.push({ t: 'Every cell matches the target: tap "Ship the report".', done: false });
    let next = null;
    if (good < sol.length) {
      const [k, o] = sol[good], m = s.pipe[good];
      if (!m) next = `.nxs-ctl [data-a="add"][data-p='{"k":"${k}"}']`;
      else if (m.k === k) next = s.sel === good ? '.nxs-ctl select[data-a="set"]' : `[data-a="select"][data-p='{"i":${good}}']`;
      else { steps[good].t = `Machine ${good + 1} should be ${TOOLS[k].n}: select it and tap Remove (or move it later), then ${steps[good].t.charAt(0).toLowerCase()}${steps[good].t.slice(1)}`; next = s.sel === good ? '.nxs-ctl [data-a="remove"]' : `[data-a="select"][data-p='{"i":${good}}']`; }
    } else if (s.pipe.length > sol.length) { steps[sol.length].t = 'Remove the extra machines at the end of the belt, then ship.'; next = '.nxs-ctl [data-a="remove"]'; }
    else next = '.nxs-ctl [data-a="ship"]';
    return { steps, next };
  }

  NX.registerSim({
    id: ID, title: 'Macro Factory', engine,
    howto: {
      tap: 'Tap "+ Trim", "+ Case" and the other machines to add them to the end of the belt. Each machine changes every slip that rides past it; pick its setting in the select. Then tap "Ship the report".',
      win: 'Every cell in the tray matches the target report when you ship. A wrong cell after shipping loses the level.',
      levels: [{ tap: 'Follow the numbered steps above the controls: each one adds a machine and says why. Ship when the tray matches the target.' }, {}, {}, { tap: 'Draw edges so each step waits for the files it reads, set retries and the exit-code check, then run the nights.', win: 'Each of 4 nights publishes a correct report or stops cleanly with an alert.' }],
      terms: [['slip', 'one row of the source file'], ['cell', 'one field of one slip, such as the name on slip #3'], ['target', 'the report the tray should end up as'], ['regex', 'a text pattern that finds and replaces parts of a cell']],
    },
    sandbox: 'Free play: pick a source file, put machines on the belt, reorder them, and watch what each one does to every slip.',
    view: { render: (ctx, s) => (s.kind === 'dag' ? renderDag(ctx, s) : renderBelt(ctx, s)), guide },
  });
})(typeof window !== 'undefined' ? window : globalThis);

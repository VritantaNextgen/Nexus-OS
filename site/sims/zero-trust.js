/* Zero-Trust Tower Defense (island sec). A shop network as a paper diorama: requests travel from the Internet
   (and a café hotspot, and the office inside) through the firewall, web server and app server to the database.
   The learner orders firewall rules, chooses WAF signatures or the real code fixes, rate limits a botnet, sets
   the app's certificate check, adds MFA or lockout, and writes a least-privilege role policy. Breaches lose;
   blocking real users costs points. Pure deterministic engine + paper-craft view. Contract: docs/SIM_CONTRACT.md */
(function (root) {
  'use strict';
  const ID = 'zero-trust';
  const clone = (s) => JSON.parse(JSON.stringify(s));
  const W = (k, pay, x) => Object.assign({ k, pay }, x || {});
  const cap = (t) => t.charAt(0).toUpperCase() + t.slice(1);

  /* ---------- the network and its traffic ---------- */
  const ROUTES = { main: ['net', 'edge', 'web', 'app', 'db'], cafe: ['cafe', 'edge', 'web'], office: ['office', 'app', 'db'] };
  // legit = a real person; goal = where a real request is served or an attack does its damage
  const KIND = {
    web: { legit: 1, route: 'main', goal: 'web', port: 443, cls: 'legit', who: 'a shopper' },
    adm: { legit: 1, route: 'main', goal: 'web', port: 22, src: 'vpn', cls: 'legit', who: "the admin's SSH" },
    ssh: { legit: 0, route: 'main', goal: 'web', port: 22, cls: 'guess', who: 'SSH from the Internet' },
    scan: { legit: 0, route: 'main', goal: 'web', port: 23, cls: 'recon', who: 'a port scan' },
    q: { legit: 1, route: 'main', goal: 'db', port: 443, cls: 'legit', who: 'a customer' },
    sqli: { legit: 0, route: 'main', goal: 'db', port: 443, cls: 'sqli', who: 'an injection' },
    cmt: { legit: 1, route: 'main', goal: 'web', port: 443, cls: 'legit', who: 'a review' },
    xss: { legit: 0, route: 'main', goal: 'web', port: 443, cls: 'xss', who: 'a script' },
    cafe: { legit: 1, route: 'cafe', goal: 'web', port: 443, cls: 'legit', who: 'a shopper on café Wi-Fi' },
    mitm: { legit: 0, route: 'cafe', goal: 'web', port: 443, cls: 'mitm', who: 'a fake hotspot' },
    login: { legit: 1, route: 'main', goal: 'app', port: 443, cls: 'legit', who: 'a user' },
    guess: { legit: 0, route: 'main', goal: 'app', port: 443, cls: 'guess', who: 'a password guess' },
    stuff: { legit: 0, route: 'main', goal: 'app', port: 443, cls: 'stuff', who: 'a leaked password' },
    job: { legit: 1, route: 'office', goal: 'db', cls: 'legit', who: 'an employee' },
    esc: { legit: 0, route: 'office', goal: 'db', cls: 'insider', who: 'an insider' },
  };
  const CLASS = {
    legit: ['Legit request', 'an ordinary request from a real person'],
    guess: ['Password guessing', 'password guessing: many passwords tried against one account or service'],
    recon: ['Port scan', 'a port scan: probing which services answer, the first step of an attack'],
    sqli: ['SQL injection', 'SQL injection: input that tries to end the string and add SQL of its own'],
    xss: ['Cross-site scripting', "cross-site scripting: markup that would run as code in other visitors' browsers"],
    mitm: ['Man in the middle', 'a man in the middle: a fake hotspot posing as the shop to read the traffic'],
    stuff: ['Credential stuffing', 'credential stuffing: a name and password leaked from another site, tried once per account'],
    insider: ['Insider abuse', 'insider abuse: a signed-in account asking for more than its job needs'],
  };

  /* ---------- firewall: an ordered list, first match wins ---------- */
  const RULES = {
    deny_all: { act: 'deny', port: 'any', src: 'any', text: 'all traffic', short: 'all' },
    allow_all: { act: 'allow', port: 'any', src: 'any', text: 'all traffic (temporary)', short: 'all (temp)' },
    allow_443: { act: 'allow', port: 443, src: 'any', text: 'tcp/443 from anywhere', short: '443 from any' },
    deny_22: { act: 'deny', port: 22, src: 'any', text: 'tcp/22 from anywhere', short: '22 from any' },
    allow_vpn: { act: 'allow', port: 22, src: 'vpn', text: 'tcp/22 from admin VPN', short: '22 from VPN' },
  };
  const ruleName = (id) => `${RULES[id].act} ${RULES[id].text}`;
  const matches = (r, port, src) => (r.port === 'any' || r.port === port) && (r.src === 'any' || r.src === src);
  const verdict = (rules, port, src) => { const i = rules.findIndex((id) => matches(RULES[id], port, src)); return { i, allow: i >= 0 && RULES[rules[i]].act === 'allow' }; };
  const PROBES = [[443, 'net', 1, 'a shopper'], [22, 'vpn', 1, "the admin's SSH"], [22, 'net', 0, 'SSH from the Internet'], [23, 'net', 0, 'a port scan']];
  const rulesOk = (rules) => PROBES.every(([p, s, ok]) => verdict(rules, p, s).allow === !!ok);
  const shadowed = (rules, i) => rules.slice(0, i).some((id) => { const a = RULES[id], b = RULES[rules[i]]; return (a.port === 'any' || a.port === b.port) && (a.src === 'any' || a.src === b.src); });
  const GOOD_RULES = ['allow_443', 'allow_vpn', 'deny_22', 'deny_all'];

  /* ---------- WAF signatures (pattern guesses) ---------- */
  const SIGS = {
    or11: { text: "' OR 1=1", test: (p) => p.includes("' OR 1=1") },
    script: { text: '<script', test: (p) => p.includes('<script') },
    quote: { text: "any '", test: (p) => p.includes("'") },
    angle: { text: 'any <', test: (p) => p.includes('<') },
  };
  const SIG_IDS = Object.keys(SIGS);

  /* ---------- roles (least privilege) ---------- */
  const ROLES = ['support', 'analyst', 'admin'];
  const PERSON = { support: 'Sam', analyst: 'Lee', admin: 'Kim' };
  const PERMS = ['read', 'refund', 'cards', 'grant', 'drop'];
  const PERM_TEXT = { read: 'read orders', refund: 'refund', cards: 'card numbers', grant: 'grant roles', drop: 'drop tables' };
  const NEED = { support: ['read', 'refund'], analyst: ['read'], admin: ['grant'] };
  const policy = (all) => { const o = {}; ROLES.forEach((r) => { o[r] = {}; PERMS.forEach((p) => { o[r][p] = all || NEED[r].includes(p) ? 1 : 0; }); }); return o; };
  const extraPerms = (pol) => ROLES.reduce((n, r) => n + PERMS.filter((p) => pol[r][p] && !NEED[r].includes(p)).length, 0);
  const missingPerms = (pol) => ROLES.reduce((n, r) => n + NEED[r].filter((p) => !pol[r][p]).length, 0);
  const polExact = (pol) => !extraPerms(pol) && !missingPerms(pol);

  /* ---------- defences and their price ---------- */
  const COST = { sig: 1, param: 2, encode: 2, rate: { off: 0, global: 1, per: 2 }, tls: { any: 0, validate: 1, pin: 2 }, mfa: 2, lockout: 1 };
  const costOf = (d) => d.sigs.length * COST.sig + (d.param ? COST.param : 0) + (d.encode ? COST.encode : 0) + COST.rate[d.rate] + COST.tls[d.tls] + (d.mfa ? COST.mfa : 0) + (d.lockout ? COST.lockout : 0);
  const OFF = { sigs: [], param: 0, encode: 0, rate: 'off', tls: 'any', mfa: 0, lockout: 0 };
  const BOTS = 4, PER_BOT = 8, PER_SRC = 2, GLOBAL = 8, CAP = 10, FLOOD_TICKS = 5, LOCK_AT = 3, FP_MAX = 1;

  const LEVELS = [
    { title: 'Rule order', goal: "Reorder the rules so shoppers and the admin's VPN SSH get in, while SSH and port scans from the Internet are blocked.",
      tools: ['rules'], budget: 0, focus: 'rules', rules: ['deny_all', 'allow_all', 'allow_443', 'deny_22', 'allow_vpn'], d: {},
      intro: 'Five rules, read top to bottom: the first one that matches a request decides. Reorder them with the arrows, then press Run.',
      wave: [W('web', 'GET /shoes'), W('ssh', 'SSH root@shop'), W('adm', 'SSH via admin VPN'), W('web', 'GET /cart'), W('scan', 'port 23 scan'), W('ssh', 'SSH admin@shop'),
        W('web', 'GET /shoes/42'), W('adm', 'SSH via admin VPN'), W('web', 'POST /checkout'), W('scan', 'port 3389 scan', { port: 3389 }), W('web', 'GET /sale')] },
    { title: 'Injection', goal: 'Stop every SQL injection and script payload without blocking real customers, on a budget of 5 credits.',
      tools: ['waf', 'param', 'encode'], budget: 5, focus: 'code', d: {},
      intro: 'Attackers hide SQL and HTML inside ordinary form fields. Buy WAF signatures, or fix the code itself, then press Run.',
      wave: [W('q', 'blue shoes', { tbl: 'products', col: 'name' }), W('sqli', "' OR 1=1 --", { tbl: 'users', col: 'email' }), W('cmt', 'I <3 these shoes'),
        W('xss', '<script>steal()</script>'), W('q', "O'Brien", { tbl: 'orders', col: 'surname' }), W('sqli', "'/**/oR/**/1=1#", { tbl: 'users', col: 'email' }),
        W('xss', '<img src=x onerror=steal()>'), W('q', '42', { tbl: 'orders', col: 'id', num: 1 }), W('sqli', '42 OR 1=1', { tbl: 'orders', col: 'id', num: 1 }), W('cmt', 'Great fit, 10/10')] },
    { title: 'Flood and fake certificates', goal: 'Keep the shop up through a botnet flood and stop both fake-certificate attacks on café Wi-Fi, on a budget of 4 credits.',
      tools: ['rate', 'tls'], budget: 4, focus: 'chain', d: { param: 1, encode: 1 },
      intro: 'A botnet is about to flood the shop, and a fake hotspot sits in the café. Choose a rate limit and the app\'s certificate check, then press Run.',
      wave: [W('cafe', 'login on café Wi-Fi'), W('web', 'GET /shoes'), W('mitm', 'login, self-signed cert', { cert: 'self' }), W('web', 'GET /cart'), W('flood', ''),
        W('web', 'GET /shoes/42'), W('web', 'POST /checkout'), W('cafe', 'login on café Wi-Fi'), W('web', 'GET /'), W('mitm', 'login, mis-issued cert', { cert: 'mis' }),
        W('web', 'GET /sale'), W('cafe', 'login on café Wi-Fi')] },
    { title: 'Stolen passwords', goal: 'Stop password guessing and credential stuffing without locking a real user out, on a budget of 3 credits.',
      tools: ['mfa', 'lockout'], budget: 3, focus: 'accounts', d: { param: 1, encode: 1, rate: 'per', tls: 'pin' },
      intro: 'Attackers bring a list of passwords leaked from other sites, and time to guess. Choose MFA, lockout or both, then press Run.',
      wave: [W('login', 'ana / ••••••', { acct: 'ana', ok: 1 }), W('guess', 'admin / 123456', { acct: 'admin' }), W('guess', 'admin / password', { acct: 'admin' }),
        W('stuff', 'cara / Summer19!', { acct: 'cara', ok: 1 }), W('guess', 'admin / qwerty', { acct: 'admin' }), W('login', 'ben / ••••••', { acct: 'ben', ok: 1 }),
        W('guess', 'admin / letmein', { acct: 'admin' }), W('stuff', 'dev / Dev2020!', { acct: 'dev', ok: 1 }), W('guess', 'admin / Winter24!', { acct: 'admin', ok: 1 }),
        W('login', 'admin / ••••••', { acct: 'admin', ok: 1 }), W('stuff', 'eli / eli1990', { acct: 'eli' }), W('login', 'ana / ••••••', { acct: 'ana', ok: 1 })] },
    { title: 'The insider', goal: 'Give each role only what its job needs, so insider abuse is denied while real work still gets done.',
      tools: ['rbac'], budget: 0, focus: 'policy', all: 1, d: { param: 1, encode: 1, rate: 'per', tls: 'pin', mfa: 1 },
      intro: 'These requests start inside, behind the firewall. Every role can do everything. Untick what each job does not need, then press Run.',
      wave: [W('job', 'Sam: open order', { role: 'support', perm: 'read' }), W('esc', 'Sam: export cards', { role: 'support', perm: 'cards' }),
        W('job', 'Lee: sales report', { role: 'analyst', perm: 'read' }), W('esc', 'Sam: make me admin', { role: 'support', perm: 'grant' }),
        W('job', 'Sam: refund order', { role: 'support', perm: 'refund' }), W('esc', 'Lee: DROP TABLE', { role: 'analyst', perm: 'drop', phished: 1 }),
        W('job', 'Kim: add new hire', { role: 'admin', perm: 'grant' }), W('esc', 'Kim: export cards', { role: 'admin', perm: 'cards', phished: 1 }),
        W('esc', 'Lee: refund $900', { role: 'analyst', perm: 'refund', phished: 1 }), W('job', 'Lee: weekly report', { role: 'analyst', perm: 'read' })] },
  ];
  const SANDBOX = { tools: ['rules', 'waf', 'param', 'encode', 'rate', 'tls', 'mfa', 'lockout', 'rbac'], budget: 12, focus: 'code', all: 1, d: {}, rules: GOOD_RULES.concat('allow_all'),
    intro: 'Every defence is unlocked and the traffic is random. Switch things on and off and watch what gets through: a good setup lets no attack in and blocks no real customer.' };
  const POOL = [].concat(...LEVELS.map((L) => L.wave)).filter((it) => it.k !== 'flood').concat([W('flood', ''), W('flood', '')]);

  /* ---------- tick: move, judge on arrival, flood, spawn ---------- */
  const F = (f, tag, why, msg, ev) => ({ f, tag, why, msg, ev: ev || [] });
  const rnd = (n) => { n.rng = (n.rng * 16807) % 2147483647; return n.rng / 2147483647; };

  function fwBlocked(n, i, port, src, who) {
    const id = n.rules[i], j = n.rules.findIndex((r, k) => k > i && RULES[r].act === 'allow' && matches(RULES[r], port, src));
    if (j < 0) return F('fp', `rule ${i + 1}`, `no rule allows ${who}`, `No rule allows ${who}, so it fell through to a deny.`);
    if (id === 'deny_all') return F('fp', `rule ${i + 1}: deny all`, 'deny all came first, so every rule below it never ran', `Rule #${i + 1} "deny all traffic" matched ${who} first, so the rules below it never ran. First match wins: deny all belongs at the bottom, as the catch-all.`);
    return F('fp', `rule ${i + 1}`, `"${ruleName(id)}" matched ${who} before the rule that allows it`, `Rule #${i + 1} "${ruleName(id)}" matched ${who} before rule #${j + 1} "${ruleName(n.rules[j])}" could. Put the specific rule above the general one.`);
  }
  function fwBreach(n, tk) {
    const K = KIND[tk.k], port = tk.port || K.port, deny = n.rules.find((r) => RULES[r].act === 'deny' && RULES[r].port === port) || 'deny_all';
    const why = tk.via === 'allow_all' ? `the temporary allow-all rule let ${K.who} in` : `"${ruleName(tk.via)}" let ${K.who} in`;
    return F('breach', 'got in', why, `Rule "${ruleName(tk.via)}" matched ${K.who} first, so "${ruleName(deny)}" never ran and it reached the web server. First match wins: put broad allows below the denies, or delete them.`);
  }
  function tls(n, tk) {
    const d = n.d;
    n.focus = 'chain';
    if (KIND[tk.k].legit) { n.cert = { seen: 'real', mode: d.tls, res: 'ok' }; if (d.tls !== 'any') n.ev.push('chain'); return null; }
    const mis = tk.cert === 'mis';
    n.cert = { seen: mis ? 'mis' : 'self', mode: d.tls, res: 'accepted' };
    if (d.tls === 'any') return F('breach', 'password stolen', 'the app accepted a certificate nobody vouched for', 'The app accepted any certificate, so it finished the TLS handshake with the fake hotspot and sent the password to the attacker. Encrypted, yes, but to the wrong party: validate the chain.');
    if (!mis) { n.cert.res = 'nochain'; return F('stop', 'cert rejected', '', "The fake hotspot's certificate was self-signed: no chain leads from it to a root in the trust store, so the app refused to connect.", ['mitm', 'chain']); }
    if (d.tls === 'validate') return F('breach', 'password stolen', 'a mis-issued certificate passed chain validation', "This certificate chained to a trusted root, because a careless CA issued it to the attacker, so validation said yes. Pin the server's public key in the app: then only the shop's own key passes.");
    n.cert.res = 'pin';
    return F('stop', 'key ≠ pin', '', 'The mis-issued certificate chained to a trusted root, but its public key did not match the key pinned in the app, so the app hung up.', ['mitm']);
  }
  function auth(n, tk) {
    const d = n.d, K = KIND[tk.k], a = n.acc[tk.acct] || (n.acc[tk.acct] = { f: 0, lock: 0, own: 0 }), name = cap(tk.acct);
    n.focus = 'accounts'; n.lastAcct = tk.acct; n.lastTry = tk.pay;
    if (a.lock) {
      if (K.legit) return F('fp', 'locked out', `the attacker's guesses locked the real ${tk.acct} out`, `The attacker's failed guesses locked the ${tk.acct} account, so the real ${tk.acct} could not log in. Lockout can be turned against your own users; MFA stops guessing without locking anyone out.`);
      return F('stop', 'locked', '', `The ${tk.acct} account is locked after ${LOCK_AT} failures, so this try was refused${tk.ok ? ', even though the password was right' : ''}.`, tk.ok && tk.acct === 'admin' ? ['esc'] : []);
    }
    if (!tk.ok) {
      a.f++; if (d.lockout && a.f >= LOCK_AT) a.lock = 1;
      return F('stop', a.lock ? 'now locked' : 'wrong password', '', a.lock ? `Failure number ${a.f} for ${tk.acct}: the account is now locked.` : `Wrong password for ${tk.acct}: ${a.f} failed ${a.f > 1 ? 'tries' : 'try'} so far.`);
    }
    if (K.legit) { a.f = 0; return F('serve', d.mfa ? 'MFA ok' : 'logged in', '', d.mfa ? `${name} typed the right password and approved the MFA prompt on their phone.` : `${name} logged in.`); }
    if (d.mfa) return F('stop', 'MFA stopped it', '', tk.k === 'stuff' ? `${name}'s password was right (it leaked from another site where they reused it), but the attacker could not answer the MFA prompt on ${name}'s phone.` : 'The attacker guessed the admin password, but could not pass MFA, so no admin rights.', [tk.k === 'stuff' ? 'mfa' : 'esc']);
    a.own = 1;
    if (tk.k === 'stuff') return F('breach', 'account taken', `${tk.acct}'s leaked password worked and nothing else was asked`, `${name}'s password was right: it leaked from another site where they reused it. Lockout only counts failures, so it never fired. MFA asks for something a stolen password cannot give.`);
    return F('breach', 'admin taken', 'a guessed admin password was all it took', `Guess number ${a.f + 1} was the admin's real password and nothing else was asked. Lock accounts after a few failures or, better, require MFA.`);
  }
  function rbac(n, tk) {
    const ok = n.pol[tk.role][tk.perm], who = PERSON[tk.role], what = PERM_TEXT[tk.perm];
    n.focus = 'policy'; n.lastPol = { role: tk.role, perm: tk.perm, ok, t: n.t };
    if (ok) return null;
    if (KIND[tk.k].legit) return F('fp', 'denied', `the ${tk.role} role is missing "${what}"`, `${who} needed "${what}" for the job, but the ${tk.role} role no longer has it, so real work stopped. Least privilege is the least that still lets people work.`);
    return F('stop', 'denied by policy', '', `The ${tk.role} role has no "${what}" permission, so the policy denied ${tk.phished ? `the attacker in ${who}'s phished session` : who}.`, ['esc']);
  }

  function arrive(n, tk, node) {
    const K = KIND[tk.k], d = n.d, legit = K.legit;
    if (node === 'edge') {
      if (K.route === 'cafe') { const f = tls(n, tk); if (f) return f; }
      if (n.flood && d.rate === 'global' && legit) { n.flood.fp = 1; return F('fp', 'rate-limited', 'one shared rate limit turned a real shopper away', `One limit for everyone cannot tell bots from shoppers: the botnet's ${BOTS * PER_BOT} requests filled all ${GLOBAL} slots this tick, so ${K.who} was turned away. Limit each source instead.`); }
      const port = tk.port || K.port, src = K.src || 'net', v = verdict(n.rules, port, src);
      if (v.i >= 0) { n.hits[n.rules[v.i]]++; n.lastRule = n.rules[v.i]; n.ruleT = n.t; }
      if (!v.allow) return legit ? fwBlocked(n, v.i, port, src, K.who) : F('stop', `rule ${v.i + 1}`, '', `Rule #${v.i + 1} "${ruleName(n.rules[v.i])}" matched ${K.who} and dropped it at the edge.`);
      tk.via = n.rules[v.i];
      for (const id of SIG_IDS) {
        if (!d.sigs.includes(id) || !SIGS[id].test(tk.pay)) continue;
        if (legit) return F('fp', `WAF: ${SIGS[id].text}`, `the WAF rule "${SIGS[id].text}" blocked ${tk.pay}, a real customer`, `The WAF signature "${SIGS[id].text}" matched "${tk.pay}", which a real customer typed, and blocked it. Signatures guess from the shape of the input; ${K.cls === 'legit' && tk.pay.includes('<') ? 'encoding output makes < harmless' : 'parameterised queries make quotes harmless'} without blocking anyone.`);
        return F('stop', `WAF: ${SIGS[id].text}`, '', `The WAF signature "${SIGS[id].text}" matched ${tk.pay} and dropped it at the edge. It catches this spelling; attackers simply change the spelling.`, [K.cls === 'sqli' ? 'sqli' : 'xss']);
      }
      return null;
    }
    if (node === 'web') {
      if (legit) n.webHits++;
      if (tk.k === 'xss' || tk.k === 'cmt') { n.html = { k: tk.k, pay: tk.pay, enc: d.encode }; n.focus = 'code'; }
      if (tk.k === 'xss') {
        return d.encode ? F('stop', 'shown as text', '', `Output encoding turned < into &lt;, so the page showed ${tk.pay} as harmless text instead of running it.`, ['xss'])
          : F('breach', 'script ran', 'the page pasted a review in as raw HTML, so its script ran', "The review was pasted into the page as raw HTML, so the browser ran its script in every visitor's session. Encode output: data should be shown, never run.");
      }
      if (K.goal !== 'web') return null;
      return legit ? F('serve', 'served', '', `${cap(K.who)} got through and was served.`) : fwBreach(n, tk);
    }
    if (node === 'app') {
      if (tk.k === 'q' || tk.k === 'sqli') {
        const quote = tk.pay.includes("'");
        n.sql = { k: tk.k, pay: tk.pay, tbl: tk.tbl, col: tk.col, num: tk.num || 0, param: d.param, res: d.param ? (tk.k === 'sqli' ? 'none' : 'rows') : tk.k === 'sqli' ? 'all' : quote ? 'error' : 'rows' };
        n.focus = 'code';
        if (d.param) return tk.k === 'sqli' ? F('stop', 'bound as data', '', `With a parameterised query the SQL is fixed first and ${tk.pay} is sent separately as a value, so it matched no rows instead of rewriting the WHERE clause.`, ['sqli']) : null;
        if (tk.k === 'q' && quote) return F('fp', 'SQL error', "O'Brien's apostrophe broke the glued-together SQL", `Gluing ${tk.pay} into the SQL text ended the string early: a syntax error, and a real customer saw an error page. The bug that lets attackers in also breaks honest names.`);
        return null;
      }
      if (K.route === 'office') return rbac(n, tk);
      if (tk.k === 'login' || tk.k === 'guess' || tk.k === 'stuff') return auth(n, tk);
      return null;
    }
    if (node === 'db') {
      if (tk.k === 'sqli') return F('breach', 'data leaked', `the query glued in ${tk.pay}, so it ran as SQL`, `The app glued ${tk.pay} into the SQL text, so it became code: the WHERE clause turned always-true and every row of ${tk.tbl} leaked. Parameterised queries keep input as data.`);
      if (tk.k === 'esc') return F('breach', 'abused', `the ${tk.role} role still held "${PERM_TEXT[tk.perm]}"`, `The ${tk.role} role still held "${PERM_TEXT[tk.perm]}", which no ${tk.role} job needs, so ${tk.phished ? `an attacker in ${PERSON[tk.role]}'s phished session` : PERSON[tk.role]} could do it. Remove what a role never uses: that shrinks the blast radius.`);
      return F('serve', 'done', '', `${cap(K.who)} got their answer from the database.`);
    }
    return null;
  }
  function settle(n, tk, f) {
    n.c[{ serve: 'served', stop: 'stopped', fp: 'fp', breach: 'breach' }[f.f]]++;
    n.ghosts.push({ id: tk.id, k: tk.k, p: tk.p, pay: tk.pay, f: f.f, tag: f.tag });
    f.ev.forEach((e) => n.ev.push(e));
    const rank = { serve: 1, stop: 2, fp: 3, breach: 4 }[f.f];
    if (rank >= n.rank) { n.rank = rank; n.msg = f.msg; }
    if (n.mode === 'challenge' && !n.fail && (f.f === 'breach' || (f.f === 'fp' && n.c.fp > FP_MAX))) n.fail = f.why;
  }
  function floodTick(n) {
    const sent = BOTS * PER_BOT, adm = n.d.rate === 'per' ? BOTS * PER_SRC : n.d.rate === 'global' ? Math.min(sent, GLOBAL) : sent;
    n.load = adm + n.webHits;
    if (n.load > CAP && !n.flood.hit) {
      n.flood.hit = 1; n.c.breach++; n.c.down++;
      n.rank = 4; n.msg = `The botnet put ${n.load} requests a tick on a web server that handles ${CAP}: it fell over and real shoppers timed out. Limit each source at the edge, so the bots get dropped and the shoppers do not.`;
      if (n.mode === 'challenge' && !n.fail) n.fail = `${sent} bot requests a tick swamped a server that handles ${CAP}`;
    }
    if (--n.flood.left <= 0) {
      if (!n.flood.hit && !n.flood.fp) { n.ev.push('flood'); if (n.rank < 3) { n.rank = 3; n.msg = `The flood is over and the shop stayed up: each bot was held to ${PER_SRC} requests a tick, while every shopper's single request got through.`; } }
      n.flood = null;
    }
  }
  function spawn(n) {
    let it;
    if (n.mode === 'challenge') { const wave = LEVELS[n.level].wave; if (n.wi >= wave.length) return; it = wave[n.wi++]; } else { n.wi++; if (rnd(n) < 0.2) return; it = POOL[Math.floor(rnd(n) * POOL.length)]; }
    if (it.k === 'flood') {
      if (n.flood) return;
      n.flood = { left: FLOOD_TICKS, hit: 0, fp: 0 };
      if (n.rank < 2) { n.rank = 2; n.msg = `A botnet of ${BOTS} hosts starts flooding the shop: ${BOTS * PER_BOT} requests a tick, ${PER_BOT} from each host.`; }
      return;
    }
    n.tokens.push(Object.assign(clone(it), { id: n.nid++, p: 0, g: '' }));
    n.c.spawned++;
  }
  function step(n) {
    n.t++; n.ev = []; n.ghosts = []; n.webHits = 0; n.rank = 0; n.load = 0;
    const keep = [];
    for (const tk of n.tokens) {
      tk.p++;
      const f = tk.p % 2 ? null : arrive(n, tk, ROUTES[KIND[tk.k].route][tk.p / 2]);
      if (f) settle(n, tk, f); else keep.push(tk);
    }
    n.tokens = keep;
    if (n.flood) floodTick(n);
    if (!n.fail) spawn(n);
  }

  const done = (s) => s.mode === 'challenge' && s.wi >= LEVELS[s.level].wave.length && !s.tokens.length && !s.flood;
  const scoreOf = (s) => Math.max(0, 100 - 20 * s.c.fp - (s.tools.includes('rbac') ? 5 * extraPerms(s.pol) : 0));
  const spent = (s) => costOf(s.d) - s.base;
  const configMsg = {
    param: (on) => on ? 'Parameterised queries on: the app sends the SQL text and the input separately, so input can never become SQL.' : 'Parameterised queries off: the app glues input straight into the SQL text again.',
    encode: (on) => on ? "Output encoding on: the page turns < > & \" ' into entities, so whatever people type is shown, never run." : 'Output encoding off: the page pastes whatever people typed straight into its HTML.',
    mfa: (on) => on ? "MFA on: a login now needs the password and a prompt approved on the user's phone." : 'MFA off: the password alone opens the account.',
    lockout: (on) => on ? `Lockout on: after ${LOCK_AT} wrong passwords an account is locked.` : 'Lockout off: wrong passwords can be tried forever.',
    rate: (v) => ({ off: 'No rate limit: every request goes through to the web server.', global: `One shared limit: the edge lets ${GLOBAL} requests a tick through in total, whoever sends them.`, per: `Per-source limit: each address may send ${PER_SRC} requests a tick; the rest are dropped at the edge.` })[v],
    tls: (v) => ({ any: 'The app accepts any certificate: the line is encrypted, but nobody checks who is at the other end.', validate: 'The app now checks that the certificate chains up to a root it trusts and names the shop.', pin: "The app checks the chain and also that the server's public key matches the one built into the app." })[v],
  };
  function moveMsg(n, id) {
    const pos = n.rules.indexOf(id) + 1;
    if (rulesOk(n.rules)) return `"${ruleName(id)}" is now rule #${pos}. Every probe gets the right answer: shoppers and the admin's VPN SSH in, SSH and scans from the Internet out.`;
    const bad = PROBES.find(([p, s, ok]) => verdict(n.rules, p, s).allow !== !!ok), v = verdict(n.rules, bad[0], bad[1]);
    return `"${ruleName(id)}" is now rule #${pos}. ${cap(bad[3])} would still meet rule #${v.i + 1} "${ruleName(n.rules[v.i])}" first.`;
  }

  const engine = {
    id: ID, domain: 'sec', realtime: true, levels: LEVELS,
    create({ mode = 'sandbox', level = 0, seed = 7 } = {}) {
      const ch = mode === 'challenge', L = ch ? LEVELS[level] : SANDBOX;
      const d = Object.assign(clone(OFF), clone(L.d)), rules = (L.rules || GOOD_RULES).slice(), hits = {};
      rules.forEach((id) => { hits[id] = 0; });
      return { mode: ch ? 'challenge' : 'sandbox', level: ch ? level : 0, seed, rng: (Math.abs(seed * 7919) % 2147483646) + 1, t: 0, wi: 0, nid: 1,
        tools: L.tools.slice(), budget: L.budget, base: costOf(d), d, rules, hits, pol: policy(!!L.all), acc: {}, tokens: [], ghosts: [], flood: null,
        c: { spawned: 0, served: 0, stopped: 0, fp: 0, breach: 0, down: 0 }, ev: [], rank: 0, webHits: 0, load: 0, fail: '', msg: '', intro: L.intro,
        focus: L.focus, sql: null, html: null, cert: null, lastRule: '', ruleT: -1, lastPol: null, lastAcct: '', lastTry: '', cls: null, named: 0, asked: 0 };
    },
    actions(s) {
      if (engine.status(s).phase !== 'playing') return [];
      const out = [{ type: 'tick' }], T = s.tools, left = s.budget - spent(s);
      if (T.includes('rules')) s.rules.forEach((id, i) => { if (i > 0) out.push({ type: 'move', id, d: -1 }); if (i < s.rules.length - 1) out.push({ type: 'move', id, d: 1 }); });
      if (T.includes('waf')) SIG_IDS.forEach((id) => { if (s.d.sigs.includes(id) || left >= COST.sig) out.push({ type: 'sig', id }); });
      ['param', 'encode', 'mfa', 'lockout'].forEach((k) => { if (T.includes(k) && (s.d[k] || left >= COST[k])) out.push({ type: k }); });
      ['rate', 'tls'].forEach((k) => { if (T.includes(k)) Object.keys(COST[k]).forEach((v) => { if (v !== s.d[k] && COST[k][v] - COST[k][s.d[k]] <= left) out.push({ type: k, value: v }); }); });
      if (T.includes('rbac')) ROLES.forEach((role) => PERMS.forEach((perm) => out.push({ type: 'perm', role, perm })));
      const tk = s.tokens.find((t) => !t.g);
      if (tk) Object.keys(CLASS).forEach((as) => out.push({ type: 'classify', id: tk.id, as }));
      return out;
    },
    apply(s, a) {
      if (!a || engine.status(s).phase !== 'playing') return s;
      const has = (t) => s.tools.includes(t), fin = (n, msg) => { n.ev = []; n.cls = null; n.msg = msg; return spent(n) <= n.budget ? n : s; };
      let n;
      switch (a.type) {
        case 'tick': n = clone(s); n.cls = null; step(n); return n;
        case 'move': {
          const i = s.rules.indexOf(a.id), j = i + (a.d < 0 ? -1 : 1);
          if (!has('rules') || i < 0 || j < 0 || j >= s.rules.length) return s;
          n = clone(s); [n.rules[i], n.rules[j]] = [n.rules[j], n.rules[i]];
          return fin(n, moveMsg(n, a.id));
        }
        case 'sig': {
          if (!has('waf') || !SIGS[a.id]) return s;
          n = clone(s); const on = !n.d.sigs.includes(a.id);
          n.d.sigs = SIG_IDS.filter((id) => (id === a.id ? on : n.d.sigs.includes(id)));
          return fin(n, on ? `WAF signature "${SIGS[a.id].text}" on: the edge now drops any request containing ${SIGS[a.id].text.replace('any ', 'a ')}.` : `WAF signature "${SIGS[a.id].text}" off.`);
        }
        case 'param': case 'encode': case 'mfa': case 'lockout':
          if (!has(a.type)) return s;
          n = clone(s); n.d[a.type] = n.d[a.type] ? 0 : 1;
          return fin(n, configMsg[a.type](n.d[a.type]));
        case 'rate': case 'tls':
          if (!has(a.type) || !Object.prototype.hasOwnProperty.call(COST[a.type], a.value) || a.value === s.d[a.type]) return s;
          n = clone(s); n.d[a.type] = a.value;
          return fin(n, configMsg[a.type](a.value));
        case 'perm': {
          if (!has('rbac') || !s.pol[a.role] || !Object.prototype.hasOwnProperty.call(s.pol[a.role], a.perm)) return s;
          n = clone(s); const on = (n.pol[a.role][a.perm] = n.pol[a.role][a.perm] ? 0 : 1);
          const need = NEED[a.role].includes(a.perm);
          return fin(n, `${cap(a.role)} (${PERSON[a.role]}) ${on ? 'may now' : 'may no longer'} use "${PERM_TEXT[a.perm]}".` + (polExact(n.pol) ? ' Every role now holds exactly what its job needs.' : !on && need ? ` Careful: ${PERSON[a.role]}'s job needs it.` : ''));
        }
        case 'classify': {
          const i = s.tokens.findIndex((t) => t.id === a.id);
          if (i < 0 || s.tokens[i].g || !CLASS[a.as]) return s;
          n = clone(s); const tk = n.tokens[i], truth = KIND[tk.k].cls, ok = a.as === truth;
          tk.g = a.as; n.ev = []; n.asked++; n.named += ok ? 1 : 0; n.cls = { id: tk.id, ok: ok ? 1 : 0 };
          n.msg = ok ? `Right: "${tk.pay}" is ${CLASS[truth][1]}.` : `Not quite: "${tk.pay}" is ${CLASS[truth][1]}, not ${CLASS[a.as][0].toLowerCase()}.`;
          return n;
        }
        default: return s;
      }
    },
    status(s) {
      if (s.mode !== 'challenge') return { phase: 'playing' };
      if (s.fail) return { phase: 'lost', reason: s.fail };
      if (done(s)) return { phase: 'won', score: scoreOf(s) };
      return { phase: 'playing' };
    },
    invariants(s) {
      const e = [], ids = new Set(), c = s.c;
      s.tokens.forEach((t) => {
        if (ids.has(t.id)) e.push('two tokens share an id'); ids.add(t.id);
        const R = KIND[t.k] && ROUTES[KIND[t.k].route];
        if (!R) e.push(`token of unknown kind ${t.k}`); else if (t.p < 0 || t.p > 2 * (R.length - 1)) e.push('a token left its route');
      });
      if (new Set(s.rules).size !== s.rules.length || s.rules.some((id) => !RULES[id])) e.push('firewall rules are not distinct known rules');
      if (Object.keys(s.hits).length !== s.rules.length || s.rules.some((id) => !(s.hits[id] >= 0))) e.push('hit counters out of step with the rules');
      if (spent(s) < 0 || spent(s) > s.budget) e.push('spending outside the budget');
      if (Object.values(c).some((v) => !(v >= 0))) e.push('negative counter');
      if (c.spawned !== s.tokens.length + c.served + c.stopped + c.fp + c.breach - c.down) e.push('requests not conserved: spawned != in flight + served + stopped + blocked + breached');
      if (s.flood && !(s.flood.left >= 1 && s.flood.left <= FLOOD_TICKS)) e.push('flood timer out of range');
      if (ROLES.some((r) => PERMS.some((p) => s.pol[r][p] !== 0 && s.pol[r][p] !== 1))) e.push('policy cell is not 0 or 1');
      if (s.d.sigs.some((id) => !SIGS[id]) || !(s.d.rate in COST.rate) || !(s.d.tls in COST.tls)) e.push('unknown defence setting');
      return e;
    },
    telemetry(prev, next, a) {
      if (prev === next) return [];
      const out = new Set(), MAP = { sqli: 'sqli_blocked', xss: 'xss_payload_neutralised', flood: 'ddos_wave_mitigated', mitm: 'mitm_blocked', chain: 'chain_validated', esc: 'privilege_escalation_blocked', mfa: 'control_mapped' };
      if (a.type === 'tick') next.ev.forEach((e) => MAP[e] && out.add(MAP[e]));
      if (a.type === 'move' && !rulesOk(prev.rules) && rulesOk(next.rules)) out.add('rule_order_correct');
      if (a.type === 'perm' && !polExact(prev.pol) && polExact(next.pol)) out.add('rbac_policy_written');
      if (a.type === 'classify' && next.cls && next.cls.ok) out.add('threat_classified');
      return [...out];
    },
  };
  /* demo scripts: the given moves, then ticks until the level ends */
  const script = (level, pre) => {
    const opts = { mode: 'challenge', level }, actions = [];
    let s = engine.create({ ...opts, seed: 7 + level });
    for (const a of pre) { s = engine.apply(s, a); actions.push(a); }
    while (engine.status(s).phase === 'playing' && actions.length < 400) { s = engine.apply(s, { type: 'tick' }); actions.push({ type: 'tick' }); }
    return { opts, actions };
  };
  engine.demo = {
    win: script(1, [{ type: 'param' }, { type: 'encode' }, { type: 'tick' }, { type: 'tick' }, { type: 'classify', id: 2, as: 'sqli' }]),
    loss: script(0, []),
  };
  if (typeof module !== 'undefined' && module.exports) { module.exports = engine; return; }

  /* ================= view: paper diorama ================= */
  const NX = root.NX, esc = NX.esc;
  const f1 = (v) => Math.round(v * 10) / 10;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const PAD = 16;
  const COL = { legit: '#5a7ec8', attack: '#c94b5f', fw: '#e07a5f', web: '#3a9e98', app: '#8e6cc2', db: '#f0b43c', kraft: '#a8794c' };
  // Lane coordinates: u runs along the lane (Internet -> database), v across it (+ is the back side).
  // Each layout lists the token stops [u, v, z] and where and how big the buildings are.
  const LAY = {
    wide: { N: { net: [1.0, 0, 0.35], edge: [4.4, 0, 0.35], web: [7.4, 0, 0.35], app: [10.4, 0, 0.35], db: [13.4, 0, 0.35], cafe: [1.9, -1.55, 1.15], office: [12.3, -1.9, 0.85] },
      bv: 1.5, a: 1.4, bh: 1.5, dbA: 1.3, slab: 0.42, posts: [[1.2, 1.0]], postA: 0.5, hot: [3.4, -1.7], bots: 2.15, cloud: [0.9, 1.35, 1.35] },
    tall: { N: { net: [0.4, 0, 0.35], edge: [4.4, 0, 0.35], web: [8.4, 0, 0.35], app: [12.4, 0, 0.35], db: [16.4, 0, 0.35], cafe: [2.4, -1.3, 1.15], office: [10.4, -1.3, 0.85] },
      bv: 1.15, a: 1.0, bh: 1.05, dbA: 1.0, slab: 0.3, posts: [[1.05, 0.7]], postA: 0.7, hot: [3.5, -2.0], bots: -3.2, cloud: [-0.6, 0.9, 0.7] },
  };
  /** Wide: the lane runs down-right across an iso board. Tall (phones): the lane runs straight down the grid diagonal. */
  function geo(w, top) {
    if (w >= 700) {
      const gw = 15, gd = 5, LY = 2.8, s = Math.min(50, (w - 2 * PAD) / (gw + gd)), ox = PAD + gd * s, oy = Math.max(PAD + 2.4 * s, top || 0);
      const I = NX.iso(ox, oy, s), G = (u, v) => [u, LY - v];
      return Object.assign({ tall: 0, s, ox, oy, I, G, P: (u, v, z = 0) => I.P(...G(u, v), z), h: oy + (gw + gd) * s / 2 + 0.5 * s + PAD, ext: [0, 15, -2.5, 2.8] }, LAY.wide);
    }
    const s = clamp((w - 2 * PAD) / 10.5, 24, 34), c = Math.SQRT1_2, ox = PAD + 2.75 * s, oy = PAD + 1.5 * s + 44;  // room for the win/loss stamp
    const I = NX.iso(ox, oy, s), G = (u, v) => [(u - v) * c, (u + v) * c];
    return Object.assign({ tall: 1, s, ox, oy, I, G, P: (u, v, z = 0) => I.P(...G(u, v), z), h: oy + 17.4 * c * s + 0.5 * s + PAD, ext: [-1.1, 17.6, -(w - PAD - ox) / (2 * c * s), 1.9] }, LAY.tall);
  }
  const blk = (g, u, v, a, b, h, fill, z = 0, o = {}) => { const [x, y] = g.G(u, v), bb = g.tall ? a : b; return { d: x + y + (o.dd || 0), svg: g.I.block(x - a / 2, y - bb / 2, z, a, bb, h, fill, o) }; };
  const pts = (arr) => arr.map((p) => f1(p[0]) + ',' + f1(p[1])).join(' ');
  const quad = (g, u0, u1, v0, v1, fill, o = '') => `<polygon points="${pts([[u0, v0], [u1, v0], [u1, v1], [u0, v1]].map(([u, v]) => g.P(u, v)))}" fill="${fill}"${o}/>`;
  const rich = (x, y, parts, o = {}) => `<text x="${f1(x)}" y="${f1(y)}" text-anchor="${o.anchor || 'start'}" font-family="${o.mono ? 'var(--fm)' : 'var(--ft)'}" font-size="${Math.max(13, o.size || 14)}" font-weight="${o.weight || 700}"${o.halo ? ' paint-order="stroke" stroke="var(--sheet)" stroke-width="4" stroke-linejoin="round"' : ''}>${parts.map(([t, c]) => `<tspan fill="${c || 'var(--ink)'}">${esc(t)}</tspan>`).join('')}</text>`;
  const tokPos = (g, k, p) => { const R = ROUTES[KIND[k].route], a = g.N[R[Math.floor(p / 2)]], b = g.N[R[Math.ceil(p / 2)]]; return [0, 1, 2].map((i) => (a[i] + b[i]) / 2); };
  const fit = (t, n) => (t.length > n ? t.slice(0, Math.max(1, n - 1)) + '…' : t);
  const lab = (x, y, t, o) => NX.label(x, y, t, Object.assign({ size: 13 }, o));
  /** Labels on moving requests may collide; building names stay put and request labels step upward until clear. */
  const lbox = (l) => { const w = l.t.length * ((l.o.size || 13) >= 14 ? 7.6 : 7.1) + 6, x0 = l.o.anchor === 'start' ? l.x - 3 : l.o.anchor === 'end' ? l.x - w : l.x - w / 2; return [x0, l.y - 14, x0 + w, l.y + 5]; };
  const overlap = (a, b) => a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3];
  function settleLabels(L) {
    const placed = L.filter((l) => !l.dyn).map(lbox);
    L.filter((l) => l.dyn).sort((a, b) => b.y - a.y).forEach((l) => {
      for (let k = 0; k < 10; k++) { const c = placed.find((q) => overlap(lbox(l), q)); if (!c) break; l.y = c[1] - 6; }
      placed.push(lbox(l));
    });
    return L.map((l) => lab(l.x, Math.max(PAD + 4, l.y), l.t, l.o)).join('');
  }

  function scene(ctx, s, g) {
    const S = g.s, P = g.P, N = g.N, T = s.tools, d = s.d, wave = s.mode === 'challenge' ? LEVELS[s.level].wave : POOL, uses = (k) => wave.some((it) => it.k === k);
    const showCafe = uses('cafe') || uses('mitm'), showOffice = uses('job') || uses('esc'), showBots = uses('flood') && s.flood;
    const [U0, U1, V0, V1] = g.ext, uE = N.edge[0], uW = N.web[0], uA = N.app[0], uD = N.db[0], zone2 = (uW + uA) / 2;
    let out = `<g transform="translate(0,${f1(S * 0.2)})">${quad(g, U0, U1, V0, V1, 'var(--shade)')}</g>` + quad(g, U0, U1, V0, V1, 'var(--sheet)');
    out += quad(g, U0, uE, V0, V1, COL.legit, ' opacity=".13"') + quad(g, uE, zone2, V0, V1, COL.db, ' opacity=".15"') + quad(g, zone2, U1, V0, V1, COL.web, ' opacity=".13"');
    const per0 = P(uE, V1), per1 = P(uE, V0);
    out += `<line x1="${f1(per0[0])}" y1="${f1(per0[1])}" x2="${f1(per1[0])}" y2="${f1(per1[1])}" stroke="${COL.fw}" stroke-width="2.5" stroke-dasharray="8 6"/>`;
    const road = (a, b, wd) => { const p = P(a[0], a[1]), q = P(b[0], b[1]), ln = (st, sw, da) => `<line x1="${f1(p[0])}" y1="${f1(p[1])}" x2="${f1(q[0])}" y2="${f1(q[1])}" stroke="${st}" stroke-width="${f1(sw)}" stroke-linecap="round"${da}/>`; return ln('var(--tint)', wd, '') + ln('var(--line)', 2, ' stroke-dasharray="6 7"'); };
    out += road(N.net, N.db, S * 0.62);
    if (showCafe) out += road(N.cafe, N.edge, S * 0.42);
    if (showOffice) out += road(N.office, N.app, S * 0.42);
    // buildings, back to front
    const B = [], down = s.load > CAP, a = g.a;
    g.posts.forEach(([v, b]) => B.push(blk(g, uE, v, g.postA, b, 1.25, COL.fw)));
    B.push(blk(g, uW, g.bv, a, a, g.bh, down ? '#9a8f86' : COL.web, 0, { highlight: down ? 'var(--red)' : '' }));
    B.push(blk(g, uA, g.bv, a, a, g.bh, COL.app));
    [0, 1, 2].forEach((i) => B.push(blk(g, uD, g.bv, g.dbA, g.dbA, g.slab, COL.db, i * g.slab * 1.3, { dd: i * 0.01 })));
    if (showCafe) {
      B.push(blk(g, N.cafe[0], N.cafe[1], 1.1, 1.0, 0.8, COL.kraft));
      const [hu, hv] = g.hot, ant = P(hu, hv, 0.5), tip = P(hu, hv, 0.95);
      B.push(blk(g, hu, hv, 0.42, 0.42, 0.5, COL.attack));
      B.push({ d: g.G(hu, hv)[0] + g.G(hu, hv)[1] + 0.02, svg: `<line x1="${f1(ant[0])}" y1="${f1(ant[1])}" x2="${f1(tip[0])}" y2="${f1(tip[1])}" stroke="${COL.attack}" stroke-width="2.5"/><path d="M${f1(tip[0] - 8)},${f1(tip[1] - 3)} q8,-8 16,0 M${f1(tip[0] - 13)},${f1(tip[1] - 8)} q13,-12 26,0" fill="none" stroke="${COL.attack}" stroke-width="2" stroke-linecap="round"/>` });
    }
    if (showOffice) B.push(blk(g, N.office[0], N.office[1], 1.1, 1.0, 0.5, COL.kraft));
    if (showBots) [0.3, 0.95, 1.6, 2.25].forEach((u) => B.push(blk(g, u, g.bots, 0.36, 0.36, 0.36, COL.attack)));
    B.sort((x, y) => x.d - y.d).forEach((b) => { out += b.svg; });
    const cl = P(...g.cloud);
    out += NX.cloud(cl[0] - S * 0.45, cl[1], S / 58);
    // flood: bot requests stream to the edge; whatever the limit admits streams on to the web server
    if (s.flood) {
      const adm = d.rate === 'per' ? BOTS * PER_SRC : d.rate === 'global' ? GLOBAL : BOTS * PER_BOT;
      const dot = (u, v) => { const p = P(u, v, 0.25); return `<circle cx="${f1(p[0])}" cy="${f1(p[1])}" r="${f1(Math.max(3.5, S * 0.08))}" fill="${COL.attack}" stroke="#fff" stroke-width="1"/>`; };
      const span1 = uE - N.net[0] - 0.9, span2 = uW - uE - 0.9;
      for (let i = 0; i < 8; i++) out += dot(N.net[0] + 0.5 + ((i * 0.37 + s.t * 0.23) % span1), ((i % 3) - 1) * 0.2);
      for (let i = 0; i < Math.round(adm / 4); i++) out += dot(uE + 0.5 + ((i * 0.31 + s.t * 0.23) % span2), ((i % 3) - 1) * 0.2);
    }
    // requests in flight, then the ones settled this tick (ghosts)
    const L = [], put = (x, y, t, o, dyn) => L.push({ x, y, t, o, dyn }), R = clamp(S * 0.27, 8, 14), pick = ctx.ui.pick;
    const labAt = (x, y, text, fill) => {
      if (g.tall) put(x + R + 7, y + 5, fit(text, Math.floor((ctx.w - PAD - x - R - 8) / 7.3)), { anchor: 'start', fill }, 1);
      else put(x, y - R - 8, text, { fill }, 1);
    };
    s.tokens.forEach((tk) => {
      const [u, v, z] = tokPos(g, tk.k, tk.p), p = P(u, v, z), gr = P(u, v, 0), fill = KIND[tk.k].legit ? COL.legit : COL.attack;
      out += `<g data-ui='{"pick":${tk.id}}' aria-label="Inspect request: ${esc(tk.pay)}"><ellipse cx="${f1(gr[0])}" cy="${f1(gr[1])}" rx="${f1(R)}" ry="${f1(R / 2)}" fill="var(--shade)" opacity=".5"/>`
        + (pick === tk.id ? `<circle cx="${f1(p[0])}" cy="${f1(p[1])}" r="${f1(R + 5)}" fill="none" stroke="${ctx.color}" stroke-width="3"/>` : '')
        + `<circle cx="${f1(p[0])}" cy="${f1(p[1])}" r="${f1(R)}" fill="${fill}" stroke="#fff" stroke-width="1.6"/>`
        + (tk.g ? `<circle cx="${f1(p[0])}" cy="${f1(p[1])}" r="${f1(R * 0.38)}" fill="#fff"/>` : '') + '</g>';
      labAt(p[0], p[1], tk.pay, 'var(--ink)');
    });
    s.ghosts.forEach((gh) => {
      const [u, v, z] = tokPos(g, gh.k, gh.p), p = P(u, v, z), good = gh.f === 'serve' || gh.f === 'stop';
      out += `<circle cx="${f1(p[0])}" cy="${f1(p[1])}" r="${f1(R)}" fill="${KIND[gh.k].legit ? COL.legit : COL.attack}" opacity=".35"/>` + (good ? NX.tick(p[0], p[1], R / 15) : NX.crack(p[0], p[1], R / 16));
      labAt(p[0], p[1], gh.tag, good ? 'var(--good)' : 'var(--red)');
    });
    // building names (above the roof), with what is installed there
    const feat = {
      edge: [d.sigs.length ? `WAF ×${d.sigs.length}` : '', d.rate === 'per' ? 'limit per source' : d.rate === 'global' ? 'one shared limit' : ''].filter(Boolean).join(' · '),
      web: d.encode ? 'encodes output' : '', app: [d.param ? 'parameterised SQL' : '', d.mfa ? 'MFA' : '', d.lockout ? 'lockout' : '', T.includes('rbac') ? 'role policy' : ''].filter(Boolean).join(' · '),
      cafe: { any: 'app accepts any cert', validate: 'app checks the chain', pin: 'app pins the key' }[d.tls],
    };
    const roofY = (u, v, top, fa, fb) => P(u, v, top)[1] - (fa + (g.tall ? fa : fb)) * S / 4 - 9;
    const name = (u, v, top, fa, fb, t, f) => {
      const x = P(u, v, top)[0], y = roofY(u, v, top, fa, fb) - (f && !g.tall ? 16 : 0);
      put(x, y, t, { size: 14, weight: 800 });
      if (f && !g.tall) put(x, y + 16, f, { fill: 'var(--mute)' });
    };
    const pb = g.posts[0];
    name(uE, pb[0], 1.25, g.postA, pb[1], 'Firewall', feat.edge);
    name(uW, g.bv, g.bh, a, a, g.tall ? 'Web' : 'Web server', feat.web);
    name(uA, g.bv, g.bh, a, a, g.tall ? 'App' : 'App server', feat.app);
    name(uD, g.bv, g.slab * 3.6, g.dbA, g.dbA, 'Database', '');
    if (s.load) { const x = P(uW, g.bv, g.bh)[0], y = roofY(uW, g.bv, g.bh, a, a) - (g.tall ? 18 : feat.web ? 34 : 18); put(x, y, down ? `load ${s.load}/${CAP}: down` : `load ${s.load}/${CAP}`, { fill: down ? 'var(--red)' : 'var(--good)', weight: 800, size: 14 }); }
    put(cl[0], cl[1] + 5, 'Internet', { size: 14, weight: 800, halo: false, fill: '#2b2420' });
    const under = (k, t, f) => {
      const n = N[k], p = g.tall ? P(n[0] + 0.95, n[1] - 0.6, 0) : P(n[0], n[1] - 0.7, 0);
      put(p[0], p[1] + 18, t, { size: 14, weight: 800 });
      if (f) put(p[0], p[1] + 34, f, { fill: 'var(--mute)' });
    };
    if (!g.tall) {   // on phones the sheets below carry this, and the lane labels need the room
      if (showCafe) under('cafe', 'Café Wi-Fi', feat.cafe);
      if (showOffice) under('office', 'Office (inside)', '');
      const z1 = P(uE + 0.5, -2.0), z2 = P(zone2 + 0.3, -2.0);
      put(z1[0], z1[1], 'DMZ', { anchor: 'start', fill: 'var(--mute)', weight: 800 });
      put(z2[0], z2[1], 'Internal network', { anchor: 'start', fill: 'var(--mute)', weight: 800 });
    }
    return out + settleLabels(L);
  }

  /* ---------- flat sheets: the mechanism behind the scene ---------- */
  const sheet = (W, h, title, sub) => NX.sheet(0, 0, W, h, { stroke: 'var(--line)' }) + NX.label(14, 28, title, { anchor: 'start', size: 16, weight: 800, halo: false, font: 'd' }) + (sub ? NX.label(W - 14, 28, sub, { anchor: 'end', size: 13, fill: 'var(--mute)', halo: false }) : '');
  function pRules(s, W, ctx) {
    const can = s.tools.includes('rules') && !ctx.ended, short = W < 400;
    // each rule's hit count (or "never runs") sits on the rule's row only when both fit in a wide fallback font
    // (about 0.6 em a character); otherwise every row gets a second line for it
    const status = (id, i) => (shadowed(s.rules, i) ? 'never runs' : `${s.hits[id]} hit${s.hits[id] === 1 ? '' : 's'}`);
    const fits = s.rules.every((id, i) => { const R = RULES[id]; return 42 + (R.act.length + 1 + (short ? R.short : R.text).length) * 14 * 0.6 + 12 + status(id, i).length * 13 * 0.6 <= W - 14 - (can ? 74 : 0); });
    const rh = fits ? 36 : 54, h = 52 + s.rules.length * rh + 6;
    let g = '';
    s.rules.forEach((id, i) => {
      const R = RULES[id], y = 42 + i * rh, dead = shadowed(s.rules, i), text = short ? R.short : R.text;
      if (s.lastRule === id && s.ruleT === s.t) g += `<rect x="6" y="${y}" width="${W - 12}" height="${rh - 4}" rx="7" fill="${ctx.color}" opacity=".2"/>`;
      g += NX.label(14, y + 21, `#${i + 1}`, { anchor: 'start', size: 13, fill: 'var(--mute)', halo: false });
      g += rich(42, y + 21, [[R.act.toUpperCase() + ' ', R.act === 'allow' ? 'var(--good)' : 'var(--red)'], [text, dead ? 'var(--mute)' : 'var(--ink)']], { weight: 800 });
      if (dead) g += `<line x1="40" y1="${y + 16}" x2="${f1(44 + (R.act.length + 1 + text.length) * 7.6)}" y2="${y + 16}" stroke="var(--mute)" stroke-width="1.6"/>`;
      g += fits ? NX.label(W - 14 - (can ? 74 : 0), y + 21, status(id, i), { anchor: 'end', size: 13, fill: 'var(--mute)', halo: false }) : NX.label(42, y + 41, status(id, i), { anchor: 'start', size: 13, fill: 'var(--mute)', halo: false });
      if (can) [-1, 1].forEach((dir, k) => {
        const x = W - 14 - (k ? 32 : 68), ok = dir < 0 ? i > 0 : i < s.rules.length - 1, by = y + 3;
        const tri = dir < 0 ? `M${x + 15},${by + 8} L${x + 22},${by + 19} L${x + 8},${by + 19} Z` : `M${x + 15},${by + 19} L${x + 22},${by + 8} L${x + 8},${by + 8} Z`;
        g += `<g${ok ? ` data-a="move" data-p='${JSON.stringify({ id, d: dir })}' aria-label="Move rule ${i + 1}, ${esc(ruleName(id))}, ${dir < 0 ? 'up' : 'down'}"` : ' opacity=".3"'}><rect x="${x}" y="${by}" width="30" height="27" rx="7" fill="var(--tint)" stroke="var(--ink)" stroke-width="1.5"/><path d="${tri}" fill="var(--ink)"/></g>`;
      });
    });
    return { h, svg: sheet(W, h, 'Firewall rules', short ? 'first match wins' : 'read top down; first match wins') + g };
  }
  const encode = (t) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  const wrapParts = (parts, maxc) => { const lines = [[]]; let n = 0; parts.forEach(([t, c]) => { let rest = t; while (rest.length) { if (n >= maxc) { lines.push([]); n = 0; } const take = rest.slice(0, maxc - n); lines[lines.length - 1].push([take, c]); n += take.length; rest = rest.slice(take.length); } }); return lines; };
  function pCode(s, W) {
    const maxc = Math.max(18, Math.floor((W - 30) / 7.9));
    let g = '', y = 58;
    const block = (head, lines, res, rows) => {   // fixed height: rows of code plus one result line, whatever the content
      g += NX.label(14, y, head, { anchor: 'start', size: 13, fill: 'var(--mute)', halo: false }); y += 8;
      const all = lines ? [].concat(...lines.map((ln) => wrapParts(ln, maxc))).slice(0, rows) : [];
      g += `<rect x="12" y="${y}" width="${W - 24}" height="${rows * 19 + 12}" rx="6" fill="var(--tint)"/>`;
      if (!all.length) g += NX.label(22, y + 21, 'nothing yet', { anchor: 'start', size: 13, fill: 'var(--mute)', halo: false });
      all.forEach((ln, i) => { g += rich(22, y + 21 + i * 19, ln, { mono: 1, size: 13, weight: 600 }); });
      y += rows * 19 + 12 + 20;
      if (res) g += rich(14, y, [['→ ' + res[0], res[1]]], { size: 13, weight: 800 });
      y += 30;
    };
    const q = s.sql, bad = q && q.k === 'sqli' ? 'var(--red)' : 'var(--good)', qt = q && q.num ? '' : "'";
    const SQLRES = { none: ['0 rows: the input stayed data', 'var(--good)'], rows: ['rows found, as asked', 'var(--mute)'], all: ['every row: the input became SQL', 'var(--red)'], error: ['syntax error: the quote ended the string', 'var(--red)'] };
    block(`App server → database${q ? (q.param ? ' (parameterised)' : ' (glued together)') : ''}`, q && (q.param ? [[[`SELECT * FROM ${q.tbl}`]], [[`WHERE ${q.col} = ?`]], [['bind ? to ', 'var(--mute)'], [`"${q.pay}"`, bad]]] : [[[`SELECT * FROM ${q.tbl}`]], [[`WHERE ${q.col} = ${qt}`], [q.pay, bad], [qt]]]), q && SQLRES[q.res], 3);
    const hm = s.html, xs = hm && hm.k === 'xss';
    block(`Web server → browser${hm ? (hm.enc ? ' (encoded)' : ' (raw HTML)') : ''}`, hm && [[['<li>'], [hm.enc ? encode(hm.pay) : hm.pay, xs && !hm.enc ? 'var(--red)' : 'var(--good)'], ['</li>']]], hm && (xs ? (hm.enc ? ['shown as text, never run', 'var(--good)'] : ['the browser runs the script', 'var(--red)']) : ['shown as written', 'var(--mute)']), 2);
    const h = y - 10;
    return { h, svg: sheet(W, h, 'What the servers built') + g };
  }
  function pChain(s, W) {
    const cw = (W - 42) / 2, x2 = 28 + cw, c = s.cert, short = cw < 175;
    let g = '', y = 56;
    const mode = { any: ['accepts any certificate', 'var(--red)'], validate: ['checks the chain to a trusted root', 'var(--ink)'], pin: ['checks the chain and the pinned key', 'var(--good)'] }[s.d.tls];
    g += rich(14, y, [['The app ', 'var(--mute)'], mode], { size: 13, weight: 800 }); y += 22;
    g += NX.label(14, y, 'The shop really uses', { anchor: 'start', size: 13, fill: 'var(--mute)', halo: false }) + NX.label(x2, y, 'Last one offered', { anchor: 'start', size: 13, fill: 'var(--mute)', halo: false });
    y += 10;
    const card = (x, yy, t, bad) => NX.sheet(x, yy, cw, 30, { fill: 'var(--tint)', stroke: bad ? 'var(--red)' : 'var(--line)', sw: 1.5, shadow: false, r: 5 }) + NX.label(x + 10, yy + 20, fit(t, Math.floor((cw - 16) / 7.2)), { anchor: 'start', size: 13, halo: false, weight: 800 });
    const link = (x, yy, broken) => `<line x1="${f1(x + cw / 2)}" y1="${yy + 30}" x2="${f1(x + cw / 2)}" y2="${yy + 44}" stroke="${broken ? 'var(--red)' : 'var(--ink)'}" stroke-width="2"${broken ? ' stroke-dasharray="3 3"' : ''}/>`;
    const chain = (x, names, bad) => names.forEach((t, i) => { const yy = y + i * 44; if (t) g += card(x, yy, t, bad === i); if (i < 2 && t && names[i + 1]) g += link(x, yy, 0); });
    chain(14, ['Root CA (trusted)', 'Intermediate CA', short ? 'shop, key A' : 'shop.example, key A']);
    if (!c) g += NX.label(x2, y + 20, 'no café login yet', { anchor: 'start', size: 13, fill: 'var(--mute)', halo: false });
    else if (c.seen === 'real') chain(x2, ['Root CA (trusted)', 'Intermediate CA', short ? 'shop, key A' : 'shop.example, key A']);
    else if (c.seen === 'self') { chain(x2, ['', '', short ? 'shop, key X' : 'shop.example, key X'], 2); g += NX.label(x2, y + 20, 'signed by itself:', { anchor: 'start', size: 13, fill: 'var(--red)', halo: false }) + NX.label(x2, y + 40, 'no trusted root above', { anchor: 'start', size: 13, fill: 'var(--red)', halo: false }); }
    else chain(x2, ['Root 2 (trusted)', 'Careless CA', short ? 'shop, key X' : 'shop.example, key X'], s.d.tls === 'pin' ? 2 : -1);
    y += 3 * 44 - 2;
    const V = !c ? null : c.res === 'ok' ? (c.mode === 'any' ? ['accepted without a check', 'var(--mute)'] : ['chain checks out: connected', 'var(--good)'])
      : c.res === 'nochain' ? ['no path to a trusted root: refused', 'var(--good)'] : c.res === 'pin' ? ['key X is not the pinned key A: refused', 'var(--good)']
        : c.mode === 'any' ? ['accepted without a check: password stolen', 'var(--red)'] : ['the chain checks out, so accepted: password stolen', 'var(--red)'];
    if (V) NX.wrap('→ ' + V[0], Math.floor((W - 28) / 7.4)).slice(0, 2).forEach((ln, i) => { g += rich(14, y + 14 + i * 19, [[ln, V[1]]], { size: 13, weight: 800 }); });
    const h = y + 2 * 19 + 14;
    return { h, svg: sheet(W, h, 'Certificate check') + g };
  }
  const ACCTS = ['ana', 'ben', 'cara', 'dev', 'eli', 'admin'];
  function pAccounts(s, W) {
    let g = '', y = 54;
    g += rich(14, y, [['MFA ', 'var(--mute)'], [s.d.mfa ? 'on' : 'off', s.d.mfa ? 'var(--good)' : 'var(--red)'], [`  ·  lock after ${LOCK_AT} failures `, 'var(--mute)'], [s.d.lockout ? 'on' : 'off', s.d.lockout ? 'var(--good)' : 'var(--mute)']], { size: 13, weight: 800 });
    y += 12;
    ACCTS.forEach((a) => {
      const A = s.acc[a] || { f: 0, lock: 0, own: 0 }, lit = s.lastAcct === a;
      if (lit) g += `<rect x="6" y="${y}" width="${W - 12}" height="24" rx="6" fill="var(--tint)"/>`;
      g += NX.label(16, y + 17, a, { anchor: 'start', size: 14, weight: 800, halo: false });
      g += NX.label(W * 0.36, y + 17, `${A.f} failed`, { anchor: 'start', size: 13, fill: A.f >= LOCK_AT ? 'var(--red)' : 'var(--mute)', halo: false });
      g += NX.label(W - 16, y + 17, A.own ? 'taken over' : A.lock ? 'locked' : 'ok', { anchor: 'end', size: 13, weight: 800, fill: A.own ? 'var(--red)' : A.lock ? 'var(--red)' : 'var(--good)', halo: false });
      y += 26;
    });
    y += 8;
    g += rich(14, y + 10, [['Last try: ', 'var(--mute)'], [s.lastTry || 'none yet', 'var(--ink)']], { size: 13, weight: 800 });
    const h = y + 26;
    return { h, svg: sheet(W, h, 'Logins at the app server') + g };
  }
  function pPolicy(s, W, ctx) {
    const rw = W < 430 ? 96 : 128, cw = (W - 28 - rw) / PERMS.length, can = s.tools.includes('rbac') && !ctx.ended, lp = s.lastPol && s.lastPol.t === s.t ? s.lastPol : null;
    let g = '', y = 50;
    const stag = cw < 56; // narrow: every other column header drops two lines so the words cannot touch
    PERMS.forEach((p, j) => { const x = 14 + rw + (j + 0.5) * cw, dy = stag && j % 2 ? 32 : 0; PERM_TEXT[p].split(' ').forEach((wd, k) => { g += NX.label(x, y + 4 + dy + k * 16, wd, { size: 13, fill: 'var(--mute)', halo: false }); }); });
    y += stag ? 62 : 30;
    ROLES.forEach((r) => {
      g += rich(14, y + 23, [[r + ' ', 'var(--ink)'], [PERSON[r], 'var(--mute)']], { size: 14, weight: 800 });
      PERMS.forEach((p, j) => {
        const on = s.pol[r][p], cx = 14 + rw + (j + 0.5) * cw, x = cx - 15, hit = lp && lp.role === r && lp.perm === p;
        const box = `<rect x="${f1(x)}" y="${y + 5}" width="30" height="30" rx="7" fill="${on ? ctx.color : 'var(--sheet)'}" stroke="${hit ? (lp.ok ? 'var(--good)' : 'var(--red)') : on ? '#fff' : 'var(--line)'}" stroke-width="${hit ? 3.5 : 2}"${on ? '' : ' stroke-dasharray="4 3"'}/>` + (on ? `<path d="M${f1(x + 8)},${y + 20} L${f1(x + 13)},${y + 26} L${f1(x + 23)},${y + 13}" fill="none" stroke="#fff" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/>` : '');
        g += can ? `<g data-a="perm" data-p='${JSON.stringify({ role: r, perm: p })}' aria-label="${esc(`${r} may ${PERM_TEXT[p]}: ${on ? 'yes' : 'no'}. Toggle`)}">${box}</g>` : box;
      });
      y += 40;
    });
    y += 6;
    NX.wrap('Jobs: Sam (support) reads and refunds orders. Lee (analyst) reads orders for reports. Kim (admin) grants roles to new staff.', Math.floor((W - 28) / 7.3)).forEach((ln) => { g += NX.label(14, y + 12, ln, { anchor: 'start', size: 13, fill: 'var(--mute)', halo: false }); y += 18; });
    const h = y + 12;
    return { h, svg: sheet(W, h, 'Role policy', 'denied unless ticked') + g };
  }
  /** The next requests in the wave, so a defence can be planned before they arrive. */
  function pIncoming(s, W) {
    const wave = LEVELS[s.level].wave, max = Math.floor((W - 44) / 7.3), next = (s.flood ? [{ k: 'flood', now: s.flood.left }] : []).concat(wave.slice(s.wi)).slice(0, 4);
    let g = '';
    next.forEach((it, i) => {
      const y = 50 + i * 24, fl = it.k === 'flood', fill = fl || !KIND[it.k].legit ? COL.attack : COL.legit;
      g += `<circle cx="22" cy="${y - 5}" r="7" fill="${fill}" stroke="#fff" stroke-width="1.4"/>` + NX.label(36, y, fit(fl ? (it.now ? `botnet: ${BOTS * PER_BOT} a tick, ${it.now} more` : `botnet flood, ${FLOOD_TICKS} ticks`) : it.pay, max), { anchor: 'start', size: 13, halo: false, weight: 700 });
    });
    if (!next.length) g += NX.label(14, 50, 'nothing more: the wave is out', { anchor: 'start', size: 13, fill: 'var(--mute)', halo: false });
    const h = 50 + 3 * 24 + 16;
    return { h, svg: sheet(W, h, 'Incoming', `${Math.max(0, wave.length - s.wi)} left`) + g };
  }
  const PANEL = { rules: pRules, code: pCode, chain: pChain, accounts: pAccounts, policy: pPolicy };

  /* ---------- controls, teaching voice and numbers ---------- */
  function controls(ctx, s) {
    const T = s.tools, d = s.d, left = s.budget - spent(s), on = (v) => ` aria-pressed="${v ? 'true' : 'false'}"`;
    const btn = (a, p, text, pressed, dis) => `<button type="button" data-a="${a}"${p ? ` data-p='${JSON.stringify(p)}'` : ''}${pressed == null ? '' : on(pressed)}${dis ? ' disabled' : ''}>${esc(text)}</button>`;
    const sel = (a, label, opts) => `<select data-a="${a}" aria-label="${label}">${opts.map(([v, t]) => `<option value="${v}"${d[a] === v ? ' selected' : ''}${v !== d[a] && COST[a][v] - COST[a][d[a]] > left ? ' disabled' : ''}>${esc(t)}</option>`).join('')}</select>`;
    let h = s.budget ? `<h4>Budget: ${left} of ${s.budget} credits left</h4>` : '';
    if (T.includes('waf')) h += '<h4>WAF signatures at the edge · 1 credit each</h4>' + SIG_IDS.map((id) => { const x = d.sigs.includes(id); return btn('sig', { id }, `Block ${SIGS[id].text}`, x, !x && left < COST.sig); }).join('');
    if (T.includes('param')) h += '<h4>Fix the code · 2 credits each</h4>' + btn('param', null, 'Parameterised queries', d.param, !d.param && left < COST.param) + btn('encode', null, 'Encode output', d.encode, !d.encode && left < COST.encode);
    if (T.includes('rate')) h += '<h4>Rate limit at the edge</h4>' + sel('rate', 'Rate limit', [['off', 'No limit · 0'], ['global', `One limit for all, ${GLOBAL} a tick · 1`], ['per', `Per source, ${PER_SRC} a tick each · 2`]]);
    if (T.includes('tls')) h += "<h4>The shop app's certificate check</h4>" + sel('tls', 'Certificate check', [['any', 'Accept any certificate · 0'], ['validate', 'Validate the chain · 1'], ['pin', 'Validate and pin the key · 2']]);
    if (T.includes('mfa')) h += '<h4>Logins at the app server</h4>' + btn('mfa', null, 'Require MFA · 2', d.mfa, !d.mfa && left < COST.mfa) + btn('lockout', null, `Lock after ${LOCK_AT} failures · 1`, d.lockout, !d.lockout && left < COST.lockout);
    if (s.mode !== 'challenge') { const cur = ctx.ui.panel || s.focus; h += '<h4>Second sheet shows</h4>' + [['code', 'Code'], ['chain', 'Certificates'], ['accounts', 'Logins'], ['policy', 'Roles']].map(([k, t]) => `<button type="button" data-ui='{"panel":"${k}"}'${on(cur === k)}>${t}</button>`).join(''); }
    const tk = s.tokens.find((t) => t.id === ctx.ui.pick);
    if (!tk) h += '<h4>Name the threat: pause, then tap a request on the map</h4>';
    else if (tk.g) h += `<h4>You named "${esc(tk.pay)}": ${esc(CLASS[tk.g][0].toLowerCase())}${tk.g === KIND[tk.k].cls ? ', right' : `; it is ${esc(CLASS[KIND[tk.k].cls][0].toLowerCase())}`}</h4>`;
    else h += `<h4>What is "${esc(tk.pay)}"?</h4>` + Object.keys(CLASS).map((k) => btn('classify', { id: tk.id, as: k }, CLASS[k][0])).join('');
    return h;
  }
  const WIN = [
    'Cleared: specific allows first, then the denies, with deny all as the last line. A rule below deny all never runs, so delete it.',
    'Cleared: the code fixes beat the signatures. Parameterised queries keep input out of the SQL and encoding keeps it out of the HTML, whatever the spelling.',
    'Cleared: a per-source limit dropped the bots and kept the shoppers, and the pinned key beat a certificate a real CA signed by mistake. (A flood from thousands of hosts that fills the link itself needs scrubbing upstream, before it reaches you.)',
    'Cleared: with MFA a stolen or guessed password is not enough on its own. Lockout slows guessing, but attackers can use it to lock real users out.',
    'Cleared: each role holds only what its job needs. The firewall never saw these requests; inside the network, the policy is the wall.',
  ];

  NX.registerSim({
    id: ID, title: 'Zero-Trust Tower Defense', engine, sandbox: SANDBOX.intro,
    howto: {
      tap: 'Change the defences in the panel (or, on level 1, the arrows beside each rule in the scene), then press Run and watch each request walk to the shop. Pause and tap a request to name the threat.',
      win: 'Stop every attack in the wave without blocking real customers. When an attack gets through, the verdict names the rule or defence that let it in.',
      sandboxWin: 'A good setup lets no attack through and blocks no real customer. Watch the counters under the scene: breaches and blocked customers should both stay at 0.',
      levels: [{ tap: 'Rules are read from the top; the first rule that matches a request decides. Use the ▲ ▼ arrows beside a rule in the scene to move it, then press Run.', win: "Shoppers and the admin's VPN SSH get in; SSH and port scans from the Internet are blocked." }, {}, {}, {}, {}],
      terms: [['first match wins', 'a firewall stops reading at the first rule that fits the request'], ['WAF', 'a filter at the edge that blocks requests whose text looks like an attack'], ['MITM', 'someone in the middle pretending to be the shop'], ['least privilege', 'each role gets only what its job needs']],
    },
    view: {
      tickMs: 700,
      /* level 1 is guided: read the rules, reorder them, run the wave */
      guide(s) {
        if (s.mode !== 'challenge' || s.level !== 0) return null;
        const moved = s.rules.join() !== LEVELS[0].rules.join(), last = s.rules[s.rules.length - 1] === 'deny_all';
        const steps = [
          { t: 'Read the rules from the top: the first rule that matches a request decides, and the rest are never read.', done: moved || s.t > 0 },
          { t: 'Use the ▲ ▼ buttons beside each rule: the narrow allows and denies go first, "deny all" goes last.', done: last || s.t > 0 },
          { t: 'Press Run and watch the wave: each request shows which rule let it in or stopped it.', done: s.t > 0 },
        ];
        const k = steps.findIndex((x) => !x.done);
        return { steps, next: k === 2 ? '.nxs-acts [data-host="run"]' : k >= 0 ? '.nxs-stage [data-a="move"]' : null };
      },
      render(ctx, s) {
        const w = ctx.w, ch = s.mode === 'challenge', keys = ch ? [LEVELS[s.level].focus] : ['rules', ctx.ui.panel || s.focus];
        let g = geo(w), panels = '', H;
        if (!g.tall) {
          const WA = Math.min(470, Math.round(w * 0.44)), A = PANEL[keys[0]](s, WA, ctx), X0 = w - PAD - WA, YT = 66;
          g = geo(w, YT + A.h + 1.8 * g.s - (X0 - g.ox) / 2);
          panels += `<g transform="translate(${X0},${YT})">${A.svg}</g>`;
          H = g.h;
          if (keys[1]) {
            const B = PANEL[keys[1]](s, WA, ctx), L = g.P(0, g.ext[2]), YB = L[1] + (PAD + WA - L[0]) / 2 + 1.1 * g.s + 30;
            panels += `<g transform="translate(${PAD},${f1(YB)})">${B.svg}</g>`;
            H = Math.max(H, YB + B.h + PAD + 6);
          } else if (ch) {
            const WQ = clamp(Math.round(w * 0.22), 190, 250), Q = pIncoming(s, WQ), L = g.P(0, g.ext[2]), YQ = L[1] + (PAD + WQ - L[0]) / 2 + 1.25 * g.s + 26;
            panels += `<g transform="translate(${PAD},${f1(YQ)})">${Q.svg}</g>`;
            H = Math.max(H, YQ + Q.h + PAD + 6);
          }
        } else {
          H = g.h;
          keys.forEach((k) => { const A = PANEL[k](s, w - 2 * PAD, ctx); panels += `<g transform="translate(${PAD},${f1(H)})">${A.svg}</g>`; H += A.h + 18; });
          H += PAD - 10;
        }
        const st = engine.status(s), fp = s.c.fp, extra = s.tools.includes('rbac') ? extraPerms(s.pol) : 0;
        const say = st.phase === 'won' ? WIN[s.level] + (fp ? ` ${fp} real ${fp === 1 ? 'user was' : 'users were'} blocked on the way, which cost points.` : '') + (extra ? ` ${extra} unused permission${extra === 1 ? ' is' : 's are'} still granted, which cost points.` : '') : s.msg || s.intro;
        const stats = ch ? [{ label: 'wave', value: `${Math.min(s.wi, LEVELS[s.level].wave.length)} / ${LEVELS[s.level].wave.length}` }, { label: 'real users served', value: s.c.served }, { label: 'attacks stopped', value: s.c.stopped }, { label: `real users blocked (lose at ${FP_MAX + 1})`, value: fp }]
          : [{ label: 'real users served', value: s.c.served }, { label: 'attacks stopped', value: s.c.stopped }, { label: 'real users blocked', value: fp }, { label: 'breaches', value: s.c.breach }];
        return { svg: scene(ctx, s, g) + panels, h: Math.ceil(H), controls: controls(ctx, s), say, stats };
      },
    },
  });
})(typeof window !== 'undefined' ? window : globalThis);

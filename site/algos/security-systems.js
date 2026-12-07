/* Algorithm Lab, security-systems group: firewall first-match rules, role-based access check,
   Bell-LaPadula read and write rules, TOTP (RFC 6238), toy certificate chains, SQL string-building
   versus parameters, risk scoring, password entropy, log timeline, login lockout back-off.
   Contract: docs/ALGO_BRIEF.md. Every convention used here is written in docs/algo_specs/security-systems.md.
   Everything is defensive and educational: no attack tooling, no real keys, toy signatures only. */
(function () {
  'use strict';
  const A = (typeof window !== 'undefined' ? window : globalThis).NXALGO;
  const { H } = A;

  const pick = (r, arr) => arr[Math.floor(r() * arr.length)];
  const subset = (r, arr, p) => { const s = arr.filter(() => r() < p); return s.length ? s : [pick(r, arr)]; };
  const r2 = (x) => Math.round(x * 100) / 100;
  const rowHl = (j, kind, n) => { const o = {}; for (let c = 0; c < n; c++) o[j + ',' + c] = kind; return o; };
  const hlRows = (idxs, kind, n) => { const o = {}; idxs.forEach((j) => Object.assign(o, rowHl(j, kind, n))); return o; };
  const splitItems = (text) => String(text).split(';').map((s) => s.trim()).filter(Boolean);

  /* ---------- 1. firewall-rules: first-match rule evaluation ---------- */
  const FW_PORTS = [22, 53, 80, 443, 8080];
  const fmtPkt = (p) => `${p.proto} ${p.port}`;
  function parseRules(text) {
    return splitItems(text).map((s) => {
      const t = s.split(/\s+/);
      const port = t[2] === 'any' ? 'any' : Number(t[2]);
      if (!['allow', 'deny'].includes(t[0]) || !['tcp', 'udp', 'any'].includes(t[1]) ||
          !(port === 'any' || (Number.isInteger(port) && port >= 0 && port <= 65535))) {
        throw new Error('Each rule needs: allow or deny, then tcp, udp or any, then a port number or any.');
      }
      return { action: t[0], proto: t[1], port };
    });
  }
  function parsePackets(text) {
    return splitItems(text).map((s) => {
      const t = s.split(/\s+/);
      const port = Number(t[1]);
      if (!['tcp', 'udp'].includes(t[0]) || !Number.isInteger(port) || port < 0 || port > 65535) {
        throw new Error('Each packet needs: tcp or udp, then a port number from 0 to 65535.');
      }
      return { proto: t[0], port };
    });
  }
  A.add({
    id: 'firewall-rules', name: 'Firewall first-match rule evaluation', domain: 'sec', skill: 'sec.network', view: 'table', family: 'Network security',
    summary: 'A firewall reads its rule list from the top down. Each rule names an action (allow or deny), a protocol and a port. The first rule that matches a packet decides its fate, and checking stops there. If no rule matches, the default policy applies; here the default is deny. Order matters: a broad rule placed above a narrow one hides the narrow one, so good rule lists go from specific to general. This model checks only protocol and port; real firewalls also match addresses and connection state.',
    complexity: [['Time per packet', 'O(number of rules) in the worst case'], ['Extra space', 'O(1) beyond the decisions'], ['Key property', 'first match wins; default deny']],
    code: ['for each packet p, in the order given:', '  for each rule r, from the top:', '    if r matches p (protocol and port; any matches all):', '      decision = r.action; stop checking p', '  if no rule matched: decision = deny (default policy)', 'done: the decisions, in packet order'],
    inputs: [
      { key: 'rules', label: 'Rules, top first (allow tcp 22; deny any any)', type: 'text', default: 'allow tcp 22; allow tcp 443; deny any any', max: 160 },
      { key: 'packets', label: 'Packets (tcp 22; udp 53)', type: 'text', default: 'tcp 22; udp 53; tcp 443; tcp 8080', max: 80 },
    ],
    presets: [
      { label: 'Web only', values: { rules: 'allow tcp 80; allow tcp 443; deny any any', packets: 'tcp 80; udp 53; tcp 443; tcp 22' } },
      { label: 'Shadowed rule', values: { rules: 'deny tcp 22; allow tcp 22', packets: 'tcp 22; tcp 80' } },
      { label: 'No rules (default deny)', values: { rules: '', packets: 'tcp 22; udp 53' } },
    ],
    run({ rules, packets }) {
      const R = parseRules(rules), P = parsePackets(packets), frames = [], decisions = [], matched = [];
      const cols = ['Action', 'Proto', 'Port'];
      const snap = (line, note, hl, vars) => frames.push({
        line, note, cols: cols.slice(), rows: R.map((x) => [x.action, x.proto, String(x.port)]),
        rowLabels: R.map((_, i) => 'rule ' + i), corner: 'rule', hl: hl || {}, vars,
        side: [{ label: 'Decisions so far', items: decisions.map((d, j) => `${fmtPkt(P[j])}: ${d}`) }],
      });
      snap(0, R.length ? 'Rules are checked from the top. The first rule that matches a packet decides.' : 'There are no rules, so every packet meets the default deny.', {}, undefined);
      P.forEach((p, k) => {
        snap(0, `Packet ${k + 1} goes to ${p.proto} port ${p.port}. Check the rules from the top.`, {}, { packet: fmtPkt(p) });
        let by = null;
        for (let i = 0; i < R.length && by === null; i++) {
          const x = R[i];
          const protoOk = x.proto === 'any' || x.proto === p.proto;
          const portOk = x.port === 'any' || x.port === p.port;
          snap(1, `Look at rule ${i}: ${x.action} ${x.proto} ${x.port}.`, rowHl(i, 'compare', 3), { packet: fmtPkt(p) });
          if (protoOk && portOk) {
            snap(2, `Rule ${i} matches: the protocol and the port both fit.`, rowHl(i, 'hit', 3), { packet: fmtPkt(p) });
            snap(3, `The first match decides, so this packet is ${x.action === 'allow' ? 'allowed' : 'denied'}.`, rowHl(i, 'hit', 3), { packet: fmtPkt(p) });
            by = i;
          } else {
            const why = !protoOk ? `the protocol is ${x.proto}, not ${p.proto}` : `the port is ${x.port}, not ${p.port}`;
            snap(2, `Rule ${i} does not match: ${why}. Try the next rule.`, rowHl(i, 'miss', 3), { packet: fmtPkt(p) });
          }
        }
        if (by === null) snap(4, 'No rule matched, so the default policy denies this packet.', {}, { packet: fmtPkt(p) });
        decisions.push(by === null ? 'deny' : R[by].action);
        matched.push(by);
      });
      snap(5, P.length ? `Done: ${P.length} packets decided.` : 'No packets to check.', {}, undefined);
      return { frames, result: { decisions, matched } };
    },
    gen(r) {
      const rules = [], pk = [];
      const nr = Math.floor(r() * 5), np = Math.floor(r() * 5);
      for (let i = 0; i < nr; i++) rules.push(`${pick(r, ['allow', 'deny'])} ${pick(r, ['tcp', 'udp', 'any'])} ${pick(r, FW_PORTS.concat(['any']))}`);
      for (let i = 0; i < np; i++) pk.push(`${pick(r, ['tcp', 'udp'])} ${pick(r, FW_PORTS)}`);
      return { rules: rules.join('; '), packets: pk.join('; ') };
    },
    tests: [
      { input: { rules: 'allow tcp 22; deny any any', packets: 'tcp 22; udp 53; tcp 80' }, expect: { decisions: ['allow', 'deny', 'deny'], matched: [0, 1, 1] } },
      { input: { rules: '', packets: 'tcp 22' }, expect: { decisions: ['deny'], matched: [null] } },
      { input: { rules: 'deny tcp 22; allow tcp 22', packets: 'tcp 22' }, expect: { decisions: ['deny'], matched: [0] } },
      { input: { rules: 'allow udp any; allow tcp 443', packets: 'tcp 443; udp 9; tcp 80' }, expect: { decisions: ['allow', 'allow', 'deny'], matched: [1, 0, null] } },
      { input: { rules: 'allow tcp 22', packets: '' }, expect: { decisions: [], matched: [] } },
    ],
  });

  /* ---------- 2. rbac-check: role-based access check ---------- */
  function parseNamed(text) {
    const m = new Map(), order = [];
    splitItems(text).forEach((s) => {
      const i = s.indexOf(':');
      const name = (i < 0 ? s : s.slice(0, i)).trim();
      const items = i < 0 ? [] : s.slice(i + 1).split(',').map((x) => x.trim()).filter(Boolean);
      if (name && !m.has(name)) { m.set(name, items); order.push(name); }
    });
    return { m, order };
  }
  function parseChecks(text) {
    return splitItems(text).map((s) => { const t = s.split(/\s+/); return { user: t[0] || '', perm: t[1] || '' }; });
  }
  A.add({
    id: 'rbac-check', name: 'Role-based access check', domain: 'sec', skill: 'sec.access', view: 'table', family: 'Access control',
    summary: 'Role-based access control (RBAC) gives permissions to roles, not to individual people. A user holds one or more roles, and a request is allowed only when one of the user\'s roles grants the permission. The check tries the user\'s roles in the order they were listed and stops at the first grant. If no role grants it, the request is denied, so the system is closed by default. Roles here are flat: a role cannot inherit permissions from another role.',
    complexity: [['Time per check', 'O(roles held × permissions per role)'], ['Extra space', 'O(1) beyond the decisions'], ['Key property', 'deny by default; first granting role is reported']],
    code: ['build the table: a row per role, a column per permission', 'for each check (user, permission):', '  for each role of the user, in the order listed:', '    if the role grants the permission: allowed, by this role; stop', '  if no role grants it: denied (deny by default)', 'done: the allowed flags and the granting roles'],
    inputs: [
      { key: 'roles', label: 'Roles and their permissions', type: 'text', default: 'admin: read, write, delete; editor: read, write; viewer: read', max: 160 },
      { key: 'users', label: 'Users and their roles', type: 'text', default: 'ana: admin; ben: editor, viewer; cy: viewer', max: 120 },
      { key: 'checks', label: 'Checks (user permission; ...)', type: 'text', default: 'ana delete; ben delete; ben read; cy write', max: 100 },
    ],
    presets: [
      { label: 'Least privilege', values: { roles: 'admin: read, write, delete; editor: read, write; viewer: read', users: 'ana: admin; ben: editor, viewer; cy: viewer', checks: 'cy read; cy write; ana write' } },
      { label: 'Unknown user', values: { checks: 'zed read; ben read' } },
      { label: 'Duplicate names (first wins)', values: { roles: 'admin: read; admin: read, write, delete', users: 'ana: admin; ana: viewer', checks: 'ana write' } },
    ],
    run({ roles, users, checks }) {
      const RL = parseNamed(roles), US = parseNamed(users), CK = parseChecks(checks);
      const perms = Array.from(new Set([].concat(...Array.from(RL.m.values())))).sort();
      const grid = RL.order.map((n) => perms.map((p) => (RL.m.get(n).includes(p) ? 'yes' : '')));
      const frames = [], allowed = [], granted = [];
      const snap = (line, note, hl, vars) => frames.push({
        line, note, cols: perms.slice(), rows: grid.map((r) => r.slice()), rowLabels: RL.order.slice(), corner: 'role', hl: hl || {}, vars,
      });
      snap(0, 'Each row is a role and each column is a permission. A yes means that role grants it.', {}, undefined);
      CK.forEach((c) => {
        const held = US.m.get(c.user) || [];
        snap(1, `${c.user || '(nobody)'} asks for ${c.perm || '(nothing)'}.`, {}, { user: c.user, need: c.perm });
        let by = null;
        for (let h = 0; h < held.length && by === null; h++) {
          const name = held[h], defined = RL.m.has(name);
          const row = RL.order.indexOf(name), col = perms.indexOf(c.perm);
          const grants = defined && RL.m.get(name).includes(c.perm);
          if (!defined) {
            snap(2, `Role ${name} is not defined, so it grants nothing.`, {}, undefined);
          } else {
            const hl = row >= 0 && col >= 0 ? { [row + ',' + col]: grants ? 'hit' : 'miss' } : {};
            snap(2, `Does role ${name} grant ${c.perm}? ${grants ? 'Yes.' : 'No.'}`, hl, undefined);
          }
          if (grants) by = name;
        }
        if (by !== null) snap(3, `${by} grants ${c.perm}, so the request is allowed.`, {}, undefined);
        else snap(4, held.length ? 'No role grants it, so the request is denied.' : `${c.user} has no roles (or is unknown), so the request is denied.`, {}, undefined);
        allowed.push(by !== null);
        granted.push(by);
      });
      snap(5, CK.length ? `Done: ${CK.length} decisions.` : 'No checks to make.', {}, undefined);
      return { frames, result: { allowed, granted_by: granted } };
    },
    gen(r) {
      const RN = ['admin', 'editor', 'viewer'], PM = ['read', 'write', 'delete'], UN = ['ana', 'ben', 'cy'];
      const roles = RN.map((n) => `${n}: ${subset(r, PM, 0.5).join(', ')}`).join('; ');
      const users = UN.filter(() => r() < 0.8).map((u) => `${u}: ${subset(r, RN, 0.5).join(', ')}`).join('; ');
      const k = Math.floor(r() * 4), cs = [];
      for (let i = 0; i < k; i++) cs.push(`${pick(r, UN.concat(['zed']))} ${pick(r, PM)}`);
      return { roles, users, checks: cs.join('; ') };
    },
    tests: [
      { input: { roles: 'admin: read, write, delete; editor: read, write; viewer: read', users: 'ana: admin; ben: editor, viewer; cy: viewer', checks: 'ana delete; ben delete; ben read; cy write' }, expect: { allowed: [true, false, true, false], granted_by: ['admin', null, 'editor', null] } },
      { input: { roles: 'admin: read, write, delete; editor: read, write; viewer: read', users: 'ana: admin; ben: editor, viewer; cy: viewer', checks: '' }, expect: { allowed: [], granted_by: [] } },
      { input: { roles: 'admin: read, write, delete; editor: read, write; viewer: read', users: 'ana: admin; ben: editor, viewer; cy: viewer', checks: 'zed read' }, expect: { allowed: [false], granted_by: [null] } },
      { input: { roles: 'admin: read, write, delete; editor: read, write; viewer: read', users: 'ben: viewer, editor', checks: 'ben read' }, expect: { allowed: [true], granted_by: ['viewer'] } },
    ],
  });

  /* ---------- 3. bell-lapadula: read and write rules ---------- */
  const LEVEL = new Map([['low', 0], ['mid', 1], ['high', 2], ['top', 3]]);
  const LNAME = ['Low', 'Mid', 'High', 'Top'];
  function parseLevels(text) {
    const m = new Map();
    splitItems(text).forEach((s) => {
      const t = s.split(/\s+/);
      if (t[0] && LEVEL.has(t[1]) && !m.has(t[0])) m.set(t[0], LEVEL.get(t[1]));
    });
    return m;
  }
  A.add({
    id: 'bell-lapadula', name: 'Bell-LaPadula read and write rules', domain: 'sec', skill: 'sec.access', view: 'table', family: 'Access control',
    summary: 'Bell-LaPadula is a model for keeping secrets apart by level. Every subject (a user or a program) has a clearance and every object (a file) has a classification. The simple security rule is "no read up": a subject may read only objects at or below its own level. The star rule is "no write down": a subject may write only objects at or above its own level, so secret data is not written into a lower file. The model blocks these direct reads and writes, but it does not stop covert channels. This lab uses the mandatory rules only.',
    complexity: [['Time per request', 'O(1) after the levels are read'], ['Extra space', 'O(subjects + objects)'], ['Key property', 'read needs subject ≥ object; write needs object ≥ subject']],
    code: ['build the matrix: subject level (row) against object level (column)', 'for each request (subject, action, object):', '  if action is read: allowed only when subject level ≥ object level (no read up)', '  if action is write: allowed only when object level ≥ subject level (no write down)', '  unknown names or actions are denied', 'done: the allowed flags and the reasons'],
    inputs: [
      { key: 'subjects', label: 'Subjects and clearance (name level; ...)', type: 'text', default: 'ana high; ben low', max: 80 },
      { key: 'objects', label: 'Objects and classification (name level; ...)', type: 'text', default: 'memo mid; plan top', max: 80 },
      { key: 'requests', label: 'Requests (subject read|write object; ...)', type: 'text', default: 'ana read memo; ben write memo; ben read memo; ana write plan; ben read plan', max: 120 },
    ],
    presets: [
      { label: 'Write down blocked', values: { subjects: 'ana top', objects: 'memo low', requests: 'ana write memo; ana read memo' } },
      { label: 'Read up blocked', values: { subjects: 'ben low', objects: 'plan top', requests: 'ben read plan; ben write plan' } },
      { label: 'Same level', values: { subjects: 'ana mid', objects: 'memo mid', requests: 'ana write memo; ana read memo' } },
    ],
    run({ subjects, objects, requests }) {
      const S = parseLevels(subjects), O = parseLevels(objects);
      const Q = splitItems(requests).map((s) => { const t = s.split(/\s+/); return { who: t[0] || '', act: t[1] || '', what: t[2] || '' }; });
      const matrix = LNAME.map((_, s) => LNAME.map((__, o) => (s > o ? 'read' : s === o ? 'both' : 'write')));
      const frames = [], allowed = [], reason = [], log = [];
      const snap = (line, note, hl, vars) => frames.push({
        line, note, cols: LNAME.slice(), rows: matrix.map((r) => r.slice()), rowLabels: LNAME.slice(), corner: 'subject / object',
        hl: hl || {}, vars, side: [{ label: 'Decisions so far', items: log.slice() }],
      });
      snap(0, 'Rows are subject levels, columns are object levels. "read" means reading is allowed there, "write" means writing is allowed, "both" means both.', {}, undefined);
      Q.forEach((q) => {
        const sub = `${q.who || '(nobody)'} ${q.act || '(nothing)'} ${q.what || '(nothing)'}`;
        snap(1, `Request: ${sub}.`, {}, { subject: q.who, action: q.act, object: q.what });
        const s = S.get(q.who), o = O.get(q.what);
        if (s === undefined || o === undefined || (q.act !== 'read' && q.act !== 'write')) {
          snap(4, 'Unknown name or action, so the request is denied.', {}, undefined);
          allowed.push(false); reason.push('unknown'); log.push(`${sub}: denied`);
          return;
        }
        if (q.act === 'read') {
          const ok = s >= o;
          snap(2, `Read needs the subject at or above the object: ${LNAME[s]} is ${ok ? 'at or above' : 'below'} ${LNAME[o]}, so it is ${ok ? 'allowed' : 'denied (no read up)'}.`, { [s + ',' + o]: ok ? 'hit' : 'miss' }, undefined);
          allowed.push(ok); reason.push(ok ? null : 'no-read-up');
          log.push(`${sub}: ${ok ? 'allowed' : 'denied'}`);
        } else {
          const ok = o >= s;
          snap(3, `Write needs the object at or above the subject: ${LNAME[o]} is ${ok ? 'at or above' : 'below'} ${LNAME[s]}, so it is ${ok ? 'allowed' : 'denied (no write down)'}.`, { [s + ',' + o]: ok ? 'hit' : 'miss' }, undefined);
          allowed.push(ok); reason.push(ok ? null : 'no-write-down');
          log.push(`${sub}: ${ok ? 'allowed' : 'denied'}`);
        }
      });
      snap(5, Q.length ? `Done: ${Q.length} requests decided.` : 'No requests to check.', {}, undefined);
      return { frames, result: { allowed, reason } };
    },
    gen(r) {
      const SN = ['ana', 'ben', 'cy', 'dee'], ON = ['memo', 'plan', 'log'], LV = ['low', 'mid', 'high', 'top'];
      const subjects = SN.slice(0, 1 + Math.floor(r() * 3)).map((n) => `${n} ${pick(r, LV)}`).join('; ');
      const objects = ON.slice(0, 1 + Math.floor(r() * 3)).map((n) => `${n} ${pick(r, LV)}`).join('; ');
      const k = Math.floor(r() * 4), rq = [];
      for (let i = 0; i < k; i++) rq.push(`${pick(r, SN.concat(['zed']))} ${pick(r, ['read', 'write', 'read', 'write', 'delete'])} ${pick(r, ON.concat(['nothing']))}`);
      return { subjects, objects, requests: rq.join('; ') };
    },
    tests: [
      { input: { subjects: 'ana high; ben low', objects: 'memo mid; plan top', requests: 'ana read memo; ben write memo; ben read memo; ana write plan; ben read plan' }, expect: { allowed: [true, true, false, true, false], reason: [null, null, 'no-read-up', null, 'no-read-up'] } },
      { input: { subjects: 'ana high', objects: 'memo mid', requests: '' }, expect: { allowed: [], reason: [] } },
      { input: { subjects: 'ana high', objects: 'memo mid', requests: 'ana read nothing; ana delete memo' }, expect: { allowed: [false, false], reason: ['unknown', 'unknown'] } },
      { input: { subjects: 'ana mid', objects: 'memo mid', requests: 'ana write memo; ana read memo' }, expect: { allowed: [true, true], reason: [null, null] } },
      { input: { subjects: 'ana top', objects: 'memo low', requests: 'ana write memo; ana read memo' }, expect: { allowed: [false, true], reason: ['no-write-down', null] } },
    ],
  });

  /* ---------- 4. totp: RFC 6238 time-based one-time passwords ---------- */
  const SHA1_H0 = [0x67452301, 0xEFCDAB89, 0x98BADCFE, 0x10325476, 0xC3D2E1F0];
  const rotl = (x, n) => ((x << n) | (x >>> (32 - n))) >>> 0;
  function sha1(bytes) {
    const msg = bytes.slice();
    const bitLen = bytes.length * 8;
    msg.push(0x80);
    while (msg.length % 64 !== 56) msg.push(0);
    const hi = Math.floor(bitLen / 4294967296), lo = bitLen >>> 0;
    msg.push((hi >>> 24) & 255, (hi >>> 16) & 255, (hi >>> 8) & 255, hi & 255,
      (lo >>> 24) & 255, (lo >>> 16) & 255, (lo >>> 8) & 255, lo & 255);
    const h = SHA1_H0.slice();
    for (let off = 0; off < msg.length; off += 64) {
      const w = [];
      for (let i = 0; i < 16; i++) {
        w.push(((msg[off + 4 * i] << 24) | (msg[off + 4 * i + 1] << 16) | (msg[off + 4 * i + 2] << 8) | msg[off + 4 * i + 3]) >>> 0);
      }
      for (let i = 16; i < 80; i++) w.push(rotl(w[i - 3] ^ w[i - 8] ^ w[i - 14] ^ w[i - 16], 1));
      let a = h[0], b = h[1], c = h[2], d = h[3], e = h[4];
      for (let i = 0; i < 80; i++) {
        let f, k;
        if (i < 20) { f = (b & c) | (~b & d); k = 0x5A827999; }
        else if (i < 40) { f = b ^ c ^ d; k = 0x6ED9EBA1; }
        else if (i < 60) { f = (b & c) | (b & d) | (c & d); k = 0x8F1BBCDC; }
        else { f = b ^ c ^ d; k = 0xCA62C1D6; }
        const t = (rotl(a, 5) + (f >>> 0) + e + k + w[i]) >>> 0;
        e = d; d = c; c = rotl(b, 30); b = a; a = t;
      }
      h[0] = (h[0] + a) >>> 0; h[1] = (h[1] + b) >>> 0; h[2] = (h[2] + c) >>> 0;
      h[3] = (h[3] + d) >>> 0; h[4] = (h[4] + e) >>> 0;
    }
    const out = [];
    h.forEach((v) => out.push((v >>> 24) & 255, (v >>> 16) & 255, (v >>> 8) & 255, v & 255));
    return out;
  }
  function hmacSha1(key, msg) {
    let k = key.slice();
    if (k.length > 64) k = sha1(k);
    while (k.length < 64) k.push(0);
    const ipad = k.map((x) => x ^ 0x36), opad = k.map((x) => x ^ 0x5c);
    return sha1(opad.concat(sha1(ipad.concat(msg))));
  }
  const hexBytes = (bytes) => bytes.map((b) => (b < 16 ? '0' : '') + b.toString(16)).join('');
  const counterBytes = (t) => {
    const hi = Math.floor(t / 4294967296), lo = t >>> 0;
    return [(hi >>> 24) & 255, (hi >>> 16) & 255, (hi >>> 8) & 255, hi & 255, (lo >>> 24) & 255, (lo >>> 16) & 255, (lo >>> 8) & 255, lo & 255];
  };
  A.add({
    id: 'totp', name: 'TOTP one-time password', domain: 'sec', skill: 'sec.access', view: 'table', family: 'Authentication',
    summary: 'A time-based one-time password (TOTP, RFC 6238) proves that you hold a shared secret without sending the secret. Both sides count 30-second steps from the Unix epoch, feed the step number into HMAC-SHA-1 with the secret, then cut a 6-digit code out of the 20-byte result by dynamic truncation. The code changes every 30 seconds, and a verifier usually accepts only a short window around the current step. A code can still be phished and replayed inside that window, so TOTP is a second factor, not a complete defence. HMAC-SHA-1 is still considered sound for this use, even though SHA-1 itself is broken for collisions.',
    complexity: [['Time per code', 'O(1): one HMAC-SHA-1 over a short message'], ['Extra space', 'O(1)'], ['Key property', 'same secret and same step give the same code']],
    code: ['T = floor(time / 30): the step counter (epoch 0)', 'mac = HMAC-SHA-1(key, T as 8 bytes, big-endian)', 'offset = low 4 bits of the last byte of mac', 'value = 31 bits read from mac at offset (top bit cleared)', 'code = value mod 1000000, written with leading zeros', 'done: one code per time'],
    inputs: [
      { key: 'key', label: 'Shared secret (ASCII, up to 20 characters)', type: 'text', default: '12345678901234567890', max: 20 },
      { key: 'times', label: 'Unix times in seconds', type: 'numbers', default: '59 1111111109 1111111111', max: 6, int: true, lo: 0, hi: 99999999999 },
    ],
    presets: [
      { label: 'RFC 6238 vector, time 59', values: { key: '12345678901234567890', times: '59' } },
      { label: 'Same 30-second step', values: { times: '30 59 60' } },
      { label: 'Far future', values: { times: '20000000000' } },
    ],
    run({ key, times }) {
      const kb = Array.from(String(key), (ch) => ch.charCodeAt(0) & 255);
      const cols = ['Time', 'Counter T', 'HMAC-SHA-1 (hex)', 'Offset', '31-bit value', 'Code'];
      const st = times.map((t) => [String(t), '', '', '', '', '']);
      const frames = [], codes = [], counters = [];
      const snap = (line, note, hl, vars) => frames.push({ line, note, cols: cols.slice(), rows: st.map((r) => r.slice()), hl: hl || {}, vars });
      snap(0, `TOTP counts 30-second steps: T = floor(time / 30). The key is ${kb.length} bytes long.`, {}, undefined);
      times.forEach((t, i) => {
        const ctr = Math.floor(t / 30);
        st[i][1] = String(ctr);
        snap(0, `Time ${t}: T = floor(${t} / 30) = ${ctr}.`, rowHl(i, 'active', 6), undefined);
        const mac = hmacSha1(kb, counterBytes(ctr));
        st[i][2] = hexBytes(mac);
        snap(1, 'HMAC-SHA-1 of the 8-byte counter, using the key, gives 20 bytes. They are shown in hex.', { [i + ',2']: 'active' }, undefined);
        const off = mac[19] & 15;
        st[i][3] = String(off);
        snap(2, `The last byte is 0x${hexBytes([mac[19]])}, so the offset is its low 4 bits: ${off}.`, { [i + ',3']: 'active' }, undefined);
        const bin = ((mac[off] & 127) * 16777216) + (mac[off + 1] << 16) + (mac[off + 2] << 8) + mac[off + 3];
        st[i][4] = String(bin);
        snap(3, `Read 4 bytes from offset ${off} and clear the top bit of the first one: ${bin}.`, { [i + ',4']: 'active' }, undefined);
        const otp = bin % 1000000, code = String(otp).padStart(6, '0');
        st[i][5] = code;
        codes.push(code); counters.push(ctr);
        snap(4, `${bin} mod 1000000 = ${otp}, written with leading zeros as ${code}.`, rowHl(i, 'done', 6), undefined);
      });
      snap(5, codes.length ? `Done: ${codes.length} codes.` : 'No times, so no codes.', {}, undefined);
      return { frames, result: { codes, counters } };
    },
    gen(r) {
      const alnum = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
      const len = 1 + Math.floor(r() * 20);
      let key = '';
      for (let i = 0; i < len; i++) key += alnum[Math.floor(r() * alnum.length)];
      return { key, times: H.ints(r, Math.floor(r() * 4), 0, 2000000000) };
    },
    tests: [
      { input: { key: '12345678901234567890', times: [59] }, expect: { codes: ['287082'], counters: [1] } },
      { input: { key: '12345678901234567890', times: [59, 1111111109, 1111111111, 1234567890, 2000000000, 20000000000] }, expect: { codes: ['287082', '081804', '050471', '005924', '279037', '353130'], counters: [1, 37037036, 37037037, 41152263, 66666666, 666666666] } },
      { input: { key: '12345678901234567890', times: [30, 59] }, expect: { codes: ['287082', '287082'], counters: [1, 1] } },
      { input: { key: '12345678901234567890', times: [] }, expect: { codes: [], counters: [] } },
    ],
  });

  /* ---------- 5. cert-chain: toy certificate chain validation ---------- */
  const CE = 17, TRUST_N = 3233;
  const CH = {
    ok: 'leaf mid 0 3127 671; mid root 1 2773 1201; root root 1 3233 1003',
    tampered: 'leaf mid 0 3127 672; mid root 1 2773 1201; root root 1 3233 1003',
    notca: 'leaf mid 0 3127 671; mid root 0 2773 1201; root root 1 3233 1003',
    name: 'leaf other 0 3127 671; mid root 1 2773 1201; root root 1 3233 1003',
    rootonly: 'root root 1 3233 1003',
  };
  function modpow(b, e, m) {
    let r = 1 % m;
    let base = ((b % m) + m) % m;
    let x = e;
    while (x > 0) {
      if (x & 1) r = (r * base) % m;
      base = (base * base) % m;
      x = Math.floor(x / 2);
    }
    return r;
  }
  const digestOf = (tbs, mod) => { let s = 0; for (let i = 0; i < tbs.length; i++) s += tbs.charCodeAt(i); return s % mod; };
  const tbsOf = (c) => `${c.subject}|${c.issuer}|${c.ca}|${c.n}`;
  function parseCerts(text) {
    return splitItems(text).map((s) => {
      const t = s.split(/\s+/);
      const nm = /^[a-z]{1,8}$/;
      const ok = t.length === 5 && nm.test(t[0]) && nm.test(t[1]) && (t[2] === '0' || t[2] === '1') &&
        /^\d+$/.test(t[3]) && /^\d+$/.test(t[4]) && +t[3] >= 2 && +t[3] <= 9999 && +t[4] <= 9999;
      return { ok, subject: t[0] || '?', issuer: t[1] || '', ca: t[2] === '1' ? 1 : 0, n: ok ? +t[3] : 0, sig: ok ? +t[4] : 0 };
    });
  }
  A.add({
    id: 'cert-chain', name: 'Certificate chain validation (toy signatures)', domain: 'sec', skill: 'sec.pki', view: 'tree', family: 'Trust and PKI',
    summary: 'A certificate chain links a site\'s certificate to a root you already trust. Each certificate names its issuer and carries a signature made with the issuer\'s private key. To validate, check that the names link up, that every issuer is allowed to sign (a CA), that each signature opens to the digest of the certificate, and that the chain ends at the trusted root. The keys here are tiny toy RSA keys, so you can follow every number. The "digest" here is the sum of the character codes, not a cryptographic hash, so it is trivially forgeable. Real certificates use a real hash and a padded signature scheme.',
    complexity: [['Time', 'O(chain length) signature checks'], ['Extra space', 'O(1) per certificate'], ['Key property', 'every link must pass; the first failure rejects the chain']],
    code: ['read the chain: leaf first, trust anchor (root) last; a malformed entry rejects', 'for each certificate c, from the leaf up:', '  if c is not last: its issuer must be the name of the next certificate', '  if c is not last: the next certificate must be a CA (ca = 1)', '  if c is last: it must be the trusted root (root, n = 3233, issued by itself)', '  open c\'s signature with the issuer\'s n and e = 17; it must equal digest(c) mod n', 'done: valid when every check passed'],
    inputs: [
      { key: 'chain', label: 'Certificates, leaf first (name issuer ca n sig; ...)', type: 'text', default: CH.ok, max: 160 },
    ],
    presets: [
      { label: 'Tampered leaf signature', values: { chain: CH.tampered } },
      { label: 'Intermediate is not a CA', values: { chain: CH.notca } },
      { label: 'Self-signed stranger', values: { chain: 'leaf leaf 1 3127 2712' } },
    ],
    run({ chain }) {
      const C = parseCerts(chain), last = C.length - 1, frames = [];
      const nodes = () => C.map((c, i) => ({ id: 'c' + i, label: c.subject, children: i > 0 ? ['c' + (i - 1)] : [], note: !c.ok ? 'malformed' : c.ca ? 'CA' : 'end entity' }));
      const snap = (line, note, hl, vars) => frames.push({ line, note, root: last >= 0 ? 'c' + last : null, nodes: nodes(), hl: hl || {}, vars });
      const reject = (i, reason, line, msg) => {
        snap(line, msg, { ['c' + i]: 'miss' }, undefined);
        snap(6, `Rejected at certificate ${i}: ${reason}.`, {}, undefined);
        return { frames, result: { valid: false, failed_at: i, reason } };
      };
      if (C.length === 0) {
        snap(0, 'The chain is empty, so nothing can be trusted. Reject.', {}, undefined);
        return { frames, result: { valid: false, failed_at: null, reason: 'empty' } };
      }
      snap(0, 'Read the chain: the leaf (the site) first, the trust anchor (root) last.', {}, undefined);
      const bad = C.findIndex((c) => !c.ok);
      if (bad >= 0) return reject(bad, 'malformed', 0, `Certificate ${bad} is malformed: it needs a name, an issuer, ca 0 or 1, a modulus and a signature.`);
      for (let i = 0; i <= last; i++) {
        const c = C[i], id = 'c' + i, next = i < last ? C[i + 1] : null;
        if (next) {
          if (c.issuer !== next.subject) {
            snap(2, `Certificate ${i} says its issuer is "${c.issuer}", but the next certificate is "${next.subject}".`, { [id]: 'compare' }, undefined);
            return reject(i, 'name', 2, 'The names do not link, so the chain is broken.');
          }
          snap(2, `The issuer name "${c.issuer}" matches the next certificate.`, { [id]: 'compare' }, undefined);
          if (next.ca !== 1) {
            snap(3, `"${next.subject}" signs certificates, so its ca flag must be 1. It is ${next.ca}.`, { [id]: 'compare' }, undefined);
            return reject(i, 'not-ca', 3, 'The issuer is not allowed to sign, so the chain is rejected.');
          }
          snap(3, `"${next.subject}" is a CA (ca = 1), so it may sign.`, { [id]: 'compare' }, undefined);
        } else {
          const trusted = c.subject === 'root' && c.n === TRUST_N && c.issuer === c.subject;
          snap(4, `The trust anchor must be named root, have modulus ${TRUST_N}, and be issued by itself. Here: ${c.subject}, ${c.n}, issued by ${c.issuer}.`, { [id]: trusted ? 'compare' : 'miss' }, undefined);
          if (!trusted) return reject(i, 'untrusted', 4, 'The last certificate is not the trusted root.');
        }
        const signerN = next ? next.n : c.n;
        const tbs = tbsOf(c);
        const dg = digestOf(tbs, signerN), rec = modpow(c.sig, CE, signerN);
        const note = `Digest of "${tbs}" mod ${signerN} = ${dg}. Opening the signature (sig^17 mod ${signerN}) gives ${rec}.`;
        if (rec !== dg) {
          snap(5, `${note} They differ, so the signature is damaged or forged.`, { [id]: 'miss' }, { digest: dg, opened: rec });
          return reject(i, 'signature', 5, 'The signature does not verify.');
        }
        snap(5, `${note} They match, so certificate ${i} is genuine.`, { [id]: 'done' }, { digest: dg, opened: rec });
      }
      const all = {};
      C.forEach((_, i) => { all['c' + i] = 'done'; });
      snap(6, 'Every check passed: the chain leads to the trusted root.', all, undefined);
      return { frames, result: { valid: true, failed_at: null, reason: null } };
    },
    gen(r) { return { chain: pick(r, [CH.ok, CH.tampered, CH.notca, CH.name, CH.rootonly]) }; },
    tests: [
      { input: { chain: CH.ok }, expect: { valid: true, failed_at: null, reason: null } },
      { input: { chain: CH.tampered }, expect: { valid: false, failed_at: 0, reason: 'signature' } },
      { input: { chain: CH.name }, expect: { valid: false, failed_at: 0, reason: 'name' } },
      { input: { chain: CH.notca }, expect: { valid: false, failed_at: 0, reason: 'not-ca' } },
      { input: { chain: 'leaf leaf 1 3127 2712' }, expect: { valid: false, failed_at: 0, reason: 'untrusted' } },
      { input: { chain: CH.rootonly }, expect: { valid: true, failed_at: null, reason: null } },
      { input: { chain: '' }, expect: { valid: false, failed_at: null, reason: 'empty' } },
      { input: { chain: 'leaf mid 0 3127; root root 1 3233 1003' }, expect: { valid: false, failed_at: 0, reason: 'malformed' } },
    ],
  });

  /* ---------- 6. sql-injection-parse: string-built SQL versus parameters ---------- */
  const SQL_KW = new Set(['SELECT', 'FROM', 'WHERE', 'OR']);
  function lexSql(src) {
    const toks = [];
    let i = 0;
    while (i < src.length) {
      const ch = src[i];
      if (ch === ' ') { i++; continue; }
      if (ch === "'") {
        const j = src.indexOf("'", i + 1);
        if (j < 0) return { toks, error: 'unterminated string' };
        toks.push({ kind: 'STR', text: src.slice(i + 1, j) });
        i = j + 1;
        continue;
      }
      if (ch === '=') { toks.push({ kind: 'OP', text: '=' }); i++; continue; }
      if (/[A-Za-z_]/.test(ch)) {
        let j = i;
        while (j < src.length && /[A-Za-z0-9_]/.test(src[j])) j++;
        const w = src.slice(i, j);
        toks.push({ kind: SQL_KW.has(w) ? 'KW' : 'ID', text: w });
        i = j;
        continue;
      }
      return { toks, error: 'unexpected character' };
    }
    return { toks, error: null };
  }
  function parseSql(toks) {
    const info = [], conds = [];
    let p = 0;
    const fail = (m) => { throw new Error(m); };
    const need = (kind, text, line, role) => {
      if (p >= toks.length) fail('unexpected end');
      const t = toks[p];
      if (t.kind !== kind || (text && t.text !== text)) fail('unexpected token');
      info[p] = { line, role: role(t) };
      p++;
      return t;
    };
    const operand = () => {
      if (p >= toks.length) fail('unexpected end');
      const t = toks[p];
      if (t.kind === 'ID') { info[p] = { line: 3, role: `${t.text} is a name: a column on one side of a comparison.` }; p++; return t.text; }
      if (t.kind === 'STR') { info[p] = { line: 3, role: `'${t.text}' is a quoted string: a literal value.` }; p++; return "'" + t.text + "'"; }
      return fail('unexpected token');
    };
    const cond = () => {
      const l = operand();
      need('OP', '=', 3, () => '= compares the two sides.');
      const r = operand();
      conds.push(['=', l, r]);
    };
    try {
      need('KW', 'SELECT', 2, () => 'SELECT starts the query.');
      need('ID', null, 2, (t) => `${t.text} is the column to return.`);
      need('KW', 'FROM', 2, () => 'FROM says a table name comes next.');
      need('ID', null, 2, (t) => `${t.text} is the table.`);
      need('KW', 'WHERE', 2, () => 'WHERE starts the filter: rows matching the condition are returned.');
      cond();
      while (p < toks.length && toks[p].kind === 'KW' && toks[p].text === 'OR') {
        need('KW', 'OR', 2, () => 'OR adds another condition: a row matches when either side is true.');
        cond();
      }
      if (p < toks.length) fail('unexpected token');
    } catch (e) {
      return { info, tree: null, error: e.message };
    }
    return { info, tree: conds.length === 1 ? conds[0] : ['OR'].concat(conds), error: null };
  }
  A.add({
    id: 'sql-injection-parse', name: 'How string-built SQL changes meaning (and how parameters stop it)', domain: 'sec', skill: 'sec.appsec', view: 'table', family: 'Application security',
    summary: 'This lab shows why SQL built by gluing text together is dangerous, and why parameters fix it. A tiny tokenizer and parser read the finished query text. When the typed text contains a quote, the quote ends the string early and the rest of the text becomes SQL, so the WHERE clause can change shape. With a parameter, the query text stays fixed and the value is sent separately, so the value remains data and is never read as SQL. The lexer and parser here are a teaching model, not a real SQL grammar.',
    complexity: [['Time', 'O(query length)'], ['Extra space', 'O(tokens)'], ['Key property', 'a parameter is one literal value; its quotes stay data']],
    code: ['glue: query = fixed text + typed text + closing quote', 'lex: read the query left to right into tokens (a quote opens a string, the next quote closes it)', 'parse: SELECT name FROM name WHERE cond (OR cond)*', 'cond = operand "=" operand, where an operand is a name or a quoted string', 'tree: the conditions, joined by OR', 'parameter path: the query stays fixed; the value is bound as one literal'],
    inputs: [
      { key: 'text', label: 'Text typed into the name box', type: 'text', default: 'bob', max: 30 },
    ],
    presets: [
      { label: 'Plain name', values: { text: 'ann lee' } },
      { label: 'Injected OR', values: { text: "x' OR '1'='1" } },
      { label: 'Stray quote', values: { text: "x'" } },
    ],
    run({ text }) {
      const query = "SELECT id FROM users WHERE name = '" + text + "'";
      const frames = [];
      const lexed = lexSql(query);
      const toks = lexed.toks;
      const parsed = lexed.error ? null : parseSql(toks);
      const cols = ['#', 'Kind', 'Text', 'Role in the parse'];
      const tokRows = (n, roles) => toks.slice(0, n).map((t, j) => [j + 1, t.kind, t.text, roles && roles[j] ? roles[j] : '']);
      frames.push({
        line: 0, note: 'The program glues your text between two fixed pieces. Your text is now part of the SQL command.',
        cols: ['Piece', 'Who wrote it'], rows: [['SELECT id FROM users WHERE name = \'', 'the program'], [text || '(empty)', 'you'], ["'", 'the program']],
        hl: { '1,0': 'active' },
      });
      toks.forEach((t, j) => {
        const note = t.kind === 'KW' ? `${t.text} is a keyword.` : t.kind === 'ID' ? `${t.text} is a name.` : t.kind === 'STR' ? `'${t.text}' is one quoted string.` : '= is an operator.';
        frames.push({ line: 1, note, cols: cols.slice(), rows: tokRows(j + 1), hl: rowHl(j, 'active', 4) });
      });
      if (lexed.error) {
        frames.push({ line: 1, note: `Lexing stops: ${lexed.error}. The quote opened here never closes, or a character is not allowed.`, cols: cols.slice(), rows: tokRows(toks.length), hl: {} });
      } else {
        const roles = parsed.info.map((x) => (x ? x.role : ''));
        parsed.info.forEach((x, j) => {
          if (!x) return;
          frames.push({ line: x.line, note: x.role, cols: cols.slice(), rows: tokRows(toks.length, roles.slice(0, j + 1)), hl: rowHl(j, 'compare', 4) });
        });
        if (parsed.error) {
          frames.push({ line: 3, note: `Parsing stops: ${parsed.error}. The query no longer has the shape the program expects.`, cols: cols.slice(), rows: tokRows(toks.length, roles), hl: {} });
        } else {
          const multi = parsed.tree[0] === 'OR';
          frames.push({
            line: 4, note: multi ? 'The WHERE clause became an OR of several comparisons, so it no longer means "name equals the typed text".' : 'The WHERE clause is one comparison, the way the program meant it.',
            cols: cols.slice(), rows: tokRows(toks.length, roles), hl: {}, vars: { tree: parsed.tree },
          });
        }
      }
      frames.push({
        line: 5, note: 'With a parameter the text never becomes SQL. It is stored as one value, and its quotes stay part of that value.',
        cols: ['Part', 'What it is'], rows: [['query text', 'SELECT id FROM users WHERE name = ?'], ['placeholder ?', 'holds one value, sent separately'], ['bound value', text || '(empty)']],
        hl: { '2,0': 'done' }, vars: { tree: ['=', 'name', '?'] },
      });
      const tokens = lexed.error ? null : toks.length;
      const tree = parsed && !parsed.error ? parsed.tree : null;
      const error = lexed.error || (parsed ? parsed.error : null);
      return { frames, result: { concat: { query, tokens, tree, error }, param: { tree: ['=', 'name', '?'], bound: text } } };
    },
    gen(r) {
      const alphabet = "ab' 1=-";
      const n = Math.floor(r() * 7);
      let s = '';
      for (let i = 0; i < n; i++) s += alphabet[Math.floor(r() * alphabet.length)];
      return { text: s };
    },
    tests: [
      { input: { text: 'bob' }, expect: { concat: { query: "SELECT id FROM users WHERE name = 'bob'", tokens: 8, tree: ['=', 'name', "'bob'"], error: null }, param: { tree: ['=', 'name', '?'], bound: 'bob' } } },
      { input: { text: "x' OR '1'='1" }, expect: { concat: { query: "SELECT id FROM users WHERE name = 'x' OR '1'='1'", tokens: 12, tree: ['OR', ['=', 'name', "'x'"], ['=', "'1'", "'1'"]], error: null }, param: { tree: ['=', 'name', '?'], bound: "x' OR '1'='1" } } },
      { input: { text: "x'" }, expect: { concat: { query: "SELECT id FROM users WHERE name = 'x''", tokens: null, tree: null, error: 'unterminated string' }, param: { tree: ['=', 'name', '?'], bound: "x'" } } },
      { input: { text: '' }, expect: { concat: { query: "SELECT id FROM users WHERE name = ''", tokens: 8, tree: ['=', 'name', "''"], error: null }, param: { tree: ['=', 'name', '?'], bound: '' } } },
      { input: { text: "x' - '1" }, expect: { concat: { query: "SELECT id FROM users WHERE name = 'x' - '1'", tokens: null, tree: null, error: 'unexpected character' }, param: { tree: ['=', 'name', '?'], bound: "x' - '1" } } },
      { input: { text: "x' AND '1'='1" }, expect: { concat: { query: "SELECT id FROM users WHERE name = 'x' AND '1'='1'", tokens: 12, tree: null, error: 'unexpected token' }, param: { tree: ['=', 'name', '?'], bound: "x' AND '1'='1" } } },
    ],
  });

  /* ---------- 7. risk-matrix: likelihood times impact ---------- */
  const band = (s) => (s <= 4 ? 'Low' : s <= 9 ? 'Medium' : s <= 15 ? 'High' : 'Critical');
  function parseRisks(text) {
    return splitItems(text).map((s) => {
      const t = s.split(/\s+/);
      const L = Number(t[1]), I = Number(t[2]);
      if (!t[0] || !Number.isInteger(L) || !Number.isInteger(I) || L < 1 || L > 5 || I < 1 || I > 5) {
        throw new Error('Each risk needs a name, then likelihood and impact as whole numbers from 1 to 5.');
      }
      return { name: t[0], L, I };
    });
  }
  A.add({
    id: 'risk-matrix', name: 'Risk scoring (likelihood × impact)', domain: 'sec', skill: 'sec.governance', view: 'table', family: 'Governance and risk',
    summary: 'Risk scoring turns a worry into a number you can rank. Likelihood (how often it might happen, 1 to 5) times impact (how bad it would be, 1 to 5) gives a score from 1 to 25. The score falls into a band (Low, Medium, High or Critical) that says how urgently to act. The grid shows where each risk lands, and the ranked list puts the biggest risks first. The method is simple on purpose: it starts a discussion and does not measure anything exactly. The bands are a teaching choice, not a standard.',
    complexity: [['Time', 'O(n log n) to rank n risks'], ['Extra space', 'O(n)'], ['Key property', 'score = likelihood × impact; bands are fixed ranges']],
    code: ['build the grid: rows are likelihood 5 to 1, columns are impact 1 to 5', 'for each risk (name, likelihood L, impact I):', '  score = L × I', '  band: 1 to 4 Low, 5 to 9 Medium, 10 to 15 High, 16 to 25 Critical', 'sort by score, highest first; ties by name A to Z (then input order)', 'done: scores, bands and the ranked names'],
    inputs: [
      { key: 'risks', label: 'Risks (name likelihood impact; ...)', type: 'text', default: 'phish 4 5; ddos 2 4; laptop 3 1', max: 120 },
    ],
    presets: [
      { label: 'Band boundaries', values: { risks: 'a 1 4; b 1 5; c 3 5; d 4 4' } },
      { label: 'Tied scores', values: { risks: 'beta 2 3; alpha 3 2; gamma 1 1' } },
    ],
    run({ risks }) {
      const R = parseRisks(risks), frames = [];
      const IMP = ['I1', 'I2', 'I3', 'I4', 'I5'], ROWS = ['L5', 'L4', 'L3', 'L2', 'L1'];
      const grid = [5, 4, 3, 2, 1].map((L) => [1, 2, 3, 4, 5].map((I) => String(L * I)));
      const cell = (x) => (5 - x.L) + ',' + (x.I - 1);
      let done = [];
      const snap = (line, note, hl) => frames.push({
        line, note, cols: IMP.slice(), rows: grid.map((r) => r.slice()), rowLabels: ROWS.slice(), corner: 'likelihood / impact',
        hl: hl || {}, also: [{ view: 'table', title: 'Risks read so far', cols: ['Name', 'Likelihood', 'Impact', 'Score', 'Band'], rows: done.map((d) => d.slice()), hl: {} }],
      });
      snap(0, 'Start with the grid. Each cell shows likelihood times impact.', {});
      R.forEach((x) => {
        const sc = x.L * x.I, b = band(sc);
        snap(1, `Read ${x.name}: likelihood ${x.L}, impact ${x.I}.`, { [cell(x)]: 'active' });
        snap(2, `Score = ${x.L} × ${x.I} = ${sc}. Its cell is highlighted.`, { [cell(x)]: 'active' });
        done = done.concat([[x.name, String(x.L), String(x.I), String(sc), b]]);
        snap(3, `${sc} falls in the ${b} band.`, { [cell(x)]: 'hit' });
      });
      const order = R.map((x, k) => ({ x, k, sc: x.L * x.I })).sort((a, b) => b.sc - a.sc ||
        (a.x.name < b.x.name ? -1 : a.x.name > b.x.name ? 1 : a.k - b.k));
      done = order.map((o) => [o.x.name, String(o.x.L), String(o.x.I), String(o.sc), band(o.sc)]);
      snap(4, 'Sort: highest score first. Equal scores go by name, A to Z.', {});
      snap(5, R.length ? `Done: ${R.length} risks ranked.` : 'No risks to rank.', {});
      return { frames, result: { scores: R.map((x) => x.L * x.I), bands: R.map((x) => band(x.L * x.I)), ranked: order.map((o) => o.x.name) } };
    },
    gen(r) {
      const names = ['app', 'db', 'web', 'vpn', 'mail'];
      const k = Math.floor(r() * 5), parts = [];
      for (let i = 0; i < k; i++) parts.push(`${names[i]} ${1 + Math.floor(r() * 5)} ${1 + Math.floor(r() * 5)}`);
      return { risks: parts.join('; ') };
    },
    tests: [
      { input: { risks: 'phish 4 5; ddos 2 4; laptop 3 1' }, expect: { scores: [20, 8, 3], bands: ['Critical', 'Medium', 'Low'], ranked: ['phish', 'ddos', 'laptop'] } },
      { input: { risks: '' }, expect: { scores: [], bands: [], ranked: [] } },
      { input: { risks: 'beta 2 3; alpha 3 2; gamma 1 1' }, expect: { scores: [6, 6, 1], bands: ['Medium', 'Medium', 'Low'], ranked: ['alpha', 'beta', 'gamma'] } },
      { input: { risks: 'a 1 4; b 1 5; c 3 5; d 4 4' }, expect: { scores: [4, 5, 15, 16], bands: ['Low', 'Medium', 'High', 'Critical'], ranked: ['d', 'c', 'b', 'a'] } },
    ],
  });

  /* ---------- 8. password-entropy: pool size and brute-force effort ---------- */
  const POOL_SIZES = [26, 26, 10, 32];
  const CLASS_NAMES = ['lower', 'upper', 'digit', 'symbol'];
  function classesOf(pw) {
    const f = [false, false, false, false];
    for (let i = 0; i < pw.length; i++) {
      const ch = pw[i];
      if (/[a-z]/.test(ch)) f[0] = true;
      else if (/[A-Z]/.test(ch)) f[1] = true;
      else if (/[0-9]/.test(ch)) f[2] = true;
      else f[3] = true;
    }
    return f;
  }
  const poolOf = (f) => f.reduce((s, on, i) => s + (on ? POOL_SIZES[i] : 0), 0);
  A.add({
    id: 'password-entropy', name: 'Password entropy and brute-force time', domain: 'sec', skill: 'sec.principles', view: 'table', family: 'Authentication',
    summary: 'Password entropy estimates how hard a password is to guess. If a password is picked at random from a pool of N possible symbols and has length L, its entropy is L × log2(N) bits. The pool grows with each character class used: lower case (26), upper case (26), digits (10) and symbols (32). Each extra bit doubles the attacker\'s work, and on average the attacker tries about half the space, so the guess count is about 2 to the power of (bits − 1). This is a model for random passwords; a word a person chose is weaker than its count suggests. The 28 and 60 bit bands are teaching choices, not standards.',
    complexity: [['Time per password', 'O(length)'], ['Extra space', 'O(1)'], ['Key property', 'bits = length × log2(pool); each class adds to the pool once']],
    code: ['for each password:', '  pool = sum of the sizes of the classes it uses (lower 26, upper 26, digit 10, symbol 32)', '  bits = length × log2(pool)', '  guess bits = bits − 1 (the average attacker tries half the space)', '  rating: under 28 weak, under 60 fair, otherwise strong', 'done: one row per password'],
    inputs: [
      { key: 'passwords', label: 'Passwords to score (separated by spaces)', type: 'text', default: 'password Tr0ub4 correcthorse', max: 100 },
    ],
    presets: [
      { label: 'Passphrase with symbols', values: { passwords: 'correct-horse-battery' } },
      { label: 'Mixed case and symbol', values: { passwords: 'Abc!' } },
    ],
    run({ passwords }) {
      const W = String(passwords).split(/\s+/).filter(Boolean);
      const cols = ['Password', 'Classes', 'Pool', 'Bits', 'Guess bits', 'Rating'];
      const st = W.map((w) => [w, '', '', '', '', '']);
      const frames = [], result = [];
      const snap = (line, note, hl) => frames.push({ line, note, cols: cols.slice(), rows: st.map((r) => r.slice()), hl: hl || {} });
      snap(0, W.length ? 'Score each password on its own. The pool is the number of symbols it could have been drawn from.' : 'No passwords to score.', {});
      W.forEach((w, i) => {
        const f = classesOf(w), pool = poolOf(f), len = w.length, bits = len * Math.log2(pool);
        const classes = CLASS_NAMES.filter((_, k) => f[k]).join('+');
        st[i][1] = classes; st[i][2] = String(pool);
        snap(1, `Scan "${w}": it uses ${classes}, so the pool has ${pool} possible characters.`, rowHl(i, 'active', 6));
        st[i][3] = String(r2(bits));
        snap(2, `Bits = length × log2(pool) = ${len} × log2(${pool}) = ${r2(bits)}.`, rowHl(i, 'compare', 6));
        st[i][4] = String(r2(bits - 1));
        snap(3, `Guess bits = bits − 1 = ${r2(bits - 1)}: on average the attacker tries about half the space, which is about 2 to the power of ${r2(bits - 1)} guesses.`, rowHl(i, 'compare', 6));
        const rating = bits < 28 ? 'weak' : bits < 60 ? 'fair' : 'strong';
        st[i][5] = rating;
        snap(4, `${r2(bits)} bits is ${rating}.`, rowHl(i, 'done', 6));
        result.push({ pool, bits: r2(bits), guessBits: r2(bits - 1), rating });
      });
      snap(5, 'Done: one row per password.', {});
      return { frames, result };
    },
    gen(r) {
      const alphabet = 'abcdefXYZ0123!#$%';
      const k = Math.floor(r() * 4), parts = [];
      for (let i = 0; i < k; i++) {
        const len = 1 + Math.floor(r() * 10);
        let w = '';
        for (let j = 0; j < len; j++) w += alphabet[Math.floor(r() * alphabet.length)];
        parts.push(w);
      }
      return { passwords: parts.join(' ') };
    },
    tests: [
      { input: { passwords: 'password Tr0ub4 correcthorse' }, expect: [{ pool: 26, bits: 37.6, guessBits: 36.6, rating: 'fair' }, { pool: 62, bits: 35.73, guessBits: 34.73, rating: 'fair' }, { pool: 26, bits: 56.41, guessBits: 55.41, rating: 'fair' }] },
      { input: { passwords: '' }, expect: [] },
      { input: { passwords: 'Abc!' }, expect: [{ pool: 84, bits: 25.57, guessBits: 24.57, rating: 'weak' }] },
      { input: { passwords: 'a' }, expect: [{ pool: 26, bits: 4.7, guessBits: 3.7, rating: 'weak' }] },
    ],
  });

  /* ---------- 9. log-timeline: sort log lines, find failed-login bursts ---------- */
  function parseLog(text) {
    return splitItems(text).map((s, k) => {
      const t = s.split(/\s+/);
      const m = /^(\d\d):(\d\d)$/.exec(t[0] || '');
      if (!m || +m[1] > 23 || +m[2] > 59 || !t[1] || !t[2]) {
        throw new Error('Each line needs HH:MM, an event and an actor, for example 09:02 login-fail ana.');
      }
      return { time: t[0], ev: t[1], who: t[2], m: +m[1] * 60 + +m[2], k };
    });
  }
  A.add({
    id: 'log-timeline', name: 'Building an incident timeline from logs', domain: 'sec', skill: 'sec.forensics', view: 'table', family: 'Forensics',
    summary: 'Investigators rebuild what happened from log lines by sorting them by time, then scanning for patterns. This lab sorts events by minute, keeping the written order for equal times, and then slides a window of three failed logins along each account\'s history. Three failures within five minutes raise an alert. The rule is simple, and it catches many password-guessing bursts, though a careful attacker can spread attempts out to avoid it. Real monitoring combines several rules and more context.',
    complexity: [['Time', 'O(n log n) to sort; O(n) per account to scan'], ['Extra space', 'O(n)'], ['Key property', 'stable sort by minute; alert when 3 failures span ≤ 5 minutes']],
    code: ['read each line as time, event and actor', 'sort by time; equal times keep the written order', 'for each actor, in alphabetical order:', '  slide a window of 3 login-fail events along that actor\'s failures', '  if the window spans 5 minutes or less: alert for this actor', 'done: the timeline and the alerts'],
    inputs: [
      { key: 'logs', label: 'Log lines (HH:MM event actor; ...)', type: 'text', default: '09:02 login-fail ana; 09:03 login-fail ana; 09:04 login-fail ana; 09:20 login-ok ana; 08:59 login-fail bo; 09:01 login-fail bo; 09:30 login-fail bo', max: 240 },
    ],
    presets: [
      { label: 'Spread out (no alert)', values: { logs: '09:00 login-fail ana; 09:10 login-fail ana; 09:20 login-fail ana' } },
      { label: 'Two accounts', values: { logs: '10:00 login-fail cy; 10:02 login-fail cy; 10:05 login-fail cy; 10:00 login-fail dee; 10:02 login-fail dee; 10:06 login-fail dee' } },
    ],
    run({ logs }) {
      const E = parseLog(logs), frames = [];
      const sorted = E.slice().sort((a, b) => a.m - b.m || a.k - b.k);
      const cols = ['Time', 'Event', 'Actor'];
      const snap = (line, note, list, hl) => frames.push({ line, note, cols: cols.slice(), rows: list.map((e) => [e.time, e.ev, e.who]), hl: hl || {} });
      snap(0, 'Read each line as a time, an event and an actor.', E, {});
      snap(1, 'Sort by time. Lines with the same time keep the order they were written.', sorted, {});
      const actors = Array.from(new Set(E.map((e) => e.who))).sort();
      const alerts = [];
      actors.forEach((a) => {
        const fails = sorted.filter((e) => e.who === a && e.ev === 'login-fail');
        const pos = (e) => sorted.indexOf(e);
        snap(2, `Check ${a}'s failed logins. A burst is three failures within five minutes.`, sorted, hlRows(fails.map(pos), 'compare'));
        if (fails.length < 3) {
          snap(3, `${a} has fewer than three failures, so no burst is possible.`, sorted, {});
          return;
        }
        let hit = false;
        for (let i = 0; i + 2 < fails.length && !hit; i++) {
          const span = fails[i + 2].m - fails[i].m;
          const idx = [pos(fails[i]), pos(fails[i + 1]), pos(fails[i + 2])];
          const trio = `${fails[i].time}, ${fails[i + 1].time}, ${fails[i + 2].time}`;
          if (span <= 5) {
            hit = true;
            snap(3, `${trio}: the three span ${span} minutes, which is within five. Alert.`, sorted, hlRows(idx, 'miss'));
          } else {
            snap(3, `${trio}: the three span ${span} minutes, more than five. Slide the window on.`, sorted, hlRows(idx, 'compare'));
          }
        }
        if (hit) { alerts.push(a); snap(4, `Alert raised for ${a}.`, sorted, {}); }
      });
      snap(5, `Done: ${alerts.length ? 'alerts for ' + alerts.join(', ') : 'no alerts'}.`, sorted, {});
      return { frames, result: { timeline: sorted.map((e) => `${e.time} ${e.ev} ${e.who}`), alerts } };
    },
    gen(r) {
      const k = Math.floor(r() * 7), parts = [];
      for (let i = 0; i < k; i++) {
        const m = 480 + Math.floor(r() * 90);
        const time = (Math.floor(m / 60) < 10 ? '0' : '') + Math.floor(m / 60) + ':' + (m % 60 < 10 ? '0' : '') + (m % 60);
        parts.push(`${time} ${pick(r, ['login-fail', 'login-fail', 'login-ok', 'file-read'])} ${pick(r, ['ana', 'bo', 'cy'])}`);
      }
      return { logs: parts.join('; ') };
    },
    tests: [
      { input: { logs: '09:02 login-fail ana; 09:03 login-fail ana; 09:04 login-fail ana; 09:20 login-ok ana; 08:59 login-fail bo; 09:01 login-fail bo; 09:30 login-fail bo' }, expect: { timeline: ['08:59 login-fail bo', '09:01 login-fail bo', '09:02 login-fail ana', '09:03 login-fail ana', '09:04 login-fail ana', '09:20 login-ok ana', '09:30 login-fail bo'], alerts: ['ana'] } },
      { input: { logs: '' }, expect: { timeline: [], alerts: [] } },
      { input: { logs: '10:00 login-fail cy; 10:02 login-fail cy; 10:05 login-fail cy; 10:00 login-fail dee; 10:02 login-fail dee; 10:06 login-fail dee' }, expect: { timeline: ['10:00 login-fail cy', '10:00 login-fail dee', '10:02 login-fail cy', '10:02 login-fail dee', '10:05 login-fail cy', '10:06 login-fail dee'], alerts: ['cy'] } },
      { input: { logs: '09:00 login-ok ed; 09:01 file-read ed' }, expect: { timeline: ['09:00 login-ok ed', '09:01 file-read ed'], alerts: [] } },
    ],
  });

  /* ---------- 10. rate-limit-lockout: login lockout with exponential back-off ---------- */
  function parseAttempts(text) {
    return splitItems(text).map((s) => {
      const t = s.split(/\s+/);
      if (!/^\d+$/.test(t[0] || '') || !t[1]) throw new Error('Each attempt needs a minute and a result, for example 3 fail.');
      return { t: +t[0], ok: t[1] === 'ok' };
    });
  }
  A.add({
    id: 'rate-limit-lockout', name: 'Login lockout with exponential back-off', domain: 'sec', skill: 'sec.access', view: 'table', family: 'Authentication',
    summary: 'A login lockout slows down password guessing without locking real users out for good. After three wrong passwords in a row, the account is locked for a short time. Each new lock lasts twice as long as the one before, which is exponential back-off. A correct password resets the failure count and the lock length. Attempts made during a lock are refused without checking the password. Lockouts can also be abused to lock real users out, so real systems add other limits, such as limits per address.',
    complexity: [['Time per attempt', 'O(1)'], ['Extra space', 'O(1)'], ['Key property', 'lock length doubles on each lock; success resets it']],
    code: ['start: failures in a row = 0, not locked, next lock = 1 minute', 'for each attempt at minute t:', '  if t is before the lock ends: outcome locked (counters unchanged)', '  else if the password is right: outcome ok; reset failures and lock length', '  else: failures += 1; at 3 failures, lock for the current length, double it, reset failures', 'done: the outcomes and the lock lengths applied'],
    inputs: [
      { key: 'attempts', label: 'Attempts (minute result; ...), result is ok or fail', type: 'text', default: '0 fail; 1 fail; 2 fail; 3 fail; 4 ok; 6 fail', max: 160 },
    ],
    presets: [
      { label: 'Brute-force burst', values: { attempts: '0 fail; 0 fail; 0 fail; 1 fail; 1 fail; 1 fail; 2 fail' } },
      { label: 'Locked, then a retry', values: { attempts: '0 fail; 0 fail; 0 fail; 0 ok; 1 ok; 2 fail; 3 ok' } },
    ],
    run({ attempts }) {
      const list = parseAttempts(attempts), frames = [], outcomes = [], locks = [];
      const cols = ['Minute', 'Attempt', 'Failures in a row', 'Locked until', 'Outcome'];
      const rows = [];
      let fails = 0, lockUntil = null, lockLen = 1;
      const snap = (line, note, hl) => frames.push({ line, note, cols: cols.slice(), rows: rows.map((r) => r.slice()), hl: hl || {} });
      snap(0, 'Start: no failures, not locked. The first lock will last 1 minute.', {});
      list.forEach((a) => {
        const idx = rows.length;
        const locked = lockUntil !== null && a.t < lockUntil;
        const result = a.ok ? 'ok' : 'fail';
        if (locked) {
          rows.push([String(a.t), result, String(fails), String(lockUntil), 'locked']);
          snap(2, `Minute ${a.t} is before ${lockUntil}, so the account is still locked. The password is not checked.`, rowHl(idx, 'miss', 5));
          outcomes.push('locked');
          return;
        }
        if (a.ok) {
          fails = 0; lockLen = 1;
          rows.push([String(a.t), result, '0', lockUntil === null ? '-' : String(lockUntil), 'ok']);
          snap(3, 'Right password. Failures reset to 0 and the next lock goes back to 1 minute.', rowHl(idx, 'done', 5));
          outcomes.push('ok');
          return;
        }
        fails += 1;
        rows.push([String(a.t), result, String(fails), lockUntil === null ? '-' : String(lockUntil), 'wrong']);
        snap(4, `Wrong password. Failures in a row: ${fails}.`, rowHl(idx, 'compare', 5));
        outcomes.push('wrong');
        if (fails === 3) {
          lockUntil = a.t + lockLen;
          locks.push(lockLen);
          rows[idx][3] = String(lockUntil);
          snap(4, `That is the third failure in a row, so the account locks until minute ${lockUntil}. The next lock will be ${lockLen * 2} minutes.`, rowHl(idx, 'miss', 5));
          lockLen *= 2;
          fails = 0;
        }
      });
      snap(5, list.length ? `Done: lock lengths applied: ${locks.join(', ') || 'none'}.` : 'No attempts to check.', {});
      return { frames, result: { outcomes, locks } };
    },
    gen(r) {
      const k = Math.floor(r() * 8), parts = [];
      let t = 0;
      for (let i = 0; i < k; i++) {
        t += Math.floor(r() * 3);
        parts.push(`${t} ${r() < 0.6 ? 'fail' : 'ok'}`);
      }
      return { attempts: parts.join('; ') };
    },
    tests: [
      { input: { attempts: '0 fail; 1 fail; 2 fail; 3 fail; 4 ok; 6 fail' }, expect: { outcomes: ['wrong', 'wrong', 'wrong', 'wrong', 'ok', 'wrong'], locks: [1] } },
      { input: { attempts: '0 fail; 0 fail; 0 fail; 0 ok; 1 ok; 2 fail; 3 ok' }, expect: { outcomes: ['wrong', 'wrong', 'wrong', 'locked', 'ok', 'wrong', 'ok'], locks: [1] } },
      { input: { attempts: '0 fail; 0 fail; 0 fail; 1 fail; 1 fail; 1 fail; 2 fail' }, expect: { outcomes: ['wrong', 'wrong', 'wrong', 'wrong', 'wrong', 'wrong', 'locked'], locks: [1, 2] } },
      { input: { attempts: '0 fail; 1 fail; 2 ok; 3 fail; 4 fail; 5 fail' }, expect: { outcomes: ['wrong', 'wrong', 'ok', 'wrong', 'wrong', 'wrong'], locks: [1] } },
      { input: { attempts: '' }, expect: { outcomes: [], locks: [] } },
    ],
  });

})();

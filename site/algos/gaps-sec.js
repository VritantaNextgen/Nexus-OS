/* Algorithm Lab, group gaps-sec: defensive security rules as step-through tables.
   Contract: docs/ALGO_BRIEF.md. Rules and conventions: docs/algo_specs/gaps-sec.md.
   The two toys (the 8-bit cipher and the keyed sum in the token check) are labelled as toys:
   they keep every number hand-checkable and are not secure. */
(function () {
  'use strict';
  const A = (typeof window !== 'undefined' ? window : globalThis).NXALGO;
  const { H } = A;

  const hex2 = (n) => n.toString(16).toUpperCase().padStart(2, '0');
  const pick = (r, arr) => arr[Math.floor(r() * arr.length)];
  const isAlnum = (c) => /^[A-Za-z0-9]$/.test(c);
  const show = (c) => (c === ' ' ? 'space' : c);
  const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

  /* ---------- 1. TLS 1.3 handshake walk-through ---------- */
  const TLS_GROUPS = ['x25519', 'secp256r1'];
  const PLAIN = 'none (plaintext)';
  const KEYS = 'handshake keys';
  A.add({
    id: 'tls-handshake',
    name: 'TLS 1.3 handshake walk-through',
    domain: 'sec', skill: 'sec.pki', view: 'table', family: 'Transport security',
    summary: 'A TLS 1.3 handshake sets up keys for one connection. The client sends a ClientHello with key shares: public values for the groups it expects the server to accept. The server picks a group it supports, replies with its own key share, and sends its certificate and a signature that proves it holds the matching private key. Both sides derive the same keys and confirm with a Finished message. When no key share fits, the server asks for a retry, which costs an extra round trip. The certificate and its signature are what stop a man in the middle from posing as the server: without them, the client would agree a key with whoever answered.',
    complexity: [['Round trips, no retry', '1 (client data can follow the client Finished)'], ['Round trips, with HelloRetryRequest', '2'], ['Protected by', 'handshake keys for the messages after ServerHello']],
    code: [
      'client: ClientHello with supported groups and one key share per chosen group',
      'server: pick the first group (in its own order) that it supports and that has a key share',
      'server: send ServerHello, EncryptedExtensions, Certificate, CertificateVerify, Finished',
      'no key share fits: if a listed group is supported, send HelloRetryRequest; client sends ClientHello #2',
      'no common group: send alert handshake_failure and stop',
      'client: check the certificate chain, the CertificateVerify signature and the server Finished',
      'certificate invalid: send alert bad_certificate and stop',
      'client: send Finished; the handshake is complete',
    ],
    inputs: [
      { key: 'client', label: 'Client key shares', type: 'choice', default: 'x25519', options: [['x25519', 'X25519 only'], ['secp256r1', 'P-256 (secp256r1) only'], ['both', 'X25519 and P-256']] },
      { key: 'server', label: 'Server supports', type: 'choice', default: 'x25519', options: [['x25519', 'X25519 only'], ['secp256r1', 'P-256 only'], ['both', 'X25519 and P-256'], ['none', 'neither (no common group)']] },
      { key: 'cert', label: 'Server certificate', type: 'choice', default: 'valid', options: [['valid', 'chain validates'], ['invalid', 'chain does not validate']] },
    ],
    presets: [
      { label: 'Retry: client sends X25519 only', values: { client: 'x25519', server: 'secp256r1', cert: 'valid' } },
      { label: 'Bad certificate after a full flight', values: { client: 'both', server: 'both', cert: 'invalid' } },
      { label: 'No common group', values: { client: 'both', server: 'none', cert: 'valid' } },
    ],
    run({ client, server, cert }) {
      const shares = client === 'both' ? TLS_GROUPS.slice() : [client];
      const supported = server === 'both' ? TLS_GROUPS.slice() : server === 'none' ? [] : [server];
      const cols = ['#', 'From', 'Message', 'Protected by'];
      const rows = [], frames = [], messages = [];
      const view = (hl) => ({ cols, rows: rows.map((r) => r.slice()), hl: hl || {} });
      const frame = (line, note, hl) => frames.push(Object.assign({ line, note }, view(hl)));
      const add = (from, msg, prot, line, note, kind) => {
        rows.push([rows.length + 1, from, msg, prot]);
        messages.push(msg);
        frame(line, note, { [`${rows.length - 1},2`]: kind || 'active' });
      };
      let group = null, rt = 1, outcome = 'complete', alert = null, sel = null;
      add('client', `ClientHello (key_share: ${shares.join(', ')})`, PLAIN, 0,
        `The client lists ${TLS_GROUPS.join(' and ')} as supported groups. It sends a key share (its public value) for ${shares.join(' and ')}.`);
      const match0 = TLS_GROUPS.find((g) => shares.includes(g) && supported.includes(g));
      let failed = false;
      if (match0) {
        sel = match0;
        frame(1, `The server goes through its own order (${TLS_GROUPS.join(', ')}) and takes the first group the client sent a key share for that it supports: ${sel}.`);
      } else {
        const cand = TLS_GROUPS.find((g) => supported.includes(g));
        if (!cand) {
          add('server', 'alert: handshake_failure (from server)', PLAIN, 4,
            'The server supports none of the groups the client listed, so it sends an alert and the handshake ends.', 'miss');
          failed = true; outcome = 'failed'; alert = 'handshake_failure';
        } else {
          rt = 2; sel = cand;
          frame(3, `No key share matches a group the server supports, but ${cand} is supported. The server cannot finish the key exchange yet, so it asks for a retry.`);
          add('server', `HelloRetryRequest (selects ${cand})`, PLAIN, 3,
            `The HelloRetryRequest names ${cand}. The client must send a new ClientHello with a key share for that group.`);
          add('client', `ClientHello #2 (key_share: ${cand})`, PLAIN, 0,
            `The client sends a second ClientHello with a key share only for ${cand}. This is the extra round trip.`);
        }
      }
      if (!failed) {
        group = sel;
        add('server', `ServerHello (${sel})`, PLAIN, 2,
          `The ServerHello carries the server's ${sel} key share. Both sides can now compute the same shared secret, so everything after this message is encrypted.`);
        add('server', 'EncryptedExtensions', KEYS, 2, 'EncryptedExtensions carries other server settings, such as the chosen application protocol, under the handshake keys.');
        add('server', 'Certificate', KEYS, 2, 'The server certificate chain, which binds the server name to a public key.');
        add('server', 'CertificateVerify', KEYS, 2, 'A signature over the handshake so far, made with the private key that matches the certificate.');
        add('server', 'Finished (server)', KEYS, 2, 'A MAC (a keyed checksum) over the handshake so far. It proves the server derived the same keys.');
        frame(5, cert === 'valid'
          ? 'The client checks the certificate chain, the CertificateVerify signature and the server Finished. All pass.'
          : 'The client checks the certificate chain. It does not validate, so the client will not continue.');
        if (cert === 'invalid') {
          add('client', 'alert: bad_certificate (from client)', KEYS, 6,
            'The client sends an alert and stops. No connection keys are confirmed.', 'miss');
          outcome = 'failed'; alert = 'bad_certificate';
        } else {
          add('client', 'Finished (client)', KEYS, 7,
            'The client sends its Finished. The handshake is complete, and application data may follow.', 'done');
        }
      }
      const rtText = plural(rt, 'round trip');
      frame(-1, outcome === 'complete'
        ? `Complete: ${rtText}, group ${group}.`
        : `Failed with alert ${alert} after ${rtText}.`);
      return { frames, result: { messages: messages.slice(), round_trips: rt, group, outcome, alert } };
    },
    gen(r) {
      return { client: pick(r, ['x25519', 'secp256r1', 'both']), server: pick(r, ['x25519', 'secp256r1', 'both', 'none']), cert: pick(r, ['valid', 'valid', 'invalid']) };
    },
    tests: [
      { input: { client: 'x25519', server: 'x25519', cert: 'valid' }, expect: { messages: ['ClientHello (key_share: x25519)', 'ServerHello (x25519)', 'EncryptedExtensions', 'Certificate', 'CertificateVerify', 'Finished (server)', 'Finished (client)'], round_trips: 1, group: 'x25519', outcome: 'complete', alert: null } },
      { input: { client: 'x25519', server: 'secp256r1', cert: 'valid' }, expect: { messages: ['ClientHello (key_share: x25519)', 'HelloRetryRequest (selects secp256r1)', 'ClientHello #2 (key_share: secp256r1)', 'ServerHello (secp256r1)', 'EncryptedExtensions', 'Certificate', 'CertificateVerify', 'Finished (server)', 'Finished (client)'], round_trips: 2, group: 'secp256r1', outcome: 'complete', alert: null } },
      { input: { client: 'both', server: 'none', cert: 'valid' }, expect: { messages: ['ClientHello (key_share: x25519, secp256r1)', 'alert: handshake_failure (from server)'], round_trips: 1, group: null, outcome: 'failed', alert: 'handshake_failure' } },
      { input: { client: 'both', server: 'both', cert: 'invalid' }, expect: { messages: ['ClientHello (key_share: x25519, secp256r1)', 'ServerHello (x25519)', 'EncryptedExtensions', 'Certificate', 'CertificateVerify', 'Finished (server)', 'alert: bad_certificate (from client)'], round_trips: 1, group: 'x25519', outcome: 'failed', alert: 'bad_certificate' } },
      { input: { client: 'secp256r1', server: 'both', cert: 'valid' }, expect: { messages: ['ClientHello (key_share: secp256r1)', 'ServerHello (secp256r1)', 'EncryptedExtensions', 'Certificate', 'CertificateVerify', 'Finished (server)', 'Finished (client)'], round_trips: 1, group: 'secp256r1', outcome: 'complete', alert: null } },
    ],
  });

  /* ---------- 2. STRIDE threats per data-flow element ---------- */
  const STRIDE_ORDER = ['S', 'T', 'R', 'I', 'D', 'E'];
  const STRIDE_BY_TYPE = {
    entity: ['S', 'R'],
    process: ['S', 'T', 'R', 'I', 'D', 'E'],
    store: ['T', 'R', 'I', 'D'],
    flow: ['T', 'I', 'D'],
  };
  const STRIDE_LINE = { entity: 1, process: 2, store: 3, flow: 4 };
  const STRIDE_NAME = { S: 'spoofing', T: 'tampering', R: 'repudiation', I: 'information disclosure', D: 'denial of service', E: 'elevation of privilege' };
  function parseElements(text) {
    const s = String(text == null ? '' : text).trim();
    if (!s) return [];
    return s.split(',').map((p) => {
      const m = /^\s*([A-Za-z0-9][A-Za-z0-9 ]{0,19})\s*:\s*(entity|process|store|flow)\s*$/.exec(p);
      if (!m) throw new Error('each element is written "name:type", with type entity, process, store or flow');
      return { name: m[1].trim(), type: m[2] };
    });
  }
  A.add({
    id: 'stride-threat-model',
    name: 'STRIDE threats per data-flow element',
    domain: 'sec', skill: 'sec.governance', view: 'table', family: 'Threat modelling',
    summary: 'STRIDE is a checklist of six threat types: Spoofing, Tampering, Repudiation, Information disclosure, Denial of service and Elevation of privilege. Each element of a data-flow diagram gets only the threats that can really hit that kind of element. A process can suffer all six, a data store cannot be spoofed or elevated, and a data flow is exposed to tampering, disclosure and denial of service. Use the table to list what to test before you design the controls. STRIDE is a brainstorming checklist, not a full risk analysis.',
    complexity: [['Time', 'O(n) for n elements'], ['Extra space', 'O(n) for the table'], ['Basis', 'the standard STRIDE-per-element table']],
    code: [
      'for each element "name:type", in list order:',
      '  entity: threats S and R',
      '  process: threats S, T, R, I, D, E',
      '  store: threats T, R, I, D',
      '  flow: threats T, I, D',
      '  write one row, with an x under each threat that applies',
      'done: one row per element, threats in S-T-R-I-D-E order',
    ],
    inputs: [{ key: 'elements', label: 'Elements as name:type, comma separated', type: 'text', default: 'Browser:entity, Web API:process, Users DB:store, Login request:flow', max: 120 }],
    presets: [
      { label: 'Crossing a trust boundary', values: { elements: 'Admin:entity, Admin session:flow, Admin API:process' } },
      { label: 'Empty list', values: { elements: '' } },
    ],
    run({ elements }) {
      const els = parseElements(elements), frames = [], rows = [];
      const cols = ['Element', 'Type', 'S', 'T', 'R', 'I', 'D', 'E'];
      const view = (hl) => ({ cols, rows: rows.map((r) => r.slice()), hl: hl || {} });
      frames.push(Object.assign({ line: 0, note: `Read ${plural(els.length, 'element')} from the list. Each one is checked against the threat table for its type. The letters S, T, R, I, D and E stand for the six threats.` }, view()));
      for (const e of els) {
        const th = STRIDE_BY_TYPE[e.type];
        frames.push(Object.assign({ line: STRIDE_LINE[e.type], note: `${e.name} is ${e.type === 'entity' ? 'an' : 'a'} ${e.type}, so its threats are ${th.map((l) => STRIDE_NAME[l]).join(', ')}.` }, view()));
        const r = rows.length;
        rows.push([e.name, e.type, ...STRIDE_ORDER.map((l) => (th.includes(l) ? 'x' : ''))]);
        const hl = {};
        STRIDE_ORDER.forEach((l, j) => { if (th.includes(l)) hl[`${r},${2 + j}`] = 'hit'; });
        frames.push(Object.assign({ line: 5, note: `Write one row for ${e.name}, with an x under each threat that applies: ${th.join(', ')}.` }, view(hl)));
      }
      frames.push(Object.assign({ line: 6, note: `Done. ${plural(els.length, 'element')} checked, each with its applicable threats.` }, view()));
      return { frames, result: els.map((e) => ({ name: e.name, type: e.type, threats: STRIDE_BY_TYPE[e.type].join('') })) };
    },
    gen(r) {
      const names = ['Browser', 'Web API', 'Users DB', 'Login', 'Cache', 'Admin panel', 'Payments'];
      const types = ['entity', 'process', 'store', 'flow'];
      const n = Math.floor(r() * 5), parts = [];
      for (let i = 0; i < n; i++) parts.push(`${pick(r, names)}:${pick(r, types)}`);
      return { elements: parts.join(', ') };
    },
    tests: [
      { input: { elements: 'Browser:entity' }, expect: [{ name: 'Browser', type: 'entity', threats: 'SR' }] },
      { input: { elements: '' }, expect: [] },
      { input: { elements: 'Users DB:store, Login:flow' }, expect: [{ name: 'Users DB', type: 'store', threats: 'TRID' }, { name: 'Login', type: 'flow', threats: 'TID' }] },
      { input: { elements: 'API:process' }, expect: [{ name: 'API', type: 'process', threats: 'STRIDE' }] },
    ],
  });

  /* ---------- 3. XSS output encoding by context ---------- */
  const XSS = {
    'html-body': (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#x27;' })[c] || c,
    'html-attr': (c) => (isAlnum(c) ? c : `&#x${hex2(c.charCodeAt(0))};`),
    'js-string': (c) => (isAlnum(c) ? c : `\\x${hex2(c.charCodeAt(0))}`),
    url: (c) => (/^[A-Za-z0-9\-._~]$/.test(c) ? c : `%${hex2(c.charCodeAt(0))}`),
  };
  A.add({
    id: 'xss-output-encoding',
    name: 'Context-aware output encoding against XSS',
    domain: 'sec', skill: 'sec.appsec', view: 'table', family: 'Web application security',
    summary: 'Output encoding turns characters that have a special meaning in a context into text that is harmless there. The right table depends on where the untrusted text lands: an HTML body, a quoted HTML attribute, a JavaScript string or a URL. Encoding for one context does not protect another, so a value placed inside a script needs the JavaScript rule even when it is also shown on the page. Apply the rule at the moment the value is written into the page. Encoding is the main defence against cross-site scripting (XSS): the browser must never read untrusted text as markup or script.',
    complexity: [['Time', 'O(n) for n characters'], ['Extra space', 'O(n) for the output'], ['Rule', 'one escaping table per context, stated in the spec']],
    code: [
      'read the text one character at a time, left to right',
      'html-body: replace & < > " and single quote with entities',
      'html-attr: keep letters and digits; any other character becomes &#xHH;',
      'js-string: keep letters and digits; any other character becomes \\xHH',
      'url: keep A-Z a-z 0-9 - . _ ~; any other byte becomes %HH',
      'count the characters that changed',
      'done: the text is encoded for that context only',
    ],
    inputs: [
      { key: 'text', label: 'Untrusted text', type: 'text', default: '<b>"Tom" & \'Ann\'</b>', max: 40 },
      { key: 'context', label: 'Where the text is written', type: 'choice', default: 'html-body', options: [['html-body', 'HTML body text'], ['html-attr', 'quoted HTML attribute'], ['js-string', 'JavaScript string literal'], ['url', 'URL query value']] },
    ],
    presets: [
      { label: 'Script tag in an HTML body', values: { text: '<script>alert(1)</script>', context: 'html-body' } },
      { label: 'Quote breaks out of an attribute', values: { text: '" onmouseover="x', context: 'html-attr' } },
      { label: 'Quote inside a JavaScript string', values: { text: "';alert(1)//", context: 'js-string' } },
      { label: 'Space and slash in a URL value', values: { text: 'a b/c', context: 'url' } },
    ],
    run({ text, context }) {
      if (!/^[\x20-\x7E]*$/.test(text)) throw new Error('text: printable ASCII only');
      const enc = XSS[context];
      if (!enc) throw new Error('context: pick one of the options');
      const cols = ['#', 'Character', 'Code', 'Encoded as'];
      const rows = [], frames = [];
      const view = (hl) => ({ cols, rows: rows.map((r) => r.slice()), hl: hl || {} });
      const LINE = { 'html-body': 1, 'html-attr': 2, 'js-string': 3, url: 4 };
      frames.push(Object.assign({ line: 0, note: `Read the text one character at a time. Each one is shown with its ASCII code. The context is ${context}, so each character gets the rule for that context.` }, view()));
      let out = '', replaced = 0;
      text.split('').forEach((c, i) => {
        const code = c.charCodeAt(0), e = enc(c);
        const changed = e !== c;
        if (changed) replaced++;
        out += e;
        rows.push([i + 1, show(c), code, e]);
        const note = changed
          ? `${show(c)} (code ${code}) is special in this context, so it becomes ${e}.`
          : `${show(c)} (code ${code}) needs no change in this context, so it stays.`;
        frames.push(Object.assign({ line: LINE[context], note }, view({ [`${i},3`]: changed ? 'write' : 'compare' })));
      });
      frames.push(Object.assign({ line: 6, note: `Done. ${plural(replaced, 'character')} changed. The text is now encoded for the ${context} context only.` }, view()));
      return { frames, result: { encoded: out, replaced } };
    },
    gen(r) {
      const pool = '<>&"\'/=;()ab1 ';
      const n = Math.floor(r() * 11);
      let s = '';
      for (let i = 0; i < n; i++) s += pool[Math.floor(r() * pool.length)];
      return { text: s, context: pick(r, ['html-body', 'html-attr', 'js-string', 'url']) };
    },
    tests: [
      { input: { text: '<a & "b">', context: 'html-body' }, expect: { encoded: '&lt;a &amp; &quot;b&quot;&gt;', replaced: 5 } },
      { input: { text: 'a b', context: 'html-attr' }, expect: { encoded: 'a&#x20;b', replaced: 1 } },
      { input: { text: "it's", context: 'js-string' }, expect: { encoded: 'it\\x27s', replaced: 1 } },
      { input: { text: 'a b/c', context: 'url' }, expect: { encoded: 'a%20b%2Fc', replaced: 2 } },
      { input: { text: '', context: 'html-body' }, expect: { encoded: '', replaced: 0 } },
    ],
  });

  /* ---------- 4. Block cipher modes with a toy 8-bit cipher ---------- */
  A.add({
    id: 'block-cipher-modes',
    name: 'Block cipher modes: ECB, CBC, CTR (toy cipher)',
    domain: 'sec', skill: 'sec.crypto', view: 'table', family: 'Cryptography',
    summary: 'A block cipher encrypts one fixed-size block at a time, and the mode decides how blocks relate. In ECB each block is encrypted alone, so equal plaintext blocks give equal ciphertext blocks and the pattern shows. CBC chains each block to the one before it, starting from an IV. CTR turns the cipher into a keystream made from a counter, so the text never enters the cipher. This lab uses a deliberately weak 8-bit toy cipher so every number can be checked by hand. Never use a toy cipher for real data. Real systems avoid ECB for data, and CBC and CTR need a fresh, unpredictable IV or counter for every message; CTR must never reuse a counter with the same key.',
    complexity: [['Time', 'O(n) for n blocks'], ['Extra space', 'O(n) for the output'], ['Toy cipher', 'E(x) = (5x + key) mod 256; not secure']],
    code: [
      'read the text as one 8-bit block per character (its ASCII code)',
      'ECB: feed = P[i]',
      'CBC: feed = P[i] XOR previous cipher byte (the IV for block 0)',
      'CTR: feed = (IV + i) mod 256, a counter; the text is not fed in',
      'out = E(feed), where E(x) = (5x + key) mod 256',
      'ECB and CBC: C[i] = out.  CTR: C[i] = P[i] XOR out',
      'done: C is the ciphertext; count cipher bytes that repeat an earlier one',
    ],
    inputs: [
      { key: 'mode', label: 'Mode', type: 'choice', default: 'ecb', options: [['ecb', 'ECB'], ['cbc', 'CBC'], ['ctr', 'CTR']] },
      { key: 'key', label: 'Key (0 to 255)', type: 'int', default: '3', lo: 0, hi: 255 },
      { key: 'iv', label: 'IV or start counter (0 to 255)', type: 'int', default: '0', lo: 0, hi: 255 },
      { key: 'text', label: 'Plaintext (printable ASCII, up to 16)', type: 'text', default: 'ABAB', max: 16 },
    ],
    presets: [
      { label: 'ECB shows the repeat', values: { mode: 'ecb', key: '3', iv: '0', text: 'AAAA' } },
      { label: 'CBC hides it', values: { mode: 'cbc', key: '3', iv: '0', text: 'AAAA' } },
      { label: 'CTR hides it', values: { mode: 'ctr', key: '3', iv: '0', text: 'AAAA' } },
    ],
    run({ mode, key, iv, text }) {
      if (!/^[\x20-\x7E]*$/.test(text)) throw new Error('text: printable ASCII only');
      const P = text.split('').map((c) => c.charCodeAt(0));
      const E = (x) => (5 * x + key) % 256;
      const cols = ['Block', 'Plain', 'Fed to E', 'E output', 'Cipher'];
      const rows = [], frames = [], cipher = [];
      const view = (hl) => ({ cols, rows: rows.map((r) => r.slice()), hl: hl || {} });
      const LINE_FEED = { ecb: 1, cbc: 2, ctr: 3 };
      let repeated = 0, prev = iv;
      frames.push(Object.assign({ line: 0, note: `Read the text as one 8-bit block per character. Mode ${mode.toUpperCase()}, key ${key}, IV ${iv}.` }, view()));
      P.forEach((p, i) => {
        const fed = mode === 'ecb' ? p : mode === 'cbc' ? p ^ prev : (iv + i) % 256;
        rows.push([i, p, fed, '', '']);
        const feedNote = mode === 'ecb'
          ? `Block ${i}: ECB feeds the plain byte ${p} straight into E.`
          : mode === 'cbc'
            ? `Block ${i}: CBC XORs the plain byte ${p} with ${prev}, the IV or the previous cipher byte: ${p} XOR ${prev} = ${fed}.`
            : `Block ${i}: CTR feeds the counter (IV ${iv} + ${i}) mod 256 = ${fed} into E. The text is not fed in.`;
        frames.push(Object.assign({ line: LINE_FEED[mode], note: feedNote }, view({ [`${i},2`]: 'compare' })));
        const out = E(fed);
        rows[i][3] = out;
        frames.push(Object.assign({ line: 4, note: `E(${fed}) = (5 × ${fed} + ${key}) mod 256 = ${out}.` }, view({ [`${i},3`]: 'active' })));
        const c = mode === 'ctr' ? p ^ out : out;
        rows[i][4] = c;
        cipher.push(c);
        const rep = cipher.indexOf(c) < i;
        if (rep) repeated++;
        const cNote = mode === 'ctr'
          ? `Cipher byte = ${p} XOR ${out} = ${c}.`
          : `Cipher byte = ${c}.`;
        frames.push(Object.assign({ line: 5, note: rep ? `${cNote} It already appeared earlier in the ciphertext.` : cNote }, view({ [`${i},4`]: rep ? 'hit' : 'write' })));
        prev = c;
      });
      frames.push(Object.assign({ line: 6, note: `Done: ${plural(repeated, 'cipher byte')} repeat an earlier one. ${mode === 'ecb' ? 'ECB maps equal plain blocks to equal cipher blocks, so repeats show.' : 'Repeats in the plaintext are not copied straight into the ciphertext in this mode.'}` }, view()));
      return { frames, result: { cipher: cipher.slice(), repeated_blocks: repeated } };
    },
    gen(r) {
      const n = Math.floor(r() * 9);
      let s = '';
      for (let i = 0; i < n; i++) s += pick(r, ['A', 'B', ' ']);
      return { mode: pick(r, ['ecb', 'cbc', 'ctr']), key: Math.floor(r() * 256), iv: Math.floor(r() * 256), text: s };
    },
    tests: [
      { input: { mode: 'ecb', key: 0, iv: 0, text: 'AA' }, expect: { cipher: [69, 69], repeated_blocks: 1 } },
      { input: { mode: 'cbc', key: 0, iv: 0, text: 'AA' }, expect: { cipher: [69, 20], repeated_blocks: 0 } },
      { input: { mode: 'ctr', key: 0, iv: 0, text: 'AB' }, expect: { cipher: [65, 71], repeated_blocks: 0 } },
      { input: { mode: 'ctr', key: 1, iv: 255, text: 'A' }, expect: { cipher: [189], repeated_blocks: 0 } },
      { input: { mode: 'ecb', key: 7, iv: 0, text: '' }, expect: { cipher: [], repeated_blocks: 0 } },
    ],
  });

  /* ---------- 5. Birthday bound: exact collision probability ---------- */
  A.add({
    id: 'birthday-collision',
    name: 'Birthday bound: collision probability',
    domain: 'sec', skill: 'sec.crypto', view: 'table', family: 'Cryptography',
    summary: 'If k values are drawn at random from N possible values, a repeat becomes likely sooner than intuition suggests. The exact chance that all k are different is the product of (1 - i/N) for i from 1 to k - 1, so the chance of a collision is one minus that product. Use it to size hash outputs: about 1.18 times the square root of N draws (more exactly 1.177) gives roughly even odds. The lab computes the product with exact integers, so the final rounding is never in doubt.',
    complexity: [['Time', 'O(k) exact multiplications'], ['Space', 'O(k) digits for the exact product'], ['Approximation', 'exp(-k(k-1)/(2N)) is an estimate, not the exact answer']],
    code: [
      'N = space, P = 1 (exact fraction)',
      'for i from 1 to k-1: P = P × (N - i) / N',
      'collision probability = 1 - P',
      'round half up to 4 decimal places',
    ],
    inputs: [
      { key: 'space', label: 'Possible values N', type: 'int', default: '365', lo: 2, hi: 1000 },
      { key: 'k', label: 'Random draws k', type: 'int', default: '23', lo: 0, hi: 300 },
    ],
    presets: [
      { label: 'Birthdays: 23 people, 365 days', values: { space: '365', k: '23' } },
      { label: 'More draws than values', values: { space: '10', k: '12' } },
      { label: 'Small space', values: { space: '8', k: '4' } },
    ],
    run({ space, k }) {
      const N = space, m = k > 1 ? k - 1 : 0;
      const cols = ['Term i', 'Factor (N - i) / N', 'P(no collision) so far', 'P(collision) so far'];
      const rows = [], frames = [];
      const view = (hl) => ({ cols, rows: rows.map((r) => r.slice()), hl: hl || {} });
      let prodNum = BigInt(1), den = BigInt(1), pf = 1;
      frames.push(Object.assign({ line: 0, note: `N = ${N} possible values and k = ${k} draws. Start with P = 1: no collision yet.` }, view()));
      for (let i = 1; i <= m; i++) {
        const f = N - i > 0 ? N - i : 0;
        prodNum *= BigInt(f);
        den *= BigInt(N);
        pf *= f / N;
        rows.push([i, `${f} / ${N}`, pf.toFixed(6), (1 - pf).toFixed(6)]);
        const note = f === 0
          ? `Term ${i} is a factor of 0. Among ${i + 1} draws two must match, so P is 0 from here on.`
          : `Term ${i}: multiply P by ${f} / ${N}, that is, by (N - ${i}) / N.`;
        frames.push(Object.assign({ line: 1, note }, view({ [`${i - 1},1`]: 'active' })));
      }
      const num = den - prodNum;
      const scaled = (BigInt(2) * num * BigInt(10000) + den) / (BigInt(2) * den);
      const result = Number(scaled) / 10000;
      frames.push(Object.assign({ line: 3, note: `Collision probability = 1 - P, rounded half up to 4 decimals: ${result.toFixed(4)}.` }, view()));
      return { frames, result };
    },
    gen(r) { return { space: 2 + Math.floor(r() * 59), k: Math.floor(r() * 30) }; },
    tests: [
      { input: { space: 365, k: 2 }, expect: 0.0027 },
      { input: { space: 2, k: 2 }, expect: 0.5 },
      { input: { space: 4, k: 3 }, expect: 0.625 },
      { input: { space: 4, k: 5 }, expect: 1 },
      { input: { space: 10, k: 0 }, expect: 0 },
    ],
  });

  /* ---------- 6. JWT verification with a toy keyed sum ---------- */
  const JWT_ALG = 'TOY';
  const codeSum = (s) => { let t = 0; for (let i = 0; i < s.length; i++) t += s.charCodeAt(i); return t; };
  const toyMac = (secret, input) => ((codeSum(secret) + codeSum(input)) % 4096).toString(16).padStart(3, '0');
  const isObj = (x) => x !== null && typeof x === 'object' && !Array.isArray(x);
  A.add({
    id: 'jwt-verify',
    name: 'JWT verification: signature, algorithm and claims',
    domain: 'sec', skill: 'sec.access', view: 'table', family: 'Sessions and tokens',
    summary: 'A JSON Web Token has a header, a payload and a signature. The verifier must not trust the header to choose its own rules. It checks that the token has the expected shape, that the algorithm is the one it accepts (never the unsigned "none"), and that the signature matches a fresh computation with its own key. Only then does it read the claims: exp (the token has expired once now reaches it) and aud (the token must name this audience). This lab is a toy: it uses plain JSON instead of base64url-encoded JSON, and a keyed sum of character codes instead of HMAC-SHA-256, so the signature can be worked out by hand. It is not a real JWT and is not secure; the checks around the signature are the lesson.',
    complexity: [['Time', 'O(length of the token)'], ['Extra space', 'O(1) beyond the parsed parts'], ['Toy signature', 'sum of character codes mod 4096, as 3 hex digits; a stand-in for HMAC-SHA-256, not secure']],
    code: [
      'split the token on "." into header, payload, signature; otherwise malformed',
      'parse header and payload as JSON objects (plain JSON here, not base64url); otherwise malformed',
      'alg must be "TOY"; "none" is always rejected',
      'recompute the toy signature over header.payload with the secret (a stand-in for HMAC-SHA-256); compare with the signature',
      'if exp is present and now >= exp: expired',
      'aud (text, or a list) must contain the expected audience',
      'every check passed: valid',
    ],
    inputs: [
      { key: 'token', label: 'Token (header.payload.signature)', type: 'text', default: '{"alg":"TOY"}.{"aud":"app","exp":100}.b40', max: 160 },
      { key: 'secret', label: 'Signing secret', type: 'text', default: 'k', max: 16 },
      { key: 'aud', label: 'Expected audience', type: 'text', default: 'app', max: 16 },
      { key: 'now', label: 'Current time (seconds)', type: 'int', default: '50', lo: 0, hi: 2000000000 },
    ],
    presets: [
      { label: 'Unsigned token (alg none)', values: { token: '{"alg":"none"}.{"aud":"app","exp":100}.', secret: 'k', aud: 'app', now: '50' } },
      { label: 'Expired at time 100', values: { token: '{"alg":"TOY"}.{"aud":"app","exp":100}.b40', secret: 'k', aud: 'app', now: '100' } },
      { label: 'Wrong audience', values: { token: '{"alg":"TOY"}.{"aud":"app","exp":100}.b40', secret: 'k', aud: 'api', now: '50' } },
    ],
    run({ token, secret, aud, now }) {
      const cols = ['Step', 'Check', 'Outcome'];
      const rows = [], frames = [];
      const view = (hl) => ({ cols, rows: rows.map((r) => r.slice()), hl: hl || {} });
      let verdict = null;
      const step = (line, name, check, outcome, ok, reason, note) => {
        rows.push([name, check, outcome]);
        frames.push(Object.assign({ line, note }, view({ [`${rows.length - 1},2`]: ok ? 'hit' : 'miss' })));
        if (!ok) verdict = { valid: false, reason };
        return ok;
      };
      const fin = (line, note) => {
        frames.push(Object.assign({ line, note }, view()));
        return { frames, result: verdict || { valid: true, reason: 'ok' } };
      };
      const parts = token.split('.');
      if (!step(0, 'Split', 'exactly 3 parts: header.payload.signature', parts.length === 3 ? 'yes' : `no: ${parts.length} part(s)`,
        parts.length === 3, 'malformed', 'Split on dots. Anything other than three parts is malformed, so nothing in it is trusted.')) return fin(-1, 'Rejected: malformed token.');
      let header, payload;
      try { header = JSON.parse(parts[0]); payload = JSON.parse(parts[1]); } catch (e) { header = null; payload = null; }
      const jsonOk = isObj(header) && isObj(payload) && (payload.exp === undefined || typeof payload.exp === 'number');
      if (!step(1, 'Parse', 'header and payload are JSON objects; exp, if present, is a number', jsonOk ? 'yes' : 'no', jsonOk, 'malformed',
        'Parse the header and the payload. Broken JSON, or an exp that is not a number, makes the token malformed.')) return fin(-1, 'Rejected: malformed token.');
      const alg = header.alg;
      const algOk = alg === JWT_ALG;
      if (!step(2, 'Algorithm', 'alg must be "TOY"; "none" is never accepted', algOk ? 'alg is TOY' : `alg is ${String(JSON.stringify(alg))}`,
        algOk, alg === 'none' ? 'alg-none' : 'unsupported-alg',
        alg === 'none' ? 'The header says "none", meaning unsigned. Refuse it, whatever the header asks for.' : 'Accept only the algorithm this verifier is configured for. The header is never allowed to choose the rules.')) return fin(-1, `Rejected: ${verdict.reason}.`);
      const want = toyMac(secret, parts[0] + '.' + parts[1]);
      if (!step(3, 'Signature', 'recompute the toy MAC over header.payload with the secret', parts[2] === want ? `match: ${want}` : `token has ${parts[2] || '(empty)'}, expected ${want}`,
        parts[2] === want, 'bad-signature', 'Compute the signature again with our own secret and compare it with the one in the token.')) return fin(-1, 'Rejected: bad signature.');
      if (payload.exp === undefined) {
        step(4, 'Expiry', 'exp is absent, so there is no expiry', 'skipped', true, null, 'No exp claim, so this check passes.');
      } else if (!step(4, 'Expiry', `now (${now}) must be less than exp (${payload.exp})`,
        now < payload.exp ? `${now} < ${payload.exp}` : `${now} >= ${payload.exp}: expired`,
        now < payload.exp, 'expired', 'The token has expired once now reaches exp, so the test is now >= exp.')) return fin(-1, 'Rejected: expired.');
      const a = payload.aud;
      const audOk = Array.isArray(a) ? a.includes(aud) : a === aud;
      if (!step(5, 'Audience', `aud must be ${aud}, or a list that contains it`,
        a === undefined ? 'aud is absent' : audOk ? `aud matches ${aud}` : `aud is ${String(JSON.stringify(a))}`,
        audOk, 'wrong-audience', 'The token must name this service as its audience. A token meant for another service is refused.')) return fin(-1, 'Rejected: wrong audience.');
      return fin(6, 'Accepted: every check passed.');
    },
    gen(r) {
      const alg = pick(r, ['TOY', 'TOY', 'none']);
      const expected = pick(r, ['app', 'api']);
      const payload = r() < 0.5 ? `{"aud":"${expected}","exp":${Math.floor(r() * 120)}}` : `{"aud":"${expected}"}`;
      const header = `{"alg":"${alg}"}`;
      const sig = alg === 'none' ? '' : toyMac('k', header + '.' + payload);
      return { token: `${header}.${payload}.${sig}`, secret: r() < 0.7 ? 'k' : 'x', aud: pick(r, ['app', 'api']), now: Math.floor(r() * 120) };
    },
    tests: [
      { input: { token: '{"alg":"TOY"}.{"aud":"app","exp":100}.b40', secret: 'k', aud: 'app', now: 50 }, expect: { valid: true, reason: 'ok' } },
      { input: { token: '{"alg":"TOY"}.{"aud":"app","exp":100}.b40', secret: 'k', aud: 'app', now: 100 }, expect: { valid: false, reason: 'expired' } },
      { input: { token: '{"alg":"TOY"}.{"aud":"app","exp":100}.b40', secret: 'k', aud: 'api', now: 50 }, expect: { valid: false, reason: 'wrong-audience' } },
      { input: { token: '{"alg":"TOY"}.{"aud":"app","exp":100}.b40', secret: 'x', aud: 'app', now: 50 }, expect: { valid: false, reason: 'bad-signature' } },
      { input: { token: '{"alg":"none"}.{"aud":"app","exp":100}.', secret: 'k', aud: 'app', now: 50 }, expect: { valid: false, reason: 'alg-none' } },
      { input: { token: 'abc', secret: 'k', aud: 'app', now: 50 }, expect: { valid: false, reason: 'malformed' } },
    ],
  });

  /* ---------- 7. Session idle and absolute timeouts ---------- */
  function parseEvents(text) {
    const s = String(text == null ? '' : text).trim();
    if (!s) return [];
    let last = -1;
    return s.split(',').map((p) => {
      const m = /^\s*(\d+)\s+(login|use|check)\s*$/.exec(p);
      if (!m) throw new Error('each event is written "time kind", for example "5 use"; kinds are login, use, check');
      const t = Number(m[1]);
      if (t < last) throw new Error('event times must not go backwards');
      last = t;
      return { t, kind: m[2] };
    });
  }
  A.add({
    id: 'session-lifecycle',
    name: 'Session idle and absolute timeouts',
    domain: 'sec', skill: 'sec.access', view: 'table', family: 'Sessions and tokens',
    summary: 'A session ends in two ways. An idle timeout ends it when no activity arrives for a set time. An absolute timeout ends it a fixed time after login, however busy the user is. Only activity extends the idle timer; a check reads the session without extending it. The session expires at the earlier of the two limits, so a busy user is still logged out at the absolute limit. Use this to decide how long a stolen cookie stays useful.',
    complexity: [['Time', 'O(number of events)'], ['Extra space', 'O(1)'], ['Rule', 'expiry = min(last activity + idle, start + absolute)']],
    code: [
      'login: start the session (start = last activity = t)',
      'expiry = min(last activity + idle, start + absolute)',
      'if t >= expiry: the session expired at expiry; reject this event',
      'use: accepted, and last activity becomes t',
      'check: accepted if the session is still valid; no extension',
      'done: list the accepted events; ended_at is the expiry time if it has passed',
    ],
    inputs: [
      { key: 'events', label: 'Events as "time kind", comma separated', type: 'text', default: '0 login, 5 use, 12 use, 30 check', max: 120 },
      { key: 'idle', label: 'Idle timeout (minutes)', type: 'int', default: '10', lo: 1, hi: 120 },
      { key: 'absolute', label: 'Absolute lifetime (minutes)', type: 'int', default: '60', lo: 1, hi: 1440 },
    ],
    presets: [
      { label: 'Busy user hits the absolute limit', values: { events: '0 login, 8 use, 16 use, 24 use', idle: '10', absolute: '20' } },
      { label: 'Idle too long', values: { events: '0 login, 10 check', idle: '10', absolute: '60' } },
    ],
    run({ events, idle, absolute }) {
      const ev = parseEvents(events);
      const cols = ['Event', 'Time', 'Kind', 'Expires at', 'Decision'];
      const rows = [], frames = [], accepted = [];
      const view = (hl) => ({ cols, rows: rows.map((r) => r.slice()), hl: hl || {} });
      let s = null;
      frames.push(Object.assign({ line: 0, note: `${plural(ev.length, 'event')} to check, idle timeout ${idle}, absolute lifetime ${absolute}.` }, view()));
      ev.forEach((e, idx) => {
        let expText = '-';
        if (s && s.ended) expText = `${s.endAt} (expired)`;
        if (s && !s.ended) {
          const E = Math.min(s.last + idle, s.start + absolute);
          expText = String(E);
          frames.push(Object.assign({ line: 1, note: `Event ${idx} (${e.kind}) at ${e.t}: expiry = min(last activity ${s.last} + idle ${idle}, start ${s.start} + absolute ${absolute}) = ${E}.` }, view()));
          if (e.t >= E) { s.ended = true; s.endAt = E; expText = `${E} (expired)`; }
        }
        let decision, line, kind, note;
        if (e.kind === 'login') {
          s = { start: e.t, last: e.t, ended: false, endAt: null };
          accepted.push(idx);
          decision = 'accepted: new session'; line = 0; kind = 'hit';
          note = `Login at ${e.t} starts a session: start = last activity = ${e.t}.`;
        } else if (!s) {
          decision = 'rejected: no session'; line = 2; kind = 'miss';
          note = `Event ${idx} is a ${e.kind} with no session to act on, so it is rejected.`;
        } else if (s.ended) {
          decision = 'rejected: session expired'; line = 2; kind = 'miss';
          note = `The session ended at ${s.endAt}, before time ${e.t}, so this ${e.kind} is rejected.`;
        } else if (e.kind === 'use') {
          accepted.push(idx); s.last = e.t;
          decision = 'accepted: activity extends the session'; line = 3; kind = 'hit';
          note = `Activity at ${e.t} is inside both limits, so the session is extended (last activity = ${e.t}).`;
        } else {
          accepted.push(idx);
          decision = 'accepted: still valid'; line = 4; kind = 'hit';
          note = `The session is still valid at ${e.t}. A check does not extend it.`;
        }
        rows.push([idx, e.t, e.kind, expText, decision]);
        frames.push(Object.assign({ line, note }, view({ [`${rows.length - 1},4`]: kind })));
      });
      const ended = s && s.ended ? s.endAt : null;
      frames.push(Object.assign({ line: 5, note: `Done. Accepted events, numbered from 0: ${accepted.join(', ') || 'none'}. ${ended === null ? 'No expiry has passed by the last event.' : `The session expired at ${ended}.`}` }, view()));
      return { frames, result: { accepted: accepted.slice(), ended_at: ended } };
    },
    gen(r) {
      const n = Math.floor(r() * 6);
      const parts = [];
      let t = 0;
      for (let i = 0; i < n; i++) {
        t += Math.floor(r() * 8);
        const kind = r() < 0.15 ? 'login' : r() < 0.5 ? 'use' : 'check';
        parts.push(`${t} ${kind}`);
      }
      return { events: parts.join(', '), idle: 1 + Math.floor(r() * 12), absolute: 5 + Math.floor(r() * 40) };
    },
    tests: [
      { input: { events: '0 login, 5 use, 12 use, 30 check', idle: 10, absolute: 60 }, expect: { accepted: [0, 1, 2], ended_at: 22 } },
      { input: { events: '0 login, 8 use, 16 use, 24 use', idle: 10, absolute: 20 }, expect: { accepted: [0, 1, 2], ended_at: 20 } },
      { input: { events: '0 login, 10 check', idle: 10, absolute: 60 }, expect: { accepted: [0], ended_at: 10 } },
      { input: { events: '0 login', idle: 10, absolute: 60 }, expect: { accepted: [0], ended_at: null } },
      { input: { events: '5 use', idle: 10, absolute: 60 }, expect: { accepted: [], ended_at: null } },
      { input: { events: '', idle: 10, absolute: 60 }, expect: { accepted: [], ended_at: null } },
    ],
  });

  /* ---------- 8. Object-level authorisation (IDOR) check ---------- */
  function parseOwners(text) {
    const s = String(text == null ? '' : text).trim(), map = new Map();
    if (!s) return map;
    s.split(',').forEach((p) => {
      const m = /^\s*([A-Za-z0-9]{1,8})\s*=\s*([a-z]{1,12})\s*$/.exec(p);
      if (!m) throw new Error('each owner is written "id=user", for example "1=ann"');
      if (map.has(m[1])) throw new Error('each object id may appear only once');
      map.set(m[1], m[2]);
    });
    return map;
  }
  function parseRequests(text) {
    const s = String(text == null ? '' : text).trim();
    if (!s) return [];
    return s.split(',').map((p) => {
      const m = /^\s*([a-z]{1,12})\s+(GET|PUT|DELETE)\s+([A-Za-z0-9]{1,8})\s*$/.exec(p);
      if (!m) throw new Error('each request is written "user METHOD id", for example "ann GET 1"');
      return { user: m[1], method: m[2], id: m[3] };
    });
  }
  A.add({
    id: 'idor-ownership-check',
    name: 'Object-level authorisation (IDOR) check',
    domain: 'sec', skill: 'sec.access', view: 'table', family: 'Access control',
    summary: 'An insecure direct object reference happens when the server reads or changes an object only because the request names its id, without checking that this user may touch that object. The fix is an ownership or permission check on every request, with denial as the default. Missing objects are denied too. The lab can run the same requests with the owner check on or off, so you can count how many requests a different user would get through.',
    complexity: [['Time', 'O(requests) with a map lookup for each'], ['Extra space', 'O(objects)'], ['Default', 'deny unless a rule allows']],
    code: [
      'load the owners: object id -> owner (each id once)',
      'for each request (user, method, object id), in order:',
      '  object does not exist: deny (404)',
      '  owner check: allow only if the user is the owner, else deny',
      '  no check: allow any user for an existing object',
      'count allowed requests whose user is not the owner',
      'done: decisions in request order',
    ],
    inputs: [
      { key: 'owners', label: 'Owners as id=user, comma separated', type: 'text', default: '1=ann, 2=ben, 3=ann', max: 120 },
      { key: 'requests', label: 'Requests as user METHOD id, comma separated', type: 'text', default: 'ann GET 1, ben GET 1, ben PUT 2, ann DELETE 3', max: 160 },
      { key: 'mode', label: 'Object check', type: 'choice', default: 'owner', options: [['owner', 'owner check on every object'], ['none', 'no object check (the IDOR bug)']] },
    ],
    presets: [
      { label: 'Ben reads Ann\'s object', values: { owners: '1=ann, 2=ben', requests: 'ben GET 1', mode: 'owner' } },
      { label: 'Same requests, no check', values: { owners: '1=ann, 2=ben', requests: 'ben GET 1, ann PUT 2', mode: 'none' } },
    ],
    run({ owners, requests, mode }) {
      const own = parseOwners(owners), reqs = parseRequests(requests);
      const cols = ['#', 'User', 'Method', 'Object', 'Owner', 'Decision'];
      const rows = [], frames = [], decisions = [];
      const view = (hl) => ({ cols, rows: rows.map((r) => r.slice()), hl: hl || {} });
      let foreign = 0;
      frames.push(Object.assign({ line: 0, note: `${plural(own.size, 'object')} with owners, ${plural(reqs.length, 'request')} to check. Object check: ${mode === 'owner' ? 'on' : 'off'}.` }, view()));
      reqs.forEach((q, i) => {
        const owner = own.has(q.id) ? own.get(q.id) : null;
        let allow, line, note;
        if (owner === null) {
          allow = false; line = 2;
          note = `Object ${q.id} does not exist, so the request is denied.`;
        } else if (mode === 'owner') {
          allow = owner === q.user; line = 3;
          note = allow ? `${q.user} owns object ${q.id}, so the request is allowed.` : `${q.user} is not the owner of object ${q.id} (owner: ${owner}), so the request is denied.`;
        } else {
          allow = true; line = 4;
          note = `With no object check, ${q.user} may ${q.method} object ${q.id} because it exists. Its owner is ${owner}.`;
        }
        if (allow && owner !== null && owner !== q.user) foreign++;
        const decision = allow ? 'allow' : 'deny';
        decisions.push(decision);
        rows.push([i + 1, q.user, q.method, q.id, owner === null ? '-' : owner, decision]);
        frames.push(Object.assign({ line, note }, view({ [`${i},5`]: allow ? 'hit' : 'miss' })));
      });
      frames.push(Object.assign({ line: 6, note: `Done. ${decisions.filter((d) => d === 'allow').length} allowed, ${foreign} of them by a user who is not the owner.` }, view()));
      return { frames, result: { decisions, foreign_allowed: foreign } };
    },
    gen(r) {
      const users = ['ann', 'ben', 'cy'];
      const n = 1 + Math.floor(r() * 3), owners = [];
      for (let i = 1; i <= n; i++) owners.push(`${i}=${pick(r, users)}`);
      const m = Math.floor(r() * 5), reqs = [];
      for (let j = 0; j < m; j++) reqs.push(`${pick(r, users)} ${pick(r, ['GET', 'PUT', 'DELETE'])} ${1 + Math.floor(r() * 4)}`);
      return { owners: owners.join(', '), requests: reqs.join(', '), mode: pick(r, ['owner', 'none']) };
    },
    tests: [
      { input: { owners: '1=ann, 2=ben', requests: 'ann GET 1, ben GET 1, ann PUT 2', mode: 'owner' }, expect: { decisions: ['allow', 'deny', 'deny'], foreign_allowed: 0 } },
      { input: { owners: '1=ann, 2=ben', requests: 'ann GET 1, ben GET 1, ann PUT 2', mode: 'none' }, expect: { decisions: ['allow', 'allow', 'allow'], foreign_allowed: 2 } },
      { input: { owners: '1=ann', requests: 'ann GET 9', mode: 'owner' }, expect: { decisions: ['deny'], foreign_allowed: 0 } },
      { input: { owners: '1=ann', requests: '', mode: 'owner' }, expect: { decisions: [], foreign_allowed: 0 } },
    ],
  });

  /* ---------- 9. CSRF synchronizer token check ---------- */
  function parseCsrfRequests(text) {
    const s = String(text == null ? '' : text).trim();
    if (!s) return [];
    return s.split(',').map((p) => {
      const m = /^\s*(GET|POST|PUT|DELETE)\s+([A-Za-z0-9]{1,16}|-)\s*$/.exec(p);
      if (!m) throw new Error('each request is written "METHOD token", where token is letters or digits, or - for none');
      return { method: m[1], token: m[2] };
    });
  }
  A.add({
    id: 'csrf-token-check',
    name: 'Synchronizer token check against CSRF',
    domain: 'sec', skill: 'sec.appsec', view: 'table', family: 'Web application security',
    summary: 'Cross-site request forgery makes a browser send a state-changing request on a user\'s behalf. A synchronizer token defeats it: the server gives each session a secret token and requires every state-changing request to repeat it. A page on another site cannot read that token, so a forged request arrives without it. Safe requests such as GET change nothing and need no token. SameSite cookie settings are a second layer: they stop most cross-site requests from carrying the session cookie. This lab runs the same requests with the check on and off, so you can count the state changes that a forged request would get through.',
    complexity: [['Time', 'O(requests) with one comparison each'], ['Extra space', 'O(1) beyond the session token'], ['Rule', 'GET is safe; POST, PUT and DELETE need the exact session token']],
    code: [
      'the session holds one secret token, set at login',
      'for each request, in order:',
      '  GET is safe: allow, no token needed',
      '  POST, PUT or DELETE: allow only if the token is present and equals the session token',
      '  no-check mode: allow every state change',
      'done: count the state changes allowed without a matching token',
    ],
    inputs: [
      { key: 'session', label: 'Session token (letters or digits)', type: 'text', default: 'k3y7', max: 16 },
      { key: 'requests', label: 'Requests as METHOD token (- for none), comma separated', type: 'text', default: 'GET -, POST k3y7, POST -, PUT K3Y7', max: 160 },
      { key: 'mode', label: 'Token check', type: 'choice', default: 'check', options: [['check', 'synchronizer token check'], ['none', 'no check (the CSRF bug)']] },
    ],
    presets: [
      { label: 'Forged POST with no token', values: { session: 'k3y7', requests: 'POST -', mode: 'check' } },
      { label: 'Same forged POST, no check', values: { session: 'k3y7', requests: 'POST -', mode: 'none' } },
    ],
    run({ session, requests, mode }) {
      if (!/^[A-Za-z0-9]{1,16}$/.test(session)) throw new Error('session: 1 to 16 letters or digits');
      const reqs = parseCsrfRequests(requests);
      const cols = ['#', 'Method', 'Token sent', 'Matches session?', 'Decision'];
      const rows = [], frames = [], decisions = [];
      const view = (hl) => ({ cols, rows: rows.map((r) => r.slice()), hl: hl || {} });
      let forged = 0;
      frames.push(Object.assign({ line: 0, note: `The session holds its secret token. ${plural(reqs.length, 'request')} to check. Token check: ${mode === 'check' ? 'on' : 'off'}.` }, view()));
      reqs.forEach((q, i) => {
        const matches = q.token !== '-' && q.token === session;
        const safe = q.method === 'GET';
        let allow, line, note;
        if (safe) {
          allow = true; line = 2;
          note = `${q.method} is safe and changes nothing, so it is allowed without a token.`;
        } else if (mode === 'check') {
          allow = matches; line = 3;
          note = allow ? `${q.method} carries the session token, so it is allowed.` : q.token === '-' ? `${q.method} carries no token, so it is denied.` : `${q.method} sends ${q.token}, which does not equal the session token (tokens are case-sensitive), so it is denied.`;
        } else {
          allow = true; line = 4;
          note = matches ? `${q.method} carries the matching token, so it is allowed either way.` : `With no check, ${q.method} is allowed although its token does not match.`;
        }
        if (!safe && allow && !matches) forged++;
        const decision = allow ? 'allow' : 'deny';
        decisions.push(decision);
        const sent = q.token === '-' ? 'none' : q.token;
        const matchText = safe ? 'not needed' : matches ? 'yes' : 'no';
        rows.push([i + 1, q.method, sent, matchText, decision]);
        frames.push(Object.assign({ line, note }, view({ [`${i},4`]: allow ? 'hit' : 'miss' })));
      });
      frames.push(Object.assign({ line: 5, note: `Done. ${plural(forged, 'state change')} got through without a matching token.` }, view()));
      return { frames, result: { decisions, forged_allowed: forged } };
    },
    gen(r) {
      const session = pick(r, ['abc123', 'k3y7', 'zz9q']);
      const n = Math.floor(r() * 5), reqs = [];
      for (let i = 0; i < n; i++) {
        const token = r() < 0.3 ? '-' : r() < 0.5 ? session : 'zz1';
        reqs.push(`${pick(r, ['GET', 'POST', 'PUT', 'DELETE'])} ${token}`);
      }
      return { session, requests: reqs.join(', '), mode: pick(r, ['check', 'none']) };
    },
    tests: [
      { input: { session: 's3cr3t', requests: 'GET -, POST s3cr3t, POST -, PUT S3CR3T', mode: 'check' }, expect: { decisions: ['allow', 'allow', 'deny', 'deny'], forged_allowed: 0 } },
      { input: { session: 's3cr3t', requests: 'GET -, POST s3cr3t, POST -, PUT S3CR3T', mode: 'none' }, expect: { decisions: ['allow', 'allow', 'allow', 'allow'], forged_allowed: 2 } },
      { input: { session: 'abc', requests: 'GET wrong', mode: 'check' }, expect: { decisions: ['allow'], forged_allowed: 0 } },
      { input: { session: 'abc', requests: '', mode: 'check' }, expect: { decisions: [], forged_allowed: 0 } },
    ],
  });
})();

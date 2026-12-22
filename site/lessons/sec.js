/* NEXUS-CS lessons: Security (sec.*). Defensive: how protections work and how misconfigurations fail. */
(function () {
  'use strict';
  const L = NX.label, f = (v) => Math.round(v * 10) / 10, S13 = { anchor: 'start', size: 13 }, S14 = { anchor: 'start', size: 14 }, M13 = { size: 13, fill: 'var(--mute)' };
  const MU = 'var(--mute)', IN = 'var(--ink)', RD = 'var(--red)', LN = 'var(--line)', SH = 'var(--sheet)';
  const RED = '#c8202f', GOOD = '#1f7a4a', GOLD = '#f0b43c', BLUE = '#5a7ec8', TEAL = '#3a9e98', INK = '#2b2420', PLUM = '#8e6cc2', FADE = '#b9ada0', CORAL = '#e07a5f';
  const tw = (t, s = 15, mono) => String(t).length * s * (mono ? 0.62 : 0.58);
  const pw = (t, s = 14, mono) => tw(t, s, mono) + 20;
  /* Rounded chip with auto width. o: fill, ink, size, anchor, w, h, font, dash, stroke, op */
  function pill(x, y, text, o = {}) {
    const s = o.size || 14, w = o.w || pw(text, s, o.font === 'm'), h = o.h || s + 13, x0 = o.anchor === 'middle' ? x - w / 2 : o.anchor === 'end' ? x - w : x;
    const fill = o.fill || SH, hex = fill[0] === '#';
    return `<g${o.op != null ? ` opacity="${o.op}"` : ''}>` + NX.sheet(x0, y, w, h, { fill, stroke: o.stroke || (hex ? null : LN), r: o.r ?? h / 2, dash: o.dash, shadow: o.shadow }) +
      L(x0 + w / 2, y + h / 2 + s * 0.36, text, { size: s, fill: o.ink || (hex ? NX.onCol(fill) : IN), halo: false, font: o.font }) + '</g>';
  }
  const seg = (x1, y1, x2, y2, c, w = 12) => `<line x1="${f(x1)}" y1="${f(y1)}" x2="${f(x2)}" y2="${f(y2)}" stroke="${c}" stroke-width="${w}" stroke-linecap="round"/>`;
  /* A paper person: head centre (x,y), name under the feet. */
  const person = (x, y, name, fill, o = {}) => { const b = `M${f(x - 16)},${f(y + 34)} q0,-21 16,-21 q16,0 16,21 z`; return `<g${o.op != null ? ` opacity="${o.op}"` : ''}><path d="${b}" fill="var(--shade)" transform="translate(3,3)"/><path d="${b}" fill="${fill}"/><circle cx="${f(x)}" cy="${f(y)}" r="10" fill="${fill}" stroke="var(--sheet)" stroke-width="2"/>${name ? L(x, y + 52, name, { size: o.size || 14 }) : ''}</g>`; };
  const keyI = (x, y, c, k = 1) => `<g transform="translate(${f(x)},${f(y)}) scale(${k})"><circle r="7" fill="none" stroke="${c}" stroke-width="4.5"/><path d="M7,0 H26 M20,0 V7 M14,0 V5" fill="none" stroke="${c}" stroke-width="4.5" stroke-linecap="round"/></g>`;
  const lockI = (x, y, c, open, k = 1) => `<g transform="translate(${f(x)},${f(y)}) scale(${k})"><path d="${open ? 'M-7,-12 V-15 A7,7 0 0 1 7,-15 V-7' : 'M-7,0 V-8 A7,7 0 0 1 7,-8 V0'}" fill="none" stroke="var(--ink)" stroke-width="3.5"/><rect x="-11" y="-1" width="22" height="17" rx="3" fill="${c}"/><circle cy="7" r="2.6" fill="${INK}"/></g>`;
  function seal(x, y, r, c, t) {
    let o = `<circle cx="${f(x + 2)}" cy="${f(y + 3)}" r="${f(r)}" fill="var(--shade)"/>`;
    for (let i = 0; i < 12; i++) { const a = (i / 12) * 6.2832; o += `<circle cx="${f(x + Math.cos(a) * r * 0.8)}" cy="${f(y + Math.sin(a) * r * 0.8)}" r="${f(r * 0.3)}" fill="${c}"/>`; }
    return o + `<circle cx="${f(x)}" cy="${f(y)}" r="${f(r * 0.85)}" fill="${c}"/><circle cx="${f(x)}" cy="${f(y)}" r="${f(r * 0.6)}" fill="none" stroke="#fff" stroke-opacity=".55" stroke-width="1.5"/>` + (t ? L(x, y + 5, t, { size: 13, fill: NX.onCol(c), halo: false }) : '');
  }
  const cyl = (x, y, w, h, fill = SH, st = LN) => `<path d="M${f(x)},${f(y + 8)} v${f(h - 16)} a${f(w / 2)},8 0 0 0 ${f(w)},0 v${f(16 - h)}" fill="${fill}" stroke="${st}" stroke-width="2"/><ellipse cx="${f(x + w / 2)}" cy="${f(y + 8)}" rx="${f(w / 2)}" ry="8" fill="${fill}" stroke="${st}" stroke-width="2"/>`;
  const list = (a) => (a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1]);
  /* Real SHA-256 (sync), so every fingerprint on screen is the genuine one. */
  const K256 = (() => { const k = [], h = []; for (let n = 2, c = 0; c < 64; n++) { let p = true; for (let d = 2; d * d <= n; d++) if (n % d === 0) { p = false; break; } if (!p) continue; const fr = (x) => ((x - Math.floor(x)) * 4294967296) | 0; if (c < 8) h.push(fr(Math.sqrt(n))); k.push(fr(Math.cbrt(n))); c++; } return [k, h]; })();
  function sha256(str) {
    const [K, H0] = K256, by = [...new TextEncoder().encode(str)], bits = by.length * 8;
    by.push(0x80); while (by.length % 64 !== 56) by.push(0);
    for (let i = 7; i >= 0; i--) by.push(i > 3 ? 0 : (bits >>> (i * 8)) & 255);
    const r = (x, n) => (x >>> n) | (x << (32 - n)), w = new Array(64); let H = H0.slice();
    for (let j = 0; j < by.length; j += 64) {
      for (let t = 0; t < 64; t++) { if (t < 16) w[t] = (by[j + 4 * t] << 24) | (by[j + 4 * t + 1] << 16) | (by[j + 4 * t + 2] << 8) | by[j + 4 * t + 3]; else { const a = w[t - 15], b = w[t - 2]; w[t] = (w[t - 16] + (r(a, 7) ^ r(a, 18) ^ (a >>> 3)) + w[t - 7] + (r(b, 17) ^ r(b, 19) ^ (b >>> 10))) | 0; } }
      let [a, b, c, d, e, g1, g, h] = H;
      for (let t = 0; t < 64; t++) { const t1 = (h + (r(e, 6) ^ r(e, 11) ^ r(e, 25)) + ((e & g1) ^ (~e & g)) + K[t] + w[t]) | 0, t2 = ((r(a, 2) ^ r(a, 13) ^ r(a, 22)) + ((a & b) ^ (a & c) ^ (b & c))) | 0; h = g; g = g1; g1 = e; e = (d + t1) | 0; d = c; c = b; b = a; a = (t1 + t2) | 0; }
      H = [a, b, c, d, e, g1, g, h].map((v, i) => (v + H[i]) | 0);
    }
    return H.map((v) => (v >>> 0).toString(16).padStart(8, '0')).join('');
  }

  /* ------------------------------------------------------------------ sec.principles */
  NX.register({
    id: 'sec.principles',
    title: 'How every threat cuts a leg of the CIA triad',
    hook: 'Security is a three-legged stool: confidentiality, integrity and availability. Saw through any one leg and the seat tips, however solid the other two are.',
    steps: [
      { t: 'Start with the assets', x: 'Before choosing any defence, list what is worth protecting and who can reach it. Here that is customer sessions in the web app, customer data in the database and the admin console.' },
      { t: 'Three legs hold it up', x: 'Confidentiality: only the right people can read it. Integrity: nobody can change it unnoticed. Availability: it works when people need it. Every security control exists to hold up one of these legs.' },
      { t: 'Walk the flows and ask what could go wrong', x: 'Threat modelling follows each arrow, especially where it crosses the trust boundary between the internet and your servers. At each point ask: could someone pretend, change, read or block something here?' },
      { t: 'Each threat cuts a leg', x: 'Switch threats on and watch the stool. A spoofed login exposes and alters data, tampering breaks integrity, a leak breaks confidentiality and a flood breaks availability.' },
      { t: 'Each control props a leg back up', x: 'Match every threat with a control aimed at the leg it cuts. Encryption on its own guards confidentiality, not integrity: without a separate check, an attacker can still flip bits they cannot read.' },
    ],
    brk: { label: 'flood it (DDoS)', x: 'The team relied on encryption and a hidden admin URL. A botnet floods the web app: nothing is read and nothing is changed, so neither helps, yet the availability leg snaps and customers cannot log in. Secrecy is one leg, not the whole stool.' },
    mount(ctx) {
      const T = [
        { k: 'S', n: 'Spoofing', w: 'stolen password logs in', hits: 'CI', c: 'MFA' },
        { k: 'T', n: 'Tampering', w: 'request changes a price', hits: 'I', c: 'server checks' },
        { k: 'I', n: 'Disclosure', w: 'customer data leaks', hits: 'C', c: 'encryption' },
        { k: 'D', n: 'Denial', w: 'flood of fake requests', hits: 'A', c: 'rate limits' },
      ];
      const LEG = { C: ['Confidentiality', BLUE], I: ['Integrity', TEAL], A: ['Availability', GOLD] };
      const on = { S: false, T: true, I: false, D: false };
      let ctl = true;
      const bt = T.map((t) => ctx.button(t.n, () => { on[t.k] = !on[t.k]; if (ctx.step < 3) ctx.go(3); else ctx.redraw(); }, { pressed: on[t.k] }));
      const cb = ctx.button('Controls', () => { if (ctx.step < 4) { ctl = true; ctx.go(4); } else { ctl = !ctl; ctx.redraw(); } }, { pressed: ctl });
      function paint() {
        const W = ctx.w, wide = W >= NX.WIDE, pad = wide ? 28 : 14, b = ctx.broken, s = b ? Math.max(3, ctx.step) : ctx.step;
        const act = b ? { D: true } : on, cov = !b && s >= 4 && ctl, hot = (k) => s >= 3 && !!act[k];
        bt.forEach((x, i) => x.setAttribute('aria-pressed', String(!!act[T[i].k])));
        cb.setAttribute('aria-pressed', String(!b && ctl && s >= 4));
        const DW = wide ? Math.min(640, W * 0.6) : W - 2 * pad, x0 = pad, bx = x0 + DW * 0.2, ax = x0 + DW * 0.3, aw = DW * 0.26, dbx = x0 + DW * 0.72, dw = DW * 0.26, cx = x0 + 26;
        const st = {};
        ['C', 'I', 'A'].forEach((k) => { st[k] = T.some((t) => hot(t.k) && t.hits.includes(k)) ? (cov ? 1 : 2) : 0; });
        let o = `<line x1="${f(bx)}" y1="32" x2="${f(bx)}" y2="204" stroke="var(--mute)" stroke-width="2" stroke-dasharray="6 6"/>` + L(bx - 6, 22, 'internet', { anchor: 'end', size: 13, fill: MU }) + L(bx + 6, 22, 'your servers', { ...S13, fill: MU });
        if (hot('D')) { const rnd = NX.rng(7); for (let i = 0; i < 16; i++) o += `<circle cx="${f(x0 + 6 + rnd() * (bx - x0 - 22))}" cy="${f(132 + rnd() * 64)}" r="4" fill="${RED}"/>`; [128, 138, 148].forEach((yy, k) => { o += NX.arrow(bx - 18, yy, ax - 3, 84 + k * 6, { color: RED, width: 2, head: 8 }); }); }
        o += NX.arrow(cx + 22, 76, ax - 4, 76, { color: hot('T') ? RED : IN }) + NX.arrow(ax + aw + 4, 76, dbx - 4, 76) + NX.arrow(bx + 40, 150, ax + 12, 108, { curve: 4 });
        o += person(cx, 50, 'Customer', BLUE) + person(bx + 24, 140, 'Admin', PLUM);
        o += NX.box(ax, 48, aw, 56, 'Web app', { size: 15, stroke: hot('D') ? RED : LN, sw: hot('D') ? 3 : 2 }) + cyl(dbx, 42, dw, 70, SH, hot('I') ? RED : LN) + L(dbx + dw / 2, 86, 'Database', { size: 14, halo: false });
        const cw1 = pw('customer data', 13);
        o += pill(ax + aw / 2, 112, 'sessions', { anchor: 'middle', size: 13, fill: GOLD }) + pill(Math.min(dbx + dw / 2 - cw1 / 2, W - pad - cw1), 120, 'customer data', { size: 13, fill: GOLD }) + pill(bx + 48, 160, 'admin console', { size: 13, fill: GOLD });
        if (s >= 2) {
          const M = { S: [cx + 20, 36], T: [(cx + 22 + ax) / 2, 76], D: [ax + aw - 2, 48], I: [dbx + dw - 4, 40] };
          T.forEach((t) => { const [mx, my] = M[t.k]; o += s === 2 ? `<circle cx="${f(mx)}" cy="${f(my)}" r="12" fill="var(--sheet)" stroke="${ctx.color}" stroke-width="2.5" stroke-dasharray="4 3"/>` + L(mx, my + 5, t.k, { size: 13, halo: false, fill: ctx.color }) : NX.token(mx, my, t.k, { r: 12, size: 13, fill: hot(t.k) ? (cov ? GOOD : RED) : FADE, op: hot(t.k) ? 1 : 0.6 }); });
          const wh = DW >= 560, hx = wh ? x0 + DW - 200 : x0 + 136;
          T.forEach((t, i) => {
            const y = 216 + i * 36, a = hot(t.k);
            o += NX.token(x0 + 13, y + 13, t.k, { r: 13, size: 14, fill: s < 3 ? ctx.color : a ? (cov ? GOOD : RED) : FADE });
            o += L(x0 + 33, y + 18, t.n, { ...S14, fill: s >= 3 && !a ? MU : IN });
            if (wh) o += L(x0 + 130, y + 18, t.w, { ...S13, fill: MU });
            t.hits.split('').forEach((k, j) => { o += NX.token(hx + j * 26, y + 13, k, { r: 11, size: 13, fill: LEG[k][1] }); });
            const chip = b ? (t.k === 'I' ? ['encryption', GOOD] : t.k === 'D' ? ['no control', RED] : null) : s >= 4 && a ? (ctl ? [t.c, GOOD] : ['no control', RED]) : null;
            if (chip) o += pill(hx + 58, y + 1, chip[0], { size: 13, fill: chip[1] });
          });
        }
        if (s >= 1) {
          const sx = wide ? (x0 + DW + W - pad) / 2 : W / 2, top = wide ? 34 : s >= 2 ? 374 : 220, sp = wide ? 112 : 102, seatY = top + 46, fy = top + 168;
          const rot = (st.A === 2 ? 10 : 0) - (st.C === 2 ? 10 : 0) + (st.I === 2 ? 4 : 0), drop = ['C', 'I', 'A'].filter((k) => st[k] === 2).length * 10, rad = (rot * Math.PI) / 180;
          o += `<line x1="${f(sx - sp - 50)}" y1="${fy + 4}" x2="${f(sx + sp + 50)}" y2="${fy + 4}" stroke="var(--line)" stroke-width="3" stroke-linecap="round"/>`;
          ['C', 'I', 'A'].forEach((k, j) => {
            const d = j - 1, x1 = sx + d * 40, y1 = seatY + 10 + drop + d * 40 * Math.sin(rad), x2 = sx + d * sp, y2 = fy;
            if (st[k] === 2) {
              const p = (t) => [NX.lerp(x1, x2, t), NX.lerp(y1, y2, t)], [ax1, ay1] = p(0.48), [bx1, by1] = p(0.66), dd = d || 1;
              o += seg(x1, y1, ax1, ay1, RED) + seg(bx1 + 10 * dd, by1 + 6, x2 + 12 * dd, y2, RED) + NX.crack(NX.lerp(ax1, bx1, 0.5) - 18 * dd, NX.lerp(ay1, by1, 0.5), 0.5);
            } else {
              o += seg(x1, y1, x2, y2, st[k] ? GOOD : 'var(--kraft)');
              if (st[k]) { const mx = (x1 + x2) / 2, my = (y1 + y2) / 2; o += `<rect x="${f(mx - 13)}" y="${f(my - 6)}" width="26" height="12" rx="2" fill="var(--sheet)" stroke="var(--line)" transform="rotate(-25 ${f(mx)} ${f(my)})"/>`; }
            }
            o += NX.token(x2, fy + 24, k, { r: 14, size: 14, fill: LEG[k][1] }) + L(x2, fy + 58, LEG[k][0], { size: 13, fill: st[k] === 2 ? RD : IN });
          });
          o += `<g transform="translate(0 ${drop}) rotate(${rot} ${f(sx)} ${seatY})"><ellipse cx="${f(sx + 3)}" cy="${seatY + 5}" rx="${f(sp * 0.85)}" ry="17" fill="var(--shade)"/><ellipse cx="${f(sx)}" cy="${seatY}" rx="${f(sp * 0.85)}" ry="17" fill="var(--kraft)"/><ellipse cx="${f(sx)}" cy="${seatY - 4}" rx="${f(sp * 0.85 - 8)}" ry="10" fill="#fff" opacity=".18"/></g>`;
          o += L(sx, top + 4, 'your service', M13);
        } else {
          o += wide ? NX.crane(W - 110, 156, { scale: 1.6 }) + NX.bubble(W - 400, 40, 250, 'Who can do what to which asset?', { px: W - 140, py: 136 }) : NX.crane(W - 46, 282, { scale: 1.3 }) + NX.bubble(pad, 216, W - 2 * pad - 80, 'Who can do what to which asset?', { px: W - 84, py: 284 });
        }
        ctx.setH(wide ? (s >= 2 ? 372 : s === 1 ? 286 : 236) : s >= 2 ? 606 : s === 1 ? 452 : 306);
        ctx.draw(o);
        const nm = (k) => LEG[k][0].toLowerCase(), cut = ['C', 'I', 'A'].filter((k) => st[k] === 2).map(nm), act1 = T.filter((t) => hot(t.k));
        if (b) ctx.say(`Flood: 50,000 requests a second against room for 1,000, so only ${Math.round((1000 / 50300) * 100)}% of real requests get through. Data read: 0. Data changed: 0. Availability: down.`);
        else if (s === 0) ctx.say('Three assets: customer sessions, customer data and the admin console. Customers come from the internet, the admin from inside.');
        else if (s === 1) ctx.say('All three legs stand: confidentiality, integrity and availability.');
        else if (s === 2) ctx.say('Four places where something could go wrong. Each threat aims at particular legs (C, I, A).');
        else if (!act1.length) ctx.say('No threats switched on. Pick one with the buttons below.');
        else { const nmz = list(act1.map((t) => t.n)); ctx.say(`${nmz} on: ${cut.length ? list(cut) + ' cut' : 'every leg holds'}${cov ? `, thanks to ${list(act1.map((t) => t.c))}` : ''}.`); }
      }
      return { render: paint };
    },
  });

  /* ------------------------------------------------------------------ sec.crypto */
  NX.register({
    id: 'sec.crypto',
    title: 'How keys, padlocks and fingerprints protect data',
    hook: 'A lockbox with one shared key is fast, but the key has to travel first. A padlock anyone can snap shut, that only its owner can open, solves the trip; a fingerprint shows whether anything was changed.',
    steps: [
      { t: 'One key locks and unlocks', x: 'Symmetric ciphers such as AES use the same key K to lock and unlock. They are fast enough for whole disks and video calls, but Bob needs K first, and sending K in the open hands it to anyone listening.' },
      { t: 'A padlock anyone can close', x: 'Public-key cryptography splits the key in two. Bob hands out open padlocks (his public key); anyone can snap one shut, but only his private key, which never leaves him, opens it. It is far slower, so it guards small things such as keys.' },
      { t: 'Agree a key in public', x: 'Key agreement builds a shared secret from numbers swapped in the open. Each side keeps a private number and sends only g raised to it, mod p. Both reach the same K; Eve sees every message but cannot work back at real sizes (2048-bit numbers or elliptic curves; tiny ones here).' },
      { t: 'A hash is a fingerprint, not a lock', x: 'SHA-256 turns any input into 256 bits. Change one character and about half the bits flip. There is no key and no way back, so hashing is not encryption: it proves data is unchanged, it does not hide it.' },
      { t: 'The mode matters as much as the key', x: 'A block cipher encrypts fixed-size blocks. Chained modes such as CBC, or counter-based GCM, make each block depend on more than its own contents, so repeated blocks come out different and the picture turns to noise.' },
    ],
    brk: { label: 'use ECB mode', x: 'ECB encrypts every block on its own with the same key, so identical blocks give identical ciphertext. The padlock outline survives encryption, and a new or longer key only changes the colours: the weakness is the mode, not the key length.' },
    mount(ctx) {
      let msg = 'meet at 9', pos = 8, a = 6, b = 15, key = 7;
      const P = 23, G = 5, sup = (n) => String(n).replace(/\d/g, (d) => '⁰¹²³⁴⁵⁶⁷⁸⁹'[d]), mp = (x, e) => { let r = 1; for (let i = 0; i < e; i++) r = (r * x) % P; return r; };
      const go = (i) => (ctx.step === i ? ctx.redraw() : ctx.go(i)), short = (q, n = 12) => (q.length > n ? q.slice(0, n - 1) + '…' : q);
      ctx.input('Message to hash', 'type a message', (v) => { msg = v.slice(0, 20); pos = msg.length - 1; go(3); }, { button: 'Hash it', max: 20 });
      ctx.button('Change one letter', () => { pos = (pos + 1) % msg.length; go(3); });
      ctx.button('New secrets', () => { do { a = 2 + Math.floor(Math.random() * 20); b = 2 + Math.floor(Math.random() * 20); } while (a === b || (a * b) % 22 === 0); go(2); });
      ctx.button('New key', () => { key = 1 + ((key * 37 + 11) % 991); go(4); });
      const flip = (c) => (/\d/.test(c) ? String((+c + 9) % 10) : /[a-y]/i.test(c) ? String.fromCharCode(c.charCodeAt(0) + 1) : /z/i.test(c) ? 'a' : c === ' ' ? '_' : 'x');
      const PIC = [];
      for (let y = 0; y < 16; y++) for (let x = 0; x < 24; x++) {
        const dx = x - 11.5, r = Math.hypot(dx, y - 7.5), body = x >= 5 && x <= 18 && y >= 7 && y <= 14, hole = Math.hypot(dx, y - 9.6) <= 1.9 || (Math.abs(dx) <= 0.5 && y >= 10 && y <= 12);
        PIC.push(body ? (hole ? 2 : 1) : y <= 7 && r >= 3.2 && r <= 5.7 ? 1 : 0);
      }
      const mix = (h) => { h ^= h >>> 16; h = Math.imul(h, 0x85ebca6b); h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35); h ^= h >>> 16; return h >>> 0; };
      const enc = (ecb) => { const out = []; let prev = mix(key * 31 + 7); for (let i = 0; i < PIC.length; i += 4) { const p = PIC[i] | (PIC[i + 1] << 2) | (PIC[i + 2] << 4) | (PIC[i + 3] << 6), c = mix(((ecb ? p : p ^ prev) ^ Math.imul(key, 0x9e3779b1)) >>> 0); out.push(c); prev = c; } return out; };
      const bits = (hex) => hex.split('').flatMap((h) => { const v = parseInt(h, 16); return [8, 4, 2, 1].map((m) => (v & m ? 1 : 0)); });
      const grid = (x, y, cs, cols, cells, gap = 0) => cells.map((c, i) => `<rect x="${f(x + (i % cols) * cs)}" y="${f(y + Math.floor(i / cols) * cs)}" width="${cs - gap}" height="${cs - gap}" fill="${c}"/>`).join('');
      function paint() {
        const W = ctx.w, wide = W >= NX.WIDE, pad = wide ? 28 : 14, s = ctx.step, mid = W / 2, ecb = ctx.broken, ax = pad + 34, bp = W - pad - 34;
        const A = mp(G, a), B = mp(G, b), K = mp(B, a), cw = wide ? 250 : (W - 2 * pad) / 2 - 8, cy = 124, bc = W - pad - cw;
        let o = `<line x1="${ax + 40}" y1="62" x2="${bp - 40}" y2="62" stroke="var(--kraft)" stroke-width="4" stroke-dasharray="1 9" stroke-linecap="round"/>` + person(ax, 40, 'Alice', BLUE) + person(bp, 40, 'Bob', TEAL);
        const col = (x, rows) => rows.map((r, i) => { const y = cy + i * 28; return (r.i ? r.i(x + 12, y - 5) : '') + L(x + (r.i ? 40 : 0), y, r.t, { ...S13, fill: r.c || IN }); }).join('');
        const eve = (rows) => { const ex = wide ? mid : pad + 24, ey = wide ? 130 : 262; let g = person(ex, ey, 'Eve', '#6d6056'); if (wide) g += `<line x1="${mid}" y1="70" x2="${mid}" y2="${ey - 14}" stroke="var(--mute)" stroke-width="2" stroke-dasharray="3 5"/>`; return g + rows.map((r, i) => (r.i ? r.i(ex + 40, ey - 6 + i * 22) : '') + L(ex + (r.i ? 68 : 34), ey + i * 22, r.t, { ...S13, fill: r.c || IN })).join(''); };
        const m = short(msg, 10);
        if (s === 0) {
          const ct = sha256('K|' + msg).slice(0, 8);
          o += lockI(mid - 62, 54, GOLD, false, 0.8) + pill(mid, 46, ct + '…', { anchor: 'middle', font: 'm', size: 13, fill: INK });
          o += col(pad, [{ i: (x, y) => keyI(x, y, GOLD, 0.8), t: 'key K' }, { t: `locks "${m}"` }]) + col(bc, [{ i: (x, y) => keyI(x, y, GOLD, 0.8), t: 'same key K' }, { t: 'unlocks it' }]);
          o += eve([{ i: (x, y) => keyI(x, y, RED, 0.7), t: 'K had to travel to Bob,', c: RD }, { t: 'so Eve may have a copy' }]);
        } else if (s === 1) {
          o += NX.arrow(bp - 46, 36, ax + 46, 36, { color: TEAL, dash: '6 5' }) + lockI(mid, 36, TEAL, true, 0.8) + NX.arrow(ax + 46, 86, bp - 46, 86, { color: ctx.color }) + lockI(mid, 82, TEAL, false, 0.8);
          o += col(pad, [{ i: (x, y) => lockI(x + 2, y, TEAL, false, 0.7), t: 'shuts it on' }, { t: `"${m}"` }]) + col(bc, [{ i: (x, y) => lockI(x + 2, y, TEAL, true, 0.7), t: 'public padlock' }, { i: (x, y) => keyI(x, y, IN, 0.8), t: 'private key' }, { t: 'never leaves Bob' }]);
          o += eve([{ i: (x, y) => lockI(x + 6, y, TEAL, true, 0.7), t: 'has a padlock copy:' }, { t: 'can lock, cannot open' }]);
        } else if (s === 2) {
          o += pill(mid, 22, 'public: 5 and 23', { anchor: 'middle', size: 13 }) + NX.arrow(ax + 46, 88, mid - 20, 88, { color: BLUE }) + NX.token(mid - 46, 88, String(A), { r: 13, size: 13, fill: BLUE }) + NX.arrow(bp - 46, 88, mid + 20, 88, { color: TEAL }) + NX.token(mid + 46, 88, String(B), { r: 13, size: 13, fill: TEAL });
          const pk = (x) => keyI(x + 12, cy + 79, GOLD, 0.8) + L(x + 40, cy + 84, `shared K = ${K}`, S14);
          o += col(pad, [{ t: `secret a = ${a}`, c: RD }, { t: `A = 5${sup(a)} mod 23 = ${A}` }, { t: `K = ${B}${sup(a)} mod 23 = ${K}` }]) + pk(pad);
          o += col(bc, [{ t: `secret b = ${b}`, c: RD }, { t: `B = 5${sup(b)} mod 23 = ${B}` }, { t: `K = ${A}${sup(b)} mod 23 = ${K}` }]) + pk(bc);
          o += eve([{ t: `sees 5, 23, ${A} and ${B}` }, { t: `but never a, b or K = ${K}`, c: RD }]);
        } else {
          const cs = s === 3 ? (wide ? 12 : 9) : wide ? (W >= 900 ? 14 : 10) : 6, cols = s === 3 ? 16 : 24, gw = cs * cols, gh = cs * 16, gy = 150, g1 = wide ? pad + 30 : pad, g2 = wide ? g1 + gw + 80 : W - pad - gw;
          const side = W - pad - (g2 + gw) >= 240, ix = side ? g2 + gw + 40 : g1, iy = side ? gy + 24 : gy + gh + (s === 3 ? 52 : 34), info = [];
          if (s === 3) {
            const m2 = msg.slice(0, pos) + flip(msg[pos] || 'a') + msg.slice(pos + 1), h1 = sha256(msg), h2 = sha256(m2), b1 = bits(h1), b2 = bits(h2), diff = b1.filter((v, i) => v !== b2[i]).length;
            o += pill(mid, 22, `"${m}"`, { anchor: 'middle', size: 13, font: 'm' }) + pill(mid, 74, 'SHA-256 ' + h1.slice(0, 8) + '…', { anchor: 'middle', size: 13, font: 'm', fill: INK });
            [[g1, msg, b1, h1], [g2, m2, b2, h2]].forEach(([x, q, bb, hh], k) => { o += L(x, gy - 14, `"${short(q, wide ? 22 : 15)}"`, { ...S13, font: 'm' }) + NX.sheet(x - 5, gy - 5, gw + 10, gh + 10, { stroke: LN }) + grid(x, gy, cs, 16, bb.map((v, i) => (k && v !== b1[i] ? RED : v ? IN : 'var(--tint)')), 1) + L(x, gy + gh + 22, hh.slice(0, 16) + '…', { ...S13, font: 'm', fill: MU }); });
            info.push([`${diff} of 256 bits differ (red)`, 15], ['no key, no way back,', 13], ['always 256 bits long', 13]);
            ctx.say(`"${msg}" vs "${m2}": one character changed, ${diff} of 256 bits differ (${Math.round(diff / 2.56)}%).`);
          } else {
            const cb = enc(ecb), cells = [], PC = ['#e9dcc3', ctx.color, INK], u = new Set(cb).size;
            cb.forEach((c) => { const col = `hsl(${c % 360},${34 + ((c >>> 9) % 22)}%,${50 + ((c >>> 17) % 18)}%)`; for (let j = 0; j < 4; j++) cells.push(col); });
            o += pill(mid, 22, 'padlock picture', { anchor: 'middle', size: 13 }) + pill(mid, 74, `AES-${ecb ? 'ECB' : 'CBC'}, key ${key}`, { anchor: 'middle', size: 13, fill: ecb ? RED : INK });
            o += L(g1, gy - 14, 'plain picture', S13) + L(g2, gy - 14, `Eve sees: ${ecb ? 'ECB' : 'CBC'}`, { ...S13, fill: ecb ? RD : IN });
            o += NX.sheet(g1 - 5, gy - 5, gw + 10, gh + 10) + grid(g1, gy, cs, 24, PIC.map((v) => PC[v])) + NX.arrow(g1 + gw + 10, gy + gh / 2, g2 - 10, gy + gh / 2, { color: ctx.color }) + NX.sheet(g2 - 5, gy - 5, gw + 10, gh + 10, { stroke: ecb ? RED : null }) + grid(g2, gy, cs, 24, cells);
            info.push([`${u} distinct blocks out of ${cb.length}`, 15], [ecb ? 'same block in, same block out' : 'each block mixes in the last', 13], ['one colour = one toy 4-pixel block', 13]);
            ctx.say(ecb ? `ECB: ${cb.length} blocks but only ${u} distinct ciphertext blocks, so the repeats keep the outline. Key ${key} only changes the colours.` : `CBC: each block mixes in the one before, so all ${u} of ${cb.length} ciphertext blocks are distinct and no outline survives.`);
          }
          info.forEach(([t, sz], i) => { o += L(ix, iy + i * 24, t, { anchor: 'start', size: sz, fill: i ? MU : IN }); });
          ctx.setH(side ? gy + gh + 44 : iy + 3 * 24 + 4);
          ctx.draw(o);
          return;
        }
        ctx.setH(wide ? 228 : 330);
        ctx.draw(o);
        if (s === 0) ctx.say(`Same key K at both ends: "${msg}" locks into ${sha256('K|' + msg).slice(0, 8)}… and back again. K had to reach Bob first.`);
        else if (s === 1) ctx.say("Anyone can close Bob's padlock; only his private key opens it. Eve's copy of the padlock opens nothing.");
        else ctx.say(`Alice: ${B}${sup(a)} mod 23 = ${K}. Bob: ${A}${sup(b)} mod 23 = ${K}. Eve saw 5, 23, ${A} and ${B}, never ${K}.`);
      }
      return { render: paint };
    },
  });

  /* ------------------------------------------------------------------ sec.pki */
  NX.register({
    id: 'sec.pki',
    title: 'How a browser decides to trust a certificate',
    hook: 'A certificate is a letter of introduction sealed in wax. Your browser trusts a seal only if it can follow the seals, link by link, back to one of the few roots it carried from the start.',
    steps: [
      { t: 'A certificate ties a name to a key', x: 'The site sends a certificate: its name, its public key and the dates it is valid, sealed with a digital signature from the certificate authority (CA) that issued it.' },
      { t: 'Every seal comes from the link above', x: 'An issuing CA sealed the site certificate, and a root CA sealed the issuer. The root seals itself, so it is trusted only because a copy ships in your browser or operating system trust store.' },
      { t: 'The browser checks every link', x: 'It verifies each seal with the public key one link up, follows the chain to a root in its store, then checks that the name matches the address and today falls inside the dates. Change the address or the clock to fail a check.' },
      { t: 'Only then does data flow', x: 'The server proves it holds the private key behind the certificate, both sides agree a session key, and everything after travels encrypted. TLS protects the trip only: once data arrives it is decrypted, so stored data needs its own protection.' },
      { t: 'A middleman cannot forge a seal', x: 'On a hostile network an attacker can answer instead of the shop and present their own certificate for shop.example. Its seal traces to no root in the store, so the browser stops. A padlock proves who you are talking to, not that they are honest.' },
    ],
    brk: { label: 'trust a self-signed certificate', x: "Clicking through the warning trusts the attacker's self-signed certificate. The browser builds its tunnel to the attacker, who decrypts everything, reads the password and re-encrypts it to the real shop. Both halves look encrypted; neither protects you." },
    mount(ctx) {
      let host = 'shop.example', mon = 11;
      const MN = 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' '), md = (m) => `${MN[m % 12]} ${2026 + Math.floor(m / 12)}`, V0 = 2, V1 = 14;
      const go = (i) => (ctx.step === i ? ctx.redraw() : ctx.go(i));
      ctx.input('Address', 'type an address', (v) => { const h = v.toLowerCase().replace(/^https?:\/\//, '').replace(/[^a-z0-9.-]/g, '').slice(0, 22); if (h) host = h; go(2); }, { button: 'Visit' });
      const sl = ctx.slider('Clock', 0, 24, mon, (v) => { mon = v; go(2); }, { fmt: md });
      ctx.button('Reset', () => { host = 'shop.example'; mon = 11; sl.value = '11'; if (sl.nextElementSibling) sl.nextElementSibling.textContent = md(11); ctx.redraw(); });
      function paint() {
        const W = ctx.w, wide = W >= NX.WIDE, pad = wide ? 28 : 14, s = ctx.step, b = ctx.broken, mitm = s >= 4;
        const nOK = host === 'shop.example', dOK = mon >= V0 && mon <= V1, chainOK = nOK && dOK, good = s < 2 ? null : mitm ? b : chainOK;
        let o = NX.sheet(pad, 12, W - 2 * pad, 40, { r: 20, stroke: LN }) + lockI(pad + 24, 30, good === false ? RED : good ? GOOD : FADE, good === false, 0.8) + L(pad + 44, 37, 'https://' + host, { ...S14, font: 'm', halo: false });
        if (wide && good != null) o += L(W - pad - 18, 37, good ? 'padlock shown' : mitm ? 'warning: not trusted' : 'warning: check failed', { anchor: 'end', size: 13, fill: good ? 'var(--good)' : RD, halo: false });
        const C = [
          { t: 'Root CA', l: ['signed by itself'], k: 'R', kc: BLUE, s: 'R' },
          { t: 'Issuing CA', l: ['signed by Root CA'], k: 'I', kc: TEAL, s: 'R' },
          { t: 'shop.example', l: ['signed by Issuing CA', `valid ${md(V0)} – ${md(V1)}`], k: 'S', kc: ctx.color, s: 'I' },
        ];
        const SC = { R: BLUE, I: TEAL, M: INK }, chk = s === 2 || s === 3;
        const sw = 112, gap = 34, cw = wide ? (W - 2 * pad - sw - 3 * gap) / 3 : W - 2 * pad, wch = Math.floor((cw - (wide ? 24 : 124)) / 7.6);
        const lines = C.map((c) => c.l.flatMap((t) => NX.wrap(t, wch))), nl = Math.max(...lines.map((x) => x.length)), ch = wide ? 30 + 20 + nl * 18 + 44 : 82;
        const pos = (i) => (wide ? [pad + sw + gap + i * (cw + gap), 72] : [pad, s === 0 ? 66 : 124 + i * 102]);
        const card = (i, op) => {
          const c = C[i], [x, y] = pos(i), ky = wide ? y + ch - 24 : y + 50, kx = wide ? x + cw - 54 : x + cw - 104, sx = wide ? x + 28 : x + cw - 30, sy = wide ? y + ch - 26 : y + 48;
          let g = NX.sheet(x, y, cw, ch, { stroke: LN }) + `<path d="M${f(x)},${f(y + 6)} a6,6 0 0 1 6,-6 h${f(cw - 12)} a6,6 0 0 1 6,6 v22 h${f(-cw)} z" fill="${c.kc}"/>` + L(x + 12, y + 20, c.t, { ...S14, fill: NX.onCol(c.kc), halo: false });
          lines[i].forEach((t, j) => { g += L(x + 12, y + 48 + j * 18, t, { ...S13, fill: chk && i === 2 && j > 0 && !dOK ? RD : IN }); });
          g += keyI(kx, ky, c.kc, 0.8) + L(kx + 34, ky + 5, c.k, S13) + seal(sx, sy, 17, SC[c.s], c.s);
          if (chk) g += NX.tick(sx + 18, sy - 16, 0.55);
          return `<g opacity="${op}">${g}</g>`;
        };
        let ty;
        if (s === 0) {
          o += card(2, 1);
          if (wide) o += NX.bubble(pad, 84, 290, 'A certificate says: this public key belongs to this name.', { px: pad + 300, py: 150 }) + NX.crane(pad + 330, 170, { scale: 1.5 });
          ctx.setH(wide ? 72 + ch + 24 : 162);
        } else if (wide || s <= 2) {
          if (wide) {
            o += NX.sheet(pad, 72, sw, ch, { fill: 'var(--tint)', stroke: LN, dash: '5 4' }) + L(pad + sw / 2, 94, 'trust store', M13);
            [['R', BLUE], ['X', PLUM], ['Y', '#a8794c']].forEach(([t, c], i) => { o += seal(pad + 22 + i * 34, 72 + ch / 2 + 6, 13, c, t); });
            o += L(pad + sw / 2, 72 + ch - 14, 'built in', M13);
          } else {
            o += NX.sheet(pad, 66, W - 2 * pad, 44, { fill: 'var(--tint)', stroke: LN, dash: '5 4' }) + L(pad + 12, 93, 'trust store', { ...S13, fill: MU });
            [['R', BLUE], ['X', PLUM], ['Y', '#a8794c']].forEach(([t, c], i) => { o += seal(W - pad - 26 - i * 36, 88, 13, c, t); });
          }
          const op = mitm ? 0.45 : 1;
          [0, 1, 2].forEach((i) => { o += card(i, op); });
          [[2, 1], [1, 0]].forEach(([i, j]) => {
            const [xi, yi] = pos(i), [xj, yj] = pos(j);
            if (wide) { o += NX.arrow(xi + 28, yi + ch + 4, xj + cw - 44, yj + ch + 4, { curve: -24, color: MU, op }); if (s <= 2) o += L((xi + 28 + xj + cw - 44) / 2, yi + ch + 36, `checked with key ${C[j].k}`, M13); }
            else o += NX.arrow(xi + cw - 30, yi - 2, xj + cw - 92, yj + ch + 2, { color: MU, head: 8 });
          });
          if (wide) o += NX.arrow(pos(0)[0] + 28, 72 + ch + 4, pad + 22, 72 + ch + 4, { curve: -18, color: MU, op: mitm ? 0.45 : 1 });
          if (s === 2) {
            const CK = [['root in store', true], ['seals verify', true], ['name matches', nOK], ['dates valid', dOK]], cols = W >= 1000 ? 4 : 2, cwk = (W - 2 * pad) / cols, ky0 = wide ? 72 + ch + 52 : 438;
            CK.forEach(([t, ok], i) => { const x = pad + (i % cols) * cwk, y = ky0 + Math.floor(i / cols) * 32; o += (ok ? NX.tick(x + 14, y + 12, 0.75) : NX.crack(x + 14, y + 12, 0.55)) + L(x + 34, y + 18, t, { ...S14, fill: ok ? IN : RD }); });
            ctx.setH(ky0 + (cols === 4 ? 40 : 72));
          } else if (s === 1) ctx.setH(wide ? 72 + ch + 52 : 434);
          ty = wide ? 72 + ch + 34 : 0;
        } else {
          [0, 1, 2].forEach((i) => { const x = pad + 36 + i * ((W - 2 * pad - 72) / 2); o += seal(x, 86, 15, i ? SC[C[i].s] : BLUE, C[i].s) + L(x, 124, C[i].t, { size: 13 }) + (i ? NX.arrow(x - 26, 86, x - (W - 2 * pad - 72) / 2 + 26, 86, { color: MU, head: 8 }) : '') + (!mitm ? NX.tick(x + 16, 70, 0.5) : ''); });
          ty = 146;
        }
        if (s >= 3) {
          const lx = wide ? pad : pad - 6, sxv = W - pad - (wide ? 62 : 52), x1 = lx + (wide ? 96 : 88), x2 = sxv - 10, mx = W / 2, tun = (xa, xb, c, dash) => `<rect x="${f(xa)}" y="${ty + 62}" width="${f(xb - xa)}" height="32" rx="16" fill="${c}" fill-opacity=".16" stroke="${c}" stroke-width="3"${dash ? ' stroke-dasharray="6 5"' : ''}/>`;
          o += NX.sheet(lx + 6, ty + 52, 80, 54, { fill: INK }) + `<rect x="${lx + 12}" y="${ty + 58}" width="68" height="42" rx="3" fill="${NX.mix(BLUE, '#ffffff', 0.35)}"/><path d="M${lx},${ty + 110} h92 l-8,9 h-76 z" fill="var(--kraft)"/>` + L(lx + 46, ty + 142, 'your browser', { size: 13 });
          o += NX.sheet(sxv, ty + 40, 60, 84, { fill: 'var(--tint)', stroke: LN }) + [0, 1, 2].map((i) => `<rect x="${sxv + 10}" y="${ty + 52 + i * 22}" width="40" height="10" rx="3" fill="var(--line)"/>`).join('') + L(W - pad, ty + 142, 'shop.example', { anchor: 'end', size: 13 });
          const notes = [];
          if (!mitm) {
            if (chainOK) { o += tun(x1, x2, ctx.color) + keyI(x1 + 14, ty + 78, GOLD, 0.7) + keyI(x2 - 34, ty + 78, GOLD, 0.7) + pill(mx, ty + 64, '9f2c41ab…', { anchor: 'middle', size: 13, font: 'm', fill: INK }); notes.push('Seal checks passed and a fresh session key encrypts the trip.', 'TLS stops at the server: stored data needs its own encryption.'); }
            else { o += tun(x1, x2, FADE, 1) + NX.crack(mx, ty + 78, 0.9); notes.push('A check failed, so the browser stops before any data flows.'); }
          } else {
            o += NX.sheet(mx - 84, ty - 8, 168, 54, { stroke: RED }) + L(mx - 74, ty + 13, 'shop.example', S14) + L(mx - 74, ty + 33, 'signed by itself', { ...S13, fill: RD }) + seal(mx + 62, ty + 19, 14, INK, 'M');
            o += person(mx, ty + 64, '', RED) + L(mx, ty + 142, 'attacker', { size: 13, fill: RD });
            if (b) { o += tun(x1, mx - 24, ctx.color) + tun(mx + 24, x2, ctx.color) + pill(mx, ty + 150, 'password=tulip42', { anchor: 'middle', size: 13, font: 'm', fill: RED }); notes.push('The attacker decrypts, reads and re-encrypts. Both halves look secure.'); }
            else { o += tun(x1, mx - 24, FADE, 1) + NX.crack((x1 + mx - 24) / 2, ty + 78, 0.8); notes.push('Seal M is in no trust store: the browser refuses to connect.'); }
          }
          const nw = Math.floor((W - 2 * pad) / 7.6);
          notes.flatMap((t) => NX.wrap(t, nw)).forEach((t, i) => { o += L(W / 2, ty + (mitm && b ? 202 : 172) + i * 20, t, { size: 13, fill: mitm && b ? RD : MU }); });
          ctx.setH(ty + (mitm && b ? 202 : 172) + notes.flatMap((t) => NX.wrap(t, nw)).length * 20);
        }
        ctx.draw(o);
        const fails = [!nOK && `${host} is not shop.example, so the name check fails`, !dOK && `${md(mon)} is outside ${md(V0)} – ${md(V1)}, so the date check fails`].filter(Boolean);
        if (s === 0) ctx.say(`The certificate binds the name shop.example to public key S, sealed by Issuing CA, valid ${md(V0)} – ${md(V1)}.`);
        else if (s === 1) ctx.say("shop.example's seal comes from Issuing CA, whose seal comes from Root CA, whose copy sits in the trust store.");
        else if (s === 2) ctx.say(fails.length ? fails.join('; ') + '.' : `All four checks pass for ${host} on ${md(mon)}: the padlock is shown.`);
        else if (s === 3) ctx.say(chainOK ? 'Chain checked, then a session key is agreed: on the wire there is only ciphertext such as 9f2c41ab….' : 'A check failed, so no tunnel is built and nothing is sent.');
        else ctx.say(b ? "You trusted the attacker's own seal: they decrypt password=tulip42, read it and pass it on. The padlock still shows." : "The attacker's certificate is signed by itself and seal M is in no trust store, so the connection is stopped.");
      }
      return { render: paint };
    },
  });

  /* ------------------------------------------------------------------ sec.access */
  NX.register({
    id: 'sec.access',
    title: 'How logins and permissions guard every door',
    hook: 'An office with a front desk and keycard doors. The desk checks your ID once and hands you a badge; after that, every door reads the badge and decides for itself whether to open.',
    steps: [
      { t: 'Authentication: prove who you are', x: 'The desk wants two different kinds of proof: something you know (a password) and something you have (a code from an app on your phone). Pass both and you get a badge, a session token that expires.' },
      { t: 'Authorization: what the badge opens', x: 'Knowing who you are is not the same as allowing everything. Each door checks the badge against a policy before it opens, so the same login desk leads to different doors for different people.' },
      { t: 'Roles hold the permissions', x: 'Instead of listing doors person by person, give each role a set of permissions and give people roles. The grid of roles and doors is the whole policy, and it can be reviewed at a glance.' },
      { t: 'Least privilege limits the blast radius', x: 'Accounts get phished; one-time codes can be phished too, and text-message codes can be stolen by moving the phone number. When that happens, the attacker gets only the doors that role opens, so small roles mean small breaches.' },
      { t: 'Admin rights only when needed', x: 'Even admins work as normal users day to day. Full rights are granted for one task, with approval and a time limit, and then expire, so a stolen admin password is not a master key.' },
    ],
    brk: { label: 'give everyone admin', x: 'Every role now opens every door. Phish any single account, even support, and the attacker walks into payroll, the servers and user management: one stolen password, total breach. Convenience became the blast radius.' },
    mount(ctx) {
      const U = [['Sam', 0], ['Ria', 1], ['Lee', 2], ['Ana', 3]], RO = [['Support', CORAL], ['Finance', GOLD], ['Developer', TEAL], ['Admin', PLUM]];
      const DOORS = ['Orders', 'Refunds', 'Customers', 'Payroll', 'Servers', 'Users'], POL = [[1, 1, 1, 0, 0, 0], [0, 1, 0, 1, 0, 0], [0, 0, 0, 0, 1, 0], [1, 1, 1, 1, 1, 1]];
      let who = 0, phish = false, elev = false;
      const ub = U.map(([n], i) => ctx.button(n, () => { who = i; ctx.redraw(); }, { pressed: i === 0 }));
      const pb = ctx.button('Phish this account', () => { phish = !phish; if (ctx.step < 3) ctx.go(3); else ctx.redraw(); }, { pressed: false });
      const eb = ctx.button('Ana: request admin', () => { elev = !elev; who = 3; if (ctx.step < 4) ctx.go(4); else ctx.redraw(); }, { pressed: false });
      const clock = (x, y) => `<circle cx="${f(x)}" cy="${f(y)}" r="9" fill="var(--sheet)" stroke="${PLUM}" stroke-width="2.5"/><path d="M${f(x)},${f(y - 5)} V${f(y)} H${f(x + 4)}" fill="none" stroke="${PLUM}" stroke-width="2.2" stroke-linecap="round"/>`;
      function paint() {
        const W = ctx.w, side = W >= 900, pad = W >= 720 ? 28 : 14, s = ctx.step, b = ctx.broken;
        const ph = s >= 3 && (phish || b), role = who === 3 && s >= 4 && !elev ? 2 : U[who][1], perm = (r, d) => b || POL[r][d] === 1;
        const open = DOORS.map((_, d) => perm(role, d)), n = open.filter(Boolean).length, name = U[who][0], [rn, rc] = RO[role];
        ub.forEach((x, i) => x.setAttribute('aria-pressed', String(i === who))); pb.setAttribute('aria-pressed', String(ph)); eb.setAttribute('aria-pressed', String(elev && s >= 4));
        const px = pad + 30, dx = pad + (side ? 170 : 150), bw = 150, bx = side ? pad + 170 : W - pad - bw;
        let o = person(px, 44, name, ph ? RED : rc) + L(px, 114, ph ? 'attacker' : rn, { size: 13, fill: ph ? RD : MU });
        o += NX.arrow(px + 26, 62, dx - 64, 76, { color: MU }) + `<rect x="${dx - 60}" y="74" width="120" height="22" rx="4" fill="var(--kraft)"/>` + NX.crane(dx, 64, { scale: 1.2 }) + L(dx, 116, 'front desk', M13);
        ['password', 'app code'].forEach((t, i) => { const y = 132 + i * 34; o += pill(pad, y, t, { size: 13, stroke: ph ? RED : null }) + NX.tick(pad + pw(t, 13) + 14, y + 13, 0.6) + (ph ? L(pad + pw(t, 13) + 30, y + 18, 'phished', { ...S13, fill: RD }) : ''); });
        o += NX.sheet(bx, 132, bw, 64, { stroke: ph ? RED : LN, sw: ph ? 3 : 2 }) + `<path d="M${bx},${138} a6,6 0 0 1 6,-6 h${bw - 12} a6,6 0 0 1 6,6 v18 h${-bw} z" fill="${rc}"/>` + L(bx + 10, 149, `badge: ${name}`, { ...S13, fill: NX.onCol(rc), halo: false }) + L(bx + 10, 172, `role: ${rn}`, S13) + L(bx + 10, 190, ph ? 'held by attacker' : s >= 4 && who === 3 && elev ? 'admin: 1 h left' : 'expires in 8 h', { ...S13, fill: ph ? RD : MU });
        let H = 212;
        const door = (x, y, h, op, hot) => `<rect x="${x}" y="${y}" width="22" height="${h}" rx="2" fill="var(--ink)" opacity=".8"/>` + (op ? `<path d="M${x},${y} l11,5 v${h - 10} l-11,5 z" fill="${hot ? RED : GOOD}"/>` : `<rect x="${x}" y="${y}" width="22" height="${h}" rx="2" fill="var(--kraft)"/><circle cx="${x + 16}" cy="${y + h / 2}" r="2.2" fill="${INK}"/>`);
        if (side && s >= 1) { o += L(pad, 244, ph ? 'blast radius' : 'this badge opens', { ...S13, fill: ph ? RD : MU }) + L(pad, 286, `${n} of 6`, { anchor: 'start', size: 30, font: 'd', fill: ph ? RD : IN }); open.forEach((op, i) => { o += door(pad + 120 + i * 32, 256, 32, op, ph && op); }); }
        if (s >= 1) {
          const mx = side ? pad + 370 : pad, my = side ? 30 : 236, rh = side ? 40 : 34, c0 = mx + (side ? 150 : 118), cwd = (W - pad - c0) / 4, names = cwd >= 84;
          if (s >= 2) RO.forEach(([r, c], j) => { const x = c0 + j * cwd + cwd / 2; if (j === role) o += `<rect x="${f(c0 + j * cwd + 3)}" y="${my - 18}" width="${f(cwd - 6)}" height="${6 * rh + 30}" rx="8" fill="${c}" fill-opacity=".18"/>`; o += names ? L(x, my + 2, r, { size: 13 }) : NX.token(x, my - 3, r[0], { r: 12, size: 13, fill: c }); });
          DOORS.forEach((d, i) => {
            const y = my + 14 + i * rh, op = open[i], hot = ph && op, h = rh - 10;
            o += door(mx + 4, y + 4, h, op, hot);
            o += L(mx + 36, y + rh / 2 + 4, d, { ...S14, fill: hot ? RD : op ? IN : MU });
            if (s >= 2) RO.forEach((_, j) => { const x = c0 + j * cwd + cwd / 2, cy = y + rh / 2 - 1; o += perm(j, i) ? (j === 3 && s >= 4 && !b ? clock(x, cy) : NX.tick(x, cy, 0.5)) : `<circle cx="${f(x)}" cy="${f(cy)}" r="3" fill="var(--line)"/>`; });
          });
          H = my + 14 + 6 * rh;
          if (s >= 3 && !side) { o += L(mx, H + 22, ph ? `blast radius: ${n} of 6 doors` : `${n} of 6 doors open`, { anchor: 'start', size: 15, fill: ph ? RD : IN }); H += 34; }
          else H += 8;
          if (side) H = Math.max(H, 306);
        }
        ctx.setH(H);
        ctx.draw(o);
        const opened = DOORS.filter((_, i) => open[i]);
        if (s === 0) ctx.say(`${name} passes both checks, password and app code, and gets a badge for 8 hours.`);
        else if (s >= 3 && b) ctx.say(`Everyone is admin: the attacker with ${name}'s password and code opens 6 of 6 doors, including Payroll, Servers and Users.`);
        else if (b) ctx.say(`Everyone is admin: ${name}'s badge opens all 6 doors.`);
        else if (s === 1) ctx.say(`${name}'s badge (${rn}) opens ${n} of 6 doors: ${list(opened)}.`);
        else if (s === 2) ctx.say(`${name} has the ${rn} role, so ${n} of 6 doors open. Change the role's column and everyone in it changes at once.`);
        else if (s === 3) ctx.say(ph ? `Attacker phished ${name}'s password and code: ${n} of 6 doors (${list(opened)}). The other ${6 - n} stay shut.` : `Press "Phish this account" to see what an attacker would get as ${name}.`);
        else ctx.say(who === 3 && elev ? 'Ana holds admin for one hour, approved and logged: 6 of 6 doors, then back to Developer.' : `${name} works as ${rn}: ${n} of 6 doors. Admin rights (clock icons) are granted only on request.`);
      }
      return { render: paint, onStep(i) { phish = i === 3; if (i !== 4) elev = false; } };
    },
  });

  /* ------------------------------------------------------------------ sec.network */
  NX.register({
    id: 'sec.network',
    title: 'How a firewall picks the first rule that matches',
    hook: 'A bouncer with a numbered list. Each packet is read against rule 1, then rule 2, and the first line that fits decides its fate; nothing below that line is ever read.',
    steps: [
      { t: 'A packet shows its header', x: 'Every packet carries a header with its source address, destination port and protocol. A packet-filter firewall decides using these fields alone; it never reads what the packet is for.' },
      { t: 'Rules are read top to bottom', x: 'The firewall compares the packet with rule 1, then rule 2, and stops at the first rule that matches. That rule decides, allow or deny, and the rules below are never read for this packet.' },
      { t: 'Anything unmatched is denied', x: 'The last rule denies everything, so only traffic someone allowed on purpose gets in. Send all six packets and see which ones reach a server.' },
      { t: 'Order changes the outcome', x: 'Here the broad "allow port 443" rule has moved above the block on a known bad range. Same rules, new order: the bad host matches the allow first and reaches the web server.' },
      { t: 'An IDS reads what gets through', x: 'Packet 6 was allowed because port 443 is open, but its contents carry a classic SQL injection pattern. An intrusion detection system (IDS) matches signatures and raises an alert; an intrusion prevention system (IPS) sits in line and can drop the packet.' },
    ],
    brk: { label: 'put "allow any" first', x: 'A temporary "allow everything" rule left at the top matches every packet, so no rule below it is ever read. SSH from the internet and the database probe walk straight in, while the rule list still looks carefully configured.' },
    mount(ctx) {
      const BASE = [{ a: 'DENY', f: '203.0.113.0/24', p: 'any', n: 'known bad range' }, { a: 'ALLOW', f: 'any', p: '443', n: 'public website' }, { a: 'ALLOW', f: '10.0.0.0/8', p: '22', n: 'office SSH' }, { a: 'DENY', f: 'any', p: 'any', n: 'default deny' }];
      const ANY = { a: 'ALLOW', f: 'any', p: 'any', n: 'temporary test rule' };
      const PK = [{ s: '198.51.100.7', p: 443 }, { s: '203.0.113.9', p: 443 }, { s: '10.1.2.3', p: 22 }, { s: '198.51.100.7', p: 22 }, { s: '198.51.100.50', p: 5432 }, { s: '198.51.100.66', p: 443, pay: "' OR '1'='1" }];
      const DEST = [[443, 'Web', BLUE], [22, 'SSH', TEAL], [5432, 'DB', GOLD], [0, 'Dropped', RED]];
      let n = 1, swap = false, tr = 1;
      const ip = (x) => x.split('.').reduce((acc, v) => acc * 256 + +v, 0);
      const inNet = (src, net) => { if (net === 'any') return true; const [h, l = 32] = net.split('/'), d = 2 ** (32 - l); return Math.floor(ip(src) / d) === Math.floor(ip(h) / d); };
      const rules = (b, sw) => { const r = sw ? [BASE[1], BASE[0], BASE[2], BASE[3]] : BASE.slice(); return b ? [ANY, ...r] : r; };
      const judge = (R, p) => { const k = R.findIndex((r) => inNet(p.s, r.f) && (r.p === 'any' || +r.p === p.p)); return { k, ok: R[k].a === 'ALLOW' }; };
      const sig = (p) => !!p.pay && /'\s*or\s*'1'\s*=\s*'1/i.test(p.pay);
      const run = () => { tr = 0; ctx.tween(900, (t) => { tr = t; paint(); }); };
      ctx.button('Send next packet', () => { n = (n % 6) + 1; run(); }, { primary: true });
      ctx.button('Send all six', () => { n = 6; if (ctx.step < 2) ctx.go(2); else run(); });
      const sb = ctx.button('Swap rules 1 and 2', () => { swap = !swap; run(); }, { pressed: false });
      function paint() {
        const W = ctx.w, wide = W >= NX.WIDE, pad = W >= 720 ? 28 : 14, b = ctx.broken, s = b ? Math.max(1, ctx.step) : ctx.step, R = rules(b, swap), R0 = rules(false, false);
        sb.setAttribute('aria-pressed', String(swap));
        const cur = PK[n - 1], v = judge(R, cur), reached = tr >= 1 ? v.k + 1 : Math.floor(tr * (v.k + 1)), dec = s >= 1 && reached > v.k;
        const qg = wide ? 10 : 6, qw = Math.min(150, (W - 2 * pad - 5 * qg) / 6), qh = wide ? 50 : 38;
        let o = '';
        PK.forEach((p, i) => {
          const x = pad + i * (qw + qg), y = i === n - 1 ? 8 : 14, done = i < n - 1 || (i === n - 1 && (dec || s === 0)), jv = judge(R, p), bad = jv.ok && !judge(R0, p).ok;
          o += NX.sheet(x, y, qw, qh, { stroke: i === n - 1 ? ctx.color : LN, sw: i === n - 1 ? 3 : 2 }) + `<path d="M${f(x + 3)},${y + 3} L${f(x + qw / 2)},${f(y + qh * 0.48)} L${f(x + qw - 3)},${y + 3}" fill="none" stroke="var(--line)" stroke-width="1.5"/>`;
          o += L(x + qw / 2, y + (wide ? 24 : 26), ':' + p.p, { size: wide ? 15 : 13 }) + (wide && qw >= 120 ? L(x + qw / 2, y + 42, p.s, { size: 13, font: 'm', fill: MU }) : '');
          if (s >= 1 && done && i < n) { const yy = 14 + qh + 18; o += jv.ok ? (bad ? `<circle cx="${f(x + qw / 2)}" cy="${yy}" r="13" fill="none" stroke="${RED}" stroke-width="2.5"/>` : '') + NX.tick(x + qw / 2, yy, 0.6) : NX.crack(x + qw / 2, yy, 0.42); }
        });
        let hx = pad, hy = wide ? 104 : 94;
        const hp = (t, o2 = {}) => { const w = pw(t, 13, o2.font === 'm'); if (hx + w > W - pad) { hx = pad; hy += 34; } const g = pill(hx, hy, t, Object.assign({ size: 13 }, o2)); hx += w + 8; return g; };
        o += hp(`from ${cur.s}`) + hp(`to port ${cur.p}`) + hp('TCP');
        if (cur.pay) o += hp(`payload: ${cur.pay}`, { font: 'm', fill: s >= 4 ? RED : undefined, op: s >= 4 ? 1 : 0.55 });
        let H = hy + 44;
        if (s >= 1) {
          const ry = wide ? 166 : 172, RW = wide ? Math.min(600, W - 2 * pad - 250) : W - 2 * pad, rh = wide ? 40 : 34, note = RW >= 520, cF = wide ? 112 : 104, cP = wide ? 240 : 224;
          o += L(pad + 16, ry, '#', M13) + L(pad + 34, ry, 'action', { ...S13, fill: MU }) + L(pad + cF, ry, 'from', { ...S13, fill: MU }) + L(pad + cP, ry, 'port', { ...S13, fill: MU }) + (note ? L(pad + 310, ry, 'why', { ...S13, fill: MU }) : '');
          R.forEach((r, i) => {
            const y = ry + 10 + i * rh, hit = dec && i === v.k, skip = dec && i > v.k, chk = i < reached && !hit, c = r.a === 'ALLOW' ? GOOD : RED, m = y + (rh - 6) / 2;
            o += `<g opacity="${skip ? 0.42 : 1}">` + NX.sheet(pad, y, RW, rh - 6, { fill: hit ? NX.mix(c, '#ffffff', 0.8) : SH, stroke: hit ? c : r === ANY ? RED : LN, sw: hit ? 3 : 2, shadow: !skip });
            o += NX.token(pad + 16, m, String(i + 1), { r: 11, size: 13, fill: hit ? c : chk ? '#8a7f74' : FADE }) + pill(pad + 34, m - 12, r.a, { size: 13, fill: c, w: 60, h: 24 });
            o += L(pad + cF, m + 5, r.f, { ...S13, fill: hit ? INK : IN, halo: false }) + L(pad + cP, m + 5, r.p === 'any' ? 'any' : ':' + r.p, { ...S13, fill: hit ? INK : IN, halo: false });
            if (note) o += L(pad + 310, m + 5, r.n, { ...S13, fill: hit ? '#6d6056' : MU, halo: false });
            if (chk) o += `<path d="M${f(pad + RW - 22)},${f(m - 5)} l10,10 m0,-10 l-10,10" stroke="#8a7f74" stroke-width="2.5" stroke-linecap="round"/>`;
            if (hit) o += pill(pad + RW - 8, m - 12, 'match', { anchor: 'end', size: 13, fill: c, h: 24 });
            o += '</g>';
          });
          const rEnd = ry + 10 + R.length * rh, di = v.ok ? DEST.findIndex((d) => d[0] === cur.p) : 3;
          const counts = DEST.map((_, j) => PK.slice(0, n).filter((p, i) => (i < n - 1 || dec) && (judge(R, p).ok ? DEST.findIndex((d) => d[0] === p.p) : 3) === j).length);
          const alert = s >= 4 && dec && v.ok && sig(cur);
          const dbox = (j, x, y, w, h) => { const [port, nm, c] = DEST[j], on = dec && j === di; let g = NX.sheet(x, y, w, h, { stroke: on ? c : LN, sw: on ? 3 : 2 }) + L(x + w / 2, y + 20, nm, { size: 14 }) + (port ? L(x + w / 2, y + 37, ':' + port, M13) : ''); for (let k = 0; k < counts[j]; k++) g += `<circle cx="${f(x + 12 + k * 11)}" cy="${y + h - 10}" r="4.5" fill="${c}"/>`; return g; };
          if (wide) {
            const dx = W - pad - 190;
            DEST.forEach((_, j) => { o += dbox(j, dx, ry - 4 + j * 60, 190, 52); });
            if (dec) o += NX.arrow(pad + RW + 6, ry + 10 + v.k * rh + (rh - 6) / 2, dx - 8, ry + 22 + di * 60, { color: v.ok ? GOOD : RED, curve: -10 });
            if (s >= 4) o += pill(dx - 64, ry + 6, 'IDS', { size: 13, fill: alert ? RED : INK, w: 50 });
            H = Math.max(rEnd, ry + 4 * 60) + 10;
            if (s >= 4) { o += L(dx + 95, H + 14, alert ? 'IDS alert: SQL injection pattern' : 'IDS: no alert', { size: 13, fill: alert ? RD : MU }); H += 30; }
          } else {
            const dw = (W - 2 * pad - 18) / 4;
            DEST.forEach((_, j) => { o += dbox(j, pad + j * (dw + 6), rEnd + 8, dw, 60); });
            H = rEnd + 80;
            if (s >= 4) { o += pill(pad, H, alert ? 'IDS alert: SQL injection pattern' : 'IDS: watching, no alert', { size: 13, fill: alert ? RED : INK }); H += 40; }
          }
          const allowed = counts.slice(0, 3).reduce((x, y) => x + y, 0), wrong = PK.slice(0, n).filter((p) => judge(R, p).ok && !judge(R0, p).ok).length, txt = (r) => `${r.a} ${r.f} → ${r.p === 'any' ? 'any port' : ':' + r.p}`;
          if (b) ctx.say(`Rule 1 "ALLOW any" matched all ${n} packet${n > 1 ? 's' : ''}; no rule below it was read. ${wrong} that should have been dropped got in.`);
          else if (!dec) ctx.say(`Checking packet ${n} against rule ${Math.min(reached + 1, R.length)}…`);
          else if (s === 2) ctx.say(`${n} packets sent: ${allowed} allowed, ${n - allowed} dropped. Anything no rule allows falls through to "DENY any".`);
          else if (s === 3 && n === 2) { const p2 = judge(R, PK[1]); ctx.say(swap ? `Swapped: 203.0.113.9 now meets "${txt(R[p2.k])}" first and ${p2.ok ? 'reaches the web server' : 'is dropped'}.` : 'Original order: 203.0.113.9 hits rule 1 and is dropped. Press "Swap rules 1 and 2".'); }
          else if (s === 4 && alert) ctx.say(`Packet 6 passed rule ${v.k + 1}, but the IDS matched ' OR '1'='1 in its payload and raised an alert. An IPS in line would drop it.`);
          else ctx.say(`Packet ${n} (${cur.s} → :${cur.p}): ${v.k ? `rules 1–${v.k} don't match, ` : ''}rule ${v.k + 1} "${txt(R[v.k])}" matches first, so it is ${v.ok ? 'allowed' : 'dropped'}. ${R.length - v.k - 1} rule${R.length - v.k - 1 === 1 ? '' : 's'} below never read.`);
        } else ctx.say(`Packet ${n}: from ${cur.s} to port ${cur.p} over TCP. A packet filter decides on these header fields alone.`);
        ctx.setH(H);
        ctx.draw(o);
      }
      return { render: paint, onStep(i) { n = [1, 2, 6, 2, 6][i]; swap = i === 3; tr = 1; if (i >= 1) run(); } };
    },
  });

  /* ------------------------------------------------------------------ sec.appsec */
  NX.register({
    id: 'sec.appsec',
    title: 'How injection turns data into code, and how to stop it',
    hook: "A fill-in-the-blank order form. Glue the customer's words straight into the sentence and a crafty answer can rewrite the whole order; pass them in a sealed envelope and they can only ever be an answer.",
    steps: [
      { t: 'A query is code with a slot', x: 'The app looks up a user with a fixed query and one slot for the name typed into the form. With the name maria, one row comes back.' },
      { t: 'The parser decides what is code', x: 'The database first splits the query text into tokens: keywords, names and operators are code; quoted values are data. With a parameterised query the value never goes through the parser: it is bound to the ? slot afterwards.' },
      { t: 'A hostile name stays a name', x: "Type ' OR '1'='1. Bound as a parameter it is just an odd name, and no user has it. Escaping quotes by hand is fragile, and checks in the browser can be skipped by sending the request directly, so the server must keep the two channels apart." },
      { t: 'The same rule for HTML: encode output', x: "When the page shows text that users wrote, encode < > & and quotes so the browser displays them instead of running them. Cross-site scripting (XSS) runs in other people's browsers, with their sessions, not on the server." },
    ],
    brk: { label: 'glue the input straight in', x: "Now the input is pasted into the query text. The first quote closes the name early, so OR '1'='1' becomes code that is true for every row and the whole table comes back, admin included. On the page, the raw <script> runs in every reader's browser." },
    mount(ctx) {
      const ATK = "' OR '1'='1", ROWS = [{ id: 1, name: 'maria', role: 'user' }, { id: 2, name: 'admin', role: 'admin' }, { id: 3, name: 'li', role: 'user' }, { id: 4, name: 'sam', role: 'user' }];
      const PRE = "SELECT * FROM users WHERE name = '", XSS = '<script>steal()</script>', ENC = '&lt;script&gt;steal()&lt;/script&gt;';
      const KW = new Set(['SELECT', 'FROM', 'WHERE', 'OR', 'AND', 'NOT', 'UNION', 'DROP', 'TABLE', 'INSERT', 'DELETE', 'UPDATE', 'INTO', 'VALUES', 'LIKE', 'NULL']);
      let name = 'maria', typed = false;
      ctx.input('Name', 'type a name to look up', (v) => { name = v.slice(0, 30); typed = true; ctx.redraw(); }, { button: 'Look up', max: 30 });
      ctx.button("Try ' OR '1'='1", () => { name = ATK; typed = true; if (ctx.step < 2) ctx.go(2); else ctx.redraw(); });
      ctx.button('Try maria', () => { name = 'maria'; typed = true; ctx.redraw(); });
      function lex(q) {
        const out = []; let i = 0;
        while (i < q.length) {
          if (q[i] === ' ') { i++; continue; }
          if (q[i] === "'") { let j = i + 1; while (j < q.length) { if (q[j] === "'") { if (q[j + 1] === "'") { j += 2; continue; } break; } j++; } if (j >= q.length) { out.push({ t: q.slice(i), k: 'err', a: i, b: q.length }); break; } out.push({ t: q.slice(i, j + 1), k: 'str', a: i, b: j + 1 }); i = j + 1; continue; }
          if (q.startsWith('--', i) || q[i] === '#') { out.push({ t: q.slice(i), k: 'cm', a: i, b: q.length }); break; }
          const m = /^([A-Za-z_][A-Za-z0-9_]*|\d+|[=<>!]+|.)/.exec(q.slice(i))[0];
          out.push({ t: m, k: /^\d/.test(m) ? 'num' : /^[A-Za-z_]/.test(m) ? (KW.has(m.toUpperCase()) ? 'kw' : 'id') : m === '?' ? 'slot' : 'op', a: i, b: i + m.length }); i += m.length;
        }
        return out;
      }
      function where(tk, row) {
        let i = 0;
        const val = () => { const t = tk[i++]; if (!t) throw 0; if (t.k === 'str') return t.t.slice(1, -1).replace(/''/g, "'"); if (t.k === 'num') return t.t; if (t.k === 'id' && t.t.toLowerCase() in row) return String(row[t.t.toLowerCase()]); throw 0; };
        const cmp = () => { const x = val(), op = tk[i++]; if (!op || op.t !== '=') throw 0; return x === val(); };
        const isK = (w) => tk[i] && tk[i].k === 'kw' && tk[i].t.toUpperCase() === w;
        const and = () => { let r = cmp(); while (isK('AND')) { i++; r = cmp() && r; } return r; };
        let r = and(); while (isK('OR')) { i++; r = and() || r; }
        if (i < tk.length) throw 0; return r;
      }
      function run(glue) {
        if (!glue) return { q: PRE.slice(0, -1) + '?', toks: lex(PRE.slice(0, -1) + '?'), rows: ROWS.filter((r) => r.name === name), p0: -1, p1: -1 };
        const q = PRE + name + "'", toks = lex(q), p0 = PRE.length, p1 = p0 + name.length, wi = toks.findIndex((t) => t.k === 'kw' && t.t.toUpperCase() === 'WHERE');
        toks.forEach((t) => { t.inp = t.a < p1 && t.b > p0; });
        let rows = null; try { if (toks.some((t) => t.k === 'err')) throw 0; const w = toks.slice(wi + 1).filter((t) => t.k !== 'cm'); rows = ROWS.filter((r) => where(w, r)); } catch (e) { rows = null; }
        return { q, toks, rows, p0, p1 };
      }
      function paint() {
        const W = ctx.w, wide = W >= NX.WIDE, pad = W >= 720 ? 28 : 14, s = ctx.step, glue = ctx.broken, r = run(glue), LW = wide ? W - 2 * pad - 300 : W - 2 * pad;
        let o = L(pad, 34, 'name', { ...S13, fill: MU }) + NX.sheet(pad + 46, 14, Math.min(LW - 46, 300), 32, { stroke: ctx.color, r: 6 }) + L(pad + 56, 35, name, { ...S14, font: 'm', halo: false });
        let y = 76;
        o += L(pad, y, glue ? 'query text sent, input glued in' : 'query text sent', { ...S13, fill: glue ? RD : MU });
        const cpl = Math.max(20, Math.floor(LW / 8.8)), q = r.q, segs = [];
        for (let a = 0; a < q.length;) { let e = Math.min(q.length, a + cpl); if (e < q.length) { const sp = q.lastIndexOf(' ', e); if (sp > a) e = sp + 1; } segs.push([a, e]); a = e; }
        segs.forEach(([a, e], i) => {
          const part = (x0, x1, red) => (x1 > x0 ? (red ? `<tspan fill="${RED}">${NX.esc(q.slice(x0, x1))}</tspan>` : NX.esc(q.slice(x0, x1))) : '');
          const ia = NX.clamp(r.p0, a, e), ib = NX.clamp(r.p1, a, e);
          o += `<text x="${pad}" y="${y + 24 + i * 21}" font-family="var(--fm)" font-size="14" font-weight="700" fill="var(--ink)" style="white-space:pre">${glue ? part(a, ia) + part(ia, ib, true) + part(ib, e) : part(a, e)}</text>`;
        });
        y += 24 + segs.length * 21;
        if (!glue) { o += L(pad, y + 10, 'value sent separately, bound to ?', { ...S13, fill: MU }) + pill(pad, y + 18, name, { size: 13, font: 'm', fill: GOLD, r: 4 }); y += 56; }
        else { o += L(pad, y + 10, 'no separate value: the input is in the code', { ...S13, fill: RD }); y += 24; }
        let evil = 0;
        if (s >= 1) {
          o += L(pad, y + 10, 'database parser reads', { ...S13, fill: MU });
          let x = pad; y += 20;
          r.toks.forEach((t) => {
            const txt = t.t.length > 26 ? t.t.slice(0, 25) + '…' : t.t, w = Math.max(24, pw(txt, 13, 1) - 6);
            if (x + w > pad + LW) { x = pad; y += 32; }
            const bad = t.inp && t.k !== 'str' && t.k !== 'num', data = t.k === 'str' || t.k === 'num';
            if (bad) evil++;
            const fill = bad ? RED : data ? GOLD : t.k === 'cm' ? FADE : t.k === 'err' ? RED : SH;
            o += NX.sheet(x, y, w, 26, { fill, stroke: t.k === 'slot' ? ctx.color : fill === SH ? IN : null, dash: t.k === 'slot' ? '4 3' : null, r: 5, sw: 1.5 }) + L(x + w / 2, y + 18, txt, { size: 13, font: 'm', halo: false, fill: fill[0] === '#' ? NX.onCol(fill) : IN });
            x += w + 6;
          });
          y += 36;
          o += L(pad, y + 6, glue ? (evil ? `${evil} token${evil > 1 ? 's' : ''} from your input became code (red)` : 'gold = data, white = code') : 'gold = data, white = code, ? = slot bound after parsing', { ...S13, fill: glue && evil ? RD : MU });
          y += 18;
        }
        const tx = wide ? W - pad - 270 : pad, tW = wide ? 270 : LW, tY = wide ? 14 : y + 18, n = r.rows ? r.rows.length : 0;
        o += L(tx, tY + 14, 'users table', { ...S13, fill: MU });
        ROWS.forEach((row, i) => {
          const ry = tY + 24 + i * 30, hit = r.rows && r.rows.includes(row), adm = hit && glue && row.role === 'admin', fill = adm ? NX.mix(RED, '#ffffff', 0.55) : hit ? NX.mix(ctx.color, '#ffffff', 0.62) : SH, ink = hit ? INK : IN;
          o += NX.sheet(tx, ry, tW, 26, { fill, stroke: hit ? (adm ? RED : ctx.color) : LN, r: 4 }) + L(tx + 16, ry + 18, String(row.id), { size: 13, fill: ink, halo: false }) + L(tx + 40, ry + 18, row.name, { ...S13, font: 'm', fill: ink, halo: false }) + L(tx + tW - 12, ry + 18, row.role, { anchor: 'end', size: 13, fill: ink, halo: false });
        });
        const rLine = r.rows ? `${n} of 4 rows returned` : 'error: query would not parse', tEnd = tY + 24 + 4 * 30;
        o += L(tx, tEnd + 18, rLine, { ...S14, fill: !r.rows || (glue && n > 1) ? RD : IN });
        y = wide ? Math.max(y, tEnd + 24) : tEnd + 26;
        if (s >= 3) {
          const BX = [['comment someone saved', XSS, INK], ['HTML sent to readers', glue ? XSS : ENC, glue ? RED : GOOD], ["each reader's browser", glue ? 'runs steal() with their session' : 'shows the text, runs nothing', glue ? RED : GOOD]];
          const row3 = W >= 1000, bw = row3 ? (W - 2 * pad - 60) / 3 : W - 2 * pad;
          y += 16;
          BX.forEach(([lab, txt, c], i) => {
            const x = row3 ? pad + i * (bw + 30) : pad, yy = row3 ? y : y + i * 58;
            o += L(x, yy + 12, lab, { ...S13, fill: MU }) + pill(x, yy + 20, txt, { size: 13, font: i < 2 ? 'm' : 't', fill: c, r: 6 });
            if (row3 && i) o += NX.arrow(x - 26, yy + 33, x - 6, yy + 33, { color: MU, head: 8 });
          });
          y += row3 ? 60 : 3 * 58;
        }
        ctx.setH(y + 10);
        ctx.draw(o);
        const rows = r.rows ? `${n} row${n === 1 ? '' : 's'}` : 'an error';
        if (s === 0) ctx.say(`name = "${name}": ${rows} returned${n === 1 ? ` (id ${r.rows[0].id})` : ''}.`);
        else if (s === 1) ctx.say(glue ? `The parser reads the whole glued line: ${evil} token${evil === 1 ? '' : 's'} from your input became code.` : `The parser sees code tokens and one slot (?). "${name}" is bound to the slot afterwards, as data only.`);
        else if (s === 2) ctx.say(glue ? (!r.rows ? 'The glued text does not even parse: an error page, and a clue for an attacker.' : evil ? `Your input became code: ${n} of 4 rows returned${r.rows.some((x) => x.role === 'admin') ? ', admin included' : ''}.` : `${rows} returned.`) : `"${name}" is compared as an ordinary name: ${rows} match.`);
        else ctx.say(glue ? `SQL: ${r.rows ? n + ' of 4 rows' : 'an error'}. HTML: the raw <script> runs steal() in every reader's browser.` : `SQL: ${rows}. HTML: the comment is encoded, so readers see the text and nothing runs.`);
      }
      return { render: paint, onStep(i) { if (!typed) name = i >= 2 ? ATK : 'maria'; } };
    },
  });

  /* ------------------------------------------------------------------ sec.forensics */
  NX.register({
    id: 'sec.forensics',
    title: 'How forensics keeps digital evidence untouched',
    hook: 'Treat the disk like a crime scene behind tape: nobody walks on the original. You photograph it bit for bit, seal the photo with a fingerprint, and do all the digging on a copy.',
    steps: [
      { t: 'Keep the power on, cut the network', x: 'Unplug the network so the attacker loses access, but do not reboot: memory holds running programs and open connections that vanish at power-off. Capture memory to a file first.' },
      { t: 'Copy every bit through a write blocker', x: 'A write blocker lets the imaging tool read the disk but never write to it. The image copies every sector, including free space, where a deleted file still sits until something overwrites it.' },
      { t: 'Seal the image with a hash', x: 'Hash the original and the image: identical fingerprints prove the copy is exact. The hash goes on the custody record, so anyone can later prove the evidence never changed.' },
      { t: 'Analyse a copy, rebuild the timeline', x: 'Work only on a copy of the image. File times, memory and logs are pieced together into a timeline; a central log server helps, because an intruder can wipe the logs on the machine itself.' },
      { t: 'Every hand-off goes on the record', x: 'The chain of custody lists who held the evidence, when, what they did and its hash at that moment. When the lab re-hashes and gets the same value, the evidence holds up.' },
    ],
    brk: { label: 'analyse the original directly', x: 'Opening files on the original disk updates access times, and the system writes thumbnails into free space, right over the deleted script. The hash no longer matches the record, the timeline fills with the analyst\'s own actions, and the evidence is tainted.' },
    mount(ctx) {
      const FK = [['report.docx', BLUE], ['mail.db', TEAL], ['x.sh (deleted)', CORAL], ['auth.log', GOLD], ['file table', PLUM], ['free', null]];
      const KIND = (i) => (i < 3 ? 0 : i < 7 ? 1 : i === 9 || i === 10 ? 2 : i >= 13 && i < 16 ? 3 : i >= 22 ? 4 : 5), TOUCH = [0, 10, 22, 23];
      const disk = (opened) => Array.from({ length: 24 }, (_, i) => `${i}:${FK[KIND(i)][0]}` + (opened && TOUCH.includes(i) ? (i === 10 ? ':thumbnails' : ':atime 10:42') : ''));
      const hs = (arr) => sha256(arr.join('|')).slice(0, 12);
      let opened = false, carved = false;
      const ob = ctx.button('Open report.docx', () => { opened = !opened; if (ctx.step < 3 && !ctx.broken) ctx.go(3); else ctx.redraw(); }, { pressed: false });
      const cb = ctx.button('Carve free space', () => { carved = !carved; if (ctx.step < 1) ctx.go(1); else ctx.redraw(); }, { pressed: false });
      function sgrid(x, y, cs, arr, o2 = {}) {
        const base = disk(false); let g = NX.sheet(x - 6, y - 6, cs * 6 + 10, cs * 4 + 10, { stroke: o2.stroke || LN, dash: o2.dash });
        arr.forEach((c, i) => {
          const k = KIND(i), ch = c !== base[i], hidden = k === 2 && !carved, fill = hidden || k === 5 ? 'var(--tint)' : FK[k][1], rx = x + (i % 6) * cs, ry = y + Math.floor(i / 6) * cs, e = cs - 2;
          g += `<rect x="${rx}" y="${ry}" width="${e}" height="${e}" rx="2" fill="${fill}"${ch ? ` stroke="${RED}" stroke-width="2.5"` : k === 2 && carved ? ' stroke="#fff" stroke-dasharray="3 2" stroke-width="1.5"' : ''}/>` + (ch ? `<path d="M${rx + 3},${ry + 3} L${rx + e - 3},${ry + e - 3} M${rx + e - 3},${ry + 3} L${rx + 3},${ry + e - 3}" stroke="${RED}" stroke-width="2.5" stroke-linecap="round"/>` : '');
        });
        return g;
      }
      function paint() {
        const W = ctx.w, wide = W >= NX.WIDE, pad = W >= 720 ? 28 : 14, s = ctx.step, b = ctx.broken;
        ob.setAttribute('aria-pressed', String(opened || b)); cb.setAttribute('aria-pressed', String(carved));
        const orig = disk(b), img = disk(false), copy = disk(opened && !b), h0 = hs(img), hO = hs(orig), hC = hs(copy), side = W >= 1000;
        const cs = wide ? 20 : 13, gw = cs * 6, gh = cs * 4, gy = 44, gx = wide ? [pad + 8, pad + 8 + gw + 84, pad + 8 + 2 * (gw + 84)] : [pad + 6, W / 2 - gw / 2, W - pad - gw - 6];
        const hl = wide ? 12 : 8, lab = (i, t, c) => L(gx[i] + gw / 2, gy - 16, t, { size: 13, fill: c || IN }), hsh = (i, h, c) => L(gx[i] + gw / 2, gy + gh + 22, h.slice(0, hl), { size: 13, font: 'm', fill: c || MU });
        let o = lab(0, 'original disk') + sgrid(gx[0], gy, cs, orig, { stroke: b ? RED : null }) + (s >= 2 ? hsh(0, hO, hO !== h0 ? RD : null) : '');
        if (s === 0) {
          const x = wide ? gx[1] - 20 : gx[0] + gw + 22;
          o += `<rect x="${f(x)}" y="${gy}" width="54" height="26" rx="3" fill="${GOOD}"/>` + [0, 1, 2, 3].map((k) => `<rect x="${f(x + 6 + k * 12)}" y="${gy + 7}" width="8" height="12" fill="${INK}"/>`).join('') + L(x + 27, gy + 44, 'memory', { size: 13 });
          o += NX.arrow(x + 60, gy + 13, x + 92, gy + 13, { color: MU, head: 8 }) + pill(x + 98, gy + 1, 'memory.raw', { size: 13, fill: GOLD });
          o += `<path d="M${f(gx[0] + gw + 4)},${gy + gh - 6} C${f(x - 10)},${gy + gh} ${f(x)},${gy + gh + 30} ${f(x + 40)},${gy + gh + 30}" fill="none" stroke="var(--ink)" stroke-width="3"/>` + NX.crack(x + 54, gy + gh + 30, 0.5) + L(Math.min(x + 74, W - pad - tw('network cut', 13)), gy + gh + 35, 'network cut', { ...S13, fill: RD });
        } else if (!b) {
          o += lab(1, 'evidence.img') + sgrid(gx[1], gy, cs, img) + NX.arrow(gx[0] + gw + 8, gy + gh / 2, gx[1] - 12, gy + gh / 2, { color: GOOD, width: 2.5 });
          const wb = (gx[0] + gw + gx[1]) / 2;
          o += `<rect x="${f(wb - (wide ? 20 : 12))}" y="${gy + gh / 2 - 16}" width="${wide ? 40 : 24}" height="32" rx="5" fill="${INK}"/><path d="M${f(wb - 5)},${gy + gh / 2 - 7} l9,7 l-9,7" fill="none" stroke="#fff" stroke-width="2.5"/>` + (wide ? L(wb, gy - 16, 'write blocker', M13) : '');
          if (s >= 2) o += hsh(1, h0, null) + (hO === h0 ? NX.tick(gx[1] + gw + 10, gy + gh + 17, 0.45) : '');
          if (s >= 3) o += lab(2, 'working copy') + sgrid(gx[2], gy, cs, copy) + NX.arrow(gx[1] + gw + 8, gy + gh / 2, gx[2] - 12, gy + gh / 2, { color: MU }) + hsh(2, hC, hC !== h0 ? RD : null);
        } else {
          o += `<g opacity=".45">${lab(1, 'no image made')}${NX.sheet(gx[1] - 6, gy - 6, gw + 10, gh + 10, { fill: 'none', stroke: LN, dash: '5 4', shadow: false })}</g>` + NX.crack(gx[0] + gw + 40, gy + gh / 2, 0.6);
          if (wide) o += L(gx[0] + gw + 42, gy + gh + 22, 'no blocker', { size: 13, fill: RD });
        }
        const by = gy + gh + 50;
        let ly = by;
        if (s >= 1) { let lx = pad; [[0, 'report'], [1, 'mail'], [2, 'deleted x.sh'], [3, 'auth.log'], [4, 'file table']].forEach(([k, t]) => { if (k === 2 && !carved) return; const w = tw(t, 13) + 24; if (lx + w > W - pad) { lx = pad; ly += 22; } o += `<rect x="${lx}" y="${ly - 10}" width="12" height="12" rx="2" fill="${FK[k][1]}"/>` + L(lx + 17, ly + 1, t, { ...S13, fill: MU }); lx += w + 8; }); }
        let y = ly + 22, ry = y;
        const CU = [[0, '09:05', 'responder: seized, network cut'], [0, '09:20', 'responder: memory captured'], [1, '09:40', b ? 'analyst: no image, used original' : 'analyst: imaged, write-blocked'], [2, '09:52', `analyst: hash ${h0.slice(0, 8)} logged`], [4, '11:10', `lab: re-hash ${(b ? hO : h0).slice(0, 8)} ${b ? 'differs' : 'matches'}`]].filter((e) => e[0] <= s);
        const cx = side ? W - pad - 400 : pad, cw = side ? 400 : W - 2 * pad, cyy = side ? 14 : y, chh = 34 + CU.length * 26;
        o += NX.sheet(cx, cyy, cw, chh, { fill: '#f6ecd2', stroke: LN }) + L(cx + 12, cyy + 22, 'chain of custody', { ...S14, fill: INK, halo: false });
        CU.forEach(([, t, txt], i) => { const yy = cyy + 48 + i * 26, bad = b && txt.includes('differs'); o += L(cx + 12, yy, t, { ...S13, font: 'm', fill: bad ? RED : '#6d6056', halo: false }) + L(cx + 66, yy, txt, { ...S13, fill: bad ? RED : INK, halo: false }); });
        if (!side) { y += chh + 18; ry = y; }
        if (s >= 3) {
          const ok = carved && !b;
          const EV = [['02:13', 'login from 198.51.100.7', 'central log copy'], ['02:15', '/tmp/x.sh written', 'file table'], ['02:16', 'x.sh connects to 203.0.113.50', 'memory.raw'], ...(carved ? [['02:31', ok ? 'x.sh deleted' : 'x.sh part overwritten', ok ? 'carved from free space' : 'thumbnails wrote over it', !ok]] : []), ['02:32', 'local auth.log wiped', 'central log still has it'], ...(b ? [['10:42', 'report.docx opened (analyst)', 'contamination', 1], ['10:42', 'thumbnails written to free space', 'contamination', 1]] : [])];
          o += L(pad, ry + 4, 'timeline', S14);
          EV.forEach(([t, txt, src, bad], i) => { const yy = ry + 30 + i * 24; o += `<circle cx="${pad + 4}" cy="${yy - 5}" r="4" fill="${bad ? RED : ctx.color}"/>` + L(pad + 14, yy, t, { ...S13, font: 'm', fill: bad ? RD : MU }) + L(pad + 64, yy, txt, { ...S13, fill: bad ? RD : IN }) + (W >= 720 && (!side || pad + 330 + tw(src, 13) < cx - 10) ? L(pad + 330, yy, src, { ...S13, fill: MU }) : ''); });
          ry += 30 + EV.length * 24;
          o += `<line x1="${pad + 4}" y1="${y + 20}" x2="${pad + 4}" y2="${ry - 20}" stroke="var(--line)" stroke-width="2"/>`;
          y = ry;
        }
        ctx.setH(Math.max(y + 4, side ? cyy + chh + 16 : 0, by + 30));
        ctx.draw(o);
        const nCh = orig.filter((c, i) => c !== img[i]).length;
        if (b) ctx.say(`Analysing the original changed ${nCh} sectors: its hash is now ${hO.slice(0, 8)}…, not ${h0.slice(0, 8)}…. The 10:42 entries are the analyst's own, and the deleted x.sh was partly overwritten.`);
        else if (s === 0) ctx.say('Network cut, power on, memory saved to memory.raw before anything else: a reboot would have erased it.');
        else if (s === 1) ctx.say(carved ? 'Bit-for-bit image of all 24 sectors, including 2 free sectors that still hold the deleted x.sh.' : 'Bit-for-bit image of all 24 sectors. Press "Carve free space": deleted is not the same as gone.');
        else if (s === 2) ctx.say(`Original ${hO.slice(0, 12)} = image ${h0.slice(0, 12)}: identical fingerprints, written onto the custody record.`);
        else if (s === 3) ctx.say(opened ? `Opening report.docx changed the copy (now ${hC.slice(0, 8)}…), but evidence.img still hashes to ${h0.slice(0, 8)}…. Make a fresh copy any time.` : `Timeline rebuilt from the copy between 02:13 and 02:32; the copy still hashes to ${hC.slice(0, 8)}….`);
        else ctx.say(`Lab re-hash ${h0.slice(0, 8)}… matches the 09:52 record: every hand-off is logged, so the evidence holds up.`);
      }
      return { render: paint, onStep(i) { if (i >= 3) carved = true; } };
    },
  });

  /* ------------------------------------------------------------------ sec.governance */
  NX.register({
    id: 'sec.governance',
    title: 'How a risk register turns worries into decisions',
    hook: 'A weather map for trouble: every risk is a pin placed by how likely it is and how much it would hurt. Governance is deciding, pin by pin, whether to shrink it, insure it, live with it or walk away.',
    steps: [
      { t: 'Write the risks down', x: 'A risk register lists what could go wrong: an asset, a threat to it and the harm it would do. Nothing is scored yet; the point is to see every worry in one place.' },
      { t: 'Score each one: likelihood × impact', x: 'Place each risk on a 5 by 5 grid. The score is likelihood times impact, from 1 to 25, and the colours band the scores. Anything scoring 10 or more is above the appetite line and must be treated. Drag a pin to re-score it.' },
      { t: 'Choose a treatment', x: 'Reduce adds a control that lowers likelihood or impact. Transfer passes the cost to an insurer or supplier, though the damage to trust stays yours. Accept records an owner and a review date. Avoid stops the activity altogether.' },
      { t: 'Residual risk never reaches zero', x: 'After treatment every pin moves down and left, but none disappears unless you stop the activity. The register tracks what is left, who owns it and when to look again.' },
      { t: 'A checklist is a floor, not a ceiling', x: 'A compliance checklist proves that agreed controls exist. Security also needs the register to keep finding new risks, such as a secret key pushed to a public code repository, which no checklist item covers.' },
    ],
    brk: { label: 'treat compliance as security', x: 'Every checklist box is green, so nobody assesses anything new. The leaked key never enters the register: likelihood 4, impact 5, score 20, sitting untreated in the red corner while the audit report says all is well.' },
    mount(ctx) {
      const R = [
        { id: 'R1', n: 'Phishing takes over an account', L: 4, I: 4, dl: -2, di: 0, c: 'MFA and drills' },
        { id: 'R2', n: 'Laptop with customer data stolen', L: 3, I: 4, dl: 0, di: -2, c: 'disk encryption' },
        { id: 'R3', n: 'Data centre floods', L: 1, I: 5, dl: 0, di: -2, c: 'second site' },
        { id: 'R4', n: 'Unpatched server exploited', L: 4, I: 5, dl: -3, di: 0, c: 'patch in 7 days' },
        { id: 'R5', n: 'Supplier offline for a day', L: 3, I: 2, dl: -1, di: 0, c: 'backup supplier' },
        { id: 'R6', n: 'Insider misuses admin rights', L: 2, I: 4, dl: -1, di: 0, c: 'access reviews' },
        { id: 'R7', n: 'Secret key left in public code', L: 4, I: 5, dl: -3, di: 0, c: 'secret scanning' },
      ];
      const TR = ['reduce', 'transfer', 'accept', 'avoid'], tr = ['reduce', 'reduce', 'transfer', 'reduce', 'accept', 'reduce', 'reduce'];
      let sel = 0, drag = null, hits = [], geo = null;
      const vis = () => (ctx.step >= 4 && !ctx.broken ? 7 : 6);
      ctx.button('Next risk', () => { sel = (sel + 1) % vis(); if (ctx.step < 2) ctx.go(2); else ctx.redraw(); });
      const tb = TR.map((t) => ctx.button(t[0].toUpperCase() + t.slice(1), () => { tr[sel] = t; if (ctx.step < 2) ctx.go(2); else ctx.redraw(); }));
      const res = (i) => { const r = R[i], t = tr[i]; return t === 'avoid' ? null : t === 'reduce' ? [Math.max(1, r.L + r.dl), Math.max(1, r.I + r.di)] : t === 'transfer' ? [r.L, Math.max(1, r.I - 2)] : [r.L, r.I]; };
      const band = (sc) => (sc >= 15 ? RED : sc >= 10 ? CORAL : sc >= 5 ? GOLD : TEAL);
      const svg = ctx.svg, pt = (e) => { const rc = svg.getBoundingClientRect(); return [(e.clientX - rc.left) * (ctx.w / (rc.width || 1)), (e.clientY - rc.top) * (ctx.h / (rc.height || 1))]; };
      const cellOf = (x, y) => { if (!geo) return null; const I = Math.floor((x - geo.mx) / geo.cs) + 1, Lk = 5 - Math.floor((y - geo.my) / geo.cs); return I >= 1 && I <= 5 && Lk >= 1 && Lk <= 5 ? [Lk, I] : null; };
      const place = (i, c) => { if (c && i < vis()) { R[i].L = c[0]; R[i].I = c[1]; } };
      const down = (e) => { if (ctx.step < 1) return; const [x, y] = pt(e), h = hits.find((p) => Math.hypot(p.x - x, p.y - y) < 16); if (h) { sel = h.i; drag = { i: h.i, x, y, x0: x, y0: y }; try { svg.setPointerCapture(e.pointerId); } catch (_) { /* ignore */ } paint(); } else if (cellOf(x, y)) { place(sel, cellOf(x, y)); paint(); } };
      const move = (e) => { if (!drag) return; [drag.x, drag.y] = pt(e); paint(); };
      const up = () => { if (!drag) return; const d = drag; drag = null; if (Math.hypot(d.x - d.x0, d.y - d.y0) > 8) place(d.i, cellOf(d.x, d.y)); paint(); };
      svg.addEventListener('pointerdown', down); svg.addEventListener('pointermove', move); svg.addEventListener('pointerup', up); svg.addEventListener('pointercancel', up);
      function paint() {
        const W = ctx.w, side = W >= 1000, pad = W >= 720 ? 28 : 14, s = ctx.step, b = ctx.broken, nv = vis();
        if (sel >= nv) sel = 0;
        tb.forEach((x, k) => x.setAttribute('aria-pressed', String(s >= 2 && tr[sel] === TR[k])));
        const cs = side ? 60 : Math.min(54, Math.floor((W - 2 * pad - 30) / 5)), mx = side ? W - pad - 5 * cs - 6 : pad + 28, my = side ? 40 : 36, showT = (i) => s >= 3 || (s === 2 && i === sel);
        geo = { mx, my, cs }; hits = [];
        let o = L(mx - 24, my - 14, 'likelihood', { ...S13, fill: MU }) + L(mx + 2.5 * cs, my + 5 * cs + 38, 'impact', M13);
        for (let Lk = 5; Lk >= 1; Lk--) for (let I = 1; I <= 5; I++) { const x = mx + (I - 1) * cs, y = my + (5 - Lk) * cs; o += `<rect x="${x}" y="${y}" width="${cs - 2}" height="${cs - 2}" rx="4" fill="${NX.mix(band(Lk * I), '#ffffff', Lk * I >= 15 ? 0.42 : 0.6)}"/>`; }
        for (let k = 1; k <= 5; k++) o += L(mx - 12, my + (5 - k) * cs + cs / 2 + 4, String(k), M13) + L(mx + (k - 1) * cs + cs / 2, my + 5 * cs + 16, String(k), M13);
        let ap = '';
        for (let Lk = 1; Lk <= 5; Lk++) for (let I = 1; I <= 5; I++) { if (Lk * I < 10) continue; const x = mx + (I - 1) * cs - 1, y = my + (5 - Lk) * cs - 1; if (I === 1 || Lk * (I - 1) < 10) ap += `M${x},${y} v${cs} `; if (Lk === 1 || (Lk - 1) * I < 10) ap += `M${x},${y + cs} h${cs} `; }
        if (s >= 1) o += `<path d="${ap}" stroke="${INK}" stroke-width="3" stroke-dasharray="6 4" fill="none"/>`;
        const cells = {}, slot = (Lk, I) => { const k = Lk + ',' + I, n = (cells[k] = (cells[k] || 0) + 1) - 1; return [mx + (I - 1) * cs + (n % 2 ? cs * 0.7 : cs * 0.3) - 1, my + (5 - Lk) * cs + (n > 1 ? cs * 0.7 : cs * 0.3) - 1]; };
        if (s >= 1) {
          const pins = [];
          Array.from({ length: nv }, (_, i) => i).forEach((i) => { const r = R[i], tre = showT(i), rr = tre ? res(i) : [r.L, r.I], [gx, gy] = slot(r.L, r.I); hits.push({ i, x: gx, y: gy }); if (tre) { pins.push(['g', i, gx, gy]); if (rr) { const [px, py] = slot(rr[0], rr[1]); pins.push(['a', i, gx, gy, px, py]); pins.push(['p', i, px, py, rr]); } else pins.push(['x', i, gx, gy]); } else pins.push(['p', i, gx, gy, rr]); });
          pins.forEach((p) => {
            const [k, i] = p, on = i === sel && s >= 2;
            if (k === 'g') o += `<circle cx="${f(p[2])}" cy="${f(p[3])}" r="12" fill="none" stroke="${INK}" stroke-width="2" stroke-dasharray="3 3" opacity=".55"/>`;
            else if (k === 'a') o += NX.arrow(p[2], p[3], p[4], p[5], { color: INK, width: 2, head: 7, op: 0.6 });
            else if (k === 'x') o += NX.crack(p[2], p[3], 0.45);
            else o += (on ? `<circle cx="${f(p[2])}" cy="${f(p[3])}" r="16" fill="none" stroke="${ctx.color}" stroke-width="3"/>` : '') + NX.token(p[2], p[3], R[i].id, { r: 13, size: 13, fill: INK });
          });
          if (b && s >= 4) { const [px, py] = slot(4, 5); o += `<circle cx="${f(px)}" cy="${f(py)}" r="17" fill="none" stroke="${RED}" stroke-width="2.5" stroke-dasharray="4 3"/>` + NX.token(px, py, '?', { r: 13, size: 14, fill: RED }); }
          if (drag) o += NX.token(drag.x, drag.y, R[drag.i].id, { r: 14, size: 13, fill: ctx.color, op: 0.85 });
        } else o += NX.bubble(mx + 20, my + 60, Math.min(240, 5 * cs - 30), 'Not scored yet: first, write each risk down.', { px: mx + 40, py: my + 160 });
        const rx = pad, rw = side ? mx - 60 - pad : W - 2 * pad, ry0 = side ? 34 : my + 5 * cs + 58, rh = side ? 30 : 25, wTr = rw >= 560;
        o += L(rx, ry0, 'risk register', S14);
        for (let i = 0; i < nv; i++) {
          const r = R[i], y = ry0 + 14 + i * rh, sc = r.L * r.I, tre = s >= 2 && showT(i), rr = tre ? res(i) : null, on = i === sel && s >= 2;
          if (on) o += `<rect x="${rx - 4}" y="${y}" width="${rw + 8}" height="${rh - 2}" rx="6" fill="${ctx.color}" fill-opacity=".16"/>`;
          o += NX.token(rx + 12, y + rh / 2 - 1, r.id, { r: 11, size: 13, fill: s >= 1 ? band(sc) : FADE }) + L(rx + 30, y + rh / 2 + 4, r.n, S13);
          if (s >= 1) {
            const sTxt = rr ? `${sc} → ${rr[0] * rr[1]}` : tre ? `${sc} → 0` : String(sc);
            o += L(rx + rw, y + rh / 2 + 4, sTxt, { anchor: 'end', size: 13, fill: rr && rr[0] * rr[1] >= 10 ? RD : IN });
            if (wTr && tre) o += L(rx + rw - 76, y + rh / 2 + 4, tr[i] === 'reduce' ? `reduce: ${r.c}` : tr[i] === 'transfer' ? 'transfer: insurance' : tr[i], { anchor: 'end', size: 13, fill: MU });
          }
        }
        let y = ry0 + 14 + nv * rh + 8;
        if (s >= 4) {
          const CK = side || W >= 720 ? ['password policy', 'firewall in place', 'yearly training', 'backups tested', 'antivirus', 'access reviews'] : ['passwords', 'firewall', 'training', 'backups', 'antivirus', 'reviews'];
          const cols = 3, cw2 = rw / cols;
          o += L(rx, y + 16, 'compliance checklist: 6 of 6', { ...S14, fill: 'var(--good)' });
          CK.forEach((t, i) => { const x = rx + (i % cols) * cw2, yy = y + 30 + Math.floor(i / cols) * 24; o += NX.tick(x + 8, yy + 6, 0.45) + L(x + 22, yy + 11, t, S13); });
          y += 30 + 2 * 24 + 4;
        }
        ctx.setH(Math.max(y + 6, side ? my + 5 * cs + 48 : 0));
        ctx.draw(o);
        const tot = (fn) => R.slice(0, 6).reduce((a, r, i) => a + fn(r, i), 0), inh = tot((r) => r.L * r.I), rs = tot((r, i) => { const x = res(i); return x ? x[0] * x[1] : 0; });
        const r = R[sel], sc = r.L * r.I, x2 = res(sel), sc2 = x2 ? x2[0] * x2[1] : 0, top = R.slice(0, 6).reduce((a, q) => (q.L * q.I > a.L * a.I ? q : a));
        if (s === 0) ctx.say('Six risks written down. Next, place each one by how likely it is and how much it would hurt.');
        else if (s === 1) ctx.say(`Highest: ${top.id}, ${top.n.toLowerCase()}: ${top.L} × ${top.I} = ${top.L * top.I}. Drag a pin, or tap a cell, to re-score the selected risk.`);
        else if (s === 2) ctx.say(tr[sel] === 'reduce' ? `${r.id} reduce with ${r.c}: ${r.L} × ${r.I} = ${sc} becomes ${x2[0]} × ${x2[1]} = ${sc2}.` : tr[sel] === 'transfer' ? `${r.id} transfer: impact ${r.I} → ${x2[1]}, score ${sc} → ${sc2}. The insurer pays; the loss of trust stays yours.` : tr[sel] === 'accept' ? `${r.id} accept: stays at ${sc}, with a named owner and a review date.` : `${r.id} avoid: stop the activity and the risk is gone, along with whatever the activity earned.`);
        else if (s === 3) ctx.say(`Total score ${inh} before treatment, ${rs} after: lower, never zero. ${R.slice(0, 6).filter((q, i) => tr[i] === 'accept').map((q) => q.id).join(', ') || 'Nothing'} accepted with an owner and a review date.`);
        else ctx.say(b ? 'Checklist 6 of 6 green, yet the leaked key was never assessed: likelihood 4 × impact 5 = 20, critical and untreated.' : `Checklist 6 of 6, and the register caught R7: ${tr[6] === 'reduce' ? `${R[6].c} cuts it from ${R[6].L * R[6].I} to ${res(6)[0] * res(6)[1]}` : `treated by ${tr[6]}`}.`);
      }
      return { render: paint, destroy() { svg.removeEventListener('pointerdown', down); svg.removeEventListener('pointermove', move); svg.removeEventListener('pointerup', up); svg.removeEventListener('pointercancel', up); } };
    },
  });
})();

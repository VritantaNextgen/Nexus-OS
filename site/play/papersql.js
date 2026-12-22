/* PaperSQL: a small SQL engine in plain JavaScript for the NEXUS-CS playground.
   The reference is SQLite: for everything supported, results match SQLite (values, storage classes,
   NULL logic, integer/real arithmetic, comparison and sort order, LIKE rules, aggregates, column names).
   Anything unsupported throws a PaperSQL.Error naming it, never a silent wrong answer.

   API:  const db = PaperSQL.open();
         db.exec(sql) -> [{columns, rows, types} | {changes}]   one entry per statement
         PaperSQL.format(result) -> text ("a | b" header, one line per row, "(no rows)" when empty)
         PaperSQL.cell(value, type) -> the text of one cell (reals like Python's "%.15g", plus ".0")
   Values: NULL -> null, INTEGER -> number (BigInt beyond 2^53), REAL -> number, TEXT -> string.
   Errors: PaperSQL.Error with .message (plain English) and .pos (character offset in the SQL).
   Tested against Python's sqlite3 by tools/test_papersql.py. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.PaperSQL = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  /* ================= errors ================= */
  class PaperSQLError extends Error {
    constructor(message, pos) { super(message); this.name = 'PaperSQL.Error'; this.pos = pos == null ? null : pos; }
  }
  const fail = (msg, pos) => { throw new PaperSQLError(msg, pos); };
  const unsupported = (what, pos) => fail(`PaperSQL does not support ${what} yet`, pos);
  const NTH = (i) => i + (i % 10 === 1 && i % 100 !== 11 ? 'st' : i % 10 === 2 && i % 100 !== 12 ? 'nd' : i % 10 === 3 && i % 100 !== 13 ? 'rd' : 'th');

  /* ================= values =================
     null = NULL, bigint = INTEGER (64-bit), number = REAL, string = TEXT. */
  const MAXI = (1n << 63n) - 1n, MINI = -(1n << 63n);
  const isNum = (v) => typeof v === 'bigint' || typeof v === 'number';
  const typeName = (v) => (v === null ? 'null' : typeof v === 'bigint' ? 'integer' : typeof v === 'number' ? 'real' : 'text');
  const isDigit = (c) => c >= '0' && c <= '9';
  const isSpace = (c) => c === ' ' || c === '\t' || c === '\n' || c === '\r' || c === '\f' || c === '\v';

  // sqlite3AtoF: rc 1 = pure integer text, 2+ = has '.' or exponent, 0 = not a number,
  // -1 = not a number but a valid prefix with '.' or 'e'. val = value of the numeric prefix.
  function atof(z) {
    const n = z.length; let i = 0;
    while (i < n && isSpace(z[i])) i++;
    if (i >= n) return { rc: 0, val: 0 };
    const st = i;
    if (z[i] === '-' || z[i] === '+') i++;
    let nDigit = 0, eType = 1, eValid = 1;
    while (i < n && isDigit(z[i])) { i++; nDigit++; }
    let end = i;
    if (i < n && z[i] === '.') { i++; eType++; while (i < n && isDigit(z[i])) { i++; nDigit++; } end = i; }
    if (i < n && (z[i] === 'e' || z[i] === 'E')) {
      i++; eValid = 0; eType++;
      if (i < n && (z[i] === '-' || z[i] === '+')) i++;
      while (i < n && isDigit(z[i])) { i++; eValid = 1; }
      if (eValid) end = i;
    }
    while (i < n && isSpace(z[i])) i++;
    let val = nDigit ? parseFloat(z.slice(st, end)) : 0;
    if (i === n && nDigit > 0 && eValid) return { rc: eType, val };
    if (eType >= 2 && (eType === 3 || eValid) && nDigit > 0) return { rc: -1, val };
    return { rc: 0, val };
  }
  // sqlite3Atoi64: rc 0 ok, 1 trailing text, 2 too big, 3 exactly 2^63, -1 no digits; val clamped
  function atoi64(z) {
    const n = z.length; let i = 0, neg = false;
    while (i < n && isSpace(z[i])) i++;
    if (i < n && (z[i] === '-' || z[i] === '+')) { neg = z[i] === '-'; i++; }
    const zStart = i;
    while (i < n && z[i] === '0') i++;
    const ds = i;
    while (i < n && isDigit(z[i])) i++;
    const digits = z.slice(ds, i);
    let rc = 0;
    if (!digits.length && ds === zStart) rc = -1;
    else for (let j = i; j < n; j++) if (!isSpace(z[j])) { rc = 1; break; }
    const u = digits.length ? BigInt(digits) : 0n;
    if (u <= MAXI) return { rc, val: neg ? -u : u };
    if (u === MAXI + 1n) return neg ? { rc, val: MINI } : { rc: 3, val: MAXI };
    return { rc: 2, val: neg ? MINI : MAXI };
  }
  function dbl2int(r) {
    if (r !== r) return MINI;
    if (r <= -9223372036854775808) return MINI;
    if (r >= 9223372036854775807) return MAXI;
    return BigInt(Math.trunc(r));
  }
  const realSameAsInt = (r, i) => r === 0 || (Number(i) === r && i >= -2251799813685248n && i < 2251799813685248n);
  function intAff(r) { // a REAL that is an exact integer becomes INTEGER (column affinity)
    const ix = dbl2int(r);
    return Number(ix) === r && ix > MINI && ix < MAXI && !Object.is(r, -0) ? ix : (r === 0 ? 0n : r);
  }
  // applyNumericAffinity: text that looks like a number becomes INTEGER or REAL
  function numAff(z, tryInt) {
    const a = atof(z);
    if (a.rc <= 0) return z;
    if (a.rc === 1) {
      const ix = dbl2int(a.val);
      if (realSameAsInt(a.val, ix)) return ix;
      const b = atoi64(z); if (b.rc === 0) return b.val;
    }
    return tryInt ? intAff(a.val) : a.val;
  }
  // numeric value used by arithmetic (text '12abc' is 12, 'abc' is 0)
  function strToNum(z) {
    const a = atof(z);
    if (a.rc <= 0) {
      if (a.rc === 0) { const b = atoi64(z); if (b.rc <= 1) return b.val; }
      return a.val;
    }
    if (a.rc === 1) { const b = atoi64(z); if (b.rc === 0) return b.val; }
    return a.val;
  }
  const numVal = (v) => (typeof v === 'string' ? strToNum(v) : v);
  const toReal = (v) => (typeof v === 'number' ? v : typeof v === 'bigint' ? Number(v) : v === null ? 0 : atof(v).val);
  const toInt = (v) => (typeof v === 'bigint' ? v : typeof v === 'number' ? dbl2int(v) : v === null ? 0n : atoi64(v).val);
  // truth value: true, false or null (unknown)
  function truth(v) {
    if (v === null) return null;
    if (typeof v === 'bigint') return v !== 0n;
    if (typeof v === 'number') return v !== 0;
    return toReal(v) !== 0;
  }
  const bool = (b) => (b === null ? null : b ? 1n : 0n);

  /* ---- exact decimal digits of a double (BigInt arithmetic) ---- */
  const P10 = [1n]; const pow10 = (k) => { while (P10.length <= k) P10.push(P10[P10.length - 1] * 10n); return P10[k]; };
  const DV = new DataView(new ArrayBuffer(8));
  function decomp(ax) { // ax = mant * 2^exp
    DV.setFloat64(0, ax);
    const hi = DV.getUint32(0), lo = DV.getUint32(4), be = (hi >>> 20) & 0x7ff;
    const m = (BigInt(hi & 0xfffff) << 32n) | BigInt(lo);
    return be === 0 ? [m, -1074] : [m | (1n << 52n), be - 1075];
  }
  function cmpPow(a, b) { // sign of 2^a - 10^b
    let L = 1n, R = 1n;
    if (a >= 0) L <<= BigInt(a); else R <<= BigInt(-a);
    if (b >= 0) R *= pow10(b); else L *= pow10(-b);
    return L < R ? -1 : L > R ? 1 : 0;
  }
  function floorLog10Pow2(p) {
    let e = Math.floor(p * 0.3010299956639812);
    while (cmpPow(p, e) < 0) e--;
    while (cmpPow(p, e + 1) >= 0) e++;
    return e;
  }
  function scaled(ax, k) { // round-half-even(ax * 10^k)
    const [m, e] = decomp(ax);
    let num = m, den = 1n;
    if (e >= 0) num <<= BigInt(e); else den <<= BigInt(-e);
    if (k >= 0) num *= pow10(k); else den *= pow10(-k);
    let q = num / den; const r2 = 2n * (num - q * den);
    if (r2 > den || (r2 === den && (q & 1n))) q++;
    return q;
  }
  const log2floor = (ax) => { const [m, e] = decomp(ax); return e + m.toString(2).length - 1; };
  // SQLite renders a REAL from an 18-19 digit decimal approximation (scaled by the binary exponent)
  function rawDigits(ax) {
    const k = 17 - floorLog10Pow2(log2floor(ax));
    const R = scaled(ax, k).toString();
    return { R, dp: R.length - k };
  }
  function roundHalfUp(R, dp, n) {
    if (R.length <= n) return { d: R, dp };
    let s = (BigInt(R.slice(0, n)) + (R.charCodeAt(n) >= 53 ? 1n : 0n)).toString();
    if (s.length > n) { s = s.slice(0, n); dp++; }
    return { d: s, dp };
  }
  // REAL -> TEXT exactly as SQLite 3.53 does it (CAST, ||, text functions, TEXT columns):
  // 17 significant digits, or 15 when those round-trip and digits 14-16 are 000 / digits 15-16 are 99.
  function realToText(x) {
    if (x !== x) return '';
    if (x === 0) return '0.0';
    if (!isFinite(x)) return x > 0 ? 'Inf' : '-Inf';
    const sign = x < 0 ? '-' : '', ax = Math.abs(x);
    const { R, dp } = rawDigits(ax);
    let { d, dp: p } = roundHalfUp(R, dp, 17);
    if (R.length > 16 && (R.slice(14, 16) === '99' || R.slice(13, 16) === '000')) {
      const c = roundHalfUp(R, dp, 15);
      if (parseFloat('0.' + c.d + 'e' + c.dp) === ax) { d = c.d; p = c.dp; }
    }
    d = d.replace(/0+$/, '') || '0';
    const e = p - 1;
    if (e < -4 || e > 16) return sign + d[0] + '.' + (d.slice(1) || '0') + 'e' + (e < 0 ? '-' : '+') + String(Math.abs(e)).padStart(2, '0');
    if (p <= 0) return sign + '0.' + '0'.repeat(-p) + d;
    if (d.length <= p) return sign + d + '0'.repeat(p - d.length) + '.0';
    return sign + d.slice(0, p) + '.' + d.slice(p);
  }
  // display format shared with the tests: Python's "%.15g" (correctly rounded), plus ".0" if no '.', 'e', 'n'
  function fmtReal(v) {
    if (v !== v) return 'nan';
    if (!isFinite(v)) return v > 0 ? 'inf' : '-inf';
    if (v === 0) return Object.is(v, -0) ? '-0.0' : '0.0';
    const sign = v < 0 ? '-' : '', ax = Math.abs(v);
    let e10 = floorLog10Pow2(log2floor(ax)), q = scaled(ax, 14 - e10);
    while (q >= pow10(15)) { e10++; q = scaled(ax, 14 - e10); }
    const d = q.toString();
    let s;
    if (e10 < -4 || e10 >= 15) { const m = d.replace(/0+$/, ''); s = m[0] + (m.length > 1 ? '.' + m.slice(1) : '') + 'e' + (e10 < 0 ? '-' : '+') + String(Math.abs(e10)).padStart(2, '0'); }
    else if (e10 >= 0) { const fp = d.slice(e10 + 1).replace(/0+$/, ''); s = d.slice(0, e10 + 1) + (fp ? '.' + fp : ''); }
    else s = '0.' + '0'.repeat(-e10 - 1) + d.replace(/0+$/, '');
    s = sign + s;
    return /[.en]/.test(s) ? s : s + '.0';
  }
  const toText = (v) => (typeof v === 'string' ? v : typeof v === 'bigint' ? v.toString() : realToText(v));

  // ROUND(x, n): SQLite prints x with n decimals from its digit approximation (half up), then parses
  function roundReal(x, n) {
    if (x < -4503599627370496 || x > 4503599627370496 || x !== x) return x;
    if (n === 0) return Number(dbl2int(x + (x < 0 ? -0.5 : 0.5)));
    if (x === 0) return 0;
    const neg = x < 0, { R, dp } = rawDigits(Math.abs(x));
    let d = R, p = dp; const iRound = dp + n;
    if (iRound === 0 && R[0] >= '5') { d = '1'; p = dp + 1; }
    else if (iRound <= 0) return neg ? -0 : 0;
    else if (iRound < R.length) ({ d, dp: p } = roundHalfUp(R, dp, iRound));
    const r = parseFloat('0.' + d + 'e' + p);
    return neg ? -r : r;
  }

  /* ---- affinity ---- */
  function typeAff(type) {
    const u = (type || '').toUpperCase();
    if (u.includes('INT')) return 'INTEGER';
    if (u.includes('CHAR') || u.includes('CLOB') || u.includes('TEXT')) return 'TEXT';
    if (u.includes('BLOB') || !u) return 'BLOB';
    if (u.includes('REAL') || u.includes('FLOA') || u.includes('DOUB')) return 'REAL';
    return 'NUMERIC';
  }
  const isNumAff = (a) => a === 'NUMERIC' || a === 'INTEGER' || a === 'REAL';
  function applyAff(v, aff) { // storage affinity (INSERT / UPDATE)
    if (v === null) return null;
    if (aff === 'INTEGER' || aff === 'NUMERIC') return typeof v === 'string' ? numAff(v, true) : typeof v === 'number' ? intAff(v) : v;
    if (aff === 'REAL') { const x = typeof v === 'string' ? numAff(v, true) : v; return typeof x === 'bigint' ? Number(x) : x; }
    if (aff === 'TEXT') return toText(v);
    return v;
  }
  // affinity used for a comparison between two expressions ('' = none)
  function cmpAffinity(a1, a2) {
    if (a1 && a2) return isNumAff(a1) || isNumAff(a2) ? 'NUMERIC' : '';
    const a = a1 || a2;
    return isNumAff(a) ? 'NUMERIC' : a === 'TEXT' ? 'TEXT' : '';
  }
  const cmpConv = (v, aff) => (aff === 'NUMERIC' ? (typeof v === 'string' ? numAff(v, false) : v) : aff === 'TEXT' && isNum(v) ? toText(v) : v);

  /* ---- ordering: NULL < numbers < text; text by code point (= UTF-8 byte order) ---- */
  function strCmp(a, b) {
    if (a === b) return 0;
    const n = Math.min(a.length, b.length);
    for (let i = 0; i < n; i++) {
      let x = a.charCodeAt(i), y = b.charCodeAt(i);
      if (x !== y) {
        if (x >= 0xd800 && x <= 0xdfff) x += 0x2000; else if (x >= 0xe000) x -= 0x800;
        if (y >= 0xd800 && y <= 0xdfff) y += 0x2000; else if (y >= 0xe000) y -= 0x800;
        return x < y ? -1 : 1;
      }
    }
    return a.length < b.length ? -1 : a.length > b.length ? 1 : 0;
  }
  function cmp(a, b) { // both non-null
    const na = isNum(a), nb = isNum(b);
    if (na && nb) return a < b ? -1 : a > b ? 1 : 0;
    if (na) return -1;
    if (nb) return 1;
    return strCmp(a, b);
  }
  function cmpNull(a, b) { if (a === null || b === null) return a === b ? 0 : a === null ? -1 : 1; return cmp(a, b); }
  function valKey(v) { // equal values (1 and 1.0 too) share a key
    if (v === null) return 'N';
    if (typeof v === 'bigint') return 'n' + v;
    if (typeof v === 'number') {
      if (Number.isInteger(v) && Math.abs(v) <= 9223372036854775808) { const b = BigInt(v); if (b >= MINI && b <= MAXI) return 'n' + b; }
      return 'n' + v;
    }
    return 's' + v;
  }
  const rowKey = (r) => r.map(valKey).join('\u0001');

  /* ---- arithmetic with SQLite's rules ---- */
  function arith(op, a, b) {
    if (a === null || b === null) return null;
    const x = numVal(a), y = numVal(b);
    if (typeof x === 'bigint' && typeof y === 'bigint') {
      let r;
      switch (op) {
        case '+': r = x + y; break;
        case '-': r = x - y; break;
        case '*': r = x * y; break;
        case '/': if (y === 0n) return null; if (y === -1n && x === MINI) { r = null; break; } return x / y; // truncates like C
        default: if (y === 0n) return null; return x % (y === -1n ? 1n : y);
      }
      if (r !== null && r >= MINI && r <= MAXI) return r; // overflow falls through to REAL
    }
    let r;
    const fa = Number(x), fb = Number(y);
    switch (op) {
      case '+': r = fa + fb; break;
      case '-': r = fa - fb; break;
      case '*': r = fa * fb; break;
      case '/': if (fb === 0) return null; r = fa / fb; break;
      default: { // % on reals uses the integer parts, result is REAL
        let ib = toInt(b); const ia = toInt(a);
        if (ib === 0n) return null; if (ib === -1n) ib = 1n;
        r = Number(ia % ib);
      }
    }
    return r !== r ? null : r;
  }
  function bitop(op, a, b) {
    if (a === null || b === null) return null;
    let x = toInt(a), y = toInt(b);
    if (op === '&') return x & y;
    if (op === '|') return x | y;
    let left = op === '<<';
    if (y === 0n) return x;
    if (y < 0n) { left = !left; y = y > -64n ? -y : 64n; }
    if (y >= 64n) return x >= 0n || left ? 0n : -1n;
    return left ? BigInt.asIntN(64, x << y) : x >> y;
  }
  function concat(a, b) { return a === null || b === null ? null : toText(a) + toText(b); }

  /* ---- LIKE / GLOB: a port of SQLite's patternCompare (0 match, 1 no match, 2 no wildcard match) ---- */
  function patternCompare(P, S, glob, other, ALL, ONE) {
    const lc = (c) => (c >= 65 && c <= 90 ? c + 32 : c);
    const eq = (a, b) => a === b || (!glob && a < 128 && b < 128 && lc(a) === lc(b));
    function go(pi, si) {
      while (pi < P.length) {
        let c = P[pi++];
        if (ALL && c === ALL) {
          while (pi < P.length && ((ALL && P[pi] === ALL) || (ONE && P[pi] === ONE))) {
            if (P[pi] === ONE) { if (si >= S.length) return 2; si++; }
            pi++;
          }
          if (pi >= P.length) return 0;
          c = P[pi];
          if (other && c === other) {
            if (glob) { while (si < S.length) { const b = go(pi, si); if (b !== 1) return b; si++; } return 2; }
            if (pi + 1 >= P.length) return 2;
            c = P[pi + 1]; pi += 2;
          } else pi++;
          while (si < S.length) { const ch = S[si++]; if (!eq(c, ch)) continue; const b = go(pi, si); if (b !== 1) return b; }
          return 2;
        }
        if (other && c === other) {
          if (!glob) {
            if (pi >= P.length) return 1;
            c = P[pi++];
            if (si >= S.length || !eq(c, S[si++])) return 1;
            continue;
          }
          if (si >= S.length) return 1;
          const ch = S[si++];
          let prior = 0, seen = false, invert = false, c2 = P[pi++];
          if (c2 === 94) { invert = true; c2 = P[pi++]; }
          if (c2 === 93) { if (ch === 93) seen = true; c2 = P[pi++]; }
          while (c2 !== undefined && c2 !== 93) {
            if (c2 === 45 && P[pi] !== 93 && pi < P.length && prior > 0) { c2 = P[pi++]; if (ch >= prior && ch <= c2) seen = true; prior = 0; }
            else { if (ch === c2) seen = true; prior = c2; }
            c2 = P[pi++];
          }
          if (c2 === undefined || seen === invert) return 1;
          continue;
        }
        if (si >= S.length) return 1;
        const c2 = S[si++];
        if (eq(c, c2)) continue;
        if (ONE && c === ONE) continue;
        return 1;
      }
      return si >= S.length ? 0 : 1;
    }
    return go(0, 0);
  }
  const cps = (s) => Array.from(s, (c) => c.codePointAt(0));
  function likeFn(glob, pat, str, esc, hasEsc, pos) {
    let other = glob ? 91 : 0, ALL = glob ? 42 : 37, ONE = glob ? 63 : 95;
    if (hasEsc) {
      if (esc === null) return null;
      const e = cps(toText(esc));
      if (e.length !== 1) fail('ESCAPE expression must be a single character', pos);
      other = e[0];
      if (other === ALL) ALL = 0;
      if (other === ONE) ONE = 0;
    }
    if (pat === null || str === null) return null;
    return patternCompare(cps(toText(pat)), cps(toText(str)), glob, other, ALL, ONE) === 0 ? 1n : 0n;
  }

  /* ================= tokenizer ================= */
  const RESERVED = new Set(('ALL ALTER AND AS AUTOINCREMENT BETWEEN BY CASE CHECK COLLATE COMMIT CONSTRAINT CREATE CROSS ' +
    'DEFAULT DEFERRABLE DELETE DISTINCT DROP ELSE ESCAPE EXCEPT EXISTS FOREIGN FROM FULL GLOB GROUP HAVING IN INDEX ' +
    'INNER INSERT INTERSECT INTO IS ISNULL JOIN LEFT LIKE LIMIT NATURAL NOT NOTNULL NULL OFFSET ON OR ORDER OUTER ' +
    'PRIMARY REFERENCES RETURNING RIGHT SELECT SET TABLE THEN TO TRANSACTION UNION UNIQUE UPDATE USING VALUES WHEN ' +
    'WHERE WINDOW REGEXP MATCH END CAST').split(' '));
  function tokenize(sql) {
    const toks = [], n = sql.length;
    let i = 0;
    while (i < n) {
      const c = sql[i], s = i;
      if (isSpace(c)) { i++; continue; }
      if (c === '-' && sql[i + 1] === '-') { while (i < n && sql[i] !== '\n') i++; continue; }
      if (c === '/' && sql[i + 1] === '*') { const j = sql.indexOf('*/', i + 2); i = j < 0 ? n : j + 2; continue; }
      if ((c === 'x' || c === 'X') && sql[i + 1] === "'") unsupported("BLOB literals (X'...')", s);
      if (/[A-Za-z_\u0080-￿]/.test(c)) {
        while (i < n && /[A-Za-z0-9_$\u0080-￿]/.test(sql[i])) i++;
        const v = sql.slice(s, i); toks.push({ t: 'id', v, u: v.toUpperCase(), s, e: i }); continue;
      }
      if (c === '"' || c === '`' || c === '[') {
        const close = c === '[' ? ']' : c; let v = ''; i++;
        for (;;) {
          if (i >= n) fail(`this quoted name is never closed: ${sql.slice(s, s + 20)}`, s);
          if (sql[i] === close) { if (close !== ']' && sql[i + 1] === close) { v += close; i += 2; continue; } i++; break; }
          v += sql[i++];
        }
        toks.push({ t: 'qid', v, u: v.toUpperCase(), s, e: i }); continue;
      }
      if (c === "'") {
        let v = ''; i++;
        for (;;) {
          if (i >= n) fail('this text literal is never closed (a \' is missing)', s);
          if (sql[i] === "'") { if (sql[i + 1] === "'") { v += "'"; i += 2; continue; } i++; break; }
          v += sql[i++];
        }
        toks.push({ t: 'str', v, s, e: i }); continue;
      }
      if (isDigit(c) || (c === '.' && isDigit(sql[i + 1] || ''))) {
        if (c === '0' && (sql[i + 1] === 'x' || sql[i + 1] === 'X') && /[0-9a-fA-F]/.test(sql[i + 2] || '')) {
          i += 2; while (i < n && /[0-9a-fA-F]/.test(sql[i])) i++;
        } else {
          while (i < n && isDigit(sql[i])) i++;
          if (sql[i] === '.') { i++; while (i < n && isDigit(sql[i])) i++; }
          if ((sql[i] === 'e' || sql[i] === 'E') && (isDigit(sql[i + 1] || '') || (/[+-]/.test(sql[i + 1] || '') && isDigit(sql[i + 2] || '')))) {
            i += 2; while (i < n && isDigit(sql[i])) i++;
          }
        }
        if (i < n && /[A-Za-z0-9_$]/.test(sql[i])) fail(`unrecognized token: "${sql.slice(s, i + 1)}"`, s);
        toks.push({ t: 'num', v: sql.slice(s, i), s, e: i }); continue;
      }
      if ('?:@$'.includes(c)) unsupported('query parameters (?, :name)', s);
      const two = sql.slice(i, i + 2);
      if (['||', '<=', '>=', '<>', '!=', '==', '<<', '>>', '->'].includes(two)) {
        if (two === '->') unsupported('the JSON operators -> and ->>', s);
        toks.push({ t: 'op', v: two, s, e: i + 2 }); i += 2; continue;
      }
      if ('+-*/%<>=(),;.&|~'.includes(c)) { toks.push({ t: 'op', v: c, s, e: i + 1 }); i++; continue; }
      fail(`unrecognized token: "${c}"`, s);
    }
    toks.push({ t: 'eof', v: '', s: n, e: n });
    return toks;
  }

  /* ================= parser ================= */
  const KNOWN_FUNCS = new Set(('changes char date datetime format glob hex julianday last_insert_rowid like likelihood likely ' +
    'load_extension lower ltrim octet_length printf quote random randomblob sign soundex sqlite_version strftime time ' +
    'total_changes trim unhex unicode unixepoch unlikely upper zeroblob json json_extract acos asin atan ceil ceiling cos ' +
    'degrees exp floor ln log log10 log2 mod pi pow power radians sin sqrt tan trunc row_number rank dense_rank ntile ' +
    'lag lead first_value last_value nth_value percent_rank cume_dist concat concat_ws median').split(' '));
  class Parser {
    constructor(sql) { this.sql = sql; this.toks = tokenize(sql); this.i = 0; }
    get p() { return this.toks[this.i]; }
    peek(k) { return this.toks[Math.min(this.i + k, this.toks.length - 1)]; }
    next() { const t = this.toks[this.i]; if (t.t !== 'eof') this.i++; return t; }
    is(u, k = 0) { const t = this.peek(k); return t.t === 'id' && t.u === u; }
    isOp(o, k = 0) { const t = this.peek(k); return t.t === 'op' && t.v === o; }
    accept(u) { return this.is(u) ? this.next() : null; }
    acceptOp(o) { return this.isOp(o) ? this.next() : null; }
    err(msg, t = this.p) {
      fail(`Syntax error near ${t.t === 'eof' ? 'the end of the SQL' : '"' + this.sql.slice(t.s, t.e) + '"'}: ${msg}`, t.s);
    }
    expect(u) { if (!this.is(u)) this.err(`expected ${u}`); return this.next(); }
    expectOp(o) { if (!this.isOp(o)) this.err(`expected "${o}"`); return this.next(); }
    isName(k = 0) { const t = this.peek(k); return t.t === 'qid' || (t.t === 'id' && !RESERVED.has(t.u)); }
    name(what) {
      const t = this.p;
      if (t.t === 'qid' || (t.t === 'id' && !RESERVED.has(t.u)) || t.t === 'str') { this.i++; return t.v; }
      if (t.t === 'id') this.err(`${t.u} is a reserved word; put it in double quotes to use it as ${what}`);
      this.err(`expected ${what}`);
    }
    end() { return this.toks[this.i - 1].e; }

    statement() {
      const t = this.p;
      if (t.t !== 'id') this.err('expected a statement such as SELECT, INSERT or CREATE TABLE');
      switch (t.u) {
        case 'SELECT': case 'VALUES': return this.select();
        case 'WITH': {
          const w = this.withClause();
          if (this.is('INSERT') || this.is('REPLACE')) return Object.assign(this.insert(), { with: w });
          if (this.is('UPDATE')) return Object.assign(this.update(), { with: w });
          if (this.is('DELETE')) return Object.assign(this.del(), { with: w });
          const s = this.compound(); s.with = w; return s;
        }
        case 'INSERT': case 'REPLACE': return this.insert();
        case 'UPDATE': return this.update();
        case 'DELETE': return this.del();
        case 'CREATE': return this.create();
        case 'DROP': return this.drop();
        case 'BEGIN': this.next(); if (this.is('DEFERRED') || this.is('IMMEDIATE') || this.is('EXCLUSIVE')) this.next(); this.accept('TRANSACTION'); return { k: 'begin' };
        case 'COMMIT': case 'END': this.next(); this.accept('TRANSACTION'); return { k: 'commit' };
        case 'ROLLBACK': this.next(); this.accept('TRANSACTION'); if (this.is('TO')) unsupported('ROLLBACK TO (savepoints)', t.s); return { k: 'rollback' };
        default:
          if (['PRAGMA', 'ALTER', 'EXPLAIN', 'ATTACH', 'DETACH', 'SAVEPOINT', 'RELEASE', 'VACUUM', 'ANALYZE', 'REINDEX'].includes(t.u)) unsupported(`${t.u} statements`, t.s);
          this.err('expected a statement such as SELECT, INSERT or CREATE TABLE');
      }
    }
    withClause() {
      this.expect('WITH');
      const rec = !!this.accept('RECURSIVE'), ctes = [];
      do {
        const pos = this.p.s, name = this.name('a name for the WITH table');
        let cols = null;
        if (this.acceptOp('(')) { cols = []; do cols.push(this.name('a column name')); while (this.acceptOp(',')); this.expectOp(')'); }
        this.expect('AS');
        if (this.accept('NOT')) this.expect('MATERIALIZED'); else this.accept('MATERIALIZED');
        this.expectOp('('); const sel = this.select(); this.expectOp(')');
        ctes.push({ name, cols, sel, rec, pos });
      } while (this.acceptOp(','));
      return ctes;
    }
    select() {
      const w = this.is('WITH') ? this.withClause() : null;
      const s = this.compound(); s.with = w; return s;
    }
    compound() {
      const pos = this.p.s, cores = [this.core()], ops = [];
      for (;;) {
        let op;
        if (this.accept('UNION')) op = this.accept('ALL') ? 'UNION ALL' : 'UNION';
        else if (this.is('INTERSECT') || this.is('EXCEPT')) op = this.next().u;
        else break;
        ops.push(op); cores.push(this.core());
      }
      let order = null, limit = null, offset = null;
      if (this.accept('ORDER')) { this.expect('BY'); order = this.orderList(); }
      if (this.accept('LIMIT')) {
        limit = this.expr();
        if (this.accept('OFFSET')) offset = this.expr();
        else if (this.acceptOp(',')) { offset = limit; limit = this.expr(); }
      }
      return { k: 'select', cores, ops, order, limit, offset, pos };
    }
    orderList() {
      const out = [];
      do {
        const x = this.expr();
        let desc = false, nulls = null;
        if (this.accept('DESC')) desc = true; else this.accept('ASC');
        if (this.accept('NULLS')) { if (this.accept('FIRST')) nulls = 'FIRST'; else { this.expect('LAST'); nulls = 'LAST'; } }
        out.push({ x, desc, nulls });
      } while (this.acceptOp(','));
      return out;
    }
    core() {
      const st = this.p;
      if (this.accept('VALUES')) {
        const rows = [];
        do { this.expectOp('('); const r = []; do r.push(this.expr()); while (this.acceptOp(',')); this.expectOp(')'); rows.push(r); } while (this.acceptOp(','));
        return { values: rows, pos: st.s };
      }
      if (!this.is('SELECT')) this.err('expected SELECT');
      this.next();
      const distinct = !!this.accept('DISTINCT');
      if (!distinct) this.accept('ALL');
      const cols = [];
      do {
        const t = this.p;
        if (this.isOp('*')) { this.next(); cols.push({ star: true, pos: t.s }); continue; }
        if ((t.t === 'id' || t.t === 'qid') && this.isOp('.', 1) && this.isOp('*', 2)) { this.i += 3; cols.push({ tstar: t.v, pos: t.s }); continue; }
        const x = this.expr(), text = this.sql.slice(t.s, this.end());
        let alias = null;
        if (this.accept('AS')) alias = this.name('a column alias');
        else if (this.isName() || this.p.t === 'str') alias = this.next().v;
        cols.push({ x, alias, text, pos: t.s });
      } while (this.acceptOp(','));
      let from = null, where = null, group = null, having = null;
      if (this.accept('FROM')) from = this.fromClause();
      if (this.accept('WHERE')) where = this.expr();
      if (this.accept('GROUP')) { this.expect('BY'); group = []; do group.push(this.expr()); while (this.acceptOp(',')); }
      if (this.accept('HAVING')) having = this.expr();
      if (this.is('WINDOW')) unsupported('WINDOW clauses', this.p.s);
      return { distinct, cols, from, where, group, having, pos: st.s };
    }
    fromClause() {
      const items = [this.tableItem()];
      for (;;) {
        let jt = null, natural = false;
        if (this.acceptOp(',')) jt = 'inner';
        else {
          if (this.accept('NATURAL')) natural = true;
          if (this.accept('LEFT')) { this.accept('OUTER'); jt = 'left'; }
          else if (this.is('RIGHT') || this.is('FULL')) unsupported(`${this.p.u} JOIN`, this.p.s);
          else if (this.accept('INNER') || this.accept('CROSS')) jt = 'inner';
          if (jt || natural || this.is('JOIN')) { this.expect('JOIN'); jt = jt || 'inner'; } else break;
        }
        const it = this.tableItem();
        it.jt = jt; it.natural = natural;
        if (this.accept('ON')) it.on = this.expr();
        else if (this.accept('USING')) { this.expectOp('('); it.using = []; do it.using.push(this.name('a column name')); while (this.acceptOp(',')); this.expectOp(')'); }
        items.push(it);
      }
      return items;
    }
    tableItem() {
      const t = this.p; let it;
      if (this.acceptOp('(')) {
        if (!(this.is('SELECT') || this.is('VALUES') || this.is('WITH'))) unsupported('parenthesised joins in FROM', t.s);
        const sel = this.select(); this.expectOp(')'); it = { sub: sel, pos: t.s };
      } else {
        let name = this.name('a table name');
        if (this.acceptOp('.')) { if (name.toLowerCase() !== 'main') unsupported('attached databases', t.s); name = this.name('a table name'); }
        if (this.isOp('(')) unsupported('table-valued functions', t.s);
        it = { name, pos: t.s };
      }
      if (this.accept('AS')) it.alias = this.name('a table alias');
      else if (this.isName()) it.alias = this.next().v;
      if (this.is('INDEXED') || (this.is('NOT') && this.is('INDEXED', 1))) unsupported('INDEXED BY', this.p.s);
      return it;
    }
    /* ---- expressions, lowest precedence first ---- */
    expr() { return this.orE(); }
    bin(op, l, r) { return { k: 'bin', op, l, r, s: l.s, end: r.end }; }
    orE() { let l = this.andE(); while (this.accept('OR')) l = this.bin('OR', l, this.andE()); return l; }
    andE() { let l = this.notE(); while (this.accept('AND')) l = this.bin('AND', l, this.notE()); return l; }
    notE() {
      if (this.is('NOT')) { const t = this.next(), x = this.notE(); return { k: 'un', op: 'NOT', x, s: t.s, end: x.end }; }
      return this.eqE();
    }
    eqE() {
      let l = this.relE();
      for (;;) {
        const t = this.p;
        if (t.t === 'op' && ['=', '==', '!=', '<>'].includes(t.v)) { this.next(); l = this.bin(t.v === '==' ? '=' : t.v === '<>' ? '!=' : t.v, l, this.relE()); continue; }
        if (this.accept('IS')) {
          let not = !!this.accept('NOT');
          if (this.accept('DISTINCT')) { this.expect('FROM'); not = !not; }
          const r = this.relE(); l = { k: 'is', not, l, r, s: l.s, end: r.end }; continue;
        }
        if (this.is('ISNULL') || this.is('NOTNULL')) { const w = this.next(); l = { k: 'isnull', not: w.u === 'NOTNULL', x: l, s: l.s, end: w.e }; continue; }
        if (this.is('NOT') && this.is('NULL', 1)) { this.next(); const w = this.next(); l = { k: 'isnull', not: true, x: l, s: l.s, end: w.e }; continue; }
        const save = this.i, not = !!this.accept('NOT');
        if (this.accept('IN')) {
          if (!this.isOp('(')) unsupported('IN followed by a table name; write IN (SELECT ...)', this.p.s);
          this.next();
          if (this.is('SELECT') || this.is('VALUES') || this.is('WITH')) { const sel = this.select(); const e = this.expectOp(')'); l = { k: 'insel', not, x: l, sel, s: l.s, end: e.e }; continue; }
          const list = [];
          if (!this.isOp(')')) do list.push(this.expr()); while (this.acceptOp(','));
          const e = this.expectOp(')'); l = { k: 'inlist', not, x: l, list, s: l.s, end: e.e }; continue;
        }
        if (this.is('LIKE') || this.is('GLOB')) {
          const op = this.next().u, r = this.relE();
          let esc = null, hasEsc = false;
          if (this.accept('ESCAPE')) { esc = this.relE(); hasEsc = true; }
          l = { k: 'like', glob: op === 'GLOB', not, l, r, esc, hasEsc, s: l.s, end: (esc || r).end }; continue;
        }
        if (this.accept('BETWEEN')) {
          const lo = this.relE(); this.expect('AND'); const hi = this.relE();
          l = { k: 'between', not, x: l, lo, hi, s: l.s, end: hi.end }; continue;
        }
        if (this.is('REGEXP') || this.is('MATCH')) unsupported(`the ${this.p.u} operator`, this.p.s);
        this.i = save; break;
      }
      return l;
    }
    relE() {
      let l = this.bitE();
      while (this.p.t === 'op' && ['<', '<=', '>', '>='].includes(this.p.v)) { const op = this.next().v; l = this.bin(op, l, this.bitE()); }
      return l;
    }
    bitE() {
      let l = this.addE();
      while (this.p.t === 'op' && ['&', '|', '<<', '>>'].includes(this.p.v)) { const op = this.next().v; l = this.bin(op, l, this.addE()); }
      return l;
    }
    addE() {
      let l = this.mulE();
      while (this.p.t === 'op' && (this.p.v === '+' || this.p.v === '-')) { const op = this.next().v; l = this.bin(op, l, this.mulE()); }
      return l;
    }
    mulE() {
      let l = this.catE();
      while (this.p.t === 'op' && ['*', '/', '%'].includes(this.p.v)) { const op = this.next().v; l = this.bin(op, l, this.catE()); }
      return l;
    }
    catE() { let l = this.unary(); while (this.acceptOp('||')) l = this.bin('||', l, this.unary()); return l; }
    unary() {
      const t = this.p;
      if (t.t === 'op' && (t.v === '-' || t.v === '+' || t.v === '~')) {
        this.next();
        const x = this.unary();
        if (t.v === '-' && x.k === 'num' && !x.neg) return { k: 'num', text: x.text, neg: true, s: t.s, end: x.end };
        return { k: 'un', op: t.v, x, s: t.s, end: x.end };
      }
      let x = this.primary();
      while (this.accept('COLLATE')) {
        const c = this.name('a collation name');
        if (c.toUpperCase() !== 'BINARY') unsupported(`COLLATE ${c}`, t.s);
      }
      return x;
    }
    primary() {
      const t = this.p;
      if (t.t === 'num') { this.next(); return { k: 'num', text: t.v, s: t.s, end: t.e }; }
      if (t.t === 'str') { this.next(); return { k: 'lit', v: t.v, s: t.s, end: t.e }; }
      if (t.t === 'op' && t.v === '(') {
        this.next();
        if (this.is('SELECT') || this.is('VALUES') || this.is('WITH')) { const sel = this.select(); const e = this.expectOp(')'); return { k: 'sub', sel, s: t.s, end: e.e }; }
        const x = this.expr();
        if (this.isOp(',')) unsupported('row values like (a, b)', t.s);
        const e = this.expectOp(')');
        return Object.assign({}, x, { ps: t.s, pend: e.e });
      }
      if (t.t === 'qid') {
        this.next();
        if (this.acceptOp('.')) { const c = this.p, n2 = this.name('a column name'); return { k: 'col', tbl: t.v, name: n2, s: t.s, end: c.e }; }
        return { k: 'col', name: t.v, s: t.s, end: t.e };
      }
      if (t.t !== 'id') this.err('expected an expression');
      switch (t.u) {
        case 'NULL': this.next(); return { k: 'lit', v: null, s: t.s, end: t.e };
        case 'CASE': return this.caseExpr();
        case 'CAST': {
          this.next(); this.expectOp('('); const x = this.expr(); this.expect('AS');
          const type = this.typeName(); const e = this.expectOp(')');
          return { k: 'cast', x, type, s: t.s, end: e.e };
        }
        case 'EXISTS': { this.next(); this.expectOp('('); const sel = this.select(); const e = this.expectOp(')'); return { k: 'exists', sel, s: t.s, end: e.e }; }
        case 'CURRENT_TIME': case 'CURRENT_DATE': case 'CURRENT_TIMESTAMP': unsupported(`${t.u} (dates and times)`, t.s);
        case 'RAISE': unsupported('RAISE()', t.s);
      }
      if (RESERVED.has(t.u)) this.err('expected an expression');
      this.next();
      if (this.isOp('(')) return this.call(t);
      if (this.acceptOp('.')) {
        const c = this.p; let n2 = this.name('a column name');
        if (this.acceptOp('.')) { const c3 = this.p; const n3 = this.name('a column name'); if (t.v.toLowerCase() !== 'main') unsupported('attached databases', t.s); return { k: 'col', tbl: n2, name: n3, s: t.s, end: c3.e }; }
        return { k: 'col', tbl: t.v, name: n2, s: t.s, end: c.e };
      }
      return { k: 'col', name: t.v, bare: true, s: t.s, end: t.e };
    }
    typeName() {
      const words = [];
      while (this.p.t === 'id' && !['PRIMARY', 'NOT', 'NULL', 'UNIQUE', 'CHECK', 'DEFAULT', 'COLLATE', 'REFERENCES', 'CONSTRAINT', 'GENERATED', 'AS'].includes(this.p.u)) words.push(this.next().v);
      if (this.isOp('(')) {
        this.next(); this.acceptOp('-') || this.acceptOp('+'); if (this.p.t !== 'num') this.err('expected a number'); this.next();
        if (this.acceptOp(',')) { this.acceptOp('-') || this.acceptOp('+'); if (this.p.t !== 'num') this.err('expected a number'); this.next(); }
        this.expectOp(')');
      }
      return words.join(' ');
    }
    caseExpr() {
      const t = this.next();
      const base = this.is('WHEN') ? null : this.expr(), whens = [];
      while (this.accept('WHEN')) { const w = this.expr(); this.expect('THEN'); whens.push([w, this.expr()]); }
      if (!whens.length) this.err('expected WHEN');
      const els = this.accept('ELSE') ? this.expr() : null;
      const e = this.expect('END');
      return { k: 'case', base, whens, els, s: t.s, end: e.e };
    }
    call(t) {
      this.expectOp('(');
      const node = { k: 'fn', name: t.v.toLowerCase(), args: [], star: false, distinct: false, s: t.s };
      if (this.acceptOp('*')) node.star = true;
      else if (!this.isOp(')')) {
        if (this.accept('DISTINCT')) node.distinct = true; else this.accept('ALL');
        do node.args.push(this.expr()); while (this.acceptOp(','));
        if (this.is('ORDER')) unsupported('ORDER BY inside an aggregate', this.p.s);
      }
      node.end = this.expectOp(')').e;
      if (this.is('FILTER')) unsupported('FILTER clauses on aggregates', this.p.s);
      if (this.is('OVER')) unsupported('window functions (OVER)', this.p.s);
      return node;
    }
    /* ---- data changes ---- */
    conflictClause() {
      if (!this.accept('OR')) return 'ABORT';
      const c = this.next();
      if (!['ROLLBACK', 'ABORT', 'FAIL', 'IGNORE', 'REPLACE'].includes(c.u)) this.err('expected ROLLBACK, ABORT, FAIL, IGNORE or REPLACE', c);
      return c.u;
    }
    tableRef() {
      const t = this.p; let name = this.name('a table name');
      if (this.acceptOp('.')) { if (name.toLowerCase() !== 'main') unsupported('attached databases', t.s); name = this.name('a table name'); }
      return { name, pos: t.s };
    }
    insert() {
      const t = this.next();
      const conflict = t.u === 'REPLACE' ? 'REPLACE' : this.conflictClause();
      this.expect('INTO');
      const tbl = this.tableRef();
      if (this.accept('AS')) this.name('an alias');
      let cols = null;
      if (this.acceptOp('(')) { cols = []; do cols.push({ name: this.name('a column name'), pos: this.toks[this.i - 1].s }); while (this.acceptOp(',')); this.expectOp(')'); }
      let src;
      if (this.accept('DEFAULT')) { this.expect('VALUES'); src = null; }
      else if (this.is('VALUES') || this.is('SELECT') || this.is('WITH')) src = this.select();
      else this.err('expected VALUES or SELECT');
      if (this.is('ON')) unsupported('UPSERT (ON CONFLICT ... DO)', this.p.s);
      if (this.is('RETURNING')) unsupported('RETURNING', this.p.s);
      return { k: 'insert', conflict, tbl, cols, src, pos: t.s };
    }
    update() {
      const t = this.next(), conflict = this.conflictClause(), tbl = this.tableRef();
      let alias = null;
      if (this.accept('AS')) alias = this.name('an alias'); else if (this.isName()) alias = this.next().v;
      this.expect('SET');
      const sets = [];
      do {
        if (this.isOp('(')) unsupported('row values in SET', this.p.s);
        const c = this.p, col = this.name('a column name');
        if (this.acceptOp('.')) unsupported('qualified names in SET', c.s);
        this.expectOp('='); sets.push({ col, pos: c.s, x: this.expr() });
      } while (this.acceptOp(','));
      if (this.is('FROM')) unsupported('UPDATE ... FROM', this.p.s);
      const where = this.accept('WHERE') ? this.expr() : null;
      if (this.is('ORDER') || this.is('LIMIT')) unsupported('ORDER BY / LIMIT on UPDATE', this.p.s);
      if (this.is('RETURNING')) unsupported('RETURNING', this.p.s);
      return { k: 'update', conflict, tbl, alias, sets, where, pos: t.s };
    }
    del() {
      const t = this.next(); this.expect('FROM');
      const tbl = this.tableRef();
      let alias = null;
      if (this.accept('AS')) alias = this.name('an alias'); else if (this.isName()) alias = this.next().v;
      const where = this.accept('WHERE') ? this.expr() : null;
      if (this.is('ORDER') || this.is('LIMIT')) unsupported('ORDER BY / LIMIT on DELETE', this.p.s);
      if (this.is('RETURNING')) unsupported('RETURNING', this.p.s);
      return { k: 'delete', tbl, alias, where, pos: t.s };
    }
    /* ---- schema ---- */
    ifNotExists() { if (this.is('IF')) { this.next(); this.expect('NOT'); this.expect('EXISTS'); return true; } return false; }
    create() {
      const t = this.next();
      if (this.is('TEMP') || this.is('TEMPORARY')) unsupported('TEMP tables', this.p.s);
      if (this.is('VIRTUAL') || this.is('TRIGGER')) unsupported(`CREATE ${this.p.u}`, this.p.s);
      const unique = !!this.accept('UNIQUE');
      if (this.accept('INDEX')) {
        const ine = this.ifNotExists(), name = this.name('an index name');
        this.expect('ON'); const tbl = this.tableRef(); this.expectOp('(');
        const cols = [];
        do {
          const c = this.p;
          if (!(c.t === 'qid' || (c.t === 'id' && !RESERVED.has(c.u))) || !(this.isOp(',', 1) || this.isOp(')', 1) || this.is('ASC', 1) || this.is('DESC', 1) || this.is('COLLATE', 1))) unsupported('indexes on expressions', c.s);
          cols.push({ name: this.next().v, pos: c.s });
          if (this.accept('COLLATE')) { const cn = this.name('a collation'); if (cn.toUpperCase() !== 'BINARY') unsupported(`COLLATE ${cn}`, c.s); }
          this.accept('ASC') || this.accept('DESC');
        } while (this.acceptOp(','));
        this.expectOp(')');
        if (this.is('WHERE')) unsupported('partial indexes (CREATE INDEX ... WHERE)', this.p.s);
        return { k: 'cindex', unique, ine, name, tbl, cols, pos: t.s };
      }
      if (unique) this.err('expected INDEX');
      if (this.accept('VIEW')) {
        const ine = this.ifNotExists(), nt = this.p, name = this.name('a view name');
        let cols = null;
        if (this.acceptOp('(')) { cols = []; do cols.push(this.name('a column name')); while (this.acceptOp(',')); this.expectOp(')'); }
        this.expect('AS');
        return { k: 'cview', ine, name, cols, sel: this.select(), pos: nt.s };
      }
      this.expect('TABLE');
      const ine = this.ifNotExists(), nt = this.p, name = this.tableRef().name;
      if (this.accept('AS')) return { k: 'ctable', ine, name, asSel: this.select(), pos: nt.s };
      this.expectOp('(');
      const cols = [], cons = [];
      do {
        if (this.is('CONSTRAINT') || this.is('PRIMARY') || this.is('UNIQUE') || this.is('CHECK') || this.is('FOREIGN')) cons.push(this.tableConstraint());
        else { if (cons.length) this.err('column definitions must come before table constraints'); cols.push(this.columnDef()); }
      } while (this.acceptOp(','));
      this.expectOp(')');
      if (this.is('WITHOUT') || this.is('STRICT')) unsupported(`${this.p.u} tables`, this.p.s);
      return { k: 'ctable', ine, name, cols, cons, pos: nt.s };
    }
    onConflict() {
      if (this.is('ON') && this.is('CONFLICT', 1)) { const t = this.next(); this.next(); const r = this.next(); if (r.u !== 'ABORT') unsupported(`ON CONFLICT ${r.u} in a table definition`, t.s); }
    }
    columnDef() {
      const c = this.p, name = this.name('a column name');
      const col = { name, type: this.typeName(), pos: c.s, notNull: false, pk: false, pkDesc: false, autoinc: false, unique: false, dflt: null, check: [], fk: null };
      for (;;) {
        let cname = null;
        if (this.accept('CONSTRAINT')) cname = this.name('a constraint name');
        const t = this.p;
        if (this.accept('PRIMARY')) { this.expect('KEY'); col.pk = true; if (this.accept('DESC')) col.pkDesc = true; else this.accept('ASC'); this.onConflict(); if (this.accept('AUTOINCREMENT')) col.autoinc = true; }
        else if (this.accept('NOT')) { this.expect('NULL'); col.notNull = true; this.onConflict(); }
        else if (this.accept('NULL')) { /* nullable: the default */ }
        else if (this.accept('UNIQUE')) { col.unique = true; this.onConflict(); }
        else if (this.accept('CHECK')) { this.expectOp('('); const x = this.expr(); this.expectOp(')'); col.check.push({ x, name: cname, text: this.sql.slice(x.ps != null ? x.ps : x.s, x.pend != null ? x.pend : x.end), pos: t.s }); }
        else if (this.accept('DEFAULT')) {
          const d = this.p;
          if (this.isOp('(')) { this.next(); col.dflt = this.expr(); this.expectOp(')'); }
          else if (d.t === 'num' || d.t === 'str' || (d.t === 'op' && (d.v === '-' || d.v === '+'))) col.dflt = this.unary();
          else if (this.is('NULL')) { this.next(); col.dflt = { k: 'lit', v: null }; }
          else if (this.is('TRUE') || this.is('FALSE')) col.dflt = { k: 'num', text: this.next().u === 'TRUE' ? '1' : '0' };
          else if (this.is('CURRENT_TIME') || this.is('CURRENT_DATE') || this.is('CURRENT_TIMESTAMP')) unsupported(`DEFAULT ${d.u} (dates and times)`, d.s);
          else this.err('expected a default value');
        }
        else if (this.accept('COLLATE')) { const cn = this.name('a collation'); if (cn.toUpperCase() !== 'BINARY') unsupported(`COLLATE ${cn}`, t.s); }
        else if (this.accept('REFERENCES')) col.fk = this.references(t.s);
        else if (this.is('GENERATED') || this.is('AS')) unsupported('generated columns', t.s);
        else { if (cname) this.err('expected a constraint'); break; }
      }
      return col;
    }
    references(pos) {
      const ptable = this.name('a table name');
      let pcols = null;
      if (this.acceptOp('(')) { pcols = []; do pcols.push(this.name('a column name')); while (this.acceptOp(',')); this.expectOp(')'); }
      const fk = { ptable, pcols, onDelete: 'NO ACTION', onUpdate: 'NO ACTION', pos };
      for (;;) {
        if (this.accept('ON')) {
          const w = this.next(); if (w.u !== 'DELETE' && w.u !== 'UPDATE') this.err('expected DELETE or UPDATE', w);
          let a;
          if (this.accept('CASCADE')) a = 'CASCADE'; else if (this.accept('RESTRICT')) a = 'RESTRICT';
          else if (this.accept('SET')) { if (this.accept('NULL')) a = 'SET NULL'; else { this.expect('DEFAULT'); a = 'SET DEFAULT'; } }
          else { this.expect('NO'); this.expect('ACTION'); a = 'NO ACTION'; }
          fk[w.u === 'DELETE' ? 'onDelete' : 'onUpdate'] = a;
        } else if (this.accept('MATCH')) this.name('a match type');
        else if (this.is('DEFERRABLE') || (this.is('NOT') && this.is('DEFERRABLE', 1))) {
          const not = !!this.accept('NOT'); this.next();
          if (this.accept('INITIALLY')) { if (this.accept('DEFERRED')) { if (!not) unsupported('deferred foreign keys', pos); } else this.expect('IMMEDIATE'); }
        } else break;
      }
      return fk;
    }
    tableConstraint() {
      let cname = null;
      if (this.accept('CONSTRAINT')) cname = this.name('a constraint name');
      const t = this.p;
      const colList = () => { this.expectOp('('); const l = []; do { l.push({ name: this.name('a column name'), pos: this.toks[this.i - 1].s }); if (this.accept('COLLATE')) this.name('a collation'); this.accept('ASC') || this.accept('DESC'); } while (this.acceptOp(',')); this.expectOp(')'); return l; };
      if (this.accept('PRIMARY')) { this.expect('KEY'); const cols = colList(); this.onConflict(); return { k: 'pk', cols, pos: t.s }; }
      if (this.accept('UNIQUE')) { const cols = colList(); this.onConflict(); return { k: 'unique', cols, pos: t.s }; }
      if (this.accept('CHECK')) { this.expectOp('('); const x = this.expr(); this.expectOp(')'); return { k: 'check', x, name: cname, text: this.sql.slice(x.s, x.end), pos: t.s }; }
      this.expect('FOREIGN'); this.expect('KEY');
      const cols = colList(); this.expect('REFERENCES');
      return { k: 'fk', cols, fk: this.references(t.s), pos: t.s };
    }
    drop() {
      const t = this.next(), what = this.next();
      if (!['TABLE', 'VIEW', 'INDEX'].includes(what.u)) { if (what.u === 'TRIGGER') unsupported('triggers', what.s); this.err('expected TABLE, VIEW or INDEX', what); }
      let ie = false;
      if (this.accept('IF')) { this.expect('EXISTS'); ie = true; }
      const tr = this.tableRef();
      return { k: 'drop', what: what.u, ie, name: tr.name, pos: tr.pos || t.s };
    }
  }

  /* ================= compiler: AST -> closures =================
     A scope is one SELECT level: its FROM sources, its result-column aliases and its aggregates.
     At run time an env holds the current row of every source (env.rows[i]), the enclosing env (env.up,
     for correlated subqueries) and the finished aggregate values (env.agg). */
  const ROWID = new Set(['rowid', 'oid', '_rowid_']);
  const AGG_NAMES = new Set(['count', 'sum', 'total', 'avg', 'min', 'max', 'group_concat', 'string_agg']);
  const isAggCall = (x) => x.k === 'fn' && AGG_NAMES.has(x.name) && !((x.name === 'min' || x.name === 'max') && x.args.length > 1);
  function hasAgg(x) {
    if (!x || typeof x !== 'object') return false;
    if (x.k === 'sub' || x.k === 'exists' || x.k === 'insel') return x.k === 'insel' && hasAgg(x.x);
    if (isAggCall(x)) return true;
    for (const key of ['l', 'r', 'x', 'lo', 'hi', 'base', 'els', 'esc']) if (x[key] && hasAgg(x[key])) return true;
    if (x.args && x.args.some(hasAgg)) return true;
    if (x.list && x.list.some(hasAgg)) return true;
    if (x.whens && x.whens.some(([w, t]) => hasAgg(w) || hasAgg(t))) return true;
    return false;
  }
  const newScope = (parent) => ({ srcs: [], parent, aliases: null, aliasOK: false, aggs: null, aggOK: false, inAgg: false, correlated: false, busy: new Set() });
  const K = (v) => { const f = () => v; f.aff = ''; return f; };
  function numLit(text, neg) {
    if (/^0x/i.test(text)) {
      const h = text.slice(2).replace(/^0+/, '');
      if (h.length > 16) fail(`hex literal too big: ${neg ? '-' : ''}${text}`);
      const v = BigInt.asIntN(64, BigInt(text));
      return neg ? (v === MINI ? Number(-v) : -v) : v;
    }
    if (/^\d+$/.test(text)) {
      const v = BigInt(text);
      if (neg && v === MAXI + 1n) return MINI;
      if (v <= MAXI) return neg ? -v : v;
      return neg ? -parseFloat(text) : parseFloat(text);
    }
    const r = parseFloat(text); return neg ? -r : r;
  }
  function upEnv(env, d) { for (let i = 0; i < d; i++) env = env.up; return env; }

  function lookup(cx, x, sc) {
    const lname = x.name.toLowerCase(), ltbl = x.tbl ? x.tbl.toLowerCase() : null;
    let depth = 0;
    for (let s = sc; s; s = s.parent, depth++) {
      let hit = null, tblSeen = false;
      for (let i = 0; i < s.srcs.length; i++) {
        const src = s.srcs[i];
        if (ltbl && src.name !== ltbl) continue;
        tblSeen = true;
        let j = src.cols.findIndex((c) => c.name.toLowerCase() === lname), cname;
        if (j >= 0) cname = src.cols[j].name;
        else if (src.tbl && ROWID.has(lname)) { j = src.cols.length; cname = src.tbl.ipk >= 0 ? src.tbl.cols[src.tbl.ipk].name : 'rowid'; }
        else continue;
        if (hit) {
          if (!ltbl && src.using && src.using.has(lname)) continue;
          fail(`ambiguous column name: ${x.tbl ? x.tbl + '.' : ''}${x.name}`, x.s);
        }
        hit = { i, j, cname, aff: j < src.cols.length ? src.cols[j].aff : 'INTEGER' };
      }
      if (hit) {
        for (let s2 = sc, k = 0; k < depth; k++, s2 = s2.parent) s2.correlated = true;
        const { i, j } = hit, d = depth;
        const f = d === 0 ? (env) => { const r = env.rows[i]; return r ? r[j] : null; } : (env) => { const r = upEnv(env, d).rows[i]; return r ? r[j] : null; };
        f.aff = hit.aff; f.cname = hit.cname; f.ref = { s, i, j };
        return f;
      }
      if (ltbl && tblSeen) break;
      if (!ltbl && s.aliasOK && s.aliases && !s.busy.has(lname)) {
        const a = s.aliases.find((a) => a.name.toLowerCase() === lname);
        if (a) {
          s.busy.add(lname);
          let f;
          try { f = compileExpr(cx, a.x, s); } finally { s.busy.delete(lname); }
          if (depth === 0) return f;
          for (let s2 = sc, k = 0; k < depth; k++, s2 = s2.parent) s2.correlated = true;
          const d = depth, g = (env) => f(upEnv(env, d)); g.aff = f.aff; return g;
        }
      }
    }
    if (!ltbl && x.bare && (lname === 'true' || lname === 'false')) return K(lname === 'true' ? 1n : 0n);
    fail(`no such column: ${x.tbl ? x.tbl + '.' : ''}${x.name}`, x.s);
  }

  function compileExpr(cx, x, sc) {
    if (sc.gb && sc.aggOK && !sc.inAgg && x.k !== 'col' && x.k !== 'num' && x.k !== 'lit') {
      const k = sc.gb.indexOf(exprText(x));
      if (k >= 0) { const f0 = compileExpr(cx, x, Object.assign({}, sc, { gb: null })); const g = (env) => env.gkey[k]; g.aff = f0.aff; return g; }
    }
    switch (x.k) {
      case 'num': return K(numLit(x.text, x.neg));
      case 'lit': return K(x.v);
      case 'col': return lookup(cx, x, sc);
      case 'un': {
        const f = compileExpr(cx, x.x, sc);
        if (x.op === '+') { const g = (env) => f(env); g.aff = ''; return g; }
        if (x.op === '-') return wrap((env) => arith('-', 0n, f(env)));
        if (x.op === '~') return wrap((env) => { const v = f(env); return v === null ? null : ~toInt(v); });
        return wrap((env) => { const t = truth(f(env)); return t === null ? null : t ? 0n : 1n; });
      }
      case 'bin': return compileBin(cx, x, sc);
      case 'is': {
        // "x IS TRUE" / "x IS NOT FALSE" test truth, not equality. SQLite also folds "y IN ()" to FALSE
        // and "y NOT IN ()" to TRUE, so those count as TRUE/FALSE keywords here too.
        let tf = null;
        if (x.r.k === 'inlist' && !x.r.list.length) tf = x.r.not;
        else if (x.r.k === 'col' && x.r.bare && !x.r.tbl && /^(true|false)$/i.test(x.r.name) && !compileExpr(cx, x.r, sc).ref) tf = /^true$/i.test(x.r.name);
        if (tf !== null) {
          const l = compileExpr(cx, x.l, sc), want = tf, not = x.not;
          return wrap((env) => ((truth(l(env)) === want) !== not ? 1n : 0n));
        }
        const l = compileExpr(cx, x.l, sc), r = compileExpr(cx, x.r, sc), aff = cmpAffinity(l.aff, r.aff), not = x.not;
        return wrap((env) => {
          const a = l(env), b = r(env);
          const same = a === null || b === null ? a === b : cmp(cmpConv(a, aff), cmpConv(b, aff)) === 0;
          return same !== not ? 1n : 0n;
        });
      }
      case 'isnull': { const f = compileExpr(cx, x.x, sc), not = x.not; return wrap((env) => ((f(env) === null) !== not ? 1n : 0n)); }
      case 'between': {
        const f = compileExpr(cx, x.x, sc), lo = compileExpr(cx, x.lo, sc), hi = compileExpr(cx, x.hi, sc);
        const a1 = cmpAffinity(f.aff, lo.aff), a2 = cmpAffinity(f.aff, hi.aff), not = x.not;
        return wrap((env) => {
          const v = f(env), l = lo(env), h = hi(env);
          const t1 = v === null || l === null ? null : cmp(cmpConv(v, a1), cmpConv(l, a1)) >= 0;
          const t2 = v === null || h === null ? null : cmp(cmpConv(v, a2), cmpConv(h, a2)) <= 0;
          const t = t1 === false || t2 === false ? false : t1 === null || t2 === null ? null : true;
          return t === null ? null : bool(t !== not);
        });
      }
      case 'inlist': {
        const f = compileExpr(cx, x.x, sc), list = x.list.map((e) => compileExpr(cx, e, sc)), aff = f.aff, not = x.not;
        const ca = isNumAff(aff) ? 'NUMERIC' : aff === 'TEXT' ? 'TEXT' : '';
        return wrap((env) => {
          if (!list.length) return not ? 1n : 0n;
          const v = f(env); if (v === null) return null;
          const a = cmpConv(v, ca); let sawNull = false;
          for (const g of list) { const w = g(env); if (w === null) { sawNull = true; continue; } if (cmp(a, cmpConv(w, ca)) === 0) return not ? 0n : 1n; }
          return sawNull ? null : not ? 1n : 0n;
        });
      }
      case 'insel': {
        const f = compileExpr(cx, x.x, sc), q = compileSelect(cx, x.sel, sc), not = x.not;
        if (q.names.length !== 1) fail(`sub-select returns ${q.names.length} columns - expected 1`, x.sel.pos);
        const aff = cmpAffinity(f.aff, q.affs[0]), rows = subRows(q);
        return wrap((env) => {
          const rs = rows(env);
          if (!rs.length) return not ? 1n : 0n;
          const v = f(env); if (v === null) return null;
          const a = cmpConv(v, aff); let sawNull = false;
          for (const r of rs) { const w = r[0]; if (w === null) { sawNull = true; continue; } if (cmp(a, cmpConv(w, aff)) === 0) return not ? 0n : 1n; }
          return sawNull ? null : not ? 1n : 0n;
        });
      }
      case 'like': {
        const l = compileExpr(cx, x.l, sc), r = compileExpr(cx, x.r, sc), esc = x.esc ? compileExpr(cx, x.esc, sc) : null;
        const { glob, hasEsc, not } = x, pos = x.s;
        return wrap((env) => { const v = likeFn(glob, r(env), l(env), esc ? esc(env) : null, hasEsc, pos); return v === null ? null : not ? 1n - v : v; });
      }
      case 'case': {
        const base = x.base ? compileExpr(cx, x.base, sc) : null;
        const whens = x.whens.map(([w, t]) => { const wf = compileExpr(cx, w, sc); return [wf, compileExpr(cx, t, sc), base ? cmpAffinity(base.aff, wf.aff) : '']; });
        const els = x.els ? compileExpr(cx, x.els, sc) : null;
        return wrap((env) => {
          const b = base ? base(env) : null;
          for (const [wf, tf, aff] of whens) {
            const w = wf(env);
            if (base ? b !== null && w !== null && cmp(cmpConv(b, aff), cmpConv(w, aff)) === 0 : truth(w) === true) return tf(env);
          }
          return els ? els(env) : null;
        });
      }
      case 'cast': {
        const f = compileExpr(cx, x.x, sc), aff = typeAff(x.type);
        if (aff === 'BLOB') unsupported(`CAST to ${x.type || 'BLOB'} (BLOB values)`, x.s);
        const g = (env) => castTo(f(env), aff); g.aff = aff; return g;
      }
      case 'sub': {
        const q = compileSelect(cx, x.sel, sc);
        if (q.names.length !== 1) fail(`sub-select returns ${q.names.length} columns - expected 1`, x.sel.pos);
        const rows = subRows(q);
        const g = (env) => { const r = rows(env); return r.length ? r[0][0] : null; }; g.aff = q.affs[0]; return g;
      }
      case 'exists': { const q = compileSelect(cx, x.sel, sc), rows = subRows(q); return wrap((env) => (rows(env).length ? 1n : 0n)); }
      case 'fn': return compileCall(cx, x, sc);
    }
    fail('internal error: unknown expression', x.s);
  }
  function wrap(f) { f.aff = ''; return f; }
  function subRows(q) { // non-correlated subqueries run once per statement
    if (q.correlated) return (env) => q.run(env);
    let cache = null;
    return (env) => cache || (cache = q.run(env));
  }
  function castTo(v, aff) {
    if (v === null) return null;
    switch (aff) {
      case 'INTEGER': return toInt(v);
      case 'REAL': return toReal(v);
      case 'TEXT': return toText(v);
      default: { // NUMERIC
        if (typeof v !== 'string') return v;
        const a = atof(v);
        if (a.rc === 0 || a.rc === 1) { const b = atoi64(v); if (b.rc <= 1) return b.val; }
        const ix = dbl2int(a.val);
        return realSameAsInt(a.val, ix) ? ix : a.val;
      }
    }
  }
  function compileBin(cx, x, sc) {
    const l = compileExpr(cx, x.l, sc), r = compileExpr(cx, x.r, sc), op = x.op;
    switch (op) {
      case 'AND': return wrap((env) => { const a = truth(l(env)); if (a === false) return 0n; const b = truth(r(env)); return b === false ? 0n : a === null || b === null ? null : 1n; });
      case 'OR': return wrap((env) => { const a = truth(l(env)); if (a === true) return 1n; const b = truth(r(env)); return b === true ? 1n : a === null || b === null ? null : 0n; });
      case '+': case '-': case '*': case '/': case '%': return wrap((env) => arith(op, l(env), r(env)));
      case '||': return wrap((env) => concat(l(env), r(env)));
      case '&': case '|': case '<<': case '>>': return wrap((env) => bitop(op, l(env), r(env)));
    }
    const aff = cmpAffinity(l.aff, r.aff);
    const test = { '=': (c) => c === 0, '!=': (c) => c !== 0, '<': (c) => c < 0, '<=': (c) => c <= 0, '>': (c) => c > 0, '>=': (c) => c >= 0 }[op];
    return wrap((env) => {
      const a = l(env); if (a === null) return null;
      const b = r(env); if (b === null) return null;
      return test(cmp(cmpConv(a, aff), cmpConv(b, aff))) ? 1n : 0n;
    });
  }

  /* ---- scalar functions ---- */
  const len = (s) => { let n = 0; for (const ch of s) { if (ch === '\0') break; n++; } return n; };
  function trimFn(x, y, left, right) {
    if (x === null || y === null) return null;
    const s = Array.from(toText(x)), set = new Set(y === undefined ? [' '] : Array.from(toText(y)));
    let a = 0, b = s.length;
    if (left) while (a < b && set.has(s[a])) a++;
    if (right) while (b > a && set.has(s[b - 1])) b--;
    return s.slice(a, b).join('');
  }
  function substrFn(args) {
    const [x, y, z] = args;
    if (y === null || (args.length === 3 && z === null) || x === null) return null;
    const s = Array.from(toText(x)), slen = s.length;
    const clamp = (b) => (b > 4000000000n ? 4e9 : b < -4000000000n ? -4e9 : Number(b));
    let p1 = clamp(toInt(y)), p2, neg = false;
    if (args.length === 3) { p2 = clamp(toInt(z)); if (p2 < 0) { p2 = -p2; neg = true; } } else p2 = 1e9;
    if (p1 < 0) { p1 += slen; if (p1 < 0) { p2 += p1; if (p2 < 0) p2 = 0; p1 = 0; } }
    else if (p1 > 0) p1--;
    else if (p2 > 0) p2--;
    if (neg) { p1 -= p2; if (p1 < 0) { p2 += p1; p1 = 0; } }
    return s.slice(p1, p1 + p2).join('');
  }
  const SCALARS = {
    abs: [1, 1, ([v]) => {
      if (v === null) return null;
      if (typeof v === 'bigint') { if (v === MINI) fail('integer overflow'); return v < 0n ? -v : v; }
      const r = toReal(v); return r < 0 ? -r : r;
    }],
    round: [1, 2, (a) => {
      if (a.length === 2 && a[1] === null) return null;
      let n = 0;
      if (a.length === 2) { const b = toInt(a[1]); n = b > 30n ? 30 : b < 0n ? 0 : Number(b); }
      if (a[0] === null) return null;
      return roundReal(toReal(a[0]), n);
    }],
    length: [1, 1, ([v]) => (v === null ? null : typeof v === 'string' ? BigInt(len(v)) : BigInt(toText(v).length))],
    lower: [1, 1, ([v]) => (v === null ? null : toText(v).replace(/[A-Z]+/g, (m) => m.toLowerCase()))],
    upper: [1, 1, ([v]) => (v === null ? null : toText(v).replace(/[a-z]+/g, (m) => m.toUpperCase()))],
    substr: [2, 3, substrFn], substring: [2, 3, substrFn],
    trim: [1, 2, ([x, y]) => trimFn(x, y, true, true)], ltrim: [1, 2, ([x, y]) => trimFn(x, y, true, false)], rtrim: [1, 2, ([x, y]) => trimFn(x, y, false, true)],
    replace: [3, 3, ([x, y, z]) => {
      if (x === null || y === null) return null;
      const s = toText(x), p = toText(y);
      if (p === '') return s;
      if (z === null) return null;
      return s.split(p).join(toText(z));
    }],
    instr: [2, 2, ([x, y]) => {
      if (x === null || y === null) return null;
      const s = toText(x), p = toText(y), i = s.indexOf(p);
      return i < 0 ? 0n : BigInt(Array.from(s.slice(0, i)).length + 1);
    }],
    typeof: [1, 1, ([v]) => typeName(v)],
    nullif: [2, 2, ([a, b]) => (a !== null && (b === null || cmp(a, b) !== 0) ? a : null)],
    max: [2, Infinity, (a) => { let best = 0; for (let i = 0; i < a.length; i++) { if (a[i] === null) return null; if (i && cmp(a[best], a[i]) < 0) best = i; } return a[best]; }],
    min: [2, Infinity, (a) => { let best = 0; for (let i = 0; i < a.length; i++) { if (a[i] === null) return null; if (i && cmp(a[best], a[i]) >= 0) best = i; } return a[best]; }],
    like: [2, 3, (a) => likeFn(false, a[0], a[1], a[2] === undefined ? null : a[2], a.length === 3)],
    glob: [2, 2, (a) => likeFn(true, a[0], a[1], null, false)],
    char: [0, Infinity, (a) => a.map((v) => String.fromCodePoint(Number(BigInt.asUintN(21, toInt(v))) % 0x110000)).join('')],
    unicode: [1, 1, ([v]) => { if (v === null) return null; const s = toText(v); return s.length ? BigInt(s.codePointAt(0)) : null; }],
    sign: [1, 1, ([v]) => { if (v === null) return null; const n = typeof v === 'string' ? numAff(v, true) : v; if (typeof n === 'string') return null; return n > 0 ? 1n : n < 0 ? -1n : 0n; }],
  };
  function compileCall(cx, x, sc) {
    const name = x.name;
    if (isAggCall(x)) return compileAgg(cx, x, sc);
    if (x.distinct) fail(`DISTINCT can only be used with aggregate functions: ${name}()`, x.s);
    if (x.star) fail(`wrong number of arguments to function ${name}()`, x.s);
    const args = x.args.map((a) => compileExpr(cx, a, sc)), n = args.length;
    const arity = (lo, hi) => { if (n < lo || n > hi) fail(`wrong number of arguments to function ${name}()`, x.s); };
    switch (name) { // lazy ones
      case 'coalesce': arity(2, Infinity); return wrap((env) => { for (const f of args) { const v = f(env); if (v !== null) return v; } return null; });
      case 'ifnull': arity(2, 2); return wrap((env) => { const v = args[0](env); return v !== null ? v : args[1](env); });
      case 'iif': case 'if': arity(2, 3); return wrap((env) => (truth(args[0](env)) === true ? args[1](env) : n === 3 ? args[2](env) : null));
    }
    const def = SCALARS[name];
    if (!def) { if (KNOWN_FUNCS.has(name)) unsupported(`the function ${name}()`, x.s); fail(`no such function: ${name}`, x.s); }
    arity(def[0], def[1]);
    const fn = def[2], pos = x.s;
    return wrap((env) => {
      const vals = args.map((f) => f(env));
      try { return fn(vals); } catch (e) { if (e instanceof PaperSQLError && e.pos == null) e.pos = pos; throw e; }
    });
  }
  function compileAgg(cx, x, sc) {
    const name = x.name;
    if (!sc.aggs || !sc.aggOK) fail(`misuse of aggregate: ${name}()`, x.s);
    if (sc.inAgg) fail(`misuse of aggregate function ${name}()`, x.s);
    const n = x.args.length;
    const ok = { count: x.star ? n === 0 : n === 1, sum: n === 1, total: n === 1, avg: n === 1, min: n === 1, max: n === 1, group_concat: n === 1 || n === 2, string_agg: n === 2 }[name];
    if (!ok || (x.star && name !== 'count')) fail(`wrong number of arguments to function ${name}()`, x.s);
    if (x.distinct && n !== 1) fail('DISTINCT aggregates must have exactly one argument', x.s);
    sc.inAgg = true;
    let args;
    try { args = x.args.map((a) => compileExpr(cx, a, sc)); } finally { sc.inAgg = false; }
    const key = exprText(x); // identical calls share one slot, as in SQLite (this matters for min/max)
    let slot = sc.aggs.findIndex((g) => g.key === key);
    if (slot < 0) { slot = sc.aggs.length; sc.aggs.push({ name, star: x.star, distinct: x.distinct, args, pos: x.s, key }); }
    return wrap((env) => env.agg[slot]);
  }
  // aggregate state machines (SUM/AVG/TOTAL use SQLite's Kahan-Babuska-Neumaier summation)
  function aggInit(a) { return { n: 0, i: 0n, approx: false, r: 0, err: 0, ovfl: false, best: undefined, parts: null, seen: a.distinct ? new Set() : null }; }
  function kbn(st, v) { const s = st.r, t = s + v; if (Math.abs(s) > Math.abs(v)) st.err += (s - t) + v; else st.err += (v - t) + s; st.r = t; }
  function kbnInt(st, i) { if (i <= -4503599627370496n || i >= 4503599627370496n) { const sm = i % 16384n; kbn(st, Number(i - sm)); kbn(st, Number(sm)); } else kbn(st, Number(i)); }
  function kbnInit(st, i) { if (i <= -4503599627370496n || i >= 4503599627370496n) { const sm = i % 16384n; st.r = Number(i - sm); st.err = Number(sm); } else { st.r = Number(i); st.err = 0; } }
  // returns true when a min()/max() step makes this row the new best (SQLite then takes bare columns from it)
  function aggStep(a, st, env) {
    if (a.star) { st.n++; return false; }
    const v = a.args[0](env);
    if (st.seen) { if (v === null) return false; const k = valKey(v); if (st.seen.has(k)) return false; st.seen.add(k); }
    switch (a.name) {
      case 'count': if (v !== null) st.n++; return false;
      case 'sum': case 'total': case 'avg': {
        if (v === null) return false;
        const nv = typeof v === 'string' ? numAff(v, false) : v;
        st.n++;
        if (!st.approx) {
          if (typeof nv !== 'bigint') { kbnInit(st, st.i); st.approx = true; kbn(st, toReal(nv)); }
          else { const s = st.i + nv; if (s >= MINI && s <= MAXI) st.i = s; else { st.ovfl = true; kbnInit(st, st.i); st.approx = true; kbnInt(st, nv); } }
        } else if (typeof nv === 'bigint') kbnInt(st, nv);
        else { st.ovfl = false; kbn(st, toReal(nv)); }
        return false;
      }
      case 'min': case 'max': {
        if (v === null) return st.best === undefined;
        if (st.best === undefined) { st.best = v; return true; }
        const c = cmp(st.best, v);
        if (a.name === 'max' ? c < 0 : c > 0) { st.best = v; return true; }
        return false;
      }
      default: { // group_concat, string_agg
        if (v === null) return false;
        let sep = ',';
        if (a.args.length === 2) { const s = a.args[1](env); sep = s === null ? '' : toText(s); }
        if (st.parts === null) st.parts = toText(v); else st.parts += sep + toText(v);
        return false;
      }
    }
  }
  function aggFinal(a, st) {
    switch (a.name) {
      case 'count': return BigInt(st.n);
      case 'sum':
        if (!st.n) return null;
        if (st.approx) { if (st.ovfl) fail('integer overflow', a.pos); return isFinite(st.err) ? st.r + st.err : st.r; }
        return st.i;
      case 'total': return st.approx ? (isFinite(st.err) ? st.r + st.err : st.r) : Number(st.i);
      case 'avg': { if (!st.n) return null; const r = st.approx ? (isFinite(st.err) ? st.r + st.err : st.r) : Number(st.i); return r / st.n; }
      case 'min': case 'max': return st.best === undefined ? null : st.best;
      default: return st.parts;
    }
  }

  /* ---- SELECT ---- */
  function derivedNames(names) { // names of a subquery/view/CTE as a table: SQLite makes them unique with ":N"
    const seen = new Set();
    return names.map((n, i) => {
      let nm = /^(true|false)$/i.test(n) ? `column${i + 1}` : n, cnt = 0;
      while (seen.has(nm.toLowerCase())) { nm = nm.replace(/:\d+$/, '') + ':' + ++cnt; }
      seen.add(nm.toLowerCase());
      return nm;
    });
  }
  function sourceFor(cx, it, outer) {
    const lname = it.name ? it.name.toLowerCase() : null;
    let q = null, tbl = null, label = it.name;
    if (it.sub) q = compileSelect(cx, it.sub, outer);
    else if (cx.ctes && cx.ctes.has(lname)) {
      const c = cx.ctes.get(lname);
      if (c.busy) unsupported(`recursive WITH queries (${it.name} refers to itself)`, it.pos);
      c.busy = true;
      try { q = compileSelect(Object.assign({}, cx, { ctes: c.env }), c.def.sel, null); } finally { c.busy = false; }
      if (c.def.cols && c.def.cols.length !== q.names.length) fail(`table ${c.def.name} has ${q.names.length} values for ${c.def.cols.length} columns`, c.def.pos);
      if (c.def.cols) q = Object.assign({}, q, { names: c.def.cols });
    } else if (cx.db.tables.has(lname)) tbl = cx.db.tables.get(lname);
    else if (cx.db.views.has(lname)) {
      const v = cx.db.views.get(lname);
      if (cx.viewBusy && cx.viewBusy.has(lname)) fail(`view ${v.name} is circularly defined`, it.pos);
      const busy = new Set(cx.viewBusy || []); busy.add(lname);
      q = compileSelect({ db: cx.db, sql: v.sql, ctes: null, viewBusy: busy }, v.sel, null);
      if (v.cols) { if (v.cols.length !== q.names.length) fail(`expected ${v.cols.length} columns for '${v.name}' but got ${q.names.length}`, it.pos); q = Object.assign({}, q, { names: v.cols }); }
    } else if (/^sqlite_(master|schema|sequence)$/.test(lname)) unsupported(`the ${lname} table`, it.pos);
    else fail(`no such table: ${it.name}`, it.pos);
    const name = (it.alias || label || '').toLowerCase();
    if (tbl) return { name, label: it.alias || tbl.name, tbl, cols: tbl.cols.map((c) => ({ name: c.name, aff: c.aff })), rowsOf: () => tbl.rows };
    const names = derivedNames(q.names);
    return { name, label: it.alias || label || '(subquery)', tbl: null, cols: names.map((n, i) => ({ name: n, aff: q.affs[i] || '' })), rowsOf: (env) => q.run(env), q };
  }
  function exprText(x) { return JSON.stringify(x, (k, v) => (k === 's' || k === 'end' || k === 'ps' || k === 'pend' || k === 'bare' ? undefined : typeof v === 'string' && (k === 'name' || k === 'tbl') ? v.toLowerCase() : v)); }
  function intTerm(x) { return x.k === 'num' && /^\d+$/.test(x.text) && !x.neg ? Number(x.text) : null; }

  function compileCore(cx, core, outer, order) {
    if (core.values) {
      const sc = newScope(outer), w = core.values[0].length;
      const rows = core.values.map((r) => { if (r.length !== w) fail('all VALUES must have the same number of terms', core.pos); return r.map((x) => compileExpr(cx, x, sc)); });
      return { names: rows[0].map((_, i) => `column${i + 1}`), affs: rows[0].map(() => ''), meta: null, sc,
        run: (env) => { const e = { rows: [], up: env, agg: null }; return rows.map((r) => r.map((f) => f(e))); } };
    }
    const sc = newScope(outer), srcs = sc.srcs, joins = [];
    for (const it of core.from || []) {
      const src = sourceFor(cx, it, outer);
      if (src.q && src.q.correlated) sc.correlated = true;
      srcs.push(src);
      joins.push({ left: it.jt === 'left', on: it.on || null, using: it.using || null, natural: it.natural, pos: it.pos });
    }
    // USING / NATURAL become equality tests against the leftmost table that has the column
    const onFns = joins.map(() => null);
    joins.forEach((j, i) => {
      let names = j.using;
      if (j.natural) {
        if (j.on || j.using) fail('a NATURAL join may not have an ON or USING clause', j.pos);
        names = srcs[i].cols.map((c) => c.name).filter((n) => srcs.slice(0, i).some((s) => s.cols.some((c) => c.name.toLowerCase() === n.toLowerCase())));
      }
      if (names && names.length) {
        if (j.on) fail('cannot have both ON and USING clauses in the same join', j.pos);
        srcs[i].using = new Set(names.map((n) => n.toLowerCase()));
        const tests = names.map((n) => {
          const ln = n.toLowerCase(), rj = srcs[i].cols.findIndex((c) => c.name.toLowerCase() === ln);
          const li = srcs.slice(0, i).findIndex((s) => s.cols.some((c) => c.name.toLowerCase() === ln));
          if (rj < 0 || li < 0) fail(`cannot join using column ${n} - column not present in both tables`, j.pos);
          const lj = srcs[li].cols.findIndex((c) => c.name.toLowerCase() === ln);
          return { li, lj, rj, aff: cmpAffinity(srcs[li].cols[lj].aff, srcs[i].cols[rj].aff) };
        });
        onFns[i] = (env) => {
          for (const t of tests) {
            const a = env.rows[t.li] ? env.rows[t.li][t.lj] : null, b = env.rows[i][t.rj];
            if (a === null || b === null || cmp(cmpConv(a, t.aff), cmpConv(b, t.aff)) !== 0) return 0n;
          }
          return 1n;
        };
      }
    });
    joins.forEach((j, i) => { if (j.on) onFns[i] = compileExpr(cx, j.on, sc); });
    // result columns
    const items = [];
    for (const c of core.cols) {
      if (c.star || c.tstar) {
        if (!srcs.length) fail('no tables specified', c.pos);
        let found = false;
        srcs.forEach((s, i) => {
          if (c.tstar && s.name !== c.tstar.toLowerCase()) return;
          found = true;
          s.cols.forEach((col, j) => {
            if (c.star && s.using && s.using.has(col.name.toLowerCase())) return;
            const f = (env) => { const r = env.rows[i]; return r ? r[j] : null; };
            f.aff = col.aff;
            items.push({ f, name: col.name, meta: { alias: null, ref: { tbl: s.name, name: col.name.toLowerCase() }, text: null } });
          });
        });
        if (!found) fail(`no such table: ${c.tstar}`, c.pos);
      } else items.push({ x: c.x, alias: c.alias, text: c.text });
    }
    const isAgg = !!core.group || items.some((it) => it.x && hasAgg(it.x));
    if (isAgg) sc.aggs = [];
    sc.aliases = items.filter((it) => it.alias).map((it) => ({ name: it.alias, x: it.x }));
    if (core.group) sc.gb = core.group.map((x) => { const n = intTerm(x); const y = n !== null && items[n - 1] ? items[n - 1].x : x; return y && y.k !== 'col' ? exprText(y) : null; });
    sc.aggOK = isAgg;
    for (const it of items) if (it.x) {
      it.f = compileExpr(cx, it.x, sc);
      it.name = it.alias || (it.f.cname && it.x.k === 'col' ? it.f.cname : it.text);
      it.meta = { alias: it.alias, ref: it.x.k === 'col' ? { tbl: it.x.tbl ? it.x.tbl.toLowerCase() : null, name: it.x.name.toLowerCase() } : null, text: exprText(it.x) };
    }
    sc.aliasOK = true; sc.aggOK = false;
    const whereF = core.where ? compileExpr(cx, core.where, sc) : null;
    const groupFns = (core.group || []).map((x, k) => {
      const n = intTerm(x);
      if (n !== null) {
        if (n < 1 || n > items.length) fail(`${NTH(k + 1)} GROUP BY term out of range - should be between 1 and ${items.length}`, x.s);
        const it = items[n - 1];
        if (!it.x) return it.f;
        if (hasAgg(it.x)) fail('aggregate functions are not allowed in the GROUP BY clause', x.s);
        return compileExpr(cx, it.x, sc);
      }
      if (hasAgg(x)) fail('aggregate functions are not allowed in the GROUP BY clause', x.s);
      return compileExpr(cx, x, sc);
    });
    sc.aggOK = isAgg;
    let orderFns = null;
    if (order) orderFns = order.map((o, k) => {
      const x = o.x;
      if (x.k === 'col' && !x.tbl) { const idx = items.findIndex((it) => it.alias && it.alias.toLowerCase() === x.name.toLowerCase()); if (idx >= 0) return items[idx].f; }
      const n = intTerm(x);
      if (n !== null) { if (n < 1 || n > items.length) fail(`${NTH(k + 1)} ORDER BY term out of range - should be between 1 and ${items.length}`, x.s); return items[n - 1].f; }
      return compileExpr(cx, x, sc);
    });
    if (core.having && !isAgg) fail('HAVING clause on a non-aggregate query', core.having.s);
    const havingF = core.having ? compileExpr(cx, core.having, sc) : null;
    sc.aggOK = false;
    const itemFns = items.map((it) => it.f), aggs = sc.aggs || [];
    let mm = -1; aggs.forEach((a, i) => { if (a.name === 'min' || a.name === 'max') mm = i; });
    const nsrc = srcs.length, distinct = core.distinct;

    const run = (upEnvArg) => {
      const srcRows = srcs.map((s) => s.rowsOf(upEnvArg));
      const env = { rows: new Array(nsrc).fill(null), up: upEnvArg, agg: null };
      const out = [], groups = new Map(), glist = [];
      const project = () => { out.push({ v: itemFns.map((f) => f(env)), k: orderFns ? orderFns.map((f) => f(env)) : null }); };
      const collect = () => {
        const key = groupFns.map((f) => f(env)), ks = key.map(valKey).join('\u0001');
        let g = groups.get(ks);
        if (!g) { g = { key, st: aggs.map(aggInit), rep: null }; groups.set(ks, g); glist.push(g); }
        let hit = false;
        for (let s = 0; s < aggs.length; s++) { const h = aggStep(aggs[s], g.st[s], env); if (s === mm) hit = h; }
        if (mm >= 0 ? hit : g.rep === null) g.rep = env.rows.slice();
      };
      const emit = isAgg ? collect : project;
      const loop = (i) => {
        if (i === nsrc) { if (!whereF || truth(whereF(env)) === true) emit(); return; }
        const rows = srcRows[i], on = onFns[i];
        let any = false;
        for (let r = 0; r < rows.length; r++) {
          env.rows[i] = rows[r];
          if (on && truth(on(env)) !== true) continue;
          any = true; loop(i + 1);
        }
        if (!any && joins[i].left) { env.rows[i] = null; loop(i + 1); }
        env.rows[i] = null;
      };
      loop(0);
      if (isAgg) {
        if (!groupFns.length && !glist.length) glist.push({ key: [], st: aggs.map(aggInit), rep: null });
        if (groupFns.length) glist.sort((a, b) => { for (let i = 0; i < a.key.length; i++) { const c = cmpNull(a.key[i], b.key[i]); if (c) return c; } return 0; });
        for (const g of glist) {
          env.rows = g.rep || new Array(nsrc).fill(null);
          env.agg = aggs.map((a, i) => aggFinal(a, g.st[i]));
          env.gkey = g.key;
          if (havingF && truth(havingF(env)) !== true) continue;
          project();
        }
      }
      if (!distinct) return out;
      const seen = new Set();
      return out.filter((r) => { const k = rowKey(r.v); if (seen.has(k)) return false; seen.add(k); return true; });
    };
    return { names: items.map((it) => it.name), affs: itemFns.map((f) => f.aff || ''), meta: items.map((it) => it.meta), run, sc };
  }
  function sortRows(list, order) {
    list.sort((a, b) => {
      for (let i = 0; i < order.length; i++) {
        const x = a.k[i], y = b.k[i], o = order[i];
        if (x === null || y === null) {
          if (x === y) continue;
          const nf = o.nulls ? o.nulls === 'FIRST' : !o.desc;
          return (x === null) === nf ? -1 : 1;
        }
        const c = cmp(x, y);
        if (c) return o.desc ? -c : c;
      }
      return 0;
    });
  }
  function limitValue(v, pos) {
    const n = applyAff(v, 'NUMERIC');
    if (typeof n !== 'bigint') fail('datatype mismatch (LIMIT and OFFSET need integers)', pos);
    return n;
  }
  function addCtes(ctes, defs) { // each CTE sees the ones before it (and itself when RECURSIVE, to report it)
    for (const def of defs) {
      const e = { def, env: new Map(ctes), busy: false };
      ctes.set(def.name.toLowerCase(), e);
      if (def.rec) e.env = new Map(ctes);
    }
  }
  function compileSelect(cx, sel, outer) {
    if (sel.with) {
      const ctes = new Map(cx.ctes || []);
      addCtes(ctes, sel.with);
      cx = Object.assign({}, cx, { ctes });
    }
    const single = sel.cores.length === 1 && !sel.cores[0].values;
    const arms = sel.cores.map((c) => compileCore(cx, c, outer, single ? sel.order : null));
    const width = arms[0].names.length;
    arms.forEach((a, i) => { if (a.names.length !== width) fail(`SELECTs to the left and right of ${sel.ops[i - 1]} do not have the same number of result columns`, sel.cores[i].pos); });
    // limit / offset (may refer to outer queries)
    const lsc = newScope(outer);
    const limF = sel.limit ? compileExpr(cx, sel.limit, lsc) : null, offF = sel.offset ? compileExpr(cx, sel.offset, lsc) : null;
    let orderIdx = null;
    if (sel.order && !single) orderIdx = sel.order.map((o, k) => {
      const x = o.x, n = intTerm(x);
      if (n !== null) { if (n < 1 || n > width) fail(`${NTH(k + 1)} ORDER BY term out of range - should be between 1 and ${width}`, x.s); return n - 1; }
      const t = exprText(x);
      for (const a of arms) {
        if (!a.meta) continue;
        let idx = x.k === 'col' && !x.tbl ? a.meta.findIndex((m) => m.alias && m.alias.toLowerCase() === x.name.toLowerCase()) : -1;
        if (idx < 0 && x.k === 'col') idx = a.meta.findIndex((m) => m.ref && m.ref.name === x.name.toLowerCase() && (!x.tbl || !m.ref.tbl || m.ref.tbl === x.tbl.toLowerCase()));
        if (idx < 0) idx = a.meta.findIndex((m) => m.text === t);
        if (idx >= 0) return idx;
      }
      fail(`${NTH(k + 1)} ORDER BY term does not match any column in the result set`, x.s);
    });
    const correlated = arms.some((a) => a.sc.correlated) || lsc.correlated;
    const run = (env) => {
      let rows;
      if (single) {
        const list = arms[0].run(env);
        if (sel.order) sortRows(list, sel.order);
        rows = list.map((r) => r.v);
      } else {
        rows = arms[0].run(env).map((r) => (r.v ? r.v : r));
        for (let i = 1; i < arms.length; i++) {
          const op = sel.ops[i - 1], right = arms[i].run(env).map((r) => (r.v ? r.v : r));
          if (op === 'UNION ALL') { rows = rows.concat(right); continue; }
          const L = new Map();
          for (const r of rows) { const k = rowKey(r); if (!L.has(k)) L.set(k, r); }
          const R = new Map();
          for (const r of right) { const k = rowKey(r); if (!R.has(k)) R.set(k, r); }
          if (op === 'UNION') { for (const [k, r] of R) L.set(k, r); rows = [...L.values()]; }
          else if (op === 'INTERSECT') rows = [...L].filter(([k]) => R.has(k)).map(([, r]) => r);
          else rows = [...L].filter(([k]) => !R.has(k)).map(([, r]) => r);
          rows.sort((a, b) => { for (let j = 0; j < a.length; j++) { const c = cmpNull(a[j], b[j]); if (c) return c; } return 0; });
        }
        if (orderIdx) { const list = rows.map((v) => ({ v, k: orderIdx.map((j) => v[j]) })); sortRows(list, sel.order); rows = list.map((r) => r.v); }
      }
      if (limF || offF) {
        const e = { rows: [], up: env, agg: null };
        let lim = limF ? limitValue(limF(e), sel.limit.s) : -1n, off = offF ? limitValue(offF(e), sel.offset.s) : 0n;
        if (off < 0n) off = 0n;
        rows = rows.slice(Number(off > 1e15 ? 1e15 : off));
        if (lim >= 0n) rows = rows.slice(0, Number(lim > 1e15 ? 1e15 : lim));
      }
      return rows;
    };
    return { names: arms[0].names, affs: arms[0].affs.map((a, i) => a || (arms.find((x) => x.affs[i]) || arms[0]).affs[i]), run, correlated };
  }

  /* ================= storage, constraints, statements ================= */
  const ukey = (row, cols) => { let k = ''; for (const j of cols) { if (row[j] === null) return null; k += valKey(row[j]) + '\u0001'; } return k; };
  function findRow(t, rid) {
    const rows = t.rows, n = t.cols.length; let lo = 0, hi = rows.length - 1;
    while (lo <= hi) { const m = (lo + hi) >> 1, r = rows[m][n]; if (r === rid) return m; if (r < rid) lo = m + 1; else hi = m - 1; }
    return -lo - 1;
  }
  function addRow(t, row) {
    const n = t.cols.length, rows = t.rows;
    if (!rows.length || rows[rows.length - 1][n] < row[n]) rows.push(row); else rows.splice(-findRow(t, row[n]) - 1, 0, row);
    for (const u of t.uniques) { const k = ukey(row, u.cols); if (k !== null) u.map.set(k, row); }
  }
  function removeRow(t, row) {
    const i = findRow(t, row[t.cols.length]);
    if (i >= 0 && t.rows[i] === row) t.rows.splice(i, 1);
    for (const u of t.uniques) { const k = ukey(row, u.cols); if (k !== null && u.map.get(k) === row) u.map.delete(k); }
  }
  const isLive = (t, row) => { const i = findRow(t, row[t.cols.length]); return i >= 0 && t.rows[i] === row; };
  function rebuild(t) { for (const u of t.uniques) { u.map = new Map(); for (const r of t.rows) { const k = ukey(r, u.cols); if (k !== null) u.map.set(k, r); } } }
  function mustBeInt(v, pos) {
    const n = applyAff(v, 'NUMERIC');
    if (typeof n !== 'bigint') fail('datatype mismatch (an INTEGER PRIMARY KEY must hold a whole number)', pos);
    return n;
  }

  class Database {
    constructor() { this.tables = new Map(); this.views = new Map(); this.indexes = new Map(); this.tx = null; }
    snapshot() {
      return { tables: new Map([...this.tables].map(([k, t]) => [k, { t, rows: t.rows.slice(), seq: t.seq, uniques: t.uniques.slice() }])), views: new Map(this.views), indexes: new Map(this.indexes) };
    }
    restore(s) {
      this.tables = new Map();
      for (const [k, o] of s.tables) { o.t.rows = o.rows.slice(); o.t.seq = o.seq; o.t.uniques = o.uniques.slice(); rebuild(o.t); this.tables.set(k, o.t); }
      this.views = new Map(s.views); this.indexes = new Map(s.indexes);
    }
    exec(sql) {
      sql = String(sql == null ? '' : sql);
      const p = new Parser(sql), out = [];
      for (;;) {
        while (p.acceptOp(';')) { /* empty statement */ }
        if (p.p.t === 'eof') break;
        const st = p.statement();
        if (!p.isOp(';') && p.p.t !== 'eof') p.err('expected ";" or the end of the statement');
        try { out.push(this.run(st, sql)); } catch (e) {
          if (e instanceof PaperSQLError) throw e;
          throw new PaperSQLError(e instanceof RangeError ? 'this query is too large or too deeply nested for PaperSQL' : `internal PaperSQL error: ${e && e.message}`, st.pos);
        }
      }
      return out;
    }
    run(st, sql) {
      const cx = { db: this, sql, ctes: null };
      switch (st.k) {
        case 'select': {
          const q = compileSelect(cx, st, null), rows = q.run({ rows: [], up: null, agg: null });
          return { columns: q.names.slice(), rows: rows.map((r) => r.map((v) => (typeof v === 'bigint' && v >= -9007199254740991n && v <= 9007199254740991n ? Number(v) : v))), types: rows.map((r) => r.map(typeName)) };
        }
        case 'begin': if (this.tx) fail('cannot start a transaction within a transaction'); this.tx = this.snapshot(); return { changes: 0 };
        case 'commit': if (!this.tx) fail('cannot commit - no transaction is active'); this.tx = null; return { changes: 0 };
        case 'rollback': if (!this.tx) fail('cannot rollback - no transaction is active'); this.restore(this.tx); this.tx = null; return { changes: 0 };
      }
      const snap = this.snapshot();
      try {
        const n = this.write(st, cx);
        this.fkCheck(st.pos);
        return { changes: n };
      } catch (e) {
        if (e.rollbackTx && this.tx) { this.restore(this.tx); this.tx = null; }
        else if (!e.keepChanges) this.restore(snap);
        throw e;
      }
    }
    table(name, pos) {
      const t = this.tables.get(name.toLowerCase());
      if (!t) { if (this.views.has(name.toLowerCase())) fail(`cannot modify ${name} because it is a view`, pos); fail(`no such table: ${name}`, pos); }
      return t;
    }
    write(st, cx) {
      if (st.with) { const ctes = new Map(); addCtes(ctes, st.with); cx.ctes = ctes; }
      switch (st.k) {
        case 'insert': return this.insert(st, cx);
        case 'update': return this.update(st, cx);
        case 'delete': return this.del(st, cx);
        case 'ctable': return this.createTable(st, cx);
        case 'cview': return this.createView(st, cx);
        case 'cindex': return this.createIndex(st);
        case 'drop': return this.drop(st, cx);
      }
      fail('internal error: unknown statement');
    }
    nameFree(name, pos) {
      const l = name.toLowerCase();
      if (/^sqlite_/.test(l)) fail(`object name reserved for internal use: ${name}`, pos);
      if (this.tables.has(l)) fail(`table ${name} already exists`, pos);
      if (this.views.has(l)) fail(`view ${name} already exists`, pos);
      if (this.indexes.has(l)) fail(`there is already an index named ${name}`, pos);
    }
    createTable(st, cx) {
      const l = st.name.toLowerCase();
      if (st.ine && (this.tables.has(l) || this.views.has(l))) return 0;
      this.nameFree(st.name, st.pos);
      if (st.asSel) { // CREATE TABLE ... AS SELECT
        const q = compileSelect(cx, st.asSel, null), rows = q.run({ rows: [], up: null, agg: null });
        const decl = { INTEGER: 'INT', REAL: 'REAL', TEXT: 'TEXT', NUMERIC: 'NUM' };
        const t = this.newTable(st.name, derivedNames(q.names).map((n, i) => ({ name: n, type: decl[q.affs[i]] || '', notNull: false, pk: false, unique: false, dflt: null, check: [], fk: null })), [], cx, st.pos);
        this.tables.set(l, t);
        for (const r of rows) this.insertRow(t, r.slice().concat([null]), 'ABORT', st.pos);
        return 0;
      }
      this.tables.set(l, this.newTable(st.name, st.cols, st.cons, cx, st.pos));
      return 0;
    }
    newTable(name, cdefs, cons, cx, pos) {
      const t = { name, cols: [], ipk: -1, autoinc: false, uniques: [], checks: [], fks: [], rows: [], seq: 0n };
      const seen = new Set();
      for (const c of cdefs) {
        if (seen.has(c.name.toLowerCase())) fail(`duplicate column name: ${c.name}`, c.pos);
        seen.add(c.name.toLowerCase());
        t.cols.push({ name: c.name, type: c.type, aff: typeAff(c.type), notNull: c.notNull, dfltX: c.dflt, dflt: null });
      }
      const colIdx = (n, p) => { const j = t.cols.findIndex((c) => c.name.toLowerCase() === n.toLowerCase()); if (j < 0) fail(`no such column: ${n}`, p); return j; };
      let pk = null;
      const setPk = (cols, p, desc, autoinc) => {
        if (pk) fail(`table "${name}" has more than one primary key`, p);
        pk = cols;
        if (cols.length === 1 && t.cols[cols[0]].type.toUpperCase() === 'INTEGER' && !desc) { t.ipk = cols[0]; t.autoinc = !!autoinc; }
        else { if (autoinc) fail('AUTOINCREMENT is only allowed on an INTEGER PRIMARY KEY', p); t.uniques.push({ cols, map: new Map(), pk: true }); }
      };
      cdefs.forEach((c, j) => {
        if (c.pk) setPk([j], c.pos, c.pkDesc, c.autoinc);
        if (c.unique) t.uniques.push({ cols: [j], map: new Map() });
        for (const ck of c.check) t.checks.push(ck);
        if (c.fk) t.fks.push(Object.assign({ cols: [j] }, c.fk));
      });
      for (const c of cons) {
        if (c.k === 'pk') setPk(c.cols.map((x) => colIdx(x.name, x.pos)), c.pos, false, false);
        else if (c.k === 'unique') t.uniques.push({ cols: c.cols.map((x) => colIdx(x.name, x.pos)), map: new Map() });
        else if (c.k === 'check') t.checks.push(c);
        else { const cols = c.cols.map((x) => colIdx(x.name, x.pos)); if (c.fk.pcols && c.fk.pcols.length !== cols.length) fail(`foreign key on ${name} should reference only ${cols.length} column(s) of table ${c.fk.ptable}`, c.pos); t.fks.push(Object.assign({ cols }, c.fk)); }
      }
      // defaults must be constant; CHECKs may only use this row
      const empty = newScope(null);
      for (const c of t.cols) if (c.dfltX) {
        try { c.dflt = compileExpr(cx, c.dfltX, empty); } catch (e) { fail(`default value of column [${c.name}] is not constant`, pos); }
      }
      const tsc = newScope(null);
      tsc.srcs.push({ name: name.toLowerCase(), label: name, tbl: t, cols: t.cols.map((c) => ({ name: c.name, aff: c.aff })) });
      for (const ck of t.checks) {
        if (/"k":"(sub|exists|insel)"/.test(JSON.stringify(ck.x))) fail('subqueries prohibited in CHECK constraints', ck.pos);
        ck.f = compileExpr(cx, ck.x, tsc);
      }
      return t;
    }
    createView(st, cx) {
      const l = st.name.toLowerCase();
      if (st.ine && (this.tables.has(l) || this.views.has(l))) return 0;
      this.nameFree(st.name, st.pos);
      const v = { name: st.name, sel: st.sel, cols: st.cols, sql: cx.sql };
      this.views.set(l, v); // like SQLite, names inside the view are checked when it is used
      return 0;
    }
    createIndex(st) {
      const l = st.name.toLowerCase();
      if (this.indexes.has(l)) { if (st.ine) return 0; fail(`index ${st.name} already exists`, st.pos); }
      if (this.tables.has(l) || this.views.has(l)) fail(`there is already a table named ${st.name}`, st.pos);
      const t = this.table(st.tbl.name, st.tbl.pos);
      const cols = st.cols.map((c) => { const j = t.cols.findIndex((x) => x.name.toLowerCase() === c.name.toLowerCase()); if (j < 0) fail(`no such column: ${c.name}`, c.pos); return j; });
      let u = null;
      if (st.unique) {
        u = { cols, map: new Map(), index: st.name };
        for (const r of t.rows) {
          const k = ukey(r, cols);
          if (k === null) continue;
          if (u.map.has(k)) fail(`UNIQUE constraint failed: ${cols.map((j) => `${t.name}.${t.cols[j].name}`).join(', ')}`, st.pos);
          u.map.set(k, r);
        }
        t.uniques.push(u);
      }
      this.indexes.set(l, { name: st.name, table: t, u });
      return 0;
    }
    drop(st, cx) {
      const l = st.name.toLowerCase();
      if (st.what === 'INDEX') {
        const ix = this.indexes.get(l);
        if (!ix) { if (st.ie) return 0; fail(`no such index: ${st.name}`, st.pos); }
        if (ix.u) ix.table.uniques = ix.table.uniques.filter((u) => u !== ix.u);
        this.indexes.delete(l); return 0;
      }
      if (st.what === 'VIEW') {
        if (!this.views.has(l)) { if (st.ie) return 0; if (this.tables.has(l)) fail(`use DROP TABLE to delete table ${st.name}`, st.pos); fail(`no such view: ${st.name}`, st.pos); }
        this.views.delete(l); return 0;
      }
      if (!this.tables.has(l)) { if (st.ie) return 0; if (this.views.has(l)) fail(`use DROP VIEW to delete view ${st.name}`, st.pos); fail(`no such table: ${st.name}`, st.pos); }
      const t = this.tables.get(l);
      if ([...this.tables.values()].some((c) => c !== t && c.fks.some((f) => f.ptable.toLowerCase() === l))) {
        for (const r of t.rows.slice()) this.deleteRow(t, r, st.pos); // the implicit DELETE that DROP TABLE does
        this.fkCheck(st.pos);
      }
      this.tables.delete(l);
      for (const [k, ix] of this.indexes) if (ix.table === t) this.indexes.delete(k);
      return 0;
    }
    /* ---- INSERT ---- */
    insert(st, cx) {
      const t = this.table(st.tbl.name, st.tbl.pos);
      let colIdx = t.cols.map((_, j) => j);
      if (st.cols) colIdx = st.cols.map((c) => {
        const j = t.cols.findIndex((x) => x.name.toLowerCase() === c.name.toLowerCase());
        if (j < 0) { if (ROWID.has(c.name.toLowerCase())) unsupported('inserting into rowid directly', c.pos); fail(`table ${t.name} has no column named ${c.name}`, c.pos); }
        return j;
      });
      let src = [[]];
      if (st.src) {
        const q = compileSelect(cx, st.src, null), n = q.names.length;
        if (n !== colIdx.length) fail(st.cols ? `${n} values for ${colIdx.length} columns` : `table ${t.name} has ${colIdx.length} columns but ${n} values were supplied`, st.pos);
        src = q.run({ rows: [], up: null, agg: null });
      } else colIdx = [];
      let changes = 0;
      for (const vals of src) {
        const row = new Array(t.cols.length + 1).fill(undefined);
        colIdx.forEach((j, k) => { row[j] = vals[k]; });
        for (let j = 0; j < t.cols.length; j++) if (row[j] === undefined) row[j] = t.cols[j].dflt ? t.cols[j].dflt(null) : null;
        row[t.cols.length] = null;
        if (this.insertRow(t, row, st.conflict, st.pos)) changes++;
      }
      return changes;
    }
    conflictError(msg, mode, pos) {
      const e = new PaperSQLError(msg, pos);
      if (mode === 'FAIL') e.keepChanges = true;
      if (mode === 'ROLLBACK') e.rollbackTx = true;
      throw e;
    }
    // NOT NULL, CHECK and UNIQUE in SQLite's order; returns false when OR IGNORE skips the row
    checkRow(t, row, mode, pos, self) {
      const n = t.cols.length;
      for (let j = 0; j < n; j++) {
        if (row[j] !== null || !t.cols[j].notNull || j === t.ipk) continue;
        if (mode === 'IGNORE') return false;
        if (mode === 'REPLACE' && t.cols[j].dflt) { row[j] = applyAff(t.cols[j].dflt(null), t.cols[j].aff); if (row[j] !== null) continue; }
        this.conflictError(`NOT NULL constraint failed: ${t.name}.${t.cols[j].name}`, mode, pos);
      }
      if (row[n] === null) row[n] = this.newRowid(t, pos);
      if (t.ipk >= 0) row[t.ipk] = row[n];
      const env = { rows: [row], up: null, agg: null };
      for (const ck of t.checks) {
        if (truth(ck.f(env)) === false) { if (mode === 'IGNORE') return false; this.conflictError(`CHECK constraint failed: ${ck.name || ck.text}`, mode, pos); }
      }
      const hits = [];
      const ri = findRow(t, row[n]);
      if (ri >= 0 && t.rows[ri] !== self) hits.push([t.rows[ri], `${t.name}.${t.ipk >= 0 ? t.cols[t.ipk].name : 'rowid'}`]);
      for (const u of t.uniques) {
        const k = ukey(row, u.cols), o = k === null ? null : u.map.get(k);
        if (o && o !== self && !hits.some((h) => h[0] === o)) hits.push([o, u.cols.map((j) => `${t.name}.${t.cols[j].name}`).join(', ')]);
      }
      if (hits.length) {
        if (mode === 'IGNORE') return false;
        if (mode !== 'REPLACE') this.conflictError(`UNIQUE constraint failed: ${hits[0][1]}`, mode, pos);
        for (const [o] of hits) if (isLive(t, o)) this.deleteRow(t, o, pos);
      }
      return true;
    }
    newRowid(t, pos) {
      const n = t.cols.length;
      let max = t.rows.length ? t.rows[t.rows.length - 1][n] : 0n;
      if (t.autoinc && t.seq > max) max = t.seq;
      if (max >= MAXI) fail('database or disk is full (no rowid left)', pos);
      return max + 1n;
    }
    insertRow(t, row, mode, pos) {
      const n = t.cols.length;
      for (let j = 0; j < n; j++) row[j] = applyAff(row[j], t.cols[j].aff);
      if (t.ipk >= 0 && row[t.ipk] !== null) row[n] = row[t.ipk] = mustBeInt(row[t.ipk], pos);
      if (!this.checkRow(t, row, mode, pos, null)) return false;
      addRow(t, row);
      if (t.autoinc && row[n] > t.seq) t.seq = row[n];
      return true;
    }
    /* ---- UPDATE / DELETE ---- */
    oneTableScope(t, alias) {
      const sc = newScope(null);
      sc.srcs.push({ name: (alias || t.name).toLowerCase(), label: alias || t.name, tbl: t, cols: t.cols.map((c) => ({ name: c.name, aff: c.aff })) });
      return sc;
    }
    update(st, cx) {
      const t = this.table(st.tbl.name, st.tbl.pos), sc = this.oneTableScope(t, st.alias), n = t.cols.length;
      const sets = st.sets.map((s) => {
        let j = t.cols.findIndex((c) => c.name.toLowerCase() === s.col.toLowerCase());
        if (j < 0) { if (ROWID.has(s.col.toLowerCase()) && t.ipk < 0) unsupported('updating rowid directly', s.pos); if (ROWID.has(s.col.toLowerCase())) j = t.ipk; else fail(`no such column: ${s.col}`, s.pos); }
        return { j, f: compileExpr(cx, s.x, sc) };
      });
      const where = st.where ? compileExpr(cx, st.where, sc) : null;
      const env = { rows: [null], up: null, agg: null };
      const targets = t.rows.filter((r) => { env.rows[0] = r; return !where || truth(where(env)) === true; });
      let changes = 0;
      for (const old of targets) {
        if (!isLive(t, old)) continue;
        env.rows[0] = old;
        const vals = sets.map((s) => s.f(env)), row = old.slice();
        sets.forEach((s, k) => { row[s.j] = applyAff(vals[k], t.cols[s.j].aff); });
        if (t.ipk >= 0) { row[n] = row[t.ipk] = row[t.ipk] === null ? mustBeInt('x', st.pos) : mustBeInt(row[t.ipk], st.pos); }
        removeRow(t, old);
        let ok;
        try { ok = this.checkRow(t, row, st.conflict, st.pos, null); } catch (e) { addRow(t, old); throw e; }
        if (!ok) { addRow(t, old); continue; }
        addRow(t, row);
        this.fkParentChanged(t, old, row, st.pos);
        changes++;
      }
      return changes;
    }
    del(st, cx) {
      const t = this.table(st.tbl.name, st.tbl.pos), sc = this.oneTableScope(t, st.alias);
      const where = st.where ? compileExpr(cx, st.where, sc) : null;
      const env = { rows: [null], up: null, agg: null };
      const targets = t.rows.filter((r) => { env.rows[0] = r; return !where || truth(where(env)) === true; });
      let changes = 0;
      for (const r of targets) if (isLive(t, r)) { this.deleteRow(t, r, st.pos); changes++; }
      return changes;
    }
    /* ---- foreign keys (enforced as with PRAGMA foreign_keys=ON; checked at the end of each statement) ---- */
    parentKey(fk, pos) {
      const p = this.tables.get(fk.ptable.toLowerCase());
      if (!p) return null;
      let cols;
      if (fk.pcols) cols = fk.pcols.map((c) => p.cols.findIndex((x) => x.name.toLowerCase() === c.toLowerCase()));
      else cols = p.ipk >= 0 ? [p.ipk] : ((p.uniques.find((u) => u.pk) || {}).cols || []);
      const ok = cols.length === fk.cols.length && cols.every((j) => j >= 0) &&
        ((cols.length === 1 && cols[0] === p.ipk) || p.uniques.some((u) => u.cols.length === cols.length && u.cols.every((j) => cols.includes(j))));
      if (!ok) fail(`foreign key mismatch - "${fk.child.name}" referencing "${p.name}"`, pos);
      return { p, cols };
    }
    hasParent(fk, row, pos) {
      const vals = fk.cols.map((j) => row[j]);
      if (vals.some((v) => v === null)) return true;
      const pk = this.parentKey(fk, pos);
      if (!pk) return false;
      const { p, cols } = pk, pv = vals.map((v, i) => applyAff(v, p.cols[cols[i]].aff));
      if (cols.length === 1 && cols[0] === p.ipk) { const n = numVal(pv[0]); const iv = typeof n === 'number' ? intAff(n) : n; return typeof iv === 'bigint' && findRow(p, iv) >= 0; }
      const u = p.uniques.find((x) => x.cols.length === cols.length && x.cols.every((j) => cols.includes(j)));
      const tmp = []; cols.forEach((j, i) => { tmp[j] = pv[i]; });
      return u.map.has(ukey(tmp, u.cols));
    }
    childFks(t) {
      const out = [], l = t.name.toLowerCase();
      for (const c of this.tables.values()) for (const fk of c.fks) if (fk.ptable.toLowerCase() === l) { fk.child = c; out.push(fk); }
      return out;
    }
    children(fk, parentRow, pos) {
      const pk = this.parentKey(fk, pos);
      const vals = pk.cols.map((j) => parentRow[j]);
      if (vals.some((v) => v === null)) return [];
      return fk.child.rows.filter((r) => fk.cols.every((j, i) => {
        const a = cmpAffinity(pk.p.cols[pk.cols[i]].aff, fk.child.cols[j].aff);
        return r[j] !== null && cmp(cmpConv(vals[i], a), cmpConv(r[j], a)) === 0;
      }));
    }
    fkAction(fk, action, kids, newVals, pos) {
      if (!kids.length || action === 'NO ACTION') return;
      if (action === 'RESTRICT') fail('FOREIGN KEY constraint failed', pos);
      const c = fk.child;
      for (const r of kids) {
        if (!isLive(c, r)) continue;
        if (action === 'CASCADE' && !newVals) { this.deleteRow(c, r, pos); continue; }
        const row = r.slice();
        fk.cols.forEach((j, i) => { row[j] = action === 'CASCADE' ? applyAff(newVals[i], c.cols[j].aff) : action === 'SET NULL' ? null : applyAff(c.cols[j].dflt ? c.cols[j].dflt(null) : null, c.cols[j].aff); });
        removeRow(c, r);
        try { this.checkRow(c, row, 'ABORT', pos, null); } catch (e) { addRow(c, r); throw e; }
        addRow(c, row);
        this.fkParentChanged(c, r, row, pos);
      }
    }
    deleteRow(t, row, pos) {
      removeRow(t, row);
      for (const fk of this.childFks(t)) this.fkAction(fk, fk.onDelete, this.children(fk, row, pos), null, pos);
    }
    fkParentChanged(t, old, row, pos) {
      for (const fk of this.childFks(t)) {
        const pk = this.parentKey(fk, pos);
        if (pk.cols.every((j) => valKey(old[j]) === valKey(row[j]) && typeName(old[j]) === typeName(row[j]))) continue;
        this.fkAction(fk, fk.onUpdate, this.children(fk, old, pos), pk.cols.map((j) => row[j]), pos);
      }
    }
    fkCheck(pos) {
      for (const c of this.tables.values()) for (const fk of c.fks) {
        fk.child = c;
        for (const r of c.rows) if (!this.hasParent(fk, r, pos)) fail('FOREIGN KEY constraint failed', pos);
      }
    }
  }

  /* ================= public API ================= */
  const cell = (v, t) => {
    if (v === null || t === 'null') return 'NULL';
    if (t === 'real' || (t === undefined && typeof v === 'number' && !Number.isInteger(v))) return fmtReal(Number(v));
    return String(v);
  };
  const format = (r) => {
    if (!r || !r.columns) return '';
    const head = r.columns.join(' | ');
    if (!r.rows.length) return head + '\n(no rows)';
    return head + '\n' + r.rows.map((row, i) => row.map((v, j) => cell(v, r.types ? r.types[i][j] : undefined)).join(' | ')).join('\n');
  };
  return { open: () => new Database(), format, cell, Error: PaperSQLError, version: '1.0' };
});

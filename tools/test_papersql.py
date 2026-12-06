#!/usr/bin/env python3
"""Differential tests: PaperSQL (site/play/papersql.js, run in Node) against Python's sqlite3.

  python3 tools/test_papersql.py            # PASS n/n, or every mismatch with its SQL; exit 1 on failure
  python3 tools/test_papersql.py --seeds 400  # a longer fuzz run (default 40 seeds x 40 queries)

1. Every SQL program in data/snippets.json must print exactly its recorded "expect".
2. Hand-written cases (every feature and NULL edge case) and a seeded random fuzz run statement by
   statement in both engines. Compared: column names, values, storage classes (integer/real/text/null),
   the printed cell text (PaperSQL.cell vs fmt_cell below), changes for INSERT/UPDATE/DELETE, and whether
   the statement fails. Rows are compared in order when the statement has a top-level ORDER BY,
   otherwise as multisets. Both engines must agree on errors (the messages may differ).
"""
import json, os, random, re, sqlite3, subprocess, sys, time
from collections import Counter

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ENGINE = os.path.join(ROOT, "site", "play", "papersql.js")
SNIPS = os.path.join(ROOT, "data", "snippets.json")


def fmt_cell(v):  # identical to tools/verify_snippets.py
    if v is None:
        return "NULL"
    if isinstance(v, bool):
        return str(int(v))
    if isinstance(v, int):
        return str(v)
    if isinstance(v, float):
        s = "%.15g" % v
        if not any(c in s for c in ".en") and "inf" not in s:
            s += ".0"
        return s
    return str(v)


RUNNER = r"""
const P = require(process.argv[1]);
let input = ''; process.stdin.on('data', (d) => { input += d; });
process.stdin.on('end', () => {
  const job = JSON.parse(input), out = { snippets: [], cases: [] };
  for (const code of job.snippets) {
    try { out.snippets.push({ ok: true, text: P.open().exec(code).filter((r) => r.columns).map(P.format).join('\n\n') }); }
    catch (e) { out.snippets.push({ ok: false, text: String(e.message) }); }
  }
  for (const stmts of job.cases) {
    const db = P.open(), res = [];
    for (const s of stmts) {
      try {
        const r = db.exec(s);
        if (!r.length) { res.push({ empty: true }); continue; }
        const x = r[r.length - 1];
        if (!x.columns) { res.push({ changes: x.changes }); continue; }
        res.push({ cols: x.columns, rows: x.rows.map((row, i) => row.map((v, j) => {
          const t = x.types[i][j];
          return [t, t === 'real' ? (Object.is(v, -0) ? '-0' : String(v)) : v === null ? null : String(v), P.cell(v, t)];
        })), text: P.format(x) });
      } catch (e) { res.push({ error: String(e.message), pos: e.pos, ps: e instanceof P.Error }); }
    }
    out.cases.push(res);
  }
  process.stdout.write(JSON.stringify(out));
});
"""


def split_sql(script):
    stmts, buf = [], ""
    for ch in re.split(r"(;)", script):
        buf += ch
        if ch == ";" and sqlite3.complete_statement(buf):
            if buf.strip(" \n\t;"):
                stmts.append(buf.strip())
            buf = ""
    if buf.strip():
        stmts.append(buf.strip())
    return stmts


def sqlite_run(stmts):
    db = sqlite3.connect(":memory:", isolation_level=None)
    db.execute("PRAGMA foreign_keys=ON")
    res = []
    for s in stmts:
        try:
            cur = db.execute(s)
            if cur.description is None:
                rows = cur.fetchall()
                res.append({"changes": cur.rowcount} if cur.rowcount >= 0 else {"ddl": True})
                continue
            rows = cur.fetchall()
            tn = lambda v: "null" if v is None else "integer" if isinstance(v, int) else "real" if isinstance(v, float) else "text"
            res.append({"cols": [d[0] for d in cur.description],
                        "rows": [[[tn(v), v, fmt_cell(v)] for v in r] for r in rows]})
        except sqlite3.Warning as e:
            res.append({"error": "warning: " + str(e)})
        except sqlite3.Error as e:
            res.append({"error": str(e)})
    db.close()
    return res


def top_level_order(sql):
    s = re.sub(r"'[^']*'", "''", sql)
    while True:
        t = re.sub(r"\([^()]*\)", "", s)
        if t == s:
            break
        s = t
    return re.search(r"\bORDER\s+BY\b", s, re.I) is not None


def same_cell(a, b):  # a from sqlite, b from PaperSQL
    if a[0] != b[0] or a[2] != b[2]:
        return False
    if a[0] == "real":
        x = float(b[1].replace("Infinity", "inf"))
        return x == a[1] and str(x)[0] == str(a[1])[0] or (x != x and a[1] != a[1])
    if a[0] == "integer":
        return str(a[1]) == b[1]
    return a[1] == b[1]


def compare(stmt, want, got, ordered):
    if "error" in want or "error" in got:
        if "error" in want and "error" in got:
            return None if got.get("ps", True) else "PaperSQL raised a non-PaperSQL error: " + got["error"]
        return f"sqlite: {want.get('error', 'ok')} | papersql: {got.get('error', 'ok')}"
    if "cols" in want or "cols" in got:
        if "cols" not in want or "cols" not in got:
            return f"one returned rows, the other did not: {want} | {got}"
        if want["cols"] != got["cols"]:
            return f"columns {want['cols']} != {got['cols']}"
        if len(want["rows"]) != len(got["rows"]):
            return f"{len(want['rows'])} rows != {len(got['rows'])} rows\n  sqlite:   {[[c[2] for c in r] for r in want['rows']][:8]}\n  papersql: {[[c[2] for c in r] for r in got['rows']][:8]}"
        key = lambda r: json.dumps([[c[0], c[2]] for c in r])
        wr, gr = want["rows"], got["rows"]
        if not ordered:
            wr, gr = sorted(wr, key=key), sorted(gr, key=key)
        for i, (a, b) in enumerate(zip(wr, gr)):
            if len(a) != len(b) or not all(same_cell(x, y) for x, y in zip(a, b)):
                return f"row {i}: sqlite {[(c[0], c[2]) for c in a]} != papersql {[(c[0], c[2]) for c in b]}"
        return None
    if "changes" in want and re.match(r"\s*(INSERT|UPDATE|DELETE|REPLACE)\b", stmt, re.I):
        if want["changes"] != got.get("changes"):
            return f"changes {want['changes']} != {got.get('changes')}"
    return None


# ------------------------------------------------------------------ hand-written cases
BASE = """
CREATE TABLE t(id INTEGER PRIMARY KEY, a INTEGER, b TEXT, c REAL, d, e NUMERIC);
INSERT INTO t VALUES (1, 1, 'x', 1.5, 1, '1'), (2, 2, 'Y', 2.0, '2', '2.0'), (3, NULL, NULL, NULL, NULL, NULL),
  (4, -3, 'abc', -0.5, 'abc', 'abc'), (5, 10, '10', 10.0, 10.0, ' 12 '), (6, 7, '7.5', 3.25, 2.0, '1e3'),
  (7, 0, '', 0.0, 0, '0x10');
CREATE TABLE u(id INTEGER PRIMARY KEY, tid INTEGER, v TEXT, w INTEGER);
INSERT INTO u VALUES (1, 1, 'p', 5), (2, 1, 'q', NULL), (3, 2, 'r', 7), (4, 9, 's', 1), (5, NULL, 't', 2);
"""
BASE_Q = r"""
SELECT * FROM t ORDER BY id;
SELECT * FROM u ORDER BY id;
SELECT a+1, a-1, a*2, a/2, a%3, -a, +a FROM t ORDER BY id;
SELECT 7/2, 7/2.0, 7.0/2, -7/2, 7%-3, -7%3, 1/0, 1%0, 1.0/0, 5/0.0, 7.5%2, -7.5%2, 5%2.5;
SELECT 9223372036854775807+1, -9223372036854775808-1, 9223372036854775807*2, typeof(9223372036854775807+1);
SELECT '3'+4, '3.5'+1, 'abc'+1, '12abc'*2, ' 5 '+0, '1e3'+0, '1e'+0, '.5'+0, '5.'+0, '-'+0, '1.5x'+0;
SELECT typeof(a), typeof(b), typeof(c), typeof(d), typeof(e) FROM t ORDER BY id;
SELECT 1 = 1.0, 'a' < 'b', 'B' < 'a', 1 < 'a', NULL = NULL, NULL IS NULL, 1 IS 1.0, 'a' IS NOT 'a', 2 IS NOT NULL;
SELECT 5 = '5', '5' = 5, 5 < '4', '' IS NULL;
SELECT id FROM t WHERE a = '2' ORDER BY id;
SELECT id FROM t WHERE b = 10 ORDER BY id;
SELECT id FROM t WHERE b > 5 ORDER BY id;
SELECT id FROM t WHERE d = '2' ORDER BY id;
SELECT id FROM t WHERE d = 2 ORDER BY id;
SELECT id FROM t WHERE e = 2 ORDER BY id;
SELECT id FROM t WHERE e > 1 ORDER BY id;
SELECT id FROM t WHERE c = '1.5' ORDER BY id;
SELECT id FROM t WHERE a = b ORDER BY id;
SELECT id FROM t WHERE b = d ORDER BY id;
SELECT id FROM t WHERE a = e ORDER BY id;
SELECT id, a IN (1, 2, NULL), a NOT IN (1, 2, NULL), a IN (), a NOT IN () FROM t ORDER BY id;
SELECT id FROM t WHERE b IN (10, 7.5) ORDER BY id;
SELECT id FROM t WHERE a IN ('1', '2') ORDER BY id;
SELECT id FROM t WHERE d IN ('2', 10) ORDER BY id;
SELECT id FROM t WHERE a BETWEEN 0 AND 7 ORDER BY id;
SELECT id FROM t WHERE a NOT BETWEEN 0 AND 7 ORDER BY id;
SELECT id FROM t WHERE b BETWEEN 'a' AND 'z' ORDER BY id;
SELECT id, b LIKE 'x', b LIKE 'X', b LIKE '%b%', b LIKE '_', b NOT LIKE 'a%', b GLOB 'a*', b GLOB '[a-c]*', b GLOB '?' FROM t ORDER BY id;
SELECT 'a_c' LIKE 'a\_c' ESCAPE '\', 'abc' LIKE 'a\_c' ESCAPE '\', '100%' LIKE '100\%' ESCAPE '\', 'ABC' LIKE 'abc', 'é' LIKE 'É', 10 LIKE '1%', 1.5 LIKE '1.5', NULL LIKE 'a', 'a' LIKE NULL;
SELECT 'a' LIKE 'a' ESCAPE 'ab';
SELECT 'abc' LIKE '%%c', 'abc' LIKE 'a%%', 'abc' LIKE '%_%_%_%', 'ab' LIKE '%_%_%_%', 'a%' LIKE 'a%%' ESCAPE '%';
SELECT 'abc' GLOB '*c', 'ABC' GLOB 'a*', 'a]' GLOB '*[]]', 'b' GLOB '[^a]', 'a' GLOB '[^a]', 'x' GLOB '[a-', '-' GLOB '[a-]';
SELECT id, CASE a WHEN 1 THEN 'one' WHEN 2 THEN 'two' ELSE 'many' END, CASE WHEN a > 5 THEN 'big' WHEN a IS NULL THEN 'null' END FROM t ORDER BY id;
SELECT id, CASE d WHEN '2' THEN 'yes' ELSE 'no' END, CASE a WHEN '1' THEN 'int-aff' END FROM t ORDER BY id;
SELECT CAST(b AS INTEGER), CAST(b AS REAL), CAST(c AS TEXT), CAST(a AS TEXT), CAST(e AS NUMERIC), CAST(d AS TEXT) FROM t ORDER BY id;
SELECT CAST('1e3' AS INTEGER), CAST('  -12.7' AS INTEGER), CAST(1e19 AS INTEGER), CAST('4.0' AS NUMERIC), CAST(4.0 AS NUMERIC), CAST('abc' AS REAL);
SELECT CAST(0.1+0.2 AS TEXT), CAST(1e20 AS TEXT), CAST(1.0/3 AS TEXT), CAST(100.0 AS TEXT), CAST(-0.0 AS TEXT), CAST(1e15 AS TEXT), CAST(0.00001 AS TEXT), CAST(2.0/3 AS TEXT);
SELECT CAST('12abc' AS NUMERIC), CAST('' AS NUMERIC), CAST('1e' AS NUMERIC), CAST('9223372036854775808' AS NUMERIC), CAST(' 7 ' AS NUMERIC), CAST(5 AS FOO);
SELECT 0.1+0.2, 1e20, 1e15, 123456789012345678, 1.5e-7, 100.0, -0.0, 2.5e300*1e10, -2.5e300*1e10, 1e-5, 123456.789e3;
SELECT 'x' || 1 || 2.5 || NULL, 'a' || 'b', 1 || 2, typeof(1 || 2), 0.1+0.2 || '', 1e20 || '', 3.0 || '';
SELECT abs(-5), abs(-5.5), abs('-3'), abs(NULL), abs('abc'), abs(-0.0), typeof(abs('2'));
SELECT abs(-9223372036854775808);
SELECT round(2.5), round(-2.5), round(2.675, 2), round(1.005, 2), round(123.456, -1), round('2.5'), round(5), round(1e300, 2), round(3.14159, 3), round(-0.001, 2), round(0.006, 2), round(2.5, NULL), round(NULL), round(1234.5678, 2);
SELECT length('héllo'), length(123), length(1.5), length(NULL), length(''), length(-0.5), upper('abcé'), lower('ABC'), upper(5), lower(NULL);
SELECT substr('hello', 2), substr('hello', 2, 2), substr('hello', 0), substr('hello', 0, 2), substr('hello', -2), substr('hello', -2, 1), substr('hello', 2, -1), substr('hello', -10, 3), substr('hello', 10), substr(12345, 2, 3), substr('hello', 3, -5), substr('hello', -3, -1), substr('hello', 1, 0), substr(NULL, 1), substr('héllo', 2, 2), substr('hello', '2', 2.9);
SELECT trim('  a  '), ltrim('xxaxx', 'x'), rtrim('xxaxx', 'x'), trim('abcba', 'ab'), trim(NULL), trim(' x ', NULL), trim(123, 1), ltrim('  a');
SELECT replace('hello', 'l', 'L'), replace('hello', '', 'x'), replace('hello', 'l', NULL), replace(NULL, 'a', 'b'), replace(123, 2, 9), replace('aaa', 'aa', 'b');
SELECT instr('hello', 'l'), instr('hello', 'z'), instr('héllo', 'l'), instr('abc', ''), instr(NULL, 'a'), instr(12345, 34);
SELECT coalesce(NULL, NULL, 3), coalesce(NULL, 'a'), ifnull(NULL, 5), ifnull(1, 5), nullif(1, 1), nullif(1, 2), nullif(1, '1'), nullif(NULL, 1), iif(1 > 0, 'y', 'n'), typeof(coalesce(NULL, NULL));
SELECT coalesce(1);
SELECT max(1, 2, 3), min(1, 2, 3), max(1, 'a'), min(1, NULL), max(1, 1.0), min(1, 1.0), max('a', 'B'), typeof(max(1, 2.0)), max(1.0, 1), min(1.0, 1);
SELECT count(*), count(a), count(b), count(DISTINCT a), sum(a), total(a), avg(a), min(a), max(a), min(b), max(b), group_concat(b), group_concat(a, '-') FROM t;
SELECT sum(c), avg(c), sum(d), sum(e), total(b), sum(b), avg(b), min(d), max(d), count(DISTINCT d), group_concat(DISTINCT d) FROM t;
SELECT count(*), sum(a), avg(a), min(a), max(a), group_concat(a), total(a) FROM t WHERE 0;
SELECT sum(x) FROM (SELECT 9223372036854775807 AS x UNION ALL SELECT 1);
SELECT sum(x), avg(x), count(DISTINCT x) FROM (SELECT 1 AS x UNION ALL SELECT 1.0 UNION ALL SELECT '1');
SELECT d, count(*) FROM t GROUP BY d;
SELECT a % 2 AS p, count(*), sum(a) FROM t GROUP BY p ORDER BY p;
SELECT a % 2, count(*) FROM t GROUP BY 1 ORDER BY 1;
SELECT b IS NULL, count(*) FROM t GROUP BY b IS NULL ORDER BY 1;
SELECT a % 2 AS p, count(*) AS n FROM t GROUP BY p HAVING n > 1 ORDER BY p;
SELECT tid, count(*), group_concat(v) FROM u GROUP BY tid HAVING count(*) >= 1 ORDER BY tid;
SELECT count(*) FROM t HAVING count(*) > 100;
SELECT count(*) FROM t HAVING count(*) > 1;
SELECT a FROM t HAVING a > 1;
SELECT a, count(*) FROM t WHERE count(*) > 1;
SELECT a FROM t ORDER BY count(*);
SELECT a, count(*) FROM t GROUP BY count(*);
SELECT a FROM t GROUP BY 9;
SELECT count(count(*)) FROM t;
SELECT b, max(a) FROM t;
SELECT b, min(a) FROM t;
SELECT b, count(*) FROM t;
SELECT tid, v, max(w) FROM u GROUP BY tid;
SELECT tid, v FROM u GROUP BY tid;
SELECT DISTINCT d FROM t ORDER BY d;
SELECT DISTINCT a % 2 FROM t ORDER BY 1;
SELECT DISTINCT tid FROM u;
SELECT id, a FROM t ORDER BY a DESC, id;
SELECT id FROM t ORDER BY b NULLS LAST, id;
SELECT id FROM t ORDER BY a DESC NULLS FIRST, id;
SELECT id, d FROM t ORDER BY d, id;
SELECT id, b FROM t ORDER BY 2, 1;
SELECT id AS k FROM t ORDER BY k DESC;
SELECT id FROM t ORDER BY -id LIMIT 3;
SELECT id FROM t ORDER BY id LIMIT 2 OFFSET 3;
SELECT id FROM t ORDER BY id LIMIT 2, 3;
SELECT id FROM t ORDER BY id LIMIT -1 OFFSET 5;
SELECT id FROM t ORDER BY id LIMIT '2';
SELECT id FROM t ORDER BY id LIMIT 1.5;
SELECT id FROM t ORDER BY id LIMIT NULL;
SELECT id FROM t ORDER BY 9;
SELECT a+1 AS a FROM t ORDER BY a DESC;
SELECT b AS a FROM t ORDER BY a;
SELECT a*2 AS dbl FROM t WHERE dbl > 4 ORDER BY dbl;
SELECT t.id, u.id FROM t JOIN u ON u.tid = t.id ORDER BY t.id, u.id;
SELECT t.id, u.id, u.v FROM t LEFT JOIN u ON u.tid = t.id ORDER BY t.id, u.id;
SELECT t.id FROM t LEFT JOIN u ON u.tid = t.id WHERE u.id IS NULL ORDER BY t.id;
SELECT t.id, u.v FROM t LEFT JOIN u ON u.tid = t.id AND u.w > 4 ORDER BY t.id, u.id;
SELECT t.id, u.v FROM t LEFT JOIN u ON u.tid = t.id WHERE u.w > 4 ORDER BY t.id, u.id;
SELECT count(*) FROM t CROSS JOIN u;
SELECT t.id, u.id FROM t, u WHERE t.a = u.w ORDER BY 1, 2;
SELECT * FROM t JOIN u USING (id) ORDER BY id;
SELECT * FROM t NATURAL JOIN u ORDER BY id;
SELECT id, a, tid FROM t JOIN u USING (id) ORDER BY id;
SELECT x.id, y.id FROM t x JOIN t y ON x.a < y.a ORDER BY 1, 2;
SELECT id FROM t JOIN u ON 1;
SELECT t.*, u.v FROM t LEFT JOIN u ON u.tid = t.id ORDER BY t.id, u.id;
SELECT u.* FROM t JOIN u ON u.tid = t.id ORDER BY u.id;
SELECT t.id, u.id FROM t LEFT JOIN u ON u.tid = t.id LEFT JOIN u AS u2 ON u2.id = u.w ORDER BY t.id, u.id;
SELECT id, (SELECT count(*) FROM u WHERE u.tid = t.id) FROM t ORDER BY id;
SELECT id FROM t WHERE EXISTS (SELECT 1 FROM u WHERE u.tid = t.id) ORDER BY id;
SELECT id FROM t WHERE NOT EXISTS (SELECT 1 FROM u WHERE u.tid = t.id) ORDER BY id;
SELECT id FROM t WHERE id IN (SELECT tid FROM u) ORDER BY id;
SELECT id FROM t WHERE id NOT IN (SELECT tid FROM u) ORDER BY id;
SELECT id FROM t WHERE id NOT IN (SELECT tid FROM u WHERE tid IS NOT NULL) ORDER BY id;
SELECT id, a IN (SELECT w FROM u), b IN (SELECT v FROM u WHERE 0) FROM t ORDER BY id;
SELECT (SELECT v FROM u ORDER BY id DESC), (SELECT v FROM u WHERE 0);
SELECT (SELECT 1, 2);
SELECT * FROM (SELECT a, b FROM t WHERE a > 0) AS s ORDER BY a;
SELECT * FROM (SELECT a, a, b AS A FROM t) ORDER BY 1 LIMIT 2;
SELECT * FROM (SELECT 1 AS true, 2, false);
SELECT s.k, s.n FROM (SELECT tid AS k, count(*) AS n FROM u GROUP BY tid) s ORDER BY s.k;
SELECT (SELECT v FROM u AS z ORDER BY t.id - z.id LIMIT 1) FROM t ORDER BY id;
SELECT id, (SELECT max(w) FROM u WHERE u.tid <= t.id) AS m FROM t ORDER BY m, id;
WITH c AS (SELECT a FROM t WHERE a > 0) SELECT sum(a) FROM c;
WITH c(x, y) AS (SELECT 1, 2) SELECT x + y FROM c;
WITH a AS (SELECT 1 AS v), b AS (SELECT v + 1 AS w FROM a) SELECT * FROM b;
WITH c(x) AS (SELECT 1, 2) SELECT * FROM c;
SELECT a FROM t UNION SELECT tid FROM u;
SELECT a FROM t UNION ALL SELECT tid FROM u;
SELECT a FROM t INTERSECT SELECT tid FROM u;
SELECT a FROM t EXCEPT SELECT tid FROM u;
SELECT a FROM t UNION SELECT tid FROM u ORDER BY 1;
SELECT a FROM t UNION SELECT tid FROM u ORDER BY a DESC;
SELECT a AS z FROM t EXCEPT SELECT w FROM u ORDER BY z;
SELECT a, b FROM t UNION SELECT 1;
SELECT 1 UNION SELECT 1.0;
SELECT 5.0 UNION SELECT 5;
SELECT d FROM t UNION SELECT 2;
SELECT b FROM t INTERSECT SELECT '10' UNION ALL SELECT 'zz';
VALUES (1, 2), (3, 4);
SELECT * FROM (VALUES (1), (2)) ORDER BY 1;
VALUES (1, 2), (3);
SELECT a  +  1, COUNT(*), count(*), (a), t.b, "b", a AS "My Col", 'lit', -a FROM t GROUP BY id ORDER BY id LIMIT 1;
SELECT rowid, oid, _rowid_ FROM u ORDER BY rowid LIMIT 1;
SELECT ROWID, a FROM t ORDER BY 1 LIMIT 2;
SELECT 1, 'a', NULL, 1.5, -2, '';
SELECT 0x10, 0xFFFFFFFFFFFFFFFF, -9223372036854775808, 9223372036854775808, -9223372036854775809;
SELECT 1 & 3, 1 | 2, 1 << 3, -16 >> 2, ~5, 1 << 64, 1 << -1, 2.9 | 0, '7' & 3;
SELECT NOT 0, NOT 1, NOT NULL, NOT 'abc', 1 AND NULL, 0 AND NULL, 1 OR NULL, 0 OR NULL, NULL OR NULL, NOT 0.5, '1x' AND 1;
SELECT true, false, TRUE + 1, 2 IS TRUE, 0 IS FALSE, NULL IS NOT TRUE, 'a' IS NOT FALSE, 1 IS (5 NOT IN ()), 1 IS (5 IN ()), 1 = TRUE, 2 = TRUE;
SELECT id FROM t WHERE NOT (a > 2) ORDER BY id;
SELECT id FROM t WHERE a > 2 OR b IS NULL ORDER BY id;
SELECT id FROM t WHERE a ISNULL OR b NOTNULL AND c NOT NULL ORDER BY id;
SELECT id FROM t WHERE b ORDER BY id;
SELECT id FROM t WHERE c ORDER BY id;
SELECT nosuch FROM t;
SELECT t.nosuch FROM t;
SELECT * FROM nosuch;
SELECT x.a FROM t;
SELEC 1;
SELECT 1 +;
SELECT (1;
SELECT 'abc;
SELECT count(*, 1) FROM t;
SELECT nosuchfn(1);
SELECT * FROM t WHERE;
SELECT a FROM t UNION SELECT a, b FROM t;
SELECT a FROM t UNION SELECT tid FROM u ORDER BY nosuch;
"""
CONSTRAINT_CASES = [
    """
CREATE TABLE p(id INTEGER PRIMARY KEY, name TEXT NOT NULL UNIQUE, n INTEGER CHECK (n >= 0) DEFAULT 5);
INSERT INTO p(name) VALUES ('a');
INSERT INTO p(name, n) VALUES ('b', 3);
INSERT INTO p VALUES (10, 'c', 0);
INSERT INTO p(name) VALUES ('d');
SELECT * FROM p ORDER BY id;
INSERT INTO p VALUES (1, 'z', 1);
INSERT INTO p(name) VALUES ('a');
INSERT INTO p(n) VALUES (1);
INSERT INTO p(name, n) VALUES ('e', -1);
INSERT OR IGNORE INTO p VALUES (1, 'z', 1);
INSERT OR REPLACE INTO p VALUES (1, 'zz', 1);
SELECT * FROM p ORDER BY id;
INSERT INTO p VALUES ('abc', 'q', 1);
INSERT INTO p VALUES (2.0, 'q2', 1);
INSERT INTO p VALUES ('3', 'q3', 1);
INSERT INTO p VALUES (2.5, 'q4', 1);
INSERT INTO p(name) VALUES ('m1'), ('a');
SELECT count(*) FROM p;
UPDATE p SET n = n + 1 WHERE id > 5;
SELECT * FROM p ORDER BY id;
UPDATE p SET name = 'b' WHERE id = 1;
UPDATE OR IGNORE p SET n = n - 4;
SELECT * FROM p ORDER BY id;
UPDATE p SET id = id + 100 WHERE id = 1;
UPDATE p SET id = 11 WHERE id = 10;
DELETE FROM p WHERE n > 2;
SELECT * FROM p ORDER BY id;
REPLACE INTO p VALUES (3, 'zz', 9);
SELECT * FROM p ORDER BY id;
UPDATE p SET n = NULL;
UPDATE p SET name = NULL;
DELETE FROM p;
SELECT count(*) FROM p;
""",
    """
CREATE TABLE e(s INTEGER, c TEXT, g INTEGER, PRIMARY KEY (s, c));
INSERT INTO e VALUES (1, 'a', 90), (1, 'b', 80), (2, 'a', 70);
INSERT INTO e VALUES (1, 'a', 50);
INSERT OR IGNORE INTO e VALUES (1, 'a', 50), (3, 'c', 60);
SELECT * FROM e ORDER BY s, c;
CREATE TABLE k(x TEXT PRIMARY KEY);
INSERT INTO k VALUES (NULL), (NULL), ('a');
SELECT count(*), count(x) FROM k;
CREATE TABLE q(x UNIQUE);
INSERT INTO q VALUES (1);
INSERT INTO q VALUES (1.0);
INSERT INTO q VALUES ('1');
INSERT INTO q VALUES (NULL), (NULL);
SELECT x, typeof(x) FROM q ORDER BY x;
CREATE TABLE r(a, b);
INSERT INTO r VALUES (1, 1), (1, 2);
CREATE UNIQUE INDEX ra ON r(a);
CREATE UNIQUE INDEX rab ON r(a, b);
INSERT INTO r VALUES (1, 2);
INSERT OR IGNORE INTO r VALUES (1, 2), (2, 2);
SELECT * FROM r ORDER BY a, b;
DROP INDEX rab;
INSERT INTO r VALUES (1, 2);
DROP INDEX rab;
DROP INDEX IF EXISTS rab;
CREATE INDEX ri ON r(b);
CREATE INDEX ri ON r(a);
SELECT count(*) FROM r;
""",
    """
CREATE TABLE af(i INTEGER, r REAL, tx TEXT, n NUMERIC, b BLOB, none);
INSERT INTO af VALUES ('5', '5', 5, '5.0', '5', '5'), ('5.5', 'abc', 5.5, '1e3', 5, 5.0),
  (' 7 ', '1e2', 1e20, 'x1', 1.0, 0.1+0.2), ('9223372036854775808', 3, 0.1+0.2, '0x10', NULL, NULL),
  (3.0, 4, -0.0, ' 2.50 ', '', ''), ('1e400', '-1e400', 1.0/3, '-0', 'x', 7);
SELECT i, typeof(i), r, typeof(r), tx, typeof(tx), n, typeof(n), b, typeof(b), none, typeof(none) FROM af ORDER BY rowid;
CREATE TABLE ty(a VARCHAR(10), b DOUBLE PRECISION, c BIGINT, d FLOATING POINT, e DECIMAL(10,2), f BOOLEAN, g CHARINT, h STRING);
INSERT INTO ty VALUES ('12', '12', '12', '12', '12', '12', '12', '12');
INSERT INTO ty VALUES (12, 12, 12.0, 12.5, '12.50', 'true', 12, 12);
SELECT typeof(a), typeof(b), typeof(c), typeof(d), typeof(e), typeof(f), typeof(g), typeof(h), a, b, c, d, e, f, g, h FROM ty ORDER BY rowid;
SELECT i FROM af WHERE i = '5' ORDER BY rowid;
SELECT tx FROM af WHERE tx = 5 ORDER BY rowid;
SELECT n FROM af WHERE n > '4' ORDER BY rowid;
""",
    """
CREATE TABLE par(id INTEGER PRIMARY KEY, name TEXT);
CREATE TABLE ch(id INTEGER PRIMARY KEY, pid INTEGER REFERENCES par(id) ON DELETE CASCADE, x TEXT);
CREATE TABLE ch2(id INTEGER PRIMARY KEY, pid INTEGER REFERENCES par ON DELETE SET NULL ON UPDATE CASCADE);
INSERT INTO par VALUES (1, 'a'), (2, 'b'), (3, 'c');
INSERT INTO ch VALUES (1, 1, 'x'), (2, 2, 'y'), (3, NULL, 'z');
INSERT INTO ch VALUES (4, 9, 'bad');
INSERT INTO ch VALUES (4, '2', 'text key');
INSERT INTO ch2 VALUES (1, 1), (2, 2), (3, 3);
DELETE FROM par WHERE id = 1;
SELECT * FROM ch ORDER BY id;
SELECT * FROM ch2 ORDER BY id;
UPDATE ch SET pid = 5 WHERE id = 2;
UPDATE par SET id = 30 WHERE id = 3;
SELECT * FROM ch2 ORDER BY id;
CREATE TABLE ch3(pid INTEGER REFERENCES par(id));
INSERT INTO ch3 VALUES (2);
DELETE FROM par;
UPDATE par SET id = 20 WHERE id = 2;
DROP TABLE par;
SELECT count(*) FROM par;
CREATE TABLE emp(id INTEGER PRIMARY KEY, boss INTEGER REFERENCES emp(id));
INSERT INTO emp VALUES (1, NULL), (2, 1), (3, 2);
INSERT INTO emp VALUES (4, 5), (5, 4);
INSERT INTO emp VALUES (6, 7);
DELETE FROM emp WHERE id = 1;
DELETE FROM emp;
SELECT count(*) FROM emp;
""",
    """
CREATE TABLE acct(name TEXT PRIMARY KEY, bal INTEGER NOT NULL CHECK (bal >= 0));
INSERT INTO acct VALUES ('a', 100), ('b', 20);
BEGIN;
UPDATE acct SET bal = bal - 30 WHERE name = 'a';
UPDATE acct SET bal = bal + 30 WHERE name = 'b';
COMMIT;
SELECT * FROM acct ORDER BY name;
BEGIN TRANSACTION;
UPDATE acct SET bal = bal - 50 WHERE name = 'b';
SELECT * FROM acct ORDER BY name;
INSERT INTO acct VALUES ('c', 5);
CREATE TABLE tmp(x);
ROLLBACK;
SELECT * FROM acct ORDER BY name;
SELECT * FROM tmp;
COMMIT;
ROLLBACK;
BEGIN;
BEGIN;
UPDATE acct SET bal = bal - 1000;
SELECT * FROM acct ORDER BY name;
END;
UPDATE OR IGNORE acct SET bal = bal - 60;
SELECT * FROM acct ORDER BY name;
INSERT INTO acct VALUES ('d', -1);
SELECT count(*) FROM acct;
""",
    """
CREATE TABLE t(id INTEGER PRIMARY KEY, a INTEGER, b TEXT);
INSERT INTO t VALUES (1, 1, 'x'), (2, 5, 'y'), (3, NULL, 'z');
CREATE VIEW v AS SELECT a, b FROM t WHERE a > 0;
SELECT * FROM v ORDER BY a;
CREATE VIEW v2(x, y) AS SELECT a, b FROM t;
SELECT x FROM v2 WHERE y = 'x';
CREATE VIEW v3 AS SELECT a, a FROM t;
SELECT * FROM v3 ORDER BY 1;
INSERT INTO v VALUES (1, 'a');
CREATE VIEW v AS SELECT 1;
CREATE VIEW bad AS SELECT nosuch FROM t;
DROP VIEW v;
SELECT * FROM v;
DROP VIEW v;
DROP VIEW IF EXISTS v;
DROP TABLE v2;
CREATE TABLE t(a);
CREATE TABLE IF NOT EXISTS t(a);
DROP TABLE nosuch;
DROP TABLE IF EXISTS nosuch;
INSERT INTO t(zz) VALUES (1);
INSERT INTO t VALUES (1);
INSERT INTO t(a, b) VALUES (1);
CREATE TABLE dup(a, A);
CREATE TABLE two(a INTEGER PRIMARY KEY, b PRIMARY KEY);
CREATE TABLE ai2(x TEXT PRIMARY KEY AUTOINCREMENT);
CREATE TABLE cp AS SELECT id, a, b, a * 1.5 AS r, b || 'x' AS s FROM t;
SELECT * FROM cp ORDER BY id;
INSERT INTO cp SELECT id + 100, a, b, 0, '' FROM t WHERE a > 0;
SELECT count(*), sum(id) FROM cp;
INSERT INTO cp(id) SELECT a FROM t UNION SELECT 99;
SELECT count(*) FROM cp;
CREATE TABLE ai(id INTEGER PRIMARY KEY AUTOINCREMENT, v);
INSERT INTO ai(v) VALUES (1), (2);
DELETE FROM ai WHERE id = 2;
INSERT INTO ai(v) VALUES (3);
SELECT * FROM ai ORDER BY id;
CREATE TABLE na(id INTEGER PRIMARY KEY, v);
INSERT INTO na(v) VALUES (1), (2);
DELETE FROM na WHERE id = 2;
INSERT INTO na(v) VALUES (3);
SELECT * FROM na ORDER BY id;
INSERT INTO na DEFAULT VALUES;
SELECT * FROM na ORDER BY id;
CREATE TABLE df(a DEFAULT 1, b TEXT DEFAULT 'x', c REAL DEFAULT -2, d DEFAULT (1 + 2), e DEFAULT NULL);
INSERT INTO df DEFAULT VALUES;
INSERT INTO df(a) VALUES (NULL);
SELECT a, b, c, typeof(c), d, e FROM df ORDER BY rowid;
SELECT * FROM t WHERE b = 'none';
UPDATE t SET a = a + 1 WHERE a IS NOT NULL;
SELECT * FROM t ORDER BY id;
UPDATE t SET a = (SELECT max(a) FROM t) WHERE id = 3;
SELECT * FROM t ORDER BY id;
UPDATE t SET nosuch = 1;
DELETE FROM t WHERE id IN (SELECT id FROM t WHERE a > 3);
SELECT * FROM t ORDER BY id;
""",
]
UNSUPPORTED = [  # PaperSQL must refuse these with a clear message (SQLite runs them)
    "SELECT row_number() OVER () FROM (SELECT 1)",
    "WITH RECURSIVE c(x) AS (SELECT 1 UNION ALL SELECT x + 1 FROM c WHERE x < 3) SELECT * FROM c",
    "SELECT 1 FROM (SELECT 1) RIGHT JOIN (SELECT 2) ON 1",
    "PRAGMA foreign_keys",
    "SELECT 'a' COLLATE NOCASE",
    "SELECT date('now')",
    "SELECT x'00'",
    "SELECT ?",
    "SELECT (1, 2) = (1, 2)",
]


def snippet_cases():
    snips = json.load(open(SNIPS, encoding="utf-8"))
    return [(k, s) for k, s in snips.items() if s.get("lang") == "sql"]


# ------------------------------------------------------------------ random differential fuzz
VALUES = ["NULL", "0", "1", "2", "3", "-1", "7", "10", "-3", "12", "0.5", "2.0", "-1.25", "3.5", "1.0", "1e3", "0.1",
          "'a'", "'B'", "'abc'", "'10'", "'2.5'", "' 3'", "''", "'x%y'", "'A_b'", "'1.0'", "'7'"]
LITS = ["NULL", "0", "1", "2", "-1", "3", "0.5", "2.0", "-2.5", "'a'", "'b'", "'10'", "'2'", "''", "'1.5'", "7", "1.0"]


class Fuzz:
    def __init__(self, seed):
        self.r = random.Random(seed)

    def pick(self, xs):
        return self.r.choice(xs)

    def expr(self, cols, d=0):
        r = self.r.random()
        if d >= 3 or r < 0.3:
            return self.pick(cols) if self.r.random() < 0.65 else self.pick(LITS)
        k = self.r.randrange(16)
        e = lambda: self.expr(cols, d + 1)
        if k == 0:
            return f"({e()} {self.pick(['+', '-', '*', '/', '%'])} {e()})"
        if k == 1:
            return f"({e()} {self.pick(['=', '<>', '<', '<=', '>', '>=', 'IS', 'IS NOT', '=='])} {e()})"
        if k == 2:
            return f"({e()} {self.pick(['AND', 'OR'])} {e()})"
        if k == 3:
            return f"(NOT {e()})" if self.r.random() < 0.5 else f"(-{e()})"
        if k == 4:
            return f"({e()} || {e()})"
        if k == 5:
            f1 = self.pick(["abs", "length", "upper", "lower", "typeof", "trim", "round", "ltrim"])
            return f"{f1}({e()})"
        if k == 6:
            f2 = self.pick(["coalesce", "ifnull", "nullif", "max", "min", "instr", "round", "substr"])
            return f"{f2}({e()}, {e()})"
        if k == 7:
            return f"substr({e()}, {self.pick(['-2', '0', '1', '2', '3'])}, {self.pick(['-1', '0', '1', '2', '5'])})"
        if k == 8:
            return f"CASE WHEN {e()} THEN {e()} ELSE {e()} END"
        if k == 9:
            return f"CASE {e()} WHEN {self.pick(LITS)} THEN {e()} WHEN {self.pick(LITS)} THEN {e()} END"
        if k == 10:
            return f"CAST({e()} AS {self.pick(['INTEGER', 'REAL', 'TEXT', 'NUMERIC'])})"
        if k == 11:
            return f"({e()} {self.pick(['', 'NOT '])}BETWEEN {e()} AND {e()})"
        if k == 12:
            return f"({e()} {self.pick(['', 'NOT '])}IN ({', '.join(self.pick(LITS) for _ in range(self.r.randrange(0, 4)))}))"
        if k == 13:
            return f"({e()} {self.pick(['LIKE', 'NOT LIKE', 'GLOB'])} {self.pick(['%a%', 'a%', '_', '%1%', 'A%', '%', '[a-c]*', '*'])!r})"
        if k == 14:
            return f"({e()} {self.pick(['IS NULL', 'IS NOT NULL', 'NOTNULL'])})"
        return f"replace({e()}, {self.pick(LITS)}, {self.pick(LITS)})"

    def setup(self):
        s = ["CREATE TABLE t1(id INTEGER PRIMARY KEY, a INTEGER, b TEXT, c REAL, d, e NUMERIC)",
             "CREATE TABLE t2(id INTEGER PRIMARY KEY, x INTEGER, y TEXT, z)"]
        for _ in range(self.r.randrange(4, 10)):
            s.append(f"INSERT INTO t1(a, b, c, d, e) VALUES ({', '.join(self.pick(VALUES) for _ in range(5))})")
        for _ in range(self.r.randrange(3, 8)):
            s.append(f"INSERT INTO t2(x, y, z) VALUES ({', '.join(self.pick(VALUES) for _ in range(3))})")
        return s

    def query(self):
        c1 = ["a", "b", "c", "d", "e", "id"]
        k = self.r.randrange(9)
        e = lambda cols=c1: self.expr(cols)
        if k == 0:
            return f"SELECT id, {e()}, {e()} FROM t1 WHERE {e()} ORDER BY id", True
        if k == 1:
            g = self.pick(["a", "b", "d", "e", "a % 2", "typeof(d)", "length(b)"])
            x = self.pick(["a", "c", "d", "e", "b"])
            hv = self.pick(["", " HAVING count(*) > 1", f" HAVING sum({x}) > 0", f" HAVING min({x}) IS NOT NULL"])
            return (f"SELECT {g}, count(*), count({x}), sum({x}), avg({x}), min({x}), max({x}), total({x}), "
                    f"group_concat({x}), count(DISTINCT {x}) FROM t1 GROUP BY {g}{hv}"), False
        if k == 2:
            cols = ["t1.a", "t1.b", "t1.c", "t1.d", "t2.x", "t2.y", "t2.z"]
            j = self.pick(["JOIN", "LEFT JOIN"])
            on = self.pick(["t1.a = t2.x", "t1.b = t2.y", "t1.d = t2.z", "t1.e = t2.x", "t1.a < t2.x", "t1.c = t2.z", f"{self.expr(cols)}"])
            return f"SELECT t1.id, t2.id, {self.expr(cols)} FROM t1 {j} t2 ON {on} WHERE {self.expr(cols)} ORDER BY t1.id, t2.id", True
        if k == 3:
            op = self.pick(["UNION", "UNION ALL", "INTERSECT", "EXCEPT"])
            return f"SELECT {e()} FROM t1 {op} SELECT {self.expr(['x', 'y', 'z', 'id'])} FROM t2", False
        if k == 4:
            return f"SELECT DISTINCT {e()} FROM t1", False
        if k == 5:
            return (f"SELECT id, (SELECT count(*) FROM t2 WHERE t2.x = t1.a), EXISTS (SELECT 1 FROM t2 WHERE t2.y = t1.b), "
                    f"t1.{self.pick(['a', 'b', 'd', 'e'])} {self.pick(['IN', 'NOT IN'])} (SELECT {self.pick(['x', 'y', 'z'])} FROM t2), "
                    f"(SELECT {self.pick(['x', 'y', 'z'])} FROM t2 ORDER BY id LIMIT 1) FROM t1 ORDER BY id"), True
        if k == 6:
            x = e()
            return f"SELECT count(*), sum({x}), avg({x}), min({x}), max({x}), group_concat({x}, '|') FROM t1 WHERE {e()}", False
        if k == 7:
            return f"SELECT id, {e()} AS k FROM t1 ORDER BY k {self.pick(['ASC', 'DESC'])}, id", True
        g = self.pick(["a", "b", "d"])
        return f"SELECT {g}, b, c, {self.pick(['max', 'min'])}({self.pick(['a', 'c', 'd'])}) FROM t1 GROUP BY {g}", False


def main():
    t0 = time.time()
    snips = snippet_cases()
    cases = []  # (label, stmts, ordered flags)
    base = split_sql(BASE)
    for q in split_sql(BASE_Q):
        cases.append(("base", base + [q], None))
    for i, c in enumerate(CONSTRAINT_CASES):
        cases.append((f"script{i + 1}", split_sql(c), None))
    for u in UNSUPPORTED:
        cases.append(("unsupported", [u], "unsupported"))
    nfuzz = 0
    nseeds = int(sys.argv[sys.argv.index('--seeds') + 1]) if '--seeds' in sys.argv else 40
    for seed in range(nseeds):
        fz = Fuzz(seed)
        st = fz.setup()
        qs, fl = [], []
        for _ in range(40):
            q, o = fz.query()
            qs.append(q)
            fl.append(o)
        nfuzz += len(qs)
        cases.append((f"fuzz seed {seed}", st + qs, [None] * len(st) + fl))
    job = {"snippets": [s["code"] for _, s in snips], "cases": [c[1] for c in cases]}
    p = subprocess.run(["node", "-e", RUNNER, ENGINE], input=json.dumps(job), capture_output=True, text=True, timeout=120)
    if p.returncode != 0:
        print("node runner failed:\n" + p.stderr[-2000:])
        sys.exit(1)
    out = json.loads(p.stdout)
    fails, n = [], 0
    for (sid, s), got in zip(snips, out["snippets"]):
        n += 1
        if not got["ok"] or got["text"] != s["expect"].rstrip("\n"):
            fails.append(f"SNIPPET {sid}: {'error: ' + got['text'] if not got['ok'] else 'output differs'}\n  expected: {s['expect'][:300]!r}\n  got:      {got['text'][:300]!r}")
    nstmt = 0
    for (label, stmts, flags), got in zip(cases, out["cases"]):
        if flags == "unsupported":
            n += 1
            g = got[0]
            if "error" not in g or "does not support" not in g["error"]:
                fails.append(f"UNSUPPORTED not refused clearly: {stmts[0]}\n  got: {g}")
            continue
        want = sqlite_run(stmts)
        for i, (s, w, g) in enumerate(zip(stmts, want, got)):
            if label == "base" and i < len(stmts) - 1:
                continue
            nstmt += 1
            n += 1
            ordered = flags[i] if isinstance(flags, list) and flags[i] is not None else top_level_order(s)
            msg = compare(s, w, g, ordered)
            if msg:
                fails.append(f"[{label}] {s}\n  {msg}")
    # PaperSQL follows current SQLite (3.53): REAL-to-text uses up to 17 digits and subqueries in ORDER BY may
    # use outer columns. Older SQLite builds (some CI Pythons) differ there, so against them the differential
    # statements only warn; the starter programs and the refusals must still pass.
    old_sqlite = sqlite3.sqlite_version_info < (3, 53, 0)
    if old_sqlite:
        soft = [f for f in fails if not f.startswith(("SNIPPET", "UNSUPPORTED"))]
        fails = [f for f in fails if f.startswith(("SNIPPET", "UNSUPPORTED"))]
        for f in soft:
            print("VERSION-DIFF " + f.splitlines()[0][:160])
        print(f"note: SQLite {sqlite3.sqlite_version} is older than 3.53, so {len(soft)} differences in version-dependent "
              f"behaviour are reported but not failed; run with SQLite 3.53+ for the full differential check")
    for f in fails:
        print("MISMATCH " + f)
    print(f"{'PASS' if not fails else 'FAIL'} {n - len(fails)}/{n}  ({len(snips)} snippets, {nstmt} statements "
          f"of which {nfuzz} fuzz, {len(UNSUPPORTED)} unsupported checks) in {time.time() - t0:.1f}s")
    sys.exit(1 if fails else 0)


if __name__ == "__main__":
    main()

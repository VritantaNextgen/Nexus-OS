"""Independent references for site/algos/security-systems.js.

Written from docs/algo_specs/security-systems.md only. Every REF[id] takes the parsed input
dict and returns the expected result. A malformed entry raises ValueError, as the spec says.
"""
import hashlib
import hmac
import math
import re
import struct


# ---------- shared text helpers (spec: "Common conventions") ----------

def _items(text):
    """Split on ';', trim spaces, drop empty pieces."""
    out = []
    for piece in text.split(";"):
        p = piece.strip(" ")
        if p:
            out.append(p)
    return out


def _words(piece):
    """Words are separated by one or more spaces."""
    return piece.split()


def _is_digits(s):
    return re.fullmatch(r"[0-9]+", s) is not None


# ---------- firewall-rules ----------

def firewall(inp):
    rules = []
    for piece in _items(inp["rules"]):
        w = _words(piece)
        if len(w) != 3 or w[0] not in ("allow", "deny") or w[1] not in ("tcp", "udp", "any"):
            raise ValueError("malformed rule: " + piece)
        if w[2] == "any":
            port = "any"
        elif _is_digits(w[2]) and int(w[2]) <= 65535:
            port = int(w[2])
        else:
            raise ValueError("malformed port: " + w[2])
        rules.append((w[0], w[1], port))

    decisions, matched = [], []
    for piece in _items(inp["packets"]):
        w = _words(piece)
        if len(w) != 2 or w[0] not in ("tcp", "udp") or not _is_digits(w[1]) or int(w[1]) > 65535:
            raise ValueError("malformed packet: " + piece)
        proto, port = w[0], int(w[1])
        decision, hit = "deny", None  # default policy: deny
        for idx, (action, r_proto, r_port) in enumerate(rules):
            proto_ok = r_proto == "any" or r_proto == proto
            port_ok = r_port == "any" or r_port == port
            if proto_ok and port_ok:
                decision, hit = action, idx
                break
        decisions.append(decision)
        matched.append(hit)
    return {"decisions": decisions, "matched": matched}


# ---------- rbac-check ----------

def rbac(inp):
    roles = {}
    for piece in _items(inp["roles"]):
        name, has_colon, rest = piece.partition(":")
        name = name.strip(" ")
        perms = []
        if has_colon:
            perms = [p.strip(" ") for p in rest.split(",")]
            perms = [p for p in perms if p]
        if not name or " " in name:
            raise ValueError("malformed role name: " + piece)
        if any(" " in p for p in perms):
            raise ValueError("malformed permission in: " + piece)
        if name not in roles:  # first definition wins
            roles[name] = perms

    users = {}
    for piece in _items(inp["users"]):
        name, has_colon, rest = piece.partition(":")
        name = name.strip(" ")
        role_list = []
        if has_colon:
            role_list = [r.strip(" ") for r in rest.split(",")]
            role_list = [r for r in role_list if r]
        if not name or " " in name:
            raise ValueError("malformed user name: " + piece)
        if name not in users:  # first entry wins
            users[name] = role_list

    allowed, granted_by = [], []
    for piece in _items(inp["checks"]):
        w = _words(piece)
        if len(w) not in (1, 2):
            raise ValueError("malformed check: " + piece)
        user = w[0]
        perm = w[1] if len(w) == 2 else ""
        grant = None
        if perm != "" and user in users:
            for role in users[user]:  # user's own order, stop at the first grant
                if role in roles and perm in roles[role]:
                    grant = role
                    break
        allowed.append(grant is not None)
        granted_by.append(grant)
    return {"allowed": allowed, "granted_by": granted_by}


# ---------- bell-lapadula ----------

LEVEL_RANK = {"low": 0, "mid": 1, "high": 2, "top": 3}


def _labelled(text):
    """name -> rank for entries with a valid level; first valid entry wins."""
    table = {}
    for piece in _items(text):
        w = _words(piece)
        if len(w) != 2:
            raise ValueError("malformed entry: " + piece)
        name, level = w
        if level not in LEVEL_RANK:
            continue  # ignored, so the name stays unknown
        if name not in table:
            table[name] = LEVEL_RANK[level]
    return table


def bell_lapadula(inp):
    subjects = _labelled(inp["subjects"])
    objects = _labelled(inp["objects"])
    allowed, reason = [], []
    for piece in _items(inp["requests"]):
        w = _words(piece)
        if len(w) != 3:
            raise ValueError("malformed request: " + piece)
        subj, action, obj = w
        if subj not in subjects or obj not in objects or action not in ("read", "write"):
            allowed.append(False)
            reason.append("unknown")
            continue
        s, o = subjects[subj], objects[obj]
        if action == "read":
            ok = s >= o  # simple security property: no read up
            allowed.append(ok)
            reason.append(None if ok else "no-read-up")
        else:
            ok = o >= s  # star property: no write down
            allowed.append(ok)
            reason.append(None if ok else "no-write-down")
    return {"allowed": allowed, "reason": reason}


# ---------- totp ----------

def totp(inp):
    key = bytes(ord(c) & 255 for c in inp["key"])
    times = inp["times"]
    codes, counters = [], []
    for t in times:
        if not isinstance(t, int) or isinstance(t, bool) or not (0 <= t <= 99999999999):
            raise ValueError("malformed time: %r" % (t,))
        counter = t // 30
        msg = struct.pack(">Q", counter)  # 8-byte big-endian
        mac = hmac.new(key, msg, hashlib.sha1).digest()  # RFC 2104 HMAC, SHA-1
        offset = mac[19] & 0x0F
        value = struct.unpack(">I", mac[offset:offset + 4])[0] & 0x7FFFFFFF
        codes.append("%06d" % (value % 1000000))
        counters.append(counter)
    return {"codes": codes, "counters": counters}


# ---------- cert-chain ----------

ROOT_N = 3233
E = 17


def _digest(tbs, m):
    return sum(ord(c) for c in tbs) % m


def _parse_cert(piece):
    w = _words(piece)
    if len(w) != 5:
        return None
    subject, issuer, ca, n, sig = w
    if not re.fullmatch(r"[a-z]{1,8}", subject) or not re.fullmatch(r"[a-z]{1,8}", issuer):
        return None
    if ca not in ("0", "1"):
        return None
    if not _is_digits(n) or not (2 <= int(n) <= 9999):
        return None
    if not _is_digits(sig) or int(sig) > 9999:
        return None
    n_val = int(n)
    tbs = "%s|%s|%s|%d" % (subject, issuer, ca, n_val)
    return {"subject": subject, "issuer": issuer, "ca": int(ca), "n": n_val,
            "sig": int(sig), "tbs": tbs}


def cert_chain(inp):
    pieces = _items(inp["chain"])
    if not pieces:
        return {"valid": False, "failed_at": None, "reason": "empty"}
    certs = []
    for i, piece in enumerate(pieces):
        cert = _parse_cert(piece)
        if cert is None:
            return {"valid": False, "failed_at": i, "reason": "malformed"}
        certs.append(cert)

    def fail(i, why):
        return {"valid": False, "failed_at": i, "reason": why}

    last = len(certs) - 1
    for i, c in enumerate(certs):
        if i < last:
            nxt = certs[i + 1]
            if c["issuer"] != nxt["subject"]:
                return fail(i, "name")
            if nxt["ca"] != 1:
                return fail(i, "not-ca")
            signer_n = nxt["n"]
        else:
            if not (c["subject"] == "root" and c["n"] == ROOT_N and c["issuer"] == c["subject"]):
                return fail(i, "untrusted")
            signer_n = c["n"]
        if pow(c["sig"], E, signer_n) != _digest(c["tbs"], signer_n):
            return fail(i, "signature")
    return {"valid": True, "failed_at": None, "reason": None}


# ---------- sql-injection-parse ----------

SQL_KEYWORDS = {"SELECT", "FROM", "WHERE", "OR"}
_ASCII_ALPHA = set("abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ_")
_ASCII_WORD = _ASCII_ALPHA | set("0123456789")


def _lex(q):
    """Return (tokens, None) or (None, error). Tokens are (kind, value)."""
    toks = []
    i, n = 0, len(q)
    while i < n:
        ch = q[i]
        if ch == " ":
            i += 1
        elif ch == "'":
            j = q.find("'", i + 1)  # no escape: the next quote always ends the string
            if j < 0:
                return None, "unterminated string"
            toks.append(("STR", q[i + 1:j]))
            i = j + 1
        elif ch == "=":
            toks.append(("OP", "="))
            i += 1
        elif ch in _ASCII_ALPHA:
            j = i
            while j < n and q[j] in _ASCII_WORD:
                j += 1
            word = q[i:j]
            toks.append(("KW" if word in SQL_KEYWORDS else "ID", word))
            i = j
        else:
            return None, "unexpected character"
    return toks, None


class _ParseError(Exception):
    pass


def _parse(toks):
    pos = [0]

    def peek():
        return toks[pos[0]] if pos[0] < len(toks) else None

    def take(kind, value=None):
        tok = peek()
        if tok is None:
            raise _ParseError("unexpected end")
        if tok[0] != kind or (value is not None and tok[1] != value):
            raise _ParseError("unexpected token")
        pos[0] += 1
        return tok

    def operand():
        tok = peek()
        if tok is None:
            raise _ParseError("unexpected end")
        if tok[0] == "ID":
            pos[0] += 1
            return tok[1]
        if tok[0] == "STR":
            pos[0] += 1
            return "'" + tok[1] + "'"
        raise _ParseError("unexpected token")

    def cond():
        left = operand()
        take("OP", "=")
        right = operand()
        return ["=", left, right]

    take("KW", "SELECT")
    take("ID")
    take("KW", "FROM")
    take("ID")
    take("KW", "WHERE")
    conds = [cond()]
    while peek() is not None and peek()[0] == "KW" and peek()[1] == "OR":
        pos[0] += 1
        conds.append(cond())
    if pos[0] != len(toks):
        raise _ParseError("unexpected token")
    return conds[0] if len(conds) == 1 else ["OR"] + conds


def sql_injection_parse(inp):
    text = inp["text"]
    query = "SELECT id FROM users WHERE name = '" + text + "'"
    toks, lex_err = _lex(query)
    if lex_err is not None:
        concat = {"query": query, "tokens": None, "tree": None, "error": lex_err}
    else:
        try:
            tree = _parse(toks)
            concat = {"query": query, "tokens": len(toks), "tree": tree, "error": None}
        except _ParseError as exc:
            concat = {"query": query, "tokens": len(toks), "tree": None, "error": str(exc)}
    return {"concat": concat,
            "param": {"tree": ["=", "name", "?"], "bound": text}}


# ---------- risk-matrix ----------

def _band(score):
    if 1 <= score <= 4:
        return "Low"
    if 5 <= score <= 9:
        return "Medium"
    if 10 <= score <= 15:
        return "High"
    if 16 <= score <= 25:
        return "Critical"
    raise ValueError("score outside the bands: %d" % score)


def risk_matrix(inp):
    risks = []
    for piece in _items(inp["risks"]):
        w = _words(piece)
        if len(w) != 3:
            raise ValueError("malformed risk: " + piece)
        name, lik, imp = w
        for v in (lik, imp):
            if not _is_digits(v) or not (1 <= int(v) <= 5):
                raise ValueError("malformed number: " + v)
        risks.append((name, int(lik) * int(imp)))
    scores = [s for _, s in risks]
    bands = [_band(s) for s in scores]
    order = sorted(range(len(risks)), key=lambda i: (-risks[i][1], risks[i][0], i))
    ranked = [risks[i][0] for i in order]
    return {"scores": scores, "bands": bands, "ranked": ranked}


# ---------- password-entropy ----------

def _pool(pw):
    classes = set()
    for c in pw:
        if "a" <= c <= "z":
            classes.add("lower")
        elif "A" <= c <= "Z":
            classes.add("upper")
        elif "0" <= c <= "9":
            classes.add("digit")
        else:
            classes.add("symbol")
    size = {"lower": 26, "upper": 26, "digit": 10, "symbol": 32}
    return sum(size[k] for k in classes)


def _round2(x):
    # Math.round(x * 100) / 100 for positive x: round half up
    return math.floor(x * 100 + 0.5) / 100


def password_entropy(inp):
    out = []
    for pw in [w for w in inp["passwords"].split(" ") if w]:
        pool = _pool(pw)
        bits = len(pw) * math.log2(pool)
        guess_bits = bits - 1
        if bits < 28:
            rating = "weak"
        elif bits < 60:
            rating = "fair"
        else:
            rating = "strong"
        out.append({"pool": pool, "bits": _round2(bits), "guessBits": _round2(guess_bits),
                    "rating": rating})
    return out


# ---------- log-timeline ----------

def log_timeline(inp):
    recs = []
    for piece in _items(inp["logs"]):
        w = _words(piece)
        if len(w) != 3:
            raise ValueError("malformed log line: " + piece)
        clock, event, actor = w
        m = re.fullmatch(r"([0-9]{2}):([0-9]{2})", clock)
        if not m or int(m.group(1)) > 23 or int(m.group(2)) > 59:
            raise ValueError("malformed time: " + clock)
        if not re.fullmatch(r"[a-z][a-z-]*", event):
            raise ValueError("malformed event: " + event)
        minutes = int(m.group(1)) * 60 + int(m.group(2))
        recs.append((minutes, clock, event, actor))

    recs.sort(key=lambda r: r[0])  # Python's sort is stable: equal minutes keep input order
    timeline = ["%s %s %s" % (clock, event, actor) for _, clock, event, actor in recs]

    fails = {}
    for minutes, _, event, actor in recs:
        if event == "login-fail":
            fails.setdefault(actor, []).append(minutes)

    alerts = []
    for actor in fails:
        f = fails[actor]
        for i in range(len(f) - 2):
            if f[i + 2] - f[i] <= 5:  # three failures within five minutes, inclusive
                alerts.append(actor)
                break
    alerts.sort()
    return {"timeline": timeline, "alerts": alerts}


# ---------- rate-limit-lockout ----------

def rate_limit_lockout(inp):
    failures = 0
    lock_until = None
    lock_len = 1
    outcomes, locks = [], []
    for piece in _items(inp["attempts"]):
        w = _words(piece)
        if len(w) != 2 or not _is_digits(w[0]):
            raise ValueError("malformed attempt: " + piece)
        t = int(w[0])
        result = w[1]
        if lock_until is not None and t < lock_until:
            outcomes.append("locked")
            continue
        if result == "ok":
            outcomes.append("ok")
            failures = 0
            lock_len = 1
            continue
        outcomes.append("wrong")
        failures += 1
        if failures == 3:
            lock_until = t + lock_len
            locks.append(lock_len)
            lock_len *= 2
            failures = 0
    return {"outcomes": outcomes, "locks": locks}


REF = {
    "firewall-rules": firewall,
    "rbac-check": rbac,
    "bell-lapadula": bell_lapadula,
    "totp": totp,
    "cert-chain": cert_chain,
    "sql-injection-parse": sql_injection_parse,
    "risk-matrix": risk_matrix,
    "password-entropy": password_entropy,
    "log-timeline": log_timeline,
    "rate-limit-lockout": rate_limit_lockout,
}

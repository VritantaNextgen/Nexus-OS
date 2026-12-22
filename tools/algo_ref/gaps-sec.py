"""Independent references for site/algos/gaps-sec.js.

Written from docs/algo_specs/gaps-sec.md only. Every REF[id] takes the parsed input dict
and returns the expected result. Malformed input raises ValueError.
"""
import json
import math
import re
import struct
from fractions import Fraction


def _csv(text, sep=","):
    """Split on sep, trim spaces, drop empty pieces."""
    out = []
    for piece in text.split(sep):
        p = piece.strip(" ")
        if p:
            out.append(p)
    return out


def _words(piece):
    return [w for w in piece.split(" ") if w]


def _is_printable_ascii(s):
    return all(32 <= ord(c) <= 126 for c in s)


def _alnum(ch):
    return re.fullmatch(r"[A-Za-z0-9]", ch) is not None


# ---------- tls-handshake ----------

TLS_PREF = ["x25519", "secp256r1"]  # server preference order; client lists in this order too


def tls_handshake(inp):
    client, server, cert = inp["client"], inp["server"], inp["cert"]
    if client not in ("x25519", "secp256r1", "both") or server not in ("x25519", "secp256r1", "both", "none") \
            or cert not in ("valid", "invalid"):
        raise ValueError("bad tls input")
    sent = list(TLS_PREF) if client == "both" else [client]  # key shares sent
    srv = [] if server == "none" else (list(TLS_PREF) if server == "both" else [server])

    hello = "ClientHello (key_share: %s)" % ", ".join(sent)
    matched = [g for g in TLS_PREF if g in sent and g in srv]
    if matched:
        group = matched[0]
        messages = [hello]
        round_trips = 1
    else:
        cands = [g for g in TLS_PREF if g in srv]  # client listed both groups
        if not cands:
            return {"messages": [hello, "alert: handshake_failure (from server)"], "round_trips": 1,
                    "group": None, "outcome": "failed", "alert": "handshake_failure"}
        group = cands[0]
        messages = [hello,
                    "HelloRetryRequest (selects %s)" % group,
                    "ClientHello #2 (key_share: %s)" % group]
        round_trips = 2

    messages += ["ServerHello (%s)" % group, "EncryptedExtensions", "Certificate",
                 "CertificateVerify", "Finished (server)"]
    if cert == "invalid":
        messages.append("alert: bad_certificate (from client)")
        return {"messages": messages, "round_trips": round_trips, "group": group,
                "outcome": "failed", "alert": "bad_certificate"}
    messages.append("Finished (client)")
    return {"messages": messages, "round_trips": round_trips, "group": group,
            "outcome": "complete", "alert": None}


# ---------- stride-threat-model ----------

STRIDE_BY_TYPE = {
    "entity": set("SR"),
    "process": set("STRIDE"),
    "store": set("TRID"),
    "flow": set("TID"),
}
STRIDE_LETTERS = "STRIDE"
NAME_RE = re.compile(r"[A-Za-z0-9][A-Za-z0-9 ]*")


def stride(inp):
    text = inp["elements"]
    if text.strip(" ") == "":
        return []
    out = []
    for piece in text.split(","):
        parts = piece.split(":")
        if len(parts) != 2:
            raise ValueError("malformed element: " + piece)
        name = parts[0].strip(" ")
        etype = parts[1].strip(" ")
        if not NAME_RE.fullmatch(name) or len(name) > 20:
            raise ValueError("malformed name: " + name)
        if etype not in STRIDE_BY_TYPE:
            raise ValueError("malformed type: " + etype)
        threats = "".join(letter for letter in STRIDE_LETTERS if letter in STRIDE_BY_TYPE[etype])
        out.append({"name": name, "type": etype, "threats": threats})
    return out


# ---------- xss-output-encoding ----------

HTML_BODY = {"&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#x27;"}
URL_UNRESERVED = set("-._~")


def _xss_encode(ch, context):
    if context == "html-body":
        return HTML_BODY.get(ch, ch)
    if context == "html-attr":
        return ch if _alnum(ch) else "&#x%02X;" % ord(ch)
    if context == "js-string":
        return ch if _alnum(ch) else "\\x%02X" % ord(ch)
    if context == "url":
        return ch if (_alnum(ch) or ch in URL_UNRESERVED) else "%%%02X" % ord(ch)
    raise ValueError("unknown context: " + context)


def xss(inp):
    text, context = inp["text"], inp["context"]
    if not _is_printable_ascii(text) or len(text) > 40:
        raise ValueError("text must be printable ASCII, up to 40 characters")
    pieces = [_xss_encode(ch, context) for ch in text]
    replaced = sum(1 for ch, p in zip(text, pieces) if p != ch)
    return {"encoded": "".join(pieces), "replaced": replaced}


# ---------- block-cipher-modes ----------

def block_cipher_modes(inp):
    mode, key, iv, text = inp["mode"], inp["key"], inp["iv"], inp["text"]
    if mode not in ("ecb", "cbc", "ctr") or not (0 <= key <= 255) or not (0 <= iv <= 255):
        raise ValueError("bad cipher input")
    if not _is_printable_ascii(text) or len(text) > 16:
        raise ValueError("text must be printable ASCII, up to 16 characters")

    def E(x):
        return (5 * x + key) % 256

    plain = [ord(c) for c in text]
    cipher = []
    if mode == "ecb":
        for p in plain:
            cipher.append(E(p))
    elif mode == "cbc":
        prev = iv
        for p in plain:
            out = E(p ^ prev)
            cipher.append(out)
            prev = out
    else:  # ctr
        for i, p in enumerate(plain):
            cipher.append(p ^ E((iv + i) % 256))

    repeated = 0
    for i in range(len(cipher)):
        if any(cipher[j] == cipher[i] for j in range(i)):
            repeated += 1
    return {"cipher": cipher, "repeated_blocks": repeated}


# ---------- birthday-collision ----------

def birthday(inp):
    n, k = inp["space"], inp["k"]
    if not (2 <= n <= 1000) or not (0 <= k <= 300):
        raise ValueError("bad birthday input")
    p = Fraction(1)
    for i in range(1, k):  # factors (N - i) / N for i = 1 .. k - 1
        if n - i <= 0:
            p = Fraction(0)  # this factor and all later ones are 0
            break
        p *= Fraction(n - i, n)
    prob = 1 - p
    scaled = prob * 10000
    rounded_half_up = math.floor(scaled + Fraction(1, 2))  # exact integer count of 1e-4 units
    return rounded_half_up / 10000


# ---------- jwt-verify ----------

def _reject_constant(name):
    raise ValueError("not strict JSON: " + name)


def _json_object(text):
    try:
        value = json.loads(text, parse_constant=_reject_constant)
    except ValueError:
        return None
    return value if isinstance(value, dict) else None


def _code_units(s):
    b = s.encode("utf-16-le")
    return sum(struct.unpack("<%dH" % (len(b) // 2), b))


def _toy_mac(secret, signing_input):
    return "%03x" % ((_code_units(secret) + _code_units(signing_input)) % 4096)


def jwt_verify(inp):
    token, secret, aud, now = inp["token"], inp["secret"], inp["aud"], inp["now"]

    def bad(reason):
        return {"valid": False, "reason": reason}

    parts = token.split(".")
    if len(parts) != 3:
        return bad("malformed")
    header_s, payload_s, signature = parts

    header = _json_object(header_s)
    payload = _json_object(payload_s)
    if header is None or payload is None:
        return bad("malformed")
    if "exp" in payload:
        exp = payload["exp"]
        if isinstance(exp, bool) or not isinstance(exp, (int, float)):
            return bad("malformed")

    alg = header.get("alg")
    if alg != "TOY":
        return bad("alg-none" if alg == "none" else "unsupported-alg")

    if signature != _toy_mac(secret, header_s + "." + payload_s):
        return bad("bad-signature")

    if "exp" in payload and now >= payload["exp"]:
        return bad("expired")

    if "aud" not in payload:
        return bad("wrong-audience")
    claim = payload["aud"]
    if isinstance(claim, list):
        ok = any(isinstance(x, str) and x == aud for x in claim)
    else:
        ok = isinstance(claim, str) and claim == aud
    if not ok:
        return bad("wrong-audience")
    return {"valid": True, "reason": "ok"}


# ---------- session-lifecycle ----------

def session_lifecycle(inp):
    idle, absolute = inp["idle"], inp["absolute"]
    if not (1 <= idle <= 120) or not (1 <= absolute <= 1440):
        raise ValueError("bad timeout")
    events = []
    for piece in _csv(inp["events"]):
        w = _words(piece)
        if len(w) != 2 or not re.fullmatch(r"[0-9]+", w[0]) or w[1] not in ("login", "use", "check"):
            raise ValueError("malformed event: " + piece)
        events.append((int(w[0]), w[1]))
    for a, b in zip(events, events[1:]):
        if b[0] < a[0]:
            raise ValueError("times decrease")

    accepted = []
    sess = None  # dict: start, last, ended, end_at
    for idx, (t, kind) in enumerate(events):
        if sess is not None and not sess["ended"]:
            expiry = min(sess["last"] + idle, sess["start"] + absolute)
            if t >= expiry:
                sess["ended"] = True
                sess["end_at"] = expiry
        if kind == "login":
            sess = {"start": t, "last": t, "ended": False, "end_at": None}
            accepted.append(idx)
        elif sess is None or sess["ended"]:
            pass  # use or check with no live session: rejected
        else:
            accepted.append(idx)
            if kind == "use":
                sess["last"] = t
    ended_at = sess["end_at"] if (sess is not None and sess["ended"]) else None
    return {"accepted": accepted, "ended_at": ended_at}


# ---------- idor-ownership-check ----------

OBJ_ID_RE = re.compile(r"[A-Za-z0-9]{1,8}")
USER_RE = re.compile(r"[a-z]{1,12}")


def idor(inp):
    mode = inp["mode"]
    if mode not in ("owner", "none"):
        raise ValueError("bad mode")
    owners = {}
    for piece in _csv(inp["owners"]):
        obj, eq, user = piece.partition("=")
        obj, user = obj.strip(" "), user.strip(" ")
        if not eq or not OBJ_ID_RE.fullmatch(obj) or not USER_RE.fullmatch(user):
            raise ValueError("malformed owner: " + piece)
        if obj not in owners:  # the spec says each id appears once
            owners[obj] = user
    decisions, foreign = [], 0
    for piece in _csv(inp["requests"]):
        w = _words(piece)
        if len(w) != 3 or not USER_RE.fullmatch(w[0]) or w[1] not in ("GET", "PUT", "DELETE") \
                or not OBJ_ID_RE.fullmatch(w[2]):
            raise ValueError("malformed request: " + piece)
        user, _method, obj = w
        if obj not in owners:
            allowed = False
        elif mode == "owner":
            allowed = owners[obj] == user
        else:
            allowed = True
        decisions.append("allow" if allowed else "deny")
        if allowed and owners[obj] != user:
            foreign += 1
    return {"decisions": decisions, "foreign_allowed": foreign}


# ---------- csrf-token-check ----------

CSRF_TOKEN_RE = re.compile(r"[A-Za-z0-9]{1,16}|-")


def csrf(inp):
    session, mode = inp["session"], inp["mode"]
    if not re.fullmatch(r"[A-Za-z0-9]{1,16}", session) or mode not in ("check", "none"):
        raise ValueError("bad csrf input")
    decisions, forged = [], 0
    for piece in _csv(inp["requests"]):
        w = _words(piece)
        if len(w) != 2 or w[0] not in ("GET", "POST", "PUT", "DELETE") or not CSRF_TOKEN_RE.fullmatch(w[1]):
            raise ValueError("malformed request: " + piece)
        method, token = w
        if method == "GET":
            allowed = True  # safe method: always allowed, token ignored
        elif mode == "check":
            allowed = token == session  # "-" never equals a session token
        else:
            allowed = True
        decisions.append("allow" if allowed else "deny")
        if allowed and method != "GET" and token != session:
            forged += 1
    return {"decisions": decisions, "forged_allowed": forged}


REF = {
    "tls-handshake": tls_handshake,
    "stride-threat-model": stride,
    "xss-output-encoding": xss,
    "block-cipher-modes": block_cipher_modes,
    "birthday-collision": birthday,
    "jwt-verify": jwt_verify,
    "session-lifecycle": session_lifecycle,
    "idor-ownership-check": idor,
    "csrf-token-check": csrf,
}

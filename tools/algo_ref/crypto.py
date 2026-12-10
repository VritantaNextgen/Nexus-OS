"""Independent references for site/algos/crypto.js (written from docs/algo_specs/crypto.md alone).

Results are unique for every algorithm in this group, so each entry is a REF.
Standard-library hashing and HMAC are used where the spec names them. AES, the
classical ciphers, Feistel, Merkle and the RSA/DH arithmetic are written here.
"""
import hashlib
import hmac as _hmac
from math import gcd


# ---------- helpers ----------

def _is_prime(n):
    if n < 2:
        return False
    i = 2
    while i * i <= n:
        if n % i == 0:
            return False
        i += 1
    return True


def _ascii_upper(s):
    return "".join(chr(ord(c) - 32) if "a" <= c <= "z" else c for c in s)


def _bytes_or_none(text):
    """Each character is one byte (code 0..255); None if any code is larger."""
    out = []
    for c in text:
        o = ord(c)
        if o > 255:
            return None
        out.append(o)
    return bytes(out)


def _clean(text):
    return "".join(c for c in _ascii_upper(text) if "A" <= c <= "Z")


def _shift_letters(text, amount):
    """Move each A-Z letter by amount (mod 26); copy everything else. Input already upper-case."""
    out = []
    for c in text:
        if "A" <= c <= "Z":
            out.append(chr((ord(c) - 65 + amount) % 26 + 65))
        else:
            out.append(c)
    return "".join(out)


def _hex(bs):
    return "".join("%02x" % b for b in bs)


# ---------- caesar ----------

def caesar(inp):
    text, shift = inp["text"], inp["shift"]
    up = _ascii_upper(text)
    cipher = _shift_letters(up, shift)
    tries = [_shift_letters(cipher, -k) for k in range(26)]
    return {"cipher": cipher, "tries": tries}


# ---------- vigenere ----------

def vigenere(inp):
    P = _clean(inp["text"])
    K = _clean(inp["key"])
    if not K:
        return None
    shifts = [ord(K[i % len(K)]) - 65 for i in range(len(P))]
    cipher = "".join(chr((ord(P[i]) - 65 + shifts[i]) % 26 + 65) for i in range(len(P)))
    return {"cipher": cipher, "shifts": shifts}


# ---------- frequency-analysis ----------

def frequency_analysis(inp):
    cipher = inp["cipher"]
    counts = [0] * 26
    for c in _ascii_upper(cipher):
        if "A" <= c <= "Z":
            counts[ord(c) - 65] += 1
    if sum(counts) == 0:
        top, shift, plain = None, None, ""
    else:
        best = max(counts)
        # first letter in alphabetical order with the highest count
        top_idx = counts.index(best)
        top = chr(65 + top_idx)
        shift = (top_idx - 4) % 26
        plain = _shift_letters(_ascii_upper(cipher), -shift)
    return {"counts": counts, "top": top, "shift": shift, "plain": plain}


# ---------- xor-otp ----------

def xor_otp(inp):
    text, key = inp["text"], inp["key"]
    if key == "":
        return None
    tb = _bytes_or_none(text)
    kb = _bytes_or_none(key)
    if tb is None or kb is None:
        return None
    bs = [tb[i] ^ kb[i % len(kb)] for i in range(len(tb))]
    back_bytes = [bs[i] ^ kb[i % len(kb)] for i in range(len(bs))]
    back = "".join(chr(b) for b in back_bytes)
    return {"hex": _hex(bs), "bytes": bs, "back": back}


# ---------- columnar-transposition ----------

def columnar(inp):
    P = _clean(inp["text"])
    K = _clean(inp["key"])
    k = len(K)
    if k == 0:
        return None
    rows = -(-len(P) // k) if P else 0
    padded = P + "X" * (rows * k - len(P))
    grid = [padded[r * k:(r + 1) * k] for r in range(rows)]
    order = sorted(range(k), key=lambda c: (K[c], c))
    cipher = "".join("".join(grid[r][c] for r in range(rows)) for c in order)
    return {"cipher": cipher, "order": order}


# ---------- modexp ----------

def modexp(inp):
    base, exp, mod = inp["base"], inp["exp"], inp["mod"]
    b = base % mod
    r = 1 % mod
    e = exp
    bases = []
    while e > 0:
        if e % 2 == 1:
            r = (r * b) % mod
        bases.append(b)
        b = (b * b) % mod
        e //= 2
    return {"value": r, "bases": bases}


# ---------- rsa ----------

def rsa(inp):
    p, q, e_in, msg = inp["p"], inp["q"], inp["e"], inp["msg"]
    if not (_is_prime(p) and _is_prime(q)) or p == q:
        return None
    n = p * q
    phi = (p - 1) * (q - 1)
    if msg >= n:
        return None
    if e_in == 0:
        e = None
        for cand in (3, 5, 17, 257, 65537):
            if 1 < cand < phi and gcd(cand, phi) == 1:
                e = cand
                break
        if e is None:
            return None
    else:
        if not (1 < e_in < phi and gcd(e_in, phi) == 1):
            return None
        e = e_in
    d = pow(e, -1, phi)
    cipher = pow(msg, e, n)
    decrypted = pow(cipher, d, n)
    signature = pow(msg, d, n)
    verified = pow(signature, e, n) == msg
    return {"n": n, "phi": phi, "e": e, "d": d, "cipher": cipher,
            "decrypted": decrypted, "signature": signature, "verified": bool(verified)}


# ---------- diffie-hellman ----------

def diffie_hellman(inp):
    p, g, a, b = inp["p"], inp["g"], inp["a"], inp["b"]
    if not _is_prime(p):
        return None
    if not (2 <= g <= p - 1):
        return None
    if not (1 <= a <= p - 2) or not (1 <= b <= p - 2):
        return None
    A = pow(g, a, p)
    B = pow(g, b, p)
    key = pow(B, a, p)  # Alice's computation
    key_bob = pow(A, b, p)
    assert key == key_bob
    return {"alice": A, "bob": B, "key": key}


# ---------- feistel ----------

def _feistel_F(x, K):
    return (x * x + K) % 16


def feistel(inp):
    block, key, rounds = inp["block"], inp["key"], inp["rounds"]
    L, R = block // 16, block % 16
    after = []
    for i in range(1, rounds + 1):
        Ki = (key + i) % 16
        L, R = R, L ^ _feistel_F(R, Ki)
        after.append([L, R])
    cipher = 16 * L + R
    # decrypt from the cipher's (L, R)
    dL, dR = L, R
    for i in range(rounds, 0, -1):
        Ki = (key + i) % 16
        f = _feistel_F(dL, Ki)
        dL, dR = dR ^ f, dL
    back = 16 * dL + dR
    return {"cipher": cipher, "back": back, "after": after}


# ---------- aes-round (own FIPS-197 implementation) ----------

def _gmul(a, b):
    p = 0
    for _ in range(8):
        if b & 1:
            p ^= a
        hi = a & 0x80
        a = (a << 1) & 0xFF
        if hi:
            a ^= 0x1B
        b >>= 1
    return p


def _ginv(x):
    if x == 0:
        return 0
    # x^254 is the inverse in GF(2^8)
    r = 1
    base = x
    e = 254
    while e:
        if e & 1:
            r = _gmul(r, base)
        base = _gmul(base, base)
        e >>= 1
    return r


def _rotl8(b, n):
    return ((b << n) | (b >> (8 - n))) & 0xFF


def _make_sbox():
    s = []
    for x in range(256):
        b = _ginv(x)
        v = b ^ _rotl8(b, 1) ^ _rotl8(b, 2) ^ _rotl8(b, 3) ^ _rotl8(b, 4) ^ 0x63
        s.append(v)
    return s


SBOX = _make_sbox()
RCON = [0x01, 0x02, 0x04, 0x08, 0x10, 0x20, 0x40, 0x80, 0x1B, 0x36]


def _expand_key(key16):
    w = [list(key16[4 * i:4 * i + 4]) for i in range(4)]
    for i in range(4, 44):
        t = list(w[i - 1])
        if i % 4 == 0:
            t = [t[1], t[2], t[3], t[0]]          # RotWord
            t = [SBOX[x] for x in t]               # SubWord
            t[0] ^= RCON[i // 4 - 1]
        w.append([w[i - 4][j] ^ t[j] for j in range(4)])
    rks = []
    for r in range(11):
        flat = []
        for k in range(4):
            flat += w[4 * r + k]
        rks.append(flat)
    return rks


def _xt(x):
    x <<= 1
    if x & 0x100:
        x ^= 0x11B
    return x & 0xFF


def _mix_column(a):
    t = a[0] ^ a[1] ^ a[2] ^ a[3]
    return [
        a[0] ^ t ^ _xt(a[0] ^ a[1]),
        a[1] ^ t ^ _xt(a[1] ^ a[2]),
        a[2] ^ t ^ _xt(a[2] ^ a[3]),
        a[3] ^ t ^ _xt(a[3] ^ a[0]),
    ]


def _aes128_encrypt(key16, pt16):
    rks = _expand_key(key16)
    st = [pt16[i] ^ rks[0][i] for i in range(16)]
    for rnd in range(1, 11):
        st = [SBOX[x] for x in st]
        # ShiftRows: new(r, c) = old(r, (c + r) mod 4); index = r + 4c
        new = [0] * 16
        for r in range(4):
            for c in range(4):
                new[r + 4 * c] = st[r + 4 * ((c + r) % 4)]
        st = new
        if rnd != 10:
            out = []
            for c in range(4):
                out += _mix_column(st[4 * c:4 * c + 4])
            st = out
        st = [st[i] ^ rks[rnd][i] for i in range(16)]
    return st


def _is_hex32(s):
    if len(s) != 32:
        return False
    return all(ch in "0123456789abcdefABCDEF" for ch in s)


def aes_round(inp):
    key, pt = inp["key"], inp["plaintext"]
    if not (_is_hex32(key) and _is_hex32(pt)):
        return None
    kb = bytes.fromhex(key)
    pb = bytes.fromhex(pt)
    ct = _aes128_encrypt(list(kb), list(pb))
    return {"ciphertext": _hex(ct)}


# ---------- sha256 ----------

def sha256(inp):
    data = _bytes_or_none(inp["text"])
    if data is None:
        return None
    return hashlib.sha256(data).hexdigest()


# ---------- hmac ----------

def hmac_sha256(inp):
    key = _bytes_or_none(inp["key"])
    msg = _bytes_or_none(inp["message"])
    if key is None or msg is None:
        return None
    k0 = key
    if len(k0) > 64:
        k0 = hashlib.sha256(k0).digest()
    k0 = k0 + bytes(64 - len(k0))
    inner_digest = hashlib.sha256(bytes(b ^ 0x36 for b in k0) + msg).digest()
    tag_digest = hashlib.sha256(bytes(b ^ 0x5C for b in k0) + inner_digest).digest()
    # cross-check with the hmac module
    assert tag_digest == _hmac.new(key, msg, hashlib.sha256).digest()
    return {"inner": inner_digest.hex(), "tag": tag_digest.hex()}


# ---------- merkle-tree ----------

def merkle_tree(inp):
    raw = inp["leaves"]
    if _bytes_or_none(raw) is None:
        return None
    items = [piece.strip(" ") for piece in raw.split(",")]
    items = [it for it in items if it != ""]
    n = len(items)
    idx = inp["index"]
    if n == 0 or idx < 0 or idx >= n:
        return None
    level = [hashlib.sha256(it.encode("latin-1")).digest() for it in items]
    levels = [level]
    while len(level) > 1:
        if len(level) % 2 == 1:
            level = level + [level[-1]]
            levels[-1] = level
        nxt = [hashlib.sha256(level[i] + level[i + 1]).digest() for i in range(0, len(level), 2)]
        levels.append(nxt)
        level = nxt
    root = level[0]
    proof = []
    pos = idx
    for lv in levels[:-1]:
        sib = pos ^ 1
        side = "R" if pos % 2 == 0 else "L"
        proof.append([lv[sib].hex(), side])
        pos //= 2
    # verify by rebuilding the root from the leaf and the proof
    cur = hashlib.sha256(items[idx].encode("latin-1")).digest()
    for sib_hex, side in proof:
        sib = bytes.fromhex(sib_hex)
        cur = hashlib.sha256(sib + cur if side == "L" else cur + sib).digest()
    verified = cur == root
    return {"root": root.hex(), "proof": proof, "verified": verified}


# ---------- base64 ----------

_B64 = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/"


def base64_enc(inp):
    bs = _bytes_or_none(inp["text"])
    if bs is None:
        return None
    enc = []
    vals = []
    for i in range(0, len(bs), 3):
        grp = list(bs[i:i + 3])
        n = len(grp)
        b0 = grp[0]
        b1 = grp[1] if n > 1 else 0
        b2 = grp[2] if n > 2 else 0
        v = [b0 >> 2, ((b0 & 3) << 4) | (b1 >> 4), ((b1 & 15) << 2) | (b2 >> 6), b2 & 63]
        letters = n + 1  # 1 byte -> 2 letters, 2 bytes -> 3, 3 bytes -> 4
        for j in range(letters):
            enc.append(_B64[v[j]])
            vals.append(v[j])
        enc.append("=" * (4 - letters))
    encoded = "".join(enc)
    assert encoded == __import__("base64").b64encode(bytes(bs)).decode("ascii")
    return {"encoded": encoded, "values": vals}


# ---------- password-hashing (PBKDF2-HMAC-SHA-256, one block) ----------

def password_hashing(inp):
    pw = _bytes_or_none(inp["password"])
    salt = _bytes_or_none(inp["salt"])
    it = inp["iterations"]
    if pw is None or salt is None:
        return None
    u = _hmac.new(pw, salt + b"\x00\x00\x00\x01", hashlib.sha256).digest()
    t = bytearray(u)
    us = [u.hex()]
    for _ in range(2, it + 1):
        u = _hmac.new(pw, u, hashlib.sha256).digest()
        us.append(u.hex())
        for k in range(32):
            t[k] ^= u[k]
    key = bytes(t).hex()
    assert key == hashlib.pbkdf2_hmac("sha256", pw, salt, it, 32).hex()
    return {"key": key, "us": us}


REF = {
    "caesar": caesar,
    "vigenere": vigenere,
    "frequency-analysis": frequency_analysis,
    "xor-otp": xor_otp,
    "columnar-transposition": columnar,
    "modexp": modexp,
    "rsa": rsa,
    "diffie-hellman": diffie_hellman,
    "feistel": feistel,
    "aes-round": aes_round,
    "sha256": sha256,
    "merkle-tree": merkle_tree,
    "hmac": hmac_sha256,
    "base64": base64_enc,
    "password-hashing": password_hashing,
}

"""Independent references for the math-geometry group.

Written from docs/algo_specs/math-geometry.md and docs/algo_catalogue.json only.
Each reference uses a different method from the usual textbook loop where practical:
math.gcd, pow(a, -1, m), trial division, math.comb, a seed-driven xorshift32 generator,
brute-force convex hull by point-in-hull tests, orientation tests, a crossing-count rule,
a direct polynomial sum, bin().count, and an explicit neighbour count.
"""
import math
from functools import cmp_to_key

M32 = (1 << 32) - 1


class XorShift32:
    """Spec: xorshift32 with shifts 13, 17, 5. Raw output is the 32-bit state after the three steps."""

    def __init__(self, seed):
        x = seed % (1 << 32)
        self.x = x if x != 0 else 1

    def raw(self):
        x = self.x
        x ^= (x << 13) & M32
        x ^= x >> 17
        x ^= (x << 5) & M32
        self.x = x
        return x


def _is_prime_td(n):
    """Trial division. Independent of the Miller-Rabin test and of the sieve."""
    if n < 2:
        return False
    d = 2
    while d * d <= n:
        if n % d == 0:
            return False
        d += 1
    return True


# ---------------------------------------------------------------- gcd-euclid
def gcd_ref(inp):
    return math.gcd(inp["a"], inp["b"])


# ---------------------------------------------------------- extended-euclid
def _ext_recipe(a, m):
    """The spec's recipe, returned as (g, x, y)."""
    old_r, r = a, m
    old_s, s = 1, 0
    old_t, t = 0, 1
    while r != 0:
        q = old_r // r
        old_r, r = r, old_r - q * r
        old_s, s = s, old_s - q * s
        old_t, t = t, old_t - q * t
    return old_r, old_s, old_t


def ext_check(inp, res):
    a, m = inp["a"], inp["m"]
    if not isinstance(res, dict):
        return "result is not a JSON object"
    for key in ("gcd", "x", "y", "inverse"):
        if key not in res:
            return f"missing key {key}"
    g = math.gcd(a, m)
    if res["gcd"] != g:
        return f"gcd {res['gcd']} != {g}"
    x, y = res["x"], res["y"]
    if a * x + m * y != g:
        return f"a*x + m*y = {a * x + m * y}, expected {g}"
    rg, rx, ry = _ext_recipe(a, m)
    if (rg, rx, ry) != (g, x, y):
        return f"x,y = ({x},{y}) differ from the spec recipe ({rx},{ry})"
    if g == 1:
        want = pow(a, -1, m)  # Python 3.8+; gives 0 when m = 1
        if res["inverse"] != want:
            return f"inverse {res['inverse']} != {want}"
    else:
        if res["inverse"] is not None:
            return "inverse must be null when gcd != 1"
    return True


# ------------------------------------------------------------------- sieve
def sieve_ref(inp):
    n = inp["n"]
    return [k for k in range(2, n + 1) if _is_prime_td(k)]


# ------------------------------------------------------------ miller-rabin
def _mr(n):
    """Spec conventions 1 to 5. Returns (prime, witness). Modular powers use pow()."""
    if n < 8:
        return n in (2, 3, 5, 7), None
    for p in (2, 3, 5, 7):
        if n % p == 0:
            return False, None
    d, s = n - 1, 0
    while d % 2 == 0:
        d //= 2
        s += 1
    for a in (2, 3, 5, 7):
        x = pow(a, d, n)
        if x == 1 or x == n - 1:
            continue
        passed = False
        for _ in range(s - 1):
            x = x * x % n
            if x == n - 1:
                passed = True
                break
        if not passed:
            return False, a
    return True, None


def miller_ref(inp):
    n = inp["n"]
    prime_td = _is_prime_td(n)
    mr_prime, witness = _mr(n)
    if mr_prime != prime_td:
        raise ValueError(f"Miller-Rabin disagrees with trial division at n={n}")
    return {"prime": prime_td, "witness": witness}


# ------------------------------------------------------ prime-factorization
def factor_ref(inp):
    """Smallest-prime-factor sieve. A different method from the spec's trial-division loop."""
    n = inp["n"]
    if n == 1:
        return []
    spf = [0] * (n + 1)
    for i in range(2, n + 1):
        if spf[i] == 0:
            for j in range(i, n + 1, i):
                if spf[j] == 0:
                    spf[j] = i
    out = []
    m = n
    while m > 1:
        p = spf[m]
        out.append(p)
        m //= p
    return out


# ------------------------------------------------------------- pascal-triangle
def pascal_ref(inp):
    return math.comb(inp["n"], inp["k"])  # 0 when k > n


# ---------------------------------------------------------------- fisher-yates
def fisher_ref(inp):
    arr = list(inp["arr"])
    n = len(arr)
    if n <= 1:
        return arr
    gen = XorShift32(inp["seed"])
    for i in range(n - 1, 0, -1):
        x = gen.raw()
        j = (x * (i + 1)) >> 32
        arr[i], arr[j] = arr[j], arr[i]
    return arr


# ------------------------------------------------------------ reservoir-sampling
def reservoir_ref(inp):
    arr = inp["arr"]
    n = len(arr)
    m = min(inp["k"], n)
    slots = list(arr[:m])
    gen = XorShift32(inp["seed"])
    for i in range(m, n):
        x = gen.raw()
        j = (x * (i + 1)) >> 32
        if j < m:
            slots[j] = arr[i]
    return slots


# ------------------------------------------------------------------ convex-hull
def _cross(o, a, b):
    return (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0])


def _in_hull(p, pts):
    """Is p in the closed convex hull of pts? Uses points, segments and non-degenerate triangles."""
    for a in pts:
        if a == p:
            return True
    for i in range(len(pts)):
        for j in range(i + 1, len(pts)):
            a, b = pts[i], pts[j]
            if _cross(a, b, p) == 0 and min(a[0], b[0]) <= p[0] <= max(a[0], b[0]) \
                    and min(a[1], b[1]) <= p[1] <= max(a[1], b[1]):
                return True
    for i in range(len(pts)):
        for j in range(i + 1, len(pts)):
            for k in range(j + 1, len(pts)):
                a, b, c = pts[i], pts[j], pts[k]
                if _cross(a, b, c) == 0:
                    continue  # degenerate triangle: covered by the segment test
                s1 = _cross(a, b, p)
                s2 = _cross(b, c, p)
                s3 = _cross(c, a, p)
                if (s1 >= 0 and s2 >= 0 and s3 >= 0) or (s1 <= 0 and s2 <= 0 and s3 <= 0):
                    return True
    return False


def hull_ref(inp):
    flat = inp["pts"]
    pairs = [(flat[i], flat[i + 1]) for i in range(0, len(flat) - 1, 2)]
    pts = sorted(set(pairs))
    if not pts:
        return []
    if len(pts) == 1:
        return [list(pts[0])]
    # A corner is a point that is not in the hull of the other points.
    corners = []
    for p in pts:
        others = [q for q in pts if q != p]
        if not _in_hull(p, others):
            corners.append(p)
    corners.sort()
    start = corners[0]
    rest = corners[1:]

    def ccw(u, v):
        c = _cross(start, u, v)
        return -1 if c > 0 else (1 if c < 0 else 0)

    rest.sort(key=cmp_to_key(ccw))
    return [list(start)] + [list(p) for p in rest]


# ---------------------------------------------------------- segment-intersection
def _orient(p, q, r):
    return (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0])


def _in_box(p, a, b):
    return min(a[0], b[0]) <= p[0] <= max(a[0], b[0]) and min(a[1], b[1]) <= p[1] <= max(a[1], b[1])


def seg_ref(inp):
    v = inp["pts"]
    A = (v[0], v[1])
    B = (v[2], v[3])
    C = (v[4], v[5])
    D = (v[6], v[7])
    o1 = _orient(A, B, C)
    o2 = _orient(A, B, D)
    o3 = _orient(C, D, A)
    o4 = _orient(C, D, B)
    crossing = (o1 * o2 < 0) and (o3 * o4 < 0)
    touching = (o1 == 0 and _in_box(C, A, B)) or (o2 == 0 and _in_box(D, A, B)) \
        or (o3 == 0 and _in_box(A, C, D)) or (o4 == 0 and _in_box(B, C, D))
    return {"intersects": bool(crossing or touching)}


# ------------------------------------------------------------- point-in-polygon
def pip_ref(inp):
    v = inp["poly"]
    n = len(v) // 2
    corners = [(v[2 * i], v[2 * i + 1]) for i in range(n)]
    px, py = inp["px"], inp["py"]
    c = 0
    for i in range(n):
        A = corners[i]
        B = corners[(i + 1) % n]
        if (A[1] > py) == (B[1] > py):
            continue
        den = B[1] - A[1]
        t = (A[0] - px) * den + (py - A[1]) * (B[0] - A[0])
        if t * den > 0:
            c += 1
    return {"inside": c % 2 == 1, "crossings": c}


# ------------------------------------------------------------------ newton-sqrt
def newton_ref(inp):
    n = inp["n"]
    if n == 0:
        return {"root": 0, "steps": 0}
    x = float(n)
    k = 0
    while True:
        q = n / x
        nxt = (x + q) / 2
        k += 1
        if abs(nxt - x) < 0.000000001:
            x = nxt
            break
        x = nxt
        if k >= 100:
            break
    r = math.floor(x * 100 + 0.5) / 100
    return {"root": r, "steps": k}


# ----------------------------------------------------------------------- horner
def horner_ref(inp):
    coef = inp["coef"]
    x = inp["x"]
    n = len(coef)
    return sum(c * x ** (n - 1 - i) for i, c in enumerate(coef))


# -------------------------------------------------------------------- bit-count
def bits_ref(inp):
    return bin(inp["n"]).count("1")


# ----------------------------------------------------------------- game-of-life
_PATTERNS = {
    "blinker": [(2, 3), (3, 3), (4, 3)],
    "block": [(3, 3), (4, 3), (3, 4), (4, 4)],
    "glider": [(1, 0), (2, 1), (0, 2), (1, 2), (2, 2)],
}


def life_ref(inp):
    alive = set(_PATTERNS[inp["pattern"]])
    for _ in range(inp["gens"]):
        nxt = set()
        for y in range(8):
            for x in range(8):
                cnt = 0
                for dy in (-1, 0, 1):
                    for dx in (-1, 0, 1):
                        if dx == 0 and dy == 0:
                            continue
                        nx, ny = x + dx, y + dy
                        if 0 <= nx < 8 and 0 <= ny < 8 and (nx, ny) in alive:
                            cnt += 1
                if (x, y) in alive:
                    if cnt in (2, 3):
                        nxt.add((x, y))
                elif cnt == 3:
                    nxt.add((x, y))
        alive = nxt
    return sorted(y * 8 + x for x, y in alive)


REF = {
    "gcd-euclid": gcd_ref,
    "sieve": sieve_ref,
    "miller-rabin": miller_ref,
    "prime-factorization": factor_ref,
    "pascal-triangle": pascal_ref,
    "fisher-yates": fisher_ref,
    "reservoir-sampling": reservoir_ref,
    "convex-hull": hull_ref,
    "segment-intersection": seg_ref,
    "point-in-polygon": pip_ref,
    "newton-sqrt": newton_ref,
    "horner": horner_ref,
    "bit-count": bits_ref,
    "game-of-life": life_ref,
}

CHECK = {
    "extended-euclid": ext_check,
}

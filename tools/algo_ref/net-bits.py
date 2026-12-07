"""Independent references for the net-bits group (site/algos/net-bits.js).

Written from docs/algo_specs/net-bits.md and docs/algo_catalogue.json only.
Methods are chosen to differ from the obvious spec procedure where practical:
  - subnets and summaries use the standard library ipaddress module;
  - CRC uses integer polynomial long division over GF(2);
  - Hamming decodes by brute force over all 128 seven-bit words;
  - bit stuffing uses run-length grouping instead of a running counter;
  - one's complement checksum folds carries after a plain integer sum;
  - IPv6 compression uses ipaddress's RFC 5952 output.
"""
import ipaddress
import itertools


def subnet_calc(inp):
    net = ipaddress.IPv4Network(inp["addr"], strict=False)
    return {
        "network": f"{net.network_address}/{net.prefixlen}",
        "mask": str(net.netmask),
        "broadcast": str(net.broadcast_address),
        "first": str(net.network_address + 1),
        "last": str(net.broadcast_address - 1),
        "hosts": net.num_addresses - 2,
    }


def vlsm(inp):
    base = ipaddress.IPv4Network(inp["base"], strict=False)
    end = int(base.broadcast_address) + 1
    cursor = int(base.network_address)
    out = []
    # sorted() with reverse=True is stable, so equal needs keep input order.
    for n in sorted(inp["needs"], reverse=True):
        size = 1
        while size < n + 2:
            size <<= 1
        if cursor + size > end:
            return None
        prefix = 32 - (size.bit_length() - 1)
        # strict=True asserts that the block is aligned to its own size.
        block = ipaddress.IPv4Network((ipaddress.IPv4Address(cursor), prefix))
        out.append(f"{block.network_address}/{block.prefixlen}")
        cursor += size
    return out


def supernet(inp):
    text = inp["routes"].strip()
    if not text:
        return None
    nets = [ipaddress.IPv4Network(item.strip(), strict=False) for item in text.split(",")]
    first = int(nets[0].network_address)
    # Bits where any network differs from the first one (XOR-based agreement test).
    diff = 0
    for n in nets:
        diff |= int(n.network_address) ^ first
    common = 32 - diff.bit_length()  # 32 when every network is identical
    length = min(min(n.prefixlen for n in nets), common)
    summary = ipaddress.IPv4Network((nets[0].network_address, length), strict=False)
    return f"{summary.network_address}/{length}"


def longest_prefix(inp):
    best, best_len = None, -1
    for entry in inp["table"].split(","):
        entry = entry.strip()
        if not entry:
            continue
        addr_text, hop = entry.split()
        net = ipaddress.IPv4Network(addr_text, strict=False)
        # Strictly greater, so an earlier entry of the same length wins a tie.
        if ipaddress.IPv4Address(inp["addr"]) in net and net.prefixlen > best_len:
            best = {"route": f"{net.network_address}/{net.prefixlen}", "hop": hop}
            best_len = net.prefixlen
    return best


def ipv4_checksum(inp):
    total = sum(int(w, 16) for w in inp["words"].split())
    while total > 0xFFFF:
        total = (total & 0xFFFF) + (total >> 16)
    return f"{0xFFFF - total:04x}"


def crc(inp):
    data, gen = inp["data"], inp["gen"]
    r = len(gen) - 1
    bits = data + "0" * r
    dividend = int(bits, 2) if bits else 0
    g = int(gen, 2)
    rem = dividend
    # Polynomial long division over GF(2): clear each bit at position >= r.
    for i in range(rem.bit_length() - 1, r - 1, -1):
        if (rem >> i) & 1:
            rem ^= g << (i - r)
    assert rem < (1 << r)
    remainder = format(rem, f"0{r}b")
    return {"remainder": remainder, "codeword": data + remainder}


_HAMMING_GROUPS = ((1, 3, 5, 7), (2, 3, 6, 7), (4, 5, 6, 7))  # 1-based positions
_HAMMING_WORDS = [format(n, "07b") for n in range(128)]


def _ham_valid(word):
    b = [None] + [int(c) for c in word]
    return all(sum(b[p] for p in grp) % 2 == 0 for grp in _HAMMING_GROUPS)


def _ham_flip(word, pos):
    i = pos - 1
    return word[:i] + ("1" if word[i] == "0" else "0") + word[i + 1:]


_HAMMING_CODE = {}
for _w in _HAMMING_WORDS:
    if _ham_valid(_w):
        _HAMMING_CODE[(_w[2], _w[4], _w[5], _w[6])] = _w
assert len(_HAMMING_CODE) == 16


def hamming_code(inp):
    sent = _HAMMING_CODE[tuple(inp["data"])]
    flip = inp["flip"]
    received = _ham_flip(sent, flip) if flip > 0 else sent
    if _ham_valid(received):
        syndrome, corrected = 0, received
    else:
        # Brute force: exactly one single-bit flip yields a valid codeword.
        fixes = [j for j in range(1, 8) if _ham_valid(_ham_flip(received, j))]
        assert len(fixes) == 1, fixes
        syndrome = fixes[0]
        corrected = _ham_flip(received, syndrome)
    return {
        "sent": sent,
        "received": received,
        "syndrome": syndrome,
        "corrected": corrected,
        "data": corrected[2] + corrected[4] + corrected[5] + corrected[6],
    }


def parity(inp):
    rows = inp["grid"].split()
    if not rows:
        return {"rowBits": "", "colBits": ""}
    even = inp["scheme"] == "even"

    def parity_bit(ones):
        p = ones % 2  # XOR of the bits equals the count of ones mod 2
        return p if even else 1 - p

    row_bits = "".join(str(parity_bit(row.count("1"))) for row in rows)
    col_bits = "".join(str(parity_bit(col.count("1"))) for col in zip(*rows))
    return {"rowBits": row_bits, "colBits": col_bits}


def bit_stuffing(inp):
    out, inserted = [], 0
    for value, run in itertools.groupby(inp["bits"]):
        length = len(list(run))
        if value == "1":
            # Each block of five ones is followed by an inserted zero.
            out.append("111110" * (length // 5))
            out.append("1" * (length % 5))
            inserted += length // 5
        else:
            out.append("0" * length)
    return {"stuffed": "".join(out), "inserted": inserted}


def byte_stuffing(inp):
    out = []
    for h in inp["bytes"].split():
        v = int(h, 16)
        if v in (0x7E, 0x7D):
            out.extend(["7D", format(v ^ 0x20, "02X")])
        else:
            out.append(format(v, "02X"))
    return " ".join(out)


def line_coding(inp):
    bits = inp["bits"]
    flip = {"H": "L", "L": "H"}
    nrz = "".join("H" if b == "1" else "L" for b in bits)
    manchester = "".join("LH" if b == "1" else "HL" for b in bits)
    level, diff = "H", []
    for b in bits:
        if b == "0":
            level = flip[level]  # a 0 has a transition at the start of the bit
        first = level
        level = flip[level]  # every bit has a transition in the middle
        diff.append(first + level)
    return {"nrz": nrz, "manchester": manchester, "differential": "".join(diff)}


def ipv6_compress(inp):
    addr = ipaddress.IPv6Address(inp["addr"])
    return {"full": addr.exploded, "compressed": addr.compressed}


REF = {
    "subnet-calc": subnet_calc,
    "vlsm": vlsm,
    "supernet": supernet,
    "longest-prefix": longest_prefix,
    "ipv4-checksum": ipv4_checksum,
    "crc": crc,
    "hamming-code": hamming_code,
    "parity": parity,
    "bit-stuffing": bit_stuffing,
    "byte-stuffing": byte_stuffing,
    "line-coding": line_coding,
    "ipv6-compress": ipv6_compress,
}

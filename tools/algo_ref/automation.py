"""Independent references for the automation group (site/algos/automation.js).

Written from docs/algo_specs/automation.md alone. Each reference uses its own parser or loop
rather than the obvious library call wherever the spec allows, so a shared mistake is less likely.
"""
import datetime
import fnmatch
import math
import re
from bisect import bisect_right
from fractions import Fraction


# ---------------------------------------------------------------- regex-nfa

_REGEX_LIT = set("abcdefghijklmnopqrstuvwxyz0123456789")
_REGEX_REPEAT = set("*+?")


def _regex_valid(p):
    """Recursive-descent check of the spec's subset. Returns True only for accepted patterns."""
    n = len(p)

    def parse_alt(pos, depth):
        pos = parse_seq(pos, depth)
        while pos < n and p[pos] == "|":
            pos = parse_seq(pos + 1, depth)
        return pos

    def parse_seq(pos, depth):
        items = 0
        while pos < n and (p[pos] in _REGEX_LIT or p[pos] == "." or p[pos] == "("):
            if p[pos] == "(":
                pos = parse_alt(pos + 1, depth + 1)
                if pos >= n or p[pos] != ")":
                    raise ValueError("unmatched (")
                pos += 1
            else:
                pos += 1
            if pos < n and p[pos] in _REGEX_REPEAT:
                pos += 1
            items += 1
        if items == 0:
            raise ValueError("empty branch or group, or a repeat with nothing to repeat")
        return pos

    if n == 0:
        raise ValueError("empty pattern")
    end = parse_alt(0, 0)
    if end != n:
        raise ValueError("unexpected character at %d" % end)
    return True


def regex_nfa(inp):
    p, text = inp["pattern"], inp["text"]
    _regex_valid(p)
    # states: 2 per letter or dot, 2 per |, *, +, ?
    states = 0
    for ch in p:
        if ch in _REGEX_LIT or ch == ".":
            states += 2
        elif ch in "|*+?":
            states += 2
    return {"match": re.fullmatch(p, text) is not None, "states": states}


# ---------------------------------------------------------------- glob-match

def glob_match(inp):
    pat, text = inp["pattern"], inp["text"]
    m, n = len(pat), len(text)
    dp = [[False] * (n + 1) for _ in range(m + 1)]
    dp[0][0] = True
    for i in range(1, m + 1):
        if pat[i - 1] == "*":
            dp[i][0] = dp[i - 1][0]
    for i in range(1, m + 1):
        for j in range(1, n + 1):
            c = pat[i - 1]
            if c == "*":
                dp[i][j] = dp[i - 1][j] or dp[i][j - 1]
            elif c == "?":
                dp[i][j] = dp[i - 1][j - 1]
            else:
                dp[i][j] = (c == text[j - 1]) and dp[i - 1][j - 1]
    match = dp[m][n]
    if match != fnmatch.fnmatchcase(text, pat):
        raise AssertionError("DP and fnmatchcase disagree")
    true_cells = sum(1 for row in dp for v in row if v)
    return {"match": match, "trueCells": true_cells}


# ---------------------------------------------------------------- cron-next

_CRON_RANGES = [(0, 59), (0, 23), (1, 31), (1, 12), (0, 6)]


def _digits(s):
    if not re.fullmatch(r"[0-9]+", s):
        raise ValueError("not a number: %r" % s)
    return int(s)


def _cron_range_pair(s, lo, hi):
    a, b = s.split("-")
    a, b = _digits(a), _digits(b)
    if not (lo <= a <= b <= hi):
        raise ValueError("range out of bounds")
    return a, b


def _cron_field(field, lo, hi):
    """Return (set of allowed values, wild) for one field, or raise ValueError."""
    if field == "":
        raise ValueError("empty field")
    vals = set()
    for item in field.split(","):
        if item == "":
            raise ValueError("empty list item")
        if "/" in item:
            if item.count("/") != 1:
                raise ValueError("two slashes")
            base, step_s = item.split("/")
            step = _digits(step_s)
            if step < 1:
                raise ValueError("step below 1")
            if base == "*":
                a, b = lo, hi
            elif "-" in base:
                a, b = _cron_range_pair(base, lo, hi)
            else:
                a = _digits(base)
                if not (lo <= a <= hi):
                    raise ValueError("start out of range")
                b = hi
            vals.update(range(a, b + 1, step))
        elif item == "*":
            vals.update(range(lo, hi + 1))
        elif "-" in item:
            a, b = _cron_range_pair(item, lo, hi)
            vals.update(range(a, b + 1))
        else:
            v = _digits(item)
            if not (lo <= v <= hi):
                raise ValueError("value out of range")
            vals.add(v)
    return vals, field == "*"


def cron_next(inp):
    fields = inp["expr"].split(" ")
    if len(fields) != 5 or any(f == "" for f in fields):
        raise ValueError("need exactly five fields")
    sets, wilds = [], []
    for f, (lo, hi) in zip(fields, _CRON_RANGES):
        s, w = _cron_field(f, lo, hi)
        sets.append(s)
        wilds.append(w)
    minutes_set, hours_set, dom_set, month_set, dow_set = sets
    dom_wild, dow_wild = wilds[2], wilds[4]

    fm = inp["from"]
    if not re.fullmatch(r"\d{4}-\d{2}-\d{2} \d{2}:\d{2}", fm):
        raise ValueError("bad from")
    y, mo, d = int(fm[0:4]), int(fm[5:7]), int(fm[8:10])
    hh, mi = int(fm[11:13]), int(fm[14:16])
    start = datetime.date(y, mo, d)  # raises on an impossible date
    if hh > 23 or mi > 59:
        raise ValueError("bad time")
    from_min = hh * 60 + mi
    # count is an integer per the spec; a numeric string is still that integer (the comparison
    # below must not silently fail to stop early)
    count = int(inp["count"]) if isinstance(inp["count"], str) and inp["count"].isdigit() else inp["count"]
    if not isinstance(count, int) or not 1 <= count <= 8:
        raise ValueError("count must be an integer from 1 to 8")

    runs = []
    for k in range(366 * 5):
        day = start + datetime.timedelta(days=k)
        if day.month not in month_set:
            continue
        dom_ok = day.day in dom_set
        dow = (day.weekday() + 1) % 7  # Python Monday=0 -> cron Sunday=0
        dow_ok = dow in dow_set
        if dom_wild and dow_wild:
            day_ok = True
        elif dom_wild:
            day_ok = dow_ok
        elif dow_wild:
            day_ok = dom_ok
        else:
            day_ok = dom_ok or dow_ok
        if not day_ok:
            continue
        # brute-force minute stepping through the day
        for minute_of_day in range(24 * 60):
            h, m = divmod(minute_of_day, 60)
            if h not in hours_set or m not in minutes_set:
                continue
            if k == 0 and minute_of_day <= from_min:
                continue
            runs.append("%04d-%02d-%02d %02d:%02d" % (day.year, day.month, day.day, h, m))
            if len(runs) == count:
                return runs
    return runs


# ---------------------------------------------------------------- csv-parse

def csv_parse(inp):
    text = inp["csv"].replace("\\n", "\n")
    START, UNQUOTED, QUOTED, QUOTE_SEEN = range(4)
    state = START
    records = []
    rec = []
    field = []
    for ch in text:
        if state == START:
            if ch == '"':
                state = QUOTED
            elif ch == ",":
                rec.append("")  # empty field ended by a comma
            elif ch == "\n":
                rec.append("")  # pending empty field, then the record ends
                records.append(rec)
                rec = []
            else:
                field.append(ch)
                state = UNQUOTED
        elif state == UNQUOTED:
            if ch == ",":
                rec.append("".join(field))
                field = []
                state = START
            elif ch == "\n":
                rec.append("".join(field))
                records.append(rec)
                rec, field = [], []
                state = START
            elif ch == '"':
                raise ValueError("quote inside an unquoted field")
            else:
                field.append(ch)
        elif state == QUOTED:
            if ch == '"':
                state = QUOTE_SEEN
            else:
                field.append(ch)
        else:  # QUOTE_SEEN
            if ch == '"':
                field.append('"')
                state = QUOTED
            elif ch == ",":
                rec.append("".join(field))
                field = []
                state = START
            elif ch == "\n":
                rec.append("".join(field))
                records.append(rec)
                rec, field = [], []
                state = START
            else:
                raise ValueError("character after closing quote")
    if state == QUOTED:
        raise ValueError("text ends inside quotes")
    if state == START:
        if rec:  # pending empty field after a trailing comma
            rec.append("")
            records.append(rec)
    else:
        rec.append("".join(field))
        records.append(rec)
    return records


# ---------------------------------------------------------------- group-by-aggregate

def group_by_aggregate(inp):
    data, op = inp["data"], inp["op"]
    groups = {}
    if data.strip() != "":
        for token in data.split(","):
            parts = token.split()
            if len(parts) != 2:
                raise ValueError("record must be key and value")
            key, val = parts[0], int(parts[1])
            groups.setdefault(key, []).append(val)
    out = []
    for key in sorted(groups):
        vals = groups[key]
        if op == "count":
            v = len(vals)
        elif op == "sum":
            v = sum(vals)
        elif op == "min":
            v = min(vals)
        elif op == "max":
            v = max(vals)
        elif op == "avg":
            x = Fraction(sum(vals), len(vals))
            # round half up to two decimals, with exact fractions
            scaled = math.floor(x * 100 + Fraction(1, 2))
            v = scaled / 100
        else:
            raise ValueError("unknown op")
        out.append([key, v])
    return out


# ---------------------------------------------------------------- vlookup

def _vlookup_rows(table):
    rows = []
    if table.strip() == "":
        return rows
    for token in table.split(","):
        parts = token.split()
        if len(parts) != 2:
            raise ValueError("row must be key and value")
        rows.append((int(parts[0]), parts[1]))
    return rows


def vlookup(inp):
    rows = _vlookup_rows(inp["table"])
    key, mode = inp["key"], inp["mode"]
    n = len(rows)
    if mode == "exact":
        probes = []
        for i in range(n):
            probes.append(i)
            if rows[i][0] == key:
                return {"value": rows[i][1], "probes": probes}
        return {"value": None, "probes": probes}
    if mode != "approx":
        raise ValueError("unknown mode")
    keys = [r[0] for r in rows]
    if any(keys[i] > keys[i + 1] for i in range(n - 1)):
        raise ValueError("approx needs non-decreasing keys")
    # the probe trace, by explicit binary search
    low, high, best = 0, n - 1, -1
    probes = []
    while low <= high:
        mid = (low + high) // 2
        probes.append(mid)
        if keys[mid] <= key:
            best = mid
            low = mid + 1
        else:
            high = mid - 1
    # cross-check the answer against bisect
    idx = bisect_right(keys, key) - 1
    if idx != best:
        raise AssertionError("bisect and binary search disagree")
    value = None if best == -1 else rows[best][1]
    return {"value": value, "probes": probes}


# ---------------------------------------------------------------- rle

def rle(inp):
    text = inp["text"]
    out = []
    for ch in text:
        if out and out[-1][0] == ch:
            out[-1][1] += 1
        else:
            out.append([ch, 1])
    return out


# ---------------------------------------------------------------- lzw

def lzw(inp):
    text = inp["text"]
    table = {chr(ord("A") + i): i for i in range(26)}
    nxt = 26
    w = ""
    codes = []
    entries = []
    for c in text:
        if (w + c) in table:
            w = w + c
        else:
            codes.append(table[w])
            table[w + c] = nxt
            entries.append([w + c, nxt])
            nxt += 1
            w = c
    if w != "":
        codes.append(table[w])
    return {"codes": codes, "entries": entries}


# ---------------------------------------------------------------- git-bisect

def git_bisect(inp):
    names = [s for s in re.split(r"[ ,]+", inp["commits"].strip()) if s != ""]
    first_bad = inp["firstBad"]
    n = len(names)
    if n < 2 or len(set(names)) != n or first_bad not in names or names.index(first_bad) == 0:
        raise ValueError("outside the contract")
    fb = names.index(first_bad)
    good, bad = 0, n - 1
    tested = []
    while bad - good > 1:
        mid = good + (bad - good) // 2
        tested.append(names[mid])
        if mid >= fb:  # oracle: bad from index fb onward
            bad = mid
        else:
            good = mid
    culprit = names[bad]
    if culprit != first_bad:
        raise AssertionError("bisect ended on the wrong commit")
    return {"culprit": culprit, "tested": tested}


REF = {
    "regex-nfa": regex_nfa,
    "glob-match": glob_match,
    "cron-next": cron_next,
    "csv-parse": csv_parse,
    "group-by-aggregate": group_by_aggregate,
    "vlookup": vlookup,
    "rle": rle,
    "lzw": lzw,
    "git-bisect": git_bisect,
}

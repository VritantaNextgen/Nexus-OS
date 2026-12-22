# Automation algorithms: spec (group `automation`)

This spec is the contract for the validator's reference. Every rule that can change a result is written here. Do not assume a convention that is not written down.

## Global conventions (apply to every algorithm)

- Indices are 0-based unless a section says otherwise.
- Results are JSON: integers, strings, booleans, arrays, objects, or `null`.
- Text inputs are given exactly as typed in the Lab (a plain string). Where a section says "a line break is written as `\n`", the two characters backslash and `n` are the only special sequence; the Lab replaces them before parsing.
- An input that breaks a stated precondition makes the Lab throw an error. Such inputs never produce a result, and the generator never produces them, so they are outside this contract.
- Random inputs (`gen`) use the ranges given in each section. Presets and tests may use any value inside the input bounds.
- Rounding: only the `group-by-aggregate` section rounds, and it says how.

---

## regex-nfa

**Input:**
- `pattern`: text, 1 to 24 characters. The pattern language is the subset below.
- `text`: text, 0 to 12 characters. The generator uses the letters `a`, `b`, `c` only. Tests and presets use letters and digits.

**Subset (the only syntax accepted):**
- Literals: the lowercase letters `a`–`z` and the digits `0`–`9`. Each matches itself.
- `.`: matches any single character.
- Groups: `( ... )`. A group with nothing inside is an error.
- Alternation: `X|Y`. An empty side (`a|`, `|a`, `a||b`) is an error.
- Repeats: `X*` (zero or more), `X+` (one or more), `X?` (zero or one). A repeat applies to one letter, one dot or one group. A repeat sign that follows another repeat sign is an error (`a**`, `a*+`, `a?+`, `a++`).
- Anything else is an error: an empty pattern, unmatched `(` or `)`, `*`, `+` or `?` at the start of a pattern or after `(` or `|`, and every other character.
- Precedence: a repeat binds tightest, then concatenation (writing pieces one after another), then `|`.

**Result:** `{ "match": boolean, "states": integer }`.
- `match` is true when the whole text matches the whole pattern (a full match, not a search inside the text).
- `states` is the number of NFA states built for the pattern (see the counting rule below).

**Conventions:**
- Validator agreement: for patterns in this subset, `re.fullmatch(pattern, text)` in Python gives the same `match` as this spec. The subset has no classes, escapes, anchors or possessive forms, so the same string means the same thing. Texts from `gen` contain no line breaks, so the difference in what `.` does with a line break never arises.
- Thompson construction. Each piece gets a start state and an accept state:
  - Letter or dot `c`: two new states `s`, `t`, with an arrow `s -c-> t`. (+2 states)
  - Concatenation `X Y`: an empty arrow from the accept of `X` to the start of `Y`. Start is the start of `X`; accept is the accept of `Y`. (+0 states)
  - Alternation `X|Y`: two new states `s`, `t`; empty arrows `s -> start(X)`, `s -> start(Y)`, `accept(X) -> t`, `accept(Y) -> t`. (+2 states)
  - Star `X*`: two new states `s`, `t`; empty arrows `s -> start(X)`, `s -> t`, `accept(X) -> start(X)`, `accept(X) -> t`. (+2 states)
  - Plus `X+`: two new states `s`, `t`; empty arrows `s -> start(X)`, `accept(X) -> start(X)`, `accept(X) -> t`. (+2 states)
  - Question `X?`: two new states `s`, `t`; empty arrows `s -> start(X)`, `s -> t`, `accept(X) -> t`. (+2 states)
  - Group `( X )`: the NFA of `X`. (+0 states)
- Concatenation and alternation are built left to right. `a|b|c` is `(a|b)|c`, and `abc` is `(ab)c`. The state count does not depend on this grouping.
- State count: `states` = 2 × (number of letters and dots) + 2 × (number of `|`, `*`, `+`, `?` signs). Numbering: states are numbered 0, 1, 2, ... in the order they are created by the construction above (the left piece is built before the right piece, and an operator's new states come after its operands' states).
- Simulation:
  1. `active` = empty-arrow closure of `{start}`, where the closure of a set is every state reachable from it by empty arrows, including the set itself.
  2. For each character `ch` of the text, in order: `next` = every state reached by an arrow whose label is `ch` or `.` from a state in `active`; `active` = closure(`next`). If `next` is empty, the text cannot match; stop.
  3. `match` = the accept state is in `active` after the last character. For an empty text, that is the closure of `{start}`.
- The result does not depend on the order in which states are visited, because only the final active set matters.

**Worked example:** `pattern = "ab|c"`, `text = "ab"`.
- Letters: `a` = states 0→1, `b` = 2→3, `c` = 4→5. Concatenation adds the empty arrow `1 -> 2`. Alternation adds states 6 (start) and 7 (accept), with `6 -> 0`, `6 -> 4`, `3 -> 7`, `5 -> 7`.
- States: 8 (3 letters × 2 + 1 alternation × 2). Result: `{"match": true, "states": 8}`.
- Trace: closure of {6} = {6, 0, 4} → read `a`: state 0 leads to 1, so next = {1} → closure {1, 2} → read `b`: state 2 leads to 3, so next = {3} → closure {3, 7} → accept 7 is active → match.

**Tests (hand-checked):**
- `ab|c` with `ab` gives `{match: true, states: 8}`.
- `a*` with `` gives `{match: true, states: 4}`.
- `a+` with `` gives `{match: false, states: 4}`.
- `a(b|c)*d` with `abcbd` gives `{match: true, states: 12}`.
- `a.c` with `ac` gives `{match: false, states: 6}`.
- `x?` with `` gives `{match: true, states: 4}`.

**Generator:** 1 to 4 pieces. Each piece is an atom followed by an optional repeat sign. The atom is a letter from `abc` (55%), `.` (15%), or `(x|y)` with `x` and `y` from `abc` (30%). The repeat is `*` (20%), `+` (15%), `?` (10%), or none (55%). Text: 0 to 6 letters from `abc`.

---

## glob-match

**Input:**
- `pattern`: text, 0 to 12 characters. Allowed characters: letters, digits, `*` and `?`. The generator uses `a`, `b`, `c`, `*`, `?`, length 0 to 6.
- `text`: text, 0 to 12 characters. The generator uses `a`, `b`, `c`, length 0 to 6. Tests and presets use letters only.

**Result:** `{ "match": boolean, "trueCells": integer }`.
- `match`: the whole text matches the whole pattern.
- `trueCells`: the number of cells that are true in the full table `dp` (see below), counting all `(m + 1) × (n + 1)` cells, where `m = len(pattern)` and `n = len(text)`.

**Conventions:**
- `*` matches any sequence of characters, including none. `?` matches exactly one character. Any other pattern character matches itself. Matching is case-sensitive and the whole text must be used.
- Validator agreement: `fnmatch.fnmatchcase(text, pattern)` gives the same `match` for this alphabet (no brackets appear).
- Table definition: `dp[i][j]` is true when `pattern[0..i)` matches `text[0..j)`.
  - `dp[0][0] = true`. `dp[0][j] = false` for `j > 0`.
  - For `i >= 1`, `j = 0`: `dp[i][0] = dp[i-1][0]` if `pattern[i-1]` is `*`, else `false`.
  - For `i >= 1`, `j >= 1`:
    - if `pattern[i-1]` is `*`: `dp[i][j] = dp[i-1][j] or dp[i][j-1]`;
    - if `pattern[i-1]` is `?`: `dp[i][j] = dp[i-1][j-1]`;
    - otherwise: `dp[i][j] = (pattern[i-1] == text[j-1]) and dp[i-1][j-1]`.
- `match = dp[m][n]`.

**Worked example:** `pattern = "a*b"`, `text = "aab"`.

| pattern \ text | ε | a | a | b |
|---|---|---|---|---|
| ε | T | F | F | F |
| a | F | T | F | F |
| * | F | T | T | T |
| b | F | F | F | T |

- True cells: 1 + 1 + 3 + 1 = 6. Result: `{"match": true, "trueCells": 6}`.

**Tests (hand-checked):**
- `a*b` with `aab`: `{match: true, trueCells: 6}`.
- `?` with ``: `{match: false, trueCells: 1}`.
- `` with ``: `{match: true, trueCells: 1}`.
- `*` with `abc`: `{match: true, trueCells: 5}`.
- `a?c` with `abc`: `{match: true, trueCells: 4}`.
- `a` with `a`: `{match: true, trueCells: 2}`.

---

## cron-next

**Input:**
- `expr`: text, up to 40 characters: exactly five fields separated by spaces. Field order: minute, hour, day of month, month, day of week.
- `from`: text, exactly `YYYY-MM-DD HH:MM` (UTC), for example `2026-12-07 08:00`. Must be a real date and time.
- `count`: a whole number from 1 to 8. It is passed as a JSON number (`3`), not as text (`"3"`), in the reference, the tests and the random inputs. The Lab's text box holds the digits, and the engine converts them to a number before `run` is called.

The generator builds `expr` from these choices, one per field:
- minute: `*`, `*/15`, `0`, `5,35`, `10-20`, `0-30/10`, `*/5`;
- hour: `*`, `9-17`, `0`, `6,18`, `*/6`, `8-10`;
- day of month: `*` (twice as likely), `1`, `15`, `*/10`;
- month: `*` (twice as likely), `1-6`, `12`;
- day of week: `*` (twice as likely), `1-5`, `0`, `5`.
Its `from` is a random day in 2026 with a random time, and `count` is 1 to 4.

**Field syntax:** a field is a comma-separated list. Each item is one of:
- `*` (the whole range),
- `n` (one value),
- `a-b` (every value from `a` to `b`, with `a <= b`),
- `*/s` (the whole range in steps of `s`),
- `a-b/s` (from `a` to `b` in steps of `s`),
- `a/s` (from `a` up to the field's largest value in steps of `s`).
A step `s` must be at least 1. Leading zeros are accepted (`05` means 5). Spaces inside a field are not allowed, since the fields are split on spaces. Ranges: minute 0–59; hour 0–23; day of month 1–31; month 1–12; day of week 0–6 with 0 = Sunday and 6 = Saturday (7 is an error). Names such as `MON` are errors.

**Day rule:** a day matches when its month is in the month set and the day fields match:
- A day field is *wild* only when it is exactly `*`. (`*/2` is not wild.)
- If both day fields are wild, every day matches.
- If exactly one is wild, the other field alone decides.
- If neither is wild, the day matches when the day of month is in its set **or** the day of week is in its set (the OR rule).

**Result:** an array of strings, each `YYYY-MM-DD HH:MM` (UTC, zero-padded), in time order, with at most `count` items.

**Conventions:**
- A run is a minute that matches all five fields. The first run is strictly after the `from` minute. The `from` minute itself is never a run.
- Search: start at the day of `from`. Day 0 is that day; day `k` is `k` days later. Scan `k = 0, 1, ..., 366 × 5 − 1` (1,830 days). For each matching day, visit the allowed hours in ascending order and, within each hour, the allowed minutes in ascending order. On day 0, a time is skipped if its minute of the day is less than or equal to the `from` minute of the day. Stop as soon as `count` runs are found.
- If the scan finishes with fewer than `count` runs, return the runs found; if there are none, return `[]`.
- Time zone: UTC only, with no daylight saving. Leap years follow the Gregorian rule.
- A second implementer may step minute by minute, but must give the same list.

**Worked example:** `expr = "0 12 13 * 5"`, `from = "2026-12-07 00:00"`, `count = 3`.
- Both the day of month and the day of week are restricted, so the OR rule applies.
- 2026-12-07 is a Monday, so it does not match. Friday 2026-12-11 matches (day of week 5); 12:00 is the run. Sunday 2026-12-13 matches (day of month 13). Friday 2026-12-18 matches.
- Result: `["2026-12-11 12:00", "2026-12-13 12:00", "2026-12-18 12:00"]`.

**Tests (hand-checked):**
- `0 9 * * 1`, from `2026-12-07 08:00`, count 2: `["2026-12-07 09:00", "2026-12-14 09:00"]`.
- `*/20 * * * *`, from `2026-01-01 00:00`, count 3: `["2026-01-01 00:20", "2026-01-01 00:40", "2026-01-01 01:00"]`.
- `0 12 13 * 5`, from `2026-12-07 00:00`, count 3: the worked example above.
- `0 0 31 2 *`, from `2026-01-01 00:00`, count 2: `[]` (February never has 31 days).
- `0 0 29 2 *`, from `2026-12-07 00:00`, count 1: `["2028-02-29 00:00"]`.
- `0 0 * * 0`, from `2026-12-07 00:00`, count 2: `["2026-12-13 00:00", "2026-12-20 00:00"]`.
- `1-3/2 0 * * *`, from `2026-03-01 00:00`, count 3: `["2026-03-01 00:01", "2026-03-01 00:03", "2026-03-02 00:01"]`.

---

## csv-parse

**Input:**
- `csv`: text, up to 90 characters. The two characters backslash and `n` mean a line break; replace each one with a line break (LF) before parsing. No other backslash sequence occurs.

The generator makes 1 to 3 rows, each with 2 or 3 fields chosen from `a`, `bc`, empty, `"x,y"`, `"p""q"`, and `"m\nn"` (the last one contains a line break inside quotes). Rows are joined with a line break. Every row has at least two fields, so no row is empty.

**Result:** an array of records; each record is an array of strings.

**Conventions (RFC 4180 quoting, with LF as the record end):**
- A field is the text between separators. Fields are separated by commas. A record ends at a line break (LF). The Lab does not use CRLF; a CR is not part of the input.
- A field that starts with a double quote is quoted. It runs to the closing quote, and it may contain commas and line breaks as data. Two double quotes inside a quoted field stand for one double quote.
- An unquoted field may not contain a double quote. Doing so is an error.
- After the closing quote of a quoted field, only a comma, a line break, or the end of text may follow. Anything else is an error. A text that ends inside quotes is an error.
- A comma in the START state ends an empty field. A line break in the START state (an empty line) ends a record that has one empty field, `[""]`.
- End of text: if the state is not START, or the record or field is not empty, end the field and the record. If the text ends with a line break (state START, nothing pending), no extra record is added. An empty text gives `[]`.
- States used: START, UNQUOTED, QUOTED, QUOTE_SEEN. The state changes exactly as the Lab's table describes; Python's `csv` module must not be used for the empty-line rule, because it returns `[]` for an empty line.

**Worked example:** the Lab text `name,note\n"Ann","He said ""hi"""\n`, where each `\n` is the two-character line break.
- Record 1: `name`, `note`. Record 2: the quoted field `Ann`, then the quoted field `He said "hi"` (the three quotes at the end are one doubled quote plus the closing quote). The final line break adds no record.
- Result: `[["name", "note"], ["Ann", "He said \"hi\""]]`.

**Tests (hand-checked):**
- `a,b,c` gives `[["a", "b", "c"]]`.
- `name,note\n"Ann","He said ""hi"""\n` gives `[["name","note"],["Ann","He said \"hi\""]]`.
- `,,\n` gives `[["", "", ""]]` (two commas make three empty fields; the line break ends the record).
- `` (empty) gives `[]`.
- `"a\nb",c` (the `\n` inside quotes is a real line break) gives `[["a\nb", "c"]]`.
- `""` gives `[[""]]`.

---

## group-by-aggregate

**Input:**
- `data`: text, up to 80 characters. Records are separated by commas. Each record is `key value`: the key is one token of letters and digits; the value is an integer from 0 to 99 (1 or 2 digits). Empty text (or only spaces) means no records.
- `op`: one of `sum`, `count`, `min`, `max`, `avg`.

The generator makes 0 to 8 records. Keys are `Ann`, `Bob`, `Cy`, `Dee`; values are integers 0 to 99. `op` is chosen uniformly. Because there are at most 8 records, no group has more than 8 values.

**Result:** an array of `[key, value]` pairs, one per distinct key, sorted by key in ascending order of character code (so `Z` sorts before `a`).
- For each group: `count` = number of records; `sum` = sum of values; `min` and `max` = smallest and largest value; `avg` = `sum / count`, rounded half up to two decimals.
- The value is the statistic named by `op`.

**Conventions:**
- Values are non-negative, so rounding half up and `Math.round(x * 100) / 100` agree. With at most 8 values per group, a half-way case is exactly representable (for example 1/8 = 0.125 becomes 0.13), so the Python reference should use exact fractions with round-half-up.
- A key is case-sensitive: `Ann` and `ann` are different groups.
- Empty input gives `[]`.

**Worked example:** `data = "East 10, West 5, East 7, North 3, West 9"`.
- East: count 2, sum 17, min 7, max 10, avg 8.5. West: count 2, sum 14, min 5, max 9, avg 7. North: count 1, sum 3.
- With `op = "sum"`: `[["East", 17], ["North", 3], ["West", 14]]`.

**Tests (hand-checked):**
- The worked data with `sum`: `[["East", 17], ["North", 3], ["West", 14]]`.
- The same data with `avg`: `[["East", 8.5], ["North", 3], ["West", 7]]`.
- The same data with `count`: `[["East", 2], ["North", 1], ["West", 2]]`.
- `` with `sum`: `[]`.
- `Z 1, a 9, Z 4` with `max`: `[["Z", 4], ["a", 9]]` (`Z` is 90, `a` is 97).
- `Q 1, Q 2, Q 2` with `avg`: `[["Q", 1.67]]` (5/3 = 1.666… rounds to 1.67).

---

## vlookup

**Input:**
- `table`: text, up to 80 characters. Rows are separated by commas. Each row is `key value`: the key is an integer from 0 to 99 (1 or 2 digits); the value is one token of letters and digits. Empty text means no rows.
- `key`: integer, 0 to 99 (the search key).
- `mode`: `exact` or `approx`.

The generator makes 0 to 7 rows whose keys are non-decreasing (duplicates allowed): the first key is 0 to 9, and each later key adds 0 to 7. Values are `ant`, `bee`, `cat`, `dog`, `elk`, `fox`, `gnu`, `hen`. `key` is 0 to 59. `mode` is chosen uniformly. Rows are numbered from 0 in table order.

**Result:** `{ "value": string or null, "probes": [integers] }`.
- `value` is the value of the row that is found, or `null`.
- `probes` lists the row indexes examined, in the order they are examined.

**Conventions:**
- `exact`: scan rows `0, 1, 2, ...`. Stop at the first row whose key equals `key`. `value` is that row's value, and `probes` includes every row examined, including the matching one. If no row matches, `value` is `null` and `probes` lists every row.
- `approx`: the keys must be non-decreasing; otherwise the Lab throws an error (outside this contract). Binary search:
  1. `low = 0`, `high = n − 1`, `best = −1`.
  2. While `low <= high`: `mid = floor((low + high) / 2)`; append `mid` to `probes`; if `key[mid] <= key`, set `best = mid` and `low = mid + 1`; otherwise set `high = mid − 1`.
  3. `value` = the value of row `best`, or `null` if `best = −1`.
- In approximate mode, `best` is the last row whose key is not greater than `key`. With equal keys, that is the last of them. The result is the row with the largest key that is at most `key`.
- An empty table gives `{value: null, probes: []}` in both modes.

**Worked example:** `table = "10 a, 20 b, 30 c, 40 d"`, `key = 25`, `mode = approx`.
- `low = 0`, `high = 3`. `mid = 1`: key 20 ≤ 25, so `best = 1`, `low = 2`. `mid = 2`: key 30 > 25, so `high = 1`. The loop ends.
- Result: `{"value": "b", "probes": [1, 2]}`.

**Tests (hand-checked):**
- `10 apple, 20 pear, 30 plum`, key 20, exact: `{value: "pear", probes: [0, 1]}`.
- The same table, key 25, exact: `{value: null, probes: [0, 1, 2]}`.
- `` (empty), key 5, exact: `{value: null, probes: []}`.
- `10 a, 20 b, 30 c, 40 d`, key 25, approx: `{value: "b", probes: [1, 2]}`.
- The same table, key 5, approx: `{value: null, probes: [1, 0]}`.
- The same table, key 40, approx: `{value: "d", probes: [1, 2, 3]}`.
- `5 x, 5 y, 9 z`, key 5, approx: `{value: "y", probes: [1, 2]}` (the last of the equal keys).
- `` (empty), key 3, approx: `{value: null, probes: []}`.

---

## rle

**Input:**
- `text`: text, up to 24 characters. Characters are compared exactly (case-sensitive; a space is a character). The generator uses `a` and `b` only, length 0 to 12.

**Result:** an array of `[character, count]` pairs, in text order.
- Each pair is one run: the longest block of identical consecutive characters. `count` is an integer of at least 1.
- Concatenating each character repeated `count` times rebuilds the text (the encoding is lossless).

**Conventions:**
- Runs are maximal: the next run always starts with a different character.
- Empty text gives `[]`.

**Worked example:** `text = "AAAABBBCCDAA"` gives `[["A", 4], ["B", 3], ["C", 2], ["D", 1], ["A", 2]]`. The lengths add up to 12.

**Tests (hand-checked):**
- `AAAABBBCCDAA` gives the worked example above.
- `` gives `[]`.
- `x` gives `[["x", 1]]`.
- `aab` gives `[["a", 2], ["b", 1]]`.
- `ABABAB` gives six runs of length 1: `[["A",1],["B",1],["A",1],["B",1],["A",1],["B",1]]`.

---

## lzw

**Input:**
- `text`: text, up to 20 characters, capital letters `A` to `Z` only. Any other character is an error (outside this contract). The generator uses `A` and `B` only, length 0 to 10.

**Initial dictionary and code assignment (fixed):**
- Codes 0 to 25 are the single letters `A` to `Z` (`A` = 0, `B` = 1, ..., `Z` = 25).
- The next free code starts at 26. Each new entry takes the next free code, in the order the entries are created. There is no width limit and no reset.

**Result:** `{ "codes": [integers], "entries": [[string, integer], ...] }`.
- `codes`: the output codes, in output order.
- `entries`: the entries added to the dictionary, in creation order, each as `[phrase, code]`.

**Algorithm:**
1. `w = ""`, `next = 26`.
2. For each character `c` of the text, in order:
   - if `w + c` is in the dictionary, set `w = w + c`;
   - otherwise output `code(w)`, add `w + c` with code `next`, increase `next` by 1, and set `w = c`.
3. At the end, if `w` is not empty, output `code(w)`.

When `w` is empty, `w + c` is a single letter, which is always in the dictionary, so the "otherwise" branch never sees an empty `w`. Each entry added is one longer than the phrase it extends. Entries added = number of "otherwise" steps.

**Worked example:** `text = "ABABABA"`.
- `A` → w = A. `B`: AB is new → output 0 (A), add AB = 26, w = B. `A`: BA is new → output 1 (B), add BA = 27, w = A. `B`: AB is in the dictionary → w = AB. `A`: ABA is new → output 26 (AB), add ABA = 28, w = A. `B`: AB in → w = AB. `A`: ABA is in → w = ABA. End: output 28.
- Result: `{"codes": [0, 1, 26, 28], "entries": [["AB", 26], ["BA", 27], ["ABA", 28]]}`.

**Tests (hand-checked):**
- `ABABABA`: the worked example above.
- `` gives `{codes: [], entries: []}`.
- `A` gives `{codes: [0], entries: []}`.
- `AA`: w = A; `AA` is new → output 0, add AA = 26, w = A; end → output 0. Result `{codes: [0, 0], entries: [["AA", 26]]}`.
- `AAAA`: output 0 (AA = 26 added), `AA` read, then `AAA` is new → output 26 (AAA = 27 added), w = A; end → output 0. Result `{codes: [0, 26, 0], entries: [["AA", 26], ["AAA", 27]]}`.
- `BA`: output 1 (BA = 26 added), w = A; end → output 0. Result `{codes: [1, 0], entries: [["BA", 26]]}`.

---

## git-bisect

**Input:**
- `commits`: text, up to 60 characters. Commit names are separated by spaces or commas, oldest first. Each name is letters and digits. Names must be different. At least two names are needed.
- `firstBad`: text, the name of the first bad commit. It must be one of the names and must not be the first (oldest) one.

The generator makes 2 to 9 commits named `c1`, `c2`, ... in order, and picks `firstBad` uniformly from the names at index 1 to n − 1.

**The oracle:** a commit at index `i` is bad when `i >= index(firstBad)`, and good otherwise. The history is therefore good, then bad, along one line. The Lab does not check any other rule.

**Algorithm (the midpoint rule):**
1. `good = 0` (the oldest commit, known good); `bad = n − 1` (the newest, known bad).
2. While `bad − good > 1`:
   - `mid = good + floor((bad − good) / 2)`, and test commit `mid`; append its name to `tested`;
   - if commit `mid` is good, set `good = mid`; otherwise set `bad = mid`.
3. The culprit is the commit at index `bad`.

The candidates are the commits after `good` up to and including `bad`. The midpoint is computed as an index offset from `good`, rounding down. This is the rule the Lab uses. It is the usual halving rule for a single line of history. Real git can choose a different midpoint on branched history; this spec does not claim to reproduce that.

**Result:** `{ "culprit": string, "tested": [strings] }`.
- `culprit`: the first bad commit's name.
- `tested`: names of the commits tested, in the order they were tested.

**Conventions:**
- With two commits (no candidates between), no test is made: `tested = []`.
- Errors (outside this contract): fewer than two commits, repeated names, `firstBad` not in the list, or `firstBad` equal to the oldest commit.

**Worked example:** `commits = "v1 a2 b3 c4 d5 e6 f7 g8"`, `firstBad = "d5"`. Indexes: v1 0, a2 1, b3 2, c4 3, d5 4, e6 5, f7 6, g8 7.
- good 0, bad 7: mid = 3, `c4` is good (3 < 4), so good = 3.
- good 3, bad 7: mid = 5, `e6` is bad, so bad = 5.
- good 3, bad 5: mid = 4, `d5` is bad, so bad = 4.
- bad − good = 1: stop. Culprit is `d5`.
- Result: `{"culprit": "d5", "tested": ["c4", "e6", "d5"]}`.

**Tests (hand-checked):**
- The worked example above.
- `v1 a2 b3 c4 d5 e6 f7 g8` with `g8`: mid 3 (`c4`, good), mid 5 (`e6`, good), mid 6 (`f7`, good); culprit `g8`. Result `{culprit: "g8", tested: ["c4", "e6", "f7"]}`.
- The same commits with `a2`: mid 3 (`c4`, bad, bad = 3), mid 1 (`a2`, bad, bad = 1); culprit `a2`. Result `{culprit: "a2", tested: ["c4", "a2"]}`.
- `x y` with `y`: no test; `{culprit: "y", tested: []}`.
- `p q r s` with `r`: mid 1 (`q`, good, good = 1), mid 2 (`r`, bad, bad = 2); culprit `r`. Result `{culprit: "r", tested: ["q", "r"]}`.

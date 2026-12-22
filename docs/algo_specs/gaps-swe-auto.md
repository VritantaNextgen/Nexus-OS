# Algorithm Lab spec: gaps-swe-auto group

This file is the contract for `site/algos/gaps-swe-auto.js`. A second implementer must be able to produce the same result from this text alone.

## Shared rules

### Whole numbers
- A **whole number** is an optional leading `-` followed by digits (`0`, `7`, `-3` are whole numbers; `+3` is not).
- Inputs of type `int` are whole numbers inside the bounds stated for that input.
- Results are JSON. Use `null` for "no answer". Lists keep the order stated in each section.
- Rounding: `percent` and `rate` are rounded to 2 decimals as `round(x × 100) / 100` (half up, as JavaScript `Math.round`).
- A **text** input is taken exactly as typed. Spaces count as characters.

---

## boundary-value-analysis

**Input:**
- `ranges`: choice, `"1"` (one range) or `"2"` (two ranges). Default `"1"`.
- `min1`, `max1`: whole numbers, -500 to 500. The first range is [min1, max1].
- `min2`, `max2`: whole numbers, -500 to 500. The second range is [min2, max2]. Used only when `ranges` is `"2"`; ignored otherwise (but still parsed).

**Result:** an array of case objects, in order. Each case is `{ "range", "label", "value", "expected" }`:
- `range`: 1 or 2.
- `label`: one of `min-1`, `min`, `min+1`, `nominal`, `max-1`, `max`, `max+1`.
- `value`: the test value.
- `expected`: `true` when the value is accepted (min ≤ value ≤ max), `false` when it is rejected.

**Conventions:**
- Each used range gives exactly seven cases, always in this label order: `min-1`, `min`, `min+1`, `nominal`, `max-1`, `max`, `max+1`. All seven are listed even when two values are equal (for example a one-value range).
- `nominal` = floor((min + max) / 2), rounded toward minus infinity (so −5 and −2 give −4).
- If any used range has min > max, the answer is `null`. The check is done for range 1 first, then range 2 (only when used).
- Variant: seven-value (robust) boundary analysis, with the nominal value included.

**Worked example:** `ranges` = `"1"`, `min1` = 1, `max1` = 10.
- nominal = floor(11 / 2) = 5.
- Result: `[{range 1, min-1, 0, false}, {1, min, 1, true}, {1, min+1, 2, true}, {1, nominal, 5, true}, {1, max-1, 9, true}, {1, max, 10, true}, {1, max+1, 11, false}]`.

---

## equivalence-partitioning

**Input:**
- `lo`: whole number, -500 to 500. The lowest accepted value.
- `hi`: whole number, -500 to 500. The highest accepted value.
- `values`: a list of up to 12 whole numbers, each from -500 to 500. Separated by spaces or commas. May be empty.

**Result:** `{ "representatives": { "below", "valid", "above" }, "assigned": [...] }`
- `representatives.below` = lo − 1, `representatives.valid` = floor((lo + hi) / 2), `representatives.above` = hi + 1.
- `assigned`: one class name per sample value, in the order given. Each is `"below"`, `"valid"` or `"above"`.

**Conventions:**
- The three classes are: **below** (value < lo, rejected), **valid** (lo ≤ value ≤ hi, accepted), **above** (value > hi, rejected). Every whole number is in exactly one class.
- If lo > hi there is no valid class, and the answer is `null`.
- Repeated sample values are each assigned again. An empty `values` list gives `"assigned": []`.

**Worked example:** `lo` = 18, `hi` = 65, `values` = `17 18 40 65 66`.
- Representatives: below 17, valid floor(83 / 2) = 41, above 66.
- Assigned: `["below", "valid", "valid", "valid", "above"]`.

---

## branch-coverage

**Input:**
- `edges`: a list of arrows, at most 30, written as `"S-A, A-B"` (each arrow goes from the first name to the second). Weights are read but ignored. Names are letters, digits or `_`.
- `paths`: a text, at most 160 characters. Test paths are separated by semicolons. Each path is node names separated by spaces.

**Result:** `{ "branches", "covered", "uncovered", "percent", "steps" }`
- `branches`: every branch as the text `"u>v"`, sorted by plain string order (character codes).
- `covered`: the branches taken by at least one valid path, sorted in the same way.
- `uncovered`: the branches never taken, sorted in the same way.
- `percent`: 100 × number of covered ÷ number of branches, rounded to 2 decimals. 100 when there are no branches.
- `steps`: the number of arrows walked over all paths, counting repeats.

**Conventions:**
- Duplicate arrows are counted once. An arrow `u>v` counts as a branch when `u` has two or more different arrows out.
- A self-loop (an arrow from a node to itself, such as `A-A`) is an ordinary arrow. It counts toward the arrows out of its node, so with `A-A, A-B` both `A>A` and `A>B` are branches. A step `A A` in a path is valid.
- A path is **valid** when it has at least two nodes and every step `u v` is an arrow of the graph. If any path is invalid, the answer is `null`.
- Empty pieces between semicolons are ignored. An empty `paths` text means no paths: nothing is covered.
- The paths are not required to start at an entry node or end at an exit node; only the arrows are checked.

**Worked example:** arrows `S-A, A-B, A-C, B-D, C-D, D-E, D-A`, paths `S A B D E; S A C D E`.
- Branches: `A>B`, `A>C` (A has two arrows out), `D>A`, `D>E` (D has two arrows out).
- Covered: `A>B`, `A>C`, `D>E`. Uncovered: `D>A`. Percent: 3 / 4 = 75. Steps: 4 + 4 = 8.

---

## mutation-testing

**Input:**
- `tests`: a text, at most 80 characters. Test pairs are separated by semicolons. Each pair is exactly two whole numbers from -99 to 99, separated by spaces.

**The original function** `cmp(a, b)`:
```
if a < b: return -1
if a == b: return 0
return 1
```

**The six mutants** (each changes one line of the original; all others are unchanged):
- `M1`: first test `a < b` becomes `a <= b`.
- `M2`: second test `a == b` becomes `a != b`.
- `M3`: first return `-1` becomes `1`.
- `M4`: second return `0` becomes `1`.
- `M5`: first test `a < b` becomes `a > b`.
- `M6`: last return `1` becomes `0`.

**Result:** `{ "killedBy", "killed", "rate" }`
- `killedBy`: a list of six entries, in the order M1 to M6. Each is the 1-based number of the first test pair that kills that mutant, or `null` if the mutant survives.
- `killed`: the number of mutants killed (0 to 6).
- `rate`: 100 × killed ÷ 6, rounded to 2 decimals.

**Conventions:**
- A mutant is **killed** by the first test pair (in written order) where its answer differs from the original's answer. The later pairs are not run for it.
- Test pairs are run in written order for each mutant, mutants in order M1 to M6.
- If the text breaks the grammar (a piece that is not exactly two whole numbers in range), the answer is `null`. Empty pieces between semicolons are ignored. Empty text means no pairs: every mutant survives.

**Worked example:** `tests` = `1 2; 3 1`.
- Pair 1 `(1, 2)`: the original gives -1. M3 gives 1 and M5 gives 1, so both are killed by test 1.
- Pair 2 `(3, 1)`: the original gives 1. M2 gives 0, M6 gives 0 and M5 gives -1 (M5 was already killed by pair 1). So M2 and M6 are killed by test 2.
- M1 and M4 survive, because neither pair has a == b.
- Result: `killedBy` = `[null, 2, 1, null, 1, 2]`, `killed` = 4, `rate` = 66.67.

---

## critical-path

**Input:**
- `acts`: a text, at most 120 characters. Activities are separated by commas. Empty pieces (for example after a trailing comma) are ignored, and words are separated by one or more spaces. Each activity is: a name (one capital letter `A` to `Z`), a duration (whole number 1 to 20), then zero or more names of the activities it depends on (capital letters, separated by spaces). Example: `A 3, B 2 A, C 4 A`.

**Result:** `{ "order", "schedule", "duration", "critical", "path" }`
- `order`: the forward-pass order (see conventions).
- `schedule`: one object per activity, in the order written in the text. Each is `{ "name", "duration", "ES", "EF", "LS", "LF", "slack" }`.
- `duration`: the project length D.
- `critical`: names of the activities with slack 0, sorted alphabetically.
- `path`: the critical path, as a list of names in order.

**Conventions:**
- An activity cannot be listed twice, and every dependency must be a listed name. Otherwise, or if the dependencies form a loop, or if no activity is left after ignoring empty pieces (for example a text of only commas, or an empty text), the answer is `null`. An activity that depends on itself is a loop.
- A dependency named twice on one activity counts once (it is one dependency, not two).
- **Order:** repeatedly take the alphabetically first activity whose dependencies are all already in the order. This is the `order` result and the order of the forward pass.
- **Forward pass:** ES = the largest EF of its dependencies, or 0 when it has none. EF = ES + duration.
- **Project length:** D = the largest EF.
- **Backward pass:** in reverse order. LF = the smallest LS of its successors (activities that list it as a dependency), or D when it has none. LS = LF − duration.
- **Slack** = LS − ES. Critical means slack 0.
- **Path:** start at the alphabetically first critical activity with ES 0. Then repeatedly append the alphabetically first critical activity that depends on the last one listed and has ES equal to that last one's EF. Stop when there is none. Ties are broken alphabetically.

**Worked example:** `acts` = `A 3, B 2 A, C 4 A, D 1 B C, E 3 C, F 2 D E`.
- Order: A, B, C, D, E, F.
- Forward: A 0–3; B 3–5; C 3–7; D 7–8 (waits for B and C, latest is 7); E 7–10; F 10–12. So D = 12.
- Backward: F LS 10; E LS 7; D LS 9; C LF 7 (smallest LS of D and E is 7, from E), so LS = 7 − 4 = 3; B LS 7; A LS 0.
- Slack: A 0, B 4, C 0, D 2, E 0, F 0. Critical: A, C, E, F.
- Path: A, then C (ES 3 = EF of A), then E (ES 7 = EF of C), then F (ES 10 = EF of E).

---

## quorum-rw

**Input:**
- `N`: whole number, 1 to 5. The number of replicas.
- `R`: whole number, 1 to 5. The read quorum.
- `W`: whole number, 1 to 5. The write quorum.
- `script`: a text, at most 160 characters. Operations separated by commas. Each is one of:
  - `write V at L`: write the whole number V (-99 to 99) to the replicas in L.
  - `read at L`: read from the replicas in L.
  - `L` is one or more replica numbers from 1 to N, separated by spaces. Duplicates are merged.
  - Verbs and `at` are case-insensitive. Empty pieces are ignored.

**Result:** `{ "ops", "stale", "committed" }`
- `ops`: one entry per operation, in order: `{ "op", "kind", "ok", "value", "version" }`.
  - `op`: the operation number (1, 2, ... counting operations only).
  - `kind`: `"write"` or `"read"`.
  - `ok`: `true` when it succeeded.
  - `value`: for a write, V (also when it fails). For a read, the value returned, or `null` if it failed.
  - `version`: the version written or read, or `null` if it failed.
- `stale`: the operation numbers of successful reads that were stale, in order.
- `committed`: the number of committed writes.

**Conventions:**
- If R or W is not between 1 and N, or a replica number is outside 1 to N, or an operation is not well formed, the answer is `null`.
- Every replica starts with version 0 and value 0.
- **Write** to list L: if |L| < W, it fails and nothing is stored. Otherwise it commits: `committed` goes up by 1, and each replica in L stores (that version, V).
- **Read** from list M: if |M| < R, it fails. Otherwise it returns the value of the replica with the highest version in M. Two replicas with the same version hold the same value.
- A successful read is **stale** when its version is below the `committed` count at that moment.
- Guarantee used by the lab: when R + W > N, every read list shares a replica with the last committed write, so no read is stale.

**Worked example:** N = 3, R = 1, W = 1, `script` = `write 7 at 1, read at 2`.
- Op 1: |{1}| = 1 ≥ W, so it commits as version 1. Replica 1 holds (1, 7).
- Op 2: read from replica 2, which holds (0, 0). It returns value 0, version 0. The committed count is 1, so it is stale.
- Result: `ops` = `[{op 1, write, ok true, value 7, version 1}, {op 2, read, ok true, value 0, version 0}]`, `stale` = `[2]`, `committed` = 1.

---

## lz77

**Input:**
- `text`: a text, at most 30 characters. Spaces count as characters.
- `window`: whole number, 1 to 10. How far back the search looks (the window size).
- `lookahead`: whole number, 1 to 8. The longest match allowed.

**Result:** an array of triples, one per step, in order. Each triple is `[offset, length, nextChar]`:
- `offset`: how far back the match starts (p − s), or 0 when there is no match.
- `length`: how many characters are copied, 0 when there is no match.
- `nextChar`: the single character that follows the match, as a one-character text.

**Conventions:**
- Let n be the length of the text. Set p = 0.
- While p < n:
  - maxLen = min(lookahead, n − p − 1). This keeps a next character after the match, so the last character is always a next character.
  - Look at each start s from p − 1 down to max(0, p − window), nearest first.
  - L = how many characters match: count up while L < maxLen and text[s + L] = text[p + L]. The match may run past p (it overlaps the text it copies).
  - Keep the longest. Update only when L is strictly greater than the best so far. So on a tie the nearer start (smaller offset) is kept.
  - Emit `[offset, best, text[p + best]]`, then set p = p + best + 1.
- Empty text gives `[]`.
- Decoding (not part of the result): for each triple, copy `length` characters from `offset` back in the output (one at a time, so overlapping copies work), then append `nextChar`.

**Worked example:** `text` = `abababa`, `window` = 6, `lookahead` = 4.
- p = 0: no start to look at. Emit `[0, 0, "a"]`. p = 1.
- p = 1: maxLen = 4. Start 0 gives `a` against `b`, so L = 0. Emit `[0, 0, "b"]`. p = 2.
- p = 2: maxLen = min(4, 4) = 4. Start 1 gives L = 0. Start 0 gives L = 4 (the text `abab` repeats). Emit `[2, 4, text[6]]` = `[2, 4, "a"]`. p = 7, done.
- Result: `[[0, 0, "a"], [0, 0, "b"], [2, 4, "a"]]`.

---

## json-parse

**Input:**
- `text`: a text, at most 60 characters. A JSON subset.

**The grammar accepted:**
- Tokens: `{ } [ ] , :`, strings in double quotes, integers, `true`, `false`, `null`.
- Strings may contain any character except an unescaped `"` or `\`. The only escapes are `\"` (a quote) and `\\` (a backslash). Any other backslash escape is an error. A string that is not closed is an error.
- Integers: an optional `-`, then `0`, or a digit from 1 to 9 followed by digits. Fractions and exponents are errors.
- Spaces and tabs between tokens are skipped. Any other character outside a string is an error, including a newline or a carriage return.
- A value is an object, an array, a string, an integer, `true`, `false` or `null`.
- An object is `{`, then either `}` or members `"key" : value` separated by commas, then `}`. Keys must be strings.
- An array is `[`, then either `]` or values separated by commas, then `]`.
- The whole text must be one value and nothing may follow it.

**Result:** the **canonical tree**, or `null` for any error (including an empty text, a trailing comma, a duplicate key in one object, or any extra text).
- An object: `{ "type": "object", "members": [ { "key": K, "value": V }, ... ] }`. The members are sorted by key in plain string order (character codes). A repeated key is an error, so keys are unique.
- An array: `{ "type": "array", "items": [ ... ] }`, in the written order.
- A string: `{ "type": "string", "value": S }`, where S has the escapes removed.
- An integer: `{ "type": "number", "value": N }`.
- `true` or `false`: `{ "type": "bool", "value": true }` or `{ "type": "bool", "value": false }`.
- `null`: `{ "type": "null" }`.

**Worked example:** `text` = `{"b": {}, "a": []}`.
- The members are read as `b` then `a`, and sorted to `a` then `b`.
- Result: `{ "type": "object", "members": [ { "key": "a", "value": { "type": "array", "items": [] } }, { "key": "b", "value": { "type": "object", "members": [] } } ] }`.

---

## delta-debugging

**Input:**
- `text`: a text, at most 24 characters. The failing input, as a list of characters.

**The failure test** `FAILS(s)`: true when there are positions i < j with s[i] = `x` and s[j] = `y`. The x and the y need not be next to each other, and other characters do not matter.

**Result:** `{ "minimal", "tests" }`, or `null` when the input does not fail (for example an empty text, or one where no y follows an x).
- `minimal`: the text left after the procedure, as one text.
- `tests`: the number of calls to `FAILS` on a candidate, made by the procedure. The first check on the whole input is not counted.

**Conventions:** the ddmin procedure (Zeller and Hildebrandt), exactly as follows. Let c be the current list of characters and n = 2.
1. While c has 2 or more characters:
   1. Split c into n parts. Part i (0-based) is c from index floor(i × L / n) up to, not including, index floor((i + 1) × L / n), where L is the length of c. Sizes differ by at most 1, and every part is non-empty because n ≤ L.
   2. Subset test: for part 0, 1, ... in order, call `FAILS` on the part alone. The first part that fails becomes c, and n = 2. Start step 1 again.
   3. Complement test (only when no part failed): for part 0, 1, ... in order, call `FAILS` on c with that part removed. The first complement that fails becomes c, and n = min(max(n − 1, 2), length of c). Start step 1 again.
   4. Otherwise: if n equals L, stop the loop. Else n = min(2n, L).
2. `minimal` is c as one text.

The result is 1-minimal: at the stop, every single-character removal was tested and passed.

**Worked example:** `text` = `axbcy`.
- The whole input fails. n = 2. Parts `ax`, `bcy`: no part fails, and neither complement fails. n = 4.
- Parts `a`, `x`, `b`, `cy`: none fails. The complement without `a` is `xbcy`, which fails. c = `xbcy`, n = 3.
- Parts `x`, `b`, `cy`: none fails. The complement without `b` is `xcy`, which fails. c = `xcy`, n = 2.
- Parts `x`, `cy`: none fails, and the complements `cy` and `x` pass. n = 3.
- Parts `x`, `c`, `y`: none fails. The complement without `c` is `xy`, which fails. c = `xy`, n = 2.
- Parts `x`, `y`: none fails, and their complements `y` and `x` pass. n = 2 equals L = 2, so stop.
- Calls to `FAILS`: 27. Result: `{ "minimal": "xy", "tests": 27 }`.

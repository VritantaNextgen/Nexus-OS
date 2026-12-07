# Security-systems group: specification

This file is the contract for `site/algos/security-systems.js`. A second implementer should be able to produce the same `result` for every input from this file alone.

## Common conventions

- **Lists in text inputs:** a text input holding several items splits on `;`. Each piece is trimmed of spaces, and empty pieces are ignored. Inside a piece, words are separated by one or more whitespace characters (spaces, tabs or line breaks).
- **Extra words:** a piece may have more words than its section lists. The extra words are ignored, except where a section says exactly how many words a piece must have (`cert-chain`).
- **Malformed entries:** where a section says an entry is malformed, `run` throws an Error with a plain message. Tests and gen never produce malformed input.
- **Indexing:** 0-based everywhere: rule numbers, certificate positions, rows.
- **Duplicates:** where a name is defined twice, the first definition is used and later ones are ignored.
- **Empty input:** an empty text input means an empty list. Results keep their full shape with empty arrays, or `null` where a section says so.
- **Missing value:** `null` means "no answer". Never `undefined`.
- **Rounding:** where a value is a decimal, compute it at full precision, then round with `Math.round(x * 100) / 100` (2 decimal places). Equivalent: round half up at the second decimal.
- **Strings:** names are compared exactly, case-sensitive, unless a section says otherwise.

---

## firewall-rules

Algorithm: first-match packet filtering with a default deny policy.

**Input:**
- `rules`: text, at most 160 characters. Split on `;`. Each rule is three words: `action proto port`.
  - `action` is `allow` or `deny`.
  - `proto` is `tcp`, `udp` or `any`.
  - `port` is an integer 0 to 65535, or `any`.
  - May be empty (no rules).
- `packets`: text, at most 80 characters. Split on `;`. Each packet is two words: `proto port`.
  - `proto` is `tcp` or `udp`.
  - `port` is an integer 0 to 65535.
  - May be empty (no packets).

**Result:** `{ "decisions": [...], "matched": [...] }`
- `decisions`: one string per packet, in input order. Each is `"allow"` or `"deny"`.
- `matched`: one entry per packet, in input order. It is the 0-based index of the rule that decided, or `null` when no rule matched.

**Conventions:**
- Rules are checked from the first (index 0) to the last. For each packet, checking stops at the first matching rule.
- A rule matches a packet when the protocol matches and the port matches. `any` in the rule matches every value of that field. A rule's `tcp` does not match a `udp` packet, and a rule's port number must equal the packet's port exactly.
- If no rule matches, the decision is `"deny"` and `matched` is `null` (default policy: deny).
- Packets are independent: a packet does not change the rules.
- Decisions are reported for every packet, even when there are no rules.
- Malformed: a rule whose action, protocol or port is outside the forms above, or a packet whose protocol or port is outside its form, makes `run` throw.

**Worked example:** `rules = "allow tcp 22; deny any any"`, `packets = "tcp 22; udp 53; tcp 80"`.
- `tcp 22`: rule 0 is `allow tcp 22`, protocol and port match, decision `allow`, matched 0.
- `udp 53`: rule 0 protocol `tcp` does not match `udp`. Rule 1 `deny any any` matches, decision `deny`, matched 1.
- `tcp 80`: rule 0 port 22 is not 80. Rule 1 matches, decision `deny`, matched 1.
- Result: `{"decisions": ["allow", "deny", "deny"], "matched": [0, 1, 1]}`.

---

## rbac-check

Algorithm: core role-based access control check (users to roles to permissions, no role hierarchy), deny by default.

**Input:**
- `roles`: text, at most 160 characters. Split on `;`. Each piece is `name: perm, perm, ...`. A name is one or more characters with no spaces, and a permission is a word with no spaces. A piece with no `:` defines a role with no permissions.
- `users`: text, at most 120 characters. Split on `;`. Each piece is `name: role, role, ...`. A piece with no `:` gives a user no roles.
- `checks`: text, at most 100 characters. Split on `;`. Each piece is `user permission` (two words). A piece with no second word has permission `""`.

**Result:** `{ "allowed": [...], "granted_by": [...] }`
- `allowed`: one boolean per check, in input order.
- `granted_by`: one entry per check, in input order. It is the name of the role that granted the permission, or `null` when denied.

**Conventions:**
- Duplicate role names: the first definition is used. Duplicate user names: the first entry is used.
- A user's roles are tried in the order they are listed for that user (not sorted).
- A role grants a permission when that permission is in the role's list. Permission names are exact matches.
- A role named by a user that is not defined in `roles` grants nothing.
- A user that is not defined has no roles and is denied.
- A check with permission `""` is denied.
- The first granting role in the user's list is the one reported. Stop at the first grant.
- If no role grants it, `allowed` is `false` and `granted_by` is `null`.

**Worked example:** `roles = "admin: read, write, delete; editor: read, write; viewer: read"`, `users = "ben: editor, viewer"`, `checks = "ben delete; ben read"`.
- `ben delete`: editor has no `delete`, viewer has no `delete`. Denied, `null`.
- `ben read`: editor has `read`, so it is the first granting role. Allowed, `"editor"`.
- Result: `{"allowed": [false, true], "granted_by": [null, "editor"]}`.

---

## bell-lapadula

Algorithm: Bell-LaPadula mandatory rules: simple security ("no read up") and star property ("no write down"). Discretionary access is not modelled.

**Levels:** four ordered levels, rank `low` = 0, `mid` = 1, `high` = 2, `top` = 3. Only these four words are levels (lowercase in input). Displayed names are Low, Mid, High, Top.

**Input:**
- `subjects`: text, at most 80 characters. Split on `;`. Each piece is `name level`. An entry whose level is not one of the four words is ignored, so the name is then unknown.
- `objects`: text, at most 80 characters. Same format as `subjects`.
- `requests`: text, at most 120 characters. Split on `;`. Each piece is `subject action object` (three words). Action is `read`, `write`, or anything else. May be empty.

**Result:** `{ "allowed": [...], "reason": [...] }`
- `allowed`: one boolean per request, in input order.
- `reason`: one entry per request. `null` when allowed. Otherwise one of `"no-read-up"`, `"no-write-down"`, or `"unknown"`.

**Conventions:**
- Let `S` be the subject's rank and `O` the object's rank.
- Action `read`: allowed iff `S >= O` (the simple security property). If not allowed, reason `"no-read-up"`.
- Action `write`: allowed iff `O >= S` (the star property). If not allowed, reason `"no-write-down"`.
- Any other action, or a subject or object that is not defined, is denied with reason `"unknown"`. This check comes before the rules above.
- Duplicate names: the first valid entry is used.
- Subjects and objects are separate namespaces: one name may be both a subject and an object. An entry whose level is not one of the four words is skipped, so it never defines its name.
- Each request is independent. No state changes.

**Worked example:** `subjects = "ana high; ben low"`, `objects = "memo mid; plan top"`, `requests = "ana read memo; ben write memo; ana write plan"`.
- `ana read memo`: S = 2 (high), O = 1 (mid). 2 >= 1, allowed, `null`.
- `ben write memo`: S = 0 (low), O = 1 (mid). 1 >= 0, allowed, `null`.
- `ana write plan`: S = 2, O = 3 (top). 3 >= 2, allowed, `null`.
- Result: `{"allowed": [true, true, true], "reason": [null, null, null]}`.

---

## totp

Algorithm: TOTP as in RFC 6238 with HMAC-SHA-1, time step X = 30 seconds, start time T0 = 0, and 6 digits. HMAC-SHA-1 is as in RFC 2104 with SHA-1 (RFC 3174), block size 64 bytes.

**Input:**
- `key`: text, at most 20 characters. The shared secret. Each character is taken as its ASCII code (`charCodeAt(0) & 255`). May be empty.
- `times`: list of integers, 0 to 6 items, each from 0 to 99999999999. Unix times in seconds, in input order.

**Result:** `{ "codes": [...], "counters": [...] }`
- `codes`: one string per time, exactly 6 digits, with leading zeros.
- `counters`: one integer per time: `T = floor(time / 30)`.

**Conventions:**
- Counter `T = floor(time / 30)`. It is encoded as an 8-byte big-endian integer (most significant byte first).
- `mac = HMAC-SHA-1(key bytes, counter bytes)`, a 20-byte value.
- Dynamic truncation: `offset = mac[19] & 0x0f`. Read the 4 bytes at `mac[offset]` to `mac[offset+3]` big-endian, and clear the top bit of the first byte (`& 0x7f`). This gives `value`, a 31-bit integer.
- `code = value mod 1000000`, written as a decimal string padded with leading zeros to 6 digits.
- HMAC-SHA-1 details: if the key is longer than 64 bytes it is first replaced by its SHA-1 hash (not reachable here, since keys are at most 20 characters). The key is padded with zero bytes to 64. The result is `SHA1((K xor opad) || SHA1((K xor ipad) || message))` with ipad `0x36` and opad `0x5c`.
- Each time is independent. Duplicates are computed again.

**Worked example (RFC 6238 Appendix B, SHA-1 column, 6 digits):** `key = "12345678901234567890"`, `times = [59]`.
- `T = floor(59 / 30) = 1`.
- The published 8-digit value for time 59 is 94287082, so the 6-digit code is `287082`.
- Result: `{"codes": ["287082"], "counters": [1]}`.

**Test vectors (published, RFC 6238 Appendix B, SHA-1, 8 digits; the 6-digit code is the last six digits):**

| time | counter T | code |
|---|---|---|
| 59 | 1 | 287082 |
| 1111111109 | 37037036 | 081804 |
| 1111111111 | 37037037 | 050471 |
| 1234567890 | 41152263 | 005924 |
| 2000000000 | 66666666 | 279037 |
| 20000000000 | 666666666 | 353130 |

---

## cert-chain

Algorithm: certificate chain validation with toy RSA signatures, public exponent `e = 17` for every key.

**Trust anchor:** a certificate named `root` with modulus `n = 3233`, issued by itself. Its signing private key (not needed to verify) is `d = 2753`.

**Toy keys used by the lab (for building test chains only; a validator uses only the moduli in the input):** `root` n = 3233 (d = 2753); `mid` n = 2773 (d = 157); `leaf` n = 3127 (d = 2129).

**Input:**
- `chain`: text, at most 160 characters. Certificates, leaf first, trust anchor last. Split on `;`. Each certificate is five words: `subject issuer ca n sig`.
  - `subject` and `issuer`: lowercase letters, 1 to 8 characters.
  - `ca`: `0` or `1`.
  - `n`: integer 2 to 9999 (the subject's public modulus).
  - `sig`: integer 0 to 9999 (the signature).
- May be empty.

**Malformed:** a certificate is malformed if it does not have exactly five words, or a word breaks the rules above (a name, `ca` 0 or 1, `n` in 2 to 9999, `sig` in 0 to 9999).

**Digest and signature (toy scheme):**
- The to-be-signed text of a certificate is `tbs = subject + "|" + issuer + "|" + ca + "|" + n`, where `ca` is `0` or `1` and `n` is written in plain decimal with no leading zeros. The `|` is the ASCII character 124.
- `digest(tbs, m)` = (sum of the ASCII codes of every character of `tbs`) mod `m`.
- The signer of certificate `c` uses the issuer's key. The signature is `sig`, and it is valid when `sig^17 mod n_issuer` equals `digest(tbs_c, n_issuer)`.
- For the last certificate (the root), the issuer is itself, so its own `n` is used.

**Result:** `{ "valid": bool, "failed_at": int or null, "reason": string or null }`
- `failed_at`: the 0-based index of the certificate whose check failed (0 is the leaf). `null` when valid, or when the chain is empty.
- `reason`: `null` when valid. Otherwise one of `"empty"`, `"malformed"`, `"name"`, `"not-ca"`, `"untrusted"`, `"signature"`.

**Conventions (checks, in this order):**
1. Empty chain: `valid` false, `failed_at` null, reason `"empty"`.
2. Parse all certificates first. If any is malformed, reject with reason `"malformed"` at the first malformed index.
3. For each certificate `c` from index 0 upward:
   a. If `c` is not the last, its `issuer` must equal the `subject` of the next certificate. Else reject with `"name"` at `c`.
   b. If `c` is not the last, the next certificate's `ca` must be 1. Else reject with `"not-ca"` at `c`.
   c. If `c` is the last, it must have `subject` `root`, `n` = 3233, and `issuer` equal to `subject`. Else reject with `"untrusted"` at `c`.
   d. The signature check: with the signer's modulus (the next certificate's `n`, or the own `n` for the last one), `sig^17 mod n` must equal `digest(tbs_c, n)`. Else reject with `"signature"` at `c`.
4. If all checks pass: `valid` true.

**Worked example:** chain `leaf mid 0 3127 671; mid root 1 2773 1201; root root 1 3233 1003` (leaf, then intermediate, then root).
- Certificate 0 (leaf): issuer `mid` equals the next subject `mid`. Next `ca` = 1. Signer n = 2773. digest("leaf|mid|0|3127", 2773) = 1347. 671^17 mod 2773 = 1347. Pass.
- Certificate 1 (mid): issuer `root` equals the next subject `root`. Next `ca` = 1. Signer n = 3233. digest("mid|root|1|2773", 3233) = 1398. 1201^17 mod 3233 = 1398. Pass.
- Certificate 2 (root): subject `root`, n 3233, issued by itself. Signer n = 3233. digest("root|root|1|3233", 3233) = 1528. 1003^17 mod 3233 = 1528. Pass.
- Result: `{"valid": true, "failed_at": null, "reason": null}`.
- If the leaf signature were 672 instead of 671, check 0d fails: `{"valid": false, "failed_at": 0, "reason": "signature"}`.

---

## sql-injection-parse

Algorithm: string-built query, a tiny tokenizer and a recursive-descent parser, compared with a fixed query plus a bound parameter. Nothing is executed. The point is the parse tree.

**Input:**
- `text`: text, at most 30 characters. The typed value. May be empty. Any characters allowed.

**Query built by concatenation:** `query = "SELECT id FROM users WHERE name = '" + text + "'"` (no escaping).

**Lexer (left to right):**
- A space (character 32) is skipped.
- A single quote `'` starts a string. The string ends at the next `'`, and its value is the characters between. There is no escape: a quote always ends the string. If no closing quote exists, the lexer fails with `"unterminated string"`.
- `=` is an operator token `OP`.
- A letter or `_` starts a word, followed by letters, digits or `_`. The word is a keyword `KW` if it is exactly `SELECT`, `FROM`, `WHERE` or `OR` (uppercase only), otherwise an identifier `ID`. For example `AND` is an identifier.
- Any other character fails the lexer with `"unexpected character"`.
- A lexer failure gives no token list.

**Parser (grammar):**
- `query := SELECT ID FROM ID WHERE cond (OR cond)*`, then the end.
- `cond := operand "=" operand`.
- `operand := ID | STR`. An ID operand's tree leaf is its text. A STR operand's leaf is the quoted text `'` + value + `'`.
- Errors, checked left to right: the input ends too early gives `"unexpected end"`. A token of the wrong kind, or an operand that is not ID or STR, gives `"unexpected token"`. Any tokens left after the last condition give `"unexpected token"`.
- Parsing stops at the first error.

**Parse tree:** with one condition, the tree is the condition `["=", left, right]`. With several conditions, the tree is `["OR", cond1, cond2, ...]` in order.

**Parameter path (fixed):** the query `SELECT id FROM users WHERE name = ?` is always the same, and the value is bound as one literal. Its tree is always `["=", "name", "?"]`.

**Result:**
```
{
  "concat": { "query": string, "tokens": int or null, "tree": array or null, "error": string or null },
  "param":  { "tree": ["=", "name", "?"], "bound": text }
}
```
- `query`: the concatenated string.
- `tokens`: number of tokens from the lexer, or `null` if the lexer failed.
- `tree`: the parse tree, or `null` if the lexer or the parser failed.
- `error`: `null`, or the lexer error (`"unterminated string"`, `"unexpected character"`) or parser error (`"unexpected token"`, `"unexpected end"`).
- `param.bound`: the input `text` unchanged.

**Worked example:** `text = "x' OR '1'='1"`.
- `query = "SELECT id FROM users WHERE name = 'x' OR '1'='1'"`.
- Tokens: `SELECT`, `id`, `FROM`, `users`, `WHERE`, `name`, `=`, `'x'`, `OR`, `'1'`, `=`, `'1'`. That is 12 tokens.
- Parse: `name = 'x'`, then `OR`, then `'1' = '1'`. Tree: `["OR", ["=", "name", "'x'"], ["=", "'1'", "'1'"]]`.
- Result: `{"concat": {"query": "SELECT id FROM users WHERE name = 'x' OR '1'='1'", "tokens": 12, "tree": ["OR", ["=", "name", "'x'"], ["=", "'1'", "'1'"]], "error": null}, "param": {"tree": ["=", "name", "?"], "bound": "x' OR '1'='1"}}`.

---

## risk-matrix

Algorithm: likelihood times impact scoring with fixed bands and a ranking.

**Input:**
- `risks`: text, at most 120 characters. Split on `;`. Each risk is three words: `name likelihood impact`. `name` has no spaces. `likelihood` and `impact` are whole numbers from 1 to 5. May be empty.
- A risk with a missing name, a non-whole number, or a number outside 1 to 5 is malformed: `run` throws.

**Result:** `{ "scores": [...], "bands": [...], "ranked": [...] }`
- `scores`: one integer per risk, in input order: `likelihood * impact`.
- `bands`: one string per risk, in input order.
- `ranked`: the risk names, highest score first.

**Conventions:**
- Bands: score 1 to 4 is `"Low"`; 5 to 9 is `"Medium"`; 10 to 15 is `"High"`; 16 to 25 is `"Critical"`.
- Ranking: sort by score, highest first. Equal scores: sort by name, A to Z (compare by code units: plain `<` on strings). Equal names: keep input order.
- Duplicate names are allowed and both listed.

**Worked example:** `risks = "phish 4 5; ddos 2 4; laptop 3 1"`.
- phish: 4 × 5 = 20, Critical. ddos: 2 × 4 = 8, Medium. laptop: 3 × 1 = 3, Low.
- Ranked (highest first): `phish`, `ddos`, `laptop`.
- Result: `{"scores": [20, 8, 3], "bands": ["Critical", "Medium", "Low"], "ranked": ["phish", "ddos", "laptop"]}`.

---

## password-entropy

Algorithm: pool size, entropy in bits and average guess count for a password, with a three-band rating.

**Input:**
- `passwords`: text, at most 100 characters. Split on runs of whitespace (spaces, tabs or line breaks). Each word is a password. May be empty.

**Character classes and pool:** each character belongs to exactly one class, and each class used by the password counts once:
- lower: `a` to `z`, size 26.
- upper: `A` to `Z`, size 26.
- digit: `0` to `9`, size 10.
- symbol: any other character, size 32.
- Pool = sum of the sizes of the classes used.

**Per password:**
- `length` = number of characters.
- `bits = length × log2(pool)` (unrounded).
- `guessBits = bits − 1` (unrounded).
- `rating`: `"weak"` if `bits < 28`; `"fair"` if `28 <= bits < 60`; `"strong"` if `bits >= 60`. Use unrounded `bits`.

**Result:** a list, one object per password, in input order:
`{ "pool": int, "bits": number, "guessBits": number, "rating": string }`
- `bits` and `guessBits` are rounded to 2 decimal places with `Math.round(x * 100) / 100`.
- An empty input gives `[]`.

**Worked example:** `passwords = "password"`.
- Lowercase only: pool 26. Length 8. bits = 8 × log2(26) = 37.6035... (unrounded). Rounded: 37.6.
- guessBits = 36.6035... rounded: 36.6. Rating: 37.6 is at least 28 and below 60, so `"fair"`.
- Result: `[{"pool": 26, "bits": 37.6, "guessBits": 36.6, "rating": "fair"}]`.

---

## log-timeline

Algorithm: stable sort of log lines by minute, then a sliding window of three `login-fail` events per actor.

**Input:**
- `logs`: text, at most 240 characters. Split on `;`. Each line is three words: `HH:MM event actor`.
  - `HH:MM`: two-digit hour 00 to 23, colon, two-digit minute 00 to 59.
  - `event`: any word with no spaces. Only the exact word `login-fail` counts for alerts (other events are kept in the timeline).
  - `actor`: a word with no spaces (use lowercase letters).
- May be empty.
- A line with a bad time or a missing event or actor is malformed: `run` throws.

**Minute value:** `minutes = HH * 60 + MM`.

**Result:** `{ "timeline": [...], "alerts": [...] }`
- `timeline`: strings `"HH:MM event actor"`, one per line, in sorted order. The time is the written `HH:MM`.
- `alerts`: actor names that raised an alert, in alphabetical order (plain `<` on strings).

**Conventions:**
- Sort: stable by `minutes`. Lines with the same minute keep their written order.
- Alerts: for each actor, take their events with `event` exactly `login-fail`, in sorted order: `f[0], f[1], ...`. For `i` from 0 while `i + 2 < count`: if `f[i+2].minutes - f[i].minutes <= 5`, the actor alerts. Stop at the first window that alerts. (Three failures within five minutes, inclusive.)
- Only `login-fail` counts. Other events are ignored by the alert rule but kept in the timeline.
- An actor with fewer than three failures does not alert.
- Each actor is checked once.

**Worked example:** `logs = "09:02 login-fail ana; 09:04 login-fail ana; 09:03 login-fail ana; 08:59 login-ok bo"`.
- Sorted (stable by minute): `08:59 login-ok bo` (539), `09:02 login-fail ana` (542), `09:03 login-fail ana` (543), `09:04 login-fail ana` (544).
- Actor `ana` failures: 542, 543, 544. Window 0: 544 − 542 = 2 ≤ 5, so `ana` alerts.
- Actor `bo` has no failures.
- Result: `{"timeline": ["08:59 login-ok bo", "09:02 login-fail ana", "09:03 login-fail ana", "09:04 login-fail ana"], "alerts": ["ana"]}`.

---

## rate-limit-lockout

Algorithm: login lockout after three consecutive wrong passwords, with the lock length doubling on each lock.

**Input:**
- `attempts`: text, at most 160 characters. Split on `;`. Each attempt is two words: `minute result`.
  - `minute`: a whole number, digits only, at least 0.
  - `result`: `ok` for the right password. Any other word means a wrong password.
- May be empty.
- An attempt with no digit-only minute, or no result word, is malformed: `run` throws.

**State (starts):** `failures = 0`, `lockUntil = none`, `lockLen = 1` (minutes).

**Per attempt at minute `t`, in input order:**
1. If `lockUntil` is set and `t < lockUntil`: the outcome is `"locked"`. Nothing else changes. The password is not checked.
2. Otherwise, if the result is `ok`: the outcome is `"ok"`. `failures = 0` and `lockLen = 1`.
3. Otherwise (wrong password): the outcome is `"wrong"`. `failures += 1`. If `failures` becomes 3:
   - set `lockUntil = t + lockLen`;
   - record `lockLen` in the list of locks;
   - double `lockLen`;
   - reset `failures = 0`.

**Result:** `{ "outcomes": [...], "locks": [...] }`
- `outcomes`: one string per attempt: `"ok"`, `"wrong"` or `"locked"`.
- `locks`: the lock lengths (in minutes) applied, in order. Empty when no lock happened.

**Conventions:**
- A lock with `lockUntil = t + lockLen` covers minutes from `t` up to, but not including, `lockUntil`. An attempt at exactly `lockUntil` is allowed.
- Times are used in the order given; they need not be sorted.
- No cap on the lock length. (With at most 160 characters there are only a few locks.)

**Worked example:** `attempts = "0 fail; 1 fail; 2 fail; 3 fail; 4 ok; 6 fail"`.
- Minute 0 wrong, failures 1. Minute 1 wrong, failures 2. Minute 2 wrong, failures 3: lock from 2 for 1 minute, so `lockUntil = 3`. Record lock 1. `lockLen` becomes 2. Failures reset to 0.
- Minute 3: 3 < 3 is false, so not locked. Wrong, failures 1.
- Minute 4: right password. Failures 0, `lockLen` 1. Outcome `ok`.
- Minute 6: wrong, failures 1.
- Result: `{"outcomes": ["wrong", "wrong", "wrong", "wrong", "ok", "wrong"], "locks": [1]}`.

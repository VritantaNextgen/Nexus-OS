# Algorithm check: security-systems

Validator: independent reference `tools/algo_ref/security-systems.py`, written from `docs/algo_specs/security-systems.md` and `docs/algo_catalogue.json` only. `site/algos/security-systems.js` was not opened.

## Result

| Item | Value |
|---|---|
| Algorithms checked | 10 |
| Verifier | `python3 tools/verify_algos.py --files security-systems.js` |
| Verifier totals | algorithms=10, random-runs=300, reference comparisons=385 |
| Verifier verdict | PASS (node half), PASS (reference comparisons) |
| Disagreements | 0 |
| JavaScript changed | No |

## Algorithms and how the reference checks them

| id | Reference method | Independent check run |
|---|---|---|
| firewall-rules | First-match loop over the rule list with default deny | All 3 worked-example decisions and matched indices |
| rbac-check | Dictionary lookups; first granting role in the user's own order | Worked example (`null`, `"editor"`) |
| bell-lapadula | Rank table; `>=` for read and write, `unknown` checked first | Worked example, all allowed |
| totp | `hmac` + `hashlib.sha1`, `struct` for the 8-byte counter, RFC 4226 truncation | RFC 6238 Appendix B values for times 59, 1111111109, 1111111111, 1234567890, 2000000000, 20000000000 (6-digit codes match) |
| cert-chain | `pow(sig, 17, n)` against the digest, with the checks in the spec's order | Worked example valid; sig 672 gives `signature` at 0; each toy key satisfies 17·d ≡ 1 (mod φ(n)); each stated signature equals digest^d mod n for its signer |
| sql-injection-parse | Hand-written lexer and recursive-descent parser | Worked example (12 tokens, OR tree) |
| risk-matrix | Product, band table, sort by (−score, name, index) | Worked example |
| password-entropy | `math.log2`, class counting, `floor(x*100+0.5)/100` (same as `Math.round` on positives) | Worked example (pool 26, 37.6, 36.6, fair) |
| log-timeline | `list.sort` (stable) by minutes; sliding window of 3 failures | Worked example (timeline and alert `ana`) |
| rate-limit-lockout | Direct state machine from the spec | Worked example (outcomes and `locks: [1]`) |

Spot checks run in scratch (`/tmp/algo-sec-validator`): all 11 worked-example results match, and the 5 extra TOTP vectors match.

## Spec conventions: are they recognised textbook variants?

- **firewall-rules:** first-match with default deny is the standard packet-filter model. Recognised.
- **rbac-check:** roles grant permissions to users, with no hierarchy. This is core RBAC (flat roles). Recognised.
- **bell-lapadula:** simple security is "no read up" (read allowed iff S ≥ O). The star property is "no write down" (write allowed iff O ≥ S). Discretionary access is excluded, as stated. Recognised.
- **totp:** RFC 6238 with HMAC-SHA-1, X = 30, T0 = 0, 6 digits, and RFC 4226 dynamic truncation. Recognised, and the spec's convention text matches the RFC.
- **cert-chain:** the signature scheme is a toy. It uses e = 17 with no padding, and the "digest" is the sum of ASCII codes mod n, which is not a cryptographic hash and is trivially forgeable. The spec labels it "toy", which is correct. The checks omit validity periods, key usage and path-length limits. This is a scope limit of the teaching model, not a factual error.
- **sql-injection-parse:** a teaching model of concatenation, not a real SQL grammar. The lexer has no numeric literals and no escapes. So `1=1`-style payloads fail at the lexer with `unexpected character`. Consistent with the spec, but a learner may take the error as a real database message. Scope note only.
- **risk-matrix:** likelihood × impact on a 5 × 5 grid. The bands are the spec's own choice, not a standard. The bands cover every reachable product (1, 2, 3, 4, 5, 6, 8, 9, 10, 12, 15, 16, 20, 25), so no score falls outside them.
- **password-entropy:** bits = length × log2(pool) is the standard random-password model. `guessBits = bits − 1` is log2 of N/2, the expected guess count under uniform search. That is a recognised convention, but the spec does not say so; it only calls the value "guessBits". The 28 and 60 bit ratings are the spec's own bands, not a standard. The model assumes uniformly random passwords, and human-chosen passwords have less entropy.
- **log-timeline:** stable sort by time, then a three-failures-within-five-minutes window (inclusive). Recognised.
- **rate-limit-lockout:** exponential back-off after three wrong attempts. The spec's rule is internally consistent and worked by hand. Note: the spec's header says "three consecutive wrong passwords", which here means "with no success in between", not "within a time window", because failures only reset on success or on a lock. The wording could be clearer.

## Factual problems in the spec

None found. Every worked example was recomputed by hand and by code: the certificate digests (1347, 1398, 1528), the signatures (671, 1201, 1003, and 1109 for the altered 672), the toy keys, the JWT sums (2880 = 0xB40, 2893 = 0xB4D), the TOTP table, the birthday example (0.625), and the session, lockout, log and risk examples.

## Ambiguities where the spec is silent and the reference chose one reading

These choices could differ from the JavaScript without the random comparison noticing. The verifier passed on all of them.

1. firewall-rules, rbac-check, risk-matrix, rate-limit-lockout, log-timeline: a malformed entry throws. Rules with more than the stated number of words (rbac checks with 3+ words, attempts with 3+ words) throw. The spec does not say what to do with them.
2. rbac-check: role and user names containing inner spaces throw.
3. bell-lapadula: subjects and objects are separate namespaces. The spec says "duplicate names" but does not say whether a subject and an object may share a name.
4. log-timeline: an event that is not `[a-z][a-z-]*` throws. The spec's "malformed" rule lists only time and missing parts. Actors accept any non-space word, though the spec suggests lowercase.
5. password-entropy: words split on spaces only, as the spec says.
6. session-lifecycle: decreasing times throw. The spec says "must not decrease" but does not say it is malformed.
7. idor-ownership-check: a duplicate id keeps its first owner (spec: "each id may appear once", which does not define duplicates). Pieces are trimmed of spaces.
8. stride-threat-model: whitespace-only text is treated as empty.
9. jwt-verify: NaN and Infinity in the header or payload are malformed (strict JSON). A boolean `exp` is malformed. Character codes are UTF-16 code units, as the spec says.
10. birthday-collision: returns `n / 10000` as a float. For k = 0 this is `0.0`.

## Summary, complexity and pseudocode review

Not performed. The spec file contains no summaries, complexity strings or pseudocode, and those live in `site/algos/security-systems.js`, which the validator must not read. Count reviewed: 0. The main session should run a separate review of those fields.

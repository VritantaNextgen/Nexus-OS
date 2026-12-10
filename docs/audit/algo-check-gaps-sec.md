# Algorithm check: gaps-sec

Validator: independent reference `tools/algo_ref/gaps-sec.py`, written from `docs/algo_specs/gaps-sec.md` and `docs/algo_catalogue.json` only. `site/algos/gaps-sec.js` was not opened.

## Result

| Item | Value |
|---|---|
| Algorithms checked | 9 |
| Verifier | `python3 tools/verify_algos.py --files gaps-sec.js` |
| Verifier totals | algorithms=9, random-runs=270, reference comparisons=347 |
| Verifier verdict | PASS (node half), PASS (reference comparisons) |
| Disagreements | 0 |
| JavaScript changed | No |

## Algorithms and how the reference checks them

| id | Reference method | Independent check run |
|---|---|---|
| tls-handshake | Ordered flow from the spec's rules (matched group, HelloRetryRequest, no-common-group alert) | Worked example (2 round trips, `secp256r1`); no-common-group alert; `both` with invalid cert |
| stride-threat-model | Per-type set table, letters emitted in S, T, R, I, D, E order | Worked example; empty input |
| xss-output-encoding | Per-context encoder functions, counting changed characters | Worked example (`a%20b%2Fc`, 2); `html-body` on `<a href='x'>` (4 changes); `html-attr` on `a=1` |
| block-cipher-modes | E(x) = (5x + key) mod 256 for ECB, CBC chaining, CTR keystream; repeats counted by lookback | Worked example (72, 77, 72, 77; 2 repeats) |
| birthday-collision | `fractions.Fraction` product, half-up rounding via `floor(x·10000 + 1/2)` | N = 4, k = 3 gives 0.625; N = 365, k = 2 gives 0.0027; k = 0 gives 0; N = 2, k = 2 gives 0.5; k > N gives 1 |
| jwt-verify | `json.loads` with NaN rejected, UTF-16 code-unit sums mod 4096, checks in the spec's order | Worked example (`ok`, then `bad-signature` with secret `x`); `alg: none`; `exp: null` malformed; audience as an array |
| session-lifecycle | Direct state machine with expiry `min(last+idle, start+absolute)` | Worked example (`accepted [0,1,2]`, `ended_at 20`); empty input; idle boundary at exactly `last+idle` |
| idor-ownership-check | Owner map, `owner` and `none` modes, foreign count on allowed requests | Worked example in both modes |
| csrf-token-check | Synchronizer token rule; GET always allowed; `-` never matches | Worked example in both modes (`forged_allowed` 0 and 2) |

Spot checks run in scratch (`/tmp/algo-sec-validator`): all 13 worked-example results match. Three extra hand-worked expectations that I wrote in scratch were wrong and I corrected them. `space=23, k=23` gives 1 − 22!/23^22, which rounds to 1.0, not 0.5073 (0.5073 is the 23-people, 365-day case). `<a href='x'>` has four special characters, not six. The other edge results matched the spec's rules.

## Spec conventions: are they recognised textbook variants?

- **tls-handshake:** the message order matches RFC 8446 §2 for the server flight (ServerHello, EncryptedExtensions, Certificate, CertificateVerify, Finished) and for the client Finished. HelloRetryRequest followed by a second ClientHello with a key share for the selected group matches RFC 8446 §4.1.4. Abort with `handshake_failure` when no group is common matches RFC 8446 §4.2.8 and §4.1.4. Recognised. Two notes are in the factual section below.
- **stride-threat-model:** the table is the standard STRIDE-per-element table (external entity: S, R; process: all six; data store: T, R, I, D; data flow: T, I, D). Recognised.
- **xss-output-encoding:** `html-body` escapes the five characters `& < > " '`, which is the usual minimal set (it leaves `/` alone, which is acceptable for element content). `html-attr` encodes every non-alphanumeric character as `&#xHH;`, and `js-string` as `\xHH`. Both follow the usual OWASP-style encoding guidance. `url` leaves exactly the RFC 3986 unreserved characters (`A-Z a-z 0-9 - . _ ~`) unchanged and encodes the rest as `%HH`. Recognised.
- **block-cipher-modes:** ECB, CBC (C_i = E(P_i XOR C_{i-1}), with C_{-1} = IV) and CTR (C_i = P_i XOR E(IV + i)) are the textbook modes. The cipher E is an affine toy. It is a bijection mod 256 because 5 is odd, but it is not secure, and the spec labels it a toy cipher. Recognised as modes; the cipher is a teaching device.
- **birthday-collision:** P(no collision) = product of (N − i)/N for i = 1 to k − 1 is the standard birthday bound. The half-up rule at 4 decimals is stated exactly. Recognised.
- **jwt-verify:** the checks follow RFC 7519 where they overlap: `alg` must be checked against an allowlist and `none` rejected (RFC 8725 guidance), `exp` is expired when `now >= exp` (RFC 7519 §4.1.4 requires the current time to be before `exp`), and `aud` may be a string or an array (RFC 7519 §4.1.3). The token format is a toy, not RFC 7519 (no base64url, a 3-digit hex MAC). The spec labels it toy. Recognised for the checks; the format is a teaching device.
- **session-lifecycle:** separate idle and absolute timeouts, with only `use` refreshing the idle timer. This matches common session-management guidance (OWASP). Recognised.
- **idor-ownership-check:** an object-level owner check that ignores the HTTP method is a simplification. The spec states it plainly. Recognised as an object-ownership check (OWASP API1), not a full policy check.
- **csrf-token-check:** the synchronizer-token pattern with safe GET requests and a token that must match on POST, PUT and DELETE. Recognised.

## Factual problems in the spec

1. **tls-handshake, client alert placement (minor).** The spec sends the client's `bad_certificate` alert after the server's `Finished (server)`. In RFC 8446 §4.4 the client validates the Certificate and CertificateVerify messages as they arrive, so a real client aborts before it has processed `Finished (server)`. The wire order is defensible, since the server flight is sent first, but the spec should say the client aborts on receiving the certificate. The round-trip count is unaffected. The JavaScript follows the spec, and the reference matches it. No change is made here.
2. **tls-handshake, no-common-group messages (clarity).** The spec's `messages` strings for this case are implied by the conventions text, not listed. The reference includes `alert: handshake_failure (from server)` as the last message. The spec should say so explicitly.
No other factual errors were found in the worked examples or the stated rules of the nine sections.

## Ambiguities where the spec is silent and the reference chose one reading

These choices could differ from the JavaScript without the random comparison noticing. The verifier passed on all of them.

1. Comma lists (`owners`, `requests`, `events`, `elements`): pieces are trimmed of spaces and empty pieces are dropped. Whitespace-only text is treated as empty.
2. stride-threat-model: a piece without exactly one `:` is malformed.
3. session-lifecycle: decreasing times throw. The spec says "must not decrease" but not that it is malformed.
4. idor-ownership-check: a duplicate id keeps its first owner. The spec says "each id may appear once" and does not define duplicates.
5. jwt-verify: NaN and Infinity in the header or payload are malformed (strict JSON). A boolean `exp` is malformed. Character codes are UTF-16 code units, as the spec says.
6. birthday-collision: returns `n / 10000` as a float. For k = 0 this is `0.0`.
7. Malformed input throws ValueError throughout. The spec only says this for some sections; the brief requires that inputs outside the form make `run` throw.

## Summary, complexity and pseudocode review

Not performed. The spec file contains no summaries, complexity strings or pseudocode, and those live in `site/algos/gaps-sec.js`, which the validator must not read. Count reviewed: 0. The main session should run a separate review of those fields.

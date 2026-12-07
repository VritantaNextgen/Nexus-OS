# Algorithm specs: gaps-sec

This spec is the only input for the independent reference in `tools/algo_ref/gaps-sec.py`. Each `## <id>` section gives the input keys, the result shape, the conventions and one worked example. Results are JSON. Frames are a teaching aid and are not part of any result.

## Shared conventions

**Text inputs.** Where an input is `text`, the value is the string the learner typed. Each section says what form is allowed. An input outside that form makes `run` throw; random inputs and tests never do.

**Printable ASCII.** Where a section says "printable ASCII", every character has a code from 32 (space) to 126 (`~`). Codes are the ASCII codes. Characters outside that range are an error.

**Letters and digits.** "Alphanumeric" means one of `A-Z`, `a-z`, `0-9`.

**Comma lists.** Text that is empty or only spaces is an empty list. Otherwise the text is split on commas, spaces around each piece are ignored, and each piece must match its section's form. An empty piece (from a doubled or trailing comma) is malformed, so `run` throws.

**Integers.** Every number in a result is a whole number, except the birthday probability, which is a decimal with 4 places (see that section). Round nothing else.

**Results.** Use `null` for "no answer". Arrays keep the order given by the section.

---

## tls-handshake

- **Input:**
  - `client`: one of `x25519`, `secp256r1`, `both`. The client's key shares: `x25519` means a key share for X25519 only, `secp256r1` for P-256 only, `both` for one key share each for X25519 and P-256.
  - `server`: one of `x25519`, `secp256r1`, `both`, `none`. The groups the server supports. `none` means the server supports neither group.
  - `cert`: one of `valid`, `invalid`. Whether the server certificate chain validates for the client.
- **Result:** an object with these keys:
  - `messages`: array of text, the messages in the order they are sent, using the exact strings listed below.
  - `round_trips`: integer, 1 or 2.
  - `group`: text, the negotiated group (`x25519` or `secp256r1`), or `null` if the handshake failed before a group was chosen.
  - `outcome`: text, `complete` or `failed`.
  - `alert`: text, `null`, `handshake_failure` or `bad_certificate`.
- **Conventions:**
  - The client always lists both groups as supported, in the order `x25519`, `secp256r1`. Its key shares are the groups named by `client`, in the same order.
  - The ClientHello message text is `ClientHello (key_share: G1, G2)`, where the G values are the key-share groups in the order above, separated by `, `. For example `ClientHello (key_share: x25519, secp256r1)` or `ClientHello (key_share: secp256r1)`.
  - Server preference order is `x25519` then `secp256r1`. Call a group **matched** when the client sent a key share for it and the server supports it.
  - If at least one group is matched, the server selects the first matched group in its preference order. No HelloRetryRequest is sent. Round trips = 1.
  - If no group is matched but the server supports some group the client listed, the server selects the first such group in its preference order (call it `cand`). It sends `HelloRetryRequest (selects cand)`. The client sends `ClientHello #2 (key_share: cand)`, a key share for `cand` only. The server then answers with `cand`. Round trips = 2.
  - If the server supports no group the client listed (`server` is `none`), the server sends `alert: handshake_failure (from server)` and stops. `group` is `null`, `round_trips` is 1, `outcome` is `failed`, `alert` is `handshake_failure`. In this case `messages` is exactly the ClientHello followed by that alert, and nothing else.
  - Otherwise, after the selected group is known, the server sends, in this order: `ServerHello (G)` where G is the selected group, `EncryptedExtensions`, `Certificate`, `CertificateVerify`, `Finished (server)`.
  - The client then checks the certificate. If `cert` is `invalid`, it sends `alert: bad_certificate (from client)` and stops: `outcome` is `failed`, `alert` is `bad_certificate`, `group` is the selected group. If `cert` is `valid`, it sends `Finished (client)`: `outcome` is `complete`, `alert` is `null`.
  - Round trips count server answers to the client's ClientHello messages: 1 for an answer, 2 when there was a HelloRetryRequest. Client alerts after the server flight do not add a round trip.
  - Simplification: this lab checks the whole server flight first and sends the client's `bad_certificate` alert after `Finished (server)`. A real client rejects a bad certificate as soon as it arrives, before that message. The order here is the lab's rule. The round-trip count and the outcome are the same either way.
- **Worked example:** input `client` = `x25519`, `server` = `secp256r1`, `cert` = `valid`. The X25519 key share is not matched, because the server does not support X25519. The server supports P-256, which is listed, so it sends a HelloRetryRequest. The second ClientHello carries a P-256 key share, and the handshake completes in 2 round trips. Result:
  `{"messages":["ClientHello (key_share: x25519)","HelloRetryRequest (selects secp256r1)","ClientHello #2 (key_share: secp256r1)","ServerHello (secp256r1)","EncryptedExtensions","Certificate","CertificateVerify","Finished (server)","Finished (client)"],"round_trips":2,"group":"secp256r1","outcome":"complete","alert":null}`

## stride-threat-model

- **Input:** `elements`, text. A comma-separated list of items `name:type`. Each name is 1 to 20 characters: a letter or digit, then letters, digits or spaces; surrounding spaces are removed. Type is one of `entity`, `process`, `store`, `flow`. Spaces around the colon and the comma are allowed. Empty text means no elements. Length at most 120 characters. A piece that does not match the form (for example, no colon, or two colons) is malformed, so `run` throws.
- **Result:** an array with one object per element, in list order. Each object has:
  - `name`: text, the name as typed (trimmed, case kept).
  - `type`: text, the type as typed.
  - `threats`: text, the applicable STRIDE letters in the order `S`, `T`, `R`, `I`, `D`, `E`, with no spaces.
- **Conventions:** the table below is the standard STRIDE-per-element table and is the only rule.

  | Element type | Applicable threats |
  |---|---|
  | entity | S, R |
  | process | S, T, R, I, D, E |
  | store | T, R, I, D |
  | flow | T, I, D |

  Letter meanings: S spoofing, T tampering, R repudiation, I information disclosure, D denial of service, E elevation of privilege. Elements are not de-duplicated; a repeated name gives two entries.
- **Worked example:** input `elements` = `Users DB:store, Login:flow`. The data store can suffer T, R, I, D, so `threats` is `TRID`. The data flow can suffer T, I, D, so `threats` is `TID`. Result:
  `[{"name":"Users DB","type":"store","threats":"TRID"},{"name":"Login","type":"flow","threats":"TID"}]`

## xss-output-encoding

- **Input:**
  - `text`: text, printable ASCII only, length 0 to 40.
  - `context`: one of `html-body`, `html-attr`, `js-string`, `url`.
- **Result:** an object `{"encoded": text, "replaced": integer}`. `replaced` is the number of input characters whose output differs from the character itself.
- **Conventions:** each character is encoded on its own, left to right, and the outputs are concatenated. Escaping tables:
  - `html-body`: `&` becomes `&amp;`, `<` becomes `&lt;`, `>` becomes `&gt;`, `"` becomes `&quot;`, `'` becomes `&#x27;`. Every other character is unchanged.
  - `html-attr` (inside a quoted attribute value): every character that is not alphanumeric becomes `&#x` followed by its code as two uppercase hex digits and `;`. Example: space becomes `&#x20;`, `=` becomes `&#x3D;`. Alphanumeric characters are unchanged.
  - `js-string` (inside a quoted JavaScript string literal): every character that is not alphanumeric becomes a backslash, `x`, and its code as two uppercase hex digits. Example: `'` becomes `\x27`, `(` becomes `\x28`. Alphanumeric characters are unchanged.
  - `url` (a query-string value): characters `A-Z`, `a-z`, `0-9`, `-`, `.`, `_`, `~` are unchanged. Every other character becomes `%` and its code as two uppercase hex digits. Example: space becomes `%20`, `/` becomes `%2F`.
  - Empty text gives `{"encoded":"","replaced":0}`.
- **Worked example:** input `text` = `a b/c`, `context` = `url`. The space (code 32) becomes `%20`. The slash (code 47) becomes `%2F`. `a`, `b`, `c` are unchanged. Result: `{"encoded":"a%20b%2Fc","replaced":2}`.

## block-cipher-modes

- **Input:**
  - `mode`: one of `ecb`, `cbc`, `ctr`.
  - `key`: integer from 0 to 255.
  - `iv`: integer from 0 to 255. For CBC it is the initial vector. For CTR it is the starting counter. For ECB it is not used.
  - `text`: text, printable ASCII only, length 0 to 16.
- **Result:** an object:
  - `cipher`: array of integers 0 to 255, one per character, in order.
  - `repeated_blocks`: integer, the number of positions `i` for which `cipher[i]` equals some `cipher[j]` with `j < i`.
- **Conventions:**
  - Toy cipher. Each block is one byte. The plaintext byte `P[i]` is the ASCII code of character `i`. The cipher is `E(x) = (5 × x + key) mod 256`. Only encryption is needed.
  - ECB: `feed = P[i]`, `out = E(feed)`, `C[i] = out`.
  - CBC: `prev` starts as `iv`. `feed = P[i] XOR prev`, `out = E(feed)`, `C[i] = out`, then `prev = C[i]`. XOR is the bitwise exclusive or of two bytes.
  - CTR: `feed = (iv + i) mod 256`, `out = E(feed)`, `C[i] = P[i] XOR out`. The plaintext is never fed into E.
  - Blocks are processed in order from 0. Empty text gives `cipher` = `[]` and `repeated_blocks` = 0.
- **Worked example:** input `mode` = `ecb`, `key` = 3, `iv` = 0, `text` = `ABAB`. `A` is 65, `B` is 66. E(65) = (325 + 3) mod 256 = 72. E(66) = (330 + 3) mod 256 = 77. The blocks are 65, 66, 65, 66, so the cipher is 72, 77, 72, 77. Positions 2 and 3 repeat positions 0 and 1, so `repeated_blocks` is 2. Result: `{"cipher":[72,77,72,77],"repeated_blocks":2}`.

## birthday-collision

- **Input:**
  - `space`: integer, N, from 2 to 1000.
  - `k`: integer, the number of random draws, from 0 to 300.
- **Result:** a number with at most 4 decimal places: the probability that at least two of the k draws are equal.
- **Conventions:**
  - Let `P = product of (N - i) / N` for `i` from 1 to `k - 1`. If `k` is 0 or 1 the product is empty and `P` = 1, so the result is 0.
  - If some factor has `N - i` at most 0 (that is, `i` reaches `N`), the product is 0. Treat every factor after it as 0 as well. Result 1 for any `k` above `N`.
  - Result = `1 - P`, computed exactly as a fraction, then rounded half up (a value exactly halfway rounds up) to 4 decimal places.
  - Exact method: with `den` = `N` to the power of the number of factors and `prodNum` = the product of the factors' numerators (using 0 once a factor is 0), the rounded value is `floor((2 × (den - prodNum) × 10000 + den) / (2 × den)) / 10000`. Use integer arithmetic only.
  - Floating-point rounding is not allowed in the reference.
- **Worked example:** input `space` = 4, `k` = 3. The factors are (4 - 1) / 4 = 3/4 and (4 - 2) / 4 = 2/4. Product = 6/16. So `1 - P` = 10/16 = 0.625 exactly. Result: `0.625`.
  - `space` = 365, `k` = 2 gives 1/365 = 0.00273..., which rounds to `0.0027`.

## jwt-verify

- **Input:**
  - `token`: text, length 0 to 160.
  - `secret`: text, length 0 to 16.
  - `aud`: text, the expected audience, length 0 to 16.
  - `now`: integer, the current time in seconds, from 0 to 2000000000.
- **Result:** an object `{"valid": boolean, "reason": text}`. `reason` is `ok` when valid, otherwise one of `malformed`, `alg-none`, `unsupported-alg`, `bad-signature`, `expired`, `wrong-audience`.
- **Conventions:**
  - Toy format (not real JWT encoding): a token is `header.payload.signature`, where the header and payload are plain JSON text (no base64) and the signature is 3 lowercase hex digits. The algorithm name accepted here is `TOY`.
  - Toy MAC: `toyMac(secret, input) = (sum of the character codes of secret + sum of the character codes of input) mod 4096`, written as 3 lowercase hex digits with leading zeros. The signing input is `header + "." + payload`, exactly the text as it appears in the token. This toy is not secure; it exists so the checks can be worked by hand.
  - Checks run in this order and stop at the first failure:
    1. **Split.** Split the token on `.`. It must give exactly 3 parts. The signature part may be empty. Otherwise `malformed`.
    2. **Parse.** `header` and `payload` must each be a JSON object (not an array, not null, not a scalar). If `payload` has an `exp` key, its value must be a JSON number; `null`, text, `true` or `false` is malformed. `NaN` and `Infinity` are not JSON, so a header or payload that contains them is malformed. Otherwise `malformed`.
    3. **Algorithm.** The header's `alg` must equal `TOY`. If `alg` is exactly `none`, the reason is `alg-none`. Any other value, or no `alg`, gives `unsupported-alg`.
    4. **Signature.** `signature` must equal `toyMac(secret, header + "." + payload)`. Otherwise `bad-signature`.
    5. **Expiry.** If `exp` is absent the check passes. Otherwise the token is expired when `now >= exp`, reason `expired`.
    6. **Audience.** `aud` in the payload is compared with the expected audience `aud`. If the payload's `aud` is a JSON array, it passes when the array contains the expected string. Otherwise it passes when the payload's `aud` equals the expected string exactly. A missing `aud` fails. Reason `wrong-audience`.
  - If every check passes, the result is `{"valid": true, "reason": "ok"}`.
  - A character code is the UTF-16 code unit value of that character. For ASCII text this is the ASCII code, which is all the random and test inputs use.
- **Worked example:** input `token` = `{"alg":"TOY"}.{"aud":"app","exp":100}.b40`, `secret` = `k`, `aud` = `app`, `now` = 50. Header codes sum to 1002, the dot to 46, the payload to 1725, the secret `k` to 107. Total 2880 = `0xB40`, so the signature matches. `exp` 100 is greater than `now` 50. The audience matches. Result: `{"valid":true,"reason":"ok"}`.
  - The same token with `secret` = `x` gives total 2893 = `0xB4D`, so the reason is `bad-signature`.

## session-lifecycle

- **Input:**
  - `events`: text, a comma-separated list of `time kind`, where time is a whole number of minutes from 0 and kind is one of `login`, `use`, `check`. A time smaller than the time before it is malformed, so `run` throws. Empty text means no events. Length at most 120 characters.
  - `idle`: integer, idle timeout in minutes, from 1 to 120.
  - `absolute`: integer, absolute lifetime in minutes, from 1 to 1440.
- **Result:** an object:
  - `accepted`: array of the 0-based indices of the accepted events, in order.
  - `ended_at`: integer or `null`. The expiry time of the session that is current after the last event, if that session has expired by the time of the last event; otherwise `null`.
- **Conventions:**
  - A session is a record with `start` and `last` (last activity). Track whether it has ended.
  - For each event at time `t`, in order: if a session exists and has not ended, compute `expiry = min(last + idle, start + absolute)`. If `t >= expiry`, the session ends with `endAt = expiry`.
  - Then handle the event:
    - `login`: a new session starts with `start = last = t`. The event is accepted. Any earlier session is replaced.
    - `use` or `check` with no session, or with an ended session: rejected.
    - `use` with an active session: accepted, and `last = t`.
    - `check` with an active session: accepted, `last` unchanged.
  - `ended_at` is `endAt` of the current session if it ended; otherwise `null`. An idle limit reached exactly at `t` (that is, `t = last + idle`) counts as expired.
  - Times are compared as integers. Empty events give `{"accepted":[],"ended_at":null}`.
- **Worked example:** input `events` = `0 login, 8 use, 16 use, 24 use`, `idle` = 10, `absolute` = 20. Login at 0 starts with `last` 0. At 8, expiry = min(0 + 10, 0 + 20) = 10; 8 is below it, so `use` is accepted and `last` = 8. At 16, expiry = min(18, 20) = 18, accepted, `last` = 16. At 24, expiry = min(26, 20) = 20, and 24 is at least 20, so the session ends at 20 and the `use` is rejected. Result: `{"accepted":[0,1,2],"ended_at":20}`.

## idor-ownership-check

- **Input:**
  - `owners`: text, a comma-separated list of `id=user`. An id is 1 to 8 letters or digits, a user is 1 to 12 lowercase letters. An id listed twice is malformed, so `run` throws. Empty text means no objects. Length at most 120.
  - `requests`: text, a comma-separated list of `user METHOD id`, where user is 1 to 12 lowercase letters, METHOD is `GET`, `PUT` or `DELETE`, and id is 1 to 8 letters or digits. Empty text means no requests. Length at most 160.
  - `mode`: one of `owner` (check ownership), `none` (no object check).
- **Result:** an object:
  - `decisions`: array of `"allow"` or `"deny"`, one per request, in order.
  - `foreign_allowed`: integer, the number of allowed requests whose user is not the owner of the object.
- **Conventions:**
  - Ids are compared as text. An id that does not appear in `owners` means the object does not exist.
  - A request for a missing object is denied in both modes.
  - In `owner` mode, a request is allowed when the object exists and its owner equals the user. The method does not matter.
  - In `none` mode, a request is allowed when the object exists, whoever asks.
  - `foreign_allowed` counts allowed requests on existing objects whose owner is not the requesting user.
- **Worked example:** input `owners` = `1=ann, 2=ben`, `requests` = `ann GET 1, ben GET 1, ann PUT 2`, `mode` = `none`. All three objects exist, so all requests are allowed. `ben GET 1` is on Ann's object and `ann PUT 2` is on Ben's object, so `foreign_allowed` is 2. Result: `{"decisions":["allow","allow","allow"],"foreign_allowed":2}`. In `owner` mode the same input gives `["allow","deny","deny"]` and 0.

## csrf-token-check

- **Input:**
  - `session`: text, the session's secret token, 1 to 16 letters or digits.
  - `requests`: text, a comma-separated list of `METHOD token`, where METHOD is `GET`, `POST`, `PUT` or `DELETE`, and token is 1 to 16 letters or digits, or `-` meaning no token is sent. Empty text means no requests. Length at most 160.
  - `mode`: one of `check` (synchronizer token check), `none` (no check).
- **Result:** an object:
  - `decisions`: array of `"allow"` or `"deny"`, one per request, in order.
  - `forged_allowed`: integer, the number of allowed state-changing requests (POST, PUT, DELETE) whose token does not equal the session token. A `-` token never equals it.
- **Conventions:**
  - Tokens are compared exactly and case-sensitively.
  - `GET` is safe: it is always allowed, whatever token it carries.
  - In `check` mode, a POST, PUT or DELETE is allowed only when its token equals the session token.
  - In `none` mode, every POST, PUT and DELETE is allowed.
  - Tokens sent with a GET are ignored.
- **Worked example:** input `session` = `s3cr3t`, `requests` = `GET -, POST s3cr3t, POST -, PUT S3CR3T`, `mode` = `check`. GET is allowed. `POST s3cr3t` matches, so it is allowed. `POST -` has no token, so it is denied. `PUT S3CR3T` differs by case, so it is denied. Result: `{"decisions":["allow","allow","deny","deny"],"forged_allowed":0}`. In `none` mode the same input gives four allows and `forged_allowed` 2 (the `POST -` and the `PUT S3CR3T`).

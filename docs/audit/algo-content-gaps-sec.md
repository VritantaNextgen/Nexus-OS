# Algorithm Lab content audit: gaps-sec

Scope: learner-facing text in `site/algos/gaps-sec.js` and `docs/algo_specs/gaps-sec.md`. Logic, results, tests, gen and input keys were not changed.

Verification: `python3 tools/verify_algos.py --files gaps-sec.js` PASS (node half PASS; 9 algorithms, 44 tests, 270 random runs; 347 reference comparisons PASS). `tools/algo_ref/gaps-sec.py` is present, so the reference comparison ran.

Note on this record: the original text of each edit was not saved to a diff, so entries describe the change from the editing log and the current text. Counts are approximate.

## Factual fixes

1. **TLS summary**: a TLS 1.3 handshake sets up keys for one connection; key shares go in the ClientHello; the certificate signature proves the server holds the key. When no key share fits, a HelloRetryRequest costs an extra round trip.
2. **STRIDE summary**: six threat types, each applied only to the element kinds it can really hit; a data-flow diagram is a brainstorming checklist, not a full risk analysis.
3. **XSS / output-encoding summary**: encoding depends on the context (HTML body, quoted attribute, JavaScript string, URL); encoding for one context does not protect another.
4. **block-cipher-modes summary**: ECB encrypts each block alone, so equal plaintext blocks show equal ciphertext blocks. CBC needs an IV; CTR turns the cipher into a keystream. Stated as a toy cipher, not for real data.
5. **birthday summary**: the collision chance is one minus the product of (1 − i/N); about 1.177 × √N draws gives roughly even odds.
6. **JWT summary (required limitation)**: says the lab uses plain JSON instead of base64url-encoded JSON, and a keyed sum of character codes instead of HMAC-SHA-256. It is a toy, not secure, and the checks around the signature are the lesson. The checks taught are: expected shape, reject "none", recompute and compare, then exp and aud.
7. **session summary**: idle timeout and absolute timeout; the session ends at the earlier of the two; only activity extends the idle timer.
8. **IDOR summary**: the server must check ownership or permission on every request, with denial as the default; the lab can run requests with the check on or off.
9. **CSRF summary**: a synchronizer token the cross-site page cannot read, and SameSite cookie settings as a second layer.

Approximate count: 9 factual fixes.

## Index fixes (frame `line`)

10. **JWT rejection frames**: calls that reject before the final line used `fin(6, ...)`. Changed to `fin(-1, ...)` (before/after index) in six calls. The accept frame at line 468 keeps `fin(6, ...)` because it runs after all six pseudocode checks, which is correct.

Verified in the current file.

## Clarity fixes

11. **Session event labels**: "Event N (kind)", numbered from 0, to match the frame indices a learner sees.
12. **Spec, Common conventions**: comma lists defined once.
13. **Spec, TLS**: no-common-group messages and a simplified alert-order bullet.
14. **Spec, STRIDE**: a piece that does not match the form is malformed, so `run` throws.
15. **Spec, birthday**: k of 1 or less gives 0.
16. **Spec, JWT**: exp must be a number; NaN and Infinity are rejected as malformed.
17. **Spec, session**: a time smaller than the time before it is malformed, so `run` throws.
18. **Spec, IDOR**: an id listed twice is malformed, so `run` throws.
19. **Summaries and notes**: TLS, STRIDE, XSS, block-cipher-modes, birthday, JWT, session, IDOR and CSRF wording tightened.

Approximate count: about 14 clarity fixes (summaries and spec combined).

## Flagged for the main session (logic, not edited)

- **Malformed-input alignment.** The spec now says duplicate ids and decreasing times are malformed (throw), matching the JS. The reference comparison passed on the cases tested. Confirm `tools/algo_ref/gaps-sec.py` handles the same edge cases.
- **Toy signature wording.** The lab's "signature" is a toy keyed sum. The summary says so. Any future JWT content should keep that qualifier.

## Not changed

Pseudocode lines, results, presets, tests, gen and input keys; `engine.js`, `examples.js`, other groups' files, and `tools/`.

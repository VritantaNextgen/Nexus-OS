# Algorithm Lab content audit: security-systems

Scope: learner-facing text in `site/algos/security-systems.js` and `docs/algo_specs/security-systems.md`. Logic, results, tests, gen and input keys were not changed.

Verification: `python3 tools/verify_algos.py --files security-systems.js` PASS (node half PASS; 10 algorithms, 49 tests, 300 random runs; 385 reference comparisons PASS).

Note on this record: the original text of each edit was not saved to a diff, so entries describe the change from the editing log and the current text. Counts are approximate.

## Factual fixes

1. **TOTP summary**: cites RFC 6238, uses 30-second steps from the Unix epoch, HMAC-SHA-1, and dynamic truncation to 6 digits.
2. **cert-chain summary**: states the keys are tiny toy RSA and that the "digest" is a sum of character codes, not a cryptographic hash, so it is forgeable. Frame note reads "Opening the signature (sig^17 mod n)".
3. **password-entropy summary**: entropy is L × log2(N) bits, with the pool sizes for each character class. The guess count is about 2^(bits − 1), and the summary notes the model is for random passwords only.
4. **firewall summary**: rules are checked top to bottom; the first match decides; default is deny. Models only protocol and port.
5. **firewall packet note**: reads "goes to <proto> port <n>".
6. **rbac summary**: permissions go to roles; checks stop at the first grant; roles are flat (no inheritance).
7. **BLP summary**: no read up (simple security rule) and no write down (star rule); covert channels are not covered.
8. **SQL summary**: explains the quote-escape failure and why a parameter keeps the value as data.
9. **risk-matrix summary**: likelihood × impact from 1 to 25, with bands; states the bands are a teaching choice.
10. **log-timeline summary**: three failures within five minutes raise an alert; the summary says a careful attacker can spread attempts to avoid it.
11. **rate-limit (lockout) summary**: three wrong passwords lock the account, each lock doubles, and a correct password resets; lockouts can be abused.

Approximate count: 11 factual fixes (items 1-11 covered summaries that were edited; the wording above is the current text).

## Clarity fixes

12. **Summaries**: wording tightened across firewall, rbac, BLP, TOTP, cert-chain, risk-matrix, password-entropy, log-timeline, SQL and rate-limit.
13. **Password frame note**: "possible characters" wording made consistent with the summary, and the guess-bits explanation simplified.
14. **Spec, Common conventions**: added whitespace splitting and the "Extra words" rule (extra words after a valid entry are ignored), matching the JS.
15. **Spec, firewall**: a malformed rule is described and `run` throws.
16. **Spec, BLP**: subjects and objects have separate namespaces; an entry with an invalid level is skipped and so does not define its name.
17. **Spec, password**: input is split on whitespace.
18. **Spec, log-timeline**: any word may name the event; only login-fail events count.

Approximate count: about 18 clarity fixes (summaries and spec combined).

## Flagged for the main session (logic and reference, not edited)

- **Extra words.** The JS ignores extra words after a valid entry. `tools/algo_ref/security-systems.py` throws on them. The spec follows the JS. The reference should be updated, or the JS changed by its owner.
- **Password splitting.** The JS splits on whitespace (`/\s+/`). The reference splits on spaces only. The spec now says whitespace. Align the reference.

## Not changed

Pseudocode lines, results, presets, tests, gen and input keys; `engine.js`, `examples.js`, other groups' files, and `tools/`.

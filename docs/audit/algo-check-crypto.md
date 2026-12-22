# Algorithm check: crypto group

Validator: independent Python references in `tools/algo_ref/crypto.py`, written from `docs/algo_specs/crypto.md` alone. The JavaScript (`site/algos/crypto.js`) was not opened and was not edited.

## Run

- Command: `python3 tools/verify_algos.py --files crypto.js`
- Result: `algorithms=15 files=1 frames=11231 tests=62 random-runs=450`, `PASS (node half)`, `reference comparisons: 561`, `PASS`.
- Disagreements: **none**. No reference was changed in response to a verifier run, and no verdict on the JavaScript was needed.

## Algorithms checked (15 of 15)

caesar, vigenere, frequency-analysis, xor-otp, columnar-transposition, modexp, rsa, diffie-hellman, feistel, aes-round, sha256, merkle-tree, hmac, base64, password-hashing.

Every catalogue entry in the `crypto` group has a REF. The verifier fails an algorithm that has no REF or CHECK, so none was skipped.

## Independence and self-checks (run before the verifier)

Scratch script: `/tmp/algo-crypto-validator/selfcheck.py`.

- **Spec worked examples:** every worked example and "other tests" value in the spec was reproduced by `tools/algo_ref/crypto.py`. This covers caesar, vigenere, frequency-analysis, xor-otp, columnar-transposition (including the HELLO/AB padding and the ATTACK/BAB tie case), modexp, rsa, diffie-hellman, feistel, aes-round, sha256, hmac, merkle-tree, base64 and password-hashing. Count: 33 spec checks, all OK.
- **AES-128:** the reference is its own FIPS-197 implementation. It reproduces FIPS-197 C.1 (`69c4e0d86a7b0430d8cdb78070b4c55a`) and the Appendix B vector. It was cross-checked against the `cryptography` package (50.0.1, installed) on 300 random key/plaintext pairs: all match.
- **SHA-256 and HMAC:** the reference uses `hashlib.sha256`, and HMAC is computed by hand and asserted equal to the `hmac` module. Both agree with the stdlib on 200 random inputs (0 mismatches). RFC 4231 test cases 1, 2 and 6 and the empty-key case match.
- **PBKDF2:** the `us` chain is computed by hand, and the final key is asserted equal to `hashlib.pbkdf2_hmac`.
- **Base64:** the encoding is asserted equal to the `base64` module on the spec inputs.

## Comparisons

The verifier ran 561 reference comparisons across the 15 algorithms: presets, the JavaScript's own tests (62 in total for the group), and 450 random runs. All 561 agreed.

## Spec observations (no disagreement)

1. **Case conversion is not pinned down for non-ASCII letters.** The cipher sections say "convert to upper case" but the spec only defines A to Z for the letter ciphers. The REF upper-cases ASCII a to z only. A character such as `ß`, which JavaScript's `toUpperCase()` expands to `SS`, would change length under a different reading. No disagreement was observed, but the spec should say "ASCII upper-case" to remove the ambiguity.
2. **Summary, complexity and pseudocode were not reviewed.** The brief asks for these to be checked in the spec, but `docs/algo_specs/crypto.md` contains no summary, complexity or pseudocode text. They live only in the JavaScript, which this validator was not allowed to read. This review step is therefore not done for the crypto group, and it needs a separate check by someone who may read `site/algos/crypto.js`.

## Verdicts

- JavaScript wrong: 0
- Reference fixed: 0 after the verifier run. During the self-checks my own first draft of the RSA helper and the AES round were correct on the first run, so no fixes were needed.
- Spec ambiguous: 1 (observation 1 above, no failing input).

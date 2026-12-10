# Algorithm Lab content audit: crypto

Scope: learner-facing text in `site/algos/crypto.js` and `docs/algo_specs/crypto.md`. Logic, results, tests, gen and input keys were not changed.

Verification: `python3 tools/verify_algos.py --files crypto.js` PASS (node half PASS; 15 algorithms, 62 tests, 450 random runs; 561 reference comparisons PASS).

Note on this record: the original text of each edit was not saved to a diff, so entries below describe the change from the editing log and the current text. Counts are approximate.

## Factual fixes

1. **caesar summary**: now says the cipher is broken and must not protect real data. Current text: "This cipher is broken, so never use it to protect real data."
2. **xor-otp summary**: states the one-time pad conditions (truly random key, as long as the message, used once, kept secret) and the perfect-secrecy property. The conditions were missing before.
3. **aes key-schedule note**: corrected how each round key is built from the previous one (rotate, substitute, XOR with a round constant for the first new word; each later new word is XORed with the word four places back).
4. **sha256 frame note**: the constants are the first 32 bits of the fractional parts of the square roots of the first eight primes.
5. **hmac final frame note**: the last step hashes K0 XOR opad followed by the inner digest, and the result is the tag.
6. **password summary**: current PBKDF2-HMAC-SHA-256 guidance is hundreds of thousands of iterations. The earlier figure was out of date.
7. **DH summary**: now states that plain Diffie-Hellman is open to man-in-the-middle attack without authentication, and that real groups are far larger than the toy prime.
8. **feistel summary**: corrected the description of the toy round structure.
9. **rsa summary**: states that textbook RSA with no padding is insecure and that OAEP (encryption) and PSS (signatures) are the real schemes.

Approximate count: 9 factual fixes.

## Index fixes (frame `line`)

10. **xor decrypt frame**: `line: 4` changed to `line: 3`, the line that performs the XOR with the key.
11. **base64 padding frame**: was always line 2. Now line 2 when the last group is full (emit 4) and line 3 otherwise, with a note giving the byte count and the number of padding signs.

Both were verified in the current file.

## Clarity fixes

12. **Spec, Common conventions**: added the rule "Upper case means ASCII upper case only."
13. **Spec, caesar, vigenere, frequency counts and plain lines**: wording made ASCII-only to match the rule.
14. **Summaries**: toy primitives (Caesar, Vigenere, toy RSA, toy DH, toy Feistel, 8-bit toy block cipher) are labelled as toys.
15. **Summaries and notes**: sentences shortened and tightened so each names one idea; meaning unchanged.

Approximate count: about 14 clarity fixes (spec and JS combined).

## Flagged for the main session (logic, not edited)

- **Upper-casing mismatch.** `crypto.js` calls the full `toUpperCase()` in four places (about lines 15, 172, 254 and 270). The spec now says ASCII only. The two agree for ASCII input and differ for other letters. Left unchanged because it is a logic change. Decide which behaviour is intended and align the other side.

## Not changed

Pseudocode lines, results, presets, tests, gen and input keys; `engine.js`, `examples.js`, other groups' files, and `tools/`.

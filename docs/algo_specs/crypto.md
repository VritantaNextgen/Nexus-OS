# Crypto group: specification

This file is the contract for `site/algos/crypto.js`. A second implementer should be able to produce the same `result` for every input from this file alone. Every input below is bounded, and every algorithm is deterministic.

Toy sizes: RSA and Diffie-Hellman use small primes so every number can be checked by hand. Real keys are 2048 bits or more. The Feistel round function is a toy and is not secure.

## Common conventions

- **Text** means a string. In the byte-oriented algorithms (`xor-otp`, `sha256`, `hmac`, `merkle-tree`, `base64`, `password-hashing`) each character is one byte, so its code must be 0 to 255; a larger code makes the result `null`. The letter ciphers (`caesar`, `vigenere`, `frequency-analysis`, `columnar-transposition`) read only A to Z and copy every other character unchanged. **Upper case means ASCII upper case only:** the characters `a` to `z` become `A` to `Z`, and every other character (including any non-ASCII letter such as `é` or `ß`) is left exactly as it is. Where a cipher says `clean`, it means: convert `a` to `z` to upper case (ASCII only), then delete every character that is not A to Z. A non-ASCII letter is therefore never counted or shifted by a letter cipher.
- **Indexing** is 0-based everywhere (positions, bits, columns, rounds start at 1 only where stated).
- **Hex** output is lowercase, two digits per byte, no separators.
- **32-bit words** are unsigned and big-endian. Additions are taken mod 2^32. A word is written as 8 lowercase hex digits.
- **Null:** `null` means "no answer" (invalid input). Never `undefined`.
- **Empty input:** an empty text is a valid input, and each algorithm says what it returns.
- **Integers:** every number in a result is an integer or a string or a boolean. No rounding applies.
- **Lists** keep their order. A list named by an algorithm is in the order given there.

---

## caesar

Algorithm: Caesar shift on A to Z. Other characters are copied unchanged.

**Input:**
- `text`: text, at most 30 characters, may be empty.
- `shift`: integer, 0 to 25.

**Result:** `{ "cipher": string, "tries": [26 strings] }`
- `cipher`: `text` with each ASCII letter `a` to `z` converted to upper case (see the upper-case rule above), then each letter A to Z replaced by the letter `shift` places later, wrapping from Z to A. Every other character is copied.
- `tries[k]` for k = 0..25: the `cipher` with each letter moved back by k places (wrapping), non-letters copied. The list has exactly 26 entries.

**Conventions:**
- Letter value: A = 0, ..., Z = 25. New value = (value + shift) mod 26.
- Upper-casing happens before shifting, so `z` with shift 1 gives `A`.
- Empty text: `cipher` is `""` and every try is `""`.

**Worked example:** `text = "ABC"`, `shift = 3`. Each letter moves 3 on: A to D, B to E, C to F. `cipher = "DEF"`. `tries[3]` moves back 3 and gives `"ABC"`. `tries[0] = "DEF"`, `tries[1] = "CDE"`, `tries[25] = "EFG"`.
- Result: `{"cipher": "DEF", "tries": ["DEF", "CDE", "BCD", "ABC", "ZAB", "YZA", "XYZ", "WXY", "VWX", "UVW", "TUV", "STU", "RST", "QRS", "PQR", "OPQ", "NOP", "MNO", "LMN", "KLM", "JKL", "IJK", "HIJ", "GHI", "FGH", "EFG"]}`.

---

## vigenere

Algorithm: Vigenère cipher on letters with a repeating key word.

**Input:**
- `text`: text, at most 30 characters, may be empty.
- `key`: text, at most 8 characters.

**Result:** `{ "cipher": string, "shifts": [int, ...] }`, or `null` when the cleaned key is empty.
- Clean both `text` and `key` (convert `a` to `z` to upper case, ASCII only, then keep only A to Z). Let `P` be the cleaned text, length `L`, and `K` the cleaned key, length `k`.
- `shifts[i]` = value of `K[i mod k]`, for i = 0..L-1. The list has L entries.
- `cipher` = for each i, the letter `(value(P[i]) + shifts[i]) mod 26`, joined in order. Empty when L = 0.

**Conventions:** only letters count, so spaces and punctuation are removed before the key is applied. The key does not advance on removed characters.

**Worked example:** `text = "ATTACKATDAWN"`, `key = "LEMON"`. Shifts repeat L, E, M, O, N: `[11,4,12,14,13,11,4,12,14,13,11,4]`. Letters: A+11 = L, T+4 = X, T+12 = F, A+14 = O, C+13 = P, and so on. `cipher = "LXFOPVEFRNHR"`.

---

## frequency-analysis

Algorithm: frequency analysis of a single shift cipher, with the shift guessed from the most common letter.

**Input:**
- `cipher`: text, at most 40 characters, may be empty.

**Result:** `{ "counts": [26 ints], "top": string or null, "shift": int or null, "plain": string }`
- `counts[k]`: how many times letter k (A = 0) occurs in `cipher`, with ASCII `a` to `z` counted as `A` to `Z`. Non-letters, including non-ASCII letters, are not counted. The list has exactly 26 entries.
- `top`: the letter with the highest count. Ties: the letter that comes first in the alphabet. `null` if there are no letters.
- `shift` = (index of `top` − 4) mod 26, because E (index 4) is the guessed plain letter. `null` if there are no letters.
- `plain`: each ASCII letter of `cipher` moved back by `shift`, written in upper case. Every other character is copied unchanged. If there are no letters, `plain` is `""`.

**Conventions:** the guess is the most common letter only. It does not check the result. A short text can give a wrong guess.

**Worked example:** `cipher = "HHHXJ"`. Counts: H = 3, J = 1, X = 1, all others 0. `top = "H"` (index 7). `shift = (7 − 4) mod 26 = 3`. Moving back by 3: H to E, X (23) to U (20), J (9) to G (6). `plain = "EEEUG"`.
- Result: `{"counts": [0,0,0,0,0,0,0,3,0,1,0,0,0,0,0,0,0,0,0,0,0,0,0,1,0,0], "top": "H", "shift": 3, "plain": "EEEUG"}`.

---

## xor-otp

Algorithm: XOR cipher with a repeating key. With a random key as long as the text and used once, this is a one-time pad.

**Input:**
- `text`: text, at most 20 characters, may be empty. Each character is one byte (code 0 to 255).
- `key`: text, at most 12 characters, must have at least one character.

**Result:** `{ "hex": string, "bytes": [int, ...], "back": string }`, or `null` when `key` is empty or a character code is above 255.
- `bytes[i]` = `text` code i XOR `key` code (i mod key length). The list has one entry per text character.
- `hex` = the bytes written as two lowercase hex digits each. `""` when the text is empty.
- `back` = the bytes XORed with the same key again, as characters. It always equals `text`.

**Conventions:** XOR is done bit by bit on 8-bit values. The key repeats; it does not reset to the start of the text.

**Worked example:** `text = "Hi"`, `key = "k"`. `H` = 72 = 01001000 and `k` = 107 = 01101011. XOR = 00100011 = 35. `i` = 105 = 01101001, XOR 01101011 = 00000010 = 2. `bytes = [35, 2]`, `hex = "2302"`, `back = "Hi"`.

---

## columnar-transposition

Algorithm: columnar transposition. Letters are written in rows and read out by column in key order.

**Input:**
- `text`: text, at most 32 characters, may be empty.
- `key`: text, at most 6 characters.

**Result:** `{ "cipher": string, "order": [int, ...] }`, or `null` when the cleaned key is empty.
- Clean `text` and `key` (A to Z only). Let `k` be the cleaned key length and `P` the cleaned text.
- Rows: `ceil(len(P) / k)` rows (0 rows if `P` is empty). Fill them left to right, top to bottom. Pad the last row with `X` so every row has `k` letters.
- `order`: column indices 0..k-1 sorted by the key letter in that column (A before Z). Ties: the column with the lower index comes first. This list always has k entries.
- `cipher`: for each column in `order`, read the column's letters from top to bottom, and join all of them.

**Worked example:** `text = "ATTACKATDAWN"`, `key = "ZEBRAS"`. Rows: `ATTACK` / `ATDAWN`. Columns 0..5: AA, TT, TD, AA, CW, KN. Key letters sorted: A (col 4), B (col 2), E (col 1), R (col 3), S (col 5), Z (col 0). `order = [4, 2, 1, 3, 5, 0]`. `cipher = "CW" + "TD" + "TT" + "AA" + "KN" + "AA" = "CWTDTTAAKNAA"`.

**Other tests:** `"HELLO"` with `"AB"` pads to `HELLOX`, rows `HE / LL / OX`, `order = [0, 1]`, `cipher = "HLOELX"`. `"ATTACK"` with `"BAB"` has ties: `order = [1, 0, 2]`, `cipher = "TCAATK"`.

---

## modexp

Algorithm: modular exponentiation by square and multiply, reading the exponent from its lowest bit upward.

**Input:**
- `base`: integer, 0 to 999.
- `exp`: integer, 0 to 1000.
- `mod`: integer, 2 to 9999.

**Result:** `{ "value": int, "bases": [int, ...] }`
- `value` = base^exp mod `mod`, in 0..mod−1.
- `bases`: one entry per bit of `exp` (the bit length, lowest bit first). Entry i is the value of `base^(2^i) mod mod` used in step i. `bases` is `[]` when `exp` is 0.

**Procedure (exact):** `b = base mod mod`, `r = 1 mod mod`, `e = exp`. While `e > 0`: if `e` is odd, `r = r × b mod mod`; then record `b` in `bases`; then `b = b × b mod mod` and `e = floor(e / 2)`. The result is `r`.

**Conventions:** in step i the recorded `b` is recorded before it is squared. When `exp` is 0, `value` is 1 mod `mod`, which is 1 because `mod` is at least 2.

**Worked example:** `base = 4`, `exp = 13`, `mod = 497`. Bits of 13 from the lowest: 1, 0, 1, 1. Steps: b = 4, 16, 256, 429 (the last is 256² mod 497). r: 1·4 = 4, then 4·256 mod 497 = 30, then 30·429 mod 497 = 445. `value = 445`, `bases = [4, 16, 256, 429]`.

---

## rsa

Algorithm: toy RSA key generation, encryption, decryption and signing.

**Input:**
- `p`: integer, 2 to 97. Must be prime.
- `q`: integer, 2 to 97. Must be prime and different from `p`.
- `e`: integer, 0 to 65537. `0` means choose automatically. Any other value is used as given.
- `msg`: integer, 0 to 9408. Must be smaller than `n`.

**Result:** `{ "n", "phi", "e", "d", "cipher", "decrypted", "signature", "verified" }` (all integers except `verified`, which is a boolean), or `null` when there is no answer.

Null cases (any one gives `null`): `p` or `q` is not prime, or `p = q`; `msg ≥ n`; `e` is `0` and no candidate works; `e` is given and is not `1 < e < φ` with `gcd(e, φ) = 1`.

**Conventions:**
- `n = p × q`, `phi = (p − 1) × (q − 1)`.
- Automatic `e`: the first of 3, 5, 17, 257, 65537 that satisfies `1 < e < phi` and `gcd(e, phi) = 1`. If none does, the result is `null`.
- `d` is the unique integer in 1..phi−1 with `e × d mod phi = 1`.
- `cipher = msg^e mod n`. `decrypted = cipher^d mod n`, which equals `msg`.
- `signature = msg^d mod n`. `verified` is true when `signature^e mod n = msg`.

**Worked example:** `p = 3`, `q = 11`, `e = 0`, `msg = 2`. `n = 33`, `phi = 20`. Candidate 3: `gcd(3, 20) = 1`, so `e = 3`. `d = 7` (since 3 × 7 = 21 = 1 mod 20). `cipher = 2^3 mod 33 = 8`. `decrypted = 8^7 mod 33 = 2`. `signature = 2^7 mod 33 = 29`. Check: `29^3 mod 33 = 2`, so `verified = true`.
- Result: `{"n": 33, "phi": 20, "e": 3, "d": 7, "cipher": 8, "decrypted": 2, "signature": 29, "verified": true}`.

---

## diffie-hellman

Algorithm: Diffie-Hellman key exchange between Alice and Bob.

**Input:**
- `p`: integer, 2 to 97. Must be prime.
- `g`: integer, 2 to 96.
- `a`: integer, 1 to 96 (Alice's secret).
- `b`: integer, 1 to 96 (Bob's secret).

**Result:** `{ "alice": int, "bob": int, "key": int }`, or `null` when `p` is not prime, or `g` is not in 2..p−1, or `a` or `b` is not in 1..p−2.
- `alice = A = g^a mod p`, `bob = B = g^b mod p`.
- `key` = `B^a mod p`, which is Alice's computed key. It equals `A^b mod p`, Bob's computed key.

**Conventions:** a and b are secrets, so they are never part of the result beyond the inputs. Modular powers use the square-and-multiply procedure of `modexp`, reading the exponent from its lowest bit.

**Worked example:** `p = 23`, `g = 5`, `a = 6`, `b = 15`. `A = 5^6 mod 23 = 8`. `B = 5^15 mod 23 = 19`. Alice: `19^6 mod 23 = 2`. Bob: `8^15 mod 23 = 2`. Result: `{"alice": 8, "bob": 19, "key": 2}`.

---

## feistel

Algorithm: Feistel network with a toy round function, 8-bit blocks and 4-bit round keys.

**Input:**
- `block`: integer, 0 to 255.
- `key`: integer, 0 to 15.
- `rounds`: integer, 1 to 8.

**Result:** `{ "cipher": int, "back": int, "after": [[L, R], ...] }`
- `cipher`: encrypted block, 0..255.
- `back`: the result of decrypting `cipher`. It equals `block`.
- `after`: the pair (L, R) after each encryption round, in round order. It has `rounds` entries.

**Conventions:**
- Split: `L = floor(block / 16)` (high 4 bits), `R = block mod 16` (low 4 bits).
- Round key: `K_i = (key + i) mod 16` for round i = 1..rounds.
- Round function: `F(x, K) = (x × x + K) mod 16`.
- Encryption, round i: `(L, R) = (R, L XOR F(R, K_i))`. XOR is on 4-bit values.
- No swap after the last round.
- `cipher = 16 × L + R`.
- Decryption: start from `(L, R)` of the cipher. For round i = rounds down to 1: `F = F(L, K_i)`, then `(L, R) = (R XOR F, L)`. `back = 16 × L + R`.

**Worked example:** `block = 90`, `key = 3`, `rounds = 2`. Split: L = 5, R = 10. Round 1: K = 4, F = (10 × 10 + 4) mod 16 = 8. New (L, R) = (10, 5 XOR 8 = 13). Round 2: K = 5, F = (13 × 13 + 5) mod 16 = 14. New (L, R) = (13, 10 XOR 14 = 4). `cipher = 16 × 13 + 4 = 212`. Decrypt round 2 (K = 5, F = 14): (L, R) = (4 XOR 14 = 10, 13). Round 1 (K = 4, F = 8): (13 XOR 8 = 5, 10), so `back = 90`.
- Result: `{"cipher": 212, "back": 90, "after": [[10, 13], [13, 4]]}`.

---

## aes-round

Algorithm: AES-128 encryption of one 16-byte block (FIPS-197), with its key schedule.

**Input:**
- `key`: text of exactly 32 hexadecimal digits (upper or lower case), 16 bytes.
- `plaintext`: text of exactly 32 hexadecimal digits, 16 bytes.

**Result:** `{ "ciphertext": string }` (32 lowercase hex digits), or `null` when `key` or `plaintext` is not exactly 32 hex digits.

**Conventions:**
- **State layout:** byte number n of the input (0..15) goes to row `n mod 4`, column `floor(n / 4)`. The index of a state byte is `row + 4 × column`. The output is read the same way.
- **S-box:** for each byte x, take its inverse in GF(2^8) (modulus x^8 + x^4 + x^3 + x + 1 = 0x11b; the inverse of 0 is 0). Then apply the affine map: `s = b XOR rotl1(b) XOR rotl2(b) XOR rotl3(b) XOR rotl4(b) XOR 0x63`, where `rotl` rotates an 8-bit value left. S(0x00) = 0x63.
- **SubBytes:** every byte is replaced by `S[byte]`.
- **ShiftRows:** new row r, column c = old row r, column (c + r) mod 4. Row 0 does not move.
- **MixColumns:** each column `(a0, a1, a2, a3)` becomes `(a0 ^ t ^ xt(a0 ^ a1), a1 ^ t ^ xt(a1 ^ a2), a2 ^ t ^ xt(a2 ^ a3), a3 ^ t ^ xt(a3 ^ a0))` with `t = a0 ^ a1 ^ a2 ^ a3`. `xt(x) = (x << 1) XOR 0x1b` if the top bit of x is set, else `x << 1`, kept to 8 bits. Rounds 1 to 9 only.
- **AddRoundKey:** XOR each state byte with the byte of the same index in the round key.
- **Key schedule:** words w0..w3 are the key bytes in order, 4 bytes each. For i = 4..43: `t = w[i−1]`; if `i mod 4 = 0`, `t = SubWord(RotWord(t)) XOR (Rcon[i/4], 0, 0, 0)`, where `RotWord([a,b,c,d]) = [b,c,d,a]`, SubWord applies S to each byte, and `Rcon[1..10] = 01, 02, 04, 08, 10, 20, 40, 80, 1b, 36` (hex). Then `w[i] = w[i−4] XOR t`. Round key r is words 4r..4r+3, in byte order.
- **Encryption:** state = plaintext; AddRoundKey(round key 0); rounds 1 to 9: SubBytes, ShiftRows, MixColumns, AddRoundKey(round key r); round 10: SubBytes, ShiftRows, AddRoundKey(round key 10). The state read in index order is the ciphertext.

**Worked example (FIPS-197, Appendix C.1):** key `000102030405060708090a0b0c0d0e0f`, plaintext `00112233445566778899aabbccddeeff`. Result: `{"ciphertext": "69c4e0d86a7b0430d8cdb78070b4c55a"}`.

**Other tests:** key `2b7e151628aed2a6abf7158809cf4f3c`, plaintext `3243f6a8885a308d313198a2e0370734`, ciphertext `3925841d02dc09fbdc118597196a0b32`. All-zero key and plaintext give `66e94bd4ef8a2c3b884cfa59ca342b2e`. A key of 4 hex digits gives `null`.

---

## sha256

Algorithm: SHA-256 (FIPS 180-4) on one message block.

**Input:**
- `text`: text, at most 55 characters. Each character is one byte (code 0 to 255). The message is at most 55 bytes so that it fits one block with padding.

**Result:** a string, the digest: 64 lowercase hex digits. This is `null` only if a character code is above 255.

**Conventions:**
- **Padding:** append byte 0x80, then zero bytes until the length is 56 mod 64, then the message length in bits as a 64-bit big-endian integer.
- **Starting values** H0..H7 are the first 32 bits of the fractional parts of the square roots of the first 8 primes (2, 3, 5, 7, 11, 13, 17, 19). They are `6a09e667 bb67ae85 3c6ef372 a54ff53a 510e527f 9b05688c 1f83d9ab 5be0cd19`.
- **Round constants** K[0..63] are the first 32 bits of the fractional parts of the cube roots of the first 64 primes.
- **Message schedule:** W[0..15] are the block's 16 words, big-endian. For t = 16..63: `W[t] = σ1(W[t−2]) + W[t−7] + σ0(W[t−15]) + W[t−16]`, where `σ0(x) = rotr(x,7) XOR rotr(x,18) XOR (x >> 3)` and `σ1(x) = rotr(x,17) XOR rotr(x,19) XOR (x >> 10)`.
- **Rounds:** a..h = H0..H7. For t = 0..63: `T1 = h + Σ1(e) + Ch(e,f,g) + K[t] + W[t]`, `T2 = Σ0(a) + Maj(a,b,c)`, where `Σ0(x) = rotr(x,2) XOR rotr(x,13) XOR rotr(x,22)`, `Σ1(x) = rotr(x,6) XOR rotr(x,11) XOR rotr(x,25)`, `Ch = (e AND f) XOR (NOT e AND g)`, `Maj = (a AND b) XOR (a AND c) XOR (b AND c)`. Then h = g, g = f, f = e, e = d + T1, d = c, c = b, b = a, a = T1 + T2.
- **Output:** `Hi + (a..h)` for each word, mod 2^32, written as 8 words of 8 hex digits.
- `rotr(x, n)` rotates a 32-bit word right by n bits.

**Worked example:** `text = "abc"` gives `ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad`.

**Other tests:** `""` gives `e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855`. `"a"` gives `ca978112ca1bbdcafac231b39a23dc4da786eff8147c4e72b9807785afee48bb`.

---

## hmac

Algorithm: HMAC-SHA-256 (RFC 2104) with SHA-256 from `sha256`, one block size of 64 bytes.

**Input:**
- `key`: text, at most 80 characters, may be empty. Each character is one byte (code 0 to 255).
- `message`: text, at most 48 characters, may be empty. Each character is one byte.

**Result:** `{ "inner": string, "tag": string }`, both 64 lowercase hex digits. `null` only if a character code is above 255.
- `inner` = SHA-256((K0 XOR 0x36 repeated 64 times) || message).
- `tag` = SHA-256((K0 XOR 0x5c repeated 64 times) || inner). This is the HMAC value.

**Conventions:**
- **K0:** if the key is longer than 64 bytes, K0 starts as SHA-256(key) (32 bytes). Then K0 is padded on the right with zero bytes to exactly 64 bytes. A key of 64 bytes or less is used as it is, padded with zeros.
- `||` is concatenation of bytes. The inner and outer hashes are full SHA-256 on any length (not limited to one block).

**Worked example:** `key = "Jefe"`, `message = "what do ya want for nothing?"`, from RFC 4231 test case 2. `inner = a2e485863d27f9d864ac8d802432a1ed477d8c4c6f349d16d4e7e917c629cad7`. `tag = 5bdcc146bf60754e6a042426089575c75a003f089d2739839dec58b964ec3843`.

**Other tests:** key 20 bytes of 0x0b with message `"Hi There"` (RFC 4231 test case 1) gives tag `b0344c61d8db38535ca8afceaf0bf12b881dc200c9833da726e9376c2e32cff7` and inner `92ab4d9a1f3b6152bca9dd9e69af43f4ce99e42fd4e30ff972c48025b9f9cfef`. Key 131 bytes of 0xaa with message `"Test Using Larger Than Block-Size Key - Hash Key First"` (RFC 4231 test case 6) gives tag `60e431591ee0b67f0d8a26aacbf5b77f8e0bc6213728c5140546040f0ee37f54`. Empty key and empty message give tag `b613679a0814d9ec772f95d778c35fc5ff1697c493715653c6c712144292c5ad`.

---

## merkle-tree

Algorithm: Merkle tree over text items, with an inclusion proof for one item.

**Input:**
- `leaves`: text, at most 80 characters. Items are separated by commas.
- `index`: integer, 0 to 7. The item to prove (0 is the first item).

**Result:** `{ "root": string, "proof": [[hex, side], ...], "verified": true }`, or `null` when there are no items, when `index` is not less than the number of items, or when a character code in `leaves` is above 255.

**Conventions:**
- **Items:** split `leaves` on `,`. Trim spaces at both ends of each piece. Drop pieces that are empty after trimming. The item order is the order left to right. The count is `n`.
- **Leaf hash:** `leaf[i] = SHA-256(bytes of item i)`, where the bytes are the item's characters (one byte each).
- **Levels:** while more than one node is left on a level, pair them from the left: nodes (0,1), (2,3), and so on. If a level has an odd number of nodes, the last node is paired with a copy of itself (a node with the same hash). A parent is `SHA-256(left hash bytes || right hash bytes)`, a 64-byte input. Parents form the next level.
- **Root:** the one node left at the top. For one item, the root is the leaf hash.
- **Proof for index p:** at each level below the root, let `pos` be the node's position in that level, counting the copy node if one was added. The sibling is at `pos XOR 1`. Record its hash and its side: `"R"` if the sibling is to the right (pos is even), `"L"` if it is to the left (pos is odd). Then `pos = floor(pos / 2)` for the next level. For one item the proof is `[]`.
- **Verify:** start with the leaf hash. For each proof entry in order: if the side is `"L"`, hash `sibling || current`; if `"R"`, hash `current || sibling`. The last hash is the rebuilt root. `verified` is true when it equals `root`. It is always true for a proof built this way.

**Worked example:** `leaves = "a, b"`, `index = 0`. Leaf hashes: `SHA-256("a") = ca978112ca1bbdcafac231b39a23dc4da786eff8147c4e72b9807785afee48bb`, `SHA-256("b") = 3e23e8160039594a33894f6564e1b1348bbd7a0088d42c4acb73eeaed59c009d`. Root = `SHA-256(hash(a) || hash(b))` = `e5a01fee14e0ed5c48714f22180f25ad8365b53f9779f79dc4a3d7e93963f94a`. Proof: the sibling of `a` is `b`, on the right: `[["3e23e8160039594a33894f6564e1b1348bbd7a0088d42c4acb73eeaed59c009d", "R"]]`.
- Result: `{"root": "e5a01fee14e0ed5c48714f22180f25ad8365b53f9779f79dc4a3d7e93963f94a", "proof": [["3e23e8160039594a33894f6564e1b1348bbd7a0088d42c4acb73eeaed59c009d", "R"]], "verified": true}`.

**Other tests:** `"a, b"` with `index = 1` gives the same root, with proof `[["ca978112ca1bbdcafac231b39a23dc4da786eff8147c4e72b9807785afee48bb", "L"]]`. `"abc"` with `index = 0` gives root `ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad` and proof `[]`. An empty `leaves` or `index = 2` with two items gives `null`.

---

## base64

Algorithm: Base64 encoding (RFC 4648 alphabet, with `=` padding).

**Input:**
- `text`: text, at most 32 characters, may be empty. Each character is one byte (code 0 to 255).

**Result:** `{ "encoded": string, "values": [int, ...] }`, or `null` if a character code is above 255.
- `encoded`: the Base64 text.
- `values`: the 6-bit value of every letter written, in order. Padding `=` is not included.

**Alphabet:** index 0..25 = `A`..`Z`; 26..51 = `a`..`z`; 52..61 = `0`..`9`; 62 = `+`; 63 = `/`.

**Conventions:**
- Take the bytes in groups of 3. For a group `b0, b1, b2`, use 0 for a missing byte.
- Values: `v0 = b0 >> 2`, `v1 = ((b0 & 3) << 4) | (b1 >> 4)`, `v2 = ((b1 & 15) << 2) | (b2 >> 6)`, `v3 = b2 & 63`.
- A full group writes 4 letters. A group with one byte (b1 missing) writes 2 letters and `==`. A group with two bytes (b2 missing) writes 3 letters and `=`.
- `encoded` is the groups written in order. Empty text gives `""`.

**Worked example:** `text = "Man"`. One full group: v = 19, 22, 5, 46, which is `T`, `W`, `F`, `u`. `encoded = "TWFu"`, `values = [19, 22, 5, 46]`.

**Other tests:** `"M"` gives `encoded = "TQ=="`, `values = [19, 16]`. `"Ma"` gives `encoded = "TWE="`, `values = [19, 22, 4]`. `""` gives `encoded = ""`, `values = []`.

---

## password-hashing

Algorithm: PBKDF2 with HMAC-SHA-256 (RFC 8018), for a 32-byte derived key (one output block), with a salt.

**Input:**
- `password`: text, at most 80 characters, may be empty. Each character is one byte (code 0 to 255).
- `salt`: text, at most 32 characters, may be empty. Each character is one byte.
- `iterations`: integer, 1 to 8.

**Result:** `{ "key": string, "us": [hex, ...] }`, or `null` if a character code in `password` or `salt` is above 255.
- `us[j]` for j = 0..iterations−1: the HMAC tag `U(j+1)`, 64 lowercase hex digits. The list has `iterations` entries.
- `key`: the derived key T, 64 lowercase hex digits (32 bytes).

**Procedure (exact):**
- `U1 = HMAC-SHA-256(password, salt || 00 00 00 01)`, where `00 00 00 01` is the 4-byte big-endian block number 1. `T = U1`.
- For j = 2..iterations: `Uj = HMAC-SHA-256(password, U(j−1))`, where U(j−1) is 32 bytes, and `T = T XOR Uj`, byte by byte.
- `key = T`.

**Conventions:** the HMAC is as defined in `hmac`, including the rule for a key longer than 64 bytes (the password here). The salt and the block number are bytes, not text.

**Worked example:** `password = "password"`, `salt = "salt"`, `iterations = 2`. `U1 = 120fb6cffcf8b32c43e7225256c4f837a86548c92ccc35480805987cb70be17b`. `U2 = bc42ba5a5393f5ff6eedfdab7e3495e782557747df0e6497dee74026224cad38`. `T = U1 XOR U2 = ae4d0c95af6b46d32d0adff928f06dd02a303f8ef3c251dfd6e2d85a95474c43`.
- Result: `{"key": "ae4d0c95af6b46d32d0adff928f06dd02a303f8ef3c251dfd6e2d85a95474c43", "us": ["120fb6cffcf8b32c43e7225256c4f837a86548c92ccc35480805987cb70be17b", "bc42ba5a5393f5ff6eedfdab7e3495e782557747df0e6497dee74026224cad38"]}`.

**Other tests:** `("password", "salt", 1)` gives `key = us[0] = 120fb6cffcf8b32c43e7225256c4f837a86548c92ccc35480805987cb70be17b`. `("passwd", "salt", 1)` gives `key = 55ac046e56e3089fec1691c22544b605f94185216dde0465e68b9d57c20dacbc`. Empty password and salt with 1 iteration give `key = f7ce0b653d2d72a4108cf5abe912ffdd777616dbbb27a70e8204f3ae2d0f6fad`.

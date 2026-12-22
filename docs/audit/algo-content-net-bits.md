# Algorithm content review: net-bits

Scope: learner-facing text only (summary, complexity, pseudocode, notes, input and preset labels) in `site/algos/net-bits.js`, and the prose of `docs/algo_specs/net-bits.md`. No logic, results, tests, gen or input keys were changed. Frame line indices changed only where a note lit a clearly wrong line.

Verification after editing: `python3 tools/verify_algos.py --files net-bits.js` prints `PASS (node half)` and `PASS` (455 reference comparisons).

## Counts

| Kind | JS | Spec |
|---|---|---|
| Factual fixes (wrong, overclaimed or missing simplification) | 8 | 1 |
| Clarity fixes (term defined, wording, reason added) | 4 | 1 |
| Frame line index fixes | 2 | 0 |
| Audit ambiguities settled in the spec | 0 | 1 |

## JavaScript changes (`site/algos/net-bits.js`)

| Algorithm | Change | Why |
|---|---|---|
| subnet-calc (summary) | States that the lab accepts /8 to /30, and why /31 and /32 are left out. | Simplification made visible. The spec restricts p to 8..30. |
| longest-prefix (summary) | Says that on a tie in prefix length the first listed route wins. | The tie rule is in the spec and the test cases; the learner should see it. |
| ipv4-checksum (summary) | "some errors cancel out and go unnoticed" replaced: the checksum catches every single-bit error, misses some cancelling changes, and cannot notice reordered words. | The vague sentence hid what is missed. Every single-bit error is caught because 2^k is never a multiple of 65535. |
| ipv4-checksum (complexity, Detects) | "most errors, but not every pattern of two errors" replaced with "every single-bit error; misses reordered words and some changes that cancel out". | Same reason: specific and correct. |
| ipv4-checksum (frame, "Start with sum = 0") | Line 1 changed to line 0. | That note describes pseudocode line 0 (`sum = 0`), not the loop on line 1. |
| ipv4-checksum (last frame note) | "so the receiver accepts the packet" -> "so the check passes and the receiver accepts the packet". | Says what acceptance means. |
| crc (summary) | "A remainder of zero means no error was detected" replaced: it means the check passed, not that the data is error-free; an error pattern that is a multiple of G passes unnoticed. A burst is defined. The r bound is tied to the degree of G. | Overclaim. The lab's CRC cannot promise zero undetected errors. |
| hamming-code (summary) | Two flipped bits can look like a different single flip, so the code may "fix" the wrong bit. An overall parity bit (Hamming(8,4)) detects two errors but cannot correct them. | The brief requires the two-error limit to be stated correctly. |
| hamming-code (complexity) | "Does not reliably handle: two errors in one word" -> "Two errors in one word: not reliably detected; the code may correct the wrong bit". | Accurate consequence. |
| parity (summary) | "Detect a single flipped bit by adding one check bit" -> "Detect flipped bits by adding one check bit to each word". | A single parity bit cannot detect two flips; the old wording implied it could. |
| parity (note, frame 1) | "gets a ${scheme} parity bit" -> "gets one ${scheme} parity bit". | Grammar: "a even" was wrong for the even scheme and "a odd" for the odd one. |
| byte-stuffing (summary) | "This is the PPP method." -> the escape scheme PPP uses for its flag; real PPP also escapes some control bytes, which this lab leaves out. | Factual: the lab only escapes 7E and 7D. |
| line-coding (note, frame 1) | "The line starts high." -> "The lab assumes the line starts high." | The starting level is a lab convention; the first bit's halves depend on it. |
| supernet (frame, final summary note) | Line 2 changed to line 3. | The summary note describes pseudocode line 3 (`summary = ...`), not line 2 (`L = L - 1`). |

Checked and left unchanged: the complexity lines (O(1) subnet and checksum arithmetic, O(n) CRC and bit stuffing, O(k log k) VLSM sort), the Hamming codeword arithmetic, the CRC worked example (1101011011 with G = 10011 gives 1110), the checksum arithmetic (479e + b861 = FFFF), the 2-D parity row and column bits, the bit-stuffing output (011111010), the Manchester output (LHHLLHLH; IEEE 802.3 convention: 1 = low then high), differential Manchester (HLHLLHHL), IPv6 compression (RFC 5952 rules), VLSM alignment, and the subnet arithmetic.

## Spec changes (`docs/algo_specs/net-bits.md`)

| Section | Change | Why |
|---|---|---|
| vlsm, Result | "in allocation order" now says the order is the sorted order (largest need first), not the input order. | Audit ambiguity (validator audit, spec wording notes). |
| byte-stuffing | Added a simplification line: real PPP also escapes control bytes below `20`; this lab escapes only `7E` and `7D`. | Simplification made visible in the contract. |
| line-coding, differential Manchester | The starting level `H` is stated as a lab convention, and the first bit's halves depend on it. | Clarity: the convention changes the first output. |

## Items for the main session

- The net-bits validator run is clean. No reference was changed.

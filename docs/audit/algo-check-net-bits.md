# Algorithm Lab validator audit: net-bits

Validator: independent reference `tools/algo_ref/net-bits.py`, written from `docs/algo_specs/net-bits.md` and the `net-bits` entries of `docs/algo_catalogue.json`. The JavaScript (`site/algos/net-bits.js`) and its tests were not opened.

## Result

- Command: `python3 tools/verify_algos.py --files net-bits.js`
- Output: `algorithms=12 files=1 frames=2897 tests=55 random-runs=360`, then `PASS (node half)` and `PASS`.
- Reference comparisons: 360 (12 algorithms x 30 random inputs).
- Disagreements: 0. No reference was changed after the first run, and the JavaScript was not touched.

## Algorithms checked

| id | Reference method |
|---|---|
| subnet-calc | `ipaddress.IPv4Network(strict=False)` |
| vlsm | Power-of-two block sizing, descending stable sort, `ipaddress` for the output blocks (`strict=True` checks alignment) |
| supernet | XOR of network addresses against the first network to find the common prefix, capped at the minimum prefix length |
| longest-prefix | Linear scan with `IPv4Address in IPv4Network`, strict `>` so the first entry wins ties |
| ipv4-checksum | Plain integer sum, then end-around carry folding, then bitwise NOT |
| crc | Integer polynomial long division over GF(2) |
| hamming-code | Brute force over all 128 seven-bit words to find the 16 valid codewords, and brute-force single-flip decoding |
| parity | Count of ones modulo 2 per row and per column |
| bit-stuffing | `itertools.groupby` run lengths: each run of n ones gives n // 5 inserted zeros |
| byte-stuffing | Direct escape table (7E and 7D only) |
| line-coding | NRZ and Manchester by lookup; differential by tracking the level with explicit start and middle transitions |
| ipv6-compress | `ipaddress.IPv6Address` `.exploded` and `.compressed` (RFC 5952) |

## Comparisons run

- 360 random-input comparisons from the lab's seeded generator (12 algorithms x 30).
- 55 in-lab tests and 2897 frames were checked by the node half of the verifier, not by this reference.
- Extra spot checks, run by hand in a scratch script at `/tmp/algo-net-bits-validator`: every worked example in the spec (subnet 192.168.1.130/26; VLSM 50 25 10 2 and the `null` case; the four supernet examples including the empty input; longest-prefix; the checksum example and `ffff ffff`; CRC 1101011011 and 1011; Hamming with flip 5 and flip 0; parity grid; bit-stuffing 01111110 and 111110; byte-stuffing examples; line-coding 1011; IPv6 examples including all-zero) matched the spec's stated results exactly.

## Disagreements and verdicts

None. The run produced no disagreement, so no verdict was needed and no file was changed except the new reference.

## Spec review

The spec was re-derived by hand. No factual errors were found in the algorithm rules or worked examples. Hand checks included:
- Hamming parity groups: p1 covers positions 1, 3, 5, 7 (data d1, d2, d4), p2 covers 2, 3, 6, 7 (d1, d3, d4), p4 covers 4, 5, 6, 7 (d2, d3, d4). All match the spec.
- Checksum: 0x1862c folds to 0x862d and 0x146d6 folds to 0x46d7, as the spec states.
- Parity worked example row and column bits, and the line-coding differential result HLHLLHHL, match.

Items the validator could not check:
- The catalogue has no `summary`, `complexity` or pseudocode fields for this group. Those live only in `site/algos/net-bits.js`, which this validator was told not to open. The spec itself makes no complexity or summary claims, so there is nothing to check here. A separate review of the JavaScript text would be needed for those fields.

Spec wording notes (not errors):
- The VLSM result is "in allocation order", which is the sorted order, not the input order. The worked example is consistent with this, but a reader could take it as input order. Stating "sorted descending" in the Result line would remove the ambiguity.

## Reading scope

- `docs/ALGO_BRIEF.md` was read for the validator rules.
- `docs/algo_catalogue.json` was read in part (lines 1 to 2071 of 3413). The net-bits entries are all in that range (lines 1680 to 1771).
- `docs/algo_specs/net-bits.md` and `tools/algo_ref/examples.py` were read in full.
- No file under `site/algos/` was opened.

# Algorithm Lab spec: net-bits

Group `net-bits`, file `site/algos/net-bits.js`. This spec is the contract for the independent reference in `tools/algo_ref/net-bits.py`. Each section gives the inputs as the lab passes them to `run`, the result shape, every convention a second implementer needs, and one worked example.

## General rules

- **Inputs** arrive as text (for `text` inputs) or as parsed values (for `numbers` and `int`). An input outside the stated form is an error. `run` throws and there is no result. Random inputs and tests always stay inside the stated form.
- **Addresses.** An IPv4 address is four decimal octets from 0 to 255 separated by dots, such as `192.168.1.130`. Leading zeros are read as decimal. Output addresses never have leading zeros.
- **Prefix.** A prefix length is a whole number `p`. The mask has `p` ones followed by `32 - p` zeros. Sizes are `2^(32 - p)`.
- **Network of an address** = the address with its host bits set to 0. Equivalently `address AND mask`. The arithmetic form is `floor(address / 2^(32 - p)) * 2^(32 - p)`.
- **Bit strings** are written left to right, most significant or first bit first, with no spaces. A bit string keeps its leading zeros.
- **Hex.** Lowercase, zero-padded to the stated width, unless the section says uppercase.
- **Frames** are a teaching aid. They are not part of the result, so the validator ignores them.
- **Results** are JSON. Use `null` for "no answer".

## subnet-calc

- **Input:** `addr`, text of the form `a.b.c.d/p`, with `p` from 8 to 30 inclusive. Length at most 18 characters. The host bits of `a.b.c.d` may be set; they are simply masked off. Random inputs use four random octets and `p` from 8 to 30.
- **Result:** an object with these keys:
  - `network`: text `n.n.n.n/p`, where `n.n.n.n` is the network address.
  - `mask`: dotted-decimal mask.
  - `broadcast`: dotted-decimal broadcast address.
  - `first`: first usable host address.
  - `last`: last usable host address.
  - `hosts`: integer, the number of usable hosts.
- **Conventions:**
  - `network = floor(a / size) * size` where `size = 2^(32 - p)`.
  - `broadcast = network + size - 1`.
  - `first = network + 1`, and `last = broadcast - 1`.
  - `hosts = size - 2`. Only the network and broadcast addresses are excluded, which is why `p` stops at 30. A /30 has two hosts.
  - No special cases for /31 or /32, because `p` never reaches them.
- **Worked example:** input `192.168.1.130/26`. The mask is 255.255.255.192, because 26 ones are 11111111 11111111 11111111 11000000. The network is `192.168.1.128` (the last octet is 130 AND 192 = 128, since 10000010 AND 11000000 = 10000000). The broadcast is `192.168.1.191` (128 + 63). First host `192.168.1.129`, last host `192.168.1.190`, hosts 62. Result:
  `{"network":"192.168.1.128/26","mask":"255.255.255.192","broadcast":"192.168.1.191","first":"192.168.1.129","last":"192.168.1.190","hosts":62}`

## vlsm

- **Input:**
  - `base`: text `a.b.c.d/p`, `p` from 8 to 30, length at most 18. The network is taken as `address AND mask`.
  - `needs`: numbers, 0 to 8 items, each a whole number from 1 to 500. Empty means no subnets.
- **Result:** an array of text values `n.n.n.n/p`, in the order the blocks were allocated. That is the sorted order (largest need first), not the input order. It is `null` when the subnets do not fit.
- **Conventions:**
  - Block size for a need `n` is the smallest power of two `B` with `B >= n + 2`. The prefix is `32 - log2(B)`. Two addresses are reserved for network and broadcast, so a need of 1 or 2 gets a /30 (4 addresses).
  - Sort the needs from largest to smallest. Equal needs keep their input order (a stable sort).
  - Allocate in that order. The first block starts at the base network address. Each later block starts at the address just after the previous block. There are no gaps.
  - If a block would end past the end of the base block (base size `2^(32 - p)`), the whole result is `null`. Partial results are never returned.
  - Because the sizes are powers of two in descending order, every block is aligned to its own size, so each subnet is a valid prefix.
- **Worked example:** base `192.168.1.0/24`, needs `50 25 10 2`. Blocks: 50 needs 64 (/26) at `.0`; 25 needs 32 (/27) at `.64`; 10 needs 16 (/28) at `.96`; 2 needs 4 (/30) at `.112`. Result: `["192.168.1.0/26","192.168.1.64/27","192.168.1.96/28","192.168.1.112/30"]`.
  - Second example: base `10.0.0.0/30` (4 addresses) with needs `2 2`. The first /30 takes all 4 addresses, so the second does not fit. Result `null`.

## supernet

- **Input:** `routes`, text. A comma-separated list of `a.b.c.d/p` items, spaces around the commas allowed, each `p` from 8 to 30. Empty text means no routes. Length at most 120 characters. Random inputs have 1 to 4 routes of the form `10.0.x.0/24` or `10.0.x.0/25` or `10.0.x.128/25`.
- **Result:** text `n.n.n.n/L` for the summary route, or `null` when there are no routes.
- **Conventions:**
  - Let each route's network be its address AND mask. Start with `L` = the smallest prefix length in the list.
  - While the networks do not all agree on their first `L` bits, decrease `L` by one. Two networks agree on the first `L` bits when `floor(network / 2^(32 - L))` is equal.
  - The summary network is the first route's network AND mask(`L`). The result is `n.n.n.n/L`.
  - Duplicate routes are allowed and do not change the answer.
  - The summary may cover addresses that no listed route covers. The result is still the summary, and the lab notes the gap only in a frame.
- **Worked examples:**
  - `10.0.0.0/24, 10.0.1.0/24, 10.0.2.0/24, 10.0.3.0/24` gives `10.0.0.0/22`. Start at /24, where 10.0.0.0 and 10.0.1.0 already differ. At /23, 10.0.0.0 and 10.0.2.0 differ. At /22, all four networks share the first 22 bits.
  - `192.168.1.0/24, 192.168.2.0/24` gives `192.168.0.0/22`. The summary also covers `192.168.0.0/24`, which is not in the list.
  - `10.0.0.0/25, 10.0.0.128/25` gives `10.0.0.0/24`.
  - An empty text gives `null`.

## longest-prefix

- **Input:**
  - `table`: text, a comma-separated list of entries. Each entry is `a.b.c.d/p HOP`: an address and prefix (p from 0 to 32), one space, then a next-hop label with no spaces. Empty text means an empty table. Length at most 160 characters.
  - `addr`: text, a dotted address, length at most 15.
- **Result:** an object `{"route": "n.n.n.n/p", "hop": "HOP"}` for the best match, or `null` when nothing matches.
- **Conventions:**
  - An entry matches when `addr AND mask(p)` equals the entry's network (its address AND mask).
  - The best match is the matching entry with the largest `p`.
  - Ties on `p` go to the entry that appears first in the table. A later entry with the same length does not replace it.
  - `route` is the canonical network: the entry's address AND mask, written as `n.n.n.n/p`.
  - A default route `0.0.0.0/0` matches every address.
- **Worked example:** table `10.0.0.0/8 A, 10.1.0.0/16 B, 10.1.2.0/24 C, 0.0.0.0/0 D`, address `10.1.2.9`. All of `10.0.0.0/8`, `10.1.0.0/16`, `10.1.2.0/24` and `0.0.0.0/0` match. The longest is `/24`. Result `{"route":"10.1.2.0/24","hop":"C"}`.

## ipv4-checksum

- **Input:** `words`, text. 16-bit words written as exactly four hex digits (either case), separated by one or more spaces. Zero words are allowed (empty text). Length at most 80 characters. Random inputs have 0 to 6 random words.
- **Result:** the checksum as a lowercase four-digit hex string, such as `"b861"`.
- **Conventions:**
  - Start with `sum = 0`.
  - For each word `w` in order: `raw = sum + w`. If `raw > 65535`, set `sum = raw - 65535`. This takes off the carry (65536) and adds 1 at bit 0, which is one's complement addition. Otherwise `sum = raw`.
  - Checksum = `65535 - sum`, which is the bitwise NOT of `sum` in 16 bits.
  - Empty input: `sum = 0`, so the checksum is `ffff`.
  - A carry is wrapped at most once per word, because `raw` never exceeds 131070.
- **Worked example:** `4500 0073 0000 4000 4011 0000 c0a8 0001 c0a8 00c7`. Running sums: 4500, 4573, 4573, 8573, c584, c584, then `1862c` wraps to `862d`, then `862e`, then `146d6` wraps to `46d7`, then `479e`. The checksum is `65535 - 0x479e = 0xb861`. Result `"b861"`.
  - Second example: `ffff ffff` gives `1fffe`, which wraps to `fffe + 1 = ffff`. Checksum `0000`.

## crc

- **Input:**
  - `data`: text of bits `0` and `1`. Empty text is allowed. Length at most 24.
  - `gen`: text of bits. It must start with `1`, have at least two bits, and have at most 9 bits. This is the generator polynomial G. Its length is `r + 1`.
- **Result:** an object `{"remainder": bits, "codeword": bits}`.
  - `remainder` has exactly `r` bits, where `r = length(gen) - 1`. Leading zeros are kept.
  - `codeword` = `data` followed by `remainder`.
- **Conventions:**
  - The dividend is `D` = `data` followed by `r` zero bits.
  - Arithmetic is modulo 2: XOR with no carries or borrows.
  - Keep a window of `r + 1` bits, starting with the first `r + 1` bits of `D`. Let `pos` be the index of the next bit of `D` to bring in, starting at `r + 1`.
  - Repeat:
    1. If the window's first bit is 1, set window = window XOR G (both `r + 1` bits).
    2. If `pos` is at the end of `D`, stop.
    3. Otherwise drop the window's first bit (it is now 0), append `D[pos]` to the end, and advance `pos`.
  - `remainder` = the last `r` bits of the final window.
  - If `data` is empty, `D` is only zeros and `remainder` is `r` zeros.
- **Worked example:** data `1101011011`, G `10011`, so `r = 4`. The dividend is `11010110110000`. The windows (before, then after XOR when it applies) are: `11010` to `01001`; `10011` to `00000`; `00001`; `00010`; `00101`; `01011`; `10110` to `00101`; `01010`; `10100` to `00111`; `01110`. The final window `01110` starts with 0, so the remainder is `1110`. Result `{"remainder":"1110","codeword":"11010110111110"}`.
  - Second example: data `1011`, G `11`, so `r = 1`. Result `{"remainder":"1","codeword":"10111"}`. This is even parity.

## hamming-code

- **Input:**
  - `data`: text of exactly four bits, such as `1011`.
  - `flip`: integer from 0 to 7. `0` means no noise. Any other value means the bit at that codeword position is inverted in transit.
- **Result:** an object:
  - `sent`: the 7-bit codeword (text).
  - `received`: the 7-bit word after noise (text).
  - `syndrome`: integer from 0 to 7.
  - `corrected`: the 7-bit word after correction (text).
  - `data`: the 4 recovered data bits (text).
- **Conventions:**
  - Positions are numbered 1 to 7 from left to right. Positions 1, 2 and 4 are check bits (parity). Positions 3, 5, 6 and 7 are data.
  - Data `d1 d2 d3 d4` goes into positions 3, 5, 6 and 7, in that order.
  - Even parity: each check bit is set so that the XOR of all positions it covers, including itself, is 0. Written out:
    - `p1` (position 1) covers positions 1, 3, 5, 7. So `p1 = d1 XOR d2 XOR d4`.
    - `p2` (position 2) covers positions 2, 3, 6, 7. So `p2 = d1 XOR d3 XOR d4`.
    - `p4` (position 4) covers positions 4, 5, 6, 7. So `p4 = d2 XOR d3 XOR d4`.
  - `sent` = positions 1 to 7 of the codeword.
  - `received` = `sent` with position `flip` inverted (if `flip > 0`).
  - Syndrome: `s1` = XOR of received positions 1, 3, 5, 7; `s2` = XOR of positions 2, 3, 6, 7; `s4` = XOR of positions 4, 5, 6, 7. Then `syndrome = 4*s4 + 2*s2 + s1`.
  - `corrected` = `received`, with position `syndrome` inverted when `syndrome > 0`.
  - `data` = bits at positions 3, 5, 6 and 7 of `corrected`.
- **Worked example:** data `1011`. Then `p1 = 1 XOR 0 XOR 1 = 0`, `p2 = 1 XOR 1 XOR 1 = 1`, `p4 = 0 XOR 1 XOR 1 = 0`. `sent = 0110011`. With `flip = 5`, position 5 goes from 0 to 1, so `received = 0110111`. Then `s1 = 0 XOR 1 XOR 1 XOR 1 = 1`, `s2 = 1 XOR 1 XOR 1 XOR 1 = 0`, `s4 = 0 XOR 1 XOR 1 XOR 1 = 1`, so `syndrome = 4 + 0 + 1 = 5`. Position 5 is flipped back, `corrected = 0110011`, `data = 1011`.

## parity

- **Input:**
  - `grid`: text. Rows of bits separated by spaces. Every row has the same length, and each row is one or more bits. Empty text means no rows. Length at most 60.
  - `scheme`: `even` or `odd`.
- **Result:** an object `{"rowBits": bits, "colBits": bits}`.
  - `rowBits` has one bit per row, in row order.
  - `colBits` has one bit per column, in column order. It is empty when there are no rows.
- **Conventions:**
  - For any group of data bits (a row or a column), let `x` be the XOR of its bits (the parity of its count of 1s).
  - Even: the parity bit is `x`. Odd: the parity bit is `1 - x`. So the group plus its bit has an even (or odd) number of 1s.
  - Row bits are computed over the data bits of each row only. Column bits are computed over the data bits of each column only. The row bits are not included in the column calculation.
  - Empty grid: `{"rowBits":"","colBits":""}`.
- **Worked example:** grid `1011 0110 1110`, scheme `even`. Row ones counts: 3, 2, 3, so row bits `1`, `0`, `1` give `rowBits = "101"`. Columns: column 1 is 1,0,1 (two ones, bit 0); column 2 is 0,1,1 (bit 0); column 3 is 1,1,1 (three ones, bit 1); column 4 is 1,0,0 (one one, bit 1). Result `{"rowBits":"101","colBits":"0011"}`.

## bit-stuffing

- **Input:** `bits`, text of `0` and `1`. Empty allowed. Length at most 40.
- **Result:** an object `{"stuffed": bits, "inserted": n}`, where `n` is the number of 0 bits inserted.
- **Conventions:**
  - Scan the input left to right, writing each bit to the output.
  - Keep a counter of consecutive 1s in the output. Writing a 1 adds one to it. Writing a 0 sets it to 0.
  - When the counter reaches 5, immediately write a 0 into the output and set the counter to 0. This inserted 0 is not an input bit, and it is not read again.
  - The bit after an inserted 0 starts a new count.
  - A run of 8 ones gives output `11111` `0` `111`.
- **Worked example:** input `01111110`. Output: `0`, then `11111` (five ones), then the inserted `0`, then the sixth 1 (counter 1), then `0`. Result `{"stuffed":"011111010","inserted":1}`.
  - Second example: input `111110` gives `1111100` with 1 inserted 0. The inserted 0 is followed by the data 0 as a separate bit.

## byte-stuffing

- **Input:** `bytes`, text. Two-digit hex bytes (either case) separated by spaces. Empty allowed. Length at most 60.
- **Result:** text. The output bytes as uppercase two-digit hex, separated by single spaces. Empty input gives `""`.
- **Simplification:** real PPP also escapes control bytes below `20` (its async control map). This lab escapes only `7E` and `7D`.
- **Conventions:**
  - Only two bytes are escaped: the flag `7E` and the escape `7D`.
  - `7E` becomes `7D 5E`, and `7D` becomes `7D 5D`. In general an escaped byte is the escape `7D` followed by `value XOR 20` (hex).
  - Every other byte is sent unchanged.
  - No flag bytes are added at the start or end. The framer adds them, and the spec does not include them.
- **Worked example:** `41 7E 42 7D 43` becomes `41 7D 5E 42 7D 5D 43`.
  - Second example: `7E` alone becomes `7D 5E`.

## line-coding

- **Input:** `bits`, text of `0` and `1`. Empty allowed. Length at most 16.
- **Result:** an object `{"nrz": levels, "manchester": levels, "differential": levels}`. Each value is a string of `H` (high) and `L` (low).
  - `nrz` has one letter per bit.
  - `manchester` and `differential` have two letters per bit, the first half and then the second half.
- **Conventions:**
  - NRZ-L: a 1 is `H` for the whole bit, and a 0 is `L` for the whole bit.
  - Manchester (IEEE 802.3): a 1 is low then high (`LH`), and a 0 is high then low (`HL`). There is always a change in the middle of the bit.
  - Differential Manchester: before the first bit the line is at `H`. This starting level is a lab convention. The first bit's halves depend on it. Each bit always has a change in the middle. A 0 also has a change at the start of its bit. A 1 has no change at the start.
  - For a 0: the level flips at the start of the bit, and the new level is the first half. The level flips again in the middle, and the new level is the second half. The two halves are therefore always different.
  - For a 1: there is no change at the start, so the current level is the first half. The level flips in the middle, and the new level is the second half. Again the two halves are always different.
  - The level at the end of each bit is the level that the next bit starts from.
- **Worked example:** bits `1011`. NRZ: `HLHH`. Manchester: `LH HL LH LH`, which is `LHHLLHLH`. Differential: start at `H`. Bit 1 gives `HL` (level L). Bit 0 flips to H, then L, giving `HL` (level L). Bit 1 gives `LH` (level H). Bit 1 gives `HL` (level L). Result `HLHLLHHL`.
  - Result `{"nrz":"HLHH","manchester":"LHHLLHLH","differential":"HLHLLHHL"}`.

## ipv6-compress

- **Input:** `addr`, text. An IPv6 address in text form: eight groups of one to four hex digits (either case), separated by colons. One `::` is allowed, and it stands for one or more zero groups. No embedded IPv4 suffix. Length at most 39.
- **Result:** an object `{"full": text, "compressed": text}`.
  - `full`: eight groups, each exactly four lowercase hex digits, joined by colons.
  - `compressed`: the RFC 5952 form.
- **Conventions:**
  - Expand `::` first, so there are exactly eight groups.
  - In `compressed`, write each group in lowercase with no leading zeros. A zero group is written `0`.
  - A run is a maximal sequence of consecutive zero groups. Only runs of length 2 or more are eligible.
  - Replace the longest eligible run with `::`. If two eligible runs have the same length, replace the first one.
  - If there is no eligible run, the groups are written out in full, with no `::`.
  - A single zero group is never replaced.
  - If the whole address is zero, the compressed form is `::`.
  - A run at the start gives a leading `::`, and a run at the end gives a trailing `::`.
- **Worked example:** `2001:0db8:0000:0000:0000:ff00:0042:8329`. The zero groups are 3 to 5 (1-based), a run of length 3. Result `{"full":"2001:0db8:0000:0000:0000:ff00:0042:8329","compressed":"2001:db8::ff00:42:8329"}`.
  - Second example: `1:0:0:2:0:0:3:4` has two runs of length 2, at groups 2 to 3 and 5 to 6. The first is replaced: compressed `1::2:0:0:3:4`.

## Notes for the validator

- Use the textbook definitions above. Each convention is stated so that a second implementer reaches the same result.
- CHECK functions are not needed in this group. Every result is unique given these rules.
- Random inputs come from `gen`, which stays inside the input bounds above. Only text values can be malformed, and the lab never passes those to the reference.

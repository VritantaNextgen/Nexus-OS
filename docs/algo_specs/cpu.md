# Algorithm specs: group `cpu`

Each `## <id>` section is the contract the validator reads. Bits are written most significant first. Indices in tables are 0-based. All results are JSON.

Shared conventions:
- A "binary string" is written with the most significant bit first. `bin(u, w)` means the unsigned value u written in w binary digits with leading zeros.
- `sgn(u, w)` means: if u ≥ w/2 then u − w, else u (signed reading of a w-bit pattern).
- Rounding (float, as implemented): speed-ups are computed in IEEE double precision and rounded to 2 decimals with `Math.round(x * 100) / 100`. That is half-up applied to the double value, not to the exact fraction, so an exact tie can round down when the double sits just below it (see amdahl). Frame times are shown to 4 decimals with `Math.round(x * 10000) / 10000`, so a frame sum can differ from the exact sum in the last digit. Only the result matters for checks.

---

## ripple-carry-adder

**Input:**
- `a`: text, a binary string of 1 to 8 characters, only `0` and `1`.
- `b`: text, a binary string with exactly the same length as `a`.
- `cin`: integer, 0 or 1 (carry in).

**Result:** `{ "sum": string, "carryOut": int }`
- `sum` is a binary string of the same length as `a`, most significant bit first.
- `carryOut` is 0 or 1.

**Conventions:**
- Bit i (i = 0 is the rightmost digit) of a is `a[n-1-i]`, where n = length of a. The same for b.
- Full adder for bit i with carry c: `s_i = a_i XOR b_i XOR c`, `carry_out = (a_i AND b_i) OR (c AND (a_i XOR b_i))`.
- The carry in of bit 0 is `cin`. The carry out of bit i is the carry in of bit i+1.
- `sum` lists bits from n-1 down to 0. `carryOut` is the carry out of bit n-1.
- Invalid text (characters other than 0/1, or unequal lengths) is an error, not a result.

**Worked example:** a = `0101`, b = `0011`, cin = 0.
- Bit 0: 1+1+0 = 2 gives s0 = 0, carry 1. Bit 1: 0+1+1 gives s1 = 0, carry 1. Bit 2: 1+0+1 gives s2 = 0, carry 1. Bit 3: 0+0+1 gives s3 = 1, carry 0.
- Result: `{"sum": "1000", "carryOut": 0}` (5 + 3 = 8).

---

## booth

Booth's multiplication of two signed numbers in two's complement.

**Input:**
- `bits`: integer n, from 2 to 6. The number of bits of M and Q.
- `m`: integer, the multiplicand M. Must fit in n-bit two's complement: from −2^(n−1) to 2^(n−1) − 1. Otherwise it is an error.
- `q`: integer, the multiplier Q, same range rule.

**Result:** `{ "product": int }`, the exact product m × q (fits in 2n bits).

**Conventions (registers, exactly):**
- **M**: the multiplicand, n bits, held as its n-bit pattern.
- **Q**: n bits, starts as the n-bit two's complement pattern of q.
- **Q-1**: one bit, starts at 0. It sits just below Q0.
- **A**: **n+1 bits**, starts at 0. The extra bit is a sign copy. (With an n-bit A the method fails for m = −2^(n−1); for example n = 4, m = −8, q = −8 gives −64 instead of 64.) M is sign-extended to n+1 bits for the add and subtract.
- Pair = (Q0, Q-1) = (lowest bit of Q, the bit Q-1). Repeat exactly n times:
  - Pair `10`: A = (A − M) mod 2^(n+1).
  - Pair `01`: A = (A + M) mod 2^(n+1).
  - Pair `00` or `11`: no change.
  - Arithmetic shift right of the pair (A, Q, Q-1): new A = (A >> 1) with A's sign bit (bit n) kept; new Q = (Q >> 1) with the old A0 placed into bit n-1; new Q-1 = old Q0.
- Product: the low n bits of A (bits n−1..0), followed by Q. Read as a 2n-bit two's complement number.

**Worked example:** bits 4, m = 3, q = −2 (Q = 1110).
- Start: A = 00000, Q = 1110, Q-1 = 0.
- Cycle 1, pair 00: no change. Shift: A = 00000, Q = 0111, Q-1 = 0.
- Cycle 2, pair 10: A = 00000 − 00011 = 11101. Shift: A = 11110, Q = 1011, Q-1 = 1.
- Cycle 3, pair 11: no change. Shift: A = 11111, Q = 0101, Q-1 = 1.
- Cycle 4, pair 11: no change. Shift: A = 11111, Q = 1010.
- Product: low 4 bits of A = 1111, then Q = 1010, giving 11111010 = −6.
- Result: `{"product": -6}`.

---

## restoring-division

Unsigned restoring division.

**Input:**
- `bits`: integer n, from 1 to 8.
- `dividend`: integer from 0 to 2^n − 1.
- `divisor`: integer from 1 to 2^n − 1 (0 is an error).

**Result:** `{ "quotient": int, "remainder": int }`, with dividend = divisor × quotient + remainder and 0 ≤ remainder < divisor.

**Conventions:**
- **Q** starts as the dividend, n bits. Quotient bits are written into its lowest bit as the algorithm goes.
- **A** is **n+1 bits**, starts at 0, and holds the partial remainder.
- **M** is the divisor, n bits.
- Repeat exactly n times:
  1. Shift A and Q left together as one register: the top bit of Q (bit n−1) moves into the lowest bit of A, and Q's lowest bit becomes empty (0 until step 3).
  2. Compute d = A − M as an ordinary signed integer.
  3. If d < 0: A keeps its value from step 1 (this is the restore), and the new quotient bit is 0. Otherwise A = d and the new quotient bit is 1.
- Result: quotient = Q after all n cycles, remainder = A.

**Worked example:** bits 4, dividend 13 (1101), divisor 4 (0100).
- Cycle 1: shift gives A = 0001, Q = 1010. d = 1 − 4 = −3 < 0: restore, bit 0.
- Cycle 2: shift gives A = 0011, Q = 0100. d = −1 < 0: restore, bit 0.
- Cycle 3: shift gives A = 0110, Q = 1000. d = 2 ≥ 0: A = 2, bit 1, Q = 1001.
- Cycle 4: shift gives A = 0101, Q = 0010. d = 1 ≥ 0: A = 1, bit 1, Q = 0011.
- Result: `{"quotient": 3, "remainder": 1}`.

---

## cache-direct

Direct-mapped cache, 8-bit byte addresses. Every access is a read. A miss always loads the block into its line.

**Input:**
- `offset`: integer b, from 0 to 3. Block size = 2^b bytes.
- `index`: integer s, from 0 to 3. Number of lines = 2^s.
- `addresses`: array of integers, 0 to 255, possibly empty, at most 12 items. Accesses are processed in order.

**Result:** `{ "outcomes": ["hit" | "miss", ...], "hits": int, "misses": int }`, with one outcome per address.

**Conventions:**
- Address bits (8 bits, bit 7 is the top): the lowest b bits are the **offset**, the next s bits are the **index**, and the remaining 8 − b − s bits are the **tag**. The tag is `a >> (b + s)`.
- Set (line) index = `(a >> b) AND (2^s − 1)`.
- Each line starts **invalid**. An access is a **hit** if the line is valid and its stored tag equals the tag of the address. Otherwise it is a **miss**: the line becomes valid with the new tag (replacing any old tag, no counting of evictions here).
- With s = 0 there is one line; every address maps to it.

**Worked example:** b = 2, s = 2, addresses 0, 4, 8, 0, 16, 64, 4, 0.
- Index = (a >> 2) AND 3, tag = a >> 4.
- 0 → line 0, tag 0: miss. 4 → line 1, tag 0: miss. 8 → line 2, tag 0: miss. 0 → line 0, tag 0: hit.
- 16 → line 0, tag 1: miss (replaces tag 0). 64 → line 0, tag 4: miss. 4 → line 1, tag 0: hit. 0 → line 0, tag 0: miss.
- Result: `{"outcomes": ["miss","miss","miss","hit","miss","miss","hit","miss"], "hits": 2, "misses": 6}`.

---

## cache-set-assoc

Set-associative cache with LRU replacement, 8-bit byte addresses.

**Input:**
- `offset`: integer b, 0 to 3. Block size = 2^b bytes.
- `index`: integer s, 0 to 3. Number of sets = 2^s.
- `ways`: integer w, 1 to 4. Lines per set.
- `addresses`: array of integers 0 to 255, possibly empty, at most 12 items.

**Result:** `{ "outcomes": ["hit" | "miss", ...], "hits": int, "misses": int, "evictions": int }`.
- `evictions` counts misses that replaced a valid line.

**Conventions:**
- Offset, index and tag as in cache-direct: index = `(a >> b) AND (2^s − 1)`, tag = `a >> (b + s)`.
- Ways of a set are numbered 0 to w−1. Every line starts invalid, with "last used" = 0.
- Access number t (t = 1, 2, … in order of addresses) is the clock value.
- **Hit**: some valid line in the set has the tag. That line's last-used becomes t.
- **Miss with a free line**: use the lowest-numbered invalid way. Last-used = t. Not an eviction.
- **Miss with a full set**: evict the valid line with the smallest last-used value (LRU). Last-used values are always distinct, so there is no tie. Load the new tag there, last-used = t. This counts as one eviction.

**Worked example:** b = 0, s = 0, w = 2, addresses 1, 2, 1, 3, 2, 1.
- t1: 1 → free way 0 (tag 1), miss. t2: 2 → free way 1 (tag 2), miss. t3: 1 → hit way 0, last-used 3.
- t4: 3 → full, LRU is way 1 (last-used 2), evict tag 2, miss. Way 1 = tag 3, last-used 4.
- t5: 2 → full, LRU is way 0 (last-used 3), evict tag 1, miss. Way 0 = tag 2, last-used 5.
- t6: 1 → full, LRU is way 1 (last-used 4), evict tag 3, miss.
- Result: `{"outcomes": ["miss","miss","hit","miss","miss","miss"], "hits": 1, "misses": 5, "evictions": 3}`.

---

## pipeline-hazards

Five-stage in-order pipeline: IF, ID, EX, MEM, WB. One instruction is issued per cycle when nothing stalls. No branches, no structural hazards, no write-after-read or write-after-write hazards.

**Input:**
- `program`: text, at most 120 characters. Instructions are separated by `;`. Empty pieces between semicolons (for example `;;`) are skipped. Each is either `add rd rs rt` (ALU: writes rd, reads rs and rt) or `lw rd rs` (load: writes rd, reads rs). Register names are `r` followed by digits, case-insensitive. A name is compared as its text after lower-casing, so `r01` and `r1` are different registers. The digits are not read as a number. Empty text means no instructions.
- `forwarding`: `on` or `off`.

**Result:** `{ "cycles": int, "stalls": int }`
- `cycles`: the cycle number (cycles count from 1) of the last WB. 0 when there are no instructions.
- `stalls`: the sum over instructions of the empty EX cycles, that is `EX(last) − EX(first) − (N − 1)`.

**Conventions:**
- Instruction i (0-based, program order). Let `E_i` be its EX cycle, `IF_i` its IF cycle, `FID_i` the first cycle it occupies ID. Its MEM cycle is `E_i + 1` and its WB cycle is `E_i + 2`.
- Instruction 0: IF = 1, FID = 2, E = 3.
- For i ≥ 1: `IF_i = max(IF_(i-1) + 1, FID_(i-1))`, `FID_i = max(IF_i + 1, E_(i-1))`, and `E_i = max(FID_i + 1, E_(i-1) + 1, operand constraints)`.
- Operand constraints: for each source register r of instruction i, let p be the **closest earlier instruction whose destination is r**. If none, there is no constraint.
  - Forwarding on: `E_i ≥ E_p + 1` if p is an ALU instruction (result leaves EX); `E_i ≥ E_p + 2` if p is a load (result leaves MEM).
  - Forwarding off (the register file is split: written in the first half of WB, read in the second half of ID): `E_i ≥ E_p + 3`, which equals WB_p + 1.
- Stalls are the extra cycles in ID (and IF while blocked). They do not change the rules above.
- `cycles = E_(N-1) + 2`.

**Worked example:** `add r1 r2 r3; add r4 r1 r5; add r6 r4 r7`, forwarding off.
- Instruction 0: E = 3. Instruction 1 reads r1 from 0: E ≥ 3 + 3 = 6, so it stalls 2 cycles. Instruction 2 reads r4 from 1: E ≥ 6 + 3 = 9, so it stalls 2 more cycles.
- Result: `{"cycles": 11, "stalls": 4}`. With forwarding on the same program gives `{"cycles": 7, "stalls": 0}`.

---

## branch-predictor

Two-bit saturating-counter predictor for one branch.

**Input:**
- `outcomes`: text, at most 24 characters, only `T` (taken) and `N` (not taken). Empty text is allowed. Processed left to right.
- `start`: the starting counter, the text `0`, `1`, `2` or `3`.

**Result:** `{ "predictions": string, "correct": int, "wrong": int }`
- `predictions`: a string of `T`/`N`, one per outcome, the prediction made before each outcome.

**Conventions:**
- Counter c in 0..3. Predict `T` if c ≥ 2, otherwise `N`.
- After the real outcome: `T` gives `c = min(3, c + 1)`; `N` gives `c = max(0, c − 1)`.
- The prediction is compared with the outcome before the update. "correct" means equal.

**Worked example:** outcomes `TTNTTN`, start `0`.
- Each step as (counter before, prediction, outcome, counter after): (0, N, T, 1), (1, N, T, 2), (2, T, N, 1), (1, N, T, 2), (2, T, T, 3), (3, T, N, 2).
- Predictions `NNTNTT`. Only the fifth outcome matches, so correct = 1 and wrong = 5.
- Result: `{"predictions": "NNTNTT", "correct": 1, "wrong": 5}`.

---

## kmap

Karnaugh map simplification. Input is a minterm list with optional don't-cares. The result is a minimal sum of products.

**Input:**
- `vars`: integer n, 2 to 4. Variables are named A, B, C, D in that order: A is the most significant bit of a minterm, D the least significant. For n = 2 the variables are A, B.
- `minterms`: array of integers, each from 0 to 2^n − 1, distinct. These squares are 1. May be empty.
- `dontcares`: array of integers, each from 0 to 2^n − 1, distinct, and disjoint from `minterms`. May be empty.

**Result:** an array of product terms as strings, sorted in ascending ASCII order. Each term is a string of n characters in variable order A..: `1` means the variable appears uncomplemented, `0` means complemented, `-` means the variable is absent. Result `[]` means the function is 0. If every square is 1 or x, the result is the single term of n dashes (the function is 1).

**Conventions:**
- A **cube** is a string of 0/1/- with length n. Cube `c` covers minterm m if for every position k, c[k] is `-` or equals bit k of m (MSB first).
- **Prime implicants**: start with the cubes of all minterms and don't-cares (as full binary cubes). Repeatedly combine two cubes that differ in exactly one position where both have a 0/1 (not `-`) and that are otherwise identical, giving a cube with `-` there. Cubes that were combined are not primes. Cubes that were never combined are prime implicants. Collect all primes from every level.
- **Cover**: a set of primes whose union covers every minterm in `minterms`. Don't-care squares need not be covered.
- **Minimal cover**: choose a cover with the fewest terms. Among those, fewest literals (the number of non-`-` characters over all terms). Among those, the lexicographically smallest sorted list of term strings (compare the terms joined with `,`).
- The result is that chosen cover, sorted ascending. With this tie-break the result is unique.
- If `minterms` is empty, the result is `[]` (even if dontcares are given).

**Worked example:** vars 4, minterms 0 2 5 7 8 10 13 15, dontcares none.
- Squares with B = D (bits: B is value 4, D is value 1). Primes: cube `-0-0` covers 0, 2, 8, 10 (B = 0, D = 0). Cube `-1-1` covers 5, 7, 13, 15 (B = 1, D = 1).
- Both are needed, and they are the only 2-term cover.
- Result: `["-0-0", "-1-1"]`, that is the sum B'D' + BD.

---

## fetch-execute

A tiny accumulator machine with 16 memory cells. Program and data are loaded into memory.

**Input:**
- `program`: text, at most 120 characters, instructions separated by `;`, case-insensitive, at most 8 instructions. Each instruction is `LDA a`, `ADD a`, `SUB a`, `STA a`, `JMP a` or `HLT`, where a is an address from 0 to 15. Whitespace is collapsed to single spaces.
- `data`: array of integers from −99 to 99, at most 8 items. Item k is stored at address 8 + k.

**Result:** `{ "acc": int, "halted": bool, "steps": int, "memory": [16 items] }`
- `steps`: number of instructions fetched (HLT counts).
- `memory`: the 16 cells after the run. A cell holds the instruction text (for example `"LDA 8"`) if an instruction was loaded there and has not been overwritten, otherwise its number. Unused cells are `0`.

**Conventions:**
- Registers: PC starts at 0, ACC starts at 0, IR is the current instruction text.
- Loop, while not halted and steps < 30:
  - Fetch: IR = memory[PC]; PC = PC + 1; steps = steps + 1.
  - Decode: the opcode is the first word and the address is the second word.
  - Execute: `LDA a`: ACC = memory[a]. `ADD a`: ACC = ACC + memory[a]. `SUB a`: ACC = ACC − memory[a]. `STA a`: memory[a] = ACC. `JMP a`: PC = a. `HLT`: halted = true.
- The step limit is 30 instructions. If it is reached without HLT, `halted` is false.
- A memory cell used as an operand must hold a number, otherwise the run is an error.
- The fetched cell (at PC) must hold an instruction text. If it holds a number (for example, a JMP into a data cell or an unused cell), the run is an error and gives no result. PC cannot reach 16: cells 8 to 15 never hold instructions, so fetching cell 15 is already an error.

**Worked example:** program `LDA 8; ADD 9; STA 10; HLT`, data `5 7`.
- Memory: cells 0 to 3 hold the instructions, cells 8 and 9 hold 5 and 7.
- Fetch `LDA 8`: ACC = 5. Fetch `ADD 9`: ACC = 12. Fetch `STA 10`: memory[10] = 12. Fetch `HLT`: halted.
- Result: `{"acc": 12, "halted": true, "steps": 4, "memory": ["LDA 8","ADD 9","STA 10","HLT",0,0,0,0,5,7,12,0,0,0,0,0]}`.

---

## amdahl

Amdahl's law speed-up for a parallel share p.

**Input:**
- `parallel`: integer p in percent, from 0 to 100. The parallel fraction is p ÷ 100.
- `cores`: array of integers n, each 1 to 64, at most 8 items. May be empty.

**Result:** `{ "speedups": [number, ...], "limit": number | null }`
- `speedups[i]` is the speed-up for `cores[i]`, rounded to 2 decimals.
- `limit` is `1 ÷ (1 − p)` rounded to 2 decimals, or `null` when p = 100 (no limit).

**Conventions:**
- Serial share s = 1 − p. Time for n cores: `t = s + p ÷ n`, a fraction of the original time. Speed-up = `1 ÷ t`.
- Use double-precision arithmetic: `p = parallel / 100`, `s = 1 - p`, `t = s + p / n`, `S = 1 / t`. Round `S` with `Math.round(S * 100) / 100`, and round the limit `1 / s` the same way. Float rounding can differ from the exact fraction on a tie. Example: parallel 22 with 51 cores is exactly 51/40 = 1.275, but the double is just below it, so the result is 1.27, not 1.28. The limit for parallel 22 is 1.28.
- With p = 0, every speed-up is 1 and the limit is 1.
- Empty `cores` gives an empty `speedups` list; `limit` is still given.

**Worked example:** parallel 90, cores 1, 2, 4, 8, 16.
- n = 2: t = 0.1 + 0.45 = 0.55, speed-up 1.818… → 1.82.
- n = 16: t = 0.1 + 0.05625 = 0.15625, speed-up 6.4.
- Limit: 1 ÷ 0.1 = 10.
- Result: `{"speedups": [1, 1.82, 3.08, 4.71, 6.4], "limit": 10}`.

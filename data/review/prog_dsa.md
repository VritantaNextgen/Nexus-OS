# Swarm 5 review: prog.json and dsa.json

Date: 2026-12-03. Scope: `data/qbank/prog.json` and `data/qbank/dsa.json`, 50 questions each (100 checked).

## Method

- Every question was read against all six checks: correct key, a single defensible option, an unambiguous stem, an accurate explanation, code behaviour, and answer-length bias.
- Every code snippet (56) was run:
  - C/C++ at -O0 and -O2, plus ASan/UBSan, with clang and valgrind where the result depended on the toolchain.
  - Java under javac/java.
  - Python 3 under `python3 -I`.
- Every output that a stem or key relies on was compared with the real output.
- Distractors that read like plausible fixes were applied to the snippet and run. That is how the dsa-b1-029 and dsa-b1-046 problems were found.

## Summary

| Category | Count | IDs |
|---|---|---|
| Wrong key | 0 | none |
| Ambiguous stem or defensible distractor | 6 | prog-b1-007, prog-b1-008, prog-b1-026, dsa-b1-029, dsa-b1-046, dsa-b1-049 |
| Bad code (stated behaviour does not match the code) | 2 | prog-b1-010, prog-b1-023 |
| Misleading explanation | 2 | prog-b1-013, dsa-b1-031 (dsa-b1-029's explanation was also fixed) |
| Length bias | 0 | none |
| Replaced | 0 | none |

- **Fields left alone:** no `correct_index`, `code_snippet`, id, domain, subtopic, bloom_level, type or remediation_sim_id was changed. Key distribution is still {0:13, 1:13, 2:12, 3:12} in both files.
- **Length bias after the fix:** the correct answer is the unique longest option in prog 14/50 and dsa 14/50 (dsa was 15 before), and the unique shortest in prog 2/50 and dsa 4/50.

## Changes

| ID | Problem | Fix |
|---|---|---|
| prog-b1-007 | Ambiguous. The stated output `4 1` assumes a 4-byte `unsigned int`; the stem gave only endianness. | Stem now says "where unsigned int is 32 bits". |
| prog-b1-008 | Ambiguous. "A function's local variables" includes C `static` locals and closure-captured locals in other languages, which do outlive the call, so distractor 2 was arguable. | Stem restricted to C automatic (non-static) locals. Explanation notes that static locals outlive the call. |
| prog-b1-010 | Bad code. The stem said the program prints garbage or `item-2` twice. Under GCC (any -O) it prints `(null) (null)`, because GCC replaces a returned local address with NULL. clang -O0 prints garbage and clang -O2 prints `item-2 item-2`. | Stem lists all three compiler-dependent symptoms. Explanation says why GCC prints `(null)`. Key unchanged. |
| prog-b1-013 | Misleading explanation. It said "the tempting 5 assumes pass-by-value can modify the caller, and 7 or 8 assume that it can", which contradicts itself. 5 actually assumes no call changes `a`. | Explanation corrected. |
| prog-b1-023 | Bad code. The `double free detected` abort happens only in an unoptimised glibc build. At -O2, GCC removes the malloc/free pair and the program exits 0. | Stem says "An unoptimised build on glibc aborts...". Explanation says optimised builds may exit quietly but the code is still undefined behaviour. |
| prog-b1-026 | Ambiguous. The stem asked for "the defined consequence", which points to the two "Defined behaviour..." distractors when the key is undefined behaviour. | Stem now reads "According to the C++ standard, what happens when...". |
| dsa-b1-029 | Defensible distractor and wrong explanation. Option 2 (`heap.sort(reverse=True)` before popping) makes this program print 87, the stated goal. The explanation claimed that fix was wrong. | Option 2 now uses an ascending `heap.sort()`; checked by running, it still prints 23. Explanation rewritten. Side effect: the key is no longer the unique longest option. |
| dsa-b1-031 | Misleading explanation. 55 comes from an inner bound of `j <= i`, not from "where the inner loop starts". | Explanation corrected. |
| dsa-b1-046 | Defensible distractor. Option 1 (`hi = a.length`) makes `search(a, 7)` return 3 (checked by running), so it looks like a fix for the reported bug, although it breaks `search(a, 3)`. | Option 1 replaced by a clearly wrong int-overflow claim (impossible with four elements). Explanation covers it. Key unchanged. |
| dsa-b1-049 | Ambiguous. "Would make A* return a suboptimal path" is false on an obstacle-free grid, where 2x Manhattan still finds an optimal path. Inadmissible means it *can* fail. | Stem now reads "is not admissible, and so can make A* return a suboptimal path". Explanation mentions detours. |

## Checked with no change needed

The other 90 questions were checked and left unchanged.

- Every code_trace output matched a real run, for example:
  - prog-b1-003 printed -397483648.
  - dsa-b1-002 printed 55 177.
  - dsa-b1-007 printed 47 25.
  - dsa-b1-035 printed [1, 3, 2, 5, 9, 8].
  - dsa-b1-050 printed [4, 6, 7, 9].
- The stated symptoms in the scenario questions also reproduced:
  - prog-b1-018: ASan reported heap-use-after-free at `first = 99`.
  - prog-b1-035: valgrind reported 4,000 bytes definitely lost and printed only `~Base`.
  - prog-b1-006: hangs.
  - prog-b1-040: prints a value below 200000.
  - dsa-b1-041: raises RecursionError.
- Numeric claims in explanations were rechecked, for example the 0.1 sums in prog-b1-006 and the 19 memoized calls in dsa-b1-002.

## Verifier

`python3 verify_qbank.py data/qbank/prog.json data/qbank/dsa.json --per-domain 50` prints PASS.

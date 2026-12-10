# Algorithm check: strings group

Validator reference: `tools/algo_ref/strings.py`
Spec: `docs/algo_specs/strings.md`
Verifier run: `python3 tools/verify_algos.py --files strings.js`
Scratch folder: `/tmp/algo-strings-validator`

## Result

- Algorithms in the group: 10 (naive-match, kmp, rabin-karp, horspool, z-algorithm, longest-palindrome, trie, aho-corasick, anagram-check, suffix-array).
- All 10 have a `REF` entry. No `CHECK` entry was needed, because every spec defines a unique result.
- Verifier output: `algorithms=10 files=1 frames=7088 tests=50 random-runs=300`, then `PASS (node half)` and `reference comparisons: 300 PASS`.
- Disagreements between the JavaScript and the reference: **0**.
- Spec wording problems found: **3** (empty-pattern gap in the step text, undefined initial best in longest-palindrome, and no summary/complexity/pseudocode in the spec). Details below.

## Comparisons run

1. Verifier: 50 tests and 300 random reference comparisons (30 per algorithm), all agree.
2. Worked examples from the spec, checked by hand and by code (13 examples): all match the stated results. Examples include the KMP table `[0, 0, 1, 2, 0, 1, 2, 3, 4]`, the Horspool shifts, the trie count of 5, the Aho-Corasick triples, the anagram pair, and the suffix array for `banana`.
3. Scratch cross-check (`/tmp/algo-strings-validator/check_spec.py`): 20,000 random texts (alphabet A, B, C, text length 0 to 24, pattern length 1 to 8). Each implementation of the spec's own step text was compared against brute-force occurrences:
   - KMP failure table and scan: 0 failures.
   - Z-algorithm (with separator): 0 failures.
   - Rabin-Karp rolling hash: 0 failures.
   - Horspool shift table: 0 failures on the cases within its bounds.
   - Regex lookahead `(?=pattern)` against slicing: 0 failures.

## Disagreements

None. The verifier reported no failing input for any of the 10 algorithms, so there was no case to adjudicate and no reference was changed after the first write.

## Spec review

### S1. Empty pattern: the step text contradicts the global rule (spec gap, not a JS defect)

The global conventions say an empty pattern gives `[]` for every matching entry. The step text does not implement this for most entries:

- **z-algorithm:** with m = 0, the rule "if i > m and z[i] == m, report i - m - 1" reports every text position. For `text = "ab"` it reports `[0, 1]`. The global rule says `[]`.
- **horspool:** with m = 0, the default shift is 0, so `s = s + shift[...]` never advances and the search loops forever.
- **naive-match:** "try every start s from 0 to n - m" with m = 0 reports every position from 0 to n.
- **kmp, rabin-karp:** the step text reads `pi[m-1]` or the rolling update `256^(m-1)` with m = 0, which is undefined.

The global rule resolves this in principle, but a second implementer following the step text literally would get wrong or non-terminating output. **Recommended fix:** add "If m = 0, the result is `[]`" as the first convention in each of these five sections.

### S2. longest-palindrome: the initial "best" is not defined (spec gap)

The spec says "Keep the best palindrome only when the new one is strictly longer", but it does not say what the best is before the first centre. The gap centres (odd c) can produce a palindrome of length 0 (`text[lo] != text[hi]` at the first step). If the initial best is taken as "none", the first length-0 gap centre could be stored as a result. The reference uses `None` as the start value and any non-empty palindrome replaces it, so a length-0 result never wins. The spec should state: "the best starts as none; a centre replaces it only when its palindrome is non-empty and strictly longer."

### S3. KMP failure-function wording (checked: correct)

The spec says `pi[i]` is "the length of the longest proper prefix of pattern[0..i] that is also a suffix of it", with the usual update `k = pi[i-1]`, `while k > 0 and pattern[i] != pattern[k]: k = pi[k-1]`, then `if pattern[i] == pattern[k]: k = k + 1`. This is the textbook (CLRS-style) failure function. The worked table `[0, 0, 1, 2, 0, 1, 2, 3, 4]` for `ABABCABAB` was recomputed by hand and matches. The scan step (`q = pi[m-1]` after a match) is also correct. The KMP reference uses brute-force slicing, and the spec's procedure agrees with it on 20,000 random cases.

### S4. Summary, complexity and pseudocode are not in the spec (review could not be done)

The brief asks the validator to review each algorithm's summary, complexity and pseudocode in the spec. `docs/algo_specs/strings.md` contains only input, result, conventions and a worked example. It has none of those three fields, so no factual check of them was possible from this spec. I did not open `site/algos/strings.js` to check them, as the brief forbids. **Recommended fix:** either add those fields to the spec contract or change the brief so the review reads the JavaScript summaries through a separate, non-validator step.

### Minor, no action needed

- suffix-array: the spec says the sort is insertion sort, which the catalogue calls "naive sort". The result is unique, so the method cannot change the output. The spec gives no result fingerprint for the sort (for example a comparison count), so a different sort would not be caught. This is a choice, not an error.
- trie and anagram-check: spec conventions (distinct words, letters only, case folding) were implemented exactly as written.

## Files written

- `tools/algo_ref/strings.py` (new, the validator's reference)
- `docs/audit/algo-check-strings.md` (this file)
- Scratch only: `/tmp/algo-strings-validator/check_spec.py`

No JavaScript, engine, example or other group file was edited.

# Algorithm content audit: group "strings"

Scope: learner-facing text only in `site/algos/strings.js` (summary, complexity, name, family, code lines, note strings, input labels, preset labels) and the prose of `docs/algo_specs/strings.md`. No logic, results, tests, `gen` or input keys were changed. No code array changed length, so every frame's pseudocode line index still points at the right line. Scratch: `/tmp/algo-content-trees-strings`.

Verifier after editing: `python3 tools/verify_algos.py --files strings.js` gives `algorithms=10 files=1 frames=7088 tests=50 random-runs=300`, `PASS (node half)`, `reference comparisons: 381`, `PASS`. The audit `algo-check-strings.md` recorded 300 reference comparisons. This run reports 381. I did not change any logic and did not investigate the difference, so it is noted here only.

## Factual fixes

| # | Entry | Was | Now | Why |
|---|---|---|---|---|
| F1 | rabin-karp complexity | "Time, typical: O(n + m)" | "Time, expected: O(n + m)" | Rabin-Karp's linear bound is an expected bound, which depends on how few false alarms occur. The worst case is O(n × m). |
| F2 | rabin-karp complexity | "Time, worst (many false alarms)" | "Time, worst (every window a false alarm)" | The worst case needs a false alarm at every window, not just many. |
| F3 | naive-match complexity | "Time, typical English-like text: close to O(n)" | "Time, average on ordinary text: often close to O(n); not guaranteed" | The O(n) behaviour on ordinary text is typical, not a guarantee. |
| F4 | horspool complexity | "Time, typical: sublinear: often O(n / m) comparisons" | "Time, average on ordinary text: sublinear: often about n / m comparisons" | The n / m figure is an average for typical text, not a worst-case or general claim. |
| F5 | horspool summary | "skips most positions without reading them" | "often skips many positions without comparing them" | "Most" overstated the skip rate. |
| F6 | trie summary | "Cost depends on the word length, not on how many words are stored" | "Looking up one word costs time in its length, not in how many words are stored" | True for lookup. Prefix listing also visits every node below the prefix, so the sentence could not cover it. |
| F7 | trie complexity | "Prefix listing: O(L + output)" | "O(L + nodes below the prefix)" | The walk visits nodes, not just the words it outputs. Words share nodes, so output count alone understates the cost. |
| F8 | aho-corasick summary | "the longest shorter string that is also a trie node" | "the longest proper suffix of that node's string (a shorter suffix) that is also a trie node" | A fail link is a proper suffix that is a trie node, not any shorter string. |
| F9 | aho-corasick summary | "the time does not grow with the number of patterns" | "searching costs O(n) plus one step for each reported match, however many patterns there are" | Overclaim. The number of reported matches (z) can grow with the number of patterns. |
| F10 | aho-corasick complexity | Build O(total pattern length); Search O(n + number of matches); Space O(total pattern length) | Build O(m); Search O(n + z); Overall O(n + m + z); Space O(m), each with its variable defined | Makes the brief's bound explicit and defines m and z. |
| F11 | aho-corasick fail-link notes (13 notes) | "the longest shorter node that is also a suffix of it" | "the longest proper suffix of it that is also a trie node" | Same precision as F8. |
| F12 | suffix-array complexity | "about n²/2 comparisons" | "insertion sort makes up to about n²/2 comparisons, and each compares up to n characters" | "Up to" is the correct bound, and the wording says what the n²/2 counts. |

Factual checks that passed without change: KMP is linear in n + m and uses O(m) space; KMP's failure table `[0, 0, 1, 2, 0, 1, 2, 3, 4]` for `ABABCABAB`; Z-algorithm is linear with the separator; the Z box rule; longest-palindrome is O(n²) with 2n - 1 centres; Horspool's worst case O(n × m); naive's worst case O(n × m); the suffix-array O(n³) worst case for insertion sort on suffix comparisons.

## Clarity fixes

| # | Entry | Change | Why |
|---|---|---|---|
| C1 | kmp first note | Defines the border (the length of the longest proper prefix of pattern[0..i] that is also a suffix) before it is used | "Border" appears in later notes, and `pi[i]` was described with no definition. |
| C2 | rabin-karp summary | "Good for finding one pattern among many, and it generalises ..." becomes "Because it compares numbers, it extends to a set of patterns: check each window's hash against every pattern hash." | The old sentence could be read as "many texts". The new one says what is meant. |
| C3 | rabin-karp first note | "Give each string a number (its hash, computed from its character codes)." | Defines hash on first use. |
| C4 | rabin-karp done note | "1 character checks, 0 false alarm(s)" becomes "1 window(s) had equal hashes and were checked character by character; 0 of them were false alarm(s)." | The old note had a grammar error ("1 character checks"). The new note says what a check is. |
| C5 | horspool jump note | Adds "(the full length: no earlier letter of the pattern matches it)" when the shift equals m | A reader could not tell why a letter gives a full-length jump. The condition is `jump === m`, which holds exactly when no letter at positions 0..m-2 has that value, so the parenthesis is correct for letters both in and out of the pattern (for example the pattern's final letter). |
| C6 | z-algorithm first note | "z[i] counts how many characters from position i of S match the start of S." | The old wording, "how far S from position i copies its start", was ungrammatical and unclear. |
| C7 | z-algorithm summary | "Keep the box [l, r), the rightmost stretch already known to match the start of S, and reuse its values ..." | Defines "box" before it is used. |
| C8 | longest-palindrome complexity | "O(n²): 2n - 1 centres, each expanding up to n characters" | Explains why the bound is n². |
| C9 | aho-corasick summary | "the node's string" is written with an escaped apostrophe, in the same sentence as F8 | Part of F8. Listed here only because the escape is needed in the single-quoted string. |

## Spec changes (`docs/algo_specs/strings.md`)

| # | Section | Change | Why |
|---|---|---|---|
| S1 | naive-match, kmp, rabin-karp, horspool, z-algorithm, Conventions | New first bullet: "If the pattern is empty, the result is `[]`. This is checked first, before any other step." (with a section-specific reason in kmp, rabin-karp, horspool and z-algorithm) | The audit's S1. The step text failed for m = 0: naive reported every position, horspool looped forever (shift 0), kmp and rabin-karp read `pi[m-1]` or `256^(m-1)` at m = 0, and z reported every text position. The global rule was there, but a second implementer following the step text would get wrong or non-terminating output. |
| S2 | longest-palindrome, Conventions | "The best palindrome starts as none, with length 0. A centre replaces it only when its palindrome is non-empty and strictly longer." | The audit's S2. The spec did not say what the best is before the first centre. The code already behaves this way. |

The audit's S3 (KMP failure function) was checked and needed no change. The audit's S4 (no summary, complexity or pseudocode in the spec) is outside the spec's scope, so it was not changed, as the brief asks.

## Counts

- Factual fixes: 12 (F1 to F12). F11 touches 13 fail-link notes and is one change.
- Clarity fixes: 8 (C1 to C8). C9 is not a separate change; it records the escape needed for F8.
- Spec changes: 2 (S1 covers five sections; S2 covers one).

## Open items for the main session

- The validator reference (`tools/algo_ref/strings.py`) was not opened or edited. The spec change S1 states the empty-pattern rule in each section, so a reference written from the spec now agrees with the empty-pattern tests.
- The reference comparison count (381 now, 300 in the earlier audit) is not explained by these edits, which change no logic. It is recorded above and not investigated.

# Algorithm content review: gaps-dsa

Scope: learner-facing text of the 25 algorithms in `site/algos/gaps-dsa.js` (summary, complexity, pseudocode, input and preset labels, step notes) and the prose of `docs/algo_specs/gaps-dsa.md`. No logic, results, tests, `gen` or input keys were changed. The frame count (11030), test count (112), random runs (750) and reference comparisons (938) are unchanged.

Gate after the edits: `python3 tools/verify_algos.py --files gaps-dsa.js` prints `PASS (node half)` and `PASS`.

Method: the full learner text was dumped with `node tools/algo_text.js gaps-dsa.js`, and each summary, complexity line, pseudocode line and default-run note was checked against the code it describes. The spec was checked against the code. Claims that were not obvious were tested with a scratch script at `/tmp/algo-content-gapsdsa/probe.js`, which loads the lab's own `engine.js` and `gaps-dsa.js`.

## Counts

- Algorithms reviewed: 25 (every summary, complexity block, pseudocode block and default-run note).
- Summaries edited: 13.
- Complexity rows edited: 4.
- Pseudocode lines edited: 9, in 8 algorithms.
- Text replacements in the JS in total: 51 (summaries, complexity rows, pseudocode lines, step notes and labels), plus one apostrophe fix so a single-quoted summary parses. The changes are listed by algorithm below.
- Frame line indices corrected: 9 (listed below).
- Spec prose edits: 9 occurrences in 8 edit operations (S1 to S8).
- Factual errors fixed: 12 (marked **F** below).
- Spec ambiguities resolved: 6 of the 8 in the audit. The other 2 were already stated in the spec (see "Not changed").

## Factual errors fixed (F)

- **F1 comparison-lower-bound, summary.** It said each comparison "can at best halve" the orders. The lower-bound argument is that each answer leaves at least half, so the summary now says that.
- **F2 comparison-lower-bound, pseudocode line 3 and the chain notes.** They said "at most ceil(orders / 2^k) orders remain". That is the wrong direction for a lower bound: the worst answers always leave at least that many. The pseudocode, the chain labels (`≤` became `≥`) and the frame notes now say "at least".
- **F3 comparison-lower-bound, bound note.** It said "at least 2.58 comparisons are needed". A whole number of comparisons is needed, so the note now says the count must be at least 2.58, which means at least 3 whole comparisons.
- **F4 master-theorem, summary and case-1 note.** The printed exponent (for example `Θ(n^1.58)`) is rounded to 2 decimals for display. The text now says so. The exact value for a = 3, b = 2 is log₂3 ≈ 1.58496. The spec was changed to match (see S2).
- **F5 manacher, step notes.** Step 2 said centre 0 is "inside the rightmost palindrome" before any palindrome exists. Step notes also said "It is now the rightmost palindrome" when a palindrome only reached the current right edge (centres 9 and 11 in the default run). The code only moves the right edge when a palindrome goes strictly past it. Notes now state the edge values, which is true in every case.
- **F6 max-subarray-dc, done note.** It printed "indices 3 to 6", while the result has `to: 7`. The note now says 7 is the exclusive end.
- **F7 introsort, final frame.** The "Done" frame lit line 6 (the recursive calls). The done line is 7.
- **F8 introsort, pivot note.** It printed "Median of a[lo], a[mid] and a[hi]" after the swap, so the three values shown were not the original candidates (for example [4, 3, 2, 1] printed "Median of 4, 1 and 3"). The note now names the candidates without repeating values that the swap has moved.
- **F9 doubly-circular-list, done frame.** It lit line 5 (the circular rule). The done line is 6.
- **F10 undirected-cycle, pseudocode line 0.** It said "parent = none for every node", but the code keeps the parent as a parameter of `dfs`, not an array. Line 0 now says only what is stored.
- **F11 timsort-lite, summary and pseudocode.** The summary did not say the lab's simplifications plainly. It now says the lab never reverses a strictly descending run, unlike production Timsort, and has none of its galloping merges. The pseudocode rule now gives the exact condition: merge X with Y if X < Z, else Y with Z.
- **F12 fft and strassen, summary and complexity.** The FFT summary said the product comes out "exactly" from floating point. It is now qualified (exact for these small sizes, but rounding is an approximation in general). The Strassen exponent is now 2.807 (log₂7), not 2.81. The FFT extra space is now "O(n) live at a time; O(n log n) allocated over the recursion".

Other factual precision fixes (not counted above):
- inversion-count summary: checking every pair takes about n²/2 comparisons, not n².
- matrix-exponentiation complexity: the multiplication count applies to 2 × 2 matrices. A k × k product is O(k³).
- optimal-bst summary: the root is at depth 1 (this is the convention the cost uses). The complexity row mentions Knuth's O(n²) optimisation, which is not implemented.
- gray-code summary: "error-tolerant signalling" was vague. It now names rotary encoders and the one-bit property.
- stable-matching step 5: a rejected proposer "stays free" and is queued again, so the note now says it will try its next choice.
- jump-game step notes: "the reach becomes 4" when the reach did not change. The note now gives the index reached and says the farthest reach is now the value.
- multi-source-bfs done note: an unreached open cell is `-1` and a wall is `null`. The note now says so.
- dag-shortest-path relaxation note: the first path to an unreached node was called "a shorter path". It now says "a new best path".

## Changes by algorithm

### graph-representation
- Pseudocode line 3: "append v to adjacency[u]" became "if v is not listed: append ..." (the code skips duplicates; the note already said so).

### undirected-cycle
- Pseudocode line 0 (F10).

### queue-ops, singly-linked-list, doubly-circular-list
- No text change to summaries. Operation-text rules added to the spec (S1).

### comparison-lower-bound
- Summary (F1). Summary now also says the count is rounded up to a whole number.
- Pseudocode lines 2 and 3 (F1, F2).
- Bound note (F3). Chain labels and chain notes (F2).
- Worked example in the spec (S3).

### master-theorem
- Summary: "T is n^c" became "T is Θ(n^c)"; a sentence on the rounded exponent was added (F4).
- Case-1 note: adds "The exponent is rounded to 2 decimal places for display." (F4).
- Level notes: "The level's work is num/den of n^k" became "Its work is num/den times n^k (a^i over b^(ik))". The old wording did not show where the fraction comes from.

### binary-search-answer
- Summary: added why binary search is valid here, and defined "monotone".

### timsort-lite
- Summary (F11). Pseudocode line 4 (F11).

### introsort
- Summary: says what Lomuto partitioning does and that the lab version is simpler. Term defined.
- Pivot note (F8). Done frame line 6 → 7 (F7).

### inversion-count
- Summary: n² became about n²/2.
- Merge-start note: the note describes a merge but was lit on line 2 (split). Note reworded and the frame moved to line 3 (merge).

### largest-rectangle
- Pseudocode line 4: the tie rule is now stated ("ties keep the earlier one"). The code uses a strict `>`, so the first rectangle in pop order with the largest area is kept.

### doubly-circular-list
- Done frame line 5 → 6 (F9).

### manacher
- Summary: "inside" became "at or before the right edge", matching `i <= R`.
- Pseudocode line 1: same change.
- Step notes (F5), two notes.

### multi-source-bfs
- Done note: says -1 is unreached and null is a wall (F-list above).

### dag-shortest-path
- Summary: "the Dijkstra method" (grammar).
- Pseudocode line 2: says "take the smallest ready node", matching the code's sort, not "pop".
- Relaxation note: "a new best path" (F).

### stable-matching
- Step 5 note: "will try its next choice".

### jump-game
- Pseudocode line 0: says what an empty row answers.
- First frame: line 0 → 1 when the row is not empty (the reach is set on line 1). Empty rows keep line 0.
- Step note: says the index reached and that the farthest reach is now the value.

### optimal-bst
- Summary: root at depth 1 (the cost convention).
- Complexity: notes Knuth's O(n²) variant, not implemented.

### gray-code
- Summary: rotary encoders.

### euler-totient
- No change. Checked: φ values and the 11 updates in the default run match a hand sieve.

### max-subarray-dc
- Summary: "best suffix" and "best prefix" now say which block (defined inline).
- Frame lines: base case 0 → 1; crossing 2 → 3; "Largest of" 3 → 4; done 4 → 5 (both the normal and empty-row done frames) (F6 for the done note).

### strassen
- Summary (F12). Complexity row (F12).

### fft
- Summary: "exactly" qualified (F12); twiddle factors defined.
- Complexity row (F12).

### matrix-exponentiation
- Complexity row: 2 × 2 multiplication count, and k × k cost (see above).

### Checked and left unchanged
- Summaries, complexity and pseudocode of: queue-ops, singly-linked-list, dynamic-array-resize, euler-totient, and the parts of graph-representation, binary-search-answer, inversion-count, stable-matching and gray-code not listed above; and every frame index not listed above. Each was traced against the code; the default-run notes match the code path.

## Spec changes (`docs/algo_specs/gaps-dsa.md`)

- **S1** queue-ops, singly-linked-list, doubly-circular-list (operation text): `n` is an optional minus sign followed by digits; a leading `+` is not accepted; leading zeros are read normally; items are trimmed. This resolves audit ambiguity 1. Checked against the regexes in the code.
- **S2** master-theorem, case 1: `c` is `logba` as printed, rounded to 2 decimals. The printed exponent is therefore rounded (1.58 for log₂3). This resolves audit ambiguity 5 and factual error 1. The spec previously said "written as a JavaScript number", which was ambiguous.
- **S3** comparison-lower-bound, worked example: "log2(6) = 2.585 rounds to 2.58" became "log2(6) ≈ 2.58496, which rounds to 2.58". This is the audit's factual item 2.
- **S4** largest-rectangle: "goes to the one found first" became "goes to the one popped first; the first rectangle in pop order with the largest area is kept". Checked: `[2, 0, 2]` keeps the first pop of area 2. This resolves ambiguity 4.
- **S5** undirected-cycle: `visitOrder` gets each node when the search enters it. The closing neighbour is already in the list and is not added again. Checked: the probe gives `["A", "B", "C"]` for the closing edge C-A. This resolves ambiguity 6.
- **S6** stable-matching: a blank item (for example a trailing comma), or an item with no colon, makes the result `null`. Checked: `A: X Y, B: X Y,` gives `null`, and two empty texts give an empty match. This resolves ambiguity 2.
- **S8** manacher: the text may contain any characters, including `#`. Each comparison pairs symbols of the same parity in T, so a separator is never compared with a text character. Checked: 3000 random strings over `a`, `b`, `#` match a brute-force longest palindrome (0 mismatches). This resolves ambiguity 3.

## Not changed (audit items reviewed)

- **Ambiguity 7** (dag-shortest-path, parallel edges): the spec already says `indeg` counts repeats and that every out-edge is relaxed in alphabetical order of its target. No change needed.
- **Ambiguity 8** (fft rounding): the spec's general rule is "round half up, not to even", and the lab's `Math.round` follows it. No change needed.
- **Factual item 3** (missing summary, complexity and pseudocode in the spec): the spec still has no such sections, because the validator only reads the input/result contract. These fields were reviewed directly from the lab text in this pass, and the changes are listed above.
- **Factual item 4** (timsort naming): the summary now says what the lab leaves out.

## Verification

- `python3 tools/verify_algos.py --files gaps-dsa.js`: PASS (node half), PASS (reference).
- Diff against the pre-edit copy: only string literals (summaries, complexity rows, pseudocode, notes and labels), the frame line numbers listed above, and one frame-line expression (`snap(n ? 1 : 0, ...)` in jump-game) changed. No logic.
- Probes (scratch, not committed): undirected visitOrder; largest-rectangle tie; master exponent (log₂3 = 1.58496..., printed 1.58); max-subarray exclusive end; stable-matching blank item (null) and empty input; Manacher with `#` (3000 random strings, 0 mismatches).

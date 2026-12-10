# Algorithm content review: group `dp`

Scope: learner-facing text only. Edited files: `site/algos/dp.js` (summary, complexity, name, code lines, note strings, preset labels, and frame line indices where noted) and `docs/algo_specs/dp.md` (prose). Logic, results, tests, `gen` and input keys were not changed.

Gate: `python3 tools/verify_algos.py --files dp.js` prints `PASS (node half)` and `reference comparisons: 555  PASS`.

## Counts

- Factual fixes: 10 in `dp.js`, 3 in `dp.md`.
- Clarity fixes: 12 in `dp.js` (the plural fix in coin-change-min counts as one; the egg-drop "trial" definition is counted under factual fix 10 only).
- Frame line-index fixes: 6 (in 4 algorithms).
- Checked with no change needed: fibonacci-dp tabulation, coin-change-min greedy counterexample, knapsack-01 and knapsack-unbounded bounds, edit-distance bound, matrix-chain O(n³), rod-cutting O(n²), grid-paths, catalan recurrence.

## Factual fixes

1. **fibonacci-dp: name and summary.** The name said "memoisation versus tabulation", but the lab only shows tabulation. Renamed to "Fibonacci: tabulation (bottom-up)" and the summary now says a memo table would reach the same values.
2. **fibonacci-dp: naive complexity.** `O(2^n) calls` is a valid but loose upper bound. Now reads "a loose bound; the real count grows about 1.618^n".
3. **coin-change-ways: duplicates.** The code already drops repeated coin values (`new Set`), and the spec says so, but the summary did not. Added "A value listed twice counts as one coin type" and changed the pseudocode line to "for each distinct coin c". The old summary claim that earlier coins are "counted first, which is what stops the order from mattering" was imprecise; replaced with the outer-loop explanation.
4. **lis: "run" means "subsequence".** The summary, done note and traceback note called the answer a "run". A run usually means contiguous, but the answer allows gaps. Now "subsequence" throughout. The summary also states that this is the textbook O(n log n) method.
5. **lis: traceback note.** "Its parent is the element before it" implied the adjacent array element. The parent is the previous element of the subsequence (a back-pointer), so the note now says that.
6. **rod-cutting: preset label.** "Cutting pays (2 for 5, 5 for 2)" is false for `prices 2 5`: the whole rod (5) beats two pieces of length 1 (4). Renamed to "Whole rod wins (length 1: 2, length 2: 5)".
7. **subset-sum: NP-completeness.** The old summary said the problem is NP-complete because of "the same kind of search", which is vague. Now says Subset sum is NP-complete, and that this table is pseudo-polynomial, O(n × T), so it is practical only for small targets.
8. **word-break: complexity.** `O(n² × word length)` did not match the code, which copies each candidate piece with `slice`. Now `O(n³)` worst case: n² substring checks, each copying up to n letters.
9. **catalan: closed form.** The complexity line said "a check on the table", but the lab does not check it. Now "a shortcut the lab does not use".
10. **egg-drop: lab bound versus textbook.** The summary did not say the lab tries every floor, which is O(K × F²). Added that a binary search for the best floor would give O(K × F × log F), and that the lab does not use it. Also defined "trial" as one drop.

## Clarity fixes

1. coin-change-min: singular and plural ("1 coin", "2 coins") in four notes, via a `cw` helper; "can use" became "can be made with".
2. coin-change-min: traceback note now says why the coin is taken ("by adding coin c").
3. coin-change-ways: "Add coin" note explains `ways[x - c]` and why one coin can repeat.
4. knapsack-01: initial note explains the all-zero row and column (no items, or no room, nothing can be packed).
5. knapsack-01: a skip note that said "as good here" now says taking the item does not beat skipping it.
6. knapsack-01: traceback note explains why a changed value means the item is needed.
7. edit-distance: first row and column note explains deletes and inserts against an empty string.
8. edit-distance: each traceback step now gives its reason (match, diagonal plus 1, cell above plus 1, cell to the left plus 1).
9. matrix-chain: summary defines "scalar multiplication" as a single number-by-number product.
10. rod-cutting: summary says `price[i]` is the price of a piece of length i; complexity note says it is a special case of unbounded knapsack.
11. subset-sum: complexity note says time grows with the target value, not only with the count of numbers.
12. longest-palindromic-subsequence: match note says the two end letters wrap the best inside, giving inside + 2.

## Frame line-index fixes

Each one was checked against the pseudocode indices in the same entry.

1. knapsack-01, initial frame: `line 1` to `line 0`. Its note describes the initialisation in `dp[i][0]` / `dp[0][w]`, which is line 0.
2. coin-change-min, "No coin combination makes x": `line 5` (done) to `line 3` (the coin comparison that fails).
3. matrix-chain, candidate-split frames ("Split after A_k"): `line 3` to `line 2` (the split loop).
4. matrix-chain, "m[i..j] = best" frames: `line 2` to `line 3` (the assignment of m[i][j]). Fixes 3 and 4 were a swap.
5. subset-sum, traceback frames: `line 4` to `line 3` (the traceback line).
6. subset-sum, done frame: `line 5` to `line 4` (the done line). The "No subset" frame stays on line 5 (the final check).

## Spec fixes (`docs/algo_specs/dp.md`)

1. **lis, `sequence`.** Was "one such subsequence", which reads as any valid answer. Now "the subsequence that the traceback below builds", so a second implementation produces the same answer.
2. **egg-drop, result.** Was "identify the critical floor (or establish that the egg breaks on none of the floors)", which left the outcome set undefined. Now the outcomes are: the critical floor is 1..F, or none (F + 1 outcomes). Checked: 2 eggs and 10 floors need 4 drops, since 1 + 4 + 6 = 11 >= 11 outcomes, and 3 drops give 1 + 3 + 3 = 7 < 11.
3. **grid-paths, invalid input.** Was silent on what to do with unequal rows or an empty string. Now says such text is not a valid grid, is never generated or tested, and has no defined result. See the open issue below.

Coin-change-ways duplicates (ambiguity A in the dp audit): the spec already said duplicates are removed, keeping first-seen order, and the code does this, so the spec and code agree. No change needed.

## Open issue for the logic owner (not changed)

- **grid-paths with an empty grid.** `run({ rows: "" })` returns `result: undefined` instead of `null` (verified by running the file with a stub engine). The brief requires `null` for no answer, never `undefined`. The spec now excludes this input, but the run itself needs a fix: either reject it or return `null`. This is a logic change, so I did not make it.

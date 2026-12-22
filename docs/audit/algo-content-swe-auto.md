# Content review: swe-auto

Scope: learner text in `site/algos/swe-auto.js` (summary, complexity, pseudocode, input labels, presets, step notes) and the prose of `docs/algo_specs/swe-auto.md`. No logic, results, tests, `gen` or input keys were changed. Each default-run note was checked against the pseudocode line it lights.

Verification after the edits: `python3 tools/verify_algos.py --files swe-auto.js` prints `PASS (node half)` and `PASS` (14 algorithms, 59 tests, 420 random runs, 522 reference comparisons).

Edge cases were probed in a scratch script (`/tmp/algo-content-auto/probe.js`) before the spec was written: round robin with no servers and no requests returns `{"assigned":[],"counts":[]}`; round robin with no servers and requests above 0 throws; linear regression with no points returns the whole result `null`; semver accepts commas and runs of spaces.

## Counts

- Factual fixes: 11 (text), plus 1 frame index fix.
- Clarity fixes: 13.
- Spec ambiguities resolved: 3 (the audit's semver, linear-regression and round-robin items), plus the Words convention exception that the semver ambiguity depended on.

## Factual fixes

1. **line-diff, summary.** The old text said a "table of shared-run lengths" was filled. The table holds longest-common-subsequence lengths for every pair of file endings. Also replaced a claim about real diff tools with an accurate one: they use faster methods that aim for a similar short script, and some trade exactness for speed on large files.
2. **line-diff, pseudocode lines 4 to 6.** The walk did not say what happens when one file is used up. As written it would read `old[i]` or `L[i+1][j]` past the end. The lines now guard both indices and say that a used-up side counts as no match.
3. **three-way-merge, summary.** "This is the method that tools such as version control systems use" overstated it. Now says Git uses the same idea with more refined rules and the lab shows the basic version.
4. **dependency-resolution, summary.** "The arrows form a cycle" was not quite right: the stuck packages include anything waiting behind the cycle. Now says the arrows contain a cycle, and that the stuck packages are listed too.
5. **round-robin-lb, summary.** "A slow server is not overloaded" was an overclaim. A slow server holds connections longer, so it gets fewer new requests.
6. **cache-aside, summary.** Added the exact-expiry rule (an entry is invalid at the moment its time runs out, as the spec says) and the lab's single-operation simplification. A real cache can race, so a read that started before a write may put an old value back.
7. **kmeans, summary.** Added that k-means settles only at a local optimum, and that a different start can end in a worse grouping. The old text implied it always finds the best grouping.
8. **knn, complexity "Time per query".** Was O(n log n) only. The distance step costs O(n × d) per query (d = number of coordinates), so the row now shows O(n × d) plus the sort used in this version.
9. **perceptron, summary and step note.** "It nudges the boundary toward that point" is wrong for a point of the negative class, which moves the boundary away from it. Both now say the weights and bias are adjusted so the point lands on its correct side.
10. **decision-tree-gini, summary.** "An exact whole-number score" was wrong: the score is a fraction (for example 8/3). Now says the score is exact and compared without rounding, and that the notes show two decimals.
11. **naive-bayes, summary.** The old sentence said Laplace smoothing "adds one to every count". It also adds the vocabulary size to the class total. Corrected, and the summary now defines `ln`.
12. **confusion-matrix, step frames FN and TN (frame index).** The frames said "Count it as FN" / "Count it as TN" on pseudocode line 2, which covers only TP and FP. FN and TN are defined on line 3. Changed those frames to line 3 (the snap call now uses line 3 when the kind is FN or TN). Two frames change in the default run.

## Clarity fixes

1. **line-diff, step 1 note.** Defined "below" (the next old line) and "right" (the next new line).
2. **semver-sort, step note on a tie.** "so 1.0.0 stops here" now reads "so 1.0.0 belongs right after it", which states where the key goes.
3. **round-robin-lb, summary.** Says the five-of-seven pattern repeats every seven requests.
4. **round-robin-lb, wrr step notes.** Explains that each total goes up by its weight, and why the winner's total drops by the sum of all weights ("so the smaller servers get their turn").
5. **retry-backoff, pseudocode line 0.** Replaced the engine name `H.rng` with plain language ("a seeded generator"), since learners should not see engine identifiers.
6. **retry-backoff, step note 2.** Says u is a number from 0 up to, but not including, 1.
7. **kmeans, first note and distance notes.** Defined C1 and C2 (the centres in order), and says the distances are to the centres in that order.
8. **linear-regression-gd, summary.** Defined the mean squared error and the gradient, and said that a step "against the gradient" lowers the error.
9. **knn, final vote note.** "The most votes is A" now reads "A has the most votes".
10. **perceptron, summary.** Defined an epoch as one full pass over the points.
11. **decision-tree-gini, first note and leaf notes.** Defined the split score (zeros squared plus ones squared, divided by side size; higher is purer). The "ties go to 0" wording now appears only where a tie is possible.
12. **naive-bayes, vocabulary note.** Gives the smoothed-chance formula in words, with V filled in.
13. **confusion-matrix, summary.** F1 is described as the harmonic mean of precision and recall.

## Spec changes (`docs/algo_specs/swe-auto.md`)

1. **Common conventions, Words.** Removed `semver-sort` from the whitespace-only list and added the exception, so the convention matches the code.
2. **semver-sort, input `versions`.** The text is split on runs of spaces, commas, or both, with empty items dropped. Example: `"1.0.0,2.0.0 , 0.9.0"` gives three versions. Checked in the probe.
3. **linear-regression-gd, result.** The whole result is `null` when there are no points; no field is returned separately. Checked in the probe.
4. **round-robin-lb, input `weights`.** With no names, `weights` must be empty too; with `requests` 0 the result is `{"assigned": [], "counts": []}`, and any larger `requests` throws. Checked in the probe.

## Open items

- The audit's remaining note about the input path (count as text in the validator) concerns `automation`, not this group.
- No frame line index was changed for any other step; the verifier passes for all 14 algorithms.

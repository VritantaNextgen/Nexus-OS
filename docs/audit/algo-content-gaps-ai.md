# Algorithm content review: group gaps-ai

Content editor pass over everything a learner reads in `site/algos/gaps-ai.js` (summary, complexity, name, family, pseudocode, note strings, input labels, preset labels) and the prose of `docs/algo_specs/gaps-ai.md`. Logic, results, tests, gen and input keys were not changed.

Checks run after editing:
- `python3 tools/verify_algos.py --files gaps-ai.js`: **PASS** (algorithms=11, tests=39, random-runs=330, frames=4624, reference comparisons=411). Frame count is unchanged from the validator run.
- All 11 summaries are between 120 and 900 characters (range 392 to 748 after edits).
- Pseudocode for every entry is 5 to 7 lines (limit 3 to 12).
- No university, exam board, certification or tutorial site named in either file (grep).
- Rounding was tested for the spec fix (see F16).

## Counts

| Kind | Count |
|---|---|
| Factual fixes (summary, complexity, pseudocode, note wording that said something untrue or overclaimed, and one spec ambiguity) | 16 |
| Lab simplifications now stated plainly | 2 |
| Clarity fixes (terms defined before use, clearer notes) | 9 |
| Frame line index fixes | 1 |

## Factual fixes

| ID | Entry | Was | Now | Why |
|---|---|---|---|---|
| F1 | logistic-regression, complexity "Loss" | cross-entropy: a convex bowl, so gradient descent cannot get stuck | convex in w and b, so there is one lowest point; a learning rate that is too large can still overshoot it | "Cannot get stuck" overclaims. Convexity gives one lowest point, but a step size that is too large makes descent overshoot. |
| F2 | one-hot-encoding, summary | A model can only use numbers | Most models need numbers | Overgeneralisation. Some models accept categories directly. |
| F3 | k-fold-split, summary | (no shuffling caveat) | Adds: real projects usually shuffle first, because contiguous folds can be unfair when the data is sorted in some way | The lab does not shuffle, so a learner might take that as the practice. |
| F4 | backprop, pseudocode line 5 | done: the weights after every pass | done: the final weights, after all passes | The done frame shows one final state, not one state per pass. |
| F5 | roc-auc, done note | A random positive beats a random negative this often. | This is the chance that a random positive item outscores a random negative one, with ties counted as half. | Vague wording. The definition with the tie rule is what the code computes (`auc` from trapezoids over tied groups). |
| F6 | cosine-similarity, summary | Search systems use it to find the stored item nearest to a query. | Search and recommendation systems often use it to rank stored items against a query. | "Nearest" confuses cosine with distance. "Often" avoids claiming it is the only method. |
| F7 | cosine-similarity, complexity "Space" | O(1) extra | O(1) extra for the running sums (the lab also lists every product) | The lab stores per-dimension products and squares, which is O(d). The O(1) figure applies to the algorithm's running sums. |
| F8 | bpe-tokenize, summary | Byte-pair encoding builds a small vocabulary... (no note on the unit) | Adds: real tokenisers usually start from bytes; this lab starts from characters, uses lowercase letters only, and makes a fixed number of merges | The name says byte-pair encoding, but the code works on characters. |
| F9 | bpe-tokenize, tie note | the alphabetically first one wins | the one that sorts first as plain text wins (for lowercase letters, that is alphabetical order) | The code compares strings by character code, which also places `</w>` among the pairs. "Alphabetical" alone is imprecise. |
| F10 | self-attention, summary | look at every other token | look at every token, itself included | The diagonal score `q_i · k_i` is computed, so each token attends to itself too. |
| F11 | self-attention, summary | divide by √d so the scores stay in a sensible range | divide by √d (the vector width) so the scores do not grow as the vectors get wider | The reason for √d is that dot products grow with the width. "Sensible range" did not say why. |
| F12 | self-attention, complexity "Scaling" | dividing by √d stops the softmax from becoming a hard choice | dividing by √d keeps large dot products from pushing the softmax to a near one-hot choice | Same mechanism, stated precisely: large scores saturate the softmax. |
| F13 | feature-scaling, summary | can make a model give the large numbers too much weight | can let the feature with the largest numbers dominate models that use distances or gradients | Overclaim. Tree-based models are not affected in this way. |
| F14 | l2-regularization, summary | trained on the mean squared error plus the penalty | trained on half the mean squared error plus the penalty | The loss is `Σ err² / (2n) + (λ/2)·w²`, which is half the MSE, not the MSE. |
| F15 | softmax-cross-entropy, gradient note | Every class with a probability above 0 moves down a little, and the true class moves up. | Each wrong class has a positive gradient, so descent pushes its logit down. The true class has a negative gradient, so descent pushes its logit up. | The old sentence mixed up probability and logit, and did not say the sign rule. |
| F16 | **spec** `docs/algo_specs/gaps-ai.md`, Rounding (audit ambiguity) | prose said `Math.round(x * 1e4) / 1e4`; Python form given as `math.floor(x * 10000 + 0.5) / 10000` | Keeps the `Math.round` rule. The Python form is now `f = floor(v)`, `n = f + 1 if v − f >= 0.5 else f`, `R4 = n / 10000`, with a note that `floor(v + 0.5)` is wrong. | The audit flagged the mismatch. Checked: for `v = 0.49999999999999994`, `Math.round` gives 0 and `floor(v + 0.5)` gives 1, because the sum rounds up. The new Python form matched `Math.round` on all 200,307 test values (including one step either side of each half-integer). The JavaScript was not changed. |

## Lab simplifications stated plainly

| ID | Entry | Change | Why |
|---|---|---|---|
| S1 | backprop, summary | Adds "with no bias terms to keep the arithmetic short" | The code has no bias terms. A learner would otherwise assume a standard network. |
| S2 | self-attention, summary | Adds: this lab takes the query, key and value matrices as given; a real model computes them from token embeddings using learned weight matrices | The code uses the given matrices directly. The brief asks that simplifications be stated. |

## Clarity fixes

| ID | Entry | Change | Why |
|---|---|---|---|
| C1 | logistic-regression, summary | Defines the learning rate (the step size) and the epoch (one full pass over the samples, then one update) | Both terms were used before they were defined. |
| C2 | logistic-regression, gradient note | "A positive gradient means the loss rises as that value rises, so the update moves it the other way." | Replaces a vague "so we move the other way". |
| C3 | roc-auc, summary | Defines the true positive rate (TPR) and false positive rate (FPR) | Both terms appear in the table and notes, but were not defined. |
| C4 | roc-auc, threshold note | "Lower the threshold to 0.8. The 0 positive and 1 negative item at this score are now called positive." (was "join the list above the threshold") | The old wording did not say that the items are now called positive. Also fixes the singular/plural in the count. |
| C5 | self-attention, summary | Defines query (what a token looks for), key (what it offers to be matched against) and value (what it passes on) | Used without definition. |
| C6 | backprop, forward note | Defines the loss ½(o − t)² for the sample, and names h1, h2 and o | The note named the loss but did not give its formula. |
| C7 | backprop, backward note | Defines δ (delta) as the error signal at a unit, and says h(1 − h) is the slope of the sigmoid | δ and the h(1 − h) factor were used without explanation. |
| C8 | cosine-similarity, entry note | "A positive product means a and b have the same sign in this dimension, so they agree there." (was "Same direction in this dimension means a positive product.") | The old sentence reversed the cause and effect. |
| C9 | **spec**, one-hot Conventions | Adds a display-only note: the lab labels columns from 1 (`column 1` is `categories[0]`); the result is unchanged | Learners see "column 1", while the spec uses 0-based indices. Stated so a second implementer is not confused. |

## Frame line index fixes

| ID | Entry | Change | Why |
|---|---|---|---|
| L1 | k-fold-split, frame "The m pool items are split into k contiguous folds of sizes ..." | `line: 1` → `line: 2` | Line 1 is "pool = the other m items, in order". Line 2 is the fold-size rule (`base = m ÷ k`, extra items to the first folds), which the note describes. No other frame index was wrong. |

## Checked and left unchanged

- **logistic-regression:** O(n) per epoch, the gradient formulas, and the pseudocode-to-frame mapping (lines 1 to 5) are correct.
- **one-hot-encoding:** O(n × k), first-seen column order, and all frame lines are correct.
- **k-fold-split:** "each pool item is validated once and used for training k − 1 times" is correct. Test-set indices and fold sizes match the spec.
- **backprop:** O(number of weights) per sample; the chain-rule steps and the lighting of lines 0, 2 and 4 are correct.
- **roc-auc:** O(n log n) sort; "undefined when there are no positives or no negatives" is correct; the curve starts at (0, 0).
- **softmax-cross-entropy:** shifting by the maximum prevents overflow; loss equals −ln p_target; gradient p − y; O(k). The frame lines map correctly.
- **cosine-similarity:** the range −1 to 1, undefined for a zero vector, O(d) time.
- **bpe-tokenize:** O(merges × total symbols) time and the stop-when-no-pairs rule are correct.
- **self-attention:** O(n²·d + n²·d_v) time and O(n²) space are correct.
- **feature-scaling:** population standard deviation (divide by n) and the z-score mean 0 and spread 1 are correct.
- **l2-regularization:** the bias is not penalised, which matches the summary.
- Learning-rate effects: the group's text does not claim a specific effect of the rate, so nothing needed changing there.

## Not in this group

The brief's examples of perceptron, naive Bayes, decision trees, k-nearest neighbours, k-means, minimax and alpha-beta are not entries in `gaps-ai`, so they were not reviewed here.

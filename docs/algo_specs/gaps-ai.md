# Algorithm specs: group gaps-ai

These are the input and result contracts for the eleven machine-learning and data-preparation entries in `site/algos/gaps-ai.js`. The validator writes its reference from this file alone. Everything a second implementer needs to get the identical result is written here.

## Shared conventions (apply to every section)

- **Numbers.** Every number is an IEEE double. Parse decimal text with ordinary float parsing (`float(...)` in Python). Do not use exponent notation or hexadecimal in inputs.
- **Text parsing.** A `text` input given as "a; b; c" is split on `;`. Each piece is trimmed, and empty pieces are dropped. Within a piece, tokens are separated by runs of whitespace. Malformed input raises an error. Random and test inputs are always well-formed.
- **Rounding.** Each algorithm computes everything at full precision, in the order written. Only the values listed in the result are rounded, once, at the end, with `R4(x) = Math.round(x * 1e4) / 1e4`. `Math.round(v)` returns the nearest integer to `v = x * 10000`, and an exact half goes up. In Python, compute `f = math.floor(v)`, then `n = f + 1 if v - f >= 0.5 else f`, and `R4(x) = n / 10000`. Do not use `math.floor(v + 0.5)`: for `v = 0.49999999999999994` the sum rounds up to 1.0, so that form returns 1 where `Math.round` returns 0. The two rules were compared on 200,307 values, including the values one step either side of every half-integer, and agree everywhere else. `null` stays `null`. Intermediate values are never rounded.
- **Sigmoid.** `σ(z) = 1 / (1 + exp(−z))`.
- **Logarithm.** Natural log, `ln`.
- **Summation.** A sum of a list is accumulated from the first item to the last, starting from 0. Where a sentence says "sum then divide", the sum is finished first and then divided.
- **Results.** All results are JSON values. Use `null` for "no answer". A number that comes out as negative zero is reported as `0`.

---

## logistic-regression

**Input:**
- `data`: text, "x y; x y; ...". `x` is a real number. `y` is 0 or 1. Samples are kept in the order written. Maximum 80 characters. An empty string means no samples.
- `init`: list of exactly 2 numbers `[w0, b0]`, each between −3 and 3.
- `lr`: list of exactly 1 number `[rate]`, between 0.01 and 3.
- `epochs`: integer, 0 to 40.

**Result:** `{ "w": R4(w), "b": R4(b), "losses": [R4(L_1), ..., R4(L_epochs)] }`
- `w` and `b` are the weights after the last epoch.
- `losses[e]` is the loss of epoch `e + 1`, measured with the weights at the start of that epoch, before its update. The list has `epochs` items, except that it is `[]` when there are no samples.

**Conventions:**
- Batch gradient descent. Each epoch uses every sample once, then makes exactly one update.
- `z_i = w * x_i + b` (multiply first, then add). `p_i = σ(z_i)`.
- The loss of an epoch is `L = (sum over samples in order of −(y·ln(p') + (1 − y)·ln(1 − p'))) / n`, where `p' = min(1 − 1e-12, max(1e-12, p))`. The clamp is used only inside the logarithms.
- Gradients use the unclamped `p`. `gw = (sum over samples in order of (p_i − y_i)·x_i) / n` and `gb = (sum over samples in order of (p_i − y_i)) / n`.
- Update: `w' = w − lr·gw` and `b' = b − lr·gb`. Both use the values from the start of the epoch, so the order of the two assignments does not matter.
- No samples: no update is made. Result is `{w: R4(init[0]), b: R4(init[1]), losses: []}`.
- A label that is not 0 or 1 raises an error.

**Worked example:** `data` = "1 0; 2 1", `init` = [0, 0], `lr` = [1], `epochs` = 1.
Both `p` values are σ(0) = 0.5. Each sample's loss is −ln(0.5) = ln 2, and the mean is 0.6931. `gw = ((0.5 − 0)·1 + (0.5 − 1)·2) / 2 = −0.25`, so `w` = 0 − 1·(−0.25) = 0.25. `gb = (0.5 + (−0.5)) / 2 = 0`, so `b` = 0.
Result: `{"w": 0.25, "b": 0, "losses": [0.6931]}`.

---

## one-hot-encoding

**Input:**
- `values`: text, comma-separated items. Each item is trimmed. Empty items are dropped. Names are case-sensitive. Maximum 60 characters. An empty string means no items.

**Result:** `{ "categories": [...], "rows": [[...], ...] }`
- `categories` lists the distinct items in first-seen order (strings).
- `rows` has one row per kept item, in input order. Each row has exactly `len(categories)` entries of 0 or 1: the entry for the item's own category is 1 and all others are 0.

**Conventions:**
- Column `j` of the encoding is `categories[j]`, where `j` starts at 0. The lab's display labels columns from 1 (`column 1` is `categories[0]`) for learners; this is display only and does not change the result.
- Item `i` is one row. An item that is seen for the first time creates the next column, and earlier rows get a 0 in it. The final rows therefore all have the full width.
- No category is ordered relative to another; the only order is first-seen order.
- Empty input gives `{"categories": [], "rows": []}`.

**Worked example:** `values` = "b, a, b, c".
Categories in first-seen order: `b`, `a`, `c`. Rows: `b` → [1,0,0], `a` → [0,1,0], `b` → [1,0,0], `c` → [0,0,1].
Result: `{"categories": ["b", "a", "c"], "rows": [[1, 0, 0], [0, 1, 0], [1, 0, 0], [0, 0, 1]]}`.

---

## k-fold-split

**Input:**
- `n`: integer, 2 to 12. The number of items, numbered 0 to n − 1 in order.
- `k`: integer, 2 to 6. The number of folds.
- `testSize`: integer, 0 to 4. The number of items held out as the test set.
- Constraint: `m = n − testSize` must be at least `k`. Otherwise an error is raised.

**Result:** `{ "test": [...], "folds": [[...], ...] }`
- `test` is the list of held-out indices, ascending. Empty when `testSize` is 0.
- `folds` is a list of exactly `k` lists. Each fold is the validation set for one round.

**Conventions:**
- The test set is the last `testSize` items: indices `m, m+1, ..., n−1`.
- The pool is indices `0 .. m−1`, in order. No shuffling is done.
- Let `base = floor(m / k)` and `extra = m mod k`. Fold `f` (0-based, starting at 0) has size `base + 1` if `f < extra`, otherwise `base`.
- Folds are contiguous ascending blocks: fold 0 starts at index 0, and each later fold starts where the previous one ends.
- For fold `f`, training uses the pool minus `folds[f]`, and validation uses `folds[f]`. The test set is in neither.

**Worked example:** `n` = 10, `k` = 3, `testSize` = 2.
`m` = 8, `base` = 2, `extra` = 2. Folds 0 and 1 have size 3, fold 2 has size 2. Folds are [0,1,2], [3,4,5], [6,7]. Test set: [8, 9].
Result: `{"test": [8, 9], "folds": [[0, 1, 2], [3, 4, 5], [6, 7]]}`.

---

## backprop

**Input:**
- `data`: text, "x1 x2 t; ...". Each sample has exactly 3 tokens. `t` must be between 0 and 1. Maximum 90 characters. An empty string means no samples.
- `w0`: list of exactly 6 numbers `[w11, w12, w21, w22, v1, v2]`, each between −2 and 2.
- `lr`: list of exactly 1 number `[rate]`, between 0.01 and 3.
- `epochs`: integer, 0 to 20.

**Result:** `{ "weights": [6 numbers], "losses": [...] }`
- `weights` are in the same order as `w0`, after the last update.
- `losses` has one entry per (pass, sample), in processing order. Each entry is the loss of that sample measured before its update. It has `epochs × (number of samples)` entries.

**Conventions:**
- Network: inputs `x1`, `x2`. Two hidden sigmoid units and one sigmoid output. **No bias terms.** The output is `o`, and `t` is the target.
- Forward pass, in this order:
  - `z1 = w11 * x1 + w12 * x2`, `h1 = σ(z1)`
  - `z2 = w21 * x1 + w22 * x2`, `h2 = σ(z2)`
  - `zo = v1 * h1 + v2 * h2`, `o = σ(zo)`
  - loss `L = 0.5 * ((o − t) * (o − t))`
- Backward pass, using the weights from before the update:
  - `dO = (o − t) * o * (1 − o)`, multiplied left to right
  - `d1 = dO * v1 * h1 * (1 − h1)`, multiplied left to right
  - `d2 = dO * v2 * h2 * (1 − h2)`, multiplied left to right
- Gradients: `g = [d1*x1, d1*x2, d2*x1, d2*x2, dO*h1, dO*h2]`, in the same order as `w0`.
- Update: every weight becomes `weight − rate * g[index]`. All six use the old values.
- Training is online. Passes run from 1 to `epochs`. Within a pass, samples are taken in the order written, and each sample gets its own update. The next sample sees the new weights.
- No samples or `epochs` = 0: no update is made, and the result is `{weights: R4 of w0, losses: []}`.

**Worked example:** `data` = "0 0 1", `w0` = [0, 0, 0, 0, 0, 0], `lr` = [1], `epochs` = 1.
`z1 = z2 = zo = 0`, so `h1 = h2 = o = 0.5`. Loss `L = 0.5 · 0.25 = 0.125`. `dO = (−0.5)·0.5·0.5 = −0.125`. `d1` and `d2` are 0, because `v1` and `v2` are 0. `dv1 = dO·h1 = −0.0625` and `dv2 = −0.0625`. The hidden weights stay 0 and `v1` = `v2` = 0 − 1·(−0.0625) = 0.0625.
Result: `{"weights": [0, 0, 0, 0, 0.0625, 0.0625], "losses": [0.125]}`.

---

## roc-auc

**Input:**
- `items`: text, "score label; ...". `score` is a real number. `label` is 0 (negative) or 1 (positive). Maximum 80 characters. An empty string means no items.

**Result:** `{ "auc": R4(auc) or null, "points": [[R4(fpr), R4(tpr)], ...] }`
- `points` starts with `[0, 0]` and has one point per distinct score, in the order used to build the curve.
- If there is no positive item or no negative item, the result is `{"auc": null, "points": []}`.

**Conventions:**
- `P` is the number of label-1 items and `N` the number of label-0 items.
- Sort the items by score, highest first. Group items whose scores are equal (exact equality of the parsed numbers). Groups are processed in descending score order.
- Start with `TP = 0`, `FP = 0`. For each group: add the group's positives to `TP` and its negatives to `FP`, then append the point `(FP / N, TP / P)`, computed at full precision. Tied scores enter together, so a tie makes one step, not several.
- `auc = sum over i from 1 to m of (x_i − x_(i−1)) · (y_i + y_(i−1)) / 2`, where `(x_i, y_i)` are the unrounded points, `x` is FPR and `y` is TPR, and `m` is the number of points minus 1. Accumulate in order, then round the result.
- Each coordinate of each point is rounded with R4 only in the output.

**Worked example:** `items` = "0.9 1; 0.8 0; 0.7 1; 0.6 0".
`P = 2`, `N = 2`. Groups: 0.9 (positive), 0.8 (negative), 0.7 (positive), 0.6 (negative). Points: (0,0), (0,0.5), (0.5,0.5), (0.5,1), (1,1). Trapezoids: 0 + 0.25 + 0 + 0.5 = 0.75.
Result: `{"auc": 0.75, "points": [[0, 0], [0, 0.5], [0.5, 0.5], [0.5, 1], [1, 1]]}`.

---

## softmax-cross-entropy

**Input:**
- `logits`: list of 1 to 6 numbers, each between −1000 and 1000.
- `target`: integer, the index of the true class, starting at 0. It must be a valid index into `logits`, otherwise an error is raised.

**Result:** `{ "shifted": [...], "probs": [...], "loss": R4(loss), "grad": [...] }`, where every list has one entry per logit.
- `shifted[i]` = R4 of `logits[i] − m`.
- `probs[i]` = R4 of `p_i`.
- `loss` = R4 of the cross-entropy.
- `grad[i]` = R4 of `p_i − y_i`.

**Conventions:**
- `m = max(logits)`.
- `shifted_i = logits_i − m`.
- `e_i = exp(shifted_i)`, and `S` is the sum of all `e_i` in index order.
- `p_i = e_i / S`.
- `loss = ln(S) − shifted_target`. This equals `−ln(p_target)`.
- `y_i` is 1 if `i = target`, otherwise 0. `grad_i = p_i − y_i`.

**Worked example:** `logits` = [0, 0, 0], `target` = 1.
`m = 0`, shifted = [0, 0, 0], `e` = [1, 1, 1], `S = 3`, `p` = [1/3, 1/3, 1/3]. `loss = ln 3 − 0 = 1.0986`. `grad` = [1/3, 1/3 − 1, 1/3] = [0.3333, −0.6667, 0.3333].
Result: `{"shifted": [0, 0, 0], "probs": [0.3333, 0.3333, 0.3333], "loss": 1.0986, "grad": [0.3333, -0.6667, 0.3333]}`.

---

## cosine-similarity

**Input:**
- `a`: list of 1 to 6 numbers, each between −10 and 10.
- `b`: list of the same length as `a`, same bounds. A length mismatch raises an error.

**Result:** `{ "dot": R4(dot), "normA": R4(normA), "normB": R4(normB), "cosine": R4(cosine) or null }`

**Conventions:**
- `dot = sum over i in index order of a_i · b_i`.
- `normA = sqrt(sum of a_i · a_i)` and `normB = sqrt(sum of b_i · b_i)`, each sum in index order.
- `cosine = dot / (normA · normB)`, where the denominator is the product of the two unrounded norms.
- If `normA = 0` or `normB = 0`, the cosine is `null`. The other three values are still reported.

**Worked example:** `a` = [3, 4], `b` = [6, 8].
`dot = 18 + 32 = 50`. `normA = sqrt(9 + 16) = 5`. `normB = sqrt(36 + 64) = 10`. `cosine = 50 / 50 = 1`.
Result: `{"dot": 50, "normA": 5, "normB": 10, "cosine": 1}`.

---

## bpe-tokenize

**Input:**
- `text`: text of at most 40 characters. Only lowercase letters `a` to `z` and spaces are allowed. Any other character raises an error.
- `merges`: integer, 0 to 12. The maximum number of merges.

**Result:** `{ "merges": [[a, b], ...], "tokens": [[word, [symbol, ...]], ...] }`
- `merges` lists the merged pairs in the order they were applied. It may be shorter than `merges` if pairs run out.
- `tokens` lists each distinct word in first-seen order, with its final symbol list.

**Conventions:**
- Words are the pieces of `text` split on spaces, with empty pieces dropped. A word's count is how many times it occurs.
- A word starts as its characters followed by one extra symbol `</w>`. This end marker is a single symbol, not three characters.
- Pair count: for each adjacent position `i` in a word's symbol list, the pair `(symbols[i], symbols[i+1])` adds the word's count to its total. Overlapping occurrences are each counted, so "a a a" gives the pair (a, a) a count of 2 for that word.
- Each merge step does the following. If no pair exists (every word is down to one symbol), stop and make no more merges. Otherwise choose the pair with the largest count. If pairs tie, choose the one that sorts first. Pairs are compared by their first symbol, and then by their second symbol, using ordinary string comparison (ASCII order).
- Merging: the new symbol is the concatenation `a + b`. In each word, scan left to right. At position `i`, if `symbols[i] = a` and `symbols[i+1] = b`, output `a + b` and move on by 2. Otherwise output `symbols[i]` and move on by 1.
- Symbol strings are compared exactly. Merged symbols can contain `</w>`, for example "est</w>".
- Empty text gives `{"merges": [], "tokens": []}`.

**Worked example:** `text` = "low low lower", `merges` = 3.
Words: "low" (count 2), "lower" (count 1). Start: low = l o w </w>, lower = l o w e r </w>.
- Step 1: pair (l,o) has count 3, and (o,w) also has count 3. They tie, and (l,o) sorts first. Merge to `lo`.
- Step 2: pair (lo,w) has count 3, the largest. Merge to `low`.
- Step 3: pair (low,</w>) has count 2, the largest. Merge to `low</w>`. The word "lower" keeps its `</w>` because `r` sits before it.
Result: `{"merges": [["l", "o"], ["lo", "w"], ["low", "</w>"]], "tokens": [["low", ["low</w>"]], ["lower", ["low", "e", "r", "</w>"]]]}`.

---

## self-attention

**Input:**
- `q`, `k`, `v`: text matrices. Rows are separated by `;`, and the numbers in a row are separated by whitespace. Each value is a decimal number. Each matrix is at most 60 characters. An empty string means zero rows.
- Constraints: `q`, `k` and `v` have the same number of rows `n`. Every row in a matrix has the same width. `q` and `k` have the same width `d`. Otherwise an error is raised.

**Result:** `{ "scores": [[...]], "weights": [[...]], "output": [[...]] }`
- `scores` and `weights` are `n × n`. `output` is `n × dv`, where `dv` is the width of `v`.
- Empty input gives three empty lists.

**Conventions:**
- `scores[i][j] = (sum over t in order of q[i][t] · k[j][t]) / sqrt(d)`. The division is done on the finished sum.
- `weights`, row by row. For row `i`: `m = max over j of scores[i][j]`, `e_j = exp(scores[i][j] − m)`, `S = sum of e_j in order`, and `weights[i][j] = e_j / S`.
- `output[i][c] = sum over j in order of weights[i][j] · v[j][c]`.
- All values are rounded with R4 only in the result.

**Worked example:** `q` = "0 0; 0 0", `k` = "0 0; 0 0", `v` = "1 2; 3 4".
Every dot product is 0, so every score is 0 and each weight is 0.5. Output row `c` = 0.5·1 + 0.5·3 = 2 in the first column and 0.5·2 + 0.5·4 = 3 in the second.
Result: `{"scores": [[0, 0], [0, 0]], "weights": [[0.5, 0.5], [0.5, 0.5]], "output": [[2, 3], [2, 3]]}`.

---

## feature-scaling

**Input:**
- `values`: list of 0 to 10 numbers, each between −100 and 100. An empty list is allowed.

**Result:** `{ "minmax": [...], "zscore": [...], "mean": R4(mean) or null, "sd": R4(sd) or null }`
- For an empty input the result is `{"minmax": [], "zscore": [], "mean": null, "sd": null}`.

**Conventions:**
- `mn = min(x)` and `mx = max(x)`.
- `minmax_i = 0` if `mx = mn`, otherwise `(x_i − mn) / (mx − mn)`.
- `mean = (sum of x_i in order) / n`.
- `sd` is the **population** standard deviation: `sd = sqrt( (sum over i in order of (x_i − mean) · (x_i − mean)) / n )`. Divide by `n`, not `n − 1`.
- `zscore_i = 0` if `sd = 0`, otherwise `(x_i − mean) / sd`.

**Worked example:** `values` = [1, 2, 3].
`mn = 1`, `mx = 3`, so minmax = [0, 0.5, 1]. `mean = 2`. The squared deviations are 1, 0, 1, so `sd = sqrt(2/3) = 0.8165`. `zscore` = [−1/0.8165, 0, 1/0.8165] = [−1.2247, 0, 1.2247].
Result: `{"minmax": [0, 0.5, 1], "zscore": [-1.2247, 0, 1.2247], "mean": 2, "sd": 0.8165}`.

---

## l2-regularization

**Input:**
- `data`: text, "x y; ...", with real numbers for `x` and `y`. Maximum 80 characters. An empty string means no samples.
- `init`: list of exactly 2 numbers `[w0, b0]`, each between −3 and 3.
- `lam`: list of exactly 1 number `[λ]`, between 0 and 5.
- `lr`: list of exactly 1 number `[rate]`, between 0.01 and 2.
- `epochs`: integer, 0 to 40.

**Result:** `{ "w": R4(w), "b": R4(b), "losses": [R4(L_1), ..., R4(L_epochs)] }`
- `losses[e]` is the regularised loss at the start of epoch `e + 1`, before that epoch's update. It has `epochs` items, or is `[]` when `epochs` is 0 or there are no samples.

**Conventions:**
- Model: `pred_i = w * x_i + b`, computed as multiply then add. `err_i = pred_i − y_i`.
- Loss: `L = (sum over i in order of err_i · err_i) / (2n) + (λ / 2) · w · w`. Evaluate `(λ / 2) · w · w` from left to right. **The bias b is not penalised.**
- Gradients: `gw = (sum over i in order of err_i · x_i) / n + λ · w` and `gb = (sum over i in order of err_i) / n`.
- Update: `w' = w − lr · gw` and `b' = b − lr · gb`. Both use the values from the start of the epoch.
- No samples: no update is made. The result is `{w: R4(init[0]), b: R4(init[1]), losses: []}`, even when `λ` is nonzero.

**Worked example:** `data` = "1 2; 2 4", `init` = [1, 0], `lam` = [0.5], `lr` = [0.1], `epochs` = 1.
`pred` = [1, 2], `err` = [−1, −2]. Data term: `(1 + 4) / 4 = 1.25`. Penalty: `0.25 · 1 · 1 = 0.25`. Loss = 1.5. `gw = (−1·1 + −2·2)/2 + 0.5·1 = −2.5 + 0.5 = −2`. `gb = (−1 − 2)/2 = −1.5`. Update: `w = 1 − 0.1·(−2) = 1.2`, `b = 0 − 0.1·(−1.5) = 0.15`.
Result: `{"w": 1.2, "b": 0.15, "losses": [1.5]}`.

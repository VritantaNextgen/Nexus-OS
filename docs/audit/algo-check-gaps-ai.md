# Algorithm check: group gaps-ai

Validator: independent Python reference, written from `docs/algo_specs/gaps-ai.md` and `docs/algo_catalogue.json` only.
Reference: `tools/algo_ref/gaps-ai.py`. Scratch: `/tmp/algo-gaps-ai-validator`.

## Result

- Algorithms in group: 11 (`logistic-regression`, `one-hot-encoding`, `k-fold-split`, `backprop`, `roc-auc`, `softmax-cross-entropy`, `cosine-similarity`, `bpe-tokenize`, `self-attention`, `feature-scaling`, `l2-regularization`). All 11 are in the catalogue and in the spec, with the same ids.
- `python3 tools/verify_algos.py --files gaps-ai.js`: algorithms=11, tests=39, random-runs=330, frames=4624. Output: `PASS (node half)`, then `reference comparisons: 411`, `PASS`.
- Disagreements between the JavaScript and the reference: **0**.
- Float-boundary cases: **0** reported.
- Reference corrections needed: **0** (the reference was checked against the spec's worked examples and the scratch checks before the verifier run; no fix was needed).

## Scratch checks (independent of the verifier)

All run in `/tmp/algo-gaps-ai-validator`. Plain floats, explicit loops (no built-in `sum()`, which is compensated in recent Python).

| Check | Checks | Failures |
|---|---|---|
| The 11 worked examples in the spec reproduced exactly (counted separately, not in the total below) | 11 | 0 |
| backprop: analytic gradient (spec formulas) vs central finite differences, 6 parameters, 300 random samples | 1800 | 0 |
| backprop: reference one-step update vs unrounded scratch update | 200 | 0 |
| backprop: reference loss vs scratch loss | 200 | 0 |
| logistic: gradient gw, gb vs finite differences of mean cross-entropy | 400 | 0 |
| logistic: reference one-epoch update vs scratch | 200 | 0 |
| L2: gradient gw, gb vs finite differences of regularised loss (bias not penalised) | 400 | 0 |
| L2: reference loss vs scratch | 200 | 0 |
| softmax: probabilities match scratch to 4 d.p.; rounded probabilities sum to 1 within rounding; gradient sums to 0 | 900 | 0 |
| softmax: loss equals -ln p_target where p_target does not underflow; finite where it does | 300 | 0 |
| AUC vs pairwise definition (fraction of positive/negative pairs ranked correctly, ties as 1/2); null when one class missing | 300 | 0 |
| cosine: dot exact; cosine in [-1, 1]; matches scratch; scale invariant; null on zero vector | 1194 | 0 |
| k-fold: folds partition the pool, counts, balanced sizes, test set, test disjoint from folds, error when pool < k | 1420 | 0 |
| one-hot: rows sum to 1; decoding gives the kept items; categories in first-seen order | 600 | 0 |
| self-attention: weight rows sum to 1; output matches a direct formula | 762 | 0 |
| feature scaling: mean, population sd, min-max in [0, 1], z-score mean 0 | 1186 | 0 |
| BPE: tokens rebuild their words; end marker present; tokens in first-seen order | 1186 | 0 |

Total scratch checks (excluding the worked examples): 11248, failures 0.

## Disagreements

None.

## Spec issues

None found in the spec's maths or conventions. The spec's rounding is `floor(x*10000 + 0.5) / 10000`, while the spec's prose says `Math.round(x * 1e4) / 1e4`. These differ only for values where `x*10000` is just below .5 (for example 0.49999999999999994), and the spec's Python form was followed as written. No such case arose in the verifier run.

## Summary, complexity and pseudocode review

Not done. `docs/algo_specs/gaps-ai.md` contains no summaries, complexity entries or pseudocode, and this validator was instructed not to open `site/algos/gaps-ai.js`. Reviewing those needs a separate pass by someone allowed to read the JavaScript, or a spec that includes them.

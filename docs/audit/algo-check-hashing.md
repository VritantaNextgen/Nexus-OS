# Algorithm validator audit: hashing group

Validator: independent reference in `tools/algo_ref/hashing.py`, written from `docs/algo_specs/hashing.md` and the textbook definitions. The JavaScript (`site/algos/hashing.js`) was not opened, and no JavaScript was changed.

## Summary

- Algorithms checked: 9 (hash-chaining, linear-probing, quadratic-probing, double-hashing, rehashing, cuckoo-hashing, bloom-filter, consistent-hashing, count-min-sketch).
- Verifier run: `python3 tools/verify_algos.py --files hashing.js`
  - algorithms=9, files=1, frames=4070, tests=36, random-runs=270
  - `PASS (node half)`, reference comparisons: 270, `PASS`
- Disagreements: 0. No reference fixes were needed.
- Spec factual errors found: none in the rules. Two spec gaps are listed below. The spec has no summaries, complexity text or pseudocode, so those could not be checked.

## Reference checks beyond the verifier

1. All 10 worked examples in the spec were reproduced exactly by the reference (`/tmp/algo-hashing-validator/check_examples.py`).
2. Method independence: the reference uses different methods from the obvious one where practical.
   - hash-chaining filters the de-duplicated insertion order per bucket, instead of appending.
   - cuckoo works on copies of both tables and commits on success, instead of an undo log. Both give the same result as the spec.
   - consistent-hashing finds owners with `bisect` on sorted `(position, id)` pairs.
   - count-min builds each row with `Counter`.
3. Claims in the spec that I checked by hand and found correct:
   - Double hashing: `h2 = 1 + (k mod (m-1))` gives 1..m-1, and with prime `m` every probe sequence visits all slots.
   - Rehashing: a single doubling keeps `n*4 <= 3*size` for all reachable states. Induction: before the insert `4(n-1) <= 3s`, so after it `4n <= 3s+4`, which is at most `6s` for `s >= 2`. For `s = 1` only `n = 1` is reachable, and `4 <= 6`.
   - Count-min: estimates never fall below the true count, since every counter only grows.
   - Bloom filter: a `false` answer is always correct for a key never inserted.
   - Linear probing: the worked example and the tombstone rule were traced by hand, and the reference agrees.

## Spec gaps (not disagreements)

### 1. Cuckoo hashing: where the LIMIT check sits
- Spec, step 5: "If `evictions` reaches `LIMIT`, undo ... and append `k` to `failed`."
- Reading used (A): the check runs right after each eviction, so the insert fails as soon as the count reaches `2m`, without trying a placement.
- Alternative (B): the check runs only when a placement is needed and no empty slot is found, so a key that reaches an empty slot at the limit would succeed.
- Measured: A and B give identical results on all 20,000 random inputs (m 1..8, up to 8 keys each). The verifier also agreed with A.
- Verdict: spec ambiguous, no observed effect. Recommend the spec say "check after each eviction, before the next placement".

### 2. Consistent hashing: duplicate keys in `moved`
- The spec says `owners` has one entry per item of `keys`, and `moved` is "the number of keys" that changed owner. It does not say whether a repeated key counts twice.
- Reading used: `moved` counts per item of `keys`. For `keys = [4, 4]` with a changed owner it gives `moved = 2`.
- The verifier did not disagree, so the JavaScript uses the same reading, or its random inputs have no duplicates.
- Verdict: spec ambiguous. Recommend a sentence saying that duplicates count once per list item, or that `moved` counts distinct keys.

## Other observations (no action)

- Consistent hashing with every server removed: `owners` are all `null`, and every key with an owner before removal counts as moved, since `null` differs from an id. The spec's rule covers this, but it is not written out.
- Hash-chaining, quadratic probing and double hashing: the spec's rules produce unique answers, so each uses an exact `REF`. No `CHECK` was needed.

# Algorithm content review: hashing group

Reviewer: content editor. Scope: learner-facing text in `site/algos/hashing.js` (summary, complexity, name, family, pseudocode, input labels, preset labels, note strings) and the prose of `docs/algo_specs/hashing.md`. No logic, results, tests, generators or input keys were changed. No pseudocode line was added or removed. Two frame line indices in linear probing were corrected (see factual fix 4); each now points at the line its note describes.

## Checks made

- Every summary and complexity line checked against the textbook definition: chaining, linear probing, quadratic probing, double hashing, rehashing, cuckoo, Bloom filter, consistent hashing, count-min sketch.
- Every default run's notes were rechecked by hand: chain placements, linear-probing tombstone reuse, quadratic and double-hashing probe positions and steps, rehash moves, cuckoo evictions, Bloom bit positions, the consistent-hashing owners and moves, and the count-min counters.
- Every frame's pseudocode index was checked against its step.
- The audit's two spec ambiguities (cuckoo limit placement, consistent-hashing `moved` duplicates) were resolved in the spec. The JavaScript already followed the chosen reading, so no result changed.
- The verifier was run after the edits: `python3 tools/verify_algos.py --files hashing.js` prints PASS (333 reference comparisons).

## Factual fixes (11)

1. **hash chaining summary.** "Both jobs take about the same time however many keys you store" was false: the work grows with the average chain length, n divided by m. Changed to say each job checks a few keys when the keys spread evenly, and the work tracks n divided by m.
2. **linear probing complexity.** "about 1 / (1 - a) probes" is not the textbook figure for either operation. Changed the insert/unsuccessful-search row to about (1 + 1 / (1 - a)^2) / 2 probes, and added a successful-search row of about (1 + 1 / (1 - a)) / 2 probes. Both are for random keys.
3. **linear probing pseudocode, line 4.** The spec's step 6 says a key is rejected when no empty slot and no tombstone is found after m probes, but the pseudocode did not say so. Added "(if no spot is found after m probes, reject k)" to line 4.
4. **linear probing frame line indices.** The "Found k in slot" frame lit line 5 (the delete header) and should light line 6 (replace with a tombstone). The final "Done" frame lit line 6 (the replace line) and should light line 7 (the done line). Corrected both frame indices.
5. **quadratic probing summary.** "Keys that share a home slot take different paths" was false. The probe sequence depends only on the home slot, so keys that share one follow the same path (secondary clustering). Changed to say keys with different home slots take different paths, and that keys sharing a home slot still follow the same one.
6. **quadratic probing default-run note, step 1.** "Probe i jumps by i squared" was inaccurate: probe i checks the slot at home + i squared, so the gap between consecutive probes grows. Changed to say that, with the mod.
7. **cuckoo complexity.** "Insert, expected: O(1) amortised, but can fail" overstated the bound. The expected O(1) holds when the tables are not too full. Changed to say so.
8. **cuckoo default-run notes, steps 4 and 6.** The note printed the original key `k` where it should print the evicted key `x`. Step 6 said "The evicted key 6 is stored", but the evicted key was 3. Now prints `x`, so step 4 reads "The evicted key 0 is stored" and step 6 reads "The evicted key 3 is stored" (matching the spec's worked example).
9. **cuckoo failure note.** "2m evictions and still no empty slot" was wrong: the lab stops at the limit without checking whether an empty slot exists. Changed to "2m evictions reached the limit".
10. **consistent hashing complexity.** "O(log s) with a sorted list" described a binary search, but the lab finds the owner with a linear `find` over the sorted list. Changed to "O(s) here, because the lab scans the sorted list; O(log s) with binary search".
11. **count-min estimate note.** Every estimate note said "It is never below the true count", which gave the wrong impression for estimate 13 (its true count is 0, its estimate is 3). Changed to say the estimate can be above the true count because items share counters, but is never below it.

## Clarity fixes (10)

1. **quadratic probing complexity.** "fewer clusters than linear probing" is not a complexity figure. Changed to "fewer probes than linear probing at the same load a = n/m", a comparison with no exact formula given.
2. **double hashing complexity.** "with ideal hashing" was vague. Changed to "if the steps behave like random ones", which states the assumption.
3. **rehashing summary and complexity.** Defined "amortised" (averaged over all the inserts) before using the word, and stated that one rehash is O(n) but rare.
4. **cuckoo summary.** "If the moves run too long" was vague. Changed to "a limit of 2 × m", which is the exact rule.
5. **cuckoo pseudocode, line 5.** Changed to "after an eviction, if 2m evictions have happened", which matches the spec (the limit is checked right after each eviction).
6. **Bloom filter summary.** "k hash functions" is not how the lab works: the k bit positions come from two base hashes (double hashing). Added that, and defined "false positive" where the summary first uses it.
7. **Bloom filter default-run note, step 1.** Added the definitions of h1 and h2 (the key mod m, and 1 + (key mod (m - 1))), which the learner needs to follow steps 2 to 17.
8. **count-min sketch add note.** Repeated adds of the same item read identically. Added "(each copy counts)" so the repeated 5 is visibly counted twice.
9. **linear probing summary.** Defined "probe" (each look at a slot) at first use.
10. **consistent hashing summary.** "Reshuffle almost every key" overstated the case for small server counts. Changed to "most keys" and "many caches".

## Spec edits (`docs/algo_specs/hashing.md`)

- **cuckoo hashing, step 5 (audit ambiguity 1).** The limit is now checked right after each eviction, before any further placement. The `2m`-th eviction fails the insert at once, even if the evicted key would have found an empty slot next. The JavaScript already did this, so no result changed. The reference reading and the JavaScript agree.
- **consistent hashing, `moved` (audit ambiguity 2).** `moved` now counts once per item of `keys`: a key that appears twice and changes owner counts twice. The JavaScript already counted per item, so no result changed.

## Not changed (checked, judged acceptable)

- Hash-chaining, rehashing and count-min worked examples in the spec match the default runs.
- Bloom summary's "far less space than the keys themselves" was kept. It depends on the parameters, and the summary does not give a figure.
- The O(log s) figure for consistent hashing is kept, but only as the binary-search alternative. The lab's own cost (a linear scan, O(s)) is stated first.
- Names: all standard. Family labels were kept.

## Files

- `site/algos/hashing.js` (edited, text plus two frame line indices)
- `docs/algo_specs/hashing.md` (two prose edits)
- `docs/audit/algo-content-hashing.md` (this file)
- Scratch: `/tmp/algo-content-search-hashing/` (text dumps before and after edits)

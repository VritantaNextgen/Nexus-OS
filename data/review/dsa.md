# Adversarial review: dsa domain

Date: 2026-12-06. Scope: every question in `data/qbank/dsa-b2.json` to `dsa-b5.json` (200), plus a spot check of 10 questions in `data/qbank/dsa.json` (dsa-b1-003, 008, 012, 017, 021, 026, 033, 038, 044, 047).

## Method

- **Blind solve.** I answered each question before looking at its key.
- **Numbers recomputed by hand.** I reworked every numeric application answer and every claim about a distractor's origin myself, including:
  - the MST and shortest-path tree totals;
  - the hash-table resize points;
  - the B+ tree levels (50M keys, fan-out 500: 3 levels);
  - the birthday bound (about 77,000);
  - the Held-Karp step count and 14!;
  - the Bloom filter sizing;
  - the n log n budget figures;
  - the counting-sort running totals;
  - the Bellman-Ford pass-by-pass distances;
  - the Dijkstra and Prim orders;
  - the AVL and red-black shapes;
  - the knapsack and LCS tables;
  - the binary-search comparison count.
- **Snippets run.** `tools/verify_runs.py` ran every snippet that has a `run` record. I ran the other snippets whose behaviour a stem relies on:
  - dsa-b2-010 raises the TypeError.
  - dsa-b3-021: `"inventory".hashCode()` is -2020599460, and -2020599460 % 16 is -4.
  - dsa-b3-049 at -O2: 1M keys over 3 values took 1 min 49 s, against 1 s for 100k.
  - dsa-b4-023, buggy and fixed versions.
  - The one-slot realloc in dsa-b5-027 grows in linear time on glibc. That finding drove the fix below.
- **Distractors tested.** Where a distractor claims a specific wrong computation, I simulated that wrong computation to confirm that it really produces the option. Examples are the queue versus stack readings, the unstable radix pass, and the Josephus variants.
- **Length bias.** I checked each question for length bias, qualifier giveaways and cross-question leaks within a file.

## Changes

| ID | Problem found | Fix |
|---|---|---|
| dsa-b1-047 | Giveaway. The key "Theta(n) in total" was the unique shortest option and the only one without a reason. | Key option now gives a reason, like the distractors: "Theta(n), because most nodes sit near the leaves". |
| dsa-b1-026 | No content problem. The code_trace snippet is a complete program without a `run` record. | Added `run` (stdout `6`, verified). |
| dsa-b2-041 | Mild length giveaway. The key was 13 characters longer than any distractor. | Tightened the key's wording. It is now within 2 characters of the next-longest option. |
| dsa-b2-050 | Rewrite. The input [170, 45, 75, 90, 802, 24, 2, 66] is a widely published radix-sort example whose pass-by-pass result can be recalled rather than worked out. | New input [312, 47, 85, 90, 704, 21, 3, 140]. Options recomputed: the stable pass, the pass with ties reversed, the fully sorted list, and hundreds-digit (MSD) order. Explanation updated. Key position unchanged. |
| dsa-b3-040 | Factual error. The key said "no path is twice another". A red-black tree's longest path can be exactly twice its shortest. | Key now reads "no path exceeds twice another". |
| dsa-b3-043 | Rewrite. The pair ABCBDAB / BDCABA is a textbook figure whose LCS (BCBA, 4) is printed in the source. | First pair changed to PLANETS / SPLATTER (LCS 4, e.g. PLAT; 6 shared letters, which keeps the "6 5" distractor meaningful). Explanation updated. Output re-verified as `4 3`. |
| dsa-b3-046 | Factual error in the stem. It said the program "prints a heap with 4 at the root". The printed array [4, 5, 6, 9, 8, 7, 2] is not a valid heap. | Stem now reads "prints an array with 4 at the root that is not a valid heap". |
| dsa-b4-008 | Rewrite (flagged by the author). This is the textbook Rabin-Karp figure verbatim: text 2359023141526739921, pattern 31415, q = 13, spurious hit at shift 12. | New text 7232627182793814449 and pattern 27182, still q = 13. The pattern hash is 12, and window 81444 at shift 13 also hashes to 12, so it is spurious. Program prints `valid [5] spurious [13]`, verified by the run gate. Distractors: no collision, 1-based shifts, and treating a hash hit as a match. Key position unchanged. |
| dsa-b4-013 | Rewrite. The array [1, 3, -1, -3, 5, 3, 6, 7], k = 3, is a well-known sliding-window example whose answer [3, 3, 5, 5, 6, 7] is widely published. | New array {2, 7, 4, -2, 6, 1, 8, 3}. Answer [7, 7, 6, 6, 8, 8], verified. Distractors were simulated: window minima, eviction one step late, and output including the partial first window. |
| dsa-b4-023 | Cross-question giveaway. The stem gave the N-Queens counts for n = 4 and 6 (2 and 4), which settle two of the three numbers that dsa-b4-031 asks for. | Changed to n = 4 and n = 8 ("should print 2 92"). Buggy code still prints `0 0`, and the fixed code prints `2 92`, both verified. |
| dsa-b4-026 | Giveaway. The key "Θ(n^log2(3)), about n^1.585" was the only qualified option and 2.7x longer than any other. | Options are now uniform: Θ(n log n), Θ(n^(log2 3)), Θ(n^2), Θ(n^1.5). Explanation gives the 1.585 value. |
| dsa-b4-035 | Factual error. The stem said the cost "grows linearly", but log n calls each copying n elements is n log n, which the explanation itself says. | Stem now reads "grows like n log n in the vector's size instead of like log n". |
| dsa-b5-012 | Factual error in the explanation. It said "around 2 x 10^7 log steps", which is garbled arithmetic. | Now reads "about 2^20 x 20, or 2 x 10^7, steps". |
| dsa-b5-014 | Factual error in the explanation (flagged by the author, Bloom-filter crawler). The arithmetic was not shown, and an exact URL set was overstated as "hundreds of gigabytes". | Recomputed: 2 GB = 16 x 10^9 bits = 8 bits per URL; k = 8 ln 2, about 5.5 (5 or 6); FP = (1 - e^(-k/8))^k, about 2.2% (k=5: 2.17%, k=6: 2.16%), so "roughly 2 percent" stands. Explanation now shows this, and the exact set is put at 100 to 200 GB for 50-100-byte URLs. Key unchanged. |
| dsa-b5-027 | Ambiguous, platform-dependent symptom. On glibc, one-slot realloc grows in place or remaps: 1M appends took 5 ms and 10M took 56 ms, which is linear, so the stated quadratic slowdown does not reproduce everywhere. | Stem now says "With an allocator that cannot grow blocks in place". Key now reads "makes realloc move and copy". Explanation notes that glibc often hides the cost but nothing guarantees it. |
| dsa-b5-037 | Ambiguous (flagged by the author, rotation wording). "One left rotation at 10" could be read as rotating 10 up or down. A left-leaning red-black tree also ends with 10 and 30 black, close to distractor 1. | Stem now specifies the standard bottom-up fix-up, not the left-leaning variant. Key now reads "after a left rotation lifts 20 above 10". Explanation names the absent (black) uncle, the rotation about grandparent 10, the colour swap, and why the left-leaning result differs. |
| dsa-b5-039 | Factual error in the explanation. It said "counting the removed person again" produces the other options, but simulation gives 3 5 7 2 6 4 \| 1 for that, which matched no option. Two distractors had no derivable origin. | Distractors replaced with simulated misconceptions: original-seat stepping gives 3 6 2 5 1 4 \| 7, counting from the removed seat gives 3 5 7 2 6 4 \| 1, and starting one seat late gives 4 7 3 1 6 2 \| 5. Explanation describes each. Key unchanged (index 2). |
| dsa-b5-041 | Giveaway with weak distractors (flagged by the author). The stem described "one end" and "the other end", so it spelled out a deque. The FIFO and stack options contradicted the stem outright. | Stem rewritten to give only the requirements: the owner runs its newest task, and thieves take the oldest. Distractors made plausible but wrong: a FIFO queue where everyone takes the oldest, a stack where everyone takes the newest, and a spawn-time min-heap searched by both. Explanation covers each. Same skill, Bloom level and type; key index 3 kept. |
| dsa-b5-038 | Rewrite. The price list {1, 5, 8, 9, 10, 17, 17, 20} is the textbook rod-cutting table, with r4 = 10 and r8 = 22 printed in the source. | New prices {1, 6, 7, 10, 12, 16, 18, 21}: best[4] = 12 (2+2), best[8] = 24 (four 2s, beating 2+6 = 22 and uncut 21), verified as `12 24`. Options: the uncut pair, the key, and the two mixed pairs. |
| dsa-b5-044 | Rewrite. The BST [20, 8, 22, 4, 12, 10, 14] and the queries (10,14), (4,14), (10,22) are a widely published LCA example with answers 12 8 20. | New keys [30, 12, 35, 6, 18, 15, 21] and queries (15,21), (6,21), (15,35). Output `18 12 30`, verified. Distractors use the same patterns as before. |
| dsa-b5-047 | Ambiguous (flagged by the author, swaps vs levels). "How many swaps does sift-up perform" left open whether to count levels (10) or parent swaps (9). | Stem now reads "stored in an array ... how many times does sift-up swap the new element with its parent". Explanation states that the heap has 10 levels and 9 edges on the path. Key 9 confirmed: index 1000 sits at depth floor(log2 1001) = 9. |
| dsa-b5-049 | Rewrite. The array {4, 10, 3, 5, 1} is a widely published heapsort example whose build result 10 5 3 4 1 is printed. | New array {3, 9, 2, 6, 1}. Output `9 6 2 3 1 \| 6 3 2 1 9`, verified. Distractors recomputed for the same misconceptions: a sift stopped early, no sift after the swap, and reading the result as already sorted. |

## Flagged items confirmed as correct

- **dsa-b5-037:** the key's tree is right under the standard fix-up. Only the wording changed.
- **dsa-b5-047:** the key 9 is right. Only the stem changed.
- **dsa-b5-014:** "about 8 bits per URL, roughly 2 percent" is right. Only the explanation changed.

## Checked and unchanged (notable)

- **Common examples kept.** dsa-b4-030 (preorder 8 3 1 6 4 7 10 14 13) uses a familiar BST shape, but the requested postorder is not the published traversal, so it was kept. dsa-b3-032, b4-031 and b4-047 use original data.
- **Fine as written:**
  - dsa-b3-049: equal-key quicksort really does take minutes at 1M.
  - dsa-b4-011: a constant hashCode is still quadratic on Java 8+, because tree bins cannot order non-Comparable keys with equal hashes.
  - dsa-b5-048: std::sort with `<=` can run off the range in libstdc++'s unguarded partition.

## Totals

| Category | Count |
|---|---|
| Questions reviewed | 210 (200 new + 10 spot-checked in dsa.json) |
| Wrong keys fixed | 0 |
| Ambiguous questions fixed | 3 (b5-027, b5-037, b5-047) |
| Factual errors fixed | 6 (b3-040, b3-046, b4-035, b5-012, b5-014, b5-039) |
| Giveaways removed | 5 (b1-047, b2-041, b4-023, b4-026, b5-041) |
| Rewrites | 7 (b2-050, b3-043, b4-008, b4-013, b5-038, b5-044, b5-049) |
| Run record added, no content change | 1 (b1-026) |
| Unchanged | 188 |

- **Key positions:** no `correct_index` was moved, so key balance is unchanged at {0: 65, 1: 65, 2: 60, 3: 60}.
- **Labels:** no id, domain, subtopic, bloom_level, type or remediation_sim_id was changed.

## Gates

```
python3 tools/verify_qbank.py data/qbank/dsa.json data/qbank/dsa-b*.json --per-domain 250
  dsa   n=250 bloom={'recall': 50, 'application': 75, 'architecture': 50, 'debugging': 75} idx={0: 65, 1: 65, 2: 60, 3: 60} code=127
  PASS
python3 tools/verify_runs.py data/qbank/dsa.json data/qbank/dsa-b*.json
  ran 94 programs; 43/53 code_trace questions are checked by running
  PASS
```

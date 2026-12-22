# Content review C: aptitude and coding items in data/interview.json

Reviewer scope: the 120 `aptitude` items and the 80 `coding` problems. Only `aptitude` and `coding` entries were edited. The `concept` and `behavioural` sections were not touched by this review. Every write re-loaded the file, asserted the text it replaced, and saved in the file's own serialisation (`json.dumps(indent=1, ensure_ascii=False)`, no trailing newline).

Result: `python3 tools/verify_interview.py` prints PASS. Counts are unchanged: 120 aptitude items (75 quantitative, 45 logical/DI), 80 coding problems (30 easy, 35 medium, 15 hard), answer positions [30, 30, 30, 30], 6 of 120 with the right answer as the longest option, 111 `check` expressions passing. All 80 coding solutions execute and match their example outputs.

## 1. Aptitude (120 items)

### Method

- Every item was re-solved by hand. The quantitative items were also checked with independent Python (`itertools` brute force, `math.comb`, `fractions.Fraction`, and a date calculation). Results are in the scratch area, not the repo.
- The 9 items with no `check` field were re-derived by hand: `apt-blood-relations-01` to `-04` (family relations) and `apt-syllogisms-01` to `-05`. The blood-relation keys are correct. The syllogism keys are correct under the standard exam reading (see the note below). For `apt-coding-decoding-04` the unordered reading (each sentence maps to a set of codes) was verified by brute force and gives a unique answer, `ka`.
- For each item: exactly one option is correct and matches `answer`; the `why` gives a correct worked solution; no distractor is also defensible under the stated question.

### Changes (5)

| Item | Field | Change | Why |
|---|---|---|---|
| apt-ratios-06 | q | "totalling 240 units" became "with a total value of 240 units" | "240 units" could be read as a count of coins. The key (40 two-unit coins) assumes a total value of 240. |
| apt-syllogisms-02 | why | Added that conclusion II relies on the usual exam convention that a universal statement presumes at least one member of the group exists | Strictly, "Some literate people are engineers" needs at least one engineer. The keyed answer ("both follow") depends on that convention, so the worked solution now says so. |
| apt-syllogisms-03 | why | Same convention note, for "Some animals are not cats" resting on "All dogs are animals" | Same reason. The key is unchanged. |
| apt-puzzles-02 | why | Rewrote the explanation of 22 overlaps | The old wording ("the meeting near 12 is shared") was muddled. The new text counts coincidences at 0, 12/11, 24/11, ... and gives 11 per 12 hours, 22 per 24 hours. The key is unchanged. |
| apt-puzzles-04 | why | "1 against 1 within the right group" became "from the heavier group (or the two leftover balls if the first weighing balanced)" | The old phrase did not say which group was meant. The key (2 weighings) is unchanged. |

No key, distractor or `check` was changed. The answer positions and the longest-option count are unchanged.

## 2. Coding (80 problems)

### Method

- Each prompt was read for constraints, edge cases and the return format. Each `approach` was compared with the code. Each `complexity` was compared with the loops and data structures in the code. Each first hint was read to see whether it gave the whole solution away. Each followup was read for whether it makes sense.
- Edge inputs that the prompt does not exclude were probed by running the solutions (for example `[[5, 5]]` for meeting rooms, two empty lists for the median, an empty string for word break, and a negative weight for signal delay).

### Changes (47 edits, 43 problems)

**A. Prompt contract gaps (10 edits).** Each of these was a real input the solution handles badly or that the prompt did not define.

- `meeting-rooms-needed`: a zero-length meeting `[5, 5]` made the solution raise `IndexError`. The prompt now says each meeting has start < end.
- `median-two-sorted-arrays`: two empty lists returned NaN. The prompt now requires a combined length of at least 1.
- `word-break`: an empty `s` returned True, but the prompt says "one or more dictionary words". The prompt now says `s` is non-empty.
- `signal-delay`: the first hint assumed non-negative weights, which the prompt never stated. Dijkstra needs that. The prompt now says all weights are non-negative.
- `queue-from-two-stacks` and `min-stack`: pop, peek and top on an empty structure were undefined. The prompt now says they are only called on a non-empty structure.
- `kth-largest-in-stream`: the answer is undefined before k numbers have been seen. The prompt now guarantees at least k numbers by the time of each answer.
- `container-most-water`: `n = 1` returned 0 with no defined answer. The prompt now says at least two entries.
- `group-anagrams`: the code assumes lowercase letters, which the prompt did not say. The prompt now does.
- `count-islands`: the code indexes `grid[0]`, so an empty grid would fail. The prompt now says the grid is non-empty.

**B. First hint gave away the solution (33 edits).** A first hint should point at the question to ask, not name the key idea. These first hints named the technique or the key identity, so each was replaced with a question or a pointer. Examples:

- `contains-duplicate`: "A set answers 'have I seen this before?' in O(1)" named the data structure. Now it asks what the brute force would cost.
- `single-number`: "x XOR x = 0 and x XOR 0 = x" stated the whole identity. Now it asks which operation cancels a value applied twice.
- `power-of-two`, `count-set-bits`, `balanced-brackets`, `queue-from-two-stacks`, `first-unique-character`, `majority-element`, `product-except-self`, `subarrays-summing-to-k`, `max-subarray-sum`, `trapping-rain-water`, `largest-rectangle-histogram`, `sliding-window-maximum`, `wildcard-regex-match`, `days-until-warmer`, `rotting-oranges`, `redundant-connection`, `all-permutations`, `combination-sum`, `level-order-traversal`, `jump-game`, `pair-with-target-sum`, `reverse-linked-list`, `best-single-trade`, `move-zeroes`, `tree-max-depth`, `invert-binary-tree`, `symmetric-tree`, `climbing-stairs`, `squares-of-sorted-array`, `assign-cookies`.

Where a first hint named the technique but a problem's title or prompt already defines that technique (binary search, Kahn's order, Dijkstra, Floyd-style cycle detection, the standard BFS-level order), the hint was kept. Examples: `binary-search`, `missing-number`, `search-insert-position`, `remove-nth-from-end`, `fewest-coins`, `longest-increasing-subsequence`, `alien-alphabet-order`, `lru-cache`. A reader can still reach the solution from those hints, but they do not state it.

**C. Approach text and code layout corrected (3 items).**

- `can-attend-all-meetings`: "a clash can only happen between neighbours" is not true in general. What holds is that if any pair overlaps, some neighbouring pair does, so the scan is enough. Reworded.
- `wildcard-regex-match`: the base-case paragraph was unclear. Reworded: when the pattern is used up, the string must be used up too; a used-up string can still match trailing stars such as `a*b*`, which the star branch handles.
- `merge-k-sorted-lists` (code): the file had `import heapq` in the middle of the module, after `to_list`. Moved to the top. Behaviour is unchanged and the solution still executes.

### Items checked and left as written

- Complexity claims were compared with the code for all 80 and agreed in substance, including the amortised bounds (queue, union-find, Dijkstra with lazy deletion, Boyer-Moore).
- Followups were read for sense. None was removed.
- Difficulty and pattern labels match the problems. The skill tags are plausible for their problems; `prog.types` is used for bit-manipulation problems, which is a loose fit but matches the skill graph.
- Output formats of the examples were checked against the prompts, including list-of-lists order in `group-anagrams` and `all-subsets`.

## 3. Open points for the content owner

- Syllogisms `apt-syllogisms-02` and `-03` use the usual exam convention that "All A are B" presumes that some A exist. Under a strict modern reading, conclusion II in both items would not follow. The keys were kept, and the worked solutions now state the convention. If the course wants strict logic, both items need new keys or new conclusions.
- `rotting-oranges` and `count-islands` mutate or depend on the input grid. The prompts do not say whether the input may be modified. Not changed, because the examples only print counts.
- `redundant-connection`: the prompt says "if several qualify, return the one that appears last". The union-find solution returns the edge that closes the cycle in input order, which is the last cycle edge to appear. Verified, not changed.

## 4. Files

- Edited: `/home/claude/nexus-os/data/interview.json` (aptitude and coding entries only).
- Written: `/home/claude/nexus-os/docs/audit/content-review-interview-c.md` (this file).
- Not committed. `data/interview.json` is untracked in git and was not committed.

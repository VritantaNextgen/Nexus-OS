# Spec: dynamic programming group (`dp`)

Algorithms: fibonacci-dp, coin-change-min, coin-change-ways, knapsack-01, knapsack-unbounded, lis, edit-distance, matrix-chain, rod-cutting, subset-sum, longest-palindromic-subsequence, word-break, catalan, grid-paths, egg-drop.

## Shared conventions

- All indexes are 0-based unless a section says otherwise. "Item i" or "matrix i" is 1-based only where stated.
- Integers are JSON integers. No rounding is applied to any result (every result here is an integer, a list, a string or null).
- `null` means "no answer". Never produce `undefined`.
- "Strict" comparisons: a new candidate replaces the current best only when it is strictly better. So among equal candidates, the earliest one examined wins.
- Input lists given as `numbers` are parsed as whitespace- or comma-separated numbers. An empty list is allowed where the section says so.
- Textbook recurrence is meant in every section. Where an algorithm has a choice of traceback, the rule below is the only one to use.

## fibonacci-dp

**Input:** `{ "n": int }`, 0 <= n <= 40.

**Result:** integer F(n), with F(0) = 0 and F(1) = 1.

**Conventions:** Tabulation from the bottom up: dp[0] = 0, dp[1] = 1, dp[i] = dp[i-1] + dp[i-2] for i = 2..n. Result is dp[n].

**Worked example:** input `{"n": 10}` gives result `55`.

## coin-change-min

**Input:** `{ "coins": [int], "amount": int }`. Coins: 0 to 6 values, each an integer 1..50 (an empty list is allowed). Amount: integer 0..60. Coins may repeat in the list; a repeated value is an equal candidate, so it never changes the result.

**Result:** `null` when no combination of coins makes the amount. Otherwise `{ "count": int, "coins": [int] }`.
- `count` is the fewest coins that sum to the amount.
- `coins` lists the coins in traceback order: start at the amount, take the coin chosen for it, subtract that coin, repeat until 0. So the first coin listed is the one that reaches the full amount, and the list is not sorted.

**Conventions:**
- best[0] = 0. For x = 1..amount, best[x] starts as infinity.
- For each x in increasing order, scan the coins in the order given. A coin c is a candidate only if c <= x and best[x - c] is finite. Candidate value = best[x - c] + 1. Replace best[x] and pick[x] = c only when the candidate is strictly smaller. So pick[x] is the first coin in the given order that reaches the minimum.
- Amount 0 gives `{ "count": 0, "coins": [] }`, even when the coin list is empty.
- An empty coin list with amount > 0 gives `null`.

**Worked example:** coins `[1, 2, 5]`, amount `11`.
- best[1..11] = 1, 1, 2, 2, 1, 2, 2, 3, 3, 2, 3, so best[11] = 3.
- pick[11] = 1 (coin 1 gives 3; coin 5 also gives 3 but is not strictly smaller; coin 2 gives 4). Then 10: pick 5. Then 5: pick 5.
- Result: `{ "count": 3, "coins": [1, 5, 5] }`.

## coin-change-ways

**Input:** `{ "coins": [int], "amount": int }`. Coins: 0 to 6 integers 1..50 (empty allowed). Amount: 0..60.

**Result:** integer, the number of multisets of coins (order does not matter) that sum to the amount. Empty coin list with amount 0 gives 1; with amount > 0 gives 0.

**Conventions:** repeated coin values are one denomination, so duplicates are removed first (keeping first-seen order): `[1, 1]` with amount 2 gives 1. ways[0] = 1, all others 0. For each coin c in the given order, for x = c..amount in increasing order: ways[x] = ways[x] + ways[x - c]. This is the standard outer-loop-over-coins form, so each combination is counted once regardless of order.

**Worked example:** coins `[1, 2, 5]`, amount `5` gives `4`: {5}, {2,2,1}, {2,1,1,1}, {1,1,1,1,1}.

## knapsack-01

**Input:** `{ "weights": [int], "values": [int], "cap": int }`. Weights: 0 to 6 integers 1..9. Values: the same number of integers 0..20 (value i belongs to weight i). Cap: integer 0..15. The two lists must have equal length; the empty lists are allowed.

**Result:** `{ "best": int, "items": [int] }`.
- `best` is the largest total value of a set of items whose total weight is at most `cap`. Each item is used at most once.
- `items` lists the chosen items by 1-based number, in ascending order. The empty set gives `[]`.

**Conventions:**
- dp[0][w] = 0 for all w. dp[i][0] = 0 for all i.
- For i = 1..n and w = 0..cap: dp[i][w] = dp[i-1][w]. If weight_i <= w and dp[i-1][w - weight_i] + value_i > dp[i][w], set dp[i][w] to that sum. (Skip is the default; take only on a strict improvement.)
- Traceback: start at i = n, w = cap. For i = n down to 1: if dp[i][w] differs from dp[i-1][w], item i is taken and w becomes w - weight_i. Otherwise item i is skipped. Collect the taken items, then sort them ascending.

**Worked example:** weights `[1, 3, 4, 5]`, values `[1, 4, 5, 7]`, cap `7`.
- dp[4][7] = 9 = dp[3][7], so item 4 is skipped.
- dp[3][7] = 9 and dp[2][7] = 5, so item 3 is taken; w becomes 3.
- dp[2][3] = 4 and dp[1][3] = 1, so item 2 is taken; w becomes 0.
- Item 1 is skipped.
- Result: `{ "best": 9, "items": [2, 3] }`.

## knapsack-unbounded

**Input:** `{ "weights": [int], "values": [int], "cap": int }`, with the same bounds and equal-length rule as knapsack-01.

**Result:** `{ "best": int, "items": [int] }`.
- `best` is the largest total value with total weight at most `cap`. Each item type may be used any number of times.
- `items` lists the item numbers (1-based) in traceback order: the last item added comes first. The list is **not** sorted. Empty when no item is used.

**Conventions:**
- best[w] = 0 for every w; choice[w] = none.
- For w = 1..cap in increasing order, and for each item i = 1..n in the given order: if weight_i <= w and best[w - weight_i] + value_i > best[w], set best[w] to that sum and choice[w] = i.
- Traceback: w = cap. While w > 0 and choice[w] is not none: record choice[w], then w = w - weight of that item.

**Worked example:** weights `[1, 3, 4, 5]`, values `[1, 4, 5, 7]`, cap `7`.
- The best values for w = 0..7 are 0, 1, 2, 4, 5, 7, 8, 9.
- choice[7] = 1 (item 1 gives 9 first), choice[6] = 1, choice[5] = 4, and w reaches 0.
- Result: `{ "best": 9, "items": [1, 1, 4] }`.
- Another example: weights `[2]`, values `[3]`, cap `7` gives `{ "best": 9, "items": [1, 1, 1] }`.

## lis

**Input:** `{ "arr": [int] }`. Up to 10 integers in -20..200. The empty list is allowed.

**Result:** `{ "length": int, "sequence": [int] }`.
- `length` is the length of the longest strictly increasing subsequence (values in order, gaps allowed, each value strictly larger than the one before).
- `sequence` is the subsequence that the traceback below builds, in order. Empty for an empty input.

**Conventions:**
- Keep two lists: `tails` (values) and `tailIdx` (their positions in arr). Both start empty.
- For each index i from 0 upward, with x = arr[i]: pos = the first position p with tails[p] >= x, found by binary search over [0, len(tails)] (the lower bound). If none, pos = len(tails).
- parent[i] = tailIdx[pos - 1] if pos > 0, else none. Take this before the update.
- Set tails[pos] = x and tailIdx[pos] = i (this appends when pos = len(tails)).
- Traceback: if tails is empty, sequence is []. Otherwise start at k = tailIdx[last]. Repeat: add arr[k], k = parent[k], until none. Reverse the collected values.

**Worked example:** arr `[10, 9, 2, 5, 3, 7, 101, 18]`.
- Tails after each element: [10], [9], [2], [2, 5], [2, 3], [2, 3, 7], [2, 3, 7, 101], [2, 3, 7, 18].
- Final length 4. Start at 18 (index 7). Its parent is index 5 (value 7), whose parent is index 4 (value 3), whose parent is index 2 (value 2).
- Result: `{ "length": 4, "sequence": [2, 3, 7, 18] }`.

## edit-distance

**Input:** `{ "a": string, "b": string }`. Each up to 8 characters. Empty strings are allowed. Comparison is case-sensitive.

**Result:** `{ "distance": int, "operations": [string] }`.
- `distance` is the fewest single-character insertions, deletions and substitutions that turn `a` into `b`. Each costs 1, except a match, which costs 0.
- `operations` lists one entry per step, from the start of the strings to the end. Each entry is one of `"match"`, `"substitute"`, `"delete"` (removes a character of `a`), or `"insert"` (adds a character of `b`).

**Conventions:**
- Let m = len(a), n = len(b). dp[i][0] = i and dp[0][j] = j.
- For i = 1..m and j = 1..n: cost = 0 if a[i-1] = b[j-1], else 1. dp[i][j] = min(dp[i-1][j] + 1, dp[i][j-1] + 1, dp[i-1][j-1] + cost).
- Traceback from (i, j) = (m, n), while i > 0 or j > 0. Check in this order:
  1. i > 0 and j > 0, a[i-1] = b[j-1], and dp[i][j] = dp[i-1][j-1]: `match`; move to (i-1, j-1).
  2. i > 0 and j > 0 and dp[i][j] = dp[i-1][j-1] + 1: `substitute`; move to (i-1, j-1).
  3. i > 0 and dp[i][j] = dp[i-1][j] + 1: `delete`; move to (i-1, j).
  4. otherwise: `insert`; move to (i, j-1).
- Reverse the collected operations so they read from the start.

**Worked examples:**
- a `"cat"`, b `"cut"`: result `{ "distance": 1, "operations": ["match", "substitute", "match"] }`.
- a `"ab"`, b `"b"`: result `{ "distance": 1, "operations": ["delete", "match"] }`.

## matrix-chain

**Input:** `{ "dims": [int] }`. Up to 7 integers 1..100 (an empty list is allowed). The list p has n + 1 entries for n = len(dims) - 1 matrices; matrix i (1-based) has size p[i-1] × p[i].

**Result:** `{ "cost": int, "parens": string }`.
- `cost` is the fewest scalar multiplications to multiply the chain.
- `parens` is the bracketing, written with leaves `A1`, `A2`, ... and each join as `(left right)`. A single matrix is just `A1`.
- If fewer than two numbers are given, the result is `{ "cost": 0, "parens": "" }`.

**Conventions:**
- m[i][i] = 0 for each matrix.
- For chain length L = 2..n, and i = 1..n-L+1, with j = i + L - 1: for each split k = i..j-1, the candidate is m[i][k] + m[k+1][j] + p[i-1] × p[k] × p[j]. m[i][j] is the smallest candidate, and split[i][j] is the **smallest** k that gives it (a later equal candidate does not replace it).
- Parenthesisation: paren(i, i) = `A{i}`; paren(i, j) = `(` + paren(i, split[i][j]) + ` ` + paren(split[i][j] + 1, j) + `)`. The result uses the root paren(1, n).

**Worked example:** dims `[10, 30, 5, 60]`.
- m[1][2] = 1500, m[2][3] = 9000, m[1][3] = min(0 + 9000 + 10×30×60, 1500 + 0 + 10×5×60) = min(27000, 4500) = 4500, with split 2.
- Result: `{ "cost": 4500, "parens": "((A1 A2) A3)" }`.
- dims `[2, 3, 4]` gives `{ "cost": 24, "parens": "(A1 A2)" }`.

## rod-cutting

**Input:** `{ "prices": [int] }`. Up to 8 integers 0..30. prices[i-1] is the price of a piece of length i. The empty list is allowed.

**Result:** `{ "revenue": int, "cuts": [int] }`.
- `revenue` is the most money from a rod of length n = len(prices), where it may be cut into pieces of whole lengths.
- `cuts` lists the piece lengths in traceback order: the first piece cut off the full rod comes first. The list is **not** sorted, and the lengths sum to n. Empty when n = 0.

**Conventions:**
- r[0] = 0. For j = 1..n: r[j] is the maximum over i = 1..j of prices[i-1] + r[j - i].
- first[j] is the **smallest** i that gives this maximum. Compute it by taking the first candidate, then replacing only on a strictly larger value.
- Traceback: j = n. While j > 0: add first[j] to cuts, then j = j - first[j].

**Worked example:** prices `[1, 5, 8, 9, 10, 17, 17, 20]`.
- r[1..8] = 1, 5, 8, 10, 13, 17, 18, 22, with first[8] = 2 and first[6] = 6.
- Traceback: 8 - 2 = 6, then 6 - 6 = 0.
- Result: `{ "revenue": 22, "cuts": [2, 6] }`.
- prices `[2, 5]` gives `{ "revenue": 5, "cuts": [2] }`.

## subset-sum

**Input:** `{ "nums": [int], "target": int }`. Up to 6 integers 1..40 (an empty list is allowed). Target: integer 0..30. Each number may be used at most once.

**Result:** `null` when no subset sums to the target. Otherwise a list of the chosen values, in the same order as they appear in `nums`. A target of 0 gives `[]`.

**Conventions:**
- can[0][0] = 1 and can[0][s] = 0 for s > 0.
- For i = 1..n and s = 0..target: can[i][s] = can[i-1][s] OR (nums[i-1] <= s AND can[i-1][s - nums[i-1]]).
- Traceback from s = target, i = n down to 1: if can[i-1][s] = 1, skip item i. Otherwise take nums[i-1] and set s = s - nums[i-1]. Reverse the taken values to restore input order.
- If can[n][target] = 0, the result is `null`.

**Worked example:** nums `[3, 34, 4, 12, 5, 2]`, target `9`.
- Item 6 (value 2) is skipped, since 9 is reachable from the first five numbers (4 + 5).
- Item 5 (value 5) is taken, leaving 4. Item 4 (value 12) is skipped. Item 3 (value 4) is taken, leaving 0. Items 2 and 1 are skipped.
- Result: `[4, 5]`.

## longest-palindromic-subsequence

**Input:** `{ "s": string }`. Up to 9 characters. The empty string is allowed. Comparison is case-sensitive.

**Result:** `{ "length": int, "text": string }`.
- `length` is the length of the longest subsequence (characters in order, gaps allowed) that reads the same forwards and backwards.
- `text` is one such palindrome, built by the traceback below.

**Conventions:**
- Let n = len(s). dp[i][i] = 1 for each i. dp[i][j] is the answer for s[i..j].
- For substring length L = 2..n, i = 0..n-L, j = i + L - 1: if s[i] = s[j], dp[i][j] = (dp[i+1][j-1] + 2), where the inner term is 0 when j = i + 1. Otherwise dp[i][j] = max(dp[i+1][j], dp[i][j-1]).
- Traceback with i = 0, j = n-1, while i <= j:
  - if i = j: the middle letter is s[i]; stop.
  - if s[i] = s[j]: add s[i] to the left list, then i = i + 1, j = j - 1.
  - else if dp[i+1][j] >= dp[i][j-1]: i = i + 1 (drop the left end; a tie drops the left end).
  - else: j = j - 1.
- text = left list in order, then the middle letter if there is one, then the left list reversed. length = dp[0][n-1], or 0 when the text is empty.

**Worked examples:**
- s `"bbbab"`: result `{ "length": 4, "text": "bbbb" }`.
- s `"abc"`: result `{ "length": 1, "text": "c" }`. The tie at [0..2] drops the left end, and the tie at [1..2] does too, so the middle letter is `c`.

## word-break

**Input:** `{ "text": string, "words": string }`. Text: up to 12 characters (empty is allowed). Words: a dictionary written as comma-separated words; split on commas, trim each word, drop empty ones. Matching is case-sensitive and a word may be used any number of times.

**Result:** `null` when the text cannot be split into dictionary words. Otherwise a list of the words in order. Empty text gives `[]`.

**Conventions:**
- ok[0] = true. For end i = 1..n (n = len(text)): for start j = 0, 1, ..., i-1 in increasing order, the first j with ok[j] and text[j..i) in the dictionary sets ok[i] = true and prev[i] = j. Stop searching j for this i at that point.
- If ok[n] is false, the result is `null`.
- Traceback: i = n. While i > 0: add text[prev[i]..i) to the list, then i = prev[i]. Reverse the list.

**Worked examples:**
- text `"leetcode"`, words `"leet, code"`: result `["leet", "code"]`.
- text `"applepenapple"`, words `"apple, pen"`: result `["apple", "pen", "apple"]`.
- text `"catsandog"`, words `"cats, dog, sand, and, cat"`: result `null`.

## catalan

**Input:** `{ "n": int }`, 0 <= n <= 15.

**Result:** integer C(n), the nth Catalan number, with C(0) = 1.

**Conventions:** C[0] = 1. For m = 1..n: C[m] = sum over i = 0..m-1 of C[i] × C[m-1-i].

**Worked examples:** n = 3 gives `5`; n = 4 gives `14`; n = 0 gives `1`.

## grid-paths

**Input:** `{ "rows": string }`. The grid is written as rows separated by `/`. Each row is trimmed of surrounding spaces. Every row must have the same length, and the string must hold at least one character. Text that breaks these rules is not a valid grid: it is never generated or tested, so no result is defined for it. In a cell, `#` is a wall; any other character is an open cell.

**Result:** integer, the number of routes from the top-left cell to the bottom-right cell that move only right or down and never enter a wall. A wall at either corner gives 0.

**Conventions:**
- Process cells in reading order (row by row, left to right). ways[cell] = 0 for a wall.
- For the top-left cell, ways = 1 if open.
- Any other open cell: ways = (ways of the cell above, or 0 if none) + (ways of the cell to the left, or 0 if none).
- Result: ways of the bottom-right cell.

**Worked examples:**
- rows `".../.#./..."`: the centre is a wall; result `2`.
- rows `"..../...."`: result `4`.
- rows `"#"`: result `0`.

## egg-drop

**Input:** `{ "eggs": int, "floors": int }`. Eggs K: integer 1..4. Floors F: integer 0..20. The building has floors 1..F. An egg dropped from floor x breaks if x is at or above a hidden critical floor, and survives otherwise.

**Result:** integer, the fewest drops that always tell which outcome holds, in the worst case. The outcomes are: the critical floor is one of 1..F, or there is none (the egg survives every floor). That is F + 1 outcomes in total. With F = 0 there is one outcome and the result is 0.

**Conventions:**
- dp[1][f] = f for f = 0..F (one egg must test floors in turn). dp[e][0] = 0 for every e.
- For e = 2..K and f = 1..F: dp[e][f] = the minimum over x = 1..f of 1 + max(dp[e-1][x-1], dp[e][f-x]).
- Result: dp[K][F].

**Worked examples:**
- eggs 1, floors 10: result `10`.
- eggs 2, floors 10: result `4`.
- eggs 3, floors 14: result `4`.

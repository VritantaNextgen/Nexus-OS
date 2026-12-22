# Algorithm specs: greedy-dc

Group `greedy-dc` (site/algos/greedy-dc.js). The validator writes an independent reference from this file alone.

Common rules for every algorithm:
- Input keys and types are given per section. A "numbers" input is a list of numbers parsed from text. An "int" input is a whole number. A "text" input is a string. Inputs are always within the bounds stated.
- Results are JSON. `null` means "no answer".
- Any rounding is `Math.round(x * 100) / 100` (2 decimals, halves rounded up toward +infinity for positive x).
- "Ties" in a sort are broken as stated in the section. Sorts are stable only where the section says so.
- Indices of input items are 1-based when they are shown to the learner (for example "#3", "J3"). Array indices in results are 0-based unless the section says otherwise.

---

## activity-selection

**Input:** `starts` (numbers, integers 0 to 30, at most 12 items) and `finishes` (numbers, integers 0 to 30, same length). Activity i (1-based) runs from `starts[i-1]` to `finishes[i-1]`. Every finish must be greater than its start; otherwise the run fails. Generator: 0 to 6 activities, start 0 to 10, finish = start + 1 to 5.

**Result:** `{ "chosen": [...], "count": n }`. `chosen` lists 1-based activity numbers in the order they were picked. `count` is the length of `chosen`.

**Conventions:**
- Sort activities by finish ascending. Ties: by start ascending, then by number ascending.
- Keep `last`, which starts as "nothing". Take an activity when `last` is nothing or its start is at least `last`. Touching is allowed: a start equal to the last finish fits.
- Otherwise skip it. After taking it, set `last` to its finish.

**Worked example:** starts `1 3 0 5 3 5`, finishes `4 5 6 7 8 9`. Sorted order is 1,2,3,4,5,6. Take 1 (last=4). 2 starts at 3 (skip). 3 starts at 0 (skip). 4 starts at 5 (take, last=7). 5 starts at 3 (skip). 6 starts at 5 (skip). Result: `{"chosen":[1,4],"count":2}`.

---

## fractional-knapsack

**Input:** `values` (numbers, integers 0 to 200, at most 8 items), `weights` (numbers, integers 1 to 99, same length), `capacity` (int, 0 to 200). Item i (1-based) has value `values[i-1]` and weight `weights[i-1]`. Generator: 0 to 5 items, values 1 to 30, weights 1 to 20, capacity 0 to 40.

**Result:** `{ "value": v, "taken": [...] }`. `taken[i]` is the amount of item i taken, in weight units, in input order (an integer from 0 to its weight). `value` is the total value, rounded to 2 decimals.

**Conventions:**
- Sort items by value per unit, highest first. Compare two items by cross-multiplying (`v_a * w_b` against `v_b * w_a`), not by division. Ties: lower item number first.
- `room` starts at `capacity`. For each item in that order: if `w <= room`, take all of it and subtract `w` from `room`. Else if `room > 0`, take `room` units and set `room` to 0. Else take 0.
- The value is the sum of `v_i * taken_i / w_i` over all items, added in input order (item 1 first) in floating point, then rounded to 2 decimals.

**Worked example:** values `60 100 120`, weights `10 20 30`, capacity 50. Ratios are 6, 5, 4. Take item 1 (10 units, room 40), item 2 (20 units, room 20), then item 3 takes 20 of its 30 units. Taken `[10, 20, 20]`. Value: 60 + 100 + 120 × 20 / 30 = 60 + 100 + 80 = 240. Result: `{"value":240,"taken":[10,20,20]}`.

---

## job-sequencing

**Input:** `deadlines` (numbers, integers 1 to 8) and `profits` (numbers, integers 0 to 200, same length), at most 8 jobs. Job i (named `J<i>`, 1-based) has deadline `deadlines[i-1]` and profit `profits[i-1]`. Generator: 0 to 6 jobs, deadlines 1 to 5, profits 0 to 20.

**Result:** `{ "schedule": [...], "profit": p }`. `schedule` has length D, where D is the largest deadline (0 when there are no jobs). Entry t-1 is the name of the job in slot t (for example `"J3"`), or `null` if slot t is empty. `profit` is the sum of the profits of the scheduled jobs.

**Conventions:**
- Sort jobs by profit, highest first. Ties: lower job number first.
- For each job with deadline d, try slots t = d, d-1, ..., 1. The first empty slot wins. If none is empty, skip the job.
- Each job takes exactly one slot. A job with profit 0 is still placed if a slot is free.

**Worked example:** deadlines `2 1 2 1 3`, profits `100 19 27 25 15`. D = 3. Sorted: J1 (100), J3 (27), J4 (25), J2 (19), J5 (15). J1 goes to slot 2. J3 finds slot 2 taken and takes slot 1. J4 (deadline 1) finds slot 1 taken and is skipped. J2 is skipped the same way. J5 goes to slot 3. Result: `{"schedule":["J3","J1","J5"],"profit":142}`.

---

## merge-intervals

**Input:** `starts` and `ends` (numbers, integers 0 to 30, same length, at most 8 intervals). Interval i is `[starts[i-1], ends[i-1]]`. An end before its start fails the run. An end equal to its start is allowed. Generator: 0 to 6 intervals, start 0 to 14, end = start + 0 to 5.

**Result:** an array of `[s, e]` pairs, in increasing order of `s`. Each pair is a merged block, and no two blocks overlap or touch.

**Conventions:**
- Sort intervals by start ascending. Ties: by end ascending.
- Walk the sorted list keeping the last block. If the list is empty or `s` is greater than the last block's end, append `[s, e]`. Otherwise set the last block's end to `max(last end, e)`.
- Touching counts as overlapping: `s` equal to the last end is merged.

**Worked example:** starts `8 1 15 2`, ends `10 3 18 6`. Sorted: [1,3], [2,6], [8,10], [15,18]. [2,6] overlaps [1,3], so the block becomes [1,6]. [8,10] starts after 6, so it is a new block, and [15,18] is another. Result: `[[1,6],[8,10],[15,18]]`.

---

## min-platforms

**Input:** `starts` and `ends` (numbers, integers 0 to 30, same length, at most 8 meetings). Meeting i (1-based) runs from `starts[i-1]` to `ends[i-1]`. Each end must be greater than its start, otherwise the run fails. Generator: 0 to 6 meetings, start 0 to 12, end = start + 1 to 6.

**Result:** an integer, the number of rooms needed.

**Conventions:**
- Sort meetings by start ascending. Ties: by end ascending, then by number ascending.
- Keep a list `rooms` where each entry is the end time of that room's last meeting. For each meeting `[s, e]` in sorted order: find the lowest-numbered room whose end is at most `s` (a room that ends exactly when the meeting starts is free). Put the meeting there and set that room's end to `e`. If there is no such room, add a new room with end `e`.
- The result is the length of `rooms` when all meetings are placed.

**Worked example:** starts `0 5 15 5`, ends `30 10 20 8`. Sorted: [0,30], [5,8], [5,10], [15,20]. Room 1 (end 30) takes [0,30]. [5,8] finds no free room, so room 2 opens (end 8). [5,10] finds room 1 busy (30) and room 2 busy (8), so room 3 opens (end 10). [15,20] finds room 2 free (8 is at most 15). Result: `3`.

---

## huffman

**Input:** `text` (text, at most 12 characters). Each character is one symbol. Case matters: `A` and `a` are different symbols. Generator: 0 to 8 characters, each one of `A B C D E`.

**Result:** `{ "bits": b, "codes": { ... } }`. `bits` is the sum over every character of the text of its code length. `codes` maps each distinct character to its code, a string of `0` and `1`. For an empty text the result is `{"bits":0,"codes":{}}`.

**Conventions:**
- Count each character. Leaves are numbered by order of first appearance: the first distinct character gets sequence number 0, the next 1, and so on, up to k-1 for k distinct characters.
- Queue key is (weight ascending, sequence ascending). Each merge takes the two smallest keys. The first one taken (the smaller key) becomes the left child with edge `0`. The second becomes the right child with edge `1`.
- The new node has weight = sum of the two weights and sequence number = the next integer, starting at k and increasing by 1 for each merge. It goes back into the queue.
- When one tree is left, the code of a leaf is the string of edge labels on the path from the root to that leaf, root edge first.
- If only one distinct character exists, its code is `"0"`.

**Worked example:** text `ABRACADABRA`. Counts: A 5, B 2, R 2, C 1, D 1 (sequence numbers 0 to 4 in that order). Merge 1: C (1,3) and D (1,4) give node 5 of weight 2. Merge 2: B (2,1) and R (2,2) give node 6 of weight 4. Merge 3: node 5 (2,5) and node 6 (4,6) give node 7 of weight 6. Merge 4: A (5,0) and node 7 (6,7) give the root of weight 11. Codes: A `0`, C `100`, D `101`, B `110`, R `111`. Bits = 5*1 + 1*3 + 1*3 + 2*3 + 2*3 = 23. Result: `{"bits":23,"codes":{"A":"0","B":"110","C":"100","D":"101","R":"111"}}`.

Second worked example: text `ABCD` (all counts 1). Merges give node 4 = (A,B), node 5 = (C,D), root = (node 4, node 5). Codes A `00`, B `01`, C `10`, D `11`. Bits 8.

---

## sudoku

**Input:** `puzzle` (text, at most 81 characters). Spaces are removed first. After that the length must be 16 (4 × 4 board) or 81 (9 × 9 board). Each character is a digit from 1 to N (N = 4 or 9), or `.` or `0` for an empty cell. Any other character fails the run. Generator: 16-character 4 × 4 puzzles; each cell is empty with probability 0.65, otherwise a random digit 1 to 4.

**Result:** `{ "status": s, "grid": g }`. `status` is one of `"solved"`, `"no solution"` or `"node limit reached"`. `grid` is an N × N array of integers (rows top to bottom) when solved, otherwise `null`.

**Conventions:**
- Box size is 2 × 2 for a 4 × 4 board and 3 × 3 for a 9 × 9 board.
- First check the givens. If any given digit repeats in its row, column or box, the status is `"no solution"` and the grid is `null`. Each given is checked against all other givens.
- Solve: find the first empty cell in reading order (row by row). If there is none, the board is solved. Otherwise try digits 1 to N in ascending order. A digit is allowed if it does not appear in the cell's row, column or box. Write it, solve the rest, and if that fails erase the digit and try the next one.
- Each digit tried is one try, whether or not it is allowed. The 50001st try is refused: the status becomes `"node limit reached"` and the grid is `null`.
- The top-level call is the call for the first empty cell of the starting board. If every digit at that cell has been tried and none led to a full solution, the status is `"no solution"`. A dead end deeper in the search only makes the search step back to the previous cell.

**Worked example:** puzzle `1.3..4.22.4..3.1`. Its only solution is the grid `[[1,2,3,4],[3,4,1,2],[2,1,4,3],[4,3,2,1]]`. Result: `{"status":"solved","grid":[[1,2,3,4],[3,4,1,2],[2,1,4,3],[4,3,2,1]]}`.

---

## subsets

**Input:** `items` (text, at most 5 characters). Each character is one item. A repeated character is a separate item, so duplicates can produce repeated subsets. Generator: 0 to 3 characters from `W X Y Z`.

**Result:** an array of subsets. Each subset is an array of the item characters, in input order. The list is in the order the search produces it.

**Conventions:**
- Decide the items in order, from the first. For each item, first recurse with it left out, then recurse with it put in.
- When all items are decided, record the current chosen list. Records come in the order the leaves are reached (left before right).
- The empty text gives `[[]]`.

**Worked example:** items `ABC`. Result: `[[],["C"],["B"],["B","C"],["A"],["A","C"],["A","B"],["A","B","C"]]`.

---

## permutations

**Input:** `items` (text, at most 4 characters). Each character is a separate item. Duplicates produce repeated orderings. Generator: 0 to 3 characters from `A B C`.

**Result:** an array of orderings. Each ordering is an array of item characters, using every item exactly once.

**Conventions:**
- Fill positions from left to right. At each position try the still-unused items in input order (by position index). For each, place it, then fill the rest.
- Records come in the order the leaves are reached. This is lexicographic order of the item positions.
- Items are identified by their position, so `AA` gives two orderings, both `["A","A"]`.
- The empty text gives `[[]]`.

**Worked example:** items `ABC`. Result: `[["A","B","C"],["A","C","B"],["B","A","C"],["B","C","A"],["C","A","B"],["C","B","A"]]`.

---

## combination-sum

**Input:** `candidates` (numbers, at most 6 integers from 1 to 20, all different; a repeat fails the run) and `target` (int, 0 to 40). Generator: 1 to 4 distinct candidates from 1 to 9, target 0 to 12.

**Result:** an array of combinations. Each combination is an array of candidate values in non-decreasing order whose sum is `target`. An empty array means no combination exists. For target 0 the result is `[[]]`.

**Conventions:**
- Sort the candidates ascending. Then search: `combine(start, path, need)`.
- If `need` is 0, record `path` and return.
- Otherwise for `i` from `start` to the last candidate: if `candidate[i] > need`, stop the loop (every later candidate is larger too). Otherwise recurse with `combine(i, path + candidate[i], need - candidate[i])`. The recursion starts at `i`, not `i + 1`, so a candidate may be reused.
- Records come in search order, smaller first candidates first.

**Worked example:** candidates `2 3 5`, target 8. Sorted: 2, 3, 5. Starting with 2, the search tries 2,2,2,2 (records [2,2,2,2]), then 2,3,3 (records [2,3,3]), then 2,5, which leaves 1 and cannot finish. Starting with 3, it tries 3,5 (records [3,5]). Starting with 5, it leaves 3 and cannot finish. Result: `[[2,2,2,2],[2,3,3],[3,5]]`.

---

## tower-of-hanoi

**Input:** `disks` (int, 0 to 6).

**Result:** an array of moves `[disk, from, to]`. `disk` is the disk number (1 is the smallest). `from` and `to` are pegs `"A"`, `"B"` or `"C"`. Disks start on A in order, largest at the bottom. The goal is peg C, with B as the helper. The result has 2^n − 1 moves (empty for 0 disks).

**Conventions:**
- `hanoi(n, from, to, via)`: if n is 0 return. Otherwise `hanoi(n-1, from, via, to)`, then move disk n from `from` to `to`, then `hanoi(n-1, via, to, from)`.
- The top call is `hanoi(n, "A", "C", "B")`.
- Moves are listed in the order they happen.

**Worked example:** disks 2. Result: `[[1,"A","B"],[2,"A","C"],[1,"B","C"]]`.

---

## closest-pair

**Input:** `xs` and `ys` (numbers, integers from -20 to 20, same length, at most 8 points). Point i (named `P<i>`, 1-based) is `(xs[i-1], ys[i-1])`. Generator: 0 to 7 points, coordinates -10 to 10.

**Result:** `null` if there are fewer than two points. Otherwise `{ "distance": d }`, where `d` is the smallest Euclidean distance between two points, rounded to 2 decimals. The distance is exact: the algorithm works with integer squared distances and takes the square root only at the end.

**Conventions:**
- Sort points by x ascending. Ties: by y ascending, then by point number.
- If there are at most 3 points, check every pair and keep the smallest squared distance.
- Otherwise let `mid = floor(n / 2)` in the sorted list and `midX` be the x of the point at `mid`. Solve the left half (indices before `mid`) and the right half (`mid` onward).
- Strip: the points whose squared horizontal distance to `midX` is less than the best squared distance so far. Sort the strip by y ascending, then x ascending, then point number.
- For each strip point i, compare it with each later strip point j while `(y_j - y_i)^2` is less than the best squared distance. Ties in the answer do not change `distance`.

**Worked example:** xs `0 3 1 6 5 2`, ys `0 4 1 0 5 2`. The closest pairs are P1-P3 and P3-P6, both at squared distance 2. Result: `{"distance":1.41}` (sqrt(2) = 1.41421..., rounded).

---

## karatsuba

**Input:** `x` and `y` (int, each from 0 to 9999).

**Result:** the integer product `x * y`.

**Conventions:**
- Let `digits(v)` be the number of decimal digits of v, with 0 counted as 1.
- Base case: if `x < 10` and `y < 10`, return `x * y`.
- Otherwise let `m = floor(max(digits(x), digits(y)) / 2)` and `P = 10^m`. Split `x = a*P + b` and `y = c*P + d`, where `a = floor(x / P)`, `b = x mod P`, `c = floor(y / P)`, `d = y mod P`.
- `z2 = K(a, c)`, `z0 = K(b, d)`, `z1 = K(a + b, c + d) - z2 - z0`.
- Return `z2 * 10^(2m) + z1 * P + z0`.
- Every recursive call uses the same rules. The order of calls is `z2`, then `z0`, then the middle term.

**Worked example:** x 1234, y 5678. m = 2, P = 100, a = 12, b = 34, c = 56, d = 78. z2 = K(12, 56) = 672, z0 = K(34, 78) = 2652, middle = K(46, 134) − 672 − 2652 = 6164 − 3324 = 2840. The two-digit products are shown as plain products; the same rules applied to them give the same values (672, 2652 and 6164). Result: 672 × 10000 + 2840 × 100 + 2652 = 7006652. Result: `7006652`.

---

## fast-power

**Input:** `base` (int, 0 to 9) and `exp` (int, 0 to 15).

**Result:** the integer `base^exp`, computed exactly.

**Conventions:**
- `0^0` is 1.
- Set `r = 1`, `b = base`, `e = exp`. While `e > 0`: if `e` is odd (lowest bit 1), set `r = r * b`. Then set `b = b * b` and `e = floor(e / 2)`.
- Table rows: the first row is the state before any step (named `Start`), showing `[e, e mod 2, r, b]`. Each step adds one row, named `Step k`, showing the state after the step, in the same format. Rows are shown for the state after each step, not before.

**Worked example:** base 3, exp 13. Start row `[13,1,1,3]`. Step 1 (bit 1): r = 3, b = 9, e = 6, row `[6,0,3,9]`. Step 2 (bit 0): b = 81, e = 3, row `[3,1,3,81]`. Step 3 (bit 1): r = 243, b = 6561, e = 1, row `[1,1,243,6561]`. Step 4 (bit 1): r = 1594323, b = 43046721, e = 0. Result: `1594323`.

---

## maze-backtracking

**Input:** `maze` (text, at most 19 characters). Rows are separated by `/`. The maze is at most 4 rows and 4 columns, all rows of equal length. Characters: `#` wall, `.` open, `S` start, `G` goal. There must be exactly one `S` and exactly one `G`. Generator: a 2 to 4 wide, 1 to 4 high maze, each cell a wall with probability 0.3, plus one `S` and one `G` in different cells.

**Result:** an array of `[row, col]` pairs, 0-based, from S to G including both ends, or `null` if there is no path.

**Conventions:**
- Start at S. At each cell, try the four directions in the order up (row − 1), right (col + 1), down (row + 1), left (col − 1).
- A neighbour can be entered if it is inside the maze, not a wall (`#`), and not already on the current path. `G` is an open cell and can be entered.
- Depth first. When a cell has no successful direction, remove it from the path (backtrack) and return.
- The first path that reaches G, in this search order, is the result. A path is never revisited on the same branch.

**Worked example:** maze `S.#./.##./...#/##.G`. From S, up and left leave the grid, right leads to a dead end, so the search goes down. The path goes down to row 2, right to column 2, down to row 3, and right to G. Result: `[[0,0],[1,0],[2,0],[2,1],[2,2],[3,2],[3,3]]`.

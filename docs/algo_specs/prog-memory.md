# Algorithm specs: prog-memory

Group `prog-memory`, built in `site/algos/prog-memory.js`. Each section gives the input the Lab passes to the algorithm, the exact result shape, and every convention a second implementer needs. Results are JSON values. `null` means "no answer".

## General conventions

- Names are ASCII. "Sorted" means ascending order of the character codes (plain string comparison), which is alphabetical for the letters used here.
- Where a text input is split into tokens, the split rule is given in that section.
- Duplicates in an input list are handled as stated in that section; nothing is silently reordered except where a section says so.
- Rounding to 2 decimal places means `Math.round(x * 100) / 100`.

---

## base-conversion

**Input:**
- `n`: integer, 0 to 1000000. The number to write.
- `base`: integer, 2 to 16.
- `gen` gives `n` in 0 to 4999 and `base` in 2 to 16 (`base = 2 + k` for a random integer k from 0 to 14).

**Result:** a string of digits. Digit values 0 to 9 are written `0`-`9`; values 10 to 15 are written `A`-`F` (uppercase). There are no leading zeros, except that `n = 0` gives `"0"`.

**Conventions:**
- Repeated division. Start with `v = n`. Do this at least once, and repeat while `v > 0`:
  - `q = floor(v / base)` and `r = v mod base` (both for non-negative integers).
  - The digit for `r` is the next digit; digits are collected in the order they are found (rightmost digit first).
  - Set `v = q`.
- The result is the collected digits read in reverse order.

**Worked example:** `n = 45`, `base = 2`.
- 45 / 2 = 22 remainder 1
- 22 / 2 = 11 remainder 0
- 11 / 2 = 5 remainder 1
- 5 / 2 = 2 remainder 1
- 2 / 2 = 1 remainder 0
- 1 / 2 = 0 remainder 1

Collected digits are `1 0 1 1 0 1`, which read in reverse give the result `"101101"`.

---

## twos-complement

**Input:**
- `value`: integer, -128 to 127.
- `add`: integer, -128 to 127.
- `gen` draws both as integers from -128 to 127, uniformly.

**Result:** an object with four keys:
- `pattern`: a string of 8 characters, each `0` or `1`, most significant bit first. It is the 8-bit pattern of `value` (see the convention below).
- `unsigned`: integer 0 to 255. The value of `pattern` read as an unsigned number.
- `sum`: integer -128 to 127. The signed 8-bit reading of the sum `value + add` (see below).
- `overflow`: boolean. `true` if `value + add` is outside -128 to 127, otherwise `false`.

**Conventions:**
- Work modulo 256. `wrap(x) = ((x mod 256) + 256) mod 256`, so `wrap` always gives 0 to 255.
- `u = wrap(value)`. `pattern` is `u` written in 8 binary digits, most significant first. This is the two's complement pattern: a negative `value` is stored as `256 + value`, which equals flipping every bit of `|value|` and adding 1.
- `unsigned = u`.
- The signed reading of a number `x` in 0 to 255 is `x - 256` if `x >= 128`, otherwise `x`.
- Sum: `a = bits of u`, `b = bits of wrap(add)`, both 8 bits, most significant first. Walk from the rightmost bit (index 7) to the leftmost (index 0). At each position add the two bits and the carry-in (carry-in starts at 0). The sum bit is the total mod 2, and the carry-out is the total div 2. The carry-out of the leftmost position is dropped.
- `sum` is the signed reading of the 8 sum bits, which equals the signed reading of `wrap(value + add)`.
- `overflow` compares the true integer sum `value + add` with -128 and 127; it is not computed from the bits.

**Worked example:** `value = -5`, `add = 1`.
- `wrap(-5) = 251`, pattern `11111011`, `unsigned = 251`.
- Add: `11111011 + 00000001 = 11111100` (wrapping the top carry), which is 252, so `sum = 252 - 256 = -4`.
- True sum is -4, which is inside -128 to 127, so `overflow = false`.

Result: `{ "pattern": "11111011", "unsigned": 251, "sum": -4, "overflow": false }`.

---

## float-ieee754

**Input:**
- `x`: an array of exactly one number, from -1000000 to 1000000 (a finite number, not `NaN`). Tests and `gen` pass it as `[v]`, for example `x = [-6.5]`.
- `gen` draws a value that is a multiple of 0.01 between -1000 and 1000. It is never `-0`.
- The algorithm works for non-zero values whose magnitude is at least 2^-126, which covers the inputs above. Subnormal numbers do not occur.

**Result:** an object with four keys:
- `sign`: integer, 0 or 1.
- `exponent`: integer, 0 to 255. The biased exponent field.
- `fraction`: a string of 23 characters, each `0` or `1`.
- `hex`: a string of 8 uppercase hexadecimal digits: the 32-bit pattern `sign | exponent | fraction` read as one number, written with leading zeros.

**Conventions:**
- `sign = 1` if `x < 0`, otherwise `0`. So `-0` has sign 0.
- If `x = 0`: `sign = 0`, `exponent = 0` and `fraction` is 23 zeros.
- Otherwise let `m0 = |x|`. Find the integer `e` with `1 <= m0 / 2^e < 2`. Let `m = m0 / 2^e`.
- `exponent = e + 127`, which lies from 1 to 254 for the inputs above. Its 8 bits are the exponent field.
- Fraction: `f = m - 1`, so `0 <= f < 1`. Produce bits one at a time, from 1 to 23: `f = f * 2`; the bit is 1 if `f >= 1` (then subtract 1 from `f`), otherwise 0. Stop early if `f` becomes 0; the remaining bits are 0.
- Rounding: after the 23rd bit, `f` is the part of a unit in the last place that was not kept. Round to nearest, ties to even:
  - round up if `f > 0.5`, or if `f = 0.5` and the 23rd bit is 1;
  - otherwise round down (keep the bits).
- Rounding up adds 1 to the 23-bit fraction. If that makes it `2^23`, the fraction becomes 0 and `e` increases by 1, so `exponent` also increases by 1.
- `hex` comes from `sign` (1 bit), then `exponent` (8 bits), then `fraction` (23 bits).
- The result equals IEEE 754 binary32 with round-to-nearest, ties-to-even.

**Worked example 1:** `x = [-6.5]`.
- Sign is 1 (negative).
- 6.5 = 1.625 × 2^2, so `e = 2`. Biased exponent `2 + 127 = 129`, which is `10000001`.
- `m - 1 = 0.625`. Bits: 0.625 × 2 = 1.25, bit 1, keep 0.25; 0.25 × 2 = 0.5, bit 0, keep 0.5; 0.5 × 2 = 1.0, bit 1, keep 0. The rest is 0, so the remaining bits are 0. Fraction `10100000000000000000000`.
- Bits `1 10000001 10100000000000000000000` make `C0D00000`.

Result: `{ "sign": 1, "exponent": 129, "fraction": "10100000000000000000000", "hex": "C0D00000" }`.

**Worked example 2 (rounding):** `x = [0.1]`. Result `{ "sign": 0, "exponent": 123, "fraction": "10011001100110011001101", "hex": "3DCCCCCD" }`. The bits of 0.6 repeat `1001`. The first 23 fraction bits are `10011001100110011001100`, and the bits after them are worth 0.8 of a unit in the last place, which is more than half, so the result rounds up to `...101`.

---

## first-fit-alloc

**Input:**
- `size`: integer, 1 to 24. The number of units in the heap.
- `ops`: a string. Split it on whitespace into tokens; empty tokens are ignored. Each token is one of:
  - `NAME:n`: `NAME` is one uppercase letter A-Z, `n` is digits only and `n >= 1`. Allocate `n` units for `NAME`.
  - `-NAME`: free the block of `NAME`.
  - Anything else is not a step (for example `X!`, `A:0`). Skip it.
- `gen` draws `size` from 6 to 16, makes 3 to 7 steps, and uses the names A-H in order, each name allocated once. Allocation sizes are 1 to 5. A free step names a block that was allocated earlier.

**Result:** an object with three keys:
- `cells`: an array of `size` strings. `cells[i]` is the name of the block that owns unit `i`, or `"."` if unit `i` is free.
- `failed`: an array of names, in the order their allocation failed.
- `free`: an array of `[start, size]` pairs for the free blocks, in address order, after all steps.

**Conventions:**
- The heap starts as one free block `[0, size)`. The blocks are kept in address order and cover the whole heap with no gaps.
- Allocate `NAME:n`:
  - If `NAME` is already allocated, skip the step (no change, not recorded in `failed`).
  - Scan the blocks in address order and take the first free block whose size is at least `n` (first fit). If none, add `NAME` to `failed`.
  - The chosen block gives its first `n` units to `NAME`. If the block was bigger, the rest becomes a new free block directly after `NAME`'s block.
- Free `-NAME`:
  - If `NAME` is not allocated, skip the step.
  - Otherwise mark its block free. If the block after it is free, merge the two (sizes add). If the block before it is free, merge the two. The merged block starts where the earlier block started.
- The `failed` list records every failed allocation, including repeats of the same name.

**Worked example:** `size = 16`, `ops = "A:4 B:3 C:5 -B -A D:6"`.
- `A:4` takes units 0-3. Free block: 4-15.
- `B:3` takes units 4-6. Free block: 7-15.
- `C:5` takes units 7-11. Free block: 12-15.
- `-B` frees 4-6. Neighbours: 0-3 is taken, 7-11 is taken. No merge.
- `-A` frees 0-3. The next block (4-6) is free, so merge into 0-6 (size 7). The block after is C, so stop.
- `D:6` takes units 0-5, the first free block of size 7 or more. Units 6 stays free.

Result: `{ "cells": ["D","D","D","D","D","D",".","C","C","C","C","C",".",".",".","."], "failed": [], "free": [[6,1],[12,4]] }`.

---

## buddy-allocator

**Input:**
- `k`: integer, 1 to 5. The heap has `N = 2^k` units.
- `ops`: a string, with the same token rules as `first-fit-alloc`: `NAME:n` with `n >= 1` (digits only), `-NAME`, and anything else is skipped.
- `gen` draws `k` from 1 to 4 (so the random trees stay small; `k = 5` is valid input but is not generated), sizes from 1 to `2^k`, and uses the names A-H, each allocated once, with free steps that name earlier allocations.

**Result:** an object with three keys:
- `blocks`: an array of `[name, start, size]` for every taken block, in address order.
- `failed`: an array of names, in the order their allocation failed.
- `free`: an array of `[start, size]` for every free block, in address order.

**Conventions:**
- The tree: the root is the block `[0, N)`, free at the start. A block is either a leaf (free or taken) or split into two buddies. The left buddy of block `[s, s + z)` is `[s, s + z/2)` and the right buddy is `[s + z/2, s + z)`. Every block size is a power of two.
- Allocate `NAME:n`:
  - If `NAME` is already taken, skip the step.
  - `need` is the smallest power of two that is at least `n`.
  - Among the free leaves whose size is at least `need`, pick the one with the smallest size. If sizes tie, pick the one nearest the left (lower start address). If there is none, add `NAME` to `failed`.
  - While the chosen block is bigger than `need`: split it into its left and right buddies. The right buddy is a free leaf. Continue with the left buddy.
  - Mark the final block as taken by `NAME`.
- Free `-NAME`:
  - If `NAME` is not taken, skip the step.
  - Mark its leaf free. Then repeat: find the parent of the current block. If the parent exists and the buddy (the other child of the parent) is a free leaf, merge them: the parent becomes a free leaf and the children are dropped. Continue from the parent. Otherwise stop.
- Buddies are merged only as described; a free leaf whose buddy is split or taken stays as it is.

**Worked example:** `k = 4`, `ops = "A:3 B:3 C:5 -B -A D:4"`.
- `A:3`: need 4. Split 16 into 0-7 and 8-15, split 0-7 into 0-3 and 4-7. Block 0-3 takes A.
- `B:3`: need 4. Smallest free block of size at least 4 is 4-7. B takes it.
- `C:5`: need 8. Free block 8-15 takes C.
- `-B`: block 4-7 is free; its buddy 0-3 is taken. No merge.
- `-A`: block 0-3 is free; its buddy 4-7 is free, so merge into 0-7. The buddy of 0-7 is 8-15, taken. Stop.
- `D:4`: need 4. Free blocks: 0-7 (size 8) and none smaller. Split 0-7 into 0-3 and 4-7. Block 0-3 takes D.

Result: `{ "blocks": [["D", 0, 4], ["C", 8, 8]], "failed": [], "free": [[4, 4]] }`.

---

## mark-sweep

**Input:**
- `edges`: a list of `[u, v, w]` triples. Written text `A-B` means `u = "A"`, `v = "B"`, meaning "A refers to B". The direction is `u` to `v`. Any weight `w` is ignored. Names are letters, digits and underscores.
  - Duplicate pairs count once. Self-references (`A-A`) are allowed.
  - `gen` writes 2 to 6 names from A-F, and each of up to `n + 1` random pairs is kept with probability 0.7.
- `roots`: a string of names. Split it on commas and/or whitespace; empty pieces are ignored. Duplicate names are removed, keeping the first occurrence. These are the variables the program holds.
  - `gen` writes 0 to 2 names from the same set, joined with `", "`.

**Objects** are all names that appear in `edges` or `roots`, sorted.

**Result:** an object with two keys:
- `marked`: sorted list of the objects reachable from the roots.
- `freed`: sorted list of the objects not reachable from the roots.

**Conventions:**
- Mark phase, with an explicit stack. Push the roots so that the first root is on top of the stack (push the roots in reverse order).
- Repeat while the stack is not empty:
  - Pop an object `x`. If `x` is already marked, skip it.
  - Otherwise mark `x`, then push each object `x` refers to that is not yet marked, in reverse sorted order, so the smallest name is on top. Each distinct reference is considered once.
- Sweep phase: visit all objects in sorted order. An unmarked object is freed.
- Because the reachable set is fixed by the graph, the order of visiting does not change the result. The lists are returned sorted.

**Worked example:** `edges = A-B, B-C, C-A, D-E, F-G`, `roots = "A"`.
- Push A. Mark A; A refers to B, so push B. Mark B; B refers to C, so push C. Mark C; C refers to A, which is already marked, so no push.
- Reachable: A, B, C.
- Sweep in sorted order: A, B, C are marked. D, E, F, G are not, so they are freed.

Result: `{ "marked": ["A", "B", "C"], "freed": ["D", "E", "F", "G"] }`.

---

## ref-counting

**Input:**
- `edges`: a list of `[u, v, w]` triples, with the same meaning and rules as `mark-sweep`: `A-B` means A refers to B, the weight is ignored, and duplicate pairs count once.
  - `gen` uses names from `A` to `E` (2 to 5 names). Every ordered pair `(u, v)` of those names is considered, including a name paired with itself (`A-A`). Pairs are considered with `u` in alphabetical order, and for each `u`, `v` in alphabetical order. Each pair is kept with probability 0.25, and only the first 12 kept pairs are used.
- `roots`: a string. Split it on commas and/or whitespace. Each name listed is one variable that holds an object. Duplicates are kept: each entry is its own variable.
- `drop`: a string, split the same way. Each entry releases one variable holding that name, in order.

**Objects** are all names that appear in `edges`, `roots` or `drop`, sorted.

**Result:** an object with two keys:
- `freed`: the names in the order they were freed.
- `alive`: sorted list of the objects that were never freed.

**Conventions:**
- `count[x]` is the number of distinct edges `u -> x` plus the number of `roots` entries naming `x`. `hold[x]` is the number of `roots` entries naming `x`.
- Before the drops: queue every object whose count is 0, in sorted order. Then free the queue until it is empty.
- Free `x` (taken from the queue): record it as freed. For each distinct object `y` that `x` refers to, in sorted order, subtract 1 from `count[y]`. If `count[y]` becomes 0, add `y` to the back of the queue. The queue is processed first-in, first-out.
- Each `drop` entry `d` in order:
  - If `hold[d] = 0`, skip the entry.
  - Otherwise subtract 1 from `hold[d]` and from `count[d]`. If `count[d]` is now 0, queue `d` and empty the queue as above. Otherwise keep `d`.
- An object is freed at most once. An object in a cycle keeps a count above 0 and is never freed.

**Worked example:** `edges = A-B, B-A, C-D`, `roots = "A, C"`, `drop = "A, C"`.
- Counts: A has 2 (from B and from the variable A), B has 1 (from A), C has 1 (the variable C), D has 1 (from C). No object has count 0.
- Drop A: `hold[A]` becomes 0, `count[A]` becomes 1. Still referenced by B, keep it.
- Drop C: `count[C]` becomes 0. Queue C. Free C: D's count drops from 1 to 0, so queue D. Free D.
- Freed in order: C, D. Alive: A, B.

Result: `{ "freed": ["C", "D"], "alive": ["A", "B"] }`.

---

## call-stack-recursion

**Input:**
- `n`: integer, 0 to 10.
- `gen` gives `n` from 0 to 8.

**Result:** an object with two keys:
- `value`: integer. `n!`, computed by the recursive function below.
- `maxDepth`: integer. The largest number of frames on the call stack at the same time.

**Conventions:**
- The recursive function is `fact(k)`: if `k <= 1`, return 1 (the base case, with no further call). Otherwise compute `r = fact(k - 1)` and return `k * r`.
- Each call pushes one frame when it starts and removes it when it returns. `maxDepth` is the largest stack size reached.
- For `n >= 0`, `maxDepth = max(1, n)`: the call for `n` puts `n` frames on the stack (`fact(n)` down to `fact(1)`), and `fact(0)` uses one frame.

**Worked example:** `n = 4`. The calls are `fact(4)`, `fact(3)`, `fact(2)` and `fact(1)`, which is the base case. The stack reaches 4 frames. Then 1 is returned, and the frames multiply up: 2 × 1 = 2, 3 × 2 = 6, 4 × 6 = 24.

Result: `{ "value": 24, "maxDepth": 4 }`.

---

## vtable-dispatch

**Input:**
- `type`: one of `"Animal"`, `"Dog"`, `"Puppy"` (a choice).
- `method`: one of `"speak"`, `"move"`, `"eat"` (a choice).
- `gen` picks each uniformly.

The class hierarchy is fixed:
- `Animal` has no base class and defines `speak`, `move` and `eat`.
- `Dog` extends `Animal` and defines `speak` and `move`.
- `Puppy` extends `Dog` and defines `speak`.

The slot numbers are `speak` = 0, `move` = 1, `eat` = 2, for every class.

**Result:** an object with two keys:
- `implementation`: a string, `"Class.method"`, naming the function in the slot that the object's class uses for `method`.
- `slot`: integer, 0 to 2. The slot number of `method`.

**Conventions:**
- Each class has a vtable with three entries (one per slot). `Animal`'s vtable starts empty. A derived class's vtable starts as a copy of its base class's vtable. Then, for each method the class defines, the entry in that method's slot is replaced with `"Class.method"`.
- The resulting vtables are:
  - `Animal`: `[Animal.speak, Animal.move, Animal.eat]`
  - `Dog`: `[Dog.speak, Dog.move, Animal.eat]`
  - `Puppy`: `[Puppy.speak, Dog.move, Animal.eat]`
- A call `method` on an object of class `type` reads the vtable of `type`, then the entry at `slot(method)`. That entry is the result.

**Worked example:** `type = "Puppy"`, `method = "move"`. The slot of `move` is 1. Puppy's vtable entry at slot 1 is `Dog.move`, because Puppy does not define `move` and inherits Dog's entry.

Result: `{ "implementation": "Dog.move", "slot": 1 }`.

---

## c3-linearization

**Input:**
- `classes`: a string of entries separated by `;`. Each entry has the form `Name: Base1, Base2`, with the bases in the order written. An entry may have no bases (`Name:` or `Name`). Names and bases are trimmed of surrounding spaces. A name must not be empty and must not contain `:`, `;` or `,`.
  - If a name is declared more than once, the last declaration is used.
  - An entry whose name is empty (for example `: A`) is ignored, as if it were not written.
  - A base that is never declared is a class with no bases. The target is handled the same way: if it is never declared, the result is `[target]`.
  - Names are compared exactly, so `a` and `A` are different classes.
  - `gen` writes classes `A` to `G`. Class `i` gets up to 2 bases chosen from the earlier classes, without repeats, and the last class is the target. So the input is never cyclic, but the merge can still fail.
- `target`: a class name, trimmed. An empty target gives `null`.

**Result:** an array of class names, `L(target)`, starting with the target. Or `null` if there is no consistent order, including when the hierarchy has a cycle.

**Conventions:**
- `L(c) = [c]` if `c` has no bases.
- Otherwise `L(c) = [c]` followed by `merge(L(B1), ..., L(Bn), [B1, ..., Bn])`, where `B1 ... Bn` are the bases of `c` in the order written. `L` of each base is computed first.
- `merge` works on a list of lists (copies). The lists are, in this order, `L(B1)`, ..., `L(Bn)`, and `[B1, ..., Bn]`. Repeat while some list is non-empty:
  - Scan the lists in order. For each non-empty list, its head `h` is good if `h` does not appear in the tail of any list (the tail is every element after the first). Use the first good head found in the scan.
  - If no head is good, the merge fails: the answer for `c` is `null`.
  - Otherwise append the good head to the result, and remove it from the front of every list where it is the head.
- If any base of `c` has no order (`L(B)` is `null`), then `L(c)` is `null` too, and so is the result above it.
- A class that depends on itself (directly or through its bases) gives `null`.

**Worked example:** `classes = "A: ; B: A; C: A; D: B, C"`, `target = "D"`.
- `L(A) = [A]`.
- `L(B) = [B] + merge([A], [A]) = [B, A]`. `L(C) = [C, A]`.
- `L(D) = [D] + merge([B, A], [C, A], [B, C])`.
  - Scan: the head of the first list is `B`. `B` is in no tail, so take it. Lists become `[A]`, `[C, A]`, `[C]`.
  - Scan: the head of the first list is `A`, which is in the tail of `[C, A]`, so reject it. The next head is `C`, which is in no tail, so take it. Lists become `[A]`, `[A]`, `[]`.
  - Take `A`. All lists are empty.

Result: `["D", "B", "C", "A"]`.

---

## race-interleaving

**Input:**
- `schedule`: a string. Split it on whitespace. The schedule is valid when it has exactly 6 tokens, each token is `A` or `B`, and there are exactly three `A` tokens (and therefore three `B` tokens).
- `gen` gives a random arrangement of the letters `A A A B B B`, produced by a Fisher-Yates shuffle of the six letters using the seeded generator.

Each thread's steps happen in this order: its first token is its read, its second token is its add, its third token is its write.

**Result:**
- If the schedule is invalid: `null`.
- Otherwise an object with two keys:
  - `counter`: integer. The final value of the shared variable `x`.
  - `outcome`: the string `"correct"` if `counter` is 2, otherwise `"lost update"`.

**Conventions:**
- `x` starts at 0. Each thread has a private register that starts empty.
- Read: `reg := x` (the register takes the current value of `x`).
- Add: `reg := reg + 1`.
- Write: `x := reg` (the value in the register replaces `x`, whatever it was).
- Run the tokens one at a time, left to right.

**Worked example:** `schedule = "A B A B A B"`.
- A reads 0 into its register.
- B reads 0 into its register (A has not written yet).
- A adds: its register is 1.
- B adds: its register is 1.
- A writes 1 to `x`.
- B writes 1 to `x`, which overwrites A's update.

Result: `{ "counter": 1, "outcome": "lost update" }`.

---

## mutex-schedule

**Input:**
- `arrival`: an array of integers, 0 to 20, up to 6 items. `arrival[i]` is the time thread `T(i+1)` asks for the lock.
- `hold`: an array of integers, 1 to 10, up to 6 items. `hold[i]` is how long thread `T(i+1)` keeps the lock once it has it.
- The two arrays must have the same length. If they do not, the result is `null`.
- `gen` gives 1 to 5 threads, arrival times from 0 to 12, and hold times from 1 to 6.

**Result:**
- If the lengths differ: `null`.
- Otherwise an object with three keys:
  - `order`: array of thread names, such as `"T1"`, in the order the threads got the lock.
  - `waits`: array of integers. `waits[i]` is the time thread `T(i+1)` got the lock minus its arrival time.
  - `avgWait`: the mean of `waits`, rounded to 2 decimal places. `0` when there are no threads.

**Conventions:**
- Threads are named `T1`, `T2`, and so on, by their position in the arrays.
- The lock is a mutex with a first-in, first-out queue. Events are processed in order of time. At the same time, a release comes before an arrival, and ties between the same kind are broken by the lower thread number.
- Arrival of thread `i` at time `t`: if no thread holds the lock, thread `i` takes it at time `t`. Otherwise thread `i` joins the back of the queue.
- Release by the holder at time `t`: the lock is free. If the queue is not empty, the thread at its front takes the lock at time `t`. If the queue is empty, the lock stays free.
- A thread that takes the lock at time `t` releases it at time `t + hold`.
- Waits are measured from arrival to the time the lock was taken, so a thread that gets the lock at once waits 0.

**Worked example:** `arrival = [0, 1, 1, 4]`, `hold = [3, 2, 2, 1]`.
- T1 arrives at 0 and takes the lock. It is released at 3.
- T2 arrives at 1 and joins the queue. At 3 it takes the lock, after waiting 2. It is released at 5.
- T3 arrives at 1 and joins the queue behind T2. At 5 it takes the lock, after waiting 4. It is released at 7.
- T4 arrives at 4 and joins the queue. At 7 it takes the lock, after waiting 3. It is released at 8.

Result: `{ "order": ["T1", "T2", "T3", "T4"], "waits": [0, 2, 4, 3], "avgWait": 2.25 }`.

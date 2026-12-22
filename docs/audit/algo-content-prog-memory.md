# Algorithm content review: prog-memory

Reviewer: content editor pass over the learner-facing text. Edited files: `site/algos/prog-memory.js` (text only) and `docs/algo_specs/prog-memory.md` (prose only). No logic, results, tests, `gen` or input keys were changed. Scratch files are in `/tmp/algo-content-prog-math`.

## Gate

- `python3 tools/verify_algos.py --files prog-memory.js`: algorithms=12, frames=5551, tests=54, random-runs=360, **PASS (node half)**, reference comparisons 457, **PASS**.
- Frame count is unchanged from before the edit.

## Counts

| Kind | Count |
|---|---|
| Factual fixes (accuracy, overclaim, complexity, note contradicting the code) | 13 |
| Clarity fixes (terms defined, notes made precise, wording) | 22 |
| Frame line-index fixes (note lit the wrong pseudocode line) | 3 |
| Lab simplifications made visible | 2 |
| Spec ambiguities resolved | 3 |

## Factual fixes

1. **first-fit-alloc summary.** "This is the basic idea behind malloc and free in C" stated too strongly. Now: simple allocators like this are the basic idea; real C libraries use more elaborate versions.
2. **first-fit-alloc complexity, Free.** Was "O(1) merge with neighbours", which describes a boundary-tag allocator. The lab keeps a plain list and scans it. Now says so: O(1) with boundary tags, but this lab scans, O(number of blocks).
3. **buddy-allocator summary.** "Operating-system kernels use this scheme because merging is quick" was a loose claim. Now: many kernels use it for page memory, because a block's buddy is easy to find from its address.
4. **float-ieee754 summary.** The formula holds only for normal numbers. Added that the lab covers zero and normal numbers, skips infinities, NaN and subnormal numbers, and that rounding ties go to the even last bit. (The scope part is also a simplification made visible.)
5. **mark-sweep summary.** "The program usually pauses" changed to "a simple collector like this usually stops the program while it runs", a hedged description of a stop-the-world collector.
6. **mark-sweep frames 2 to 4 (note text).** The notes said "so push those" for every reference, including objects already marked. The code pushes only unmarked references. Notes now say which references are pushed, and that marked ones are not.
7. **ref-counting summary.** "Nothing can reach the object" is wrong: the count tracks references, not reachability. Now: no reference points to the object.
8. **ref-counting summary, frees.** "Frees happen early and without a long pause" replaced by a precise statement: each object is freed as soon as its count reaches 0, with no separate sweep.
9. **ref-counting complexity, Pause time.** "none" was an overclaim, since freeing a long chain can happen all at once. Now says so.
10. **vtable-dispatch complexity, Trade-off.** "which the CPU cannot always predict" changed to "which the processor may fail to predict" (hedged).
11. **c3-linearization complexity.** O(n^2 x k) was stated without a basis. Now: "about O(n^2 x k) to merge an order of n classes with k bases, using the lab's simple scans".
12. **mutex-schedule summary.** "no thread is skipped" was inaccurate wording. FIFO means no waiting thread overtakes another.
13. **mutex-schedule complexity, Time.** The O(n log n) claim is flagged by the writer as overstated. This lab re-sorts its event list at every step, so it is O(n^2 log n) over the whole run. The text now gives the textbook bound (O(n log n) with a priority queue of events) and states the lab's slower method.

## Simplifications made visible

- **race-interleaving summary.** The lab uses three steps per thread; real programs race on machine instructions.
- **vtable-dispatch summary.** The lab uses single inheritance and three fixed slots; real compilers add more, such as multiple inheritance.

## Frame line-index fixes

- **mutex-schedule, arrival on a free lock.** Was line 4 (the holder keeps the lock). The note describes the arrival rule, so now line 2.
- **race-interleaving, "Thread A runs three steps" and "Thread B runs the same three steps".** Were line 1 (read). These notes explain the schedule, which is line 4 ("run the schedule one step at a time"). Now line 4.

## Clarity fixes

- **c3-linearization code, line 0.** `L(C) = C` used the same letter as a class name in the example. Now `L(c) = c`.
- **c3-linearization summary.** "a merge of its bases order lists and the list of its bases" was unclear. Now: the merge of the orders of its bases with the list of its bases. Also defines head (first item) and tail (everything after it).
- **c3-linearization frame, merge.** The `A | A` notation is now explained as lists shown head first, separated by bars.
- **twos-complement frames.** "Bit 0 from the right" now says "bit 0 is the rightmost". Added in the two frames that use it.
- **twos-complement code line 1 and frame 2.** "its size" replaced by "its magnitude (size without the sign)".
- **float-ieee754 summary/complexity, and frame 4.** "Exponent bias 127" now says the stored exponent is the real exponent plus 127, and the bias is explained where first used.
- **first-fit-alloc frames 2 and 2b, and frame 13.** "The free block at 0" changed to "the free block that starts at unit 0", and first fit is defined in the note. "1 units" fixed to "1 unit stays free".
- **buddy-allocator frame 1.** Added the `start:size` notation (so `0:16` means the block at unit 0 with 16 units), used in later frames.
- **buddy-allocator frame 2.** "Round up to the power of two 4" changed to "Round up to 4, the smallest power of two that fits."
- **mark-sweep summary.** Defines "reachable" (can be reached by following references from a root).
- **mark-sweep frame 9.** "nothing reaches it" changed to "no root leads to it", so the term is not confused with a single reference.
- **ref-counting frame, free.** "Its references go away" changed to "It lets go of each object it refers to."
- **ref-counting done frame.** Adds why an alive object is not freed: something alive still refers to it, so its count never reaches 0.
- **call-stack-recursion frame 10.** "fact(1) returned 1, so 2 x 1 = 2" changed to say fact(2) computes 2 x 1.
- **float-ieee754 frame 4.** Defines the bias before using the word in the note (see above).
- **vtable-dispatch frame 11.** "which is row 2" replaced by a description of the hidden pointer and the Puppy row (row numbers do not mean anything to a learner).
- **race-interleaving frame 0 and frame 1.** Defines "register" (a small private storage slot), and the schedule frame now says the other thread can run in between, so the schedule decides the order.

## Spec ambiguities resolved (`docs/algo_specs/prog-memory.md`)

1. **c3-linearization.** Entries with an empty name are ignored, names are compared exactly, and an undeclared target gives `[target]`. (Audit point 1.)
2. **ref-counting `gen`.** The generator considers every ordered pair (u, v), including `A-A`, in order of u then v. (Audit point 2.)
3. **buddy-allocator `gen`.** `k` is drawn from 1 to 4 on purpose, to keep random trees small; `k = 5` is valid input but not generated. (Audit point 3.)

## Checked and left unchanged

IEEE 754 layout (1/8/23), bias 127, round-to-nearest-even and the worked 0.1 rounding; two's complement range (-128 to 127) and overflow; first fit and buddy fragmentation; mark-and-sweep versus reference counting (cycles); Euclid's O(log min(a, b)) and the pseudocode of every algorithm; pseudocode line indices for all other frames.

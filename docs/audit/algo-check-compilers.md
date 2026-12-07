# Algorithm check: group "compilers"

Date: 2026-12-07. Validator: independent reference at `tools/algo_ref/compilers.py`, written from `docs/algo_specs/compilers.md` (and `docs/algo_catalogue.json`, compilers entries only). The writer's `site/algos/compilers.js` and its tests were not opened. `tools/algo_ref/examples.py` was read as the file template only.

## Gate output

Command: `python3 tools/verify_algos.py --files compilers.js` (exit code 0)

```
algorithms=9 files=1 frames=3514 tests=45 random-runs=270
PASS (node half)
reference comparisons: 351
PASS
```

- Algorithms covered: 9 of 9 in the group (`maximal-munch-lexer`, `nfa-to-dfa`, `dfa-minimization`, `recursive-descent`, `ll1-first-follow`, `lr0-items`, `three-address-code`, `liveness-analysis`, `regex-backtracking-blowup`). Each is a `REF`, because every spec section defines a single exact answer, so no `CHECK` was needed.
- Comparisons: 351 in total. The node half reports 270 random-input runs and 45 tests. The tool does not break down the remaining 36 runs.
- Disagreements: **none**. No verdicts were needed against the JavaScript, and the reference was not changed after its first write.

## Scratch cross-checks (before the gate)

Scratch folder `/tmp/algo-compilers-validator`, run with `python3 -I cross.py`. Checks run:

| Check | Count | Result |
|---|---|---|
| Spec worked examples (every one in the spec, values as written) | 9 | all match |
| Maximal munch vs brute-force longest match (each rule tried at every length with `re.fullmatch`) | 1500 random strings | all match |
| NFA-to-DFA language vs Python `re.fullmatch` (after rewriting `**` to `*`, which Python's `re` rejects) | 400 random patterns, 102000 strings up to length 7 | all match |
| Invalid patterns (`a\|`, `()`, `\|a`, `a)b`, `(a`, `*a`, `c`, `a\|\|b`, empty) | 9 | all null |
| DFA minimisation vs brute-force Myhill-Nerode equivalence | 300 random DFAs | classes and count match; rounds match an independent round loop |
| DFA minimisation validity cases (missing arrow, duplicate arrow, bad letter) | 3 | all null |
| Recursive descent value vs Python `eval` (floats), rounding via exact decimal | 1500 random expressions | all match, null on division by zero |
| Recursive descent syntax errors and leading zeros | 10 | as spec |
| Regex backtracking steps vs closed form `3*2^(n+1)-2n-5` | n = 0..16 | all match (n = 8 gives 1515, n = 12 gives 24547) |
| LL(1) on textbook expression grammar (Dragon book) | FIRST, FOLLOW, 13 table cells | match hand-derived sets; no conflicts |
| LL(1) dangling-else grammar | conflict at (X, e) = [2, 3] | as expected |
| Liveness fixed point vs naive iterate-until-stable (Jacobi-style, no pass count) | 800 random programs, 5 hand-written | liveIn and liveOut match |
| TAC: run the emitted code vs direct evaluation | 799 random expressions | all match; instruction count equals operator count |
| LR(0) on textbook expression grammar | 12 states; shift-reduce at the `E -> T .` and `E -> E + T .` states | as expected |

Four scratch-side failures and fixes, none of them reference bugs:
- My first LL(1) test grammar used `E'` and `T'`. The spec's nonterminals are one capital letter, so the grammar is correctly rejected as `null`. I renamed them to `P` and `Q`.
- My hand count of the Dragon-book LL(1) table was 12 cells. Recounting gives 13 (E 2, P 3, T 2, Q 4, F 2), which is what the reference returns.
- The recursive-descent spec example compared `3.0` with `3`. Both are the same value under the verifier's canonicalisation, so this was a comparison artefact in the scratch script.
- The TAC harness raised `ZeroDivisionError` on random environments where a divisor was exactly zero. The scratch now skips those cases.

## Claim check: `(a|b)*abb`

The writer's claim is **confirmed**.
- Plain subset construction on the Thompson NFA (14 NFA states) gives **5 DFA states**: `{0,2,4,6,7,8}`, `{0,1,2,4,5,7,8,9,10}`, `{0,2,3,4,5,7,8}`, `{0,2,3,4,5,7,8,11,12}`, `{0,2,3,4,5,7,8,13}`.
- Minimising that DFA with the reference gives **4 classes**: `[q0, q2]`, `[q1]`, `[q3]`, `[q4]`. Here `q0` and `q2` have identical transitions (`a` to `q1`, `b` to `q2`) and neither accepts, so the 5-state DFA has one redundant state. The 4-state answer is the standard minimal DFA for this language.

## Disagreements and verdicts

None. The gate found no disagreement between the JavaScript and the reference, so there was nothing to decide and no JavaScript was edited.

## Spec ambiguities

These are places where the spec is silent or loose, so a second implementer could differ. The reference's choice is given for each. None of them is hit by the spec's random generators, and none produced a disagreement, but each is worth pinning in the spec.

1. **`recursive-descent`, integer labels.** The spec says a leaf is labelled by "its decimal value". For `12345678901234567890 + 1` the reference prints the exact digits (`+ 12345678901234567890 1`). A double-based label would print `12345678901234567000`. The spec should say exact digits or float.
2. **`recursive-descent`, value of large integers.** The value is a double (`1.2345678901234567e+19`). The canonical JSON form of an integer-valued double is ambiguous at this size. The spec should say how large results are written.
3. **`recursive-descent`, which characters are spaces.** The spec says "Spaces are ignored" with no mention of tabs. The reference treats only U+0020 as a space, so `1\t+ 2` is `null`.
4. **`three-address-code`, operand text.** The spec says a leaf "returns its operand text". The reference keeps digits as typed, so `007 + a` gives `t1 = 007 + a`. Under a decimal-value reading it would be `7`. The spec should choose one.
5. **`maximal-munch-lexer`, non-BMP characters.** Positions are "character offsets", but JavaScript counts UTF-16 units and Python counts code points. For `a😀b` the reference gives `{at: 1, char: "😀"}`. A UTF-16 implementation would report half a surrogate. The spec should say which unit counts.
6. **`dfa-minimization`, whitespace.** The spec says transitions and names are "separated by spaces". The reference splits on any whitespace, so doubled spaces are accepted. An empty `start` is `null`, because it does not name one state. The spec should say both.
7. **`liveness-analysis`, spacing.** The spec says "single spaces as shown", but its own worked example writes `; ` after a semicolon. The reference trims spaces around each `;`, rejects doubled spaces inside a statement, and rejects a trailing `;` (which the spec does say is invalid). The spec should state this exactly.
8. **`ll1-first-follow` and `lr0-items`, grammar text.** The spec does not say whether these are accepted, and the reference's choices are as shown:
   - An empty alternative (`S -> a |`) is `null`.
   - A blank rule piece (such as the one after a trailing `;`) is skipped, so `S -> a;` is accepted.
   - The arrow may be written without spaces (`S->a` is accepted).
   - Two separate rules for the same nonterminal are allowed and numbered in order.
   - A token `->` inside a right side is a terminal.
9. **`lr0-items`, conflicts with two reduce items and a shift.** The spec's two rules both apply when a state has two or more reduce items and at least one shift item, so the reference records `reduce-reduce` and `shift-reduce` for that state. The spec's wording allows this, but it should say so explicitly.

## Factual check of the spec

The spec contains no `summary`, `complexity` or pseudocode sections (those live in the JavaScript). Those could not be reviewed from the spec, and the JavaScript was not opened, as the task required. The prose the spec does contain was checked against the references and hand working, and I found no factual errors:
- Thompson state count: `nfaStates` formula confirmed (14 states for `(a|b)*abb`, as computed above).
- Regex closed form and the listed values (1, 5, 15, 37, 83, 1515, 24547) confirmed by simulation for n = 0..16.
- Rounding rule (`-0.125` gives `-0.12`) confirmed.
- Maximal munch worked example and tie rule confirmed.
- LL(1) and liveness worked examples confirmed. The dead-store claim for statement 0 holds.
- The DFA-minimisation worked example's signatures and `rounds = 2` confirmed.
- The LR(0) worked example's states and shift-reduce conflict confirmed.
- The shared convention on "sorted" order (`$` < `(` < `)` < `*` < `+` < `eps` < `id`) matches ASCII order.

## Memory

None used.

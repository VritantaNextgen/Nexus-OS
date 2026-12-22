# Content review: compilers

Scope: learner text in `site/algos/compilers.js` (summary, complexity, pseudocode, input labels, presets, step notes) and the prose of `docs/algo_specs/compilers.md`. No logic, results, tests, `gen` or input keys were changed. Each default-run note was read against the pseudocode line it lights (export from `tools/algo_text.js`).

Verification after the edits: `python3 tools/verify_algos.py --files compilers.js` prints `PASS (node half)` and `PASS` (9 algorithms, 45 tests, 270 random runs, 351 reference comparisons).

Edge cases behind the spec edits were probed in a scratch script (`/tmp/algo-content-swecomp/probe.js`, outside the repo).

## Counts

- Learner text: 10 changes (in 9 places: maximal munch, NFA-to-DFA, LL(1) summary and notes, LR(0) summary and goto note, regex summary and two plural fixes).
- Frame line index: 1 (LL(1) FOLLOW-set frames).
- Spec: 13 edits (one per ambiguity or rule group below).
- Facts checked by hand: the NFA and DFA traces, minimisation rounds, LL(1) FIRST/FOLLOW/table for the default grammar, the LR(0) states, the liveness sets, the regex step total.

## Claim check: `(a|b)*abb`

- Subset construction on the Thompson NFA gives 5 DFA states (the default run). Minimisation gives 4 classes. The learner text does not claim 4 from subset construction. The NFA-to-DFA done note now says the states may be equivalent and that the DFA minimisation entry merges them, so a learner is not left thinking 5 is minimal.

## Factual and wording changes

1. **maximal-munch-lexer, step 21 note.** "(identifier, 1 characters)" was a plural bug. Now "1 character".
2. **nfa-to-dfa, done note.** Added that some subset states may be equivalent and the DFA minimisation entry merges them (see the claim check above).
3. **ll1-first-follow, summary.** FOLLOW(X) is described as "terminals"; added that the end marker `$` is included, since it appears in FOLLOW sets.
4. **ll1-first-follow, step 1 note.** "`eps` in FIRST(X) means X can derive nothing" is loose; now "the empty string", which is the definition.
5. **ll1-first-follow, FOLLOW notes (steps 11 to 19).** Each note listed the symbols added but not why `$` or `)` appeared (they come from FOLLOW of the left side, because the rest of the right side can be empty). Each note now gives the reason: the symbol is last, or the rest can be empty, so whatever follows the left side also follows this one.
6. **lr0-items, summary.** Added that this lab uses LR(0) items with no lookahead, so it can report conflicts that SLR, LALR or LR(1) parsers resolve.
7. **lr0-items, goto note.** The note printed `goto(4, ))` and `goto(0, ()`, which are hard to read. Punctuation symbols are now quoted: `goto(4, ')')` and `goto(0, '(')`. Letters are unchanged.
8. **regex-backtracking-blowup, summary.** "Good matchers avoid this with memoisation or by rejecting such patterns" was inaccurate: engines avoid it by remembering failed attempts (memoisation), or with an automaton that never backtracks; rejecting patterns is not how they avoid it. Reworded.
9. **regex-backtracking-blowup, first frame note.** "The string is 1 a letters" is now "1 a letter" for n = 1.
10. **regex-backtracking-blowup, per-start note.** "1 a letters are left" and "1 steps here" were plural bugs. Now "1 a letter is left" and "1 step here".

## Frame line index

11. **ll1-first-follow, FOLLOW-set frames (default run steps 11 to 19).** These pointed at pseudocode line 6 (the table fill, `fill M[A][t]`), but they describe FOLLOW computation, which is lines 4 and 5. Now line 5 when the rest of the right side can be empty (the frame that uses FOLLOW of the left side), and line 4 otherwise. Results are unchanged.

## Spec changes (`docs/algo_specs/compilers.md`)

Each rule was checked with a node run before it was written down. The audit's ambiguities map to the numbered items below.

1. **Indices (audit item 5).** Positions are 0-based offsets in UTF-16 code units, which is how JavaScript string indices count. A character outside the Basic Multilingual Plane takes two units. Checked: `a😀b` gives an error at position 1 whose `char` is a lone surrogate (`"\ud83d"`). The reference counts code points; the spec now follows the JavaScript.
2. **Grammar text (audit item 8).** Empty pieces between rules (for example after a final `;`) are ignored. An empty alternative, as in `S -> a |`, is invalid (write `eps`). Spaces around `->` are optional (`S->a` equals `S -> a`). Two rules may give alternatives for the same nonterminal, numbered in the order written. The token `->` on a right side is a terminal. Checked: `S -> a;` and `S->a` are accepted; `S -> a |` gives `null`; `S -> a; S -> b` gives two productions; `S -> a -> b` has FIRST(S) = {a}.
3. **maximal-munch-lexer, `src` input.** Length limit and offsets count UTF-16 code units.
4. **maximal-munch-lexer, `error.char`.** Is the single code unit `src[at]`, so it can be half of a surrogate pair.
5. **dfa-minimization, `trans`, `start`, `accept` (audit item 6).** Tokens within a transition are separated by one or more whitespace characters (spaces or tabs). Spaces around a transition are ignored, and so is an empty piece between commas. An empty `start` gives `null`. `accept` may use any whitespace between names. Checked: doubled spaces, a tab, a trailing comma, and spaces around a transition are accepted; `start = ""` gives `null`; `accept = ""` gives one class.
6. **recursive-descent, tokens (audit item 3).** Only the space character (U+0020) is skipped. Any other character, including a tab, gives `null`. Checked: `1\t+ 2` gives `null`; `1  +  2` (two spaces) is accepted.
7. **recursive-descent, tree labels (audit item 1).** A leaf's label is its value as a JavaScript number prints it. Leading zeros do not show (`007` is labelled `7`). A very long integer is first rounded to the nearest double, so `12345678901234567890` is labelled `12345678901234567000`. Checked by the node run above.
8. **recursive-descent, value (audit item 2).** `value` is written the way `JSON.stringify` writes a number: the shortest decimal that gives back the same double (so `12345678901234567000` is written in full).
9. **three-address-code, tokens (audit item 3, same rule for this algorithm).** Only U+0020 is skipped; a tab gives `null`. Checked: `a +\tb` gives `null`.
10. **three-address-code, leaf (audit item 4).** A leaf returns its operand text exactly as typed, so `007` stays `007`. Checked: `007 + a` gives `t1 = 007 + a`.
11. **ll1-first-follow, FOLLOW of an unused nonterminal.** A nonterminal never used on a right side has an empty FOLLOW set, unless it is the start symbol. Checked: in `S -> a; T -> b`, FOLLOW(T) = `[]`.
12. **lr0-items, conflicts (audit item 9).** A state with two or more reduce items and at least one shift item gets both entries, reduce-reduce first, each listing the same reduce items. Added the example `S -> A | B | x y; A -> x; B -> x`, whose state 4 gets both. Checked: that state gives one `reduce-reduce` and one `shift-reduce` entry, each listing `A -> x .` and `B -> x .`.
13. **liveness-analysis, forms (audit item 7).** Words in a statement are separated by exactly one space. Spaces and tabs at the start and end of the text and around each `;` are ignored. A doubled space inside a statement, a missing space (`a:=1`), a tab inside a statement, or a trailing `;` gives `null`. The spec's own worked example uses `; ` and it is valid. Checked: `a := 1 ;ret a`, `a := 1;\tret a` and a leading space are accepted; `a:=1;ret a`, `a :=  1`, `ret  a`, `a := 1;;` and `a\t:= 1` give `null`.

## Audit ambiguities, status

- Audit item 1 (integer labels): resolved, item 7.
- Audit item 2 (large integer value): resolved, item 8.
- Audit item 3 (which characters are spaces): resolved, items 6 and 9.
- Audit item 4 (operand text): resolved, item 10.
- Audit item 5 (non-BMP offsets): resolved, items 1, 3 and 4.
- Audit item 6 (DFA whitespace): resolved, item 5.
- Audit item 7 (liveness spacing): resolved, item 13.
- Audit item 8 (grammar text): resolved, item 2.
- Audit item 9 (LR(0) two reduce items and a shift): resolved, item 12.

**Validator follow-ups (not edited here).** These are rules the reference may not yet match, so the validator should check its file:
- `tools/algo_ref/compilers.py`, `recursive_descent`, labels every leaf with its digits; the spec now says a double (item 7). The two differ only for integers above 2^53, which `gen` never produces.
- Offsets: the reference counts code points; the spec now says UTF-16 units (item 1). `gen` never produces a non-BMP character, so the verifier does not catch it.
- Liveness: the spec now also allows tabs around `;` (item 13). The reference trims spaces only, if it matches the audit's description.

## Factual checks that passed (no change needed)

- maximal-munch-lexer: worked example `a<==b`, the tie rule, the default run (6 tokens, positions 0, 3, 7, 9, 12, 19).
- nfa-to-dfa: 14 NFA states and 5 DFA states for `(a|b)*abb`; accepting state 13 in the last DFA state.
- dfa-minimization: default run has 3 classes after 2 rounds (`{0,3} {1,4} {2,5}`), matching the spec's worked example.
- recursive-descent: prefix `+ 2 * 3 - 4 1` and value 11 for `2 + 3 * (4 - 1)`; `-0.125` rounds to `-0.12`; division by zero gives `null`.
- ll1-first-follow: FIRST, FOLLOW and the 13 table cells for the default grammar match a hand derivation; no conflicts.
- lr0-items: 6 states and 7 transitions for `S -> ( S ) | x`; no conflicts.
- three-address-code: `t1 = a + b`, `t2 = t1 * c`, `t3 = d / 2`, `t4 = t2 - t3`, matching post-order.
- liveness-analysis: default run liveIn matches the definition when checked by hand (the liveOut sets are consistent with it); 3 passes.
- regex-backtracking-blowup: n = 8 gives 1515 steps, which equals the closed form 3·2^9 − 2·8 − 5.
- Summary claims on time and space (maximal munch O(n) with a fixed rule table, LL(1) O(size of grammar × terminals), regex O(2^n)) were checked against their stated arguments and left as written.

## Memory

None used.

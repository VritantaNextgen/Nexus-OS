# Content review: auto.regex, theory-of-computation topics (toc-)

Scope: the 13 topics of `auto.regex` in `data/guides/auto.json` whose ids start with `toc-`. Ids, order, titles, examples, quick-check options and answer indices are unchanged. Gate: `python3 tools/verify_guides.py auto` PASS (126 examples run, coverage 174/174).

## Changes

| Topic id | Field | Before → after | Why | Type |
|---|---|---|---|---|
| toc-regex-automata | body | "agreeing with Python's `re` on every input" → "it agrees with Python's `re` on the four test strings shown" | The example tests four strings only; "every input" overclaims. | factual |
| toc-regex-automata | body | "such as RE2, Go's `regexp` and Rust's `regex`" → "several modern regex libraries work this way" | Named third-party products; the brief disallows product names. | brand |
| toc-regex-automata | body | "NP-hard in general, which is why these engines use backtracking" → "NP-hard in general, so no fast general algorithm is known; these engines use backtracking instead" | The sentence gave NP-hardness as the cause of backtracking; backtracking is a design choice, NP-hardness is why no fast general method is known. | clarity |
| toc-context-free-grammars | body | "derives S ⇒ aSb ⇒ aaSbb ⇒ aabb." → "... ⇒ aabb, the last step applying S → ε." | The derivation skipped the ε-rule that produces the final string. | clarity |
| toc-chomsky-hierarchy | check.why | "The language is then context-sensitive, but a simpler grammar might also generate it" → "no sentence form ever has a b directly before S, so the rule never fires: the language is {aⁿbⁿ : n ≥ 1}, which is context-free. The grammar's type overstates the language's type." | The explanation left a beginner thinking the language is merely context-sensitive. The grammar can only produce aⁿbⁿ (n ≥ 1), which is context-free. Answer index 3 is still correct. | check |
| toc-p-np-reductions | body | "Whether P = NP is unsolved as of December 2026" → "Whether P = NP is still an open question" | A dated status claim that the author cannot verify; the open-problem status is what matters. | factual |
| toc-p-np-reductions | body | "Also taught from the growth-rate angle in Big-O & growth rates." → "The growth-rate side of this is covered in the topic \"Big-O and the common growth rates\" (data structures and algorithms)." | Dangling shorthand; the target is the dsa topic `big-o-growth`, titled "Big-O and the common growth rates". | clarity |

Totals: factual 2, check 1, clarity 3, brand 1 (7 edits in 5 topics).

## Checked and found correct (no change)

- Alphabets and languages: ε, {ε}, ∅ distinctions; the strings-up-to-length-3 example output matches.
- DFA: the divisible-by-3 table (r ↦ 2r + b mod 3), the trace on 110, and the even-a's check (2 states).
- NFA: the "ends in ab" trace on abab and aba; the ε-closure example output; the check's {q0, q1} answer.
- Subset construction: the 3-state table; the 2^n upper bound; the k-th-from-last blow-up (2^n DFA states, output 2..32).
- Minimisation: the round-by-round partition for the 6-state DFA (unreachable U dropped) gives {T}, {P,Q}, {R,S}; "distinguished by the empty string" for accept/non-accept; Myhill–Nerode attribution for uniqueness.
- Thompson: 14 states for (a|b)*abb (5 literals x 2 + 2 operators x 2); R{2,3} = RR|RRR; the backreference example output.
- Pumping lemma: the quantifier order (∃p ∀s ∈ L, |s| ≥ p ∃ split with |y| ≥ 1, |xy| ≤ p ∀i ≥ 0: xyⁱz ∈ L) is correct; Proof 1 (aᵖbᵖ) and Proof 2 (a^(p²), pump up to p² + k strictly between p² and (p+1)²) are valid; the check's answer is correct.
- CFG: ambiguity of E → E+E | E*E | n on 1+2*3 gives 7 and 9; the layered grammar's leftmost derivation; inherently ambiguous example; tree counts (5 and 1).
- PDA: the aabb trace; aab and abab rejected for the stated reasons; the {wwᴿ} answer for the nondeterminism question.
- Chomsky hierarchy: inclusions Regular ⊊ CF ⊊ CS ⊊ RE with witnesses; the type table; the type-by-least-restricted-rule method; the code's classifications (3, 2, 1, 0).
- Turing machine: the add-1 table; the 8-step trace for 1011 → 1100 (4 right moves, 1 blank step, 3 carry steps); example output.
- Halting problem: the diagonal proof steps; complement of a recognisable language being decidable only if both are recognisable; Rice's theorem; the countdown/spin example output.
- P/NP: the certificate example; the vertex-cover/independent-set complementation (S independent exactly when V − S is a cover); the k-table; reduction direction (SAT ≤p B shows B NP-hard; B ≤p SAT shows nothing about hardness); the check's answer.

## Debatable points left as written

- toc-regex-automata: "Many engines (Python, JavaScript, Java, PCRE) support backreferences" names PCRE, a regex library. It is a standard dialect name used elsewhere in the chapter, so it was kept; remove it if the product-name rule is read strictly.
- toc-context-free-grammars: "the syntax of almost every programming language, JSON and SQL is specified by context-free grammars". SQL's standard is written in context-free notation but has context rules that a pure CFG cannot express. Kept as a rough statement.
- toc-pumping-lemma: "Proof 1 is the formal reason regex cannot parse HTML" is a common shorthand. Strictly, the proof shows aⁿbⁿ is not regular, which covers arbitrarily nested brackets. Kept.
- toc-p-np-reductions: "The halting problem is NP-hard too" is true (every NP problem reduces to it), but it is a surprising point for a beginner. Kept because the next sentence explains why it is not in NP.
- toc-chomsky-hierarchy: "Right-linear grammar ... the grammar form of a DFA" is accurate, but right-linear grammars also correspond to NFAs. The Type 3 rule shape omits the optional A → ε. Kept.
- toc-chomsky-hierarchy: "Type 0 example: the halting problem's language" is accurate as recursively enumerable; the topic does not restate this.
- toc-turing-machines: "Python, C and JavaScript are [Turing complete]" holds only with unlimited memory; the body already says "given unlimited memory", so kept.
- toc-decidability-halting: "A timeout gives a recogniser, not a decider" is correct but compressed; a timeout gives a procedure for "halts within T steps", not a decider for HALT. Kept.
- toc-dfa-minimisation: the code prints only rounds 0 and 1 (round 2 is the stopping check), while the table lists round 2 as "no change". Consistent in intent; kept.
- toc-alphabets-languages: "The regex `*` is exactly this" (Kleene star) is loose: regex star applies to a single symbol or group. Kept.

## Not changed by design

- No example code was edited, so no outputs needed regenerating.
- Lab names cited in the text were checked against the repo: "NFA to DFA (subset construction)" and "DFA minimisation (partition refinement)" and "Regular expression matching with an NFA (Thompson)" appear in the algorithm catalogue generator (`tools/make_algo_catalogue.py`), and "Recursive descent parsing of arithmetic" appears in `data/guides/prog.json`. They were left as written; the exact Lab page for each was not opened.
- No other file was touched. Nothing was committed.

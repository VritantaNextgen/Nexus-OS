# Content review: prog.paradigms, compiler topics (12)

Scope: `data/guides/prog.json`, skill `prog.paradigms`, topics compiler-phases through code-generation-linking.
Verification: `tools/verify_guides.py prog` PASS (173 examples, coverage 175/175). All 12 examples re-run; outputs match.

## Hand checks (no change needed)

- FIRST/FOLLOW for E, E', T, T', F and the LL(1) table: recomputed by hand, matches the text and the program output.
- Left-recursion removal (`E -> T E'`, `E' -> + T E' | - T E' | eps`) and left factoring (`S -> if C then S S'`, `S' -> eps | else S`): correct.
- LR(0) states I0 to I4, edges, and the `n + n` shift-reduce trace: correct.
- Basic-block leaders for the loop example (B1 to B4) and the three leader rules: correct.
- Liveness: the fixed point (B1 in={n}, B2 in=B3 in={i,n,s}, B4 in={s}) and 3 rounds: correct. use/def for the check block: correct.
- Register colouring (2 and 3 registers, interference sets, emitted ADD/MUL/SUB): correct.
- Local optimisation trace (six instructions reduce to two): correct.

## Changes

Factual fixes: 3

1. ast-syntax-directed-translation, body: "Every compiler builds an AST." → "Most compilers build an AST." Why: single-pass compilers can emit code during parsing without building a tree.
2. bottom-up-lr-parsing, body: LALR "states of equal items merged" → "states that have the same items once lookaheads are ignored merged." Why: LR(1) states with equal items would already be identical, so the wording described nothing.
3. bottom-up-lr-parsing, body: added "Every LR(0) grammar is SLR, every SLR grammar is LALR, and every LALR grammar is LR(1), so LR(0) ⊂ SLR ⊂ LALR ⊂ LR(1); each inclusion is strict." Why: the containment chain was requested in the brief and was not stated.

Check fixes: 2

4. bottom-up-lr-parsing, check.q: the question now gives the grammar `E -> E + T | T`, `T -> T * F | F`, `F -> ( E ) | id`. Why: the answer depends on FOLLOW(E) = {+, ), $}, which a reader could not derive from the stem alone.
5. recursive-descent-parsing, example.code: `factor()` now raises SyntaxError for a non-number token (`if not tok.isdigit(): raise SyntaxError(...)`). Before, `2 +` raised ValueError from `int('$')`, which contradicts the text's claim that bad input gives a syntax error. The four printed test inputs are unchanged, so `output` is unchanged.

Clarity fixes: 6

6. first-follow-ll1, body: FOLLOW "in some valid program" → "in some string derived from the start symbol." Why: FOLLOW is defined over grammar-derived strings, not only complete programs.
7. three-address-code-basic-blocks, mistakes[0]: "because control can arrive there by falling through" → "because the jump ends its block and the next instruction must begin a new one." Why: the old reason is wrong after an unconditional `goto`, where the next instruction is not reached by fall-through.
8. liveness-loop-optimisation, body: equation `in[B] = use[B] + (out[B] - def[B])` → `use[B] ∪ (out[B] − def[B])`. Why: `+` for set union is ambiguous to a beginner.
9. liveness-loop-optimisation, body: strength reduction now says "with `addr` set to `base` before the loop". Why: `addr = addr + 8` alone is not a complete rewrite.
10. code-generation-linking, body: "a triangle ... so two registers cannot hold them and `b` spills" → "so they need three registers. With two, the greedy colouring used here spills `b`." Why: a triangle needs three colours, and the spill choice comes from the greedy heuristic, not from a proof.
11. code-generation-linking, check.why: "Spilling is needed only when values that do interfere outnumber the registers." → "Spilling is needed only when the interference graph cannot be coloured with the available registers." Why: a count of interfering values does not decide colourability.

Total: 3 factual, 2 check, 6 clarity (11 edits across 7 topics). Topic ids, order, and skill shape unchanged. No other file touched.

## Debatable points left as they are

- ast-syntax-directed-translation: "Code formatters print it back out." Many formatters work on concrete syntax or tokens. Left, since the claim is loose rather than wrong.
- recursive-descent-parsing: "needs the next token to decide which rule to use" does not cover backtracking parsers. Left; the text describes predictive recursive descent.
- lexical-analysis-tokens: "hand-written lexers ... just as common in production compilers." Common, not universal. Left.
- code-generation-linking: "16 general-purpose ones on x86-64, 31 on 64-bit ARM" is accurate for the general-purpose counts (AArch64 x0 to x30). Left.
- Architecture and tool names (x86-64, ARM, yacc, bison, lex, flex) and languages (Python, Java, C#, Rust, Go, JavaScript) are domain terms, not company, product, university or exam names. Left.
- local-optimisation: "-O2 for most" is a convention rather than a standard. Left.

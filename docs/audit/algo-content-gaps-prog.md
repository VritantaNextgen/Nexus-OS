# Algorithm content review: gaps-prog

Scope: learner-facing text of `site/algos/gaps-prog.js` (name, family, summary, complexity, pseudocode, input labels, preset labels, step notes) and the prose of `docs/algo_specs/gaps-prog.md`. No logic, results, tests, generators or input keys were changed. Scratch work: `/tmp/algo-content-gapsosprog`.

## Checks run

- Read the text of all 9 algorithms (`node tools/algo_text.js gaps-prog.js`), including every step note of the default run.
- Probed the ambiguous behaviour the check audit listed by running the entries (`/tmp/algo-content-gapsosprog/probe.js`). Results are in the spec changes below.
- Checked the pseudocode against the notes and the frame line indices. None needed changing: each note lights the pseudocode line it describes. The `utf8-encoding` and `closure-capture` frames light the lines their notes describe, and the `short-circuit-eval` frames match their operands.
- Checked the numbers in the notes: code points (U+20AC = 8364, U+1D11E = 119070, U+00E9 = 233), byte bit patterns (C3, A9, E2, 82, AC, F0, 9D, 84, 9E), the map/filter/reduce totals (77), the Cheney order and garbage lists, and the exception trace. All correct.
- `python3 tools/verify_algos.py --files gaps-prog.js`: PASS (node half), reference comparisons 353, PASS.
- Brand check: no university, exam board, certification or tutorial site named.
- Note on the spec: `docs/algo_specs/gaps-prog.md` has no summary, complexity or pseudocode section, so the learner text was reviewed in the JS directly.

## Changes to `site/algos/gaps-prog.js`

Factual means a claim was wrong, overstated or incomplete. Clarity means a term, a simplification or a reason was made plain.

| # | Algorithm | Where | Change | Why | Type |
|---|---|---|---|---|---|
| 1 | use-after-free | summary | added: real programs often give no warning, so the bug can stay hidden | the lab reports errors that many real runtimes do not; the reader needs that contrast | Clarity |
| 2 | buffer-overflow-bounds | summary | added: a bounded copy may leave no NUL terminator; the lab puts the buffer first in the frame and the saved values after it, and real compilers choose their own layouts | the summary omitted the missing terminator, which the lab shows, and did not say the frame layout is a model | Factual |
| 3 | map-filter-reduce | summary | "Chaining the three is a common way to describe a job on a list without writing loops that share state." → "Chaining the three describes a job on a list as a pipeline: each step returns new data and leaves its input alone." | the reduce step in the lab keeps a running total, so "without loops that share state" was wrong about this algorithm | Factual |
| 4 | closure-capture | summary | added: the lab models a while loop with one shared variable, as a JavaScript var does; a JavaScript let in a for loop gives each pass its own variable, so late closures keep their own values; a Python for loop shares one variable but stops at count − 1 | the late-binding result depends on the language and the loop form; the summary gave one result with no stated model | Factual |
| 5 | utf8-encoding | summary | "replacing any bad byte with U+FFFD" → "replacing each bad byte with U+FFFD. This lab moves on one byte after each bad byte, so a cut-off sequence such as E2 82 gives two U+FFFD characters; many real decoders give one for the whole cut-off sequence." | the simplification the brief requires was not stated in the learner text; the old sentence implied a whole-sequence rule | Factual |
| 6 | exception-unwind | summary | lists every statement form (call, end, try, finally, endtry, throw, print); states the model has no catch statement, so an exception that reaches the top stops the program | the summary named four forms and omitted end and endtry; "nothing catches it" needed the absence of catch to be explicit | Clarity |

Counts for `gaps-prog.js`: 6 changes, of which 4 factual (rows 2, 3, 4, 5) and 2 clarity (rows 1, 6).

No pseudocode, frame note, input label or preset label needed a change. No frame line index was changed.

## Changes to `docs/algo_specs/gaps-prog.md` (resolve audit ambiguities)

| # | Section | Change | Audit ambiguity resolved | Verified by |
|---|---|---|---|---|
| S1 | short-circuit-eval, input `expr` | "Whitespace is ignored" → spaces separate tokens; two names with only spaces between them are a syntax error; a `*` must come straight after its name, so `a *` is an error | whitespace rule: the audit found `a *` and `a b` read differently from "whitespace ignored" | `a b` gives null; `a *` gives null; `a*b` gives null (a call followed by a name) |
| S2 | exception-unwind, input `script` | added a rule: each statement must match a form exactly (lower-case keywords, one space between keyword and name or text); `print` with no text, `call` or `throw` with no name, and `end`, `endtry`, `try` or `finally` followed by more text make the script invalid (null) | malformed statements: the audit found the reference returns null for them and the spec did not say so | `print` gives null; `call` gives null; `CALL f; end` gives null; `call  f; end` (two spaces) gives null; `end x` gives null; `call f ; end` runs (spaces around `;` are trimmed) |

The utf8-encoding and closure-capture ambiguities listed by the check audit were already stated in the spec (the one-byte decode rule and the `while` loop model). They are now stated in the learner text as well (rows 4 and 5).

## Points left as they were

- `short-circuit-eval` complexity says "Precedence used: ! binds first, then &&, then ||". This matches the parser and the spec grammar and was left.
- `pointer-arithmetic` and `copying-gc-cheney` summaries and notes were checked and needed no change.

# Algorithm check: automation

Validator: independent reference, written from `docs/ALGO_BRIEF.md`, `docs/algo_catalogue.json`, `docs/algo_specs/automation.md` and `tools/algo_ref/examples.py` (file shape only). The JavaScript was not opened. The verifier was run as `python3 tools/verify_algos.py --files automation.js`.

## Result

- Algorithms in group: 9 (regex-nfa, glob-match, cron-next, csv-parse, group-by-aggregate, vlookup, rle, lzw, git-bisect).
- Reference: `tools/algo_ref/automation.py`. All nine are `REF` entries (each spec result is unique). No `CHECK` entries were needed.
- Verifier run, final: `algorithms=9 files=1 frames=7066 tests=55 random-runs=270`, `PASS (node half)`, `reference comparisons: 357`, `PASS`.
- Disagreements between JavaScript and reference, first run: **5** (all in `cron-next`, one root cause). After the reference fix: **0**.

## Comparisons run

| Check | Runs | Mismatches |
|---|---|---|
| Verifier reference comparisons, final run | 357 | 0 |
| Verifier random runs (9 algorithms, about 30 each) | 270 | 0 (after fix; 5 before) |
| Verifier spec tests counted by the verifier | 55 | 0 |
| Own check: every worked example and hand-checked test in the spec (55 cases, all nine algorithms) | 55 | 0 |
| Own check: regex rejection list (20 forms from the spec's error rules, including `a**`, `a*+`, `a?+`, `a++`, `()`, `a|`, `|a`, `a||b`, `*a`, `(*a)`, unmatched parentheses, `A`, `a{2}`) | 20 | 0 wrongly accepted (`.` alone is a valid pattern and is correctly accepted) |
| Own check: regex accepted forms (`a(b)*`, `(a|b)+c?`, `a.b`, `0|9`, `(a*)*`) | 5 | 0 wrongly rejected |

Scratch code: `/tmp/algo-auto-validator/selftest_auto.py`.

## Disagreements

### 1. cron-next, 5 random inputs (first run)

- Failing inputs (from the verifier, two of the five shown): `{"count": "2", "expr": "0 9 * * 1", "from": "2026-12-07 08:00"}` and `{"count": "3", "expr": "*/20 * * * *", "from": "2026-01-01 00:00"}`. The reference returned a long list of runs (the verifier's message for count 2 lists 15 items), and the JavaScript returned exactly `count` items. The other three were not shown, but the fix below clears all five, so they share the same cause.
- Verdict: **reference fixed.** The JavaScript result is correct for these inputs.
- Reasoning: the spec says `count` is an integer from 1 to 8. My reference compared `len(runs) == count` without converting the value. The string `"2"` never equals the integer 2, so my loop never stopped early and scanned the whole 1,830-day window. That is my bug. After the fix (`count` is read as an integer, and anything else is rejected), all 270 random runs agree, and the JavaScript's count-limited output matches the spec's worked and hand-checked results.
- Separate contract issue, for the writer or the engine (not changed here): the random runs hand `count` to the reference as a string (`"2"`), while the spec's input type is `int`. The `gen` output or the runs export should give an integer. I did not open the JavaScript to find where the string comes from.

## Spec review

- The spec's text does not carry summaries, complexity strings or pseudocode, so there were no such claims to check in the spec. The catalogue entries for this group have only `id`, `name`, `skill`, `domain`, `view` and `group`. The summary, complexity and pseudocode text is in `site/algos/automation.js`, which I did not open, so this part of the brief is not done here.
- Spec points I checked by hand and found consistent with the textbook definitions: the Thompson state-count formula (for example `a(b|c)*d` gives 12), glob `dp` table and `trueCells`, cron's OR day rule and the 1,830-day scan, RFC 4180 states, git bisect midpoint rule, and the LZW worked example.
- Ambiguity, low risk: `cron-next` `count` is listed as an integer, but the random inputs carry it as a string (see disagreement 1). The spec is clear, so the fault is on the input side.

## Verdict summary

- JS wrong: 0.
- Reference fixed: 1 (count conversion, 5 comparisons).
- Spec ambiguous: 0 that change a result.

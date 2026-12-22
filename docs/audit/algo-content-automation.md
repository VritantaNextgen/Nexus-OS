# Content review: automation

Scope: learner text in `site/algos/automation.js` (summary, complexity, pseudocode, input labels, presets, step notes) and the prose of `docs/algo_specs/automation.md`. No logic, results, tests, `gen` or input keys were changed. Frame line indices were checked against every default-run note.

Verification after the edits: `python3 tools/verify_algos.py --files automation.js` prints `PASS (node half)` and `PASS` (9 algorithms, 55 tests, 270 random runs, 357 reference comparisons).

## Counts

- Factual fixes: 7 (text), 0 frame indices.
- Clarity fixes: 4.
- Spec resolutions: 1 (the audit's `cron-next` count ambiguity).

## Factual fixes

1. **cron-next, summary.** Added the day rule and the wildness rule. When both day fields are restricted, a day runs if either matches (OR). Only a bare `*` is wild, so `*/2` is not. Some cron implementations treat any field that starts with `*` as wild, which is why the lab's rule is spelled out. Also stated the UTC-only, no-daylight-saving and five-year search limits. Why: these decide the result, and the old summary gave none of them.
2. **csv-parse, complexity "Standard".** RFC 4180 names CRLF as the line break; the lab ends each record at LF. Old text implied the lab followed the RFC exactly.
3. **glob-match, summary.** The old sentence said a star "can absorb characters from the cell to its left" and so "never has to back up". That is not the reason. Each cell is computed once from cells already filled in, so no path is tried twice. Also stated that the lab has no brackets (`[a-z]`) and no path separators, which real shell globs have.
4. **vlookup, summary.** "Ascending" now reads "sorted ascending (equal keys are allowed)", and the summary says the lab refuses an unsorted table. Checked in the code: the approximate mode throws when a key is smaller than the one before it.
5. **lzw, summary.** Added that the lab uses capital letters only, with no code-size limit and no reset, and that real LZW formats such as GIF cap the code size and clear the dictionary when it fills. Without this, a learner could take the lab's dictionary for the real format.
6. **git-bisect, summary.** Added that the lab uses one straight line of history, and that real git can choose a different midpoint on branched history. The spec says the same.
7. **group-by-aggregate, complexity.** Added an "Average" row (sum divided by count, rounded half up to 2 decimals), which the spec defines and the old text did not state. Summary now says keys are single words of letters and digits and values are whole numbers from 0 to 99.

## Clarity fixes

1. **regex-nfa, summary.** Defined the empty move as "ε, which reads no character", since the notes say "empty arrow" throughout. Added the contrast with backtracking engines, which is the reason the sentence "never exponentially" matters, and said the subset is small.
2. **lzw, first step note.** Defined `w` ("the phrase read so far; it is empty now"). The note used `w` before any reader could know what it held.
3. **git-bisect, step note (both cases).** "1 commits lie between them" fixed to "There is 1 commit" / "There are N commits", and the sentence now says where the first bad commit is.
4. **git-bisect, commits input label.** Now says "spaces or commas", which is what the parser accepts.

## Frame line indices

None needed. Every default-run note lights the pseudocode line that describes it.

## Spec changes (`docs/algo_specs/automation.md`)

- `cron-next`, input `count`: the audit found the random inputs carried `count` as text. The spec now says the value is a JSON number (for example `3`, not `"3"`) in the reference, the tests and the random inputs, and that the engine converts the text box to a number before `run` is called. The mismatch sat in the validator's input path, not in the algorithm (see the open item below).

## Open items for the main session

- The `cron-next` random inputs reach the reference as text (`"2"`), so the validator's input path, not the spec, needs the fix. The JavaScript receives a number from the engine, which is why the JS never disagreed.

# Algorithm check: os-sync-disk

Validator: independent reference at `tools/algo_ref/os-sync-disk.py`, written from `docs/algo_specs/os-sync-disk.md` and `docs/algo_catalogue.json` only (with `tools/algo_ref/examples.py` for the file shape). The JavaScript (`site/algos/os-sync-disk.js`) was not opened by the validator.

## Result

- Algorithms checked: 15 (every catalogue entry in group `os-sync-disk`).
- `python3 tools/verify_algos.py --files os-sync-disk.js`: `algorithms=15 files=1 frames=4005 tests=50 random-runs=450`, `PASS (node half)`, `reference comparisons: 562`, `PASS`.
- Disagreements between the JavaScript and the reference: 0. No verdicts needed, and the JavaScript was not touched.
- References fixed after the first run: none (the first run passed).

## Comparisons run

1. Verifier reference comparisons: 562, all agreeing.
2. Every worked example printed in the spec (17 cases, including the tie example, the down-direction examples, the edge cases and the fork example): all match the reference.
3. Textbook suite (disk, head 53, queue 98 183 37 122 14 124 65 67, cylinders 0..199), plus the classic 5-process, 3-resource banker's example: see the table below.
4. Peterson's algorithm, exhaustive over all 8191 schedules of length 0 to 12: `violated` is never true (see note on Peterson below).

## Textbook comparison (disk scheduling)

| Algorithm | Spec convention | Reference result | Textbook figure | Match |
|---|---|---|---|---|
| FCFS | served in queue order | 640 | 640 | yes |
| SSTF | nearest first, ties to lower cylinder | 236, order 65 67 37 14 98 122 124 183 | 236 | yes |
| SCAN, dir up | full stroke: to 199, then down to 0 | 345 | (not a textbook figure) | n/a |
| SCAN, dir down | full stroke: to 0, then up to 199 | 252 | 236 (turn at last request, see below) | no |
| C-SCAN, dir up | top trip, return seek 199 to 0 counted | 382 | 382 | yes |
| LOOK, dir up | reverse at 183 and at 14 | 299 | 299 | yes |
| C-LOOK, dir up | jump 183 to 14 counted | 322 | 322 | yes |

The "SCAN, dir down" row: the textbook figure of 236 is `53 down to 0, then up to 183` (53 + 183). The spec's full-stroke convention goes on to cylinder 199 on the return (53 + 199 = 252). Both are arithmetically correct for their own rule. The textbook figure is not produced by the spec.

## SCAN and C-SCAN conventions: verdict

**SCAN (disk-scan): recognised variant, not an error.** The spec states its rule explicitly as full stroke: the arm travels to the physical end in its current direction, turns there, and travels to the other physical end (cylinder 0 or `top`), counting every move. This is a known variant (SCAN run to both disk ends, sometimes called full-stroke SCAN). It is not the textbook figure of 236, which uses the other common variant, where the arm turns at the last request on the return sweep. The spec should say which variant it teaches, so that a learner comparing with a textbook 236 is not told that the textbook is wrong. Suggested wording: "This is full-stroke SCAN: the arm always travels to both disk ends. Some textbooks turn at the last request instead, which gives 236 for this example."

The brief's warning ("after reaching the end it continues to cylinder 0 would be an error unless 0 is requested") does not apply as written: the spec's `up` rule deliberately continues to cylinder 0 after `top`, and the spec says so in its Conventions. It would be an error only if the spec claimed to be the turn-at-last-request variant, which it does not.

**C-SCAN (disk-cscan): recognised variant, not an error.** The reference gives 382 for the textbook queue, which matches the textbook one-way C-SCAN figure, where the return seek from the disk end to cylinder 0 is counted. The spec's extra rules are also recognised: the top trip always happens (even with no request above the head), and the return seek is made only when a request lies below the head. Both are stated explicitly. The spec's worked example "146 + 199 + 37 = 382" is arithmetically correct (146 is the trip 53 to 199).

## Banker's algorithm

- Classic 5-process, 3-resource example (`avail 3 3 2`; the standard allocation and max matrices): the spec's lowest-number-first rule gives `safe: true`, sequence P1, P3, P0, P2, P4. The textbook sequence P1, P3, P4, P0, P2 is also valid under the spec's rule, so both are safe. The spec's sequence differs from the textbook one because the rule picks the lowest-numbered process at each step, which is a stated convention, not an error.
- Request checks on the same state: P1 requesting 1 0 2 is granted (sequence P1, P3, P0, P2, P4, as in the spec). P4 requesting 3 3 0 is `unsafe` (the pretend state has no safe order). P0 requesting 0 2 0 is granted with sequence P3, P1, P0, P2, P4 (computed by hand: the pretend state is safe). All three follow the spec's rules.
- Empty process list: `safe: true`, empty sequence (per the spec).

## Other notes on the spec (not disagreements)

1. **readers-writers**: the spec does not say whether lowercase `r` and `w` in `kinds` are ignored or read. The reference reads only upper-case `R` and `W`. Suggest stating it.
2. **producer-consumer**: the spec says steps are separated by spaces or commas and any other token is skipped. A run like `PPC` is one token and is skipped. The spec should say that explicitly, since a learner may expect it to be read character by character.
3. **peterson**: with this step model (which is correct Peterson), `violated` is never true. The exhaustive check over 8191 schedules confirms it. This is correct behaviour, but a learner can never see a violation with this spec. Consider a note saying so, or a deliberately broken variant.
4. **wait-for-graph**: the spec describes edges as `A-B` strings, while the engine's `edges` input type produces `[u, v, w]` triples. The reference accepts both forms, so this is not a disagreement, but the spec could say which form `gen` and `tests` use.
5. **disk-look/c-look**: the spec's rule for C-LOOK with no request above the head (the jump starts from the head) is clear. No change needed.

## Review of summary, complexity and pseudocode

The spec file and the catalogue entries available to the validator contain no `summary`, `complexity` or pseudocode fields: the catalogue entries carry only `id`, `name`, `skill`, `domain`, `view` and `group`, and the spec carries only Input, Result, Conventions and Worked example. So no factual errors could be found in those fields by this validator. Counts: 0 factual errors found, 0 fields reviewed. The writer's JavaScript summary, complexity and pseudocode should be reviewed separately by someone allowed to read them.

## Files

- `tools/algo_ref/os-sync-disk.py` (new reference, 15 entries in `REF`, no `CHECK` entries because each result is unique).
- `docs/audit/algo-check-os-sync-disk.md` (this file).
- Scratch: `/tmp/algo-os-sync-disk-validator/` (textbook, spec-example and Peterson scripts).

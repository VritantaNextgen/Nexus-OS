# Swarm 5 review: swe.json + auto.json

Scope: `data/qbank/swe.json` (50) and `data/qbank/auto.json` (50). All 100 questions checked for key correctness, single defensible option, complete stem, accurate explanation, and answer-length bias. Only these two files were edited. Generator scripts in `gen/` were not used.

## How it was checked

- All 38 code snippets were executed and their output compared with the keyed option: Python 3.13, Node 22, javac/java, bash, SQLite and git 2.43. All 38 matched. The checks covered:
  - JS event-loop order (swe-020: A E G C D F B), closures, `this` binding, coercion, and async `forEach`.
  - bash `pipefail`, word splitting, the unquoted `[ $x = ... ]` error text, and the failed-`cd` scenario. The failed-`cd` case was simulated with a missing directory: the script carried on and printed "cleanup done".
  - Python regex group, `end()`, `$`-before-newline and greedy-match outputs.
  - Git sequences replayed in temp repos: swe-014 (hashes change after rebase), swe-015 (prints 3), swe-016 (detached commit appears only in the reflog).
- Spreadsheet claims were checked across vendors:
  - VLOOKUP with the 4th argument omitted uses approximate match in Excel, LibreOffice and Google Sheets. Google's VLOOKUP help page says "If is_sorted is not specified, it is TRUE by default." So auto-024 stands.
  - Pivot refresh is not vendor-neutral. Google Sheets pivots update automatically when the source changes, while Excel and LibreOffice pivots need a refresh (DataCamp "how to refresh pivot table").

## Changes

| id | category | problem | fix |
|---|---|---|---|
| swe-b1-027 | misleading explanation | The explanation said "POST and PATCH appear in every wrong option". Option 0 has no PATCH and option 2 has no POST. | Changed to "every wrong option includes POST or PATCH". |
| swe-b1-034 | misleading explanation | The last sentence was a non-sequitur about continuous integration ("CI alone never implies deploying every commit"). | Replaced it with the actual delivery/deployment contrast: under continuous delivery a person decides when to release. |
| auto-b1-002 | ambiguous (stem) | The stem said "lines are shown here separated by spaces", but the options are prose ("Three lines: ..."). | Removed the inaccurate format note. |
| auto-b1-013 | ambiguous (stem fact) + length bias | The stem claimed 30 a's + 'b' pins a CPU "for minutes". Measured: runtime doubles per 'a' (24 a's = 0.5 s), so 30 a's take about 30 s. The key was also the unique shortest option. | Changed 30 to 35 (about 17 min extrapolated). Trimmed the re.I distractor (98 to 66 chars). |
| auto-b1-021 | ambiguous (imprecise key) | The key said VLOOKUP "can only return values from columns to the right of the lookup column". That is false for column index 1, which returns the lookup column itself. | Key reworded to "It cannot return a column to the left of the key column, because it counts columns only rightwards". Length is mid-range. |
| auto-b1-023 | misleading explanation | The explanation said the "second option omits the month test". It is the first option `=SUMIFS(C:C, A:A, "West")`. | Rewritten by content rather than position: dropping the `B:B, "Jan"` pair totals every month. |
| auto-b1-033 | ambiguous (not vendor-neutral) | The key said a pivot builds from "a cached copy that must be refreshed to show changes". That is false for Google Sheets, where pivots update automatically. | Key: "Nothing; it builds a separate grouped summary view and leaves the source rows unchanged". The explanation now says some apps recalculate automatically and others refresh from a cache. |
| auto-b1-037 | REPLACED (not vendor-neutral) | The premise was a pivot that ignores new rows inside its range until refreshed. That only happens in cache-based apps, and saying which behaviour the stem assumes would give the answer away. | New question, same id/subtopic (auto.reports)/bloom (debugging)/type/correct_index 3. The pivot's fixed source range `Data!A1:D500` excludes appended rows 501-620 even after a refresh, so the fix is a table or growing range. This holds in Excel, LibreOffice and Google Sheets. Cross-bank near-duplicate check passes. |
| auto-b1-005 | length bias | Key was the unique shortest. | Trimmed the `set -u` distractor (97 to 80 chars, below the key's 81). |
| auto-b1-006 | length bias | Key was the unique shortest. | Trimmed the "run twice" distractor (99 to 79). |
| auto-b1-011 | length bias | Key was the unique shortest. | Trimmed the "recompile" distractor (98 to 80, ties the key). |
| auto-b1-018 | length bias | Key was the unique shortest. | Trimmed the "pad names" distractor (98 to 81). |
| auto-b1-020 | length bias | Key was the unique shortest. | Trimmed the "compress extract" distractor (103 to 86). |
| auto-b1-024 | length bias | Key was the unique shortest. | Trimmed the "zero-based index" distractor (102 to 81). |
| auto-b1-026 | length bias | Key was the unique shortest. | Trimmed the "paste values" distractor (97 to 81). |
| auto-b1-030 | length bias | Key was the unique shortest. | Trimmed the "100-row limit" distractor (90 to 79). |
| auto-b1-035 | length bias | Key was the unique shortest. | Trimmed the pie-chart distractor (66 to 36). |
| auto-b1-036 | length bias | Key was the unique shortest. | Trimmed the "AVG ignores repeats" distractor (97 to 77). |
| auto-b1-039 | length bias | Key was the unique shortest. | Trimmed the "revert" distractor (87 to 60). |

The length-bias trims only removed padding ("at all", "certain to", "in a row", "one single", and so on). Every trimmed distractor stays clearly wrong, and no hints were added to any key.

## Totals

- Questions checked: 100 (swe 50, auto 50).
- Wrong key: 0.
- Ambiguous, imprecise or not vendor-neutral, repaired in place: 4 (auto-002, auto-013, auto-021, auto-033).
- Misleading explanation: 3 (swe-027, swe-034, auto-023).
- Bad code: 0 (all 38 snippets run and match their keys).
- Length bias: 12 (auto-005, 006, 011, 013, 018, 020, 024, 026, 030, 035, 036, 039). auto-013 also appears under ambiguous.
- Replaced: 1 (auto-037).
- Distinct ids changed: 19 (swe 2, auto 17). No correct_index changed. Index use: swe {0:13, 1:13, 2:12, 3:12}, auto {0:12, 1:13, 2:12, 3:13}.

## Length bias (correct option is the unique longest / unique shortest)

| file | before | after |
|---|---|---|
| swe.json | 14 / 3 | 14 / 3 (no change needed) |
| auto.json | 2 / 25 | 3 / 12 |

## Verifier

`python3 verify_qbank.py data/qbank/swe.json data/qbank/auto.json --per-domain 50` prints PASS.
A whole-bank run (`data/qbank/*.json --expect 400 --skip-code`) also prints PASS, with no cross-domain near-duplicates.

## Notes, not changed

- auto-b1-007's explanation refers to "Option two" by position. That is accurate today because the app does not shuffle options (no shuffle in `src/`). It will break if option shuffling is added later.
- swe-b1-037 is acceptable: only one option is defensible. The stem's "dependency error" is slightly loose, because `npm ci` pins dependency resolution, so the real difference between the two builds is the machine and environment.
- auto-b1-031's explanation ("a bare cell address means the active sheet") does not hold for code in a sheet's own module in some apps. The stem's symptom makes the key unambiguous, so it was left as is.

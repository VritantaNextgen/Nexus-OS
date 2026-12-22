# Adversarial review: auto domain (enterprise productivity & automation)

Scope: every question in `data/qbank/auto-b2.json` to `auto-b5.json` (200), plus a spot-check of 10
questions from `data/qbank/auto.json` (batch 1, reviewed before): auto-b1-004, 005, 007, 010, 021,
024, 026, 035, 038, 042 (random sample, seed 7). Only `data/qbank/auto*.json` and this log were edited.

## How it was checked

- Each question was solved blind first, then compared with `correct_index`. No key disagreed.
- Code:
  - All 47 `run` records pass `tools/verify_runs.py` (Python 3.13, bash, SQLite).
  - Every other snippet that does not touch absolute system paths, remote hosts or the network was
    run in a throwaway temp directory, and its behaviour matched the stem (b2-011, 012, 017, 018,
    036, 042; b3-011, 012, 017, 018, 036, 037, 042; b4-010, 016, 017, 034, 041, 042; b5-004, 010,
    011, 017, 035, 036, 042, 043).
  - b2-005, b3-005, b3-048 and b4-047 were syntax-checked only (`bash -n`, through the gate) and
    reasoned through. The same goes for b2-006 (curl), b2-048 (crontab text), b4-005 (rsync to a
    remote host), b5-005 (ssh) and b5-049 (/mnt).
- Spreadsheet claims were run in LibreOffice Calc (headless) through a generated workbook:
  - ROUND(2.5,0) = 3 and ROUND(-2.5,0) = -3.
  - COUNTIF(B2:B6, ">"&E1) = 2 and COUNTIF(B2:B6, ">E1") = 0.
  - With 31 Jan 2024, A1+30 = 2024-03-01, and EDATE(A1,1) = 2024-02-29 (raw value 45351, a date serial).
  - 15 Mar 2024 is serial 45366, and "Due "&A2 gives "Due 45366".
  - COUNT/COUNTA/AVERAGE on b2-023's data give 3, 5 and 10. The SUMPRODUCT in b5-021 gives 40.
  - Google Sheets' ROUND help says a half rounds up "irrespective of sign; that is, 'up' and 'down'
    are in terms of magnitude", which agrees with Excel's documented away-from-zero rounding.
- b3-015 (DST): confirmed. 2024-03-09 12:00 EST plus timedelta(hours=24) is 2024-03-10T12:00-04:00,
  and the UTC difference is 23:00:00. The fact in the stem is correct: New York switched at 02:00
  on 10 March 2024. No change needed.
- b4-020 (COUNTIF): the claim is true in LibreOffice and matches Excel and Google Sheets criteria
  semantics. A quoted ">E1" is a text criterion, and no number satisfies it. No change needed.
- Giveaway scan: answer-length bias per file, plus absolute words (only, every, all, never, no,
  cannot, forever, any) that appear in all three distractors but not in the key.

## Changes

| id | problem found | fix |
|---|---|---|
| auto-b2-016 | Output contains non-ASCII (`cafÃ©`). Under a non-UTF-8 locale (for example C without locale coercion) the program crashes with UnicodeEncodeError, so the run record depended on the locale. Reproduced with `LC_ALL=C PYTHONCOERCECLOCALE=0 python3 -X utf8=0`. | Added `import sys` and `sys.stdout.reconfigure(encoding="utf-8")` at the top of the snippet, so the output bytes are UTF-8 under any locale. Re-tested under the ASCII locale, and the gate passes under `LC_ALL=C`. Explanation notes that the line only fixes output encoding. Key unchanged. |
| auto-b2-020 | Absolute words in all three distractors (every / any / no) and none in the key. | Key reworded to "...rounding only once by an explicit, documented rule" (89 chars, ties the longest distractor). |
| auto-b2-030 | Absolute words only in distractors (only / only / every). | Distractor 3: "every edit" changed to "each edit". |
| auto-b2-031 | App-dependent premise. The stem had redraw and calculation both "no longer" working after the macro died. Screen redraw is restored automatically when a macro ends in common desktop apps, so that half of the symptom is false or app-specific. The calculation-mode setting does persist after the macro ends, as a workbook/application setting in desktop apps. | Reworded in place to cover only automatic calculation: stem, all four options and the explanation now talk about the calculation mode. Same skill, Bloom level, type and key (index 3). |
| auto-b2-043 | Absolute words only in distractors (must / every / must). | Key: "each line" changed to "every line" (accurate), and "convert it to LF" to "convert to LF" (86 chars, mid-range). |
| auto-b3-005 | Absolute words only in distractors (every, must). | Distractor 1: "resolves every path" changed to "resolves paths". |
| auto-b3-025 | Absolute words only in distractors (every / every / only). | Distractor 1: "by hand every week" changed to "manually each week" (88 chars, ties the key, so the key does not become uniquely longest). Distractor 2: "every editor's" changed to "each editor's". |
| auto-b4-010 | Unversioned claim: "recent Python versions warn about positional count". | Explanation now names the version: Python 3.13 and later emit a DeprecationWarning when count is passed positionally (confirmed on 3.13). |
| auto-b4-012 | Absolute words only in distractors (every / never / only). | Distractor 0: "every log format" changed to "each log format". Distractor 2: "never have to change" changed to "can stay as they are". |
| auto-b4-021 | Factual error in the explanation: "many databases" round halves to even. PostgreSQL (numeric), MySQL (exact values), SQL Server and SQLite all round halves away from zero. The stem also asked about "a spreadsheet application" without scoping. | Stem: "in the common spreadsheet applications". Explanation: half-to-even is attributed to Python 3's built-in round() only, and "up in magnitude, whatever the sign" is added. The key (3 and -3) is verified in LibreOffice and in the Google Sheets docs, and is Excel's documented behaviour. |
| auto-b5-010 | Outdated error name. On Python 3.13 the traceback reads `re.PatternError: missing ), unterminated subpattern at position 6`, not `re.error`. Absolute words were also only in distractors (cannot / must / only). | Stem quotes the version-neutral message 'missing ), unterminated subpattern at position 6'. Explanation notes that 3.13 names the exception re.PatternError and keeps re.error as an alias. Key reworded to "Every metacharacter in the term is compiled as regex syntax; wrap the term in re.escape()". |
| auto-b5-012 | Absolute words only in distractors (any, only / only / every, no). | Distractor 0: "fix any differences only when" changed to "fix differences when". Distractor 3: "every pattern ... with no shared tests" changed to "each pattern ... without shared tests". |
| auto-b5-018 | Absolute words only in distractors (all / forever, cannot / any, no). | Key: "Normalise all fields, apply explicit match rules, ..." (91 chars, mid-range). |
| auto-b5-020 | EDATE returns a date serial number, so the "29 February 2024" answer depends on cell formatting. Confirmed: raw 45351 in LibreOffice. | Stem: "With the result cells formatted as dates, ...". Explanation adds that EDATE returns a serial. Claim verified in LibreOffice (2024-03-01 and 2024-02-29), and EDATE clamping to month end is standard across apps. |
| auto-b5-030 | Absolute words only in distractors (only, every / every / all, only). | Distractor 2: "every sheet's contents" changed to "the sheets' contents". Distractor 3: "all along and only now shows it" changed to "from the start and now shows it". |
| auto-b5-044 | Length giveaway: the key was the unique longest by 7 characters (93 vs 86) and the most qualified option. | Key: "Deduplicate errors, page only on impact thresholds, and review the rest on a dashboard" (86 chars, ties). |
| auto-b5-050 | Absolute words in all three distractors (every / every / all, every). | Distractor 0: "every start time" changed to "each start time". Distractor 1: "Move every job" changed to "Move the jobs". |
| auto-b1-007 | Positional explanation ("Option two reverses...") breaks if options are reordered. | Changed to "Swapping the two descriptions is the common mix-up." |
| auto-b1-010 | A complete code_trace program without a run record. | Ran it (prints `07 13`, matches the key) and added `"run": {"stdout": "07 13\n"}`. |

No `correct_index` was changed, and no option was reordered. Index use stays {0: 60, 1: 63, 2: 63, 3: 64}.

## Totals

- Questions reviewed: 210 (200 new: auto-b2 to auto-b5; 10 spot-checked from auto.json).
- Wrong keys fixed: 0.
- Ambiguous questions fixed: 2 (auto-b2-031 app-dependent premise; auto-b5-020 format-dependent result).
- Factual errors fixed: 4 (auto-b2-016 locale-dependent output; auto-b4-010 unversioned claim;
  auto-b4-021 database rounding claim; auto-b5-010 outdated exception name).
- Giveaways removed: 12 (auto-b2-020, b2-030, b2-043, b3-005, b3-025, b4-012, b5-010, b5-012, b5-018,
  b5-030, b5-044, b5-050). auto-b5-010 is also counted under factual errors.
- Other: 1 misleading explanation (auto-b1-007) and 1 run record added (auto-b1-010).
- Rewrites (question replaced): 0.
- Unchanged: 191 (210 reviewed minus 19 distinct ids changed).

## Gates

    python3 tools/verify_qbank.py data/qbank/auto.json data/qbank/auto-b*.json --per-domain 250
    questions=250 domains=1
      auto  n=250 bloom={'recall': 50, 'application': 75, 'debugging': 75, 'architecture': 50} idx={0: 60, 1: 63, 2: 63, 3: 64} code=103
    PASS

    python3 tools/verify_runs.py data/qbank/auto.json data/qbank/auto-b*.json
    ran 47 programs; 47/55 code_trace questions are checked by running
    PASS

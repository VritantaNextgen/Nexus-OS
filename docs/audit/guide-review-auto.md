# Guide review: auto.* (scripting, regex, data, spreadsheet, office, reports, debug, workflow)

Source: `data/guides/auto.json` (read-only). Read as a motivated beginner, topic by topic in file order. Every example's printed output was hand-traced against its code. Topic ids are the guide's own. Where a topic's skill was not given in my notes, I grouped it by content and say so in the section header.

## Scores

| Skill | Clarity (1-5) | Biggest improvement |
|---|---|---|
| auto.scripting | 3 | Make every printed output match its code (standard-streams, fail-fast-flags) and list the files each example needs. |
| auto.regex | 3 | Correct the regex-dialects table (`a\|b` row) and show a timed example for redos-and-html. |
| auto.data | 3 | Fix the python-numbers check and the python-lambda-comprehensions key mismatch so copied code runs. |
| auto.spreadsheet | 3 | Resolve the date-functions formula contradiction and define the range used by the HLOOKUP example. |
| auto.office | 3 | Use one placeholder syntax in mail-merge and add the missing imports for python-excel-files. |
| auto.reports | 4 | Correct the chart-design ratio and say which standard deviation the example computes. |
| auto.debug | 3 | Fix the using-a-debugger pipeline and the python-try-except example that hides errors. |
| auto.workflow | 4 | Add the missing systemd service file and remove the hard-coded "3 rows, total 295.5" claim from email-reports. |

Overall: the explanations are clear and the chapter structure is good. The main damage is examples whose printed output is wrong or unexplained, plus forward references to terms not yet defined. A learner who trusts an example's output will be misled, so output accuracy is the first fix.

## Cross-cutting issues

- **Forward references.** Terms are used before the topic that defines them. Examples: `$#` and `set --` in quoting-rules (defined later in bash-functions and script-arguments); heredoc `<<'EOF'` in script-arguments (introduced in read-and-heredocs); PATH in the shebang material (defined in environment-variables); IFS in the loops body (defined in the terms list); `$?` details in process-and-system-health; "signal" in process-and-system-health ("asks a process to stop politely (signal TERM)" before "signal" appears in its terms list).
- **Unstated prerequisites.** Several examples need something the topic never names: sqlite3 for idempotency-and-upserts (the body says "SQLite dialect" but no runner is named); the `requests` package for services-and-apis-from-scripts; `requirements.txt` and `job.py` for containers-packaging; a mail server for email-reports.
- **Missing files in examples.** navigating-filesystem, wildcards-globbing and dry-runs-safe-automation print a `main.sh` that the example never creates.
- **Code fence labels.** Python and SQL blocks are tagged `text` in services-and-apis-from-scripts, email-reports, systemd-and-workflow-tools and containers-packaging. Harmless to a reader, but it hides the language.
- **Body versus example.** Several bodies state a rule (dry runs, refusing empty variables, "no editor was needed", "same steps") that the example does not follow. These are listed per topic below.

---

## auto.scripting (clarity 3)

Topics: standard-streams, navigating-filesystem, wildcards-globbing, dry-runs-safe-automation, fail-fast-flags, read-and-heredocs, quoting-rules, bash-functions, script-arguments, environment-variables, shell-text-pipelines, exit-codes, aliases-history, archives, terminal-editors.

- **standard-streams**: the printed output omits the "warning" line that the code writes to stderr. `both >/dev/null` is shown as silencing everything, but stderr stays on the screen. The learner cannot predict what appears. Fix the output and say which stream `2>` redirects.
- **navigating-filesystem** and **wildcards-globbing**: the output lists `main.sh`, which the example never creates. Add the `touch main.sh` step or drop the file from the output.
- **dry-runs-safe-automation**: same `main.sh` problem as above.
- **fail-fast-flags**: the example `bash -c 'set -u; echo "value: $nothing"'` exits with status 1 and an "unbound variable" message, but the output says "code: 127". 127 means "command not found", so the number and the explanation are both wrong. Use the real status or change the example.
- **read-and-heredocs**: the body says a cron `read` "waits forever". Under cron, stdin is usually `/dev/null`, so `read` returns at once with end-of-file. Teach the mechanism (stdin is what `read` consumes) instead of the symptom.
- **quoting-rules**: `$#` and `set --` appear before they are defined (see cross-cutting).
- **script-arguments**: heredoc `<<'EOF'` is used before read-and-heredocs introduces it.
- **environment-variables**: PATH is used in the shebang material before it is defined here.
- **shell-text-pipelines**: the awk filter `'$3 > 90 {print $1}'` prints the first column, which is the id, while the prose presents the output as names. Check the column order against the prose. `NR>1` and `tail -n +2` are used without explanation; say they skip the header line.
- **exit-codes**: "telemetry" in the body is jargon that no term explains. Replace it with "the values a script reports about its runs" or define it.
- **aliases-history**: `shopt` is used with no explanation of what it changes.
- **archives**: `gzip -k` is used but never introduced. The tar mnemonic "create, extract, test, file" is misleading: `t` lists the archive's contents, it does not test it.
- **terminal-editors**: the body says the example "shows that no editor was needed", but the example itself uses nano and vim, and its output is empty. The body and the example contradict each other.

Verified, no issue found: shell-basics, file-operations, reading-files, pipes, find, xargs, bash-variables, bash-conditionals, bash-loops (except the forward reference above), environment-variables (except PATH ordering).

---

## auto.regex (clarity 3)

Topics: regex-dialects, redos-and-html, regex-literals, regex-lookaround, grep-tool. Also verified: re module, character-classes, quantifiers, anchors, escaping, groups, greedy-lazy, flags, sed.

- **regex-dialects** (table): the row "a or b" shows `a\|b` in the ERE and PCRE columns. In both dialects alternation is written `a|b`. In ERE and PCRE, `\|` matches a literal bar. A learner who copies the table will search for the wrong thing.
- **redos-and-html**: the example prints `2**n` values but never shows a slowdown. The topic is about time, so add a timed run (or a count of backtracking steps) so the learner sees the blow-up.
- **regex-literals**: "the engine turns the pattern into a state machine" is oversimplified. Backtracking engines, such as Python's `re` and PCRE, do not work that way, and the topic goes on to explain backtracking. Say which engine the claim describes.
- **regex-lookaround**: the summary line "Lookahead (?= ?!)" is garbled. The two forms are `(?=...)` (positive) and `(?!...)` (negative). Write them intact.
- **grep-tool**: the trace describes "a 4-line log with two ERROR lines", but the example log has one uppercase ERROR. Make the trace and the log agree.

Clarity note: the regex topics are otherwise well sequenced, and the greedy/lazy and anchors explanations are easy to follow.

---

## auto.data (clarity 3)

Topics: python-numbers, python-lambda-comprehensions, pandas-load-inspect-select, validation-and-quarantine, duplicates, etl-pipeline, import-export-apis, python-classes. Also verified: csv-format, json, encodings, collections, generators, datetime, csv-json modules.

- **python-numbers** (check, "why"): the explanation says "The last option gives about 101", but `float('10'+'1')/1.1 + 1` evaluates to about 92.8. The stated answer is wrong for the expression shown. Recompute and correct.
- **python-numbers** (body): "Strip spaces first: int(\" 7 \") actually works" is self-contradictory. The sentence tells the learner to strip, then says stripping is unnecessary. Choose one rule and state why.
- **python-lambda-comprehensions**: the body uses `lambda r: r["amount"]`, but the example's rows use the key "amt". Copied code raises a KeyError. Use one key name.
- **pandas-load-inspect-select**: the body says the plain-Python example performs "the same steps" as `head`, `info` and `describe`. It does not: it prints raw values and computes none of the summaries. Either name what it omits or drop the claim.
- **validation-and-quarantine**: the example uses the one-liner `(quarantine if reason else good).append(...)`. The conditional-as-target idea is never introduced, so the line is unreadable to a beginner. Show the same logic as a plain if/else first.
- **duplicates**: the text says `keep="last"` means "latest". That holds only if rows are in chronological order, which the body does not say. Add the condition.
- **etl-pipeline**: the body shows `VALUES (?, ?)` (two placeholders), but the example inserts three columns. Make the placeholder count match.
- **import-export-apis**: the example uses a JSON "status" field to imitate an HTTP status code. Real APIs return HTTP status codes, and the example teaches a pattern that will fail against a real service. Say it is a toy, or show a real status.
- **python-classes**: the example uses a `Report` class that is never defined. Define it or show the snippet as partial.

Verified, no issue found: csv-format, json, encodings, collections, generators, datetime and the csv/json modules, apart from the items above.

---

## auto.spreadsheet (clarity 3)

Topics: date-functions, lookups-vlookup, last-row-and-speed. Also verified: formulas, cells, IF, conditional sums, INDEX-MATCH, text, errors, sort, merged cells, names, numeric, dynamic arrays.

- **date-functions**: the body says "=B2-A2 for 09:00 and 17:30", but the example uses `=(D2-C2)*24`. Two formulas for the same job, and only one matches the body. Pick one, explain the factor of 24 (a day is 1.0 in spreadsheets), and make the body and example agree.
- **lookups-vlookup**: the HLOOKUP example references the range F1:H2, which the example never fills. The output "5" cannot be predicted from the sheet shown. Add the range contents or the expected result.
- **last-row-and-speed**: the output is empty, and the example writes `lastRow-1` into F1 with no explanation of why. A learner cannot tell whether the formula worked. Show the value that lands in F1.

Clarity note: the lookup comparison (VLOOKUP, then INDEX-MATCH, then XLOOKUP) is well ordered and easy to follow, apart from the range problem above.

---

## auto.office (clarity 3)

Topics: mail-merge, python-excel-files, protect-and-share, xlsx.

- **mail-merge**: the body uses `{name}` placeholders, but the code uses `$name`. A beginner does not know which to type. Use one syntax throughout.
- **python-excel-files**: the code uses `Font` without importing it from `openpyxl.styles`. The example will raise a NameError. Add the import.
- **protect-and-share** and **xlsx**: the text says "spreadsheets are binary", which conflicts with import-export's statement that an .xlsx is "a zipped bundle of XML". Both can be true (the zip container is binary, its parts are XML), but the guide should say so once and not contradict itself.

Clarity note: the mail-merge steps are good; the placeholder mismatch will make the first attempt fail.

---

## auto.reports (clarity 4)

Topics: chart-design, averages-and-statistics. Also verified: the rest of the reporting material.

- **chart-design**: the body says a bar at 98 against 100 is shown truncated at 97, and calls that a "2-to-1" difference. The trace and the example say "three times". The ratio is computed from the axis, and the two figures do not agree. Show the arithmetic once: the visual ratio depends on the axis baseline.
- **averages-and-statistics**: the example uses `pstdev` (population standard deviation), but the text says "stdev" and cites the spreadsheet's STDEV function, which is the sample standard deviation. The same data gives two different results. Say which one the example computes and why.

Clarity note: the report chapters are the strongest of the auto set. The two problems are numeric and easy to fix.

---

## auto.debug (clarity 3)

Topics: using-a-debugger, print-log-debugging, writing-logs, python-try-except, linux-troubleshooting. Also verified: tracebacks, reproduction, hypothesis, git, bisect, rubber-duck, bug classes, assertions.

- **using-a-debugger**: the example pipeline `grep -v '^>'` removes lines starting with `>`. The example's own output shows lines like `> calc.py(4)mean()`, which the pipeline would delete. The printed output does not match the command. Fix the filter or the output.
- **print-log-debugging**: the example writes a `DEBUG` line to stderr, but that line is not in the predicted output. Include it, or say it goes to stderr and is hidden in this view.
- **writing-logs**: the body says the example uses a timestamp format, but the example's format has no timestamp. Either add one or correct the sentence.
- **python-try-except**: the first example sets `value = 0` silently when an error occurs. That contradicts the topic's own rule 6 (do not hide errors). A beginner will learn the wrong lesson from the first example. Rewrite it to re-raise or log, then show the silent fallback as the anti-pattern.
- **linux-troubleshooting**: the `chmod 000` example's output for `cat` is left out. As a normal user, `cat` prints "Permission denied"; as root, the read succeeds and prints nothing extra. Say which user the output assumes. Also, the body calls these "read-only checks", but the example creates and changes files. Correct the word "read-only" or change the example.

Clarity note: the debugging method (reproduce, hypothesise, bisect) is clear. The problems are in the example outputs, which a learner checks against their own run.

---

## auto.workflow (clarity 4)

Topics verified in earlier passes: cron, DAG ordering, retries with backoff. Topics read in this pass: idempotency-and-upserts, lockfiles, alerting-and-monitoring, process-and-system-health, services-and-apis-from-scripts, email-reports, backups-housekeeping, systemd-and-workflow-tools, containers-packaging.

- **idempotency-and-upserts**: the SQL example's output (`3|230`, then the three rows) is correct when traced. The guide never says how to run the SQL (sqlite3 or a Python `sqlite3` session). Add the runner. The check ("Upsert keyed on the order id") is correctly keyed.
- **lockfiles**: the example's first `mkdir "$lock"` runs outside `run()` with no comment, which is why the first call prints "skipped". Add a comment. The output is otherwise correct (`second run: skipped, already running` then `third run: running`). The body's "exit quietly" versus the example's printed message is a small mismatch, not an error.
- **alerting-and-monitoring**: the body refers to "the scheduler's failure hook" with no explanation. The example checks timestamps for staleness, which is the heartbeat idea, but never names a monitor. The `%d` format applied to a float (`age.total_seconds() // 3600`) works but will surprise a beginner; use `int(...)`. Output traces correctly.
- **process-and-system-health**: the example's output (`exit status: 143`, `disk has room`) is correct in bash. `free -h` and `uname -a` are Linux-specific; `free` does not exist on macOS. The "disk full" branch fires only when free space is exactly 0, so the check is weaker than the prose suggests. Use a threshold.
- **services-and-apis-from-scripts**: the body says the example "uses a pretend response so that it works offline". The example has no response object and no call to `requests`; it only maps status codes to decisions. The claim does not match the code. The decision logic itself is correct.
- **email-reports**: the example's subject line is "Daily orders: 3 rows, total 295.5", but the attachment it builds contains one data row (`1,120.5`). The summary is hard-coded and does not match the data. A learner will copy this as if the subject were computed. Compute the subject from the rows. The smtp snippet uses `user`, `password` and `msg` without defining them; say they are placeholders.
- **backups-housekeeping**: the body says to run the delete "in dry-run mode" first and to "refuse to run if [the variable] is empty". The example does neither: it deletes directly and has no empty-variable check. Also, `ls backups | wc -l` counts every entry, while the deletion uses the glob `backup-*.tar.gz`. If an unrelated file is in the folder, the count and the deletion disagree. Output traces correctly otherwise.
- **systemd-and-workflow-tools**: the body says a job "has two small files: a service and a timer", but the example shows only the timer. A timer alone starts nothing. Add the matching `backup.service` file. The body's "cron ... no log of past runs by default" is oversimplified: cron usually logs job starts to the system log. The check ("Persistent=true") is correct.
- **containers-packaging**: the body says an image is "the saved recipe-built package", which is unclear. The advice to "Pin versions (`python:3.12-slim`...)" is imprecise: a tag like `3.12-slim` moves as patch releases ship. Pin the full version or an image digest. The example needs `requirements.txt` and `job.py`, which the topic does not mention.

Clarity note: the new workflow topics are well sequenced. The fixes are one missing file, one hard-coded claim, and one dry-run rule the example does not follow.

---

## Verified, no issue found (sample)

Across the eight skills, these were traced and found correct: most check answers and their "why" lines, standard file operations, pipes, find, xargs, bash conditionals and loops, the re module and its character classes, quantifiers, anchors, escaping, groups, flags, sed, spreadsheet formulas and lookups (apart from the items above), macros, VBA, the security material, cron and DAG ordering, retries, bisect and git, and the idempotency, lockfile and process examples noted above.

## Summary

1. Eight skills reviewed; clarity scores: scripting 3, regex 3, data 3, spreadsheet 3, office 3, reports 4, debug 3, workflow 4.
2. Most damaging: wrong or unpredictable printed outputs in examples (standard-streams, fail-fast-flags, using-a-debugger, last-row-and-speed, lookups-vlookup).
3. Concrete contradictions to fix first: python-numbers check (101 vs 92.8), date-functions (B2-A2 vs *24), mail-merge (`{name}` vs `$name`), chart-design ratio, averages-and-statistics (pstdev vs stdev).
4. Workflow gaps: systemd-and-workflow-tools has no service file, email-reports hard-codes "3 rows, total 295.5" over a one-row attachment, backups-housekeeping does not follow its own dry-run rule.
5. Cross-cutting: fix forward references (quoting-rules, script-arguments, environment-variables) and name the runner each example needs (sqlite3, requests, Docker).

# Beginner test: auto (Automation & Scripting)

Tester: Team B beginner. Scope: all 8 `auto` skills from `data/curriculum_graph.json` (`t`, `aha`, `mis`) and the lesson text in `site/lessons/auto.js` (`title`, `hook`, every step caption `x` in order, and the Break-it caption). I judged the drawings only through their captions, so a point marked as "the caption refers to X" may be clearer on screen. Prerequisites outside this domain (`prog.control`, `swe.testing`, `os.fs_admin`) were not read, so terms they would teach count as undefined here. Step numbers below are 1-based.

Scale: 1 = cannot follow at all, 5 = a beginner can follow and act on it.

---

## auto.scripting: Scripting with shell & Python

Clarity: **3**

Terms used without definition: shell (the word is never defined), prompt, `$` (as in `$dir`, `$f`, `$?`), quotes as a grouping rule, expands, glob (the `*` in step 3 is never named), exit code, `||`, body (of a loop).

Promise not kept: the title and the `mis` list both say Python, but no caption and no line of the lesson mentions Python. The lesson is shell only, and the misconception "Shell and Python quote strings the same way" is never addressed.

First sentence where I got lost: "for f in * expands to every name in the folder and runs the body once per name, with $f set to it." "Expands", "body", and the `*` are all undefined, and the step does not say that `*` means "every file name" or that `$f` is the loop variable.

Missing:
- How to run a script at all: the file name, how to make it executable, and the command that starts it.
- A definition of `$` and `*`, and one line that says what `$?` holds after a command.
- The Python version of the same loop, which the title promises.
- The misconception "works once works on any machine" is not answered. Nothing says what differs between machines (paths, shells, permissions).

Three questions nothing answers:
1. How do I run this file, and what do I type first?
2. What is the Python equivalent of the `for f in *` loop?
3. What does the `$` sign mean, and why do the quotes around `"$dir"` matter?

---

## auto.regex: Text processing & regular expressions

Clarity: **3**

Terms used without definition: state machine, state, compiles, double circle (a picture cue, not explained in text), character class (`[ao]`), quantifier, greedy, lazy, match, `\d`, `+`, `?`, `.` (the dot), backtrack (the step describes "gives characters back" but does not name the process), the brown bar and red marks (visual cues).

First sentence where I got lost: "c[ao]t compiles to four states joined by arrows." The bracket syntax `[ao]` is never explained, "compiles" is undefined, and the reader is not told why there are four states rather than three characters. It is the first sentence of the skill and the count is not explained.

Missing:
- A syntax table: `.`, `*`, `+`, `?`, `[...]`, `\d`, and what each means in one line.
- A runnable example in one tool (grep, Python `re`, or a text editor), so the reader can test a pattern.
- A plain difference between a match at one position and a search through the whole text. Step 2 says "it tries every starting point" but never says "search".
- Two of the three misconceptions are not answered in the captions: "Regex can parse any HTML correctly" and "Regex syntax is the same in every tool". The second one matters because grep and Python differ in small ways.

Three questions nothing answers:
1. What is the difference between `*` and `+`, and when would I use `?` on its own?
2. Why does the same pattern work in one tool and fail in another?
3. Why can't I use regex to pull values out of HTML?

---

## auto.data: Data formats & ETL: CSV, JSON & cleaning

Clarity: **3**

Terms used without definition: ETL (in the `aha` only; the step titles use its stages, but the acronym is never expanded in the lesson), parser, field, schema, type, null, quarantine (explained by "set aside with a reason"), dedupe, trim (explained), load, row, station (a metaphor for one step).

Promise not kept: the title says "JSON", and the lesson never shows or describes JSON. The misconception "JSON keeps dates as dates" is not addressed either, and "Cleaning data is a one-time job" is not answered in any caption.

First sentence where I got lost: "Ids must be whole numbers and amounts must be numbers; an empty city becomes null." "Schema" has not been defined, "null" is not explained, and the step does not show the schema as a table. Without a visible list of the columns and types, the reader cannot check Dara's row against it.

Missing:
- The actual file text before and after cleaning: five lines of `orders.csv` shown as text, so the reader can see the quotes, the spaces and the duplicate.
- A definition of schema as "a list of column names and the type each value must have", with one example.
- A definition of null as "no value, recorded on purpose", with one example beside the empty city.
- A small JSON example, so that the reader can compare it with CSV and see why dates and types differ.

Three questions nothing answers:
1. How is a JSON file different from a CSV file, and when do I use each?
2. Where does the schema come from, and who decides what counts as a valid amount?
3. Once I fix Dara's amount, does her row go back into the table automatically?

---

## auto.spreadsheet: Spreadsheet formulas & lookups

Clarity: **3**

Terms used without definition: formula, `=` as the start of a formula, `*` and `+` in formulas, `$` (used in step 1 and explained only in step 5), range, dependency graph (defined by example), merged cell (in the misconceptions only), VLOOKUP (in the misconceptions only), lookup (in the title and in the `tel` label `lookup_built`, but never explained).

Promise not kept: the title says "lookups", and no caption teaches a lookup. The skill never explains how to find a value in another table by a key, so a beginner who finishes it cannot build a lookup. The two misconceptions about VLOOKUP and merged cells are not answered either.

First sentence where I got lost: "D2 holds the recipe =B2*C2*(1+$F$2): price times quantity plus tax." The formula uses `$` and `*` before the lesson explains either. The reader meets `$F$2` in step 1 and the explanation only arrives in step 5, so the sentence cannot be followed on its own.

Missing:
- A worked lookup example (for example, finding a price from a product code with a lookup formula), since the title and the `tel` event both promise one.
- A definition of `$` on first use, not in step 5.
- A short explanation of why a merged cell breaks sorting and copying, since the misconception is listed.
- A before-and-after of the copy-down step with the actual formulas in the cells, so the reader can check the B2-to-B3 shift.

Three questions nothing answers:
1. How do I find a price in one table from a product code in another table?
2. Why do my totals show 0 when the formula looks right?
3. Is `F$2` (only the row is pinned) ever useful, and how is it different from `$F$2`?

---

## auto.office: Office automation & macros

Clarity: **2**

Terms used without definition: macro (defined in the hook, not in the captions), object model, workbook, sheet, range, property (`Value`, `Fill`), recorder, `End(DOWN)`, `Workbooks("sales")`. The language is never named.

First sentence where I got lost: "for c in sheet.Range("A2:A10") hands the loop one cell object at a time." The code mixes two syntaxes. The dot-and-brackets style of `app.Workbooks("sales")` and `.End(DOWN)` is not the style of `for c in`. The lesson never says which application or language it is describing, so the reader cannot tell which syntax to type.

Missing:
- The name of the language and the application (for example, a spreadsheet's built-in macro language), and where its editor is opened.
- A complete, runnable macro for the flagging example, with the loop written in the language's own loop syntax.
- The step-by-step for turning on the recorder and turning on macros in a file. The misconception "Macros are safe to enable in any file" is not answered, so a beginner has no warning about security.
- A reason why automation pays off for small tasks, since the misconception "Automation only pays off for huge tasks" is not addressed.

Three questions nothing answers:
1. Where do I type this code in the application?
2. Why does the recorded macro stop at row 10, and how do I see the code it wrote?
3. Is it safe to turn on macros in a file someone sent me?

---

## auto.reports: Reports, pivot tables & charts

Clarity: **2**

Terms used without definition: pivot table (defined by example in the hook), GROUP BY (named in step 2, and the reader is not told it is SQL), aggregate, aggregate function, SELECT list, source data, field, Count, Sum, Average (named but not defined beyond step 3), tray and beam (metaphors), Total row.

Promise not kept: the title says "charts", and no caption mentions a chart. The misconception "Pie charts suit any comparison" is never addressed, and the tracking tag `chart_type_matched` has no matching step.

First sentence where I got lost: "Count, Sum and Average are aggregate functions, the same ones you would write in a SELECT list." "Aggregate", "SELECT" and "list" are undefined, and the reader is pointed to a SQL concept that the lesson never explains. This is the first time SQL is mentioned.

Missing:
- A definition of aggregate as "one number that summarises many rows", with a single example, such as sum of 3 amounts.
- A plain definition of GROUP BY, or a note that it is a database term. The reader needs a sentence, not a second lesson.
- A chart step: which chart suits a part of a whole, a comparison, and a trend. Pie charts are the misconception, so the lesson should show one bad choice.
- The average-of-averages point is good, but the misconception "An average tells the whole story" is only partly covered. Nothing mentions the median or the spread.
- The beam in step 5 needs a sentence saying what it is for. As written, "each pile weighs as many orders as it holds" is hard to parse.

Three questions nothing answers:
1. Which chart type should I use for parts of a whole, and why not a pie?
2. What is the median, and when should I use it instead of the average?
3. If I have never written SQL, what does GROUP BY mean for me?

---

## auto.debug: Debugging & troubleshooting

Clarity: **3**

Terms used without definition: reproduce (defined by example), hypothesis, bisect, checkout, commit, release, suspect (used for commits), guest flag, rounding (a suspected cause, never explained), log2(n) (in the step title; the caption explains it with "Halving 16 suspects takes 4 tests"). The git command is named only as "git bisect".

First sentence where I got lost: "Rounding was not it: still 108. Forcing the guest flag off gave 120." The reader does not know why rounding was suspected, what the guest flag controls, or where the 108 and 120 come from. The test's inputs are never shown, so the reader cannot judge the hypothesis.

Missing:
- The short test code behind the checkout example, with its inputs and the two expected numbers, so the reader can run the same experiment.
- A definition of bisect and a sample command sequence (the `good` and `bad` marks, then the result).
- The three misconceptions are not answered in any caption: "Print statements everywhere is the fastest route", "The bug lives where the error appears", and "Works on my machine means fixed". Print statements are never mentioned, and the debugger is not mentioned either.
- A note on what to do when the test is flaky, since "reproduce on demand" depends on it.

Three questions nothing answers:
1. What do I do when I cannot make the bug happen on demand?
2. Should I use a debugger with breakpoints instead of print statements, and how?
3. What if the bisect test itself gives different answers on different runs?

---

## auto.workflow: Workflow orchestration & scheduled jobs

Clarity: **3**

Terms used without definition: DAG (in the `aha` and step 1 as the concept, never expanded, so the reader cannot search for it), cron, scheduler, backoff (defined by example), retry, upsert, keyed, idempotent (named in the `tel` label and the misconception list), downstream, alert, load (a pipeline term, not defined here), fetch.

First sentence where I got lost: "An upsert keyed on order_id writes the same rows again, so the retry changes nothing." "Upsert" and "keyed" are both undefined, and the earlier sentence in the same step, "the first attempt wrote its rows before the connection dropped", does not say what writing twice would do without the upsert.

Missing:
- A definition of DAG in one line, with its full name: directed acyclic graph.
- A definition of cron and a sample schedule line (for example, the one for 02:00 every night) so the reader sees the syntax behind the "At 02:00 the schedule fires" caption.
- A definition of upsert as "insert the row, or update it if the key already exists", with a three-line example.
- A note on how the alert reaches a person (email, chat, or a dashboard), since "an alert goes out" is the whole point of step 4.

Three questions nothing answers:
1. What does `0 2 * * *` mean in cron, and how do I write one?
2. How does the job tool know which job depends on which?
3. Is a retry the same as running the job again tomorrow, and which one do I set?

---

## Summary: auto

Clarity scores: auto.office 2, auto.reports 2, auto.scripting 3, auto.regex 3, auto.data 3, auto.spreadsheet 3, auto.debug 3, auto.workflow 3.

Five weakest, using clarity first, then a title promise the lesson does not deliver, then misconceptions the lessons never answer:
1. **auto.reports**: clarity 2; the title promises charts and none appear, and the pie-chart misconception is never answered.
2. **auto.office**: clarity 2; the language is never named, and the loop syntax mixes styles.
3. **auto.scripting**: clarity 3; the title promises Python, which never appears.
4. **auto.spreadsheet**: clarity 3; the title promises lookups, which are never taught.
5. **auto.data**: clarity 3; the title promises JSON, which is never shown.

Next in line: auto.debug (three misconceptions unanswered), then auto.regex (two unanswered), then auto.workflow (clarity 3, no gap in promises or misconceptions).

Most common problem across all eight skills: **undefined jargon**. Every skill uses at least three terms that its own lessons never define, and in most of them the first undefined term appears in the first or second sentence of the step that matters most. The second most common problem is a title or misconception that the captions never deliver: three skills promise a tool or language (Python, JSON, lookups) that is absent from the lesson text, and two more leave misconceptions unanswered.

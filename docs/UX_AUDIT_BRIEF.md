# UX audit brief (10 Dec)

The owner asked: look at everything with fresh eyes, photograph it, and say what is missing and whether a
student can really study from it. You are one auditor with one area. You are a demanding student AND a
senior product reviewer. Be concrete and honest; praise is not needed.

## How to look
- The built app is in `dist/` (run `python3 tools/build.py` only if `dist/index.html` is missing).
- Take screenshots with `python3 /tmp/audit/shot.py OUTDIR WIDTH STEPS...` (read its docstring). Use
  OUTDIR `/tmp/audit/<your-area>/`. **Phone first: 390 wide**, then 1280, and dark mode (`--dark`) for the
  key screens. Use `--full` for long pages. To find routes, buttons and selectors read `site/app/25-shell.js`
  (parseRoute), `site/index.html` and the module for your area in `site/app/`.
- **Open every screenshot with the Read tool and really look at it** before judging. Interact: click the
  buttons a student would, type in inputs, play a level, answer a question, go back.
- Judge as a student: Do I know where I am, what to do next, and how to get back? Can I read it
  comfortably on a phone (text size, contrast, cramped or cut-off or overlapping text, tiny tap targets,
  sideways scrolling)? Does the content actually teach (is something a beginner needs missing, confusing,
  out of order)? Do pictures load and fit? Is anything broken, empty, slow, or a dead end? Is progress
  visible and motivating? Is it consistent with the rest of the app?

## What to write
`docs/audit/ux-<your-area>.md`:
1. A 5-line verdict: can a student study from this area today? What is the single biggest obstacle?
2. A table of findings, most serious first: `ID | P0/P1/P2 | where (route, width, theme) | what is wrong |
   screenshot file | suggested fix`. P0 = broken or blocks learning; P1 = a real student would stumble or
   leave; P2 = polish. Only report what you saw in a screenshot or reproduced; no guesses.
3. "Missing": things a student would expect that do not exist.
4. "Good": at most 5 lines on what works and must not be broken.

Do not edit any file except your report. Do not commit. Keep the final message to a short summary:
counts by priority and the top 5 findings.

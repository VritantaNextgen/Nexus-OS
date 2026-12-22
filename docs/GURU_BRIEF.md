# Guru's path: brief for every author (14 Dec)

The owner wants every one of the 1,229 topics taught the way the greatest teacher would teach it: a guru who
starts from why the idea exists, builds the picture in the student's head, walks step by step, works
examples of rising difficulty, shows how it is examined and asked in interviews, and leaves the student with
practice and a few lines to carry for life. The existing chapter (`data/guides/<d>.json`: body, analogy,
example, mistakes, terms, check, summary) stays as it is. You ADD a second, deeper layer per topic.

## Where you write
One file per skill: `data/guru/<skill-id>.json` (e.g. `data/guru/dsa.trees.json`). You own only the files
for the skills in your prompt. Never edit `data/guides/*.json`. Read the topic you are deepening first
(its body, example, mistakes and check) so the guru layer builds on it, does not repeat it word for word,
never contradicts it, and uses the same terms.

```json
{"skill": "dsa.trees", "topics": {
  "<topic id exactly as in the guide>": {
    "first_principles": "markdown, 80-160 words: what problem forced this idea into existence, what life was like without it, what it costs",
    "intuition": "markdown, 60-140 words: the mental model or picture that makes it obvious; a different angle from the guide's analogy",
    "steps": ["markdown", "... 4-8 steps, each 30-110 words, that build the idea from nothing to complete, each step one new thing"],
    "examples": [
      {"title": "...", "level": "basic|exam|tricky", "problem": "markdown", "solution": "markdown, fully worked: every step and number shown",
       "code": {"lang": "python|c|cpp|java|javascript|bash|sql", "src": "complete runnable program", "output": "exact stdout"}}
    ],
    "exam_angle": "markdown, 60-160 words: how this is examined and asked: typical question forms, the trap examiners set, the one fact to have ready",
    "practice": [{"q": "markdown", "hint": "one line", "solution": "markdown, fully worked"}],
    "interview": [{"level": "basic|intermediate|senior", "q": "the question as an interviewer asks it", "a": "markdown model answer, 50-140 words: direct answer first, then why, then an example or number, then the trade-off or caveat"}],
    "remember": ["3-5 one-line takeaways a student can say from memory"]
  }}}
```

Counts per topic: 2-3 examples (at least one `basic` and one `exam` or `tricky`), 3-4 practice problems
(graded easy to hard), 3-5 interview questions (at least one beyond `basic`), 3-5 `remember` lines.
`code` is optional per example; use it where running code teaches (programming, DSA, OS, networks maths,
SQL, scripting), not for pure concepts. Code must run unchanged with the repo's runner (the same languages
and conventions as guide examples: see `tools/verify_runs.py` and a few guide examples), finish in under 5 s,
and print exactly `output`.

## How to teach (the guru's rules)
- Teach a beginner without boring an expert. Define every term the first time. Never "simply" or "obviously".
- Concrete before abstract: a small case with real numbers, then the general rule, then why it holds.
- Every number, trace, table, proof step and complexity is checked. Work examples out in a scratch script
  before writing them; for maths, recompute; for traces, run them.
- Exam angle is honest and general: the kinds of questions that are asked, not a named exam.
- Interview answers are what a strong candidate says, precise and current, with the caveat an interviewer
  listens for. No overclaims ("always", "guarantees") where practice varies.
- Brand neutrality: no university, exam board, certification, tutorial site, interview site or company
  product name. Open standards, protocols, languages and published algorithms are fine.
- Plain markdown only: **bold**, `code`, lists, small tables, fenced code blocks. No HTML.

## Gate
`python3 tools/verify_guru.py [skill-id ...]` (written by the guru UI builder; if it does not exist yet when
you start, validate with your own scratch checks against this brief and run the gate as soon as it appears).
It checks: every topic of your skills present with the exact ids, all fields and counts, word ranges, every
code example run and its output matched, markdown sanity, brand neutrality, and that interview questions are
not duplicated across topics. Your skills must PASS before you finish.

Work topic by topic, saving the file after each few topics (so nothing is lost), and run the gate as you go.
Do not commit. Final message: topics done, words written, examples run, anything uncertain.

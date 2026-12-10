# Guide writing brief

Nexus teaches each skill with an interactive lesson, a game, questions and a playground. What it lacks
is the written chapter a learner reads to actually understand: the clear, example-first explanation
the best tutorial sites give, page by page. You are writing it.

A coverage audit listed every topic the best free sources teach in your domain
(`docs/audit/coverage-<d>.json`). A beginner tester recorded where today's text loses a newcomer
(`docs/audit/learner-<d>.md`). Your guide must close both: **every audit topic taught**, and every
flagged undefined term, missing example and unanswered question resolved.

## Output
`data/guides/<d>.json`, one object keyed by skill id. If two writers share a domain, each writes a
part file `data/guides/<d>.part<k>.json` with only their skills; the lead merges them. Shape:

```json
{"<skill id>": {
  "intro": "2-4 sentences: what this chapter covers, why it matters, what the learner can do after.",
  "topics": [{
    "id": "binary-search",
    "title": "Binary search",
    "level": "core | important | advanced",
    "covers": ["exact topic strings from docs/audit/coverage-<d>.json"],
    "body": "the explanation, in the markdown below",
    "analogy": "one everyday picture that makes the idea stick",
    "example": {"lang": "python", "code": "...", "output": "exact stdout", "note": "optional one line"},
    "mistakes": ["a real mistake and why it is wrong", "..."],
    "terms": [{"term": "pivot", "def": "the element a partition step compares against"}],
    "check": {"q": "...", "options": ["...", "...", "...", "..."], "answer": 2, "why": "..."},
    "summary": "two or three sentences to remember"}]}}
```

## Coverage rule (the gate checks it)
- Every topic string in your domain's audit file must appear, word for word, in some guide topic's
  `covers`. Advanced topics included.
- One guide topic may cover several closely related audit topics (for example "SQL LEFT, RIGHT and
  FULL JOIN" covering three), but each must be really explained, not just named.
- Put each audit topic under the skill its `skill` field names, unless it plainly fits another
  skill of the same domain better.
- Aim for 8 to 20 topics per skill, in teaching order: foundations first, then what builds on them,
  advanced last.

## Writing rules
1. **Plain words first.** Write for a motivated beginner who has done the earlier skills.
   - Define every term the first time you use it, in the sentence, not later.
   - Short sentences, active voice. No filler, no hype.
2. **Example-first.** Each topic answers, in this order:
   - what it is (one sentence);
   - why it exists (the problem it solves);
   - how it works, step by step, with a small concrete trace (numbers, a table, a diagram in a table);
   - where it is used in real systems;
   - how it compares with the nearest alternative.
3. **Body length:** 150 to 450 words. Use the markdown the app renders:
   - paragraphs;
   - `inline code`, **bold**, `_italic_`;
   - `- ` lists and `1. ` lists;
   - pipe tables (`| a | b |` with a `|---|---|` row);
   - fenced code blocks with a language (```` ```python ````);
   - `### small heading`.
   No HTML, no links, no images.
4. **Examples run.**
   - Prefer JavaScript, Python or SQL (SQLite dialect): learners can open those in the playground with "Try it".
   - Use C, C++, Java or Bash where the topic is about that language or tool.
   - For HTML, CSS, YAML, config or spreadsheet formulas use `lang` html, css, yaml, text or formula; those are shown, not run.
   - Every JavaScript, Python, SQL, C, C++, Java and Bash example is executed by the gate, and `output` must match exactly. Run it yourself and paste the real output. Never invent output.
   - SQL output is each row's values joined by `|`, with NULL as empty.
   - Keep examples small (under 30 lines), deterministic, offline and safe: no network, no writes outside the current directory, no timing races.
5. **Mistakes:** 2 to 4 real beginner errors, each with the reason. Include the skill's three `mis`
   misconceptions where they fit, and answer each one explicitly somewhere in the chapter.
6. **Quick check:** one question that tests understanding, not recall of a phrase.
   - Four plausible options, one clearly right.
   - `why` explains the answer and the main trap.
7. **Accuracy:** facts must hold today (December 2026). Name versions when behaviour differs.
   - Security stays defensive: how attacks work, how to recognise them and how to prevent them, never step-by-step tooling against real systems.
   - No country-specific law.
8. **Brand neutrality:** never name universities, exam boards, certifications or the tutorial
   sites the audit used. Ordinary technology and product names are fine.
9. **Learner report:** for each of your skills, read its section in `docs/audit/learner-<d>.md` and
   make sure the guide fixes every point. Undefined terms belong in an early topic's `terms`, and the
   "questions nothing answers" get answered. Keep a short note of how you handled each point; put it in
   your final report, not in the guide.

## Gate (run until it passes)
    python3 tools/verify_guides.py <d>
Writers sharing a domain check their part first by merging it into a temporary full file, or run the
gate after the lead merges. The gate runs every example, checks every field and lists any audit topic
not covered.

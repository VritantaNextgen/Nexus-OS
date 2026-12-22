# Tests and interview prep: shared brief (14 Dec)

The owner asked for: placement-style mock tests, sectional mocks per island, a mini test per skill, coding
mock rounds, interview Q&A for every topic, 250+ coding problems, a mock interview mode and 500 aptitude
questions. This brief fixes the data contracts so content authors and UI builders can work in parallel.
Brand neutrality everywhere: no university, exam board, certification, tutorial or interview site, or
company name (write "a campus placement test", never a company's).

## 1. Sectional question bank `data/qbank2/<d>.json` (one author per island)
Exactly 100 new questions per island (800 total), same item schema as `data/qbank/*.json` (read one file),
ids `<d>-s-001` … `<d>-s-100`, `subtopic` a real skill id of that island covering every skill of the island
in proportion to its topic count, Bloom mix 20 recall / 30 application / 30 debugging / 20 architecture,
answer positions balanced, the right answer not the longest by habit (≤ 35%), code snippets that compile and
`run` records for code-trace items exactly like the existing bank, `remediation_sim_id` as in the existing
bank. No near-duplicates of the existing 2,000 (`tools/verify_qbank2.py` checks string similarity < 0.85
against both banks). These are held out of practice: they appear only in sectional and placement mocks.

## 2. Aptitude `data/aptitude/<part>.json`
`{"items":[{"id","section":"quant|logical|verbal","topic","difficulty":"easy|medium|hard","q","options":[4],
"answer":0-3,"why":"fully worked","check":"python expression or null","passage":"optional text for reading
comprehension (shared by several items via the same passage id)","passage_id":"optional"}]}`.
380 new items: quant 200 (`data/aptitude/quant.json`), logical 90 (`logical.json`), verbal 90
(`verbal.json`: reading comprehension, sentence correction, vocabulary in context, para-jumbles, fill in the
blank, critical reasoning). Together with the 120 in `data/interview.json` that makes 500. Same checking rules
as `tools/verify_interview.py` aptitude (every quant item has a `check`; positions ≤ 35%; longest-correct
≤ 35%). Gate: `tools/verify_aptitude.py` (written by the aptitude author who owns `quant.json`).

## 3. Coding problems `data/coding/<batch>.json` with hidden tests
`{"problems":[{ ...every field of an interview.json coding problem..., "signature":{"name":"solve",
"params":["nums","target"]}, "starter":{"python":"def solve(nums, target):\n    ...\n"},
"tests":[{"args":[[2,7,11,15],9],"expected":[0,1]}], "compare":"exact|unordered|float|set-of-lists"}]}`.
- At least 10 tests per problem (examples first, then edge cases: empty, one element, duplicates, negatives,
  limits, worst-case size within a 2-second budget in Python), args and expected JSON-serialisable.
- The reference `code.src` defines `solve` with the signature and passes every test under the stated
  `compare` rule; its `__main__` block still prints the examples as in interview.json.
- New batches: `data/coding/b1.json` and `data/coding/b2.json`, 85 problems each (170 new; with the 80
  existing that is 250), patterns spread so every pattern family reaches at least 10 problems overall,
  difficulty about 35% easy, 45% medium, 20% hard. Ids unique across interview.json and all batches.
- The existing 80 in `data/interview.json` get the same `signature`, `starter`, `tests`, `compare` fields
  (one author owns that edit).
- Gate: `tools/verify_coding.py` (owned by the b1 author): schema, ids unique across all sources, every
  reference solution passes every test (python3 -I, temp dir, timeout), examples print as stated, brand list.

## 4. Topic interview Q&A
Every topic's `interview` list in `data/guru/<skill>.json` (see `docs/GURU_BRIEF.md`).

## 5. What the app builds from these (UI builders)
- `#tests` hub: Placement mocks, Sectional mocks, Skill tests, Coding rounds, Mock interview, each with
  progress and best scores.
- Placement mock (6 papers): Quantitative 20, Logical 15, Verbal 15, CS fundamentals 20 (from qbank2,
  across islands), Coding 2 problems (one easy-medium, one medium-hard); 120 minutes with per-section
  timers shown; aptitude items used in placement papers are held out of the interview shelf's practice.
- Sectional mock: 3 per island × 30 questions × 40 minutes from qbank2 (90 of the 100; the other 10 per
  island go to placement papers' CS section with the rest drawn so no item repeats across any paper).
- Skill test: per skill, 15 questions from that skill's PRACTICE pool of the existing bank (not the held-out
  mock questions), 20 minutes, untimed option.
- Coding round: 3 problems (easy, medium, hard) drawn from the 250, 90 minutes, judged in the browser by
  running the hidden tests in Python (Pyodide, already used by the playground); results per test (passed,
  failed with input/expected/got, error, timeout).
- Mock interview: a track (an island, a skill, or a role such as "Software engineer", "Backend", "Systems"),
  then N questions one at a time from topic interview Q&A and concept questions, a timer per question, the
  student types (or speaks into their device's dictation) an answer, then sees the model answer and rates
  themself (Nailed it / Partly / Missed); a summary lists what to revise with links to the topic.
- All papers are assembled deterministically by `tools/make_tests.py` into `data/tests.json` and checked by
  `tools/verify_tests.py` (no item in two papers, held-out rules, section sizes, coverage of every skill
  across each island's sectional set, timers).

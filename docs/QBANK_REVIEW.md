# Adversarial review brief

You are the reviewer, not the author. Your job is to break questions before a learner does. A
question that survives you must have exactly one defensible answer, a correct explanation, and
nothing that lets a test-wise guesser win without the knowledge.

## Scope
Your domain's files in `data/qbank/`:
- `<d>.json` is batch 1. Review it fully for `db` and `os`; for the other domains it was reviewed
  before, so only spot-check 10 of its questions.
- `<d>-b2.json` to `<d>-b5.json` are new: review every question.

## For every question
1. **Solve it first, blind.** Read the stem, code and options, pick your answer and note your
   confidence, then compare with `correct_index`. If you disagree or hesitated between two options,
   work it out fully, running code where you can. Then:
   - the key is wrong: fix the key or the options;
   - two options are defensible: rewrite the weaker one into a clearly wrong but plausible distractor.
2. **Check every fact** in the stem, the options and the explanation against how things work today.
   Version-dependent claims must name the version or be removed.
3. **Run the code.**
   - Every snippet with a `run` record is checked by `tools/verify_runs.py`.
   - For code_trace questions without one, run the code yourself. Add a `run` record if it is a
     complete program; otherwise make sure the claimed behaviour is right.
   - Outputs that depend on timing, platform or undefined behaviour must not be asked for.
4. **Hunt for giveaways:**
   - the correct option is longer, more qualified or more technical than the rest;
   - the stem echoes a word only the right option shares;
   - absolute words only in distractors;
   - joke or impossible distractors;
   - grammar that fits only one option.
5. **Check the label.** The `bloom_level`, `type` and `subtopic` match what the question really
   tests.
6. **Check the explanation.** It says why the answer is right and why the tempting distractors are
   wrong, and it does not contradict the key.
7. **Keep it neutral:** no universities, exam boards or certification names, no country-specific
   law, nothing that teaches a working attack against real systems.

## Fixing
- Edit the question in place and keep its `id`. Prefer the smallest change that removes the
  problem. If a question cannot be saved, rewrite it on the same skill, Bloom level and type.
- The gates must still pass after your edits: Bloom counts per file, `correct_index` balance,
  longest/shortest-answer bias, coverage and near-duplicates. If you move a key to another position,
  rebalance by reordering options in another question of the same file.
- Log every change in `data/review/<d>.md`, as a table: id | problem found | fix. End the log with
  the totals: questions reviewed, wrong keys fixed, ambiguous questions fixed, factual errors fixed,
  giveaways removed, rewrites, unchanged.

## Gates (must pass at the end)
    python3 tools/verify_qbank.py data/qbank/<d>.json data/qbank/<d>-b*.json --per-domain 250
    python3 tools/verify_runs.py data/qbank/<d>.json data/qbank/<d>-b*.json

# Question bank brief: batches 2 to 5

The bank grows from 400 to 2,000 questions: 250 per domain. Batch 1 (`data/qbank/<d>.json`, 50 per
domain) exists. Batches 2 to 5 add 200 per domain, written as four files of 50:
`data/qbank/<d>-b2.json`, `<d>-b3.json`, `<d>-b4.json`, `<d>-b5.json`, with ids `<d>-b2-001` to
`<d>-b5-050`. Domains: prog, dsa, db, os, net, sec, swe, auto.

Read first: `data/curriculum_graph.json` (the 8 skill nodes of your domain, each with its `aha`
mental model and `mis` misconceptions), `data/qbank/<d>.json` (batch 1: match its schema and style,
and do not repeat its questions) and `tools/verify_qbank.py` (the gate).

## Schema (one JSON array per file)
`id, domain, subtopic, bloom_level, type, stem, code_snippet, code_lang, options[4], correct_index,
explanation, remediation_sim_id`, plus `run` on runnable code-trace questions (below).
- `subtopic` is a skill node id of the domain, e.g. `db.txn`.
- `bloom_level`: `recall`, `application`, `debugging`, `architecture`.
- `type`: `mcq`, `code_trace` (what does this code print or do), `scenario_debug` (a broken system,
  log, query or config: find the cause or the fix).
- `code_lang`: c, cpp, java, python, sql, bash, javascript, or null with no code.
- `remediation_sim_id`: the domain's game id (the gate tells you if it is wrong).

## Each file of 50
- Bloom: exactly 10 recall, 15 application, 15 debugging, 10 architecture.
- Every one of the domain's 8 skill nodes gets at least 5 questions in the file.
- `correct_index` close to even: each of 0 to 3 used 10 to 15 times.
- At least 8 `code_trace` questions and at least 10 `scenario_debug`.

## Quality, which the reviewer will attack
1. **Exactly one defensible answer.** If an expert could argue for a second option, rewrite it.
   Facts must hold today (current language versions, TLS 1.3, modern defaults). Skip version trivia.
2. **Distractors are real mistakes:** each wrong option should be what someone holding one of the
   skill's misconceptions would pick. No joke options and no "all/none of the above".
3. **No giveaways:**
   - The correct option should be the unique longest in under 30% of questions, and the unique
     shortest in under 30%.
   - Keep the options parallel in grammar and length.
   - Don't use absolute words ("always", "never") only in the distractors.
   - Don't let the stem echo words from the correct option only.
4. **Explanations teach:** say why the answer is right and why each tempting distractor is wrong,
   in 2 to 4 sentences.
5. **Level:**
   - Recall checks a concept that matters, not trivia.
   - Application gives numbers or a concrete case to work out.
   - Debugging shows a bug, log, query plan or symptom.
   - Architecture asks for a design trade-off a senior engineer would weigh, with one option clearly
     best under the stated constraints.
6. **Code questions:**
   - The snippet must compile or parse (the gate checks).
   - A `code_trace` snippet should be a complete program and carry `"run": {"stdout": "<exact
     output>"}`. `tools/verify_runs.py` compiles and runs it and checks the claim. Aim for 80% or more
     of your code_trace questions to carry `run`.
   - SQL output is each row's values joined by `|`, with NULL as an empty string.
   - Never invent an output: run the program and copy what it printed.
   - Avoid undefined behaviour unless the question is about it, and then don't ask for its output.
7. **Brand neutrality:** no universities, exam boards, certification or exam names. Ordinary
   technology names (Linux, PostgreSQL, TCP) are fine.
8. **No duplicates:** nothing within 0.85 similarity of any question in the bank, and no same idea
   asked from the same angle twice.
9. **Blind solve:** before saving a file, answer every question yourself without looking at
   `correct_index`. Fix any question where your answer differs or where you hesitated between two.

## Gates to run after every file (and fix until clean)
    python3 tools/verify_qbank.py data/qbank/<d>.json data/qbank/<d>-b*.json
    python3 tools/verify_runs.py data/qbank/<d>-b*.json
At the end, with all four files:
    python3 tools/verify_qbank.py data/qbank/<d>.json data/qbank/<d>-b*.json --per-domain 250
    python3 tools/verify_runs.py data/qbank/<d>-b*.json --min-share 0.8

# Content gaps wave (10 Dec)

A curriculum audit found subjects a computer engineering graduate needs that Nexus teaches only as
Algorithm Lab step-throughs, with no written chapter, plus a few inconsistencies. Each author below adds
topics to existing skills in ONE island file `data/guides/<d>.json` (you own that file alone; nobody else
edits it). Follow `docs/GUIDE_BRIEF.md` exactly (topic shape, voice, example rules: every example is run
by the gate and its output must match). The curriculum graph (64 skills) does not change.

Rules
- New topics use the existing shape. `covers` may be an empty list for topics beyond the audited syllabus
  (check how `tools/verify_guides.py` treats it; if the gate needs it, extend the gate minimally and say so).
- Topic ids must be unique across ALL islands. Your file also has ids that collide with other islands
  (the audit found 14 duplicates such as `recursion`, semaphores, race conditions, deadlock prevention,
  sql-injection). For each duplicate id present in your file, rename YOUR copy to a prefixed id only if a
  script shows no code/data refers to it by bare id (grep site/, data/, tools/); otherwise leave it and
  report. Where two islands teach the same thing, add a one-line cross-reference in the body ("also taught
  from the X angle in <skill title>") rather than deleting anything.
- Link the Lab: where a Lab algorithm exists for the topic (see docs/algo_catalogue.json), mention it in
  the body by its Lab name so the "Watch it run" link makes sense; if the algorithm's `skill` in the
  catalogue points at a different skill than the one your chapter lives in, report it (do not edit algos).
- Beginner-first: define every term, step-by-step worked examples with real output, 1 quick check per topic
  (answer positions varied, right answer not the longest by habit), common mistakes, summary.
- Brand neutrality: no university, exam board, certification, tutorial site or company product names.
- Gate: `python3 tools/verify_guides.py` must PASS for your island (others may be mid-edit). Run
  `python3 tools/balance_checks.py --help` to see how answer positions are balanced. Do not commit.
- Report: topics added (skill, id, title), ids renamed, gate output, anything uncertain.

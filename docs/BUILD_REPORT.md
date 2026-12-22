# Nexus: the paper world of CS, build report (10 Dec 2026)

- Live artifact: https://claude.ai/artifact/GLJrHam8KFTTSFWHWQeGSL. It can be installed as a desktop app from its menu.
- Website project: GitHub `VritantaNextgen/Nexus-OS`, branch `nexus-initial-build`, pushed and ready for a pull request into the default branch.

## What ships
- **The world:** one full-screen paper sky of 8 floating islands, now painted (day and night skies) with an OpenArt banner and icon for each island.
- **Eight island games:** Heap & Pointer Arena, Algorithm Forge, Query Dungeon & Locksmith, Kernel Command, Packet Router Tycoon, Zero-Trust Tower Defense, Pipeline Architect and Macro Factory.
  - Each has a sandbox, 3 to 6 challenge levels, win and loss states, and a loss reason that names the misconception.
  - Telemetry from a run feeds skill mastery.
- **64 skill rooms:**
  - an illustrated lesson you can step through and break;
  - a papercraft concept picture of the skill's mental model;
  - Resources (lectures, the free chapter to read next, a place to practise);
  - a code playground (JavaScript, SQL through PaperSQL, Python through Pyodide);
  - questions, tutor and notes.
- **Written chapters for all 64 skills:** 1,164 topics, over 320,000 words, in the Learn tab and on every static skill page (with a table of contents, so each topic is linkable and searchable). Each topic: explanation, analogy, a worked example with its real output and Try it, common mistakes, key terms, a quick check and a summary. The palette finds every topic.
- **2,000 questions:** 250 per island at 20/30/30/20 recall, application, debugging and architecture, with a Leitner review queue.
- **7 full-length mock papers:**
  - 112 questions and 120 minutes each; no question is shared between papers, and all are held out of practice.
  - Each paper is weighted towards algorithms and programming, and covers every skill of every island.
  - Section navigation, flags, resume after a reload, and a diagnostic that lists your most-missed skills and links to the island's game.
- **System Design Studio (8 Dec):** 61 chapters in 10 modules (about 32,000 words of main text, 247 estimates evaluated by the gate, 34 playable architecture diagrams, 241 drills), 18 case studies (about 29,000 words, 188 estimates, 33 diagrams, 97 drills) and 8 games. Each content file was written by one agent and reviewed by another, independent one (66 fixes, logged in `docs/audit/design-*-review.md`).
- **Algorithm Lab (7–8 Dec):** 451 step-through algorithms in 36 groups. For each group a writer built the algorithms and a spec, a validator wrote an independent Python reference from the spec alone, and a content editor checked every summary, complexity line and step note (audits in `docs/audit/algo-*`).
- **Storybooks, slides, sketchbook and welcome page (7 Dec):** 8 storybooks of 8 pages, Present mode for every skill, hand-drawn notes, 56 flowcharts, mind maps and thinking prompts, and a welcome page.
- **Art:** 894 OpenArt images. The artifact bundle takes them by teaching value under a fixed budget so it stays within an artifact's 512 files; the website has them all.
- **UX audit and fix wave (10 Dec):** eight auditors used the whole app as students, phone first, and reported 140 findings (`docs/audit/ux-*.md`). Every P0 and P1 was fixed by one owner per area: exams (confirm before finishing, unanswered reported as not attempted, per-question review), first screen and navigation, skill room, Studio diagrams on phones, Algorithm Lab player and search, games (sticky controls, How to play, guided first levels), sketchbook flowcharts and slides.
- **Study Path (10 Dec):** all 64 skills in prerequisite order, 3 levels, 8/16/24-week plans and goal tracks; "You need / Next" on every chapter; a revision sheet per island; an interview shelf (80 run-checked coding problems, 384 concept questions, 120 aptitude, 25 behavioural) and 24 projects.
- **New chapters (10 Dec):** theory of computation, compiler design, discrete mathematics, digital logic and architecture, ML maths and AI fundamentals, quorums and Raft, IaC and orchestration: 65 topics, each reviewed by an independent subject reviewer (`docs/audit/content-review-*.md`).
- **Content:** 128 lectures, 165 free book chapters (51 openly licensed), 79 practice places, 24 GitHub learning repos, 6 Git resources, 45 arXiv papers.

## How the questions were made and checked
1. Eight authors, one per island, wrote 200 questions each to `docs/QBANK_BRIEF.md`, in files of 50, with the gates run after every file.
2. Every code-trace program that claims an output carries a `run` record. `tools/verify_runs.py` compiles and runs it (C, C++, Java, Python, JavaScript, Bash, SQL) and checks the output: 370 of 420 code-trace questions, 434 programs in all.
3. Eight separate reviewers attacked each island's questions to `docs/QBANK_REVIEW.md`.
   - Coverage:
     - Databases and OS were reviewed in full (all 250 each, including batch 1).
     - The other islands had all 200 new questions reviewed and 10 batch-1 questions spot-checked.
   - Results:
     - 212 questions were fixed.
     - No answer key was wrong.
     - 94 fixes were for giveaways, chiefly batch-1 distractors padded with telltale filler.
     - 64 were factual corrections (current git, npm, TLS, certificate lifetimes, Python 3.13).
     - The rest removed ambiguity or framed undefined behaviour and timing honestly.
   - Logs: `data/review/<island>.md`.

## How the chapters were made and checked (6–7 Dec)
1. **Coverage audit.** For each island, an auditor built a reference syllabus from free tutorial indexes, course syllabi, textbooks and roadmaps (1,356 topics in all, in `docs/audit/coverage-<island>.json`). They then checked what Nexus actually taught. Before this work only about a quarter of core topics had real teaching; for example, programming had no lesson on loops, strings, exceptions or C#, and web had almost no HTML or CSS.
2. **Writing.** 23 writers produced the chapters to `docs/GUIDE_BRIEF.md`. `tools/verify_guides.py` rejects any island where a single audited topic is not taught, and it runs every example (C, C++, Java, Python, JavaScript, Bash, SQL), failing on any difference from the printed output.
3. **Beginner reading.** Eight testers read every island in order as newcomers (`docs/audit/guide-review-<island>.md`). They logged undefined terms, skipped steps, examples whose text and code disagreed, and wrong numbers.
4. **Editing and fact-checking.** Eight senior editors checked every reported issue, fixed the real ones (about 360), rejected the false alarms, and fact-checked each island independently. They found about 100 more errors, for example:
   - HSTS does not protect the first visit.
   - HTTP/3 was standardised in 2022.
   - CRC-32 does not catch every odd number of errors.
   - Python parses a whole file before running any of it.
   - MySQL cannot roll back TRUNCATE.
   - Linux now schedules with EEVDF.
   - The certificate-lifetime schedule now runs to 47 days in 2029.
5. **Guess-proof quick checks.** At first the right answer was the longest option in 52–80% of checks, and was bunched at one position. Distractors were rewritten as real misconceptions. The gate now keeps "longest" between 12% and 35% and caps any one position at 40%, and `tools/balance_checks.py` spreads positions evenly.

## Verification gates (all run on 7 Dec)
| Gate | Result |
|---|---|
| Curriculum DAG: 64 nodes, 84 edges, acyclic | PASS |
| Written chapters: 8/8 islands cover their full audited syllabus (1,356/1,356 topics); 1,114 examples executed and matched; quick-check bias limits | PASS |
| Question bank: 2,000, 250 per island, schema, Bloom mix, key balance, length bias, near-duplicates, code compiles (C under gcc-14 rules) | PASS |
| Code-trace programs run and print what they claim | 434 programs PASS |
| Mock papers: 7 × 112, no overlap, weights, Bloom per island, skill coverage, contiguous sections | PASS |
| Art: 98 assets, all generated and downloaded, no orphans, every id the app asks for exists | PASS |
| Starter programs against real runtimes | 64/64 skills |
| PaperSQL against SQLite | 2,484/2,484 |
| Game engines (determinism, purity, fuzzing, demo win/loss) | 8/8 |
| Every game level in the browser at 1100, 780, 390 px and dark mode | 0 problems |
| End-to-end on the website and artifact builds (now also: every one of the 64 chapters renders all its topics, quick check, Try it, palette finds topics) | 0 failures, 0 console errors |
| System Design content (`verify_design.py`): ids and order, estimates evaluated, diagrams valid, drill bias, related ids, brand neutrality | PASS |
| Algorithm Lab (`verify_algos.py --catalogue`): 451/451 built, determinism, purity, 30 seeds each, 17,141 reference comparisons | PASS |
| Sketchbook (`verify_notes.py`): 64 skills, 56 flowcharts well formed | PASS |
| Game engines and levels: 16 games, including the 8 System Design games | 0 problems |
| End-to-end, website build: every Lab player, every sketchnote, storybooks, slides, the Studio and its games | 331 checks, 0 failures, 0 console errors |
| Interview shelf (`verify_interview.py`): 80 solutions executed, aptitude answers checked | PASS |
| Flowcharts and sketch diagrams measured at 390 and 320 px (`verify_charts.py`) | 112 drawings, text ≥ 12 px |
| Studio diagrams measured at 390 and 320 px (`verify_design.py --render`) | 134 drawings, text ≥ 11.5 px |
| App states, including a broken or expired exam in progress | 0 failures on both builds |

## Fixed on 4–7 Dec
- Guide tables broke on a `|` inside code or an escaped `\|`.
- The brand gate flagged "Harvard architecture", which is a CPU design term and not a university reference.
- CI could not check out the repository: actions/checkout cannot fetch SHA-256 repositories. Every workflow now clones with git.
- PaperSQL's differential test now reports, rather than fails, the version-dependent differences of older CI SQLite builds.
- The palette ranked games, chapters and repos as NaN.
- Zero-Trust's challenge stage collapsed to 120 px.
- A game's on-screen event list kept the previous run's events.
- The map showed two suns once the painted sky loaded.

## 14–22 Dec: Guru's path, tests, interview prep, book reader
- **Guru's path** for all 1,229 topics in 64 skills; more than 3,100 code examples run and matched (`verify_guru.py`).
- **Tests hub**: 6 placement, 24 sectional, 64 skill tests, 22 coding rounds (`make_tests.py`, `verify_tests.py`). 800 new held-out questions (`verify_qbank2.py`).
- **Interview prep**: 250 coding problems with 3,414 hidden tests (`verify_coding.py`), aptitude 500 (`verify_aptitude.py`), mock interview.
- **Book reader** (`41-reader.js`): chapter or island, full screen, pages or scroll.
- **Review coverage**: the keys of all 800 sectional questions and the new aptitude sections were re-solved independently, with no wrong key found. Guru's path was read by a reviewer only for parts of the security, database, software-engineering and operating-systems islands (42 fixes, listed in `docs/audit/guru-findings.tsv`); the rest is checked by running its code, not by a second reader.
- **Not tested**: the Python judge against the real Pyodide download, and full screen on physical phones.

## Next
1. Redraw the lesson captions using what the chapters now teach (the learner reports in `docs/audit/learner-*.md`).
2. FSRS scheduling alongside Leitner.
2. Run records for the remaining 50 batch-1 code-trace questions.
3. More challenge levels driven by learners' most-missed skills.

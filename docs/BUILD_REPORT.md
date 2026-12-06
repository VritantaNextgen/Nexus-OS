# Nexus: the paper world of CS, build report (6 Dec 2026)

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
- **2,000 questions:** 250 per island at 20/30/30/20 recall, application, debugging and architecture, with a Leitner review queue.
- **7 full-length mock papers:**
  - 112 questions and 120 minutes each; no question is shared between papers, and all are held out of practice.
  - Each paper is weighted towards algorithms and programming, and covers every skill of every island.
  - Section navigation, flags, resume after a reload, and a diagnostic that lists your most-missed skills and links to the island's game.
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

## Verification gates (all run on 6 Dec)
| Gate | Result |
|---|---|
| Curriculum DAG: 64 nodes, 84 edges, acyclic | PASS |
| Question bank: 2,000, 250 per island, schema, Bloom mix, key balance, length bias, near-duplicates, code compiles (C under gcc-14 rules) | PASS |
| Code-trace programs run and print what they claim | 434 programs PASS |
| Mock papers: 7 × 112, no overlap, weights, Bloom per island, skill coverage, contiguous sections | PASS |
| Art: 98 assets, all generated and downloaded, no orphans, every id the app asks for exists | PASS |
| Starter programs against real runtimes | 64/64 skills |
| PaperSQL against SQLite | 2,484/2,484 |
| Game engines (determinism, purity, fuzzing, demo win/loss) | 8/8 |
| Every game level in the browser at 1100, 780, 390 px and dark mode | 0 problems |
| End-to-end on the website and artifact builds | 0 failures, 0 console errors |
| App states, including a broken or expired exam in progress | 0 failures on both builds |

## Fixed on 4–6 Dec
- CI could not check out the repository: actions/checkout cannot fetch SHA-256 repositories. Every workflow now clones with git.
- PaperSQL's differential test now reports, rather than fails, the version-dependent differences of older CI SQLite builds.
- The palette ranked games, chapters and repos as NaN.
- Zero-Trust's challenge stage collapsed to 120 px.
- A game's on-screen event list kept the previous run's events.
- The map showed two suns once the painted sky loaded.

## Next
1. FSRS scheduling alongside Leitner.
2. Run records for the remaining 50 batch-1 code-trace questions.
3. More challenge levels driven by learners' most-missed skills.

# Nexus: the paper world of CS, build report (4 Dec 2026)

- Live artifact: https://claude.ai/artifact/GLJrHam8KFTTSFWHWQeGSL (version 1796369043-5135). It can be installed as a desktop app from its menu.
- Website project: GitHub `VritantaNextgen/Nexus-OS`, branch `nexus-initial-build`, pushed on 4 Dec. The branch is ready for a pull request into the default branch.

## What ships: a learning world that works like an app
- **The world:** one full-screen paper sky of 8 floating islands. Drag to pan, scroll or pinch to zoom, select an island and the camera flies to it. Trees grow as you practise; threads show prerequisites. The page itself never scrolls.
- **Island panel:** beside the island on a laptop or a phone held sideways, a bottom sheet on an upright phone: progress, skills, prerequisite tree, the island's game.
- **Eight island games (new: seven of them).** Every island has an isometric paper simulation with a Sandbox and 3 to 6 Challenge levels. Each level has win and loss states, a score, and a loss reason that names the misconception. Clearing a level gives 150 XP the first time and +1 mastery fold to every skill whose telemetry the run proved.
  - Programming: **Heap & Pointer Arena**. Stack frames, heap blocks, leaks, dangling pointers, vtables.
  - DSA: **Algorithm Forge**. BFS, DFS, Dijkstra and A* on weighted terrain, side-by-side races, sorting and growth curves.
  - Databases: **Query Dungeon & Locksmith**. B+ tree splits, index or scan, isolation levels, dirty reads, lost updates, deadlock victims.
  - Operating systems: **Kernel Command**. CPU scheduling contracts.
  - Networks: **Packet Router Tycoon**. Switches, routers, cabling, subnets, MAC tables, ARP, headers rewritten hop by hop.
  - Security: **Zero-Trust Tower Defense**. Firewall rule order, injection and encoding, floods, certificate chains and pinning, MFA, least privilege.
  - Software engineering: **Pipeline Architect**. CI gates, test first, canaries and rollback, load balancing, caching, circuit breakers, idempotency.
  - Automation: **Macro Factory**. Belt pipelines that clean, look up, pivot and chart messy data.
- **Code playground (new):** every skill's Practise tab can run a starter program and edit it, saved per skill:
  - JavaScript runs in a throwaway worker with a time limit.
  - SQL runs in **PaperSQL**, a SQLite-compatible engine built for the page.
  - Python runs through Pyodide; offline, it shows the verified output, clearly labelled.
  - The Workshop has a free scratchpad in all three languages.
- **Skill rooms:** the illustrated "How it works" lesson (steppable, hands-on, with a Break it switch) beside the Learn, Resources, Practise, Tutor and Notes tabs.
- **Tools:** HUD, dock, `Ctrl K` / `⌘K` / `/` palette (now also games, chapters and repos), keyboard shortcuts, toasts.
- **Daily loop:** today's three goals and 15 achievements, including Builder, World architect and Hello, world.
- **Content:**
  - Learning: 64 lessons, 64 verified starter programs (56 JS, 8 SQL, 24 Python ports), 128 lectures.
  - Reading: 165 free book chapters (51 openly licensed), 79 practice places, 24 GitHub learning repos, 6 Git resources.
  - Questions: 400 verified questions with Leitner review, and 7 timed mock exams with a radar diagnostic.
  - Research: 45 arXiv papers.

## Website project (Nexus-OS repo)
- `site/index.html` is the shell; the app is 13 ordered modules in `site/app/` that `tools/build.py` joins. `--target artifact` builds the Claude artifact bundle.
- `site/sims/`: `simkit.js` (the host: modes, levels, stamps, telemetry, keyboard, layout audit) and one pure, deterministic engine plus view per game. `docs/SIM_CONTRACT.md` is the contract.
- `site/play/`: `play.js` (the runner and editor) and `papersql.js` (the SQL engine, about 2,000 lines, no dependencies).
- `data/snippets.json` holds the starter programs; `data/reading.json` holds the reading lists.
- `server/tutor.mjs` is the Anthropic API proxy. GitHub workflows run every gate below on each push; deploys rsync to the VPS once DEPLOY_ENABLED is set.

## Verification gates (all run on 4 Dec)
| Gate | Result |
|---|---|
| Curriculum DAG: 64 nodes, 84 edges, acyclic | PASS |
| Question bank: 400 questions | PASS |
| Lectures and reading lists | PASS |
| Starter programs run in real Node, SQLite and Python and print their expected output | 64/64 skills (56 JS, 8 SQL, 24 Python) |
| Game engines: 3+ levels, demo win and loss, reset, determinism, purity, 25 seeds × 250 random steps each, telemetry hooks | 8/8 games |
| Games in the browser: sandbox, every level, win and loss, at 1100, 780 and 390 px plus dark mode | 0 problems |
| PaperSQL against SQLite: 8 snippets, 867 hand-written statements, 1,600 random queries, refusals | 2,484/2,484 |
| Playground in the browser runner | 64/64 programs match |
| End-to-end on the website and artifact builds at 1280 and 390 px (now opens every game, wins and loses it, and runs code) | 0 failures, 0 console errors on both |
| App states, every learner situation | 0 failures on both builds |
| Real artifact viewer: game room and SQL run | works, no errors |

## Fixed on 4 Dec
- The palette ranked newer result kinds (games, chapters, repos) as NaN, so results came out in a random order.
- A game's on-screen event list kept the previous run's events. XP and folds were already correct.
- Zero-Trust's challenge stage collapsed to 120 px because a building height overwrote the stage height.

## Still to build
1. Question batches 2–5 (1,600 questions) and full 100–120-question mock papers.
2. Adversarial review of the db and os questions.
3. Optional OpenArt art from `docs/openart_batch_manifest.json`.

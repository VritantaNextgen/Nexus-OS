# Nexus-OS: NEXUS-CS Paper World

A free learning world for software and systems engineers. It runs like an app, not a website: a full-screen paper sky of eight floating islands you pan, zoom and fly into, with a skill room for every lesson, a dock of tools, a search palette, daily goals and achievements. It installs to your phone or desktop and works offline.

Every skill is taught by **showing the machine working**: a paper-craft model you can step through, poke, and break to see what fails and why. Then practice questions, spaced review, timed mock exams, lectures and fresh research lock it in.

![The atlas: eight floating paper islands, one per domain](site/assets/og.png)

## What's inside
| | |
|---|---|
| **The world** | Eight floating islands, one per domain. Drag to pan, scroll or pinch to zoom, select an island to fly to it. Trees grow as you practise; threads show which islands build on which. |
| **Skill rooms** | The lesson stage beside Learn, Watch, Practise, Tutor and Notes tabs. Notes save per skill. |
| **Games** | A playable simulation for every island (Heap & Pointer Arena, Algorithm Forge, Query Dungeon & Locksmith, Kernel Command, Packet Router Tycoon, Zero-Trust Tower Defense, Pipeline Architect, Macro Factory): an isometric paper-craft scene with a sandbox and graded challenges. |
| **Code playground** | Run a starter program for every skill, then change it: JavaScript and SQL work offline, Python loads in the browser when online. |
| **Tools** | A dock (Atlas, Journal, Workshop, Lab, Studio, Research, Library), a `Ctrl K` palette that finds any skill, topic, algorithm, design chapter, lecture or paper, today's three goals, 20 achievements, and keyboard shortcuts. |
| **Written chapters** | A full written chapter for every skill, in the Learn tab and on each skill's static page: 1,164 topics and over 320,000 words across the 8 islands. Each topic has a plain-language explanation, a "picture it" analogy, a worked example with its real output (Try it opens it in the playground), common mistakes, key terms, a quick check and a summary. Every topic of a reference syllabus per island (1,356 topics drawn from free tutorials, course syllabi and textbooks) is taught somewhere, and every example was run to prove its output. |
| **64 "How it works" lessons** | One per skill: 4–6 illustrated steps, a hands-on control, live captions, and a **Break it** switch tied to a real misconception. |
| **Skill tree** | 64 skills with prerequisites (an acyclic graph), an aha mental model, 3 common misreadings and telemetry hooks for each. |
| **Lectures** | 128 YouTube videos from independent creators, a quick explainer and a deep dive for every skill. |
| **Read and practise** | For every skill, the exact free book chapter to read next (165 chapters from 27 free books, 51 openly licensed) and a free place to practise (79 sites and tools), in each skill room's Resources tab. |
| **Learn from GitHub and Git** | 24 checked GitHub curricula, books and exercise repos, and 6 free ways to learn Git, on the Library shelves. |
| **Practice** | 2,000 questions, 250 per island, at 20/30/30/20 recall, application, debugging and architecture. Every code-trace program with a claimed output is compiled and run to prove it, and an independent reviewer attacked every question (logs in `data/review/`). Missed ones return on a 1-2-4-8-16 day Leitner rhythm. |
| **Guru's path** | Under each of the 1,229 topics: first principles, a picture, step by step, worked examples, the exam angle, practice with solutions, interview questions and what to remember. Every code example is run by `tools/verify_guru.py`. |
| **Read as a book** | Any chapter or whole island as a full-screen book: pages or scroll, type size, Paper/Sepia/Night, resume where you stopped, print. |
| **Tests** | 6 placement papers, 24 sectional papers (800 held-out questions), 64 skill tests and 22 coding rounds, with timers and a marked result. |
| **Interview prep** | 250 coding problems judged in the browser on hidden tests, 500 aptitude questions, and a timed mock interview with model answers. |
| **Boss gates** | 7 full-length mock papers: 112 questions and 120 minutes each, no question shared between papers, all held out of practice so each paper is unseen. Flags, section navigation, resume after a reload, and a radar diagnostic that names your most-missed skills and sends you to the island's game. |
| **Eight island games** | Heap & Pointer Arena, Algorithm Forge, Query Dungeon & Locksmith, Kernel Command, Packet Router Tycoon, Zero-Trust Tower Defense, Pipeline Architect and Macro Factory: isometric paper simulations with a sandbox, 3–6 challenge levels, win and loss states, and telemetry that feeds skill mastery. |
| **System Design Studio** | `#design`: 61 chapters in 10 modules (requirements and estimation, network edge, compute, data, caching, async work, reliability, distributed-systems core, architecture, the interview), each with a worked example, checked estimates, a hand-drawn architecture diagram you can play request by request, trade-offs, mistakes, interview questions and drills; 18 end-to-end case studies (URL shortener to payments, chat, feeds, video, ride hailing, key-value store, crawler and more); and 8 games: Scale Quest, Cache Clash, Shard Shuffle, Partition Panic, Queue Quay, Outage Drill, Estimate It and Blueprint Board. |
| **Algorithm Lab** | `#lab`: 451 step-through algorithms across every island, each with pseudocode lit line by line, your own inputs, presets and playback. Each was written, checked against an independent reference implementation (17,141 comparisons) and edited for accuracy. |
| **Storybooks and slides** | 8 illustrated storybooks (64 pages, a recurring cast, a think question per page) and a Present mode for every skill (1,164 topic slides, quizzes, speaker notes, print to PDF). |
| **Sketchbook** | Hand-drawn notes, 56 flowcharts, a mind map and "imagine / what would break" prompts for all 64 skills. |
| **Art** | 894 papercraft illustrations made with OpenArt: island banners and skies, game backdrops by day and night, a recurring cast, storybook pages, concept and scene pictures for every skill, System Design pictures for every chapter, case and game, achievement badges, Lab family covers and 324 topic illustrations. Every one has a drawn fallback. |
| **Study path** | `#path`: every skill in prerequisite order, in 3 levels, as an 8, 16 or 24-week plan with goal tracks (full engineer, placement prep, system design); a revision sheet per island; an interview shelf and 24 projects. |
| **Welcome page** | `/welcome/`: what Nexus is, with live counts, on the website build. |
| **Tutor** | Claude explains any skill another way, writes fresh questions, and answers what you ask (via `server/tutor.mjs`). |
| **Research shelf** | The newest arXiv papers for each island, refreshed daily by a GitHub Action. |
| **Free library** | 48 free resources and 14 open-data APIs. |

Each skill also gets a static, crawlable page (`/skills/<id>/`) with its mental model, misreadings, lectures and a sample question, plus `sitemap.xml` and JSON-LD for search and AI answer engines.

## Quick start
```bash
make verify          # graph, question bank (compiles every code snippet), lectures, reading list
make test            # unit tests
make serve           # build + serve on http://localhost:8787 (tutor works if ANTHROPIC_API_KEY is set)
```
Browser tests need Playwright: `pip install playwright && python -m playwright install chromium`, then `make lessons e2e`. `tools/states.py` checks every state a learner can land in: first run, all mastered, locked skills, a broken or old save, data or tutor offline, dark theme, keyboard only, a 320 px phone, a phone held sideways and offline after a first visit.

**On Windows:** double-click `start-nexus.bat` (or run `.\start-nexus.bat` in PowerShell). It builds the app and opens it at http://localhost:8787. It needs Python 3.10+ and Node.js 18+; set `ANTHROPIC_API_KEY` first if you want the Tutor tab.

Nothing to `npm install`: the site is plain HTML, CSS and JavaScript, the tools are Python standard library, and the server is Node 18+ with no dependencies.

## Layout
```
site/            the app: index.html (shell), app/ (12 ordered modules), sched.js (simulation engine),
                 lessons/ (kit + 8 domain files), sw.js (offline), assets/ (icons, social card)
data/            curriculum_graph.json, qbank/*.json, lectures.json, reading.json, library.json, papers.json, review/ (QA logs)
tools/           build.py, verify_*.py, check_app.py, check_lessons.py, e2e.py, states.py, refresh_papers.py, unit tests
server/          tutor.mjs: Anthropic proxy for the tutor, optional static server
deploy/          nginx and systemd examples
docs/            ARCHITECTURE, DEPLOY, LESSON_CONTRACT, STYLE_BIBLE, BUILD_REPORT, OpenArt manifest
.github/         CI, daily papers refresh, VPS deploy
```

## Configuration
`site.config.json` (each value can be overridden by an environment variable at build time):

| key | env | meaning |
|---|---|---|
| `site_url` | `SITE_URL` | Public origin, e.g. `https://learn.example.com`. Enables canonical URLs and `sitemap.xml`. |
| `base_path` | `BASE_PATH` | Keep `/` unless the site lives under a sub-path. |
| `tutor_endpoint` | `TUTOR_ENDPOINT` | `/api/tutor` by default; empty hides the tutor. |
| `provider` | `PROVIDER` | Organisation name in structured data. |

## Quality gates
Every push runs `.github/workflows/ci.yml`: the DAG check, the guide verifier (`tools/verify_guides.py`: every audited syllabus topic covered, every example executed and matched, shape and length rules, brand neutrality, and quick checks whose right answer is neither usually the longest option nor bunched at one position), the question-bank verifier (schema, compiled C/C++/Java/Python/SQL/bash/JS, near-duplicate detection under 0.85 similarity, Bloom mix, answer-key balance, answer-length bias, brand neutrality), the lecture verifier, unit tests, a screenshot audit of every step of every lesson at five stage widths, and a 90-check end-to-end browser run at laptop and phone sizes that uses the app as a learner would (pan, zoom, fly to an island, finish a lesson, take notes, answer, review, sit an exam, win a simulation, search).

## Content rules
Brand neutral: no universities, exam boards or certification bodies anywhere, including lectures and the library. Questions are original; lecture and paper entries are links with summaries written in our own words.

## Deploying
See [docs/DEPLOY.md](docs/DEPLOY.md): nginx + the tutor service on your VPS, with automatic rsync deploys from GitHub Actions.

## Roadmap
1. FSRS scheduling alongside the Leitner queue.
2. More challenge levels per game, driven by learners' most-missed skills.
3. Run records for the remaining batch-1 code-trace questions (370 of 420 are checked by running today).

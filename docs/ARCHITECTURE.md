# Architecture

## Data contracts (`data/`)
- **`curriculum_graph.json`**: 8 domains, 8 simulations, 64 skill nodes. A node is `{id, d, t (title), s (short title), pre[] (prerequisite ids), aha, mis[3], tel[] (telemetry hooks)}`. The prerequisites form a DAG (`tools/verify_dag.py`).
- **`qbank/<domain>.json`**: questions `{id, domain, subtopic (node id), bloom_level, type, stem, code_snippet, code_lang, options[4], correct_index, explanation, remediation_sim_id}`. Gate: `tools/verify_qbank.py`.
- **`lectures.json`**: `[{node, videos:[{title, channel, url, kind: explainer|lecture, why}]}]`. Gate: `tools/verify_lectures.py`.
- **`papers.json`**: `{updated, source, papers:[{id, d, cat, title, authors, date, url, gist}]}`, refreshed by `tools/refresh_papers.py`.
- **`reading.json`**: `{checked, skills:{<id>:{read:[{title, part, by, url, access: open|free, licence, level: start|deeper}], practise:[{title, url, what}]}}, books:[…], github:[{repo, url, d, kind, licence, stars, why}], git:[…]}`. Every link was found by search and opened before it was listed (see `docs/READING_BRIEF.md`); "open" means a licence that allows sharing and adapting (no-derivatives licences count as free, not open). Gate: `tools/verify_reading.py` (every skill has a chapter and a practice place, https only, no duplicates, licence rules, brand neutrality).
- **`library.json`**: `{resources:[{d, kind, title, by, url, why}], open_data:[{name, url, offers, auth, good_for}]}`.

## The app (`site/`): a learning world, not a page
The page itself never scrolls. It is one full-screen world with tools laid over it, like a desktop app.

| Piece | What it is |
|---|---|
| **World** (`#map`) | The paper sky of eight floating islands. Drag to pan, scroll or pinch to zoom, keys `+` `-`. The camera flies between the atlas and an island. |
| **HUD** (`#hud`) | Brand (flies home), Continue (the next skill on your path), search, due reviews, streak, level and XP, menu. |
| **Dock** (`#dock`) | Atlas, Journal, Workshop, Research, Library, Search. The Journal shows a badge when reviews are due. |
| **Today's path** (`#today`) | Three daily goals (one lesson, five answers, clear reviews) with a ring and a Continue button. It can be folded away. |
| **Island panel** (`#ipanel`) | Opens beside the island on a laptop and as a bottom sheet on a phone: progress, skills, prerequisite tree and the island's simulation. |
| **Skill room** (`#v-skill`) | The lesson stage (step through it and break it) beside tabs for Learn, Watch, Practise, Tutor and Notes. Notes autosave per skill. |
| **Views** | Journal (level, review queue, achievements, mastery map, boss gates), Workshop (simulations and Kernel Command), Research shelf, Library. They slide up over the world. |
| **Palette** (`#palette`) | `Ctrl K`, `⌘K` or `/`: search islands, skills, lectures, papers and views. Enter opens the result. |
| **Toasts and achievements** | Twelve achievements, earned by doing (first lesson, ten breaks, a Kernel Command win, notes on five skills, and so on). |

**Routes** are plain hashes, so every place has a link and the back button works: `#atlas`, `#island-<domain>`, `#skill-<slug>`, `#review`, `#journal`, `#workshop`, `#research`, `#library`. `Esc` steps back out.

**Code.** `site/index.html` is the shell (markup and styles). The app is a set of ordered modules in `site/app/`, joined by `tools/build.py` into one block-scoped script after the inlined curriculum and `sched.js`:

| Module | Holds |
|---|---|
| `00-core.js` | constants, helpers, the learner's state, saving, achievements check |
| `10-draw.js` | paper drawing: islands, landmarks, clouds, cranes, layouts |
| `20-world.js` | drawing the world, the camera, pan, zoom, pinch, fly-to |
| `25-shell.js` | routes, HUD, dock, today's path, toasts, achievements, menu, install |
| `30-island.js` | the island panel and its skill tree |
| `40-skill.js` | the skill room: lesson loading, tabs, notes |
| `50-practice.js` | practice quiz, the review queue, the tutor |
| `60-journal.js` | journal, mastery map, boss gates and timed exams |
| `70-workshop.js` | the Workshop: game cards, Kernel Command, the code scratchpad |
| `72-simroom.js` | game rooms (`#sim-<id>`): lazy-loads `sims/simkit.js` and the game, pays XP and practice credit from telemetry |
| `80-shelves.js` | research shelf and library |
| `85-palette.js` | the search palette and global keys |
| `90-boot.js` | loading data files, connecting the artifact capabilities or the tutor endpoint, start-up |

- **Games:** `site/sims/<id>.js`, one file per island game: a pure, deterministic engine (tested headless by `tools/test_sims.mjs`: win, loss, reset, determinism, purity, a seeded fuzz, telemetry) and an isometric paper-craft view hosted by `site/sims/simkit.js` (checked in a browser by `tools/check_sims.py`). The contract is `docs/SIM_CONTRACT.md`; `site/sims/_example.js` is a complete small example. Winning a challenge for the first time gives 150 XP and a fold of practice to every skill whose telemetry hooks the run proved.
- **Code playground:** `site/play/play.js` runs JavaScript in a throwaway Web Worker with a time limit, SQL in `site/play/papersql.js` (a small engine checked against SQLite by `tools/test_papersql.py`) and Python through Pyodide 0.27.7 from the jsDelivr CDN (online; an unchanged starter program falls back to the output it was verified to print). `data/snippets.json` holds a starter program for every skill, verified by `tools/verify_snippets.py`.
- `sched.js` is the deterministic scheduling engine behind Kernel Command, kept separate from the view and unit-tested in `tools/test_sched.mjs`.
- `lessons/kit.js` holds the paper drawing helpers and the lesson player (steps, Break it, captions, controls, tweens that respect reduced motion, and a debug audit for text that overlaps or leaves the stage). Lessons switch to their side-by-side layout at `NX.WIDE` (980 px of stage). Each `lessons/<domain>.js` registers 8 lessons and is loaded on demand. The contract is in `docs/LESSON_CONTRACT.md`.
- **State:** progress (folds, XP, streak, Leitner boxes, exam bests, finished lessons, notes, breaks, daily goals, achievements) lives in `localStorage` on the website. In the Claude artifact build it syncs to the artifact's per-user database. A new learner starts with a clean world.
- **Tutor:** the page calls `window.NEXUS_CONFIG.tutorEndpoint` (`/api/tutor`) and shows the tutor only if the endpoint reports `ready`. In the artifact build it uses Claude directly.
- **Install:** the website is a PWA (`manifest.webmanifest`, `sw.js` with a build-hashed precache, app icons and shortcuts), so it installs to a phone home screen or a desktop and works offline once visited. The artifact build offers "Install as a desktop app" from the menu through the artifact `desktop` capability.

## Targets
| | website (`dist/`) | Claude artifact (`dist-artifact/`) |
|---|---|---|
| tutor | `server/tutor.mjs` → Anthropic API | built-in |
| papers | `data/papers.json`, refreshed daily by GitHub Actions | artifact database, with the file as fallback |
| progress | localStorage | per-user database + localStorage |
| SEO | per-skill and per-domain pages, sitemap, JSON-LD, Open Graph | none |
| install | PWA: home screen or desktop, offline | Claude desktop app |

## Swarm map (how it was built)
1. Curriculum: graph, aha models, misconceptions, telemetry hooks.
2. Simulations and dashboard: atlas, Kernel Command.
3. Visuals: paper style bible; everything is drawn in SVG, and the OpenArt manifest is optional.
4. Assessment: 8 parallel question writers, compiled and verified.
5. Adversarial QA: Opus reviewers per domain pair, link checks, lesson screenshot audits, end-to-end tests.

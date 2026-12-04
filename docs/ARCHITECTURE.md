# Architecture

## Data contracts (`data/`)
- **`curriculum_graph.json`**: 8 domains, 8 simulations, 64 skill nodes. A node is `{id, d, t (title), s (short title), pre[] (prerequisite ids), aha, mis[3], tel[] (telemetry hooks)}`. The prerequisites form a DAG (`tools/verify_dag.py`).
- **`qbank/<domain>.json`**: questions `{id, domain, subtopic (node id), bloom_level, type, stem, code_snippet, code_lang, options[4], correct_index, explanation, remediation_sim_id}`. Gate: `tools/verify_qbank.py`.
- **`lectures.json`**: `[{node, videos:[{title, channel, url, kind: explainer|lecture, why}]}]`. Gate: `tools/verify_lectures.py`.
- **`papers.json`**: `{updated, source, papers:[{id, d, cat, title, authors, date, url, gist}]}`, refreshed by `tools/refresh_papers.py`.
- **`library.json`**: `{resources:[{d, kind, title, by, url, why}], open_data:[{name, url, offers, auth, good_for}]}`.

## The app (`site/`)
- `index.html` is one page holding the atlas (SVG drawn from data), the skill tree, the detail sheet, the review queue, the boss gates and exams, the workshop and Kernel Command, the research shelf and the library. `tools/build.py` inlines the curriculum and `sched.js`.
- `sched.js` is the deterministic scheduling engine behind Kernel Command, kept separate from the view and unit-tested in `tools/test_sched.mjs`.
- `lessons/kit.js` holds the paper drawing helpers and the lesson player (steps, Break it, captions, controls, tweens that respect reduced motion, and a debug audit for text that overlaps or leaves the stage). Each `lessons/<domain>.js` registers 8 lessons and is loaded on demand when its island is opened. The contract is in `docs/LESSON_CONTRACT.md`.
- **State:** progress (folds, XP, streak, Leitner boxes, exam bests, finished lessons) lives in `localStorage` on the website. In the Claude artifact build it syncs to the artifact's per-user database.
- **Tutor:** the page calls `window.NEXUS_CONFIG.tutorEndpoint` (`/api/tutor`) and shows the tutor only if the endpoint reports `ready`. In the artifact build it uses Claude directly.

## Targets
| | website (`dist/`) | Claude artifact (`dist-artifact/`) |
|---|---|---|
| tutor | `server/tutor.mjs` → Anthropic API | built-in |
| papers | `data/papers.json`, refreshed daily by GitHub Actions | artifact database, with the file as fallback |
| progress | localStorage | per-user database + localStorage |
| SEO | per-skill and per-domain pages, sitemap, JSON-LD, Open Graph | none |

## Swarm map (how it was built)
1. Curriculum: graph, aha models, misconceptions, telemetry hooks.
2. Simulations and dashboard: atlas, Kernel Command.
3. Visuals: paper style bible; everything is drawn in SVG, and the OpenArt manifest is optional.
4. Assessment: 8 parallel question writers, compiled and verified.
5. Adversarial QA: Opus reviewers per domain pair, link checks, lesson screenshot audits, end-to-end tests.

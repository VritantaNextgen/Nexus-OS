# Build report

## Status (4 Dec 2026)
| Area | State |
|---|---|
| Curriculum graph | 64 nodes, 84 edges (19 cross-domain), acyclic: PASS |
| App | A full-screen learning world: pan, zoom and pinch across 8 islands, island panel or bottom sheet, skill rooms with Learn, Watch, Practise, Tutor and Notes tabs, dock, HUD, `Ctrl K` palette, today's three goals, 12 achievements. Installable PWA that works offline; desktop install in the artifact build |
| Reading list | Every skill links the exact free chapter to read next and a free place to practise: 165 chapters from 27 free books (51 openly licensed), 79 practice places, 24 checked GitHub repos, 6 Git resources. Every link found by search and opened before listing; gate `tools/verify_reading.py` passes |
| App states | `tools/states.py`: first run, mid-journey, all mastered, locked, corrupt or old save, data offline, tutor offline, no results, dark theme, keyboard only, 320 px, phone sideways, offline after first visit: 67 checks on the website, 63 on the artifact, 0 failures |
| Lessons | 64 of 64, every step audited at five widths (1100, 1012, 780, 560, 390 px) plus Break it: 0 problems |
| Lectures | 128 YouTube videos, each confirmed through YouTube oEmbed; brand-neutral check: PASS |
| Question bank | 400 of 2,000 (batch 1); verifier PASS: schema, compiled code, dedup < 0.85, Bloom 20/30/30/20, answer-key balance, length bias |
| Adversarial review | prog, dsa, net, sec, swe, auto: 35 questions fixed, 1 replaced. db and os: not yet reviewed |
| Mock exams | 7 gates, 24-question previews from the bank; full 100–120 question papers wait on batches 2–5 |
| Simulations | Kernel Command playable, with win, loss and reset tested; the other 7 are on the roadmap |
| End-to-end | 112 browser checks at 1280 px and 390 px on both the website and the artifact build (pan, zoom, fly to an island, every lesson, notes, practice, review, exam, simulation, palette, reload): 0 failures, 0 console errors |
| Research shelf | 45 arXiv papers; daily refresh by GitHub Actions |
| Library | 48 resources and 14 open-data APIs; link check 59 ok, 3 fixed |

QA logs for each reviewed domain pair are in `data/review/`.

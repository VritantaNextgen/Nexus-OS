# Build report

## Status (4 Dec 2026)
| Area | State |
|---|---|
| Curriculum graph | 64 nodes, 84 edges (19 cross-domain), acyclic: PASS |
| Lessons | 64 of 64, every step audited at 1100 px and 390 px plus Break it: 0 problems |
| Lectures | 128 YouTube videos, each confirmed through YouTube oEmbed; brand-neutral check: PASS |
| Question bank | 400 of 2,000 (batch 1); verifier PASS: schema, compiled code, dedup < 0.85, Bloom 20/30/30/20, answer-key balance, length bias |
| Adversarial review | prog, dsa, net, sec, swe, auto: 35 questions fixed, 1 replaced. db and os: not yet reviewed |
| Mock exams | 7 gates, 24-question previews from the bank; full 100–120 question papers wait on batches 2–5 |
| Simulations | Kernel Command playable, with win, loss and reset tested; the other 7 are on the roadmap |
| End-to-end | 44 browser checks at 1280 px and 390 px, 0 console errors |
| Research shelf | 45 arXiv papers; daily refresh by GitHub Actions |
| Library | 48 resources and 14 open-data APIs; link check 59 ok, 3 fixed |

QA logs for each reviewed domain pair are in `data/review/`.

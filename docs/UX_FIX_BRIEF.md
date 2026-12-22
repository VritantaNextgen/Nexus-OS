# UX fix wave (10 Dec): shared brief

Eight auditors looked at the whole app as students, phone first. Their reports are `docs/audit/ux-*.md`
(firstrun, skillroom, assess, studio, games, lab, visuals). The owner wants every finding fixed to a
craftsman's standard: a student on a 390 px phone must be able to study comfortably everywhere.

## Rules for every fixer
- Read your report(s) fully, reproduce each finding (`python3 tools/shot.py OUT 390 '#route' ...`, see its
  docstring; build first with `python3 tools/build.py`), fix the cause, then re-shoot and LOOK at the
  result with the Read tool. Fix every P0 and P1 and every P2 that is cheap; list any you skip and why.
- Phone first (390 and 320), then 780 and 1280, light and dark. No sideways page scroll. Body text ≥ 15 px,
  diagram/SVG text ≥ 11 px rendered on a phone, tap targets ≥ 40 px, the thing you act on and its result
  visible together. Wide content that must scroll sideways gets a visible cue (edge fade + "scroll →").
- Keep the paper style (docs/STYLE_BIBLE.md). Respect reduced motion, keyboard and screen readers.
- One owner per file (below). In `site/index.html` edit only your own CSS block(s)/section(s); if you need
  a change in a file you do not own, make the smallest insertion at a clear anchor and say so in your
  report. Other fixers are editing the repo at the same time: re-read a shared file right before editing,
  never rewrite or reformat it, never `git checkout`/`stash`/`reset`.
- Do not weaken a test to pass it. Add e2e checks for what you fix (in your marked block of `tools/e2e.py`).
- Gates before you finish: `python3 tools/build.py && python3 tools/build.py --target artifact`,
  `python3 tools/check_app.py dist`, `python3 tools/e2e.py dist --quick` (0 failed, 0 console errors; if a
  failure is clearly from another fixer's area in progress, say so), plus your area's own gates.
- The artifact bundle is capped at 512 files (build asserts it): add no new files to the artifact build
  unless you remove others; prefer putting new code in existing bundles.
- Do not commit. Final report: each finding id → fixed / skipped (why), files touched, gate results.

## Owners (wave 1: fixes)
| Fixer | Report(s) | Owns |
|---|---|---|
| shell | ux-firstrun (all except FR-06) | 00-core.js, 20-world.js, 25-shell.js, 30-island.js, 85-palette.js, 90-boot.js; global/HUD/dock/welcome CSS |
| skillroom | ux-skillroom (except SR-06, SR-07) | 40-skill.js, 42-guide.js; skill-room and guide CSS; global rules for code blocks and tables inside chapters |
| assess | ux-assess, plus FR-06, SR-06, SR-07 | 50-practice.js, 60-journal.js, 80-shelves.js; their CSS |
| studio | ux-studio | 47-design.js (except the game host function); Studio CSS; tools/verify_design.py rendering-related checks |
| games | ux-games | site/sims/*.js incl. simkit.js, 70-workshop.js, 72-simroom.js, the game host function inside 47-design.js; sim CSS; docs/SIM_CONTRACT.md |
| lab | ux-lab | 74-lab.js, site/algos/engine.js (rendering only; never change frames or results), Lab CSS |
| visuals | ux-visuals | 43-notes.js, 44-story.js, 45-slides.js, site/landing/*; their CSS |
| path | curriculum findings P1-01, P1-02, P2-06 | new 48-path.js (routes #path, #interview, #projects, #sheet-<domain>), build.py additions for it, its CSS |

## Wave 2 (content) runs in parallel and owns data files only
`data/guides/*.json` (one author per island file), `data/interview.json`, `data/projects.json`,
`data/design/topics.json`. Fixers must not edit those.

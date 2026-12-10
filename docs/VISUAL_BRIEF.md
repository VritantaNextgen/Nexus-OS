# Visual expansion brief: art, storybooks, sketchnotes, flowcharts, slides, landing page

The owner wants NEXUS-CS to feel like a beautiful, imaginative home for learning:
- art everywhere;
- an illustrated story for each island;
- hand-drawn notes with explanations;
- flowcharts and mind maps;
- slides to present a skill;
- prompts that make the learner imagine and think critically;
- a landing page worthy of all of it.

Use the OpenArt credits for this. Three agents share the work, and each owns specific files. **Never edit another agent's files.** For a shared file, make only small insertions at the anchors listed below.

## The world you are decorating
- **Product:** a static single-page app.
  - Source modules are in `site/app/*.js`, joined in name order by `tools/build.py`.
  - The page is `site/index.html`, which holds all CSS in one `<style>`.
  - There are two build targets: `dist/` (website) and `dist-artifact/` (Claude artifact).
  - Build with `python3 tools/build.py` and `python3 tools/build.py --target artifact`.
- **Style:** papercraft. It is defined in `docs/STYLE_BIBLE.md`, so read it. The world is 8 floating paper islands, and all art must match it.
- **Existing art:**
  - 98 OpenArt images are listed in `data/art.json`, in the form `{source, assets:[{id, url, ...}]}`.
  - The art workflow downloads them to `site/assets/art/<id>.webp`.
  - The build writes `data/art-index.json`.
  - The app draws an image with `artImg(id, cls)` and `artOr(id, fallbackHtml)`, defined in `site/app/00-core.js`. Every image has an SVG fallback, so the app must look good before the images arrive.
- **Content you can draw on:**
  - `data/curriculum_graph.json`: 8 domains and 64 skills, each with `aha` (the mental model) and `mis` (misconceptions).
  - `data/guides/<domain>.json`: 1,164 written topics with body, analogy, example, mistakes, terms, check and summary.
  - `docs/algo_catalogue.json`: 426 Algorithm Lab entries.
  - The question bank and the 7 mock papers.
- **Rules:**
  - Brand neutrality: never name a university, exam board or tutorial site.
  - No copyrighted characters, logos or real people in prompts.
  - Keep the app fast. Load new data lazily per skill or domain, and never put big images in the service worker precache. The build already excludes `assets/art/`.
  - Accessibility: alt text on every image, keyboard access, `prefers-reduced-motion` respected, and contrast held in both light and dark themes.

## Ownership

### Agent A, Art Director: OpenArt
- **Owns:**
  - `data/art.json`, `docs/openart_batch_manifest.json` and `docs/art_plan.json` (new);
  - `tools/fetch_art.py` and `tools/verify_art.py`, only if they need extending;
  - `.github/workflows/art.yml`.
- **Job:**
  - Spend the OpenArt balance on a planned, style-consistent set of images. Use `gpt-image-2-5-sunburst` text2image at 10 credits each, the same model as the existing 98.
  - Write `docs/art_plan.json` **first, within your first 15 minutes**. It is the list of every asset id you will make, with its kind, aspect and alt text. Agents B and C read it to reference ids.
  - Asset id scheme:

    | Ids | What they are |
    |---|---|
    | `env-<sim-id>`, `env-<sim-id>-night` | game environment backdrops for the 8 sims |
    | `story-<domain>-<n>` | storybook pages, n = 1..8 per island |
    | `scene-<skill-slug>` | one imaginative "thinking" illustration per skill |
    | `topic-<domain>-<topic-id>` | illustrations for the most important guide topics |
    | `char-<name>` | the recurring cast of characters, 1:1 |
    | `fam-<family-slug>` | Algorithm Lab family covers |
    | `landing-*` | landing page art |
    | `achv-*` | achievement and badge art |

    `skill-slug` is the skill id with `.` and `_` replaced by `-`.
- **Spending:**
  - Spend down to roughly the last 100 credits.
  - Record every generation in `data/art.json` with the same fields as the existing entries.
  - Update `verify_art.py` so that every planned id is either generated or explicitly dropped.
- **Downloading:** images cannot be downloaded from this sandbox, because the CDN is blocked. The `art` GitHub workflow fetches them (see `.github/workflows/art.yml` and `tools/fetch_art.py`). The main session runs it after you finish.

### Agent B, Storybooks, Slides and Landing
- **Owns:**
  - `site/app/44-story.js`, `site/app/45-slides.js`, `data/stories/*.json`;
  - the website landing page `site/landing/` (new). Wire it into `tools/build.py` as `dist/index.html`? **No.** Keep the app at `dist/index.html` and put the landing page at `dist/welcome/index.html`. Link it from the app's menu, and from the static `/skills/` and `/domains/` pages' header.
  - In-app first-run welcome improvements.
- **Storybooks:** one illustrated story per island, 8 pages each. Characters from the cast learn the island's big ideas through a plot, so the concepts teach themselves through story. Each page has 60–120 words of narration, one "Think" question, and an art id `story-<d>-<n>`, falling back to an SVG scene.
  - Opened from the island panel ("Read the story") and from the Atlas.
  - Has a book-like reader: page turn, keyboard arrows, read progress saved in `S`.
- **Slides:** a "Present" mode for each skill, generated at runtime from the guide topics: title slide, one slide per topic (key idea, analogy, example, summary) and a quiz slide. It is full-screen, works with arrow keys, and prints to PDF via `@media print` (one slide per page).
- **Landing page:**
  - A beautiful, fast, static marketing page in the papercraft style.
  - Covers: what Nexus is, the 8 islands, games, the Algorithm Lab, written chapters, mock exams, how it teaches (play, then read, then test).
  - Clear calls to action into the app.
  - Uses `landing-*` art with fallbacks.
  - Meta and Open Graph tags; no third-party scripts.

### Agent C, Sketchnotes, Flowcharts and Thinking
- **Owns:** `site/app/43-notes.js`, `data/notes/*.json`, `data/flows/*.json` and `tools/verify_notes.py`.
- **Sketchnotes:** hand-drawn study notes for every skill, rendered in SVG/HTML to look handwritten, on lined or squared paper:
  - wobbly hand-drawn boxes and arrows (make your own rough-stroke path generator, deterministic from a seed);
  - highlighter marks, doodle icons and sticky notes;
  - margin explanations.

  Each skill gets one notes page with its key ideas, a mini diagram, "remember this", "common trap" and "explain it to a friend". Use a handwriting-style font stack, falling back gracefully; you cannot download fonts, so draw on system fonts plus stroke styling. It appears as a **Notes** section in the skill room's Learn tab.
- **Flowcharts and mind maps:**
  - A data format (`data/flows/<domain>.json`) and a renderer for decision flowcharts (e.g. "which data structure?", "which sort?", "is it deadlocked?", "how does a packet find its way?", "TCP handshake", "SQL query execution order", "incident response").
  - A mind map per skill linking its topics.
  - At least 4 flowcharts per island and a mind map for every skill.
- **Thinking prompts:**
  - For every skill, 3 "Imagine…" scenarios that make the learner apply the idea to a fresh situation.
  - 2 "What would break if…?" critical-thinking prompts, each with a hidden model answer.
  - They show in the Learn tab beside the scene art `scene-<skill-slug>`, if present.
- **Gate:** `tools/verify_notes.py` checks shape, coverage of all 64 skills, flowchart graph validity (every node reachable, every decision has two or more labelled exits, no dangling edges) and brand neutrality.

## Shared files: insert only at these anchors
- **`site/index.html`:**
  - CSS goes in a block `/* ---------- <your area> ---------- */` placed just before `</style>`.
  - New `<section class="view">` markup goes just before `<section class="view" id="v-research"`.
- **`site/app/40-skill.js`:** the Learn tab already renders `#skillAlgos` and `#guideBox`. Add your container div next to them and call your renderer in the same place `renderSkillAlgos(n)` is called. Keep each change to one line or so.
- **`site/app/25-shell.js` (routing):** add routes such as `story-<d>` and `present-<skill-slug>` in `parseRoute` and `applyRoute`, next to the existing `lab` lines.
- **`site/app/30-island.js`:** add a button to the island panel.
- **`tools/build.py`:** copy your data folder the way `data/guides` is copied (minified), and exclude big files from the precache if needed.
- **`site/app/00-core.js`:** add new save keys to `fresh()` and validate them in `migrate()`, exactly as `lab:{}` was added.
- **Before you finish:** run `python3 tools/build.py`, `python3 tools/build.py --target artifact`, and `python3 tools/e2e.py --quick` (and `python3 tools/states.py`). All of them must pass with 0 console errors. Add e2e checks for your feature in `tools/e2e.py` in a clearly marked block.
- **Look at your work:** write a small Playwright script, as `tools/e2e.py` does, to screenshot it at 1280 and 390 px in light and dark, then view the screenshots. Fix anything that looks wrong.
- **Do not commit.** The main session commits.

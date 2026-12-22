# Reader mode brief: chapters as a book, full screen

Owner's ask (15 Dec): "chapter reading book type bna do jisko full screen kr lu, seamless learning ke liye".
A distraction-free book reader for every chapter (skill guide), which the student can put in full screen
and read straight through, topic after topic, without the app's HUD, dock or panels.

## Entry points
- Skill room, guide tab: a prominent "Read as a book" button (book icon) at the top of the chapter.
- Each topic: a small "Read from here" action opening the reader at that topic.
- Island page: "Read this island as a book" (all its chapters in path order, one continuous book).
- Search palette: "Read <chapter> as a book".
- Route: `#read-<skill slug>` and `#read-<skill slug>-<topic id>`; `#read-island-<d>` for an island.

## The book
- Full-viewport view over everything (own scroll box, HUD and dock hidden). A "Full screen" button uses
  the Fullscreen API (`requestFullscreen` on the reader root; fall back silently where unsupported, e.g.
  iPhone Safari, where the view itself already fills the screen). Esc / the close button leaves full
  screen first, then the reader.
- Front matter: a cover page (island colour, chapter title, level, topic count, estimated reading time,
  the chapter's storybook/illustration art if one exists), then a contents page with every topic
  (read ticks, jump links).
- Each topic is a chapter section in book typography: the topic body, analogy, example with code and
  output, mistakes, terms, check question (reveal), summary — then the topic's Guru's path (first
  principles, picture, all steps shown, worked examples, exam angle, practice with hint/solution
  reveals, interview Q&A with reveal, remember card) when guru data exists. Reuse the existing renderers
  in 42-guide.js (md, codeLines, guruBody pieces) — do not duplicate content logic.
- Two layouts, chosen automatically with a toggle:
  - Pages (default on wide screens ≥ 900 px): paginated with CSS multi-column (two-page spread on
    landscape desktop, single page on narrower), page turn by ←/→, PageUp/PageDown, Space, click/tap on
    the left/right page edge, and swipe on touch. Page number "p. 34 of 212" and a thin progress bar.
    Code blocks and tables never split across a column; very wide ones scroll inside their box.
  - Scroll (default on phones): one continuous column, comfortable measure (~66 ch), progress bar.
- Reading settings (a small "Aa" panel, remembered on the device): font size (5 steps), line spacing
  (3), font (the app's serif reading face / sans), theme Paper (default, matching the paper world),
  Sepia, Night (true dark, low contrast glare), and "Focus line" (dims everything but the current
  paragraph) optional.
- Navigation: a slim top bar that hides while reading and reappears on mouse move / tap at top:
  close, contents, previous/next topic, Aa, full screen. Bottom: "Topic 7 of 19 · 12 min left in
  chapter". At a chapter end: a closing page with the chapter summary, "Take the skill test", "Next
  chapter" (path order), and "Back to the skill room".
- Progress: reaching the end of a topic marks it read (same `markRead` as the guide), and the exact
  position (topic + offset) is saved so "Continue reading" on the skill room and the home resumes the
  book where it stopped. Interaction state of guru reveals/practice/ratings is shared with the guide
  (same S.guru keys).
- Glossary taps (`data-gloss`), "Try it" for runnable code, and links between topics keep working
  inside the reader (links to other chapters open them in the reader).
- Print: "Print this chapter" prints the book layout (cover, contents, all topics, guru paths expanded).

## Quality bar
- Works at 320, 390, 768 and 1280+ px, portrait and landscape, light and dark; no sideways scroll.
- Keyboard and screen reader: focus moves to the topic heading on page/topic change, page turns are
  announced politely, all controls are buttons with labels, reduced-motion turns page animation off.
- Fast: build pages lazily (render the current topic ± 1 first, then the rest), no jank on page turn,
  no layout shift when guru data arrives.
- Offline: uses data already cached by the service worker.
- New file `site/app/41-reader.js` (or similar), a marked CSS block in site/index.html, minimal hooks
  in 25-shell.js (route), 40-skill.js / 42-guide.js (buttons), 30-island.js, 85-palette.js, 90-boot or
  home ("Continue reading").
- Tests: a marked `# ---- READER ----` block in tools/e2e.py (open from skill room, page turns by key
  and click, swipe emulation, settings persist, full-screen button present and harmless in headless,
  resume position, topic marked read at end, contents jump, closing page links, 320/390/1280, light
  and dark, no console errors) and a states.py case for a broken saved reader position.
- Must not add files to the artifact beyond the one JS module (artifact is near its 512-file cap).

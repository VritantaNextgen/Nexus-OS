# UX audit: skill room (`skillroom`)

Audited 2026-12-10 on the built `dist/` at 390 px (phone, light and dark) and 1280 px (desktop, dark on the addressing skill). Skills: `prog-pointers` (Programming), `dsa-sorting` (Algorithms), `db-sql` (Databases), `net-addressing` (Networks). Screenshots are in `/tmp/audit/skillroom/` (run folders `p1` to `p10`). Measurements came from `/tmp/audit/skillroom/measure.py`.

Not judged: Watch videos and their thumbnails (YouTube blocked in the sandbox), and the Tutor (off in this local build; the 404 on `/api/tutor` is expected and was not reported).

## 1. Verdict

- A student can study from the room today, on desktop and, with friction, on a phone. The lesson stage, Break-it switch, quick checks, practice feedback, the SQL playground and skill-to-skill navigation all work.
- On a phone the chapter is buried. The lesson stage is about 1,000 px tall, and on Sorting the 24-link "Watch it run" list adds about 1,200 px more, so the chapter starts 4,900 to 5,700 px down (5 to 6 screens).
- Almost every code example (124 of 127 measured on phone across the four skills) and several tables overflow sideways and get cut off, with no visible scroll cue.
- Jumping to a topic lands its heading under the sticky app bar, and the fifth tab (Notes) is off-screen on a 390 px phone.
- The single biggest obstacle is the phone layout between lesson and chapter: the student finishes the lesson, scrolls past a long wall of algorithm links, and then reads code that is cut off.

## 2. Findings

| ID | Priority | Where (route, width, theme) | What is wrong | Screenshot (under /tmp/audit/skillroom/) | Suggested fix |
|---|---|---|---|---|---|
| SR-01 | P1 | `#skill-*`, Learn chapter, 390, light | Code blocks scroll sideways and clip mid-statement. Measured: pointers 38 of 40 blocks overflow, SQL 52 of 52, addressing 16 of 16, sorting 18 of 19. The C example is cut at `printf("%d %d %d\n", *p, *(`; the SQL example at `CREATE TABLE pet...`. No scroll cue. | p2/05-topic2-open-390.png, p2/06-topic2-scroll-390.png, p6/03-sql-topic4-390.png | On phones, wrap long lines (`white-space: pre-wrap; overflow-wrap: anywhere`) or add a fade and a "scroll sideways" hint to every `pre.gcode`. |
| SR-02 | P1 | `#skill-db-sql`, Learn, 390; `#skill-net-addressing`, Learn, 1280 | Tables overflow their box and the last column is cut off. SQL "four statement families" table: the Examples column is cut at the edge. Addressing class table at 1280: "16,777,216" shows as "16,777,21". Measured overflow: pointers 5 of 14 tables, SQL 3 of 8, addressing 7 of 16 (phone). | p6/04-sql-table-390.png, p8/03-desk-topic2-1280.png | Stack rows as label/value blocks on phones, or set a minimum column width and show a shadow or hint when a table scrolls. Keep numbers from wrapping mid-number. |
| SR-03 | P1 | Any topic opened from the contents list or a "Picture it" jump, 390 and 1280 | The sticky app bar covers the top of the topic. The "Pointer arithmetic" heading sits under the bar; the SQL topic 4 title is half hidden. On desktop the chapter column scrolls under the header, which overlaps the lesson title. | p2/05-topic2-open-390.png, p6/03-sql-topic4-390.png, p8/03-desk-topic2-1280.png | Add `scroll-margin-top` on `.gtopic` (app-bar height plus about 12 px) so `scrollIntoView` lands below the bar. |
| SR-04 | P1 | Skill room tabs, 390, light and dark | The tab row is narrower than the screen (330 px wide) and scrolls sideways. "Notes" starts at x=407 (off-screen); "Tutor" is clipped at the edge with no fade. A student may never find Notes. Measured on all four skills. | p3/06-resources-390.png, p3/08-notes-typed-390.png | Make the five tabs fit (icons with short labels, or a two-row grid), or add an edge fade and keep the active tab in view. |
| SR-05 | P1 | Whole room, 390 | The chapter is far below the lesson on a phone. Measured the top of the chapter on phone: pointers 4,920 px (lesson stage 1,039 px), addressing 5,159 px, SQL 4,896 px, sorting 5,704 px. On sorting, the "Watch it run" list (24 pills) takes 1,202 px and sits above the chapter. A student who finished the lesson must scroll 5 to 6 screens to reach the reading. | p5/03-watch-it-run-390.png, p1/05-detail-learn-top-390.png | Put a "Read the chapter" card right after the lesson stage. Show 4 algorithm links with "see all 24" and move the full list to the end of the chapter. Open the chapter by default after the lesson is finished. |
| SR-06 | P1 | Practise tab, 390, light | Tapping "Practise 17 questions" does not scroll. The quiz starts below the fold, and only a sliver of "1 of 17" shows at the bottom of the screen. It looks as if nothing happened. | p4/03-practise-q1-390.png | Scroll `#qa` into view when a quiz starts (the code only scrolls when "Next" is pressed). |
| SR-07 | P1 | Practise tab, quiz result, 390 | The result card ("4 of 17 right, +40 XP. Missed questions are in your review queue for today") offers only "Go again". No link to the review queue, and no link back to the chapter topic that the missed questions came from. | p10/03-quiz-done-390.png | Add "Review the missed questions" (to the queue) and "Read the topic" links for the missed items. |
| SR-08 | P1 | Skill room, lesson stage, 390, light | The lesson's Next and Back buttons are below the first screen. The first view shows the top of the diagram and cuts off "What the box holds", so a student may not see how to move on. The step dots at the top do work. | p1/01-skill-prog-pointers-390.png, p2/02-lesson-last-390.png | Keep Back and Next in view (sticky within the stage) or shorten the stage on phones so the controls fit on the first screen. |
| SR-09 | P2 | Skill room header bar, 390, light | Present is icon-only on phones. The "Present" text has font-size 0 at this width; only the monitor icon shows (width 40 px). On 1280 the label shows. | p1/01-skill-prog-pointers-390.png (monitor icon at the left of the bar), p8/01-desk-top-1280.png | Show a short label, or add `aria-label` and a visible tooltip on touch. |
| SR-10 | P2 | Whole app bar, 390, light | The translucent app bar runs over the text while scrolling. The red "to review" pill covers the XP pill ("1 to revie"; later "13 to revi"). After a lesson, the "First fold" achievement toast sits on top of the skill title. | p4/07-run-code-pill-390.png, p10/03-quiz-done-390.png, p9/02-sorting-finish-390.png | Shorten the pill to a count, move "to review" into the menu, and show achievement toasts above the content for shorter time. |
| SR-11 | P2 | Skill room, Learn, Locked skill, 390 and 1280 | The lock line says "Locked: practise Types & memory first" as plain text. The prerequisites are only links further down ("Needs first" chips). | p10/02-telemetry-learn-390.png (chips), p1/05-detail-learn-top-390.png (lock line) | Make the prerequisite names in the lock line links to their rooms. |
| SR-12 | P2 | Learn, "What ... simulation records", 390 | Internal event names are shown to students as the only explanation: `deref_chain_followed`, `dangling_pointer_detected`. Nothing says what the student gets credit for. | p10/02-telemetry-learn-390.png | Replace with plain sentences such as "You get credit for following a pointer chain". |
| SR-13 | P2 | Chapter topic, 390, light | The language tag ("SQL") sits on top of the first line of the code block and hides part of it. | p6/03-sql-topic4-390.png | Put the language label above the block, outside the scroll area. |
| SR-14 | P2 | Chapter topic list, 390, light | The "IMPORTANT" and "CORE" level badges collide with the expand "+" on the right of each topic summary. | p10/02-telemetry-learn-390.png (topics 16 to 18) | Give the badge its own line or move it under the title. |
| SR-15 | P2 | Chapter, end of each topic | No "Next topic" or "Previous topic" control. A reader finishes "In short" and must find the next summary by scrolling. The contents chips do work. | p3/02-topic2-quickcheck-390.png | Add previous and next topic buttons at the end of each topic, with "3 of 18". |
| SR-16 | P2 | Chapter contents and "Watch it run", 390 | The contents chips and algorithm pills are bold, underlined, and wrap to two lines. "Shell sort (gap sequence n/2, n/4, ..., 1)" fills a full row. The 24-item list has no grouping. | p2/04-guide-top-390.png, p5/03-watch-it-run-390.png | Remove the underline from pill links, use a two-column grid, and group the algorithms (comparison, divide and conquer, non-comparison). |
| SR-17 | P2 | Playground, Try it, 390, light | The SQL editor does not wrap; long statements are clipped (`INSERT INTO pet VALUES (1,'Rex'),(2,'M`). | p6/06-sql-playground-390.png | Turn on soft wrap in the editor on phones. |
| SR-18 | P2 | Chapter topic 2 (Pointer arithmetic), 390, light | One topic runs about five phone screens from its heading to its quick check, with a long code block and a bullet list in the middle. | p2/05 to p2/09, p3/02 | Split long topics, or add a short "On this page" list inside them. |

## 3. Missing

- A "next topic" or resume point inside the chapter (see SR-15). The header shows how many topics are read, but nothing says where to resume.
- A link from the quiz result to the chapter or review queue (see SR-07).
- Any find-in-chapter. The palette searches guide topics across the app, not within the open skill.
- Visible steps for the path "lesson, then chapter, then practice". The tabs sit under the lesson with no numbering or hint that the chapter is the next step.
- Any clear note that a locked skill still gives XP for practice (the lock text says so only in small print below the Practise tab).

## 4. Good

- The lesson stage is playable: the step dots work, Break it changes the picture (pointers switches to a dangling pointer, sorting switches to a quicksort pivot), and "Finish lesson" gives a clear "Lesson finished: +60 XP" message.
- Each chapter topic has a "Picture it" image that loads and fits the phone width, a worked example with its real output block, common mistakes, key terms, and a quick check that explains a wrong answer ("Three elements of 8 bytes each: 24").
- Practice gives right and wrong feedback with an explanation and a "Next question" button. The "Try it yourself" playground from the chapter opens a runnable SQL example and returns a result table ("Ran in 4 ms").
- Prev and next skill links sit in the room bar with the skill names (Sorting to Graph search worked). The page never scrolls sideways (document width 390 px equals the viewport) and tap targets are at least 36 px.
- On desktop (1280 px) the lesson sits on the left and the chapter on the right; this is the easiest layout to study from. The lesson stage in dark mode (addressing, 390 px) is legible.

## Notes on method

- Phone measurements (390 px, four skills) come from the DOM via `measure.py`: page width, tab positions, code and table overflow counts, and the top offsets of the chapter and the algorithm list. Font size is 16 px with a 26.4 px line height, and the body column is 302 px wide (about 38 characters a line by a rough estimate).
- The lesson was only run on the pointers and sorting skills. SQL and addressing were checked for the chapter, the playground and the room bar.
- Python "Try it" was not run (it downloads about 10 MB on first run).

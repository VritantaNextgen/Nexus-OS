# UX audit: firstrun (first 10 minutes)

Scope: first screen (`#`), welcome note, atlas, island panel, skill room, dock and menu, Ctrl+K palette, Today's path, Journal, theme, widths 320, 390 and 1280. Screenshots are in `/tmp/audit/firstrun/`. Fonts from Google and the `/api/tutor` 404 are excluded as expected.

## 1. Verdict

- On desktop (1280) a new student can start in under a minute: the welcome card has one clear button, the island panel explains prerequisites, and the skill room is a usable two-column lesson with a breadcrumb back to the map.
- On a phone the guidance disappears. The welcome note shrinks to a pill that drops the explanation of what Nexus is, and once it is dismissed no next-step button stays visible.
- The dock is the weakest chrome: at 320 it is seven unlabelled icons with Search clipped to zero width, and at 390 "Workshop" is cut to "Worksh...".
- Today's path starts at 1/3 before any work is done, and the lesson and Journal use undefined terms ("folds", "boss gates") that a beginner cannot decode.
- Single biggest obstacle: a phone student who taps once and dismisses the welcome note has no sign of what the app is or what to do next. Fix that before any polish.

## 2. Findings

Entry-point count: on the 1280 first screen about 30 tappable targets (5 top bar, 4 welcome note, 2 Today's path, 3 zoom, 8 islands, 8 dock), three of which are the same "Continue: Types & memory" action. On 390 with the welcome pill open, about 23.

| ID | Priority | Where (route, width, theme) | What is wrong | Screenshot | Suggested fix |
|---|---|---|---|---|---|
| FR-01 | P0 | `#` atlas, 320, light | The welcome pill's "New here?" text and the dark "Start: Types & memory" chip are drawn on top of each other, so the first thing a student reads is garbled. | `02-home-320.png` | At widths under about 360, drop "New here?" or move the chip onto its own line. |
| FR-02 | P1 | `#` atlas, 390 and 320, light | After the welcome pill is closed, no "Continue" control is visible. Today's path collapses to a "1/3" header, so the next step is hidden behind a tap that nothing hints at. | `02-phone-after-close-390.png`, `03-phone-today-expanded-390.png` | Keep one visible "Continue: <skill>" pill on phones, or expand Today's path on the first visit. |
| FR-03 | P1 | `#` atlas, 320, light | The dock shows seven icon-only buttons with no labels (Studio, Lab and Research are guesswork). The eighth, Search, has zero width and is clipped out of reach. Measured: Search 0x0 px. | `02-home-320.png` | Keep labels at 320 (or two rows), and make Search reachable from the dock or the top bar only. |
| FR-04 | P1 | skill room `#skill-*`, 390, light | The sticky room bar (Notes, Flowcharts, Think) scrolls under the fixed HUD (logo, search, streak). Buttons and words overlap while reading the lesson. | `04-skill-scroll2-390.png`, `05-skill-scroll3-390.png` | Offset the room bar below the HUD, or hide the HUD while a lesson is being read. |
| FR-05 | P1 | skill room `#skill-*`, 1280, light | The fixed dock sits over the bottom of the first lesson, covering the step buttons 1 to 5, the Store input row and the Back and Next buttons until the page is scrolled. | `03-first-skill-desktop-1280.png` | Hide the dock inside lesson views, or add bottom padding equal to the dock height to the lesson stage. |
| FR-06 | P1 | `#journal`, 390 and 1280, light | Achievement cards squeeze the description into a narrow column. "Finish your first lesson" wraps to four short lines, the card heights differ, and "Island hopper" has its icon in a different place from the others. | `02-journal-desk-1280.png`, `03-journal-mid-390.png` | Give the description the full card width and align icon and title in one row. |
| FR-07 | P1 | `#` atlas, all widths | Today's path counts "Review queue is clear" as done, so a brand-new student starts at 1/3 with 0 of 1 lessons and 0 of 5 answers. The ring promises progress before any work. | `02-home-settled-1280.png`, `02-home-settled-390.png` | Count the review goal only after the student has done a review, or show 0/3 until a real action. |
| FR-08 | P1 | all routes, light and dark | There is no theme control. Dark mode follows the operating system only; the menu has no theme item and the page code never sets the theme attribute. A student who wants the other theme cannot change it. | `02-home-dark-390-dark.png`, `02-home-dark-1280-dark.png`, `03-menu-open-390-dark.png` | Add a Theme item to the menu with System, Light and Dark choices. |
| FR-09 | P1 | `#` atlas, 390 and 320, light | On phones the welcome pill hides the explanation (the "Eight paper islands... Play, Read, Test" text and the "What is Nexus?" link). The only way to learn what the app is on a phone is the menu, which opens a separate marketing page. | `02-home-settled-390.png`, `03-about-from-menu-320.png` | Show one line of what Nexus is inside the pill, or let the pill expand to the full note on first visit. |
| FR-10 | P1 | skill room, Journal, dock | Undefined terms a beginner meets in the first ten minutes: "0 of 8 folds" in the skill header, "seven boss gates" in the Journal, "Break it", "Flowcharts", "Atlas", and the "Studio" versus "Lab" pair in the dock. No glossary or tooltip explains them. | `02-skill-first-390.png`, `02-journal-desk-1280.png` | Replace "folds" with "steps"; add a one-line explanation under the dock labels or a short glossary linked from the welcome note. |
| FR-11 | P2 | `#` atlas, 390, light | The dock label "Workshop" is truncated to "Worksh..." (measured: text wider than its box). | `02-home-settled-390.png` | Shorten the label to "Play" or "Games", or wrap it to two lines. |
| FR-12 | P2 | `#` atlas, 1280, light | The same "Continue: Types & memory" action appears three times in the first screen: top bar, welcome card and Today's path. | `01-home-1280.png` | Keep the welcome card's button and the Today's path button; remove the top bar chip on the atlas. |
| FR-13 | P2 | `#` atlas, 390, light | With Today's path expanded, the map shrinks so far that the island labels are about 8 px and hard to read. | `03-phone-today-expanded-390.png` | Collapse Today's path into a single row, or let the map keep a minimum height. |
| FR-14 | P2 | Ctrl+K palette, 390 and 1280, light | "binary search" puts "Binary search tree insert" above "Binary search". "raft" shows a GitHub link (opens in a new tab) in the same list as lessons with no label. The type tags (Skill, Topic, Algorithm, Design) have no legend. | `03-palette-binary-390.png`, `05-palette-raft-390.png` | Rank exact title matches first; label external results; add a short legend for the tags. |
| FR-15 | P2 | `#journal`, 390, light | On a first visit "Review now" is greyed out with no reason, and "Reset progress" sits beside it as a normal-looking button. A new student could read the reset as the main action. | `02-journal-top-390.png` | Explain the disabled state in one line, and style Reset as a danger action away from the main row. |
| FR-16 | P2 | `#` atlas, 1280, light and dark | Below the cloud band the map leaves about 180 px of blank background, which looks unfinished. With the island panel open, the right-hand islands (Databases, Operating systems, Software and web, Automation) are hidden under the panel. | `01-home-1280.png`, `02-island-desk-1280.png` | Extend the sky artwork to the bottom of the map and let the map pan so that islands stay visible beside the panel. |
| FR-17 | P2 | welcome note "What is Nexus?", 1280 | The link leaves the app for a separate landing page with its own "Open the app" button, so the student has to find the way back. | `02-tour-after-1280.png` | Open the explanation as a panel inside the app, or add a visible "Back to the atlas" link on the landing page. |
| FR-18 | P2 | skill room tabs, 390, light | The tab row (Learn, Resources, Practise, Tutor) is cut at the right edge, so Notes is hidden off-screen with no scroll cue. | `02-skill-first-390.png`, `02-practise-tab-390.png` | Add a fade or scroll cue, or wrap the tabs on phones. |

## 3. Missing

- A phone-visible "what is this and what do I do first" line after the welcome note is dismissed (see FR-02 and FR-09).
- A theme control (FR-08).
- A glossary or inline definitions for the app's own words: folds, boss gates, Atlas, Studio, Lab, Kernel Command (FR-10).
- An empty-state explanation for the Journal and review queue on a first visit (FR-15).
- A beginner marker on the search results or the island list, such as "Start here if you are new to computing". The Programming island is the first one, but nothing on the map says so.
- A visible way to return from the "What is Nexus?" landing page inside the app (FR-17).

## 4. Good

- The 1280 first screen has a clear hierarchy: one dark primary button in the welcome card, and Today's path with concrete goals beside it.
- The island panel explains where the island sits ("A starting island with no prerequisites. Opens the way to Algorithms, Operating systems, ...") and shows a prerequisite tree and the playable game.
- The skill room on desktop is a usable two-column lesson: the interactive "Break it" toggle and memory grid sit beside the Learn, Resources, Practise and Notes tabs, with a breadcrumb back to Atlas.
- The Ctrl+K palette finds the right item for "tcp" (TCP, UDP and congestion control, first) and for "raft" (Raft leader election, first), and it closes on Esc.
- Closing the welcome note keeps it closed after returning to the atlas, which is replaced by a Storybooks chip.

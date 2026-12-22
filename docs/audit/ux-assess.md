# UX audit: assess (practice, review queue, mock exams, progress)

Scope: skill-room Practise tab, spaced review queue, Journal (level, streak, achievements, mastery heatmap, boss gates and mock exams), today's path, Library and Research shelves. Built app in `dist/`. Screenshots in `/tmp/audit/assess/run/` (phone 390 px, desktop 1280, dark at 390 for key screens). Scratch drivers in `/tmp/audit/assess/run*.py`. Google Fonts and external hosts are blocked in this sandbox and are not reported. The `/api/tutor` 404 is the static server and is not reported.

## Verdict
1. A student can practise and learn from a wrong answer today: each answer shows the reasoning, and missed items go to a review queue with a visible count.
2. The mock exam works mechanically (autosave, resume after reload, flags, section jumps, countdown), but the exam is unsafe to finish by accident and the result misreports unanswered questions as wrong.
3. The diagnostic that is supposed to say what to study next is built on that same error, and it is unreadable on a phone.
4. Code-trace questions lose the lines that determine the output on a 390 px screen, with no visible cue to scroll.
5. Biggest obstacle: the mock exam's "Finish exam" ends a two-hour paper in one tap with no confirmation, and the score and weak-skill list then count the 110 unanswered questions as misses.

## Findings (most serious first)

Screenshot paths are under `/tmp/audit/assess/run/` unless marked otherwise.

| ID | Pri | Where (route, width, theme) | What is wrong | Screenshot | Suggested fix |
|---|---|---|---|---|---|
| A1 | P0 | `#journal`, Boss gates, Mock exam I, 390 and 1280, light | "Finish exam" sits beside the timer and ends the paper at once with no confirmation. Reproduced at 2 of 112 answered: result "0 of 112, 0% correct, +0 XP". The same happens at 1280. | `ex-start-q1-390.png`, `ex-results-top-390.png`, `ex-results-top-1280.png` | Confirm before finishing, stating "N unanswered, M flagged", and offer "Keep going". Move Finish away from the timer and make it a secondary action. |
| A2 | P0 | Mock exam results, 390 and 1280 | Unanswered questions count as wrong in the score, in each domain's percentage and in "Missed most often" (`60-journal.js` finishExam compares `-1` with the correct index). A student who answered 2 questions sees "Programming: 0%" and "Types & memory: 2 missed", which is the wrong advice. | `ex-results-top-390.png`, `ex-results-top-1280.png` | Report answered, correct, wrong and unanswered separately. Compute the diagnostic from answered questions only, and say how many questions each domain has been answered. |
| A3 | P1 | Mock exam results, 390, light and dark | The results page forces two columns (inline `grid-template-columns`). The radar is about 130 px wide, so its labels are unreadable. The domain table runs past the card and the Score column is cut off. The "Play Algorithm Forge" and "Visit Algorithms" buttons clip their text ("y Algorithm Fo"). In dark mode the clipped button text is nearly invisible. | `ex-results-top-390.png`, `ex-results-scroll1-390.png`, `ex-results-scroll2-390.png`, `ex-results-scroll1-390-dark.png` | Stack the results into one column below 600 px. Give the radar a minimum width with a list fallback. Let the table scroll inside its card or use a card layout. Let buttons wrap. |
| A4 | P1 | Skill-room practice and exam, 390, light and dark | Code blocks do not fit. In practice question 2 the `printf` line is cut after `x, y, z` (`pre` scrollWidth 378 against clientWidth 296). In exam question 4 the `printf` argument list and the `*pp` line are cut. The line that decides the output is the one that gets hidden. The only scroll cue is a hidden horizontal scrollbar. | `code-q2-390.png`, `code-q2-390-dark.png`, `ex-q4-after-3-flag-scrolled-390.png` | Wrap long lines, or shrink the code font under about 14 px so a line fits. Otherwise show a visible scroll affordance and a "scroll sideways" hint. |
| A5 | P1 | Mock exam results, all widths | There is no per-question review after the exam. The page does not show which questions were wrong, the correct answers or the explanations. The only route is the review queue, which holds at most 10 items per session and shows a question only after it is due. | `ex-results-top-1280.png` | Add a result list: each question with your answer, the correct answer, the explanation, and a filter for wrong or unanswered. |
| A6 | P1 | Mock exam, 390 and 1280 | The last question's "Review answers" button does not open a review. It jumps to the first flagged or unanswered question (it jumped to Question 3 of 112 in the run). The section chips and question grid show answered state for one domain at a time, so a student cannot see all unanswered or flagged questions before finishing. | `ex-review-answers-click-390.png`, `ex-start-q1-390.png` | Add a review screen listing all 112 questions by domain with answered, flagged and unanswered states. Make "Review answers" open it. |
| A7 | P1 | Skill room, Practise tab, after 17 answers, 390 | The "Done" card offers only "Go again". Nothing takes the student to the 12 missed questions or to the review queue. The text says only "Missed questions are in your review queue for today." | `done-390.png` | Add "Review 12 now" and "Back to the lesson" buttons to the Done card. |
| A8 | P1 | Journal and HUD, 390, light | Today's path counts "Review queue is clear" as done for a brand-new student. Fresh profile shows 1/3 with nothing answered. | `today-fresh-390.png`, `atlas-fresh-390.png` | Count the review goal only after the student has cleared a review today, or show it as "No reviews due" without a tick. |
| A9 | P1 | HUD (all routes), 390 | The red review chip is clipped and overlaps the search and level pills: it reads "1 to revi" or "2 to revi" with the rest hidden. The review count is the main "what to do next" cue. | `q01-text-after-390.png`, `review-after-390.png`, `review-queue-390.png` | Shorten the label to a count with an icon, or give it its own row. Check the HUD at 360 px. |
| A10 | P1 | Journal, boss gates, 390 and 1280 | A gate shows "Best: 71 of 112" with no percentage and no pass line. The student cannot tell whether a score is a pass. Achievements use a 75% line that the gate never states. | `gates-seeded-390.png` | Show the percentage and the pass line on each gate card and on the results page, e.g. "71 of 112 (63%). Pass at 75%." |
| A11 | P2 | Mock exam results, 390 | The "Back to the atlas" button returns to `#journal`, not the atlas. Reproduced: the hash stays `#journal` and the journal stays open. | `ex-results-top-390.png` | Rename to "Back to the journal", or really go to the atlas. |
| A12 | P2 | Review queue copy, Journal | The text says missed questions come back "after 1, 2, 4, 8 and 16 days". Code and reproduction: a miss is due today, and the first correct answer sets the next due date 2 days out (saved as 2026-12-12 after an answer on 2026-12-10). The 1-day step is never used. | `review-queue-390.png` | Make the copy match the schedule, or change the intervals to 1, 2, 4, 8, 16 days. |
| A13 | P2 | Journal achievements, 390, when badge art has loaded | Achievement descriptions wrap into a narrow column beside the badge, one or two words per line, in the cards that have art. Cards without art are full width. | `achs-art-390.png` | Put the badge above the text, or make the text span the full card width. |
| A14 | P2 | Journal mastery heatmap, 390 | Each skill is a ~20 px square with no visible label, and the "Practised" and "Mastered" tints are close. Hard to tap or read. | `heat-seeded-390.png` | Use larger targets (44 px minimum) and a legend with numbers, or a list view. |
| A15 | P2 | Mock exam question grid, 390 | Flagged questions are marked by a tiny red corner and a faint tint, which is colour-only. | `ex-q4-after-3-flag-scrolled-390.png` | Add a flag icon and a "flagged" word in the grid button's label. |
| A16 | P2 | Mock exam, 390 | "Leave for now" says the clock keeps running, but only in a `title` tooltip, which touch users never see. | `ex-left-journal-390.png` | Show the rule on screen when the exam is left, and when it is resumed. |
| A17 | P2 | Sticky HUD over all routes, 390 | The translucent header covers the top of the question and options (option A) and the tab bar on scroll, and text shows through behind it. | `q01-text-after-390.png`, `journal-achs-390.png` | Make the header opaque, or hide it while the exam or practice card is in focus. |
| A18 | P2 | Research shelf, 390 | The header says "Refreshed daily from arXiv" but shows "last update 3 Dec 2026" when today is 10 Dec. | `shelves/04-research-390.png` | Show the true age, or say "Last updated 3 Dec" with a warning when it is over 2 days old. |
| A19 | P2 | Journal player card, 390 | "Reset progress" sits beside "Review now" with the same weight. It needs two taps, but a student could still wipe progress by accident. | `/tmp/audit/assess/01-journal-390.png` | Move it to a secondary menu, or confirm with a dialog. |

## Missing
- A per-question list of wrong answers and explanations after a mock exam (A5).
- Pass mark and percentage on the boss gates and results (A10).
- A review screen before finishing an exam, showing unanswered and flagged questions across all domains (A6, A1).
- Accuracy over time for each skill. Mastery is folds, and the review queue shows box counts only. Nothing shows how often a skill is answered right.
- The date of the next review. The queue says "N due today" and "Box N cards", but not when the rest come due.
- A notice when the exam clock ran out while the student was away. Not verified: the code finishes the paper on resume, but I did not reproduce it.
- A "Continue to next review" or "Study next" action after a mock exam, beyond the two weak islands.

## Good
- Practice gives instant feedback: the right option turns green, the chosen wrong one red, and the explanation names the reasoning. Option tap targets are 296 by 50 px on a 390 px phone.
- Mock exam state is saved after every change. After a reload the answers, the flag, the section and the clock were all kept (run3, 2 of 112 answered, Question 35 resumed).
- Section chips show per-domain counts, and the question grid jumps within a domain. Desktop layout at 1280 is clean, with the timer, the chips and the question in one view.
- Boss gates unlock visibly ("Opens at 25% mastery") and show the best score and a Sit again button. The results page at 1280 has a useful "Where to go next" list linking each weak island to its simulation.
- Review is well signposted: a count on the HUD, a badge on the Journal dock, a review card in the Journal, and a "Review now" button.

## Not tested
- The Claude tutor, the live research feed and the "How does this connect" button (they need the server).
- The timer running out on a real clock (a short run was not made).
- Achievement toasts when unlocked.

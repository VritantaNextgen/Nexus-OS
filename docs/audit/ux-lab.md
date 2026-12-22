# UX audit: Algorithm Lab (`#lab`, `#lab-<id>`)

Auditor: lab. Phone is 390 x 844 unless marked. Screenshots: `/tmp/audit/lab/`. Built app: `/home/claude/nexus-os/dist/` (served on port 8765 for the test).

## 1. Verdict

1. A student can study one algorithm at a time here, mainly on a laptop, and from the chapter link "Watch it run". The step notes and controls work.
2. On a phone the core promise ("pseudocode lit up line by line") fails: in the seven players measured, the highlighted line sits below the fold and under the bottom bar while the note is on screen.
3. Wide tables (TCP congestion, geohash, page replacement, FCFS) scroll sideways with no cue, lose their row labels, and push the playback controls off screen as they grow.
4. Finding and ordering are weak: 451 items in 213 sections (about 47,000 px tall on a phone), search misses acronyms and matches inside words, and nothing says what to learn first.
5. Biggest single obstacle: the pseudocode-to-picture link on a phone (L-01). Fix that and the table and controls problems (L-02, L-03) before adding features.

## 2. Findings (most serious first)

| ID | P | Where | What is wrong | Screenshot | Suggested fix |
|---|---|---|---|---|---|
| L-01 | P0 | `#lab-quicksort-lomuto`, `#lab-dijkstra`, `#lab-avl-insert`, `#lab-fcfs`, `#lab-tcp-congestion` and the other players; 390, light | The pseudocode starts at y 720 to 830. After two steps the highlighted line measures y 767 to 1283 (the bottom bar starts at y 766). The note sits at y 480 to 650, so the student sees the note and the picture but never the line the note refers to, unless they scroll on every step. Nothing scrolls the active line into view. | `p-quicksort-lomuto-390-0top.png`, `p-quicksort-lomuto-390-1step.png` | Scroll the active line into view on each step (block: nearest), or move a compact pseudocode strip between picture and controls so that the note and the active line share one screen. |
| L-02 | P1 | `#lab-page-lru`, `#lab-tcp-congestion`, `#lab-fcfs`, `#lab-geohash`, `#lab-consistent-hash-vnodes`; 390, light | Tables are wider than the 330 px stage. They scroll inside `.al-tw` with no bar or fade. Page replacement: after scrolling right, the row labels (Frame 0 to 2, Fault?) leave the screen, so cells cannot be matched to frames. TCP: the last column ("What the loss rule does") shows fragments such as "c a". FCFS: the Waiting column is hidden. Geohash: the High column is cut at the edge. | `p-page-lru-390-1step.png`, `focus-page-lru-table-scrolled-390.png`, `p-tcp-congestion-390-1step.png`, `p-fcfs-390-1step.png`, `p-geohash-390-2last.png` | Sticky first column. On narrow screens stack each row as a card, or transpose tall tables. Add a visible scroll cue. |
| L-03 | P1 | `#lab-tcp-congestion`, `#lab-geohash`; 390, light | The stage grows with each frame. TCP: stage 220, then 323, then 850 px; the controls sat 346 px below the stage top at the first frame and 953 px below it at the last. Geohash: 220 then 743 px. At the last frame the Next and Play buttons are off screen, and the table covers the screen. | `p-tcp-congestion-390-2last.png`, `p-geohash-390-2last.png` | Fixed stage height with its own scroll, or keep the playback bar sticky above the bottom bar. |
| L-04 | P1 | `#labQ` search, 390 | Matching is substring-based and ignores spaces. "RSA" returns "Tree traversals" and "FAT block chain traversal" (the word "traversal" contains "rsa"). "sha" returns "Cocktail shaker sort" and "Floyd-Warshall". Acronyms fail: "FFT" returns 0 results (the item is "Fast Fourier transform"), "bplus" 0, "hash ring" 0. "quick sort" returns 0 while "quicksort" returns 4. | `list-search-fft-390.png`, `list-search-lru-390.png` | Match whole words, ignore spaces, and add an alias field per algorithm (FFT, B+ tree, RSA, LRU, hash ring). |
| L-05 | P1 | `#lab`, 390 and 1280 | No learning order. Sections follow registry order: Sorting, Graph search, Backtracking, Dynamic programming, Trees, CPU scheduling. Nothing marks where to start, what needs what, or the level. A student cannot tell which of 451 to learn first. | `home-390.png` | Order sections by the curriculum skill order, and add a "Start here" row per domain that follows prerequisites. |
| L-06 | P1 | `#lab`, 390 | The list is about 47,180 px tall on a phone. The Dynamic programming section starts about 1,850 px down. "← All algorithms" resets the list to the top (measured scroll 600 to 0), so a student loses their place after every algorithm. No jump index and no collapsing sections. | `list-dp-390.png`, `focus-after-back-390.png` | Restore the scroll position on return. Add a domain/family jump index or collapsible sections, with sticky section headings. |
| L-07 | P1 | Any player, 390 | "How it works", Time/Space and "Requires" start about 2,000 px down the player, after the pseudocode (about 720 px) and the input form (about 1,190 px). The complexity is hard to reach. | DOM measurement only (no screenshot) | Move the summary and complexity up under the title, or add a "Complexity" jump link near the controls. |
| L-08 | P2 | Any player, 390 | The speed and scrub controls are small. The scrubber is 207 x 16 px, so its thumb is hard to grab; Play is 78 x 40 px, under the 44 px target. Step buttons are 44 x 44 px. | `p-quicksort-lomuto-390-1step.png` | Make the scrubber 44 px tall with a larger thumb; make Play 44 px tall. |
| L-09 | P2 | Players with indented code, e.g. `#lab-lcs`, `#lab-n-queens`; 390 | When a pseudocode line wraps, the continuation returns to the left margin (for example the LCS "else:" line), so the nesting is lost. | `p-lcs-390-1step.png`, `p-n-queens-390-2last.png` | Hanging indent on each `<li>` (padding-left plus negative text-indent). |
| L-10 | P2 | Any player scrolled, 390, light | The top bar has no solid background, so content shows through it: "Read the chapter: DP & greedy" is readable behind the search icon. | `p-n-queens-390-2last.png`, `p-fcfs-390-1step.png` | Give the bar a solid or blurred background. |
| L-11 | P2 | `#lab-tcp-congestion` at the last step, 390 | The "Achievement: Lab explorer" toast covers the middle of the table at the moment of completion. | `p-tcp-congestion-390-2last.png` | Show the toast at the top or dismiss it after about 2 s. |
| L-12 | P2 | `#lab` after a cold load, 390 | No family covers appear (0 of 213 section headings have an image). The art index loads after the list has rendered, and `renderLabList` is not called again when it arrives (`site/app/90-boot.js`). Covers appear only after a filter or search click. Art exists for 183 of 210 families (400 of 451 algorithms). | `home-390.png` (no covers), `list-os-covers-390.png` (covers after a click) | Call `renderLabList()` when the art index loads. |
| L-13 | P2 | `#lab` with a domain filter, 390 | The count line does not follow the filter. With "Operating systems" selected the list shows 53 items, but the header still says "451 algorithms you can step through". | `list-os-covers-390.png` | Show "53 of 451" while filtered. |
| L-14 | P2 | Domain pills, 390 | The pill "Algorithms" is the data-structures-and-algorithms domain (182 items). Its name does not match the others ("Operating systems", "Software & web"). | `home-390.png` | Rename to "Data structures & algorithms". |
| L-15 | P2 | `#lab-consistent-hash-vnodes`, bad input `x,@,-1,zz`, 390 | The text is accepted as node names, no error is shown, and the lab shows "Stopped: no answer." with no reason. | `p-consistent-hash-vnodes-390-4bad.png` | Say which rule failed (for example "no nodes, so no key has an owner"). |
| L-16 | P2 | Presets on any player, 390 | A preset click overwrites the typed input, runs at once (it autoplays), and gives no undo. The speed setting carries over. | `p-rsa-390-3preset.png` | Fill the form and wait for "Run it"; keep a "reset to default" button. |
| L-17 | P2 | `#lab-bplus-insert`, 1280 | The stage stays 220 px tall while the right column is about 1,890 px tall, so the picture is small and the input form is far below the fold. | `bplus-1280-step2.png` | Let the stage grow with the view, or place the input under the picture. |
| L-18 | P2 | Edge-list players (`#lab-dijkstra`, `#lab-bfs`); 390 | The edge format ("A-B 4", weight optional) appears only in the field label. Examples exist only through presets. Read from the DOM (no screenshot). | none | Add a placeholder or a one-line example under the field. |

## 3. Missing

- A learning path or "Start here": no order, no prerequisites linked to the curriculum, no level.
- Next and previous algorithm within a family, and an "up next" prompt when one finishes (the tick and XP happen, then nothing).
- A shareable link that carries the input. The URL is only `#lab-<id>`, so a typed input is lost on reload.
- Progress per family or domain. The only count is a global "0 watched" line.
- A "reset to default" input and undo after a preset.
- A complexity comparison across a family (all sorts, all page-replacement policies).
- A link from a player back to its family section in the list (only "← All algorithms" to the top of the list).

## 4. Good (keep these)

- Step notes carry the arithmetic, for example FCFS: "P2 runs from 8 to 12. Turnaround 12 − 1 = 11; waiting 11 − 4 = 7."
- Input errors name the field and the format: "Board size n: a whole number"; edge errors say to write each edge as "A-B 4".
- Playback has 44 px step buttons, Replay at the end, speeds 0.5x to 4x and arrow-key stepping. The desktop split places pseudocode beside the picture.
- Dark mode keeps the B+ tree player readable (`bplus-dark-390-step4.png`).
- Chapter pages link into the Lab ("Watch it run", `site/app/40-skill.js`), and watched algorithms get a tick and XP.

## 5. Method and limits

- Players checked at 390 x 844 (21 algorithms, all six views): array (quicksort-lomuto, merge-sort, fft), graph (dijkstra, bfs, raft-election, disk-scan), grid (n-queens, grid-bfs), table (lcs, page-lru, tcp-congestion, rsa, geohash, consistent-hash-vnodes), tree (avl-insert, bplus-insert, bst-insert), gantt (fcfs, priority-np, cfs-vruntime). Each got: first, previous, next, last, play and pause, 4x speed, every preset, and one bad input.
- Spot checks: 1280 (B+ tree player, list) and dark mode (B+ tree player, 390).
- The brief names `/tmp/audit/shot.py`, which is not present here. I used Playwright scripts in `/tmp/audit-lab-tools/` and wrote screenshots to `/tmp/audit/lab/`. No repo file was changed except this report.
- The app scrolls inside `#v-lab`, not the window. Measurements were taken on that container.
- Fonts were not judged (Google Fonts blocked). The `/api/tutor` 404 comes from the static test server, not from the Lab.
- Findings L-07, L-14 (label text), L-18 and the search results were reproduced from the DOM rather than from screenshots.

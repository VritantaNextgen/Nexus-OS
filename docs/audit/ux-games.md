# UX audit: games (16 simulations)

Scope: the 8 Workshop island games (`#sim-<id>`, `#workshop` for Kernel Command) and the 8 System Design Studio games (`#design-game-<id>`). Phone = 390 px, desktop = 1280 px. Screenshots live in `/tmp/audit/games/` (per the brief's convention).

## Verdict

1. A student can learn the concepts from these games. The feedback text is strong, and the loss messages name the cause and the fix.
2. On a phone, the games are hard to play. The scene is 490 to 1780 px tall, and the controls start 1010 to 1865 px down the page, so a student works blind one screen away from the goal and the verdict.
3. The biggest obstacle is that scene and controls are separated on a phone (G-01). The verdict stamp is also scrolled out of view when a student is at the controls (G-02), and the goal scrolls away too (G-03).
4. Desktop (1280) works: the scene sits left and the level list and notes sit right. Only one desktop screenshot was taken, so treat desktop as checked at geometry level only.
5. Clearest to most confusing (judgement, see ranking below): Cache Clash and Shard Shuffle are the easiest to pick up; Packet Router Tycoon is the hardest to start.

## Findings

| ID | Priority | Where (route, width, theme) | What is wrong | Screenshot | Suggested fix |
|---|---|---|---|---|---|
| G-01 | P1 | All 15 sim routes, 390 px, light | The first control block starts 1010 to 1865 px down the page on an 844 px screen (heap-arena 1223, query-dungeon 1188, packet-router 1562, zero-trust 1671, macro-factory 1760, estimate-it 1865). Scene SVG heights run 490 to 1780 px. The student must scroll past the whole scene to find what to click, then scroll back to see the result. | `/tmp/audit/games/heap/04-l1-390.png`, `/tmp/audit/games/p390/sim-packet-router-390-sandbox.png` | Cap scene height on narrow screens and put the action tray in a sticky bottom sheet, or put controls directly under the bar. Pan the scene instead of stacking everything. |
| G-02 | P1 | All sims, 390 px, light and dark | The win or loss stamp (`.nxs-stamp`) sits at the top of the scene. After a click at the controls it measured 453 px above the viewport (heap-arena, after `read *p` on NULL). The student sees the one-line `say` text but not the "Try again" verdict. Losses also fire no toast, so nothing else signals them. | Measured in probe, no screenshot | Show the verdict next to the controls (or sticky over them), and bring it into view when a run ends. |
| G-03 | P1 | Challenge levels, 390 px | The level goal (`.nxs-goal`) is at the top of the host. While the student works at the controls, the goal they are trying to meet is off-screen. | `/tmp/audit/games/heap/04-l1-390.png` (goal above the fold, controls below) | Pin a one-line goal with a "see goal" toggle at the top of the host, or repeat it above the controls. |
| G-04 | P1 | Any challenge click that scrolls, 390 px and dark | The fixed top HUD (logo, search, streak) covers the game title after a challenge pill scrolls the page. Heap-arena L1 shows "eap & Pointer Are" under the buttons. Kernel Command shows "Kernel Comma" under the HUD. Query Dungeon dark L1 shows "ery Dungeon &" under the HUD. | `/tmp/audit/games/heap/04-l1-390.png`, `/tmp/audit/games/kernel/02-kernel-390-390.png`, `/tmp/audit/games/dark/04-qd-l1-390-dark.png` | Add a scroll margin equal to the HUD height on the sim host (`scroll-margin-top`), or scroll the host to a block offset past the HUD. Affects the `scrollIntoView` calls in `site/app/72-simroom.js` and `70-workshop.js`. |
| G-05 | P1 | Partition Panic (Studio), 390 px | Goal and controls assume the words R, W, N and "quorum". The first challenge says "Set R and W, then press Run", and the control is labelled "Write quorum W = 1 +". Nothing defines R or W before the student has to guess. The R + W > N rule appears only in the loss text, after the first failure. | `/tmp/audit/games/p390/design-game-partition-panic-390-L1.png` | Add a one-line definition on the first challenge (what R and W are, and the R + W > N rule) and a hint control that shows the rule before the first run. |
| G-06 | P1 | Estimate It (Studio), 390 px, L1 | The scene is 1783 px tall at L1 and the Submit control sits at about 2158 px, roughly two and a half screens down. A student who finishes the blocks has to scroll the whole tray to submit. | `/tmp/audit/games/p390/design-game-estimate-it-390-L1.png` (its toast is from my scripted win, ignore it) | Make Submit and Undo sticky, and make the block tray a collapsible list rather than stacked cards. |
| G-07 | P1 | Macro Factory, 390 px, sandbox and L1 | The sandbox scene is 1319 px tall with 78 SVG labels. The goal depends on the word "cells" ("9 cells differ"), which is never defined in the game. | `/tmp/audit/games/p390/sim-macro-factory-390-sandbox.png` | Define "cell" once in the first line, highlight the differing cells per column, and shorten the scene so the first Run is above the fold. |
| G-08 | P1 | Packet Router Tycoon, 390 px, sandbox | The sandbox starts blank ("Build anything") with no step. The first hint for challenge 1 is shown only in the feedback line under a 1052 px scene (about 1560 px down), so the student does not see it on a first screen. Pressing "A → B" on an empty board shows an ARP explanation with no next step. | `/tmp/audit/games/p390/sim-packet-router-390-sandbox.png`, `/tmp/audit/games/p1280/sim-packet-router-1280-sandbox.png` | Start from a guided first build with a numbered checklist (place switch, cable A, cable B, cable C, send). Move the hint to the top of the host. |
| G-09 | P2 | Outage Drill, 390 px, sandbox | About 944 px of control pills (traffic, incident, defence, breaker and so on, roughly 30 options) with no grouping. Two targets measure under 36 px. | `/tmp/audit/games/p390/design-game-outage-drill-390-sandbox.png` | Group the pills into labelled sections and collapse the defence options under a disclosure. Make all tap targets at least 44 px. |
| G-10 | P2 | Zero-Trust Tower Defense, 390 px, sandbox | The sandbox line says "Switch things on and off and watch what gets through" but never says what success looks like. The challenge is about rule order (first match wins), which only the loss text explains. | `/tmp/audit/games/p390/sim-zero-trust-390-sandbox.png` | Add a one-sentence success condition to the sandbox line, such as "A good setup lets no attack through and no customer blocked". |
| G-11 | P2 | Level pills in all challenge hosts, 390 px | Level buttons 1 to 5 measure just under 36 px. The cleared state is shown only in the side list (`#simSide`), which on a phone sits after the scene. Inside the game, a student cannot see which levels they have already cleared. | `/tmp/audit/games/heap/04-l1-390.png` | Mark cleared levels on the in-host pills, and raise the pill size to 44 px. |
| G-12 | P2 | Win toast, 390 px | "Level cleared: +150 XP..." pops over the middle of the scene for several seconds, covering the MAC table and the scene labels. | `/tmp/audit/games/p390/sim-packet-router-390-sandbox.png` | Put the toast at the top of the viewport, or fold the XP line into the verdict stamp. |
| G-13 | P2 | Queue Quay (Studio), 390 px | The goals use "visibility timeout", "idempotency keys" and "dead-letter queue" without an inline definition. Loss text explains them, but only after the student has run and failed. | `/tmp/audit/games/p390/design-game-queue-quay-390-L1.png` | Add a one-line glossary entry per term, shown on hover or in a "What do these mean" line under the goal. |
| G-14 | P2 | Kernel Command (Workshop), 390 px | The Kernel panel is a long column: Gantt, four KPIs, five policy pills, a workload table, then the controls. The bottom dock covers the Workload table header row, and "Run the clock" sits below the table. | `/tmp/audit/games/kernel/02-kernel-390-390.png` | Put "Run the clock" and the policy pills above the table. Keep the dock clear of the table with bottom padding. |
| G-15 | P2 | Blueprint Board (Studio), 390 px | Goals are long sentences with architecture terms ("cache-aside", "wide-column"). The 949 px scene pushes Run traffic down to about 1726 px. | `/tmp/audit/games/p390/design-game-blueprint-board-390-L1.png` | Shorten goals to one sentence each, add a "hint" control, and move Run traffic next to the parts palette. |

## Ranking (clearest to most confusing)

Judgement based on the 30-second test: goal, first click, feedback quality, and phone fit. Based on the geometry, screenshots and scripted and real clicks listed under Coverage.

1. Cache Clash (Studio). Numbers in the goal, compact scene (588 px), and a loss that names LRU and the fix.
2. Shard Shuffle (Studio). Compact scene (600 px), concrete goals, and a loss that explains ranging by time.
3. Scale Quest (Studio). Concrete user and cost targets, and the loss names the idle app servers and the missing balancer.
4. Query Dungeon & Locksmith (Workshop). Each insert explains itself on the spot (verified with real clicks), but two rooms in one game add load.
5. Heap & Pointer Arena (Workshop). Per-level intro, and a NULL free explains itself (verified with real clicks). Verdict is off-screen (G-02).
6. Pipeline Architect (Workshop). Short scene in the sandbox (637 px) and clear win and loss copy.
7. Algorithm Forge (Workshop). The BFS and Dijkstra race is easy to see, but the terrain tools sit at about 1350 px.
8. Queue Quay (Studio). Clear numeric goals, but jargon and a 1008 px sandbox scene.
9. Kernel Command (Workshop). Its finding sentence is the clearest line on the page, but it is a long form-like column.
10. Partition Panic (Studio). R, W and quorum go undefined (G-05).
11. Outage Drill (Studio). Loss text explains the retry storm well, but about 944 px of pills.
12. Zero-Trust Tower Defense (Workshop). The sandbox gives no success condition, and the rule-order idea is hidden.
13. Estimate It (Studio). Clear question text per round, but the submit control is about 2158 px down (G-06).
14. Blueprint Board (Studio). Long goals, architecture vocabulary, and a 949 px scene.
15. Macro Factory (Workshop). Dense 1319 px scene, and "cell" is never defined (G-07).
16. Packet Router Tycoon (Workshop). Blank sandbox, 1052 px scene, and the first hint sits about 1560 px down (G-08).

## Missing

- A first-run walkthrough for each game. Each game has one line of sandbox text and that is all.
- A "show me" or hint control in the challenge host. The engines have demo scripts, but no hint control reaches the student.
- A sticky goal and a sticky verdict (G-02, G-03).
- Cleared markers on the in-host level pills (G-11).
- Inline definitions for the jargon in Partition Panic, Queue Quay and Blueprint Board (G-05, G-13, G-15).
- A visible success condition in every sandbox line (G-10 is the worst case).
- A way to see the loss for each level. The engine script has one loss per game, so the other levels' failure messages were not seen.

## Good (keep these)

- Loss messages name the cause and the fix. Examples: Cache Clash ("An eviction policy that counts how often a key is used keeps the hot set"), Packet Router ("B has no default gateway... outside its subnet"), Scale Quest ("Add a balancer to spread traffic").
- Query Dungeon and Heap Arena explain every click in the feedback line (verified with real clicks: "free(p) on NULL does nothing at all...", and each insert reports the page split it caused).
- Challenge goals use concrete numbers (Scale Quest, Cache Clash, Shard Shuffle).
- No horizontal scroll: document width equals 390 px in every 390 px run.
- SVG labels measure 13 px or more at 390 px on the 11 routes checked (7 Workshop, 4 Studio).

## Coverage and limits

- Real clicks: heap-arena (free(p), read *p in the sandbox), query-dungeon (four inserts, through a page split), packet-router ("A → B" on an empty board). Zero-trust "Run" showed no visible change within 700 ms and I did not pursue it. Kernel Command was not clicked; only its text and layout were checked at 390 px.
- Win and loss states were reached through each engine's own scripted demo (`playDemo`, the same dispatch the UI uses), not by my own play. I did not win any level by UI clicks alone.
- Geometry (control and scene positions) at 1280 px was measured for 15 routes in one scripted pass. Screenshots were taken for packet-router only. Dark mode was checked for two games (Cache Clash, Query Dungeon).
- Text size inside the SVG was measured for 11 of 15 routes. Not measured: queue-quay, outage-drill, estimate-it and blueprint-board.
- The static build returns 404 for `/api/tutor` in the console. This is a static-server artifact, not a finding, and I did not check whether production has a tutor.
- Fonts were not assessed (the sandbox blocks Google Fonts), per the brief.

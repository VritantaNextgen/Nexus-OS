# Algorithm content review: gaps-netdb

Group: `gaps-netdb` (21 algorithms). Files edited: `site/algos/gaps-netdb.js` (text, defaults, presets, frame line indices only) and the prose of `docs/algo_specs/gaps-netdb.md`. No logic, results, tests, `gen` or input keys were changed.

Gate after the edits: `python3 tools/verify_algos.py --files gaps-netdb.js` prints `algorithms=21 files=1 frames=5072 tests=87 random-runs=630`, `PASS (node half)`, `reference comparisons: 803`, `PASS`.

Scratch: `/tmp/algo-content-gapsnetdb/` (original copies `gaps-netdb.orig.js` and `spec.orig.md`, probe scripts, text dumps).

## Counts

- Summaries rewritten or corrected: 19 of 21 (amat, float-add, ipv4, tcp-rto, dhcp, bgp, split-horizon, shannon, csma, sql, er, bplus, fd-closure, dependency-preserving, 4nf, linear-hashing, join-order, checkpoint, shadow-paging). carry-lookahead and nonrestoring-division summaries were already correct and are unchanged.
- Complexity lines corrected: 5 (carry-lookahead, dhcp-dora, split-horizon, sql-eval-order, shadow-paging).
- Factual errors or overclaims in learner text fixed: 9 (listed under "Factual corrections").
- Learner notes corrected (wrong content, not just wording): 3 (carry-lookahead carry notes, bplus-delete borrow note, split-horizon round note).
- Frame line indices fixed: 14 call sites in 8 algorithms (list below).
- Default values changed for richer runs: 11 (list below). Presets relabelled, replaced or added where the default changed.
- Algorithms with a default run of 10 or more frames after the edits: 16 of 21. The other 5 cannot reach 10 frames without a logic change (see "Not changed").
- Spec prose edits: 10 (list below), each resolving an ambiguity the audit listed or correcting a statement.

## Factual corrections

1. **dhcp-dora, complexity.** Said "2 + 2 per server". The message count is one DISCOVER, one OFFER per server, one REQUEST and one ACK, so n + 3. Now `n + 3 for n servers`.
2. **carry-lookahead, carry notes.** The note for c2, c3 and c4 named the wrong bits (for example "c4 found from g2 or p2"). c_(i+1) depends on g_i and p_i; the code used `g${i-1}`. Now `g${i} and p${i}`, plus the lower terms.
3. **carry-lookahead, gate delay.** "independent of the width" was an overclaim. Now "a small fixed number of gate levels for one 4-bit block; wider adders chain such blocks".
4. **float-add, summary.** "the same work a real FPU does" overclaimed. A real FPU works in binary and rounds to nearest, ties to even; the lab uses decimal and round-half-up. Now says so.
5. **fd-closure-set, summary.** "tells you ... which FDs follow from the given ones" overclaimed. The closure tests one FD X->Y (Y inside X+) and a superkey; it does not list all implied FDs (the spec says so). Corrected.
6. **db-checkpoint, summary.** "Without a checkpoint the log grows forever" was not what the lab does; corrected to "in this lab nothing can be dropped without a checkpoint". The truncation rule is now stated as the lab's simple rule, with the missing detail named.
7. **bgp-best-path, summary.** The MED comparison is a simplification (real routers compare MED between routes from the same neighbouring AS by default), and steps such as IGP cost, route age and peer address are omitted. Both are now stated. Also MED and AS_PATH are defined.
8. **shannon-nyquist, summary.** The reason the largest-L search uses L² ≤ 1 + S/N was not given. Now: it is the largest L whose Nyquist rate does not exceed the Shannon limit.
9. **dependency-preserving, summary.** "schemas" now defined as tables.

## Honesty and simplification statements added

- amat-multilevel: writes and overlapping misses are left out.
- ipv4-fragmentation: header is always 20 bytes, no options; MTU and MF defined; RFC 791 source for the 576-byte default.
- tcp-rto: RFC 6298 section 2.4 1-second minimum is a SHOULD (checked against the RFC text); some real stacks use a smaller minimum. RTT defined.
- dhcp-dora: every server is assumed to answer; no timers or retries; lease and broadcast defined.
- split-horizon-and-poison: in the code both modes use the same rule (a neighbour whose next hop is this router gets 16), so the lab cannot show the difference. The summary now says so. The "Split horizon: stops at once" preset label was wrong (the cost settles in two rounds, not at once) and is relabelled.
- csma-ca: "the window doubles" changed to "roughly doubles (CW + 1 doubles)"; timing details left out; 802.11 OFDM windows (15 to 1023) named as the real values.
- sql-eval-order: GROUP BY alphabetical order is a lab convention; "must match" changed to "gives the same answer".
- er-to-relational: foreign key defined; 1:1 side is a choice (this lab uses the first entity); A is the one side in 1:N.
- bplus-delete: one-key minimum for leaves is a simplification textbooks often do not use.
- join-order-dp: left-deep plans only; selectivity assumes independent matches.
- db-checkpoint: the lab's one simple truncation rule; real systems keep more detail.
- shadow-paging: the switch is one atomic step in a real system (root pointer); reclaiming pages after a crash needs a scan in a real system, and the lab frees them at once.
- linear-hashing: the split trigger (keys more than twice the buckets) is a lab choice; real systems split on bucket fill or load.
- decompose-4nf: MVD and superkey defined; with no FDs the only superkey is the schema.
- fd-closure-set: superkey defined.

## Frame line index fixes (pseudocode index each note lights)

| Algorithm | Frames | Was | Now | Why |
|---|---|---|---|---|
| float-add | align frame | 1 | 2 | line 2 is "align" |
| float-add | sum frame | 2 | 3 | line 3 is "sum" |
| tcp-rto | later-sample frames | `srtt === R ? 1 : 2` | `i === 0 ? 1 : 2` | a later sample equal to SRTT lit the first-sample line; only the first sample is line 1 |
| bgp-best-path | rule-applied frames | 2 | 3 | line 3 is "keep only the candidates" |
| split-horizon | round frames | 2 | 3 | the note reports the result of line 3 (X takes the lowest cost) |
| shannon-nyquist | row 0 (S/N) | 1 | 0 | line 0 is "S/N = ratio" |
| er-to-relational | 1:N frame | 2 | 1 | line 1 is 1:N |
| er-to-relational | 1:1 frame | 3 | 2 | line 2 is 1:1 |
| er-to-relational | M:N frame | 4 | 3 | line 3 is M:N |
| bplus-delete | left borrow | 3 | 2 | line 2 is the left-sibling borrow |
| bplus-delete | right borrow | 4 | 3 | line 3 is the right-sibling borrow |
| bplus-delete | merge (both branches) | 5 | 4 | line 4 is merge |
| linear-hashing | start frame | 5 | -1 | start is "before", not "done" |

Frames that were already correct and not changed: amat, carry (except notes), nonrestoring, ipv4, dhcp, sql, csma, fd-closure, dependency-preserving, 4nf, join-order, checkpoint, shadow-paging.

## Default changes (input defaults only; each gives a richer run of at least 10 frames)

| Algorithm | Input | Old default | New default | Frames before to after |
|---|---|---|---|---|
| ipv4-fragmentation | mtu | 1500 | 576 (RFC 791 minimum that hosts must accept) | 5 to 10 |
| tcp-rto | rtt | 800 1000 | 800 1000 900 1200 700 1100 950 1000 | 4 to 10 |
| dhcp-dora | servers | 3 | 4 | 9 to 11 |
| split-horizon | rounds | 3 | 8 | 5 to 10 |
| csma-ca | outcome | 1 1 0 | 1 1 1 1 1 1 1 0 | 5 to 10 |
| er-to-relational | er | 3 entities, 2 links | 5 entities, 4 links (adds Teacher, Room, Teaches, Holds; 259 of 260 characters) | 7 to 11 |
| dependency-preserving | fds | A->B, B->C | A->B, B->C, D->E, E->F, F->G, G->H, H->I, I->J | 4 to 10 |
| dependency-preserving | schemas | AC, BC | AC, BC, DEFG, GHIJ | (with fds) |
| decompose-4nf | attrs | CTB | CTBRGW | 5 to 11 |
| decompose-4nf | mvds | C->->T | C->->T, C->->B, C->->R, C->->G | (with attrs) |
| join-order-dp | sizes | 10 20 30 | 10 20 30 40 | 9 to 17 |
| join-order-dp | sel | 50 100 10 | 50 100 10 100 100 20 | (with sizes) |
| shadow-paging | ops | W1 W2 C W1 X | W1 W2 C W1 W3 X W2 C W1 C | 7 to 12 |
| fd-closure-set | fds | AB->C, C->D, D->E | AB->C, C->D, D->E, E->F | 8 to 10 |

Presets changed to match: ipv4 (default now 576; Ethernet 1500 preset added; "fits exactly" replaced by "fits in one fragment, 500 bytes over 576"), tcp-rto (new "two samples" preset), dhcp-dora ("three servers" preset removed; "four servers, last" now sets pick only), split-horizon (no-fix default; split and poison relabelled), csma-ca (seven collisions label), er (default label), dependency-preserving ("every FD preserved" now uses A->B, B->C; "one schema" now lists A to J; default label), decompose-4nf (default label), join-order-dp ("two relations" replaced by "three relations, sizes 10, 20, 30"), shadow-paging (default label), fd-closure (unchanged label).

## Not changed (cannot reach 10 frames without a logic change)

- amat-multilevel: 5 frames by default; at most 6 with 4 levels (start, one per level, result).
- float-add: 5 frames by default; at most 6, because the sum is below 2000 and normalises at most once.
- bgp-best-path: 4 frames by default; at most 8 (start, up to six rules, result).
- shannon-nyquist: always 7 frames (one per table row, plus the result).
- sql-eval-order: always 7 frames (one per stage).

## Spec prose edits (`docs/algo_specs/gaps-netdb.md`)

1. tcp-rto: the 1-second minimum is a SHOULD in RFC 6298 and the lab applies it as a rule.
2. split-horizon: states that split and poison are the same rule in the code, so the histories are equal.
3. csma-ca (generator): "Each draw is one call to the generator, which applies three xorshift32 steps in this order to the same state" (audit item 6).
4. fd-closure-set: `start` may be empty; an FD with an empty left side fires as soon as its right side adds an attribute (audit item 7; checked by a run: `->D` with empty start gives closure `D`, fired `[1]`).
5. dependency-preserving: an empty left side is allowed; its Z starts empty (checked by a run: `->D` with schemas `AB, D` is preserved).
6. er-to-relational (audit items 2 and 3): column order for 1:N and 1:1 written out (own attributes, foreign key columns, link attributes); empty statements skipped; a link may come before its entities; a `*` on a link attribute is kept in the column name and makes no key (checked by a run). Worked example now refers to the first test input, not the default text.
7. join-order-dp (audit item 4): the read-back walk adds the last relation to the record as well, then reverses.
8. decompose-4nf (audit item 5): X in each `splits` entry is written as sorted letters.

## Spec ambiguities resolved

Audit items 1 to 7 are resolved by the prose above. Audit item 8 (RFC 6298 section 2.4) was checked against the RFC text and is correct.

## For the main session

- Split horizon and poison reverse give identical histories in this lab by construction. The learner text now says so. Showing a difference would need a logic change, which was not allowed here.
- The BGP MED comparison across all routes is a deliberate simplification, now stated to the learner.
- The five algorithms listed under "Not changed" keep fewer than 10 frames, as their logic allows.
- Brand neutrality: no university, exam board, certification or tutorial site is named. Standards cited: RFC 791, RFC 6298, IEEE 802.11 (by value only).
- The earlier audit file stated that the summary and complexity review had zero factual errors because it had not read the JavaScript. That was an incomplete scope; the corrections above come from reading the JavaScript.

# Algorithm content review: dist-systems group

Scope: every learner-facing string in `site/algos/dist-systems.js` (name, family, summary, complexity, pseudocode, step notes, input and preset labels) and the prose of `docs/algo_specs/dist-systems.md`. No logic, results, tests, `gen` functions or input keys were changed. The only code-level edits are text strings and frame `line` indices, plus two frame-index expressions noted below.

Verification after the edits:

- `python3 tools/verify_algos.py --files dist-systems.js` prints `PASS (node half)` and `PASS`, with 25 algorithms, 131 tests, 750 random runs and 979 reference comparisons.
- The default-run header (step count and result) of all 25 algorithms is unchanged. The text dump was compared before and after the edits.
- Summary lengths are 362 to 609 characters, inside the 120 to 900 limit.
- No company, product or scheme names were added. Scratch files are in `/tmp/algo-content-dist`.

## 1. Factual review of summaries and complexity lines

| Algorithm | Finding | Change |
|---|---|---|
| lamport-clock | Summary did not say Lamport clocks cannot detect concurrency. | Added: "Lamport numbers respect causes, but they cannot detect concurrency." |
| vector-clock | Correct. Per-message O(N) and the concurrency rule are stated. | None |
| raft-election | Summary did not say real Raft randomizes timeouts. | Added: "Real Raft randomizes the timeouts so that split votes are rare." |
| raft-log-replication | "committed entries are never lost to a single failure" is imprecise. Real Raft commits only entries of the current term. | Summary rewritten to say that real Raft commits only current-term entries, so a committed entry stays in the log. Pseudocode line 4 now reads "highest N of the current term stored on a majority". |
| gossip-spread | "O(diameter) in the lab graph" is not a valid bound for this rule. | Rounds line now reads: about O(log nodes) with random neighbours; this lab's fixed order can take up to (nodes - 1) × (max degree + 1) rounds. Summary adds O(log N) rounds with high probability for random neighbours. The bound was checked on 400 random connected graphs (worst observed ratio 0.56 of the bound, no violations). |
| time-ordered-id | "two machines never produce the same value" overstates the guarantee. | Now: "two machines with different numbers never produce the same ID". Simplified line adds that clock skew between machines is not modelled. |
| rendezvous-hashing | Correct. | None |
| consistent-hash-vnodes | Key movement (~K/N) was not stated. | Added: about 1/N of the keys move when one of N nodes joins or leaves. |
| sliding-window-limiter | Correct. | None |
| fixed-window-limiter | Correct. | None |
| circuit-breaker | Guarantee did not mention the cooldown and trial. | Now: rejected until the cooldown passes and a trial call succeeds. |
| least-connections-lb | Correct. | None |
| lsm-compaction | Brief asks for write/read amplification and bloom filters. | Two complexity rows added (write amplification, read amplification). Summary adds that real engines attach a bloom filter to each file; this lab does not. Input label "Tables before compaction" was wrong (it is the count that triggers compaction) and is now "Tables that trigger a compaction". |
| write-ahead-log | Summary did not mention fsync before acknowledgement. | Summary: real systems force each record to disk (fsync) before acknowledging, which this lab does not model. Simplified line adds "no fsync". |
| hinted-handoff | Correct on availability versus consistency. | None |
| read-repair | Correct. | None |
| saga-compensation | Summary did not say sagas have no isolation. | Added: other readers can see the half-finished state between steps, because there is no isolation. |
| outbox-pattern | Summary did not name the dual-write problem. | Added: publishing straight after the database write would be a dual write. |
| fencing-token | Summary gave the wrong reason for rejection ("write arrives after its lease ended"). The storage rejects on token order, not on lease expiry. | Now: a paused holder's late write is rejected because a newer holder has already written with a higher token. |
| geohash | Correct (boundary weakness stated). | None |
| quadtree-split | Correct. | None |
| g-counter-crdt | Correct. | None |
| hyperloglog-lite | Brief asks for standard error ≈ 1.04/√m. | Added to summary: typical standard error is about 1.04 divided by the square root of the register count. |
| backpressure-queue | Correct. | None |

Also checked and left unchanged: heartbeat-failure-detector (trade-off stated correctly), saga/outbox complexity rows, and the family names.

## 2. Pseudocode lines

| Algorithm | Change | Why |
|---|---|---|
| raft-log-replication | Line 4 adds "of the current term". | Matches Raft's commit rule. |
| write-ahead-log | Line 2 now reads "put or delete: append a complete record, update memory, acknowledge; read: answer from memory". | The pseudocode had no read line, so read frames lit a "put or delete" line. |
| lamport-clock, vector-clock, others | No change. | |
| fencing-token | Line 2: "token = previous tokens + 1" is now "token = last token + 1". | Wording was unclear; the token is the last token plus one. |

## 3. Frame line indices

Only frames whose note clearly describes a different pseudocode line were changed. The `line` value is shown as old → new.

| Algorithm | Frames (1-based step) | Change | Why |
|---|---|---|---|
| raft-election | 23 | 6 → 7 (code: `put(won ? 6 : 7, ...)` is now `put(7, ...)`) | The win note is about the majority check, which is line 7. The failure branch already used 7. Only the line index changed. |
| fixed-window-limiter | 11, 12 | 4 → 5, 5 → 6 | Step 11 is the burst computation (line 5). Step 12 is the done frame (line 6). |
| circuit-breaker | 3, 4, 5, 9, 10, 11 | 5 → 6 | These are failures while closed, which is line 6, not the half-open case. Code: `line = state === 'half-open' ? 5 : 6`. |
| circuit-breaker | 13 | 6 → 7 | Done frame is line 7. |
| hinted-handoff | 6, 11, 16 | 4 → 5 | The note is the acknowledgement check (line 5). |
| hinted-handoff | 17, 18, 19 | 5 → 6 | Hand-back to an owner is line 6. |
| hinted-handoff | 20 | 6 → 7 | Done frame is line 7. |
| read-repair | 2, 4, 7, 9 | 2 → 1 | These are writes (line 1), not reads. |
| saga-compensation | 5, 6 | 3 → 5 | "never runs, so it has nothing to undo" is line 5. |
| geohash | 7, 13, 19, 25, 31 | 4 → 5 | "Five bits make the character" is line 5. |
| geohash | 32 | 5 → 6 | Done frame is line 6. |
| g-counter-crdt | 5, 6, 9, 10 | 3 → 2 | "max(a, b)" comparisons are the merge (line 2). |

Total: 33 frame indices changed across 8 algorithms (one of them is the code expression in raft-election, the other the expression in circuit-breaker). No frame was added or removed, and the number of frames per algorithm is unchanged.

Frames checked and left as they are (judgement calls): consistent-hash-vnodes steps 1 to 6 ("Add point ... at position") light the "sort the points" line; the note describes the insertion in order, so it was left. raft-log-replication step 13 says "No newer entry is on a majority", which is accurate. outbox-pattern step 7 lights the "failure" line, which is also accurate.

## 4. Input and preset labels

| Algorithm | Change |
|---|---|
| lsm-compaction | Trigger label: "Tables before compaction" → "Tables that trigger a compaction". |

No other label or preset label was wrong.

## 5. Step notes

| Algorithm | Change | Why |
|---|---|---|
| lsm-compaction | Read note now says "no table has B, so the answer is none", or "found a delete marker in X, so the answer is none", or "found in X, answer V". | "found in nowhere" was unclear, and a deleted key was not distinguished from a missing one. |
| hinted-handoff | Hand-back note: "C drops its copy and its hint" (was "The hint is deleted on C"). | The holder also drops its copy. |
| hinted-handoff | Done note: "Each hint whose owner is up has been handed back; the others wait for their owners." (was "Hints still waiting are the copies held for owners that are still down.") | The old wording was unclear. The new wording holds in general. |

## 6. Spec prose (`docs/algo_specs/dist-systems.md`)

Each change resolves a spec ambiguity from `docs/audit/algo-check-dist-systems.md`, and each rule was checked against the code with a scratch harness before it was written.

| # | Section | Change | Audit item | Verified by |
|---|---|---|---|---|
| 1 | Shared rules | Names compare in ASCII order, so `B` sorts before `a`. | 8 | Gossip with `Z-a, Z-B`: `B` is reached first. |
| 2 | Logical-clock language | Only A to D are processes; another letter (`E`) makes the result null. A send with no receive is allowed. | 1 | `A E` → null; `A>B` alone → stamps `[1]`. |
| 3 | raft-election script | Empty list (`S1~`), trailing comma (`S1~S2,`) or self-listing (`S1~S1`) → null; repeated name is allowed and changes nothing. | 2 | Probes. |
| 4 | raft-election conventions | An unreached server keeps its role; an old unreached leader stays leader until it hears a newer term; `leader` is the highest-term leader, and no tie is possible. | 2 | Code path (`unreach` branch leaves `role` unchanged) and probe `S1 S2~S1` → leader S2. |
| 5 | raft-log-replication | Single-term note: full Raft's current-term commit rule does not apply here. | — (content) | Code. |
| 6 | gossip-spread edges | Edge text form `U-V`, optional weight after a space, commas between edges; a malformed edge is refused by the input box, with no result; a repeated edge is allowed. | 9 | `A-B 4, B-C 2` ok; `A-B-C` shows an input error; `A-B, A-B` ok. |
| 7 | circuit-breaker | Empty `calls` → `outcomes []`, `final closed`; a negative time is malformed. | 10 | Probe: `{"outcomes":[],"final":"closed"}`; `-1:ok` → null. |
| 8 | hinted-handoff fallback | Each eligible candidate takes at most one pending owner per key. | 7 | Probes: two owners down gave one hint per candidate. |
| 9 | hinted-handoff handoff | Holder order does not change the result, because each key is handed off on its own. | 7 | Code reasoning. |
| 10 | hinted-handoff input | A name listed twice in `down` or `recover` → null. | 7 | Probes: `"A A"` → null. |
| 11 | write-ahead-log | Torn write while down is null. `!` while down does nothing. `R` while up replays the log and leaves memory unchanged. | 3 | Probes: `A=1 ! A=2~ R` → null; `A=1 ! ! R` → memory `{A:1}`; `A=1 ! R R` → memory `{A:1}`. |
| 12 | write-ahead-log | Keys are A to E for `K=V`, `K-` and `?K`. | — | Probe: `?Z`, `F=2` → null. |
| 13 | read-repair | `-A` on a replica already down, and `+A` on one already up, change nothing. | 4 | Probes. |
| 14 | lsm-compaction | Keys are A to H for puts, deletes and reads (`?Z` → null). | 5 | Probe: `?Z` → null, `?I` → null. |
| 15 | g-counter-crdt | Replicas are A, B, C only (`D+1` → null). `n` ≥ 1 (`A+0` → null). "Replicas that appear" is limited to A, B, C. | 6 | Probes: `D+1` → null; `A+0` → null; `C<C` → null. |
| 16 | rendezvous-hashing, consistent-hash-vnodes | If `remove` is the only node, the result is null; a name not in `nodes` is null. | 11 | Probes: `nodes "A"`, remove `A` → null; remove `C` (unknown) → null. |

Spec items already correct and left as they are: HyperLogLog `alpha` is ≈ 0.5681 (the audit's listed error of 0.5683 is no longer in the file; `grep` finds no `0.5683`).

## 7. Audit ambiguity coverage

| Audit item | Status |
|---|---|
| 1 lamport / vector letters | Resolved (spec 2). |
| 2 raft script and tie | Resolved (spec 3, 4). |
| 3 WAL `!`, `R`, `K=V~` while down | Resolved (spec 11). |
| 4 read-repair no-ops | Resolved (spec 13). |
| 5 LSM read keys | Resolved (spec 14). |
| 6 g-counter `X+0` | Resolved (spec 15). |
| 7 hinted-handoff duplicates, fallback, node order | Resolved (spec 8, 9, 10). |
| 8 name ordering | Resolved (spec 1). |
| 9 gossip edge form | Resolved (spec 6). |
| 10 circuit-breaker empty list | Resolved (spec 7). |
| 11 rendezvous / consistent empty pool | Resolved (spec 16). |

The audit's hinted-handoff `n` = 4 disagreement is not reproduced now: `verify_algos.py` passes, and no logic was changed.

## 8. Counts

- Summaries changed: 12 (lamport, raft-election, raft-log, gossip, time-ordered, consistent-hash, LSM, WAL, saga, outbox, fencing, HLL).
- Complexity rows changed: 4 (gossip rounds, time-ordered simplified, circuit guarantee, WAL simplified) and 2 rows added (LSM amplification).
- Pseudocode lines changed: 3 (raft-log line 4, WAL line 2, fencing line 2).
- Frame `line` indices changed: 33, in 8 algorithms (raft-election 1, fixed-window 2, circuit-breaker 7, hinted-handoff 7, read-repair 4, saga 2, geohash 6, g-counter 4).
- Frame-index expressions changed in code: 2 (raft-election `won ? 6 : 7` → `7`; circuit-breaker `line = 5` → `state === 'half-open' ? 5 : 6`).
- Step-note text changed: 3 templates or groups (LSM read, hinted hand-back, hinted done).
- Input labels changed: 1 (LSM trigger).
- Spec prose edits: 18 separate edits, listed in 16 rows of section 6 (one row covers two sections).
- Logic, results, tests, gen functions and input keys changed: 0.

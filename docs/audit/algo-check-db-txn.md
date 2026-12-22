# Algorithm check: db-txn

Validator audit for group `db-txn`. The reference is `tools/algo_ref/db-txn.py`, written from `docs/algo_specs/db-txn.md`, `docs/algo_catalogue.json` and `tools/algo_ref/examples.py` (file shape). The JavaScript (`site/algos/db-txn.js`) was not opened.

## Summary

- Algorithms checked: 10 (all catalogue entries in group `db-txn`).
- Reference type: all 10 are deterministic, so all are `REF` entries. No `CHECK` entries were needed.
- Verifier run: `python3 tools/verify_algos.py --files db-txn.js` printed `algorithms=10 files=1 frames=3321 tests=50 random-runs=300`, `PASS (node half)`, then `reference comparisons: 390`, `PASS`.
- Disagreements: 0. Nothing failed, so no verdicts were needed on the JavaScript and no reference fixes were needed after the first run.
- Own checks (scratch, `/tmp/algo-db-txn-validator/selfcheck.py`): 6,502 comparisons, 0 failures. These are listed below.

## Comparisons run

| Check | Count | Result |
|---|---|---|
| Verifier reference comparisons (`verify_algos.py`) | 390 | all agree |
| Spec worked examples (incl. one empty-input case and the blocking/deadlock cases) | 15 | all agree with the spec's hand-worked results |
| Precedence graph vs brute force (every serial order, random schedules) | 3,000 schedules | serializable iff some serial order respects every conflict; returned order is valid whenever given |
| Lock compatibility: access-set derivation vs spec matrix | 25 cells, both argument orders, plus 25 through `run` | all agree |
| Random schedules through 2PL, wait-die, wound-wait, timestamp ordering | 400 | no errors; no transaction both stuck and aborted under wait-die or wound-wait |

Independent methods used:
- Precedence graph: brute force over all serial orders, not the topological sort the reference uses.
- Lock compatibility: modes derived from access sets (whole/finer read and write), not from the spec's matrix.
- Lock manager (2PL, wait-die, wound-wait): written from the spec's ten conventions, with the lock table, FIFO queues, backlog and settle step as separate pieces.
- ARIES: analysis, redo, undo and LSN allocation written from the spec's conventions. Worked example gives CLR 6 and 7 and END 8, as the spec says.

## Convention review (is each spec choice a recognised textbook variant?)

- **precedence-graph**: Standard conflict serializability (read-read is not a conflict, commits never conflict). Tie-break "lowest-numbered available transaction first" is one valid topological order, a common choice. Recognised.
- **two-phase-locking**: Strict 2PL (locks held to commit), as the textbook definition of strict 2PL. Recognised. One choice is non-standard and worth knowing: a new request is granted whenever no current holder conflicts, even if another transaction is already queued (no queue-jumping check). Many textbook lock managers queue new requests behind waiting ones to prevent starvation. The spec states this choice explicitly, so it is a deliberate simplification, not an error.
- **timestamp-ordering**: Basic TO with Thomas write rule, as in the textbook. The spec's check order (abort first, then obsolete write) matches the textbook: the Thomas rule only applies when t is not below RTS. Earlier effects are not undone, which is the textbook behaviour of basic TO. Recognised.
- **wait-die-wound-wait**: Matches Rosenkrantz, Stearns and Lewis (1978). Wait-die: a younger requester dies when any conflicting holder is older, otherwise waits. Wound-wait: an older requester wounds younger holders, then waits only if an older holder still conflicts. The spec's "wound all younger holders first, then recheck" is the standard reading. Recognised.
- **mvcc-visibility**: Snapshot visibility by commit time (`c <= snapshot` visible, newest candidate wins). Matches common snapshot-read rules. Equal time counts as visible, as the spec says. Recognised.
- **undo-redo-recovery**: Two-pass redo-winners, undo-losers recovery. This is a simplified teaching variant. It is correct under strict locking with steal and no-force, which is why the spec states the log rule. It is not the full ARIES repeat-history form. Recognised as a simplified variant, and the spec says so.
- **aries**: Matches Mohan et al. ARIES: DPT recLSN as first dirtying update, redo test (page in DPT, LSN >= recLSN, pageLSN < LSN), undo of the largest LSN first, CLRs with undoNextLSN = prevLSN, END when prevLSN is 0. Writing END records for committed transactions during analysis is also how the textbook analysis pass works. LSN numbering: analysis ENDs take max LSN + 1 onward, then CLRs and undo ENDs continue in write order. Consistent with the spec's worked example (CLR 6, 7; END 8). The spec's `skipped` list includes only updates at or after redoStart; this matches the spec text. Recognised.
- **isolation-anomalies**: ANSI SQL-92 anomaly table (dirty, non-repeatable, phantom; RU, RC, RR, SER). Phantoms are never detected from text input, which the spec says. Recognised.
- **lock-compatibility**: Gray's standard IS, IX, S, SIX, X matrix. Recognised.
- **two-phase-commit**: Classic 2PC. One simplification: the decision (including abort) is sent only to YES voters, each acknowledges, and NO voters are not messaged. Standard presumed-abort would omit abort messages and acknowledgements for aborted transactions. The spec states the message count explicitly. Recognised as a simplified variant.

Spec ambiguity found (not an error): for 2PL and the two locking policies, the spec says `waited` lists "the operations that had to wait when they arrived". The spec does not say what happens to a queued operation of a blocked transaction when it is later started from that transaction's backlog. The reference lists such an operation in `waited` at the moment it is started and finds a conflict. The JavaScript agrees on every compared input, so no disagreement arises. The spec could say this in one line.

## Summaries, complexity and pseudocode

The spec (`docs/algo_specs/db-txn.md`) does not contain summaries, complexity strings or pseudocode, and the catalogue holds only ids, names, skills and views. So there was nothing to check for factual errors in those fields in this group. Factual review of those fields was not possible from the files I was allowed to read.

## Disagreements

None. The verifier reported no disagreements, and the self-checks found no failures.

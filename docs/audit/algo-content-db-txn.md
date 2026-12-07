# Content review: db-txn group

Reviewer: content editor, learner-facing text only. Files edited: `site/algos/db-txn.js` (text only, no frame indices changed), `docs/algo_specs/db-txn.md` (prose). Logic, results, tests, `gen` and input keys unchanged. Scratch: `/tmp/algo-content-db`.

Verifier after edits: `python3 tools/verify_algos.py --files db-txn.js` gives `PASS (node half)` and `reference comparisons: 390 PASS`. Frame count unchanged (3321), tests unchanged (50).

## Counts

- Factual fixes: 9.
- Clarity and disclosure fixes: 8 in `db-txn.js`.
- Spec gaps resolved: 2 (in `db-txn.md`).

## Factual fixes (db-txn.js)

| # | Algorithm | Change | Why |
|---|---|---|---|
| F1 | precedence-graph, summary | "gives the same result" becomes "gives a conflict-equivalent schedule: every conflicting pair runs in the same order". | Conflict serializability is equivalence on conflicting pairs, not identical results. |
| F2 | precedence-graph, complexity | "O(V + E) by repeatedly removing a transaction with no arrows coming in" becomes "O(V × (V + E)) here: each pick scans the transactions and arrows; a queue of free transactions would give O(V + E)". | The code searches the list for the lowest free transaction on each pick, which is not O(V + E). |
| F3 | mvcc-visibility, complexity | "O(v) ... (sorted once)" becomes "O(v log v) to sort ... then O(v) to scan". | Sorting by commit time is O(v log v). The old line omitted the sort. |
| F4 | undo-redo-recovery, summary | "Recovery makes two passes" now says a classification scan comes first, then two passes. | The pseudocode and notes show three labelled passes (classify, redo, undo). The old summary contradicted them. |
| F5 | undo-redo-recovery, complexity | `O(log length)` becomes `O(L) for a log of L records, one scan per pass`. | A scan of a log is linear in its records. "log length" reads as logarithmic. |
| F6 | aries, summary | pageLSN is "the LSN of the latest change applied to it" instead of "on disk". | The lab does not model buffer versus disk. The rule is the change applied to the page. |
| F7 | aries, complexity | `O(log length)` for Analysis becomes `O(L) for a log of L records`; Redo becomes "one pass over the log from redoStart, skipping pages already current". | Same reason as F5. |
| F8 | isolation-anomalies, summary | "A non-repeatable read gives two different values" becomes "can give". | Another transaction's committed write can change the value; the lab does not check values. Overclaim. |
| F9 | isolation-anomalies, default-run note at step 7 | "so the two values differ" becomes "so the second read can see a different value". | Same as F8. |

Reviewed and found correct (no change): two-phase locking rules (strict, S/X, queue order, deadlock as stuck); wait-die and wound-wait direction of waits and wounds; lock matrix (IS, IX, S, SIX, X, Gray's table); the ANSI anomaly table (`rc` prevents dirty reads; `rr` prevents non-repeatable reads; phantoms allowed); MVCC `c <= snapshot` rule; the ARIES redo test and CLR/undoNextLSN rules; the 2PC message count `n + n + 2Y` and the default-run count of 10.

## Clarity and disclosure fixes (db-txn.js)

| # | Algorithm | Change | Why |
|---|---|---|---|
| C1 | precedence-graph, default-run note at step 18 | "T1, T2, T3 still have arrows coming in from one another" becomes "Every transaction left (...) has an arrow coming in from another one left, so none can go first. That is a cycle". | The old wording did not say why there is no free transaction. |
| C2 | two-phase-locking, summary | "a lock clashes with one another transaction holds" corrected to "one that another transaction holds". Discloses that the lab has no queue-jumping rule. | Typo. The no-queue-jumping choice is a deliberate simplification (spec convention 7) that the learner should see. |
| C3 | two-phase-locking, complexity | "the lock points order the transactions" now defines the lock point: the moment a transaction holds all its locks. | Term used before definition. |
| C4 | timestamp-ordering, summary | Discloses that the lab reports decisions only and does not undo an aborted transaction's earlier writes. | The auditor's note called "not undoing" textbook behaviour. It is a simplification; a real system must undo. The spec already says so. |
| C5 | isolation-anomalies, summary | "from the standard table" becomes "from the standard SQL-92 table", with the note that only these three anomalies are listed, so lost updates and write skew are not checked. | Makes the scope of the table visible. |
| C6 | aries, summary | Defines recLSN (the LSN of the first change that made a page dirty) and prevLSN (the link to the previous record of the same transaction). | Terms used in the summary and notes before definition. |
| C7 | two-phase-commit, summary | Discloses that the lab sends the decision only to YES voters; the textbook sends it to every participant. | Undisclosed simplification. |
| C8 | two-phase-commit, complexity | Message count note says the lower count with NO votes comes from the lab's rule of sending the decision only to YES voters. | Explains why "fewer when some vote NO" holds here. |

## Spec gaps resolved (docs/algo_specs/db-txn.md)

| # | Section | Change | What the code does |
|---|---|---|---|
| S1 | two-phase-locking, `waited` | A queued operation (convention 1) is listed in `waited` only when it is started and finds a conflict. A queued operation that finds none runs without being listed. | Probe: `R1(A) W2(B) W1(B) R1(C) C2 C1` gives `waited = ["W1(B)"]`; R1(C) runs unlisted. `R1(A) W2(B) W1(B) W1(C) R3(C) C2 C1 C3` lists W1(C) in `waited` when it starts and conflicts with R3(C). The auditor's open question is resolved. |
| S2 | undo-redo-recovery, first line | "A simple two-pass recovery" becomes "a classification scan, then two passes". | Matches conventions 1 to 3 in the same spec. |

## Note for the main session

The db-txn audit (`docs/audit/algo-check-db-txn.md`) describes "earlier effects are not undone" as "the textbook behaviour of basic TO". That is not right. The lab's no-undo rule is a simplification, which the spec already states ("The simulator reports decisions, not a database state"). The learner text now says so (C4).

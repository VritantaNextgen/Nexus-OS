# Adversarial review: db domain

Date: 2026-12-06. Scope: all 250 questions in `data/qbank/db.json` (batch 1, never reviewed before) and `db-b2.json` to `db-b5.json`. No other files were edited.

Method: each question was solved blind before reading the key, then its facts were checked. Every SQL, Python and SQLite snippet was run, including scenario snippets without a `run` record, and the output was compared with the stem. The SQLite timeout claims in db-b3-041 and db-b3-047 were timed: both busy errors arrive after 0.0 s even though the connections set 0.2 s and 0.5 s timeouts. Option-length bias was measured per file.

## Main finding in batch 1

Fifteen db.json distractors ended in filler phrases: "which the standard requires", "regardless of the workload", "in every supported configuration" and "as most engines do by default". Only distractors carried them, so they acted as absolute-word giveaways. They had been added to hide the fact that the key was usually the longest option. With the filler removed, the key was the unique longest option in 27 of 50 questions. The filler is gone. The keys were shortened and some distractors were lengthened with real content, which brings the count down to 8 of 50 (b2 to b5: 5, 7, 6 and 8). No key is now more than 1.25 times as long as the next option, except three answer-format cases in b3 (015, 021 and 041) whose lengths come from the answer data.

## Changes

| id | problem found | fix |
|---|---|---|
| db-b1-001 | Giveaway: filler "as most engines do by default" on a distractor; key was the longest option | Removed the filler; lengthened option 1 with real content |
| db-b1-002 | Giveaway: filler "regardless of the workload"; key longest | Removed the filler; reworded option 3 |
| db-b1-003 | Complete program without a `run` record | Added run record `1` |
| db-b1-004 | Giveaway: filler "which the standard requires"; key much longer | Removed the filler; shortened the key; lengthened option 1 |
| db-b1-005 | Giveaway: absolute "under any circumstances" only in a distractor; key 100 chars against 77 | Option 3 is now "...stops its foreign keys from being enforced", which the explanation refutes; shortened the key |
| db-b1-007 | No `run` record | Added run record `6` |
| db-b1-009 | No `run` record | Added run record `2\n4` |
| db-b1-010 | Giveaway: filler "regardless of the workload" | Removed the filler; reworded option 2 |
| db-b1-011 | Giveaway: filler "in every supported configuration"; key longest | Removed the filler; option 0 now reads "before the join" |
| db-b1-012 | Giveaway: filler "which the standard requires"; key longest | Removed the filler; shortened the key |
| db-b1-014 | No `run` record | Added run record `4\|2\|15.0` |
| db-b1-015 | No `run` record | Added run record `0` |
| db-b1-016 | No `run` record | Added run record `Ann\|1\nBo\|0\nCy\|0` |
| db-b1-017 | No `run` record | Added run record `N\|3\nS\|5` |
| db-b1-018 | Giveaway: key 100 chars against 67 | Shortened the key; lengthened option 1 |
| db-b1-019 | Giveaway: filler "in every supported configuration"; key 95 chars against 69 | Removed the filler; shortened the key |
| db-b1-020 | Giveaway: key 108 chars against 78 | Shortened the key; lengthened option 2 |
| db-b1-024 | Giveaway: filler "which the standard requires"; key longest | Removed the filler; shortened the key |
| db-b1-025 | Giveaway: key 110 chars against 76 | Shortened the key; the explanation still gives the 3NF reasoning |
| db-b1-026 | Giveaway: filler "regardless of the workload"; key longest | Removed the filler; shortened the key; lengthened option 1 |
| db-b1-027 | Giveaway: key 97 chars against 71 | Shortened the key; lengthened option 2 |
| db-b1-028 | Giveaway: filler "which the standard requires"; key longest | Removed the filler; shortened the key |
| db-b1-029 | Factual: the explanation said 513 "overshoots by one byte-boundary" (16·513 − 8 = 8,200 bytes) | Now says 513 needs 8,200 bytes, 8 more than the page holds |
| db-b1-031 | Factual: the explanation said "one covering the query" fixes it, but the (tenant, kind) index already covers COUNT(*) WHERE kind = 7. Also a giveaway: key 112 chars | Explanation corrected (the engine can at best scan the existing index; it needs an index that leads with kind); shortened the key |
| db-b1-032 | Giveaway: key 105 chars | Shortened the key; the stored-column alternative stays in the explanation |
| db-b1-033 | Giveaway: filler "as most engines do by default"; key longest | Removed the filler; shortened the key |
| db-b1-034 | Giveaway: key 117 chars against 89 | Shortened the key |
| db-b1-035 | Giveaway: filler "in every supported configuration"; key longest | Removed the filler; shortened the key |
| db-b1-036 | Giveaway: filler "which the standard requires"; key 94 chars against 71 | Removed the filler; shortened the key |
| db-b1-038 | Giveaway: filler "regardless of the workload"; key 98 chars | Removed the filler; shortened the key |
| db-b1-040 | Giveaway: key far longer and more qualified than the distractors | Shortened the key; lengthened option 2 |
| db-b1-043 | Giveaway: key 103 chars | Shortened the key; lengthened option 0 |
| db-b1-044 | Giveaway: key was the only option that also stated a fix | Key now states the cause only; the fix moved into the explanation; lengthened option 2 |
| db-b1-045 | Giveaway: key 120 chars against 76 | Shortened the key; lengthened option 3 |
| db-b1-047 | Giveaway: key 98 chars | Shortened the key; lengthened option 1 |
| db-b1-049 | Giveaway: filler "as most engines do by default"; key longest | Removed the filler; shortened the key; retry advice moved into the explanation |
| db-b1-050 | Giveaway: key 113 chars against 80 | Shortened the key |
| db-b2-005 | Factual: "Other engines enforce by default" was too broad | Now "Most other engines enforce declared foreign keys by default" |
| db-b2-021 | Flagged 2NF edge case: the empty set is a proper subset of a one-attribute key (a constant column) | Key confirmed correct. Explanation now notes that dependencies on the empty set are conventionally left out of the test |
| db-b2-043 | Factual: "FOR UPDATE locks only rows that exist" is not true of engines with gap or predicate locks | Explanation scoped to snapshot isolation; notes that only gap-locking engines would block the insert |
| db-b2-047 | Flagged, factual: "FOR SHARE lock is kept until commit at any isolation level" was not scoped to any engine | Scoped to engines that support FOR SHARE (PostgreSQL, MySQL), and contrasted with the short read locks some lock-based engines take at READ COMMITTED. Key unchanged |
| db-b3-031 | Flagged: index intersection or clustering on tenant_id could be argued best because the stem gave no data sizes | Stem now gives the sizes (100,000 rows per tenant, 1% per status); explanation uses them. The composite index is now clearly best |
| db-b3-041 | SQLite timeout claim (the author's "lock timeout" flag; see notes) not explained | Measured an immediate SQLITE_BUSY_SNAPSHOT. Explanation now says the 0.2 s timeout cannot help because waiting cannot make b's snapshot current |
| db-b3-042 | Factual: blamed a long-open snapshot for write-ahead log growth (true for undo or version storage, not generally for the WAL) | Stem now cites table bloat only; "log recycling" removed from the explanation |
| db-b3-043 | Flagged, factual: engine-specific READ COMMITTED claim. Dirty reads at READ UNCOMMITTED do not happen in engines that run it as READ COMMITTED | Stem now sets the scene in a lock-based engine whose READ COMMITTED readers take shared locks. The explanation names the MVCC/PostgreSQL difference and drops the "motive was unfounded" claim |
| db-b3-047 | SQLite lock-timeout explanation left the 0.5 s timeout unexplained | Measured an immediate busy error. Explanation now says SQLite skips the busy handler because b already holds a read transaction |
| db-b3-048 | Factual: lock escalation was presented as universal | Explanation now says this engine escalates, and that batching still helps in engines that do not |
| db-b4-004 | Factual: the explanation said ON DELETE CASCADE would leave 1\|1. It leaves 0\|0, because Bo, Cy and then Di are deleted | Option 2 is now `0\|0` (the cascade misconception); explanation corrected |
| db-b4-005 | Giveaway: the stem asked for a root cause, but the distractors were fixes, so only the key's grammar fit | Stem now asks for the root cause and the fix |
| db-b4-011 | Ambiguous: option 3 "Duplicate removal would break COUNT(*)" was partly supported by the explanation's own text | Option 3 is now a clearly false claim (sets cannot hold NULLs); explanation rewritten to match |
| db-b4-018 | Ambiguous: option 0 "as the query does now but inclusive" was self-contradictory, since BETWEEN is already inclusive | Option 0 is now the classic wrong test that checks either endpoint inside the old interval (misses containment); explanation updated |
| db-b4-025 | Factual: the stem said the filter misses the product priced at 10, but it also misses 12.5 (the run prints nothing) | Stem now says "products priced at 10 and 12.5" |
| db-b4-037 | Giveaway: impossible distractor "commit every few columns" | Option 0 is now "commit every 100 rows", which is plausible but still fails a rerun; explanation explains why |
| db-b4-047 | Flagged, factual: gap locks are engine-specific, and the stem did not state the locking model or the index | Stem now states SERIALIZABLE through 2PL with next-key locks, an index on day, and the next key 2026-03-05. Explanation names the gap and contrasts snapshot-based SERIALIZABLE |
| db-b5-004 | Factual: whether NULLs collide under UNIQUE depends on the engine | Stem now says "In SQLite". Explanation notes the standard default and engines that treat NULLs as equal (NULLS NOT DISTINCT) |

## Flagged by the author: verdicts

- **db-b3-045** is the conservative-2PL question. It contains no SQLite timeout content, and its key and explanation are correct, so it is unchanged. The SQLite lock-timeout explanations are in db-b3-041 and db-b3-047. Both were timed and clarified (see the table).
- **db-b3-043, db-b2-047, db-b4-047**: fixed as in the table.
- **db-b5-029** (rightmost-leaf latch hotspot): the key, distractors and explanation are correct. Unchanged.
- **db-b2-021**: the key is correct. An explanation note covers the empty-set edge case.
- **db-b3-031**: the stem now gives data sizes, so intersection is no longer a defensible second answer.

## Verification notes

- Every scenario snippet without a run record printed what its stem claims: b2-005 → 101, b2-017 → Bo\|1, b2-018 → 30, b2-019 → 25, b2-024 → 1, 2, 3, b4-010 → no rows, b4-018 → 0, and the rest.
- db-b1-037 (savepoints) cannot carry a `run` record. The harness uses Python's legacy sqlite3 mode, which opens an implicit transaction at the INSERT before the script's own BEGIN, and fails with "cannot start a transaction within a transaction". Run with `isolation_level=None`, the snippet gives 1=70, 2=110, which matches the key. This is the only code_trace question left without a run record (42 of 43 are covered).
- No keys moved, so the index split stays at 65/65/60/60, and the Bloom counts are unchanged.

## Totals

- Questions reviewed: 250 (db.json 50, b2 50, b3 50, b4 50, b5 50)
- Wrong keys fixed: 0
- Ambiguous questions fixed: 3 (db-b3-031, db-b4-011, db-b4-018)
- Factual errors fixed: 12 (db-b1-029, db-b1-031, db-b2-005, db-b2-043, db-b2-047, db-b3-042, db-b3-043, db-b3-048, db-b4-004, db-b4-025, db-b4-047, db-b5-004)
- Giveaways removed: 30 (28 in db.json, plus db-b4-005 and db-b4-037)
- Rewrites: 0
- Other changes: 3 explanations clarified without a factual error (db-b2-021, db-b3-041, db-b3-047), and 7 run records added (db-b1-003, 007, 009, 014, 015, 016, 017)
- Unchanged: 195 (55 changed)

Gates after the edits:

    python3 tools/verify_qbank.py data/qbank/db.json data/qbank/db-b*.json --per-domain 250   -> PASS
    python3 tools/verify_runs.py data/qbank/db.json data/qbank/db-b*.json                      -> PASS (ran 54 programs; 42/43 code_trace checked)

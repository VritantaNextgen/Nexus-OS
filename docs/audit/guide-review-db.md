# Guide review: data/guides/db.json

Method: read all 8 skills and 122 topics in file order, as a motivated beginner. Each topic was read as body, analogy, example, mistakes, terms, check and summary. I traced the example outputs by hand against the code. Only topics where I got stuck or found a problem are listed below. Quoted phrases are short excerpts from the guide. The guide itself was not edited.

Issue types: TERM (term used before definition), SKIP (step or jump I could not follow), EX (example output unpredictable or wrong), QC (quick-check ambiguous or marked answer wrong), FACT (possibly factually wrong), CLR (clarity).

Priority order: 1. db.txn WAL example undoes committed work. 2. Factual errors that a learner will repeat (execution-order, algebra-joins, subqueries, lost-update, shadow-paging). 3. Examples that do not show what their text claims (jd-5nf, bplus-insert-split, hash-indexes, starvation-livelock).

---

## db.model (clarity 4/5)

Biggest improvement: add a short JOIN primer before the first multi-table query, and correct the "a set has no duplicates" statement.

- [relational-vocabulary] FACT: "a set has no duplicates, so each row should be distinguishable from every other". The guide's own example creates `customers(cust_id INTEGER, name TEXT, city TEXT)` with no key, and SQL tables do allow duplicate rows. Say the formal model is a set and SQL tables are bags, with a pointer to sets-vs-bags.
- [junction-tables] TERM/SKIP: "To list the courses of Ana you join: `students JOIN enrolment ON ... JOIN courses ON ...`". JOIN is not explained anywhere in db.model. The learner sees "..." placeholders and then a finished query with an ORDER BY they cannot yet predict. Add a three-line JOIN primer or a forward reference.
- [keys-super-candidate] CLR: "Answering the myth: a PK does **not** have to be one auto-increment column" and "Is a PK the same as a key?" are Q&A fragments. No myth is stated first. Rewrite as plain statements.
- [keys-super-candidate] FACT (SQLite caveat): "It is also NOT NULL and unique". In SQLite a non-INTEGER PRIMARY KEY can hold NULL unless NOT NULL is written. Add the caveat, since the examples use SQLite.
- [integrity-constraints] FACT: "The database tests it on every INSERT, UPDATE and DELETE". A CHECK is not evaluated on DELETE.
- [integrity-constraints] FACT (engine-dependent): "A change that violates a constraint raises an error and is rolled back." In SQLite only the failing statement is undone, not the surrounding transaction. Say so.
- [create-table-types] EX: the output `pen|1.5|1` is sqlite3 command-line format with pipe separators, which the Python/SQL shown does not produce. The learner cannot reproduce it with the runner given. Also `VARCHAR(40)` in the body becomes `TEXT` in the example, with no comment.
- [er-model] EX: the example's `"output": ""` is empty, so there is nothing to check. The notation `1 ---- N` and the bracketed `[weak: ...]` tag are never defined.
- [er-to-tables] CLR: "one table per entity with a shared key (a Person table plus Employee and Customer tables whose key references Person)". "One table per entity" is ambiguous when the subtype tables are also entities. Also the "Physical design" stage is described as "(this topic)" for logical design, a self-reference that confuses the stage list.
- [oltp-olap] TERM: "normalised" and "denormalised" appear in the comparison table before normalization is taught (db.normal). The closing paragraph ("Related fields build on stored data", data mining, information retrieval, XML) connects to nothing else and has no example.
- [views-and-unions] SKIP: the body trace says "customers with orders are Sam and Lee", but the example's second set is `WHERE cust_id IN (1, 2)`, and no orders table exists in that example. The UNION ALL output is listed in one order with no ORDER BY, so the learner cannot predict it.

## db.algebra (clarity 3/5)

Biggest improvement: give each symbol one worked line on the same two-table data, and fix the division COUNT pattern and the invalid pi example.

- [set-operators] TERM/CLR: "`OrderIds` be the ids that have ordered {1,3}". OrderIds is defined and never used. Delete it or use it.
- [set-operators] FACT (engine-dependent): "SQL removes duplicates for these, unless you add `ALL`." SQLite, which this guide uses for examples, supports neither `INTERSECT ALL` nor `EXCEPT ALL`. Name the engines.
- [projection-pi] FACT: "Projection can also be expressed with computed columns in extended algebra, such as `π_name, total*2`". The relation in this topic is Customers, and `total` is a column of Orders. The example is invalid for the stated schema.
- [outer-aggregation] CLR: the grouping notation "`_g γ_f(R)`" and "`_customer_id γ_SUM(total)→spend (Orders)`" does not show which symbol is the grouping attribute and which is the function. Add a legend line.
- [division] FACT: the pattern "`HAVING COUNT(*) = (SELECT COUNT(*) FROM required)`" is wrong as written. Without a `WHERE course IN (...)` filter, Cy has three Passed rows and fails the test, though Cy passed every required course. The example does filter and uses `COUNT(DISTINCT course)`. The body's claim that the pattern is "only safe when Passed has no duplicate rows" does not match the example either.
- [relational-calculus] EX: the second example query (`WHERE NOT EXISTS (... AND o.total < 25)`) is never explained. Its output (Asha, Ben, Dev) is not predictable from the text, and it is easy to misread as "customers with no orders".
- [algebra-joins] FACT: "`NATURAL JOIN` or `USING` for natural joins". USING joins only on the column names you list. Only NATURAL joins on every same-named column.
- [cost-based-optimisation] CLR: "The example computes selectivity estimates and compares them with reality." The example never computes a selectivity value; it prints `len//distinct` and counts matches.

## db.sql (clarity 4/5)

Biggest improvement: state the engine next to every engine-specific claim, and correct the four claims below.

- [execution-order] FACT: "(SQLite and MySQL are lenient and let aliases appear earlier; PostgreSQL and SQL Server are strict.)". MySQL does not allow SELECT aliases in WHERE. It allows them in GROUP BY, HAVING and ORDER BY. Only SQLite is lenient here.
- [select-from] FACT/QC: "Using an alias in WHERE ... so the alias does not exist yet in most engines." SQLite, the engine used for the guide's examples, accepts an alias in WHERE, so a learner testing it will see it work. Say so.
- [sql-overview] EX: "The `typeof` line shows how SQLite labels a value." No `typeof` line exists in the example.
- [subqueries] FACT: "A scalar subquery that returns more than one row is an error in most engines," and the mistakes list says "which raises an error". SQLite returns the first row without an error. Qualify the claim.
- [ddl-alter-drop] FACT: "`TRUNCATE` ... often cannot be rolled back". PostgreSQL's TRUNCATE is transactional. The table on the same topic says "engine dependent", which contradicts the text.
- [natural-using-setops] EX: the example query "customers who are in Paris but have not ordered" returns no rows on this data, because both Paris customers have orders. The text does not say the result is empty, so a learner will expect output.
- [order-paging] CLR: keyset paging "can only move forward or back one page at a time" is unclear. Backwards paging is done by reversing the ORDER BY. Also, PostgreSQL appears in two rows of the engine table.
- [procedures-triggers] FACT: "The example uses an SQLite trigger to log every balance change." The trigger is `AFTER UPDATE OF bal`, so inserts are not logged. The PostgreSQL/MySQL snippet has a `...` body, marked "not run here". Acceptable, but say it is a sketch.
- [practice-sql] TERM/SKIP: "In the playground, open this example, edit a line, and run it again." The word "playground" is never defined. The exercise answers are "in the example", but nothing maps exercise numbers to output lines. Exercise 3 ("above the average order total") compares a customer's total spend to an average order size, and that metric is not explained.
- [select-from] QC (minor): "`SELECT DISTINCT city, name FROM customers` returns two customers from Paris." The question does not say the table holds those two Paris customers, so the premise is unclear.

## db.normal (clarity 4/5)

Biggest improvement: rewrite the 5NF example so the two-way join visibly creates false rows, and reconcile the two 3NF definitions.

- [third-normal-form] CLR/FACT: the opening says a table is in 3NF when "no non-key attribute depends on another non-key attribute". The formal definition later adds the prime-attribute exception. A learner who applies the opening version will misjudge exam-style tables. Give the full definition first, or label the opening one as approximate.
- [bcnf] CLR: mistake "Stopping at 3NF but skipping a determinant that is a non-key." contradicts the topic, which says stopping at 3NF is common. The intended point is "a determinant that is not a superkey".
- [mvd-4nf] CLR: "Total 4 rows instead of 4, but now adding a third language is one row". The sentence contradicts itself. Two phones times two languages and the split both give 4 rows. The benefit is update cost, which the next sentence then illustrates.
- [jd-5nf] EX: the body says "If you split into only two of them, the join creates false rows." The example's final query, `SELECT COUNT(*) FROM sp JOIN pj USING (part)`, returns 6, the same as the original table. The data therefore does not show the claimed false rows. Use data where the two-way join gives extra rows.
- [denormalization] FACT: "The total makes reads cheap, and the trigger removes the risk." The example trigger is `AFTER INSERT ON line` only. An UPDATE or DELETE on a line would leave the total wrong, so the risk is not removed.
- [first-normal-form] EX: the body's "After" table has `Bo | DB`, but the example inserts `('Bo','DOS')`. The two sets of data differ, so the learner cannot match the example to the table.
- [functional-dependencies] EX: the example prints a label line before the query that follows it, so the output reads "violations of course -> instructor above" then "Cy|2". Cy's row is the student-to-course result, not a course-to-instructor violation. Put each label before its own query.
- [armstrong] SKIP: trace step 4 says "Union with step 1: `oid → cid, city`". The union is of steps 1 and 3, as the example's text says ("union of 1 and 3").
- [minimal-cover] CLR: step 2 says "Use A → C, which exists, so yes." The test being applied (the closure of A under the full set) is not stated.

## db.index (clarity 4/5)

Biggest improvement: remove the dead code in bplus-insert-split and make the hash example show an actual bucket split.

- [bplus-insert-split] EX: the example defines `insert(key)` with `global leaf` and an unused `parent = []`, and never calls `insert`. Only the three lines that print the split matter. Trim the rest.
- [bplus-tree-search] FACT: the mistakes list says "The B stands for balanced". That is one common gloss. The origin of the letter is not settled, so present it as a gloss.
- [hash-indexes] EX: the body says "Trace of extendible hashing with 1 bit (2 buckets) when a bucket is full ... re-split by 2 bits into buckets 00, 01". The example only prints 2-bit codes for six keys and never splits a bucket. The claimed trace is not reproduced.
- [covering-index] CLR: "In engines where the clustered index is the table, the primary key is automatically covering for every column." Read literally, this says the primary key alone answers any query. What is meant is that a secondary index in such an engine carries the primary key, so lookups can be covered by the secondary index plus that key. Rewrite.
- [explain-query-plan] EX: the example runs `SELECT * FROM t WHERE city = 'c7' ORDER BY n` and reports `COVERING INDEX`. The covering-index topic says "`SELECT *` almost always needs the table". Here every column of `t` is in the index, so the result is correct, but the guide never says so, and a learner will read it as a contradiction.
- [index-scan-vs-seek] EX (version): the plan strings differ by SQLite version. Older releases print `SCAN TABLE customers`, newer ones `SCAN customers`. Note the version used.
- [composite-indexes] EX (verify): the third plan, for `name = 'Sam'`, is shown as `SCAN customers`. The index contains name and the rowid, so a covering-index scan is also possible. Check against the SQLite version the guide targets.
- [index-cost-bitmap] FACT/CLR: "a single row update locks a whole range of bits". The claim is unsourced and vague. Say what is locked, or say "may".
- [external-sorting] CLR (minor): the code's `passes` counter includes run generation as pass 1, while the body calls the three merge rounds "merge passes". Name them the same way.

## db.txn (clarity 3/5)

Biggest improvement: fix the write-ahead-logging example. It is the most misleading example in the guide.

- [write-ahead-logging] EX (serious): the crash-undo loop `for rec in reversed(log): if len(rec) == 4: disk[rec[1]] = rec[2]` restores the before image of every update, including T1's, and T1 has a `COMMIT` record. The printed result `{'A': 500, 'B': 200}` loses committed work. The undo-redo-recovery topic gives A=400, B=300 for the same log. Redo the committed records, or undo only uncommitted transactions, so the output matches the recovery topic.
- [undo-redo-recovery] CLR: "It is a transaction that no one was told had committed if the record is missing, so rolling it back breaks no promise." The sentence is garbled. Suggested form: "If the commit record is missing, nobody was told the transaction committed, so undoing it breaks no promise."
- [checkpoints] EX: the example prints `log_len - last_checkpoint`. That is subtraction, not checkpointing, so it does not show the behaviour the text describes. Label it as arithmetic or simulate a log.
- [shadow-paging] FACT: "SQLite's older rollback journal ... use the same trick of switching a root pointer." A rollback journal copies original pages into a journal before writing in place. That is undo logging, not a root-pointer switch. Remove the claim or qualify it.
- [replication-sharding] CLR/FACT: the body says `shard = hash(customer_id) mod 4`, the trace says "`id mod 4`", and the example uses `cust % 4`. Pick one rule. The "replica lag" example computes lag as a difference in list length, which has no timing in it. Label it as a toy.
- [two-phase-commit] CLR: mistake "Treating a NO vote after YES as possible." reads as the reverse of the intended point. Suggested: "Assuming a participant that voted YES can still abort on its own."
- [what-is-a-transaction] SKIP (minor): "If instead the second UPDATE fails (say B does not exist and the app checks for it)". A plain UPDATE on a missing row does not fail, so the failure comes from the application check. Say that directly.

## db.isolation (clarity 4/5)

Biggest improvement: qualify the lost-update and default-level claims by engine and version.

- [lost-update] FACT (engine-dependent): "Repeatable Read and Serializable do [prevent it]". In MySQL InnoDB, REPEATABLE READ does not stop a read-in-app-then-write-back pattern, because plain consistent reads take no lock. The guide needs FOR UPDATE or a single-statement update there.
- [isolation-levels] FACT (dated): "Defaults in common engines (December 2026)". Engine defaults change between releases, and this date stamp will become stale. Name the version each default applies to.
- [mvcc-snapshot] FACT (overstated): "readers never block writers and writers never block readers." The body's next paragraph says writers still conflict with writers and that DDL and some locking reads still block. Narrow the claim to plain reads.
- [schedules-serializable] QC (minor): the check gives "R1 R2 W1 W2" without naming the item, while the premise mentions only "A starts at 100". State "A" in each operation.

## db.locking (clarity 4/5)

Biggest improvement: make the starvation/livelock example model collisions, or label it as a toy, and fill the empty table row.

- [strict-rigorous-2pl] CLR: the variants table row "| conservative | | | + deadlock-free |" has two empty cells. Fill them (for example, "all, from the start" and "all, from the start").
- [starvation-livelock] EX: the example says collisions happen when `t1 != t2`, with random delays drawn from `random.random() * backoff`. With continuous random values, equal delays essentially never happen, so the "no backoff" run is simply a loop that never draws random numbers. The example does not model two retries colliding and then backing off. It proves nothing about livelock. Either model the collision and the backoff, or label it a toy.
- [lock-ordering] SKIP (minor): the fix uses `SELECT ... FOR UPDATE` in a guide whose examples run on SQLite. SQLite does not support FOR UPDATE, as select-for-update notes. Mention that here.
- [select-for-update] CLR (minor): `LOCK TABLE name IN ... MODE` uses an ellipsis where the mode name belongs. Show one concrete mode for one engine.

## Cross-cutting

- Several sections refer to a myth or misconception without stating it in the same sentence: keys-super-candidate ("Answering the myth"), outer-joins ("the myth that LEFT JOIN drops unmatched rows"), autocommit ("This is the common myth"), durability ("This answers a common myth"), selection-sigma ("the misconception ... is wrong"). State the myth first.
- Output order is not defined where there is no ORDER BY: views-and-unions (UNION ALL), sets-vs-bags (UNION). Add ORDER BY so the printed output can be predicted.
- Engine-specific claims often lack an engine or version label. The worst cases are listed above: execution-order, subqueries, ddl-alter-drop, lost-update, isolation-levels.
- Forward references are frequent ("see normalization" in db.model, "see the sets vs bags topic" in db.algebra). They are reasonable, but a learner reading in order can get stuck on terms like "normalised" in oltp-olap.

## Quick checks

- The marked answer was correct in every check I could verify by reasoning or tracing.
- Ambiguous: select-from (DISTINCT premise), schedules-serializable (item name missing), exists-any-all ("Which pair of conditions mean the same thing?" is clear only once the pairing is read as "the two conditions in one option").
- The sargable check uses `price::text`, which is PostgreSQL syntax, in a guide whose examples run on SQLite. Acceptable, but name the engine.

## Clarity scores (summary)

| Skill | Score | Biggest improvement |
|---|---|---|
| db.model | 4 | Add a JOIN primer; correct the set-versus-bag statement |
| db.algebra | 3 | Notation legend with one worked example per symbol; fix the division pattern and the pi example |
| db.sql | 4 | Name the engine beside each engine-specific claim; add the missing typeof line |
| db.normal | 4 | Rewrite the 5NF example so it shows false rows; reconcile the 3NF definitions |
| db.index | 4 | Remove dead code in bplus-insert-split; make the hash example show a split |
| db.txn | 3 | Fix the WAL crash example so committed work survives |
| db.isolation | 4 | Qualify lost-update and default-level claims by engine and version |
| db.locking | 4 | Model collisions in the livelock example or label it a toy; fill the empty table row |

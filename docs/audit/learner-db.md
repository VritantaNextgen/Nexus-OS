# Beginner read: Databases (db.*)

Method: Team B beginner read, per docs/AUDIT_BRIEF.md. For each skill I read the `t`, `aha`, `mis` and every lesson caption (`x:`) in order, as a reader who knows only the earlier db skills. Lesson hooks were not counted, because the brief does not list them. Prerequisites from other domains (dsa.trees, os.sync, prog.*) are treated as unknown, and I note where a skill leans on one. This is a close text read by an AI reader, not a test with a human beginner.

Scale: 1 unreadable, 2 lost in several places, 3 followable with clear gaps, 4 clear with minor gaps, 5 clear with worked examples.

---

## db.model: The relational model & keys (clarity 3)

- Undefined terms: primary key (in the aha and the misconceptions, never in a caption), column, composite key (implied in step 2), constraint ("FOREIGN KEY constraint", step 4), ON DELETE CASCADE (step 5), set (used in the mathematical sense).
- First lost, step 2: "A key is the smallest set of columns whose values can never repeat." Why: "can never repeat" is a rule about rows that do not exist yet, and a table cannot show it. The next sentence says "only if that rule holds for every future card" without ever naming the rule.
- Missing: a syntax example (CREATE TABLE with a key and a REFERENCES clause), a worked composite key, and an answer to the misconception "A primary key must be one auto-increment column", which no caption touches.
- Questions nothing answers:
  1. Is a primary key the same thing as a key, and can a table have no primary key?
  2. In real code, what is the difference between a refused delete and ON DELETE CASCADE?
  3. If a column is unique today, how do I know it will stay unique?

## db.algebra: How a query becomes a tree of σ, π and ⋈ (clarity 2)

- Undefined terms: σ, π and ⋈ (symbols introduced in captions with no notation key), optimiser, DISTINCT, cross product (the misconception "Every join is a cross product" is never named).
- First lost, step 1 title: "σ (select) keeps rows". Why: the caption calls σ "select", but step 4 says "SELECT is π". One word names two different operators, and nothing warns the reader.
- Second confusion, step 2: "The join meets each customer card with each order card and keeps only the pairs whose ids agree. Pick another city and watch the counts change." Why: the text says the join matches on ids, then tells the reader to change the city, with no link between the two.
- Step 5, "Because σ and ⋈ can swap places, the optimiser filters first." The swap is asserted, not shown. A reader cannot tell why the answer stays the same.
- Missing: a written expression such as π_name(σ_city='Paris'(Customers)) next to its tree, a comparison of σ with WHERE, and a short argument for why the swap is safe.
- Questions nothing answers:
  1. Why is selection called "select" when SQL's SELECT keyword is the projection?
  2. Why can σ and ⋈ swap places without changing the answer?
  3. What does changing the city have to do with a join on ids?

## db.sql: SQL: joins, grouping & NULL logic (clarity 2)

- Undefined terms: aggregate (SUM appears in step 2 before anything defines it), alias ("name SUM(total) as spend" in step 4), UNKNOWN (three-valued logic is never named), "ticket" (step 1), "survivors" and "totals each pile" (step 3).
- Largest gap: the title promises joins, but no caption explains any kind of JOIN. The misconception "LEFT JOIN drops unmatched rows" is never addressed, and LEFT JOIN is never named.
- First lost, step 1: "The numbers on the ticket give the real running order." Why: "the ticket" is never described in the text, so the reader cannot tell what the numbers are or where to look.
- Step 5 is clear on the rule but gives no example: "Comparing anything with a blank gives UNKNOWN, not TRUE, and WHERE keeps only TRUE." A reader still cannot say what UNKNOWN means in a result set.
- Missing: INNER and LEFT JOIN with sample output rows, query syntax for each clause, a worked GROUP BY and HAVING example with the rows it produces, and a real-world use for NULL (for example, an empty coupon).
- Questions nothing answers:
  1. What does LEFT JOIN return for a row with no match?
  2. Where exactly do I write HAVING, and what would the query look like?
  3. How is NULL different from 0, and why does the difference matter in a WHERE clause?

## db.normal: Normalization: 1NF to BCNF (clarity 2)

- Undefined terms: 1NF (in the title only; no caption explains it), partial dependency (described as "only half the key" in step 4, never named), "red arrow" (colour only, step 3), transitive dependency (implied in step 5), and the table names used without showing their columns.
- First lost, step 3: "Each red arrow starts somewhere that is not a key: a fact being copied row after row." Why: the arrows are identified only by colour, and the text never says which arrow is which, so the claim cannot be checked against the diagram in words.
- Second lost, step 6: "Splitting it out fixes that, at a price: one tutor per student per course is no longer enforced by a single key, which is why many designs stop at 3NF." Why: "at a price" is never explained, and the phrase "one tutor per student per course" does not say what breaks.
- Step 5 also says the Rooms table "can even list R5, which the sheet had nowhere to write." A beginner would ask why a table should hold a room with no course.
- Missing: a definition of 1NF with a before/after example, the decomposed tables written out for each step, a note that normalisation often means more joins at read time (the misconception "A higher normal form is always faster" is never answered), and a real-world case.
- Questions nothing answers:
  1. What exactly is 1NF, and why is it the starting point?
  2. Why would anyone stop at 3NF instead of going to BCNF?
  3. Does normalising make my queries slower, since they now need joins?

## db.index: Indexing & B+ trees (clarity 3)

- Undefined terms: tree vocabulary used without definition: root (step 4), node, height (step 3), separator, child, fan-out ("hundreds of keys"). Leaves are described only by position. B-tree and B+ tree are both used and never distinguished. The prerequisite dsa.trees is from another domain and is not taught here.
- First lost, step 2: "Each gap between separators points to the child covering that range: below 52 go left, 52 and up go right." Why: gap, separator, child and range are combined in one sentence with no prior picture of a tree node.
- Inaccurate sentence, step 4: "Every index must do this on every insert, which is why extra indexes slow writes." Read literally, it says every insert splits a page. Only an insert into a full page splits it. The caption needs to say that.
- Missing: a one-line definition of B+ tree against B-tree, a SQL example (CREATE INDEX plus a query that uses it), a note on when the planner ignores the index (the telemetry "index_scan_chosen" has no caption behind it), and a real-world example.
- Questions nothing answers:
  1. In one sentence, how does a B+ tree differ from a B-tree?
  2. Why not use a hash table for the index?
  3. When does the database ignore my index and read the whole table?

## db.txn: Transactions & ACID (clarity 3)

- Undefined terms: ACID (in the title, never spelled out), consistency (the ACID letter is never defined), durable, flushes, sequential write, in flight ("£100 is in flight", step 1), autocommit (misconception only), replicas (misconception only).
- First lost, step 3: "COMMIT appends a commit record and flushes the log to disk. That one sequential write makes the transaction durable." Why: flushes, sequential write and durable are all undefined, so the reader cannot see why one write is enough for survival.
- Strength: step 5 explains redo and undo with concrete before and after values. This is the clearest caption set in the domain.
- Missing: the four ACID letters with one line each, BEGIN, COMMIT and ROLLBACK syntax, an answer to the misconception that autocommit makes a multi-statement update atomic, and a user-visible failure (for example, money vanishing) as the reason it matters.
- Questions nothing answers:
  1. If consistency does not mean replicas agree, what does it mean?
  2. What does autocommit do to two UPDATE statements that I send one after another?
  3. How does recovery know a transaction committed if the commit record itself was never flushed?

## db.isolation: Isolation levels & anomalies (clarity 3)

- Undefined terms: the four isolation levels are never listed. Read Committed and Repeatable Read are used before anything names the ordering, and Read Uncommitted is never named. "the standard" (step 4) is not identified. "phantom" is described in step 4 but the term appears only in the title. "one-at-a-time order" (step 5) is not defined.
- First lost, step 4: "The standard allows the new phantom row at Repeatable Read; many engines block it there anyway." Why: "the standard" is never named, Repeatable Read has not been introduced, and the reader cannot tell whether the database they use blocks the row.
- Strength: the pencil-mark timeline in steps 1 to 3 makes dirty and non-repeatable reads easy to follow.
- Missing: a grid of levels against the anomalies each one allows (the aha promises a "list of anomalies" but no list is given), the default level in common engines, a SQL line for setting a level, and a real-world case such as two people booking the same seat.
- Questions nothing answers:
  1. What is the full list of isolation levels, weakest to strongest?
  2. Which level does my database use by default?
  3. In one sentence, how is a phantom different from a non-repeatable read?

## db.locking: Locking, two-phase locking & deadlocks (clarity 2)

- Undefined terms: lock point, shrink (the phase names "grow" and "shrink" never appear in captions), wait-for graph (first used in step 3 with no definition), cycle (step 5), victim (telemetry only), lock timeout, serializability (aha only), engines.
- Central gap: no caption shows a deadlock. Step 4 is titled "Same order, no cycle", which implies that opposite order gives a cycle. The text never says so and never draws the cycle T1 → T2 → T1. Step 5 says "The detector hunts for cycles", but the reader has never seen one.
- First lost, step 3: "The wait-for graph gets an arrow T2 → T1." Why: the graph is a central term used here for the first time, and its meaning is never given.
- Step 2 adds a second confusion: "Most engines hold write locks until commit, so the shrink happens all at once." Why: the shrink is undefined, and the reader cannot see why the timing matters.
- Missing: the two-transaction, two-row deadlock written out step by step, the rule for choosing a victim, an example deadlock error message, and a comparison of detection with timeouts that goes beyond one sentence.
- Misconception "Deadlocks only come from buggy application code" is never answered.
- Questions nothing answers:
  1. Show me two transactions that deadlock. Which order of locks causes it?
  2. Which transaction is killed, and how is that chosen?
  3. Why is it called two-phase if the shrink happens at commit anyway?

---

## Summary

Scores: db.model 3, db.algebra 2, db.sql 2, db.normal 2, db.index 3, db.txn 3, db.isolation 3, db.locking 2.

Five weakest (lowest score first, ties broken by missing or inaccurate content):
1. db.algebra (2): conflicting use of "select", no notation key, unexplained swap rule.
2. db.sql (2): title promises joins, and no caption teaches any join.
3. db.normal (2): 1NF in the title only, "red arrow" identified by colour, "at a price" unexplained.
4. db.locking (2): the deadlock cycle is never shown, and the wait-for graph is never defined.
5. db.index (3): ties with db.model, db.txn and db.isolation. Ranked last for the sentence that says every insert causes a split, and for undefined tree vocabulary.

Most common problem: undefined vocabulary. All 8 db skills use at least one term before it is defined or without ever defining it, such as primary key, ACID, 1NF, aggregate, wait-for graph, Read Uncommitted or tree node. Second most common: the skill title promises content that no caption teaches (joins in db.sql, 1NF in db.normal, ACID in db.txn, the deadlock cycle in db.locking, the list of levels in db.isolation). Of the 24 misconceptions in these 8 skills, 6 are never answered by any caption: db.model (1), db.sql (1), db.normal (1), db.txn (2), db.locking (1).

Cross-domain prerequisites not taught in this domain: db.index needs dsa.trees; db.locking needs os.sync.

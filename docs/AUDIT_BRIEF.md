# Coverage and clarity audit brief

Goal: find every topic a learner would expect from the best free learning sites that Nexus does not
teach yet, and every place a beginner cannot follow the explanation. Like a map that must not skip
a state, the result is a complete list, not a sample.

## What Nexus has today (read these)
- `data/curriculum_graph.json`: 8 domains, 64 skills. Each skill has a title `t`, a mental model
  `aha`, three misconceptions `mis` and prerequisites `pre`.
- `site/lessons/<d>.js`: one interactive lesson per skill. Each step has a title `t:` and a caption
  `x:`; that caption text is the only prose explanation a learner reads today.
- `data/qbank/<d>*.json`: 250 questions per domain (`subtopic` = skill id), each with an explanation.
- `data/snippets.json`: one runnable starter program per skill.
- `data/reading.json` and `data/lectures.json`: outside chapters and videos linked per skill.

## Team A: coverage auditor (one per domain)
1. Build the reference syllabus for your domain from the best free sources, by looking at their
   actual tutorial indexes and tables of contents. Search first with WebSearch, then WebFetch only
   URLs that appear in search results or fetched pages. Use at least four sources. Good ones:
   - W3Schools tutorials (Python, Java, C, C++, C#, JavaScript, HTML, CSS, SQL, DSA);
   - GeeksforGeeks (DSA, DBMS, OS, computer networks, OOP);
   - MDN (web);
   - roadmap.sh (computer science, backend, DevOps, cyber security, SQL);
   - CS50 and other open course syllabi;
   - OWASP Top 10;
   - Linux Journey;
   - textbook tables of contents (OSTEP, Database System Concepts).
   Record every source URL you used.
2. Merge the sources into one list of topics at the granularity of a tutorial page (for example
   "doubly linked list", "SQL LEFT JOIN", "Python list comprehensions", "TCP three-way handshake").
   Expect 60 to 150 topics per domain. Mark each one:
   - core: a beginner course must have it;
   - important: an interview or working engineer needs it;
   - advanced: nice to have.
3. For each topic, check Nexus honestly. Grep the lessons, the skill fields, the questions and the
   snippets, and set `coverage`:
   - `taught`: a lesson step or skill explains it;
   - `tested-only`: questions mention it but nothing explains it;
   - `mentioned`: a passing mention;
   - `missing`.
   Name the skill id it belongs to (or the closest one).
4. Write `docs/audit/coverage-<d>.json`:
   `{"domain", "sources":[{"name","url"}], "topics":[{"topic","level","sources":[...],"coverage",
   "skill","evidence","gap"}], "summary":{"core_missing":n,"important_missing":n,"notes":"..."}}`
   - `evidence`: where you found it, such as "lesson dsa.linear step 3" or "4 questions".
   - `gap`: one line on what a learner cannot learn today.
5. Do not edit anything else. Report the summary counts and the ten most important gaps.

## Team B: beginner tester (two domains each)
Read each skill as a complete beginner who knows only what earlier skills taught: the skill's `t`,
`aha`, `mis` and every lesson caption in order. For each skill write in `docs/audit/learner-<d>.md`:
- a clarity score from 1 to 5;
- terms used without being defined;
- the first sentence where you got lost, and why;
- what is missing for understanding: a definition, a worked example, syntax, a picture, a
  real-world use, a comparison, or a "why it matters";
- three questions a curious beginner would ask that nothing answers.

Be blunt and specific, and quote the text. Do not edit anything else. Report the five weakest skills
per domain and the most common problem.

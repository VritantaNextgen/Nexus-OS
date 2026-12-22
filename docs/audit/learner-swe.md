# Beginner test: swe (Software Engineering & Web)

Tester: Team B beginner. Scope: all 8 `swe` skills from `data/curriculum_graph.json` (`t`, `aha`, `mis`) and the lesson text in `site/lessons/swe.js` (`title`, `hook`, every step caption `x` in order, and the Break-it caption). I judged the drawings only through their captions, so a point marked as "the caption refers to X" may be clearer on screen. Prerequisites outside this domain (`prog.control`, `net.app`, `db.index`) were not read, so terms they would teach count as undefined here.

Scale: 1 = cannot follow at all, 5 = a beginner can follow and act on it.

---

## swe.sdlc: SDLC, Agile & requirements

Clarity: **3**

Terms used without definition: SDLC (in the title, never expanded), requirements, sprint, sprint review, working software. Waterfall and Agile are explained by contrast only; no phase list is given.

First sentence where I got lost: "It lands where users needed it 24 weeks ago." I had to reread it. The previous sentence sets the boat aiming at the island's week-0 position, so the reader must work out that "24 weeks ago" refers to the island, not the calendar, and that the boat is not late.

Missing:
- A row of the waterfall phases (requirements, design, build, test, release) so the "sails through design, build and test" line has a picture.
- A concrete example of a need that drifts (a shopping app versus a published hardware spec). Step 5 names a "published interface or a hardware spec" without showing either.
- "Why it matters": what a late discovery costs in money or rework.

Three questions nothing answers:
1. What does a sprint contain, and who decides what goes into it?
2. What is "working software" when the deliverable is a report or a hardware spec?
3. On a fixed-price contract, can the agile boat still be used?

---

## swe.testing: Testing: unit, integration & TDD

Clarity: **3**

Terms used without definition: test pyramid (in the `aha` only, and the pyramid shape is never drawn in the captions), suite, coverage, happy path, green (in the Break-it caption), "plant a bug" (step 5 title).

Promise not kept: the title says "TDD", but no caption explains test-driven development or writing a test before the code. The phrase "test first" does not appear anywhere in the lesson.

First sentence where I got lost: "The first suite to fail tells you fastest, and the smallest failing test tells you where." "Suite" has not been defined, and step 5 gives no instruction for planting a bug, so I could not tell what I was supposed to do or watch.

Missing:
- One short unit test in a real language, with its input and expected output visible as code. Step 1's "10% off a $20 mug gives $18" is the right example, but it is only a sentence.
- A definition of suite and coverage, and what "green" means.
- A definition of TDD: write the test, watch it fail, write the code, watch it pass.

Three questions nothing answers:
1. What do I type to write my first test in my own language?
2. How do I run a suite, and what does it print when a test fails?
3. Does TDD mean every test is written before any code?

---

## swe.vcs: Version control & code review

Clarity: **3**

Terms used without definition: commit, snapshot, hash ("The id is a hash of all of that."), parent, merge, rebase, pull request, main, tip ("onto the new tip of main"), force-push, shared branch, and the label "C" in step 3, which is never explained. Git is named only in the title.

First sentence where I got lost: "Rebase copies your commits onto the new tip of main, one by one." "Tip" is undefined, and the next sentence depends on it ("The copies get new ids because their parent changed"), so the whole step depends on a term that was never explained.

Missing:
- The actual commands for each step (for example, creating a branch, committing, merging, and rebasing). This is the skill where a beginner most needs to type something, and no command is shown.
- A definition of a hash as "a short fingerprint of the content", with one visible example.
- A simple rule for choosing merge or rebase, and a note that rebasing a branch others already use rewrites history for them.

Three questions nothing answers:
1. Which commands do I type for each of these five steps?
2. Why do rebased commits get new ids, and does that affect my teammates?
3. When should I merge and when should I rebase?

---

## swe.web: HTML, CSS & JavaScript

Clarity: **2**

Terms used without definition: DOM, node, parser, selector, specificity (the step explains the scoring, but "ids", "classes" and "element names" are never shown as examples), call stack, task queue, microtask, promise, setTimeout, paint, event handler, "the tree".

First sentence where I got lost: "So C prints before B, even though the timer asked for 0 ms." There is no program on screen in the text that prints B or C, so I cannot tell what the letters stand for. The same sentence brings in "promise callbacks" without a definition.

Missing:
- The short program behind step 5: a timer, a promise, and the printed order, shown as code with B and C named in the code.
- One example selector each for an id, a class and an element, with the score that each one gets.
- A plain definition of the event loop (the stack, the queues, and when each one runs), in one picture or a short numbered list.
- What a DOM tree looks like for the HTML in step 1, with labelled nodes.

Three questions nothing answers:
1. What exact code prints B and C, and where does the 0 ms delay come from?
2. Why does an id beat a class, and what happens when a rule sets the same property with a class and an inline style?
3. Does the browser wait for the CSS before it runs my JavaScript?

---

## swe.api: REST, HTTP APIs & JSON

Clarity: **3**

Terms used without definition: REST (never expanded), HTTP (in the title only), resource, representation, JSON ("here JSON" with no definition), collection, status code (the stamps are explained, but "body" and "cache" in step 3 are not), client, timeout, idempotency key (defined only by use in step 5).

First sentence where I got lost: "What travels is a representation of the folder, here JSON, though REST works with any format." Two terms are undefined in one sentence, and the reader has no example of what a "folder" looks like on the wire.

Missing:
- A complete example request and response: the method, the URL, the headers (including `Idempotency-Key`) and the body, with a short JSON body shown.
- A definition of JSON as "text that looks like nested labelled values".
- A comparison of 401 and 403. The lesson names 404 and 202 but never explains the authentication codes.
- A note on how long the server keeps an idempotency key. Step 5 says the server "stores the key with its first reply" and stops there.

Three questions nothing answers:
1. What does one complete POST request look like on the wire?
2. What is the difference between 401 and 403?
3. Who chooses the idempotency key, and when does the server forget it?

---

## swe.devops: CI/CD & DevOps

Clarity: **2**

Terms used without definition: CI, CD, DevOps (named in the misconception list only), pipeline, gate, artifact, sealed, build gate, unit gate, integration suite, security scan, canary, rollout, rollback, error rate, traffic share, production, v41 (a version label never explained), continuous integration, continuous delivery, continuous deployment.

First sentence where I got lost: "After merge, the build gate compiles the code once into a sealed artifact, and every later gate uses that same box." "Artifact", "sealed" and "box" are undefined, and the sentence does not say what is inside the box. The reason for building once (so that the tested file is the shipped file) is not given.

Missing:
- A sample pipeline definition: a short YAML or similar file with one step per gate. The skill is about configuration, and the lesson shows no configuration.
- One real CI service named, so a beginner can search for it.
- A definition of the three letters of CI/CD and a one-line difference between delivery and deployment. Step 4 gives the difference in one dense caption.
- The canary threshold worked through: "under the limit" needs a number, such as 1 percent, and the reader needs to see how the comparison is made.
- The misconception "DevOps is a job title" is never addressed.

Three questions nothing answers:
1. Which file defines the pipeline, and where does it live in the project?
2. In continuous delivery, who presses the release button?
3. What error rate counts as "under the limit", and who sets it?

---

## swe.design: System design: scaling, caching & load balancing

Clarity: **3**

Terms used without definition: bottleneck (defined by example), stateless, session, load balancer, latency, queue (the picture helps, the word does not), query, cache hit ratio, invalidated, stale, vertical scaling (described as "a bigger single machine" without the term), tier, partitioned data (in the `aha`), monolith and microservices (in the misconception list only).

First sentence where I got lost: "Because none keeps a user's session in its own memory, any server can take any request." "Session" and "stateless" are both undefined, and the reader has no picture of where a session is kept when it is not in the server's memory. The lesson never says where it goes.

Missing:
- The arithmetic behind the cache example. "At an 80% hit ratio only one request in five reaches the database" is correct, but the reader is not shown that the miss rate is 1 minus 0.8, which is 0.2.
- A definition of latency and throughput, with the two numbers in step 1 (300 a second, the rise in latency) labelled as one or the other.
- A short comparison of monolith and microservices. The misconception "Microservices always beat a monolith" is not answered in any caption.
- The place where a session lives instead (for example, a shared store), so the balancer step makes sense.

Three questions nothing answers:
1. If the servers hold no session, where is the session kept?
2. Why does a cached price matter for a shopping cart, and how long can it be stale?
3. Why don't microservices always beat a monolith?

---

## swe.cloud_ai: Cloud & AI fundamentals

Clarity: **2**

Terms used without definition: IaaS, PaaS, SaaS (SaaS appears in step 2 without expansion, and the other two never appear), serverless, provider, runtime, bucket, "cloud model" (never named), machine learning, function (in the mathematical sense), polynomial, degree, error, training error, test set, held-out, overfit, memorising.

First sentence where I got lost: "Pick a model to see where your job stops." The captions never name the models to pick from, and "model" here means a cloud service model. Step 4 then uses "model" for a fitted curve, so the same word carries two meanings in one skill.

Missing:
- The names of the service models, shown on the layer picture, with one example of each (for instance, rented servers, a managed database, a finished email app).
- A sentence explaining why cloud and machine learning are in the same skill. The `aha` joins them with a full stop, and no step connects the two halves.
- A plain definition of error and of training error versus test error, with one real example of a set of training points.
- A definition of a degree (the highest power of x in the curve), so that the degree-9 example in the Break-it caption is readable.

Three questions nothing answers:
1. Which of the named models is right for a database I do not want to run?
2. Why are the cloud and machine-learning halves in one skill?
3. How many held-out points do I need before I trust the test error?

---

## Summary: swe

Clarity scores: swe.web 2, swe.devops 2, swe.cloud_ai 2, swe.testing 3, swe.design 3, swe.sdlc 3, swe.vcs 3, swe.api 3.

Five weakest, using clarity first, then a title promise the lesson does not deliver, then misconceptions the lessons never answer:
1. **swe.web**: clarity 2; B and C are never shown.
2. **swe.devops**: clarity 2; no pipeline file or command is shown.
3. **swe.cloud_ai**: clarity 2; the models are never named.
4. **swe.testing**: clarity 3; title promises TDD, which is absent.
5. **swe.design**: clarity 3; "Microservices always beat a monolith" is never answered.

Next in line, with no promise or misconception gap but the same undefined-term problem: swe.sdlc, swe.vcs, swe.api.

Most common problem across all eight skills: **undefined jargon**. Every skill uses at least three terms that its own lesson never defines, and in most of them the first undefined term appears in the first or second sentence of the step that matters most. The second most common problem is that the tool-based skills (`vcs`, `devops`, `web`, `api`) never show the code or command a beginner would actually type.

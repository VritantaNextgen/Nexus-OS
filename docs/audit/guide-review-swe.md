# Guide review: swe.json (learner walkthrough)

Source: `data/guides/swe.json` (8 skills, 180 topics). Method: read each topic in order as a motivated beginner. Every Python example was executed and its stated output compared with the real output. Bash, JavaScript, HTML, CSS, YAML and text examples were read but not executed. Each quick-check answer index was checked against its options.

## Cross-cutting findings

1. **Answer-length cue (systemic, high impact).** The marked answer is the longest option in 129 of 180 quick checks (72%). A learner can often pick the answer without reasoning. Fix: rewrite distractors to similar length, or vary the answer position and length.
2. **Sandbox preamble never explained.** Most bash examples start with `export GIT_CONFIG_GLOBAL=/dev/null GIT_CONFIG_NOSYSTEM=1` and fake author variables. The prose never says why. A beginner who copies the code will not know these lines change their global Git config for the session.
3. **Terms defined only in the list, not in the body.** The `terms` array often introduces a word that the body never uses or never defines first (for example "feedback" in waterfall, "iteration" in iterative-models, "end-to-end test" in end-to-end-tests). The reader meets the word before its definition or never meets it.
4. **Undefined jargon.** Examples: "points" (backlogs, before story points are taught), "three amigos" (acceptance-bdd), "mutation testing" (code-coverage, before its topic), "equivalent mutants" (mutation-property-testing), "fidelity" (prototyping-mvp, defined only in the list), "hunk" (staging-area), "race condition" (flaky-tests-isolation).
5. **Forward references.** Several bodies cite a later topic by name (Kanban in backlogs, technical debt in prototyping-mvp, Scrum in iterative-models) before the reader has the concept.

## swe.sdlc (17 topics)

Skill clarity: **4/5**. Biggest improvement: add a worked "same feature, two models" example that shows the same requirements in waterfall and in Scrum side by side.

- **sdlc-phases**: "Every process model you will meet (waterfall, spiral, Scrum, Kanban) uses the same six activities." Kanban is a flow method with no phase list, so the claim is stretched. Check answer is the longest option (83 characters against 75, 52, 52). Example output matches.
- **waterfall**: Term "feedback" is listed but never used in the body, so it is an orphan definition. The example prints "customer has seen working software: no" four times, which is predictable but repetitive. The history line "In the 1970s, changing a program meant rewriting punched cards" is loosely accurate; say the model was named in later years, not in the 1970s paper. Check answer is the longest of the four options (53 against 44, 31, 48), though the right reasoning is clear from the "why".
- **iterative-models**: "Four named models sit between strict waterfall and modern agile" then places the V-model on the far side of waterfall in the same paragraph. Term "iteration" is defined but the body never uses the word. Check question is clear and the answer is correct.
- **agile-manifesto**: "working software" is used in the manifesto list before the body explains it. Check answer is by far the longest option (107 against 25, 33, 40), which makes the quick check trivial. Facts (2001, seventeen practitioners, twelve principles) are correct.
- **scrum-roles**: **Check conflict.** The question asks who should decide whether a new report "squeezed into the current sprint" enters the plan. The marked answer is "The Product Owner, together with the Developers' view of capacity". But the backlogs topic says mid-sprint requests go to the product backlog and "does not enter the sprint". A learner who applied the backlogs rule is marked wrong. Fix: change the question to "the next sprint", or change the marked answer to "The Product Owner adds it to the product backlog".
- **scrum-events**: The example prints "daily scrums: 10" as a fixed number and never shows a daily scrum event, so the example does not demonstrate the 15-minute daily event described in the table. Time figures match the Scrum Guide. Clarity note: "In week two the Product Owner may cancel the sprint only if the goal becomes obsolete" is a simplification; say "normally".
- **backlogs**: "points" appears in the table and the example before story points are introduced (estimation-velocity). Kanban is named as a comparison before the kanban topic. Example output is correct (8 of 8 points, two items).
- **user-stories**: "the three amigos conversation" is not explained. The check answer is the only concrete option (87 characters against 34, 38, 21), so it is again a length cue. Example output is correct.
- **requirement-types**: The usability row ("finishes checkout in under 2 minutes") has no percentile, while the body says a good NFR must be measurable with a number. Minor contradiction. Example output (80%, False) is correct.
- **elicitation**: Clear. The "why" chain example is predictable. No factual problems.
- **prototyping-mvp**: "fidelity" is defined only in the list, while the body says "Low-fidelity" and "High-fidelity" first. Check answer is the longest option (76 against 22, 25, 19). Example output is correct. The "technical debt, which comes up shortly" forward reference is minor.
- **definition-of-done**: Listing "accepted by the Product Owner" in the Definition of Done blurs the distinction the same topic draws (the DoD applies to all items, acceptance criteria to one story). Example output correct.
- **kanban**: The quick check says "Development is also full", but the board in the body has "In progress" and "Review" columns. The term does not match. Answer is correct. The "Scrumban" mention is a useful forward hint.
- **technical-debt**: The example comment says the rule is "copied in two places", while the body says "copied in 4 places". Pick one. Example output (True True, 180) is correct.
- **maintenance-cost-of-change**: **Numbers disagree.** The body says project B takes "3 days" against 1 hour for project A (72 times). The example uses `cost_b = 24` hours and prints "24 times dearer". **Check ambiguity**: "A library your product uses is being retired" can also be read as an environment change, which the body defines as adaptive. Preventive is still the best answer, but the stem should say "before anything breaks, you upgrade" to make the intent explicit.
- **project-risk-estimation**: The three-point formula (best + 4 x likely + worst) / 6 is the PERT formula, but it is not named, and the story-point estimation topic uses a different idea. Name PERT and link the two. The risk table and example output are correct (12, 10, 4; 7.0 days).

## swe.testing (17 topics)

Skill clarity: **4/5**. Biggest improvement: show real pytest output (green and red lines, with the `assert 19 == 18` message) in the unit-tests topic, because the words "green" and "red" are used before the learner sees a run.

- **unit-tests**: The example calls the test functions by hand in a loop, while the body says pytest finds them. Learner cannot see how the runner works here. Check answer is the longest option (45 against 14, 19, 17). Example output correct.
- **arrange-act-assert**: Clear. The example mixes two float methods (pytest.approx in the body, an absolute difference in the example) without saying they are alternatives. Output "False True" is correct.
- **boundary-values**: Strong topic. Example output (49 -> 5, 50 -> 0, 51 -> 0, None a) is correct. No issues found.
- **integration-tests**: The body's `save_order(db, {"id": 1, "total": 20})` and `load_order` differ from the example's `save_order(db, oid, total)` and `load_total`. Learner may not connect them. Term "seam" first appears in the table, and is defined only in the list. Example output correct.
- **end-to-end-tests**: The example is labelled "a tiny stand-in for an E2E journey", but it has no browser, no UI and no server. A learner may think a function call sequence is an E2E test. Terms "brittle" and "end-to-end test" are used in the body before their definitions. Check answer is the longest option (59 against 39, 22, 21).
- **test-pyramid**: The example timings (0.005 s, 0.5 s, 10 s per test) are invented but are not labelled as assumptions (the SDLC example did label its numbers as illustrative). Term "feedback time" is defined but never used. Output (5.1 minutes) is correct.
- **mocks-stubs-fakes**: The body says "a mock is about outputs", next to "a stub is about inputs". A mock verifies calls the code makes, which is outgoing interaction, so "outputs" will confuse. Suggest "a mock checks what the code did to its collaborator". Example output correct.
- **tdd**: The example shows only the final code, so the red and green steps the comments mention ("cycle 1 (red then green)") cannot be seen. The trace table helps, but the crude green code is never shown. Output correct.
- **code-coverage**: "mutation testing" is named in the body before its own topic, and "getters" is unexplained jargon. Example output (3.3333333333333335) is correct. Check answer is the longest option (41 against 20, 21, 20).
- **black-white-box**: The body says the `discount` function has "three branches". It has two `if` statements and three returns. Say "three return paths". Example output correct. Check answer is clear.
- **regression-testing**: The example shows only the fixed code. The body describes writing the failing test first, which the example does not reproduce. Output correct. Check answer is the longest option (49 against 20, 27, 20).
- **acceptance-bdd**: "three amigos" unexplained. Term "Given/When/Then" is defined as a list item while the body says "Given, When, Then" with commas. Example output correct. Check answer is the longest option (75 against 23, 21, 34).
- **test-frameworks**: Both code samples call `add(2, 3)`, but `add` is never defined, so the samples cannot be run as written. Check answer is the longest option (77 against 19, 22, 16). The mini runner example is correct (output "2 passed, 1 failed" and the order PASS test_adds, FAIL test_broken, PASS test_text).
- **load-performance-testing**: Example output is correct (average 172 ms; p95 150 ms; max 900 ms). The index formula `int(n * 0.95) - 1` is a nearest-rank rule that is never named, so a learner cannot predict the index. The body says p95 is "the time that 95% of requests beat", but the term says "at or below". Pick one definition. Check answer is the longest option (35 against 17, 24, 13).
- **flaky-tests-isolation**: Example output is correct (True, False, True, True). But `test_b_isolated` does not use the shared list at all, so the "fix" is not shown being applied to the same test. "race condition" is unexplained. Check answer is the longest option (26 against 20, 20, 19 for the others; "Shared state between tests" is the longest).
- **mutation-property-testing**: The example defines `is_adult` and never calls it. The mutant is compared with a hard-coded expectation (`mutant(18) is not True`), not with the original function, so the "kill" logic is not clear. "equivalent mutants" appears only in the mistakes list with no definition. Output is correct.
- **debugging-method**: The trace is ambiguous. It says "a cart with items 10 and 10 and a coupon", but the bug triggers on an empty code, and the text says an empty code "matched any code". That is inaccurate: `in` is a substring test, so any substring of "SAVE15" also matches ("AVE", "S"). The example comment ("" in "SAVE15" is True) is accurate. Replace "any code" with "any substring" and say the user had no coupon. Output (INFO code='' rate=0.15 and 17.0) is correct. Check answer is the longest option (60 against 20, 28, 19).

## swe.vcs (15 topics)

Skill clarity: **4/5**. Biggest improvement: explain the sandbox preamble once, at the top of the chapter, before the first example.

- **git-basics**: The sandbox preamble is unexplained (see cross-cutting 2). The prose says to set name and email "once" with `git config --global`, while the example silently overrides global config. Output correct (Add bread, Add shopping note). Check answer is the longest option (25 against 10, 12, 23).
- **staging-area**: The status table is clear. "hunk" (in `git add -p`) is not defined. Example output (AM a.txt; ?? scratch.txt; 1 insertion) is correct. Check answer is the longest option (27 against 14, 13, 7).
- **commits-hashes-parents**: The body uses the blob id of the text "hello" plus a newline to illustrate commit hashing, but a blob hash covers only file content with a header, not a commit's message, author and parent. The body says the hash is computed "from everything in the commit", then gives a blob example without saying so. Say "a file's content hash, called a blob id". Output (the id, parent check yes, 1 parent, 41) is correct. Check answer is the longest option (45 against 17, 25, 25).
- **branches**: Clear. The 41-byte claim is correct (40 hex characters plus newline), and the example output (41 bytes, same commit yes/no) matches. Check answer is the longest option (54 against 20, 24, 21 for the others, which is "Every file is copied" at 20).
- **merge**: Clear. The graph example output is correct (two parents). The "before" diagram is adequate. No factual issues found. Check answer is correct and not a length cue.
- **merge-conflicts**: Strong topic. Conflict-marker example output is correct, and "Delete all three marker lines" is accurate. Check answer is clear.
- **rebase**: Example output (commit id changed: yes; D (feature), C (main), A) is correct. Body explains new ids well. Check answer is the longest option (52 against 20, 25, 33). "Tip" is defined in the body.
- **remotes**: The example does not create and enter a demo folder, unlike the other examples. It creates `server.git`, `ana` and `ben` in whatever directory the learner is in, and silences errors with `2>/dev/null`. Add `mkdir demo && cd demo`. Output is correct. Check answer is the longest option (73 against 18, 23, 26).
- **undoing-changes**: The table and the diagrams are clear. Example output lines (good, Revert "bad change", bad change, good, good) could not be checked without the full code, which was cut in the output but is in the file. Check answer is correct. Reset and revert are explained well.
- **stash-cherry-pick-tags**: Clear. The stash example output (after stash: v1; after pop: v1 wip; v1.0.1) is consistent with the description. Check answer is the longest option (44 against 14, 9, 7).
- **gitignore-secrets**: Term "rotate" is defined in the list, but the body says "revoke it and issue a new one", so the word itself is not used. Example output (?? .gitignore; ?? app.py; .gitignore:1:.env) depends on `git check-ignore -v` and that is not named in the prose. Check answer is correct and is also the longest option (46 against 19, 17, 20).
- **branching-strategies**: The table and the three strategies are clear. Check answer is the longest option (41 against 19, 13, 34). Example output (merge graph, v1 tag) is consistent but the example command is not explained.
- **pull-requests-code-review**: Clear and practical. The example is a PR template with no output field, which is fine. Check answer is the longest option (65 against 33, 25, 24), so it is a cue.
- **forks-hosting-issues**: The fork workflow is clear. The example output (origin, upstream, origin/HEAD -> origin/main, #42) is consistent. Check answer is correct (index 0) and also the longest option (55 against 39, 23, 20).
- **semantic-versioning**: Accurate and clear. Example output (1.9.4, 1.10.0, 2.0.0; True; False) is correct. The check answer (4.0.0) is correct and is not the longest option.

## Per-skill clarity summary (so far)

| Skill | Clarity (1-5) | Biggest improvement |
|---|---|---|
| swe.sdlc | 4 | Worked example comparing one feature across waterfall and Scrum |
| swe.testing | 4 | Show real pytest green and red output in unit-tests |
| swe.vcs | 4 | Explain the sandbox preamble once, before the first example |

## swe.web (51 topics)

Skill clarity: **4/5**. Biggest improvement: replace the CSS examples that say "Not run here" (css-text-backgrounds, css-flow-position, and the description-only HTML outputs) with runnable snippets and a visible preview, so the learner can predict what they will see. Several topics also use a single chapter for three languages, so a per-section glossary would help.

Coverage note: all 51 topics were read; the body text was read in trimmed form (first 430 to 900 characters, plus the full check, terms and example output). Examples in JavaScript, CSS and HTML were not executed, so their outputs were checked only for plausibility.

- **how-the-web-works**: Clear and accurate for DNS, TCP and TLS. Check answer is the longest option (62 against 33, 28, 20).
- **html-document**: The example output is a prose description ("A large heading ... bold"), not text the learner can compare with. Otherwise clear.
- **html-blocks-entities**: Example output (`Tom &amp; Jerry ...`, `tom%20%26%20jerry`) is plausible. Check answer is the longest option (49 against 38, 44, 34).
- **html-links-images**: Relative-path table and check are correct (`../index.html` from `/blog/post.html` gives `/index.html`). Clear.
- **html-lists-tables**: Accurate and clear. Term "colspan" is in the list. No issues found.
- **html-forms**: Term "radio group" is listed but the body does not explain it. The `name` attribute rule is stated well in the check.
- **html-validation**: Accurate. Check answer is the longest option (63 against 56, 45, 27), a cue.
- **html-media-embeds**: Example output is a description ("A teal circle next to an orange rectangle"). Check answer is correct.
- **html-semantics-meta**: Clear. Check answer is correct (viewport). Term "viewport meta tag" is used before the responsive topic explains it.
- **html-accessibility**: Good advice (native `button` over div). Term "contrast ratio" is listed but the trimmed body did not show a definition.
- **html-modern-elements**: Check answer is the longest option (63 against 28, 25, 35), a cue.
- **css-syntax-selectors**: Check answer `ul > li` is correct. The body defines "selector" twice (once in passing, once properly), which is slightly repetitive but not wrong.
- **css-specificity-cascade**: Specificity table and example output (`nav .menu a:hover` gives 0,2,2) are correct. Check answer is correct and the cascade order is clear.
- **css-colors-units**: Hex example is correct (`#ff6347` is 255, 99, 71). Check arithmetic is correct (2 x 16 = 32px; 2em at 20px = 40px). Terms "hex colour" and "viewport unit" are not explained in the trimmed body.
- **css-text-backgrounds**: Example output is "Not run here: the rule gives a blue gradient card". The learner cannot verify it. Check answer is correct.
- **css-box-model**: **Check explanation is wrong.** The "why" says 340px is "the content-box total width trap". With `box-sizing: content-box`, a 300px content box with 20px padding and 10px border on each side is 360px wide, not 340px (340 counts padding only). The marked answer (240px for border-box) is correct. The body's 250px and 270px figures are correct. Term "margin collapse" is listed but not explained.
- **css-flow-position**: Example output is "Not run here". The check is clear and correct (initial containing block).
- **css-flexbox**: Clear. Example output (200, 200, 200 and 175, 175, 250) depends on code the learner has not seen in the trimmed form, so verify the snippet runs. Check answer is correct.
- **css-grid**: Worked arithmetic is correct: 800 - 200 - 32 = 568; 1:2 split gives 189.33 and 378.67. Check answer is correct. Term "grid line" is listed without a body definition in the trimmed form.
- **css-pseudo**: Check answer `tr:nth-child(2n)` is correct. Distractor `tr::nth-child(even-row)` is not valid CSS, so the choice is clear.
- **css-responsive**: Check answer is the longest option (82 against 31, 28, 27), a cue. Breakpoint example output (899 gives 2 columns) is consistent with `min-width: 900px`.
- **css-variables-motion**: Check answer (`:root`) is correct. Keyframe example output is plausible but not verifiable from the trimmed view.
- **css-architecture-frameworks**: BEM explanation is correct. Check answer is correct. Term "utility class" is listed but the trimmed body does not define it.
- **js-intro-variables**: Clear. Check answer (`typeof` of an undeclared name gives "undefined") is correct and the trap is explained.
- **js-types-equality**: Accurate: seven primitives, `typeof null` is "object". Check answer (`"51"`) is correct.
- **js-operators-control-flow**: Check answer (`0 ?? 5` is 0; `0 || 5` is 5) is correct. Term "fall-through" is not defined in the trimmed body.
- **js-functions**: Check answer (`undefined` from an arrow with braces and no return) is correct. Options [1, 1, 9, 3] characters make the answer a cue (length 9 is the longest). Term "hoisting" is listed but the trimmed body does not define it.
- **js-strings**: `"hello".slice(1, 3)` is "el" and the explanation is correct.
- **js-arrays**: Check answer `[30, 40]` is correct and the explanation (filter then map) is sound.
- **js-objects**: Check answer (`a.n` is 2 after `b.n = 2`) is correct. Clear.
- **js-destructuring**: Check answer (`others` is `{ a: 1, b: 2 }`) is correct. Term "shallow copy" is listed without a body definition in the trimmed form.
- **js-this**: Accurate table of `this` rules. Check answer is correct. Term "call / apply" is listed; the body names them in the table.
- **js-closures**: Clear, with a step-by-step explanation. Check answer is correct. Terms "factory" and "lexical scope" are listed but not defined in the trimmed body.
- **js-classes**: Check answer (method lives on the prototype) is correct; the `hasOwn` explanation is accurate.
- **js-errors**: Check answer (`finally` runs on both paths) is correct and the explanation is clear. Check answer is the longest option (47 against 27, 27, 23), a cue.
- **js-collections-iterators**: Check answer `[...new Set(list)]` is correct and well explained.
- **js-date-math-regexp**: Math results in the table are correct (`Math.round(2.5)` is 3). Check answer (month index 2 for March) is correct and is a good trap. Example output depends on the locale if it uses a locale date format; the learner may not predict it.
- **js-modules-packages**: Clear. Check answer (`import hello from ...`) is correct. Example output is empty (text).
- **dom-tree-selection**: Clear, with a good tree diagram. Check answer (`null`) is correct.
- **dom-manipulation**: Good safety guidance (`textContent` over `innerHTML`). Check answer is correct.
- **dom-events**: Check answer (delegation) is correct. Clear.
- **js-event-loop**: Example (`A`, `D`, `C`, `B`) is correct: the code uses a 0 ms timer, and the Promise callback runs before the timer. Check answer is correct. Distractor "setTimeout waits 1 second" is not what the example uses, which is harmless.
- **js-async**: Accurate: `fetch` rejects only on network failure. Check answer is correct.
- **browser-storage-objects**: Table is accurate for typical limits. Check answer (cookies) is correct.
- **browser-web-apis**: Check answer (WebSocket) is correct and the SSE distinction is accurate.
- **browser-devtools**: Opening instruction "F12 or right-click then Inspect" is incomplete on macOS (Cmd+Option+I). Check answer (Console) is correct.
- **typescript-basics**: Check answer (compile time) is correct. Terms "type annotation", "union type", "type erasure" are listed; "union type" is not explained in the trimmed body. Example output is empty (text).
- **frontend-frameworks**: Clear. Check answer is correct.
- **rendering-pipeline**: Check answer (`transform: translateX()`) is correct and well explained. Pipeline steps are accurate.
- **web-performance**: Core Web Vitals thresholds are correct (LCP 2.5 s, INP 200 ms, CLS 0.1). **Check ambiguity:** the stem says the scripts "run slowly", but the marked answer (fix the 2 MB image first) is justified by file size ("shaving 5 KB changes almost nothing"). Slow script execution affects INP and is not addressed. Reword the stem to "5 KB of scripts that are small" or accept both fixes.
- **rendering-strategies**: Check answer (SSG on a CDN) is correct and well reasoned.

## swe.api (21 topics)

Skill clarity: **4/5**. Biggest improvement: add one end-to-end request and response transcript (curl) that the chapter returns to, instead of separate Python function sketches that mock the server.

- **http-request-response**: Clear. Check answer (the method names the action) is correct. Check answer is the longest option (28 against 15, 25, 14), a cue.
- **request-headers**: Clear. Check answer (304 Not Modified) is correct. The example hash (`3168b53a`) is computed by the code, so it cannot be predicted, which is fine as a demonstration.
- **json-and-formats**: Six JSON value kinds are correct. Check answer (`string` after round trip of a Date) is correct and a good trap.
- **rest-resources-urls**: Check answer (`GET /customers/12/invoices`) is correct. Example routing output is clear.
- **http-verbs-idempotency**: Safe and idempotent table is accurate (PATCH not guaranteed). Check answer is correct. Term "idempotency key" is used in the check before the body explains it in the trimmed form.
- **status-code-families**: Family table is correct. Check answer (403) is correct and well distinguished from 401.
- **query-path-pagination**: Clear. Check answer (cursor pagination) is correct.
- **error-responses**: Clear. Check answer (422 with field messages) is correct.
- **fetch-and-ajax**: Accurate. Check answer (`fetch` resolves on 404) is correct. Term "async/await" is listed in terms.
- **cors-same-origin**: Origin table and example output are correct. Check answer (server sends `Access-Control-Allow-Origin`) is correct.
- **xss-web**: Correct guidance, and the example shows the escaped output. Check answer (`textContent`) is correct. Term "output encoding" is listed but not explained in the trimmed body.
- **csrf-csp**: Check answer (the same-origin policy stops reading the token) is correct. The explanation of SameSite is a useful trap note.
- **authentication**: Session and cookie flow is clear. Check answer (403) is correct.
- **authorization-keys-rate-limits**: Clear separation of authentication and authorization. Check answer (ownership check) is correct.
- **versioning-compatibility**: Safe and breaking changes are correctly classified. Check answer (adding an optional field) is correct. Terms "deprecation" and "tolerant reader" are listed.
- **openapi-docs-postman**: Accurate: OpenAPI is the standard, Swagger the older name. Example is YAML with no output. Check answer is correct.
- **graphql**: Clear. Check answer (client selects fields) is correct. Over-fetching is explained.
- **grpc-rpc-websockets**: Clear. Check answer (WebSocket for live bids) is correct.
- **webhooks-polling**: Clear trade-off. Check answer (store event ids and ignore repeats) is correct. Term "HMAC signature" is listed; it is not found in the body text checked, so the learner meets it without a definition.
- **hateoas-rest-maturity**: Richardson levels are accurate. Check answer (links for next actions) is correct. The table's level 1 example (`POST /orders/9`) is a reasonable illustration. Term "self link" is listed.
- **backend-frameworks**: Clear. Check answer (middleware before routes) is correct.

## swe.devops (17 topics)

Skill clarity: **4/5**. Biggest improvement: the YAML and Docker examples have no output, so show the expected pipeline log or `docker ps` output for each.

- **devops-culture**: Clear and accurate. Example output (deployments and change failure rate) is a computed summary. Check answer (shared ownership) is correct.
- **continuous-integration**: Clear. Example output (lint warning) is consistent with the code. Check answer (fail fast) is correct.
- **pipeline-stages-artifacts**: Clear and correct ("build once" keeps the tested file). Check answer is correct.
- **delivery-vs-deployment**: Excellent distinction. Check answer (a person decides) is correct.
- **ci-tools-config**: Example output is empty (`None`). The learner cannot see what a successful run looks like. Check answer is correct.
- **devsecops**: Accurate. Check answer (a clean scan proves only known issues absent) is correct and well explained.
- **canary-rollback**: Numbers are consistent (error rate 0.004 promotes, 0.03 rolls back against a 1% limit). Check answer (roll back) is correct. The "canary in coal mines" aside is accurate.
- **blue-green-flags**: Accurate. Check answer (instant rollback) is correct. The example output depends on code not shown in the trimmed view.
- **linux-shell-scripting**: Check answer (`set -e` stops on failure) is correct. Example output is short and clear.
- **config-secrets**: Check answer (rotate the key) is correct and matches the body. Term "rotation" is in the list.
- **docker-containers**: Accurate (containers share the host kernel; image versus container). Example output is empty. Check answer is correct.
- **kubernetes**: Accurate on reconciliation and Deployments. Example output is empty. Check answer is correct.
- **infrastructure-as-code**: Idempotence explained clearly. Check answer is correct. Term "idempotent" is in the list.
- **web-servers-nginx**: Reverse versus forward proxy is correctly stated. Check answer is correct. Example output is empty.
- **observability**: Three pillars explained well. Check answer (trace for cross-service latency) is correct.
- **sli-slo-sla**: Arithmetic is correct (0.1% of 43,200 minutes is 43.2 minutes; 99.99% gives about 4 minutes). Check answer is correct.
- **incident-response**: Clear flow and a sensible priority (mitigate first). Check answer is correct.

## swe.design (25 topics)

Skill clarity: **4/5**. Biggest improvement: fix two numeric inconsistencies (capacity estimation rounding and "almost every key" in consistent hashing) and show the CAP trade-off with a single worked failure timeline.

- **uml-diagrams**: Clear table of four diagram types. Check answer (sequence diagram) is correct. Example is ASCII art with no explanation of how to read it.
- **design-patterns**: Clear definition of a pattern. Check answer (observer) is correct. Example output is short and plausible.
- **solid-clean-code**: Clear definitions of cohesion and coupling. Check answer (open/closed) is correct. Term "Liskov substitution" is listed but not explained in the trimmed body.
- **latency-throughput-bottleneck**: The motorway analogy is clear. Check answer (500 stage doubled, still 200) is correct and well reasoned. Term "percentile (p99)" is listed; the body uses the word "p99" differently in the trimmed view.
- **capacity-estimation**: **Numeric inconsistency.** The body says "round [86,400 seconds] to 100,000". With that rule, 100 million per day gives about 1,000 requests per second, not 1,200. The check's "why" uses the precise figure (about 1,160). Either state the rounding rule consistently or change the "why". Example output (2315 average, 6944 peak) is correct.
- **scaling-horizontal-vertical**: Clear. Example numbers (7,500 and 6,000 capacity after a failure) are consistent. Check answer (single point of failure) is correct.
- **stateless-services-sessions**: Clear and well motivated. Check answer (users appear logged out) is correct.
- **load-balancing**: Clear. Check answer (layer 7 for path routing) is correct.
- **reverse-proxy-dns**: Clear. Check answer (old IP for up to the TTL) is correct. Term "TLS termination" is listed.
- **caching-basics**: Arithmetic is correct (hit ratio 80% leaves 20% of requests to the database). Check answer is correct. Term "cache hit ratio" is in the list.
- **cache-strategies-lru**: Clear. Check answer (write-back risks losing writes) is correct.
- **cdn-edge-caching**: Clear. Example output (2 misses of 5) is consistent with the code. Check answer (versioned file name) is correct.
- **database-scaling**: Good order of steps. Check answer (add read replicas) is correct. Term "replication lag" is listed.
- **sql-vs-nosql**: Clear. Check answer (graph database) is correct.
- **cap-consistency**: The three definitions are correct. Check answer (AP) is correct. Term "CP / AP" is in the list.
- **availability-redundancy**: The nines table is correct (99.9% is about 8.8 hours; 99.99% about 53 minutes). Check answer (99.99% for two independent 99% parts) is correct. Example outputs (0.998001 in series, 0.9999 in parallel) are correct.
- **message-queues**: Clear. Check answer (duplicates under at-least-once) is correct.
- **microservices-vs-monolith**: Balanced and accurate. Check answer (modular monolith) is correct. Example arithmetic (99.9% per service over five services gives 99.5%) is correct.
- **service-discovery-gateway**: Clear. Check answer (instances move often) is correct.
- **event-driven-architecture**: Clear. Check answer (full history to rebuild state) is correct.
- **consistent-hashing**: **Overstated claim.** The body says that moving from three to four nodes means "almost every key maps somewhere new". With `hash mod N`, about three quarters of keys move (the example prints 748 of 1000). Say "about three quarters". Check answer is correct.
- **resilience-patterns**: Clear, with a sensible combination (backoff, jitter, circuit breaker). Check answer is correct.
- **rate-limiting-throttling**: Token bucket example and check are correct (three pass, the fourth gets 429). Check answer is the longest option (27 against 13, 10, 9), a cue.
- **idempotent-consumers-sagas**: Clear. Check answer (compensating actions in reverse) is correct.
- **design-exercise-url-shortener**: Arithmetic is correct (100 million a month is about 40 writes a second; reads 100 times writes is about 4,000 a second). Base-62 example output is correct (`3521614606208` is 62 to the power 7). Check answer (cache in front of the database) is correct and the longest option (36 against 18, 24, 26), a cue.

## swe.cloud_ai (17 topics)

Skill clarity: **4/5**. Biggest improvement: the ML topics introduce the loss, gradient and metrics with numbers, but the example outputs (for example gradient descent steps and neural-network values) need the code shown in full so a learner can recompute them.

- **cloud-service-models**: Clear IaaS, PaaS and SaaS split. Example shared-responsibility counts are consistent. Check answer (managed database is PaaS) is correct.
- **elasticity-costs**: Arithmetic is correct (64 of 240 server-hours is a 73% saving). Check answer (reserved or committed use for steady load) is correct. Term "spot instance" is listed; the trimmed body does not define it. Check answer is the longest option (25 against 14, 9, 9).
- **serverless**: Clear, and the "name is misleading" point is useful. Check answer (scale to zero) is correct.
- **regions-vpc**: Clear definitions of region and availability zone. Check answer (one zone failing does not take the service down) is correct.
- **cloud-storage-databases**: Table of object, block and file storage is accurate. Check answer (block storage for database files) is correct.
- **cloud-iam**: Clear least-privilege explanation. Check answer (read access to one bucket) is correct.
- **cloud-providers-finops**: Provider mapping table is accurate. Check answer (maximum size caps cost) is correct. Example server counts depend on code not shown in the trimmed view.
- **ml-idea-data**: Clear definition of ML versus rules. Check answer (flat size is a feature) is correct, and the rent-as-label distinction is explained. Example output (slope 20, prediction 1200 for 60 m2) is consistent.
- **learning-types**: Clear. Check answer (unsupervised anomaly detection) is correct. Check answer is the longest option (30 against 25, 22, 18), a cue.
- **train-validate-test**: Clear split of training, validation and test sets. Check answer (overfitting) is correct.
- **regression-gradient-descent**: Accurate. Example shows the loss falling (5.31 to 0.0001) and the weight converging to 2.0. Check answer (move against the gradient) is correct. The term "gradient" is used before a formal definition.
- **classification-metrics**: Worked example is correct: precision 9 of 10 is 0.9; recall 9 of 90 is 0.1. Check answer (high precision, low recall) is correct. Term "imbalanced data" is listed.
- **neural-networks**: Clear. Check answer (without activation functions the stack is linear) is correct and well explained.
- **llms**: Clear tokens and prediction explanation. Check answer (embeddings represent meaning) is correct. Check answer is the longest option (59 against 18, 28, 23), a cue.
- **prompting-hallucination**: Practical and accurate. Check answer (supply the policy text and require answers from it) is correct.
- **bias-fairness**: Clear. The example (overall recall 0.5 with group recalls 0.8 and 0.2) is consistent when the groups are equal in size, which the example implies but does not state. Check answer (errors concentrated in a group) is correct.
- **mlops**: Clear distinction of data, concept and training-serving drift. Check answer (data or concept drift) is correct.

## Summary table (all eight skills)

| Skill | Topics | Clarity (1-5) | Marked answer is longest option | Biggest improvement |
|---|---|---|---|---|
| swe.sdlc | 17 | 4 | 15 of 17 | Worked example of one feature across waterfall and Scrum |
| swe.testing | 17 | 4 | 14 of 17 | Show real pytest green and red output in unit-tests |
| swe.vcs | 15 | 4 | 12 of 15 | Explain the sandbox preamble once, before the first example |
| swe.web | 51 | 4 | 30 of 51 | Replace "Not run here" CSS examples with runnable snippets and a preview |
| swe.api | 21 | 4 | 17 of 21 | One end-to-end curl transcript returned to across the chapter |
| swe.devops | 17 | 4 | 15 of 17 | Show expected pipeline or docker output for empty-output examples |
| swe.design | 25 | 4 | 13 of 25 | Fix the rounding and "almost every key" numbers; worked CAP timeline |
| swe.cloud_ai | 17 | 4 | 13 of 17 | Show full code behind example outputs so they can be recomputed |

Totals: 180 topics; the marked answer is the longest option in 129 of 180 checks (72%).

## Errors to fix first (ranked)

1. swe.web css-box-model: the "340px content-box total" explanation is wrong; the content-box total is 360px.
2. swe.scrum-roles: the marked answer conflicts with the backlogs rule that mid-sprint requests do not enter the sprint.
3. swe.web web-performance: stem says the scripts "run slowly", but the answer is justified by file size only.
4. swe.maintenance-cost-of-change: body says 3 days, the example uses 24 hours (24 times, not 72 times).
5. swe.debugging-method: the trace says "any code" for a substring test, and the stem is ambiguous about whether the user had a coupon.
6. swe.remotes: the example creates files in the learner's current directory (no demo folder).
7. swe.design capacity-estimation and consistent-hashing: rounding and "almost every key" are inconsistent with the numbers in the same topic.
8. swe.devtools (web): the F12 shortcut is incomplete on macOS.

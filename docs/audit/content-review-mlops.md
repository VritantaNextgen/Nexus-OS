# Content review: mlops (10 Dec)

Scope: `data/guides/swe.json`, topics in `swe.cloud_ai` (math-vectors-cosine, math-matrices, math-derivatives-chain-rule, math-probability-bayes, roc-auc-cross-validation, transformers-attention, llm-training-use, rag-pipeline, ai-evaluation-safety), `swe.design` (quorums-replica-agreement, consensus-raft, batch-stream-mapreduce) and `swe.devops` (vms-vs-containers, orchestration-concepts, iac-state-drift). Gate after changes: `python3 tools/verify_guides.py swe` PASS (195 topics, 182 examples run, coverage 207/207).

## Checked and found correct (no change)

- Numeric examples, recomputed by hand: dot product 32; cosine 0.99 (cat/kitten) and 0.303 (cat/car); matrix products `[[0,-2],[1,0]]` and `[[0,-1],[2,0]]`; layer output `[0, 3, 2]`; gradient steps w = 2.4, 2.88, 2.976 with losses 1.44, 0.0576, 0.0023; chain-rule 18; Bayes posterior 0.75, P(free) 0.16, medical 16.7% (about 17%), check 9%; naive Bayes vocabulary 9 and P(spam) 0.773; ROC rows (TPR, FPR, precision, F1) and AUC 0.8; 5 folds of 2 rows; attention scores 0.03/1.41/1.02 and weights 0.13/0.52/0.35; temperature outputs and losses 0.417 and 2.317; RAG cosines 0.544, 0.136, 0.0; eval pass counts 2/3, 1/1, 1/1; quorum table and worst-read output; Raft example (4 votes, 2 tolerated failures of 5, 1 of 4); map-reduce word counts and windows; VM and container counts (12 and 52, overhead 12288 and 520 MB); scheduler placement; IaC plan output (3 changes, then 0).
- Attention formula `softmax(QK^T / sqrt(d)) V` and its step description match the example code.
- Raft: one vote per term, majority rule, `2f + 1` tolerates `f` failures, minority side refuses writes.
- Quorums: R + W > N overlap argument, N/R/W table, sloppy quorum and read repair descriptions.
- VMs vs containers: hypervisor types, namespaces and cgroups, shared host kernel, type of isolation in the table.
- Brand neutrality: no company, product, university or exam names in the reviewed topics.

## Changes (19 edits, all in data/guides/swe.json)

Factual fixes (10)

| topic | field | before → after | why |
|---|---|---|---|
| consensus-raft | body (commit) | "Once a majority has stored an entry, it is committed" → leader commits once a majority stores it, provided the entry is from the leader's current term; older entries commit only indirectly | Raft's commit rule is restricted to current-term entries. The unrestricted version is wrong. |
| consensus-raft | body (why majorities) | "So two leaders cannot both win the same term, and any future leader's majority includes a server that holds every committed entry" → the shared server would have voted twice, which the one-vote rule forbids; the new leader's majority overlaps the committing majority and only votes for an up-to-date candidate | The overlap alone does not prove one leader per term. The one-vote rule is the missing step. The second claim needed the up-to-date vote rule. |
| consensus-raft | mistakes[0] | "with more chances of a split vote" → "while costing an extra server" | Unsupported claim. Nothing in the text shows more servers raise split-vote chances. |
| consensus-raft | terms "committed entry" | "stored on a majority" → "stored by a majority in the leader's current term" | Matches the commit rule above. |
| consensus-raft | summary | "commits an entry once a majority stores it" → "commits a current-term entry once a majority stores it" | Same commit rule. |
| math-matrices | body | "Graphics chips are built to do exactly this quickly, which is why they train models." → "...built to do this kind of batched multiplication quickly, which is one reason training runs on them." | Overclaimed single cause. |
| math-derivatives-chain-rule | body | "All gradients come out in about the cost of one extra forward pass." → "...at a small constant multiple of the cost of one forward pass." | Backward pass costs a small multiple of a forward pass, not one extra pass. |
| vms-vs-containers | body (isolation) | "a fault or attack inside one VM has to break the hypervisor to reach another" → "normally has to get through the hypervisor ... although side-channel attacks on shared hardware can still leak data between VMs" | Overclaim. Side channels cross VM boundaries without breaking the hypervisor. |
| vms-vs-containers | body (start time) | "starts in under a second" → "usually starts in about a second" | Start time varies with the image. |
| orchestration-concepts | body (request/limit) | "going over memory gets it killed" → "going over the memory limit gets it killed, while CPU above the limit is throttled" | Incomplete. CPU over the limit is throttled, not killed. |

Check fixes (5)

| topic | field | before → after | why |
|---|---|---|---|
| llm-training-use | check option 3 | "Only after its next pre-training step on the chat" → "Only if the same question is asked again in that same chat" | The old option is arguably correct, since chat data may later enter training. The new option is clearly wrong for a fresh chat. Answer index unchanged. |
| transformers-attention | check option 0 and why | "How close B is to A in the sentence" → "How often B's word appears in the training data"; why now says word frequency plays no part | Position enters attention through positional encoding, so distance can affect the weight. The old distractor was arguably correct. |
| consensus-raft | check option 2 | "Only the group holding the old leader keeps working" → "The group of 2 elects a leader and keeps accepting writes" | The old option is arguably right when the old leader sits in the group of 3. The new option is clearly wrong. |
| vms-vs-containers | check question | "...while a VM image can run under any hypervisor?" → "...while a VM carries its own kernel?" | The premise overclaims. VM images are not portable across all hypervisors. |

Clarity fixes (4)

| topic | field | before → after | why |
|---|---|---|---|
| roc-auc-cross-validation | body | "the **harmonic mean**." → "the **harmonic mean** (an average pulled toward the smaller of the two)." | Term used without explanation for beginners. |
| transformers-attention | body (softmax) | "Softmax raises e to each score" → "Softmax raises e (about 2.718) to each score" | Euler's number was undefined. |
| consensus-raft | body | "Raft chooses consistency over availability (CP)." → "(CP: it keeps data consistent during a partition, at the cost of availability)" | "CP" was undefined. |
| iac-state-drift | mistakes[2] | "the next apply silently reverts the fix" → "the next apply reverts the fix" | The plan shows the drift, so "silently" is wrong. |

## Three most important

1. consensus-raft commit rule: the text let an entry from an earlier term count as committed once a majority stored it. Raft requires a current-term entry, and older entries commit only through it. Fixed in body, terms and summary.
2. consensus-raft overlap argument: the text claimed two leaders cannot win one term from majority overlap without the one-vote-per-term step that makes it true. Fixed.
3. llm-training-use quiz: the distractor "after its next pre-training step on the chat" is arguably correct, which breaks the one-right-answer rule. Replaced.

## Debatable points left as they are

- transformers-attention, body: "A transformer block is attention followed by a small ordinary network" omits residual connections and layer normalisation. Kept as a simplification.
- llm-training-use, body: "The model knows nothing after its training cutoff date unless the text is supplied" is close to correct but absolute. Kept.
- roc-auc-cross-validation, body: a precision-recall curve is called "more honest" for rare positives. Reasonable advice, not a fact. Kept.
- consensus-raft, example note: "An entry commits only when a majority stores it" omits the current-term qualifier. The example is a current-term case, so it stays.
- quorums-replica-agreement, body: "so that reads still see the latest write" comes before the later caveat about racing writes. Kept, since the caveat follows.
- math-matrices, body: "Stack many inputs as the rows of one matrix and a single multiplication processes the whole batch" is loose about transposes. Kept.
- ai-evaluation-safety, mistakes[1]: "Prompts can be overridden by injection; only real permission limits hold." Strong but defensible. Kept.
- iac-state-drift: "Immutable infrastructure" is used in the body but not listed in terms. Kept.
- batch-stream-mapreduce: "see message queues earlier in this chapter" and "Algorithm Lab" / "System Design Studio" references were not checked against other files, since those are outside this review.
- consensus-raft, body: "two-phase commit" is compared without a definition in this topic. Kept; I did not check whether an earlier topic defines it.
- vms-vs-containers, body: "a container usually starts in about a second" is approximate. Kept.

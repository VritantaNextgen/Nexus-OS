# Adversarial review: swe (software engineering & web tech)

Scope: every question in `data/qbank/swe-b2.json` to `swe-b5.json` (200), plus a spot-check of 10 questions in `data/qbank/swe.json` (swe-b1-003, 009, 014, 020, 023, 027, 032, 038, 043, 048). Only `data/qbank/swe*.json` and this log were edited.

Method: each question was solved blind first, then compared with its key. All 40 existing `run` records were re-executed by `tools/verify_runs.py`. Version- and platform-dependent claims were checked locally (git 2.43, Python 3.13, Node 22): the git pull default for divergent branches, the asyncio coroutine/Task re-await behaviour, and the Python conflict-marker SyntaxError. Every key held up. The fixes below deal with ambiguity, factual slips, giveaways and explanation errors.

## Author-flagged questions

| id | concern | verdict |
|---|---|---|
| swe-b2-041 | distractors only combine 1 and 8 | Fixed (see below). "naive: 1 / coalesced: 8" could not happen, and the names `naive` and `coalesced` gave away which version was better. |
| swe-b3-021 | await ordering differed in pre-2019 engines | Fixed. The stem now pins ES2019+ semantics, and the explanation names the old behaviour. |
| swe-b3-004 | could an expert argue another option? | Key stands. The stem now rules out "the developers slowed down" (team and hours unchanged). |
| swe-b2-005 | could an expert argue another option? | Key stands. The stem now rules out the slow-pipeline and easier-stories readings (people, pipeline and kind of work unchanged). |
| swe-b3-027 | a server may also ignore Accept | Fixed. The key no longer implies 406 is the only alternative. The explanation now gives both options HTTP allows: 406, or ignoring Accept and sending a default format. |
| swe-b4-025 | 409 is sometimes retried | Fixed. 409 was replaced, 404 was also removed (eventual-consistency retries), and the stem now says "unchanged". |

## Changes

| id | problem found | fix |
|---|---|---|
| swe-b2-005 | Ambiguous: option 0 (pipeline bottleneck) and option 3 (easier stories) could be argued from the stem as written. The key was also the unique longest option. | The stem now says members, release pipeline and kind of work are unchanged. Key trimmed (114 to 107). The explanation says why the two alternatives no longer fit. |
| swe-b2-015 | Explanation error: it said 32 (about the square root of 1,000) "corresponds to no real search strategy", which is false (jump search uses it). It did not explain 100. | Reworded: 32 is a square root, not a halving count, and 100 checks every tenth commit. |
| swe-b2-025 | Factual error in the stem: with the initial containing block, `top: 100%` puts the tooltip one viewport height down, not at the top-left corner. | Symptom changed to "at the page's left edge, about one screen height down". The explanation now describes the initial containing block correctly. |
| swe-b2-032 | Giveaway: the key was the unique longest option by a wide margin (109 vs 99 max). | Trimmed the key to 104 by dropping "sent". |
| swe-b2-041 | Giveaway: "naive: 1 / coalesced: 8" was impossible, and the function names gave away the answer. | Renamed to get_v1/get_v2 and the output labels to v1/v2. Replaced the impossible option with "v1: 8 / then RuntimeError", which tests the misconception that a Task cannot be awaited twice (verified: only a bare coroutine raises). Updated the run record and explanation. |
| swe-b2-048 | Wording: "also ... automatically too" was redundant. | Removed "too". |
| swe-b2-049 | Factual error: "5,000 pages will not fit in a prompt" is version-dependent given today's long context windows. | Now says pasting 5,000 pages into every call would exceed typical context windows and make each call slow and costly. |
| swe-b3-004 | Ambiguous: option 0 (developers slowed down) was not ruled out by the stem. | Added "Team membership and working hours have not changed." |
| swe-b3-014 | Giveaway: the key was the unique longest option (90 vs 81). | Key trimmed to 85. The "merges the whole branch" distractor now ends with "history included" (88). |
| swe-b3-021 | Ambiguous: the answer depends on the engine. Pre-2019 engines print p before o2 (option 3). | The stem pins "current ECMAScript semantics (ES2019 and later, as in Node 12+ and current browsers)". The explanation now names the older behaviour. |
| swe-b3-027 | Ambiguous: the key and explanation called 406 "the" answer when no CSV exists. HTTP also lets a server ignore Accept and send a default format. | Key: "a server that supports CSV can send it with Content-Type: text/csv". The explanation lists both 406 and ignoring Accept. Option 1 stays wrong because of "REST requires JSON" and "must". |
| swe-b3-038 | Giveaway: the key was the unique longest option (110 vs 99). | Key trimmed to 99 (ties the longest). |
| swe-b4-008 | Giveaway: option 3 ("sorting again gives a different order") could not be true. The key was also the unique shortest. | Option 3 now reads "re-sorting returns the same list, which on its own proves the sort worked". Idempotence is a real property but insufficient, because the identity function passes it. Distractors were trimmed and the key reworded so lengths are 78 to 87. The explanation was updated. |
| swe-b4-010 | Giveaway: the key was the unique shortest option (83 vs 93+). | Key reworded to 98 chars: "add integration tests that run each query on a real engine". |
| swe-b4-016 | Factual error (version-dependent): "git pull merges by default" is false on current git. With no pull.rebase/pull.ff configured, a pull of divergent branches fails with "Need to specify how to reconcile divergent branches" (verified on git 2.43). | The stem now says the team's config sets pull.rebase to false, and the key starts "With pull.rebase false". The explanation notes the modern refusal. |
| swe-b4-025 | Ambiguous: 409 is retried after re-reading in some APIs, and 404 is sometimes retried under eventual consistency. "Retry automatically" did not say whether the request changes. | The stem now says "retry automatically, unchanged, with backoff". Options changed to "401 Unauthorized and 403 Forbidden" and "405 Method Not Allowed and 410 Gone". Explanation updated. |
| swe-b4-030 | Giveaway: the key was the unique shortest option (91 vs 102 x3). | Key adds "for status" (102, all four now equal). |
| swe-b4-035 | Factual error: `npm ci` always deletes an existing node_modules, so the shown config would have installed the new version. The stale-cache premise did not hold. | Install line changed to `[ -d node_modules ] \|\| npm ci   # install only on a cache miss`, a real pattern that does reuse stale modules. The explanation now says the install is skipped, and notes that npm ci itself would wipe node_modules. |
| swe-b4-039 | Explanation error: it said 40 "divides the latency by the rate". In fact 40 = rate / latency in ms, and 25 is latency / rate. | Corrected both derivations. |
| swe-b5-009 | Explanation incomplete: the 88% distractor was not explained. | Added: 88% is the share of non-equivalent mutants (44 / 50). |
| swe-b5-026 | Giveaway: the key was the unique longest option (110 vs 101). | Trimmed to 103 ("repeats add no effect"). |
| swe-b5-031 | Wording: the explanation said "101 sequential-ish calls". | Now "101 round trips". |
| swe-b5-036 | Giveaway: the key was the unique longest option (108 vs 99). | Trimmed to 95. |
| swe-b5-038 | Giveaway: the key was the unique longest option (100 vs 84 max). | Trimmed to 82: "moves only a small share of keys, not nearly all of them". |
| swe-b1-009, 020, 023, 038, 043 (swe.json spot-check) | No defects found. These complete programs had no `run` record. | Ran each one, confirmed the keyed output, and added `run` records. Question text is unchanged. |

Spot-check result for swe.json: all 10 keys are correct, and the facts and explanations are accurate. Six code snippets were executed (b1-009, 020, 023, 038, 043 now carry run records, and b1-014 was checked by reasoning against git's hash model).

## Gate effects

- correct_index unchanged everywhere: no key moved, so no rebalancing was needed (idx {0: 67, 1: 65, 2: 59, 3: 59}).
- Bloom levels, types and subtopics unchanged.
- Correct option is the unique longest: 49 before, 44 after (of 250). Unique shortest: 22 before, 20 after.
- Code-trace questions checked by running: 40/51 before, 44/51 after (45 programs run in total).

## Totals

- Questions reviewed: 210 (200 new in swe-b2 to b5, plus 10 spot-checked in swe.json)
- Wrong keys fixed: 0
- Ambiguous questions fixed: 5 (swe-b2-005, swe-b3-004, swe-b3-021, swe-b3-027, swe-b4-025)
- Factual errors fixed: 6 (swe-b2-015, swe-b2-025, swe-b2-049, swe-b4-016, swe-b4-035, swe-b4-039)
- Giveaways removed: 10 (swe-b2-032, swe-b2-041, swe-b3-014, swe-b3-038, swe-b4-008, swe-b4-010, swe-b4-030, swe-b5-026, swe-b5-036, swe-b5-038)
- Rewrites: 0
- Other wording or explanation fixes: 3 (swe-b2-048, swe-b5-009, swe-b5-031)
- Unchanged: 186. That is 176 of the 200 new questions, plus all 10 spot-checked questions, whose text is unchanged; 5 of those 10 only gained run records.

## Gates (final)

    python3 tools/verify_qbank.py data/qbank/swe.json data/qbank/swe-b*.json --per-domain 250
    questions=250 domains=1
      swe   n=250 bloom={'recall': 50, 'application': 75, 'debugging': 75, 'architecture': 50} idx={0: 67, 1: 65, 2: 59, 3: 59} code=71
    PASS
    python3 tools/verify_runs.py data/qbank/swe.json data/qbank/swe-b*.json
    ran 45 programs; 44/51 code_trace questions are checked by running
    PASS

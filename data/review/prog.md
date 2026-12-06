# Adversarial review: prog domain (batches 2 to 5, spot check of batch 1)

Date: 2026-12-06. Brief: `docs/QBANK_REVIEW.md`.

## Scope and method

- Reviewed every question in `prog-b2.json` to `prog-b5.json` (200 questions).
- Spot-checked 10 questions in `prog.json`: prog-b1-002, 005, 010, 015, 020, 025, 030, 037, 042 and 048.
- Each question was solved blind first, then compared with its key.
- Every snippet was compiled and run:
  - C under `gcc -std=c11 -Wall -Wextra` plus the diagnostics that GCC 14 makes errors: `-Werror=implicit-function-declaration`, `implicit-int`, `int-conversion` and `incompatible-pointer-types`. All C snippets compile cleanly under these flags.
  - C++ under `g++ -std=c++17`.
  - Java under javac/java, Python under `python3 -I`, and JavaScript under node.
- Every sanitizer claim was rerun with `-fsanitize=address,undefined`, and each one reproduced:
  - prog-b2-023: heap-buffer-overflow, WRITE of size 11 in strcpy.
  - prog-b2-024: two Nodes leaked.
  - prog-b3-018 and prog-b3-024: heap-use-after-free.
  - prog-b4-023: 512 bytes leaked in 4 allocations.
- Every other stated symptom was reproduced, for example:
  - prog-b2-006: index -8.
  - prog-b4-022: copy three times.
  - prog-b4-030: `null false 1`.
  - prog-b5-016: glibc `free(): invalid pointer`.
  - prog-b5-022: `added '' (1 total)`.
  - prog-b5-023: `False`.
- The author flagged several questions that depend on timing, the platform or undefined behaviour. Each was reworded so that it no longer asks for, or promises, a specific output, and now asks what is wrong or what can happen. Runs of the flagged programs showed why this matters: prog-b3-043 printed `worker 2 2 4 4`, prog-b5-047 printed 38120, and prog-b3-011 printed a garbage value for sign(0).

## Changes

| id | problem found | fix |
|---|---|---|
| prog-b2-008 | Option 1 ("the frames move to the heap") is partly true of CPython 3.11+, where Python frames no longer live on the C stack, so it was defensible. The explanation did not deal with CPython 3.14's optional tail-calling interpreter build, which learners may confuse with tail-call elimination. | Option 1 now says tail calls are exempt from the recursion limit, which is clearly false. The explanation says the 3.14 tail-calling interpreter concerns C-level bytecode dispatch, not Python tail calls. Key unchanged. |
| prog-b2-019 | The stem claimed a definite output (`1 4 5`) and a crash from undefined behaviour (using an invalidated vector iterator). | The stem now asks "What is wrong with it?" The explanation says ++it is undefined behaviour and describes what typically happens without guaranteeing it. |
| prog-b2-042 | The stem said the program "usually hangs", but whether it hangs depends on the JVM and JIT. | The stem now states the intent and asks what is wrong and what the fix is. The key says the worker "may spin forever". The explanation says a run may hang or finish, depending on the JVM and JIT. |
| prog-b2-044 | The build wording "standard CPython build, with the GIL" did not mention the free-threaded build. | The stem now says "default CPython build (which has a GIL)". The explanation notes the optional free-threaded build available since CPython 3.13. |
| prog-b3-004 | The stem promised "junk bytes and then crashes" from an out-of-bounds read, which is undefined behaviour. | The stem now reads "misbehaves (junk output, and typically a crash)". The explanation names the undefined behaviour. |
| prog-b3-005 | The Integer cache's upper bound is configurable (-XX:AutoBoxCacheMax), so "1000 is boxed into two distinct objects" is true only by default. | Added "with default JVM settings". |
| prog-b3-011 | The stem listed specific outputs of undefined behaviour (a missing return value) as observed facts. | The stem now asks what is wrong, using the compiler warning as its clue. The explanation says sign(0) may print any value or misbehave, and no output can be relied on. |
| prog-b3-012 | Giveaway: the key was the longest and most qualified option. | Key shortened to "Return a status value for the expected bad case, and keep exceptions for real faults". |
| prog-b3-014 | Giveaway: the key was much longer than the distractors and carried examples. | Key shortened to "Keeping a pointer to an object after that object's lifetime has ended". |
| prog-b3-017 | The segfault was stated as certain on Linux, but modifying a literal is undefined behaviour. | The stem now reads "On a typical Linux build". The explanation says "typically faults". |
| prog-b3-032 | Defensible distractor: validating inside each setter does stop the invalid state, so option 0 arguably "removes the bug class". | Option 0 now logs a warning, which clearly lets the bad state exist. The explanation keeps the setter-validation argument with a worked example ([1, 5] to [6, 10]). |
| prog-b3-033 | The stem said "current Java" without naming a version (default methods need Java 8). | The stem now says "In Java 8 and later". |
| prog-b3-036 | Giveaway: the key was clearly the longest option. | Key shortened to "Square breaks Rectangle's contract that width and height change independently". |
| prog-b3-043 | The stem quoted specific racy outputs ("worker 4 four times"). These come from a data race and from reading `i` after its lifetime ends, both undefined behaviour. | The stem now asks what is wrong with how the ids are passed. The explanation lists what can happen (repeats, skipped ids, 4, or output that looks correct). |
| prog-b4-006 | The arithmetic was loose. A float holding present-day timestamps rounds to 128-second steps, not "minutes". 32-bit milliseconds since 1970 do not fit at all; "overflow within weeks" is true only of a counter that starts at 0. | The explanation now gives about 1.7 x 10^9 (above 2^30), 128-second steps, and about 25 days for a signed 32-bit millisecond counter. |
| prog-b4-032 | Giveaway: the key was the longest and carried an extra clause. | Key shortened to "At run time it looks up area on the object's class and that class's MRO". |
| prog-b4-043 | The race symptoms were stated as a fixed pattern. | The stem now says parse "can return wrong dates or throw exceptions such as NumberFormatException". The explanation adds that which input fails depends on thread timing. |
| prog-b4-044 | The sizing figure 8 x (1 + 200/2) was presented as if exact. | The key labels it a rule of thumb (about 800). The explanation names the formula cores x (1 + wait/compute), gives 808, and calls it a starting estimate to tune by measurement. |
| prog-b5-016 | The abort message is glibc's own detection of undefined behaviour, but the stem did not name a platform. | The stem now begins "Built against glibc". The explanation says the call is undefined behaviour that glibc happens to detect. |
| prog-b5-041 | The stem claimed threads "on rare occasions" see a null field. That memory-model outcome is allowed but platform-dependent, and it may never appear on x86 HotSpot. | The stem now asks what is wrong with the double-checked locking and what the fix is. The explanation describes what can happen and why tests may never catch it. |
| prog-b5-047 | The stem claimed it "usually prints 50000" and listed failure modes, which depend on timing. The fix `toList()` needs Java 16 or later. | The stem now states the intended result and asks what is wrong. The explanation lists the possible outcomes and names Java 16 for Stream.toList, with Collectors.toList() as the alternative. |
| prog-b1-042 | Giveaway: the key was about 110 characters against about 60 for the distractors. | All four options rebalanced to 72-84 characters, with the meaning unchanged. |
| prog-b1-048 | Giveaway: the key was the longest by about 20 characters. | Key shortened to "C++ instantiates code per type argument; Java erases type arguments into one shared body". |
| prog-b1-002, prog-b1-015, prog-b1-025 | Complete code_trace programs had no `run` record. Each was run, and its output matched the key. | Added `run` records with the verified stdout (no content change). |

## Checked and left unchanged

- **prog-b2-013:** flagged for rule-of-thumb arithmetic, but neither the stem nor the explanation contains a numeric estimate. The claims were checked: a nesting depth the attacker controls exhausts any fixed stack, and in C or C++ a stack overflow kills the process.
- **prog-b3-032:** flagged for the same reason. It also contains no estimate, but a defensible distractor was found and fixed (see the table).
- **prog-b3-041:** has a deterministic output, because asyncio's ready queue is FIFO. Its run record stays.
- **prog-b4-041:** has a deterministic output, because the futures are read in the order they were submitted. Its run record stays.
- **prog-b4-042 and prog-b5-042:** quote elapsed times (1.0 s and 2.0 s). Each figure is the sum of sequential sleeps rounded to 0.1 s, it reproduced, and the question does not ask for it.
- **The other 7 spot-checked batch-1 questions:** checked with no problem found. The earlier review's wording for prog-b1-010 and its symptoms still stands.

## Gate results after the edits

    python3 tools/verify_qbank.py data/qbank/prog.json data/qbank/prog-b*.json --per-domain 250
      prog  n=250 bloom={'recall': 50, 'application': 75, 'debugging': 75, 'architecture': 50} idx={0: 63, 1: 63, 2: 62, 3: 62} code=149
    PASS
    python3 tools/verify_runs.py data/qbank/prog.json data/qbank/prog-b*.json
    ran 61 programs; 61/72 code_trace questions are checked by running
    PASS

- **Keys:** no `correct_index` was moved, so the key balance is unchanged.
- **Length bias:** the correct answer is now the unique longest option in this many questions per file:

  | File | Questions where the key is the unique longest option |
  |---|---|
  | prog.json | 12/50 |
  | prog-b2.json | 9/50 |
  | prog-b3.json | 3/50 |
  | prog-b4.json | 9/50 |
  | prog-b5.json | 9/50 |

## Totals

| | count |
|---|---|
| Questions reviewed | 210 (200 new + 10 spot-checked) |
| Wrong keys fixed | 0 |
| Ambiguous questions fixed | 2 |
| Factual errors fixed (including UB, timing and version framing) | 15 |
| Giveaways removed | 6 |
| Rewrites | 0 |
| Unchanged | 187 (3 of them gained a verified `run` record only) |

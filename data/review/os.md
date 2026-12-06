# Adversarial review: os domain, batches 1 to 5

Date: 2026-12-06. Scope: all 250 questions in `data/qbank/os.json` (batch 1, never reviewed before) and `data/qbank/os-b2.json` to `os-b5.json`. No other files were touched.

Method: I solved each question blind before reading the key, then checked every fact, option and explanation. I recomputed every numeric answer with independent simulators (FCFS, SJF, SRTF, RR with both arrival-tie rules, preemptive and non-preemptive priority, MLFQ by hand; FIFO, LRU, OPT and clock page replacement; every Banker's safety check and request; TLB EMAT, page-table sizes, address translation, inode reach, internal fragmentation, Amdahl, nice and cgroup weights). Every key was confirmed; no `correct_index` was moved, so the split stays at 64/60/65/61. Every `run` record is executed by `tools/verify_runs.py`. I also compiled and ran os-b1-023 (hangs on 19 of 20 runs) and os-b5-011 (exits at -O0, spins forever at -O2) to confirm the claimed behaviour.

## Changes

| id | problem found | fix |
|---|---|---|
| os-b1-002 | Complete, deterministic program without a `run` record. | Added `run: "child 15\nparent 20\n"`. |
| os-b1-003 | Complete program without a `run` record. The harness captures stdout through a pipe, so stdio is fully buffered, as the stem says. | Added `run: "start child start parent\n"`. |
| os-b1-004 | Giveaway: the key was the unique longest option (140 characters against 97 to 126). | Key shortened to "The parent never calls wait, so each exited child keeps its process-table entry; reap them with waitpid" (103). |
| os-b1-005 | Giveaway: the key was the unique longest option and the only qualified one (116 against 90 to 103). | Key is now "A successful exec replaces the whole process image, so execlp returns only when the exec fails" (94). |
| os-b1-006 | Giveaway: the key was the unique longest option (146 against 108 to 133). | Key is now "Only the calling thread is copied, so a lock another thread held stays locked; exec right after fork" (100). The explanation still names pthread_atfork. |
| os-b1-009 | Giveaway: the key was the unique longest option (136 against 95 to 118). | Key is now "The GIL lets only one thread run Python bytecode at a time; use a process pool for CPU-bound work" (97). The explanation spells out GIL. |
| os-b1-014 | Factual error in the explanation. The Gantt times were wrong ("P2 runs to 10, P4 to 17 and P1 last to 26"); the total burst is 24, so nothing can end at 26. The waits and the 6.0 ms key were right. | Explanation now gives P1 0-1, P2 1-2, P3 2-5, P2 to 9, P4 to 16, P1 to 24. |
| os-b1-020 | Giveaway: the key was the unique longest option (132 against 100 to 106). | Key is now "A mutex must be unlocked by the thread that locked it, while any thread may post a binary semaphore" (99). |
| os-b1-022 | Giveaway: the key "A then B, in every run" was 22 characters against 61 to 72. Also a deterministic complete program without a `run` record. | Key is now "A then B in every run, because the worker blocks until main posts" (65). Added `run: "A\nB\n"`. |
| os-b1-025 | Giveaway: the key was the unique longest option (142 against 100 to 119). | Key is now "A spinlock taken with local interrupts off: the wait is brief, and the handler cannot then spin on its own core" (111). |
| os-b1-046 | Complete script without a `run` record. | Added `run: "660 report.txt\n750 logs\n"`. |
| os-b1-047 | Complete script without a `run` record. | Added `run: "data\nbroken\n"`. |
| os-b2-011 | Version-dependent claim (author flag). "The main thread's stack is much larger (typically 8 MiB)" presented the 8 MiB stack as given, but it is only a common `ulimit -s` default, and the stem's "works from main" depends on it. | The stem now says the host has the common 8 MiB main-thread stack limit (ulimit -s 8192). The explanation says the main stack grows up to the ulimit -s limit, "8 MiB here (a common default, not a fixed rule)". |
| os-b2-016 | Ambiguous (author flag). Response-time analysis shows RM also meets every deadline (R = 1, 3 and 10 against periods 4, 6 and 12), so "both guaranteed" was a true conclusion with a wrong reason, and the key ("RM's bound is merely inconclusive") did not say that RM works. | Key is now "Both meet every deadline: EDF since utilisation 0.83 is at most 1, and RM by response-time analysis". The old distractor 3 is replaced with a clearly false one: "Only RM is safe here, since EDF guarantees deadlines only while utilisation stays under ln 2, about 0.69". The explanation shows the response-time arithmetic and says ln 2 is RM's asymptotic bound, not an EDF limit. Key index unchanged (1). |
| os-b2-020 | Unstated assumption (author flag). The key relies on the API running at nice 0, and "without starving it" needed the actual weight figure. | The stem says the API runs at the default nice 0. The explanation gives the CFS weights (15 for nice 19 against 1024 for nice 0, about 1.5% of a contended core), and says the job is never starved and still uses every idle cycle. |
| os-b3-018 | Default must be stated (author flag; the flag named b3-016, but the real-time throttling question is b3-018). The option said "95% by default" without naming the setting, and the explanation named only one of the two sysctls. | Option 0 now reads "... only the default RT throttling (sched_rt_runtime_us, 95%) leaves normal tasks the rest". The explanation gives sched_rt_runtime_us = 950000 per sched_rt_period_us = 1000000, says administrators can change or disable it, and says newer kernels reserve the same share through a fair-class deadline server. |
| os-b3-037 | Version-dependent claim: the key said "the 8 MiB stack", and the explanation called it "the default". | Key is now "Each frame holds over 1 KiB, so about 8,000 calls exhaust a typical 8 MiB stack and reach the guard page". The explanation says it is the limit Linux distributions commonly set (ulimit -s 8192). |
| os-b4-002 | Giveaway: the key was the unique shortest option (40 against 53 and 54). | Key is now "child, then parent, as both writes share one file offset" (56). |
| os-b4-028 | Rewrite (author flag: incomplete snippet). The program never arms a timer, so SIGALRM never arrives. Under `-std=c11` with no feature-test macro, glibc's `signal()` also has System V one-shot semantics. The stem's claim that printf calls malloc only holds for the first call, which allocates the stdout buffer. | The snippet now defines `_DEFAULT_SOURCE` (declares setitimer, gives `signal()` BSD semantics), arms a 1-second interval timer with setitimer, and makes the handler call malloc itself. It passes the gate's `-std=c11 -Werror=implicit-function-declaration` check. The stem describes the malloc-in-handler trace. The key now says "malloc is not async-signal-safe; ...". Distractor 2 is now "The timer must be re-armed inside the handler ...", which is false for an interval timer. The explanation is rewritten to cover every option. Same skill, Bloom level, type and key index (3). |
| os-b4-029 | Giveaway: the key was the unique longest option (111 against 95 and 96). | Key is now "The child waits at exit for its queued data to drain, which needs the parent's get; get before join" (99). |
| os-b4-041 | Factual error in the explanation. It said [3, 4, 1] "evicts in load order, which is FIFO", but FIFO on this string evicts 3, 1, 4, 5, 3. | The explanation now says [3, 4, 1] starts by evicting 3, the page needed soonest (the opposite of MIN). It also explains [1, 5, 2]: 2 is needed next, while 3 is never used again. |
| os-b4-047 | Giveaway: the key was the unique longest option (107 against 96 to 99). | Key is now "The service never calls close after peers hang up, so descriptors leak; a higher limit only delays it" (101). |
| os-b5-005 | Giveaway: the key was the unique shortest option (91 against 102 to 107). | Key is now "The helper inherited the listening socket across fork and exec; create the socket with SOCK_CLOEXEC" (99). |
| os-b5-008 | Ambiguous stem (author flag). "Timing shows no speedup" is confounded: in standard CPython, even the corrected version would show no speedup because of the GIL, so the stated symptom does not point to the join bug. | The stem now reads "A developer meant these four threads to run concurrently, but the output never varies from run to run. What does it print, and why?" Options and key unchanged. |
| os-b5-009 | Version-dependent wording: "the default 8 MiB stack". | Now "an 8 MiB stack (a common Linux default)". |
| os-b5-014 | Giveaway: the key was the unique shortest option (67 against 72 to 77). | Key is now "A real-time policy: SCHED_FIFO at a moderate priority, or SCHED_DEADLINE" (72). |
| os-b5-015 | Factual error in the explanation. It dismissed nice -20 as changing ratios "only approximately", but nice -20 (weight 88761 against B's 4 x 1024) gives A about 96%, not 50%. | The explanation now gives that arithmetic, and says nice is per process, so it would need retuning whenever B's process count changes. |
| os-b5-017 | Version-dependent claim. ionice classes and io.weight take effect only with an I/O scheduler or controller that honours them. | The explanation now adds that condition (for example BFQ, or io.weight through the io.cost controller). |
| os-b5-025 | Giveaway: the key was the unique longest option (118 against 110 to 114). | Key is now "Prevention and avoidance cost work on every request, while such deadlocks are rare and the app can fix them" (107). |
| os-b5-029 | Giveaway: the key was the unique longest option (115 against 102 to 106). | Key is now "The kernel saw that waiting would close a cycle; release held locks, back off, retry, and fix the order" (102). |
| os-b5-044 | Factual. The key said "only a file's owner or root may delete or rename it", which leaves out the directory's owner, who may also delete. | Key is now "Anyone may create files, but users may delete or rename only the files they own". The explanation lists the owner, the directory owner and root. |
| os-b5-045 | Giveaway (author flag). The key was the unique shortest option by 8 or more characters (53 against 61 to 64), and the distractors' wording ("Read only both over the network and at the console") was awkward. | All four options were rewritten in parallel form at 76 to 81 characters: Modify/Modify (NTFS overrides), Read/Read (share applies everywhere), Modify/Read (NTFS local only), **Read/Modify** (key, index 3 unchanged). The stem says "when logged on at the server's own console". The explanation covers each distractor and keeps the rule: the stricter of share and NTFS applies over the network, and NTFS alone applies locally. |
| os-b5-048 | Giveaway: the key was the unique shortest option (89 against 102 to 106). | Key is now "cron has a minimal PATH and starts in the home directory; set PATH and use absolute paths throughout" (100). |

## Checked, left unchanged

- All scheduling answers were recomputed by simulation, including every distractor that the explanation attributes to another policy: os-b1-012 to 016, os-b2-014, 015, 017, os-b3-014, 015, 016, os-b4-013, 015. os-b1-015 and os-b2-015 hold under the stated "arrival queued before the preempted process" rule, and the explanations' alternative-rule figures (5.75, 9.25 and 10 ms) were confirmed too.
- Page replacement: os-b1-040, 041, 042, 044, os-b2-041, 042, 043, os-b3-039, os-b4-040, 041, os-b5-037, 039. Every key and every "FIFO/LRU/OPT gives N" distractor claim was confirmed, apart from the os-b4-041 explanation fixed above.
- Banker's and detection: os-b1-028, 029, os-b2-027, 028, os-b3-027, 028, os-b4-026, 027, os-b5-026 are all correct, with each distractor failing for the stated reason.
- Memory arithmetic: os-b1-034, 035, 036, os-b2-033, 034, 045, os-b3-033, 034, os-b4-033, 034, os-b5-032, 033, 047 are correct.
- os-b5-008 (author flag): the key and the program output were already right. Only the stem changed (see above).
- os-b1-008 and os-b1-024 have no `run` record on purpose: their output depends on timing, and they ask about the set of possible outputs, not one fixed output.
- os-b3-028, os-b4-010, os-b4-022, os-b5-030: the key is the unique shortest option by a few characters. The distractors are genuine misconceptions, and this is within the gate.
- os-b1-021, os-b1-023: the key is the unique longest option by 7 to 9 characters. Left within the gate; the distractors are substantive.

## Totals

- Questions reviewed: 250 (50 per file)
- Wrong keys fixed: 0
- Ambiguous questions fixed: 3 (os-b2-016, os-b2-020, os-b5-008)
- Factual errors fixed: 9 (os-b1-014, os-b2-011, os-b3-018, os-b3-037, os-b4-041, os-b5-009, os-b5-015, os-b5-017, os-b5-044)
- Giveaways removed: 16 (os-b1-004, 005, 006, 009, 020, 022, 025, os-b4-002, 029, 047, os-b5-005, 014, 025, 029, 045, 048)
- Rewrites: 1 (os-b4-028)
- Unchanged: 221 (of these, os-b1-002, 003, 046 and 047 only gained a `run` record; os-b1-022 also gained one, as well as its giveaway fix)
- Run records: 42 of 44 code_trace questions are now checked by running (previously 37). The 2 without one are timing-dependent.

Gate output after the review:

    python3 tools/verify_qbank.py data/qbank/os.json data/qbank/os-b*.json --per-domain 250
    questions=250 domains=1
      os    n=250 bloom={'recall': 50, 'application': 75, 'debugging': 75, 'architecture': 50} idx={0: 64, 1: 60, 2: 65, 3: 61} code=79
    PASS
    python3 tools/verify_runs.py data/qbank/os.json data/qbank/os-b*.json
    ran 42 programs; 42/44 code_trace questions are checked by running
    PASS

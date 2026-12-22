# Wave queue (14 Dec) — launch as slots free (max 20 agents at once)

Running wave 1: guru UI + mock interview builder; tests hub builder; coding b1 (+verify_coding); coding b2;
guru pairs g01–g16: swe.web+os.threads, net.cpu+dsa.heaps, auto.scripting+net.layers, os.fs_admin+os.replace,
prog.paradigms+auto.reports, swe.design+os.deadlock, auto.regex+auto.office, dsa.paradigms+sec.forensics,
swe.cloud_ai+db.isolation, db.sql+auto.workflow, sec.network+db.algebra, prog.types+net.switching,
dsa.complexity+os.sched, sec.governance+sec.principles, sec.crypto+db.locking, sec.access+db.normal.

Still to launch (guru pairs, same prompt, tags g17–g32):



(all guru pairs launched)

Content (docs/TESTS_BRIEF.md): qbank2 authors ×8 (one per island, 100 each, gate tools/verify_qbank2.py by the
prog author); aptitude ×3 (quant 200 + verify_aptitude.py, logical 90, verbal 90); tests/signature/starter for
the existing 80 coding problems in data/interview.json.

Then: independent Haiku reviewers per island over data/guru, qbank2, aptitude, coding; integration; ship.

Done: g10 db.sql+auto.workflow (38 topics, 110 code examples, gate PASS).
Launched: g17 prog.control+auto.spreadsheet.
Done: g14 sec.governance+sec.principles (36 topics, gate PASS; framework facts from memory flagged for review: ISO 27001:2022 93 controls, CSF 2.0 six functions, CIS v8 18/153/IG1 56).
Launched: g18 prog.concurrency+db.index.
Done: coding b1 + tools/verify_coding.py (Makefile+CI wired, no --require-tests yet); g16 sec.access+db.normal; g11 sec.network+db.algebra.
Launched: g19 dsa.linear+db.model; g20 swe.api+db.txn; c80 judge tests for interview.json coding.
Review notes: rename placeholder `aws_like` in sec.access secret-scanner example; b2.json was 144 MB (told author: <1.5 MB, tests <0.5 s).
Done: g12 prog.types+net.switching (C outputs assume 64-bit LE gcc; labelled typical).
Launched: g21 sec.appsec+net.addressing.
Done: g09 swe.cloud_ai+db.isolation (prices illustrative; no cloud providers named).
Launched: g22 os.process+sec.pki.
Done: coding b2 (85 problems, 979 tests, 1.31 MB, slowest 177 ms). Coding total 250 (36/44/20).
Launched: qbank2 prog + tools/verify_qbank2.py (gate). Remaining qbank2 islands (dsa db os net sec swe auto) wait for the gate.
Done: g04 os.fs_admin+os.replace (some bash outputs machine-dependent: /proc size 0, ext4 link count, sparse du); g06 swe.design+os.deadlock.
Launched: g23 swe.devops+swe.vcs; g24 prog.poly+net.transport.
Done: g15 sec.crypto+db.locking (PQC sizes, DES/3DES dates, RSA-2048 horizon from memory: review).
Launched: g25 net.physical+os.sync.
Done: g03 auto.scripting+net.layers (version-dependent outputs: GNU ls exit 2, tar '..', Py3.13 error text, argparse text, gzip 41% — check on CI python).
Launched: g26 net.app+auto.data.
Done: g07 auto.regex+auto.office (GNU grep/sed dependent outputs).
Launched: g27 dsa.trees+os.memory.
Done: g02 net.cpu+dsa.heaps (gcc/nm/ld-dependent bash examples in compile-assemble-link-load).
Launched: g28 dsa.graphs+swe.sdlc.
Done: g13 dsa.complexity+os.sched (nice/affinity examples Linux-dependent).
Launched: g29 auto.debug+swe.testing.
Done: g05 prog.paradigms+auto.reports (matplotlib/pandas examples need those on CI); g08 dsa.paradigms+sec.forensics (__int128 GCC ext).
Launched: g30 prog.pointers+dsa.hashing; g31 prog.oop+dsa.sorting. Only g32 prog.heap+net.routing left among guru pairs.
INTEGRATION TODO: CI has no pandas/matplotlib (auto.reports guru examples import them) -> add to CI pip install or make verify_guru skip-with-note when module missing; check Py3.12 vs 3.13 outputs on CI.
Done: guru UI + mock interview builder (verify_guru in Makefile+CI without --partial; build bundles guru per island; 42-guide Go deeper; 46-interview.js; e2e block 60 checks pass). Artifact at 508/512.
Launched: g32 prog.heap+net.routing. Told tests hub builder: file budget + failing e2e checks (coding count, aptitude count, placement-coding crash).
Done: g01 swe.web+os.threads (58 topics; ~7 timing-based examples may flake on loaded CI: make deterministic at integration; Node 22 features in 2 examples).
Launched: aptitude quant 200 + tools/verify_aptitude.py. Next when slots free: aptitude logical 90, verbal 90 (after gate exists); qbank2 dsa db os net sec swe auto (after verify_qbank2 exists).
Done: c80 judge tests for interview.json coding (1,138 tests; verify_coding --require-tests in Makefile+CI; interview.json now 1.41 MB; run make_tests.py at integration).
Launched: aptitude logical 90. Next: aptitude verbal 90; qbank2 7 islands after gate.
Done: qbank2 prog (100) + tools/verify_qbank2.py (Makefile+CI). Template for other islands: /tmp/qb2_prompt.txt ({ISL},{DESC}).
Launched: qbank2 dsa. Queue: qbank2 db os net sec swe auto; aptitude verbal 90.
Done: tests hub builder (49-tests, 49-judge, exam engine, make_tests/verify_tests, shelf coding+aptitude tabs). Builder split large hidden tests into dist/data/judge/<pid>.json (site only) based on old 51 MB b2; recheck threshold at integration now b2 is 1.3 MB (ideally all tests in artifact too).
Launched: qbank2 db. Queue: qbank2 os net sec swe auto; aptitude verbal.
Done: g21 sec.appsec+net.addressing (inet_aton glibc-lenient example). Launched: qbank2 os. Queue: qbank2 net sec swe auto; aptitude verbal.
Done: aptitude quant 200 + tools/verify_aptitude.py (Makefile+CI). Launched: aptitude verbal 90. Queue: qbank2 net sec swe auto.
Done: g20 swe.api+db.txn (Postman/Express/Django/Spring names follow guide titles: review). Launched: qbank2 net. Queue: qbank2 sec swe auto.
Done: aptitude logical 90 (53 with brute-force checks; puzzles proven unique). Launched: qbank2 sec. Queue: qbank2 swe auto.
Done: g22 os.process+sec.pki (openssl 3.0 text in 2 outputs; x86-64-only asm examples). Launched: qbank2 swe. Queue: qbank2 auto.
Done: g19 dsa.linear+db.model (SQLite SUM compensated summation output may differ on older sqlite in CI). Launched: qbank2 auto. All content authors now launched; next: reviewers + integration as authors finish.
Done: g23 swe.devops+swe.vcs (git>=2.32, GNU sed/stat). Launched: reviewer (haiku) sec island guru -> docs/audit/guru-review-sec.md. Reviewer prompt pattern: re-solve every example/practice, fact-check, flag brands/offensive; report only, no edits.
Done: g17 prog.control+auto.spreadsheet (toolchain-version outputs: Py3.13 ImportError grep, make msg, nm, gcc10+, Java 21 msg). Launched: reviewer db island (excl db.index).
QUEUED FIRST (owner ask 11:29): reader/book mode builder per docs/READER_BRIEF.md — launch at next free slot (Opus).
Done: g30 prog.pointers+dsa.hashing. Launched: READER builder (docs/READER_BRIEF.md).
Done: g24 prog.poly+net.transport (loopback timing examples; C++17). Launched: reviewer swe (6 skills).
Done: g25 net.physical+os.sync. Launched: reviewer os (7 skills).
INTEGRATION TODO: verify_runs/verify_guru pass code that crashes after printing (output recorded truncated). Strengthen: fail on non-zero exit or Traceback in stderr, then re-run all guru/qbank2 gates.
Done: qbank2 dsa (100). Launched: reviewer aptitude quant+logical -> docs/audit/aptitude-review.md.
PUSHED 6824d86 (11:40, WIP, CI content gates --partial). Done since: aptitude verbal 90; g28 dsa.graphs+swe.sdlc; g27 dsa.trees+os.memory. Held new launches (owner: credits running out). Still to launch later: reviewers dsa/prog/net/auto guru, qbank2 reviewers, coding review.
Done: g29 auto.debug+swe.testing (git bisect skip-order depends on git version).
Done: g26 net.app+auto.data. Guru remaining: g18 concurrency+index, g31 oop+sorting, g32 heap+routing.

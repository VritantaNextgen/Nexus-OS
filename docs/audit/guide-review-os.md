# Guide review: data/guides/os.json

Reviewer role: motivated beginner, read topic by topic in file order.
Scope: 8 skills, 129 topics. Each topic read as body, analogy, example, mistakes, terms, check, summary.

## Method and verification

- Ran every example that has code: 99 Python, 11 bash, 13 C (`gcc -std=gnu11 -pthread`). All 123 reproduce the stored `output` on this Linux host, so the outputs are not stale. Several examples are still misleading (listed below); a matching output does not mean the example teaches the right thing.
- Hand-checked the numbers in worked traces: FIFO, Optimal, LRU, Belady, Gantt charts, SSTF/SCAN/LOOK, RAID parity, Banker's trace, EAT, contiguous fit, lottery/stride, and the working-set windows.
- Brute-forced a two-thread lost-update model to test one claim (see os.sync).
- Tags: [F] factual error, [N] number or example does not match the text, [A] ambiguous wording or check, [J] undefined term or unexplained jump, [X] broken cross-reference.

## Scores and biggest improvement

| Skill | Topics | Clarity (1-5) | Biggest improvement |
|---|---|---|---|
| os.process | 21 | 4 | Define `errno` once and fix the syscall return-value statement (-1 vs negative value). |
| os.threads | 7 | 3 | Rewrite the address-space example so it does not compare a pointer to a popped stack frame; fix the page-table sentence. |
| os.sched | 13 | 4 | State the model assumptions (arrivals at 0, known bursts, EDF conditions) and fix the SCAN total and the CFS/EEVDF sentence. |
| os.sync | 16 | 3 | Fix the "1000 to 2000" claim and the race-condition check; correct the futex definition; say what "progress" means for a crashed holder. |
| os.deadlock | 9 | 4 | Replace the fake livelock demo with a real two-step trace; repair the broken summary and "three switches" sentences. |
| os.memory | 17 | 3 | Fix the contiguous-allocation free-space sum, the TLB "no TLB use" row, and the SSD vs table fault times. |
| os.replace | 8 | 4 | Correct the clock-algorithm mistake and add a tie-break rule to the Optimal trace. |
| os.fs_admin | 38 | 3 | Correct the SCAN total; split this 38-topic skill into two (storage, then server administration). |

## Cross-cutting issues

- [X] os.fs_admin / server-networking: "Network theory such as addressing and routing is in the networks chapter." No networks skill exists in os.json, so the reader is sent nowhere.
- [X] os.memory / demand-paging: "(see the page-replacement chapter)". Page replacement is a separate skill (os.replace), not a chapter of os.memory.
- [X] os.memory / tlb-effective-access-time: "The TLB (two topics later)". The TLB topic is index 8 and page-tables is index 5, so it is three positions later, not two.
- [A] Mixed vocabulary: os.process says "Memory chapter" and "Threads chapter"; os.replace says "the memory skill". Pick one term for other skills.
- [J] Terms used before definition or never defined: "TLB reach" (os.memory/internal-fragmentation, before the TLB topic); "close-on-exec" (os.process/exec); "errno" (os.process/system-calls, mistakes); "datagrams" (os.process/ipc-and-pipes table); "_S_" (os.sync/locked-data-structures).
- [N] Empty `output` fields where the real output sits inside the code block: os.process/user-and-kernel-mode, os.memory (none), os.fs_admin/distributed-file-systems, kernel-modules-sysctl, acls-ntfs, windows-server-roles-ad-gpo, powershell-windows-services, windows-remote-dns-dhcp-iis. Put the output in the `output` field, as the other topics do.
- [N] Examples that run but do not teach the stated point: os.process/interrupts-traps-exceptions, os.process/containers-namespaces-cgroups, os.threads/threads-basics (see below), os.deadlock/starvation-livelock, os.deadlock/ostrich-algorithm, os.memory/stack-overflow-guard-pages, os.memory/virtual-machines-hypervisors, os.fs_admin/cron-at, os.fs_admin/boot-and-init.

## os.process (clarity 4)

- [A] what-an-os-is: the example calls `os.getuid()`, which does not exist on Windows; the platform assumption is not stated.
- [F] kernel-structures: "That is two extra message round trips." The trace shows two hops; the count of round trips is loose.
- [A] user-and-kernel-mode: the check's "why" ends "The trap is that root and kernel mode are different things." That line does not match the question about disabling interrupts.
- [F] system-calls: step 4 says "a negative value means an error code", but mistakes says a failed syscall "returns -1 and sets errno". The C wrapper returns -1 and sets errno; the raw kernel returns a negative errno. Say which layer is meant, and define `errno` before mistakes uses it.
- [F/A] interrupts-traps-exceptions: "Python mirrors this with signals" overstates it. SIGALRM is delivered by the OS and handled by the interpreter; `1 / 0` is checked by the interpreter, so "raised by the instruction itself" is not what happens. SIGALRM does not exist on Windows.
- [J] context-switch: "address-translation cache" is used without naming the TLB. The example's process B starts at pc 0 without saying so, so the output's 8 is unexplained.
- [J] exec: "open file descriptors (unless marked close-on-exec)" uses "close-on-exec" with no definition, and "file descriptors" appear before their definition.
- [A] signals: "Signals are asynchronous ... so they are a signal, not a messaging system." The reasoning is circular; say signals carry only a number.
- [N] job-control-and-ps: the body says `sleep 100 &` prints `[1] 4242`, which a script does not print. The example output spacing (`S    sleep`) depends on `ps` formatting.
- [J] ipc-and-pipes: "datagrams" appears in the table with no explanation.
- [N] containers-namespaces-cgroups: the body says "A process in a new pid namespace cannot see the host's other processes." The example only prints which namespace files exist, so it cannot show isolation. Show a PID comparison inside and outside, or drop the claim.
- Clean topics: fork, exec, wait-and-exit-status, zombies-and-orphans, process-states, pipes (the 64 KiB buffer and EOF rules are correct), proc-filesystem, troubleshooting-and-limits.

## os.threads (clarity 3)

- [F] address-space-layout: the example's `depth()` does `*outer = &local` and then compares a pointer to a popped stack frame with another frame's pointer. That is the dangling-pointer bug the Mistakes list warns about. Comparing unrelated pointers and casting a function pointer to `void *` are undefined behaviour in C, and "callee frame below caller: 1" depends on the compiler and optimisation. Replace with a layout demo that does not keep a dead address.
- [F] threads-basics: "Each thread also has a page table shared through the process" contradicts itself. The page table belongs to the process and is shared by its threads; threads do not each have one.
- [A] multitasking-multithreading-multiprocessing: "multiprocessing" means both "more than one core" (table row "Hardware (cores)") and "several processes for one program". Use one meaning per row.
- [A] user-kernel-threads-models: the example uses generators, which are coroutines, while the topic calls them user-level threads. The example does not show a blocking call stopping every user thread, which the text claims.
- [A] posix-threads: "Programs link with `-pthread` (the examples here work with plain `gcc -std=c11` plus the library)" gives no compile command and mixes two flag sets. Give the exact line.
- [F?] thread-local-storage: "the runtime sets aside a block for it, usually next to its stack" is not a general fact. TLS usually lives in a per-thread control block. Remove or hedge.
- Biggest improvement: rewrite address-space-layout (see above).

## os.sched (clarity 4)

- [A] sjf-srtf: "SJF gives the lowest possible average waiting time for a set of jobs" omits the assumptions (all bursts known; non-preemptive; this is optimal among non-preemptive orders). The example's four-job SRTF set (P1 0/7, P2 2/4, P3 4/1, P4 5/4) appears only in the code, so the printed bar `P1P1P2P2P3P2P2P4P4P4P4P1P1P1P1P1` cannot be predicted from the text. (The output is correct.)
- [A] fcfs-convoy: "changes the result by almost half". Going from 6.67 to 4.0 is a drop of 40 percent. Say "by 40 percent".
- [N/A] priority-and-aging: the text and the code disagree. The text says "A = 5, B = 2 waiting ... with aging of +1 per tick, after 3 ticks B reaches 5 and wins the tie because it has waited longest". The code starts the low job at 1, wins at the fifth pick, and breaks the tie by dictionary insertion order, not by waiting time. "Stories exist of a job on an old mainframe that waited for years" is unsourced.
- [A] multilevel-queues: "still used in Windows and macOS" is unsourced.
- [A] real-time-scheduling: the claim "if any scheduler can meet all deadlines, EDF can" holds for independent, preemptive, periodic tasks whose deadlines equal their periods. Those assumptions are not stated; the RM bound depends on them too.
- [F] linux-cfs-fair-share: "The model below applies to both." The rule "pick the smallest vruntime" is CFS. EEVDF picks the earliest virtual deadline among eligible tasks, so the model does not describe it.
- [A] nice-and-renice: the example output `0` for plain `nice` assumes the shell's own nice value is 0. Say so.
- Verified and clear: types-of-os, scheduling-goals-metrics, round-robin (Gantt, waits, average 5.0), lottery-stride (ABAAABAA, 6 to 2), multiprocessor-scheduling.
- Biggest improvement: a single "assumptions" box covering arrivals at 0, known bursts and the preemptive/non-preemptive choice; then fix the CFS sentence.

## os.sync (clarity 3)

- [F/A] race-conditions, check: the options "Exactly 2000 only" and "1317" both admit a reading that is possible. 2000 is a possible final value (the body itself says a different order gives the correct 120). "Only" makes option 0 wrong, but the item is not clean; reword to "which value cannot be produced" or accept both.
- [F] race-conditions, body: "Lost updates can make the total anything from 1000 to 2000." This is not right. A brute-force check of two threads doing three read-add-write increments each gives final values 2 to 6, so the floor is not the per-thread count. Replace with "can end below the correct total".
- [A] critical-section, check: "A lock is held forever by a thread that crashed in its critical section." The topic defines progress as applying "if no thread is inside", and the crashed thread still counts as inside. The marked answer (Progress) is arguable. Say that a crashed holder falls outside the three requirements.
- [F] spinlocks, term: "futex: a Linux primitive that spins briefly, then sleeps in the kernel." A futex is a kernel wait and wake primitive. The spinning happens in the user-space lock code before it calls the futex. The body's "Practical form: adaptive locks and futexes spin for a short time, then sleep" has the same problem.
- [N/J] software-mutual-exclusion: the example prints `(26, 0)` and `(16, 1)`, which come from exploring a state space that the text never describes. Add one sentence: each state is (program counters, flags, turn).
- [A] producer-consumer: the diagram `out in` / `[A][B][C] -> [.][B][C] after one take` does not show where `in` and `out` move. Draw both states.
- [N] priority-inversion: the example releases L's lock with `if done_l == 2: lock_by = None`. The text says the holder releases the lock when it finishes its critical section. The constant 2 is not explained, though the printed traces match.
- [A] readers-writers: the printout "writer enters with 2 readers: False" comes from a non-blocking acquire, and the final True leaves `rw` held. Label it "try-lock result".
- [A] concurrency-bugs: "Studies of real software show that most non-deadlock concurrency bugs fall into two groups." No source.
- [J] locked-data-structures: "every _S_ increments" uses `S` without defining it.
- Clean topics: mutex-locks, atomic-instructions, mutex-vs-semaphore, condition-variables, monitors, semaphores (the counter table is correct), memory-barriers (the release-acquire example prints the expected line).
- Biggest improvement: fix the 1000-to-2000 claim and the race check, correct the futex term, and say what "progress" means for a crashed holder.

## os.deadlock (clarity 4)

- [A] what-is-deadlock, check: the "why" line "The trap is thinking the other three still matter on their own" is vague. Say that removing any one condition is sufficient.
- [A] dining-philosophers: the summary "Break hold and wait, no preemption or circular wait to fix it." is not readable.
- [A] dining-philosophers: "Let a waiting philosopher put its fork back ... (breaks no preemption)" is debatable. Releasing your own resource is usually classed as breaking hold-and-wait.
- [A] deadlock-prevention: "The lesson's three switches map to three of the conditions" refers to nothing defined in the chapter; the table has four rows.
- [N] starvation-livelock: the livelock example is not a livelock. The loop body only increments a counter and stops at `rounds < 5`, so "same side after 5 rounds" comes from the cap, not from the two threads reacting. Simulate the two threads stepping aside. The random back-off output depends on `random.seed(1)`; say so.
- [N] ostrich-algorithm: the costs (`0, 8`, `3, 0`, `1, 4`) and the assumption of one deadlock are invented, and they produce the conclusion. Say the numbers are illustrative.
- [A] detection-recovery: "Operating systems usually leave detection of user-level lock cycles to the programmer." Unsourced generalisation.
- [A] safe-states-avoidance: the text alternates "Process 1 finishes" and the P0/P1/P2 table in the same topic.
- [A] bankers-algorithm: step 1 says "Need is less than or equal to Available", but step 3 and the trace use "Work". Define Work.
- Verified: rag-wfg (cycle found), deadlock-prevention lock-order example, detection-recovery victim example.
- Biggest improvement: the two-step livelock trace and the explicit "illustrative numbers" label for the ostrich example.

## os.memory (clarity 3)

- [A] logical-physical-base-limit: the example raises Python's `MemoryError` for an out-of-limit access. That name suggests running out of RAM. Use a name such as `SegmentationFault`.
- [F/N] contiguous-allocation: "Free: 100 + 288 + 200 + 183 = 771 KiB". After the three first-fit allocations the holes are 100, 176, 200, 300 and 183 (sum 959). The sum uses the state before the 112 request and drops the 300 hole. "Roughly one third of memory may be wasted in the worst case" describes an average estimate, not a worst case.
- [F] segmentation: "Segments can grow or shrink on their own." The OS must resize a segment; the segment table does not do it by itself.
- [A] internal-fragmentation: "A page size of 16 bytes would give almost no waste, but the page table would use half as much memory as the data it maps" assumes 8-byte entries, which is not stated.
- [N] tlb-effective-access-time: table row `| 0 (no TLB use) | 210 ns |`. With no TLB there is no lookup time t, so the figure is 200 ns; 210 is the all-miss cost with a TLB present. Relabel the row as "hit ratio 0".
- [N/F] demand-paging: the body says "for a fast SSD, tens of microseconds", but the table says "| Major (read from disk) | Milliseconds |". Make the table range cover both.
- [X] demand-paging: "(see the page-replacement chapter)" (see cross-cutting).
- [A] page-tables: "A process with a hundred processes running would need a hundred such tables" is garbled. Say "a system running a hundred processes".
- [F/A] allocators-malloc: "Allocation and free are fast, nothing fragments" overstates slab allocation: slabs avoid fragmentation between slabs but can leave unused slots. The example's `a = realloc(a, 8 * sizeof *a);` has no NULL check, though the body says "Always check for NULL".
- [N] stack-overflow-guard-pages: "After about 8 MiB / 48 B = 170,000 calls" should be about 174,800. The example uses Python's recursion limit, which does not show the guard page or SIGSEGV that the topic describes.
- [N] virtual-machines-hypervisors: the example prints `"two table walks per translation:", 2` as a constant. It is not computed.
- Verified and clear: bits-hex-and-addresses (0x3A7C arithmetic), paging, page-table sizes (4 MiB and 512 GiB), multilevel-hashed-inverted, copy-on-write (trace matches the example), swapping-and-swap-space, mmap-and-huge-pages, oom-killer.
- Biggest improvement: fix the free-space sum, the "no TLB use" row and the SSD fault time; state the 8-byte entry assumption.

## os.replace (clarity 4)

- [A] faults-and-victims: "The first page of a run always faults" means the first touch of each distinct page. Say that.
- [A] optimal-replacement: step 2 says "Evict 7 (never used again)", but page 1 is also never used again. Give a tie-break rule.
- [F] clock-second-chance, mistakes: "Without clearing, every page would eventually look used and the clock would become FIFO." This is wrong. If no bit is ever cleared, the hand finds no 0 bit and cannot pick a victim; it does not turn into FIFO.
- [A] belady-anomaly, mistakes: "It is correct; it just lacks the stack property." The subject of "It" is unclear. Say "FIFO's behaviour is correct; it lacks the stack property".
- [A] thrashing: the example prints "1 programs get"; minor grammar.
- Verified: fifo-replacement (10 faults, trace table), lru-replacement (9 faults, and the list output), optimal-replacement (7 faults), belady-anomaly (9 vs 10), working-set (sizes 2, 4, 2).
- Biggest improvement: correct the clock mistake and add the Optimal tie-break.

## os.fs_admin (clarity 3)

Scope issue: 38 topics in one skill. Split into a storage skill (files through RAID, integrity, I/O) and a server skill (boot through Windows).

- [F/N] disk-scheduling: the body says SCAN's "Total **236** (53 down to 0, then 0 up to 183)". A true SCAN sweeps to the disk end (cylinder 199), so the second leg is 199 and the total is 252. The example's `scan` list turns at 183, which is LOOK behaviour. The table row `| SCAN | 236 | good |` is therefore wrong, and the mistake "SCAN goes to the disk end; LOOK turns at the last request" contradicts the table. FCFS 640, SSTF 236 and LOOK 208 are correct.
- [F/A] cow-lfs-ffs: the example's `print("B is shared:", new["B"] is snapshot["B"])` tests Python string identity, not block sharing; it copies dicts, not a tree. It is a misleading model of copy-on-write.
- [A] journaling-crash-consistency: "APFS use journaling or similar logging". APFS is copy-on-write; list it under cow.
- [A] disks-hdd-ssd: "SSD random reads are about 100 times faster than HDD" is rough. Say "orders of magnitude".
- [N] io-devices-dma: the example's `dma_setup, dma_interrupt = 500, 2000` and "10 ns per word" are not explained in the text, and the "2x" conclusion depends on them.
- [N] buffering-caching-spooling: "printf collects text in a buffer and writes it when full or at a newline" is true only for terminals (line buffered). To a file it is fully buffered. The example prints the constant "program writes: 1000" rather than a count.
- [A] integrity-backups: "Store it beside the data" conflicts with "SHA-256 ... catches tampering too". A checksum stored with the data can be recomputed by an attacker; say store it separately.
- [F/A] kernel-modules-sysctl: "fs.file-max (open-file limit)" is a system-wide limit. The per-process limit that programs hit is `ulimit -n`.
- [A] umask-special-bits: "The system subtracts the bits set in the umask" is then contradicted by "does not merely subtract numbers". Say "clears bits".
- [N] os-security-access-control: the example's `dac.get(path, {}).get(user, "r")  # DAC says yes to read here` makes every unlisted file readable by default. Use an explicit "no access" default.
- [N] shell-basics: the example assumes no program named `hello` is already on PATH (some systems ship one), so the first output line is not guaranteed.
- [J] shell-scripting: "Example task: report how many `.txt` files are in the current folder, and exit with 1 if there are none" is stated but never solved.
- [N] cron-at: the example's `field_ok` uses 0 to 59 as the range for `*` in every field, so `*` in the hour or weekday field is checked against 59. It gives correct answers for its three test inputs only.
- [A] logging-journalctl: the example comment says "# rotate: keep three generations", but only one generation is made.
- [N] monitoring-load: the example classifies load with thresholds 0.7 and 1.0 that the text never gives.
- [N] services-systemd: the example models only `After=` ordering, while the text says services start "in parallel". The example does not show parallel start.
- [A] partitions-mounting-lvm, check: the options include "fdisk alone" and "LVM", but the question does not say /data is on LVM. Add "if /data is an LVM volume".
- [N] powershell-windows-services: the example output (service names) is machine-specific, so it cannot be predicted from the text. Say results vary.
- [A] windows-server-roles-ad-gpo: "the common practice is to set the share to Everyone: Full control" presents one practice as common; hedge it and stress least privilege.
- [X] server-networking: see the networks-chapter reference under cross-cutting issues.
- Verified and clear: files-paths, linux-filesystem-hierarchy, inodes-blocks, hard-and-symbolic-links, allocation-access (48 KiB, 4 MiB, 4 GiB), free-space (bitmap and run search), file-descriptors-redirection, permissions-rwx (640), raid-levels (parity 0 and rebuilt 9), integrity-backups (3-2-1, incremental chain), io-devices-dma (interrupt vs polling), disk-usage-df-du, users-groups-sudo, packages-archives, pipes-text-tools, time-sync-hostname, windows-remote-dns-dhcp-iis (scope of 100 hosts).
- Biggest improvement: correct the SCAN total and the cow example; split the skill.

## Per-topic list of stuck points (summary)

Topics where I stopped to check, in file order: os.process: system-calls, interrupts-traps-exceptions, context-switch, user-and-kernel-mode, containers-namespaces-cgroups. os.threads: address-space-layout, threads-basics, posix-threads, thread-local-storage. os.sched: sjf-srtf, priority-and-aging, real-time-scheduling, linux-cfs-fair-share. os.sync: race-conditions, critical-section, spinlocks, software-mutual-exclusion, priority-inversion. os.deadlock: dining-philosophers, starvation-livelock, ostrich-algorithm, bankers-algorithm. os.memory: contiguous-allocation, tlb-effective-access-time, demand-paging, allocators-malloc, virtual-machines-hypervisors. os.replace: optimal-replacement, clock-second-chance, belady-anomaly. os.fs_admin: disk-scheduling, cow-lfs-ffs, kernel-modules-sysctl, cron-at, partitions-mounting-lvm.

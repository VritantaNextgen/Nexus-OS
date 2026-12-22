# Beginner read: Operating systems (os.*)

Method: Team B beginner read, per docs/AUDIT_BRIEF.md. For each skill I read the `t`, `aha`, `mis` and every lesson caption (`x:`) in order, as a reader who knows only the earlier os skills. Lesson hooks were not counted, because the brief does not list them. Prerequisites from other domains (prog.*) are treated as unknown, and I note where a skill leans on one. This is a close text read by an AI reader, not a test with a human beginner.

Scale: 1 unreadable, 2 lost in several places, 3 followable with clear gaps, 4 clear with minor gaps, 5 clear with worked examples.

---

## os.process: Processes & the process control block (clarity 3)

- Undefined terms: PID, memory map, registers (used in steps 3 and 4 with no definition), dispatcher, kernel, interrupt, admitted, Waiting (as a state), exit code, parent. The prerequisite prog.control is from another domain.
- First lost, step 3: "The dispatcher puts one process on the CPU. Every instruction moves its program counter (PC) and changes its registers, while its PCB still holds the values from its last switch." Why: dispatcher and registers are undefined, and "its last switch" refers to a context switch that step 4 has not yet introduced.
- Misconception "fork() starts the child from main() again" is never answered, and fork() is never mentioned in any caption. Mention of the misconception without the concept leaves the reader unable to check it.
- Missing: the full state diagram (New and Terminated are never named), an explanation of fork() with a short code example, a command such as ps to view a real PID and state, and a real-world case.
- Questions nothing answers:
  1. How does fork() create a child, and why does the child start where the parent is?
  2. How can I see my own processes, their PIDs and their states?
  3. What is the difference between a zombie and an orphan?

## os.threads: Threads & context switching (clarity 2)

- Undefined terms: address space, stack, heap, registers, pointer (in step 4, from prog.pointers, which is not read here), frame, return address, caches, address translation, and page table. The page table is taught only in os.memory, which comes later.
- Forward dependency, step 5: "A thread switch saves and loads registers but keeps the page table, so cached address translations stay valid." The reason threads are cheap depends on a concept this skill never teaches.
- First lost, step 3: "A call pushes a frame with that call's local variables and return address onto the calling thread's stack." Why: frame and return address are undefined, and "push" is used without saying what the stack is.
- Misconception "User-level threads always run in parallel on many cores" is never answered. Concurrency and parallelism are never distinguished.
- Missing: definitions of stack and heap, a side-by-side table of process against thread, a short code example that starts threads, and a real-world case such as a web server or a browser tab.
- Questions nothing answers:
  1. What is a page table, and why does keeping it make a thread switch cheap?
  2. Do user-level threads run in parallel on several cores, or not?
  3. Why can one thread's stack not be seen by others, while the heap is shared?

## os.sched: CPU scheduling (clarity 3)

- Undefined terms: burst (CPU burst, step 1), average wait (no formula or example), Gantt chart (telemetry "gantt_built" with no caption behind it), starvation (the word is never used; step 5 describes "waiting forever"), preemptive and non-preemptive (never stated), quantum (defined from context in step 4, after it is first used in the title).
- First lost, step 3: "For jobs that run to completion this gives the lowest possible average wait, but it needs burst lengths in advance, so real schedulers estimate them." Why: "lowest possible average wait" is asserted without a single number, and "run to completion" implies a rule the text never names.
- Step 1 is also unclear on what waiting time includes: "Its waiting time is how long it sits ready without running, between arriving and finishing."
- Strength: step 4 explains the quantum trade-off clearly, including why a tiny quantum wastes time.
- Missing: a worked example of three jobs with the average wait under FCFS and under SJF, a comparison table at the end of the skill, a definition of Gantt chart and starvation, and the preemptive and non-preemptive distinction.
- Questions nothing answers:
  1. What is the average waiting time for three jobs with bursts of 6, 8 and 3, under FCFS and under SJF?
  2. In SJF, what happens if a short job arrives while a long one is running?
  3. How does a real OS choose its quantum?

## os.sync: Synchronization: mutexes & semaphores (clarity 3)

- Undefined terms: critical section (named in step 2 with no definition), the three conditions in the aha (mutual exclusion, progress, bounded waiting) which no caption names, owner, sleep, wait queue, buffer, register. The prerequisite prog.concurrency is from another domain.
- First lost, step 2: "Those steps are a critical section: the bridge." Why: the metaphor and the term are joined in one clause, and the reader has not been told what a critical section is in code.
- Misconceptions never answered: "Busy waiting is always wrong" and "Disabling interrupts protects data on a multicore machine". Neither is mentioned in any caption.
- Strength: step 1 shows the lost-update race in three concrete steps. This is the clearest part of the skill.
- Missing: pseudocode with lock() and unlock() around the balance update, a diagram of the producer and consumer buffer, a definition of busy waiting with a case where it is acceptable, and a real-world case such as database or thread-pool locks.
- Questions nothing answers:
  1. Where in the code is a critical section? Show me the lines.
  2. When would busy waiting (spinning) be acceptable?
  3. Why does turning off interrupts fail to protect my data on two cores?

## os.deadlock: Deadlocks: Coffman conditions & Banker's algorithm (clarity 3)

- Undefined terms: the four Coffman conditions are named in parentheses but never defined one by one (mutual exclusion, hold and wait, no preemption, circular wait). P0 to P4 are used without saying that they are the philosophers. "preemption" is undefined. "the switches under the stage" refers to a visual, and the text never says which switch breaks which condition. Banker's algorithm and safe sequence are named but not explained.
- First lost, step 4: "Use the switches under the stage: take both forks at once, let a waiting thread lose its fork, or (rarely possible) share forks." Why: the three options are not tied to the four conditions, and "rarely possible" is unexplained.
- Strength: step 6, the global lock order, is clear and concrete: "P4 must reach for fork 0 before fork 4, so the circle can never close."
- Misconception "Deadlock and starvation are the same" is never answered.
- Missing: a table that maps each condition to its prevention, a worked Banker's example with allocation and maximum-need tables, a definition of starvation next to deadlock, and a note that detection and recovery is a third strategy (db.locking covers detection, but nothing links to it here).
- Questions nothing answers:
  1. Which of the three switches breaks which Coffman condition?
  2. Walk through the Banker's algorithm for three processes, step by step.
  3. How is deadlock different from starvation, and which one does aging fix?

## os.memory: Paging & virtual memory (clarity 3)

- Undefined terms: bit, hex digit, KiB, offset (defined only in use), MMU (first used in step 3, never expanded), TLB (used in step 4 and never expanded), valid entry, physical frame, virtual page, walk, and the idea that virtual memory can be backed by disk (not in any caption).
- First lost, step 1: "With 4 KiB pages, the low 12 bits of an address are the offset inside the page and the bits above them are the page number." Why: a reader who does not already know binary and hexadecimal cannot follow the arithmetic, and no caption explains bits or hex.
- Misconceptions never answered: "Virtual memory just means using disk as RAM" and "Bigger pages are always better". Neither is mentioned.
- Strength: steps 3 to 5 make translation concrete. The sticky-note explanation of the TLB and the note that old TLB entries stop applying after a process switch are both clear.
- Missing: a binary and hex primer with one converted address, expansions of MMU and TLB, a short account of why a page can be absent from memory, the page-size trade-off, and the effective access time formula that the tlb_hit_ratio telemetry implies.
- Questions nothing answers:
  1. What is a bit, and why does exactly 12 bits make one page?
  2. Where does a page live when it is not in a frame?
  3. Why not make every page 1 GB, so the page table is tiny?

## os.replace: Page replacement: FIFO, LRU & optimal (clarity 3)

- Undefined terms: reference string (step 5 says "on this string", and the string is not written in the text), page fault (described in step 1, not named as a term before the title), victim, reference bits, thrashing (misconception only), Belady's anomaly (telemetry name only, never explained).
- First lost, step 5: "With LRU or Optimal, adding a frame never adds faults: the pages kept with n frames are always among those kept with n + 1. Compare 3 and 4 frames on this string." Why: the reason is not given, FIFO's opposite behaviour is not stated, and "this string" is not in the text.
- Misconception "More frames always mean fewer faults under FIFO" is not answered in words. The reader must infer it from the qualifier "With LRU or Optimal".
- Misconception "Adding processes cures thrashing" is never answered, and thrashing is never defined.
- Strength: steps 2 to 4 compare FIFO, LRU and optimal clearly, with a memorable example for each.
- Missing: the reference string written out in full, a frame-by-frame trace for both 3 and 4 frames, a FIFO anomaly example, a definition of thrashing and working set, and a real-world case.
- Questions nothing answers:
  1. Can you show me a reference string where FIFO gets worse with more frames?
  2. What is thrashing, and how would I detect it on a real machine?
  3. Why do real systems use reference bits rather than exact LRU?

## os.fs_admin: File systems & server administration (clarity 4)

- Undefined terms: rwx (used in step 5 without a definition), link count (defined in step 4, used in step 2), octal permissions (not mentioned), ls -l and stat (named as tools with no example output).
- First point of loss, step 4: "the inode and its blocks are freed when it reaches 0 and no process still has the file open." Why: the second condition, a file still open in a process, is introduced here with no earlier mention of open files in this skill.
- Step 3 is simplified without saying so: "A 9,000-byte file needs three blocks, listed in order in the inode." A curious reader will ask what happens to a file with more blocks than the inode can list. No caption answers it.
- Misconception "chmod 777 is a safe fix" is never answered, and "Journaling makes data loss impossible" is never answered either. Journaling is not mentioned.
- Strength: steps 1, 2 and 3 are concrete and use real numbers. The 9,000-byte example works.
- Missing: an example ls -l line annotated field by field, an explanation of octal permissions with 644 and 777, a short note on journaling, indirect blocks for large files, and the admin context promised by the title.
- Questions nothing answers:
  1. What does 644 mean in the nine bits, and why is 777 dangerous?
  2. What happens to a file if the machine crashes in the middle of a write? Does journaling prevent it?
  3. What happens to a file that needs more blocks than its inode can list?

---

## Summary

Scores: os.process 3, os.threads 2, os.sched 3, os.sync 3, os.deadlock 3, os.memory 3, os.replace 3, os.fs_admin 4.

Five weakest:
1. os.threads (2): uses the page table before os.memory teaches it, leaves stack, heap and frame undefined, and never answers the user-level-thread misconception.
2. os.memory (3): the first of the 3s to rank, on undefined terms and unanswered misconceptions. Step 1 needs binary and hex that are never taught, MMU and TLB are unexpanded, and two misconceptions are never answered.
3. os.sync (3): two misconceptions (busy waiting, interrupts) are never answered, and the three critical-section conditions are never named.
4. os.replace (3): Belady's anomaly and thrashing are never explained, and the reference string is never written out.
5. os.process (3): fork() is never mentioned, though its misconception is listed, and registers, dispatcher and kernel are undefined.

Ties at 3, ranked below the five above: os.deadlock (Coffman conditions are named but not defined, and no mapping to the prevention switches is given) and os.sched (starvation and Gantt chart are undefined, and no worked numbers are given). The ranking among the 3s is my judgment, and the main session may want to adjust it.

Most common problem: undefined vocabulary. All 8 os skills use at least one term before it is defined, or without ever defining it, such as PID, dispatcher, stack, heap, MMU, TLB, bit, reference string, Coffman condition or starvation. The second most common problem is misconceptions that no caption answers: 10 of the 24 misconceptions in these 8 skills are never addressed in any caption (os.process 1, os.threads 1, os.sync 2, os.deadlock 1, os.memory 2, os.replace 1, os.fs_admin 2). os.sched has none left unanswered.

Cross-domain prerequisites not taught in this domain: os.process needs prog.control; os.memory needs prog.pointers; os.sync needs prog.concurrency. os.threads also depends on the page table, which os.memory teaches after it.

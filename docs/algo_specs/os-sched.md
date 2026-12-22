# os-sched: CPU scheduling specification

This spec is the contract for `site/algos/os-sched.js`. The validator reads only this file. Every rule a second implementer needs is written here.

## Shared conventions (all CPU policies, ids `sjf` to `lottery`)

- **Time.** Time is a whole number of units. It starts at 0. A switch between jobs costs 0 units. A job with arrival `a` and burst `b` needs `b` units of CPU time, and it can first run at time `a` or later.
- **Names.** Processes are named `P1`, `P2`, ... in input order. `P1` is the first entry of every input list.
- **Turnaround** = finish − arrival. **Waiting** = turnaround − burst = finish − arrival − burst.
- **Result shape** for `sjf`, `srtf`, `priority-np`, `priority-p`, `hrrn`, `round-robin`, `mlfq`, `lottery`:
  `{ "order": [names], "waiting": [numbers], "avgWaiting": number }`.
  - `order`: all names, sorted by finish time, earliest first. Finish times are all different, because one CPU runs one unit at a time.
  - `waiting`: the waiting time of each process, in input order (P1 first).
  - `avgWaiting`: sum(waiting) / n, rounded with `Math.round(x * 100) / 100`. For n = 0 it is `0`.
- **Empty input** (no processes): `order` = `[]`, `waiting` = `[]`, `avgWaiting` = `0`.
- **Ties** (every policy): when two candidates have equal rank, the earlier arrival wins. If the arrivals are also equal, the lower process number wins.
- **Idle.** When no process is ready (none has arrived, or none still needs time), the CPU is idle until the earliest arrival among unfinished processes. Idle time is not run time.
- **Inputs.** Every list input has the same length as `arrival`. An empty list is allowed only when all lists are empty.
- **Generators** used by the validator: 1 to 6 processes, arrival 0 to 12, burst 1 to 9, priority 1 to 9, tickets 1 to 9, quantum 1 to 4. Generated seeds are 1 to 9998. The lottery input itself accepts seeds 1 to 99999, so a seed outside the generated range is still valid input.

---

## sjf

Shortest job first, non-preemptive.

**Input:**
- `arrival`: list of integers, 0 to 30 each, at most 8 items.
- `burst`: list of integers, 1 to 20 each, at most 8 items.

**Result:** shape as in the shared section.

**Conventions:**
- Time `t` starts at 0.
- Repeat until all processes are done: take the ready set = unfinished processes with `arrival <= t`. If it is empty, go idle to the earliest arrival among unfinished processes and repeat.
- Otherwise choose the ready process with the smallest `burst`. Ties: earlier arrival, then lower number.
- It runs to completion: `t` increases by its burst. Its finish is the new `t`.
- It is never preempted.

**Worked example:** `arrival` = [0, 1, 2, 3], `burst` = [8, 4, 2, 1].
At t = 0 only P1 is ready, so P1 runs 0–8. At t = 8 the ready set is P2 (burst 4), P3 (2), P4 (1). P4 runs 8–9, then P3 runs 9–11, then P2 runs 11–15.
Finish: P1 8, P2 15, P3 11, P4 9. Waiting: P1 0, P2 10, P3 7, P4 5.
Result: `order` = ["P1", "P4", "P3", "P2"], `waiting` = [0, 10, 7, 5], `avgWaiting` = 5.5.

## srtf

Shortest remaining time first (preemptive shortest job first).

**Input:** `arrival`, `burst`, same bounds as `sjf`.

**Result:** shape as in the shared section.

**Conventions:**
- Time moves one unit at a time.
- At each unit `t`: the ready set = unfinished processes with `arrival <= t` and time left > 0. If it is empty, the CPU is idle for this unit.
- Otherwise the CPU runs the ready process with the least time left. Ties: earlier arrival, then lower number.
- Each unit, the CPU runs the ready process with the smallest key (time left, then arrival, then number). A new arrival takes the CPU only when its time left is strictly smaller than the running process's time left. An arrival with equal time left never takes over, because the running process arrived no later than `t − 1`, while a new arrival at `t` has arrival `t`, so the tie goes to the running process.
- Time left is the burst minus the units already run. It is measured at the start of the unit.

**Worked example:** `arrival` = [0, 1, 2, 3], `burst` = [8, 4, 2, 1].
P1 runs at t 0. At t 1, P2 arrives with 4 left and P1 has 7, so P2 runs 1–2. At t 2, P3 (2 left) runs; at t 3 P3 has 1 left, tied with P4 (1 left, arrival 3). P3 has the earlier arrival, so P3 runs 3–4. P4 runs 4–5. P2 runs 5–8. P1 runs 8–15.
Finish: P1 15, P2 8, P3 4, P4 5. Waiting: P1 7, P2 3, P3 0, P4 1.
Result: `order` = ["P3", "P4", "P2", "P1"], `waiting` = [7, 3, 0, 1], `avgWaiting` = 2.75.

## priority-np

Priority scheduling, non-preemptive. Lower priority number means more urgent (priority 1 beats priority 2).

**Input:**
- `arrival`, `burst`: as in `sjf`.
- `priority`: list of integers, 1 to 9 each, same length as `arrival`, at most 8 items.

**Result:** shape as in the shared section.

**Conventions:**
- Same loop as `sjf`, but the choice is the ready process with the lowest `priority` number. Ties: earlier arrival, then lower number.
- It runs to completion and is never preempted.

**Worked example:** `arrival` = [0, 1, 2, 3], `burst` = [8, 4, 2, 1], `priority` = [3, 1, 4, 2].
P1 runs 0–8 (it is the only ready job). At t 8 the ready set is P2 (priority 1), P3 (4), P4 (2). P2 runs 8–12. Then P4 (2) runs 12–13, then P3 runs 13–15.
Finish: P1 8, P2 12, P4 13, P3 15. Waiting: P1 0, P2 7, P3 11, P4 9.
Result: `order` = ["P1", "P2", "P4", "P3"], `waiting` = [0, 7, 11, 9], `avgWaiting` = 6.75.

## priority-p

Priority scheduling, preemptive. Lower number means more urgent.

**Input:** `arrival`, `burst`, `priority` as in `priority-np`.

**Result:** shape as in the shared section.

**Conventions:**
- Time moves one unit at a time, as in `srtf`.
- At each unit the CPU runs the ready process with the lowest priority number. Ties: earlier arrival, then lower number.
- A newly arrived process with a strictly lower number preempts the running process. A process that is preempted keeps the rest of its burst and is still ready.

**Worked example:** the default `arrival`, `burst`, `priority` above.
P1 runs at t 0 (priority 3). P2 arrives at t 1 with priority 1 and runs 1–5. P1 is still ready. P4 (priority 2) runs 5–6. P1 (priority 3) runs 6–13. P3 (priority 4) runs 13–15.
Finish: P2 5, P4 6, P1 13, P3 15. Waiting: P1 5, P2 0, P3 11, P4 2.
Result: `order` = ["P2", "P4", "P1", "P3"], `waiting` = [5, 0, 11, 2], `avgWaiting` = 4.5.

## hrrn

Highest response ratio next, non-preemptive.

**Input:** `arrival`, `burst`, as in `sjf`.

**Result:** shape as in the shared section.

**Conventions:**
- Same loop as `sjf`. At decision time `t` the response ratio of a ready process is (t − arrival + burst) / burst. The highest ratio runs next.
- Compare two ratios exactly: x beats y when (t − x.arrival + x.burst) × y.burst is greater than (t − y.arrival + y.burst) × x.burst. Do not use floating point for the choice.
- Ties (equal ratios): earlier arrival, then lower number.
- It runs to completion and is never preempted.

**Worked example:** `arrival` = [0, 1, 9], `burst` = [10, 8, 2].
P1 runs 0–10. At t 10, P2 has ratio (10 − 1 + 8) / 8 = 17/8, and P3 has (10 − 9 + 2) / 2 = 3/2. P2 wins and runs 10–18. P3 runs 18–20.
Finish: P1 10, P2 18, P3 20. Waiting: P1 0, P2 9, P3 9.
Result: `order` = ["P1", "P2", "P3"], `waiting` = [0, 9, 9], `avgWaiting` = 6.

---

## round-robin

Round robin with a fixed time quantum.

**Input:**
- `arrival`, `burst`: as in `sjf`.
- `quantum`: integer, 1 to 10.

**Result:** shape as in the shared section.

**Conventions (exact order of steps inside each time unit `t`):**
1. Every process with `arrival == t` joins the back of the ready queue. If several arrive at `t`, they join in number order.
2. If a process is running and has used `quantum` units in its current turn: if the queue is non-empty, it goes to the back of the queue (so **new arrivals from step 1 come before it**). If the queue is empty, it keeps the CPU and its used count restarts at 0.
3. If no process is running: take the front of the queue, and its used count restarts at 0. If the queue is empty, the CPU is idle for this unit.
4. Run the running process for one unit. If it has no time left, it finishes at `t + 1` and is not queued again.

Switches cost 0 units. A process that finishes early gives up the CPU.

**Worked example:** `arrival` = [0, 1, 2, 3], `burst` = [8, 4, 2, 1], `quantum` = 2.
Queue at each step (front first): P1 runs 0–2 (P2 joins at 1). At t 2, P3 joins, then P1 (used 2) goes to the back: queue P2, P3, P1. P2 runs 2–4. At t 3, P4 joins. At t 4, P2 goes to the back. P3 runs 4–6 and finishes. P1 runs 6–8. P4 runs 8–9 and finishes. P2 runs 9–11 and finishes. P1 runs 11–13. At t 13 it has used its quantum, but the queue is empty, so it keeps the CPU and runs 13–15 and finishes.
Finish: P1 15, P2 11, P3 6, P4 9. Waiting: P1 7, P2 6, P3 2, P4 5.
Result: `order` = ["P3", "P4", "P2", "P1"], `waiting` = [7, 6, 2, 5], `avgWaiting` = 5.

---

## mlfq

Multilevel feedback queue, three levels. This spec fixes all the parameters.

**Input:** `arrival`, `burst`: as in `sjf`.

**Fixed parameters:**
- Level 0 is the top. Level 2 is the bottom.
- Quantum (and allotment) per level: level 0 = 2, level 1 = 4, level 2 = 8.
- Boost: at every time `t` that is a multiple of 20 with `t > 0`.

**Job state:** `level` (starts at 0), `spent` (units used at the current level, starts at 0), `slice` (units used in the current dispatch, set to 0 when the job is dispatched).

**Result:** shape as in the shared section.

**Conventions (exact order of steps inside each time unit `t`):**
1. Every process with `arrival == t` joins the back of queue 0, in number order.
2. Boost: if `t > 0` and `t mod 20 == 0`, the new queue 0 is every unfinished process with `arrival <= t`, in number order. Queues 1 and 2 become empty. Each of these processes gets `level = 0` and `spent = 0`. The running process (if any) is no longer running; it is already in the new queue 0.
3. Preemption: if a process is running and some queue with a smaller level index is non-empty, the running process goes to the back of its own level's queue. It keeps its `level` and `spent`. It is no longer running.
4. Dispatch: if no process is running, take the front process of the **highest non-empty queue**, meaning the lowest-numbered non-empty level (level 0 is checked first). Set `slice = 0`. If every queue is empty, the CPU is idle for this unit.
5. Run the running process for one unit: `left` decreases by 1, `spent` and `slice` increase by 1, and `t` increases by 1. Then:
   - If `left` is 0, the process finishes at `t`.
   - Else if its level is below 2 and `spent == quantum[level]`: it drops to `level + 1`, `spent` resets to 0, and it goes to the back of that queue.
   - Else if its level is 2 and `slice == 8`: it goes to the back of queue 2 (round robin at the bottom).
   - Otherwise it keeps the CPU.

A process at level 0 or 1 is always moved down by the `spent` rule before the `slice` rule could apply. Boost clears `spent`, so a job that was moved to the top starts a fresh allotment.

**Worked example:** `arrival` = [0, 3], `burst` = [10, 2].
- t 0: P1 runs at level 0 for 0–2 and uses its 2 units, so it drops to level 1.
- t 2: P1 runs at level 1 for 2–3, with `spent` = 1.
- t 3: P2 arrives at level 0. Level 0 is above level 1, so P1 is preempted and goes to the back of level 1. P2 runs 3–5 and finishes.
- t 5: P1 runs at level 1 with `spent` = 1. It runs the units 5–6, 6–7 and 7–8, so `spent` reaches 4 at t 8 and it drops to level 2 at t 8. It runs 8–12 and finishes.
Finish: P1 12, P2 5. Waiting: P1 2, P2 0.
Result: `order` = ["P2", "P1"], `waiting` = [2, 0], `avgWaiting` = 1.

---

## lottery

Lottery scheduling with a seeded pseudo-random generator.

**Input:**
- `arrival`, `burst`: as in `sjf`.
- `tickets`: list of integers, 1 to 20 each, same length as `arrival`, at most 8 items.
- `quantum`: integer, 1 to 10.
- `seed`: integer, 1 to 99999.

**Result:** shape as in the shared section.

**Generator (exact):** the state starts at `seed`. Each draw sets `state = (16807 × state) mod 2147483647` (the state is the new value), then the ticket is `state mod total`, where `total` is the number of tickets held by the ready processes.

**Conventions:**
- A decision happens when the CPU is free and at least one process is ready: at time 0 for the first slice, and again at each slice end (even when the same process wins again). A process that finishes also causes a decision.
- A decision draws once (even when only one process is ready). Ready processes are those with `arrival <= t` and time left > 0, listed in number order. Each owns a block of consecutive tickets in that order: P1 first, then P2, and so on. The winner is the process whose block contains `ticket`, where `ticket` ranges over 0 to `total − 1`.
- The winner runs `min(quantum, time left)` units. Its finish is the new `t` if its time left is now 0.
- When no process is ready, the CPU is idle until the earliest arrival among unfinished processes. No draw is made while idle.

**Worked example:** `arrival` = [0, 0], `burst` = [2, 2], `tickets` = [3, 1], `quantum` = 2, `seed` = 1.
- Draw 1: state = 16807. Total = 4 tickets. ticket = 16807 mod 4 = 3. P1 owns tickets 0–2 and P2 owns ticket 3, so P2 wins and runs 0–2 and finishes at 2.
- Draw 2 (t 2): only P1 is ready. state = 282475249, total = 3 (P1's tickets), ticket = 282475249 mod 3 = 1, so P1 wins and runs 2–4.
Finish: P2 2, P1 4. Waiting: P1 2, P2 0.
Result: `order` = ["P2", "P1"], `waiting` = [2, 0], `avgWaiting` = 1.

---

## edf

Earliest deadline first, preemptive, for periodic tasks.

**Task model.** Input `burst` and `period` are parallel lists. Task `i` (numbered from 1) has execution time `C_i` = `burst[i]` and period `T_i` = `period[i]`. Its relative deadline is its period.
- Every task releases its first job at time 0.
- Job `k` (k = 1, 2, ...) of task `i` is named `P<i>.<k>`. It is released at `(k − 1) × T_i`, is due at `k × T_i`, and needs `C_i` units.
- Jobs are generated only while their release is less than the hyperperiod `L`, the LCM of all periods.
- The simulation runs `t` from 0 to `L − 1`. The run is one hyperperiod.

**Input:**
- `burst`: list of integers, 1 to 12 each, at most 3 items.
- `period`: list of integers, 2 to 12 each, same length as `burst`, at most 3 items.

**Result:** `{ "hyperperiod": L, "missed": [names] }`.
- `hyperperiod`: `L`, the LCM of the periods. For no tasks it is `0`.
- `missed`: names of jobs that finish after their deadline, or are still unfinished at time `L`. Sorted by deadline, then by task number.

**Conventions (each unit `t`):**
1. A job that is still unfinished at `t == its deadline` has missed. It keeps running until it finishes or the run ends (it is not dropped).
2. The ready set = released jobs (release ≤ t) with time left > 0. If it is empty, the CPU is idle for this unit.
3. Otherwise run the ready job with the earliest absolute deadline. Ties: lower task number. A job of one task always has a different deadline from its other jobs, so the choice is unique.
4. The running job keeps the CPU until a ready job with an earlier deadline (or equal deadline and lower task number) arrives. Preemption is automatic.
5. Run one unit. A job whose time left reaches 0 finishes at `t + 1`.

Under EDF on one CPU with these tasks, every deadline is met whenever total utilisation is at most 1 (utilisation = sum of C_i / T_i).

**Worked example:** `burst` = [2, 2], `period` = [3, 3]. `L` = 3.
- t 0: P1.1 (deadline 3) and P2.1 (deadline 3) are ready. The tie goes to task 1. P1.1 runs 0–2 and finishes at 2, on time.
- t 2: P2.1 runs and has 1 unit left. The run ends at 3, so P2.1 is unfinished at its deadline 3.
Result: `{ "hyperperiod": 3, "missed": ["P2.1"] }`.

**Second example (no miss):** `burst` = [2, 3], `period` = [4, 6], `L` = 12. EDF meets every deadline, and the result is `{ "hyperperiod": 12, "missed": [] }`.

---

## rate-monotonic

Rate-monotonic scheduling, preemptive and fixed priority, for periodic tasks.

**Task model and input:** identical to `edf`.

**Result:** `{ "hyperperiod": L, "missed": [names] }`, identical in shape and meaning to `edf`.

**Conventions:**
- Priorities are fixed. The task with the shorter period has higher priority. Ties in period go to the lower task number.
- The run loop is the same as `edf` (steps 1, 2, 4, 5). Step 3 chooses the ready job with the smallest key: (period, task number, job number `k`). Jobs of the same task are FIFO by job number.
- Preemption is automatic. Late jobs keep running as in `edf`.
- The lab's intro note also shows the utilisation U and the Liu and Layland bound n(2^(1/n) − 1). The bound is display only. It does not change the result.

**Worked example:** `burst` = [2, 3], `period` = [4, 6], `L` = 12.
- t 0: P1.1 (period 4) runs 0–2. P2.1 (period 6) runs 2–4 and has 1 unit left.
- t 4: P1.2 is released with period 4, which beats P2.1, so P1.2 runs 4–6.
- t 6: P2.1 (deadline 6) and P2.2 (released at 6) are ready. P2.1 runs 6–7, so it finishes at 7, which is late.
- P2.2 runs 7–8. At t 8, P1.3 is released with period 4, so it preempts P2.2 and runs 8–10. P2.2 then runs 10–12 and finishes at 12.
Result: `{ "hyperperiod": 12, "missed": ["P2.1"] }`.

**Contrast:** the same tasks under `edf` give `{ "hyperperiod": 12, "missed": [] }`.

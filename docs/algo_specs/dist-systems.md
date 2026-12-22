# Algorithm Lab spec: dist-systems group

This file is the contract for `site/algos/dist-systems.js`. A second implementer must be able to produce the same result from this text alone. Each section gives the input, the result, the conventions and one worked example.

## Shared rules

### Text and names
- A **token** is a maximal run of non-space characters. A **text** input is split into tokens on whitespace. An empty or all-space text has zero tokens.
- A **name** is one or more ASCII letters or digits (`A`, `k1`, `user42`). Names are case-sensitive.
- Wherever a section says "alphabetically" or "sorted", names are compared by ASCII code, so uppercase letters come before lowercase (`B` sorts before `a`).
- A **whole number** is an optional `-` followed by digits. Inputs of type `int` are whole numbers inside the bounds given.
- Results are JSON. `null` means "no answer". Lists keep the order stated in each section. Object keys are names.
- Any malformed token, duplicate that the section forbids, or out-of-range value makes the whole result `null`.

### hash32(s)
Used by several sections. Input: a string of ASCII characters.
1. FNV-1a 32 bits: `h = 2166136261`; for each character `c` in order: `h = h XOR code(c)`; `h = (h × 16777619) mod 2^32`.
2. Finaliser (murmur3 fmix32): `h = h XOR (h >> 16)`; `h = (h × 0x85ebca6b) mod 2^32`; `h = h XOR (h >> 13)`; `h = (h × 0xc2b2ae35) mod 2^32`; `h = h XOR (h >> 16)`.
3. The result is an unsigned integer in [0, 2^32).
Check values: hash32("a") = 444641715, hash32("k") = 2144823071.

### Rounding
Round a decimal result to 2 places as `floor(x × 100 + 0.5) / 100` (half up). Only the `estimate` in HyperLogLog and the rounding in sections that say so use it.

### Logical-clock event language (sections 1 and 2)
Tokens, separated by spaces, with processes named by the letters A, B, C, D:
- `A` : a local step on process A.
- `A>B` : process A sends a message to process B (A and B must differ).
- `A<` : process A receives the oldest message waiting in its inbox (FIFO).
Any other token makes the result `null`, and so does a letter outside A to D (for example `E`). A receive with an empty inbox makes the result `null`.
The **processes** of a run are the letters A to D that appear anywhere (as the actor, sender or receiver), sorted alphabetically. A send that has no later receive is allowed; its message is never read.

---

## lamport-clock

**Input:**
- `events`: text in the logical-clock event language. Up to 40 characters.

**Result:** `{ "stamps": [...], "final": {...} }`
- `stamps`: one integer per token, in token order: the clock of the acting process just after the event.
- `final`: for each process, its clock after the last token (0 if it had no events).

**Conventions:**
- Every clock starts at 0.
- Local step: clock = clock + 1.
- Send `A>B`: clock of A = clock + 1; the stamp is that new value; the message (carrying the stamp) joins the end of B's inbox.
- Receive `A<`: let m be the stamp of the oldest message in A's inbox (removed from the inbox). clock of A = max(clock of A, m) + 1. The stamp is that value.
- Empty input: `{ "stamps": [], "final": {} }`.

**Worked example:** `events` = `A A>B B<`.
- A: clock 1, stamp 1. A>B: clock 2, stamp 2, message 2 waits for B. B<: B = max(0, 2) + 1 = 3, stamp 3.
- Result: `{ "stamps": [1, 2, 3], "final": { "A": 2, "B": 3 } }`.

---

## vector-clock

**Input:**
- `events`: text in the logical-clock event language. Up to 40 characters.

**Result:** `{ "vectors": [...], "final": {...}, "concurrent": [...] }`
- `vectors`: one vector per token, in token order: the vector of the acting process just after the event.
- `final`: for each process, its vector after the last token.
- `concurrent`: list of pairs `[i, j]` with `i < j`, 0-based token indices, where neither vector is less than or equal to the other, in ascending order of `i`, then `j`.

**Conventions:**
- Vector index order: the processes of the run, sorted alphabetically. Every vector has one entry per process. All start at 0.
- Local step: own entry += 1.
- Send `A>B`: own entry += 1; the message carries a copy of A's vector; it joins B's inbox.
- Receive: take the entry-wise maximum of A's vector and the oldest message; then own entry += 1. Stamp = copy of the vector.
- `u <= v` means every entry of u is at most the matching entry of v. Two vectors are concurrent when `u <= v` is false and `v <= u` is false.
- Empty input: `{ "vectors": [], "final": {}, "concurrent": [] }`.

**Worked example:** `events` = `A B`.
- Processes A, B. A: [1, 0]. B: [0, 1].
- Pair (0, 1): [1, 0] and [0, 1] are incomparable, so it is concurrent.
- Result: `{ "vectors": [[1, 0], [0, 1]], "final": { "A": [1, 0], "B": [0, 1] }, "concurrent": [[0, 1]] }`.

---

## raft-election

**Input:**
- `servers`: whole number 2 to 5. Servers are named S1 to Sn.
- `script`: text, up to 60 characters. Each token is either `Sk` (server k times out and starts an election that reaches every other server) or `Sk~Sa,Sb,...` (the same, but the listed servers cannot be reached during that election). Names must be between S1 and Sn, and a server cannot list itself. The list after `~` must hold at least one name: an empty list (`S1~`), a trailing comma (`S1~S2,`) or a self-listing (`S1~S1`) makes the result `null`. A name repeated in the list is allowed and changes nothing.

**Result:** `{ "leader": "Sk" or null, "terms": {...}, "voted": {...}, "elections": [...] }`
- `leader`: the leader with the highest term among servers whose role is leader, or null if none.
- `terms`: for each server, its term after the script.
- `voted`: for each server, the server it voted for in its current term (its own name if it is a candidate), or null.
- `elections`: one object per token in order: `{ "candidate": "Sk", "term": t, "votes": v, "won": bool }`, where `votes` counts the candidate's own vote and each grant.

**Conventions:**
- Majority = floor(n / 2) + 1. Roles: follower, candidate, leader. All servers start as followers in term 0 with no vote.
- For a token for server c: term of c = term of c + 1; role of c = candidate; c votes for itself; votes = 1.
- Then for each other server i in index order (S1 first), skipping unreachable ones:
  1. If the candidate's term > term of i: term of i = candidate's term; role of i = follower; vote of i = none.
  2. If the candidate's term < term of i: refuse.
  3. Otherwise, if i has no vote or its vote is c: grant (vote of i = c; votes += 1). Else refuse.
- After the loop: if votes ≥ majority, role of c = leader and `won` is true; otherwise role of c stays candidate and `won` is false.
- A server that cannot be reached keeps its role. So an old leader that is unreached stays `leader` in its old term until it hears a newer term; `leader` is then the leader with the highest term. Two leaders cannot share a term, so that choice is never a tie.
- Lab simplifications: no logs, no random timers, and a candidate's term is not changed by replies.
- Empty script: leader null, every term 0, every vote null, elections `[]`.

**Worked example:** `servers` = 3, `script` = `S1~S3 S2`.
- S1: term 1, votes self. S2 (reachable, term 0 < 1): adopts term 1, grants. S3 unreachable. votes 2 ≥ 2: S1 leader for term 1.
- S2: term 2. S1 (term 1 < 2): follower, grants. S3 (term 0 < 2): adopts term 2, grants. votes 3: S2 leader for term 2.
- Result: `{ "leader": "S2", "terms": { "S1": 2, "S2": 2, "S3": 2 }, "voted": { "S1": "S2", "S2": "S2", "S3": "S2" }, "elections": [ {"candidate":"S1","term":1,"votes":2,"won":true}, {"candidate":"S2","term":2,"votes":3,"won":true} ] }`.

---

## raft-log-replication

**Input:**
- `ops`: text, up to 60 characters. Tokens: `+` (the leader appends a new entry), `S2` or `S3` (the leader copies to that follower). Any other token makes the result `null`.

**Result:** `{ "commit": n, "logs": { "S1": [...], "S2": [...], "S3": [...] } }`
- `commit`: the commit index, an entry number (0 if none).
- `logs`: each server's log as a list of entry numbers, in order. Entry numbers are 1, 2, 3, ... in the order the leader appended them.

**Conventions:**
- The leader is S1. Match index of S1 = its log length. Match index of S2 and S3 starts at 0.
- `+`: append entry (length + 1) to the leader log; match of S1 = its length.
- `Sk`: if the follower's log is shorter than the leader's, the follower's log becomes a copy of the leader's log. Its match index becomes the leader's log length (in every case).
- After every `Sk` token: sort the three match indices in descending order; the second value is the candidate commit. If it is greater than the commit index, the commit index becomes that value. Otherwise it stays.
- Single term, no failures (lab simplification). Full Raft also commits only entries of the current term; with one term that rule never applies here.

**Worked example:** `ops` = `+ S2`.
- `+`: S1 log [1], match S1 = 1.
- `S2`: S2 log [1], match S2 = 1. Sorted matches [1, 1, 0]; second value 1 > 0, so commit = 1.
- Result: `{ "commit": 1, "logs": { "S1": [1], "S2": [1], "S3": [] } }`.

---

## gossip-spread

**Input:**
- `edges`: list of `[u, v, w]` from text like `A-B, B-C`. Write each edge as `U-V`, optionally with a weight after a space (`A-B 4`), and separate edges with commas. Weights are read but ignored. Up to 20 edges. A malformed edge (such as `A-B-C`) is refused by the input box with a message and gives no result. A repeated edge is allowed; each neighbour is listed once.
- `start`: a node name (text, up to 8 characters).
- `fanout`: whole number 1 to 3.

**Result:** `{ "rounds": R, "informed_round": {...}, "unreached": [...] }`
- `rounds`: the number of rounds run.
- `informed_round`: for every node reached from `start` (including `start`), the round in which it learned the rumour. `start` has round 0.
- `unreached`: names of nodes that cannot be reached from `start`, sorted alphabetically.

**Conventions:**
- Nodes: every name in the edges, sorted alphabetically. Undirected. Each node's neighbour list is its distinct neighbours sorted alphabetically; a self-loop `A-A` makes A its own neighbour (listed once).
- If `start` is not a node of the edges, the result is `null`.
- Pointer: each node starts with pointer 0.
- Round r = 1, 2, ...: senders = nodes that knew the rumour before round r (round number < r), sorted alphabetically. Each sender u with `deg` neighbours contacts `k = min(fanout, deg)` neighbours: the neighbours at indices `(pointer + j) mod deg` for `j = 0 .. k-1`, in that order. A neighbour that does not yet know the rumour learns it in round r (informed_round = r). Otherwise nothing changes. Then pointer of u = (pointer + k) mod deg.
- Repeat rounds until every reached node knows the rumour. `rounds` = the last round run (0 when only `start` is reached).

**Worked example:** `edges` = `A-B, B-C`, `start` = `A`, `fanout` = 1.
- Round 1: senders [A]. A's neighbours [B]; contacts B: B learns in round 1. A's pointer becomes 0.
- Round 2: senders [A, B]. A contacts B (already knows). B's neighbours [A, C], pointer 0: contacts A (already knows); pointer becomes 1.
- Round 3: senders [A, B]. B's pointer 1: contacts C: C learns in round 3.
- Result: `{ "rounds": 3, "informed_round": { "A": 0, "B": 1, "C": 3 }, "unreached": [] }`.

---

## heartbeat-failure-detector

**Input:**
- `interval`: whole number 1 to 5. Heartbeat period in ticks.
- `timeout`: whole number 1 to 20.
- `crash`: text, up to 30 characters. Tokens `X@t` with X one of A, B, C and t a whole number ≥ 0. A node may appear once. Blank for none.
- `ticks`: whole number 0 to 40. The last tick simulated.

**Result:** `{ "first_suspect": {...}, "final": {...} }`
- `first_suspect`: for each node that was ever suspected, the first tick at which it was suspected. Nodes never suspected are absent.
- `final`: for each of A, B, C, `"trusted"` or `"suspected"` at tick `ticks`.

**Conventions:**
- Ticks t = 0 .. ticks, in order.
- A node X sends a heartbeat at tick t when `t mod interval = 0` and (X has no crash time or `t < crash time`). Delivery is instant.
- At each tick: first, every node that sends at this tick sets last-heard = t. Then, for each node: suspected if `t - last-heard > timeout`, otherwise trusted.
- Last-heard starts at 0 for every node.
- Invalid crash token, or a node named twice, makes the result `null`.

**Worked example:** `interval` = 1, `timeout` = 2, `crash` = `B@3`, `ticks` = 8.
- B sends at ticks 0, 1, 2 only, so its last-heard is 2 after tick 2. Tick 3: 3 - 2 = 1. Tick 4: 2 (not above 2). Tick 5: 3 > 2, so suspected at tick 5.
- A and C send every tick and stay trusted.
- Result: `{ "first_suspect": { "B": 5 }, "final": { "A": "trusted", "B": "suspected", "C": "trusted" } }`.

---

## time-ordered-id

**Input:**
- `requests`: text, up to 60 characters. Each token is `t:m`: t a whole number 0 to 9999 (milliseconds), m a machine number 0 to 3.

**Result:** `{ "ids": [...] }`: one ID per request, in request order.

**Conventions:**
- ID = t × 16 + m × 4 + sequence (time in the high part, then machine in 2 bits, then sequence in 2 bits).
- Each machine m starts with last-time = -1 and sequence = 0.
- For request (t, m):
  - If t < last-time of m: the result is `null` (the clock went backward).
  - If t > last-time of m: sequence = 0; last-time = t; time used = t.
  - If t = last-time of m and sequence + 1 ≤ 3: sequence += 1; time used = t.
  - If t = last-time of m and sequence is 3: time used = last-time + 1; sequence = 0; last-time = time used (this is the wait for the next millisecond).
- ID = time used × 16 + m × 4 + sequence.
- Empty requests: `{ "ids": [] }`.

**Worked example:** `requests` = `5:0 5:1 5:0`.
- 5:0: last-time of machine 0 becomes 5, sequence 0, ID = 80.
- 5:1: machine 1 is new, sequence 0, ID = 5 × 16 + 1 × 4 = 84.
- 5:0: same millisecond on machine 0, sequence 1, ID = 81.
- Result: `{ "ids": [80, 84, 81] }`.

---

## rendezvous-hashing

**Input:**
- `nodes`: text of names, up to 40 characters. Must be unique and at least one.
- `keys`: text of names, up to 80 characters. Must be unique. May be empty.
- `remove`: text, up to 4 characters. Blank for none, or exactly one node name from `nodes`. Removal needs at least two nodes: if `remove` names the only node, the result is `null`. A name not in `nodes` is also `null`.

**Result:** `{ "owners": {key: node}, "after": {key: node} or null, "moved": [keys] }`
- `owners`: the owner of each key using all nodes.
- `after`: the owner of each key after removing the node in `remove`, or null when `remove` is blank.
- `moved`: keys whose owner changed, in the order of `keys`.

**Conventions:**
- Score of node n for key k = hash32(n + "|" + k).
- Owner = the node with the highest score. Ties go to the alphabetically smaller node name.
- After removal, the same rule is applied to the remaining nodes.
- Invalid names, duplicate names or keys, or an invalid `remove` make the result `null`.

**Worked example:** `nodes` = `A B`, `keys` = `k1 k2 k3`, `remove` = blank. Scores for k1: hash32("A|k1") = 2127439260 (A), hash32("B|k1") = 98297991 (B), so k1 goes to A. k2 goes to B and k3 goes to B.
- Result: `{ "owners": { "k1": "A", "k2": "B", "k3": "B" }, "after": null, "moved": [] }`.

---

## consistent-hash-vnodes

**Input:**
- `nodes`: text of names, up to 40 characters. Must be unique and at least one.
- `vnodes`: whole number 1 to 4. Virtual points per node.
- `keys`: text of names, up to 80 characters. Must be unique. May be empty.
- `remove`: text, up to 4 characters. Blank for none, or exactly one node name from `nodes` (needs at least two nodes; if `remove` names the only node, the result is `null`, and a name not in `nodes` is also `null`).

**Result:** `{ "owners": {key: node}, "after": {key: node} or null, "moved": [keys] }`, as in rendezvous-hashing.

**Conventions:**
- Points: for each node in the order listed and each index i = 0 .. vnodes-1: position = hash32(node + "#" + i).
- Sort points by position, then by node name, then by label (`node#i`).
- Key position = hash32(key). Owner = the node of the first point whose position is ≥ the key position, in sorted order. If there is none, the owner is the node of the first point (wrap around).
- After removal, the ring is rebuilt from the remaining nodes only (same vnodes), and owners are recomputed.
- Invalid names, duplicate names or keys, or an invalid `remove` make the result `null`.

**Worked example:** `nodes` = `A B`, `vnodes` = 1, `keys` = `k1 k3`, `remove` = blank.
- Positions: hash32("A#0") = 2353899868, hash32("B#0") = 1276126386. Sorted: B (1276126386), then A (2353899868).
- k1: hash32("k1") = 3726440946. No point at or after it, so it wraps to B.
- k3: hash32("k3") = 1465967509. The first point at or after it is A (2353899868).
- Result: `{ "owners": { "k1": "B", "k3": "A" }, "after": null, "moved": [] }`.

---

## sliding-window-limiter

**Input:**
- `method`: choice `log` (sliding window log) or `counter` (sliding window counter).
- `limit`: whole number 1 to 5.
- `window`: whole number 1 to 20.
- `times`: list of whole numbers 0 to 60, at most 12, **non-decreasing**. May be empty.

**Result:** a list of booleans, one per request in order: `true` = accepted, `false` = rejected. Or `null` if `times` goes backward.

**Conventions:**
- Log method: keep the list of accepted times. For a request at time t, count the kept times x with `t - x < window`. Accept if the count is less than `limit`; an accepted time is added to the kept list. A rejected request is not kept.
- Counter method: keep `prev`, `cur` and `curW`, starting at 0, 0 and -1. For a request at time t: w = floor(t / window), r = t - w × window. If w ≠ curW: prev = cur when w = curW + 1, otherwise prev = 0; cur = 0; curW = w. Compute total = cur × window + prev × (window - r). Accept if total < limit × window. If accepted, cur += 1.
- The integer form avoids rounding: it is the same as comparing `cur + prev × (1 - r/window)` with `limit`.
- Empty `times`: `[]`.

**Worked example:** `method` = `log`, `limit` = 2, `window` = 10, `times` = `[0, 1, 2]`.
- t=0: kept [], count 0 < 2, accept, kept [0].
- t=1: count 1 < 2, accept, kept [0, 1].
- t=2: count 2, not below 2, reject.
- Result: `[true, true, false]`.

---

## fixed-window-limiter

**Input:**
- `limit`: whole number 1 to 5.
- `window`: whole number 1 to 20.
- `times`: list of whole numbers 0 to 60, at most 12, **non-decreasing**. May be empty.

**Result:** `{ "allowed": [booleans], "max_burst": n }` or `null` if `times` goes backward.
- `allowed`: one boolean per request, in order.
- `max_burst`: the largest count of accepted requests inside a span [s, s + window) where s is the time of an accepted request. 0 when nothing is accepted.

**Conventions:**
- Window index w = floor(t / window). A window's counter starts at 0 when the first request of that window arrives.
- Accept if the counter is below `limit`, then add one; otherwise reject.
- For max_burst: for each accepted request i with time s, count the accepted requests j (anywhere in the list) with `s ≤ time_j < s + window`. max_burst is the largest such count.

**Worked example:** `limit` = 3, `window` = 10, `times` = `[8, 9, 10, 11, 12, 13]`.
- Window 0: 8 (count 0, accept), 9 (count 1, accept). Window 1 starts at 10: 10 accept, 11 accept, 12 accept (count 2 before it), 13 (count 3, reject).
- For s = 8, the span [8, 18) holds accepted times 8, 9, 10, 11, 12: 5.
- Result: `{ "allowed": [true, true, true, true, true, false], "max_burst": 5 }`.

---

## circuit-breaker

**Input:**
- `threshold`: whole number 1 to 5. Consecutive failures that open the breaker.
- `cooldown`: whole number 1 to 10. Time that must pass after opening.
- `calls`: text, up to 90 characters. Tokens `t:ok` or `t:fail` with t a whole number ≥ 0. Times must be non-decreasing. A call with a `t` the breaker rejects still has its time used for the cooldown check.

**Result:** `{ "outcomes": [...], "final": "closed" or "open" }`
- `outcomes`: one entry per call: `"ok"`, `"fail"` (the call went to the service) or `"rejected"` (the breaker refused it).
- `final`: the state after the last call.

**Conventions:**
- Start: state closed, failure count 0, opened-at none.
- For each call at time t:
  - If the state is open and `t - opened-at >= cooldown`, the state becomes half-open. This call is the trial.
  - If the state is open: outcome `rejected`; the state does not change.
  - Otherwise the call goes to the service and its outcome is its token (`ok` or `fail`):
    - `ok`: state = closed; failure count = 0. (A successful trial closes the breaker.)
    - `fail` in half-open: state = open; opened-at = t.
    - `fail` when closed: failure count += 1; if it reaches `threshold`, state = open and opened-at = t.
- Half-open never survives a call, so `final` is always closed or open.
- Malformed token, or a time that goes backward: `null`. A negative time is malformed.
- Empty `calls`: `outcomes` is `[]` and `final` is `closed`.

**Worked example:** `threshold` = 2, `cooldown` = 3, `calls` = `1:fail 2:fail 6:fail 7:ok`.
- 1:fail: count 1, closed. 2:fail: count 2, reaches threshold, open at 2.
- 6:fail: 6 - 2 = 4 ≥ 3, half-open, trial fails, open at 6.
- 7:ok: 7 - 6 = 1 < 3, still open, rejected.
- Result: `{ "outcomes": ["fail", "fail", "fail", "rejected"], "final": "open" }`.

---

## least-connections-lb

**Input:**
- `servers`: whole number 2 to 5.
- `mode`: choice `least` (least connections) or `two` (power of two choices).
- `events`: text, up to 40 characters. Tokens `+` (a new connection arrives) or `-` (the oldest open connection finishes). Any other token makes the result `null`.

**Result:** `{ "assigned": [...], "loads": [...] }`
- `assigned`: for each `+` in order, the chosen server number (1-based).
- `loads`: open connections per server (index 0 is server 1) after all events.

**Conventions:**
- Open connections are kept in a first-in first-out list. `-` removes the oldest one from the list and reduces its server's load by 1. With no open connections, `-` does nothing.
- Least connections: choose the server with the smallest load; ties go to the lower index.
- Pseudo-random sequence (used only by `two`): state s starts at 1 at the beginning of the run. Each draw: s = (s × 1103515245 + 12345) mod 2^31; the draw value is `floor(s / 65536)`.
- Power of two choices, for each `+`: draw v1; a = v1 mod servers. Draw v2; x = v2 mod (servers - 1); b = x if x < a, otherwise b = x + 1. Choose the less loaded of a and b; if equal, choose min(a, b).
- Each `+` in `two` mode uses exactly two draws, in the order given. `least` uses no draws.

**Worked example:** `servers` = 3, `mode` = `two`, `events` = `+ +`.
- First `+`: draw 1 = 16838, a = 16838 mod 3 = 2. Draw 2 = 5758, x = 5758 mod 2 = 0, which is below a, so b = 0. Loads are equal (0, 0), so choose min(2, 0) = 0, server 1.
- Second `+`: draw 3 gives a = 0, draw 4 gives b = 2. Load of server 1 is 1, server 3 is 0, so choose server 3.
- Result: `{ "assigned": [1, 3], "loads": [1, 0, 1] }`.

---

## lsm-compaction

**Input:**
- `memtable`: whole number 2 to 4. The memory table holds this many distinct keys before a flush.
- `trigger`: whole number 2 to 4. Number of tables that causes a compaction.
- `ops`: text, up to 60 characters. Tokens: `K=V` (put: K one letter A to H, V one digit 0 to 9), `K-` (delete), `?K` (read). K is a letter A to H for all three kinds, so `?Z` makes the result `null`. Any other token makes the result `null`.

**Result:** `{ "memtable": [[k, v], ...], "tables": [ [[k, v], ...], ... ], "reads": [...], "events": [...] }`
- `memtable`: the memory table at the end, as sorted `[key, value]` pairs. A delete is stored as the value `-`.
- `tables`: the tables on disk, newest first. Each is a list of sorted `[key, value]` pairs (a delete is `-`).
- `reads`: one answer per read, in order: the value as a string, or null.
- `events`: `"flush"` and `"compact"` in the order they happened.

**Conventions:**
- A put or delete stores the value in the memtable (overwrites keep the same entry count). Delete stores `-`.
- After each put or delete: if the memtable holds `memtable` keys, flush it. A flush writes its entries sorted by key as a new table placed first (newest), and empties the memtable. Event `flush`.
- After a flush: if the number of tables is at least `trigger`, compact. Compaction goes through all tables from newest to oldest; for each key, the first (newest) entry wins, and it is kept only if its value is not `-`. The kept entries are sorted by key and form one table. If nothing is kept, there are no tables. Event `compact`.
- A read: if the key is in the memtable, the answer is its value (null when the value is `-`). Otherwise the tables are searched newest first; the first table that has the key gives the answer (null when `-`). If no table has it, the answer is null.

**Worked example:** `memtable` = 2, `trigger` = 2, `ops` = `A=1 B=2 A- C=3 ?A`.
- A=1: memtable {A:1}. B=2: two keys, flush: tables [[A1, B2]], event flush.
- A-: memtable {A:-}. C=3: two keys, flush: tables [[A-, C3], [A1, B2]], event flush. Two tables, so compact: A keeps `-` (newest), so it is dropped; B2 and C3 are kept. The single table is [B2, C3], sorted, event compact.
- ?A: memtable empty, the one table has no A: null.
- Result: `{ "memtable": [], "tables": [[["B","2"],["C","3"]]], "reads": [null], "events": ["flush", "flush", "compact"] }`.

---

## write-ahead-log

**Input:**
- `ops`: text, up to 60 characters. Tokens: `K=V` (put, K one letter A to E, V one digit), `K-` (delete), `K=V~` (a write interrupted by a power cut: a torn record is appended and the store goes down), `?K` (read), `!` (crash: memory is lost, the log stays), `R` (recover). Any other token makes the result `null`. Keys are letters A to E for all three key-bearing tokens.

**Result:** `{ "memory": [[k, v], ...], "records": n, "discarded": n, "reads": [...] }` or `null`.
- `memory`: the rebuilt key-value state at the end, as sorted pairs.
- `records`: the number of complete records in the log at the end.
- `discarded`: the total number of torn records dropped by all recoveries.
- `reads`: one answer per read, the value as a string or null.

**Conventions:**
- Store starts up, with an empty memory and an empty log.
- `K=V` or `K-` while up: append a complete record to the log, then apply it to memory. Acknowledged.
- `K=V~`: append a torn record to the log. Memory is not changed. The store goes down.
- `!`: the store goes down and memory is emptied. The log is unchanged.
- `R`: every torn record is removed from the log (added to `discarded`); then memory is emptied and the complete records are replayed in order (a put sets the value; a delete removes the key). The store goes up.
- While down, a put, delete, torn write (`K=V~`) or read makes the result `null`.
- `!` while already down does nothing. `R` while up replays the complete log again, which leaves memory unchanged.
- If the store is still down at the end, the result is `null`.

**Worked example:** `ops` = `A=1 B=2~ R ?B`.
- A=1: log [A=1], memory {A:1}. B=2~: log gets a torn B=2, the store goes down.
- R: the torn record is dropped (discarded = 1); replay gives memory {A:1}; the store is up.
- ?B: null.
- Result: `{ "memory": [["A", "1"]], "records": 1, "discarded": 1, "reads": [null] }`.

---

## hinted-handoff

**Input:**
- `nodes`: text of names in ring order, up to 40 characters. Unique, at least one, at most 8.
- `n`: whole number 1 to 3, owners per key. Must be at most the number of nodes.
- `w`: whole number 1 to 3, acknowledgements needed. Must be at most `n`.
- `mode`: choice `strict` (owners only) or `sloppy` (hinted handoff to stand-ins).
- `down`: text of node names that are down during the writes (may be empty). Each must be in `nodes`. A name listed twice makes the result `null`.
- `recover`: text of node names that are up again before handoff (may be empty). Each must be in `nodes`. A name listed twice makes the result `null`.
- `writes`: text of `K=V` pairs, up to 60 characters. K and V are names. Keys must be unique. May be empty.

**Result:** `{ "ok": {key: bool}, "acks": {key: n}, "copies": {node: {key: value}}, "hints": {node: {key: owner}} }`
- `ok`: whether the acknowledgements reached `w`.
- `acks`: number of successful stores for each key.
- `copies`: for each node (all nodes present, possibly empty), the values it holds, owned or hinted, after handoff.
- `hints`: for each node, the keys it still holds as hints, and the owner each stands in for.

**Conventions:**
- For key k: p = hash32(k) mod m, where m is the number of nodes. Owners (preference list) = the nodes at positions p, p+1, ..., p+n-1 (mod m), in that order.
- Writes are processed in the order given, one key at a time. For each owner in order: if it is up (not in `down`), it stores the value and acks += 1. If it is down: in `strict` mode nothing is stored; in `sloppy` mode it is queued as pending.
- Sloppy fallback: for i = 0 .. m-1, candidate c = node at (p + n + i) mod m. Skip c if it is an owner or down. While pending is not empty, the first pending owner is given to the first eligible c: c stores the value, records hint = that owner, and acks += 1. Each eligible candidate takes at most one pending owner per key, so a candidate holds at most one hint for a key.
- ok[k] = acks ≥ w.
- Handoff: after all writes, the nodes in `recover` are up. Holders are processed in node order (each key is handed off on its own, so this order does not change the result); a holder that is up hands over each of its hints, in sorted key order, whose owner is up: the owner stores the value, and the holder deletes the copy and the hint.
- Node "up" after recovery = not in `down`, or in `recover`.
- Invalid names, duplicate keys, out-of-range `n` or `w`, or unknown nodes in `down` or `recover`: `null`.

**Worked example:** `nodes` = `A B C`, `n` = 2, `w` = 1, `mode` = `sloppy`, `down` = `A`, `recover` = blank, `writes` = `k=1`.
- hash32("k") mod 3 = 2, so owners are C and A (positions 2 and 0).
- C is up: stores k=1, acks = 1. A is down: pending.
- Fallback starts at position 2 + 2 = 4 mod 3 = 1, which is B. B is up and not an owner: stores k=1 as a hint for A. acks = 2.
- ok: 2 ≥ 1, true. No recovery.
- Result: `{ "ok": { "k": true }, "acks": { "k": 2 }, "copies": { "A": {}, "B": { "k": "1" }, "C": { "k": "1" } }, "hints": { "A": {}, "B": { "k": "A" }, "C": {} } }`.

---

## read-repair

**Input:**
- `ops`: text, up to 60 characters. Replicas A, B, C. Tokens: `=V` (write value V, one letter or digit), `-A` (replica A goes down), `+A` (replica A comes up), `?` (read), `*` (anti-entropy). Any other token makes the result `null`.

**Result:** `{ "replicas": {"A": [version, value], ...}, "reads": [...], "repairs": n }` or `null`.
- `replicas`: final version and value of each replica (initially version 0, value "").
- `reads`: the value returned by each read, in order.
- `repairs`: the number of replica copies changed by read repair and anti-entropy together.

**Conventions:**
- Replicas start up with version 0 and value "".
- `=V`: version = (highest version among up replicas) + 1. Every up replica stores this version and V. With no replica up: `null`.
- `?`: among up replicas, the newest is the one with the highest version (ties go to the first in A, B, C order). Return its value. Each up replica with a lower version than the newest is set to the newest version and value; each such change adds 1 to `repairs`. With no replica up: `null`.
- `*`: the same copying among up replicas, with no answer. Each change adds 1 to `repairs`. With no replica up: `null`.
- Down replicas keep their state. `-A` on a replica that is already down, and `+A` on one that is already up, change nothing.

**Worked example:** `ops` = `=x -C =y +C ?`.
- =x: all replicas get version 1, value x.
- -C: C is down. =y: A and B get version 2, value y. C keeps version 1.
- +C: C is up. ?: the newest is A (version 2, value y). C (version 1) is behind, so it is repaired to version 2, value y; repairs = 1.
- Result: `{ "replicas": { "A": [2, "y"], "B": [2, "y"], "C": [2, "y"] }, "reads": ["y"], "repairs": 1 }`.

---

## saga-compensation

**Input:**
- `steps`: text of step names in order, up to 60 characters. Unique names. May be empty.
- `fail`: text, up to 12 characters. Blank for none, or one step name, whose action fails.

**Result:** `{ "status": "committed" or "compensated", "done": [...], "compensated": [...] }` or `null`.
- `done`: names of steps whose action succeeded, in the order run.
- `compensated`: names of steps whose compensation ran, in the order run.

**Conventions:**
- Steps run in order. A step whose name is `fail` fails and no later step runs. Steps before it succeed (become done).
- If a step fails, compensations run for the done steps, newest first. The failed step has nothing to undo.
- No failure: status `committed`, `compensated` empty.
- With a failure: status `compensated`.
- Duplicate names, invalid names, or a `fail` that is not a listed step (when not blank): `null`.

**Worked example:** `steps` = `a b c`, `fail` = `b`.
- a succeeds (done). b fails, so c never runs.
- Compensate: a is the only done step, so undo a.
- Result: `{ "status": "compensated", "done": ["a"], "compensated": ["a"] }`.

---

## outbox-pattern

**Input:**
- `ops`: text, up to 60 characters. Tokens: `+x` (commit: save business row x and an outbox message together), `!x` (a change that fails and is rolled back), `>` (the relay publishes every unsent message in order and marks each sent), `/` (the relay publishes the first unsent message and crashes before marking it). x is one lowercase letter. Any other token makes the result `null`.

**Result:** `{ "records": [...], "broker": [...], "applied": [...], "unsent": [...] }` or `null`.
- `records`: the saved business rows, in commit order.
- `broker`: the message ids in the order the broker received them (with repeats).
- `applied`: the payloads the consumer applied, each once, in the order first delivered.
- `unsent`: ids of outbox messages still not marked sent, in order.

**Conventions:**
- Message ids: `m1`, `m2`, ... numbered in commit order (the outbox length after the append).
- `+x`: records gets x; outbox gets message `m<n>` with payload x, unsent.
- `!x`: nothing changes.
- `>`: for each unsent message in outbox order: the broker receives its id, and it is marked sent.
- `/`: if there is an unsent message, the broker receives the first one (in order) and it is NOT marked sent. Otherwise nothing changes.
- The consumer reads the broker log in order. It applies a message the first time its id appears and ignores later copies.

**Worked example:** `ops` = `+a /`.
- +a: record a, message m1 unsent.
- /: broker receives m1; m1 stays unsent (the relay crashed before marking it).
- Result: `{ "records": ["a"], "broker": ["m1"], "applied": ["a"], "unsent": ["m1"] }`.

---

## fencing-token

**Input:**
- `requests`: text, up to 80 characters. Each token is `C@t+d` or `C@t+d~o`: C is a client A, B or C; t a whole number ≥ 0 (request time); d a whole number ≥ 1 (lease duration); o a whole number ≥ 0 (delay before the write, default 0). Request times must be non-decreasing in the order given.

**Result:** `{ "grants": [...], "writes": [...] }` or `null`.
- `grants`: one entry per request in order: `[client, token, start, end]`.
- `writes`: one entry per request, in write-time order, with ties broken by request order: `[client, token, time, verdict]`, where verdict is `"accepted"` or `"rejected"`.

**Conventions:**
- Lock service: `lockEnd` starts at 0. Request i (1-based) has token i (the counter is the number of grants so far, plus 1). start = max(request time, lockEnd); end = start + duration; lockEnd = end.
- The write for request i happens at time start + o.
- Storage: `highest` starts at 0. Writes are handled in time order: if the token is lower than `highest`, the write is rejected; otherwise it is accepted and highest = token.
- Malformed token, duration below 1, or request times that go backward: `null`.

**Worked example:** `requests` = `A@0+4~6 B@1+5`.
- A: start 0, end 4, token 1, write at 0 + 6 = 6. B: request at 1, lockEnd 4, so start 4, end 9, token 2, write at 4.
- Writes in time order: B (time 4, token 2) accepted, highest 2. A (time 6, token 1) is lower than 2, rejected.
- Result: `{ "grants": [["A", 1, 0, 4], ["B", 2, 4, 9]], "writes": [["B", 2, 4, "accepted"], ["A", 1, 6, "rejected"]] }`.

---

## geohash

**Input:**
- `point`: list of two numbers `[lat, lon]`, each from -180 to 180 (decimals allowed). Latitude must be between -90 and 90, otherwise the result is `null`.
- `precision`: whole number 1 to 8, the number of characters.

**Result:** `{ "hash": "...", "bits": "...", "lat": [low, high], "lon": [low, high] }`
- `hash`: the characters.
- `bits`: the 5 × precision bits as a string of `0` and `1`.
- `lat`, `lon`: the final box after all bits, as `[low, high]`.

**Conventions:**
- Base-32 alphabet, in order: `0123456789bcdefghjkmnpqrstuvwxyz`.
- Start with longitude [-180, 180] and latitude [-90, 90].
- Bit i = 0, 2, 4, ... refers to longitude; bit i = 1, 3, 5, ... refers to latitude. For each bit: middle = (low + high) / 2 in IEEE double arithmetic; bit = 1 if the value is greater than or equal to the middle, else 0. Bit 1 sets low = middle; bit 0 sets high = middle.
- Each group of 5 bits, most significant first, is an integer from 0 to 31, giving the character at that index of the alphabet.

**Worked example:** `point` = `[0, 0]`, `precision` = 2.
- Longitude 0 vs middle 0: bit 1, lon [0, 180]. Latitude 0 vs 0: bit 1, lat [0, 90]. Lon mid 90: bit 0, lon [0, 90]. Lat mid 45: bit 0, lat [0, 45]. Lon mid 45: bit 0, lon [0, 45]. Five bits 11000 = 24: "s".
- Lat mid 22.5: bit 0, lat [0, 22.5]. Lon mid 22.5: bit 0, lon [0, 22.5]. Lat mid 11.25: bit 0, lat [0, 11.25]. Lon mid 11.25: bit 0, lon [0, 11.25]. Lat mid 5.625: bit 0, lat [0, 5.625]. Bits 00000: "0".
- Result: `{ "hash": "s0", "bits": "1100000000", "lat": [0, 5.625], "lon": [0, 11.25] }`.

---

## quadtree-split

**Input:**
- `capacity`: whole number 1 to 4. Points a leaf may hold before it splits.
- `depth`: whole number 1 to 4. Leaves at this depth never split.
- `points`: text, up to 60 characters. Each token is `x,y` with whole numbers 0 to 15. May be empty.

**Result:** `{ "leaves": [[x0, y0, size, [[x, y], ...]], ...], "max_depth": n }` or `null`.
- `leaves`: every leaf in depth-first order, visiting quadrants in the order NW, NE, SW, SE. Each leaf gives the corner (x0, y0), the side length `size`, and its points in the order they were stored.
- `max_depth`: the largest depth of any leaf. The root is depth 0.

**Conventions:**
- The root covers [0, 16) × [0, 16) at depth 0. A node of side s at depth d has four children of side s / 2 at depth d + 1.
- Quadrant of point (px, py) in a node with corner (x0, y0) and side s: half = s / 2; index = 0 (NW) if px < x0 + half and py < y0 + half; 1 (NE) if px ≥ x0 + half and py < y0 + half; 2 (SW) if px < x0 + half and py ≥ y0 + half; 3 (SE) otherwise.
- Insert points one at a time, in order. Walk down from the root: at each internal node, go to the child for the point's quadrant (create that child as an empty leaf if it does not exist). Store the point in the leaf reached.
- A leaf that now holds more than `capacity` points and has depth less than `depth` splits: its four children are created for the quadrants that receive points (other quadrants have no node). Each point moves to its quadrant in stored order. Any child that is over capacity and below the depth limit splits in the same way, recursively.
- A leaf at the depth limit keeps all its points.
- Point coordinates outside 0 to 15, or a token that is not `x,y`: `null`.

**Worked example:** `capacity` = 1, `depth` = 1, `points` = `1,1 2,2`.
- (1,1) goes into the root, which holds 1 point (not over capacity).
- (2,2) also goes into the root: 2 points, over capacity, depth 0 < 1, so the root splits at half 8. Both points are in quadrant NW (index 0). The NW child is at (0, 0), side 8, depth 1, holding [(1,1), (2,2)].
- The NW child has 2 points, over capacity, but its depth 1 is not below the limit 1, so it stays.
- Result: `{ "leaves": [[0, 0, 8, [[1, 1], [2, 2]]]], "max_depth": 1 }`.

---

## g-counter-crdt

**Input:**
- `ops`: text, up to 40 characters. Tokens: `X+n` (replica X adds n to its own count; n a whole number ≥ 1) or `X<Y` (replica X merges in the state of replica Y; X and Y differ). Replicas are A, B or C; any other letter (such as `D`) makes the result `null`. `n` must be at least 1, so `A+0` makes the result `null`. Any other token makes the result `null`.

**Result:** `{ "states": {X: {Y: count, ...}, ...}, "values": {X: sum, ...} }` or `null`.
- `states`: for each replica that appears in `ops`, its count for every replica that appears.
- `values`: for each such replica, the sum of its counts.

**Conventions:**
- Replicas that appear = the letters used in the tokens (only A, B, C), sorted. Every state starts with 0 for each of them.
- `X+n`: state of X, entry X += n.
- `X<Y`: for each replica r (in sorted order), state of X at r = max(state of X at r, state of Y at r). Only X changes.
- Empty `ops`: `{ "states": {}, "values": {} }`.

**Worked example:** `ops` = `A+1 B<A`.
- Replicas A, B. A+1: A's state is {A:1, B:0}.
- B<A: B's state becomes max of its own {A:0, B:0} and A's {A:1, B:0}, which is {A:1, B:0}.
- Values: A = 1, B = 1.
- Result: `{ "states": { "A": { "A": 1, "B": 0 }, "B": { "A": 1, "B": 0 } }, "values": { "A": 1, "B": 1 } }`.

---

## hyperloglog-lite

**Input:**
- `items`: text, up to 60 characters. Each token is a name (letters or digits). May be empty.
- `p`: whole number 2 to 4. There are m = 2^p registers.

**Result:** `{ "registers": [...], "estimate": x }` or `null`.
- `registers`: the m register values after all items, index 0 first.
- `estimate`: the estimated number of distinct items, rounded to 2 places (see Rounding).

**Conventions:**
- Start: m registers, all 0. w = 32 - p.
- For each item: h = hash32(item). Register index = h >>> w (the top p bits). rest = h mod 2^w. bitlength(rest) is the number of binary digits of rest (0 when rest is 0). rho = w - bitlength(rest) + 1. Register = max(register, rho).
- Raw estimate: alpha = 0.7213 / (1 + 1.079 / m). Z = sum over registers of 2^(-register). E = alpha × m × m / Z.
- Small-range correction: zeros = number of registers equal to 0. If E ≤ 2.5 × m and zeros > 0, then E = m × ln(m / zeros).
- estimate = E rounded to 2 places.
- An item that is not a name: `null`.

**Worked example:** `items` = `a a a`, `p` = 2.
- hash32("a") = 444641715. Index = its top 2 bits = 0. rest = its low 30 bits; bitlength 29 (rest is between 2^28 and 2^29), so rho = 30 - 29 + 1 = 2. Register 0 = 2. The two repeats change nothing.
- Z = 2^-2 + 1 + 1 + 1 = 3.25; alpha = 0.7213 / (1 + 1.079 / 4) ≈ 0.5681; E ≈ 0.5681 × 16 / 3.25 ≈ 2.80, which is at most 10 with 3 zero registers, so E = 4 × ln(4 / 3) ≈ 1.1507.
- Result: `{ "registers": [2, 0, 0, 0], "estimate": 1.15 }`.

---

## backpressure-queue

**Input:**
- `capacity`: whole number 1 to 6. Queue slots.
- `policy`: choice `shed` (drop new items when full) or `block` (the producer's new items wait when full).
- `service`: whole number 0 to 3. Items the consumer removes from the front each tick.
- `arrivals`: list of whole numbers 0 to 4, at most 12 entries. The number of new items arriving at each tick.

**Result:** `{ "consumed": [...], "dropped": [...], "waiting": n, "queue_after": [...] }`
- `consumed`: item ids removed by the consumer, in order.
- `dropped`: item ids dropped (only under `shed`), in order.
- `waiting`: number of items still in the producer's waiting line at the end.
- `queue_after`: the queue length after each tick.

**Conventions:**
- Item ids are 1, 2, 3, ... in arrival order (across all ticks, including dropped items).
- Each tick t (0-based) in order:
  1. Arrivals: the `arrivals[t]` new ids are created in order.
     - `shed`: each new id joins the queue if the queue length is below `capacity`; otherwise it is dropped.
     - `block`: the new ids join the end of the waiting line. Then, while the waiting line is not empty and the queue is below `capacity`, the first waiting id moves to the back of the queue.
  2. Consumer: up to `service` items are removed from the front of the queue, in order, into `consumed`.
  3. queue_after gets the queue length.
- Items still in the queue or the waiting line at the end are not consumed.

**Worked example:** `capacity` = 1, `policy` = `shed`, `service` = 0, `arrivals` = `[2, 1]`.
- Tick 0: ids 1 and 2 arrive. 1 joins the queue. 2 finds the queue full and is dropped. Consumer takes nothing. queue_after 1.
- Tick 1: id 3 arrives, queue is full, dropped. queue_after 1.
- Result: `{ "consumed": [], "dropped": [2, 3], "waiting": 0, "queue_after": [1, 1] }`.

# Algorithm specs: net-protocols

This spec is the only input for the independent Python reference. Each `## <id>` section gives the input keys, the result shape, the conventions and one worked example. Every input is parsed as described in "Input forms". Results are JSON. Round every number to 2 decimals only where a section says so (none does).

## Shared conventions

**Input forms.** `edges` is a list of `[u, v, w]` from text such as `A-B 4, B-C 2`; when the weight is omitted it is 1. Node names are letters, digits or `_`. `numbers` is a list of integers. `int` is an integer. `text` is a string. `choice` is one of the listed values.

**Node order.** Nodes are sorted by plain string order (code point order). Neighbours of a node are visited in that same order.

**Costs.** A link cost must be a whole number of at least 1. A self-loop (`A-A`) is ignored. If the same pair appears twice, the lower cost is kept. Links are undirected.

**Time model (the ARQ simulations: stop-and-wait, go-back-n, selective-repeat).** Time is an integer tick starting at 0. A message sent at tick t arrives at tick t+1, unless it is lost. An ACK is a message too, so an ACK sent at tick t arrives at t+1. On each tick the steps run in this order:
- (A) the ACKs that arrive at this tick, in the order they were sent;
- (B) the data frames that arrive at this tick, in the order they were sent;
- (C) the timeouts that are due at this tick;
- (D) the sends: retransmissions from (C) first, then new frames, each in ascending frame number.

A frame or ACK sent at tick t is never delivered before tick t+1. A send in step (D) with a lost copy produces no arrival.

**Loss lists.** `loseData` lists frame numbers (0-based). A frame whose first transmission is listed is lost. Only the first transmission of that frame is lost. `loseAck` lists frame numbers. For frame n, the ACK sent when the first copy of n reaches the receiver is lost if n is listed. Later ACKs are not affected. Numbers outside the frame range are ignored.

**Timeouts.** The timeout is an input `TO` with `TO >= 3`. A round trip is 2 ticks, so a timeout of 3 or more never fires before a normal ACK arrives.

**ARQ data.** Frames are numbered 0 to N-1, where N is the `frames` input. `N = 0` means nothing is sent and the transfer finishes at tick 0. The base is the lowest frame not yet acknowledged. The receiver's `expected` is the next frame it wants (0 at the start). An ACK value k means "every frame below k has arrived".

---

## stop-and-wait

**Input:** `frames` (int, 0 to 8, default 5), `timeout` (int, 3 to 10, default 4), `loseData` (numbers, at most 8, values 0 to 8, default `1`), `loseAck` (numbers, at most 8, values 0 to 8, default `3`).

**Result:** `{finish, transmissions, retransmissions}`. `finish` is the tick at which the last ACK arrives (0 when `frames` is 0). `transmissions` counts every send of a data frame. `retransmissions` counts the sends of a frame that was sent before.

**Conventions:** Stop-and-wait is the Go-Back-N rules (next section) with window W = 1. Only one frame may be unACKed at a time, so the sender sends frame n+1 on the tick it receives ACK n+1. The timer is started when a frame is sent and stopped when its ACK arrives. On timeout the sender resends the same frame and restarts the timer. The receiver delivers a frame that it expects and ACKs every arrival.

**Worked example:** `frames = 3, timeout = 4, loseData = [1], loseAck = []`. Tick 0: send f0 (timer due 4). Tick 1: f0 arrives in order, ACK 1 sent. Tick 2: ACK 1 arrives, base 1, timer stops, send f1, which is lost. Tick 6: timer fires, resend f1. Tick 7: f1 arrives, ACK 2 sent. Tick 8: ACK 2 arrives, send f2. Tick 9: f2 arrives, ACK 3 sent. Tick 10: ACK 3 arrives, base 3, finish. Result `{finish: 10, transmissions: 4, retransmissions: 1}`.

---

## go-back-n

**Input:** `frames` (int, 0 to 8, default 5), `window` (int, 1 to 4, default 3), `timeout` (int, 3 to 10, default 4), `loseData` (numbers, default `1`), `loseAck` (numbers, default `3`).

**Result:** `{finish, transmissions, retransmissions}` as in stop-and-wait.

**Conventions:**
- State: base = 0, next = 0, expected = 0 (receiver), timer = off. `next` is the next frame to send for the first time or again.
- (A) For each ACK k arriving now: if k > base, set base = k. If base == next, the timer stops (timer = off); otherwise the timer is set to now + TO. If base == N, finish = now and the run stops. If k <= base, nothing changes.
- (B) For each data frame n arriving now: first = true if this is the first copy of n to reach the receiver. If n == expected, expected = expected + 1 (the frame is delivered). Otherwise the frame is discarded (no buffer). In both cases the receiver sends ACK `expected`. If first is true and n is in `loseAck`, that ACK is lost. Otherwise it arrives at now + 1.
- (C) If the timer is due now: next = base, and the timer is set to now + TO.
- (D) While next < base + window and next < N: send frame n = next; if n was sent before, count a retransmission; count a transmission; next = next + 1; if the timer is off, set it to now + TO. If this is the first transmission of n and n is in `loseData`, the copy is lost. Otherwise it arrives at now + 1.
- Result: finish is the tick at which base reaches N. For N = 0, finish = 0 and nothing is sent.

**Worked example:** `frames = 3, window = 2, timeout = 4, loseData = [1], loseAck = []`.
- Tick 0: send f0 (timer due 4), send f1 (lost).
- Tick 1: f0 in order, deliver, ACK 1.
- Tick 2: ACK 1, base 1, timer due 6. Send f2.
- Tick 3: f2 arrives, out of order, discard, ACK 1.
- Tick 4: ACK 1 arrives, nothing new.
- Tick 6: timer fires, next = 1. Resend f1, then f2.
- Tick 7: f1 arrives in order, ACK 2. f2 arrives in order, ACK 3.
- Tick 8: ACK 2 arrives, base 2, timer due 12. ACK 3 arrives, base 3 = N, finish 8.

Result `{finish: 8, transmissions: 5, retransmissions: 2}`.

---

## selective-repeat

**Input:** same as go-back-n (`frames`, `window`, `timeout`, `loseData`, `loseAck`).

**Result:** `{finish, transmissions, retransmissions}`.

**Conventions:**
- Sender state: sbase = 0, snext = 0 (next new frame), acked[n] = false, timer[n] = off.
- Receiver state: rbase = 0, got[n] = false.
- (A) For each ACK k arriving now: if sbase <= k < snext and k is not yet acked, mark acked[k], turn off its timer, then move sbase forward past every acked frame. If sbase == N, finish = now and the run stops. Otherwise the ACK is ignored.
- (B) For each data frame n arriving now: first as in go-back-n.
  - If rbase <= n < rbase + window: set got[n]; then while got[rbase], rbase = rbase + 1 (deliver). ACK n.
  - Else if rbase - window <= n < rbase: the frame was delivered already. ACK n again, do not change anything.
  - Else: ignore, no ACK.
  - If an ACK n was produced and first is true and n is in `loseAck`, that ACK is lost. Otherwise it arrives at now + 1.
- (C) For each frame n from sbase to snext - 1 that is not acked and whose timer is due now, in ascending n: resend n (retransmission).
- (D) While snext < sbase + window and snext < N: send frame snext; snext = snext + 1.
- Send rule (for (C) and (D)): a send sets the frame's timer to now + TO; a send counts as a transmission, and as a retransmission if the frame was sent before; if it is the first transmission and the frame is in `loseData`, the copy is lost; otherwise it arrives at now + 1.
- Result: finish is the tick at which sbase reaches N; N = 0 gives finish = 0.

**Worked example:** `frames = 3, window = 2, timeout = 4, loseData = [1], loseAck = []`.
- Tick 0: send f0 (timer 4), send f1 (lost, timer 4).
- Tick 1: f0 delivered, ACK 0.
- Tick 2: ACK 0, sbase 1. Send f2 (timer 6).
- Tick 3: f2 buffered (rbase 1), ACK 2.
- Tick 4: ACK 2, marked. f1's timer is due, resend f1 (timer 8).
- Tick 5: f1 arrives, rbase moves from 1 to 3 (f1 and f2 delivered), ACK 1.
- Tick 6: ACK 1, sbase 3 = N, finish 6.

Result `{finish: 6, transmissions: 4, retransmissions: 1}`.

---

## tcp-congestion

**Input:** `rounds` (int, 1 to 30, default 10), `ssthresh` (int, 2 to 32, starting slow-start threshold in segments, default 8), `events` (text, up to 60 characters, default `5 dup`). Events are written `R dup` (three duplicate ACKs detected at the end of round R) or `R timeout`, separated by commas.

**Result:** `{windows, ssthresh}`. `windows[r-1]` is the window (in segments) sent in round r. `ssthresh[r-1]` is the ssthresh at the start of round r. Both lists have `rounds` entries.

**Conventions:**
- One round = one RTT. The sender transmits `cwnd` segments in each round.
- Start: cwnd = 1, ssthresh = the input value, not recovering.
- Events: if a round number R appears more than once, a timeout wins over a dup. An event whose R is outside 1..rounds is ignored.
- For each round r = 1..rounds, record windows and ssthresh, then apply the event for round r:
  1. If the event is `timeout`: ssthresh = max(floor(cwnd / 2), 2); cwnd = 1; not recovering.
  2. Else if the event is `dup` and not recovering: ssthresh = max(floor(cwnd / 2), 2); cwnd = ssthresh + 3; recovering.
  3. Else if recovering (this also covers a second dup event during recovery): the lab does not add to the window for it. cwnd = ssthresh; not recovering, so recovery ends in this round.
  4. Else if cwnd < ssthresh: cwnd = min(2 x cwnd, ssthresh) (slow start).
  5. Else: cwnd = cwnd + 1 (congestion avoidance).
- The window sent in round r is the cwnd at the start of round r (ssthresh + 3 in the round right after a dup event).

**Worked example:** `rounds = 10, ssthresh = 8, events = "5 dup"`. Windows 1, 2, 4, 8 (cwnd reaches ssthresh), then 9 in congestion avoidance. Round 5 sends 9 segments and has 3 duplicate ACKs: ssthresh = max(4, 2) = 4, cwnd = 7. Round 6 sends 7 (recovery), then cwnd = 4. Rounds 7 to 10 send 4, 5, 6, 7. Result `windows = [1,2,4,8,9,7,4,5,6,7]`, `ssthresh = [8,8,8,8,8,4,4,4,4,4]`.

---

## tcp-handshake

**Input:** `scenario` (choice): `normal` (open, then the client closes first), `simultaneous` (open, then both sides close at once), `server-first` (open, then the server closes first).

**Result:** `{trace}`. `trace` is a list of `[client state, server state]` pairs. The first pair is the start state; there is one pair after each step.

**Conventions:** The client starts in CLOSED and the server in LISTEN. Each step below changes the state of the side that acts, and the table gives both states after the step. A step with a segment shows the segment sent. States are the TCP state names exactly as written.

Normal (11 steps):
1. client: active open, sends SYN. Client SYN_SENT, server LISTEN.
2. server: receives SYN, sends SYN-ACK. Server SYN_RCVD.
3. client: receives SYN-ACK, sends ACK. Client ESTABLISHED.
4. server: receives ACK. Server ESTABLISHED.
5. client: app closes, sends FIN. Client FIN_WAIT_1.
6. server: receives FIN, sends ACK. Server CLOSE_WAIT.
7. client: receives ACK. Client FIN_WAIT_2.
8. server: app closes, sends FIN. Server LAST_ACK.
9. client: receives FIN, sends ACK. Client TIME_WAIT.
10. server: receives ACK. Server CLOSED.
11. client: TIME_WAIT timer expires. Client CLOSED.

Simultaneous (12 steps): steps 1 to 4 as above, then:
5. client sends FIN: client FIN_WAIT_1.
6. server, before the client's FIN arrives, sends FIN: server FIN_WAIT_1.
7. client receives the server's FIN, sends ACK: client CLOSING.
8. server receives the client's FIN, sends ACK: server CLOSING.
9. client receives ACK: client TIME_WAIT.
10. server receives ACK: server TIME_WAIT.
11. client TIME_WAIT timer expires: client CLOSED.
12. server TIME_WAIT timer expires: server CLOSED.

Server-first (11 steps): steps 1 to 4 as above, then:
5. server app closes, sends FIN: server FIN_WAIT_1 (client ESTABLISHED).
6. client receives FIN, sends ACK: client CLOSE_WAIT.
7. server receives ACK: server FIN_WAIT_2.
8. client app closes, sends FIN: client LAST_ACK.
9. server receives FIN, sends ACK: server TIME_WAIT.
10. client receives ACK: client CLOSED.
11. server TIME_WAIT timer expires: server CLOSED.

**Worked example:** `scenario = normal`. `trace` has 12 pairs: `[CLOSED,LISTEN]`, `[SYN_SENT,LISTEN]`, `[SYN_SENT,SYN_RCVD]`, `[ESTABLISHED,SYN_RCVD]`, `[ESTABLISHED,ESTABLISHED]`, `[FIN_WAIT_1,ESTABLISHED]`, `[FIN_WAIT_1,CLOSE_WAIT]`, `[FIN_WAIT_2,CLOSE_WAIT]`, `[FIN_WAIT_2,LAST_ACK]`, `[TIME_WAIT,LAST_ACK]`, `[TIME_WAIT,CLOSED]`, `[CLOSED,CLOSED]`.

---

## csma-cd-backoff

**Input:** `stations` (int, 1 to 6, default 2), `frame` (int, the frame length in slots, 1 to 5, default 2), `seed` (int, 1 to 99999, default 1).

**Result:** `{order, collisions, failed, end}`. `order` lists the station numbers (1-based) in the order their frames succeed. `collisions` counts collision slots (each slot with two or more transmitters counts once). `failed` lists the stations that gave up, in ascending order. `end` is the slot at which the channel is last free after the last frame or jam.

**Conventions:**
- Random generator: a 32-bit xorshift. State s starts at the seed. Each draw: s = (s XOR (s << 13)) mod 2^32; s = s XOR (s >> 17); s = (s XOR (s << 5)) mod 2^32; the draw u = s / 2^32, a number in [0, 1). Draws are taken in the order listed below.
- Every station starts with next = 0, attempts = 0, not done. The channel is busy until `busy = 0`.
- Loop until every station is done:
  1. For each waiting station i, its ready slot is max(next_i, busy). Let T be the smallest ready slot. The contenders are the stations whose ready slot equals T, in ascending station number.
  2. If there is exactly one contender i: station i succeeds. Append i to `order`, mark it done, and set busy = T + frame. (Other stations keep their next values; they wait for busy.)
  3. If there are two or more contenders: collisions = collisions + 1; busy = T + 1 (the jam occupies slot T). For each contender in ascending order: attempts = attempts + 1. If attempts is now 16, the station is done, appended to `failed`. Otherwise draw u, K = floor(u x 2^min(attempts, 10)), and set next = T + 1 + K.
- `end = busy` when the loop stops.

**Worked example:** `stations = 2, frame = 2, seed = 1`. Draws in order: 0.0000630 (station 1), 0.0157 (station 2), both with attempts 1 give K = 0. Collision at slot 0, busy 1, next = 1 for both. Slot 1: both are ready, collision again, busy 2. Attempts 2: station 1 draws 0.6133, K = floor(0.6133 x 4) = 2, next = 4. Station 2 draws 0.0703, K = 0, next = 2. Slot 2: station 2 is the only contender and succeeds, busy 4. Slot 4: station 1 succeeds, busy 6. Result `{order: [2,1], collisions: 2, failed: [], end: 6}`.

Edge case: `stations = 1, frame = 2, seed = 1` gives `{order: [1], collisions: 0, failed: [], end: 2}`.

---

## distance-vector

**Input:** `edges` (edges, at most 12 links).

**Result:** `{rounds, tables}`. `tables[x][d]` is `[cost, nextHop]` for each router x and each other router d (d != x), or `[null, null]` if d is unreachable. `rounds` is the last round in which a table changed; 0 if the first round changed nothing.

**Conventions:**
- Routers are the nodes of `edges`. Initial table of x: T[x][x] = (0, x); T[x][v] = (cost(x,v), v) for each neighbour v; every other entry is (null, null).
- Round r = 1, 2, ...: every router computes its new row from the previous round's tables T_prev. Routers are processed in node order, but each one reads T_prev only. For each destination d != x: over the neighbours v of x in node order, take cand = cost(x,v) + T_prev[v][d].cost (skip v if that cost is null). The best is the smallest cand; on a tie the first neighbour in node order wins (replace only on a strictly smaller cand). The new entry is (best cost, that neighbour), or (null, null) if there is no candidate. T[x][x] stays (0, x).
- The new table is T_r. If T_r equals T_{r-1} in every entry (cost and next hop), stop. Otherwise rounds = r and continue.
- No edges: rounds = 0, tables = {}.
- A link from a router to itself is never used. A router whose only link is a self-loop has an empty table, so its entry in `tables` is `{}`.

**Worked example:** `edges = A-B 1, B-C 1`. Round 1: A's cost to C becomes 2 via B (1 + the B-C cost 1); C's cost to A becomes 2 via B. Round 2 changes nothing, so rounds = 1. Result `{rounds: 1, tables: {A: {B: [1,'B'], C: [2,'B']}, B: {A: [1,'A'], C: [1,'C']}, C: {A: [2,'B'], B: [1,'B']}}}`.

---

## link-state

**Input:** `edges` (edges, at most 12 links), `root` (text, up to 8 characters): the router building its table.

**Result:** an object mapping each reachable router d other than the root to `[cost, firstHop]`. Unreachable routers are absent. If the root is not a node of `edges`, the result is `{}`.

**Conventions:** Dijkstra's algorithm from the root.
- dist[root] = 0; firstHop[root] = none; every other distance is unknown.
- Repeat: among the unsettled routers with a known distance, pick the one with the smallest distance; on a tie pick the first in node order. Settle it. If it is not the root, its first hop is already known.
- For each neighbour v of u in node order, if v is unsettled: nd = dist[u] + cost(u,v). If v's distance is unknown or nd < dist[v] (strictly), set dist[v] = nd, firstHop[v] = v if u is the root, otherwise firstHop[u]. A tie never changes the value.
- Stop when no unsettled router has a known distance.

**Worked example:** `edges = A-B 2, A-C 5, B-C 1, C-D 1, B-D 4`, `root = A`. Settle A (0): B = 2 (first hop B), C = 5 (first hop C). Settle B (2): C improves to 3 (first hop B); D = 6 (first hop B). Settle C (3): D improves to 4 (first hop B). Settle D (4). Result `{B: [2,'B'], C: [3,'B'], D: [4,'B']}`.

Tie example: `edges = A-B 1, A-C 1, B-D 1, C-D 1`, `root = A`. Settle A; B = 1 (first B), C = 1 (first C). Settle B (first in order): D = 2 (first B). Settle C: D stays 2 (not strictly better). Result `{B: [1,'B'], C: [1,'C'], D: [2,'B']}`.

---

## spanning-tree

**Input:** `edges` (edges, at most 12 links; each pair of bridges may appear once; a link needs two different bridges).

**Result:** `{root, rootPorts, blocked}`. `root` is the root bridge, or null if there are no links. `rootPorts[b]` is the neighbour on b's root port, for every bridge b other than the root. `blocked` is a list of the links `[u, v]` (u < v in node order) that have one blocked end, sorted by u and then v.

**Conventions:**
- The bridges are the nodes of `edges`. Each bridge ID is its name; the lowest name is the root.
- cost[b] is the least total link cost from the root to b (cost[root] = 0). The graph must be connected. Otherwise the run throws an error (as for any invalid input) and gives no result.
- For each bridge b other than the root, the root port is the link to the neighbour p (first in node order) with cost[p] + cost(p,b) = cost[b].
- A link (u, v) is a root link if it is the root port of u or of v. Root links forward at both ends.
- Every other link has one blocked end. The designated end is the end with the lower (cost, name) pair; it forwards. The other end is blocked. The result lists the link in `blocked`, regardless of which end is blocked.
- No links: `{root: null, rootPorts: {}, blocked: []}`.

**Worked example:** `edges = A-B 4, A-C 2, B-C 1, B-D 3, C-D 5`. Root A. Costs: A 0, C 2, B 3 (via C), D 6 (via B). Root ports: C via A, B via C, D via B. Non-root links: A-B (designated A, cost 0 < 3) and C-D (designated C, cost 2 < 6). Result `{root: 'A', rootPorts: {B: 'C', C: 'A', D: 'B'}, blocked: [['A','B'], ['C','D']]}`.

Equal-cost example: `edges = A-B 1, B-C 1, A-C 1`. Costs A 0, B 1, C 1. Root ports: B via A, C via A. The link B-C is not a root link, and both ends have cost 1, so the lower name B is designated. Result `{root: 'A', rootPorts: {B: 'A', C: 'A'}, blocked: [['B','C']]}`.

---

## mac-learning

**Input:** `hosts` (text, up to 60 characters): `name:port` entries separated by commas, each port a whole number from 1. `traffic` (text, up to 80 characters): frames `S>D` separated by commas, in arrival order.

**Result:** `{out, table}`. `out[i]` is the sorted list of ports on which frame i is sent (empty if filtered). `table` maps each host learned so far to its port, with keys in sorted order.

**Conventions:**
- The switch's ports are the distinct port numbers in `hosts`; `flood` is them in ascending order.
- For frame i from S to D, where S is on port p: first learn, table[S] = p (replace any old value). Then: if D is in the table with port q: if q == p, out = [] (filter); otherwise out = [q]. If D is not in the table, out = every port in `flood` except p, ascending.
- A host name in a frame that is not in `hosts` is an error. Empty `traffic` gives `out = []` and `table = {}`.

**Worked example:** `hosts = A:1, B:2, C:3`, `traffic = A>B, B>A, C>A, A>C`. Frame 1: learn A=1; B unknown, out [2,3]. Frame 2: learn B=2; A is on port 1, out [1]. Frame 3: learn C=3; A on 1, out [1]. Frame 4: learn A=1; C on 3, out [3]. Result `{out: [[2,3],[1],[1],[3]], table: {A:1, B:2, C:3}}`.

Filter example: `hosts = A:1, B:1`, `traffic = A>B, B>A`. Frame 1: learn A=1; B unknown, out = flood minus port 1 = []. Frame 2: learn B=1; A is on port 1 = arrival port, out []. Result `{out: [[],[]], table: {A:1, B:1}}`.

---

## arp

**Input:** `lookups` (text, up to 80 characters): `time host` entries separated by commas, times non-decreasing. `ttl` (int, 1 to 30). `silent` (text, up to 40 characters): hosts that never reply, comma separated; may be empty.

**Result:** `{outcomes, broadcasts}`. `outcomes[i]` is `"hit"`, `"request"` or `"no-reply"` for lookup i. `broadcasts` is the number of lookups that were not hits (each sends one ARP request).

**Conventions:**
- The cache maps host to expiry time. An entry is valid at time t if t < expiry (an entry stored with expiry 10 is not valid at 10).
- For lookup (t, h): if h is valid, outcome `hit`. Otherwise remove any old entry for h, count a broadcast, and: if h is silent, outcome `no-reply` (nothing is stored); else store expiry = t + ttl and outcome `request`.
- Times that go backwards are an error. Empty `lookups` gives `{outcomes: [], broadcasts: 0}`.

**Worked example:** `lookups = "0 B, 3 B, 10 B, 11 C, 12 C"`, `ttl = 10`, no silent hosts. B at 0: request, expiry 10. B at 3: hit. B at 10: expired, request, expiry 20. C at 11: request, expiry 21. C at 12: hit. Result `{outcomes: ["request","hit","request","request","hit"], broadcasts: 3}`.

Boundary: `lookups = "0 B, 5 B"`, `ttl = 5`. At 5 the entry expired (5 is not before 5), so both are requests: `{outcomes: ["request","request"], broadcasts: 2}`.

---

## nat-pat

**Input:** `packets` (text, up to 300 characters). Packets are separated by commas. `out <S> <D>` is an outbound packet from private host S (`ip:port`) to remote D (`ip:port`). `in <R> <P>` is an inbound packet from remote R to public endpoint P (`ip:port`).

**Result:** `{out, mappings}`. `out[i]` is the result of packet i: for an outbound packet `"203.0.113.1:P -> D"`; for an inbound packet `"R -> S"` where S is the private endpoint, or `"drop"`. `mappings` maps each private endpoint seen to its public port.

**Conventions:**
- The public address is `203.0.113.1`. Public ports are handed out in order from 40000: the first new mapping gets 40000, the next 40001, and so on.
- Outbound S: if S has no mapping, create one with the next free port. Output `203.0.113.1:<port> -> D`.
- Inbound (R, P): P is split at its last colon into IP and port. If the IP is `203.0.113.1` and the port is mapped, output `R -> S` (S is the mapped private endpoint). Otherwise output `drop`. The remote address R is not checked against the mapping.
- Malformed packets are an error. Empty `packets` gives `{out: [], mappings: {}}`.

**Worked example:** `out 10.0.0.5:5000 8.8.8.8:53, out 10.0.0.6:5000 8.8.8.8:53, in 8.8.8.8:53 203.0.113.1:40001, in 8.8.8.8:53 203.0.113.1:40000, out 10.0.0.5:5000 1.1.1.1:443, in 1.1.1.1:443 203.0.113.1:40009`. Results: `203.0.113.1:40000 -> 8.8.8.8:53`; `203.0.113.1:40001 -> 8.8.8.8:53`; `8.8.8.8:53 -> 10.0.0.6:5000`; `8.8.8.8:53 -> 10.0.0.5:5000`; `203.0.113.1:40000 -> 1.1.1.1:443` (reuses the mapping); `drop` (port 40009 is unmapped). Mappings `{"10.0.0.5:5000": 40000, "10.0.0.6:5000": 40001}`.

---

## dns-resolution

**Input:** `name` (text, up to 40 characters).

**Result:** `{status, address, asked}`. `status` is `"NOERROR"` or `"NXDOMAIN"`. `address` is the IPv4 text of the record, or null. `asked` lists the servers asked, in order, by their names.

**Conventions:** The name is lowercased and a final dot is removed. Empty input is an error. The fixed hierarchy (the same for every run) is:
- `root`: delegates `com` to `tld-com` and `org` to `tld-org`.
- `tld-com`: delegates `example.com` to `ns1.example.com`.
- `tld-org`: delegates `example.org` to `ns1.example.org`.
- `ns1.example.com` (zone `example.com`): records `www.example.com` = `192.0.2.10`, `mail.example.com` = `192.0.2.25`.
- `ns1.example.org` (zone `example.org`): record `www.example.org` = `192.0.2.80`.

Algorithm: server = root. Loop: add server to `asked`. If the server is authoritative for its zone: if the name has a record, status NOERROR with that address; otherwise NXDOMAIN; stop. Otherwise find the delegation keys k with name = k or name ending in "." + k; take the longest; if none, status NXDOMAIN and stop; otherwise server = the delegated server and repeat.

**Worked example:** `name = www.example.com`. Asked: root (refers to tld-com), tld-com (refers to ns1.example.com), ns1.example.com (record 192.0.2.10). Result `{status: "NOERROR", address: "192.0.2.10", asked: ["root","tld-com","ns1.example.com"]}`. For `site.test` the root has no delegation for `test`, so `{status: "NXDOMAIN", address: null, asked: ["root"]}`.

---

## token-bucket

**Input:** `burst` (int, 1 to 20, the bucket size), `rate` (int, 1 to 5, tokens per tick), `arrivals` (text, up to 80 characters): `time:size` entries separated by commas, times non-decreasing, sizes at least 1.

**Result:** `{accepted, dropped, tokens}`. `accepted` and `dropped` are arrival indices (0-based, in arrival order). `tokens` is the number of tokens after the last arrival.

**Conventions:** tokens = burst at the start; last = 0. For each arrival (t, size) in order: tokens = min(burst, tokens + rate x (t - last)); last = t. If size <= tokens: tokens = tokens - size and accept. Otherwise drop, and tokens do not change. No refill happens after the last arrival. With empty `arrivals`, `accepted` and `dropped` are empty and `tokens` = `burst`.

**Worked example:** `burst = 4, rate = 1, arrivals = "0:3, 1:2, 2:4, 6:1, 6:1"`. Arrival 0: refill to 4, accept, 1 left. Arrival 1: refill to 2, accept, 0 left. Arrival 2: refill to 1, size 4 is too big, drop. Arrival 3: refill to 4 (capped), accept, 3 left. Arrival 4: accept, 2 left. Result `{accepted: [0,1,3,4], dropped: [2], tokens: 2}`.

---

## leaky-bucket

**Input:** `capacity` (int, 1 to 30, units the bucket can hold), `arrivals` (text, up to 80 characters, same format as token-bucket).

**Result:** `{sent, dropped}`. `sent` is a list of `[index, start, finish]` for each accepted arrival. `dropped` is the list of dropped indices.

**Conventions:** The output link sends one unit per tick. busy = 0 at the start. For each arrival (t, size) in order: backlog = max(0, busy - t). If backlog + size > capacity, drop. Otherwise start = max(t, busy), finish = start + size, busy = finish, and record `[index, start, finish]`.

**Worked example:** `capacity = 6, arrivals = "0:3, 1:2, 2:4, 3:1, 9:5"`. Arrival 0 (backlog 0): sent 0 to 3. Arrival 1 (backlog 2): sent 3 to 5. Arrival 2 (backlog 3, 3 + 4 > 6): dropped. Arrival 3 (backlog 2): sent 5 to 6. Arrival 4 (backlog 0): sent 9 to 14. Result `{sent: [[0,0,3],[1,3,5],[3,5,6],[4,9,14]], dropped: [2]}`.

Edge case: `capacity = 2, arrivals = "0:2, 0:1"`: arrival 1 has backlog 2, and 2 + 1 > 2, so it is dropped: `{sent: [[0,0,2]], dropped: [1]}`.

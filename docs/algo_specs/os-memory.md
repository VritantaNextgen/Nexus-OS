# Algorithm specs: os-memory

Contract for the validator. Everything here is enough to write an independent reference without seeing `site/algos/os-memory.js`.

## Conventions shared by every algorithm in this file

- **Indexing.** Reference steps, frames, holes, segments, requests and addresses are all 0-based. "Step 1" in a note means index 0.
- **Integers.** Every input number is an integer unless a bound says otherwise. Results use JSON types only. Use `null` for "no answer" and for an empty frame.
- **Rounding.** Round to 2 decimals as `floor(x * 100 + 0.5) / 100` (halves go up). Only `tlb-lookup` rounds.
- **Lengths.** Where two input lists must match (`pageNos`/`frameNos`, `bases`/`limits`, `segments`/`offsets`), inputs produced by `gen` and `tests` always match. If they do not, there is no result; the lab rejects the input.
- **Empty input.** An empty list is valid and gives the empty result described for each algorithm.

### Page replacement: shared rules (page-fifo, page-lru, page-optimal, page-clock, page-lfu, belady-anomaly)

- **Frames.** `k` frame slots numbered `0..k-1`, all empty (`null`) at the start.
- **Hit.** If the page `p` of step `t` is in some slot, it is a hit. Nothing is loaded and no slot changes. The policy may still update its bookkeeping (LRU, LFU and Clock do; the rules say how).
- **Fault with an empty slot.** Load `p` into the lowest-index empty slot. This is a fault.
- **Fault with no empty slot.** The policy chooses a victim slot `v`. The page there is evicted and `p` overwrites slot `v`. This is a fault.
- **Result.** `faults` = number of faults. `hits` = number of hits. `faults + hits = n`. `frames` = a list with one entry per step; entry `t` is the list of `k` slot contents after step `t` (page number, or `null` for an empty slot).
- **Load time and last use.** A page's load time is the step at which it was loaded. Its last use is the most recent step at which it was referenced, a hit or the load itself. Two resident pages never share a load time or a last use, so those comparisons never tie.

### Page replacement policies

- **FIFO.** Victim = the resident page with the smallest load time.
- **LRU.** Victim = the resident page with the smallest last use.
- **Optimal.** For a resident page `q` at step `t`, `next(q, t)` = the smallest `u > t` with `refs[u] = q`, or infinity if there is none. Victim = the resident page with the largest `next`. Scan slots from 0 upward and keep the first maximum, so ties (only possible when several `next` values are infinity) go to the lowest slot index.
- **LFU.** Each resident page has a use count. It is set to 1 when the page is loaded and goes up by 1 on every hit to it. It is discarded on eviction. Victim = the resident page with the smallest count. Ties go to the smallest last use (least recently used).
- **Clock (second chance).** Each slot has a reference bit, initially 0 and a hand `h`, initially 0.
  - Hit on slot `j`: `bit[j] = 1`.
  - Fault with an empty slot `e`: load `p` into `e`, `bit[e] = 1`. The hand does not move.
  - Fault with all slots full: while `bit[h] = 1`, set `bit[h] = 0` and `h = (h + 1) mod k`. Then the victim is slot `h`. Replace it with `p`, set `bit[h] = 1`, then `h = (h + 1) mod k`.

## page-fifo

**Input:** `refs` (numbers: non-negative integers, 0 to 99, at most 24 items, in reference order); `frames` (integer 1 to 8).

**Result:** `{ faults, hits, frames }` where `frames` is a list of `n` lists of `k` entries (see shared rules).

**Conventions:** FIFO victim rule as in the shared section. Empty slots are filled lowest index first before any eviction.

**Worked example:** `refs = [1, 2, 3, 4, 1, 2, 5, 1, 2, 3, 4, 5]`, `frames = 3` gives `faults = 9`, `hits = 3`, and `frames = [[1,null,null],[1,2,null],[1,2,3],[4,2,3],[4,1,3],[4,1,2],[5,1,2],[5,1,2],[5,1,2],[5,3,2],[5,3,4],[5,3,4]]`. At step 3 (page 4) the earliest load is page 1 in slot 0. At step 9 (page 3) the earliest load is page 1 in slot 1.

## page-lru

**Input:** `refs`, `frames`, as for page-fifo.

**Result:** `{ faults, hits, frames }`.

**Conventions:** LRU victim rule as in the shared section. A hit at step `t` sets the last use of that page to `t`. A load at step `t` also sets it to `t`.

**Worked example:** `refs = [1, 2, 3, 1, 4]`, `frames = 3` gives `faults = 4`, `hits = 1`, and `frames = [[1,null,null],[1,2,null],[1,2,3],[1,2,3],[1,4,3]]`. At step 4 (page 4), page 2 has the oldest last use (step 1), so slot 1 is replaced. Page 1 survived because it was used at step 3.

## page-optimal

**Input:** `refs`, `frames`, as for page-fifo.

**Result:** `{ faults, hits, frames }`.

**Conventions:** Optimal victim rule as in the shared section. Pages never used again count as infinitely far away. Among those, the lowest slot index is evicted.

**Worked example:** `refs = [1, 2, 3, 4, 1, 2, 5, 1, 2, 3, 4, 5]`, `frames = 3` gives `faults = 7`, `hits = 5`, and `frames = [[1,null,null],[1,2,null],[1,2,3],[1,2,4],[1,2,4],[1,2,4],[1,2,5],[1,2,5],[1,2,5],[3,2,5],[4,2,5],[4,2,5]]`. At step 9 (page 3), pages 1 and 2 are never used again. Page 1 sits in slot 0, so it is evicted.

## page-clock

**Input:** `refs`, `frames`, as for page-fifo.

**Result:** `{ faults, hits, frames }`.

**Conventions:** The clock rules in the shared section are exact. Load into an empty slot sets the bit to 1. Each sweep step clears one bit and advances the hand. The hand is `(h + 1) mod k` after every replacement.

**Worked example:** `refs = [1, 2, 3, 4, 2]`, `frames = 3` gives `faults = 4`, `hits = 1`, and `frames = [[1,null,null],[1,2,null],[1,2,3],[4,2,3],[4,2,3]]`. At step 3 (page 4), all three bits are 1. The sweep clears slots 0, 1 and 2, returns the hand to slot 0, and slot 0 (bit 0) is the victim. Page 2 gets a second chance and is hit at step 4.

## page-lfu

**Input:** `refs`, `frames`, as for page-fifo.

**Result:** `{ faults, hits, frames }`.

**Conventions:** LFU rules as in the shared section. The load itself counts as one use. A page's count restarts at 1 when it is loaded again.

**Worked example:** `refs = [1, 1, 2, 3, 4]`, `frames = 2` gives `faults = 4`, `hits = 1`, and `frames = [[1,null],[1,null],[1,2],[1,3],[1,4]]`. At step 3 (page 3), page 1 has 2 uses and page 2 has 1. Page 2 is evicted.

## belady-anomaly

**Input:** `refs` (numbers: non-negative integers, 0 to 99, at most 16 items, in reference order).

**Result:** `{ faults3, faults4, anomaly }`. `faults3` = faults of FIFO with 3 frames. `faults4` = faults of FIFO with 4 frames. `anomaly` = true when `faults4 > faults3`, otherwise false. Both FIFO runs use the FIFO rules from the shared section and start empty.

**Conventions:** The two runs are independent. Each follows the FIFO rules exactly, with its own frame count.

**Worked example:** `refs = [1, 2, 3, 4, 1, 2, 5, 1, 2, 3, 4, 5]` gives `faults3 = 9`, `faults4 = 10`, `anomaly = true`. With 4 frames, the hits happen at steps 4 and 5 (0-based; pages 1 and 2 are still resident), and the 10 faults come from the other ten steps.

## working-set

**Input:**
- `refs`: numbers, non-negative integers, 0 to 9, at most 14 items.
- `window`: integer Δ, 1 to 10.

**Result:** `{ sets, sizes }`. `sets` is a list with one entry per step `t` (0-based). Entry `t` is the sorted (ascending) list of distinct pages in the window at step `t`. `sizes[t]` = the length of `sets[t]`.

**Conventions:** The window at step `t` is `refs[max(0, t - Δ + 1)] .. refs[t]`, inclusive, so the first steps use a shorter window. Sort the distinct pages ascending.

**Worked example:** `refs = [1, 2, 1, 3, 4]`, `window = 3` gives `sets = [[1],[1,2],[1,2],[1,2,3],[1,3,4]]` and `sizes = [1,2,2,3,3]`. At step 4 the window is `refs[2..4] = [1, 3, 4]`.

## mem-fit

**Input:**
- `strategy`: one of `"first"`, `"best"`, `"worst"`, `"next"`.
- `holes`: numbers, integers 1 to 999, at most 8 items. Free sizes in memory order; index 0 is first.
- `requests`: numbers, integers 1 to 999, at most 8 items, in order.

**Result:** `{ placed, holes }`. `placed` is a list with one entry per request: the index of the hole used, or `null` if the request waits. `holes` is the list of remaining free sizes after all requests, in the same index order.

**Conventions:**
- A hole fits request `s` if its current size is at least `s`.
- Allocation takes `s` from the start of the chosen hole. The hole keeps its index, and its size becomes `size - s`, which may be 0. A hole of size 0 fits nothing, since `s >= 1`.
- If no hole fits, the request is placed as `null`, and holes are unchanged. Later requests are still processed.
- **First fit:** the lowest-index hole that fits.
- **Best fit:** among the holes that fit, the smallest size. Ties go to the lowest index.
- **Worst fit:** among the holes that fit, the largest size. Ties go to the lowest index.
- **Next fit:** a pointer `ptr`, initially 0. Search holes in the order `ptr, ptr+1, ..., m-1, 0, ..., ptr-1`, where `m` is the number of holes, and take the first that fits. After a successful allocation to hole `i`, set `ptr = i`. A failed request leaves `ptr` unchanged.

**Worked example:** `strategy = "first"`, `holes = [100, 500, 200, 300, 600]`, `requests = [212, 417, 112, 426]` gives `placed = [1, 4, 1, null]` and `holes = [100, 176, 200, 300, 183]`. The first request leaves 288 in hole 1. The second fits only hole 4 (600), leaving 183. The third fits hole 1 (288), leaving 176. The fourth fits no hole.

## address-translation

**Input:**
- `table`: numbers, integers -1 to 99, at most 16 items. `table[p]` is the frame of page `p`, or -1 when the page is not in memory.
- `size`: integer page size, 1 to 4096.
- `addrs`: numbers, integers 0 to 65535, at most 8 items.

**Result:** a list with one entry per address, `{ page, offset, physical }`.

**Conventions:**
- `page = a div size` (floor), `offset = a - page * size`.
- If `page >= len(table)` or `table[page] = -1`, then `physical = null`. Otherwise `physical = table[page] * size + offset`.
- `page` and `offset` are always reported, including for a trap.

**Worked example:** `table = [5, 6, 1, 2]`, `size = 4`, `addrs = [0, 3, 4, 9, 13, 16]` gives `[{page:0,offset:0,physical:20}, {page:0,offset:3,physical:23}, {page:1,offset:0,physical:24}, {page:2,offset:1,physical:5}, {page:3,offset:1,physical:9}, {page:4,offset:0,physical:null}]`. Address 16 is in page 4, which is outside the table of 4 pages.

## tlb-lookup

**Input:**
- `refs`: numbers, non-negative integers, 0 to 99, at most 14 items.
- `entries`: integer TLB size, 1 to 4.
- `tlbTime`: integer, 0 to 100 (nanoseconds).
- `memTime`: integer, 1 to 500 (nanoseconds).

**Result:** `{ hits, misses, eat }`. `eat` is the effective access time: total cost divided by `n`, rounded to 2 decimals (rounding rule above). With no references, `eat = 0`.

**Conventions:**
- The TLB is an ordered list, least recently used first, at most `entries` long, initially empty.
- **Hit** (page in the TLB): cost `tlbTime + memTime`. Move the page to the end of the list (most recent).
- **Miss**: cost `tlbTime + 2 * memTime`. If the list already holds `entries` pages, remove its first element (least recently used). Append the new page at the end.
- Every reference is counted as exactly one hit or one miss.

**Worked example:** `refs = [1, 2, 1, 3, 2]`, `entries = 2`, `tlbTime = 20`, `memTime = 100` gives `hits = 1`, `misses = 4`, and `eat = 200`. The costs are 220, 220, 120, 220, 220, a total of 1000 over 5 references. The hit is at step 2 (page 1).

## multilevel-paging

**Input:**
- `outer`: integer, outer index bits, 1 to 4.
- `inner`: integer, inner index bits, 1 to 4.
- `offset`: integer, offset bits, 1 to 8.
- `pageNos`: numbers, integers 0 to 255, at most 8 items. Virtual page numbers that are mapped.
- `frameNos`: numbers, integers 0 to 255, at most 8 items, same length as `pageNos`. `frameNos[q]` is the frame of `pageNos[q]`.
- `addrs`: numbers, integers 0 to 65535, at most 6 items.

**Result:** a list with one entry per address: `{ outer, inner, offset, fault, physical }`. `fault` is `null`, `"outer"`, `"inner"` or `"range"`.

**Conventions:**
- Let `pI = 2^inner`, `dS = 2^offset`, `total = 2^(outer + inner + offset)`.
- Build `map` from `pageNos` in order. A repeated page number takes the later frame (last wins).
- A page `p` has outer index `p div pI` and inner index `p mod pI`.
- `hasInner[o]` is true when some mapped page has outer index `o`. Every mapped page therefore has an inner table for its outer index, and `hasInner[o]` says whether outer index `o` leads to one.
- For address `a`:
  - If `a >= total`: `{outer:null, inner:null, offset:null, fault:"range", physical:null}`.
  - Else `off = a mod dS`, `p = a div dS`, `o = p div pI`, `i = p mod pI`.
  - If `hasInner[o]` is false: fault `"outer"`, physical `null`. Report `outer = o`, `inner = i`, `offset = off`.
  - Else if `p` is not in `map`: fault `"inner"`, physical `null`.
  - Else fault `null`, `physical = map[p] * dS + off`.

**Worked example:** `outer = 1`, `inner = 1`, `offset = 2`, `pageNos = [0, 3]`, `frameNos = [2, 1]`, `addrs = [0, 5, 9, 14, 16]` gives `[{outer:0,inner:0,offset:0,fault:null,physical:8}, {outer:0,inner:1,offset:1,fault:"inner",physical:null}, {outer:1,inner:0,offset:1,fault:"inner",physical:null}, {outer:1,inner:1,offset:2,fault:null,physical:6}, {outer:null,inner:null,offset:null,fault:"range",physical:null}]`. Address 5 is page 1, under outer index 0, which has an inner table (page 0 is mapped), but page 1 is not mapped. Address 16 is at least `2^(1+1+2) = 16`.

## segmentation

**Input:**
- `bases`: numbers, integers 0 to 9999, at most 6 items. `bases[s]` is the base of segment `s`.
- `limits`: numbers, integers 0 to 9999, at most 6 items, same length as `bases`. `limits[s]` is the length of segment `s`.
- `segments`: numbers, integers 0 to 9, at most 8 items. Segment number of each request.
- `offsets`: numbers, integers 0 to 9999, at most 8 items, same length as `segments`.

**Result:** a list with one entry per request: `{ segment, offset, physical, trap }`. `trap` is `null`, `"segment"` or `"offset"`.

**Conventions:** Let `m = len(bases)`. For request `i` with segment `s` and offset `d`:
- If `s >= m`: `trap = "segment"`, `physical = null`.
- Else if `d >= limits[s]`: `trap = "offset"`, `physical = null`. An offset equal to the limit is a trap, so a zero-length segment traps every offset.
- Else `trap = null`, `physical = bases[s] + d`.
- `segment` and `offset` are always reported as given.

**Worked example:** `bases = [1000, 6300]`, `limits = [600, 400]`, `segments = [0, 1, 1, 0]`, `offsets = [430, 10, 500, 600]` gives `[{segment:0,offset:430,physical:1430,trap:null}, {segment:1,offset:10,physical:6310,trap:null}, {segment:1,offset:500,physical:null,trap:"offset"}, {segment:0,offset:600,physical:null,trap:"offset"}]`.

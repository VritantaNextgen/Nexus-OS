# Hashing group: specification

This file is the contract for `site/algos/hashing.js`. A second implementer should be able to produce the same `result` for every input from this file alone.

## Common conventions

- **Keys** are integers from 0 to 99 unless an input says otherwise. Every key is non-negative, so `k mod m` is the remainder in `0 .. m-1`.
- **Indexing** is 0-based. Slots, bits, columns, rings and positions all start at 0.
- **mod** is the remainder for non-negative operands. **floor(a / b)** is the whole part of a divided by b (for non-negative a).
- **Duplicates:** in every table a key is stored once. A key already stored is skipped, so it does not count again. In the counting sketch, duplicates in `add` are counted on purpose.
- **Empty input:** an empty list means "do nothing". Results still have their full shape (for example, `m` empty chains, or `m` null slots).
- **Missing value:** `null` means "no answer" or "empty slot". Never use `undefined`.
- **Order:** keys are processed in the order given in the input list. Chains are kept in insertion order, oldest first, unless a rule says otherwise.
- **Output arrays** in results have fixed length: a table of size `m` always has `m` entries.
- **Rounding:** all values in these results are integers or booleans. No rounding applies.

---

## hash-chaining

Algorithm: separate chaining with `h(k) = k mod m`.

**Input:**
- `keys`: list of integers, 0 to 99, at most 12 items, may be empty. Inserted in order.
- `m`: integer, 1 to 12. Number of slots.
- `look`: list of integers, 0 to 99, at most 6 items, may be empty. Looked up in order after all inserts.

**Result:** `{ "buckets": [chain0, ..., chain(m-1)], "found": [bool, ...] }`
- `buckets` has exactly `m` entries. Each entry is a list of the keys in that chain, oldest first (the order they were appended). An empty chain is `[]`.
- `found` has one boolean per item of `look`, in the same order. `true` means the key is in the table.

**Conventions:**
- Insert: compute `s = k mod m`. If `k` is already in chain `s`, skip it. Otherwise append `k` to the end of chain `s`.
- Look up: compute `s = k mod m` and scan chain `s` from the front. The key is found if any entry equals it.
- Lookups do not change the table.
- Chains are never reordered.

**Worked example:** `keys = [12, 25, 7, 20, 14, 3]`, `m = 5`, `look = [20, 9]`.
- 12 mod 5 = 2: chain 2 = [12]. 25 mod 5 = 0: chain 0 = [25]. 7 mod 5 = 2: chain 2 = [12, 7]. 20 mod 5 = 0: chain 0 = [25, 20]. 14 mod 5 = 4: chain 4 = [14]. 3 mod 5 = 3: chain 3 = [3].
- Look up 20: slot 0, found. Look up 9: slot 4, chain is [14], not found.
- Result: `{"buckets": [[25, 20], [], [12, 7], [3], [14]], "found": [true, false]}`.

---

## linear-probing

Algorithm: open addressing with linear probing, deletion by tombstones. Home slot `h = k mod m`. Probe `i` is slot `(h + i) mod m` for `i = 0, 1, ..., m-1`. A slot holds an integer key, `null` (empty), or the tombstone `"T"`.

**Input:**
- `keys`: list of integers, 0 to 99, at most 8 items, may be empty. Inserted first, in order.
- `remove`: list of integers, 0 to 99, at most 3 items, may be empty. Deleted second, in order, after all `keys` are inserted.
- `later`: list of integers, 0 to 99, at most 3 items, may be empty. Inserted third, in order, after all deletes.
- `m`: integer, 1 to 12. Number of slots.

**Result:** `{ "slots": [...], "rejected": [...] }`
- `slots` has exactly `m` entries. Each is an integer key, `null`, or `"T"`.
- `rejected` lists, in the order they failed, the keys that could not be placed.

**Conventions:**

*Insert k:*
1. Set `h = k mod m`. Probe slots `(h + i) mod m` for `i = 0, 1, 2, ...`, up to `m` probes in total.
2. If the slot holds `k`: stop and skip `k`. It is already stored.
3. If the slot is `null` (empty): stop the search. The spot for `k` is the first tombstone seen during this search if there was one, otherwise this slot.
4. If the slot is `"T"` (a tombstone): remember the first tombstone seen, if none is remembered yet, and keep probing. The search must continue past tombstones, because `k` may be further along.
5. Otherwise the slot holds another key: keep probing.
6. If the search ends without an empty slot and without finding `k`, use the remembered tombstone if there is one. If there is none either, reject `k` (append it to `rejected`).
7. Put `k` in the chosen spot.

*Delete k:* probe from `h = k mod m` for at most `m` probes. Stop when the slot holds `k` (found), or when the slot is empty (not in the table). If found, write `"T"` into that slot. If not found, do nothing. Deleting never empties a slot.

*Order of operations:* all `keys` inserts, then all `remove` deletes, then all `later` inserts.

**Worked example:** `keys = [10, 17, 3]`, `m = 7`, `remove = [17]`, `later = [24]`.
- 10: home 3, slot 3 is empty, so slot 3 = 10.
- 17: home 3, slot 3 holds 10, so probe slot 4, which is empty, so slot 4 = 17.
- 3: home 3, slots 3 and 4 hold other keys, slot 5 is empty, so slot 5 = 3.
- Delete 17: home 3, slot 3 holds 10, slot 4 holds 17. Found in slot 4, so slot 4 = "T".
- Insert 24: home 3, slot 3 holds 10, slot 4 is "T" (remember it), slot 5 holds 3, slot 6 is empty, stop. Put 24 in the remembered tombstone, slot 4.
- Result: `{"slots": [null, null, null, 10, 24, 3, null], "rejected": []}`.

---

## quadratic-probing

Algorithm: open addressing, quadratic probing. Home slot `h = k mod m`. Probe `i` is slot `(h + i*i) mod m` for `i = 0, 1, ..., m-1`. No deletion.

**Input:**
- `keys`: list of integers, 0 to 99, at most 8 items, may be empty. Inserted in order.
- `m`: integer, 1 to 12. Number of slots.

**Result:** `{ "slots": [...], "rejected": [...] }`
- `slots` has exactly `m` entries: an integer key or `null`.
- `rejected` lists, in order, the keys that could not be placed.

**Conventions:**
- For each key `k` in order, probe `i = 0, 1, ..., m-1` (at most `m` probes), slot `s = (h + i*i) mod m`.
- If slot `s` holds `k`: skip `k` (stop).
- If slot `s` is `null`: put `k` there (stop).
- Otherwise try the next probe.
- If all `m` probes hit occupied slots holding other keys, `k` is rejected. Empty slots may still exist; the probes do not reach them.

**Worked example:** `keys = [0, 4, 8]`, `m = 4`.
- 0: home 0, empty, slot 0 = 0.
- 4: home 0 holds 0. Probe 1: (0 + 1) mod 4 = 1, empty, slot 1 = 4.
- 8: home 0. Probe 0: slot 0 holds 0. Probe 1: slot 1 holds 4. Probe 2: (0 + 4) mod 4 = 0, holds 0. Probe 3: (0 + 9) mod 4 = 1, holds 4. All 4 probes used, so 8 is rejected. Slots 2 and 3 stay empty but are never probed.
- Result: `{"slots": [0, 4, null, null], "rejected": [8]}`.

---

## double-hashing

Algorithm: open addressing, double hashing. First slot `h1 = k mod m`. Step `h2 = 1 + (k mod (m - 1))`, which is always between 1 and m-1. Probe `i` is slot `(h1 + i*h2) mod m` for `i = 0, 1, ..., m-1`. No deletion. `m` is at least 2.

**Input:**
- `keys`: list of integers, 0 to 99, at most 8 items, may be empty. Inserted in order.
- `m`: integer, 2 to 12. Number of slots.

**Result:** `{ "slots": [...], "rejected": [...] }`
- `slots` has exactly `m` entries: an integer key or `null`.
- `rejected` lists, in order, the keys that could not be placed.

**Conventions:**
- For each key `k` in order: compute `h1` and `h2` as above. Probe `i = 0, ..., m-1` with slot `s = (h1 + i*h2) mod m`.
- If slot `s` holds `k`: skip `k`. If slot `s` is `null`: put `k` there. Otherwise try the next probe.
- If all `m` probes fail, reject `k`.
- The table is not checked for primality. With a prime `m` every step visits all slots; with other `m` some slots may never be probed.

**Worked example:** `keys = [7, 14, 21]`, `m = 7`.
- 7: h1 = 0, slot 0 is empty, slot 0 = 7.
- 14: h1 = 0, h2 = 1 + (14 mod 6) = 3. Probe 0: slot 0 holds 7. Probe 1: (0 + 3) mod 7 = 3, empty, slot 3 = 14.
- 21: h1 = 0, h2 = 1 + (21 mod 6) = 4. Probe 0: slot 0 holds 7. Probe 1: (0 + 4) mod 7 = 4, empty, slot 4 = 21.
- Result: `{"slots": [7, null, null, 14, 21, null, null], "rejected": []}`.

---

## rehashing

Algorithm: separate chaining with growth. Start with `size = m` empty chains. Key slot is `k mod size`. After each new key is appended, if `n * 4 > 3 * size` (where `n` is the number of stored keys), the table doubles once.

**Input:**
- `keys`: list of integers, 0 to 99, at most 12 items, may be empty. Inserted in order.
- `m`: integer, 1 to 8. Starting size.

**Result:** `{ "size": S, "rehashes": R, "buckets": [chain0, ..., chain(S-1)] }`
- `size` is the final number of chains.
- `rehashes` is how many times the table doubled.
- `buckets` lists the keys in each chain, in order.

**Conventions:**
- For each key `k` in order: if `k` is already stored, skip it (`n` does not change). Otherwise `s = k mod size`, append `k` to chain `s`, and set `n = n + 1`.
- Check `n * 4 > 3 * size` with `size` before doubling. If true, rehash once: set `size = 2 * size`, make `size` empty chains, then visit the old chains in order of slot index (0 first), each chain front to back, and append each key to chain `key mod size` of the new table.
- The check is done only once per insert, after the append. A single doubling always brings the load under the limit for this input range, so no second rehash is needed.
- Rehashing never drops keys and never reorders the keys within the same new chain beyond the rule above.

**Worked example:** `keys = [10, 20, 30, 40, 50, 60]`, `m = 4`.
- 10 goes to chain 2; 20 to chain 0; 30 to chain 2. n = 3, and 3 * 4 = 12 is not more than 3 * 4 = 12.
- 40 goes to chain 0 (chain 0 is now [20, 40]). n = 4, and 4 * 4 = 16 is more than 12, so rehash.
- size becomes 8. Old chains in order: chain 0 = [20, 40], chain 2 = [10, 30]. 20 goes to 4, 40 to 0, 10 to 2, 30 to 6.
- 50 goes to chain 2 (n = 5, 20 is not more than 24). 60 goes to chain 4 (n = 6, 24 is not more than 24).
- Result: `{"size": 8, "rehashes": 1, "buckets": [[40], [], [10, 50], [], [20, 60], [], [30], []]}`.

---

## cuckoo-hashing

Algorithm: cuckoo hashing with two tables, `T1` and `T2`, each of `m` slots. Two home functions: `h1(k) = k mod m` for table 1 and `h2(k) = floor(k / m) mod m` for table 2. Each key is stored in exactly one of its two homes.

**Input:**
- `keys`: list of integers, 0 to 99, at most 8 items, may be empty. Inserted in order.
- `m`: integer, 1 to 8. Slots in each table.

**Result:** `{ "t1": [...], "t2": [...], "failed": [...] }`
- `t1` and `t2` each have exactly `m` entries: an integer key or `null`.
- `failed` lists, in order, keys that could not be inserted.

**Conventions:**
- Insert `k`:
  1. If `T1[h1(k)] = k` or `T2[h2(k)] = k`, skip `k`.
  2. Set `x = k`, `t = 1`, and `evictions = 0`. Record each change to a slot so it can be undone.
  3. Let `s = h_t(x)`. If `T_t[s]` is `null`, store `x` there. Insert done.
  4. Otherwise let `y` be the key in `T_t[s]`. Store `x` in `T_t[s]`, record the change, and add 1 to `evictions`. Set `x = y` and switch `t` to the other table. Go to step 3.
  5. Check the limit right after each eviction in step 4, before any further placement. If `evictions` has reached `LIMIT = 2 * m`, stop at once, undo every recorded change in reverse order (so every slot is back to its earlier value), and append `k` to `failed`. Insert not done. The `2m`-th eviction is the last move allowed, so the insert fails at that point even if the evicted key would have found an empty slot next.
- Only the eviction step checks the limit. A key that is placed without any eviction never fails.
- Deduplication uses only the two home slots, so a stored key is always found there.

**Worked example:** `keys = [0, 3, 6, 1]`, `m = 3`.
- 0: h1 = 0, T1[0] empty, T1[0] = 0.
- 3: h1 = 0 holds 0. Evict 0: T1[0] = 3. Key 0 goes to table 2, h2(0) = 0, T2[0] empty, T2[0] = 0.
- 6: h1 = 0 holds 3. Evict 3: T1[0] = 6. Key 3 goes to table 2, h2(3) = floor(3/3) mod 3 = 1, empty, T2[1] = 3.
- 1: h1 = 1, T1[1] empty, T1[1] = 1.
- Result: `{"t1": [6, 1, null], "t2": [0, 3, null], "failed": []}`.

A failing case: `keys = [0, 2, 4, 6]`, `m = 2`, `LIMIT = 4`. After 0, 2 and 4 the tables are T1 = [4, null] and T2 = [0, 2]. Inserting 6 evicts 4, then 0, then 6, then 2: four evictions reach LIMIT. All four moves are undone, so the tables are T1 = [4, null], T2 = [0, 2], and `failed = [6]`.

---

## bloom-filter

Algorithm: Bloom filter with `k` hash functions over `m` bits, using double hashing. For integer key `x`: `h1(x) = x mod m` and `h2(x) = 1 + (x mod (m - 1))`. Bit positions are `p_i(x) = (h1(x) + i * h2(x)) mod m` for `i = 0, 1, ..., k-1`. `m` is at least 2.

**Input:**
- `m`: integer, 2 to 30. Number of bits.
- `k`: integer, 1 to 5. Number of hash functions.
- `insert`: list of integers, 0 to 99, at most 8 items, may be empty.
- `check`: list of integers, 0 to 99, at most 8 items, may be empty.

**Result:** `{ "bits": [...], "maybe": [...] }`
- `bits` has exactly `m` entries, each 0 or 1, after all inserts.
- `maybe` has one boolean per item of `check`, in order. `true` means "maybe in the set"; `false` means "definitely not in the set".

**Conventions:**
- Start with all bits 0.
- Insert: for each key in `insert` order, for `i = 0 .. k-1`, set bit `p_i(x)` to 1.
- Check: for each key in `check` order, test `p_0(x)`, `p_1(x)`, ... in order. If a tested bit is 0, the answer is `false` and testing stops. If all `k` bits are 1, the answer is `true`.
- Inserts happen before any checks. Checks never change bits.
- The `false` answer is always right for a key that was not inserted; a `true` answer for a key that was never inserted is a false positive, which is allowed.

**Worked example:** `m = 10`, `k = 2`, `insert = [3, 12]`, `check = [3, 13, 7, 22]`.
- Insert 3: h1 = 3, h2 = 1 + (3 mod 9) = 4. Bits 3 and (3 + 4) mod 10 = 7 are set.
- Insert 12: h1 = 2, h2 = 1 + (12 mod 9) = 4. Bits 2 and 6 are set.
- So bits are 1 at positions 2, 3, 6, 7 only: `[0, 0, 1, 1, 0, 0, 1, 1, 0, 0]`.
- Check 3: bits 3 and 7 are both 1, so `true`.
- Check 13: h1 = 3, h2 = 1 + (13 mod 9) = 5. Bit 3 is 1, bit (3 + 5) mod 10 = 8 is 0, so `false`.
- Check 7: h1 = 7, h2 = 1 + (7 mod 9) = 8. Bit 7 is 1, bit (7 + 8) mod 10 = 5 is 0, so `false`.
- Check 22: h1 = 2, h2 = 1 + (22 mod 9) = 5. Bits 2 and (2 + 5) mod 10 = 7 are both 1, so `true` (a false positive: 22 was never inserted).
- Result: `{"bits": [0, 0, 1, 1, 0, 0, 1, 1, 0, 0], "maybe": [true, false, false, true]}`.

---

## consistent-hashing

Algorithm: consistent hashing on a ring of `R` positions. A server or key with integer id `x` sits at position `pos(x) = x mod R`. A key's owner is the first server at or after its position going clockwise (increasing positions), wrapping to the first server if none is at or after it.

**Input:**
- `ring`: integer, 2 to 24. Number of positions `R`.
- `servers`: list of integers, 0 to 99, at most 6 items, may be empty. Server ids.
- `keys`: list of integers, 0 to 99, at most 10 items, may be empty.
- `remove`: list of integers, 0 to 99, at most 3 items, may be empty. Servers that leave together.

**Result:** `{ "owners": [...], "moved": M }`
- `owners` has one entry per item of `keys`, in the same order. Each entry is the id of the owning server after all removals, or `null` if there are no servers.
- `moved` is the number of keys whose owner after removal differs from their owner before removal. It counts once per item of `keys`: if a key appears twice in `keys` and changes owner, both copies count, so `moved` can be larger than the number of distinct keys that moved.

**Conventions:**
- Servers are the distinct ids in `servers`. A duplicate id is ignored.
- Sort the servers by `(pos, id)`, ascending. Equal positions are ordered by smaller id first.
- Owner of key `k`: let `p = pos(k)`. Take the first server in the sorted list with position `>= p`. If there is none, take the first server in the sorted list. If there are no servers, the owner is `null`.
- Removal: all ids in `remove` leave at once. An id in `remove` that is not on the ring is ignored. Owners are then recomputed with the remaining servers.
- `before` owners use all servers in `servers`; `after` owners use the servers left after removal. `moved` counts keys where `before` and `after` differ.

**Worked example:** `ring = 12`, `servers = [2, 6, 10]`, `keys = [0, 1, 3, 5, 7, 9, 11, 4]`, `remove = [6]`.
- Before removal: 0 goes to 2, 1 to 2, 3 to 6, 5 to 6, 7 to 10, 9 to 10, 11 wraps to 2 (nothing at or after 11), 4 to 6.
- After removing 6: 0 to 2, 1 to 2, 3 to 10, 5 to 10, 7 to 10, 9 to 10, 11 wraps to 2, 4 to 10.
- Keys 3, 5 and 4 changed owner, so `moved = 3`.
- Result: `{"owners": [2, 2, 10, 10, 10, 10, 2, 10], "moved": 3}`.

---

## count-min-sketch

Algorithm: count-min sketch with `d` rows (`depth`) and `w` columns (`width`). Row `i` (0-based) uses the hash `h_i(x) = ((2i + 1) * x + 3i) mod w`. The table starts with all counters 0.

**Input:**
- `width`: integer, 1 to 8. Columns `w`.
- `depth`: integer, 1 to 4. Rows `d`.
- `add`: list of integers, 0 to 99, at most 12 items, may be empty. Each item is one occurrence, so duplicates count again.
- `query`: list of integers, 0 to 99, at most 6 items, may be empty.

**Result:** `{ "table": [[...w counters...], ...d rows], "estimates": [...] }`
- `table` has `d` rows of `w` counters each, after all adds.
- `estimates` has one integer per item of `query`, in order.

**Conventions:**
- Adds happen first, in `add` order. Each add increments `table[i][h_i(x)]` by 1 for every row `i`.
- Queries happen after all adds. The estimate for `x` is the minimum of `table[i][h_i(x)]` over all rows `i`.
- Queries never change the table.
- Estimates are never below the true count of `x`, and may be above it when other items share a counter.

**Worked example:** `width = 4`, `depth = 2`, `add = [5, 5, 9]`, `query = [5, 13, 2]`.
- Row 0: h0(x) = x mod 4. Row 1: h1(x) = (3x + 3) mod 4.
- Add 5: row 0 column 1, row 1 column (15 + 3) mod 4 = 2.
- Add 5 again: row 0 column 1 becomes 2, row 1 column 2 becomes 2.
- Add 9: row 0 column 1 becomes 3; row 1 column (27 + 3) mod 4 = 2 becomes 3.
- Table: row 0 = `[0, 3, 0, 0]`, row 1 = `[0, 0, 3, 0]`.
- Estimate 5: row 0 column 1 = 3, row 1 column 2 = 3, minimum 3.
- Estimate 13: row 0 column 1 = 3, row 1 column (39 + 3) mod 4 = 2 = 3, minimum 3 (an over-count; 13 was never added).
- Estimate 2: row 0 column 2 = 0, minimum 0.
- Result: `{"table": [[0, 3, 0, 0], [0, 0, 3, 0]], "estimates": [3, 3, 0]}`.

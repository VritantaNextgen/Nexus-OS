# Algorithm catalogue gap audit: systems (os, net, db)

Scope: os, net and db entries of `docs/algo_catalogue.json` (318 entries in total).

## Sources and verification status

| Key | Source | Status in this run |
|---|---|---|
| OSTEP | Operating Systems: Three Easy Pieces, table of contents | Fetched and read |
| RAM | Ramakrishnan and Gehrke, Database Management Systems, table of contents | Fetched and read |
| KR | Kurose and Ross, Computer Networking: A Top-Down Approach | Fetched the publisher-style overview only; no chapter list retrieved, so KR items are marked unverified |
| PH | Patterson and Hennessy, Computer Organization and Design | Search results only; no table of contents retrieved, so PH items are unverified |
| OSC | Silberschatz et al., Operating System Concepts | Not retrieved; cited from standard coverage, unverified |
| GfG | GeeksforGeeks OS/CN/DBMS/COA topic lists | Search results only, unverified |

Any "unverified" source tag means the item is based on standard coverage and must be confirmed before it is added to the catalogue.

## 1. Missing algorithms and procedures

Priority: `must` = a standard exam or textbook procedure students work through step by step. `should` = a common topic that adds clear coverage.

### must (8)

| id | name | skill | view | priority | sources |
|---|---|---|---|---|---|
| os-eat-page-fault | Effective access time with page faults | os.memory | table | must | OSTEP ch. 21-22 (fetched); OSC (unverified) |
| os-test-and-set-lock | Spinlock with test-and-set | os.sync | table | must | OSTEP 28.7 (fetched) |
| os-disk-access-time | Disk access time: seek, rotation, transfer | os.fs_admin | table | must | OSTEP 37.3-37.4 (fetched) |
| cpu-amat-multilevel | Multi-level cache average memory access time | net.cpu | table | must | PH (unverified); GfG (unverified) |
| net-ipv4-fragment | IPv4 fragmentation and reassembly (MTU, offset, MF flag) | net.addressing | table | must | KR network layer (unverified) |
| db-sql-eval-order | SQL evaluation order: FROM, WHERE, GROUP BY, HAVING, SELECT, ORDER BY | db.sql | table | must | RAM ch. 5 (fetched) |
| db-er-to-relational | ER-to-relational mapping (entities, relationships, weak entities) | db.model | table | must | RAM 3.5 (fetched) |
| db-bplus-delete | B+ tree delete with redistribution and merge | db.index | tree | must | RAM 9.6 (fetched) |

Note: db.sql and db.model have no entries in the catalogue at all. Both of these must items fill that gap.

### should (28)

| id | name | skill | view | priority | sources |
|---|---|---|---|---|---|
| os-process-states | Process state transitions (new, ready, running, waiting, terminated) | os.process | graph | should | OSC (unverified); OSTEP process chapter (not in fetched excerpt) |
| os-stride | Stride scheduling (seeded tickets) | os.sched | gantt | should | OSTEP 9.6 (fetched) |
| os-cfs-vruntime | Completely Fair Scheduler: virtual runtime order | os.sched | gantt | should | OSTEP 9.7 (fetched) |
| os-enhanced-clock | Clock with dirty-bit preference | os.replace | table | should | OSTEP 22.9 (fetched) |
| os-inverted-page-table | Inverted page table lookup | os.memory | table | should | OSTEP 20.4 (fetched) |
| os-bakery | Lamport's bakery algorithm | os.sync | table | should | OSC (unverified); not in OSTEP TOC |
| os-raid-parity | RAID 4 and 5 parity and small-write update | os.fs_admin | table | should | OSTEP 38.6-38.7 (fetched) |
| os-free-space | Free-space management: bitmap and free list | os.fs_admin | array | should | OSTEP 17.1-17.5 (fetched) |
| os-fat-chain | FAT file block chain traversal | os.fs_admin | array | should | OSC (unverified) |
| os-rag | Resource allocation graph cycle check (single instance) | os.deadlock | graph | should | OSC (unverified) |
| os-condvar-buffer | Bounded buffer with condition variables | os.sync | table | should | OSTEP 30.2 (fetched) |
| os-wal-journal | Write-ahead journaling and crash replay | os.fs_admin | table | should | OSTEP 42.3 (fetched) |
| cpu-carry-lookahead | Carry-lookahead adder (generate and propagate) | net.cpu | table | should | PH (unverified) |
| cpu-nonrestoring-division | Non-restoring division | net.cpu | table | should | PH (unverified) |
| cpu-float-add | Floating-point addition: align, add, normalise | net.cpu | table | should | PH (unverified) |
| net-tcp-rto | RTT estimation and retransmission timeout | net.transport | table | should | KR transport (unverified) |
| net-dhcp-dora | DHCP discover, offer, request, acknowledge exchange | net.app | graph | should | KR application layer (unverified) |
| net-bgp-path | BGP best-path selection | net.routing | table | should | KR network layer (unverified) |
| net-split-horizon | Split horizon and poison reverse | net.routing | table | should | KR network layer (unverified) |
| net-shannon | Shannon capacity and Nyquist rate | net.physical | table | should | KR physical layer (unverified) |
| net-csma-ca | CSMA/CA with random backoff (Wi-Fi) | net.physical | table | should | KR link layer, multiple access (described in fetched overview; algorithm itself unverified) |
| db-fd-closure-set | Closure of a set of functional dependencies | db.normal | table | should | RAM 15.4.1 (fetched) |
| db-dep-preserving | Dependency-preserving test for a decomposition | db.normal | table | should | RAM ch. 15 (excerpt, not confirmed) |
| db-4nf | 4NF decomposition by multivalued dependencies | db.normal | tree | should | RAM 15.8.2 (fetched) |
| db-linear-hashing | Linear hashing (round-robin splits) | db.index | array | should | RAM 10.3 (fetched) |
| db-join-order-dp | Join ordering by dynamic programming (System R style) | db.algebra | table | should | RAM 14.4.2 (fetched) |
| db-checkpoint | Checkpointing and log truncation | db.txn | table | should | RAM 20.1.4 (fetched) |
| db-shadow-paging | Shadow paging (copy-on-write pages) | db.txn | table | should | standard coverage (unverified) |

Count: 8 must and 28 should, 36 items in total.

## 2. Catalogue entries to fix

1. **Coverage gaps by skill.** db.sql and db.model have zero entries. Under os.process only fork-tree exists, and it is a demonstration rather than an algorithm. The group "os-sync-disk" holds deadlock, synchronisation, disk, file-system and process entries, so it is a grab-bag and should be split.
2. **timestamp-ordering** (db.locking): timestamp ordering is non-locking concurrency control. Move it to db.isolation or db.txn.
3. **external-sort** (db.index): this is query-processing sorting. Move it to db.algebra.
4. **external-merge** (dsa.sorting) overlaps **external-sort** (db) and **k-way-merge** (dsa.heaps). Rename external-merge to something like "K-way merge of sorted runs (in memory)" and cross-link it to external-sort.
5. **two-phase-locking** name: "Two-phase locking schedule" describes a protocol, not a schedule. Rename it "Two-phase locking (growing and shrinking phases)". The name also collides with OSTEP's "two-phase locks" (spin, then sleep). Disambiguate the two.
6. **mem-fit** name bundles four policies (first, best, worst, next fit). Split it into four entries, or rename it so the bundling is explicit.
7. **disk-look** name bundles LOOK and C-LOOK. Split it. The disk-scheduling entries all use the graph view, but a head-position timeline fits gantt or array better. Consider changing disk-fcfs, disk-sstf, disk-scan, disk-cscan and disk-look to gantt.
8. **wait-for-graph** (os.deadlock) is the same mechanism as database deadlock detection. Add a cross-reference to db.locking, or add a db entry.
9. **belady-anomaly** is a property of FIFO demonstrated on a reference string, not a separate algorithm. Keep it as a variant of page-fifo, or rename it "Belady's anomaly demo (FIFO, 3 vs 4 frames)".
10. **working-set** is a model, not an algorithm. Rename it "Working set model (window size delta)".
11. **arp** is filed under net.switching, but ARP is address resolution. Move it to net.addressing.
12. **longest-prefix** is filed under net.routing but sits in group net-bits, which otherwise holds addressing and bit-level encodings. Move it to a routing group.
13. **undo-redo-recovery** overlaps **aries**. Keep one as the concept and the other as the full procedure, or merge them.
14. **buddy-allocator** and **first-fit-alloc** are OS memory allocators, but they are filed under prog.heap. They are defensible there, but os.memory fits better. Consider moving them.
15. **fork-tree** is a demonstration of process creation, not an algorithm. Keep it only if the process skill needs an entry, and consider replacing it with the os-process-states entry above.
16. **amdahl** and **kmap** are a formula and a logic-minimisation procedure. Both are acceptable under net.cpu, but amdahl is a calculation and is better labelled that way.

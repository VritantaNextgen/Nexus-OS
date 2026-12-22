#!/usr/bin/env python3
"""Writes docs/algo_catalogue.json: every algorithm the Algorithm Lab must have, by group.
Each line: id | name | skill | view. Groups are the unit of work: one module file site/algos/<group>.js
and one reference file tools/algo_ref/<group>.py each."""
import json, os
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
G = {}
G["examples"] = """bubble-sort|Bubble sort|dsa.sorting|array
bfs|Breadth-first search (BFS)|dsa.graphs|graph
n-queens|N-queens (backtracking)|dsa.paradigms|grid
lcs|Longest common subsequence (LCS)|dsa.paradigms|table
bst-insert|Binary search tree insert|dsa.trees|tree
fcfs|First-come, first-served (FCFS) scheduling|os.sched|gantt"""
G["sort-basic"] = """selection-sort|Selection sort|dsa.sorting|array
insertion-sort|Insertion sort|dsa.sorting|array
shell-sort|Shell sort (gap sequence n/2, n/4, ..., 1)|dsa.sorting|array
cocktail-sort|Cocktail shaker sort|dsa.sorting|array
comb-sort|Comb sort|dsa.sorting|array
odd-even-sort|Odd-even transposition sort|dsa.sorting|array
gnome-sort|Gnome sort|dsa.sorting|array
cycle-sort|Cycle sort (fewest writes)|dsa.sorting|array
binary-insertion-sort|Binary insertion sort|dsa.sorting|array"""
G["sort-advanced"] = """merge-sort|Merge sort (top-down)|dsa.sorting|array
merge-sort-bottom-up|Merge sort (bottom-up)|dsa.sorting|array
quicksort-lomuto|Quicksort (Lomuto partition)|dsa.sorting|array
quicksort-hoare|Quicksort (Hoare partition)|dsa.sorting|array
quicksort-3way|Three-way quicksort (Dutch national flag)|dsa.sorting|array
heap-sort|Heap sort|dsa.sorting|array
counting-sort|Counting sort|dsa.sorting|array
radix-sort-lsd|Radix sort (LSD, base 10)|dsa.sorting|array
bucket-sort|Bucket sort|dsa.sorting|array
quickselect|Quickselect (k-th smallest)|dsa.sorting|array
external-merge|K-way merge of sorted runs (external sorting)|dsa.sorting|array"""
G["search"] = """linear-search|Linear search|dsa.complexity|array
binary-search|Binary search|dsa.complexity|array
lower-upper-bound|Lower bound and upper bound (binary search variants)|dsa.complexity|array
jump-search|Jump search|dsa.complexity|array
interpolation-search|Interpolation search|dsa.complexity|array
exponential-search|Exponential search|dsa.complexity|array
ternary-search|Ternary search on a unimodal array|dsa.complexity|array
two-pointer-pair-sum|Two pointers: pair with a target sum|dsa.linear|array
sliding-window|Sliding window: best sum of k in a row|dsa.linear|array
kadane|Kadane's maximum subarray|dsa.paradigms|array
prefix-sums|Prefix sums and range queries|dsa.linear|array
majority-vote|Boyer-Moore majority vote|dsa.linear|array
isqrt-binary|Integer square root by binary search|dsa.complexity|array"""
G["linear"] = """stack-ops|Stack push and pop|dsa.linear|array
circular-queue|Circular queue (ring buffer)|dsa.linear|array
deque-ops|Double-ended queue|dsa.linear|array
balanced-brackets|Balanced brackets with a stack|dsa.linear|array
shunting-yard|Infix to postfix (shunting yard)|dsa.linear|array
postfix-eval|Evaluate a postfix expression|dsa.linear|array
linked-list-reverse|Reverse a singly linked list|dsa.linear|graph
floyd-cycle|Floyd cycle detection (tortoise and hare)|dsa.linear|graph
merge-sorted-lists|Merge two sorted linked lists|dsa.linear|array
next-greater|Next greater element (monotonic stack)|dsa.linear|array
lru-cache|LRU cache (hash map + doubly linked list)|dsa.linear|array
sparse-matrix|Sparse matrix as triplets (add two matrices)|dsa.linear|table"""
G["hashing"] = """hash-chaining|Hash table with separate chaining|dsa.hashing|array
linear-probing|Open addressing: linear probing (with delete tombstones)|dsa.hashing|array
quadratic-probing|Open addressing: quadratic probing|dsa.hashing|array
double-hashing|Open addressing: double hashing|dsa.hashing|array
rehashing|Load factor and rehashing|dsa.hashing|array
bloom-filter|Bloom filter|dsa.hashing|array
cuckoo-hashing|Cuckoo hashing|dsa.hashing|array
consistent-hashing|Consistent hashing ring|swe.design|graph
count-min-sketch|Count-min sketch|dsa.hashing|table"""
G["strings"] = """naive-match|Naive string matching|dsa.hashing|array
kmp|Knuth-Morris-Pratt (KMP) search|dsa.hashing|array
rabin-karp|Rabin-Karp rolling hash search|dsa.hashing|array
horspool|Boyer-Moore-Horspool search|dsa.hashing|array
z-algorithm|Z-algorithm|dsa.hashing|array
longest-palindrome|Longest palindromic substring (expand around centre)|dsa.hashing|array
trie|Trie insert and prefix search|dsa.trees|tree
aho-corasick|Aho-Corasick multi-pattern search|dsa.hashing|tree
anagram-check|Anagram check by counting|dsa.hashing|array
suffix-array|Suffix array (naive sort)|dsa.hashing|table"""
G["trees"] = """bst-search|Binary search tree search|dsa.trees|tree
bst-delete|Binary search tree delete (three cases)|dsa.trees|tree
tree-traversals|Tree traversals: pre-, in-, post- and level-order|dsa.trees|tree
avl-insert|AVL tree insert with rotations|dsa.trees|tree
red-black-insert|Red-black tree insert|dsa.trees|tree
b-tree-insert|B-tree insert (with splits)|dsa.trees|tree
segment-tree|Segment tree: range sum and point update|dsa.trees|tree
fenwick-tree|Fenwick (binary indexed) tree|dsa.trees|array
lca|Lowest common ancestor|dsa.trees|tree
union-find|Union-find (by rank, path compression)|dsa.trees|graph
expression-tree|Expression tree build and evaluate|dsa.trees|tree
tree-height-diameter|Tree height and diameter|dsa.trees|tree"""
G["heaps"] = """heap-insert|Binary heap insert (sift up)|dsa.heaps|tree
heap-extract|Binary heap extract-min (sift down)|dsa.heaps|tree
build-heap|Build a heap in O(n) (Floyd)|dsa.heaps|tree
k-way-merge|Merge k sorted lists with a heap|dsa.heaps|array
top-k|Top k largest with a min-heap|dsa.heaps|array
running-median|Running median with two heaps|dsa.heaps|array
heap-decrease-key|Indexed priority queue: decrease-key|dsa.heaps|tree
dary-heap|d-ary heap insert and extract|dsa.heaps|tree"""
G["graphs-paths"] = """dfs|Depth-first search (DFS)|dsa.graphs|graph
connected-components|Connected components|dsa.graphs|graph
bipartite-check|Bipartite check (two-colouring)|dsa.graphs|graph
cycle-directed|Cycle detection in a directed graph (three colours)|dsa.graphs|graph
topo-kahn|Topological sort (Kahn's algorithm)|dsa.graphs|graph
topo-dfs|Topological sort (DFS finish order)|dsa.graphs|graph
dijkstra|Dijkstra's shortest paths|dsa.graphs|graph
bellman-ford|Bellman-Ford (with negative-cycle check)|dsa.graphs|graph
floyd-warshall|Floyd-Warshall all-pairs shortest paths|dsa.graphs|table
astar-grid|A* search on a grid|dsa.graphs|grid
grid-bfs|Shortest path in a maze (grid BFS)|dsa.graphs|grid
flood-fill|Flood fill|dsa.graphs|grid
zero-one-bfs|0-1 BFS (deque)|dsa.graphs|graph"""
G["graphs-advanced"] = """prim|Prim's minimum spanning tree|dsa.graphs|graph
kruskal|Kruskal's minimum spanning tree|dsa.graphs|graph
tarjan-scc|Tarjan's strongly connected components|dsa.graphs|graph
kosaraju|Kosaraju's strongly connected components|dsa.graphs|graph
bridges-articulation|Bridges and articulation points|dsa.graphs|graph
hierholzer|Euler path or circuit (Hierholzer)|dsa.graphs|graph
edmonds-karp|Maximum flow (Edmonds-Karp)|dsa.graphs|graph
bipartite-matching|Maximum bipartite matching (augmenting paths)|dsa.graphs|graph
greedy-coloring|Greedy graph colouring|dsa.graphs|graph
held-karp|Travelling salesman (Held-Karp dynamic programming)|dsa.graphs|table
hamiltonian-path|Hamiltonian path (backtracking)|dsa.graphs|graph
min-cut|Minimum s-t cut from a max flow|dsa.graphs|graph"""
G["dp"] = """fibonacci-dp|Fibonacci: memoisation versus tabulation|dsa.paradigms|array
coin-change-min|Coin change: fewest coins|dsa.paradigms|array
coin-change-ways|Coin change: number of ways|dsa.paradigms|array
knapsack-01|0/1 knapsack|dsa.paradigms|table
knapsack-unbounded|Unbounded knapsack|dsa.paradigms|array
lis|Longest increasing subsequence (O(n log n), patience)|dsa.paradigms|array
edit-distance|Edit distance (Levenshtein)|dsa.paradigms|table
matrix-chain|Matrix chain multiplication|dsa.paradigms|table
rod-cutting|Rod cutting|dsa.paradigms|array
subset-sum|Subset sum|dsa.paradigms|table
longest-palindromic-subsequence|Longest palindromic subsequence|dsa.paradigms|table
word-break|Word break|dsa.paradigms|array
catalan|Catalan numbers|dsa.paradigms|array
grid-paths|Unique paths in a grid with blocked cells|dsa.paradigms|grid
egg-drop|Egg drop (minimum trials)|dsa.paradigms|table"""
G["greedy-dc"] = """activity-selection|Activity selection|dsa.paradigms|gantt
fractional-knapsack|Fractional knapsack|dsa.paradigms|table
job-sequencing|Job sequencing with deadlines|dsa.paradigms|array
merge-intervals|Merge overlapping intervals|dsa.paradigms|gantt
min-platforms|Minimum meeting rooms (interval partitioning)|dsa.paradigms|gantt
huffman|Huffman coding|dsa.paradigms|tree
sudoku|Sudoku solver (backtracking)|dsa.paradigms|grid
subsets|All subsets (backtracking)|dsa.paradigms|tree
permutations|All permutations (backtracking)|dsa.paradigms|tree
combination-sum|Combination sum (backtracking with pruning)|dsa.paradigms|tree
tower-of-hanoi|Tower of Hanoi|dsa.paradigms|array
closest-pair|Closest pair of points (divide and conquer)|dsa.paradigms|graph
karatsuba|Karatsuba multiplication|dsa.paradigms|tree
fast-power|Fast exponentiation (square and multiply)|dsa.paradigms|table
maze-backtracking|Maze solving by backtracking|dsa.paradigms|grid"""
G["math-geometry"] = """gcd-euclid|Euclid's greatest common divisor|dsa.paradigms|table
extended-euclid|Extended Euclid and modular inverse|dsa.paradigms|table
sieve|Sieve of Eratosthenes|dsa.paradigms|grid
miller-rabin|Miller-Rabin primality test (fixed bases)|dsa.paradigms|table
prime-factorization|Prime factorisation by trial division|dsa.paradigms|table
pascal-triangle|Binomial coefficients (Pascal's triangle)|dsa.paradigms|table
fisher-yates|Fisher-Yates shuffle (seeded)|dsa.paradigms|array
reservoir-sampling|Reservoir sampling (seeded)|dsa.paradigms|array
convex-hull|Convex hull (monotone chain)|dsa.paradigms|graph
segment-intersection|Line segment intersection (orientation test)|dsa.paradigms|graph
point-in-polygon|Point in polygon (ray casting)|dsa.paradigms|graph
newton-sqrt|Newton's method for square roots|dsa.complexity|table
horner|Horner's rule for polynomials|dsa.complexity|table
bit-count|Counting set bits (Kernighan)|prog.types|array
game-of-life|Conway's Game of Life|dsa.paradigms|grid"""
G["prog-memory"] = """base-conversion|Number base conversion (repeated division)|prog.types|table
twos-complement|Two's complement and overflow|prog.types|array
float-ieee754|IEEE 754 single-precision encoding|prog.types|array
first-fit-alloc|Heap allocator: first fit with coalescing|prog.heap|array
buddy-allocator|Buddy memory allocator|prog.heap|tree
mark-sweep|Mark-and-sweep garbage collection|prog.heap|graph
ref-counting|Reference counting (and why cycles leak)|prog.heap|graph
call-stack-recursion|Call stack during recursion (factorial)|prog.control|array
vtable-dispatch|Virtual method dispatch through a vtable|prog.poly|table
c3-linearization|Method resolution order (C3 linearization)|prog.poly|graph
race-interleaving|Lost update: interleaving two threads|prog.concurrency|table
mutex-schedule|Mutex: threads queued on a lock|prog.concurrency|gantt"""
G["os-sched"] = """sjf|Shortest job first (non-preemptive)|os.sched|gantt
srtf|Shortest remaining time first (preemptive SJF)|os.sched|gantt
priority-np|Priority scheduling (non-preemptive)|os.sched|gantt
priority-p|Priority scheduling (preemptive)|os.sched|gantt
round-robin|Round robin|os.sched|gantt
mlfq|Multilevel feedback queue|os.sched|gantt
hrrn|Highest response ratio next|os.sched|gantt
edf|Earliest deadline first (real time)|os.sched|gantt
rate-monotonic|Rate-monotonic scheduling|os.sched|gantt
lottery|Lottery scheduling (seeded)|os.sched|gantt"""
G["os-memory"] = """page-fifo|Page replacement: FIFO|os.replace|table
page-lru|Page replacement: LRU|os.replace|table
page-optimal|Page replacement: Optimal (Belady)|os.replace|table
page-clock|Page replacement: Clock (second chance)|os.replace|table
page-lfu|Page replacement: LFU|os.replace|table
belady-anomaly|Belady's anomaly (FIFO with 3 and 4 frames)|os.replace|table
working-set|Working set|os.replace|table
mem-fit|Contiguous allocation: first, best, worst and next fit|os.memory|array
address-translation|Paging: logical to physical address|os.memory|table
tlb-lookup|TLB lookup and effective access time|os.memory|table
multilevel-paging|Two-level page table walk|os.memory|table
segmentation|Segmentation address translation|os.memory|table"""
G["os-sync-disk"] = """bankers-safety|Banker's algorithm: safety check|os.deadlock|table
bankers-request|Banker's algorithm: resource request|os.deadlock|table
deadlock-detection|Deadlock detection (multiple instances)|os.deadlock|table
wait-for-graph|Wait-for graph cycle detection|os.deadlock|graph
peterson|Peterson's algorithm (two threads)|os.sync|table
producer-consumer|Producer-consumer with semaphores|os.sync|array
dining-philosophers|Dining philosophers (resource ordering)|os.sync|graph
readers-writers|Readers-writers lock|os.sync|gantt
disk-fcfs|Disk scheduling: FCFS|os.fs_admin|graph
disk-sstf|Disk scheduling: SSTF|os.fs_admin|graph
disk-scan|Disk scheduling: SCAN (elevator)|os.fs_admin|graph
disk-cscan|Disk scheduling: C-SCAN|os.fs_admin|graph
disk-look|Disk scheduling: LOOK and C-LOOK|os.fs_admin|graph
inode-blocks|Inode direct and indirect block lookup|os.fs_admin|tree
fork-tree|Process tree from repeated fork()|os.process|tree"""
G["net-bits"] = """subnet-calc|Subnet calculator (network, broadcast, hosts)|net.addressing|array
vlsm|VLSM allocation|net.addressing|table
supernet|Route summarisation (supernetting)|net.addressing|array
longest-prefix|Longest prefix match|net.routing|table
ipv4-checksum|Internet checksum (one's complement)|net.layers|array
crc|CRC by polynomial long division|net.layers|table
hamming-code|Hamming(7,4) encode and correct|net.layers|array
parity|Parity bits (even, odd, two-dimensional)|net.layers|table
bit-stuffing|Bit stuffing (HDLC)|net.layers|array
byte-stuffing|Byte stuffing (escape bytes)|net.layers|array
line-coding|Line coding: NRZ, Manchester, differential Manchester|net.physical|table
ipv6-compress|IPv6 address compression|net.addressing|array"""
G["net-protocols"] = """distance-vector|Distance-vector routing (rounds of updates)|net.routing|table
link-state|Link-state routing (SPF table)|net.routing|graph
stop-and-wait|Stop-and-wait ARQ|net.transport|table
go-back-n|Go-Back-N ARQ|net.transport|table
selective-repeat|Selective Repeat ARQ|net.transport|table
tcp-congestion|TCP congestion control (slow start, AIMD, fast recovery)|net.transport|table
tcp-handshake|TCP connection: handshake and teardown states|net.transport|table
csma-cd-backoff|CSMA/CD binary exponential backoff (seeded)|net.physical|table
spanning-tree|Spanning tree protocol: root bridge and port roles|net.switching|graph
mac-learning|Switch MAC learning and flooding|net.switching|table
arp|ARP resolution and cache|net.addressing|table
nat-pat|NAT with port translation|net.addressing|table
dns-resolution|Iterative DNS resolution|net.app|tree
token-bucket|Token bucket rate limiting|net.transport|table
leaky-bucket|Leaky bucket traffic shaping|net.transport|table"""
G["cpu"] = """ripple-carry-adder|Ripple-carry adder|net.cpu|table
booth|Booth's multiplication|net.cpu|table
restoring-division|Restoring division|net.cpu|table
cache-direct|Direct-mapped cache hits and misses|net.cpu|table
cache-set-assoc|Set-associative cache with LRU|net.cpu|table
pipeline-hazards|Five-stage pipeline with stalls and forwarding|net.cpu|table
branch-predictor|Two-bit branch predictor|net.cpu|table
kmap|Karnaugh map simplification (up to 4 variables)|net.cpu|grid
fetch-execute|Fetch-decode-execute on a tiny accumulator machine|net.cpu|table
amdahl|Amdahl's law speed-up|net.cpu|table"""
G["db"] = """bplus-insert|B+ tree insert|db.index|tree
bplus-range|B+ tree range query along the leaves|db.index|tree
extendible-hashing|Extendible hashing|db.index|table
nested-loop-join|Nested loop join|db.algebra|table
sort-merge-join|Sort-merge join|db.algebra|table
hash-join|Hash join (build and probe)|db.algebra|table
external-sort|External merge sort (passes and runs)|db.index|array
algebra-eval|Relational algebra: select, project, join|db.algebra|table
attribute-closure|Attribute closure|db.normal|table
candidate-keys|Finding candidate keys|db.normal|table
minimal-cover|Minimal cover of functional dependencies|db.normal|table
bcnf-decompose|BCNF decomposition|db.normal|tree
lossless-chase|Lossless join test (chase)|db.normal|table
synthesis-3nf|3NF synthesis|db.normal|table"""
G["db-txn"] = """precedence-graph|Conflict serializability (precedence graph)|db.isolation|graph
two-phase-locking|Two-phase locking schedule|db.locking|table
timestamp-ordering|Timestamp ordering (with Thomas write rule)|db.locking|table
wait-die-wound-wait|Wait-die and wound-wait|db.locking|table
mvcc-visibility|MVCC snapshot visibility|db.isolation|table
undo-redo-recovery|Undo/redo log recovery|db.txn|table
aries|ARIES recovery: analysis, redo, undo|db.txn|table
isolation-anomalies|Isolation levels and the anomalies they allow|db.isolation|table
lock-compatibility|Lock compatibility (S, X, intention locks)|db.locking|table
two-phase-commit|Two-phase commit|db.txn|table"""
G["crypto"] = """caesar|Caesar cipher and brute force|sec.crypto|array
vigenere|Vigenère cipher|sec.crypto|table
frequency-analysis|Frequency analysis attack|sec.crypto|table
xor-otp|XOR cipher and one-time pad|sec.crypto|table
columnar-transposition|Columnar transposition cipher|sec.crypto|table
modexp|Modular exponentiation (square and multiply)|sec.crypto|table
rsa|RSA key generation, encryption and signing (small numbers)|sec.crypto|table
diffie-hellman|Diffie-Hellman key exchange|sec.crypto|table
feistel|Feistel network (toy round function)|sec.crypto|table
aes-round|AES-128 encryption (rounds and key schedule)|sec.crypto|table
sha256|SHA-256 (message schedule and compression)|sec.crypto|table
merkle-tree|Merkle tree and inclusion proof|sec.crypto|tree
hmac|HMAC-SHA-256|sec.crypto|table
base64|Base64 encoding|auto.data|table
password-hashing|Salted password hashing (PBKDF2-HMAC-SHA-256)|sec.access|table"""
G["security-systems"] = """firewall-rules|Firewall first-match rule evaluation|sec.network|table
rbac-check|Role-based access check|sec.access|table
bell-lapadula|Bell-LaPadula read and write rules|sec.access|table
totp|TOTP one-time password|sec.access|table
cert-chain|Certificate chain validation (toy signatures)|sec.pki|tree
sql-injection-parse|How string-built SQL changes meaning (and how parameters stop it)|sec.appsec|table
risk-matrix|Risk scoring (likelihood × impact)|sec.governance|table
password-entropy|Password entropy and brute-force time|sec.principles|table
log-timeline|Building an incident timeline from logs|sec.forensics|table
rate-limit-lockout|Login lockout with exponential back-off|sec.access|table"""
G["swe-auto"] = """line-diff|Line diff (LCS-based, like diff)|swe.vcs|table
three-way-merge|Three-way merge with conflicts|swe.vcs|table
semver-sort|Semantic version comparison and sorting|swe.vcs|array
dependency-resolution|Dependency install order (topological)|swe.devops|graph
round-robin-lb|Load balancing: round robin, weighted and least connections|swe.design|table
cache-aside|Cache-aside with TTL expiry|swe.design|table
retry-backoff|Retry with exponential back-off and jitter (seeded)|swe.api|table
kmeans|k-means clustering (fixed starting centres)|swe.cloud_ai|graph
linear-regression-gd|Linear regression by gradient descent|swe.cloud_ai|table
knn|k-nearest neighbours classification|swe.cloud_ai|graph
perceptron|Perceptron learning|swe.cloud_ai|table
decision-tree-gini|Decision tree split by Gini impurity|swe.cloud_ai|tree
naive-bayes|Naive Bayes text classification|swe.cloud_ai|table
confusion-matrix|Confusion matrix: precision, recall, F1|swe.cloud_ai|table"""
G["automation"] = """regex-nfa|Regular expression matching with an NFA (Thompson)|auto.regex|graph
glob-match|Glob pattern matching (* and ?)|auto.regex|table
cron-next|Next run times of a cron expression|auto.workflow|table
csv-parse|CSV parsing state machine (quotes and commas)|auto.data|table
group-by-aggregate|Group by and aggregate (pivot)|auto.reports|table
vlookup|VLOOKUP exact and approximate match|auto.spreadsheet|table
rle|Run-length encoding|auto.data|array
lzw|LZW compression|auto.data|table
git-bisect|Git bisect (binary search over commits)|auto.debug|array"""
G["gaps-os"] = """eat-page-fault|Effective access time with page faults|os.memory|table
test-and-set-lock|Spinlock with test-and-set|os.sync|table
disk-access-time|Disk access time: seek, rotation and transfer|os.fs_admin|table
process-states|Process state transitions|os.process|graph
stride-scheduling|Stride scheduling|os.sched|gantt
cfs-vruntime|Completely Fair Scheduler: virtual runtime order|os.sched|gantt
enhanced-clock|Enhanced clock (reference and dirty bits)|os.replace|table
inverted-page-table|Inverted page table lookup|os.memory|table
bakery|Lamport's bakery algorithm|os.sync|table
raid-parity|RAID 4 and 5 parity and the small-write update|os.fs_admin|table
free-space-bitmap|Free-space management: bitmap and free list|os.fs_admin|array
fat-chain|FAT block chain traversal|os.fs_admin|array
rag-cycle|Resource allocation graph (single instance) cycle check|os.deadlock|graph
condvar-buffer|Bounded buffer with condition variables|os.sync|table
journal-replay|Write-ahead journaling and crash replay|os.fs_admin|table"""
G["gaps-netdb"] = """amat-multilevel|Multi-level cache average memory access time|net.cpu|table
carry-lookahead|Carry-lookahead adder (generate and propagate)|net.cpu|table
nonrestoring-division|Non-restoring division|net.cpu|table
float-add|Floating-point addition: align, add, normalise|net.cpu|table
ipv4-fragmentation|IPv4 fragmentation and reassembly|net.addressing|table
tcp-rto|RTT estimation and retransmission timeout|net.transport|table
dhcp-dora|DHCP discover, offer, request, acknowledge|net.app|table
bgp-best-path|BGP best-path selection|net.routing|table
split-horizon|Split horizon and poison reverse|net.routing|table
shannon-nyquist|Shannon capacity and Nyquist rate|net.physical|table
csma-ca|CSMA/CA with random back-off (seeded)|net.physical|table
sql-eval-order|SQL logical evaluation order (FROM to ORDER BY)|db.sql|table
er-to-relational|ER-to-relational mapping|db.model|table
bplus-delete|B+ tree delete with redistribution and merge|db.index|tree
fd-closure-set|Closure of a set of functional dependencies|db.normal|table
dependency-preserving|Dependency-preserving decomposition test|db.normal|table
decompose-4nf|4NF decomposition by multivalued dependencies|db.normal|tree
linear-hashing|Linear hashing (round-robin splits)|db.index|array
join-order-dp|Join ordering by dynamic programming|db.algebra|table
db-checkpoint|Checkpointing and log truncation|db.txn|table
shadow-paging|Shadow paging|db.txn|table"""
G["gaps-sec"] = """tls-handshake|TLS 1.3 handshake walk-through|sec.pki|table
stride-threat-model|STRIDE threats per data-flow element|sec.governance|table
xss-output-encoding|Context-aware output encoding against XSS|sec.appsec|table
block-cipher-modes|Block cipher modes: ECB, CBC, CTR (toy cipher)|sec.crypto|table
birthday-collision|Birthday bound: collision probability|sec.crypto|table
jwt-verify|JWT verification: signature, algorithm and claims|sec.access|table
session-lifecycle|Session idle and absolute timeouts|sec.access|table
idor-ownership-check|Object-level authorisation (IDOR) check|sec.access|table
csrf-token-check|Synchronizer token check against CSRF|sec.appsec|table"""
G["gaps-prog"] = """pointer-arithmetic|Pointer arithmetic: a[i] is *(a + i)|prog.pointers|array
use-after-free|Use-after-free and double free detection|prog.pointers|table
buffer-overflow-bounds|Stack buffer overflow and bounded copy|prog.pointers|array
copying-gc-cheney|Cheney semi-space copying collector|prog.heap|graph
short-circuit-eval|Short-circuit evaluation of AND and OR|prog.control|table
exception-unwind|Exception unwinding with try and finally|prog.control|table
utf8-encoding|UTF-8 encoding and decoding|prog.types|array
map-filter-reduce|Map, filter and reduce|prog.paradigms|array
closure-capture|Closure capture and late binding|prog.paradigms|table"""
G["compilers"] = """maximal-munch-lexer|Lexing with maximal munch|prog.paradigms|array
nfa-to-dfa|NFA to DFA (subset construction)|auto.regex|graph
dfa-minimization|DFA minimisation (partition refinement)|auto.regex|table
recursive-descent|Recursive descent parsing of arithmetic|prog.paradigms|tree
ll1-first-follow|FIRST and FOLLOW sets and the LL(1) table|prog.paradigms|table
lr0-items|LR(0) item sets and the shift-reduce table|prog.paradigms|table
three-address-code|Three-address code from an expression tree|prog.paradigms|table
liveness-analysis|Live-variable analysis (dataflow fixed point)|prog.paradigms|table
regex-backtracking-blowup|Catastrophic regex backtracking|auto.regex|table"""
G["gaps-ai"] = """logistic-regression|Logistic regression by gradient descent|swe.cloud_ai|table
one-hot-encoding|One-hot encoding|swe.cloud_ai|table
k-fold-split|Train, validation and test split with k-fold cross-validation|swe.cloud_ai|table
backprop|Backpropagation in a tiny neural network|swe.cloud_ai|table
roc-auc|ROC curve and AUC|swe.cloud_ai|table
softmax-cross-entropy|Softmax and cross-entropy loss|swe.cloud_ai|table
cosine-similarity|Embeddings and cosine similarity|swe.cloud_ai|table
bpe-tokenize|Byte-pair encoding tokenisation|swe.cloud_ai|table
self-attention|Scaled dot-product attention|swe.cloud_ai|table
feature-scaling|Feature scaling: min-max and z-score|swe.cloud_ai|table
l2-regularization|L2 regularisation in gradient descent|swe.cloud_ai|table"""
G["gaps-swe-auto"] = """boundary-value-analysis|Boundary value analysis|swe.testing|table
equivalence-partitioning|Equivalence class partitioning|swe.testing|table
branch-coverage|Branch coverage from a control-flow graph|swe.testing|graph
mutation-testing|Mutation testing: mutants and kill rate|swe.testing|table
critical-path|Critical path method (earliest, latest, slack)|swe.sdlc|gantt
quorum-rw|Quorum reads and writes (R + W > N)|swe.design|table
lz77|LZ77 sliding-window compression|auto.data|array
json-parse|JSON tokenise and parse into a tree|auto.data|tree
delta-debugging|Delta debugging: minimise a failing input|auto.debug|array"""

G["gaps-dsa"] = """graph-representation|Graph representation: adjacency list and matrix|dsa.graphs|graph
undirected-cycle|Cycle detection in an undirected graph|dsa.graphs|graph
queue-ops|Queue enqueue and dequeue (FIFO)|dsa.linear|array
singly-linked-list|Singly linked list insert, delete and search|dsa.linear|graph
dynamic-array-resize|Dynamic array doubling and amortised append|dsa.complexity|array
comparison-lower-bound|Comparison sorting lower bound (decision tree)|dsa.complexity|tree
master-theorem|Master theorem for recurrences|dsa.complexity|table
binary-search-answer|Binary search on the answer|dsa.complexity|array
timsort-lite|Run detection and merging (simplified Timsort)|dsa.sorting|array
introsort|Introsort|dsa.sorting|array
inversion-count|Counting inversions with merge sort|dsa.sorting|array
largest-rectangle|Largest rectangle in a histogram|dsa.linear|array
doubly-circular-list|Doubly and circular linked lists|dsa.linear|graph
manacher|Manacher's algorithm|dsa.hashing|array
multi-source-bfs|Multi-source BFS|dsa.graphs|grid
dag-shortest-path|Shortest paths in a DAG|dsa.graphs|graph
stable-matching|Stable matching (Gale-Shapley)|dsa.paradigms|table
jump-game|Jump game (greedy reachability)|dsa.paradigms|array
optimal-bst|Optimal binary search tree|dsa.paradigms|table
gray-code|Gray code generation|dsa.paradigms|array
euler-totient|Euler's totient by sieve|dsa.paradigms|table
max-subarray-dc|Maximum subarray by divide and conquer|dsa.paradigms|array
strassen|Strassen matrix multiplication (2 × 2 blocks)|dsa.paradigms|table
fft|Fast Fourier transform (recursive, small sizes)|dsa.paradigms|array
matrix-exponentiation|Matrix exponentiation for linear recurrences|dsa.paradigms|table"""

G["dist-systems"] = """lamport-clock|Lamport logical clocks|swe.design|table
vector-clock|Vector clocks and concurrent events|swe.design|table
raft-election|Raft leader election with terms and votes|swe.design|graph
raft-log-replication|Raft log replication and commit index|swe.design|table
gossip-spread|Gossip protocol: rounds to reach every node|swe.design|graph
heartbeat-failure-detector|Heartbeats and timeout failure detection|swe.design|gantt
time-ordered-id|Time-ordered unique IDs (timestamp, machine, sequence)|swe.design|table
rendezvous-hashing|Rendezvous (highest random weight) hashing|swe.design|table
consistent-hash-vnodes|Consistent hashing with virtual nodes and key movement|swe.design|table
sliding-window-limiter|Sliding window log and counter rate limiters|swe.design|table
fixed-window-limiter|Fixed window counter rate limiter and its edge burst|swe.design|table
circuit-breaker|Circuit breaker states: closed, open, half-open|swe.design|table
least-connections-lb|Least connections and power of two choices load balancing|swe.design|table
lsm-compaction|LSM tree: memtable flush and SSTable compaction|swe.design|table
write-ahead-log|Write-ahead log and crash recovery|swe.design|table
hinted-handoff|Sloppy quorum with hinted handoff|swe.design|table
read-repair|Read repair and anti-entropy with version numbers|swe.design|table
saga-compensation|Saga with compensating actions|swe.design|table
outbox-pattern|Transactional outbox and relay|swe.design|table
fencing-token|Leases and fencing tokens|swe.design|gantt
geohash|Geohash encoding for nearby search|swe.design|table
quadtree-split|Quadtree insertion and splitting for locations|swe.design|tree
g-counter-crdt|Grow-only counter CRDT merge|swe.design|table
hyperloglog-lite|Counting distinct users with HyperLogLog (small registers)|swe.design|table
backpressure-queue|Bounded queue with backpressure and load shedding|swe.design|array"""

out = []
for g, block in G.items():
    for line in block.strip().splitlines():
        i, n, sk, v = [x.strip() for x in line.split("|")]
        out.append({"id": i, "name": n, "skill": sk, "domain": sk.split(".")[0], "view": v, "group": g})
ids = [x["id"] for x in out]
assert len(ids) == len(set(ids)), [i for i in ids if ids.count(i) > 1]
json.dump({"note": "Every algorithm the Algorithm Lab must contain. Built by tools/make_algo_catalogue.py; groups map to site/algos/<group>.js and tools/algo_ref/<group>.py.", "algorithms": out},
          open(os.path.join(ROOT, "docs", "algo_catalogue.json"), "w"), indent=1, ensure_ascii=False)
from collections import Counter
print(len(out), "algorithms in", len(G), "groups")
print(Counter(x["domain"] for x in out))
print({g: sum(1 for x in out if x["group"] == g) for g in G})

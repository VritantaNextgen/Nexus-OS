# Algorithm catalogue audit: security, prog, swe, auto (plus compression and compilers)

Scope: all 318 entries in `docs/algo_catalogue.json` were read. 72 sit in the sec, prog, swe and auto domains, plus rle, lzw and huffman for compression. Nothing was edited except this file.

Source labels used in the tables:
- **CNS-TOC**: a cryptography and network security textbook outline (4 parts, 18 chapters). The Stallings outline search returned links only, so this is the outline that was fetched. It does not name RSA, Diffie-Hellman, block cipher modes, firewalls or Kerberos.
- **OWASP**: OWASP Cheat Sheet Series index (ASVS list).
- **GML**: Google Machine Learning Crash Course module list.
- **SDP**: system design primer section index.
- **DRAGON-TOC**: compilers textbook table of contents, chapters 3 to 12.
- **REGEX**: regular-expressions.info engine page. It covers leftmost matching, backtracking, lazy quantifiers and backreferences. It does not cover DFA, NFA or Thompson internals.
- **JUDGEMENT**: not named in any fetched outline. Proposed from standard course practice.

## 1. Missing, must (17)

| proposed id | name | skill | view | listed by |
|---|---|---|---|---|
| tls-handshake | TLS handshake walk-through (key exchange, certificate check, finished messages) | sec.pki | table | CNS-TOC (SSL/TLS chapter); OWASP (Transport Layer Security) |
| stride-threat-model | STRIDE threat enumeration per data-flow element | sec.governance | table | OWASP (Threat Modeling, Attack Surface Analysis) |
| xss-output-encoding | HTML output encoding of untrusted input | sec.appsec | table | OWASP (Cross Site Scripting Prevention, Input Validation) |
| block-cipher-modes | ECB, CBC, CTR and GCM: IV use, keystream, ECB pattern leak | sec.crypto | table | CNS-TOC (ch. 8, modern symmetric encipherment; modes not named) |
| pointer-arithmetic | Pointer arithmetic and the a[i] equals *(a+i) identity | prog.pointers | array | JUDGEMENT |
| use-after-free | Dangling pointer detection by tracing allocation state | prog.pointers | table | JUDGEMENT; DRAGON-TOC (7.4 heap management, related) |
| buffer-overflow-bounds | Stack buffer overflow and bounded copy | prog.pointers | array | JUDGEMENT |
| boundary-value-analysis | Boundary value test selection | swe.testing | table | JUDGEMENT |
| equivalence-partitioning | Equivalence class partitioning | swe.testing | table | JUDGEMENT |
| logistic-regression | Logistic regression by gradient descent with sigmoid | swe.cloud_ai | table | GML (Logistic Regression) |
| one-hot-encoding | One-hot encoding of categorical features | swe.cloud_ai | table | GML (Working with Categorical Data) |
| train-val-test-kfold | Train, validation and test split with k-fold cross-validation | swe.cloud_ai | table | GML (Datasets, Generalization, and Overfitting; k-fold not named) |
| backprop-mlp | Forward pass and backpropagation in a one-hidden-layer network | swe.cloud_ai | graph | GML (Neural Networks: perceptrons, hidden layers, activation) |
| maximal-munch-lexer | Maximal munch tokenisation with a longest-match rule | prog.paradigms | array | DRAGON-TOC (3.3 specification of tokens, 3.4 recognition of tokens) |
| nfa-to-dfa-subset | Subset construction from NFA to DFA | auto.regex | graph | DRAGON-TOC (3.6 finite automata, 3.7 regex to automata) |
| recursive-descent-parse | Recursive descent parser for an arithmetic grammar | prog.paradigms | tree | DRAGON-TOC (4.4 top-down parsing) |
| ll1-first-follow | FIRST and FOLLOW sets and the LL(1) parse table | prog.paradigms | table | DRAGON-TOC (4.4, LL not named); JUDGEMENT |

Note on compilers: no existing skill fits lexing or parsing. prog.paradigms is used as the fallback. A new skill such as prog.compilers may be a better home for the three compiler rows.

## 2. Missing, should (29)

| proposed id | name | skill | view | listed by |
|---|---|---|---|---|
| birthday-collision | Birthday attack: collision probability against hash length | sec.crypto | table | CNS-TOC (ch. 12 hash functions; birthday not named) |
| jwt-verify | JWT signature, algorithm and claim checks (exp, aud) | sec.access | table | OWASP (JSON Web Token) |
| session-lifecycle | Session token issue, idle timeout and absolute expiry | sec.access | table | OWASP (Session Management) |
| idor-ownership-check | Object-level authorization check (IDOR) | sec.access | table | OWASP (Insecure Direct Object Reference Prevention, Authorization) |
| csrf-token-check | Synchronizer token check on state-changing requests | sec.appsec | table | OWASP (Cross-Site Request Forgery Prevention) |
| copying-gc-cheney | Cheney semi-space copying collector | prog.heap | graph | DRAGON-TOC (7.5 to 7.7 collection; Cheney not named) |
| short-circuit-eval | Short-circuit evaluation order for && and \|\| | prog.control | table | JUDGEMENT |
| exception-unwind | try and finally unwinding order | prog.control | table | JUDGEMENT |
| utf8-encoding | Code point to UTF-8 bytes and back | prog.types | array | JUDGEMENT |
| map-filter-reduce | Map, filter and fold over a list | prog.paradigms | array | JUDGEMENT |
| closure-capture | Closure capture and late binding in loops | prog.paradigms | table | JUDGEMENT |
| branch-coverage | Branch coverage computed from a control-flow graph | swe.testing | graph | JUDGEMENT |
| mutation-testing | Mutant generation and kill rate | swe.testing | table | JUDGEMENT |
| critical-path-cpm | Critical path method: earliest, latest and float | swe.sdlc | gantt | JUDGEMENT |
| roc-auc | ROC curve and AUC | swe.cloud_ai | table | GML (Classification: AUC) |
| softmax-cross-entropy | Softmax and cross-entropy loss | swe.cloud_ai | table | GML (logistic and neural models; not named) |
| embedding-cosine | Embedding lookup and cosine similarity | swe.cloud_ai | table | GML (Embeddings; cosine not named) |
| bpe-tokenize | Byte-pair encoding tokenisation | swe.cloud_ai | table | GML (Intro to LLMs: tokens) |
| self-attention | Scaled dot-product attention | swe.cloud_ai | grid | GML (Intro to LLMs: Transformers) |
| l2-regularization | L2 regularisation and the bias-variance trade-off | swe.cloud_ai | table | JUDGEMENT; GML (overfitting, related) |
| feature-scaling | Min-max and z-score normalisation | swe.cloud_ai | table | GML (Working with Numerical Data) |
| quorum-rw | Quorum reads and writes (R + W > N) | swe.design | table | SDP (availability vs consistency, consistency patterns) |
| lr0-automaton | LR(0) item sets and shift-reduce table | prog.paradigms | graph | DRAGON-TOC (4.6 simple LR) |
| three-address-code | Three-address code from an expression tree | prog.paradigms | tree | DRAGON-TOC (6.2) |
| liveness-analysis | Live-variable dataflow fixed point | prog.paradigms | graph | DRAGON-TOC (9.2 data-flow analysis; liveness not named) |
| regex-backtracking-blowup | Catastrophic backtracking on nested quantifiers | auto.regex | tree | REGEX (backtracking; blow-up not covered on the page) |
| lz77-sliding-window | LZ77 back-references with a sliding window | auto.data | array | JUDGEMENT |
| json-parse-descent | JSON tokenise and parse into a tree | auto.data | tree | JUDGEMENT |
| ddmin-delta-debugging | Delta debugging: minimise a failing input | auto.debug | array | JUDGEMENT |

## 3. Already covered elsewhere (do not add)

- deadlock-detection (os.deadlock), peterson, producer-consumer and dining-philosophers (os.sync) cover the core of prog.concurrency. The gap there is placement, so cross-link them rather than duplicate.
- two-phase-commit (db.txn) covers the swe.design need for distributed commit.
- shunting-yard (dsa.linear) and expression-tree (dsa.trees) overlap with recursive-descent-parse. Keep all three, since each teaches a different step.
- tcp-handshake (net.transport) is a different layer from tls-handshake. Keep both.

## 4. Catalogue entries to fix

| id | problem | suggested change |
|---|---|---|
| base64 | An encoding with no secrecy, filed under sec.crypto | Move skill to auto.data |
| huffman | Compression, filed under dsa.paradigms away from rle and lzw | Move skill to auto.data, or cross-link |
| kmeans, knn | View is graph, but these operate on points in space | View grid |
| round-robin-lb | Name covers weighted and least-connections policies too | Rename to load-balancing-policies |
| dependency-resolution, topo-kahn, topo-dfs | Same algorithm (topological sort) under three names | Keep topo-kahn as canonical; state dependency-resolution as a use case |
| external-merge, k-way-merge, external-sort | Three entries for the same k-way merge procedure | Keep one canonical entry and cross-link |
| password-hashing | Hashing is a cryptographic primitive, filed under sec.access | Consider sec.crypto (minor) |
| c3-linearization | Python and C++ specific, with no language tag | Rename to name the language (minor) |
| bit-count | Skill prog.types, but group is math-geometry | Align group (minor) |
| newton-sqrt, horner | Numerical methods filed under dsa.complexity | Outside this audit scope; flag for the dsa audit |
| gcd-euclid | Number theory filed under dsa.paradigms | Outside this audit scope; flag for the dsa audit |

## 5. Coverage notes

- Skills in my scope with zero entries: prog.pointers (proposals above fill it), prog.oop, prog.paradigms, swe.sdlc, swe.testing, swe.web, auto.scripting, auto.office.
- sec.principles, sec.governance, sec.forensics, sec.pki, sec.network and sec.appsec each have one entry. The must and should rows above add to them.
- Fetched outlines were partial: the CNS-TOC page gives chapter titles only, and the compiler outline lists section titles without LL parsing by name.

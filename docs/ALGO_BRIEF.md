# Algorithm Lab brief

The Algorithm Lab (`#lab` in the app) lets a learner step through an algorithm frame by frame. On each frame the pseudocode line is lit and one plain sentence says what just happened and why. The learner can also type their own input. Every algorithm in `docs/algo_catalogue.json` must be built, and every one is checked against an **independent** Python reference written by someone else, so a wrong algorithm cannot pass.

Work is split by **group**, which is the `group` field in the catalogue. Each group has three files:

| File | Written by | Contents |
|---|---|---|
| `site/algos/<group>.js` | writer | the algorithms (JavaScript, see below) |
| `docs/algo_specs/<group>.md` | writer | the input/result contract for each algorithm, the only thing the validator reads |
| `tools/algo_ref/<group>.py` | validator | independent Python references |

`site/algos/examples.js` with `tools/algo_ref/examples.py` is the worked template. Read both completely before you start, together with `site/algos/engine.js`, which defines the views and the frame checks.

## Rules for everyone
- Teach for understanding: plain English, short sentences, and define a term before you use it. Notes explain **why** as well as what ("5 > 2, so swap them").
- Correctness beats everything. Use the standard textbook definition of each algorithm, and state every convention explicitly: 0- or 1-based, inclusive or exclusive, how ties break, and rounding (round with `Math.round(x * 100) / 100` to 2 decimals unless the spec says otherwise).
- Never name a university, exam board, certification or tutorial site. Never copy text from anywhere.
- Edit only your own files. Never edit `engine.js`, `examples.js`, another group's files or any tool. If the engine seems to block you, say so in your report.
- Work in your own scratch folder `/tmp/algo-<group>-<role>`, never a shared one.

## Writer: `site/algos/<group>.js`
Copy the shape of `examples.js` exactly: one IIFE, `const A = (typeof window !== 'undefined' ? window : globalThis).NXALGO; const { H } = A;`, then one `A.add({...})` per algorithm. Build **every** catalogue entry of your group, keeping its `id`, `skill` and `view`. You may improve the `name`.

Each algorithm object needs these fields:

| Field | What to put |
|---|---|
| `id`, `name`, `domain`, `skill`, `view` | from the catalogue (`domain` is the part of `skill` before the dot) |
| `family` | a short shelf name shared by related entries in your group, such as "Sorting", "Page replacement" or "Classical ciphers" |
| `summary` | 120–900 characters: what problem it solves, the key idea, and when to use it |
| `complexity` | `[[label, value], ...]` with time, space and any important property (stable? preemptive? guarantees?) |
| `code` | 3–12 short pseudocode lines; frames point at them by 0-based index |
| `inputs` | input specs (types below), each with a sensible small `default` given as a string |
| `presets` | at least 2 labelled inputs that show interesting cases (worst case, edge case, the classic textbook example) |
| `run(input)` | pure and deterministic; returns `{ frames, result }` |
| `gen(r)` | returns a random **parsed** input (not strings) from the seeded generator `r` (a function returning numbers in [0, 1)); keep sizes small (at most about 12 items, graphs of at most 8 nodes) |
| `tests` | at least 3 `{ input, expect }`, including at least one edge case (empty, one item, no solution, ties); work out `expect` by hand from the definition, not by running your code |

Input types (parsed by the engine):

| Type | Parsed value |
|---|---|
| `numbers` | number array; options `min`, `max` (item count), `lo`, `hi` (value range), `int` |
| `int` | an integer; options `lo`, `hi` |
| `text` | a string; option `max` (length) |
| `choice` | one of `options: [[value, label], ...]` |
| `edges` | `[[u, v, w], ...]` from `"A-B 4, B-C 2"`, with weight 1 when omitted |

Every input must be bounded (`max`, `hi`), so a learner cannot freeze the page.

### Frames
Each frame is `{ line, note, ...view state }`:
- `line` is the 0-based pseudocode index, or -1 for "before or after".
- `note` is one or two plain sentences.

Make one frame per meaningful step. The default input should take 10–150 frames. Stop adding frames after 1,200 but keep computing the result.

Views (see `engine.js`; set `view` per frame to switch, and use `also: [ {view: ..., ...}, ... ]` to stack extra panels, each with an optional `title`):

| View | State |
|---|---|
| `array` | `rows: [{ label?, cells: [...], hl: {index: kind}, ptr: {name: index}, bars?: true, idx?: false }]`. Use several rows for auxiliary arrays (buffer, counts, DP row, page frames, stack). |
| `graph` | `nodes: [{ id, label?, x?, y? }]` (x and y in 0..1 for a fixed layout, otherwise a circle), `edges: [[u, v, w]]`, `directed?`, `weighted?: false`, `nodeHl: {id: kind}`, `edgeHl: {key: kind}` (key from `H.ek(u, v, directed)`), `nodeLabel: {id: 'd=3'}`. |
| `grid` | `w, h, cells: [w*h chars]` ('#' wall, '.' empty, 'S', 'G', 'Q' queen, or any digit or letter shown as text), `hl: {index: kind}`, `text: {index: '3'}`. |
| `table` | `cols: [...]`, `rows: [[...], ...]`, `rowLabels?`, `corner?`, `hl: {'r,c': kind}` (data row and column, 0-based). |
| `tree` | `root: id`, `nodes: [{ id, label, children: [ids or null], color?: 'red' or 'black', note?, edgeLabels? }]`, `hl: {id: kind}`. |
| `gantt` | `segments: [{ start, end, label (null means idle), kind? }]`, `end`, `now`. |

Any frame can also carry:
- `side: [{ label: 'Queue', items: [...] }]` for queues, stacks and outputs;
- `vars: { name: value }` for the variables being tracked.

Highlight kinds: compare, swap, write, done, final, path, active, current, visited, frontier, pivot, removed, found, miss, hit, low, high. Every frame must make sense on its own; build fresh state objects with copies, never shared references.

### `result`
`result` is what the validator checks, so make it the essential answer: the sorted array, the distance map, the order of pages with the fault count, the ciphertext. Use JSON types only. Use `null` for "no answer", never `undefined`.

Where the spec can define it exactly, also include one fingerprint of the procedure itself, so that a different method producing the same answer is caught. Examples:
- the visit order;
- the number of comparisons or swaps under a stated counting rule;
- the sequence of evicted pages or probed slots;
- the order in which edges were accepted.

A correct answer reached by the wrong steps is a wrong lesson.

### The spec file `docs/algo_specs/<group>.md`
The validator writes the reference from this spec alone, without seeing your code, so it must be complete and unambiguous. For each algorithm, give a `## <id>` section with:
- **Input:** every key, its type and bounds, and its meaning, exactly as `gen` and `tests` produce it.
- **Result:** the exact JSON shape and what each part means.
- **Conventions:** every rule a second implementer needs to produce the identical result: tie-breaking, iteration order (for example "neighbours in alphabetical order"), indexing, rounding, what to do with duplicates, empty input or unreachable nodes, and which textbook variant is meant (for example "Lomuto partition with the last element as pivot").
- **One worked example:** an input with its result.

### Your gate
Run `node tools/verify_algos.js --files <group>.js` until it prints `PASS (node half)`. It checks:
- shape;
- that defaults and presets run;
- every frame;
- rendering;
- determinism;
- your tests;
- 30 random inputs.

Then re-read your spec against your code, line by line, for any rule you implemented but did not write down.

## Validator: `tools/algo_ref/<group>.py`
Your job is to be the independent judge. **Do not open `site/algos/<group>.js`, and do not read its tests.** Read only:
- `docs/algo_catalogue.json`;
- `docs/algo_specs/<group>.md`;
- `tools/algo_ref/examples.py`, for the file shape.

Write a reference for every algorithm in the group:
- Use `REF[id] = fn(input) -> expected result` when the answer is unique.
- Use `CHECK[id] = fn(input, result) -> True or "reason"` when several answers are valid (any valid topological order, any minimum spanning tree with the minimum weight, any valid colouring). A CHECK must verify the answer is genuinely correct (valid and optimal where the spec says so), not just well-formed.

Implement from the textbook definition, preferring a different method from the obvious one where that is easy, so the two implementations do not share a mistake: brute force over small inputs, the standard library (`hashlib`, `hmac`, `itertools`, `heapq`, `ipaddress`, `bisect`, `fractions`), or a mathematical identity.

Then run `python3 tools/verify_algos.py --files <group>.js`. For every disagreement, work out who is right from the textbook definition and the spec, by hand on the failing input:
- If your reference is wrong, fix it.
- If the JavaScript is wrong, or the spec is ambiguous, do **not** touch the JavaScript.

Write `docs/audit/algo-check-<group>.md` listing:
- each disagreement;
- the failing input;
- your verdict (JS wrong / reference fixed / spec ambiguous);
- the reasoning.

Also review each algorithm's `summary`, `complexity` and pseudocode in the spec for factual errors, and list any you find. Report the counts.

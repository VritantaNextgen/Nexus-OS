# Algorithm validator check: prog-memory

Validator: independent reference at `tools/algo_ref/prog-memory.py`, written from `docs/algo_specs/prog-memory.md` and the `prog-memory` entries of `docs/algo_catalogue.json` (the group's 12 algorithms). `site/algos/prog-memory.js` was not opened and its tests were not read. Scratch files are in `/tmp/algo-prog-memory-validator`.

## Run

`python3 tools/verify_algos.py --files prog-memory.js`

- algorithms=12, files=1, frames=5551, tests=54, random-runs=360
- PASS (node half)
- reference comparisons: 457, PASS

## Disagreements

None. The verifier reported no differences between the JavaScript and the Python reference, so no verdicts were needed and the JavaScript was not touched.

## Hand checks of the reference (scratch script)

All 13 worked examples in the spec give the spec's exact result: base-conversion (45, base 2), twos-complement (-5 + 1), float-ieee754 (-6.5 and 0.1), first-fit-alloc, buddy-allocator, mark-sweep, ref-counting, call-stack-recursion (4), vtable-dispatch (Puppy.move), c3-linearization (D), race-interleaving ("A B A B A B"), and mutex-schedule (waits [0, 2, 4, 3], avg 2.25).

Extra edge cases also agree with hand-worked answers: base 16 for 0 and 4999; 127 + 1 and -128 + -128 overflow; 0.0 and -0.0 both give sign 0; first-fit with an oversized request and an unknown token; empty mark-sweep; a cyclic C3 hierarchy (null); an inconsistent C3 merge (null); an invalid race schedule (null); mutex with zero threads and with mismatched lengths.

## Methods used by the reference (one per algorithm)

- base-conversion: greedy place values, not repeated division.
- twos-complement: integer masking with `& 0xFF`, with overflow from the true integer sum.
- float-ieee754: `struct.pack('>f')` bit patterns.
- first-fit-alloc: cell-level scan for the first run of n free cells.
- buddy-allocator: explicit node tree, with splitting and buddy merging.
- mark-sweep: fixed-point reachability.
- ref-counting: simulation for freed order. The alive set is cross-checked against "reachable from a held root or from a cycle" with an assert.
- call-stack-recursion: `math.factorial` for the value, and an explicit frame stack for the depth.
- vtable-dispatch: classes built with `type()`, with lookup through `__mro__`.
- c3-linearization: classes built with `type()`, with `TypeError` mapped to null and `__mro__` read.
- race-interleaving: step-by-step simulation of read, add and write per thread.
- mutex-schedule: event heap with release before arrival, FIFO queue.

## Spec review (summary, complexity, pseudocode)

Not done. The validator's allowed sources (spec, catalogue, examples template) do not contain algorithm summaries, complexity strings or pseudocode. Those live in the JavaScript, which the brief forbids reading for this task, so they cannot be reviewed here.

## Spec observations (no factual errors found)

I checked the spec's arithmetic and worked examples and found no factual errors. Points that a second implementer could still read two ways:

1. c3-linearization: an entry with an empty name (for example `": A"`) is not covered. An undeclared target gives `[target]` under the "undeclared base is a class with no bases" rule; the spec does not state this for the target itself.
2. ref-counting: the `gen` rule ("every ordered pair") does not say whether self-pairs such as `A-A` are included. The reference handles them, and the spec's rules cover them.
3. buddy-allocator: `gen` draws `k` from 1 to 4, but the input is allowed up to 5. The reference handles k = 5, and the spec does not say whether the generator's range is intentional.

## Counts

- Algorithms checked: 12
- Verifier comparisons: 457 (PASS), plus 13 spec worked examples and 14 extra edge cases checked by hand
- Disagreements: 0
- Reference fixes: 0 (the reference passed on first run)
- JavaScript verdicts: none needed
- Spec ambiguities noted: 3 (listed above)

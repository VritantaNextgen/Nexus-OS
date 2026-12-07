# Algorithm specs: gaps-prog

Group `gaps-prog` covers pointers and memory, garbage collection, control flow, text encoding and
higher-order functions. The JavaScript is in `site/algos/gaps-prog.js`. This file is the contract the
independent reference is written from: every input, result and convention is stated here.

## Shared conventions

- All indices are 0-based. Lists keep the order given in the input unless a section says otherwise.
- A result is JSON. `null` means "no answer" (used only where a section says so).
- Integers are exact. No floating point appears in any result.
- Text input is split on the separators a section names. Empty pieces are dropped unless a section says otherwise.
- An `edges` input is a list of `[u, v, w]` triples. The weight `w` is always 1 in the generated and test inputs,
  and no algorithm here uses it. Only the endpoints `u` (source) and `v` (target) matter.
- Strings are treated as sequences of Unicode code points, the same as Python `str`.

---

## pointer-arithmetic

**Input:**
- `base`: integer, 0 to 65536. The address of `a[0]`, in decimal.
- `size`: string, one of `"1"`, `"2"`, `"4"`. Bytes per element.
- `vals`: list of integers, 0 to 8 items, each 0 to 65535. The values `a[0], a[1], ...`. An empty list is allowed.
- `index`: integer, 0 to 7. The element to read.

**Result:** `{"walk": [int, ...], "address": int, "value": int or null}`
- `walk`: the address held by the pointer `p` at each visit of the loop, in visiting order.
- `address`: `base + index * size`, always, even when `index` is past the end.
- `value`: the value of `a[index]`, or `null` when `index >= len(vals)`.

**Conventions:**
- Storage: element `i` occupies bytes `i*size` to `i*size + size - 1` of the array, counted from `base`.
  Each value `v` is first reduced to `v mod 256**size` (so 300 stored in one byte becomes 44), then written
  little-endian: byte `j` of the element is `(v_reduced // 256**j) mod 256`, and byte 0 is the least significant.
- Reading `a[i]` combines its bytes as `sum(byte_j * 256**j)`, which gives back the stored value.
- `last = min(index, len(vals) - 1)`. The loop visits `i = 0, 1, ..., last`. If `vals` is empty, `last = -1` and nothing is visited.
- `walk` is `[base + i*size for i in 0..last]`.
- The walk never reads past `last`. No other pointer arithmetic is used.

**Worked example:** `base = 4096`, `size = "4"`, `vals = [10, 258, 3, 7]`, `index = 2`.
Element 0 is at 4096, element 1 at 4100, element 2 at 4104. The walk visits 4096, 4100, 4104.
`a[2] = 3`. Result: `{"walk": [4096, 4100, 4104], "address": 4104, "value": 3}`.

---

## use-after-free

**Input:**
- `ops`: text, up to 160 characters. Operations separated by commas. Each piece is trimmed; empty pieces are dropped.
  Names are a lowercase letter followed by lowercase letters or digits.
  Valid forms: `malloc p`, `free p`, `read p`, `write p`, `copy p q`. Any other piece is a bad operation.

**Result:** `{"errors": [{"step": int, "kind": string}, ...], "freeOrder": [int, ...], "leaked": [int, ...]}`
- `errors`: one object per failing step, in step order.
- `kind` is exactly one of `"use-after-free"`, `"double-free"`, `"unknown-pointer"`, `"bad-operation"`.
- `freeOrder`: block numbers in the order they were successfully freed.
- `leaked`: block numbers still live at the end, ascending.

**Conventions:**
- Steps are numbered `1, 2, ...` over the non-empty pieces. Bad operations count as steps.
- Blocks are numbered `1, 2, ...` in the order `malloc` creates them. Every `malloc` creates a new live block.
  Then its name is set to that block's number, replacing any earlier value of the name.
- Pointer table: a name maps to a block number. `copy p q` sets `p` to the same number as `q`. The block is not copied.
- `copy p q` when `q` has never been set: error `unknown-pointer` at that step; `p` is unchanged.
- `free p` when `p` has never been set: error `unknown-pointer`; nothing changes.
- `free p` when the block of `p` is already freed: error `double-free`; nothing changes.
- `free p` otherwise: mark the block freed and append its number to `freeOrder`. Pointers keep their numbers.
- `read p` or `write p` when `p` has never been set: error `unknown-pointer`.
- `read p` or `write p` when the block of `p` is freed: error `use-after-free`. Otherwise nothing happens.
- Any other piece: error `bad-operation`; nothing changes.
- A freed block stays freed; a pointer that still names it is "dangling", but the error is reported only on use.

**Worked example:** `ops = "malloc a, copy b a, free a, read a, free b"`.
1. `malloc a`: block 1 is live, `a = 1`.
2. `copy b a`: `b = 1`.
3. `free a`: block 1 is freed; `freeOrder = [1]`.
4. `read a`: `a` names block 1, which is freed. Error `use-after-free` at step 4.
5. `free b`: `b` names block 1, which is already freed. Error `double-free` at step 5.
No block is live at the end.
Result: `{"errors": [{"step": 4, "kind": "use-after-free"}, {"step": 5, "kind": "double-free"}], "freeOrder": [1], "leaked": []}`.

---

## buffer-overflow-bounds

**Input:**
- `size`: integer, 1 to 8. The buffer size in bytes.
- `data`: text, 0 to 16 characters. Each character counts as one byte (use its code point as the byte value).

**Result:** `{"unbounded": {"writes": [int], "overflow": [int], "returnAddressHit": bool}, "bounded": {"writes": [int], "overflow": [int], "returnAddressHit": bool}}`

**Conventions:**
- Frame layout, by index: cells `0 .. size-1` are the buffer; `size .. size+3` are the saved frame pointer;
  `size+4 .. size+7` are the return address. A write goes to one cell index.
- Let `L = len(data)`. The source at index `i` is `data[i]` for `i < L`, and a terminating NUL at `i = L`.
- Unbounded copy: writes at indices `0, 1, ..., L`, in that order, regardless of `size`. So `writes = [0 .. L]`.
- `overflow` (both copies) is the list of write indices `>= size`, ascending.
- `returnAddressHit` is true when some write index `w` satisfies `size+4 <= w <= size+7`.
- Bounded copy: writes index `i` for each `i` from 0 to `L` **only while `i < size`**. So
  `writes = [0 .. min(L, size-1)]`. It never writes outside the buffer, so its `overflow` is always `[]` and
  `returnAddressHit` is always `false`. When `L >= size`, the NUL is not written (it has no room).
- The result has no other fields.

**Worked example:** `size = 4`, `data = "ABCDEFGH"` (so `L = 8`).
Unbounded writes `0, 1, ..., 8` (the eighth index is the NUL). Indices `4..8` are at or above 4, so
`overflow = [4, 5, 6, 7, 8]`. Index 8 is in `8..11`, the return address, so `returnAddressHit = true`.
Bounded writes `0, 1, 2, 3` (it stops because `i < 4` fails at `i = 4`).
Result: `{"unbounded": {"writes": [0, 1, 2, 3, 4, 5, 6, 7, 8], "overflow": [4, 5, 6, 7, 8], "returnAddressHit": true}, "bounded": {"writes": [0, 1, 2, 3], "overflow": [], "returnAddressHit": false}}`.

---

## copying-gc-cheney

**Input:**
- `edges`: list of `[u, v, w]` triples, 0 to 30 items. `u` points to `v`. Repeated pairs count as one pointer. A self-pointer (`u == v`) is allowed.
- `roots`: text of names separated by spaces or commas, possibly empty. A name may repeat.

Names are the strings as typed. Objects are every name that appears in an edge or in `roots`.

**Result:** `{"order": [string, ...], "garbage": [string, ...]}`
- `order`: the objects in to-space, in their final address order (address 0 first).
- `garbage`: objects never copied, sorted ascending by plain string comparison.

**Conventions:**
- Objects sorted ascending by plain string comparison, for the `garbage` list.
- For each object, its pointer targets are the distinct `v` of its outgoing edges, visited in ascending string order, each once.
- `forward(o)`: if `o` has no address yet, its address is the current length of the to-space list (starting at 0), and
  `o` is appended to to-space. Otherwise `forward(o)` does nothing.
- Procedure: for each root in the order typed, call `forward(root)` (a repeated root does nothing the second time).
  Then `scan = 0`. While `scan < len(to)`: let `x = to[scan]`; `scan = scan + 1`; for each pointer target `c` of `x`
  in the order above, call `forward(c)`.
- `order` is the to-space list when the loop ends. A pointer is redirected to the new address, but the result
  only reports the order, so the redirection is not part of the result.
- With no roots, `order = []` and every object is garbage.

**Worked example:** the default `edges = [A-B, A-C, B-D, C-D, D-A, E-F]`, `roots = "A"`.
`forward(A)`: A gets address 0. Scan A: its targets are B and C in order, so B gets address 1 and C gets address 2.
Scan B: its target D gets address 3. Scan C: target D already has an address. Scan D: target A already has one.
`scan` is now 4, equal to the length, so the loop stops. E and F were never reached.
Result: `{"order": ["A", "B", "C", "D"], "garbage": ["E", "F"]}`.
Second example: the same edges with `roots = "C A"` gives `{"order": ["C", "A", "D", "B"], "garbage": ["E", "F"]}`.

---

## short-circuit-eval

**Input:**
- `expr`: text, up to 80 characters. Tokens:
  - a name: a letter or underscore, then letters, digits or underscores;
  - an optional `*` directly after a name. The `*` marks a call with a side effect and is not part of the name;
  - the operators `&&`, `||` and the prefix `!`, and the parentheses `(` `)`. Spaces separate tokens and are otherwise not part of anything. Two names with only spaces between them (`a b`) are a syntax error, and a `*` must come straight after its name, so `a *` is an error.
- `vals`: text, up to 160 characters. Pieces separated by spaces or commas, each `name=true` or `name=false`.
  A name given twice takes its later value.

Grammar (precedence: `!` first, then `&&`, then `||`; all binary operators are left-associative):
`or := and ("||" and)*`, `and := not ("&&" not)*`, `not := "!" not | atom`, `atom := "(" or ")" | NAME ["*"]`.

**Result:** `{"value": bool, "evaluated": [string, ...], "skipped": [string, ...]}`, or `null` on any error.

**Conventions:**
- Errors (result `null`): an empty expression; a character that is not allowed; a syntax error (unbalanced parentheses,
  an operator with a missing operand, text after a complete expression); a `vals` piece that is not `name=true` or
  `name=false`; a name in `expr` with no value in `vals`. Check every name has a value before evaluating anything.
- Evaluation is left to right:
  - `A && B`: evaluate `A`. If it is false, the result is false and `B` is not evaluated. Otherwise evaluate `B`;
    the result is `B`'s value.
  - `A || B`: evaluate `A`. If it is true, the result is true and `B` is not evaluated. Otherwise evaluate `B`;
    the result is `B`'s value.
  - `!A`: evaluate `A` (no short circuit) and negate it.
- Each name operand that is evaluated is appended to `evaluated` at the moment it is evaluated. Its label is the
  name, with `*` appended if it was written with one. A starred operand runs its side effect when evaluated; that
  does not change the value.
- `skipped`: every name operand in a skipped right-hand side, listed in source order (left to right in `expr`).
  A name that is skipped is never in `evaluated`. A name written twice in the skipped part is listed twice.
- The value of a name is the value in `vals`.

**Worked example:** `expr = "a && b* || c*"`, `vals = "a=false b=true c=true"`. The expression is `(a && b*) || c*`.
Evaluate `a`: it is false, so `&&` stops and `b*` is skipped. The left side of `||` is false, so `c*` is
evaluated; its side effect runs and it is true. The result is true.
Result: `{"value": true, "evaluated": ["a", "c*"], "skipped": ["b*"]}`.

---

## exception-unwind

**Input:**
- `script`: text, up to 200 characters. Statements are separated by `;`, trimmed, and empty pieces are dropped.
  Statement forms (names: a letter or underscore, then letters, digits or underscores):
  - `call NAME`: open a call;
  - `end`: close the innermost open call (a normal return);
  - `try`: open a try block;
  - `finally`: start the finally part of the innermost try;
  - `endtry`: close the try;
  - `throw NAME`: throw an exception with that name;
  - `print TEXT`: output `TEXT`, which is the rest of the statement as written (it may contain spaces).
  - Any other statement, or a form with the wrong spacing, makes the script invalid (result `null`). Keywords are lower case, with exactly one space between a keyword and its name or text. So `print` with no text, `call` or `throw` with no name, and `end`, `endtry`, `try` or `finally` followed by more text are all invalid.

**Result:** `{"trace": [int, ...], "output": [string, ...], "uncaught": string or null}`, or `null` when the script is invalid.

**Conventions:**
- Statements are numbered `0, 1, ...` in script order. The script is run by a single pass that only moves forward,
  except that unwinding jumps forward to a finally part.
- Static check (result `null` if any fails): every `call` is closed by an `end`; every `try` is closed by an `endtry`;
  a `finally` must come directly inside its try (the innermost open block is that try) and each try has at most one
  `finally`; a try must have a `finally` before its `endtry`; blocks nest properly; nothing is left open at the end.
- A statement is "executed" when the normal flow reaches it, or when it is the finally statement reached by unwinding.
  `trace` lists executed statements in order, including `throw`, `finally` and `endtry`.
- Normal flow: `call` pushes a call frame; `end` pops it; `try` pushes a try frame in the body phase; `finally`
  switches the top try to the finally phase; `print` appends its text to `output`; `throw` sets the exception in
  flight and normal flow stops; `endtry` pops the top try. If that try holds a pending exception, the exception
  is again in flight from that point. Otherwise flow continues with the next statement.
- Unwinding (an exception is in flight). Repeat until flow resumes or the program stops:
  1. If the top frame is a call, pop it. Its `end` is not run.
  2. If the stack is empty, the exception is uncaught. Every statement not yet executed is skipped. Stop.
  3. If the top try is in the finally phase, pop it (its finally part is already running). The new exception replaces any older one. Go to 1.
  4. Otherwise the top try is in the body phase. Every statement from the next one to run, up to but not including
     that try's `finally`, is skipped (statuses already set to executed are left as they are). Store the in-flight exception on the try as pending, mark the try as in the finally phase,
     clear the in-flight exception, and run the `finally` statement next (it is added to `trace`).
- A "skipped" statement is one that was passed over during unwinding or after an uncaught exception. It is not
  in `trace`. A statement that the flow never reached is neither executed nor skipped; the status is not part of the
  result.
- `uncaught` is the name of the exception that reached the top of the program, or `null`.
- `output` lists the `print` texts in the order they ran.

**Worked example:** `script = "call main; try; call open; throw IOError; end; finally; print close file; endtry; end"`.
Statements: 0 `call main`, 1 `try`, 2 `call open`, 3 `throw IOError`, 4 `end`, 5 `finally`, 6 `print close file`, 7 `endtry`, 8 `end`.
Run 0, 1, 2 and 3. Unwinding pops `open` (its `end`, statement 4, is skipped). The top is a try in the body phase,
so statement 4 is skipped and statement 5 runs. Statement 6 prints `close file`. Statement 7 closes the try and the pending
`IOError` continues. Unwinding pops `main`, the stack is empty, so `IOError` is uncaught and statement 8 is skipped.
Result: `{"trace": [0, 1, 2, 3, 5, 6, 7], "output": ["close file"], "uncaught": "IOError"}`.

---

## utf8-encoding

**Input:**
- `mode`: `"encode"` or `"decode"`.
- `text`: text, up to 24 characters. Used only when `mode` is `"encode"`. Each code point is one character.
- `bytes`: text, up to 48 characters. Used only when `mode` is `"decode"`. Split on whitespace. Each piece must be exactly
  two hex digits (either case). An empty text is an empty byte list. Any other piece makes the result `null`.

**Result:**
- encode: `{"bytes": [string, ...], "roundTrip": string}`. Each byte is two uppercase hex digits.
  `roundTrip` is the decoding of the produced bytes (rule below).
- decode: `{"codePoints": [int, ...], "text": string}`.
- A bad hex piece in decode mode: `null`.

**Conventions (encode):**
- For each code point `c` in order: if `0xD800 <= c <= 0xDFFF` (a surrogate), replace it with `0xFFFD` first.
- `c < 0x80`: one byte, `c`.
- `c < 0x800`: two bytes, `0xC0 | (c >> 6)` then `0x80 | (c & 0x3F)`.
- `c < 0x10000`: three bytes, `0xE0 | (c >> 12)`, then `0x80 | ((c >> 6) & 0x3F)`, then `0x80 | (c & 0x3F)`.
- otherwise: four bytes, `0xF0 | (c >> 18)`, then `0x80 | ((c >> 12) & 0x3F)`, then `0x80 | ((c >> 6) & 0x3F)`, then `0x80 | (c & 0x3F)`.

**Conventions (decode):** work from left to right with position `i`, byte `b = bytes[i]`:
- `b < 0x80`: one character, `cp = b`, length 1.
- `0xC2 <= b <= 0xDF`: length 2, `cp = b & 0x1F`. `0xE0 <= b <= 0xEF`: length 3, `cp = b & 0x0F`.
  `0xF0 <= b <= 0xF4`: length 4, `cp = b & 0x07`.
- Any other lead byte (`0x80` to `0xC1`, or `0xF5` to `0xFF`) is invalid.
- For length > 1: the sequence must fit (`i + length <= n`). Each of the `length - 1` following bytes must have
  `(byte & 0xC0) == 0x80`; for each, `cp = (cp << 6) | (byte & 0x3F)`.
- The sequence is valid only when `cp >= min`, where `min` is `0x80`, `0x800` or `0x10000` for length 2, 3 or 4
  (this rejects overlong forms), `cp <= 0x10FFFF`, and `cp` is not in `0xD800..0xDFFF`.
- Valid: output `cp` and move `i` forward by the length.
- Invalid: output `0xFFFD` and move `i` forward by **exactly one byte**. (This is a deliberate simpler rule: the
  next byte is then tried as a fresh lead byte, so a bad lead followed by good continuation bytes yields one
  replacement and then the continuation bytes each yield another replacement.)
- `text` is the characters for `codePoints` joined in order.

**Worked example (encode):** `text = "€"` (the euro sign, U+20AC = 8364). In binary 0010 0000 1010 1100.
Three bytes: `1110` + `0010` gives `E2`; `10` + `000010` gives `82`; `10` + `101100` gives `AC`.
Result: `{"bytes": ["E2", "82", "AC"], "roundTrip": "€"}`.

**Worked example (decode):** `bytes = "C0 80 41"`. `C0` is not a valid lead byte, so `FFFD` and move one byte.
`80` is not a valid lead byte, so `FFFD`. `41` is `A`.
Result: `{"codePoints": [65533, 65533, 65], "text": "��A"}`.

---

## map-filter-reduce

**Input:**
- `arr`: list of integers, 0 to 8 items, each -9 to 9.
- `fn`: one of `"square"` (`f(x) = x * x`), `"double"` (`f(x) = x + x`), `"negate"` (`f(x) = 0 - x`).
- `above`: integer, -50 to 50.

**Result:** `{"mapped": [int, ...], "kept": [int, ...], "total": int, "running": [int, ...]}`

**Conventions:**
- `mapped[i] = f(arr[i])`, in input order, one output per input.
- `kept` is `[y for y in mapped if y > above]`, in order. The comparison is strict: a value equal to `above` is dropped.
- `total` starts at 0. For each `y` in `kept`, in order, `total = total + y`. With nothing kept, `total = 0`.
- `running[k]` is the total after the k-th kept value: `running[k] = kept[0] + ... + kept[k]`. Empty when nothing is kept.
- Every value is a plain integer. Negative numbers and zero behave normally.

**Worked example:** `arr = [1, 2, 3, 4, 5]`, `fn = "square"`, `above = 10`.
`mapped = [1, 4, 9, 16, 25]`. Keep values above 10: 9 is not, so `kept = [16, 25]`.
`total = 0 + 16 + 25 = 41`, and `running = [16, 41]`.
Result: `{"mapped": [1, 4, 9, 16, 25], "kept": [16, 25], "total": 41, "running": [16, 41]}`.

---

## closure-capture

**Input:**
- `count`: integer, 0 to 6. The loop count.

**Result:** `{"byValue": [int, ...], "late": [int, ...]}`. Each list has one entry per closure, in the order the
closures are called. Closures are called in the order they were created.

**Conventions:**
- One shared variable `i`. Start with `i = 0`. While `i < count`: create closure `k`, where `k` is the number of closures
  made so far (`0, 1, ...`); the closure holds **a copy of `i` taken now** (the by-value capture) and **a link to the
  shared `i`** (the late binding); then `i = i + 1`.
- After the loop, `i = count` (the loop ends when the test fails, after the increment).
- Then call each closure in creation order:
  - a by-value closure returns the copy it took, which is `k`;
  - a late closure returns the shared `i` at the moment it is called, which is `count`.
- So `byValue = [0, 1, ..., count-1]` and `late = [count, count, ...]` with `count` entries (both empty when `count = 0`).
- Nothing else is called. No closure changes the shared variable.

**Worked example:** `count = 3`. Closures `k = 0, 1, 2` capture the copies `0, 1, 2`, and all link to the shared `i`.
After the loop `i = 3`. Calling them in order: the by-value closures return `0, 1, 2`; the late closures each return `3`.
Result: `{"byValue": [0, 1, 2], "late": [3, 3, 3]}`.

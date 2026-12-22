# Guide review: prog.json (learner's pass)

Source: `/home/claude/nexus-os/data/guides/prog.json` (read only, not modified).
Reader profile: motivated beginner learning C, C++, Java, Python and C#.
Method: read each topic in order (body, analogy, example, mistakes, terms, check, summary), hand-traced each example's output, and checked the quick-check answers. Only issues where I got stuck or where a statement looks wrong are listed.

Scope: 8 skills, 156 topics. Scores are 1 (unusable) to 5 (clear). Topic ids use the form `skill/topic-slug`.

Cross-skill items are listed once, in the Cross-cutting section at the end.

---

## prog.types (clarity 3/5)

Biggest improvement: correct the Python claim in `prog.types/hello-world-and-main` and make the Python column of each example match real behavior.

- `prog.types/hello-world-and-main`: body says Python reports syntax errors "when that line is reached". This is false. Python parses the whole file before running, so a syntax error anywhere stops the file from starting. A beginner who believes the body will be confused by a file that fails with no output.
- `prog.types/variables-constants`: "b = a copies the current value" is stated as universal. For Python and Java objects it copies a reference, not the value. The learner cannot predict the output of a later mutation example.
- `prog.types/binary-and-bitwise`: the table uses `0b1100` before the `0b` prefix is explained. Stuck at this point with no definition.
- `prog.types/floating-point-precision`: "Division by zero gives inf or nan" is true for C and Java floats but not for Python, which raises `ZeroDivisionError` for float division by zero. No language qualifier is given.
- `prog.types/characters-ascii-unicode`: body uses `len("cafe with accent")` while the example uses "café". The two strings differ, so the learner cannot tell which length the output refers to.
- `prog.types/type-inference`: example calls `typeid(...)`, which is never defined in the topic. Output "3 1 2\n11 3 3.5" cannot be traced without knowing what `typeid` returns.
- `prog.types/static-dynamic-typing`: duplicated in `prog.paradigms/static-dynamic-typing` (see Cross-cutting).
- `prog.types/boxing-wrapper-classes`: duplicated in `prog.oop` (see Cross-cutting).

## prog.control (clarity 3/5)

Biggest improvement: state one stack-trace order and use it everywhere.

- `prog.control/call-stack-frames`: says a stack trace is "newest first". This contradicts `prog.control/debugging-stack-traces`, which says Python prints "the oldest call first". A learner who reads both cannot tell which order is correct.
- `prog.control/debugging-stack-traces`: says to find "the first line that is your code". The mistakes section says to read the failing frame, which is the last one. The two instructions point to different frames.
- `prog.control/file-handling-io-streams` (Java): says to "wrap FileInputStream in BufferedReader". This does not compile. `BufferedReader` needs a `Reader`, so the learner must go through `InputStreamReader` or `FileReader`.
- `prog.control/compile-link-makefile`: example redirects with `2>/dev/null`, which hides the real linker error the topic is teaching about. It also writes `util.c` and `main.c` into the current directory with no note.
- `prog.control/recursion`: duplicated in `prog.paradigms` (see Cross-cutting).
- `prog.control/file-handling-io-streams`: duplicated in `prog.heap` (see Cross-cutting).

## prog.pointers (clarity 4/5)

Biggest improvement: give the C fragment in `prog.pointers/null-pointers-optional` its missing definitions.

- `prog.pointers/multidimensional-arrays`: says Python grids are stored row-major. A list of lists is not one contiguous block, so the row-major claim does not apply. Stuck on why the memory layout example says what it says.
- `prog.pointers/null-pointers-optional`: the C fragment uses `Node` and `find` without defining or declaring them. The learner cannot compile or trace it.
- `prog.pointers/segmentation-faults`: body says the OS kills the program on a segfault. The example installs a `SIGSEGV` handler and prints from it. The output depends on undefined behavior, so it may differ by compiler or OS. The topic does not say so.
- `prog.pointers/buffer-overflow`: duplicated in `prog.heap` and `prog.types` (see Cross-cutting).

## prog.heap (clarity 3/5)

Biggest improvement: make each example self-contained, and explain the setup line that changes the output.

- `prog.heap/malloc-calloc-realloc-free`: says `calloc` "checks that the multiplication does not overflow". The C standard does not guarantee this in every implementation, so the claim is at best platform-specific. Presented as fact.
- `prog.heap/new-delete-cpp`: output omits some destructor lines. The reason is C++17 guaranteed copy elision, which the topic never names. A learner counting the lines will think the output is wrong.
- `prog.heap/memory-error-tools`: the example is a sample text report, not a runnable program. The OUTPUT section is a placeholder. The learner cannot reproduce anything here.
- `prog.heap/reference-counting-cycles`: the example calls `gc.disable()`, which is a Python function never introduced in this topic or earlier. Without it the cycle example does not demonstrate what the topic claims.
- `prog.heap/file-handling-io-streams`: duplicated in `prog.control` (see Cross-cutting).

## prog.oop (clarity 4/5)

Biggest improvement: correct the C# enum and sealed-class statements in `prog.oop/enums-sealed-final`.

- `prog.oop/enums-sealed-final`: calls C# enums "real classes". They are value types with a named integral underlying type, not classes. The same topic says sealed classes arrived in "C# 9+". `sealed` classes exist since C# 1.0.
- `prog.oop/boxing-wrapper-classes`: duplicated in `prog.types` (see Cross-cutting).

## prog.poly (clarity 4/5)

Biggest improvement: say which language the vtable example is a model of, not a copy of the compiler's output.

- `prog.poly/vtables-dynamic-dispatch`: calls the C example "exactly what the C++ compiler generates". That is an overstatement. Real compilers vary in layout, and the C code is a hand-made model.
- `prog.poly/virtual-destructors-slicing`: OUTPUT includes destructor lines printed at the end of `main`. The topic never explains why they appear, so the learner cannot predict them.
- `prog.poly/polymorphism`: body says "The example uses a Python list", but the code uses a tuple. The learner reading the body and then the code will be unsure which one the example depends on.
- `prog.poly/streams-linq`: duplicated in `prog.paradigms` (see Cross-cutting).

## prog.concurrency (clarity 4/5)

Biggest improvement: replace the JavaScript example in `prog.concurrency/event-loops` with one of the five languages in scope, or label it clearly as out of scope.

- `prog.concurrency/threads-and-processes`: the example's output is the same whether or not the processes share memory. The example therefore does not show the point the topic makes.
- `prog.concurrency/creating-threads`: the C example needs `-pthread` at compile time. The topic does not mention this, so a learner who compiles without the flag gets link errors.
- `prog.concurrency/deadlock`: body says the program "builds" the wait-for graph. The code takes a prebuilt dictionary as input and never builds it. The learner is told one thing and shown another.
- `prog.concurrency/event-loops`: the example is JavaScript. The guide's declared scope is C, C++, Java, Python and C#. The learner has no way to run it in the stated languages.

## prog.paradigms (clarity 3/5)

Biggest improvement: remove the duplicated topics and keep one canonical version of each.

- `prog.paradigms/static-dynamic-typing`: duplicates `prog.types/static-dynamic-typing`. It also says Java has "dynamic" typing. Only C# has the `dynamic` keyword, so the claim is wrong for Java.
- `prog.paradigms/type-inference`: duplicates `prog.types/type-inference`. The body says `auto` is used "for each variable", but in the example the total is declared `int`, which is not the `auto` result the body implies.
- `prog.paradigms/imperative-vs-declarative`: the SQL setup (`CREATE` and `INSERT`) is not explained. The learner cannot tell what table is being queried.
- `prog.paradigms/python-sets-dicts`: the table puts an unescaped `a | b` inside backticks, which breaks the table in GitHub-flavored Markdown renderers.
- `prog.paradigms/package-managers`: the example output depends on whether the code runs inside a virtual environment. `importlib.metadata.version("pip")` can also raise an exception when the package is missing. The OUTPUT section is blank, so the learner has no expected result to compare against.
- `prog.paradigms/recursion`, `prog.paradigms/streams-linq`, `prog.paradigms/type-inference`: duplicated in other skills (see Cross-cutting).

Topics 13 to 18 (`decorators-annotations`, `optional-null-safety`, `assertions-unit-testing`, `json`, `regular-expressions`, `package-managers`) were read in order. No further issues beyond those listed.

---

## Clarity scores and biggest improvement

| Skill | Score | Biggest improvement |
|---|---|---|
| prog.types | 3 | Correct the Python syntax-error claim in `prog.types/hello-world-and-main`, and mark language-specific rules (references, division by zero). |
| prog.control | 3 | State one stack-trace order and use it in `prog.control/call-stack-frames` and `prog.control/debugging-stack-traces`. |
| prog.pointers | 4 | Define `Node` and `find` in `prog.pointers/null-pointers-optional`. |
| prog.heap | 3 | Make the examples self-contained and explain setup lines such as `gc.disable()` and copy elision. |
| prog.oop | 4 | Correct the C# enum and sealed-class statements in `prog.oop/enums-sealed-final`. |
| prog.poly | 4 | Describe the C vtable example as a model, not compiler output. |
| prog.concurrency | 4 | Replace the JavaScript example in `prog.concurrency/event-loops` with an in-scope language. |
| prog.paradigms | 3 | Remove the duplicated topics and keep one canonical copy of each. |

---

## Cross-cutting issues

Duplicated topics (same concept in two skills, with differing wording or claims):

- Boxing and wrapper classes: `prog.types/boxing-wrapper-classes` and `prog.oop/boxing-wrapper-classes`.
- Static and dynamic typing: `prog.types/static-dynamic-typing` and `prog.paradigms/static-dynamic-typing`.
- Type inference: `prog.types/type-inference` and `prog.paradigms/type-inference`.
- File handling: `prog.control/file-handling-io-streams` and `prog.heap/file-handling-io-streams`.
- Recursion: `prog.control/recursion` and `prog.paradigms/recursion`.
- Buffer overflow: `prog.pointers/buffer-overflow`, `prog.heap/buffer-overflow` and `prog.types/buffer-overflow`.
- Streams and LINQ: `prog.poly/streams-linq` and `prog.paradigms/streams-linq`.

Recommendation: keep one canonical topic per concept, and have the other skills link to it.

Examples that are not self-contained: `prog.heap/memory-error-tools`, `prog.heap/reference-counting-cycles`, `prog.pointers/null-pointers-optional`, `prog.paradigms/imperative-vs-declarative`, `prog.paradigms/package-managers`. Each needs its missing definitions, setup lines, or runnable output.

Language scope: `prog.concurrency/event-loops` uses JavaScript, which is outside C, C++, Java, Python and C#.

---

## Scope note

- I read the whole file as a beginner would, in order. I hand-traced every example's output and checked the arithmetic in the examples where it mattered.
- I did not check the guide against the NEXUS-CS question bank or the simulations.
- Scores and the biggest-improvement picks are my judgment as a learner, not measured data.
- Only this file was written. No other file in the repository was edited.

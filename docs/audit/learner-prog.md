# Beginner test: Programming (prog), 8 skills

Method (AUDIT_BRIEF, Team B): read each skill in curriculum order as a complete beginner. For each skill I read its title `t`, `aha`, the three `mis` items, the hook, every lesson caption (`t:` and `x:`) in order, and the breakout text. Quotes are exact. Scale: 5 = followed every step with no help; 1 = lost at the first caption.

Source files: `data/curriculum_graph.json` (nodes `prog.*`), `site/lessons/prog.js` (text extracted by running the file with a stubbed `NX.register`).

## prog.types: Types, variables & memory layout (3/5)

- Undefined terms: "bits" (used from step 1 on; only "byte" is given a size), "two's complement", "char", "little-endian", "padding", "undefined behaviour", "uint8_t" and "int32_t" (never said to mean fixed-width integers), "compiler", "0x1000" (hexadecimal is never explained).
- First lost: "uint8_t c = 65 claims one box and writes the bits for 65 into it." The lesson never says how 65 becomes eight 0s and 1s, so "the bits for 65" is a claim I cannot check. Step 3 ("the top bit is worth 128") then assumes a place-value system I was never taught.
- Also hard: "lowest byte at the lowest address (little-endian, as on most CPUs)." Two unexplained terms in one parenthesis.
- Missing: a place-value row (128 64 32 16 8 4 2 1) with 65 written out as 0100 0001; one worked case of -1 as 1111 1111; a sentence on why byte order matters (reading a file or network packet); a real use (colour channels in an image, file headers).
- Three questions nothing answers:
  1. Why is the top bit worth 128 and not 100?
  2. How does -1 become eight 1s, and why is that the same pattern a byte shows as 255?
  3. When does a working programmer ever need to know the byte order?

## prog.control: Control flow, functions & the call stack (3/5)

- Undefined terms: "fact" (never named as factorial, and the rule is never written in words), "recursion", "argument", "main" (given a tray without saying it is the program's entry point), "base case", "stack overflow", "return value".
- First lost: "Calling fact(4) puts a new tray on top." The tray metaphor is clear, but "fact" has never been introduced, so I cannot tell what the function is for. The rule only appears implicitly in step 5: "multiplies its n by the value handed back".
- Missing: the fact function in 3 lines in a caption (the lesson mentions the base case and returns but never shows the code); a number trace ("fact(4) = 4 x 3 x 2 x 1 = 24") with each return value; a one-sentence definition of recursion; why it matters (deep recursion crashes real programs; tree walks use it).
- Three questions nothing answers:
  1. What exactly does fact compute, and what rule links fact(4) to fact(3)?
  2. Where is the stack stored, and why is it only 1 to 8 MB?
  3. How do I decide between recursion and a loop?

## prog.pointers: Pointers & references (2/5)

- Undefined terms: "&" (address-of), "*" (used both in a declaration, "int *p", and as dereference, "*p", with no note that these differ), "dereference", "NULL", "free", "dangling pointer", "allocator", "64-bit machine", "pointer arithmetic" and "Java references" (both only in misconceptions, never explained). The hook's "tied to it with string" can also be read as a literal string type.
- First lost: "int *p = &x makes another box, at its own address 0x2008." The syntax "int *p" and "&x" is never explained, and the same star means "make a pointer" here and "follow the pointer" in step 3. The next sentence, "What it holds is the number 0x2000", gives no reason why p sits at 0x2008 rather than 0x2004, even though x is only a 4-byte int in the previous skill.
- Missing: a three-line code trace (int x = 42; int *p = &x; *p = 7; then x is 7); a table of the symbols (& = address of; * in a declaration vs * in an expression); a note that 0x means hexadecimal; a plain statement of what a Java object reference is and why it is not a pointer; why it matters (passing large data, arrays, the usual crash).
- Three questions nothing answers:
  1. Why does the same * mean "make a pointer" in one line and "follow the pointer" in another?
  2. Is a Java variable that holds an object a pointer?
  3. If a dangling pointer does not crash, how does a learner find the bug?

## prog.heap: Heap allocation & object lifetimes (3/5)

- Undefined terms: "heap" (the caption never says it is a region of memory separate from the stack), "malloc" and "free" (never called functions or said to be C), "tag" (metaphor), "goes out of scope", "OS", "garbage collector", "unreachable", "leak" (first used in the breakout), "fragmentation" (defined only by example).
- First lost: "malloc(32) looks for the first empty stretch big enough, marks it used and returns its address." The sentence leans on an unexplained word ("heap") and gives 32 with no unit. Step 2 then says "free(b) gives the 16 bytes back", so I cannot tell whether b is the 32-byte block from step 1. This is a clarity defect, not only a missing definition.
- Missing: a one-sentence heap-versus-stack definition; a short C snippet that matches the crate picture (malloc, use, free); a note that Java and Python have no free() and rely on a collector, which answers the misconception directly; why leaks matter (a leaking server grows until it is killed, as the breakout says, but the caption never shows a server).
- Three questions nothing answers:
  1. Does b in step 2 point at the 32-byte block from step 1?
  2. In Java, who calls the equivalent of free(), and what does "unreachable" mean in code?
  3. When malloc finds no space big enough, does it return NULL, and what should the program do?

## prog.oop: Classes, objects & encapsulation (2/5)

- Undefined terms: "encapsulation" (the title; never defined in any caption), "field", "method", "private" (defined by example only), "public", "compile-time rule", "debugger", "getter" and "setter" (only in a misconception), "constructor" (new is used, the term is not).
- First lost: "class Account lists one field, balance, and two methods." "Field" and "method" are not defined, and only one of the two methods is ever named (withdraw). The other one stays invisible for the rest of the lesson. Step 3 also says "b holds only 30", but step 2 never gives b's starting balance, so that number arrives with no source.
- Missing: the class shown in full (5 to 6 lines) in a caption; both methods named; b's opening balance stated; one-line definitions of field, method and encapsulation; a second real-world example besides the bank account; a comparison with a C struct, which beginners often know; why it matters (one bad outside write can break every method that trusts the rule).
- Three questions nothing answers:
  1. What is the second method, and does new run any code when it builds the house?
  2. What is a getter or a setter, and why does adding one not give encapsulation?
  3. If private is only a compile-time rule, what stops a running program from breaking the balance?

## prog.poly: Inheritance, polymorphism & virtual dispatch (2/5)

- Undefined terms: "inheritance" (the title; never defined), "polymorphism", "base" and "derived" (used without a stated relationship), "overloading" and "overriding" (only in a misconception), "vptr" and "vtable" (vtable is described as "one shared directory per class", the name is then used without a link), "slot 0", "virtual" (first used in step 2, explained only in the breakout), "Shape::label" notation, "override" (step 4).
- First lost: "Shape *s = new Circle(2) declares s as a pointer to Shape, but the object it points at really is a Circle." The caption never says that Circle is a kind of Shape, so I cannot tell why the assignment is allowed. The star and "new" syntax are also unexplained.
- Missing: a small class tree in plain words (Shape, with Circle and Square as kinds of Shape); a definition of "virtual" before step 2 uses it; a short contrast of overloading (same name, different parameters, picked when compiling) and overriding (a subclass replaces a parent's method); a real use (a list of drawable shapes, one loop calling draw()); a note on the cost of the vtable (memory and an extra jump per call).
- Three questions nothing answers:
  1. What is the difference between overloading and overriding, given the misconception says they are not the same?
  2. What does a vtable cost in memory and speed per call?
  3. If Shape has no area method at all, what does s->area() do?

## prog.concurrency: Threads, races & locks (3/5)

- Undefined terms: "thread" (first used in step 1 with no definition), "register", "scheduler", "mutex" (step 4, used as a synonym for "lock" without a link), "race" (the title), "interleaving", "atomic" and "volatile" (both only in the breakout), "Order slider" (a control the caption refers to, but the text never says what to look for).
- First lost: "Between any two of those moves, the thread can be paused." I do not know what a thread is, or who pauses it or why. Step 3 then says "Of the 20 possible orders of these six moves, 18 lose an update." The lesson never shows how to count orders, so I cannot check the number.
- Missing: a definition of a thread (and how it differs from a process); a one-line definition of a race condition; how the 20 orders are counted (choose which 3 of the 6 slots belong to thread A); what "atomic" means in the language being taught; a real example (two people selling the last ticket).
- Three questions nothing answers:
  1. Is a thread the same as a process, or a CPU core?
  2. How do I know which interleavings my own program can produce?
  3. How much slower is a lock in a program that takes it millions of times?

## prog.paradigms: Paradigms: imperative, functional & generic (2/5)

- Undefined terms: "imperative" (used as a label in step 1, never defined), "generic" and "generics" (step 3 says "stamp out a copy per type at compile time" with no definition), "multi-paradigm", "composes", "run-time cost", "xs" (a variable name used with no code visible), "default argument" (the breakout depends on it), "double" in "the second returns double" (the caption never says map doubles numbers; the word is ambiguous).
- First lost: "xs itself is never changed." The name xs was never introduced and the code is not shown in the text, so I cannot see which list is being filtered or mapped. The next sentence, "Python runs both styles happily: it is multi-paradigm.", is also undefined.
- Missing: the loop and the pipeline side by side (step 1 says "The loop" and step 4 refers to "each machine", but no code is in the text); one-line definitions of imperative and functional; an example of a generic function with two different types; the default-argument idea explained before the breakout, not inside it; a real use for pure functions (testing).
- Three questions nothing answers:
  1. Which style should I use day to day in Python, and why?
  2. What is a default argument, and why does it keep state between calls?
  3. Do Java generics cost anything at run time, given the caption only contrasts C++ and Rust?

## Most common problem in prog

Every one of the 8 skills uses at least one term before any caption defines it. Often the term is in the title or the aha, and no caption ever defines it (encapsulation, inheritance, generics, threads, a stack-frame "fact"). The second most common problem is captions that point at code, a table or a chart the text never shows ("xs", "the loop", "the table", "the Order slider").

## Weakest five (by score; ties broken by concrete errors)

1. prog.poly (2): inheritance never defined; the key relationship is missing from step 1.
2. prog.oop (2): the second method is never named; b's starting balance is never given.
3. prog.paradigms (2): generic and imperative undefined; "xs" never shown; the breakout's default argument is untaught.
4. prog.pointers (2): the & and * syntax is never explained, and the same * means two things.
5. prog.heap (3): the caption says malloc(32), then free(b) gives back 16 bytes, with no link between them.

Scores 3 (not in the weakest five): prog.types, prog.control, prog.concurrency.

## Cross-domain order note

prog.heap uses "OS" before the operating-system domain teaches it. prog.paradigms uses a Python default argument in a breakout that no skill teaches.

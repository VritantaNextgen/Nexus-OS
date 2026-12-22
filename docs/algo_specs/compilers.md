# Algorithm specs: group "compilers"

These specs are the input/result contract for `site/algos/compilers.js`. A second implementer must be able to reproduce every result exactly from this file alone. Results are JSON values. `null` means "no answer".

## Shared conventions

- **Letters and names.** Variables and state names are written as given. "Sorted" means plain string comparison by character code (so `$` < `(` < `)` < `*` < `+` < `eps` < `id`), except where a section says that numbers are sorted numerically.
- **Indices** are 0-based. Positions in text are 0-based offsets in UTF-16 code units, which is how JavaScript string indices count. A character outside the Basic Multilingual Plane (such as most emoji) takes two units, and the length limits count units too.
- **Nonterminals and terminals** (grammar sections). A token that is exactly one capital letter `A` to `Z` is a nonterminal. Any other token is a terminal. The token `eps` written alone on a right side means the empty right side; `eps` together with other symbols is invalid. `$` is the end marker and may not be written in a grammar.
- **Grammar text.** Rules are separated by `;` or by a newline. A rule is `X -> alt | alt | ...`, where `X` is one capital letter. Symbols in an alternative are separated by spaces. The start symbol is the left side of the first rule. Every nonterminal used on a right side needs a rule. Productions are numbered `0, 1, 2, ...` in the order their alternatives appear, and the nonterminals are listed in the order they first appear as a left side. Empty pieces between rules (for example after a final `;`) are ignored. An empty alternative, as in `S -> a |`, is invalid; write `eps` for the empty right side. Spaces around `->` are optional (`S->a` is the same as `S -> a`). Two rules may give alternatives for the same nonterminal; the alternatives are numbered in the order written. The token `->` on a right side is a terminal. Anything that fails these rules makes the result `null`.
- **Rounding.** Only `recursive-descent` returns a non-integer value. It uses `Math.round(x * 100) / 100`, where halves round toward plus infinity (so -0.125 gives -0.12).
- **Empty input.** The empty program, empty expression or empty pattern is `null` unless a section says otherwise.

---

## maximal-munch-lexer

**Input:**
- `src`: text, 0 to 40 UTF-16 code units, any characters (see the indices convention above).

**Token table** (rules in this priority order; the number is the rule index):
0. keyword `if` (token type `if`)
1. keyword `while` (type `while`)
2. keyword `return` (type `return`)
3. identifier: the pattern `[A-Za-z_][A-Za-z0-9_]*` (type `id`)
4. integer: the pattern `[0-9]+` (type `int`)
5. to 17. operators, in this order: `==`, `<=`, `>=`, `!=`, `=`, `<`, `>`, `+`, `-`, `*`, `/`, `(`, `)`. The token type is the operator text itself.

**Result:** `{ "tokens": [[type, lexeme, start], ...], "error": null or {"at": integer, "char": string} }`
- `lexeme` is the matched text; `start` is its 0-based position in `src`.
- `error` is `null` when the whole text was read. Otherwise it gives the position and the character where no rule matched. `char` is the single code unit `src[at]`, so for a character outside the Basic Multilingual Plane it can be half of a surrogate pair.

**Conventions:**
- Start at position `p = 0`. Repeat while `p` is less than the length of `src`:
  - If `src[p]` is a space (the space character only), move to `p + 1` and emit nothing. Tabs and other characters are not spaces.
  - Otherwise, for each rule in table order, compute `m`: the length of the longest text starting at `p` that the rule matches (keywords and operators match their literal text only; identifiers and integers match their pattern as far as they go). `m` is 0 when the rule does not match.
  - Let `best` be the largest `m`. The winning rule is the first rule in table order with `m = best`. This is maximal munch with the earlier rule winning ties.
  - If `best` is 0, stop and set `error` to `{"at": p, "char": src[p]}`.
  - Otherwise emit `[type, lexeme, p]` with `lexeme = src[p .. p + best - 1]`, and move `p` to `p + best`.
- If the loop finishes, `error` is `null`.
- No rule matches a space, so no token ever contains one.
- Empty `src` gives `{ "tokens": [], "error": null }`.
- The start positions are the fingerprint: they fix every token boundary.

**Worked example:** `src` = `a<==b`.
- Position 0: `a` matches identifier (length 1). Emit `["id", "a", 0]`.
- Position 1: `<=` matches length 2; `<` matches length 1. Longest is `<=`. Emit `["<=", "<=", 1]`.
- Position 3: `==` does not match (the next text is `=b`); `=` matches length 1. Emit `["=", "=", 3]`.
- Position 4: `b` matches identifier. Emit `["id", "b", 4]`.
Result: `{ "tokens": [["id","a",0], ["<=","<=",1], ["=","=",3], ["id","b",4]], "error": null }`.

**Gen:** a string of 0 to 12 characters drawn from `if x1=<>+-*/() 2` (each character chosen uniformly, the space included).

---

## nfa-to-dfa

**Input:**
- `regex`: text, 1 to 12 characters, from `a`, `b`, `|`, `*`, `(`, `)`.

**Pattern grammar** (`*` binds tightest, then concatenation, then `|`):
- `expr` := `term` ( `|` `term` )*
- `term` := `factor` one or more times (concatenation)
- `factor` := `atom` `*`*  (zero or more stars)
- `atom` := `a` | `b` | `(` `expr` `)`

The pattern is invalid, and the result is `null`, when it is empty, has an empty term (for example `a|`, `()` or `|a`), has an unmatched parenthesis, or has characters left over after the parse (for example `a)b`).

**Result:** `{ "nfaStates": integer, "dfa": [ {"name": string, "accept": boolean, "a": string or null, "b": string or null}, ... ] }`
- `nfaStates` is the number of NFA states that Thompson's construction creates.
- `dfa` lists the DFA states in discovery order. The first entry is the start state.
- `a` and `b` name the target DFA state for that letter, or `null` when there is no transition.

**Conventions:**
- **Thompson's construction.** Every fragment has one start state and one accept state. States are numbered `0, 1, 2, ...` in the order they are created:
  - A letter `c`: create the start state, then the accept state. Add the arrow `start -c-> accept`.
  - A concatenation `X1 X2 ... Xk`: build `X1`, then `X2`, and so on. For each neighbouring pair, add an `eps` arrow from the accept state of the earlier fragment to the start state of the next. Creates no states.
  - An alternation `X1 | ... | Xk`: build `X1`, ..., `Xk` in order. Then create a new start state, then a new accept state. Add `eps` arrows from the new start to the start of each `Xi`, and from the accept of each `Xi` to the new accept.
  - A star `X*`: build `X`. Then create a new start state, then a new accept state. Add `eps` arrows: new start to the start of `X`, new start to the new accept, accept of `X` to the start of `X`, accept of `X` to the new accept.
  - The NFA start and accept are the start and accept of the whole pattern.
  - `nfaStates` = 2 × (letters) + 2 × (alternation operators) + 2 × (stars), where an alternation with `k` options counts once.
- **Closure.** `closure(S)` is every state reachable from a state in `S` by `eps` arrows, including `S` itself. Written as a sorted list of numbers.
- **Move.** `move(S, c)` is every state `t` such that some `s` in `S` has an arrow `s -c-> t`.
- **Names.** A DFA state is named by its NFA-state set, sorted numerically, joined by commas, and wrapped in braces with no spaces. Example: `{0,2,3}`.
- **Subset construction.**
  - Start: `S0 = closure({NFA start})`. It is the first state of the queue.
  - Process the queue in order. For a state `X`, and for `c` = `a` then `b`:
    - `M = move(X, c)`. If `M` is empty, the transition is `null`. (No empty DFA state is ever created.)
    - Otherwise `Y = closure(M)`. If the name of `Y` is new, append it to the list, which is also the queue.
    - The transition `X -c-> Y` is recorded as the name of `Y`.
  - A DFA state accepts when its set contains the NFA accept state.

**Worked example:** `regex` = `a|b`.
- Letter `a`: states 0 and 1. Letter `b`: states 2 and 3. Alternation: new start 4, new accept 5. `eps` arrows 4→0, 4→2, 1→5, 3→5. So `nfaStates` = 6.
- Start: `closure({4})` = `{0,2,4}`. Name `{0,2,4}`. Not accepting.
- On `a`: `move` = `{1}`; closure `{1,5}`. Accepting.
- On `b`: `move` = `{3}`; closure `{3,5}`. Accepting.
- `{1,5}` and `{3,5}` have no moves.
Result: `{ "nfaStates": 6, "dfa": [ {"name":"{0,2,4}","accept":false,"a":"{1,5}","b":"{3,5}"}, {"name":"{1,5}","accept":true,"a":null,"b":null}, {"name":"{3,5}","accept":true,"a":null,"b":null} ] }`.

**Gen:** a random pattern of the grammar above, built by a seeded generator, of at most 12 characters (if it is longer, the pattern `ab` is used instead).

---

## dfa-minimization

**Input:**
- `trans`: text, up to 200 characters. Transitions separated by commas. Each transition is three tokens, `from letter to`, where the letter is `a` or `b`. The tokens are separated by one or more whitespace characters (spaces or tabs). Spaces around a transition are ignored, and an empty piece between commas (for example after a trailing comma) is ignored. State names are tokens with no spaces or commas.
- `start`: text, up to 8 characters. One state name. Spaces around it are ignored. An empty `start` makes the result `null`.
- `accept`: text, up to 60 characters. State names separated by one or more whitespace characters, with spaces around them ignored. May be empty.

**Validity.** The states are every name that appears in `trans`, in `start`, or in `accept`. The automaton is invalid, and the result is `null`, when any transition is malformed, when a `(from, letter)` pair appears twice, or when any state lacks an `a` arrow or a `b` arrow.

**Result:** `{ "count": integer, "classes": [[state, ...], ...], "rounds": integer }`
- `count` is the number of states of the minimal DFA.
- `classes` lists the equivalence classes of the reachable states. Each class is a sorted list of state names (plain order). The classes are ordered by their first (smallest) name.
- `rounds` is the number of refinement rounds performed, as defined below.

**Conventions:**
- **Reachability.** Start from `start` and follow `a` and `b` arrows. Keep only the states reached. Unreachable states are dropped before anything else.
- **Canonical numbering.** Within a partition, the reachable states are scanned in sorted order. Each class gets the next number the first time one of its members is seen. So classes are numbered `0, 1, 2, ...` by their smallest member.
- **Initial partition.** The accepting reachable states form one class and the non-accepting reachable states form another. Empty classes are left out. Number them canonically.
- **Round.** The signature of a reachable state `s` is the triple (class of `s`, class of its `a`-target, class of its `b`-target), using the current partition. Two states stay together only when their signatures are equal. Renumber canonically.
  - If the number of classes did not change, the round is the last round, and the partition is final.
  - Otherwise the new partition replaces the old one, and the next round begins.
- `rounds` counts every round performed, including the last round that splits nothing. Starting count is 0.
- The final partition is the answer. Each class is one state of the minimal DFA.

**Worked example:** `trans` = `0 a 1, 0 b 3, 1 a 2, 1 b 4, 2 a 0, 2 b 5, 3 a 4, 3 b 0, 4 a 5, 4 b 1, 5 a 3, 5 b 2`, `start` = `0`, `accept` = `0 3`.
- All six states are reachable. Initial partition: `{0,3}` is class 0 (accepting), `{1,2,4,5}` is class 1.
- Round 1 signatures: 0 → (0,1,0); 1 → (1,1,1); 2 → (1,0,1); 3 → (0,1,0); 4 → (1,1,1); 5 → (1,0,1). Three classes: `{0,3}`, `{1,4}`, `{2,5}`. The count changed from 2 to 3, so go on.
- Round 2 signatures (classes renumbered 0, 1, 2 for `{0,3}`, `{1,4}`, `{2,5}`): 0 → (0,1,0); 1 → (1,2,1); 2 → (2,0,2); 3 → (0,1,0); 4 → (1,2,1); 5 → (2,0,2). Still three classes, so stop.
Result: `{ "count": 3, "classes": [["0","3"],["1","4"],["2","5"]], "rounds": 2 }`.

**Gen:** 2 to 5 states named `q0`, `q1`, ...; each state gets one random `a` target and one random `b` target; `start` = `q0`; each state is accepting with probability one half (the list is space-separated, and may be empty).

---

## recursive-descent

**Input:**
- `expr`: text, up to 40 characters.

**Tokens.** A run of digits is an integer (no sign, leading zeros allowed). The operators are `+ - * / ( )`. Only the space character (U+0020) is skipped. Any other character, including a tab, makes the result `null`.

**Grammar** (left-associative operators):
- `expr` := `term` ( (`+` | `-`) `term` )*
- `term` := `factor` ( (`*` | `/`) `factor` )*
- `factor` := integer | `(` `expr` `)`

There is no unary minus. The text must be exactly one `expr` with no tokens left over.

**Tree.** Each integer is a leaf whose label is its value written as a JavaScript number prints it. Leading zeros do not show (`007` is labelled `7`). A very long integer is first rounded to the nearest double, so `12345678901234567890` is labelled `12345678901234567000`. Each binary operator makes a node with the operator as label and two children, the left operand first. Parentheses make no node.

**Result:** `{ "prefix": string, "value": number }`
- `prefix` is the tree written in prefix order: the node's label, then the prefix of its left child, then the prefix of its right child, with single spaces between items. A leaf is its number.
- `value` is the numeric value of the tree, computed with ordinary floating-point arithmetic, then rounded with the rounding rule in the shared conventions. Write `value` the way JavaScript's `JSON.stringify` writes a number: the shortest decimal that gives back the same double (so `12345678901234567000` is written in full).

**Conventions:**
- Any syntax error (empty text, missing operand, unmatched parenthesis, leftover tokens) gives `null`.
- A division whose right operand has value exactly 0 gives `null`, whatever the rest of the tree is.
- The tree shape is fixed by the grammar: `*` and `/` group before `+` and `-`, and equal-level operators group from the left.

**Worked example:** `expr` = `8 - 3 - 2`.
The parse reads `8`, then `-`, then `3`, which makes the node `-` (8, 3). Then `-` and `2` make the node `-` (that node, 2). Prefix form: `- - 8 3 2`. Value: (8 - 3) - 2 = 3.
Result: `{ "prefix": "- - 8 3 2", "value": 3 }`.

**Gen:** 2 to 4 random integers from 1 to 9, joined by random operators from `+ - * /`. When there are at least three numbers, the first three may be wrapped in parentheses.

---

## ll1-first-follow

**Input:**
- `grammar`: text, up to 200 characters, in the grammar notation of the shared conventions.

**Result:** `{ "first": {A: [symbol, ...]}, "follow": {A: [terminal, ...]}, "table": [[A, t, [i, ...]], ...], "conflicts": [[A, t, [i, ...]], ...] }`
- `first[A]` is the sorted FIRST set of `A`. It contains `eps` when `A` can derive the empty string.
- `follow[A]` is the sorted FOLLOW set of `A`. It contains `$` when `A` is the start symbol, and never contains `eps`.
- `table` lists every non-empty cell of the LL(1) table. Cells are listed by nonterminal (in nonterminal order), then by terminal (in sorted order, `$` included). Each entry is `[A, t, indices]`, where `indices` is the ascending list of production numbers in that cell.
- `conflicts` lists the cells in `table` that hold two or more productions, in the same format.

**Conventions:**
- **FIRST of a sequence** `X1 ... Xk`. Start with an empty set. For each `Xi` in order: if it is a terminal, add it and stop. If it is a nonterminal, add its FIRST set without `eps`; if `eps` is not in its FIRST set, stop. If every symbol was passed, add `eps`. The empty sequence gives `{eps}`.
- **FIRST sets.** Start with every nonterminal's FIRST set empty. Repeat passes over the productions in order: for `A -> alpha`, add FIRST(alpha) to FIRST(`A`). Stop after a pass that adds nothing.
- **FOLLOW sets.** Start with every FOLLOW set empty, then add `$` to FOLLOW of the start symbol. Repeat passes over the productions in order. For each occurrence of a nonterminal `B` in the right side of `A -> alpha B beta`: add FIRST(beta) without `eps` to FOLLOW(`B`); if `eps` is in FIRST(beta) (this includes an empty beta), also add all of FOLLOW(`A`). Stop after a pass that adds nothing.
- **Table.** For each production `i` in order, `A -> alpha`: put `i` in cell (`A`, `t`) for every terminal `t` in FIRST(alpha) other than `eps`. If `eps` is in FIRST(alpha), also put `i` in cell (`A`, `t`) for every `t` in FOLLOW(`A`). A cell is a set, so an index appears once.
- A nonterminal that is never used on a right side has an empty FOLLOW set, unless it is the start symbol.
- A grammar is LL(1) exactly when `conflicts` is empty.

**Worked example:** `grammar` = `S -> a S b | eps`.
- Productions: 0 is `S -> a S b`; 1 is `S -> eps`.
- FIRST(S) = {`a`, `eps`}. FOLLOW(S) = {`$`, `b`}.
- Table: production 0 under `a`. Production 1 under `$` and `b` (its right side is empty, so it takes FOLLOW(S)).
Result: `{ "first": {"S": ["a","eps"]}, "follow": {"S": ["$","b"]}, "table": [["S","$",[1]], ["S","a",[0]], ["S","b",[1]]], "conflicts": [] }`.

**Gen:** 2 or 3 nonterminals named `A`, `B`, `C` (the first rule is for `A`). Each has 1 or 2 alternatives. An alternative is either `eps` or 1 to 2 symbols chosen from the nonterminals and the terminals `a` and `b`.

---

## lr0-items

**Input:**
- `grammar`: text, up to 200 characters, in the same notation as ll1-first-follow. The same validity rules apply.

**Augmentation.** Let `S` be the start symbol. The augmented start symbol is `S'` (the letter followed by an apostrophe). Production 0 is `S' -> S`. The original productions keep their numbers from 1 on, in order.

**Items.** An item is a pair (production `p`, dot position `d`) with `0 <= d <= length of the right side`. Its text is `A -> alpha . beta`, where `alpha` is the first `d` symbols and `beta` is the rest, separated by single spaces. An empty `alpha` or `beta` leaves out its space. Examples: `S -> . a S`, `S -> a S .`, and for an empty right side `X -> .`.

**Closure** of a list `I` of items. Start with the items of `I` in their given order. For each item in the list, in order, whose dot is in front of a nonterminal `B`: for each production `q` of `B`, in production order, append the item (`q`, 0) if it is not already in the list. Repeat over the items that were appended. The closure is the final list, in that order.

**Goto** `goto(I, X)`. Kernel: for each item `(p, d)` of `I` in order whose symbol after the dot is `X`, add `(p, d + 1)` unless it is already there. The result is the closure of this kernel.

**States.**
- State 0 is the closure of the kernel `[(0, 0)]`.
- The identity of a state is its kernel, compared as a set of items.
- States are numbered in creation order. Process states in number order. For each state, list the symbols that appear after a dot in its closed list, in first-seen order. For each symbol `X`, compute `J = goto(I, X)`. If the kernel of `J` is new, give it the next number. Record the transition (state of `I`, `X`, state of `J`) in the order computed.

**Conflicts.** For each state, with `reduce items` = items with the dot at the end, other than production 0, and `shift items` = items whose symbol after the dot is a terminal:
- If there are two or more reduce items, record `[state, "reduce-reduce", [texts of the reduce items in state order]]`.
- If there is at least one reduce item and at least one shift item, record `[state, "shift-reduce", [texts of the reduce items in state order]]`.
- Reduce-reduce entries come before shift-reduce entries for the same state. A state with two or more reduce items and at least one shift item gets both entries, and each lists the same reduce items. For example, `S -> A | B | x y; A -> x; B -> x` gives state 4 a reduce-reduce entry and a shift-reduce entry, both listing `A -> x .` and `B -> x .`.

**Result:** `{ "states": [[item text, ...], ...], "transitions": [[from, symbol, to], ...], "conflicts": [[state, kind, [item text, ...]], ...] }`
- `states` lists each state's closed item list in closure order.
- `transitions` is in the order the transitions were recorded. Goto on nonterminals is included.

**Worked example:** `grammar` = `S -> a S | a`.
- Productions: 0 `S' -> S`, 1 `S -> a S`, 2 `S -> a`.
- State 0: `S' -> . S`, `S -> . a S`, `S -> . a`. Symbols: `S`, then `a`.
- State 1 = goto(0, `S`): `S' -> S .`.
- State 2 = goto(0, `a`): kernel `S -> a . S`, `S -> a .`; closure adds `S -> . a S`, `S -> . a`.
- State 2 has symbols `S` then `a`. goto(2, `S`) = state 3 with `S -> a S .`. goto(2, `a`) has kernel `S -> a . S`, `S -> a .`, which equals state 2's kernel, so it is state 2.
- Conflict in state 2: reduce item `S -> a .` beside shift items `S -> . a S` and `S -> . a`, so `shift-reduce`.
Result: `{ "states": [["S' -> . S","S -> . a S","S -> . a"], ["S' -> S ."], ["S -> a . S","S -> a .","S -> . a S","S -> . a"], ["S -> a S ."]], "transitions": [[0,"S",1],[0,"a",2],[2,"S",3],[2,"a",2]], "conflicts": [[2,"shift-reduce",["S -> a ."]]] }`.

**Gen:** the same generator as ll1-first-follow, with 2 or 3 nonterminals.

---

## three-address-code

**Input:**
- `expr`: text, up to 40 characters.

**Tokens.** A single lowercase letter `a` to `z` is a variable operand. A run of digits is a number operand. The operators are `+ - * /`, and the parentheses are `( )`. Only the space character (U+0020) is skipped. Any other character, including a tab, or two operands with no operator between them, makes the result `null`.

**Grammar** (left-associative operators, usual precedence):
- `expr` := `term` ( (`+` | `-`) `term` )*
- `term` := `factor` ( (`*` | `/`) `factor` )*
- `factor` := operand | `(` `expr` `)`

**Code generation.** Build the tree, then generate code by `gen(node)`:
- A leaf returns its operand text exactly as typed, so `007` stays `007` and is not converted to a number. It emits nothing.
- A binary node `op`, with left `L` and right `R`: first `l = gen(L)`, then `r = gen(R)`. Then create the next temporary `tk`, where `k` counts from 1 in the order instructions are emitted. Emit `tk = l op r`. Return `tk`.

**Result:** `{ "code": [instruction, ...], "result": string }`
- `code` lists the instructions in emission order. Each instruction is `tk = l op r` with single spaces.
- `result` is the value returned by `gen` on the root: a temporary name, or the operand text when the whole expression is one operand (then `code` is `[]`).

**Worked example:** `expr` = `a - b - c`.
- The tree is `-`( `-`(a, b), c ).
- `gen` of the left node emits `t1 = a - b`. Then the right operand `c` is a leaf. The root emits `t2 = t1 - c`.
Result: `{ "code": ["t1 = a - b", "t2 = t1 - c"], "result": "t2" }`.

**Gen:** 2 to 4 operands (a letter from `a` to `d` with probability 0.6, otherwise a number from 1 to 9), joined by random operators from `+ - * /`. When there are at least three operands, the first three may be wrapped in parentheses.

---

## liveness-analysis

**Input:**
- `prog`: text, up to 200 characters. Statements are separated by `;`. Each statement is numbered from 0 in the order written. Forms (words in a statement are separated by exactly one space, as shown below). Spaces and tabs at the start and end of the text, and around each `;`, are ignored, so `a := 1 ;ret a` is valid. A doubled space inside a statement, a missing space (for example `a:=1`), a tab inside a statement, or a trailing `;` is invalid. Forms:
  - `x := y` (copy)
  - `x := y op z`, where `op` is one of `+ - * /`
  - `if x goto k`
  - `goto k`
  - `ret x`
- `x` is a single lowercase letter. `y` and `z` are a letter or a non-negative integer written in digits. `k` is a statement number.

**Validity.** The program is invalid, and the result is `null`, when it is empty, when a statement is empty (for example after a final `;`), when a statement does not match a form above, or when a jump target `k` is not in `0 .. n-1`, where `n` is the number of statements.

**Use and definition.**
- An assignment defines its left variable. Its uses are the variables among its right-side operands (numbers are not variables).
- `if x goto k` uses `x` and defines nothing.
- `goto k` uses and defines nothing.
- `ret x` uses `x` and defines nothing.

**Successors** of statement `i`:
- `goto k`: `[k]`.
- `ret x`: none.
- `if x goto k`: `k` and `i + 1` (when `i + 1 < n`), with duplicates removed.
- An assignment: `i + 1` when `i + 1 < n`, otherwise none.

**Iteration.** Keep `in[i]` and `out[i]` as sets, all empty at the start. Repeat passes. In each pass, visit `i = n-1, n-2, ..., 0` in that order and update in place:
- `out[i]` = the union of `in[s]` over the successors `s` of `i`, using the values current at that moment.
- `in[i]` = `use[i]` union (`out[i]` minus `def[i]`).

A pass **changes** something when any `in` or `out` set takes a new value during it. Stop after the first pass that changes nothing.

**Result:** `{ "liveIn": [[variable, ...], ...], "liveOut": [[variable, ...], ...], "passes": integer }`
- The lists are indexed by statement number, and each is sorted (plain order).
- `passes` counts every pass performed, including the final pass that changes nothing.

**Worked example:** `prog` = `a := 1; a := 2; ret a`.
- Statement 2 uses `a`: its in is `{a}`. Statement 1 defines `a`, so out of 0 is `in[1]` = `{}`, and statement 0 is a dead store (its variable is not live after it).
- Pass 1 gives `in` = `[{}, {}, {a}]` and `out` = `[{}, {a}, {}]`, with changes. Pass 2 changes nothing.
Result: `{ "liveIn": [[], [], ["a"]], "liveOut": [[], ["a"], []], "passes": 2 }`.

**Gen:** 2 to 6 statements chosen at random from the forms above, using the variables `a`, `b`, `c`, jump targets inside the program, and a final `ret` statement.

---

## regex-backtracking-blowup

**Input:**
- `n`: integer, 0 to 16. The subject text is the string of `n` letters `a` (no `b` at all).

**Pattern.** `(a+)+b`: one or more groups of one or more `a`, then `b`.

**Matcher.** A counter `steps` starts at 0. The procedure is the naive backtracking matcher below. Every call to `ch` adds 1 to `steps`, whether or not it matches, and including calls at the end of the text.

```
ch(i, c):   steps += 1; return true only when i < n and the letter at position i is c
group(i):   if not ch(i, a): return false;  return more(i + 1)
more(i):    if ch(i, a) and more(i + 1): return true;  return outer(i)
outer(i):   if group(i): return true;  return ch(i, b)
```

**Search.** For `p` = 0, 1, ..., `n` in order: call `group(p)`. If it returns true, the match succeeds and the search stops. Otherwise try the next `p`.

**Result:** `{ "matched": boolean, "steps": integer }`
- `matched` is true when some `group(p)` succeeds. Because no `b` exists, it is always `false`.
- `steps` is the total number of `ch` calls across the whole search.

**Conventions:**
- `more` is greedy: it tries one more `a` before the fallback `outer(i)`.
- A start position where `group` fails still counts all its steps.
- The step count has a closed form, given here as a check: `steps = 3 * 2^(n+1) - 2n - 5`. Values: n = 0 gives 1; n = 1 gives 5; n = 2 gives 15; n = 3 gives 37; n = 4 gives 83; n = 8 gives 1515; n = 12 gives 24547.

**Worked example:** `n` = 2.
- Start 0 (two letters left): 10 steps. Start 1 (one letter left): 4 steps. Start 2 (no letters left): 1 step.
Result: `{ "matched": false, "steps": 15 }`.

**Gen:** `n` is a random integer from 0 to 8.

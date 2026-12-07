# Algorithm specs: strings group

Contract for the independent Python reference (`tools/algo_ref/strings.py`). Read only this file.

## Global conventions (apply to every entry)

- **Text values.** Every text input is a string of plain ASCII characters. If a character outside ASCII (code above 127) appears, the JavaScript implementation throws an error and the case is not part of the contract. Random inputs never contain such characters.
- **Indexes.** All positions are 0-based. A match "starts at s" means the matched characters are text[s], text[s+1], ..., text[s+m-1].
- **Case.** Comparisons are case-sensitive, except where an entry says otherwise (anagram-check).
- **Overlaps.** Overlapping matches are all reported.
- **Empty pattern.** For every matching entry, an empty pattern gives the empty list `[]`.
- **Pattern longer than text.** Gives `[]`.
- **Sorting of strings.** Where a sort of strings is needed, compare by character code, which for ASCII is ordinary alphabetical order with a prefix sorting before its extensions (`"a" < "aa"`).
- **Result types.** Results use JSON types only: numbers, strings, booleans, arrays, objects, `null`.
- **Rounding.** No rounding occurs in this group.

---

## naive-match

**Input:**
- `text`: string, ASCII, length 0 to 24.
- `pattern`: string, ASCII, length 0 to 8.

**Result:** a JSON array of integers, the start positions of all occurrences of `pattern` in `text`, in increasing order. `[]` when there is none.

**Conventions:**
- If the pattern is empty, the result is `[]`. This is checked first, before any other step.
- Try every start s from 0 to n - m in increasing order, where n = length of text and m = length of pattern.
- For each start, compare text[s+j] with pattern[j] for j = 0, 1, ... in increasing order, stopping at the first difference. A start is a match when all m characters agree.
- The number of character comparisons is not part of the result. (Implementations may display it, but it is not checked.)

**Worked example:** text `AABAACAADAABAABA`, pattern `AABA`. Matches at starts 0, 9 and 12, so the result is `[0, 9, 12]`.

---

## kmp

**Input:**
- `text`: string, ASCII, length 0 to 24.
- `pattern`: string, ASCII, length 0 to 12.

**Result:** a JSON array of integers, all start positions of matches, increasing. `[]` when none.

**Conventions:**
- If the pattern is empty, the result is `[]`. This is checked first, before any other step, so the failure table is never read at index m - 1.
- Failure table pi, for a pattern of length m, using 0-based indexes:
  - pi[0] = 0.
  - For i from 1 to m-1, let k = pi[i-1] at the start of the step, then:
    - while k > 0 and pattern[i] != pattern[k], set k = pi[k-1];
    - if pattern[i] == pattern[k], set k = k + 1;
    - set pi[i] = k.
  - pi[i] is therefore the length of the longest proper prefix of pattern[0..i] that is also a suffix of it.
- Scan: q = 0. For i from 0 to n-1:
  - while q > 0 and text[i] != pattern[q], set q = pi[q-1];
  - if text[i] == pattern[q], set q = q + 1;
  - if q == m, report the start i - m + 1, then set q = pi[m-1].
- The result is the same set of starts that naive matching would give.

**Worked example:** text `ABABDABACDABABCABAB`, pattern `ABABCABAB`. The table is `[0, 0, 1, 2, 0, 1, 2, 3, 4]`. The only match starts at 10, so the result is `[10]`.

---

## rabin-karp

**Input:**
- `text`: string, ASCII, length 0 to 24.
- `pattern`: string, ASCII, length 0 to 8.

**Result:** a JSON array of integers, all start positions of matches, increasing. `[]` when none.

**Conventions:**
- If the pattern is empty, the result is `[]`. This is checked first, before any other step, so the hash and the rolling step are never computed with m = 0.
- Character value: the ASCII code of the character (for example "A" is 65, "a" is 97).
- Hash of a string x of length m: H(x) = (sum over i of code(x[i]) × 256^(m-1-i)) mod 101, with the result in the range 0 to 100. Base 256 and modulus 101 are fixed.
- Rolling update, for a window starting at s whose hash is ht: the next window hash is (256 × (ht - code(text[s]) × h) + code(text[s+m])) mod 101, where h = 256^(m-1) mod 101 and the mod always gives a value in 0 to 100.
- For each window start s from 0 to n-m: if its hash equals the pattern hash, compare the characters one by one. Report s only when all m characters agree. A hash equality with differing characters is a false alarm and reports nothing.
- The result depends only on the true matches, so it does not depend on the hash details.

**Worked example:** text `ABABABAB`, pattern `ABAB`. Matches at 0, 2 and 4, so the result is `[0, 2, 4]`.

---

## horspool

**Input:**
- `text`: string, ASCII, length 0 to 40.
- `pattern`: string, ASCII, length 0 to 12.

**Result:** a JSON array of integers, all start positions of matches, increasing. `[]` when none.

**Conventions:**
- If the pattern is empty, the result is `[]`. This is checked first, before any other step, so the loop never runs with a shift of 0.
- Shift table, for a pattern of length m: every character c has shift[c] = m by default. For k from 0 to m-2 (the last character of the pattern is excluded), set shift[pattern[k]] = m - 1 - k. Later k overwrite earlier ones, so the value comes from the last occurrence before the final character.
- Search: s = 0. While s <= n - m:
  - set j = m - 1 and compare right to left while text[s+j] == pattern[j], decreasing j;
  - if j < 0 (all m characters matched), report s;
  - set s = s + shift[text[s+m-1]], the table value of the window's last character, whether or not there was a match.
- The result is the same set of starts that naive matching would give.

**Worked example:** text `ABABABAB`, pattern `BAB`. The table has shift[A] = 1, shift[B] = 2, and every other character 3. Matches at 1, 3 and 5, so the result is `[1, 3, 5]`.

---

## z-algorithm

**Input:**
- `text`: string, ASCII, length 0 to 24.
- `pattern`: string, ASCII, length 0 to 8.

**Result:** a JSON array of integers, all start positions of matches, increasing. `[]` when none.

**Conventions:**
- If the pattern is empty, the result is `[]`. This is checked first, before any other step, so no start is reported.
- Build the row S of length m + 1 + n: the pattern's characters, then one separator token, then the text's characters. The separator equals nothing, not even another separator, so no comparison involving it succeeds.
- Z-values, 0-based: z[0] = 0. Keep a box [l, r) with l = 0 and r = 0 at the start.
- For i from 1 to len(S) - 1:
  - if i < r, set z[i] = min(r - i, z[i - l]); otherwise set z[i] = 0;
  - while i + z[i] < len(S) and S[z[i]] equals S[i + z[i]] (never true when either side is the separator), increase z[i];
  - if i + z[i] > r, set l = i and r = i + z[i];
  - if i > m and z[i] == m, report the start i - m - 1 (the text position).
- The result lists the reported starts in increasing order.

**Worked example:** text `AABAACAADAABAABA`, pattern `AABA`. S has length 21. Matches at text positions 0, 9 and 12, so the result is `[0, 9, 12]`.

---

## longest-palindrome

**Input:**
- `text`: string, ASCII, length 0 to 20.

**Result:** either `null` (when text is empty) or an object `{ "start": s, "text": t }`, where `s` is the 0-based start of the longest palindromic substring and `t` is that substring.

**Conventions:**
- A palindrome reads the same forwards and backwards. Case-sensitive.
- Centres are visited in order c = 0, 1, ..., 2n-2. For even c, lo = c/2 and hi = lo (odd-length palindrome centred on a character). For odd c, lo = (c-1)/2 and hi = lo + 1 (even-length palindrome centred in a gap).
- Expand: while lo >= 0, hi < n, and text[lo] == text[hi], set lo = lo - 1 and hi = hi + 1. The palindrome for this centre is text[lo+1 .. hi-1], with length hi - lo - 1.
- The best palindrome starts as none, with length 0. A centre replaces it only when its palindrome is non-empty and strictly longer. Because centres are visited left to right, ties keep the palindrome with the earlier start.
- A non-empty text always has a palindrome of length at least 1.

**Worked example:** text `forgeeksskeegfor`. The longest palindrome is `geeksskeeg`, starting at 3, so the result is `{"start": 3, "text": "geeksskeeg"}`.

---

## trie

**Input:**
- `words`: string, ASCII, length 0 to 60. Words are separated by one or more spaces. Empty pieces are ignored. Words are case-sensitive and contain no spaces.
- `prefix`: string, ASCII, length 0 to 8. Used exactly as typed.

**Result:** an object `{ "count": c, "withPrefix": list }`:
- `count`: the number of distinct words stored.
- `withPrefix`: the distinct words that begin with `prefix`, sorted by character code. The empty prefix matches every word. If no word begins with the prefix, the list is `[]`.

**Conventions:**
- Duplicates are stored once; a repeated word changes nothing.
- The prefix search follows the trie from the root; if a letter has no child, the list is `[]`.

**Worked example:** words `car cart cat dog do`, prefix `ca`. Five distinct words are stored. Words starting with `ca` are `car`, `cart` and `cat`, so the result is `{"count": 5, "withPrefix": ["car", "cart", "cat"]}`.

---

## aho-corasick

**Input:**
- `text`: string, ASCII, length 0 to 30.
- `patterns`: string, ASCII, length 0 to 40. Patterns are separated by one or more spaces; empty pieces are dropped and duplicate patterns are removed.

**Result:** a JSON array of pairs `[start, pattern]`, one for every occurrence of every pattern in the text, sorted by start (increasing), then by pattern (character code order). Occurrences overlap freely. `[]` when there are no patterns or no matches.

**Conventions:**
- Fail link of a trie node: the longest proper suffix of the node's string that is also a node of the trie (the root is the empty string and is the fallback).
- Output list out[node]: the patterns that end exactly at this node, plus out[fail[node]].
- Scan: state = root. For each text position i with character c:
  - while state is not the root and state has no child c, set state = fail[state];
  - if state has a child c, set state to that child; otherwise state stays at the root;
  - for each pattern p in out[state], report the start i - len(p) + 1.

**Worked example:** text `ushers`, patterns `he she his hers`. `she` starts at 1, `he` starts at 2 and `hers` starts at 2, so the result is `[[1, "she"], [2, "he"], [2, "hers"]]`.

---

## anagram-check

**Input:**
- `a`: string, ASCII, length 0 to 20.
- `b`: string, ASCII, length 0 to 20.

**Result:** `true` or `false`.

**Conventions:**
- Only the letters a to z count. Letter case is ignored (A and a are the same letter). Every other character is skipped, including spaces, digits and punctuation.
- Keep 26 counters, all zero. Add 1 for each letter of `a`, subtract 1 for each letter of `b`.
- The result is `true` exactly when every counter is zero. Two texts with no letters (including two empty texts) are anagrams, so the result is `true`.

**Worked example:** a = `Dormitory`, b = `dirty room`. Both have d 1, o 2, r 2, m 1, i 1, t 1, y 1, so the result is `true`.

---

## suffix-array

**Input:**
- `text`: string, ASCII, length 0 to 16.

**Result:** a JSON array of integers of length n, the starting position of each suffix in sorted order. Suffix i is `text.slice(i)`, the characters from position i to the end. `[]` for empty text.

**Conventions:**
- Suffixes are compared by character code, where a proper prefix sorts before a longer string (`"a"` before `"ana"` before `"anana"`).
- No two suffixes are equal (they have different lengths), so the order is unique.
- The sorting method is insertion sort on the list of starts: for k from 1 to n-1, move element k left while the suffix before it is larger.

**Worked example:** text `banana`. The suffixes in order are `a` (5), `ana` (3), `anana` (1), `banana` (0), `na` (4), `nana` (2), so the result is `[5, 3, 1, 0, 4, 2]`.

"""Independent references for site/algos/strings.js (written from docs/algo_specs/strings.md alone)."""
import string
from collections import Counter


def _occurrences(text, pattern):
    """Every overlapping start position, by brute-force slicing. Empty pattern gives []."""
    m, n = len(pattern), len(text)
    if m == 0:
        return []
    return [s for s in range(n - m + 1) if text[s:s + m] == pattern]


def naive(inp):
    return _occurrences(inp["text"], inp["pattern"])


def kmp(inp):
    return _occurrences(inp["text"], inp["pattern"])


def rabin_karp(inp):
    return _occurrences(inp["text"], inp["pattern"])


def horspool(inp):
    return _occurrences(inp["text"], inp["pattern"])


def z_algorithm(inp):
    return _occurrences(inp["text"], inp["pattern"])


def longest_palindrome(inp):
    """Every substring checked against its reverse. Outer loop on start ascending and
    strict length comparison keep the earliest start among the longest palindromes."""
    t = inp["text"]
    best = None
    for i in range(len(t)):
        for j in range(i + 1, len(t) + 1):
            s = t[i:j]
            if s == s[::-1] and (best is None or len(s) > len(best["text"])):
                best = {"start": i, "text": s}
    return best


def trie(inp):
    words = {w for w in inp["words"].split(" ") if w}
    prefix = inp["prefix"]
    return {
        "count": len(words),
        "withPrefix": sorted(w for w in words if w.startswith(prefix)),
    }


def aho_corasick(inp):
    """Brute-force occurrence of each distinct non-empty pattern, then sort by (start, pattern)."""
    text = inp["text"]
    pats = sorted({p for p in inp["patterns"].split(" ") if p})
    hits = [[s, p] for p in pats for s in _occurrences(text, p)]
    return sorted(hits, key=lambda h: (h[0], h[1]))


def anagram(inp):
    """Counter over the 26 letters; the difference must be zero for every letter."""
    def letter_counts(s):
        return Counter(ch for ch in s.lower() if "a" <= ch <= "z")

    ca, cb = letter_counts(inp["a"]), letter_counts(inp["b"])
    return all(ca[ch] - cb[ch] == 0 for ch in string.ascii_lowercase)


def suffix_array(inp):
    """Sort (suffix string, start) pairs with Python's built-in sort; suffixes are all distinct."""
    t = inp["text"]
    return [i for _, i in sorted((t[i:], i) for i in range(len(t)))]


REF = {
    "naive-match": naive,
    "kmp": kmp,
    "rabin-karp": rabin_karp,
    "horspool": horspool,
    "z-algorithm": z_algorithm,
    "longest-palindrome": longest_palindrome,
    "trie": trie,
    "aho-corasick": aho_corasick,
    "anagram-check": anagram,
    "suffix-array": suffix_array,
}

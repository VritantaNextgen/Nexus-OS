# Content review B: interview concept entries (net., sec., swe., auto.)

Scope: the 192 `concept` entries in `data/interview.json` whose `skill` starts with `net.`, `sec.`, `swe.` or `auto.`
(8 skills per prefix, 6 entries each). Each entry was checked as a strict interviewer for factual accuracy, precision,
and whether the question is unambiguous. Edits touch only the `q`/`a` text of the entries listed below.

Result: 192 reviewed, 9 changed, 183 left as written. `python3 tools/verify_interview.py` reports PASS
(concept: 384 questions over 64 skills).

## Changes

| # | Skill | Question | Change (before → after) | Why |
|---|-------|----------|-------------------------|-----|
| 1 | net.cpu | Why does a CPU have a cache hierarchy? | "Main memory is about 100 times slower than the CPU." → "A main-memory access takes on the order of 100 ns, hundreds of CPU clock cycles, so the core would spend most of its time stalled without caches." | The 100x figure compares a latency to a clock period with no stated basis. Giving the absolute latency and its cycle count is precise and checkable. |
| 2 | sec.appsec | What is the OWASP Top 10? | Unversioned "recent editions" list (including "logging gaps", "integrity failures") → the 2021 edition named explicitly, in rank order, and described as a prioritised awareness list rather than a checklist. | The list is revised, and the old wording mixed category names loosely and did not say which edition it described. A candidate must name the edition. |
| 3 | sec.network | What is a man-in-the-middle attack and how is it prevented? | "HSTS so browsers never downgrade to HTTP" → "HSTS so that a browser which has seen a site's policy refuses plain HTTP to it (preload lists cover the first visit)". | "Never" overclaims. HSTS only protects after the first secure visit unless the site is on a preload list. |
| 4 | auto.regex | What are capture groups and backreferences? | "(?:...) groups without capturing." (fragment) → "(?:...) groups that match without capturing anything." | The sentence was grammatically broken and did not say what the non-capturing group does. |
| 5 | auto.spreadsheet | How do SUMIFS and COUNTIFS work? | "for OR logic, add several SUMIFS together." → "...only when no row can satisfy more than one condition, otherwise rows are counted twice." | As written it gives a wrong method for overlapping conditions, which double-counts rows. |
| 6 | auto.spreadsheet | How do you handle errors such as #N/A or #DIV/0! in formulas? | "Wrap the formula with IFERROR(...) or, more precisely, IFNA ..." → IFERROR only when any error is acceptable; IFNA is the more precise choice where only missing lookups are expected. | The old wording presented the two as near-synonyms and called IFNA "more precise" without saying when to use it. |
| 7 | auto.debug | How do you read a stack trace? | "first frame (from the top in most languages, from the bottom in Python's ...)" → "innermost frame that is in your own code ... Java, C# and JavaScript list the innermost frame first, while Python's ... puts it at the bottom." | The old wording was confusing about which frame to start from. The new text names the innermost own-code frame and gives the ordering per language. |
| 8 | swe.cloud_ai | What is the shared responsibility model in cloud computing? | "Most cloud breaches come from customer-side misconfiguration" → "Many cloud data exposures trace back to customer-side misconfiguration". | "Most cloud breaches" is an unsourced statistic stated as fact. The claim is narrowed to what the model supports. |
| 9 | net.addressing | What are the main differences between IPv4 and IPv6? | "The vast address space makes NAT unnecessary." → "The vast address space removes the shortage that NAT was built to work around; protection then comes from firewalls, since NAT was never a security control." | Misleading. NAT addressed address shortage, not security, and removing the shortage does not by itself provide protection. |

## Checked and left unchanged (sample of notable verifications)

- Subnet arithmetic for 192.168.10.77/26 (network .64, broadcast .127, 62 hosts): correct.
- Nyquist and Shannon formulas, TCP TIME_WAIT (about 2 MSL), RIP infinity of 16, bisect steps (about 10 for 1,000 commits),
  ALE worked example (SLE 50,000, ALE 100,000), `==` coercion examples: correct.
- Idempotency classes for HTTP methods, TLS 1.3 handshake order, TLS 1.3 forward secrecy requirement: correct.
- `set -euo pipefail` and `-e` exceptions, `SUMIFS` example, VLOOKUP default match type: correct.

## Not changed, for the main session to note

- Several answers are dense lists rather than model answers a candidate would speak aloud. Rewriting style was out of
  scope for a fact and precision pass, so they were kept.
- `data/interview.json` is not tracked in git at HEAD, so no git diff is available. The edit script applied only the nine
  entries above, matched by skill and original question. The file was saved in its existing serialisation (indent 1,
  UTF-8, no trailing newline).
- Nothing was committed.
